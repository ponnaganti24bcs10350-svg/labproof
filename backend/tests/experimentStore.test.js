import test from "node:test";
import assert from "node:assert/strict";

import {
  createExperiment,
  getExperiment,
  listExperiments,
  updateExperiment,
  deleteExperiment,
  clearExperiments,
} from "../src/experimentStore.js";

test("creates an experiment with a unique ID", () => {
  clearExperiments();

  const experiment = createExperiment({
    name: "Western Blot Test",
  });

  assert.ok(experiment.id);
  assert.equal(experiment.name, "Western Blot Test");
});

test("rejects missing experiment name", () => {
  assert.throws(
    () => createExperiment({}),
    { message: "EXPERIMENT_NAME_REQUIRED" }
  );
});

test("retrieves a created experiment", () => {
  clearExperiments();

  const created = createExperiment({
    name: "Retrieval Test",
  });

  const retrieved = getExperiment(created.id);

  assert.equal(retrieved.id, created.id);
  assert.equal(retrieved.name, created.name);
});

test("returns null for unknown experiment", () => {
  assert.equal(getExperiment("unknown-id"), null);
});

test("lists created experiments", () => {
  clearExperiments();

  createExperiment({ name: "Experiment A" });
  createExperiment({ name: "Experiment B" });

  assert.equal(listExperiments().length, 2);
});

test("updates allowed experiment fields", () => {
  clearExperiments();

  const created = createExperiment({
    name: "Original",
  });

  const updated = updateExperiment(created.id, {
    name: "Updated",
  });

  assert.equal(updated.name, "Updated");
  assert.equal(updated.id, created.id);
});

test("rejects updates to protected fields", () => {
  clearExperiments();

  const created = createExperiment({
    name: "Protected",
  });

  assert.throws(
    () => updateExperiment(created.id, {
      id: "new-id",
    }),
    { message: "FIELD_NOT_ALLOWED:id" }
  );
});

test("returns null when updating unknown experiment", () => {
  assert.equal(
    updateExperiment("unknown-id", { name: "New Name" }),
    null
  );
});

test("deletes an existing experiment", () => {
  clearExperiments();

  const created = createExperiment({
    name: "Delete Test",
  });

  assert.equal(deleteExperiment(created.id), true);
  assert.equal(getExperiment(created.id), null);
});

test("returns false when deleting unknown experiment", () => {
  assert.equal(deleteExperiment("unknown-id"), false);
});

test("returns cloned data to prevent external mutation", () => {
  clearExperiments();

  const created = createExperiment({
    name: "Clone Test",
  });

  created.name = "Externally Changed";

  assert.equal(
    getExperiment(created.id).name,
    "Clone Test"
  );
});