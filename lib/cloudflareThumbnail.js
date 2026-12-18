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
  referenceStyleHint: 240,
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
    referenceStyleHint: '',
    hasSubjectImage: false,
    hasReferenceImage: false,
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

  normalized.hasSubjectImage = Boolean(body.hasSubjectImage || body.hasPersonPhoto);
  normalized.hasReferenceImage = Boolean(
    body.hasReferenceImage || body.hasReferencePhoto || body.hasReferenceImages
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

const TEXT_TERMS_PATTERN =
  /\b(text|texts|word|words|letter|letters|alphabet|number|numbers|digit|digits|numeral|numerals|title|headline|subtitle|caption|captions|label|labels|logo|logos|watermark|watermarks|sign|signs|signage|banner|banners|typography|font|fonts|write|written|writing|spell|spelled|spelling|quote|quotes)\b/gi;

function sanitizeSceneText(raw) {
  if (!raw || typeof raw !== 'string') return '';
  return raw
    .replace(/https?:\/\/\S+|www\.\S+/gi, ' ')
    .replace(/["'“”‘’`][^"'“”‘’`]{1,120}["'“”‘’`]/g, ' ')
    .replace(/\b[A-Z]{2,}[A-Z0-9_-]*\b/g, ' ')
    .replace(/[$৳€£¥₹]?\d[\d.,/%+-]*[a-zA-Z]?/g, ' ')
    .replace(TEXT_TERMS_PATTERN, ' ')
    .replace(/[^\p{L}\p{N}\s,.;:()-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\b(with|and|or|of|for)\s+(?=(with|and|or|of|for)\b)/gi, '')
    .replace(/\b(with|and|or|of|for)\s*$/gi, '')
    .replace(/\s+/g, ' ')
    .replace(/^[\s,.;:()-]+|[\s,.;:()-]+$/g, '')
    .trim();
}

const TOPIC_PROFILES = [
  {
    id: 'finance',
    keywords: [
      'stock',
      'stocks',
      'share',
      'shares',
      'ipo',
      'invest',
      'investing',
      'investment',
      'finance',
      'financial',
      'market',
      'trading',
      'trader',
      'crypto',
      'bitcoin',
      'money',
      'wealth',
      'bank',
      'banking',
      'profit',
      'dividend',
      'mutual fund',
      'forex',
      'economy',
      'portfolio',
      'শেয়ার',
      'বিনিয়োগ',
      'টাকা',
      'বাজার',
      'অর্থ',
      'লাভ',
      'ব্যাংক',
      'আইপিও',
      'ট্রেডিং',
    ],
    props:
      '2 to 3 large instantly recognizable finance props with depth: a glowing rising candlestick stock chart with smooth bars and zero numbers or labels, realistic stacked gold coins, a sleek upward rising arrow curve, and ascending translucent geometric building blocks with zero letters',
    palette:
      'deep navy, dark emerald teal, and warm metallic gold accents with realistic balanced lighting',
  },
  {
    id: 'tech',
    keywords: [
      'tech',
      'technology',
      'ai',
      'artificial intelligence',
      'software',
      'coding',
      'programming',
      'developer',
      'app',
      'laptop',
      'phone',
      'smartphone',
      'iphone',
      'android',
      'gadget',
      'camera',
      'pc',
      'computer',
      'robot',
      'hardware',
      'chip',
      'প্রযুক্তি',
      'মোবাইল',
      'ফোন',
      'ল্যাপটপ',
      'কম্পিউটার',
      'অ্যাপ',
      'এআই',
    ],
    props:
      '2 to 3 large recognizable tech props with depth: an angled sleek modern smartphone or open laptop showing only abstract soft light waves (no readable interface), a translucent glass circuit prism, and a precision camera lens on a clean dark desk',
    palette:
      'cool slate blue, graphite charcoal, and subtle teal-amber rim lighting with realistic reflections',
  },
  {
    id: 'gaming',
    keywords: [
      'game',
      'gaming',
      'esports',
      'fps',
      'minecraft',
      'gta',
      'pubg',
      'free fire',
      'valorant',
      'console',
      'controller',
      'গেম',
      'গেমিং',
    ],
    props:
      '2 to 3 large recognizable gaming props with depth: an ergonomic wireless game controller in crisp foreground depth, an angled mechanical keyboard edge with subtle rim glow, and atmospheric futuristic arena depth behind',
    palette:
      'deep midnight indigo and charcoal with balanced cyan and warm amber highlights',
  },
  {
    id: 'food',
    keywords: [
      'food',
      'cook',
      'cooking',
      'recipe',
      'kitchen',
      'biryani',
      'cake',
      'street food',
      'restaurant',
      'chef',
      'খাবার',
      'রান্না',
      'রেসিপি',
    ],
    props:
      '2 to 3 large recognizable culinary props with depth: a steaming artisanal ceramic bowl of vibrant garnished dish in crisp focus, a rustic wooden cutting board with fresh herbs, and warm copper cookware softly blurred behind',
    palette:
      'appetizing warm natural kitchen daylight, rich timber browns, and vibrant fresh ingredient tones',
  },
  {
    id: 'education',
    keywords: [
      'education',
      'study',
      'exam',
      'learn',
      'learning',
      'tutorial',
      'course',
      'school',
      'college',
      'university',
      'science',
      'physics',
      'math',
      'history',
      'book',
      'books',
      'পড়া',
      'পরীক্ষা',
      'শিক্ষা',
      'বই',
      'বিজ্ঞান',
      'কোর্স',
    ],
    props:
      '2 to 3 large recognizable study and education props with depth: stacked hardcover books with plain unmarked spines, an open blank cream notebook with a brass pen, and a warm glowing desk lamp with soft background depth',
    palette:
      'warm walnut wood, deep slate teal, and soft golden desk-lamp highlights with natural depth of field',
  },
  {
    id: 'lifestyle',
    keywords: [
      'vlog',
      'lifestyle',
      'routine',
      'day in the life',
      'morning',
      'travel',
      'tour',
      'trip',
      'adventure',
      'mountain',
      'beach',
      'flight',
      'hotel',
      'city',
      'explore',
      'health',
      'fitness',
      'workout',
      'gym',
      'medical',
      'doctor',
      'diet',
      'nutrition',
      'sleep',
      'mental',
      'yoga',
      'weight',
      'wellness',
      'ভ্রমণ',
      'ট্যুর',
      'পাহাড়',
      'সমুদ্র',
      'স্বাস্থ্য',
      'ব্যায়াম',
      'ডাক্তার',
      'ফিটনেস',
      'ওজন',
      'ভ্লগ',
    ],
    props:
      '2 to 3 large recognizable lifestyle and outdoor props with depth: a sunlit scenic horizon or airy architectural window view, a tactile leather travel camera or ceramic mug on warm wood, and soft natural botanical foliage in background bokeh',
    palette:
      'natural golden-hour daylight, soft slate blues, and warm realistic skin-friendly tones',
  },
  {
    id: 'business',
    keywords: [
      'business',
      'startup',
      'entrepreneur',
      'career',
      'job',
      'interview',
      'marketing',
      'sales',
      'agency',
      'freelance',
      'productivity',
      'ব্যবসা',
      'ক্যারিয়ার',
      'চাকরি',
      'ফ্রিল্যান্সিং',
    ],
    props:
      '2 to 3 large recognizable business props with depth: a modern architectural glass desk overlooking a soft-focus city skyline, a polished wooden chess king piece, and a sleek leather briefcase catching natural window light',
    palette:
      'refined charcoal, warm oak, deep slate blue, and subtle brass highlights with realistic window light',
  },
  {
    id: 'news',
    keywords: [
      'news',
      'breaking',
      'mystery',
      'documentary',
      'exposed',
      'crime',
      'investigation',
      'case study',
      'politics',
      'drama',
      'storytime',
      'খবর',
      'রহস্য',
      'ঘটনা',
      'ইতিহাস',
    ],
    props:
      '2 to 3 large recognizable documentary and investigative props with depth: a moody editorial desk with blank manila folders, a brass magnifying glass catching light, and architectural window shadows over a dusk urban skyline',
    palette:
      'cinematic cool slate blue, deep charcoal shadow, and warm muted tungsten key light',
  },
];

const STOPWORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'from',
  'that',
  'this',
  'your',
  'how',
  'why',
  'what',
  'when',
  'where',
  'who',
  'best',
  'top',
  'new',
  'full',
  'guide',
  'video',
  'youtube',
  'explained',
  'about',
  'into',
  'over',
  'under',
  'more',
  'make',
  'easy',
  'step',
  'complete',
  'beginners',
  'beginner',
  'secret',
  'secrets',
  'truth',
  'real',
  'really',
]);

function findMatchingProfile(text) {
  if (!text || typeof text !== 'string') return null;
  const lower = text.toLowerCase();
  for (const profile of TOPIC_PROFILES) {
    for (const kw of profile.keywords) {
      if (/^[a-z0-9\s]+$/.test(kw)) {
        const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        if (new RegExp(`\\b${escaped}\\b`, 'i').test(lower)) {
          return profile;
        }
      } else if (lower.includes(kw.toLowerCase())) {
        return profile;
      }
    }
  }
  return null;
}

function extractSafeVisualCues(rawText) {
  const cleaned = sanitizeSceneText(rawText);
  if (!cleaned) return [];
  const words = cleaned
    .toLowerCase()
    .split(/\s+/)
    .map((w) => w.replace(/[^a-z]/g, ''))
    .filter((w) => w.length >= 4 && !STOPWORDS.has(w));
  return Array.from(new Set(words)).slice(0, 3);
}

function inferSemanticTopicScene(input) {
  // Topic priority order: 1) videoTitle, 2) niche, 3) customInstruction
  // (explicit customInstruction scene details are always applied separately as top scene direction)
  const titleMatch = findMatchingProfile(input.videoTitle);
  const nicheMatch = findMatchingProfile(input.niche);
  const customMatch = findMatchingProfile(input.customInstruction);
  const profile = titleMatch || nicheMatch || customMatch;

  if (profile) {
    return {
      templateId: profile.id,
      props: profile.props,
      palette: profile.palette,
    };
  }

  // Infer concrete objects from safe non-acronym keywords when topic is outside preset niches
  const cues = [
    ...extractSafeVisualCues(input.videoTitle),
    ...extractSafeVisualCues(input.niche),
    ...extractSafeVisualCues(input.customInstruction),
  ].slice(0, 3);

  if (cues.length > 0) {
    return {
      templateId: 'general',
      props: `2 to 3 large instantly recognizable physical props and realistic environmental scenery visually representing ${cues.join(', ')}, arranged with clear foreground-to-background depth and zero lettering`,
      palette:
        'balanced natural tones, realistic ambient daylight and practical warm highlights suited to the setting',
    };
  }

  const nicheLabel = sanitizeSceneText(input.niche);
  if (nicheLabel) {
    return {
      templateId: 'general',
      props: `2 to 3 large tactile real-world props and layered environmental scenery suited to ${nicheLabel}, arranged with depth around the edges and centre-right`,
      palette: 'harmonious natural colours with realistic directional lighting and soft background depth',
    };
  }

  return {
    templateId: 'general',
    props:
      '2 to 3 large tactile creator environment props with depth: warm practical lamp light, textured oak desk objects, and architectural window depth with soft bokeh outside',
    palette: 'balanced slate blue, warm timber, and natural amber highlights with realistic lighting',
  };
}

export function buildThumbnailPrompt(input) {
  const aspectDescriptions = {
    '16:9': 'wide 16:9 composition, horizontal widescreen framing with safe margins',
    '9:16': 'vertical 9:16 portrait composition, tall framing with safe top and bottom margins',
    '1:1': 'square 1:1 composition, balanced framing with safe margins',
    '4:3': 'classic 4:3 horizontal composition, balanced framing with safe margins',
    '2:1': 'wide 2:1 panoramic composition, clean horizontal framing with safe margins',
    '3:2': 'editorial 3:2 composition, balanced natural framing with safe margins',
  };

  const strategyMoods = {
    curiosity: 'intriguing, authentic mood with clear visual storytelling and depth without clutter',
    fomo: 'dynamic, timely high-interest atmosphere with natural directional lighting',
    before_after: 'clear visual contrast between two distinct states or environments',
    comparison: 'clean side-by-side environmental contrast between two distinct scenes or objects',
  };

  const hookGraphics = {
    none: 'no extra arrows, circles, or UI shapes added',
    arrow: 'subtle directional visual flow guiding the eye toward the main focal props (no letters or numbers)',
    circle: 'clean soft spotlight framing isolating the main focal prop with natural depth',
    glow: 'subtle soft rim light separating the focal props cleanly from the deeper background',
  };

  const sanitizedCustom = sanitizeSceneText(input.customInstruction);
  const explicitRoomRequested = /\b(room|studio|interior|bedroom|living room|blank wall|empty wall|plain wall|empty room)\b/i.test(
    sanitizedCustom
  );
  const semanticTopic = inferSemanticTopicScene(input);
  const isPortrait = input.aspectRatio === '9:16';

  const parts = [];

  parts.push('Blank background plate for a YouTube thumbnail, rich visual scene only, completely text-free');
  parts.push(aspectDescriptions[input.aspectRatio] || aspectDescriptions['16:9']);
  parts.push(
    isPortrait
      ? 'leave clean, calmer, uncluttered negative space across the upper third for a title overlay added later; keep all key elements inside safe margins'
      : 'leave clean, calmer, uncluttered negative space across the left title zone (left 55%) with no busy props behind the title area, and keep the bottom-right corner calm; keep all key elements inside safe margins'
  );

  if (sanitizedCustom) {
    parts.push(
      `Primary scene direction: ${sanitizedCustom}; depict concrete physical objects and environment rather than any wording`
    );
  }

  parts.push(
    `Topic visual storytelling (${semanticTopic.templateId} template): ${semanticTopic.props}, positioned primarily around the outer edges and centre-right of the frame`
  );

  if (!explicitRoomRequested) {
    parts.push(
      'do NOT generate a plain empty room, blank wall, empty studio, or featureless backdrop'
    );
  }

  if (input.hasSubjectImage) {
    parts.push(
      'zero people, no faces, no person, no hands anywhere in the image; keep the right-third person zone clean and uncluttered behind the person cutout, placing topic props neatly around the edges and centre-right rather than obscuring the right foreground'
    );
  } else {
    const expr = sanitizeSceneText(input.expression) || 'Intense Curiosity';
    parts.push(
      `one expressive creator subject positioned cleanly on the right third showing ${expr}, framed with headroom and surrounded by the 2 to 3 topic props in depth`
    );
  }

  parts.push(`Visual mood: ${strategyMoods[input.strategy] || strategyMoods.curiosity}`);
  parts.push(`Focal accent: ${hookGraphics[input.visualHook] || hookGraphics.none}`);

  if (input.hasReferenceImage) {
    const safeStyleHint = sanitizeSceneText(input.referenceStyleHint);
    if (safeStyleHint) {
      parts.push(`Reference colour and lighting guidance: ${safeStyleHint}`);
    } else {
      parts.push(
        'Reference style note: match a clean, realistic creator-thumbnail lighting and depth style'
      );
    }
  }

  parts.push(
    `Colour and lighting: ${semanticTopic.palette}; natural, balanced, harmonious colours with realistic lighting and moderate saturation; strictly avoid solid saturated red backgrounds, single-colour washes, neon or over-saturated colour grading, harsh red room lighting, heavy HDR, and lens flare`
  );

  parts.push(
    'ignore any request for words or lettering anywhere; strictly no text, no words, no letters, no numbers, no digits, no acronyms, no typography, no logos, no watermarks, no signage, no letter blocks anywhere in the scene'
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
