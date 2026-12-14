// Core tactics rules: initiative queue, movement ranges, attack forecasts,
// damage resolution, healing, and the tide clock that floods low ground.
import { BOARD, CLASSES, TERRAIN, TIDE_SCHEDULE, FLOOD_DAMAGE } from './config.js';
import { MISSIONS } from './maps.js';

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
export const key = (x, y) => `${x},${y}`;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const inBoard = (x, y) => x >= 0 && y >= 0 && x < BOARD.cols && y < BOARD.rows;

let nextId = 1;
function makeUnit([cls, name, x, y], side) {
  const c = CLASSES[cls];
  return { id: nextId++, cls, name, side, x, y, hp: c.hp, maxHp: c.hp, moved: false, done: false, flash: 0 };
}

export function newBattle(missionIndex, seed) {
  const m = MISSIONS[missionIndex];
  const state = {
    missionIndex, mission: m, seed, rng: makeRng(seed),
    grid: m.rows.map((r) => [...r]),
    units: [...m.player.map((u) => makeUnit(u, 'player')), ...m.enemy.map((u) => makeUnit(u, 'enemy'))],
    round: 1, tide: 0, queue: [], activeId: null, phase: 'move', // move | act | enemy | over
    cursor: { x: 1, y: 4 }, hover: null, forecast: null, undo: null, slipped: false,
    log: [`${m.name} — ${m.objective}.`], floaters: [], shots: [], result: null, banner: null,
    startedAt: performance.now(),
  };
  startRound(state, true);
  return state;
}

export const terrainAt = (s, x, y) => TERRAIN[s.grid[y][x]];
export const unitAt = (s, x, y) => s.units.find((u) => u.hp > 0 && u.x === x && u.y === y) || null;
export const activeUnit = (s) => s.units.find((u) => u.id === s.activeId) || null;
export const living = (s, side) => s.units.filter((u) => u.hp > 0 && (!side || u.side === side));
export const isFlooded = (s, x, y) => terrainAt(s, x, y).elev < s.tide && s.grid[y][x] !== 'W';
export function nextTide(s) { return TIDE_SCHEDULE.find((t) => t.round > s.round) || null; }

function log(s, text) { s.log.unshift(text); s.log = s.log.slice(0, 6); }
export function floater(s, x, y, text, color) {
  s.floaters.push({ x, y, text, color, born: performance.now() });
}

// Initiative: fastest first; ties go to the player, then roster order.
export function startRound(s, first = false) {
  const tideStep = TIDE_SCHEDULE.find((t) => t.round === s.round);
  if (tideStep && tideStep.level > s.tide) {
    s.tide = tideStep.level;
    s.banner = { text: `🌊 THE TIDE RISES — ${tideStep.note}!`, until: performance.now() + 2600 };
    log(s, `🌊 Round ${s.round}: the tide rises — ${tideStep.note}. Flooded ground hurts and slows.`);
    for (const u of living(s)) {
      if (isFlooded(s, u.x, u.y)) {
        u.hp = Math.max(0, u.hp - FLOOD_DAMAGE); u.flash = performance.now();
        floater(s, u.x, u.y, `−${FLOOD_DAMAGE} 🌊`, '#6fd3e7');
        log(s, `${u.name} is caught by the flood (−${FLOOD_DAMAGE} HP).`);
      }
    }
  }
  for (const u of s.units) { u.moved = false; u.done = false; }
  s.queue = living(s).sort((a, b) =>
    CLASSES[b.cls].spd - CLASSES[a.cls].spd ||
    (a.side === b.side ? a.id - b.id : a.side === 'player' ? -1 : 1)).map((u) => u.id);
  if (!first) log(s, `— Round ${s.round} —`);
  advance(s);
  checkEnd(s);
}

export function advance(s) {
  s.forecast = null; s.undo = null; s.slipped = false;
  while (s.queue.length) {
    const id = s.queue.shift();
    const u = s.units.find((v) => v.id === id);
    if (u && u.hp > 0) {
      s.activeId = id; u.moved = false;
      s.phase = u.side === 'player' ? 'move' : 'enemy';
      s.cursor = { x: u.x, y: u.y };
      return u;
    }
  }
  s.round += 1;
  startRound(s);
  return activeUnit(s);
}

// Dijkstra over terrain costs; flooded tiles cost 3, allies can be passed
// through, enemies block, nobody may end on an occupied tile.
export function moveRange(s, unit) {
  const c = CLASSES[unit.cls];
  const best = new Map([[key(unit.x, unit.y), 0]]);
  const open = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (open.length) {
    open.sort((a, b) => a.cost - b.cost);
    const cur = open.shift();
    if (cur.cost > best.get(key(cur.x, cur.y))) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBoard(x, y)) continue;
      const t = terrainAt(s, x, y);
      if (t.cost >= 99) continue;
      const occ = unitAt(s, x, y);
      if (occ && occ.side !== unit.side) continue;
      const cost = cur.cost + (isFlooded(s, x, y) ? 3 : t.cost);
      if (cost <= c.move && cost < (best.get(key(x, y)) ?? 99)) {
        best.set(key(x, y), cost); open.push({ x, y, cost });
      }
    }
  }
  for (const [k] of [...best]) {
    const [x, y] = k.split(',').map(Number);
    const occ = unitAt(s, x, y);
    if (occ && occ.id !== unit.id) best.delete(k);
  }
  return best;
}

export function effectiveRange(s, unit) {
  const c = CLASSES[unit.cls];
  let max = c.range[1];
  if (max > 1 && s.grid[unit.y][unit.x] === 'H') max += 1; // high ground bends range outward
  if (unit.cls === 'archer' && !unit.moved) max += 1; // Stillshot
  return [c.range[0], Math.min(4, max)];
}

// Every tile the unit could strike from where it stands (for the red overlay).
export function attackTiles(s, unit) {
  const [min, max] = effectiveRange(s, unit);
  const tiles = [];
  for (let y = 0; y < BOARD.rows; y++) for (let x = 0; x < BOARD.cols; x++) {
    const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
    if (d >= min && d <= max) tiles.push({ x, y });
  }
  return tiles;
}

function shieldwallBonus(s, defender) {
  if (defender.side !== 'player') return 0;
  const knight = living(s, 'player').find((u) => u.cls === 'knight' && u.id !== defender.id && dist(u, defender) === 1);
  return knight ? 2 : 0;
}

// The full forecast the panel shows before you commit: damage, hit, crit,
// terrain reasons, and the counterattack you would eat.
export function forecast(s, attacker, defender) {
  const a = CLASSES[attacker.cls], d = CLASSES[defender.cls];
  const dt = terrainAt(s, defender.x, defender.y);
  const onHill = s.grid[attacker.y][attacker.x] === 'H';
  const shield = shieldwallBonus(s, defender);
  const dmg = Math.max(1, a.atk - d.def - dt.def - shield + (onHill ? 1 : 0));
  const hit = Math.max(35, Math.min(99, a.hit - dt.cover + (onHill ? 10 : 0) - (isFlooded(s, attacker.x, attacker.y) ? 10 : 0)));
  const reasons = [];
  if (onHill) reasons.push('high ground +1 dmg, +10 hit, +1 range');
  if (dt.cover) reasons.push(`pinewood cover −${dt.cover} hit`);
  if (dt.def) reasons.push(`${dt.name.toLowerCase()} −${dt.def} dmg`);
  if (shield) reasons.push('Shieldwall −2 dmg');
  if (isFlooded(s, attacker.x, attacker.y)) reasons.push('standing in flood −10 hit');
  if (isFlooded(s, defender.x, defender.y)) reasons.push('defender flooded: no counter');
  const [cMin, cMax] = effectiveRange(s, defender);
  const dd = dist(attacker, defender);
  const canCounter = defender.hp > dmg && dd >= cMin && dd <= cMax && !isFlooded(s, defender.x, defender.y);
  const counterDmg = canCounter ? Math.max(1, Math.floor((d.atk - a.def) / 2)) : 0;
  return { attackerId: attacker.id, defenderId: defender.id, dmg, hit, crit: 10,
    kills: dmg >= defender.hp, counterDmg, counterHit: canCounter ? Math.max(30, d.hit - 15) : 0, reasons };
}

function strike(s, attacker, defender, isCounter = false) {
  const f = forecast(s, attacker, defender);
  const dmg = isCounter ? f.counterDmg : f.dmg;
  const hitChance = isCounter ? f.counterHit : f.hit;
  s.shots.push({ x1: attacker.x, y1: attacker.y, x2: defender.x, y2: defender.y, born: performance.now(), side: attacker.side });
  if (s.rng() * 100 >= hitChance) {
    floater(s, defender.x, defender.y, 'MISS', '#cfd8dc');
    log(s, `${attacker.name} ${isCounter ? 'counters' : 'attacks'} ${defender.name} — miss (${hitChance}% to hit${f.reasons.length ? '; ' + f.reasons[0] : ''}).`);
    return false;
  }
  const crit = !isCounter && s.rng() * 100 < f.crit;
  const dealt = crit ? Math.ceil(dmg * 1.5) : dmg;
  defender.hp = Math.max(0, defender.hp - dealt);
  defender.flash = performance.now();
  floater(s, defender.x, defender.y, `${crit ? 'CRIT ' : ''}−${dealt}`, crit ? '#ffd166' : '#ff8fa3');
  log(s, `${attacker.name} ${isCounter ? 'counters' : 'hits'} ${defender.name} for ${dealt}${crit ? ' (critical!)' : ''}${defender.hp === 0 ? ' — defeated!' : ` (${defender.hp} HP left)`}.`);
  return true;
}

export function resolveAttack(s, attacker, defender) {
  const f = forecast(s, attacker, defender);
  strike(s, attacker, defender);
  if (defender.hp > 0 && f.counterDmg > 0) strike(s, defender, attacker, true);
  checkEnd(s);
}

export function resolveHeal(s, healer, ally) {
  const healed = Math.min(10, ally.maxHp - ally.hp);
  ally.hp += healed; ally.flash = performance.now();
  floater(s, ally.x, ally.y, `+${healed} ✚`, '#7ee081');
  log(s, `${healer.name} mends ${ally.name} for ${healed} HP.`);
}

export function checkEnd(s) {
  if (s.result) return s.result;
  if (living(s, 'enemy').length === 0) {
    const stars = 1 + (s.round <= s.mission.par ? 1 : 0) + (living(s, 'player').length === 4 ? 1 : 0);
    s.result = { win: true, stars, rounds: s.round };
    s.phase = 'over';
    log(s, `🏆 Victory in ${s.round} rounds — ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`);
  } else if (living(s, 'player').length === 0) {
    s.result = { win: false, stars: 0, rounds: s.round };
    s.phase = 'over';
    log(s, '💀 The banner falls beneath the tide.');
  }
  return s.result;
}

// Targets the active unit may act on right now (enemies, plus hurt allies for the Tidecaller).
export function targetsFor(s, unit) {
  const [min, max] = effectiveRange(s, unit);
  return living(s).filter((u) => {
    if (u.id === unit.id) return false;
    const d = dist(unit, u);
    if (d < min || d > max) return false;
    return u.side !== unit.side || (unit.cls === 'tidecaller' && u.hp < u.maxHp);
  });
}
