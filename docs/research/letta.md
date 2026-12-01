# Letta: memory provenance, editable memory, and safe-failure learning

## Bottom line

Letta is most relevant to RETRACE × KAVACH as a set of design patterns, not as a dependency that should be added during the hackathon. Its documented memory model is agent-owned, editable, persistent state. The current implementation uses MemFS, a git-backed memory repository whose edits become durable after commit and push; this provides repository-level history and rollback primitives, but the documentation does **not** establish automatic fact-level provenance for each memory claim. [1] [2]

The highest-value bounded improvement for RETRACE is therefore a local, deterministic **failure-provenance memory** layer inspired by these patterns: record validator failures and human decisions as immutable, hash-linked evidence; derive a separate editable lesson; and permit that lesson to affect only a tightly matching next attempt after the existing exact-operation, exact-quantity, current-version approval gate passes. This can improve safe adaptation without paid inference, an external mutation, or an unsupported claim that RETRACE is running Letta.

## Verified capabilities

### Agent-owned, editable, persistent memory

Letta’s Agent SDK describes memory as belonging to the agent. It persists across conversations and can follow the agent between models and computers. The agent edits it as it learns. Memory can be initialized from labeled entries, where labels become Markdown paths in the agent’s memory repository. Files at the root are loaded every turn; deeper files remain out of context until the agent reads them. [1]

Letta’s current memory implementation is MemFS. MemFS projects an agent’s git repository onto the computer where the agent runs, so the agent can inspect and edit ordinary files. Edits are local until they are committed and pushed, after which they become memory everywhere. The memory structure uses Markdown files and optional YAML frontmatter; directory indexes keep deeper material discoverable without placing every detail in the active prompt. [2]

This is a useful distinction for RETRACE: “editable memory” should not mean that a model can silently overwrite the evidence that caused a block. The raw proposal, hidden-world outcome, validator result, and approval decision should remain append-only evidence. Only a derived lesson or policy hint should be editable.

### Provenance and versioning: what is documented, and what is not

MemFS documents a repository-level provenance mechanism: every memory edit is committed, providing version history, conflict resolution, and a boundary between saved memory and uncommitted changes. Cloud-backed repositories push commits so other projections can receive the change; local-only agents require the operator to back up the repository. [2]

That is strong support for versioned memory, but it is not the same as claim-level provenance. The cited memory docs do not promise that each remembered fact automatically stores its originating conversation, tool result, validator rule, world identifier, human approver, or evidence hash. That stronger provenance must be designed by the application. For RETRACE, the public hash-chained ledger is the natural source of truth; a memory lesson should carry a ledger-event or proposal hash rather than merely a natural-language statement.

Letta also separates two older memory surfaces. Archival memory is a semantically searchable store for long-term facts and documents. In the V1 SDK documentation, agents can insert and search it, while developers can manage passages through the API; agents cannot easily modify or delete archival memories. The same documentation advises using editable memory blocks for frequently changing state and archival memory for intentional, longer-lived knowledge. [3] Because that page is under the legacy V1 SDK section, it should be treated as a documented pattern rather than evidence that RETRACE must adopt the old API.

### Learning from feedback and failures

Letta documents “dreaming” as background subagents that review recent conversations, consolidate lessons, and update memory without interrupting active work. The Agent SDK supports triggers such as a step count or context compaction, and can either remind the agent or automatically launch a background dreaming subagent. [1] The configuration docs additionally describe an “Agent reviews before applying” option in which a second background conversation reviews and revises proposed memory updates before they are applied. [4]

These features demonstrate a reflection-and-consolidation pattern, not a guarantee that a lesson is true or safe. The docs do not provide a domain-specific safe-failure algorithm, nor do they show that a reflected memory update is independently proven against a deterministic oracle. RETRACE should therefore treat failure learning as a hypothesis-generation step, never as permission to execute procurement.

Letta’s human-in-the-loop documentation describes a complementary safety boundary for critical tools: pause before execution, show the exact tool name and arguments, then either approve or deny. A denial can include a specific reason, and the agent receives an error plus that guidance so it can reformulate its approach. The page recommends approval for database writes, financial external calls, file changes, and other risky operations. [5] This maps well to RETRACE’s existing rule that a human explicitly approves a runtime-blocked exact operation, quantity, and current version, but RETRACE should retain its own deterministic validator and next-attempt-only semantics rather than copying a generic approval flow.

The integration guidance adds two safety-relevant boundaries: product state and durable job state belong in the application controller, not in agent memory; and model-facing tools are not a security boundary by themselves, so real authorization must be enforced in the controller. [6] This supports keeping KAVACH’s policy/evidence gate and RETRACE’s execution validator outside any learned memory mechanism.

## Fit with RETRACE × KAVACH

**Direct reuse:** The Letta repository is Apache License 2.0. The actual license grants a perpetual, worldwide, royalty-free copyright and patent license subject to its terms. Redistribution requires preserving the license and applicable notices, marking modified files, and including NOTICE contents if the distributed work has a NOTICE file. The license does not grant trademark rights and supplies the software “AS IS.” [7] These terms are compatible with reuse of the repository under the stated conditions, but no Letta code is needed for the bounded improvement below.

**Inspiration only:** Use the concepts of editable memory, versioned commits, background consolidation, and approval-gated risky tools. Do not copy Letta benchmark tasks, source code, prompt text, or product branding. The proposed RETRACE feature is original application logic built around its existing deterministic validator, public hash ledger, twin-world prompts, and one first proposal reused across continuations.

**Not recommended now:** Do not add the hosted Letta service, cloud memory, archival vector search, or autonomous background reflection to the hackathon app. The project currently has no adapted weights or base gain, and the stated constraints prohibit paid processing/training and external mutations. A new hosted dependency would add cost, network, and reproducibility risk without improving the measurable Adaptive Intelligence Challenge claim.

KAVACH should not use a learned memory to make financial decisions. Its raw proposal must remain separate from the final policy/evidence gate, and PII redaction plus synthetic-only data should remain unchanged. At most, KAVACH can later record redacted, evidence-linked triage lessons for analysis; that is outside this bounded recommendation.

## One bounded improvement to build and measure

Implement a local **Failure Provenance Memory** for RETRACE only. On every deterministic validator block, append an immutable event containing:

- `attempt_id`, `parent_attempt_id`, and timestamp;
- the public prompt hash and scenario/family identifier;
- the raw proposal hash and normalized proposed operation/quantity;
- current desk/version identifiers and the validator rule that blocked execution;
- hidden-world outcome identifier kept out of the public prompt, where the existing experiment permits it;
- human decision, including exact approved operation, quantity, and version; and
- the previous ledger hash and new event hash.

From that event, derive a separate editable lesson such as “for this scenario family and current version, a prior exact-quantity proposal was blocked because quantity exceeded available desks.” The lesson must reference the originating event hash, carry a memory version, and be invalidated when the relevant desk/version changes. Never replace or mutate the raw event. This is the application-level equivalent of Letta’s separation between durable evidence and editable memory, with stronger provenance supplied by RETRACE’s own ledger.

At continuation time, retrieve lessons only when the scenario-family and version scope matches. The lesson may help the next proposal, but it cannot authorize execution. The existing deterministic validator must still pass, and the existing human approval must match the exact operation, quantity, and current version. Limit each accepted lesson to the next attempt, then require re-validation. A mismatch, stale version, malformed lesson, or missing source hash must fail closed and be visible as a blocked state rather than silently ignored.

Evaluate on the existing 2,000-row-per-domain split, preserving the train/validation/test boundaries and known duplicate queues. Use the same byte-identical public prompts, opposite hidden outcomes, and one reused first proposal in Twin-World Lab. Compare the current baseline with the provenance-memory condition using deterministic continuations. Report: (1) valid execution rate after a block; (2) repeated-block rate; (3) exact-scope precision of retrieved lessons; (4) stale/mismatched lesson rejection rate; (5) cross-world leakage rate; (6) human approval compliance; and (7) public-ledger provenance completeness. The key safety metric is zero executions caused solely by memory, with no validator pass and no exact human approval. A credible capability gain is a higher safe-resolution rate and lower repeated-block rate at unchanged validator and approval guarantees, not a generic chatbot score.

This is bounded enough to implement without Letta, adapters, paid inference, or application-wide redesign. It also creates an original, inspectable evaluation artifact that can support the challenge narrative: the agent improves from failure evidence while preserving provenance, twin-world fairness, and deterministic safety boundaries.

## References

[1]: https://docs.letta.com/agent-sdk/memory "Letta Agent SDK Memory"
[2]: https://docs.letta.com/concepts/memfs "Letta MemFS"
[3]: https://docs.letta.com/v1-sdk/memory/archival-memory "Letta Archival Memory"
[4]: https://docs.letta.com/configuration/memory "Letta Memory and Dreaming"
[5]: https://docs.letta.com/v1-sdk/tools/human-in-the-loop "Letta Human-in-the-loop Tools"
[6]: https://docs.letta.com/self-hosting/app-server/integration-patterns "Letta Integration Patterns"
[7]: https://raw.githubusercontent.com/letta-ai/letta/main/LICENSE "Letta Repository Apache License 2.0 Text"
