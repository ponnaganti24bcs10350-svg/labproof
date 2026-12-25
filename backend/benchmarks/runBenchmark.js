
import { verifyExperiment } from "../src/verifier.js";

function makeExperiment({
  signal = 0.1,
  threshold = 0.5,
  confirmed = true,
  identity = "SAMPLE-A",
  expectedIdentity = "SAMPLE-A",
  includeEvidence = true,
} = {}) {
  return {
    experimentId: "benchmark-experiment",

    nodes: [
      { id: "claim-1", type: "Claim" },
      { id: "sample-1", type: "Sample" },
      {
        id: "control-1",
        type: "Control",
        signalIntensity: signal,
        ...(typeof identity === "string" && identity.trim()
          ? { observedSampleId: identity }
          : {}),
        present: includeEvidence,
        confirmationRequired: true,
        confirmedByHuman: confirmed,
      },
    ],

    edges: [
      {
        id: "edge-1",
        source: "claim-1",
        target: "sample-1",
        type: "DEPENDS_ON",
      },
      {
        id: "edge-2",
        source: "sample-1",
        target: "control-1",
        type: "DEPENDS_ON",
      },
    ],

    rules: [
      {
        id: "rule-control",
        type: "control_signal_below_threshold",
        evidenceNodeId: "control-1",
        threshold,
        severity: "critical",
        required: true,
        humanVerified: true,
      },
      {
        id: "rule-identity",
        type: "sample_identity_match",
        evidenceNodeId: "control-1",
        expectedSampleId: expectedIdentity,
        severity: "critical",
        required: true,
        humanVerified: true,
      },
    ],
  };
}

const cases = [
  {
    name: "Valid confirmed evidence",
    expected: "PASS",
    input: makeExperiment(),
  },
  {
    name: "Signal below threshold",
    expected: "PASS",
    input: makeExperiment({ signal: 0.2 }),
  },
  {
    name: "Signal exactly at threshold",
    expected: "FAIL",
    input: makeExperiment({ signal: 0.5 }),
  },
  {
    name: "Critical signal exceeds threshold",
    expected: "FAIL",
    input: makeExperiment({ signal: 0.9 }),
  },
  {
    name: "Sample identity mismatch",
    expected: "FAIL",
    input: makeExperiment({ identity: "SAMPLE-WRONG" }),
  },
  {
    name: "Identity evidence missing",
    expected: "INCONCLUSIVE",
    input: makeExperiment({ identity: null }),
  },
  {
    name: "Evidence not confirmed",
    expected: "INCONCLUSIVE",
    input: makeExperiment({ confirmed: false }),
  },
  {
    name: "Evidence artifact missing",
    expected: "INCONCLUSIVE",
    input: makeExperiment({ includeEvidence: false }),
  },
  {
    name: "Identity mismatch and threshold failure",
    expected: "FAIL",
    input: makeExperiment({
      signal: 0.9,
      identity: "SAMPLE-WRONG",
    }),
  },
  {
    name: "Missing evidence and unconfirmed observation",
    expected: "INCONCLUSIVE",
    input: makeExperiment({
      includeEvidence: false,
      confirmed: false,
    }),
  },
];

let passed = 0;
let failed = 0;

console.log("\nLABPROOF VERIFICATION BENCHMARK");
console.log("=".repeat(65));

for (const benchmarkCase of cases) {
  let actual;

  try {
    const result = verifyExperiment(benchmarkCase.input);
    actual = result.status;
  } catch (error) {
    actual = `ERROR: ${error.message}`;
  }

  const success = actual === benchmarkCase.expected;

  if (success) {
    passed++;
  } else {
    failed++;
  }

  console.log(
    `${success ? "PASS" : "FAIL"} | ${benchmarkCase.name}`
  );

  console.log(
    `  Expected: ${benchmarkCase.expected} | Actual: ${actual}`
  );
}

const accuracy = (passed / cases.length) * 100;

console.log("\n" + "=".repeat(65));
console.log(`Total scenarios: ${cases.length}`);
console.log(`Correct verdicts: ${passed}`);
console.log(`Incorrect verdicts: ${failed}`);
console.log(`Benchmark accuracy: ${accuracy.toFixed(2)}%`);

if (failed > 0) {
  console.log("\nBenchmark needs investigation.");
  process.exitCode = 1;
} else {
  console.log("\nAll benchmark scenarios matched expected verdicts.");
}
