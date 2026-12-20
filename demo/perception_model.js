/**
 * Pure-JS bit-exact forward pass for STM32H523 DC_NPU Model A v3
 * (DC_NPU/App/Perception/Model/vl53l9cx_height_mod_18x14.onnx).
 *
 * Inputs:
 *   - depthSeq: Float32Array(8 * 18 * 14)  (4-frame history of [depth_norm, valid_mask])
 *   - proprioSeq: Float32Array(64)         (4-frame history of 16-dim chassis proprioception)
 *   - cmdAndGz: Float32Array(4)            ([h_op, vx_cmd, vy_cmd, grav_z])
 * Outputs:
 *   - { hTarget, probs: [KEEP, STAIR, LOWMID, TUNNEL], modeIdx, modeName }
 */

const MODE_NAMES = ['KEEP', 'STAIR', 'LOWMID', 'TUNNEL'];

function clamp(x, lo, hi) {
  return x < lo ? lo : x > hi ? hi : x;
}

function conv2d3x3s2p1Relu(inp, inC, inH, inW, weight, bias, outC, out) {
  const outH = Math.floor((inH + 1) / 2);
  const outW = Math.floor((inW + 1) / 2);
  const inHW = inH * inW;
  const outHW = outH * outW;
  for (let oc = 0; oc < outC; oc++) {
    const b = bias[oc];
    const wOcOff = oc * inC * 9;
    const oOcOff = oc * outHW;
    for (let oh = 0; oh < outH; oh++) {
      const ih0 = oh * 2 - 1;
      for (let ow = 0; ow < outW; ow++) {
        const iw0 = ow * 2 - 1;
        let sum = b;
        for (let ic = 0; ic < inC; ic++) {
          const iBase = ic * inHW;
          const wBase = wOcOff + ic * 9;
          for (let kh = 0; kh < 3; kh++) {
            const ih = ih0 + kh;
            if (ih < 0 || ih >= inH) continue;
            const iRow = iBase + ih * inW;
            const wRow = wBase + kh * 3;
            for (let kw = 0; kw < 3; kw++) {
              const iw = iw0 + kw;
              if (iw < 0 || iw >= inW) continue;
              sum += inp[iRow + iw] * weight[wRow + kw];
            }
          }
        }
        out[oOcOff + oh * outW + ow] = sum > 0 ? sum : 0;
      }
    }
  }
}

function linear(x, w, b, outDim, out, useElu = false) {
  const inDim = x.length;
  for (let o = 0; o < outDim; o++) {
    let sum = b[o];
    const row = o * inDim;
    for (let i = 0; i < inDim; i++) sum += w[row + i] * x[i];
    out[o] = useElu && sum <= 0 ? Math.expm1(sum) : sum;
  }
}

export class ModelAv3Perception {
  constructor(weightsBuf, manifest) {
    const f32 = new Float32Array(weightsBuf);
    this.t = {};
    for (const item of manifest.tensors) {
      this.t[item.name] = f32.subarray(item.offset_floats, item.offset_floats + item.length);
    }
    this.c0 = new Float32Array(16 * 9 * 7);
    this.c1 = new Float32Array(24 * 5 * 4);
    this.cat = new Float32Array(480 + 64);
    this.m0 = new Float32Array(64);
    this.z = new Float32Array(24);
    this.h0 = new Float32Array(48);
    this.h1 = new Float32Array(32);
    this.logits = new Float32Array(4);
    this.probs = new Float32Array(4);

    // 4-frame ring history matching DC_NPU/App/Perception/Perception.h
    this.depthSeq = new Float32Array(8 * 252);
    this.proprioSeq = new Float32Array(4 * 16);
    this.ready = false;
  }

  reset() {
    this.depthSeq.fill(0);
    this.proprioSeq.fill(0);
    this.ready = false;
  }

  pushFrame(depthMm252, proprio16) {
    if (this.ready) {
      this.depthSeq.copyWithin(0, 2 * 252, 8 * 252);
      this.proprioSeq.copyWithin(0, 16, 64);
    }
    const dOff = 6 * 252;
    const vOff = 7 * 252;
    for (let i = 0; i < 252; i++) {
      const mm = depthMm252[i];
      const ok = mm >= 50 && mm <= 3950;
      this.depthSeq[dOff + i] = ok ? mm / 4000.0 : 1.0;
      this.depthSeq[vOff + i] = ok ? 1.0 : 0.0;
    }
    this.proprioSeq.set(proprio16, 48);
    if (!this.ready) {
      for (let k = 0; k < 3; k++) {
        this.depthSeq.copyWithin(k * 2 * 252, 6 * 252, 8 * 252);
        this.proprioSeq.copyWithin(k * 16, 48, 64);
      }
      this.ready = true;
    }
  }

  forward(depthSeq, proprioSeq, cmdAndGz) {
    const t = this.t;
    conv2d3x3s2p1Relu(depthSeq, 8, 18, 14, t['perc_encoder.conv.0.weight'], t['perc_encoder.conv.0.bias'], 16, this.c0);
    conv2d3x3s2p1Relu(this.c0, 16, 9, 7, t['perc_encoder.conv.2.weight'], t['perc_encoder.conv.2.bias'], 24, this.c1);
    this.cat.set(this.c1, 0);
    this.cat.set(proprioSeq, 480);
    linear(this.cat, t['perc_encoder.mlp.0.weight'], t['perc_encoder.mlp.0.bias'], 64, this.m0, true);
    linear(this.m0, t['perc_encoder.mlp.2.weight'], t['perc_encoder.mlp.2.bias'], 24, this.z, false);

    linear(this.z, t['height_modulator.net.0.weight'], t['height_modulator.net.0.bias'], 48, this.h0, true);
    linear(this.h0, t['height_modulator.net.2.weight'], t['height_modulator.net.2.bias'], 32, this.h1, true);
    linear(this.h1, t['height_modulator.net.4.weight'], t['height_modulator.net.4.bias'], 4, this.logits, false);

    let maxL = this.logits[0];
    for (let i = 1; i < 4; i++) if (this.logits[i] > maxL) maxL = this.logits[i];
    let sumE = 0;
    for (let i = 0; i < 4; i++) {
      this.probs[i] = Math.exp(this.logits[i] - maxL);
      sumE += this.probs[i];
    }
    let best = 0;
    for (let i = 0; i < 4; i++) {
      this.probs[i] /= sumE;
      if (this.probs[i] > this.probs[best]) best = i;
    }

    const hOp = cmdAndGz[0];
    const gz = cmdAndGz[3];
    const hRaw =
      (this.probs[0] + this.probs[3]) * hOp +
      this.probs[1] * Math.max(hOp, 0.3945) +
      this.probs[2] * Math.min(hOp, 0.26);
    const wUp = clamp((-gz - 0.70) / 0.15, 0.0, 1.0);
    const hTarget = hOp + wUp * (hRaw - hOp);

    return {
      hTarget,
      probs: [this.probs[0], this.probs[1], this.probs[2], this.probs[3]],
      modeIdx: best,
      modeName: MODE_NAMES[best]
    };
  }

  step(depthMm252, proprio16, cmdAndGz) {
    this.pushFrame(depthMm252, proprio16);
    return this.forward(this.depthSeq, this.proprioSeq, cmdAndGz);
  }
}
