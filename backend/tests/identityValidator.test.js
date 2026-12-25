import test from "node:test";
import assert from "node:assert/strict";

import { validateEvidenceIdentity } from "../src/identityValidator.js";

function validExperiment() {
  return {
    expectedSampleIds: ["SAMPLE_A", "SAMPLE_B"],
    observations: [
      { id: "OBS_1", sampleId: "SAMPLE_A" },
      { id: "OBS_2", sampleId: "SAMPLE_B" },
    ],
    artifacts: [
      { id: "IMG_1", sampleId: "SAMPLE_A" },
      { id: "IMG_2", sampleId: "SAMPLE_B" },
    ],
  };
}

test("accepts valid evidence and sample identities", () => {
  assert.deepEqual(
    validateEvidenceIdentity(validExperiment()),
    { valid: true, errors: [] }
  );
});

test("rejects missing expected sample IDs", () => {
  const experiment = validExperiment();
  experiment.expectedSampleIds = [];

  assert.ok(
    validateEvidenceIdentity(experiment).errors.includes(
      "EXPECTED_SAMPLE_IDS_REQUIRED"
    )
  );
});

test("rejects duplicate expected sample IDs", () => {
  const experiment = validExperiment();
  experiment.expectedSampleIds = ["SAMPLE_A", "SAMPLE_A"];

  assert.ok(
    validateEvidenceIdentity(experiment).errors.includes(
      "DUPLICATE_EXPECTED_SAMPLE_ID:SAMPLE_A"
    )
  );
});

test("rejects observation with missing sample identity", () => {
  const experiment = validExperiment();
  experiment.observations[0].sampleId = "";

  assert.ok(
    validateEvidenceIdentity(experiment).errors.includes(
      "OBSERVATION_SAMPLE_ID_MISSING:OBS_1"
    )
  );
});

test("rejects observation linked to unknown sample", () => {
  const experiment = validExperiment();
  experiment.observations[0].sampleId = "SAMPLE_UNKNOWN";

  assert.ok(
    validateEvidenceIdentity(experiment).errors.includes(
      "OBSERVATION_SAMPLE_ID_MISMATCH:OBS_1"
    )
  );
});

test("rejects artifact linked to unknown sample", () => {
  const experiment = validExperiment();
  experiment.artifacts[0].sampleId = "SAMPLE_UNKNOWN";

  assert.ok(
    validateEvidenceIdentity(experiment).errors.includes(
      "ARTIFACT_SAMPLE_ID_MISMATCH:IMG_1"
    )
  );
});

test("rejects duplicate observation IDs", () => {
  const experiment = validExperiment();
  experiment.observations[1].id = "OBS_1";

  assert.ok(
    validateEvidenceIdentity(experiment).errors.includes(
      "DUPLICATE_OBSERVATION_ID:OBS_1"
    )
  );
});

test("rejects duplicate artifact IDs", () => {
  const experiment = validExperiment();
  experiment.artifacts[1].id = "IMG_1";

  assert.ok(
    validateEvidenceIdentity(experiment).errors.includes(
      "DUPLICATE_ARTIFACT_ID:IMG_1"
    )
  );
});

test("rejects missing observation and artifact arrays", () => {
  const experiment = validExperiment();
  delete experiment.observations;
  delete experiment.artifacts;

  const result = validateEvidenceIdentity(experiment);

  assert.ok(result.errors.includes("OBSERVATIONS_REQUIRED"));
  assert.ok(result.errors.includes("ARTIFACTS_REQUIRED"));
});

test("rejects malformed experiment input", () => {
  assert.deepEqual(
    validateEvidenceIdentity(null),
    { valid: false, errors: ["INVALID_EXPERIMENT"] }
  );
});