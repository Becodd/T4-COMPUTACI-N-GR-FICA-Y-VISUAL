// Prueba numerica de la escena de terror (js/cutscene.js) con objetos 3D simulados de numeros reales.
// Uso: node --import ./tools/prueba_humo/register-min.mjs tools/test_cutscene.mjs
import { createCutscene, CUTSCENE_DURATION } from '../js/cutscene.js';
let fallos = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'FALLA') + ' ' + m); if (!c) fallos++; };
const vec = (x = 0, y = 0, z = 0) => ({ x, y, z, set(a, b, c) { this.x = a; this.y = b; this.z = c; return this; }, clone() { return vec(this.x, this.y, this.z); } });
const obj = (scale = 1) => { const o = { position: vec(), rotation: { x: 0, y: 0, z: 0, order: 'YXZ' }, scale: { x: scale, setScalar(v) { this.x = v; } }, visible: true, kids: {}, getObjectByName(n) { return (this.kids[n] ||= obj()); } }; return o; };
const capy = obj(1.3), mon = obj(1.6), camera = { position: vec(10, 6.5, 12.7), lookAt() {} };   // posicion normal de la camara de seguimiento: 7,7 m detras y 6,5 m arriba de Capi (10, 5)
const H = { cine: null, bars: 0, black: 0, flash: 0, flashes: 0 }; let kills = 0;
const hud = { cinematic: (v) => { H.cine = v; }, setBars: (v) => { H.bars = v; }, setBlackout: (v) => { H.black = v; }, setFlash: (v) => { H.flash = v; if (v > 0) H.flashes++; } };
const audio = { kill: () => { kills++; } }, glows = [];
const actors = { capybara: { root: capy }, monster: { root: mon, setGlow: (a) => glows.push(a) } };
const cs = createCutscene({ camera, actors, hud, audio });
const player = { x: 10, z: 5 }, monster = { x: 11.2, z: 5.7 };
cs.start(player, monster);
ok(kills === 1 && H.cine === true, 'al empezar suena la escena (audio.kill) y se activa la cinematica del HUD');
let t = 0, done = false, nan = 0, maxHeldDist = 0, minCam = 1e9, maxCam = 0, hiddenAt = null, steps = 0;
while (!done && steps++ < 1000) {
  done = cs.update(1 / 60); t += 1 / 60;
  for (const o of [capy.position, mon.position, camera.position]) if (![o.x, o.y, o.z].every(Number.isFinite)) nan++;
  const dm = Math.hypot(camera.position.x - mon.position.x, camera.position.z - mon.position.z); minCam = Math.min(minCam, dm); maxCam = Math.max(maxCam, dm);
  if (t > 1.5 && t < 2.5) maxHeldDist = Math.max(maxHeldDist, Math.hypot(capy.position.x - mon.position.x, capy.position.z - mon.position.z));
  if (!capy.visible && hiddenAt === null) hiddenAt = t;
}
ok(nan === 0, 'ninguna posicion es NaN ni infinita durante toda la escena');
ok(Math.abs(t - CUTSCENE_DURATION) < 0.05, `dura ${t.toFixed(2)} s (objetivo ${CUTSCENE_DURATION} s)`);
ok(maxHeldDist < 2.6, `mientras lo sacude, Capi queda a ${maxHeldDist.toFixed(2)} m del monstruo (en sus garras)`);
ok(hiddenAt !== null && hiddenAt > 2.4 && hiddenAt < 2.8, `Capi desaparece en el instante del ataque final (${hiddenAt?.toFixed(2)} s)`);
ok(minCam > 0.8 && maxCam < 10, `la camara se mantiene entre ${minCam.toFixed(1)} m y ${maxCam.toFixed(1)} m del monstruo (nunca dentro de el)`);
ok(H.bars === 1 && H.black >= 0.99 && H.flashes > 3, 'barras de cine al maximo, pantalla en negro al final y destellos rojos durante la escena');
ok(Math.max(...glows) === 1 && glows[glows.length - 1] >= 0.99, 'los ojos del monstruo llegan al brillo maximo');
ok(mon.scale.x > 1.6 * 1.3, `el monstruo crece al yerguirse (escala ${mon.scale.x.toFixed(2)} desde 1.60)`);
cs.reset(); ok(capy.visible === true && H.cine === false && capy.rotation.x === 0 && capy.rotation.z === 0, 'reset() devuelve a Capi visible y limpia los efectos');
console.log(fallos ? `\n${fallos} PRUEBA(S) FALLARON` : '\nTODAS LAS PRUEBAS PASARON'); process.exit(fallos ? 1 : 0);
