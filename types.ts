export interface GenerationParams {
  videoTitle: string;
  thumbnailText: string;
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
