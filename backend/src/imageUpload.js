
import multer from "multer";
import { randomUUID } from "node:crypto";

import { processWesternBlotImage } from "./imageProcessor.js";
import { extractCandidateObservations } from "./observationExtractor.js";
import {
  getExperiment,
  updateExperiment,
} from "./experimentStore.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 15 * 1024 * 1024,
    files: 1,
    fields: 10,
  },
});

export const westernBlotUpload = upload.single("image");

export async function handleWesternBlotUpload(req, res) {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: "IMAGE_REQUIRED",
        message: "Upload an image using the image field.",
      });
    }

    const experimentId =
      req.body.experimentId ||
      req.body.id;

    const sampleId =
      req.body.sampleId ||
      req.body.imageSampleId;

    if (
      typeof experimentId !== "string" ||
      experimentId.trim() === ""
    ) {
      return res.status(400).json({
        success: false,
        error: "EXPERIMENT_ID_REQUIRED",
        message: "Provide the experimentId field.",
      });
    }

    if (
      typeof sampleId !== "string" ||
      sampleId.trim() === ""
    ) {
      return res.status(400).json({
        success: false,
        error: "SAMPLE_ID_REQUIRED",
        message: "Provide the sampleId field.",
      });
    }

    const experiment = getExperiment(experimentId.trim());

    if (!experiment) {
      return res.status(404).json({
        success: false,
        error: "EXPERIMENT_NOT_FOUND",
      });
    }

    const normalizedSampleId = sampleId.trim();

    const expectedSampleIds =
      experiment.expectedSampleIds || [];

    if (
      expectedSampleIds.length > 0 &&
      !expectedSampleIds.includes(normalizedSampleId)
    ) {
      return res.status(422).json({
        success: false,
        error: "SAMPLE_ID_NOT_EXPECTED",
        message:
          "The uploaded image sample ID does not match the experiment's expected sample IDs.",
        expectedSampleIds,
        receivedSampleId: normalizedSampleId,
      });
    }

    const result = await processWesternBlotImage(
      req.file.buffer
    );

    const existingArtifact = (
      experiment.artifacts || []
    ).find(
      (artifact) =>
        artifact.sha256 === result.original.sha256
    );

    if (existingArtifact) {
      return res.status(409).json({
        success: false,
        error: "DUPLICATE_IMAGE",
        message:
          "This image has already been registered in the experiment.",
        artifactId: existingArtifact.id,
        sha256: existingArtifact.sha256,
      });
    }

    const extraction = await extractCandidateObservations(
      result.normalized.buffer
    );

    const artifactId = `artifact-${randomUUID()}`;

    const artifact = {
      id: artifactId,
      type: "western_blot_image",
      name: req.file.originalname || "western-blot-image",
      sampleId: normalizedSampleId,
      sha256: result.original.sha256,
      originalFormat: result.original.format,
      normalizedFormat: result.normalized.format,
      width: result.original.width,
      height: result.original.height,
      channels: result.original.channels,
      sizeBytes: result.original.sizeBytes,
      status: "REGISTERED",
      createdAt: new Date().toISOString(),
    };

    const storedObservations = extraction.observations.map(
      (candidate) => ({
        ...candidate,
        id: `observation-${randomUUID()}`,
        sampleId: normalizedSampleId,
        artifactId,
        confirmed: false,
        confirmationRequired: true,
        confirmation: null,
        auditRecord: null,
        status: "UNCONFIRMED",
      })
    );

    const updatedExperiment = updateExperiment(
      experiment.id,
      {
        artifacts: [
          ...(experiment.artifacts || []),
          artifact,
        ],
        observations: [
          ...(experiment.observations || []),
          ...storedObservations,
        ],
      }
    );

    if (!updatedExperiment) {
      return res.status(404).json({
        success: false,
        error: "EXPERIMENT_NOT_FOUND",
      });
    }

    return res.status(201).json({
      success: true,
      experimentId: updatedExperiment.id,
      artifact,
      image: {
        sha256: result.original.sha256,
        originalFormat: result.original.format,
        width: result.original.width,
        height: result.original.height,
        channels: result.original.channels,
        sizeBytes: result.original.sizeBytes,
        normalizedFormat: result.normalized.format,
        processing: result.processing,
      },
      extraction: {
        extractor: extraction.extractor,
        observationCount: storedObservations.length,
        image: extraction.image,
        observations: storedObservations,
        status: "CANDIDATES_REQUIRE_REVIEW",
      },
      persistence: {
        artifactRegistered: true,
        observationsStored: storedObservations.length,
      },
    });
    } catch (error) {
    console.error("WESTERN_BLOT_UPLOAD_ERROR:", error);
    console.error("Upload error stack:", error.stack);
    const errorMap = {
      IMAGE_EMPTY: 400,
      IMAGE_TOO_LARGE: 413,
      IMAGE_DECODE_FAILED: 400,
      IMAGE_FORMAT_UNSUPPORTED: 415,
      IMAGE_DIMENSIONS_INVALID: 400,
      IMAGE_PIXEL_LIMIT_EXCEEDED: 413,
    };

    const status = errorMap[error.message] ?? 500;

    return res.status(status).json({
      success: false,
      error: error.message ?? "IMAGE_PROCESSING_FAILED",
      message: "The uploaded image could not be processed.",
    });
  }
}
