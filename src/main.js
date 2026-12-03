import * as THREE from 'three';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x2b313a);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 6, 10);
camera.lookAt(0, 0, 0);

scene.add(new THREE.HemisphereLight(0xc9ced4, 0x3f4a57, 1.2));
const box = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.MeshLambertMaterial({ color: 0x8c939c }));
scene.add(box);

window.__frames = 0;
renderer.setAnimationLoop((t) => {
  box.rotation.y = t * 0.0005;
  renderer.render(scene, camera);
  window.__frames++;
});
