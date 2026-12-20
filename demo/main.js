/**
 * WheelLeg AIO6 + STM32H523 Model A v3 3D Architectural Studio Viewport
 * - Lossless original SolidWorks CAD meshes (471k tris, Int16/Int8 packed — matching MuJoCo studio renders!)
 * - Live dynamic Champagne-gold 3D gas-spring pistons (L_gas_spring, R_gas_spring)
 * - Soft architectural studio lighting matching studio_stair / hero_studio renders 1-to-1
 * - Live Model A v3 18x14 ToF HUD + closed-loop autonomous stair / 400mm jump / highland descent
 * - Full embedded Adjusting.h two-stage Classical -> RL self-righting phase indicator
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

THREE.Object3D.DEFAULT_UP.set(0, 0, 1);

const params = new URLSearchParams(window.location.search);
const isDark = params.get('theme') === 'dark';
document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');

const canvas = document.getElementById('threeCanvas');
const canvasWrap = document.getElementById('canvasWrap');
const loader = document.getElementById('loader');
const loaderText = document.getElementById('loaderText');
const tofCanvas = document.getElementById('liveTofCanvas');
const tofCtx = tofCanvas.getContext('2d');

// High-craft Studio Renderer matching MuJoCo studio renders
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = isDark ? 1.12 : 1.02;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const bgHex = isDark ? 0x111215 : 0xf5f6f8;
const scene = new THREE.Scene();
scene.background = new THREE.Color(bgHex);
scene.fog = new THREE.Fog(bgHex, 8.0, 22.0);

// Restrained studio softbox IBL (matte anodized aluminum finish — never harsh chrome!)
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = isDark ? 0.36 : 0.34;
pmrem.dispose();

// Camera (Z-up matching MuJoCo 1-to-1)
const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.05, 60);
camera.up.set(0, 0, 1);
camera.position.set(1.52, -1.68, 0.96);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.target.set(0, 0, 0.30);
controls.maxPolarAngle = Math.PI * 0.49;
controls.minDistance = 0.72;
controls.maxDistance = 8.0;

// Clean 3-point MuJoCo-matched studio lighting
const hemiLight = new THREE.HemisphereLight(0xffffff, isDark ? 0x22252c : 0xd8dce4, isDark ? 0.55 : 0.78);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight(0xffffff, isDark ? 1.45 : 1.42);
keyLight.position.set(2.0, -2.8, 4.2);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.near = 0.8;
keyLight.shadow.camera.far = 14.0;
const sh = 3.0;
keyLight.shadow.camera.left = -sh;
keyLight.shadow.camera.right = sh;
keyLight.shadow.camera.top = sh;
keyLight.shadow.camera.bottom = -sh;
keyLight.shadow.bias = -0.0003;
keyLight.shadow.normalBias = 0.012;
keyLight.shadow.radius = 3.0;
scene.add(keyLight);
scene.add(keyLight.target);

const fillLight = new THREE.DirectionalLight(0xeef3fc, 0.45);
fillLight.position.set(-2.6, 2.4, 2.6);
scene.add(fillLight);

// Anti-Aliased Procedural Architectural Studio Floor Texture
function makeArchitecturalFloorTexture(dark) {
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = dark ? '#16171b' : '#f6f7fa';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = dark ? 'rgba(255,255,255,0.038)' : 'rgba(29,29,31,0.048)';
  ctx.lineWidth = 2;
  for (let i = 1; i < 4; i++) {
    const p = (size / 4) * i;
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, size); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(size, p); ctx.stroke();
  }
  ctx.strokeStyle = dark ? 'rgba(255,255,255,0.08)' : 'rgba(29,29,31,0.09)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  tex.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy());
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const floorMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(44, 44),
  new THREE.MeshStandardMaterial({
    map: makeArchitecturalFloorTexture(isDark),
    roughness: 0.88,
    metalness: 0.02
  })
);
floorMesh.receiveShadow = true;
scene.add(floorMesh);

// Subtle drag tether line
const tetherGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
const tetherLine = new THREE.Line(
  tetherGeo,
  new THREE.LineBasicMaterial({ color: isDark ? 0x64aeff : 0x1d1d1f, transparent: true, opacity: 0.65 })
);
tetherLine.visible = false;
scene.add(tetherLine);

const bodyGroups = new Map();
const pickables = [];
let baseGroup = null;

// Dynamic Champagne-gold 3D gas-spring pistons (matching studio videos!)
const gasSprings = [];
const upAxisY = new THREE.Vector3(0, 1, 0);
const pStartW = new THREE.Vector3();
const pEndW = new THREE.Vector3();
const pDirW = new THREE.Vector3();

function updateGasSprings() {
  for (const sp of gasSprings) {
    sp.gA.updateWorldMatrix(true, false);
    sp.gB.updateWorldMatrix(true, false);
    pStartW.copy(sp.locA).applyMatrix4(sp.gA.matrixWorld);
    pEndW.copy(sp.locB).applyMatrix4(sp.gB.matrixWorld);
    pDirW.subVectors(pEndW, pStartW);
    const len = pDirW.length();
    if (len < 1e-4) continue;
    sp.mesh.position.addVectors(pStartW, pEndW).multiplyScalar(0.5);
    sp.mesh.scale.set(1, len, 1);
    sp.mesh.quaternion.setFromUnitVectors(upAxisY, pDirW.divideScalar(len));
  }
}

async function buildRobotMeshes() {
  loaderText.textContent = 'Loading full-detail SolidWorks CAD meshes…';
  const [manRes, binRes] = await Promise.all([
    fetch('./robot_meshes.json'),
    fetch('./robot_meshes.bin')
  ]);
  const [manifest, buf] = await Promise.all([manRes.json(), binRes.arrayBuffer()]);

  // Sculptural architectural arena monoliths with crisp riser contrast (matching studio videos!)
  const edgeMat = new THREE.LineBasicMaterial({
    color: isDark ? 0x3b3f4a : 0xb8becb,
    transparent: true,
    opacity: 0.72
  });
  for (const box of manifest.arena_boxes || []) {
    const geo = new THREE.BoxGeometry(box.size[0] * 2, box.size[1] * 2, box.size[2] * 2);
    const topCol = isDark ? 0x24262d : new THREE.Color(box.color);
    const riserCol = isDark ? 0x1c1e24 : new THREE.Color(box.riser || box.color);
    // BoxGeometry material order: +x, -x (front riser!), +y, -y (side face), +z (top tread!), -z
    const matTop = new THREE.MeshStandardMaterial({ color: topCol, roughness: 0.84, metalness: 0.03 });
    const matRiser = new THREE.MeshStandardMaterial({ color: riserCol, roughness: 0.80, metalness: 0.04 });
    const m = new THREE.Mesh(geo, [matRiser, matRiser, matRiser, matRiser, matTop, matTop]);
    m.position.set(box.pos[0], box.pos[1], box.pos[2]);
    m.castShadow = true;
    m.receiveShadow = true;
    m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat));
    scene.add(m);
  }

  for (const part of manifest.parts) {
    let grp = bodyGroups.get(part.body);
    if (!grp) {
      grp = new THREE.Group();
      grp.name = part.body;
      scene.add(grp);
      bodyGroups.set(part.body, grp);
      if (part.body === 'base_link') baseGroup = grp;
    }

    let pos, norm;
    if (part.encoding === 'i16_i8') {
      const qpos = new Int16Array(buf, part.pos_offset, part.vertex_count * 3);
      pos = new Float32Array(part.vertex_count * 3);
      const [mx, my, mz] = part.bbox_min;
      const [sx, sy, sz] = part.bbox_span;
      for (let i = 0; i < part.vertex_count; i++) {
        const k = i * 3;
        pos[k]     = mx + ((qpos[k] + 32767) / 65534) * sx;
        pos[k + 1] = my + ((qpos[k + 1] + 32767) / 65534) * sy;
        pos[k + 2] = mz + ((qpos[k + 2] + 32767) / 65534) * sz;
      }
      const qnorm = new Int8Array(buf, part.norm_offset, part.vertex_count * 3);
      norm = new Float32Array(part.vertex_count * 3);
      for (let i = 0; i < qnorm.length; i++) norm[i] = qnorm[i] / 127;
    } else {
      pos = new Float32Array(buf, part.pos_offset, part.vertex_count * 3);
      norm = new Float32Array(buf, part.norm_offset, part.vertex_count * 3);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
    if (part.index_count > 0) {
      const idx = part.idx_type === 'u16'
        ? new Uint16Array(buf, part.idx_offset, part.index_count)
        : new Uint32Array(buf, part.idx_offset, part.index_count);
      geo.setIndex(new THREE.BufferAttribute(idx, 1));
    }

    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(part.style.color),
      metalness: part.style.metalness,
      roughness: part.style.roughness,
      side: THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(part.pos[0], part.pos[1], part.pos[2]);
    mesh.quaternion.set(part.quat[1], part.quat[2], part.quat[3], part.quat[0]);
    mesh.castShadow = true;
    mesh.receiveShadow = false;
    grp.add(mesh);
    pickables.push(mesh);
  }

  // Add live Champagne-gold 3D gas springs (L_gas_spring & R_gas_spring)
  const spSites = manifest.spring_sites || {};
  const springMat = new THREE.MeshStandardMaterial({ color: 0xc2a876, metalness: 0.62, roughness: 0.28 });
  const cylGeo = new THREE.CylinderGeometry(0.0046, 0.0046, 1.0, 12);
  for (const [kA, kB] of [['L_spring_thigh', 'L_spring_shank'], ['R_spring_thigh', 'R_spring_shank']]) {
    if (spSites[kA] && spSites[kB]) {
      const gA = bodyGroups.get(spSites[kA].body);
      const gB = bodyGroups.get(spSites[kB].body);
      if (gA && gB) {
        const mesh = new THREE.Mesh(cylGeo, springMat);
        mesh.castShadow = true;
        scene.add(mesh);
        gasSprings.push({
          gA, gB,
          locA: new THREE.Vector3(...spSites[kA].pos),
          locB: new THREE.Vector3(...spSites[kB].pos),
          mesh
        });
      }
    }
  }

  // Refined dark-optical-glass VL53L9CX sensor module on nose (0.232, 0, 0.048, 20 deg tilt)
  if (baseGroup) {
    const tofHousing = new THREE.Mesh(
      new THREE.BoxGeometry(0.016, 0.026, 0.034),
      new THREE.MeshPhysicalMaterial({
        color: 0x16181d,
        metalness: 0.25,
        roughness: 0.14,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06
      })
    );
    tofHousing.position.set(0.232, 0, 0.048);
    tofHousing.rotation.y = 20 * Math.PI / 180;
    baseGroup.add(tofHousing);
  }
}

// ==================== Direct Manipulation Drag ====================
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const dragPlane = new THREE.Plane();
const dragHit = new THREE.Vector3();
let dragging = false;

function updatePointer(e) {
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
}

canvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || !baseGroup) return;
  updatePointer(e);
  raycaster.setFromCamera(pointer, camera);
  if (raycaster.intersectObjects(pickables, false).length > 0) {
    dragging = true;
    controls.enabled = false;
    canvasWrap.classList.add('dragging');
    const camDir = new THREE.Vector3();
    camera.getWorldDirection(camDir);
    dragPlane.setFromNormalAndCoplanarPoint(camDir.negate(), baseGroup.position);
    if (raycaster.ray.intersectPlane(dragPlane, dragHit)) {
      worker.postMessage({ type: 'drag', active: true, tx: dragHit.x, ty: dragHit.y, tz: Math.max(0.10, dragHit.z) });
    }
    tetherLine.visible = true;
    document.getElementById('dragPrompt').style.opacity = '0';
  }
});

window.addEventListener('pointermove', (e) => {
  updatePointer(e);
  if (dragging) {
    raycaster.setFromCamera(pointer, camera);
    if (raycaster.ray.intersectPlane(dragPlane, dragHit)) {
      const tz = Math.max(0.08, Math.min(1.6, dragHit.z));
      worker.postMessage({ type: 'drag', active: true, tx: dragHit.x, ty: dragHit.y, tz });
      if (baseGroup) {
        const p = tetherGeo.attributes.position;
        p.setXYZ(0, baseGroup.position.x, baseGroup.position.y, baseGroup.position.z);
        p.setXYZ(1, dragHit.x, dragHit.y, tz);
        p.needsUpdate = true;
      }
    }
  } else if (pickables.length > 0) {
    raycaster.setFromCamera(pointer, camera);
    canvasWrap.classList.toggle('hover-robot', raycaster.intersectObjects(pickables, false).length > 0);
  }
});

function stopDrag() {
  if (!dragging) return;
  dragging = false;
  controls.enabled = true;
  canvasWrap.classList.remove('dragging');
  tetherLine.visible = false;
  worker.postMessage({ type: 'drag', active: false });
}
window.addEventListener('pointerup', stopDrag);
window.addEventListener('pointercancel', stopDrag);

// ==================== Restrained Studio Depth Ramp (18x14 ToF HUD) ====================
function depthColor(t) {
  const c = Math.max(0, Math.min(1, t));
  const stops = [[240,245,255],[126,186,255],[42,118,210],[34,58,94],[20,22,26]];
  const s = c * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(s));
  const f = s - i;
  return [
    Math.round(stops[i][0] + (stops[i + 1][0] - stops[i][0]) * f),
    Math.round(stops[i][1] + (stops[i + 1][1] - stops[i][1]) * f),
    Math.round(stops[i][2] + (stops[i + 1][2] - stops[i][2]) * f)
  ];
}

function drawLiveTof(depthU16, perc) {
  const img = tofCtx.createImageData(14, 18);
  let minMm = 4000;
  for (let i = 0; i < 252; i++) {
    const mm = depthU16[i];
    if (mm < minMm) minMm = mm;
    const norm = mm >= 3980 ? 1.0 : (mm - 180) / 2600;
    const [R, G, B] = depthColor(norm);
    img.data[i * 4] = R; img.data[i * 4 + 1] = G; img.data[i * 4 + 2] = B; img.data[i * 4 + 3] = 255;
  }
  tofCtx.putImageData(img, 0, 0);
  document.getElementById('tofMinDist').textContent = `${(minMm / 1000).toFixed(2)}m`;
  if (perc) {
    document.getElementById('tofModeBadge').textContent = perc.mode || 'KEEP';
    document.getElementById('tofTargetH').textContent = `${(perc.hTarget || 0.24).toFixed(2)}m`;
  }
}

// ==================== Worker & Controls ====================
const worker = new Worker('./worker.mjs', { type: 'module' });
let bodyIndexMap = [];
let currentSkill = 'drive';
let policyEnabled = true;
let autoSrEnabled = true;
let autoTofEnabled = true;
let highLowGyro = false;
let paused = false;

const PAUSE_INNER = '<line x1="7" y1="4.5" x2="7" y2="15.5"/><line x1="13" y1="4.5" x2="13" y2="15.5"/>';
const PLAY_INNER = '<polygon points="6.5,4.5 15.5,10 6.5,15.5" stroke-linejoin="round"/>';

function setSkillUI(skill, srPhase = '') {
  currentSkill = skill;
  document.querySelectorAll('[data-skill]').forEach((b) => b.classList.toggle('active', b.dataset.skill === skill));
  document.getElementById('skillBadge').textContent = skill.toUpperCase();
  const phaseEl = document.getElementById('phaseBadge');
  if (srPhase) {
    phaseEl.textContent = srPhase;
    phaseEl.style.display = 'inline';
  } else {
    phaseEl.style.display = 'none';
  }
}

function setAutoTofUI(on) {
  autoTofEnabled = on;
  const dockBtn = document.getElementById('tofToggleBtn');
  const sheetBtn = document.getElementById('autoTofBtn');
  dockBtn.classList.toggle('active', on);
  dockBtn.classList.toggle('soft', !on);
  dockBtn.textContent = on ? 'ToF闭环' : '盲走模式';
  if (sheetBtn) {
    sheetBtn.classList.toggle('active', on);
    sheetBtn.classList.toggle('soft', !on);
    sheetBtn.textContent = on ? 'ToF 闭环 ON' : 'ToF 闭环 OFF';
  }
  worker.postMessage({ type: 'cmd', autoTof: on });
}

worker.onmessage = (e) => {
  const msg = e.data;
  if (msg.type === 'status') {
    loaderText.textContent = msg.text;
  } else if (msg.type === 'ready') {
    bodyIndexMap = msg.bodyNames.map((n) => bodyGroups.get(n) || null);
    loader.classList.add('hidden');
  } else if (msg.type === 'skillSync') {
    setSkillUI(msg.skill, msg.srPhase || '');
  } else if (msg.type === 'frame') {
    const { xpos, xquat, tof, perc, step, simTime, telemetry } = msg;
    for (let b = 0; b < bodyIndexMap.length; b++) {
      const grp = bodyIndexMap[b];
      if (!grp) continue;
      grp.position.set(xpos[b * 3], xpos[b * 3 + 1], xpos[b * 3 + 2]);
      grp.quaternion.set(xquat[b * 4 + 1], xquat[b * 4 + 2], xquat[b * 4 + 3], xquat[b * 4]);
    }
    updateGasSprings();

    if (baseGroup) {
      keyLight.position.set(baseGroup.position.x + 2.0, baseGroup.position.y - 2.8, 4.2);
      keyLight.target.position.set(baseGroup.position.x, baseGroup.position.y, 0.25);

      if (!dragging) {
        const dx = (baseGroup.position.x - controls.target.x) * 0.085;
        const dy = (baseGroup.position.y - controls.target.y) * 0.085;
        const dz = (Math.max(0.28, baseGroup.position.z - 0.02) - controls.target.z) * 0.06;
        controls.target.x += dx; controls.target.y += dy; controls.target.z += dz;
        camera.position.x += dx; camera.position.y += dy; camera.position.z += dz * 0.55;
      } else {
        const p = tetherGeo.attributes.position;
        p.setXYZ(0, baseGroup.position.x, baseGroup.position.y, baseGroup.position.z);
        p.needsUpdate = true;
      }
    }
    document.getElementById('stepCounter').textContent = `step ${step} · ${simTime.toFixed(1)}s`;
    document.getElementById('teleStats').textContent = `z=${telemetry.z.toFixed(2)}m · v=${telemetry.speed.toFixed(2)}m/s`;
    drawLiveTof(tof, perc);
  } else if (msg.type === 'error') {
    loaderText.textContent = `MuJoCo WASM notice: ${msg.message}`;
  }
};

document.querySelectorAll('[data-skill]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const sk = btn.dataset.skill;
    if (sk === 'sr') {
      worker.postMessage({ type: 'reset', pose: 'tipped' });
    } else {
      setSkillUI(sk, '');
      worker.postMessage({ type: 'cmd', skill: sk });
    }
  });
});

document.getElementById('tipBtn').addEventListener('click', () => worker.postMessage({ type: 'shove' }));
document.getElementById('resetBtn').addEventListener('click', () => {
  setSkillUI('drive', '');
  worker.postMessage({ type: 'cmd', skill: 'drive', height: 0.24 });
  worker.postMessage({ type: 'reset', pose: 'origin' });
});
document.getElementById('pauseBtn').addEventListener('click', () => {
  paused = !paused;
  document.getElementById('pauseIcon').innerHTML = paused ? PLAY_INNER : PAUSE_INNER;
  worker.postMessage({ type: 'pause', paused });
});
const drawer = document.getElementById('controlsDrawer');
document.getElementById('drawerBtn').addEventListener('click', (e) => {
  const open = drawer.classList.toggle('open');
  e.currentTarget.classList.toggle('soft', open);
});
document.getElementById('tofToggleBtn').addEventListener('click', () => setAutoTofUI(!autoTofEnabled));
document.getElementById('autoTofBtn').addEventListener('click', () => setAutoTofUI(!autoTofEnabled));

document.getElementById('heightSlider').addEventListener('input', (e) => {
  const v = Number(e.target.value);
  document.getElementById('heightVal').textContent = `${v.toFixed(3)} m`;
  worker.postMessage({ type: 'cmd', height: v });
});
document.getElementById('frictionSlider').addEventListener('input', (e) => {
  const v = Number(e.target.value);
  document.getElementById('frictionVal').textContent = v.toFixed(2);
  worker.postMessage({ type: 'cmd', friction: v });
});
document.getElementById('noiseSlider').addEventListener('input', (e) => {
  const v = Number(e.target.value);
  document.getElementById('noiseVal').textContent = v.toFixed(2);
  worker.postMessage({ type: 'cmd', noise: v });
});

const policyToggleBtn = document.getElementById('policyToggleBtn');
function togglePolicy() {
  policyEnabled = !policyEnabled;
  policyToggleBtn.classList.toggle('active', policyEnabled);
  policyToggleBtn.classList.toggle('soft', !policyEnabled);
  policyToggleBtn.textContent = policyEnabled ? 'Policy ON' : 'Policy OFF';
  document.getElementById('policyDot').classList.toggle('off', !policyEnabled);
  worker.postMessage({ type: 'cmd', enabled: policyEnabled });
}
policyToggleBtn.addEventListener('click', togglePolicy);

document.getElementById('autoSrBtn').addEventListener('click', (e) => {
  autoSrEnabled = !autoSrEnabled;
  e.target.classList.toggle('active', autoSrEnabled);
  e.target.classList.toggle('soft', !autoSrEnabled);
  worker.postMessage({ type: 'cmd', autoSr: autoSrEnabled });
});
document.getElementById('hlGyroBtn').addEventListener('click', (e) => {
  highLowGyro = !highLowGyro;
  e.target.classList.toggle('active', highLowGyro);
  e.target.classList.toggle('soft', !highLowGyro);
  if (highLowGyro) {
    setSkillUI('gyro', '高低陀螺平动 · 锁头');
    worker.postMessage({ type: 'cmd', skill: 'gyro', highLowGyro: true });
  } else {
    worker.postMessage({ type: 'cmd', highLowGyro: false });
  }
});

document.getElementById('tpOriginBtn').addEventListener('click', () => {
  setSkillUI('drive', '');
  worker.postMessage({ type: 'reset', pose: 'origin' });
  controls.target.set(0, 0, 0.30);
  camera.position.set(1.52, -1.68, 0.96);
});
document.getElementById('tpStairBtn').addEventListener('click', () => {
  setAutoTofUI(true);
  document.getElementById('heightSlider').value = '0.23';
  document.getElementById('heightVal').textContent = '0.230 m';
  setSkillUI('drive', 'ToF 自动巡航上台阶');
  worker.postMessage({ type: 'reset', pose: 'stair_auto' });
  controls.target.set(0.8, 0.0, 0.35);
  camera.position.set(1.4, -2.5, 1.1);
});
document.getElementById('tpJump400Btn').addEventListener('click', () => {
  setAutoTofUI(true);
  document.getElementById('heightSlider').value = '0.22';
  document.getElementById('heightVal').textContent = '0.220 m';
  setSkillUI('drive', 'ToF 自动 400mm 起跳');
  worker.postMessage({ type: 'reset', pose: 'jump400_auto' });
  controls.target.set(0.8, 3.6, 0.38);
  camera.position.set(1.2, 1.1, 1.05);
});
document.getElementById('tpHighlandBtn').addEventListener('click', () => {
  setAutoTofUI(true);
  document.getElementById('heightSlider').value = '0.36';
  document.getElementById('heightVal').textContent = '0.360 m';
  setSkillUI('drive', 'ToF 高地自动压腿');
  worker.postMessage({ type: 'reset', pose: 'highland_auto' });
  controls.target.set(-3.0, 0.0, 0.55);
  camera.position.set(-2.2, -2.5, 1.25);
});

// Keyboard WASD / Arrow / Space / P
const keys = new Set();
function pushKeys() {
  let vx = 0, vy = 0, yaw = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) vx += 1.25;
  if (keys.has('KeyS') || keys.has('ArrowDown')) vx -= 1.25;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) {
    if (currentSkill === 'gyro') vy += 0.65; else yaw += 2.6;
  }
  if (keys.has('KeyD') || keys.has('ArrowRight')) {
    if (currentSkill === 'gyro') vy -= 0.65; else yaw -= 2.6;
  }
  worker.postMessage({ type: 'cmd', vx, vy, yaw });
}
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyP') { togglePolicy(); return; }
  if (e.code === 'Space') {
    e.preventDefault();
    setSkillUI('jump', '');
    worker.postMessage({ type: 'cmd', skill: 'jump' });
    return;
  }
  if (!keys.has(e.code)) { keys.add(e.code); pushKeys(); }
});
window.addEventListener('keyup', (e) => {
  if (keys.delete(e.code)) pushKeys();
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}

buildRobotMeshes().then(() => animate());
