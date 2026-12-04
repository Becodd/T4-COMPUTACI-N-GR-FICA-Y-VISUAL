// IA del monstruito (logica pura): su PRECISION de busqueda aumenta con cada cupcake que el capibara encuentra.
// Idea: el monstruo no conoce la posicion exacta del capibara; persigue una ESTIMACION = posicion real + error aleatorio.
// La magnitud maxima del error es  maxError * (1 - precision). Con precision 1 la estimacion es exacta.
import { CFG } from './config.js';

export function createMonster(x, z) {
  const M = CFG.monster;
  return { x, z, yaw: 0, found: 0, accuracy: M.accuracy[0], speed: M.baseSpeed, estimate: { x, z }, timer: 0, state: 'busca' };
}
// Se llama al recoger un cupcake: sube la precision y un poco la velocidad.
export function setProgress(m, found) {
  const M = CFG.monster, k = Math.min(found, M.accuracy.length - 1);
  m.found = found; m.accuracy = M.accuracy[k]; m.speed = M.baseSpeed + M.speedPerCupcake * Math.min(found, 6);
}
// Nueva estimacion de donde esta el capibara (con error segun la precision).
export function sense(m, px, pz, rng) {
  const maxErr = CFG.monster.maxError * (1 - m.accuracy), a = rng() * Math.PI * 2, mag = maxErr * Math.sqrt(rng());
  m.estimate = { x: px + Math.cos(a) * mag, z: pz + Math.sin(a) * mag };
  return Math.hypot(m.estimate.x - px, m.estimate.z - pz);
}
// Un paso de simulacion. Devuelve 'busca' | 'caza' | 'atrapado'.
export function stepMonster(m, px, pz, dt, rng) {
  const M = CFG.monster;
  m.timer -= dt;
  let ex = m.estimate.x - m.x, ez = m.estimate.z - m.z, de = Math.hypot(ex, ez);
  if (m.timer <= 0 || de < 1.2) { sense(m, px, pz, rng); m.timer = M.retarget * (0.7 + 0.6 * rng()); ex = m.estimate.x - m.x; ez = m.estimate.z - m.z; de = Math.hypot(ex, ez); }
  if (de > 1e-6) { const step = Math.min(m.speed * dt, de); m.x += (ex / de) * step; m.z += (ez / de) * step; m.yaw = Math.atan2(ex, ez); }
  m.state = m.accuracy >= 0.7 ? 'caza' : 'busca';
  return Math.hypot(px - m.x, pz - m.z) <= M.catchDistance ? 'atrapado' : m.state;
}
