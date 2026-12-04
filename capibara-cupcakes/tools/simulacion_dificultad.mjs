// Simulacion de dificultad: un "jugador robot" simple (conoce los cupcakes, esquiva arboles y corre si el monstruo se acerca)
// juega N partidas sin navegador. Sirve para comprobar que el juego no es imposible ni trivial.
// Uso: node tools/simulacion_dificultad.mjs [partidas]
import { CFG } from '../js/config.js';
import { mulberry32 } from '../js/rng.js';
import { generateForest, placeCupcakes, START } from '../js/forestData.js';
import { createMonster, setProgress, stepMonster } from '../js/monsterLogic.js';
import { createRound, collect, caught, nearest } from '../js/rules.js';
import { resolveCircles, clampToWorld } from '../js/collision.js';

const N = Number(process.argv[2] || 100), dt = 0.05; let wins = 0, tiempos = [], capturasEn = Array(8).fill(0);
for (let g = 0; g < N; g++) {
  const rng = mulberry32(5000 + g), forest = generateForest(rng), cups = placeCupcakes(forest, rng).map((c) => ({ ...c, taken: false }));
  const p = { x: START.x, z: START.z }, ang0 = rng() * 6.28, m = createMonster(Math.cos(ang0) * CFG.monster.spawnDistance, Math.sin(ang0) * CFG.monster.spawnDistance);
  const round = createRound(); let t = 0, stamina = CFG.player.stamina, side = 0, sideT = 0, last = { x: p.x, z: p.z }, chk = 0;
  while (round.status === 'jugando' && t < 600) {
    const n = nearest(cups, p.x, p.z); let dx = n.cupcake.x - p.x, dz = n.cupcake.z - p.z; const d = Math.hypot(dx, dz); dx /= d; dz /= d;
    if (sideT > 0) { sideT -= dt; const ox = dx; dx = -dz * side; dz = ox * side; }
    const dm = Math.hypot(m.x - p.x, m.z - p.z), run = dm < 7 && stamina > CFG.player.minToSprint, v = run ? CFG.player.sprint : CFG.player.speed;
    stamina = run ? Math.max(0, stamina - CFG.player.drain * dt) : Math.min(CFG.player.stamina, stamina + CFG.player.regen * dt);
    p.x += dx * v * dt; p.z += dz * v * dt; resolveCircles(p, CFG.player.radius, forest.circles); clampToWorld(p, CFG.player.radius, CFG.world.radius);
    chk += dt; if (chk > 0.6) { if (Math.hypot(p.x - last.x, p.z - last.z) < v * 0.6 * 0.35) { side = rng() < 0.5 ? 1 : -1; sideT = 1.0; } last = { x: p.x, z: p.z }; chk = 0; }
    if (Math.hypot(p.x - n.cupcake.x, p.z - n.cupcake.z) <= CFG.pickupRadius) { n.cupcake.taken = true; collect(round); setProgress(m, round.collected); }
    if (stepMonster(m, p.x, p.z, dt, rng) === 'atrapado') caught(round);
    t += dt;
  }
  if (round.status === 'victoria') { wins++; tiempos.push(t); } else capturasEn[round.collected]++;
}
console.log(`Partidas: ${N} | victorias del robot: ${wins} (${((wins / N) * 100).toFixed(0)} %)`);
if (tiempos.length) console.log(`Tiempo medio de una victoria: ${(tiempos.reduce((a, b) => a + b, 0) / tiempos.length).toFixed(0)} s`);
console.log('Derrotas segun cupcakes recogidos al ser atrapado (0..6):', capturasEn.slice(0, 7).join(' | '));
