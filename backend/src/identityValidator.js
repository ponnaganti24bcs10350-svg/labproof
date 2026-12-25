const VALID_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;

export function validateEvidenceIdentity(experiment) {
  const errors = [];

  if (!experiment || typeof experiment !== "object") {
    return {
      valid: false,
      errors: ["INVALID_EXPERIMENT"],
    };
  }

  const { expectedSampleIds, observations, artifacts } = experiment;

  if (!Array.isArray(expectedSampleIds) || expectedSampleIds.length === 0) {
    errors.push("EXPECTED_SAMPLE_IDS_REQUIRED");
  }

  if (!Array.isArray(observations)) {
    errors.push("OBSERVATIONS_REQUIRED");
  }

  if (!Array.isArray(artifacts)) {
    errors.push("ARTIFACTS_REQUIRED");
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  const expectedSet = new Set();

  for (const sampleId of expectedSampleIds) {
    if (typeof sampleId !== "string" || !VALID_ID.test(sampleId)) {
      errors.push("INVALID_EXPECTED_SAMPLE_ID");
      continue;
    }

    if (expectedSet.has(sampleId)) {
      errors.push(`DUPLICATE_EXPECTED_SAMPLE_ID:${sampleId}`);
    }

    expectedSet.add(sampleId);
  }

  const observationIds = new Set();

  for (const observation of observations) {
    if (!observation || typeof observation !== "object") {
      errors.push("INVALID_OBSERVATION_RECORD");
      continue;
    }

    if (typeof observation.id !== "string" || observation.id.trim() === "") {
      errors.push("OBSERVATION_ID_REQUIRED");
    } else if (observationIds.has(observation.id)) {
      errors.push(`DUPLICATE_OBSERVATION_ID:${observation.id}`);
    } else {
      observationIds.add(observation.id);
    }

    if (
      typeof observation.sampleId !== "string" ||
      observation.sampleId.trim() === ""
    ) {
      errors.push(`OBSERVATION_SAMPLE_ID_MISSING:${observation.id ?? "UNKNOWN"}`);
      continue;
    }

    if (!expectedSet.has(observation.sampleId)) {
      errors.push(
        `OBSERVATION_SAMPLE_ID_MISMATCH:${observation.id ?? "UNKNOWN"}`
      );
    }
  }

  const artifactIds = new Set();

  for (const artifact of artifacts) {
    if (!artifact || typeof artifact !== "object") {
      errors.push("INVALID_ARTIFACT_RECORD");
      continue;
    }

    if (typeof artifact.id !== "string" || artifact.id.trim() === "") {
      errors.push("ARTIFACT_ID_REQUIRED");
    } else if (artifactIds.has(artifact.id)) {
      errors.push(`DUPLICATE_ARTIFACT_ID:${artifact.id}`);
    } else {
      artifactIds.add(artifact.id);
    }

    if (
      typeof artifact.sampleId !== "string" ||
      artifact.sampleId.trim() === ""
    ) {
      errors.push(`ARTIFACT_SAMPLE_ID_MISSING:${artifact.id ?? "UNKNOWN"}`);
      continue;
    }

    if (!expectedSet.has(artifact.sampleId)) {
      errors.push(`ARTIFACT_SAMPLE_ID_MISMATCH:${artifact.id ?? "UNKNOWN"}`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}