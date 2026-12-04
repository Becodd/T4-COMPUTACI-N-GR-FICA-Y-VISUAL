// Construye el bosque 3D a partir de forestData: suelo con textura, arboles/rocas/arbustos/flores con InstancedMesh, cielo y luces.
import * as THREE from 'three';
import { CFG } from './config.js';

function skyTexture() {
  const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#26334a'); gr.addColorStop(0.55, '#6d7f8f'); gr.addColorStop(1, '#8a9aa3');   // atardecer nublado g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function buildForest(scene, loader, forest) {
  scene.background = skyTexture(); scene.fog = new THREE.Fog(CFG.fog.color, CFG.fog.near, CFG.fog.far);   // NIEBLA: poca visibilidad = suspenso
  scene.add(new THREE.HemisphereLight(0xb9cbd8, 0x3b4a36, 0.8));
  const sun = new THREE.DirectionalLight(0xffe2bd, 1.5); sun.position.set(30, 50, 20); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 140 }); sun.shadow.bias = -0.0004;
  scene.add(sun, sun.target);

  const grass = loader.load('assets/textures/pasto.jpg'); grass.wrapS = grass.wrapT = THREE.RepeatWrapping; grass.repeat.set(62, 62); grass.colorSpace = THREE.SRGBColorSpace; grass.anisotropy = 8;
  const ground = new THREE.Mesh(new THREE.CircleGeometry(170, 64), new THREE.MeshStandardMaterial({ map: grass, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  const dummy = new THREE.Object3D(), col = new THREE.Color();
  const inst = (geo, mat, n, cast = true) => { const m = new THREE.InstancedMesh(geo, mat, n); m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m; };   // sin recorte por frustum: evita que desaparezcan arboles lejanos
  const put = (m, i, x, y, z, sx, sy, sz, ry, color) => { dummy.position.set(x, y, z); dummy.scale.set(sx, sy, sz); dummy.rotation.set(0, ry, 0); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); m.setColorAt(i, col.set(color)); };

  // arboles: tronco (cilindro) + copa de pino (2 conos) o copa redonda (esfera)
  const trees = forest.trees, pines = trees.filter((t) => t.kind === 'pino'), rounds = trees.filter((t) => t.kind === 'redondo');
  const trunks = inst(new THREE.CylinderGeometry(0.22, 0.32, 2.4, 7), new THREE.MeshStandardMaterial({ roughness: 1 }), trees.length);
  trees.forEach((t, i) => put(trunks, i, t.x, 1.2 * t.s, t.z, t.s, t.s, t.s, t.rot, 0x6b4a2c));
  const cone = inst(new THREE.ConeGeometry(1.5, 2.6, 8), new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), pines.length * 2);
  pines.forEach((t, i) => { const c = 0x1f6b3a + Math.floor((t.rot / 6.28) * 0x101000); put(cone, i * 2, t.x, 3.0 * t.s, t.z, t.s, t.s, t.s, t.rot, c); put(cone, i * 2 + 1, t.x, 4.4 * t.s, t.z, t.s * 0.7, t.s * 0.8, t.s * 0.7, t.rot, c); });
  const ball = inst(new THREE.IcosahedronGeometry(1.7, 1), new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), rounds.length);
  rounds.forEach((t, i) => put(ball, i, t.x, 3.4 * t.s, t.z, t.s, t.s * 0.95, t.s, t.rot, 0x3f9a45 + Math.floor((t.rot / 6.28) * 0x080800)));

  const rock = inst(new THREE.DodecahedronGeometry(1.1, 0), new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }), forest.rocks.length);
  forest.rocks.forEach((r, i) => put(rock, i, r.x, 0.6 * r.s, r.z, r.s, r.s * 0.7, r.s, r.rot, 0x8b8b86));
  const bush = inst(new THREE.IcosahedronGeometry(0.8, 1), new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }), forest.bushes.length, false);
  forest.bushes.forEach((b, i) => put(bush, i, b.x, 0.35 * b.s, b.z, b.s * 1.2, b.s * 0.7, b.s * 1.2, 0, 0x2f7d3a));
  const flowerCols = [0xffffff, 0xffd93b, 0xff7fb0, 0xb48cff], fl = inst(new THREE.SphereGeometry(0.1, 6, 5), new THREE.MeshStandardMaterial({ roughness: 0.8 }), forest.flowers.length, false);
  forest.flowers.forEach((f, i) => put(fl, i, f.x, 0.12, f.z, 1, 1, 1, 0, flowerCols[f.c]));
  // MONTANAS: anillo lejano que cierra el horizonte (la niebla las difumina). Los arboles del borde son el muro que bloquea el paso.
  const mts = forest.mountains, mtn = inst(new THREE.ConeGeometry(1, 1, 7, 1), new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }), mts.length, false);
  const cap = inst(new THREE.ConeGeometry(1, 1, 7, 1), new THREE.MeshStandardMaterial({ roughness: 0.8, flatShading: true }), mts.length, false);
  mts.forEach((m, i) => {
    const tone = new THREE.Color().setHSL(0.58, 0.14, 0.2 + m.tone * 0.12);
    dummy.position.set(m.x, m.h / 2 - 3, m.z); dummy.scale.set(m.w / 2, m.h, m.w / 2); dummy.rotation.set(0, m.rot, 0); dummy.updateMatrix(); mtn.setMatrixAt(i, dummy.matrix); mtn.setColorAt(i, tone);
    dummy.position.set(m.x, m.h * 0.84 - 3, m.z); dummy.scale.set(m.w * 0.17, m.h * 0.32, m.w * 0.17); dummy.updateMatrix(); cap.setMatrixAt(i, dummy.matrix); cap.setColorAt(i, col.set(0xdfe7ee));
  });
  return { sun };
}
