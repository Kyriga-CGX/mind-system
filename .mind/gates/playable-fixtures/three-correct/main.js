import * as THREE from "three";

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

let moving = false;
window.addEventListener("keydown", (event) => {
  if (event.key.toLowerCase() === "w") moving = true;
});
window.addEventListener("keyup", (event) => {
  if (event.key.toLowerCase() === "w") moving = false;
});

const clock = new THREE.Clock();
let frames = 0;
let elapsedMs = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.1);
  elapsedMs += dt * 1000;

  if (moving) cube.position.z -= 3 * dt;

  camera.position.set(cube.position.x, 4, cube.position.z + 6);
  camera.lookAt(cube.position);

  renderer.render(scene, camera);
  frames += 1;
}

animate();

window.__PLAYABLE__ = () => ({
  ready: frames > 0,
  errors: errors.slice(),
  frames,
  elapsedMs,
  player: { x: cube.position.x, y: cube.position.y, z: cube.position.z },
  camera: { x: camera.position.x, y: camera.position.y, z: camera.position.z },
});
