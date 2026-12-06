import * as THREE from 'three';
import { createCamera } from './camera.js';
import { ZONES, zoneFor, LANTERN, BRIDGE, LEVER, NICHES, HOOK, CRATE, FIRST_WARNING_AFTER } from './layout.js';
import { buildWorld, mat, WARM } from './world.js';
import { C, look, blob, updateBlobs } from './look.js';
import { createBridge } from './bridge.js';
import { createPerf } from './perf.js';
import { input } from './input.js';
import { createTam, dynamicSolids } from './tam.js';
import { createBaker } from './baker.js';
import { createWind, shelters, inShelter } from './wind.js';
import { createLever } from './lever.js';
import { createKeeper } from './keeper.js';
import { createSignal, audio } from './signal.js';
import { createReplay } from './replay.js';
import { addSayings } from './sayings.js';
import { createInteract, createObjective, createGuide, createHint } from './interact.js';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setClearColor(0x2b313a);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
// Fog and sky colour also move from grey to warm when colour returns.
const SKY = [new THREE.Color(0x2b313a), new THREE.Color(0x4f9ea3).lerp(new THREE.Color(0xf3e6c8), 0.35)];
scene.fog = new THREE.Fog(0x2b313a, 120, 190);
look.extra.push((k) => { const c = SKY[0].clone().lerp(SKY[1], k); renderer.setClearColor(c); scene.fog.color.copy(c); });
const camera = createCamera();
const world = buildWorld(scene);
const bridge = createBridge(scene);
const interact = createInteract(camera);

const tam = createTam(scene);
const wind = createWind(scene);
const lever = createLever(scene, interact);
const keeper = createKeeper(scene);
dynamicSolids.push(keeper);
const signal = createSignal(scene);
const baker = createBaker(scene, interact);
dynamicSolids.push(baker, { rect: () => baker.bakerRect() });
shelters.push(baker.shelter);
// Lee of the crate: the strip of lane just south of it.
shelters.push({ id: 'crate', contains: (x, z) => Math.abs(x - CRATE.x) < CRATE.half - 0.05 && z >= CRATE.z1 && z <= 21.5 });
// The keeper only hears the signal from the river side (river path, plaza, bridge, east bank), not from the village.
const replay = createReplay(scene);
const sayings = addSayings(scene);
signal.onDone = () => { if (['river', 'bridge'].includes(camera.zone)) keeper.answer(bridge); baker.answer(tam); replay.heard(tam); };

// --- Story state -------------------------------------------------------------
const story = { lanternTaken: false, lampHung: false };

// Opening: the lantern waits next to Tam.
const groundLantern = new THREE.Group();
groundLantern.add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.4, 0.3), mat(C.lantern)));
const glow = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 0.1), new THREE.MeshBasicMaterial({ color: WARM }));
glow.position.y = 0.3;
groundLantern.add(glow);
groundLantern.position.set(LANTERN.x, 1.2, LANTERN.z);
scene.add(groundLantern);
interact.add({
  id: 'lantern', label: 'take', reach: 1.6,
  pos: () => groundLantern.position,
  available: () => !story.lanternTaken,
  act: () => {
    story.lanternTaken = true; groundLantern.visible = false; tam.lantern.visible = true;
    wind.start(FIRST_WARNING_AFTER);
  },
});
// At the study house: hang the lantern under the dark window. The window lights; the keeper lets go of his lever.
interact.add({
  id: 'hook', label: 'hang the light', reach: 1.5,
  pos: () => new THREE.Vector3(HOOK.x, HOOK.y, HOOK.z),
  available: () => story.lanternTaken && !story.lampHung && tam.pos.x > BRIDGE.x1,
  act: () => {
    story.lampHung = true; tam.lantern.visible = false;
    groundLantern.position.set(HOOK.x, HOOK.y, HOOK.z + 0.15); groundLantern.visible = true;
    world.lightWindow();
    keeper.release();
  },
});
const objective = createObjective('Bring the light to the old house across the bridge');

const v3 = (x, z, y = 1) => new THREE.Vector3(x, y, z);
const guide = createGuide(scene, [
  { id: 'lantern', done: () => story.lanternTaken, target: () => groundLantern.position },
  { id: 'plank', done: () => baker.plank !== 'ground', target: () => baker.mesh.plank.position },
  { id: 'wheel', done: () => baker.state !== 'stuck', target: () => baker.wheelPos() },
  { id: 'alley', done: () => baker.state === 'parked' && tam.pos.y < 7, target: () => v3(baker.pos.x, baker.pos.y + 1.6) },
  { id: 'cross', done: () => tam.pos.x > BRIDGE.x1, target: () => v3(BRIDGE.x1 + 1, 0) },
  { id: 'lamp', done: () => story.lampHung, target: () => v3(HOOK.x, HOOK.z) },
  // Hold the lever and signal the keeper over: done once he sets off. While Tam holds it, the beam moves to the keeper.
  { id: 'lever', done: () => !['holding', 'waiting'].includes(keeper.state), target: () => (lever.held ? v3(keeper.pos.x, keeper.pos.y) : v3(LEVER.x, LEVER.z)) },
  { id: 'keeper', done: () => keeper.state === 'inside', target: () => v3(keeper.pos.x, keeper.pos.y) },
]);

// The first time Tam comes near the keeper, tell him once that Space is the signal.
const spaceHint = createHint(camera, 'Space · signal');
const ending = { melodyAt: null, crossedAt: null };
keeper.onThreshold = () => {
  ending.crossedAt = game.time;
  audio.melody();
  ending.melodyAt = game.time;
  objective.set('');
  look.fixAll();   // colour returns to the world
  replay.ending(baker, audio);
};
// Blob shadows under the moving figures.
const onFloor = (x, z) => (x > BRIDGE.x0 && x < BRIDGE.x1 ? bridge.heightAt(x) : 1);
blob(scene, 1.3, () => ({ x: tam.pos.x, y: onFloor(tam.pos.x, tam.pos.y), z: tam.pos.y }));
blob(scene, 1.5, () => (keeper.state === 'inside' ? null : { x: keeper.pos.x, y: onFloor(keeper.pos.x, keeper.pos.y), z: keeper.pos.y }));
blob(scene, 1.4, () => ({ x: baker.mesh.baker.position.x, y: 1, z: baker.mesh.baker.position.z }));
blob(scene, 3.4, () => ({ x: baker.pos.x, y: 1, z: baker.pos.y }));
// Sound: starts with the first key (browsers need a gesture); M toggles mute. A small corner label shows the state.
const soundTag = document.createElement('div');
soundTag.id = 'sound';
soundTag.style.cssText = 'position:fixed;right:14px;bottom:10px;font:13px system-ui,sans-serif;color:#f3e6c8;opacity:.55;pointer-events:none';
const showSound = () => { soundTag.textContent = audio.muted ? 'M · sound off' : 'M · sound on'; };
showSound(); document.body.appendChild(soundTag);
window.addEventListener('keydown', (e) => {
  try { audio.ensure(); } catch (err) { /* no audio */ }
  if (e.code === 'KeyM' && !e.repeat) { audio.setMuted(!audio.muted); showSound(); }
});
const perf = createPerf(renderer, camera);
if (perf.stressMesh) scene.add(perf.stressMesh);

function resize() {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.fit(window.innerWidth / window.innerHeight);
}
window.addEventListener('resize', resize);
resize();

const game = { renderer, scene, camera, world, bridge, tam, baker, wind, lever, keeper, signal, ending, spaceHint, perf, interact, guide, story, objective,
  frames: 0, time: 0, zones: ZONES, niches: NICHES.map((n) => n.x), inShelter,
  project: (p) => { const v = new THREE.Vector3(...p).project(camera); return [v.x, v.y]; },
  // Test/debug helper: jump the story ahead (used by the automated finish tests only).
  skipTo(stage) {
    if (!story.lanternTaken) interact.items.find((i) => i.id === 'lantern').act();
    if (stage !== 'alley') baker.finish();
    if (stage === 'bridge') tam.pos.set(BRIDGE.x0 - 1, 0);
    if (stage === 'finale') { tam.pos.set(18.3, 1.5); interact.items.find((i) => i.id === 'hook').act(); tam.pos.set(13.0, 1.4); }
    camera.setZone(zoneFor(tam.pos.x, tam.pos.y, true), true);
  },
};
game.look = look;
game.audio = audio;
game.replay = replay;
game.sayings = sayings;
// Debug/screenshot helper: show the fixed (coloured) world at once.
game.debugFixAll = () => { look.fixAll(); look.update(10); };
window.__game = game;

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.1);
  game.time += dt;
  let presses = input.take();
  if (lever.update(dt, presses, tam)) presses = presses.filter((p) => p !== 'Enter');
  if (!tam.blownBack) interact.update(presses, tam);
  bridge.held = lever.held || keeper.state === 'holding';
  bridge.update(dt, game.time);
  wind.update(dt, tam);
  baker.update(dt, wind, tam);
  tam.update(dt, input, bridge, wind.intensity);
  keeper.update(dt, wind, bridge, tam);
  // While Tam is on his side of the river, the keeper taps the signal at the start of every lull: "now you can go".
  const lullStarted = wind.enabled && wind.phase === 'lull' && game.lastPhase !== 'lull';
  game.lastPhase = wind.phase;
  if (lullStarted && keeper.state === 'holding' && tam.pos.x < BRIDGE.x1 && tam.pos.x > -21.6 && tam.pos.y < 7.6) {
    signal.pulse(keeper.pos.x, 1.0, keeper.pos.y);
    keeper.handT = 1.8;   // hand goes up half a second before his first tap
  }
  signal.update(dt, presses, tam);
  replay.update(dt, { tam, wind, keeper, signal, story });
  updateKimiScreens();
  sayings.update(tam, camera);
  audio.wind(wind.enabled ? wind.intensity : 0);
  spaceHint.update(dt, new THREE.Vector3(keeper.pos.x, 3.3, keeper.pos.y),
    keeper.state !== 'inside' && Math.hypot(tam.pos.x - keeper.pos.x, tam.pos.y - keeper.pos.y) < 7, presses.includes('Space'));
  guide.update(dt);
  camera.setZone(game.cameraLock || zoneFor(tam.pos.x, tam.pos.y, story.lanternTaken, camera.zone));
  camera.update(dt);
  look.update(dt);
  updateBlobs();
  perf.applyPending();
  renderer.render(scene, camera);
  perf.frame();
  game.frames++;
  window.__frames = game.frames;
});

// --- [kimi] hooks: start ---
import { installTitle } from './ui/title.js';
import { installEndcard } from './ui/endcard.js';

const testMode = new URLSearchParams(location.search).has('test');
if (!testMode) installTitle();
const endcard = testMode ? null : installEndcard();

function updateKimiScreens() {
  // The K3 end card carries its own clean-crossing line; avoid showing both copies.
  if (endcard && !endcard.visible && endcard.update(game)) replay.card.style.visibility = 'hidden';
}
// --- [kimi] hooks: end ---
