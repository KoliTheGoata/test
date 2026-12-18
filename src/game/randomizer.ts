import { HAIR_COLORS, OUTFIT_LABELS, PLAYER_NUMBERS, SKIN_TONES } from './palette';
import { getHairStyle } from './hairstyles';
import type { CharacterConfig, EliminationEvent, GenderStyle, HitZone, OutfitStyle } from './types';

const OUTFITS: OutfitStyle[] = ['zipped', 'unzipped', 'tied'];

const ELIMINATION_LABELS: Record<HitZone, string[]> = {
  head: ['Face-Down', 'Backward Fall', 'Side Slump', 'Spin Drop', 'Straight Crumple'],
  torso: ['Kneeling Drop', 'Backward Fall', 'Forward Slump', 'Side Roll', 'Staggered Fall'],
  leg: ['Forward Collapse', 'Roll Over', 'Side Curl', 'Head Drop', 'Sprawl Collapse'],
};

function pickIndex(len: number, avoid?: number): number {
  if (len <= 1) return 0;
  let next = Math.floor(Math.random() * len);
  if (avoid !== undefined && next === avoid) {
    next = (next + 1 + Math.floor(Math.random() * (len - 1))) % len;
  }
  return next;
}

export function rollRandomCharacter(
  prev?: CharacterConfig,
  forcedGender?: GenderStyle,
): CharacterConfig {
  const gender: GenderStyle = forcedGender ?? (Math.random() < 0.5 ? 'male' : 'female');
  const outfit = OUTFITS[pickIndex(OUTFITS.length, prev ? OUTFITS.indexOf(prev.outfit) : undefined)];
  const hairIndex = pickIndex(
    12,
    prev && prev.gender === gender ? prev.hairIndex : undefined,
  );
  const skinIndex = pickIndex(SKIN_TONES.length, prev?.skinIndex);
  const hairColorIndex = pickIndex(HAIR_COLORS.length, prev?.hairColorIndex);
  const playerNumber =
    PLAYER_NUMBERS[pickIndex(PLAYER_NUMBERS.length, prev ? PLAYER_NUMBERS.indexOf(prev.playerNumber) : undefined)];

  return {
    skinIndex,
    gender,
    hairIndex,
    hairColorIndex,
    outfit,
    playerNumber,
  };
}

export function rollEliminationEvent(): EliminationEvent {
  const zones: HitZone[] = ['head', 'torso', 'leg'];
  const zone = zones[Math.floor(Math.random() * zones.length)];
  const variant = Math.floor(Math.random() * 5);
  const zoneName = zone === 'head' ? 'Head' : zone === 'torso' ? 'Torso' : 'Leg';
  return {
    zone,
    variant,
    label: `${zoneName} · ${ELIMINATION_LABELS[zone][variant]}`,
  };
}

export function getTraitSummary(config: CharacterConfig): string {
  const style = getHairStyle(config.gender, config.hairIndex);
  const genderLabel = config.gender === 'male' ? 'Male' : 'Female';
  return `${genderLabel} Hair #${style.id} (${style.name}) | ${OUTFIT_LABELS[config.outfit]} | #${config.playerNumber}`;
}
