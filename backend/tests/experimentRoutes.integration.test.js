
import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";

import app from "../src/app.js";
import { clearExperiments } from "../src/experimentStore.js";

test("experiment API integration workflow", async (t) => {
  clearExperiments();

  t.after(() => {
    clearExperiments();
  });

  let experimentId;

  await t.test("health endpoint responds correctly", async () => {
    const response = await request(app)
      .get("/api/health")
      .expect(200);

    assert.equal(response.body.status, "ok");
    assert.equal(response.body.application, "LabProof");
  });

  await t.test("creates an experiment", async () => {
    const response = await request(app)
      .post("/api/experiments")
      .send({
        name: "Integration Test Experiment",
        expectedSampleIds: ["SAMPLE-001"],
        artifacts: [],
        observations: [],
      })
      .expect(201);

    assert.equal(response.body.success, true);
    assert.equal(
      response.body.experiment.name,
      "Integration Test Experiment"
    );

    assert.ok(response.body.experiment.id);

    experimentId = response.body.experiment.id;
  });

  await t.test("retrieves the created experiment", async () => {
    const response = await request(app)
      .get(`/api/experiments/${experimentId}`)
      .expect(200);

    assert.equal(response.body.success, true);
    assert.equal(response.body.experiment.id, experimentId);
  });

  await t.test("lists the created experiment", async () => {
    const response = await request(app)
      .get("/api/experiments")
      .expect(200);

    assert.equal(response.body.success, true);

    assert.ok(
      response.body.experiments.some(
        (experiment) => experiment.id === experimentId
      )
    );
  });

  await t.test("updates experiment evidence records", async () => {
    const response = await request(app)
      .patch(`/api/experiments/${experimentId}`)
      .send({
        artifacts: [
          {
            id: "ARTIFACT-001",
            name: "Western Blot Image",
            sampleId: "SAMPLE-001",
            type: "western_blot",
            status: "REGISTERED",
          },
        ],
        observations: [
          {
            id: "OBSERVATION-001",
            name: "Candidate band detected",
            sampleId: "SAMPLE-001",
            artifactId: "ARTIFACT-001",
            confirmed: false,
            status: "UNCONFIRMED",
          },
        ],
      })
      .expect(200);

    assert.equal(response.body.success, true);

    assert.equal(
      response.body.experiment.artifacts.length,
      1
    );

    assert.equal(
      response.body.experiment.observations.length,
      1
    );
  });

  await t.test("validates sample identity", async () => {
    const response = await request(app)
      .post(`/api/experiments/${experimentId}/validate-identity`)
      .expect(200);

    assert.equal(response.body.success, true);
    assert.equal(
      response.body.identityValidation.valid,
      true
    );
  });

  await t.test("rejects experiment creation without a name", async () => {
    const response = await request(app)
      .post("/api/experiments")
      .send({
        expectedSampleIds: ["SAMPLE-001"],
      })
      .expect(400);

    assert.equal(response.body.success, false);
    assert.equal(
      response.body.error,
      "EXPERIMENT_NAME_REQUIRED"
    );
  });

  await t.test("returns 404 for an unknown experiment", async () => {
    const response = await request(app)
      .get("/api/experiments/nonexistent-id")
      .expect(404);

    assert.equal(response.body.success, false);
    assert.equal(
      response.body.error,
      "EXPERIMENT_NOT_FOUND"
    );
  });

  await t.test("rejects updates to protected fields", async () => {
    const response = await request(app)
      .patch(`/api/experiments/${experimentId}`)
      .send({
        id: "FAKE-ID",
      })
      .expect(400);

    assert.equal(response.body.success, false);
    assert.match(
      response.body.error,
      /FIELD_NOT_ALLOWED/
    );
  });

  await t.test("deletes the experiment", async () => {
    const response = await request(app)
      .delete(`/api/experiments/${experimentId}`)
      .expect(200);

    assert.equal(response.body.success, true);
    assert.equal(
      response.body.message,
      "EXPERIMENT_DELETED"
    );
  });

  await t.test("returns 404 after experiment deletion", async () => {
    await request(app)
      .get(`/api/experiments/${experimentId}`)
      .expect(404);
  });
});
