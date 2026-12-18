export interface GenerationParams {
  videoTitle: string;
  thumbnailText: string;
  badgeText: string;
  customInstruction: string;
  noText: boolean;
  aspectRatio: string;
  expression: string;
  strategy?: 'curiosity' | 'before_after' | 'comparison' | 'fomo';
  visualHook?: string;
  niche?: string;
  aiModel?: string;
  personPhoto?: string;
  referencePhoto?: string;
  additionalImages: string[];
}

export type EditorElementId = 'title' | 'badge' | 'person';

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
  badgeColor: string;
  bgBlur: number;
  bgBrightness: number;
  bgFit: 'fill' | 'fit';
  showSafeGuides: boolean;
}
