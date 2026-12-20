export type ExportFormat = 'png' | 'jpg';

export type AiEmotionPreset = 'Shocked' | 'Pointing' | 'Excited';

export type TitleFontId = 'hind-siliguri' | 'anton' | 'bebas-neue' | 'oswald' | 'poppins';

export type TextStylePresetId =
  | 'bold-pop'
  | 'clean-modern'
  | 'neon-glow'
  | 'bangla-bold'
  | 'outline-heavy';

export interface GenerationParams {
  videoTitle: string;
  thumbnailText: string;
  badgeText: string;
  customInstruction: string;
  noText: boolean;
  aspectRatio: string;
  aiPerson: boolean;
  aiEmotion: AiEmotionPreset;
  expression: string;
  strategy?: 'curiosity' | 'before_after' | 'comparison' | 'fomo';
  visualHook?: string;
  niche?: string;
  aiModel?: string;
  personPhoto?: string;
  referencePhoto?: string;
  referenceStyleHint?: string;
  additionalImages: string[];
}

export type EditorElementId = 'title' | 'badge' | 'person';

export type AutoTemplateId =
  | 'finance'
  | 'tech'
  | 'gaming'
  | 'food'
  | 'education'
  | 'lifestyle'
  | 'general';

export interface ElementTransform {
  x: number; // normalized 0..1 center X
  y: number; // normalized 0..1 center Y
  size: number; // scale multiplier 0.5..1.8
  rotation: number; // degrees -30..30
}

export interface EditorState {
  selectedElement: EditorElementId;
  title: ElementTransform;
  badge: ElementTransform;
  person: ElementTransform;
  titleColor: string;
  outlineColor: string;
  outlineWidth: number;
  titleFont?: TitleFontId;
  textStylePreset?: TextStylePresetId;
  titleGlowColor?: string;
  badgeColor: string;
  bgBlur: number;
  bgBrightness: number;
  bgFit: 'fill' | 'fit';
  showSafeGuides: boolean;
  personCutoutEnabled: boolean;
  personOutlineColor: string;
  personOutlineWidth: number;
  personShadowStrength: number; // 0..100
  autoTemplate?: AutoTemplateId;
  hookTarget?: { x: number; y: number };
}

export interface ThumbnailVariation {
  id: string;
  image: string;
  variationIndex?: number;
}

export interface HistoryEntry {
  id: string;
  createdAt: number;
  thumbnailPreview: string;
  backgroundImage: string | null;
  personOriginalPhoto?: string;
  personCutoutPhoto?: string;
  params: Omit<GenerationParams, 'personPhoto' | 'referencePhoto' | 'additionalImages'>;
  editor: EditorState;
}
