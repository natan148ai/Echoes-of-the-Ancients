import * as THREE from 'three';
import { CART } from './layout.js';
import { mat, box } from './world.js';
import { C } from './look.js';
import { audio } from './signal.js';

const SPEED = 1.3; // m/s, only during lulls
const HALF_W = 1.2, HALF_D = 0.9;

// The baker's cart is stuck at the alley mouth, blocking it. A plank under the stuck wheel frees it.
// Then the baker pushes it up the alley during lulls (stopping for gusts), and its lee is a moving shelter.
export function createBaker(scene, interact) {
  const path = CART.path.map(([x, z]) => new THREE.Vector2(x, z));
  const cart = new THREE.Group();
  cart.add(box(HALF_W * 2, 0.9, HALF_D * 2, C.cart, 0, 1.05, 0));
  cart.add(box(HALF_W * 2 - 0.2, 0.5, 0.15, C.load, 0, 1.75, -HALF_D + 0.1)); // load
  const wheels = [];
  for (const [x, z] of [[-HALF_W + 0.15, -0.55], [HALF_W - 0.15, -0.55], [-HALF_W + 0.15, 0.55], [HALF_W - 0.15, 0.55]]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.12, 12), mat(C.wheel));
    w.rotation.z = Math.PI / 2; w.position.set(x, 0.35 + 0.6, z);
    cart.add(w); wheels.push(w);
  }
  const stuckWheel = wheels[3]; // rear right
  stuckWheel.position.y -= 0.2; // sunk in a rut
  scene.add(cart);

  // Baker: a block figure behind the cart, with an arm to raise.
  const baker = new THREE.Group();
  baker.add(box(0.6, 1.4, 0.5, C.baker, 0, 0.7, 0));
  baker.add(box(0.4, 0.4, 0.4, C.skin, 0, 1.6, 0));
  const shoulder = new THREE.Group();
  shoulder.position.set(0.33, 1.25, 0);
  const arm = box(0.16, 0.75, 0.16, C.baker, 0, -0.37, 0);
  shoulder.add(arm);
  baker.add(shoulder);
  scene.add(baker);

  // The plank, lying by the lane.
  const plank = box(1.1, 0.08, 0.3, C.plank, CART.plank[0], 1.04, CART.plank[1]);
  scene.add(plank);

  const total = path.slice(1).reduce((a, p, i) => a + p.distanceTo(path[i]), 0);
  const st = {
    total,
    state: 'stuck',      // stuck | freeing | rolling | parked
    plank: 'ground',     // ground | carried | placed
    s: 0,                // distance along the path
    pos: path[0].clone(),
    dir: new THREE.Vector2(0, -1),
    handT: 0, hums: 0, freeT: 0,
    // Solid footprint (Tam can't pass the cart while it fills the alley).
    rect() { return { x0: st.pos.x - HALF_W, x1: st.pos.x + HALF_W, z0: st.pos.y - HALF_D, z1: st.pos.y + HALF_D }; },
    // The baker's own footprint.
    bakerRect() { const b = baker.position; return { x0: b.x - 0.3, x1: b.x + 0.3, z0: b.z - 0.25, z1: b.z + 0.25 }; },
    // Lee: the strip right behind (south of) the cart while it is in the alley.
    shelter: {
      id: 'cart',
      contains: (x, z) => st.state !== 'parked' && Math.abs(x - st.pos.x) < HALF_W - 0.05 && z >= st.pos.y + HALF_D && z <= st.pos.y + HALF_D + 1.9,
      anchor: () => st.pos.clone(),
      active: () => st.state !== 'parked',
    },
    answer(tam) {
      if (Math.hypot(tam.pos.x - baker.position.x, tam.pos.y - baker.position.z) > 12) return false;
      st.handT = 1.6; st.hums++;
      audio.hum();
      return true;
    },
    update(dt, wind, tam) {
      if (st.state === 'freeing') {
        st.freeT += dt;
        baker.rotation.z = 0.3 * Math.sin(Math.min(1, st.freeT / 0.8) * Math.PI);   // braces against the cart
        stuckWheel.position.y += (0.95 - stuckWheel.position.y) * Math.min(1, dt * 6);
        if (st.freeT > 0.8) { st.state = 'rolling'; st.braceT = 0.5; }
      }
      // Anticipation: before each push (first one and after every gust) the baker leans back for half a second.
      if (st.state === 'rolling' && wind.phase !== 'lull') st.braceT = 0;
      if (st.state === 'rolling' && wind.phase === 'lull' && (st.braceT || 0) < 0.5) {
        st.braceT = st.braceT ? st.braceT + dt : 1e-6;   // first lull frame only starts the brace (full 0.5 s at any frame rate)
        baker.rotation.z = 0.3 * Math.sin(Math.min(1, st.braceT / 0.5) * Math.PI);
      } else if (st.state === 'rolling' && wind.phase === 'lull') {
        st.s = Math.min(st.s, st.total);
        st.s += SPEED * dt;
        let s = st.s, i = 0;
        while (i < path.length - 2 && s > path[i].distanceTo(path[i + 1])) { s -= path[i].distanceTo(path[i + 1]); i++; }
        const seg = path[i].distanceTo(path[i + 1]);
        st.dir.subVectors(path[i + 1], path[i]).normalize();
        st.pos.lerpVectors(path[i], path[i + 1], Math.min(1, s / seg));
        if (i === path.length - 2 && s >= seg) st.state = 'parked';
        for (const w of wheels) w.rotation.x += dt * SPEED / 0.35;
      }
      cart.position.set(st.pos.x, 0, st.pos.y);
      if (st.plank === 'placed') plank.position.set(st.pos.x + HALF_W - 0.15, 1.04, st.pos.y + 0.75);
      if (st.plank === 'carried') { plank.position.set(tam.pos.x, 1.9, tam.pos.y); plank.rotation.y = tam.mesh.rotation.y; }
      // Baker stands behind the cart (opposite its direction of travel), facing it — or faces Tam when answering.
      const bx = st.pos.x - st.dir.x * 1.45 - 0.85 * (st.dir.y !== 0 ? 1 : 0), bz = st.pos.y - st.dir.y * 1.45;
      baker.position.set(bx, 1.0, bz);
      const look = st.handT > 0 ? Math.atan2(-(tam.pos.y - bz), tam.pos.x - bx) : Math.atan2(-st.dir.y, st.dir.x);
      baker.rotation.y = look;
      st.handT = Math.max(0, st.handT - dt);
      shoulder.rotation.x += ((st.handT > 0 ? -2.9 : 0) - shoulder.rotation.x) * Math.min(1, dt * 12);
      // While stuck, the baker strains against it.
      if (st.state === 'stuck') cart.position.z += Math.sin(performance.now() / 120) * 0.02;
    },
    // Test helper: jump to the end (cart parked in the doorway).
    finish() { st.plank = 'placed'; st.state = 'rolling'; st.braceT = 0.5; st.s = 1e3; st.update(0, { phase: 'lull' }, { pos: new THREE.Vector2(), mesh: { rotation: { y: 0 } } }); },
    mesh: { cart, baker, plank, shoulder, stuckWheel },
  };

  const wheelPos = () => new THREE.Vector3(st.pos.x + HALF_W - 0.15, 1.0, st.pos.y + HALF_D);
  interact.add({ id: 'plank', label: 'take', reach: 1.4, pos: () => plank.position, available: () => st.plank === 'ground', act: () => { st.plank = 'carried'; } });
  interact.add({
    id: 'wheel', label: 'place plank', reach: 1.5, pos: wheelPos,
    available: () => st.plank === 'carried' && st.state === 'stuck',
    act: () => { st.plank = 'placed'; plank.rotation.y = Math.PI / 2; st.state = 'freeing'; st.freeT = 0; },
  });
  st.wheelPos = wheelPos;
  return st;
}
