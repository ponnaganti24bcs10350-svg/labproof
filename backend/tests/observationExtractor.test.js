
import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";

import {
  extractCandidateObservations,
} from "../src/observationExtractor.js";

async function makeBlotImage(withBand = true) {
  const width = 200;
  const height = 120;

  const pixels = Buffer.alloc(width * height, 255);

  if (withBand) {
    for (let y = 50; y < 58; y++) {
      for (let x = 40; x < 160; x++) {
        pixels[y * width + x] = 30;
      }
    }
  }

  return sharp(pixels, {
    raw: {
      width,
      height,
      channels: 1,
    },
  })
    .png()
    .toBuffer();
}

test("extracts a candidate band from a synthetic blot image", async () => {
  const image = await makeBlotImage();

  const result = await extractCandidateObservations(image);

  assert.equal(result.image.width, 200);
  assert.equal(result.image.height, 120);
  assert.ok(result.observationCount >= 1);
});

test("returns band coordinates in image pixel space", async () => {
  const image = await makeBlotImage();

  const result = await extractCandidateObservations(image);

  const band = result.observations[0];

  assert.ok(band.boundingBox.x >= 0);
  assert.ok(band.boundingBox.y >= 0);
  assert.ok(band.boundingBox.width > 0);
  assert.ok(band.boundingBox.height > 0);
});

test("candidate observations remain unconfirmed", async () => {
  const image = await makeBlotImage();

  const result = await extractCandidateObservations(image);

  for (const observation of result.observations) {
    assert.equal(observation.confirmed, false);
    assert.equal(observation.confirmationRequired, true);
  }
});

test("confidence is explicitly marked uncalibrated", async () => {
  const image = await makeBlotImage();

  const result = await extractCandidateObservations(image);

  for (const observation of result.observations) {
    assert.equal(observation.confidence, null);
    assert.equal(observation.confidenceStatus, "NOT_CALIBRATED");
  }
});

test("blank image returns no candidate bands", async () => {
  const image = await makeBlotImage(false);

  const result = await extractCandidateObservations(image);

  assert.equal(result.observationCount, 0);
  assert.deepEqual(result.observations, []);
});


test("rejects empty image input", async () => {
  await assert.rejects(
    () => extractCandidateObservations(Buffer.alloc(0)),
    { message: "IMAGE_EMPTY" }
  );
});
