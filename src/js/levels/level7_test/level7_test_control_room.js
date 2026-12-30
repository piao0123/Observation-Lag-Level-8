// =========================================================================
// Level 8 东侧房间 · 主控室北侧扇形工作台（扇形控制台 1）与配套操作员座椅
// 架构：
//   - 100% 原创工业船坞铁锈红 + 复古橙色单色 CRT 终端风格，与干船坞吊车/龙门吊成套，
//     零照抄中间房间扇形台或防爆门生物识别盒。
//   - 2× 超采样静态本体一次性下采样至 1:1 逻辑缓存；动态层每帧直连干船坞 48s 实时状态
//     （getDrydockWaterState / getLoadingCraneCycleState / getGantryCraneCycleState），
//     全链路 shadowBlur = 0，纯视觉无碰撞（noCollision: true）。
//   - 精确落在主控室内圈北侧扇形占位范围内：
//       圆心 (2600.4, 1168.9)，半径 R = 51.0..87.0px（径向深 36.0px），
//       世界角 -125°..-55°（跨度 70°，东侧 -55° 边界与东侧弧形控制台占位无缝共边）；
//       配套座椅中心位于 (2600.4, 1134.9)（距圆心 34.0px，坐垫前缘距台面内缘 9.5px）。
// =========================================================================

import { getDrydockWaterState } from './level7_test_submarine.js';
import { getGantryCraneCycleState, getLoadingCraneCycleState } from './level7_test_cranes.js';

const MODULE_START_MS = Date.now();
const DEG2RAD = Math.PI / 180;

// 铁锈红工业船坞配色板（与 level7_test_cranes.js 龙门吊/吊臂成套，带氧化做旧质感）
const PAL = {
    rustHi: '#9a4830',
    rustMid: '#783320',
    rustBase: '#662918',
    rustDark: '#4a1d11',
    rustDeep: '#2e1109',
    rustChip: '#aa5a3d',
    steelHi: '#7b8694',
    steelMid: '#4c5560',
    steelDark: '#2b3138',
    deckHi: '#272c32',
    deckBase: '#1d2126',
    deckDark: '#13161a',
    ink: '#0d0f12',
    rubber: '#17191d',
    crtBg: '#110803',
    crtBgSoft: '#1b0d05',
    amberDim: 'rgba(249, 115, 22, 0.24)',
    amberMid: '#ea580c',
    amberMain: '#fb923c',
    amberBright: '#fed7aa',
    amberHot: '#fff7ed',
    ledGreen: '#22c55e',
    ledGreenDim: '#14532d',
    ledAmber: '#f59e0b',
    ledAmberDim: '#78350f',
    ledRed: '#ef4444',
    ledRedDim: '#5c1414',
};

// 三台控制台（北/东/南）及三把座椅绕主控室圆心整体逆时针旋转角：
// 西侧入口切口在内圈 R=88.0 上对应世界角 -157.3421°（北）与 +143.6977°（南）；
// 旋转前北/南台西沿为 -125.0° / +125.0°，北空档 32.3421°、南空档 18.6977°；
// 整体逆时针旋转 6.8222°（Canvas 坐标系 -6.8222°）后，南北空档严格均为 25.5199°（弧长 39.20px / 弦距 38.66px）。
export const EAST_CONTROL_ROOM_CONSOLES_ROT_DEG = -6.8222;

// 严格对齐已铺好的北侧扇形占位与北侧座椅占位几何
export const EAST_NORTH_CONSOLE_SPEC = {
    crCx: 2600.4,
    crCy: 1168.9,
    rIn: 51.0,
    rOut: 87.0,
    halfAngleDeg: 35.0,     // 局部 -35°..+35° => 逆时针转 6.82° 后世界 -131.82°..-61.82°（跨度 70°）
    rotDeg: EAST_CONTROL_ROOM_CONSOLES_ROT_DEG,
    seatDist: 34.0,         // 座椅中心距圆心 34.0px（随整体同步绕圆心旋转）
    seatWidth: 21.2,
    seatDepth: 19.0,
};

// 局部极坐标转换：theta=0 指向正北 (0, -1)，+theta 顺时针偏东 (+x, -y)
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

// 三块倾斜式 CRT 显示器布局定义（全部严丝合缝落在 r=68..85.6, theta=-32.4°..+32.4° 内）
const MONITORS = [
    { id: 'SUB', thetaDeg: -22.5, r: 76.2, w: 26.2, h: 14.8, scrW: 22.6, scrH: 11.2, tag: 'S726' },
    { id: 'DOCK', thetaDeg: 0.0, r: 76.8, w: 28.0, h: 15.2, scrW: 24.4, scrH: 11.6, tag: 'DOCK' },
    { id: 'CAM', thetaDeg: 22.5, r: 76.2, w: 26.2, h: 14.8, scrW: 22.6, scrH: 11.2, tag: 'CAM4' },
];

// -------------------------------------------------------------------------
// 1. 静态部分绘制（2× 超采样烘焙）
// -------------------------------------------------------------------------
function drawNorthConsoleStatic(ctx) {
    const { rIn, rOut, halfAngleDeg, seatDist } = EAST_NORTH_CONSOLE_SPEC;
    const aStart = -Math.PI * 0.5 - halfAngleDeg * DEG2RAD; // -125°
    const aEnd = -Math.PI * 0.5 + halfAngleDeg * DEG2RAD;   // -55°

    // === 1A. 双层接地接触暗影（零 shadowBlur，与东/南台统一标准） ===
    ctx.save();
    traceSectorRing(ctx, rIn - 4.0, rOut + 1.0, aStart - 0.009, aEnd + 0.009);
    ctx.fillStyle = 'rgba(3, 5, 9, 0.24)';
    ctx.fill();
    traceSectorRing(ctx, rIn - 2.3, rOut + 0.75, aStart - 0.006, aEnd + 0.006);
    ctx.fillStyle = 'rgba(3, 5, 9, 0.64)';
    ctx.fill();
    ctx.restore();

    // === 1B. 扇形重型铁锈红底盘外壳（保持铁锈红底色不变，强化各向异性烤漆金属反光与机加工倒角） ===
    traceSectorRing(ctx, rIn, rOut, aStart, aEnd);
    const hullGrad = ctx.createLinearGradient(-56, -88, 56, -42);
    hullGrad.addColorStop(0.00, '#3b160c');
    hullGrad.addColorStop(0.18, PAL.rustBase);   // #662918 铁锈红主色不变
    hullGrad.addColorStop(0.35, PAL.rustHi);     // #9a4830 受光肩部
    hullGrad.addColorStop(0.42, '#b86142');      // 窄而利落的金属高光脊
    hullGrad.addColorStop(0.48, PAL.rustMid);    // 高光后急坠暗面
    hullGrad.addColorStop(0.66, PAL.rustDark);   // #4a1d11 深反光暗谷
    hullGrad.addColorStop(0.81, '#6f2f1c');      // 次级环境微反光
    hullGrad.addColorStop(1.00, PAL.rustDeep);   // #2e1109
    ctx.fillStyle = hullGrad;
    ctx.fill();
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = 1.45;
    ctx.stroke();

    // 铁锈红金属光影、机加工倒角棱线与做旧斑驳（限定在台体扇形内）
    ctx.save();
    traceSectorRing(ctx, rIn + 0.5, rOut - 0.5, aStart + 0.004, aEnd - 0.004);
    ctx.clip();

    // 径向折面明暗（内外折角压暗、中脊微抬）
    const hullRadGrad = ctx.createRadialGradient(0, 0, rIn, 0, 0, rOut);
    hullRadGrad.addColorStop(0.00, 'rgba(18, 6, 3, 0.36)');
    hullRadGrad.addColorStop(0.10, 'rgba(220, 146, 114, 0.12)');
    hullRadGrad.addColorStop(0.24, 'rgba(20, 8, 4, 0.04)');
    hullRadGrad.addColorStop(0.84, 'rgba(24, 9, 4, 0.18)');
    hullRadGrad.addColorStop(1.00, 'rgba(14, 5, 2, 0.44)');
    ctx.fillStyle = hullRadGrad;
    ctx.fillRect(-62, -92, 124, 50);

    // 窄带斜向金属高光扫带（烤漆冷轧钢板光泽）
    const hullSpecBand = ctx.createLinearGradient(-46, -86, 42, -40);
    hullSpecBand.addColorStop(0.00, 'rgba(224, 152, 118, 0)');
    hullSpecBand.addColorStop(0.37, 'rgba(224, 152, 118, 0.03)');
    hullSpecBand.addColorStop(0.43, 'rgba(232, 166, 134, 0.22)');
    hullSpecBand.addColorStop(0.47, 'rgba(242, 188, 160, 0.12)');
    hullSpecBand.addColorStop(0.52, 'rgba(224, 152, 118, 0)');
    hullSpecBand.addColorStop(0.76, 'rgba(210, 140, 108, 0)');
    hullSpecBand.addColorStop(0.82, 'rgba(210, 140, 108, 0.10)');
    hullSpecBand.addColorStop(0.88, 'rgba(210, 140, 108, 0)');
    hullSpecBand.addColorStop(1.00, 'rgba(210, 140, 108, 0)');
    ctx.fillStyle = hullSpecBand;
    ctx.fillRect(-62, -92, 124, 50);

    // 细密冲压钢板同心微拉丝
    for (let rr = rIn + 1.2; rr <= rOut - 1.2; rr += 1.6) {
        if (rr > 53.5 && rr < 83.0) continue;
        ctx.strokeStyle = (Math.round(rr * 2) % 2 === 0) ? 'rgba(210, 146, 118, 0.09)' : 'rgba(22, 8, 4, 0.24)';
        ctx.lineWidth = 0.48;
        ctx.beginPath();
        ctx.arc(0, 0, rr, aStart + 0.01, aEnd - 0.01);
        ctx.stroke();
    }

    // 机加工外缘与内缘锐利倒角高光（渐变调制，紧贴深暗折边槽）
    const outBevelGrad = ctx.createLinearGradient(-56, -88, 56, -42);
    outBevelGrad.addColorStop(0.0, 'rgba(130, 62, 42, 0.30)');
    outBevelGrad.addColorStop(0.42, 'rgba(222, 142, 108, 0.76)');
    outBevelGrad.addColorStop(0.68, 'rgba(154, 76, 52, 0.38)');
    outBevelGrad.addColorStop(1.0, 'rgba(116, 54, 36, 0.26)');
    ctx.strokeStyle = outBevelGrad;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(0, 0, rOut - 0.95, aStart + 0.01, aEnd - 0.01);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(16, 6, 3, 0.80)';
    ctx.lineWidth = 0.78;
    ctx.beginPath();
    ctx.arc(0, 0, rOut - 1.75, aStart + 0.012, aEnd - 0.012);
    ctx.stroke();

    const inBevelGrad = ctx.createLinearGradient(-44, -56, 44, -36);
    inBevelGrad.addColorStop(0.0, 'rgba(136, 66, 44, 0.34)');
    inBevelGrad.addColorStop(0.41, 'rgba(228, 150, 114, 0.82)');
    inBevelGrad.addColorStop(0.68, 'rgba(158, 78, 52, 0.42)');
    inBevelGrad.addColorStop(1.0, 'rgba(122, 58, 38, 0.30)');
    ctx.strokeStyle = inBevelGrad;
    ctx.lineWidth = 0.92;
    ctx.beginPath();
    ctx.arc(0, 0, rIn + 0.9, aStart + 0.01, aEnd - 0.01);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(16, 6, 3, 0.82)';
    ctx.lineWidth = 0.82;
    ctx.beginPath();
    ctx.arc(0, 0, rIn + 1.7, aStart + 0.012, aEnd - 0.012);
    ctx.stroke();

    // 确定性做旧锈蚀微斑（少量克制，放在接缝与边角处）
    const wearPatches = [
        { deg: -32.2, r: 66.0, rx: 3.4, ry: 1.6, col: 'rgba(170, 90, 61, 0.28)' },
        { deg: -28.0, r: 53.5, rx: 4.2, ry: 1.4, col: 'rgba(46, 17, 9, 0.45)' },
        { deg: 31.8, r: 70.0, rx: 3.2, ry: 1.8, col: 'rgba(170, 90, 61, 0.26)' },
        { deg: 26.5, r: 53.2, rx: 4.0, ry: 1.5, col: 'rgba(46, 17, 9, 0.42)' },
        { deg: -12.0, r: 85.2, rx: 5.0, ry: 1.2, col: 'rgba(165, 86, 56, 0.30)' },
        { deg: 13.5, r: 85.0, rx: 4.6, ry: 1.2, col: 'rgba(38, 15, 9, 0.40)' },
    ];
    for (const wp of wearPatches) {
        const p = polarPt(wp.r, wp.deg * DEG2RAD);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(wp.deg * DEG2RAD);
        ctx.fillStyle = wp.col;
        ctx.beginPath();
        ctx.ellipse(0, 0, wp.rx, wp.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    // 常接触前沿小面积掉漆露底钢微亮（强化烤漆铁壳真实感）
    [
        { deg: -17.5, r: 51.8, rx: 2.3, ry: 0.65 },
        { deg:   7.0, r: 51.8, rx: 2.6, ry: 0.68 },
        { deg:  29.5, r: 52.8, rx: 1.6, ry: 0.55 },
    ].forEach((rub) => {
        const pt = polarPt(rub.r, rub.deg * DEG2RAD);
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(rub.deg * DEG2RAD);
        ctx.fillStyle = 'rgba(154, 168, 182, 0.46)';
        ctx.beginPath();
        ctx.ellipse(0, 0, rub.rx, rub.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(206, 218, 228, 0.56)';
        ctx.beginPath();
        ctx.ellipse(0, -0.14, rub.rx * 0.56, rub.ry * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    });
    ctx.restore();

    // === 1C. 内嵌炭黑金属操作台面（保持炭黑底色不变，强化各向异性冷钢反光、拉丝与凹台倒角） ===
    const deckRIn = 53.4;
    const deckROut = 83.2;
    const deckPad = 1.9 * DEG2RAD;
    traceSectorRing(ctx, deckRIn, deckROut, aStart + deckPad, aEnd - deckPad);
    const deckGrad = ctx.createLinearGradient(-48, -84, 48, -48);
    deckGrad.addColorStop(0.00, PAL.deckDark);   // #13161a
    deckGrad.addColorStop(0.20, PAL.deckBase);   // #1d2126 炭黑主色不变
    deckGrad.addColorStop(0.36, '#2b3139');      // 金属亮肩
    deckGrad.addColorStop(0.43, '#424b56');      // 窄冷钢反光脊
    deckGrad.addColorStop(0.49, '#20252b');      // 急坠暗面
    deckGrad.addColorStop(0.66, '#161a1f');      // 深反光暗谷
    deckGrad.addColorStop(0.81, '#252b33');      // 次级回光
    deckGrad.addColorStop(1.00, PAL.deckDark);
    ctx.fillStyle = deckGrad;
    ctx.fill();
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = 1.15;
    ctx.stroke();

    ctx.save();
    traceSectorRing(ctx, deckRIn + 0.4, deckROut - 0.4, aStart + deckPad + 0.004, aEnd - deckPad - 0.004);
    ctx.clip();

    // 面板窄带斜向金属微反光
    const deckSheen = ctx.createLinearGradient(-42, -82, 40, -44);
    deckSheen.addColorStop(0.00, 'rgba(176, 192, 210, 0)');
    deckSheen.addColorStop(0.39, 'rgba(176, 192, 210, 0.03)');
    deckSheen.addColorStop(0.45, 'rgba(186, 202, 220, 0.16)');
    deckSheen.addColorStop(0.51, 'rgba(176, 192, 210, 0)');
    deckSheen.addColorStop(1.00, 'rgba(176, 192, 210, 0)');
    ctx.fillStyle = deckSheen;
    ctx.fillRect(-58, -88, 116, 48);

    // 细密炭黑钢板同心拉丝
    for (let rr = deckRIn + 1.2; rr < deckROut - 0.8; rr += 1.65) {
        const isHi = Math.floor(rr * 1.3) % 2 === 0;
        ctx.strokeStyle = isHi ? 'rgba(156, 170, 186, 0.11)' : 'rgba(6, 8, 11, 0.28)';
        ctx.lineWidth = 0.48;
        ctx.beginPath();
        ctx.arc(0, 0, rr, aStart + deckPad, aEnd - deckPad);
        ctx.stroke();
    }

    // 凹台内外沿深暗台阶阴影 + 冷钢受光唇线
    ctx.strokeStyle = 'rgba(5, 7, 10, 0.78)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, deckROut - 0.9, aStart + deckPad, aEnd - deckPad);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(5, 7, 10, 0.68)';
    ctx.lineWidth = 1.45;
    ctx.beginPath();
    ctx.arc(0, 0, deckRIn + 0.85, aStart + deckPad, aEnd - deckPad);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(156, 170, 186, 0.48)';
    ctx.lineWidth = 0.58;
    ctx.beginPath();
    ctx.arc(0, 0, deckRIn + 1.8, aStart + deckPad + 0.01, aEnd - deckPad - 0.01);
    ctx.stroke();

    // 常触区细微露钢划痕（暗沟 + 露底细亮丝）
    [
        { deg: -22.0, r: 66.4, len: 5.4, rot:  0.32 },
        { deg:  -7.5, r: 55.3, len: 4.8, rot: -0.20 },
        { deg:   8.0, r: 67.0, len: 5.8, rot: -0.24 },
        { deg:  21.5, r: 55.5, len: 4.6, rot:  0.28 },
    ].forEach((sc) => {
        const pt = polarPt(sc.r, sc.deg * DEG2RAD);
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(sc.deg * DEG2RAD + sc.rot);
        ctx.strokeStyle = 'rgba(5, 7, 10, 0.84)';
        ctx.lineWidth = 0.56;
        ctx.beginPath();
        ctx.moveTo(-sc.len * 0.5, 0);
        ctx.lineTo(sc.len * 0.5, 0);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(168, 184, 200, 0.58)';
        ctx.lineWidth = 0.44;
        ctx.beginPath();
        ctx.moveTo(-sc.len * 0.5, 0.44);
        ctx.lineTo(sc.len * 0.5, 0.44);
        ctx.stroke();
        ctx.restore();
    });
    ctx.restore();

    // 台面三区机加工结构分隔拼缝（深黑缝槽 + 利落冷钢倒角高光棱）
    [-14.5, 14.5].forEach((dDeg) => {
        const rad = dDeg * DEG2RAD;
        const p0 = polarPt(deckRIn + 0.5, rad);
        const p1 = polarPt(67.2, rad);
        ctx.strokeStyle = '#080a0d';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();

        const p0h = polarPt(deckRIn + 0.5, rad + 0.0085);
        const p1h = polarPt(67.0, rad + 0.0085);
        ctx.strokeStyle = 'rgba(156, 170, 186, 0.58)';
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        ctx.moveTo(p0h.x, p0h.y);
        ctx.lineTo(p1h.x, p1h.y);
        ctx.stroke();
    });

    // === 1D. 后缘外侧散热百叶孔 + 穿墙铠装线缆（真实结构依据：CRT 散热与船坞传感线束） ===
    [-29.0, 29.0].forEach((vDeg) => {
        const rad = vDeg * DEG2RAD;
        const p = polarPt(85.0, rad);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(rad);
        ctx.fillStyle = '#120b09';
        ctx.fillRect(-4.6, -1.2, 9.2, 2.4);
        ctx.strokeStyle = PAL.rustHi;
        ctx.lineWidth = 0.5;
        ctx.strokeRect(-4.6, -1.2, 9.2, 2.4);
        ctx.fillStyle = '#3b241c';
        for (let vx = -3.4; vx <= 3.4; vx += 1.7) {
            ctx.fillRect(vx - 0.35, -0.8, 0.7, 1.6);
        }
        ctx.restore();
    });

    // 后部两束双股铠装数据/供电线缆（从 CRT 后罩接入内圈舱壁接线盒）
    [-11.5, 11.5].forEach((cDeg) => {
        const rad = cDeg * DEG2RAD;
        const p = polarPt(84.8, rad);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(rad);
        // 接线压板卡箍
        ctx.fillStyle = PAL.steelMid;
        ctx.fillRect(-3.0, -1.9, 6.0, 1.8);
        ctx.strokeStyle = PAL.ink;
        ctx.lineWidth = 0.6;
        ctx.strokeRect(-3.0, -1.9, 6.0, 1.8);
        // 两根黑色铠装线束
        [-1.3, 1.3].forEach((cxOff) => {
            ctx.strokeStyle = '#14171c';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(cxOff, -0.1);
            ctx.lineTo(cxOff, 2.3);
            ctx.stroke();
            ctx.strokeStyle = '#47505c';
            ctx.lineWidth = 0.55;
            ctx.beginPath();
            ctx.moveTo(cxOff - 0.3, 0.1);
            ctx.lineTo(cxOff - 0.3, 2.1);
            ctx.stroke();
        });
        ctx.restore();
    });

    // 两侧端面边缘检修盖细缝 + 4 颗角部沉头铆钉
    [-33.6, 33.6].forEach((eDeg) => {
        const rad = eDeg * DEG2RAD;
        const p0 = polarPt(56.0, rad);
        const p1 = polarPt(64.5, rad);
        ctx.strokeStyle = 'rgba(13, 15, 18, 0.72)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
        [54.2, 84.8].forEach((rr) => {
            const rp = polarPt(rr, rad);
            ctx.fillStyle = PAL.steelMid;
            ctx.beginPath();
            ctx.arc(rp.x, rp.y, 0.95, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = PAL.ink;
            ctx.lineWidth = 0.48;
            ctx.stroke();
            ctx.fillStyle = '#b4c2d0';
            ctx.beginPath();
            ctx.arc(rp.x - 0.25, rp.y - 0.25, 0.32, 0, Math.PI * 2);
            ctx.fill();
        });
    });

    // 前缘防滑橡胶腕托（正对键盘前缘，供操作员长时间值守手腕承托）
    const wristHalf = 11.8 * DEG2RAD;
    traceSectorRing(ctx, rIn + 0.5, rIn + 3.0, -Math.PI * 0.5 - wristHalf, -Math.PI * 0.5 + wristHalf);
    ctx.fillStyle = PAL.rubber;
    ctx.fill();
    ctx.strokeStyle = '#383f47';
    ctx.lineWidth = 0.65;
    ctx.stroke();

    // === 1E. 三连屏：铁锈红工业 CRT 外壳罩 + 防眩遮光檐 + 屏幕静态基底与标尺 ===
    // 屏幕间铰接钢质联接卡扣
    [-11.2, 11.2].forEach((jDeg) => {
        const rad = jDeg * DEG2RAD;
        const p = polarPt(76.2, rad);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(rad);
        ctx.fillStyle = PAL.steelDark;
        ctx.fillRect(-2.4, -3.6, 4.8, 7.2);
        ctx.strokeStyle = PAL.ink;
        ctx.lineWidth = 0.7;
        ctx.strokeRect(-2.4, -3.6, 4.8, 7.2);
        ctx.fillStyle = PAL.steelHi;
        ctx.fillRect(-1.4, -1.6, 2.8, 0.9);
        ctx.fillRect(-1.4, 0.7, 2.8, 0.9);
        ctx.restore();
    });

    for (const m of MONITORS) {
        const rad = m.thetaDeg * DEG2RAD;
        const p = polarPt(m.r, rad);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(rad);

        // 底部承托悬臂底座影
        ctx.fillStyle = 'rgba(7, 9, 12, 0.55)';
        traceRoundRect(ctx, -m.w * 0.5 - 0.6, -m.h * 0.5 + 0.8, m.w + 1.2, m.h + 1.0, 2.0);
        ctx.fill();

        // 铁锈红重型 CRT 机身外罩（保持铁锈红底色，强化高对比金属折面光影）
        const bezelGrad = ctx.createLinearGradient(-m.w * 0.45, -m.h * 0.5, m.w * 0.45, m.h * 0.5);
        bezelGrad.addColorStop(0.00, '#b05d40');
        bezelGrad.addColorStop(0.24, PAL.rustHi);
        bezelGrad.addColorStop(0.56, PAL.rustBase);
        bezelGrad.addColorStop(0.84, PAL.rustDark);
        bezelGrad.addColorStop(1.00, PAL.rustDeep);
        traceRoundRect(ctx, -m.w * 0.5, -m.h * 0.5, m.w, m.h, 1.8);
        ctx.fillStyle = bezelGrad;
        ctx.fill();
        ctx.strokeStyle = PAL.ink;
        ctx.lineWidth = 1.05;
        ctx.stroke();

        // 顶部与左沿锐利金属倒角高光棱线 + 四角亮钢小螺栓
        ctx.strokeStyle = 'rgba(226, 148, 114, 0.76)';
        ctx.lineWidth = 0.68;
        ctx.beginPath();
        ctx.moveTo(-m.w * 0.5 + 1.5, -m.h * 0.5 + 0.65);
        ctx.lineTo(m.w * 0.5 - 1.5, -m.h * 0.5 + 0.65);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(196, 116, 86, 0.36)';
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        ctx.moveTo(-m.w * 0.5 + 0.65, -m.h * 0.5 + 1.6);
        ctx.lineTo(-m.w * 0.5 + 0.65, m.h * 0.5 - 1.6);
        ctx.stroke();

        // 机身四角亮钢小螺栓
        ctx.fillStyle = '#b0becb';
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => {
            ctx.fillRect(sx * (m.w * 0.5 - 1.4) - 0.4, sy * (m.h * 0.5 - 1.3) - 0.4, 0.8, 0.8);
        });

        // 内凹黑色屏幕护框
        traceRoundRect(ctx, -m.scrW * 0.5 - 0.7, -m.scrH * 0.5 - 0.5, m.scrW + 1.4, m.scrH + 1.0, 1.1);
        ctx.fillStyle = '#090a0c';
        ctx.fill();

        // 压暗的复古橙色单色 CRT 荧光玻璃基底（高对比度，拒绝噪点糊屏）
        traceRoundRect(ctx, -m.scrW * 0.5, -m.scrH * 0.5, m.scrW, m.scrH, 0.8);
        const crtGrad = ctx.createRadialGradient(0, 0, 1.0, 0, 0, m.scrW * 0.65);
        crtGrad.addColorStop(0.0, PAL.crtBgSoft);
        crtGrad.addColorStop(1.0, PAL.crtBg);
        ctx.fillStyle = crtGrad;
        ctx.fill();
        ctx.strokeStyle = 'rgba(234, 88, 12, 0.45)';
        ctx.lineWidth = 0.55;
        ctx.stroke();

        // 极克制的 CRT 横向扫描纹（极低透明度，绝不糊掉前景橙字）
        ctx.strokeStyle = 'rgba(251, 146, 60, 0.07)';
        ctx.lineWidth = 0.45;
        for (let sy = -m.scrH * 0.5 + 1.5; sy < m.scrH * 0.5 - 0.5; sy += 2.0) {
            ctx.beginPath();
            ctx.moveTo(-m.scrW * 0.5 + 0.6, sy);
            ctx.lineTo(m.scrW * 0.5 - 0.6, sy);
            ctx.stroke();
        }

        // 各屏幕静态底图（仅放不变的标尺/框线/艇体静轮廓，动态状态由每帧层叠）
        if (m.id === 'SUB') {
            // 左屏：潜艇轮廓底框与舱室分隔标线
            ctx.strokeStyle = 'rgba(251, 146, 60, 0.58)';
            ctx.lineWidth = 0.7;
            ctx.beginPath();
            // 简洁高辨识度俄亥俄级俯视轮廓（左艉右艏）
            ctx.moveTo(-9.2, 0.5);
            ctx.lineTo(-7.2, -1.6);
            ctx.lineTo(5.6, -1.6);
            ctx.quadraticCurveTo(9.0, -1.4, 9.5, 0.5);
            ctx.quadraticCurveTo(9.0, 2.4, 5.6, 2.6);
            ctx.lineTo(-7.2, 2.6);
            ctx.closePath();
            ctx.stroke();
            // 围壳矩形示意
            ctx.strokeRect(3.4, -0.7, 2.4, 2.4);
            // 左上微型编号
            ctx.font = 'bold 3.3px monospace';
            ctx.fillStyle = 'rgba(251, 146, 60, 0.85)';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
            ctx.fillText('SUB-726', -m.scrW * 0.5 + 1.1, -m.scrH * 0.5 + 0.8);
        } else if (m.id === 'DOCK') {
            // 中屏：船坞水位标尺静态槽 + 右侧分栏横线
            const barX = -m.scrW * 0.5 + 2.2;
            const barY = -m.scrH * 0.5 + 1.4;
            const barW = 4.6;
            const barH = m.scrH - 2.8;
            ctx.strokeStyle = 'rgba(251, 146, 60, 0.65)';
            ctx.lineWidth = 0.65;
            ctx.strokeRect(barX, barY, barW, barH);
            // 刻度线（高/中/低）
            for (let k = 1; k <= 3; k++) {
                const ty = barY + (barH * k) / 4;
                ctx.beginPath();
                ctx.moveTo(barX + barW, ty);
                ctx.lineTo(barX + barW + 1.4, ty);
                ctx.stroke();
            }
            // 右上区隔线
            ctx.strokeStyle = 'rgba(249, 115, 22, 0.30)';
            ctx.lineWidth = 0.5;
            ctx.beginPath();
            ctx.moveTo(-2.8, 0.9);
            ctx.lineTo(m.scrW * 0.5 - 1.2, 0.9);
            ctx.stroke();
        } else if (m.id === 'CAM') {
            // 右屏：船坞区与设备区俯视监控静态框（四角准星 + 坞池框 + 轨道线）
            const sx0 = -m.scrW * 0.5 + 1.1;
            const sy0 = -m.scrH * 0.5 + 1.1;
            const sw = m.scrW - 2.2;
            const sh = m.scrH - 2.2;
            ctx.strokeStyle = 'rgba(251, 146, 60, 0.55)';
            ctx.lineWidth = 0.6;
            // 四角取景框
            const cL = 2.0;
            [
                [sx0, sy0, 1, 1],
                [sx0 + sw, sy0, -1, 1],
                [sx0, sy0 + sh, 1, -1],
                [sx0 + sw, sy0 + sh, -1, -1],
            ].forEach(([cx, cy, dx, dy]) => {
                ctx.beginPath();
                ctx.moveTo(cx + dx * cL, cy);
                ctx.lineTo(cx, cy);
                ctx.lineTo(cx, cy + dy * cL);
                ctx.stroke();
            });
            // 上部：干船坞池斜俯视示意框 + 静止艇体线框
            ctx.strokeStyle = 'rgba(251, 146, 60, 0.42)';
            ctx.lineWidth = 0.55;
            ctx.strokeRect(-8.6, -3.4, 17.2, 4.0);
            ctx.fillStyle = 'rgba(249, 115, 22, 0.22)';
            ctx.fillRect(-6.8, -2.3, 13.4, 1.8);
            // 下部：设备区龙门吊双轨标线
            ctx.strokeStyle = 'rgba(251, 146, 60, 0.38)';
            ctx.beginPath();
            ctx.moveTo(-8.4, 2.2);
            ctx.lineTo(8.4, 2.2);
            ctx.moveTo(-8.4, 3.6);
            ctx.lineTo(8.4, 3.6);
            ctx.stroke();
            ctx.font = 'bold 3.1px monospace';
            ctx.fillStyle = 'rgba(251, 146, 60, 0.80)';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
            ctx.fillText('CAM04', -m.scrW * 0.5 + 1.5, -m.scrH * 0.5 + 0.8);
        }

        // 玻璃右上角极淡斜反光
        ctx.fillStyle = 'rgba(255, 237, 213, 0.06)';
        ctx.beginPath();
        ctx.moveTo(m.scrW * 0.5 - 6.5, -m.scrH * 0.5);
        ctx.lineTo(m.scrW * 0.5, -m.scrH * 0.5);
        ctx.lineTo(m.scrW * 0.5, -m.scrH * 0.5 + 4.5);
        ctx.closePath();
        ctx.fill();

        ctx.restore();
    }

    // === 1F. 台面中央机械键盘（正对操作员座椅，真实键区分区 + 空格键 + 状态指示灯槽） ===
    {
        const kp = polarPt(59.9, 0);
        const kbW = 24.4;
        const kbH = 9.8;
        ctx.save();
        ctx.translate(kp.x, kp.y);

        // 键盘金属托盘底座（深灰黑 + 铁锈红两侧固定卡耳）
        traceRoundRect(ctx, -kbW * 0.5, -kbH * 0.5, kbW, kbH, 1.2);
        ctx.fillStyle = '#15181d';
        ctx.fill();
        ctx.strokeStyle = PAL.steelMid;
        ctx.lineWidth = 0.8;
        ctx.stroke();

        // 两侧铁锈红压块卡耳
        ctx.fillStyle = PAL.rustMid;
        ctx.fillRect(-kbW * 0.5 - 0.8, -2.0, 1.1, 4.0);
        ctx.fillRect(kbW * 0.5 - 0.3, -2.0, 1.1, 4.0);

        // 1) 顶部功能键行 (F1..F8 分组 + 右上 3 颗锁定指示灯槽)
        const fStartX = -kbW * 0.5 + 1.2;
        const fY = -kbH * 0.5 + 1.1;
        for (let i = 0; i < 8; i++) {
            const groupGap = i >= 4 ? 0.9 : 0;
            const fx = fStartX + i * 1.95 + groupGap;
            ctx.fillStyle = i === 0 ? '#8c3c26' : '#303740'; // ESC 键用暗锈红区分
            ctx.fillRect(fx, fY, 1.45, 1.1);
        }
        // 右上角指示灯黑槽底板（动态层点亮 3 颗微型指示灯）
        ctx.fillStyle = '#090b0e';
        ctx.fillRect(kbW * 0.5 - 5.2, fY - 0.1, 4.1, 1.3);

        // 2) 主字母区（3 排真实错列键帽 + 顶部高光）
        const mainX = -kbW * 0.5 + 1.2;
        const rowYs = [fY + 1.8, fY + 3.45, fY + 5.1];
        const rowCounts = [9, 8, 7];
        const rowOffsets = [0, 0.65, 1.3];
        for (let r = 0; r < 3; r++) {
            const ry = rowYs[r];
            for (let c = 0; c < rowCounts[r]; c++) {
                const kx = mainX + rowOffsets[r] + c * 1.72;
                const kw = (r === 1 && c === rowCounts[r] - 1) ? 2.5 : 1.38; // Enter 加宽
                ctx.fillStyle = '#2d333c';
                ctx.fillRect(kx, ry, kw, 1.22);
                ctx.fillStyle = '#48515e';
                ctx.fillRect(kx + 0.15, ry + 0.12, kw - 0.3, 0.35);
            }
            // 左侧 Shift / Tab 加宽键
            if (r === 2) {
                ctx.fillStyle = '#262b33';
                ctx.fillRect(mainX, ry, 1.1, 1.22);
            }
        }

        // 3) 底行：修饰键 + 居中长空格键（清晰辨识真实键盘）
        const botY = fY + 6.75;
        ctx.fillStyle = '#252a32';
        ctx.fillRect(mainX, botY, 2.0, 1.28);
        ctx.fillRect(mainX + 2.4, botY, 1.8, 1.28);
        // 空格键（长条带微高光）
        ctx.fillStyle = '#363e49';
        ctx.fillRect(mainX + 4.6, botY, 7.6, 1.32);
        ctx.fillStyle = '#576270';
        ctx.fillRect(mainX + 5.0, botY + 0.16, 6.8, 0.38);
        ctx.fillStyle = '#252a32';
        ctx.fillRect(mainX + 12.6, botY, 2.2, 1.28);

        // 4) 右侧独立数字/方向小键盘区（清晰分隔槽）
        ctx.strokeStyle = '#0c0e11';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(5.6, fY + 1.6);
        ctx.lineTo(5.6, botY + 1.4);
        ctx.stroke();

        const numX = 6.5;
        for (let r = 0; r < 3; r++) {
            for (let c = 0; c < 3; c++) {
                ctx.fillStyle = '#2c323b';
                ctx.fillRect(numX + c * 1.55, rowYs[r], 1.22, 1.18);
            }
        }
        // 底部方向键倒 T 微排
        ctx.fillStyle = '#38404b';
        ctx.fillRect(numX, botY, 1.22, 1.22);
        ctx.fillRect(numX + 1.55, botY, 1.22, 1.22);
        ctx.fillRect(numX + 3.1, botY, 1.22, 1.22);

        ctx.restore();
    }

    // === 1G. 左侧操作区（左手顺手区：双注/排水推杆 + 双旋钮 + 带保护盖急停按钮） ===
    {
        const lp = polarPt(59.8, -23.5 * DEG2RAD);
        ctx.save();
        ctx.translate(lp.x, lp.y);
        ctx.rotate(-23.5 * DEG2RAD);

        // 左侧工业子面板底框（深灰金属嵌板 + 4 颗螺丝）
        const pw = 18.8;
        const ph = 11.4;
        traceRoundRect(ctx, -pw * 0.5, -ph * 0.5, pw, ph, 1.2);
        ctx.fillStyle = '#181c21';
        ctx.fill();
        ctx.strokeStyle = PAL.steelMid;
        ctx.lineWidth = 0.75;
        ctx.stroke();

        // 1) 右半区（靠近左手）：两根注水/抽水垂直推杆槽（静态滑道，推杆滑块可在动态层微动或固定标位）
        [2.2, 6.2].forEach((sx) => {
            ctx.fillStyle = '#0b0d10';
            ctx.fillRect(sx - 0.9, -4.1, 1.8, 8.2);
            ctx.strokeStyle = '#3d4652';
            ctx.lineWidth = 0.45;
            ctx.strokeRect(sx - 0.9, -4.1, 1.8, 8.2);
            // 两侧刻度微线
            ctx.strokeStyle = '#5c6673';
            for (let ty = -3.2; ty <= 3.2; ty += 1.6) {
                ctx.beginPath();
                ctx.moveTo(sx + 1.1, ty);
                ctx.lineTo(sx + 1.7, ty);
                ctx.stroke();
            }
        });

        // 2) 中左区：两枚滚花模式旋钮（上：水位自动/手动；下：监控通道）
        [-2.2, 2.2].forEach((ry, idx) => {
            const rx = -2.2;
            ctx.fillStyle = '#252b33';
            ctx.beginPath();
            ctx.arc(rx, ry, 2.0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = PAL.steelHi;
            ctx.lineWidth = 0.6;
            ctx.stroke();
            // 旋钮指针刻度
            const ptrA = idx === 0 ? -0.9 : 0.6;
            ctx.strokeStyle = PAL.amberMain;
            ctx.lineWidth = 0.75;
            ctx.beginPath();
            ctx.moveTo(rx, ry);
            ctx.lineTo(rx + Math.cos(ptrA) * 1.65, ry + Math.sin(ptrA) * 1.65);
            ctx.stroke();
        });

        // 3) 左外侧：带黄黑警示圈与透明/金属防误触护盖的红色紧急制动按钮（急停隔离在外侧防误碰）
        const ex = -6.7;
        const ey = 1.6;
        // 警示座圈
        ctx.fillStyle = '#b45309';
        ctx.beginPath();
        ctx.arc(ex, ey, 2.65, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#111317';
        ctx.lineWidth = 0.7;
        ctx.stroke();
        // 红色蘑菇头按钮
        ctx.fillStyle = '#b91c1c';
        ctx.beginPath();
        ctx.arc(ex, ey, 1.85, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(ex - 0.35, ey - 0.35, 0.9, 0, Math.PI * 2);
        ctx.fill();
        // 翻盖式透明防误触保护罩（半透明边框 + 顶部金属铰链）
        ctx.fillStyle = 'rgba(226, 232, 240, 0.14)';
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 0.55;
        ctx.fillRect(ex - 2.6, ey - 2.8, 5.2, 5.4);
        ctx.strokeRect(ex - 2.6, ey - 2.8, 5.2, 5.4);
        ctx.fillStyle = PAL.steelHi;
        ctx.fillRect(ex - 1.6, ey - 3.2, 3.2, 0.8);

        // 左上方：1 枚船坞警报指示灯灯座（仅在真实警报窗亮红）+ 1 枚常规绿灯座
        ctx.fillStyle = '#0d1014';
        ctx.fillRect(-8.3, -4.4, 3.8, 1.9);

        ctx.restore();
    }

    // === 1H. 右手侧：确认微动键 + 全新重构台式斜坡掌纹识别装置 ===
    // 1H-1. 键盘与掌纹装置之间的 2 枚常用确认/通讯实体按键（克制实用）
    {
        const cp = polarPt(59.6, 13.8 * DEG2RAD);
        ctx.save();
        ctx.translate(cp.x, cp.y);
        ctx.rotate(13.8 * DEG2RAD);
        ctx.fillStyle = '#171b20';
        ctx.fillRect(-1.8, -4.2, 3.6, 8.4);
        ctx.strokeStyle = '#3b434f';
        ctx.lineWidth = 0.55;
        ctx.strokeRect(-1.8, -4.2, 3.6, 8.4);
        // 上键：通讯确认（暗绿键帽）；下键：手动锁止（暗橙键帽）
        ctx.fillStyle = '#1f5135';
        ctx.fillRect(-1.1, -3.3, 2.2, 2.5);
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 0.4;
        ctx.strokeRect(-1.1, -3.3, 2.2, 2.5);

        ctx.fillStyle = '#7c3415';
        ctx.fillRect(-1.1, 0.6, 2.2, 2.5);
        ctx.strokeStyle = PAL.amberMain;
        ctx.lineWidth = 0.4;
        ctx.strokeRect(-1.1, 0.6, 2.2, 2.5);
        ctx.restore();
    }

    // 1H-2. 掌纹识别装置本体（完全重构造型：斜角铸铁锈红底座 + 嵌入式光学烟灰扫描板 + 右侧状态条与指示灯）
    {
        const pp = polarPt(59.9, 25.2 * DEG2RAD);
        ctx.save();
        ctx.translate(pp.x, pp.y);
        ctx.rotate(25.2 * DEG2RAD);

        const bw = 15.8;
        const bh = 11.8;

        // 底部投影
        ctx.fillStyle = 'rgba(5, 7, 10, 0.52)';
        traceRoundRect(ctx, -bw * 0.5 - 0.5, -bh * 0.5 + 0.7, bw + 1.0, bh + 0.8, 1.8);
        ctx.fill();

        // 铁锈红倒角金属底座外壳（保持铁锈红底色，强化高对比金属折面与倒角高光）
        const padGrad = ctx.createLinearGradient(-bw * 0.45, -bh * 0.5, bw * 0.45, bh * 0.5);
        padGrad.addColorStop(0.00, '#b05d40');
        padGrad.addColorStop(0.28, PAL.rustHi);
        padGrad.addColorStop(0.64, PAL.rustBase);
        padGrad.addColorStop(1.00, PAL.rustDeep);
        traceRoundRect(ctx, -bw * 0.5, -bh * 0.5, bw, bh, 1.6);
        ctx.fillStyle = padGrad;
        ctx.fill();
        ctx.strokeStyle = PAL.ink;
        ctx.lineWidth = 0.95;
        ctx.stroke();

        // 顶部与左沿锐利金属倒角高光棱线
        ctx.strokeStyle = 'rgba(224, 146, 112, 0.72)';
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.moveTo(-bw * 0.5 + 1.4, -bh * 0.5 + 0.58);
        ctx.lineTo(bw * 0.5 - 1.4, -bh * 0.5 + 0.58);
        ctx.stroke();

        // 四角内六角亮钢固定螺钉
        ctx.fillStyle = '#b0becb';
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => {
            ctx.beginPath();
            ctx.arc(sx * (bw * 0.5 - 1.3), sy * (bh * 0.5 - 1.2), 0.55, 0, Math.PI * 2);
            ctx.fill();
        });

        // 左侧：嵌入式光学掌纹感应玻璃面板（8.8 × 9.2 px，压暗底衬）
        const gx = -bw * 0.5 + 1.4;
        const gy = -bh * 0.5 + 1.3;
        const gw = 8.8;
        const gh = 9.2;
        traceRoundRect(ctx, gx, gy, gw, gh, 1.0);
        ctx.fillStyle = '#0e0906';
        ctx.fill();
        ctx.strokeStyle = '#535d68';
        ctx.lineWidth = 0.7;
        ctx.stroke();

        // 感应板四角微型对准角标
        ctx.strokeStyle = 'rgba(251, 146, 60, 0.50)';
        ctx.lineWidth = 0.5;
        const tL = 1.4;
        [
            [gx + 0.7, gy + 0.7, 1, 1],
            [gx + gw - 0.7, gy + 0.7, -1, 1],
            [gx + 0.7, gy + gh - 0.7, 1, -1],
            [gx + gw - 0.7, gy + gh - 0.7, -1, -1],
        ].forEach(([cx, cy, dx, dy]) => {
            ctx.beginPath();
            ctx.moveTo(cx + dx * tL, cy);
            ctx.lineTo(cx, cy);
            ctx.lineTo(cx, cy + dy * tL);
            ctx.stroke();
        });

        // 面板内静蚀刻掌形引导轮廓（右手自然前伸朝向，拇指偏左、四指朝上）
        const pcx = gx + gw * 0.5 + 0.3;
        const pcy = gy + gh * 0.5 + 1.1;
        ctx.strokeStyle = 'rgba(234, 88, 12, 0.42)';
        ctx.lineWidth = 0.6;
        // 掌心区
        traceRoundRect(ctx, pcx - 2.0, pcy - 1.5, 4.0, 3.6, 1.0);
        ctx.stroke();
        // 四指槽（食/中/无名/小指）
        const fingers = [
            { dx: -1.45, h: 2.3 },
            { dx: -0.45, h: 2.8 },
            { dx: 0.55, h: 2.55 },
            { dx: 1.50, h: 1.95 },
        ];
        ctx.fillStyle = 'rgba(234, 88, 12, 0.30)';
        for (const f of fingers) {
            ctx.fillRect(pcx + f.dx - 0.33, pcy - 1.7 - f.h, 0.66, f.h);
        }
        // 右手拇指（位于掌心左侧偏下）
        ctx.save();
        ctx.translate(pcx - 2.35, pcy + 0.2);
        ctx.rotate(-0.48);
        ctx.fillRect(-0.35, -1.7, 0.7, 2.0);
        ctx.restore();

        // 右侧：小型独立状态显示窗 + 状态指示灯凹槽
        const rx = gx + gw + 1.1;
        const rw = 3.2;
        // 上部微型单色状态屏底框
        ctx.fillStyle = '#120803';
        ctx.fillRect(rx, gy + 0.2, rw, 4.4);
        ctx.strokeStyle = '#47505a';
        ctx.lineWidth = 0.55;
        ctx.strokeRect(rx, gy + 0.2, rw, 4.4);
        // 下部双指示灯黑槽（由动态层按独立节奏点亮）
        ctx.fillStyle = '#0c0e11';
        ctx.fillRect(rx + 0.2, gy + 5.4, rw - 0.4, 3.5);
        ctx.strokeStyle = '#3c434d';
        ctx.lineWidth = 0.45;
        ctx.strokeRect(rx + 0.2, gy + 5.4, rw - 0.4, 3.5);

        ctx.restore();
    }

    // === 1I. 配套操作员座椅（重构工业风：铁锈红冲压钢壳 + 炭灰防滑坐垫 + 五星铸铁底座） ===
    // 椅背朝向圆心 (+y 局部)，坐垫前端朝向北侧控制台 (-y 局部)，中心位于 (0, -seatDist) = (0, -34.0)
    {
        ctx.save();
        ctx.translate(0, -seatDist);

        // 座椅双层接地接触影（与东/南台统一标准）
        ctx.fillStyle = 'rgba(3, 5, 9, 0.24)';
        ctx.beginPath();
        ctx.ellipse(0, 1.3, 12.8, 11.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(3, 5, 9, 0.58)';
        ctx.beginPath();
        ctx.ellipse(0, 1.0, 11.6, 10.4, 0, 0, Math.PI * 2);
        ctx.fill();

        // 1) 五星工业铸铁脚架与脚轮（略探出坐垫四周，体现可转可推结构）
        for (let i = 0; i < 5; i++) {
            const sa = (i * Math.PI * 2) / 5 - Math.PI * 0.5;
            const wx = Math.cos(sa) * 10.4;
            const wy = Math.sin(sa) * 9.4;
            ctx.strokeStyle = '#14181e';
            ctx.lineWidth = 2.15;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(wx, wy);
            ctx.stroke();
            ctx.strokeStyle = '#667382';
            ctx.lineWidth = 0.72;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(wx * 0.85, wy * 0.85);
            ctx.stroke();
            // 脚轮护罩
            ctx.fillStyle = '#2d343d';
            ctx.beginPath();
            ctx.arc(wx, wy, 1.45, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = PAL.ink;
            ctx.lineWidth = 0.5;
            ctx.stroke();
        }

        // 2) 坐垫钢质外框（铁锈红金属渐变 + 前缘高光棱）与炭灰加厚压纹坐垫
        const seatFrameGrad = ctx.createLinearGradient(-9, -7, 9, 6);
        seatFrameGrad.addColorStop(0.00, '#aa563a');
        seatFrameGrad.addColorStop(0.32, PAL.rustMid);
        seatFrameGrad.addColorStop(0.70, PAL.rustBase);
        seatFrameGrad.addColorStop(1.00, PAL.rustDeep);
        traceRoundRect(ctx, -8.8, -7.2, 17.6, 13.0, 3.2);
        ctx.fillStyle = seatFrameGrad;
        ctx.fill();
        ctx.strokeStyle = PAL.ink;
        ctx.lineWidth = 1.0;
        ctx.stroke();

        ctx.strokeStyle = 'rgba(222, 144, 110, 0.58)';
        ctx.lineWidth = 0.58;
        ctx.beginPath();
        ctx.moveTo(-6.0, -6.55);
        ctx.lineTo(6.0, -6.55);
        ctx.stroke();

        // 坐垫本体（炭黑皮革+横向防滑压纹）
        const cushGrad = ctx.createLinearGradient(0, -6.5, 0, 5.2);
        cushGrad.addColorStop(0.0, '#2e343c');
        cushGrad.addColorStop(0.55, '#20242a');
        cushGrad.addColorStop(1.0, '#16191e');
        traceRoundRect(ctx, -7.6, -6.3, 15.2, 11.2, 2.4);
        ctx.fillStyle = cushGrad;
        ctx.fill();
        ctx.strokeStyle = '#47515e';
        ctx.lineWidth = 0.6;
        ctx.stroke();

        // 坐垫三条横向工业压纹缝线
        ctx.strokeStyle = 'rgba(13, 15, 18, 0.72)';
        ctx.lineWidth = 0.65;
        [-3.2, -0.4, 2.4].forEach((cy) => {
            ctx.beginPath();
            ctx.moveTo(-6.2, cy);
            ctx.lineTo(6.2, cy);
            ctx.stroke();
        });

        // 3) 左右悬臂钢管扶手（铁锈红金属渐变支架 + 炭黑橡胶扶手垫）
        [-10.4, 8.2].forEach((ax) => {
            const armGrad = ctx.createLinearGradient(ax, -5.2, ax + 2.2, 4.4);
            armGrad.addColorStop(0.00, '#ad593d');
            armGrad.addColorStop(0.38, PAL.rustMid);
            armGrad.addColorStop(1.00, PAL.rustDeep);
            ctx.fillStyle = armGrad;
            traceRoundRect(ctx, ax, -5.2, 2.2, 9.6, 0.8);
            ctx.fill();
            ctx.strokeStyle = PAL.ink;
            ctx.lineWidth = 0.7;
            ctx.stroke();
            // 黑色防滑橡胶上垫
            ctx.fillStyle = '#1c2026';
            ctx.fillRect(ax + 0.35, -4.4, 1.5, 7.6);
            ctx.fillStyle = '#46505c';
            ctx.fillRect(ax + 0.55, -4.0, 0.45, 6.8);
        });

        // 4) 朝向圆心一侧（+y）的铁锈红冲压钢板弧形靠背（各向异性金属弧面高光）+ 炭灰腰托软垫 + 背后加强筋
        const backGrad = ctx.createLinearGradient(-9.2, 3.4, 9.2, 9.4);
        backGrad.addColorStop(0.00, PAL.rustDeep);
        backGrad.addColorStop(0.24, PAL.rustBase);
        backGrad.addColorStop(0.44, '#b86142');
        backGrad.addColorStop(0.54, PAL.rustMid);
        backGrad.addColorStop(0.78, PAL.rustDark);
        backGrad.addColorStop(1.00, PAL.rustDeep);
        traceRoundRect(ctx, -9.2, 3.4, 18.4, 6.0, 2.8);
        ctx.fillStyle = backGrad;
        ctx.fill();
        ctx.strokeStyle = PAL.ink;
        ctx.lineWidth = 1.05;
        ctx.stroke();

        // 靠背内侧炭灰腰靠软垫
        traceRoundRect(ctx, -7.2, 3.6, 14.4, 3.2, 1.4);
        ctx.fillStyle = '#252a31';
        ctx.fill();
        ctx.strokeStyle = '#4d5663';
        ctx.lineWidth = 0.55;
        ctx.stroke();

        // 靠背外侧中央金属加强脊与锈红上沿锐利金属反光棱
        ctx.fillStyle = PAL.steelMid;
        ctx.fillRect(-1.8, 7.2, 3.6, 2.1);
        ctx.strokeStyle = PAL.ink;
        ctx.lineWidth = 0.55;
        ctx.strokeRect(-1.8, 7.2, 3.6, 2.1);

        ctx.strokeStyle = 'rgba(228, 152, 118, 0.78)';
        ctx.lineWidth = 0.68;
        ctx.beginPath();
        ctx.moveTo(-7.0, 7.0);
        ctx.lineTo(7.0, 7.0);
        ctx.stroke();

        ctx.restore();
    }
}

// -------------------------------------------------------------------------
// 2. 动态层绘制（实时挂钩干船坞 48s 循环 + 独立慢节奏硬件指标与掌纹扫描）
// -------------------------------------------------------------------------
function drawNorthConsoleDynamic(ctx, time) {
    const dock = getDrydockWaterState(time);
    const loadingCrane = getLoadingCraneCycleState(time, dock);
    const gantry = getGantryCraneCycleState(time, dock);

    // === 2A. 三连屏动态内容（复古橙色单色终端，高对比度易读） ===
    for (const m of MONITORS) {
        const rad = m.thetaDeg * DEG2RAD;
        const p = polarPt(m.r, rad);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(rad);

        // 裁切在屏幕玻璃内，避免像素溢出边框
        ctx.save();
        traceRoundRect(ctx, -m.scrW * 0.5 + 0.3, -m.scrH * 0.5 + 0.3, m.scrW - 0.6, m.scrH - 0.6, 0.6);
        ctx.clip();

        if (m.id === 'SUB') {
            // --- 左屏：潜艇状态（直连 48s 干船坞：导弹舱盖开合、前正门、螺旋桨转速） ---
            // 1) 艇身导弹舱盖排状态格（NE/SW 排各取 4 个清晰代表位，随实际 missileOpenNE/SW 亮灭）
            const neArr = dock.missileOpenNE || [];
            const swArr = dock.missileOpenSW || [];
            for (let i = 0; i < 4; i++) {
                const idx = Math.min(neArr.length - 1, i * 2 + 1);
                const openN = neArr[idx] || 0;
                const openS = swArr[idx] || 0;
                const sx = -4.6 + i * 1.9;
                // NE 上排
                ctx.fillStyle = openN > 0.12
                    ? (openN > 0.85 ? PAL.amberHot : PAL.amberBright)
                    : 'rgba(234, 88, 12, 0.25)';
                ctx.fillRect(sx, -1.0, 1.3, 1.0);
                // SW 下排（第 3 格对应 SW #6 吊装作业舱位，装填时额外高亮）
                const isLoadSlot = (i === 2 && loadingCrane && (loadingCrane.stage === 'insert' || loadingCrane.stage === 'dwell' || loadingCrane.stage === 'extract'));
                ctx.fillStyle = isLoadSlot
                    ? PAL.amberHot
                    : (openS > 0.12 ? (openS > 0.85 ? PAL.amberHot : PAL.amberBright) : 'rgba(234, 88, 12, 0.25)');
                ctx.fillRect(sx, 0.8, 1.3, 1.0);
            }

            // 2) 前甲板正门指示点（直连 dock.mainHatchOpen）
            const hatchOpen = dock.mainHatchOpen || 0;
            ctx.fillStyle = hatchOpen > 0.15 ? PAL.amberHot : 'rgba(249, 115, 22, 0.35)';
            ctx.beginPath();
            ctx.arc(7.1, 0.5, hatchOpen > 0.15 ? 1.05 : 0.75, 0, Math.PI * 2);
            ctx.fill();

            // 3) 艇艉螺旋桨转速动态（直连 dock.propSpeed，有水试车时慢转脉冲，干燥时静止）
            const propSpd = dock.propSpeed || 0;
            ctx.save();
            ctx.translate(-9.4, 0.5);
            if (propSpd > 0.04) {
                const pa = time * (2.6 + propSpd * 3.5);
                ctx.strokeStyle = PAL.amberBright;
                ctx.lineWidth = 0.75;
                ctx.beginPath();
                ctx.moveTo(Math.cos(pa) * -1.4, Math.sin(pa) * -1.4);
                ctx.lineTo(Math.cos(pa) * 1.4, Math.sin(pa) * 1.4);
                ctx.stroke();
            } else {
                ctx.fillStyle = 'rgba(249, 115, 22, 0.45)';
                ctx.fillRect(-0.5, -1.0, 1.0, 2.0);
            }
            ctx.restore();

            // 4) 右上简洁状态码（直连真实状态：PROP / HATCH / IDLE）
            let subTag = 'STBY';
            if (hatchOpen > 0.08 || (swArr[5] || 0) > 0.08) subTag = 'OPEN';
            else if (propSpd > 0.05) subTag = 'PROP';
            ctx.font = 'bold 3.3px monospace';
            ctx.fillStyle = subTag === 'OPEN' ? PAL.amberHot : PAL.amberMain;
            ctx.textAlign = 'right';
            ctx.textBaseline = 'top';
            ctx.fillText(subTag, m.scrW * 0.5 - 1.1, -m.scrH * 0.5 + 0.8);

            // 5) 底部微型扫描刷新条（独立慢节奏 5.4s）
            const scanX = -m.scrW * 0.5 + (((time / 5.4) % 1) * m.scrW);
            ctx.fillStyle = 'rgba(251, 146, 60, 0.12)';
            ctx.fillRect(scanX - 1.4, -m.scrH * 0.5, 2.8, m.scrH);
        } else if (m.id === 'DOCK') {
            // --- 中屏：船坞水位、阶段与泵组状态（100% 直连干船坞 48s 循环） ---
            const lvl = Math.max(0, Math.min(1, dock.level || 0));
            const barX = -m.scrW * 0.5 + 2.6;
            const barY = -m.scrH * 0.5 + 1.8;
            const barW = 3.8;
            const barH = m.scrH - 3.6;
            const fillH = barH * lvl;

            // 水位实心动态柱（随注水上升、高水位满格、抽水下降、干燥归零）
            if (fillH > 0.3) {
                ctx.fillStyle = dock.phase === 'high' ? PAL.amberBright : PAL.amberMain;
                ctx.fillRect(barX, barY + (barH - fillH), barW, fillH);
                // 液面顶部亮线
                ctx.fillStyle = PAL.amberHot;
                ctx.fillRect(barX, barY + (barH - fillH), barW, 0.65);
            }

            // 右上：阶段缩写（FLD / HGH / DRN / DRY）与实时水位米数（0.0M..9.8M）
            const phaseLabel =
                dock.phase === 'flood' ? 'FLD' :
                dock.phase === 'high' ? 'HGH' :
                dock.phase === 'drain' ? 'DRN' : 'DRY';
            const meters = (lvl * 9.8).toFixed(1);

            ctx.font = 'bold 4.0px monospace';
            ctx.fillStyle = PAL.amberHot;
            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
            ctx.fillText(phaseLabel, -2.6, -m.scrH * 0.5 + 1.0);

            ctx.font = 'bold 4.1px monospace';
            ctx.fillStyle = PAL.amberBright;
            ctx.textAlign = 'right';
            ctx.fillText(`${meters}`, m.scrW * 0.5 - 0.9, -m.scrH * 0.5 + 1.0);

            // 右下：泵组运行指示（直连 dock.pumpActive，注水/抽水时逐格流动，停留/干燥时待机微亮）
            ctx.font = 'bold 3.0px monospace';
            ctx.fillStyle = 'rgba(251, 146, 60, 0.85)';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText('PMP', -2.6, 3.1);

            const pumpOn = !!dock.pumpActive;
            const flowDir = dock.phase === 'drain' ? -1 : 1;
            for (let pi = 0; pi < 4; pi++) {
                const px = 3.8 + pi * 1.9;
                let active = false;
                if (pumpOn) {
                    const phaseStep = Math.floor(time * 2.4);
                    const hit = ((phaseStep * flowDir) % 4 + 4) % 4;
                    active = (pi === hit || pi === ((hit + 1) % 4));
                }
                ctx.fillStyle = pumpOn
                    ? (active ? PAL.amberHot : PAL.amberMid)
                    : 'rgba(234, 88, 12, 0.24)';
                ctx.fillRect(px, 2.0, 1.35, 2.2);
            }
        } else if (m.id === 'CAM') {
            // --- 右屏：船坞/设备区俯视 CCTV 监控（实时映射龙门吊位置 + 装填吊臂动作 + 慢扫描线） ---
            // 1) 龙门吊实时位置标记（gantry.centerS 262..542 映射到轨道 -7.2..+7.2）
            const gS = (gantry && typeof gantry.centerS === 'number') ? gantry.centerS : 542.0;
            const gNorm = Math.max(0, Math.min(1, (gS - 262.0) / (542.0 - 262.0)));
            const gx = -6.8 + gNorm * 13.6;
            ctx.fillStyle = (gantry && gantry.moving) ? PAL.amberHot : PAL.amberMain;
            ctx.fillRect(gx - 1.2, 1.6, 2.4, 2.6);

            // 2) 装填吊臂实时摆动线（随 loadingCrane.slewFrac 0..1 从设备区摆向潜艇舱位）
            const slew = (loadingCrane && typeof loadingCrane.slewFrac === 'number') ? loadingCrane.slewFrac : 0;
            const baseX = -1.6;
            const baseY = 3.0;
            const tipX = -1.6 + 2.8;
            const tipY = 1.6 - slew * 3.4;
            ctx.strokeStyle = slew > 0.05 ? PAL.amberHot : PAL.amberBright;
            ctx.lineWidth = 0.85;
            ctx.beginPath();
            ctx.moveTo(baseX, baseY);
            ctx.lineTo(tipX, tipY);
            ctx.stroke();
            ctx.fillStyle = PAL.amberHot;
            ctx.fillRect(tipX - 0.65, tipY - 0.65, 1.3, 1.3);

            // 3) 右上慢速 REC 录像红/橙点（独立 1.8s 慢节奏）
            const recOn = Math.sin(time * (Math.PI * 2 / 1.8)) > -0.15;
            if (recOn) {
                ctx.fillStyle = PAL.amberHot;
                ctx.beginPath();
                ctx.arc(m.scrW * 0.5 - 2.3, -m.scrH * 0.5 + 2.1, 0.75, 0, Math.PI * 2);
                ctx.fill();
            }

            // 4) 模拟老式闭路监控慢速纵向刷新扫描线（独立 4.6s 周期）
            const sweepY = -m.scrH * 0.5 + (((time / 4.6) % 1) * m.scrH);
            ctx.fillStyle = 'rgba(254, 215, 170, 0.16)';
            ctx.fillRect(-m.scrW * 0.5, sweepY - 0.9, m.scrW, 1.8);
            ctx.fillStyle = 'rgba(255, 247, 237, 0.45)';
            ctx.fillRect(-m.scrW * 0.5, sweepY, m.scrW, 0.45);
        }

        ctx.restore();

        // 屏幕边框底部硬件状态 LED（三块屏各自独立慢节奏、错开相位，绝不齐闪）
        const ledX = m.w * 0.5 - 3.0;
        const ledY = m.h * 0.5 - 1.1;
        let ledColor = PAL.ledGreen;
        let ledAlpha = 0.85;
        if (m.id === 'SUB') {
            // 左屏状态灯：平时常绿慢呼吸，潜艇警示窗期间转橙
            const warn = (dock.sailWarnPulse || 0) > 0.25;
            ledColor = warn ? PAL.ledAmber : PAL.ledGreen;
            ledAlpha = warn ? 0.95 : (0.58 + 0.34 * Math.sin(time * 1.15));
        } else if (m.id === 'DOCK') {
            // 中屏状态灯：泵组运行（注水/抽水）亮橙，稳定阶段常绿
            ledColor = dock.pumpActive ? PAL.ledAmber : PAL.ledGreen;
            ledAlpha = dock.pumpActive
                ? (0.65 + 0.35 * Math.sin(time * 2.1 + 1.1))
                : (0.62 + 0.28 * Math.sin(time * 0.9 + 2.4));
        } else {
            // 右屏状态灯：CCTV 链路常绿极慢心跳
            ledColor = PAL.ledGreen;
            ledAlpha = 0.60 + 0.32 * Math.sin(time * 1.35 + 4.0);
        }
        ctx.fillStyle = ledColor;
        ctx.globalAlpha = ledAlpha;
        ctx.beginPath();
        ctx.arc(ledX, ledY, 0.72, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1.0;

        ctx.restore();
    }

    // === 2B. 中央键盘右上角 3 颗锁定指示灯（慢节奏错开，绿=正常/橙=待机） ===
    {
        const kp = polarPt(59.9, 0);
        ctx.save();
        ctx.translate(kp.x, kp.y);
        const fy = -9.8 * 0.5 + 1.65;
        const baseX = 24.4 * 0.5 - 4.5;
        // NUM 常绿
        ctx.fillStyle = PAL.ledGreen;
        ctx.globalAlpha = 0.78;
        ctx.fillRect(baseX, fy - 0.35, 0.75, 0.7);
        // CAP 微暗
        ctx.fillStyle = PAL.ledGreenDim;
        ctx.globalAlpha = 0.55;
        ctx.fillRect(baseX + 1.25, fy - 0.35, 0.75, 0.7);
        // SCR 随数据通信慢闪暗橙（独立 4.1s 周期）
        const scrOn = Math.sin(time * (Math.PI * 2 / 4.1) + 0.7) > 0.35;
        ctx.fillStyle = scrOn ? PAL.ledAmber : PAL.ledAmberDim;
        ctx.globalAlpha = scrOn ? 0.85 : 0.45;
        ctx.fillRect(baseX + 2.5, fy - 0.35, 0.75, 0.7);
        ctx.globalAlpha = 1.0;
        ctx.restore();
    }

    // === 2C. 左侧操作区动态：注/排水推杆手柄随实时水泵状态位置联动 + 警报/正常指示灯 ===
    {
        const lp = polarPt(59.8, -23.5 * DEG2RAD);
        ctx.save();
        ctx.translate(lp.x, lp.y);
        ctx.rotate(-23.5 * DEG2RAD);

        // 推杆 1（注水阀）：注水段推至上端 (-2.6)，其余回到中低位 (+1.8)
        const floodY = dock.phase === 'flood' ? -2.4 : 1.8;
        // 推杆 2（排水泵）：抽水段推至上端 (-2.4)，其余回到中低位 (+1.8)
        const drainY = dock.phase === 'drain' ? -2.4 : 1.8;
        [
            { sx: 2.2, sy: floodY, active: dock.phase === 'flood' },
            { sx: 6.2, sy: drainY, active: dock.phase === 'drain' },
        ].forEach((sl) => {
            ctx.fillStyle = PAL.steelHi;
            ctx.fillRect(sl.sx - 1.5, sl.sy - 0.85, 3.0, 1.7);
            ctx.strokeStyle = PAL.ink;
            ctx.lineWidth = 0.55;
            ctx.strokeRect(sl.sx - 1.5, sl.sy - 0.85, 3.0, 1.7);
            ctx.fillStyle = sl.active ? PAL.amberHot : PAL.rustHi;
            ctx.fillRect(sl.sx - 1.0, sl.sy - 0.25, 2.0, 0.5);
        });

        // 左上双指示灯：左=红（仅在船坞/潜艇真实预警窗或吊臂预警窗亮红，其余暗灭）；右=绿（系统供电正常慢呼吸）
        const hazardActive =
            (dock.dockWarnPulse || 0) > 0.2 ||
            (dock.sailWarnPulse || 0) > 0.2 ||
            (loadingCrane && (loadingCrane.beaconPulse || 0) > 0.25);

        ctx.fillStyle = hazardActive ? PAL.ledRed : PAL.ledRedDim;
        ctx.globalAlpha = hazardActive ? 0.95 : 0.40;
        ctx.beginPath();
        ctx.arc(-7.3, -3.45, 0.72, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = PAL.ledGreen;
        ctx.globalAlpha = 0.65 + 0.25 * Math.sin(time * 0.85 + 1.9);
        ctx.beginPath();
        ctx.arc(-5.5, -3.45, 0.72, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1.0;

        ctx.restore();
    }

    // === 2D. 右手侧掌纹识别装置动态（慢速扫描光带 + 掌形微呼吸 + 独立状态条与待机灯） ===
    {
        const pp = polarPt(59.9, 25.2 * DEG2RAD);
        ctx.save();
        ctx.translate(pp.x, pp.y);
        ctx.rotate(25.2 * DEG2RAD);

        const bw = 15.8;
        const bh = 11.8;
        const gx = -bw * 0.5 + 1.4;
        const gy = -bh * 0.5 + 1.3;
        const gw = 8.8;
        const gh = 9.2;

        // 1) 扫描板内缓慢呼吸的掌纹感应光 + 3.8s 慢速往返扫描光带
        const breath = 0.5 + 0.5 * Math.sin(time * (Math.PI * 2 / 3.8));
        const scanU = 0.5 - 0.5 * Math.cos(time * (Math.PI * 2 / 3.8)); // 0..1 往返
        const scanY = gy + 1.0 + scanU * (gh - 2.0);

        ctx.save();
        traceRoundRect(ctx, gx + 0.4, gy + 0.4, gw - 0.8, gh - 0.8, 0.7);
        ctx.clip();

        // 掌心柔光呼吸（克制暖橙，不爆闪）
        ctx.fillStyle = `rgba(249, 115, 22, ${(0.08 + 0.14 * breath).toFixed(3)})`;
        ctx.fillRect(gx + 1.6, gy + 1.4, gw - 3.2, gh - 2.4);

        // 柔和光学扫描光带 + 清晰主扫线
        ctx.fillStyle = 'rgba(251, 146, 60, 0.26)';
        ctx.fillRect(gx, scanY - 1.0, gw, 2.0);
        ctx.fillStyle = PAL.amberBright;
        ctx.fillRect(gx + 0.5, scanY - 0.25, gw - 1.0, 0.55);

        ctx.restore();

        // 2) 右侧微型状态显示屏动态格（干船坞处于吊装敏感干期时全格高戒备，其余慢速待机格）
        const rx = gx + gw + 1.1;
        const rw = 3.2;
        const highSec = dock.phase === 'dry';
        for (let b = 0; b < 3; b++) {
            const by = gy + 0.9 + b * 1.15;
            const lit = highSec
                ? true
                : (((Math.floor(time * 0.9) + b) % 3) === 0);
            ctx.fillStyle = lit ? (highSec ? PAL.amberBright : PAL.amberMain) : 'rgba(234, 88, 12, 0.22)';
            ctx.fillRect(rx + 0.55, by, rw - 1.1, 0.65);
        }

        // 3) 右下双硬件状态灯（上：橙色待机慢呼吸 3.2s 周期；下：绿色就绪常亮微脉动 5.1s 周期）
        const amberPulse = 0.42 + 0.52 * (0.5 + 0.5 * Math.sin(time * (Math.PI * 2 / 3.2) + 0.4));
        ctx.fillStyle = PAL.ledAmber;
        ctx.globalAlpha = amberPulse;
        ctx.beginPath();
        ctx.arc(rx + rw * 0.5, gy + 6.35, 0.68, 0, Math.PI * 2);
        ctx.fill();

        const greenPulse = 0.62 + 0.28 * Math.sin(time * (Math.PI * 2 / 5.1) + 2.2);
        ctx.fillStyle = PAL.ledGreen;
        ctx.globalAlpha = greenPulse;
        ctx.beginPath();
        ctx.arc(rx + rw * 0.5, gy + 8.0, 0.68, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1.0;

        ctx.restore();
    }
}

// -------------------------------------------------------------------------
// 3. 导出道具构造器（2× 超采样静态缓存 + 实时动态层，无碰撞）
// -------------------------------------------------------------------------
export function getEastControlRoomNorthConsoleProp(opts = {}) {
    const crCx = opts.crCx ?? EAST_NORTH_CONSOLE_SPEC.crCx;
    const crCy = opts.crCy ?? EAST_NORTH_CONSOLE_SPEC.crCy;
    const rotDeg = opts.rotDeg ?? EAST_NORTH_CONSOLE_SPEC.rotDeg;
    const rotRad = rotDeg * DEG2RAD;
    const cacheKey = `__l8EastNorthConsoleStatic_v3_${crCx.toFixed(1)}_${crCy.toFixed(1)}_${rotDeg.toFixed(2)}`;

    // 静态离屏缓存逻辑包围盒（覆盖逆时针旋转 6.82° 后的北台与座椅及阴影，四周余量 >= 5px）
    const boxMinX = -70;
    const boxMaxX = 60;
    const boxMinY = -94;
    const boxMaxY = -14;
    const boxW = boxMaxX - boxMinX; // 130
    const boxH = boxMaxY - boxMinY; // 80

    return {
        type: 'east_control_room_north_console',
        cx: crCx + Math.sin(rotRad) * 60,
        cy: crCy - Math.cos(rotRad) * 60,
        x: crCx + boxMinX,
        y: crCy + boxMinY,
        w: boxW,
        h: boxH,
        label: 'EAST CONTROL ROOM NORTH SECTOR CONSOLE 1',
        displayName: 'DOCK MONITORING CONSOLE 01',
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
                hctx.rotate(rotRad);
                drawNorthConsoleStatic(hctx);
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

            // 2. 绘制每帧动态层（与干船坞/吊车共用同一高精度时钟，绕圆心同步旋转，零漂移）
            const time = (typeof performance !== 'undefined' && performance.now)
                ? (performance.now() * 0.001)
                : ((Date.now() - MODULE_START_MS) * 0.001);
            ctx.save();
            ctx.translate(crCx, crCy);
            ctx.rotate(rotRad);
            drawNorthConsoleDynamic(ctx, time);
            ctx.restore();
        },
    };
}

// =========================================================================
// 4. 南侧扇形工作台 2（旧不锈钢主体 + 复古绿色磷光列车监控三连屏 + 配套旧不锈钢座椅）
//    朝向与北台严格相差 180°：贴南侧内圈 (+55°..+125°)，座椅中心在 (2600.4, 1202.9)，
//    操作者面朝正南：左手=东侧操控区，正前=键盘与三连屏（内容正对操作者），右手=西侧掌纹装置。
// =========================================================================

// 旧不锈钢哑光做旧配色板（中灰银哑光底色，显著亮于潜艇但彻底压掉抛光锃亮感；叠加氧化暗斑、手油污渍与局部磨痕）
const STAINLESS_PAL = {
    ssSpec: '#bcc5ce',                      // 克制的局部磨亮露银（绝非刺眼白高光）
    ssHi: '#9ca6b0',                        // 哑光受光灰银
    ssMid: '#8b959f',                       // 旧不锈钢哑光中灰银主色（明显亮于潜艇）
    ssBase: '#7c8690',                      // 漫反射灰银基调
    ssDark: '#67717b',                      // 折面背光旧钢
    ssDeep: '#4d5660',                      // 接缝暗边
    ssTarnish: 'rgba(84, 72, 56, 0.42)',    // 大面积氧化发暗暖灰褐斑块
    ssOxide: 'rgba(64, 58, 50, 0.36)',      // 深层氧化与积灰暗痕
    ssGrime: 'rgba(46, 44, 40, 0.38)',      // 常触区手油污渍与缝隙积灰
    ssBrushHi: 'rgba(206, 214, 222, 0.08)', // 若有若无的哑光微拉丝
    ssBrushLo: 'rgba(46, 52, 60, 0.09)',    // 极淡拉丝暗纹
    steelHi: '#95a0aa',
    steelMid: '#6d7782',
    steelDark: '#424b55',
    deckHi: '#8a949e',                      // 哑光旧不锈钢操作面板（低反差漫反射灰银）
    deckBase: '#7c8690',
    deckDark: '#69737d',
    ink: '#1a2028',
    rubber: '#1d2229',
    crtBg: '#041007',
    crtBgSoft: '#081b0e',
    grnDim: 'rgba(34, 197, 94, 0.24)',
    grnMid: '#16a34a',
    grnMain: '#4ade80',
    grnBright: '#bbf7d0',
    grnHot: '#ecfdf5',
    sigAmber: '#fbbf24',
    sigRed: '#f87171',
    ledGreen: '#22c55e',
    ledGreenDim: '#14532d',
    ledAmber: '#f59e0b',
    ledAmberDim: '#78350f',
    ledRed: '#ef4444',
    ledRedDim: '#5c1414',
};

export const EAST_SOUTH_CONSOLE_SPEC = {
    crCx: 2600.4,
    crCy: 1168.9,
    rIn: 51.0,
    rOut: 87.0,
    halfAngleDeg: 35.0,     // 旋转 180° + (-6.82°) 后对应世界 +48.18°..+118.18°（东侧 +48.18° 与东台共边）
    rotDeg: EAST_CONTROL_ROOM_CONSOLES_ROT_DEG,
    seatDist: 34.0,         // 座椅中心距圆心 34.0px（随整体同步绕圆心旋转）
    seatWidth: 21.2,
    seatDepth: 19.0,
};

// 南台三连屏定义（在 180° 旋转后的操作者局部坐标系内：左=列车编组、中=轨道信号道岔、右=车站俯视监控）
const SOUTH_MONITORS = [
    { id: 'TRAIN', thetaDeg: -22.5, r: 76.2, w: 26.2, h: 14.8, scrW: 22.6, scrH: 11.2, tag: 'TRN6' },
    { id: 'SIGNAL', thetaDeg: 0.0, r: 76.8, w: 28.0, h: 15.2, scrW: 24.4, scrH: 11.6, tag: 'SIG2' },
    { id: 'STATION', thetaDeg: 22.5, r: 76.2, w: 26.2, h: 14.8, scrW: 22.6, scrH: 11.2, tag: 'STN1' },
];

// -------------------------------------------------------------------------
// 4A. 南侧扇形工作台 2 静态部分（在已旋转 180° 的操作者局部坐标系下绘制）
// -------------------------------------------------------------------------
function drawSouthConsoleStatic(ctx) {
    const { rIn, rOut, halfAngleDeg, seatDist } = EAST_SOUTH_CONSOLE_SPEC;
    const aStart = -Math.PI * 0.5 - halfAngleDeg * DEG2RAD;
    const aEnd = -Math.PI * 0.5 + halfAngleDeg * DEG2RAD;
    const P = STAINLESS_PAL;

    // === 4A-1. 双层接地接触暗影（零 shadowBlur，与东/北台统一标准） ===
    ctx.save();
    traceSectorRing(ctx, rIn - 4.0, rOut + 1.0, aStart - 0.009, aEnd + 0.009);
    ctx.fillStyle = 'rgba(3, 5, 9, 0.24)';
    ctx.fill();
    traceSectorRing(ctx, rIn - 2.3, rOut + 0.75, aStart - 0.006, aEnd + 0.006);
    ctx.fillStyle = 'rgba(3, 5, 9, 0.64)';
    ctx.fill();
    ctx.restore();

    // === 4A-2. 扇形旧不锈钢底盘外壳（保持灰银底色不变，强化各向异性拉丝金属反射与机加工倒角） ===
    traceSectorRing(ctx, rIn, rOut, aStart, aEnd);
    const hullGrad = ctx.createLinearGradient(-56, -88, 56, -42);
    hullGrad.addColorStop(0.00, '#5b646e');
    hullGrad.addColorStop(0.20, P.ssBase);     // #7c8690 旧不锈钢灰银主色不变
    hullGrad.addColorStop(0.36, '#949fa9');    // 金属受光肩部
    hullGrad.addColorStop(0.43, '#b0bac4');    // 窄而利落的冷不锈钢高光脊
    hullGrad.addColorStop(0.49, '#737d87');    // 高光后急坠暗面
    hullGrad.addColorStop(0.66, '#636d77');    // 冷却反光暗谷
    hullGrad.addColorStop(0.81, '#858f99');    // 次级微回光
    hullGrad.addColorStop(1.00, '#58616b');
    ctx.fillStyle = hullGrad;
    ctx.fill();
    ctx.strokeStyle = P.ink;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // 旧不锈钢金属光影、机加工倒角棱线与氧化做旧层
    ctx.save();
    traceSectorRing(ctx, rIn + 0.5, rOut - 0.5, aStart + 0.004, aEnd - 0.004);
    ctx.clip();

    // 径向折面明暗（内外缘折角压暗、中脊微抬）
    const hullRadGrad = ctx.createRadialGradient(0, 0, rIn, 0, 0, rOut);
    hullRadGrad.addColorStop(0.00, 'rgba(26, 30, 34, 0.28)');
    hullRadGrad.addColorStop(0.10, 'rgba(220, 228, 236, 0.14)');
    hullRadGrad.addColorStop(0.24, 'rgba(34, 38, 42, 0.04)');
    hullRadGrad.addColorStop(0.84, 'rgba(34, 32, 30, 0.16)');
    hullRadGrad.addColorStop(1.00, 'rgba(22, 24, 28, 0.36)');
    ctx.fillStyle = hullRadGrad;
    ctx.fillRect(-60, -92, 120, 48);

    // 窄带斜向各向异性拉丝金属高光扫带
    const hullSpecBand = ctx.createLinearGradient(-46, -86, 42, -40);
    hullSpecBand.addColorStop(0.00, 'rgba(228, 236, 244, 0)');
    hullSpecBand.addColorStop(0.38, 'rgba(228, 236, 244, 0.03)');
    hullSpecBand.addColorStop(0.44, 'rgba(236, 242, 248, 0.22)');
    hullSpecBand.addColorStop(0.47, 'rgba(244, 248, 252, 0.14)');
    hullSpecBand.addColorStop(0.52, 'rgba(228, 236, 244, 0)');
    hullSpecBand.addColorStop(0.76, 'rgba(218, 226, 234, 0)');
    hullSpecBand.addColorStop(0.82, 'rgba(218, 226, 234, 0.11)');
    hullSpecBand.addColorStop(0.88, 'rgba(218, 226, 234, 0)');
    hullSpecBand.addColorStop(1.00, 'rgba(218, 226, 234, 0)');
    ctx.fillStyle = hullSpecBand;
    ctx.fillRect(-60, -92, 120, 48);

    // 细密拉丝暗/亮微纹
    for (let rr = rIn + 1.2; rr <= rOut - 1.2; rr += 1.55) {
        if (rr > 53.5 && rr < 83.0) continue;
        ctx.strokeStyle = (Math.round(rr * 2) % 2 === 0) ? 'rgba(224, 232, 240, 0.13)' : 'rgba(34, 40, 48, 0.16)';
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        ctx.arc(0, 0, rr, aStart + 0.01, aEnd - 0.01);
        ctx.stroke();
    }

    // 机加工外缘与内缘锐利倒角高光（渐变调制，紧贴暗折槽）
    const outBevelGrad = ctx.createLinearGradient(-56, -88, 56, -42);
    outBevelGrad.addColorStop(0.0, 'rgba(128, 138, 148, 0.28)');
    outBevelGrad.addColorStop(0.42, 'rgba(222, 230, 238, 0.72)');
    outBevelGrad.addColorStop(0.68, 'rgba(154, 164, 174, 0.36)');
    outBevelGrad.addColorStop(1.0, 'rgba(118, 128, 138, 0.24)');
    ctx.strokeStyle = outBevelGrad;
    ctx.lineWidth = 0.88;
    ctx.beginPath();
    ctx.arc(0, 0, rOut - 0.9, aStart + 0.012, aEnd - 0.012);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(22, 26, 32, 0.66)';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.arc(0, 0, rOut - 1.7, aStart + 0.012, aEnd - 0.012);
    ctx.stroke();

    const inBevelGrad = ctx.createLinearGradient(-44, -56, 44, -36);
    inBevelGrad.addColorStop(0.0, 'rgba(136, 146, 156, 0.32)');
    inBevelGrad.addColorStop(0.41, 'rgba(228, 236, 244, 0.78)');
    inBevelGrad.addColorStop(0.68, 'rgba(160, 170, 180, 0.40)');
    inBevelGrad.addColorStop(1.0, 'rgba(124, 134, 144, 0.28)');
    ctx.strokeStyle = inBevelGrad;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(0, 0, rIn + 0.88, aStart + 0.012, aEnd - 0.012);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(22, 26, 32, 0.68)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(0, 0, rIn + 1.68, aStart + 0.012, aEnd - 0.012);
    ctx.stroke();

    // 非均匀旧化：边框氧化发暗斑块、两侧角部积灰与手触污渍
    const rimWear = [
        { deg: -31.5, r: 70.0, rx: 6.5, ry: 3.4, col: P.ssTarnish },
        { deg: -26.8, r: 52.4, rx: 7.4, ry: 2.2, col: P.ssGrime },
        { deg: -15.5, r: 85.4, rx: 8.5, ry: 2.2, col: P.ssOxide },
        { deg: 3.0, r: 85.6, rx: 7.0, ry: 2.0, col: P.ssTarnish },
        { deg: 17.5, r: 85.2, rx: 8.2, ry: 2.4, col: P.ssTarnish },
        { deg: 31.2, r: 67.0, rx: 6.2, ry: 3.4, col: P.ssOxide },
        { deg: 24.0, r: 52.5, rx: 6.8, ry: 2.3, col: P.ssGrime },
        { deg: 29.5, r: 85.0, rx: 5.8, ry: 2.2, col: P.ssGrime },
    ];
    for (const wm of rimWear) {
        const pt = polarPt(wm.r, wm.deg * DEG2RAD);
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(wm.deg * DEG2RAD);
        const rg = ctx.createRadialGradient(0, 0, 0.5, 0, 0, wm.rx);
        rg.addColorStop(0.0, wm.col);
        rg.addColorStop(1.0, 'rgba(60, 54, 46, 0)');
        ctx.scale(1.0, wm.ry / wm.rx);
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(0, 0, wm.rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    // 小面积常接触边缘磨亮（带细锐金属磨光芯）
    [
        { deg: -7.5, r: 51.8, rx: 3.2, ry: 0.85 },
        { deg: 10.2, r: 51.8, rx: 2.8, ry: 0.80 },
    ].forEach((rub) => {
        const pt = polarPt(rub.r, rub.deg * DEG2RAD);
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(rub.deg * DEG2RAD);
        ctx.fillStyle = 'rgba(208, 216, 224, 0.42)';
        ctx.beginPath();
        ctx.ellipse(0, 0, rub.rx, rub.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(236, 242, 248, 0.56)';
        ctx.beginPath();
        ctx.ellipse(0, -0.14, rub.rx * 0.56, rub.ry * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    });
    ctx.restore();

    // === 4A-3. 内嵌旧不锈钢操作面板（保持灰银底色不变，强化各向异性金属反光 + 凹台倒角 + 既有氧化与划痕） ===
    const deckRIn = 53.4;
    const deckROut = 83.2;
    const deckPad = 1.9 * DEG2RAD;
    traceSectorRing(ctx, deckRIn, deckROut, aStart + deckPad, aEnd - deckPad);
    const deckGrad = ctx.createLinearGradient(-48, -84, 48, -48);
    deckGrad.addColorStop(0.00, '#5f6973');
    deckGrad.addColorStop(0.20, P.deckBase);   // #7c8690 主色不变
    deckGrad.addColorStop(0.36, '#919ca6');    // 受光肩部
    deckGrad.addColorStop(0.43, '#aab4be');    // 窄不锈钢高光脊
    deckGrad.addColorStop(0.49, '#717b85');    // 高光后急坠暗面
    deckGrad.addColorStop(0.66, '#646e78');    // 深反光暗谷
    deckGrad.addColorStop(0.81, '#838d97');    // 次级回光
    deckGrad.addColorStop(1.00, '#5d6771');
    ctx.fillStyle = deckGrad;
    ctx.fill();
    ctx.strokeStyle = P.ink;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // 面板内部：金属斜反光 + 细拉丝 + 既有大片氧化斑/手油暗痕/接缝积灰 + 锐利磨损划痕
    ctx.save();
    traceSectorRing(ctx, deckRIn + 0.4, deckROut - 0.4, aStart + deckPad + 0.004, aEnd - deckPad - 0.004);
    ctx.clip();

    const deckSheen = ctx.createLinearGradient(-42, -82, 40, -44);
    deckSheen.addColorStop(0.00, 'rgba(226, 234, 242, 0)');
    deckSheen.addColorStop(0.39, 'rgba(226, 234, 242, 0.03)');
    deckSheen.addColorStop(0.45, 'rgba(234, 240, 246, 0.16)');
    deckSheen.addColorStop(0.51, 'rgba(226, 234, 242, 0)');
    deckSheen.addColorStop(1.00, 'rgba(226, 234, 242, 0)');
    ctx.fillStyle = deckSheen;
    ctx.fillRect(-58, -88, 116, 48);

    // 细密不锈钢同心拉丝纹
    for (let rr = deckRIn + 1.2; rr < deckROut - 0.8; rr += 1.65) {
        const isHi = Math.floor(rr * 1.3) % 2 === 0;
        ctx.strokeStyle = isHi ? 'rgba(224, 232, 240, 0.12)' : 'rgba(34, 40, 48, 0.15)';
        ctx.lineWidth = 0.48;
        ctx.beginPath();
        ctx.arc(0, 0, rr, aStart + deckPad, aEnd - deckPad);
        ctx.stroke();
    }

    // 大面积不均匀氧化发暗斑块、手指常触油污与边角积灰（与北台铁锈红旧化程度对齐）
    const deckAging = [
        { deg: -27.5, r: 66.5, rx: 10.5, ry: 5.5, col: 'rgba(84, 70, 52, 0.42)' }, // 左操控区外缘氧化斑
        { deg: -18.0, r: 56.5, rx: 9.0, ry: 3.8, col: 'rgba(54, 50, 44, 0.36)' },  // 左手操控区周边手油污渍
        { deg: -8.5, r: 66.8, rx: 9.8, ry: 4.5, col: 'rgba(78, 68, 54, 0.34)' },   // 中左屏前氧化暗斑
        { deg: 6.0, r: 67.2, rx: 11.0, ry: 4.8, col: 'rgba(86, 74, 56, 0.38)' },   // 中右屏前大片氧化斑
        { deg: 17.2, r: 58.0, rx: 8.6, ry: 3.8, col: 'rgba(50, 48, 42, 0.38)' },   // 键盘右与掌纹间常摸油污
        { deg: 26.5, r: 67.0, rx: 9.8, ry: 5.0, col: 'rgba(80, 68, 52, 0.40)' },   // 掌纹装置后方氧化发暗
        { deg: -1.5, r: 55.4, rx: 8.5, ry: 2.6, col: 'rgba(46, 44, 40, 0.34)' },   // 键盘前方手腕压痕油污
        { deg: -29.5, r: 81.0, rx: 8.0, ry: 3.2, col: 'rgba(44, 42, 38, 0.40)' },  // 面板左上角积灰
        { deg: 29.8, r: 81.2, rx: 8.2, ry: 3.2, col: 'rgba(44, 42, 38, 0.40)' },   // 面板右上角积灰
    ];
    for (const da of deckAging) {
        const pt = polarPt(da.r, da.deg * DEG2RAD);
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(da.deg * DEG2RAD);
        const ag = ctx.createRadialGradient(0, 0, 0.6, 0, 0, da.rx);
        ag.addColorStop(0.0, da.col);
        ag.addColorStop(0.55, da.col.replace(/[\d.]+\)$/, '0.16)'));
        ag.addColorStop(1.0, 'rgba(60, 54, 46, 0)');
        ctx.scale(1.0, da.ry / da.rx);
        ctx.fillStyle = ag;
        ctx.beginPath();
        ctx.arc(0, 0, da.rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    // 面板沿边凹台阴影带与冷钢受光唇线
    ctx.strokeStyle = 'rgba(22, 26, 30, 0.56)';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.arc(0, 0, deckROut - 0.9, aStart + deckPad, aEnd - deckPad);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(24, 28, 32, 0.46)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, deckRIn + 0.85, aStart + deckPad, aEnd - deckPad);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(218, 226, 236, 0.50)';
    ctx.lineWidth = 0.58;
    ctx.beginPath();
    ctx.arc(0, 0, deckRIn + 1.8, aStart + deckPad + 0.01, aEnd - deckPad - 0.01);
    ctx.stroke();

    // 常接触区小面积磨亮（按钮/键盘前/掌纹边，绝不整面发亮）
    [
        { deg: -21.0, r: 54.6, rx: 3.0, ry: 1.0 },
        { deg: 4.5, r: 54.5, rx: 3.4, ry: 1.0 },
        { deg: 21.5, r: 54.8, rx: 2.8, ry: 0.95 },
    ].forEach((wear) => {
        const pt = polarPt(wear.r, wear.deg * DEG2RAD);
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(wear.deg * DEG2RAD);
        ctx.fillStyle = 'rgba(218, 226, 234, 0.34)';
        ctx.beginPath();
        ctx.ellipse(0, 0, wear.rx, wear.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    });

    // 常接触区锐利金属划痕（深暗划沟 + 露底亮银边）
    const scratches = [
        { deg: -20.5, r: 66.2, len: 6.2, rot: 0.42 },
        { deg: -13.2, r: 55.6, len: 4.8, rot: -0.18 },
        { deg: -4.2, r: 67.4, len: 6.6, rot: -0.25 },
        { deg: 9.8, r: 55.2, len: 5.0, rot: 0.22 },
        { deg: 15.8, r: 65.0, len: 5.6, rot: 0.58 },
        { deg: 27.6, r: 66.8, len: 4.8, rot: -0.35 },
    ];
    for (const sc of scratches) {
        const pt = polarPt(sc.r, sc.deg * DEG2RAD);
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(sc.deg * DEG2RAD + sc.rot);
        ctx.strokeStyle = 'rgba(26, 30, 36, 0.68)';
        ctx.lineWidth = 0.58;
        ctx.beginPath();
        ctx.moveTo(-sc.len * 0.5, 0);
        ctx.lineTo(sc.len * 0.5, 0);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(228, 236, 244, 0.58)';
        ctx.lineWidth = 0.45;
        ctx.beginPath();
        ctx.moveTo(-sc.len * 0.5, 0.44);
        ctx.lineTo(sc.len * 0.5, 0.44);
        ctx.stroke();
        ctx.restore();
    }
    ctx.restore();

    // 三区机加工结构拼缝（深暗缝槽 + 利落冷钢倒角高光棱）
    [-14.5, 14.5].forEach((dDeg) => {
        const rad = dDeg * DEG2RAD;
        const p0 = polarPt(deckRIn + 0.5, rad);
        const p1 = polarPt(67.2, rad);
        ctx.strokeStyle = 'rgba(20, 24, 28, 0.92)';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();

        const p0h = polarPt(deckRIn + 0.5, rad + 0.0085);
        const p1h = polarPt(67.0, rad + 0.0085);
        ctx.strokeStyle = 'rgba(216, 224, 234, 0.58)';
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        ctx.moveTo(p0h.x, p0h.y);
        ctx.lineTo(p1h.x, p1h.y);
        ctx.stroke();
    });

    // === 4A-4. 后缘散热百叶孔 + 双束穿墙铠装线缆 ===
    [-29.0, 29.0].forEach((vDeg) => {
        const rad = vDeg * DEG2RAD;
        const p = polarPt(85.0, rad);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(rad);
        ctx.fillStyle = '#0e1115';
        ctx.fillRect(-4.6, -1.2, 9.2, 2.4);
        ctx.strokeStyle = P.ssHi;
        ctx.lineWidth = 0.5;
        ctx.strokeRect(-4.6, -1.2, 9.2, 2.4);
        ctx.fillStyle = '#384049';
        for (let vx = -3.4; vx <= 3.4; vx += 1.7) {
            ctx.fillRect(vx - 0.35, -0.8, 0.7, 1.6);
        }
        ctx.restore();
    });

    [-11.5, 11.5].forEach((cDeg) => {
        const rad = cDeg * DEG2RAD;
        const p = polarPt(84.8, rad);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(rad);
        ctx.fillStyle = P.ssMid;
        ctx.fillRect(-3.0, -1.9, 6.0, 1.8);
        ctx.strokeStyle = P.ink;
        ctx.lineWidth = 0.6;
        ctx.strokeRect(-3.0, -1.9, 6.0, 1.8);
        [-1.3, 1.3].forEach((cxOff) => {
            ctx.strokeStyle = '#13161b';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(cxOff, -0.1);
            ctx.lineTo(cxOff, 2.3);
            ctx.stroke();
            ctx.strokeStyle = '#535e6b';
            ctx.lineWidth = 0.55;
            ctx.beginPath();
            ctx.moveTo(cxOff - 0.3, 0.1);
            ctx.lineTo(cxOff - 0.3, 2.1);
            ctx.stroke();
        });
        ctx.restore();
    });

    // 侧缘检修缝 + 角部沉头螺栓
    [-33.6, 33.6].forEach((eDeg) => {
        const rad = eDeg * DEG2RAD;
        const p0 = polarPt(56.0, rad);
        const p1 = polarPt(64.5, rad);
        ctx.strokeStyle = 'rgba(12, 14, 18, 0.72)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
        [54.2, 84.8].forEach((rr) => {
            const rp = polarPt(rr, rad);
            ctx.fillStyle = P.ssHi;
            ctx.beginPath();
            ctx.arc(rp.x, rp.y, 0.95, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = P.ink;
            ctx.lineWidth = 0.48;
            ctx.stroke();
            ctx.fillStyle = '#dce4ec';
            ctx.beginPath();
            ctx.arc(rp.x - 0.25, rp.y - 0.25, 0.32, 0, Math.PI * 2);
            ctx.fill();
        });
    });

    // 前缘橡胶防滑腕托（正对操作者手腕）
    const wristHalf = 11.8 * DEG2RAD;
    traceSectorRing(ctx, rIn + 0.5, rIn + 3.0, -Math.PI * 0.5 - wristHalf, -Math.PI * 0.5 + wristHalf);
    ctx.fillStyle = P.rubber;
    ctx.fill();
    ctx.strokeStyle = '#48515c';
    ctx.lineWidth = 0.65;
    ctx.stroke();

    // === 4A-5. 三连屏：旧不锈钢工业 CRT 外壳罩 + 压暗复古绿色磷光基底与列车监控静图 ===
    [-11.2, 11.2].forEach((jDeg) => {
        const rad = jDeg * DEG2RAD;
        const p = polarPt(76.2, rad);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(rad);
        ctx.fillStyle = P.steelDark;
        ctx.fillRect(-2.4, -3.6, 4.8, 7.2);
        ctx.strokeStyle = P.ink;
        ctx.lineWidth = 0.7;
        ctx.strokeRect(-2.4, -3.6, 4.8, 7.2);
        ctx.fillStyle = P.ssHi;
        ctx.fillRect(-1.4, -1.6, 2.8, 0.9);
        ctx.fillRect(-1.4, 0.7, 2.8, 0.9);
        ctx.restore();
    });

    for (const m of SOUTH_MONITORS) {
        const rad = m.thetaDeg * DEG2RAD;
        const p = polarPt(m.r, rad);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(rad);

        // 底座暗影
        ctx.fillStyle = 'rgba(7, 9, 12, 0.55)';
        traceRoundRect(ctx, -m.w * 0.5 - 0.6, -m.h * 0.5 + 0.8, m.w + 1.2, m.h + 1.0, 2.0);
        ctx.fill();

        // 旧不锈钢 CRT 外壳罩（保持灰银底色不变，强化高对比金属折面光影 + 既有氧化斑与角部积灰）
        const bezelGrad = ctx.createLinearGradient(-m.w * 0.45, -m.h * 0.5, m.w * 0.45, m.h * 0.5);
        bezelGrad.addColorStop(0.00, '#aeb8c2');
        bezelGrad.addColorStop(0.24, P.ssMid);
        bezelGrad.addColorStop(0.56, P.ssBase);
        bezelGrad.addColorStop(0.84, '#5e6771');
        bezelGrad.addColorStop(1.00, P.ssDeep);
        traceRoundRect(ctx, -m.w * 0.5, -m.h * 0.5, m.w, m.h, 1.8);
        ctx.fillStyle = bezelGrad;
        ctx.fill();
        ctx.strokeStyle = P.ink;
        ctx.lineWidth = 1.0;
        ctx.stroke();

        // 锐利金属上沿/左沿倒角高光棱线 + 下沿与侧角氧化发暗斑块 + 四角沉头小螺钉
        ctx.strokeStyle = 'rgba(228, 236, 244, 0.72)';
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        ctx.moveTo(-m.w * 0.5 + 1.6, -m.h * 0.5 + 0.65);
        ctx.lineTo(m.w * 0.5 - 1.6, -m.h * 0.5 + 0.65);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(196, 204, 214, 0.36)';
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        ctx.moveTo(-m.w * 0.5 + 0.65, -m.h * 0.5 + 1.6);
        ctx.lineTo(-m.w * 0.5 + 0.65, m.h * 0.5 - 1.6);
        ctx.stroke();

        ctx.fillStyle = 'rgba(84, 70, 52, 0.36)';
        ctx.fillRect(-m.w * 0.5 + 1.0, m.h * 0.5 - 1.9, m.w * 0.45, 1.4);
        ctx.fillStyle = 'rgba(46, 44, 40, 0.30)';
        ctx.fillRect(m.w * 0.5 - 5.2, -m.h * 0.5 + 0.8, 4.2, 1.4);

        ctx.fillStyle = P.ssSpec;
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => {
            ctx.fillRect(sx * (m.w * 0.5 - 1.4) - 0.4, sy * (m.h * 0.5 - 1.3) - 0.4, 0.8, 0.8);
        });

        // 内凹黑色护框
        traceRoundRect(ctx, -m.scrW * 0.5 - 0.7, -m.scrH * 0.5 - 0.5, m.scrW + 1.4, m.scrH + 1.0, 1.1);
        ctx.fillStyle = '#080b0a';
        ctx.fill();

        // 压暗的复古绿磷光 CRT 玻璃基底
        traceRoundRect(ctx, -m.scrW * 0.5, -m.scrH * 0.5, m.scrW, m.scrH, 0.8);
        const crtGrad = ctx.createRadialGradient(0, 0, 1.0, 0, 0, m.scrW * 0.65);
        crtGrad.addColorStop(0.0, P.crtBgSoft);
        crtGrad.addColorStop(1.0, P.crtBg);
        ctx.fillStyle = crtGrad;
        ctx.fill();
        ctx.strokeStyle = 'rgba(34, 197, 94, 0.42)';
        ctx.lineWidth = 0.55;
        ctx.stroke();

        // 极克制的 CRT 横向扫描微纹
        ctx.strokeStyle = 'rgba(74, 222, 128, 0.06)';
        ctx.lineWidth = 0.45;
        for (let sy = -m.scrH * 0.5 + 1.5; sy < m.scrH * 0.5 - 0.5; sy += 2.0) {
            ctx.beginPath();
            ctx.moveTo(-m.scrW * 0.5 + 0.6, sy);
            ctx.lineTo(m.scrW * 0.5 - 0.6, sy);
            ctx.stroke();
        }

        // 各屏幕静态底图（三块屏完全独立：列车编组 / 轨道信号道岔 / 车站站台监控）
        if (m.id === 'TRAIN') {
            // 左屏（操作者左手边）：6 节装甲列车编组示意框架 + 轨面基线
            ctx.font = 'bold 3.3px monospace';
            ctx.fillStyle = 'rgba(74, 222, 128, 0.88)';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
            ctx.fillText('TRN-06', -m.scrW * 0.5 + 1.1, -m.scrH * 0.5 + 0.8);

            // 轨面基线
            ctx.strokeStyle = 'rgba(74, 222, 128, 0.42)';
            ctx.lineWidth = 0.55;
            ctx.beginPath();
            ctx.moveTo(-9.8, 2.3);
            ctx.lineTo(9.8, 2.3);
            ctx.stroke();

            // 6 节车厢静框与车钩连接线
            for (let ci = 0; ci < 6; ci++) {
                const cx = -9.4 + ci * 3.2;
                ctx.strokeStyle = 'rgba(74, 222, 128, 0.58)';
                ctx.lineWidth = 0.55;
                ctx.strokeRect(cx, -0.8, 2.55, 2.7);
                if (ci < 5) {
                    ctx.beginPath();
                    ctx.moveTo(cx + 2.55, 0.55);
                    ctx.lineTo(cx + 3.2, 0.55);
                    ctx.stroke();
                }
            }
            // 下方制动管压条槽
            ctx.strokeStyle = 'rgba(34, 197, 94, 0.40)';
            ctx.strokeRect(-9.4, 3.2, 18.6, 1.3);
        } else if (m.id === 'SIGNAL') {
            // 中屏（正对操作者）：轨道进路、道岔与信号灯联锁示意底图
            ctx.strokeStyle = 'rgba(34, 197, 94, 0.28)';
            ctx.lineWidth = 0.5;
            ctx.beginPath();
            ctx.moveTo(-m.scrW * 0.5 + 1.2, -1.0);
            ctx.lineTo(m.scrW * 0.5 - 1.2, -1.0);
            ctx.stroke();

            // 静态轨道拓扑：下方正线 + 右上渡线/侧线道岔
            ctx.strokeStyle = 'rgba(74, 222, 128, 0.35)';
            ctx.lineWidth = 0.85;
            // 正线
            ctx.beginPath();
            ctx.moveTo(-10.6, 2.9);
            ctx.lineTo(10.6, 2.9);
            ctx.stroke();
            // 侧线（从道岔点 x=-3.0 向右上方岔出）
            ctx.beginPath();
            ctx.moveTo(-3.0, 2.9);
            ctx.lineTo(1.8, 0.3);
            ctx.lineTo(10.6, 0.3);
            ctx.stroke();

            // 轨枕短刻线（增加铁路联锁图辨识度）
            ctx.strokeStyle = 'rgba(34, 197, 94, 0.25)';
            ctx.lineWidth = 0.45;
            for (let tx = -9.5; tx <= 9.5; tx += 3.8) {
                ctx.beginPath();
                ctx.moveTo(tx, 2.2);
                ctx.lineTo(tx, 3.6);
                ctx.stroke();
            }
        } else if (m.id === 'STATION') {
            // 右屏（操作者右手边）：车站站台俯视监控框 + 状态槽
            const sx0 = -m.scrW * 0.5 + 1.1;
            const sy0 = -m.scrH * 0.5 + 1.1;
            const sw = m.scrW - 2.2;
            const sh = m.scrH - 2.2;
            ctx.strokeStyle = 'rgba(74, 222, 128, 0.55)';
            ctx.lineWidth = 0.6;
            const cL = 2.0;
            [
                [sx0, sy0, 1, 1],
                [sx0 + sw, sy0, -1, 1],
                [sx0, sy0 + sh, 1, -1],
                [sx0 + sw, sy0 + sh, -1, -1],
            ].forEach(([cx, cy, dx, dy]) => {
                ctx.beginPath();
                ctx.moveTo(cx + dx * cL, cy);
                ctx.lineTo(cx, cy);
                ctx.lineTo(cx, cy + dy * cL);
                ctx.stroke();
            });
            // 上部站台俯视框（月台安全线 + 停靠轨带）
            ctx.strokeStyle = 'rgba(74, 222, 128, 0.46)';
            ctx.lineWidth = 0.55;
            ctx.strokeRect(-8.6, -2.0, 17.2, 3.1);
            ctx.setLineDash([1.6, 1.2]);
            ctx.beginPath();
            ctx.moveTo(-8.2, -0.5);
            ctx.lineTo(8.2, -0.5);
            ctx.stroke();
            ctx.setLineDash([]);
            // 底部列车停靠带示意
            ctx.fillStyle = 'rgba(34, 197, 94, 0.20)';
            ctx.fillRect(-7.8, 1.8, 15.6, 2.1);
            ctx.strokeRect(-7.8, 1.8, 15.6, 2.1);

            ctx.font = 'bold 3.1px monospace';
            ctx.fillStyle = 'rgba(74, 222, 128, 0.84)';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
            ctx.fillText('STN01', -m.scrW * 0.5 + 1.5, -m.scrH * 0.5 + 0.8);
        }

        // 玻璃右上角极淡斜反光
        ctx.fillStyle = 'rgba(220, 252, 231, 0.06)';
        ctx.beginPath();
        ctx.moveTo(m.scrW * 0.5 - 6.5, -m.scrH * 0.5);
        ctx.lineTo(m.scrW * 0.5, -m.scrH * 0.5);
        ctx.lineTo(m.scrW * 0.5, -m.scrH * 0.5 + 4.5);
        ctx.closePath();
        ctx.fill();

        ctx.restore();
    }

    // === 4A-6. 台面中央机械键盘（正对南侧座椅操作者：上=功能键/指示灯，下=空格键，右=小键盘） ===
    {
        const kp = polarPt(59.9, 0);
        const kbW = 24.4;
        const kbH = 9.8;
        ctx.save();
        ctx.translate(kp.x, kp.y);

        traceRoundRect(ctx, -kbW * 0.5, -kbH * 0.5, kbW, kbH, 1.2);
        ctx.fillStyle = '#14171c';
        ctx.fill();
        ctx.strokeStyle = P.ssMid;
        ctx.lineWidth = 0.8;
        ctx.stroke();

        // 两侧旧不锈钢压块卡耳
        ctx.fillStyle = P.ssMid;
        ctx.fillRect(-kbW * 0.5 - 0.8, -2.0, 1.1, 4.0);
        ctx.fillRect(kbW * 0.5 - 0.3, -2.0, 1.1, 4.0);

        const fStartX = -kbW * 0.5 + 1.2;
        const fY = -kbH * 0.5 + 1.1;
        for (let i = 0; i < 8; i++) {
            const groupGap = i >= 4 ? 0.9 : 0;
            const fx = fStartX + i * 1.95 + groupGap;
            ctx.fillStyle = i === 0 ? '#5c6a78' : '#2e353f'; // ESC 键用拉丝暗钢区分
            ctx.fillRect(fx, fY, 1.45, 1.1);
        }
        // 右上角 3 颗锁定指示灯槽
        ctx.fillStyle = '#080b0e';
        ctx.fillRect(kbW * 0.5 - 5.2, fY - 0.1, 4.1, 1.3);

        // 主字母区 3 排错列键帽
        const mainX = -kbW * 0.5 + 1.2;
        const rowYs = [fY + 1.8, fY + 3.45, fY + 5.1];
        const rowCounts = [9, 8, 7];
        const rowOffsets = [0, 0.65, 1.3];
        for (let r = 0; r < 3; r++) {
            const ry = rowYs[r];
            for (let c = 0; c < rowCounts[r]; c++) {
                const kx = mainX + rowOffsets[r] + c * 1.72;
                const kw = (r === 1 && c === rowCounts[r] - 1) ? 2.5 : 1.38;
                ctx.fillStyle = '#2a3039';
                ctx.fillRect(kx, ry, kw, 1.22);
                ctx.fillStyle = '#4a5461';
                ctx.fillRect(kx + 0.15, ry + 0.12, kw - 0.3, 0.35);
            }
            if (r === 2) {
                ctx.fillStyle = '#232830';
                ctx.fillRect(mainX, ry, 1.1, 1.22);
            }
        }

        // 底行修饰键 + 居中空格键
        const botY = fY + 6.75;
        ctx.fillStyle = '#232830';
        ctx.fillRect(mainX, botY, 2.0, 1.28);
        ctx.fillRect(mainX + 2.4, botY, 1.8, 1.28);
        ctx.fillStyle = '#363f4a';
        ctx.fillRect(mainX + 4.6, botY, 7.6, 1.32);
        ctx.fillStyle = '#5c6877';
        ctx.fillRect(mainX + 5.0, botY + 0.16, 6.8, 0.38);
        ctx.fillStyle = '#232830';
        ctx.fillRect(mainX + 12.6, botY, 2.2, 1.28);

        // 右侧小键盘区
        ctx.strokeStyle = '#0b0e11';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(5.6, fY + 1.6);
        ctx.lineTo(5.6, botY + 1.4);
        ctx.stroke();

        const numX = 6.5;
        for (let r = 0; r < 3; r++) {
            for (let c = 0; c < 3; c++) {
                ctx.fillStyle = '#2a3039';
                ctx.fillRect(numX + c * 1.55, rowYs[r], 1.22, 1.18);
            }
        }
        ctx.fillStyle = '#38414d';
        ctx.fillRect(numX, botY, 1.22, 1.22);
        ctx.fillRect(numX + 1.55, botY, 1.22, 1.22);
        ctx.fillRect(numX + 3.1, botY, 1.22, 1.22);

        ctx.restore();
    }

    // === 4A-7. 操作者左手侧操控区（世界东侧：列车牵引/制动双推杆 + 道岔/信号双旋钮 + 带保护罩急停按钮） ===
    {
        const lp = polarPt(59.8, -23.5 * DEG2RAD);
        ctx.save();
        ctx.translate(lp.x, lp.y);
        ctx.rotate(-23.5 * DEG2RAD);

        const pw = 18.8;
        const ph = 11.4;
        traceRoundRect(ctx, -pw * 0.5, -ph * 0.5, pw, ph, 1.2);
        ctx.fillStyle = '#171b20';
        ctx.fill();
        ctx.strokeStyle = P.ssMid;
        ctx.lineWidth = 0.75;
        ctx.stroke();

        // 双推杆滑槽（牵引限速 / 站台屏蔽门联锁）
        [2.2, 6.2].forEach((sx) => {
            ctx.fillStyle = '#0a0d10';
            ctx.fillRect(sx - 0.9, -4.1, 1.8, 8.2);
            ctx.strokeStyle = '#3f4854';
            ctx.lineWidth = 0.45;
            ctx.strokeRect(sx - 0.9, -4.1, 1.8, 8.2);
            ctx.strokeStyle = '#606b78';
            for (let ty = -3.2; ty <= 3.2; ty += 1.6) {
                ctx.beginPath();
                ctx.moveTo(sx + 1.1, ty);
                ctx.lineTo(sx + 1.7, ty);
                ctx.stroke();
            }
        });

        // 双模式旋钮（进路切换 / 信号覆写）
        [-2.2, 2.2].forEach((ry, idx) => {
            const rx = -2.2;
            ctx.fillStyle = '#252b34';
            ctx.beginPath();
            ctx.arc(rx, ry, 2.0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = P.ssHi;
            ctx.lineWidth = 0.6;
            ctx.stroke();
            const ptrA = idx === 0 ? -0.75 : 0.85;
            ctx.strokeStyle = P.grnMain;
            ctx.lineWidth = 0.75;
            ctx.beginPath();
            ctx.moveTo(rx, ry);
            ctx.lineTo(rx + Math.cos(ptrA) * 1.65, ry + Math.sin(ptrA) * 1.65);
            ctx.stroke();
        });

        // 左外侧：带警示座圈与透明翻盖防误触护罩的红色紧急制动按钮
        const ex = -6.7;
        const ey = 1.6;
        ctx.fillStyle = '#b45309';
        ctx.beginPath();
        ctx.arc(ex, ey, 2.65, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#111317';
        ctx.lineWidth = 0.7;
        ctx.stroke();
        ctx.fillStyle = '#b91c1c';
        ctx.beginPath();
        ctx.arc(ex, ey, 1.85, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(ex - 0.35, ey - 0.35, 0.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(226, 232, 240, 0.14)';
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 0.55;
        ctx.fillRect(ex - 2.6, ey - 2.8, 5.2, 5.4);
        ctx.strokeRect(ex - 2.6, ey - 2.8, 5.2, 5.4);
        ctx.fillStyle = P.ssHi;
        ctx.fillRect(ex - 1.6, ey - 3.2, 3.2, 0.8);

        // 左上双状态灯座
        ctx.fillStyle = '#0c0f13';
        ctx.fillRect(-8.3, -4.4, 3.8, 1.9);

        ctx.restore();
    }

    // === 4A-8. 操作者右手侧（世界西侧）：确认微动键 + 旧不锈钢掌纹识别装置 ===
    {
        const cp = polarPt(59.6, 13.8 * DEG2RAD);
        ctx.save();
        ctx.translate(cp.x, cp.y);
        ctx.rotate(13.8 * DEG2RAD);
        ctx.fillStyle = '#171b20';
        ctx.fillRect(-1.8, -4.2, 3.6, 8.4);
        ctx.strokeStyle = '#3f4854';
        ctx.lineWidth = 0.55;
        ctx.strokeRect(-1.8, -4.2, 3.6, 8.4);
        // 上键：发车许可确认（暗绿）；下键：道岔锁闭（暗黄）
        ctx.fillStyle = '#1c4d32';
        ctx.fillRect(-1.1, -3.3, 2.2, 2.5);
        ctx.strokeStyle = '#4ade80';
        ctx.lineWidth = 0.4;
        ctx.strokeRect(-1.1, -3.3, 2.2, 2.5);

        ctx.fillStyle = '#6b4714';
        ctx.fillRect(-1.1, 0.6, 2.2, 2.5);
        ctx.strokeStyle = P.sigAmber;
        ctx.lineWidth = 0.4;
        ctx.strokeRect(-1.1, 0.6, 2.2, 2.5);
        ctx.restore();
    }

    // 掌纹识别装置本体（位于操作者右手侧 = 世界西侧 +115.2°，旧不锈钢拉丝底座 + 复古绿光学扫描板）
    {
        const pp = polarPt(59.9, 25.2 * DEG2RAD);
        ctx.save();
        ctx.translate(pp.x, pp.y);
        ctx.rotate(25.2 * DEG2RAD);

        const bw = 15.8;
        const bh = 11.8;

        ctx.fillStyle = 'rgba(5, 7, 10, 0.52)';
        traceRoundRect(ctx, -bw * 0.5 - 0.5, -bh * 0.5 + 0.7, bw + 1.0, bh + 0.8, 1.8);
        ctx.fill();

        const padGrad = ctx.createLinearGradient(-bw * 0.45, -bh * 0.5, bw * 0.45, bh * 0.5);
        padGrad.addColorStop(0.00, '#acb6c0');
        padGrad.addColorStop(0.28, P.ssMid);
        padGrad.addColorStop(0.66, P.ssBase);
        padGrad.addColorStop(1.00, P.ssDeep);
        traceRoundRect(ctx, -bw * 0.5, -bh * 0.5, bw, bh, 1.6);
        ctx.fillStyle = padGrad;
        ctx.fill();
        ctx.strokeStyle = P.ink;
        ctx.lineWidth = 0.94;
        ctx.stroke();

        // 掌纹底座旧化暗斑 + 锐利冷钢上沿倒角高光棱线
        ctx.fillStyle = 'rgba(72, 62, 48, 0.34)';
        ctx.fillRect(-bw * 0.5 + 0.8, bh * 0.5 - 2.0, bw * 0.58, 1.5);
        ctx.strokeStyle = 'rgba(226, 234, 242, 0.68)';
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.moveTo(-bw * 0.5 + 1.5, -bh * 0.5 + 0.6);
        ctx.lineTo(bw * 0.5 - 1.5, -bh * 0.5 + 0.6);
        ctx.stroke();

        ctx.fillStyle = P.ssSpec;
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => {
            ctx.beginPath();
            ctx.arc(sx * (bw * 0.5 - 1.3), sy * (bh * 0.5 - 1.2), 0.55, 0, Math.PI * 2);
            ctx.fill();
        });

        // 左侧光学掌纹扫描玻璃板（压暗绿黑底衬）
        const gx = -bw * 0.5 + 1.4;
        const gy = -bh * 0.5 + 1.3;
        const gw = 8.8;
        const gh = 9.2;
        traceRoundRect(ctx, gx, gy, gw, gh, 1.0);
        ctx.fillStyle = '#060e08';
        ctx.fill();
        ctx.strokeStyle = '#5a6572';
        ctx.lineWidth = 0.7;
        ctx.stroke();

        // 四角对准角标（复古磷光绿）
        ctx.strokeStyle = 'rgba(74, 222, 128, 0.50)';
        ctx.lineWidth = 0.5;
        const tL = 1.4;
        [
            [gx + 0.7, gy + 0.7, 1, 1],
            [gx + gw - 0.7, gy + 0.7, -1, 1],
            [gx + 0.7, gy + gh - 0.7, 1, -1],
            [gx + gw - 0.7, gy + gh - 0.7, -1, -1],
        ].forEach(([cx, cy, dx, dy]) => {
            ctx.beginPath();
            ctx.moveTo(cx + dx * tL, cy);
            ctx.lineTo(cx, cy);
            ctx.lineTo(cx, cy + dy * tL);
            ctx.stroke();
        });

        // 右手蚀刻掌形引导（在操作者局部坐标系内拇指朝内侧 -x = 东，四指朝前 -y = 南，完全符合面南右手坐姿）
        const pcx = gx + gw * 0.5 + 0.3;
        const pcy = gy + gh * 0.5 + 1.1;
        ctx.strokeStyle = 'rgba(34, 197, 94, 0.44)';
        ctx.lineWidth = 0.6;
        traceRoundRect(ctx, pcx - 2.0, pcy - 1.5, 4.0, 3.6, 1.0);
        ctx.stroke();
        const fingers = [
            { dx: -1.45, h: 2.3 },
            { dx: -0.45, h: 2.8 },
            { dx: 0.55, h: 2.55 },
            { dx: 1.50, h: 1.95 },
        ];
        ctx.fillStyle = 'rgba(34, 197, 94, 0.30)';
        for (const f of fingers) {
            ctx.fillRect(pcx + f.dx - 0.33, pcy - 1.7 - f.h, 0.66, f.h);
        }
        ctx.save();
        ctx.translate(pcx - 2.35, pcy + 0.2);
        ctx.rotate(-0.48);
        ctx.fillRect(-0.35, -1.7, 0.7, 2.0);
        ctx.restore();

        // 右侧小型状态显示窗 + 双状态指示灯凹槽
        const rx = gx + gw + 1.1;
        const rw = 3.2;
        ctx.fillStyle = '#051008';
        ctx.fillRect(rx, gy + 0.2, rw, 4.4);
        ctx.strokeStyle = '#4e5864';
        ctx.lineWidth = 0.55;
        ctx.strokeRect(rx, gy + 0.2, rw, 4.4);
        ctx.fillStyle = '#0c0e11';
        ctx.fillRect(rx + 0.2, gy + 5.4, rw - 0.4, 3.5);
        ctx.strokeStyle = '#3c434d';
        ctx.lineWidth = 0.45;
        ctx.strokeRect(rx + 0.2, gy + 5.4, rw - 0.4, 3.5);

        ctx.restore();
    }

    // === 4A-9. 配套旧不锈钢操作员座椅（中心位于世界 (2600.4, 1202.9)，椅背朝圆心北侧、坐垫朝南侧台面） ===
    {
        ctx.save();
        ctx.translate(0, -seatDist);

        // 双层接地接触影（与东/北台统一标准）
        ctx.fillStyle = 'rgba(3, 5, 9, 0.24)';
        ctx.beginPath();
        ctx.ellipse(0, 1.3, 12.8, 11.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(3, 5, 9, 0.58)';
        ctx.beginPath();
        ctx.ellipse(0, 1.0, 11.6, 10.4, 0, 0, Math.PI * 2);
        ctx.fill();

        // 五星旧不锈钢脚架与万向轮（深暗钢底 + 利落亮脊线）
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
            ctx.strokeStyle = '#a8b2bc';
            ctx.lineWidth = 0.72;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(wx * 0.86, wy * 0.86);
            ctx.stroke();
            ctx.fillStyle = '#333b45';
            ctx.beginPath();
            ctx.arc(wx, wy, 1.45, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = P.ink;
            ctx.lineWidth = 0.5;
            ctx.stroke();
        }

        // 旧不锈钢坐垫钢质外框（高对比冷金属折面 + 前缘高光棱）+ 深炭灰压纹软垫
        const seatFrameGrad = ctx.createLinearGradient(-9, -7, 9, 6);
        seatFrameGrad.addColorStop(0.00, '#acb6c0');
        seatFrameGrad.addColorStop(0.32, P.ssMid);
        seatFrameGrad.addColorStop(0.68, P.ssBase);
        seatFrameGrad.addColorStop(1.00, P.ssDeep);
        traceRoundRect(ctx, -8.9, -7.3, 17.8, 13.2, 3.2);
        ctx.fillStyle = seatFrameGrad;
        ctx.fill();
        ctx.strokeStyle = P.ink;
        ctx.lineWidth = 1.0;
        ctx.stroke();

        ctx.strokeStyle = 'rgba(224, 232, 240, 0.62)';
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

        // 左右旧不锈钢扶手钢架 + 深色橡胶护垫
        [-10.6, 8.2].forEach((ax) => {
            const armGrad = ctx.createLinearGradient(ax, -5.2, ax + 2.4, 4.4);
            armGrad.addColorStop(0.00, '#aeb8c2');
            armGrad.addColorStop(0.36, P.ssBase);
            armGrad.addColorStop(1.00, P.ssDeep);
            ctx.fillStyle = armGrad;
            traceRoundRect(ctx, ax, -5.2, 2.4, 9.6, 0.85);
            ctx.fill();
            ctx.strokeStyle = P.ink;
            ctx.lineWidth = 0.7;
            ctx.stroke();
            ctx.fillStyle = 'rgba(72, 62, 48, 0.30)';
            ctx.fillRect(ax + 0.2, 1.8, 2.0, 2.2);
            ctx.fillStyle = '#20252d';
            ctx.fillRect(ax + 0.5, -4.0, 1.4, 6.8);
            ctx.fillStyle = '#48525e';
            ctx.fillRect(ax + 0.65, -3.7, 0.4, 6.2);
        });

        // 朝向圆心侧 (+y 局部 = 世界北侧) 的旧不锈钢冲压靠背壳（各向异性金属弧面高光 + 既有氧化斑）
        const backGrad = ctx.createLinearGradient(-9.2, 3.4, 9.2, 9.4);
        backGrad.addColorStop(0.00, '#5b646e');
        backGrad.addColorStop(0.24, P.ssBase);
        backGrad.addColorStop(0.44, '#b2bcc6');
        backGrad.addColorStop(0.54, '#717b85');
        backGrad.addColorStop(0.78, P.ssDark);
        backGrad.addColorStop(1.00, '#565f69');
        traceRoundRect(ctx, -9.3, 3.3, 18.6, 6.2, 2.8);
        ctx.fillStyle = backGrad;
        ctx.fill();
        ctx.strokeStyle = P.ink;
        ctx.lineWidth = 1.0;
        ctx.stroke();

        // 靠背氧化发暗污斑与锐利冲压脊线高光
        ctx.fillStyle = 'rgba(84, 70, 52, 0.38)';
        ctx.fillRect(-7.6, 6.6, 5.4, 2.1);
        ctx.fillStyle = 'rgba(54, 50, 44, 0.32)';
        ctx.fillRect(3.2, 7.0, 4.6, 1.8);
        ctx.strokeStyle = 'rgba(228, 236, 244, 0.74)';
        ctx.lineWidth = 0.68;
        ctx.beginPath();
        ctx.moveTo(-6.6, 7.05);
        ctx.lineTo(6.4, 7.05);
        ctx.stroke();

        // 深色腰靠软垫（保持深炭灰）
        traceRoundRect(ctx, -7.0, 3.5, 14.0, 3.0, 1.3);
        ctx.fillStyle = '#232830';
        ctx.fill();
        ctx.strokeStyle = '#535e6a';
        ctx.lineWidth = 0.55;
        ctx.stroke();

        // 靠背中央旧不锈钢加强脊
        ctx.fillStyle = P.ssMid;
        ctx.fillRect(-1.8, 7.0, 3.6, 2.3);
        ctx.strokeStyle = P.ink;
        ctx.lineWidth = 0.55;
        ctx.strokeRect(-1.8, 7.0, 3.6, 2.3);

        ctx.restore();
    }
}

// -------------------------------------------------------------------------
// 4B. 南侧扇形工作台 2 动态层（复古绿色磷光列车调度节奏 + 掌纹扫描 + 错相硬件灯）
// -------------------------------------------------------------------------
function drawSouthConsoleDynamic(ctx, time) {
    const P = STAINLESS_PAL;

    // 真实铁路调度慢节奏：24s 进路/道岔切换周期（含 2.4s 过渡转换窗）
    const routeCycle = ((time % 24.0) + 24.0) % 24.0;
    const isSiding = routeCycle >= 12.0;
    const routeSwitching =
        (routeCycle >= 10.8 && routeCycle < 13.2) ||
        (routeCycle >= 22.8 || routeCycle < 1.2);

    // 6 节编组缓慢巡检周期（11.4s 依次巡检 C1..C6 + 停顿）
    const pollStep = Math.floor((time % 11.4) / 1.45); // 0..7（0..5 对应 C1..C6，6..7 休止）

    // === 4B-1. 三连复古绿磷光屏幕动态 ===
    for (const m of SOUTH_MONITORS) {
        const rad = m.thetaDeg * DEG2RAD;
        const p = polarPt(m.r, rad);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(rad);

        ctx.save();
        traceRoundRect(ctx, -m.scrW * 0.5 + 0.3, -m.scrH * 0.5 + 0.3, m.scrW - 0.6, m.scrH - 0.6, 0.6);
        ctx.clip();

        if (m.id === 'TRAIN') {
            // --- 左屏：6 节列车编组状态（逐节慢速巡检 + 第 4 节指挥车厢常亮微标 + 制动管压条） ---
            for (let ci = 0; ci < 6; ci++) {
                const cx = -9.4 + ci * 3.2;
                const isPolled = pollStep === ci;
                const isCmdCar = ci === 3; // 第 4 节指挥桥
                ctx.fillStyle = isPolled
                    ? P.grnHot
                    : (isCmdCar ? P.grnBright : 'rgba(74, 222, 128, 0.50)');
                ctx.fillRect(cx + 0.35, -0.45, 1.85, 1.95);
            }

            // 制动管压/供电连贯动态条（4.8s 慢微调）
            const pressFrac = 0.72 + 0.14 * Math.sin(time * (Math.PI * 2 / 4.8));
            ctx.fillStyle = P.grnMain;
            ctx.fillRect(-9.1, 3.45, 18.0 * pressFrac, 0.8);

            // 右上简洁状态码（巡检中 CHK / 就绪 RDY）
            const trnTag = pollStep < 6 ? 'CHK' : 'RDY';
            ctx.font = 'bold 3.3px monospace';
            ctx.fillStyle = pollStep < 6 ? P.grnHot : P.grnMain;
            ctx.textAlign = 'right';
            ctx.textBaseline = 'top';
            ctx.fillText(trnTag, m.scrW * 0.5 - 1.1, -m.scrH * 0.5 + 0.8);

            // 独立慢速横向微扫刷新带（5.9s）
            const scanX = -m.scrW * 0.5 + (((time / 5.9) % 1) * m.scrW);
            ctx.fillStyle = 'rgba(74, 222, 128, 0.11)';
            ctx.fillRect(scanX - 1.4, -m.scrH * 0.5, 2.8, m.scrH);
        } else if (m.id === 'SIGNAL') {
            // --- 中屏：轨道进路、道岔尖轨位置与双信号灯实时状态 ---
            // 顶部进路编号 + 联锁状态（大字清晰易读）
            const rtLabel = isSiding ? 'RT-B' : 'RT-A';
            const sigLabel = routeSwitching ? 'SW!' : 'CLR';

            ctx.font = 'bold 3.9px monospace';
            ctx.fillStyle = P.grnHot;
            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
            ctx.fillText(rtLabel, -m.scrW * 0.5 + 1.4, -m.scrH * 0.5 + 0.9);

            ctx.font = 'bold 3.9px monospace';
            ctx.fillStyle = routeSwitching ? P.sigAmber : P.grnBright;
            ctx.textAlign = 'right';
            ctx.fillText(sigLabel, m.scrW * 0.5 - 1.2, -m.scrH * 0.5 + 0.9);

            // 高亮当前开通进路线与道岔尖轨
            ctx.strokeStyle = routeSwitching ? P.sigAmber : P.grnHot;
            ctx.lineWidth = 1.15;
            ctx.beginPath();
            ctx.moveTo(-10.6, 2.9);
            ctx.lineTo(-3.0, 2.9);
            if (isSiding) {
                ctx.lineTo(1.8, 0.3);
                ctx.lineTo(10.6, 0.3);
            } else {
                ctx.lineTo(10.6, 2.9);
            }
            ctx.stroke();

            // 道岔转辙点菱形高亮标
            ctx.fillStyle = routeSwitching ? P.sigAmber : P.grnHot;
            ctx.fillRect(-3.7, 2.2, 1.4, 1.4);

            // 两处轨道信号机灯色（开通进路=绿、转换中=黄、锁闭支线=红）
            const mainSigCol = routeSwitching ? P.sigAmber : (!isSiding ? P.grnMain : P.sigRed);
            const sideSigCol = routeSwitching ? P.sigAmber : (isSiding ? P.grnMain : P.sigRed);
            ctx.fillStyle = mainSigCol;
            ctx.beginPath();
            ctx.arc(7.8, 4.3, 0.95, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = sideSigCol;
            ctx.beginPath();
            ctx.arc(7.8, -0.35, 0.95, 0, Math.PI * 2);
            ctx.fill();
        } else if (m.id === 'STATION') {
            // --- 右屏：站台俯视闭路监控（3 站台区段慢巡检 + 状态栏 + 5.2s 纵扫） ---
            // 站台 3 处屏蔽门/红外区段慢速轮询高亮（6.4s 周期）
            const bayIdx = Math.floor((time % 6.4) / (6.4 / 3));
            for (let bi = 0; bi < 3; bi++) {
                const bx = -7.0 + bi * 5.2;
                ctx.fillStyle = bi === bayIdx ? P.grnHot : 'rgba(74, 222, 128, 0.38)';
                ctx.fillRect(bx, -1.5, 3.6, 0.85);
            }
            // 下方停靠列车呼吸微标（表明站台有车待命）
            const trainPulse = 0.45 + 0.35 * (0.5 + 0.5 * Math.sin(time * (Math.PI * 2 / 4.4)));
            ctx.fillStyle = `rgba(187, 247, 208, ${trainPulse.toFixed(3)})`;
            ctx.fillRect(-6.8, 2.35, 13.6, 1.0);

            // 右上慢速 REC 指示点（2.0s 周期，错开北台 1.8s）
            const recOn = Math.sin(time * (Math.PI * 2 / 2.0) + 0.9) > -0.15;
            if (recOn) {
                ctx.fillStyle = P.grnHot;
                ctx.beginPath();
                ctx.arc(m.scrW * 0.5 - 2.3, -m.scrH * 0.5 + 2.1, 0.75, 0, Math.PI * 2);
                ctx.fill();
            }

            // 模拟闭路监控慢速纵向刷新扫描线（5.2s 周期）
            const sweepY = -m.scrH * 0.5 + (((time / 5.2) % 1) * m.scrH);
            ctx.fillStyle = 'rgba(187, 247, 208, 0.16)';
            ctx.fillRect(-m.scrW * 0.5, sweepY - 0.9, m.scrW, 1.8);
            ctx.fillStyle = 'rgba(236, 253, 245, 0.44)';
            ctx.fillRect(-m.scrW * 0.5, sweepY, m.scrW, 0.45);
        }

        ctx.restore();

        // 屏幕边框底部硬件状态 LED（三屏各自错相慢节奏，绝不齐闪）
        const ledX = m.w * 0.5 - 3.0;
        const ledY = m.h * 0.5 - 1.1;
        let ledColor = P.ledGreen;
        let ledAlpha = 0.82;
        if (m.id === 'TRAIN') {
            ledColor = P.ledGreen;
            ledAlpha = 0.60 + 0.30 * Math.sin(time * 1.05 + 1.3);
        } else if (m.id === 'SIGNAL') {
            ledColor = routeSwitching ? P.ledAmber : P.ledGreen;
            ledAlpha = routeSwitching
                ? (0.65 + 0.35 * Math.sin(time * 2.2))
                : (0.62 + 0.28 * Math.sin(time * 0.88 + 3.1));
        } else {
            ledColor = P.ledGreen;
            ledAlpha = 0.58 + 0.32 * Math.sin(time * 1.28 + 0.5);
        }
        ctx.fillStyle = ledColor;
        ctx.globalAlpha = ledAlpha;
        ctx.beginPath();
        ctx.arc(ledX, ledY, 0.72, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1.0;

        ctx.restore();
    }

    // === 4B-2. 中央键盘右上 3 颗锁定指示灯（慢节奏错相） ===
    {
        const kp = polarPt(59.9, 0);
        ctx.save();
        ctx.translate(kp.x, kp.y);
        const fy = -9.8 * 0.5 + 1.65;
        const baseX = 24.4 * 0.5 - 4.5;
        ctx.fillStyle = P.ledGreen;
        ctx.globalAlpha = 0.78;
        ctx.fillRect(baseX, fy - 0.35, 0.75, 0.7);
        ctx.fillStyle = P.ledGreenDim;
        ctx.globalAlpha = 0.55;
        ctx.fillRect(baseX + 1.25, fy - 0.35, 0.75, 0.7);
        const scrOn = Math.sin(time * (Math.PI * 2 / 4.7) + 2.1) > 0.35;
        ctx.fillStyle = scrOn ? P.ledAmber : P.ledAmberDim;
        ctx.globalAlpha = scrOn ? 0.85 : 0.45;
        ctx.fillRect(baseX + 2.5, fy - 0.35, 0.75, 0.7);
        ctx.globalAlpha = 1.0;
        ctx.restore();
    }

    // === 4B-3. 左手操控区动态（牵引/联锁推杆随进路状态平滑切换 + 双硬件状态灯） ===
    {
        const lp = polarPt(59.8, -23.5 * DEG2RAD);
        ctx.save();
        ctx.translate(lp.x, lp.y);
        ctx.rotate(-23.5 * DEG2RAD);

        const s1Y = isSiding ? -2.0 : 1.6;
        const s2Y = routeSwitching ? -2.4 : 1.2;
        [
            { sx: 2.2, sy: s1Y, active: isSiding },
            { sx: 6.2, sy: s2Y, active: routeSwitching },
        ].forEach((sl) => {
            ctx.fillStyle = P.ssHi;
            ctx.fillRect(sl.sx - 1.5, sl.sy - 0.85, 3.0, 1.7);
            ctx.strokeStyle = P.ink;
            ctx.lineWidth = 0.55;
            ctx.strokeRect(sl.sx - 1.5, sl.sy - 0.85, 3.0, 1.7);
            ctx.fillStyle = sl.active ? P.grnHot : P.grnMid;
            ctx.fillRect(sl.sx - 1.0, sl.sy - 0.25, 2.0, 0.5);
        });

        // 左=道岔转换警示橙/红灯（仅转换窗亮橙，其余暗灭）；右=调度系统绿灯慢呼吸
        ctx.fillStyle = routeSwitching ? P.ledAmber : P.ledRedDim;
        ctx.globalAlpha = routeSwitching ? 0.92 : 0.38;
        ctx.beginPath();
        ctx.arc(-7.3, -3.45, 0.72, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = P.ledGreen;
        ctx.globalAlpha = 0.64 + 0.26 * Math.sin(time * 0.92 + 3.4);
        ctx.beginPath();
        ctx.arc(-5.5, -3.45, 0.72, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1.0;

        ctx.restore();
    }

    // === 4B-4. 右手侧掌纹识别装置动态（复古绿慢速往返扫描 + 状态条 + 错相双灯） ===
    {
        const pp = polarPt(59.9, 25.2 * DEG2RAD);
        ctx.save();
        ctx.translate(pp.x, pp.y);
        ctx.rotate(25.2 * DEG2RAD);

        const bw = 15.8;
        const bh = 11.8;
        const gx = -bw * 0.5 + 1.4;
        const gy = -bh * 0.5 + 1.3;
        const gw = 8.8;
        const gh = 9.2;

        // 4.2s 慢速柔和往返扫光 + 掌心微呼吸
        const breath = 0.5 + 0.5 * Math.sin(time * (Math.PI * 2 / 4.2) + 1.4);
        const scanU = 0.5 - 0.5 * Math.cos(time * (Math.PI * 2 / 4.2) + 1.4);
        const scanY = gy + 1.0 + scanU * (gh - 2.0);

        ctx.save();
        traceRoundRect(ctx, gx + 0.4, gy + 0.4, gw - 0.8, gh - 0.8, 0.7);
        ctx.clip();

        ctx.fillStyle = `rgba(34, 197, 94, ${(0.07 + 0.13 * breath).toFixed(3)})`;
        ctx.fillRect(gx + 1.6, gy + 1.4, gw - 3.2, gh - 2.4);

        ctx.fillStyle = 'rgba(74, 222, 128, 0.24)';
        ctx.fillRect(gx, scanY - 1.0, gw, 2.0);
        ctx.fillStyle = P.grnBright;
        ctx.fillRect(gx + 0.5, scanY - 0.25, gw - 1.0, 0.55);

        ctx.restore();

        // 右侧微型三格状态条（慢速轮询，进路切换时全亮校验）
        const rx = gx + gw + 1.1;
        const rw = 3.2;
        for (let b = 0; b < 3; b++) {
            const by = gy + 0.9 + b * 1.15;
            const lit = routeSwitching
                ? true
                : (((Math.floor(time * 0.82) + b) % 3) === 0);
            ctx.fillStyle = lit ? (routeSwitching ? P.grnBright : P.grnMain) : 'rgba(34, 197, 94, 0.22)';
            ctx.fillRect(rx + 0.55, by, rw - 1.1, 0.65);
        }

        // 右下双灯（上：橙色待机慢呼吸 3.5s；下：绿色就绪常亮微脉动 5.5s）
        const amberPulse = 0.42 + 0.50 * (0.5 + 0.5 * Math.sin(time * (Math.PI * 2 / 3.5) + 1.7));
        ctx.fillStyle = P.ledAmber;
        ctx.globalAlpha = amberPulse;
        ctx.beginPath();
        ctx.arc(rx + rw * 0.5, gy + 6.35, 0.68, 0, Math.PI * 2);
        ctx.fill();

        const greenPulse = 0.62 + 0.28 * Math.sin(time * (Math.PI * 2 / 5.5) + 0.8);
        ctx.fillStyle = P.ledGreen;
        ctx.globalAlpha = greenPulse;
        ctx.beginPath();
        ctx.arc(rx + rw * 0.5, gy + 8.0, 0.68, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1.0;

        ctx.restore();
    }
}

export function getEastControlRoomSouthConsoleProp(opts = {}) {
    const crCx = opts.crCx ?? EAST_SOUTH_CONSOLE_SPEC.crCx;
    const crCy = opts.crCy ?? EAST_SOUTH_CONSOLE_SPEC.crCy;
    const rotDeg = opts.rotDeg ?? EAST_SOUTH_CONSOLE_SPEC.rotDeg;
    const rotRad = rotDeg * DEG2RAD;
    const cacheKey = `__l8EastSouthConsoleStatic_v5_${crCx.toFixed(1)}_${crCy.toFixed(1)}_${rotDeg.toFixed(2)}`;

    // 旋转 180° + (-6.82°) 后覆盖南台与座椅及阴影，四周余量 >= 5px
    const boxMinX = -60;
    const boxMaxX = 70;
    const boxMinY = 14;
    const boxMaxY = 94;
    const boxW = boxMaxX - boxMinX; // 130
    const boxH = boxMaxY - boxMinY; // 80

    return {
        type: 'east_control_room_south_console',
        cx: crCx - Math.sin(rotRad) * 60,
        cy: crCy + Math.cos(rotRad) * 60,
        x: crCx + boxMinX,
        y: crCy + boxMinY,
        w: boxW,
        h: boxH,
        label: 'EAST CONTROL ROOM SOUTH SECTOR CONSOLE 2',
        displayName: 'RAIL DISPATCH CONSOLE 02',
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
                hctx.rotate(Math.PI + rotRad);
                drawSouthConsoleStatic(hctx);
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

            // 2. 绘制每帧动态层（围绕圆心旋转 180° + rotRad 与静态本体严格重合）
            const time = (typeof performance !== 'undefined' && performance.now)
                ? (performance.now() * 0.001)
                : ((Date.now() - MODULE_START_MS) * 0.001);
            ctx.save();
            ctx.translate(crCx, crCy);
            ctx.rotate(Math.PI + rotRad);
            drawSouthConsoleDynamic(ctx, time);
            ctx.restore();
        },
    };
}

// =========================================================================
// 5. 主控室旧化夹层玻璃实装（外圈 R=115.6 与内圈 R=88.0 之间，环宽 27.6px）
//    - 真透明旧化浮法夹层玻璃：底层结构地板/接缝清晰透出，仅轻微冷灰绿偏色压暗。
//    - 12 块弧形分格幕墙玻璃（11 道径向做旧钢压条，均分 25.09° / 中弧长 44.6px）+
//      西侧入口切口（y=1135..1221，净宽 86.0px）完全留空、两端配重型封边竖框。
//    - 彻底替代原内外两圈绿色占位线与蓝色色块，自带旧化边角积灰、局部冷凝雾化、
//      干涸水痕污渍、微划痕及克制的斜向玻璃反光带。
//    - 2× 超采样一次烘焙，零 shadowBlur，纯视觉无碰撞。
// =========================================================================

export const EAST_GLASS_INTERLAYER_SPEC = {
    crCx: 2600.4,
    crCy: 1168.9,
    rIn: 88.0,
    rOut: 115.6,
    bandWidth: 27.6,
    corYTop: 1135.0,
    corYBot: 1221.0,
    entryDoorX: 2498.0,
    entryDoorW: 16.0,
    paneCount: 12,
    // 真半透明黄银色玻璃底色（与站台门 0.36–0.40 透明度对齐，透出下方真实地面贴图）
    baseFillRgba: 'rgba(255, 234, 188, 0.36)',
};

function drawGlassInterlayerStatic(ctx) {
    const { crCx, crCy, rIn, rOut, corYTop, corYBot, entryDoorX, entryDoorW, paneCount } = EAST_GLASS_INTERLAYER_SPEC;
    const dyTop = corYTop - crCy; // -33.9
    const dyBot = corYBot - crCy; // +52.1

    const outTopX = -Math.sqrt(rOut * rOut - dyTop * dyTop);
    const outBotX = -Math.sqrt(rOut * rOut - dyBot * dyBot);
    const inTopX = -Math.sqrt(rIn * rIn - dyTop * dyTop);
    const inBotX = -Math.sqrt(rIn * rIn - dyBot * dyBot);

    const outAngTop = Math.atan2(dyTop, outTopX); // -163.01°
    const outAngBot = Math.atan2(dyBot, outBotX); // +153.20°
    const inAngTop = Math.atan2(dyTop, inTopX);   // -157.33°
    const inAngBot = Math.atan2(dyBot, inBotX);   // +143.71°

    // 入口门留空东沿（严格对齐入口门占位东沿 x = 2514.0，门西侧角块直接删除，由完整蓝银通道玻璃替代）
    const dxDoorE = entryDoorX + entryDoorW - crCx;  // -86.4
    const dyOutDoorE = Math.sqrt(rOut * rOut - dxDoorE * dxDoorE); // ~76.801
    const dyOutTopE = -dyOutDoorE;
    const dyOutBotE = +dyOutDoorE;
    const outAngTopE = Math.atan2(dyOutTopE, dxDoorE); // -138.37°
    const outAngBotE = Math.atan2(dyOutBotE, dxDoorE); // +138.37°

    // 统一闭合玻璃环带裁切路径（仅保留入口门东沿 x >= 2514.0 主环带，入口门槽 x = 2498..2514 与西侧通道切口完全留空）
    const traceGlassBand = () => {
        ctx.beginPath();
        ctx.moveTo(dxDoorE, dyOutTopE);
        ctx.arc(0, 0, rOut, outAngTopE, outAngBotE, false);
        ctx.lineTo(dxDoorE, dyBot);
        ctx.lineTo(inBotX, dyBot);
        ctx.arc(0, 0, rIn, inAngBot, inAngTop, true);
        ctx.lineTo(dxDoorE, dyTop);
        ctx.closePath();
    };

    // 11 道内部径向细压条角度（将内弧 -157.33°..+143.71° 均分为 12 块弧形玻璃，每格 25.09° / 中弧 44.6px）
    const totalInnerSpan = inAngBot - inAngTop; // 5.254 rad = 301.04°
    const paneStep = totalInnerSpan / paneCount; // 0.4378 rad = 25.09°
    const mullionAngles = [];
    for (let k = 1; k < paneCount; k++) {
        mullionAngles.push(inAngTop + k * paneStep);
    }

    ctx.save();
    traceGlassBand();
    ctx.clip();

    // =====================================================================
    // 1. 真半透明黄银色玻璃本体（与站台门 0.36–0.40 透明度齐平，下方菱形钢板与相邻地面清晰透出）
    // =====================================================================
    ctx.fillStyle = EAST_GLASS_INTERLAYER_SPEC.baseFillRgba;
    ctx.fillRect(-rOut - 2, -rOut - 2, (rOut + 2) * 2, (rOut + 2) * 2);

    // =====================================================================
    // 2. 平板玻璃厚切边折光渐变（中部保持 0.00 完全通透，仅内外截面边缘泛起清亮折射光）
    // =====================================================================
    const glassTint = ctx.createRadialGradient(0, 0, rIn, 0, 0, rOut);
    glassTint.addColorStop(0.0, 'rgba(255, 248, 232, 0.24)');   // 内边厚玻璃截面折射
    glassTint.addColorStop(0.12, 'rgba(255, 248, 232, 0.00)');  // 中部零额外遮挡，清晰透出地面
    glassTint.addColorStop(0.88, 'rgba(255, 248, 232, 0.00)');
    glassTint.addColorStop(1.0, 'rgba(255, 248, 232, 0.24)');   // 外边厚玻璃截面折射
    ctx.fillStyle = glassTint;
    ctx.fillRect(-rOut - 2, -rOut - 2, (rOut + 2) * 2, (rOut + 2) * 2);

    // =====================================================================
    // 3. 反光（提一档强度 + 2 处明确固定光源反射亮斑，柔和渐隐、非均匀不镜面）
    //    + 4. 补足被底色略微冲淡的半透明非均匀旧化（与北/南两台工作台旧化程度对齐）
    // =====================================================================
    const paneGlass = [
        // dust: 边角半透灰尘, fog: 局部半透雾化, water: 水痕等级, refl: 反光强度（非均匀）, spot: 明确固定光源亮斑强度
        { dust: 0.18, fog: 0.11, water: 1, refl: 1.08, focal: true, spot: 0.85 },  // 0 NW  迎通道灯光明确亮斑
        { dust: 0.13, fog: 0.06, water: 0, refl: 0.50, focal: false, spot: 0.0 },  // 1 NNW 过渡弱反光（清透区）
        { dust: 0.21, fog: 0.18, water: 2, refl: 1.28, focal: true, spot: 1.00 },  // 2 NNE 迎船坞顶灯主亮斑
        { dust: 0.26, fog: 0.21, water: 2, refl: 1.05, focal: true, spot: 0.48 },  // 3 NE  船坞侧高光延续 + 潮气雾化
        { dust: 0.17, fog: 0.11, water: 1, refl: 0.36, focal: false, spot: 0.0 },  // 4 ENE 弱反光
        { dust: 0.12, fog: 0.06, water: 0, refl: 0.28, focal: false, spot: 0.0 },  // 5 E   清透弱反光
        { dust: 0.16, fog: 0.09, water: 1, refl: 0.30, focal: false, spot: 0.0 },  // 6 ESE 弱反光
        { dust: 0.28, fog: 0.19, water: 2, refl: 0.24, focal: false, spot: 0.0 },  // 7 SE  下沿边角积灰偏重
        { dust: 0.34, fog: 0.24, water: 2, refl: 0.20, focal: false, spot: 0.0 },  // 8 SSE 下沿积灰与雾化最重
        { dust: 0.31, fog: 0.20, water: 2, refl: 0.32, focal: false, spot: 0.0 },  // 9 SSW 下沿积灰重
        { dust: 0.20, fog: 0.13, water: 1, refl: 0.82, focal: false, spot: 0.40 }, // 10 SW 侧光次级柔和亮斑
        { dust: 0.16, fog: 0.08, water: 1, refl: 0.42, focal: false, spot: 0.0 },  // 11 WSW 弱反光
    ];

    for (let pi = 0; pi < paneCount; pi++) {
        const a0 = inAngTop + pi * paneStep;
        const a1 = a0 + paneStep;
        const am = (a0 + a1) * 0.5;
        const g = paneGlass[pi];
        const rMid = (rIn + rOut) * 0.5;

        // 3A) 窗格独立斜向柔和反光带（先绘制在旧化层之下，让旧化自然压在反光表层上）
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, rOut - 1.0, a0 + 0.008, a1 - 0.008, false);
        ctx.arc(0, 0, rIn + 1.0, a1 - 0.008, a0 + 0.008, true);
        ctx.closePath();
        ctx.clip();

        const px = Math.cos(am) * rMid;
        const py = Math.sin(am) * rMid;
        ctx.translate(px, py);
        ctx.rotate(-38 * DEG2RAD);

        const shift = ((pi % 3) - 1) * 4.2;
        const rA = g.refl;

        // 主宽斜向柔光带（纯白清透反光，略提亮以支撑白玻璃存在感，边缘完全渐隐至 0）
        const mainRefl = ctx.createLinearGradient(shift - 13, 0, shift + 7, 0);
        mainRefl.addColorStop(0.0, 'rgba(248, 248, 248, 0)');
        mainRefl.addColorStop(0.36, `rgba(250, 250, 250, ${(0.25 * rA).toFixed(3)})`);
        mainRefl.addColorStop(0.62, `rgba(255, 255, 255, ${(0.34 * rA).toFixed(3)})`);
        mainRefl.addColorStop(1.0, 'rgba(248, 248, 248, 0)');
        ctx.fillStyle = mainRefl;
        ctx.fillRect(shift - 13, -28, 20, 56);

        // 伴随细亮斜丝（纯白清透高光，迎光区更明晰、背光区柔和克制）
        if (g.focal) {
            const brightBand = ctx.createLinearGradient(shift + 3.0, 0, shift + 9.2, 0);
            brightBand.addColorStop(0.0, 'rgba(255, 255, 255, 0)');
            brightBand.addColorStop(0.5, `rgba(255, 255, 255, ${(0.48 * rA).toFixed(3)})`);
            brightBand.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
            ctx.fillStyle = brightBand;
            ctx.fillRect(shift + 3.0, -28, 6.2, 56);
        } else {
            const faintBand = ctx.createLinearGradient(shift + 2.8, 0, shift + 7.4, 0);
            faintBand.addColorStop(0.0, 'rgba(252, 252, 252, 0)');
            faintBand.addColorStop(0.5, `rgba(252, 252, 252, ${(0.22 * rA).toFixed(3)})`);
            faintBand.addColorStop(1.0, 'rgba(252, 252, 252, 0)');
            ctx.fillStyle = faintBand;
            ctx.fillRect(shift + 2.8, -28, 4.6, 56);
        }

        // 3B) 局部固定光源反射亮斑（纯白光源落点，仅在北东/西北/西南落点出现，柔和羽化）
        if (g.spot > 0) {
            ctx.save();
            ctx.translate(shift - 1.5, -2.5);
            ctx.scale(1.0, 2.15);
            const spotGrad = ctx.createRadialGradient(0, 0, 0.6, 0, 0, 7.6);
            spotGrad.addColorStop(0.0, `rgba(255, 255, 255, ${(0.50 * g.spot).toFixed(3)})`);
            spotGrad.addColorStop(0.45, `rgba(250, 250, 250, ${(0.25 * g.spot).toFixed(3)})`);
            spotGrad.addColorStop(1.0, 'rgba(248, 248, 248, 0)');
            ctx.fillStyle = spotGrad;
            ctx.beginPath();
            ctx.arc(0, 0, 7.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
        ctx.restore();

        // 4A) 半透明边角与下沿积灰污渍（压在反光上方以体现表层积尘，微补对比以防被白反光冲淡）
        const dustSpots = [
            { a: a0 + 0.055, r: rOut - 3.0, rad: 11.8, alpha: g.dust * 1.06 },
            { a: a1 - 0.055, r: rOut - 3.2, rad: 11.0, alpha: g.dust * 0.95 },
            { a: a0 + 0.065, r: rIn + 2.8, rad: 8.6, alpha: g.dust * 0.70 },
        ];
        for (const ds of dustSpots) {
            const cx = Math.cos(ds.a) * ds.r;
            const cy = Math.sin(ds.a) * ds.r;
            const dg = ctx.createRadialGradient(cx, cy, 0.8, cx, cy, ds.rad);
            dg.addColorStop(0.0, `rgba(84, 74, 56, ${ds.alpha.toFixed(3)})`);
            dg.addColorStop(0.55, `rgba(74, 68, 54, ${(ds.alpha * 0.46).toFixed(3)})`);
            dg.addColorStop(1.0, 'rgba(74, 68, 54, 0)');
            ctx.fillStyle = dg;
            ctx.beginPath();
            ctx.arc(cx, cy, ds.rad, 0, Math.PI * 2);
            ctx.fill();
        }

        // 4B) 局部半透冷凝雾化（保留大片清透与反光区，在船坞侧与南下沿偏角明显起雾）
        if (g.fog >= 0.08) {
            const fx = Math.cos(am + (pi % 2 === 0 ? 0.09 : -0.08)) * (rMid + 4.2);
            const fy = Math.sin(am + (pi % 2 === 0 ? 0.09 : -0.08)) * (rMid + 4.2);
            const fg = ctx.createRadialGradient(fx, fy, 1.0, fx, fy, 14.2);
            fg.addColorStop(0.0, `rgba(228, 226, 222, ${g.fog.toFixed(3)})`);
            fg.addColorStop(0.58, `rgba(214, 212, 208, ${(g.fog * 0.46).toFixed(3)})`);
            fg.addColorStop(1.0, 'rgba(214, 212, 208, 0)');
            ctx.fillStyle = fg;
            ctx.beginPath();
            ctx.arc(fx, fy, 14.2, 0, Math.PI * 2);
            ctx.fill();
        }

        // 4C) 局部不规则半透水渍斑（已移除原 4C 生硬直线径向水痕条，仅保留柔和羽化水渍斑，分格压条不动）
        if (g.water >= 1 && (pi === 2 || pi === 3 || pi === 7 || pi === 8 || pi === 10)) {
            const wa = a0 + paneStep * (0.28 + (pi % 3) * 0.22);
            const sx = Math.cos(wa - 0.05) * (rOut - 6.5 - (pi % 3) * 2.2);
            const sy = Math.sin(wa - 0.05) * (rOut - 6.5 - (pi % 3) * 2.2);
            const srx = 2.8 + (pi % 3) * 0.9;
            const sry = 1.8 + ((pi + 1) % 2) * 0.8;
            ctx.save();
            ctx.translate(sx, sy);
            ctx.rotate(wa + 0.4);
            ctx.scale(1.0, sry / srx);
            const sg = ctx.createRadialGradient(0, 0, 0.3, 0, 0, srx);
            sg.addColorStop(0.0, 'rgba(214, 212, 206, 0.06)');
            sg.addColorStop(0.72, 'rgba(230, 228, 222, 0.23)');
            sg.addColorStop(1.0, 'rgba(230, 228, 222, 0)');
            ctx.fillStyle = sg;
            ctx.beginPath();
            ctx.arc(0, 0, srx, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
    }

    // 4D) 原 4 处硬直线微划痕已移除，避免玻璃表面出现生硬额外细线

    // =====================================================================
    // 4E. 玻璃分格上下（内外）边缘细亮线：模拟白玻璃截面的连续一线纯白反光（细、连续、略提亮）
    // =====================================================================
    // 内圈玻璃截面纯白折射衬底 + 纤细连续一线光 (rIn + 1.35)
    ctx.strokeStyle = 'rgba(246, 246, 246, 0.16)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, rIn + 1.55, inAngTop + 0.010, inAngBot - 0.010, false);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 0.72;
    ctx.beginPath();
    ctx.arc(0, 0, rIn + 1.30, inAngTop + 0.010, inAngBot - 0.010, false);
    ctx.stroke();

    // 外圈玻璃截面纯白折射衬底 + 纤细连续一线光 (rOut - 1.35)
    ctx.strokeStyle = 'rgba(244, 244, 244, 0.14)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, rOut - 1.55, outAngTop + 0.010, outAngBot - 0.010, false);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.68)';
    ctx.lineWidth = 0.72;
    ctx.beginPath();
    ctx.arc(0, 0, rOut - 1.30, outAngTop + 0.010, outAngBot - 0.010, false);
    ctx.stroke();

    ctx.restore(); // end glass band clip

    // =====================================================================
    // 5. 细而压暗的分格压条与内外封边（保持现状：细压条、压暗颜色，亮线只留在玻璃截面处）
    // =====================================================================
    // 1) 外圈细暗压边 (R = 115.6，仅保留入口门东沿 x >= 2514.0 主环带)
    ctx.strokeStyle = 'rgba(12, 16, 22, 0.86)';
    ctx.lineWidth = 1.65;
    ctx.beginPath();
    ctx.arc(0, 0, rOut, outAngTopE, outAngBotE, false);
    ctx.stroke();

    ctx.strokeStyle = '#3f4a56';
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.arc(0, 0, rOut, outAngTopE, outAngBotE, false);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(154, 178, 192, 0.30)';
    ctx.lineWidth = 0.38;
    ctx.beginPath();
    ctx.arc(0, 0, rOut - 0.35, outAngTopE, outAngBotE, false);
    ctx.stroke();

    // 2) 内圈细暗压边 (R = 88.0，不压控制台 r<=87.0)
    ctx.strokeStyle = 'rgba(12, 16, 22, 0.84)';
    ctx.lineWidth = 1.55;
    ctx.beginPath();
    ctx.arc(0, 0, rIn + 0.2, inAngTop, inAngBot, false);
    ctx.stroke();

    ctx.strokeStyle = '#3d4854';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(0, 0, rIn + 0.2, inAngTop, inAngBot, false);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(154, 178, 192, 0.26)';
    ctx.lineWidth = 0.35;
    ctx.beginPath();
    ctx.arc(0, 0, rIn + 0.55, inAngTop, inAngBot, false);
    ctx.stroke();

    // 3) 11 道细暗径向分格压条（颜色压暗、宽度收细，绝不像金属环或铁框）
    for (const ma of mullionAngles) {
        const ca = Math.cos(ma);
        const sa = Math.sin(ma);
        const x0 = ca * (rIn + 0.2);
        const y0 = sa * (rIn + 0.2);
        const x1 = ca * rOut;
        const y1 = sa * rOut;

        ctx.strokeStyle = 'rgba(12, 16, 22, 0.84)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();

        ctx.strokeStyle = '#424d59';
        ctx.lineWidth = 0.88;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(160, 182, 196, 0.26)';
        ctx.lineWidth = 0.35;
        ctx.beginPath();
        ctx.moveTo(ca * (rIn + 1.2), sa * (rIn + 1.2));
        ctx.lineTo(ca * (rOut - 1.0), sa * (rOut - 1.0));
        ctx.stroke();
    }

    // 4) 西侧切口与入口门留空（x = 2498..2514）的细暗端头收口压条
    const strokeJambCap = (x0, y0, x1, y1, hx0, hy0, hx1, hy1) => {
        ctx.strokeStyle = 'rgba(12, 16, 22, 0.88)';
        ctx.lineWidth = 1.85;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();

        ctx.strokeStyle = '#485460';
        ctx.lineWidth = 1.05;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(166, 188, 202, 0.34)';
        ctx.lineWidth = 0.4;
        ctx.beginPath();
        ctx.moveTo(hx0, hy0);
        ctx.lineTo(hx1, hy1);
        ctx.stroke();
    };

    // 4a) 通道上下沿水平封边（仅入口门东沿 x = 2514.0 至内圈之间）
    [
        { x0: dxDoorE, x1: inTopX, y: dyTop },
        { x0: dxDoorE, x1: inBotX, y: dyBot },
    ].forEach((jb) => {
        strokeJambCap(jb.x0, jb.y, jb.x1, jb.y, jb.x0 + 0.4, jb.y - 0.35, jb.x1 - 0.4, jb.y - 0.35);
    });

    // 4b) 入口门留空东侧（x = 2514.0）垂直端头收口压条（西侧由蓝银通道玻璃在 x = 2498.0 垂直收口）
    [
        { x: dxDoorE, y0: dyOutTopE, y1: dyTop },
        { x: dxDoorE, y0: dyBot,     y1: dyOutBotE },
    ].forEach((vj) => {
        strokeJambCap(vj.x, vj.y0, vj.x, vj.y1, vj.x - 0.35, vj.y0 + 0.4, vj.x - 0.35, vj.y1 - 0.4);
    });
}

export function getEastControlRoomGlassInterlayerProp(opts = {}) {
    const crCx = opts.crCx ?? EAST_GLASS_INTERLAYER_SPEC.crCx;
    const crCy = opts.crCy ?? EAST_GLASS_INTERLAYER_SPEC.crCy;
    const cacheKey = `__l8EastGlassInterlayerStatic_v13_${crCx.toFixed(1)}_${crCy.toFixed(1)}`;
    const halfBox = 124;
    const boxSize = halfBox * 2; // 248

    return {
        type: 'east_control_room_glass_interlayer',
        cx: crCx,
        cy: crCy,
        x: crCx - halfBox,
        y: crCy - halfBox,
        w: boxSize,
        h: boxSize,
        label: 'EAST CONTROL ROOM AGED GLASS INTERLAYER',
        displayName: 'CONTROL ROOM OBSERVATION GLASS',
        noCollision: true,
        hideLabel: true,
        draw: (ctx) => {
            if (!window[cacheKey]) {
                const SS = 2;
                const hi = document.createElement('canvas');
                hi.width = boxSize * SS;
                hi.height = boxSize * SS;
                const hctx = hi.getContext('2d');
                hctx.save();
                hctx.scale(SS, SS);
                hctx.translate(halfBox, halfBox);
                drawGlassInterlayerStatic(hctx);
                hctx.restore();

                const baked = document.createElement('canvas');
                baked.width = boxSize;
                baked.height = boxSize;
                const bctx = baked.getContext('2d');
                bctx.imageSmoothingEnabled = true;
                bctx.imageSmoothingQuality = 'high';
                bctx.drawImage(hi, 0, 0, boxSize, boxSize);
                window[cacheKey] = baked;
            }

            ctx.save();
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(window[cacheKey], crCx - halfBox, crCy - halfBox);
            ctx.restore();
        },
    };
}

