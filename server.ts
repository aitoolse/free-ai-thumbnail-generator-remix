import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { handleGenerateThumbnailRequest } from "./lib/cloudflareThumbnail.js";

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: "2mb" }));

  // Health check route
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  // Cloudflare Workers AI Image Generation Route (Round-Robin + Failover)
  app.post("/api/generate-image", async (req, res) => {
    try {
      const result = await handleGenerateThumbnailRequest(req.body, process.env);
      return res.status(result.status).json(result.payload);
    } catch {
      return res.status(500).json({
        error: "Image generation is busy right now. Please try again in a moment.",
      });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
