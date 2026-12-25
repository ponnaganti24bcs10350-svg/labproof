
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
} = {}) {
  return {
    experimentId: "adversarial-demo",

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

test("signal exactly at threshold fails strict below-threshold rule", () => {
  const result = verifyExperiment(
    makeExperiment({ signal: 0.5, threshold: 0.5 })
  );

  assert.equal(result.status, "FAIL");

  assert.ok(
    result.issues.some(
      (issue) => issue.code === "CONTROL_THRESHOLD_FAILED"
    )
  );
});

test("signal just below threshold passes", () => {
  const result = verifyExperiment(
    makeExperiment({ signal: 0.4999, threshold: 0.5 })
  );

  assert.equal(result.status, "PASS");
});

test("missing sample identity produces INCONCLUSIVE", () => {
  const experiment = makeExperiment();

  delete experiment.nodes.find(
    (node) => node.id === "control-1"
  ).observedSampleId;

  const result = verifyExperiment(experiment);

  assert.equal(result.status, "INCONCLUSIVE");

  assert.ok(
    result.issues.some(
      (issue) => issue.code === "IDENTITY_MISSING"
    )
  );
});

test("simultaneous critical signal and identity failures return FAIL", () => {
  const result = verifyExperiment(
    makeExperiment({
      signal: 0.9,
      identity: "WRONG-SAMPLE",
    })
  );

  assert.equal(result.status, "FAIL");

  assert.ok(
    result.issues.some(
      (issue) => issue.code === "CONTROL_THRESHOLD_FAILED"
    )
  );

  assert.ok(
    result.issues.some(
      (issue) => issue.code === "SAMPLE_IDENTITY_MISMATCH"
    )
  );
});

test("missing evidence does not become PASS", () => {
  const result = verifyExperiment(
    makeExperiment({ includeEvidence: false })
  );

  assert.notEqual(result.status, "PASS");

  assert.ok(
    result.issues.some(
      (issue) => issue.code === "MEASUREMENT_MISSING"
    )
  );
});

test("unconfirmed evidence combined with threshold failure returns FAIL", () => {
  const result = verifyExperiment(
    makeExperiment({
      signal: 0.9,
      confirmed: false,
    })
  );

  assert.equal(result.status, "FAIL");

  assert.ok(
    result.issues.some(
      (issue) => issue.code === "CONTROL_THRESHOLD_FAILED"
    )
  );

  assert.ok(
    result.issues.some(
      (issue) => issue.code === "OBSERVATION_UNCONFIRMED"
    )
  );
});

test("failure trace contains the reachable evidence dependency chain", () => {
  const result = verifyExperiment(
    makeExperiment({ signal: 0.9 })
  );

  assert.equal(result.status, "FAIL");

  assert.ok(result.trace.visitedNodes.includes("claim-1"));
  assert.ok(result.trace.visitedNodes.includes("control-1"));
  assert.ok(result.trace.traversedEdges.includes("edge-1"));
  assert.ok(result.trace.traversedEdges.includes("edge-2"));
});

test("missing required non-critical measurement does not return PASS", () => {
  const result = verifyExperiment(
    makeExperiment({
      severity: "non_critical",
      includeEvidence: false,
    })
  );

  assert.notEqual(result.status, "PASS");

  assert.ok(
    result.issues.some(
      (issue) => issue.code === "MEASUREMENT_MISSING"
    )
  );
});

test("critical contradiction produces INCONCLUSIVE", () => {
  const experiment = makeExperiment();

  experiment.edges.push({
    id: "contradiction-1",
    source: "control-1",
    target: "sample-1",
    type: "CONTRADICTS",
    severity: "critical",
  });

  const result = verifyExperiment(experiment);

  assert.equal(result.status, "INCONCLUSIVE");

  assert.ok(
    result.issues.some(
      (issue) => issue.code === "CRITICAL_CONTRADICTION"
    )
  );
});

test("critical FAIL takes priority over critical contradiction", () => {
  const experiment = makeExperiment({ signal: 0.9 });

  experiment.edges.push({
    id: "contradiction-2",
    source: "control-1",
    target: "sample-1",
    type: "CONTRADICTS",
    severity: "critical",
  });

  const result = verifyExperiment(experiment);

  assert.equal(result.status, "FAIL");

  assert.ok(
    result.issues.some(
      (issue) => issue.code === "CONTROL_THRESHOLD_FAILED"
    )
  );

  assert.ok(
    result.issues.some(
      (issue) => issue.code === "CRITICAL_CONTRADICTION"
    )
  );
});

test("non-critical contradiction produces warning without critical failure", () => {
  const experiment = makeExperiment();

  experiment.edges.push({
    id: "noncritical-contradiction",
    source: "control-1",
    target: "sample-1",
    type: "CONTRADICTS",
    severity: "non_critical",
  });

  const result = verifyExperiment(experiment);

  assert.equal(result.status, "PASS");

  assert.ok(
    result.warnings.some((warning) =>
      warning.includes("Non-critical contradiction")
    )
  );
});

test("non-critical graph violation does not produce PASS", () => {
  const experiment = makeExperiment({
    severity: "non_critical",
  });

  experiment.edges.push({
    id: "noncritical-violation",
    source: "control-1",
    target: "rule-1",
    type: "VIOLATES",
  });

  const result = verifyExperiment(experiment);

  assert.equal(result.status, "INCONCLUSIVE");

  assert.ok(
    result.issues.some(
      (issue) => issue.code === "GRAPH_RULE_VIOLATION"
    )
  );
});

test("shared failed evidence dependency is traced for multiple claims", () => {
  const experiment = makeExperiment({ signal: 0.9 });

  experiment.nodes.push({
    id: "claim-2",
    type: "Claim",
  });

  experiment.edges.push({
    id: "edge-3",
    source: "claim-2",
    target: "sample-1",
    type: "DEPENDS_ON",
  });

  const result = verifyExperiment(experiment);

  assert.equal(result.status, "FAIL");

  assert.ok(result.trace.visitedNodes.includes("claim-1"));
  assert.ok(result.trace.visitedNodes.includes("claim-2"));
  assert.ok(result.trace.visitedNodes.includes("control-1"));

  assert.ok(
    result.trace.dependencyPaths.some(
      (path) =>
        path.claimId === "claim-2" &&
        path.edgeIds.includes("edge-3")
    )
  );
});

test("critical graph violation fails even when threshold check passes", () => {
  const experiment = makeExperiment({ signal: 0.1 });

  experiment.edges.push({
    id: "critical-violation",
    source: "control-1",
    target: "rule-2",
    type: "VIOLATES",
  });

  const result = verifyExperiment(experiment);

  assert.equal(result.status, "FAIL");

  assert.ok(
    result.issues.some(
      (issue) => issue.code === "GRAPH_RULE_VIOLATION"
    )
  );
});
