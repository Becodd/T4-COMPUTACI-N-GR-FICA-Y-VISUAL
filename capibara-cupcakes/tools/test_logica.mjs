// Pruebas automaticas de la logica (sin navegador). Uso: node tools/test_logica.mjs
import { CFG } from '../js/config.js';
import { mulberry32 } from '../js/rng.js';
import { generateForest, placeCupcakes, reachableMap, START } from '../js/forestData.js';
import { createMonster, setProgress, sense, stepMonster } from '../js/monsterLogic.js';
import { createRound, collect, caught, nearest } from '../js/rules.js';
import { resolveCircles, clampToWorld } from '../js/collision.js';

let fallos = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'FALLA') + ' ' + m); if (!c) fallos++; };

// --- P-01: cupcakes aleatorios validos y alcanzables (200 bosques) ---
let malos = 0, difieren = new Set(), minStart = 1e9, minBetween = 1e9, noAlc = 0, conteo = 0;
for (let seed = 1; seed <= 200; seed++) {
  const rng = mulberry32(seed), forest = generateForest(rng), cup = placeCupcakes(forest, rng), reach = reachableMap(forest);
  if (cup.length !== CFG.cupcakes) { malos++; continue; }
  conteo += cup.length; difieren.add(cup.map((c) => c.x.toFixed(1)).join());
  for (let i = 0; i < cup.length; i++) {
    minStart = Math.min(minStart, Math.hypot(cup[i].x, cup[i].z));
    if (forest.circles.some((c) => Math.hypot(c.x - cup[i].x, c.z - cup[i].z) < c.r + CFG.cupcakePlacement.clearance)) malos++;
    if (!reach.isReachable(cup[i].x, cup[i].z)) noAlc++;
    for (let j = i + 1; j < cup.length; j++) minBetween = Math.min(minBetween, Math.hypot(cup[i].x - cup[j].x, cup[i].z - cup[j].z));
  }
}
ok(malos === 0, `200 bosques: siempre ${CFG.cupcakes} cupcakes, ninguno dentro de un arbol/roca`);
ok(difieren.size === 200, `las posiciones cambian en cada partida (${difieren.size} disposiciones distintas de 200)`);
ok(minStart >= CFG.cupcakePlacement.minFromStart && minBetween >= CFG.cupcakePlacement.minBetween, `distancia minima al inicio ${minStart.toFixed(1)} m y entre cupcakes ${minBetween.toFixed(1)} m`);
ok(noAlc === 0, `los ${conteo} cupcakes probados son alcanzables caminando desde el inicio (BFS)`);

// --- P-02: precision del monstruo ---
const rng = mulberry32(99); const err = [];
for (let k = 0; k <= 7; k++) { const m = createMonster(40, 0); setProgress(m, k); let s = 0; for (let i = 0; i < 4000; i++) s += sense(m, 0, 0, rng); err.push(s / 4000); }
console.log('INFO error medio de la estimacion (m) por cupcakes 0..7:', err.map((e) => e.toFixed(1)).join(' | '));
ok(err.every((e, i) => i === 0 || e < err[i - 1]), 'el error de busqueda disminuye al aumentar los cupcakes');
ok(err[7] === 0, 'con 7 cupcakes la estimacion es exacta');
// tiempo para atrapar a un capibara QUIETO segun la precision
const tiempos = [];
for (let k = 0; k <= 6; k++) {
  let tot = 0; const N = 40;
  for (let n = 0; n < N; n++) { const r = mulberry32(1000 + n), m = createMonster(CFG.monster.spawnDistance, 0); setProgress(m, k); let t = 0; while (t < 300 && stepMonster(m, 0, 0, 0.05, r) !== 'atrapado') t += 0.05; tot += t; }
  tiempos.push(tot / N);
}
console.log('INFO tiempo medio para atrapar a un jugador quieto (s) con 0..6 cupcakes:', tiempos.map((t) => t.toFixed(0)).join(' | '));
ok(tiempos.every((t, i) => i === 0 || t < tiempos[i - 1]), 'el monstruo atrapa mas rapido cuanto mas cupcakes se encontraron');
ok(CFG.monster.baseSpeed + CFG.monster.speedPerCupcake * 6 < CFG.player.speed, 'el monstruo siempre es mas lento que el capibara caminando (se puede escapar)');
const mm = createMonster(0, 0); setProgress(mm, 3);
ok(stepMonster(mm, 0.5, 0, 0.016, rng) === 'atrapado', 'contacto a menos de la distancia de captura => atrapado');

// --- P-03: reglas ---
const rd = createRound(); for (let i = 0; i < 6; i++) collect(rd);
ok(rd.status === 'jugando' && rd.collected === 6, '6 de 7 cupcakes: la partida sigue');
collect(rd); ok(rd.status === 'victoria', 'el 7.o cupcake produce la victoria');
caught(rd); ok(rd.status === 'victoria', 'tras ganar, ser atrapado ya no cambia el resultado');
const r2 = createRound(); caught(r2); collect(r2); ok(r2.status === 'derrota' && r2.collected === 0, 'tras la derrota no se pueden recoger mas cupcakes');
const n = nearest([{ x: 10, z: 0 }, { x: 3, z: 4, taken: false }, { x: 1, z: 0, taken: true }], 0, 0);
ok(n && n.dist === 5 && !n.cupcake.taken, 'cupcake mas cercano ignora los ya recogidos');

// --- P-04: colisiones y limites ---
const p = { x: 0.2, z: 0 }; resolveCircles(p, 0.6, [{ x: 0, z: 0, r: 1 }]); ok(Math.hypot(p.x, p.z) >= 1.6 - 1e-6, 'el jugador no atraviesa un arbol');
const q = { x: 100, z: 0 }; clampToWorld(q, 0.6, CFG.world.radius); ok(Math.hypot(q.x, q.z) <= CFG.world.radius - 0.6 + 1e-6, 'el jugador no sale del bosque');
// --- P-05: limites del mapa: muro de arboles que bloquea el paso + montanas de fondo ---
let fugas = 0, sinInterior = 0, sinMontanas = 0, anillo = 0;
for (let seed = 1; seed <= 8; seed++) {
  const rg = mulberry32(seed), f = generateForest(rg);
  const reach = reachableMap(f, 0.6, CFG.world.radius + 12);        // limite artificial MAS LEJOS: el muro debe bloquear por si solo
  for (const rad of [CFG.world.radius + 3, CFG.world.radius + 6, CFG.world.radius + 10]) for (let g = 0; g < 360; g += 2) if (reach.isReachable(Math.cos((g * Math.PI) / 180) * rad, Math.sin((g * Math.PI) / 180) * rad)) fugas++;
  if (f.trees.filter((t) => !t.ring).length !== CFG.trees.interior) sinInterior++;
  if (f.mountains.length !== CFG.boundary.mountains) sinMontanas++;
  anillo = f.trees.filter((t) => t.ring).length;
}
ok(fugas === 0, 'el muro de arboles del borde bloquea el paso por si solo (0 puntos alcanzables fuera del bosque en 8 bosques)');
ok(sinInterior === 0 && sinMontanas === 0, `${CFG.trees.interior} arboles interiores y ${CFG.boundary.mountains} montanas generados en cada bosque; ${anillo} arboles de borde y fondo`);

console.log(fallos ? `\n${fallos} PRUEBA(S) FALLARON` : '\nTODAS LAS PRUEBAS PASARON'); process.exit(fallos ? 1 : 0);
