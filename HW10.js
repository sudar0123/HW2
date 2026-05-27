import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GUI } from 'three/addons/libs/lil-gui.module.min.js';
import Stats from 'three/addons/libs/stats.module.js';

const textureLoader = new THREE.TextureLoader();

const planetTextures = {
  Mercury: textureLoader.load('./assets/textures/Mercury.jpg'),
  Venus: textureLoader.load('./assets/textures/Venus.jpg'),
  Earth: textureLoader.load('./assets/textures/Earth.jpg'),
  Mars: textureLoader.load('./assets/textures/Mars.jpg'),
};

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x050510);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

const stats = new Stats();
document.body.appendChild(stats.dom);

let activeCamera;
const perspectiveCamera = new THREE.PerspectiveCamera(
  45,
  window.innerWidth / window.innerHeight,
  0.1,
  1000
);
perspectiveCamera.position.set(0, 90, 150);

const orthoSize = 160;
const orthographicCamera = new THREE.OrthographicCamera(
  (-orthoSize * window.innerWidth) / window.innerHeight / 2,
  (orthoSize * window.innerWidth) / window.innerHeight / 2,
  orthoSize / 2,
  -orthoSize / 2,
  0.1,
  1000
);
orthographicCamera.position.copy(perspectiveCamera.position);
orthographicCamera.lookAt(0, 0, 0);

activeCamera = perspectiveCamera;

const orbitControls = new OrbitControls(activeCamera, renderer.domElement);
orbitControls.enableDamping = true;
orbitControls.dampingFactor = 0.05;
orbitControls.target.set(0, 0, 0);

scene.add(new THREE.AmbientLight(0xffffff, 0.18));
const sunLight = new THREE.PointLight(0xffffff, 4.0, 500, 1.2);
sunLight.castShadow = true;
sunLight.shadow.mapSize.width = 2048;
sunLight.shadow.mapSize.height = 2048;
scene.add(sunLight);


function makeLabelTexture(text, baseColor, accentColor = '#ffffff') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  const gradient = ctx.createLinearGradient(0, 0, 512, 256);
  gradient.addColorStop(0, baseColor);
  gradient.addColorStop(1, '#111111');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 3;
  for (let y = 30; y < canvas.height; y += 38) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(140, y - 20, 300, y + 20, 512, y - 10);
    ctx.stroke();
  }

  ctx.fillStyle = accentColor;
  ctx.font = 'bold 54px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

function loadPlanetTexture(name, color, url) {
  const texture = makeLabelTexture(name, color);

  if (!url) return texture;

  textureLoader.load(
    url,
    (loaded) => {
      texture.image = loaded.image;
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.needsUpdate = true;
    },
    undefined,
    () => {
      console.warn(`${url} could not be loaded. Fallback texture is used for ${name}.`);
    }
  );

  return texture;
}

const sun = new THREE.Mesh(
  new THREE.SphereGeometry(10, 64, 64),
  new THREE.MeshBasicMaterial({
    color: 0xffff00,
  })
);
sun.name = 'Sun';
scene.add(sun);

const planetsInfo = [
  {
    name: 'Mercury',
    radius: 1.5,
    distance: 20,
    rotationSpeed: 0.02,
    orbitSpeed: 0.02,
    textureUrl: './textures/mercury.jpg',
  },
  {
    name: 'Venus',
    radius: 3,
    distance: 35,
    rotationSpeed: 0.015,
    orbitSpeed: 0.015,
    textureUrl: './textures/venus.jpg',
  },
  {
    name: 'Earth',
    radius: 3.5,
    distance: 50,
    rotationSpeed: 0.01,
    orbitSpeed: 0.01,
    textureUrl: './textures/earth.jpg',
  },
  {
    name: 'Mars',
    radius: 2.5,
    distance: 65,
    rotationSpeed: 0.008,
    orbitSpeed: 0.008,
    textureUrl: './textures/mars.jpg',
  },
];

function createOrbitLine(radius) {
  const points = [];
  const segmentCount = 180;
  for (let i = 0; i <= segmentCount; i += 1) {
    const angle = (i / segmentCount) * Math.PI * 2;
    points.push(new THREE.Vector3(Math.cos(angle) * radius, 0, Math.sin(angle) * radius));
  }

  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  const material = new THREE.LineBasicMaterial({ color: 0x555555, transparent: true, opacity: 0.55 });
  return new THREE.LineLoop(geometry, material);
}

const planets = planetsInfo.map((info) => {
  const orbitPivot = new THREE.Object3D();
  scene.add(orbitPivot);

  const material = new THREE.MeshStandardMaterial({
    roughness: 0.8,
    metalness: 0.05,
    map: planetTextures[info.name],
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(info.radius, 48, 48), material);
  mesh.name = info.name;
  mesh.position.x = info.distance;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  orbitPivot.add(mesh);

  return {
    ...info,
    mesh,
    orbitPivot,
  };
});

function setupControls() {
  const gui = new GUI();
  gui.title('Controls');

  const cameraSettings = {
    currentCamera: 'perspective',

    switchCameraType() {
      const oldCamera = activeCamera;

      if (this.currentCamera === 'perspective') {
        this.currentCamera = 'orthographic';
        activeCamera = orthographicCamera;
      } else {
        this.currentCamera = 'perspective';
        activeCamera = perspectiveCamera;
      }

      activeCamera.position.copy(oldCamera.position);
      activeCamera.quaternion.copy(oldCamera.quaternion);

      orbitControls.object = activeCamera;
      orbitControls.update();

      onWindowResize();
    },
  };

  const cameraFolder = gui.addFolder('Camera');

  cameraFolder
    .add(cameraSettings, 'switchCameraType')
    .name('Switch Camera Type');

  cameraFolder
    .add(cameraSettings, 'currentCamera')
    .name('Current Camera')
    .listen()
    .disable();

  cameraFolder.open();

  planets.forEach((planet) => {
    const folder = gui.addFolder(planet.name);

    folder
      .add(planet, 'rotationSpeed', 0, 0.08, 0.001)
      .name('Rotation Speed');

    folder
      .add(planet, 'orbitSpeed', 0, 0.08, 0.001)
      .name('Orbit Speed');

    folder.open();
  });

  return gui;
}

setupControls();

function onWindowResize() {
  const aspect = window.innerWidth / window.innerHeight;

  perspectiveCamera.aspect = aspect;
  perspectiveCamera.updateProjectionMatrix();

  orthographicCamera.left = (-orthoSize * aspect) / 2;
  orthographicCamera.right = (orthoSize * aspect) / 2;
  orthographicCamera.top = orthoSize / 2;
  orthographicCamera.bottom = -orthoSize / 2;
  orthographicCamera.updateProjectionMatrix();

  renderer.setSize(window.innerWidth, window.innerHeight);
}

window.addEventListener('resize', onWindowResize);

function render() {
  stats.update();
  orbitControls.update();

  sun.rotation.y += 0.004;

  planets.forEach((planet) => {
    planet.mesh.rotation.y += planet.rotationSpeed;
    planet.orbitPivot.rotation.y += planet.orbitSpeed;
  });

  renderer.render(scene, activeCamera);
  requestAnimationFrame(render);
}

render();
