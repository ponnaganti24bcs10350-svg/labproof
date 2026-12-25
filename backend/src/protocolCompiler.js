
const SUPPORTED_RULE_TYPES = new Set([
  "control_signal_below_threshold",
  "sample_identity_match",
  "required_evidence",
]);

const SUPPORTED_SEVERITIES = new Set([
  "critical",
  "major",
  "minor",
]);

function protocolError(code, message, ruleId = null) {
  return { code, message, ruleId };
}

export function compileProtocol(protocol, experiment) {
  const errors = [];
  const compiledRules = [];

  if (!protocol || typeof protocol !== "object") {
    return {
      valid: false,
      protocolId: null,
      rules: [],
      errors: [
        protocolError("INVALID_PROTOCOL", "Protocol must be an object."),
      ],
    };
  }

  if (
    typeof protocol.protocolId !== "string" ||
    protocol.protocolId.trim() === ""
  ) {
    errors.push(
      protocolError("MISSING_PROTOCOL_ID", "Protocol requires protocolId.")
    );
  }

  if (!Array.isArray(protocol.rules) || protocol.rules.length === 0) {
    errors.push(
      protocolError("MISSING_PROTOCOL_RULES", "Protocol requires at least one rule.")
    );

    return {
      valid: false,
      protocolId: protocol.protocolId ?? null,
      rules: [],
      errors,
    };
  }

  const nodeIds = new Set(
    (experiment?.nodes ?? []).map((node) => node.id)
  );

  const ruleIds = new Set();

  for (const sourceRule of protocol.rules) {
    if (!sourceRule || typeof sourceRule !== "object") {
      errors.push(
        protocolError("INVALID_RULE", "Each protocol rule must be an object.")
      );
      continue;
    }

    const rule = { ...sourceRule };

    if (
      typeof rule.id !== "string" ||
      rule.id.trim() === ""
    ) {
      errors.push(
        protocolError("MISSING_RULE_ID", "Every rule requires an ID.")
      );
      continue;
    }

    if (ruleIds.has(rule.id)) {
      errors.push(
        protocolError(
          "DUPLICATE_RULE_ID",
          `Duplicate protocol rule ID: ${rule.id}`,
          rule.id
        )
      );
      continue;
    }

    ruleIds.add(rule.id);

    if (!SUPPORTED_RULE_TYPES.has(rule.type)) {
      errors.push(
        protocolError(
          "UNSUPPORTED_RULE_TYPE",
          `Unsupported rule type: ${rule.type}`,
          rule.id
        )
      );
      continue;
    }

    if (!SUPPORTED_SEVERITIES.has(rule.severity)) {
      errors.push(
        protocolError(
          "INVALID_RULE_SEVERITY",
          `Invalid severity: ${rule.severity}`,
          rule.id
        )
      );
      continue;
    }

    if (typeof rule.required !== "boolean") {
      errors.push(
        protocolError(
          "INVALID_REQUIRED_FLAG",
          `Rule ${rule.id} must define required as a boolean.`,
          rule.id
        )
      );
      continue;
    }

    if (
      typeof rule.evidenceNodeId !== "string" ||
      !nodeIds.has(rule.evidenceNodeId)
    ) {
      errors.push(
        protocolError(
          "UNKNOWN_EVIDENCE_NODE",
          `Rule ${rule.id} references an unknown evidence node.`,
          rule.id
        )
      );
      continue;
    }

    if (rule.type === "control_signal_below_threshold") {
      if (
        typeof rule.threshold !== "number" ||
        !Number.isFinite(rule.threshold)
      ) {
        errors.push(
          protocolError(
            "INVALID_THRESHOLD",
            `Rule ${rule.id} requires a finite numeric threshold.`,
            rule.id
          )
        );
        continue;
      }
    }

    if (rule.type === "sample_identity_match") {
      if (
        typeof rule.expectedSampleId !== "string" ||
        rule.expectedSampleId.trim() === ""
      ) {
        errors.push(
          protocolError(
            "MISSING_EXPECTED_SAMPLE_ID",
            `Rule ${rule.id} requires expectedSampleId.`,
            rule.id
          )
        );
        continue;
      }
    }

    compiledRules.push({
      ...rule,
      source: "protocol",
      protocolId: protocol.protocolId,
    });
  }

  return {
    valid: errors.length === 0,
    protocolId: protocol.protocolId ?? null,
    rules: errors.length === 0 ? compiledRules : [],
    errors,
  };
}
