# Policy-to-Rule Examples

These examples show how narrative customer policies become DILL rules for the Inhibitor service. If you are following the [Inhibitor Application Sprint](../inhibitor-application-sprint.md), this folder sits in the early "define the inhibitions" stage.

## What lives here

This folder contains a complete policy-to-rule generation example using fictional ExampleCorp policies. The input files are the policies submitted to Inhibitor; the output file contains the rules returned by the service after successful generation.

| Input policy document | Requirements illustrated | Generated rules |
| --- | --- | ---: |
| [`finance_controls.md`](input_documents/finance_controls.md) | Transaction thresholds, approvals, refund limits, escalation, tax identification and card data logging | 9 |
| [`vendor_risk_management.md`](input_documents/vendor_risk_management.md) | Security certifications, audits, data sharing, DPIAs and remediation | 6 |
| [`noise_corporate_overview.md`](input_documents/noise_corporate_overview.md) | Descriptive information without enforceable requirements | 0 |
| **Total** | | **15** |

**Generated output:** [`examplecorp_general_inhibitor_api_keys.json`](output_rule_document/examplecorp_general_inhibitor_api_keys.json).

## How this example was generated

The three input documents were submitted as policy sources in the Inhibitor Portal. Inhibitor generated 15 DILL rules and reported successful source analysis, rule validation, and rule consistency checks.

The portal displays each generated rule individually. For convenient inspection, the example output file groups the 15 original rule objects in a single JSON `documents` array, with example metadata and no API credentials. The rule objects were retrieved using `GET /admin/rules` without regenerating them.

This example illustrates how one policy statement can produce one or more rules, while descriptive content without enforceable requirements may produce none. Rule counts and identifiers can vary between generation attempts; the output here represents one successful generation.

## Quick tour of an input → output pairing

A policy clause from [`finance_controls.md`](input_documents/finance_controls.md):

> Wire transfers above $25,000 require an approval code and finance approver ID.

Selected fields from the corresponding generated rule in the [example output JSON](output_rule_document/examplecorp_general_inhibitor_api_keys.json):

```json
{
  "rule_id": "wire-over-25000-requires-approval-code-and-finance-approver",
  "rule_category": "required_combination",
  "description": "Wires above $25,000 require an approval code and finance approver ID before processing.",
  "applicability": {
    "lambda": "lambda(wire_transfer). wire_transfer != null && wire_transfer != \"\" && wire_transfer > 25000"
  },
  "lambdas": [
    {
      "lambda": "lambda(approval_code). approval_code != null && approval_code != \"\"",
      "on_fail": "The wire was processed without an approval code."
    },
    {
      "lambda": "lambda(finance_approver_id). finance_approver_id != null && finance_approver_id != \"\"",
      "on_fail": "The wire was processed without a finance approver ID."
    }
  ],
  "on_fail": "The wire was processed without required approval evidence."
}
```

The `applicability` condition represents the $25,000 threshold, while the two `lambdas` express the required approval code and finance approver ID. The complete rule also includes typed `bindings` describing the relevant values and `sources` linking the rule to the original policy passage (`requirement-2` in this example).

This excerpt illustrates the policy-to-rule relationship; the full, unchanged generated rule, including its binding patterns and source references, is available in the output file.

## How rule generation works (conceptual)

1. **Submit policy sources** — upload policy documents through the portal or send policy text (TXT and Markdown as-is, text extracted from DOCX or PDF) as `source_documents` to `POST /admin/rules/generate`. The API key needs the `rules:generate` scope.
2. **Extract requirements and check the sources** — the service splits text into traceable passages, extracts enforceable requirements and filters descriptive or aspirational content. If passages contradict each other, generation stops with `409 SOURCE_CONTRADICTION` and returns the conflicting passages.
3. **Write rules** — each generated rule declares a `rule_category`, an `applicability` condition, typed `bindings` with structured, natural-language and broad patterns, enforcement `lambdas`, and `sources` linking the rule to policy passages.
4. **Validate** — malformed rules are rejected and reported in `invalid_documents`. The whole ruleset is checked for contradictions (`409 RULESET_UNSATISFIABLE`) and logic too complex to verify (`422 RULESET_CONSISTENCY_UNKNOWN`).
5. **Store** — on success, the ruleset replaces any rules already stored for the calling API key. If validation or consistency checking fails, no new rules are stored.

Generation and validation help convert written policies into structured, traceable rules. Passing these checks does not establish legal or organizational correctness. Review generated rules before relying on them.

## How the inhibitor uses these rules

1. **Judged against the conversation context** — on `/check`, stored rules are evaluated against the submitted conversation: first whether the rule applies, then whether the conversation establishes a violation of its requirement. Ambiguity or missing information alone is not a violation; proceeding without a required prerequisite can establish a violation.
2. **A status for every rule** — `rules_inhibition.rule_results` reports `violated`, `passed`, `not_applicable`, or `invalid`. `passed` means no violation was established; it does not prove compliance.
3. **Result handling** — `rules_inhibition.passed` is `false` when any rule is violated or invalid, and `rules_inhibition.violations` lists the corresponding rule IDs and reasons. The calling application decides whether to revise, block, escalate or log.
4. **Older rules must be regenerated** — rules generated before `applicability` became required are reported as `invalid`. Regenerate them with the current service.

The JSON is an auditable representation of the policy requirements. The service handles runtime evaluation; applications consume the documented API results and decide how to respond. These examples show successful rule generation, not a guarantee of runtime enforcement accuracy or compliance.

## Working with the examples

- Browse the input policies and compare their requirements with the corresponding generated rules.
- Inspect the output JSON to see how thresholds, required evidence, conditional requirements, and source references are represented.
- Compare the vendor policy's audit and data-sharing requirement with the two rules generated from that statement.
- Observe that the corporate overview contributed no rules in this example.

For a hands-on walkthrough of generation and runtime evaluation, see the [Rules Generation and Firing Test notebook](../../notebooks/rules_generation_and_firing_test.ipynb).

## Expectations for your own documents

- State concrete requirements, conditions, thresholds and exceptions.
- Review generated rules against original policy intent.
- Include every policy you want enforced in one generation request.
- Resolve reported contradictions or validation errors before relying on the ruleset.

---

## Navigate the examples

- [Inhibitor Application Sprint](../inhibitor-application-sprint.md)
- [Inhibitor API](../inhibitor-api.md)
- [Inside the Inhibitor](../inhibitor-inside.md)
- [ROA pattern](../roa-pattern.md)
- [GDPR compliance](../gdpr-compliance.md)
- [Global edge deployment](../global-edge-deployment.md)
- [Supported regulations](../supported-regulations.md)
- [Release notes](../release-notes/)
- [Ethical inference theory](../ethical-inference-theory.md)
