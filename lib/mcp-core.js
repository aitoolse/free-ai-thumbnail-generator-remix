import {
  ASPECT_RATIOS,
  EXPRESSIONS,
  FONT_IDS,
  INPUT_LIMITS,
  LIVE_BASE_URL,
  NICHE_PRESET_NAMES,
  TEXT_STYLE_IDS,
  buildThumbnailSpec,
  generateThumbnailAsset,
  validateThumbnailInput,
} from './thumbnail-core.js';

export const MCP_PROTOCOL_VERSION = '2025-03-26';
export const MAX_BODY_BYTES = 2 * 1024 * 1024; // 2MB
export const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
export const GEN_RATE_LIMIT_MAX = 5; // 5 / 10min / IP (shared MCP + REST)
export const SPEC_RATE_LIMIT_MAX = 30; // 30 / 10min / IP

export const SERVER_INFO = {
  name: 'ai-thumbnail-generator',
  version: '1.0.0',
  title: 'Free AI Thumbnail Generator',
  description:
    'Generate deterministic thumbnail specs and real text-free AI thumbnail backgrounds. Exact overlay text (including Bangla) is NOT baked into the returned image and renders in the UI canvas via deepLinkUrl.',
  endpoint: `${LIVE_BASE_URL}/api/mcp`,
  restEndpoint: `${LIVE_BASE_URL}/api/v1/generate`,
};

const SHARED_INPUT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['videoTitle'],
  properties: {
    videoTitle: {
      type: 'string',
      minLength: 1,
      maxLength: INPUT_LIMITS.videoTitle,
      description: 'Video title describing the topic for the AI background scene (max 500 chars).',
    },
    overlayText: {
      type: 'string',
      maxLength: INPUT_LIMITS.overlayText,
      description:
        'Optional short overlay text (max 100 chars, exact Unicode/Bangla preserved). NOT baked into the AI image; rendered client-side in the UI canvas.',
    },
    aspectRatio: {
      type: 'string',
      enum: ASPECT_RATIOS,
      default: '16:9',
      description: 'Canvas aspect ratio matching UI options (default YouTube 16:9 -> 1280x720).',
    },
    nichePreset: {
      type: 'string',
      enum: NICHE_PRESET_NAMES,
      description: 'Optional one-click niche preset matching UI presets.',
    },
    aiPerson: {
      type: 'boolean',
      default: true,
      description: 'Include a generic expressive creator in the AI background on the right third.',
    },
    expression: {
      type: 'string',
      enum: EXPRESSIONS,
      description: 'AI creator expression preset (Shocked, Pointing, or Excited).',
    },
    textStyle: {
      type: 'string',
      enum: TEXT_STYLE_IDS,
      description: 'Optional UI text style preset for the canvas overlay spec.',
    },
    font: {
      type: 'string',
      enum: FONT_IDS,
      default: 'hind-siliguri',
      description: 'Optional UI overlay font ID (defaults to Hind Siliguri for Bangla + Bold).',
    },
    badgeText: {
      type: 'string',
      maxLength: INPUT_LIMITS.badgeText,
      description: 'Optional short overlay pill badge text (max 40 chars).',
    },
  },
};

export const MCP_TOOLS = [
  {
    name: 'generate_thumbnail_spec',
    description:
      'Deterministic, no image generation. Returns a text-free AI background prompt, overlay styling spec, exact dimensions (1280x720 for 16:9), and a deepLinkUrl opening the UI with inputs prefilled.',
    inputSchema: SHARED_INPUT_SCHEMA,
  },
  {
    name: 'generate_thumbnail',
    description:
      'Generates a real text-free AI thumbnail background image plus spec and deepLinkUrl. Exact overlay text (e.g. Bangla) is NOT baked into the returned image; open deepLinkUrl in the UI canvas to apply and download.',
    inputSchema: SHARED_INPUT_SCHEMA,
  },
];

// Shared in-memory sliding-window rate limit buckets (generation shared across MCP + REST)
const generationBuckets = new Map();
const specBuckets = new Map();

function pruneBuckets(map, now) {
  if (map.size < 200) return;
  for (const [key, timestamps] of map.entries()) {
    const active = timestamps.filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
    if (active.length === 0) {
      map.delete(key);
    } else {
      map.set(key, active);
    }
  }
}

export function getClientIp(req) {
  const xff = req?.headers?.['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0].trim().slice(0, 100);
  }
  const realIp = req?.headers?.['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) {
    return realIp.trim().slice(0, 100);
  }
  const addr = req?.socket?.remoteAddress || req?.connection?.remoteAddress;
  return typeof addr === 'string' && addr.trim() ? addr.trim().slice(0, 100) : 'unknown';
}

export function checkRateLimit(kind, ip) {
  const map = kind === 'generation' ? generationBuckets : specBuckets;
  const max = kind === 'generation' ? GEN_RATE_LIMIT_MAX : SPEC_RATE_LIMIT_MAX;
  const now = Date.now();
  pruneBuckets(map, now);

  const existing = map.get(ip) || [];
  const active = existing.filter((t) => now - t < RATE_LIMIT_WINDOW_MS);

  if (active.length >= max) {
    const oldest = active[0];
    const retryAfterSec = Math.max(1, Math.ceil((RATE_LIMIT_WINDOW_MS - (now - oldest)) / 1000));
    map.set(ip, active);
    return { allowed: false, retryAfterSec };
  }

  active.push(now);
  map.set(ip, active);
  return { allowed: true, retryAfterSec: 0 };
}

export function applyCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept, MCP-Protocol-Version');
  res.setHeader('Access-Control-Expose-Headers', 'Retry-After');
}

function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function sendEmpty(res, status) {
  res.statusCode = status;
  res.end();
}

function readRawBodyStream(req, maxBytes) {
  return new Promise((resolve) => {
    const chunks = [];
    let totalBytes = 0;
    let settled = false;

    const finish = (result) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };

    req.on('data', (chunk) => {
      if (settled) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      totalBytes += buf.byteLength;
      if (totalBytes > maxBytes) {
        req.pause?.();
        finish({ tooLarge: true });
        return;
      }
      chunks.push(buf);
    });

    req.on('end', () => {
      finish({ tooLarge: false, text: Buffer.concat(chunks).toString('utf8') });
    });

    req.on('error', () => {
      finish({ readError: true });
    });
  });
}

export async function readJsonBody(req, maxBytes = MAX_BODY_BYTES) {
  const clHeader = req?.headers?.['content-length'];
  if (typeof clHeader === 'string' && clHeader.trim()) {
    const cl = Number(clHeader);
    if (Number.isFinite(cl) && cl > maxBytes) {
      return { ok: false, status: 413, code: 'PAYLOAD_TOO_LARGE', message: 'Request body exceeds 2MB limit.' };
    }
  }

  let rawText;
  if (req?.body !== undefined && req.body !== null) {
    if (Buffer.isBuffer(req.body)) {
      if (req.body.byteLength > maxBytes) {
        return { ok: false, status: 413, code: 'PAYLOAD_TOO_LARGE', message: 'Request body exceeds 2MB limit.' };
      }
      rawText = req.body.toString('utf8');
    } else if (typeof req.body === 'string') {
      if (Buffer.byteLength(req.body, 'utf8') > maxBytes) {
        return { ok: false, status: 413, code: 'PAYLOAD_TOO_LARGE', message: 'Request body exceeds 2MB limit.' };
      }
      rawText = req.body;
    } else if (typeof req.body === 'object') {
      const serialized = JSON.stringify(req.body);
      if (Buffer.byteLength(serialized, 'utf8') > maxBytes) {
        return { ok: false, status: 413, code: 'PAYLOAD_TOO_LARGE', message: 'Request body exceeds 2MB limit.' };
      }
      return { ok: true, data: req.body };
    } else {
      return { ok: false, status: 400, code: 'INVALID_JSON', message: 'Invalid JSON request body.' };
    }
  } else {
    const streamResult = await readRawBodyStream(req, maxBytes);
    if (streamResult.tooLarge) {
      return { ok: false, status: 413, code: 'PAYLOAD_TOO_LARGE', message: 'Request body exceeds 2MB limit.' };
    }
    if (streamResult.readError) {
      return { ok: false, status: 400, code: 'INVALID_JSON', message: 'Could not read request body.' };
    }
    rawText = streamResult.text;
  }

  if (!rawText || !rawText.trim()) {
    return { ok: false, status: 400, code: 'INVALID_JSON', message: 'Empty request body.' };
  }

  try {
    return { ok: true, data: JSON.parse(rawText) };
  } catch {
    return { ok: false, status: 400, code: 'INVALID_JSON', message: 'Invalid JSON request body.' };
  }
}

function rpcSuccess(id, result) {
  return { jsonrpc: '2.0', id: id ?? null, result };
}

function rpcError(id, code, message, data) {
  const err = { code, message };
  if (data !== undefined) err.data = data;
  return { jsonrpc: '2.0', id: id ?? null, error: err };
}

/**
 * Stateless JSON-RPC 2.0 handler for POST /api/mcp (also serves OPTIONS 204 and GET 405 JSON info).
 */
export async function handleMcpHttp(req, res, env = process.env) {
  applyCorsHeaders(res);

  const method = (req.method || '').toUpperCase();
  if (method === 'OPTIONS') {
    return sendEmpty(res, 204);
  }

  if (method === 'GET') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return sendJson(res, 405, {
      error: 'Method Not Allowed',
      message: 'This MCP endpoint accepts stateless JSON-RPC 2.0 requests via POST.',
      server: SERVER_INFO,
      methods: ['server/discover', 'initialize', 'ping', 'tools/list', 'tools/call'],
      tools: MCP_TOOLS.map((t) => t.name),
      discovery: {
        mcp: `${LIVE_BASE_URL}/mcp.json`,
        openapi: `${LIVE_BASE_URL}/openapi.json`,
        llms: `${LIVE_BASE_URL}/llms.txt`,
      },
    });
  }

  if (method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return sendJson(res, 405, {
      error: 'Method Not Allowed',
      message: 'Use POST with a JSON-RPC 2.0 body.',
    });
  }

  const parsedBody = await readJsonBody(req, MAX_BODY_BYTES);
  if (!parsedBody.ok) {
    if (parsedBody.status === 413) {
      return sendJson(res, 413, rpcError(null, -32600, parsedBody.message));
    }
    return sendJson(res, 400, rpcError(null, -32700, 'Parse error'));
  }

  const msg = parsedBody.data;
  if (!msg || typeof msg !== 'object' || Array.isArray(msg)) {
    return sendJson(res, 400, rpcError(null, -32600, 'Invalid Request'));
  }

  const id = msg.id !== undefined ? msg.id : null;
  if (msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
    return sendJson(res, 400, rpcError(id, -32600, 'Invalid Request'));
  }

  // Handle notifications (specifically notifications/initialized -> 202 empty)
  if (msg.method === 'notifications/initialized') {
    return sendEmpty(res, 202);
  }
  if (msg.method.startsWith('notifications/') && msg.id === undefined) {
    return sendEmpty(res, 202);
  }

  switch (msg.method) {
    case 'server/discover':
      return sendJson(
        res,
        200,
        rpcSuccess(id, {
          protocolVersion: MCP_PROTOCOL_VERSION,
          serverInfo: SERVER_INFO,
          capabilities: { tools: {} },
          tools: MCP_TOOLS,
        })
      );

    case 'initialize':
      return sendJson(
        res,
        200,
        rpcSuccess(id, {
          protocolVersion: MCP_PROTOCOL_VERSION,
          capabilities: { tools: {} },
          serverInfo: {
            name: SERVER_INFO.name,
            version: SERVER_INFO.version,
          },
        })
      );

    case 'ping':
      return sendJson(res, 200, rpcSuccess(id, {}));

    case 'tools/list':
      return sendJson(res, 200, rpcSuccess(id, { tools: MCP_TOOLS }));

    case 'tools/call': {
      const params = msg.params;
      if (!params || typeof params !== 'object' || Array.isArray(params)) {
        return sendJson(res, 200, rpcError(id, -32602, 'Invalid params: expected object with name and arguments.'));
      }

      const toolName = params.name;
      if (toolName !== 'generate_thumbnail_spec' && toolName !== 'generate_thumbnail') {
        return sendJson(
          res,
          200,
          rpcError(id, -32602, `Invalid params: unknown tool "${String(toolName)}".`)
        );
      }

      const validation = validateThumbnailInput(params.arguments ?? {});
      if (!validation.valid) {
        return sendJson(res, 200, rpcError(id, -32602, `Invalid params: ${validation.message}`));
      }

      const ip = getClientIp(req);

      if (toolName === 'generate_thumbnail_spec') {
        const limit = checkRateLimit('spec', ip);
        if (!limit.allowed) {
          res.setHeader('Retry-After', String(limit.retryAfterSec));
          return sendJson(
            res,
            429,
            rpcError(
              id,
              -32000,
              `Rate limit exceeded for spec requests (${SPEC_RATE_LIMIT_MAX} per 10 minutes). Retry in ${limit.retryAfterSec}s.`
            )
          );
        }

        const spec = buildThumbnailSpec(validation.input, 'generate_thumbnail_spec');
        const textLines = [
          `Thumbnail spec ready (${spec.width}x${spec.height}, ${spec.aspectRatio}).`,
          spec.note,
          `Overlay text (NOT baked in): ${spec.overlayText || '(none)'}`,
          `Open in UI canvas: ${spec.deepLinkUrl}`,
        ];
        return sendJson(
          res,
          200,
          rpcSuccess(id, {
            content: [{ type: 'text', text: textLines.join('\n') }],
            structuredContent: spec,
          })
        );
      }

      // generate_thumbnail (shares rate limit bucket with REST /api/v1/generate)
      const limit = checkRateLimit('generation', ip);
      if (!limit.allowed) {
        res.setHeader('Retry-After', String(limit.retryAfterSec));
        return sendJson(
          res,
          429,
          rpcError(
            id,
            -32000,
            `Rate limit exceeded for image generation (${GEN_RATE_LIMIT_MAX} per 10 minutes). Retry in ${limit.retryAfterSec}s.`
          )
        );
      }

      const spec = buildThumbnailSpec(validation.input, 'generate_thumbnail');
      spec.note =
        'Background image returned without text. Overlay text is NOT baked into the returned image; open deepLinkUrl to apply and download on the UI canvas.';

      let asset;
      try {
        asset = await generateThumbnailAsset(validation.input, env);
      } catch {
        asset = {
          ok: false,
          status: 503,
          code: 'UPSTREAM_UNAVAILABLE',
          message: 'Image generation is busy right now. Please try again in a moment.',
        };
      }

      if (!asset.ok) {
        const failureText = [
          `Thumbnail generation failed (HTTP ${asset.status} ${asset.code}): ${asset.message}`,
          'No image was returned. Overlay text is NOT baked into any image.',
          `Open prefilled UI canvas: ${spec.deepLinkUrl}`,
        ].join('\n');
        return sendJson(
          res,
          200,
          rpcSuccess(id, {
            isError: true,
            content: [{ type: 'text', text: failureText }],
            structuredContent: {
              ok: false,
              tool: 'generate_thumbnail',
              error: { code: asset.code, message: asset.message, status: asset.status },
              spec,
              overlayBakedIn: false,
              deepLinkUrl: spec.deepLinkUrl,
            },
          })
        );
      }

      const successText = [
        `Generated text-free AI background image (${asset.mimeType}, target canvas ${spec.width}x${spec.height} ${spec.aspectRatio}).`,
        'Important: overlay text is NOT baked into the returned image.',
        spec.overlayText
          ? `Exact overlay text to apply in UI: ${spec.overlayText}`
          : 'No overlay text requested.',
        `Open UI with inputs prefilled to apply/download at ${spec.width}x${spec.height}: ${spec.deepLinkUrl}`,
      ].join('\n');

      return sendJson(
        res,
        200,
        rpcSuccess(id, {
          content: [
            { type: 'text', text: successText },
            { type: 'image', data: asset.base64, mimeType: asset.mimeType },
          ],
          structuredContent: {
            ok: true,
            tool: 'generate_thumbnail',
            spec,
            mimeType: asset.mimeType,
            imageDataUrl: asset.imageDataUrl,
            width: spec.width,
            height: spec.height,
            overlayBakedIn: false,
            deepLinkUrl: spec.deepLinkUrl,
          },
        })
      );
    }

    default:
      return sendJson(res, 200, rpcError(id, -32601, `Method not found: ${msg.method}`));
  }
}

/**
 * REST handler for POST /api/v1/generate (shares generation core & rate limit bucket with MCP).
 */
export async function handleRestGenerateHttp(req, res, env = process.env) {
  applyCorsHeaders(res);

  const method = (req.method || '').toUpperCase();
  if (method === 'OPTIONS') {
    return sendEmpty(res, 204);
  }

  if (method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return sendJson(res, 405, {
      ok: false,
      error: { code: 'METHOD_NOT_ALLOWED', message: 'Use POST with a JSON body.' },
    });
  }

  const parsedBody = await readJsonBody(req, MAX_BODY_BYTES);
  if (!parsedBody.ok) {
    return sendJson(res, parsedBody.status, {
      ok: false,
      error: { code: parsedBody.code, message: parsedBody.message },
    });
  }

  const validation = validateThumbnailInput(parsedBody.data);
  if (!validation.valid) {
    return sendJson(res, 400, {
      ok: false,
      error: { code: 'INVALID_INPUT', message: validation.message },
    });
  }

  const ip = getClientIp(req);
  const limit = checkRateLimit('generation', ip);
  if (!limit.allowed) {
    res.setHeader('Retry-After', String(limit.retryAfterSec));
    return sendJson(res, 429, {
      ok: false,
      error: {
        code: 'RATE_LIMITED',
        message: `Rate limit exceeded (${GEN_RATE_LIMIT_MAX} requests per 10 minutes). Retry in ${limit.retryAfterSec}s.`,
      },
    });
  }

  const spec = buildThumbnailSpec(validation.input, 'generate_thumbnail');
  spec.note =
    'Background image returned without text. Overlay text is NOT baked into the returned image; open deepLinkUrl to apply and download on the UI canvas.';

  let asset;
  try {
    asset = await generateThumbnailAsset(validation.input, env);
  } catch {
    asset = {
      ok: false,
      status: 503,
      code: 'UPSTREAM_UNAVAILABLE',
      message: 'Image generation is busy right now. Please try again in a moment.',
    };
  }

  if (!asset.ok) {
    return sendJson(res, asset.status, {
      ok: false,
      error: { code: asset.code, message: asset.message },
      spec,
      deepLinkUrl: spec.deepLinkUrl,
    });
  }

  return sendJson(res, 200, {
    ok: true,
    mimeType: asset.mimeType,
    imageDataUrl: asset.imageDataUrl,
    spec,
    overlayBakedIn: false,
    deepLinkUrl: spec.deepLinkUrl,
  });
}
