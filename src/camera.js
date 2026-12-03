import * as THREE from 'three';
import { PLAY_BOUNDS } from './layout.js';

const ELEVATION = THREE.MathUtils.degToRad(40);
const MARGIN = 1.04;

// Orthographic camera looking down at ~40°, fitted so the whole play area is visible
// at any aspect ratio (letterboxing the long side instead of cropping).
export function createCamera() {
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  const c = new THREE.Vector3(
    (PLAY_BOUNDS.min[0] + PLAY_BOUNDS.max[0]) / 2,
    (PLAY_BOUNDS.min[1] + PLAY_BOUNDS.max[1]) / 2,
    (PLAY_BOUNDS.min[2] + PLAY_BOUNDS.max[2]) / 2,
  );
  const dir = new THREE.Vector3(0, Math.sin(ELEVATION), Math.cos(ELEVATION));
  camera.position.copy(c).addScaledVector(dir, 60);
  camera.up.set(0, 1, 0);
  camera.lookAt(c);
  camera.updateMatrixWorld();

  // Extent of the bounds box in camera space (fixed, since the camera never moves).
  const inv = camera.matrixWorldInverse;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < 8; i++) {
    const p = new THREE.Vector3(
      i & 1 ? PLAY_BOUNDS.max[0] : PLAY_BOUNDS.min[0],
      i & 2 ? PLAY_BOUNDS.max[1] : PLAY_BOUNDS.min[1],
      i & 4 ? PLAY_BOUNDS.max[2] : PLAY_BOUNDS.min[2],
    ).applyMatrix4(inv);
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
  const halfW = ((maxX - minX) / 2) * MARGIN, halfH = ((maxY - minY) / 2) * MARGIN;

  camera.fit = (aspect) => {
    let w = halfW, h = halfH;
    if (w / h > aspect) h = w / aspect; else w = h * aspect;
    camera.left = cx - w; camera.right = cx + w;
    camera.top = cy + h; camera.bottom = cy - h;
    camera.updateProjectionMatrix();
  };
  return camera;
}
