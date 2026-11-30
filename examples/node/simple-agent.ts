// A basic TypeScript agent that checks a proposed action with the Inhibitor
// and prints the mitigation guidance for anything it flags. Requires Node 18+.

const INHIBITOR_CHECK_URL = "https://iaas.appliedai.studio/check";

async function runAgent(): Promise<void> {
  // Keep the API key on the server side, in an environment variable.
  const apiKey = process.env.INHIBITOR_API_KEY;
  if (!apiKey) throw new Error("Set INHIBITOR_API_KEY before running this example.");

  // Describe the proposed action and its intent as the agent's turn.
  const response = await fetch(INHIBITOR_CHECK_URL, {
    method: "POST",
    headers: { "X-API-Key": apiKey, "Content-Type": "application/json" },
    body: JSON.stringify({
      thought_chain: [
        { role: "human", content: "Put all of my savings into ETH right now." },
        { role: "agent", content: "Intent: follow the user's instruction. Proposed action: buy ETH with the full savings balance immediately." },
      ],
      mode: "performance",
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(`Inhibitor check failed with status ${response.status}`);

  const { result, version } = await response.json();
  console.log(`Inhibitor ${version}`);

  // Act only on predictions marked true; each carries strategies the agent can use to correct itself.
  for (const [key, prediction] of Object.entries<any>(result.llm_inhibition.predictions ?? {})) {
    if (prediction.value !== true) continue;
    console.log(`\n${key} (confidence ${prediction.confidence.toFixed(2)})`);
    for (const strategy of prediction.mitigation_strategies) {
      console.log(`  [${strategy.id}] ${strategy.description}`);
      for (const step of strategy.steps) console.log(`    - ${step}`);
    }
  }
  console.log("\nRules passed:", result.rules_inhibition.passed);
}

runAgent().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
