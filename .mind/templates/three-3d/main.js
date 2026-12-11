import * as THREE from "three";

// Minimal playable slice: plane + player cube + WASD + follow camera + telemetry.
// The Playable Gate reads window.__PLAYABLE__() and must not be removed.

const errors = [];
window.addEventListener("error", (event) => errors.push(String(event.message || event.error)));
window.addEventListener("unhandledrejection", (event) => errors.push(String(event.reason)));

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0d1117);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 200);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

scene.add(new THREE.AmbientLight(0xffffff, 0.65));
const sun = new THREE.DirectionalLight(0xffffff, 2.0);
sun.position.set(6, 12, 8);
scene.add(sun);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(60, 60),
  new THREE.MeshStandardMaterial({ color: 0x21262d })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

const player = new THREE.Mesh(
  new THREE.BoxGeometry(1, 1, 1),
  new THREE.MeshStandardMaterial({ color: 0x58a6ff })
);
player.position.set(0, 0.5, 0);
scene.add(player);

const keys = new Set();
window.addEventListener("keydown", (event) => {
  keys.add(event.key.toLowerCase());
});
window.addEventListener("keyup", (event) => {
  keys.delete(event.key.toLowerCase());
});

const speed = 4;
const clock = new THREE.Clock();
let frames = 0;
let elapsedMs = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.1);
  elapsedMs += dt * 1000;

  let dx = 0;
  let dz = 0;
  if (keys.has("w") || keys.has("arrowup")) dz -= 1;
  if (keys.has("s") || keys.has("arrowdown")) dz += 1;
  if (keys.has("a") || keys.has("arrowleft")) dx -= 1;
  if (keys.has("d") || keys.has("arrowright")) dx += 1;

  const length = Math.hypot(dx, dz);
  if (length > 0) {
    player.position.x += (dx / length) * speed * dt;
    player.position.z += (dz / length) * speed * dt;
  }

  camera.position.set(player.position.x, player.position.y + 4, player.position.z + 7);
  camera.lookAt(player.position);

  renderer.render(scene, camera);
  frames += 1;
}

animate();

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

window.__PLAYABLE__ = () => ({
  ready: frames > 0,
  errors: errors.slice(),
  frames,
  elapsedMs,
  player: { x: player.position.x, y: player.position.y, z: player.position.z },
  camera: { x: camera.position.x, y: camera.position.y, z: camera.position.z },
});
