
import { compileProtocol } from "./protocolCompiler.js";
import { verifyConfirmationAudit } from "./evidenceConfirmation.js";

export function adaptStoredExperiment(experiment) {
  if (!experiment || typeof experiment !== "object") {
    throw new Error("EXPERIMENT_REQUIRED");
  }

  if (!experiment.protocol) {
    throw new Error("PROTOCOL_NOT_CONFIGURED");
  }

  const nodes = [];
  const edges = [];

  function addEdge(source, target, type) {
    edges.push({
      id: `edge-${edges.length + 1}`,
      source,
      target,
      type,
    });
  }

  nodes.push({
    id: "decision",
    type: "Decision",
    name: experiment.name,
  });

  for (const sampleId of experiment.expectedSampleIds || []) {
    nodes.push({
      id: `sample-${sampleId}`,
      type: "Sample",
      name: sampleId,
      sampleId,
      present: true,
    });
  }

  for (const artifact of experiment.artifacts || []) {
    nodes.push({
      id: artifact.id,
      type: "Artifact",
      name: artifact.name,
      sampleId: artifact.sampleId,
      present: artifact.status !== "MISSING",
      status: artifact.status,
    });

    addEdge("decision", artifact.id, "DEPENDS_ON");
  }

  for (const observation of experiment.observations || []) {
    const auditRecord = observation.auditRecord || null;

    const auditVerification = auditRecord
      ? verifyConfirmationAudit(observation, auditRecord)
      : {
          valid: false,
          reason: "AUDIT_RECORD_MISSING",
        };

    const confirmation = observation.confirmation || {};
    const confirmationDecision = confirmation.decision || null;

    const validConfirmation =
      auditVerification.valid &&
      confirmationDecision === "confirmed";

    const humanReviewPassed =
      validConfirmation &&
      confirmation.method === "human_review";

    const independentCheckPassed =
      validConfirmation &&
      confirmation.method === "independent_check";

    nodes.push({
      id: observation.id,
      type: "Observation",
      name: observation.name,
      present: true,
      sampleId: observation.sampleId,
      observedSampleId: observation.observedSampleId,
      artifactId: observation.artifactId,
      signalIntensity: observation.signalIntensity,

      confirmed: validConfirmation,
      confirmedByHuman: humanReviewPassed,
      independentCheckPassed,

      confirmationRequired: !validConfirmation,
      confirmationDecision,

      confirmationAuditValid: auditVerification.valid,
      confirmationAuditError: auditVerification.reason,
    });

    addEdge("decision", observation.id, "DEPENDS_ON");

    if (observation.artifactId) {
      addEdge(
        observation.id,
        observation.artifactId,
        "DEPENDS_ON"
      );
    }
  }

  const compiledProtocol = compileProtocol(
    experiment.protocol,
    { nodes }
  );

  if (!compiledProtocol.valid) {
    const error = new Error("PROTOCOL_COMPILATION_FAILED");
    error.details = compiledProtocol.errors;
    throw error;
  }

  const nodeById = new Map(
    nodes.map((node) => [node.id, node])
  );

  const observations = experiment.observations || [];

  const rules = compiledProtocol.rules.map((rule) => {
    let evidenceNodeId = rule.evidenceNodeId;
    let evidenceNode = nodeById.get(evidenceNodeId);

    // Sample identity checks need the observed identity from
    // an actual observation, not just the expected Sample node.
    if (rule.type === "sample_identity_match") {
      const matchingObservation = observations.find(
        (observation) =>
          observation.sampleId === rule.expectedSampleId &&
          typeof observation.observedSampleId === "string" &&
          observation.observedSampleId.trim() !== ""
      );

      if (matchingObservation) {
        evidenceNodeId = matchingObservation.id;
        evidenceNode = nodeById.get(evidenceNodeId);
      }
    }

    const humanReviewPassed =
      evidenceNode?.confirmedByHuman === true;

    const independentCheckPassed =
      evidenceNode?.independentCheckPassed === true;

    const evidenceVerified =
      humanReviewPassed || independentCheckPassed;

    return {
      ...rule,
      evidenceNodeId,

      // Critical rules must have valid confirmation
      // associated with their linked evidence.
      humanVerified: evidenceVerified,

      independentCheckPassed,

      critical: rule.severity === "critical",

      verificationMethod: humanReviewPassed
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
