
import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";

import app from "../src/app.js";
import { clearExperiments } from "../src/experimentStore.js";
import { confirmObservation } from "../src/evidenceConfirmation.js";

function makeExperiment(signalIntensity = 0.1, confirmed = true) {
  const baseObservation = {
    id: "observation-1",
    name: "Control Signal",
    sampleId: "SAMPLE-001",
    observedSampleId: "SAMPLE-001",
    artifactId: "artifact-1",
    signalIntensity,
    extractedBy: "labproof-extractor",
    status: "EXTRACTED",
  };

  const confirmationResult = confirmObservation(baseObservation, {
    method: "human_review",
    decision: confirmed ? "confirmed" : "uncertain",
    reviewerId: "integration-reviewer-1",
    note: confirmed
      ? "Observation confirmed for API integration testing."
      : "Observation remains uncertain for API integration testing.",
    timestamp: "2026-12-24T10:00:00.000Z",
  });

  assert.equal(confirmationResult.valid, true);

  const observation = {
    ...confirmationResult.observation,
    auditRecord: confirmationResult.auditRecord,
    status: confirmed ? "CONFIRMED" : "UNCONFIRMED",
  };

  return {
    name: "Verification API Test",
    expectedSampleIds: ["SAMPLE-001"],
    artifacts: [
      {
        id: "artifact-1",
        name: "Western Blot Image",
        sampleId: "SAMPLE-001",
        type: "western_blot",
        status: "REGISTERED",
      },
    ],
    observations: [observation],
    protocol: {
      protocolId: "western-blot-protocol",
      name: "Western Blot Verification Protocol",
      rules: [
        {
          id: "rule-control",
          type: "control_signal_below_threshold",
          evidenceNodeId: "observation-1",
          threshold: 0.5,
          severity: "critical",
          required: true,
        },
        {
          id: "rule-identity",
          type: "sample_identity_match",
          evidenceNodeId: "observation-1",
          expectedSampleId: "SAMPLE-001",
          severity: "critical",
          required: true,
        },
        {
          id: "rule-image",
          type: "required_evidence",
          evidenceNodeId: "artifact-1",
          severity: "major",
          required: true,
        },
      ],
    },
  };
}

async function createExperiment(payload) {
  const response = await request(app)
    .post("/api/experiments")
    .send(payload)
    .expect(201);

  return response.body.experiment.id;
}

test("verification API returns PASS for valid confirmed evidence", async () => {
  clearExperiments();

  const id = await createExperiment(makeExperiment(0.1, true));

  const response = await request(app)
    .post(`/api/experiments/${id}/verify`)
    .expect(200);

  assert.equal(response.body.success, true);
  assert.equal(response.body.verification.status, "PASS");

  assert.ok(Array.isArray(response.body.verification.issues));
  assert.equal(response.body.verification.issues.length, 0);
});

test("verification API returns FAIL for a violated critical control", async () => {
  clearExperiments();

  const id = await createExperiment(makeExperiment(0.8, true));

  const response = await request(app)
    .post(`/api/experiments/${id}/verify`)
    .expect(200);

  assert.equal(response.body.success, true);
  assert.equal(response.body.verification.status, "FAIL");

  assert.ok(Array.isArray(response.body.verification.issues));

  assert.ok(
    response.body.verification.issues.some(
      (issue) => issue.code === "CONTROL_THRESHOLD_FAILED"
    ),
    "Expected a control threshold failure issue"
  );
});

test("verification API returns INCONCLUSIVE for unconfirmed evidence", async () => {
  clearExperiments();

  const id = await createExperiment(makeExperiment(0.1, false));

  const response = await request(app)
    .post(`/api/experiments/${id}/verify`)
    .expect(200);

  assert.equal(response.body.success, true);
  assert.equal(response.body.verification.status, "INCONCLUSIVE");

  assert.ok(Array.isArray(response.body.verification.issues));

  assert.ok(
    response.body.verification.issues.some(
      (issue) =>
        issue.code === "RULE_UNCONFIRMED" ||
        issue.code === "EVIDENCE_UNCONFIRMED"
    ),
    "Expected an issue indicating that evidence is unconfirmed"
  );
});

test("verification API returns 422 when protocol is missing", async () => {
  clearExperiments();

  const id = await createExperiment({
    name: "Missing Protocol Test",
    expectedSampleIds: ["SAMPLE-001"],
    artifacts: [],
    observations: [],
  });

  const response = await request(app)
    .post(`/api/experiments/${id}/verify`)
    .expect(422);

  assert.equal(response.body.success, false);
  assert.equal(response.body.error, "PROTOCOL_NOT_CONFIGURED");
});

test("verification API returns 404 for an unknown experiment", async () => {
  clearExperiments();

  const response = await request(app)
    .post("/api/experiments/nonexistent-id/verify")
    .expect(404);

  assert.equal(response.body.success, false);
  assert.equal(response.body.error, "EXPERIMENT_NOT_FOUND");
});
