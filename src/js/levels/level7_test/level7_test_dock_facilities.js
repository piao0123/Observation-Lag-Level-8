// =========================================================================
// Level 8 东侧房间 · 船坞固定设施（第二次：地面分区、龙门架轨道、岸电/管线接口、边缘灯与排水联动）
// 架构：与俄亥俄级 SSGN 干船坞共用同一局部坐标系 (2140.1, 496.3, +0.66524 rad)、
//       2x 超采样一次下采样至 1:1 逻辑缓存 + 轻量动态层、视口剔除、全链路 shadowBlur = 0，纯视觉无碰撞。
// 严格边界：保留装甲门预留蓝带 (3c)、装填吊臂占位 (1D)；不提前画龙门架、鱼雷小车、装甲门或改动主控室/列车。
// =========================================================================

import { getDrydockWaterState, getSubGlowSprite } from './level7_test_submarine.js';

const MODULE_START_MS = Date.now();

// 局部坐标分区多边形（严格按绿线裁切：删除绿线以下冗余步行通道，仅保留设备作业带、装甲门排与两门之间的小车停放区）
const EQUIP_POLY_SD = [
    [95, 128],
    [700, 128],
    [672, 194],
    [526, 194],
    [526, 264],
    [274, 264],
    [274, 194],
    [131, 194],
];

const TORPEDO_BAY_RECT = { s: 276, d: 173.5, w: 248, h: 89 };
const RAIL_BAND_RECT = { s: 110, d: 128, w: 584, h: 24 };
const RAIL_D_NORTH = 134;
const RAIL_D_SOUTH = 146;

// 3 组岸电/管线接口站（d=152..170，48×18，避开吊臂基座 s=327..357, d=133..163 与 50px 通道 d=196..246）
const SHORE_STATIONS = [
    {
        id: 'SP-01',
        subLabel: 'AIR-01',
        s: 158,
        w: 48,
        trenchS: 182,
        hullS: 184,
        hullD: 87.5,
        cabinetW: 21,
        gauges: [{ offS: 32.5, offD: 6.2, r: 2.5 }],
        leds: [
            { s: 164.5, d: 157.2, role: 'power_1' },
            { s: 199.5, d: 157.2, role: 'air_1' },
        ],
    },
    {
        id: 'SP-02',
        subLabel: 'HYD-02',
        s: 432,
        w: 48,
        trenchS: 465,
        hullS: 466,
        hullD: 86.5,
        cabinetW: 21,
        gauges: [
            { offS: 30.0, offD: 6.0, r: 2.4 },
            { offS: 38.5, offD: 6.0, r: 2.4 },
        ],
        leds: [
            { s: 438.5, d: 157.2, role: 'power_2' },
            { s: 474.5, d: 157.2, role: 'hyd_2' },
        ],
    },
    {
        id: 'SP-03',
        subLabel: 'CW-03',
        s: 604,
        w: 48,
        trenchS: 636,
        hullS: 636,
        hullD: 86.5,
        cabinetW: 21,
        gauges: [{ offS: 33.0, offD: 6.2, r: 2.5 }],
        leds: [
            { s: 610.5, d: 157.2, role: 'power_3' },
            { s: 645.5, d: 157.2, role: 'flow_3' },
        ],
    },
];

// 与船坞西南集水坑 (SUMP_PITS_S = 156, 374, 592) 严格对齐的跨轨汇流排水通道
const CROSS_DRAIN_S = [156, 374, 592];

// 设备区南缘 4 盏与船坞工作灯同风格的小型边缘工作灯（位于 d=170.2，避开吊臂基座与 50px 通道）
const EQUIP_EDGE_LIGHTS = [
    { s: 140, d: 170.2 },
    { s: 295, d: 170.2 },
    { s: 505, d: 170.2 },
    { s: 665, d: 170.2 },
];

function facHash(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
}

function clamp01(v) {
    return v < 0 ? 0 : (v > 1 ? 1 : v);
}

function tracePoly(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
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

function drawGlowDot(ctx, sprite, x, y, radius, alpha) {
    if (alpha <= 0.01 || radius <= 0.1) return;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2);
    ctx.restore();
}

function drawWeatheredLine(ctx, x1, y1, x2, y2, color, width, seed, segMin, segMax, gapMax) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const totalLen = Math.hypot(dx, dy);
    if (totalLen < 1) return;
    const ux = dx / totalLen;
    const uy = dy / totalLen;

    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    let cur = 0;
    let idx = 0;
    while (cur < totalLen) {
        const seg = segMin + facHash(idx * 7.3 + seed) * (segMax - segMin);
        const gap = 1.8 + facHash(idx * 13.1 + seed) * gapMax;
        const end = Math.min(totalLen, cur + seg);
        ctx.beginPath();
        ctx.moveTo(x1 + ux * cur, y1 + uy * cur);
        ctx.lineTo(x1 + ux * end, y1 + uy * end);
        ctx.stroke();
        cur = end + gap;
        idx++;
    }
}

// =========================================================================
// 1. 静态烘焙底层：设备区三大地面分区、伸缩缝、排水沟格栅、龙门架轨道+止挡器、岸电/管线接口站、边缘灯壳
// =========================================================================
function drawFixedFacilitiesGroundStatic(ctx) {
    ctx.save();

    // --- 1A. 设备区总地坪基底（与干船坞同色系风化土黄褐混凝土，压暗融入夜间蓝图底色） ---
    ctx.save();
    tracePoly(ctx, EQUIP_POLY_SD);
    ctx.clip();

    // 整体外围轻微暗边收口
    const baseGrad = ctx.createLinearGradient(0, 128, 0, 264);
    baseGrad.addColorStop(0.00, '#4c4031'); // 紧邻船坞西南侧作业面土黄褐
    baseGrad.addColorStop(0.48, '#473c2e'); // 装甲门整排同质作业面混凝土
    baseGrad.addColorStop(1.00, '#41372a'); // 鱼雷小车区外沿深土褐
    ctx.fillStyle = baseGrad;
    ctx.fillRect(90, 126, 620, 142);

    // 1) 设备作业面与装甲门整排地面（d=128..194，整排统一延续上方设备区风化混凝土与 58px 分格伸缩缝，无缝衔接）
    ctx.fillStyle = '#473c2e';
    ctx.fillRect(95, 128, 605, 66);

    // 作业面与装甲门排现浇混凝土连续分格伸缩缝（58px 模数贯通 d=128..194 + 轻微板间明暗差）
    for (let sx = 104, idx = 0; sx < 698; sx += 58, idx++) {
        const tone = ((idx * 13) % 5 - 2) * 0.015;
        if (tone !== 0) {
            ctx.fillStyle = tone > 0
                ? `rgba(198, 168, 120, ${tone})`
                : `rgba(22, 16, 10, ${-tone * 1.15})`;
            ctx.fillRect(sx, 128, 58, 66);
        }
        ctx.strokeStyle = 'rgba(20, 14, 9, 0.44)';
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(sx, 128);
        ctx.lineTo(sx, 194);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(182, 152, 110, 0.08)';
        ctx.beginPath();
        ctx.moveTo(sx + 1, 128);
        ctx.lineTo(sx + 1, 194);
        ctx.stroke();
    }
    // 作业面横向伸缩缝（d=152 轨道南缘、d=171 设备/装甲门排接缝）
    ctx.strokeStyle = 'rgba(20, 14, 9, 0.40)';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(106, 152); ctx.lineTo(690, 152);
    ctx.moveTo(118, 171); ctx.lineTo(682, 171);
    ctx.stroke();

    // 作业面与装甲门整排做旧铁锈红斑与机油污渍（自然跨越 d=132..190，与上方设备区浑然一体）
    for (let i = 0; i < 32; i++) {
        const rs = 114 + facHash(i * 4.3 + 2.1) * 564;
        const rd = 132 + facHash(i * 7.7 + 5.3) * 56;
        const rx = 10 + facHash(i * 9.1 + 1.4) * 20;
        const ry = 3.5 + facHash(i * 11.9 + 3.8) * 6.5;
        const rot = (facHash(i * 15.3) - 0.5) * 0.45;
        const isRust = facHash(i * 19.7 + 2.0) > 0.38;
        const alpha = 0.12 + facHash(i * 23.1 + 4.4) * 0.15;
        ctx.save();
        ctx.translate(rs, rd);
        ctx.rotate(rot);
        ctx.fillStyle = isRust
            ? `rgba(114, 48, 28, ${alpha})`
            : `rgba(30, 22, 14, ${alpha})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    // 2) 鱼雷装载小车区（s=276..524, d=173.5..262.5，尺寸 248×89，填满两扇装甲门之间空间；绿线以外步行通道已全删）
    ctx.save();
    ctx.beginPath();
    ctx.rect(TORPEDO_BAY_RECT.s, TORPEDO_BAY_RECT.d, TORPEDO_BAY_RECT.w, TORPEDO_BAY_RECT.h);
    ctx.clip();

    const bS = TORPEDO_BAY_RECT.s;
    const bD = TORPEDO_BAY_RECT.d;
    const bW = TORPEDO_BAY_RECT.w;
    const bH = TORPEDO_BAY_RECT.h;

    // 重载停放区偏深厚重混凝土地坪（明确区别于外侧浅色步行通道）
    const bayGrad = ctx.createLinearGradient(0, bD, 0, bD + bH);
    bayGrad.addColorStop(0.0, '#3e3529');
    bayGrad.addColorStop(0.5, '#42382b');
    bayGrad.addColorStop(1.0, '#382f24');
    ctx.fillStyle = bayGrad;
    ctx.fillRect(bS, bD, bW, bH);

    // 停放区重载混凝土分块缝（3×2 现浇重型板）
    ctx.strokeStyle = 'rgba(18, 13, 8, 0.52)';
    ctx.lineWidth = 1.05;
    [bS + bW / 3, bS + (bW * 2) / 3].forEach((bx) => {
        ctx.beginPath();
        ctx.moveTo(bx, bD);
        ctx.lineTo(bx, bD + bH);
        ctx.stroke();
    });
    ctx.beginPath();
    ctx.moveTo(bS, bD + bH * 0.5);
    ctx.lineTo(bS + bW, bD + bH * 0.5);
    ctx.stroke();

    // 重型装载小车长期碾压留下的纵向深色轮迹与液压油渍/锈渍（纯地面痕迹，绝不画车体）
    [bD + 22, bD + 56].forEach((ty) => {
        ctx.fillStyle = 'rgba(24, 19, 13, 0.24)';
        ctx.fillRect(bS + 16, ty - 2.8, bW - 32, 5.6);
        ctx.fillStyle = 'rgba(16, 12, 8, 0.16)';
        ctx.fillRect(bS + 22, ty - 1.4, bW - 44, 2.8);
    });
    for (let i = 0; i < 12; i++) {
        const ox = bS + 16 + facHash(i * 5.9 + 73) * (bW - 32);
        const oy = bD + 9 + facHash(i * 11.3 + 29) * (bH - 19);
        const orx = 6 + facHash(i * 4.1) * 11;
        const ory = 2.8 + facHash(i * 6.3) * 4.5;
        ctx.fillStyle = (i % 3 === 0)
            ? 'rgba(104, 46, 26, 0.20)'
            : 'rgba(24, 18, 12, 0.22)';
        ctx.beginPath();
        ctx.ellipse(ox, oy, orx, ory, 0.12, 0, Math.PI * 2);
        ctx.fill();
    }

    // 做旧黄色停车框角标 + 内部停靠对中导向线 + 轮挡线（非整圈亮黄警示带，仅真实功能停放标线）
    const yellowLine = 'rgba(196, 148, 34, 0.66)';
    const cornerL = 24;
    const xL = bS + 4.5;
    const xR = bS + bW - 4.5;
    const yT = bD + 4.5;
    const yB = bD + bH - 8.5;
    ctx.strokeStyle = yellowLine;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    // NW
    ctx.moveTo(xL, yT + cornerL * 0.65); ctx.lineTo(xL, yT); ctx.lineTo(xL + cornerL, yT);
    // NE
    ctx.moveTo(xR - cornerL, yT); ctx.lineTo(xR, yT); ctx.lineTo(xR, yT + cornerL * 0.65);
    // SW
    ctx.moveTo(xL, yB - cornerL * 0.65); ctx.lineTo(xL, yB); ctx.lineTo(xL + cornerL, yB);
    // SE
    ctx.moveTo(xR - cornerL, yB); ctx.lineTo(xR, yB); ctx.lineTo(xR, yB - cornerL * 0.65);
    ctx.stroke();

    // 停放位分段边线（磨损断续黄线）与车轮对中基准线
    drawWeatheredLine(ctx, xL + 32, yT, xR - 32, yT, 'rgba(196, 148, 34, 0.42)', 1.3, 211, 18, 32, 6);
    drawWeatheredLine(ctx, xL + 32, yB, xR - 32, yB, 'rgba(196, 148, 34, 0.42)', 1.3, 223, 18, 32, 6);

    // 中心纵向对中基准虚线与双侧轮挡横标
    ctx.save();
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = 'rgba(198, 152, 38, 0.45)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(bS + 28, bD + 39);
    ctx.lineTo(bS + bW - 28, bD + 39);
    ctx.stroke();
    ctx.restore();
    // 轮位横刻度（供后续小车精准停靠对齐）
    ctx.strokeStyle = 'rgba(218, 212, 198, 0.42)';
    ctx.lineWidth = 1.4;
    [bS + 46, bS + bW - 46].forEach((ws) => {
        ctx.beginPath();
        ctx.moveTo(ws, bD + 16); ctx.lineTo(ws, bD + 28);
        ctx.moveTo(ws, bD + 50); ctx.lineTo(ws, bD + 62);
        ctx.stroke();
    });

    // 小车区地面功能编号（ORD-BAY 01 / MAX 12T，随新停放区整组迁移）
    ctx.font = 'bold 6.8px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(206, 158, 44, 0.56)';
    ctx.fillText('ORD-BAY 01', bS + 10, bD + 11.5);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(212, 206, 192, 0.36)';
    ctx.fillText('MAX 12T', bS + bW - 10, bD + 11.5);

    ctx.restore(); // end torpedo bay clip

    // --- 1B. 设备区地坪排水沟系统（与船坞集水坑 s=156, 374, 592 衔接的静态铸铁格栅槽与集水口） ---
    // 1) 设备区作业南缘纵向集水沟（d=169.0，避开接口站底座仅在空档/前缘切槽并连通三条北向跨轨暗沟）
    const drawGrateSegment = (x1, y1, x2, y2, width) => {
        const isHoriz = Math.abs(x2 - x1) >= Math.abs(y2 - y1);
        const minX = Math.min(x1, x2);
        const minY = Math.min(y1, y2);
        const len = isHoriz ? Math.abs(x2 - x1) : Math.abs(y2 - y1);
        if (len < 2) return;

        ctx.save();
        if (isHoriz) {
            ctx.fillStyle = '#1e1711';
            ctx.fillRect(minX, minY - width * 0.5, len, width);
            ctx.strokeStyle = '#624d39';
            ctx.lineWidth = 0.75;
            ctx.strokeRect(minX, minY - width * 0.5, len, width);
            ctx.strokeStyle = 'rgba(132, 98, 70, 0.36)';
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            for (let gx = minX + 4; gx < minX + len - 2; gx += 5.5) {
                ctx.moveTo(gx, minY - width * 0.42);
                ctx.lineTo(gx, minY + width * 0.42);
            }
            ctx.stroke();
        } else {
            ctx.fillStyle = '#1e1711';
            ctx.fillRect(minX - width * 0.5, minY, width, len);
            ctx.strokeStyle = '#624d39';
            ctx.lineWidth = 0.75;
            ctx.strokeRect(minX - width * 0.5, minY, width, len);
            ctx.strokeStyle = 'rgba(132, 98, 70, 0.36)';
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            for (let gy = minY + 4; gy < minY + len - 2; gy += 5.5) {
                ctx.moveTo(minX - width * 0.42, gy);
                ctx.lineTo(minX + width * 0.42, gy);
            }
            ctx.stroke();
        }
        ctx.restore();
    };

    // 沿 d=152 轨道南缘的防积水截水浅沟（分段避让接口站前检修垫块及 s=327..357 吊臂基座）
    drawGrateSegment(118, 151.2, 156, 151.2, 3.6);
    drawGrateSegment(208, 151.2, 323, 151.2, 3.6);
    drawGrateSegment(361, 151.2, 430, 151.2, 3.6);
    drawGrateSegment(482, 151.2, 602, 151.2, 3.6);
    drawGrateSegment(654, 151.2, 678, 151.2, 3.6);

    // 三条北向跨轨汇流暗沟（s=156, 374, 592：d=151.2 -> d=128 船坞边，正对干船坞集水坑 SUMP_PITS_S）
    CROSS_DRAIN_S.forEach((ds) => {
        drawGrateSegment(ds, 128.5, ds, 151.5, 4.0);
        // 船坞边铸铁泄水口框
        ctx.fillStyle = '#251c15';
        ctx.strokeStyle = '#6b533e';
        ctx.lineWidth = 0.85;
        ctx.fillRect(ds - 4.2, 128.0, 8.4, 3.6);
        ctx.strokeRect(ds - 4.2, 128.0, 8.4, 3.6);
    });

    // 鱼雷小车区南侧横向集水沟（随小车区迁至 d=258.5, s=282..518）与两端小型方形地漏集水口
    drawGrateSegment(282, 258.5, 518, 258.5, 4.0);
    [286, 514].forEach((sx) => {
        ctx.fillStyle = '#241b14';
        ctx.strokeStyle = '#6e5540';
        ctx.lineWidth = 0.9;
        ctx.fillRect(sx - 4.5, 254.5, 9.0, 8.0);
        ctx.strokeRect(sx - 4.5, 254.5, 9.0, 8.0);
        ctx.strokeStyle = 'rgba(15, 10, 7, 0.8)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(sx - 3, 257); ctx.lineTo(sx + 3, 257);
        ctx.moveTo(sx - 3, 260); ctx.lineTo(sx + 3, 260);
        ctx.stroke();
    });

    // --- 1C. 作业区边缘做旧黄安全标线（沿 d=129.4 坞沿与 d=170.8 分界线，非整圈高亮警示带） ---
    drawWeatheredLine(ctx, 100, 129.4, 696, 129.4, 'rgba(196, 148, 34, 0.62)', 1.5, 301, 22, 44, 6);
    drawWeatheredLine(ctx, 120, 170.8, 678, 170.8, 'rgba(196, 148, 34, 0.56)', 1.4, 317, 24, 48, 6);

    // --- 1D. 龙门架轨道带（严格 s=110..694, d=128..152，总长 584px，轨距 12px：d=134 & d=146） ---
    ctx.save();
    // 1) 嵌入式混凝土/碎石道砟轨床（与周围地面齐平，仅以压暗道床色与两侧埋入式钢护边区分）
    ctx.fillStyle = '#372e24';
    ctx.fillRect(RAIL_BAND_RECT.s, RAIL_BAND_RECT.d + 0.8, RAIL_BAND_RECT.w, RAIL_BAND_RECT.h - 1.6);

    // 细碎道砟/粗骨料混凝土颗粒质感（克制微噪点，不做成高耸铁路路基）
    for (let i = 0; i < 160; i++) {
        const gs = RAIL_BAND_RECT.s + 3 + facHash(i * 3.7 + 9.2) * (RAIL_BAND_RECT.w - 6);
        const gd = RAIL_BAND_RECT.d + 2 + facHash(i * 7.1 + 3.4) * (RAIL_BAND_RECT.h - 4);
        ctx.fillStyle = (i % 2 === 0)
            ? 'rgba(20, 15, 10, 0.35)'
            : 'rgba(128, 108, 84, 0.16)';
        ctx.fillRect(gs, gd, 1.4, 1.2);
    }

    // 轨床两侧嵌入式钢护沿槽边
    ctx.strokeStyle = '#221a12';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(RAIL_BAND_RECT.s, RAIL_BAND_RECT.d + 1.0);
    ctx.lineTo(RAIL_BAND_RECT.s + RAIL_BAND_RECT.w, RAIL_BAND_RECT.d + 1.0);
    ctx.moveTo(RAIL_BAND_RECT.s, RAIL_BAND_RECT.d + RAIL_BAND_RECT.h - 1.0);
    ctx.lineTo(RAIL_BAND_RECT.s + RAIL_BAND_RECT.w, RAIL_BAND_RECT.d + RAIL_BAND_RECT.h - 1.0);
    ctx.stroke();

    // 2) 短枕木/弹性垫板轨枕（pitch = 14px，贴合嵌入式船坞重轨，不夸张外伸）
    for (let ts = 116; ts <= 688; ts += 14) {
        // 避让 3 条跨轨暗沟正中（让钢板暗沟盖整齐压过）
        let nearDrain = false;
        for (let di = 0; di < CROSS_DRAIN_S.length; di++) {
            if (Math.abs(ts - CROSS_DRAIN_S[di]) < 3.5) nearDrain = true;
        }
        if (nearDrain) continue;

        ctx.fillStyle = '#282018';
        ctx.fillRect(ts - 1.6, 130.6, 3.2, 18.8);
        ctx.strokeStyle = 'rgba(12, 9, 6, 0.65)';
        ctx.lineWidth = 0.6;
        ctx.strokeRect(ts - 1.6, 130.6, 3.2, 18.8);
        // 枕木两端的锈蚀扣件压板
        ctx.fillStyle = '#4c3e32';
        ctx.fillRect(ts - 1.9, RAIL_D_NORTH - 1.8, 3.8, 3.6);
        ctx.fillRect(ts - 1.9, RAIL_D_SOUTH - 1.8, 3.8, 3.6);
    }

    // 3) 跨轨嵌入式防碾压钢板电缆/管线通道（连接 3 组岸电接口站至船坞边，完全齐平不挡轨）
    SHORE_STATIONS.forEach((st) => {
        const cs = st.trenchS;
        ctx.fillStyle = '#2a241f';
        ctx.strokeStyle = '#5c4d3e';
        ctx.lineWidth = 0.8;
        ctx.fillRect(cs - 5.5, 128.4, 11.0, 23.8);
        ctx.strokeRect(cs - 5.5, 128.4, 11.0, 23.8);
        // 钢盖板分段缝与四角螺栓
        ctx.strokeStyle = 'rgba(14, 11, 8, 0.72)';
        ctx.beginPath();
        ctx.moveTo(cs - 5.0, 140.0);
        ctx.lineTo(cs + 5.0, 140.0);
        ctx.stroke();
        ctx.fillStyle = '#7b6a56';
        [130.4, 138.0, 142.0, 150.0].forEach((by) => {
            ctx.fillRect(cs - 4.2, by - 0.5, 1.0, 1.0);
            ctx.fillRect(cs + 3.2, by - 0.5, 1.0, 1.0);
        });
    });

    // 4) 双重型工业钢轨（d=134 & d=146，嵌入式钢轨槽 + 锈蚀轨腰 + 磨亮钢轨顶面高光 + 鱼尾板接头）
    [RAIL_D_NORTH, RAIL_D_SOUTH].forEach((rd) => {
        // 轨槽暗底阴影
        ctx.fillStyle = '#14100c';
        ctx.fillRect(112, rd - 1.6, 580, 3.2);
        // 锈蚀钢轨翼缘与轨腰
        ctx.fillStyle = '#5a4332';
        ctx.fillRect(112, rd - 1.15, 580, 2.3);
        // 滚压磨损后的暗钢轨顶光面（细 0.95px，精致不浮夸）
        ctx.fillStyle = '#8b949e';
        ctx.fillRect(112, rd - 0.48, 580, 0.95);
        // 轨头微高光细线
        ctx.fillStyle = 'rgba(203, 213, 225, 0.45)';
        ctx.fillRect(112, rd - 0.35, 580, 0.35);

        // 轨段鱼尾板接头与螺栓（每 96px）
        for (let js = 196; js <= 600; js += 96) {
            ctx.fillStyle = '#332922';
            ctx.fillRect(js - 3.0, rd - 1.4, 6.0, 2.8);
            ctx.fillStyle = '#110d0a';
            ctx.fillRect(js - 0.3, rd - 1.4, 0.6, 2.8);
            ctx.fillStyle = '#7c6b58';
            ctx.fillRect(js - 2.0, rd - 0.4, 0.8, 0.8);
            ctx.fillRect(js + 1.2, rd - 0.4, 0.8, 0.8);
        }
    });

    // 5) 两端机械止挡器（Rail End Stops：西端 s=112..118，东端 s=686..692，跨接双轨，紧凑重钢材质）
    const drawRailEndStop = (stopS, faceDir) => {
        // faceDir = +1 表示止挡缓冲面向东 (+s)，-1 表示面向西 (-s)
        ctx.save();
        // 地面投影
        ctx.fillStyle = 'rgba(10, 7, 4, 0.45)';
        ctx.fillRect(stopS - 3.2 + 1.5, 130.5 + 1.5, 6.4, 19.0);

        // 跨双轨固定钢底板
        ctx.fillStyle = '#2d2620';
        ctx.strokeStyle = '#110d09';
        ctx.lineWidth = 0.8;
        ctx.fillRect(stopS - 3.2, 130.5, 6.4, 19.0);
        ctx.strokeRect(stopS - 3.2, 130.5, 6.4, 19.0);

        // 两侧轨道上方的锻钢斜撑缓冲块（分别卡在 d=134 与 d=146 轨上）
        [RAIL_D_NORTH, RAIL_D_SOUTH].forEach((rd) => {
            ctx.fillStyle = '#474f58';
            ctx.strokeStyle = '#12161b';
            ctx.lineWidth = 0.75;
            ctx.fillRect(stopS - 2.8, rd - 2.1, 5.6, 4.2);
            ctx.strokeRect(stopS - 2.8, rd - 2.1, 5.6, 4.2);

            // 斜向加强肋与缓冲橡胶/黄黑撞击条
            const faceX = faceDir > 0 ? (stopS + 1.9) : (stopS - 2.9);
            ctx.fillStyle = '#b47d24';
            ctx.fillRect(faceX, rd - 1.7, 1.0, 3.4);
            ctx.fillStyle = '#1b1d20';
            ctx.fillRect(faceX, rd - 0.5, 1.0, 1.0);
        });

        // 中央连杆加强筋与螺栓
        ctx.fillStyle = '#383e45';
        ctx.fillRect(stopS - 1.2, 135.8, 2.4, 8.4);
        ctx.fillStyle = '#8b7e6d';
        ctx.fillRect(stopS - 2.4, 131.3, 1.0, 1.0);
        ctx.fillRect(stopS + 1.4, 131.3, 1.0, 1.0);
        ctx.fillRect(stopS - 2.4, 147.7, 1.0, 1.0);
        ctx.fillRect(stopS + 1.4, 147.7, 1.0, 1.0);
        ctx.restore();
    };
    drawRailEndStop(115, 1);  // 西端止挡（s=112..118）
    drawRailEndStop(689, -1); // 东端止挡（s=686..692）
    ctx.restore();

    // --- 1E. 3 组贴边岸电/管线接口站（d=152..170，48×18，高细节岸电双门配电柜 + 双管阀汇流排 + 表盘 + 跨轨接线桩） ---
    SHORE_STATIONS.forEach((st, stIdx) => {
        const bx = st.s;
        const by = 152.5;
        const bw = st.w;
        const bh = 17.0;

        ctx.save();
        // 1) 嵌入式混凝土底座垫台、地影、四角锚栓与前缘安全防滑踏板
        ctx.fillStyle = 'rgba(10, 8, 5, 0.48)';
        ctx.fillRect(bx + 1.5, by + 1.8, bw, bh);
        ctx.fillStyle = '#383026';
        ctx.strokeStyle = '#1b1611';
        ctx.lineWidth = 0.9;
        ctx.fillRect(bx, by, bw, bh);
        ctx.strokeRect(bx, by, bw, bh);

        // 台面受光边与四角地脚垫片锚栓
        ctx.fillStyle = 'rgba(196, 176, 146, 0.14)';
        ctx.fillRect(bx + 0.8, by + 0.6, bw - 1.6, 1.0);
        ctx.fillStyle = '#7c858e';
        [
            [bx + 1.0, by + 1.0],
            [bx + bw - 2.0, by + 1.0],
            [bx + 1.0, by + bh - 2.0],
            [bx + bw - 2.0, by + bh - 2.0],
        ].forEach(([ax, ay]) => {
            ctx.fillRect(ax, ay, 1.0, 1.0);
        });

        // 底座南缘做旧黄黑防撞护边条（仅左右两端短角条，克制工业标线）
        [bx + 2.2, bx + bw - 6.8].forEach((sx) => {
            ctx.fillStyle = '#a87d28';
            ctx.fillRect(sx, by + bh - 1.2, 4.6, 1.0);
            ctx.fillStyle = '#181a1d';
            ctx.fillRect(sx + 1.5, by + bh - 1.2, 1.6, 1.0);
        });

        // 2) 左侧岸电配电箱（双开门海洋灰绿重型防溅钢柜：防雨帽檐、门缝锁扣、散热百叶、接地铜排、铭牌）
        const cabX = bx + 1.8;
        const cabY = by + 1.5;
        const cabW = st.cabinetW;
        const cabH = bh - 3.0;

        const cabGrad = ctx.createLinearGradient(0, cabY, 0, cabY + cabH);
        cabGrad.addColorStop(0.0, '#3f4c45');
        cabGrad.addColorStop(0.38, '#303b35');
        cabGrad.addColorStop(1.0, '#1e2622');
        ctx.fillStyle = cabGrad;
        ctx.strokeStyle = '#0e1311';
        ctx.lineWidth = 0.9;
        traceRoundRect(ctx, cabX, cabY, cabW, cabH, 1.3);
        ctx.fill();
        ctx.stroke();

        // 箱体顶部防雨帽檐与高光棱
        ctx.fillStyle = '#4c5b53';
        ctx.fillRect(cabX + 0.8, cabY + 0.4, cabW - 1.6, 1.5);
        ctx.strokeStyle = 'rgba(182, 198, 188, 0.24)';
        ctx.lineWidth = 0.6;
        ctx.strokeRect(cabX + 1.2, cabY + 1.4, cabW - 2.4, cabH - 2.6);

        // 双柜门中缝、左右铰链与中央不锈钢旋转锁扣
        const doorMidX = cabX + cabW * 0.52;
        ctx.strokeStyle = 'rgba(14, 18, 16, 0.72)';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(doorMidX, cabY + 2.2);
        ctx.lineTo(doorMidX, cabY + cabH - 1.4);
        ctx.stroke();
        ctx.fillStyle = '#8b98a2';
        ctx.fillRect(doorMidX - 1.1, cabY + cabH * 0.48, 0.7, 2.0);
        ctx.fillRect(doorMidX + 0.4, cabY + cabH * 0.48, 0.7, 2.0);
        // 左侧门铰链销
        ctx.fillStyle = '#64727c';
        ctx.fillRect(cabX + 0.5, cabY + 3.2, 0.9, 1.3);
        ctx.fillRect(cabX + 0.5, cabY + cabH - 4.3, 0.9, 1.3);

        // 右门散热百叶窗格栅（5 道压印百叶 + 暗槽）
        ctx.strokeStyle = '#111715';
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        for (let ly = cabY + 3.0; ly <= cabY + cabH - 3.6; ly += 1.9) {
            ctx.moveTo(doorMidX + 1.8, ly);
            ctx.lineTo(cabX + cabW - 2.2, ly);
        }
        ctx.stroke();
        ctx.strokeStyle = 'rgba(164, 180, 170, 0.16)';
        ctx.lineWidth = 0.45;
        ctx.beginPath();
        for (let ly = cabY + 3.5; ly <= cabY + cabH - 3.1; ly += 1.9) {
            ctx.moveTo(doorMidX + 1.8, ly);
            ctx.lineTo(cabX + cabW - 2.2, ly);
        }
        ctx.stroke();

        // 440V 高压黄黑小警告标牌 + 右下角铜质接地端子排
        ctx.fillStyle = '#b4872c';
        ctx.fillRect(cabX + 2.1, cabY + cabH - 4.0, 4.4, 2.2);
        ctx.fillStyle = '#181a1c';
        ctx.fillRect(cabX + 3.6, cabY + cabH - 3.6, 1.4, 1.4);
        ctx.fillStyle = '#b87344'; // 铜质接地端子
        ctx.fillRect(cabX + cabW - 4.4, cabY + cabH - 2.2, 2.2, 1.0);

        // 岸电箱编号微标（SP-01 / SP-02 / SP-03）
        ctx.font = 'bold 4.6px monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(220, 228, 222, 0.78)';
        ctx.fillText(st.id, cabX + 2.1, cabY + 8.0);

        // 状态指示灯静态黑圈底座（实际亮灯放在动态层，严格保留原位）
        st.leds.forEach((led) => {
            ctx.fillStyle = '#141a18';
            ctx.strokeStyle = '#5a6a63';
            ctx.lineWidth = 0.65;
            ctx.beginPath();
            ctx.arc(led.s, led.d, 1.7, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        });

        // 3) 右侧管线阀门汇流排（格栅底槽、双管路、卡箍法兰、压力滤罐、手轮/球阀、控制线缆桥接）
        const manX = cabX + cabW + 2.0;
        const manW = bw - cabW - 5.6;
        const manY = by + 1.6;
        const manH = bh - 3.2;

        // 汇流架下沉格栅检修槽
        ctx.fillStyle = '#201c18';
        ctx.strokeStyle = '#110e0b';
        ctx.lineWidth = 0.8;
        ctx.fillRect(manX, manY, manW, manH);
        ctx.strokeRect(manX, manY, manW, manH);
        // 底槽细密防滑格栅纹
        ctx.strokeStyle = 'rgba(92, 80, 68, 0.25)';
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        for (let gx = manX + 2.5; gx < manX + manW - 1.5; gx += 3.0) {
            ctx.moveTo(gx, manY + 1.0);
            ctx.lineTo(gx, manY + manH - 1.0);
        }
        ctx.stroke();

        // 配电箱至汇流排电磁阀的铠装控制线桥接（跨越 cabX+cabW -> manX）
        ctx.strokeStyle = '#121619';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cabX + cabW - 0.3, by + bh * 0.68);
        ctx.lineTo(manX + 1.5, by + bh * 0.68);
        ctx.stroke();
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        ctx.moveTo(cabX + cabW - 0.3, by + bh * 0.68 - 0.3);
        ctx.lineTo(manX + 1.5, by + bh * 0.68 - 0.3);
        ctx.stroke();

        // 分站功能色管路（#1 灰黄高压气动 / #2 暗钢灰液压 / #3 暗青灰冷却水）
        const pipeColor = stIdx === 0 ? '#786443' : (stIdx === 1 ? '#53626c' : '#4a6462');
        const pipeHi = stIdx === 0 ? '#ab9468' : (stIdx === 1 ? '#879aa7' : '#789b99');
        const mainPipeY = manY + manH * 0.69;
        const auxPipeY = manY + manH * 0.87;

        // 主管道与伴行回流细管（避开上方表盘与 LED）
        ctx.fillStyle = pipeColor;
        ctx.fillRect(manX + 1.2, mainPipeY - 1.4, manW - 2.4, 2.8);
        ctx.fillStyle = pipeHi;
        ctx.fillRect(manX + 1.2, mainPipeY - 0.9, manW - 2.4, 0.85);

        ctx.fillStyle = '#3a4249';
        ctx.fillRect(manX + 1.8, auxPipeY - 0.7, manW - 3.6, 1.4);

        // 三组螺栓法兰卡箍
        [manX + 2.6, manX + manW * 0.52, manX + manW - 3.4].forEach((fx) => {
            ctx.fillStyle = '#293036';
            ctx.strokeStyle = '#111519';
            ctx.lineWidth = 0.5;
            ctx.fillRect(fx - 1.0, mainPipeY - 2.1, 2.0, 4.2);
            ctx.strokeRect(fx - 1.0, mainPipeY - 2.1, 2.0, 4.2);
            ctx.fillStyle = '#94a3b8';
            ctx.fillRect(fx - 0.35, mainPipeY - 1.7, 0.7, 0.7);
            ctx.fillRect(fx - 0.35, mainPipeY + 1.0, 0.7, 0.7);
        });

        // 管路右侧圆柱形稳压滤罐/止回阀组（带顶盖螺栓）
        const canX = manX + manW - 6.8;
        ctx.fillStyle = '#39434c';
        ctx.strokeStyle = '#101418';
        ctx.lineWidth = 0.65;
        traceRoundRect(ctx, canX, mainPipeY - 2.2, 4.2, 4.4, 0.9);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = pipeHi;
        ctx.fillRect(canX + 0.8, mainPipeY - 1.5, 2.6, 0.7);

        // 阀门主手轮（带轮圈、十字辐条与中心锁母）+ 旁通球阀小扳手
        const wheelX = manX + 5.2;
        const wheelY = mainPipeY;
        ctx.fillStyle = 'rgba(8, 10, 12, 0.55)';
        ctx.beginPath();
        ctx.arc(wheelX + 0.4, wheelY + 0.5, 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = stIdx === 1 ? '#9e3c2e' : '#a8833e';
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.arc(wheelX, wheelY, 2.35, 0, Math.PI * 2);
        ctx.stroke();
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(wheelX - 2.0, wheelY); ctx.lineTo(wheelX + 2.0, wheelY);
        ctx.moveTo(wheelX, wheelY - 2.0); ctx.lineTo(wheelX, wheelY + 2.0);
        ctx.stroke();
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(wheelX - 0.5, wheelY - 0.5, 1.0, 1.0);

        // 分站功能副标微字（AIR-01 / HYD-02 / CW-03）
        ctx.font = 'bold 4.1px monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(206, 214, 210, 0.58)';
        ctx.fillText(st.subLabel, manX + 1.8, manY + 2.0);

        // 压力表静态表壳、黄铜表圈与暗化刻度环（动态红指针在实时层绘制）
        st.gauges.forEach((g) => {
            const gx = bx + g.offS;
            const gy = by + g.offD;
            ctx.fillStyle = '#1a2024';
            ctx.strokeStyle = '#78848e';
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.arc(gx, gy, g.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#cfd4d8';
            ctx.beginPath();
            ctx.arc(gx, gy, g.r - 0.7, 0, Math.PI * 2);
            ctx.fill();
            // 表盘内缘微弱弧形刻度线
            ctx.strokeStyle = 'rgba(30, 41, 59, 0.55)';
            ctx.lineWidth = 0.45;
            ctx.beginPath();
            ctx.arc(gx, gy, g.r - 1.15, -Math.PI * 0.85, Math.PI * 0.35);
            ctx.stroke();
        });

        // 4) 从箱体/汇流排接出汇入跨轨钢槽的带法兰护套短管线（清晰示意接进轨道槽）
        const trS = st.trenchS;
        ctx.strokeStyle = '#151a1e';
        ctx.lineWidth = 2.3;
        ctx.beginPath();
        ctx.moveTo(cabX + cabW * 0.55, cabY);
        ctx.lineTo(trS - 2.2, 152.2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        ctx.moveTo(cabX + cabW * 0.55 - 0.4, cabY);
        ctx.lineTo(trS - 2.6, 152.2);
        ctx.stroke();

        ctx.strokeStyle = pipeColor;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(manX + manW * 0.52, manY);
        ctx.lineTo(trS + 2.2, 152.2);
        ctx.stroke();
        // 入槽防磨橡胶护套压板
        ctx.fillStyle = '#2d343b';
        ctx.fillRect(trS - 4.2, 151.6, 8.4, 1.5);

        ctx.restore();
    });

    // --- 1F. 设备区南缘 4 盏嵌入式工业工作灯静态外壳（完全同风格 WORK_LIGHT_S，无霓虹框） ---
    EQUIP_EDGE_LIGHTS.forEach((el) => {
        ctx.fillStyle = '#2c241d';
        ctx.strokeStyle = '#6c5c4a';
        ctx.lineWidth = 0.8;
        ctx.fillRect(el.s - 4.2, el.d - 1.8, 8.4, 3.6);
        ctx.strokeRect(el.s - 4.2, el.d - 1.8, 8.4, 3.6);
        ctx.fillStyle = '#d4c9b8';
        ctx.fillRect(el.s - 2.8, el.d - 0.9, 5.6, 1.8);
    });

    // --- 1G. 设备区地面整圈隐蔽风化混凝土收边细线（非高亮边框） ---
    ctx.restore(); // end equipPoly clip
    tracePoly(ctx, EQUIP_POLY_SD);
    ctx.strokeStyle = 'rgba(22, 16, 10, 0.72)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.restore();
}

// =========================================================================
// 2. 动态层：排水沟抽水汇流/低水位湿痕、4 盏设备区边缘灯、6 颗接口站状态灯、4 枚压力表动态指针
// =========================================================================
function drawFixedFacilitiesDynamic(ctx, time, state) {
    const { phase, wetLevel, drainFlow } = state;

    // --- 2A. 排水沟与船坞排水系统联动（抽水向集水口汇流；低水位留浅浅浊灰绿湿痕，绝不亮蓝） ---
    if (drainFlow > 0.02 || wetLevel > 0.02) {
        ctx.save();
        tracePoly(ctx, EQUIP_POLY_SD);
        ctx.clip();

        const dampAlpha = (phase === 'drain')
            ? clamp01(0.32 + drainFlow * 0.34)
            : clamp01(wetLevel * 0.48);

        // 1) 潮湿深褐沿沟边浸润晕与灰绿残水底色（沿用干船坞浑浊灰绿 rgba(38, 49, 37)）
        if (dampAlpha > 0.02) {
            const trenchBands = [
                [118, 151.2, 156, 151.2],
                [208, 151.2, 323, 151.2],
                [361, 151.2, 430, 151.2],
                [482, 151.2, 602, 151.2],
                [654, 151.2, 678, 151.2],
            ];
            trenchBands.forEach(([x1, y1, x2]) => {
                ctx.fillStyle = `rgba(38, 49, 37, ${dampAlpha * 0.72})`;
                ctx.fillRect(x1, y1 - 1.5, x2 - x1, 3.0);
                // 沟边浅湿润带
                ctx.fillStyle = `rgba(24, 18, 12, ${dampAlpha * 0.22})`;
                ctx.fillRect(x1, y1 - 3.0, x2 - x1, 6.0);
            });

            CROSS_DRAIN_S.forEach((ds) => {
                ctx.fillStyle = `rgba(38, 49, 37, ${dampAlpha * 0.80})`;
                ctx.fillRect(ds - 1.6, 128.5, 3.2, 23.0);
                ctx.fillStyle = `rgba(24, 18, 12, ${dampAlpha * 0.24})`;
                ctx.fillRect(ds - 3.4, 128.5, 6.8, 23.0);
            });

            // 鱼雷小车区排水平行暗槽与集水口湿痕（随小车区迁至 d=258.5, s=282..518）
            ctx.fillStyle = `rgba(38, 49, 37, ${dampAlpha * 0.70})`;
            ctx.fillRect(282, 257.0, 236, 3.0);
            [286, 514].forEach((sx) => {
                ctx.fillStyle = `rgba(42, 54, 41, ${dampAlpha * 0.85})`;
                ctx.beginPath();
                ctx.ellipse(sx, 258.5, 7.5, 5.0, 0, 0, Math.PI * 2);
                ctx.fill();
            });
        }

        // 2) 抽水段：明显但克制的浑浊水丝向 3 处跨轨集水口 (156, 374, 592) 及小车区两端地漏汇流
        if (drainFlow > 0.02) {
            const flowAlpha = drainFlow * 0.55;
            ctx.strokeStyle = `rgba(174, 188, 168, ${flowAlpha})`;
            ctx.lineWidth = 0.85;

            // 横向暗沟朝最近 CROSS_DRAIN_S 汇流的细丝
            const segs = [
                { x1: 120, x2: 155, target: 156 },
                { x1: 210, x2: 322, target: 374 },
                { x1: 362, x2: 429, target: 374 },
                { x1: 484, x2: 601, target: 592 },
                { x1: 655, x2: 677, target: 592 },
            ];
            segs.forEach((sg, si) => {
                const span = sg.x2 - sg.x1;
                const dir = sg.target >= (sg.x1 + sg.x2) * 0.5 ? 1 : -1;
                const count = Math.max(2, Math.floor(span / 26));
                for (let k = 0; k < count; k++) {
                    const prog = ((time * 0.72 + k / count + si * 0.19) % 1);
                    const fx = dir > 0 ? (sg.x1 + prog * span) : (sg.x2 - prog * span);
                    ctx.beginPath();
                    ctx.moveTo(fx - dir * 5.0, 151.2);
                    ctx.lineTo(fx + dir * 2.5, 151.2);
                    ctx.stroke();
                }
            });

            // 北向跨轨暗沟流入船坞集水坑 (d=151 -> d=128)
            CROSS_DRAIN_S.forEach((ds, di) => {
                for (let k = 0; k < 2; k++) {
                    const prog = ((time * 0.95 + k * 0.5 + di * 0.27) % 1);
                    const fy = 151.0 - prog * 21.5;
                    ctx.beginPath();
                    ctx.moveTo(ds, fy + 3.5);
                    ctx.lineTo(ds, fy - 2.0);
                    ctx.stroke();
                }
            });

            // 小车区排水槽向两端地漏 (286, 514) 汇流
            for (let k = 0; k < 4; k++) {
                const prog = ((time * 0.65 + k * 0.25) % 1);
                const leftX = 399 - prog * 107;
                const rightX = 401 + prog * 107;
                ctx.beginPath();
                ctx.moveTo(leftX + 5, 258.5); ctx.lineTo(leftX - 2, 258.5);
                ctx.moveTo(rightX - 5, 258.5); ctx.lineTo(rightX + 2, 258.5);
                ctx.stroke();
            }
        }
        ctx.restore();
    }

    // --- 2B. 预烘焙发光贴图（零 shadowBlur，对照船坞 WORK_LIGHT_S / PUMP_LAMP_SD 基准） ---
    const glowWork = getSubGlowSprite(
        'sub_work_v1',
        'rgba(254, 243, 199, 0.78)',
        'rgba(245, 194, 102, 0.22)',
        'rgba(245, 194, 102, 0)'
    );
    const glowFloorWork = getSubGlowSprite(
        'fac_floor_work_v1',
        'rgba(254, 240, 196, 0.34)',
        'rgba(218, 174, 96, 0.11)',
        'rgba(218, 174, 96, 0)'
    );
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
    const glowCyan = getSubGlowSprite(
        'fac_cyan_v1',
        'rgba(186, 230, 253, 0.88)',
        'rgba(56, 189, 248, 0.28)',
        'rgba(56, 189, 248, 0)'
    );

    // --- 2C. 4 盏设备区边缘工作灯（数量/位置/造型不变；拉大明暗幅度、分区流动错峰、带地面光斑） ---
    const isMovingWater = (phase === 'flood' || phase === 'drain');
    const dir = (phase === 'flood') ? -1 : 1;
    EQUIP_EDGE_LIGHTS.forEach((el, idx) => {
        let lvl = 0.40;
        if (isMovingWater) {
            // 频率 2.15 rad/s、相位步进 1.55 rad（与船坞 WORK_LIGHT_S 1.75/1.08 错峰），明暗谷值 0.05 ↔ 峰值 0.77
            const wave = 0.5 + 0.5 * Math.sin(time * 2.15 + dir * idx * 1.55 + 0.65);
            lvl = 0.05 + 0.72 * Math.pow(wave, 2.2);
        }

        // 地面同步投射光斑（裁剪至设备区混凝土地面内，亮灭同步呼吸）
        ctx.save();
        tracePoly(ctx, EQUIP_POLY_SD);
        ctx.clip();
        drawGlowDot(ctx, glowFloorWork, el.s, el.d + 3.2, 14.5, lvl * 0.58);
        ctx.restore();

        // 灯具本体柔和光晕与灯芯高亮（对标船坞工作灯 r=11.5..13）
        drawGlowDot(ctx, glowWork, el.s, el.d, 13.0, lvl * 0.92);
        ctx.fillStyle = `rgba(254, 243, 199, ${0.22 + lvl * 0.98})`;
        ctx.fillRect(el.s - 2.4, el.d - 0.75, 4.8, 1.5);
    });

    // --- 2D. 3 组岸电/管线接口站：6 颗状态灯（仅强化现有 6 颗，抽水琥珀闪/涨水绿慢闪/停留待机，节奏错开带地面反光） ---
    const ddsOrHatchActive = state.ddsMoving ||
        state.torpedoOpen[0] > 0.05 ||
        state.torpedoOpen[1] > 0.05 ||
        state.missileOpenSW.some((v) => v > 0.05);

    SHORE_STATIONS.forEach((st, stIdx) => {
        // 1) 状态指示灯
        st.leds.forEach((led) => {
            let sprite = glowGreen;
            let dotColor = 'rgba(134, 239, 172, 0.34)';
            let glowAlpha = 0.12;

            if (led.role === 'power_1') {
                // #1 岸电供电灯：低水位检修高亮常绿，有水/动作段低亮待机
                const hi = phase === 'low';
                glowAlpha = hi ? 0.50 : 0.14;
                dotColor = hi ? 'rgba(167, 243, 208, 0.96)' : 'rgba(134, 239, 172, 0.42)';
            } else if (led.role === 'air_1') {
                // #1 压载空气阀灯：抽水=琥珀闪，涨水=绿慢闪，停留=低亮待机
                if (phase === 'drain') {
                    const b = Math.pow(0.5 + 0.5 * Math.sin(time * 3.2 + 0.35), 1.8);
                    sprite = glowAmber;
                    glowAlpha = 0.06 + 0.50 * b;
                    dotColor = `rgba(251, 191, 36, ${0.22 + 0.76 * b})`;
                } else if (phase === 'flood') {
                    const b = Math.pow(0.5 + 0.5 * Math.sin(time * 2.15 + 1.15), 1.6);
                    sprite = glowGreen;
                    glowAlpha = 0.06 + 0.44 * b;
                    dotColor = `rgba(134, 239, 172, ${0.22 + 0.74 * b})`;
                } else {
                    glowAlpha = 0.09;
                    dotColor = 'rgba(134, 239, 172, 0.32)';
                }
            } else if (led.role === 'power_2') {
                // #2 主岸电汇流灯：涨水=绿慢闪（与 #1 错峰），停留=稳态绿，抽水=低稳态待机
                if (phase === 'flood') {
                    const b = Math.pow(0.5 + 0.5 * Math.sin(time * 1.65 + 2.45), 1.6);
                    glowAlpha = 0.06 + 0.46 * b;
                    dotColor = `rgba(134, 239, 172, ${0.22 + 0.74 * b})`;
                } else if (phase === 'low' || phase === 'high') {
                    glowAlpha = 0.36;
                    dotColor = 'rgba(167, 243, 208, 0.86)';
                } else {
                    glowAlpha = 0.16;
                    dotColor = 'rgba(134, 239, 172, 0.45)';
                }
            } else if (led.role === 'hyd_2') {
                // #2 液压伺服阀灯：开舱/DDS 测试或抽水阶段琥珀闪（频率显著高于 #1），其余低亮待机
                if (ddsOrHatchActive) {
                    const b = Math.pow(0.5 + 0.5 * Math.sin(time * 6.4 + 0.9), 1.7);
                    sprite = glowAmber;
                    glowAlpha = 0.06 + 0.52 * b;
                    dotColor = `rgba(251, 191, 36, ${0.24 + 0.76 * b})`;
                } else if (phase === 'drain') {
                    const b = Math.pow(0.5 + 0.5 * Math.sin(time * 2.6 + 2.8), 1.8);
                    sprite = glowAmber;
                    glowAlpha = 0.06 + 0.40 * b;
                    dotColor = `rgba(251, 191, 36, ${0.22 + 0.68 * b})`;
                } else {
                    glowAlpha = 0.09;
                    dotColor = 'rgba(134, 239, 172, 0.32)';
                }
            } else if (led.role === 'power_3') {
                // #3 反应堆冷却泵供电灯：涨水=青绿慢闪，高水位=稳态青绿，抽水=低亮脉冲，低水位=微弱待机
                sprite = glowCyan;
                if (phase === 'flood') {
                    const b = Math.pow(0.5 + 0.5 * Math.sin(time * 1.9 + 3.6), 1.6);
                    glowAlpha = 0.06 + 0.44 * b;
                    dotColor = `rgba(125, 211, 252, ${0.22 + 0.74 * b})`;
                } else if (phase === 'drain') {
                    const b = Math.pow(0.5 + 0.5 * Math.sin(time * 2.9 + 1.8), 1.7);
                    glowAlpha = 0.06 + 0.42 * b;
                    dotColor = `rgba(125, 211, 252, ${0.22 + 0.72 * b})`;
                } else if (phase === 'high') {
                    glowAlpha = 0.38;
                    dotColor = 'rgba(125, 211, 252, 0.88)';
                } else {
                    glowAlpha = 0.08;
                    dotColor = 'rgba(125, 211, 252, 0.30)';
                }
            } else if (led.role === 'flow_3') {
                // #3 管网压力/排流指示灯：抽水=琥珀快闪（高峰更急），涨水=绿慢闪，停留=低亮待机
                if (phase === 'drain') {
                    const freq = drainFlow > 0.65 ? 4.8 : 3.6;
                    const b = Math.pow(0.5 + 0.5 * Math.sin(time * freq + 1.4), 1.8);
                    sprite = glowAmber;
                    glowAlpha = 0.06 + 0.52 * b;
                    dotColor = `rgba(251, 191, 36, ${0.22 + 0.76 * b})`;
                } else if (phase === 'flood') {
                    const b = Math.pow(0.5 + 0.5 * Math.sin(time * 2.4 + 4.1), 1.6);
                    sprite = glowGreen;
                    glowAlpha = 0.05 + 0.38 * b;
                    dotColor = `rgba(134, 239, 172, ${0.20 + 0.68 * b})`;
                } else {
                    glowAlpha = 0.10;
                    dotColor = 'rgba(134, 239, 172, 0.34)';
                }
            }

            // 灯座南侧地面/机柜前沿微弱反光斑（同步明暗，无多余杂光）
            drawGlowDot(ctx, sprite, led.s, led.d + 2.5, 5.4, glowAlpha * 0.34);
            // 状态灯主光晕（半径 7.2 与船坞排水泵状态灯严格对齐）
            drawGlowDot(ctx, sprite, led.s, led.d, 7.2, glowAlpha);
            ctx.fillStyle = dotColor;
            ctx.beginPath();
            ctx.arc(led.s, led.d, 1.35, 0, Math.PI * 2);
            ctx.fill();
        });

        // 2) 压力表微弱指针摆动（随水位/抽水压力阶段偏转并附带微小液压颤动）
        const by = 152.5;
        st.gauges.forEach((g, gi) => {
            const gx = st.s + g.offS;
            const gy = by + g.offD;
            const baseLoad = (phase === 'drain') ? 0.82 : (phase === 'flood' ? 0.62 : (phase === 'high' ? 0.45 : 0.28));
            const jitter = Math.sin(time * (3.2 + stIdx * 0.7 + gi * 1.1) + stIdx * 2.1) * 0.16;
            const needleAng = -Math.PI * 0.82 + (baseLoad * 1.45 + jitter);
            const tipR = g.r - 0.9;

            ctx.strokeStyle = '#991b1b';
            ctx.lineWidth = 0.75;
            ctx.beginPath();
            ctx.moveTo(gx, gy);
            ctx.lineTo(gx + Math.cos(needleAng) * tipR, gy + Math.sin(needleAng) * tipR);
            ctx.stroke();

            ctx.fillStyle = '#1f2937';
            ctx.beginPath();
            ctx.arc(gx, gy, 0.55, 0, Math.PI * 2);
            ctx.fill();
        });
    });
}

// =========================================================================
// 3. 静态烘焙上层：跨坞岸电电缆与管线接至潜艇西南舷侧（绘于潜艇本体之后、吊臂占位之前）
// =========================================================================
function drawDockUmbilicalConnectionsStatic(ctx) {
    ctx.save();

    SHORE_STATIONS.forEach((st, idx) => {
        const dockS = st.trenchS;
        const dockD = 127.6;
        const hullS = st.hullS;
        const hullD = st.hullD; // 86.5..87.5（严格高于高水位线 93.5，且避开流水孔 d=81.5 与全部鞍座）

        // 1) 船坞西南护沿接口固定桩、马鞍卡箍与橡胶防折护套（d=126..129）
        ctx.fillStyle = 'rgba(10, 8, 5, 0.45)';
        ctx.fillRect(dockS - 6.0 + 1.0, dockD - 2.0 + 1.2, 12.0, 4.4);
        ctx.fillStyle = '#2d2924';
        ctx.strokeStyle = '#6c5f50';
        ctx.lineWidth = 0.8;
        ctx.fillRect(dockS - 6.0, dockD - 2.2, 12.0, 4.4);
        ctx.strokeRect(dockS - 6.0, dockD - 2.2, 12.0, 4.4);
        // 底座角螺栓与护沿金属出线护套环
        ctx.fillStyle = '#8b96a3';
        ctx.fillRect(dockS - 4.9, dockD - 1.3, 0.9, 0.9);
        ctx.fillRect(dockS + 4.0, dockD - 1.3, 0.9, 0.9);
        ctx.fillStyle = '#47525e';
        ctx.fillRect(dockS - 3.3, dockD - 2.6, 2.2, 1.4);
        ctx.fillRect(dockS + 1.1, dockD - 2.6, 2.2, 1.4);

        // 2) 潜艇西南舷侧防水岸电/管线接线盒（紧贴艇身侧面弧面，带法兰、快接插头与卡箍）
        ctx.fillStyle = 'rgba(4, 7, 11, 0.54)';
        ctx.fillRect(hullS - 5.2 + 0.8, hullD - 2.2 + 1.2, 10.4, 4.6);
        ctx.fillStyle = '#27313b';
        ctx.strokeStyle = '#0e1318';
        ctx.lineWidth = 0.8;
        traceRoundRect(ctx, hullS - 5.2, hullD - 2.2, 10.4, 4.4, 1.0);
        ctx.fill();
        ctx.stroke();
        // 接线盒顶部防溅护沿与金属螺栓
        ctx.fillStyle = '#3b4754';
        ctx.fillRect(hullS - 4.4, hullD - 1.8, 8.8, 1.0);
        ctx.fillStyle = '#788694';
        ctx.fillRect(hullS - 3.8, hullD - 1.4, 1.0, 1.0);
        ctx.fillRect(hullS + 2.8, hullD - 1.4, 1.0, 1.0);
        // 艇侧双路防水快接插头套环（位于接线盒下缘入线处）
        ctx.fillStyle = '#536270';
        ctx.fillRect(hullS - 3.3, hullD + 1.1, 2.2, 1.3);
        ctx.fillRect(hullS + 1.1, hullD + 1.1, 2.2, 1.3);

        // 3) 静态悬垂跨坞电缆与软管（严格静态不每帧摇晃，沿自然悬链线微垂落）
        const midS = (dockS + hullS) * 0.5;
        const midD = (dockD + hullD) * 0.5;
        const evalQuad = (t, p0, p1, p2) => {
            const u = 1 - t;
            return u * u * p0 + 2 * u * t * p1 + t * t * p2;
        };

        // 悬垂管线在水面/坞壁上的微弱下方投影
        ctx.strokeStyle = 'rgba(10, 12, 10, 0.30)';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(dockS - 2.0, dockD + 1.5);
        ctx.quadraticCurveTo(midS - 3.5, midD + 5.8, hullS - 2.0, hullD + 2.2);
        ctx.stroke();

        // 重型黑色橡胶护套岸电电缆（带细微灰色反光棱）
        const p0s = dockS - 2.2, p0d = dockD - 0.5;
        const c1s = midS - 4.0,  c1d = midD + 4.0;
        const p2s = hullS - 2.2, p2d = hullD + 0.6;
        ctx.strokeStyle = '#111519';
        ctx.lineWidth = 2.35;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p0s, p0d);
        ctx.quadraticCurveTo(c1s, c1d, p2s, p2d);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        ctx.moveTo(p0s - 0.2, p0d - 0.2);
        ctx.quadraticCurveTo(c1s - 0.2, c1d - 0.3, p2s - 0.2, p2d - 0.2);
        ctx.stroke();

        // 伴行编织软管/辅助管线（#1 灰黄气压管 / #2 暗钢液压管 / #3 暗青冷却水管）
        const hoseColor = idx === 0 ? '#786545' : (idx === 1 ? '#52606b' : '#4a6260');
        const hoseHi = idx === 0 ? 'rgba(186, 164, 122, 0.36)' : (idx === 1 ? 'rgba(148, 168, 182, 0.34)' : 'rgba(136, 174, 170, 0.34)');
        const h0s = dockS + 2.2, h0d = dockD - 0.4;
        const h1s = midS + 3.8,  h1d = midD + 3.2;
        const h2s = hullS + 2.2, h2d = hullD + 0.5;

        ctx.strokeStyle = '#161b20';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(h0s, h0d);
        ctx.quadraticCurveTo(h1s, h1d, h2s, h2d);
        ctx.stroke();

        ctx.strokeStyle = hoseColor;
        ctx.lineWidth = 1.45;
        ctx.beginPath();
        ctx.moveTo(h0s, h0d);
        ctx.quadraticCurveTo(h1s, h1d, h2s, h2d);
        ctx.stroke();

        ctx.strokeStyle = hoseHi;
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        ctx.moveTo(h0s - 0.2, h0d - 0.2);
        ctx.quadraticCurveTo(h1s - 0.2, h1d - 0.3, h2s - 0.2, h2d - 0.2);
        ctx.stroke();

        // #2 主站额外一条伴行细通信/控制线束
        if (idx === 1) {
            ctx.strokeStyle = '#181e24';
            ctx.lineWidth = 1.25;
            ctx.beginPath();
            ctx.moveTo(dockS, dockD - 0.6);
            ctx.quadraticCurveTo(midS + 0.2, midD + 5.2, hullS, hullD + 0.8);
            ctx.stroke();
        }

        // 克制的中段防散束橡胶捆扎夹（每束仅 2 枚，连接黑缆与伴行管线，不显零碎）
        [0.34, 0.66].forEach((t) => {
            const cs1 = evalQuad(t, p0s, c1s, p2s);
            const cd1 = evalQuad(t, p0d, c1d, p2d);
            const cs2 = evalQuad(t, h0s, h1s, h2s);
            const cd2 = evalQuad(t, h0d, h1d, h2d);
            ctx.strokeStyle = '#2b333b';
            ctx.lineWidth = 2.0;
            ctx.lineCap = 'butt';
            ctx.beginPath();
            ctx.moveTo(cs1 - 0.7, cd1);
            ctx.lineTo(cs2 + 0.7, cd2);
            ctx.stroke();
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.42)';
            ctx.lineWidth = 0.65;
            ctx.beginPath();
            ctx.moveTo(cs1 - 0.2, cd1 - 0.3);
            ctx.lineTo(cs2 + 0.2, cd2 - 0.3);
            ctx.stroke();
        });
    });

    ctx.restore();
}

// =========================================================================
// 辅助：创建轴对齐 2x 超采样烘焙图层并附带视口剔除包围盒
// =========================================================================
function createLocalBakedProp(opts) {
    const originX = opts.originX !== undefined ? opts.originX : 2140.1;
    const originY = opts.originY !== undefined ? opts.originY : 496.3;
    const angle = opts.angle !== undefined
        ? opts.angle
        : Math.atan2(1206.3 - 496.3, 3045.1 - 2140.1);

    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const toWorld = (s, d) => ({
        x: originX + s * cosA - d * sinA,
        y: originY + s * sinA + d * cosA,
    });
    const corners = opts.localBounds.map(([s, d]) => toWorld(s, d));
    const minX = Math.floor(Math.min(...corners.map((p) => p.x))) - 8;
    const maxX = Math.ceil(Math.max(...corners.map((p) => p.x))) + 8;
    const minY = Math.floor(Math.min(...corners.map((p) => p.y))) - 8;
    const maxY = Math.ceil(Math.max(...corners.map((p) => p.y))) + 8;
    const boxW = maxX - minX;
    const boxH = maxY - minY;

    const bakeLayer = (drawFn) => {
        const SS = 2;
        const hi = document.createElement('canvas');
        hi.width = boxW * SS;
        hi.height = boxH * SS;
        const hctx = hi.getContext('2d');
        hctx.save();
        hctx.scale(SS, SS);
        hctx.translate(originX - minX, originY - minY);
        hctx.rotate(angle);
        drawFn(hctx);
        hctx.restore();

        const lo = document.createElement('canvas');
        lo.width = boxW;
        lo.height = boxH;
        const lctx = lo.getContext('2d');
        lctx.imageSmoothingEnabled = true;
        lctx.imageSmoothingQuality = 'high';
        lctx.drawImage(hi, 0, 0, boxW, boxH);
        return lo;
    };

    return {
        type: opts.type,
        cx: minX + boxW * 0.5,
        cy: minY + boxH * 0.5,
        x: minX,
        y: minY,
        w: boxW,
        h: boxH,
        noCollision: true,
        hideLabel: true,
        draw: (ctx) => {
            const camX = Math.max(0, window.cameraX || 0);
            const camY = Math.max(0, window.cameraY || 0);
            const vw = window.innerWidth || 1920;
            const vh = window.innerHeight || 1080;
            if (maxX + 60 < camX || minX - 60 > camX + vw ||
                maxY + 60 < camY || minY - 60 > camY + vh) {
                return;
            }

            const cacheKey = opts.cacheKeyPrefix + '_' + Math.round(originX) + '_' + Math.round(originY);
            if (!window[cacheKey]) {
                window[cacheKey] = bakeLayer(opts.drawStatic);
            }
            ctx.save();
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(window[cacheKey], minX, minY, boxW, boxH);
            ctx.imageSmoothingEnabled = true;

            if (typeof opts.drawDynamic === 'function') {
                const time = (typeof performance !== 'undefined' && performance.now)
                    ? (performance.now() * 0.001)
                    : ((Date.now() - MODULE_START_MS) * 0.001);
                const state = getDrydockWaterState(time);
                ctx.translate(originX, originY);
                ctx.rotate(angle);
                opts.drawDynamic(ctx, time, state);
            }
            ctx.restore();
        },
    };
}

// =========================================================================
// 4. 静态烘焙：前逃生/登艇圆舱口 (s=902, d=61) 跨坞登船梯（与跨坞电缆严格平行 Δs=0，对称窄边防护网护栏）
// =========================================================================
function drawDockBoardingGangwayStatic(ctx) {
    // 严格对准红圈标出的前甲板圆舱口 (s=902, d=61)，且与跨坞电缆 (#3: s=636->636) 严格平行 (Δs=0)
    // 码头端坐实于干船坞西南护沿 d=122..134，艇身端上跨前甲板边缘 d=68.5（踏板前缘紧接舱口外缘 d=66.2）
    const dockS = 902.0;
    const dockD = 134.0;
    const hullS = 902.0;
    const hullD = 68.5;
    const halfW = 5.6;     // 踏面半宽 5.6px（梯面净宽 11.2px）
    const guardW = 1.55;   // 两侧护栏极克制窄宽 1.55px，仅微露立柱与防护网结构，绝不臃肿

    const dx = hullS - dockS; // 0
    const dy = hullD - dockD; // -65.5
    const spanLen = Math.hypot(dx, dy);
    const gangAng = Math.atan2(dy, dx); // 严格 -pi/2，与电缆完全平行

    ctx.save();
    ctx.translate(dockS, dockD);
    ctx.rotate(gangAng);

    // 1) 桥身跨越水池、坞壁与潜艇西南弦侧投下的斜阴影（光源西北，投向 +s/+d，即局部 +y/-x）
    ctx.fillStyle = 'rgba(6, 9, 12, 0.34)';
    traceRoundRect(ctx, -2, -halfW + 2.8, spanLen + 3, (halfW + guardW) * 2, 1.6);
    ctx.fill();

    // 2) 码头侧支撑踏板与滚轮支座（坐实于干船坞西南护沿，含黄黑入口警戒线）
    ctx.fillStyle = '#383028';
    ctx.strokeStyle = '#19140e';
    ctx.lineWidth = 0.85;
    traceRoundRect(ctx, -3.2, -halfW - guardW - 0.5, 11.5, (halfW + guardW) * 2 + 1.0, 1.2);
    ctx.fill();
    ctx.stroke();
    // 码头端防滑斜坡引板与警示条
    ctx.fillStyle = '#47525e';
    ctx.fillRect(-2.4, -halfW, 2.8, halfW * 2);
    ctx.fillStyle = '#b4872c';
    ctx.fillRect(-2.4, -halfW, 1.0, halfW * 2);
    ctx.fillStyle = '#181a1d';
    ctx.fillRect(-2.4, -1.8, 1.0, 3.6);
    // 双滚轮导轨垫块
    ctx.fillStyle = '#242a30';
    ctx.fillRect(5.6, -halfW - guardW - 0.6, 2.6, 1.6);
    ctx.fillRect(5.6, halfW + guardW - 1.0, 2.6, 1.6);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(6.3, -halfW - guardW - 0.3, 1.2, 1.0);
    ctx.fillRect(6.3, halfW + guardW - 0.7, 1.2, 1.0);

    // 3) 艇身侧铰接踏板与橡胶护舷缓冲垫（紧接前圆舱口 s=902, d=61 外缘 d=66.2）
    ctx.fillStyle = '#343f4a';
    ctx.strokeStyle = '#0e1318';
    ctx.lineWidth = 0.8;
    traceRoundRect(ctx, spanLen - 3.6, -halfW - 0.4, 6.2, halfW * 2 + 0.8, 1.0);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#181d22';
    ctx.fillRect(spanLen + 1.4, -halfW + 0.2, 1.2, halfW * 2 - 0.4);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(spanLen - 3.0, -halfW + 1.2, 1.2, 1.2);
    ctx.fillRect(spanLen - 3.0, halfW - 2.4, 1.2, 1.2);

    // 4) 主梯桥面板：防滑格栅底板、横向踏步防滑筋条、中央步行磨损带与两侧主纵梁
    const deckStart = 1.2;
    const deckLen = spanLen - 3.6;
    const deckGrad = ctx.createLinearGradient(0, -halfW, 0, halfW);
    deckGrad.addColorStop(0.0, '#4a5663');
    deckGrad.addColorStop(0.28, '#3a444f');
    deckGrad.addColorStop(0.72, '#343e48');
    deckGrad.addColorStop(1.0, '#273038');
    ctx.fillStyle = deckGrad;
    ctx.strokeStyle = '#11161c';
    ctx.lineWidth = 0.85;
    ctx.fillRect(deckStart, -halfW, deckLen, halfW * 2);
    ctx.strokeRect(deckStart, -halfW, deckLen, halfW * 2);

    // 梯面中央微暗防滑踩踏带
    ctx.fillStyle = 'rgba(18, 24, 30, 0.34)';
    ctx.fillRect(deckStart + 1.2, -2.2, deckLen - 2.4, 4.4);

    // 密集横向防滑踏步条与明暗棱
    for (let tx = deckStart + 3.0; tx < deckStart + deckLen - 2.0; tx += 3.8) {
        ctx.fillStyle = '#1f252c';
        ctx.fillRect(tx, -halfW + 1.0, 1.2, (halfW - 1.0) * 2);
        ctx.fillStyle = 'rgba(186, 198, 210, 0.32)';
        ctx.fillRect(tx - 0.45, -halfW + 1.0, 0.45, (halfW - 1.0) * 2);
    }

    // 码头端甲板面轻微海风锈迹/潮渍做旧
    ctx.fillStyle = 'rgba(104, 46, 26, 0.22)';
    ctx.fillRect(deckStart + 1.0, -halfW + 1.0, 8.0, halfW * 2 - 2.0);

    // 两侧工字槽钢主纵边梁
    [-halfW, halfW - 1.1].forEach((by, bi) => {
        ctx.fillStyle = bi === 0 ? '#5b6977' : '#3a444f';
        ctx.fillRect(deckStart, by, deckLen, 1.1);
    });

    // 5) 两侧窄边防护护栏 + 细密安全防护网（严格对称、单侧仅宽 1.55px，只略微体现网状与立柱结构）
    const postCount = 6;
    [-1, 1].forEach((sideSign) => {
        const innerY = sideSign * halfW;
        const outerY = sideSign * (halfW + guardW);
        const minY = Math.min(innerY, outerY);
        const bandH = guardW;

        // (a) 护栏防护网微暗底衬（略微透出下方暗影，不糊成实心厚墙）
        ctx.fillStyle = 'rgba(16, 22, 28, 0.42)';
        ctx.fillRect(deckStart + 0.8, minY, deckLen - 1.6, bandH);

        // (b) 细密菱形交叉防护网纹（线宽 0.45px，若隐若现呈现网孔结构）
        ctx.strokeStyle = 'rgba(176, 190, 204, 0.38)';
        ctx.lineWidth = 0.45;
        ctx.beginPath();
        const meshPitch = 2.6;
        for (let mx = deckStart + 1.2; mx < deckStart + deckLen - 3.0; mx += meshPitch) {
            ctx.moveTo(mx, innerY);
            ctx.lineTo(mx + meshPitch, outerY);
            ctx.moveTo(mx + meshPitch, innerY);
            ctx.lineTo(mx, outerY);
        }
        ctx.stroke();

        // (c) 中层细钢丝绳护杠
        const midY = (innerY + outerY) * 0.5;
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        ctx.moveTo(deckStart + 0.8, midY);
        ctx.lineTo(deckStart + deckLen - 0.8, midY);
        ctx.stroke();

        // (d) 6 根对称短立柱（首尾端柱微带安全黄，其余工业灰）
        for (let pi = 0; pi < postCount; pi++) {
            const px = deckStart + 1.0 + (pi / (postCount - 1)) * (deckLen - 2.0);
            ctx.strokeStyle = (pi === 0 || pi === postCount - 1) ? '#c2922a' : '#8593a2';
            ctx.lineWidth = 0.85;
            ctx.beginPath();
            ctx.moveTo(px, innerY);
            ctx.lineTo(px, outerY);
            ctx.stroke();
        }

        // (e) 外缘顶部主扶手钢管（细 0.85px 亮钢扶手 + 暗描边，保持窄边精致感）
        ctx.strokeStyle = '#14191f';
        ctx.lineWidth = 1.35;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(deckStart + 1.0, outerY);
        ctx.lineTo(deckStart + deckLen - 1.0, outerY);
        ctx.stroke();

        ctx.strokeStyle = '#b4c0cc';
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.moveTo(deckStart + 1.0, outerY);
        ctx.lineTo(deckStart + deckLen - 1.0, outerY);
        ctx.stroke();
    });

    ctx.restore();
}

export function getEastDockGroundAndFixedFacilitiesProp(config) {
    return createLocalBakedProp({
        type: 'east_dock_fixed_facilities_ground',
        cacheKeyPrefix: '__l8EastDockFixedGroundV3',
        originX: config && config.originX,
        originY: config && config.originY,
        angle: config && config.angle,
        localBounds: [[85, 118], [712, 118], [712, 274], [85, 274]],
        drawStatic: drawFixedFacilitiesGroundStatic,
        drawDynamic: drawFixedFacilitiesDynamic,
    });
}

export function getEastDockUmbilicalConnectionsProp(config) {
    return createLocalBakedProp({
        type: 'east_dock_umbilical_connections',
        cacheKeyPrefix: '__l8EastDockUmbilicalsV1',
        originX: config && config.originX,
        originY: config && config.originY,
        angle: config && config.angle,
        localBounds: [[165, 76], [660, 76], [660, 136], [165, 136]],
        drawStatic: drawDockUmbilicalConnectionsStatic,
        drawDynamic: null,
    });
}

export function getEastDockBoardingGangwayProp(config) {
    return createLocalBakedProp({
        type: 'east_dock_boarding_gangway',
        cacheKeyPrefix: '__l8EastDockBoardingGangwayV1',
        originX: config && config.originX,
        originY: config && config.originY,
        angle: config && config.angle,
        localBounds: [[884, 58], [924, 58], [924, 144], [884, 144]],
        drawStatic: drawDockBoardingGangwayStatic,
        drawDynamic: null,
    });
}
