// เสียงทั้งหมดสังเคราะห์สด ไม่มีไฟล์เสียงจากที่อื่น
import { save } from './store.js';
let ctx;
export function unlockAudio() {
  ctx ||= new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
}
function tone(freq, dur, { type = 'sine', to = freq, vol = 0.12, at = 0 } = {}) {
  if (!ctx || !save.settings.sound) return;
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t); o.stop(t + dur);
}
export const sfx = {
  pick: () => tone(520, 0.09, { to: 700, vol: 0.06 }),
  cast: () => { tone(300, 0.35, { to: 900, type: 'triangle' }); tone(600, 0.3, { to: 1500, vol: 0.05, at: 0.05 }); },
  hit: () => tone(180, 0.18, { to: 60, type: 'square', vol: 0.07 }),
  crit: () => { tone(180, 0.2, { to: 50, type: 'square', vol: 0.09 }); tone(880, 0.25, { to: 1320, vol: 0.08, at: 0.04 }); },
  miss: () => tone(220, 0.3, { to: 90, type: 'sawtooth', vol: 0.05 }),
  hurt: () => tone(140, 0.2, { to: 70, type: 'sawtooth', vol: 0.07 }),
  gain: () => tone(740, 0.15, { to: 990, vol: 0.06 }),
  found: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35, { type: 'triangle', at: i * 0.1, vol: 0.09 })),
};
