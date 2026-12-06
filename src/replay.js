import * as THREE from 'three';
import { box, mat, WARM } from './world.js';
import { C } from './look.js';
import { BRIDGE } from './layout.js';

// 4.4 Replay hints: small things a second play-through can find.
// - In the opening the keeper's taps are already heard (quietly) and seen far off across the river.
// - Two hidden details answer the signal: a bird on a lane roof flies off; a dark lane window lights up.
// - If the baker was signalled, his hum joins the closing tune.
// - If Tam was never blown back on the bridge, a small "clean crossing" card shows at the end.
export const BIRD = { x: -24.2, y: 1.82, z: 17.9 };
export const LANE_WINDOW = { x: -29.0, y: 1.3, z: 18.52 };
const HEAR = 6;   // metres: how close Tam must be for the hidden details to answer

export function createReplay(scene) {
  // Bird: a small body with two wings, sitting on the roof edge above the lane.
  const bird = new THREE.Group();
  bird.add(box(0.28, 0.18, 0.18, C.keeper, 0, 0.09, 0));
  const wings = [-1, 1].map((s) => { const w = box(0.18, 0.04, 0.22, C.keeper, 0, 0.16, s * 0.18); bird.add(w); return w; });
  bird.position.set(BIRD.x, BIRD.y, BIRD.z);
  scene.add(bird);
  // Lane window: dark until a signal is given nearby.
  const winMat = new THREE.MeshBasicMaterial({ color: 0x2b313a });
  const win = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.35, 0.04), winMat);
  win.position.set(LANE_WINDOW.x, LANE_WINDOW.y, LANE_WINDOW.z);
  scene.add(win);
  // End card.
  const card = document.createElement('div');
  card.id = 'card';
  card.style.cssText = 'position:fixed;left:50%;bottom:16%;transform:translateX(-50%);padding:8px 18px;border-radius:14px;font:600 20px system-ui,sans-serif;color:#2B313A;background:#F3E6C8;display:none;pointer-events:none;z-index:6;letter-spacing:.04em';
  card.textContent = 'clean crossing';
  document.body.appendChild(card);

  const r = {
    bird, win, card,
    seen: { birdFlew: false, windowLit: false, bakerJoined: false, cleanCard: false, farTaps: 0 },
    bridgeHits: 0, lastHits: 0, flyT: 0, openingT: 0, cardT: -1,
    // A signal finished at Tam's position.
    heard(tam) {
      const near = (p) => Math.hypot(tam.pos.x - p.x, tam.pos.y - p.z) < HEAR;
      if (!r.seen.birdFlew && near(BIRD)) { r.seen.birdFlew = true; r.flyT = 0; }
      if (!r.seen.windowLit && near(LANE_WINDOW)) { r.seen.windowLit = true; winMat.color.set(WARM); }
    },
    // The closing tune starts.
    ending(baker, audio) {
      if (baker.hums > 0) { r.seen.bakerJoined = true; setTimeout(() => audio.hum(), 1500); setTimeout(() => audio.hum(), 3300); }
      if (r.bridgeHits === 0) r.cardT = 0;
    },
    update(dt, { tam, wind, keeper, signal, story }) {
      // Knock-backs that happen on the bridge deck.
      if (wind.hits > r.lastHits && tam.pos.x > BRIDGE.x0 - 0.5 && tam.pos.x < BRIDGE.x1 + 0.5) r.bridgeHits += wind.hits - r.lastHits;
      r.lastHits = wind.hits;
      // Opening: before the lantern is taken, the keeper's taps come quietly across the river every 8.5 s.
      if (!story.lanternTaken) {
        r.openingT += dt;
        if (r.openingT >= 8.5) { r.openingT = 0; signal.pulse(keeper.pos.x, 1.0, keeper.pos.y, 0.05); keeper.handT = 1.8; r.seen.farTaps++; }
      }
      // Bird: flaps and rises in a widening circle, then is gone.
      if (r.seen.birdFlew && bird.visible) {
        r.flyT += dt;
        const k = r.flyT;
        bird.position.set(BIRD.x + Math.sin(k * 2) * k * 1.5, BIRD.y + k * 2.2, BIRD.z - k * 1.2);
        for (const [i, w] of wings.entries()) w.rotation.x = (i ? 1 : -1) * Math.sin(k * 22) * 0.8;
        if (k > 3) bird.visible = false;
      }
      // Card: shown 3 s into the tune, for 6 s.
      if (r.cardT >= 0) {
        r.cardT += dt;
        const show = r.cardT > 3 && r.cardT < 9;
        card.style.display = show ? 'block' : 'none';
        if (show) r.seen.cleanCard = true;
      }
    },
  };
  return r;
}
