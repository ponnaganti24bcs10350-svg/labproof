
import test from "node:test";
import assert from "node:assert/strict";

import { verifyExperiment } from "../src/verifier.js";

function makeExperiment({
  signal = 0.1,
  threshold = 0.5,
  severity = "critical",
  confirmed = true,
  identity = "SAMPLE-A",
  expectedIdentity = "SAMPLE-A",
  includeEvidence = true,
  addViolationEdge = false,
} = {}) {
  const nodes = [
    { id: "claim-1", type: "Claim" },
    { id: "sample-1", type: "Sample" },
    {
      id: "control-1",
      type: "Control",
      signalIntensity: signal,
      observedSampleId: identity,
      present: includeEvidence,
      confirmationRequired: true,
      confirmedByHuman: confirmed,
    },
  ];

  const edges = [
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
  ];

  if (addViolationEdge) {
    edges.push({
      id: "edge-3",
      source: "control-1",
      target: "rule-1",
      type: "VIOLATES",
    });
  }

  return {
    experimentId: "demo-1",
    nodes,
    edges,
    rules: [
      {
        id: "rule-1",
        type: "control_signal_below_threshold",
        evidenceNodeId: "control-1",
        threshold,
        severity,
        required: true,
        humanVerified: true,
      },
      {
        id: "rule-2",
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

test("valid experiment returns PASS", () => {
  const result = verifyExperiment(makeExperiment());

  assert.equal(result.status, "PASS");
});

test("failed critical control returns FAIL", () => {
  const result = verifyExperiment(
    makeExperiment({ signal: 0.8 })
  );

  assert.equal(result.status, "FAIL");
});

test("unconfirmed critical observation returns INCONCLUSIVE", () => {
  const result = verifyExperiment(
    makeExperiment({ confirmed: false })
  );

  assert.equal(result.status, "INCONCLUSIVE");
});

test("sample identity mismatch fails critical rule", () => {
  const result = verifyExperiment(
    makeExperiment({ identity: "SAMPLE-B" })
  );

  assert.equal(result.status, "FAIL");
});

test("missing required evidence returns INCONCLUSIVE", () => {
  const result = verifyExperiment(
    makeExperiment({ includeEvidence: false })
  );

  assert.equal(result.status, "INCONCLUSIVE");
});

test("multi-hop dependency failure propagates to claim", () => {
  const result = verifyExperiment(
    makeExperiment({
      signal: 0.9,
      addViolationEdge: true,
    })
  );

  assert.equal(result.status, "FAIL");

  assert.ok(
    result.issues.some(
      (item) => item.code === "DEPENDENCY_FAILURE"
    )
  );

  assert.ok(
    result.trace.visitedNodes.includes("control-1")
  );
});

test("invalid graph returns INCONCLUSIVE", () => {
  const experiment = makeExperiment();

  experiment.edges.push({
    id: "broken-edge",
    source: "claim-1",
    target: "missing-node",
    type: "DEPENDS_ON",
  });

  const result = verifyExperiment(experiment);

  assert.equal(result.status, "INCONCLUSIVE");

  assert.ok(
    result.issues.some(
      (item) => item.code === "SCHEMA_ERROR"
    )
  );
});
 
test("critical FAIL takes precedence over unresolved evidence", () => {
  const experiment = makeExperiment({
    signal: 0.9,
    confirmed: false,
  });

  const result = verifyExperiment(experiment);

  assert.equal(result.status, "FAIL");

  assert.ok(
    result.issues.some(
      (item) => item.code === "CONTROL_THRESHOLD_FAILED"
    )
  );

  assert.ok(
    result.issues.some(
      (item) => item.code === "OBSERVATION_UNCONFIRMED"
    )
  );
});

test("independent check can confirm critical observation", () => {
  const experiment = makeExperiment({
    confirmed: false,
  });

  experiment.nodes.find(
    (node) => node.id === "control-1"
  ).independentCheckPassed = true;

  const result = verifyExperiment(experiment);

  assert.equal(result.status, "PASS");
});

test("dependency cycle does not cause infinite traversal", () => {
  const experiment = makeExperiment();

  experiment.edges.push({
    id: "edge-cycle",
    source: "control-1",
    target: "claim-1",
    type: "DEPENDS_ON",
  });

  const result = verifyExperiment(experiment);

  assert.equal(result.status, "PASS");

  assert.ok(
    result.trace.visitedNodes.includes("claim-1")
  );
});

test("duplicate node IDs make experiment inconclusive", () => {
  const experiment = makeExperiment();

  experiment.nodes.push({
    id: "claim-1",
    type: "Claim",
  });

  const result = verifyExperiment(experiment);

  assert.equal(result.status, "INCONCLUSIVE");

  assert.ok(
    result.issues.some(
      (item) => item.code === "SCHEMA_ERROR"
    )
  );
});

test("critical graph violation produces FAIL", () => {
  const experiment = makeExperiment({
    signal: 0.1,
    addViolationEdge: true,
  });

  const result = verifyExperiment(experiment);

  assert.equal(result.status, "FAIL");

  assert.ok(
    result.issues.some(
      (item) => item.code === "GRAPH_RULE_VIOLATION"
    )
  );
});
