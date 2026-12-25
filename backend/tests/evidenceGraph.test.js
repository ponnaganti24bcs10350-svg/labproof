
import test from "node:test";
import assert from "node:assert/strict";

import {
  buildEvidenceGraph,
  getReachableDependencies,
  getFailureTrace,
} from "../src/evidenceGraph.js";

function makeExperiment() {
  return {
    nodes: [
      { id: "claim-1", type: "Claim" },
      { id: "analysis-1", type: "Artifact" },
      { id: "control-1", type: "Control" },
      { id: "sample-1", type: "Sample" },
    ],
    edges: [
      {
        id: "edge-1",
        source: "claim-1",
        target: "analysis-1",
        type: "DEPENDS_ON",
      },
      {
        id: "edge-2",
        source: "analysis-1",
        target: "control-1",
        type: "DEPENDS_ON",
      },
      {
        id: "edge-3",
        source: "control-1",
        target: "sample-1",
        type: "DEPENDS_ON",
      },
    ],
  };
}

test("builds valid evidence graph", () => {
  const graph = buildEvidenceGraph(makeExperiment());

  assert.equal(graph.valid, true);
  assert.equal(graph.nodes.size, 4);
  assert.equal(graph.errors.length, 0);
});

test("detects dangling edge references", () => {
  const experiment = makeExperiment();

  experiment.edges.push({
    id: "bad-edge",
    source: "claim-1",
    target: "missing-node",
    type: "DEPENDS_ON",
  });

  const graph = buildEvidenceGraph(experiment);

  assert.equal(graph.valid, false);
  assert.ok(graph.errors.some((error) =>
    error.includes("Dangling edge")
  ));
});

test("finds dependencies through multiple levels", () => {
  const graph = buildEvidenceGraph(makeExperiment());

  const result = getReachableDependencies(graph, "claim-1");

  assert.deepEqual(
    result.reachable.map((node) => node.id),
    ["analysis-1", "control-1", "sample-1"]
  );
});

test("returns a failure trace from claim to violated evidence", () => {
  const experiment = makeExperiment();

  experiment.edges.push({
    id: "violation-1",
    source: "sample-1",
    target: "failed-control",
    type: "VIOLATES",
  });

  experiment.nodes.push({
    id: "failed-control",
    type: "Control",
  });

  const graph = buildEvidenceGraph(experiment);
  const result = getFailureTrace(graph, "claim-1");

  assert.equal(result.failed, true);
  assert.deepEqual(result.path, [
    "claim-1",
    "analysis-1",
    "control-1",
    "sample-1",
    "failed-control",
  ]);
  assert.equal(result.violationEdgeId, "violation-1");
});

test("handles dependency cycles without infinite traversal", () => {
  const experiment = makeExperiment();

  experiment.edges.push({
    id: "cycle-edge",
    source: "sample-1",
    target: "claim-1",
    type: "DEPENDS_ON",
  });

  const graph = buildEvidenceGraph(experiment);

  const result = getReachableDependencies(graph, "claim-1");

  assert.equal(result.reachable.length, 3);
});

test("unknown starting node returns an error", () => {
  const graph = buildEvidenceGraph(makeExperiment());

  const result = getFailureTrace(graph, "unknown-claim");

  assert.equal(result.failed, false);
  assert.equal(result.errors.length, 1);
});
