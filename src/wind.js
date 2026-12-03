import * as THREE from 'three';
import { BRIDGE, NICHE } from './layout.js';
import { mat } from './world.js';

// Fixed gust pattern: lull → warning (1.25 s) → gust (1.25 s), repeating.
export const PATTERN = { lull: 6.0, warn: 1.25, gust: 1.25 };
const CYCLE = PATTERN.lull + PATTERN.warn + PATTERN.gust;
const BLOWN_TIME = 0.75; // seconds to carry Tam back to shelter (< 1 s)

export function inShelter(x, z) {
  if (x < BRIDGE.x0 || x > BRIDGE.x1) return true;                                   // banks
  return Math.abs(x - NICHE.x) < NICHE.halfLen && z < -BRIDGE.halfWidth + 0.15;       // inside the niche
}

export function createWind(scene) {
  // Cue 1: ribbons on posts (bridge ends + niche).
  const ribbons = [];
  for (const [x, z] of [[BRIDGE.x0, -BRIDGE.halfWidth - 0.1], [BRIDGE.x1, -BRIDGE.halfWidth - 0.1], [NICHE.x + NICHE.halfLen + 0.1, -BRIDGE.halfWidth - 0.2]]) {
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.4, 0.08), mat(0x3f4a57));
    pole.position.set(x, 2.6, z);
    scene.add(pole);
    const pivot = new THREE.Group();
    pivot.position.set(x, 3.2, z);
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 1.1), mat(0xc9ced4));
    rib.position.z = 0.55;
    pivot.add(rib);
    scene.add(pivot);
    ribbons.push(pivot);
  }
  // Cue 2: leaves streaming across the river toward the camera.
  const N = 60;
  const leaves = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.03, 0.1), mat(0xc9ced4), N);
  const seeds = Array.from({ length: N }, () => ({ x: (Math.random() - 0.5) * 32, y: 1.4 + Math.random() * 2.5, z: Math.random() * 10, s: 0.7 + Math.random() * 0.6 }));
  scene.add(leaves);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();

  const wind = {
    pattern: PATTERN,
    enabled: true,
    t: 0,               // time within the cycle
    phase: 'lull',
    intensity: 0,       // 0..1 visual strength
    blown: null,        // active knock-back animation
    lastShelter: new THREE.Vector2(),
    hits: 0,
    get timeToGust() { return wind.phase === 'gust' ? 0 : PATTERN.lull + PATTERN.warn - wind.t; },

    update(dt, tam, bridge) {
      wind.t = (wind.t + dt) % CYCLE;
      const t = wind.t;
      if (!wind.enabled) { wind.phase = 'lull'; wind.intensity = 0; }
      else if (t < PATTERN.lull) { wind.phase = 'lull'; wind.intensity = 0; }
      else if (t < PATTERN.lull + PATTERN.warn) { wind.phase = 'warn'; wind.intensity = 0.15 + 0.35 * ((t - PATTERN.lull) / PATTERN.warn); }
      else { wind.phase = 'gust'; const g = (t - PATTERN.lull - PATTERN.warn) / PATTERN.gust; wind.intensity = 0.5 + 0.5 * Math.sin(g * Math.PI); }

      // Shelter bookkeeping and knock-back.
      const p = tam.pos;
      if (!wind.blown && inShelter(p.x, p.y)) wind.lastShelter.copy(p);
      if (!wind.blown && wind.phase === 'gust' && !bridge.held && !inShelter(p.x, p.y)) {
        const S = wind.lastShelter.clone();
        const W = new THREE.Vector2(S.x, THREE.MathUtils.clamp(p.y, -BRIDGE.halfWidth + 0.3, BRIDGE.halfWidth - 0.3));
        wind.blown = { path: [p.clone(), W, S], t: 0, startedAt: performance.now() };
        tam.frozen = true; tam.blownBack = true;
        wind.hits++;
      }
      if (wind.blown) {
        const b = wind.blown;
        b.t += dt / BLOWN_TIME;
        const [A, W, S] = b.path;
        const l1 = A.distanceTo(W), l2 = W.distanceTo(S), L = l1 + l2 || 1;
        const d = Math.min(1, b.t) * L;
        if (d <= l1) p.lerpVectors(A, W, l1 ? d / l1 : 1); else p.lerpVectors(W, S, l2 ? (d - l1) / l2 : 1);
        tam.mesh.rotation.z = Math.sin(Math.min(1, b.t) * Math.PI) * 0.6; // tumble
        if (b.t >= 1) { wind.blown = null; tam.frozen = false; tam.blownBack = false; tam.mesh.rotation.z = 0; wind.lastReturnMs = performance.now() - b.startedAt; }
      }

      // Cues.
      const now = performance.now() / 1000;
      for (let i = 0; i < ribbons.length; i++) {
        const f = Math.sin(now * (6 + 14 * wind.intensity) + i) * (0.1 + 0.5 * wind.intensity);
        ribbons[i].rotation.x = -1.35 + 1.25 * wind.intensity + f * 0.3;
        ribbons[i].rotation.y = f * 0.5;
      }
      leaves.visible = wind.intensity > 0;
      for (let i = 0; i < N; i++) {
        const s = seeds[i];
        s.z += dt * s.s * 14 * wind.intensity;
        if (s.z > 6) s.z -= 12;
        e.set(now * 3 * s.s, now * 2 + i, 0);
        m4.compose(new THREE.Vector3(s.x, s.y + Math.sin(now * 4 + i) * 0.2, s.z - 1), q.setFromEuler(e), new THREE.Vector3(1, 1, 1));
        leaves.setMatrixAt(i, m4);
      }
      leaves.instanceMatrix.needsUpdate = true;
    },
  };
  return wind;
}
