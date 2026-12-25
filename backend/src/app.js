
import express from "express";
import cors from "cors";

import imageRoutes from "./imageRoutes.js";
import experimentRoutes from "./experimentRoutes.js";
import aiProtocolRoutes from "./aiProtocolRoutes.js";

const app = express();

const allowedOrigins = (process.env.CORS_ORIGINS ||
  "http://localhost:5173,http://localhost:5175,http://localhost:5176,https://labproof-ten.vercel.app")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      // Allow server-to-server requests and local tools without Origin.
      if (!origin) {
        return callback(null, true);
      }

      // Allow explicitly configured origins.
      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      // Allow LabProof Vercel preview deployments.
      const isVercelPreview =
        /^https:\/\/labproof-[a-z0-9-]+-ponnaganti24bcs10350-svgs-projects\.vercel\.app$/.test(
          origin
        );

      if (isVercelPreview) {
        return callback(null, true);
      }

      console.error("CORS origin not allowed:", origin);

      return callback(
        new Error(`CORS origin not allowed: ${origin}`),
        false
      );
    },

    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  })
);

app.use(express.json({ limit: "2mb" }));

app.use("/api/experiments", experimentRoutes);
app.use("/api/ai", aiProtocolRoutes);
app.use("/api/images", imageRoutes);

app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    application: "LabProof",
    service: "verification-api",
  });
});

export default app;
