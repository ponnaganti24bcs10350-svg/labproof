import { validateExperiment } from "./schema.js";

const getMap = (items) =>
  new Map(items.map((item) => [item.id, item]));

function issue(code, message, severity = "non_critical", details = {}) {
  return {
    code,
    message,
    severity,
    ...details,
  };
}

function traverseGraph(rootId, edges) {
  const visited = new Set([rootId]);
  const queue = [{ nodeId: rootId, path: [] }];
  const paths = [];
  const adjacency = new Map();

  for (const edge of edges) {
    if (edge.type !== "DEPENDS_ON") continue;

    if (!adjacency.has(edge.source)) {
      adjacency.set(edge.source, []);
    }

    adjacency.get(edge.source).push(edge);
  }

  let head = 0;

  while (head < queue.length) {
    const current = queue[head++];
    const outgoing = adjacency.get(current.nodeId) || [];

    for (const edge of outgoing) {
      const path = [...current.path, edge.id];

      paths.push({
        from: current.nodeId,
        to: edge.target,
        edgeIds: path,
      });

      if (!visited.has(edge.target)) {
        visited.add(edge.target);

        queue.push({
          nodeId: edge.target,
          path,
        });
      }
    }
  }

  return {
    visitedNodes: [...visited],
    paths,
  };
}

export function verifyExperiment(experiment) {
  const validationErrors = validateExperiment(experiment);

  if (validationErrors.length > 0) {
    return {
      experimentId: experiment?.experimentId ?? null,
      status: "INCONCLUSIVE",
      summary: "Experiment structure is invalid.",
      issues: validationErrors.map((message) =>
        issue("SCHEMA_ERROR", message, "critical")
      ),
      warnings: [],
      trace: {
        visitedNodes: [],
        traversedEdges: [],
        dependencyPaths: [],
        failedRules: [],
        unresolvedRules: [],
      },
    };
  }

  const nodes = getMap(experiment.nodes);
  const rules = getMap(experiment.rules);

  const issues = [];
  const warnings = [];
  const failedRules = new Set();
  const unresolvedRules = new Set();
  const traversedEdges = new Set();
  const dependencyPaths = [];
  const visitedNodes = new Set();

  // 1. Evaluate deterministic rules.
  for (const rule of experiment.rules) {
    const evidence = nodes.get(rule.evidenceNodeId);

    // 1A. Control signal threshold.
    if (rule.type === "control_signal_below_threshold") {
      if (
        !evidence ||
        evidence.present === false ||
        typeof evidence.signalIntensity !== "number" ||
        !Number.isFinite(evidence.signalIntensity)
      ) {
        unresolvedRules.add(rule.id);

        issues.push(
          issue(
            "MEASUREMENT_MISSING",
            `Evidence is missing or signal intensity is unavailable for ${rule.id}.`,
            rule.severity,
            {
              ruleId: rule.id,
              evidenceNodeId: rule.evidenceNodeId,
            }
          )
        );

        continue;
      }

      // Evaluate measured threshold before confirmation.
      // This allows a critical measured failure to take priority
      // over unresolved confirmation, as required by the tests.
      const thresholdFailed =
        evidence.signalIntensity >= rule.threshold;

      if (thresholdFailed) {
        failedRules.add(rule.id);

        issues.push(
          issue(
            "CONTROL_THRESHOLD_FAILED",
            `Signal ${evidence.signalIntensity} is not below threshold ${rule.threshold}.`,
            rule.severity,
            {
              ruleId: rule.id,
              evidenceNodeId: evidence.id,
            }
          )
        );
      }

      const reviewDecision = evidence.confirmationDecision;

      // Rejected or uncertain review is unresolved evidence.
      if (
        reviewDecision === "rejected" ||
        reviewDecision === "uncertain"
      ) {
        unresolvedRules.add(rule.id);

        issues.push(
          issue(
           reviewDecision === "rejected"
  ? "OBSERVATION_REJECTED"
  : "RULE_UNCONFIRMED",
            `Observation ${evidence.id} review decision is ${reviewDecision}.`,
            "critical",
            {
              ruleId: rule.id,
              evidenceNodeId: evidence.id,
            }
          )
        );

        continue;
      }

      const observationUnconfirmed =
        evidence.confirmationRequired === true &&
        evidence.confirmedByHuman !== true &&
        evidence.independentCheckPassed !== true;

      if (
        observationUnconfirmed ||
        (
          reviewDecision !== "confirmed" &&
          evidence.confirmedByHuman !== true &&
          evidence.independentCheckPassed !== true
        ) ||
        evidence.confirmationAuditValid === false
      ) {
        unresolvedRules.add(rule.id);

        issues.push(
          issue(
            "RULE_UNCONFIRMED",
            `Observation ${evidence.id} requires valid confirmation and audit.`,
            "critical",
            {
              ruleId: rule.id,
              evidenceNodeId: evidence.id,
            }
          )
        );

        continue;
      }
    }

    // 1B. Sample identity.
    if (rule.type === "sample_identity_match") {
      if (
        !evidence ||
        evidence.present === false ||
        typeof evidence.observedSampleId !== "string" ||
        evidence.observedSampleId.trim() === ""
      ) {
        unresolvedRules.add(rule.id);

        issues.push(
          issue(
            "IDENTITY_MISSING",
            `Sample identity is unavailable for ${rule.id}.`,
            "critical",
            {
              ruleId: rule.id,
              evidenceNodeId: rule.evidenceNodeId,
            }
          )
        );

        continue;
      }
// Fail immediately when a known sample identity mismatches.
if (
  typeof evidence.observedSampleId === "string" &&
  evidence.observedSampleId.trim() !== "" &&
  evidence.observedSampleId.trim() !==
    rule.expectedSampleId.trim()
) {
  failedRules.add(rule.id);

  issues.push(
    issue(
      "SAMPLE_IDENTITY_MISMATCH",
      `Observed sample ${evidence.observedSampleId}; expected ${rule.expectedSampleId}.`,
      "critical",
      {
        ruleId: rule.id,
        evidenceNodeId: evidence.id,
      }
    )
  );

  continue;
}
      const reviewDecision = evidence.confirmationDecision;

      // Rejected or uncertain identity review cannot be trusted.
      if (
        reviewDecision === "rejected" ||
        reviewDecision === "uncertain"
      ) {
        unresolvedRules.add(rule.id);

        issues.push(
          issue(
           reviewDecision === "rejected"
  ? "IDENTITY_OBSERVATION_REJECTED"
  : "RULE_UNCONFIRMED",
            `Identity observation ${evidence.id} review decision is ${reviewDecision}.`,
            "critical",
            {
              ruleId: rule.id,
              evidenceNodeId: evidence.id,
            }
          )
        );

        continue;
      }

      const observationUnconfirmed =
        evidence.confirmationRequired === true &&
        evidence.confirmedByHuman !== true &&
        evidence.independentCheckPassed !== true;

      if (
        observationUnconfirmed ||
        (
          reviewDecision !== "confirmed" &&
          evidence.confirmedByHuman !== true &&
          evidence.independentCheckPassed !== true
        ) ||
        evidence.confirmationAuditValid === false
      ) {
        unresolvedRules.add(rule.id);

        issues.push(
          issue(
            "OBSERVATION_UNCONFIRMED",
            `Identity observation ${evidence.id} requires valid confirmation and audit.`,
            "critical",
            {
              ruleId: rule.id,
              evidenceNodeId: evidence.id,
            }
          )
        );

        continue;
      }

      // Compare identity only after review is confirmed.
      if (
        evidence.observedSampleId.trim() !==
        rule.expectedSampleId.trim()
      ) {
        failedRules.add(rule.id);

        issues.push(
          issue(
            "SAMPLE_IDENTITY_MISMATCH",
            `Observed sample ${evidence.observedSampleId}; expected ${rule.expectedSampleId}.`,
            rule.severity,
            {
              ruleId: rule.id,
              evidenceNodeId: evidence.id,
            }
          )
        );
      }
    }
        // 1C. Required evidence.
    if (rule.type === "required_evidence") {
      if (!evidence || evidence.present !== true) {
        if (rule.required) {
          unresolvedRules.add(rule.id);

          issues.push(
            issue(
              "REQUIRED_EVIDENCE_MISSING",
              `Required evidence ${rule.evidenceNodeId} is missing.`,
              "critical",
              {
                ruleId: rule.id,
                evidenceNodeId: rule.evidenceNodeId,
              }
            )
          );
        } else {
          warnings.push(
            `Optional evidence ${rule.evidenceNodeId} is missing.`
          );
        }

        continue;
      }

      // Registered artifacts satisfy presence requirements.
      // Observations still require valid review and audit.
      if (evidence.confirmationRequired === true) {
        const reviewDecision = evidence.confirmationDecision;

        if (
          reviewDecision === "rejected" ||
          reviewDecision === "uncertain"
        ) {
          unresolvedRules.add(rule.id);

          issues.push(
            issue(
              reviewDecision === "rejected"
                ? "REQUIRED_EVIDENCE_REJECTED"
                : "REQUIRED_EVIDENCE_UNCERTAIN",
              `Required evidence ${evidence.id} review decision is ${reviewDecision}.`,
              "critical",
              {
                ruleId: rule.id,
                evidenceNodeId: evidence.id,
              }
            )
          );

          continue;
        }

        const observationUnconfirmed =
          evidence.confirmedByHuman !== true &&
          evidence.independentCheckPassed !== true;

        if (
          observationUnconfirmed ||
          reviewDecision !== "confirmed" ||
          evidence.confirmationAuditValid !== true
        ) {
          unresolvedRules.add(rule.id);

          issues.push(
            issue(
              "OBSERVATION_UNCONFIRMED",
              `Required evidence ${evidence.id} needs valid confirmation and audit.`,
              "critical",
              {
                ruleId: rule.id,
                evidenceNodeId: evidence.id,
              }
            )
          );
        }
      }
    }
  }

  // 2. Apply graph-level contradictions and violations.
  for (const edge of experiment.edges) {
    if (edge.type === "VIOLATES") {
      const rule = rules.get(edge.target);

      if (!rule) {
        unresolvedRules.add(`INVALID_RULE_REFERENCE:${edge.id}`);

        issues.push(
          issue(
            "GRAPH_RULE_REFERENCE_INVALID",
            `Edge ${edge.id} references missing rule ${edge.target}.`,
            "critical",
            {
              edgeId: edge.id,
              ruleId: edge.target,
            }
          )
        );

        continue;
      }

      failedRules.add(rule.id);

      issues.push(
        issue(
          "GRAPH_RULE_VIOLATION",
          `${edge.source} violates rule ${rule.id}.`,
          rule.severity,
          {
            ruleId: rule.id,
            nodeId: edge.source,
            edgeId: edge.id,
          }
        )
      );
    }

    if (edge.type === "CONTRADICTS") {
      const critical =
        edge.severity === "critical" ||
        nodes.get(edge.source)?.critical === true ||
        nodes.get(edge.target)?.critical === true;

      if (critical) {
        unresolvedRules.add(`CONTRADICTION:${edge.id}`);

        issues.push(
          issue(
            "CRITICAL_CONTRADICTION",
            `${edge.source} contradicts ${edge.target}.`,
            "critical",
            {
              edgeId: edge.id,
              evidenceIds: [edge.source, edge.target],
            }
          )
        );
      } else {
        warnings.push(
          `Non-critical contradiction between ${edge.source} and ${edge.target}.`
        );
      }
    }
  }

  // 3. Walk the claim dependency graph.
  const claims = experiment.nodes.filter(
    (node) => node.type === "Claim" || node.type === "Decision"
  );

  for (const claim of claims) {
    const traversal = traverseGraph(claim.id, experiment.edges);

    traversal.visitedNodes.forEach((id) => visitedNodes.add(id));

    for (const path of traversal.paths) {
      dependencyPaths.push({
        claimId: claim.id,
        ...path,
      });

      path.edgeIds.forEach((id) => traversedEdges.add(id));
    }

    // A violation on a reachable dependency invalidates the claim.
    for (const nodeId of traversal.visitedNodes) {
      const violationEdges = experiment.edges.filter(
        (edge) =>
          edge.source === nodeId &&
          edge.type === "VIOLATES"
      );

      for (const edge of violationEdges) {
        const rule = rules.get(edge.target);

        if (!rule) {
          unresolvedRules.add(`INVALID_RULE_REFERENCE:${edge.id}`);

          issues.push(
            issue(
              "GRAPH_RULE_REFERENCE_INVALID",
              `Dependency ${nodeId} references missing rule ${edge.target}.`,
              "critical",
              {
                claimId: claim.id,
                nodeId,
                edgeId: edge.id,
                ruleId: edge.target,
              }
            )
          );

          continue;
        }

        failedRules.add(rule.id);

        issues.push(
          issue(
            "DEPENDENCY_FAILURE",
            `Claim ${claim.id} depends on ${nodeId}, which violates ${rule.id}.`,
            rule.severity,
            {
              claimId: claim.id,
              nodeId,
              ruleId: rule.id,
              edgeId: edge.id,
            }
          )
        );

        traversedEdges.add(edge.id);
      }
    }
  }
    // 4. Determine verdict.
  // Critical rule failures take priority over unresolved evidence.
  // Non-critical violations remain INCONCLUSIVE.

  const criticalFailure = [...failedRules].some(
    (id) => rules.get(id)?.severity === "critical"
  );

  const unresolvedCritical = issues.some(
    (item) =>
      item.severity === "critical" &&
      item.code !== "SCHEMA_ERROR"
  );

  let status = "PASS";

  if (criticalFailure) {
    status = "FAIL";
  } else if (unresolvedCritical || unresolvedRules.size > 0) {
    status = "INCONCLUSIVE";
  } else if (failedRules.size > 0) {
    status = "INCONCLUSIVE";
  }

  return {
    experimentId: experiment.experimentId,
    status,
    summary:
      status === "PASS"
        ? "All defined required verification checks passed."
        : status === "FAIL"
          ? "At least one critical experimental requirement failed."
          : "Required verification remains unresolved.",
    issues,
    warnings,
    trace: {
      visitedNodes: [...visitedNodes],
      traversedEdges: [...traversedEdges],
      dependencyPaths,
      failedRules: [...failedRules],
      unresolvedRules: [...unresolvedRules],
    },
  };
}