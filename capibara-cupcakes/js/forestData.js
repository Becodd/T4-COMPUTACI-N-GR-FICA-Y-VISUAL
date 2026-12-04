// Generacion PROCEDURAL del bosque y reparto ALEATORIO de los 7 cupcakes (logica pura, sin Three.js).
// Garantias: cupcakes lejos del inicio y entre si, fuera de arboles, y SIEMPRE alcanzables (busqueda de ruta BFS).
import { CFG } from './config.js';

export const START = { x: 0, z: 0 };

export function generateForest(rng) {
  const R = CFG.world.radius, circles = [], trees = [], rocks = [], bushes = [], flowers = [];
  const free = (x, z, r, gap) => circles.every((c) => Math.hypot(c.x - x, c.z - z) >= c.r + r + gap);
  // MURO DE ARBOLES en el borde: dos anillos escalonados, tan juntos que no queda hueco por donde pasar (con colision).
  const ringN = CFG.boundary.ringTrees;
  ringN.forEach((n, k) => {
    const rad = R + 0.9 + k * 2.7;
    for (let i = 0; i < n; i++) {
      const a = ((i + (k ? 0.5 : 0)) / n) * Math.PI * 2, s = 1.7 + rng() * 0.8;
      const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
      trees.push({ x, z, s, kind: rng() < 0.8 ? 'pino' : 'redondo', rot: rng() * 6.28, ring: true }); circles.push({ x, z, r: 0.7 * s });
    }
  });
  for (let i = 0; i < CFG.boundary.scatter; i++) {                                         // arboles de fondo (decorativos, fuera del alcance)
    const a = rng() * Math.PI * 2, rad = R + 6.5 + rng() * 10, s = 2 + rng() * 1.2;
    trees.push({ x: Math.cos(a) * rad, z: Math.sin(a) * rad, s, kind: 'pino', rot: rng() * 6.28, ring: true });
  }
  // arboles del interior
  let interior = 0, tries = 0;
  while (interior < CFG.trees.interior && tries++ < 20000) {
    const a = rng() * Math.PI * 2, rad = Math.sqrt(rng()) * (R - 1.5), x = Math.cos(a) * rad, z = Math.sin(a) * rad, s = 0.9 + rng() * 1.1;
    if (Math.hypot(x, z) < CFG.world.clearing) continue;                                  // claro de inicio
    if (!free(x, z, 0.7 * s, CFG.trees.minGap)) continue;
    trees.push({ x, z, s, kind: rng() < 0.55 ? 'pino' : 'redondo', rot: rng() * 6.28 }); circles.push({ x, z, r: 0.7 * s }); interior++;
  }
  for (let i = 0; i < 4000 && rocks.length < 26; i++) {                                    // rocas con colision (26)
    const a = rng() * Math.PI * 2, rad = Math.sqrt(rng()) * (R - 3), x = Math.cos(a) * rad, z = Math.sin(a) * rad, s = 0.8 + rng() * 0.9;
    if (Math.hypot(x, z) < 6 || !free(x, z, 1.1 * s, 1.0)) continue;
    rocks.push({ x, z, s, rot: rng() * 6.28 }); circles.push({ x, z, r: 1.1 * s });
  }
  for (let i = 0; i < 160; i++) { const a = rng() * 6.28, rad = Math.sqrt(rng()) * (R - 1); bushes.push({ x: Math.cos(a) * rad, z: Math.sin(a) * rad, s: 0.6 + rng() * 0.7 }); }
  for (let i = 0; i < 420; i++) { const a = rng() * 6.28, rad = Math.sqrt(rng()) * (R - 1); flowers.push({ x: Math.cos(a) * rad, z: Math.sin(a) * rad, c: Math.floor(rng() * 4) }); }
  const mountains = [];                                                                     // anillo de montanas lejano (decorativo)
  for (let i = 0; i < CFG.boundary.mountains; i++) {
    const a = ((i + rng() * 0.8) / CFG.boundary.mountains) * Math.PI * 2, rad = R + 24 + rng() * 40;
    mountains.push({ x: Math.cos(a) * rad, z: Math.sin(a) * rad, w: 22 + rng() * 22, h: 28 + rng() * 34, rot: rng() * 6.28, tone: rng() });
  }
  return { trees, rocks, bushes, flowers, circles, mountains };
}

// Reparte N cupcakes al azar cumpliendo las reglas de CFG.cupcakePlacement.
export function placeCupcakes(forest, rng, n = CFG.cupcakes) {
  const P = CFG.cupcakePlacement, R = CFG.world.radius - P.edge, out = []; let tries = 0;
  while (out.length < n && tries++ < 50000) {
    const a = rng() * Math.PI * 2, rad = Math.sqrt(rng()) * R, x = Math.cos(a) * rad, z = Math.sin(a) * rad;
    if (Math.hypot(x - START.x, z - START.z) < P.minFromStart) continue;
    if (out.some((c) => Math.hypot(c.x - x, c.z - z) < P.minBetween)) continue;
    if (forest.circles.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + P.clearance)) continue;
    out.push({ x, z });
  }
  return out;
}

// BFS en rejilla con el radio del capibara: devuelve el conjunto de celdas alcanzables desde el inicio.
export function reachableMap(forest, cell = 0.6, bound = CFG.world.radius) {
  const R = bound, r = CFG.player.radius, n = Math.ceil((2 * R) / cell) + 1, seen = new Uint8Array(n * n);
  const idx = (i, j) => i * n + j, pos = (i) => -R + i * cell;
  const blocked = (x, z) => Math.hypot(x, z) > R - r || forest.circles.some((c) => (c.x - x) ** 2 + (c.z - z) ** 2 < (c.r + r) ** 2);
  const si = Math.round((START.x + R) / cell), sj = Math.round((START.z + R) / cell), q = [[si, sj]]; seen[idx(si, sj)] = 1;
  while (q.length) {
    const [i, j] = q.pop();
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ii = i + a, jj = j + b; if (ii < 0 || jj < 0 || ii >= n || jj >= n || seen[idx(ii, jj)]) continue;
      if (blocked(pos(ii), pos(jj))) continue; seen[idx(ii, jj)] = 1; q.push([ii, jj]);
    }
  }
  return { isReachable: (x, z) => { const i = Math.round((x + R) / cell), j = Math.round((z + R) / cell); return i >= 0 && j >= 0 && i < n && j < n && seen[idx(i, j)] === 1; } };
}
