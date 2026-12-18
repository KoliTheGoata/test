import { TRACKSUIT } from './palette';
import { PixelBuffer } from './pixelBuffer';
import type { ColorRamp, GenderStyle, HairStyleDef } from './types';

export const HEAD_RADIUS = 21;

export const MALE_HAIRSTYLES: HairStyleDef[] = [
  { id: 1, name: 'Messy Spiky', gender: 'male' },
  { id: 2, name: 'Side Part', gender: 'male' },
  { id: 3, name: 'Buzzcut', gender: 'male' },
  { id: 4, name: 'Bowl Cut', gender: 'male' },
  { id: 5, name: 'Curly Mop', gender: 'male' },
  { id: 6, name: 'Slicked Back', gender: 'male' },
  { id: 7, name: 'Undercut', gender: 'male' },
  { id: 8, name: 'Mullet', gender: 'male' },
  { id: 9, name: 'Soft Bangs', gender: 'male' },
  { id: 10, name: 'Shaggy', gender: 'male' },
  { id: 11, name: 'High Fade', gender: 'male' },
  { id: 12, name: 'Middle Part', gender: 'male' },
];

export const FEMALE_HAIRSTYLES: HairStyleDef[] = [
  { id: 1, name: 'Twin Braids', gender: 'female' },
  { id: 2, name: 'High Ponytail', gender: 'female' },
  { id: 3, name: 'Bob Cut', gender: 'female' },
  { id: 4, name: 'Long Straight', gender: 'female' },
  { id: 5, name: 'Messy Bun', gender: 'female' },
  { id: 6, name: 'Wavy Shoulder', gender: 'female' },
  { id: 7, name: 'Twin Tails', gender: 'female' },
  { id: 8, name: 'Pixie Cut', gender: 'female' },
  { id: 9, name: 'Hime Cut', gender: 'female' },
  { id: 10, name: 'Side Braid', gender: 'female' },
  { id: 11, name: 'Curly Afro Puff', gender: 'female' },
  { id: 12, name: 'Half-Up', gender: 'female' },
];

export function getHairStyle(gender: GenderStyle, index: number): HairStyleDef {
  const list = gender === 'male' ? MALE_HAIRSTYLES : FEMALE_HAIRSTYLES;
  return list[((index % list.length) + list.length) % list.length];
}

/**
 * Clean 2-tone cel-shaded crown cap hugging the top/back of the round circle head.
 * Zero stipple noise; one crisp base color + one subtle back-edge shadow tone.
 */
function drawCrownCap(
  buf: PixelBuffer,
  hx: number,
  hy: number,
  color: ColorRamp,
  options?: {
    topLift?: number;
    frontDrop?: number;
    backDrop?: number;
    sideWidth?: number;
    band?: boolean;
  },
): void {
  const topLift = options?.topLift ?? 3;
  const frontDrop = options?.frontDrop ?? -9;
  const backDrop = options?.backDrop ?? 8;
  const sideWidth = options?.sideWidth ?? 2;
  const outerR = HEAD_RADIUS + sideWidth;

  for (let dy = -(HEAD_RADIUS + topLift + 4); dy <= backDrop + 4; dy++) {
    for (let dx = -outerR - 3; dx <= outerR + 2; dx++) {
      const ny = (dy + topLift * 0.5) / (HEAD_RADIUS + topLift * 0.6);
      const nx = dx / outerR;
      if (nx * nx + ny * ny > 1) continue;

      // Diagonal hairline: higher in front (+X) to keep eyes clear, lower in back (-X)
      const t = (dx + outerR) / (2 * outerR);
      const cutY = backDrop * (1 - t) + frontDrop * t;
      if (dy <= cutY) {
        buf.plot(hx + dx, hy + dy, dx < -9 ? color.shade : color.base);
      }
    }
  }

  // Single minimal cel-shine arc on smooth hair crowns (optional, no noisy dots)
  if (options?.band !== false) {
    for (let dx = -8; dx <= 6; dx++) {
      const py = hy - 16 + Math.round((dx * dx) / 38);
      if (buf.isOpaque(hx + dx, py)) {
        buf.plot(hx + dx, py, color.light);
      }
    }
  }
}

/** Add a clean tapered hair tuft/spike attached to the crown */
function drawSpike(
  buf: PixelBuffer,
  x0: number,
  y0: number,
  tipX: number,
  tipY: number,
  halfBase: number,
  color: string,
): void {
  const vx = tipX - x0;
  const vy = tipY - y0;
  const len = Math.hypot(vx, vy) || 1;
  const nx = -vy / len;
  const ny = vx / len;
  buf.fillTriangle(
    x0 + nx * halfBase,
    y0 + ny * halfBase,
    x0 - nx * halfBase,
    y0 - ny * halfBase,
    tipX,
    tipY,
    color,
  );
}

/** Draw a clean connected braid using simple 2-tone alternating ovals */
function drawBraidStrand(
  buf: PixelBuffer,
  startX: number,
  startY: number,
  length: number,
  width: number,
  swayX: number,
  color: ColorRamp,
  tieColor: string = TRACKSUIT.base,
): void {
  const segH = 6;
  const segs = Math.floor(length / segH);
  for (let i = 0; i < segs; i++) {
    const t = i / Math.max(1, segs - 1);
    const sx = startX + swayX * t * t;
    const sy = startY + i * segH;
    const rx = Math.max(2.6, width - t * 0.7);
    buf.fillEllipse(sx, sy + 2, rx, 3.8, i % 2 === 0 ? color.base : color.shade);
  }
  const endX = startX + swayX;
  const endY = startY + segs * segH;
  buf.fillRoundedRect(endX - 3, endY - 1, 7, 3, 1, tieColor);
  buf.fillEllipse(endX + swayX * 0.08, endY + 4, 2.8, 3.4, color.base);
}

/** Draw a crisp flat hair tie band */
function drawHairTie(buf: PixelBuffer, x: number, y: number, color = TRACKSUIT.base): void {
  buf.fillRoundedRect(x - 3, y - 2, 6, 4, 1, color);
}

/** Draw a connected side lock curving downward from the crown cap */
function drawSideLock(
  buf: PixelBuffer,
  x: number,
  y: number,
  len: number,
  width: number,
  swayX: number,
  color: ColorRamp,
): void {
  for (let i = 0; i < len; i++) {
    const t = i / Math.max(1, len - 1);
    const ox = x + swayX * t * t * 0.4;
    const w = Math.max(2, Math.round(width * (1 - t * 0.35)));
    buf.fillRect(ox - w / 2, y + i, w, 1, t > 0.75 ? color.shade : color.base);
  }
}

export function drawBackHair(
  buf: PixelBuffer,
  gender: GenderStyle,
  hairIndex: number,
  hx: number,
  hy: number,
  color: ColorRamp,
  swayX: number,
  swayY: number,
): void {
  const id = (hairIndex % 12) + 1;
  const sx = swayX;
  const sy = swayY;

  if (gender === 'male') {
    switch (id) {
      case 1: // Messy Spiky back tufts
        drawSpike(buf, hx - 14, hy - 8, hx - 26 + sx * 0.5, hy - 14 + sy * 0.3, 5, color.shade);
        drawSpike(buf, hx - 16, hy + 1, hx - 26 + sx * 0.5, hy + 4 + sy * 0.3, 4.5, color.shade);
        break;
      case 5: // Curly Mop fullness
        buf.fillCircle(hx - 16 + sx * 0.2, hy - 2, 9, color.shade);
        buf.fillCircle(hx - 14 + sx * 0.2, hy + 7, 8, color.shade);
        buf.fillCircle(hx - 9 + sx * 0.15, hy + 12, 6.5, color.shade);
        break;
      case 8: // Mullet back drape
        buf.fillEllipse(hx - 16 + sx * 0.25, hy + 7, 8, 12, color.shade);
        drawSpike(buf, hx - 19 + sx * 0.35, hy + 10, hx - 26 + sx * 0.8, hy + 24 + sy * 0.4, 6, color.base);
        drawSpike(buf, hx - 12 + sx * 0.35, hy + 12, hx - 16 + sx * 0.8, hy + 29 + sy * 0.5, 6, color.shade);
        drawSpike(buf, hx - 7 + sx * 0.3, hy + 12, hx - 8 + sx * 0.7, hy + 26 + sy * 0.4, 5, color.shade);
        break;
      case 10: // Shaggy back neck flips
        buf.fillEllipse(hx - 14 + sx * 0.2, hy + 8, 9, 10, color.shade);
        drawSpike(buf, hx - 17, hy + 10, hx - 25 + sx * 0.5, hy + 17 + sy * 0.3, 5, color.base);
        drawSpike(buf, hx - 12, hy + 13, hx - 17 + sx * 0.5, hy + 21 + sy * 0.3, 4.5, color.shade);
        break;
      default:
        break;
    }
    return;
  }

  // FEMALE BACK HAIR (clean 2-tone cel shaded)
  switch (id) {
    case 1: { // Twin Braids
      drawBraidStrand(buf, hx - 16, hy + 5, 32, 4.2, sx * 0.9 - 2, color, TRACKSUIT.base);
      drawBraidStrand(buf, hx + 11, hy + 10, 24, 3.6, sx * 0.8 + 2, color, TRACKSUIT.base);
      break;
    }
    case 2: { // High Ponytail
      const px = hx - 19;
      const py = hy - 14;
      drawHairTie(buf, px + 2, py + 2, TRACKSUIT.base);
      buf.fillEllipse(px - 7 + sx * 0.45, py + 4 + sy * 0.25, 7.5, 8, color.base);
      buf.fillEllipse(px - 11 + sx * 0.8, py + 16 + sy * 0.45, 6.8, 12, color.base);
      buf.fillEllipse(px - 9 + sx * 0.8, py + 17 + sy * 0.45, 4.5, 10, color.shade);
      drawSpike(buf, px - 13 + sx * 0.9, py + 20, px - 17 + sx * 1.3, py + 35 + sy * 0.7, 5.5, color.base);
      break;
    }
    case 3: { // Bob Cut back curve
      buf.fillEllipse(hx - 12 + sx * 0.2, hy + 8, 12, 13, color.shade);
      buf.fillEllipse(hx - 1, hy + 13, 14, 10, color.shade);
      break;
    }
    case 4: { // Long Straight
      for (let y = hy - 4; y <= hy + 42; y++) {
        const t = Math.max(0, (y - (hy - 4)) / 46);
        const shift = sx * t * t * 0.9;
        const left = Math.round(hx - 22 - t * 2 + shift);
        const right = Math.round(hx + 16 + t * 2 + shift * 0.4);
        buf.hline(left, right, y, color.base);
        buf.hline(left, left + 5, y, color.shade);
      }
      for (let k = -19; k <= 14; k += 8) {
        drawSpike(buf, hx + k + sx * 0.8, hy + 40, hx + k + 1 + sx * 1.0, hy + 47 + sy * 0.3, 3.8, color.base);
      }
      break;
    }
    case 5: { // Messy Bun
      const bx = hx - 19 + sx * 0.15;
      const by = hy - 14 + sy * 0.15;
      buf.fillCircle(bx, by, 10, color.base);
      buf.fillCircle(bx - 3, by + 3, 6.5, color.shade);
      drawHairTie(buf, bx + 6, by + 5, TRACKSUIT.base);
      break;
    }
    case 6: { // Wavy Shoulder-Length
      for (let y = hy - 2; y <= hy + 26; y++) {
        const t = (y - (hy - 2)) / 28;
        const wave = Math.sin(y * 0.34) * 2.2 + sx * t * t * 0.8;
        const left = Math.round(hx - 22 - t * 2 + wave);
        const right = Math.round(hx + 14 + t * 2 + wave * 0.35);
        buf.hline(left, right, y, color.base);
        buf.hline(left, left + 5, y, color.shade);
      }
      buf.fillCircle(hx - 21 + sx * 0.7, hy + 24, 6, color.base);
      buf.fillCircle(hx - 11 + sx * 0.6, hy + 26, 6, color.shade);
      buf.fillCircle(hx - 1 + sx * 0.5, hy + 25, 6, color.shade);
      buf.fillCircle(hx + 10 + sx * 0.4, hy + 24, 5.5, color.base);
      break;
    }
    case 7: { // Twin Tails
      drawHairTie(buf, hx + 16, hy - 14, TRACKSUIT.base);
      buf.fillEllipse(hx + 22 + sx * 0.5, hy - 6, 5.5, 9, color.shade);
      drawSpike(buf, hx + 20 + sx * 0.7, hy, hx + 24 + sx * 1.0, hy + 17 + sy * 0.3, 5, color.shade);

      drawHairTie(buf, hx - 19, hy - 11, TRACKSUIT.base);
      buf.fillEllipse(hx - 24 + sx * 0.45, hy - 3, 7, 10, color.base);
      buf.fillEllipse(hx - 27 + sx * 0.8, hy + 11 + sy * 0.3, 6.2, 12.5, color.base);
      drawSpike(buf, hx - 28 + sx * 0.9, hy + 17, hx - 31 + sx * 1.3, hy + 32 + sy * 0.5, 5.2, color.shade);
      break;
    }
    case 9: { // Hime Cut (clean straight back panel)
      for (let y = hy - 2; y <= hy + 39; y++) {
        const t = (y - (hy - 2)) / 41;
        const shift = sx * t * t * 0.8;
        buf.hline(hx - 22 + shift, hx + 15 + shift * 0.35, y, color.base);
        buf.hline(hx - 22 + shift, hx - 17 + shift, y, color.shade);
      }
      buf.hline(hx - 22 + sx * 0.8, hx + 15 + sx * 0.3, hy + 40, color.shade);
      break;
    }
    case 10: { // Side Braid
      buf.fillEllipse(hx - 13 + sx * 0.2, hy + 8, 10, 12, color.shade);
      drawBraidStrand(buf, hx - 15, hy + 10, 30, 5.0, sx * 0.9 + 2, color, TRACKSUIT.base);
      break;
    }
    case 11: { // Curly Afro Puff
      buf.fillCircle(hx - 5, hy - 7, 22, color.shade);
      buf.fillCircle(hx - 15, hy - 14, 11, color.base);
      buf.fillCircle(hx - 23, hy - 3, 10.5, color.shade);
      buf.fillCircle(hx - 21, hy + 9, 10, color.shade);
      buf.fillCircle(hx - 11, hy + 15, 9, color.shade);
      buf.fillCircle(hx - 5, hy - 22, 11.5, color.base);
      buf.fillCircle(hx + 7, hy - 19, 10, color.base);
      buf.fillCircle(hx + 16, hy - 12, 8.5, color.base);
      break;
    }
    case 12: { // Half-Up
      for (let y = hy + 2; y <= hy + 32; y++) {
        const t = (y - (hy + 2)) / 30;
        const shift = sx * t * t * 0.75;
        buf.hline(hx - 22 - t * 2 + shift, hx + 14 + t * 2 + shift * 0.35, y, color.base);
        buf.hline(hx - 22 - t * 2 + shift, hx - 17 - t * 2 + shift, y, color.shade);
      }
      drawSpike(buf, hx - 19 + sx * 0.8, hy + 29, hx - 23 + sx * 1.1, hy + 38 + sy * 0.3, 5, color.base);
      drawSpike(buf, hx - 8 + sx * 0.7, hy + 30, hx - 9 + sx * 1.0, hy + 39 + sy * 0.3, 5, color.shade);
      drawSpike(buf, hx + 4 + sx * 0.5, hy + 30, hx + 6 + sx * 0.8, hy + 37 + sy * 0.3, 5, color.base);
      break;
    }
    default:
      break;
  }
}

export function drawFrontHair(
  buf: PixelBuffer,
  gender: GenderStyle,
  hairIndex: number,
  hx: number,
  hy: number,
  color: ColorRamp,
  swayX: number,
  _swayY: number,
): void {
  const id = (hairIndex % 12) + 1;
  const sx = swayX * 0.3;

  if (gender === 'male') {
    switch (id) {
      case 1: { // Messy Spiky (all spikes anchored firmly into crown!)
        drawCrownCap(buf, hx, hy, color, { topLift: 4, frontDrop: -9, backDrop: 9, sideWidth: 2 });
        drawSpike(buf, hx - 13, hy - 14, hx - 23 + sx, hy - 24, 6, color.base);
        drawSpike(buf, hx - 3, hy - 19, hx - 5 + sx, hy - 31, 6.5, color.base);
        drawSpike(buf, hx + 6, hy - 18, hx + 11 + sx, hy - 29, 5.5, color.base);
        drawSpike(buf, hx + 13, hy - 13, hx + 21 + sx, hy - 19, 4.5, color.base);
        drawSpike(buf, hx - 2, hy - 10, hx + 1, hy - 2, 4, color.base);
        drawSpike(buf, hx + 5, hy - 12, hx + 8, hy - 5, 3, color.base);
        drawSpike(buf, hx - 13, hy - 5, hx - 11, hy + 7, 4, color.shade);
        break;
      }
      case 2: { // Side Part (sideburn connected directly to crown cap!)
        drawCrownCap(buf, hx, hy, color, { topLift: 4, frontDrop: -10, backDrop: 9, sideWidth: 2 });
        buf.fillEllipse(hx + 6, hy - 18, 12, 5.5, color.base);
        drawSpike(buf, hx + 13, hy - 16, hx + 21, hy - 9, 4.2, color.base);
        // Subtle part crease
        buf.line(hx - 4, hy - 22, hx - 2, hy - 15, color.shade);
        break;
      }
      case 3: { // Buzzcut (clean solid short-cropped cap, zero stipple noise!)
        for (let dy = -22; dy <= 7; dy++) {
          for (let dx = -22; dx <= 21; dx++) {
            const d = dx * dx + dy * dy;
            if (d > (HEAD_RADIUS + 0.5) * (HEAD_RADIUS + 0.5)) continue;
            const t = (dx + 22) / 44;
            const cutY = 6 * (1 - t) - 11 * t;
            if (dy <= cutY) {
              buf.plot(hx + dx, hy + dy, dx < -7 ? color.shade : color.base);
            }
          }
        }
        buf.hline(hx - 7, hx + 5, hy - 16, color.light);
        break;
      }
      case 4: { // Bowl Cut (clean straight rounded fringe hugging head!)
        drawCrownCap(buf, hx, hy, color, { topLift: 5, frontDrop: -6, backDrop: 7, sideWidth: 2.5 });
        // Thick smooth fringe across brow, cleanly tucked within head width
        buf.fillRoundedRect(hx - 21, hy - 11, 39, 6, 2, color.base);
        buf.hline(hx - 14, hx + 17, hy - 6, color.shade);
        buf.hline(hx - 11, hx + 9, hy - 16, color.light);
        break;
      }
      case 5: { // Curly Mop
        drawCrownCap(buf, hx, hy, color, { topLift: 5, frontDrop: -10, backDrop: 8, sideWidth: 2, band: false });
        const curls: [number, number, number, string][] = [
          [-16, -15, 7, color.shade],
          [-6, -21, 7.5, color.base],
          [5, -21, 7, color.base],
          [14, -15, 6, color.base],
          [-19, -5, 6.5, color.shade],
          [-12, -10, 6, color.base],
          [-2, -12, 6, color.base],
          [7, -12, 5.2, color.base],
          [-15, 3, 5.5, color.shade],
        ];
        for (const [cx, cy, r, c] of curls) {
          buf.fillCircle(hx + cx, hy + cy, r, c);
        }
        buf.hline(hx - 7, hx - 5, hy - 23, color.light);
        buf.hline(hx + 4, hx + 6, hy - 23, color.light);
        break;
      }
      case 6: { // Slicked Back (connected smooth back-swept silhouette)
        drawCrownCap(buf, hx, hy, color, { topLift: 4, frontDrop: -13, backDrop: 9, sideWidth: 2 });
        buf.line(hx + 9, hy - 18, hx - 12, hy - 15, color.light);
        buf.line(hx + 5, hy - 14, hx - 15, hy - 10, color.shade);
        drawSpike(buf, hx - 14, hy - 14, hx - 24 + sx, hy - 13, 4.5, color.shade);
        drawSpike(buf, hx - 17, hy - 5, hx - 25 + sx, hy - 2, 4, color.shade);
        break;
      }
      case 7: { // Undercut (FIXED: fully connected crown cap + bold swept top, zero floating block!)
        drawCrownCap(buf, hx, hy, color, { topLift: 3, frontDrop: -12, backDrop: 7, sideWidth: 1.5, band: false });
        // Tapered closer crop along back-top seamlessly connected to main mass
        buf.fillEllipse(hx - 15, hy - 2, 6, 9, color.shade);
        // Swept tall top mass overlapping crown cap cleanly
        buf.fillEllipse(hx + 1, hy - 18, 18.5, 8.5, color.base);
        buf.fillEllipse(hx + 10, hy - 16, 11.5, 6, color.base);
        drawSpike(buf, hx + 15, hy - 18, hx + 24 + sx, hy - 12, 4.5, color.base);
        buf.hline(hx - 14, hx + 9, hy - 12, color.shade);
        buf.hline(hx - 8, hx + 8, hy - 21, color.light);
        break;
      }
      case 8: { // Mullet front/crown
        drawCrownCap(buf, hx, hy, color, { topLift: 4, frontDrop: -10, backDrop: 10, sideWidth: 2 });
        drawSpike(buf, hx - 5, hy - 19, hx - 9 + sx, hy - 27, 5, color.base);
        drawSpike(buf, hx + 4, hy - 18, hx + 8 + sx, hy - 25, 4.5, color.base);
        drawSpike(buf, hx - 3, hy - 11, hx - 1, hy - 3, 3.5, color.base);
        drawSpike(buf, hx + 5, hy - 12, hx + 8, hy - 6, 2.5, color.base);
        break;
      }
      case 9: { // Soft Bangs (OMORI Sunny-inspired crisp bangs)
        drawCrownCap(buf, hx, hy, color, { topLift: 3, frontDrop: -9, backDrop: 10, sideWidth: 2 });
        drawSpike(buf, hx - 11, hy - 9, hx - 12, hy + 8, 4.5, color.shade);
        drawSpike(buf, hx - 5, hy - 12, hx - 2, hy + 1, 4.8, color.base);
        drawSpike(buf, hx + 2, hy - 13, hx + 3, hy - 3, 4, color.base);
        drawSpike(buf, hx + 9, hy - 13, hx + 12, hy - 5, 3.5, color.base);
        drawSpike(buf, hx + 15, hy - 12, hx + 19, hy - 6, 2.5, color.base);
        break;
      }
      case 10: { // Shaggy
        drawCrownCap(buf, hx, hy, color, { topLift: 4, frontDrop: -9, backDrop: 12, sideWidth: 2.5 });
        drawSpike(buf, hx - 13, hy - 15, hx - 22 + sx, hy - 21, 5, color.base);
        drawSpike(buf, hx - 17, hy + 4, hx - 24 + sx, hy + 11, 4.5, color.shade);
        drawSpike(buf, hx - 10, hy - 5, hx - 12, hy + 10, 4.8, color.shade);
        drawSpike(buf, hx - 1, hy - 11, hx + 1, hy + 1, 4.5, color.base);
        drawSpike(buf, hx + 7, hy - 12, hx + 10, hy - 4, 3.5, color.base);
        drawSpike(buf, hx + 14, hy - 13, hx + 20, hy - 7, 3.2, color.base);
        break;
      }
      case 11: { // High Fade (FIXED: fully connected clean crown + tapered short back, zero floating blocks!)
        drawCrownCap(buf, hx, hy, color, { topLift: 2, frontDrop: -13, backDrop: 6, sideWidth: 1.5, band: false });
        // Clean flat-top rounded volume anchored seamlessly onto upper skull
        buf.fillRoundedRect(hx - 15, hy - 25, 30, 14, 4, color.base);
        buf.hline(hx - 10, hx + 11, hy - 22, color.light);
        // Smooth darker fade band along lower back edge of cap
        buf.fillRoundedRect(hx - 20, hy - 10, 11, 14, 3, color.shade);
        buf.hline(hx - 14, hx + 12, hy - 13, color.shade);
        break;
      }
      case 12: { // Middle Part (soft parted curtains)
        drawCrownCap(buf, hx, hy, color, { topLift: 4, frontDrop: -10, backDrop: 9, sideWidth: 2 });
        drawSpike(buf, hx - 6, hy - 12, hx - 12, hy + 4, 6, color.shade);
        drawSpike(buf, hx + 1, hy - 13, hx - 2, hy - 1, 4.5, color.base);
        drawSpike(buf, hx + 8, hy - 15, hx + 18, hy - 5, 4.5, color.base);
        buf.line(hx + 3, hy - 22, hx + 4, hy - 11, color.shade);
        break;
      }
    }
    return;
  }

  // FEMALE FRONT HAIR (clean 2-tone cel shading, connected seamlessly to crown)
  switch (id) {
    case 1: { // Twin Braids
      drawCrownCap(buf, hx, hy, color, { topLift: 3, frontDrop: -9, backDrop: 10, sideWidth: 2 });
      drawSpike(buf, hx - 4, hy - 12, hx - 2, hy - 1, 4.5, color.base);
      drawSpike(buf, hx + 4, hy - 13, hx + 6, hy - 5, 3.8, color.base);
      drawSpike(buf, hx + 11, hy - 13, hx + 15, hy - 6, 3.2, color.base);
      drawHairTie(buf, hx - 16, hy + 6, TRACKSUIT.base);
      break;
    }
    case 2: { // High Ponytail
      drawCrownCap(buf, hx, hy, color, { topLift: 4, frontDrop: -10, backDrop: 8, sideWidth: 2 });
      drawSpike(buf, hx - 12, hy - 5, hx - 14, hy + 10, 3.5, color.shade);
      drawSpike(buf, hx - 2, hy - 12, hx + 2, hy - 3, 4.2, color.base);
      drawSpike(buf, hx + 6, hy - 13, hx + 12, hy - 6, 3.5, color.base);
      break;
    }
    case 3: { // Bob Cut
      drawCrownCap(buf, hx, hy, color, { topLift: 4, frontDrop: -8, backDrop: 15, sideWidth: 2.5 });
      drawSideLock(buf, hx - 13, hy + 1, 17, 6.5, sx, color);
      buf.fillCircle(hx - 14, hy + 16, 4.5, color.shade);
      buf.fillRect(hx - 5, hy - 11, 20, 4, color.base);
      buf.hline(hx - 6, hx + 15, hy - 7, color.shade);
      break;
    }
    case 4: { // Long Straight
      drawCrownCap(buf, hx, hy, color, { topLift: 4, frontDrop: -9, backDrop: 14, sideWidth: 2.5 });
      drawSideLock(buf, hx - 14, hy + 2, 22, 6, sx, color);
      drawSpike(buf, hx - 3, hy - 12, hx - 1, hy - 2, 4.5, color.base);
      drawSpike(buf, hx + 5, hy - 13, hx + 6, hy - 5, 4, color.base);
      drawSpike(buf, hx + 12, hy - 12, hx + 15, hy - 5, 3, color.base);
      break;
    }
    case 5: { // Messy Bun
      drawCrownCap(buf, hx, hy, color, { topLift: 4, frontDrop: -10, backDrop: 8, sideWidth: 2 });
      drawSpike(buf, hx - 15, hy - 3, hx - 17, hy + 10, 3.2, color.shade);
      drawSpike(buf, hx - 2, hy - 12, hx + 1, hy - 2, 4.2, color.base);
      drawSpike(buf, hx + 7, hy - 13, hx + 11, hy - 6, 3.2, color.base);
      break;
    }
    case 6: { // Wavy Shoulder
      drawCrownCap(buf, hx, hy, color, { topLift: 4, frontDrop: -9, backDrop: 13, sideWidth: 2.5 });
      drawSideLock(buf, hx - 14, hy + 2, 20, 5.8, sx * 0.7 + 1, color);
      buf.fillCircle(hx - 14 + sx * 0.4, hy + 19, 3.8, color.shade);
      drawSpike(buf, hx - 1, hy - 12, hx + 3, hy - 2, 4.8, color.base);
      drawSpike(buf, hx + 8, hy - 13, hx + 15, hy - 6, 3.8, color.base);
      break;
    }
    case 7: { // Twin Tails
      drawCrownCap(buf, hx, hy, color, { topLift: 3, frontDrop: -9, backDrop: 10, sideWidth: 2 });
      drawSpike(buf, hx - 13, hy - 2, hx - 14, hy + 12, 3.6, color.shade);
      drawSpike(buf, hx - 3, hy - 12, hx - 1, hy - 3, 4.2, color.base);
      drawSpike(buf, hx + 5, hy - 13, hx + 7, hy - 5, 3.8, color.base);
      drawSpike(buf, hx + 12, hy - 12, hx + 17, hy - 6, 3.0, color.base);
      break;
    }
    case 8: { // Pixie Cut
      drawCrownCap(buf, hx, hy, color, { topLift: 3, frontDrop: -10, backDrop: 8, sideWidth: 2 });
      drawSpike(buf, hx - 16, hy + 1, hx - 22 + sx, hy + 8, 4, color.shade);
      drawSpike(buf, hx - 12, hy - 4, hx - 13, hy + 11, 3.8, color.shade);
      drawSpike(buf, hx + 2, hy - 16, hx + 16, hy - 8, 4.8, color.base);
      drawSpike(buf, hx - 3, hy - 13, hx + 2, hy - 3, 3.8, color.base);
      drawSpike(buf, hx + 9, hy - 14, hx + 17, hy - 7, 3, color.base);
      break;
    }
    case 9: { // Hime Cut (softer rounded side lock integrated smoothly into crown!)
      drawCrownCap(buf, hx, hy, color, { topLift: 4, frontDrop: -7, backDrop: 15, sideWidth: 2.5 });
      buf.fillRect(hx - 12, hy - 11, 30, 5, color.base);
      buf.hline(hx - 12, hx + 17, hy - 6, color.shade);
      // Tapered cheek-length side lock attached directly to crown
      drawSideLock(buf, hx - 14, hy - 6, 23, 6.2, 0, color);
      break;
    }
    case 10: { // Side Braid
      drawCrownCap(buf, hx, hy, color, { topLift: 3, frontDrop: -10, backDrop: 12, sideWidth: 2 });
      drawSpike(buf, hx + 1, hy - 14, hx + 15, hy - 7, 5, color.base);
      drawSpike(buf, hx - 8, hy - 10, hx - 4, hy + 2, 4.5, color.base);
      drawHairTie(buf, hx - 14, hy + 9, TRACKSUIT.base);
      break;
    }
    case 11: { // Curly Afro Puff
      drawCrownCap(buf, hx, hy, color, { topLift: 4, frontDrop: -11, backDrop: 9, sideWidth: 2, band: false });
      const curls: [number, number, number, string][] = [
        [-18, -11, 7.5, color.shade],
        [-11, -18, 8, color.base],
        [0, -20, 8, color.base],
        [10, -17, 7, color.base],
        [17, -11, 5.5, color.base],
        [-19, 1, 7, color.shade],
        [-13, -7, 6, color.base],
      ];
      for (const [cx, cy, r, c] of curls) {
        buf.fillCircle(hx + cx, hy + cy, r, c);
      }
      buf.hline(hx - 2, hx, hy - 22, color.light);
      buf.hline(hx + 8, hx + 10, hy - 19, color.light);
      buf.line(hx - 15, hy - 13, hx + 14, hy - 14, TRACKSUIT.base);
      break;
    }
    case 12: { // Half-Up
      drawCrownCap(buf, hx, hy, color, { topLift: 4, frontDrop: -9, backDrop: 12, sideWidth: 2 });
      drawSpike(buf, hx - 13, hy - 4, hx - 14, hy + 12, 3.6, color.shade);
      drawSpike(buf, hx - 2, hy - 12, hx + 1, hy - 2, 4.2, color.base);
      drawSpike(buf, hx + 6, hy - 13, hx + 9, hy - 5, 3.5, color.base);
      drawSpike(buf, hx + 13, hy - 12, hx + 17, hy - 6, 3.0, color.base);
      drawHairTie(buf, hx - 16, hy - 7, TRACKSUIT.base);
      break;
    }
  }
}
