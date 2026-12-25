
import test from "node:test";
import assert from "node:assert/strict";

import {
  confirmObservation,
  verifyConfirmationAudit,
} from "../src/evidenceConfirmation.js";

function makeObservation() {
  return {
    id: "observation-1",
    type: "candidate_band",
    confirmed: false,
    confirmationRequired: true,
    confidence: null,
    confidenceStatus: "NOT_CALIBRATED",
    boundingBox: {
      x: 20,
      y: 40,
      width: 100,
      height: 8,
    },
  warnings: ["Candidate band only."],
  extractedBy: "extractor-v1",
};
}

function makeConfirmation(overrides = {}) {
  return {
    method: "human_review",
    decision: "confirmed",
    reviewerId: "reviewer-1",
    extractedBy: "extractor-v1",
    note: "Reviewed image region and confirmed candidate band.",
    timestamp: "2026-12-23T10:00:00.000Z",
    ...overrides,
  };
}

test("records a valid human confirmation", () => {
  const result = confirmObservation(
    makeObservation(),
    makeConfirmation()
  );

  assert.equal(result.valid, true);
  assert.equal(result.observation.confirmed, true);
  assert.equal(result.observation.confirmationRequired, false);
  assert.ok(result.auditRecord.recordHash);
});

test("preserves original observation fields", () => {
  const observation = makeObservation();

  const result = confirmObservation(
    observation,
    makeConfirmation()
  );

  assert.deepEqual(
    result.observation.boundingBox,
    observation.boundingBox
  );

  assert.equal(
    result.observation.confidenceStatus,
    "NOT_CALIBRATED"
  );
});

test("rejected observations remain unconfirmed", () => {
  const result = confirmObservation(
    makeObservation(),
    makeConfirmation({ decision: "rejected" })
  );

  assert.equal(result.valid, true);
  assert.equal(result.observation.confirmed, false);
  assert.equal(result.observation.confirmationRequired, true);
});

test("uncertain decisions remain unconfirmed", () => {
  const result = confirmObservation(
    makeObservation(),
    makeConfirmation({ decision: "uncertain" })
  );

  assert.equal(result.valid, true);
  assert.equal(result.observation.confirmed, false);
  assert.equal(result.observation.confirmationRequired, true);
});

test("rejects unsupported confirmation methods", () => {
  const result = confirmObservation(
    makeObservation(),
    makeConfirmation({ method: "automatic_guess" })
  );

  assert.equal(result.valid, false);
  assert.ok(result.errors.includes("UNSUPPORTED_CONFIRMATION_METHOD"));
});

test("rejects missing reviewer ID", () => {
  const result = confirmObservation(
    makeObservation(),
    makeConfirmation({ reviewerId: "" })
  );

  assert.equal(result.valid, false);
  assert.ok(result.errors.includes("REVIEWER_ID_REQUIRED"));
});

test("rejects missing review notes", () => {
  const result = confirmObservation(
    makeObservation(),
    makeConfirmation({ note: "" })
  );

  assert.equal(result.valid, false);
  assert.ok(result.errors.includes("CONFIRMATION_NOTE_REQUIRED"));
});

test("rejects invalid timestamps", () => {
  const result = confirmObservation(
    makeObservation(),
    makeConfirmation({ timestamp: "not-a-date" })
  );

  assert.equal(result.valid, false);
  assert.ok(result.errors.includes("INVALID_CONFIRMATION_TIMESTAMP"));
});

test("independent check requires a different reviewer identity", () => {
  const result = confirmObservation(
    makeObservation(),
    makeConfirmation({
      method: "independent_check",
      reviewerId: "extractor-v1",
      extractedBy: "extractor-v1",
    })
  );

  assert.equal(result.valid, false);
  assert.ok(result.errors.includes("INDEPENDENT_REVIEWER_REQUIRED"));
});

test("valid confirmation audit record verifies", () => {
  const result = confirmObservation(
    makeObservation(),
    makeConfirmation()
  );

  const audit = verifyConfirmationAudit(
    result.observation,
    result.auditRecord
  );

  assert.equal(audit.valid, true);
});

test("tampered audit record fails verification", () => {
  const result = confirmObservation(
    makeObservation(),
    makeConfirmation()
  );

  const tampered = {
    ...result.auditRecord,
    note: "Changed after review",
  };

  const audit = verifyConfirmationAudit(
    result.observation,
    tampered
  );

  assert.equal(audit.valid, false);
  assert.equal(audit.reason, "AUDIT_HASH_MISMATCH");
});

test("audit record cannot be assigned to another observation", () => {
  const result = confirmObservation(
    makeObservation(),
    makeConfirmation()
  );

  const otherObservation = {
    ...result.observation,
    id: "observation-2",
  };

  const audit = verifyConfirmationAudit(
    otherObservation,
    result.auditRecord
  );

  assert.equal(audit.valid, false);
  assert.equal(audit.reason, "OBSERVATION_ID_MISMATCH");
});
