
import express from "express";
import {
  westernBlotUpload,
  handleWesternBlotUpload,
} from "./imageUpload.js";

const router = express.Router();

router.post(
  "/western-blot",
  westernBlotUpload,
  handleWesternBlotUpload
);

export default router;
