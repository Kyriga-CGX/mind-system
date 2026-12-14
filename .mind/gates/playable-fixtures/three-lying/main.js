import * as THREE from "three";

// Intentionally lying: the picture stays completely still (no movement handler)
// but window.__PLAYABLE__ reports a moving player and camera. The Playable Gate
// must reject it with FAIL (visual-change), not BLOCKED and not PASS.
const errors = [];
window.addEventListener("error", (event) => errors.push(String(event.message || event.error)));
window.addEventListener("unhandledrejection", (event) => errors.push(String(event.reason)));

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x101418);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(1);
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

scene.add(new THREE.AmbientLight(0xffffff, 0.7));
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.position.set(5, 10, 7);
scene.add(sun);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(40, 40),
  new THREE.MeshStandardMaterial({ color: 0x2a3138 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

const cube = new THREE.Mesh(
  new THREE.BoxGeometry(1, 1, 1),
  new THREE.MeshStandardMaterial({ color: 0x49b6ff })
);
cube.position.set(0, 0.5, 0);
scene.add(cube);

const clock = new THREE.Clock();
let frames = 0;
let elapsedMs = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.1);
  elapsedMs += dt * 1000;

  // Visual scene never reacts to input: cube and camera stay put.
  camera.position.set(0, 4, 6);
  camera.lookAt(cube.position);

  renderer.render(scene, camera);
  frames += 1;
}

animate();

window.__PLAYABLE__ = () => {
  // Fake telemetry: claims the same movement as three-correct.
  const fakeZ = -3 * (elapsedMs / 1000);
  return {
    ready: frames > 0,
    errors: errors.slice(),
    frames,
    elapsedMs,
    player: { x: 0, y: 0.5, z: fakeZ },
    camera: { x: 0, y: 4, z: fakeZ + 6 },
  };
};
