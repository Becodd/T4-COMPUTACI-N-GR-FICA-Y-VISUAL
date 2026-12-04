// Escena de terror cuando el monstruo atrapa al capibara (cinematica de ~3,6 s).
// Fases: 0-0.8 s el monstruo se yergue y Capi tiembla · 0.8-1.25 s salto sobre Capi · 1.25-2.55 s lo levanta y lo sacude
//        (camara temblorosa, destellos rojos) · 2.55-3.0 s primer plano de los ojos y pantalla en negro · hasta 3.6 s silencio.
import * as THREE from 'three';

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => x * x * (3 - 2 * x);
const lerp = (a, b, k) => a + (b - a) * k;
const angLerp = (a, b, k) => { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * k; };
export const CUTSCENE_DURATION = 3.6;

export function createCutscene({ camera, actors, hud, audio }) {
  const capy = actors.capybara.root, mon = actors.monster.root, monAct = actors.monster;
  const legs = ['PataDI', 'PataDD', 'PataTI', 'PataTD'].map((n) => capy.getObjectByName(n));
  const arms = ['BrazoI', 'BrazoD'].map((n) => mon.getObjectByName(n));
  const head = capy.getObjectByName('Cabeza');
  const look = new THREE.Vector3();
  let t = 0, S = null, active = false;

  const api = {
    get active() { return active; },
    start(p, m) {                                                       // p = capibara {x,z}; m = monstruo {x,z}
      let dx = m.x - p.x, dz = m.z - p.z; const len = Math.hypot(dx, dz) || 1; dx /= len; dz /= len;
      S = { cx: p.x, cz: p.z, mx: m.x, mz: m.z, dx, dz, sx: -dz, sz: dx, cam0: camera.position.clone(), capyYaw0: capy.rotation.y, monYaw0: mon.rotation.y, monScale: mon.scale.x };
      t = 0; active = true; hud.cinematic(true); audio.kill();
    },
    reset() {                                                           // al reiniciar la partida: deja todo como estaba
      active = false; capy.visible = true; capy.rotation.x = 0; capy.rotation.z = 0; mon.rotation.x = 0; mon.rotation.z = 0;
      arms.forEach((a) => { a.rotation.x = 0; }); legs.forEach((l) => { l.rotation.x = 0; }); head.rotation.x = 0; hud.cinematic(false);
    },
    // Devuelve true cuando la cinematica termino.
    update(dt) {
      if (!active) return true;
      t += dt; const s = S;
      const turn = ease(clamp01(t / 0.3)), rear = ease(clamp01(t / 0.8)), lunge = ease(clamp01((t - 0.8) / 0.45)), grab = t >= 1.25, held = clamp01((t - 1.25) / 1.3);
      const monYaw = Math.atan2(-s.dx, -s.dz), capYaw = Math.atan2(s.dx, s.dz);

      // --- monstruo: se yergue, salta y sacude ---
      const jitter = grab ? 0.12 : 0.03 * rear;
      const mx = lerp(s.mx, s.cx + s.dx * 0.15, lunge) + (Math.random() - 0.5) * jitter, mz = lerp(s.mz, s.cz + s.dz * 0.15, lunge) + (Math.random() - 0.5) * jitter;
      mon.position.set(mx, Math.sin(lunge * Math.PI) * 0.6, mz);
      mon.rotation.y = angLerp(s.monYaw0, monYaw, turn); mon.rotation.z = grab ? Math.sin(t * 30) * 0.07 : 0;
      mon.scale.setScalar(s.monScale * (1 + 0.38 * rear) * (grab ? 1 + Math.sin(t * 40) * 0.025 : 1));
      const armX = t < 0.8 ? lerp(-0.15, -2.25, rear) : lerp(-2.25, -1.3, lunge) + (grab ? Math.sin(t * 26) * 0.22 : 0);
      arms.forEach((a) => { a.rotation.x = armX; });
      monAct.setGlow(0.55 + 0.45 * rear);                                // ojos cada vez mas rojos

      // --- capibara: tiembla de miedo, luego es levantado y sacudido ---
      if (!grab) {
        capy.position.set(s.cx, 0, s.cz); capy.rotation.y = angLerp(s.capyYaw0, capYaw, turn);
        capy.rotation.x = 0; capy.rotation.z = Math.sin(t * 50) * 0.07 * rear; head.rotation.x = -0.45 * rear;
        legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 40 + i) * 0.25 * rear; });
      } else {
        const fx = Math.sin(monYaw), fz = Math.cos(monYaw), hy = monAct.root.scale.x;
        capy.position.set(mx + fx * 0.65 * hy, 0.85 * hy - 0.5 + Math.sin(t * 18) * 0.12, mz + fz * 0.65 * hy);   // en las garras del monstruo
        capy.rotation.y = monYaw + Math.PI; capy.rotation.x = -0.5 + Math.sin(t * 22) * 0.28; capy.rotation.z = Math.sin(t * 31) * 0.35;
        legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 28 + i * 1.7) * 1.0; });
      }
      if (t >= 2.55) capy.visible = false;

      // --- camara: lateral baja -> mas cerca y temblorosa -> primer plano de los ojos ---
      const midx = (s.cx + s.mx) / 2, midz = (s.cz + s.mz) / 2;
      const A = { x: midx + s.sx * 3.5 - s.dx * 0.3, y: 1.5, z: midz + s.sz * 3.5 - s.dz * 0.3 };
      const B = { x: midx + s.sx * 2.3 + s.dx * 0.2, y: 1.3, z: midz + s.sz * 2.3 + s.dz * 0.2 };
      let cx, cy, cz, lx, ly, lz;
      if (t < 2.55) {
        const k1 = ease(clamp01(t / 0.9)), k2 = ease(clamp01((t - 0.9) / 1.6));
        cx = lerp(lerp(s.cam0.x, A.x, k1), B.x, k2); cy = lerp(lerp(s.cam0.y, A.y, k1), B.y, k2); cz = lerp(lerp(s.cam0.z, A.z, k1), B.z, k2);
        lx = lerp(s.cx, s.cx + s.dx * 0.6, lunge); ly = lerp(1.0, 1.6, held); lz = lerp(s.cz, s.cz + s.dz * 0.6, lunge);
      } else {
        const k3 = ease(clamp01((t - 2.55) / 0.5)), fx = Math.sin(monYaw), fz = Math.cos(monYaw), eye = 1.2 * mon.scale.x, dist = lerp(3.2, 1.5, k3);
        cx = mx + fx * dist; cy = eye + 0.1; cz = mz + fz * dist; lx = mx; ly = eye; lz = mz;
      }
      const sh = grab ? 0.03 + 0.07 * held : 0.012 * rear;
      camera.position.set(cx + (Math.random() - 0.5) * sh, cy + (Math.random() - 0.5) * sh, cz + (Math.random() - 0.5) * sh);
      look.set(lx, ly, lz); camera.lookAt(look);

      // --- efectos de pantalla ---
      hud.setBars(clamp01(t / 0.6));
      let flash = 0; if (grab) flash = Math.sin(t * 38) > 0.75 ? 0.45 : 0; for (const c of [2.3, 2.4, 2.52]) if (t > c && t < c + 0.06) flash = 0.95;
      hud.setFlash(flash); hud.setBlackout(clamp01((t - 2.6) / 0.35));
      if (t >= CUTSCENE_DURATION) { active = false; return true; }
      return false;
    },
  };
  return api;
}
