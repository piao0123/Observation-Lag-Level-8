// =========================================================================
// Level 8 东侧房间 · 主控室东侧弧形控制台（五联屏主控台）与配套操作员座椅
// 架构：
//   - 贴东侧内圈，屏幕朝西对着圆心，座椅在台西侧 (2634.4, 1168.9)，操作者面朝东：
//       操作者左手 = 北（-theta），正前 = 东（0°），右手 = 南（+theta）。
//   - 几何严格对齐原东侧弧形占位与座椅占位：
//       圆心 (2600.4, 1168.9)，R = 51.0..87.0px，世界角 -55°..+55°（跨度 110°，
//       北边 -55° 与北台共边无接缝，南边 +55° 与南台共边无接缝）。
//   - 材质配色严格锚定停机坪坪面黑铁蓝灰色系（#16202a / #1d2935 / #24323f），
//       以高对比金属各向异性反光带、利落机加工倒角高光棱线与接地暗影与深灰地板、南台浅银不锈钢清晰区分，
//       并保留不均匀铁锈氧化斑、边角油污与露底金属磨痕/划痕。
//   - 五联屏分区与双色区分：
//       * 最左（北）潜艇区整体监控 + 左下潜艇区操作终端：深蓝科技双色
//       * 中间三屏（旋翼机动力转速 / CV-22 线框轮廓图 / 停机坪与起降阶段）：高亮科技绿
//       * 最右（南）列车区整体监控 + 右下列车区操作终端：深蓝科技双色
//   - 潜艇区整体监控与左下操作终端直连真实 48s 干船坞循环（getDrydockWaterState /
//     getLoadingCraneCycleState / getGantryCraneCycleState），零假循环；全链路 shadowBlur = 0，无碰撞。
// =========================================================================

import { getDrydockWaterState } from './level7_test_submarine.js';
import { getGantryCraneCycleState, getLoadingCraneCycleState } from './level7_test_cranes.js';
import { EAST_CONTROL_ROOM_CONSOLES_ROT_DEG } from './level7_test_control_room.js';

const MODULE_START_MS = Date.now();
const DEG2RAD = Math.PI / 180;

// 停机坪黑铁蓝灰做旧金属主体配色板（直取停机坪坪面 #16202a/#1d2935/#24323f 仅微调，靠金属锐利反光与倒角棱线做材质与层次）+ 既有双色屏幕配色板
const EAST_PAL = {
    // 黑铁/蓝钢做旧金属（主色贴齐停机坪坪面 #1d2935，明显深于主控室中深灰地板 #3d444d..#535c67，绝不与南台 #7c8690 不锈钢撞色）
    ssSpec: '#9cb4c9',
    ssHi: '#3d5063',
    ssMid: '#263544',
    ssBase: '#1d2935',
    ssDark: '#16202a',
    ssDeep: '#0f1720',
    ssTarnish: 'rgba(96, 56, 32, 0.36)',
    ssOxide: 'rgba(10, 14, 20, 0.50)',
    ssGrime: 'rgba(7, 10, 15, 0.54)',
    ssBrushHi: 'rgba(150, 180, 208, 0.14)',
    ssBrushLo: 'rgba(6, 10, 15, 0.28)',
    steelHi: '#51677c',
    steelMid: '#293847',
    steelDark: '#121a23',
    deckHi: '#283747',
    deckBase: '#1b2733',
    deckDark: '#131c25',
    ink: '#070b10',
    rubber: '#1d2229',

    // 1) 深蓝科技双色（左右两翼整体监控大屏 SUB_OVR/RAIL_OVR + 下方双操作终端小屏 SUB_TERM/RAIL_TERM，
    //    直取参考图 UI 框体深蓝 #061138..#0b205c 沉底 + 框体亮浅蓝 #47a6ff/#7ecbff/#d6efff 显内容，避开更深背景色与偏青亮蓝）
    retroBg: '#061138',
    retroBgSoft: '#0b205c',
    retroDim: 'rgba(31, 93, 181, 0.26)',
    retroMid: '#1f5db5',
    retroMain: '#47a6ff',
    retroBright: '#7ecbff',
    retroHot: '#d6efff',

    // 2) 高亮科技绿（中间三块旋翼机监控屏及 CV-22 线图，直取左上血条 .bar-inner 与 L1-6 默认 UI 同款原色 #00FF66，避开 L7/8 #10b981 蓝绿）
    mfdBg: '#020a05',
    mfdBgSoft: '#061c0e',
    mfdGrid: 'rgba(0, 255, 102, 0.12)',
    mfdMid: '#00b84a',
    mfdMain: '#00FF66',
    mfdHi: '#33ff85',
    mfdPeak: '#99ffc2',

    // 既有硬件非屏幕控件（旋钮指针/掌纹仪保持原状不动）
    techCyan: '#5eead4',
    techHot: '#ccfbf1',

    // 硬件警示与状态灯
    sigAmber: '#fbbf24',
    sigRed: '#f87171',
    ledGreen: '#22c55e',
    ledGreenDim: '#14532d',
    ledTeal: '#2dd4bf',
    ledAmber: '#f59e0b',
    ledAmberDim: '#78350f',
    ledRed: '#ef4444',
    ledRedDim: '#5c1414',
};

export const EAST_CURVED_CONSOLE_SPEC = {
    crCx: 2600.4,
    crCy: 1168.9,
    rIn: 51.0,
    rOut: 87.0,
    halfAngleDeg: 55.0,     // 旋转 +90° + (-6.82°) 后对应世界 -61.82°..+48.18°（与北/南两台严丝合缝共边）
    rotDeg: EAST_CONTROL_ROOM_CONSOLES_ROT_DEG,
    seatDist: 34.0,         // 座椅中心距圆心 34.0px（随整体同步绕圆心旋转）
    seatWidth: 21.2,
    seatDepth: 19.0,
};

// 局部极坐标（在已旋转 +90° 的操作者局部坐标系内：theta=0 指向正东，-theta=北/左手，+theta=南/右手）
function polarPt(r, thetaRad) {
    return {
        x: Math.sin(thetaRad) * r,
        y: -Math.cos(thetaRad) * r,
    };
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

function traceSectorRing(ctx, rIn, rOut, aStart, aEnd) {
    ctx.beginPath();
    ctx.arc(0, 0, rOut, aStart, aEnd, false);
    ctx.arc(0, 0, rIn, aEnd, aStart, true);
    ctx.closePath();
}

// 五联屏沿弧排布（全部严丝合缝落在 r=69.1..85.6, theta=-51.7°..+51.7° 内，无重叠不越界）
const EAST_MONITORS = [
    { id: 'SUB_OVR',  style: 'retro', thetaDeg: -42.5, r: 76.2, w: 24.6, h: 14.2, scrW: 21.2, scrH: 10.6, tag: 'SUB-Z' },
    { id: 'V22_RPM',  style: 'tech',  thetaDeg: -21.2, r: 76.6, w: 24.8, h: 14.4, scrW: 21.4, scrH: 10.8, tag: 'V22-E' },
    { id: 'V22_WIRE', style: 'tech',  thetaDeg:   0.0, r: 77.0, w: 27.6, h: 15.0, scrW: 24.2, scrH: 11.4, tag: 'CV-22' },
    { id: 'V22_PAD',  style: 'tech',  thetaDeg:  21.2, r: 76.6, w: 24.8, h: 14.4, scrW: 21.4, scrH: 10.8, tag: 'PAD01' },
    { id: 'RAIL_OVR', style: 'retro', thetaDeg:  42.5, r: 76.2, w: 24.6, h: 14.2, scrW: 21.2, scrH: 10.6, tag: 'RL-Z'  },
];

// 左右两翼下方独立操作终端（结构一致，分别对应潜艇区与列车区操作）
const WING_TERMINALS = [
    { id: 'SUB_TERM',  thetaDeg: -41.8, r: 60.6, w: 18.4, h: 11.4, scrW: 11.8, scrH: 8.2, title: 'SUB-OP' },
    { id: 'RAIL_TERM', thetaDeg:  41.8, r: 60.6, w: 18.4, h: 11.4, scrW: 11.8, scrH: 8.2, title: 'RL-OP'  },
];

// -------------------------------------------------------------------------
// 1. 静态部分绘制（在旋转 +90° 的操作者局部坐标系下 2× 超采样烘焙）
// -------------------------------------------------------------------------
function drawEastConsoleStatic(ctx) {
    const { rIn, rOut, halfAngleDeg, seatDist } = EAST_CURVED_CONSOLE_SPEC;
    const aStart = -Math.PI * 0.5 - halfAngleDeg * DEG2RAD; // 局部 -145°（世界 -55°，与北台共边）
    const aEnd = -Math.PI * 0.5 + halfAngleDeg * DEG2RAD;   // 局部 -35°（世界 +55°，与南台共边）
    const P = EAST_PAL;

    // === 1A. 双层接地接触暗影（零 shadowBlur，深黑铁台体稳重压在防滑钢板地板上） ===
    ctx.save();
    traceSectorRing(ctx, rIn - 4.0, rOut + 1.0, aStart - 0.009, aEnd + 0.009);
    ctx.fillStyle = 'rgba(3, 5, 9, 0.24)';
    ctx.fill();
    traceSectorRing(ctx, rIn - 2.3, rOut + 0.75, aStart - 0.006, aEnd + 0.006);
    ctx.fillStyle = 'rgba(3, 5, 9, 0.64)';
    ctx.fill();
    ctx.restore();

    // === 1B. 弧形黑铁蓝钢底盘外壳（直取停机坪坪面黑铁蓝灰 + 高对比各向异性金属反射曲线） ===
    traceSectorRing(ctx, rIn, rOut, aStart, aEnd);
    const hullGrad = ctx.createLinearGradient(-74, -88, 74, -30);
    hullGrad.addColorStop(0.00, '#131c26');
    hullGrad.addColorStop(0.18, P.ssBase);     // #1d2935 停机坪主色
    hullGrad.addColorStop(0.34, '#2c3d4f');    // 金属受光肩部
    hullGrad.addColorStop(0.415, '#4e6478');   // 窄而利落的冷金属高光脊
    hullGrad.addColorStop(0.47, '#22303e');    // 高光后急坠暗面（真实金属特征，去橡皮泥感）
    hullGrad.addColorStop(0.64, P.ssDark);     // #16202a 深反光暗谷
    hullGrad.addColorStop(0.79, '#273645');    // 二次环境微反光带
    hullGrad.addColorStop(0.91, '#18232e');
    hullGrad.addColorStop(1.00, '#111922');
    ctx.fillStyle = hullGrad;
    ctx.fill();
    ctx.strokeStyle = P.ink;
    ctx.lineWidth = 1.45;
    ctx.stroke();

    // 底盘外壳金属光影、机加工倒角棱线与旧化层
    ctx.save();
    traceSectorRing(ctx, rIn + 0.5, rOut - 0.5, aStart + 0.004, aEnd - 0.004);
    ctx.clip();

    // 径向折面明暗（内沿与外沿金属折角压暗，中脊微抬）
    const hullRadGrad = ctx.createRadialGradient(0, 0, rIn, 0, 0, rOut);
    hullRadGrad.addColorStop(0.00, 'rgba(6, 10, 15, 0.44)');
    hullRadGrad.addColorStop(0.08, 'rgba(156, 186, 212, 0.14)');
    hullRadGrad.addColorStop(0.20, 'rgba(8, 12, 18, 0.06)');
    hullRadGrad.addColorStop(0.86, 'rgba(8, 12, 18, 0.18)');
    hullRadGrad.addColorStop(1.00, 'rgba(5, 8, 13, 0.48)');
    ctx.fillStyle = hullRadGrad;
    ctx.fillRect(-90, -92, 180, 70);

    // 窄而锐利的斜向各向异性金属高光带（不糊成一片雾）
    const hullSpecBand = ctx.createLinearGradient(-56, -86, 48, -32);
    hullSpecBand.addColorStop(0.00, 'rgba(176, 204, 228, 0)');
    hullSpecBand.addColorStop(0.37, 'rgba(176, 204, 228, 0.03)');
    hullSpecBand.addColorStop(0.43, 'rgba(186, 214, 238, 0.24)');
    hullSpecBand.addColorStop(0.46, 'rgba(210, 232, 248, 0.16)');
    hullSpecBand.addColorStop(0.51, 'rgba(176, 204, 228, 0)');
    hullSpecBand.addColorStop(0.74, 'rgba(164, 194, 220, 0)');
    hullSpecBand.addColorStop(0.80, 'rgba(164, 194, 220, 0.12)');
    hullSpecBand.addColorStop(0.86, 'rgba(164, 194, 220, 0)');
    hullSpecBand.addColorStop(1.00, 'rgba(164, 194, 220, 0)');
    ctx.fillStyle = hullSpecBand;
    ctx.fillRect(-90, -92, 180, 70);

    // 细密冷金属同心微拉丝（暗纹 + 细亮丝交替）
    for (let rr = rIn + 1.2; rr <= rOut - 1.2; rr += 1.55) {
        if (rr > 53.3 && rr < 83.6) continue;
        ctx.strokeStyle = (Math.round(rr * 2) % 2 === 0) ? P.ssBrushHi : P.ssBrushLo;
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        ctx.arc(0, 0, rr, aStart + 0.008, aEnd - 0.008);
        ctx.stroke();
    }

    // 机加工外缘与内缘锐利倒角高光（明暗渐变调制，受光段锋利泛银、背光段沉入暗蓝钢，紧贴深暗倒角槽）
    const outBevelGrad = ctx.createLinearGradient(-72, -88, 72, -32);
    outBevelGrad.addColorStop(0.0, 'rgba(74, 98, 120, 0.30)');
    outBevelGrad.addColorStop(0.42, 'rgba(154, 182, 208, 0.68)');
    outBevelGrad.addColorStop(0.68, 'rgba(94, 120, 144, 0.34)');
    outBevelGrad.addColorStop(1.0, 'rgba(66, 88, 108, 0.26)');
    ctx.strokeStyle = outBevelGrad;
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.arc(0, 0, rOut - 0.9, aStart + 0.01, aEnd - 0.01);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(5, 8, 12, 0.78)';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.arc(0, 0, rOut - 1.7, aStart + 0.012, aEnd - 0.012);
    ctx.stroke();

    const inBevelGrad = ctx.createLinearGradient(-56, -54, 56, -26);
    inBevelGrad.addColorStop(0.0, 'rgba(86, 112, 136, 0.34)');
    inBevelGrad.addColorStop(0.40, 'rgba(176, 202, 224, 0.80)');
    inBevelGrad.addColorStop(0.66, 'rgba(104, 130, 154, 0.42)');
    inBevelGrad.addColorStop(1.0, 'rgba(76, 98, 120, 0.30)');
    ctx.strokeStyle = inBevelGrad;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(0, 0, rIn + 0.85, aStart + 0.01, aEnd - 0.01);
    ctx.stroke();

    // 紧贴内缘高光内侧的深暗折边槽（亮暗并置，直接出冷硬钢板倒角感）
    ctx.strokeStyle = 'rgba(5, 8, 12, 0.84)';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.arc(0, 0, rIn + 1.65, aStart + 0.012, aEnd - 0.012);
    ctx.stroke();

    // 边框不均匀哑光锈蚀暗斑与边角积灰（与光滑金属反光带形成粗细质感对比）
    const rimWear = [
        { deg: -50.2, r: 72.0, rx: 6.8, ry: 3.4, col: P.ssTarnish },
        { deg: -44.5, r: 52.3, rx: 6.8, ry: 2.1, col: P.ssGrime },
        { deg: -31.0, r: 85.4, rx: 8.2, ry: 2.1, col: P.ssOxide },
        { deg: -11.5, r: 85.5, rx: 7.0, ry: 1.9, col: P.ssTarnish },
        { deg:  14.2, r: 85.3, rx: 8.0, ry: 2.2, col: P.ssTarnish },
        { deg:  35.5, r: 85.2, rx: 7.2, ry: 2.1, col: P.ssOxide },
        { deg:  50.5, r: 68.5, rx: 6.6, ry: 3.2, col: P.ssOxide },
        { deg:  43.0, r: 52.4, rx: 6.6, ry: 2.2, col: P.ssGrime },
        { deg:  22.5, r: 52.2, rx: 6.0, ry: 1.9, col: P.ssGrime },
    ];
    for (const wm of rimWear) {
        const pt = polarPt(wm.r, wm.deg * DEG2RAD);
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(wm.deg * DEG2RAD);
        const rg = ctx.createRadialGradient(0, 0, 0.5, 0, 0, wm.rx);
        rg.addColorStop(0.0, wm.col);
        rg.addColorStop(1.0, 'rgba(14, 18, 24, 0)');
        ctx.scale(1.0, wm.ry / wm.rx);
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(0, 0, wm.rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    // 常接触前沿与棱角磨掉暗漆露出底层的冷银钢磨痕（金属掉漆露铁感）
    [
        { deg: -38.0, r: 51.8, rx: 2.8, ry: 0.80 },
        { deg:  -6.5, r: 51.8, rx: 3.2, ry: 0.85 },
        { deg:  19.5, r: 51.8, rx: 2.9, ry: 0.80 },
        { deg: -51.8, r: 53.6, rx: 1.8, ry: 0.60 },
        { deg:  51.8, r: 53.6, rx: 1.7, ry: 0.60 },
    ].forEach((rub) => {
        const pt = polarPt(rub.r, rub.deg * DEG2RAD);
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(rub.deg * DEG2RAD);
        ctx.fillStyle = 'rgba(148, 174, 198, 0.52)';
        ctx.beginPath();
        ctx.ellipse(0, 0, rub.rx, rub.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(208, 226, 240, 0.62)';
        ctx.beginPath();
        ctx.ellipse(0, -0.15, rub.rx * 0.58, rub.ry * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    });
    ctx.restore();

    // === 1C. 内嵌黑铁蓝钢操作面板（各向异性金属反射 + 利落凹槽倒角 + 氧化油污与露钢划痕） ===
    const deckRIn = 53.2;
    const deckROut = 83.8;
    const deckPad = 1.6 * DEG2RAD;
    traceSectorRing(ctx, deckRIn, deckROut, aStart + deckPad, aEnd - deckPad);
    const deckGrad = ctx.createLinearGradient(-68, -84, 68, -36);
    deckGrad.addColorStop(0.00, P.deckDark);   // #131c25
    deckGrad.addColorStop(0.20, P.deckBase);   // #1b2733 贴齐停机坪黑铁蓝灰
    deckGrad.addColorStop(0.36, '#2d3f51');    // 金属亮肩
    deckGrad.addColorStop(0.43, '#455b70');    // 窄金属反光脊
    deckGrad.addColorStop(0.49, '#202d3a');    // 急坠暗面
    deckGrad.addColorStop(0.66, '#15202b');    // 深反光暗谷
    deckGrad.addColorStop(0.81, '#253443');    // 次级金属回光
    deckGrad.addColorStop(1.00, P.deckDark);
    ctx.fillStyle = deckGrad;
    ctx.fill();
    ctx.strokeStyle = P.ink;
    ctx.lineWidth = 1.15;
    ctx.stroke();

    ctx.save();
    traceSectorRing(ctx, deckRIn + 0.4, deckROut - 0.4, aStart + deckPad + 0.004, aEnd - deckPad - 0.004);
    ctx.clip();

    // 面板窄带斜向金属微反光（与外框金属扫带连贯呼应）
    const deckSheen = ctx.createLinearGradient(-46, -82, 44, -38);
    deckSheen.addColorStop(0.00, 'rgba(176, 204, 228, 0)');
    deckSheen.addColorStop(0.39, 'rgba(176, 204, 228, 0.03)');
    deckSheen.addColorStop(0.45, 'rgba(186, 214, 238, 0.18)');
    deckSheen.addColorStop(0.51, 'rgba(176, 204, 228, 0)');
    deckSheen.addColorStop(1.00, 'rgba(176, 204, 228, 0)');
    ctx.fillStyle = deckSheen;
    ctx.fillRect(-86, -88, 172, 62);

    // 细密金属同心拉丝纹
    for (let rr = deckRIn + 1.2; rr < deckROut - 0.8; rr += 1.65) {
        const isHi = Math.floor(rr * 1.3) % 2 === 0;
        ctx.strokeStyle = isHi ? P.ssBrushHi : P.ssBrushLo;
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        ctx.arc(0, 0, rr, aStart + deckPad, aEnd - deckPad);
        ctx.stroke();
    }

    // 面板不均匀铁锈氧化暗斑、常触手油污渍与边角积灰（克制范围，不盖死金属高光脊）
    const deckAging = [
        { deg: -47.5, r: 67.8, rx: 9.6, ry: 4.8, col: 'rgba(96, 56, 32, 0.36)' },
        { deg: -36.0, r: 56.8, rx: 8.2, ry: 3.5, col: 'rgba(9, 13, 19, 0.46)' },
        { deg: -25.5, r: 67.2, rx: 9.0, ry: 4.4, col: 'rgba(88, 54, 32, 0.30)' },
        { deg: -14.0, r: 57.5, rx: 7.8, ry: 3.4, col: 'rgba(9, 13, 19, 0.42)' },
        { deg:   4.5, r: 67.6, rx: 9.8, ry: 4.2, col: 'rgba(92, 56, 32, 0.32)' },
        { deg:  16.5, r: 57.8, rx: 8.2, ry: 3.5, col: 'rgba(8, 12, 18, 0.46)' },
        { deg:  28.5, r: 67.4, rx: 9.2, ry: 4.4, col: 'rgba(90, 54, 32, 0.34)' },
        { deg:  45.5, r: 67.5, rx: 9.4, ry: 4.6, col: 'rgba(96, 56, 32, 0.36)' },
        { deg:  -1.5, r: 55.2, rx: 8.0, ry: 2.4, col: 'rgba(8, 11, 16, 0.44)' },
        { deg: -50.2, r: 81.5, rx: 7.6, ry: 3.0, col: 'rgba(7, 10, 15, 0.54)' },
        { deg:  50.2, r: 81.5, rx: 7.6, ry: 3.0, col: 'rgba(7, 10, 15, 0.54)' },
    ];
    for (const da of deckAging) {
        const pt = polarPt(da.r, da.deg * DEG2RAD);
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(da.deg * DEG2RAD);
        const ag = ctx.createRadialGradient(0, 0, 0.6, 0, 0, da.rx);
        ag.addColorStop(0.0, da.col);
        ag.addColorStop(0.55, da.col.replace(/[\d.]+\)$/, '0.16)'));
        ag.addColorStop(1.0, 'rgba(12, 16, 22, 0)');
        ctx.scale(1.0, da.ry / da.rx);
        ctx.fillStyle = ag;
        ctx.beginPath();
        ctx.arc(0, 0, da.rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    // 内外沿凹台台阶阴影与冷钢受光唇线（立体金属嵌入式台面）
    ctx.strokeStyle = 'rgba(5, 8, 12, 0.78)';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.arc(0, 0, deckROut - 0.9, aStart + deckPad, aEnd - deckPad);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(5, 8, 12, 0.68)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, deckRIn + 0.85, aStart + deckPad, aEnd - deckPad);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(150, 178, 204, 0.52)';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.arc(0, 0, deckRIn + 1.85, aStart + deckPad + 0.01, aEnd - deckPad - 0.01);
    ctx.stroke();

    // 常触区锐利露钢划痕（深暗划沟 + 锐利露底亮钢丝）
    const scratches = [
        { deg: -44.0, r: 66.8, len: 5.8, rot:  0.34 },
        { deg: -26.5, r: 55.4, len: 5.2, rot: -0.22 },
        { deg:  -9.5, r: 67.2, len: 6.4, rot: -0.18 },
        { deg:   8.5, r: 55.2, len: 5.0, rot:  0.25 },
        { deg:  24.2, r: 66.5, len: 5.6, rot:  0.48 },
        { deg:  41.0, r: 67.0, len: 5.4, rot: -0.32 },
    ];
    for (const sc of scratches) {
        const pt = polarPt(sc.r, sc.deg * DEG2RAD);
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(sc.deg * DEG2RAD + sc.rot);
        ctx.strokeStyle = 'rgba(5, 8, 13, 0.86)';
        ctx.lineWidth = 0.58;
        ctx.beginPath();
        ctx.moveTo(-sc.len * 0.5, 0);
        ctx.lineTo(sc.len * 0.5, 0);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(168, 196, 220, 0.66)';
        ctx.lineWidth = 0.45;
        ctx.beginPath();
        ctx.moveTo(-sc.len * 0.5, 0.44);
        ctx.lineTo(sc.len * 0.5, 0.44);
        ctx.stroke();
        ctx.restore();
    }
    ctx.restore();

    // 台面五区机加工结构拼缝（深黑缝槽 + 紧贴一侧的冷金属倒角高光棱）
    [-31.5, -12.2, 12.2, 31.5].forEach((dDeg) => {
        const rad = dDeg * DEG2RAD;
        const isMajor = Math.abs(dDeg) > 25;
        const p0 = polarPt(deckRIn + 0.5, rad);
        const p1 = polarPt(isMajor ? 83.2 : 67.6, rad);
        ctx.strokeStyle = 'rgba(6, 9, 14, 0.94)';
        ctx.lineWidth = isMajor ? 1.35 : 1.1;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();

        const p0h = polarPt(deckRIn + 0.5, rad + 0.0085);
        const p1h = polarPt(isMajor ? 83.0 : 67.4, rad + 0.0085);
        ctx.strokeStyle = 'rgba(154, 184, 210, 0.64)';
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        ctx.moveTo(p0h.x, p0h.y);
        ctx.lineTo(p1h.x, p1h.y);
        ctx.stroke();
    });

    // === 1D. 后缘散热百叶孔 + 三束穿墙铠装线缆 + 侧缘螺栓 + 中央橡胶防滑腕托 ===
    [-46.5, 0.0, 46.5].forEach((vDeg) => {
        const rad = vDeg * DEG2RAD;
        const p = polarPt(85.2, rad);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(rad);
        ctx.fillStyle = '#0e1115';
        ctx.fillRect(-4.4, -1.1, 8.8, 2.2);
        ctx.strokeStyle = P.ssHi;
        ctx.lineWidth = 0.5;
        ctx.strokeRect(-4.4, -1.1, 8.8, 2.2);
        ctx.fillStyle = '#384049';
        for (let vx = -3.2; vx <= 3.2; vx += 1.6) {
            ctx.fillRect(vx - 0.32, -0.75, 0.64, 1.5);
        }
        ctx.restore();
    });

    [-31.5, -10.8, 10.8, 31.5].forEach((cDeg) => {
        const rad = cDeg * DEG2RAD;
        const p = polarPt(85.0, rad);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(rad);
        ctx.fillStyle = P.ssMid;
        ctx.fillRect(-2.6, -1.7, 5.2, 1.6);
        ctx.strokeStyle = P.ink;
        ctx.lineWidth = 0.55;
        ctx.strokeRect(-2.6, -1.7, 5.2, 1.6);
        [-1.1, 1.1].forEach((cxOff) => {
            ctx.strokeStyle = '#13161b';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(cxOff, -0.1);
            ctx.lineTo(cxOff, 2.1);
            ctx.stroke();
            ctx.strokeStyle = '#535e6b';
            ctx.lineWidth = 0.5;
            ctx.beginPath();
            ctx.moveTo(cxOff - 0.25, 0.1);
            ctx.lineTo(cxOff - 0.25, 1.9);
            ctx.stroke();
        });
        ctx.restore();
    });

    [-53.6, 53.6].forEach((eDeg) => {
        const rad = eDeg * DEG2RAD;
        [54.2, 68.5, 84.8].forEach((rr) => {
            const rp = polarPt(rr, rad);
            ctx.fillStyle = P.steelHi;
            ctx.beginPath();
            ctx.arc(rp.x, rp.y, 0.95, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = P.ink;
            ctx.lineWidth = 0.5;
            ctx.stroke();
            ctx.fillStyle = P.ssSpec;
            ctx.beginPath();
            ctx.arc(rp.x - 0.25, rp.y - 0.25, 0.32, 0, Math.PI * 2);
            ctx.fill();
        });
    });

    // 前缘中央橡胶防滑腕托（正对键盘与西侧操作员座椅）
    const wristHalf = 10.6 * DEG2RAD;
    traceSectorRing(ctx, rIn + 0.5, rIn + 2.9, -Math.PI * 0.5 - wristHalf, -Math.PI * 0.5 + wristHalf);
    ctx.fillStyle = P.rubber;
    ctx.fill();
    ctx.strokeStyle = '#48515c';
    ctx.lineWidth = 0.65;
    ctx.stroke();

    // === 1E. 五联屏静态本体（4 处铰接钢质联接卡扣 + 5 台旧不锈钢外壳 + 双套绿屏静图） ===
    [-31.8, -10.8, 10.8, 31.8].forEach((jDeg) => {
        const rad = jDeg * DEG2RAD;
        const p = polarPt(76.4, rad);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(rad);
        ctx.fillStyle = P.steelDark;
        ctx.fillRect(-2.1, -3.4, 4.2, 6.8);
        ctx.strokeStyle = P.ink;
        ctx.lineWidth = 0.65;
        ctx.strokeRect(-2.1, -3.4, 4.2, 6.8);
        ctx.fillStyle = P.ssHi;
        ctx.fillRect(-1.2, -1.5, 2.4, 0.8);
        ctx.fillRect(-1.2,  0.7, 2.4, 0.8);
        ctx.restore();
    });

    for (const m of EAST_MONITORS) {
        const rad = m.thetaDeg * DEG2RAD;
        const p = polarPt(m.r, rad);
        const isTech = m.style === 'tech';

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(rad);

        // 底座暗影
        ctx.fillStyle = 'rgba(7, 9, 12, 0.55)';
        traceRoundRect(ctx, -m.w * 0.5 - 0.55, -m.h * 0.5 + 0.75, m.w + 1.1, m.h + 0.95, 1.9);
        ctx.fill();

        // 黑铁蓝钢机加工显示器外壳（高对比金属折面光影）
        const bezelGrad = ctx.createLinearGradient(-m.w * 0.45, -m.h * 0.5, m.w * 0.45, m.h * 0.5);
        bezelGrad.addColorStop(0.00, '#445a6e');
        bezelGrad.addColorStop(0.24, '#2a3a4a');
        bezelGrad.addColorStop(0.56, P.ssBase);
        bezelGrad.addColorStop(0.84, P.ssDark);
        bezelGrad.addColorStop(1.00, P.ssDeep);
        traceRoundRect(ctx, -m.w * 0.5, -m.h * 0.5, m.w, m.h, 1.7);
        ctx.fillStyle = bezelGrad;
        ctx.fill();
        ctx.strokeStyle = P.ink;
        ctx.lineWidth = 0.98;
        ctx.stroke();

        // 外壳锐利冷金属上沿/左沿倒角高光棱线 + 局部铁锈暗痕 + 四角亮钢小螺钉
        ctx.strokeStyle = 'rgba(172, 200, 224, 0.76)';
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        ctx.moveTo(-m.w * 0.5 + 1.5, -m.h * 0.5 + 0.62);
        ctx.lineTo(m.w * 0.5 - 1.5, -m.h * 0.5 + 0.62);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(136, 166, 194, 0.36)';
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        ctx.moveTo(-m.w * 0.5 + 0.65, -m.h * 0.5 + 1.6);
        ctx.lineTo(-m.w * 0.5 + 0.65, m.h * 0.5 - 1.6);
        ctx.stroke();

        ctx.fillStyle = 'rgba(96, 56, 32, 0.34)';
        ctx.fillRect(-m.w * 0.5 + 1.0, m.h * 0.5 - 1.8, m.w * 0.44, 1.3);
        ctx.fillStyle = 'rgba(8, 12, 18, 0.42)';
        ctx.fillRect(m.w * 0.5 - 4.8, -m.h * 0.5 + 0.8, 3.8, 1.3);

        ctx.fillStyle = P.ssSpec;
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => {
            ctx.fillRect(sx * (m.w * 0.5 - 1.35) - 0.38, sy * (m.h * 0.5 - 1.25) - 0.38, 0.76, 0.76);
        });

        // 内凹黑色护框
        traceRoundRect(ctx, -m.scrW * 0.5 - 0.65, -m.scrH * 0.5 - 0.45, m.scrW + 1.3, m.scrH + 0.9, 1.0);
        ctx.fillStyle = '#070b0a';
        ctx.fill();

        // 屏幕玻璃基底：两翼复古正磷光暗绿 vs 中间三屏现代航电 MFD 亮正绿（同正绿色相，明度/饱和度分层）
        traceRoundRect(ctx, -m.scrW * 0.5, -m.scrH * 0.5, m.scrW, m.scrH, 0.75);
        const scrGrad = ctx.createRadialGradient(0, 0, 1.0, 0, 0, m.scrW * 0.65);
        if (isTech) {
            scrGrad.addColorStop(0.0, P.mfdBgSoft);
            scrGrad.addColorStop(1.0, P.mfdBg);
        } else {
            scrGrad.addColorStop(0.0, P.retroBgSoft);
            scrGrad.addColorStop(1.0, P.retroBg);
        }
        ctx.fillStyle = scrGrad;
        ctx.fill();
        ctx.strokeStyle = isTech ? 'rgba(0, 255, 102, 0.70)' : 'rgba(71, 166, 255, 0.56)';
        ctx.lineWidth = 0.55;
        ctx.stroke();

        // 背景底纹区分：两翼深蓝屏横向细扫描微纹；中间三块旋翼机绿屏细微战术坐标格
        if (isTech) {
            ctx.strokeStyle = P.mfdGrid;
            ctx.lineWidth = 0.4;
            for (let gx = -m.scrW * 0.5 + 3.0; gx < m.scrW * 0.5 - 1.0; gx += 3.2) {
                ctx.beginPath();
                ctx.moveTo(gx, -m.scrH * 0.5 + 0.6);
                ctx.lineTo(gx, m.scrH * 0.5 - 0.6);
                ctx.stroke();
            }
            for (let gy = -m.scrH * 0.5 + 2.4; gy < m.scrH * 0.5 - 0.8; gy += 2.6) {
                ctx.beginPath();
                ctx.moveTo(-m.scrW * 0.5 + 0.6, gy);
                ctx.lineTo(m.scrW * 0.5 - 0.6, gy);
                ctx.stroke();
            }
        } else {
            ctx.strokeStyle = 'rgba(71, 166, 255, 0.05)';
            ctx.lineWidth = 0.45;
            for (let sy = -m.scrH * 0.5 + 1.4; sy < m.scrH * 0.5 - 0.5; sy += 1.9) {
                ctx.beginPath();
                ctx.moveTo(-m.scrW * 0.5 + 0.6, sy);
                ctx.lineTo(m.scrW * 0.5 - 0.6, sy);
                ctx.stroke();
            }
        }

        // 各屏独立静态框架底图
        if (m.id === 'SUB_OVR' || m.id === 'RAIL_OVR') {
            // 两翼全区整体态势总览框架（深蓝沉底 + 亮浅蓝标题/框线/进度槽）
            ctx.font = 'bold 3.1px monospace';
            ctx.fillStyle = P.retroBright;
            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
            ctx.fillText(m.tag, -m.scrW * 0.5 + 1.0, -m.scrH * 0.5 + 0.7);

            ctx.strokeStyle = 'rgba(71, 166, 255, 0.42)';
            ctx.lineWidth = 0.45;
            ctx.beginPath();
            ctx.moveTo(-m.scrW * 0.5 + 0.9, -1.7);
            ctx.lineTo(m.scrW * 0.5 - 0.9, -1.7);
            ctx.stroke();

            // 4 个关键子系统在线/离线静框（2×2 矩阵）
            const labels = m.id === 'SUB_OVR'
                ? ['DK', 'CR', 'DR', 'SB']
                : ['PW', 'SG', 'PL', 'LG'];
            ctx.font = 'bold 2.35px monospace';
            ctx.textBaseline = 'middle';
            for (let k = 0; k < 4; k++) {
                const col = k % 2;
                const row = Math.floor(k / 2);
                const bx = -9.4 + col * 9.6;
                const by = -1.2 + row * 2.15;
                ctx.strokeStyle = 'rgba(71, 166, 255, 0.44)';
                ctx.lineWidth = 0.42;
                ctx.strokeRect(bx, by, 8.9, 1.75);
                ctx.fillStyle = P.retroHot;
                ctx.textAlign = 'left';
                ctx.fillText(labels[k], bx + 0.8, by + 0.95);
            }

            // 底部总体进度条静框（4 段刻度）
            ctx.strokeStyle = 'rgba(71, 166, 255, 0.50)';
            ctx.lineWidth = 0.45;
            ctx.strokeRect(-9.4, 3.2, 18.8, 1.35);
            for (let tk = 1; tk < 4; tk++) {
                const tx = -9.4 + tk * 4.7;
                ctx.beginPath();
                ctx.moveTo(tx, 3.2);
                ctx.lineTo(tx, 4.55);
                ctx.stroke();
            }
        } else if (m.id === 'V22_RPM') {
            // 中左屏：旋翼机双发转速、扭矩与机体系统遥测框架
            ctx.font = 'bold 3.0px monospace';
            ctx.fillStyle = P.mfdHi;
            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
            ctx.fillText('RPM', -m.scrW * 0.5 + 1.0, -m.scrH * 0.5 + 0.7);

            // 左右两根竖直旋翼转速柱槽（L / R）
            ctx.strokeStyle = 'rgba(0, 255, 102, 0.64)';
            ctx.lineWidth = 0.45;
            ctx.strokeRect(-9.2, -1.6, 2.7, 6.2);
            ctx.strokeRect(-5.6, -1.6, 2.7, 6.2);
            // 刻度线
            ctx.strokeStyle = 'rgba(0, 255, 102, 0.44)';
            for (let ky = -0.4; ky <= 3.6; ky += 1.5) {
                ctx.beginPath();
                ctx.moveTo(-9.2, ky);
                ctx.lineTo(-6.5, ky);
                ctx.moveTo(-5.6, ky);
                ctx.lineTo(-2.9, ky);
                ctx.stroke();
            }
            // 右侧 3 条横向遥测参数槽（TRQ / HYD / APU）
            const sysTags = ['TQ', 'HY', 'AP'];
            ctx.font = 'bold 2.3px monospace';
            ctx.fillStyle = 'rgba(51, 255, 133, 0.94)';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            for (let si = 0; si < 3; si++) {
                const sy = -1.1 + si * 2.15;
                ctx.fillText(sysTags[si], -1.8, sy + 0.65);
                ctx.strokeStyle = 'rgba(0, 255, 102, 0.54)';
                ctx.strokeRect(1.8, sy, 7.8, 1.35);
            }
        } else if (m.id === 'V22_WIRE') {
            // 中央主屏：CV-22 倾转旋翼机俯视线框轮廓图（监控界面自带状态标注框）
            // 四个战术角标
            const x0 = -m.scrW * 0.5 + 0.9;
            const y0 = -m.scrH * 0.5 + 0.8;
            const sw = m.scrW - 1.8;
            const sh = m.scrH - 1.6;
            ctx.strokeStyle = 'rgba(0, 255, 102, 0.64)';
            ctx.lineWidth = 0.5;
            const cL = 1.8;
            [
                [x0, y0, 1, 1],
                [x0 + sw, y0, -1, 1],
                [x0, y0 + sh, 1, -1],
                [x0 + sw, y0 + sh, -1, -1],
            ].forEach(([cx, cy, dx, dy]) => {
                ctx.beginPath();
                ctx.moveTo(cx + dx * cL, cy);
                ctx.lineTo(cx, cy);
                ctx.lineTo(cx, cy + dy * cL);
                ctx.stroke();
            });

            // 左上机型微标
            ctx.font = 'bold 2.75px monospace';
            ctx.fillStyle = P.mfdHi;
            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
            ctx.fillText('CV22', x0 + 0.6, y0 + 0.35);

            // --- CV-22 俯视线框主体（机头朝上 -y，双翼展水平，翼尖双旋翼短舱 + 双尾垂尾） ---
            ctx.save();
            ctx.translate(0, 0.25);

            // 1) 主机翼线框（平直高上单翼）
            ctx.strokeStyle = P.mfdMain;
            ctx.lineWidth = 0.62;
            ctx.beginPath();
            ctx.moveTo(-6.2, -1.25);
            ctx.lineTo(6.2, -1.25);
            ctx.lineTo(6.2, 0.45);
            ctx.lineTo(-6.2, 0.45);
            ctx.closePath();
            ctx.stroke();

            // 2) 细长机鼻 + 驾驶舱段 + 机身中段 + 后掠尾梁线框
            ctx.fillStyle = 'rgba(0, 255, 102, 0.20)';
            ctx.strokeStyle = P.mfdPeak;
            ctx.lineWidth = 0.68;
            ctx.beginPath();
            ctx.moveTo(0, -4.55);          // 机头尖端
            ctx.lineTo(1.15, -3.1);        // 右风挡外缘
            ctx.lineTo(1.25, 1.55);        // 右机身
            ctx.lineTo(0.62, 3.95);        // 右尾梁
            ctx.lineTo(-0.62, 3.95);       // 左尾梁
            ctx.lineTo(-1.25, 1.55);       // 左机身
            ctx.lineTo(-1.15, -3.1);       // 左风挡外缘
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // 驾驶舱风挡横线与中轴线
            ctx.strokeStyle = 'rgba(51, 255, 133, 0.72)';
            ctx.lineWidth = 0.42;
            ctx.beginPath();
            ctx.moveTo(-0.95, -2.6);
            ctx.lineTo(0.95, -2.6);
            ctx.moveTo(0, -3.8);
            ctx.lineTo(0, 3.6);
            ctx.stroke();

            // 3) H 形双垂尾平尾线框
            ctx.strokeStyle = P.mfdMain;
            ctx.lineWidth = 0.62;
            ctx.beginPath();
            ctx.moveTo(-2.85, 3.45);
            ctx.lineTo(2.85, 3.45);
            ctx.moveTo(-2.85, 2.55);
            ctx.lineTo(-2.85, 4.35);
            ctx.moveTo(2.85, 2.55);
            ctx.lineTo(2.85, 4.35);
            ctx.stroke();

            // 4) 左右翼尖双倾转短舱线框（一眼认出 CV-22 核心特征）
            [-6.4, 6.4].forEach((nx) => {
                ctx.fillStyle = 'rgba(0, 255, 102, 0.25)';
                ctx.strokeStyle = P.mfdPeak;
                ctx.lineWidth = 0.65;
                traceRoundRect(ctx, nx - 1.05, -1.95, 2.1, 3.4, 0.5);
                ctx.fill();
                ctx.stroke();

                // 双旋翼扫掠圆虚线环（左右各一，直径 6.4px 清晰可辨）
                ctx.strokeStyle = 'rgba(0, 255, 102, 0.58)';
                ctx.lineWidth = 0.45;
                ctx.setLineDash([1.3, 1.0]);
                ctx.beginPath();
                ctx.arc(nx, -0.55, 3.25, 0, Math.PI * 2);
                ctx.stroke();
                ctx.setLineDash([]);
            });

            // 标注引线（机翼/尾翼细引线，增强监控界面而非写实插图感）
            ctx.strokeStyle = 'rgba(51, 255, 133, 0.58)';
            ctx.lineWidth = 0.38;
            ctx.beginPath();
            ctx.moveTo(-9.6, 3.4);
            ctx.lineTo(-6.8, 3.4);
            ctx.lineTo(-6.2, 1.5);
            ctx.moveTo(9.6, 3.4);
            ctx.lineTo(6.8, 3.4);
            ctx.lineTo(6.2, 1.5);
            ctx.stroke();

            ctx.restore();
        } else if (m.id === 'V22_PAD') {
            // 中右屏：起降阶段与三角停机坪状态框架
            ctx.font = 'bold 2.9px monospace';
            ctx.fillStyle = P.mfdHi;
            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
            ctx.fillText('PAD', -m.scrW * 0.5 + 1.0, -m.scrH * 0.5 + 0.7);

            // 左半：三角停机坪线框示意 + 中央 H 标（呼应真实三角高架停机坪）
            ctx.strokeStyle = 'rgba(0, 255, 102, 0.76)';
            ctx.lineWidth = 0.55;
            ctx.beginPath();
            ctx.moveTo(-8.8, -1.5);
            ctx.lineTo(-2.0, 1.45);
            ctx.lineTo(-8.8, 4.4);
            ctx.closePath();
            ctx.stroke();

            // 停机坪内小 H 标
            ctx.strokeStyle = 'rgba(153, 255, 194, 0.86)';
            ctx.lineWidth = 0.5;
            ctx.beginPath();
            ctx.moveTo(-7.2, 0.55);
            ctx.lineTo(-7.2, 2.35);
            ctx.moveTo(-5.8, 0.55);
            ctx.lineTo(-5.8, 2.35);
            ctx.moveTo(-7.2, 1.45);
            ctx.lineTo(-5.8, 1.45);
            ctx.stroke();

            // 右半：3 行起降检查项静框（NET / BCN / WND）
            const padItems = ['NT', 'BC', 'WD'];
            ctx.font = 'bold 2.3px monospace';
            ctx.fillStyle = 'rgba(51, 255, 133, 0.92)';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            for (let pi = 0; pi < 3; pi++) {
                const py = -1.2 + pi * 2.15;
                ctx.fillText(padItems[pi], -0.4, py + 0.65);
                ctx.strokeStyle = 'rgba(0, 255, 102, 0.54)';
                ctx.strokeRect(3.2, py, 6.4, 1.35);
            }
        }

        // 屏幕玻璃右上极淡斜反光
        ctx.fillStyle = isTech ? 'rgba(153, 255, 194, 0.08)' : 'rgba(164, 218, 255, 0.06)';
        ctx.beginPath();
        ctx.moveTo(m.scrW * 0.5 - 6.0, -m.scrH * 0.5);
        ctx.lineTo(m.scrW * 0.5, -m.scrH * 0.5);
        ctx.lineTo(m.scrW * 0.5, -m.scrH * 0.5 + 4.2);
        ctx.closePath();
        ctx.fill();

        ctx.restore();
    }

    // === 1F. 左右两翼操作终端（位于最左潜艇屏、最右列车屏下方，构成一致：复古绿小屏 + 周边实体按钮） ===
    for (const term of WING_TERMINALS) {
        const rad = term.thetaDeg * DEG2RAD;
        const tp = polarPt(term.r, rad);
        ctx.save();
        ctx.translate(tp.x, tp.y);
        ctx.rotate(rad);

        // 底座投影
        ctx.fillStyle = 'rgba(5, 7, 10, 0.50)';
        traceRoundRect(ctx, -term.w * 0.5 - 0.45, -term.h * 0.5 + 0.6, term.w + 0.9, term.h + 0.75, 1.5);
        ctx.fill();

        // 黑铁蓝钢终端外壳（高对比金属倒角光泽）
        const tGrad = ctx.createLinearGradient(-term.w * 0.4, -term.h * 0.5, term.w * 0.4, term.h * 0.5);
        tGrad.addColorStop(0.00, '#41576b');
        tGrad.addColorStop(0.28, '#283848');
        tGrad.addColorStop(0.68, P.ssBase);
        tGrad.addColorStop(1.00, P.ssDeep);
        traceRoundRect(ctx, -term.w * 0.5, -term.h * 0.5, term.w, term.h, 1.4);
        ctx.fillStyle = tGrad;
        ctx.fill();
        ctx.strokeStyle = P.ink;
        ctx.lineWidth = 0.92;
        ctx.stroke();

        // 终端外壳铁锈氧化斑与锐利顶部冷金属倒角棱线
        ctx.fillStyle = 'rgba(92, 54, 30, 0.34)';
        ctx.fillRect(-term.w * 0.5 + 0.8, term.h * 0.5 - 1.6, term.w * 0.55, 1.1);
        ctx.strokeStyle = 'rgba(170, 198, 222, 0.74)';
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.moveTo(-term.w * 0.5 + 1.4, -term.h * 0.5 + 0.55);
        ctx.lineTo(term.w * 0.5 - 1.4, -term.h * 0.5 + 0.55);
        ctx.stroke();

        // 左侧深蓝小型操作屏（11.8 × 8.2px，深蓝打底 + 亮浅蓝内容）
        const sx = -term.w * 0.5 + 1.25;
        const sy = -term.h * 0.5 + 1.15;
        traceRoundRect(ctx, sx - 0.35, sy - 0.3, term.scrW + 0.7, term.scrH + 0.6, 0.8);
        ctx.fillStyle = '#060a14';
        ctx.fill();

        traceRoundRect(ctx, sx, sy, term.scrW, term.scrH, 0.6);
        const sGrad = ctx.createRadialGradient(sx + term.scrW * 0.5, sy + term.scrH * 0.5, 0.8, sx + term.scrW * 0.5, sy + term.scrH * 0.5, term.scrW * 0.7);
        sGrad.addColorStop(0.0, P.retroBgSoft);
        sGrad.addColorStop(1.0, P.retroBg);
        ctx.fillStyle = sGrad;
        ctx.fill();
        ctx.strokeStyle = 'rgba(71, 166, 255, 0.56)';
        ctx.lineWidth = 0.48;
        ctx.stroke();

        // 小屏顶部标题条与底部参数框静线
        ctx.fillStyle = 'rgba(31, 93, 181, 0.28)';
        ctx.fillRect(sx + 0.4, sy + 0.4, term.scrW - 0.8, 1.85);
        ctx.font = 'bold 2.1px monospace';
        ctx.fillStyle = P.retroHot;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(term.title, sx + 0.75, sy + 0.45);

        // 右侧零星实体操作按钮（上：2 枚选项上下微动键；中：绿色确认键；下：小旋钮/状态灯槽）
        const bx = sx + term.scrW + 1.05;
        // 按钮背板暗槽
        ctx.fillStyle = '#15191f';
        ctx.fillRect(bx - 0.25, sy - 0.1, 4.15, term.scrH + 0.2);
        ctx.strokeStyle = '#404954';
        ctx.lineWidth = 0.45;
        ctx.strokeRect(bx - 0.25, sy - 0.1, 4.15, term.scrH + 0.2);

        // 2 枚实体功能菜单键（灰钢键帽）
        ctx.fillStyle = '#3c4551';
        ctx.fillRect(bx + 0.2, sy + 0.35, 1.5, 1.35);
        ctx.fillRect(bx + 2.0, sy + 0.35, 1.5, 1.35);
        ctx.fillStyle = '#606d7c';
        ctx.fillRect(bx + 0.35, sy + 0.5, 1.2, 0.35);
        ctx.fillRect(bx + 2.15, sy + 0.5, 1.2, 0.35);

        // 1 枚暗绿执行确认实体键
        ctx.fillStyle = '#1b4b31';
        ctx.fillRect(bx + 0.2, sy + 2.25, 3.3, 1.55);
        ctx.strokeStyle = 'rgba(74, 222, 128, 0.65)';
        ctx.lineWidth = 0.38;
        ctx.strokeRect(bx + 0.2, sy + 2.25, 3.3, 1.55);

        // 1 枚参数调节小旋钮
        ctx.fillStyle = '#252c35';
        ctx.beginPath();
        ctx.arc(bx + 1.85, sy + 5.35, 1.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = P.ssHi;
        ctx.lineWidth = 0.48;
        ctx.stroke();
        ctx.strokeStyle = '#4ade80';
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        ctx.moveTo(bx + 1.85, sy + 5.35);
        ctx.lineTo(bx + 2.55, sy + 4.7);
        ctx.stroke();

        // 底部小状态灯槽 + 终端下沿 2 枚快捷微键
        ctx.fillStyle = '#090c0f';
        ctx.fillRect(bx + 0.55, sy + 6.95, 2.6, 1.0);
        [0, 1].forEach((k) => {
            ctx.fillStyle = '#2f3742';
            ctx.fillRect(sx + 0.8 + k * 3.1, sy + term.scrH + 0.55, 2.3, 0.95);
        });

        ctx.restore();
    }

    // === 1G. 中三屏下方左区（北侧 -21.5°）：功能按钮与开关区（紧急控件有护罩/警示环区分） ===
    {
        const bp = polarPt(60.2, -21.5 * DEG2RAD);
        ctx.save();
        ctx.translate(bp.x, bp.y);
        ctx.rotate(-21.5 * DEG2RAD);

        const pw = 17.6;
        const ph = 11.2;
        traceRoundRect(ctx, -pw * 0.5, -ph * 0.5, pw, ph, 1.2);
        ctx.fillStyle = '#171b20';
        ctx.fill();
        ctx.strokeStyle = P.ssMid;
        ctx.lineWidth = 0.75;
        ctx.stroke();

        // 左分舱：紧急控件区（红底警示边框 + 带透明翻盖护罩的紧急中止蘑菇头 + 橙色联锁拨片开关）
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.55)';
        ctx.lineWidth = 0.55;
        ctx.strokeRect(-pw * 0.5 + 0.8, -ph * 0.5 + 0.9, 6.2, ph - 1.8);

        // 紧急中止红蘑菇按钮（带琥珀黄黑警示座圈与翻盖护罩）
        const ex = -pw * 0.5 + 3.9;
        const ey = 1.65;
        ctx.fillStyle = '#b45309';
        ctx.beginPath();
        ctx.arc(ex, ey, 2.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#111317';
        ctx.lineWidth = 0.65;
        ctx.stroke();
        ctx.fillStyle = '#b91c1c';
        ctx.beginPath();
        ctx.arc(ex, ey, 1.72, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(ex - 0.3, ey - 0.3, 0.82, 0, Math.PI * 2);
        ctx.fill();
        // 透明防误触护罩
        ctx.fillStyle = 'rgba(226, 232, 240, 0.14)';
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 0.5;
        ctx.fillRect(ex - 2.35, ey - 2.6, 4.7, 5.0);
        ctx.strokeRect(ex - 2.35, ey - 2.6, 4.7, 5.0);
        ctx.fillStyle = P.ssHi;
        ctx.fillRect(ex - 1.4, ey - 3.0, 2.8, 0.75);

        // 紧急区上方状态灯暗槽
        ctx.fillStyle = '#0a0d10';
        ctx.fillRect(-pw * 0.5 + 1.5, -ph * 0.5 + 1.5, 4.8, 1.65);

        // 右分舱：起降/停机坪功能开关组（上排 2 枚金属拨动开关 + 中排 2 枚模式旋钮 + 下排 3 枚功能背光按键）
        // 2 枚金属拨动开关槽（停机坪信标 / 旋翼制动锁）
        [-0.3, 3.2].forEach((tx) => {
            ctx.fillStyle = '#0c0f13';
            ctx.fillRect(tx - 1.0, -4.3, 2.0, 3.0);
            ctx.strokeStyle = '#47525e';
            ctx.lineWidth = 0.45;
            ctx.strokeRect(tx - 1.0, -4.3, 2.0, 3.0);
            // 金属拨杆
            ctx.fillStyle = P.ssSpec;
            ctx.fillRect(tx - 0.35, -3.9, 0.7, 1.4);
        });
        // 右上小型双灯座
        ctx.fillStyle = '#0a0d10';
        ctx.fillRect(5.2, -4.3, 2.6, 3.0);

        // 中排：2 枚功能旋钮（倾转模式 / 通信频段）
        [0.4, 5.1].forEach((kx, idx) => {
            ctx.fillStyle = '#252b34';
            ctx.beginPath();
            ctx.arc(kx, 0.4, 1.75, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = P.ssHi;
            ctx.lineWidth = 0.55;
            ctx.stroke();
            const ptrA = idx === 0 ? -0.9 : 0.7;
            ctx.strokeStyle = P.techCyan;
            ctx.lineWidth = 0.65;
            ctx.beginPath();
            ctx.moveTo(kx, 0.4);
            ctx.lineTo(kx + Math.cos(ptrA) * 1.4, 0.4 + Math.sin(ptrA) * 1.4);
            ctx.stroke();
        });

        // 下排：3 枚有逻辑区分的实体功能键（绿=起降许可 / 青=雷达联锁 / 琥珀=甲板清空）
        const keyCols = [
            { fill: '#12463a', stroke: '#34d399' },
            { fill: '#123e46', stroke: '#5eead4' },
            { fill: '#573d14', stroke: '#fbbf24' },
        ];
        keyCols.forEach((kc, ki) => {
            const bx = -1.2 + ki * 3.15;
            ctx.fillStyle = kc.fill;
            ctx.fillRect(bx, 2.85, 2.55, 1.85);
            ctx.strokeStyle = kc.stroke;
            ctx.lineWidth = 0.42;
            ctx.strokeRect(bx, 2.85, 2.55, 1.85);
        });

        ctx.restore();
    }

    // === 1H. 中三屏下方中区（正中 0°）：机械键盘区（与另两台构成一致：功能键+3指示灯+主字母区+空格+小键盘） ===
    {
        const kp = polarPt(60.0, 0);
        const kbW = 22.8;
        const kbH = 9.6;
        ctx.save();
        ctx.translate(kp.x, kp.y);

        traceRoundRect(ctx, -kbW * 0.5, -kbH * 0.5, kbW, kbH, 1.15);
        ctx.fillStyle = '#14171c';
        ctx.fill();
        ctx.strokeStyle = P.ssMid;
        ctx.lineWidth = 0.78;
        ctx.stroke();

        // 两侧旧不锈钢压块卡耳
        ctx.fillStyle = P.ssMid;
        ctx.fillRect(-kbW * 0.5 - 0.75, -1.9, 1.0, 3.8);
        ctx.fillRect(kbW * 0.5 - 0.25, -1.9, 1.0, 3.8);

        // 顶行功能键 + ESC（暗钢区分）
        const fStartX = -kbW * 0.5 + 1.15;
        const fY = -kbH * 0.5 + 1.05;
        for (let i = 0; i < 8; i++) {
            const groupGap = i >= 4 ? 0.8 : 0;
            const fx = fStartX + i * 1.82 + groupGap;
            ctx.fillStyle = i === 0 ? '#5c6a78' : '#2e353f';
            ctx.fillRect(fx, fY, 1.35, 1.05);
        }
        // 右上角 3 颗锁定指示灯槽
        ctx.fillStyle = '#080b0e';
        ctx.fillRect(kbW * 0.5 - 4.9, fY - 0.1, 3.85, 1.25);

        // 主字母区 3 排错列键帽
        const mainX = -kbW * 0.5 + 1.15;
        const rowYs = [fY + 1.75, fY + 3.35, fY + 4.95];
        const rowCounts = [9, 8, 7];
        const rowOffsets = [0, 0.6, 1.2];
        for (let r = 0; r < 3; r++) {
            const ry = rowYs[r];
            for (let c = 0; c < rowCounts[r]; c++) {
                const kx = mainX + rowOffsets[r] + c * 1.61;
                const kw = (r === 1 && c === rowCounts[r] - 1) ? 2.3 : 1.28;
                ctx.fillStyle = '#2a3039';
                ctx.fillRect(kx, ry, kw, 1.18);
                ctx.fillStyle = '#4a5461';
                ctx.fillRect(kx + 0.14, ry + 0.12, kw - 0.28, 0.34);
            }
            if (r === 2) {
                ctx.fillStyle = '#232830';
                ctx.fillRect(mainX, ry, 1.0, 1.18);
            }
        }

        // 底行修饰键 + 居中宽空格键
        const botY = fY + 6.6;
        ctx.fillStyle = '#232830';
        ctx.fillRect(mainX, botY, 1.85, 1.24);
        ctx.fillRect(mainX + 2.2, botY, 1.65, 1.24);
        ctx.fillStyle = '#363f4a';
        ctx.fillRect(mainX + 4.25, botY, 7.2, 1.28);
        ctx.fillStyle = '#5c6877';
        ctx.fillRect(mainX + 4.65, botY + 0.16, 6.4, 0.36);
        ctx.fillStyle = '#232830';
        ctx.fillRect(mainX + 11.8, botY, 2.05, 1.24);

        // 右侧小键盘分隔线与 3×4 小键盘
        ctx.strokeStyle = '#0b0e11';
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        ctx.moveTo(5.15, fY + 1.55);
        ctx.lineTo(5.15, botY + 1.35);
        ctx.stroke();

        const numX = 5.95;
        for (let r = 0; r < 3; r++) {
            for (let c = 0; c < 3; c++) {
                ctx.fillStyle = '#2a3039';
                ctx.fillRect(numX + c * 1.48, rowYs[r], 1.15, 1.14);
            }
        }
        ctx.fillStyle = '#38414d';
        ctx.fillRect(numX, botY, 1.15, 1.18);
        ctx.fillRect(numX + 1.48, botY, 1.15, 1.18);
        ctx.fillRect(numX + 2.96, botY, 1.15, 1.18);

        ctx.restore();
    }

    // === 1I. 中三屏下方右区（操作者右手侧 = 南侧 +21.5°）：原创倒角八边型旧不锈钢掌纹识别装置 ===
    // 造型完全区别于北/南台的横置双栏方盒：采用重型八边倒角底座 + 顶部横置鉴权状态条 +
    // 中央双轨激光感应窗（带侧边校准卡槽）+ 右下实体授权确认键。
    {
        const pp = polarPt(60.2, 21.5 * DEG2RAD);
        ctx.save();
        ctx.translate(pp.x, pp.y);
        ctx.rotate(21.5 * DEG2RAD);

        const bw = 16.4;
        const bh = 11.4;
        const ch = 2.1; // 八边倒角尺寸

        const traceChamferBox = (x, y, w, h, c) => {
            ctx.beginPath();
            ctx.moveTo(x + c, y);
            ctx.lineTo(x + w - c, y);
            ctx.lineTo(x + w, y + c);
            ctx.lineTo(x + w, y + h - c);
            ctx.lineTo(x + w - c, y + h);
            ctx.lineTo(x + c, y + h);
            ctx.lineTo(x, y + h - c);
            ctx.lineTo(x, y + c);
            ctx.closePath();
        };

        // 底座暗影
        ctx.fillStyle = 'rgba(5, 7, 10, 0.54)';
        traceChamferBox(-bw * 0.5 - 0.45, -bh * 0.5 + 0.65, bw + 0.9, bh + 0.75, ch);
        ctx.fill();

        // 八边倒角黑铁蓝钢金属外壳
        const padGrad = ctx.createLinearGradient(-bw * 0.5, -bh * 0.5, bw * 0.5, bh * 0.5);
        padGrad.addColorStop(0.00, '#445a6e');
        padGrad.addColorStop(0.28, '#283848');
        padGrad.addColorStop(0.66, P.ssBase);
        padGrad.addColorStop(1.00, P.ssDeep);
        traceChamferBox(-bw * 0.5, -bh * 0.5, bw, bh, ch);
        ctx.fillStyle = padGrad;
        ctx.fill();
        ctx.strokeStyle = P.ink;
        ctx.lineWidth = 0.92;
        ctx.stroke();

        // 顶部与左上倒角锐利冷金属高光棱线 + 局部铁锈氧化暗斑 + 4 颗亮钢螺栓
        ctx.strokeStyle = 'rgba(170, 198, 222, 0.74)';
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.moveTo(-bw * 0.5 + 0.55, -bh * 0.5 + ch + 0.2);
        ctx.lineTo(-bw * 0.5 + ch + 0.2, -bh * 0.5 + 0.55);
        ctx.lineTo(bw * 0.5 - ch - 0.3, -bh * 0.5 + 0.55);
        ctx.stroke();
        ctx.fillStyle = 'rgba(92, 54, 30, 0.34)';
        ctx.fillRect(-bw * 0.5 + 1.5, bh * 0.5 - 1.85, bw * 0.54, 1.3);
        ctx.fillStyle = P.ssSpec;
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => {
            ctx.beginPath();
            ctx.arc(sx * (bw * 0.5 - 1.9), sy * (bh * 0.5 - 1.15), 0.48, 0, Math.PI * 2);
            ctx.fill();
        });

        // 顶部横置鉴权状态读条窗（与北/南台右侧竖栏完全不同）
        ctx.fillStyle = '#041212';
        ctx.fillRect(-bw * 0.5 + 2.4, -bh * 0.5 + 1.0, bw - 4.8, 1.85);
        ctx.strokeStyle = '#4e5b66';
        ctx.lineWidth = 0.5;
        ctx.strokeRect(-bw * 0.5 + 2.4, -bh * 0.5 + 1.0, bw - 4.8, 1.85);

        // 下方左侧主光学掌纹感应窗（深青黑玻璃 + 倒角内框 + 左右双激光导轨槽）
        const gx = -bw * 0.5 + 1.75;
        const gy = -bh * 0.5 + 3.45;
        const gw = 9.4;
        const gh = 6.7;
        traceChamferBox(gx, gy, gw, gh, 1.1);
        ctx.fillStyle = '#031213';
        ctx.fill();
        ctx.strokeStyle = '#5a6875';
        ctx.lineWidth = 0.65;
        ctx.stroke();

        // 左右光学导轨金属卡槽
        ctx.fillStyle = P.steelMid;
        ctx.fillRect(gx - 0.55, gy + 1.6, 0.75, 3.5);
        ctx.fillRect(gx + gw - 0.2, gy + 1.6, 0.75, 3.5);

        // 右手掌形蚀刻引导（面东坐姿右手：拇指朝内侧 -x = 北，四指朝前 -y = 东）
        const pcx = gx + gw * 0.5 + 0.35;
        const pcy = gy + gh * 0.5 + 0.85;
        ctx.strokeStyle = 'rgba(45, 212, 191, 0.46)';
        ctx.lineWidth = 0.55;
        traceRoundRect(ctx, pcx - 1.85, pcy - 1.15, 3.7, 2.75, 0.85);
        ctx.stroke();
        const fingers = [
            { dx: -1.35, h: 1.75 },
            { dx: -0.45, h: 2.15 },
            { dx:  0.45, h: 1.95 },
            { dx:  1.35, h: 1.50 },
        ];
        ctx.fillStyle = 'rgba(52, 211, 153, 0.32)';
        for (const f of fingers) {
            ctx.fillRect(pcx + f.dx - 0.30, pcy - 1.3 - f.h, 0.60, f.h);
        }
        // 拇指朝 -x（操作者身体内侧）
        ctx.save();
        ctx.translate(pcx - 2.15, pcy + 0.15);
        ctx.rotate(-0.52);
        ctx.fillRect(-0.32, -1.45, 0.64, 1.7);
        ctx.restore();

        // 右下物理确认微键 + 钥匙锁孔（取代北/南台右侧状态格）
        const kx = gx + gw + 1.15;
        ctx.fillStyle = '#181d24';
        ctx.fillRect(kx, gy + 0.2, 2.9, 6.3);
        ctx.strokeStyle = '#47515d';
        ctx.lineWidth = 0.45;
        ctx.strokeRect(kx, gy + 0.2, 2.9, 6.3);

        // 上：小型圆形机械锁孔
        ctx.fillStyle = P.ssMid;
        ctx.beginPath();
        ctx.arc(kx + 1.45, gy + 1.7, 0.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = P.ink;
        ctx.lineWidth = 0.4;
        ctx.stroke();
        ctx.fillStyle = '#0a0d10';
        ctx.fillRect(kx + 1.3, gy + 1.25, 0.3, 0.9);

        // 下：实体生物识别授权微动键
        ctx.fillStyle = '#14443b';
        ctx.fillRect(kx + 0.4, gy + 3.6, 2.1, 2.35);
        ctx.strokeStyle = P.techCyan;
        ctx.lineWidth = 0.4;
        ctx.strokeRect(kx + 0.4, gy + 3.6, 2.1, 2.35);

        ctx.restore();
    }

    // === 1J. 配套停机坪黑铁蓝钢做旧金属操作员座椅（中心位于世界 (2634.4, 1168.9)，椅背朝西对圆心，坐垫朝东对中三屏） ===
    {
        ctx.save();
        ctx.translate(0, -seatDist);

        // 双层接地接触影（与深灰防滑地板清晰分离）
        ctx.fillStyle = 'rgba(3, 5, 9, 0.24)';
        ctx.beginPath();
        ctx.ellipse(0, 1.3, 12.8, 11.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(3, 5, 9, 0.58)';
        ctx.beginPath();
        ctx.ellipse(0, 1.0, 11.6, 10.4, 0, 0, Math.PI * 2);
        ctx.fill();

        // 五星黑铁蓝钢金属脚架与万向轮（深黑底 + 锐利冷钢脊线）
        for (let i = 0; i < 5; i++) {
            const sa = (i * Math.PI * 2) / 5 - Math.PI * 0.5;
            const wx = Math.cos(sa) * 10.4;
            const wy = Math.sin(sa) * 9.4;
            ctx.strokeStyle = P.ssDeep;
            ctx.lineWidth = 2.15;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(wx, wy);
            ctx.stroke();
            ctx.strokeStyle = '#60788f';
            ctx.lineWidth = 0.72;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(wx * 0.86, wy * 0.86);
            ctx.stroke();
            ctx.fillStyle = '#2b343e';
            ctx.beginPath();
            ctx.arc(wx, wy, 1.45, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = P.ink;
            ctx.lineWidth = 0.5;
            ctx.stroke();
        }

        // 黑铁蓝钢坐垫外框 + 深炭灰压纹软垫
        const seatFrameGrad = ctx.createLinearGradient(-9, -7, 9, 6);
        seatFrameGrad.addColorStop(0.00, '#44596d');
        seatFrameGrad.addColorStop(0.32, '#283848');
        seatFrameGrad.addColorStop(0.68, P.ssBase);
        seatFrameGrad.addColorStop(1.00, P.ssDeep);
        traceRoundRect(ctx, -8.9, -7.3, 17.8, 13.2, 3.2);
        ctx.fillStyle = seatFrameGrad;
        ctx.fill();
        ctx.strokeStyle = P.ink;
        ctx.lineWidth = 1.0;
        ctx.stroke();

        // 坐垫金属外框前缘微高光棱
        ctx.strokeStyle = 'rgba(154, 184, 210, 0.56)';
        ctx.lineWidth = 0.58;
        ctx.beginPath();
        ctx.moveTo(-6.2, -6.65);
        ctx.lineTo(6.2, -6.65);
        ctx.stroke();

        const cushGrad = ctx.createLinearGradient(0, -6.5, 0, 5.2);
        cushGrad.addColorStop(0.0, '#2c323b');
        cushGrad.addColorStop(0.55, '#1e2228');
        cushGrad.addColorStop(1.0, '#14171c');
        traceRoundRect(ctx, -7.2, -6.0, 14.4, 10.6, 2.2);
        ctx.fillStyle = cushGrad;
        ctx.fill();
        ctx.strokeStyle = '#535e6a';
        ctx.lineWidth = 0.6;
        ctx.stroke();

        ctx.strokeStyle = 'rgba(12, 14, 18, 0.72)';
        ctx.lineWidth = 0.65;
        [-3.0, -0.4, 2.2].forEach((cy) => {
            ctx.beginPath();
            ctx.moveTo(-5.8, cy);
            ctx.lineTo(5.8, cy);
            ctx.stroke();
        });

        // 左右黑铁蓝钢扶手钢架 + 深色橡胶护垫
        [-10.6, 8.2].forEach((ax) => {
            const armGrad = ctx.createLinearGradient(ax, -5.2, ax + 2.4, 4.4);
            armGrad.addColorStop(0.00, '#465c70');
            armGrad.addColorStop(0.36, '#263646');
            armGrad.addColorStop(1.00, P.ssDeep);
            ctx.fillStyle = armGrad;
            traceRoundRect(ctx, ax, -5.2, 2.4, 9.6, 0.85);
            ctx.fill();
            ctx.strokeStyle = P.ink;
            ctx.lineWidth = 0.72;
            ctx.stroke();
            ctx.fillStyle = 'rgba(92, 54, 30, 0.34)';
            ctx.fillRect(ax + 0.2, 1.8, 2.0, 2.2);
            ctx.fillStyle = '#20252d';
            ctx.fillRect(ax + 0.5, -4.0, 1.4, 6.8);
            ctx.fillStyle = '#48525e';
            ctx.fillRect(ax + 0.65, -3.7, 0.4, 6.2);
        });

        // 朝圆心西侧 (+y 局部) 的黑铁蓝钢冲压靠背壳（各向异性金属弧面高光）+ 炭灰腰托软垫 + 背后加强脊
        const backGrad = ctx.createLinearGradient(-9.2, 3.4, 9.2, 9.4);
        backGrad.addColorStop(0.00, P.ssDeep);
        backGrad.addColorStop(0.24, P.ssBase);
        backGrad.addColorStop(0.44, '#4c6277');
        backGrad.addColorStop(0.54, '#243342');
        backGrad.addColorStop(0.78, P.ssDark);
        backGrad.addColorStop(1.00, P.ssDeep);
        traceRoundRect(ctx, -9.2, 3.4, 18.4, 6.0, 2.8);
        ctx.fillStyle = backGrad;
        ctx.fill();
        ctx.strokeStyle = P.ink;
        ctx.lineWidth = 1.0;
        ctx.stroke();

        // 靠背氧化暗斑
        ctx.fillStyle = 'rgba(92, 54, 30, 0.34)';
        ctx.fillRect(-7.8, 6.6, 5.2, 2.1);
        ctx.fillRect(3.2, 6.8, 4.4, 1.8);

        traceRoundRect(ctx, -7.2, 3.6, 14.4, 3.2, 1.4);
        ctx.fillStyle = '#252a31';
        ctx.fill();
        ctx.strokeStyle = '#4d5663';
        ctx.lineWidth = 0.55;
        ctx.stroke();

        ctx.fillStyle = P.steelMid;
        ctx.fillRect(-1.8, 7.2, 3.6, 2.1);
        ctx.strokeStyle = P.ink;
        ctx.lineWidth = 0.55;
        ctx.strokeRect(-1.8, 7.2, 3.6, 2.1);

        // 靠背冲压金属脊线锐利冷钢高光
        ctx.strokeStyle = 'rgba(174, 202, 226, 0.78)';
        ctx.lineWidth = 0.68;
        ctx.beginPath();
        ctx.moveTo(-6.8, 7.0);
        ctx.lineTo(6.8, 7.0);
        ctx.stroke();

        ctx.restore();
    }
}

// -------------------------------------------------------------------------
// 2. 动态层绘制（潜艇区监控与终端直连真实 48s 干船坞循环；列车区与旋翼机按独立慢调度刷新）
// -------------------------------------------------------------------------
function drawEastConsoleDynamic(ctx, time) {
    const P = EAST_PAL;

    // 真实 48s 干船坞循环 + 龙门吊 + 装填吊臂状态
    const dock = getDrydockWaterState(time);
    const loadingCrane = getLoadingCraneCycleState(time, dock);
    const gantry = getGantryCraneCycleState(time, dock);
    const dockCycleT = ((time % 48.0) + 48.0) % 48.0;
    const dockCycleNorm = dockCycleT / 48.0; // 0..1 真实 48s 进度
    const dockDoorsUnlocked = (dock.phase === 'dry' && dockCycleT >= 32.0 && dockCycleT < 44.9);
    const cranesActive = !!((gantry && gantry.moving) || (loadingCrane && loadingCrane.stage && loadingCrane.stage !== 'idle'));
    const subActive = !!((dock.propSpeed || 0) > 0.04 || (dock.mainHatchOpen || 0) > 0.08);

    // 旋翼机与停机坪独立慢节奏起降调度（26s 循环：STBY 0..7s → PRE 7..13s → SPOOL 13..20s → HOLD 20..26s）
    const vtolT = ((time + 5.3) % 26.0 + 26.0) % 26.0;
    let vtolStage = 'STBY';
    let rpmTarget = 0.24;
    if (vtolT >= 7.0 && vtolT < 13.0) {
        vtolStage = 'PRE';
        rpmTarget = 0.24 + 0.30 * ((vtolT - 7.0) / 6.0);
    } else if (vtolT >= 13.0 && vtolT < 20.0) {
        vtolStage = 'SPUP';
        rpmTarget = 0.54 + 0.34 * ((vtolT - 13.0) / 7.0);
    } else if (vtolT >= 20.0) {
        vtolStage = 'RDY';
        rpmTarget = 0.88 - 0.64 * Math.max(0, (vtolT - 23.2) / 2.8);
    }
    const rpmL = Math.max(0.14, Math.min(0.96, rpmTarget + 0.03 * Math.sin(time * 1.1)));
    const rpmR = Math.max(0.14, Math.min(0.96, rpmTarget + 0.03 * Math.sin(time * 1.1 + 1.2)));

    // 列车区整体调度慢循环（30s 循环，与南台 22s 道岔周期错开：HOLD 0..9s → LOAD 9..21s → CHK 21..26s → RDY 26..30s）
    const railT = ((time + 11.4) % 30.0 + 30.0) % 30.0;
    const railNorm = railT / 30.0;
    let railStage = 'HOLD';
    if (railT >= 9.0 && railT < 21.0) railStage = 'LOAD';
    else if (railT >= 21.0 && railT < 26.0) railStage = 'CHK';
    else if (railT >= 26.0) railStage = 'RDY';

    // === 2A. 五联屏动态层 ===
    for (const m of EAST_MONITORS) {
        const rad = m.thetaDeg * DEG2RAD;
        const p = polarPt(m.r, rad);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(rad);

        ctx.save();
        traceRoundRect(ctx, -m.scrW * 0.5 + 0.3, -m.scrH * 0.5 + 0.3, m.scrW - 0.6, m.scrH - 0.6, 0.55);
        ctx.clip();

        if (m.id === 'SUB_OVR') {
            // --- 最左屏（北）：潜艇区全区态势总览（100% 挂 48s 真实船坞循环） ---
            const zoneTag =
                dock.phase === 'flood' ? 'FLD' :
                dock.phase === 'high'  ? 'WET' :
                dock.phase === 'drain' ? 'DRN' : 'DRY';
            ctx.font = 'bold 2.9px monospace';
            ctx.fillStyle = dock.pumpActive ? P.sigAmber : P.retroHot;
            ctx.textAlign = 'right';
            ctx.textBaseline = 'top';
            ctx.fillText(zoneTag, m.scrW * 0.5 - 1.0, -m.scrH * 0.5 + 0.7);

            // 4 个关键子系统实时状态条（DK泵组 / CR吊车 / DR装甲门 / SB潜艇）
            const subStates = [
                { active: !!dock.pumpActive, warn: !!dock.pumpActive, val: Math.max(0.18, dock.level || 0) },
                { active: cranesActive,      warn: false,             val: cranesActive ? 0.88 : 0.25 },
                { active: dockDoorsUnlocked, warn: !dockDoorsUnlocked, val: dockDoorsUnlocked ? 0.92 : 0.35 },
                { active: subActive,         warn: false,             val: subActive ? 0.86 : 0.42 },
            ];
            for (let k = 0; k < 4; k++) {
                const col = k % 2;
                const row = Math.floor(k / 2);
                const bx = -9.4 + col * 9.6;
                const by = -1.2 + row * 2.15;
                const st = subStates[k];
                // 在线/活动状态点 + 微型负载条
                ctx.fillStyle = st.warn ? P.sigAmber : (st.active ? P.retroHot : P.retroMain);
                ctx.fillRect(bx + 4.3, by + 0.42, 3.8 * st.val, 0.92);
                ctx.fillStyle = st.warn ? P.sigAmber : (st.active ? P.retroHot : P.retroMid);
                ctx.beginPath();
                ctx.arc(bx + 8.3, by + 0.88, 0.36, 0, Math.PI * 2);
                ctx.fill();
            }

            // 底部 48s 真实总周期进度条 + 当前相位光标
            const barW = 18.2 * dockCycleNorm;
            ctx.fillStyle = dock.pumpActive ? P.sigAmber : P.retroMain;
            ctx.fillRect(-9.1, 3.45, barW, 0.85);
            ctx.fillStyle = P.retroHot;
            ctx.fillRect(-9.1 + Math.max(0, barW - 0.8), 3.35, 0.85, 1.05);

            // 极慢刷新扫描条（6.2s 周期）
            const scanX = -m.scrW * 0.5 + (((time / 6.2) % 1) * m.scrW);
            ctx.fillStyle = 'rgba(126, 203, 255, 0.10)';
            ctx.fillRect(scanX - 1.2, -m.scrH * 0.5, 2.4, m.scrH);
        } else if (m.id === 'V22_RPM') {
            // --- 中左屏：旋翼机动力与双旋翼转速遥测（战斗机 HUD 亮正绿） ---
            ctx.font = 'bold 2.8px monospace';
            ctx.fillStyle = vtolStage === 'SPUP' ? P.sigAmber : P.mfdPeak;
            ctx.textAlign = 'right';
            ctx.textBaseline = 'top';
            ctx.fillText(vtolStage, m.scrW * 0.5 - 1.0, -m.scrH * 0.5 + 0.7);

            // 左右双旋翼竖直转速动态柱（L / R）
            const drawRpmCol = (cx, frac) => {
                const maxH = 5.6;
                const fh = maxH * frac;
                ctx.fillStyle = frac > 0.78 ? P.mfdHi : P.mfdMain;
                ctx.fillRect(cx, 4.3 - fh, 2.1, fh);
                ctx.fillStyle = P.mfdPeak;
                ctx.fillRect(cx, 4.3 - fh, 2.1, 0.55);
            };
            drawRpmCol(-8.9, rpmL);
            drawRpmCol(-5.3, rpmR);

            // 右侧 3 条横向遥测条（扭矩 / 液压 / APU）
            const barVals = [
                Math.min(0.95, 0.22 + rpmL * 0.72),
                0.68 + 0.12 * Math.sin(time * 0.72 + 1.1),
                0.76 + 0.08 * Math.sin(time * 0.55 + 2.4),
            ];
            for (let si = 0; si < 3; si++) {
                const sy = -1.1 + si * 2.15;
                const fw = 7.2 * barVals[si];
                ctx.fillStyle = si === 0 && vtolStage === 'SPUP' ? P.sigAmber : P.mfdMain;
                ctx.fillRect(2.1, sy + 0.25, fw, 0.85);
                ctx.fillStyle = P.mfdPeak;
                ctx.fillRect(2.1 + Math.max(0, fw - 0.55), sy + 0.25, 0.55, 0.85);
            }
        } else if (m.id === 'V22_WIRE') {
            // --- 中央主屏：CV-22 旋翼机线框图动态（双旋翼旋转矢量 + 状态标注点 + 柔和诊断扫描） ---
            ctx.font = 'bold 2.7px monospace';
            ctx.fillStyle = vtolStage === 'SPUP' ? P.sigAmber : P.mfdPeak;
            ctx.textAlign = 'right';
            ctx.textBaseline = 'top';
            ctx.fillText(vtolStage === 'STBY' ? 'OK' : vtolStage, m.scrW * 0.5 - 1.4, -m.scrH * 0.5 + 1.15);

            ctx.save();
            ctx.translate(0, 0.25);

            // 双旋翼实时旋转线框桨叶十字（转速与 rpmL/rpmR 严格一致，慢速真实不爆闪）
            const spinRate = 0.85 + rpmTarget * 3.1;
            const rotL = time * spinRate;
            const rotR = -time * spinRate + 0.6;
            [
                { nx: -6.4, ang: rotL },
                { nx:  6.4, ang: rotR },
            ].forEach((rt) => {
                ctx.save();
                ctx.translate(rt.nx, -0.55);
                ctx.strokeStyle = vtolStage === 'SPUP' ? P.mfdPeak : P.mfdHi;
                ctx.lineWidth = 0.58;
                // 3 叶片线框矢量（120° 均布，符合 CV-22 三叶大直径旋翼）
                for (let b = 0; b < 3; b++) {
                    const ba = rt.ang + (b * Math.PI * 2) / 3;
                    ctx.beginPath();
                    ctx.moveTo(0, 0);
                    ctx.lineTo(Math.cos(ba) * 2.95, Math.sin(ba) * 2.95);
                    ctx.stroke();
                }
                // 旋翼毂中心高亮状态点
                ctx.fillStyle = P.mfdPeak;
                ctx.beginPath();
                ctx.arc(0, 0, 0.65, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            });

            // 机鼻与机身状态标注点（缓慢呼吸确认机体在线）
            const bodyPulse = 0.55 + 0.40 * (0.5 + 0.5 * Math.sin(time * (Math.PI * 2 / 3.8)));
            ctx.fillStyle = `rgba(153, 255, 194, ${bodyPulse.toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(0, -1.6, 0.55, 0, Math.PI * 2);
            ctx.fill();

            // 底部左右标注点（对应两侧短舱诊断 OK 节点）
            ctx.fillStyle = vtolStage === 'SPUP' ? P.sigAmber : P.mfdMain;
            ctx.fillRect(-10.1, 2.95, 1.3, 0.9);
            ctx.fillRect(8.8, 2.95, 1.3, 0.9);

            ctx.restore();

            // 极克制的自检纵向扫描线（5.8s 慢周期）
            const swY = -m.scrH * 0.5 + (((time / 5.8) % 1) * m.scrH);
            ctx.fillStyle = 'rgba(0, 255, 102, 0.18)';
            ctx.fillRect(-m.scrW * 0.5, swY - 0.7, m.scrW, 1.4);
            ctx.fillStyle = 'rgba(153, 255, 194, 0.45)';
            ctx.fillRect(-m.scrW * 0.5, swY, m.scrW, 0.35);
        } else if (m.id === 'V22_PAD') {
            // --- 中右屏：起降阶段与停机坪状态（#00FF66 高亮科技绿） ---
            const padTag = vtolStage === 'RDY' ? 'CLR' : (vtolStage === 'SPUP' ? 'ACT' : 'RDY');
            ctx.font = 'bold 2.8px monospace';
            ctx.fillStyle = vtolStage === 'RDY' ? P.mfdPeak : P.mfdHi;
            ctx.textAlign = 'right';
            ctx.textBaseline = 'top';
            ctx.fillText(padTag, m.scrW * 0.5 - 1.0, -m.scrH * 0.5 + 0.7);

            // 三角停机坪三顶点引导信标（慢速轮询点亮）
            const verts = [
                { x: -8.8, y: -1.5 },
                { x: -2.0, y:  1.45 },
                { x: -8.8, y:  4.4 },
            ];
            const beaconIdx = Math.floor(time * 0.85) % 3;
            verts.forEach((v, vi) => {
                const lit = (vtolStage === 'SPUP' || vtolStage === 'RDY') || vi === beaconIdx;
                ctx.fillStyle = lit ? P.mfdPeak : 'rgba(0, 255, 102, 0.38)';
                ctx.beginPath();
                ctx.arc(v.x, v.y, lit ? 0.65 : 0.45, 0, Math.PI * 2);
                ctx.fill();
            });

            // 右侧 3 项停机坪检查进度条（安全网 NET / 引导信标 BCN / 风速 WND）
            const padBars = [
                vtolStage === 'STBY' ? 0.55 : 0.94,
                vtolStage === 'SPUP' || vtolStage === 'RDY' ? 0.96 : 0.62,
                0.45 + 0.24 * (0.5 + 0.5 * Math.sin(time * 0.68 + 0.9)),
            ];
            for (let pi = 0; pi < 3; pi++) {
                const py = -1.2 + pi * 2.15;
                const fw = 5.8 * padBars[pi];
                ctx.fillStyle = pi === 1 && vtolStage === 'SPUP' ? P.sigAmber : P.mfdMain;
                ctx.fillRect(3.5, py + 0.25, fw, 0.85);
            }
        } else if (m.id === 'RAIL_OVR') {
            // --- 最右屏（南）：列车区全区态势总览（复古 HUD 磷光绿，30s 调度循环） ---
            ctx.font = 'bold 2.9px monospace';
            ctx.fillStyle = railStage === 'CHK' ? P.sigAmber : P.retroHot;
            ctx.textAlign = 'right';
            ctx.textBaseline = 'top';
            ctx.fillText(railStage, m.scrW * 0.5 - 1.0, -m.scrH * 0.5 + 0.7);

            // 4 个关键子系统在线状态（PW供电 / SG信号 / PL站台 / LG装载）
            const railStates = [
                { active: true,                 warn: false,               val: 0.88 },
                { active: railStage !== 'HOLD', warn: railStage === 'CHK', val: railStage === 'CHK' ? 0.58 : 0.90 },
                { active: railStage === 'LOAD', warn: false,               val: railStage === 'LOAD' ? 0.92 : 0.48 },
                { active: railStage === 'LOAD' || railStage === 'RDY', warn: false, val: Math.max(0.24, railNorm) },
            ];
            for (let k = 0; k < 4; k++) {
                const col = k % 2;
                const row = Math.floor(k / 2);
                const bx = -9.4 + col * 9.6;
                const by = -1.2 + row * 2.15;
                const st = railStates[k];
                ctx.fillStyle = st.warn ? P.sigAmber : (st.active ? P.retroHot : P.retroMain);
                ctx.fillRect(bx + 4.3, by + 0.42, 3.8 * st.val, 0.92);
                ctx.fillStyle = st.warn ? P.sigAmber : (st.active ? P.retroHot : P.retroMid);
                ctx.beginPath();
                ctx.arc(bx + 8.3, by + 0.88, 0.36, 0, Math.PI * 2);
                ctx.fill();
            }

            // 底部全区调度进度条
            const barW = 18.2 * railNorm;
            ctx.fillStyle = railStage === 'CHK' ? P.sigAmber : P.retroMain;
            ctx.fillRect(-9.1, 3.45, barW, 0.85);
            ctx.fillStyle = P.retroHot;
            ctx.fillRect(-9.1 + Math.max(0, barW - 0.8), 3.35, 0.85, 1.05);

            // 极慢刷新扫描条（6.8s 周期，错开左屏 6.2s）
            const scanX = -m.scrW * 0.5 + (((time / 6.8 + 0.4) % 1) * m.scrW);
            ctx.fillStyle = 'rgba(126, 203, 255, 0.10)';
            ctx.fillRect(scanX - 1.2, -m.scrH * 0.5, 2.4, m.scrH);
        }

        ctx.restore();

        // 五块屏外壳底部各自独立错相的硬件状态 LED
        const ledX = m.w * 0.5 - 2.8;
        const ledY = m.h * 0.5 - 1.05;
        let ledCol = P.ledGreen;
        let ledAlpha = 0.78;
        if (m.id === 'SUB_OVR') {
            ledCol = dock.pumpActive ? P.ledAmber : P.ledGreen;
            ledAlpha = 0.60 + 0.30 * Math.sin(time * 1.12 + 0.4);
        } else if (m.id === 'V22_RPM') {
            ledCol = vtolStage === 'SPUP' ? P.ledAmber : P.ledTeal;
            ledAlpha = 0.62 + 0.30 * Math.sin(time * 0.95 + 1.8);
        } else if (m.id === 'V22_WIRE') {
            ledCol = P.ledTeal;
            ledAlpha = 0.66 + 0.26 * Math.sin(time * 0.84 + 3.2);
        } else if (m.id === 'V22_PAD') {
            ledCol = vtolStage === 'RDY' ? P.ledTeal : P.ledGreen;
            ledAlpha = 0.60 + 0.30 * Math.sin(time * 1.04 + 4.5);
        } else {
            ledCol = railStage === 'CHK' ? P.ledAmber : P.ledGreen;
            ledAlpha = 0.58 + 0.32 * Math.sin(time * 0.90 + 2.6);
        }
        ctx.fillStyle = ledCol;
        ctx.globalAlpha = ledAlpha;
        ctx.beginPath();
        ctx.arc(ledX, ledY, 0.68, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1.0;

        ctx.restore();
    }

    // === 2B. 左右两翼操作终端小屏 UI 动态（复古绿菜单选项高亮切换 + 实时参数条 + 指示灯） ===
    for (const term of WING_TERMINALS) {
        const rad = term.thetaDeg * DEG2RAD;
        const tp = polarPt(term.r, rad);
        const isSub = term.id === 'SUB_TERM';
        ctx.save();
        ctx.translate(tp.x, tp.y);
        ctx.rotate(rad);

        const sx = -term.w * 0.5 + 1.25;
        const sy = -term.h * 0.5 + 1.15;

        // 裁切在小屏内绘制动态操作 UI
        ctx.save();
        traceRoundRect(ctx, sx + 0.25, sy + 0.25, term.scrW - 0.5, term.scrH - 0.5, 0.45);
        ctx.clip();

        // 3 条菜单选项行：左终端联动 48s 真实船坞阶段选定当前操作项；右终端按列车调度阶段切换
        const menuRows = isSub ? ['PMP', 'DOR', 'CRN'] : ['SIG', 'PWR', 'LDG'];
        let activeRow = 0;
        let paramFrac = 0.5;
        if (isSub) {
            if (dock.pumpActive) {
                activeRow = 0;
                paramFrac = Math.max(0.15, dock.level || 0);
            } else if (cranesActive) {
                activeRow = 2;
                paramFrac = (loadingCrane && loadingCrane.slewFrac > 0.05) ? loadingCrane.slewFrac : 0.72;
            } else {
                activeRow = dockDoorsUnlocked ? 1 : 0;
                paramFrac = dockDoorsUnlocked ? 0.88 : Math.max(0.15, dock.level || 0);
            }
        } else {
            activeRow = railStage === 'CHK' ? 0 : (railStage === 'HOLD' ? 1 : 2);
            paramFrac = Math.max(0.18, railNorm);
        }

        ctx.font = 'bold 2.0px monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        for (let ri = 0; ri < 3; ri++) {
            const ry = sy + 2.65 + ri * 1.45;
            const isSel = ri === activeRow;
            if (isSel) {
                ctx.fillStyle = 'rgba(43, 122, 212, 0.28)';
                ctx.fillRect(sx + 0.5, ry - 0.55, term.scrW - 1.0, 1.22);
            }
            ctx.fillStyle = isSel ? P.retroHot : 'rgba(126, 203, 255, 0.80)';
            ctx.fillText((isSel ? '>' : ' ') + menuRows[ri], sx + 0.75, ry + 0.05);

            // 每行右侧小型参数值条
            const rowVal = isSel ? paramFrac : (0.35 + 0.22 * ((ri + 1) % 3));
            ctx.fillStyle = isSel ? P.retroHot : 'rgba(71, 166, 255, 0.52)';
            ctx.fillRect(sx + 6.9, ry - 0.28, 3.8 * rowVal, 0.62);
        }

        // 底部参数确认微条
        ctx.fillStyle = 'rgba(31, 93, 181, 0.24)';
        ctx.fillRect(sx + 0.65, sy + term.scrH - 1.05, term.scrW - 1.3, 0.55);
        ctx.fillStyle = P.retroBright;
        ctx.fillRect(sx + 0.65, sy + term.scrH - 1.05, (term.scrW - 1.3) * paramFrac, 0.55);

        ctx.restore();

        // 终端右下硬件状态指示灯（慢节奏错相呼吸）
        const bx = sx + term.scrW + 1.05;
        const ledPulse = 0.52 + 0.38 * (0.5 + 0.5 * Math.sin(time * (isSub ? 1.45 : 1.18) + (isSub ? 0.3 : 2.5)));
        ctx.fillStyle = (isSub && dock.pumpActive) || (!isSub && railStage === 'CHK') ? P.ledAmber : P.ledGreen;
        ctx.globalAlpha = ledPulse;
        ctx.beginPath();
        ctx.arc(bx + 1.25, sy + 7.45, 0.42, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = P.ledGreen;
        ctx.globalAlpha = 0.72;
        ctx.beginPath();
        ctx.arc(bx + 2.45, sy + 7.45, 0.38, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1.0;

        ctx.restore();
    }

    // === 2C. 中三屏下方左区（按钮与开关区）动态指示灯 ===
    {
        const bp = polarPt(60.2, -21.5 * DEG2RAD);
        ctx.save();
        ctx.translate(bp.x, bp.y);
        ctx.rotate(-21.5 * DEG2RAD);

        const pw = 17.6;
        const ph = 11.2;

        // 紧急区顶部双灯：左=安全联锁暗红常侍，右=旋翼试车(SPUP)时亮琥珀警戒
        ctx.fillStyle = P.ledRed;
        ctx.globalAlpha = 0.42 + 0.16 * Math.sin(time * 0.9);
        ctx.beginPath();
        ctx.arc(-pw * 0.5 + 2.75, -ph * 0.5 + 2.32, 0.55, 0, Math.PI * 2);
        ctx.fill();

        const emgWarn = vtolStage === 'SPUP';
        ctx.fillStyle = emgWarn ? P.ledAmber : P.ledAmberDim;
        ctx.globalAlpha = emgWarn ? (0.65 + 0.30 * Math.sin(time * 2.1)) : 0.40;
        ctx.beginPath();
        ctx.arc(-pw * 0.5 + 5.05, -ph * 0.5 + 2.32, 0.55, 0, Math.PI * 2);
        ctx.fill();

        // 右上停机坪控制双指示灯（随起降阶段状态切换）
        ctx.fillStyle = P.ledTeal;
        ctx.globalAlpha = 0.62 + 0.28 * Math.sin(time * 1.1 + 1.4);
        ctx.beginPath();
        ctx.arc(6.5, -3.55, 0.58, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = vtolStage === 'RDY' ? P.ledGreen : P.ledAmber;
        ctx.globalAlpha = 0.55 + 0.35 * (0.5 + 0.5 * Math.sin(time * 1.35 + 2.8));
        ctx.beginPath();
        ctx.arc(6.5, -2.05, 0.58, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1.0;

        ctx.restore();
    }

    // === 2D. 中央键盘右上 3 颗锁定指示灯（慢节奏错相） ===
    {
        const kp = polarPt(60.0, 0);
        ctx.save();
        ctx.translate(kp.x, kp.y);
        const fy = -9.6 * 0.5 + 1.58;
        const baseX = 22.8 * 0.5 - 4.35;
        ctx.fillStyle = P.ledTeal;
        ctx.globalAlpha = 0.80;
        ctx.fillRect(baseX, fy - 0.32, 0.72, 0.65);
        ctx.fillStyle = P.ledGreenDim;
        ctx.globalAlpha = 0.55;
        ctx.fillRect(baseX + 1.18, fy - 0.32, 0.72, 0.65);
        const scrOn = Math.sin(time * (Math.PI * 2 / 5.1) + 0.9) > 0.30;
        ctx.fillStyle = scrOn ? P.ledAmber : P.ledAmberDim;
        ctx.globalAlpha = scrOn ? 0.85 : 0.45;
        ctx.fillRect(baseX + 2.36, fy - 0.32, 0.72, 0.65);
        ctx.globalAlpha = 1.0;
        ctx.restore();
    }

    // === 2E. 右手侧原创八边倒角掌纹识别装置动态（顶部鉴权进度条 + 双轨慢扫描 + 掌心呼吸） ===
    {
        const pp = polarPt(60.2, 21.5 * DEG2RAD);
        ctx.save();
        ctx.translate(pp.x, pp.y);
        ctx.rotate(21.5 * DEG2RAD);

        const bw = 16.4;
        const bh = 11.4;
        const gx = -bw * 0.5 + 1.75;
        const gy = -bh * 0.5 + 3.45;
        const gw = 9.4;
        const gh = 6.7;

        // 1) 顶部横置鉴权条动态（4 格慢速待机校验 + 左右微状态点）
        const barX0 = -bw * 0.5 + 2.85;
        const barY0 = -bh * 0.5 + 1.42;
        const activeCell = Math.floor(time * 0.75) % 4;
        for (let c = 0; c < 4; c++) {
            const lit = (vtolStage === 'SPUP') || (c === activeCell);
            ctx.fillStyle = lit ? P.techCyan : 'rgba(16, 185, 129, 0.24)';
            ctx.fillRect(barX0 + c * 2.15, barY0, 1.65, 0.95);
        }
        // 顶条右侧双微指示灯（待机青绿常亮 + 琥珀验证慢呼吸）
        ctx.fillStyle = P.ledTeal;
        ctx.globalAlpha = 0.68 + 0.25 * Math.sin(time * 1.15);
        ctx.beginPath();
        ctx.arc(bw * 0.5 - 3.0, barY0 + 0.48, 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1.0;

        // 2) 中央掌纹感应窗：4.6s 慢速柔和往返光学扫线 + 掌心待机呼吸（科技感青绿）
        const breath = 0.5 + 0.5 * Math.sin(time * (Math.PI * 2 / 4.6) + 2.1);
        const scanU = 0.5 - 0.5 * Math.cos(time * (Math.PI * 2 / 4.6) + 2.1);
        const scanY = gy + 0.85 + scanU * (gh - 1.7);

        ctx.save();
        ctx.beginPath();
        ctx.rect(gx + 0.4, gy + 0.4, gw - 0.8, gh - 0.8);
        ctx.clip();

        ctx.fillStyle = `rgba(45, 212, 191, ${(0.07 + 0.13 * breath).toFixed(3)})`;
        ctx.fillRect(gx + 1.6, gy + 1.0, gw - 3.2, gh - 1.8);

        ctx.fillStyle = 'rgba(94, 234, 212, 0.24)';
        ctx.fillRect(gx, scanY - 0.9, gw, 1.8);
        ctx.fillStyle = P.techHot;
        ctx.fillRect(gx + 0.5, scanY - 0.22, gw - 1.0, 0.48);

        ctx.restore();

        // 3) 侧边双激光导轨发射点同步随 scanY 微亮
        ctx.fillStyle = P.techCyan;
        ctx.globalAlpha = 0.72;
        ctx.fillRect(gx - 0.45, scanY - 0.35, 0.55, 0.7);
        ctx.fillRect(gx + gw - 0.1, scanY - 0.35, 0.55, 0.7);
        ctx.globalAlpha = 1.0;

        ctx.restore();
    }
}

// -------------------------------------------------------------------------
// 3. 导出道具构造器（2× 超采样静态缓存 + 每帧动态层，零碰撞）
// -------------------------------------------------------------------------
export function getEastControlRoomEastConsoleProp(opts = {}) {
    const crCx = opts.crCx ?? EAST_CURVED_CONSOLE_SPEC.crCx;
    const crCy = opts.crCy ?? EAST_CURVED_CONSOLE_SPEC.crCy;
    const rotDeg = opts.rotDeg ?? EAST_CURVED_CONSOLE_SPEC.rotDeg;
    const rotRad = rotDeg * DEG2RAD;
    const cacheKey = `__l8EastCurvedConsoleStatic_v9_${crCx.toFixed(1)}_${crCy.toFixed(1)}_${rotDeg.toFixed(2)}`;

    // 旋转 +90° + (-6.82°) 后覆盖东台与座椅及阴影，四周余量 >= 5px
    const boxMinX = 14;
    const boxMaxX = 94;
    const boxMinY = -86;
    const boxMaxY = 76;
    const boxW = boxMaxX - boxMinX; // 80
    const boxH = boxMaxY - boxMinY; // 162

    return {
        type: 'east_control_room_east_console',
        cx: crCx + Math.cos(rotRad) * 60,
        cy: crCy + Math.sin(rotRad) * 60,
        x: crCx + boxMinX,
        y: crCy + boxMinY,
        w: boxW,
        h: boxH,
        label: 'EAST CONTROL ROOM EAST CURVED CONSOLE',
        displayName: 'CENTRAL COMMAND CONSOLE 03',
        noCollision: true,
        hideLabel: true,
        draw: (ctx) => {
            if (!window[cacheKey]) {
                const SS = 2;
                const hi = document.createElement('canvas');
                hi.width = boxW * SS;
                hi.height = boxH * SS;
                const hctx = hi.getContext('2d');
                hctx.save();
                hctx.scale(SS, SS);
                hctx.translate(-boxMinX, -boxMinY);
                hctx.rotate(Math.PI * 0.5 + rotRad);
                drawEastConsoleStatic(hctx);
                hctx.restore();

                const baked = document.createElement('canvas');
                baked.width = boxW;
                baked.height = boxH;
                const bctx = baked.getContext('2d');
                bctx.imageSmoothingEnabled = true;
                bctx.imageSmoothingQuality = 'high';
                bctx.drawImage(hi, 0, 0, boxW, boxH);
                window[cacheKey] = baked;
            }

            // 1. 绘制 1:1 烘焙静态层
            ctx.save();
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(window[cacheKey], crCx + boxMinX, crCy + boxMinY);
            ctx.restore();

            // 2. 绘制每帧动态层（围绕圆心旋转 +90° + rotRad 与静态本体严格重合）
            const time = (typeof performance !== 'undefined' && performance.now)
                ? (performance.now() * 0.001)
                : ((Date.now() - MODULE_START_MS) * 0.001);
            ctx.save();
            ctx.translate(crCx, crCy);
            ctx.rotate(Math.PI * 0.5 + rotRad);
            drawEastConsoleDynamic(ctx, time);
            ctx.restore();
        },
    };
}
