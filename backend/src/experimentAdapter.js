
import { compileProtocol } from "./protocolCompiler.js";
import { verifyConfirmationAudit } from "./evidenceConfirmation.js";

export function adaptStoredExperiment(experiment) {
  if (!experiment || typeof experiment !== "object") {
    throw new Error("INVALID_STORED_EXPERIMENT");
  }

  if (!experiment.protocol) {
    throw new Error("PROTOCOL_NOT_CONFIGURED");
  }

  const nodes = [];
  const edges = [];

  const decisionId = "verification-decision";

  nodes.push({
    id: decisionId,
    type: "Decision",
    name: experiment.name,
  });

  for (const sampleId of experiment.expectedSampleIds || []) {
    nodes.push({
      id: `sample-${sampleId}`,
      type: "Sample",
      sampleId,
      name: sampleId,
    });
  }

  for (const artifact of experiment.artifacts || []) {
    nodes.push({
      id: artifact.id,
      type: "Artifact",
      name: artifact.name,
      sampleId: artifact.sampleId,
      present: true,
    });

    edges.push({
      id: `decision-artifact-${artifact.id}`,
      source: decisionId,
      target: artifact.id,
      type: "DEPENDS_ON",
    });
  }

  for (const observation of experiment.observations || []) {
    const auditRecord = observation.auditRecord || null;

    const auditVerification = auditRecord
      ? verifyConfirmationAudit(observation, auditRecord)
      : {
          valid: false,
          reason: "AUDIT_RECORD_MISSING",
        };

    const reviewDecision =
      observation.confirmation?.decision || null;

    const validConfirmation =
      auditVerification.valid &&
      reviewDecision === "confirmed";

    nodes.push({
      id: observation.id,
      type: "Observation",
      name: observation.name,
      present: true,

      sampleId: observation.sampleId,
      observedSampleId: observation.observedSampleId,

      confirmationRequired: true,

      confirmedByHuman:
        validConfirmation &&
        observation.confirmation.method === "human_review",

      independentCheckPassed:
        validConfirmation &&
        observation.confirmation.method === "independent_check",

      confirmationDecision: reviewDecision,

      confirmationAuditValid: auditVerification.valid,

      confirmationAuditError: auditVerification.reason,

      ...(typeof observation.signalIntensity === "number"
        ? {
            signalIntensity: observation.signalIntensity,
          }
        : {}),
    });

    edges.push({
      id: `decision-observation-${observation.id}`,
      source: decisionId,
      target: observation.id,
      type: "DEPENDS_ON",
    });

    if (observation.artifactId) {
      edges.push({
        id: `observation-artifact-${observation.id}`,
        source: observation.id,
        target: observation.artifactId,
        type: "DEPENDS_ON",
      });
    }
  }

  // Resolve identity rules without throwing merely because
  // the identity observation is rejected, uncertain, or missing.
  const nodeById = new Map(
    nodes.map((node) => [node.id, node])
  );

  const protocolForCompilation = {
    ...experiment.protocol,

    rules: experiment.protocol.rules.map((rule) => {
      if (rule.type !== "sample_identity_match") {
        return rule;
      }

      let identityObservationId =
        experiment.identityObservationId || null;

      // If explicitly designated, use that observation.
      // The verifier will evaluate its review status and audit.
      let identityObservation =
        nodeById.get(identityObservationId);

      // If no designation exists, select a candidate for
      // evaluation rather than throwing an adapter error.
      if (!identityObservation) {
        const candidates = nodes.filter(
          (node) =>
            node.type === "Observation" &&
            node.sampleId === rule.expectedSampleId
        );

        if (candidates.length === 1) {
          identityObservation = candidates[0];
        }
      }

      // No matching observation exists. Add a synthetic missing
      // evidence node so the verifier can return INCONCLUSIVE.
      if (!identityObservation) {
        const missingEvidenceId =
          `identity-unresolved-${rule.id}`;

        identityObservation = {
          id: missingEvidenceId,
          type: "Observation",
          name: "Identity evidence unavailable",
          present: false,

          sampleId: rule.expectedSampleId,
          observedSampleId: null,

          confirmationRequired: true,
          confirmedByHuman: false,
          independentCheckPassed: false,

          confirmationDecision: null,
          confirmationAuditValid: false,
          confirmationAuditError: "IDENTITY_EVIDENCE_MISSING",
        };

        nodes.push(identityObservation);

        nodeById.set(
          missingEvidenceId,
          identityObservation
        );
      }

      return {
        ...rule,
        evidenceNodeId: identityObservation.id,
      };
    }),
  };

  const compiledProtocol = compileProtocol(
    protocolForCompilation,
    { nodes }
  );

  if (!compiledProtocol.valid) {
    const error = new Error(
      "PROTOCOL_COMPILATION_FAILED"
    );

    error.details = compiledProtocol.errors;

    throw error;
  }

  const rules = compiledProtocol.rules.map((rule) => {
    const evidenceNode = nodes.find(
      (node) => node.id === rule.evidenceNodeId
    );

    const humanVerified =
      evidenceNode?.confirmedByHuman === true;

    const independentCheckPassed =
      evidenceNode?.independentCheckPassed === true;

    return {
      ...rule,

      humanVerified,

      independentCheckPassed,

      critical: rule.severity === "critical",

      verificationMethod: humanVerified
        ? "human_review"
        : independentCheckPassed
          ? "independent_check"
          : null,
    };
  });

  return {
    experimentId: experiment.id,
    nodes,
    edges,
    rules,
  };
}
