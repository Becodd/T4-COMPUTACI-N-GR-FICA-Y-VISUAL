// Personajes cargados desde GLB: capibara, monstruito y cupcakes. Animacion procedural de los nodos (patas, brazos, cabeza).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CFG } from './config.js';

const shadows = (o) => o.traverse((n) => { if (n.isMesh) { n.castShadow = true; n.receiveShadow = false; } });

export async function loadActors(scene) {
  const loader = new GLTFLoader();
  const [capy, mon, cup] = await Promise.all(['capibara', 'monstruo', 'cupcake'].map((n) => loader.loadAsync(`assets/models/${n}.glb`)));   // <- carga de modelos .glb

  // ---- capibara ----
  const capyRoot = capy.scene; capyRoot.scale.setScalar(1.3); capyRoot.rotation.order = 'YXZ'; shadows(capyRoot); scene.add(capyRoot);
  const lamp = new THREE.PointLight(0xffe2a8, 26, 17, 2); lamp.position.set(0, 2.2, 0.3); capyRoot.add(lamp);      // farolito calido: ilumina la niebla alrededor de Capi
  const cp = { head: capyRoot.getObjectByName('Cabeza'), legs: ['PataDI', 'PataTD', 'PataDD', 'PataTI'].map((n) => capyRoot.getObjectByName(n)) };   // [DI, TD] en fase y [DD, TI] en contrafase (marcha en diagonal)
  let cphase = 0, hop = 0;
  const capybara = {
    root: capyRoot, yaw: 0,
    place(x, z, yaw) { capyRoot.position.set(x, 0, z); this.yaw = yaw; capyRoot.rotation.y = yaw; },
    update(dt, speed, heading) {
      if (heading !== null) { let d = heading - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * Math.min(1, dt * 12); capyRoot.rotation.y = this.yaw; }
      cphase += dt * (speed > 0.1 ? 6 + speed * 1.6 : 1.5);
      const amp = Math.min(0.75, speed * 0.14);
      cp.legs.forEach((l, i) => { l.rotation.x = Math.sin(cphase + (i >= 2 ? Math.PI : 0)) * amp; });
      hop = Math.max(0, hop - dt * 4);
      capyRoot.position.y = (speed > 0.1 ? Math.abs(Math.sin(cphase)) * 0.06 : Math.sin(cphase) * 0.01) + Math.sin(hop * Math.PI) * 0.45;
      cp.head.rotation.x = speed > 0.1 ? Math.sin(cphase * 2) * 0.05 : Math.sin(cphase) * 0.04;
    },
    celebrate() { hop = 1; },
  };

  // ---- monstruito ----
  const monRoot = mon.scene; monRoot.scale.setScalar(1.3); shadows(monRoot); scene.add(monRoot);
  const pupilMats = []; monRoot.traverse((n) => { if (n.isMesh && n.material.name === 'pupila') pupilMats.push(n.material); });
  const mp = { arms: ['BrazoI', 'BrazoD'].map((n) => monRoot.getObjectByName(n)), feet: ['PieI', 'PieD'].map((n) => monRoot.getObjectByName(n)), body: monRoot.getObjectByName('Cuerpo') };
  let mphase = 0;
  const monster = {
    root: monRoot,
    setGlow(a) { for (const m of pupilMats) { m.emissive.setRGB(0.25 + a * 0.9, a * 0.35, 0); m.emissiveIntensity = 1; } },
    update(dt, x, z, yaw, speed, accuracy) {
      mphase += dt * (3 + speed * 1.8);
      monRoot.position.set(x, Math.abs(Math.sin(mphase)) * 0.18, z);
      let d = yaw - monRoot.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); monRoot.rotation.y += d * Math.min(1, dt * 6);
      mp.feet[0].rotation.x = Math.sin(mphase) * 0.7; mp.feet[1].rotation.x = -Math.sin(mphase) * 0.7;
      mp.arms[0].rotation.z = 0.35 + Math.sin(mphase) * 0.25; mp.arms[1].rotation.z = -0.35 - Math.sin(mphase) * 0.25;
      mp.body.scale.set(1 + Math.sin(mphase * 2) * 0.03, 1 - Math.sin(mphase * 2) * 0.03, 1);
      // la precision se ve en los ojos: mas brillo y mas color cuanto mas preciso
      monster.setGlow(accuracy);
      monRoot.scale.setScalar(1.3 + accuracy * 0.25);
    },
  };

  // ---- cupcakes (7 clones del GLB) ----
  const cupcakes = [];
  for (let i = 0; i < CFG.cupcakes; i++) {
    const g = new THREE.Group(), m = cup.scene.clone(true); m.scale.setScalar(1.7); shadows(m); g.add(m);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 12, 14, 1, true), new THREE.MeshBasicMaterial({ color: 0xff8fc7, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, fog: false }));
    beam.position.y = 6; g.add(beam); const light = new THREE.PointLight(0xff9fd0, 12, 9, 2); light.position.y = 1; g.add(light);
    g.visible = false; scene.add(g); cupcakes.push({ group: g, mesh: m, beam, t: Math.random() * 6, taken: false, x: 0, z: 0 });
  }
  const cupcakeSet = {
    list: cupcakes,
    reset(positions) { positions.forEach((p, i) => { const c = cupcakes[i]; c.x = p.x; c.z = p.z; c.taken = false; c.group.visible = true; c.group.position.set(p.x, 0, p.z); }); },
    take(c) { c.taken = true; c.group.visible = false; },
    update(dt, px = 0, pz = 0) {
      for (const c of cupcakes) {
        if (c.taken) continue; c.t += dt; c.mesh.rotation.y += dt * 1.6; c.mesh.position.y = 0.55 + Math.sin(c.t * 2.4) * 0.14;
        const d = Math.hypot(c.x - px, c.z - pz);                                                  // el rayo solo se ve de cerca: hay que buscar
        c.beam.material.opacity = 0.22 * Math.min(1, Math.max(0, (CFG.beamRange - d) / 10));
      }
    },
  };
  return { capybara, monster, cupcakes: cupcakeSet };
}
