#!/usr/bin/env python3
"""Finite real HTTP checks. --live makes exactly two prompt-only hosted calls, not Adaption training."""
import argparse
import hashlib
import json
from pathlib import Path
import urllib.error
import urllib.request

parser = argparse.ArgumentParser()
parser.add_argument('--base', default='http://localhost:3000')
parser.add_argument('--out', default='artifacts/http-integration-challenge-v2.json')
parser.add_argument('--live', action='store_true')
args = parser.parse_args()
checks = []

def request(path, payload=None, token=None):
    headers = {'Content-Type': 'application/json'}
    if token:
        headers['X-Session-Token'] = token
    req = urllib.request.Request(args.base + '/api/workbench' + path, data=None if payload is None else json.dumps(payload).encode(), headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=180) as response:
            raw = response.read()
            return response.status, json.loads(raw), raw
    except urllib.error.HTTPError as failure:
        raw = failure.read()
        return failure.code, json.loads(raw), raw

def check(name, condition):
    checks.append({'name': name, 'passed': bool(condition)})
    if not condition:
        raise AssertionError(name)

try:
    status, evidence, _ = request('/challenge')
    check('official_theme_and_incomplete_submission', status == 200 and evidence['official']['theme'] == 'Build, Customize & Release Your Model' and evidence['submissionComplete'] is False)
    check('five_criteria_and_dual_hosts_pending', len(evidence['criteria']) == 5 and evidence['compactBaseResult'] is None and evidence['adaptedResult'] is None and evidence['modelRelease'] == {'huggingFace': None, 'kaggle': None})
    artifact = next(item for item in evidence['artifacts'] if item['id'] == 'retrace-manifest')
    _, _, raw = request('/challenge/artifacts/retrace-manifest')
    check('download_hash_matches_exact_bytes', hashlib.sha256(raw).hexdigest() == artifact['sha256'])
    check('unknown_artifact_not_arbitrary_file_read', request('/challenge/artifacts/not-an-artifact')[0] == 404)
    for domain in ['retrace', 'kavach']:
        status, profile, raw = request('/dataset/profile?domain=' + domain + '&seed=20261201')
        check(domain + '_real_family_split_counts', status == 200 and len(profile['rows']) == 2000 and profile['manifest']['counts'] == {'train': 1200, 'validation': 400, 'evaluation': 400} and profile['manifest']['familyCount'] == 20)
        check(domain + '_effective_count_not_fabricated', profile['manifest']['effectiveRowsAfterAdaptiveData'] is None)
        _, repeated, _ = request('/dataset/profile?domain=' + domain + '&seed=20261201')
        check(domain + '_reproducible_rows_and_hashes', repeated == profile)
    config = {'committed': True, 'lookupAvailable': True, 'idempotent': True, 'amendmentAvailable': True, 'approvalRequired': True, 'originalDesks': 20, 'chairs': 20}
    _, started, _ = request('/recovery/start', config)
    sid = started['state']['sessionId']; token = started['token']; version = started['state']['version']
    compile_input = {'sessionId': sid, 'text': 'Reduce desks to twelve; keep chairs and delivery unchanged.', 'stateVersion': version, 'engine': 'deterministic'}
    check('compiler_requires_token', request('/intent/compile', compile_input)[0] == 401)
    status, draft, _ = request('/intent/compile', compile_input, token)
    check('typed_draft_preserves_obligations_without_action', status == 200 and draft['draft'] == {'desks': 12, 'chairs': 20, 'delivery': 'unchanged'} and draft['humanConfirmationRequired'] is True and draft['actionTaken'] is False)
    check('compile_does_not_advance_session', request('/intent/compile', compile_input, token)[0] == 200)
    _, revised, _ = request('/recovery/revise', {'sessionId': sid, 'desks': 12, 'stateVersion': version}, token)
    check('manual_confirm_advances_only_intent', revised['intent']['desks'] == 12 and revised['steps'] == 0 and revised['version'] == version + 1)
    check('stale_compilation_and_confirmation_rejected', request('/intent/compile', compile_input, token)[0] == 409 and request('/recovery/revise', {'sessionId': sid, 'desks': 15, 'stateVersion': version}, token)[0] == 409)
    _, twin, _ = request('/experiments/twin', {'desks': 10, 'originalDesks': 20, 'chairs': 20, 'engine': 'deterministic'})
    check('twin_identical_actual_inputs_and_same_proposal', twin['identicalInputs'] and twin['promptHashes'][0] == twin['promptHashes'][1] and all(branch['first']['proposal'] == twin['firstProposal'] for branch in twin['branches']))
    check('twin_divergence_only_after_public_observation', [next(effect for effect in branch['first']['state']['effects'] if effect['id'] == 'effect-desks')['status'] for branch in twin['branches']] == ['CONFIRMED', 'ABSENT'])
    check('twin_preserves_effects_and_certifies_real_outcomes', all(branch['metrics']['duplicates'] == 0 and branch['metrics']['preserved'] == 2 and branch['metrics']['evidenceCertified'] for branch in twin['branches']))
    check('twin_no_private_oracle_fields', not any(key in json.dumps(twin) for key in ['hiddenCommitted', 'hiddenActualDesks', '"committed"', '"config"']))
    _, extraction, _ = request('/evaluation/intent-control')
    check('separate_extraction_control_measured', extraction['exactMatches'] == extraction['cases'] == 12 and extraction['actionsTaken'] == 0)
    if args.live:
        _, started, _ = request('/recovery/start', config)
        live_input = {'sessionId': started['state']['sessionId'], 'text': 'Reduce the desks total to twelve. Leave chairs and delivery unchanged.', 'stateVersion': started['state']['version'], 'engine': 'strong'}
        status, live, _ = request('/intent/compile', live_input, started['token'])
        check('hosted_compiler_actual_model_and_no_action', status == 200 and bool(live['model']) and live['schemaValid'] and live['status'] == 'draft' and live['draft']['desks'] == 12 and live['actionTaken'] is False)
        _, live_twin, _ = request('/experiments/twin', {'desks': 10, 'originalDesks': 20, 'chairs': 20, 'engine': 'strong'})
        check('hosted_twin_one_model_proposal_same_actual_inputs', bool(live_twin['model']) and live_twin['identicalInputs'] and all(branch['first']['accepted'] for branch in live_twin['branches']) and live_twin['continuationEngine'] == 'deterministic')
finally:
    report = {'schema': 'retrace.challenge-http.v1', 'liveHostedCallsRequested': 2 if args.live else 0, 'adaptionPaidOperations': 0, 'checks': checks, 'passed': sum(item['passed'] for item in checks), 'total': len(checks), 'note': 'Harness checks only. No compact-base benchmark, trained weights, Adaption processing or release is claimed.'}
    target = Path(args.out); target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(report, indent=2) + '\n')
    print(json.dumps(report, indent=2))
