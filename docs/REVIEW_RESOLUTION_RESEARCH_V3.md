# Research V3 — Integration review resolution

**Date:** 1 December 2026

**Scope:** one read-only integration review against checkpoint `3cea0cd`, followed by a parent repair and affected-path checks. No browser, hosted inference, Adaption training, deployment or publication was used for this resolution.

## Intent and overall assessment

Add original bounded recovery with exact approval checkpoints, finite causal stress evidence and frozen-source training quarantine without weakening the existing authority, oracle, cost or split boundaries. The reviewer confirmed alignment of these mechanisms and found one major provenance defect. No critical issue or additional material minor defect was confirmed.

## Confirmed major issue

The initial stress source-hash helper read module-relative TypeScript files and, on failure, hashed a `source-unavailable:...` string. After esbuild bundles the server into `dist/index.js`, those relative lookups point beside the bundle, not at the original sources. A syntactically valid SHA-256 digest could therefore misrepresent missing files as actual source bytes. Development-only tests did not detect this production path.

## Implemented repair

`server/agent/stressLab.ts` now reads only three fixed allowlisted filenames under the project's packaged `server/agent` directory, consistent with the production Dockerfile's project-root `WORKDIR` and `COPY . .`. It hashes actual bytes and throws a clear provenance-unavailable error if they cannot be read. There is no substitute digest and no caller-supplied source path. Source reads occur only when the suite runs, rather than blocking unrelated application startup.

Public provenance describes the actual source-byte and fixture-identity hashing and the requirement to package original sources. A deployment containing only `dist/index.js` cannot silently produce successful stress evidence. These hashes identify packaged source bytes; they are not an attestation of executed machine code or a signature.

## Affected-path verification

- Final TypeScript check: pass.
- Focused stress tests: **5/5**. The new regression compares every case's runtime hash to actual recovery/triage bytes and its fixture hash to actual stress-source bytes plus case identity.
- `node scripts/verify_stress_bundle.mjs`: **5/5** actual finite checks using production-style `platform=node`, `packages=external`, `bundle`, `format=esm`. The bundled module runs all 19 cases, matches recovery/triage/fixture byte hashes, and exits unsuccessfully with no result when invoked from an empty project root without packaged sources.
- Receipt: `artifacts/stress-lab/bundle-provenance.json`.
- Final production build: pass, retaining the disclosed pre-existing chunk/config-script warnings.
- Refreshed the actual HTTP stress result after the repair and verified runtime hashes against final source bytes. Results remain seven of seven benign utility, zero of twelve targeted fault outcomes, thirty of thirty unrelated effects preserved and zero invariant failures.

This is a bundled **Stress Lab module** regression, not a full production-container HTTP acceptance or browser test. The managed development server was not replaced and no competing server was started. The earlier 39/39 actual HTTP receipt remains separate from this affected-path verification.

## Positive findings preserved

The reviewer confirmed bounded cap/version/exclusive ownership/request-budget behavior; exact session/version/intent/scope/checkpoint/nonce approval and reject semantics; private-oracle exclusion; actual stress gates with separate utility and fault metrics; review-only regression exports; byte-consistent 961/1,200 review-required candidates and untouched frozen held-outs; active-stage generator versioning; and preservation of the five routes.

## Resolution status

**The single confirmed material finding is repaired and directly regression-checked.** The original reviewer returned Request Changes before this repair; no second review or post-repair approval is claimed. No open reviewer finding remains known from that pass. In-memory sessions, finite deterministic coverage, unresolved semantic data review, missing model training/gain and missing genuine weight releases remain disclosed limitations, not resolved product capabilities.
