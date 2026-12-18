const CLOUDFLARE_MODEL = '@cf/black-forest-labs/flux-1-schnell';
const REQUEST_TIMEOUT_MS = 60000;

let roundRobinCounter = 0;

/**
 * Parse Cloudflare account pairs from environment variables.
 * Priority: CLOUDFLARE_ACCOUNTS (multiple formats) -> CLOUDFLARE_ACCOUNT_ID + CLOUDFLARE_API_TOKEN.
 */
export function parseCloudflareAccounts(env = process.env) {
  const accounts = [];
  const seen = new Set();

  const addPair = (rawId, rawToken) => {
    const accountId = typeof rawId === 'string' ? rawId.trim() : '';
    const apiToken = typeof rawToken === 'string' ? rawToken.trim() : '';
    if (!accountId || !apiToken) return;
    const dedupKey = `${accountId}\0${apiToken}`;
    if (seen.has(dedupKey)) return;
    seen.add(dedupKey);
    accounts.push({ accountId, apiToken });
  };

  const rawMulti = typeof env.CLOUDFLARE_ACCOUNTS === 'string' ? env.CLOUDFLARE_ACCOUNTS.trim() : '';

  if (rawMulti) {
    let parsedJson = null;
    if (rawMulti.startsWith('[')) {
      try {
        const candidate = JSON.parse(rawMulti);
        if (Array.isArray(candidate)) {
          parsedJson = candidate;
        }
      } catch {
        // Fall through to delimited string parsing
      }
    }

    if (parsedJson) {
      for (const item of parsedJson) {
        if (Array.isArray(item) && item.length >= 2) {
          addPair(item[0], item[1]);
        } else if (item && typeof item === 'object') {
          const id = item.accountId ?? item.account_id ?? item.id;
          const token = item.apiToken ?? item.api_token ?? item.token;
          addPair(id, token);
        }
      }
    } else {
      const entries = rawMulti.split(/[,;\r\n]+/);
      for (const rawEntry of entries) {
        const entry = rawEntry.trim();
        if (!entry) continue;
        const sepMatch = entry.match(/[:|]/);
        if (!sepMatch || sepMatch.index === undefined) continue;
        const accountId = entry.slice(0, sepMatch.index);
        const apiToken = entry.slice(sepMatch.index + 1);
        addPair(accountId, apiToken);
      }
    }
  }

  if (accounts.length === 0) {
    addPair(env.CLOUDFLARE_ACCOUNT_ID, env.CLOUDFLARE_API_TOKEN);
  }

  return accounts;
}

const LIMITS = {
  videoTitle: 500,
  thumbnailText: 120,
  customInstruction: 500,
  aspectRatio: 20,
  expression: 100,
  strategy: 50,
  visualHook: 50,
  niche: 100,
};

export function validateGenerationInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { valid: false, status: 400, error: 'Invalid request payload.' };
  }

  const normalized = {
    videoTitle: '',
    thumbnailText: '',
    customInstruction: '',
    noText: false,
    aspectRatio: '16:9',
    expression: 'Intense Curiosity',
    strategy: 'curiosity',
    visualHook: 'none',
    niche: '',
    hasReferenceImages: false,
  };

  for (const [field, maxLen] of Object.entries(LIMITS)) {
    const val = body[field];
    if (val === undefined || val === null) continue;
    if (typeof val !== 'string') {
      return { valid: false, status: 400, error: `Invalid ${field} value.` };
    }
    const trimmed = val.trim();
    if (trimmed.length > maxLen) {
      return {
        valid: false,
        status: 400,
        error: `${field} must be ${maxLen} characters or fewer.`,
      };
    }
    normalized[field] = trimmed;
  }

  if (body.noText !== undefined && typeof body.noText !== 'boolean') {
    return { valid: false, status: 400, error: 'Invalid noText flag.' };
  }
  normalized.noText = Boolean(body.noText);

  normalized.hasReferenceImages = Boolean(
    body.hasReferenceImages || body.hasPersonPhoto || body.hasReferencePhoto
  );

  if (!normalized.aspectRatio) normalized.aspectRatio = '16:9';
  if (!normalized.strategy) normalized.strategy = 'curiosity';
  if (!normalized.visualHook) normalized.visualHook = 'none';

  if (!normalized.videoTitle && !normalized.thumbnailText && !normalized.customInstruction) {
    return {
      valid: false,
      status: 400,
      error: 'Please enter a video title, thumbnail text, or custom instruction to generate a thumbnail.',
    };
  }

  return { valid: true, input: normalized };
}

export function buildThumbnailPrompt(input) {
  const aspectDescriptions = {
    '16:9': 'wide 16:9 YouTube thumbnail composition, horizontal widescreen framing, main subject framed cleanly with safe margins',
    '9:16': 'vertical 9:16 Shorts and TikTok composition, tall portrait framing, subject framed cleanly with safe top and bottom margins',
    '1:1': 'square 1:1 social post composition, balanced centered framing with safe margins',
    '4:3': 'classic 4:3 horizontal composition, balanced framing with safe margins',
    '2:1': 'wide 2:1 panoramic banner composition, clean horizontal framing with safe margins',
    '3:2': 'editorial 3:2 photo composition, balanced natural framing with safe margins',
  };

  const strategyDescriptions = {
    curiosity: 'curiosity-driven visual storytelling with an intriguing focal reveal that invites viewers to click',
    fomo: 'urgent high-stakes framing that conveys a timely moment viewers do not want to miss',
    before_after: 'clear before-and-after visual contrast showing a dramatic transformation',
    comparison: 'clean side-by-side comparison contrasting two distinct subjects or outcomes',
  };

  const hookDescriptions = {
    none: 'clean direct framing with no added arrows, circles, or graphic overlays',
    arrow: 'one clean, distinct red or yellow pointer arrow directing attention toward the focal detail',
    circle: 'one clean, distinct red or yellow highlight circle emphasizing the key focal detail',
    glow: 'subtle soft rim light separating the main focal subject cleanly from the background',
  };

  const parts = [];

  parts.push(aspectDescriptions[input.aspectRatio] || aspectDescriptions['16:9']);

  if (input.videoTitle) {
    parts.push(`Subject and topic: ${input.videoTitle}`);
  }

  if (input.noText || !input.thumbnailText) {
    parts.push('no text, no words, no letters, no typography anywhere in the image');
  } else {
    parts.push(
      `Render the exact short headline "${input.thumbnailText}" exactly once, in one single place only, in large, bold, highly readable sans-serif lettering placed cleanly inside safe margins without covering the subject's face, with no duplicated or repeated words anywhere else in the image`
    );
  }

  if (input.expression) {
    parts.push(`Subject facial expression: ${input.expression}`);
  }

  const strategyText = strategyDescriptions[input.strategy] || strategyDescriptions.curiosity;
  parts.push(`Click strategy: ${strategyText}`);

  const hookText = hookDescriptions[input.visualHook] || hookDescriptions.none;
  parts.push(`Visual hook: ${hookText}`);

  if (input.niche) {
    parts.push(
      `Content niche: ${input.niche}, featuring authentic props and setting tailored for ${input.niche} viewers`
    );
  } else {
    parts.push('Content niche: general creator video, universally clear and relatable');
  }

  if (input.customInstruction) {
    parts.push(`Custom direction: ${input.customInstruction}`);
  }

  if (input.hasReferenceImages) {
    parts.push(
      'Reference style note: match a clean creator-thumbnail style with a well-lit studio portrait subject and cohesive reference-inspired composition'
    );
  }

  parts.push(
    'Natural balanced colours, realistic skin tones and lighting, clean uncluttered composition, one clear focal subject, professional YouTube thumbnail. Avoid excessive effects: no oversaturation, no neon glow, no lens flare, no heavy HDR, no exaggerated contrast, no watermark, no logo, no duplicated or repeated text, and no extra words beyond the single requested headline.'
  );

  return parts.join('. ');
}

function detectMimeFromBase64(base64) {
  if (base64.startsWith('iVBOR')) return 'image/png';
  if (base64.startsWith('/9j/')) return 'image/jpeg';
  if (base64.startsWith('UklGR')) return 'image/webp';
  return 'image/jpeg';
}

function detectMimeFromBytes(uint8, contentType = '') {
  if (uint8.length >= 4 && uint8[0] === 0x89 && uint8[1] === 0x50 && uint8[2] === 0x4e && uint8[3] === 0x47) {
    return 'image/png';
  }
  if (uint8.length >= 3 && uint8[0] === 0xff && uint8[1] === 0xd8 && uint8[2] === 0xff) {
    return 'image/jpeg';
  }
  if (contentType.includes('image/png')) return 'image/png';
  if (contentType.includes('image/webp')) return 'image/webp';
  return 'image/jpeg';
}

function normalizeImageDataUrl(rawImage) {
  const trimmed = rawImage.trim();
  if (trimmed.startsWith('data:image/')) {
    return trimmed;
  }
  const mime = detectMimeFromBase64(trimmed);
  return `data:${mime};base64,${trimmed}`;
}

async function callCloudflareAccount(account, prompt) {
  const url = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(account.accountId)}/ai/run/${CLOUDFLARE_MODEL}`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${account.apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        prompt,
        steps: 4,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      return { ok: false, reason: `HTTP ${response.status}` };
    }

    const contentType = (response.headers.get('content-type') || '').toLowerCase();

    if (contentType.includes('application/json') || contentType.includes('text/')) {
      const data = await response.json();
      if (!data || data.success === false || !data.result || typeof data.result.image !== 'string' || !data.result.image.trim()) {
        return { ok: false, reason: 'Invalid JSON image payload' };
      }
      return { ok: true, image: normalizeImageDataUrl(data.result.image) };
    }

    const arrayBuffer = await response.arrayBuffer();
    if (!arrayBuffer || arrayBuffer.byteLength < 100) {
      return { ok: false, reason: 'Empty binary payload' };
    }

    const bytes = new Uint8Array(arrayBuffer);
    // In case JSON was returned without application/json header
    if (bytes[0] === 0x7b) {
      try {
        const text = Buffer.from(arrayBuffer).toString('utf8');
        const data = JSON.parse(text);
        if (data && data.success !== false && data.result && typeof data.result.image === 'string' && data.result.image.trim()) {
          return { ok: true, image: normalizeImageDataUrl(data.result.image) };
        }
        return { ok: false, reason: 'Provider returned failure JSON' };
      } catch {
        // Not valid JSON, continue as binary image
      }
    }

    const mime = detectMimeFromBytes(bytes, contentType);
    const base64 = Buffer.from(arrayBuffer).toString('base64');
    return { ok: true, image: `data:${mime};base64,${base64}` };
  } catch {
    return { ok: false, reason: 'Network or timeout error' };
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function handleGenerateThumbnailRequest(body, env = process.env) {
  const validation = validateGenerationInput(body);
  if (!validation.valid) {
    return { status: validation.status, payload: { error: validation.error } };
  }

  const accounts = parseCloudflareAccounts(env);
  if (accounts.length === 0) {
    return {
      status: 500,
      payload: {
        error: 'Image generation service is not configured on the server. Please configure your Cloudflare credentials in the server environment.',
      },
    };
  }

  const prompt = buildThumbnailPrompt(validation.input);

  const startIndex = roundRobinCounter % accounts.length;
  roundRobinCounter += 1;

  for (let i = 0; i < accounts.length; i++) {
    const account = accounts[(startIndex + i) % accounts.length];
    const result = await callCloudflareAccount(account, prompt);
    if (result.ok && result.image) {
      return {
        status: 200,
        payload: { image: result.image },
      };
    }
  }

  return {
    status: 503,
    payload: {
      error: 'Image generation is busy right now. Please try again in a moment.',
    },
  };
}
