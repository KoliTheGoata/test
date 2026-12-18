import { drawBackHair, drawFrontHair, HEAD_RADIUS } from './hairstyles';
import { DAMAGE, FONT_3X5, HAIR_COLORS, INK, SKIN_TONES, TRACKSUIT } from './palette';
import { PixelBuffer } from './pixelBuffer';
import type { CharacterConfig, EliminationEvent, HitZone, LifeState } from './types';

export interface CharacterPose {
  x: number; // Screen X (worldX - cameraX)
  y: number; // Ground baseline Y
  facing: 1 | -1;
  walkPhase: number;
  idleTime: number;
  speedRatio: number; // 0 = idle, ~0.5 = walk, 1 = sprint
  isSprinting: boolean;
  isExhausted: boolean;
  blinking: boolean;
  turnTimer: number;
  lifeState: LifeState;
  elimination: EliminationEvent | null;
  animTime: number; // seconds elapsed since elimination or final leg collapse
  crawlPhase: number;
  crawlSpeed: number; // 0..1 while crawling
}

// Reusable scratch buffers (zero per-frame allocations)
const footBuf = new PixelBuffer(34, 22);
const handBuf = new PixelBuffer(20, 20);
const torsoBuf = new PixelBuffer(68, 72);
const collarBuf = new PixelBuffer(44, 18);
const headBuf = new PixelBuffer(60, 60);
const hairBackBuf = new PixelBuffer(104, 114);
const hairFrontBuf = new PixelBuffer(104, 114);
const numMirrorBuf = new PixelBuffer(28, 12);
const charStageBuf = new PixelBuffer(144, 144);

const MAX_HALF_W = 19; // Bottom torso width = 39px
const TORSO_H = 44;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function easeOutQuad(t: number): number {
  const c = clamp(t, 0, 1);
  return 1 - (1 - c) * (1 - c);
}

function easeInQuad(t: number): number {
  const c = clamp(t, 0, 1);
  return c * c;
}

function easeOutBounce(t: number): number {
  const c = clamp(t, 0, 1);
  if (c < 0.72) return (c / 0.72) * (c / 0.72);
  const k = (c - 0.72) / 0.28;
  return 1 - Math.sin(k * Math.PI) * 0.14;
}

/**
 * Chunky rounded stubby Madness Combat style shoe tucked under the torso.
 * Optionally paints a leg-zone dark impact mark + crimson stain on lower edge.
 */
function drawShoe(buf: PixelBuffer, isBackFoot: boolean, legDamaged = false): void {
  buf.clear();
  const base = isBackFoot ? TRACKSUIT.shoeShade : TRACKSUIT.shoe;
  const shade = isBackFoot ? '#bcb4c4' : TRACKSUIT.shoeShade;

  // Compact chunky silhouette (~20px wide visually)
  buf.fillRoundedRect(4, 4, 18, 11, 5, base);
  buf.fillEllipse(18, 10, 5.2, 4.6, base);
  buf.fillRect(6, 12, 16, 3, shade);
  buf.hline(6, 21, 14, shade);
  buf.fillRect(4, 6, 4, 7, shade);

  if (legDamaged && !isBackFoot) {
    // Small dark impact hole + torn fabric edge + subtle dark crimson stain
    buf.fillRect(10, 5, 3, 3, DAMAGE.crimson);
    buf.plot(11, 6, DAMAGE.hole);
    buf.plot(9, 7, DAMAGE.crimsonBright);
    buf.plot(13, 6, DAMAGE.crimsonBright);
  }
}

/** Clean floating circle hand with 1 subtle cel-shadow crescent */
function drawHand(buf: PixelBuffer, skinBase: string, skinShade: string): void {
  buf.clear();
  buf.fillCircle(10, 10, 6, skinBase);
  buf.fillCircleClipped(11, 12, 5.2, skinShade, (px, py) => {
    const dx = px - 10;
    const dy = py - 10;
    return dx * dx + dy * dy <= 39.5 && dy > 1.8;
  });
}

/** Draw compact 3x5 readable player number (for zipped chest patch) */
function drawReadableNumber(
  buf: PixelBuffer,
  numberText: string,
  centerX: number,
  topY: number,
  facing: 1 | -1,
  color: string,
): void {
  if (facing === 1) {
    buf.drawText(numberText, centerX, topY, color, 1, 'center');
  } else {
    const w = numberText.length * 4 - 1;
    numMirrorBuf.clear();
    numMirrorBuf.drawText(numberText, 0, 0, color, 1, 'left');
    const left = Math.round(centerX - w / 2);
    for (let y = 0; y < 5; y++) {
      for (let x = 0; x < w; x++) {
        const px = numMirrorBuf.getPixel(w - 1 - x, y);
        if ((px >>> 24) > 0) buf.plot(left + x, topY + y, px);
      }
    }
  }
}

/**
 * Draw significantly larger bold teal-green player number (6x10px per digit, 1px gap = 20px wide)
 * spanning prominently across the center of the white undershirt chest.
 * Always pre-mirrored when facing left so digits remain readable L->R.
 */
function drawBigReadableNumber(
  buf: PixelBuffer,
  numberText: string,
  centerX: number,
  topY: number,
  facing: 1 | -1,
  color: string,
): void {
  const digitW = 6; // 3 * 2
  const gap = 1;
  const totalW = numberText.length * (digitW + gap) - gap;
  numMirrorBuf.clear();

  for (let i = 0; i < numberText.length; i++) {
    const glyph = FONT_3X5[numberText[i]] ?? FONT_3X5[' '];
    const gx = i * (digitW + gap);
    for (let r = 0; r < glyph.length; r++) {
      const row = glyph[r];
      for (let c = 0; c < row.length; c++) {
        if (row[c] === '1') {
          numMirrorBuf.fillRect(gx + c * 2, r * 2, 2, 2, color);
        }
      }
    }
  }

  const left = Math.round(centerX - totalW / 2);
  for (let y = 0; y < 10; y++) {
    for (let x = 0; x < totalW; x++) {
      const sx = facing === 1 ? x : totalW - 1 - x;
      const px = numMirrorBuf.getPixel(sx, y);
      if ((px >>> 24) > 0) {
        buf.plot(left + x, topY + y, px);
      }
    }
  }
}

/** Paint Squid Game tracksuit variation onto wide rounded-shoulder torso buffer */
function drawTorso(
  buf: PixelBuffer,
  config: CharacterConfig,
  skinBase: string,
  swayX: number,
  facing: 1 | -1,
  damageZone: HitZone | null,
): void {
  buf.clear();
  const cx = 34;
  const topY = 8;
  const bottomY = topY + TORSO_H; // 52 (balanced 44px height)
  const h = bottomY - topY;

  const isInsideTorso = (px: number, py: number): boolean => {
    if (py < topY || py > bottomY) return false;
    const t = (py - topY + 0.5) / (h + 0.5);
    const hw = Math.round(PixelBuffer.domeHalfWidth(t, MAX_HALF_W));
    return Math.abs(px - cx) <= hw;
  };

  if (config.outfit === 'zipped') {
    // 1. Fully zipped teal-green tracksuit jacket
    buf.fillDome(cx, topY, bottomY, MAX_HALF_W, TRACKSUIT.base);

    // Single clean cel-shaded shadow band along the back flank (-X)
    for (let py = topY; py <= bottomY; py++) {
      const t = (py - topY + 0.5) / (h + 0.5);
      const hw = Math.round(PixelBuffer.domeHalfWidth(t, MAX_HALF_W));
      for (let dx = -hw; dx <= -hw + 6; dx++) {
        buf.plot(cx + dx, py, TRACKSUIT.shade);
      }
    }

    // Crisp white 2px side stripes down both shoulders/flanks
    for (let py = topY + 4; py <= bottomY - 3; py++) {
      const t = (py - topY + 0.5) / (h + 0.5);
      const hw = Math.round(PixelBuffer.domeHalfWidth(t, MAX_HALF_W));
      if (hw >= 10) {
        buf.plot(cx - hw + 2, py, TRACKSUIT.stripeShade);
        buf.plot(cx - hw + 3, py, TRACKSUIT.stripeShade);
        buf.plot(cx + hw - 2, py, TRACKSUIT.stripe);
        buf.plot(cx + hw - 3, py, TRACKSUIT.stripe);
      }
    }

    // Thin central zipper line
    const zipX = cx + 2;
    buf.vline(zipX, topY, bottomY - 1, TRACKSUIT.deep);
    buf.fillRect(zipX - 1, topY + 8, 2, 3, TRACKSUIT.stripe);

    // White bottom waistband trim
    for (let py = bottomY - 2; py <= bottomY; py++) {
      const t = (py - topY + 0.5) / (h + 0.5);
      const hw = Math.round(PixelBuffer.domeHalfWidth(t, MAX_HALF_W));
      buf.hline(cx - hw, cx + hw, py, py === bottomY ? TRACKSUIT.stripeShade : TRACKSUIT.stripe);
    }
    buf.hline(cx - MAX_HALF_W + 1, cx + MAX_HALF_W - 1, bottomY - 3, TRACKSUIT.deep);

    // Small crisp chest number badge (exact 1px padding)
    buf.fillRect(cx - 13, topY + 14, 14, 7, TRACKSUIT.shirt);
    buf.hline(cx - 13, cx, topY + 14, INK);
    buf.hline(cx - 13, cx, topY + 20, INK);
    drawReadableNumber(buf, config.playerNumber, cx - 6, topY + 15, facing, INK);
  } else if (config.outfit === 'unzipped') {
    // 2. Open teal-green tracksuit jacket showing wide white ringer undershirt + big teal number
    buf.fillDome(cx, topY, bottomY, MAX_HALF_W, TRACKSUIT.base);

    // Single cel-shaded shadow band along back flank (-X)
    for (let py = topY; py <= bottomY; py++) {
      const t = (py - topY + 0.5) / (h + 0.5);
      const hw = Math.round(PixelBuffer.domeHalfWidth(t, MAX_HALF_W));
      for (let dx = -hw; dx <= -hw + 6; dx++) {
        buf.plot(cx + dx, py, TRACKSUIT.shade);
      }
      if (hw >= 13) {
        buf.plot(cx - hw + 2, py, TRACKSUIT.stripeShade);
        buf.plot(cx - hw + 3, py, TRACKSUIT.stripeShade);
        buf.plot(cx + hw - 2, py, TRACKSUIT.stripe);
        buf.plot(cx + hw - 3, py, TRACKSUIT.stripe);
      }
    }

    // Wide crisp white undershirt panel down the center (fits big 20px teal number cleanly!)
    const halfOpen = 11; // 23px wide open shirt
    for (let py = topY; py <= bottomY; py++) {
      for (let dx = -halfOpen; dx <= halfOpen; dx++) {
        const px = cx + dx;
        if (!isInsideTorso(px, py)) continue;
        buf.plot(px, py, dx < -7 ? TRACKSUIT.shirtShade : TRACKSUIT.shirt);
      }
    }

    // Teal-green rounded ringer-tee shoulder/sleeve corners hugging top left & right!
    buf.fillCircleClipped(cx - 16, topY + 4, 8, TRACKSUIT.shade, (px, py) => isInsideTorso(px, py) && py < topY + 12);
    buf.fillCircleClipped(cx + 16, topY + 4, 8, TRACKSUIT.base, (px, py) => isInsideTorso(px, py) && py < topY + 12);

    // Simple clean dark jacket inner edges
    for (let py = topY; py <= bottomY; py++) {
      const lx = cx - halfOpen - 1;
      const rx = cx + halfOpen + 1;
      if (isInsideTorso(lx, py)) buf.plot(lx, py, TRACKSUIT.deep);
      if (isInsideTorso(rx, py)) buf.plot(rx, py, TRACKSUIT.deep);
    }

    // White bottom trim on jacket halves
    for (let py = bottomY - 2; py <= bottomY; py++) {
      const t = (py - topY + 0.5) / (h + 0.5);
      const hw = Math.round(PixelBuffer.domeHalfWidth(t, MAX_HALF_W));
      buf.hline(cx - hw, cx - halfOpen - 1, py, py === bottomY ? TRACKSUIT.stripeShade : TRACKSUIT.stripe);
      buf.hline(cx + halfOpen + 1, cx + hw, py, py === bottomY ? TRACKSUIT.stripeShade : TRACKSUIT.stripe);
    }

    // Significantly larger teal-green player number spanning prominently across the chest!
    drawBigReadableNumber(buf, config.playerNumber, cx, topY + 16, facing, TRACKSUIT.base);
  } else {
    // 3. White ringer t-shirt (teal shoulder/sleeve corners + BIG teal number) + jacket tied around waist
    buf.fillDome(cx, topY, bottomY, MAX_HALF_W, TRACKSUIT.shirt);

    // Single subtle cel-shaded shadow band along back edge (-X)
    for (let py = topY; py <= bottomY - 14; py++) {
      const t = (py - topY + 0.5) / (h + 0.5);
      const hw = Math.round(PixelBuffer.domeHalfWidth(t, MAX_HALF_W));
      for (let dx = -hw; dx <= -hw + 5; dx++) {
        buf.plot(cx + dx, py, TRACKSUIT.shirtShade);
      }
    }

    // Teal-green rounded ringer-tee shoulder/sleeve corners on top-left and top-right!
    buf.fillCircleClipped(cx - 17, topY + 4, 9.5, TRACKSUIT.shade, (px, py) => isInsideTorso(px, py) && py <= topY + 13);
    buf.fillCircleClipped(cx + 17, topY + 4, 9.5, TRACKSUIT.base, (px, py) => isInsideTorso(px, py) && py <= topY + 13);
    // Crisp seam curving along ringer sleeve caps
    buf.fillCircleClipped(cx - 17, topY + 4, 10.5, TRACKSUIT.deep, (px, py) => {
      if (!isInsideTorso(px, py) || py > topY + 14) return false;
      const d = Math.hypot(px - (cx - 17), py - (topY + 4));
      return d > 9.3 && d <= 10.4;
    });
    buf.fillCircleClipped(cx + 17, topY + 4, 10.5, TRACKSUIT.deep, (px, py) => {
      if (!isInsideTorso(px, py) || py > topY + 14) return false;
      const d = Math.hypot(px - (cx + 17), py - (topY + 4));
      return d > 9.3 && d <= 10.4;
    });

    // Clean crew neck dip
    buf.fillEllipse(cx + 1, topY + 1, 6, 2.8, skinBase);

    // Significantly larger teal-green player number spanning prominently across the chest!
    drawBigReadableNumber(buf, config.playerNumber, cx, topY + 12, facing, TRACKSUIT.base);

    // Wrapped teal-green tracksuit jacket around the bottom waist
    const wrapTop = bottomY - 14;
    for (let py = wrapTop; py <= bottomY; py++) {
      const t = (py - topY + 0.5) / (h + 0.5);
      const hw = Math.round(PixelBuffer.domeHalfWidth(t, MAX_HALF_W)) + 1;
      for (let dx = -hw; dx <= hw; dx++) {
        buf.plot(cx + dx, py, dx < -hw + 6 || py >= bottomY - 3 ? TRACKSUIT.shade : TRACKSUIT.base);
      }
    }

    // Crisp horizontal waist border & bold white stripe around wrap
    buf.hline(cx - MAX_HALF_W - 1, cx + MAX_HALF_W + 1, wrapTop, INK);
    buf.hline(cx - MAX_HALF_W, cx + MAX_HALF_W, wrapTop + 6, TRACKSUIT.stripe);
    buf.hline(cx - MAX_HALF_W, cx + MAX_HALF_W, wrapTop + 7, TRACKSUIT.stripeShade);

    // Simple front knot
    const knotX = cx + 2;
    const knotY = wrapTop + 6;
    buf.fillRoundedRect(knotX - 4, knotY - 3, 8, 7, 2, TRACKSUIT.base);
    buf.hline(knotX - 3, knotX + 3, knotY - 3, INK);
    buf.hline(knotX - 3, knotX + 3, knotY + 3, INK);

    // Two tidy dangling sleeves swaying gently
    const ds = Math.round(swayX * 0.4);
    buf.fillRoundedRect(knotX - 8 + ds, knotY + 3, 5, 9, 2, TRACKSUIT.shade);
    buf.hline(knotX - 7 + ds, knotX - 4 + ds, knotY + 10, TRACKSUIT.stripeShade);
    buf.fillRoundedRect(knotX + 3 + ds, knotY + 3, 5, 10, 2, TRACKSUIT.base);
    buf.hline(knotX + 4 + ds, knotX + 7 + ds, knotY + 10, TRACKSUIT.stripe);
  }

  // --- ZONE DAMAGE MARKS ---
  if (damageZone === 'torso') {
    const mx = cx + 1;
    const my = topY + 23;
    // Subtle dark crimson pixel stain spreading around impact hole
    buf.fillEllipse(mx, my + 2, 6.2, 6.5, DAMAGE.crimson);
    buf.fillEllipse(mx - 1, my, 4.5, 4.2, DAMAGE.crimsonBright);
    // Torn fabric pixel notches along edge
    buf.plot(mx - 5, my - 2, INK);
    buf.plot(mx + 5, my - 1, INK);
    buf.plot(mx + 3, my + 6, DAMAGE.crimson);
    buf.plot(mx - 3, my + 7, DAMAGE.crimson);
    // Crisp dark impact hole center
    buf.fillRect(mx - 1, my - 1, 3, 3, DAMAGE.hole);
    buf.plot(mx + 2, my, DAMAGE.crimson);
  } else if (damageZone === 'leg') {
    const mx = cx + 7;
    const my = bottomY - 4;
    // Small dark impact hole + torn lower hem + crimson stain
    buf.fillEllipse(mx, my, 5.2, 4, DAMAGE.crimson);
    buf.fillRect(mx - 1, my - 1, 3, 2, DAMAGE.hole);
    buf.plot(mx + 4, my + 2, DAMAGE.crimsonBright);
    buf.plot(mx - 3, my + 3, DAMAGE.crimson);
    buf.plot(mx + 2, bottomY, DAMAGE.hole);
  }
}

/**
 * Stand-up tracksuit neck collar drawn right around the bottom of the head/chin
 * for both zipped (closed funnel collar) and unzipped (open front collar).
 */
function drawNeckCollar(buf: PixelBuffer, outfit: CharacterConfig['outfit']): void {
  buf.clear();
  if (outfit === 'tied') return;

  const cx = 22;
  const topY = 5;
  const botY = 12;

  if (outfit === 'zipped') {
    buf.fillRoundedRect(cx - 14, topY, 28, botY - topY + 1, 3, TRACKSUIT.base);
    buf.fillRoundedRect(cx - 14, topY, 7, botY - topY + 1, 2, TRACKSUIT.shade);
    buf.hline(cx - 12, cx + 12, topY, TRACKSUIT.stripe);
    buf.hline(cx - 13, cx + 13, topY + 1, TRACKSUIT.stripe);
    buf.hline(cx - 13, cx + 13, botY - 1, TRACKSUIT.stripe);
    buf.vline(cx + 2, topY + 2, botY, TRACKSUIT.deep);
    buf.fillRect(cx + 1, topY + 3, 2, 2, TRACKSUIT.stripe);
  } else {
    buf.fillRoundedRect(cx - 14, topY, 13, botY - topY + 1, 3, TRACKSUIT.shade);
    buf.hline(cx - 12, cx - 2, topY, TRACKSUIT.stripeShade);
    buf.hline(cx - 13, cx - 2, topY + 1, TRACKSUIT.stripeShade);
    buf.hline(cx - 13, cx - 2, botY - 1, TRACKSUIT.stripeShade);
    buf.fillRoundedRect(cx + 5, topY, 10, botY - topY + 1, 3, TRACKSUIT.base);
    buf.hline(cx + 6, cx + 13, topY, TRACKSUIT.stripe);
    buf.hline(cx + 6, cx + 14, topY + 1, TRACKSUIT.stripe);
    buf.hline(cx + 6, cx + 14, botY - 1, TRACKSUIT.stripe);
    buf.fillRect(cx - 1, botY - 2, 6, 3, TRACKSUIT.shirt);
    buf.vline(cx - 1, topY + 2, botY, TRACKSUIT.deep);
    buf.vline(cx + 5, topY + 2, botY, TRACKSUIT.deep);
  }
}

/** Clean round circle head with flat base + 1 subtle cel shadow crescent + expressive eyes */
function drawHead(
  buf: PixelBuffer,
  skinBase: string,
  skinShade: string,
  blinking: boolean,
  isExhausted: boolean,
  eyeMode: 'normal' | 'wince' | 'ko',
  headDamaged: boolean,
): void {
  buf.clear();
  const cx = 30;
  const cy = 30;
  buf.fillCircle(cx, cy, HEAD_RADIUS, skinBase);

  for (let dy = -HEAD_RADIUS; dy <= HEAD_RADIUS; dy++) {
    for (let dx = -HEAD_RADIUS; dx <= HEAD_RADIUS; dx++) {
      if (dx * dx + dy * dy > (HEAD_RADIUS + 0.35) * (HEAD_RADIUS + 0.35)) continue;
      const distFromLight = (dx - 6) * (dx - 6) + (dy + 3) * (dy + 3);
      if (distFromLight > 21.5 * 21.5) {
        buf.plot(cx + dx, cy + dy, skinShade);
      }
    }
  }

  if (isExhausted && eyeMode === 'normal') {
    buf.fillRectAlpha(cx + 4, cy + 6, 4, 2, '#eb7f96', 140);
    buf.fillRectAlpha(cx + 14, cy + 6, 3, 2, '#eb7f96', 140);
  }

  const eyePositions = [
    { x: cx + 6, y: cy - 3, h: 9 },
    { x: cx + 13, y: cy - 2, h: 8 },
  ];

  if (eyeMode === 'ko') {
    // Crisp limp shut/X KO ticks
    for (const eye of eyePositions) {
      buf.line(eye.x - 1, eye.y + 1, eye.x + 2, eye.y + 4, INK);
      buf.line(eye.x + 2, eye.y + 1, eye.x - 1, eye.y + 4, INK);
    }
  } else if (eyeMode === 'wince') {
    // Tight pained squeeze `>` `<` eyes while clutching/crawling
    buf.line(eyePositions[0].x - 1, eyePositions[0].y + 1, eyePositions[0].x + 2, eyePositions[0].y + 3, INK);
    buf.line(eyePositions[0].x + 2, eyePositions[0].y + 3, eyePositions[0].x - 1, eyePositions[0].y + 5, INK);
    buf.line(eyePositions[1].x + 2, eyePositions[1].y + 1, eyePositions[1].x - 1, eyePositions[1].y + 3, INK);
    buf.line(eyePositions[1].x - 1, eyePositions[1].y + 3, eyePositions[1].x + 2, eyePositions[1].y + 5, INK);
  } else if (blinking) {
    for (const eye of eyePositions) {
      buf.hline(eye.x - 1, eye.x + 1, eye.y + 4, INK);
      buf.plot(eye.x - 2, eye.y + 3, INK);
      buf.plot(eye.x + 2, eye.y + 3, INK);
    }
  } else {
    for (const eye of eyePositions) {
      for (let i = 0; i < eye.h; i++) {
        const t = i / (eye.h - 1);
        const curve = Math.round(Math.sin(t * Math.PI) * 1.35);
        buf.plot(eye.x + curve, eye.y + i - 2, INK);
        if (i >= 1 && i <= eye.h - 2) {
          buf.plot(eye.x + curve + 1, eye.y + i - 2, INK);
        }
      }
    }
  }

  if (headDamaged) {
    // Small dark temple impact hole + subtle crimson pixel trickle
    const hx = cx + 1;
    const hy = cy - 4;
    buf.fillEllipse(hx, hy + 1, 3.8, 3.5, DAMAGE.crimson);
    buf.fillRect(hx - 1, hy - 1, 2, 2, DAMAGE.hole);
    buf.plot(hx, hy + 5, DAMAGE.crimson);
    buf.plot(hx - 1, hy + 6, DAMAGE.crimsonBright);
  }
}

/** Paint upright modular character into any target buffer around (baseX, groundY) */
function drawCharacterRig(
  target: PixelBuffer,
  baseX: number,
  groundY: number,
  config: CharacterConfig,
  pose: CharacterPose,
  overrides?: {
    damageZone?: HitZone | null;
    eyeMode?: 'normal' | 'wince' | 'ko';
    torsoOffsetY?: number;
    headOffsetX?: number;
    headOffsetY?: number;
    clutchChest?: boolean;
    crawlPose?: boolean;
    limpHands?: boolean;
    leanOverride?: number;
  },
): void {
  const skin = SKIN_TONES[config.skinIndex % SKIN_TONES.length];
  const hair = HAIR_COLORS[config.hairColorIndex % HAIR_COLORS.length];
  const flipX = pose.facing === -1;
  const f = pose.facing;
  const sr = pose.speedRatio;
  const wp = pose.walkPhase;
  const damageZone = overrides?.damageZone ?? null;
  const eyeMode = overrides?.eyeMode ?? 'normal';

  const breath = pose.lifeState === 'eliminated' ? 0 : Math.sin(pose.idleTime * 2.4);
  const idleTorsoY = Math.round(breath * 0.85);
  const idleHeadY = pose.lifeState === 'eliminated' ? 0 : Math.round(Math.sin(pose.idleTime * 2.4 - 0.45) * 1.15);
  const idleHandBobL = pose.lifeState === 'eliminated' ? 0 : Math.round(Math.sin(pose.idleTime * 2.1 + 0.4) * 1.6);
  const idleHandBobR = pose.lifeState === 'eliminated' ? 0 : Math.round(Math.sin(pose.idleTime * 2.1 + 2.2) * 1.6);

  // Iconic Madness Combat bouncy vertical stomp rhythm
  const stompBounce = sr > 0.02 && !overrides?.crawlPose ? -Math.pow(Math.abs(Math.sin(wp)), 0.72) * (3.2 + sr * 3.6) : 0;
  const rockTilt = sr > 0.02 && !overrides?.crawlPose ? Math.sin(wp) * 0.045 * sr : 0;
  const leanFactor =
    overrides?.leanOverride !== undefined
      ? overrides.leanOverride * f
      : (sr * (pose.isSprinting ? 0.16 : 0.06) + rockTilt) * f;
  const headLeadX = overrides?.crawlPose ? 4 * f : Math.round(sr * (pose.isSprinting ? 4 : 1.4) * f);

  const hairSwayX =
    pose.lifeState === 'eliminated'
      ? -2
      : Math.round(
          -sr * (pose.isSprinting ? 6 : 2.2) +
            Math.sin(wp - 0.6) * sr * 2.2 +
            Math.sin(pose.idleTime * 1.5) * 0.5,
        );
  const hairSwayY = pose.lifeState === 'eliminated' ? 0 : Math.round(Math.cos(wp * 2.0) * sr * 1.4);

  const turnShiftY = pose.turnTimer > 0 && pose.lifeState === 'alive' ? -1 : 0;

  // --- 1. ANCHORED MADNESS COMBAT SHOES (STRICTLY inside torso horizontal footprint!) ---
  const movingBlend = pose.lifeState === 'alive' ? Math.min(1, sr * 2.2) : 0;
  const arcX = 4.5 + sr * 3.2; // Tighter horizontal swing so feet never leave torso width!
  const arcLift = 4.5 + sr * 5.2; // High snappy semicircular lift arc!

  const computeShoePos = (phase: number, idleOffsetX: number, idleOffsetY: number) => {
    const s = Math.sin(phase);
    const c = Math.cos(phase);
    const lift = c > 0 ? Math.pow(c, 0.75) * arcLift : 0;
    // Clamp strictly inside [-8, +8] relative to baseX so shoe edges stay within torso [-19, +19]!
    const rawRelX = idleOffsetX + s * arcX * movingBlend;
    const clampedRelX = clamp(rawRelX, -8, 8);
    const x = baseX + Math.round(clampedRelX * f);
    const y = groundY - 12 + Math.round(idleOffsetY * (1 - movingBlend) - lift * movingBlend);
    return { x, y };
  };

  let backShoe = computeShoePos(wp + Math.PI, -6, -2);
  let frontShoe = computeShoePos(wp, 6, 0);
  if (overrides?.crawlPose) {
    // Dragging trailing shoes tightly tucked behind low torso
    const dragWiggle = Math.round(Math.sin(pose.crawlPhase * 2) * pose.crawlSpeed * 1.5);
    backShoe = { x: baseX - 8 * f + dragWiggle, y: groundY - 11 };
    frontShoe = { x: baseX - 2 * f - dragWiggle, y: groundY - 10 };
  }

  const legDamaged = damageZone === 'leg';
  const drawOneShoe = (sx: number, sy: number, isBack: boolean) => {
    drawShoe(footBuf, isBack, legDamaged);
    target.blit(footBuf, sx - 13, sy - 4, { outline: INK, flipX });
  };
  if (backShoe.y <= frontShoe.y) {
    drawOneShoe(backShoe.x, backShoe.y, true);
    drawOneShoe(frontShoe.x, frontShoe.y, false);
  } else {
    drawOneShoe(frontShoe.x, frontShoe.y, true);
    drawOneShoe(backShoe.x, backShoe.y, false);
  }

  // Balanced torso & head anchors
  const torsoBottomY =
    groundY - 12 + idleTorsoY + Math.round(stompBounce) + turnShiftY + (overrides?.torsoOffsetY ?? 0);
  const torsoTopY = torsoBottomY - TORSO_H;
  const headCenterY =
    torsoTopY - 21 + idleHeadY - idleTorsoY + Math.round(stompBounce * 0.25) + (overrides?.headOffsetY ?? 0);
  const headCenterX = baseX + headLeadX + (overrides?.headOffsetX ?? 0);

  // --- 2. BACK HAIR ---
  hairBackBuf.clear();
  drawBackHair(hairBackBuf, config.gender, config.hairIndex, 52, 46, hair, hairSwayX, hairSwayY);
  target.blit(hairBackBuf, headCenterX - 52, headCenterY - 46, { outline: INK, flipX });

  // --- 3. BACK FLOATING HAND ---
  const handSwingAmp = sr > 0.02 && pose.lifeState === 'alive' ? 7 + sr * 9 : 0;
  const backSwing = Math.sin(wp + Math.PI);
  const frontSwing = Math.sin(wp);
  let backHandX = baseX - 27 * f + Math.round(backSwing * handSwingAmp * f);
  let backHandY = torsoBottomY - 17 + idleHandBobL - Math.round(Math.abs(backSwing) * sr * 4.5);
  let frontHandX = baseX + 27 * f + Math.round(frontSwing * handSwingAmp * f);
  let frontHandY = torsoBottomY - 17 + idleHandBobR - Math.round(Math.abs(frontSwing) * sr * 4.5);

  if (overrides?.clutchChest) {
    // Torso Zone: both hands draw sharply inward clutching the chest impact hole!
    const tremor = Math.round(Math.sin(pose.animTime * 34) * 1.1);
    backHandX = baseX - 6 * f + tremor;
    backHandY = torsoTopY + 23 - tremor;
    frontHandX = baseX + 6 * f - tremor;
    frontHandY = torsoTopY + 24 + tremor;
  } else if (overrides?.crawlPose) {
    // Leg Zone Crawl: hands reach forward dragging torso slowly across floor!
    const reach1 = Math.sin(pose.crawlPhase) * pose.crawlSpeed;
    const reach2 = Math.sin(pose.crawlPhase + Math.PI) * pose.crawlSpeed;
    backHandX = baseX + Math.round((18 + reach1 * 9) * f);
    backHandY = groundY - 9 - Math.round(Math.max(0, Math.cos(pose.crawlPhase)) * 5 * pose.crawlSpeed);
    frontHandX = baseX + Math.round((28 + reach2 * 9) * f);
    frontHandY = groundY - 8 - Math.round(Math.max(0, Math.cos(pose.crawlPhase + Math.PI)) * 5 * pose.crawlSpeed);
  } else if (overrides?.limpHands) {
    backHandX = baseX - 24 * f;
    backHandY = torsoBottomY - 8;
    frontHandX = baseX + 26 * f;
    frontHandY = torsoBottomY - 6;
  }

  drawHand(handBuf, skin.base, skin.shade);
  if (!overrides?.clutchChest) {
    target.blit(handBuf, backHandX - 10, backHandY - 10, { outline: INK, flipX });
  }

  // --- 4. WIDE ROUNDED-SHOULDER TORSO ---
  drawTorso(torsoBuf, config, skin.base, hairSwayX, pose.facing, damageZone);
  target.blit(torsoBuf, baseX - 34, torsoBottomY - 52, {
    outline: INK,
    flipX,
    shearPivotY: 52,
    shearFactor: leanFactor,
  });

  // Draw hands in front of torso when clutching the chest impact mark!
  if (overrides?.clutchChest) {
    target.blit(handBuf, backHandX - 10, backHandY - 10, { outline: INK, flipX });
    target.blit(handBuf, frontHandX - 10, frontHandY - 10, { outline: INK, flipX });
  } else {
    target.blit(handBuf, frontHandX - 10, frontHandY - 10, { outline: INK, flipX });
  }

  // --- 5. ROUND CIRCLE HEAD + EYES ---
  drawHead(
    headBuf,
    skin.base,
    skin.shade,
    pose.blinking,
    pose.isExhausted,
    eyeMode,
    damageZone === 'head',
  );
  target.blit(headBuf, headCenterX - 30, headCenterY - 30, { outline: INK, flipX });

  // --- 6. STAND-UP NECK COLLAR (zipped & unzipped) ---
  drawNeckCollar(collarBuf, config.outfit);
  target.blit(collarBuf, headCenterX - 22, torsoTopY - 8, { outline: INK, flipX });

  // --- 7. FRONT HAIR ---
  hairFrontBuf.clear();
  drawFrontHair(hairFrontBuf, config.gender, config.hairIndex, 52, 46, hair, hairSwayX, hairSwayY);
  target.blit(hairFrontBuf, headCenterX - 52, headCenterY - 46, { outline: INK, flipX });
}

export function renderCharacter(
  target: PixelBuffer,
  config: CharacterConfig,
  pose: CharacterPose,
): { collapseFactor: number } {
  const f = pose.facing;

  // Normal alive idle/walk/sprint path
  if (pose.lifeState === 'alive' || !pose.elimination) {
    drawCharacterRig(target, Math.round(pose.x), Math.round(pose.y), config, pose);
    return { collapseFactor: 0 };
  }

  const { zone, variant } = pose.elimination;
  const t = pose.animTime;

  // --- INTERACTIVE CRAWLING STATE (LEG ZONE) ---
  if (pose.lifeState === 'crawling') {
    charStageBuf.clear();
    const bob = Math.round(Math.abs(Math.sin(pose.crawlPhase)) * 2.5 * pose.crawlSpeed);
    drawCharacterRig(charStageBuf, 72, 122, config, pose, {
      damageZone: 'leg',
      eyeMode: 'wince',
      crawlPose: true,
      torsoOffsetY: 6 - bob,
      headOffsetY: 2,
      leanOverride: 0.2,
    });
    // Low tilted crawling posture hugging the floor
    const angle = 0.72 * f; // ~41deg leaning forward close to ground
    target.blitRotated(charStageBuf, Math.round(pose.x), Math.round(pose.y - 6), 72, 118, angle);
    return { collapseFactor: 0.65 };
  }

  // --- 15 PROCEDURAL FALL / KNOCKOUT VARIATIONS ---
  charStageBuf.clear();
  let angle = 0;
  let offsetX = 0;
  let offsetY = 0;
  let scaleY = 1;
  let collapseFactor = 1;

  if (zone === 'head') {
    // 5 Head Zone immediate limp collapses
    drawCharacterRig(charStageBuf, 72, 122, config, pose, {
      damageZone: 'head',
      eyeMode: 'ko',
      limpHands: true,
      headOffsetY: variant === 4 ? 10 : 0,
    });

    if (variant === 0) {
      // Face-Down
      const p = easeOutBounce(t / 0.55);
      angle = p * (Math.PI / 2) * f;
      offsetY = p * -10;
      collapseFactor = p;
    } else if (variant === 1) {
      // Backward Fall
      const p = easeOutBounce(t / 0.6);
      angle = -p * (Math.PI / 2) * f;
      offsetX = -p * 12 * f;
      offsetY = p * -10;
      collapseFactor = p;
    } else if (variant === 2) {
      // Side Slump
      const p = easeOutQuad(t / 0.65);
      angle = p * 1.38 * f;
      offsetY = p * -6;
      scaleY = 1 - p * 0.16;
      collapseFactor = p;
    } else if (variant === 3) {
      // Spin Drop (quick wobble spin before dropping flat!)
      const spin = clamp(t / 0.24, 0, 1);
      const fall = easeOutBounce((t - 0.16) / 0.5);
      if (t <= 0.16) {
        angle = Math.sin(spin * Math.PI * 2.5) * 0.42 * f;
      } else {
        angle = -fall * (Math.PI / 2) * f;
      }
      offsetY = -Math.sin(spin * Math.PI) * 8 - fall * 10;
      collapseFactor = fall;
    } else {
      // Straight Crumple (knees give out straight down into a heap)
      const p = easeInQuad(clamp(t / 0.45, 0, 1));
      scaleY = 1 - p * 0.54;
      angle = p * 0.22 * f;
      offsetY = p * 3;
      collapseFactor = p * 0.7;
    }
  } else if (zone === 'torso') {
    // 5 Torso Zone collapses: both floating hands clutch the chest hole while falling!
    const staggerEnd = 0.46;
    const fallT = Math.max(0, t - staggerEnd);
    const staggerP = clamp(t / staggerEnd, 0, 1);
    const eyeMode = fallT > 0.55 ? 'ko' : 'wince';

    drawCharacterRig(charStageBuf, 72, 122, config, pose, {
      damageZone: 'torso',
      eyeMode,
      clutchChest: true,
      torsoOffsetY: variant === 0 ? Math.round(clamp(t / 0.55, 0, 1) * 14) : 0,
    });

    if (variant === 0) {
      // Kneeling Drop -> tips forward flat
      const kneel = easeOutQuad(staggerP);
      const tip = easeOutBounce(fallT / 0.52);
      offsetY = kneel * 10 - tip * 18;
      angle = tip * (Math.PI / 2) * f;
      scaleY = 1 - kneel * 0.18 + tip * 0.18;
      collapseFactor = Math.max(kneel * 0.45, tip);
    } else if (variant === 1) {
      // Backward Fall clutching chest
      const reel = easeOutQuad(staggerP);
      const drop = easeOutBounce(fallT / 0.55);
      offsetX = -(reel * 8 + drop * 14) * f;
      angle = (-reel * 0.22 - drop * (Math.PI / 2 - 0.22)) * f;
      offsetY = -drop * 10;
      collapseFactor = drop;
    } else if (variant === 2) {
      // Forward Slump
      const hunch = easeOutQuad(staggerP);
      const slump = easeOutBounce(fallT / 0.5);
      angle = (hunch * 0.35 + slump * (Math.PI / 2 - 0.35)) * f;
      offsetX = slump * 8 * f;
      offsetY = -slump * 10;
      collapseFactor = slump;
    } else if (variant === 3) {
      // Side Roll
      const drop = easeOutQuad(clamp(t / 0.85, 0, 1));
      angle = -drop * 1.48 * f;
      offsetY = -drop * 7;
      scaleY = 1 - drop * 0.14;
      collapseFactor = drop;
    } else {
      // Staggered Fall (two stumbling hops back then sideways collapse!)
      const hop = t < staggerEnd ? -Math.abs(Math.sin(t * 14)) * 5 : 0;
      const slide = easeOutQuad(clamp(t / 0.8, 0, 1));
      const drop = easeOutBounce(fallT / 0.55);
      offsetX = -slide * 18 * f;
      offsetY = hop - drop * 10;
      angle = -drop * 1.52 * f;
      collapseFactor = drop;
    }
  } else {
    // 5 Leg Zone final collapses (after wounded crawl stamina hits 0%)
    const p = easeOutBounce(t / 0.65);
    drawCharacterRig(charStageBuf, 72, 122, config, pose, {
      damageZone: 'leg',
      eyeMode: 'ko',
      limpHands: true,
      crawlPose: variant === 0 || variant === 4,
    });

    if (variant === 0) {
      // Forward Collapse from crawl
      angle = (0.72 + p * (Math.PI / 2 - 0.72)) * f;
      offsetX = p * 6 * f;
      offsetY = -p * 6;
    } else if (variant === 1) {
      // Roll Over onto back
      angle = (0.72 - p * (0.72 + Math.PI / 2)) * f;
      offsetX = -p * 6 * f;
      offsetY = -p * 6;
    } else if (variant === 2) {
      // Side Curl
      angle = (0.72 + p * 0.74) * f;
      scaleY = 1 - p * 0.18;
      offsetY = -p * 2;
    } else if (variant === 3) {
      // Head Drop limp
      angle = (0.72 + p * 0.82) * f;
      offsetY = -p * 4;
    } else {
      // Sprawl Collapse sliding slightly forward
      angle = (0.72 + p * (Math.PI / 2 - 0.72)) * f;
      offsetX = p * 14 * f;
      offsetY = -p * 6;
    }
    collapseFactor = 0.65 + p * 0.35;
  }

  target.blitRotated(
    charStageBuf,
    Math.round(pose.x + offsetX),
    Math.round(pose.y - 6 + offsetY),
    72,
    118,
    angle,
    { scaleY },
  );

  return { collapseFactor };
}
