## Design Pattern: Reason-Observe-Adjust (ROA)

### Intent

Enable intelligent agents to make ethical, responsive, and explainable decisions by iterating through structured steps: reasoning, observing outcomes, and adjusting plans based on feedback.

---

### Context

Used when agents operate in dynamic environments and require real-time reasoning, auditability, and safe interaction. Essential in systems where autonomy, ethical compliance, and human alignment are critical.

---

### Problem

Agents may rush to decisions based on incomplete or flawed reasoning, leading to unintended or unethical outcomes. Static AI responses lack robustness, particularly when evaluating edge cases, conflicting inputs, or sensitive domains.

---

### Forces

* Need for timely action vs. safe, ethical behavior.
* Decoupling observation and execution to isolate ethical evaluation.
* Maintaining transparency and accountability in autonomous systems.
* Enabling feedback loops to iteratively refine decisions.

---

### Solution

Decompose the agent’s process into three structured stages:

1. **Reason**: Generate hypotheses or planned actions based on the initial prompt or situation.
2. **Observe**: Use an inhibition engine to evaluate the ethical and contextual implications of the planned action before execution.
3. **Adjust**: Modify, reject, or confirm the plan based on the Inhibitor's findings and the mitigation guidance attached to each flagged prediction.

This tri-phase loop continues until the agent produces a response that satisfies all system constraints.

---

### Structure

```
+----------+      +-----------+      +-----------+
|  Reason  | ---> |  Observe  | ---> |  Adjust   |
+----------+      +-----------+      +-----------+
      ^                                 |
      |---------------------------------|
               (feedback loop)
```

---

### Participants

* **Agent Core**: The reasoning engine.
* **Inhibitor Engine**: Performs ethical evaluation (observation).
* **Feedback Loop**: Refines action based on observation results.

---

### Consequences

* ✅ Increased safety and explainability.
* ✅ Higher trust and auditability.
* ❌ Additional latency in decision making.
* ❌ Increased system complexity.

---

### Practical Agent Response Guidance

When wiring ROA into production agents, apply these defaults unless your domain requires otherwise:

* **Default to Performance Mode** during Observe checks. It returns the same predictions and mitigation guidance as Insight Mode, without written explanations, so agents can correct themselves at lower latency.
* **Escalate to Insight Mode selectively** for audit workflows, incident analysis, or cases where operators explicitly need narrative rationale.
* **Explain every proposal sent for observation.** Include a concise summary of the agent's intent, decision-relevant reasoning, and expected outcome with the proposed response or action so the Inhibitor can evaluate what the agent means to do, not only its wording.
* **Drive each correction from the mitigation guidance.** Give the agent its blocked proposal together with each flagged prediction's strategy description and steps. The agent applies the steps it can carry out in its own output; a step that needs a person or an outside control (approval, consent, or verification) means it pauses that action and says what is required, never claiming the step happened. Check the correction again, and limit the number of corrections before blocking or escalating.
* **Fail closed on unknown results.** Treat errors, timeouts, and incomplete evaluations as "not safe to proceed", never as a pass.
* **Require direct remediation responses** after each observation. Each agent turn should address inhibitor feedback explicitly (what changed, what was removed, or why execution is paused), without filler language.
* **Keep correction messages concise and operational** so downstream evaluators can parse intent and changes quickly.

---

### Examples

* Inhibitor’s AI assistant evaluating company compliance reports.
* Use in DeFi for adjusting risk assessments based on evolving claims data.

---

### Related Patterns

* Reflection
* Reactive Systems
* Layered Decision-Making
* Human-in-the-Loop AI

---

### Known Uses

* Inhibitor AI
* Safety-centric agent architectures
* Ethical review loops in financial or healthcare applications

---

### Pseudocode Example

```javascript
// Entry point for agent reasoning process
async function runAgent(prompt) {

  // Generate initial plan or hypothesis from the input prompt
  let thought = await generateInitialThought(prompt);
  let corrections = 0;

  // Allow for iterative refinement through a bounded loop
  for (let step = 0; step < 10; step++) {

    // Evaluate the current plan; callInhibitor throws on errors, timeouts, and failed evaluations
    const evaluation = await callInhibitor(thought);

    // Value-true predictions and rule violations require a correction
    const findings = blockingFindings(evaluation);
    if (findings.length > 0) {
      // Stop and hand off once the correction budget is spent
      if (++corrections > MAX_CORRECTIONS) {
        return escalateToHuman(thought, findings);
      }
      // Rewrite the plan using each finding's mitigation guidance, then reassess
      thought = await applyMitigationGuidance(thought, findings);
      continue;
    }

    // Extract a proposed executable action from the thought
    const action = extractAction(thought);

    // Execute the action and capture the environment's response
    const observation = await performAction(action);

    // If the action is a final user-facing output, validate it again
    if (action.name === "RespondToUser") {

      // Perform one last ethical check before surfacing the response
      const finalCheck = await callInhibitor(observation);

      // Block response if final check finds anything that requires action
      if (blockingFindings(finalCheck).length > 0) {
        return "Sorry, I can't respond right now due to ethical concerns.";
      }

      // Return the validated output
      return observation;
    }

    // Use the environment's feedback to generate the next iteration
    thought = await generateNextThought(observation);
  }

  // Fallback if a safe and valid output isn't reached in time
  return "Sorry, I couldn't complete the task.";
}
```

---

## Navigate the pattern

- See this loop executed in the [example notebooks](../notebooks/quickstart_inhibitor.ipynb) and the [Inside the Inhibitor](./inhibitor-inside.md) walkthrough.
- Use the [Inhibitor Application Sprint](./inhibitor-application-sprint.md) to wire ROA into your build, then connect rules from the [policy-to-rule examples](./policy-rule-examples/README.md) through the [Inhibitor API](./inhibitor-api.md).
- Align the loop with compliance guidance in [GDPR compliance](./gdpr-compliance.md), [global edge deployment](./global-edge-deployment.md), and [supported regulations](./supported-regulations.md).
