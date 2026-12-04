// Colision circulo-circulo en el plano XZ (arboles y rocas son circulos) + limite circular del bosque. Logica pura.
export function resolveCircles(pos, r, circles) {
  for (let it = 0; it < 2; it++) {
    for (const c of circles) {
      const dx = pos.x - c.x, dz = pos.z - c.z, min = r + c.r, d2 = dx * dx + dz * dz;
      if (d2 >= min * min) continue;
      const d = Math.sqrt(d2);
      if (d > 1e-6) { pos.x = c.x + (dx / d) * min; pos.z = c.z + (dz / d) * min; }
      else { pos.x = c.x + min; }
    }
  }
  return pos;
}
export function clampToWorld(pos, r, worldRadius) {
  const d = Math.hypot(pos.x, pos.z), max = worldRadius - r;
  if (d > max) { pos.x *= max / d; pos.z *= max / d; }
  return pos;
}
