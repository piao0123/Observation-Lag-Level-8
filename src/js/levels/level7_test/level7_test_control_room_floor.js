// =========================================================================
// Level 8 东侧房间 · 主控室金属防滑花纹钢板地板（菱形凸纹钢板）
// 架构与边界：
//   - 严格限定在主控室内圈以内（R = 88.0）及西侧入口门喉道（x = 2498.0 起、y = 1135..1221），
//     100% 替换原青绿色占位填充，绝不侵入外侧玻璃夹层（R = 88.0..115.6）或通道（x < 2498.0）。
//   - 底色明度严格校准在不锈钢工作台（#7c8690, Y≈132）与潜艇/CV-22 机身（Y≈39..62）之间：
//     深灰金属主调 #3d444d..#474f59（Y≈67..78），顶灯局部漫反射提亮至 ~#535c67（Y≈90），
//     与不锈钢控制台拉开清晰明度层级、不抢戏，同时一眼亮于潜艇与 CV-22 机身。
//   - 2× 超采样离屏烘焙再下采样绘制，全链路 shadowBlur = 0，纯视觉无碰撞：
//       1) 多块螺栓拼接防滑钢板 + 接缝暗槽/受光倒角 + 沉头铆钉螺栓
//       2) 正交交替 ±45° 菱形/米粒凸纹（步距 8.0px、单颗长 5.7px × 宽 1.72px，
//          统一西北顶光锐利高光脊 + 东南深阴影面，1× 原图与放大均可清晰辨识凸起立体感）
//       3) 旧化四要素齐全：接缝/边角/个别螺栓不均匀氧化锈迹与斑点、局部顶灯漫反射反光、
//          工作台/座椅下油污积灰、常走动区与座椅滚轮磨亮/细金属划痕/接缝棱磨白（严禁脚印/鞋印/泥印）
//       4) 三台控制台与三张座椅底部的接地接触阴影，保证设备沉稳落在钢板上不漂浮。
// =========================================================================

import { EAST_CONTROL_ROOM_CONSOLES_ROT_DEG } from './level7_test_control_room.js';

const DEG2RAD = Math.PI / 180;

export const EAST_CONTROL_ROOM_FLOOR_SPEC = {
    crCx: 2600.4,
    crCy: 1168.9,
    rIn: 88.0,
    corYTop: 1135.0,
    corYBot: 1221.0,
    entryDoorX: 2498.0,
    consoleRotDeg: EAST_CONTROL_ROOM_CONSOLES_ROT_DEG,
};

// 确定性哈希（保证多帧/重载纹路、锈迹、污渍、划痕完全稳定）
function floorHash(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
}

// 构造主控室地板精确裁切路径（相对圆心 (crCx, crCy)）
function traceControlRoomFloorPath(ctx, spec) {
    const { crCx, crCy, rIn, corYTop, corYBot, entryDoorX } = spec;
    const dyTop = corYTop - crCy;       // -33.9
    const dyBot = corYBot - crCy;       // +52.1
    const dxEntry = entryDoorX - crCx;  // -102.4

    const inTopX = -Math.sqrt(rIn * rIn - dyTop * dyTop);
    const inBotX = -Math.sqrt(rIn * rIn - dyBot * dyBot);
    const angTop = Math.atan2(dyTop, inTopX);
    const angBot = Math.atan2(dyBot, inBotX);

    ctx.beginPath();
    ctx.moveTo(dxEntry, dyTop);
    ctx.lineTo(inTopX, dyTop);
    ctx.arc(0, 0, rIn, angTop, angBot, false);
    ctx.lineTo(dxEntry, dyBot);
    ctx.closePath();
}

// 点到线段最短距离（常走动区磨亮权重）
function distToSegment(px, py, ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;
    if (lenSq < 1e-6) return Math.hypot(px - ax, py - ay);
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

// 绘制单颗细长尖端菱形/米粒状防滑凸纹路径（水平基准，调用前已旋转至 ±45°）
function traceDiamondLug(ctx, halfLen, halfWid) {
    ctx.beginPath();
    ctx.moveTo(-halfLen, 0);
    ctx.quadraticCurveTo(0, -halfWid, halfLen, 0);
    ctx.quadraticCurveTo(0, halfWid, -halfLen, 0);
    ctx.closePath();
}

// 绘制不规则多瓣有机斑块（用于锈迹/油污，杜绝死板正圆或矩形硬边）
function drawOrganicStain(ctx, cx, cy, rx, ry, rot, seed, stops, lobes = 3) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    for (let i = 0; i < lobes; i++) {
        const ox = i === 0 ? 0 : (floorHash(seed + i * 11.3) - 0.5) * rx * 0.95;
        const oy = i === 0 ? 0 : (floorHash(seed + i * 23.7) - 0.5) * ry * 0.85;
        const scale = i === 0 ? 1.0 : (0.52 + floorHash(seed + i * 7.1) * 0.42);
        const lrx = rx * scale;
        const lry = ry * scale;
        ctx.save();
        ctx.translate(ox, oy);
        ctx.scale(1, lry / lrx);
        const g = ctx.createRadialGradient(0, 0, Math.max(0.5, lrx * 0.08), 0, 0, lrx);
        for (const [pos, col] of stops) g.addColorStop(pos, col);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, lrx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
    ctx.restore();
}

// -------------------------------------------------------------------------
// 静态 2× 超采样主绘制流程
// -------------------------------------------------------------------------
function renderControlRoomFloorHiRes(ctx, spec) {
    const { crCx, crCy, rIn, corYTop, corYBot, entryDoorX } = spec;
    const consoleRotDeg = spec.consoleRotDeg ?? EAST_CONTROL_ROOM_CONSOLES_ROT_DEG;
    const consoleRotRad = consoleRotDeg * DEG2RAD;
    const cosR = Math.cos(consoleRotRad);
    const sinR = Math.sin(consoleRotRad);
    const rotPt = (x, y) => ({
        x: x * cosR - y * sinR,
        y: x * sinR + y * cosR,
    });

    const dyTop = corYTop - crCy;       // -33.9
    const dyBot = corYBot - crCy;       // +52.1
    const dxEntry = entryDoorX - crCx;  // -102.4

    // 模块化钢板分块接缝（垂直 4 道 + 水平 3 道，分块约 42~44px）
    const seamXs = [-64, -22, 22, 64];
    const seamYs = [-42, 0, 42];
    const colBounds = [dxEntry - 2, ...seamXs, rIn + 2];
    const rowBounds = [-rIn - 2, ...seamYs, rIn + 2];

    // 三张座椅局部中心坐标（随三台控制台同步绕圆心旋转 consoleRotDeg，与各控制台 seatDist = 34.0 严格对齐）
    const chairCenters = [
        rotPt(0, -34.0),
        rotPt(34.0, 0),
        rotPt(0, 34.0),
    ];

    // 常走动动线（入口喉道 -> 中央枢纽 -> 旋转后的三台座椅位）
    const nApproach = rotPt(0, -24);
    const eApproach = rotPt(24, 0);
    const sApproach = rotPt(0, 24);
    const trafficPaths = [
        [-96, 8, -20, 6],
        [-20, 6, nApproach.x, nApproach.y],
        [-20, 6, eApproach.x, eApproach.y],
        [-20, 6, sApproach.x, sApproach.y],
        [-8, -12, 16, -2],
        [-8, 12, 16, 4],
    ];

    // 局部顶灯反光权重（偏西北主顶灯漫反射池 + 入口微溢光，非均匀不镜面）
    const evalLightFactor = (x, y) => {
        const dMain = Math.hypot((x + 14) / 54, (y + 10) / 44);
        const mainPool = Math.max(0, 1 - dMain * dMain);
        const dEntry = Math.hypot((x + 74) / 30, (y - 6) / 26);
        const entryPool = Math.max(0, 1 - dEntry * dEntry) * 0.45;
        return Math.min(1, mainPool * 0.90 + entryPool);
    };

    // 局部走动与座椅脚轮磨损磨亮权重
    const evalWearFactor = (x, y) => {
        let w = 0;
        for (let i = 0; i < trafficPaths.length; i++) {
            const p = trafficPaths[i];
            const d = distToSegment(x, y, p[0], p[1], p[2], p[3]);
            if (d < 17) {
                const f = 1 - d / 17;
                w = Math.max(w, f * f * 0.86);
            }
        }
        for (let ci = 0; ci < chairCenters.length; ci++) {
            const c = chairCenters[ci];
            const dc = Math.hypot(x - c.x, y - c.y);
            if (dc > 5.5 && dc < 14.0) {
                const ring = 1 - Math.abs(dc - 9.8) / 4.2;
                w = Math.max(w, ring * 0.90);
            }
        }
        return Math.min(1, w);
    };

    ctx.save();
    traceControlRoomFloorPath(ctx, spec);
    ctx.clip();

    // =====================================================================
    // 1. 深灰金属钢板底色（明度 Y≈62..78：明显深于不锈钢台 Y≈132，又一眼亮于潜艇 Y≈39 / CV-22 Y≈55）
    // =====================================================================
    const baseGrad = ctx.createRadialGradient(-15, -10, 6, 0, 0, rIn + 18);
    baseGrad.addColorStop(0.0, '#48505a'); // 顶灯中心深灰钢面 (Y≈78)
    baseGrad.addColorStop(0.52, '#3e454e'); // 主体深灰花纹钢板底色 (Y≈68)
    baseGrad.addColorStop(0.84, '#363c45'); // 外沿略收暗金属底色 (Y≈59)
    baseGrad.addColorStop(1.0, '#2e343c');  // 靠内墙根自然压暗 (Y≈51)
    ctx.fillStyle = baseGrad;
    ctx.fillRect(dxEntry - 4, -rIn - 4, (rIn - dxEntry) + 8, rIn * 2 + 8);

    // =====================================================================
    // 2. 分块钢板批次微色差 + 轧制金属拉丝肌理（杜绝整片塑料/橡皮泥平涂）
    // =====================================================================
    for (let ci = 0; ci < colBounds.length - 1; ci++) {
        for (let ri = 0; ri < rowBounds.length - 1; ri++) {
            const x0 = colBounds[ci];
            const x1 = colBounds[ci + 1];
            const y0 = rowBounds[ri];
            const y1 = rowBounds[ri + 1];
            const pw = x1 - x0;
            const ph = y1 - y0;
            const h = floorHash(ci * 17.3 + ri * 31.7 + 5.1);

            if (h > 0.52) {
                ctx.fillStyle = `rgba(186, 198, 212, ${((h - 0.52) * 0.08).toFixed(3)})`;
            } else {
                ctx.fillStyle = `rgba(12, 16, 22, ${((0.52 - h) * 0.11).toFixed(3)})`;
            }
            ctx.fillRect(x0, y0, pw, ph);

            // 细微轧制钢板方向微纹（每块板交替横纵，极克制但真实）
            const horiz = (ci + ri) % 2 === 0;
            ctx.save();
            ctx.beginPath();
            ctx.rect(x0, y0, pw, ph);
            ctx.clip();
            ctx.lineWidth = 0.42;
            if (horiz) {
                for (let sy = y0 + 1.3; sy < y1; sy += 2.5) {
                    const nh = floorHash(sy * 3.1 + ci * 11.7);
                    ctx.strokeStyle = nh > 0.5
                        ? `rgba(185, 198, 212, ${(0.018 + (nh - 0.5) * 0.04).toFixed(3)})`
                        : `rgba(12, 16, 22, ${(0.024 + (0.5 - nh) * 0.05).toFixed(3)})`;
                    ctx.beginPath();
                    ctx.moveTo(x0, sy);
                    ctx.lineTo(x1, sy);
                    ctx.stroke();
                }
            } else {
                for (let sx = x0 + 1.3; sx < x1; sx += 2.5) {
                    const nh = floorHash(sx * 2.9 + ri * 13.3);
                    ctx.strokeStyle = nh > 0.5
                        ? `rgba(185, 198, 212, ${(0.018 + (nh - 0.5) * 0.04).toFixed(3)})`
                        : `rgba(12, 16, 22, ${(0.024 + (0.5 - nh) * 0.05).toFixed(3)})`;
                    ctx.beginPath();
                    ctx.moveTo(sx, y0);
                    ctx.lineTo(sx, y1);
                    ctx.stroke();
                }
            }
            ctx.restore();
        }
    }

    // =====================================================================
    // 3. 反光（旧化要素一：局部顶灯金属漫反射区，柔和渐隐、非均匀不镜面）
    // =====================================================================
    ctx.save();
    ctx.translate(-14, -10);
    ctx.rotate(-25 * DEG2RAD);
    const mainSpec = ctx.createRadialGradient(0, 0, 3, 0, 0, 54);
    mainSpec.addColorStop(0.0, 'rgba(188, 202, 216, 0.19)');
    mainSpec.addColorStop(0.38, 'rgba(164, 178, 194, 0.10)');
    mainSpec.addColorStop(0.75, 'rgba(136, 150, 166, 0.03)');
    mainSpec.addColorStop(1.0, 'rgba(136, 150, 166, 0)');
    ctx.fillStyle = mainSpec;
    ctx.scale(1.08, 0.84);
    ctx.beginPath();
    ctx.arc(0, 0, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 入口通道方向微弱次级漫反射
    const entrySpec = ctx.createRadialGradient(-74, 5, 2, -74, 5, 30);
    entrySpec.addColorStop(0.0, 'rgba(174, 188, 204, 0.12)');
    entrySpec.addColorStop(0.55, 'rgba(148, 162, 178, 0.04)');
    entrySpec.addColorStop(1.0, 'rgba(148, 162, 178, 0)');
    ctx.fillStyle = entrySpec;
    ctx.beginPath();
    ctx.arc(-74, 5, 30, 0, Math.PI * 2);
    ctx.fill();

    // =====================================================================
    // 4. 磨损底光（旧化要素二·前半：常走动区氧化层磨亮 + 座椅脚轮弧形磨亮，绝无脚印）
    // =====================================================================
    const bNorth = rotPt(-3, -16);
    const bEast = rotPt(14, 2);
    const bSouth = rotPt(-4, 19);
    const burnishBlobs = [
        { x: -76, y: 8, rx: 17, ry: 10, rot: 0.08, a: 0.10 },
        { x: -45, y: 7, rx: 21, ry: 12, rot: -0.06, a: 0.12 },
        { x: -16, y: 4, rx: 19, ry: 14, rot: 0.12, a: 0.11 },
        { x: bNorth.x, y: bNorth.y, rx: 11, ry: 14, rot: -0.22 + consoleRotRad, a: 0.09 },
        { x: bEast.x, y: bEast.y, rx: 15, ry: 11, rot: 0.05 + consoleRotRad, a: 0.10 },
        { x: bSouth.x, y: bSouth.y, rx: 12, ry: 13, rot: 0.28 + consoleRotRad, a: 0.09 },
    ];
    for (const b of burnishBlobs) {
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.rot);
        const bg = ctx.createRadialGradient(0, 0, 1.5, 0, 0, b.rx);
        bg.addColorStop(0.0, `rgba(188, 200, 214, ${b.a})`);
        bg.addColorStop(0.65, `rgba(166, 178, 192, ${(b.a * 0.42).toFixed(3)})`);
        bg.addColorStop(1.0, 'rgba(166, 178, 192, 0)');
        ctx.fillStyle = bg;
        ctx.scale(1, b.ry / b.rx);
        ctx.beginPath();
        ctx.arc(0, 0, b.rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    // 三张座椅下方脚轮反复旋转磨出的亮金属弧痕
    chairCenters.forEach((cc, idx) => {
        ctx.save();
        ctx.translate(cc.x, cc.y);
        for (let ai = 0; ai < 3; ai++) {
            const startA = floorHash(idx * 9.1 + ai * 3.7) * Math.PI * 2;
            const spanA = 0.85 + floorHash(idx * 5.3 + ai * 7.1) * 1.15;
            const rad = 8.4 + ai * 1.7;
            ctx.strokeStyle = 'rgba(184, 196, 210, 0.16)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(0, 0, rad, startA, startA + spanA);
            ctx.stroke();

            ctx.strokeStyle = 'rgba(16, 20, 26, 0.20)';
            ctx.lineWidth = 0.65;
            ctx.beginPath();
            ctx.arc(0, 0, rad + 0.95, startA + 0.1, startA + spanA - 0.1);
            ctx.stroke();
        }
        ctx.restore();
    });

    // =====================================================================
    // 5. 菱形/米粒状防滑凸纹阵列（严格照参考图：±45° 正交交替单颗细长尖端菱形凸纹）
    //    步距 pitch = 8.0px，单颗长 5.7px × 宽 1.72px，统一西北受光锐利高光脊 + 东南深阴影面
    // =====================================================================
    const pitch = 8.0;
    const lugHalfL = 2.85;
    const lugHalfW = 0.86;
    const seamClear = 2.8; // 紧贴拼缝处留光边，凸纹干净不被接缝截碎

    const minCol = Math.floor((dxEntry - 2) / pitch);
    const maxCol = Math.ceil((rIn + 2) / pitch);
    const minRow = Math.floor((-rIn - 2) / pitch);
    const maxRow = Math.ceil((rIn + 2) / pitch);

    for (let row = minRow; row <= maxRow; row++) {
        const ly = row * pitch + 4.0;
        let nearHSeam = false;
        for (let si = 0; si < seamYs.length; si++) {
            if (Math.abs(ly - seamYs[si]) < seamClear) { nearHSeam = true; break; }
        }
        if (nearHSeam) continue;

        for (let col = minCol; col <= maxCol; col++) {
            const lx = col * pitch + 4.0;
            const rSq = lx * lx + ly * ly;
            const inCircle = rSq <= (rIn - 2.4) * (rIn - 2.4);
            const inThroat = lx >= dxEntry + 1.5 && lx <= 0 && ly >= dyTop + 2.4 && ly <= dyBot - 2.4;
            if (!inCircle && !inThroat) continue;

            let nearVSeam = false;
            for (let si = 0; si < seamXs.length; si++) {
                if (Math.abs(lx - seamXs[si]) < seamClear) { nearVSeam = true; break; }
            }
            if (nearVSeam) continue;

            const isSlash = ((col + row) & 1) === 0; // true: +45° (\), false: -45° (/)
            const ang = isSlash ? (Math.PI * 0.25) : (-Math.PI * 0.25);

            const lightF = evalLightFactor(lx, ly);
            const wearF = evalWearFactor(lx, ly);
            const micro = (floorHash(col * 19.3 + row * 41.7) - 0.5) * 8;
            const shine = Math.min(1, lightF * 0.62 + wearF * 0.68);

            // 5A. 东南侧锐利阴影面（紧贴凸起右下角，铸出清晰金属冲压立体浮雕感）
            ctx.save();
            ctx.translate(lx + 0.62, ly + 0.68);
            ctx.rotate(ang);
            traceDiamondLug(ctx, lugHalfL + 0.08, lugHalfW + 0.08);
            ctx.fillStyle = `rgba(10, 14, 19, ${(0.70 + lightF * 0.14).toFixed(3)})`;
            ctx.fill();
            ctx.restore();

            // 5B. 凸纹金属主体（比深灰钢板底色亮一阶）
            const bodyR = Math.round(74 + shine * 24 + micro * 0.5);
            const bodyG = Math.round(82 + shine * 26 + micro * 0.5);
            const bodyB = Math.round(92 + shine * 28 + micro * 0.5);
            ctx.save();
            ctx.translate(lx, ly);
            ctx.rotate(ang);
            traceDiamondLug(ctx, lugHalfL, lugHalfW);
            ctx.fillStyle = `rgb(${bodyR}, ${bodyG}, ${bodyB})`;
            ctx.fill();

            // 5C. 凸纹东南背光棱暗收边
            ctx.strokeStyle = 'rgba(18, 22, 28, 0.72)';
            ctx.lineWidth = 0.44;
            ctx.stroke();

            // 5D. 凸纹西北迎光锐利金属反光脊（统一 NW 来光：
            //     -45° (/) 长侧正迎光，整条高光脊最清脆；+45° (\) 西北尖端与上侧斜受光）
            const hiAlpha = isSlash
                ? (0.40 + shine * 0.36)
                : (0.56 + shine * 0.36);
            ctx.strokeStyle = `rgba(222, 232, 242, ${Math.min(0.92, hiAlpha).toFixed(3)})`;
            ctx.lineWidth = isSlash ? 0.52 : 0.62;
            ctx.beginPath();
            if (isSlash) {
                ctx.moveTo(-lugHalfL * 0.90, -0.04);
                ctx.quadraticCurveTo(-lugHalfL * 0.10, -lugHalfW * 0.94, lugHalfL * 0.64, -lugHalfW * 0.22);
            } else {
                ctx.moveTo(-lugHalfL * 0.80, -lugHalfW * 0.16);
                ctx.quadraticCurveTo(0, -lugHalfW * 0.96, lugHalfL * 0.80, -lugHalfW * 0.16);
            }
            ctx.stroke();

            // 常走动磨亮区：凸纹顶脊额外磨出银钢亮泽
            if (wearF > 0.32) {
                ctx.fillStyle = `rgba(234, 242, 250, ${((wearF - 0.32) * 0.52).toFixed(3)})`;
                ctx.beginPath();
                ctx.ellipse(-0.16, -0.14, lugHalfL * 0.40, lugHalfW * 0.26, 0, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        }
    }

    // =====================================================================
    // 6. 钢板分块接缝线、受光倒角（含磨白棱）与沉头铆钉/螺栓点
    // =====================================================================
    for (let i = 0; i < seamXs.length; i++) {
        const sx = seamXs[i];
        ctx.strokeStyle = 'rgba(11, 15, 20, 0.88)';
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(sx, -rIn - 2);
        ctx.lineTo(sx, rIn + 2);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(176, 188, 202, 0.26)';
        ctx.lineWidth = 0.58;
        ctx.beginPath();
        ctx.moveTo(sx + 0.85, -rIn - 2);
        ctx.lineTo(sx + 0.85, rIn + 2);
        ctx.stroke();
    }

    for (let i = 0; i < seamYs.length; i++) {
        const sy = seamYs[i];
        ctx.strokeStyle = 'rgba(11, 15, 20, 0.88)';
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(dxEntry - 2, sy);
        ctx.lineTo(rIn + 2, sy);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(176, 188, 202, 0.26)';
        ctx.lineWidth = 0.58;
        ctx.beginPath();
        ctx.moveTo(dxEntry - 2, sy + 0.85);
        ctx.lineTo(rIn + 2, sy + 0.85);
        ctx.stroke();
    }

    // 动线跨接缝处的局部钢板边角磨白（磨损要素）
    const wornEdgeStrips = [
        { x0: -63.1, y0: -6, x1: -63.1, y1: 24 },
        { x0: -21.1, y0: -22, x1: -21.1, y1: 24 },
        { x0: 22.9, y0: -14, x1: 22.9, y1: 16 },
        { x0: -56, y0: 0.85, x1: 18, y1: 0.85 },
    ];
    ctx.strokeStyle = 'rgba(210, 222, 234, 0.36)';
    ctx.lineWidth = 0.72;
    for (const st of wornEdgeStrips) {
        ctx.beginPath();
        ctx.moveTo(st.x0, st.y0);
        ctx.lineTo(st.x1, st.y1);
        ctx.stroke();
    }

    // 内圈靠玻璃底座环形收边缝（R = 86.2）
    ctx.strokeStyle = 'rgba(12, 16, 22, 0.74)';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.arc(0, 0, rIn - 1.8, 0, Math.PI * 2);
    ctx.stroke();

    // 接缝沉头螺栓/铆钉
    const boltList = [];
    const addBolt = (bx, by) => {
        const inC = bx * bx + by * by <= (rIn - 3.6) * (rIn - 3.6);
        const inT = bx >= dxEntry + 3.0 && bx <= 0 && by >= dyTop + 3.2 && by <= dyBot - 3.2;
        if (!inC && !inT) return;
        boltList.push({ x: bx, y: by });

        ctx.fillStyle = 'rgba(12, 16, 22, 0.86)';
        ctx.beginPath();
        ctx.arc(bx, by, 1.05, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#58626e';
        ctx.beginPath();
        ctx.arc(bx - 0.1, by - 0.1, 0.68, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(210, 220, 232, 0.58)';
        ctx.beginPath();
        ctx.arc(bx - 0.28, by - 0.28, 0.26, 0, Math.PI * 2);
        ctx.fill();
    };

    const boltInset = 3.1;
    for (let xi = 0; xi < seamXs.length; xi++) {
        const sx = seamXs[xi];
        for (let yi = 0; yi < seamYs.length; yi++) {
            const sy = seamYs[yi];
            addBolt(sx - boltInset, sy - boltInset);
            addBolt(sx + boltInset, sy - boltInset);
            addBolt(sx - boltInset, sy + boltInset);
            addBolt(sx + boltInset, sy + boltInset);
        }
        [-63, -21, 21, 63].forEach((my) => {
            addBolt(sx - boltInset, my);
            addBolt(sx + boltInset, my);
        });
    }
    for (let yi = 0; yi < seamYs.length; yi++) {
        const sy = seamYs[yi];
        [-84, -43, 0, 43].forEach((mx) => {
            addBolt(mx, sy - boltInset);
            addBolt(mx, sy + boltInset);
        });
    }

    // =====================================================================
    // 7. 锈迹（旧化要素三：沿接缝断续渗蚀、不规则多瓣角部锈斑、微锈麻点与个别螺栓锈痕）
    // =====================================================================
    // 7A. 沿部分接缝细微断续渗蚀（克制细带 + 偏心不规则微锈点，杜绝粗直十字色带）
    const seamRustClusters = [
        { x0: -22, y0: -50, x1: -22, y1: -35, seed: 31.1, a: 0.30 },
        { x0: 22, y0: -49, x1: 22, y1: -31, seed: 32.4, a: 0.34 },
        { x0: 16, y0: -42, x1: 37, y1: -42, seed: 33.7, a: 0.30 },
        { x0: -76, y0: 42, x1: -50, y1: 42, seed: 34.2, a: 0.32 },
        { x0: -64, y0: 31, x1: -64, y1: 49, seed: 35.8, a: 0.28 },
        { x0: 15, y0: 42, x1: 35, y1: 42, seed: 36.5, a: 0.26 },
        { x0: -64, y0: -30, x1: -64, y1: -16, seed: 37.3, a: 0.26 },
    ];
    for (const sc of seamRustClusters) {
        // 紧贴接缝槽极细暗锈渗线（1.3px）
        ctx.strokeStyle = `rgba(98, 42, 18, ${(sc.a * 0.85).toFixed(3)})`;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(sc.x0, sc.y0);
        ctx.lineTo(sc.x1, sc.y1);
        ctx.stroke();

        // 沿接缝两侧偏心散布不规则小块铁锈斑与细锈点
        const steps = 6;
        for (let k = 0; k < steps; k++) {
            const t = (k + 0.35 + floorHash(sc.seed + k * 4.1) * 0.3) / steps;
            const px = sc.x0 + (sc.x1 - sc.x0) * t + (floorHash(sc.seed + k * 9.3) - 0.5) * 4.2;
            const py = sc.y0 + (sc.y1 - sc.y0) * t + (floorHash(sc.seed + k * 15.7) - 0.5) * 4.2;
            const r = 1.6 + floorHash(sc.seed + k * 6.7) * 2.8;
            const rg = ctx.createRadialGradient(px, py, 0.25, px, py, r);
            rg.addColorStop(0.0, `rgba(116, 49, 22, ${(sc.a * 0.78).toFixed(3)})`);
            rg.addColorStop(0.55, `rgba(138, 62, 28, ${(sc.a * 0.38).toFixed(3)})`);
            rg.addColorStop(1.0, 'rgba(138, 62, 28, 0)');
            ctx.fillStyle = rg;
            ctx.beginPath();
            ctx.arc(px, py, r, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    // 7B. 不规则多瓣角部与接缝锈斑（有机不均匀分布，绝非正圆红点或直十字）
    const rustBlotches = [
        { x: 24, y: -43, rx: 10.5, ry: 5.8, rot: -0.32, seed: 1.1, a: 0.28 },  // 东北靠船坞侧锈斑
        { x: -24, y: -43, rx: 8.5, ry: 4.8, rot: 0.38, seed: 2.3, a: 0.24 },   // 北侧拼缝角锈斑
        { x: -66, y: 42, rx: 10.0, ry: 6.0, rot: 0.24, seed: 3.7, a: 0.28 },   // 西南入口角潮锈
        { x: -86, y: 44, rx: 9.5, ry: 5.2, rot: -0.18, seed: 4.5, a: 0.26 },   // 门喉南壁根锈迹
        { x: 24, y: 43, rx: 9.0, ry: 5.2, rot: 0.44, seed: 5.9, a: 0.24 },     // 东南拼缝锈斑
        { x: -65, y: -24, rx: 6.8, ry: 7.5, rot: -0.16, seed: 6.2, a: 0.22 },  // 入口北壁边锈
        { x: 46, y: -22, rx: 6.5, ry: 4.5, rot: 0.52, seed: 7.4, a: 0.20 },    // 东台偏北轻锈
    ];
    for (const rb of rustBlotches) {
        drawOrganicStain(ctx, rb.x, rb.y, rb.rx, rb.ry, rb.rot, rb.seed, [
            [0.0, `rgba(112, 46, 20, ${rb.a})`],
            [0.48, `rgba(136, 60, 26, ${(rb.a * 0.62).toFixed(3)})`],
            [0.82, `rgba(98, 48, 24, ${(rb.a * 0.22).toFixed(3)})`],
            [1.0, 'rgba(98, 48, 24, 0)'],
        ], 4);
    }

    // 7C. 仅少数随机螺栓（约 22%）带偏心小块铁锈渗迹，打破规整阵列感
    for (let bi = 0; bi < boltList.length; bi++) {
        const b = boltList[bi];
        const rh = floorHash(bi * 37.3 + b.x * 0.41 + b.y * 0.59);
        if (rh > 0.78) {
            const ox = (floorHash(bi * 11.7) - 0.5) * 2.2;
            const oy = (floorHash(bi * 19.1) - 0.5) * 2.2;
            const rr = 2.0 + (rh - 0.78) * 10.0;
            const ra = 0.22 + (rh - 0.78) * 0.65;
            const bg = ctx.createRadialGradient(b.x + ox, b.y + oy, 0.3, b.x + ox, b.y + oy, rr);
            bg.addColorStop(0.0, `rgba(118, 48, 20, ${ra.toFixed(3)})`);
            bg.addColorStop(0.6, `rgba(96, 42, 20, ${(ra * 0.40).toFixed(3)})`);
            bg.addColorStop(1.0, 'rgba(96, 42, 20, 0)');
            ctx.fillStyle = bg;
            ctx.beginPath();
            ctx.arc(b.x + ox, b.y + oy, rr, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    // =====================================================================
    // 8. 污渍（旧化要素四：工作台/座椅下与边角有机油污暗痕与积灰，柔边无硬切、绝无脚印）
    // =====================================================================
    const rotGrime = (x, y, rx, ry, rot, seed, oil) => {
        const p = rotPt(x, y);
        return { x: p.x, y: p.y, rx, ry, rot: rot + consoleRotRad, seed, oil };
    };
    const grimeSpots = [
        // 三张座椅下方与前侧机油污 + 灰尘沉积（随座椅同步旋转）
        rotGrime(2, -35, 16, 13, 0.2, 11.2, 0.32),
        rotGrime(35, 2, 14, 17, -0.15, 12.7, 0.30),
        rotGrime(-2, 35, 17, 13, 0.35, 13.4, 0.34),
        // 三台工作台前沿落脚区与暗角积灰油渍（随三台同步旋转，绝不遗留在西南/西北空档）
        rotGrime(-28, -44, 15, 9.5, -0.45, 14.1, 0.28),
        rotGrime(28, -44, 14, 9.5, 0.45, 15.8, 0.30),
        rotGrime(46, -24, 11, 14, -0.25, 16.3, 0.26),
        rotGrime(46, 26, 12, 15, 0.28, 17.6, 0.28),
        rotGrime(26, 46, 15, 10, -0.4, 18.2, 0.30),
        rotGrime(-26, 46, 14, 10, 0.42, 19.5, 0.28),
        // 入口喉道上下墙根柔化积灰污渍（用有机椭圆渐变替代硬矩形，绝无硬直边）
        { x: -82, y: -28, rx: 22, ry: 9.5, rot: 0.04, seed: 20.1, oil: 0.30 },
        { x: -80, y: 46, rx: 25, ry: 10.5, rot: -0.05, seed: 21.4, oil: 0.32 },
        // 走动区局部油污暗痕（自然扩散，绝无鞋印/脚印）
        { x: -46, y: 22, rx: 13, ry: 8.5, rot: 0.28, seed: 22.8, oil: 0.22 },
        { x: -34, y: -19, rx: 11, ry: 7.5, rot: -0.24, seed: 23.3, oil: 0.20 },
        { x: 10, y: -18, rx: 10, ry: 7.5, rot: 0.4, seed: 24.6, oil: 0.18 },
        { x: 12, y: 18, rx: 11, ry: 8.5, rot: -0.32, seed: 25.9, oil: 0.20 },
    ];
    for (const g of grimeSpots) {
        drawOrganicStain(ctx, g.x, g.y, g.rx, g.ry, g.rot, g.seed, [
            [0.0, `rgba(14, 17, 20, ${g.oil})`],
            [0.52, `rgba(26, 26, 24, ${(g.oil * 0.52).toFixed(3)})`],
            [1.0, 'rgba(26, 26, 24, 0)'],
        ], 3);
    }

    // =====================================================================
    // 9. 磨损细节（旧化要素二·后半：细微金属拖曳划痕与锐利亮刻线）
    // =====================================================================
    const rotScratch = (x, y, len, ang, a) => {
        const p = rotPt(x, y);
        return { x: p.x, y: p.y, len, ang: ang + consoleRotRad, a };
    };
    const scratches = [
        { x: -84, y: 2, len: 9.5, ang: 0.14, a: 0.36 },
        { x: -76, y: 15, len: 7.2, ang: -0.22, a: 0.32 },
        { x: -58, y: -4, len: 10.5, ang: 0.08, a: 0.38 },
        { x: -49, y: 11, len: 8.2, ang: 0.35, a: 0.34 },
        { x: -34, y: 5, len: 9.0, ang: -0.18, a: 0.38 },
        { x: -24, y: -11, len: 6.8, ang: -0.62, a: 0.32 },
        { x: -12, y: 14, len: 8.5, ang: 0.48, a: 0.36 },
        { x: -5, y: -2, len: 7.5, ang: -0.32, a: 0.34 },
        { x: 8, y: 6, len: 8.2, ang: 0.22, a: 0.36 },
        { x: 16, y: -9, len: 6.5, ang: -0.52, a: 0.30 },
        rotScratch(-11, -26, 6.2, 0.72, 0.34),
        rotScratch(11, -28, 5.8, -0.84, 0.32),
        rotScratch(24, -11, 6.0, 0.42, 0.32),
        rotScratch(25, 12, 6.6, -0.38, 0.34),
        rotScratch(-10, 27, 6.8, -0.68, 0.34),
        rotScratch(12, 28, 5.5, 0.78, 0.30),
        { x: -61, y: -20, len: 5.2, ang: 1.15, a: 0.28 },
        rotScratch(-20, 31, 6.4, -0.95, 0.30),
        rotScratch(24, -33, 5.6, 0.65, 0.28),
        { x: -72, y: 26, len: 6.0, ang: -0.12, a: 0.30 },
    ];
    for (const sc of scratches) {
        const dx = Math.cos(sc.ang) * sc.len * 0.5;
        const dy = Math.sin(sc.ang) * sc.len * 0.5;
        ctx.strokeStyle = `rgba(12, 16, 22, ${(sc.a * 0.88).toFixed(3)})`;
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        ctx.moveTo(sc.x - dx, sc.y - dy);
        ctx.lineTo(sc.x + dx, sc.y + dy);
        ctx.stroke();

        ctx.strokeStyle = `rgba(216, 228, 240, ${sc.a.toFixed(3)})`;
        ctx.lineWidth = 0.46;
        ctx.beginPath();
        ctx.moveTo(sc.x - dx - 0.32, sc.y - dy - 0.32);
        ctx.lineTo(sc.x + dx - 0.32, sc.y + dy - 0.32);
        ctx.stroke();
    }

    // =====================================================================
    // 10. 协调与接地接触阴影（三台控制台底座、三张座椅、四周墙缘压实落地不漂浮，与旋转角 consoleRotDeg 严密对齐）
    // =====================================================================
    const aoArcStart = (-125.5 + consoleRotDeg) * DEG2RAD;
    const aoArcEnd = (125.5 + consoleRotDeg) * DEG2RAD;
    const consoleAo = ctx.createRadialGradient(0, 0, 44.5, 0, 0, 54.0);
    consoleAo.addColorStop(0.0, 'rgba(6, 9, 14, 0)');
    consoleAo.addColorStop(0.50, 'rgba(6, 9, 14, 0.24)');
    consoleAo.addColorStop(0.82, 'rgba(6, 9, 14, 0.48)');
    consoleAo.addColorStop(1.0, 'rgba(6, 9, 14, 0.54)');
    ctx.beginPath();
    ctx.arc(0, 0, rIn, aoArcStart, aoArcEnd, false);
    ctx.arc(0, 0, 44.5, aoArcEnd, aoArcStart, true);
    ctx.closePath();
    ctx.fillStyle = consoleAo;
    ctx.fill();

    [-125.0 + consoleRotDeg, 125.0 + consoleRotDeg].forEach((deg) => {
        const rad = deg * DEG2RAD;
        const p0 = { x: Math.cos(rad) * 51.0, y: Math.sin(rad) * 51.0 };
        const p1 = { x: Math.cos(rad) * 87.5, y: Math.sin(rad) * 87.5 };
        ctx.strokeStyle = 'rgba(6, 9, 14, 0.44)';
        ctx.lineWidth = 3.8;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
    });

    chairCenters.forEach((cc) => {
        const cg = ctx.createRadialGradient(cc.x + 1.0, cc.y + 1.2, 3.0, cc.x + 1.0, cc.y + 1.2, 15.2);
        cg.addColorStop(0.0, 'rgba(6, 9, 14, 0.50)');
        cg.addColorStop(0.58, 'rgba(6, 9, 14, 0.30)');
        cg.addColorStop(1.0, 'rgba(6, 9, 14, 0)');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.ellipse(cc.x + 1.0, cc.y + 1.2, 15.2, 14.0, 0, 0, Math.PI * 2);
        ctx.fill();
    });

    // 圆周内墙根与入口喉道上下边柔化接触暗影（沿弧与喉道边自然过渡，绝无硬直截断）
    const wallRim = ctx.createRadialGradient(0, 0, rIn - 5.5, 0, 0, rIn);
    wallRim.addColorStop(0.0, 'rgba(8, 12, 18, 0)');
    wallRim.addColorStop(1.0, 'rgba(8, 12, 18, 0.48)');
    ctx.fillStyle = wallRim;
    ctx.beginPath();
    ctx.arc(0, 0, rIn, 0, Math.PI * 2);
    ctx.fill();

    const inTopX = -Math.sqrt(rIn * rIn - dyTop * dyTop);
    const inBotX = -Math.sqrt(rIn * rIn - dyBot * dyBot);
    const tShadow = ctx.createLinearGradient(0, dyTop, 0, dyTop + 4.5);
    tShadow.addColorStop(0.0, 'rgba(8, 12, 18, 0.48)');
    tShadow.addColorStop(1.0, 'rgba(8, 12, 18, 0)');
    ctx.fillStyle = tShadow;
    ctx.fillRect(dxEntry, dyTop, (inTopX - dxEntry) + 1.5, 4.5);

    const bShadow = ctx.createLinearGradient(0, dyBot, 0, dyBot - 4.5);
    bShadow.addColorStop(0.0, 'rgba(8, 12, 18, 0.48)');
    bShadow.addColorStop(1.0, 'rgba(8, 12, 18, 0)');
    ctx.fillStyle = bShadow;
    ctx.fillRect(dxEntry, dyBot - 4.5, (inBotX - dxEntry) + 1.5, 4.5);

    ctx.restore();
}

// -------------------------------------------------------------------------
// 导出绘制入口（2× 超采样烘焙一次并下采样绘制到目标画布 ctx）
// -------------------------------------------------------------------------
export function drawEastControlRoomFloor(ctx, opts = {}) {
    const spec = {
        crCx: opts.crCx ?? EAST_CONTROL_ROOM_FLOOR_SPEC.crCx,
        crCy: opts.crCy ?? EAST_CONTROL_ROOM_FLOOR_SPEC.crCy,
        rIn: opts.rIn ?? EAST_CONTROL_ROOM_FLOOR_SPEC.rIn,
        corYTop: opts.corYTop ?? EAST_CONTROL_ROOM_FLOOR_SPEC.corYTop,
        corYBot: opts.corYBot ?? EAST_CONTROL_ROOM_FLOOR_SPEC.corYBot,
        entryDoorX: opts.entryDoorX ?? EAST_CONTROL_ROOM_FLOOR_SPEC.entryDoorX,
        consoleRotDeg: opts.consoleRotDeg ?? EAST_CONTROL_ROOM_FLOOR_SPEC.consoleRotDeg,
    };

    const pad = 2;
    const minX = Math.floor(spec.entryDoorX - spec.crCx) - pad; // -105
    const maxX = Math.ceil(spec.rIn) + pad;                      // +90
    const minY = Math.floor(-spec.rIn) - pad;                    // -90
    const maxY = Math.ceil(spec.rIn) + pad;                      // +90
    const boxW = maxX - minX;                                    // 195
    const boxH = maxY - minY;                                    // 180

    const cacheKey = `__l8EastControlRoomFloor_v4_${spec.crCx.toFixed(1)}_${spec.crCy.toFixed(1)}_${spec.consoleRotDeg.toFixed(2)}`;
    if (!window[cacheKey]) {
        const SS = 2;
        const hi = document.createElement('canvas');
        hi.width = boxW * SS;
        hi.height = boxH * SS;
        const hctx = hi.getContext('2d');
        hctx.save();
        hctx.scale(SS, SS);
        hctx.translate(-minX, -minY);
        renderControlRoomFloorHiRes(hctx, spec);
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

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(window[cacheKey], spec.crCx + minX, spec.crCy + minY);
    ctx.restore();
}
