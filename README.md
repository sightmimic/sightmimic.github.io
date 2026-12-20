# WheelLeg · VL53L9CX + AIO6 SuperMimic Project Page

Apple-minimalist bilingual (中文 / English) project showcase for **DreamChaser WheelLeg**:
- **Perception (`DC_NPU`)**: `STM32H523RET6` + `VL53L9CX` 18×14 Binning-6 dToF (`Model A v3 FP32`, 201 KiB Flash, 25.8 KiB RAM, 5 Mbps CAN-FD `0x620–0x628`).
- **Control (`AIO6 SuperMimic`)**: Unified 6-in-1 FiLM + hard-gated MotionEncoder policy (`aio6_policy.onnx`, 134,065 params, 527 KiB Flash, 7.7 KiB RAM, 100 Hz on `STM32H7`).
- **Live 3D Browser Demo (`demo/`)**: Closed-chain nonlinear gas-spring `MuJoCo WASM` physics + bit-exact pure-JS `aio6_policy.js` (0.23 ms/step, `< 3.4e-6` error) + real-time 18×14 virtual ToF HUD.

## Local Preview

```bash
cd /Users/underline/Documents/WheelLeg/wheelleg-site
python3 -m http.server 8765
```

Open `http://127.0.0.1:8765/` (or `http://127.0.0.1:8765/demo/` for fullscreen 3D sandbox).

## Deploy to GitHub Pages

Pure static HTML/CSS/JS with zero build step:

```bash
cd /Users/underline/Documents/WheelLeg/wheelleg-site
git init
git add .
git commit -m "Initial WheelLeg AIO6 + VL53L9CX showcase site"
# Push to <your-org>.github.io or any repo and enable Settings -> Pages -> Deploy from branch
```

## Replacing Media with Real-Car Footage

- Hero loop: replace `media/videos/hero_studio.mp4` and `media/posters/hero_studio.jpg`
- Comparison videos: replace files under `media/videos/` (`stair_compare.mp4`, `stepdown_compare.mp4`, `slope_compare.mp4`, `autojump_400mm.mp4`, `flat_sr.mp4`, `full_course.mp4`)
- Real `DC_NPU` ToF captures: replace or append scenarios in `assets/data/tof_scenarios.json`
