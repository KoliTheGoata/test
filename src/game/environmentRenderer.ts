import { DAMAGE, ENV, WORLD } from './palette';
import { PixelBuffer } from './pixelBuffer';
import type { AmbientMote, FloorStain } from './types';

const TILE_PERIOD = 160; // Repeating horizontal wall/floor strip pattern

/** Draw the scrolling minimalist OMORI-style sketchbook wall & textured floor */
export function renderEnvironment(
  target: PixelBuffer,
  motes: AmbientMote[],
  stains: FloorStain[],
  cameraX: number,
  time: number,
): void {
  const hy = WORLD.HORIZON_Y;
  const cam = Math.round(cameraX);
  const wallCam = Math.round(cameraX * 0.55); // subtle parallax on wall panels!

  // 1. Soft banded pastel wall with subtle vertical sketchbook seams (parallax scrolling)
  for (let y = 0; y < hy; y++) {
    const isBandLow = y > hy - 22;
    const isBandDither = y > hy - 32 && !isBandLow;
    const isBandMid = y > hy - 48 && y <= hy - 32;
    for (let x = 0; x < WORLD.WIDTH; x++) {
      const wx = x + wallCam;
      let col: string = ENV.wallTop;
      if (isBandLow) col = ENV.wallLow;
      else if (isBandDither) col = ((wx + y) & 1) === 0 ? ENV.wallLow : ENV.wallMid;
      else if (isBandMid) col = ENV.wallMid;

      // Subtle architectural wall panel line every 160px so scrolling reads clearly
      if (wx >= 0 && wx % TILE_PERIOD === 0 && y < hy - 8) {
        col = ENV.baseboard;
      } else if (wx >= 0 && (wx - 1) % TILE_PERIOD === 0 && y < hy - 8) {
        col = '#f8f5fb';
      } else {
        const hash = (((wx * 73856093) ^ (y * 19349663)) & 255);
        if (hash === 3 && y < hy - 12) col = ENV.wallLow;
      }
      target.plot(x, y, col);
    }
  }

  // Minimalist baseboard molding
  target.hline(0, WORLD.WIDTH - 1, hy - 7, ENV.baseboardLine);
  target.fillRect(0, hy - 6, WORLD.WIDTH, 6, ENV.baseboard);
  target.hline(0, WORLD.WIDTH - 1, hy - 1, '#f4f1f8');
  target.hline(0, WORLD.WIDTH - 1, hy, ENV.baseboardLine);

  // 2. Scrolling textured floor with horizontal & vertical tile seams
  for (let y = hy + 1; y < WORLD.HEIGHT; y++) {
    const depth = (y - hy) / (WORLD.HEIGHT - hy);
    const baseBand =
      depth > 0.65 ? ENV.floorBot : depth > 0.22 ? ENV.floorMid : ENV.floorTop;
    const isDitherBot = depth > 0.56 && depth <= 0.65;
    const isDitherTop = depth > 0.14 && depth <= 0.22;

    for (let x = 0; x < WORLD.WIDTH; x++) {
      const wx = x + cam;
      let col: string = baseBand;
      if (isDitherBot) {
        col = ((wx + y) & 1) === 0 ? ENV.floorBot : ENV.floorMid;
      } else if (isDitherTop) {
        col = ((wx + y) & 1) === 0 ? ENV.floorMid : ENV.floorTop;
      }

      const grain = (((wx * 83492791) ^ (y * 2971215073)) & 511);
      if (grain === 7) col = ENV.tileHighlight;
      else if (grain === 19) col = ENV.tileLine;
      target.plot(x, y, col);
    }
  }

  // Sparse horizontal depth tile lines
  const rowYs = [hy + 18, hy + 40, hy + 68, hy + 102, hy + 144];
  for (const ry of rowYs) {
    if (ry >= WORLD.HEIGHT) continue;
    target.hline(0, WORLD.WIDTH - 1, ry, ENV.tileLine);
    target.hline(0, WORLD.WIDTH - 1, ry + 1, ENV.tileHighlight);
  }

  // Scrolling world-space floor seams (subtle perspective angled lines spaced every 120px)
  const seamStep = 120;
  const firstSeam = Math.floor((cam - 160) / seamStep) * seamStep;
  for (let wxTop = firstSeam; wxTop <= cam + WORLD.WIDTH + 160; wxTop += seamStep) {
    const sxTop = wxTop - cam;
    // Slight perspective flare away from viewport center
    const offset = (sxTop - WORLD.WIDTH / 2) * 0.42;
    target.line(sxTop, hy + 1, sxTop + offset, WORLD.HEIGHT - 1, ENV.tileLine);
  }

  // Stage distance tick markers along walking strip so camera motion feels super grounded
  const trackY = WORLD.GROUND_Y + 24;
  const tickStep = 120;
  const firstTick = Math.floor(cam / tickStep) * tickStep;
  for (let wx = firstTick; wx <= cam + WORLD.WIDTH; wx += tickStep) {
    if (wx < 0 || wx > WORLD.WORLD_WIDTH) continue;
    const sx = wx - cam;
    target.hline(sx - 3, sx + 3, trackY, ENV.baseboardLine);
    target.plot(sx, trackY - 1, ENV.baseboardLine);
  }

  // Subtle floor boundary end-markers near left/right edges of expanded floor
  const leftEdge = WORLD.MIN_X - 28 - cam;
  const rightEdge = WORLD.MAX_X + 28 - cam;
  if (leftEdge >= -4 && leftEdge < WORLD.WIDTH) {
    target.vline(leftEdge, hy + 2, WORLD.GROUND_Y + 26, ENV.baseboardLine);
  }
  if (rightEdge >= 0 && rightEdge < WORLD.WIDTH + 4) {
    target.vline(rightEdge, hy + 2, WORLD.GROUND_Y + 26, ENV.baseboardLine);
  }

  // 3. Persistent dark crimson pixel stains & crawl trail pinned to world floor
  for (const stain of stains) {
    const sx = Math.round(stain.x - cam);
    if (sx < -24 || sx > WORLD.WIDTH + 24) continue;
    const sy = Math.round(stain.y);
    const rx = stain.rx;
    const ry = stain.ry;
    for (let dy = -ry; dy <= ry; dy++) {
      for (let dx = -rx; dx <= rx; dx++) {
        const nx = dx / (rx + 0.35);
        const ny = dy / (ry + 0.35);
        if (nx * nx + ny * ny <= 1) {
          target.plotAlpha(sx + dx, sy + dy, DAMAGE.crimsonTrail, stain.alpha);
        }
      }
    }
  }

  // 4. Subtle drifting dust motes (parallax)
  for (const mote of motes) {
    const bob = Math.sin(time * 1.1 + mote.phase) * 3;
    let sx = (mote.x - cameraX * 0.7) % WORLD.WIDTH;
    if (sx < 0) sx += WORLD.WIDTH;
    const px = Math.round(sx);
    const py = Math.round(mote.y + bob);
    if (mote.size === 1) {
      target.plotAlpha(px, py, '#ffffff', mote.alpha);
    } else {
      target.fillRectAlpha(px, py, 2, 2, '#f9f7fc', mote.alpha);
    }
  }

  // 5. Light corner vignette
  for (let y = 0; y < WORLD.HEIGHT; y++) {
    for (let x = 0; x < WORLD.WIDTH; x++) {
      const dx = Math.abs(x - WORLD.WIDTH / 2) / (WORLD.WIDTH / 2);
      const dy = Math.abs(y - WORLD.HEIGHT / 2) / (WORLD.HEIGHT / 2);
      const d = Math.hypot(dx * 0.9, dy);
      if (d > 1.12 && ((x + y) & 1) === 0) {
        target.plotAlpha(x, y, ENV.vignette, Math.min(44, Math.round((d - 1.12) * 130)));
      }
    }
  }
}

/** Crisp 2.5D layered pixel shadow underneath the character (widens softly when lying flat) */
export function renderCharacterShadow(
  target: PixelBuffer,
  screenX: number,
  groundY: number,
  speedRatio: number,
  idleTime: number,
  collapseFactor = 0, // 0=standing, 1=lying flat on ground
): void {
  const breathe = Math.sin(idleTime * 2.4) * 0.5;
  const rxOuter = Math.round(24 + speedRatio * 3 + collapseFactor * 16 + breathe);
  const ryOuter = Math.round(5.5 + speedRatio * 0.4 + collapseFactor * 1.2);
  const rxInner = Math.round(15 + speedRatio * 2 + collapseFactor * 10);
  const ryInner = 3;
  const cx = Math.round(screenX);
  const cy = Math.round(groundY + 1);

  for (let dy = -ryOuter; dy <= ryOuter; dy++) {
    for (let dx = -rxOuter; dx <= rxOuter; dx++) {
      const nx = dx / (rxOuter + 0.4);
      const ny = dy / (ryOuter + 0.4);
      const d = nx * nx + ny * ny;
      if (d <= 1) {
        const innerNx = dx / (rxInner + 0.4);
        const innerNy = dy / (ryInner + 0.4);
        if (innerNx * innerNx + innerNy * innerNy <= 1) {
          target.plotAlpha(cx + dx, cy + dy, ENV.shadowInner, 118);
        } else if (d < 0.78 || ((cx + dx + cy + dy) & 1) === 0) {
          target.plotAlpha(cx + dx, cy + dy, ENV.shadowOuter, 85);
        }
      }
    }
  }
}
