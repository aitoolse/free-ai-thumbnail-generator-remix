import { GenerationParams } from '../types';

export const generateThumbnail = async (params: GenerationParams): Promise<string> => {
  const response = await fetch('/api/generate-image', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      videoTitle: params.videoTitle,
      thumbnailText: params.thumbnailText,
      customInstruction: params.customInstruction,
      noText: params.noText,
      aspectRatio: params.aspectRatio,
      expression: params.expression,
      strategy: params.strategy,
      visualHook: params.visualHook,
      niche: params.niche,
      hasReferenceImages: Boolean(
        params.personPhoto || params.referencePhoto || params.additionalImages.length > 0
      ),
    }),
  });

  let data: { image?: string; error?: string } | null = null;
  try {
    data = await response.json();
  } catch {
    throw new Error('Image generation is busy right now. Please try again in a moment.');
  }

  if (!response.ok || !data?.image) {
    throw new Error(
      data?.error || 'Image generation is busy right now. Please try again in a moment.'
    );
  }

  return data.image;
};
