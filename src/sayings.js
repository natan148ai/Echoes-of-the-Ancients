import * as THREE from 'three';
import { look, C } from './look.js';
import { BRIDGE, NICHES } from './layout.js';

// 4.5 Three short sayings carved into the bridge stones: the stone floors of the two niches, and a flat stone
// set into the ground at the east end of the bridge. All lie flat, so the high camera reads them. Universal wording, no sources.
export const SAYINGS = [
  'Look twice, then help.',
  'Hold steady for someone.',
  'A light is for sharing.',
];

function carved(text, w, h) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = Math.round(512 * h / w);
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = Math.round(c.height * 0.55);
  do { g.font = `700 ${size}px Georgia, 'Times New Roman', serif`; size -= 2; } while (g.measureText(text).width > c.width * 0.9);
  g.fillText(text, c.width / 2, c.height / 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  // Carved letters: a darker tone of the stone, warm once colour returns.
  const m = look.material(C.carve);
  m.map = tex; m.transparent = true; m.depthWrite = false;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  mesh.userData.saying = text;
  return mesh;
}

export function addSayings(scene) {
  const meshes = [];
  // On the stone floor of each niche, letters facing up and read from the south.
  NICHES.forEach((n, i) => {
    const m = carved(SAYINGS[i], n.halfLen * 2 - 0.1, 0.5);
    m.rotation.x = -Math.PI / 2;
    m.position.set(n.x, BRIDGE.deckY + 0.015, -BRIDGE.halfWidth - n.depth / 2 - 0.1);
    scene.add(m); meshes.push(m);
  });
  // A flat stone in the ground at the east end, letters facing up.
  const stone = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.04, 0.8), look.material(C.stone));
  stone.position.set(BRIDGE.x1 + 1.8, 1.0, -1.9);   // just north of the keeper's path, clear of the lever and the house
  scene.add(stone);
  const m = carved(SAYINGS[2], 2.4, 0.55);
  m.rotation.x = -Math.PI / 2;   // lying flat, read from the camera side (south)
  m.position.set(BRIDGE.x1 + 1.8, 1.03, -1.9);
  scene.add(m); meshes.push(m);
  // Read from far away the carving is too small, so while Tam stands on (or right by) a stone its words
  // show larger just above it, in the same carved style.
  const label = document.createElement('div');
  label.id = 'saying';
  label.style.cssText = "position:fixed;transform:translate(-50%,-100%);padding:4px 12px;border-radius:8px;font:italic 600 18px Georgia,'Times New Roman',serif;color:#F3E6C8;background:rgba(43,49,58,.72);display:none;pointer-events:none;z-index:4;white-space:nowrap";
  document.body.appendChild(label);
  const v = new THREE.Vector3();
  return {
    meshes, label, reading: null,
    update(tam, camera) {
      let near = null;
      for (const mm of meshes) if (Math.hypot(tam.pos.x - mm.position.x, tam.pos.y - mm.position.z) < 1.4) near = mm;
      this.reading = near ? near.userData.saying : null;
      if (!near) { label.style.display = 'none'; return; }
      v.copy(near.position); v.y += 1.6; v.project(camera);
      label.textContent = near.userData.saying;
      label.style.left = ((v.x + 1) / 2) * window.innerWidth + 'px';
      label.style.top = ((1 - v.y) / 2) * window.innerHeight + 'px';
      label.style.display = 'block';
    },
  };
}
