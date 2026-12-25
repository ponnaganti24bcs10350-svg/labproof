
import { useMemo, useState } from "react";

import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  Handle,
  Position,
} from "@xyflow/react";

import "@xyflow/react/dist/style.css";
import "./EvidenceGraph.css";

const NODE_WIDTH = 230;
const NODE_GAP = 55;

const nodeTypes = {
  evidence: EvidenceNode,
};

function EvidenceNode({ data }) {
  return (
    <div
      className={`evidence-node ${data.type} ${
        data.isSelected ? "graph-node-selected" : ""
      } ${data.isConnected ? "graph-node-connected" : ""}`}
    >
      <Handle
        type="target"
        position={Position.Top}
        style={{ background: "#71839b" }}
      />

      <div className="evidence-node-header">
        <span className="evidence-node-icon">{data.icon}</span>
        <span className="evidence-node-type">{data.type}</span>
      </div>

      <h3>{data.label}</h3>
      <p>{data.description}</p>

      <div className={`evidence-node-status ${data.status.toLowerCase()}`}>
        {data.status}
      </div>

      {data.isSelected && (
        <div className="graph-selected-indicator">
          SELECTED
        </div>
      )}

      <Handle
        type="source"
        position={Position.Bottom}
        style={{ background: "#71839b" }}
      />
    </div>
  );
}

function getLabel(item, fallback) {
  return item?.name || item?.label || item?.title || item?.id || fallback;
}

function getStatus(item) {
  if (item?.confirmation?.decision) {
    return item.confirmation.decision.toUpperCase();
  }

  if (item?.confirmed === true) return "CONFIRMED";
  if (item?.confirmed === false) return "UNCONFIRMED";

  if (typeof item?.status === "string") {
    return item.status.toUpperCase();
  }

  return "RECORDED";
}

function formatValue(value) {
  if (value === null || value === undefined || value === "") {
    return "Not recorded";
  }

  if (typeof value === "boolean") {
    return value ? "Yes" : "No";
  }

  if (typeof value === "object") {
    return JSON.stringify(value, null, 2);
  }

  return String(value);
}

function createDetails(record, fields) {
  return fields.map(([label, value]) => ({
    label,
    value: formatValue(value),
  }));
}

function getRowPositions(count, y) {
  if (count === 0) return [];

  const totalWidth = count * NODE_WIDTH + (count - 1) * NODE_GAP;
  const startX = -totalWidth / 2;

  return Array.from({ length: count }, (_, index) => ({
    x: startX + index * (NODE_WIDTH + NODE_GAP),
    y,
  }));
}

function createNode(
  id,
  position,
  type,
  icon,
  label,
  description,
  status,
  details = [],
  extraData = {}
) {
  return {
    id,
    type: "evidence",
    position,
    data: {
      type,
      icon,
      label,
      description,
      status,
      details,
      isSelected: false,
      isConnected: false,
      ...extraData,
    },
  };
}

function createEdge(
  id,
  source,
  target,
  label,
  color = "#48cdb0"
) {
  return {
    id,
    source,
    target,
    type: "smoothstep",
    label,
    animated: false,
    labelStyle: {
      fill: "#c5d4e5",
      fontSize: 11,
      fontWeight: 600,
    },
    labelBgStyle: {
      fill: "#101a2b",
      fillOpacity: 0.95,
    },
    labelBgPadding: [6, 4],
    labelBgBorderRadius: 4,
    style: {
      stroke: color,
      strokeWidth: 2,
    },
  };
}


function getArtifactHash(artifact) {
  return (
    artifact?.sha256 ||
    artifact?.imageMetadata?.sha256 ||
    artifact?.metadata?.sha256 ||
    artifact?.metadata?.image?.sha256 ||
    null
  );
}

function stableStringify(value) {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }

  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(",")}]`;
  }

  return `{${Object.keys(value).sort().map(
    (key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`
  ).join(",")}}`;
}

function deduplicateArtifacts(records) {
  const unique = [];
  const keyToIndex = new Map();
  const originalIdToIndex = new Map();

  records.forEach((record) => {
    const hash = getArtifactHash(record);
    const key = hash
      ? `sha256:${hash}`
      : `id:${record?.id ?? stableStringify(record)}`;

    let index = keyToIndex.get(key);

    if (index === undefined) {
      index = unique.length;
      keyToIndex.set(key, index);
      unique.push({ ...record, duplicateRecordCount: 1 });
    } else {
      unique[index].duplicateRecordCount += 1;
      // Keep the most recent record's non-empty fields, without changing its ID.
      unique[index] = {
        ...unique[index],
        ...Object.fromEntries(
          Object.entries(record).filter(([, value]) => value !== undefined && value !== null)
        ),
        duplicateRecordCount: unique[index].duplicateRecordCount,
      };
    }

    if (record?.id) {
      originalIdToIndex.set(record.id, index);
    }
  });

  return { records: unique, originalIdToIndex };
}

function deduplicateObservations(records, artifacts, artifactIdToIndex) {
  const unique = [];
  const keyToIndex = new Map();
  const originalIdToIndex = new Map();

  records.forEach((record) => {
    const linkedArtifactIndex = record?.artifactId
      ? artifactIdToIndex.get(record.artifactId)
      : undefined;
    const linkedArtifact = linkedArtifactIndex === undefined
      ? null
      : artifacts[linkedArtifactIndex];

    const imageHash = linkedArtifact ? getArtifactHash(linkedArtifact) : null;
    const box = record?.boundingBox;

    // Only collapse extracted image candidates when the source image and
    // spatial region match. Distinct manually entered observations stay separate.
    const candidateKey =
      record?.type === "candidate_band_region" ||
      record?.type === "candidate_band"
        ? stableStringify({
            kind: record.type,
            imageHash: imageHash || record.artifactId || null,
            sampleId: record.sampleId || null,
            box: box || null,
          })
        : null;

    const key = candidateKey
      ? `candidate:${candidateKey}`
      : `id:${record?.id ?? stableStringify(record)}`;

    let index = keyToIndex.get(key);

    if (index === undefined) {
      index = unique.length;
      keyToIndex.set(key, index);
      unique.push({ ...record, duplicateRecordCount: 1 });
    } else {
      unique[index].duplicateRecordCount += 1;
      // Retain the first observation's ID and evidence details; never merge
      // records that differ in source image, sample, or bounding box.
    }

    if (record?.id) {
      originalIdToIndex.set(record.id, index);
    }
  });

  return { records: unique, originalIdToIndex };
}

function buildGraph(experiment) {
  const nodes = [];
  const edges = [];

  if (!experiment) {
    return { nodes, edges };
  }

  const expectedSampleIds = Array.isArray(experiment.expectedSampleIds)
    ? experiment.expectedSampleIds
    : [];

  const rawArtifacts = Array.isArray(experiment.artifacts)
    ? experiment.artifacts
    : [];

  const artifactDeduplication = deduplicateArtifacts(rawArtifacts);
  const artifacts = artifactDeduplication.records;
  const artifactIdToIndex = artifactDeduplication.originalIdToIndex;

  const rawObservations = Array.isArray(experiment.observations)
    ? experiment.observations
    : [];

  const observationDeduplication = deduplicateObservations(
    rawObservations,
    artifacts,
    artifactIdToIndex
  );
  const observations = observationDeduplication.records;

  // Experiment record.
  nodes.push(
    createNode(
      "experiment",
      { x: -NODE_WIDTH / 2, y: 0 },
      "claim",
      "◈",
      experiment.name || "Experiment",
      "Stored experimental record",
      "RECORDED",
      createDetails(experiment, [
        ["Experiment ID", experiment.id],
        ["Name", experiment.name],
        ["Expected sample IDs", expectedSampleIds],
        ["Artifact count", artifacts.length],
        ["Raw artifact records", rawArtifacts.length],
        ["Duplicate artifact records collapsed", rawArtifacts.length - artifacts.length],
        ["Observation count", observations.length],
        ["Raw observation records", rawObservations.length],
        ["Duplicate candidate records collapsed", rawObservations.length - observations.length],
        ["Created at", experiment.createdAt],
        ["Updated at", experiment.updatedAt],
        ["Current verdict", experiment.verdict],
      ])
    )
  );

  // Protocol record.
  if (experiment.protocol) {
    const protocol =
      typeof experiment.protocol === "string"
        ? { protocolId: experiment.protocol }
        : experiment.protocol;

    const protocolLabel =
      protocol.protocolId ||
      protocol.name ||
      "Experimental Protocol";

    const protocolRules = Array.isArray(protocol.rules)
      ? protocol.rules
      : [];

    nodes.push(
      createNode(
        "protocol",
        { x: NODE_WIDTH + 100, y: 0 },
        "protocol",
        "≡",
        protocolLabel,
        "Configured experimental requirements",
        "RECORDED",
        createDetails(protocol, [
          ["Protocol ID", protocol.protocolId],
          ["Protocol name", protocol.name],
          ["Rule count", protocolRules.length],
          ["Configured rules", protocolRules],
        ])
      )
    );

    edges.push(
      createEdge(
        "experiment-protocol",
        "experiment",
        "protocol",
        "GOVERNED BY",
        "#568eac"
      )
    );
  }

  // Expected sample identities.
  const samplePositions = getRowPositions(
    expectedSampleIds.length,
    170
  );

  expectedSampleIds.forEach((sampleId, index) => {
    const sampleNodeId = `sample-${index}`;

    const linkedArtifacts = artifacts.filter(
      (artifact) => artifact.sampleId === sampleId
    );

    const linkedObservations = observations.filter(
      (observation) => observation.sampleId === sampleId
    );

    nodes.push(
      createNode(
        sampleNodeId,
        samplePositions[index],
        "control",
        "⚑",
        `Sample ${sampleId}`,
        "Expected sample identity",
        "REGISTERED",
        createDetails(null, [
          ["Expected sample ID", sampleId],
          ["Artifacts linked by sample ID", linkedArtifacts.length],
          ["Observations linked by sample ID", linkedObservations.length],
          ["Linked artifact IDs", linkedArtifacts.map((item) => item.id)],
          ["Linked observation IDs", linkedObservations.map((item) => item.id)],
        ])
      )
    );

    edges.push(
      createEdge(
        `experiment-sample-${index}`,
        "experiment",
        sampleNodeId,
        "CONTAINS",
        "#d8a94e"
      )
    );
  });

  // Experimental artifacts.
  const artifactPositions = getRowPositions(
    artifacts.length,
    365
  );

  artifacts.forEach((artifact, index) => {
    const artifactNodeId = `artifact-${index}`;

    nodes.push(
      createNode(
        artifactNodeId,
        artifactPositions[index],
        "artifact",
        "▣",
        getLabel(artifact, `Artifact ${index + 1}`),
        artifact.sampleId
          ? `Sample ID: ${artifact.sampleId}`
          : "Stored experimental artifact metadata",
        getStatus(artifact),
        createDetails(artifact, [
          ["Artifact ID", artifact.id],
          ["Duplicate records collapsed", artifact.duplicateRecordCount - 1],
          ["Name", artifact.name],
          ["Type", artifact.type],
          ["Sample ID", artifact.sampleId],
          ["Status", artifact.status],
          ["Created at", artifact.createdAt],
          ["Metadata", artifact.metadata],
        ])
      )
    );

    const sampleIndex = expectedSampleIds.indexOf(
      artifact.sampleId
    );

    if (sampleIndex !== -1) {
      edges.push(
        createEdge(
          `sample-artifact-${sampleIndex}-${index}`,
          `sample-${sampleIndex}`,
          artifactNodeId,
          "IDENTIFIES",
          "#4d83c8"
        )
      );
    }
  });

  // Experimental observations.
  const observationPositions = getRowPositions(
    observations.length,
    560
  );

  observations.forEach((observation, index) => {
    const observationNodeId = `observation-${index}`;

    const confirmation = observation.confirmation || {};
    const auditRecord = observation.auditRecord || {};

    nodes.push(
      createNode(
        observationNodeId,
        observationPositions[index],
        "observation",
        "◎",
        getLabel(observation, `Observation ${index + 1}`),
        observation.sampleId
          ? `Sample ID: ${observation.sampleId}`
          : "Stored observation record",
        getStatus(observation),
        createDetails(observation, [
          ["Observation ID", observation.id],
          ["Duplicate candidate records collapsed", observation.duplicateRecordCount - 1],
          ["Name", observation.name],
          ["Sample ID", observation.sampleId],
          ["Observed sample ID", observation.observedSampleId],
          ["Linked artifact ID", observation.artifactId],
          ["Status", observation.status],
          ["Confirmed", observation.confirmed],
          ["Confirmation required", observation.confirmationRequired],
          ["Review method", confirmation.method],
          ["Review decision", confirmation.decision],
          ["Reviewer label", confirmation.reviewerId],
          ["Extracted by", confirmation.extractedBy],
          ["Review timestamp", confirmation.timestamp],
          ["Review note", confirmation.note],
          ["Audit hash", confirmation.auditHash || auditRecord.recordHash],
          ["Audit record", auditRecord],
        ]),
        { reviewObservation: observation }
      )
    );

    const sampleIndex = expectedSampleIds.indexOf(
      observation.sampleId
    );

    if (sampleIndex !== -1) {
      edges.push(
        createEdge(
          `sample-observation-${sampleIndex}-${index}`,
          `sample-${sampleIndex}`,
          observationNodeId,
          "IDENTIFIES",
          "#d8a94e"
        )
      );
    }

    // Only link an observation to an artifact when its artifact ID matches.
    const artifactIndex = observation.artifactId
      ? artifactIdToIndex.get(observation.artifactId)
      : undefined;

    if (artifactIndex !== undefined && artifactIndex !== -1) {
      edges.push(
        createEdge(
          `artifact-observation-${artifactIndex}-${index}`,
          `artifact-${artifactIndex}`,
          observationNodeId,
          "DERIVED FROM",
          "#8c76cf"
        )
      );
    }
  });

  return { nodes, edges };
}

function EvidenceDetailsPanel({ node, onClose, renderObservationReview }) {
  if (!node) return null;

  return (
    <div className="graph-details-panel">
      <div className="graph-details-heading">
        <div>
          <span className="eyebrow">
            SELECTED EVIDENCE NODE
          </span>

          <h3>{node.data.label}</h3>

          <p>
            {node.data.type} · {node.data.status}
          </p>
        </div>

        <button
          type="button"
          className="secondary-button"
          onClick={onClose}
        >
          Close details
        </button>
      </div>

      <div className="graph-details-grid">
        {(node.data.details || []).map((item, index) => (
          <div
            className="graph-detail-item"
            key={`${item.label}-${index}`}
          >
            <span>{item.label}</span>

            <pre>{item.value}</pre>
          </div>
        ))}
      </div>

      <p className="graph-details-disclaimer">
        These fields are displayed from stored experiment metadata.
        Selecting a node does not independently validate its evidence.
      </p>

      {node.data.type === "observation" && node.data.reviewObservation && renderObservationReview && (
        <div className="graph-observation-review">
          <h3>Observation Review &amp; Confirmation</h3>
          <p className="form-hint">
            Review this selected observation and record a confirmation, rejection, or uncertainty decision.
          </p>
          {renderObservationReview(node.data.reviewObservation)}
        </div>
      )}
    </div>
  );
}

export default function EvidenceGraph({ experiment, renderObservationReview }) {
  const graph = useMemo(
    () => buildGraph(experiment),
    [experiment]
  );

  const [selectedNodeId, setSelectedNodeId] = useState(null);

  const connectedNodeIds = useMemo(() => {
    const connected = new Set();

    if (!selectedNodeId) return connected;

    graph.edges.forEach((edge) => {
      if (edge.source === selectedNodeId) {
        connected.add(edge.target);
      }

      if (edge.target === selectedNodeId) {
        connected.add(edge.source);
      }
    });

    return connected;
  }, [graph.edges, selectedNodeId]);

  const displayedNodes = useMemo(
    () =>
      graph.nodes.map((node) => ({
        ...node,
        data: {
          ...node.data,
          isSelected: node.id === selectedNodeId,
          isConnected: connectedNodeIds.has(node.id),
        },
      })),
    [graph.nodes, selectedNodeId, connectedNodeIds]
  );

  const displayedEdges = useMemo(
    () =>
      graph.edges.map((edge) => {
        const isHighlighted =
          selectedNodeId &&
          (edge.source === selectedNodeId ||
            edge.target === selectedNodeId);

        return {
          ...edge,
          style: {
            ...edge.style,
            stroke: isHighlighted
              ? "#ffffff"
              : edge.style.stroke,
            strokeWidth: isHighlighted
              ? 3.5
              : 2,
          },
          labelStyle: {
            ...edge.labelStyle,
            fill: isHighlighted
              ? "#ffffff"
              : "#c5d4e5",
          },
        };
      }),
    [graph.edges, selectedNodeId]
  );

  const selectedNode =
    displayedNodes.find((node) => node.id === selectedNodeId) ||
    null;

  return (
    <div className="evidence-graph-wrapper">
      <div className="evidence-graph-heading">
        <div>
          <span className="eyebrow">
            EVIDENCE TRACEABILITY
          </span>

          <h2>Scientific Evidence Graph</h2>

          <p>
            Trace experimental records, sample identity,
            artifacts, observations, and protocol relationships.
            Click any node to inspect its stored details.
          </p>
        </div>

        <span className="graph-status">
          {displayedNodes.length} NODES · {displayedEdges.length} RELATIONSHIPS
        </span>
      </div>

      <div className="evidence-graph-canvas">
        {!experiment ? (
          <div className="graph-empty-state">
            Select an experiment to visualize its evidence.
          </div>
        ) : (
         <ReactFlow
  nodes={displayedNodes}
  edges={displayedEdges}
  nodeTypes={nodeTypes}

  onNodeClick={(_, node) => setSelectedNodeId(node.id)}
  onPaneClick={() => setSelectedNodeId(null)}

  fitView
  fitViewOptions={{ padding: 0.2 }}

  minZoom={0.05}
  maxZoom={4}

  /*
   * Pan the graph after zooming:
   * left drag on empty pane pans by default;
   * middle and right mouse drags also pan.
   */
  panOnDrag={[1, 2]}
  selectionOnDrag={false}

  /*
   * Free horizontal/vertical scroll panning and wheel zoom.
   */
  panOnScroll={true}
  panOnScrollMode="free"
  zoomOnScroll={true}
  zoomOnPinch={true}
  zoomOnDoubleClick={true}

  nodesDraggable={true}
  nodesConnectable={false}
  elementsSelectable={true}

  preventScrolling={true}

  defaultEdgeOptions={{ type: "smoothstep" }}
>
            <Background
              color="#263448"
              gap={24}
            />

            {/* Built-in buttons: zoom in, zoom out, fit view, interactivity. */}
            <Controls
              showZoom={true}
              showFitView={true}
              showInteractive={false}
              position="bottom-left"
            />

            <MiniMap
              pannable={true}
              zoomable={true}
              position="bottom-right"
              nodeColor={(node) => {
                switch (node.data.type) {
                  case "claim":
                    return "#54cdb1";
                  case "artifact":
                    return "#4d83c8";
                  case "observation":
                    return "#8c76cf";
                  case "control":
                    return "#d8a94e";
                  case "protocol":
                    return "#568eac";
                  default:
                    return "#64748b";
                }
              }}
            />
          </ReactFlow>
        )}
      </div>

      {selectedNode && (
        <EvidenceDetailsPanel
          node={selectedNode}
          onClose={() => setSelectedNodeId(null)}
          renderObservationReview={renderObservationReview}
        />
      )}

      <div className="graph-disclaimer">
        Graph relationships are derived from stored experiment metadata.
        Missing edges indicate that an explicit relationship is not
        available. This visualization does not independently establish
        scientific validity.
      </div>
    </div>
  );
}
