import {
  AutoTemplateId,
  EditorElementId,
  EditorState,
  ElementTransform,
  ExportFormat,
  GenerationParams,
  TextStylePresetId,
  TitleFontId,
} from '../types';

export const OVERLAY_FONT_STACK = '"Hind Siliguri", "Noto Sans Bengali", sans-serif';

export interface FontChoice {
  id: TitleFontId;
  label: string;
  weight: string;
  stack: string;
  loadSpec: string;
}

export const FONT_CHOICES: FontChoice[] = [
  {
    id: 'hind-siliguri',
    label: 'Hind Siliguri (Bangla + Bold)',
    weight: '700',
    stack: '"Hind Siliguri", "Noto Sans Bengali", sans-serif',
    loadSpec: '700 48px "Hind Siliguri"',
  },
  {
    id: 'anton',
    label: 'Anton (YouTube Impact)',
    weight: '400',
    stack: '"Anton", "Hind Siliguri", "Noto Sans Bengali", sans-serif',
    loadSpec: '400 48px "Anton"',
  },
  {
    id: 'bebas-neue',
    label: 'Bebas Neue (Tall Headline)',
    weight: '400',
    stack: '"Bebas Neue", "Hind Siliguri", "Noto Sans Bengali", sans-serif',
    loadSpec: '400 48px "Bebas Neue"',
  },
  {
    id: 'oswald',
    label: 'Oswald (Modern Condensed)',
    weight: '700',
    stack: '"Oswald", "Hind Siliguri", "Noto Sans Bengali", sans-serif',
    loadSpec: '700 48px "Oswald"',
  },
  {
    id: 'poppins',
    label: 'Poppins (Clean Geometric)',
    weight: '800',
    stack: '"Poppins", "Hind Siliguri", "Noto Sans Bengali", sans-serif',
    loadSpec: '800 48px "Poppins"',
  },
];

export function getTitleFontConfig(fontId?: TitleFontId): FontChoice {
  return FONT_CHOICES.find((f) => f.id === fontId) || FONT_CHOICES[0];
}

export interface TextStylePreset {
  id: TextStylePresetId;
  label: string;
  titleFont: TitleFontId;
  titleColor: string;
  outlineColor: string;
  outlineWidth: number;
  titleSize: number;
  titleGlowColor?: string;
}

export const TEXT_STYLE_PRESETS: TextStylePreset[] = [
  {
    id: 'bold-pop',
    label: 'Bold Pop',
    titleFont: 'anton',
    titleColor: '#FFD400',
    outlineColor: '#000000',
    outlineWidth: 9,
    titleSize: 1.06,
  },
  {
    id: 'clean-modern',
    label: 'Clean Modern',
    titleFont: 'poppins',
    titleColor: '#FFFFFF',
    outlineColor: '#0f172a',
    outlineWidth: 6,
    titleSize: 1.0,
  },
  {
    id: 'neon-glow',
    label: 'Neon Glow',
    titleFont: 'oswald',
    titleColor: '#22d3ee',
    outlineColor: '#090d16',
    outlineWidth: 7,
    titleSize: 1.04,
    titleGlowColor: 'rgba(34, 211, 238, 0.72)',
  },
  {
    id: 'bangla-bold',
    label: 'Bangla Bold',
    titleFont: 'hind-siliguri',
    titleColor: '#FFD400',
    outlineColor: '#000000',
    outlineWidth: 8,
    titleSize: 1.05,
  },
  {
    id: 'outline-heavy',
    label: 'Outline Heavy',
    titleFont: 'bebas-neue',
    titleColor: '#FFFFFF',
    outlineColor: '#000000',
    outlineWidth: 13,
    titleSize: 1.08,
  },
];

export const CANVAS_DIMENSIONS: Record<string, { width: number; height: number }> = {
  '16:9': { width: 1280, height: 720 },
  '1:1': { width: 1080, height: 1080 },
  '9:16': { width: 720, height: 1280 },
  '4:3': { width: 1280, height: 960 },
  '2:1': { width: 1280, height: 640 },
  '3:2': { width: 1200, height: 800 },
};

export function getCanvasDimensions(aspectRatio: string): { width: number; height: number } {
  return CANVAS_DIMENSIONS[aspectRatio] || CANVAS_DIMENSIONS['16:9'];
}

export interface CompositionTemplate {
  id: AutoTemplateId;
  label: string;
  personSide: 'right';
  personX: number;
  personY: number;
  personBaseSize: number;
  titleX: number;
  titleY: number;
  titleWithBadgeY: number;
  badgeX: number;
  badgeY: number;
  hookTarget: { x: number; y: number };
  titleColor: string;
  outlineColor: string;
  outlineWidth: number;
  badgeColor: string;
  personOutlineColor: string;
  personShadowStrength: number;
  bgPropsHint: string;
  emptyZones: string[];
}

export const COMPOSITION_TEMPLATES: Record<AutoTemplateId, CompositionTemplate> = {
  finance: {
    id: 'finance',
    label: 'Finance & Investing',
    personSide: 'right',
    personX: 0.79,
    personY: 0.68,
    personBaseSize: 0.78,
    titleX: 0.29,
    titleY: 0.52,
    titleWithBadgeY: 0.57,
    badgeX: 0.22,
    badgeY: 0.17,
    hookTarget: { x: 0.66, y: 0.44 },
    titleColor: '#FFD400',
    outlineColor: '#000000',
    outlineWidth: 8,
    badgeColor: '#16a34a',
    personOutlineColor: '#ffffff',
    personShadowStrength: 58,
    bgPropsHint: 'Rising candlestick chart without labels, gold coins, upward arrow, building blocks without letters',
    emptyZones: ['left-55-title-zone', 'right-person-foreground', 'bottom-right-duration-corner'],
  },
  tech: {
    id: 'tech',
    label: 'Tech & AI',
    personSide: 'right',
    personX: 0.79,
    personY: 0.68,
    personBaseSize: 0.78,
    titleX: 0.29,
    titleY: 0.51,
    titleWithBadgeY: 0.56,
    badgeX: 0.22,
    badgeY: 0.16,
    hookTarget: { x: 0.65, y: 0.45 },
    titleColor: '#FFFFFF',
    outlineColor: '#020617',
    outlineWidth: 8,
    badgeColor: '#0284c7',
    personOutlineColor: '#ffffff',
    personShadowStrength: 55,
    bgPropsHint: 'Sleek smartphone/laptop light wave, glass circuit prism, camera lens',
    emptyZones: ['left-55-title-zone', 'right-person-foreground', 'bottom-right-duration-corner'],
  },
  gaming: {
    id: 'gaming',
    label: 'Gaming & Esports',
    personSide: 'right',
    personX: 0.79,
    personY: 0.68,
    personBaseSize: 0.79,
    titleX: 0.29,
    titleY: 0.52,
    titleWithBadgeY: 0.57,
    badgeX: 0.22,
    badgeY: 0.17,
    hookTarget: { x: 0.66, y: 0.43 },
    titleColor: '#FFD400',
    outlineColor: '#090d16',
    outlineWidth: 9,
    badgeColor: '#7c3aed',
    personOutlineColor: '#ffffff',
    personShadowStrength: 62,
    bgPropsHint: 'Wireless game controller, angled mechanical keyboard, atmospheric arena depth',
    emptyZones: ['left-55-title-zone', 'right-person-foreground', 'bottom-right-duration-corner'],
  },
  food: {
    id: 'food',
    label: 'Cooking & Food',
    personSide: 'right',
    personX: 0.80,
    personY: 0.68,
    personBaseSize: 0.76,
    titleX: 0.29,
    titleY: 0.51,
    titleWithBadgeY: 0.56,
    badgeX: 0.22,
    badgeY: 0.16,
    hookTarget: { x: 0.64, y: 0.47 },
    titleColor: '#FFFFFF',
    outlineColor: '#1c1917',
    outlineWidth: 8,
    badgeColor: '#ea580c',
    personOutlineColor: '#ffffff',
    personShadowStrength: 55,
    bgPropsHint: 'Steaming artisanal dish bowl, wooden chopping board with herbs, copper cookware',
    emptyZones: ['left-55-title-zone', 'right-person-foreground', 'bottom-right-duration-corner'],
  },
  education: {
    id: 'education',
    label: 'Education & Study',
    personSide: 'right',
    personX: 0.79,
    personY: 0.68,
    personBaseSize: 0.77,
    titleX: 0.29,
    titleY: 0.51,
    titleWithBadgeY: 0.56,
    badgeX: 0.22,
    badgeY: 0.17,
    hookTarget: { x: 0.65, y: 0.45 },
    titleColor: '#FFD400',
    outlineColor: '#0f172a',
    outlineWidth: 8,
    badgeColor: '#0d9488',
    personOutlineColor: '#ffffff',
    personShadowStrength: 55,
    bgPropsHint: 'Unmarked hardcover books, open blank notebook with pen, warm desk lamp',
    emptyZones: ['left-55-title-zone', 'right-person-foreground', 'bottom-right-duration-corner'],
  },
  lifestyle: {
    id: 'lifestyle',
    label: 'Vlog, Travel & Health',
    personSide: 'right',
    personX: 0.78,
    personY: 0.68,
    personBaseSize: 0.78,
    titleX: 0.29,
    titleY: 0.51,
    titleWithBadgeY: 0.56,
    badgeX: 0.22,
    badgeY: 0.16,
    hookTarget: { x: 0.65, y: 0.45 },
    titleColor: '#FFFFFF',
    outlineColor: '#0f172a',
    outlineWidth: 8,
    badgeColor: '#16a34a',
    personOutlineColor: '#ffffff',
    personShadowStrength: 54,
    bgPropsHint: 'Golden-hour scenic horizon, travel camera/ceramic mug, soft botanical foliage',
    emptyZones: ['left-55-title-zone', 'right-person-foreground', 'bottom-right-duration-corner'],
  },
  general: {
    id: 'general',
    label: 'General, News & Business',
    personSide: 'right',
    personX: 0.79,
    personY: 0.68,
    personBaseSize: 0.78,
    titleX: 0.29,
    titleY: 0.52,
    titleWithBadgeY: 0.57,
    badgeX: 0.22,
    badgeY: 0.17,
    hookTarget: { x: 0.66, y: 0.45 },
    titleColor: '#FFD400',
    outlineColor: '#000000',
    outlineWidth: 8,
    badgeColor: '#16a34a',
    personOutlineColor: '#ffffff',
    personShadowStrength: 56,
    bgPropsHint: 'Topic-matched concrete physical objects around edges and centre-right',
    emptyZones: ['left-55-title-zone', 'right-person-foreground', 'bottom-right-duration-corner'],
  },
};

const TEMPLATE_KEYWORDS: Array<{ id: AutoTemplateId; keywords: string[] }> = [
  {
    id: 'general',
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
  },
];

function matchTemplateInText(text: string | undefined): AutoTemplateId | null {
  if (!text || typeof text !== 'string') return null;
  const lower = text.toLowerCase();
  for (const group of TEMPLATE_KEYWORDS) {
    for (const kw of group.keywords) {
      if (/^[a-z0-9\s-]+$/.test(kw)) {
        const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        if (new RegExp(`\\b${escaped}\\b`, 'i').test(lower)) {
          return group.id;
        }
      } else if (lower.includes(kw.toLowerCase())) {
        return group.id;
      }
    }
  }
  return null;
}

export function resolveAutoTemplate(
  params: Pick<GenerationParams, 'videoTitle' | 'niche' | 'customInstruction'>
): CompositionTemplate {
  // Semantic priority: videoTitle -> niche -> customInstruction -> general fallback
  const id =
    matchTemplateInText(params.videoTitle) ||
    matchTemplateInText(params.niche) ||
    matchTemplateInText(params.customInstruction) ||
    'general';
  return COMPOSITION_TEMPLATES[id];
}

export interface AutoComposeOptions {
  hasPerson?: boolean;
  personAspectRatio?: number; // naturalWidth / naturalHeight
  variationIndex?: number;
  baseEditor?: EditorState;
}

export function autoComposeEditorState(
  params: Pick<
    GenerationParams,
    | 'videoTitle'
    | 'thumbnailText'
    | 'badgeText'
    | 'customInstruction'
    | 'noText'
    | 'aspectRatio'
    | 'strategy'
    | 'visualHook'
    | 'niche'
  >,
  options: AutoComposeOptions = {}
): EditorState {
  const tpl = resolveAutoTemplate(params);
  const dims = getCanvasDimensions(params.aspectRatio);
  const isPortrait = dims.height > dims.width;
  const isSquare = dims.width === dims.height;
  const hasBadge = Boolean(!params.noText && params.badgeText.trim());
  const titleWords = params.thumbnailText.trim().split(/\s+/).filter(Boolean).length;
  const hasPerson = Boolean(options.hasPerson);
  const variationStep = (options.variationIndex ?? 0) % 3;

  // Deterministic subtle template-consistent variation for Regenerate / 3 variations
  const yShift = variationStep === 1 ? -0.018 : variationStep === 2 ? 0.016 : 0;
  const xShift = variationStep === 1 ? 0.012 : variationStep === 2 ? -0.01 : 0;
  const titleRot =
    variationStep === 1 ? -1.5 : variationStep === 2 ? 1.5 : 0;

  // Person transform: ~35-40% width on right, height capped ~62-70% for headshots, anchored bottom-right with headroom
  let personSize = tpl.personBaseSize;
  if (options.personAspectRatio && options.personAspectRatio > 0) {
    // Slightly tune size if headshot is extra wide or extra tall so it lands smoothly in 35-40% width / 62-70% height
    if (options.personAspectRatio > 1.05) {
      personSize = Math.min(0.84, tpl.personBaseSize + 0.03);
    } else if (options.personAspectRatio < 0.68) {
      personSize = Math.max(0.74, tpl.personBaseSize - 0.02);
    }
  }
  if (variationStep === 1) personSize = Math.min(0.84, personSize + 0.02);
  if (variationStep === 2) personSize = Math.max(0.73, personSize - 0.02);

  const personTransform: ElementTransform = isPortrait
    ? {
        x: Math.min(0.68, Math.max(0.45, 0.56 + xShift)),
        y: 0.72,
        size: Math.max(0.70, personSize - 0.03),
        rotation: 0,
      }
    : {
        x: Math.min(0.83, Math.max(0.75, tpl.personX + xShift)),
        y: tpl.personY,
        size: Number(personSize.toFixed(2)),
        rotation: 0,
      };

  // Title transform: left zone (or upper third on 9:16 portrait), clear of person & 5% safe guides
  const baseTitleY = hasBadge ? tpl.titleWithBadgeY : tpl.titleY;
  const titleScaleByLength =
    titleWords <= 3 ? 1.06 : titleWords <= 5 ? 1.0 : titleWords <= 8 ? 0.94 : 0.88;

  const titleTransform: ElementTransform = isPortrait
    ? {
        x: 0.5,
        y: hasBadge ? 0.28 + yShift : 0.22 + yShift,
        size: Number(titleScaleByLength.toFixed(2)),
        rotation: titleRot,
      }
    : {
        x: hasPerson ? tpl.titleX : isSquare ? 0.34 : 0.31,
        y: Math.min(0.64, Math.max(0.36, baseTitleY + yShift)),
        size: Number(titleScaleByLength.toFixed(2)),
        rotation: titleRot,
      };

  // Badge transform: upper-left (or top-center on portrait), clear of title & bottom-right duration corner
  const badgeTransform: ElementTransform = isPortrait
    ? {
        x: 0.5,
        y: 0.10,
        size: 0.96,
        rotation: 0,
      }
    : {
        x: tpl.badgeX,
        y: Math.max(0.11, Math.min(0.24, tpl.badgeY + yShift * 0.5)),
        size: 0.96,
        rotation: 0,
      };

  // Hook target inside 5% safe guides & clear of bottom-right YouTube duration corner
  const hookTarget = isPortrait
    ? { x: 0.56, y: 0.58 }
    : {
        x: Math.min(0.84, Math.max(0.56, tpl.hookTarget.x + xShift)),
        y: Math.min(0.66, Math.max(0.26, tpl.hookTarget.y + yShift)),
      };

  // FOMO strategy gets a crisp urgency accent if template uses neutral white badge
  const badgeColor =
    params.strategy === 'fomo' && tpl.id === 'general' ? '#dc2626' : tpl.badgeColor;

  const base = options.baseEditor;
  const keepPresetColors = Boolean(base?.textStylePreset);
  const titleFont = base?.titleFont ?? 'hind-siliguri';
  return {
    selectedElement: base?.selectedElement || 'title',
    title: titleTransform,
    badge: badgeTransform,
    person: personTransform,
    titleColor: keepPresetColors && base ? base.titleColor : tpl.titleColor,
    outlineColor: keepPresetColors && base ? base.outlineColor : tpl.outlineColor,
    outlineWidth: keepPresetColors && base ? base.outlineWidth : tpl.outlineWidth,
    titleFont,
    textStylePreset: base?.textStylePreset,
    titleGlowColor: base?.titleGlowColor,
    badgeColor,
    bgBlur: base?.bgBlur ?? 0,
    bgBrightness: base?.bgBrightness ?? 100,
    bgFit: base?.bgFit ?? 'fill',
    showSafeGuides: base?.showSafeGuides ?? true,
    personCutoutEnabled: base?.personCutoutEnabled ?? true,
    personOutlineColor: tpl.personOutlineColor,
    personOutlineWidth: base?.personOutlineWidth ?? 4,
    personShadowStrength: tpl.personShadowStrength,
    autoTemplate: tpl.id,
    hookTarget,
  };
}

export function createDefaultEditorState(): EditorState {
  return {
    selectedElement: 'title',
    title: { x: 0.29, y: 0.52, size: 1.0, rotation: 0 },
    badge: { x: 0.22, y: 0.17, size: 0.96, rotation: 0 },
    person: { x: 0.79, y: 0.68, size: 0.78, rotation: 0 },
    titleColor: '#FFD400',
    outlineColor: '#000000',
    outlineWidth: 8,
    titleFont: 'hind-siliguri',
    badgeColor: '#16a34a',
    bgBlur: 0,
    bgBrightness: 100,
    bgFit: 'fill',
    showSafeGuides: true,
    personCutoutEnabled: true,
    personOutlineColor: '#ffffff',
    personOutlineWidth: 4,
    personShadowStrength: 56,
    autoTemplate: 'general',
    hookTarget: { x: 0.66, y: 0.45 },
  };
}

export async function ensureOverlayFontsLoaded(): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  try {
    await Promise.all([
      ...FONT_CHOICES.map((f) => document.fonts.load(f.loadSpec)),
      document.fonts.load('700 32px "Noto Sans Bengali"'),
      document.fonts.ready,
    ]);
  } catch {
    // Font loading fallback if offline or blocked
  }
}

export interface ElementBox {
  id: EditorElementId;
  cx: number;
  cy: number;
  width: number;
  height: number;
  rotation: number;
}

export interface RenderResult {
  boxes: ElementBox[];
  isTextTooSmall: boolean;
  contrastAdjusted: boolean;
  clutterTrimmedHook: boolean;
}

function getRotatedBounds(w: number, h: number, rotationDeg: number): { bw: number; bh: number } {
  const rad = (rotationDeg * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  return {
    bw: w * cos + h * sin,
    bh: w * sin + h * cos,
  };
}

function clampCenter(
  transform: ElementTransform,
  boxW: number,
  boxH: number,
  canvasW: number,
  canvasH: number,
  minPadRatio = 0
): { cx: number; cy: number } {
  const { bw, bh } = getRotatedBounds(boxW, boxH, transform.rotation);
  const padX = canvasW * minPadRatio;
  const padY = canvasH * minPadRatio;
  const halfW = Math.min(canvasW / 2, bw / 2 + padX);
  const halfH = Math.min(canvasH / 2, bh / 2 + padY);
  const rawCx = transform.x * canvasW;
  const rawCy = transform.y * canvasH;
  return {
    cx: Math.max(halfW, Math.min(canvasW - halfW, rawCx)),
    cy: Math.max(halfH, Math.min(canvasH - halfH, rawCy)),
  };
}

function keepOutOfDurationCorner(
  cx: number,
  cy: number,
  boxW: number,
  boxH: number,
  rotationDeg: number,
  canvasW: number,
  canvasH: number
): { cx: number; cy: number } {
  // YouTube duration badge occupies roughly bottom-right x >= 78%, y >= 80%
  const { bw, bh } = getRotatedBounds(boxW, boxH, rotationDeg);
  const safeMinY = canvasH * 0.05 + bh / 2;
  const durationLeft = canvasW * 0.78;
  const durationTop = canvasH * 0.80;
  const rightEdge = cx + bw / 2;
  const bottomEdge = cy + bh / 2;

  if (rightEdge > durationLeft && bottomEdge > durationTop) {
    const liftedY = Math.max(safeMinY, durationTop - bh / 2 - 4);
    return { cx, cy: liftedY };
  }
  return { cx, cy };
}

function splitGraphemes(text: string): string[] {
  const IntlAny = Intl as unknown as {
    Segmenter?: new (
      locale: string,
      opts: { granularity: string }
    ) => { segment: (s: string) => Iterable<{ segment: string }> };
  };
  if (typeof Intl !== 'undefined' && IntlAny.Segmenter) {
    const segmenter = new IntlAny.Segmenter('bn', { granularity: 'grapheme' });
    return Array.from(segmenter.segment(text), (s) => s.segment);
  }
  return Array.from(text);
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): { lines: string[]; maxLineWidth: number } {
  const paragraphs = text.split(/\r?\n/);
  const lines: string[] = [];
  let maxLineWidth = 0;

  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;

    let current = '';
    for (const word of words) {
      const testLine = current ? `${current} ${word}` : word;
      const testW = ctx.measureText(testLine).width;
      if (testW <= maxWidth || !current) {
        if (ctx.measureText(word).width > maxWidth && !current) {
          let chunk = '';
          for (const g of splitGraphemes(word)) {
            const nextChunk = chunk + g;
            if (ctx.measureText(nextChunk).width > maxWidth && chunk) {
              lines.push(chunk);
              maxLineWidth = Math.max(maxLineWidth, ctx.measureText(chunk).width);
              chunk = g;
            } else {
              chunk = nextChunk;
            }
          }
          current = chunk;
        } else {
          current = testLine;
        }
      } else {
        lines.push(current);
        maxLineWidth = Math.max(maxLineWidth, ctx.measureText(current).width);
        current = word;
      }
    }
    if (current) {
      lines.push(current);
      maxLineWidth = Math.max(maxLineWidth, ctx.measureText(current).width);
    }
  }

  return { lines, maxLineWidth };
}

function fitTitleLayout(
  ctx: CanvasRenderingContext2D,
  text: string,
  sizeMultiplier: number,
  canvasW: number,
  canvasH: number,
  hasPerson: boolean,
  fontChoice: FontChoice
) {
  const safeW = canvasW * 0.90; // stays inside 5% left + 5% right safe guides
  const safeH = canvasH * 0.84; // stays inside 5% top + bottom + duration margin
  const isPortrait = canvasH > canvasW;

  // Keep title comfortably inside the left zone when a person is on the right
  const baseBlockRatio = isPortrait ? 0.84 : hasPerson ? 0.48 : 0.54;
  const targetMaxWidth = Math.min(
    safeW,
    canvasW * baseBlockRatio * Math.max(0.82, Math.min(1.4, sizeMultiplier))
  );

  const wordCount = text.trim().split(/\s+/).filter(Boolean).length;
  const charCount = splitGraphemes(text.trim()).length;
  const lengthScale =
    wordCount <= 3 && charCount <= 18
      ? 0.142
      : wordCount <= 5 && charCount <= 30
        ? 0.125
        : wordCount <= 8
          ? 0.105
          : 0.088;

  const maxFontSize = Math.round(Math.min(canvasW, canvasH) * lengthScale * sizeMultiplier);
  let fontSize = Math.max(24, maxFontSize);
  let lines: string[] = [text];
  let maxLineWidth = 0;
  let lineHeight = fontSize * 1.15;

  // Target <= 3 lines first down to 24px, then allow wrapping further only if needed
  while (fontSize >= 24) {
    ctx.font = `${fontChoice.weight} ${fontSize}px ${fontChoice.stack}`;
    const wrapped = wrapLines(ctx, text, targetMaxWidth);
    lines = wrapped.lines;
    maxLineWidth = wrapped.maxLineWidth;
    lineHeight = fontSize * 1.15;
    const totalH = lines.length * lineHeight;
    if (lines.length <= 3 && maxLineWidth <= targetMaxWidth && maxLineWidth <= safeW && totalH <= safeH) {
      break;
    }
    fontSize -= 2;
  }

  if (fontSize < 24) {
    fontSize = 24;
    while (fontSize >= 18) {
      ctx.font = `${fontChoice.weight} ${fontSize}px ${fontChoice.stack}`;
      const wrapped = wrapLines(ctx, text, targetMaxWidth);
      lines = wrapped.lines;
      maxLineWidth = wrapped.maxLineWidth;
      lineHeight = fontSize * 1.15;
      const totalH = lines.length * lineHeight;
      if (maxLineWidth <= safeW && totalH <= safeH) {
        break;
      }
      fontSize -= 2;
    }
  }

  const paddingX = 16;
  const paddingY = 12;
  const boxW = Math.min(safeW, Math.max(80, maxLineWidth + paddingX * 2));
  const boxH = Math.max(lineHeight + paddingY * 2, lines.length * lineHeight + paddingY * 2);
  const minReadableSize = Math.round(Math.min(canvasW, canvasH) * 0.044);

  return {
    fontSize,
    lines,
    lineHeight,
    boxW,
    boxH,
    isTextTooSmall: fontSize < minReadableSize,
  };
}

function hexToRelativeLuminance(hex: string): number {
  const cleaned = hex.replace('#', '').trim();
  const normalized =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((c) => c + c)
          .join('')
      : cleaned;
  if (!/^[0-9a-fA-F]{6}$/.test(normalized)) return 0.85;
  const r = parseInt(normalized.slice(0, 2), 16) / 255;
  const g = parseInt(normalized.slice(2, 4), 16) / 255;
  const b = parseInt(normalized.slice(4, 6), 16) / 255;
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

interface ZoneLuminanceSample {
  avgLum: number;
  p85Lum: number;
}

function sampleZoneLuminance(
  ctx: CanvasRenderingContext2D,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
  canvasW: number,
  canvasH: number
): ZoneLuminanceSample | null {
  try {
    const x = Math.max(0, Math.min(canvasW - 2, Math.round(rx)));
    const y = Math.max(0, Math.min(canvasH - 2, Math.round(ry)));
    const w = Math.max(2, Math.min(canvasW - x, Math.round(rw)));
    const h = Math.max(2, Math.min(canvasH - y, Math.round(rh)));
    const data = ctx.getImageData(x, y, w, h).data;
    const cols = 10;
    const rows = 6;
    const lums: number[] = [];

    for (let r = 0; r < rows; r++) {
      const py = Math.min(h - 1, Math.floor(((r + 0.5) / rows) * h));
      for (let c = 0; c < cols; c++) {
        const px = Math.min(w - 1, Math.floor(((c + 0.5) / cols) * w));
        const idx = (py * w + px) * 4;
        const lum =
          (0.2126 * data[idx] + 0.7152 * data[idx + 1] + 0.0722 * data[idx + 2]) / 255;
        lums.push(lum);
      }
    }

    if (lums.length === 0) return null;
    lums.sort((a, b) => a - b);
    const sum = lums.reduce((acc, v) => acc + v, 0);
    const p85Idx = Math.min(lums.length - 1, Math.floor(lums.length * 0.85));
    return {
      avgLum: sum / lums.length,
      p85Lum: lums[p85Idx],
    };
  } catch {
    return null;
  }
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawVisualHook(
  ctx: CanvasRenderingContext2D,
  hook: string | undefined,
  canvasW: number,
  canvasH: number,
  hookTarget?: { x: number; y: number }
) {
  if (!hook || hook === 'none') return;

  // Enforce 5% safe zone & keep bottom-right YouTube duration corner clear (x>0.78, y>0.78)
  const rawTx = hookTarget?.x ?? 0.66;
  const rawTy = hookTarget?.y ?? 0.45;
  const tx = Math.max(0.12, Math.min(0.86, rawTx));
  const ty = Math.max(0.12, Math.min(tx > 0.74 ? 0.72 : 0.76, rawTy));

  if (hook === 'glow') {
    ctx.save();
    const gx = canvasW * Math.min(0.82, tx + 0.08);
    const gy = canvasH * Math.min(0.68, ty + 0.04);
    const radius = Math.min(canvasW, canvasH) * 0.42;
    const grad = ctx.createRadialGradient(gx, gy, radius * 0.08, gx, gy, radius);
    grad.addColorStop(0, 'rgba(250, 204, 21, 0.38)');
    grad.addColorStop(0.5, 'rgba(22, 163, 74, 0.20)');
    grad.addColorStop(1, 'rgba(22, 163, 74, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvasW, canvasH);
    ctx.restore();
    return;
  }

  if (hook === 'circle') {
    ctx.save();
    const cx = canvasW * Math.min(0.80, tx + 0.05);
    const cy = canvasH * Math.min(0.62, ty);
    const rx = Math.min(canvasW, canvasH) * 0.19;
    const ry = rx * 0.92;
    // Clamp circle inside 5% safe guides & clear of bottom-right duration corner
    const clampedCx = Math.max(canvasW * 0.06 + rx, Math.min(canvasW * 0.93 - rx, cx));
    const clampedCy = Math.max(canvasH * 0.06 + ry, Math.min(canvasH * 0.78 - ry, cy));

    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 12;
    ctx.lineWidth = Math.max(6, Math.round(Math.min(canvasW, canvasH) * 0.011));
    ctx.strokeStyle = '#ef4444';
    ctx.beginPath();
    ctx.ellipse(clampedCx, clampedCy, rx, ry, -0.08, 0, Math.PI * 2);
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.lineWidth = Math.max(2, Math.round(Math.min(canvasW, canvasH) * 0.004));
    ctx.strokeStyle = '#facc15';
    ctx.beginPath();
    ctx.ellipse(clampedCx, clampedCy, rx + 5, ry + 5, -0.08, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (hook === 'arrow') {
    ctx.save();
    const scale = Math.min(canvasW, canvasH) / 720;
    const isPortrait = canvasH > canvasW;
    const startX = canvasW * (isPortrait ? 0.36 : 0.46);
    const startY = canvasH * (isPortrait ? 0.42 : 0.66);
    const endX = canvasW * Math.min(0.84, tx);
    const endY = canvasH * Math.min(0.68, ty);
    const ctrlX = (startX + endX) / 2;
    const ctrlY = Math.min(startY, endY) - 24 * scale;

    ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
    ctx.shadowBlur = 12 * scale;
    ctx.shadowOffsetY = 4 * scale;

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 20 * scale;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo(ctrlX, ctrlY, endX - 16 * scale, endY + 10 * scale);
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 12 * scale;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo(ctrlX, ctrlY, endX - 16 * scale, endY + 10 * scale);
    ctx.stroke();

    const angle = Math.atan2(endY - ctrlY, endX - ctrlX);
    const headLen = 34 * scale;
    ctx.translate(endX, endY);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(10 * scale, 0);
    ctx.lineTo(-headLen, -headLen * 0.62);
    ctx.lineTo(-headLen * 0.72, 0);
    ctx.lineTo(-headLen, headLen * 0.62);
    ctx.closePath();
    ctx.lineWidth = 5 * scale;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.fill();
    ctx.restore();
  }
}

function drawCutoutOutline(
  ctx: CanvasRenderingContext2D,
  personImage: HTMLImageElement,
  drawW: number,
  drawH: number,
  outlineColor: string,
  outlineWidth: number
) {
  if (outlineWidth <= 0) return;

  const pad = Math.ceil(outlineWidth + 4);
  const offW = Math.max(1, Math.round(drawW + pad * 2));
  const offH = Math.max(1, Math.round(drawH + pad * 2));
  const scratch = document.createElement('canvas');
  scratch.width = offW;
  scratch.height = offH;
  const sctx = scratch.getContext('2d');
  if (!sctx) return;

  sctx.drawImage(personImage, pad, pad, drawW, drawH);
  sctx.globalCompositeOperation = 'source-in';
  sctx.fillStyle = outlineColor;
  sctx.fillRect(0, 0, offW, offH);

  ctx.save();
  ctx.shadowColor = outlineColor;
  ctx.shadowBlur = Math.max(2, outlineWidth * 1.4);
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;

  const steps = 12;
  for (let i = 0; i < steps; i++) {
    const theta = (i / steps) * Math.PI * 2;
    const ox = Math.cos(theta) * outlineWidth;
    const oy = Math.sin(theta) * outlineWidth;
    ctx.drawImage(scratch, -drawW / 2 - pad + ox, -drawH / 2 - pad + oy, offW, offH);
  }
  ctx.restore();
}

export interface RenderCanvasParams {
  canvas: HTMLCanvasElement;
  aspectRatio: string;
  bgImage: HTMLImageElement | null;
  personImage: HTMLImageElement | null;
  personIsCutout: boolean;
  titleText: string;
  badgeText: string;
  noText: boolean;
  visualHook?: string;
  editor: EditorState;
}

export function renderThumbnailCanvas(params: RenderCanvasParams): RenderResult {
  const {
    canvas,
    aspectRatio,
    bgImage,
    personImage,
    personIsCutout,
    titleText,
    badgeText,
    noText,
    visualHook,
    editor,
  } = params;

  const { width: canvasW, height: canvasH } = getCanvasDimensions(aspectRatio);
  if (canvas.width !== canvasW) canvas.width = canvasW;
  if (canvas.height !== canvasH) canvas.height = canvasH;

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return {
      boxes: [],
      isTextTooSmall: false,
      contrastAdjusted: false,
      clutterTrimmedHook: false,
    };
  }

  ctx.clearRect(0, 0, canvasW, canvasH);
  const boxes: ElementBox[] = [];

  // 1. Background layer (blur & brightness applied ONLY here)
  ctx.save();
  const filters: string[] = [];
  if (editor.bgBlur > 0) filters.push(`blur(${editor.bgBlur}px)`);
  if (editor.bgBrightness !== 100) filters.push(`brightness(${editor.bgBrightness}%)`);
  ctx.filter = filters.length > 0 ? filters.join(' ') : 'none';

  const bleed = editor.bgBlur * 2;

  if (bgImage && bgImage.naturalWidth > 0 && bgImage.naturalHeight > 0) {
    if (editor.bgFit === 'fit') {
      const coverScale = Math.max(
        (canvasW + bleed * 2) / bgImage.naturalWidth,
        (canvasH + bleed * 2) / bgImage.naturalHeight
      );
      const cw = bgImage.naturalWidth * coverScale;
      const ch = bgImage.naturalHeight * coverScale;
      ctx.save();
      ctx.filter = `blur(${Math.max(18, editor.bgBlur + 14)}px) brightness(${Math.round(
        editor.bgBrightness * 0.55
      )}%)`;
      ctx.drawImage(bgImage, (canvasW - cw) / 2, (canvasH - ch) / 2, cw, ch);
      ctx.restore();

      const containScale = Math.min(
        canvasW / bgImage.naturalWidth,
        canvasH / bgImage.naturalHeight
      );
      const fw = bgImage.naturalWidth * containScale;
      const fh = bgImage.naturalHeight * containScale;
      ctx.drawImage(bgImage, (canvasW - fw) / 2, (canvasH - fh) / 2, fw, fh);
    } else {
      const scale = Math.max(
        (canvasW + bleed * 2) / bgImage.naturalWidth,
        (canvasH + bleed * 2) / bgImage.naturalHeight
      );
      const dw = bgImage.naturalWidth * scale;
      const dh = bgImage.naturalHeight * scale;
      ctx.drawImage(bgImage, (canvasW - dw) / 2, (canvasH - dh) / 2, dw, dh);
    }
  } else {
    const grad = ctx.createLinearGradient(0, 0, canvasW, canvasH);
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(0.55, '#132a22');
    grad.addColorStop(1, '#0b1320');
    ctx.fillStyle = grad;
    ctx.fillRect(-bleed, -bleed, canvasW + bleed * 2, canvasH + bleed * 2);

    const glow = ctx.createRadialGradient(
      canvasW * 0.75,
      canvasH * 0.45,
      20,
      canvasW * 0.75,
      canvasH * 0.45,
      canvasW * 0.55
    );
    glow.addColorStop(0, 'rgba(22, 163, 74, 0.25)');
    glow.addColorStop(1, 'rgba(22, 163, 74, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, canvasW, canvasH);
  }
  ctx.restore();

  // Always reset filter before foreground elements & contrast sampling
  ctx.filter = 'none';

  // Determine foreground elements & enforce clutter limit (max 3 foreground elements total)
  const hasPerson = Boolean(personImage && personImage.naturalWidth > 0 && personImage.naturalHeight > 0);
  const cleanTitle = titleText.trim();
  const cleanBadge = badgeText.trim();
  const hasTitle = Boolean(!noText && cleanTitle);
  const hasBadge = Boolean(!noText && cleanBadge);
  const wantsHook = Boolean(visualHook && visualHook !== 'none');

  const baseForegroundSlots = (hasPerson ? 1 : 0) + (hasTitle ? 1 : 0);
  const remainingSlots = Math.max(0, 3 - baseForegroundSlots);
  const showBadge = hasBadge && remainingSlots > 0;
  const remainingAfterBadge = remainingSlots - (showBadge ? 1 : 0);
  const showHook = wantsHook && remainingAfterBadge > 0;
  const clutterTrimmedHook = wantsHook && !showHook;

  // Automatic contrast & luminance check on background (WYSIWYG preview + export)
  const isPortrait = canvasH > canvasW;
  let contrastAdjusted = false;
  let effectiveOutlineWidth = editor.outlineWidth;
  let titleShadowAlpha = 0.58;
  let minPersonShadow = 0;

  if (hasTitle || showBadge) {
    const sampleX = Math.max(0, editor.title.x * canvasW - canvasW * 0.24);
    const sampleY = Math.max(0, editor.title.y * canvasH - canvasH * 0.22);
    const sampleW = canvasW * (isPortrait ? 0.84 : 0.48);
    const sampleH = canvasH * 0.44;
    const titleZoneLum = sampleZoneLuminance(
      ctx,
      sampleX,
      sampleY,
      sampleW,
      sampleH,
      canvasW,
      canvasH
    );

    if (titleZoneLum) {
      const textLum = hexToRelativeLuminance(editor.titleColor);
      const contrastRatio =
        (Math.max(textLum, titleZoneLum.p85Lum) + 0.05) /
        (Math.min(textLum, titleZoneLum.p85Lum) + 0.05);

      const isAlreadyDark = titleZoneLum.avgLum < 0.19 && titleZoneLum.p85Lum < 0.28 && contrastRatio >= 5.0;

      if (!isAlreadyDark && (titleZoneLum.p85Lum > 0.30 || titleZoneLum.avgLum > 0.25 || contrastRatio < 4.5)) {
        contrastAdjusted = true;
        const need = Math.max(
          0,
          Math.min(1, (titleZoneLum.p85Lum - 0.24) / 0.58)
        );
        const scrimAlpha = Number((0.26 + need * 0.38).toFixed(2));

        ctx.save();
        if (isPortrait) {
          const topGrad = ctx.createLinearGradient(0, 0, 0, canvasH * 0.55);
          topGrad.addColorStop(0, `rgba(6, 10, 18, ${scrimAlpha})`);
          topGrad.addColorStop(0.68, `rgba(6, 10, 18, ${(scrimAlpha * 0.55).toFixed(2)})`);
          topGrad.addColorStop(1, 'rgba(6, 10, 18, 0)');
          ctx.fillStyle = topGrad;
          ctx.fillRect(0, 0, canvasW, canvasH * 0.55);
        } else {
          const leftGrad = ctx.createLinearGradient(0, 0, canvasW * 0.66, 0);
          leftGrad.addColorStop(0, `rgba(6, 10, 18, ${scrimAlpha})`);
          leftGrad.addColorStop(0.62, `rgba(6, 10, 18, ${(scrimAlpha * 0.62).toFixed(2)})`);
          leftGrad.addColorStop(1, 'rgba(6, 10, 18, 0)');
          ctx.fillStyle = leftGrad;
          ctx.fillRect(0, 0, canvasW * 0.68, canvasH);
        }
        ctx.restore();

        if (titleZoneLum.p85Lum > 0.44 || contrastRatio < 3.2) {
          effectiveOutlineWidth = Math.max(editor.outlineWidth, 9);
          titleShadowAlpha = 0.78;
        }
      }
    }
  }

  if (hasPerson) {
    const personZoneLum = sampleZoneLuminance(
      ctx,
      (editor.person.x - 0.18) * canvasW,
      (editor.person.y - 0.30) * canvasH,
      canvasW * 0.36,
      canvasH * 0.60,
      canvasW,
      canvasH
    );
    if (personZoneLum && personZoneLum.avgLum > 0.46) {
      contrastAdjusted = true;
      minPersonShadow = 0.65;
    }
  }

  // 2. Visual Hook layer (glow behind person; arrow/circle above person, behind text)
  if (showHook && visualHook === 'glow') {
    drawVisualHook(ctx, visualHook, canvasW, canvasH, editor.hookTarget);
  }

  // 3. Person / Subject image layer (transparent cutout or explicit framed fallback)
  if (hasPerson && personImage) {
    const maxBoxW = canvasW * (personIsCutout ? 0.50 : 0.42) * editor.person.size;
    const maxBoxH = canvasH * (personIsCutout ? 0.86 : 0.74) * editor.person.size;
    const imgScale = Math.min(
      maxBoxW / personImage.naturalWidth,
      maxBoxH / personImage.naturalHeight
    );
    const drawW = Math.min(canvasW * 0.92, personImage.naturalWidth * imgScale);
    const drawH = Math.min(canvasH * 0.94, personImage.naturalHeight * imgScale);

    const { cx, cy } = clampCenter(editor.person, drawW, drawH, canvasW, canvasH);
    const shadowAlpha = Math.max(
      minPersonShadow,
      Math.max(0, Math.min(1, editor.personShadowStrength / 100))
    );

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((editor.person.rotation * Math.PI) / 180);

    if (personIsCutout) {
      drawCutoutOutline(
        ctx,
        personImage,
        drawW,
        drawH,
        editor.personOutlineColor,
        editor.personOutlineWidth
      );

      if (shadowAlpha > 0.01) {
        ctx.shadowColor = `rgba(0, 0, 0, ${(0.55 * shadowAlpha).toFixed(2)})`;
        ctx.shadowBlur = Math.round(28 * shadowAlpha);
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = Math.round(10 * shadowAlpha);
      }
      ctx.drawImage(personImage, -drawW / 2, -drawH / 2, drawW, drawH);
    } else {
      if (shadowAlpha > 0.01) {
        ctx.shadowColor = `rgba(0, 0, 0, ${(0.5 * shadowAlpha).toFixed(2)})`;
        ctx.shadowBlur = Math.round(24 * shadowAlpha);
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = Math.round(10 * shadowAlpha);
      }
      ctx.fillStyle = 'rgba(0, 0, 0, 0.01)';
      drawRoundedRectPath(ctx, -drawW / 2, -drawH / 2, drawW, drawH, 24);
      ctx.fill();

      ctx.save();
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      drawRoundedRectPath(ctx, -drawW / 2, -drawH / 2, drawW, drawH, 24);
      ctx.clip();
      ctx.drawImage(personImage, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();

      if (editor.personOutlineWidth > 0) {
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        ctx.strokeStyle = editor.personOutlineColor;
        ctx.lineWidth = editor.personOutlineWidth;
        drawRoundedRectPath(ctx, -drawW / 2, -drawH / 2, drawW, drawH, 24);
        ctx.stroke();
      }
    }

    ctx.restore();

    boxes.push({
      id: 'person',
      cx,
      cy,
      width: drawW,
      height: drawH,
      rotation: editor.person.rotation,
    });
  }

  // Visual Hook arrow/circle above background/person, behind text overlays
  if (showHook && visualHook && visualHook !== 'glow' && visualHook !== 'none') {
    drawVisualHook(ctx, visualHook, canvasW, canvasH, editor.hookTarget);
  }

  // 4. Badge overlay layer
  if (showBadge) {
    const safeW = canvasW * 0.90;
    let badgeFontSize = Math.round(Math.min(canvasW, canvasH) * 0.044 * editor.badge.size);
    badgeFontSize = Math.max(14, badgeFontSize);

    ctx.save();
    ctx.font = `700 ${badgeFontSize}px ${OVERLAY_FONT_STACK}`;
    let textW = ctx.measureText(cleanBadge).width;
    const padX = Math.round(badgeFontSize * 0.85);
    const padY = Math.round(badgeFontSize * 0.45);
    while (textW + padX * 2 > safeW && badgeFontSize > 14) {
      badgeFontSize -= 2;
      ctx.font = `700 ${badgeFontSize}px ${OVERLAY_FONT_STACK}`;
      textW = ctx.measureText(cleanBadge).width;
    }
    const pillW = Math.min(safeW, textW + padX * 2);
    const pillH = badgeFontSize + padY * 2;
    const clampedBadge = clampCenter(editor.badge, pillW, pillH, canvasW, canvasH, 0.05);
    const { cx, cy } = keepOutOfDurationCorner(
      clampedBadge.cx,
      clampedBadge.cy,
      pillW,
      pillH,
      editor.badge.rotation,
      canvasW,
      canvasH
    );

    ctx.translate(cx, cy);
    ctx.rotate((editor.badge.rotation * Math.PI) / 180);

    ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 5;
    ctx.fillStyle = editor.badgeColor;
    drawRoundedRectPath(ctx, -pillW / 2, -pillH / 2, pillW, pillH, pillH / 2);
    ctx.fill();

    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(cleanBadge, 0, 1, pillW - padX * 1.4);
    ctx.restore();

    boxes.push({
      id: 'badge',
      cx,
      cy,
      width: pillW,
      height: pillH,
      rotation: editor.badge.rotation,
    });
  }

  // 5. Title overlay layer
  let isTextTooSmall = false;
  if (hasTitle) {
    ctx.save();
    const fontChoice = getTitleFontConfig(editor.titleFont);
    const layout = fitTitleLayout(
      ctx,
      cleanTitle,
      editor.title.size,
      canvasW,
      canvasH,
      hasPerson,
      fontChoice
    );
    isTextTooSmall = layout.isTextTooSmall;
    const clampedTitle = clampCenter(
      editor.title,
      layout.boxW,
      layout.boxH,
      canvasW,
      canvasH,
      0.05
    );
    const { cx, cy } = keepOutOfDurationCorner(
      clampedTitle.cx,
      clampedTitle.cy,
      layout.boxW,
      layout.boxH,
      editor.title.rotation,
      canvasW,
      canvasH
    );

    ctx.translate(cx, cy);
    ctx.rotate((editor.title.rotation * Math.PI) / 180);

    ctx.font = `${fontChoice.weight} ${layout.fontSize}px ${fontChoice.stack}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;

    const totalTextH = layout.lines.length * layout.lineHeight;
    const startY = -totalTextH / 2 + layout.lineHeight / 2;

    for (let i = 0; i < layout.lines.length; i++) {
      const line = layout.lines[i];
      const ly = startY + i * layout.lineHeight;

      ctx.shadowColor = editor.titleGlowColor || `rgba(0, 0, 0, ${titleShadowAlpha})`;
      ctx.shadowBlur = editor.titleGlowColor ? 24 : 14;
      ctx.shadowOffsetY = editor.titleGlowColor ? 0 : 4;

      if (effectiveOutlineWidth > 0) {
        ctx.strokeStyle = editor.outlineColor;
        ctx.lineWidth = effectiveOutlineWidth * 2;
        ctx.strokeText(line, 0, ly);
      }

      if (editor.titleGlowColor) {
        ctx.shadowColor = editor.titleGlowColor;
        ctx.shadowBlur = 18;
        ctx.shadowOffsetY = 0;
      } else {
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;
      }
      ctx.fillStyle = editor.titleColor;
      ctx.fillText(line, 0, ly);
    }
    ctx.restore();

    boxes.push({
      id: 'title',
      cx,
      cy,
      width: layout.boxW,
      height: layout.boxH,
      rotation: editor.title.rotation,
    });
  }

  return { boxes, isTextTooSmall, contrastAdjusted, clutterTrimmedHook };
}

export function hitTestElement(
  boxes: ElementBox[],
  px: number,
  py: number
): EditorElementId | null {
  for (let i = boxes.length - 1; i >= 0; i--) {
    const b = boxes[i];
    const rad = (-b.rotation * Math.PI) / 180;
    const dx = px - b.cx;
    const dy = py - b.cy;
    const localX = dx * Math.cos(rad) - dy * Math.sin(rad);
    const localY = dx * Math.sin(rad) + dy * Math.cos(rad);
    if (Math.abs(localX) <= b.width / 2 + 8 && Math.abs(localY) <= b.height / 2 + 8) {
      return b.id;
    }
  }
  return null;
}

export function exportCanvasBlob(
  canvas: HTMLCanvasElement,
  format: ExportFormat
): Promise<Blob | null> {
  if (format === 'png') {
    return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/png'));
  }

  // Opaque canvas for JPG export at quality 0.92
  const temp = document.createElement('canvas');
  temp.width = canvas.width;
  temp.height = canvas.height;
  const tctx = temp.getContext('2d');
  if (!tctx) return Promise.resolve(null);
  tctx.fillStyle = '#0f172a';
  tctx.fillRect(0, 0, temp.width, temp.height);
  tctx.drawImage(canvas, 0, 0);
  return new Promise((resolve) => temp.toBlob((blob) => resolve(blob), 'image/jpeg', 0.92));
}

export function syncPreviewCanvas(
  sourceCanvas: HTMLCanvasElement,
  targetCanvas: HTMLCanvasElement | null
): void {
  if (!targetCanvas || sourceCanvas.width === 0 || sourceCanvas.height === 0) return;
  const ctx = targetCanvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);
  ctx.drawImage(sourceCanvas, 0, 0, targetCanvas.width, targetCanvas.height);
}

const QUICK_STOPWORDS = new Set([
  'the',
  'a',
  'an',
  'and',
  'or',
  'but',
  'of',
  'in',
  'on',
  'at',
  'to',
  'for',
  'with',
  'from',
  'by',
  'about',
  'into',
  'is',
  'are',
  'was',
  'were',
  'be',
  'this',
  'that',
  'these',
  'those',
  'how',
  'why',
  'what',
  'when',
  'where',
  'who',
  'your',
  'my',
  'our',
  'you',
  'full',
  'complete',
  'guide',
  'tutorial',
  'explained',
  'video',
  'review',
  'এবং',
  'ও',
  'কিন্তু',
  'যে',
  'কিভাবে',
  'কীভাবে',
  'কেন',
  'কোন',
  'কী',
  'কি',
  'সম্পূর্ণ',
  'গাইড',
  'ভিডিও',
  'জন্য',
  'থেকে',
  'নিয়ে',
  'নিয়ে',
  'করবেন',
  'হবে',
  'হলো',
  'একটি',
  'সব',
  'এই',
]);

export function deriveQuickModeOverlay(
  videoTitle: string,
  niche?: string
): { thumbnailText: string; badgeText: string } {
  const raw = videoTitle.trim();
  if (!raw) return { thumbnailText: '', badgeText: '' };

  const hasBangla = /[\u0980-\u09FF]/.test(raw);
  const rawWords = raw
    .replace(/[|•—–:;!?.,'"“”‘’()[\]{}]/g, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter(Boolean);

  const meaningful = rawWords.filter(
    (w) => !QUICK_STOPWORDS.has(w.toLowerCase())
  );
  const chosenPool = meaningful.length >= 2 ? meaningful : rawWords;
  const picked = chosenPool.slice(0, Math.min(4, Math.max(2, chosenPool.length)));

  const formattedWords = picked.map((word) => {
    if (/[\u0980-\u09FF]/.test(word)) {
      return word;
    }
    return word.toUpperCase();
  });

  const thumbnailText = formattedWords.slice(0, 4).join(' ');

  const tpl = resolveAutoTemplate({
    videoTitle: raw,
    niche: niche || '',
    customInstruction: '',
  });
  const lower = `${raw} ${niche || ''}`.toLowerCase();
  const isMovie = /\b(avengers|doomsday|superhero|marvel|dc|movie|film|cinema|trailer|post-credit)\b/i.test(
    lower
  );

  let badgeText = '';
  if (hasBangla) {
    if (isMovie) badgeText = 'বড় টুইস্ট';
    else if (tpl.id === 'finance') badgeText = 'সতর্কতা';
    else if (tpl.id === 'tech') badgeText = 'রিভিউ';
    else if (tpl.id === 'gaming') badgeText = 'প্রো প্লে';
    else if (tpl.id === 'food') badgeText = 'সহজ রেসিপি';
    else if (tpl.id === 'education') badgeText = 'টিপস';
    else badgeText = 'নতুন ভিডিও';
  } else {
    if (isMovie) badgeText = 'EXPLAINED';
    else if (tpl.id === 'finance') badgeText = '2026 ALERT';
    else if (tpl.id === 'tech') badgeText = 'TESTED';
    else if (tpl.id === 'gaming') badgeText = 'PRO PLAY';
    else if (tpl.id === 'food') badgeText = 'EASY';
    else if (tpl.id === 'education') badgeText = 'FULL GUIDE';
    else badgeText = 'MUST WATCH';
  }

  return { thumbnailText, badgeText };
}

export interface CtrScoreInput {
  thumbnailText: string;
  badgeText: string;
  noText: boolean;
  hasCutoutPerson: boolean;
  aiPerson: boolean;
  visualHook?: string;
  titleColor: string;
  outlineColor: string;
  outlineWidth: number;
  isTextTooSmall: boolean;
}

export interface CtrScoreResult {
  score: number;
  tier: 'Strong' | 'Good' | 'Needs polish';
  tips: string[];
}

export function computeCtrScore(input: CtrScoreInput): CtrScoreResult {
  let score = 15; // Base composition credit
  const tips: string[] = [];

  const titleWords = input.thumbnailText.trim().split(/\s+/).filter(Boolean).length;
  const badgeWords = input.badgeText.trim().split(/\s+/).filter(Boolean).length;
  const hasPerson = input.hasCutoutPerson || input.aiPerson;
  const hasTitle = !input.noText && titleWords > 0;
  const hasBadge = !input.noText && badgeWords > 0;
  const hasHook = Boolean(input.visualHook && input.visualHook !== 'none');

  // 1. Overlay word count
  if (input.noText) {
    score += 12;
  } else if (titleWords >= 2 && titleWords <= 4) {
    score += 24;
  } else if (titleWords === 1 || (titleWords >= 5 && titleWords <= 6)) {
    score += 15;
    if (titleWords > 4) tips.push('Shorten overlay to 3–4 words for faster reading');
  } else if (titleWords > 6) {
    score += 5;
    tips.push('Shorten overlay to 3 words');
  } else {
    tips.push('Add 2–4 punchy overlay words');
  }

  // 2. Title / outline contrast
  if (!input.noText) {
    const titleLum = hexToRelativeLuminance(input.titleColor);
    const outLum = hexToRelativeLuminance(input.outlineColor);
    const contrast = (Math.max(titleLum, outLum) + 0.05) / (Math.min(titleLum, outLum) + 0.05);
    if (contrast >= 5.0 && input.outlineWidth >= 6) {
      score += 18;
    } else if (contrast >= 3.0 && input.outlineWidth >= 3) {
      score += 11;
      tips.push('Increase outline width to 6px+ for stronger contrast');
    } else {
      score += 4;
      tips.push('Increase outline for contrast');
    }
  } else {
    score += 10;
  }

  // 3. Badge presence & brevity
  if (!input.noText) {
    if (hasBadge && badgeWords <= 3) {
      score += 12;
    } else if (hasBadge) {
      score += 6;
      tips.push('Keep badge text to 1–2 words');
    } else {
      tips.push('Add a short badge (e.g. NEW or 2026)');
    }
  } else {
    score += 6;
  }

  // 4. AI person or cutout presence
  if (hasPerson) {
    score += 20;
  } else {
    tips.push('Turn on AI person or upload a subject photo');
  }

  // 5. Visual hook
  if (hasHook) {
    score += 10;
  } else if (!(hasPerson && hasTitle && hasBadge)) {
    tips.push('Add a visual hook (Arrow, Circle, or Glow)');
  }

  // 6. Clutter check (max 3 foreground elements)
  const rawForegroundCount =
    (hasPerson ? 1 : 0) + (hasTitle ? 1 : 0) + (hasBadge ? 1 : 0) + (hasHook ? 1 : 0);
  if (rawForegroundCount > 3) {
    score -= 7;
    tips.push('Too many foreground elements — keep either Badge or Hook');
  }

  // 7. Small-size readability
  if (!input.noText) {
    if (!input.isTextTooSmall && titleWords > 0) {
      score += 11;
    } else if (input.isTextTooSmall) {
      tips.push('Increase Title size or shorten text for mobile feed');
    }
  } else {
    score += 8;
  }

  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const tier: CtrScoreResult['tier'] =
    clamped >= 80 ? 'Strong' : clamped >= 58 ? 'Good' : 'Needs polish';

  return {
    score: clamped,
    tier,
    tips: tips.slice(0, 4),
  };
}

