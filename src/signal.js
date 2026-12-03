import * as THREE from 'three';

// Space: short-short-long. Each beat is a tone (Web Audio, generated) plus a ring of light at Tam's feet.
export const BEATS = [{ at: 0, len: 0.14 }, { at: 0.3, len: 0.14 }, { at: 0.6, len: 0.55 }];
const LOCK = 1.5; // seconds before the next signal can start (blocks double presses)

let ctx = null;
function tone(freq, len, when = 0, type = 'triangle', vol = 0.25) {
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    const t = ctx.currentTime + when, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.08, len / 3));
    g.gain.setValueAtTime(vol, t + len - 0.04);
    g.gain.linearRampToValueAtTime(0, t + len);
    o.connect(g).connect(ctx.destination);
    o.start(t); o.stop(t + len + 0.02);
  } catch (e) { /* no audio: the rings still show the signal */ }
}
// The signal (short-short-long) grows into a short tune.
const MELODY = [
  [659, 0.14], [659, 0.14], [523, 0.55],                 // the signal itself
  [587, 0.28], [659, 0.28], [784, 0.55], [698, 0.28], [659, 0.28], [587, 0.28], [523, 1.1],
];
function melody() {
  let at = 0;
  for (const [f, len] of MELODY) { tone(f, len, at); at += len + 0.16; }
  return at;
}
// The baker's answer: a low hum of three notes.
const HUM = [[196, 0.35], [220, 0.35], [247, 0.6]];
function hum() { let at = 0; for (const [f, len] of HUM) { tone(f, len, at, 'sine', 0.18); at += len; } }
export const audio = { tone, melody, hum, get ctx() { return ctx; } };

export function createSignal(scene) {
  const geo = new THREE.RingGeometry(0.85, 1.0, 40);
  const rings = [], farRings = [];
  const spawnRing = (list, x, y, z, long) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xf3e6c8, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y + 0.06, z);
    m.userData = { age: 0, life: long ? 1.3 : 0.7, grow: long ? 3.2 : 1.8 };
    scene.add(m); list.push(m);
  };
  const signal = {
    t: Infinity, count: 0, fired: 0, rings, farRings,
    pulses: [], keeperCount: 0,
    // Someone else (the keeper) taps the same signal at a spot in the world.
    pulse(x, y, z) { signal.pulses.push({ t: 0, fired: 0, x, y, z }); signal.keeperCount++; },
    get busy() { return signal.t < LOCK; },
    onDone: null,
    update(dt, presses, tam) {
      if (presses.includes('Space') && !signal.busy) { signal.t = 0; signal.fired = 0; signal.count++; }
      if (signal.t < LOCK) {
        const prev = signal.t;
        signal.t += dt;
        while (signal.fired < BEATS.length && signal.t >= BEATS[signal.fired].at) {
          const b = BEATS[signal.fired++];
          const long = b.len > 0.3;
          tone(long ? 523 : 659, b.len);
          spawnRing(rings, tam.pos.x, tam.mesh.position.y, tam.pos.y, long);
        }
        const end = BEATS[2].at + BEATS[2].len;
        if (prev < end && signal.t >= end && signal.onDone) signal.onDone();
      }
      for (let i = signal.pulses.length - 1; i >= 0; i--) {
        const p = signal.pulses[i];
        p.t += dt;
        while (p.fired < BEATS.length && p.t >= BEATS[p.fired].at) {
          const b = BEATS[p.fired++], long = b.len > 0.3;
          tone(long ? 523 : 659, b.len, 0, 'triangle', 0.12);
          spawnRing(farRings, p.x, p.y, p.z, long);
        }
        if (p.fired >= BEATS.length) signal.pulses.splice(i, 1);
      }
      for (const list of [rings, farRings]) {
        for (let i = list.length - 1; i >= 0; i--) {
          const r = list[i], u = r.userData;
          u.age += dt;
          const k = u.age / u.life;
          r.scale.setScalar(0.4 + k * u.grow);
          r.material.opacity = Math.max(0, 1 - k);
          if (k >= 1) { scene.remove(r); r.material.dispose(); list.splice(i, 1); }
        }
      }
    },
  };
  return signal;
}
