// Tiny synthesized sound effects (WebAudio, no assets, no network).
let ctx = null;
export let muted = false;
export function toggleMute() { muted = !muted; return muted; }
function tone(freq, dur, type = 'sine', gain = 0.08, slide = 0) {
  if (muted) return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), ctx.currentTime + dur);
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + dur);
  } catch { /* audio is decoration */ }
}
export const sfx = {
  select: () => tone(660, 0.07, 'triangle'),
  move: () => tone(330, 0.12, 'sine', 0.05, 120),
  hit: () => tone(160, 0.18, 'square', 0.07, -80),
  miss: () => tone(520, 0.14, 'sine', 0.05, -260),
  heal: () => { tone(523, 0.16, 'triangle'); setTimeout(() => tone(784, 0.2, 'triangle'), 90); },
  tide: () => tone(110, 0.7, 'sine', 0.1, 60),
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle'), i * 130)),
  lose: () => [392, 330, 262].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle'), i * 170)),
};
