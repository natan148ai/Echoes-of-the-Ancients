import * as THREE from 'three';
import { BRIDGE, NICHE, WEST_BANK, EAST_BANK, PAVILION, HOUSE } from './layout.js';

// Grey "sad" palette from CLAUDE.md. Blocks only until stage 4.
export const GREY = { light: 0xc9ced4, mid: 0x8c939c, dark: 0x5e6670, deep: 0x3f4a57, night: 0x2b313a };

export function mat(color) { return new THREE.MeshLambertMaterial({ color }); }

export function box(w, h, d, color, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
  m.position.set(x, y, z);
  return m;
}

export function buildWorld(scene) {
  scene.add(new THREE.HemisphereLight(0xdfe3e8, 0x3f4a57, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.4);
  sun.position.set(-6, 12, 8);
  scene.add(sun);

  // River
  const river = box(40, 0.2, 10, GREY.deep, 0, -0.1, 0);
  scene.add(river);

  // Banks
  for (const b of [WEST_BANK, EAST_BANK]) {
    scene.add(box(b.x1 - b.x0, 1.0, b.z1 - b.z0 + 2, GREY.dark, (b.x0 + b.x1) / 2, 0.5, (b.z0 + b.z1) / 2));
  }

  // Pavilion (keeper's booth) and the study house
  scene.add(box(2.2, 2.4, 2.2, GREY.mid, PAVILION.x, 2.2, PAVILION.z));
  const house = new THREE.Group();
  house.add(box(4, 3.2, 4, GREY.mid, 0, 2.6, 0));
  house.add(box(0.1, 1.8, 1.0, GREY.night, HOUSE.doorX - HOUSE.x + 2.0 - 0.06, 1.9, 0)); // door (dark window of light later)
  house.position.set(HOUSE.x, 0, HOUSE.z);
  scene.add(house);
  const window_ = box(0.1, 0.8, 0.8, GREY.night, HOUSE.x - 2.06, 3.0, HOUSE.z - 1.2);
  scene.add(window_);

  // Bridge posts at each end
  for (const x of [BRIDGE.x0, BRIDGE.x1]) {
    for (const z of [-BRIDGE.halfWidth - 0.1, BRIDGE.halfWidth + 0.1]) scene.add(box(0.3, 2.0, 0.3, GREY.deep, x, 1.0, z));
  }
  // Niche alcove floor + wind wall
  scene.add(box(NICHE.halfLen * 2, 0.2, NICHE.depth, GREY.light, NICHE.x, BRIDGE.deckY - 0.1, -BRIDGE.halfWidth - NICHE.depth / 2));
  scene.add(box(NICHE.halfLen * 2 + 0.4, 1.6, 0.25, GREY.mid, NICHE.x, BRIDGE.deckY + 0.8, -BRIDGE.halfWidth - NICHE.depth));
  for (const s of [-1, 1]) scene.add(box(0.25, 1.6, NICHE.depth, GREY.mid, NICHE.x + s * (NICHE.halfLen + 0.1), BRIDGE.deckY + 0.8, -BRIDGE.halfWidth - NICHE.depth / 2));

  return { house, window: window_ };
}
