/* SightMimic · minimalist interactive controller */
(() => {
  'use strict';

  const COPY = {
    zh: {
      'nav.demo': '在线试玩', 'nav.skills': '六项技能', 'nav.perc': '雷达感知', 'nav.arch': '架构', 'nav.data': '数据', 'nav.try': '试玩',
      'hero.eyebrow': 'SightMimic · VL53L9CX + AIO6',
      'hero.title': '一套策略，两颗芯片。<br>看清每一步地形。',
      'hero.sub': '527 KiB 统一网络在 STM32H7 上以 100 Hz 统管六项轮腿技能，由 STM32H523 经 18×14 dToF 雷达与 5 Mbps CAN-FD 实时前瞻。',
      'hero.cta': '启动 3D 试玩', 'hero.secondary': '查看 18×14 感知',
      'hero.f1': '单一 527 KiB 网络覆盖平地、坡道、陀螺、台阶、跳跃与自起',
      'hero.f2': '低腿进入两级台阶时由盲走到 18×14 感知闭环的通过率跃升',
      'hero.f3': '400 mm 障碍 GRU 自主起跳成功率，22 组负样本零误触',
      'hero.f4': 'AIO6 在 STM32H7 上的全部推理激活 RAM 占用',
      'demo.kicker': '浏览器内实时物理', 'demo.title': '直接拖拽，现场测试。',
      'demo.lead': 'Web Worker 内同时运行闭链气弹簧 MuJoCo 物理、STM32H523 Model A v3（172 KiB）与 STM32H7 AIO6（524 KiB）双网络。开启 ToF 闭环可直接自动上台阶、跃上 400 mm 高台；推倒后自动翻身站起；小陀螺支持世界角锁头与全向平动。',
      'demo.meta': '100 Hz 控车 · 12.5 Hz ToF 闭环感知 · 倒地自起 · 云台世界角锁头',
      'demo.newTab': '新标签页打开', 'demo.launch': '启动 3D 试玩',
      'skills.kicker': 'AIO6 统一策略', 'skills.title': '六项技能，同一套权重。',
      'skills.lead': '无接缝 sin/cos 本体编码配三层 FiLM 技能调制与硬门控 MotionEncoder，五帧纯本体历史在技能热切换瞬间保持物理连续。',
      'skills.t1': '两级上台阶', 'skills.t2': '400 mm 飞跃', 'skills.t5': '高低陀螺平动', 'skills.t3': '倒地自起',
      'skills.rawToggle': '展开原始盲走 vs 感知工程对比录制',
      'skills.raw1': '低腿上台阶：盲走 0/64 vs VL53L9CX 62/64',
      'skills.raw2': '高腿下高地：自动压低至 26 cm 抑制前栽',
      'skills.raw3': '400 mm 障碍 GRU 自动起跳：29/30 零误触',
      'perc.kicker': 'VL53L9CX · 18×14 Binning 6', 'perc.title': '252 个像素，读懂前方地形。',
      'perc.lead': '全阵 216×168 SPAD 无裁切合箱，竖装前倾 20°。拖动时间轴或悬停像素，查看 STM32H523 的深度图、腿高指令与分类置信度。',
      'perc.s1': '上台阶', 'perc.s2': '下高地', 'perc.s3': '400 mm 跳', 'perc.s4': '低矮隧道',
      'perc.p1': '深度', 'perc.p2': '回波', 'perc.hover': '悬停查看单区距离',
      'perc.side': '3D 侧视射线与腿高响应', 'perc.kh': '目标腿高', 'perc.ku': '推理耗时',
      'arch.kicker': '系统架构', 'arch.title': '训练与部署，各自纯粹。',
      'arch.lead': '训练端以可微世界模型与多域蒸馏压缩出 527 KiB 单策略；板端将 80 ms 感知与 10 ms 控车彻底解耦到两颗 Cortex-M。',
      'arch.t1': '训练闭环', 'arch.t2': '双 MCU 实车链路',
      'num.kicker': '仿真闸门与板端规格', 'num.title': '每一项提升，清晰可查。',
      'num.t1': '地形闭环', 'num.t2': 'Model A v2 → v3', 'num.t3': 'AIO6 六技能',
      'sp.h5sub': '独立雷达感知板（ST Edge AI Core v2.1.0 实测生成）',
      'sp.h7sub': '底盘六合一控制主控（单权重覆盖四槽位）',
      'sp.core': '处理器', 'sp.sensor': '光学前端', 'sp.model': '推理网络', 'sp.io': '张量接口',
      'sp.params': '参数与算力', 'sp.flash': '总 Flash', 'sp.ram': '总 RAM', 'sp.err': '主机最大误差', 'sp.bus': '板间总线',
      'faq.title': '常见问题。', 'faq.expand': '全部展开', 'faq.collapse': '全部收起',
      'cite.title': 'SightMimic · 18×14 dToF 感知与 AIO6 轮腿控制',
      'cite.copy': '复制', 'cite.copied': '已复制',
      'cite.scope': 'SightMimic · VL53L9CX + AIO6'
    },
    en: {
      'nav.demo': 'Demo', 'nav.skills': 'Skills', 'nav.perc': 'Perception', 'nav.arch': 'Architecture', 'nav.data': 'Benchmarks', 'nav.try': 'Try it',
      'hero.eyebrow': 'SightMimic · VL53L9CX + AIO6',
      'hero.title': 'One policy. Two MCUs.<br>Terrain in sight.',
      'hero.sub': 'A single 527 KiB network runs six wheel-leg skills at 100 Hz on STM32H7, guided by 18×14 dToF perception on STM32H523 over 5 Mbps CAN-FD.',
      'hero.cta': 'Start 3D Demo', 'hero.secondary': 'Explore 18×14 perception',
      'hero.f1': 'Flat, slope, gyro, stairs, jump, and 360° self-righting in 527 KiB',
      'hero.f2': 'Low-leg 2-step stair ascent pass rate from blind baseline to VL53L9CX',
      'hero.f3': '400 mm obstacle GRU auto-jump clean pass rate with 0 / 22 false triggers',
      'hero.f4': 'Total activation RAM for AIO6 inference on STM32H7',
      'demo.kicker': 'Live Browser Physics', 'demo.title': 'Drag it. Watch it recover.',
      'demo.lead': 'Closed-chain gas-spring MuJoCo physics running both exact STM32H523 Model A v3 (172 KiB) and STM32H7 AIO6 (524 KiB) networks live in a Web Worker. Drive autonomously over stairs and 400 mm ledges, recover from falls, or run translating gyro with a world-locked gimbal.',
      'demo.meta': '100 Hz AIO6 · 12.5 Hz Model A v3 ToF · Self-Righting · World-Locked Gimbal',
      'demo.newTab': 'Open in new tab', 'demo.launch': 'Start 3D Demo',
      'skills.kicker': 'Unified AIO6 Policy', 'skills.title': 'Six skills. One set of weights.',
      'skills.lead': 'Seam-free sin/cos proprioception, 3-layer FiLM conditioning, and a hard-gated MotionEncoder keep live skill transitions continuous.',
      'skills.t1': '2-Step Stair', 'skills.t2': '400 mm Step-Up', 'skills.t5': 'Translating Gyro', 'skills.t3': 'Self-Righting',
      'skills.rawToggle': 'Show raw blind-vs-perceived comparison captures',
      'skills.raw1': 'Low-leg stair: Blind 0/64 vs. VL53L9CX 62/64',
      'skills.raw2': 'Tall-leg highland drop: auto-crouches to 26 cm',
      'skills.raw3': '400 mm GRU auto-jump: 29/30 with 0 false triggers',
      'perc.kicker': 'VL53L9CX · 18×14 Binning 6', 'perc.title': '252 pixels read the terrain ahead.',
      'perc.lead': 'Full 216×168 SPAD array with zero crop, mounted portrait at 20° pitch down. Scrub the timeline or hover any pixel to inspect STM32H523 outputs.',
      'perc.s1': 'Stair', 'perc.s2': 'Highland', 'perc.s3': '400 mm Jump', 'perc.s4': 'Tunnel',
      'perc.p1': 'Depth', 'perc.p2': 'Signal', 'perc.hover': 'Hover pixel for radial depth',
      'perc.side': '3D side-view rays & leg response', 'perc.kh': 'Target Height', 'perc.ku': 'Inference',
      'arch.kicker': 'Architecture', 'arch.title': 'Two loops. Clean separation.',
      'arch.lead': 'Training distills a differentiable world model and multi-domain experts into 527 KiB; deployment isolates 80 ms perception from the 10 ms control loop.',
      'arch.t1': 'Training Loop', 'arch.t2': 'Dual-MCU Runtime',
      'num.kicker': 'Simulation Gates & Footprint', 'num.title': 'Every gain, measured.',
      'num.t1': 'Closed-Loop', 'num.t2': 'Model A v2 → v3', 'num.t3': 'AIO6 Suite',
      'sp.h5sub': 'Dedicated radar board (ST Edge AI Core v2.1.0)',
      'sp.h7sub': 'Unified chassis controller (single weight across 4 slots)',
      'sp.core': 'MCU Core', 'sp.sensor': 'Optics', 'sp.model': 'Network', 'sp.io': 'Tensors',
      'sp.params': 'Params & MACCs', 'sp.flash': 'Total Flash', 'sp.ram': 'Total RAM', 'sp.err': 'Max Abs Error', 'sp.bus': 'Inter-Board',
      'faq.title': 'Questions.', 'faq.expand': 'Expand all', 'faq.collapse': 'Collapse all',
      'cite.title': 'SightMimic · 18×14 dToF Perception & Unified AIO6 Control',
      'cite.copy': 'Copy', 'cite.copied': 'Copied',
      'cite.scope': 'SightMimic · VL53L9CX + AIO6'
    }
  };

  const REEL = {
    studio_stair: {
      metric: '20 cm × 2 · max pitch 9.5°',
      zh: '两级 20 cm 完整 RMUC 台阶柔触攀爬（总高 40 cm）：提前平滑伸腿至 0.365 m，全程最大俯仰仅 9.5°、横滚 1.1°，零刮底登顶。',
      en: 'Soft-touch climb up full 20 cm × 2 RMUC stairs (40 cm total) at 0.365 m height with 9.5° max pitch and zero chassis scrape.'
    },
    studio_jump: {
      metric: '400 mm Ledge · 49.9 cm Clearance',
      zh: '直跃 400 mm 垂直高台：前冲反蹲以 AIO6 Jump (kp = 25) 爆发推伸，49.9 cm 轮底腾空跃上平台，触地瞬间按 Jumping.h 判据热切回平地稳停。',
      en: 'Clean leap onto a sheer 400 mm vertical platform: 49.9 cm wheel-bottom clearance, 12.8° mid-air pitch, and instant Jumping.h touchdown hot-switch.'
    },
    studio_gyro: {
      metric: '90 rpm · Gimbal Err < 0.6°',
      zh: 'Plan D 高低波浪小陀螺平动：底盘 90 rpm 旋转并周期起伏腿长，云台实时前馈锁定世界角（误差 < 0.6°），同时全向平滑移位。',
      en: 'Plan D translating high-low gyro: 90 rpm chassis spin with wave leg-height and world-locked gimbal (< 0.6° error) while gliding omnidirectionally.'
    },
    studio_sr: {
      metric: 'Flat 614: 100% · 0.53 s',
      zh: '实车 Adjusting.h 完整自起流程：机身倒扣时先以 VMC 旋腿翻正并阻尼沉降 300 ms，随后交由 AIO6 自起策略起身并无扰接管平地驾驶。',
      en: 'Full embedded recovery flow: flips an inverted chassis upright with VMC leg torque and a 300 ms settle window, then stands cleanly via AIO6 self-righting.'
    }
  };

  const ARCH_INFO = {
    collect: {
      badge: 'MuJoCo Warp · 7 Domains',
      zh: ['01 · 多域闭链采样', '基于 robot.xml 闭链四连杆与 340 N 非线性气弹簧模型，并发采集平地、陡坡、陀螺、台阶、高地、跳跃与自起数据；孤立求解异常仅重置单环境。'],
      en: ['01 · Multi-Domain Collection', 'Parallel rollouts across 7 domains on the closed-chain nonlinear gas-spring model; isolated solver faults reset only the affected environment.']
    },
    worldmodel: {
      badge: 'BPTT + Jacobian Smooth',
      zh: ['02 · 可微世界模型与多域蒸馏', '拟合四域可微动力学模型并反传解析梯度，结合多专家 DAgger 与陀螺传感器噪声雅可比平滑损失（wh_J ≤ 1.8）。'],
      en: ['02 · World Model & Distillation', 'Fits a 4-domain differentiable world model alongside multi-teacher DAgger and gyro sensor-noise Jacobian smoothness (wh_J ≤ 1.8).']
    },
    aio6net: {
      badge: '78 + 130 → 6',
      zh: ['03 · AIO6 FiLM + 硬门控网络', '仅用 8 类 Cube.AI 原生算子：5×26 无指令历史编码为 11 维状态潜变量，MotionEncoder 仅在 Jump / SR 时开启，FiLM 调制全部三层主干。'],
      en: ['03 · AIO6 FiLM + Hard-Gated Network', 'Strictly 8 Cube.AI native ops: 5×26 command-free history encodes to 11 latents, MotionEncoder activates only on Jump/SR, and FiLM modulates all 3 trunk layers.']
    },
    stage2: {
      badge: 'OptA v7 · Bin6 ToF',
      zh: ['Stage 2 PPO 精调与光子直方图蒸馏', 'Stage 1 收敛后以多域 PPO 精调柔触台阶与高地下行；感知端按 54×42 射线 1/d² 光子直方图合箱成 18×14 深度图。'],
      en: ['Stage 2 PPO & Photon-Binned ToF', 'Multi-domain PPO refines soft-touch stair and highland descent; perception distills from 54×42 1/d² photon-binned rays to 18×14.']
    },
    vl53: {
      badge: '216×168 SPAD · Bin6',
      zh: ['VL53L9CX 18×14 光学前端', '唯一零裁切覆盖 216×168 全阵列的 Binning 6 档位，竖装 20° 下倾使近端盲区缩至 0.28 m，0.6 m 处横宽 0.46 m 刚好包住双轮。'],
      en: ['VL53L9CX 18×14 Optical Frontend', 'Zero-crop Binning 6 across the full 216×168 SPAD array, mounted portrait at 20° down to cut near blind zone to 0.28 m.']
    },
    h523: {
      badge: '201 KiB Flash · 80 ms',
      zh: ['STM32H523 · DC_NPU 感知板', 'Cortex-M33 @ 250 MHz 通过 I3C2 采集 50 Hz 雷达帧，每 80 ms 融合四帧深度图与 20 维底盘状态，经 0x628 回传腿高与四类地形概率。'],
      en: ['STM32H523 · DC_NPU Perception', 'Cortex-M33 @ 250 MHz polls 50 Hz ToF frames over I3C2, runs Model A v3 every 80 ms with 4-frame history, and emits 0x628 over CAN-FD.']
    },
    h7: {
      badge: '527 KiB Flash · 10 ms',
      zh: ['STM32H7 · AIO6 底盘主控', '每 10 ms 广播 0x620–622 本体状态并完成 145k MACC 策略推理，以 2–5 ms 周期角 PD 驱动四髋（±40 Nm）与双轮（±4.93 Nm）。'],
      en: ['STM32H7 · AIO6 Chassis Control', 'Broadcasts 0x620–622 every 10 ms while running 145k MACC policy inference and 2–5 ms periodic-angle PD across 4 hips and 2 wheels.']
    }
  };

  const BENCH = {
    closedloop: {
      sub: { zh: '盲走基线 vs VL53L9CX 18×14 感知闭环（每项 64 组仿真）', en: 'Blind baseline vs. VL53L9CX 18×14 closed-loop (64 worlds each)' },
      leg: { zh: '浅灰：盲走基线　深灰：VL53L9CX 感知', en: 'Muted: Blind  ·  Solid: VL53L9CX' },
      rows: [
        { name: { zh: '低腿上两级台阶', en: 'Low-Leg 2-Step Stair' }, sub: 'stair_lowL', base: 0.0, ours: 96.9, gain: '+96.9%' },
        { name: { zh: '高腿 10°–18° 陡坡', en: 'Tall-Leg 10°–18° Slopes' }, sub: 'slopes_10_18_tallL', base: 10.9, ours: 71.9, gain: '+61.0%' },
        { name: { zh: '高腿直行下高地', en: 'Tall-Leg Highland Drop' }, sub: 'descend_tallL_straight', base: 25.0, ours: 67.2, gain: '+42.2%' },
        { name: { zh: '高腿上两级台阶', en: 'High-Leg 2-Step Stair' }, sub: 'stair_highL', base: 96.9, ours: 98.4, gain: '+1.5%' },
        { name: { zh: '高速下高地', en: 'High-Speed Step-Down' }, sub: 'descend_highspeed', base: 92.2, ours: 93.8, gain: '+1.6%' }
      ]
    },
    modelv3: {
      sub: { zh: 'STM32H523 感知模型 Model A v2 → v3 离线分类准确率', en: 'STM32H523 Model A v2 → v3 offline validation accuracy' },
      leg: { zh: '浅灰：Model A v2　深灰：Model A v3', en: 'Muted: v2  ·  Solid: v3' },
      rows: [
        { name: { zh: '全场景综合准确率', en: 'Overall Accuracy' }, sub: 'h_mae: 4.84 → 1.45 cm', base: 41.7, ours: 86.2, gain: '+44.5%' },
        { name: { zh: 'RMUC 台阶识别', en: 'RMUC Arena Stairs' }, sub: 'acc_rmuc_stair', base: 21.8, ours: 89.4, gain: '+67.6%' },
        { name: { zh: '通用台阶识别', en: 'Hardware Stairs' }, sub: 'acc_hw_stair', base: 14.3, ours: 92.1, gain: '+77.8%' },
        { name: { zh: '下高地 / 低矮区', en: 'Drop-Off / LOWMID' }, sub: 'acc_lowmid', base: 44.4, ours: 86.5, gain: '+42.1%' },
        { name: { zh: '斜坡区分（不误爬梯）', en: 'Ramp Discrimination' }, sub: 'fp_stair: 15.5% → 5.7%', base: 42.6, ours: 86.3, gain: '+43.7%' }
      ]
    },
    aio6evo: {
      sub: { zh: 'AIO6 单权重六大技能仿真闸门（早期 s2_ppo_v3 → s2_optA_v7）', en: 'AIO6 single-policy simulation gates (early v3 → s2_optA_v7)' },
      leg: { zh: '浅灰：早期 v3　深灰：当前 AIO6', en: 'Muted: Early v3  ·  Solid: Current AIO6' },
      rows: [
        { name: { zh: '两级连续上台阶 (60 组)', en: '2-Step Stair (60 cases)' }, sub: '10–20 cm × 0.6–1.5 m/s', base: 48.3, ours: 95.0, gain: '57 / 60' },
        { name: { zh: '高地沿下行 (60 组)', en: 'Highland Lip (60 cases)' }, sub: '22–38 cm × 0.6–1.5 m/s', base: 56.7, ours: 90.0, gain: '54 / 60' },
        { name: { zh: '400 mm 自动跳主套件', en: '400 mm Auto-Jump Suite' }, sub: '0 / 22 false triggers', base: 0.0, ours: 96.7, gain: '29 / 30' },
        { name: { zh: '400 mm 留出 100 组', en: '400 mm 100-Case Holdout' }, sub: '0 / 50 false triggers', base: 0.0, ours: 90.0, gain: '90 / 100' },
        { name: { zh: '360° 平地自起 (614 姿态)', en: '360° Flat Self-Righting' }, sub: 'terrain_512: 95.9%', base: 99.5, ours: 100.0, gain: '100%' }
      ]
    }
  };

  const SC_DESC = {
    stair: { zh: '低腿逼近两级 20 cm RMUC 台阶：中下像素捕捉立面，Model A v3 输出 STAIR 将腿高平滑拉升至 0.365 m，双轮零刮底登顶。', en: 'Approaching 20 cm × 2 RMUC stairs crouched: lower rows detect the riser, Model A v3 asserts STAIR at 0.365 m for a scrape-free climb.' },
    highland: { zh: '高腿接近中央高地跌落沿：远端行深度骤增，H523 置位 LOWMID 将腿高压低至 0.26 m 稳健下台。', en: 'Approaching the highland lip tall: far rows see the drop-off, asserting LOWMID to crouch to 0.26 m.' },
    autojump: { zh: '高速逼近 400 mm 垂直高台：VL53-GRU 在最佳起跳窗口触发 AIO6 Jump (kp = 25)，49.9 cm 轮底腾空跃上 40 cm 平台并柔顺着陆。', en: 'Approaching a sheer 400 mm platform: VL53-GRU triggers AIO6 Jump (kp = 25) with 49.9 cm wheel clearance and compliant plateau touchdown.' },
    tunnel: { zh: '前方出现 64 cm 限高梁：顶部像素骤然近距而下方开阔，输出 TUNNEL 压低至 0.215 m 滑行穿过后重新站高。', en: 'Overhead 64 cm bridge: top rows register close range while floor stays clear, crouching to 0.215 m before standing back up.' }
  };

  const FAQS = [
    {
      q: { zh: '为什么 VL53L9CX 选 18×14（Binning 6）而不是 54×42？', en: 'Why 18×14 (Binning 6) instead of 54×42?' },
      a: { zh: 'VL53L9CX 的物理 SPAD 阵为 216×168。18×14 是唯一零裁切占满全阵的降采样档位，完整保留 55°×42° 视场；同时片上 12×12 光子直方图合箱大幅提升信噪比，4 ms 积分稳定跑 50 Hz，STM32H523 仅需约 1.4 ms 完成推理。', en: 'Binning 6 (18×14) is the only downsampled mode with zero crop across the 216×168 SPAD array, keeping the full 55°×42° FoV while boosting SNR at 50 Hz and ~1.4 ms MCU inference.' }
    },
    {
      q: { zh: '单一 527 KiB 网络如何容纳六项技能而不互相干扰？', en: 'How does one 527 KiB network run six skills without interference?' },
      a: { zh: '三项设计共同作用：26 维本体历史完全不含技能与指令通道，热切换不丢动量；4 髋用 sin/cos 与相对增量动作（hip_ref = 0）消除 360° 翻身时的 ±π 接缝；12 维技能向量经 FiLM 调制主干，并硬门控关闭常规驾驶时的 MotionEncoder。', en: 'A command-free 5×26 proprioceptive history preserves physical momentum across live switches; sin/cos + relative deltas eliminate ±π seams; FiLM modulates all trunk layers while a hard gate zeroes MotionEncoder outside Jump and Self-Righting.' }
    },
    {
      q: { zh: '为什么要拆分 STM32H523 与 STM32H7 两颗芯片？', en: 'Why split perception and control across two MCUs?' },
      a: { zh: '底盘 H7 必须严格保证 10 ms 策略与 2–5 ms PD 周期。将 I3C2 读帧、USB 调试传图与 80 ms 感知推理独立到 H523，经 5 Mbps CAN-FD 异步解耦后，即使遮挡或插拔调试线也不会阻塞底盘控制环。', en: 'Keeping I3C2 radar polling, USB image logging, and 80 ms perception on STM32H523 isolates the hard real-time 10 ms policy and 2–5 ms PD loops on STM32H7.' }
    },
    {
      q: { zh: '浏览器 3D 试玩是实时计算还是预录动画？', en: 'Is the 3D browser demo live physics or pre-baked?' },
      a: { zh: '全部在本地浏览器 Web Worker 中实时计算：MuJoCo WASM 以 0.5 ms 步长解算原始 robot.xml 的闭链与 340 N 三次气弹簧，纯 JavaScript Float32Array 精确前向计算 134,065 个原始 AIO6 权重（误差 < 3.4e-6）。', en: 'Fully live inside a Web Worker: MuJoCo WASM steps the closed-chain nonlinear gas-spring model at 0.5 ms while pure-JS Float32 runs all 134,065 original AIO6 weights at < 3.4e-6 error.' }
    },
    {
      q: { zh: '目前哪些指标已经上车，哪些仍处于仿真验证阶段？', en: 'What is on hardware vs. simulation-validated?' },
      a: { zh: 'AIO6 与 Model A v3 均已完成 ST Edge AI Core v2.1.0 代码生成与固件集成，0x620–0x628 CAN-FD 协议与 USB 采图工具已就绪；页面展示的六技能通过率与自动起跳数据均来自 MuJoCo 闭链仿真，实车验收正在推进中。', en: 'Both networks are compiled with ST Edge AI Core v2.1.0 and integrated into firmware with CAN-FD 0x620–0x628; all pass-rate benchmarks shown are simulation-validated while real-car acceptance continues.' }
    }
  ];

  let lang = 'zh';
  let theme = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  let reelKey = 'studio_stair';
  let archNode = 'aio6net';
  let benchKey = 'closedloop';
  let tofData = null;
  let scKey = 'stair';
  let planeKey = 'depth';
  let frameIdx = 0;
  let percPlaying = true;
  const faqOpen = FAQS.map((_, i) => i === 0);

  const PAUSE_SVG = '<svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="7" y1="4" x2="7" y2="16"/><line x1="13" y1="4" x2="13" y2="16"/></svg>';
  const PLAY_SVG = '<svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><polygon points="6,4 16,10 6,16"/></svg>';
  const MOON_SVG = '<path d="M16.5 11.8A6.8 6.8 0 0 1 8.2 3.5a7 7 0 1 0 8.3 8.3Z"/>';
  const SUN_SVG = '<circle cx="10" cy="10" r="3.6"/><line x1="10" y1="2" x2="10" y2="4"/><line x1="10" y1="16" x2="10" y2="18"/><line x1="2" y1="10" x2="4" y2="10"/><line x1="16" y1="10" x2="18" y2="10"/><line x1="4.3" y1="4.3" x2="5.7" y2="5.7"/><line x1="14.3" y1="14.3" x2="15.7" y2="15.7"/><line x1="14.3" y1="5.7" x2="15.7" y2="4.3"/><line x1="4.3" y1="15.7" x2="5.7" y2="14.3"/>';

  function applyTheme(t) {
    theme = t;
    document.documentElement.setAttribute('data-theme', theme);
    document.getElementById('themeIcon').innerHTML = theme === 'dark' ? SUN_SVG : MOON_SVG;
    if (tofData) renderTof(true);
  }

  document.getElementById('themeBtn').addEventListener('click', () => applyTheme(theme === 'light' ? 'dark' : 'light'));

  function applyLang() {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    document.getElementById('langBtn').textContent = lang === 'zh' ? 'EN' : '中文';
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const k = el.getAttribute('data-i18n');
      if (COPY[lang][k] !== undefined) el.innerHTML = COPY[lang][k];
    });
    updateReelMeta();
    updateArch(archNode);
    renderBench();
    renderFaq();
    if (tofData) renderTof(true);
  }

  document.getElementById('langBtn').addEventListener('click', () => {
    lang = lang === 'zh' ? 'en' : 'zh';
    applyLang();
  });

  // Hero & Reel pause buttons
  function bindVideoToggle(vidId, btnId) {
    const v = document.getElementById(vidId);
    const b = document.getElementById(btnId);
    b.addEventListener('click', () => {
      if (v.paused) { v.play(); b.innerHTML = PAUSE_SVG; }
      else { v.pause(); b.innerHTML = PLAY_SVG; }
    });
  }
  bindVideoToggle('heroVideo', 'heroPauseBtn');
  bindVideoToggle('reelVideo', 'reelPauseBtn');

  // 3D Demo Modal
  const demoDialog = document.getElementById('demoDialog');
  const demoIframe = document.getElementById('demoIframe');
  function openDemo() {
    const targetSrc = `demo/index.html?theme=${theme}&lang=${lang}`;
    if (!demoIframe.src || !demoIframe.src.endsWith(targetSrc)) demoIframe.src = targetSrc;
    demoDialog.showModal();
  }
  ['navDemoBtn', 'heroDemoBtn', 'openDemoBtn'].forEach((id) => document.getElementById(id).addEventListener('click', openDemo));
  document.getElementById('closeDemoBtn').addEventListener('click', () => demoDialog.close());
  demoDialog.addEventListener('click', (e) => { if (e.target === demoDialog) demoDialog.close(); });

  // Skill Reel Switcher
  const reelVideo = document.getElementById('reelVideo');
  function updateReelMeta() {
    document.getElementById('reelCaption').textContent = REEL[reelKey][lang];
    document.getElementById('reelMetric').textContent = REEL[reelKey].metric;
  }
  document.querySelectorAll('#reelTabs .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#reelTabs .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      reelKey = btn.dataset.reel;
      reelVideo.poster = `media/posters/${reelKey}.jpg`;
      reelVideo.querySelector('source').src = `media/videos/${reelKey}.mp4`;
      reelVideo.load();
      reelVideo.play().catch(() => {});
      document.getElementById('reelPauseBtn').innerHTML = PAUSE_SVG;
      updateReelMeta();
    });
  });

  // 18x14 Perception Lab — Frame-locked with Real MuJoCo 3D Side-View Studio Video
  const tofCanvas = document.getElementById('tofHeatmap');
  const tofCtx = tofCanvas.getContext('2d');
  const percVideo = document.getElementById('percVideo');
  const percSlider = document.getElementById('percSlider');
  const percPlayBtn = document.getElementById('percPlayBtn');
  let percScrubbing = false;
  let lastRenderedIdx = -1;

  function depthColor(t) {
    // Calm studio ramp: near bright porcelain/ice -> mid cool steel blue -> far deep obsidian
    const c = Math.max(0, Math.min(1, t));
    const stops = [
      [240, 245, 255],
      [126, 186, 255],
      [42, 118, 210],
      [34, 58, 94],
      [20, 22, 26]
    ];
    const s = c * (stops.length - 1);
    const i = Math.min(stops.length - 2, Math.floor(s));
    const f = s - i;
    return [
      Math.round(stops[i][0] + (stops[i + 1][0] - stops[i][0]) * f),
      Math.round(stops[i][1] + (stops[i + 1][1] - stops[i][1]) * f),
      Math.round(stops[i][2] + (stops[i + 1][2] - stops[i][2]) * f)
    ];
  }

  function renderTof(force = false) {
    if (!tofData || !tofData[scKey]) return;
    const sc = tofData[scKey];
    const safeIdx = Math.max(0, Math.min(sc.frames.length - 1, frameIdx));
    frameIdx = safeIdx;
    if (!force && safeIdx === lastRenderedIdx) return;
    lastRenderedIdx = safeIdx;

    const fr = sc.frames[safeIdx];
    const img = tofCtx.createImageData(14, 18);
    for (let r = 0; r < 18; r++) {
      for (let c = 0; c < 14; c++) {
        let norm;
        if (planeKey === 'depth') {
          const d = fr.depth_mm[r][c];
          norm = d >= 3980 ? 1.0 : (d - 200) / 2800;
        } else {
          norm = 1.0 - Math.min(1.0, Math.log10(Math.max(10, fr.amp[r][c])) / 3.65);
        }
        const [R, G, B] = depthColor(norm);
        const k = (r * 14 + c) * 4;
        img.data[k] = R; img.data[k + 1] = G; img.data[k + 2] = B; img.data[k + 3] = 255;
      }
    }
    tofCtx.putImageData(img, 0, 0);

    const modes = ['KEEP', 'STAIR', 'LOWMID', 'TUNNEL'];
    let best = 0;
    fr.probs.forEach((p, i) => {
      if (p > fr.probs[best]) best = i;
      document.getElementById(`pVal${i}`).textContent = `${(p * 100).toFixed(1)}%`;
      document.getElementById(`pBar${i}`).style.width = `${(p * 100).toFixed(1)}%`;
    });
    const jp = fr.jump_prob || 0;
    document.getElementById('pValJump').textContent = `${(jp * 100).toFixed(1)}%`;
    document.getElementById('pBarJump').style.width = `${(jp * 100).toFixed(1)}%`;
    document.getElementById('percModeTag').textContent = jp >= 0.65 ? 'JUMP' : modes[best];
    document.getElementById('percPhase').textContent = fr.phase;
    document.getElementById('kvTargetH').textContent = `${fr.target_h_m.toFixed(3)} m`;
    document.getElementById('kvComputeUs').textContent = `${fr.compute_us} µs`;
    document.getElementById('percPoseMeta').textContent = `x=${fr.x_m.toFixed(2)}m · h=${(fr.target_h_m * 100).toFixed(1)}cm · px=${fr.valid_px}/252`;
    document.getElementById('percTimeLabel').textContent = `${String(safeIdx + 1).padStart(2, '0')} / ${sc.frames.length} · ${fr.t.toFixed(2)} s`;
    document.getElementById('percDesc').textContent = SC_DESC[scKey][lang];
    percSlider.max = String(sc.frames.length - 1);
    if (!percScrubbing) percSlider.value = String(safeIdx);
  }

  function loadPerceptionScenario(key) {
    scKey = key;
    frameIdx = 0;
    lastRenderedIdx = -1;
    if (!tofData || !tofData[scKey]) return;
    const sc = tofData[scKey];
    percSlider.max = String(sc.frames.length - 1);
    percSlider.value = '0';
    if (sc.poster) percVideo.poster = sc.poster;
    if (sc.video) {
      const srcEl = percVideo.querySelector('source');
      if (srcEl) srcEl.src = sc.video;
      percVideo.load();
      if (percPlaying) {
        percVideo.play().catch(() => {});
      }
    }
    renderTof(true);
  }

  function syncPerceptionLoop() {
    if (tofData && tofData[scKey] && !percScrubbing && !percVideo.paused && percVideo.readyState >= 2) {
      const sc = tofData[scKey];
      const dt = sc.dt || 0.08;
      const idx = Math.min(sc.frames.length - 1, Math.floor(percVideo.currentTime / dt));
      if (idx !== frameIdx) {
        frameIdx = idx;
        renderTof(false);
      }
    }
    requestAnimationFrame(syncPerceptionLoop);
  }

  tofCanvas.addEventListener('mousemove', (e) => {
    if (!tofData || !tofData[scKey]) return;
    const rect = tofCanvas.getBoundingClientRect();
    const c = Math.max(0, Math.min(13, Math.floor(((e.clientX - rect.left) / rect.width) * 14)));
    const r = Math.max(0, Math.min(17, Math.floor(((e.clientY - rect.top) / rect.height) * 18)));
    const fr = tofData[scKey].frames[frameIdx];
    const d = fr.depth_mm[r][c];
    document.getElementById('tofHoverInfo').textContent = `(${r},${c}) ${d >= 3980 ? 'OOR' : d + ' mm'} · amp ${fr.amp[r][c]}`;
  });

  document.querySelectorAll('#percScenarioTabs .seg-btn').forEach((b) => {
    b.addEventListener('click', () => {
      document.querySelectorAll('#percScenarioTabs .seg-btn').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      loadPerceptionScenario(b.dataset.sc);
    });
  });
  document.querySelectorAll('#percPlaneTabs .seg-btn').forEach((b) => {
    b.addEventListener('click', () => {
      document.querySelectorAll('#percPlaneTabs .seg-btn').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      planeKey = b.dataset.plane;
      renderTof(true);
    });
  });

  percSlider.addEventListener('pointerdown', () => { percScrubbing = true; });
  window.addEventListener('pointerup', () => { percScrubbing = false; });
  percSlider.addEventListener('input', () => {
    if (!tofData || !tofData[scKey]) return;
    const sc = tofData[scKey];
    frameIdx = Number(percSlider.value);
    const targetT = Math.min((sc.duration || 4.0) - 0.02, frameIdx * (sc.dt || 0.08));
    if (Number.isFinite(targetT) && percVideo.readyState >= 1) {
      percVideo.currentTime = targetT;
    }
    renderTof(true);
  });

  percPlayBtn.addEventListener('click', () => {
    if (percVideo.paused) {
      percPlaying = true;
      percVideo.play().catch(() => {});
      percPlayBtn.innerHTML = PAUSE_SVG;
    } else {
      percPlaying = false;
      percVideo.pause();
      percPlayBtn.innerHTML = PLAY_SVG;
    }
  });

  fetch('assets/data/tof_scenarios.json')
    .then((r) => r.json())
    .then((d) => {
      tofData = d;
      loadPerceptionScenario('stair');
      requestAnimationFrame(syncPerceptionLoop);
    })
    .catch(() => {});

  // Architecture
  function updateArch(key) {
    archNode = key;
    document.querySelectorAll('.arch-node').forEach((n) => n.classList.toggle('selected', n.dataset.node === key));
    const info = ARCH_INFO[key] || ARCH_INFO.aio6net;
    document.getElementById('archTitle').textContent = info[lang][0];
    document.getElementById('archText').textContent = info[lang][1];
    document.getElementById('archBadge').textContent = info.badge;
  }
  document.querySelectorAll('.arch-node').forEach((g) => g.addEventListener('click', () => updateArch(g.dataset.node)));
  document.querySelectorAll('#archTabs .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#archTabs .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const isTrain = btn.dataset.arch === 'train';
      document.getElementById('archTrainWrap').style.display = isTrain ? 'block' : 'none';
      document.getElementById('archDeployWrap').style.display = isTrain ? 'none' : 'block';
      updateArch(isTrain ? 'aio6net' : 'h523');
      if (typeof refreshArchLengths === 'function') refreshArchLengths();
      if (typeof updateScrollAnimations === 'function') updateScrollAnimations();
    });
  });

  // Benchmarks (with staggered spring scaleX fill on scroll & tab switch)
  let benchInView = false;
  function renderBench() {
    const cfg = BENCH[benchKey];
    document.getElementById('benchSub').textContent = cfg.sub[lang];
    document.getElementById('benchLegend').textContent = cfg.leg[lang];
    const listEl = document.getElementById('benchList');
    listEl.classList.remove('bars-in');
    listEl.innerHTML = cfg.rows.map((r, i) => `
      <div class="bench-row">
        <div class="bench-name"><strong>${r.name[lang]}</strong><span>${r.sub}</span></div>
        <div class="bar-pair">
          <div class="bar-line">
            <div class="bar-bg"><div class="bar-val-fill base" style="width:${r.base}%;transition-delay:${i * 55}ms"></div></div>
            <span class="bar-num">${r.base.toFixed(1)}%</span>
          </div>
          <div class="bar-line">
            <div class="bar-bg"><div class="bar-val-fill ours" style="width:${r.ours}%;transition-delay:${i * 55 + 75}ms"></div></div>
            <span class="bar-num ours">${r.ours.toFixed(1)}%</span>
          </div>
        </div>
        <div class="bench-gain">${r.gain}</div>
      </div>
    `).join('');
    if (benchInView) {
      requestAnimationFrame(() => requestAnimationFrame(() => listEl.classList.add('bars-in')));
    }
  }
  document.querySelectorAll('#benchTabs .seg-btn').forEach((b) => {
    b.addEventListener('click', () => {
      document.querySelectorAll('#benchTabs .seg-btn').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      benchKey = b.dataset.bench; renderBench();
    });
  });

  // FAQ
  const faqList = document.getElementById('faqList');
  const faqAllBtn = document.getElementById('faqAllBtn');
  function renderFaq() {
    faqList.innerHTML = FAQS.map((item, i) => `
      <div class="faq-row" data-open="${faqOpen[i]}">
        <button class="faq-q" type="button" aria-expanded="${faqOpen[i]}" data-idx="${i}">
          <span>${item.q[lang]}</span>
          <svg class="faq-plus" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><line x1="10" y1="4" x2="10" y2="16"/><line x1="4" y1="10" x2="16" y2="10"/></svg>
        </button>
        <div class="faq-a">${item.a[lang]}</div>
      </div>
    `).join('');
    faqList.querySelectorAll('.faq-q').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.idx);
        faqOpen[idx] = !faqOpen[idx];
        renderFaq();
      });
    });
    const allOpen = faqOpen.every(Boolean);
    faqAllBtn.textContent = COPY[lang][allOpen ? 'faq.collapse' : 'faq.expand'];
  }
  faqAllBtn.addEventListener('click', () => {
    const next = !faqOpen.every(Boolean);
    for (let i = 0; i < faqOpen.length; i++) faqOpen[i] = next;
    renderFaq();
  });

  // Copy BibTeX
  const copyBibBtn = document.getElementById('copyBibBtn');
  copyBibBtn.addEventListener('click', async () => {
    const text = document.getElementById('bibtexCode').textContent;
    try { await navigator.clipboard.writeText(text); } catch {}
    copyBibBtn.textContent = COPY[lang]['cite.copied'];
    setTimeout(() => { copyBibBtn.textContent = COPY[lang]['cite.copy']; }, 1600);
  });

  // ==================== Apple / SuperMimic Scroll-Driven Motion Engine ====================
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const navBar = document.querySelector('.nav-bar');
  const navLinks = Array.from(document.querySelectorAll('.nav-links a'));
  const navSections = navLinks.map((a) => document.querySelector(a.getAttribute('href'))).filter(Boolean);
  const heroSec = document.getElementById('top');
  const heroCopy = document.querySelector('.hero-copy');
  const heroMedia = document.querySelector('.hero-media');
  const scrollStages = Array.from(document.querySelectorAll('.scroll-stage'));
  const archSec = document.getElementById('architecture');
  const archWirePairs = Array.from(document.querySelectorAll('.arch-wire-fill')).map((path) => ({
    path, len: 200, seg: Number(path.dataset.seg || 0)
  }));
  function refreshArchLengths() {
    for (const item of archWirePairs) {
      try {
        const l = item.path.getTotalLength();
        if (l > 1) item.len = l;
      } catch {}
      item.path.style.strokeDasharray = String(item.len);
      if (reducedMotion) item.path.style.strokeDashoffset = '0';
    }
  }
  refreshArchLengths();

  function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
  function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }

  let scrollTicking = false;
  function updateScrollAnimations() {
    scrollTicking = false;
    const vh = window.innerHeight || 800;
    const sy = window.scrollY || window.pageYOffset || 0;

    // 1. Floating Nav elevation + active section tracking
    navBar.classList.toggle('scrolled', sy > 36);
    let activeId = '';
    for (const sec of navSections) {
      const r = sec.getBoundingClientRect();
      if (r.top <= vh * 0.42 && r.bottom > 100) activeId = `#${sec.id}`;
    }
    navLinks.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === activeId));

    if (reducedMotion) return;

    // 2. Hero parallax depth
    if (heroSec && heroCopy && heroMedia) {
      const hr = heroSec.getBoundingClientRect();
      const hp = clamp01(-hr.top / Math.max(vh * 0.85, 420));
      heroCopy.style.setProperty('--hero-p', hp.toFixed(4));
      heroMedia.style.setProperty('--hero-p', hp.toFixed(4));
    }

    // 3. Focal stages smooth entrance scale & rise synced to scroll position
    for (const st of scrollStages) {
      const r = st.getBoundingClientRect();
      const raw = clamp01((vh * 0.96 - r.top) / (vh * 0.56));
      st.style.setProperty('--stage-p', easeOutCubic(raw).toFixed(4));
    }

    // 4. SuperMimic-style scroll-scrubbed Architecture signal flow & sequential node glow
    if (archSec) {
      const ar = archSec.getBoundingClientRect();
      const ap = clamp01((vh * 0.82 - ar.top) / (vh * 0.72));
      for (const { path, len, seg } of archWirePairs) {
        const segStart = seg * 0.28;
        const segP = clamp01((ap - segStart) / 0.34);
        path.style.strokeDashoffset = String((1 - easeOutCubic(segP)) * len);
      }
      archSec.querySelectorAll('.arch-node[data-step]').forEach((node) => {
        const step = Number(node.dataset.step || 0);
        node.classList.toggle('scroll-lit', ap >= step * 0.24 + 0.05);
      });
    }
  }

  function onScroll() {
    if (!scrollTicking) {
      scrollTicking = true;
      requestAnimationFrame(updateScrollAnimations);
    }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });

  // Staggered intersection reveals & benchmark spring fill
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) {
        e.target.classList.add('in');
        io.unobserve(e.target);
      }
    });
  }, { threshold: 0.08 });
  document.querySelectorAll('.reveal').forEach((el) => io.observe(el));

  const benchIo = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) {
        benchInView = true;
        document.getElementById('benchList').classList.add('bars-in');
        benchIo.unobserve(e.target);
      }
    });
  }, { threshold: 0.12 });
  const benchListEl = document.getElementById('benchList');
  if (benchListEl) benchIo.observe(benchListEl);

  applyTheme('light');
  applyLang();
  updateScrollAnimations();
})();
