
import express from "express";
import { adaptStoredExperiment } from "./experimentAdapter.js";
import { verifyExperiment } from "./verifier.js";
import {
  createExperiment,
  getExperiment,
  listExperiments,
  updateExperiment,
  deleteExperiment,
} from "./experimentStore.js";
import { validateEvidenceIdentity } from "./identityValidator.js";
import {
  confirmObservation,
  verifyConfirmationAudit,
} from "./evidenceConfirmation.js";

const router = express.Router();

router.post("/", (req, res) => {
  try {
    const experiment = createExperiment(req.body);
    res.status(201).json({ success: true, experiment });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

router.get("/", (req, res) => {
  res.json({ success: true, experiments: listExperiments() });
});

router.get("/:id", (req, res) => {
  const experiment = getExperiment(req.params.id);

  if (!experiment) {
    return res.status(404).json({
      success: false,
      error: "EXPERIMENT_NOT_FOUND",
    });
  }

  res.json({ success: true, experiment });
});

router.patch("/:id", (req, res) => {
  try {
    const experiment = updateExperiment(req.params.id, req.body);

    if (!experiment) {
      return res.status(404).json({
        success: false,
        error: "EXPERIMENT_NOT_FOUND",
      });
    }

    res.json({ success: true, experiment });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

router.delete("/:id", (req, res) => {
  const deleted = deleteExperiment(req.params.id);

  if (!deleted) {
    return res.status(404).json({
      success: false,
      error: "EXPERIMENT_NOT_FOUND",
    });
  }

  res.json({ success: true, message: "EXPERIMENT_DELETED" });
});

router.post("/:id/validate-identity", (req, res) => {
  const experiment = getExperiment(req.params.id);

  if (!experiment) {
    return res.status(404).json({
      success: false,
      error: "EXPERIMENT_NOT_FOUND",
    });
  }

  const result = validateEvidenceIdentity(experiment);

  res.status(result.valid ? 200 : 422).json({
    success: result.valid,
    experimentId: experiment.id,
    identityValidation: result,
  });
});

/**
 * Explicit reviewer confirmation of a stored observation.
 *
 * Body:
 * {
 *   "method": "human_review",
 *   "decision": "confirmed",
 *   "reviewerId": "reviewer-1",
 *   "extractedBy": "extractor-1",
 *   "note": "Reviewed observation against the supplied evidence.",
 *   "timestamp": "2026-12-23T10:00:00.000Z",
 *   "observedSampleId": "sample-1"
 * }
 */
router.post("/:id/observations/:observationId/confirm", (req, res) => {
  const experiment = getExperiment(req.params.id);

  if (!experiment) {
    return res.status(404).json({
      success: false,
      error: "EXPERIMENT_NOT_FOUND",
    });
  }

  const observationIndex = experiment.observations.findIndex(
    (item) => item.id === req.params.observationId
  );

  if (observationIndex === -1) {
    return res.status(404).json({
      success: false,
      error: "OBSERVATION_NOT_FOUND",
    });
  }

  const existingObservation = experiment.observations[observationIndex];

  if (
    typeof req.body.observedSampleId !== "string" ||
    req.body.observedSampleId.trim() === ""
  ) {
    return res.status(400).json({
      success: false,
      errors: ["OBSERVED_SAMPLE_ID_REQUIRED"],
    });
  }

  // Include the reviewer-supplied identity observation in the
  // record that is hashed by the confirmation module.
  const observationForReview = {
    ...existingObservation,
    observedSampleId: req.body.observedSampleId.trim(),
  };

  const confirmation = {
    method: req.body.method,
    decision: req.body.decision,
    reviewerId: req.body.reviewerId,
    extractedBy: req.body.extractedBy,
    note: req.body.note,
    timestamp: req.body.timestamp,
  };

  const result = confirmObservation(
    observationForReview,
    confirmation
  );

  if (!result.valid) {
    return res.status(422).json({
      success: false,
      errors: result.errors,
    });
  }

  const updatedObservation = {
    ...result.observation,
    auditRecord: result.auditRecord,
  };

  const observations = [...experiment.observations];
  observations[observationIndex] = updatedObservation;

  try {
    const updatedExperiment = updateExperiment(experiment.id, {
      observations,
    });

    if (!updatedExperiment) {
      return res.status(404).json({
        success: false,
        error: "EXPERIMENT_NOT_FOUND",
      });
    }

    res.json({
      success: true,
      experimentId: updatedExperiment.id,
      observation: updatedObservation,
      auditRecord: result.auditRecord,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * Verify the stored experiment against the protocol and evidence graph.
 */
router.post("/:id/verify", (req, res) => {
  const stored = getExperiment(req.params.id);

  if (!stored) {
    return res.status(404).json({
      success: false,
      error: "EXPERIMENT_NOT_FOUND",
    });
  }

  try {
    const verificationInput = adaptStoredExperiment(stored);
    const result = verifyExperiment(verificationInput);

    return res.json({
      success: true,
      experimentId: stored.id,
      experimentName: stored.name,
      verification: result,
    });
  } catch (error) {
    return res.status(422).json({
      success: false,
      error: error.message,
      details: error.details || [],
    });
  }
});

export default router;
