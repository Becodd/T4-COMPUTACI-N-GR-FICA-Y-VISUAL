// Punto de entrada y GameManager: estados loading -> menu -> playing <-> paused -> win | lose (-> reinicio sin recargar)
import * as THREE from 'three';
import { CFG } from './config.js';
import { mulberry32 } from './rng.js';
import { generateForest, placeCupcakes, START } from './forestData.js';
import { resolveCircles, clampToWorld } from './collision.js';
import { createMonster, setProgress, stepMonster } from './monsterLogic.js';
import { createRound, collect, caught, nearest } from './rules.js';
import { buildForest } from './forest.js';
import { loadActors } from './actors.js';
import { createHud } from './hud.js';
import { createCutscene } from './cutscene.js';
import { audio } from './audio.js';

const hud = createHud();
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.getElementById('game').appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 260);
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

// ---- entrada ----
const keys = {}; let camYaw = 0, camPitch = 0.62, dragging = false;
addEventListener('keydown', (e) => { keys[e.code] = true; if (e.code === 'Escape' || e.code === 'KeyP') togglePause(); if (e.code === 'KeyR') restart(); if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); });
addEventListener('keyup', (e) => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; if (state === 'playing') setState('paused'); });
renderer.domElement.addEventListener('mousedown', (e) => { if (e.button === 0) dragging = true; });
addEventListener('mouseup', () => { dragging = false; });
addEventListener('mousemove', (e) => { if (!dragging || state !== 'playing') return; camYaw -= e.movementX * 0.005; camPitch = THREE.MathUtils.clamp(camPitch + e.movementY * 0.004, 0.25, 1.1); });

let state = 'loading', G = null, round = null, monster = null, stamina = 0, elapsed = 0, last = performance.now(), stepT = 0, growlT = 0, hbT = 0;
const player = { x: 0, z: 0 };
const rng = Math.random;   // cada partida usa azar real (las pruebas usan semilla)

function setState(s) {
  state = s;
  if (s === 'playing') hud.hideOverlay();
  else if (s === 'paused') hud.overlay('PAUSA', 'Partida en pausa', 'Continuar (Esc)');
}
function togglePause() { if (state === 'playing') setState('paused'); else if (state === 'paused') setState('playing'); }

function newRound() {                                                       // INICIO de partida / REINICIO
  const pos = placeCupcakes(G.forest, rng);                                 // 7 posiciones ALEATORIAS nuevas
  G.actors.cupcakes.reset(pos);
  round = createRound(); player.x = START.x; player.z = START.z; stamina = CFG.player.stamina; elapsed = 0; camYaw = 0;
  G.cutscene.reset();                                                        // deja a Capi y al monstruo como al inicio (tras la escena de terror)
  const cd0 = 9.5; camera.position.set(player.x + Math.sin(camYaw) * Math.cos(camPitch) * cd0, Math.sin(camPitch) * cd0 + 1, player.z + Math.cos(camYaw) * Math.cos(camPitch) * cd0);
  const a = rng() * Math.PI * 2; monster = createMonster(Math.cos(a) * CFG.monster.spawnDistance, Math.sin(a) * CFG.monster.spawnDistance);
  G.actors.capybara.place(player.x, player.z, 0);
  hud.setCupcakes(0, CFG.cupcakes); hud.setAccuracy(monster.accuracy); hud.setStamina(100); hud.setDanger(0); hud.setArrow(null);
}
function restart() { if (!G || state === 'loading' || state === 'menu' || state === 'caught') return; newRound(); setState('playing'); audio.init(); }

async function init() {
  hud.overlay('CARGANDO…', 'Cargando modelos GLB y texturas', '');
  const forest = generateForest(mulberry32((Math.random() * 1e9) | 0));
  const { sun } = buildForest(scene, new THREE.TextureLoader(), forest);
  const actors = await loadActors(scene);
  G = { forest, actors, sun, cutscene: createCutscene({ camera, actors, hud, audio }), debug: () => ({ state, round, monster, player, stamina }) }; window.__juego = G;   // depuracion desde la consola del navegador
  newRound(); state = 'menu';
  hud.overlay('CAPI Y LOS 7 CUPCAKES', 'Encuentra los 7 cupcakes escondidos en el bosque. Un monstruito te persigue y, con cada cupcake que encuentres, te buscará con más precisión. ¡Corre y no te dejes atrapar!',
    'Haz clic para jugar');
}
document.getElementById('ovBtn').addEventListener('click', () => {
  audio.init();
  if (state === 'menu') setState('playing'); else if (state === 'paused') setState('playing'); else restart();
});

function finish(kind) { setState(kind); if (kind === 'win') { audio.win(); hud.overlay('¡LO LOGRASTE!', `Encontraste los ${CFG.cupcakes} cupcakes en ${document.getElementById('time').textContent}. El monstruito se quedó con hambre.`, 'Jugar de nuevo (R)', 'good'); }
  else { hud.overlay('¡TE ATRAPÓ!', `El monstruito te alcanzó con ${round.collected} de ${round.total} cupcakes.`, 'Reintentar (R)', 'bad'); } }

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - last) / 1000, 0.05); last = now;
  if (G) {
    const { capybara, monster: mAct, cupcakes } = G.actors;
    cupcakes.update(dt, player.x, player.z);
    let speed = 0, heading = null;
    if (state === 'playing') {
      elapsed += dt;
      // movimiento relativo a la camara (WASD / flechas), Shift = correr con energia
      if (keys.KeyQ) camYaw += dt * 1.8; if (keys.KeyE) camYaw -= dt * 1.8;
      const f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0), s = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
      let vx = -Math.sin(camYaw) * f + Math.cos(camYaw) * s, vz = -Math.cos(camYaw) * f - Math.sin(camYaw) * s; const len = Math.hypot(vx, vz);
      const wantsRun = (keys.ShiftLeft || keys.ShiftRight) && len > 0 && stamina > (keys._run ? 0 : CFG.player.minToSprint); keys._run = wantsRun;
      stamina = wantsRun ? Math.max(0, stamina - CFG.player.drain * dt) : Math.min(CFG.player.stamina, stamina + CFG.player.regen * dt);
      if (len > 0) {
        speed = wantsRun ? CFG.player.sprint : CFG.player.speed; heading = Math.atan2(vx, vz);
        player.x += (vx / len) * speed * dt; player.z += (vz / len) * speed * dt;
        resolveCircles(player, CFG.player.radius, G.forest.circles); clampToWorld(player, CFG.player.radius, CFG.world.radius);
        stepT -= dt; if (stepT <= 0) { audio.step(); stepT = wantsRun ? 0.2 : 0.32; }
      }
      // recoger cupcakes
      for (const c of cupcakes.list) {
        if (c.taken || Math.hypot(c.x - player.x, c.z - player.z) > CFG.pickupRadius) continue;
        cupcakes.take(c); collect(round); setProgress(monster, round.collected);                       // <- sube la precision del monstruo
        audio.pickup(round.collected); capybara.celebrate(); hud.setCupcakes(round.collected, round.total); hud.setAccuracy(monster.accuracy);
        hud.toast(round.status === 'victoria' ? '¡Último cupcake!' : `¡Cupcake ${round.collected}! El monstruito te busca mejor…`);
      }
      // monstruo
      const res = stepMonster(monster, player.x, player.z, dt, rng);
      const mp = { x: monster.x, z: monster.z }; resolveCircles(mp, CFG.monster.radius, G.forest.circles); clampToWorld(mp, CFG.monster.radius, CFG.world.radius); monster.x = mp.x; monster.z = mp.z;
      const dist = Math.hypot(monster.x - player.x, monster.z - player.z);
      hud.setDanger(1 - dist / 14); growlT -= dt; if (dist < 10 && growlT <= 0) { audio.growl(); growlT = 3; }
      hbT -= dt; if (dist < 12 && hbT <= 0) { audio.heartbeat(); hbT = 0.35 + dist * 0.05; }                     // latido: mas rapido cuanto mas cerca
      // HUD
      hud.setStamina(stamina); hud.setTime(elapsed);
      const n = nearest(cupcakes.list, player.x, player.z);
      if (n && n.dist <= CFG.scentRange && round.status === 'jugando') {                                   // "olfato": flecha al cupcake mas cercano
        const dx = n.cupcake.x - player.x, dz = n.cupcake.z - player.z, fx = -Math.sin(camYaw), fz = -Math.cos(camYaw), rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
        hud.setArrow(Math.atan2(dx * rx + dz * rz, dx * fx + dz * fz), n.dist);
      } else hud.setArrow(null);
      if (round.status === 'victoria') finish('win'); else if (res === 'atrapado') { caught(round); state = 'caught'; hud.setDanger(0); G.cutscene.start(player, monster); }   // ESCENA DE TERROR
    }
    const frozen = state === 'caught' || state === 'lose';                       // durante y despues de la escena de terror la controla cutscene.js
    if (state === 'caught' && G.cutscene.update(dt)) finish('lose');
    if (!frozen) {
    capybara.update(dt, state === 'playing' ? speed : 0, heading);
    capybara.root.position.x = player.x; capybara.root.position.z = player.z;
    mAct.update(dt, monster.x, monster.z, monster.yaw, state === 'playing' ? monster.speed : 0, monster.accuracy);
    // camara de seguimiento en tercera persona
    const cd = 9.5, ch = Math.sin(camPitch) * cd, cr = Math.cos(camPitch) * cd;
    camera.position.lerp(new THREE.Vector3(player.x + Math.sin(camYaw) * cr, ch + 1, player.z + Math.cos(camYaw) * cr), Math.min(1, dt * 8));
    camera.lookAt(player.x, 1.1, player.z);
    }
    G.sun.position.set(player.x + 30, 50, player.z + 20); G.sun.target.position.set(player.x, 0, player.z);
  }
  renderer.render(scene, camera);
}
init().catch((e) => { console.error(e); hud.overlay('ERROR', `No se pudo cargar el juego. Abre el proyecto con un servidor local y con internet (ver README). Detalle: ${e.message || e}`, '', 'bad'); });
requestAnimationFrame(frame);
