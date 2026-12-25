
import multer from "multer";
import { processWesternBlotImage } from "./imageProcessor.js";
import { extractCandidateObservations } from "./observationExtractor.js";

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

    const result = await processWesternBlotImage(req.file.buffer);

    const extraction = await extractCandidateObservations(
      result.normalized.buffer
    );

    return res.status(200).json({
      success: true,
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
        observationCount: extraction.observationCount,
        image: extraction.image,
        observations: extraction.observations,
        status: "CANDIDATES_REQUIRE_REVIEW",
      },
    });
  } catch (error) {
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
