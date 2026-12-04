// Reglas del juego (logica pura): progreso de cupcakes, victoria y derrota.
import { CFG } from './config.js';

export function createRound() { return { collected: 0, total: CFG.cupcakes, status: 'jugando' }; }
export function collect(round) { if (round.status !== 'jugando') return round; round.collected += 1; if (round.collected >= round.total) round.status = 'victoria'; return round; }
export function caught(round) { if (round.status === 'jugando') round.status = 'derrota'; return round; }
// cupcake pendiente mas cercano
export function nearest(cupcakes, px, pz) {
  let best = null, bd = Infinity;
  for (const c of cupcakes) { if (c.taken) continue; const d = Math.hypot(c.x - px, c.z - pz); if (d < bd) { bd = d; best = c; } }
  return best ? { cupcake: best, dist: bd } : null;
}
