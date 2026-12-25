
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

  while (queue.length > 0) {
    const current = queue.shift();

    const outgoing = edges.filter(
      (edge) =>
        edge.source === current.nodeId &&
        edge.type === "DEPENDS_ON"
    );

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

    if (
      rule.severity === "critical" &&
      rule.humanVerified !== true
    ) {
      unresolvedRules.add(rule.id);

      issues.push(
        issue(
          "RULE_UNCONFIRMED",
          `Critical rule ${rule.id} has not been confirmed.`,
          "critical",
          { ruleId: rule.id }
        )
      );

      continue;
    }

    if (rule.type === "control_signal_below_threshold") {
     if (
  !evidence ||
  evidence.present === false ||
  typeof evidence.signalIntensity !== "number"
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

  const observationUnconfirmed =
  evidence.confirmationRequired === true &&
  evidence.confirmedByHuman !== true &&
  evidence.independentCheckPassed !== true;

if (observationUnconfirmed) {
  unresolvedRules.add(rule.id);

  issues.push(
    issue(
      "OBSERVATION_UNCONFIRMED",
      `Critical observation ${evidence.id} needs confirmation.`,
      rule.severity,
      {
        ruleId: rule.id,
        evidenceNodeId: evidence.id,
      }
    )
  );
}

      if (evidence.signalIntensity >= rule.threshold) {
        failedRules.add(rule.id);

        issues.push(
          issue(
            "CONTROL_THRESHOLD_FAILED",
            `Signal ${evidence.signalIntensity} is not below threshold ${rule.threshold}.`,
            rule.severity,
            { ruleId: rule.id, evidenceNodeId: evidence.id }
          )
        );
      }
    }

    if (rule.type === "sample_identity_match") {
      if (!evidence?.observedSampleId) {
        unresolvedRules.add(rule.id);

        issues.push(
          issue(
            "IDENTITY_MISSING",
            `Sample identity is unavailable for ${rule.id}.`,
            rule.severity,
            { ruleId: rule.id }
          )
        );
      } else if (
        evidence.observedSampleId !== rule.expectedSampleId
      ) {
        failedRules.add(rule.id);

        issues.push(
          issue(
            "SAMPLE_IDENTITY_MISMATCH",
            `Observed sample ${evidence.observedSampleId}; expected ${rule.expectedSampleId}.`,
            rule.severity,
            { ruleId: rule.id, evidenceNodeId: evidence.id }
          )
        );
      }
    }

    if (rule.type === "required_evidence") {
      if (!evidence || evidence.present !== true) {
        if (rule.required) {
          unresolvedRules.add(rule.id);

          issues.push(
            issue(
              "REQUIRED_EVIDENCE_MISSING",
              `Required evidence ${rule.evidenceNodeId} is missing.`,
              rule.severity,
              { ruleId: rule.id }
            )
          );
        } else {
          warnings.push(
            `Optional evidence ${rule.evidenceNodeId} is missing.`
          );
        }
      }
    }
  }

  // 2. Apply graph-level contradictions and violations.
  for (const edge of experiment.edges) {
    if (edge.type === "VIOLATES") {
      const rule = rules.get(edge.target);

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

    // A violation on any reachable dependency invalidates the
    // claim's evidence chain. The exact path is preserved.
    for (const nodeId of traversal.visitedNodes) {
      const violationEdges = experiment.edges.filter(
        (edge) =>
          edge.source === nodeId &&
          edge.type === "VIOLATES"
      );

      for (const edge of violationEdges) {
        const rule = rules.get(edge.target);

        if (!rule) continue;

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
  const criticalFailure = [...failedRules].some(
    (id) => rules.get(id)?.severity === "critical"
  );

  const unresolvedCritical = issues.some(
    (item) => item.severity === "critical" &&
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
