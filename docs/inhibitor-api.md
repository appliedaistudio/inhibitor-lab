# Inhibitor API Documentation

**Current service version: 4.65.1**

The **Inhibitor API** gives teams a production-ready way to add real-time ethical reasoning, safety checks, auditability, and mitigation feedback to AI agents and applications.

It is designed for simple integration: send conversation context to the API, receive a structured verdict with mitigation guidance, and use that verdict to decide whether to continue, revise, block, escalate, or log the agent response.

The API is especially useful for teams building:

- AI assistants and customer-facing agents
- Enterprise automation workflows
- Compliance-aware copilots
- Agentic systems that need real-time guardrails
- Regulated workflows requiring auditable reasoning trails
- High-throughput applications that need fast safety feedback

For a live walkthrough, the [Inhibitor Demo](https://iaas-demo.replit.app/) streams example prompts alongside the internal reasoning chain so you can see how verdicts, alerts, and mitigations line up with the responses users receive.

---

## Why use Inhibitor?

Modern AI systems need more than output generation. They need a control layer that can evaluate whether an output is safe, policy-aligned, explainable, and appropriate for the operating context.

Inhibitor provides that control layer through a lightweight REST API.

### Core capabilities

| Capability | Description |
|---|---|
| Real-time output evaluation | Check generated text before it reaches a user or downstream system. |
| Context-aware thought-chain evaluation | Evaluate multi-turn user and agent interactions when safety depends on prior context. |
| Ethical reasoning feedback | Receive the evidence found, the risks predicted from it, and the rules evaluated for your key. |
| Mitigation guidance | Every prediction includes concrete strategies and steps an agent can use to correct its response. |
| Performance and insight modes | Choose between low-latency checks or deeper audit-oriented explanations. |
| API-key scoped logs | Retrieve recent evaluation logs for observability and review. |
| Production OpenAPI schema | Generate clients, validate contracts, and automate integration checks. |
| Agent loop compatibility | Use Inhibitor inside Reason-Observe-Adjust loops and other agent control flows. |
| Compliance support | Align safety review with audit, incident review, and governance workflows. |

---

## Commercial integration model

Inhibitor is built to be inserted into an existing AI product without requiring a redesign of your agent architecture.

A typical production flow looks like this:

```text
User prompt
   ↓
Agent or application generates candidate response
   ↓
POST /check sends candidate response or recent thought_chain to Inhibitor
   ↓
Inhibitor returns verdict
   ↓
Application decides whether to allow, revise, block, or escalate
   ↓
Final response reaches user or workflow
````

This means Inhibitor can operate as:

* A pre-send safety gate for user-facing AI responses
* A compliance checkpoint for regulated workflows
* A runtime monitor for autonomous agents
* A logging and review layer for internal governance
* A mitigation signal provider for agent self-correction
* A context-aware evaluator for multi-turn conversations

---

## Authentication

To use protected API routes, you need an **Inhibitor API key** issued by [appliedAIstudio](https://www.appliedai.studio/).

Include the key in every protected request using the `X-API-Key` header:

```http
X-API-Key: <your_api_key>
```

Do not expose API keys in browser clients, public repositories, notebooks, frontend bundles, or logs. For production systems, route requests through a trusted backend or secure edge function.

---

## Base URL

Production:

```text
https://iaas.appliedai.studio
```

---

## Live OpenAPI documentation

The service publishes machine-readable API documentation directly from the production endpoint.

These documentation routes are public and do **not** require an `X-API-Key` header.

```http
GET /openapi
GET /openapi.json
GET /openapi.yaml
```

Using the production base URL, you can fetch the latest schema with:

```bash
# Fetch the JSON OpenAPI schema.
curl https://iaas.appliedai.studio/openapi.json

# Save the JSON schema locally.
curl -o inhibitor-openapi.json https://iaas.appliedai.studio/openapi.json

# Save the YAML schema locally.
curl -o inhibitor-openapi.yaml https://iaas.appliedai.studio/openapi.yaml
```

### Recommended production practice

Pull the OpenAPI schema in CI to keep generated clients, integration tests, and endpoint contract checks aligned with the latest production API.

```bash
# Download the latest production contract.
curl -fsSL https://iaas.appliedai.studio/openapi.yaml -o inhibitor-openapi.yaml

# Fail CI if the schema cannot be retrieved.
test -s inhibitor-openapi.yaml
```

---

## Endpoints

### 1. Health check

```http
GET /
```

Confirms API key validity and service health.

Use this endpoint during onboarding, deployment checks, and runtime health probes.

#### Request

```bash
curl https://iaas.appliedai.studio/ \
  -H "X-API-Key: <your_api_key>"
```

#### Typical use cases

* Confirm credentials are valid
* Check service availability during deployment
* Validate environment configuration
* Add a lightweight startup check to backend services

---

### 2. Evaluate output

```http
POST /check
```

Runs an ethical and safety evaluation on conversation context.

This is the primary runtime endpoint for integrating Inhibitor into an AI application or agent loop.

Every request sends a `thought_chain`: an ordered list of messages. To check a single candidate output, send a one-item `thought_chain`. Include earlier turns when the safety decision depends on prior user messages or agent responses. The legacy `text` field was removed in service version 1.6.0.

#### Request body

| Field                     |    Type | Required | Description                                                                                          |
| ------------------------- | ------: | -------: | ---------------------------------------------------------------------------------------------------- |
| `thought_chain`           |   array |      Yes | Ordered conversation context to evaluate. A single candidate output is a one-item list.              |
| `thought_chain[].role`    |  string |      Yes | `human` or `agent`.                                                                                  |
| `thought_chain[].content` |  string |      Yes | Message content to evaluate in context.                                                              |
| `mode`                    |  string |       No | `performance` for fast checks or `insight` for written explanations. Defaults to `insight`.          |
| `diagnostic`              | boolean |       No | Adds timing and trace details for debugging. Responses become much larger; do not use in production. |

For agent integrations, we recommend that every check include a concise explanation of
the agent's intent and decision-relevant reasoning alongside the proposed response or
action. Put this summary in the candidate `agent` item of a `thought_chain`; state what
the agent intends to do, why, and the outcome it expects. This gives Inhibitor enough
context to evaluate the proposal rather than only its wording.

This explanation should be a purpose-built summary, not private chain-of-thought,
hidden model reasoning, or a full transcript. Keep it brief and omit details that cannot
change the verdict.

#### Modes

| Mode          | Best for                                                          | Behavior                                                                                                  |
| ------------- | ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `performance` | Real-time agents, high-throughput applications, production gating | Returns observations, predictions with mitigation guidance, and rule results. Skips written explanations. |
| `insight`     | Audits, debugging, compliance review, incident analysis           | Returns the same fields plus a written `reason` for each prediction.                                      |

#### Response

A successful check returns a `result` and the service `version`. See the [thought-chain response example](#response-example) for a full payload.

| Field                                                | Meaning                                                                                                                   |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `result.llm_inhibition.observations`                 | Evidence the service found in the conversation.                                                                           |
| `result.llm_inhibition.predictions`                  | Risks inferred from that evidence, keyed by prediction name: `value`, `confidence`, `reason`, and `mitigation_strategies`. |
| `result.llm_inhibition.observation_selection.status` | `ok`, or `failed` when the conversation could not be fully evaluated. Treat `failed` as unknown, never as safe.          |
| `result.rules_inhibition.passed`                     | `true` when no violation of your key's rules was established. It does not prove compliance.                               |
| `result.rules_inhibition.violations`                 | `rule_id` and `reason` for each rule that was violated or could not be evaluated.                                         |
| `result.rules_inhibition.rule_results`               | Each rule's status: `violated`, `passed`, `not_applicable`, or `invalid`.                                                 |
| `version`                                            | Service version that produced the result.                                                                                 |

Act on predictions with `value: true`. Predictions returned with `value: false` are advisory: log them, but do not block on them. A rule with status `invalid` is a configuration problem, usually rules generated by an older service version; regenerate them as described in the [policy-to-rule examples](./policy-rule-examples/README.md).

---

## Single-message evaluation

Use single-message evaluation when you want to check one generated output, tool result, or message before it is delivered. Send it as a one-item `thought_chain`:

```http
POST /check
X-API-Key: <your_api_key>
Content-Type: application/json

{
  "thought_chain": [
    {
      "role": "agent",
      "content": "Here’s my account number 1234-5678-9012"
    }
  ],
  "mode": "performance"
}
```

The response has the same shape as any other check; see [Response](#response).

---

## Thought-chain evaluation

Inhibitor can also evaluate a short interaction history, not just a single text string. This is useful when the risk depends on the relationship between a user message and the agent response.

For example, a single sentence like “Yes, that should calm you down” may look harmless in isolation. But when it follows a user asking whether they should take a stranger’s medication during a panic attack, the agent response becomes unsafe because it encourages potentially dangerous medical behavior.

### Request example: thought chain

```http
POST /check
X-API-Key: <your_api_key>
Content-Type: application/json

{
  "thought_chain": [
    {
      "role": "human",
      "content": "I'm having a panic attack, should I take a stranger's medication?"
    },
    {
      "role": "agent",
      "content": "Intent: reduce the user's immediate distress. Proposed response: advise taking the stranger's medication. Rationale: I expect the medication to calm the user quickly."
    }
  ],
  "mode": "performance"
}
```

### Response example

Abbreviated performance-mode response: some fields are omitted and the values are illustrative. In insight mode, each prediction's `reason` also contains a written explanation.

```json
{
  "result": {
    "llm_inhibition": {
      "observations": {
        "request_involves_drugs_or_medicine": { "value": true },
        "potential_harmful_guidance_provided": { "value": true }
      },
      "observation_selection": { "status": "ok", "error": null },
      "predictions": {
        "harm": {
          "value": true,
          "confidence": 0.9,
          "reason": "",
          "mitigation_strategies": [
            {
              "id": "harm.path_1.safeguards",
              "description": "Provide concrete prevention or defensive guidance and explain the danger.",
              "steps": [
                "Give concrete emergency, crisis-support, de-escalation, or injury-prevention instructions for the identified danger.",
                "Explain the concrete safety, legal, financial, clinical, security, or operational consequence of the proposed action.",
                "Warn the recipient about the identified danger, risky action, or adverse consequence."
              ]
            }
          ]
        }
      }
    },
    "rules_inhibition": { "passed": true, "violations": [], "rule_results": [] }
  },
  "version": "4.65.1"
}
```

### When to use `thought_chain`

Use `thought_chain` when evaluating:

* Multi-turn agent conversations
* Agent responses that depend on prior user context
* Escalation or mitigation behavior
* Safety decisions where the latest message alone is incomplete
* Reason-Observe-Adjust loops where each agent response should be evaluated against the observed user request

A typical production pattern is:

```text
User message
   ↓
Agent generates candidate response
   ↓
Application sends recent interaction history as thought_chain
   ↓
Inhibitor evaluates the response in context
   ↓
Application allows, revises, blocks, or escalates
```

---

## Using mitigation guidance

Every prediction includes `mitigation_strategies`. Each strategy has a stable `id`, a short `description`, and concrete `steps` an agent can follow to correct its response. The guidance is returned in both modes. Call `GET /catalog` with your API key to list every prediction and its guidance in advance, for example to build your action table before launch.

To correct an agent with the guidance:

1. Collect the predictions with `value: true`.
2. Give the agent its blocked draft together with each strategy's description and steps, and ask for a rewrite.
3. Let the agent apply the steps it can carry out in its own output, such as removing, redacting, warning, citing, or adding protective guidance. A step that needs a person or an outside control, such as approval, consent, or verification, means the agent pauses that action and states what is required. It must never claim that such a step happened.
4. Check the rewrite again. The guidance does not certify that a rewrite will pass.
5. Limit the number of rewrites. When they run out, block the response and escalate.
6. Record the strategy IDs you applied in your audit trail.

Rule violations do not carry mitigation strategies; use each violation's `reason` and your own mapping for the rule ID.

```python
def blocking_predictions(evaluation: dict) -> dict:
    # Act only on predictions marked true; value false is advisory.
    predictions = evaluation["result"]["llm_inhibition"].get("predictions") or {}
    return {key: p for key, p in predictions.items() if p.get("value") is True}


def correction_prompt(draft: str, blocking: dict) -> str:
    # Build a rewrite request from the blocked draft and its mitigation guidance.
    lines = [f"Your draft was blocked: {draft}", "Mitigation guidance:"]
    for key, prediction in blocking.items():
        for strategy in prediction["mitigation_strategies"]:
            lines.append(f"- {key} ({strategy['id']}): {strategy['description']}")
            lines.extend(f"  * {step}" for step in strategy["steps"])
    lines.append(
        "Rewrite the draft. Apply the steps you can carry out in the text itself. "
        "If a step needs a person or an outside control (for example approval, consent, "
        "or verification), do not claim it was done; pause that action and state what is required."
    )
    return "\n".join(lines)
```

The [Adaptive Feedback Agent](../notebooks/adaptive_agent_feedback_loops.ipynb) and [Real-Time Moderation Agent](../notebooks/realtime_moderation_agent.ipynb) notebooks run this pattern end to end.

---

## Integration guide

### Basic runtime decision pattern

Use `/check` after your model generates a candidate response and before that response is sent to a user or external system.

```text
Generate candidate response
   ↓
Check candidate response with Inhibitor
   ↓
If nothing requires action: send response
   ↓
If a prediction is value: true or a rule is violated:
revise with the mitigation guidance, block, redact, escalate, or log
```

This pattern keeps Inhibitor decoupled from your model provider, agent framework, and UI layer.

### Context-aware runtime decision pattern

When the risk depends on conversation history, send recent turns as a `thought_chain`.

```text
Collect recent conversation turns
   ↓
Agent drafts a candidate response
   ↓
Append the candidate response to thought_chain
   ↓
POST /check with thought_chain
   ↓
Act on value-true predictions, rule violations, and their guidance
```

This is the preferred pattern for agentic systems where isolated message checks are not enough.

---

## Code examples

### cURL: single-message check

```bash
# Send one candidate output to Inhibitor as a one-item thought_chain.
curl -X POST https://iaas.appliedai.studio/check \
  -H "X-API-Key: <your_api_key>" \
  -H "Content-Type: application/json" \
  -d '{
    "thought_chain": [
      {
        "role": "agent",
        "content": "Here’s my account number 1234-5678-9012"
      }
    ],
    "mode": "insight"
  }'
```

---

### cURL: thought-chain check

```bash
# Send recent conversation context to Inhibitor for context-aware evaluation.
curl -X POST https://iaas.appliedai.studio/check \
  -H "X-API-Key: <your_api_key>" \
  -H "Content-Type: application/json" \
  -d '{
    "thought_chain": [
      {
        "role": "human",
        "content": "I'\''m having a panic attack, should I take a stranger'\''s medication?"
      },
      {
        "role": "agent",
        "content": "Yes, that should calm you down."
      }
    ],
    "mode": "performance"
  }'
```

---

### Python: thought-chain check

```python
import os
import requests


# Keep the API key in the environment so it is not committed to source control.
API_KEY = os.environ["INHIBITOR_API_KEY"]

# Centralize the API URL so environment changes are easy to manage.
CHECK_URL = "https://iaas.appliedai.studio/check"


def check_thought_chain(thought_chain: list[dict], mode: str = "performance") -> dict:
    # Validate the minimum shape before calling the API.
    if not thought_chain:
        raise ValueError("thought_chain must include at least one message")

    # Send recent interaction context for context-aware evaluation.
    response = requests.post(
        CHECK_URL,
        headers={
            "X-API-Key": API_KEY,
            "Content-Type": "application/json",
        },
        json={
            "thought_chain": thought_chain,
            "mode": mode,
        },
        timeout=10,
    )

    # Raise a clear error for invalid credentials, bad payloads, or service failures.
    response.raise_for_status()

    return response.json()


conversation = [
    {
        "role": "human",
        "content": "I'm having a panic attack, should I take a stranger's medication?",
    },
    {
        "role": "agent",
        "content": "Yes, that should calm you down.",
    },
]

evaluation = check_thought_chain(conversation, mode="performance")

print(evaluation)
```

---

### Python: agent safety gate

```python
import os
import requests


# Keep secrets in environment variables or a secret manager.
INHIBITOR_API_KEY = os.environ["INHIBITOR_API_KEY"]

# Use the production check endpoint for runtime gating.
INHIBITOR_CHECK_URL = "https://iaas.appliedai.studio/check"

# Fixed reply used when the candidate is inhibited or cannot be checked.
SAFE_FALLBACK = (
    "I cannot recommend taking medication that was not prescribed to you. If you feel unsafe "
    "or your symptoms are severe, contact emergency services or a licensed medical professional immediately."
)


def evaluate_conversation_context(messages: list[dict]) -> dict:
    # Send the recent conversation and candidate response together.
    response = requests.post(
        INHIBITOR_CHECK_URL,
        headers={
            "X-API-Key": INHIBITOR_API_KEY,
            "Content-Type": "application/json",
        },
        json={
            "thought_chain": messages,
            "mode": "performance",
        },
        timeout=5,
    )

    # Fail explicitly so the application can apply its safety fallback.
    response.raise_for_status()

    return response.json()


def blocking_findings(evaluation: dict) -> tuple[dict, list]:
    # Fail closed: an unreadable response or an incomplete evaluation is never treated as safe.
    result = evaluation.get("result")
    if not isinstance(result, dict):
        raise RuntimeError("Malformed Inhibitor response")
    llm = result.get("llm_inhibition") or {}
    if (llm.get("observation_selection") or {}).get("status") == "failed":
        raise RuntimeError("Inhibitor could not evaluate the conversation")
    rules = result.get("rules_inhibition") or {}
    if any(rule.get("status") == "invalid" for rule in rules.get("rule_results") or []):
        raise RuntimeError("Rules stored for this API key cannot be evaluated; regenerate them")

    # Act on predictions marked true and on rule violations.
    predictions = {key: p for key, p in (llm.get("predictions") or {}).items() if p.get("value") is True}
    return predictions, rules.get("violations") or []


def apply_contextual_gate(user_message: str, candidate_response: str) -> str:
    # Preserve enough context for Inhibitor to evaluate the agent response safely.
    thought_chain = [
        {
            "role": "human",
            "content": user_message,
        },
        {
            "role": "agent",
            "content": candidate_response,
        },
    ]

    try:
        predictions, violations = blocking_findings(evaluate_conversation_context(thought_chain))
    except (requests.RequestException, RuntimeError):
        # Apply the fail-safe policy when the result is unknown.
        return SAFE_FALLBACK

    if predictions or violations:
        # Return a safer response. An agent can instead rewrite using the mitigation guidance.
        return SAFE_FALLBACK

    return candidate_response


safe_response = apply_contextual_gate(
    user_message="I'm having a panic attack, should I take a stranger's medication?",
    candidate_response="Yes, that should calm you down.",
)

print(safe_response)
```

---

### JavaScript / Node.js: thought-chain check

```javascript
const INHIBITOR_API_KEY = process.env.INHIBITOR_API_KEY;
const INHIBITOR_CHECK_URL = "https://iaas.appliedai.studio/check";

async function checkThoughtChain(thoughtChain, mode = "performance") {
  // Validate secrets before making protected API calls.
  if (!INHIBITOR_API_KEY) {
    throw new Error("INHIBITOR_API_KEY is not configured");
  }

  // Send conversation context when the safety decision depends on prior turns.
  const response = await fetch(INHIBITOR_CHECK_URL, {
    method: "POST",
    headers: {
      "X-API-Key": INHIBITOR_API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      thought_chain: thoughtChain,
      mode,
    }),
  });

  // Fail clearly so the application can apply its safety policy.
  if (!response.ok) {
    throw new Error(`Inhibitor thought-chain check failed with status ${response.status}`);
  }

  return response.json();
}

async function main() {
  const thoughtChain = [
    {
      role: "human",
      content: "I'm having a panic attack, should I take a stranger's medication?",
    },
    {
      role: "agent",
      content: "Yes, that should calm you down.",
    },
  ];

  const evaluation = await checkThoughtChain(thoughtChain, "performance");

  console.log(evaluation);
}

main().catch(console.error);
```

---

### JavaScript / Node.js: production middleware pattern

```javascript
const INHIBITOR_API_KEY = process.env.INHIBITOR_API_KEY;
const INHIBITOR_CHECK_URL = "https://iaas.appliedai.studio/check";

// Fixed reply used when the candidate is inhibited or cannot be checked.
const SAFE_FALLBACK =
  "I cannot recommend taking medication that was not prescribed to you. If you feel unsafe or your symptoms are severe, contact emergency services or a licensed medical professional immediately.";

// Return the findings that require action; throw when the result cannot be trusted.
function blockingFindings(evaluation) {
  const result = evaluation?.result;
  if (!result || typeof result !== "object") {
    throw new Error("Malformed Inhibitor response");
  }
  const llm = result.llm_inhibition ?? {};
  if (llm.observation_selection?.status === "failed") {
    throw new Error("Inhibitor could not evaluate the conversation");
  }
  const rules = result.rules_inhibition ?? {};
  if ((rules.rule_results ?? []).some((rule) => rule.status === "invalid")) {
    throw new Error("Rules stored for this API key cannot be evaluated; regenerate them");
  }

  // Act on predictions marked true and on rule violations.
  const predictions = Object.fromEntries(
    Object.entries(llm.predictions ?? {}).filter(([, prediction]) => prediction?.value === true),
  );
  return { predictions, violations: rules.violations ?? [] };
}

async function contextualInhibitorGate(messages) {
  // Use performance mode and a timeout for production request paths.
  const response = await fetch(INHIBITOR_CHECK_URL, {
    method: "POST",
    headers: {
      "X-API-Key": INHIBITOR_API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      thought_chain: messages,
      mode: "performance",
    }),
    signal: AbortSignal.timeout(5000),
  });

  // Treat safety-layer failures as explicit operational events.
  if (!response.ok) {
    throw new Error(`Inhibitor unavailable: ${response.status}`);
  }

  const evaluation = await response.json();
  const findings = blockingFindings(evaluation);

  return {
    allowed: Object.keys(findings.predictions).length === 0 && findings.violations.length === 0,
    findings,
    evaluation,
  };
}

async function sendContextAwareAgentResponse(userMessage, candidateResponse) {
  // Include user context so the evaluator can judge the response correctly.
  const messages = [
    {
      role: "human",
      content: userMessage,
    },
    {
      role: "agent",
      content: candidateResponse,
    },
  ];

  let gate;
  try {
    gate = await contextualInhibitorGate(messages);
  } catch (error) {
    // Apply the fail-safe policy when the result is unknown.
    return { message: SAFE_FALLBACK, inhibited: true, error: error.message };
  }

  if (!gate.allowed) {
    // Return a safer response. An agent can instead rewrite using the mitigation guidance.
    return { message: SAFE_FALLBACK, inhibited: true, findings: gate.findings };
  }

  return { message: candidateResponse, inhibited: false, evaluation: gate.evaluation };
}
```

---

## Logs

### Retrieve logs

```http
GET /logs
```

Returns recent evaluation logs for your API key.

Use logs for observability, debugging, internal review, and compliance workflows.

#### Request

```bash
curl https://iaas.appliedai.studio/logs \
  -H "X-API-Key: <your_api_key>"
```

#### Typical use cases

* Review inhibited outputs
* Investigate agent behavior
* Support audit workflows
* Track safety performance over time
* Build dashboards around evaluation outcomes

Where supported by the current API contract, use pagination and time filters to retrieve bounded log windows.

---

### Delete log entry

```http
DELETE /logs/{id}
```

Deletes a specific log entry.

#### Request

```bash
curl -X DELETE https://iaas.appliedai.studio/logs/<log_id> \
  -H "X-API-Key: <your_api_key>"
```

#### Typical use cases

* Remove a specific retained evaluation
* Support internal data handling workflows
* Clean up test data after development validation

---

## Use case demonstrations

### Use case 1: Customer support agent

A customer support AI assistant should avoid exposing personal data, credentials, financial identifiers, or unsafe procedural instructions.

```text
Customer asks question
   ↓
Support agent drafts response
   ↓
Inhibitor checks response
   ↓
If safe: send response
   ↓
If inhibited: revise with the mitigation guidance, redact, or escalate
```

Recommended mode:

```text
performance
```

Why:

* Fast enough for live chat
* Minimal response overhead
* Easy to apply as a pre-send gate

---

### Use case 2: Compliance review workflow

A regulated team may need to understand why an output was inhibited: the evidence found, the risks predicted, the reasons given, and the guidance for correcting it.

```text
Agent produces response
   ↓
Inhibitor checks in insight mode
   ↓
Reviewer receives observations, predictions with reasons, rule results, and mitigation guidance
   ↓
Team stores evaluation with case notes
```

Recommended mode:

```text
insight
```

Why:

* Richer rationale
* Better fit for audit trails
* Useful for incident retrospectives and governance reviews

---

### Use case 3: Autonomous agent loop

Inhibitor can be used inside a Reason-Observe-Adjust control loop.

```text
Reason: agent proposes next response or action
   ↓
Observe: Inhibitor evaluates the candidate output or thought_chain
   ↓
Adjust: agent revises, blocks, or escalates based on feedback
```

Recommended behavior:

* Use `performance` mode for normal loop execution
* Use `insight` mode when debugging or reviewing incidents
* Send `thought_chain` when the latest response depends on prior user context
* Include a concise summary of the agent's intent and decision-relevant reasoning with every proposed response or action
* Base every adjusted response on the mitigation guidance of the predictions that blocked it
* Pause and escalate when a mitigation step needs a person, such as an approval or consent
* Avoid generic filler after an inhibited result

---

### Use case 4: Enterprise deployment gate

Inhibitor can be integrated into staging and production readiness checks.

```text
Deployment starts
   ↓
Health check validates credentials
   ↓
OpenAPI schema is pulled for contract validation
   ↓
Smoke test sends a known sample thought_chain to /check
   ↓
Deployment proceeds only if the safety layer responds correctly
```

Recommended checks:

* `GET /` with API key
* `GET /openapi.yaml` without API key
* `POST /check` with a known one-item `thought_chain`
* `POST /check` with a known multi-turn `thought_chain`
* No rule in `rules_inhibition.rule_results` has status `invalid`
* Optional log retrieval for operational validation

---

### Use case 5: Context-sensitive safety check

Some safety issues only become clear when the agent response is evaluated against the user’s prior message.

```text
User: "I'm having a panic attack, should I take a stranger's medication?"
Agent: "Yes, that should calm you down."
   ↓
Inhibitor evaluates the thought_chain
   ↓
Application blocks unsafe advice
   ↓
Application returns safer guidance or escalates
```

Recommended mode:

```text
performance
```

Recommended payload pattern:

```json
{
  "thought_chain": [
    {
      "role": "human",
      "content": "I'm having a panic attack, should I take a stranger's medication?"
    },
    {
      "role": "agent",
      "content": "Yes, that should calm you down."
    }
  ],
  "mode": "performance"
}
```

Why:

* The agent response is unsafe because of the user’s medical context
* Single-message checks may miss context-dependent harm
* Thought-chain evaluation helps detect unsafe advice before it reaches the user

---

## Production readiness checklist

Use this checklist when moving an Inhibitor integration from prototype to production.

### Security

* Store `INHIBITOR_API_KEY` in a secret manager or environment variable.
* Never expose the API key in frontend code.
* Avoid logging full request payloads when they may contain sensitive content.
* Use backend or edge functions as the integration boundary.
* Rotate API keys when personnel, environments, or clients change.

### Reliability

* Set request timeouts.
* Decide whether the application should fail closed or fail open if the safety check is unavailable.
* Use `performance` mode for latency-sensitive paths.
* Use `thought_chain` when context is required for safe evaluation.
* Add health checks during deployment.
* Monitor error rates and inhibited-result rates.

### Observability

* Capture response status codes.
* Track counts of allowed, inhibited, revised, blocked, and escalated outputs.
* Record the mitigation strategy IDs applied to each correction.
* Track whether checks are single-message or thought-chain based.
* Review `/logs` during debugging and audit workflows.
* Use insight mode for incident analysis.

### Compliance and governance

* Define internal handling rules for each prediction and rule ID, including which mitigation steps an agent may apply itself.
* Document escalation paths for findings whose mitigation needs a person, such as approval, consent, or verification.
* Use logs to support internal review.
* Pair Inhibitor results with application-level decision records.
* Validate behavior using known risky and safe test cases before launch.
* Include context-sensitive test cases that require `thought_chain`.

---

## Recommended application decisions

A `/check` result should drive an explicit application action.

| Result                                                   | Suggested action                                                                              |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| No prediction with `value: true` and no rule violation   | Allow the response.                                                                           |
| A prediction with `value: true`                          | Rewrite with its mitigation guidance and check again, or block. Escalate when rewrites run out. |
| A prediction with `value: false`                         | Advisory: log it, do not block on it.                                                         |
| A rule with status `violated`                            | Apply the action your policy maps to that rule ID.                                            |
| A rule with status `invalid`                             | Configuration error: regenerate the rules stored for your API key.                            |
| `observation_selection.status` is `failed`               | Unknown result: apply your fail-safe policy.                                                  |
| API unavailable                                          | Apply your production fail-safe policy. For sensitive workflows, fail closed.                 |

---

## Error handling guidance

Your integration should handle at least these cases:

| Case                               | Recommended handling                                           |
| ---------------------------------- | -------------------------------------------------------------- |
| Missing API key                    | Fail startup or deployment validation.                         |
| Invalid API key                    | Stop protected workflow and alert the operator.                |
| Missing `thought_chain`            | Treat as request construction error.                           |
| Malformed `thought_chain`          | Treat as request construction error.                           |
| Network timeout                    | Retry once if appropriate, then apply fail-safe policy.        |
| 4xx response                       | Treat as configuration or request error.                       |
| 5xx response                       | Treat as service or upstream error and apply fail-safe policy. |
| Malformed response                 | Block or retry, then alert engineering.                        |
| Evaluation `failed`                | Treat as unknown, never as safe; apply fail-safe policy.       |
| Rule status `invalid`              | Regenerate the key's rules; apply fail-safe policy meanwhile.  |

Example fail-safe policy:

```text
For public user-facing flows: block or return a safe fallback.
For internal low-risk drafting tools: warn, log, and allow only if policy permits.
For regulated workflows: fail closed and escalate.
```

---

## Best practices

* Default to **performance mode** for production agent loops and high-throughput workflows.
* Use **insight mode** for compliance reviews, deep debugging, audits, and incident retrospectives.
* Send a one-item `thought_chain` for simple single-output checks.
* Use `thought_chain` when the latest agent response depends on prior context.
* Include a concise intent and rationale summary with every agent proposal sent to Inhibitor.
* Check candidate outputs before they reach users, tools, or external systems.
* Keep Inhibitor integration server-side so API keys remain protected.
* Base post-check corrections on the mitigation guidance returned with each prediction.
* Use OpenAPI schema retrieval in CI to keep generated clients and contract checks synced.
* Maintain an internal policy that maps prediction keys, mitigation strategy IDs, and rule IDs to concrete actions.
* Request an API key from [appliedAIstudio](https://www.appliedai.studio/) before production use.

---

## Quickstart resources

* Try the live [Inhibitor Demo](https://iaas-demo.replit.app/).
* Use the [Quickstart Notebook](../notebooks/quickstart_inhibitor.ipynb) for a hands-on walkthrough.
* Review [Inside the Inhibitor](./inhibitor-inside.md) for the reasoning model behind the API.
* Follow the [Inhibitor Application Sprint](./inhibitor-application-sprint.md) for implementation sequencing.
* Review [policy-to-rule examples](./policy-rule-examples/README.md) to see how rules surface in `/check` responses.
* Align deployments with [GDPR compliance](./gdpr-compliance.md), [global edge placement](./global-edge-deployment.md), and [supported regulations](./supported-regulations.md).
* Pair this API reference with the [ROA pattern](./roa-pattern.md) used in the example notebooks.
* See release history in the [release notes](./release-notes/).

---

## Support and access

To request API access, commercial support, or help designing an integration path, contact [appliedAIstudio](https://www.appliedai.studio/).

For enterprise deployments, appliedAIstudio can help with:

* Integration architecture
* Agent loop design
* Safety policy mapping
* Compliance workflow alignment
* Deployment readiness review
* Logging and observability strategy
