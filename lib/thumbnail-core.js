import {
  buildThumbnailPrompt,
  handleGenerateThumbnailRequest,
  validateGenerationInput,
} from './cloudflareThumbnail.js';

export const LIVE_BASE_URL = 'https://ai-thumbnail-generator.aitoolse.com';

export const ASPECT_RATIOS = ['16:9', '1:1', '9:16', '4:3', '2:1', '3:2'];

export const CANVAS_DIMENSIONS = {
  '16:9': { width: 1280, height: 720 },
  '1:1': { width: 1080, height: 1080 },
  '9:16': { width: 720, height: 1280 },
  '4:3': { width: 1280, height: 960 },
  '2:1': { width: 1280, height: 640 },
  '3:2': { width: 1200, height: 800 },
};

export const EXPRESSIONS = ['Shocked', 'Pointing', 'Excited'];

export const NICHE_PRESET_NAMES = [
  'Movie',
  'Finance',
  'Tech',
  'Gaming',
  'Cooking',
  'Education',
  'News',
  'Vlog',
];

export const NICHE_PRESETS = {
  Movie: {
    id: 'Movie',
    niche: 'Movie',
    strategy: 'curiosity',
    visualHook: 'glow',
    expression: 'Shocking Surprise',
    aiEmotion: 'Shocked',
    titleColor: '#FFD400',
    outlineColor: '#000000',
    badgeColor: '#dc2626',
    badgeSuggestion: 'EXPLAINED',
    customInstruction: 'Dramatic cinema spotlight, dark moody backdrop, glowing sparks',
  },
  Finance: {
    id: 'Finance',
    niche: 'Finance & Crypto',
    strategy: 'fomo',
    visualHook: 'arrow',
    expression: 'Confident Authority',
    aiEmotion: 'Pointing',
    titleColor: '#FFD400',
    outlineColor: '#000000',
    badgeColor: '#16a34a',
    badgeSuggestion: '2026',
    customInstruction: 'Clean financial desk with rising chart backdrop and crisp daylight',
  },
  Tech: {
    id: 'Tech',
    niche: 'Tech Review',
    strategy: 'comparison',
    visualHook: 'circle',
    expression: 'Intense Curiosity',
    aiEmotion: 'Pointing',
    titleColor: '#FFFFFF',
    outlineColor: '#020617',
    badgeColor: '#0284c7',
    badgeSuggestion: 'TESTED',
    customInstruction: 'Modern minimalist desk with sleek smartphone and studio rim lighting',
  },
  Gaming: {
    id: 'Gaming',
    niche: 'Gaming',
    strategy: 'curiosity',
    visualHook: 'glow',
    expression: 'Warm Enthusiasm',
    aiEmotion: 'Excited',
    titleColor: '#FFD400',
    outlineColor: '#090d16',
    badgeColor: '#7c3aed',
    badgeSuggestion: 'PRO PLAY',
    customInstruction: 'Atmospheric gaming setup with controller, mechanical keyboard, rim light',
  },
  Cooking: {
    id: 'Cooking',
    niche: 'Cooking',
    strategy: 'before_after',
    visualHook: 'arrow',
    expression: 'Warm Enthusiasm',
    aiEmotion: 'Excited',
    titleColor: '#FFFFFF',
    outlineColor: '#1c1917',
    badgeColor: '#ea580c',
    badgeSuggestion: 'EASY',
    customInstruction: 'Warm rustic kitchen counter, steaming artisanal dish bowl, fresh herbs',
  },
  Education: {
    id: 'Education',
    niche: 'Educational & Documentary',
    strategy: 'curiosity',
    visualHook: 'arrow',
    expression: 'Confident Authority',
    aiEmotion: 'Pointing',
    titleColor: '#FFD400',
    outlineColor: '#0f172a',
    badgeColor: '#0d9488',
    badgeSuggestion: 'FULL GUIDE',
    customInstruction: 'Clean study desk with open unmarked notebook, warm desk lamp, soft depth',
  },
  News: {
    id: 'News',
    niche: 'News',
    strategy: 'fomo',
    visualHook: 'circle',
    expression: 'Shocking Surprise',
    aiEmotion: 'Shocked',
    titleColor: '#FFD400',
    outlineColor: '#000000',
    badgeColor: '#dc2626',
    badgeSuggestion: 'BREAKING',
    customInstruction: 'Crisp studio broadcast backdrop with subtle world map glass depth',
  },
  Vlog: {
    id: 'Vlog',
    niche: 'Vlog & Lifestyle',
    strategy: 'curiosity',
    visualHook: 'none',
    expression: 'Warm Enthusiasm',
    aiEmotion: 'Excited',
    titleColor: '#FFFFFF',
    outlineColor: '#0f172a',
    badgeColor: '#16a34a',
    badgeSuggestion: 'VLOG',
    customInstruction: 'Bright golden-hour outdoor lifestyle scene, soft bokeh background',
  },
};

export const FONT_IDS = ['hind-siliguri', 'anton', 'bebas-neue', 'oswald', 'poppins'];

export const FONT_CHOICES = {
  'hind-siliguri': { id: 'hind-siliguri', label: 'Hind Siliguri (Bangla + Bold)' },
  anton: { id: 'anton', label: 'Anton (YouTube Impact)' },
  'bebas-neue': { id: 'bebas-neue', label: 'Bebas Neue (Tall Headline)' },
  oswald: { id: 'oswald', label: 'Oswald (Modern Condensed)' },
  poppins: { id: 'poppins', label: 'Poppins (Clean Geometric)' },
};

export const TEXT_STYLE_IDS = [
  'bold-pop',
  'clean-modern',
  'neon-glow',
  'bangla-bold',
  'outline-heavy',
];

export const TEXT_STYLE_PRESETS = {
  'bold-pop': {
    id: 'bold-pop',
    label: 'Bold Pop',
    titleFont: 'anton',
    titleColor: '#FFD400',
    outlineColor: '#000000',
    outlineWidth: 9,
  },
  'clean-modern': {
    id: 'clean-modern',
    label: 'Clean Modern',
    titleFont: 'poppins',
    titleColor: '#FFFFFF',
    outlineColor: '#0f172a',
    outlineWidth: 6,
  },
  'neon-glow': {
    id: 'neon-glow',
    label: 'Neon Glow',
    titleFont: 'oswald',
    titleColor: '#22d3ee',
    outlineColor: '#090d16',
    outlineWidth: 7,
  },
  'bangla-bold': {
    id: 'bangla-bold',
    label: 'Bangla Bold',
    titleFont: 'hind-siliguri',
    titleColor: '#FFD400',
    outlineColor: '#000000',
    outlineWidth: 8,
  },
  'outline-heavy': {
    id: 'outline-heavy',
    label: 'Outline Heavy',
    titleFont: 'bebas-neue',
    titleColor: '#FFFFFF',
    outlineColor: '#000000',
    outlineWidth: 13,
  },
};

export const DEFAULT_OVERLAY_POSITION = {
  landscape: {
    title: { x: 0.29, y: 0.52, size: 1.0, rotation: 0 },
    badge: { x: 0.22, y: 0.17, size: 0.96, rotation: 0 },
  },
  portrait: {
    title: { x: 0.5, y: 0.22, size: 1.0, rotation: 0 },
    badge: { x: 0.5, y: 0.1, size: 0.96, rotation: 0 },
  },
};

export const DEFAULT_TITLE_COLOR = '#FFD400';
export const DEFAULT_OUTLINE_COLOR = '#000000';
export const DEFAULT_OUTLINE_WIDTH = 8;
export const DEFAULT_BADGE_COLOR = '#16a34a';

export const INPUT_LIMITS = {
  videoTitle: 500,
  overlayText: 100,
  badgeText: 40,
};

const ALLOWED_KEYS = new Set([
  'videoTitle',
  'overlayText',
  'aspectRatio',
  'nichePreset',
  'aiPerson',
  'expression',
  'textStyle',
  'font',
  'badgeText',
]);

/**
 * Validate MCP / REST thumbnail tool input strictly against UI options and caps.
 */
export function validateThumbnailInput(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, message: 'Input must be a JSON object.' };
  }

  for (const key of Object.keys(raw)) {
    if (!ALLOWED_KEYS.has(key)) {
      return { valid: false, message: `Unsupported parameter: ${key}.` };
    }
  }

  if (typeof raw.videoTitle !== 'string') {
    return { valid: false, message: 'videoTitle is required and must be a string.' };
  }
  const videoTitle = raw.videoTitle.trim();
  if (!videoTitle) {
    return { valid: false, message: 'videoTitle must not be empty.' };
  }
  if (videoTitle.length > INPUT_LIMITS.videoTitle) {
    return {
      valid: false,
      message: `videoTitle must be ${INPUT_LIMITS.videoTitle} characters or fewer.`,
    };
  }

  let overlayText = '';
  if (raw.overlayText !== undefined && raw.overlayText !== null) {
    if (typeof raw.overlayText !== 'string') {
      return { valid: false, message: 'overlayText must be a string.' };
    }
    overlayText = raw.overlayText.trim();
    if (overlayText.length > INPUT_LIMITS.overlayText) {
      return {
        valid: false,
        message: `overlayText must be ${INPUT_LIMITS.overlayText} characters or fewer.`,
      };
    }
  }

  let aspectRatio = '16:9';
  if (raw.aspectRatio !== undefined && raw.aspectRatio !== null) {
    if (typeof raw.aspectRatio !== 'string' || !ASPECT_RATIOS.includes(raw.aspectRatio)) {
      return {
        valid: false,
        message: `aspectRatio must be one of: ${ASPECT_RATIOS.join(', ')}.`,
      };
    }
    aspectRatio = raw.aspectRatio;
  }

  let nichePreset = null;
  if (raw.nichePreset !== undefined && raw.nichePreset !== null && raw.nichePreset !== '') {
    if (typeof raw.nichePreset !== 'string' || !NICHE_PRESET_NAMES.includes(raw.nichePreset)) {
      return {
        valid: false,
        message: `nichePreset must be one of: ${NICHE_PRESET_NAMES.join(', ')}.`,
      };
    }
    nichePreset = raw.nichePreset;
  }

  let aiPerson = true;
  if (raw.aiPerson !== undefined && raw.aiPerson !== null) {
    if (typeof raw.aiPerson !== 'boolean') {
      return { valid: false, message: 'aiPerson must be a boolean.' };
    }
    aiPerson = raw.aiPerson;
  }

  const presetConfig = nichePreset ? NICHE_PRESETS[nichePreset] : null;
  let expression = presetConfig ? presetConfig.aiEmotion : 'Shocked';
  if (raw.expression !== undefined && raw.expression !== null && raw.expression !== '') {
    if (typeof raw.expression !== 'string' || !EXPRESSIONS.includes(raw.expression)) {
      return {
        valid: false,
        message: `expression must be one of: ${EXPRESSIONS.join(', ')}.`,
      };
    }
    expression = raw.expression;
  }

  let textStyle = null;
  if (raw.textStyle !== undefined && raw.textStyle !== null && raw.textStyle !== '') {
    if (typeof raw.textStyle !== 'string' || !TEXT_STYLE_IDS.includes(raw.textStyle)) {
      return {
        valid: false,
        message: `textStyle must be one of: ${TEXT_STYLE_IDS.join(', ')}.`,
      };
    }
    textStyle = raw.textStyle;
  }

  let fontId = 'hind-siliguri';
  if (raw.font !== undefined && raw.font !== null && raw.font !== '') {
    if (typeof raw.font !== 'string' || !FONT_IDS.includes(raw.font)) {
      return {
        valid: false,
        message: `font must be one of: ${FONT_IDS.join(', ')}.`,
      };
    }
    fontId = raw.font;
  } else if (textStyle) {
    fontId = TEXT_STYLE_PRESETS[textStyle].titleFont;
  }

  let badgeText = '';
  if (raw.badgeText !== undefined && raw.badgeText !== null) {
    if (typeof raw.badgeText !== 'string') {
      return { valid: false, message: 'badgeText must be a string.' };
    }
    badgeText = raw.badgeText.trim();
    if (badgeText.length > INPUT_LIMITS.badgeText) {
      return {
        valid: false,
        message: `badgeText must be ${INPUT_LIMITS.badgeText} characters or fewer.`,
      };
    }
  }

  return {
    valid: true,
    input: {
      videoTitle,
      overlayText,
      aspectRatio,
      nichePreset,
      aiPerson,
      expression,
      textStyle,
      fontId,
      badgeText,
    },
  };
}

/**
 * Build the deep-link URL preserving exact Unicode/Bangla overlay text.
 */
export function buildDeepLinkUrl(input) {
  const params = new URLSearchParams();
  params.set('title', input.videoTitle);
  if (input.overlayText) {
    params.set('overlay', input.overlayText);
  }
  params.set('aspect', input.aspectRatio || '16:9');
  if (input.nichePreset) {
    params.set('niche', input.nichePreset);
  }
  return `${LIVE_BASE_URL}/?${params.toString()}`;
}

/**
 * Convert validated MCP/REST input into the exact payload shape used by the existing UI generation route.
 */
export function toGenerationRoutePayload(input) {
  const preset = input.nichePreset ? NICHE_PRESETS[input.nichePreset] : null;
  return {
    videoTitle: input.videoTitle,
    thumbnailText: input.overlayText,
    customInstruction: preset ? preset.customInstruction : '',
    noText: false,
    aspectRatio: input.aspectRatio,
    aiPerson: input.aiPerson,
    aiEmotion: input.expression,
    expression: preset ? preset.expression : 'Shocking Surprise',
    strategy: preset ? preset.strategy : 'curiosity',
    visualHook: preset ? preset.visualHook : 'none',
    niche: preset ? preset.niche : '',
    referenceStyleHint: '',
    hasSubjectImage: false,
    hasReferenceImage: false,
  };
}

/**
 * Deterministically build the thumbnail spec with zero upstream image generation calls.
 */
export function buildThumbnailSpec(input, tool = 'generate_thumbnail_spec') {
  const dims = CANVAS_DIMENSIONS[input.aspectRatio] || CANVAS_DIMENSIONS['16:9'];
  const preset = input.nichePreset ? NICHE_PRESETS[input.nichePreset] : null;
  const stylePreset = input.textStyle ? TEXT_STYLE_PRESETS[input.textStyle] : null;
  const fontChoice = FONT_CHOICES[input.fontId] || FONT_CHOICES['hind-siliguri'];
  const isPortrait = dims.height > dims.width;

  const routePayload = toGenerationRoutePayload(input);
  const validated = validateGenerationInput(routePayload);
  const backgroundPrompt = buildThumbnailPrompt(validated.valid ? validated.input : routePayload);

  const titleColour = stylePreset
    ? stylePreset.titleColor
    : preset
      ? preset.titleColor
      : DEFAULT_TITLE_COLOR;
  const outlineColour = stylePreset
    ? stylePreset.outlineColor
    : preset
      ? preset.outlineColor
      : DEFAULT_OUTLINE_COLOR;
  const outlineWidth = stylePreset ? stylePreset.outlineWidth : DEFAULT_OUTLINE_WIDTH;
  const badgeColour = preset ? preset.badgeColor : DEFAULT_BADGE_COLOR;
  const effectiveBadgeText = input.badgeText || (preset ? preset.badgeSuggestion : '');

  const basePos = isPortrait ? DEFAULT_OVERLAY_POSITION.portrait : DEFAULT_OVERLAY_POSITION.landscape;
  const position = {
    title: {
      ...basePos.title,
      y: effectiveBadgeText ? (isPortrait ? 0.28 : 0.57) : basePos.title.y,
    },
    badge: { ...basePos.badge },
  };

  return {
    ok: true,
    tool,
    videoTitle: input.videoTitle,
    overlayText: input.overlayText,
    aspectRatio: input.aspectRatio,
    width: dims.width,
    height: dims.height,
    ...(input.nichePreset ? { nichePreset: input.nichePreset } : {}),
    aiPerson: input.aiPerson,
    expression: input.expression,
    backgroundPrompt,
    overlay: {
      text: input.overlayText,
      font: fontChoice.label,
      fontId: fontChoice.id,
      ...(input.textStyle ? { textStyle: input.textStyle } : {}),
      ...(effectiveBadgeText ? { badgeText: effectiveBadgeText } : {}),
      titleColour,
      outlineColour,
      outlineWidth,
      badgeColour,
      position,
    },
    deepLinkUrl: buildDeepLinkUrl(input),
    note: 'Spec only — no image generated; overlay renders in UI canvas.',
  };
}

function parseDataUrl(dataUrl) {
  if (typeof dataUrl !== 'string') return null;
  const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=\s]+)$/.exec(dataUrl.trim());
  if (!match) return null;
  return {
    mimeType: match[1],
    base64: match[2].replace(/\s+/g, ''),
    imageDataUrl: `data:${match[1]};base64,${match[2].replace(/\s+/g, '')}`,
  };
}

/**
 * Reuse existing Cloudflare generation route core to produce a real text-free AI background image.
 * Secrets remain exclusively inside process.env / env parameter and are never logged or returned.
 */
export async function generateThumbnailAsset(input, env = process.env) {
  const routePayload = toGenerationRoutePayload(input);
  const result = await handleGenerateThumbnailRequest(routePayload, env);

  if (result.status !== 200 || !result.payload || !('image' in result.payload)) {
    const status = typeof result.status === 'number' ? result.status : 503;
    const rawMsg =
      result.payload && 'error' in result.payload && typeof result.payload.error === 'string'
        ? result.payload.error
        : 'Image generation is busy right now. Please try again in a moment.';
    const code =
      status === 400
        ? 'INVALID_INPUT'
        : status === 500
          ? 'UPSTREAM_NOT_CONFIGURED'
          : status === 503
            ? 'UPSTREAM_UNAVAILABLE'
            : 'GENERATION_FAILED';
    return {
      ok: false,
      status,
      code,
      message: rawMsg,
    };
  }

  const parsed = parseDataUrl(result.payload.image);
  if (!parsed) {
    return {
      ok: false,
      status: 502,
      code: 'INVALID_IMAGE_RESPONSE',
      message: 'Upstream returned an unexpected image format.',
    };
  }

  return {
    ok: true,
    status: 200,
    mimeType: parsed.mimeType,
    base64: parsed.base64,
    imageDataUrl: parsed.imageDataUrl,
  };
}
