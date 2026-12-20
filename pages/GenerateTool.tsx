import React, { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import {
  Upload,
  X,
  Loader2,
  Image as ImageIcon,
  Layout,
  Zap,
  Download,
  Share2,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Undo2,
  Redo2,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Eye,
  History,
  UserCheck,
  TrendingUp,
} from 'lucide-react';
import { generateThumbnail } from '../services/thumbnailService';
import { removePersonBackground } from '../services/backgroundRemovalService';
import { analyzeReferenceStyle } from '../utils/referenceAnalyzer';
import {
  downscaleImageDataUrl,
  loadThumbnailHistory,
  persistThumbnailHistory,
} from '../utils/historyStorage';
import {
  AiEmotionPreset,
  EditorElementId,
  EditorState,
  ElementTransform,
  ExportFormat,
  GenerationParams,
  HistoryEntry,
  TextStylePresetId,
  ThumbnailVariation,
  TitleFontId,
} from '../types';
import {
  autoComposeEditorState,
  computeCtrScore,
  createDefaultEditorState,
  deriveQuickModeOverlay,
  ElementBox,
  ensureOverlayFontsLoaded,
  exportCanvasBlob,
  FONT_CHOICES,
  getCanvasDimensions,
  hitTestElement,
  renderThumbnailCanvas,
  syncPreviewCanvas,
  TEXT_STYLE_PRESETS,
} from '../utils/thumbnailCanvas';

interface NichePresetConfig {
  id: string;
  label: string;
  niche: string;
  strategy: GenerationParams['strategy'];
  visualHook: string;
  expression: string;
  aiEmotion: AiEmotionPreset;
  titleColor: string;
  outlineColor: string;
  badgeColor: string;
  badgeSuggestion: string;
  customInstruction: string;
}

const NICHE_PRESETS: NichePresetConfig[] = [
  {
    id: 'Movie',
    label: 'Movie',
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
  {
    id: 'Finance',
    label: 'Finance',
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
  {
    id: 'Tech',
    label: 'Tech',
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
  {
    id: 'Gaming',
    label: 'Gaming',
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
  {
    id: 'Cooking',
    label: 'Cooking',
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
  {
    id: 'Education',
    label: 'Education',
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
  {
    id: 'News',
    label: 'News',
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
  {
    id: 'Vlog',
    label: 'Vlog',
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
];

const AI_EMOTION_OPTIONS: AiEmotionPreset[] = ['Shocked', 'Pointing', 'Excited'];

const GenerateTool: React.FC = () => {
  const [params, setParams] = useState<GenerationParams>({
    videoTitle: '',
    thumbnailText: '',
    badgeText: '',
    customInstruction: '',
    noText: false,
    aspectRatio: '16:9',
    expression: 'Shocking Surprise',
    aiPerson: true,
    aiEmotion: 'Shocked',
    strategy: 'curiosity',
    visualHook: 'none',
    niche: '',
    aiModel: 'cloudflare-flux-1-schnell',
    referenceStyleHint: '',
    additionalImages: [],
  });

  const [activePreset, setActivePreset] = useState<string | null>(null);
  const badgeAutoFilledRef = useRef(false);
  const videoTitleRef = useRef<HTMLTextAreaElement>(null);

  const [editor, setEditor] = useState<EditorState>(() => createDefaultEditorState());
  const [undoStack, setUndoStack] = useState<EditorState[]>([]);
  const [redoStack, setRedoStack] = useState<EditorState[]>([]);

  const [showMoreOptions, setShowMoreOptions] = useState(false);
  const [showProTools, setShowProTools] = useState(false);
  const [exportFormat, setExportFormat] = useState<ExportFormat>('png');

  const [isGenerating, setIsGenerating] = useState(false);
  const [generationStatus, setGenerationStatus] = useState<string | null>(null);
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [variations, setVariations] = useState<ThumbnailVariation[]>([]);
  const [activeVariationId, setActiveVariationId] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [shareMessage, setShareMessage] = useState<string | null>(null);
  const [isTextTooSmall, setIsTextTooSmall] = useState(false);

  // Person cutout states
  const [personOriginalPhoto, setPersonOriginalPhoto] = useState<string | undefined>(undefined);
  const [personCutoutPhoto, setPersonCutoutPhoto] = useState<string | undefined>(undefined);
  const [personCutoutStatus, setPersonCutoutStatus] = useState<
    'idle' | 'processing' | 'ready' | 'error'
  >('idle');
  const [personCutoutProgress, setPersonCutoutProgress] = useState<string | null>(null);
  const [personCutoutError, setPersonCutoutError] = useState<string | null>(null);
  const [useOriginalPersonFallback, setUseOriginalPersonFallback] = useState(false);

  const [history, setHistory] = useState<HistoryEntry[]>(() => loadThumbnailHistory());

  const [dragActive, setDragActive] = useState<{ person: boolean; ref: boolean }>({
    person: false,
    ref: false,
  });

  const [bgImgElement, setBgImgElement] = useState<HTMLImageElement | null>(null);
  const [personImgElement, setPersonImgElement] = useState<HTMLImageElement | null>(null);
  const [fontsLoadedTick, setFontsLoadedTick] = useState(0);
  const [elementBoxes, setElementBoxes] = useState<ElementBox[]>([]);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const feedLargePreviewRef = useRef<HTMLCanvasElement>(null);
  const feedSmallPreviewRef = useRef<HTMLCanvasElement>(null);
  const boxesRef = useRef<ElementBox[]>([]);
  const dragStateRef = useRef<{
    active: boolean;
    elementId: EditorElementId;
    offsetX: number;
    offsetY: number;
    boxW: number;
    boxH: number;
    rotation: number;
  } | null>(null);

  const personPhotoRef = useRef<HTMLInputElement>(null);
  const referencePhotoRef = useRef<HTMLInputElement>(null);
  const editorRef = useRef<EditorState>(editor);
  editorRef.current = editor;
  const hasManualOverridesRef = useRef(false);
  const skipAutoEffectRef = useRef(false);
  const variationSeedRef = useRef(0);
  const paramsRef = useRef(params);
  paramsRef.current = params;
  const cutoutRequestIdRef = useRef(0);
  const sliderCoalesceRef = useRef<{ key: string; timer: number | null }>({
    key: '',
    timer: null,
  });

  const canvasDims = getCanvasDimensions(params.aspectRatio);
  const isProcessingCutout = personCutoutStatus === 'processing';
  const isBusy = isGenerating || isProcessingCutout;

  // Determine which person image source is active on canvas
  const activePersonSrc = !editor.personCutoutEnabled
    ? personOriginalPhoto
    : personCutoutPhoto || (useOriginalPersonFallback ? personOriginalPhoto : undefined);
  const activePersonIsCutout = Boolean(
    editor.personCutoutEnabled && personCutoutPhoto && activePersonSrc === personCutoutPhoto
  );

  useEffect(() => {
    document.title = 'Free AI Thumbnail Generator';
    ensureOverlayFontsLoaded().then(() => {
      setFontsLoadedTick((t) => t + 1);
    });
  }, []);

  // One-time deep-link prefill: ?title=...&overlay=...&aspect=...&niche=... (no auto-generate)
  const deepLinkAppliedRef = useRef(false);
  useEffect(() => {
    if (deepLinkAppliedRef.current || typeof window === 'undefined') return;
    deepLinkAppliedRef.current = true;

    let rawQuery = window.location.search;
    if (!rawQuery && window.location.hash.includes('?')) {
      rawQuery = window.location.hash.slice(window.location.hash.indexOf('?'));
    }
    if (!rawQuery) return;

    const sp = new URLSearchParams(rawQuery);
    const rawTitle = sp.get('title');
    const rawOverlay = sp.get('overlay');
    const rawAspect = sp.get('aspect');
    const rawNiche = sp.get('niche');

    const allowedAspects = ['16:9', '1:1', '9:16', '4:3', '2:1', '3:2'];
    const matchedAspect = rawAspect && allowedAspects.includes(rawAspect) ? rawAspect : null;
    const matchedPreset = rawNiche
      ? NICHE_PRESETS.find(
          (preset) =>
            preset.id.toLowerCase() === rawNiche.trim().toLowerCase() ||
            preset.niche.toLowerCase() === rawNiche.trim().toLowerCase()
        ) || null
      : null;

    if (rawTitle === null && rawOverlay === null && !matchedAspect && !matchedPreset) {
      return;
    }

    const nextParams: GenerationParams = {
      ...paramsRef.current,
      ...(matchedPreset
        ? {
            niche: matchedPreset.niche,
            strategy: matchedPreset.strategy,
            visualHook: matchedPreset.visualHook,
            expression: matchedPreset.expression,
            aiEmotion: matchedPreset.aiEmotion,
            badgeText: matchedPreset.badgeSuggestion,
            customInstruction: matchedPreset.customInstruction,
          }
        : {}),
      ...(rawTitle !== null ? { videoTitle: rawTitle.slice(0, 500) } : {}),
      ...(rawOverlay !== null
        ? { thumbnailText: rawOverlay.slice(0, 120), noText: false }
        : {}),
      ...(matchedAspect ? { aspectRatio: matchedAspect } : {}),
    };

    if (matchedPreset) {
      badgeAutoFilledRef.current = true;
      setActivePreset(matchedPreset.id);
    }

    paramsRef.current = nextParams;
    setParams(nextParams);

    if (matchedPreset) {
      const nextEditor = autoComposeEditorState(nextParams, {
        hasPerson: false,
        variationIndex: 0,
        baseEditor: editorRef.current,
      });
      nextEditor.titleColor = matchedPreset.titleColor;
      nextEditor.outlineColor = matchedPreset.outlineColor;
      nextEditor.badgeColor = matchedPreset.badgeColor;
      skipAutoEffectRef.current = true;
      editorRef.current = nextEditor;
      setEditor(nextEditor);
    }
  }, []);

  // Load generated background image
  useEffect(() => {
    if (!generatedImage) {
      setBgImgElement(null);
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (!cancelled) setBgImgElement(img);
    };
    img.src = generatedImage;
    return () => {
      cancelled = true;
    };
  }, [generatedImage]);

  // Load active person image (cutout or explicit fallback/cutout-off)
  useEffect(() => {
    if (!activePersonSrc) {
      setPersonImgElement(null);
      setEditor((prev) =>
        prev.selectedElement === 'person' ? { ...prev, selectedElement: 'title' } : prev
      );
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (!cancelled) setPersonImgElement(img);
    };
    img.src = activePersonSrc;
    return () => {
      cancelled = true;
    };
  }, [activePersonSrc]);

  // Render main WYSIWYG canvas + sync readability previews
  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return [];
    const result = renderThumbnailCanvas({
      canvas,
      aspectRatio: params.aspectRatio,
      bgImage: bgImgElement,
      personImage: personImgElement,
      personIsCutout: activePersonIsCutout,
      titleText: params.thumbnailText,
      badgeText: params.badgeText,
      noText: params.noText,
      visualHook: params.visualHook,
      editor,
    });
    boxesRef.current = result.boxes;
    setElementBoxes(result.boxes);
    setIsTextTooSmall(result.isTextTooSmall);

    if (showProTools) {
      syncPreviewCanvas(canvas, feedLargePreviewRef.current);
      syncPreviewCanvas(canvas, feedSmallPreviewRef.current);
    }

    return result.boxes;
  }, [
    params.aspectRatio,
    params.thumbnailText,
    params.badgeText,
    params.noText,
    params.visualHook,
    bgImgElement,
    personImgElement,
    activePersonIsCutout,
    editor,
    fontsLoadedTick,
    showProTools,
  ]);

  useEffect(() => {
    redrawCanvas();
  }, [redrawCanvas]);

  const computeAutoLayout = useCallback(
    (variationIndex = variationSeedRef.current, hasPersonOverride?: boolean, personAspectOverride?: number) => {
      const p = paramsRef.current;
      const hasPerson = hasPersonOverride ?? Boolean(activePersonSrc);
      const personAspect =
        personAspectOverride ??
        (personImgElement && personImgElement.naturalHeight > 0
          ? personImgElement.naturalWidth / personImgElement.naturalHeight
          : undefined);
      return autoComposeEditorState(p, {
        hasPerson,
        personAspectRatio: personAspect,
        variationIndex,
        baseEditor: editorRef.current,
      });
    },
    [activePersonSrc, personImgElement]
  );

  // Automatically re-compose layout when relevant form fields or person cutout change,
  // unless user has manually overridden editor controls (or restored saved history)
  useEffect(() => {
    if (skipAutoEffectRef.current) {
      skipAutoEffectRef.current = false;
      return;
    }
    if (hasManualOverridesRef.current) return;
    const next = computeAutoLayout(variationSeedRef.current);
    setEditor(next);
  }, [
    params.videoTitle,
    params.thumbnailText,
    params.badgeText,
    params.customInstruction,
    params.noText,
    params.aspectRatio,
    params.strategy,
    params.visualHook,
    params.niche,
    activePersonSrc,
    personImgElement,
    computeAutoLayout,
  ]);

  const clearCoalesce = useCallback(() => {
    sliderCoalesceRef.current.key = '';
    if (sliderCoalesceRef.current.timer !== null) {
      window.clearTimeout(sliderCoalesceRef.current.timer);
      sliderCoalesceRef.current.timer = null;
    }
  }, []);

  const pushUndoSnapshot = useCallback(
    (snapshot?: EditorState) => {
      clearCoalesce();
      setUndoStack((prev) => [...prev.slice(-39), snapshot ?? editorRef.current]);
      setRedoStack([]);
    },
    [clearCoalesce]
  );

  const handleUndo = useCallback(() => {
    clearCoalesce();
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const previous = prev[prev.length - 1];
      setRedoStack((r) => [...r.slice(-39), editorRef.current]);
      setEditor(previous);
      return prev.slice(0, -1);
    });
  }, [clearCoalesce]);

  const handleRedo = useCallback(() => {
    clearCoalesce();
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const next = prev[prev.length - 1];
      setUndoStack((u) => [...u.slice(-39), editorRef.current]);
      setEditor(next);
      return prev.slice(0, -1);
    });
  }, [clearCoalesce]);

  // Ctrl/Cmd + Z (Undo) & Ctrl/Cmd + Shift + Z / Ctrl+Y (Redo)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'TEXTAREA' ||
          (target.tagName === 'INPUT' &&
            ['text', 'search', 'url', 'email'].includes((target as HTMLInputElement).type)))
      ) {
        return;
      }

      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey && undoStack.length > 0) {
        e.preventDefault();
        handleUndo();
      } else if (((key === 'z' && e.shiftKey) || key === 'y') && redoStack.length > 0) {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleRedo, handleUndo, redoStack.length, undoStack.length]);

  const updateEditor = useCallback(
    (
      updater: (prev: EditorState) => EditorState,
      recordUndo = false,
      coalesceKey?: string
    ) => {
      if (coalesceKey) {
        hasManualOverridesRef.current = true;
        if (sliderCoalesceRef.current.key !== coalesceKey) {
          setUndoStack((stack) => [...stack.slice(-39), editorRef.current]);
          setRedoStack([]);
          sliderCoalesceRef.current.key = coalesceKey;
        }
        if (sliderCoalesceRef.current.timer !== null) {
          window.clearTimeout(sliderCoalesceRef.current.timer);
        }
        sliderCoalesceRef.current.timer = window.setTimeout(() => {
          sliderCoalesceRef.current.key = '';
          sliderCoalesceRef.current.timer = null;
        }, 400);
      } else if (recordUndo) {
        hasManualOverridesRef.current = true;
        clearCoalesce();
        setUndoStack((stack) => [...stack.slice(-39), editorRef.current]);
        setRedoStack([]);
      }
      setEditor(updater);
    },
    [clearCoalesce]
  );

  const updateActiveTransform = useCallback(
    (patch: Partial<ElementTransform>, coalesceKey?: string) => {
      updateEditor(
        (prev) => {
          const key = prev.selectedElement;
          const current = prev[key];
          const box = boxesRef.current.find((b) => b.id === key);

          let nextX = patch.x ?? current.x;
          let nextY = patch.y ?? current.y;

          if (box) {
            const rot = patch.rotation ?? current.rotation;
            const rad = (rot * Math.PI) / 180;
            const bw =
              box.width * Math.abs(Math.cos(rad)) + box.height * Math.abs(Math.sin(rad));
            const bh =
              box.width * Math.abs(Math.sin(rad)) + box.height * Math.abs(Math.cos(rad));
            const minX = Math.min(0.5, bw / 2 / canvasDims.width);
            const minY = Math.min(0.5, bh / 2 / canvasDims.height);
            nextX = Math.max(minX, Math.min(1 - minX, nextX));
            nextY = Math.max(minY, Math.min(1 - minY, nextY));
          }

          return {
            ...prev,
            [key]: {
              ...current,
              ...patch,
              x: nextX,
              y: nextY,
            },
          };
        },
        false,
        coalesceKey
      );
    },
    [canvasDims.height, canvasDims.width, updateEditor]
  );

  const handleResetLayout = () => {
    pushUndoSnapshot();
    hasManualOverridesRef.current = false;
    variationSeedRef.current = 0;
    setEditor(computeAutoLayout(0));
  };

  // Run client-side background removal for uploaded person photo
  const runPersonCutout = useCallback(async (sourceDataUrl: string) => {
    const reqId = ++cutoutRequestIdRef.current;
    setPersonCutoutStatus('processing');
    setPersonCutoutProgress('Removing background… first time may take a moment');
    setPersonCutoutError(null);
    setUseOriginalPersonFallback(false);
    setPersonCutoutPhoto(undefined);

    try {
      const cutoutDataUrl = await removePersonBackground(sourceDataUrl, (statusText) => {
        if (cutoutRequestIdRef.current === reqId) {
          setPersonCutoutProgress(statusText);
        }
      });
      if (cutoutRequestIdRef.current !== reqId) return;

      const cutoutAspect = await new Promise<number | undefined>((resolve) => {
        const probe = new Image();
        probe.onload = () =>
          resolve(probe.naturalHeight > 0 ? probe.naturalWidth / probe.naturalHeight : undefined);
        probe.onerror = () => resolve(undefined);
        probe.src = cutoutDataUrl;
      });
      if (cutoutRequestIdRef.current !== reqId) return;

      setPersonCutoutPhoto(cutoutDataUrl);
      setPersonCutoutStatus('ready');
      setPersonCutoutProgress(null);

      const autoForPerson = autoComposeEditorState(paramsRef.current, {
        hasPerson: true,
        personAspectRatio: cutoutAspect,
        variationIndex: variationSeedRef.current,
        baseEditor: editorRef.current,
      });

      setEditor((prev) =>
        hasManualOverridesRef.current
          ? {
              ...prev,
              selectedElement: 'person',
              personCutoutEnabled: true,
              person: autoForPerson.person,
            }
          : {
              ...autoForPerson,
              selectedElement: 'person',
              personCutoutEnabled: true,
            }
      );
    } catch (err: any) {
      if (cutoutRequestIdRef.current !== reqId) return;
      setPersonCutoutStatus('error');
      setPersonCutoutProgress(null);
      setPersonCutoutError(
        err?.message ||
          'Background removal failed. Please retry or explicitly choose the framed original photo.'
      );
    }
  }, []);

  const handleClearPersonPhoto = () => {
    cutoutRequestIdRef.current += 1;
    setPersonOriginalPhoto(undefined);
    setPersonCutoutPhoto(undefined);
    setPersonCutoutStatus('idle');
    setPersonCutoutProgress(null);
    setPersonCutoutError(null);
    setUseOriginalPersonFallback(false);
    setParams((p) => ({ ...p, personPhoto: undefined }));
  };

  const handleClearReferencePhoto = () => {
    setParams((p) => ({ ...p, referencePhoto: undefined, referenceStyleHint: '' }));
  };

  // Canvas pointer interaction (select & drag)
  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvasDims.width,
      y: ((e.clientY - rect.top) / rect.height) * canvasDims.height,
    };
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getCanvasPoint(e);
    if (!pt) return;
    const hitId = hitTestElement(boxesRef.current, pt.x, pt.y);
    if (!hitId) return;

    const box = boxesRef.current.find((b) => b.id === hitId);
    if (!box) return;

    pushUndoSnapshot();
    setEditor((prev) => ({ ...prev, selectedElement: hitId }));
    dragStateRef.current = {
      active: true,
      elementId: hitId,
      offsetX: pt.x - box.cx,
      offsetY: pt.y - box.cy,
      boxW: box.width,
      boxH: box.height,
      rotation: box.rotation,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragStateRef.current;
    if (!drag || !drag.active) return;
    const pt = getCanvasPoint(e);
    if (!pt) return;

    const rad = (drag.rotation * Math.PI) / 180;
    const bw = drag.boxW * Math.abs(Math.cos(rad)) + drag.boxH * Math.abs(Math.sin(rad));
    const bh = drag.boxW * Math.abs(Math.sin(rad)) + drag.boxH * Math.abs(Math.cos(rad));
    const halfW = Math.min(canvasDims.width / 2, bw / 2);
    const halfH = Math.min(canvasDims.height / 2, bh / 2);

    const rawCx = pt.x - drag.offsetX;
    const rawCy = pt.y - drag.offsetY;
    const clampedCx = Math.max(halfW, Math.min(canvasDims.width - halfW, rawCx));
    const clampedCy = Math.max(halfH, Math.min(canvasDims.height - halfH, rawCy));

    hasManualOverridesRef.current = true;
    setEditor((prev) => ({
      ...prev,
      [drag.elementId]: {
        ...prev[drag.elementId],
        x: clampedCx / canvasDims.width,
        y: clampedCy / canvasDims.height,
      },
    }));
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragStateRef.current?.active) {
      dragStateRef.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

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
    reader.onloadend = async () => {
      const dataUrl = reader.result as string;
      if (type === 'person') {
        setPersonOriginalPhoto(dataUrl);
        setParams((prev) => ({ ...prev, personPhoto: dataUrl }));
        await runPersonCutout(dataUrl);
      } else {
        const hint = await analyzeReferenceStyle(dataUrl);
        setParams((prev) => ({
          ...prev,
          referencePhoto: dataUrl,
          referenceStyleHint: hint,
        }));
      }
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

  const saveResultToHistory = useCallback(
    async (
      bgDataUrl: string,
      editorOverride?: EditorState,
      paramsOverride?: GenerationParams
    ) => {
      const effectiveEditor = editorOverride ?? editorRef.current;
      const effectiveParams = paramsOverride ?? paramsRef.current;
      try {
        const canvas = canvasRef.current;
        let compositePreview = bgDataUrl;
        if (canvas) {
          await ensureOverlayFontsLoaded();
          const img = await new Promise<HTMLImageElement | null>((resolve) => {
            const el = new Image();
            el.onload = () => resolve(el);
            el.onerror = () => resolve(null);
            el.src = bgDataUrl;
          });
          if (img) {
            renderThumbnailCanvas({
              canvas,
              aspectRatio: effectiveParams.aspectRatio,
              bgImage: img,
              personImage: personImgElement,
              personIsCutout: activePersonIsCutout,
              titleText: effectiveParams.thumbnailText,
              badgeText: effectiveParams.badgeText,
              noText: effectiveParams.noText,
              visualHook: effectiveParams.visualHook,
              editor: effectiveEditor,
            });
            compositePreview = await downscaleImageDataUrl(
              canvas.toDataURL('image/jpeg', 0.8),
              320,
              'image/jpeg',
              0.72
            );
          }
        }

        const storedBg = await downscaleImageDataUrl(bgDataUrl, 640, 'image/jpeg', 0.72);
        const storedCutout = personCutoutPhoto
          ? await downscaleImageDataUrl(personCutoutPhoto, 400, 'image/png', 0.85)
          : undefined;
        const storedOrigPerson =
          !personCutoutPhoto && useOriginalPersonFallback && personOriginalPhoto
            ? await downscaleImageDataUrl(personOriginalPhoto, 400, 'image/jpeg', 0.75)
            : undefined;

        const entry: HistoryEntry = {
          id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          createdAt: Date.now(),
          thumbnailPreview: compositePreview,
          backgroundImage: storedBg,
          personOriginalPhoto: storedOrigPerson,
          personCutoutPhoto: storedCutout,
          params: {
            videoTitle: effectiveParams.videoTitle,
            thumbnailText: effectiveParams.thumbnailText,
            badgeText: effectiveParams.badgeText,
            customInstruction: effectiveParams.customInstruction,
            noText: effectiveParams.noText,
            aspectRatio: effectiveParams.aspectRatio,
            expression: effectiveParams.expression,
            aiPerson: effectiveParams.aiPerson,
            aiEmotion: effectiveParams.aiEmotion,
            strategy: effectiveParams.strategy,
            visualHook: effectiveParams.visualHook,
            niche: effectiveParams.niche,
            aiModel: effectiveParams.aiModel,
            referenceStyleHint: effectiveParams.referenceStyleHint,
          },
          editor: effectiveEditor,
        };

        setHistory((prev) => persistThumbnailHistory([entry, ...prev]));
      } catch {
        // Ignore non-critical history save errors
      }
    },
    [
      activePersonIsCutout,
      personCutoutPhoto,
      personImgElement,
      personOriginalPhoto,
      useOriginalPersonFallback,
    ]
  );

  const validateBeforeGenerate = (targetParams: GenerationParams = paramsRef.current) => {
    if (isBusy) return false;
    if (
      !targetParams.videoTitle.trim() &&
      !targetParams.thumbnailText.trim() &&
      !targetParams.customInstruction.trim()
    ) {
      setError('Please enter a video title, thumbnail text, or custom instruction.');
      return false;
    }
    return true;
  };

  const runGeneration = async (
    overrideParams?: GenerationParams,
    overrideEditor?: EditorState
  ) => {
    const activeParams = overrideParams ?? paramsRef.current;
    if (!validateBeforeGenerate(activeParams)) return;

    let autoEditor = overrideEditor;
    if (!autoEditor) {
      hasManualOverridesRef.current = false;
      const nextSeed = generatedImage ? (variationSeedRef.current + 1) % 3 : 0;
      variationSeedRef.current = nextSeed;
      autoEditor = computeAutoLayout(nextSeed);
      setEditor(autoEditor);
    }

    setIsGenerating(true);
    setGenerationStatus('Generating your thumbnail...');
    setError(null);
    setShareMessage(null);

    try {
      const result = await generateThumbnail(activeParams);
      setVariations([]);
      setActiveVariationId(null);
      setGeneratedImage(result);
      await saveResultToHistory(result, autoEditor, activeParams);
    } catch (err: any) {
      setError(err?.message || 'Image generation is busy right now. Please try again in a moment.');
    } finally {
      setIsGenerating(false);
      setGenerationStatus(null);
    }
  };

  const handleApplyNichePreset = (preset: NichePresetConfig) => {
    pushUndoSnapshot();
    hasManualOverridesRef.current = false;
    variationSeedRef.current = 0;
    setActivePreset(preset.id);

    const canAutoFillBadge =
      !paramsRef.current.badgeText.trim() || badgeAutoFilledRef.current;
    const nextBadge = canAutoFillBadge ? preset.badgeSuggestion : paramsRef.current.badgeText;
    if (canAutoFillBadge) {
      badgeAutoFilledRef.current = true;
    }

    const nextParams: GenerationParams = {
      ...paramsRef.current,
      niche: preset.niche,
      strategy: preset.strategy,
      visualHook: preset.visualHook,
      expression: preset.expression,
      aiEmotion: preset.aiEmotion,
      badgeText: nextBadge,
      customInstruction: preset.customInstruction,
    };
    paramsRef.current = nextParams;
    setParams(nextParams);

    const personAspect =
      personImgElement && personImgElement.naturalHeight > 0
        ? personImgElement.naturalWidth / personImgElement.naturalHeight
        : undefined;
    const clearedBase: EditorState = {
      ...editorRef.current,
      textStylePreset: undefined,
      titleGlowColor: undefined,
    };
    const nextEditor = autoComposeEditorState(nextParams, {
      hasPerson: Boolean(activePersonSrc),
      personAspectRatio: personAspect,
      variationIndex: 0,
      baseEditor: clearedBase,
    });
    nextEditor.titleColor = preset.titleColor;
    nextEditor.outlineColor = preset.outlineColor;
    nextEditor.badgeColor = preset.badgeColor;
    skipAutoEffectRef.current = true;
    editorRef.current = nextEditor;
    setEditor(nextEditor);
  };

  const handleQuickMode = async () => {
    if (isBusy) return;
    if (!paramsRef.current.videoTitle.trim()) {
      setError('Please enter a Video Title first to run Quick mode.');
      videoTitleRef.current?.focus();
      return;
    }

    const { thumbnailText, badgeText } = deriveQuickModeOverlay(
      paramsRef.current.videoTitle,
      paramsRef.current.niche
    );
    const shouldSuggestBadge =
      !paramsRef.current.badgeText.trim() || badgeAutoFilledRef.current;
    const nextBadge = shouldSuggestBadge ? badgeText : paramsRef.current.badgeText;
    if (shouldSuggestBadge) {
      badgeAutoFilledRef.current = true;
    }

    const nextParams: GenerationParams = {
      ...paramsRef.current,
      thumbnailText,
      badgeText: nextBadge,
      noText: false,
      aiPerson: true,
    };

    hasManualOverridesRef.current = false;
    variationSeedRef.current = 0;
    paramsRef.current = nextParams;
    setParams(nextParams);

    const personAspect =
      personImgElement && personImgElement.naturalHeight > 0
        ? personImgElement.naturalWidth / personImgElement.naturalHeight
        : undefined;
    const autoEditor = autoComposeEditorState(nextParams, {
      hasPerson: Boolean(activePersonSrc),
      personAspectRatio: personAspect,
      variationIndex: 0,
      baseEditor: editorRef.current,
    });
    skipAutoEffectRef.current = true;
    editorRef.current = autoEditor;
    setEditor(autoEditor);

    await runGeneration(nextParams, autoEditor);
  };

  const handleApplyTextStylePreset = (presetId: TextStylePresetId) => {
    const preset = TEXT_STYLE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    updateEditor(
      (prev) => ({
        ...prev,
        textStylePreset: preset.id,
        titleFont: preset.titleFont,
        titleColor: preset.titleColor,
        outlineColor: preset.outlineColor,
        outlineWidth: preset.outlineWidth,
        titleGlowColor: preset.titleGlowColor,
        title: {
          ...prev.title,
          size: preset.titleSize,
        },
      }),
      true
    );
  };

  const handleGenerateVariations = async () => {
    if (!validateBeforeGenerate()) return;

    hasManualOverridesRef.current = false;
    variationSeedRef.current = 0;
    const firstAutoEditor = computeAutoLayout(0);
    setEditor(firstAutoEditor);

    setIsGenerating(true);
    setError(null);
    setShareMessage(null);
    setVariations([]);
    setActiveVariationId(null);

    const collected: ThumbnailVariation[] = [];
    let failures = 0;

    try {
      for (let i = 0; i < 3; i++) {
        setGenerationStatus(`Generating variation ${i + 1} of 3...`);
        try {
          const result = await generateThumbnail(params);
          const item: ThumbnailVariation = {
            id: `var-${Date.now()}-${i}`,
            image: result,
            variationIndex: i,
          };
          collected.push(item);
          setVariations([...collected]);
          if (collected.length === 1) {
            setGeneratedImage(result);
            setActiveVariationId(item.id);
          }
        } catch {
          failures += 1;
        }
      }

      if (collected.length === 0) {
        setError('Image generation is busy right now. Please try again in a moment.');
      } else {
        if (failures > 0) {
          setError(
            `Generated ${collected.length} of 3 variations (${failures} failed). Select a variation below or retry.`
          );
        }
        await saveResultToHistory(collected[0].image, firstAutoEditor);
      }
    } finally {
      setIsGenerating(false);
      setGenerationStatus(null);
    }
  };

  const handleRestoreHistory = (entry: HistoryEntry) => {
    pushUndoSnapshot();
    // Preserve saved history transform verbatim instead of auto-recomputing
    hasManualOverridesRef.current = true;
    variationSeedRef.current = 0;
    setActivePreset(null);
    badgeAutoFilledRef.current = false;
    setParams((prev) => ({
      ...prev,
      ...entry.params,
      aiPerson: entry.params.aiPerson ?? true,
      aiEmotion: entry.params.aiEmotion ?? 'Shocked',
      personPhoto: entry.personCutoutPhoto || entry.personOriginalPhoto,
      referencePhoto: undefined,
      additionalImages: [],
    }));
    setPersonCutoutPhoto(entry.personCutoutPhoto);
    setPersonOriginalPhoto(entry.personOriginalPhoto || entry.personCutoutPhoto);
    setPersonCutoutStatus(entry.personCutoutPhoto ? 'ready' : 'idle');
    setPersonCutoutError(null);
    setUseOriginalPersonFallback(Boolean(!entry.personCutoutPhoto && entry.personOriginalPhoto));
    setEditor({
      titleFont: 'hind-siliguri',
      ...entry.editor,
    });
    setVariations([]);
    setActiveVariationId(null);
    setGeneratedImage(entry.backgroundImage);
    setError(null);
    setShareMessage(null);
  };

  const handleDeleteHistoryItem = (id: string) => {
    setHistory((prev) => persistThumbnailHistory(prev.filter((item) => item.id !== id)));
  };

  const handleClearHistory = () => {
    setHistory(persistThumbnailHistory([]));
  };

  const exportCurrentCanvas = async (format: ExportFormat): Promise<Blob | null> => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    await ensureOverlayFontsLoaded();
    redrawCanvas();
    return await exportCanvasBlob(canvas, format);
  };

  const handleDownload = async (formatOverride?: ExportFormat): Promise<boolean> => {
    if (isBusy) return false;
    const fmt = formatOverride || exportFormat;
    try {
      const blob = await exportCurrentCanvas(fmt);
      if (!blob) {
        setError('Could not download the generated thumbnail. Please try again.');
        return false;
      }
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = `ai-thumbnail-${canvasDims.width}x${canvasDims.height}.${fmt}`;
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
    if (isBusy) return;
    setShareMessage(null);

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        const blob = await exportCurrentCanvas(exportFormat);
        if (blob) {
          const mime = exportFormat === 'png' ? 'image/png' : 'image/jpeg';
          const file = new File(
            [blob],
            `ai-thumbnail-${canvasDims.width}x${canvasDims.height}.${exportFormat}`,
            { type: mime }
          );
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({
              title: 'Free AI Thumbnail Generator',
              text: 'Check out this thumbnail I generated!',
              files: [file],
            });
            setError(null);
            return;
          }
        }
        await navigator.share({
          title: 'Free AI Thumbnail Generator',
          text: 'Check out this thumbnail I generated!',
          url: window.location.href,
        });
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

    const downloaded = await handleDownload(exportFormat);
    if (downloaded) {
      setError(null);
      setShareMessage('Thumbnail downloaded');
    }
  };

  const wordCount = params.thumbnailText
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0).length;

  const hasPersonAttached = Boolean(personOriginalPhoto || personCutoutPhoto);
  const hasAttachedPreviews = Boolean(activePersonSrc || params.referencePhoto);
  const activeTransform = editor[editor.selectedElement];
  const selectedBox = elementBoxes.find((b) => b.id === editor.selectedElement);
  const isPortrait = canvasDims.height > canvasDims.width;

  const ctrScore = useMemo(
    () =>
      computeCtrScore({
        thumbnailText: params.thumbnailText,
        badgeText: params.badgeText,
        noText: params.noText,
        hasCutoutPerson: Boolean(activePersonSrc),
        aiPerson: params.aiPerson,
        visualHook: params.visualHook,
        titleColor: editor.titleColor,
        outlineColor: editor.outlineColor,
        outlineWidth: editor.outlineWidth,
        isTextTooSmall,
      }),
    [
      params.thumbnailText,
      params.badgeText,
      params.noText,
      activePersonSrc,
      params.aiPerson,
      params.visualHook,
      editor.titleColor,
      editor.outlineColor,
      editor.outlineWidth,
      isTextTooSmall,
    ]
  );

  const feedLargeW = isPortrait ? 180 : 320;
  const feedLargeH = Math.round((feedLargeW * canvasDims.height) / canvasDims.width);
  const feedSmallW = isPortrait ? 94 : 168;
  const feedSmallH = Math.round((feedSmallW * canvasDims.height) / canvasDims.width);

  return (
    <div className="max-w-[1440px] mx-auto px-4 py-6 md:py-8 flex flex-col">
      {/* Header */}
      <div className="mb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-heading font-black text-slate-900 dark:text-white tracking-tight">
            Free AI Thumbnail Generator
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Create high-converting YouTube &amp; social thumbnails in seconds — free with no account required (uses shared free Cloudflare capacity; may be busy at peak times).
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* RESULT CANVAS + EDITOR + PRO TOOLS (Left) */}
        <div className="lg:col-span-7 flex flex-col gap-4">
          {/* Locked Aspect Ratio Canvas Frame */}
          <div className="w-full flex justify-center">
            <div
              className="w-full overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 shadow-inner relative bg-slate-900"
              style={{
                aspectRatio: `${canvasDims.width} / ${canvasDims.height}`,
                maxWidth: isPortrait ? '360px' : '100%',
              }}
            >
              <canvas
                ref={canvasRef}
                width={canvasDims.width}
                height={canvasDims.height}
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleCanvasPointerUp}
                onPointerCancel={handleCanvasPointerUp}
                aria-label="Thumbnail canvas preview"
                className="w-full h-full block touch-none cursor-grab active:cursor-grabbing"
              />

              {/* Safe-margin guides overlay (HTML only, never exported) */}
              {editor.showSafeGuides && (
                <div className="absolute inset-0 pointer-events-none">
                  <div className="absolute inset-[5%] border border-dashed border-white/60 rounded-sm" />
                  <div className="absolute left-0 right-0 top-1/2 border-t border-dashed border-white/35" />
                  <div className="absolute top-0 bottom-0 left-1/2 border-l border-dashed border-white/35" />
                </div>
              )}

              {/* Selection outline overlay (HTML only, never exported) */}
              {selectedBox && !isBusy && (
                <div
                  className="absolute pointer-events-none border-2 border-brand/90 rounded-md shadow-[0_0_0_1px_rgba(255,255,255,0.6)]"
                  style={{
                    left: `${(selectedBox.cx / canvasDims.width) * 100}%`,
                    top: `${(selectedBox.cy / canvasDims.height) * 100}%`,
                    width: `${(selectedBox.width / canvasDims.width) * 100}%`,
                    height: `${(selectedBox.height / canvasDims.height) * 100}%`,
                    transform: `translate(-50%, -50%) rotate(${selectedBox.rotation}deg)`,
                  }}
                />
              )}

              {/* Generating or Cutout Processing Overlay */}
              {(isGenerating || isProcessingCutout) && (
                <div
                  className="absolute inset-0 bg-slate-950/75 backdrop-blur-sm flex flex-col items-center justify-center p-6 z-10 text-center"
                  role="status"
                  aria-live="polite"
                >
                  <Loader2 className="w-10 h-10 text-brand animate-spin mb-4" />
                  <h2 className="text-white font-bold text-lg">
                    {isProcessingCutout
                      ? personCutoutProgress || 'Removing background… first time may take a moment'
                      : generationStatus || 'Generating your thumbnail...'}
                  </h2>
                  <div className="w-48 h-1.5 bg-slate-800 rounded-full mt-4 overflow-hidden">
                    <div className="h-full bg-brand w-1/2 animate-pulse rounded-full"></div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Person Cutout Error Banner (with Retry + explicit framed fallback) */}
          {personCutoutStatus === 'error' && personCutoutError && (
            <div
              role="alert"
              className="p-4 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-2xl text-xs text-amber-900 dark:text-amber-200 flex flex-col gap-3"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                <span>{personCutoutError}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => personOriginalPhoto && runPersonCutout(personOriginalPhoto)}
                  className="px-3 py-1.5 bg-brand text-white rounded-lg font-bold hover:bg-brand-hover transition-colors"
                >
                  Retry cutout
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setUseOriginalPersonFallback(true);
                    setPersonCutoutError(null);
                    setPersonCutoutStatus('idle');
                    setEditor((prev) => ({
                      ...prev,
                      selectedElement: 'person',
                      personCutoutEnabled: false,
                    }));
                  }}
                  className="px-3 py-1.5 bg-white dark:bg-slate-800 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-100 rounded-lg font-bold hover:bg-amber-100 dark:hover:bg-slate-700 transition-colors"
                >
                  Use original photo (framed)
                </button>
              </div>
            </div>
          )}

          {/* Readability warning if auto-fit had to shrink text heavily */}
          {!params.noText && (isTextTooSmall || wordCount > 6) && (
            <div className="px-4 py-2.5 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-amber-500" />
              <span>
                Long titles shrink to fit safe margins — keep thumbnail text to 3–4 words for best mobile readability.
              </span>
            </div>
          )}

          {/* Export / Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => handleDownload()}
                disabled={isBusy}
                className="bg-brand text-white px-4 py-2.5 rounded-xl font-bold text-sm flex items-center hover:bg-brand-hover transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <Download className="w-4 h-4 mr-2" /> Download
              </button>

              <label htmlFor="export-format" className="sr-only">
                Download format
              </label>
              <select
                id="export-format"
                value={exportFormat}
                onChange={(e) => setExportFormat(e.target.value as ExportFormat)}
                className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-800 dark:text-slate-100 outline-none focus:border-brand"
              >
                <option value="png">PNG</option>
                <option value="jpg">JPG</option>
              </select>

              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {exportFormat.toUpperCase()} - {canvasDims.width} x {canvasDims.height}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {generatedImage && (
                <button
                  type="button"
                  onClick={() => runGeneration()}
                  disabled={isBusy}
                  className="bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 px-4 py-2.5 rounded-xl font-bold text-sm flex items-center hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <RefreshCw className="w-4 h-4 mr-2" /> Regenerate
                </button>
              )}
              <button
                type="button"
                onClick={handleShare}
                disabled={isBusy}
                aria-label="Share thumbnail"
                className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 p-2.5 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                title="Share"
              >
                <Share2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* CTR / Readability Score Panel */}
          <section
            aria-label="CTR score"
            className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-brand" />
                <h2 className="text-xs font-bold text-slate-900 dark:text-white">CTR score</h2>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  (Estimate only, not a guarantee)
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`text-xs font-extrabold px-2 py-0.5 rounded-md ${
                    ctrScore.score >= 80
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      : ctrScore.score >= 58
                        ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                        : 'bg-orange-500/15 text-orange-600 dark:text-orange-400'
                  }`}
                >
                  {ctrScore.tier}
                </span>
                <span className="text-sm font-black text-slate-900 dark:text-white tabular-nums">
                  {ctrScore.score}/100
                </span>
              </div>
            </div>
            <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  ctrScore.score >= 80
                    ? 'bg-brand'
                    : ctrScore.score >= 58
                      ? 'bg-amber-500'
                      : 'bg-orange-500'
                }`}
                style={{ width: `${ctrScore.score}%` }}
              />
            </div>
            {ctrScore.tips.length > 0 ? (
              <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                {ctrScore.tips.map((tip) => (
                  <li key={tip} className="flex items-start gap-1.5">
                    <span className="text-brand font-bold">•</span>
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                Strong hierarchy: punchy overlay, crisp contrast, clear subject, and balanced framing.
              </p>
            )}
          </section>

          {shareMessage && !isBusy && (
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

          {/* Variations Selector Strip (shown when variations exist) */}
          {variations.length > 0 && (
            <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <div className="text-xs font-bold text-slate-700 dark:text-slate-200 mb-3 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-brand" />
                Choose Variation ({variations.length})
              </div>
              <div className="grid grid-cols-3 gap-3">
                {variations.map((v, idx) => {
                  const selected = activeVariationId === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        const nextIdx = v.variationIndex ?? idx;
                        hasManualOverridesRef.current = false;
                        variationSeedRef.current = nextIdx;
                        setEditor(computeAutoLayout(nextIdx));
                        setActiveVariationId(v.id);
                        setGeneratedImage(v.image);
                      }}
                      className={`relative rounded-xl overflow-hidden border-2 transition-all aspect-video bg-slate-900 ${
                        selected
                          ? 'border-brand ring-2 ring-brand/30'
                          : 'border-slate-200 dark:border-slate-700 hover:border-brand/60'
                      }`}
                    >
                      <img
                        src={v.image}
                        alt={`Background variation ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded bg-black/70 text-white text-[10px] font-bold">
                        Option {idx + 1}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Uploaded Reference & Subject Previews beside the result */}
          {hasAttachedPreviews && (
            <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <div className="text-xs font-bold text-slate-600 dark:text-slate-300 mb-3 flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-brand" />
                Attached Images
              </div>
              <div className="flex flex-wrap gap-3">
                {activePersonSrc && (
                  <div className="relative w-20 h-20 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800">
                    <img
                      src={activePersonSrc}
                      alt={activePersonIsCutout ? 'Person cutout preview' : 'Subject photo preview'}
                      className="w-full h-full object-contain"
                    />
                    <button
                      type="button"
                      aria-label="Remove subject photo"
                      onClick={handleClearPersonPhoto}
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
                      alt="Style reference preview"
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute bottom-0 inset-x-0 bg-black/70 text-white text-[9px] text-center py-0.5 font-semibold">
                      Style ref
                    </span>
                    <button
                      type="button"
                      aria-label="Remove reference photo"
                      onClick={handleClearReferencePhoto}
                      className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-full hover:bg-red-600 transition-colors shadow"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Small Corrections Editor ("Adjust thumbnail") */}
          <section
            aria-label="Adjust thumbnail"
            className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-brand" />
                Adjust thumbnail
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={undoStack.length === 0}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5 transition-colors"
                >
                  <Undo2 className="w-3.5 h-3.5" /> Undo
                </button>
                <button
                  type="button"
                  onClick={handleRedo}
                  disabled={redoStack.length === 0}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5 transition-colors"
                >
                  <Redo2 className="w-3.5 h-3.5" /> Redo
                </button>
                <button
                  type="button"
                  onClick={handleResetLayout}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center gap-1.5 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Reset layout
                </button>
                <button
                  type="button"
                  onClick={() => runGeneration()}
                  disabled={isBusy}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-brand/10 text-brand border border-brand/20 hover:bg-brand/20 disabled:opacity-50 flex items-center gap-1.5 transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Regenerate variation
                </button>
              </div>
            </div>

            {/* Select Element */}
            <div>
              <span className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                Select element
              </span>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Select element">
                <button
                  type="button"
                  onClick={() => updateEditor((prev) => ({ ...prev, selectedElement: 'title' }))}
                  aria-pressed={editor.selectedElement === 'title'}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors border ${
                    editor.selectedElement === 'title'
                      ? 'bg-brand text-white border-brand'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-brand'
                  }`}
                >
                  Title
                </button>
                <button
                  type="button"
                  onClick={() => updateEditor((prev) => ({ ...prev, selectedElement: 'badge' }))}
                  aria-pressed={editor.selectedElement === 'badge'}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors border ${
                    editor.selectedElement === 'badge'
                      ? 'bg-brand text-white border-brand'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-brand'
                  }`}
                >
                  Badge
                </button>
                <button
                  type="button"
                  disabled={!activePersonSrc}
                  onClick={() => updateEditor((prev) => ({ ...prev, selectedElement: 'person' }))}
                  aria-pressed={editor.selectedElement === 'person'}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors border disabled:opacity-45 disabled:cursor-not-allowed ${
                    editor.selectedElement === 'person'
                      ? 'bg-brand text-white border-brand'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-brand'
                  }`}
                >
                  Person image
                </button>
              </div>
              <p className="text-[11px] text-slate-400 mt-1.5">
                Tip: Click or drag any element directly on the canvas to reposition it.
              </p>
            </div>

            {/* Position X, Position Y, Size, Rotation */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex justify-between text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  <label htmlFor="editor-pos-x">Position X</label>
                  <span className="text-slate-500">{Math.round(activeTransform.x * 100)}%</span>
                </div>
                <input
                  id="editor-pos-x"
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={Math.round(activeTransform.x * 100)}
                  onChange={(e) =>
                    updateActiveTransform(
                      { x: Number(e.target.value) / 100 },
                      `pos-x-${editor.selectedElement}`
                    )
                  }
                  className="w-full accent-[#16a34a] cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  <label htmlFor="editor-pos-y">Position Y</label>
                  <span className="text-slate-500">{Math.round(activeTransform.y * 100)}%</span>
                </div>
                <input
                  id="editor-pos-y"
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={Math.round(activeTransform.y * 100)}
                  onChange={(e) =>
                    updateActiveTransform(
                      { y: Number(e.target.value) / 100 },
                      `pos-y-${editor.selectedElement}`
                    )
                  }
                  className="w-full accent-[#16a34a] cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  <label htmlFor="editor-size">Size</label>
                  <span className="text-slate-500">{Math.round(activeTransform.size * 100)}%</span>
                </div>
                <input
                  id="editor-size"
                  type="range"
                  min={50}
                  max={180}
                  step={1}
                  value={Math.round(activeTransform.size * 100)}
                  onChange={(e) =>
                    updateActiveTransform(
                      { size: Number(e.target.value) / 100 },
                      `size-${editor.selectedElement}`
                    )
                  }
                  className="w-full accent-[#16a34a] cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  <label htmlFor="editor-rotation">Rotation</label>
                  <span className="text-slate-500">{activeTransform.rotation}°</span>
                </div>
                <input
                  id="editor-rotation"
                  type="range"
                  min={-30}
                  max={30}
                  step={1}
                  value={activeTransform.rotation}
                  onChange={(e) =>
                    updateActiveTransform(
                      { rotation: Number(e.target.value) },
                      `rotation-${editor.selectedElement}`
                    )
                  }
                  className="w-full accent-[#16a34a] cursor-pointer"
                />
              </div>
            </div>

            {/* Text Style Presets & Font Selector */}
            <div className="space-y-3 pt-1 border-t border-slate-100 dark:border-slate-800">
              <div>
                <span className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                  Text style
                </span>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Text style">
                  {TEXT_STYLE_PRESETS.map((preset) => {
                    const active = editor.textStylePreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleApplyTextStylePreset(preset.id)}
                        aria-pressed={active}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors border ${
                          active
                            ? 'bg-brand text-white border-brand'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-brand'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 pt-1">
                <div className="sm:col-span-2 lg:col-span-1">
                  <label
                    htmlFor="editor-title-font"
                    className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Font
                  </label>
                  <select
                    id="editor-title-font"
                    value={editor.titleFont || 'hind-siliguri'}
                    onChange={(e) =>
                      updateEditor(
                        (prev) => ({
                          ...prev,
                          titleFont: e.target.value as TitleFontId,
                        }),
                        true
                      )
                    }
                    className="w-full h-9 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 text-xs font-semibold text-slate-900 dark:text-white focus:border-brand focus:ring-1 focus:ring-brand outline-none"
                  >
                    {FONT_CHOICES.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="editor-title-color"
                    className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Title colour
                  </label>
                  <input
                    id="editor-title-color"
                    type="color"
                    value={editor.titleColor}
                    onChange={(e) =>
                      updateEditor(
                        (prev) => ({
                          ...prev,
                          titleColor: e.target.value,
                          textStylePreset: undefined,
                        }),
                        false,
                        'title-color'
                      )
                    }
                    className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent cursor-pointer"
                  />
                </div>

                <div>
                  <label
                    htmlFor="editor-outline-color"
                    className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Outline colour
                  </label>
                  <input
                    id="editor-outline-color"
                    type="color"
                    value={editor.outlineColor}
                    onChange={(e) =>
                      updateEditor(
                        (prev) => ({
                          ...prev,
                          outlineColor: e.target.value,
                          textStylePreset: undefined,
                        }),
                        false,
                        'outline-color'
                      )
                    }
                    className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    <label htmlFor="editor-outline-width">Outline width</label>
                    <span className="text-slate-500">{editor.outlineWidth}px</span>
                  </div>
                  <input
                    id="editor-outline-width"
                    type="range"
                    min={0}
                    max={16}
                    step={1}
                    value={editor.outlineWidth}
                    onChange={(e) =>
                      updateEditor(
                        (prev) => ({
                          ...prev,
                          outlineWidth: Number(e.target.value),
                          textStylePreset: undefined,
                        }),
                        false,
                        'outline-width'
                      )
                    }
                    className="w-full accent-[#16a34a] cursor-pointer mt-1"
                  />
                </div>

                {params.badgeText.trim().length > 0 && (
                  <div>
                    <label
                      htmlFor="editor-badge-color"
                      className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      Badge colour
                    </label>
                    <input
                      id="editor-badge-color"
                      type="color"
                      value={editor.badgeColor}
                      onChange={(e) =>
                        updateEditor(
                          (prev) => ({ ...prev, badgeColor: e.target.value }),
                          false,
                          'badge-color'
                        )
                      }
                      className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent cursor-pointer"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Person Cutout Controls (when a person photo is uploaded) */}
            {hasPersonAttached && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800 items-center">
                <div className="flex items-center justify-between p-2.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700">
                  <label
                    htmlFor="editor-person-cutout"
                    className="text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer select-none"
                  >
                    Person cutout
                  </label>
                  <input
                    id="editor-person-cutout"
                    type="checkbox"
                    checked={editor.personCutoutEnabled}
                    onChange={(e) => {
                      const next = e.target.checked;
                      updateEditor((prev) => ({ ...prev, personCutoutEnabled: next }), true);
                      if (next && !personCutoutPhoto && personOriginalPhoto && !isProcessingCutout) {
                        runPersonCutout(personOriginalPhoto);
                      }
                    }}
                    className="h-4 w-4 accent-[#16a34a] rounded cursor-pointer"
                  />
                </div>

                <div>
                  <label
                    htmlFor="editor-person-outline-color"
                    className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Person outline colour
                  </label>
                  <input
                    id="editor-person-outline-color"
                    type="color"
                    value={editor.personOutlineColor}
                    onChange={(e) =>
                      updateEditor(
                        (prev) => ({ ...prev, personOutlineColor: e.target.value }),
                        false,
                        'person-outline-color'
                      )
                    }
                    className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    <label htmlFor="editor-person-outline-width">Person outline width</label>
                    <span className="text-slate-500">{editor.personOutlineWidth}px</span>
                  </div>
                  <input
                    id="editor-person-outline-width"
                    type="range"
                    min={0}
                    max={16}
                    step={1}
                    value={editor.personOutlineWidth}
                    onChange={(e) =>
                      updateEditor(
                        (prev) => ({ ...prev, personOutlineWidth: Number(e.target.value) }),
                        false,
                        'person-outline-width'
                      )
                    }
                    className="w-full accent-[#16a34a] cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    <label htmlFor="editor-person-shadow">Person shadow</label>
                    <span className="text-slate-500">{editor.personShadowStrength}%</span>
                  </div>
                  <input
                    id="editor-person-shadow"
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={editor.personShadowStrength}
                    onChange={(e) =>
                      updateEditor(
                        (prev) => ({ ...prev, personShadowStrength: Number(e.target.value) }),
                        false,
                        'person-shadow'
                      )
                    }
                    className="w-full accent-[#16a34a] cursor-pointer"
                  />
                </div>
              </div>
            )}

            {/* Background Adjustments & Guides */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1 border-t border-slate-100 dark:border-slate-800">
              <div>
                <div className="flex justify-between text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  <label htmlFor="editor-bg-blur">Background blur</label>
                  <span className="text-slate-500">{editor.bgBlur}px</span>
                </div>
                <input
                  id="editor-bg-blur"
                  type="range"
                  min={0}
                  max={20}
                  step={1}
                  value={editor.bgBlur}
                  onChange={(e) =>
                    updateEditor(
                      (prev) => ({ ...prev, bgBlur: Number(e.target.value) }),
                      false,
                      'bg-blur'
                    )
                  }
                  className="w-full accent-[#16a34a] cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  <label htmlFor="editor-bg-brightness">Background brightness</label>
                  <span className="text-slate-500">{editor.bgBrightness}%</span>
                </div>
                <input
                  id="editor-bg-brightness"
                  type="range"
                  min={50}
                  max={130}
                  step={1}
                  value={editor.bgBrightness}
                  onChange={(e) =>
                    updateEditor(
                      (prev) => ({ ...prev, bgBrightness: Number(e.target.value) }),
                      false,
                      'bg-brightness'
                    )
                  }
                  className="w-full accent-[#16a34a] cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Background fit
                </span>
                <div className="flex rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700">
                  <button
                    type="button"
                    aria-pressed={editor.bgFit === 'fill'}
                    onClick={() =>
                      updateEditor((prev) => ({ ...prev, bgFit: 'fill' }), true)
                    }
                    className={`px-3 py-1 text-xs font-bold transition-colors ${
                      editor.bgFit === 'fill'
                        ? 'bg-brand text-white'
                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Fill
                  </button>
                  <button
                    type="button"
                    aria-pressed={editor.bgFit === 'fit'}
                    onClick={() =>
                      updateEditor((prev) => ({ ...prev, bgFit: 'fit' }), true)
                    }
                    className={`px-3 py-1 text-xs font-bold transition-colors ${
                      editor.bgFit === 'fit'
                        ? 'bg-brand text-white'
                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Fit
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700">
                <label
                  htmlFor="editor-safe-guides"
                  className="text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer select-none"
                >
                  Safe guides
                </label>
                <input
                  id="editor-safe-guides"
                  type="checkbox"
                  checked={editor.showSafeGuides}
                  onChange={(e) =>
                    updateEditor((prev) => ({ ...prev, showSafeGuides: e.target.checked }), true)
                  }
                  className="h-4 w-4 accent-[#16a34a] rounded cursor-pointer"
                />
              </div>
            </div>
          </section>

          {/* Progressive Disclosure: Pro tools (Readability preview & History) */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
            <button
              type="button"
              id="pro-tools-toggle"
              aria-expanded={showProTools}
              aria-controls="pro-tools-panel"
              onClick={() => setShowProTools((prev) => !prev)}
              className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
            >
              <span className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Eye className="w-4 h-4 text-brand" />
                Pro tools (readability preview &amp; history{history.length > 0 ? ` · ${history.length}` : ''})
              </span>
              <span className="flex items-center gap-1.5 text-xs font-bold text-brand">
                {showProTools ? (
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

            {showProTools && (
              <div
                id="pro-tools-panel"
                className="px-5 pb-5 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-6"
              >
                {/* Small-size YouTube Feed Readability Preview */}
                <div>
                  <h3 className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-3">
                    YouTube Feed Readability Preview (without guides)
                  </h3>
                  <div className="flex flex-wrap items-end gap-4">
                    <div>
                      <div className="text-[11px] text-slate-500 mb-1">
                        Feed Card ({feedLargeW}×{feedLargeH})
                      </div>
                      <canvas
                        ref={feedLargePreviewRef}
                        width={feedLargeW}
                        height={feedLargeH}
                        className="rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm block bg-slate-900"
                      />
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500 mb-1">
                        Sidebar / Mobile ({feedSmallW}×{feedSmallH})
                      </div>
                      <canvas
                        ref={feedSmallPreviewRef}
                        width={feedSmallW}
                        height={feedSmallH}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm block bg-slate-900"
                      />
                    </div>
                  </div>
                </div>

                {/* History with re-edit */}
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                      <History className="w-4 h-4 text-brand" />
                      Saved History ({history.length}/12)
                    </h3>
                    {history.length > 0 && (
                      <button
                        type="button"
                        onClick={handleClearHistory}
                        className="text-xs font-bold text-red-500 hover:text-red-600 transition-colors"
                      >
                        Clear history
                      </button>
                    )}
                  </div>

                  {history.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      Generated thumbnails are saved here automatically so you can restore and re-edit them later.
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {history.map((item) => (
                        <div
                          key={item.id}
                          className="group relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-900"
                        >
                          <button
                            type="button"
                            onClick={() => handleRestoreHistory(item)}
                            className="w-full text-left block"
                            title="Restore for re-editing"
                          >
                            <img
                              src={item.thumbnailPreview}
                              alt={item.params.thumbnailText || item.params.videoTitle || 'Saved thumbnail'}
                              className="w-full aspect-video object-cover"
                            />
                            <div className="p-2 bg-white dark:bg-slate-900">
                              <div className="text-[11px] font-bold text-slate-800 dark:text-slate-100 truncate">
                                {item.params.thumbnailText || item.params.videoTitle || 'Untitled thumbnail'}
                              </div>
                              <div className="text-[10px] text-slate-400">
                                {item.params.aspectRatio} · Click to edit
                              </div>
                            </div>
                          </button>
                          <button
                            type="button"
                            aria-label="Delete history item"
                            onClick={() => handleDeleteHistoryItem(item.id)}
                            className="absolute top-1.5 right-1.5 p-1 bg-black/70 text-white rounded-full hover:bg-red-600 transition-colors"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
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
              {/* One-Click Niche Presets */}
              <div>
                <span className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                  One-click niche presets
                </span>
                <div
                  className="flex flex-wrap gap-1.5"
                  role="group"
                  aria-label="One-click niche presets"
                >
                  {NICHE_PRESETS.map((preset) => {
                    const isActive = activePreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleApplyNichePreset(preset)}
                        aria-pressed={isActive}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors border ${
                          isActive
                            ? 'bg-brand text-white border-brand'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-brand'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Video Title */}
              <div>
                <label
                  htmlFor="video-title"
                  className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Video Title
                </label>
                <textarea
                  ref={videoTitleRef}
                  id="video-title"
                  className={`w-full p-3 bg-slate-50 dark:bg-slate-800 border rounded-xl text-sm text-slate-900 dark:text-white focus:ring-1 outline-none transition-colors min-h-[80px] resize-none ${
                    !params.videoTitle.trim() &&
                    (error?.includes('enter a video title') || error?.includes('Video Title'))
                      ? 'border-red-500 focus:border-red-500 focus:ring-red-500'
                      : 'border-slate-200 dark:border-slate-700 focus:border-brand focus:ring-brand'
                  }`}
                  placeholder="Describe your video topic for the AI background..."
                  value={params.videoTitle}
                  maxLength={500}
                  onChange={(e) => setParams((p) => ({ ...p, videoTitle: e.target.value }))}
                />
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={handleQuickMode}
                    className="px-3 py-1.5 rounded-lg bg-brand/10 text-brand border border-brand/25 text-xs font-bold hover:bg-brand/20 transition-colors flex items-center gap-1.5 disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    Quick mode — Quick generate
                  </button>
                  <span className="text-[10px] text-slate-400">
                    {params.videoTitle.length}/500
                  </span>
                </div>
              </div>

              {/* Thumbnail Text (Editable Overlay) + No Text Overlay Toggle */}
              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label
                    htmlFor="thumbnail-text"
                    className="text-xs font-bold text-slate-700 dark:text-slate-300"
                  >
                    Thumbnail Text (Overlay)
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
                  placeholder={
                    params.noText
                      ? 'Overlay hidden (No text overlay is on)'
                      : 'Short & Punchy (Bangla or any language)...'
                  }
                  value={params.thumbnailText}
                  onChange={(e) => setParams((p) => ({ ...p, thumbnailText: e.target.value }))}
                />
                {!params.noText && wordCount > 4 && (
                  <p className="text-[10px] text-orange-500 mt-1 flex items-center">
                    <AlertCircle className="w-3 h-3 mr-1" /> Too many words might reduce CTR.
                  </p>
                )}

                {/* No Text Overlay Toggle */}
                <div className="mt-3 flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700">
                  <label
                    htmlFor="no-text-toggle"
                    className="text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer select-none"
                  >
                    No text overlay (hide title &amp; badge)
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

              {/* AI Person Toggle + Emotion Presets */}
              <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-0.5">
                    <label
                      htmlFor="ai-person-toggle"
                      className="text-xs font-bold text-slate-800 dark:text-slate-200 cursor-pointer select-none flex items-center gap-1.5"
                    >
                      <UserCheck className="w-3.5 h-3.5 text-brand" />
                      AI person
                    </label>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {hasPersonAttached
                        ? 'Your uploaded subject photo is active and replaces the AI person.'
                        : 'No photo needed — AI adds a person. Upload your own below to replace it.'}
                    </p>
                  </div>
                  <input
                    id="ai-person-toggle"
                    type="checkbox"
                    checked={params.aiPerson}
                    onChange={(e) =>
                      setParams((p) => ({ ...p, aiPerson: e.target.checked }))
                    }
                    className="h-4 w-4 mt-0.5 accent-[#16a34a] rounded cursor-pointer shrink-0"
                  />
                </div>

                {params.aiPerson && !hasPersonAttached && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {AI_EMOTION_OPTIONS.map((emotion) => {
                      const selected = params.aiEmotion === emotion;
                      return (
                        <button
                          key={emotion}
                          type="button"
                          onClick={() =>
                            setParams((p) => ({ ...p, aiEmotion: emotion }))
                          }
                          aria-pressed={selected}
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors border ${
                            selected
                              ? 'bg-brand text-white border-brand'
                              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-brand'
                          }`}
                        >
                          {emotion}
                        </button>
                      );
                    })}
                  </div>
                )}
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

              {/* Generate + Create 3 Variations */}
              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => runGeneration()}
                  className="w-full py-4 bg-brand text-white rounded-xl font-bold text-sm hover:bg-brand-hover transition-all shadow-custom flex items-center justify-center disabled:opacity-70 disabled:cursor-not-allowed"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin mr-2" />{' '}
                      {generationStatus || 'Generating...'}
                    </>
                  ) : isProcessingCutout ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin mr-2" /> Removing background...
                    </>
                  ) : (
                    <>
                      <Zap className="w-5 h-5 mr-2" /> Generate Thumbnail
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={handleGenerateVariations}
                  className="w-full py-2.5 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl font-bold text-xs hover:border-brand transition-colors flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <Sparkles className="w-4 h-4 text-brand" /> Create 3 variations
                </button>
              </div>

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
                      onClick={() => runGeneration()}
                      disabled={isBusy}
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
                {/* Badge Text (Overlay Pill) */}
                <div>
                  <label
                    htmlFor="badge-text"
                    className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Badge Text (optional)
                  </label>
                  <input
                    id="badge-text"
                    type="text"
                    disabled={params.noText}
                    maxLength={40}
                    className="w-full p-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:border-brand focus:ring-1 focus:ring-brand outline-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    placeholder="e.g., NEW, 2026, নতুন ভিডিও..."
                    value={params.badgeText}
                    onChange={(e) => {
                      badgeAutoFilledRef.current = false;
                      setParams((p) => ({ ...p, badgeText: e.target.value }));
                    }}
                  />
                </div>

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
                    placeholder="e.g., Bright clean desk setup, soft daylight, financial desk..."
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
                    Facial Expression {hasPersonAttached ? '(used when no subject photo uploaded)' : ''}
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
                    onChange={(e) => {
                      setActivePreset(null);
                      setParams((p) => ({ ...p, niche: e.target.value }));
                    }}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-900 dark:text-white focus:border-brand focus:ring-1 focus:ring-brand outline-none"
                  >
                    <option value="">General Viral</option>
                    <option value="Movie">Movie / Cinema</option>
                    <option value="Gaming">Gaming / Esports</option>
                    <option value="Finance & Crypto">Finance &amp; Crypto</option>
                    <option value="Tech Review">Tech Review</option>
                    <option value="Cooking">Cooking / Food</option>
                    <option value="Vlog & Lifestyle">Vlog &amp; Lifestyle</option>
                    <option value="Educational & Documentary">Educational &amp; Documentary</option>
                    <option value="News">News / Breaking</option>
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
                      Cloudflare FLUX.1 Schnell (Free shared capacity)
                    </option>
                  </select>
                </div>

                {/* Subject / Person Image Upload (auto background removal) */}
                <div className="space-y-4">
                  <div>
                    <label
                      htmlFor="person-photo-input"
                      className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      Subject / Person Image (Optional — auto background removal cutout)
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
                      {isProcessingCutout ? (
                        <div className="text-center px-4">
                          <Loader2 className="w-7 h-7 text-brand animate-spin mx-auto mb-2" />
                          <span className="text-xs font-bold text-slate-700 dark:text-slate-200 block">
                            {personCutoutProgress || 'Removing background… first time may take a moment'}
                          </span>
                        </div>
                      ) : activePersonSrc || personOriginalPhoto ? (
                        <div className="w-36 aspect-square relative rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800">
                          <img
                            src={activePersonSrc || personOriginalPhoto}
                            className="w-full h-full object-contain"
                            alt="Subject preview"
                          />
                          <button
                            type="button"
                            aria-label="Remove subject photo"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleClearPersonPhoto();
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

                  {/* Reference Thumbnail Image (Style & Palette only) */}
                  <div>
                    <label
                      htmlFor="reference-photo-input"
                      className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      Reference Thumbnail Image (style reference only, optional)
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
                            alt="Style reference preview"
                          />
                          <button
                            type="button"
                            aria-label="Remove reference photo"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleClearReferencePhoto();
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
                            Click or drag &amp; drop style reference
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
                    {params.referenceStyleHint && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                        Extracted style guidance: {params.referenceStyleHint}
                      </p>
                    )}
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
