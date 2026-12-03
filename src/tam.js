import * as THREE from 'three';
import { BRIDGE, NICHE, TAM_START } from './layout.js';
import { mat } from './world.js';

const SPEED = 3.2;
const R = 0.3;

// Walkable rectangles for Tam's centre, and solid blocks inside them.
export const WALK = [
  { x0: -19.5, x1: -11.9, z0: -3.5, z1: 3.5 },                                   // west bank
  { x0: BRIDGE.x0 - 0.2, x1: BRIDGE.x1 + 0.2, z0: -BRIDGE.halfWidth + R, z1: BRIDGE.halfWidth - R }, // deck
  { x0: NICHE.x - NICHE.halfLen + R, x1: NICHE.x + NICHE.halfLen - R, z0: -BRIDGE.halfWidth - NICHE.depth + 0.15 + R, z1: 0 }, // niche
  { x0: 11.9, x1: 19.5, z0: -3.5, z1: 3.5 },                                     // east bank
];
export const SOLID = [
  { x0: -16.6 - R, x1: -14.4 + R, z0: -2.7 - R, z1: -0.5 + R }, // pavilion
  { x0: 15.2 - R, x1: 19.2 + R, z0: -3.0 - R, z1: 1.0 + R },    // house
  { x0: 13.4 - R, x1: 13.8 + R, z0: 1.8 - R, z1: 2.2 + R },     // lever post
];
const inside = (r, x, z) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;
export const walkable = (x, z) => WALK.some((r) => inside(r, x, z)) && !SOLID.some((r) => inside(r, x, z));

export function createTam(scene) {
  const mesh = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(R, 0.8, 4, 10), mat(0xc9ced4));
  body.position.y = 0.7;
  mesh.add(body);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), mat(0x3f4a57));
  nose.position.set(0.28, 1.0, 0);
  mesh.add(nose);
  scene.add(mesh);

  const tam = {
    mesh, pos: new THREE.Vector2(TAM_START.x, TAM_START.z),
    frozen: false,      // true while holding the lever or being blown back
    offWalk: 0,         // frames spent outside walkable space (should stay 0)
    move(dir, dt) {
      if (dir.lengthSq() === 0) return;
      dir.normalize().multiplyScalar(SPEED * dt);
      // Slide along edges: try full move, then each axis.
      const p = tam.pos;
      if (walkable(p.x + dir.x, p.y + dir.y)) p.add(dir);
      else if (walkable(p.x + dir.x, p.y)) p.x += dir.x;
      else if (walkable(p.x, p.y + dir.y)) p.y += dir.y;
      mesh.rotation.y = Math.atan2(-dir.y, dir.x);
    },
    update(dt, input, bridge) {
      if (!tam.frozen) {
        const d = new THREE.Vector2(
          (input.isDown('ArrowRight') ? 1 : 0) - (input.isDown('ArrowLeft') ? 1 : 0),
          (input.isDown('ArrowDown') ? 1 : 0) - (input.isDown('ArrowUp') ? 1 : 0),
        );
        tam.move(d, dt);
      }
      if (!walkable(tam.pos.x, tam.pos.y)) tam.offWalk++;
      mesh.position.set(tam.pos.x, bridge.heightAt(tam.pos.x), tam.pos.y);
    },
  };
  return tam;
}
