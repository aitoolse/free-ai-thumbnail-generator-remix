import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { handleGenerateThumbnailRequest } from "./lib/cloudflareThumbnail.js";
import { handleMcpHttp, handleRestGenerateHttp } from "./lib/mcp-core.js";

async function startServer() {
  const app = express();
  const PORT = 3000;

  // MCP JSON-RPC 2.0 & REST v1 routes (raw body cap & error handling shared with Vercel)
  app.all("/api/mcp", async (req, res) => {
    try {
      await handleMcpHttp(req, res, process.env);
    } catch {
      if (!res.headersSent) {
        res.status(500).json({
          jsonrpc: "2.0",
          id: null,
          error: { code: -32603, message: "Internal error" },
        });
      }
    }
  });

  app.all("/api/v1/generate", async (req, res) => {
    try {
      await handleRestGenerateHttp(req, res, process.env);
    } catch {
      if (!res.headersSent) {
        res.status(500).json({
          ok: false,
          error: {
            code: "INTERNAL_ERROR",
            message: "Image generation is busy right now. Please try again in a moment.",
          },
        });
      }
    }
  });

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
