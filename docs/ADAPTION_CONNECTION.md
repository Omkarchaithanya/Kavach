# Adaption connected

Adaption access was successfully verified on 1 December 2026 at 19:09 IST using the official hosted MCP connection. Read-only calls returned zero datasets, zero AutoScientist runs and a live training-model catalog. No credit-consuming operation ran. The public receipt is `artifacts/adaption/connection.json`; it contains no credential or organization identifier.

The user reported that their HackCulture registration and Adaption account are ready. This is participant-reported registration, not independent verification of the hackathon portal.

The official endpoint is `https://api.prod.adaptionlabs.ai/api/v1/mcp`. Its OAuth flow authorizes one user-selected organization. API keys are not needed for this connection and must never be pasted into chat, committed or exported. [1]

The earlier draft assumptions `Qwen/Qwen3.5-0.8B` and `google/gemma-3-4b-it` were not in this account's live catalog. Available compact candidates include `Qwen/Qwen3.5-2B`, `Qwen/Qwen3.5-4B`, `Qwen/Qwen3-4B-Base` and `google/gemma-3-4b-pt`. None has been selected, trained or benchmarked. Training execution now requires an explicit model ID and checks it against the live list again.

Only training rows may enter Adaptive Data. Validation and evaluation exports stay held out. Review the generated label and near-duplicate queues before importing. Generated row counts are not effective processed counts. Request an adaptation estimate and inspect transformation settings before committing credits. AutoScientist has no estimate mode; review its recommended model/configuration and the actual account allowance before launching. Connecting the account is not blanket authorization for an unknown-cost run. [1]

## References

[1]: https://docs.adaptionlabs.ai/tools/mcp "Official Adaption MCP authentication, tools and credit-consuming operations"
