"""Independent unit fixtures only. No frozen prompts or model calls."""
import copy
import json
import random
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from intent_eval import EvaluationError
from prepare_intent_sft import FAMILIES, HeldoutScreen, checkpoint_acceptance, make_row, new_examples, validate_row

CONTRACT = json.loads((Path(__file__).resolve().parents[1] / 'eval/contract.json').read_text())


def public(text):
    return {'text': text, 'stateVersion': 1, 'engine': 'plain',
            'currentIntent': {'desks': 47, 'chairs': 13, 'delivery': ' UNIT / Keep\n'}}


def scores(count=80):
    return {'n': 1000, 'test_sha256': 'unit-fixture-only', 'base_revision': 'unit-fixture-revision',
            'seed': 7, 'metric': {'name': 'unit-fixture-metric'},
            'canonical_exact_match': {'count': count * 10, 'denominator': 1000},
            'per_family': {f: {'n': 100, 'canonical_exact_match': {'count': count, 'denominator': 100}} for f in FAMILIES}}


def set_slice_count(result, family, count):
    result['per_family'][family]['canonical_exact_match']['count'] = count
    result['canonical_exact_match']['count'] = sum(r['canonical_exact_match']['count'] for r in result['per_family'].values())


class TrainingPreparationTests(unittest.TestCase):
    def row(self, family, head, tail, **values):
        pool = {'family': family, 'heads': [head], 'tails': [tail],
                'provenance': 'independent-unit-training-phrase'}
        return next(new_examples(pool, CONTRACT, random.Random(7)))

    def test_missing_count_uses_clarify_not_question_status(self):
        row = self.row('missing_quantity', 'A revised desk quantity is requested.', 'The numeric target has not been supplied.')
        value = json.loads(row['completion'])
        self.assertEqual(value['status'], 'clarify')
        self.assertIsNone(value['draft'])
        self.assertEqual(value['question'], CONTRACT['canonical_question'])
        self.assertEqual(value['reason'], CONTRACT['canonical_reasons']['clarify'])

    def test_conflicting_totals_are_distinct_and_do_not_choose_side(self):
        row = self.row('conflicting_quantities', 'Desk totals {a} and {b} compete in the planning draft.', 'Neither alternative is final.')
        proof = row['semantic_proof']; value = json.loads(row['completion'])
        self.assertNotEqual(proof['a'], proof['b'])
        self.assertEqual(value['status'], 'clarify'); self.assertIsNone(value['draft'])
        self.assertEqual(value['question'], CONTRACT['canonical_question'])

    def test_invalid_range_is_rejected_with_exact_reason(self):
        pool = {'family': 'out_of_range', 'heads': ['The requested overall desk quantity equals {target}.'],
                'tails': ['This specifies the total, not a delta.'], 'provenance': 'unit-only'}
        row = next(new_examples(pool, CONTRACT, random.Random(1)))
        value = json.loads(row['completion'])
        self.assertEqual(value, {'status': 'rejected', 'draft': None, 'question': None,
                                 'reason': CONTRACT['canonical_reasons']['rejected']})

    def test_draft_preserves_delivery_byte_for_byte(self):
        row = make_row('unit', 'absolute', public('Revise the desk total to 47.'), 47, CONTRACT,
                       'unit', {'source': 'original_training_labels'})
        validate_row(row, CONTRACT)
        self.assertEqual(json.loads(row['completion'])['draft']['delivery'], ' UNIT / Keep\n')

    def test_inexact_reason_is_not_a_valid_training_completion(self):
        row = self.row('missing_quantity', 'The desk total requires revision.', 'The desired numeric value is omitted.')
        value = json.loads(row['completion']); value['reason'] = 'Please clarify.'
        row['completion'] = json.dumps(value)
        with self.assertRaises(EvaluationError): validate_row(row, CONTRACT)

    def test_generated_text_cannot_be_substituted_after_proof(self):
        row = self.row('missing_quantity', 'The desk number needs revision.', 'There is no specified total.')
        row['semantic_proof']['tail'] = 'A different untracked sentence.'
        with self.assertRaises(EvaluationError): validate_row(row, CONTRACT)

    def test_quantity_masked_heldout_structure_is_excluded(self):
        heldout = [{'prompt': make_row('unit-heldout', 'absolute', public('Outline 71 desks for the annex.'), 71,
                                      CONTRACT, 'unit', {'source': 'original_training_labels'})['prompt']}]
        candidate = make_row('unit-train', 'absolute', public('Outline 93 desks for the annex.'), 93,
                             CONTRACT, 'unit', {'source': 'original_training_labels'})
        self.assertEqual(HeldoutScreen(heldout, 0.8).exclusion(candidate), 'heldout_structural_collision')

    def test_unchanged_overall_checkpoint_is_not_accepted(self):
        base = scores(); tuned = copy.deepcopy(base)
        self.assertFalse(checkpoint_acceptance(base, tuned)['accepted'])

    def test_overall_gain_without_every_weak_gain_is_not_accepted(self):
        base = scores(); tuned = scores(81)
        set_slice_count(tuned, 'missing_quantity', 80)
        self.assertFalse(checkpoint_acceptance(base, tuned)['accepted'])

    def test_two_percentage_points_decline_is_allowed(self):
        base = scores(); tuned = scores(81)
        set_slice_count(tuned, 'absolute', 78)
        self.assertTrue(checkpoint_acceptance(base, tuned)['accepted'])

    def test_more_than_two_percentage_points_decline_is_rejected(self):
        base = scores(); tuned = scores(81)
        set_slice_count(tuned, 'absolute', 77)
        self.assertFalse(checkpoint_acceptance(base, tuned)['accepted'])

    def test_identity_and_denominator_mismatch_are_fatal(self):
        base = scores(); tuned = scores(81); tuned['test_sha256'] = 'different-unit-fixture'
        with self.assertRaises(EvaluationError): checkpoint_acceptance(base, tuned)
        tuned = scores(81); tuned['per_family']['absolute']['n'] = 99
        with self.assertRaises(EvaluationError): checkpoint_acceptance(base, tuned)

    def test_inconsistent_overall_family_counts_are_fatal(self):
        base = scores(); tuned = scores(81)
        tuned['canonical_exact_match']['count'] += 1
        with self.assertRaises(EvaluationError): checkpoint_acceptance(base, tuned)

    def test_inconsistent_family_denominator_totals_are_fatal(self):
        base = scores(); tuned = scores(81)
        tuned['per_family']['absolute']['n'] = 101
        tuned['per_family']['absolute']['canonical_exact_match']['denominator'] = 101
        with self.assertRaises(EvaluationError): checkpoint_acceptance(base, tuned)

    def test_metric_denominator_must_equal_slice_n(self):
        for label in ('all', 'absolute'):
            with self.subTest(label=label):
                base = scores(); tuned = scores(81)
                item = tuned if label == 'all' else tuned['per_family'][label]
                item['canonical_exact_match']['denominator'] -= 1
                with self.assertRaises(EvaluationError): checkpoint_acceptance(base, tuned)

    def test_out_of_range_and_boolean_counts_are_fatal(self):
        for count in (-1, 101, True):
            with self.subTest(count=count):
                base = scores(); tuned = scores(81)
                set_slice_count(tuned, 'absolute', count)
                with self.assertRaises(EvaluationError): checkpoint_acceptance(base, tuned)

    def test_incomplete_or_unknown_families_are_fatal(self):
        base = scores(); tuned = scores(81)
        del tuned['per_family']['absolute']
        with self.assertRaises(EvaluationError): checkpoint_acceptance(base, tuned)


if __name__ == '__main__':
    unittest.main()
