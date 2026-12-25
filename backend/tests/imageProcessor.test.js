
import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";

import { processWesternBlotImage } from "../src/imageProcessor.js";

async function makeValidImage() {
  return sharp({
    create: {
      width: 160,
      height: 120,
      channels: 3,
      background: { r: 255, g: 255, b: 255 },
    },
  })
    .png()
    .toBuffer();
}

test("processes a valid image and returns metadata", async () => {
  const buffer = await makeValidImage();

  const result = await processWesternBlotImage(buffer);

  assert.equal(result.original.width, 160);
  assert.equal(result.original.height, 120);
  assert.equal(result.original.format, "png");
  assert.equal(result.normalized.format, "png");
  assert.ok(result.original.sha256.length === 64);
});

test("normalizes image into PNG", async () => {
  const buffer = await makeValidImage();

  const result = await processWesternBlotImage(buffer);

  const metadata = await sharp(result.normalized.buffer).metadata();

  assert.equal(metadata.format, "png");
  assert.equal(metadata.width, 160);
  assert.equal(metadata.height, 120);
});

test("rejects an empty buffer", async () => {
  await assert.rejects(
    () => processWesternBlotImage(Buffer.alloc(0)),
    { message: "IMAGE_EMPTY" }
  );
});

test("rejects oversized image files", async () => {
  const buffer = Buffer.alloc(15 * 1024 * 1024 + 1);

  await assert.rejects(
    () => processWesternBlotImage(buffer),
    { message: "IMAGE_TOO_LARGE" }
  );
});

test("rejects malformed image data", async () => {
  const buffer = Buffer.from("not a real image");

  await assert.rejects(
    () => processWesternBlotImage(buffer),
    { message: "IMAGE_DECODE_FAILED" }
  );
});

test("rejects unsupported decoded image formats", async () => {
  const buffer = await sharp({
    create: {
      width: 120,
      height: 120,
      channels: 3,
      background: { r: 20, g: 20, b: 20 },
    },
  })
    .gif()
    .toBuffer();

  await assert.rejects(
    () => processWesternBlotImage(buffer),
    { message: "IMAGE_FORMAT_UNSUPPORTED" }
  );
});
