import * as THREE from 'three';

// Space: short-short-long. Each beat is a tone (Web Audio, generated) plus a ring of light at Tam's feet.
export const BEATS = [{ at: 0, len: 0.14 }, { at: 0.3, len: 0.14 }, { at: 0.6, len: 0.55 }];
const LOCK = 1.5; // seconds before the next signal can start (blocks double presses)
export const WINDUP = 0.5; // the hand/lantern goes up this long before the first beat (4.3)

// All sound is generated with Web Audio (no files). Everything goes through one master gain, so M mutes all of it.
let ctx = null, master = null, windBed = null;
const state = { muted: false, toneLog: 0 };
function ensure() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = state.muted ? 0 : 1; master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, len, when = 0, type = 'triangle', vol = 0.25) {
  try {
    ensure(); state.toneLog++;
    const t = ctx.currentTime + when, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.08, len / 3));
    g.gain.setValueAtTime(vol, t + len - 0.04);
    g.gain.linearRampToValueAtTime(0, t + len);
    o.connect(g).connect(master);
    o.start(t); o.stop(t + len + 0.02);
  } catch (e) { /* no audio: the rings still show the signal */ }
}
// The signal (short-short-long) grows into a short tune, in layers: the tune, a low root under each phrase,
// and a soft upper harmony that joins on the second phrase.
const MELODY = [
  [659, 0.14], [659, 0.14], [523, 0.55],                 // the signal itself
  [587, 0.28], [659, 0.28], [784, 0.55], [698, 0.28], [659, 0.28], [587, 0.28], [523, 1.1],
];
const ROOTS = [[131, 0, 1.4], [147, 1.4, 1.5], [131, 2.9, 2.2]];   // [freq, start, length]
function melody() {
  let at = 0;
  const starts = [];
  for (const [f, len] of MELODY) { tone(f, len, at); starts.push(at); at += len + 0.16; }
  for (const [f, s0, len] of ROOTS) tone(f, len, s0, 'sine', 0.16);
  for (let i = 6; i < MELODY.length; i++) tone(MELODY[i][0] * 1.25, MELODY[i][1], starts[i], 'sine', 0.08);   // a third above
  return at;
}
// The baker's answer: a low hum of three notes.
const HUM = [[196, 0.35], [220, 0.35], [247, 0.6]];
function hum() { let at = 0; for (const [f, len] of HUM) { tone(f, len, at, 'sine', 0.18); at += len; } }
// Wind: looped noise through a band-pass filter; loudness and pitch follow the gust intensity.
function wind(intensity) {
  if (!ctx) return;
  try {
    if (!windBed) {
      const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.Q.value = 0.8;
      const gain = ctx.createGain(); gain.gain.value = 0;
      src.connect(filter).connect(gain).connect(master); src.start();
      windBed = { filter, gain };
    }
    const t = ctx.currentTime;
    windBed.gain.gain.setTargetAtTime(0.015 + 0.22 * intensity, t, 0.15);
    windBed.filter.frequency.setTargetAtTime(300 + 900 * intensity, t, 0.2);
  } catch (e) { /* no audio */ }
}
function setMuted(m) {
  state.muted = m;
  if (master) master.gain.setTargetAtTime(m ? 0 : 1, ctx.currentTime, 0.05);
}
export const audio = { tone, melody, hum, wind, setMuted, ensure, state,
  get muted() { return state.muted; }, get ctx() { return ctx; }, get windGain() { return windBed ? windBed.gain.gain.value : 0; } };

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
    pulse(x, y, z, vol = 0.12) { signal.pulses.push({ t: -WINDUP, fired: 0, x, y, z, vol, fresh: true }); signal.keeperCount++; },
    get busy() { return signal.t < LOCK; },
    onDone: null,
    update(dt, presses, tam) {
      // Anticipation: Tam raises the lantern for half a second before the first beat.
      let fresh = false;
      if (presses.includes('Space') && !signal.busy) { signal.t = -WINDUP; signal.fired = 0; signal.count++; tam.raiseT = WINDUP + 1.3; fresh = true; }
      if (signal.t < LOCK) {
        const prev = signal.t;
        if (!fresh) signal.t += dt;   // the windup counts from the next frame (full 0.5 s at any frame rate)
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
        if (p.fresh) p.fresh = false; else p.t += dt;
        while (p.fired < BEATS.length && p.t >= BEATS[p.fired].at) {
          const b = BEATS[p.fired++], long = b.len > 0.3;
          tone(long ? 523 : 659, b.len, 0, 'triangle', p.vol);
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
