# SightMimic · VL53L9CX + AIO6

Project page and live 3D physics sandbox for **SightMimic**: `https://sightmimic.github.io/`

- **Perception (`DC_NPU`)**: `STM32H523RET6` + `VL53L9CX` 18×14 Binning-6 dToF (`Model A v3 FP32`, 201 KiB Flash, 25.8 KiB RAM, 5 Mbps CAN-FD `0x620–0x628`).
- **Control (`AIO6`)**: Unified 6-in-1 FiLM + hard-gated MotionEncoder policy (`aio6_policy.onnx`, 134,065 params, 527 KiB Flash, 7.7 KiB RAM, 100 Hz on `STM32H7`).
- **Live 3D Sandbox (`demo/`)**: Closed-chain nonlinear gas-spring `MuJoCo WASM` running both bit-exact pure-JS `Model A v3` (`172 KiB`) and `AIO6` (`524 KiB`) in a Web Worker, with autonomous ToF stair climb / 400 mm jump, world-locked gyro gimbal, and full embedded `Adjusting.h` recovery.

## Local Preview

```bash
python3 -m http.server 8780 --bind 127.0.0.1
```

Open `http://127.0.0.1:8780/` or `http://127.0.0.1:8780/demo/`.
