// All canvas drawing: terrain grid with the flooding tide, distinct unit
// silhouettes, move/attack overlays that never hide the board, the turn-order
// strip, the forecast panel, and title / victory / defeat screens.
import { BOARD, BUTTONS, CLASSES, PANEL, TERRAIN, VIEW } from './config.js';
import { activeUnit, attackTiles, effectiveRange, isFlooded, living, moveRange, nextTide, targetsFor, terrainAt, unitAt } from './rules.js';
import { enemyIntent } from './ai.js';

const tileXY = (x, y) => [BOARD.x + x * BOARD.tile, BOARD.y + y * BOARD.tile];
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
}
function text(ctx, str, x, y, size, color, align = 'left', weight = 700) {
  ctx.fillStyle = color; ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(str, x, y);
}

const TILE_FILL = { '.': '#3f6b4f', F: '#2c5238', H: '#8a7a4d', '~': '#4d6b5a', '#': '#555b66', W: '#1d4e6b' };

function drawTerrain(ctx, s, now) {
  for (let y = 0; y < BOARD.rows; y++) for (let x = 0; x < BOARD.cols; x++) {
    const [px, py] = tileXY(x, y), ch = s.grid[y][x], t = BOARD.tile;
    ctx.fillStyle = TILE_FILL[ch]; ctx.fillRect(px, py, t, t);
    ctx.fillStyle = (x + y) % 2 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(px, py, t, t);
    if (ch === 'F') { // pine trees
      ctx.fillStyle = '#173d24';
      for (const [ox, oy, sc] of [[16, 44, 1.3], [42, 38, 1.6], [30, 54, 1.0]]) {
        ctx.beginPath(); ctx.moveTo(px + ox, py + oy - 22 * sc);
        ctx.lineTo(px + ox - 11 * sc, py + oy); ctx.lineTo(px + ox + 11 * sc, py + oy); ctx.fill();
      }
      ctx.fillStyle = '#5a3d22'; ctx.fillRect(px + 28, py + 44, 5, 9);
    } else if (ch === 'H') { // contour rings + peak
      ctx.strokeStyle = 'rgba(60,45,15,0.55)'; ctx.lineWidth = 2;
      for (const r of [24, 16]) { ctx.beginPath(); ctx.arc(px + 32, py + 36, r, Math.PI, 0); ctx.stroke(); }
      ctx.fillStyle = '#c9b478';
      ctx.beginPath(); ctx.moveTo(px + 32, py + 12); ctx.lineTo(px + 20, py + 34); ctx.lineTo(px + 44, py + 34); ctx.fill();
      text(ctx, '▲', px + 32, py + 54, 13, '#ffe9a8', 'center');
    } else if (ch === '~') { // marsh reeds
      ctx.fillStyle = 'rgba(120,190,220,0.35)';
      ctx.beginPath(); ctx.ellipse(px + 32, py + 44, 20, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(159,201,143,0.75)'; ctx.lineWidth = 2;
      for (const ox of [18, 32, 46]) {
        ctx.beginPath(); ctx.moveTo(px + ox, py + 52);
        ctx.quadraticCurveTo(px + ox + 3, py + 34, px + ox + 7, py + 22); ctx.stroke();
      }
    } else if (ch === '#') {
      ctx.fillStyle = '#79828f';
      ctx.beginPath(); ctx.moveTo(px + 16, py + 54); ctx.lineTo(px + 24, py + 14);
      ctx.lineTo(px + 42, py + 10); ctx.lineTo(px + 50, py + 54); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath(); ctx.moveTo(px + 24, py + 14); ctx.lineTo(px + 42, py + 10); ctx.lineTo(px + 38, py + 54); ctx.lineTo(px + 28, py + 54); ctx.fill();
    } else if (ch === 'W' || isFlooded(s, x, y)) {
      // water: deep channel, or ground the tide has taken
      ctx.fillStyle = ch === 'W' ? 'rgba(23,90,130,0.92)' : 'rgba(33,120,175,0.72)';
      ctx.fillRect(px, py, t, t);
      ctx.strokeStyle = 'rgba(190,235,255,0.8)'; ctx.lineWidth = 2;
      for (let i = 0; i < 2; i++) {
        const wy = py + 20 + i * 22 + Math.sin(now / 500 + x + i * 2) * 2;
        ctx.beginPath();
        for (let wx = 6; wx <= 58; wx += 6) ctx.lineTo(px + wx, wy + Math.sin(wx / 7 + now / 400) * 2.5);
        ctx.stroke();
      }
      if (ch !== 'W') text(ctx, '🌊', px + 50, py + 13, 14, '#dff4ff', 'center');
    }
    ctx.strokeStyle = 'rgba(10,20,16,0.35)'; ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, py + 0.5, t - 1, t - 1);
  }
}

function drawOverlays(ctx, s, now) {
  const unit = activeUnit(s);
  if (!unit || s.result) return;
  const t = BOARD.tile;
  if (unit.side === 'player' && (s.phase === 'move')) {
    for (const [k] of moveRange(s, unit)) { // blue move range
      const [x, y] = k.split(',').map(Number); const [px, py] = tileXY(x, y);
      ctx.fillStyle = 'rgba(80,170,255,0.34)'; ctx.fillRect(px + 2, py + 2, t - 4, t - 4);
      ctx.strokeStyle = 'rgba(160,215,255,0.9)'; ctx.lineWidth = 2; ctx.strokeRect(px + 3, py + 3, t - 6, t - 6);
    }
  }
  if (unit.side === 'player') { // red attack range outline from current tile
    ctx.strokeStyle = 'rgba(255,90,90,0.85)'; ctx.lineWidth = 2.5;
    for (const { x, y } of attackTiles(s, unit)) {
      const [px, py] = tileXY(x, y);
      ctx.strokeRect(px + 6, py + 6, t - 12, t - 12);
    }
    for (const foe of targetsFor(s, unit)) { // pulsing target brackets
      const [px, py] = tileXY(foe.x, foe.y);
      const p = 3 + Math.sin(now / 180) * 2;
      ctx.strokeStyle = foe.side === 'enemy' ? '#ff4757' : '#7ee081'; ctx.lineWidth = 4;
      for (const [cx, cy, dx, dy] of [[px + p, py + p, 1, 1], [px + t - p, py + p, -1, 1], [px + p, py + t - p, 1, -1], [px + t - p, py + t - p, -1, -1]]) {
        ctx.beginPath(); ctx.moveTo(cx + dx * 13, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * 13); ctx.stroke();
      }
    }
  }
  // cursor + hover
  for (const [cell, color, w] of [[s.cursor, '#ffffff', 3], [s.hover, '#ffe9a8', 2]]) {
    if (!cell) continue;
    const [px, py] = tileXY(cell.x, cell.y);
    ctx.strokeStyle = color; ctx.lineWidth = w; ctx.strokeRect(px + 1.5, py + 1.5, t - 3, t - 3);
  }
}

// Distinct silhouettes per class, drawn from shapes (no borrowed art).
export function drawUnitFigure(ctx, unit, cx, cy, scale = 1) {
  const c = CLASSES[unit.cls];
  ctx.save(); ctx.translate(cx, cy); ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 20, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
  const body = (color) => { ctx.fillStyle = color; rr(ctx, -11, -4, 22, 24, 7); ctx.fill(); };
  const head = (color) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(0, -13, 9, 0, Math.PI * 2); ctx.fill(); };
  if (unit.cls === 'knight') {
    body('#d8dee9'); head('#f2c79b');
    ctx.fillStyle = '#aeb9cc'; ctx.beginPath(); ctx.arc(0, -15, 10, Math.PI, 0); ctx.fill(); // helm
    ctx.fillStyle = c.color; ctx.fillRect(-2, -30, 4, 9); // plume
    ctx.fillStyle = c.color; rr(ctx, -22, -8, 15, 24, 4); ctx.fill(); // shield
    ctx.fillStyle = '#fff3d6'; text(ctx, '✦', -14, 4, 13, '#8a5a12', 'center');
    ctx.strokeStyle = '#e8edf5'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(12, 8); ctx.lineTo(24, -14); ctx.stroke(); // sword
  } else if (unit.cls === 'archer') {
    body('#2e7d4f'); head('#f2c79b');
    ctx.fillStyle = '#1e6b34'; ctx.beginPath(); ctx.arc(0, -14, 10, Math.PI, 0); ctx.fill(); // hood
    ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(15, -2, 17, -1.25, 1.25); ctx.stroke(); // bow
    ctx.strokeStyle = '#f5f5f5'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(20, -18); ctx.lineTo(20, 14); ctx.stroke();
    ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(2, -2); ctx.lineTo(26, -2); ctx.stroke(); // arrow
  } else if (unit.cls === 'tidecaller') {
    ctx.fillStyle = '#16697d';
    ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(14, 20); ctx.lineTo(-14, 20); ctx.fill(); // robe
    head('#f2c79b');
    ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(14, 18); ctx.lineTo(18, -22); ctx.stroke(); // staff
    ctx.fillStyle = c.color; ctx.beginPath(); ctx.arc(18, -26, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(190,240,255,0.85)'; ctx.beginPath(); ctx.arc(16, -28, 3, 0, Math.PI * 2); ctx.fill();
  } else if (unit.cls === 'scout') {
    body('#b96a2e'); head('#e8b088');
    ctx.fillStyle = '#8a4b12'; ctx.beginPath(); ctx.arc(0, -14, 10, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#7ee081'; ctx.fillRect(4, -26, 3, 10); // reed in cap
    ctx.strokeStyle = '#e8edf5'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(11, 6); ctx.lineTo(22, -4); ctx.stroke(); // dagger
    ctx.beginPath(); ctx.moveTo(-11, 6); ctx.lineTo(-20, -2); ctx.stroke();
  } else if (unit.cls === 'husk') {
    ctx.fillStyle = c.dark; ctx.beginPath(); ctx.ellipse(0, 4, 20, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c.color; ctx.beginPath(); ctx.ellipse(0, -2, 16, 12, 0, 0, Math.PI * 2); ctx.fill();
    for (const sx of [-1, 1]) { // claws
      ctx.fillStyle = c.color; ctx.beginPath(); ctx.arc(sx * 20, -8, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = c.dark; ctx.beginPath(); ctx.arc(sx * 23, -12, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = c.dark; ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(sx * 14, 10 + i * 4); ctx.lineTo(sx * 24, 16 + i * 4); ctx.stroke(); }
    }
    ctx.fillStyle = '#fff'; for (const ex of [-6, 6]) { ctx.beginPath(); ctx.arc(ex, -8, 3.4, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#20131a'; for (const ex of [-6, 6]) { ctx.beginPath(); ctx.arc(ex, -8, 1.7, 0, Math.PI * 2); ctx.fill(); }
  } else if (unit.cls === 'spitter') {
    ctx.fillStyle = c.dark; ctx.beginPath(); ctx.ellipse(0, 10, 15, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c.color; ctx.beginPath(); ctx.arc(0, -8, 13, 0, Math.PI * 2); ctx.fill(); // swollen sac
    ctx.fillStyle = '#e6d6ff'; ctx.beginPath(); ctx.arc(-4, -13, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2a1450'; ctx.beginPath(); ctx.ellipse(0, -2, 5, 7, 0, 0, Math.PI * 2); ctx.fill(); // mouth
    ctx.fillStyle = '#aef29a'; ctx.beginPath(); ctx.arc(0, 4, 3, 0, Math.PI * 2); ctx.fill(); // brine drip
  } else if (unit.cls === 'brute') {
    body('#7a4a35'); head('#c98a5e');
    ctx.fillStyle = '#4a2c1c'; rr(ctx, -16, -24, 32, 9, 4); ctx.fill(); // wreck-wood helm
    ctx.fillStyle = c.color; rr(ctx, -20, -6, 11, 22, 5); ctx.fill(); rr(ctx, 9, -6, 11, 22, 5); ctx.fill(); // arms
    ctx.strokeStyle = '#5a3d22'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(16, 12); ctx.lineTo(26, -12); ctx.stroke(); // mast club
    ctx.fillStyle = '#8a5a2b'; ctx.beginPath(); ctx.arc(27, -15, 7, 0, Math.PI * 2); ctx.fill();
  } else { // warden
    ctx.fillStyle = '#3d0a1e';
    ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(17, 21); ctx.lineTo(-17, 21); ctx.fill();
    head('#e8d8c8');
    ctx.fillStyle = c.color; // tide crown
    ctx.beginPath(); ctx.moveTo(-11, -18); ctx.lineTo(-7, -30); ctx.lineTo(-2, -20);
    ctx.lineTo(3, -32); ctx.lineTo(8, -20); ctx.lineTo(12, -29); ctx.lineTo(11, -16); ctx.fill();
    ctx.strokeStyle = '#cfd8dc'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(15, 16); ctx.lineTo(20, -20); ctx.stroke(); // trident shaft
    ctx.lineWidth = 3;
    for (const ox of [-5, 0, 5]) { ctx.beginPath(); ctx.moveTo(20 + ox, -20); ctx.lineTo(20 + ox, -30); ctx.stroke(); }
  }
  ctx.restore();
}

function drawUnits(ctx, s, now) {
  const active = activeUnit(s);
  const sorted = [...s.units].sort((a, b) => a.y - b.y);
  for (const u of sorted) {
    if (u.hp <= 0) { // fallen marker
      const [px, py] = tileXY(u.x, u.y);
      text(ctx, '✕', px + 32, py + 34, 22, 'rgba(255,255,255,0.4)', 'center');
      continue;
    }
    const [px, py] = tileXY(u.x, u.y);
    const cx = px + 32, cy = py + 34 + Math.sin(now / 600 + u.id * 1.7) * 1.5;
    if (active && u.id === active.id && !s.result) { // active ring
      ctx.strokeStyle = u.side === 'player' ? '#ffd166' : '#ff4757'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(cx, py + 54, 24 + Math.sin(now / 200) * 2, 9, 0, 0, Math.PI * 2); ctx.stroke();
      text(ctx, '▼', cx, py + 2, 16, u.side === 'player' ? '#ffd166' : '#ff8fa3', 'center');
    }
    // team base disc
    ctx.fillStyle = u.side === 'player' ? 'rgba(255,209,102,0.9)' : 'rgba(255,71,87,0.9)';
    ctx.beginPath(); ctx.ellipse(cx, py + 54, 19, 7, 0, 0, Math.PI * 2); ctx.fill();
    if (now - u.flash < 220) { ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(px + 4, py + 4, 56, 56); }
    drawUnitFigure(ctx, u, cx, cy, 0.92);
    // HP bar + number
    const w = 48, frac = u.hp / u.maxHp;
    ctx.fillStyle = 'rgba(0,0,0,0.65)'; rr(ctx, cx - w / 2 - 1, py + 57, w + 2, 9, 3); ctx.fill();
    ctx.fillStyle = frac > 0.5 ? '#57cc5e' : frac > 0.25 ? '#ffb703' : '#ff4757';
    if (frac > 0) { rr(ctx, cx - w / 2, py + 58, w * frac, 7, 3); ctx.fill(); }
    text(ctx, `${u.hp}`, cx, py + 62, 10, '#ffffff', 'center');
  }
}

function drawEffects(ctx, s, now) {
  s.shots = s.shots.filter((sh) => now - sh.born < 380);
  for (const sh of s.shots) {
    const [x1, y1] = tileXY(sh.x1, sh.y1), [x2, y2] = tileXY(sh.x2, sh.y2);
    ctx.strokeStyle = sh.side === 'player' ? '#ffe9a8' : '#ff8fa3'; ctx.lineWidth = 4;
    ctx.setLineDash([8, 6]); ctx.beginPath();
    ctx.moveTo(x1 + 32, y1 + 28); ctx.lineTo(x2 + 32, y2 + 28); ctx.stroke(); ctx.setLineDash([]);
  }
  s.floaters = s.floaters.filter((f) => now - f.born < 1300);
  for (const f of s.floaters) {
    const [px, py] = tileXY(f.x, f.y);
    const age = (now - f.born) / 1300;
    ctx.globalAlpha = 1 - age * age;
    text(ctx, f.text, px + 32, py + 16 - age * 26, 21, f.color, 'center', 900);
    ctx.globalAlpha = 1;
  }
}

function drawTopBar(ctx, s) {
  ctx.fillStyle = '#10222e'; ctx.fillRect(0, 0, VIEW.w, 62);
  text(ctx, '🌊 TIDEBANNER TACTICS', 24, 32, 27, '#ffe9a8', 'left', 900);
  text(ctx, s.mission.name, 430, 22, 19, '#dff4ff');
  const nt = nextTide(s);
  text(ctx, `Round ${s.round} · par ${s.mission.par}`, 430, 46, 16, '#9fc6d8');
  // tide clock pips
  const label = s.tide === 0 ? 'TIDE: low — marsh floods round 3'
    : s.tide === 1 ? 'TIDE: marsh flooded — meadow floods round 6' : 'TIDE: HIGH — only high ground is dry!';
  text(ctx, label, 1256, 22, 18, s.tide ? '#6fd3e7' : '#9fc6d8', 'right', 900);
  for (let i = 0; i < 8; i++) {
    const x = 1256 - (8 - i) * 30;
    ctx.fillStyle = i + 1 <= s.round ? '#2e9cca' : (i + 1 === 3 || i + 1 === 6) ? '#ff8fa3' : '#274b5e';
    rr(ctx, x, 38, 24, 14, 4); ctx.fill();
    text(ctx, `${i + 1}`, x + 12, 46, 11, '#eaf7ff', 'center');
  }
  if (nt) text(ctx, `next flood: round ${nt.round}`, 1000, 46, 14, '#ff8fa3', 'right');
}

// Turn-order strip: who acts next, in initiative order, with HP.
function drawTurnOrder(ctx, s) {
  ctx.fillStyle = '#0b1a24'; ctx.fillRect(0, 62, VIEW.w, 54);
  text(ctx, 'TURN', 42, 80, 13, '#9fc6d8', 'center', 900);
  text(ctx, 'ORDER', 42, 98, 13, '#9fc6d8', 'center', 900);
  const order = [];
  const active = activeUnit(s);
  if (active && active.hp > 0) order.push(active);
  for (const id of s.queue) { const u = s.units.find((v) => v.id === id); if (u && u.hp > 0) order.push(u); }
  const done = living(s).filter((u) => !order.includes(u));
  const all = [...order, ...done];
  all.slice(0, 11).forEach((u, i) => {
    const x = 84 + i * 108, isActive = active && u.id === active.id && !s.result;
    const isDone = done.includes(u);
    ctx.fillStyle = isActive ? '#5a4510' : u.side === 'player' ? '#17384a' : '#40202c';
    rr(ctx, x, 68, 100, 42, 8); ctx.fill();
    ctx.strokeStyle = isActive ? '#ffd166' : u.side === 'player' ? '#2e9cca' : '#c94f6d';
    ctx.lineWidth = isActive ? 3 : 1.5; rr(ctx, x, 68, 100, 42, 8); ctx.stroke();
    ctx.globalAlpha = isDone ? 0.45 : 1;
    drawUnitFigure(ctx, u, x + 20, 90, 0.52);
    text(ctx, u.name, x + 40, 80, 14, '#ffffff');
    text(ctx, `♥${u.hp}/${u.maxHp}`, x + 40, 98, 13, u.hp / u.maxHp > 0.35 ? '#aef29a' : '#ff8fa3');
    if (isActive) text(ctx, '▶', x + 94, 98, 13, '#ffd166', 'right', 900);
    else if (isDone) text(ctx, 'done', x + 94, 80, 11, '#9fc6d8', 'right');
    ctx.globalAlpha = 1;
  });
}

function unitCard(ctx, s, unit, x, y, title) {
  const c = CLASSES[unit.cls];
  ctx.fillStyle = unit.side === 'player' ? '#17384a' : '#40202c';
  rr(ctx, x, y, PANEL.w - 48, 104, 12); ctx.fill();
  ctx.strokeStyle = c.color; ctx.lineWidth = 2; rr(ctx, x, y, PANEL.w - 48, 104, 12); ctx.stroke();
  drawUnitFigure(ctx, unit, x + 46, y + 56, 1.05);
  text(ctx, title, x + 88, y + 18, 13, '#9fc6d8');
  text(ctx, `${unit.name} · ${c.label}`, x + 88, y + 40, 21, '#ffffff', 'left', 900);
  const [rMin, rMax] = effectiveRange(s, unit);
  text(ctx, `♥ ${unit.hp}/${unit.maxHp}  👢${c.move}  🎯${rMin}–${rMax}  ⚔${c.atk}  🛡${c.def}  ⚡${c.spd}`,
    x + 88, y + 64, 16, '#dff4ff');
  text(ctx, `✦ ${c.ability}`, x + 88, y + 87, 13.5, c.color);
  const w = 150, frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; rr(ctx, x + PANEL.w - 48 - w - 14, y + 12, w, 12, 5); ctx.fill();
  ctx.fillStyle = frac > 0.5 ? '#57cc5e' : frac > 0.25 ? '#ffb703' : '#ff4757';
  if (frac > 0) { rr(ctx, x + PANEL.w - 48 - w - 14, y + 12, w * frac, 12, 5); ctx.fill(); }
}

function drawPanel(ctx, s, ui) {
  ctx.fillStyle = '#0e2432'; rr(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 14); ctx.fill();
  ctx.strokeStyle = '#2e9cca'; ctx.lineWidth = 2; rr(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 14); ctx.stroke();
  const x = PANEL.x + 24;
  text(ctx, `🎯 ${s.mission.objective}`, x, PANEL.y + 24, 15.5, '#ffe9a8');
  text(ctx, `Enemies left: ${living(s, 'enemy').length}   Your banner: ${living(s, 'player').length}/4 alive`, x, PANEL.y + 48, 15, '#9fc6d8');
  const active = activeUnit(s);
  const hovered = s.hover ? unitAt(s, s.hover.x, s.hover.y) : null;
  if (active && active.hp > 0) {
    const phaseText = s.result ? 'battle over'
      : active.side === 'enemy' ? `ENEMY TURN — ${enemyIntent(s, active)}`
      : s.phase === 'move' ? 'YOUR TURN — click a blue tile to move (or stay)'
      : 'YOUR TURN — click a bracketed target, or WAIT';
    text(ctx, phaseText, x, PANEL.y + 76, 16.5, active.side === 'player' ? '#ffd166' : '#ff8fa3', 'left', 900);
    unitCard(ctx, s, active, x, PANEL.y + 92, active.side === 'player' ? 'ACTIVE UNIT' : 'ENEMY ACTING');
  }
  let y = PANEL.y + 212;
  if (s.forecast && active) {
    const f = s.forecast;
    const defender = s.units.find((u) => u.id === f.defenderId);
    ctx.fillStyle = '#3d1420'; rr(ctx, x, y, PANEL.w - 48, 128, 12); ctx.fill();
    ctx.strokeStyle = '#ff4757'; ctx.lineWidth = 2.5; rr(ctx, x, y, PANEL.w - 48, 128, 12); ctx.stroke();
    if (f.heal) {
      text(ctx, `✚ MEND — ${active.name} → ${defender.name}`, x + 16, y + 22, 18, '#ffffff', 'left', 900);
      text(ctx, `Heal ${Math.min(10, defender.maxHp - defender.hp)} HP (to ${Math.min(defender.maxHp, defender.hp + 10)}/${defender.maxHp})`, x + 16, y + 54, 19, '#aef29a', 'left', 900);
      text(ctx, 'Press ✚ MEND to confirm — this ends the turn.', x + 16, y + 88, 16, '#dff4ff');
    } else {
      text(ctx, `⚔ FORECAST — ${active.name} → ${defender.name}`, x + 16, y + 22, 18, '#ffffff', 'left', 900);
      text(ctx, `Damage ${f.dmg}${f.kills ? '  💀 KILLS!' : `  (leaves ${defender.hp - f.dmg} HP)`}`, x + 16, y + 50, 19, '#ffd166', 'left', 900);
      text(ctx, `Hit ${f.hit}% · Crit ${f.crit}% (×1.5)`, x + 16, y + 76, 16, '#dff4ff');
      text(ctx, f.counterDmg ? `Counter: ${f.counterDmg} dmg at ${f.counterHit}%` : 'No counterattack', x + 16, y + 100, 16, f.counterDmg ? '#ff8fa3' : '#aef29a');
    }
    if (f.reasons.length) text(ctx, f.reasons.join(' · '), x + 16, y + 120, 13, '#9fc6d8');
    y += 142;
  } else if (hovered && hovered.id !== active?.id) {
    unitCard(ctx, s, hovered, x, y, hovered.side === 'enemy' ? 'ENEMY — click in range to forecast' : 'ALLY');
    y += 118;
  } else {
    ctx.fillStyle = '#122e40'; rr(ctx, x, y, PANEL.w - 48, 104, 12); ctx.fill();
    text(ctx, 'HOW A TURN WORKS', x + 16, y + 20, 15, '#ffe9a8', 'left', 900);
    const lines = [
      '🟦 blue = move range   🟥 red outline = attack range',
      '▲ high ground: +1 range, +1 dmg, +10 hit, stays dry',
      '🌲 pinewood: −20 to be hit, −1 damage taken',
      '🌊 flooded: −3 HP a round, slow to cross, no counter',
      'Fastest units act first — watch the TURN ORDER strip',
    ];
    lines.forEach((l, i) => text(ctx, l, x + 16, y + 42 + i * 15, 13.5, '#cfe8f5'));
    y += 118;
  }
  // battle log
  text(ctx, 'BATTLE LOG', x, y + 6, 13, '#9fc6d8', 'left', 900);
  s.log.slice(0, 4).forEach((l, i) => {
    const clipped = l.length > 58 ? l.slice(0, 57) + '…' : l;
    text(ctx, clipped, x, y + 28 + i * 19, 13.5, i === 0 ? '#ffffff' : '#9fc6d8');
  });
  // buttons
  for (const b of BUTTONS) {
    const enabled = ui.buttonEnabled(b.id);
    ctx.fillStyle = !enabled ? '#1a2f3d' : b.id === 'confirm' ? '#b3232f' : '#1d5f7a';
    rr(ctx, b.x, b.y, b.w, b.h, 10); ctx.fill();
    ctx.strokeStyle = enabled ? '#dff4ff' : '#33566b'; ctx.lineWidth = 2; rr(ctx, b.x, b.y, b.w, b.h, 10); ctx.stroke();
    text(ctx, b.id === 'confirm' && s.forecast?.heal ? '✚ MEND' : b.label, b.x + b.w / 2, b.y + b.h / 2 + 1,
      19, enabled ? '#ffffff' : '#5f8296', 'center', 900);
  }
}

function drawBanner(ctx, s, now) {
  if (s.banner && now < s.banner.until) {
    ctx.fillStyle = 'rgba(10,50,80,0.92)'; rr(ctx, 164, 330, 656, 64, 14); ctx.fill();
    ctx.strokeStyle = '#6fd3e7'; ctx.lineWidth = 3; rr(ctx, 164, 330, 656, 64, 14); ctx.stroke();
    text(ctx, s.banner.text, 492, 363, 23, '#dff4ff', 'center', 900);
  }
}

function drawOverlay(ctx, s, ui) {
  if (ui.screen === 'title') {
    ctx.fillStyle = 'rgba(6,18,28,0.78)'; ctx.fillRect(0, 116, 792, 604);
    text(ctx, '🌊 TIDEBANNER', 408, 232, 58, '#ffe9a8', 'center', 900);
    text(ctx, 'T A C T I C S', 408, 282, 34, '#6fd3e7', 'center', 900);
    const lines = [
      'Four heroes. One banner. A tide that will not wait.',
      'Every few rounds the sea takes another band of low ground —',
      'finish the fight on the high stones, or drown trying.',
      '',
      'Click blue tiles to move, bracketed foes to forecast,',
      'then ATTACK. Fastest units act first. 3 missions.',
    ];
    lines.forEach((l, i) => text(ctx, l, 408, 338 + i * 27, 19, '#dff4ff', 'center'));
    ctx.fillStyle = '#b3232f'; rr(ctx, 268, 540, 280, 62, 12); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; rr(ctx, 268, 540, 280, 62, 12); ctx.stroke();
    text(ctx, '▶  START MISSION 1', 408, 572, 24, '#ffffff', 'center', 900);
    text(ctx, 'Mouse + keyboard: arrows move cursor · Enter select · Space wait · R restart · M mute', 408, 640, 15, '#9fc6d8', 'center');
  } else if (s.result) {
    ctx.fillStyle = s.result.win ? 'rgba(8,40,24,0.85)' : 'rgba(40,8,16,0.88)';
    ctx.fillRect(0, 116, 792, 604);
    text(ctx, s.result.win ? '🏆 VICTORY!' : '💀 DEFEAT', 408, 300, 60, s.result.win ? '#ffe9a8' : '#ff8fa3', 'center', 900);
    if (s.result.win) {
      text(ctx, '★'.repeat(s.result.stars) + '☆'.repeat(3 - s.result.stars), 408, 362, 44, '#ffd166', 'center');
      text(ctx, `${s.mission.name} cleared in ${s.result.rounds} rounds (par ${s.mission.par}) · ${living(s, 'player').length}/4 heroes standing`,
        408, 412, 19, '#dff4ff', 'center');
    } else {
      text(ctx, 'The banner sinks beneath the tide… this time.', 408, 362, 20, '#dff4ff', 'center');
    }
    const last = s.missionIndex >= 2;
    const label = s.result.win ? (last ? '⟳ PLAY AGAIN (mission 1)' : `▶ NEXT: MISSION ${s.missionIndex + 2}`) : '⟳ RETRY MISSION';
    ctx.fillStyle = '#b3232f'; rr(ctx, 228, 470, 360, 62, 12); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; rr(ctx, 228, 470, 360, 62, 12); ctx.stroke();
    text(ctx, label, 408, 502, 23, '#ffffff', 'center', 900);
    text(ctx, 'Press Enter or click', 408, 566, 16, '#9fc6d8', 'center');
  }
}

export function render(ctx, s, ui) {
  const now = performance.now();
  ctx.fillStyle = '#08161f'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  drawTopBar(ctx, s);
  drawTurnOrder(ctx, s);
  drawTerrain(ctx, s, now);
  drawOverlays(ctx, s, now);
  drawUnits(ctx, s, now);
  drawEffects(ctx, s, now);
  drawPanel(ctx, s, ui);
  drawBanner(ctx, s, now);
  drawOverlay(ctx, s, ui);
  // terrain tooltip for hovered empty tile
  if (s.hover && !unitAt(s, s.hover.x, s.hover.y) && ui.screen === 'play' && !s.result) {
    const t = terrainAt(s, s.hover.x, s.hover.y);
    const flooded = isFlooded(s, s.hover.x, s.hover.y);
    const [px, py] = tileXY(s.hover.x, s.hover.y);
    const label = `${t.name}${flooded ? ' · FLOODED 🌊' : ''}${t.cover ? ` · cover −${t.cover}` : ''}`;
    ctx.font = '700 14px system-ui, sans-serif';
    const w = ctx.measureText(label).width + 20;
    ctx.fillStyle = 'rgba(6,18,28,0.92)'; rr(ctx, Math.min(px, 792 - w), Math.max(120, py - 34), w, 28, 7); ctx.fill();
    text(ctx, label, Math.min(px, 792 - w) + 10, Math.max(120, py - 34) + 15, 14, '#dff4ff');
  }
}
export { TERRAIN };
