
const NODE_TYPES = new Set([
  "Claim",
  "Decision",
  "Artifact",
  "Observation",
  "Control",
  "ProtocolRule",
  "Measurement",
  "Sample",
]);

const EDGE_TYPES = new Set([
  "SUPPORTS",
  "CONTRADICTS",
  "DEPENDS_ON",
  "VIOLATES",
  "IDENTIFIES",
  "REQUIRES",
  "DERIVED_FROM",
]);

const RULE_TYPES = new Set([
  "control_signal_below_threshold",
  "sample_identity_match",
  "required_evidence",
]);

const RULE_SEVERITIES = new Set([
  "critical",
  "major",
  "minor",
  "non_critical",
]);

export function validateExperiment(experiment) {
  const errors = [];

  if (!experiment || typeof experiment !== "object") {
    return ["Experiment must be an object."];
  }

  if (!experiment.experimentId) {
    errors.push("experimentId is required.");
  }

  if (!Array.isArray(experiment.nodes)) {
    errors.push("nodes must be an array.");
  }

  if (!Array.isArray(experiment.edges)) {
    errors.push("edges must be an array.");
  }

  if (!Array.isArray(experiment.rules)) {
    errors.push("rules must be an array.");
  }

  if (errors.length > 0) {
    return errors;
  }

  const nodeIds = new Set();
  const edgeIds = new Set();
  const ruleIds = new Set();

  // Validate nodes first so edge and rule references
  // can be checked against the complete node collection.
  for (const node of experiment.nodes) {
    if (!node || typeof node !== "object") {
      errors.push("Every node must be an object.");
      continue;
    }

    if (!node.id) {
      errors.push("Every node must have an id.");
      continue;
    }

    if (nodeIds.has(node.id)) {
      errors.push(`Duplicate node id: ${node.id}`);
    }

    nodeIds.add(node.id);

    if (!NODE_TYPES.has(node.type)) {
      errors.push(`Unsupported node type: ${node.type}`);
    }
  }

  // Validate rules.
  for (const rule of experiment.rules) {
    if (!rule || typeof rule !== "object") {
      errors.push("Every rule must be an object.");
      continue;
    }

    if (!rule.id) {
      errors.push("Every rule must have an id.");
      continue;
    }

    if (ruleIds.has(rule.id)) {
      errors.push(`Duplicate rule id: ${rule.id}`);
    }

    ruleIds.add(rule.id);

    if (!RULE_TYPES.has(rule.type)) {
      errors.push(`Unsupported rule type: ${rule.type}`);
    }

    if (!RULE_SEVERITIES.has(rule.severity)) {
      errors.push(`Invalid severity for rule ${rule.id}`);
    }

    if (typeof rule.required !== "boolean") {
      errors.push(`Rule ${rule.id} must define required.`);
    }

    if (
      typeof rule.evidenceNodeId !== "string" ||
      !nodeIds.has(rule.evidenceNodeId)
    ) {
      errors.push(
        `Rule ${rule.id} references unknown evidence node ${rule.evidenceNodeId}`
      );
    }

    if (
      rule.type === "control_signal_below_threshold" &&
      (
        typeof rule.threshold !== "number" ||
        !Number.isFinite(rule.threshold)
      )
    ) {
      errors.push(`Rule ${rule.id} requires a finite numeric threshold.`);
    }

    if (
      rule.type === "sample_identity_match" &&
      (
        typeof rule.expectedSampleId !== "string" ||
        rule.expectedSampleId.trim() === ""
      )
    ) {
      errors.push(`Rule ${rule.id} requires expectedSampleId.`);
    }
  }

  // Validate graph edges.
  for (const edge of experiment.edges) {
    if (!edge || typeof edge !== "object") {
      errors.push("Every edge must be an object.");
      continue;
    }

    if (!edge.id) {
      errors.push("Every edge must have an id.");
      continue;
    }

    if (edgeIds.has(edge.id)) {
      errors.push(`Duplicate edge id: ${edge.id}`);
    }

    edgeIds.add(edge.id);

    if (!EDGE_TYPES.has(edge.type)) {
      errors.push(`Unsupported edge type: ${edge.type}`);
    }

    if (!nodeIds.has(edge.source)) {
      errors.push(
        `Edge ${edge.id} has unknown source ${edge.source}`
      );
    }

    if (edge.type === "VIOLATES") {
      if (!ruleIds.has(edge.target)) {
        errors.push(
          `Edge ${edge.id} references unknown rule ${edge.target}`
        );
      }
    } else if (!nodeIds.has(edge.target)) {
      errors.push(
        `Edge ${edge.id} has unknown target ${edge.target}`
      );
    }
  }

  return errors;
}
