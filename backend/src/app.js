import express from "express";
import cors from "cors";

import imageRoutes from "./imageRoutes.js";
import experimentRoutes from "./experimentRoutes.js";

const app = express();

app.use(
  cors({
    origin: "http://localhost:5175",
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.use(express.json({ limit: "2mb" }));

app.use("/api/experiments", experimentRoutes);
app.use("/api/images", imageRoutes);

app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    application: "LabProof",
    service: "verification-api",
  });
});

export default app;