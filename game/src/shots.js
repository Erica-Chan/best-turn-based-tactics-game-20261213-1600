// Screenshot scenes (?shot=cover|forecast|tide|victory): each stages a real
// mid-battle state through the same rules the game uses — units repositioned
// and wounded, a genuine forecast computed, the real tide clock advanced —
// so every frame is the game itself, readable at a glance.
import { forecast, living, newBattle } from './rules.js';

function place(s, name, x, y, hp) {
  const u = s.units.find((v) => v.name === name && (hp === undefined || v.hp > 0));
  if (u) { u.x = x; u.y = y; if (hp !== undefined) u.hp = hp; }
  return u;
}
function setActive(s, unit, phase = 'move') {
  s.activeId = unit.id; s.phase = phase; unit.moved = phase === 'act';
  s.cursor = { x: unit.x, y: unit.y };
  s.queue = living(s).filter((u) => u.id !== unit.id)
    .sort((a, b) => (b.side === 'player') - (a.side === 'player')).map((u) => u.id);
}
function aimAt(s, attacker, defender) {
  s.forecast = { ...forecast(s, attacker, defender), locked: true };
  s.hover = { x: defender.x, y: defender.y };
}

export function stageShot(name, seed) {
  if (name === 'forecast') {
    const s = newBattle(1, seed);
    s.round = 2;
    place(s, 'Bram', 6, 4, 24); place(s, 'Sella', 4, 3, 20);
    place(s, 'Miren', 3, 6, 15); place(s, 'Pip', 6, 6, 18);
    const brute = place(s, 'Brute', 7, 4, 26);
    place(s, 'Spitter', 9, 3, 16);
    const bram = s.units.find((u) => u.name === 'Bram');
    setActive(s, bram, 'act'); aimAt(s, bram, brute);
    s.log = ['Pip slips past the pinewood, dagger ready.', 'Sella holds the high ground — range 2–4.', '— Round 2 —'];
    return s;
  }
  if (name === 'tide') {
    const s = newBattle(0, seed);
    s.round = 3; s.tide = 1; // the marsh has flooded
    s.banner = { text: '🌊 THE TIDE RISES — the low marsh floods!', until: performance.now() + 60000 };
    place(s, 'Bram', 4, 4, 26); place(s, 'Sella', 4, 1, 17);
    place(s, 'Miren', 3, 5, 19); place(s, 'Pip', 5, 6, 14);
    const husks = s.units.filter((u) => u.cls === 'husk');
    husks[0].x = 8; husks[0].y = 3; husks[0].hp = 12;
    husks[1].x = 9; husks[1].y = 6; husks[1].hp = 20;
    husks[2].x = 7; husks[2].y = 5; husks[2].hp = 0;
    const bram = s.units.find((u) => u.name === 'Bram');
    setActive(s, bram, 'move');
    s.hover = null;
    s.log = ['🌊 Round 3: the tide rises — the low marsh floods.', 'A husk is caught by the flood (−3 HP).', 'Sella drops a spitter from the high ground!'];
    return s;
  }
  if (name === 'victory') {
    const s = newBattle(2, seed);
    s.round = 6; s.tide = 2;
    place(s, 'Bram', 5, 4, 18); place(s, 'Sella', 5, 5, 12);
    place(s, 'Miren', 4, 5, 19); place(s, 'Pip', 6, 4, 9);
    for (const e of living(s, 'enemy')) e.hp = 0;
    s.result = { win: true, stars: 2, rounds: 6 }; s.phase = 'over'; s.queue = [];
    s.log = ['🏆 Victory in 6 rounds — ★★☆', 'Bram fells the Tide Warden on the gate stones!', '🌊 Round 6: meadow and pinewood go under.'];
    return s;
  }
  // cover: Sella on high ground, blue move range + red attack range + forecast
  const s = newBattle(0, seed);
  s.round = 2;
  place(s, 'Bram', 3, 4, 27); place(s, 'Sella', 4, 2, 20);
  place(s, 'Miren', 2, 5, 19); place(s, 'Pip', 4, 6, 16);
  const husks = s.units.filter((u) => u.cls === 'husk');
  husks[0].x = 7; husks[0].y = 2; husks[0].hp = 14;
  husks[1].x = 8; husks[1].y = 5; husks[1].hp = 20;
  husks[2].x = 6; husks[2].y = 6; husks[2].hp = 9;
  const spitters = s.units.filter((u) => u.cls === 'spitter');
  spitters[0].x = 7; spitters[0].y = 4; spitters[0].hp = 16;
  spitters[1].x = 10; spitters[1].y = 6;
  const sella = s.units.find((u) => u.name === 'Sella');
  setActive(s, sella, 'move');
  aimAt(s, sella, husks[0]);
  s.log = ['Bram holds the causeway — Shieldwall up.', 'Pip wounds a husk and slips away.', '— Round 2 — the marsh floods next round!'];
  return s;
}
