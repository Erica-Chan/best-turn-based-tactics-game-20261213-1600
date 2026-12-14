// Enemy AI: pick the reachable tile + target with the best expected trade,
// preferring kills, high ground, dry feet, and not standing in the coming flood.
import { CLASSES } from './config.js';
import { dist, effectiveRange, forecast, isFlooded, living, moveRange, terrainAt } from './rules.js';

export function planEnemyTurn(s, unit) {
  const range = moveRange(s, unit);
  const foes = living(s, 'player');
  let best = null;
  for (const [k] of range) {
    const [x, y] = k.split(',').map(Number);
    const ghost = { ...unit, x, y, moved: x !== unit.x || y !== unit.y };
    const [min, max] = effectiveRange(s, ghost);
    let score = -dist(ghost, nearest(ghost, foes)) * 2; // close the distance
    if (s.grid[y][x] === 'H') score += 6;
    if (terrainAt(s, x, y).cover) score += 5;
    if (isFlooded(s, x, y)) score -= 25;
    if (terrainAt(s, x, y).elev === 0 && s.tide === 0) score -= 4; // marsh floods first
    let target = null;
    for (const foe of foes) {
      const d = dist(ghost, foe);
      if (d < min || d > max) continue;
      const f = forecast(s, ghost, foe);
      const value = f.dmg * (f.hit / 100) + (f.kills ? 40 : 0) - f.counterDmg * 0.7
        + (foe.cls === 'tidecaller' ? 4 : 0) + (foe.hp <= 8 ? 6 : 0);
      if (!target || value > target.value) target = { foe, value };
    }
    if (target) score += 30 + target.value;
    if (!best || score > best.score) best = { x, y, target: target?.foe || null, score };
  }
  return best || { x: unit.x, y: unit.y, target: null };
}

function nearest(from, foes) {
  return foes.reduce((a, b) => (dist(from, a) <= dist(from, b) ? a : b), foes[0] || from);
}

export function enemyIntent(s, unit) {
  const plan = planEnemyTurn(s, unit);
  return plan.target ? `hunting ${plan.target.name}` : 'advancing';
}
export { CLASSES };
