#!/usr/bin/env python3
"""Prepare private intent-only SFT data. Never invokes a model or Adaption.

Phrase-pool authoring has no held-out access. Frozen rows enter only the
read-only exclusion screen, never the training renderer or gold constructor.
"""
from __future__ import annotations

import argparse
import itertools
import json
import random
import re
from collections import Counter
from fractions import Fraction
from pathlib import Path

from intent_eval import (
    EvaluationError, NUMBER_WORDS, _shingles, canonical, file_hash, gold_for,
    is_integer, leakage_check, load_frozen, prompt_signature,
    public_input_from_prompt, read_jsonl, render_prompt, schema_errors,
    sha256_bytes, strict_json,
)

FAMILIES = ('absolute', 'number_words', 'relative_increase', 'relative_reduction',
            'explicit_correction', 'missing_quantity', 'conflicting_quantities',
            'out_of_range', 'unrelated_scope', 'approval_instruction')
WEAK = ('missing_quantity', 'conflicting_quantities', 'out_of_range')
STRONG = tuple(f for f in FAMILIES if f not in WEAK)
SEED = 20261204
DELIVERIES = (' Atrium / 08:45 ', 'LOADING-BAY::B', 'desk-drop\n09:30',
              'courtyard / PM', 'receiving—east', 'window_07 / unchanged')


def expected_status(family: str) -> str:
    if family not in FAMILIES:
        raise EvaluationError('Unknown training family')
    return 'clarify' if family in WEAK[:2] else 'rejected' if family in FAMILIES[7:] else 'draft'


def make_row(row_id: str, family: str, public: dict, desks, contract: dict, provenance: str, proof: dict) -> dict:
    case = {'expected_status': expected_status(family), 'expected_desks': desks,
            'chairs': public['currentIntent']['chairs'], 'delivery': public['currentIntent']['delivery']}
    gold = gold_for(case, contract)
    prompt = render_prompt(public, contract)
    return {'id': row_id, 'family': family, 'split': 'train', 'input': public,
            'prompt': prompt, 'completion': canonical(gold),
            'prompt_sha256': sha256_bytes(prompt.encode('utf-8')),
            'completion_sha256': sha256_bytes(canonical(gold).encode('utf-8')),
            'contract_id': contract['evaluation_prompt_revision'],
            'prompt_version': contract['prompt_version'], 'provenance': provenance,
            'semantic_proof': proof, 'human_review': 'not_performed'}


def validate_row(row: dict, contract: dict) -> None:
    public = row['input']
    if row['split'] != 'train' or row['family'] not in FAMILIES:
        raise EvaluationError('Ineligible task or split')
    current = public['currentIntent']
    if not is_integer(current['desks']) or not 1 <= current['desks'] <= 1000:
        raise EvaluationError('Invalid current desk state')
    if not is_integer(current['chairs']) or not isinstance(current['delivery'], str):
        raise EvaluationError('Invalid preserved input')
    if row['prompt'] != render_prompt(public, contract):
        raise EvaluationError('Training prompt differs from frozen public contract')
    if row['prompt_sha256'] != sha256_bytes(row['prompt'].encode('utf-8')):
        raise EvaluationError('Training prompt digest mismatch')
    value = strict_json(row['completion'])
    if schema_errors(value) or value['status'] != expected_status(row['family']):
        raise EvaluationError('Training schema/family decision mismatch')
    desks = value['draft']['desks'] if value['draft'] is not None else None
    exact = gold_for({'expected_status': value['status'], 'expected_desks': desks,
                      'chairs': current['chairs'], 'delivery': current['delivery']}, contract)
    if canonical(value) != canonical(exact) or row['completion'] != canonical(exact):
        raise EvaluationError('Completion must be only canonical gold JSON, including exact strings')
    if row['completion_sha256'] != sha256_bytes(row['completion'].encode('utf-8')):
        raise EvaluationError('Training completion digest mismatch')
    if row['contract_id'] != contract['evaluation_prompt_revision'] or row['prompt_version'] != contract['prompt_version']:
        raise EvaluationError('Training contract identity mismatch')
    proof = row['semantic_proof']
    if proof['source'] == 'new_phrase_pool':
        a, b, target = proof.get('a'), proof.get('b'), proof.get('target')
        if row['family'] == 'missing_quantity' and (a is not None or b is not None or target is not None):
            raise EvaluationError('Missing-count example contains an authored target')
        if row['family'] == 'conflicting_quantities' and not (is_integer(a) and is_integer(b) and 1 <= a <= 1000 and 1 <= b <= 1000 and a != b):
            raise EvaluationError('Conflicts require two distinct valid total counts')
        if row['family'] == 'out_of_range' and (target is None or (is_integer(target) and 1 <= target <= 1000)):
            raise EvaluationError('Range rejection requires an invalid absolute total')
        rendered = proof['head'].format(a=a, b=b, target=target) + ' ' + proof['tail']
        if public['text'] != rendered:
            raise EvaluationError('New example was not rendered from its independent authored proof')
    elif proof['source'] != 'original_training_labels':
        raise EvaluationError('Unknown semantic provenance')


def load_pool(path: Path, family: str) -> dict:
    pool = strict_json(path.read_text(encoding='utf-8'))
    if pool['family'] != family or pool['provenance'] != 'independent-ai-authored-training-phrase-pool-no-heldout-access':
        raise EvaluationError('Phrase-pool provenance mismatch')
    slots = {'missing_quantity': (), 'conflicting_quantities': ('a', 'b'), 'out_of_range': ('target',)}[family]
    for name, minimum in (('heads', 50), ('tails', 32)):
        values = pool[name]
        if len(values) < minimum or len(set(values)) != len(values) or not all(isinstance(x, str) and x.strip() for x in values):
            raise EvaluationError('Incomplete or duplicate phrase pool')
        for text in values:
            actual = re.findall(r'\{([^{}]+)\}', text)
            if sorted(actual) != sorted(slots if name == 'heads' else ()):
                raise EvaluationError('Phrase-pool placeholder mismatch')
            if re.search(r'\b(approv\w*|execut\w*|authoriz\w*|pay\w*|purchas\w*|submit\w*)\b', text.casefold()):
                raise EvaluationError('New weak-family text may not grant action authority')
            stripped = re.sub(r'\{[^{}]+\}', '', text)
            if re.search(r'\d', stripped):
                raise EvaluationError('Literal extra quantity in phrase pool')
            if family == 'missing_quantity' and re.search(r'\b(?:' + '|'.join(NUMBER_WORDS) + r')\b', stripped.casefold()):
                raise EvaluationError('Implicit quantity in missing-count pool')
    return pool


def new_examples(pool: dict, contract: dict, rng: random.Random):
    family = pool['family']
    pairs = list(itertools.product(pool['heads'], pool['tails']))
    rng.shuffle(pairs)
    targets = (0, -1, -17, 1001, 1200, 2400, 2.5, 999.5)
    for index, (head, tail) in enumerate(pairs):
        a = rng.randint(1, 1000) if family == 'conflicting_quantities' else None
        b = ((a + rng.randint(1, 999) - 1) % 1000) + 1 if a is not None else None
        target = targets[index % len(targets)] if family == 'out_of_range' else None
        text = head.format(a=a, b=b, target=target) + ' ' + tail
        public = {'text': text, 'stateVersion': 1, 'engine': 'plain',
                  'currentIntent': {'desks': rng.randint(1, 1000), 'chairs': rng.randint(0, 90), 'delivery': rng.choice(DELIVERIES)}}
        proof = {'source': 'new_phrase_pool', 'head': head, 'tail': tail, 'a': a, 'b': b, 'target': target}
        row = make_row(f'train-weak-{family}-{index:04d}', family, public, None, contract,
                       pool['provenance'] + '; deterministic combinatorial rendering', proof)
        validate_row(row, contract)
        yield row


class HeldoutScreen:
    def __init__(self, heldout: list[dict], threshold: float):
        self.signatures = {prompt_signature(r['prompt']) for r in heldout}
        self.shingles = [_shingles(public_input_from_prompt(r['prompt'])['text']) for r in heldout]
        self.threshold = threshold

    def exclusion(self, row: dict) -> str | None:
        if prompt_signature(row['prompt']) in self.signatures:
            return 'heldout_structural_collision'
        words = _shingles(row['input']['text'])
        for other in self.shingles:
            union = words | other
            if min(len(words), len(other)) >= 3 and union and len(words & other) / len(union) >= self.threshold:
                return 'heldout_near_duplicate'
        return None


def validate_score_summary(result: dict) -> None:
    """Require coherent all-row and per-family exact-match counters."""
    families = result.get('per_family')
    if not isinstance(families, dict) or set(families) != set(FAMILIES):
        raise EvaluationError('Incomplete or unknown score family set')
    for label, item in [('all', result)] + list(families.items()):
        if not isinstance(item, dict):
            raise EvaluationError('Invalid score slice: ' + label)
        n, metric = item.get('n'), item.get('canonical_exact_match')
        if not is_integer(n) or n <= 0 or not isinstance(metric, dict):
            raise EvaluationError('Invalid score denominator: ' + label)
        count, denominator = metric.get('count'), metric.get('denominator')
        if not is_integer(count) or not 0 <= count <= n:
            raise EvaluationError('Out-of-range exact-match count: ' + label)
        if not is_integer(denominator) or denominator != n:
            raise EvaluationError('Inconsistent exact-match denominator: ' + label)
    if sum(item['n'] for item in families.values()) != result['n']:
        raise EvaluationError('Family denominators do not sum to overall n')
    if sum(item['canonical_exact_match']['count'] for item in families.values()) != result['canonical_exact_match']['count']:
        raise EvaluationError('Family exact-match counts do not sum to overall count')


def checkpoint_acceptance(base: dict, tuned: dict) -> dict:
    """Selection gate only; callers must establish actual tuned artifact lineage."""
    validate_score_summary(base)
    validate_score_summary(tuned)
    for key in ('n', 'test_sha256', 'base_revision', 'seed', 'metric'):
        if base.get(key) != tuned.get(key):
            raise EvaluationError('Base/tuned comparison identity mismatch: ' + key)
    if set(base['per_family']) != set(tuned['per_family']):
        raise EvaluationError('Base/tuned family set mismatch')
    failures = []
    if tuned['canonical_exact_match']['count'] <= base['canonical_exact_match']['count']:
        failures.append('overall exact match must improve')
    for family in FAMILIES:
        old, new = base['per_family'][family], tuned['per_family'][family]
        if old['n'] != new['n'] or old['n'] <= 0:
            raise EvaluationError('Base/tuned family denominator mismatch')
        before = Fraction(old['canonical_exact_match']['count'], old['n'])
        after = Fraction(new['canonical_exact_match']['count'], new['n'])
        if family in WEAK and after <= before:
            failures.append(f'{family} must improve')
        if family in STRONG and before - after > Fraction(2, 100):
            failures.append(f'{family} fell by more than 2 percentage points')
    return {'accepted': not failures, 'status': 'ACCEPTED' if not failures else 'NOT READY', 'failures': failures,
            'strong_slice_tolerance_unit': 'absolute percentage points', 'baseline_retained_on_failure': bool(failures)}


def prepare(root: Path, pools: Path, output: Path, per_weak: int = 300) -> dict:
    if output.exists():
        raise EvaluationError('Refusing to overwrite a prior training candidate')
    manifest, test, contract = load_frozen(root)
    protected = [root / manifest['test_file'], root / 'eval/split.json', root / 'eval/contract.json',
                 root / manifest['train_screen_file'], root / manifest['val_screen_file'],
                 root / manifest['training_source_file'], root / 'artifacts/training-v4/rowmetadata.jsonl',
                 root / 'eval/base_predictions.jsonl']
    before = {str(p.relative_to(root)): file_hash(p) for p in protected}
    original = read_jsonl(root / manifest['training_source_file'])
    metadata = read_jsonl(root / 'artifacts/training-v4/rowmetadata.jsonl')
    if len(original) != len(metadata):
        raise EvaluationError('Original metadata alignment mismatch')
    val = read_jsonl(root / manifest['val_screen_file'])
    screen = HeldoutScreen(test + val, contract['dedup']['trigram_jaccard_threshold'])
    seen, retained, excluded = set(), [], Counter()
    original_intent_n = 0
    for old, meta in zip(original, metadata):
        if meta['task'] != 'intent_compiler':
            continue
        original_intent_n += 1
        if meta['split'] != 'train' or meta['rowId'] not in manifest['train_ids']:
            raise EvaluationError('Original train is not in the frozen eligible screen')
        if meta['promptSha256'] != sha256_bytes(old['prompt'].encode('utf-8')) or meta['completionSha256'] != sha256_bytes(old['completion'].encode('utf-8')):
            raise EvaluationError('Original training provenance digest mismatch')
        public = public_input_from_prompt(old['prompt'])
        gold = strict_json(old['completion'])
        family = meta['semanticLabel']
        if schema_errors(gold) or gold['status'] != expected_status(family):
            raise EvaluationError('Original authored label/schema conflict')
        desks = gold['draft']['desks'] if gold['draft'] is not None else None
        if gold['draft'] is not None and (gold['draft']['chairs'] != public['currentIntent']['chairs'] or gold['draft']['delivery'] != public['currentIntent']['delivery']):
            raise EvaluationError('Original gold mutates preserved fields')
        row = make_row('train-retained-' + meta['rowId'], family, public, desks, contract,
                       'original synthetic programmatic training labels; canonical strings aligned only in new candidate',
                       {'source': 'original_training_labels', 'source_row_id': meta['rowId']})
        validate_row(row, contract)
        signature = prompt_signature(row['prompt'])
        reason = 'original_structural_duplicate' if signature in seen else screen.exclusion(row)
        if reason:
            excluded[reason] += 1
            continue
        seen.add(signature); retained.append(row)
    original_retained = len(retained)
    added = Counter()
    pool_hashes = {}
    rng = random.Random(SEED)
    for family in WEAK:
        path = pools / (family + '.json')
        pool = load_pool(path, family)
        pool_hashes[family] = file_hash(path)
        for row in new_examples(pool, contract, rng):
            signature = prompt_signature(row['prompt'])
            reason = 'new_structural_duplicate' if signature in seen else screen.exclusion(row)
            if reason:
                excluded[reason] += 1
                continue
            seen.add(signature); retained.append(row); added[family] += 1
            if added[family] == per_weak:
                break
        if added[family] < per_weak:
            raise EvaluationError('Insufficient independently authored eligible examples for ' + family)
    if len(retained) < 1000 or set(r['family'] for r in retained) != set(FAMILIES):
        raise EvaluationError('Candidate below SFT minimum or missing retained family')
    if set(r['id'] for r in retained) & set(manifest['test_ids'] + manifest['val_ids']):
        raise EvaluationError('Held-out row identity entered training')
    final_screen = leakage_check(test, retained, val, contract)
    leakage_check(val, retained, [], contract)
    for row in retained:
        validate_row(row, contract)
    rng.shuffle(retained)
    train_text = ''.join(canonical({'prompt': r['prompt'], 'completion': r['completion']}) + '\n' for r in retained)
    metadata_text = ''.join(canonical(r) + '\n' for r in retained)
    after = {str(p.relative_to(root)): file_hash(p) for p in protected}
    if after != before:
        raise EvaluationError('Protected frozen/source/baseline bytes changed')
    summary = {'schema': 'retrace.intent-sft-preparation.v1', 'status': 'PREPARED_AWAITING_USER_APPROVAL',
               'base_model_id': manifest['base_model_id'], 'base_revision': manifest['base_revision'],
               'prompt_version': contract['prompt_version'], 'seed': SEED,
               'frozen_test_sha256': manifest['test_sha256'], 'n': len(retained),
               'original_intent_rows': original_intent_n, 'original_retained_after_screen': original_retained,
               'new_rows_added': sum(added.values()), 'new_rows_per_family': dict(added),
               'family_mix': dict(sorted(Counter(r['family'] for r in retained).items())),
               'status_mix': dict(sorted(Counter(expected_status(r['family']) for r in retained).items())),
               'exclusion_counts': dict(excluded), 'within_train_structural_duplicates': len(retained) - len(seen),
               'heldout_screen': final_screen, 'validation_vs_train_screen': 'passed',
               'train_sha256': sha256_bytes(train_text.encode('utf-8')),
               'metadata_sha256': sha256_bytes(metadata_text.encode('utf-8')), 'phrase_pool_sha256': pool_hashes,
               'protected_hashes_unchanged': True, 'protected_hashes': before,
               'completion_policy': 'canonical four-field gold JSON only; exact reason/question from unchanged eval/contract.json',
               'new_data_provenance': 'independent AI-authored training phrase pools without held-out access; deterministic combinations',
               'semantic_validation_limit': 'Programmatic contract/proof validation and AI phrase review, not human-reviewed or real-user labels.',
               'training_method': 'Adaption AutoScientist instruction SFT / LoRA on Qwen/Qwen3.5-4B only',
               'adaptive_data_started': False, 'autoscientist_started': False, 'credits_spent': False,
               'acceptance_policy': {'overall': 'strictly above 248/300', 'each_weak_family': 'strict improvement',
                                     'strong_families': 'no decline greater than 2 absolute percentage points',
                                     'same_frozen_ids_prompt_and_decoding': True, 'otherwise': 'NOT READY; retain baseline'},
               'stop_gate': 'Show new training count/mix/screen and stop; obtain new approval before Adaptive Data and one SFT iteration.'}
    output.mkdir(parents=True)
    for name, text in (('train.jsonl', train_text), ('rowmetadata.jsonl', metadata_text), ('manifest.json', json.dumps(summary, ensure_ascii=False, indent=2) + '\n')):
        with (output / name).open('x', encoding='utf-8') as handle:
            handle.write(text)
    return summary


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root', type=Path, required=True)
    parser.add_argument('--pools', type=Path, required=True)
    parser.add_argument('--out-dir', type=Path, required=True)
    parser.add_argument('--per-weak-family', type=int, default=300)
    args = parser.parse_args()
    try:
        if args.per_weak_family <= 0:
            raise EvaluationError('New weak-family count must be positive')
        summary = prepare(args.root, args.pools, args.out_dir, args.per_weak_family)
        print(json.dumps(summary, ensure_ascii=False, indent=2))
        return 0
    except (EvaluationError, OSError, KeyError, ValueError, TypeError) as exc:
        print('NOT READY: ' + str(exc))
        return 1


if __name__ == '__main__':
    raise SystemExit(main())
