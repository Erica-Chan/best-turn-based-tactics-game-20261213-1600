// The three finite missions. Terrain chars are defined in config.js TERRAIN.
// Units: [class, name, x, y]. The tide clock (config TIDE_SCHEDULE) floods low
// ground as rounds pass, so every map is a race to finish on high ground.
export const MISSIONS = [
  {
    name: 'Mission 1 · The Drowned Causeway',
    objective: 'Defeat the husk pack before the tide!',
    par: 5,
    rows: [
      '..F....~~.F.',
      '.F..H..~~..#',
      '....H.~~~.F.',
      '.~~...~~..H.',
      '.~~.F.~~....',
      '....F..~~.H.',
      '.H....~~~...',
      '..F..H.~~.F.',
      '.....H..~~..',
    ],
    player: [
      ['knight', 'Bram', 1, 4], ['archer', 'Sella', 1, 2],
      ['tidecaller', 'Miren', 0, 5], ['scout', 'Pip', 2, 6],
    ],
    enemy: [
      ['husk', 'Husk', 8, 2], ['husk', 'Husk', 9, 5], ['spitter', 'Spitter', 10, 3],
      ['husk', 'Husk', 7, 6], ['spitter', 'Spitter', 10, 6],
    ],
  },
  {
    name: 'Mission 2 · Pinewood Ambush',
    objective: 'Break the ambush in the pinewood!',
    par: 6,
    rows: [
      '.FF...#..FF.',
      '.F..~~...F..',
      '...F~~.H....',
      '.H..~~..FF..',
      '....WW...H..',
      '..F.WW.F....',
      '.F...~~..F..',
      '...H.~~...#.',
      '..F...~~.FF.',
    ],
    player: [
      ['knight', 'Bram', 1, 4], ['archer', 'Sella', 0, 3],
      ['tidecaller', 'Miren', 0, 6], ['scout', 'Pip', 2, 7],
    ],
    enemy: [
      ['husk', 'Husk', 7, 1], ['spitter', 'Spitter', 10, 2], ['brute', 'Brute', 8, 4],
      ['husk', 'Husk', 9, 6], ['spitter', 'Spitter', 6, 7], ['husk', 'Husk', 10, 5],
    ],
  },
  {
    name: 'Mission 3 · Gate of the Tide Warden',
    objective: 'Defeat the Tide Warden and its guard!',
    par: 7,
    rows: [
      '..H..~~..H..',
      '.F...~~...F.',
      '....#~~#....',
      '.~~.....~~..',
      '.~~.HHH.~~..',
      '....HHH.....',
      '.F..#~~#..F.',
      '..H.~~....H.',
      '....~~..F...',
    ],
    player: [
      ['knight', 'Bram', 1, 4], ['archer', 'Sella', 1, 2],
      ['tidecaller', 'Miren', 0, 6], ['scout', 'Pip', 2, 7],
    ],
    enemy: [
      ['warden', 'Tide Warden', 9, 4], ['brute', 'Brute', 8, 2], ['spitter', 'Spitter', 10, 1],
      ['husk', 'Husk', 7, 6], ['spitter', 'Spitter', 10, 7], ['husk', 'Husk', 8, 5],
    ],
  },
];
