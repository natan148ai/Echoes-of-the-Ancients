import * as THREE from 'three';
import { mat, GREY } from './world.js';

// The keeper only ever moves along this fixed rail. Stations: pavilion, middle niche, house door.
const RAIL = [
  [-13.9, -0.5], [-11.5, -0.5], [-0.4, -0.5], [0, -1.6],   // pavilion → niche
  [0.4, -0.5], [11.5, -0.5], [14.9, -0.5], [14.9, -1.0],   // niche → door
].map(([x, z]) => new THREE.Vector2(x, z));
const SEG = RAIL.slice(1).map((p, i) => p.distanceTo(RAIL[i]));
const ARC = SEG.reduce((a, l) => (a.push(a[a.length - 1] + l), a), [0]);
export const STATIONS = { pavilion: 0, niche: ARC[3], door: ARC[ARC.length - 1] };
const SHELTERS = [STATIONS.pavilion, STATIONS.niche, STATIONS.door];
const SPEED = 3.0;

function pointAt(s) {
  for (let i = 0; i < SEG.length; i++) {
    if (s <= ARC[i + 1] || i === SEG.length - 1) return new THREE.Vector2().lerpVectors(RAIL[i], RAIL[i + 1], Math.min(1, (s - ARC[i]) / SEG[i]));
  }
}

export function createKeeper(scene) {
  const mesh = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.5, 0.5), mat(GREY.dark));
  body.position.y = 0.75;
  mesh.add(body);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), mat(GREY.mid));
  head.position.y = 1.75;
  mesh.add(head);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.1), mat(GREY.night));
  nose.position.set(0.24, 1.75, 0);
  mesh.add(nose);
  const shoulder = new THREE.Group();          // arm used for the raised-hand answer
  shoulder.position.set(0, 1.35, 0.33);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.8, 0.16), mat(GREY.mid));
  arm.position.y = -0.4;
  shoulder.add(arm);
  mesh.add(shoulder);
  scene.add(mesh);

  const keeper = {
    mesh, shoulder,
    s: STATIONS.pavilion,
    target: STATIONS.pavilion,
    state: 'waiting',      // waiting | walking | stopped | arrived | inside
    handT: 0,              // seconds left with the hand raised
    get pos() { return pointAt(keeper.s); },
    // Heard the signal: raise a hand; set off if the bridge is held.
    answer(bridge) {
      if (keeper.state === 'inside') return;
      keeper.handT = 1.4;
      if (bridge.held) keeper.go();
    },
    // Head for the door (from wherever he waits on the rail).
    go() {
      if (keeper.state === 'waiting' || keeper.state === 'stopped') { keeper.state = 'walking'; keeper.target = STATIONS.door; }
    },
    // Gust coming (or bridge let go): duck into the nearest shelter point and stop.
    takeCover() {
      let best = SHELTERS[0];
      for (const s of SHELTERS) if (Math.abs(s - keeper.s) < Math.abs(best - keeper.s)) best = s;
      keeper.target = best; keeper.state = 'walking'; keeper.coverPending = true;
    },
    update(dt, wind, bridge, tam) {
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
          if (keeper.coverPending) { keeper.state = 'stopped'; keeper.coverPending = false; }
          else keeper.state = keeper.target === STATIONS.door ? 'arrived' : 'waiting';
        }
      }
      if (keeper.state === 'stopped' || keeper.state === 'waiting') {
        // Look at the player.
        const p = keeper.pos;
        const want = Math.atan2(-(tam.pos.y - p.y), tam.pos.x - p.x);
        let diff = want - mesh.rotation.y;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        mesh.rotation.y += diff * Math.min(1, dt * 6);
      }
      keeper.handT = Math.max(0, keeper.handT - dt);
      const armTarget = keeper.handT > 0 ? -2.9 : 0;
      shoulder.rotation.x += (armTarget - shoulder.rotation.x) * Math.min(1, dt * 12);
      const p = keeper.pos;
      mesh.position.set(p.x, bridge.heightAt(p.x), p.y);
    },
  };
  return keeper;
}
