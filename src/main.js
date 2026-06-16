import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';

import { Earth } from './globe/Earth.js';
import { Atmosphere } from './globe/Atmosphere.js';
import { Clouds } from './globe/Clouds.js';
import { Starfield } from './globe/Starfield.js';
import { Borders } from './layers/Borders.js';
import { Labels } from './layers/Labels.js';
import { Cities } from './layers/Cities.js';
import { CITIES } from './layers/cities-data.js';
import { InfoPanel } from './ui/InfoPanel.js';
import { Search } from './ui/Search.js';
import { Pins } from './ui/Pins.js';
import { TimeSlider } from './ui/TimeSlider.js';
import { CountryIndex } from './utils/pip.js';
import { sunDirection } from './globe/sun.js';
import { vector3ToLatLon, latLonToVector3 } from './utils/geo.js';
import { now } from './core/time.js';

const RADIUS = 1;
// Closest the camera may dolly in. Capped so the 2K Earth texture is never
// magnified past the point where it stays crisp (no blur/pixelation on zoom).
const MIN_DIST = 2.0;
const MAX_DIST = 6;

async function init() {
  const container = document.getElementById('scene');

  // --- Renderer --------------------------------------------------------
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);

  const labelRenderer = new CSS2DRenderer();
  labelRenderer.setSize(window.innerWidth, window.innerHeight);
  labelRenderer.domElement.style.position = 'absolute';
  labelRenderer.domElement.style.top = '0';
  labelRenderer.domElement.style.left = '0';
  labelRenderer.domElement.style.pointerEvents = 'none';
  container.appendChild(labelRenderer.domElement);

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(
    42,
    window.innerWidth / window.innerHeight,
    0.01,
    3000
  );
  camera.position.set(2.3, 1.45, 3.1);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.rotateSpeed = 0.42;
  controls.zoomSpeed = 0.8;
  controls.enablePan = false;
  controls.minDistance = MIN_DIST;
  controls.maxDistance = MAX_DIST;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.05; // a slow, lazy drift (frame-rate independent below)

  // --- Load data + textures -------------------------------------------
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const texLoader = new THREE.TextureLoader();
  const loadTex = (url) =>
    new Promise((resolve, reject) => {
      texLoader.load(
        url,
        (t) => {
          t.anisotropy = maxAniso; // sharp at grazing angles
          t.generateMipmaps = true;
          t.minFilter = THREE.LinearMipmapLinearFilter; // trilinear
          t.magFilter = THREE.LinearFilter;
          t.colorSpace = THREE.SRGBColorSpace;
          resolve(t);
        },
        undefined,
        reject
      );
    });

  const [geojson, day, night, clouds, normal, specular] = await Promise.all([
    fetch('data/countries.geojson').then((r) => r.json()),
    loadTex('textures/earth_day.jpg'),
    loadTex('textures/earth_night.jpg'),
    loadTex('textures/earth_clouds.jpg'),
    loadTex('textures/earth_normal.jpg'),
    loadTex('textures/earth_specular.jpg'),
  ]);

  // --- Build the scene -------------------------------------------------
  const starfield = new Starfield();
  scene.add(starfield.points);

  const earth = new Earth({ day, night, specular, normal }, RADIUS);
  scene.add(earth.mesh);

  const cloudLayer = new Clouds(clouds, RADIUS);
  scene.add(cloudLayer.mesh);

  const atmosphere = new Atmosphere(RADIUS);
  scene.add(atmosphere.mesh);

  const borders = new Borders(geojson, RADIUS);
  scene.add(borders.lines);

  const labels = new Labels(geojson, RADIUS);
  scene.add(labels.group);

  const cities = new Cities(RADIUS);
  scene.add(cities.group);

  const countryIndex = new CountryIndex(geojson);

  // Country search list + ISO2 → name map (Polish names where available).
  const countries = [];
  const iso2 = new Map();
  for (const f of geojson.features) {
    const p = f.properties;
    const name = p.NAME_PL || p.NAME || p.ADMIN;
    if (p.LABEL_X != null && p.LABEL_Y != null) {
      countries.push({ name, lat: p.LABEL_Y, lon: p.LABEL_X });
    }
    const code = p.ISO_A2 || p.ISO_A2_EH;
    if (code && code !== '-99') iso2.set(code, name);
  }
  const iso2ToName = (c) => iso2.get(c) || c;

  // --- Fly-to (camera tween to a lat/lon) ------------------------------
  const fly = {
    active: false,
    t0: 0,
    dur: 1100,
    startDir: new THREE.Vector3(),
    endDir: new THREE.Vector3(),
    startR: 1,
    endR: 1.9,
  };
  const _rel = new THREE.Vector3();
  function slerpDir(a, b, t, out) {
    const d = THREE.MathUtils.clamp(a.dot(b), -1, 1);
    if (d > 0.9995) return out.copy(b);
    const theta = Math.acos(d) * t;
    _rel.copy(b).addScaledVector(a, -d).normalize();
    return out
      .copy(a)
      .multiplyScalar(Math.cos(theta))
      .addScaledVector(_rel, Math.sin(theta))
      .normalize();
  }
  function flyTo(lat, lon, targetDist = 1.9) {
    fly.startDir.copy(camera.position).normalize();
    latLonToVector3(lat, lon, 1, fly.endDir).normalize();
    fly.startR = camera.position.length();
    fly.endR = targetDist;
    fly.t0 = performance.now();
    fly.active = true;
    controls.enabled = false;
  }

  // --- UI --------------------------------------------------------------
  const panel = new InfoPanel({ onPin: (loc) => pins.add(loc) });

  const pins = new Pins({
    onFly: (p) => {
      flyTo(p.lat, p.lon);
      const c = countryIndex.find(p.lat, p.lon);
      panel.open({ name: p.name, region: c?.region || '', lat: p.lat, lon: p.lon });
    },
  });

  const btnSearch = document.getElementById('btn-search');
  const search = new Search({
    countries,
    featured: CITIES,
    iso2ToName,
    onOpenChange: (open) => btnSearch.classList.toggle('is-active', open),
    onSelect: (it) => {
      flyTo(it.lat, it.lon);
      const c = countryIndex.find(it.lat, it.lon);
      const region = it.secondary === 'Kraj' ? c?.region || '' : it.secondary || '';
      panel.open({ name: it.name, region, lat: it.lat, lon: it.lon });
    },
  });

  new TimeSlider();

  // Control buttons + menus.
  const btnPins = document.getElementById('btn-pins');
  const btnSettings = document.getElementById('btn-settings');
  const settingsEl = document.getElementById('settings');

  btnSearch.addEventListener('click', () => search.toggle());
  btnPins.addEventListener('click', () => {
    pins.toggle();
    btnPins.classList.toggle('is-active', pins.isOpen());
  });
  function setSettingsOpen(v) {
    settingsEl.classList.toggle('is-open', v);
    settingsEl.setAttribute('aria-hidden', String(!v));
    btnSettings.classList.toggle('is-active', v);
  }
  btnSettings.addEventListener('click', () =>
    setSettingsOpen(!settingsEl.classList.contains('is-open'))
  );
  document.addEventListener('pointerdown', (e) => {
    if (
      settingsEl.classList.contains('is-open') &&
      !settingsEl.contains(e.target) &&
      !btnSettings.contains(e.target)
    ) {
      setSettingsOpen(false);
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') setSettingsOpen(false);
    if (e.key === '/' && !isTyping()) {
      e.preventDefault();
      search.open();
    }
  });
  function isTyping() {
    const a = document.activeElement;
    return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA');
  }

  // Settings toggles.
  let autoRotateEnabled = true;
  document.getElementById('toggle-rotate').addEventListener('change', (e) => {
    autoRotateEnabled = e.target.checked;
  });

  // --- Interaction: distinguish a click from a drag --------------------
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let pointerDown = false;
  let downX = 0;
  let downY = 0;
  let downT = 0;

  renderer.domElement.addEventListener('pointerdown', (e) => {
    pointerDown = true;
    downX = e.clientX;
    downY = e.clientY;
    downT = performance.now();
  });

  renderer.domElement.addEventListener('pointerup', (e) => {
    pointerDown = false;
    const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
    const dt = performance.now() - downT;
    if (moved > 6 || dt > 450) return; // it was a drag

    ndc.x = (e.clientX / window.innerWidth) * 2 - 1;
    ndc.y = -(e.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObject(earth.mesh, false)[0];
    if (!hit) {
      panel.close();
      return;
    }
    const { lat, lon } = vector3ToLatLon(hit.point);
    const country = countryIndex.find(lat, lon);
    panel.open({
      name: country?.name || 'Wybrany punkt',
      region: country?.region || '',
      lat,
      lon,
    });
  });

  // --- HUD clock (follows the simulated time) --------------------------
  const utcEl = document.getElementById('utc-clock');
  const tickUTC = () => {
    utcEl.textContent = new Intl.DateTimeFormat('pl-PL', {
      timeZone: 'UTC',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(now());
  };
  tickUTC();
  setInterval(tickUTC, 1000);

  // --- Resize ----------------------------------------------------------
  function resize() {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    labelRenderer.setSize(w, h);
  }
  window.addEventListener('resize', resize);
  new ResizeObserver(resize).observe(container);
  resize();

  document.getElementById('loader').classList.add('is-hidden');

  if (import.meta.env.DEV) {
    window.__globe = {
      camera, controls, panel, pins, search, countryIndex, scene, renderer, flyTo,
      earth, now, sunDirection,
    };
  }

  // --- Render loop -----------------------------------------------------
  const clock = new THREE.Clock();
  const sunDir = new THREE.Vector3();
  const camDir = new THREE.Vector3();
  let running = true;
  let frozen = false;

  function animate() {
    if (!running) return;
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.1);

    // Simulated-time Sun position drives the terminator and layer shading.
    sunDirection(now(), sunDir);
    earth.setSunDirection(sunDir);
    cloudLayer.setSunDirection(sunDir);
    atmosphere.setSunDirection(sunDir);
    cloudLayer.update(dt);
    starfield.update(dt);

    if (fly.active) {
      const f = THREE.MathUtils.clamp((performance.now() - fly.t0) / fly.dur, 0, 1);
      const e = f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2; // easeInOut
      slerpDir(fly.startDir, fly.endDir, e, camDir);
      camera.position.copy(camDir).multiplyScalar(fly.startR + (fly.endR - fly.startR) * e);
      camera.lookAt(0, 0, 0);
      if (f >= 1) {
        fly.active = false;
        controls.enabled = true;
      }
    } else {
      controls.autoRotate =
        autoRotateEnabled && !pointerDown && !panel.el.classList.contains('is-open');
      // Pass the frame delta so auto-rotation speed is independent of refresh rate.
      controls.update(dt);
    }

    // Zoom-driven level of detail.
    const dist = camera.position.length();
    const zoom = THREE.MathUtils.clamp((MAX_DIST - dist) / (MAX_DIST - MIN_DIST), 0, 1);
    camDir.copy(camera.position).normalize();
    borders.setOpacity(THREE.MathUtils.smoothstep(zoom, 0.4, 0.7));
    labels.update(zoom, camDir);
    cities.update(zoom, camDir);

    renderer.render(scene, camera);
    labelRenderer.render(scene, camera);
  }

  // One synchronous frame so the canvas is never blank.
  sunDirection(now(), sunDir);
  earth.setSunDirection(sunDir);
  cloudLayer.setSunDirection(sunDir);
  atmosphere.setSunDirection(sunDir);
  renderer.render(scene, camera);
  labelRenderer.render(scene, camera);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      running = false;
    } else if (!running && !frozen) {
      running = true;
      clock.getDelta();
      animate();
    }
  });

  if (import.meta.env.DEV) {
    window.__globe.freeze = () => {
      frozen = true;
      running = false;
    };
    window.__globe.unfreeze = () => {
      frozen = false;
      if (!running) {
        running = true;
        clock.getDelta();
        animate();
      }
    };
  }

  animate();
}

init().catch((err) => {
  console.error(err);
  const loader = document.getElementById('loader');
  if (loader) {
    loader.querySelector('.loader__text').textContent =
      'Nie udało się załadować sceny — sprawdź konsolę.';
  }
});
