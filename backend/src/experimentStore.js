import { randomUUID } from "node:crypto";

const experiments = new Map();

export function createExperiment(input) {
  if (!input || typeof input !== "object") {
    throw new Error("INVALID_EXPERIMENT_INPUT");
  }

  if (
    typeof input.name !== "string" ||
    input.name.trim() === ""
  ) {
    throw new Error("EXPERIMENT_NAME_REQUIRED");
  }

const experiment = {
  id: randomUUID(),
  name: input.name.trim(),
  protocol: input.protocol ?? null,
  expectedSampleIds: input.expectedSampleIds ?? [],
  observations: input.observations ?? [],
  artifacts: input.artifacts ?? [],
  identityObservationId: input.identityObservationId ?? null,
  verdict: "INCONCLUSIVE",
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

  experiments.set(experiment.id, experiment);

  return structuredClone(experiment);
}

export function getExperiment(id) {
  const experiment = experiments.get(id);

  return experiment ? structuredClone(experiment) : null;
}

export function listExperiments() {
  return Array.from(experiments.values()).map((experiment) =>
    structuredClone(experiment)
  );
}

export function updateExperiment(id, updates) {
  const existing = experiments.get(id);

  if (!existing) {
    return null;
  }

  if (!updates || typeof updates !== "object") {
    throw new Error("INVALID_UPDATE");
  }

  const allowedFields = [
  "name",
  "protocol",
  "expectedSampleIds",
  "observations",
  "artifacts",
  "identityObservationId",
  "verdict",
];

  for (const field of Object.keys(updates)) {
    if (!allowedFields.includes(field)) {
      throw new Error(`FIELD_NOT_ALLOWED:${field}`);
    }
  }

  const updated = {
    ...existing,
    ...updates,
    id: existing.id,
    createdAt: existing.createdAt,
    updatedAt: new Date().toISOString(),
  };

  experiments.set(id, updated);

  return structuredClone(updated);
}

export function deleteExperiment(id) {
  return experiments.delete(id);
}

export function clearExperiments() {
  experiments.clear();
}