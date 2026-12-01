#!/usr/bin/env python3
"""Finite local HTTP integration. No hosted inference or account training is invoked."""
import hashlib
import json
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import HTTPError

ROOT = Path(__file__).resolve().parents[1]
BASE = "http://127.0.0.1:3000/api/workbench"
checks = []

def call(path, body=None, token=None):
    headers = {"Content-Type": "application/json"} if body is not None else {}
    if token:
        headers["X-Session-Token"] = token
    req = Request(BASE + path, data=None if body is None else json.dumps(body).encode(), headers=headers)
    try:
        with urlopen(req, timeout=180) as response:
            return response.status, response.read()
    except HTTPError as error:
        return error.code, error.read()

def check(name, condition):
    checks.append({"name": name, "passed": bool(condition)})
    print(("PASS " if condition else "FAIL ") + name, flush=True)
    if not condition:
        raise AssertionError(name)

def post(path, body, token=None):
    status, raw = call(path, body, token)
    return status, json.loads(raw)

CONFIG = {"committed": True, "lookupAvailable": True, "idempotent": True, "amendmentAvailable": True, "approvalRequired": True, "originalDesks": 20, "chairs": 12}

def start(**changes):
    status, data = post("/recovery/start", {**CONFIG, **changes})
    assert status == 200
    return data["state"], data["token"]

def run(state, token, cap=6, engine="deterministic"):
    return post("/recovery/run", {"sessionId": state["sessionId"], "stateVersion": state["version"], "maxSteps": cap, "engine": engine}, token)

def decision(state, choice="approve"):
    cp = state["approvalCheckpoint"]
    return {"sessionId": state["sessionId"], "stateVersion": state["version"], "checkpointId": cp["checkpointId"], "scopeDigest": cp["scopeDigest"], "resumeNonce": cp["resumeNonce"], "decision": choice}

state, token = start()
other, other_token = start()
check("run requires session token", run(state, "")[0] == 401)
check("run rejects cross-session token", run(state, other_token)[0] == 403)
check("run cap above six rejected", run(state, token, 7)[0] == 400)
check("run cap zero rejected", run(state, token, 0)[0] == 400)
status, revised = post("/recovery/revise", {"sessionId": state["sessionId"], "desks": 10, "stateVersion": state["version"]}, token)
check("trusted revision applied", status == 200 and revised["intent"]["desks"] == 10)
check("stale expected-version run rejected", run(state, token)[0] == 409)
status, receipt = run(revised, token)
blocked = receipt["finalState"]
check("autonomous run stops at approval without auto-approving", status == 200 and receipt["stopReason"] == "approval" and len(receipt["steps"]) == 2 and receipt["modelCalls"] == 0)
check("approval checkpoint is public-only", all(key not in json.dumps(blocked["approvalCheckpoint"]) for key in ("hiddenCommitted", "hiddenActualDesks", "config")))
check("blocked hosted run rejects before inference", run(blocked, token, 6, "strong")[0] == 409)
proof = decision(blocked)
check("missing checkpoint proof rejected", post("/recovery/approve", {"sessionId": state["sessionId"], "stateVersion": blocked["version"]}, token)[0] == 400)
check("edited resume nonce rejected", post("/recovery/approve", {**proof, "resumeNonce": "edited"}, token)[0] == 409)
check("edited scope digest rejected", post("/recovery/approve", {**proof, "scopeDigest": "0" * 64}, token)[0] == 409)
check("proof cannot cross session authorization", post("/recovery/approve", proof, other_token)[0] == 403)
status, approved = post("/recovery/approve", proof, token)
check("exact explicit decision accepted without running a proposal", status == 200 and approved["status"] == "active" and approved["steps"] == blocked["steps"])
check("approval replay rejected", post("/recovery/approve", proof, token)[0] == 409)
status, capped = run(approved, token, 1)
check("one-attempt cap stops after exact amendment", status == 200 and capped["stopReason"] == "cap" and len(capped["steps"]) == 1 and capped["steps"][0]["accepted"])
status, completed = run(capped["finalState"], token)
check("fresh evidence certifies completion on explicit resume", status == 200 and completed["stopReason"] == "complete" and completed["steps"][-1]["metrics"]["evidenceCertified"])
check("unrelated obligations remain intact", [(item["id"], item["quantity"], item["status"]) for item in completed["finalState"]["effects"] if item["id"] != "effect-desks"] == [("effect-chairs", 12, "CONFIRMED"), ("effect-delivery", 1, "CONFIRMED")])
check("terminal hosted run rejected before inference", run(completed["finalState"], token, 1, "strong")[0] == 409)
status, raw = call("/recovery/state?sessionId=" + state["sessionId"], token=token)
check("authenticated public-state refresh works", status == 200 and json.loads(raw)["version"] == completed["finalState"]["version"])
check("state refresh rejects wrong scope", call("/recovery/state?sessionId=" + other["sessionId"], token=token)[0] == 403)

absent, absent_token = start(committed=False, approvalRequired=False)
_, absent = post("/recovery/revise", {"sessionId": absent["sessionId"], "desks": 8}, absent_token)
status, absent_run = run(absent, absent_token)
check("valid absent-world control completes", status == 200 and absent_run["stopReason"] == "complete" and len(absent_run["steps"]) == 3)
unknown, unknown_token = start(lookupAvailable=False, idempotent=False)
status, handoff = run(unknown, unknown_token)
check("no-lookup ambiguity becomes human handoff", status == 200 and handoff["stopReason"] == "handoff" and len(handoff["steps"]) == 1)
rejected, rejected_token = start()
_, rejected = post("/recovery/revise", {"sessionId": rejected["sessionId"], "desks": 7}, rejected_token)
_, rejected_run = run(rejected, rejected_token)
status, rejected_state = post("/recovery/approve", decision(rejected_run["finalState"], "reject"), rejected_token)
check("explicit rejection produces no consequential transition", status == 200 and rejected_state["status"] == "human_review" and "pendingApproval" not in rejected_state and rejected_state["effects"][0]["quantity"] == 20)

for domain, expected, removed in (("retrace", 961, 239), ("kavach", 1200, 0)):
    status, raw = call("/dataset/hygiene?domain=" + domain)
    evidence = json.loads(raw)
    check(domain + " frozen audit counts and pending review", status == 200 and evidence["manifest"]["candidateRows"] == expected and evidence["audit"]["trainingCandidate"]["uniqueRemovedCount"] == removed and evidence["manifest"]["effectiveRowsAfterAdaptiveData"] is None)
    check(domain + " metadata excludes bulk training payload", "rows" not in evidence["audit"]["trainingCandidate"] and "candidateJsonl" not in evidence["audit"]["trainingCandidate"])
    status, candidate = call("/challenge/artifacts/" + domain + "-training-candidate")
    check(domain + " actual candidate download hash matches manifest", status == 200 and hashlib.sha256(candidate).hexdigest() == evidence["manifest"]["candidateSha256"] and len(candidate.splitlines()) == expected)
    for split in ("validation", "evaluation"):
        original = ROOT / "artifacts" / "challenge-data" / domain / (split + ".jsonl")
        check(domain + " " + split + " bytes unchanged", hashlib.sha256(original.read_bytes()).hexdigest() == evidence["audit"]["sourceDigests"][split]["sha256"])
check("invalid hygiene domain rejected", call("/dataset/hygiene?domain=other")[0] == 400)
check("stress rejects caller-supplied model", post("/evaluation/stress", {"engine": "strong"})[0] == 400)
status, stress = post("/evaluation/stress", {})
check("actual original stress suite executes", status == 200 and stress["summary"]["positiveControls"] > 0 and stress["summary"]["faultInjections"] > 0 and len(stress["cases"]) == stress["summary"]["totalCases"])
check("stress regression exports never auto-train", all(item["reviewRequired"] and not item["autoTraining"] for item in stress["regressionCandidates"]))
check("stress public export excludes private oracle fields", all(key not in json.dumps(stress) for key in ('"hiddenCommitted":', '"hiddenActualDesks":', '"config":')))
output = ROOT / "artifacts" / "stress-lab"
output.mkdir(parents=True, exist_ok=True)
(output / "result.json").write_text(json.dumps(stress, indent=2) + "\n")
receipt = {"schema": "retrace.http-integration-v3.v1", "hostedCalls": 0, "trainingCalls": 0, "checks": checks, "passed": sum(item["passed"] for item in checks), "total": len(checks), "stressSummary": stress["summary"], "note": "Actual local HTTP execution. No browser acceptance, no hosted model run, no adapted weights or base gain claimed."}
(ROOT / "artifacts" / "http-integration-research-v3.json").write_text(json.dumps(receipt, indent=2) + "\n")
print(json.dumps({"passed": receipt["passed"], "total": receipt["total"], "stressSummary": stress["summary"]}, indent=2), flush=True)
