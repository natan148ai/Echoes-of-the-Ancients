import * as THREE from 'three';
import { LEVER } from './layout.js';
import { mat, box, GREY } from './world.js';

const REACH = 1.5;

// Enter near the lever: hold it (bridge steadies, Tam stays put). Enter again: let go.
export function createLever(scene) {
  scene.add(box(0.4, 0.6, 0.4, GREY.deep, LEVER.x, 1.3, LEVER.z));
  const pivot = new THREE.Group();
  pivot.position.set(LEVER.x, 1.6, LEVER.z);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.1, 0.1), mat(GREY.light));
  handle.position.y = 0.55;
  pivot.add(handle);
  pivot.rotation.z = 0.5;
  scene.add(pivot);

  const lever = {
    held: false,
    near: (tam) => Math.hypot(tam.pos.x - LEVER.x, tam.pos.y - LEVER.z) < REACH,
    update(dt, presses, tam, bridge) {
      if (presses.includes('Enter') && !tam.blownBack) {
        if (lever.held) { lever.held = false; tam.frozen = false; }
        else if (lever.near(tam)) {
          lever.held = true; tam.frozen = true;
          tam.pos.set(LEVER.x - 0.55, LEVER.z);               // stand at the handle
          tam.mesh.rotation.y = 0;
        }
      }
      bridge.held = lever.held;
      const target = lever.held ? -0.9 : 0.5;
      pivot.rotation.z += (target - pivot.rotation.z) * Math.min(1, dt * 10);
    },
  };
  return lever;
}
