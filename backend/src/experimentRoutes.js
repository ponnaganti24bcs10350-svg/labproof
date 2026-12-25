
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

// Create experiment
router.post("/", (req, res) => {
  try {
    const experiment = createExperiment(req.body);

    res.status(201).json({
      success: true,
      experiment,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      error: error.message,
    });
  }
});

// List experiments
router.get("/", (req, res) => {
  res.json({
    success: true,
    experiments: listExperiments(),
  });
});

// Get experiment
router.get("/:id", (req, res) => {
  const experiment = getExperiment(req.params.id);

  if (!experiment) {
    return res.status(404).json({
      success: false,
      error: "EXPERIMENT_NOT_FOUND",
    });
  }

  res.json({
    success: true,
    experiment,
  });
});

// Update experiment
router.patch("/:id", (req, res) => {
  try {
    const experiment = updateExperiment(req.params.id, req.body);

    if (!experiment) {
      return res.status(404).json({
        success: false,
        error: "EXPERIMENT_NOT_FOUND",
      });
    }

    res.json({
      success: true,
      experiment,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      error: error.message,
    });
  }
});

// Delete experiment
router.delete("/:id", (req, res) => {
  const deleted = deleteExperiment(req.params.id);

  if (!deleted) {
    return res.status(404).json({
      success: false,
      error: "EXPERIMENT_NOT_FOUND",
    });
  }

  res.json({
    success: true,
    message: "EXPERIMENT_DELETED",
  });
});

// Validate evidence identity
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
 * Confirm or reject an observation.
 *
 * Supported decisions:
 * confirmed
 * rejected
 * uncertain
 *
 * Identity designation requires:
 * - confirmed decision
 * - expected sample match
 * - observed sample match
 * - valid confirmation audit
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

  // Store the reviewer-supplied sample identity
  // as part of the evidence snapshot being audited.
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
    const identityRule = experiment.protocol?.rules?.find(
      (rule) => rule.type === "sample_identity_match"
    );

    // Verify the audit for this newly reviewed observation.
    const auditCheck = verifyConfirmationAudit(
      updatedObservation,
      updatedObservation.auditRecord
    );

    // An observation can serve as identity evidence only
    // when its review and identity match are valid.
    const eligibleForIdentity =
      updatedObservation.confirmation?.decision === "confirmed" &&
      updatedObservation.sampleId === identityRule?.expectedSampleId &&
      updatedObservation.observedSampleId ===
        identityRule?.expectedSampleId &&
      auditCheck.valid;

    // Preserve the currently designated identity observation
    // only if it remains eligible.
    let identityObservationId =
      experiment.identityObservationId || null;

    if (identityObservationId) {
      const designatedObservation = observations.find(
        (item) => item.id === identityObservationId
      );

      const designatedAudit = designatedObservation?.auditRecord
        ? verifyConfirmationAudit(
            designatedObservation,
            designatedObservation.auditRecord
          )
        : { valid: false };

      const designatedStillEligible =
        designatedObservation?.confirmation?.decision ===
          "confirmed" &&
        designatedObservation?.sampleId ===
          identityRule?.expectedSampleId &&
        designatedObservation?.observedSampleId ===
          identityRule?.expectedSampleId &&
        designatedAudit.valid;

      if (!designatedStillEligible) {
        identityObservationId = null;
      }
    }

    // If no valid identity observation is designated,
    // choose an eligible reviewed observation.
    if (!identityObservationId && identityRule) {
      const eligibleObservation = observations.find((item) => {
        if (
          item.confirmation?.decision !== "confirmed" ||
          item.sampleId !== identityRule.expectedSampleId ||
          item.observedSampleId !== identityRule.expectedSampleId ||
          !item.auditRecord
        ) {
          return false;
        }

        return verifyConfirmationAudit(
          item,
          item.auditRecord
        ).valid;
      });

      if (eligibleObservation) {
        identityObservationId = eligibleObservation.id;
      }
    }

    // Any new review invalidates the previous verification verdict.
    const updatedExperiment = updateExperiment(experiment.id, {
      observations,
      identityObservationId,
      verdict: null,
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
      identityObservationId:
        updatedExperiment.identityObservationId || null,
      verdict: updatedExperiment.verdict || "INCONCLUSIVE",
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * Verify stored experiment against protocol and evidence graph.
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
    console.log("VERIFY DEBUG:", {
      experimentId: stored.id,
      identityObservationId: stored.identityObservationId,
      expectedSampleIds: stored.expectedSampleIds,

      observations: stored.observations?.map((observation) => ({
        id: observation.id,
        sampleId: observation.sampleId,
        observedSampleId: observation.observedSampleId,
        confirmation: observation.confirmation,

        auditValid: observation.auditRecord
          ? verifyConfirmationAudit(
              observation,
              observation.auditRecord
            ).valid
          : false,
      })),
    });

    const verificationInput = adaptStoredExperiment(stored);

    const result = verifyExperiment(verificationInput);

    const verdict =
      result.verdict || result.status || "INCONCLUSIVE";

    const updatedExperiment = updateExperiment(stored.id, {
      verdict,
    });

    return res.json({
      success: true,
      experimentId: stored.id,
      experimentName: stored.name,
      verification: result,
      experiment: updatedExperiment,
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
