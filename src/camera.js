import * as THREE from 'three';
import { ZONES } from './layout.js';

const ELEVATION = THREE.MathUtils.degToRad(40);
const MARGIN = 1.04;
const BLEND = 0.8; // seconds to glide between zones

// Fixed-angle orthographic camera (~40° down, no yaw). Each zone's box is fitted fully into view at any
// aspect ratio (the long side shows extra background instead of cropping). Moving between zones glides.
export function createCamera() {
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 300);
  const dir = new THREE.Vector3(0, Math.sin(ELEVATION), Math.cos(ELEVATION));
  camera.position.copy(dir).multiplyScalar(120);
  camera.up.set(0, 1, 0);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const inv = camera.matrixWorldInverse.clone();

  // Each zone → centre and half size in camera space.
  const frames = {};
  for (const [name, b] of Object.entries(ZONES)) {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < 8; i++) {
      const p = new THREE.Vector3(i & 1 ? b.max[0] : b.min[0], i & 2 ? b.max[1] : b.min[1], i & 4 ? b.max[2] : b.min[2]).applyMatrix4(inv);
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
    }
    frames[name] = { cx: (minX + maxX) / 2, cy: (minY + maxY) / 2, hw: ((maxX - minX) / 2) * MARGIN, hh: ((maxY - minY) / 2) * MARGIN };
  }

  let aspect = 16 / 9, zone = 'open', from = null, t = 1;
  const cur = { ...frames.open };
  const apply = (f) => {
    let w = f.hw, h = f.hh;
    if (w / h > aspect) h = w / aspect; else w = h * aspect;
    camera.left = f.cx - w; camera.right = f.cx + w; camera.top = f.cy + h; camera.bottom = f.cy - h;
    camera.updateProjectionMatrix();
  };
  camera.fit = (a) => { aspect = a; apply(cur); };
  camera.setZone = (name, instant = false) => {
    if (name === zone) return;
    from = { ...cur }; zone = name; t = instant ? 1 : 0;
    if (instant) Object.assign(cur, frames[name]);
  };
  camera.update = (dt) => {
    if (t < 1) {
      t = Math.min(1, t + dt / BLEND);
      const k = t * t * (3 - 2 * t), f = frames[zone];
      for (const key of ['cx', 'cy', 'hw', 'hh']) cur[key] = from[key] + (f[key] - from[key]) * k;
    }
    apply(cur);
  };
  Object.defineProperty(camera, 'zone', { get: () => zone });
  Object.defineProperty(camera, 'settled', { get: () => t >= 1 });
  return camera;
}
