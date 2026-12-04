import * as THREE from 'three';
import { LEVER } from './layout.js';
import { mat, box } from './world.js';
import { C } from './look.js';

// East lever. Enter near it: hold (bridge steadies, Tam stays put and can't be blown). Enter again: let go.
export function createLever(scene, interact) {
  scene.add(box(0.4, 0.6, 0.4, C.leverBase, LEVER.x, 1.3, LEVER.z));
  const pivot = new THREE.Group();
  pivot.position.set(LEVER.x, 1.6, LEVER.z);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.1, 0.1), mat(C.leverHandle));
  handle.position.y = 0.55;
  pivot.add(handle);
  pivot.rotation.z = 0.5;
  scene.add(pivot);

  let tamRef = null;
  const lever = {
    held: false,
    everHeld: false,
    grab(tam) {
      lever.held = true; lever.everHeld = true; tam.frozen = true; tam.holding = true;
      tam.pos.set(LEVER.x - 0.55, LEVER.z);
      tam.mesh.rotation.y = 0;
    },
    release(tam) { lever.held = false; tam.frozen = false; tam.holding = false; },
    // Called before other Enter actions: Enter while holding always lets go.
    update(dt, presses, tam) {
      tamRef = tam;
      let used = false;
      if (lever.held && presses.includes('Enter')) { if (!tam.gesture) tam.startGesture('reach', () => lever.release(tam)); used = true; }
      const target = lever.held ? -0.9 : 0.5;
      pivot.rotation.z += (target - pivot.rotation.z) * Math.min(1, dt * 10);
      return used;
    },
  };
  interact.add({
    id: 'lever', label: 'hold', reach: 1.5,
    pos: () => new THREE.Vector3(LEVER.x, 1.6, LEVER.z),
    available: () => !lever.held,
    act: () => lever.grab(tamRef),
  });
  return lever;
}
