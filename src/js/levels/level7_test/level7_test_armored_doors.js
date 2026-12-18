// =========================================================================
// Level 8 东侧房间 · 两扇船用水密/防火重型装甲门 (D-01 西北扇 / D-02 东南扇)
// 架构：
//   - 与俄亥俄级 SSGN 干船坞及固定设施共用局部坐标系 (2140.1, 496.3, +0.66524 rad)
//   - 动静分离：静态门框/围板/门槛/橡胶密封槽/铰链基座 2x 超采样一次烘焙缓存；
//     动态层每帧仅绘制绕铰链扫开的门扇（含预烘焙本体精灵）、旋转圆形闸门手轮、
//     四周 6 点锁舌与机械传动连杆、泄压微雾、铰链阻尼连杆及单颗克制状态指示灯。
//   - 全链路 shadowBlur = 0（指示灯复用船坞预烘焙径向光晕贴图），视口剔除，严格按时间驱动。
// 几何边界（以现有橙色占位实测为准，门中心绝不挪动）：
//   - D-01 (西北扇): 中心 (s=242.0, d=182.5)，门洞净宽 54px (s=215..269)，
//     锁扣侧贴齐 s=274.0（不挤占 s=276..524 小车区），铰链底座仅向西北空档延伸 8px 至 s=202.0。
//     铰链位于西北端 (s=212.5, d=190.0)，开启时自由端向西南 (+d) 顺时针扫过 90°。
//   - D-02 (东南扇): 中心 (s=558.0, d=182.5)，门洞净宽 54px (s=531..585)，
//     锁扣侧贴齐 s=526.0（不挤占 s=276..524 小车区），铰链底座仅向东南空档延伸 8px 至 s=598.0。
//     铰链位于东南端 (s=587.5, d=190.0)，开启时自由端向西南 (+d) 逆时针扫过 90°。
// 配色来源：直接取自同区装填吊臂/龙门架 (level7_test_cranes.js) 与干船坞 (level7_test_submarine.js)
//   铁锈红色系 (#9a4830 / #8c3c26 / #783320 / #6b2c1a / #5c2617 / #471c10 / #3e180e)。
// =========================================================================

import { getDrydockWaterState, getSubGlowSprite } from './level7_test_submarine.js';

const DEFAULT_ORIGIN_X = 2140.1;
const DEFAULT_ORIGIN_Y = 496.3;
const DEFAULT_ANGLE = Math.atan2(1206.3 - 496.3, 3045.1 - 2140.1);

// 实测几何尺寸（门中心固定不动，单侧向空档延伸 8px，小车区侧严守 ±32px = s=274 / s=526）
const CLEAR_OPENING_W = 54.0;     // 净门洞宽 54px（角色直径 32px，两侧各留 11px 净余量）
const FRAME_DEPTH = 20.0;         // 门槛围板 (coaming) 厚度 20px (d=172.5..192.5)
const HALF_DEPTH = FRAME_DEPTH * 0.5;
const STRIKE_EXTENT = 32.0;       // 朝小车区侧半宽严格 32px（D-01 止于 s=274.0，D-02 止于 s=526.0）
const HINGE_GAP_EXT = 8.0;        // 仅向各自外侧空档延伸 8px（D-01 至 s=202.0，D-02 至 s=598.0）
const HINGE_EXTENT = STRIKE_EXTENT + HINGE_GAP_EXT; // 40px

const LEAF_W = 56.0;              // 门扇宽度 56px（压覆 54px 净洞边缘橡胶密封条各 1px）
const LEAF_T = 14.0;              // 重型船用装甲门扇厚度 14px
const LEAF_CORNER_R = 3.5;        // 圆角门扇倒角半径
const HINGE_PIN_X_ABS = 29.5;     // 铰链轴距门中心水平距离（位于远离小车区的外侧端）
const HINGE_PIN_Y = 7.5;          // 铰链轴位于门框西南外侧面 (d = 182.5 + 7.5 = 190.0)

// 铁锈红色族（直接取自 level7_test_cranes.js 龙门架/装填吊臂与 level7_test_submarine.js 干船坞）
const RUST_PALETTE = {
    hi: '#9a4830',
    lit: '#8c3c26',
    boomLit: '#8f3e27',
    turLit: '#883a24',
    mid: '#783320',
    body: '#6b2c1a',
    dark: '#5c2617',
    deep: '#471c10',
    shadow: '#3e180e',
    rimWarm: 'rgba(208, 128, 96, 0.45)',
    stainRgba: 'rgba(116, 50, 30, ',
    outline: '#15120c',
};

// 时间驱动分阶段开合节奏（秒）
// 开启总时长 2.75s：手轮缓慢解锁 (0..1.16s) -> 锁舌退回 + 密封泄压 -> 门扇沉重 90° 液压扫开 (1.16..2.75s)
// 关闭总时长 2.95s：门扇 90° 液压扫回 (0..1.71s) -> 锁舌压紧 + 密封复压 -> 手轮转回锁定 (1.71..2.95s)
const OPEN_DURATION_SEC = 2.75;
const CLOSE_DURATION_SEC = 2.95;

// 与 48s 干船坞周期严格联动的锁闭/预关闭参数（注水 0..11s / 高水位 11..19s / 抽水 19..32s 全程锁死；低水位干燥 32..48s 解锁）
// 为保证注水 (t=48.00s) 开始前门扇已平稳扫回并锁闭回红灯，预留 CLOSE_DURATION_SEC (2.95s) + 0.15s 余量 -> t=44.90s 起进入预关门
const DRYDOCK_CYCLE_TOTAL = 48.0;
const PRE_FLOOD_CLOSE_MARGIN_SEC = 0.15;
const PRE_FLOOD_CLOSE_START_SEC = DRYDOCK_CYCLE_TOTAL - CLOSE_DURATION_SEC - PRE_FLOOD_CLOSE_MARGIN_SEC; // 44.90s
// 防夹/防卡人安全悬停阈值：seqT=0.72 对应 openProgress≈0.525 > 0.40，确保门洞内有实体时始终维持 noCollision=true
const SAFE_HOLD_SEQ_T = 0.72;

// 主进度 seqT ∈ [0, 1] 分段节点（原有阶段顺序与比例严格保留，随总时长同步放缓）
const WHEEL_PRE_END = 0.22;       // 0.00..0.22: 手轮先转解锁（闭门时最后锁紧）
const DOGS_START = 0.18;          // 0.18..0.42: 手轮继续带连杆，四周 6 点锁舌退回
const DOGS_END = 0.42;
const SEAL_VENT_START = 0.34;     // 0.34..0.46: 密封泄压微雾
const SEAL_VENT_END = 0.46;
const SWING_START = 0.42;         // 0.42..1.00: 门扇绕铰链扫过 90°

function doorHash(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
}

function clamp01(v) {
    return v < 0 ? 0 : (v > 1 ? 1 : v);
}

// 重型液压 C² 梯形速度缓动曲线（单调递增、零过冲、零回弹）：
//   [0, accelFrac]      : 正弦平方加速（模拟重型装甲门起步惯性与静摩擦）
//   [accelFrac, 1-decel]: 恒定匀速沉重推进（液压缸稳定供油匀速推动）
//   [1-decel, 1]        : 余弦平方缓冲减速（末端液压阻尼平稳落位死停）
function easeHeavyHydraulic(t, accelFrac = 0.28, decelFrac = 0.32) {
    const c = clamp01(t);
    const a = accelFrac;
    const b = decelFrac;
    const vc = 1.0 / (1.0 - 0.5 * (a + b));
    if (c < a) {
        return 0.5 * vc * (c - (a / Math.PI) * Math.sin((Math.PI * c) / a));
    }
    const cruiseEnd = 1.0 - b;
    const accelArea = 0.5 * vc * a;
    if (c <= cruiseEnd) {
        return accelArea + vc * (c - a);
    }
    const u = c - cruiseEnd;
    const cruiseArea = vc * (cruiseEnd - a);
    return clamp01(accelArea + cruiseArea + 0.5 * vc * (u + (b / Math.PI) * Math.sin((Math.PI * u) / b)));
}

function traceRoundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) {
        ctx.roundRect(x, y, w, h, r);
    } else {
        const rr = Math.min(r, w * 0.5, h * 0.5);
        ctx.moveTo(x + rr, y);
        ctx.lineTo(x + w - rr, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
        ctx.lineTo(x + w, y + h - rr);
        ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
        ctx.lineTo(x + rr, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
        ctx.lineTo(x, y + rr);
        ctx.quadraticCurveTo(x, y, x + rr, y);
        ctx.closePath();
    }
}

// 2x 超采样一次下采样至 1:1 逻辑精灵（零 shadowBlur）
function bakeSprite2x(logicalW, logicalH, originX, originY, drawFn) {
    const SS = 2;
    const hi = document.createElement('canvas');
    hi.width = Math.ceil(logicalW * SS);
    hi.height = Math.ceil(logicalH * SS);
    const hctx = hi.getContext('2d');
    hctx.save();
    hctx.scale(SS, SS);
    hctx.translate(originX, originY);
    drawFn(hctx);
    hctx.restore();

    const lo = document.createElement('canvas');
    lo.width = Math.ceil(logicalW);
    lo.height = Math.ceil(logicalH);
    const lctx = lo.getContext('2d');
    lctx.imageSmoothingEnabled = true;
    lctx.imageSmoothingQuality = 'high';
    lctx.drawImage(hi, 0, 0, lo.width, lo.height);
    return {
        canvas: lo,
        w: lo.width,
        h: lo.height,
        ox: originX,
        oy: originY,
    };
}

// =========================================================================
// 1. 静态烘焙层：船用水密舱门厚重门框/门槛围板 (Coaming)、圆角门洞、
//    橡胶密封条槽、锁舌压紧楔座、外延铰链立柱与液压闭门器壳体
// =========================================================================
function drawStaticCoamingFrame(ctx, hingeSign, seed) {
    // hingeSign = -1 表示西北扇 (D-01，铰链在 -x 端，-40..+32)
    // hingeSign = +1 表示东南扇 (D-02，铰链在 +x 端，-32..+40)
    const minX = hingeSign < 0 ? -HINGE_EXTENT : -STRIKE_EXTENT;
    const maxX = hingeSign < 0 ? STRIKE_EXTENT : HINGE_EXTENT;
    const totalW = maxX - minX; // 72px
    const halfClear = CLEAR_OPENING_W * 0.5; // 27px
    const strikeSign = -hingeSign;

    ctx.save();

    // 1) 门槛围板整体落地投影（光源西北，轻微投向 +x, +y）
    ctx.fillStyle = 'rgba(8, 6, 4, 0.52)';
    traceRoundRect(ctx, minX + 1.4, -HALF_DEPTH + 1.8, totalW, FRAME_DEPTH, 3.0);
    ctx.fill();

    // 2) 重型铸钢/焊接船用门槛围板外框（Coaming Outer Collar，铁锈红做旧涂装 + 磨损露钢）
    const coamGrad = ctx.createLinearGradient(0, -HALF_DEPTH, 0, HALF_DEPTH);
    coamGrad.addColorStop(0.0, RUST_PALETTE.dark);
    coamGrad.addColorStop(0.28, RUST_PALETTE.mid);
    coamGrad.addColorStop(0.75, RUST_PALETTE.body);
    coamGrad.addColorStop(1.0, RUST_PALETTE.shadow);
    ctx.fillStyle = coamGrad;
    ctx.strokeStyle = RUST_PALETTE.outline;
    ctx.lineWidth = 1.2;
    traceRoundRect(ctx, minX, -HALF_DEPTH, totalW, FRAME_DEPTH, 2.8);
    ctx.fill();
    ctx.stroke();

    // 围板表面锈渍斑驳与边缘金属磨亮
    for (let i = 0; i < 8; i++) {
        const rx = minX + 4 + doorHash(seed + i * 5.7) * (totalW - 8);
        const ry = -HALF_DEPTH + 2.5 + doorHash(seed + i * 11.3) * (FRAME_DEPTH - 5);
        ctx.fillStyle = (i % 2 === 0)
            ? `${RUST_PALETTE.stainRgba}0.34)`
            : 'rgba(24, 16, 11, 0.28)';
        ctx.beginPath();
        ctx.ellipse(rx, ry, 3.2 + doorHash(seed + i * 3.1) * 4.2, 1.4 + doorHash(seed + i * 7.9) * 1.6, 0.15, 0, Math.PI * 2);
        ctx.fill();
    }
    // 围板北/南受力棱轻微露钢磨亮
    ctx.strokeStyle = 'rgba(154, 165, 177, 0.34)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(minX + 3, -HALF_DEPTH + 0.8);
    ctx.lineTo(maxX - 3, -HALF_DEPTH + 0.8);
    ctx.moveTo(minX + 3, HALF_DEPTH - 0.8);
    ctx.lineTo(maxX - 3, HALF_DEPTH - 0.8);
    ctx.stroke();

    // 3) 门洞中央厚重防滑钢制门槛踏板（跨越 54px 净门洞，圆角收口 + 防滑肋条 + 排水槽）
    const sillX = -halfClear;
    const sillW = CLEAR_OPENING_W;
    const sillGrad = ctx.createLinearGradient(0, -HALF_DEPTH + 2.0, 0, HALF_DEPTH - 2.0);
    sillGrad.addColorStop(0.0, '#2a2e33');
    sillGrad.addColorStop(0.22, '#434b54');
    sillGrad.addColorStop(0.50, '#30373f');
    sillGrad.addColorStop(0.78, '#464f59');
    sillGrad.addColorStop(1.0, '#23282e');
    ctx.fillStyle = sillGrad;
    ctx.strokeStyle = '#101418';
    ctx.lineWidth = 0.9;
    traceRoundRect(ctx, sillX, -HALF_DEPTH + 2.0, sillW, FRAME_DEPTH - 4.0, 3.8);
    ctx.fill();
    ctx.stroke();

    // 门槛防滑筋条（船用止滑花纹踏板 + 中央踩踏磨亮带）
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    for (let tx = sillX + 4.5; tx <= sillX + sillW - 4.5; tx += 4.2) {
        ctx.moveTo(tx, -HALF_DEPTH + 4.0);
        ctx.lineTo(tx, HALF_DEPTH - 4.0);
    }
    ctx.stroke();
    // 门槛两处排水泄水细槽
    ctx.fillStyle = '#121519';
    [-14.0, 14.0].forEach((ds) => {
        ctx.fillRect(ds - 2.6, -1.2, 5.2, 2.4);
    });
    // 门槛中央踩踏磨损露亮钢带
    ctx.fillStyle = 'rgba(203, 213, 225, 0.14)';
    ctx.fillRect(sillX + 3.0, -3.5, sillW - 6.0, 7.0);

    // 4) 门洞内圈圆角 EPDM 黑橡胶密封条压槽（Watertight Knife-Edge Gasket Seat）
    ctx.strokeStyle = '#111417';
    ctx.lineWidth = 2.1;
    traceRoundRect(ctx, sillX - 0.6, -HALF_DEPTH + 1.9, sillW + 1.2, FRAME_DEPTH - 3.8, 4.0);
    ctx.stroke();
    // 密封胶条微弱灰亮棱（表现橡胶截面弧度与长期压痕）
    ctx.strokeStyle = 'rgba(72, 82, 92, 0.55)';
    ctx.lineWidth = 0.55;
    traceRoundRect(ctx, sillX - 0.6, -HALF_DEPTH + 1.9, sillW + 1.2, FRAME_DEPTH - 3.8, 4.0);
    ctx.stroke();

    // 5) 上下围板边 4 处铸钢锁舌压紧楔座（Dog Keeper Wedges，对应门扇 NE×2 & SW×2 锁舌）
    [-14.0, 14.0].forEach((kx) => {
        [-HALF_DEPTH + 0.5, HALF_DEPTH - 2.9].forEach((ky, sideIdx) => {
            // 楔座底座（暗钢 + 磨亮斜坡）
            ctx.fillStyle = '#2b323a';
            ctx.strokeStyle = '#0e1216';
            ctx.lineWidth = 0.65;
            ctx.fillRect(kx - 2.6, ky, 5.2, 2.4);
            ctx.strokeRect(kx - 2.6, ky, 5.2, 2.4);
            // 楔面磨损金属亮条
            ctx.fillStyle = '#9aa5b1';
            ctx.fillRect(kx - 1.5, sideIdx === 0 ? (ky + 1.5) : (ky + 0.3), 3.0, 0.65);
        });
    });

    // 6) 锁扣侧门垛（朝小车区侧：严格止于 ±32px，含主锁舌楔槽、防撞钢护板与螺栓）
    const strikeX0 = strikeSign > 0 ? halfClear : -STRIKE_EXTENT;
    const strikeW = STRIKE_EXTENT - halfClear; // 5.0px
    const strikeGrad = ctx.createLinearGradient(0, -HALF_DEPTH, 0, HALF_DEPTH);
    strikeGrad.addColorStop(0.0, RUST_PALETTE.lit);
    strikeGrad.addColorStop(0.5, RUST_PALETTE.body);
    strikeGrad.addColorStop(1.0, RUST_PALETTE.deep);
    ctx.fillStyle = strikeGrad;
    ctx.strokeStyle = RUST_PALETTE.outline;
    ctx.lineWidth = 0.9;
    ctx.fillRect(strikeX0, -HALF_DEPTH + 0.4, strikeW, FRAME_DEPTH - 0.8);
    ctx.strokeRect(strikeX0, -HALF_DEPTH + 0.4, strikeW, FRAME_DEPTH - 0.8);

    // 锁扣侧中央主锁舌接收钢盒（磨亮不锈钢衬套 + 深槽）
    ctx.fillStyle = '#252c34';
    ctx.strokeStyle = '#0d1115';
    ctx.lineWidth = 0.65;
    ctx.fillRect(strikeX0 + 0.5, -4.0, strikeW - 1.0, 8.0);
    ctx.strokeRect(strikeX0 + 0.5, -4.0, strikeW - 1.0, 8.0);
    ctx.fillStyle = '#0c0f12';
    ctx.fillRect(strikeX0 + (strikeSign > 0 ? 0.5 : 1.3), -2.5, strikeW - 1.8, 5.0);
    // 锁舌撞击磨亮边
    ctx.fillStyle = '#adb8c4';
    ctx.fillRect(strikeSign > 0 ? strikeX0 : (strikeX0 + strikeW - 0.9), -3.4, 0.9, 6.8);

    // 锁扣侧上下加强角螺栓
    ctx.fillStyle = '#8b96a3';
    [-7.4, 7.4].forEach((by) => {
        ctx.fillRect(strikeX0 + strikeW * 0.5 - 0.7, by - 0.7, 1.4, 1.4);
    });

    // 7) 铰链侧重型门垛 + 外延机构箱（向各自外侧空档延伸 8px，总宽 13px：
    //    含重型铰链立柱、上部液压闭门器缸体、剪切销锁座、检修螺钉及单颗状态灯底座）
    const hingeX0 = hingeSign < 0 ? -HINGE_EXTENT : halfClear;
    const hingeW = HINGE_EXTENT - halfClear; // 13.0px
    const hGrad = ctx.createLinearGradient(0, -HALF_DEPTH, 0, HALF_DEPTH);
    hGrad.addColorStop(0.0, RUST_PALETTE.hi);
    hGrad.addColorStop(0.45, RUST_PALETTE.mid);
    hGrad.addColorStop(1.0, RUST_PALETTE.deep);
    ctx.fillStyle = hGrad;
    ctx.strokeStyle = RUST_PALETTE.outline;
    ctx.lineWidth = 1.0;
    traceRoundRect(ctx, hingeX0, -HALF_DEPTH, hingeW, FRAME_DEPTH, 1.8);
    ctx.fill();
    ctx.stroke();

    // 铰链立柱顶部受光棱与防滑肋
    ctx.fillStyle = RUST_PALETTE.rimWarm;
    ctx.fillRect(hingeX0 + 1.2, -HALF_DEPTH + 0.8, hingeW - 2.4, 1.2);

    // 铰链立柱内缘剪切安全锁销槽
    ctx.fillStyle = '#1e242b';
    ctx.fillRect(hingeSign < 0 ? (hingeX0 + hingeW - 2.2) : (hingeX0 + 0.4), -2.4, 1.8, 4.8);

    // 外延区（远离门洞 8px 处）：重型液压闭门器/阻尼缸壳体（深枪灰钢 + 黄铜管接头）
    const closerX = hingeSign < 0 ? (hingeX0 + 1.6) : (hingeX0 + 3.4);
    const closerW = 8.0;
    ctx.fillStyle = '#2d353e';
    ctx.strokeStyle = '#0e1318';
    ctx.lineWidth = 0.75;
    traceRoundRect(ctx, closerX, -7.2, closerW, 7.6, 1.1);
    ctx.fill();
    ctx.stroke();
    // 闭门器缸体顶光与油压阀螺塞
    ctx.fillStyle = '#586573';
    ctx.fillRect(closerX + 1.0, -6.4, closerW - 2.0, 1.4);
    ctx.fillStyle = '#a8833e';
    ctx.fillRect(closerX + closerW * 0.5 - 0.9, -3.5, 1.8, 1.8);

    // 重型铸钢铰链支耳座（位于 SW 外侧，承托动态铰链销轴）
    const lugX = hingeSign * HINGE_PIN_X_ABS;
    ctx.fillStyle = '#38414b';
    ctx.strokeStyle = '#0e1217';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.arc(lugX, HINGE_PIN_Y, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 外延立柱上：单颗克制状态指示灯金属灯圈底座（动态层叠加发光灯芯）
    const ledX = hingeSign * 35.2;
    const ledY = 5.4;
    ctx.fillStyle = '#14191e';
    ctx.strokeStyle = '#6c7985';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.arc(ledX, ledY, 2.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 8) 围板外缘地脚法兰铆钉/六角螺栓（12 颗，真实船舶舱壁焊接法兰构造）
    ctx.fillStyle = '#8b96a3';
    const boltXs = [minX + 2.4, -22, -7, 7, 22, maxX - 2.4];
    boltXs.forEach((bx) => {
        ctx.fillRect(bx - 0.65, -HALF_DEPTH + 0.9, 1.3, 1.3);
        ctx.fillRect(bx - 0.65, HALF_DEPTH - 2.2, 1.3, 1.3);
    });

    ctx.restore();
}

// =========================================================================
// 2. 动态预烘焙件 A：铁锈红水密装甲门扇本体（加强筋、铆钉、防弹小观察窗、
//    D-01/D-02 铭牌、锈渍做旧与边缘露钢磨损；锁舌与手轮独立动态叠加）
// =========================================================================
function drawDoorLeafBodySprite(ctx, codeText, hingeSign, seed) {
    const hw = LEAF_W * 0.5; // 28.0
    const ht = LEAF_T * 0.5; // 7.0
    const strikeSign = -hingeSign;

    ctx.save();

    // 1) 门扇主体：厚重压制船用钢板（同族干船坞/吊臂铁锈红渐变，绝不平涂）
    const leafGrad = ctx.createLinearGradient(0, -ht, 0, ht);
    leafGrad.addColorStop(0.00, RUST_PALETTE.hi);
    leafGrad.addColorStop(0.22, RUST_PALETTE.boomLit);
    leafGrad.addColorStop(0.62, RUST_PALETTE.body);
    leafGrad.addColorStop(1.00, RUST_PALETTE.deep);
    ctx.fillStyle = leafGrad;
    ctx.strokeStyle = RUST_PALETTE.outline;
    ctx.lineWidth = 1.15;
    traceRoundRect(ctx, -hw, -ht, LEAF_W, LEAF_T, LEAF_CORNER_R);
    ctx.fill();
    ctx.stroke();

    // 2) 外圈 EPDM 黑色橡胶防撞/密封翻边（紧贴门扇四周折边）
    ctx.strokeStyle = '#181c20';
    ctx.lineWidth = 1.1;
    traceRoundRect(ctx, -hw + 0.6, -ht + 0.6, LEAF_W - 1.2, LEAF_T - 1.2, LEAF_CORNER_R - 0.4);
    ctx.stroke();

    // 3) 门扇做旧锈渍、海风漆面剥落与油污质感（限定在门扇内部）
    ctx.save();
    traceRoundRect(ctx, -hw + 1.0, -ht + 1.0, LEAF_W - 2.0, LEAF_T - 2.0, LEAF_CORNER_R - 0.6);
    ctx.clip();

    for (let i = 0; i < 11; i++) {
        const rx = -hw + 4 + doorHash(seed + i * 7.3) * (LEAF_W - 8);
        const ry = -ht + 2 + doorHash(seed + i * 13.7) * (LEAF_T - 4);
        const rw = 3.5 + doorHash(seed + i * 4.1) * 6.5;
        const rh = 1.3 + doorHash(seed + i * 9.5) * 2.4;
        const mode = i % 3;
        ctx.fillStyle = mode === 0
            ? `${RUST_PALETTE.stainRgba}0.38)`
            : (mode === 1 ? 'rgba(26, 15, 10, 0.28)' : 'rgba(182, 102, 68, 0.16)');
        ctx.beginPath();
        ctx.ellipse(rx, ry, rw, rh, (doorHash(seed + i * 2.3) - 0.5) * 0.5, 0, Math.PI * 2);
        ctx.fill();
    }

    // 4) 船用压印加强筋（Swaged Stiffening Ribs：上下纵肋 + 隔开中央手轮区的双道竖肋）
    ctx.fillStyle = 'rgba(22, 12, 8, 0.36)';
    ctx.fillRect(-hw + 3.2, -ht + 1.7, LEAF_W - 6.4, 1.4);
    ctx.fillRect(-hw + 3.2, ht - 3.1, LEAF_W - 6.4, 1.4);
    ctx.fillStyle = RUST_PALETTE.rimWarm;
    ctx.fillRect(-hw + 3.6, -ht + 1.4, LEAF_W - 7.2, 0.65);
    ctx.fillRect(-hw + 3.6, ht - 3.4, LEAF_W - 7.2, 0.65);

    // 中央手轮安装凸台两侧竖向加强肋与焊缝
    [-10.2, 10.2].forEach((rx) => {
        ctx.fillStyle = 'rgba(20, 11, 7, 0.45)';
        ctx.fillRect(rx - 0.9, -ht + 1.4, 1.8, LEAF_T - 2.8);
        ctx.fillStyle = 'rgba(196, 122, 92, 0.30)';
        ctx.fillRect(rx - 0.9, -ht + 1.4, 0.55, LEAF_T - 2.8);
    });

    // 5) 门扇受磨金属边亮痕（自由端锁边 & 边角漆面磨损露钢）
    ctx.fillStyle = 'rgba(176, 188, 200, 0.42)';
    const wearX = strikeSign > 0 ? (hw - 2.2) : (-hw + 1.0);
    ctx.fillRect(wearX, -ht + 2.8, 1.1, LEAF_T - 5.6);
    ctx.fillRect(-hw + 6.0, -ht + 1.0, 9.0, 0.7);
    ctx.fillRect(hw - 15.0, ht - 1.7, 8.5, 0.7);

    ctx.restore(); // end leaf clip

    // 6) 中央手轮机构暗钢安装法兰底盘（圆盘承座，衬托上方旋转手轮与传动连杆）
    ctx.fillStyle = '#262d35';
    ctx.strokeStyle = '#111519';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.arc(0, 0, 5.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.arc(0, 0, 4.6, 0, Math.PI * 2);
    ctx.stroke();

    // 7) 门扇小观察窗（船用螺栓压框圆角装甲玻璃舷窗，位于锁扣侧面板）
    const portCx = strikeSign * 18.6;
    const portW = 9.4;
    const portH = 6.6;
    // 外压钢框与螺栓
    ctx.fillStyle = '#333c46';
    ctx.strokeStyle = '#0e1318';
    ctx.lineWidth = 0.75;
    traceRoundRect(ctx, portCx - portW * 0.5, -portH * 0.5, portW, portH, 2.4);
    ctx.fill();
    ctx.stroke();
    // 厚钢化装甲玻璃内窗（深海蓝灰透视感，非科幻亮青）
    const glassGrad = ctx.createLinearGradient(portCx - 3.4, -2.2, portCx + 3.4, 2.2);
    glassGrad.addColorStop(0.0, '#0b1a22');
    glassGrad.addColorStop(0.45, '#193b47');
    glassGrad.addColorStop(1.0, '#09151c');
    ctx.fillStyle = glassGrad;
    traceRoundRect(ctx, portCx - portW * 0.5 + 1.2, -portH * 0.5 + 1.1, portW - 2.4, portH - 2.2, 1.5);
    ctx.fill();
    // 玻璃斜向反光细线
    ctx.strokeStyle = 'rgba(186, 218, 232, 0.48)';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(portCx - 2.3, 0.8);
    ctx.lineTo(portCx + 0.6, -1.4);
    ctx.moveTo(portCx - 0.1, 1.2);
    ctx.lineTo(portCx + 2.1, -0.6);
    ctx.stroke();
    // 观察窗压圈 4 颗不锈钢小螺栓
    ctx.fillStyle = '#a4b0bc';
    [
        [-3.6, -2.2], [3.6, -2.2],
        [-3.6, 2.2],  [3.6, 2.2],
    ].forEach(([bx, by]) => {
        ctx.fillRect(portCx + bx - 0.4, by - 0.4, 0.8, 0.8);
    });

    // 8) 铆接编号铭牌（D-01 / D-02，位于铰链侧面板，老化黑钢底 + 蚀刻黄铜/浅灰字）
    const plateCx = hingeSign * 17.8;
    const plateW = 11.6;
    const plateH = 6.2;
    ctx.fillStyle = '#201c18';
    ctx.strokeStyle = '#8b7654';
    ctx.lineWidth = 0.65;
    traceRoundRect(ctx, plateCx - plateW * 0.5, -plateH * 0.5, plateW, plateH, 0.9);
    ctx.fill();
    ctx.stroke();
    // 铭牌四角微铆钉
    ctx.fillStyle = '#b49b72';
    [
        [-4.8, -2.1], [4.8, -2.1],
        [-4.8, 2.1],  [4.8, 2.1],
    ].forEach(([rx, ry]) => {
        ctx.fillRect(plateCx + rx - 0.35, ry - 0.35, 0.7, 0.7);
    });
    // 铭牌编号字样（D-01 / D-02）
    ctx.font = 'bold 4.4px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e5d8c0';
    ctx.fillText(codeText, plateCx, 0.25);

    // 9) 门扇四周铆钉阵列 & 重型锻钢铰链合页带（固定在铰链端门面）
    ctx.fillStyle = '#8b96a3';
    [-25.0, -14.0, 14.0, 25.0].forEach((rx) => {
        ctx.fillRect(rx - 0.5, -ht + 2.0, 1.0, 1.0);
        ctx.fillRect(rx - 0.5, ht - 3.0, 1.0, 1.0);
    });

    // 铰链合页钢带（将门扇边缘与外侧铰链轴强力抱合）
    const strapX0 = hingeSign < 0 ? (-hw - 0.6) : (hw - 6.8);
    ctx.fillStyle = '#3a444f';
    ctx.strokeStyle = '#0e1318';
    ctx.lineWidth = 0.7;
    traceRoundRect(ctx, strapX0, ht - 3.2, 7.4, 3.8, 0.8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#9aa5b1';
    ctx.fillRect(strapX0 + 1.4, ht - 1.9, 1.1, 1.1);
    ctx.fillRect(strapX0 + 4.9, ht - 1.9, 1.1, 1.1);

    ctx.restore();
}

// =========================================================================
// 3. 动态预烘焙件 B：船用铸钢圆形闸门手轮（参考通道气密门圆形手轮的轮圈/辐条/中心轴联动，
//    专为船用水密重门重新设计为 6 辐锻钢重型闸门手轮，无科幻翡翠霓虹）
// =========================================================================
function drawMarineHandwheelSprite(ctx) {
    const outerR = 8.2;
    const innerR = 6.3;

    ctx.save();
    // 1) 手轮压在门板上的轻微立体投影
    ctx.fillStyle = 'rgba(8, 6, 4, 0.52)';
    ctx.beginPath();
    ctx.arc(0.7, 0.9, outerR + 0.5, 0, Math.PI * 2);
    ctx.fill();

    // 2) 6 根锥形锻钢辐条（0 号位带黄铜/琥珀转动标记，旋转时一眼清晰）
    for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        ctx.save();
        ctx.rotate(ang);
        ctx.fillStyle = (i === 0) ? '#b8892c' : '#94a3b8';
        ctx.strokeStyle = '#11161c';
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        ctx.moveTo(2.1, -0.95);
        ctx.lineTo(innerR + 0.4, -0.65);
        ctx.lineTo(innerR + 0.4, 0.65);
        ctx.lineTo(2.1, 0.95);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    }

    // 3) 重型铸钢外手轮环（金属拉丝明暗过渡 + 磨亮高光 + 滚花防滑抓握节）
    ctx.beginPath();
    ctx.arc(0, 0, outerR, 0, Math.PI * 2);
    ctx.arc(0, 0, innerR, 0, Math.PI * 2, true);
    const rimGrad = ctx.createLinearGradient(-outerR, -outerR, outerR, outerR);
    rimGrad.addColorStop(0.0, '#d6dee6');
    rimGrad.addColorStop(0.45, '#8b97a4');
    rimGrad.addColorStop(1.0, '#414b56');
    ctx.fillStyle = rimGrad;
    ctx.fill();

    ctx.strokeStyle = '#0e1318';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.arc(0, 0, outerR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#1e262f';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.arc(0, 0, innerR, 0, Math.PI * 2);
    ctx.stroke();

    // 外轮圈 6 处抓握防滑凸起（0 号位高亮黄铜标识块，保证转动方向绝对清晰）
    for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const gx = Math.cos(ang) * (outerR - 0.95);
        const gy = Math.sin(ang) * (outerR - 0.95);
        ctx.fillStyle = (i === 0) ? '#d9a134' : '#333d47';
        ctx.beginPath();
        ctx.arc(gx, gy, i === 0 ? 1.15 : 0.85, 0, Math.PI * 2);
        ctx.fill();
    }

    // 4) 中心锁紧螺杆轴毂与六角防松铜螺母
    ctx.fillStyle = '#252d36';
    ctx.strokeStyle = '#0c1014';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.arc(0, 0, 2.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 六角中心铜轴帽
    ctx.fillStyle = '#b48a46';
    ctx.strokeStyle = '#1a150e';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        const hx = Math.cos(a) * 1.55;
        const hy = Math.sin(a) * 1.55;
        if (k === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 中心轴顶磨亮高光点
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(-0.3, -0.3, 0.55, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

function ensureArmoredDoorSprites() {
    if (window.__l8EastArmoredDoorSpritesV1) return window.__l8EastArmoredDoorSpritesV1;

    // 静态门框精灵（尺寸 90 × 32，中心对齐门中心 (0, 0)）
    const frameNW = bakeSprite2x(90, 32, 48, 16, (ctx) => drawStaticCoamingFrame(ctx, -1, 101));
    const frameSE = bakeSprite2x(90, 32, 42, 16, (ctx) => drawStaticCoamingFrame(ctx, 1, 207));

    // 动态门扇本体精灵（尺寸 66 × 22，中心对齐门扇中心 (0, 0)）
    const leafNW = bakeSprite2x(66, 22, 33, 11, (ctx) => drawDoorLeafBodySprite(ctx, 'D-01', -1, 311));
    const leafSE = bakeSprite2x(66, 22, 33, 11, (ctx) => drawDoorLeafBodySprite(ctx, 'D-02', 1, 419));

    // 共用铸钢 6 辐圆形手轮精灵（尺寸 22 × 22，中心 (11, 11)）
    const handwheel = bakeSprite2x(22, 22, 11, 11, drawMarineHandwheelSprite);

    window.__l8EastArmoredDoorSpritesV1 = {
        frameNW,
        frameSE,
        leafNW,
        leafSE,
        handwheel,
    };
    return window.__l8EastArmoredDoorSpritesV1;
}

// =========================================================================
// 4. 实时动态层：四周 6 点锁舌/压紧犬 + 机械传动连杆 + 密封泄压微雾 +
//    旋转手轮 + 铰链合页阻尼臂 + 单颗克制状态指示灯（全链路零 shadowBlur）
// =========================================================================
function drawDynamicDogsAndLinkages(ctx, lockExtend, hingeSign) {
    // lockExtend ∈ [0, 1]：1 = 完全伸出咬合锁紧，0 = 完全缩回门扇内部解锁
    const hw = LEAF_W * 0.5; // 28.0
    const ht = LEAF_T * 0.5; // 7.0
    const strikeSign = -hingeSign;

    // 锁舌伸出行程（像素）
    const sideOut = -1.1 + lockExtend * 3.1;    // NE/SW 四枚压紧犬：锁紧时探出 2.0px 压入楔座，解锁时缩入 1.1px
    const strikeOut = -1.6 + lockExtend * 4.2;  // 锁扣端重型双舌主锁栓：锁紧时探出 2.6px，解锁时缩入 1.6px
    const hingeOut = -1.4 + lockExtend * 3.4;   // 铰链端剪切安全销：锁紧时探出 2.0px，解锁时缩入 1.4px

    ctx.save();

    // A. 中央机械传动连杆（连接中央手轮凸轮盘至左右 4 枚压紧犬与两端主锁舌）
    const rodShift = (1 - lockExtend) * 2.2; // 锁舌退回时连杆向中央回拉 2.2px
    ctx.strokeStyle = '#12161c';
    ctx.lineWidth = 2.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    // 水平主推拉杆（穿过门扇纵轴，驱动两端主锁舌与中部曲柄）
    ctx.moveTo(-hw + 3.2 + rodShift, 0);
    ctx.lineTo(hw - 3.2 - rodShift, 0);
    // 垂直分支连杆（驱动 x = ±14 处上下四枚锁舌）
    [-14.0, 14.0].forEach((dx) => {
        ctx.moveTo(dx, -(ht - 1.5) - sideOut * 0.7);
        ctx.lineTo(dx, (ht - 1.5) + sideOut * 0.7);
    });
    ctx.stroke();

    // 推拉连杆金属亮面
    ctx.strokeStyle = '#8b98a6';
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.moveTo(-hw + 3.4 + rodShift, 0);
    ctx.lineTo(hw - 3.4 - rodShift, 0);
    [-14.0, 14.0].forEach((dx) => {
        ctx.moveTo(dx, -(ht - 1.6) - sideOut * 0.7);
        ctx.lineTo(dx, (ht - 1.6) + sideOut * 0.7);
    });
    ctx.stroke();

    // 曲柄转向关节黄铜衬套（x = ±14, y = 0）
    [-14.0, 14.0].forEach((dx) => {
        ctx.fillStyle = '#2b343d';
        ctx.strokeStyle = '#0e1217';
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        ctx.arc(dx, 0, 1.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#b48a46';
        ctx.beginPath();
        ctx.arc(dx, 0, 0.75, 0, Math.PI * 2);
        ctx.fill();
    });

    // B. 上下边（NE / SW）4 枚重型锻钢压紧犬（Marine Watertight Dogs）
    [-14.0, 14.0].forEach((dx) => {
        [-1, 1].forEach((ySign) => {
            const dogLen = 3.4;
            const dogW = 3.2;
            const tipY = ySign * (ht + sideOut);
            const baseY = tipY - ySign * dogLen;
            const rectY = Math.min(baseY, tipY);

            // 锁舌导套基座（固定在门边）
            ctx.fillStyle = '#252c34';
            ctx.strokeStyle = '#0c1014';
            ctx.lineWidth = 0.55;
            ctx.fillRect(dx - 2.1, ySign < 0 ? (-ht - 0.2) : (ht - 1.8), 4.2, 2.0);
            ctx.strokeRect(dx - 2.1, ySign < 0 ? (-ht - 0.2) : (ht - 1.8), 4.2, 2.0);

            // 活动锁舌本体（暗钢主体 + 磨亮斜楔端头）
            ctx.fillStyle = '#525f6d';
            ctx.strokeStyle = '#0d1116';
            ctx.lineWidth = 0.6;
            ctx.fillRect(dx - dogW * 0.5, rectY, dogW, dogLen);
            ctx.strokeRect(dx - dogW * 0.5, rectY, dogW, dogLen);

            // 磨亮金属压紧尖端
            ctx.fillStyle = '#cbd5e1';
            const tipStripY = ySign < 0 ? rectY : (rectY + dogLen - 1.0);
            ctx.fillRect(dx - dogW * 0.5 + 0.4, tipStripY, dogW - 0.8, 1.0);
        });
    });

    // C. 锁扣侧（小车区侧）重型主锁栓（Primary Deadbolt，粗壮双舌钢栓）
    {
        const boltLen = 4.6;
        const boltH = 4.2;
        const tipX = strikeSign * (hw + strikeOut);
        const baseX = tipX - strikeSign * boltLen;
        const rectX = Math.min(baseX, tipX);

        ctx.fillStyle = '#62707f';
        ctx.strokeStyle = '#0d1116';
        ctx.lineWidth = 0.65;
        ctx.fillRect(rectX, -boltH * 0.5, boltLen, boltH);
        ctx.strokeRect(rectX, -boltH * 0.5, boltLen, boltH);

        // 锁栓斜切磨亮高光面
        ctx.fillStyle = '#dce4ec';
        const tipStripX = strikeSign > 0 ? (rectX + boltLen - 1.3) : rectX;
        ctx.fillRect(tipStripX, -boltH * 0.5 + 0.5, 1.3, boltH - 1.0);

        // 门边锁舌护口套
        const sleeveX = strikeSign > 0 ? (hw - 1.8) : (-hw - 0.2);
        ctx.fillStyle = '#252c34';
        ctx.strokeStyle = '#0c1014';
        ctx.lineWidth = 0.55;
        ctx.fillRect(sleeveX, -2.8, 2.0, 5.6);
        ctx.strokeRect(sleeveX, -2.8, 2.0, 5.6);
    }

    // D. 铰链侧（外侧）剪切防撬安全锁销（Hinge-Side Shear Bolt）
    {
        const boltLen = 3.8;
        const boltH = 3.2;
        const tipX = hingeSign * (hw + hingeOut);
        const baseX = tipX - hingeSign * boltLen;
        const rectX = Math.min(baseX, tipX);

        ctx.fillStyle = '#586674';
        ctx.strokeStyle = '#0d1116';
        ctx.lineWidth = 0.6;
        ctx.fillRect(rectX, -boltH * 0.5, boltLen, boltH);
        ctx.strokeRect(rectX, -boltH * 0.5, boltLen, boltH);

        ctx.fillStyle = '#cbd5e1';
        const tipStripX = hingeSign > 0 ? (rectX + boltLen - 1.0) : rectX;
        ctx.fillRect(tipStripX, -boltH * 0.5 + 0.4, 1.0, boltH - 0.8);
    }

    ctx.restore();
}

// 铰链液压阻尼连杆（实时连接静态外延闭门器壳体与动态门扇，随 0..90° 扫开自然屈伸）
function drawHingeCloserArm(ctx, hingeSign, swingRad) {
    // 静态端锚点（位于外延闭门器上）
    const ax = hingeSign * 34.5;
    const ay = -1.2;

    // 门扇侧滑耳锚点（随门扇绕铰链旋转）
    const px = hingeSign * HINGE_PIN_X_ABS;
    const py = HINGE_PIN_Y;
    const relX = hingeSign * 17.5 - px;
    const relY = 5.4 - py;
    const cosS = Math.cos(swingRad);
    const sinS = Math.sin(swingRad);
    const bx = px + relX * cosS - relY * sinS;
    const by = py + relX * sinS + relY * cosS;

    // 简易两连杆肘部解算（保证外观始终自然折向 SW 外侧）
    const mx = (ax + bx) * 0.5;
    const my = (ay + by) * 0.5;
    const dx = bx - ax;
    const dy = by - ay;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const maxReach = 24.0;
    const bend = Math.sqrt(Math.max(0, (maxReach * 0.5) * (maxReach * 0.5) - (dist * 0.5) * (dist * 0.5)));
    // 法向偏置指向外侧 (+y / hingeSign)
    let nx = -dy / dist;
    let ny = dx / dist;
    if (ny < 0) { nx = -nx; ny = -ny; }
    const jx = mx + nx * bend * 0.65;
    const jy = my + ny * bend * 0.65;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#12161b';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(jx, jy);
    ctx.lineTo(bx, by);
    ctx.stroke();

    ctx.strokeStyle = '#7c8997';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(jx, jy);
    ctx.lineTo(bx, by);
    ctx.stroke();

    // 肘节销轴与两端支座
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(jx, jy, 1.0, 0, Math.PI * 2);
    ctx.arc(ax, ay, 1.1, 0, Math.PI * 2);
    ctx.arc(bx, by, 1.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

// 密封泄压瞬间微弱气雾（仅在锁舌退尽、门扇刚启缝前一瞬出现，克制真实，零 shadowBlur）
function drawSealDepressurizePuffs(ctx, ventIntensity, phase) {
    if (ventIntensity <= 0.02) return;
    ctx.save();
    const spots = [
        { x: -18, y: -7.6, dx: 0, dy: -1 },
        { x: 0,   y: -7.8, dx: 0, dy: -1 },
        { x: 18,  y: -7.6, dx: 0, dy: -1 },
        { x: -18, y: 7.6,  dx: 0, dy: 1 },
        { x: 0,   y: 7.8,  dx: 0, dy: 1 },
        { x: 18,  y: 7.6,  dx: 0, dy: 1 },
    ];
    for (let i = 0; i < spots.length; i++) {
        const sp = spots[i];
        const spread = (1 - ventIntensity) * 4.5 + 1.2;
        const px = sp.x + Math.sin(phase * 3.0 + i * 1.7) * 1.1;
        const py = sp.y + sp.dy * spread;
        const rad = 1.8 + (1 - ventIntensity) * 2.8;
        ctx.fillStyle = `rgba(206, 218, 224, ${(ventIntensity * 0.34).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();
}

function drawMarineArmoredDoor(ctx, door) {
    if (!door) return;
    const camX = Math.max(0, window.cameraX || 0);
    const camY = Math.max(0, window.cameraY || 0);
    const vw = window.innerWidth || 1920;
    const vh = window.innerHeight || 1080;
    // 含 90° 扫开扇形区的宽裕视口剔除
    if (door.cullMaxX < camX || door.cullMinX > camX + vw ||
        door.cullMaxY < camY || door.cullMinY > camY + vh) {
        return;
    }

    const sprites = ensureArmoredDoorSprites();
    const hingeSign = door.hingeSign; // -1 (NW D-01) | +1 (SE D-02)
    const seqT = clamp01(door.seqT || 0);
    const swingProg = clamp01(door.openProgress || 0);
    const lockExtend = clamp01(door.lockExtend !== undefined ? door.lockExtend : 1);
    const wheelAng = door.wheelAngle || 0;
    const ventIntensity = clamp01(door.ventIntensity || 0);
    const time = (typeof performance !== 'undefined' && performance.now)
        ? (performance.now() * 0.001)
        : (Date.now() * 0.001);

    // D-01 (hingeSign = -1): 铰链在西北 (-x)，开启顺时针 (+90°) 朝西南 (+y) 扫开
    // D-02 (hingeSign = +1): 铰链在东南 (+x)，开启逆时针 (-90°) 朝西南 (+y) 扫开
    // openProgress 已绑定为重型液压缓动后的实际开角比例 [0, 1]，渲染角度与通行/视线判定 1:1 严格同步
    const swingDir = -hingeSign;
    const swingRad = swingDir * (Math.PI * 0.5) * swingProg;

    ctx.save();
    ctx.translate(door.cx, door.cy);
    ctx.rotate(door.angle);
    // 旋转精灵必须启用高质量双线性平滑，避免斜门边缘锯齿
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // 1) 静态烘焙层：厚重门框/门槛围板/橡胶密封槽/外延铰链立柱
    const frameSp = hingeSign < 0 ? sprites.frameNW : sprites.frameSE;
    ctx.drawImage(frameSp.canvas, -frameSp.ox, -frameSp.oy, frameSp.w, frameSp.h);

    // 2) 地面轻微密封压痕提示（仅完全锁紧时沿内圈加一条深压痕，开启后露出干净门槛）
    if (lockExtend > 0.15 && swingProg < 0.02) {
        ctx.strokeStyle = `rgba(6, 8, 10, ${(lockExtend * 0.55).toFixed(3)})`;
        ctx.lineWidth = 1.4;
        traceRoundRect(ctx, -28.0, -7.2, 56.0, 14.4, 3.6);
        ctx.stroke();
    }

    // 3) 动态层：绕外侧铰链扫开的装甲门扇 + 投影 + 6 点锁舌连杆 + 旋转圆形手轮
    const pivotX = hingeSign * HINGE_PIN_X_ABS;
    const pivotY = HINGE_PIN_Y;

    // 3A. 门扇落地投影（随门扇同步绕铰链扫开）
    ctx.save();
    ctx.translate(pivotX + 1.8, pivotY + 2.4);
    ctx.rotate(swingRad);
    ctx.translate(-pivotX, -pivotY);
    ctx.fillStyle = 'rgba(6, 5, 4, 0.44)';
    traceRoundRect(ctx, -LEAF_W * 0.5, -LEAF_T * 0.5, LEAF_W, LEAF_T, LEAF_CORNER_R);
    ctx.fill();
    ctx.restore();

    // 3B. 门扇本体、四周活动锁舌与连杆、中央旋转手轮
    ctx.save();
    ctx.translate(pivotX, pivotY);
    ctx.rotate(swingRad);
    ctx.translate(-pivotX, -pivotY);

    // 预烘焙门扇本体（铁锈红钢板、加强筋、小观察窗、D-01/D-02 铭牌）
    const leafSp = hingeSign < 0 ? sprites.leafNW : sprites.leafSE;
    ctx.drawImage(leafSp.canvas, -leafSp.ox, -leafSp.oy, leafSp.w, leafSp.h);

    // 四周 6 点锁舌/压紧犬与中央机械传动连杆
    drawDynamicDogsAndLinkages(ctx, lockExtend, hingeSign);

    // 中央圆形闸门手轮（随解锁逆时针旋转、锁紧顺时针回转，并随门扇同步扫开）
    const wheelSp = sprites.handwheel;
    ctx.save();
    ctx.rotate(wheelAng);
    ctx.drawImage(wheelSp.canvas, -wheelSp.ox, -wheelSp.oy, wheelSp.w, wheelSp.h);
    ctx.restore();

    ctx.restore(); // end swinging leaf transform

    // 3C. 铰链立柱顶部重型铰链销帽 & 液压阻尼连杆（始终压在铰链结合处上方）
    drawHingeCloserArm(ctx, hingeSign, swingRad);

    ctx.fillStyle = '#47525e';
    ctx.strokeStyle = '#0e1318';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, 3.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#c4a468'; // 润滑黄铜主销帽
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, 1.35, 0, Math.PI * 2);
    ctx.fill();

    // 3D. 密封泄压瞬间微雾（锁舌退回后、门扇启缝瞬间沿门缝逸出）
    drawSealDepressurizePuffs(ctx, ventIntensity, time);

    // 4) 单颗克制锁闭状态指示灯（沿用现有船坞/气密门指示灯体系：锁闭暗红 / 动作琥珀闪 / 畅通翠绿）
    const ledX = hingeSign * 35.2;
    const ledY = 5.4;
    const glowGreen = getSubGlowSprite(
        'sub_status_v1',
        'rgba(187, 247, 208, 0.90)',
        'rgba(52, 211, 153, 0.30)',
        'rgba(52, 211, 153, 0)'
    );
    const glowAmber = getSubGlowSprite(
        'sub_amber_v1',
        'rgba(254, 215, 120, 0.92)',
        'rgba(217, 138, 36, 0.32)',
        'rgba(217, 138, 36, 0)'
    );
    const glowRed = getSubGlowSprite(
        'door_lock_red_v1',
        'rgba(254, 202, 202, 0.88)',
        'rgba(220, 38, 38, 0.30)',
        'rgba(220, 38, 38, 0)'
    );

    let sprite = glowRed;
    let dotColor = 'rgba(239, 68, 68, 0.82)';
    let glowAlpha = 0.24;
    const phaseOff = hingeSign < 0 ? 0.3 : 1.9;

    if (seqT >= 0.96) {
        // 完全开启畅通：克制稳态翠绿
        sprite = glowGreen;
        dotColor = 'rgba(134, 239, 172, 0.92)';
        glowAlpha = 0.38;
    } else if (seqT > 0.02) {
        // 解锁/扫开/扫回/锁紧动作中：琥珀脉冲
        const blink = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * 7.0 + phaseOff));
        sprite = glowAmber;
        dotColor = `rgba(251, 191, 36, ${(0.35 + 0.63 * blink).toFixed(2)})`;
        glowAlpha = 0.14 + 0.38 * blink;
    } else {
        // 完全锁闭密封：低亮稳态暗红
        sprite = glowRed;
        dotColor = 'rgba(239, 68, 68, 0.78)';
        glowAlpha = 0.22;
    }

    ctx.save();
    ctx.globalAlpha = glowAlpha;
    ctx.drawImage(sprite, ledX - 6.2, ledY - 6.2, 12.4, 12.4);
    ctx.restore();
    ctx.fillStyle = dotColor;
    ctx.beginPath();
    ctx.arc(ledX, ledY, 1.35, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

// =========================================================================
// 5. 导出工厂：生成两扇独立触发、复用 heavy_auto_door 碰撞/视线/光照机制的装甲门
// =========================================================================
function createSingleArmoredDoor(opts) {
    const originX = opts.originX !== undefined ? opts.originX : DEFAULT_ORIGIN_X;
    const originY = opts.originY !== undefined ? opts.originY : DEFAULT_ORIGIN_Y;
    const angle = opts.angle !== undefined ? opts.angle : DEFAULT_ANGLE;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const toWorld = (s, d) => ({
        x: +(originX + s * cosA - d * sinA).toFixed(2),
        y: +(originY + s * sinA + d * cosA).toFixed(2),
    });

    const centerS = opts.centerS;
    const centerD = opts.centerD;
    const hingeSign = opts.hingeSign; // -1 = NW (D-01), +1 = SE (D-02)
    const centerW = toWorld(centerS, centerD);

    const minLocalS = centerS + (hingeSign < 0 ? -HINGE_EXTENT : -STRIKE_EXTENT);
    const maxLocalS = centerS + (hingeSign < 0 ? STRIKE_EXTENT : HINGE_EXTENT);
    const minLocalD = centerD - HALF_DEPTH;
    const maxLocalD = centerD + HALF_DEPTH;

    // 闭合时的物理碰撞、敌人阻挡、视线遮挡与光照遮挡多边形（复用 heavy_auto_door 全套机制）
    const points = [
        toWorld(minLocalS, minLocalD),
        toWorld(maxLocalS, minLocalD),
        toWorld(maxLocalS, maxLocalD),
        toWorld(minLocalS, maxLocalD),
    ];

    // 感应触发线段：沿 54px 净门洞中线，复用 engine.js 中 heavy_auto_door 的线段距离检测 (triggerDist = 80px)
    const halfClear = CLEAR_OPENING_W * 0.5;
    const endA = toWorld(centerS - halfClear, centerD);
    const endB = toWorld(centerS + halfClear, centerD);

    // 精确包围盒（覆盖门框与门扇 90° 扫开区域，用于视口剔除）
    const cullPts = [
        toWorld(minLocalS - 10, minLocalD - 10),
        toWorld(maxLocalS + 10, minLocalD - 10),
        toWorld(maxLocalS + 10, centerD + 72),
        toWorld(minLocalS - 10, centerD + 72),
    ];
    const cullMinX = Math.floor(Math.min(...cullPts.map((p) => p.x)));
    const cullMaxX = Math.ceil(Math.max(...cullPts.map((p) => p.x)));
    const cullMinY = Math.floor(Math.min(...cullPts.map((p) => p.y)));
    const cullMaxY = Math.ceil(Math.max(...cullPts.map((p) => p.y)));

    const polyXs = points.map((p) => p.x);
    const polyYs = points.map((p) => p.y);
    const minX = Math.min(...polyXs);
    const maxX = Math.max(...polyXs);
    const minY = Math.min(...polyYs);
    const maxY = Math.max(...polyYs);

    return {
        id: opts.id,
        code: opts.code,
        // 复用现有 heavy_auto_door 触发/碰撞/视线/光照全套体系，不另造新门逻辑
        type: 'heavy_auto_door',
        isMarineArmoredDoor: true,
        hingeSign: hingeSign,
        cx: centerW.x,
        cy: centerW.y,
        angle: angle,
        topX: endA.x,
        topY: endA.y,
        botX: endB.x,
        botY: endB.y,
        x: minX,
        y: minY,
        w: maxX - minX,
        h: maxY - minY,
        cullMinX: cullMinX,
        cullMaxX: cullMaxX,
        cullMinY: cullMinY,
        cullMaxY: cullMaxY,
        points: points,
        openProgress: 0,      // 门扇实际扫开进度 [0, 1]（驱动 engine/lighting 的 >0.4 通行与视野判定）
        seqT: 0,              // 总时间序列进度 [0, 1]（解锁 -> 锁舌退回/泄压 -> 扫开）
        lockExtend: 1,        // 6 点锁舌伸出度 [0, 1]（1=锁紧，0=退回）
        wheelAngle: 0,        // 圆形手轮角度（弧度；逆时针解锁递减，顺时针锁紧递增）
        ventIntensity: 0,     // 密封泄压瞬间气雾强度
        _lastUpdateMs: 0,
        _prevSeqT: 0,
        noCollision: false,
        label: opts.label,
        displayName: opts.displayName,
        hideLabel: true,

        // 严格按时间驱动的分段联动更新（由 engine.js heavy_auto_door 分支每帧传入 nearEntity、时间戳与门洞占用标志）
        // 有水期（flood 0..11s / high 11..19s / drain 19..32s）：全程锁死（红灯、屏蔽感应、手轮与门扇静止）
        // 干燥期（low 32..48s）：32.00..44.90s 正常独立感应开合；44.90..48.00s 注水前预关闭回锁（门洞有人时防夹悬停，离开后立即闭锁）
        updateDoorByTime: function(nearEntity, nowMs, doorwayOccupied) {
            const dt = this._lastUpdateMs > 0
                ? Math.min(0.05, Math.max(0, (nowMs - this._lastUpdateMs) * 0.001))
                : 0.016;
            this._lastUpdateMs = nowMs;
            this._prevSeqT = this.seqT;

            const waterState = getDrydockWaterState(nowMs * 0.001);
            const isDryUnlocked = (waterState && waterState.phase === 'low')
                && (waterState.cycleT < PRE_FLOOD_CLOSE_START_SEC);
            const wantOpen = isDryUnlocked && !!nearEntity;

            if (wantOpen) {
                this.seqT = Math.min(1.0, this.seqT + dt / OPEN_DURATION_SEC);
            } else if (this.seqT > 0) {
                // 防夹人/防卡死保护：若门当前已可通行 (noCollision=true) 且玩家或敌人正站在门洞/门扇正中，
                // 暂停闭门于安全通行开度 (SAFE_HOLD_SEQ_T) 直至人员离开门洞，绝不夹住、卡死或瞬移角色
                if (doorwayOccupied && this.noCollision) {
                    const holdFloor = Math.min(this.seqT, SAFE_HOLD_SEQ_T);
                    this.seqT = Math.max(holdFloor, this.seqT - dt / CLOSE_DURATION_SEC);
                } else {
                    this.seqT = Math.max(0.0, this.seqT - dt / CLOSE_DURATION_SEC);
                }
            }

            const t = this.seqT;
            const isOpening = this.seqT > this._prevSeqT + 1e-6;

            // 1) 手轮角度：0..0.42 阶段连续逆时针旋转 1.5 圈 (-3π) 解锁（0..0.22 先转破锁，0.18..0.42 驱动连杆退锁舌）
            //    随总时长同步放缓，并施加沉重机械启停阻尼；关闭反序：0.42..0 阶段顺时针转回 0 rad 锁紧
            const wheelT = clamp01(t / DOGS_END);
            const wheelEased = easeHeavyHydraulic(wheelT, 0.24, 0.28);
            this.wheelAngle = -Math.PI * 3.0 * wheelEased;

            // 2) 四周 6 点锁舌：0.18..0.42 随手轮后段转动由 1 退回至 0；关闭时 0.42..0.18 由 0 压紧至 1
            const dogRetractT = clamp01((t - DOGS_START) / (DOGS_END - DOGS_START));
            this.lockExtend = 1.0 - easeHeavyHydraulic(dogRetractT, 0.24, 0.28);

            // 3) 密封先泄压：仅在开启过程穿过 0.34..0.46（锁舌退尽、门扇启缝瞬间）产生泄压微雾
            if (isOpening && t >= SEAL_VENT_START && t <= SEAL_VENT_END) {
                const u = (t - SEAL_VENT_START) / (SEAL_VENT_END - SEAL_VENT_START);
                this.ventIntensity = Math.sin(u * Math.PI);
            } else {
                this.ventIntensity = Math.max(0, this.ventIntensity - dt * 3.0);
            }

            // 4) 门扇绕铰链扫开：仅在锁舌退尽且密封泄压后 (0.42..1.00) 才按重型液压曲线扫开 0..90°
            //    openProgress 严格绑定缓动后的实际扫开角度比例：起步惯性滞留与开角不足 36° (>40%) 前保持挡人挡视线
            const swingT = clamp01((t - SWING_START) / (1.0 - SWING_START));
            this.openProgress = easeHeavyHydraulic(swingT, 0.28, 0.32);
            this.noCollision = (this.openProgress > 0.4);
        },

        draw: function(ctx) {
            drawMarineArmoredDoor(ctx, this);
        },
    };
}

export function getEastDockArmoredDoorsProps(config) {
    const originX = (config && config.originX !== undefined) ? config.originX : DEFAULT_ORIGIN_X;
    const originY = (config && config.originY !== undefined) ? config.originY : DEFAULT_ORIGIN_Y;
    const angle = (config && config.angle !== undefined) ? config.angle : DEFAULT_ANGLE;

    return [
        // D-01: 西北扇（严格位于原占位中心 s=242.0, d=182.5；铰链在西北端，远离小车区）
        createSingleArmoredDoor({
            id: 'east_dock_armored_door_01',
            code: 'D-01',
            centerS: 242.0,
            centerD: 182.5,
            hingeSign: -1,
            originX,
            originY,
            angle,
            label: 'EAST DOCK ARMORED DOOR D-01',
            displayName: 'WATERTIGHT BULKHEAD DOOR D-01',
        }),
        // D-02: 东南扇（严格位于原占位中心 s=558.0, d=182.5；铰链在东南端，远离小车区）
        createSingleArmoredDoor({
            id: 'east_dock_armored_door_02',
            code: 'D-02',
            centerS: 558.0,
            centerD: 182.5,
            hingeSign: 1,
            originX,
            originY,
            angle,
            label: 'EAST DOCK ARMORED DOOR D-02',
            displayName: 'WATERTIGHT BULKHEAD DOOR D-02',
        }),
    ];
}
