function classifyHue(r: number, g: number, b: number): string | null {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  if (delta < 28) return null;

  let hue = 0;
  if (max === r) {
    hue = ((g - b) / delta) % 6;
  } else if (max === g) {
    hue = (b - r) / delta + 2;
  } else {
    hue = (r - g) / delta + 4;
  }
  hue = Math.round(hue * 60);
  if (hue < 0) hue += 360;

  if (hue < 20 || hue >= 340) return 'warm red';
  if (hue < 45) return 'warm orange';
  if (hue < 70) return 'golden yellow';
  if (hue < 160) return 'emerald green';
  if (hue < 210) return 'cool cyan';
  if (hue < 260) return 'deep blue';
  return 'violet purple';
}

export function analyzeReferenceStyle(imageDataUrl: string): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const size = 48;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve('clean creator-thumbnail lighting and balanced composition');
        return;
      }

      ctx.drawImage(img, 0, 0, size, size);
      const { data } = ctx.getImageData(0, 0, size, size);

      let totalLum = 0;
      let leftEnergy = 0;
      let rightEnergy = 0;
      const hueCounts: Record<string, number> = {};
      const totalPixels = size * size;

      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const i = (y * size + x) * 4;
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          totalLum += lum;

          const sat = Math.max(r, g, b) - Math.min(r, g, b);
          if (x < size / 2) leftEnergy += sat;
          else rightEnergy += sat;

          const hueLabel = classifyHue(r, g, b);
          if (hueLabel) {
            hueCounts[hueLabel] = (hueCounts[hueLabel] || 0) + 1;
          }
        }
      }

      const avgLum = totalLum / totalPixels;
      const lighting =
        avgLum < 85
          ? 'dark moody lighting'
          : avgLum > 170
          ? 'bright airy studio lighting'
          : 'balanced natural lighting';

      const topHues = Object.entries(hueCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 2)
        .map(([name]) => name);

      const palette =
        topHues.length > 0 ? `${topHues.join(' and ')} colour palette` : 'clean neutral palette';

      const layout =
        rightEnergy > leftEnergy * 1.15
          ? 'strong right-side focal emphasis with open left space'
          : 'clean balanced scene framing';

      resolve(`${lighting}, ${palette}, ${layout}`);
    };
    img.onerror = () => resolve('clean creator-thumbnail lighting and balanced composition');
    img.src = imageDataUrl;
  });
}
