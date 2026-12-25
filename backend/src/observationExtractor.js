
import sharp from "sharp";

const DEFAULTS = {
  darkPixelThreshold: 160,
  minimumBandHeight: 2,
  maximumBandHeight: 40,
  minimumBandWidth: 8,
  minimumDarkPixels: 12,
  maximumBandWidthRatio: 0.95,
};

export async function extractCandidateObservations(
  imageBuffer,
  options = {}
) {
  if (!Buffer.isBuffer(imageBuffer) || imageBuffer.length === 0) {
    throw new Error("IMAGE_EMPTY");
  }

  const config = { ...DEFAULTS, ...options };

  const { data, info } = await sharp(imageBuffer)
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const { width, height } = info;
  const pixelCount = width * height;

  // Track which pixels have already been visited.
  const visited = new Uint8Array(pixelCount);

  // A typed queue keeps flood-fill memory usage predictable.
  const queue = new Uint32Array(pixelCount);

  const regions = [];

  for (let start = 0; start < pixelCount; start++) {
    if (visited[start] || data[start] >= config.darkPixelThreshold) {
      continue;
    }

    let head = 0;
    let tail = 0;

    queue[tail++] = start;
    visited[start] = 1;

    let minX = width;
    let maxX = -1;
    let minY = height;
    let maxY = -1;

    let darkPixels = 0;
    let intensitySum = 0;

    while (head < tail) {
      const index = queue[head++];
      const x = index % width;
      const y = Math.floor(index / width);
      const intensity = data[index];

      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);

      darkPixels++;
      intensitySum += intensity;

      // Explore the 8 neighboring pixels.
      for (let dy = -1; dy <= 1; dy++) {
        const ny = y + dy;

        if (ny < 0 || ny >= height) {
          continue;
        }

        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) {
            continue;
          }

          const nx = x + dx;

          if (nx < 0 || nx >= width) {
            continue;
          }

          const neighbor = ny * width + nx;

          if (
            !visited[neighbor] &&
            data[neighbor] < config.darkPixelThreshold
          ) {
            visited[neighbor] = 1;
            queue[tail++] = neighbor;
          }
        }
      }
    }

    const regionWidth = maxX - minX + 1;
    const regionHeight = maxY - minY + 1;
    const boundingArea = regionWidth * regionHeight;

    const coverage = boundingArea > 0
      ? darkPixels / boundingArea
      : 0;

    const meanIntensity = darkPixels > 0
      ? intensitySum / darkPixels
      : 255;

    const darkness = Math.max(
      0,
      Math.min(1, 1 - meanIntensity / 255)
    );

    if (
      regionHeight < config.minimumBandHeight ||
      regionHeight > config.maximumBandHeight ||
      regionWidth < config.minimumBandWidth ||
      regionWidth > width * config.maximumBandWidthRatio ||
      darkPixels < config.minimumDarkPixels
    ) {
      continue;
    }

    regions.push({
      minX,
      minY,
      regionWidth,
      regionHeight,
      darkPixels,
      coverage,
      darkness,
    });
  }

  // Stable visual order: top to bottom, then left to right.
  regions.sort((a, b) => {
    if (a.minY !== b.minY) {
      return a.minY - b.minY;
    }

    return a.minX - b.minX;
  });

  return {
    extractor: "labproof-connected-dark-regions-v2",
    image: {
      width,
      height,
      format: info.format,
    },
    observationCount: regions.length,
    observations: regions.map((region, index) => ({
      id: `observation-${index + 1}`,
      type: "candidate_band_region",
      confirmed: false,
      confirmationRequired: true,
      extractionMethod: "connected_component_thresholding",
      confidence: null,
      confidenceStatus: "NOT_CALIBRATED",
      estimatedDarkness: Number(region.darkness.toFixed(4)),
      darkPixelCount: region.darkPixels,
      regionCoverage: Number(region.coverage.toFixed(4)),
      boundingBox: {
        x: region.minX,
        y: region.minY,
        width: region.regionWidth,
        height: region.regionHeight,
      },
      sourceRegion: {
        imageWidth: width,
        imageHeight: height,
        coordinateSystem: "pixel_origin_top_left",
      },
      warnings: [
        "Detected dark image region; not automatically established as a protein band.",
        "Lane assignment and biological interpretation have not been performed.",
        "Extraction confidence has not been calibrated.",
      ],
    })),
  };
}
