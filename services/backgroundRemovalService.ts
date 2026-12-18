const IMGLY_PUBLIC_PATH =
  'https://staticimgly.com/@imgly/background-removal-data/1.7.0/dist/';
const CUTOUT_TIMEOUT_MS = 90000;

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read cutout image data.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read cutout image data.'));
    reader.readAsDataURL(blob);
  });
}

function trimTransparentPadding(dataUrl: string): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      if (!w || !h) {
        resolve(dataUrl);
        return;
      }

      const scanCanvas = document.createElement('canvas');
      scanCanvas.width = w;
      scanCanvas.height = h;
      const sctx = scanCanvas.getContext('2d');
      if (!sctx) {
        resolve(dataUrl);
        return;
      }
      sctx.drawImage(img, 0, 0);
      const { data } = sctx.getImageData(0, 0, w, h);

      let minX = w;
      let minY = h;
      let maxX = -1;
      let maxY = -1;

      for (let y = 0; y < h; y++) {
        const rowOffset = y * w * 4;
        for (let x = 0; x < w; x++) {
          const alpha = data[rowOffset + x * 4 + 3];
          if (alpha > 12) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }

      if (maxX < minX || maxY < minY) {
        resolve(dataUrl);
        return;
      }

      // Small 4px safety padding so edge anti-aliasing is preserved
      const pad = 4;
      const sx = Math.max(0, minX - pad);
      const sy = Math.max(0, minY - pad);
      const ex = Math.min(w - 1, maxX + pad);
      const ey = Math.min(h - 1, maxY + pad);
      const tw = ex - sx + 1;
      const th = ey - sy + 1;

      const outCanvas = document.createElement('canvas');
      outCanvas.width = tw;
      outCanvas.height = th;
      const octx = outCanvas.getContext('2d');
      if (!octx) {
        resolve(dataUrl);
        return;
      }
      octx.drawImage(scanCanvas, sx, sy, tw, th, 0, 0, tw, th);
      resolve(outCanvas.toDataURL('image/png'));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export async function removePersonBackground(
  imageDataUrl: string,
  onProgress?: (statusText: string) => void
): Promise<string> {
  onProgress?.('Removing background… first time may take a moment');

  const { removeBackground } = await import('@imgly/background-removal');

  const runPromise = removeBackground(imageDataUrl, {
    publicPath: IMGLY_PUBLIC_PATH,
    model: 'isnet_fp16',
    output: {
      format: 'image/png',
      quality: 0.92,
    },
    progress: (key, current, total) => {
      if (total > 0) {
        const pct = Math.min(99, Math.round((current / total) * 100));
        if (key.includes('fetch')) {
          onProgress?.(`Removing background… loading AI model (${pct}%)`);
        } else {
          onProgress?.(`Removing background… processing (${pct}%)`);
        }
      }
    },
  });

  const timeoutPromise = new Promise<never>((_, reject) => {
    window.setTimeout(() => {
      reject(new Error('Background removal timed out. Please retry or use the framed photo.'));
    }, CUTOUT_TIMEOUT_MS);
  });

  const resultBlob = await Promise.race([runPromise, timeoutPromise]);
  const rawCutoutDataUrl = await blobToDataUrl(resultBlob);
  return await trimTransparentPadding(rawCutoutDataUrl);
}
