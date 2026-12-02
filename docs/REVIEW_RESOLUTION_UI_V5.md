# UI v5 integration review resolution

One read-only integration review was completed after the interface-wide implementation. It inspected frontend state, existing API/approval wiring, exports, responsive/reduced-motion source rules and pending model evidence without browser execution or provider calls.

## Resolved findings

**Recovery hash navigation.** The initial synchronization only selected the workspace when the hash was present. `Home.tsx` now also selects the overview when the hash is removed, so hash/back navigation does not leave the previous subview selected. The actual simulator remains reachable through `/#recovery-workspace` and the visible workspace switch.

**Stale triage exports.** Input changes already marked a dispatch as historical. `Triage.tsx` now also disables the generic evidence export when the captured request differs from the current intake, guards the click handler with the same condition, and provides a visible explanation that a new dispatch is needed before exporting current evidence. No triage gate or backend behavior changed.

**Dataset identity.** Changing the domain or seed now clears the generated profile, row selection, page, export digest, filters and old error. The page cannot retain an earlier profile under the new control values or export filename. Domain/seed/generation controls are disabled while export hashing is pending, so a late digest cannot attach to a different profile identity. Existing profile API and audit-versus-training distinctions remain.

**Checklist evidence.** The approved v5 outcomes are updated in `TODO.md` with the implemented behavior, observed checks and remaining account/visual-acceptance limits.

## Other focused repairs

The old runtime HTTP smoke script was still using the pre-checkpoint approval payload. It now sends the existing checkpoint ID, scope digest, nonce and explicit decision, matching the current UI. No runtime guard was weakened. The affected suite then passed 7/7. The triage intake also fills its row at the shared 1,000px stacked-layout breakpoint rather than retaining a 340px width.

## Evidence

The full integrated suite passed 114/114 across 18 files before the final source-level review fixes. TypeScript, focused affected tests and the production build were rerun after those fixes. Read-only route/manifest/lifecycle/artifact checks passed 13/13 in `artifacts/ui-routes-evidence-v5.json`; deterministic runtime HTTP checks passed 7/7 in `artifacts/http-integration-ui-v5.json`. No browser acceptance, hosted-model calls, Adaption processing/training, public deployment or external actions were performed. The original prior checkpoint remains available.
