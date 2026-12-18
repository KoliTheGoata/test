import { INK, LUNGS } from './palette';
import { PixelBuffer } from './pixelBuffer';

const lungBuf = new PixelBuffer(76, 74);

/**
 * Draw crisp anatomical pixel-art pair of LUNGS on the top-left of the screen.
 * Fill drains smoothly from TOP TO BOTTOM as stamina decreases while sprinting.
 * Flashes clearly and shakes gently when exhausted.
 */
export function renderLungsGauge(
  target: PixelBuffer,
  stamina: number, // 0..1
  isSprinting: boolean,
  isExhausted: boolean,
  flashTimer: number, // >0 briefly after hitting 0
  time: number,
): void {
  lungBuf.clear();

  const cx = 38;
  const clamped = Math.max(0, Math.min(1, stamina));

  // Subtle breathing expansion (faster while sprinting or winded)
  const breathSpeed = isExhausted ? 9.5 : isSprinting ? 7.2 : 2.2;
  const breathScale = Math.sin(time * breathSpeed) * (isExhausted ? 1.15 : isSprinting ? 0.9 : 0.45);
  const expand = breathScale;

  // Exhausted tremor offset
  const shakeX = isExhausted && flashTimer > 0 ? Math.round(Math.sin(time * 58) * 2) : 0;

  // Flash palette alternation when exhausted
  const isFlashing = flashTimer > 0 && Math.floor(flashTimer * 14) % 2 === 0;
  const outlineColor = isFlashing ? LUNGS.flashRed : INK;
  const cavityBase = isFlashing ? LUNGS.flashBright : LUNGS.cavity;
  const cavityShade = isFlashing ? '#f8ccd7' : LUNGS.cavityShade;

  // Helper: test if (px, py) belongs to trachea, bronchi, or lung lobes
  const topY = 8;
  const botY = 58;
  const leftLobeX = cx - 15 - expand * 0.6;
  const rightLobeX = cx + 15 + expand * 0.6;
  const lobeCenterY = 39;

  // Draw base shape silhouette in cavity color
  // 1. Trachea tube
  lungBuf.fillRoundedRect(cx - 3, topY, 7, 22, 2, cavityBase);
  // 2. Left & right bronchi connectors
  for (let i = 0; i < 8; i++) {
    lungBuf.fillCircle(cx - 3 - i, 26 + i * 0.7, 2.8, cavityBase);
    lungBuf.fillCircle(cx + 3 + i, 26 + i * 0.7, 2.8, cavityBase);
  }

  // 3. Organic symmetrical lung lobes (tapered top, full rounded lower base, gentle medial notch)
  const paintLobe = (side: -1 | 1) => {
    const lcx = side === -1 ? leftLobeX : rightLobeX;
    // Upper lobe dome
    lungBuf.fillEllipse(lcx - side * 1, 29, 9.2 + expand * 0.5, 11, cavityBase);
    // Main belly
    lungBuf.fillEllipse(lcx + side * 1.2, 41, 11.2 + expand * 0.6, 13.5 + expand * 0.35, cavityBase);
    // Bottom curve filling outward
    lungBuf.fillEllipse(lcx + side * 3.5, 49, 9.2 + expand * 0.5, 8.2, cavityBase);
    // Slight inward rounding near base center
    lungBuf.fillEllipse(lcx - side * 2.5, 50, 6.8, 7.2, cavityBase);
  };
  paintLobe(-1);
  paintLobe(1);

  // Carve subtle clean gap down bottom center between the two lobes
  for (let y = 30; y < 64; y++) {
    for (let x = cx - 3; x <= cx + 3; x++) {
      if (y > 32) {
        lungBuf.data[y * lungBuf.width + x] = 0;
      }
    }
  }

  // Determine smooth top-to-bottom fill line Y
  // At stamina=1, fill reaches trachea top. At stamina=0, fill drops beneath bottomY.
  const fillTopY = topY + Math.round((1 - clamped) * (botY - topY + 2));

  // Repaint interior pixels with trachea shading + top-to-bottom coral-pink fill!
  for (let y = topY; y <= botY + 2; y++) {
    for (let x = 0; x < lungBuf.width; x++) {
      const idx = y * lungBuf.width + x;
      if ((lungBuf.data[idx] >>> 24) === 0) continue;

      const isTrachea = y < 27 && Math.abs(x - cx) <= 3;
      const distFromMid = Math.abs(x - cx);
      const isRightSide = x > cx;

      // Empty cavity shading first
      if (y < fillTopY) {
        let emptyCol: string = isTrachea ? LUNGS.trachea : cavityBase;
        if (isTrachea && y % 4 === 0 && y < 25) {
          emptyCol = LUNGS.tracheaShade;
        } else if (!isTrachea && (y > 51 || (isRightSide && distFromMid > 21) || (!isRightSide && distFromMid < 5))) {
          emptyCol = cavityShade;
        }
        lungBuf.plot(x, y, emptyCol);
        continue;
      }

      // Active pink/red lung fill (drains top -> bottom!)
      let col: string = LUNGS.fill;
      const distFromSurface = y - fillTopY;
      // Subtle animated wave along draining meniscus surface
      const waveOffset = clamped > 0.02 && clamped < 0.98
        ? Math.sin(x * 0.35 + time * 6.5) * 1.1
        : 0;

      if (distFromSurface === 0 && clamped < 0.99 && clamped > 0.01) {
        col = LUNGS.meniscus;
      } else if (distFromSurface + waveOffset < 2 && clamped < 0.99 && clamped > 0.01) {
        col = LUNGS.fillLight;
      } else if (y > 51 || (y > 46 && distFromMid > 18)) {
        col = LUNGS.fillDeep;
      } else if (y > 45 || (isRightSide && distFromMid > 21)) {
        col = LUNGS.fillShade;
      } else if (isTrachea && y % 4 === 0 && y < 25) {
        col = LUNGS.fillShade;
      } else if (!isTrachea && y >= 27 && y <= 36 && ((x >= cx - 21 && x <= cx - 17) || (x >= cx + 9 && x <= cx + 13))) {
        col = LUNGS.fillLight;
      }

      if (isFlashing) {
        col = LUNGS.flashRed;
      }

      lungBuf.plot(x, y, col);
    }
  }

  // Subtle inner bronchi branch lines inside the lungs (crisp OMORI detail!)
  const branchCol = clamped > 0.45 ? '#b3abc2' : '#7d748d';
  lungBuf.line(cx - 8, 30, cx - 13, 36, branchCol);
  lungBuf.line(cx - 13, 36, cx - 11, 43, branchCol);
  lungBuf.line(cx - 13, 36, cx - 18, 40, branchCol);

  lungBuf.line(cx + 8, 30, cx + 13, 36, branchCol);
  lungBuf.line(cx + 13, 36, cx + 11, 43, branchCol);
  lungBuf.line(cx + 13, 36, cx + 18, 40, branchCol);

  // Subtle crisp top highlight specks on upper lobes
  if (clamped > 0.72) {
    lungBuf.plot(cx - 19, 27, '#ffffff');
    lungBuf.plot(cx - 18, 26, '#ffffff');
    lungBuf.plot(cx + 11, 27, '#ffffff');
    lungBuf.plot(cx + 12, 26, '#ffffff');
  }

  // Keep reference to lobeCenterY for any future overlay polish
  void lobeCenterY;

  // Blit lungs cleanly onto top-left of 640x360 canvas with crisp 1px ink outline!
  const drawX = 14 + shakeX;
  const drawY = 12;
  target.blit(lungBuf, drawX, drawY, { outline: outlineColor });

  // Clean unboxed crisp pixel label directly beneath the lungs (non-hue-only state cue!)
  const pct = Math.round(clamped * 100);
  const label = isExhausted ? 'WINDED' : `${pct}%`;
  const labelColor = isExhausted
    ? isFlashing
      ? LUNGS.flashRed
      : '#a82c48'
    : INK;
  target.drawText(label, drawX + cx, drawY + 66, labelColor, 1, 'center');
}
