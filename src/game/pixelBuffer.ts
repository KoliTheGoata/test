import { FONT_3X5, hexToU32, INK } from './palette';

const colorCache = new Map<string, number>();

export function parseColor(hex: string, alpha = 255): number {
  const key = alpha === 255 ? hex : `${hex}:${alpha}`;
  const cached = colorCache.get(key);
  if (cached !== undefined) return cached;
  const val = hexToU32(hex, alpha);
  colorCache.set(key, val);
  return val;
}

export const INK_U32 = parseColor(INK);

/**
 * Integer-only RGBA pixel rasterizer backed by a Uint32Array.
 * Guarantees crisp 1px outlines and zero browser anti-aliasing blur.
 */
export class PixelBuffer {
  readonly width: number;
  readonly height: number;
  readonly data: Uint32Array;
  private imageData: ImageData | null = null;

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.data = new Uint32Array(width * height);
  }

  clear(): void {
    this.data.fill(0);
  }

  private write(x: number, y: number, col: number): void {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= this.width || iy < 0 || iy >= this.height) return;
    this.data[iy * this.width + ix] = col;
  }

  plot(x: number, y: number, color: string | number): void {
    const col = typeof color === 'number' ? color : parseColor(color);
    this.write(x, y, col);
  }

  plotAlpha(x: number, y: number, hex: string, alpha: number): void {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= this.width || iy < 0 || iy >= this.height) return;
    const a = Math.max(0, Math.min(255, Math.round(alpha))) / 255;
    if (a <= 0) return;
    const idx = iy * this.width + ix;
    const src = parseColor(hex);
    if (a >= 0.999) {
      this.data[idx] = src;
      return;
    }
    const dst = this.data[idx];
    const sr = src & 0xff;
    const sg = (src >> 8) & 0xff;
    const sb = (src >> 16) & 0xff;
    const dr = dst & 0xff;
    const dg = (dst >> 8) & 0xff;
    const db = (dst >> 16) & 0xff;
    const da = (dst >> 24) & 0xff;
    const r = Math.round(sr * a + dr * (1 - a));
    const g = Math.round(sg * a + dg * (1 - a));
    const b = Math.round(sb * a + db * (1 - a));
    const outA = Math.min(255, Math.round(255 * a + da * (1 - a)));
    this.data[idx] = (outA << 24) | (b << 16) | (g << 8) | r;
  }

  getPixel(x: number, y: number): number {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= this.width || iy < 0 || iy >= this.height) return 0;
    return this.data[iy * this.width + ix];
  }

  isOpaque(x: number, y: number): boolean {
    return (this.getPixel(x, y) >>> 24) > 0;
  }

  fillRect(x: number, y: number, w: number, h: number, color: string | number): void {
    const col = typeof color === 'number' ? color : parseColor(color);
    const x0 = Math.max(0, Math.round(x));
    const y0 = Math.max(0, Math.round(y));
    const x1 = Math.min(this.width, Math.round(x + w));
    const y1 = Math.min(this.height, Math.round(y + h));
    for (let py = y0; py < y1; py++) {
      const row = py * this.width;
      for (let px = x0; px < x1; px++) {
        this.data[row + px] = col;
      }
    }
  }

  fillRectAlpha(x: number, y: number, w: number, h: number, hex: string, alpha: number): void {
    const x0 = Math.max(0, Math.round(x));
    const y0 = Math.max(0, Math.round(y));
    const x1 = Math.min(this.width, Math.round(x + w));
    const y1 = Math.min(this.height, Math.round(y + h));
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) {
        this.plotAlpha(px, py, hex, alpha);
      }
    }
  }

  hline(x0: number, x1: number, y: number, color: string | number): void {
    const start = Math.round(Math.min(x0, x1));
    const end = Math.round(Math.max(x0, x1));
    this.fillRect(start, Math.round(y), end - start + 1, 1, color);
  }

  vline(x: number, y0: number, y1: number, color: string | number): void {
    const start = Math.round(Math.min(y0, y1));
    const end = Math.round(Math.max(y0, y1));
    this.fillRect(Math.round(x), start, 1, end - start + 1, color);
  }

  line(x0: number, y0: number, x1: number, y1: number, color: string | number): void {
    const col = typeof color === 'number' ? color : parseColor(color);
    let ix0 = Math.round(x0);
    let iy0 = Math.round(y0);
    const ix1 = Math.round(x1);
    const iy1 = Math.round(y1);
    const dx = Math.abs(ix1 - ix0);
    const dy = -Math.abs(iy1 - iy0);
    const sx = ix0 < ix1 ? 1 : -1;
    const sy = iy0 < iy1 ? 1 : -1;
    let err = dx + dy;
    while (true) {
      this.write(ix0, iy0, col);
      if (ix0 === ix1 && iy0 === iy1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        ix0 += sx;
      }
      if (e2 <= dx) {
        err += dx;
        iy0 += sy;
      }
    }
  }

  /** Filled circle centered at (cx, cy) using pixel-art friendly radius sampling */
  fillCircle(cx: number, cy: number, r: number, color: string | number): void {
    const col = typeof color === 'number' ? color : parseColor(color);
    const r2 = (r + 0.35) * (r + 0.35);
    const ir = Math.ceil(r + 1);
    const icx = Math.round(cx);
    const icy = Math.round(cy);
    for (let dy = -ir; dy <= ir; dy++) {
      for (let dx = -ir; dx <= ir; dx++) {
        if (dx * dx + dy * dy <= r2) {
          this.write(icx + dx, icy + dy, col);
        }
      }
    }
  }

  /** Filled ellipse centered at (cx, cy) with radii (rx, ry) */
  fillEllipse(cx: number, cy: number, rx: number, ry: number, color: string | number): void {
    if (rx <= 0 || ry <= 0) return;
    const col = typeof color === 'number' ? color : parseColor(color);
    const icx = Math.round(cx);
    const icy = Math.round(cy);
    const irx = Math.ceil(rx + 1);
    const iry = Math.ceil(ry + 1);
    const erx = rx + 0.35;
    const ery = ry + 0.35;
    for (let dy = -iry; dy <= iry; dy++) {
      const ny = dy / ery;
      for (let dx = -irx; dx <= irx; dx++) {
        const nx = dx / erx;
        if (nx * nx + ny * ny <= 1) {
          this.write(icx + dx, icy + dy, col);
        }
      }
    }
  }

  /** Rounded rectangle with crisp pixel corners */
  fillRoundedRect(
    x: number,
    y: number,
    w: number,
    h: number,
    radius: number,
    color: string | number,
  ): void {
    const col = typeof color === 'number' ? color : parseColor(color);
    const ix = Math.round(x);
    const iy = Math.round(y);
    const iw = Math.round(w);
    const ih = Math.round(h);
    const r = Math.max(0, Math.min(radius, Math.floor(Math.min(iw, ih) / 2)));
    for (let py = 0; py < ih; py++) {
      for (let px = 0; px < iw; px++) {
        let inside = true;
        if (px < r && py < r) {
          const dx = r - px - 0.5;
          const dy = r - py - 0.5;
          inside = dx * dx + dy * dy <= (r + 0.25) * (r + 0.25);
        } else if (px >= iw - r && py < r) {
          const dx = px - (iw - r) + 0.5;
          const dy = r - py - 0.5;
          inside = dx * dx + dy * dy <= (r + 0.25) * (r + 0.25);
        } else if (px < r && py >= ih - r) {
          const dx = r - px - 0.5;
          const dy = py - (ih - r) + 0.5;
          inside = dx * dx + dy * dy <= (r + 0.25) * (r + 0.25);
        } else if (px >= iw - r && py >= ih - r) {
          const dx = px - (iw - r) + 0.5;
          const dy = py - (ih - r) + 0.5;
          inside = dx * dx + dy * dy <= (r + 0.25) * (r + 0.25);
        }
        if (inside) {
          this.write(ix + px, iy + py, col);
        }
      }
    }
  }

  /** Filled triangle from 3 vertices */
  fillTriangle(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color: string | number,
  ): void {
    const col = typeof color === 'number' ? color : parseColor(color);
    const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2)));
    const maxX = Math.min(this.width - 1, Math.ceil(Math.max(x0, x1, x2)));
    const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2)));
    const maxY = Math.min(this.height - 1, Math.ceil(Math.max(y0, y1, y2)));
    const area = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0);
    if (Math.abs(area) < 0.001) return;
    const sign = area > 0 ? 1 : -1;
    for (let py = minY; py <= maxY; py++) {
      const cy = py + 0.5;
      for (let px = minX; px <= maxX; px++) {
        const cx = px + 0.5;
        const w0 = ((x1 - x0) * (cy - y0) - (y1 - y0) * (cx - x0)) * sign;
        const w1 = ((x2 - x1) * (cy - y1) - (y2 - y1) * (cx - x1)) * sign;
        const w2 = ((x0 - x2) * (cy - y2) - (y0 - y2) * (cx - x2)) * sign;
        if (w0 >= -0.05 && w1 >= -0.05 && w2 >= -0.05) {
          this.data[py * this.width + px] = col;
        }
      }
    }
  }

  /**
   * Computes half-width for a wide, rounded-shoulder soft trapezoid torso
   * (t=0 at top shoulders, t=1 at flat bottom). Zero pointy cone/triangle apex!
   */
  static domeHalfWidth(t: number, maxHalfW: number): number {
    if (t <= 0) return 0;
    const clamped = Math.min(1, t);
    // Gentle outward taper from sturdy shoulders (84% width) to flat hem (100% width)
    const shoulderW = maxHalfW * 0.86;
    const taperW = shoulderW + (maxHalfW - shoulderW) * clamped;
    // Soft rounded shoulder corners across the top 20% of the torso height
    const cornerZone = 0.21;
    if (clamped < cornerZone) {
      const k = 1 - clamped / cornerZone; // 1 at very top edge -> 0 once past shoulder curve
      return taperW * Math.sqrt(Math.max(0, 1 - k * k * 0.72));
    }
    return taperW;
  }

  /** Fill a clean rounded-shoulder soft trapezoid torso with flat bottom */
  fillDome(
    cx: number,
    topY: number,
    bottomY: number,
    maxHalfW: number,
    color: string | number,
  ): void {
    const col = typeof color === 'number' ? color : parseColor(color);
    const height = bottomY - topY;
    for (let py = Math.round(topY); py <= Math.round(bottomY); py++) {
      const t = (py - topY + 0.5) / Math.max(1, height + 0.5);
      const hw = Math.round(PixelBuffer.domeHalfWidth(t, maxHalfW));
      for (let dx = -hw; dx <= hw; dx++) {
        this.write(Math.round(cx) + dx, py, col);
      }
    }
  }

  /** Draw a 3x5 bitmap pixel string */
  drawText(
    text: string,
    x: number,
    y: number,
    color: string | number,
    scale = 1,
    align: 'left' | 'center' | 'right' = 'left',
  ): void {
    const col = typeof color === 'number' ? color : parseColor(color);
    const upper = text.toUpperCase();
    const charW = 3 * scale;
    const gap = 1 * scale;
    const totalW = upper.length > 0 ? upper.length * (charW + gap) - gap : 0;
    let startX = Math.round(x);
    if (align === 'center') startX = Math.round(x - totalW / 2);
    if (align === 'right') startX = Math.round(x - totalW);
    const startY = Math.round(y);
    for (let i = 0; i < upper.length; i++) {
      const glyph = FONT_3X5[upper[i]] ?? FONT_3X5[' '];
      const gx = startX + i * (charW + gap);
      for (let r = 0; r < glyph.length; r++) {
        const row = glyph[r];
        for (let c = 0; c < row.length; c++) {
          if (row[c] === '1') {
            this.fillRect(gx + c * scale, startY + r * scale, scale, scale, col);
          }
        }
      }
    }
  }

  /**
   * Blit a source PixelBuffer onto this buffer, adding a razor-sharp 1px
   * 4-connected dark ink outline around every opaque pixel.
   * Supports horizontal flip and per-row vertical shear (for sprint forward lean).
   */
  blit(
    src: PixelBuffer,
    dstX: number,
    dstY: number,
    options?: {
      outline?: string | number;
      flipX?: boolean;
      shearPivotY?: number;
      shearFactor?: number;
    },
  ): void {
    const flipX = options?.flipX ?? false;
    const outlineCol =
      options?.outline === undefined
        ? null
        : typeof options.outline === 'number'
          ? options.outline
          : parseColor(options.outline);
    const sw = src.width;
    const sh = src.height;
    const sdata = src.data;
    const shearFactor = options?.shearFactor ?? 0;
    const pivotY = options?.shearPivotY ?? sh;
    const ox = Math.round(dstX);
    const oy = Math.round(dstY);

    // 1. Outline pass (draws behind interior pixels)
    if (outlineCol !== null) {
      for (let sy = 0; sy < sh; sy++) {
        const shearDx = shearFactor !== 0 ? Math.round((pivotY - sy) * shearFactor) : 0;
        const dy = oy + sy;
        if (dy < -1 || dy > this.height) continue;
        const srow = sy * sw;
        for (let sx = 0; sx < sw; sx++) {
          if ((sdata[srow + sx] >>> 24) === 0) continue;
          const fsx = flipX ? sw - 1 - sx : sx;
          const dx = ox + fsx + shearDx;
          // 4-connected thin crisp outline (OMORI style)
          if (sx === 0 || (sdata[srow + sx - 1] >>> 24) === 0) {
            this.write(dx + (flipX ? 1 : -1), dy, outlineCol);
          }
          if (sx === sw - 1 || (sdata[srow + sx + 1] >>> 24) === 0) {
            this.write(dx + (flipX ? -1 : 1), dy, outlineCol);
          }
          if (sy === 0 || (sdata[(sy - 1) * sw + sx] >>> 24) === 0) {
            this.write(dx, dy - 1, outlineCol);
          }
          if (sy === sh - 1 || (sdata[(sy + 1) * sw + sx] >>> 24) === 0) {
            this.write(dx, dy + 1, outlineCol);
          }
        }
      }
    }

    // 2. Interior pixel pass
    for (let sy = 0; sy < sh; sy++) {
      const shearDx = shearFactor !== 0 ? Math.round((pivotY - sy) * shearFactor) : 0;
      const dy = oy + sy;
      if (dy < 0 || dy >= this.height) continue;
      const srow = sy * sw;
      const drow = dy * this.width;
      for (let sx = 0; sx < sw; sx++) {
        const col = sdata[srow + sx];
        if ((col >>> 24) === 0) continue;
        const fsx = flipX ? sw - 1 - sx : sx;
        const dx = ox + fsx + shearDx;
        if (dx < 0 || dx >= this.width) continue;
        this.data[drow + dx] = col;
      }
    }
  }

  /**
   * Nearest-neighbor crisp pixel rotation blit around a source pivot mapped to (dstX, dstY).
   * Keeps every pixel razor-sharp with zero browser anti-aliasing during collapse/crawl animations.
   */
  blitRotated(
    src: PixelBuffer,
    dstX: number,
    dstY: number,
    pivotX: number,
    pivotY: number,
    angleRad: number,
    options?: {
      outline?: string | number;
      flipX?: boolean;
      scaleY?: number;
    },
  ): void {
    const flipX = options?.flipX ?? false;
    const scaleY = options?.scaleY ?? 1;
    const outlineCol =
      options?.outline === undefined
        ? null
        : typeof options.outline === 'number'
          ? options.outline
          : parseColor(options.outline);
    const sw = src.width;
    const sh = src.height;
    const sdata = src.data;
    const cos = Math.cos(angleRad);
    const sin = Math.sin(angleRad);
    const rBound = Math.ceil(Math.hypot(sw, sh) * Math.max(1, Math.abs(scaleY)));
    const ox = Math.round(dstX);
    const oy = Math.round(dstY);

    const sample = (dx: number, dy: number): number => {
      // Inverse rotate from destination space back to source pixel
      const rx = dx * cos + dy * sin;
      const ry = (-dx * sin + dy * cos) / (scaleY || 1);
      const sxRaw = Math.round(rx + pivotX);
      const sy = Math.round(ry + pivotY);
      const sx = flipX ? sw - 1 - sxRaw : sxRaw;
      if (sx < 0 || sx >= sw || sy < 0 || sy >= sh) return 0;
      return sdata[sy * sw + sx];
    };

    const minX = Math.max(0, ox - rBound);
    const maxX = Math.min(this.width - 1, ox + rBound);
    const minY = Math.max(0, oy - rBound);
    const maxY = Math.min(this.height - 1, oy + rBound);

    for (let py = minY; py <= maxY; py++) {
      const dy = py - oy;
      const row = py * this.width;
      for (let px = minX; px <= maxX; px++) {
        const dx = px - ox;
        const col = sample(dx, dy);
        if ((col >>> 24) > 0) {
          this.data[row + px] = col;
        } else if (outlineCol !== null) {
          if (
            (sample(dx - 1, dy) >>> 24) > 0 ||
            (sample(dx + 1, dy) >>> 24) > 0 ||
            (sample(dx, dy - 1) >>> 24) > 0 ||
            (sample(dx, dy + 1) >>> 24) > 0
          ) {
            this.data[row + px] = outlineCol;
          }
        }
      }
    }
  }

  /** Mask-copy only pixels inside an existing opaque region of this buffer */
  fillCircleClipped(
    cx: number,
    cy: number,
    r: number,
    color: string | number,
    predicate: (px: number, py: number) => boolean,
  ): void {
    const col = typeof color === 'number' ? color : parseColor(color);
    const r2 = (r + 0.35) * (r + 0.35);
    const ir = Math.ceil(r + 1);
    const icx = Math.round(cx);
    const icy = Math.round(cy);
    for (let dy = -ir; dy <= ir; dy++) {
      for (let dx = -ir; dx <= ir; dx++) {
        const px = icx + dx;
        const py = icy + dy;
        if (dx * dx + dy * dy <= r2 && predicate(px, py)) {
          this.write(px, py, col);
        }
      }
    }
  }

  flush(ctx: CanvasRenderingContext2D): void {
    if (!this.imageData) {
      this.imageData = ctx.createImageData(this.width, this.height);
    }
    const bytes = new Uint8ClampedArray(this.data.buffer);
    this.imageData.data.set(bytes);
    ctx.putImageData(this.imageData, 0, 0);
  }
}
