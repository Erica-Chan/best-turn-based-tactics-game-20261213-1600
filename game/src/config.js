// Tidebanner Tactics — shared constants: board geometry, terrain, unit classes.
export const VIEW = { w: 1280, h: 720 };
export const BOARD = { x: 24, y: 124, cols: 12, rows: 9, tile: 64 };
export const PANEL = { x: 812, y: 124, w: 444, h: 576 };
export const BUTTONS = [
  { id: 'confirm', label: '⚔ ATTACK', x: 836, y: 560, w: 190, h: 52 },
  { id: 'wait', label: 'WAIT ⏭', x: 1042, y: 560, w: 190, h: 52 },
  { id: 'undo', label: '↩ UNDO MOVE', x: 836, y: 624, w: 190, h: 44 },
  { id: 'restart', label: '⟳ RESTART  R', x: 1042, y: 624, w: 190, h: 44 },
];

export const TERRAIN = {
  '.': { name: 'Meadow', cost: 1, elev: 1, cover: 0, def: 0 },
  F: { name: 'Pinewood', cost: 2, elev: 1, cover: 20, def: 1 },
  H: { name: 'High ground', cost: 2, elev: 2, cover: 0, def: 1 },
  '~': { name: 'Low marsh', cost: 1, elev: 0, cover: 0, def: 0 },
  '#': { name: 'Standing stone', cost: 99, elev: 2, cover: 0, def: 0 },
  W: { name: 'Deep channel', cost: 99, elev: 0, cover: 0, def: 0 },
};

// cls: move tiles, range [min,max], atk/def, spd = initiative, hit base %.
export const CLASSES = {
  knight: { label: 'Banner Knight', hp: 30, move: 4, range: [1, 1], atk: 11, def: 4, spd: 5, hit: 90,
    ability: 'Shieldwall: adjacent allies −2 damage', color: '#ffd166', dark: '#8a5a12' },
  archer: { label: 'Longbow', hp: 22, move: 4, range: [2, 3], atk: 10, def: 1, spd: 7, hit: 85,
    ability: 'Stillshot: +1 range if unmoved', color: '#7ee081', dark: '#1e6b34' },
  tidecaller: { label: 'Tidecaller', hp: 21, move: 4, range: [1, 2], atk: 9, def: 1, spd: 6, hit: 88,
    ability: 'Mend: click hurt ally to heal 10', color: '#6fd3e7', dark: '#16697d' },
  scout: { label: 'Reed Scout', hp: 22, move: 6, range: [1, 1], atk: 9, def: 2, spd: 9, hit: 92,
    ability: 'Slip Away: move again after attacking', color: '#f2a65a', dark: '#8a4b12' },
  husk: { label: 'Shell Husk', hp: 20, move: 4, range: [1, 1], atk: 8, def: 3, spd: 4, hit: 85,
    ability: 'Slow, armoured crab-thing', color: '#c97b84', dark: '#6e2b33' },
  spitter: { label: 'Brine Spitter', hp: 16, move: 4, range: [2, 3], atk: 8, def: 0, spd: 6, hit: 82,
    ability: 'Spits brine from the shallows', color: '#b388eb', dark: '#4c2a85' },
  brute: { label: 'Wreck Brute', hp: 34, move: 3, range: [1, 1], atk: 12, def: 3, spd: 3, hit: 82,
    ability: 'Hits like a falling mast', color: '#e4572e', dark: '#7a2a12' },
  warden: { label: 'Tide Warden', hp: 40, move: 4, range: [1, 2], atk: 11, def: 4, spd: 6, hit: 88,
    ability: 'Keeper of the drowned gate', color: '#ef476f', dark: '#7d1230' },
};

// The tide clock: at the start of these rounds the water takes another elevation band.
export const TIDE_SCHEDULE = [
  { round: 3, level: 1, note: 'the low marsh floods' },
  { round: 6, level: 2, note: 'meadow and pinewood go under' },
];
export const FLOOD_DAMAGE = 3;
