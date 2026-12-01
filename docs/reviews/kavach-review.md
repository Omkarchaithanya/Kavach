# KAVACH concept review

## Recommendation

Keep KAVACH as a **simulated multilingual fraud-triage and policy-retrieval module**, not as an autonomous banking decision model. Its strongest hackathon story is a small model that converts messy, code-mixed scam reports into a structured analyst brief, redacts data before inference, retrieves the applicable policy version, and abstains when the evidence or policy scope is incomplete. It should recommend a next step for a human or a test harness. It must not freeze or release an account, reverse a transaction, submit an FIR, or represent its output as a legal determination.

The current plan is compelling as a demo concept, but it overstates regulatory certainty, model calibration, multilingual coverage, privacy protection, latency, and production readiness. Those claims should be removed or converted into targets that are only reported after measurement.

## Claims to remove or rewrite

- Replace “exact RBI liability clause,” “RBI-grounded action,” and “zero-liability pending verification” with **“policy reference retrieved for human review”** and **“possible liability pathway; not a determination.”** Liability depends on transaction type, entity, facts, customer conduct, and the applicable version of the bank’s policy.
- Remove the universal “72-hour zero-liability clause.” The RBI’s 2017 customer-protection page says zero liability for a third-party breach when the customer notifies the bank within **three working days of receiving the bank’s communication**; it also says customers should notify the bank at the earliest. It is not a universal 72-hour filing or recovery deadline [1]. RBI’s 2026 amendment for commercial banks applies to transactions on or after **1 January 2027** and changes the specified third-party-breach route to reporting within **five calendar days of occurrence**, with other conditions and a bank-policy process [2]. The runtime registry must therefore select rules by transaction date, regulated-entity class, product and geography. Never render “72h” without the source version and start event.
- Change `FILE_I4C_EFIR` to `DRAFT_CYBER_REPORT` or `RECOMMEND_REPORT_1930`. The government describes NCRP and 1930 as reporting channels; conversion into an FIR and subsequent action are handled by the concerned State/UT law-enforcement agency [3]. KAVACH can prepare a draft and checklist, but cannot claim to have filed an FIR or speak for I4C.
- Change `HOLD_MULE_LAYER` and `RELEASE_FALSE_POSITIVE` to `HOLD_REVIEW_RECOMMENDED` and `RELEASE_REVIEW_RECOMMENDED`. RBI’s 2026 amendment says a bank should take prompt steps to prevent further unauthorised EBTs after a complaint, under advice to the customer [2]. That does not authorize an LLM to autonomously freeze, unfreeze, or classify an account. In the demo, the action gate should emit a recommendation and a simulated audit event only.
- Remove “DPDP-compliant reply” and the assertion that the rules require communication across “22 Eighth Schedule languages.” The final 2025 Rules require an independently understandable notice in clear and plain language, with itemised data and specified purposes, but the provisions reviewed here do not create a general 22-language requirement [4]. The prototype may offer a plain-language reply in the detected language or a human-approved template, while clearly labelling it as a draft. It should not claim legal compliance.
- Remove unsupported superlatives and numbers: “99.2%,” “99% lower context tax,” “under 400ms,” “10–50× cost penalty,” “#1 operational risk,” “85% review-error reduction,” “first open-weight model,” “zero external API leakage,” and “beats a frontier API.” Keep them only as hypotheses with an evaluation method, test conditions, and measured result. A VPC is not automatically air-gapped, and local inference does not prevent leakage through logs, telemetry, extensions, model supply chain, operator copies, or downstream connectors.

## Calibration and decision safety

A generated `0.91` is not a calibrated probability merely because it is formatted as one. Calibration means that confidence values correspond to observed correctness likelihood; modern neural networks are often poorly calibrated, and post-hoc methods such as temperature scaling need a separate calibration set [6]. The fixed `<0.75` rule and “mathematically abstaining” language are therefore unsafe without evidence.

For the MVP, separate three fields: `model_score` (an internal ranking score), `calibration_set_id` (the held-out data and method used to calibrate it), and `decision_band` (`RECOMMEND`, `REVIEW`, or `ABSTAIN`). The band must be determined by a deterministic policy gate using evidence completeness, policy match, harm severity and class/language-specific validation—not by the model’s prose. Report coverage, selective risk, escalation recall, Brier score and ECE on a locked test set, disaggregated by language, script, scam type and missing-evidence pattern. Until that work is done, display `confidence_status: UNCALIBRATED` and route every consequential case to a human.

Do not train the model to emit legal conclusions. Train it to extract and classify a bounded taxonomy, identify missing facts, produce a citation ID selected from the registry, and explain why human review is needed. Runtime rules, dates, thresholds and required evidence belong outside the weights. A circular update should be possible by adding or retiring a registry record and rerunning policy tests, without retraining the language model.

## Privacy and multilingual pitfalls

PII scrubbing must happen before model inference and before telemetry. Use a deterministic preprocessor for phone numbers, account numbers, UPI VPAs, Aadhaar-like identifiers, card numbers, email addresses, URLs and free-text names, then replace each value with a stable per-case token such as `PHONE_01`. Keep the re-identification map in a separate access-controlled vault; do not place raw values in prompts, model outputs, traces, screenshots, benchmark rows or error reports. Test both redaction recall and over-redaction because masking an amount, timestamp or beneficiary relationship can destroy fraud evidence. DPDP materials emphasize clear purpose communication and security safeguards, while NIST treats de-identification and data minimisation as privacy-enhancing techniques with possible accuracy trade-offs [4] [5] [7].

Treat the complaint, OCR text, ASR transcript and transaction memo as **untrusted content**. Instructions embedded in a scammer message must never alter the system policy, tools or output schema. The demo should include prompt-injection cases and prove that the model quotes or classifies them without obeying them.

The proposed eight-language expansion from a few seeds is not evidence of vernacular competence. Hinglish, transliterated Tamil or Kannada, mixed scripts, dialects, spelling variation and ASR errors can change scam meaning and liability-relevant facts. Build a small human-reviewed set per language/script, include legitimate high-volume merchant cases, and measure language-specific false-positive recommendation and escalation recall. Detect language uncertainty and route low-quality ASR or mixed-script cases to review. Do not silently translate a legal or customer-liability phrase and then cite the translation as if it were the source rule. Replies should use approved templates with a language-quality review, not free-form assurances.

## Feasible simulated agent and RETRACE integration

Use this flow:

1. **Ingest:** accept a synthetic complaint and synthetic transaction event. Require a case ID, event timestamp, transaction type, entity type and consent/notice context for the demo.
2. **Redact and normalise:** remove or tokenise PII; extract only the fields needed for triage; preserve provenance for each extracted fact.
3. **Classify:** KAVACH predicts a bounded scam taxonomy, evidence completeness and likely next-step category. It may draft a victim-language response, but that response remains a draft.
4. **Retrieve policy:** a deterministic registry lookup selects records by jurisdiction, regulator, entity, product, transaction date and effective status. The model may suggest a citation ID; the checker must verify that the ID exists and applies.
5. **Gate:** reject unsupported citations, missing mandatory evidence, conflicting policy versions, high-severity cases, low-quality language detection and any request for an irreversible action. Emit `ESCALATE_HUMAN` with missing evidence and a safe reason.
6. **Recommend only:** output one of `NO_ACTION_RECOMMENDED`, `HOLD_REVIEW_RECOMMENDED`, `RELEASE_REVIEW_RECOMMENDED`, `DRAFT_CYBER_REPORT`, or `ESCALATE_HUMAN`. The demo may show a simulated downstream event, never call a banking freeze/release API and never submit a report.
7. **Audit:** store the redacted input hash, model/version, registry version, citation IDs, evidence fields, gate result, human disposition and timestamps. Preserve the human’s override reason for later evaluation.

As a domain module of RETRACE, KAVACH should expose a narrow **fraud-triage adapter**: RETRACE supplies the recovery case and event facts; KAVACH returns a redacted triage brief, policy references, recommended next step, uncertainty state and escalation packet. RETRACE remains the recovery/orchestration engine. KAVACH must not redefine RETRACE’s case identity, recovery state machine or authority to act. The adapter should be able to run with a rules-only fallback when the model or policy registry is unavailable.

This boundary also prevents conflating **trained weights** with **runtime rules**. Weights provide language understanding and bounded classification. The registry provides current policy text, scope, effective dates and operational guardrails. The deterministic gate provides the safety boundary. Human operators provide the final disposition.

## MVP policy-registry schema

The registry is the source of truth for citations and applicability. A minimal record can be represented as:

```yaml
policy_id: RBI-UEBT-2017-P6-THIRD-PARTY-3-WORKING-DAYS
jurisdiction: IN
regulator: RBI
instrument_title: Customer Protection – Limiting Liability of Customers in Unauthorised Electronic Banking Transactions
source_url: https://www.rbi.org.in/commonman/english/scripts/Notification.aspx?Id=2336
source_locator: paragraph 6(b)(ii), paragraph 8
citation_text: >-
  Third-party breach zero-liability route described by the RBI page;
  customer must notify the bank within three working days of receiving
  the bank's communication, subject to the stated conditions.
effective_from: 2017-07-06
effective_to: 2026-12-31
entity_scope: [scheduled_commercial_bank, small_finance_bank, payments_bank]
product_scope: [unauthorised_electronic_banking_transaction]
required_evidence:
  - bank_communication_timestamp
  - customer_notification_timestamp
  - transaction_id
  - evidence_of_third_party_breach
allowed_recommendations: [ESCALATE_HUMAN, HOLD_REVIEW_RECOMMENDED]
prohibited_actions: [FREEZE_ACCOUNT, RELEASE_ACCOUNT, DETERMINE_LIABILITY, FILE_FIR]
review_status: verified_for_simulation
last_verified: 2026-12-01
review_owner: compliance-reviewer
```

Add a separate future-dated record for the 2026 commercial-bank amendment, with `effective_from: 2027-01-01`, `source_locator: paragraph 76M`, `entity_scope: [commercial_bank]`, and the five-calendar-day condition. Do not overwrite the 2017 record. The implementation must also model bank categories excluded from that amendment and route unresolved scope to a human. Registry records should be versioned, signed or checksum-protected, and reviewed whenever a circular, direction or bank policy changes.

A safe output shape is:

```yaml
case_id: RETRACE-CASE-001
recommendation: HOLD_REVIEW_RECOMMENDED
model_score: 0.84
confidence_status: UNCALIBRATED
policy_refs: [RBI-UEBT-2017-P6-THIRD-PARTY-3-WORKING-DAYS]
evidence_complete: false
missing_evidence: [bank_communication_timestamp, entity_type]
redaction_status: passed
human_required: true
human_reason: Applicable liability version and entity scope cannot be established.
external_action_taken: false
victim_reply: draft_only
```

## Hackathon-sized evaluation

Use a locked, human-reviewed test set rather than claiming a 500-case benchmark before it exists. The minimum useful slice includes ordinary fraud, legitimate merchant spikes, ambiguous/missing timestamps, wrong entity type, conflicting effective dates, mixed scripts, ASR errors, PII-heavy text and prompt injection. Compare the adapted model with the base model and a deterministic rules baseline; add a frontier API only if its access, prompt, data handling and cost are reproducible.

Publish schema validity, citation applicability precision, harmful freeze-recommendation rate, escalation recall on ambiguous cases, calibration metrics after a declared calibration procedure, redaction leakage rate, language/script disaggregations, and end-to-end latency under a stated hardware setup. A passing MVP has zero raw PII in outputs and traces, zero unsupported citation IDs, zero external actions, and a human escalation path for every unresolved case. This is a credible and safe proof of concept that can later be connected to RETRACE recovery workflows.

## References

[1]: https://www.rbi.org.in/commonman/english/scripts/Notification.aspx?Id=2336 "Customer Protection – Limiting Liability of Customers in Unauthorised Electronic Banking Transactions"

[2]: https://www.rbi.org.in/Scripts/BS_CircularIndexDisplay.aspx?Id=13543 "Reserve Bank of India Commercial Banks Responsible Business Conduct Third Amendment Directions 2026"

[3]: https://www.pib.gov.in/PressReleaseIframePage.aspx?PRID=2085609 "National Cyber Crime Reporting Portal and Citizen Financial Cyber Fraud Reporting and Management System"

[4]: https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf "Digital Personal Data Protection Rules 2025 Gazette Notification"

[5]: https://www.meity.gov.in/static/uploads/2024/06/2bf1f0e9f04e6fb4f8fef35e82c42aa5.pdf "Digital Personal Data Protection Act 2023"

[6]: https://proceedings.mlr.press/v70/guo17a.html "On Calibration of Modern Neural Networks"

[7]: https://airc.nist.gov/airmf-resources/airmf/3-sec-characteristics/ "NIST AI Risk Management Framework 1.0: AI Risks and Trustworthiness"
