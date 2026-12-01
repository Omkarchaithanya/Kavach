# V4 integration review resolution

One read-only shared-sandbox integration review checked the approved V4 scope, cross-layer wiring and actual local receipts. It used no browser, account, network, model or training calls. Its verdict was Request Changes, non-critical. It found no confirmed critical security, spend-launch, held-out-upload, path-traversal or trained-inference-relabelling defect.

## Uploaded does not mean provider-ready

The reviewer found a major presentation defect: the Data station rendered green “Imported” while the native provider dataset was `awaiting_input`, with null processed rows. The local upload fact was real, but that label could imply readiness.

The shared/server receipt now records `trainingSeed.providerStatus` separately from the local seed status. A shared presentation function is used by both the Observatory and Data Lab. The current provider status renders amber **“Uploaded · awaiting input.”** Running or unconfirmed-ready uploads also remain amber. Only an observed provider-success state can render that upload ready. The dataset ID, count and source hash remain upload evidence, not proof of processed or trainable rows.

## Completed processing requires measured counts

The reviewer also found that the schema could accept Adaptive Data `succeeded` with a run identity but no effective row count. The current receipt did not claim success, so this was a future acceptance hole rather than a current false result.

The strict loader now rejects `succeeded` with null effective rows. Zero remains a valid observed count: a finished pipeline that retains zero rows is not falsely converted to 1,000 ready SFT rows. Training eligibility remains separate. Regression tests cover both missing counts and the zero-count distinction.

## The quote is an estimate

The Data Lab now says **“Estimated credits”** and explicitly adds **“not a hard cap or final charge.”** Its download controls expose the actual quote and exact proposed request. The request is labeled as requiring execution approval, not as an actual run receipt. No spend button or paid API operation was added to the application.

## Verification

Affected TypeScript, build, lifecycle and training-bundle checks are run after these fixes. Two added regressions test awaiting-input/unconfirmed-ready presentation and successful-processing count requirements; the existing six training-bundle checks remain in place. Actual HTTP evidence is saved in `artifacts/http-integration-v4.json`. No repeated full acceptance pass, second review agent, browser app acceptance or publication is performed. Paid processing, AutoScientist, actual model gain, served weights and dual-host release remain open until their separate real evidence exists.
