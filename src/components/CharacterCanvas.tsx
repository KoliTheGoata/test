import { useEffect, useRef } from 'react';
import { renderCharacter } from '../game/characterRenderer';
import { renderCharacterShadow, renderEnvironment } from '../game/environmentRenderer';
import { renderLungsGauge } from '../game/lungsRenderer';
import { DAMAGE, INK, WORLD } from '../game/palette';
import { PixelBuffer } from '../game/pixelBuffer';
import { sound } from '../game/sound';
import type {
  AmbientMote,
  CharacterConfig,
  EliminationEvent,
  FloorStain,
  LifeState,
  Particle,
} from '../game/types';

interface CharacterCanvasProps {
  config: CharacterConfig;
  onRollShortcut: () => void;
  eliminateEvent: EliminationEvent | null;
  eliminateTrigger: number;
  reviveTrigger: number;
  onLifeStateChange: (state: LifeState) => void;
  virtualInputRef?: React.MutableRefObject<{ left: boolean; right: boolean; sprint: boolean }>;
}

const WALK_SPEED = 98;
const SPRINT_SPEED = 188;
const CRAWL_SPEED = 36;
const STAMINA_DRAIN_RATE = 0.29;
const CRAWL_DRAIN_RATE = 0.21; // ~4.7s wounded crawl before final collapse
const STAMINA_RECOVER_IDLE = 0.26;
const STAMINA_RECOVER_WALK = 0.16;
const EXHAUSTED_UNLOCK_LEVEL = 0.28;

function createAmbientMotes(): AmbientMote[] {
  const motes: AmbientMote[] = [];
  for (let i = 0; i < 20; i++) {
    motes.push({
      x: Math.random() * WORLD.WIDTH,
      y: 28 + Math.random() * (WORLD.HORIZON_Y + 38),
      speedX: 4 + Math.random() * 8,
      speedY: -2 + Math.random() * 4,
      phase: Math.random() * Math.PI * 2,
      size: Math.random() < 0.72 ? 1 : 2,
      alpha: 110 + Math.round(Math.random() * 90),
    });
  }
  return motes;
}

export function CharacterCanvas({
  config,
  onRollShortcut,
  eliminateEvent,
  eliminateTrigger,
  reviveTrigger,
  onLifeStateChange,
  virtualInputRef,
}: CharacterCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const configRef = useRef(config);
  const rollShortcutRef = useRef(onRollShortcut);
  const onLifeStateRef = useRef(onLifeStateChange);
  const pendingElimRef = useRef<EliminationEvent | null>(null);
  const pendingReviveRef = useRef(false);

  useEffect(() => {
    configRef.current = config;
  }, [config]);

  useEffect(() => {
    rollShortcutRef.current = onRollShortcut;
  }, [onRollShortcut]);

  useEffect(() => {
    onLifeStateRef.current = onLifeStateChange;
  }, [onLifeStateChange]);

  useEffect(() => {
    if (eliminateTrigger > 0 && eliminateEvent) {
      pendingElimRef.current = eliminateEvent;
    }
  }, [eliminateTrigger, eliminateEvent]);

  useEffect(() => {
    if (reviveTrigger > 0) {
      pendingReviveRef.current = true;
    }
  }, [reviveTrigger]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;

    const screen = new PixelBuffer(WORLD.WIDTH, WORLD.HEIGHT);
    const motes = createAmbientMotes();
    const particles: Particle[] = [];
    const stains: FloorStain[] = [];

    const keys = {
      left: false,
      right: false,
      sprint: false,
    };

    const state = {
      x: WORLD.START_X as number,
      cameraX: WORLD.START_X - WORLD.WIDTH / 2,
      vx: 0,
      facing: 1 as 1 | -1,
      walkPhase: 0,
      lastStepHalf: 0,
      idleTime: 0,
      speedRatio: 0,
      isSprinting: false,
      stamina: 1,
      isExhausted: false,
      exhaustFlashTimer: 0,
      blinkTimer: 2.6 + Math.random() * 1.8,
      blinking: false,
      turnTimer: 0,
      sweatTimer: 0,
      dustTimer: 0,
      puffTimer: 0,
      trailTimer: 0,
      lifeState: 'alive' as LifeState,
      elimination: null as EliminationEvent | null,
      animTime: 0,
      crawlPhase: 0,
      crawlSpeed: 0,
      impactFlash: 0,
    };

    const emitLifeState = (next: LifeState) => {
      if (state.lifeState !== next) {
        state.lifeState = next;
        onLifeStateRef.current(next);
      }
    };

    const spawnDust = (wx: number, y: number, dir: number, burst = 1, big = false) => {
      for (let i = 0; i < burst; i++) {
        particles.push({
          x: wx + (Math.random() - 0.5) * 6,
          y: y - 1 - Math.random() * 3,
          vx: -dir * (18 + Math.random() * 30) + (Math.random() - 0.5) * 14,
          vy: -(8 + Math.random() * 20),
          life: 0,
          maxLife: 0.28 + Math.random() * 0.2,
          size: big ? (Math.random() < 0.5 ? 3 : 2) : Math.random() < 0.55 ? 2 : 1,
          color: Math.random() < 0.5 ? '#f9f7fc' : '#dfd8e8',
          kind: 'dust',
        });
      }
    };

    const spawnSweat = (wx: number, y: number, facing: 1 | -1) => {
      particles.push({
        x: wx - facing * 12 + (Math.random() - 0.5) * 6,
        y: y - 80 + (Math.random() - 0.5) * 7,
        vx: -facing * (24 + Math.random() * 28),
        vy: -(34 + Math.random() * 24),
        life: 0,
        maxLife: 0.34 + Math.random() * 0.14,
        size: Math.random() < 0.45 ? 2 : 1,
        color: Math.random() < 0.5 ? '#9ce0f2' : '#eefbff',
        kind: 'sweat',
      });
    };

    const spawnPuff = (wx: number, y: number, facing: 1 | -1) => {
      particles.push({
        x: wx + facing * 18,
        y: y - 68 + (Math.random() - 0.5) * 4,
        vx: facing * (14 + Math.random() * 14),
        vy: -(8 + Math.random() * 10),
        life: 0,
        maxLife: 0.42,
        size: 2,
        color: '#f7f4fb',
        kind: 'puff',
      });
    };

    const spawnImpactBurst = (wx: number, y: number, zone: 'head' | 'torso' | 'leg', facing: 1 | -1) => {
      const oy = zone === 'head' ? y - 78 : zone === 'torso' ? y - 34 : y - 14;
      // Crisp bright hit spark pixels
      for (let i = 0; i < 6; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 28 + Math.random() * 48;
        particles.push({
          x: wx + facing * 2,
          y: oy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 14,
          life: 0,
          maxLife: 0.18 + Math.random() * 0.1,
          size: 2,
          color: i % 2 === 0 ? DAMAGE.spark : '#ffd5d5',
          kind: 'spark',
        });
      }
      // Subtle dark crimson pixel flecks
      for (let i = 0; i < 8; i++) {
        particles.push({
          x: wx + (Math.random() - 0.5) * 6,
          y: oy + (Math.random() - 0.5) * 6,
          vx: -facing * (14 + Math.random() * 42) + (Math.random() - 0.5) * 24,
          vy: -(20 + Math.random() * 48),
          life: 0,
          maxLife: 0.36 + Math.random() * 0.22,
          size: Math.random() < 0.5 ? 2 : 1,
          color: Math.random() < 0.5 ? DAMAGE.crimson : DAMAGE.crimsonBright,
          kind: 'crimson',
        });
      }
    };

    const addFloorStain = (wx: number, rx = 4, ry = 1, alpha = 155) => {
      stains.push({ x: wx, y: WORLD.GROUND_Y + 1 + (Math.random() - 0.5) * 2, rx, ry, alpha });
      if (stains.length > 90) stains.shift();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      const code = e.code;
      if (code === 'KeyA' || code === 'ArrowLeft') {
        keys.left = true;
        e.preventDefault();
      } else if (code === 'KeyD' || code === 'ArrowRight') {
        keys.right = true;
        e.preventDefault();
      } else if (code === 'ShiftLeft' || code === 'ShiftRight') {
        keys.sprint = true;
      } else if (code === 'KeyR' && !e.repeat) {
        rollShortcutRef.current();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const code = e.code;
      if (code === 'KeyA' || code === 'ArrowLeft') keys.left = false;
      else if (code === 'KeyD' || code === 'ArrowRight') keys.right = false;
      else if (code === 'ShiftLeft' || code === 'ShiftRight') keys.sprint = false;
    };

    const onBlur = () => {
      keys.left = false;
      keys.right = false;
      keys.sprint = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    let lastTime = performance.now();
    let rafId = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      state.idleTime += dt;

      // Handle Revive trigger
      if (pendingReviveRef.current) {
        pendingReviveRef.current = false;
        emitLifeState('alive');
        state.elimination = null;
        state.animTime = 0;
        state.crawlSpeed = 0;
        state.stamina = 1;
        state.isExhausted = false;
        state.exhaustFlashTimer = 0;
        state.impactFlash = 0;
        state.vx = 0;
        stains.length = 0;
        particles.length = 0;
      }

      // Handle Eliminate trigger
      if (pendingElimRef.current) {
        const ev = pendingElimRef.current;
        pendingElimRef.current = null;
        state.elimination = ev;
        state.animTime = 0;
        state.isSprinting = false;
        state.vx = 0;
        state.speedRatio = 0;
        state.impactFlash = 0.14;
        sound.playImpact();
        spawnImpactBurst(state.x, WORLD.GROUND_Y, ev.zone, state.facing);

        if (ev.zone === 'leg') {
          emitLifeState('crawling');
          state.stamina = Math.min(state.stamina, 0.92);
          state.isExhausted = false;
          addFloorStain(state.x, 5, 2, 165);
        } else {
          emitLifeState('falling');
          state.stamina = 0;
          state.isExhausted = true;
          state.exhaustFlashTimer = 0.95;
          addFloorStain(state.x + (ev.zone === 'head' ? state.facing * 8 : 0), 7, 2, 145);
        }
      }

      if (state.impactFlash > 0) state.impactFlash = Math.max(0, state.impactFlash - dt);

      const v = virtualInputRef?.current;
      const moveLeft = keys.left || Boolean(v?.left);
      const moveRight = keys.right || Boolean(v?.right);
      const holdSprint = keys.sprint || Boolean(v?.sprint);
      const inputDir = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);

      // --- STATE-SPECIFIC SIMULATION ---
      if (state.lifeState === 'alive') {
        if (inputDir !== 0 && inputDir !== state.facing) {
          state.facing = inputDir as 1 | -1;
          state.turnTimer = 0.09;
          spawnDust(state.x, WORLD.GROUND_Y, inputDir, 2, false);
        }
        if (state.turnTimer > 0) state.turnTimer = Math.max(0, state.turnTimer - dt);

        // Stamina drain/recovery
        const wantsSprint = inputDir !== 0 && holdSprint;
        if (wantsSprint && !state.isExhausted && state.stamina > 0) {
          state.isSprinting = true;
          state.stamina = Math.max(0, state.stamina - STAMINA_DRAIN_RATE * dt);
          if (state.stamina === 0) {
            state.isExhausted = true;
            state.isSprinting = false;
            state.exhaustFlashTimer = 1.05;
            sound.playExhausted();
          }
        } else {
          state.isSprinting = false;
          const recoverRate = inputDir === 0 ? STAMINA_RECOVER_IDLE : STAMINA_RECOVER_WALK;
          if (!holdSprint || state.isExhausted) {
            const factor = holdSprint && state.isExhausted ? 0.65 : 1;
            state.stamina = Math.min(1, state.stamina + recoverRate * factor * dt);
          } else if (inputDir === 0) {
            state.stamina = Math.min(1, state.stamina + STAMINA_RECOVER_IDLE * dt);
          }
          if (state.isExhausted && state.stamina >= EXHAUSTED_UNLOCK_LEVEL) {
            state.isExhausted = false;
          }
        }

        const targetSpeed =
          inputDir === 0 ? 0 : inputDir * (state.isSprinting ? SPRINT_SPEED : WALK_SPEED);
        const accel = inputDir === 0 ? 18 : 14;
        state.vx += (targetSpeed - state.vx) * Math.min(1, accel * dt);
        if (Math.abs(state.vx) < 2 && inputDir === 0) state.vx = 0;

        state.x = Math.max(WORLD.MIN_X, Math.min(WORLD.MAX_X, state.x + state.vx * dt));
        const absSpeed = Math.abs(state.vx);
        state.speedRatio += (Math.min(1, absSpeed / SPRINT_SPEED) - state.speedRatio) * Math.min(1, 14 * dt);

        if (absSpeed > 6) {
          const cadence = state.isSprinting ? 18.2 : 11.4;
          state.walkPhase += cadence * dt;
          const stepHalf = Math.floor(state.walkPhase / Math.PI);
          if (stepHalf !== state.lastStepHalf) {
            state.lastStepHalf = stepHalf;
            sound.playStep(state.isSprinting);
            if (state.isSprinting) {
              spawnDust(state.x - state.facing * 6, WORLD.GROUND_Y, state.facing, 2, true);
            } else {
              spawnDust(state.x - state.facing * 3, WORLD.GROUND_Y, state.facing, 1, false);
            }
          }
        } else {
          const remainder = Math.sin(state.walkPhase);
          if (Math.abs(remainder) > 0.03) {
            state.walkPhase +=
              (Math.round(state.walkPhase / Math.PI) * Math.PI - state.walkPhase) * Math.min(1, 10 * dt);
          }
        }

        if (state.isSprinting) {
          state.sweatTimer -= dt;
          if (state.sweatTimer <= 0) {
            spawnSweat(state.x, WORLD.GROUND_Y, state.facing);
            state.sweatTimer = state.stamina < 0.45 ? 0.11 : 0.24;
          }
          state.dustTimer -= dt;
          if (state.dustTimer <= 0) {
            spawnDust(state.x - state.facing * 10, WORLD.GROUND_Y, state.facing, 1, false);
            state.dustTimer = 0.08;
          }
        }
        if (state.isExhausted) {
          state.puffTimer -= dt;
          if (state.puffTimer <= 0) {
            spawnPuff(state.x, WORLD.GROUND_Y, state.facing);
            state.puffTimer = 0.42;
          }
        }

        state.blinkTimer -= dt;
        if (state.blinkTimer <= 0) {
          if (state.blinking) {
            state.blinking = false;
            state.blinkTimer = 2.6 + Math.random() * 2.4;
          } else {
            state.blinking = true;
            state.blinkTimer = 0.11;
          }
        }
      } else if (state.lifeState === 'crawling') {
        // Leg Zone interactive wounded crawl! Player can still crawl slowly with A/D
        state.animTime += dt;
        if (inputDir !== 0) {
          state.facing = inputDir as 1 | -1;
          state.crawlSpeed += (1 - state.crawlSpeed) * Math.min(1, 10 * dt);
          state.x = Math.max(WORLD.MIN_X, Math.min(WORLD.MAX_X, state.x + inputDir * CRAWL_SPEED * dt));
          state.crawlPhase += 5.4 * dt;

          // Faint dark crimson crawl trail behind character
          state.trailTimer -= dt;
          if (state.trailTimer <= 0) {
            addFloorStain(state.x - state.facing * 10, 3 + Math.floor(Math.random() * 2), 1, 118);
            state.trailTimer = 0.11;
          }
        } else {
          state.crawlSpeed += (0 - state.crawlSpeed) * Math.min(1, 10 * dt);
          state.trailTimer -= dt;
          if (state.trailTimer <= 0) {
            addFloorStain(state.x - state.facing * 6, 3, 1, 75);
            state.trailTimer = 0.48;
          }
        }

        // Draining white lung stamina meter until final collapse!
        state.stamina = Math.max(0, state.stamina - CRAWL_DRAIN_RATE * dt);
        if (state.stamina === 0) {
          state.isExhausted = true;
          state.exhaustFlashTimer = 1.05;
          state.animTime = 0;
          addFloorStain(state.x, 8, 2, 160);
          sound.playExhausted();
          emitLifeState('eliminated');
        }
      } else if (state.lifeState === 'falling') {
        state.animTime += dt;
        if (state.animTime >= 1.15) {
          emitLifeState('eliminated');
          addFloorStain(state.x + state.facing * 4, 8, 2, 165);
        }
      } else {
        // eliminated
        state.animTime += dt;
      }

      if (state.exhaustFlashTimer > 0) {
        state.exhaustFlashTimer = Math.max(0, state.exhaustFlashTimer - dt);
      }

      // Smooth horizontal camera follow across expanded floor!
      const targetCamX = Math.max(
        0,
        Math.min(WORLD.WORLD_WIDTH - WORLD.WIDTH, state.x - WORLD.WIDTH / 2),
      );
      state.cameraX += (targetCamX - state.cameraX) * Math.min(1, 7.5 * dt);

      // Update ambient motes
      for (const mote of motes) {
        mote.x += mote.speedX * dt;
        if (mote.x > WORLD.WIDTH + 4) {
          mote.x = -4;
          mote.y = 28 + Math.random() * (WORLD.HORIZON_Y + 38);
        }
      }

      // Update particles (world space)
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.kind === 'sweat' || p.kind === 'crimson') {
          p.vy += 170 * dt;
          if (p.y > WORLD.GROUND_Y + 1) {
            p.y = WORLD.GROUND_Y + 1;
            p.vx *= 0.2;
            if (p.kind === 'crimson') {
              addFloorStain(p.x, 2, 1, 140);
              particles.splice(i, 1);
            }
          }
        } else if (p.kind === 'dust') {
          p.vx *= 0.92;
          p.vy += 35 * dt;
        } else {
          p.vx *= 0.94;
        }
      }

      // --- RENDER PIPELINE (640x360 crisp integer buffer) ---
      const camX = Math.round(state.cameraX);
      const screenCharX = state.x - camX;

      renderEnvironment(screen, motes, stains, camX, state.idleTime);

      // Behind-character dust
      for (const p of particles) {
        if (p.kind !== 'dust') continue;
        const px = p.x - camX;
        const alpha = Math.round((1 - p.life / p.maxLife) * 230);
        if (p.size >= 3) {
          screen.fillRectAlpha(px - 1, p.y - 1, 3, 3, p.color, alpha);
          screen.plotAlpha(px - 2, p.y, INK, Math.round(alpha * 0.25));
        } else {
          screen.fillRectAlpha(px, p.y, p.size, p.size, p.color, alpha);
        }
      }

      const shadowFactor =
        state.lifeState === 'alive'
          ? 0
          : state.lifeState === 'crawling'
            ? 0.65
            : Math.min(1, state.animTime * 1.6);

      renderCharacterShadow(
        screen,
        screenCharX,
        WORLD.GROUND_Y,
        state.speedRatio,
        state.idleTime,
        shadowFactor,
      );

      renderCharacter(screen, configRef.current, {
        x: screenCharX,
        y: WORLD.GROUND_Y,
        facing: state.facing,
        walkPhase: state.walkPhase,
        idleTime: state.idleTime,
        speedRatio: state.speedRatio,
        isSprinting: state.isSprinting,
        isExhausted: state.isExhausted,
        blinking: state.blinking,
        turnTimer: state.turnTimer,
        lifeState: state.lifeState,
        elimination: state.elimination,
        animTime: state.animTime,
        crawlPhase: state.crawlPhase,
        crawlSpeed: state.crawlSpeed,
      });

      // Foreground sweat, puff, crimson flecks, and impact sparks
      for (const p of particles) {
        if (p.kind === 'dust') continue;
        const px = p.x - camX;
        const alpha = Math.round((1 - p.life / p.maxLife) * 245);
        if (p.kind === 'sweat') {
          screen.fillRectAlpha(px, p.y, p.size, p.size + 1, p.color, alpha);
          screen.plotAlpha(px, p.y - 1, INK, Math.round(alpha * 0.45));
        } else if (p.kind === 'crimson') {
          screen.fillRectAlpha(px, p.y, p.size, p.size, p.color, alpha);
        } else if (p.kind === 'spark') {
          screen.fillRectAlpha(px, p.y, p.size, p.size, p.color, alpha);
        } else {
          screen.fillRectAlpha(px, p.y, 2, 2, p.color, alpha);
          screen.plotAlpha(px + 1, p.y - 1, '#e1dae9', Math.round(alpha * 0.7));
        }
      }

      // Brief crisp screen hit flash
      if (state.impactFlash > 0) {
        screen.fillRectAlpha(0, 0, WORLD.WIDTH, WORLD.HEIGHT, '#ffffff', Math.round((state.impactFlash / 0.14) * 90));
      }

      // Top-left white pixel-art Lung Stamina Gauge
      renderLungsGauge(
        screen,
        state.stamina,
        state.isSprinting || state.lifeState === 'crawling',
        state.isExhausted,
        state.exhaustFlashTimer,
        state.idleTime,
      );

      screen.flush(ctx);
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [virtualInputRef]);

  return (
    <canvas
      ref={canvasRef}
      width={WORLD.WIDTH}
      height={WORLD.HEIGHT}
      className="pixel-canvas block h-full w-full"
      aria-label="Interactive 2D pixel-art character demo canvas"
    />
  );
}
