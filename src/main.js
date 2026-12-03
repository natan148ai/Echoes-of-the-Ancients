import * as THREE from 'three';
import { createCamera } from './camera.js';
import { PLAY_BOUNDS } from './layout.js';
import { buildWorld } from './world.js';
import { createBridge } from './bridge.js';
import { createPerf } from './perf.js';
import { input } from './input.js';
import { createTam } from './tam.js';
import { createWind } from './wind.js';
import { createLever } from './lever.js';
import { createKeeper } from './keeper.js';
import { createSignal, audio } from './signal.js';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setClearColor(0x2b313a);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = createCamera();
const world = buildWorld(scene);
const bridge = createBridge(scene);

const tam = createTam(scene);
const wind = createWind(scene);
const lever = createLever(scene);
const keeper = createKeeper(scene);
const signal = createSignal(scene);
signal.onDone = () => keeper.answer(bridge);
const ending = { melodyAt: null, crossedAt: null };
keeper.onThreshold = () => {
  ending.crossedAt = game.time;
  audio.melody();
  ending.melodyAt = game.time;
};
const perf = createPerf(renderer, camera);
if (perf.stressMesh) scene.add(perf.stressMesh);

function resize() {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.fit(window.innerWidth / window.innerHeight);
}
window.addEventListener('resize', resize);
resize();

const game = { renderer, scene, camera, world, bridge, tam, wind, lever, keeper, signal, ending, perf, frames: 0, time: 0,
  bounds: PLAY_BOUNDS,
  project: (p) => { const v = new THREE.Vector3(...p).project(camera); return [v.x, v.y]; },
};
window.__game = game;

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.1);
  game.time += dt;
  const presses = input.take();
  lever.update(dt, presses, tam, bridge);
  bridge.update(dt, game.time);
  wind.update(dt, tam, bridge);
  tam.update(dt, input, bridge);
  keeper.update(dt, wind, bridge, tam);
  signal.update(dt, presses, tam);
  renderer.render(scene, camera);
  perf.frame();
  game.frames++;
  window.__frames = game.frames;
});
