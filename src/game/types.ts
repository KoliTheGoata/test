export type GenderStyle = 'male' | 'female';

export type OutfitStyle = 'zipped' | 'unzipped' | 'tied';

export type HitZone = 'head' | 'torso' | 'leg';

export type LifeState = 'alive' | 'falling' | 'crawling' | 'eliminated';

export interface EliminationEvent {
  zone: HitZone;
  variant: number; // 0..4 (15 total variations)
  label: string;
}

export interface ColorRamp {
  name: string;
  base: string;
  shade: string;
  light: string;
  deep?: string;
}

export interface CharacterConfig {
  skinIndex: number;
  gender: GenderStyle;
  hairIndex: number; // 0..11
  hairColorIndex: number;
  outfit: OutfitStyle;
  playerNumber: string;
}

export interface HairStyleDef {
  id: number;
  name: string;
  gender: GenderStyle;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: 'dust' | 'sweat' | 'puff' | 'crimson' | 'spark';
}

export interface FloorStain {
  x: number;
  y: number;
  rx: number;
  ry: number;
  alpha: number;
}

export interface AmbientMote {
  x: number;
  y: number;
  speedX: number;
  speedY: number;
  phase: number;
  size: number;
  alpha: number;
}
