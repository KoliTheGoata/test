import type { ColorRamp, OutfitStyle } from './types';

/** Signature crisp thin dark ink outline inspired by OMORI */
export const INK = '#1a1626';

export const WORLD = {
  WIDTH: 640, // Viewport internal width
  HEIGHT: 360, // Viewport internal height
  WORLD_WIDTH: 2200, // Expanded walkable floor width for smooth camera follow
  START_X: 1100,
  HORIZON_Y: 196,
  GROUND_Y: 288,
  MIN_X: 64,
  MAX_X: 2136,
} as const;

export const DAMAGE = {
  hole: '#1a1626',
  crimson: '#7d192b',
  crimsonBright: '#a8243b',
  crimsonTrail: '#6d1626',
  spark: '#fff5e6',
} as const;

export const SKIN_TONES: ColorRamp[] = [
  { name: 'Porcelain', base: '#fae7dc', shade: '#e4c4b4', light: '#fff4ec' },
  { name: 'Rosy Fair', base: '#f7dad2', shade: '#dfaeb0', light: '#ffece6' },
  { name: 'Ivory Cream', base: '#f5dfc8', shade: '#dcb99b', light: '#fff0df' },
  { name: 'Cool Fair', base: '#eed6ce', shade: '#cfb0a9', light: '#f8e9e4' },
  { name: 'Warm Peach', base: '#f0c7a4', shade: '#d49d76', light: '#fadcc0' },
  { name: 'Golden Olive', base: '#dfb182', shade: '#bc8758', light: '#eccaa3' },
  { name: 'Honey Tan', base: '#cf976b', shade: '#a76f48', light: '#e1b189' },
  { name: 'Warm Caramel', base: '#b0774e', shade: '#885432', light: '#c9936a' },
  { name: 'Rich Bronze', base: '#8c5737', shade: '#663a21', light: '#a8714e' },
  { name: 'Deep Espresso', base: '#623a27', shade: '#432416', light: '#7f5139' },
];

export const HAIR_COLORS: ColorRamp[] = [
  { name: 'Ink Black', base: '#2a2638', shade: '#1f1b29', light: '#47425d', deep: '#181422' },
  { name: 'Espresso', base: '#4a3228', shade: '#311f18', light: '#6b4d3f', deep: '#241611' },
  { name: 'Chestnut', base: '#6d4530', shade: '#4e2e1f', light: '#936247', deep: '#3b2115' },
  { name: 'Auburn', base: '#8e3d2f', shade: '#67281e', light: '#b85c4a', deep: '#4c1b14' },
  { name: 'Warm Ginger', base: '#c46c37', shade: '#994b20', light: '#e09159', deep: '#753615' },
  { name: 'Honey Blonde', base: '#d9a75a', shade: '#b38139', light: '#eed08e', deep: '#8a5f25' },
  { name: 'Ash Blonde', base: '#c4b08e', shade: '#9d8968', light: '#dfd0b4', deep: '#786649' },
  { name: 'Dusty Navy', base: '#344162', shade: '#232c45', light: '#536590', deep: '#192033' },
  { name: 'Soft Plum', base: '#5a3f5c', shade: '#3e2940', light: '#7f5f82', deep: '#2d1c2e' },
  { name: 'Slate Grey', base: '#6c6e7d', shade: '#4b4d5a', light: '#9295a6', deep: '#353742' },
  { name: 'Silver Mist', base: '#b9bbc9', shade: '#8d90a3', light: '#dcdeea', deep: '#6a6d80' },
  { name: 'Moss Brown', base: '#565239', shade: '#3b3825', light: '#7a7554', deep: '#292719' },
];

export const TRACKSUIT = {
  base: '#1f8a82',
  shade: '#146661',
  deep: '#0e4c49',
  light: '#33a89f',
  stripe: '#f3f0ea',
  stripeShade: '#d5d0c7',
  shirt: '#f7f4ee',
  shirtShade: '#dcd6cb',
  shirtLight: '#ffffff',
  zipper: '#b5c2c2',
  zipperDark: '#7c8c8e',
  shoe: '#f6f3ed',
  shoeShade: '#d7d1c8',
  shoeSole: '#9992a6',
  tieAccent: '#1f8a82',
} as const;

export const LUNGS = {
  trachea: '#b5adc2',
  tracheaShade: '#9e95ad',
  cavity: '#aea5bc',
  cavityShade: '#948aa4',
  fill: '#ffffff',
  fillLight: '#ffffff',
  fillShade: '#e3deec',
  fillDeep: '#ccc5d9',
  meniscus: '#ffffff',
  flashBright: '#ffe6eb',
  flashRed: '#e83f62',
} as const;

export const ENV = {
  wallTop: '#f3eff5',
  wallMid: '#ece6f0',
  wallLow: '#e3dce9',
  baseboard: '#d3cbd9',
  baseboardLine: '#a99fb5',
  floorTop: '#dfd8e6',
  floorMid: '#d6cee0',
  floorBot: '#cbc2d6',
  tileLine: '#c1b7cd',
  tileHighlight: '#e8e2ee',
  shadowOuter: '#b4a9c3',
  shadowInner: '#9487a6',
  vignette: '#d5cde0',
} as const;

export const OUTFIT_LABELS: Record<OutfitStyle, string> = {
  zipped: 'Zipped',
  unzipped: 'Unzipped',
  tied: 'Jacket Tied',
};

export const PLAYER_NUMBERS = [
  '456', '067', '218', '001', '199', '101', '240', '388',
  '222', '120', '390', '044', '149', '333', '095', '230',
  '007', '124', '256', '380', '015', '182', '411', '088',
];

/** Clean 3x5 pixel bitmap font for ultra-readable player numbers and micro labels */
export const FONT_3X5: Record<string, string[]> = {
  '0': ['111', '101', '101', '101', '111'],
  '1': ['010', '110', '010', '010', '111'],
  '2': ['111', '001', '111', '100', '111'],
  '3': ['111', '001', '011', '001', '111'],
  '4': ['101', '101', '111', '001', '001'],
  '5': ['111', '100', '111', '001', '111'],
  '6': ['111', '100', '111', '101', '111'],
  '7': ['111', '001', '010', '010', '010'],
  '8': ['111', '101', '111', '101', '111'],
  '9': ['111', '101', '111', '001', '111'],
  'A': ['010', '101', '111', '101', '101'],
  'B': ['110', '101', '110', '101', '110'],
  'C': ['111', '100', '100', '100', '111'],
  'D': ['110', '101', '101', '101', '110'],
  'E': ['111', '100', '110', '100', '111'],
  'F': ['111', '100', '110', '100', '100'],
  'G': ['111', '100', '101', '101', '111'],
  'H': ['101', '101', '111', '101', '101'],
  'I': ['111', '010', '010', '010', '111'],
  'J': ['001', '001', '001', '101', '111'],
  'K': ['101', '101', '110', '101', '101'],
  'L': ['100', '100', '100', '100', '111'],
  'M': ['101', '111', '111', '101', '101'],
  'N': ['111', '101', '101', '101', '101'],
  'O': ['111', '101', '101', '101', '111'],
  'P': ['111', '101', '111', '100', '100'],
  'Q': ['111', '101', '101', '111', '001'],
  'R': ['110', '101', '110', '101', '101'],
  'S': ['111', '100', '111', '001', '111'],
  'T': ['111', '010', '010', '010', '010'],
  'U': ['101', '101', '101', '101', '111'],
  'V': ['101', '101', '101', '101', '010'],
  'W': ['101', '101', '111', '111', '101'],
  'X': ['101', '101', '010', '101', '101'],
  'Y': ['101', '101', '010', '010', '010'],
  'Z': ['111', '001', '010', '100', '111'],
  '%': ['101', '001', '010', '100', '101'],
  ':': ['000', '010', '000', '010', '000'],
  '!': ['010', '010', '010', '000', '010'],
  ' ': ['000', '000', '000', '000', '000'],
};

/** Parse hex `#rrggbb` into little-endian ABGR Uint32 for ImageData buffers */
export function hexToU32(hex: string, alpha = 255): number {
  const clean = hex.charCodeAt(0) === 35 ? hex.slice(1) : hex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return ((alpha & 0xff) << 24) | ((b & 0xff) << 16) | ((g & 0xff) << 8) | (r & 0xff);
}
