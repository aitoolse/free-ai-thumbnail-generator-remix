import React, { useState, useRef, useCallback, useEffect } from 'react';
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
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import { generateThumbnail } from '../services/thumbnailService';
import { EditorElementId, EditorState, ElementTransform, GenerationParams } from '../types';
import {
  createDefaultEditorState,
  ElementBox,
  ensureOverlayFontsLoaded,
  getCanvasDimensions,
  hitTestElement,
  renderThumbnailCanvas,
} from '../utils/thumbnailCanvas';

const GenerateTool: React.FC = () => {
  const [params, setParams] = useState<GenerationParams>({
    videoTitle: '',
    thumbnailText: '',
    badgeText: '',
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

  const [editor, setEditor] = useState<EditorState>(() => createDefaultEditorState());
  const [undoStack, setUndoStack] = useState<EditorState[]>([]);

  const [showMoreOptions, setShowMoreOptions] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [shareMessage, setShareMessage] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState<{ person: boolean; ref: boolean }>({
    person: false,
    ref: false,
  });

  const [bgImgElement, setBgImgElement] = useState<HTMLImageElement | null>(null);
  const [personImgElement, setPersonImgElement] = useState<HTMLImageElement | null>(null);
  const [fontsLoadedTick, setFontsLoadedTick] = useState(0);
  const [elementBoxes, setElementBoxes] = useState<ElementBox[]>([]);

  const canvasRef = useRef<HTMLCanvasElement>(null);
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
  const sliderCoalesceRef = useRef<{ key: string; timer: number | null }>({
    key: '',
    timer: null,
  });

  const canvasDims = getCanvasDimensions(params.aspectRatio);

  useEffect(() => {
    document.title = 'Free AI Thumbnail Generator';
    ensureOverlayFontsLoaded().then(() => {
      setFontsLoadedTick((t) => t + 1);
    });
  }, []);

  // Load generated background image into HTMLImageElement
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

  // Load uploaded person photo into HTMLImageElement
  useEffect(() => {
    if (!params.personPhoto) {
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
    img.src = params.personPhoto;
    return () => {
      cancelled = true;
    };
  }, [params.personPhoto]);

  // Render canvas whenever any visual input or editor setting changes
  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return [];
    const boxes = renderThumbnailCanvas({
      canvas,
      aspectRatio: params.aspectRatio,
      bgImage: bgImgElement,
      personImage: personImgElement,
      titleText: params.thumbnailText,
      badgeText: params.badgeText,
      noText: params.noText,
      editor,
    });
    boxesRef.current = boxes;
    setElementBoxes(boxes);
    return boxes;
  }, [
    params.aspectRatio,
    params.thumbnailText,
    params.badgeText,
    params.noText,
    bgImgElement,
    personImgElement,
    editor,
    fontsLoadedTick,
  ]);

  useEffect(() => {
    redrawCanvas();
  }, [redrawCanvas]);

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
    },
    [clearCoalesce]
  );

  const handleUndo = useCallback(() => {
    clearCoalesce();
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const previous = prev[prev.length - 1];
      setEditor(previous);
      return prev.slice(0, -1);
    });
  }, [clearCoalesce]);

  // Ctrl/Cmd + Z keyboard shortcut for Undo
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.key.toLowerCase() !== 'z') return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'TEXTAREA' ||
          (target.tagName === 'INPUT' &&
            ['text', 'search', 'url', 'email'].includes((target as HTMLInputElement).type)))
      ) {
        return;
      }
      if (undoStack.length > 0) {
        e.preventDefault();
        handleUndo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, undoStack.length]);

  const updateEditor = useCallback(
    (
      updater: (prev: EditorState) => EditorState,
      recordUndo = false,
      coalesceKey?: string
    ) => {
      if (coalesceKey) {
        if (sliderCoalesceRef.current.key !== coalesceKey) {
          setUndoStack((stack) => [...stack.slice(-39), editorRef.current]);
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
        clearCoalesce();
        setUndoStack((stack) => [...stack.slice(-39), editorRef.current]);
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
    setEditor(createDefaultEditorState());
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

    const normX = clampedCx / canvasDims.width;
    const normY = clampedCy / canvasDims.height;

    setEditor((prev) => ({
      ...prev,
      [drag.elementId]: {
        ...prev[drag.elementId],
        x: normX,
        y: normY,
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
    reader.onloadend = () => {
      setParams((prev) => ({
        ...prev,
        [type === 'person' ? 'personPhoto' : 'referencePhoto']: reader.result as string,
      }));
      if (type === 'person') {
        setEditor((prev) => ({ ...prev, selectedElement: 'person' }));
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

  const exportCanvasToBlob = async (): Promise<Blob | null> => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    await ensureOverlayFontsLoaded();
    redrawCanvas();
    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), 'image/png');
    });
  };

  const handleDownload = async (): Promise<boolean> => {
    try {
      const blob = await exportCanvasToBlob();
      if (!blob) {
        setError('Could not download the generated thumbnail. Please try again.');
        return false;
      }
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = `ai-thumbnail-${canvasDims.width}x${canvasDims.height}.png`;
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
    setShareMessage(null);

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        const blob = await exportCanvasToBlob();
        if (blob) {
          const file = new File(
            [blob],
            `ai-thumbnail-${canvasDims.width}x${canvasDims.height}.png`,
            { type: 'image/png' }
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

  const hasAttachedReferences = Boolean(params.personPhoto || params.referencePhoto);
  const activeTransform = editor[editor.selectedElement];
  const selectedBox = elementBoxes.find((b) => b.id === editor.selectedElement);

  const isPortrait = canvasDims.height > canvasDims.width;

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
        {/* RESULT CANVAS + ADJUST THUMBNAIL EDITOR (Left) */}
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
              {selectedBox && !isGenerating && (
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

              {/* Generating overlay */}
              {isGenerating && (
                <div
                  className="absolute inset-0 bg-slate-950/75 backdrop-blur-sm flex flex-col items-center justify-center p-6 z-10 text-center"
                  role="status"
                  aria-live="polite"
                >
                  <Loader2 className="w-10 h-10 text-brand animate-spin mb-4" />
                  <h2 className="text-white font-bold text-lg">
                    Generating your thumbnail...
                  </h2>
                  <div className="w-48 h-1.5 bg-slate-800 rounded-full mt-4 overflow-hidden">
                    <div className="h-full bg-brand w-1/2 animate-pulse rounded-full"></div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Export / Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleDownload}
                disabled={isGenerating}
                className="bg-brand text-white px-4 py-2.5 rounded-xl font-bold text-sm flex items-center hover:bg-brand-hover transition-colors disabled:opacity-60"
              >
                <Download className="w-4 h-4 mr-2" /> Download
              </button>
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                PNG - {canvasDims.width} x {canvasDims.height}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {generatedImage && (
                <button
                  type="button"
                  onClick={handleGenerate}
                  disabled={isGenerating}
                  className="bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 px-4 py-2.5 rounded-xl font-bold text-sm flex items-center hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors disabled:opacity-60"
                >
                  <RefreshCw className="w-4 h-4 mr-2" /> Regenerate
                </button>
              )}
              <button
                type="button"
                onClick={handleShare}
                disabled={isGenerating}
                aria-label="Share thumbnail"
                className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 p-2.5 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors disabled:opacity-60"
                title="Share"
              >
                <Share2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {shareMessage && !isGenerating && (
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
                Attached Images (Preview)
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
                      alt="Uploaded style reference preview"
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
                  onClick={handleResetLayout}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center gap-1.5 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Reset layout
                </button>
                <button
                  type="button"
                  onClick={handleGenerate}
                  disabled={isGenerating}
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
                  disabled={!params.personPhoto}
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

            {/* Colours & Outline */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-1 border-t border-slate-100 dark:border-slate-800">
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
                      (prev) => ({ ...prev, titleColor: e.target.value }),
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
                      (prev) => ({ ...prev, outlineColor: e.target.value }),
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
                      (prev) => ({ ...prev, outlineWidth: Number(e.target.value) }),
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
                  placeholder="Describe your video topic for the AI background..."
                  value={params.videoTitle}
                  maxLength={500}
                  onChange={(e) => setParams((p) => ({ ...p, videoTitle: e.target.value }))}
                />
                <div className="text-right text-[10px] text-slate-400 mt-1">
                  {params.videoTitle.length}/500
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
                    onChange={(e) => setParams((p) => ({ ...p, badgeText: e.target.value }))}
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
                      Subject / Person Image (Optional — placed on canvas)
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
