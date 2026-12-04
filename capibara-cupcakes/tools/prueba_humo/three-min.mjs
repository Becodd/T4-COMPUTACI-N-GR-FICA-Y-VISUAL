// Stub minimo de Three.js con NUMEROS REALES (solo lo que usa cutscene.js), para probar la matematica de la escena de terror.
export class Vector3 { constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; } set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } clone() { return new Vector3(this.x, this.y, this.z); } }
