
import test from "node:test";
import assert from "node:assert/strict";

import { adaptStoredExperiment } from "../src/experimentAdapter.js";
import { verifyExperiment } from "../src/verifier.js";
import { confirmObservation } from "../src/evidenceConfirmation.js";

function makeStoredExperiment({
  signalIntensity = 0.1,
  confirmed = true,
  sampleId = "SAMPLE-001",
  observedSampleId = "SAMPLE-001",
} = {}) {
  const artifact = {
    id: "artifact-1",
    name: "Western blot image",
    type: "Western Blot",
    sampleId: "SAMPLE-001",
    status: "REGISTERED",
  };

  const baseObservation = {
    id: "observation-1",
    name: "Control band",
    sampleId,
    ...(typeof observedSampleId === "string" &&
    observedSampleId.trim().length > 0
      ? { observedSampleId }
      : {}),
    artifactId: artifact.id,
    signalIntensity,
    extractedBy: "labproof-extractor",
  };

  const confirmationResult = confirmObservation(baseObservation, {
    method: "human_review",
    decision: confirmed ? "confirmed" : "uncertain",
    reviewerId: "test-reviewer-1",
    note: confirmed
      ? "Observation confirmed for adapter integration testing."
      : "Observation remains uncertain for adapter integration testing.",
    timestamp: "2026-12-24T10:00:00.000Z",
  });

  assert.equal(confirmationResult.valid, true);

  const observation = {
    ...confirmationResult.observation,
    auditRecord: confirmationResult.auditRecord,
  };

  return {
    id: "experiment-1",
    name: "Adapter Integration Test",
    expectedSampleIds: ["SAMPLE-001"],
    artifacts: [artifact],
    observations: [observation],
    protocol: {
      protocolId: "western-blot-v1",
      rules: [
        {
          id: "rule-control",
          type: "control_signal_below_threshold",
          evidenceNodeId: observation.id,
          threshold: 0.5,
          severity: "critical",
          required: true,
        },
        {
          id: "rule-identity",
          type: "sample_identity_match",
          evidenceNodeId: observation.id,
          expectedSampleId: "SAMPLE-001",
          severity: "critical",
          required: true,
        },
        {
          id: "rule-image",
          type: "required_evidence",
          evidenceNodeId: artifact.id,
          severity: "major",
          required: true,
        },
      ],
    },
  };
}

test("adapter creates valid verifier input from stored experiment", () => {
  const input = adaptStoredExperiment(makeStoredExperiment());

  assert.equal(input.experimentId, "experiment-1");
  assert.ok(input.nodes.some((node) => node.id === "observation-1"));
  assert.ok(input.nodes.some((node) => node.id === "artifact-1"));
  assert.equal(input.rules.length, 3);

  const observation = input.nodes.find(
    (node) => node.id === "observation-1"
  );

  assert.equal(observation.observedSampleId, "SAMPLE-001");
});

test("stored experiment returns PASS when all checks pass", () => {
  const input = adaptStoredExperiment(makeStoredExperiment());
  const result = verifyExperiment(input);

  assert.equal(result.status, "PASS");
  assert.deepEqual(result.trace.failedRules, []);
  assert.deepEqual(result.trace.unresolvedRules, []);
});

test("stored experiment returns FAIL when critical control threshold is violated", () => {
  const input = adaptStoredExperiment(
    makeStoredExperiment({ signalIntensity: 0.8 })
  );

  const result = verifyExperiment(input);

  assert.equal(result.status, "FAIL");
  assert.ok(
    result.issues.some(
      (item) => item.code === "CONTROL_THRESHOLD_FAILED"
    )
  );
});

test("stored experiment returns INCONCLUSIVE when observation is unconfirmed", () => {
  const input = adaptStoredExperiment(
    makeStoredExperiment({ confirmed: false })
  );

  const result = verifyExperiment(input);

  assert.equal(result.status, "INCONCLUSIVE");
  assert.ok(
    result.issues.some(
      (item) => item.code === "RULE_UNCONFIRMED"
    )
  );
});

test("stored experiment returns FAIL when observed sample identity mismatches", () => {
  const input = adaptStoredExperiment(
    makeStoredExperiment({
      observedSampleId: "SAMPLE-WRONG",
    })
  );

  const result = verifyExperiment(input);

  assert.equal(result.status, "FAIL");
  assert.ok(
    result.issues.some(
      (item) => item.code === "SAMPLE_IDENTITY_MISMATCH"
    )
  );
});

test("stored experiment returns INCONCLUSIVE when observed identity is missing", () => {
  const input = adaptStoredExperiment(
    makeStoredExperiment({
      observedSampleId: null,
    })
  );

  const observation = input.nodes.find(
    (node) => node.id === "observation-1"
  );

  assert.equal(observation.observedSampleId, undefined);

  const result = verifyExperiment(input);

  assert.equal(result.status, "INCONCLUSIVE");
  assert.ok(
    result.issues.some(
      (item) => item.code === "IDENTITY_MISSING"
    )
  );
  assert.ok(
    result.trace.unresolvedRules.includes("rule-identity")
  );
});

test("adapter rejects experiments without a protocol", () => {
  const experiment = makeStoredExperiment();
  experiment.protocol = null;

  assert.throws(
    () => adaptStoredExperiment(experiment),
    /PROTOCOL_NOT_CONFIGURED/
  );
});

test("adapter rejects invalid protocol rules", () => {
  const experiment = makeStoredExperiment();
  experiment.protocol.rules[0].evidenceNodeId = "missing-observation";

  assert.throws(
    () => adaptStoredExperiment(experiment),
    /PROTOCOL_COMPILATION_FAILED/
  );
});
