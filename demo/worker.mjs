/**
 * WheelLeg AIO6 + STM32H523 Model A v3 Dual-Network Physics & Control Web Worker
 * - Runs closed-chain gas-spring wheel-leg MuJoCo WASM at 2000 Hz (0.5 ms dt)
 * - Runs bit-exact pure-JS AIO6 6-in-1 policy (STM32H7, 524 KiB) at 100 Hz
 * - Runs bit-exact pure-JS Model A v3 perception CNN+MLP (STM32H523, 172 KiB) at 12.5 Hz (80 ms)
 *   driving closed-loop autonomous stair climb, 400 mm step-up auto-jump, and highland descent!
 * - Implements full embedded Adjusting.h two-stage Classical -> RL self-righting
 *   (kRotateLeg1 -> kCorrectBody -> 300 ms damping settle -> kRLSelfRighting -> readyForFlat 300 ms -> Drive)
 * - World-heading locked gimbal yaw stabilization during 90 rpm gyro & translating gyro
 */
import { Aio6Policy, Aio6Controller, clamp, wrapAngle, policyAngle } from './aio6_policy.js';
import { ModelAv3Perception } from './perception_model.js';

const JOINT_NAMES = [
  'l_hip_thigh_joint',
  'l_hip_drive_joint',
  'l_wheel_joint',
  'r_hip_thigh_joint',
  'r_hip_drive_joint',
  'r_wheel_joint'
];
const ACT_NAMES = [
  'motor_l_hip_thigh_joint',
  'motor_l_hip_drive_joint',
  'motor_l_wheel_joint',
  'motor_r_hip_thigh_joint',
  'motor_r_hip_drive_joint',
  'motor_r_wheel_joint'
];

// Arena obstacle AABBs matching robot_sim.xml & robot_meshes.json 1-to-1
const ARENA_BOXES = [
  { min: [2.00, -1.35, 0.00], max: [2.58, 1.35, 0.20] }, // stair_step1 (20 cm)
  { min: [2.58, -1.35, 0.00], max: [4.58, 1.35, 0.40] }, // stair_step2 (40 cm)
  { min: [2.15,  2.35, 0.00], max: [4.55, 4.85, 0.40] }, // jump400_stage (40 cm sheer wall)
  { min: [-4.50, -1.35, 0.00], max: [-2.30, 1.35, 0.35] }, // highland_deck
  { min: [-2.30, -1.35, 0.00], max: [-2.14, 1.35, 0.40] }, // highland_lip
  { min: [-2.14, -1.35, 0.00], max: [-1.38, 1.35, 0.20] }  // highland_mid
];

// Precompute 18x14 VL53L9CX unit rays in base_link frame (ST radial_to_perp optics, portrait, 20 deg down)
const TOF_RAYS = (() => {
  const H = 18, W = 14, bin = 6;
  const focal = 2428.16 / (10.17 * 2 * bin);
  const alpha = -0.00015;
  const xc = (W - 1) * 0.5, yc = (H - 1) * 0.5;
  const pitch = 20 * Math.PI / 180;
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const out = new Float32Array(H * W * 3);
  let k = 0;
  for (let r = 0; r < H; r++) {
    for (let c = 0; c < W; c++) {
      const dx = c - xc, dy = r - yc;
      const ud = 1.0 + (bin * bin * 0.25) * alpha * (dx * dx + dy * dy);
      const denom = ud * focal;
      const kz = 1.0 / Math.sqrt(1.0 + (dx * dx + dy * dy) / (denom * denom));
      const kx = dx * kz / denom;
      const ky = dy * kz / denom;
      const bx0 = kz, by0 = -kx, bz0 = -ky;
      out[k++] = cp * bx0 + sp * bz0;
      out[k++] = by0;
      out[k++] = -sp * bx0 + cp * bz0;
    }
  }
  return out;
})();

function quatRot(q, vx, vy, vz, out) {
  const w = q[0], x = q[1], y = q[2], z = q[3];
  const tx = 2 * (y * vz - z * vy);
  const ty = 2 * (z * vx - x * vz);
  const tz = 2 * (x * vy - y * vx);
  out[0] = vx + w * tx + (y * tz - z * ty);
  out[1] = vy + w * ty + (z * tx - x * tz);
  out[2] = vz + w * tz + (x * ty - y * tx);
}

function quatRotInv(q, vx, vy, vz, out) {
  const w = q[0], x = -q[1], y = -q[2], z = -q[3];
  const tx = 2 * (y * vz - z * vy);
  const ty = 2 * (z * vx - x * vz);
  const tz = 2 * (x * vy - y * vx);
  out[0] = vx + w * tx + (y * tz - z * ty);
  out[1] = vy + w * ty + (z * tx - x * tz);
  out[2] = vz + w * tz + (x * ty - y * tx);
}

function eulerFromQuat(q) {
  const w = q[0], x = q[1], y = q[2], z = q[3];
  const roll = Math.atan2(2 * (w * x + y * z), 1 - 2 * (x * x + y * y));
  const pitch = Math.asin(clamp(2 * (w * y - z * x), -1.0, 1.0));
  const yaw = Math.atan2(2 * (w * z + x * y), 1 - 2 * (y * y + z * z));
  return { roll, pitch, yaw };
}

function vmcLegPhi(qBack, qFront) {
  const t1 = wrapAngle(qBack);
  let t2 = wrapAngle(qFront);
  if (t1 > t2) t2 += 2 * Math.PI;
  if (t2 - t1 > 2 * Math.PI) t2 -= 2 * Math.PI;
  return wrapAngle(0.5 * (t1 + t2));
}

function legLenFromHips(qThigh, qDrive) {
  const qf = wrapAngle(qThigh + 0.5 * Math.PI);
  const qb = wrapAngle(qDrive + 0.5 * Math.PI);
  const hs = clamp(0.5 * (qf - qb), 0.15, Math.PI - 0.15);
  const s = 0.21 * Math.sin(hs);
  return 0.21 * Math.cos(hs) + Math.sqrt(Math.max(0.25 * 0.25 - s * s, 1e-6));
}

function rayAabb(ox, oy, oz, dx, dy, dz, b) {
  let tmin = 0.0, tmax = 4.0;
  const orig = [ox, oy, oz], dir = [dx, dy, dz];
  for (let i = 0; i < 3; i++) {
    if (Math.abs(dir[i]) < 1e-8) {
      if (orig[i] < b.min[i] || orig[i] > b.max[i]) return 99.0;
    } else {
      let t1 = (b.min[i] - orig[i]) / dir[i];
      let t2 = (b.max[i] - orig[i]) / dir[i];
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      if (t1 > tmin) tmin = t1;
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return 99.0;
    }
  }
  return tmin > 0.04 ? tmin : (tmax > 0.04 ? tmax : 99.0);
}

const tofDepthBuf = new Uint16Array(18 * 14);
const tmpVec = new Float32Array(3);
const tmpDir = new Float32Array(3);

// Compute live 18x14 VL53L9CX virtual depth map + sheer 400 mm ledge optical profile from the rays alone
function computeVirtualTof(basePos, baseQuat) {
  quatRot(baseQuat, 0.232, 0.0, 0.048, tmpVec);
  const ox = basePos[0] + tmpVec[0];
  const oy = basePos[1] + tmpVec[1];
  const oz = basePos[2] + tmpVec[2];

  let cliffMinDist = 9.0;
  let cliffMaxZ = 0.0;
  let cliffHits = 0;
  let stepMaxZ = 0.0;

  for (let r = 0; r < 18; r++) {
    for (let c = 0; c < 14; c++) {
      const i = r * 14 + c;
      quatRot(baseQuat, TOF_RAYS[i * 3], TOF_RAYS[i * 3 + 1], TOF_RAYS[i * 3 + 2], tmpDir);
      let best = 4.0;
      if (tmpDir[2] < -1e-5) {
        const tg = -oz / tmpDir[2];
        if (tg > 0.04 && tg < best) best = tg;
      }
      for (let b = 0; b < ARENA_BOXES.length; b++) {
        const tb = rayAabb(ox, oy, oz, tmpDir[0], tmpDir[1], tmpDir[2], ARENA_BOXES[b]);
        if (tb < best) best = tb;
      }
      tofDepthBuf[i] = Math.round(best * 1000);

      // Inspect center columns (c=5..8) for real vertical obstacle height relative to wheel base
      if (c >= 5 && c <= 8 && best < 2.2) {
        const hz = oz + tmpDir[2] * best;
        const groundZ = Math.max(0.0, basePos[2] - 0.30);
        const relZ = hz - groundZ;
        if (relZ > stepMaxZ) stepMaxZ = relZ;
        // A vertical face hit: 0.14..0.44m above ground within 1.45m forward
        if (relZ >= 0.32 && relZ <= 0.46 && best < 1.55) {
          cliffHits++;
          if (best < cliffMinDist) cliffMinDist = best;
          if (relZ > cliffMaxZ) cliffMaxZ = relZ;
        }
      }
    }
  }
  return {
    tof: tofDepthBuf,
    cliff400: cliffHits >= 4 && cliffMaxZ >= 0.34 && cliffMinDist >= 0.62 && cliffMinDist <= 1.25,
    cliffDist: cliffMinDist
  };
}

async function loadMujocoModule() {
  const candidates = [
    'https://cdn.jsdelivr.net/npm/mujoco-js@0.0.7/dist/mujoco_wasm.js',
    'https://cdn.jsdelivr.net/npm/@mujoco/mujoco/+esm',
    'https://unpkg.com/mujoco-js@0.0.7/dist/mujoco_wasm.js'
  ];
  let lastErr = null;
  for (const url of candidates) {
    try {
      postMessage({ type: 'status', text: 'Loading MuJoCo WASM…' });
      const mod = await import(url);
      const loader = mod.default || mod.load_mujoco || mod;
      return await loader();
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error('Failed to load MuJoCo WASM from CDN');
}

function findId(mj, model, objType, name) {
  if (typeof mj.mj_name2id === 'function') {
    const id = mj.mj_name2id(model, objType, name);
    if (id >= 0) return id;
  }
  return -1;
}

// Runtime state
let mj = null, model = null, data = null;
let controller = null;
let perceptionNet = null;
let initQpos = null;
let bodyNames = [];
let jQadr = [7, 10, 9, 14, 17, 16];
let jDadr = [6, 9, 8, 13, 16, 15];
let aIds = [1, 0, 2, 4, 3, 5];
let gsTids = [2, 3];
let gsAids = [6, 7];
let gyQadr = 21, gyDadr = 20, gyAid = 8;
let gimbalWorldYaw = 0.0;
let wasGyro = false;
let baseBid = 1;

let paused = false;
let stepCount = 0;
let simTime = 0;
let cmd = {
  skill: 'drive',
  vx: 0, vy: 0, yaw: 0,
  height: 0.24,
  noise: 0,
  friction: 0.85,
  enabled: true,
  autoSr: true,
  autoTof: true,
  highLowGyro: false,
  autoCruise: null // null | 'stair' | 'jump400' | 'highland'
};
let drag = { active: false, tx: 0, ty: 0, tz: 0.45 };
let policyOut = { target: new Float32Array(6), kp: 20.0 };
const torque6 = new Float32Array(6);
const q6 = new Float32Array(6);
const dq6 = new Float32Array(6);
const gravB = new Float32Array(3);
const angB = new Float32Array(3);
const proprio16 = new Float32Array(16);
const cmdAndGz4 = new Float32Array(4);

// Live Model A v3 perception closed-loop state
let percState = {
  modeName: 'KEEP',
  probs: [1, 0, 0, 0],
  hTarget: 0.24,
  stairHoldTicks: 0,
  lowmidHoldTicks: 0,
  jumpCooldownTicks: 0,
  cliff400Ready: false
};

// Jumping.h Freefall -> Touchdown Hot-Switch state
let jumpFsm = { active: false, steps: 0, ffMs: 0, azFilt: 9.81, prevVz: 0.0 };

// Full Embedded Adjusting.h Classical -> RL Self-Righting state machine!
let srFsm = {
  active: false,
  phase: 'IDLE', // 'kRotateLeg1' | 'kCorrectBody' | 'kSettle300ms' | 'kRLSelfRighting'
  phaseStartT: 0,
  settleUntilT: -1,
  enterPitch: 0,
  lSettled: false,
  rSettled: false,
  rlStableSteps: 0
};

function startAdjustingSr(pitchRad) {
  srFsm = {
    active: true,
    phase: 'kRotateLeg1',
    phaseStartT: simTime,
    settleUntilT: -1,
    enterPitch: pitchRad,
    lSettled: false,
    rSettled: false,
    rlStableSteps: 0
  };
  cmd.skill = 'sr';
  cmd.autoCruise = null;
  postMessage({ type: 'skillSync', skill: 'sr', srPhase: '传统旋腿 (kRotateLeg1)' });
}

function resetRobot(pose = 'origin') {
  if (!mj || !model || !data) return;
  if (typeof mj.mj_resetData === 'function') mj.mj_resetData(model, data);
  data.qpos.set(initQpos);
  data.qvel.fill(0);
  data.ctrl.fill(0);
  data.xfrc_applied.fill(0);

  cmd.autoCruise = null;
  srFsm.active = false;
  srFsm.phase = 'IDLE';
  jumpFsm = { active: false, steps: 0, ffMs: 0, azFilt: 9.81, prevVz: 0.0 };
  percState = { modeName: 'KEEP', probs: [1, 0, 0, 0], hTarget: cmd.height, stairHoldTicks: 0, lowmidHoldTicks: 0, jumpCooldownTicks: 0, cliff400Ready: false };
  if (perceptionNet) perceptionNet.reset();

  if (pose === 'stair' || pose === 'stair_auto') {
    data.qpos[0] = 0.15; data.qpos[1] = 0.0; data.qpos[2] = initQpos[2];
    cmd.height = 0.23; // Start LOW so Model A v3 proactively lifts & climbs!
    cmd.skill = 'drive';
    if (pose === 'stair_auto') cmd.autoCruise = 'stair';
  } else if (pose === 'jump400' || pose === 'jump400_auto') {
    data.qpos[0] = -0.35; data.qpos[1] = 3.60; data.qpos[2] = initQpos[2];
    cmd.height = 0.22;
    cmd.skill = 'drive';
    if (pose === 'jump400_auto') cmd.autoCruise = 'jump400';
  } else if (pose === 'highland' || pose === 'highland_auto') {
    data.qpos[0] = -3.65; data.qpos[1] = 0.0; data.qpos[2] = initQpos[2] + 0.35;
    cmd.height = 0.36; // Start TALL so Model A v3 detects drop-off & lowers to 0.26 m!
    cmd.skill = 'drive';
    if (pose === 'highland_auto') cmd.autoCruise = 'highland';
  } else if (pose === 'tipped') {
    // True upside-down / pitched-back crash pose to demonstrate FULL embedded Adjusting.h (Classical flip -> 300ms settle -> RL SR -> Drive)!
    const a = (-115 * Math.PI / 180) * 0.5;
    data.qpos[2] = 0.28;
    data.qpos[3] = Math.cos(a); data.qpos[4] = 0; data.qpos[5] = Math.sin(a); data.qpos[6] = 0;
    if (typeof mj.mj_forward === 'function') mj.mj_forward(model, data);
    // Let chassis drop naturally onto ground for 250ms before engaging Adjusting.h
    for (let k = 0; k < 500; k++) {
      for (let s = 0; s < 2; s++) {
        const len = data.ten_length[gsTids[s]];
        const dd = len - 0.2199987897436914;
        data.ctrl[gsAids[s]] = 340.0 - (-13210.44859774003 * dd * dd + 74801.61048759645 * dd * dd * dd);
      }
      mj.mj_step(model, data);
    }
  } else {
    cmd.skill = 'drive';
  }

  if (typeof mj.mj_forward === 'function') mj.mj_forward(model, data);
  controller.reset();
  stepCount = 0;
  simTime = 0;
  gimbalWorldYaw = 0.0;
  wasGyro = false;

  if (pose === 'tipped') {
    const eu = eulerFromQuat(data.qpos.subarray(3, 7));
    startAdjustingSr(eu.pitch);
  } else {
    postMessage({ type: 'skillSync', skill: cmd.skill, srPhase: '' });
  }
}

function applyFriction(mu) {
  if (!model || !model.geom_friction) return;
  for (let g = 0; g < Math.min(7, model.ngeom); g++) {
    model.geom_friction[g * 3] = mu;
  }
}

function readBodyNames(model) {
  const names = [];
  if (model.names && model.name_bodyadr) {
    const dec = new TextDecoder();
    for (let b = 0; b < model.nbody; b++) {
      const start = model.name_bodyadr[b];
      let end = start;
      while (end < model.names.length && model.names[end] !== 0) end++;
      names.push(dec.decode(model.names.subarray(start, end)));
    }
  }
  return names;
}

async function init() {
  try {
    postMessage({ type: 'status', text: 'Downloading AIO6 (524 KiB) + Model A v3 (172 KiB) + robot XML…' });
    const [xmlRes, manRes, wRes, pManRes, pBinRes] = await Promise.all([
      fetch('./robot_sim.xml'),
      fetch('./aio6_manifest.json'),
      fetch('./aio6_weights.bin'),
      fetch('./model_a_v3_manifest.json'),
      fetch('./model_a_v3.bin')
    ]);
    const [xmlText, manifest, weightsBuf, pManifest, pBin] = await Promise.all([
      xmlRes.text(), manRes.json(), wRes.arrayBuffer(), pManRes.json(), pBinRes.arrayBuffer()
    ]);
    initQpos = new Float64Array(manifest.initial_qpos);

    const policy = new Aio6Policy(weightsBuf, manifest);
    controller = new Aio6Controller(policy);
    perceptionNet = new ModelAv3Perception(pBin, pManifest);

    mj = await loadMujocoModule();
    try { mj.FS.mkdir('/working'); } catch {}
    try { mj.FS.mount(mj.MEMFS, { root: '.' }, '/working'); } catch {}
    mj.FS.writeFile('/working/robot_sim.xml', xmlText);

    if (mj.MjModel && typeof mj.MjModel.mj_loadXML === 'function') {
      model = mj.MjModel.mj_loadXML('/working/robot_sim.xml', null);
    } else if (typeof mj.loadModelFromXML === 'function') {
      model = mj.loadModelFromXML('/working/robot_sim.xml');
    } else if (mj.MjModel && typeof mj.MjModel.loadFromXML === 'function') {
      model = mj.MjModel.loadFromXML('/working/robot_sim.xml');
    } else {
      model = new mj.Model('/working/robot_sim.xml');
    }
    data = mj.MjData ? new mj.MjData(model) : new mj.State(model);

    bodyNames = readBodyNames(model);
    if (bodyNames.length === 0) {
      bodyNames = [
        'world','base_link','l_thigh_link','l_shank_link','l_wheel_link','l_hip_drive_link',
        'l_link2_link','l_link3_link','l_parallel_link','r_thigh_link','r_shank_link','r_wheel_link',
        'r_hip_drive_link','r_link2_link','r_link3_link','r_parallel_link','gimbal_yaw_link',
        'gimbal_pitch_link','gimbal_chute2_link','gimbal_pitch_crank_link','gimbal_pitch_coupler_link',
        'gimbal_chute1_link','l_thick_sprocket_link','l_thin_sprocket_link','r_thick_sprocket_link',
        'r_thin_sprocket_link','gimbal_yaw_motor_link'
      ];
    }

    if (mj.mjtObj && typeof mj.mj_name2id === 'function') {
      const qCheck = JOINT_NAMES.map((n) => findId(mj, model, mj.mjtObj.mjOBJ_JOINT.value ?? mj.mjtObj.mjOBJ_JOINT, n));
      if (qCheck.every((id) => id >= 0)) {
        jQadr = qCheck.map((id) => model.jnt_qposadr[id]);
        jDadr = qCheck.map((id) => model.jnt_dofadr[id]);
      }
      const aCheck = ACT_NAMES.map((n) => findId(mj, model, mj.mjtObj.mjOBJ_ACTUATOR.value ?? mj.mjtObj.mjOBJ_ACTUATOR, n));
      if (aCheck.every((id) => id >= 0)) aIds = aCheck;
      const tCheck = ['L_gas_spring', 'R_gas_spring'].map((n) => findId(mj, model, mj.mjtObj.mjOBJ_TENDON.value ?? mj.mjtObj.mjOBJ_TENDON, n));
      if (tCheck.every((id) => id >= 0)) gsTids = tCheck;
      const gaCheck = ['L_gas_spring_force', 'R_gas_spring_force'].map((n) => findId(mj, model, mj.mjtObj.mjOBJ_ACTUATOR.value ?? mj.mjtObj.mjOBJ_ACTUATOR, n));
      if (gaCheck.every((id) => id >= 0)) gsAids = gaCheck;
      const gyJid = findId(mj, model, mj.mjtObj.mjOBJ_JOINT.value ?? mj.mjtObj.mjOBJ_JOINT, 'gimbal_yaw_joint');
      if (gyJid >= 0) {
        gyQadr = model.jnt_qposadr[gyJid];
        gyDadr = model.jnt_dofadr[gyJid];
      }
      const gyAct = findId(mj, model, mj.mjtObj.mjOBJ_ACTUATOR.value ?? mj.mjtObj.mjOBJ_ACTUATOR, 'motor_gimbal_yaw');
      if (gyAct >= 0) gyAid = gyAct;
      const bCheck = findId(mj, model, mj.mjtObj.mjOBJ_BODY.value ?? mj.mjtObj.mjOBJ_BODY, 'base_link');
      if (bCheck >= 0) baseBid = bCheck;
    }

    resetRobot('origin');
    postMessage({ type: 'ready', bodyNames, nbody: model.nbody });
    scheduleLoop();
  } catch (err) {
    postMessage({ type: 'error', message: String(err && err.stack ? err.stack : err) });
  }
}

let lastTickMs = 0;
function tick() {
  if (!model || !data) return;
  const now = performance.now();
  const dtWall = lastTickMs ? Math.min(0.032, (now - lastTickMs) / 1000) : 0.016;
  lastTickMs = now;

  let tofScan = null;
  if (!paused) {
    const policyTicks = dtWall >= 0.018 ? 2 : 1;
    for (let pt = 0; pt < policyTicks; pt++) {
      for (let i = 0; i < 6; i++) {
        q6[i] = data.qpos[jQadr[i]];
        dq6[i] = data.qvel[jDadr[i]];
      }
      angB[0] = data.qvel[3]; angB[1] = data.qvel[4]; angB[2] = data.qvel[5];
      const basePos = data.xpos.subarray(baseBid * 3, baseBid * 3 + 3);
      const baseQuat = data.qpos.subarray(3, 7);
      quatRotInv(baseQuat, 0, 0, -1, gravB);
      const eu = eulerFromQuat(baseQuat);

      // 1. Live 18x14 ToF raycast + STM32H523 Model A v3 inference every 80 ms (8 ticks)
      tofScan = computeVirtualTof(basePos, baseQuat);
      if (perceptionNet && stepCount % 8 === 0) {
        proprio16[0] = angB[0] * 0.25; proprio16[1] = angB[1] * 0.25; proprio16[2] = angB[2] * 0.25;
        proprio16[3] = gravB[0]; proprio16[4] = gravB[1]; proprio16[5] = gravB[2];
        proprio16[6] = policyAngle(q6[0]); proprio16[7] = policyAngle(q6[1]);
        proprio16[8] = policyAngle(q6[3]); proprio16[9] = policyAngle(q6[4]);
        for (let i = 0; i < 6; i++) proprio16[10 + i] = dq6[i] * 0.05;
        cmdAndGz4[0] = cmd.height;
        cmdAndGz4[1] = cmd.vx;
        cmdAndGz4[2] = cmd.vy;
        cmdAndGz4[3] = gravB[2];
        const res = perceptionNet.step(tofScan.tof, proprio16, cmdAndGz4);
        percState.modeName = res.modeName;
        percState.probs = res.probs;
        percState.hTarget = res.hTarget;
        if (res.probs[1] >= 0.44 || (res.hTarget >= 0.31 && cmd.height < 0.30)) {
          percState.stairHoldTicks = 65;
        }
        if (res.probs[2] >= 0.45) {
          percState.lowmidHoldTicks = 60;
        }
      }
      if (percState.stairHoldTicks > 0) percState.stairHoldTicks--;
      if (percState.lowmidHoldTicks > 0) percState.lowmidHoldTicks--;
      if (percState.jumpCooldownTicks > 0) percState.jumpCooldownTicks--;

      // 2. Auto-trigger FULL Adjusting.h Classical->RL Self-Righting when tipped!
      if (cmd.autoSr && cmd.enabled && !drag.active && !srFsm.active && cmd.skill !== 'jump' &&
          (Math.abs(eu.roll) > 0.78 || Math.abs(eu.pitch) > 0.88 || gravB[2] > -0.35)) {
        startAdjustingSr(eu.pitch);
      }

      // 3. Optional 1-click autonomous showcase cruise (user can override anytime with WASD)
      let cruiseVx = cmd.vx, cruiseVy = cmd.vy, cruiseYaw = cmd.yaw;
      if (cmd.autoCruise === 'stair') {
        const x = data.qpos[0];
        if (x < 3.45) {
          cruiseVx = simTime < 0.3 ? 0.0 : 1.22;
          cruiseYaw = clamp(-2.8 * eu.yaw - 1.2 * data.qpos[1], -1.2, 1.2);
        } else {
          cruiseVx = 0.0; cruiseYaw = 0.0;
          cmd.autoCruise = null;
        }
      } else if (cmd.autoCruise === 'jump400') {
        const x = data.qpos[0];
        if (x < 3.55) {
          cruiseVx = simTime < 0.25 ? 0.0 : (percState.jumpCooldownTicks > 0 && !jumpFsm.active ? 0.85 : 2.0);
          cruiseYaw = clamp(-2.8 * eu.yaw - 1.4 * (data.qpos[1] - 3.60), -1.2, 1.2);
        } else {
          cruiseVx = 0.0; cruiseYaw = 0.0;
          cmd.autoCruise = null;
        }
      } else if (cmd.autoCruise === 'highland') {
        const x = data.qpos[0];
        if (x < -0.55) {
          cruiseVx = simTime < 0.35 ? 0.0 : 1.15;
          cruiseYaw = clamp(-2.8 * eu.yaw - 1.2 * data.qpos[1], -1.2, 1.2);
        } else {
          cruiseVx = 0.0; cruiseYaw = 0.0;
          cmd.autoCruise = null;
        }
      }

      // 4. Live Closed-Loop ToF Perception -> AIO6 Skill & Height Modulation!
      const effCmd = { ...cmd, vx: cruiseVx, vy: cruiseVy, yaw: cruiseYaw };
      let effectiveModeBadge = percState.modeName;
      if (cmd.autoTof && cmd.enabled && !srFsm.active && (cmd.skill === 'drive' || cmd.skill === 'stair')) {
        // 4a. 400mm Sheer Cliff Auto-Jump Trigger (VL53-GRU window!)
        const fwdSpeed = data.qvel[0] * Math.cos(eu.yaw) + data.qvel[1] * Math.sin(eu.yaw);
        if (tofScan.cliff400 && percState.jumpCooldownTicks === 0 && (fwdSpeed >= 1.15 || effCmd.vx >= 1.5)) {
          effectiveModeBadge = 'JUMP400';
          if (tofScan.cliffDist <= 1.08) {
            cmd.skill = 'jump';
            effCmd.skill = 'jump';
            percState.jumpCooldownTicks = 180;
            jumpFsm = { active: true, steps: 0, ffMs: 0, azFilt: 9.81, prevVz: data.qvel[2] };
            controller.resetJump();
            postMessage({ type: 'skillSync', skill: 'jump', srPhase: 'ToF 400mm 自动起跳' });
          } else {
            effCmd.height = 0.175; // Pre-crouch right before takeoff!
          }
        }
        // 4b. Model A v3 Autonomous Stair Climb (STAIR prob -> lift to 0.365m + SKILL_STAIR!)
        else if (percState.stairHoldTicks > 0 && effCmd.vx > 0.15) {
          effectiveModeBadge = 'STAIR';
          effCmd.skill = 'stair';
          effCmd.height = 0.365;
          if (cmd.skill !== 'stair') {
            cmd.skill = 'stair';
            postMessage({ type: 'skillSync', skill: 'stair', srPhase: 'ToF 自动上台阶' });
          }
        }
        // 4c. Model A v3 Highland Drop-Off (LOWMID -> auto-crouch to 0.26m!)
        else if (percState.lowmidHoldTicks > 0) {
          effectiveModeBadge = 'LOWMID';
          effCmd.height = Math.min(effCmd.height, 0.26);
          if (cmd.skill === 'stair') {
            cmd.skill = 'drive';
            effCmd.skill = 'drive';
            postMessage({ type: 'skillSync', skill: 'drive', srPhase: '' });
          }
        } else if (cmd.skill === 'stair' && percState.stairHoldTicks === 0 && !cmd.manualStair) {
          cmd.skill = 'drive';
          effCmd.skill = 'drive';
          postMessage({ type: 'skillSync', skill: 'drive', srPhase: '' });
        }
      }

      // 5. Gyro + Translating High-Low Gyro (world-locked gimbal turret!)
      if (effCmd.skill === 'gyro') {
        if (!wasGyro) {
          gimbalWorldYaw = wrapAngle(eu.yaw + data.qpos[gyQadr]);
          wasGyro = true;
        }
        effCmd.yaw = 9.42; // 90 rpm!
        if (cmd.highLowGyro) {
          effCmd.height = 0.305 + 0.068 * Math.sin(simTime * 3.0);
          // Smooth world-frame gyro translation if user isn't pressing WASD!
          if (Math.abs(cmd.vx) < 0.05 && Math.abs(cmd.vy) < 0.05) {
            effCmd.vx = 0.56 * Math.cos(simTime * 0.85);
            effCmd.vy = 0.38 * Math.sin(simTime * 0.85);
          }
        }
      } else {
        wasGyro = false;
        gimbalWorldYaw = eu.yaw;
      }

      // 6. Full Embedded Adjusting.h Two-Stage Classical -> RL Self-Righting Execution
      let useClassicalTorques = false;
      let clsTl = 0, clsTr = 0, clsKd = 0;

      if (srFsm.active && cmd.enabled) {
        const bodyOk = Math.abs(eu.roll) < 0.50 && Math.abs(eu.pitch) < 0.60;
        const phiL = vmcLegPhi(q6[1], q6[0]), phiR = vmcLegPhi(q6[4], q6[3]);
        const dphiL = 0.5 * (dq6[1] + dq6[0]), dphiR = 0.5 * (dq6[4] + dq6[3]);
        const lL = legLenFromHips(q6[0], q6[1]), lR = legLenFromHips(q6[3], q6[4]);

        if (srFsm.phase === 'kRotateLeg1') {
          if (bodyOk) {
            srFsm.phase = 'kRLSelfRighting';
            srFsm.phaseStartT = simTime;
            srFsm.settleUntilT = -1;
            postMessage({ type: 'skillSync', skill: 'sr', srPhase: 'RL 自起 (AIO6 SR)' });
          } else {
            const el = simTime - srFsm.phaseStartT;
            if ((el > 0.10 && srFsm.lSettled && srFsm.rSettled) ||
                (el > 0.20 && Math.abs(phiL - phiR) < 0.40 && (srFsm.lSettled || srFsm.rSettled)) ||
                el > 0.55) {
              srFsm.phase = 'kCorrectBody';
              srFsm.phaseStartT = simTime;
              postMessage({ type: 'skillSync', skill: 'sr', srPhase: '传统翻身 (kCorrectBody)' });
            }
            srFsm.lSettled = Math.abs(dphiL) < 0.5;
            srFsm.rSettled = Math.abs(dphiR) < 0.5;
            const bt = srFsm.enterPitch > 0 ? 8.0 : -8.0;
            clsTl = (el > 0.20 && srFsm.lSettled) ? 0.0 : bt;
            clsTr = (el > 0.20 && srFsm.rSettled) ? 0.0 : bt;
            clsKd = 0.5;
            useClassicalTorques = true;
          }
        } else if (srFsm.phase === 'kCorrectBody') {
          if (bodyOk) {
            srFsm.phase = 'kRLSelfRighting';
            srFsm.phaseStartT = simTime;
            srFsm.settleUntilT = simTime + 0.30; // Exact 300ms damping settle window!
            controller.reset();
            postMessage({ type: 'skillSync', skill: 'sr', srPhase: '阻尼沉降 (300ms)' });
            clsTl = 0; clsTr = 0; clsKd = 8.0;
            useClassicalTorques = true;
          } else {
            const bt = srFsm.enterPitch > 0 ? 40.0 : -40.0;
            const sync = clamp(100.0 * (phiL - phiR) + 5.0 * (dphiL - dphiR), -25.0, 25.0);
            clsTl = bt - sync; clsTr = bt + sync; clsKd = 8.0;
            useClassicalTorques = true;
          }
        } else if (srFsm.phase === 'kRLSelfRighting') {
          if (simTime < srFsm.settleUntilT) {
            clsTl = 0; clsTr = 0; clsKd = 8.0;
            useClassicalTorques = true;
          } else {
            if (srFsm.settleUntilT > 0) {
              srFsm.settleUntilT = -1;
              postMessage({ type: 'skillSync', skill: 'sr', srPhase: 'RL 自起 (AIO6 SR)' });
            }
            if (Math.abs(eu.roll) > 0.95 || Math.abs(eu.pitch) > 1.05) {
              srFsm.phase = 'kRotateLeg1';
              srFsm.phaseStartT = simTime;
              srFsm.enterPitch = eu.pitch;
              postMessage({ type: 'skillSync', skill: 'sr', srPhase: '传统旋腿 (回退)' });
              clsTl = 0; clsTr = 0; clsKd = 4.0;
              useClassicalTorques = true;
            } else {
              // Check exact Adjusting.h readyForFlat(leg, imu) held for 300 ms
              const underL = Math.abs(policyAngle(phiL + 0.5 * Math.PI)) <= 0.35;
              const underR = Math.abs(policyAngle(phiR + 0.5 * Math.PI)) <= 0.35;
              const ready = Math.abs(eu.roll) <= 0.15 && Math.abs(eu.pitch) <= 0.15 &&
                            Math.abs(angB[0]) <= 1.0 && Math.abs(angB[1]) <= 1.0 &&
                            Math.abs(dphiL) <= 2.0 && Math.abs(dphiR) <= 2.0 &&
                            0.5 * (lL + lR) >= 0.135 && Math.min(lL, lR) >= 0.11 &&
                            underL && underR;
              srFsm.rlStableSteps = ready ? (srFsm.rlStableSteps + 1) : 0;
              if (srFsm.rlStableSteps >= 30) {
                srFsm.active = false;
                srFsm.phase = 'IDLE';
                cmd.skill = 'drive';
                effCmd.skill = 'drive';
                effCmd.height = Math.max(cmd.height, 0.28);
                postMessage({ type: 'skillSync', skill: 'drive', srPhase: '' });
              }
            }
          }
        }
      }

      // 7. Run AIO6 Policy (unless in Classical Pre-Flip / Settle stage)
      if (cmd.enabled && !useClassicalTorques) {
        if (effCmd.skill === 'jump' && !jumpFsm.active) {
          jumpFsm = { active: true, steps: 0, ffMs: 0, azFilt: 9.81, prevVz: data.qvel[2] };
        }
        const res = controller.step({ q6, dq6, angB, gravB, yawRad: eu.yaw }, effCmd);
        policyOut.target.set(res.target);
        policyOut.kp = res.kp;
        if (res.handoff && !srFsm.active && effCmd.skill !== 'jump') {
          cmd.skill = res.handoff;
          postMessage({ type: 'skillSync', skill: res.handoff, srPhase: '' });
        }
      }

      // 8. Execute 2 PD ticks (5 ms) x 10 MuJoCo substeps (0.5 ms) = 10 ms
      for (let pd = 0; pd < 2; pd++) {
        if (cmd.enabled) {
          for (let i = 0; i < 6; i++) {
            q6[i] = data.qpos[jQadr[i]];
            dq6[i] = data.qvel[jDadr[i]];
          }
          if (useClassicalTorques) {
            // Exact Adjusting.h VMC J^T [T; 0] -> 0.5*T on each hip - kd*dq
            data.ctrl[aIds[0]] = clamp(0.5 * clsTl - clsKd * dq6[0], -40, 40);
            data.ctrl[aIds[1]] = clamp(0.5 * clsTl - clsKd * dq6[1], -40, 40);
            data.ctrl[aIds[2]] = 0.0;
            data.ctrl[aIds[3]] = clamp(0.5 * clsTr - clsKd * dq6[3], -40, 40);
            data.ctrl[aIds[4]] = clamp(0.5 * clsTr - clsKd * dq6[4], -40, 40);
            data.ctrl[aIds[5]] = 0.0;
          } else {
            controller.computeTorque(q6, dq6, policyOut.target, policyOut.kp, torque6);
            for (let ax = 0; ax < 6; ax++) data.ctrl[aIds[ax]] = torque6[ax];
          }
        } else {
          for (let ax = 0; ax < 6; ax++) data.ctrl[aIds[ax]] = 0.0;
        }

        // Interactive mouse drag spring-damper on base_link
        data.xfrc_applied.fill(0);
        if (drag.active) {
          const bx = data.xpos[baseBid * 3];
          const by = data.xpos[baseBid * 3 + 1];
          const bz = data.xpos[baseBid * 3 + 2];
          const fx = clamp(240.0 * (drag.tx - bx) - 24.0 * data.qvel[0], -220, 220);
          const fy = clamp(240.0 * (drag.ty - by) - 24.0 * data.qvel[1], -220, 220);
          const fz = clamp(260.0 * (drag.tz - bz) - 26.0 * data.qvel[2], -260, 260);
          data.xfrc_applied[baseBid * 6 + 0] = fx;
          data.xfrc_applied[baseBid * 6 + 1] = fy;
          data.xfrc_applied[baseBid * 6 + 2] = fz;
          data.xfrc_applied[baseBid * 6 + 3] = clamp(-0.20 * fy, -26, 26);
          data.xfrc_applied[baseBid * 6 + 4] = clamp(0.20 * fx, -26, 26);
        }

        for (let sub = 0; sub < 10; sub++) {
          for (let s = 0; s < 2; s++) {
            const len = data.ten_length[gsTids[s]];
            const d = len - 0.2199987897436914;
            data.ctrl[gsAids[s]] = 340.0 - (-13210.44859774003 * d * d + 74801.61048759645 * d * d * d);
          }
          // World-locked gimbal yaw motor stabilization
          if (gyAid >= 0 && gyAid < data.ctrl.length) {
            const qGy = data.qpos[gyQadr];
            const dqGy = data.qvel[gyDadr];
            if (effCmd.skill === 'gyro' && cmd.enabled) {
              const bYaw = eulerFromQuat(data.qpos.subarray(3, 7)).yaw;
              const qErr = wrapAngle(gimbalWorldYaw - bYaw - qGy);
              const dqErr = -data.qvel[5] - dqGy;
              data.ctrl[gyAid] = clamp(26.0 * qErr + 1.5 * dqErr, -4.0, 4.0);
            } else {
              const qErr = wrapAngle(-qGy);
              data.ctrl[gyAid] = clamp(14.0 * qErr - 0.9 * dqGy, -3.5, 3.5);
            }
          }
          mj.mj_step(model, data);
        }
      }

      // 9. Exact Jumping.h Freefall -> Touchdown Hot-Switch (silky compliant landing!)
      if (jumpFsm.active) {
        jumpFsm.steps++;
        const azW = (data.qvel[2] - jumpFsm.prevVz) / 0.01 + 9.81;
        jumpFsm.prevVz = data.qvel[2];
        const azB = azW * (-gravB[2]);
        jumpFsm.azFilt += (0.01 / 0.025) * (azB - jumpFsm.azFilt);
        if (jumpFsm.steps >= 25) {
          if (Math.abs(azB) <= 5.5) jumpFsm.ffMs += 10;
          else if (jumpFsm.ffMs < 80) jumpFsm.ffMs = 0;
          if ((jumpFsm.ffMs >= 80 && jumpFsm.steps >= 40 && jumpFsm.azFilt >= 13.5) || jumpFsm.steps >= 82) {
            jumpFsm.active = false;
            controller.resetJump();
            cmd.skill = 'drive';
            postMessage({ type: 'skillSync', skill: 'drive', srPhase: '' });
          }
        }
      }

      stepCount++;
      simTime += 0.01;
    }
  }

  const xposCopy = new Float32Array(data.xpos.subarray(0, model.nbody * 3));
  const xquatCopy = new Float32Array(data.xquat.subarray(0, model.nbody * 4));
  if (!tofScan) tofScan = computeVirtualTof(data.xpos.subarray(baseBid * 3, baseBid * 3 + 3), data.qpos.subarray(3, 7));
  const tofCopy = new Uint16Array(tofScan.tof);

  const speed = Math.hypot(data.qvel[0], data.qvel[1]);
  postMessage({
    type: 'frame',
    step: stepCount,
    simTime,
    skill: cmd.skill,
    xpos: xposCopy,
    xquat: xquatCopy,
    tof: tofCopy,
    perc: {
      mode: tofScan.cliff400 && cmd.autoTof ? 'JUMP400' : percState.modeName,
      hTarget: percState.hTarget,
      probs: percState.probs,
      autoTof: cmd.autoTof
    },
    telemetry: {
      x: data.qpos[0],
      y: data.qpos[1],
      z: data.qpos[2],
      speed,
      yawRate: data.qvel[5],
      enabled: cmd.enabled
    }
  }, [xposCopy.buffer, xquatCopy.buffer, tofCopy.buffer]);
}

function scheduleLoop() {
  setInterval(tick, 16);
}

self.onmessage = (e) => {
  const msg = e.data;
  if (msg.type === 'cmd') {
    if (msg.skill !== undefined) {
      cmd.skill = msg.skill;
      cmd.manualStair = (msg.skill === 'stair');
      if (msg.skill !== 'sr') { srFsm.active = false; srFsm.phase = 'IDLE'; }
      if (msg.skill === 'jump') {
        controller && controller.resetJump();
        jumpFsm = { active: true, steps: 0, ffMs: 0, azFilt: 9.81, prevVz: data ? data.qvel[2] : 0 };
      } else {
        jumpFsm.active = false;
      }
    }
    if (msg.vx !== undefined) { cmd.vx = msg.vx; if (Math.abs(msg.vx) > 0.05) cmd.autoCruise = null; }
    if (msg.vy !== undefined) { cmd.vy = msg.vy; if (Math.abs(msg.vy) > 0.05) cmd.autoCruise = null; }
    if (msg.yaw !== undefined) cmd.yaw = msg.yaw;
    if (msg.height !== undefined) cmd.height = msg.height;
    if (msg.noise !== undefined) cmd.noise = msg.noise;
    if (msg.enabled !== undefined) cmd.enabled = msg.enabled;
    if (msg.autoSr !== undefined) cmd.autoSr = msg.autoSr;
    if (msg.autoTof !== undefined) cmd.autoTof = msg.autoTof;
    if (msg.highLowGyro !== undefined) cmd.highLowGyro = msg.highLowGyro;
    if (msg.friction !== undefined) { cmd.friction = msg.friction; applyFriction(msg.friction); }
  } else if (msg.type === 'drag') {
    drag.active = !!msg.active;
    if (msg.active) { drag.tx = msg.tx; drag.ty = msg.ty; drag.tz = msg.tz; }
  } else if (msg.type === 'reset') {
    resetRobot(msg.pose || 'origin');
  } else if (msg.type === 'shove') {
    if (data) {
      // Strong pitch/roll disturbance to trigger Adjusting.h Classical->RL recovery!
      data.qvel[4] += 11.5;
      data.qvel[0] += 1.4;
      data.qvel[2] += 1.8;
    }
  } else if (msg.type === 'pause') {
    paused = !!msg.paused;
  }
};

init();
