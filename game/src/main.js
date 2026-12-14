// Tidebanner Tactics — entry point: input (mouse + keyboard), the turn
// driver (player phases, animated enemy turns), and campaign flow.
import { BOARD, BUTTONS, VIEW } from './config.js';
import { activeUnit, advance, forecast, living, moveRange, newBattle, resolveAttack, resolveHeal, targetsFor, unitAt } from './rules.js';
import { planEnemyTurn } from './ai.js';
import { render } from './render.js';
import { stageShot } from './shots.js';
import { sfx, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 1);
const shot = params.get('shot');

let state = shot ? stageShot(shot, seed) : newBattle(0, seed);
const ui = { screen: shot ? 'play' : 'title', buttonEnabled };
let enemyTimer = null;

function buttonEnabled(id) {
  const u = activeUnit(state);
  if (ui.screen !== 'play' || state.result || !u || u.side !== 'player') return false;
  if (id === 'confirm') return !!state.forecast;
  if (id === 'wait') return true;
  if (id === 'undo') return !!state.undo && state.phase === 'act';
  return id === 'restart';
}

function startMission(index) {
  state = newBattle(index, seed + index * 101);
  ui.screen = 'play';
  enemyTimer = null;
  maybeEnemyTurn();
}

function endPlayerTurn() {
  state.forecast = null; state.undo = null;
  advance(state);
  maybeEnemyTurn();
}

function confirmForecast() {
  const u = activeUnit(state);
  if (!u || !state.forecast) return;
  const target = state.units.find((v) => v.id === state.forecast.defenderId);
  if (!target || target.hp <= 0) { state.forecast = null; return; }
  if (state.forecast.heal) {
    resolveHeal(state, u, target); sfx.heal();
    endPlayerTurn();
    return;
  }
  const hpBefore = target.hp;
  resolveAttack(state, u, target);
  if (target.hp < hpBefore) sfx.hit(); else sfx.miss();
  state.forecast = null; state.undo = null;
  if (state.result) { state.result.win ? sfx.win() : sfx.lose(); return; }
  if (u.cls === 'scout' && u.hp > 0 && !state.slipped) { // Slip Away
    state.slipped = true; state.phase = 'move'; u.moved = false;
    state.log.unshift('Pip slips away — move again, then WAIT.');
    return;
  }
  endPlayerTurn();
}

function clickTile(x, y) {
  if (ui.screen === 'title') { startMission(0); sfx.select(); return; }
  if (state.result) {
    if (state.result.win && state.missionIndex < 2) startMission(state.missionIndex + 1);
    else startMission(state.result.win ? 0 : state.missionIndex);
    return;
  }
  const u = activeUnit(state);
  if (!u || u.side !== 'player') return;
  state.cursor = { x, y };
  const clicked = unitAt(state, x, y);
  const targets = targetsFor(state, u);
  if (clicked && targets.includes(clicked)) {
    if (state.forecast?.defenderId === clicked.id && state.forecast.locked) { confirmForecast(); return; }
    state.phase = 'act';
    state.forecast = clicked.side === 'player'
      ? { defenderId: clicked.id, heal: true, locked: true }
      : { ...forecast(state, u, clicked), locked: true };
    sfx.select();
    return;
  }
  if (state.phase === 'move') {
    const range = moveRange(state, u);
    if (range.has(`${x},${y}`) && !clicked) {
      state.undo = { x: u.x, y: u.y };
      u.x = x; u.y = y; u.moved = true; state.phase = 'act'; state.forecast = null;
      sfx.move();
      return;
    }
    if (clicked?.id === u.id) { state.phase = 'act'; sfx.select(); return; }
  }
  state.forecast = null;
}

function pressButton(id) {
  if (!buttonEnabled(id) && id !== 'restart') return;
  if (id === 'confirm') confirmForecast();
  else if (id === 'wait') { sfx.select(); endPlayerTurn(); }
  else if (id === 'undo' && state.undo) {
    const u = activeUnit(state);
    u.x = state.undo.x; u.y = state.undo.y; u.moved = false;
    state.undo = null; state.phase = 'move'; state.forecast = null; sfx.move();
  } else if (id === 'restart') startMission(state.missionIndex);
}

// Enemy turns resolve in two visible beats: move, then strike.
function maybeEnemyTurn() {
  const u = activeUnit(state);
  if (!u || u.side !== 'enemy' || state.result || enemyTimer) return;
  const token = u.id + ':' + state.round + ':' + state.queue.length;
  enemyTimer = { token, at: performance.now() + 620, stage: 'move', unitId: u.id };
}
function stepEnemy(now) {
  if (!enemyTimer || now < enemyTimer.at) return;
  const u = state.units.find((v) => v.id === enemyTimer.unitId);
  if (!u || u.hp <= 0 || state.result) { enemyTimer = null; return; }
  if (enemyTimer.stage === 'move') {
    const plan = planEnemyTurn(state, u);
    if (plan.x !== u.x || plan.y !== u.y) { u.x = plan.x; u.y = plan.y; u.moved = true; sfx.move(); }
    enemyTimer = { ...enemyTimer, stage: 'strike', at: now + 560, targetId: plan.target?.id || null };
    return;
  }
  const target = state.units.find((v) => v.id === enemyTimer.targetId);
  enemyTimer = null;
  if (target && target.hp > 0) {
    const hpBefore = target.hp;
    resolveAttack(state, u, target);
    if (target.hp < hpBefore) sfx.hit(); else sfx.miss();
  }
  if (state.result) { sfx.lose(); return; }
  advance(state);
  maybeEnemyTurn();
}

function toLogical(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * VIEW.w / rect.width,
    y: (event.clientY - rect.top) * VIEW.h / rect.height,
  };
}
canvas.addEventListener('pointermove', (event) => {
  const p = toLogical(event);
  const tx = Math.floor((p.x - BOARD.x) / BOARD.tile), ty = Math.floor((p.y - BOARD.y) / BOARD.tile);
  state.hover = tx >= 0 && tx < BOARD.cols && ty >= 0 && ty < BOARD.rows ? { x: tx, y: ty } : null;
  const u = activeUnit(state);
  if (u?.side === 'player' && !state.result && state.hover && !state.forecast?.locked) {
    const hovered = unitAt(state, tx, ty);
    if (hovered && targetsFor(state, u).includes(hovered) && hovered.side === 'enemy') {
      state.forecast = { ...forecast(state, u, hovered), locked: false };
    } else if (state.forecast && !state.forecast.locked) state.forecast = null;
  }
});
canvas.addEventListener('pointerdown', (event) => {
  const p = toLogical(event);
  for (const b of BUTTONS) {
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) { pressButton(b.id); return; }
  }
  const tx = Math.floor((p.x - BOARD.x) / BOARD.tile), ty = Math.floor((p.y - BOARD.y) / BOARD.tile);
  if (tx >= 0 && tx < BOARD.cols && ty >= 0 && ty < BOARD.rows) clickTile(tx, ty);
  else if (ui.screen === 'title' || state.result) clickTile(0, 0);
});

window.addEventListener('keydown', (event) => {
  const k = event.key;
  if (k === 'm' || k === 'M') { toggleMute(); return; }
  if (k === 'r' || k === 'R') { if (ui.screen === 'play') startMission(state.missionIndex); return; }
  if (ui.screen === 'title' || state.result) {
    if (k === 'Enter' || k === ' ') { event.preventDefault(); clickTile(0, 0); }
    return;
  }
  const c = state.cursor;
  if (k === 'ArrowLeft') c.x = Math.max(0, c.x - 1);
  else if (k === 'ArrowRight') c.x = Math.min(BOARD.cols - 1, c.x + 1);
  else if (k === 'ArrowUp') c.y = Math.max(0, c.y - 1);
  else if (k === 'ArrowDown') c.y = Math.min(BOARD.rows - 1, c.y + 1);
  else if (k === 'Enter') clickTile(c.x, c.y);
  else if (k === ' ') { event.preventDefault(); pressButton(state.forecast?.locked ? 'confirm' : 'wait'); }
  else if (k === 'Escape') state.forecast = null;
  else return;
  event.preventDefault();
  state.hover = { ...c };
});

function fitCanvas() {
  const scale = Math.min(innerWidth / VIEW.w, innerHeight / VIEW.h);
  canvas.style.width = `${VIEW.w * scale}px`;
  canvas.style.height = `${VIEW.h * scale}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

let lastBanner = null;
function frame(now) {
  if (state.banner && state.banner !== lastBanner) { lastBanner = state.banner; sfx.tide(); }
  stepEnemy(now);
  render(ctx, state, ui);
  const u = activeUnit(state);
  document.getElementById('status').textContent = state.result
    ? (state.result.win ? 'Victory' : 'Defeat')
    : `Round ${state.round}, ${u ? u.name + ' to act' : ''}, ${living(state, 'enemy').length} enemies left`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
maybeEnemyTurn();

// Read-only summary for automated playtests.
window.__tidebanner = () => {
  const u = activeUnit(state);
  return {
    screen: ui.screen, mission: state.missionIndex, round: state.round, tide: state.tide,
    phase: state.phase, result: state.result,
    active: u ? { name: u.name, cls: u.cls, side: u.side, x: u.x, y: u.y, hp: u.hp } : null,
    targets: u?.side === 'player' ? targetsFor(state, u).map((t) => ({ name: t.name, x: t.x, y: t.y, hp: t.hp, side: t.side })) : [],
    moveTiles: u?.side === 'player' && state.phase === 'move' ? [...moveRange(state, u).keys()] : [],
    forecast: state.forecast ? { dmg: state.forecast.dmg, hit: state.forecast.hit, heal: !!state.forecast.heal } : null,
    enemies: living(state, 'enemy').length, heroes: living(state, 'player').length,
    heroHp: living(state, 'player').reduce((a, v) => a + v.hp, 0),
    log: state.log[0],
  };
};
