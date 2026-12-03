import * as THREE from 'three';

// Stage 4 look: flat toon shading, every important thing has a grey "sad" colour and a warm "fixed" colour.
// Colour returns (sad → fixed) when the keeper crosses the door.
export const SAD = { light: 0xc9ced4, mid: 0x8c939c, dark: 0x5e6670, deep: 0x3f4a57, night: 0x2b313a };
export const FIX = { gold: 0xf2b84b, clay: 0xd9774a, green: 0x7fa37a, teal: 0x4f9ea3, cream: 0xf3e6c8, wood: 0xa86f45 };

// Colour pairs by role [sad, fixed] (see art/REFERENCE.md).
export const C = {
  path: [SAD.dark, FIX.cream], block: [SAD.mid, FIX.green], roof: [SAD.deep, FIX.clay], river: [SAD.deep, FIX.teal],
  plankA: [SAD.light, FIX.wood], plankB: [SAD.mid, FIX.clay], rope: [SAD.deep, FIX.wood], post: [SAD.deep, FIX.wood],
  stone: [SAD.mid, FIX.cream], stoneFloor: [SAD.light, FIX.gold], wall: [SAD.mid, FIX.cream], door: [SAD.night, FIX.wood],
  pavilion: [SAD.mid, FIX.clay], crate: [SAD.light, FIX.wood], cart: [SAD.mid, FIX.wood], load: [SAD.light, FIX.gold],
  wheel: [SAD.deep, FIX.clay], leverBase: [SAD.deep, FIX.clay], leverHandle: [SAD.light, FIX.wood],
  tam: [SAD.light, FIX.clay], skin: [SAD.mid, FIX.cream], keeper: [SAD.dark, FIX.teal], baker: [SAD.dark, FIX.gold],
  dark: [SAD.night, SAD.night], lantern: [SAD.dark, FIX.wood], ribbon: [SAD.light, FIX.clay], leaf: [SAD.light, FIX.gold],
  plank: [SAD.light, FIX.wood],
  carve: [SAD.night, FIX.wood],
};

const gradient = (() => {
  const t = new THREE.DataTexture(new Uint8Array([90, 170, 255]), 3, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
  return t;
})();

const registry = [];
const tmp = new THREE.Color();
export const look = {
  amount: 0,      // 0 = sad, 1 = fixed
  target: 0,
  registry,
  material(pair) {
    const [sad, fixed] = Array.isArray(pair) ? pair : [pair, pair];
    const m = new THREE.MeshToonMaterial({ color: sad, gradientMap: gradient });
    m.userData.sad = new THREE.Color(sad); m.userData.fixed = new THREE.Color(fixed);
    registry.push(m);
    return m;
  },
  // Plain (unlit) colours that also change, e.g. sky and fog.
  extra: [],
  fixAll() { look.target = 1; },
  update(dt) {
    if (look.amount === look.target) return;
    look.amount = Math.min(look.target, look.amount + dt / 3.0); // 3 s fade
    const k = look.amount * look.amount * (3 - 2 * look.amount);
    for (const m of registry) m.color.copy(m.userData.sad).lerp(m.userData.fixed, k);
    for (const e of look.extra) e(k);
  },
};

// Soft round shadow under characters and the cart.
const blobTex = (() => {
  const n = 64, data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const d = Math.hypot(x - n / 2 + 0.5, y - n / 2 + 0.5) / (n / 2);
    const a = Math.max(0, 1 - d); const i = (y * n + x) * 4;
    data[i] = data[i + 1] = data[i + 2] = 20; data[i + 3] = Math.round(255 * Math.min(1, a * 2.5));
  }
  const t = new THREE.DataTexture(data, n, n); t.needsUpdate = true; t.magFilter = THREE.LinearFilter;
  return t;
})();
export const blobs = [];
export function blob(scene, size, follow) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size * 0.8), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: 0.5 }));
  m.rotation.x = -Math.PI / 2; m.renderOrder = 1;
  scene.add(m);
  blobs.push({ m, follow });
  return m;
}
export function updateBlobs() {
  for (const b of blobs) {
    const p = b.follow();
    b.m.visible = !!p;
    if (p) b.m.position.set(p.x, p.y + 0.02, p.z);
  }
}
