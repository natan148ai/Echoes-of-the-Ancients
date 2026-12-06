import * as THREE from 'three';
import { BRIDGE } from './layout.js';
import { mat } from './world.js';
import { C } from './look.js';

// Plank bridge. `sway` (0..1) drives a rolling wobble; holding the lever brings it to 0.
export function createBridge(scene) {
  const group = new THREE.Group();
  const planks = [];
  const geo = new THREE.BoxGeometry(0.52, 0.14, BRIDGE.halfWidth * 2);
  const colors = [C.plankA, C.plankB];
  const n = Math.round((BRIDGE.x1 - BRIDGE.x0) / 0.6);
  for (let i = 0; i < n; i++) {
    const p = new THREE.Mesh(geo, mat(colors[i % 2]));
    p.position.set(BRIDGE.x0 + 0.3 + i * 0.6, BRIDGE.deckY - 0.07, 0);
    group.add(p);
    planks.push(p);
  }
  // Rope rails
  for (const z of [-BRIDGE.halfWidth - 0.1, BRIDGE.halfWidth + 0.1]) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(BRIDGE.x1 - BRIDGE.x0, 0.06, 0.06), mat(C.rope));
    r.position.set(0, BRIDGE.deckY + 0.9, z);
    group.add(r);
  }
  scene.add(group);

  const bridge = {
    group, planks,
    sway: 1,          // current amplitude 0..1
    held: false,      // set by the lever
    // Deck height under x (banks are at deck height too).
    heightAt(x) {
      if (x < BRIDGE.x0 || x > BRIDGE.x1) return BRIDGE.deckY;
      const i = Math.max(0, Math.min(planks.length - 1, Math.round((x - BRIDGE.x0 - 0.3) / 0.6)));
      return planks[i].position.y + 0.07;
    },
    update(dt, t) {
      const target = bridge.held ? 0 : 1;
      bridge.sway += (target - bridge.sway) * Math.min(1, dt * 2.5);
      if (Math.abs(bridge.sway - target) < 0.002) bridge.sway = target;
      for (let i = 0; i < planks.length; i++) {
        const p = planks[i];
        // Middle of the span swings most, ends are anchored.
        const k = Math.sin((i / (planks.length - 1)) * Math.PI);
        const w = Math.sin(t * 2.2 - i * 0.35) * k * bridge.sway;
        p.rotation.x = w * 0.12;
        p.position.y = BRIDGE.deckY - 0.07 + w * 0.08;
      }
    },
  };
  return bridge;
}
