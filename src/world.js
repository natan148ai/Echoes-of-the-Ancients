import * as THREE from 'three';
import { BRIDGE, NICHES, PAVILION, HOUSE, GROUND_Y, CRATE } from './layout.js';

// Grey "sad" palette from CLAUDE.md. Blocks only until stage 4.
export const GREY = { light: 0xc9ced4, mid: 0x8c939c, dark: 0x5e6670, deep: 0x3f4a57, night: 0x2b313a };
export const WARM = 0xf3e6c8; // used only for light (lamp, signal rings, lit window)

export function mat(color) { return new THREE.MeshLambertMaterial({ color }); }

export function box(w, h, d, color, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
  m.position.set(x, y, z);
  return m;
}
// Box from x0..x1, z0..z1, standing on y0 with height h.
export function slab(x0, x1, z0, z1, y0, h, color) {
  return box(x1 - x0, h, z1 - z0, color, (x0 + x1) / 2, y0 + h / 2, (z0 + z1) / 2);
}

export function buildWorld(scene) {
  scene.add(new THREE.HemisphereLight(0xdfe3e8, 0x3f4a57, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.4);
  sun.position.set(-6, 12, 8);
  scene.add(sun);

  // River (runs north–south under the bridge) and the two banks.
  scene.add(slab(-12, 12, -6, 26, -0.2, 0.2, GREY.deep));
  scene.add(slab(-40, -12, -6, 26, 0, GROUND_Y, GREY.dark));
  scene.add(slab(12, 21, -6, 6, 0, GROUND_Y, GREY.dark));

  // Village: low blocks (kept low so they never hide the path from the high camera).
  const Y = GROUND_Y, H = 0.7;
  for (const [x0, x1, z0, z1] of [
    [-40, -31, 24, 26], [-40, -38, 16, 24], [-40, -31, 9.2, 16],   // around the yard
    [-31, -21.5, 9.2, 18.5],                                         // between lane and river path
    [-31, -16, 21.5, 26], [-18.5, -12, 7.5, 18.5], [-16, -12, 18.5, 26], [-18.5, -16, 21.5, 26],
    [-31, -24.5, 3, 9.2], [-24.5, -21.5, 3, 6.8], [-21.5, -17.5, 3, 4.5],
    [-40, -31, 3, 9.2], [-40, -17.5, -6, 3],
  ]) scene.add(slab(x0, x1, z0, z1, Y, H, GREY.mid));
  // Lane wall north of the lane at 18.5, alley walls: covered by the blocks above.

  // Crate in the lane.
  scene.add(slab(CRATE.x - CRATE.half, CRATE.x + CRATE.half, CRATE.z0, CRATE.z1, Y, 1.2, GREY.light));

  // Pavilion (keeper's booth) and the study house.
  scene.add(box(2.2, 2.4, 2.2, GREY.mid, PAVILION.x, 2.2, PAVILION.z));
  const house = new THREE.Group();
  house.add(box(4, 3.2, 4, GREY.mid, 0, 2.6, 0));
  house.add(box(1.0, 1.8, 0.1, GREY.night, HOUSE.doorX - HOUSE.x, 1.9, HOUSE.doorZ - HOUSE.z + 0.06)); // door
  house.position.set(HOUSE.x, 0, HOUSE.z);
  scene.add(house);
  const windowMat = new THREE.MeshBasicMaterial({ color: GREY.night });
  const window_ = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.1), windowMat);
  window_.position.set(HOUSE.windowX, 3.0, HOUSE.doorZ + 0.06);
  scene.add(window_);

  // Bridge posts at each end
  for (const x of [BRIDGE.x0, BRIDGE.x1]) {
    for (const z of [-BRIDGE.halfWidth - 0.1, BRIDGE.halfWidth + 0.1]) scene.add(box(0.3, 2.0, 0.3, GREY.deep, x, 1.0, z));
  }
  // Niches: alcove floor + wind wall on the north side.
  for (const n of NICHES) {
    scene.add(box(n.halfLen * 2, 0.2, n.depth, GREY.light, n.x, BRIDGE.deckY - 0.1, -BRIDGE.halfWidth - n.depth / 2));
    scene.add(box(n.halfLen * 2 + 0.4, 1.6, 0.25, GREY.mid, n.x, BRIDGE.deckY + 0.8, -BRIDGE.halfWidth - n.depth));
    for (const s of [-1, 1]) scene.add(box(0.25, 1.6, n.depth, GREY.mid, n.x + s * (n.halfLen + 0.1), BRIDGE.deckY + 0.8, -BRIDGE.halfWidth - n.depth / 2));
  }
  return { house, window: window_, lightWindow() { windowMat.color.set(WARM); } };
}
