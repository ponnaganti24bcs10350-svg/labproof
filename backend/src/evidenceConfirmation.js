
import { createHash } from "node:crypto";

const ALLOWED_METHODS = new Set([
  "human_review",
  "independent_check",
]);

const ALLOWED_DECISIONS = new Set([
  "confirmed",
  "rejected",
  "uncertain",
]);

function hashRecord(record) {
  return createHash("sha256")
    .update(JSON.stringify(record))
    .digest("hex");
}

function evidenceSnapshot(observation) {
  const {
    confirmation,
    auditRecord,
    confirmed,
    confirmationRequired,
    status,
    ...evidence
  } = observation;

  return evidence;
}

export function confirmObservation(observation, confirmation) {
  const errors = [];

  if (!observation || typeof observation.id !== "string") {
    errors.push("INVALID_OBSERVATION");
  }

  if (!confirmation || typeof confirmation !== "object") {
    errors.push("INVALID_CONFIRMATION");
  }

  if (errors.length > 0) {
    return {
      valid: false,
      errors,
      observation: null,
      auditRecord: null,
    };
  }

  if (!ALLOWED_METHODS.has(confirmation.method)) {
    errors.push("UNSUPPORTED_CONFIRMATION_METHOD");
  }

  if (!ALLOWED_DECISIONS.has(confirmation.decision)) {
    errors.push("INVALID_CONFIRMATION_DECISION");
  }

  if (
    typeof confirmation.reviewerId !== "string" ||
    confirmation.reviewerId.trim() === ""
  ) {
    errors.push("REVIEWER_ID_REQUIRED");
  }

  if (
    typeof confirmation.note !== "string" ||
    confirmation.note.trim() === ""
  ) {
    errors.push("CONFIRMATION_NOTE_REQUIRED");
  }

  if (
    typeof confirmation.timestamp !== "string" ||
    Number.isNaN(Date.parse(confirmation.timestamp))
  ) {
    errors.push("INVALID_CONFIRMATION_TIMESTAMP");
  }

  if (
    confirmation.method === "independent_check" &&
    confirmation.reviewerId === confirmation.extractedBy
  ) {
    errors.push("INDEPENDENT_REVIEWER_REQUIRED");
  }

  if (errors.length > 0) {
    return {
      valid: false,
      errors,
      observation: null,
      auditRecord: null,
    };
  }

  const snapshot = evidenceSnapshot(observation);

  const auditRecord = {
    observationId: observation.id,
    method: confirmation.method,
    decision: confirmation.decision,
    reviewerId: confirmation.reviewerId,
    note: confirmation.note.trim(),
    timestamp: confirmation.timestamp,
    previousObservationHash: hashRecord(snapshot),
  };

  auditRecord.recordHash = hashRecord(auditRecord);

  const updatedObservation = {
    ...observation,
    confirmation: {
      method: confirmation.method,
      decision: confirmation.decision,
      reviewerId: confirmation.reviewerId,
      timestamp: confirmation.timestamp,
      note: confirmation.note.trim(),
      auditHash: auditRecord.recordHash,
    },
    confirmed: confirmation.decision === "confirmed",
    confirmationRequired: confirmation.decision !== "confirmed",
  };

  return {
    valid: true,
    errors: [],
    observation: updatedObservation,
    auditRecord,
  };
}

export function verifyConfirmationAudit(observation, auditRecord) {
  if (!observation || !auditRecord) {
    return {
      valid: false,
      reason: "AUDIT_RECORD_MISSING",
    };
  }

  if (
    typeof auditRecord.recordHash !== "string" ||
    auditRecord.recordHash.length === 0
  ) {
    return {
      valid: false,
      reason: "AUDIT_RECORD_MISSING",
    };
  }

  const { recordHash, ...recordWithoutHash } = auditRecord;

  if (hashRecord(recordWithoutHash) !== recordHash) {
    return {
      valid: false,
      reason: "AUDIT_HASH_MISMATCH",
    };
  }

  if (auditRecord.observationId !== observation.id) {
    return {
      valid: false,
      reason: "OBSERVATION_ID_MISMATCH",
    };
  }

  const snapshot = evidenceSnapshot(observation);

  if (
    hashRecord(snapshot) !== auditRecord.previousObservationHash
  ) {
    return {
      valid: false,
      reason: "OBSERVATION_EVIDENCE_CHANGED",
    };
  }

  const confirmation = observation.confirmation;

  if (
    !confirmation ||
    confirmation.method !== auditRecord.method ||
    confirmation.decision !== auditRecord.decision ||
    confirmation.reviewerId !== auditRecord.reviewerId ||
    confirmation.timestamp !== auditRecord.timestamp ||
    confirmation.note !== auditRecord.note ||
    confirmation.auditHash !== auditRecord.recordHash
  ) {
    return {
      valid: false,
      reason: "CONFIRMATION_AUDIT_MISMATCH",
    };
  }

  return {
    valid: true,
    reason: null,
  };
}
