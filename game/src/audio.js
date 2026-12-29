// Synthesized WebAudio: stone rumble, granite clack, brush sweep, crowd.
// No audio files, no network. Everything is created on first user gesture.
let ctx = null;
let master = null;
let rumble = null;
let brush = null;
let muted = false;
export const isMuted = () => muted;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.55;
  master.connect(ctx.destination);
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.55;
  return muted;
}

function noiseBuffer(seconds) {
  const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

function loopNoise(filterType, freq, gainValue) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(2);
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.value = freq;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  src.connect(filter).connect(gain).connect(master);
  src.start();
  return { src, filter, gain, target: gainValue };
}

/** Stone sliding rumble; level 0..1 follows stone speed. */
export function setRumble(level) {
  if (!ctx) return;
  if (!rumble) rumble = loopNoise('lowpass', 220, 0.16);
  rumble.gain.gain.setTargetAtTime(level * 0.16, ctx.currentTime, 0.08);
  rumble.filter.frequency.setTargetAtTime(140 + level * 320, ctx.currentTime, 0.1);
}

/** Brush sweeping hiss. */
export function setBrush(on) {
  if (!ctx) return;
  if (!brush) brush = loopNoise('bandpass', 2600, 0.05);
  brush.gain.gain.setTargetAtTime(on ? 0.055 : 0, ctx.currentTime, 0.05);
}

/** Granite-on-granite clack. */
export function clack(strength) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(1900 + strength * 900, t);
  osc.frequency.exponentialRampToValueAtTime(700, t + 0.07);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.12 + strength * 0.3, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
  osc.connect(gain).connect(master);
  osc.start(t);
  osc.stop(t + 0.18);
  const thock = ctx.createOscillator();
  thock.type = 'sine';
  thock.frequency.setValueAtTime(210, t);
  thock.frequency.exponentialRampToValueAtTime(90, t + 0.1);
  const g2 = ctx.createGain();
  g2.gain.setValueAtTime(strength * 0.35, t);
  g2.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
  thock.connect(g2).connect(master);
  thock.start(t);
  thock.stop(t + 0.16);
}

/** Short crowd swell for a scoring end. */
export function cheer(big = false) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(2.4);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(700, t);
  filter.frequency.linearRampToValueAtTime(1150, t + 0.5);
  filter.frequency.linearRampToValueAtTime(650, t + 2.2);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(big ? 0.22 : 0.12, t + 0.45);
  gain.gain.linearRampToValueAtTime(0, t + 2.3);
  src.connect(filter).connect(gain).connect(master);
  src.start(t);
}

/** Skip's call whistle / UI blip. */
export function blip(freq = 880) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.value = freq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.08, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
  osc.connect(gain).connect(master);
  osc.start(t);
  osc.stop(t + 0.13);
}
