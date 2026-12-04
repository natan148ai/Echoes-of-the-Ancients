import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { BRIDGE, NICHES, PAVILION, HOUSE, GROUND_Y, CRATE } from './layout.js';
import { look, C, SAD, FIX } from './look.js';

export const GREY = SAD;
export const WARM = 0xf3e6c8; // used only for light (lamp, signal rings, lit window)

// `color` is a [sad, fixed] pair (or one colour for both). Toon-shaded; tracked for the return of colour.
export function mat(color) { return look.material(color); }

// Soft low-poly: small boxes get a one-segment bevel (radius scales with the smallest side).
// Large surfaces (width and depth both >= 2 m: ground, river, village blocks, roofs) stay plain boxes:
// their bevel is barely visible from the high camera but cost most of the triangles (measured in PR #5).
export function box(w, h, d, color, x, y, z) {
  const r = Math.min(0.12, Math.min(w, h, d) * 0.22);
  const large = w >= 2 && d >= 2;
  const geo = r > 0.015 && !large ? new RoundedBoxGeometry(w, h, d, 1, r) : new THREE.BoxGeometry(w, h, d);
  const m = new THREE.Mesh(geo, mat(color));
  m.position.set(x, y, z);
  return m;
}
// Box from x0..x1, z0..z1, standing on y0 with height h.
export function slab(x0, x1, z0, z1, y0, h, color) {
  return box(x1 - x0, h, z1 - z0, color, (x0 + x1) / 2, y0 + h / 2, (z0 + z1) / 2);
}

export function buildWorld(scene) {
  scene.add(new THREE.HemisphereLight(0xfff4e0, 0x3f4a57, 1.5));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(-6, 12, 8);
  scene.add(sun);

  // River (runs north–south under the bridge) and the two banks.
  scene.add(slab(-12, 12, -6, 26, -0.2, 0.2, C.river));
  scene.add(slab(-40, -12, -6, 26, 0, GROUND_Y, C.path));
  scene.add(slab(12, 21, -6, 6, 0, GROUND_Y, C.path));

  // Village: low blocks (kept low so they never hide the path from the high camera).
  const Y = GROUND_Y, H = 0.7;
  [
    [-40, -31, 24, 26], [-40, -38, 16, 24], [-40, -31, 9.2, 16],   // around the yard
    [-31, -21.5, 9.2, 18.5],                                         // between lane and river path
    [-31, -16, 21.5, 26], [-18.5, -12, 7.5, 18.5], [-16, -12, 18.5, 26], [-18.5, -16, 21.5, 26],
    [-31, -24.5, 3, 9.2], [-24.5, -21.5, 3, 6.8], [-21.5, -17.5, 3, 4.5],
    [-40, -31, 3, 9.2], [-40, -17.5, -6, 3],
  ].forEach(([x0, x1, z0, z1], i) => {
    scene.add(slab(x0, x1, z0, z1, Y, H, C.block));
    // A roof cap on top; alternate warm roofs and green (garden) tops so the village isn't one colour.
    scene.add(slab(x0 + 0.15, x1 - 0.15, z0 + 0.15, z1 - 0.15, Y + H, 0.12, i % 3 === 0 ? C.roof : C.block));
  });
  // Lane wall north of the lane at 18.5, alley walls: covered by the blocks above.

  // Crate in the lane.
  scene.add(slab(CRATE.x - CRATE.half, CRATE.x + CRATE.half, CRATE.z0, CRATE.z1, Y, 1.2, C.crate));

  // Pavilion (keeper's booth) and the study house.
  scene.add(box(2.2, 2.4, 2.2, C.pavilion, PAVILION.x, 2.2, PAVILION.z));
  scene.add(box(2.6, 0.35, 2.6, C.roof, PAVILION.x, 3.55, PAVILION.z));
  const house = new THREE.Group();
  house.add(box(4, 3.2, 4, C.wall, 0, 2.6, 0));
  house.add(box(4.5, 0.5, 4.5, C.roof, 0, 4.4, 0));
  house.add(box(1.0, 1.8, 0.1, C.door, HOUSE.doorX - HOUSE.x, 1.9, HOUSE.doorZ - HOUSE.z + 0.06)); // door
  house.position.set(HOUSE.x, 0, HOUSE.z);
  scene.add(house);
  const windowMat = new THREE.MeshBasicMaterial({ color: GREY.night });
  const window_ = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.1), windowMat);
  window_.position.set(HOUSE.windowX, 3.0, HOUSE.doorZ + 0.06);
  scene.add(window_);

  // Bridge posts at each end
  for (const x of [BRIDGE.x0, BRIDGE.x1]) {
    for (const z of [-BRIDGE.halfWidth - 0.1, BRIDGE.halfWidth + 0.1]) scene.add(box(0.3, 2.0, 0.3, C.post, x, 1.0, z));
  }
  // Niches: alcove floor + wind wall on the north side.
  for (const n of NICHES) {
    scene.add(box(n.halfLen * 2, 0.2, n.depth, C.stoneFloor, n.x, BRIDGE.deckY - 0.1, -BRIDGE.halfWidth - n.depth / 2));
    scene.add(box(n.halfLen * 2 + 0.4, 1.6, 0.25, C.stone, n.x, BRIDGE.deckY + 0.8, -BRIDGE.halfWidth - n.depth));
    for (const s of [-1, 1]) scene.add(box(0.25, 1.6, n.depth, C.stone, n.x + s * (n.halfLen + 0.1), BRIDGE.deckY + 0.8, -BRIDGE.halfWidth - n.depth / 2));
  }
  return { house, window: window_, lightWindow() { windowMat.color.set(WARM); } };
}
