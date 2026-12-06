import * as THREE from 'three';
import { BRIDGE, NICHES, EXPOSED } from './layout.js';
import { mat } from './world.js';
import { C } from './look.js';

// Fixed gust pattern: lull → warning (1.25 s) → gust (1.25 s), repeating. Wind blows from the north (toward +z).
export const PATTERN = { lull: 6.0, warn: 1.25, gust: 1.25 };
const CYCLE = PATTERN.lull + PATTERN.warn + PATTERN.gust;
const BLOWN_TIME = 0.75; // seconds to carry Tam back to shelter (< 1 s)

const inside = (r, x, z) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;
export const inNiche = (x, z) => NICHES.some((n) => Math.abs(x - n.x) < n.halfLen && z < -BRIDGE.halfWidth + 0.15);

// Extra shelters inside exposed ground: objects with contains(x, z) and, if they move, anchor() → Vector2.
export const shelters = [];

export function shelterAt(x, z) {
  if (inNiche(x, z)) return { id: 'niche' };
  for (const s of shelters) if (s.contains(x, z)) return s;
  if (!EXPOSED.some((r) => inside(r, x, z))) return { id: 'ground' };
  return null;
}
export const inShelter = (x, z) => !!shelterAt(x, z);

export function createWind(scene) {
  // Cue 1: ribbons on posts (bridge ends, niches, lane, alley).
  const ribbons = [];
  const posts = [[BRIDGE.x0, -BRIDGE.halfWidth - 0.1], [BRIDGE.x1, -BRIDGE.halfWidth - 0.1], ...NICHES.map((n) => [n.x + n.halfLen + 0.1, -BRIDGE.halfWidth - 0.2]), [-29, 18.6], [-18.6, 12]];
  for (const [x, z] of posts) {
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.4, 0.08), mat(C.post));
    pole.position.set(x, 2.6, z);
    scene.add(pole);
    const pivot = new THREE.Group();
    pivot.position.set(x, 3.2, z);
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 1.1), mat(C.ribbon));
    rib.position.z = 0.55;
    pivot.add(rib);
    scene.add(pivot);
    ribbons.push(pivot);
  }
  // Cue 2: leaves streaming toward the camera over the whole map.
  const N = 120;
  const leaves = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.03, 0.1), mat(C.leaf), N);
  const seeds = Array.from({ length: N }, () => ({ x: -38 + Math.random() * 58, y: 1.4 + Math.random() * 2.5, z: -6 + Math.random() * 32, s: 0.7 + Math.random() * 0.6 }));
  scene.add(leaves);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();

  const wind = {
    pattern: PATTERN,
    enabled: false,     // calm until the lantern is taken
    t: 0,               // time within the cycle
    phase: 'lull',
    intensity: 0,       // 0..1 visual strength
    blown: null,        // active knock-back animation
    last: { pos: new THREE.Vector2(), ref: null, offset: new THREE.Vector2() },
    trail: [],          // where Tam walked since leaving shelter: the way back follows it (never over walls)
    hits: 0,
    get timeToGust() { return wind.phase === 'gust' ? 0 : PATTERN.lull + PATTERN.warn - wind.t; },
    get lastShelter() { return wind.shelterPoint(); },
    // Start the cycle so that the first warning begins `warnIn` seconds from now.
    start(warnIn) { wind.enabled = true; wind.t = Math.max(0, PATTERN.lull - warnIn); },
    shelterPoint() {
      const L = wind.last;
      // A moving shelter (the cart) is followed while it is still in use; otherwise go to the last sheltered spot.
      return L.ref && L.ref.anchor && (!L.ref.active || L.ref.active()) ? L.ref.anchor().add(L.offset) : L.pos.clone();
    },

    update(dt, tam) {
      if (wind.enabled) wind.t = (wind.t + dt) % CYCLE;
      const t = wind.t;
      if (!wind.enabled) { wind.phase = 'lull'; wind.intensity = 0; }
      else if (t < PATTERN.lull) { wind.phase = 'lull'; wind.intensity = 0; }
      else if (t < PATTERN.lull + PATTERN.warn) { wind.phase = 'warn'; wind.intensity = 0.15 + 0.35 * ((t - PATTERN.lull) / PATTERN.warn); }
      else { wind.phase = 'gust'; const g = (t - PATTERN.lull - PATTERN.warn) / PATTERN.gust; wind.intensity = 0.5 + 0.5 * Math.sin(g * Math.PI); }

      // Shelter bookkeeping and knock-back.
      const p = tam.pos;
      if (!wind.blown) {
        const s = shelterAt(p.x, p.y);
        if (s) {
          wind.last.ref = s.anchor ? s : null;
          if (s.anchor) wind.last.offset.copy(p).sub(s.anchor());
          wind.last.pos.copy(p);
          wind.trail.length = 0;
        } else if (!wind.trail.length || wind.trail[wind.trail.length - 1].distanceTo(p) > 0.15) wind.trail.push(p.clone());
      }
      if (!wind.blown && wind.phase === 'gust' && !tam.holding && !inShelter(p.x, p.y)) {
        // Path home: back along the trail, then to the shelter point (for the cart, where its lee is now).
        const path = [p.clone(), ...wind.trail.slice().reverse()];
        wind.blown = { path, t: 0, startedAt: performance.now() };
        tam.frozen = true; tam.blownBack = true;
        wind.hits++;
      }
      if (wind.blown) {
        const b = wind.blown;
        b.t = Math.min(1, b.t + dt / BLOWN_TIME);
        const pts = [...b.path, wind.shelterPoint()];
        const lens = pts.slice(1).map((q, i) => q.distanceTo(pts[i]));
        const total = lens.reduce((a, l) => a + l, 0) || 1;
        let d = (b.t * b.t * (3 - 2 * b.t)) * total, i = 0;
        while (i < lens.length - 1 && d > lens[i]) { d -= lens[i]; i++; }
        p.lerpVectors(pts[i], pts[i + 1], lens[i] ? Math.min(1, d / lens[i]) : 1);
        // Carried by the wind: a hop and a tumble.
        tam.mesh.position.set(p.x, 1.0 + Math.sin(b.t * Math.PI) * 1.2, p.y);
        tam.mesh.rotation.z = Math.sin(b.t * Math.PI) * 0.8;
        if (b.t >= 1) { wind.trail.length = 0; wind.blown = null; tam.frozen = tam.holding; tam.blownBack = false; tam.mesh.rotation.z = 0; wind.lastReturnMs = performance.now() - b.startedAt; }
      }

      // Cues.
      const now = performance.now() / 1000;
      for (let i = 0; i < ribbons.length; i++) {
        const f = Math.sin(now * (6 + 14 * wind.intensity) + i) * (0.1 + 0.5 * wind.intensity);
        ribbons[i].rotation.x = -1.35 + 1.25 * wind.intensity + f * 0.3;
        ribbons[i].rotation.y = f * 0.5;
      }
      leaves.visible = wind.intensity > 0;
      if (leaves.visible) {
        for (let i = 0; i < N; i++) {
          const s = seeds[i];
          s.z += dt * s.s * 14 * wind.intensity;
          if (s.z > 26) s.z -= 32;
          e.set(now * 3 * s.s, now * 2 + i, 0);
          m4.compose(new THREE.Vector3(s.x, s.y + Math.sin(now * 4 + i) * 0.2, s.z), q.setFromEuler(e), new THREE.Vector3(1, 1, 1));
          leaves.setMatrixAt(i, m4);
        }
        leaves.instanceMatrix.needsUpdate = true;
      }
    },
  };
  return wind;
}
