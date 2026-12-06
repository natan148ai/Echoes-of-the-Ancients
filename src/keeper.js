import * as THREE from 'three';
import { mat, box } from './world.js';
import { C } from './look.js';
import { WEST_LEVER, RAIL_NICHE } from './layout.js';

// The keeper only ever moves along this fixed rail. Stations: pavilion, middle niche, house door.
const NX = RAIL_NICHE.x;
const RAIL = [
  [-13.9, -0.5], [-11.5, -0.5], [NX - 0.4, -0.5], [NX, -1.6],   // pavilion → niche
  [NX + 0.4, -0.5], [11.5, -0.5], [14.4, -0.5], [14.4, 1.5], [16.4, 1.5],   // niche → door (south face of the house)
].map(([x, z]) => new THREE.Vector2(x, z));
const SEG = RAIL.slice(1).map((p, i) => p.distanceTo(RAIL[i]));
const ARC = SEG.reduce((a, l) => (a.push(a[a.length - 1] + l), a), [0]);
export const STATIONS = { pavilion: 0, niche: ARC[3], door: ARC[ARC.length - 1] };
const SHELTERS = [STATIONS.pavilion, STATIONS.niche, STATIONS.door];
const SPEED = 4.4;   // fast enough to reach the door inside one lull, with the signal and his half-second set-off

function pointAt(s) {
  for (let i = 0; i < SEG.length; i++) {
    if (s <= ARC[i + 1] || i === SEG.length - 1) return new THREE.Vector2().lerpVectors(RAIL[i], RAIL[i + 1], Math.min(1, (s - ARC[i]) / SEG[i]));
  }
}

export function createKeeper(scene) {
  const mesh = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.5, 0.5), mat(C.keeper));
  body.position.y = 0.75;
  mesh.add(body);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), mat(C.skin));
  head.position.y = 1.75;
  mesh.add(head);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.1), mat(C.dark));
  nose.position.set(0.24, 1.75, 0);
  mesh.add(nose);
  const shoulder = new THREE.Group();          // arm used for the raised-hand answer
  shoulder.position.set(0, 1.35, 0.33);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.8, 0.16), mat(C.keeper));
  arm.position.y = -0.4;
  shoulder.add(arm);
  mesh.add(shoulder);
  scene.add(mesh);

  // His lever by the pavilion, and the other arm that holds it (drawn shoulder → grip in world space).
  scene.add(box(0.4, 0.6, 0.4, C.leverBase, WEST_LEVER.x, 1.3, WEST_LEVER.z));
  const leverPivot = new THREE.Group();
  leverPivot.position.set(WEST_LEVER.x, 1.6, WEST_LEVER.z);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.1, 0.1), mat(C.leverHandle));
  handle.position.y = 0.55;
  leverPivot.add(handle);
  scene.add(leverPivot);
  const otherArm = new THREE.Group();
  const otherArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 1), mat(C.keeper));
  otherArmMesh.position.z = 0.5;
  otherArm.add(otherArmMesh);
  scene.add(otherArm);
  const otherShoulderLocal = new THREE.Vector3(0, 1.35, -0.33);
  const grip = new THREE.Vector3(), otherShoulder = new THREE.Vector3();

  const keeper = {
    mesh, shoulder,
    s: STATIONS.pavilion,
    target: STATIONS.pavilion,
    state: 'holding',      // holding (his lever, at the pavilion) | waiting | walking | stopped | arrived | entering | inside
    grip, otherShoulder, leverPivot,
    onThreshold: null,     // called once when he crosses the doorway
    handT: 0,              // seconds left with the hand raised
    get pos() { return pointAt(keeper.s); },
    // Solid footprint (Tam can't walk through him). Gone once he is inside.
    rect() { if (keeper.state === 'inside' || keeper.state === 'entering') return null; const p = pointAt(keeper.s); return { x0: p.x - 0.3, x1: p.x + 0.3, z0: p.y - 0.25, z1: p.y + 0.25 }; },
    // Heard the signal: raise a hand; set off if the bridge is held.
    answer(bridge) {
      if (keeper.state === 'inside') return;
      keeper.handT = 1.4;
      if (bridge.held) keeper.go();
    },
    // Lets go of his lever: from now on he is alone on the far side, waiting for a signal.
    release() { if (keeper.state === 'holding') keeper.state = 'waiting'; },
    // Head for the door (from wherever he waits on the rail).
    go() {
      // Anticipation: he turns to the door and leans forward for half a second before he walks.
      if (keeper.state === 'waiting' || keeper.state === 'stopped') { keeper.resume = keeper.state; keeper.state = 'readying'; keeper.readyT = 0; }
    },
    // Gust coming (or bridge let go): duck into the nearest shelter point and stop.
    takeCover() {
      let best = SHELTERS[0];
      for (const s of SHELTERS) if (Math.abs(s - keeper.s) < Math.abs(best - keeper.s)) best = s;
      keeper.target = best; keeper.state = 'walking'; keeper.coverPending = true;
    },
    update(dt, wind, bridge, tam) {
      if (keeper.state === 'readying') {
        keeper.readyT += dt;
        mesh.rotation.z = -0.25 * Math.min(1, keeper.readyT / 0.25);
        if (wind.phase !== 'lull' || !bridge.held) { keeper.state = keeper.resume; mesh.rotation.z = 0; }
        else if (keeper.readyT >= 0.5) { keeper.state = 'walking'; keeper.target = STATIONS.door; mesh.rotation.z = 0; }
      }
      if (keeper.state === 'walking') {
        const danger = wind.phase !== 'lull' || !bridge.held;
        if (danger && !keeper.coverPending && keeper.target === STATIONS.door) keeper.takeCover();
        const d = keeper.target - keeper.s;
        const step = Math.sign(d) * Math.min(Math.abs(d), SPEED * dt);
        keeper.s += step;
        if (Math.abs(step) > 1e-4) {
          const a = pointAt(keeper.s - Math.sign(d) * 0.01), b = pointAt(keeper.s);
          mesh.rotation.y = Math.atan2(-(b.y - a.y), b.x - a.x);
        }
        if (keeper.s === keeper.target) {
          const atDoor = keeper.target === STATIONS.door;
          keeper.state = atDoor ? 'arrived' : keeper.coverPending ? 'stopped' : 'waiting';
          keeper.coverPending = false;
        }
      }
      if (keeper.state === 'stopped' || keeper.state === 'waiting' || keeper.state === 'holding') {
        // Look at the player.
        const p = keeper.pos;
        const want = Math.atan2(-(tam.pos.y - p.y), tam.pos.x - p.x);
        let diff = want - mesh.rotation.y;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        mesh.rotation.y += diff * Math.min(1, dt * 6);
      }
      if (keeper.state !== 'holding') otherArm.visible = false;
      if (keeper.state === 'arrived') { keeper.state = 'entering'; keeper.enterX = 0; }
      if (keeper.state === 'entering') {
        // Step north through the door (south face of the house, z = 1.0) and disappear inside.
        keeper.enterX += 1.6 * dt;
        mesh.rotation.y = Math.PI / 2;
        const z = 1.5 - keeper.enterX;
        if (z <= 1.0 && !keeper.crossed) { keeper.crossed = true; keeper.onThreshold && keeper.onThreshold(); }
        if (z <= 0.4) { keeper.state = 'inside'; mesh.visible = false; }
        mesh.position.set(16.4, 1.0, z);
        return;
      }
      if (keeper.state === 'inside') return;
      keeper.handT = Math.max(0, keeper.handT - dt);
      const armTarget = keeper.handT > 0 ? -2.9 : 0;
      shoulder.rotation.x += (armTarget - shoulder.rotation.x) * Math.min(1, dt * 12);
      const p = keeper.pos;
      mesh.position.set(p.x, bridge.heightAt(p.x), p.y);
      // Lever: pulled over while he holds it; his other arm reaches from shoulder to grip.
      const holding = keeper.state === 'holding';
      const lt = holding ? 0.7 : -0.4;
      leverPivot.rotation.z += (lt - leverPivot.rotation.z) * Math.min(1, dt * 8);
      grip.set(WEST_LEVER.x - Math.sin(leverPivot.rotation.z) * 1.05, 1.6 + Math.cos(leverPivot.rotation.z) * 1.05, WEST_LEVER.z);
      mesh.updateMatrixWorld();
      otherShoulder.copy(otherShoulderLocal).applyMatrix4(mesh.matrixWorld);
      otherArm.visible = holding;
      if (holding) {
        otherArm.position.copy(otherShoulder);
        otherArm.lookAt(grip);
        otherArm.scale.z = otherShoulder.distanceTo(grip);
      }
    },
  };
  return keeper;
}
