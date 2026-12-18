import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  Upload,
  X,
  Loader2,
  Image as ImageIcon,
  Layout,
  Zap,
  Target,
  Download,
  Share2,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { generateThumbnail } from '../services/thumbnailService';
import { GenerationParams } from '../types';

const ASPECT_RATIO_FRAME_CLASSES: Record<string, string> = {
  '16:9': 'aspect-video',
  '1:1': 'aspect-square max-h-[520px] mx-auto',
  '9:16': 'aspect-[9/16] max-h-[560px] mx-auto',
  '4:3': 'aspect-[4/3] max-h-[520px] mx-auto',
  '2:1': 'aspect-[2/1]',
  '3:2': 'aspect-[3/2]',
};

const GenerateTool: React.FC = () => {
  const [params, setParams] = useState<GenerationParams>({
    videoTitle: '',
    thumbnailText: '',
    customInstruction: '',
    noText: false,
    aspectRatio: '16:9',
    expression: 'Intense Curiosity',
    strategy: 'curiosity',
    visualHook: 'none',
    niche: '',
    aiModel: 'cloudflare-flux-1-schnell',
    additionalImages: [],
  });

  const [showMoreOptions, setShowMoreOptions] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [shareMessage, setShareMessage] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState<{ person: boolean; ref: boolean }>({
    person: false,
    ref: false,
  });

  const personPhotoRef = useRef<HTMLInputElement>(null);
  const referencePhotoRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.title = 'Free AI Thumbnail Generator';
  }, []);

  const handleDrag = useCallback((e: React.DragEvent, type: 'person' | 'ref') => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive((prev) => ({ ...prev, [type]: true }));
    } else if (e.type === 'dragleave') {
      setDragActive((prev) => ({ ...prev, [type]: false }));
    }
  }, []);

  const processFile = (file: File, type: 'person' | 'ref') => {
    setError(null);
    const validTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      setError('Invalid file type. Please upload JPG, PNG, or WEBP.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('File too large. Maximum size is 10MB.');
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      setParams((prev) => ({
        ...prev,
        [type === 'person' ? 'personPhoto' : 'referencePhoto']: reader.result as string,
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = useCallback((e: React.DragEvent, type: 'person' | 'ref') => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive((prev) => ({ ...prev, [type]: false }));
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0], type);
    }
  }, []);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, type: 'person' | 'ref') => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0], type);
      e.target.value = '';
    }
  };

  const handleGenerate = async () => {
    if (
      !params.videoTitle.trim() &&
      !params.thumbnailText.trim() &&
      !params.customInstruction.trim()
    ) {
      setError('Please enter a video title, thumbnail text, or custom instruction.');
      return;
    }

    setIsGenerating(true);
    setError(null);
    setShareMessage(null);

    try {
      const result = await generateThumbnail(params);
      setGeneratedImage(result);
    } catch (err: any) {
      setError(err?.message || 'Image generation is busy right now. Please try again in a moment.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownload = async (): Promise<boolean> => {
    if (!generatedImage) return false;
    try {
      const response = await fetch(generatedImage);
      const blob = await response.blob();
      const extension = blob.type === 'image/png' ? 'png' : 'jpg';
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = `ai-thumbnail.${extension}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      setError(null);
      return true;
    } catch {
      setError('Could not download the generated thumbnail. Please try again.');
      return false;
    }
  };

  const handleShare = async () => {
    if (!generatedImage) return;
    setShareMessage(null);

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        const response = await fetch(generatedImage);
        const blob = await response.blob();
        const extension = blob.type === 'image/png' ? 'png' : 'jpg';
        const file = new File([blob], `ai-thumbnail.${extension}`, { type: blob.type });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: 'Free AI Thumbnail Generator',
            text: 'Check out this thumbnail I generated!',
            files: [file],
          });
        } else {
          await navigator.share({
            title: 'Free AI Thumbnail Generator',
            text: 'Check out this thumbnail I generated!',
            url: window.location.href,
          });
        }
        setError(null);
        return;
      } catch (err: any) {
        if (err?.name === 'AbortError') {
          return;
        }
      }
    }

    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(window.location.href);
        setError(null);
        setShareMessage('Link copied - share it anywhere');
        return;
      }
    } catch {
      // Fall through to download fallback
    }

    const downloaded = await handleDownload();
    if (downloaded) {
      setError(null);
      setShareMessage('Thumbnail downloaded');
    }
  };

  const wordCount = params.thumbnailText
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0).length;

  const frameAspectClass =
    ASPECT_RATIO_FRAME_CLASSES[params.aspectRatio] || ASPECT_RATIO_FRAME_CLASSES['16:9'];

  const hasAttachedReferences = Boolean(params.personPhoto || params.referencePhoto);

  return (
    <div className="max-w-[1440px] mx-auto px-4 py-6 md:py-8 flex flex-col">
      {/* Header */}
      <div className="mb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-heading font-black text-slate-900 dark:text-white tracking-tight">
            Free AI Thumbnail Generator
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Create high-converting YouTube &amp; social thumbnails in seconds — free with no account required.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* RESULT AREA (Left / Main Canvas) */}
        <div className="lg:col-span-7 flex flex-col gap-4">
          <div
            className={`w-full ${frameAspectClass} bg-slate-100 dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden relative flex items-center justify-center shadow-inner`}
          >
            {isGenerating ? (
              <div className="text-center flex flex-col items-center p-6" role="status" aria-live="polite">
                <Loader2 className="w-10 h-10 text-brand animate-spin mb-4" />
                <h2 className="text-slate-900 dark:text-white font-bold text-lg">
                  Generating your thumbnail...
                </h2>
                <div className="w-48 h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full mt-4 overflow-hidden">
                  <div className="h-full bg-brand w-1/2 animate-pulse rounded-full"></div>
                </div>
              </div>
            ) : generatedImage ? (
              <div className="w-full h-full relative group">
                <img
                  src={generatedImage}
                  className="w-full h-full object-cover"
                  alt="Generated Thumbnail"
                />
                <div className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3 backdrop-blur-sm">
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="bg-brand text-white px-5 py-2.5 rounded-xl font-bold flex items-center hover:bg-brand-hover transition-colors"
                  >
                    <Download className="w-4 h-4 mr-2" /> Download
                  </button>
                  <button
                    type="button"
                    onClick={handleGenerate}
                    className="bg-white/20 text-white px-4 py-2.5 rounded-xl font-bold flex items-center hover:bg-white/30 transition-colors"
                    aria-label="Regenerate thumbnail"
                    title="Regenerate"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleShare}
                    className="bg-white/20 text-white px-4 py-2.5 rounded-xl font-bold flex items-center hover:bg-white/30 transition-colors"
                    aria-label="Share thumbnail"
                    title="Share"
                  >
                    <Share2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="text-center p-6">
                <div className="w-16 h-16 bg-white dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4 shadow-sm">
                  <Target className="w-8 h-8 text-brand" />
                </div>
                <h2 className="text-slate-900 dark:text-white font-bold text-xl mb-2">
                  Ready to Boost Your CTR?
                </h2>
                <p className="text-slate-500 dark:text-slate-400 text-sm max-w-xs mx-auto">
                  Enter your video title and headline text, then click Generate Thumbnail.
                </p>
              </div>
            )}
          </div>

          {/* Visible Result Action Bar */}
          {generatedImage && !isGenerating && (
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Aspect ratio: {params.aspectRatio}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownload}
                  className="bg-brand text-white px-4 py-2.5 rounded-xl font-bold text-sm flex items-center hover:bg-brand-hover transition-colors"
                >
                  <Download className="w-4 h-4 mr-2" /> Download
                </button>
                <button
                  type="button"
                  onClick={handleGenerate}
                  className="bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 px-4 py-2.5 rounded-xl font-bold text-sm flex items-center hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                >
                  <RefreshCw className="w-4 h-4 mr-2" /> Regenerate
                </button>
                <button
                  type="button"
                  onClick={handleShare}
                  aria-label="Share thumbnail"
                  className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 p-2.5 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                  title="Share"
                >
                  <Share2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {shareMessage && generatedImage && !isGenerating && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center justify-between gap-2 bg-brand/10 border border-brand/20 text-brand px-4 py-2.5 rounded-xl text-xs font-bold"
            >
              <span className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                {shareMessage}
              </span>
              <button
                type="button"
                aria-label="Dismiss message"
                onClick={() => setShareMessage(null)}
                className="p-0.5 hover:opacity-75"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Uploaded Reference Previews beside the result */}
          {hasAttachedReferences && (
            <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <div className="text-xs font-bold text-slate-600 dark:text-slate-300 mb-3 flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-brand" />
                Attached Reference Images (Preview)
              </div>
              <div className="flex flex-wrap gap-3">
                {params.personPhoto && (
                  <div className="relative w-20 h-20 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700">
                    <img
                      src={params.personPhoto}
                      alt="Uploaded subject preview"
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      aria-label="Remove subject photo"
                      onClick={() => setParams((p) => ({ ...p, personPhoto: undefined }))}
                      className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-full hover:bg-red-600 transition-colors shadow"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                )}
                {params.referencePhoto && (
                  <div className="relative w-20 h-20 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700">
                    <img
                      src={params.referencePhoto}
                      alt="Uploaded reference preview"
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      aria-label="Remove reference photo"
                      onClick={() => setParams((p) => ({ ...p, referencePhoto: undefined }))}
                      className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-full hover:bg-red-600 transition-colors shadow"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* CONFIGURATION PANEL (Right) */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          {/* Essential Settings */}
          <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-4 flex items-center">
              <Layout className="w-4 h-4 mr-2 text-brand" />
              Thumbnail Essentials
            </h2>

            <div className="space-y-4">
              {/* Video Title */}
              <div>
                <label
                  htmlFor="video-title"
                  className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Video Title
                </label>
                <textarea
                  id="video-title"
                  className={`w-full p-3 bg-slate-50 dark:bg-slate-800 border rounded-xl text-sm text-slate-900 dark:text-white focus:ring-1 outline-none transition-colors min-h-[80px] resize-none ${
                    !params.videoTitle.trim() && error?.includes('enter a video title')
                      ? 'border-red-500 focus:border-red-500 focus:ring-red-500'
                      : 'border-slate-200 dark:border-slate-700 focus:border-brand focus:ring-brand'
                  }`}
                  placeholder="Describe your video topic..."
                  value={params.videoTitle}
                  maxLength={500}
                  onChange={(e) => setParams((p) => ({ ...p, videoTitle: e.target.value }))}
                />
                <div className="text-right text-[10px] text-slate-400 mt-1">
                  {params.videoTitle.length}/500
                </div>
              </div>

              {/* Thumbnail Text + No Text Toggle */}
              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label
                    htmlFor="thumbnail-text"
                    className="text-xs font-bold text-slate-700 dark:text-slate-300"
                  >
                    Thumbnail Text
                  </label>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      !params.noText && wordCount > 4
                        ? 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400'
                        : 'bg-brand/10 text-brand'
                    }`}
                  >
                    MAX 3-4 WORDS
                  </span>
                </div>
                <input
                  id="thumbnail-text"
                  type="text"
                  disabled={params.noText}
                  maxLength={120}
                  className={`w-full p-3 bg-slate-50 dark:bg-slate-800 border rounded-xl text-sm text-slate-900 dark:text-white focus:ring-1 outline-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                    !params.noText && wordCount > 4
                      ? 'border-orange-300 focus:border-orange-500 focus:ring-orange-500'
                      : 'border-slate-200 dark:border-slate-700 focus:border-brand focus:ring-brand'
                  }`}
                  placeholder={params.noText ? 'Text disabled (No Text is on)' : 'Short & Punchy...'}
                  value={params.thumbnailText}
                  onChange={(e) => setParams((p) => ({ ...p, thumbnailText: e.target.value }))}
                />
                {!params.noText && wordCount > 4 && (
                  <p className="text-[10px] text-orange-500 mt-1 flex items-center">
                    <AlertCircle className="w-3 h-3 mr-1" /> Too many words might reduce CTR.
                  </p>
                )}

                {/* No Text Toggle */}
                <div className="mt-3 flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700">
                  <label
                    htmlFor="no-text-toggle"
                    className="text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer select-none"
                  >
                    No Text (generate clean image without words)
                  </label>
                  <input
                    id="no-text-toggle"
                    type="checkbox"
                    checked={params.noText}
                    onChange={(e) => setParams((p) => ({ ...p, noText: e.target.checked }))}
                    className="h-4 w-4 accent-[#16a34a] rounded cursor-pointer"
                  />
                </div>
              </div>

              {/* Aspect Ratio */}
              <div>
                <label
                  htmlFor="aspect-ratio"
                  className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Aspect Ratio
                </label>
                <select
                  id="aspect-ratio"
                  value={params.aspectRatio}
                  onChange={(e) => setParams((p) => ({ ...p, aspectRatio: e.target.value }))}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-3 text-sm font-medium text-slate-900 dark:text-white focus:border-brand focus:ring-1 focus:ring-brand outline-none"
                >
                  <option value="16:9">YouTube Thumbnail (16:9)</option>
                  <option value="1:1">Instagram / FB Post (1:1)</option>
                  <option value="9:16">TikTok / Story / Shorts (9:16)</option>
                  <option value="4:3">Facebook / Instagram (4:3)</option>
                  <option value="2:1">Twitter / X Post (2:1)</option>
                  <option value="3:2">Professional Photo (3:2)</option>
                </select>
              </div>

              {/* Generate Button */}
              <button
                type="button"
                disabled={isGenerating}
                onClick={handleGenerate}
                className="w-full py-4 bg-brand text-white rounded-xl font-bold text-sm hover:bg-brand-hover transition-all shadow-custom flex items-center justify-center disabled:opacity-70 disabled:cursor-not-allowed mt-2"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin mr-2" /> Generating...
                  </>
                ) : (
                  <>
                    <Zap className="w-5 h-5 mr-2" /> Generate Thumbnail
                  </>
                )}
              </button>

              {error && (
                <div
                  role="alert"
                  className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl text-xs text-red-600 dark:text-red-400 flex flex-col gap-3"
                >
                  <div className="flex items-start">
                    <AlertCircle className="w-4 h-4 mr-2 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                  <div>
                    <button
                      type="button"
                      onClick={handleGenerate}
                      disabled={isGenerating}
                      className="px-3 py-1.5 bg-red-600 text-white rounded-lg font-bold hover:bg-red-700 transition-colors"
                    >
                      Retry
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Progressive Disclosure: More options (optional) */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
            <button
              type="button"
              id="more-options-toggle"
              aria-expanded={showMoreOptions}
              aria-controls="more-options-panel"
              onClick={() => setShowMoreOptions((prev) => !prev)}
              className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
            >
              <span className="text-sm font-bold text-slate-900 dark:text-white">
                More options (optional)
              </span>
              <span className="flex items-center gap-1.5 text-xs font-bold text-brand">
                {showMoreOptions ? (
                  <>
                    Hide <ChevronUp className="w-4 h-4" />
                  </>
                ) : (
                  <>
                    Show <ChevronDown className="w-4 h-4" />
                  </>
                )}
              </span>
            </button>

            {showMoreOptions && (
              <div
                id="more-options-panel"
                className="px-5 pb-5 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-5"
              >
                {/* Custom Instruction */}
                <div>
                  <label
                    htmlFor="custom-instruction"
                    className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Custom Instruction
                  </label>
                  <textarea
                    id="custom-instruction"
                    maxLength={500}
                    className="w-full p-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:border-brand focus:ring-1 focus:ring-brand outline-none transition-colors resize-y min-h-[80px]"
                    placeholder="e.g., Bright clean desk setup, soft daylight, surprised creator..."
                    value={params.customInstruction}
                    onChange={(e) =>
                      setParams((p) => ({ ...p, customInstruction: e.target.value }))
                    }
                  />
                </div>

                {/* Facial Expression */}
                <div>
                  <label
                    htmlFor="facial-expression"
                    className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Facial Expression
                  </label>
                  <select
                    id="facial-expression"
                    value={params.expression}
                    onChange={(e) => setParams((p) => ({ ...p, expression: e.target.value }))}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 text-sm text-slate-900 dark:text-white focus:border-brand focus:ring-1 focus:ring-brand outline-none"
                  >
                    <option value="Intense Curiosity">Intense Curiosity</option>
                    <option value="Confident Authority">Confident Authority</option>
                    <option value="Shocking Surprise">Shocking Surprise</option>
                    <option value="Warm Enthusiasm">Warm Enthusiasm</option>
                    <option value="Strategic Mystery">Strategic Mystery</option>
                  </select>
                </div>

                {/* Click Strategy & Visual Hook */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="click-strategy"
                      className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      Click Strategy
                    </label>
                    <select
                      id="click-strategy"
                      value={params.strategy}
                      onChange={(e) =>
                        setParams((p) => ({ ...p, strategy: e.target.value as any }))
                      }
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-900 dark:text-white focus:border-brand focus:ring-1 focus:ring-brand outline-none"
                    >
                      <option value="curiosity">Extreme Curiosity</option>
                      <option value="fomo">FOMO / Urgency</option>
                      <option value="before_after">Before &amp; After</option>
                      <option value="comparison">Comparison (Pro vs Noob)</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="visual-hook"
                      className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      Visual Hook
                    </label>
                    <select
                      id="visual-hook"
                      value={params.visualHook}
                      onChange={(e) => setParams((p) => ({ ...p, visualHook: e.target.value }))}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-900 dark:text-white focus:border-brand focus:ring-1 focus:ring-brand outline-none"
                    >
                      <option value="none">None</option>
                      <option value="arrow">Red/Yellow Arrow</option>
                      <option value="circle">Red/Yellow Circle</option>
                      <option value="glow">Magical Glow</option>
                    </select>
                  </div>
                </div>

                {/* Content Niche */}
                <div>
                  <label
                    htmlFor="content-niche"
                    className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Content Niche
                  </label>
                  <select
                    id="content-niche"
                    value={params.niche || ''}
                    onChange={(e) => setParams((p) => ({ ...p, niche: e.target.value }))}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-900 dark:text-white focus:border-brand focus:ring-1 focus:ring-brand outline-none"
                  >
                    <option value="">General Viral</option>
                    <option value="Gaming">Gaming / Esports</option>
                    <option value="Finance & Crypto">Finance &amp; Crypto</option>
                    <option value="Tech Review">Tech Review</option>
                    <option value="Vlog & Lifestyle">Vlog &amp; Lifestyle</option>
                    <option value="Educational & Documentary">Educational &amp; Documentary</option>
                    <option value="Drama & Storytime">Drama &amp; Storytime</option>
                  </select>
                </div>

                {/* AI Model (Fixed Single Option) */}
                <div>
                  <label
                    htmlFor="ai-model"
                    className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    AI Model
                  </label>
                  <select
                    id="ai-model"
                    value="cloudflare-flux-1-schnell"
                    onChange={() => {}}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-900 dark:text-white focus:border-brand focus:ring-1 focus:ring-brand outline-none"
                  >
                    <option value="cloudflare-flux-1-schnell">
                      Cloudflare FLUX.1 Schnell (Free)
                    </option>
                  </select>
                </div>

                {/* Reference / Additional Images */}
                <div className="space-y-4">
                  <div>
                    <label
                      htmlFor="person-photo-input"
                      className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      Subject / Person Image (Optional)
                    </label>
                    <div
                      onDragEnter={(e) => handleDrag(e, 'person')}
                      onDragLeave={(e) => handleDrag(e, 'person')}
                      onDragOver={(e) => handleDrag(e, 'person')}
                      onDrop={(e) => handleDrop(e, 'person')}
                      onClick={() => personPhotoRef.current?.click()}
                      className={`rounded-2xl border-2 border-dashed transition-all cursor-pointer flex flex-col items-center justify-center overflow-hidden relative py-6 ${
                        dragActive.person
                          ? 'border-brand bg-brand/5'
                          : 'border-slate-200 dark:border-slate-700 hover:border-brand bg-slate-50/30 dark:bg-slate-800/20'
                      }`}
                    >
                      {params.personPhoto ? (
                        <div className="w-36 aspect-square relative rounded-xl overflow-hidden">
                          <img
                            src={params.personPhoto}
                            className="w-full h-full object-cover"
                            alt="Subject preview"
                          />
                          <button
                            type="button"
                            aria-label="Remove subject photo"
                            onClick={(e) => {
                              e.stopPropagation();
                              setParams((p) => ({ ...p, personPhoto: undefined }));
                            }}
                            className="absolute top-2 right-2 p-1.5 bg-red-500 text-white rounded-full hover:bg-red-600 transition-colors shadow-lg"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <div className="text-center px-4">
                          <Upload className="w-7 h-7 text-slate-400/70 mx-auto mb-2" />
                          <span className="text-sm font-semibold text-brand block mb-0.5">
                            Click or drag &amp; drop subject photo
                          </span>
                          <p className="text-xs text-slate-400">JPG, PNG, WEBP (Max 10MB)</p>
                        </div>
                      )}
                      <input
                        id="person-photo-input"
                        ref={personPhotoRef}
                        type="file"
                        className="hidden"
                        accept="image/jpeg, image/png, image/webp"
                        onChange={(e) => handleFileUpload(e, 'person')}
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="reference-photo-input"
                      className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      Reference Thumbnail Image (Optional)
                    </label>
                    <div
                      onDragEnter={(e) => handleDrag(e, 'ref')}
                      onDragLeave={(e) => handleDrag(e, 'ref')}
                      onDragOver={(e) => handleDrag(e, 'ref')}
                      onDrop={(e) => handleDrop(e, 'ref')}
                      onClick={() => referencePhotoRef.current?.click()}
                      className={`rounded-2xl border-2 border-dashed transition-all cursor-pointer flex flex-col items-center justify-center overflow-hidden relative py-6 ${
                        dragActive.ref
                          ? 'border-brand bg-brand/5'
                          : 'border-slate-200 dark:border-slate-700 hover:border-brand bg-slate-50/30 dark:bg-slate-800/20'
                      }`}
                    >
                      {params.referencePhoto ? (
                        <div className="w-36 aspect-square relative rounded-xl overflow-hidden">
                          <img
                            src={params.referencePhoto}
                            className="w-full h-full object-cover"
                            alt="Reference preview"
                          />
                          <button
                            type="button"
                            aria-label="Remove reference photo"
                            onClick={(e) => {
                              e.stopPropagation();
                              setParams((p) => ({ ...p, referencePhoto: undefined }));
                            }}
                            className="absolute top-2 right-2 p-1.5 bg-red-500 text-white rounded-full hover:bg-red-600 transition-colors shadow-lg"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <div className="text-center px-4">
                          <Upload className="w-7 h-7 text-slate-400/70 mx-auto mb-2" />
                          <span className="text-sm font-semibold text-brand block mb-0.5">
                            Click or drag &amp; drop reference image
                          </span>
                          <p className="text-xs text-slate-400">JPG, PNG, WEBP (Max 10MB)</p>
                        </div>
                      )}
                      <input
                        id="reference-photo-input"
                        ref={referencePhotoRef}
                        type="file"
                        className="hidden"
                        accept="image/jpeg, image/png, image/webp"
                        onChange={(e) => handleFileUpload(e, 'ref')}
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default GenerateTool;
