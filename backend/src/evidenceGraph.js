
const FAILURE_EDGE_TYPES = new Set(["VIOLATES"]);
const DEPENDENCY_EDGE_TYPES = new Set(["DEPENDS_ON"]);

export function buildEvidenceGraph(experiment) {
  const nodes = new Map();
  const outgoing = new Map();
  const incoming = new Map();
  const errors = [];

  for (const node of experiment.nodes ?? []) {
    if (!node?.id || nodes.has(node.id)) {
      errors.push(`Invalid or duplicate node ID: ${node?.id}`);
      continue;
    }

    nodes.set(node.id, node);
    outgoing.set(node.id, []);
    incoming.set(node.id, []);
  }

  for (const edge of experiment.edges ?? []) {
    if (!edge?.id || !edge.source || !edge.target || !edge.type) {
      errors.push(`Invalid edge: ${edge?.id ?? "unknown"}`);
      continue;
    }

    if (!nodes.has(edge.source) || !nodes.has(edge.target)) {
      errors.push(`Dangling edge reference: ${edge.id}`);
      continue;
    }

    outgoing.get(edge.source).push(edge);
    incoming.get(edge.target).push(edge);
  }

  return {
    nodes,
    outgoing,
    incoming,
    errors,
    valid: errors.length === 0,
  };
}

export function getReachableDependencies(graph, startNodeId) {
  if (!graph.nodes.has(startNodeId)) {
    return {
      reachable: [],
      errors: [`Unknown start node: ${startNodeId}`],
    };
  }

  const visited = new Set([startNodeId]);
  const queue = [startNodeId];
  const reachable = [];

  while (queue.length > 0) {
    const currentId = queue.shift();

    for (const edge of graph.outgoing.get(currentId) ?? []) {
      if (!DEPENDENCY_EDGE_TYPES.has(edge.type)) {
        continue;
      }

      const nextId = edge.target;

      if (visited.has(nextId)) {
        continue;
      }

      visited.add(nextId);
      reachable.push(graph.nodes.get(nextId));
      queue.push(nextId);
    }
  }

  return {
    reachable,
    errors: [],
  };
}

export function getFailureTrace(graph, startNodeId) {
  if (!graph.nodes.has(startNodeId)) {
    return {
      failed: false,
      path: [],
      errors: [`Unknown start node: ${startNodeId}`],
    };
  }

  const visited = new Set();
  const queue = [{ nodeId: startNodeId, path: [startNodeId] }];

  while (queue.length > 0) {
    const current = queue.shift();

    if (visited.has(current.nodeId)) {
      continue;
    }

    visited.add(current.nodeId);

    const violationEdges = (graph.outgoing.get(current.nodeId) ?? [])
      .filter((edge) => FAILURE_EDGE_TYPES.has(edge.type));

    if (violationEdges.length > 0) {
      const edge = violationEdges[0];

      return {
        failed: true,
        path: [...current.path, edge.target],
        violationEdgeId: edge.id,
        errors: [],
      };
    }

    const dependencies = (graph.outgoing.get(current.nodeId) ?? [])
      .filter((edge) => DEPENDENCY_EDGE_TYPES.has(edge.type));

    for (const edge of dependencies) {
      if (!visited.has(edge.target)) {
        queue.push({
          nodeId: edge.target,
          path: [...current.path, edge.target],
        });
      }
    }
  }

  return {
    failed: false,
    path: [],
    errors: [],
  };
}
