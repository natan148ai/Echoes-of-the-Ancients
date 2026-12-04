import * as THREE from 'three';
import { AREAS, SOLIDS, NICHES, nicheArea, TAM_START, BRIDGE } from './layout.js';
import { mat, WARM } from './world.js';
import { C } from './look.js';

const SPEED = 3.2;
export const R = 0.3;

const inside = (r, x, z) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;
const areas = () => [...AREAS, ...NICHES.map(nicheArea)];
const inArea = (x, z) => areas().some((r) => inside(r, x, z));
// Moving solids (e.g. the cart) register here: objects with rect() → {x0,x1,z0,z1} or null.
export const dynamicSolids = [];
function solidAt(x, z) {
  for (const s of SOLIDS) if (x > s.x0 - R && x < s.x1 + R && z > s.z0 - R && z < s.z1 + R) return true;
  for (const d of dynamicSolids) { const s = d.rect(); if (s && x > s.x0 - R && x < s.x1 + R && z > s.z0 - R && z < s.z1 + R) return true; }
  return false;
}
// Tam's whole body (radius R) must be on walking surface, and clear of solids.
export function walkable(x, z) {
  const d = R * 0.7071;
  return inArea(x, z) && inArea(x + R, z) && inArea(x - R, z) && inArea(x, z + R) && inArea(x, z - R)
    && inArea(x + d, z + d) && inArea(x + d, z - d) && inArea(x - d, z + d) && inArea(x - d, z - d) && !solidAt(x, z);
}

export function createTam(scene) {
  const mesh = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(R, 0.8, 4, 10), mat(C.tam));
  body.position.y = 0.7;
  mesh.add(body);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), mat(C.dark));
  nose.position.set(0.28, 1.0, 0);
  mesh.add(nose);
  // Lantern carried at the side (shown once taken). Its flame leans when a gust is coming.
  const lantern = new THREE.Group();
  lantern.position.set(0.1, 0.75, 0.38);
  lantern.add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.26, 0.2), mat(C.lantern)));
  const flame = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.18, 0.07), new THREE.MeshBasicMaterial({ color: WARM }));
  flame.position.y = 0.2;
  lantern.add(flame);
  lantern.visible = false;
  mesh.add(lantern);
  scene.add(mesh);

  const tam = {
    mesh, lantern, flame, pos: new THREE.Vector2(TAM_START.x, TAM_START.z),
    frozen: false,      // true while holding the lever or being blown back
    holding: false,     // holding the east lever
    blownBack: false,
    // 4.3 anticipation: every important action is preceded by a visible gesture of at least half a second.
    gesture: null,      // { kind: 'reach', t, dur, then }
    raiseT: 0,          // seconds left with the lantern raised (signal)
    WINDUP: 0.5,
    startGesture(kind, then, face) {
      if (tam.gesture) return false;
      if (face) mesh.rotation.y = Math.atan2(-(face.z - tam.pos.y), face.x - tam.pos.x);
      tam.gesture = { kind, t: 0, dur: tam.WINDUP, then, fresh: true };
      return true;
    },
    offWalk: 0,         // frames spent outside walkable space (should stay 0)
    walkable,
    move(dir, dt) {
      if (dir.lengthSq() === 0) return;
      dir.normalize().multiplyScalar(SPEED * dt);
      const p = tam.pos;
      mesh.rotation.y = Math.atan2(-dir.y, dir.x);
      // If someone stepped into Tam (the keeper on his rail), let him walk out of it.
      if (!walkable(p.x, p.y)) { p.add(dir); return; }
      if (walkable(p.x + dir.x, p.y + dir.y)) { p.add(dir); return; }
      if (walkable(p.x + dir.x, p.y) && Math.abs(dir.x) > 1e-6) { p.x += dir.x; return; }
      if (walkable(p.x, p.y + dir.y) && Math.abs(dir.y) > 1e-6) { p.y += dir.y; return; }
      // Blocked head-on by something small (a post): step sideways toward the nearer side that is clear within 0.6 m.
      // Against a long wall neither side clears, so Tam just stops.
      const n = dir.clone().normalize(), side = new THREE.Vector2(-n.y, n.x), len = dir.length();
      for (let k = 0.1; k <= 0.61; k += 0.1) {
        for (const sg of [1, -1]) {
          const sx = p.x + side.x * k * sg, sz = p.y + side.y * k * sg;
          if (walkable(sx, sz) && walkable(sx + dir.x * 4, sz + dir.y * 4)) {
            const nx = p.x + side.x * len * sg, nz = p.y + side.y * len * sg;
            if (walkable(nx, nz)) { p.set(nx, nz); }
            return;
          }
        }
      }
    },
    update(dt, input, bridge, windIntensity = 0) {
      if (tam.gesture && tam.blownBack) tam.gesture = null;
      if (tam.gesture) {
        const g = tam.gesture;
        // Count from the next frame: the frame that started it already spent its dt before the key press,
        // so counting it would shorten the gesture by one frame (noticeable at low frame rates).
        if (g.fresh) g.fresh = false; else g.t += dt;
        if (g.t >= g.dur) { tam.gesture = null; g.then && g.then(); }
      }
      // Pose: lean forward and dip while reaching; spring back after.
      const reach = tam.gesture ? Math.sin(Math.min(1, tam.gesture.t / tam.gesture.dur) * Math.PI / 2) : 0;
      body.rotation.z += (-0.45 * reach - body.rotation.z) * Math.min(1, dt * 14);
      body.scale.y += ((1 - 0.15 * reach) - body.scale.y) * Math.min(1, dt * 14);
      // Signal: the lantern (or the hand) goes up before the first beat and stays up through the beats.
      tam.raiseT = Math.max(0, tam.raiseT - dt);
      const ly = tam.raiseT > 0 ? 1.55 : 0.75;
      lantern.position.y += (ly - lantern.position.y) * Math.min(1, dt * 10);
      if (!tam.frozen && !tam.gesture) {
        const d = new THREE.Vector2(
          (input.isDown('ArrowRight') ? 1 : 0) - (input.isDown('ArrowLeft') ? 1 : 0),
          (input.isDown('ArrowDown') ? 1 : 0) - (input.isDown('ArrowUp') ? 1 : 0),
        );
        tam.move(d, dt);
      }
      if (!tam.blownBack && !walkable(tam.pos.x, tam.pos.y)) tam.offWalk++;
      const onDeck = tam.pos.x > BRIDGE.x0 && tam.pos.x < BRIDGE.x1;
      if (!tam.blownBack) mesh.position.set(tam.pos.x, onDeck ? bridge.heightAt(tam.pos.x) : 1.0, tam.pos.y);
      // Wind lean of the flame (always toward +z, the downwind side), in Tam's local frame.
      const lean = windIntensity * 0.9;
      flame.rotation.set(Math.cos(mesh.rotation.y) * lean, 0, Math.sin(mesh.rotation.y) * lean);
    },
  };
  return tam;
}
