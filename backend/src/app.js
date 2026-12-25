import express from "express";
import cors from "cors";

import imageRoutes from "./imageRoutes.js";
import experimentRoutes from "./experimentRoutes.js";

const app = express();

<<<<<<< HEAD
const allowedOrigins = [
  "http://localhost:5176",
  "http://localhost:5175",
  "http://localhost:5173"
];

app.use(cors({
  origin: allowedOrigins,
  credentials: true
}));
=======
app.use(
  cors({
    origin: "http://localhost:5175",
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);
>>>>>>> e3cb03d6e4b238e8cc56fa071a0a041a7c15eacf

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