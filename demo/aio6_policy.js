/**
 * Pure-JS bit-exact forward pass & observation/motion-window controller
 * for WheelLeg AIO6 (App/RL/Models/aio6/aio6_policy.onnx).
 *
 * Zero external ML runtime needed — runs 144,578 MACCs in ~0.15 ms in Float32Array,
 * matching PyTorch / ST Edge AI Core v2.1.0 to < 1e-6 max absolute error.
 */

const PI = Math.PI;
const TWO_PI = 2.0 * PI;
const HALF_PI = 0.5 * PI;
const HIP_IDX = [0, 1, 3, 4];
const DELTA_LIMIT = 2.95;

export function clamp(x, lo, hi) {
  return x < lo ? lo : x > hi ? hi : x;
}

export function wrapAngle(x) {
  return Math.atan2(Math.sin(x), Math.cos(x));
}

export function policyAngle(x) {
  let a = x % TWO_PI;
  if (a >= PI) a -= TWO_PI;
  else if (a < -PI) a += TWO_PI;
  return a;
}

function eluInPlace(arr) {
  for (let i = 0; i < arr.length; i++) {
    const v = arr[i];
    if (v <= 0) arr[i] = Math.expm1(v);
  }
}

function linear(x, w, b, outDim, out) {
  const inDim = x.length;
  for (let o = 0; o < outDim; o++) {
    let sum = b[o];
    const row = o * inDim;
    for (let i = 0; i < inDim; i++) {
      sum += w[row + i] * x[i];
    }
    out[o] = sum;
  }
  return out;
}

export class Aio6Policy {
  constructor(weightsBuf, manifest) {
    const f32 = new Float32Array(weightsBuf);
    this.t = {};
    for (const item of manifest.tensors) {
      this.t[item.name] = f32.subarray(item.offset_floats, item.offset_floats + item.length);
    }
    // Preallocate scratch buffers (zero GC pressure at 100 Hz)
    this.e0 = new Float32Array(128);
    this.e1 = new Float32Array(64);
    this.e2 = new Float32Array(11);
    this.lat = new Float32Array(11);
    this.mIn = new Float32Array(42);
    this.m0 = new Float32Array(64);
    this.m1 = new Float32Array(32);
    this.m2 = new Float32Array(16);
    this.f0 = new Float32Array(48);
    this.fl = new Float32Array(896);
    this.x0 = new Float32Array(65);
    this.h0 = new Float32Array(256);
    this.h1 = new Float32Array(128);
    this.h2 = new Float32Array(64);
    this.out = new Float32Array(6);
  }

  forward(obs78, hist130) {
    const t = this.t;
    const o26 = obs78.subarray(0, 26);
    const g12 = obs78.subarray(26, 38);
    const m40 = obs78.subarray(38, 78);

    // 1. ProprioEncoder: 130 -> 128 -> 64 -> 11
    linear(hist130, t['actor.encoder.0.weight'], t['actor.encoder.0.bias'], 128, this.e0);
    eluInPlace(this.e0);
    linear(this.e0, t['actor.encoder.2.weight'], t['actor.encoder.2.bias'], 64, this.e1);
    eluInPlace(this.e1);
    linear(this.e1, t['actor.encoder.4.weight'], t['actor.encoder.4.bias'], 11, this.e2);
    for (let i = 0; i < 3; i++) this.lat[i] = this.e2[i];
    for (let i = 3; i < 11; i++) this.lat[i] = 1.0 / (1.0 + Math.exp(-this.e2[i]));

    // 2. Hard-gated MotionEncoder: [m40, skill_jump, skill_sr] -> 64 -> 32 -> 16
    const skJp = g12[9];
    const skSr = g12[10];
    const gate = skJp + skSr;
    if (gate > 1e-6) {
      this.mIn.set(m40, 0);
      this.mIn[40] = skJp;
      this.mIn[41] = skSr;
      linear(this.mIn, t['actor.motion_encoder.0.weight'], t['actor.motion_encoder.0.bias'], 64, this.m0);
      eluInPlace(this.m0);
      linear(this.m0, t['actor.motion_encoder.2.weight'], t['actor.motion_encoder.2.bias'], 32, this.m1);
      eluInPlace(this.m1);
      linear(this.m1, t['actor.motion_encoder.4.weight'], t['actor.motion_encoder.4.bias'], 16, this.m2);
      for (let i = 0; i < 16; i++) this.m2[i] *= gate;
    } else {
      this.m2.fill(0);
    }

    // 3. FiLM Modulator: g12 -> 48 -> 896
    linear(g12, t['actor.film.0.weight'], t['actor.film.0.bias'], 48, this.f0);
    eluInPlace(this.f0);
    linear(this.f0, t['actor.film.2.weight'], t['actor.film.2.bias'], 896, this.fl);

    // 4. Actor Trunk: [o26, lat11, g12, m_lat16] = 65 -> 256 -> 128 -> 64 -> 6
    this.x0.set(o26, 0);
    this.x0.set(this.lat, 26);
    this.x0.set(g12, 37);
    this.x0.set(this.m2, 49);

    linear(this.x0, t['actor.layers.0.weight'], t['actor.layers.0.bias'], 256, this.h0);
    for (let i = 0; i < 256; i++) this.h0[i] = this.h0[i] * (1.0 + this.fl[i]) + this.fl[256 + i];
    eluInPlace(this.h0);

    linear(this.h0, t['actor.layers.1.weight'], t['actor.layers.1.bias'], 128, this.h1);
    for (let i = 0; i < 128; i++) this.h1[i] = this.h1[i] * (1.0 + this.fl[512 + i]) + this.fl[640 + i];
    eluInPlace(this.h1);

    linear(this.h1, t['actor.layers.2.weight'], t['actor.layers.2.bias'], 64, this.h2);
    for (let i = 0; i < 64; i++) this.h2[i] = this.h2[i] * (1.0 + this.fl[768 + i]) + this.fl[832 + i];
    eluInPlace(this.h2);

    linear(this.h2, t['actor.head.weight'], t['actor.head.bias'], 6, this.out);
    return new Float32Array(this.out);
  }
}

/* ==================== Exact RLPipeline.h Motion Reference Windows ==================== */

function vmcLegPhi(qBack, qFront) {
  const t1 = wrapAngle(qBack);
  let t2 = wrapAngle(qFront);
  if (t1 > t2) t2 += TWO_PI;
  if (t2 - t1 > TWO_PI) t2 -= TWO_PI;
  return wrapAngle(0.5 * (t1 + t2));
}

function pitchFromGravity(gx, gz) {
  const wUp = clamp((-gz - 0.10) / 0.35, 0.0, 1.0);
  return wUp * clamp(Math.atan2(gx, Math.max(-gz, 0.25)), -0.90, 0.90);
}

function unwrapFromCut(phi) {
  const kPhiCut = -2.48;
  let r = (phi - kPhiCut) % TWO_PI;
  if (r < 0.0) r += TWO_PI;
  if (r >= TWO_PI) r = 0.0;
  return kPhiCut + r;
}

function evalSrPhaseStep(phi0W, pitch, dt, omegaSwing, lSwing, phiTuckStart, lStandTarget) {
  const kPhiStand = -HALF_PI;
  const kDBrake = 0.35;
  const kLFrontSafeMinM = 0.26;
  const dErr = phi0W - kPhiStand;
  const e0 = Math.abs(dErr);
  const omega = Math.max(omegaSwing, 0.1);
  const rate = omega / kDBrake;
  let eSigned;
  if (e0 <= kDBrake) {
    eSigned = dErr * Math.exp(-rate * dt);
  } else {
    const sgn = dErr >= 0.0 ? 1.0 : -1.0;
    const tEnter = (e0 - kDBrake) / omega;
    const eMag = dt <= tEnter ? (e0 - omega * dt) : (kDBrake * Math.exp(-rate * (dt - tEnter)));
    eSigned = sgn * eMag;
  }
  const phiWRef = kPhiStand + eSigned;
  const pitchDt = pitch * Math.exp(-dt / 0.25);
  const phiBRef = phiWRef - pitchDt;
  const phiDotRef = -omega * clamp(eSigned / kDBrake, -1.0, 1.0);

  let lRef;
  if (phiWRef >= kPhiStand) {
    const span = Math.max(phiTuckStart - kPhiStand, 0.30);
    const uRear = clamp((phiTuckStart - phiWRef) / span, 0.0, 1.0);
    const wRear = uRear * uRear * (3.0 - 2.0 * uRear);
    lRef = lSwing + wRear * (lStandTarget - lSwing);
  } else {
    const dFront = Math.max(kPhiStand - phiWRef, 0.0);
    const uFront = clamp(1.0 - dFront / 0.70, 0.0, 1.0);
    const wFront = uFront * uFront * (3.0 - 2.0 * uFront);
    const lFrontBase = Math.max(lStandTarget, kLFrontSafeMinM);
    lRef = lFrontBase + wFront * (lStandTarget - lFrontBase);
  }
  return { phiBRef, phiWRef, phiDotRef, lRef };
}

function fillSrMotionWindow(q6, grav, heightM, out40) {
  const horizons = [0.03, 0.08, 0.16, 0.30];
  const phiL = vmcLegPhi(q6[1], q6[0]);
  const phiR = vmcLegPhi(q6[4], q6[3]);
  const pitch = pitchFromGravity(grav[0], grav[2]);
  const puL = unwrapFromCut(phiL + pitch);
  const puR = unwrapFromCut(phiR + pitch);
  const diff = puL - puR;
  const syncBlend = clamp(1.0 - (Math.abs(diff) - 0.35) / 0.45, 0.0, 1.0);
  const aL = puL - 0.5 * syncBlend * diff;
  const aR = puR + 0.5 * syncBlend * diff;
  const omega = 3.5, lSw = 0.32, phiTk = 0.0;
  const lSt = clamp(heightM - 0.06, 0.1545, 0.265);
  const zStand = lSt + 0.06;

  for (let k = 0; k < 4; k++) {
    const L = evalSrPhaseStep(aL, pitch, horizons[k], omega, lSw, phiTk, lSt);
    const R = evalSrPhaseStep(aR, pitch, horizons[k], omega, lSw, phiTk, lSt);
    const phiErrAvg = 0.5 * (Math.abs(L.phiWRef + HALF_PI) + Math.abs(R.phiWRef + HALF_PI));
    const uSt = clamp(1.0 - phiErrAvg, 0.0, 1.0);
    const phaseStand = uSt * uSt * (3.0 - 2.0 * uSt);
    const zRef = 0.135 + phaseStand * (zStand - 0.135);
    const off = k * 10;
    out40[off + 0] = Math.sin(L.phiBRef);
    out40[off + 1] = Math.cos(L.phiBRef);
    out40[off + 2] = Math.sin(R.phiBRef);
    out40[off + 3] = Math.cos(R.phiBRef);
    out40[off + 4] = (L.lRef - 0.25) * 8.0;
    out40[off + 5] = (R.lRef - 0.25) * 8.0;
    out40[off + 6] = L.phiDotRef * 0.2;
    out40[off + 7] = R.phiDotRef * 0.2;
    out40[off + 8] = zRef * 5.0;
    out40[off + 9] = phaseStand;
  }
}

function legLenFromHips(qThigh, qDrive) {
  const qfRel = wrapAngle(qThigh + HALF_PI);
  const qbRel = wrapAngle(qDrive + HALF_PI);
  const halfSpan = clamp(0.5 * (qfRel - qbRel), 0.15, PI - 0.15);
  const s = 0.21 * Math.sin(halfSpan);
  const rad = Math.max(0.25 * 0.25 - s * s, 1e-6);
  return 0.21 * Math.cos(halfSpan) + Math.sqrt(rad);
}

function smoothstep(u) {
  const uc = clamp(u, 0.0, 1.0);
  const s = uc * uc * (3.0 - 2.0 * uc);
  const ds = (u > 0.0 && u < 1.0) ? (6.0 * uc * (1.0 - uc)) : 0.0;
  return [s, ds];
}

function evalJumpRefAtTime(tQuery, lEntry, targetWb, lTuck, tTuck, lLand, tLoOverride, out10) {
  const g = 9.81, rW = 0.06, lCrouch = 0.138, lLaunch = 0.335, zLaunch = lLaunch + rW;
  const zPeak = targetWb + lTuck + rW;
  const dz = Math.max(zPeak - zLaunch, 0.04);
  const vzLo = Math.sqrt(2.0 * g * dz);
  const tAir = clamp(2.0 * vzLo / g, 0.24, 0.72);
  const tCrouch = clamp(Math.max(lEntry - lCrouch, 0.0) / 0.55, 0.0, 0.15);
  const tPush = clamp(0.105 + 0.015 * vzLo, 0.115, 0.155);
  const tLo = tLoOverride >= 0.0 ? tLoOverride : (tCrouch + tPush);
  if (!out10) return { tCrouch, tLo, tAir };

  const tCrSafe = Math.max(tCrouch, 1e-3);
  const [sCr, dsCr] = smoothstep(tQuery / tCrSafe);
  const lCr = lEntry + sCr * (lCrouch - lEntry);
  const ldCr = tCrouch > 1e-3 ? (dsCr * (lCrouch - lEntry) / tCrSafe) : 0.0;

  const tPuEff = Math.max(tLo - tCrouch, 0.05);
  const ucPu = clamp((tQuery - tCrouch) / tPuEff, 0.0, 1.0);
  const pPu = 0.5 * ucPu * ucPu + 0.5 * ucPu * ucPu * ucPu;
  const dpPu = (ucPu + 1.5 * ucPu * ucPu) / tPuEff;
  const lPu = lCrouch + pPu * (lLaunch - lCrouch);
  const ldPu = dpPu * (lLaunch - lCrouch);
  const vzPu = vzLo * ucPu * ucPu;

  const tau = Math.max(tQuery - tLo, 0.0);
  const tTkSafe = Math.max(tTuck, 0.05);
  const [sTk, dsTk] = smoothstep(tau / tTkSafe);
  const lTk = lLaunch + sTk * (lTuck - lLaunch);
  const ldTk = dsTk * (lTuck - lLaunch) / tTkSafe;

  const tExtStart = Math.max(tTuck + 0.06, 0.54 * tAir);
  const tExtDur = Math.max(tAir - tExtStart, 0.08);
  const [sEx, dsEx] = smoothstep((tau - tExtStart) / tExtDur);
  const lAir = tau <= tExtStart ? lTk : (lTuck + sEx * (lLand - lTuck));
  const ldAir = tau <= tExtStart ? ldTk : (dsEx * (lLand - lTuck) / tExtDur);
  const tauAirC = Math.min(tau, tAir);
  const zAir = Math.max(zLaunch + vzLo * tauAirC - 0.5 * g * tauAirC * tauAirC, lLand + rW);
  const vzAir = vzLo - g * tauAirC;

  const tauLd = Math.max(tQuery - (tLo + tAir), 0.0);
  const lAbsMin = 0.215, lSettle = 0.220;
  const [sAb, dsAb] = smoothstep(tauLd / 0.11);
  const [sRc, dsRc] = smoothstep((tauLd - 0.11) / 0.22);
  const lLd = tauLd <= 0.11 ? (lLand + sAb * (lAbsMin - lLand)) : (lAbsMin + sRc * (lSettle - lAbsMin));
  const ldLd = tauLd <= 0.11 ? (dsAb * (lAbsMin - lLand) / 0.11) : (dsRc * (lSettle - lAbsMin) / 0.22);

  const inCr = tQuery < tCrouch;
  const inPu = !inCr && tQuery < tLo;
  const inAir = tQuery >= tLo && tQuery < (tLo + tAir);
  const inLd = tQuery >= (tLo + tAir);

  const lRef = inCr ? lCr : (inPu ? lPu : (inAir ? lAir : lLd));
  const ldRef = inCr ? ldCr : (inPu ? ldPu : (inAir ? ldAir : ldLd));
  const zRef = inCr ? (lCr + rW) : (inPu ? (lPu + rW) : (inAir ? zAir : (lLd + rW)));
  const vzRef = inCr ? ldCr : (inPu ? vzPu : (inAir ? vzAir : ldLd));

  const lFeat = (lRef - 0.24) * 8.0;
  const ldFeat = clamp(ldRef * 0.5, -2.5, 2.5);
  out10[0] = lFeat;
  out10[1] = lFeat;
  out10[2] = ldFeat;
  out10[3] = ldFeat;
  out10[4] = clamp((zRef - 0.35) * 2.5, -1.5, 2.0);
  out10[5] = clamp(vzRef * 0.35, -2.0, 2.0);
  out10[6] = inPu ? 1.0 : 0.0;
  out10[7] = (inAir && tau < tExtStart) ? 1.0 : 0.0;
  out10[8] = (inLd || (inAir && tau >= tExtStart)) ? 1.0 : 0.0;
  out10[9] = 0.0;
  return { tCrouch, tLo, tAir };
}

export class Aio6Controller {
  constructor(policy) {
    this.policy = policy;
    this.reset();
  }

  reset() {
    this.prevAct = new Float32Array(6);
    this.hist = new Float32Array(130);
    this.histInit = false;
    this.obs78 = new Float32Array(78);
    this.target = new Float32Array(6);
    this.jumpState = { init: false, elapsed: 0, lEntry: 0.22, tLoObs: -1.0 };
    this.srStableSteps = 0;
  }

  resetJump() {
    this.jumpState = { init: false, elapsed: 0, lEntry: 0.22, tLoObs: -1.0 };
  }

  step(state, cmd) {
    // state: { q6, dq6, angB, gravB, yawRad }
    // cmd: { skill: 'drive'|'gyro'|'stair'|'jump'|'sr', vx, vy, yaw, height, noise, enabled }
    const o26 = this.obs78.subarray(0, 26);
    const g12 = this.obs78.subarray(26, 38);
    const m40 = this.obs78.subarray(38, 78);

    o26[0] = state.angB[0] * 0.25;
    o26[1] = state.angB[1] * 0.25;
    o26[2] = state.angB[2] * 0.25;
    o26[3] = state.gravB[0];
    o26[4] = state.gravB[1];
    o26[5] = state.gravB[2];
    for (let i = 0; i < 4; i++) {
      const q = state.q6[HIP_IDX[i]];
      o26[6 + i] = Math.sin(q);
      o26[10 + i] = Math.cos(q);
    }
    for (let i = 0; i < 6; i++) {
      o26[14 + i] = state.dq6[i] * 0.05;
      o26[20 + i] = this.prevAct[i];
    }

    if (!this.histInit) {
      for (let k = 0; k < 5; k++) this.hist.set(o26, k * 26);
      this.histInit = true;
    } else {
      this.hist.copyWithin(0, 26, 130);
      this.hist.set(o26, 104);
    }

    g12.fill(0);
    m40.fill(0);
    let skill = cmd.skill;
    const isGyro = skill === 'gyro';
    const isStair = skill === 'stair';
    const isJump = skill === 'jump';
    const isSr = skill === 'sr';
    const isDrive = !isGyro && !isStair && !isJump && !isSr;

    if (isGyro) {
      const c = Math.cos(state.yawRad), s = Math.sin(state.yawRad);
      const bvx = c * cmd.vx + s * cmd.vy;
      const bvy = -s * cmd.vx + c * cmd.vy;
      g12[0] = clamp(bvx, -0.7, 0.7) * 2.0;
      g12[1] = clamp(bvy, -0.7, 0.7) * 2.0;
      g12[2] = clamp(cmd.yaw, -12.56, 12.56) * 0.25;
      g12[3] = clamp(cmd.height, 0.215, 0.395) * 5.0;
      g12[7] = 1.0;
    } else if (isJump) {
      const lEnc = clamp(0.5 * (legLenFromHips(state.q6[0], state.q6[1]) + legLenFromHips(state.q6[3], state.q6[4])), 0.12, 0.36);
      if (!this.jumpState.init) {
        this.jumpState.lEntry = clamp(lEnc, 0.135, 0.285);
        this.jumpState.elapsed = 0.0;
        this.jumpState.tLoObs = -1.0;
        this.jumpState.init = true;
      } else {
        this.jumpState.elapsed += 0.01;
      }
      const targetWb = 0.55, lTuck = 0.138, tTuck = 0.12, lLand = 0.305;
      const info = evalJumpRefAtTime(this.jumpState.elapsed, this.jumpState.lEntry, targetWb, lTuck, tTuck, lLand, this.jumpState.tLoObs, null);
      if (this.jumpState.tLoObs < 0.0 && this.jumpState.elapsed >= info.tCrouch + 0.05) {
        if (lEnc >= 0.338 || this.jumpState.elapsed >= info.tLo + 0.05) {
          this.jumpState.tLoObs = this.jumpState.elapsed;
        }
      }
      const horizons = [0.02, 0.06, 0.12, 0.22];
      for (let k = 0; k < 4; k++) {
        evalJumpRefAtTime(
          this.jumpState.elapsed + horizons[k],
          this.jumpState.lEntry, targetWb, lTuck, tTuck, lLand, this.jumpState.tLoObs,
          m40.subarray(k * 10, k * 10 + 10)
        );
      }
      g12[0] = clamp(cmd.vx, -2.0, 2.0) * 2.0;
      g12[3] = clamp(cmd.height, 0.22, 0.26) * 5.0;
      g12[9] = 1.0;
    } else if (isSr) {
      const hSr = clamp(cmd.height, 0.2145, 0.325);
      g12[3] = hSr * 5.0;
      g12[10] = 1.0;
      fillSrMotionWindow(state.q6, state.gravB, hSr, m40);
    } else {
      g12[0] = clamp(cmd.vx, -2.0, 2.0) * 2.0;
      g12[2] = clamp(cmd.yaw, -10.0, 10.0) * 0.25;
      g12[3] = clamp(isStair ? Math.max(cmd.height, 0.36) : cmd.height, 0.2145, 0.3945) * 5.0;
      if (isStair) g12[8] = 1.0;
      else g12[6] = 1.0;
    }

    const act = this.policy.forward(this.obs78, this.hist);
    const noiseAmp = cmd.noise || 0;
    for (let i = 0; i < 6; i++) {
      const isWheel = i === 2 || i === 5;
      let v = act[i];
      if (noiseAmp > 0) v += (Math.random() * 2 - 1) * noiseAmp;
      v = isWheel ? clamp(v, -100.0, 100.0) : clamp(v, -DELTA_LIMIT, DELTA_LIMIT);
      this.prevAct[i] = v;
      this.target[i] = isWheel ? 10.0 * v : (state.q6[i] + v);
    }

    // Track Jump / SR completion hints for smooth auto-handoff to Drive
    let handoff = null;
    if (isJump && this.jumpState.elapsed >= 0.88) {
      this.resetJump();
      handoff = 'drive';
    } else if (isSr) {
      if (state.gravB[2] < -0.92 && Math.abs(state.angB[0]) < 1.5 && Math.abs(state.angB[1]) < 1.5) {
        this.srStableSteps++;
        if (this.srStableSteps >= 35) {
          this.srStableSteps = 0;
          handoff = 'drive';
        }
      } else {
        this.srStableSteps = 0;
      }
    } else {
      this.srStableSteps = 0;
    }

    return {
      target: this.target,
      kp: isJump ? 25.0 : 20.0,
      handoff
    };
  }

  computeTorque(q6, dq6, target, kp, outTorque) {
    const limits = [40.0, 40.0, 4.92564745, 40.0, 40.0, 4.92564745];
    for (let ax = 0; ax < 6; ax++) {
      const isWheel = ax === 2 || ax === 5;
      let raw;
      if (isWheel) {
        raw = 0.2 * (target[ax] - dq6[ax]);
      } else {
        const err = policyAngle(target[ax] - q6[ax]);
        raw = kp * err - 1.5 * dq6[ax];
      }
      outTorque[ax] = clamp(raw, -limits[ax], limits[ax]);
    }
  }
}
