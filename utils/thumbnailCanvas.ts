import { EditorElementId, EditorState, ElementTransform, ExportFormat } from '../types';

export const OVERLAY_FONT_STACK = '"Hind Siliguri", "Noto Sans Bengali", sans-serif';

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

export function createDefaultEditorState(): EditorState {
  return {
    selectedElement: 'title',
    title: { x: 0.30, y: 0.54, size: 1.0, rotation: 0 },
    badge: { x: 0.22, y: 0.20, size: 1.0, rotation: 0 },
    person: { x: 0.77, y: 0.62, size: 1.0, rotation: 0 },
    titleColor: '#FFD400',
    outlineColor: '#000000',
    outlineWidth: 8,
    badgeColor: '#16a34a',
    bgBlur: 0,
    bgBrightness: 100,
    bgFit: 'fill',
    showSafeGuides: true,
    personCutoutEnabled: true,
    personOutlineColor: '#ffffff',
    personOutlineWidth: 4,
    personShadowStrength: 55,
  };
}

export async function ensureOverlayFontsLoaded(): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  try {
    await Promise.all([
      document.fonts.load('700 48px "Hind Siliguri"'),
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
  canvasH: number
): { cx: number; cy: number } {
  const { bw, bh } = getRotatedBounds(boxW, boxH, transform.rotation);
  const halfW = Math.min(canvasW / 2, bw / 2);
  const halfH = Math.min(canvasH / 2, bh / 2);
  const rawCx = transform.x * canvasW;
  const rawCy = transform.y * canvasH;
  return {
    cx: Math.max(halfW, Math.min(canvasW - halfW, rawCx)),
    cy: Math.max(halfH, Math.min(canvasH - halfH, rawCy)),
  };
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
  canvasH: number
) {
  const safeW = canvasW * 0.90;
  const safeH = canvasH * 0.86;
  const baseBlockRatio = canvasW >= canvasH ? 0.52 : 0.84;
  const targetMaxWidth = Math.min(
    safeW,
    canvasW * baseBlockRatio * Math.max(0.85, Math.min(1.45, sizeMultiplier))
  );

  const maxFontSize = Math.round(Math.min(canvasW, canvasH) * 0.125 * sizeMultiplier);
  let fontSize = Math.max(20, maxFontSize);
  let lines: string[] = [text];
  let maxLineWidth = 0;
  let lineHeight = fontSize * 1.18;

  while (fontSize >= 18) {
    ctx.font = `700 ${fontSize}px ${OVERLAY_FONT_STACK}`;
    const wrapped = wrapLines(ctx, text, targetMaxWidth);
    lines = wrapped.lines;
    maxLineWidth = wrapped.maxLineWidth;
    lineHeight = fontSize * 1.18;
    const totalH = lines.length * lineHeight;
    if (maxLineWidth <= safeW && totalH <= safeH) {
      break;
    }
    fontSize -= 2;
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
  canvasH: number
) {
  if (!hook || hook === 'none') return;

  if (hook === 'glow') {
    ctx.save();
    const gx = canvasW * 0.75;
    const gy = canvasH * 0.52;
    const radius = Math.min(canvasW, canvasH) * 0.45;
    const grad = ctx.createRadialGradient(gx, gy, radius * 0.08, gx, gy, radius);
    grad.addColorStop(0, 'rgba(250, 204, 21, 0.42)');
    grad.addColorStop(0.5, 'rgba(22, 163, 74, 0.22)');
    grad.addColorStop(1, 'rgba(22, 163, 74, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvasW, canvasH);
    ctx.restore();
    return;
  }

  if (hook === 'circle') {
    ctx.save();
    const cx = canvasW * 0.75;
    const cy = canvasH * 0.48;
    const rx = Math.min(canvasW, canvasH) * 0.23;
    const ry = rx * 0.92;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 12;
    ctx.lineWidth = Math.max(6, Math.round(Math.min(canvasW, canvasH) * 0.012));
    ctx.strokeStyle = '#ef4444';
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, -0.08, 0, Math.PI * 2);
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.lineWidth = Math.max(2, Math.round(Math.min(canvasW, canvasH) * 0.004));
    ctx.strokeStyle = '#facc15';
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx + 5, ry + 5, -0.08, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (hook === 'arrow') {
    ctx.save();
    const scale = Math.min(canvasW, canvasH) / 720;
    const startX = canvasW * 0.46;
    const startY = canvasH * 0.68;
    const endX = canvasW * 0.64;
    const endY = canvasH * 0.46;

    ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
    ctx.shadowBlur = 12 * scale;
    ctx.shadowOffsetY = 4 * scale;

    // Curved thick shaft
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 22 * scale;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo(canvasW * 0.52, canvasH * 0.5, endX - 18 * scale, endY + 12 * scale);
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 14 * scale;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo(canvasW * 0.52, canvasH * 0.5, endX - 18 * scale, endY + 12 * scale);
    ctx.stroke();

    // Arrowhead
    const angle = Math.atan2(endY - canvasH * 0.5, endX - canvasW * 0.52);
    const headLen = 38 * scale;
    ctx.translate(endX, endY);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(10 * scale, 0);
    ctx.lineTo(-headLen, -headLen * 0.62);
    ctx.lineTo(-headLen * 0.72, 0);
    ctx.lineTo(-headLen, headLen * 0.62);
    ctx.closePath();
    ctx.lineWidth = 6 * scale;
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

  const ctx = canvas.getContext('2d');
  if (!ctx) return { boxes: [], isTextTooSmall: false };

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

  // Always reset filter before foreground elements
  ctx.filter = 'none';

  // 2. Visual Hook layer (glow behind person; arrow/circle cleanly on canvas)
  if (visualHook === 'glow') {
    drawVisualHook(ctx, visualHook, canvasW, canvasH);
  }

  // 3. Person / Subject image layer (transparent cutout or explicit framed fallback)
  if (personImage && personImage.naturalWidth > 0 && personImage.naturalHeight > 0) {
    const maxBoxW = canvasW * (personIsCutout ? 0.42 : 0.38) * editor.person.size;
    const maxBoxH = canvasH * (personIsCutout ? 0.86 : 0.74) * editor.person.size;
    const imgScale = Math.min(
      maxBoxW / personImage.naturalWidth,
      maxBoxH / personImage.naturalHeight
    );
    const drawW = Math.min(canvasW * 0.92, personImage.naturalWidth * imgScale);
    const drawH = Math.min(canvasH * 0.94, personImage.naturalHeight * imgScale);

    const { cx, cy } = clampCenter(editor.person, drawW, drawH, canvasW, canvasH);
    const shadowAlpha = Math.max(0, Math.min(1, editor.personShadowStrength / 100));

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((editor.person.rotation * Math.PI) / 180);

    if (personIsCutout) {
      // Outline / glow around transparent silhouette
      drawCutoutOutline(
        ctx,
        personImage,
        drawW,
        drawH,
        editor.personOutlineColor,
        editor.personOutlineWidth
      );

      // Soft drop shadow on person silhouette
      if (shadowAlpha > 0.01) {
        ctx.shadowColor = `rgba(0, 0, 0, ${(0.55 * shadowAlpha).toFixed(2)})`;
        ctx.shadowBlur = Math.round(28 * shadowAlpha);
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = Math.round(10 * shadowAlpha);
      }
      ctx.drawImage(personImage, -drawW / 2, -drawH / 2, drawW, drawH);
    } else {
      // Explicit framed fallback / cutout disabled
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
  if (visualHook && visualHook !== 'glow' && visualHook !== 'none') {
    drawVisualHook(ctx, visualHook, canvasW, canvasH);
  }

  // 4. Badge overlay layer
  const cleanBadge = badgeText.trim();
  if (!noText && cleanBadge) {
    const safeW = canvasW * 0.90;
    let badgeFontSize = Math.round(Math.min(canvasW, canvasH) * 0.045 * editor.badge.size);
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
    const { cx, cy } = clampCenter(editor.badge, pillW, pillH, canvasW, canvasH);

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
  const cleanTitle = titleText.trim();
  if (!noText && cleanTitle) {
    ctx.save();
    const layout = fitTitleLayout(ctx, cleanTitle, editor.title.size, canvasW, canvasH);
    isTextTooSmall = layout.isTextTooSmall;
    const { cx, cy } = clampCenter(editor.title, layout.boxW, layout.boxH, canvasW, canvasH);

    ctx.translate(cx, cy);
    ctx.rotate((editor.title.rotation * Math.PI) / 180);

    ctx.font = `700 ${layout.fontSize}px ${OVERLAY_FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;

    const totalTextH = layout.lines.length * layout.lineHeight;
    const startY = -totalTextH / 2 + layout.lineHeight / 2;

    for (let i = 0; i < layout.lines.length; i++) {
      const line = layout.lines[i];
      const ly = startY + i * layout.lineHeight;

      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 4;

      if (editor.outlineWidth > 0) {
        ctx.strokeStyle = editor.outlineColor;
        ctx.lineWidth = editor.outlineWidth * 2;
        ctx.strokeText(line, 0, ly);
      }

      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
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

  return { boxes, isTextTooSmall };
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
