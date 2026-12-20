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
  aiEmotion: 30,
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
    aiPerson: true,
    aiEmotion: 'Shocked',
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

  if (body.aiPerson !== undefined && typeof body.aiPerson !== 'boolean') {
    return { valid: false, status: 400, error: 'Invalid aiPerson flag.' };
  }
  normalized.aiPerson = body.aiPerson === undefined ? true : Boolean(body.aiPerson);

  if (!['Shocked', 'Pointing', 'Excited'].includes(normalized.aiEmotion)) {
    normalized.aiEmotion = 'Shocked';
  }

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

const MAX_FULL_PROMPT_CHARS = 1180;
const MAX_CUSTOM_SCENE_CHARS = 160;
const MAX_REFERENCE_HINT_CHARS = 110;

function trimAtWordBoundary(text, maxChars) {
  if (!text || text.length <= maxChars) return text || '';
  const sliced = text.slice(0, maxChars);
  const lastSpace = sliced.lastIndexOf(' ');
  const clean = lastSpace > Math.floor(maxChars * 0.6) ? sliced.slice(0, lastSpace) : sliced;
  return clean.replace(/[\s,.;:-]+$/g, '').trim();
}

const TOPIC_PROFILES = [
  {
    id: 'superhero',
    keywords: [
      'avengers',
      'doomsday',
      'superhero',
      'marvel',
      'dc',
      'post-credit',
      'post credit',
      'movie',
      'film',
      'cinema',
      'trailer',
      'comic',
      'সিনেমা',
      'মুভি',
      'সুপারহিরো',
    ],
    props:
      '2 to 3 cinematic props: generic caped superhero silhouette seen from behind at a distance (no recognizable character, face, costume details or logo), glowing cosmic portal ring, dramatic city skyline with light beams',
    shortProps:
      'distant generic caped superhero silhouette from behind, glowing cosmic portal ring, dramatic city skyline with light beams',
    palette: 'deep cosmic navy and indigo with balanced teal and warm amber highlights',
  },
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
      '2 to 3 finance props: rising candlestick stock chart without labels or numbers, stacked gold coins, sleek upward arrow curve, geometric building blocks without letters',
    shortProps:
      'rising candlestick chart without labels, gold coins, upward arrow, blank geometric blocks',
    palette: 'deep navy, dark emerald teal, and warm metallic gold accents',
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
      '2 to 3 tech props: angled sleek smartphone or laptop showing abstract soft light waves (no readable UI), translucent glass circuit prism, precision camera lens',
    shortProps: 'sleek smartphone with abstract glow, glass circuit prism, camera lens',
    palette: 'cool slate blue, charcoal, and subtle teal-amber rim lighting',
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
      '2 to 3 gaming props: ergonomic wireless game controller in foreground depth, angled mechanical keyboard edge, futuristic arena backdrop',
    shortProps: 'wireless game controller, mechanical keyboard edge, atmospheric arena depth',
    palette: 'deep midnight indigo and charcoal with balanced cyan and warm amber highlights',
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
      '2 to 3 culinary props: steaming ceramic bowl of garnished dish in crisp focus, wooden cutting board with fresh herbs, blurred copper cookware behind',
    shortProps: 'steaming garnished dish bowl, wooden board with herbs, copper cookware',
    palette: 'warm natural kitchen daylight, rich timber browns, and fresh greens',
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
      '2 to 3 study props: stacked hardcover books with plain unmarked spines, open blank notebook with brass pen, warm glowing desk lamp',
    shortProps: 'unmarked hardcover books, open blank notebook with pen, warm desk lamp',
    palette: 'warm walnut wood, deep slate teal, and soft golden lamp highlights',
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
      '2 to 3 lifestyle props: sunlit scenic horizon or airy window view, vintage leather camera or ceramic mug on warm wood, soft botanical bokeh',
    shortProps: 'sunlit horizon view, leather camera on wood, soft botanical bokeh',
    palette: 'natural golden-hour daylight, soft slate blues, and warm realistic tones',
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
      '2 to 3 business props: modern glass desk overlooking soft-focus city skyline, polished wooden chess king piece, sleek dark briefcase',
    shortProps: 'glass desk with city skyline view, wooden chess king, dark briefcase',
    palette: 'refined charcoal, warm oak, deep slate blue, and subtle brass light',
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
      '2 to 3 documentary props: editorial desk with blank manila folders, brass magnifying glass, architectural window shadows over dusk urban skyline',
    shortProps: 'editorial desk, blank folders, brass magnifying glass, dusk skyline',
    palette: 'cinematic cool slate blue, charcoal shadow, and muted tungsten key light',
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
  'scene',
]);

function findMatchingProfile(text) {
  if (!text || typeof text !== 'string') return null;
  const lower = text.toLowerCase();
  for (const profile of TOPIC_PROFILES) {
    for (const kw of profile.keywords) {
      if (/^[a-z0-9\s-]+$/.test(kw)) {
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
  const titleMatch = findMatchingProfile(input.videoTitle);
  const nicheMatch = findMatchingProfile(input.niche);
  const customMatch = findMatchingProfile(input.customInstruction);
  const profile = titleMatch || nicheMatch || customMatch;

  if (profile) {
    return {
      templateId: profile.id,
      props: profile.props,
      shortProps: profile.shortProps,
      palette: profile.palette,
    };
  }

  const cues = [
    ...extractSafeVisualCues(input.videoTitle),
    ...extractSafeVisualCues(input.niche),
    ...extractSafeVisualCues(input.customInstruction),
  ].slice(0, 3);

  if (cues.length > 0) {
    const cueStr = cues.join(', ');
    return {
      templateId: 'general',
      props: `2 to 3 physical props and realistic environmental scenery for ${cueStr}, with foreground-to-background depth`,
      shortProps: `physical props and realistic scenery representing ${cueStr}`,
      palette: 'balanced natural tones, realistic daylight and warm highlights',
    };
  }

  const nicheLabel = trimAtWordBoundary(sanitizeSceneText(input.niche), 50);
  if (nicheLabel) {
    return {
      templateId: 'general',
      props: `2 to 3 real-world props and layered scenery suited to ${nicheLabel}, arranged around edges and centre-right`,
      shortProps: `real-world props and scenery suited to ${nicheLabel}`,
      palette: 'harmonious natural colours with realistic directional lighting',
    };
  }

  return {
    templateId: 'general',
    props:
      '2 to 3 creator environment props with depth: warm practical lamp light, oak desk objects, architectural window bokeh',
    shortProps: 'warm lamp light, oak desk objects, architectural window bokeh',
    palette: 'balanced slate blue, warm timber, and natural amber highlights',
  };
}

function joinBoundedClauses(requiredHead, optionalClauses, requiredTail, maxChars) {
  const headText = requiredHead.filter(Boolean).join('. ');
  const tailText = requiredTail.filter(Boolean).join('. ');
  const baseLength = headText.length + 2 + tailText.length;

  const chosenOptional = [];
  let runningLen = baseLength;

  for (const clause of optionalClauses) {
    if (!clause) continue;
    const added = clause.length + 2;
    if (runningLen + added <= maxChars) {
      chosenOptional.push(clause);
      runningLen += added;
    }
  }

  return [...requiredHead.filter(Boolean), ...chosenOptional, ...requiredTail.filter(Boolean)].join(
    '. '
  );
}

export function buildThumbnailPrompt(input) {
  const aspectLabels = {
    '16:9': 'wide 16:9 framing',
    '9:16': 'vertical 9:16 portrait framing',
    '1:1': 'square 1:1 framing',
    '4:3': '4:3 horizontal framing',
    '2:1': 'wide 2:1 panoramic framing',
    '3:2': '3:2 horizontal framing',
  };

  const strategyMoods = {
    curiosity: 'intriguing editorial depth',
    fomo: 'dynamic timely directional lighting',
    before_after: 'clear two-side environmental contrast',
    comparison: 'clean side-by-side scene contrast',
  };

  const hookAccents = {
    none: '',
    arrow: 'subtle directional visual flow toward focal props',
    circle: 'soft spotlight isolating focal prop',
    glow: 'subtle rim light separating focal props',
  };

  const sanitizedCustom = trimAtWordBoundary(
    sanitizeSceneText(input.customInstruction),
    MAX_CUSTOM_SCENE_CHARS
  );
  const explicitRoomRequested = /\b(room|studio|interior|bedroom|living room|blank wall|empty wall|plain wall|empty room)\b/i.test(
    sanitizedCustom
  );
  const semanticTopic = inferSemanticTopicScene(input);
  const isPortrait = input.aspectRatio === '9:16';

  const propsClause = trimAtWordBoundary(semanticTopic.props, 230);
  const paletteClause = trimAtWordBoundary(semanticTopic.palette, 110);

  const requiredHead = [
    `Text-free YouTube thumbnail background plate, ${aspectLabels[input.aspectRatio] || aspectLabels['16:9']}, safe margins`,
    isPortrait
      ? 'Clean uncluttered upper-third title zone'
      : 'Clean calmer uncluttered left 55% title zone, calm bottom-right corner',
    `${propsClause}, arranged around outer edges and centre-right`,
  ];

  const emotionDescriptions = {
    Shocked: 'shocked face, wide eyes, open mouth, hands near face',
    Pointing: 'expressive face, pointing toward main focal subject',
    Excited: 'big smile, raised hands celebrating',
  };

  if (input.hasSubjectImage) {
    requiredHead.push(
      'No foreground people, no faces, no hands; keep right-third person zone clean and uncluttered'
    );
  } else if (input.aiPerson !== false) {
    const emotionPose =
      emotionDescriptions[input.aiEmotion] || emotionDescriptions.Shocked;
    requiredHead.push(
      `One large generic expressive creator integrated on right third (${emotionPose}), no celebrity likeness, unmarked clothes without logos, framed with headroom`
    );
  } else {
    requiredHead.push('No people, no person, no faces, no hands anywhere in the scene');
  }

  const optionalClauses = [];
  if (sanitizedCustom) {
    optionalClauses.push(`Scene details: ${sanitizedCustom}`);
  }
  if (input.hasReferenceImage) {
    const safeHint = trimAtWordBoundary(
      sanitizeSceneText(input.referenceStyleHint),
      MAX_REFERENCE_HINT_CHARS
    );
    optionalClauses.push(safeHint ? `Style: ${safeHint}` : 'Clean realistic creator lighting');
  }
  const mood = strategyMoods[input.strategy];
  const hook = hookAccents[input.visualHook];
  if (mood || hook) {
    optionalClauses.push([mood, hook].filter(Boolean).join(', '));
  }

  const requiredTail = [
    !explicitRoomRequested
      ? 'No plain empty room, blank wall, empty studio, or featureless backdrop'
      : '',
    `${paletteClause}; natural balanced colours, moderate saturation, avoid solid saturated red wash or neon`,
    'Strictly no text, words, letters, numbers, acronyms, logos, watermarks, or signage anywhere',
  ];

  return joinBoundedClauses(requiredHead, optionalClauses, requiredTail, MAX_FULL_PROMPT_CHARS);
}

export function buildUltraShortThumbnailPrompt(input) {
  const semanticTopic = inferSemanticTopicScene(input);
  const ratio = input.aspectRatio || '16:9';
  const isPortrait = ratio === '9:16';
  const shortProps = trimAtWordBoundary(semanticTopic.shortProps || semanticTopic.props, 115);
  const shortEmotions = {
    Shocked: 'shocked wide eyes, hands near face',
    Pointing: 'pointing at subject',
    Excited: 'big smile, raised hands',
  };
  const personClause = input.hasSubjectImage
    ? 'no foreground people or faces'
    : input.aiPerson !== false
      ? `one generic creator on right (${shortEmotions[input.aiEmotion] || shortEmotions.Shocked}), no logo on clothes`
      : 'no people, no faces anywhere';

  const parts = [
    `Text-free ${ratio} YouTube thumbnail background`,
    isPortrait ? 'empty upper title zone' : 'empty left title zone, clean right person zone',
    shortProps,
    personClause,
    'natural balanced colours, no empty room, no solid red wash',
    'strictly no text, words, letters, numbers, logos, or watermarks',
  ];
  return trimAtWordBoundary(parts.join('. '), 450);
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
      let detail = '';
      try {
        const rawErr = (await response.text()).slice(0, 300);
        try {
          const errJson = JSON.parse(rawErr);
          const firstErr = Array.isArray(errJson?.errors) ? errJson.errors[0] : null;
          if (firstErr) {
            detail = [firstErr.code, firstErr.message].filter(Boolean).join(': ');
          }
        } catch {
          detail = rawErr.replace(/\s+/g, ' ').trim().slice(0, 120);
        }
      } catch {
        // Ignore error body read failures
      }
      return {
        ok: false,
        httpStatus: response.status,
        reason: detail ? `HTTP ${response.status} (${detail})` : `HTTP ${response.status}`,
      };
    }

    const contentType = (response.headers.get('content-type') || '').toLowerCase();

    if (contentType.includes('application/json') || contentType.includes('text/')) {
      const data = await response.json();
      if (!data || data.success === false || !data.result || typeof data.result.image !== 'string' || !data.result.image.trim()) {
        return { ok: false, httpStatus: response.status, reason: 'Invalid JSON image payload' };
      }
      return { ok: true, image: normalizeImageDataUrl(data.result.image) };
    }

    const arrayBuffer = await response.arrayBuffer();
    if (!arrayBuffer || arrayBuffer.byteLength < 100) {
      return { ok: false, httpStatus: response.status, reason: 'Empty binary payload' };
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
        return { ok: false, httpStatus: response.status, reason: 'Provider returned failure JSON' };
      } catch {
        // Not valid JSON, continue as binary image
      }
    }

    const mime = detectMimeFromBytes(bytes, contentType);
    const base64 = Buffer.from(arrayBuffer).toString('base64');
    return { ok: true, image: `data:${mime};base64,${base64}` };
  } catch (err) {
    const errName = err && typeof err === 'object' && 'name' in err ? String(err.name) : 'Error';
    return { ok: false, httpStatus: null, reason: `Network or timeout error (${errName})` };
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

  const fullPrompt = buildThumbnailPrompt(validation.input);
  const startIndex = roundRobinCounter % accounts.length;
  roundRobinCounter += 1;

  for (let i = 0; i < accounts.length; i++) {
    const accountIndex = (startIndex + i) % accounts.length;
    const account = accounts[accountIndex];
    const result = await callCloudflareAccount(account, fullPrompt);
    if (result.ok && result.image) {
      return {
        status: 200,
        payload: { image: result.image },
      };
    }
    console.error(
      `[cloudflare-ai] primary prompt failed (accountIndex=${accountIndex}, promptLen=${fullPrompt.length}, status=${result.httpStatus ?? 'none'}, reason=${result.reason})`
    );
  }

  // Fallback retry once per account with ultra-short ~450-char prompt
  const shortPrompt = buildUltraShortThumbnailPrompt(validation.input);
  for (let i = 0; i < accounts.length; i++) {
    const accountIndex = (startIndex + i) % accounts.length;
    const account = accounts[accountIndex];
    const result = await callCloudflareAccount(account, shortPrompt);
    if (result.ok && result.image) {
      return {
        status: 200,
        payload: { image: result.image },
      };
    }
    console.error(
      `[cloudflare-ai] short-prompt fallback failed (accountIndex=${accountIndex}, promptLen=${shortPrompt.length}, status=${result.httpStatus ?? 'none'}, reason=${result.reason})`
    );
  }

  return {
    status: 503,
    payload: {
      error: 'Image generation is busy right now. Please try again in a moment.',
    },
  };
}
