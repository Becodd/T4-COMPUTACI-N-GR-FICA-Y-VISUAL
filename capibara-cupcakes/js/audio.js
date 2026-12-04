// Sonidos sintetizados con WebAudio (sin archivos externos)
let ctx = null;
const ensure = () => { if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { /* sin audio */ } } if (ctx && ctx.state === 'suspended') ctx.resume(); return ctx; };
function tone(freq, dur, vol, type = 'sine', slide = 0, delay = 0) {
  const c = ensure(); if (!c) return; const t0 = c.currentTime + delay, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.linearRampToValueAtTime(freq + slide, t0 + dur); g.gain.setValueAtTime(vol, t0); g.gain.linearRampToValueAtTime(0, t0 + dur); o.connect(g); g.connect(c.destination); o.start(t0); o.stop(t0 + dur);
}
// ---- sonido de la escena de terror (todo sintetizado y programado en el tiempo con el reloj de WebAudio) ----
function curve(k) { const n = 256, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i * 2) / n - 1; c[i] = ((3 + k) * x * 20 * (Math.PI / 180)) / (Math.PI + k * Math.abs(x)); } return c; }
function osc(c, type, f0, f1, t0, dur, vol, { lp = 0, dist = 0, vib = 0, vibDepth = 0, fadeIn = 0.02 } = {}) {
  const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t0 + dur);
  let node = o;
  if (vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = vib; lg.gain.value = vibDepth; l.connect(lg); lg.connect(o.frequency); l.start(t0); l.stop(t0 + dur); }
  if (dist) { const w = c.createWaveShaper(); w.curve = curve(dist); node.connect(w); node = w; }
  if (lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; node.connect(f); node = f; }
  g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(vol, t0 + fadeIn); g.gain.linearRampToValueAtTime(0.0001, t0 + dur);
  node.connect(g); g.connect(c.destination); o.start(t0); o.stop(t0 + dur + 0.05);
}
function burst(c, t0, dur, vol, type, freq, q = 1) {
  const n = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 1.5);
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = vol;
  s.buffer = buf; s.connect(f); f.connect(g); g.connect(c.destination); s.start(t0);
}

export const audio = {
  init: ensure,
  pickup: (n) => [0, 4, 7].forEach((s, i) => tone(523 * Math.pow(2, (s + n) / 12), 0.16, 0.22, 'triangle', 0, i * 0.07)),
  growl: () => { tone(90, 0.5, 0.35, 'sawtooth', -35); tone(130, 0.5, 0.2, 'square', -50); },
  step: () => tone(120 + Math.random() * 40, 0.05, 0.05, 'triangle'),
  win: () => [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.28, 0.28, 'triangle', 0, i * 0.13)),
  heartbeat: () => { const c = ensure(); if (!c) return; const t = c.currentTime; osc(c, 'sine', 70, 40, t, 0.12, 0.5); osc(c, 'sine', 62, 36, t + 0.2, 0.14, 0.4); },
  // Escena de terror (dura ~3,3 s): zumbido grave, gruñido, rugido al abalanzarse, chillido de Capi, crujidos y golpe final.
  kill: () => {
    const c = ensure(); if (!c) return; const t = c.currentTime;
    osc(c, 'sawtooth', 52, 34, t, 2.7, 0.55, { lp: 170, fadeIn: 0.9 });                                  // zumbido grave que crece
    osc(c, 'sawtooth', 78, 52, t + 0.15, 1.0, 0.3, { lp: 420, vib: 17, vibDepth: 14, dist: 40 });         // gruñido tembloroso
    burst(c, t + 0.85, 0.35, 0.5, 'bandpass', 900, 0.8);                                                  // silbido al abalanzarse
    osc(c, 'triangle', 1500, 900, t + 1.3, 0.6, 0.35, { vib: 15, vibDepth: 130 });                        // chillido de Capi
    osc(c, 'sawtooth', 120, 42, t + 1.35, 1.1, 0.55, { dist: 90, lp: 1400, fadeIn: 0.05 });               // rugido
    burst(c, t + 1.4, 0.9, 0.35, 'lowpass', 600);
    [2.3, 2.4, 2.52].forEach((d, i) => burst(c, t + d, 0.1, 0.9 - i * 0.1, 'bandpass', 1800 - i * 400, 0.7));   // crujidos
    osc(c, 'sine', 64, 26, t + 2.55, 0.5, 0.9, { fadeIn: 0.01 });                                        // golpe grave final
  },
  lose: () => { tone(300, 0.8, 0.4, 'sawtooth', -230); tone(150, 0.9, 0.3, 'square', -100, 0.1); },
};
