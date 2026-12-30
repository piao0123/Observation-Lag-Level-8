// =========================================================================
// Level 8 东侧房间 · 车站站台地面层实装（平铺绘制，无透视，无动态效果）
// 职责：
//   - 严格沿用原黄色站台占位六边形阶梯轮廓（SW 主登车段 + 折退角 + NE 支线侧段）
//   - 2× 超采样离屏静态烘焙缓存，全链路 shadowBlur = 0，纯视觉地面层、无碰撞
//   - 配色与材质参考莫斯科地铁站台：
//       1) 台面铺装（中性灰抛光花岗岩，黑/白/灰三色细密均匀颗粒 + 连续柔和石材光泽，深一档灰缝）
//       2) 台缘（深灰近黑石材压顶石收边，与灰台面明确分界，防滑刻槽、拼缝、倒角与高差暗影）
//       3) 安全线与警示带（临轨成套凸点盲道警示带 + 连续实感黄色安全线，90° 折角贯通）
//       4) 登车标记与地面标识（对齐 01/02/03 车厢登车门与两处站台门预留位，高对比漏字模板字体）
//       5) 排水系统（低处北侧连续线性缝隙排水沟 + 关键低洼处方形铸铁地漏与金属格栅）
//       6) 伸缩缝（沿站台长向按 6 砖模数分段，与铺装竖缝严格对齐，拉丝金属护边 + 黑色橡胶止水条）
//       7) 使用痕迹（保留克制分布与程度，统一为中性灰系深浅微磨、淡脚印与墙根微灰）
//       8) 周边衔接（上缘紧贴圆形主控室底缘弧线收口、左右墙/干船坞收边、下缘道床与冬日冰雪融化平滑过渡）
//   - 保留绿色控制台占位与蓝色站台门占位下方地面，不提前绘制控制台与站台门本体
// =========================================================================

// 与 level7_test.js 5B 车站局部坐标系（origin 2413.8, 1514.2，旋转 -0.5824 rad）严格一致
export const EAST_STATION_PLATFORM_SPEC = {
    originX: 2413.8,
    originY: 1514.2,
    angle: -0.5824,
    yTop: -69.0,
    yBotNE: -29.5,
    yBotSW: 10.5,
    xStep: -51.0,
    // 圆形主控室 (2600.4, 1168.9, R=115.6) 在本站台局部坐标系下的精确圆心与外径
    controlRoomLocalX: 345.77,
    controlRoomLocalY: -185.73,
    controlRoomROut: 115.6,
    // 站台铺装模数（顺站台长向 24×16 px，竖缝严格锁死于折退位 x = -51.0，横缝与安全/警示带边界齐平）
    tileW: 24.0,
    tileH: 16.0,
    // 预留占位参考（仅用于避让排水沟/文字与协调队列位置，不提前画本体）
    consoleFootprint: { x: -68.0, y: -98.0, w: 160.0, h: 48.0 },
    doorPlaceholders: [
        { id: 'GATE-01', centerX: -442.0, x0: -490.0, x1: -394.0, y0: -4.5, y1: 7.5 },
        { id: 'GATE-02', centerX: -232.0, x0: -280.0, x1: -184.0, y0: -4.5, y1: 7.5 },
    ],
};

// 5B 边界公式（与 level7_test.js 完全同源）
function getStWallSWX(y) {
    return -592.35 - 0.94296 * y;
}

function getStDockNEX(y) {
    return 529.30 + 0.33481 * y;
}

// 确定性哈希（保证每次烘焙 100% 稳定无闪烁）
function platHash(x, y, salt = 0) {
    const s = Math.sin(x * 127.1 + y * 311.7 + salt * 74.7) * 43758.5453123;
    return s - Math.floor(s);
}

// 站台精确六边形阶梯轮廓路径（严格与原黄色占位 6 个顶点一一重合）
function tracePlatformPolygon(ctx) {
    const { yTop, yBotNE, yBotSW, xStep } = EAST_STATION_PLATFORM_SPEC;
    const xTopSW = getStWallSWX(yTop);
    const xTopNE = getStDockNEX(yTop) - 3.0;
    const xBotNE = getStDockNEX(yBotNE) - 3.0;
    const xBotSW = getStWallSWX(yBotSW);

    ctx.beginPath();
    ctx.moveTo(xTopSW, yTop);
    ctx.lineTo(xTopNE, yTop);
    ctx.lineTo(xBotNE, yBotNE);
    ctx.lineTo(xStep, yBotNE);
    ctx.lineTo(xStep, yBotSW);
    ctx.lineTo(xBotSW, yBotSW);
    ctx.closePath();
}

// 柔和径向污渍/湿润晕（零硬边、零 shadowBlur）
function drawSoftRadial(ctx, x, y, rx, ry, rot, c0, c1, c2) {
    if (rx <= 0.2 || ry <= 0.2) return;
    ctx.save();
    ctx.translate(x, y);
    if (rot) ctx.rotate(rot);
    ctx.scale(rx, ry);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0.0, c0);
    g.addColorStop(0.55, c1);
    g.addColorStop(1.0, c2 || 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

// 不规则自然微斑（用于边缘霜雪薄痕与潮湿水渍，杜绝规则椭圆）
function traceOrganicPatch(ctx, cx, cy, rx, ry, rot, seed) {
    const n = 11;
    const pts = [];
    const cr = Math.cos(rot);
    const sr = Math.sin(rot);
    for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const wob = 0.68 + platHash(seed, i, 3.1) * 0.56 + 0.14 * Math.sin(a * 3 + seed);
        const lx = Math.cos(a) * rx * wob;
        const ly = Math.sin(a) * ry * wob;
        pts.push([cx + lx * cr - ly * sr, cy + lx * sr + ly * cr]);
    }
    ctx.beginPath();
    const last = pts[n - 1];
    const first = pts[0];
    ctx.moveTo((last[0] + first[0]) * 0.5, (last[1] + first[1]) * 0.5);
    for (let i = 0; i < n; i++) {
        const cur = pts[i];
        const nxt = pts[(i + 1) % n];
        ctx.quadraticCurveTo(cur[0], cur[1], (cur[0] + nxt[0]) * 0.5, (cur[1] + nxt[1]) * 0.5);
    }
    ctx.closePath();
}

// 与游戏内地面字体语言统一的工业漏字模板字（monospace 加粗 + 细微模板断桥 + 灰石台面高对比读感）
function drawPlatformStencilText(ctx, text, x, y, opts = {}) {
    const fontSize = opts.fontSize || 5.4;
    const color = opts.color || 'rgba(26, 28, 32, 0.84)';
    const shadowColor = opts.shadowColor || 'rgba(234, 236, 240, 0.24)';
    const shadowOffX = opts.shadowOffX !== undefined ? opts.shadowOffX : 0.3;
    const shadowOffY = opts.shadowOffY !== undefined ? opts.shadowOffY : 0.35;
    const align = opts.align || 'center';
    const seed = opts.seed || 1;
    const angle = opts.angle || 0;
    const tileTint = opts.tileTint || 'rgba(110, 113, 117, 0.48)';

    ctx.save();
    ctx.translate(x, y);
    if (angle) ctx.rotate(angle);
    ctx.font = `bold ${fontSize}px monospace`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';

    // 底层衬影（深色字配极淡亮边，黄色/浅色字配深灰底影，确保在中性灰花岗岩上清晰可读）
    if (shadowColor) {
        ctx.fillStyle = shadowColor;
        ctx.fillText(text, shadowOffX, shadowOffY);
    }

    ctx.fillStyle = color;
    ctx.fillText(text, 0, 0);

    // 极克制模板断桥微缝（新设施漆面完整，仅留工业喷印质感）
    const m = ctx.measureText(text);
    const w = m.width;
    const left = align === 'left' ? 0 : (align === 'right' ? -w : -w * 0.5);
    ctx.strokeStyle = tileTint;
    ctx.lineWidth = 0.36;
    ctx.beginPath();
    ctx.moveTo(left - 0.3, -fontSize * 0.11);
    ctx.lineTo(left + w + 0.3, -fontSize * 0.11);
    ctx.stroke();

    // 1~2 处极淡灰石微磨，让字真正落于花岗岩表面
    for (let i = 0; i < 2; i++) {
        const sx = left + (0.22 + platHash(seed, i, 9.1) * 0.58) * w;
        const sy = (platHash(seed, i, 13.7) - 0.5) * fontSize * 0.45;
        drawSoftRadial(
            ctx,
            sx,
            sy,
            2.0 + platHash(seed, i, 17.3) * 1.8,
            0.9 + platHash(seed, i, 21.9) * 0.7,
            0.1,
            'rgba(104, 107, 111, 0.18)',
            'rgba(104, 107, 111, 0.06)',
            'rgba(104, 107, 111, 0)'
        );
    }
    ctx.restore();
}

// =========================================================================
// 0. 站台外沿高差落影与道床衔接暗带（绘于裁切之外，自然落于下方铁轨与道床肩部之下）
// =========================================================================
function drawTrackSideDropAndBallastInterface(ctx) {
    const { yBotNE, yBotSW, xStep } = EAST_STATION_PLATFORM_SPEC;
    const xBotNE = getStDockNEX(yBotNE) - 3.0;
    const xBotSW = getStWallSWX(yBotSW);

    ctx.save();

    // (a) SW 主登车段临轨高差落影（y = +10.5 向下 5.8px 渐变，清晰读出站台高出轨面）
    const swDropGrad = ctx.createLinearGradient(0, yBotSW, 0, yBotSW + 5.8);
    swDropGrad.addColorStop(0.0, 'rgba(3, 6, 12, 0.68)');
    swDropGrad.addColorStop(0.38, 'rgba(5, 9, 16, 0.36)');
    swDropGrad.addColorStop(1.0, 'rgba(5, 9, 16, 0)');
    ctx.fillStyle = swDropGrad;
    ctx.fillRect(xBotSW - 2, yBotSW, xStep - xBotSW + 6.5, 5.8);

    // (b) 折退角竖直临轨边高差落影（x = -51.0 向右 5.4px 渐变，对接支线车挡前缘）
    const stepDropGrad = ctx.createLinearGradient(xStep, 0, xStep + 5.4, 0);
    stepDropGrad.addColorStop(0.0, 'rgba(3, 6, 12, 0.64)');
    stepDropGrad.addColorStop(0.42, 'rgba(5, 9, 16, 0.32)');
    stepDropGrad.addColorStop(1.0, 'rgba(5, 9, 16, 0)');
    ctx.fillStyle = stepDropGrad;
    ctx.fillRect(xStep, yBotNE - 1, 5.4, yBotSW - yBotNE + 4.5);

    // (c) NE 支线侧临轨高差落影（y = -29.5 向下 5.2px 渐变，自然融入北侧支线道床北肩）
    const neDropGrad = ctx.createLinearGradient(0, yBotNE, 0, yBotNE + 5.2);
    neDropGrad.addColorStop(0.0, 'rgba(3, 6, 12, 0.64)');
    neDropGrad.addColorStop(0.42, 'rgba(5, 9, 16, 0.30)');
    neDropGrad.addColorStop(1.0, 'rgba(5, 9, 16, 0)');
    ctx.fillStyle = neDropGrad;
    ctx.fillRect(xStep, yBotNE, xBotNE - xStep + 2, 5.2);

    // (d) 站台墙脚与道床交界处的细碎压边石粒（让压顶石与道床坡脚衔接自然不悬浮）
    for (let i = 0; i < 90; i++) {
        const h1 = platHash(i, 1, 41.2);
        const h2 = platHash(i, 2, 41.2);
        const isNE = i >= 42;
        const gx = isNE
            ? (xStep + 4 + h1 * (xBotNE - xStep - 8))
            : (xBotSW + 6 + h1 * (xStep - xBotSW - 10));
        const gy = (isNE ? yBotNE : yBotSW) + 0.6 + h2 * 2.6;
        const sz = 0.75 + platHash(i, 3, 41.2) * 1.1;
        ctx.fillStyle = (i % 3 === 0) ? 'rgba(36, 44, 54, 0.42)' : 'rgba(18, 24, 32, 0.52)';
        ctx.fillRect(gx, gy, sz * 1.25, sz * 0.85);
    }

    ctx.restore();
}

// =========================================================================
// 1. 台面铺装（莫斯科地铁式中性灰抛光花岗岩：黑/白/灰细密均匀斑点 + 连续柔和石材光泽 + 深一档灰缝）
// =========================================================================
function drawPlatformPavingTiles(ctx) {
    const { yTop, yBotNE, yBotSW, xStep, tileW, tileH } = EAST_STATION_PLATFORM_SPEC;
    const xMin = getStWallSWX(yBotSW) - 2;
    const xMax = getStDockNEX(yBotNE) + 2;

    // 1A. 整体中性灰花岗岩底色渐变（去蓝调，纯正中性建筑石材灰）
    const baseGrad = ctx.createLinearGradient(0, yTop, 0, yBotSW);
    baseGrad.addColorStop(0.00, '#727579');
    baseGrad.addColorStop(0.32, '#6f7276');
    baseGrad.addColorStop(0.72, '#6b6e72');
    baseGrad.addColorStop(1.00, '#66696d');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(xMin, yTop, xMax - xMin, yBotSW - yTop);

    // 1B. 逐砖精细绘制（保持现有 24×16 px 分格，竖缝锁定 xStep = -51.0，横缝锁定 yTop = -69.0）
    const colStart = Math.floor((xMin - xStep) / tileW) - 1;
    const colEnd = Math.ceil((xMax - xStep) / tileW) + 1;
    const rowStart = 0;
    const rowEnd = Math.ceil((yBotSW - yTop) / tileH);
    const grout = 1.05;

    for (let r = rowStart; r < rowEnd; r++) {
        const ty = yTop + r * tileH;
        const th = tileH;
        // 靠北排水带与临轨前缘仅做极轻微同色系深灰区分
        const isServiceRow = (r === 0);
        const isFrontApronRow = (r === 4);

        for (let c = colStart; c <= colEnd; c++) {
            const tx = xStep + c * tileW;
            const tw = tileW;

            // 越过 NE 翼下沿的砖直接跳过
            if (tx >= xStep && ty >= yBotNE) continue;

            const h1 = platHash(c, r, 11.3);
            const h2 = platHash(c, r, 23.7);
            const h3 = platHash(c, r, 37.9);

            // 砖块本体（留 1.05px 深灰接缝）
            const ix = tx + grout * 0.5;
            const iy = ty + grout * 0.5;
            const iw = tw - grout;
            const ih = th - grout;

            // 中性灰单砖批次微差（R≈G≈B，远看均匀干净的中性灰，近看有天然石板切块层次）
            const baseBias = isServiceRow ? -5 : (isFrontApronRow ? -7 : 0);
            const vDelta = (h1 - 0.5) * 9.5 + baseBias;
            const tone = Math.round(112 + vDelta);
            const warmShift = Math.round((h2 - 0.5) * 2.0);
            const rr = tone + warmShift;
            const gg = tone + Math.round(warmShift * 0.5);
            const bb = tone + 1;
            ctx.fillStyle = `rgb(${rr},${gg},${bb})`;
            ctx.fillRect(ix, iy, iw, ih);

            // 单块抛光花岗岩微斜向柔光（增强抛光石材块面反光感）
            const sheen = ctx.createLinearGradient(ix, iy, ix + iw, iy + ih);
            sheen.addColorStop(0.0, `rgba(244, 246, 248, ${(0.065 + h2 * 0.035).toFixed(3)})`);
            sheen.addColorStop(0.48, 'rgba(235, 238, 240, 0.014)');
            sheen.addColorStop(1.0, `rgba(26, 28, 31, ${(0.065 + (1 - h2) * 0.038).toFixed(3)})`);
            ctx.fillStyle = sheen;
            ctx.fillRect(ix, iy, iw, ih);

            // 花岗岩黑、白、灰三色细密均匀斑点（每砖 21 粒，0.55~0.95px 微尺度，远看匀灰、近看可读石材晶体颗粒）
            for (let g = 0; g < 21; g++) {
                // 分层网格抖动采样，保证斑点分布均匀、绝不结团成噪点
                const gxCell = g % 7;
                const gyCell = Math.floor(g / 7);
                const jx = platHash(c * 29 + g * 3, r * 19 + gyCell, 51.1);
                const jy = platHash(c * 17 + gxCell, r * 31 + g * 5, 63.4);
                const gx = ix + 0.9 + ((gxCell + 0.15 + jx * 0.70) / 7.0) * (iw - 1.8);
                const gy = iy + 0.8 + ((gyCell + 0.15 + jy * 0.70) / 3.0) * (ih - 1.6);
                const kind = platHash(c * 11 + g, r * 13 + g, 79.2);
                const sz = 0.56 + platHash(c + g * 7, r * 5, 83.6) * 0.36;

                if (kind < 0.36) {
                    // 黑云母/角闪石细黑斑点
                    ctx.fillStyle = 'rgba(26, 28, 31, 0.30)';
                } else if (kind < 0.68) {
                    // 石英/长石细白亮斑点
                    ctx.fillStyle = 'rgba(236, 238, 241, 0.25)';
                } else {
                    // 中深灰长石矿物斑点
                    ctx.fillStyle = 'rgba(68, 70, 74, 0.28)';
                }
                ctx.fillRect(gx, gy, sz, sz * 0.92);
            }

            // 极淡天然花岗岩矿物微纹（仅约 26% 石板隐现，保持整体匀净）
            if (h3 > 0.74) {
                ctx.strokeStyle = h2 > 0.5 ? 'rgba(226, 228, 232, 0.05)' : 'rgba(42, 44, 48, 0.075)';
                ctx.lineWidth = 0.5;
                ctx.beginPath();
                ctx.moveTo(ix + iw * (0.12 + h1 * 0.24), iy + ih * 0.16);
                ctx.lineTo(ix + iw * (0.56 + h2 * 0.30), iy + ih * 0.84);
                ctx.stroke();
            }

            // 抛光石材倒角微高光（上/左沿）与微暗棱（下/右沿）
            ctx.strokeStyle = 'rgba(236, 238, 242, 0.18)';
            ctx.lineWidth = 0.5;
            ctx.beginPath();
            ctx.moveTo(ix + 0.35, iy + ih - 0.35);
            ctx.lineTo(ix + 0.35, iy + 0.35);
            ctx.lineTo(ix + iw - 0.35, iy + 0.35);
            ctx.stroke();

            ctx.strokeStyle = 'rgba(32, 34, 38, 0.26)';
            ctx.lineWidth = 0.5;
            ctx.beginPath();
            ctx.moveTo(ix + iw - 0.35, iy + 0.35);
            ctx.lineTo(ix + iw - 0.35, iy + ih - 0.35);
            ctx.lineTo(ix + 0.35, iy + ih - 0.35);
            ctx.stroke();
        }
    }

    // 1B2. 全台面抛光花岗岩连续柔和光泽带（模拟车站顶灯在抛光石材台面形成的连续柔和反光，无硬边）
    const polishBand1 = ctx.createLinearGradient(0, yTop, 0, yBotSW);
    polishBand1.addColorStop(0.00, 'rgba(248, 250, 252, 0.00)');
    polishBand1.addColorStop(0.18, 'rgba(248, 250, 252, 0.09)');
    polishBand1.addColorStop(0.36, 'rgba(245, 247, 250, 0.03)');
    polishBand1.addColorStop(0.56, 'rgba(248, 250, 252, 0.105)');
    polishBand1.addColorStop(0.76, 'rgba(242, 244, 248, 0.025)');
    polishBand1.addColorStop(1.00, 'rgba(20, 22, 26, 0.04)');
    ctx.fillStyle = polishBand1;
    ctx.fillRect(xMin, yTop, xMax - xMin, yBotSW - yTop);

    // 沿站台长向轻柔起伏的连续抛光高光涟漪（让长条灰花岗岩台面读出温润石材镜面感）
    const polishLong = ctx.createLinearGradient(xMin, yTop, xMax, yBotSW);
    polishLong.addColorStop(0.00, 'rgba(245, 247, 250, 0.02)');
    polishLong.addColorStop(0.16, 'rgba(250, 251, 253, 0.085)');
    polishLong.addColorStop(0.34, 'rgba(240, 242, 245, 0.01)');
    polishLong.addColorStop(0.52, 'rgba(250, 251, 253, 0.08)');
    polishLong.addColorStop(0.72, 'rgba(240, 242, 245, 0.015)');
    polishLong.addColorStop(0.88, 'rgba(250, 251, 253, 0.075)');
    polishLong.addColorStop(1.00, 'rgba(240, 242, 245, 0.015)');
    ctx.fillStyle = polishLong;
    ctx.fillRect(xMin, yTop, xMax - xMin, yBotSW - yTop);

    // 1C. 统一清晰勾勒比台面深一档的中性深灰接缝网格
    ctx.strokeStyle = 'rgba(42, 44, 48, 0.78)';
    ctx.lineWidth = grout;
    for (let c = colStart; c <= colEnd; c++) {
        const x = xStep + c * tileW;
        const yEnd = x >= xStep ? yBotNE : yBotSW;
        ctx.beginPath();
        ctx.moveTo(x, yTop);
        ctx.lineTo(x, yEnd);
        ctx.stroke();
    }
    for (let r = 1; r < rowEnd; r++) {
        const y = yTop + r * tileH;
        const xEnd = y > yBotNE ? xStep : xMax;
        ctx.beginPath();
        ctx.moveTo(xMin, y);
        ctx.lineTo(xEnd, y);
        ctx.stroke();
    }

    // 1D. 站台门预留门坎带（SW 临轨 y = -4.5 .. +4.4，略深一档中性细磨灰花岗岩板，与深黑台缘自然过渡）
    const apronGrad = ctx.createLinearGradient(0, -5.0, 0, 4.4);
    apronGrad.addColorStop(0.0, '#55585c');
    apronGrad.addColorStop(0.5, '#5c5f64');
    apronGrad.addColorStop(1.0, '#4f5256');
    ctx.fillStyle = apronGrad;
    ctx.fillRect(xMin, -5.0, xStep - xMin - 5.6, 9.4);
    // 门坎带细颗粒花岗岩点缀
    for (let c = colStart; c <= 0; c++) {
        const x = xStep + c * tileW;
        if (x > xStep - 5.6) continue;
        for (let g = 0; g < 8; g++) {
            const gx = x + 1.5 + platHash(c * 17 + g, 901, 13.1) * (tileW - 3.0);
            const gy = -4.2 + platHash(c * 13 + g, 907, 19.7) * 7.8;
            if (gx >= xStep - 5.8) continue;
            const kind = platHash(c + g, 911, 29.3);
            ctx.fillStyle = kind < 0.45 ? 'rgba(24, 26, 29, 0.28)' : 'rgba(220, 223, 228, 0.20)';
            ctx.fillRect(gx, gy, 0.65, 0.60);
        }
    }
    // 门坎带分块缝（与上方 24px 砖缝严格对齐）
    ctx.strokeStyle = 'rgba(34, 36, 40, 0.72)';
    ctx.lineWidth = 0.9;
    for (let c = colStart; c <= 0; c++) {
        const x = xStep + c * tileW;
        if (x > xStep - 5.6) continue;
        ctx.beginPath();
        ctx.moveTo(x, -5.0);
        ctx.lineTo(x, 4.4);
        ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(218, 222, 228, 0.18)';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.moveTo(xMin, -4.6);
    ctx.lineTo(xStep - 5.6, -4.6);
    ctx.stroke();

    // 站台门预留基座微弱接地检修暗线（位于蓝色站台门占位范围下，待后续实装门体）
    EAST_STATION_PLATFORM_SPEC.doorPlaceholders.forEach((dp) => {
        ctx.strokeStyle = 'rgba(26, 28, 32, 0.46)';
        ctx.lineWidth = 0.65;
        ctx.strokeRect(dp.x0 + 1.0, dp.y0 + 0.8, (dp.x1 - dp.x0) - 2.0, 7.6);
    });

    // 1E. 绿色控制台占位下方基础检修暗缝（保留干净完整灰花岗岩，仅以极克制嵌入边框提示承台位）
    const cf = EAST_STATION_PLATFORM_SPEC.consoleFootprint;
    ctx.strokeStyle = 'rgba(34, 36, 40, 0.36)';
    ctx.lineWidth = 0.7;
    ctx.strokeRect(cf.x + 1.5, yTop + 2.5, cf.w - 3.0, (cf.y + cf.h) - (yTop + 2.5) - 1.5);
}

// =========================================================================
// 2. 台缘（深灰近黑辉长岩/黑花岗岩石材收边，与灰花岗岩台面形成明确明暗分界）
// =========================================================================
function drawPlatformCoping(ctx) {
    const { yTop, yBotNE, yBotSW, xStep } = EAST_STATION_PLATFORM_SPEC;
    const xBotNE = getStDockNEX(yBotNE) - 3.0;
    const xBotSW = getStWallSWX(yBotSW);

    const copingW_SW = 6.1;  // y = +4.4 .. +10.5
    const copingW_NE = 5.7;  // y = -35.2 .. -29.5
    const copingW_ST = 5.6;  // x = -56.6 .. -51.0

    // --- 2A. SW 主登车段深灰近黑台缘石 (xBotSW .. xStep, y = +4.4 .. +10.5) ---
    const ySW0 = yBotSW - copingW_SW;
    const swCopGrad = ctx.createLinearGradient(0, ySW0, 0, yBotSW);
    swCopGrad.addColorStop(0.00, '#2a2d31');
    swCopGrad.addColorStop(0.28, '#2f3237');
    swCopGrad.addColorStop(0.72, '#24272b');
    swCopGrad.addColorStop(0.90, '#191b1f');
    swCopGrad.addColorStop(1.00, '#101215');
    ctx.fillStyle = swCopGrad;
    ctx.fillRect(xBotSW - 2, ySW0, (xStep - xBotSW) + 2, copingW_SW);

    // SW 压顶石分块拼缝（18px 标准深石块，带微弱黑花岗岩晶粒与石块明暗差）
    const slabLen = 18.0;
    for (let sx = xStep - slabLen; sx > xBotSW - slabLen; sx -= slabLen) {
        const h = platHash(Math.round(sx), 101, 5.5);
        ctx.fillStyle = h > 0.5
            ? `rgba(180, 186, 194, ${(0.025 + (h - 0.5) * 0.045).toFixed(3)})`
            : `rgba(6, 7, 9, ${(0.05 + (0.5 - h) * 0.07).toFixed(3)})`;
        ctx.fillRect(sx + 0.5, ySW0 + 0.4, slabLen - 1.0, copingW_SW - 1.4);

        // 深石内部克制微细矿物点
        for (let g = 0; g < 4; g++) {
            const gx = sx + 1.8 + platHash(Math.round(sx) + g, 109, 3.3) * (slabLen - 3.6);
            const gy = ySW0 + 0.9 + platHash(Math.round(sx) + g, 113, 6.7) * (copingW_SW - 2.3);
            ctx.fillStyle = (g % 2 === 0) ? 'rgba(130, 134, 140, 0.14)' : 'rgba(8, 9, 11, 0.28)';
            ctx.fillRect(gx, gy, 0.65, 0.55);
        }

        // 块间深砂浆缝
        ctx.strokeStyle = 'rgba(8, 9, 11, 0.84)';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(sx, ySW0);
        ctx.lineTo(sx, yBotSW);
        ctx.stroke();

        // 缝右微弱石材抛光棱线
        ctx.strokeStyle = 'rgba(176, 182, 190, 0.14)';
        ctx.lineWidth = 0.45;
        ctx.beginPath();
        ctx.moveTo(sx + 0.75, ySW0 + 0.4);
        ctx.lineTo(sx + 0.75, yBotSW - 1.3);
        ctx.stroke();
    }

    // SW 临轨防滑刻槽（3 道平行细槽）
    [yBotSW - 3.6, yBotSW - 2.5, yBotSW - 1.5].forEach((gy) => {
        ctx.strokeStyle = 'rgba(6, 7, 9, 0.58)';
        ctx.lineWidth = 0.45;
        ctx.beginPath();
        ctx.moveTo(xBotSW, gy);
        ctx.lineTo(xStep - 1.2, gy);
        ctx.stroke();
    });

    // --- 2B. NE 支线侧深灰近黑台缘石 (xStep .. xBotNE, y = -35.2 .. -29.5) ---
    const yNE0 = yBotNE - copingW_NE;
    const neCopGrad = ctx.createLinearGradient(0, yNE0, 0, yBotNE);
    neCopGrad.addColorStop(0.00, '#292c30');
    neCopGrad.addColorStop(0.30, '#2e3136');
    neCopGrad.addColorStop(0.74, '#23262a');
    neCopGrad.addColorStop(0.90, '#181a1e');
    neCopGrad.addColorStop(1.00, '#0f1114');
    ctx.fillStyle = neCopGrad;
    ctx.fillRect(xStep - copingW_ST, yNE0, (xBotNE - xStep) + copingW_ST + 2, copingW_NE);

    for (let sx = xStep; sx < xBotNE + slabLen; sx += slabLen) {
        const h = platHash(Math.round(sx), 202, 7.3);
        ctx.fillStyle = h > 0.5
            ? `rgba(180, 186, 194, ${(0.025 + (h - 0.5) * 0.045).toFixed(3)})`
            : `rgba(6, 7, 9, ${(0.05 + (0.5 - h) * 0.07).toFixed(3)})`;
        ctx.fillRect(sx + 0.5, yNE0 + 0.4, slabLen - 1.0, copingW_NE - 1.4);

        for (let g = 0; g < 4; g++) {
            const gx = sx + 1.8 + platHash(Math.round(sx) + g, 211, 4.1) * (slabLen - 3.6);
            const gy = yNE0 + 0.9 + platHash(Math.round(sx) + g, 223, 8.3) * (copingW_NE - 2.3);
            ctx.fillStyle = (g % 2 === 0) ? 'rgba(130, 134, 140, 0.14)' : 'rgba(8, 9, 11, 0.28)';
            ctx.fillRect(gx, gy, 0.65, 0.55);
        }

        ctx.strokeStyle = 'rgba(8, 9, 11, 0.84)';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(sx, yNE0);
        ctx.lineTo(sx, yBotNE);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(176, 182, 190, 0.13)';
        ctx.lineWidth = 0.45;
        ctx.beginPath();
        ctx.moveTo(sx + 0.75, yNE0 + 0.4);
        ctx.lineTo(sx + 0.75, yBotNE - 1.3);
        ctx.stroke();
    }

    // NE 临轨防滑刻槽（3 道平行细槽）
    [yBotNE - 3.4, yBotNE - 2.35, yBotNE - 1.4].forEach((gy) => {
        ctx.strokeStyle = 'rgba(6, 7, 9, 0.58)';
        ctx.lineWidth = 0.45;
        ctx.beginPath();
        ctx.moveTo(xStep - 0.5, gy);
        ctx.lineTo(xBotNE, gy);
        ctx.stroke();
    });

    // --- 2C. 折退角竖向深灰近黑台缘石 (x = -56.6 .. -51.0, y = -29.5 .. +10.5) ---
    const xST0 = xStep - copingW_ST;
    const stCopGrad = ctx.createLinearGradient(xST0, 0, xStep, 0);
    stCopGrad.addColorStop(0.00, '#292c30');
    stCopGrad.addColorStop(0.32, '#2e3136');
    stCopGrad.addColorStop(0.75, '#222529');
    stCopGrad.addColorStop(0.90, '#181a1d');
    stCopGrad.addColorStop(1.00, '#0f1114');
    ctx.fillStyle = stCopGrad;
    ctx.fillRect(xST0, yBotNE, copingW_ST, yBotSW - yBotNE);

    // 竖向块间深缝
    for (let sy = yBotNE + 10.0; sy < yBotSW - 4.0; sy += 10.0) {
        ctx.strokeStyle = 'rgba(8, 9, 11, 0.82)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(xST0, sy);
        ctx.lineTo(xStep, sy);
        ctx.stroke();
    }
    // 竖向防滑槽
    [xStep - 3.3, xStep - 2.2, xStep - 1.3].forEach((gx) => {
        ctx.strokeStyle = 'rgba(6, 7, 9, 0.56)';
        ctx.lineWidth = 0.42;
        ctx.beginPath();
        ctx.moveTo(gx, yBotNE + 0.5);
        ctx.lineTo(gx, yBotSW - 1.2);
        ctx.stroke();
    });

    // 两处 90° 转角压顶石斜接缝（内折角 (-51, -29.5) 与外阳角 (-51, +10.5)）
    ctx.strokeStyle = 'rgba(7, 8, 10, 0.88)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(xST0, yNE0);
    ctx.lineTo(xStep, yBotNE);
    ctx.moveTo(xST0, ySW0);
    ctx.lineTo(xStep, yBotSW);
    ctx.stroke();

    // --- 2D. 压顶石内侧咬口深缝 + 临轨外沿倒角微高光与高差深边 ---
    // 内侧收口缝（与浅灰花岗岩台面形成利落的明暗分界线）
    ctx.strokeStyle = 'rgba(10, 11, 14, 0.88)';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(xBotSW, ySW0);
    ctx.lineTo(xST0, ySW0);
    ctx.lineTo(xST0, yNE0);
    ctx.lineTo(xBotNE, yNE0);
    ctx.stroke();

    // 内侧微高光
    ctx.strokeStyle = 'rgba(176, 180, 186, 0.16)';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.moveTo(xBotSW, ySW0 + 0.65);
    ctx.lineTo(xST0 + 0.65, ySW0 + 0.65);
    ctx.lineTo(xST0 + 0.65, yNE0 + 0.65);
    ctx.lineTo(xBotNE, yNE0 + 0.65);
    ctx.stroke();

    // 临轨前沿抛光倒角亮棱（深石边缘受光高差锚点）
    ctx.strokeStyle = 'rgba(182, 188, 194, 0.28)';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(xBotSW, yBotSW - 1.0);
    ctx.lineTo(xStep - 1.0, yBotSW - 1.0);
    ctx.lineTo(xStep - 1.0, yBotNE - 1.0);
    ctx.lineTo(xBotNE, yBotNE - 1.0);
    ctx.stroke();

    // 临轨最外缘深色垂壁收口线（与外部高差落影严丝合缝）
    ctx.strokeStyle = '#0b0c0e';
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    ctx.moveTo(xBotSW, yBotSW - 0.25);
    ctx.lineTo(xStep - 0.25, yBotSW - 0.25);
    ctx.lineTo(xStep - 0.25, yBotNE - 0.25);
    ctx.lineTo(xBotNE, yBotNE - 0.25);
    ctx.stroke();

    // 站台边缘细金属防撞护角条（中性深钢灰）
    ctx.fillStyle = '#4c5056';
    ctx.fillRect(xStep - 2.6, yBotSW - 2.6, 2.2, 2.2);
    ctx.strokeStyle = '#0d0e11';
    ctx.lineWidth = 0.5;
    ctx.strokeRect(xStep - 2.6, yBotSW - 2.6, 2.2, 2.2);

    // 避免未使用变量告警
    void yTop;
}

// =========================================================================
// 3. 安全线与警示带（真实站台成套配置：外侧黄色凸点盲道警示带 + 内侧连续安全黄线）
//    - SW 段：警示带 y = -9.9..-5.3 (紧贴门槽北缘 y=-4.5 而不被站台门遮挡)，安全线 y = -13.1..-10.7
//    - 折退竖段：x = -61.5..-56.9 警示带，x = -64.7..-62.3 安全线（90° 连续转折）
//    - NE 段：警示带 y = -40.1..-35.5，安全线 y = -43.3..-40.9（严避绿色控制台底缘 y=-50.0）
// =========================================================================
function drawTactileBandSegment(ctx, x0, y0, x1, y1, horizontal) {
    const bandW = 4.6;
    const tileStep = 8.0;

    if (horizontal) {
        const yTop = y0;
        const len = x1 - x0;
        // 警示带中性深灰底槽衬边（在灰花岗岩上利落收边）
        ctx.fillStyle = 'rgba(26, 28, 32, 0.76)';
        ctx.fillRect(x0, yTop - 0.45, len, bandW + 0.9);

        // 警示带主底色（与灰花岗岩拉开鲜明对比的轨交警示黄）
        const tg = ctx.createLinearGradient(0, yTop, 0, yTop + bandW);
        tg.addColorStop(0.0, '#daa81b');
        tg.addColorStop(0.5, '#cb9914');
        tg.addColorStop(1.0, '#b1820f');
        ctx.fillStyle = tg;
        ctx.fillRect(x0, yTop, len, bandW);

        // 盲道块分块缝（每 8px 一块）
        ctx.strokeStyle = 'rgba(54, 38, 6, 0.54)';
        ctx.lineWidth = 0.5;
        for (let bx = Math.ceil(x0 / tileStep) * tileStep; bx < x1; bx += tileStep) {
            ctx.beginPath();
            ctx.moveTo(bx, yTop);
            ctx.lineTo(bx, yTop + bandW);
            ctx.stroke();
        }

        // 2 排整齐凸点盲道圆点（带微小受光高光与下暗影，平视清晰可读）
        const dotPitch = 2.0;
        const rows = [yTop + 1.35, yTop + 3.25];
        for (let dx = Math.ceil(x0 / dotPitch) * dotPitch + 0.5; dx < x1 - 0.6; dx += dotPitch) {
            for (let ri = 0; ri < rows.length; ri++) {
                const dy = rows[ri];
                ctx.fillStyle = 'rgba(62, 42, 6, 0.58)';
                ctx.beginPath();
                ctx.arc(dx + 0.2, dy + 0.24, 0.52, 0, Math.PI * 2);
                ctx.fill();

                ctx.fillStyle = '#f2cb44';
                ctx.beginPath();
                ctx.arc(dx, dy, 0.46, 0, Math.PI * 2);
                ctx.fill();
            }
        }
    } else {
        const xLeft = x0;
        const len = y1 - y0;
        ctx.fillStyle = 'rgba(26, 28, 32, 0.76)';
        ctx.fillRect(xLeft - 0.45, y0, bandW + 0.9, len);

        const tg = ctx.createLinearGradient(xLeft, 0, xLeft + bandW, 0);
        tg.addColorStop(0.0, '#daa81b');
        tg.addColorStop(0.5, '#cb9914');
        tg.addColorStop(1.0, '#b1820f');
        ctx.fillStyle = tg;
        ctx.fillRect(xLeft, y0, bandW, len);

        ctx.strokeStyle = 'rgba(54, 38, 6, 0.54)';
        ctx.lineWidth = 0.5;
        for (let by = Math.ceil(y0 / tileStep) * tileStep; by < y1; by += tileStep) {
            ctx.beginPath();
            ctx.moveTo(xLeft, by);
            ctx.lineTo(xLeft + bandW, by);
            ctx.stroke();
        }

        const dotPitch = 2.0;
        const cols = [xLeft + 1.35, xLeft + 3.25];
        for (let dy = Math.ceil(y0 / dotPitch) * dotPitch + 0.5; dy < y1 - 0.6; dy += dotPitch) {
            for (let ci = 0; ci < cols.length; ci++) {
                const dx = cols[ci];
                ctx.fillStyle = 'rgba(62, 42, 6, 0.58)';
                ctx.beginPath();
                ctx.arc(dx + 0.2, dy + 0.24, 0.52, 0, Math.PI * 2);
                ctx.fill();

                ctx.fillStyle = '#f2cb44';
                ctx.beginPath();
                ctx.arc(dx, dy, 0.46, 0, Math.PI * 2);
                ctx.fill();
            }
        }
    }
}

function drawSafetyLineAndTactileStrip(ctx) {
    const { yBotNE, xStep } = EAST_STATION_PLATFORM_SPEC;
    const xBotNE = getStDockNEX(yBotNE) - 3.0;
    const xBotSW = getStWallSWX(-7.5);

    const tacY_SW = -9.9;   // -9.9 .. -5.3 (宽 4.6)
    const tacY_NE = -40.1;  // -40.1 .. -35.5 (宽 4.6)
    const tacX_ST = -61.5;  // -61.5 .. -56.9 (宽 4.6)

    // 3A. 三段连续凸点盲道警示带（SW 水平 + 折角竖向 + NE 水平）
    drawTactileBandSegment(ctx, xBotSW - 4, tacY_SW, tacX_ST + 4.6, tacY_SW, true);
    drawTactileBandSegment(ctx, tacX_ST, tacY_NE, tacX_ST, tacY_SW + 4.6, false);
    drawTactileBandSegment(ctx, tacX_ST, tacY_NE, xBotNE + 2, tacY_NE, true);

    // 两个转角盲道方砖角点清理（避免重叠杂点）
    [
        [tacX_ST, tacY_SW],
        [tacX_ST, tacY_NE],
    ].forEach(([cx, cy]) => {
        ctx.fillStyle = '#cb9914';
        ctx.fillRect(cx + 0.2, cy + 0.2, 4.2, 4.2);
        ctx.strokeStyle = 'rgba(54, 38, 6, 0.58)';
        ctx.lineWidth = 0.5;
        ctx.strokeRect(cx + 0.2, cy + 0.2, 4.2, 4.2);
        [1.35, 3.25].forEach((ox) => {
            [1.35, 3.25].forEach((oy) => {
                ctx.fillStyle = 'rgba(62, 42, 6, 0.58)';
                ctx.beginPath();
                ctx.arc(cx + ox + 0.18, cy + oy + 0.2, 0.48, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#f2cb44';
                ctx.beginPath();
                ctx.arc(cx + ox, cy + oy, 0.43, 0, Math.PI * 2);
                ctx.fill();
            });
        });
    });

    // 3B. 成套连续黄色安全线（真实站台安全黄饱和度，在中性灰花岗岩台面上醒目利落）
    const safeY_SW = -11.9; // 中心线 (-13.0 .. -10.8)
    const safeY_NE = -42.1; // 中心线 (-43.2 .. -41.0)
    const safeX_ST = -63.5; // 中心线 (-64.6 .. -62.4)
    const xSafeSW = getStWallSWX(safeY_SW) - 2;
    const xSafeNE = getStDockNEX(safeY_NE) - 1;

    ctx.save();
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'miter';

    // 安全线中性深灰边缘衬底（拉清灰台面与黄漆边界）
    ctx.strokeStyle = 'rgba(26, 28, 32, 0.64)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(xSafeSW, safeY_SW);
    ctx.lineTo(safeX_ST, safeY_SW);
    ctx.lineTo(safeX_ST, safeY_NE);
    ctx.lineTo(xSafeNE, safeY_NE);
    ctx.stroke();

    // 安全线主体：真实轨交安全黄（饱而不荧光）
    ctx.strokeStyle = '#eab91e';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(xSafeSW, safeY_SW);
    ctx.lineTo(safeX_ST, safeY_SW);
    ctx.lineTo(safeX_ST, safeY_NE);
    ctx.lineTo(xSafeNE, safeY_NE);
    ctx.stroke();

    // 安全线上沿微弱漆面受光亮线
    ctx.strokeStyle = 'rgba(255, 242, 178, 0.34)';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.moveTo(xSafeSW, safeY_SW - 0.65);
    ctx.lineTo(safeX_ST - 0.65, safeY_SW - 0.65);
    ctx.lineTo(safeX_ST - 0.65, safeY_NE - 0.65);
    ctx.lineTo(xSafeNE, safeY_NE - 0.65);
    ctx.stroke();

    // 3C. 登车门正前方安全线与警示带的极轻微踩踏微磨（中性灰系，保持完整不破损）
    [-442.0, -232.0].forEach((gx, idx) => {
        for (let k = 0; k < 6; k++) {
            const ox = gx + (platHash(idx, k, 91.3) - 0.5) * 44.0;
            const oy = safeY_SW + (platHash(idx, k, 97.1) - 0.5) * 4.8;
            drawSoftRadial(
                ctx,
                ox,
                oy,
                2.8 + platHash(idx, k, 103.7) * 2.6,
                1.1 + platHash(idx, k, 109.1) * 0.9,
                0.08,
                'rgba(96, 99, 103, 0.22)',
                'rgba(96, 99, 103, 0.08)',
                'rgba(96, 99, 103, 0)'
            );
        }
    });

    ctx.restore();
    void xStep;
}

// =========================================================================
// 4. 排水系统（低处北侧连续线性缝隙排水沟 + 关键低点方形铸铁地漏）
// =========================================================================
function drawLinearDrainSegment(ctx, x0, x1, yCenter) {
    const chH = 3.6;
    const y0 = yCenter - chH * 0.5;
    const len = x1 - x0;
    if (len < 4) return;

    // 排水沟两侧拉丝金属嵌边护框（中性钢灰）
    ctx.fillStyle = '#5c6066';
    ctx.fillRect(x0 - 0.6, y0 - 0.65, len + 1.2, chH + 1.3);
    ctx.strokeStyle = 'rgba(20, 22, 26, 0.86)';
    ctx.lineWidth = 0.65;
    ctx.strokeRect(x0 - 0.6, y0 - 0.65, len + 1.2, chH + 1.3);

    // 深色内槽底（水沟阴影深度）
    ctx.fillStyle = '#141619';
    ctx.fillRect(x0, y0, len, chH);

    // 铸铁/镀锌钢格栅横肋（每 2.4px 一道清晰金属栅条）
    ctx.fillStyle = '#42454a';
    for (let gx = x0 + 1.4; gx < x1 - 1.0; gx += 2.4) {
        ctx.fillRect(gx, y0 + 0.25, 0.95, chH - 0.5);
        ctx.fillStyle = 'rgba(218, 222, 228, 0.24)';
        ctx.fillRect(gx, y0 + 0.25, 0.35, chH - 0.5);
        ctx.fillStyle = '#42454a';
    }

    // 中心纵向承重加强筋
    ctx.fillStyle = '#54585e';
    ctx.fillRect(x0, yCenter - 0.32, len, 0.64);

    // 盖板分段检修缝与四角内六角紧固螺栓（每 36px 一节）
    for (let sx = x0 + 36.0; sx < x1 - 6.0; sx += 36.0) {
        ctx.fillStyle = '#202226';
        ctx.fillRect(sx - 0.45, y0 - 0.4, 0.9, chH + 0.8);
        [-1.3, 1.3].forEach((bx) => {
            [-1.1, 1.1].forEach((by) => {
                ctx.fillStyle = '#8b8f95';
                ctx.beginPath();
                ctx.arc(sx + bx, yCenter + by, 0.38, 0, Math.PI * 2);
                ctx.fill();
            });
        });
    }
}

function drawFloorDrainSump(ctx, cx, cy, w = 8.4, h = 6.2) {
    const x0 = cx - w * 0.5;
    const y0 = cy - h * 0.5;

    // 极轻周边中性灰湿润收敛圈
    drawSoftRadial(
        ctx,
        cx,
        cy,
        w * 0.95,
        h * 0.95,
        0,
        'rgba(30, 32, 36, 0.22)',
        'rgba(34, 36, 40, 0.08)',
        'rgba(34, 36, 40, 0)'
    );

    // 深灰金属/铸铁外框
    ctx.fillStyle = '#55595f';
    ctx.fillRect(x0 - 0.7, y0 - 0.7, w + 1.4, h + 1.4);
    ctx.strokeStyle = '#141619';
    ctx.lineWidth = 0.7;
    ctx.strokeRect(x0 - 0.7, y0 - 0.7, w + 1.4, h + 1.4);

    // 集水井深底
    ctx.fillStyle = '#121417';
    ctx.fillRect(x0, y0, w, h);

    // 平行铸铁格栅条
    const slots = 5;
    const step = w / slots;
    for (let i = 1; i < slots; i++) {
        const sx = x0 + i * step - 0.42;
        ctx.fillStyle = '#404348';
        ctx.fillRect(sx, y0 + 0.35, 0.88, h - 0.7);
        ctx.fillStyle = 'rgba(218, 222, 228, 0.22)';
        ctx.fillRect(sx, y0 + 0.35, 0.28, h - 0.7);
    }
    // 中央横向连筋
    ctx.fillStyle = '#52565c';
    ctx.fillRect(x0 + 0.3, cy - 0.38, w - 0.6, 0.76);

    // 四角紧固螺钉
    [x0 + 0.15, x0 + w - 0.15].forEach((bx) => {
        [y0 + 0.15, y0 + h - 0.15].forEach((by) => {
            ctx.fillStyle = '#8d9197';
            ctx.beginPath();
            ctx.arc(bx, by, 0.42, 0, Math.PI * 2);
            ctx.fill();
        });
    });
}

function drawPlatformDrainage(ctx) {
    const { yTop } = EAST_STATION_PLATFORM_SPEC;
    const yDrain = yTop + 4.4; // y = -64.6，位于站台低处北侧，严格避开绿色控制台 (x=-68..+92)

    // 4A. 西段线性排水沟（SW 墙内侧起至绿色控制台西缘外 6px）
    const xWestStart = getStWallSWX(yDrain) + 9.0;
    drawLinearDrainSegment(ctx, xWestStart, -74.0, yDrain);

    // 4B. 东段线性排水沟（绿色控制台东缘外 6px 起至 NE 干船坞收边内侧，绕让圆形主控室正切点保持清晰连续）
    const xEastEnd = getStDockNEX(yDrain) - 11.0;
    drawLinearDrainSegment(ctx, 98.0, xEastEnd, yDrain);

    // 4C. 关键低点方形铸铁地漏（SW 临轨门廊低点 + 折退角积水易汇点 + NE 支线侧防雪水地漏，避开伸缩缝）
    drawFloorDrainSump(ctx, -552.0, -0.4, 7.6, 5.0);
    drawFloorDrainSump(ctx, -328.0, -0.4, 8.0, 5.0);
    drawFloorDrainSump(ctx, -132.0, -0.4, 7.6, 5.0);
    // 折退内角集水地漏（紧邻支线端头雪水方向）
    drawFloorDrainSump(ctx, -69.5, -24.0, 7.8, 6.4);
    // NE 支线侧辅助地漏（位于主排水沟与安全线之间低点）
    drawFloorDrainSump(ctx, 178.0, -56.0, 7.6, 5.6);
    drawFloorDrainSump(ctx, 412.0, -56.0, 7.6, 5.6);
}

// =========================================================================
// 5. 伸缩缝（沿站台长向每 6 砖 = 144px 分段，严格对齐铺装竖缝与折退角 x = -51.0）
// =========================================================================
function drawExpansionJoints(ctx) {
    const { yTop, yBotNE, yBotSW, xStep, tileW } = EAST_STATION_PLATFORM_SPEC;
    const stepX = tileW * 6; // 144.0px（与铺装 24px 竖缝 100% 严丝合缝）
    const jointXs = [
        xStep - stepX * 3, // -483.0
        xStep - stepX * 2, // -339.0
        xStep - stepX * 1, // -195.0
        xStep,             // -51.0（结构折退内角主变形缝）
        xStep + stepX * 1, // +93.0（紧贴绿色控制台东侧，完全不遮挡）
        xStep + stepX * 2, // +237.0
        xStep + stepX * 3, // +381.0
    ];

    jointXs.forEach((jx) => {
        const yEnd = (jx > xStep + 0.1) ? yBotNE : yBotSW;
        const isStepJoint = Math.abs(jx - xStep) < 0.5;
        // 折退角处的变形缝沿折角上方主段贯通至 y = -29.5（下方已是临轨外边）
        const yBottom = isStepJoint ? yBotNE : yEnd;

        // 1) 双侧拉丝不锈钢/铝合金护角压条（真实中性金属色）
        ctx.fillStyle = '#84888e';
        ctx.fillRect(jx - 1.65, yTop, 0.95, yBottom - yTop);
        ctx.fillRect(jx + 0.70, yTop, 0.95, yBottom - yTop);

        // 护角受光亮边
        ctx.fillStyle = 'rgba(240, 242, 246, 0.36)';
        ctx.fillRect(jx - 1.60, yTop, 0.35, yBottom - yTop);
        ctx.fillRect(jx + 0.75, yTop, 0.35, yBottom - yTop);

        // 2) 中央深黑 EPDM 弹性止水橡胶条（1.4px 宽）
        ctx.fillStyle = '#181a1d';
        ctx.fillRect(jx - 0.70, yTop, 1.40, yBottom - yTop);
        // 橡胶条中央微凸折肋
        ctx.fillStyle = 'rgba(78, 81, 86, 0.34)';
        ctx.fillRect(jx - 0.18, yTop, 0.36, yBottom - yTop);

        // 3) 压条两侧外嵌细阴影线
        ctx.strokeStyle = 'rgba(20, 22, 25, 0.58)';
        ctx.lineWidth = 0.45;
        ctx.beginPath();
        ctx.moveTo(jx - 1.75, yTop);
        ctx.lineTo(jx - 1.75, yBottom);
        ctx.moveTo(jx + 1.75, yTop);
        ctx.lineTo(jx + 1.75, yBottom);
        ctx.stroke();

        // 4) 沿压条均匀排布的沉头固定铆钉（每 11px 一对）
        for (let ry = yTop + 6.0; ry < yBottom - 4.0; ry += 11.0) {
            ctx.fillStyle = '#2a2d31';
            ctx.beginPath();
            ctx.arc(jx - 1.18, ry, 0.32, 0, Math.PI * 2);
            ctx.arc(jx + 1.18, ry, 0.32, 0, Math.PI * 2);
            ctx.fill();
        }
    });
}

// =========================================================================
// 6. 登车标记与地面标识（对齐车厢登车门与预留站台门位，仅用世界内代号与功能标识）
// =========================================================================
function drawChevronArrow(ctx, cx, cy, size, dirY, color, shadowColor = 'rgba(20, 22, 26, 0.48)') {
    // dirY = +1 指向南侧列车（登车），dirY = -1 指向北侧台面（下车留空）
    ctx.save();
    ctx.translate(cx, cy);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (shadowColor) {
        ctx.strokeStyle = shadowColor;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(-size, -size * 0.48 * dirY + 0.3);
        ctx.lineTo(0, size * 0.52 * dirY + 0.3);
        ctx.lineTo(size, -size * 0.48 * dirY + 0.3);
        ctx.stroke();
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.45;
    ctx.beginPath();
    ctx.moveTo(-size, -size * 0.48 * dirY);
    ctx.lineTo(0, size * 0.52 * dirY);
    ctx.lineTo(size, -size * 0.48 * dirY);
    ctx.stroke();
    ctx.restore();
}

function drawBoardingQueueZone(ctx, opts) {
    const {
        cx,
        yBot = -15.4,
        w = 78.0,
        h = 26.5,
        gateCode,
        carCode,
        seed = 1,
        dualDoorOffsets = null,
    } = opts;
    const x0 = cx - w * 0.5;
    const y0 = yBot - h;

    ctx.save();

    // 1) 候车区微深中性灰涂装底框（在灰花岗岩上拉开候车区界，仍清晰透出石材与砖缝）
    ctx.fillStyle = 'rgba(28, 30, 34, 0.14)';
    ctx.fillRect(x0, y0, w, h);

    // 2) 外框标线（深石墨灰边框 + 四角醒目安全黄折角）
    ctx.strokeStyle = 'rgba(30, 32, 36, 0.74)';
    ctx.lineWidth = 1.1;
    ctx.strokeRect(x0, y0, w, h);

    // 四角 L 型加粗定位折角（深底衬 + 安全黄）
    const cl = 5.5;
    ctx.strokeStyle = 'rgba(26, 28, 32, 0.70)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x0, y0 + cl); ctx.lineTo(x0, y0); ctx.lineTo(x0 + cl, y0);
    ctx.moveTo(x0 + w - cl, y0); ctx.lineTo(x0 + w, y0); ctx.lineTo(x0 + w, y0 + cl);
    ctx.moveTo(x0, yBot - cl); ctx.lineTo(x0, yBot); ctx.lineTo(x0 + cl, yBot);
    ctx.moveTo(x0 + w - cl, yBot); ctx.lineTo(x0 + w, yBot); ctx.lineTo(x0 + w, yBot - cl);
    ctx.stroke();

    ctx.strokeStyle = '#ebb91e';
    ctx.lineWidth = 1.45;
    ctx.beginPath();
    ctx.moveTo(x0, y0 + cl); ctx.lineTo(x0, y0); ctx.lineTo(x0 + cl, y0);
    ctx.moveTo(x0 + w - cl, y0); ctx.lineTo(x0 + w, y0); ctx.lineTo(x0 + w, y0 + cl);
    ctx.moveTo(x0, yBot - cl); ctx.lineTo(x0, yBot); ctx.lineTo(x0 + cl, yBot);
    ctx.moveTo(x0 + w - cl, yBot); ctx.lineTo(x0 + w, yBot); ctx.lineTo(x0 + w, yBot - cl);
    ctx.stroke();

    // 3) 内部三分流通道：中央下车让行道（宽 24px） + 两侧登车排队通道
    const midHalfW = 13.0;
    // 中央让行通道暖黄半透区 + 深黄虚线
    ctx.fillStyle = 'rgba(226, 174, 24, 0.16)';
    ctx.fillRect(cx - midHalfW, y0 + 8.0, midHalfW * 2, h - 8.0);
    ctx.strokeStyle = 'rgba(34, 30, 18, 0.56)';
    ctx.lineWidth = 1.3;
    ctx.setLineDash([3.0, 2.2]);
    ctx.beginPath();
    ctx.moveTo(cx - midHalfW, y0 + 8.0);
    ctx.lineTo(cx - midHalfW, yBot);
    ctx.moveTo(cx + midHalfW, y0 + 8.0);
    ctx.lineTo(cx + midHalfW, yBot);
    ctx.stroke();
    ctx.strokeStyle = '#e4b31c';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(cx - midHalfW, y0 + 8.0);
    ctx.lineTo(cx - midHalfW, yBot);
    ctx.moveTo(cx + midHalfW, y0 + 8.0);
    ctx.lineTo(cx + midHalfW, yBot);
    ctx.stroke();
    ctx.setLineDash([]);

    // 两侧排队标尺横线（深灰衬底 + 高对比象牙白，灰花岗岩上清晰利落）
    const laneLeftCx = (x0 + (cx - midHalfW)) * 0.5;
    const laneRightCx = ((cx + midHalfW) + (x0 + w)) * 0.5;
    [y0 + 13.8, y0 + 19.6].forEach((ly) => {
        ctx.strokeStyle = 'rgba(26, 28, 32, 0.45)';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(x0 + 3.5, ly + 0.25);
        ctx.lineTo(cx - midHalfW - 3.5, ly + 0.25);
        ctx.moveTo(cx + midHalfW + 3.5, ly + 0.25);
        ctx.lineTo(x0 + w - 3.5, ly + 0.25);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(242, 244, 247, 0.78)';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(x0 + 3.5, ly);
        ctx.lineTo(cx - midHalfW - 3.5, ly);
        ctx.moveTo(cx + midHalfW + 3.5, ly);
        ctx.lineTo(x0 + w - 3.5, ly);
        ctx.stroke();
    });

    // 两侧指向列车的登车箭头（朝南 +Y，象牙白配深底衬，清晰醒目）
    drawChevronArrow(ctx, laneLeftCx, yBot - 4.0, 3.3, 1, 'rgba(246, 247, 249, 0.90)');
    drawChevronArrow(ctx, laneLeftCx, yBot - 8.2, 3.3, 1, 'rgba(242, 244, 247, 0.58)', 'rgba(20, 22, 26, 0.30)');
    drawChevronArrow(ctx, laneRightCx, yBot - 4.0, 3.3, 1, 'rgba(246, 247, 249, 0.90)');
    drawChevronArrow(ctx, laneRightCx, yBot - 8.2, 3.3, 1, 'rgba(242, 244, 247, 0.58)', 'rgba(20, 22, 26, 0.30)');

    // 中央通道指向站台内侧的下车疏散箭头（朝北 -Y，高对比轨交黄配深底衬）
    drawChevronArrow(ctx, cx, yBot - 6.2, 3.2, -1, '#efc024', 'rgba(24, 20, 10, 0.58)');
    drawChevronArrow(ctx, cx, yBot - 11.0, 3.2, -1, 'rgba(236, 188, 34, 0.65)', 'rgba(24, 20, 10, 0.34)');

    // 4) 顶部深石墨黑代号标识条（世界内代号：GATE-01 / CAR 01 等）
    ctx.fillStyle = 'rgba(24, 26, 30, 0.84)';
    ctx.fillRect(x0 + 1.0, y0 + 1.0, w - 2.0, 7.2);
    ctx.strokeStyle = '#e5b51c';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(x0 + 1.0, y0 + 8.2);
    ctx.lineTo(x0 + w - 1.0, y0 + 8.2);
    ctx.stroke();

    drawPlatformStencilText(ctx, `${gateCode} · ${carCode}`, cx, y0 + 4.8, {
        fontSize: 5.1,
        color: '#f5d25c',
        shadowColor: 'rgba(8, 9, 11, 0.70)',
        tileTint: 'rgba(28, 30, 34, 0.55)',
        seed: seed + 1,
    });

    // 若为双车门共用登车区（Gate 2 对应 02 餐车右门 -254.5 与 03 VIP 左门 -211.4），底部附加精准对位刻度
    if (dualDoorOffsets) {
        dualDoorOffsets.forEach((d) => {
            ctx.fillStyle = '#eab91e';
            ctx.strokeStyle = 'rgba(24, 26, 30, 0.72)';
            ctx.lineWidth = 0.55;
            ctx.beginPath();
            ctx.moveTo(d.x, yBot + 1.3);
            ctx.lineTo(d.x - 2.5, yBot - 1.2);
            ctx.lineTo(d.x + 2.5, yBot - 1.2);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            drawPlatformStencilText(ctx, d.label, d.x, y0 - 4.0, {
                fontSize: 4.5,
                color: 'rgba(24, 26, 30, 0.86)',
                shadowColor: 'rgba(236, 238, 242, 0.28)',
                seed: seed + d.x,
            });
        });
    }

    ctx.restore();
}

function drawBoardingMarkersAndSignage(ctx) {
    // 6A. 主登车区 1：正对 01 客舱前双开登车门 (x = -447.8) 与蓝色站台门 1 (中心 -442.0)
    drawBoardingQueueZone(ctx, {
        cx: -442.0,
        yBot: -15.4,
        w: 78.0,
        h: 26.5,
        gateCode: 'GATE-01',
        carCode: 'CAR 01',
        seed: 11,
    });
    // 01 车门精确对位倒三角刻度 (x = -447.8)
    ctx.fillStyle = '#eab91e';
    ctx.strokeStyle = 'rgba(24, 26, 30, 0.72)';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.moveTo(-447.8, -14.0);
    ctx.lineTo(-450.4, -16.5);
    ctx.lineTo(-445.2, -16.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 6B. 主登车区 2：正对 02 餐车右登车门 (-254.5) / 03 VIP 左登车门 (-211.4) 与蓝色站台门 2 (中心 -232.0)
    drawBoardingQueueZone(ctx, {
        cx: -232.0,
        yBot: -15.4,
        w: 84.0,
        h: 26.5,
        gateCode: 'GATE-02',
        carCode: 'CAR 02/03',
        seed: 22,
        dualDoorOffsets: [
            { x: -254.5, label: '02-R' },
            { x: -211.4, label: '03-L' },
        ],
    });

    // 6C. 01 客舱后乘务/应急登车位辅助标识（SW 端，避开斜墙）
    ctx.fillStyle = 'rgba(28, 30, 34, 0.12)';
    ctx.fillRect(-566.0, -34.0, 38.0, 18.2);
    ctx.strokeStyle = 'rgba(30, 32, 36, 0.70)';
    ctx.lineWidth = 0.9;
    ctx.strokeRect(-566.0, -34.0, 38.0, 18.2);
    drawChevronArrow(ctx, -547.0, -19.2, 2.8, 1, 'rgba(244, 246, 248, 0.88)');
    drawPlatformStencilText(ctx, 'CAR 01-B', -547.0, -29.2, {
        fontSize: 4.7,
        color: 'rgba(24, 26, 30, 0.88)',
        shadowColor: 'rgba(236, 238, 242, 0.28)',
        seed: 31,
    });
    drawPlatformStencilText(ctx, 'CREW', -547.0, -23.6, {
        fontSize: 4.2,
        color: '#efc026',
        shadowColor: 'rgba(22, 24, 28, 0.68)',
        seed: 32,
    });

    // 6D. 站台区段代号与安全警示地面喷字（深石墨字 + 暗底托黄警示字，与灰花岗岩鲜明拉开）
    drawPlatformStencilText(ctx, 'PLAT-01 · TRK-01', -339.0, -49.5, {
        fontSize: 5.8,
        color: 'rgba(24, 26, 30, 0.86)',
        shadowColor: 'rgba(236, 238, 242, 0.26)',
        seed: 41,
    });
    // 区段代号下方细横标线
    ctx.strokeStyle = 'rgba(30, 32, 36, 0.56)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-368.0, -45.2);
    ctx.lineTo(-310.0, -45.2);
    ctx.stroke();

    drawPlatformStencilText(ctx, 'STAND BEHIND LINE', -339.0, -17.6, {
        fontSize: 4.6,
        color: '#f2c42a',
        shadowColor: 'rgba(20, 22, 26, 0.72)',
        seed: 42,
    });

    // 03 VIP 车厢对应段标识（介于 Gate 2 与折退角 -51.0 之间）
    drawPlatformStencilText(ctx, 'CAR 03 · VIP', -126.0, -30.5, {
        fontSize: 5.2,
        color: 'rgba(24, 26, 30, 0.88)',
        shadowColor: 'rgba(236, 238, 242, 0.26)',
        seed: 45,
    });
    drawPlatformStencilText(ctx, 'STAND BEHIND LINE', -126.0, -17.6, {
        fontSize: 4.5,
        color: '#f2c42a',
        shadowColor: 'rgba(20, 22, 26, 0.72)',
        seed: 46,
    });
    // VIP 后门微对位刻度（靠近折退角内侧）
    ctx.fillStyle = 'rgba(26, 28, 32, 0.20)';
    ctx.fillRect(-98.0, -34.0, 26.0, 12.0);
    ctx.strokeStyle = '#e4b31c';
    ctx.lineWidth = 0.9;
    ctx.strokeRect(-98.0, -34.0, 26.0, 12.0);
    drawPlatformStencilText(ctx, '03-R', -85.0, -28.0, {
        fontSize: 4.5,
        color: '#f3c838',
        shadowColor: 'rgba(18, 20, 24, 0.74)',
        seed: 47,
    });

    // 6E. NE 支线侧站台标识（TRK-02 支线停靠/调度区，严避绿色控制台 x=-68..+92，居中于 y = -52.5）
    drawPlatformStencilText(ctx, 'PLAT-02 · TRK-02', 162.0, -52.8, {
        fontSize: 5.4,
        color: 'rgba(24, 26, 30, 0.86)',
        shadowColor: 'rgba(236, 238, 242, 0.26)',
        seed: 51,
    });
    drawPlatformStencilText(ctx, 'SIDING BERTH-A', 274.0, -52.8, {
        fontSize: 4.9,
        color: 'rgba(28, 30, 34, 0.82)',
        shadowColor: 'rgba(236, 238, 242, 0.24)',
        seed: 52,
    });
    drawPlatformStencilText(ctx, 'STAND CLEAR', 356.0, -47.8, {
        fontSize: 4.4,
        color: '#f2c42a',
        shadowColor: 'rgba(20, 22, 26, 0.72)',
        seed: 53,
    });
    drawPlatformStencilText(ctx, 'SIDING BERTH-B', 442.0, -52.8, {
        fontSize: 4.9,
        color: 'rgba(28, 30, 34, 0.82)',
        shadowColor: 'rgba(236, 238, 242, 0.24)',
        seed: 54,
    });

    // NE 支线侧停车对标短刻度（深底衬 + 安全黄，灰石上清晰可读）
    [162.0, 274.0, 442.0].forEach((bx) => {
        ctx.fillStyle = 'rgba(24, 26, 30, 0.55)';
        ctx.fillRect(bx - 6.3, -47.0, 12.6, 1.4);
        ctx.fillStyle = '#eab91e';
        ctx.fillRect(bx - 6.0, -46.8, 12.0, 0.9);
    });
}

// =========================================================================
// 7. 使用痕迹（保留分布与克制程度，统一为中性灰系深浅变化）
// =========================================================================
function drawSubtleBootScuff(ctx, x, y, ang, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    // 前掌 + 鞋跟极淡中性深灰鞋印微迹（随灰花岗岩台面改为纯灰系）
    ctx.fillStyle = `rgba(34, 36, 40, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(0.75, 0, 1.35, 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-1.1, 0, 0.75, 0.54, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

function drawLightNewFacilityWear(ctx) {
    const { yTop, yBotNE, yBotSW, xStep } = EAST_STATION_PLATFORM_SPEC;

    ctx.save();

    // 7A. 主人流通道柔和微磨带（中性灰系里的轻微哑光压暗，保留原有分布与克制程度）
    const flowNodes = [
        { x: 310, y: -52, rx: 48, ry: 7.5, a: 0.065 },
        { x: 215, y: -52, rx: 52, ry: 8.0, a: 0.070 },
        { x: 120, y: -52, rx: 46, ry: 8.5, a: 0.065 },
        { x: -105, y: -44, rx: 56, ry: 11.0, a: 0.070 },
        { x: -232, y: -32, rx: 52, ry: 14.0, a: 0.088 },
        { x: -339, y: -36, rx: 58, ry: 12.0, a: 0.068 },
        { x: -442, y: -31, rx: 50, ry: 14.0, a: 0.090 },
        { x: -535, y: -32, rx: 34, ry: 11.0, a: 0.056 },
    ];
    flowNodes.forEach((n) => {
        drawSoftRadial(
            ctx,
            n.x,
            n.y,
            n.rx,
            n.ry,
            0,
            `rgba(44, 46, 50, ${n.a.toFixed(3)})`,
            `rgba(52, 54, 58, ${(n.a * 0.45).toFixed(3)})`,
            'rgba(52, 54, 58, 0)'
        );
    });

    // 7B. 两处主登车门前克制的带入鞋印与微湿脚痕（中性灰深浅层次）
    const boardingCenters = [-442.0, -232.0];
    boardingCenters.forEach((bx, bi) => {
        // 门前微淡踩踏区磨痕
        drawSoftRadial(
            ctx,
            bx,
            -16.5,
            26.0,
            9.5,
            0,
            'rgba(40, 42, 46, 0.125)',
            'rgba(46, 48, 52, 0.055)',
            'rgba(46, 48, 52, 0)'
        );
        // 少量离散淡脚印（每门 11 枚，低透明度保持新设施整洁感）
        for (let i = 0; i < 11; i++) {
            const h1 = platHash(bi * 31 + i, 1, 131.7);
            const h2 = platHash(bi * 31 + i, 2, 137.3);
            const h3 = platHash(bi * 31 + i, 3, 149.1);
            const px = bx + (h1 - 0.5) * 58.0;
            const py = -11.0 - h2 * 30.0;
            // 越靠门前越偏垂直登车角，越靠内越偏顺站台通行角
            const ang = py > -22.0
                ? (Math.PI * 0.5 + (h3 - 0.5) * 0.65)
                : ((h3 - 0.5) * 0.55);
            const alpha = (0.08 + (1 - h2) * 0.075) * (0.75 + h3 * 0.35);
            drawSubtleBootScuff(ctx, px, py, ang, alpha);
        }
    });

    // 7C. 墙根与干船坞边缘极淡中性灰积灰暗带
    ctx.save();
    ctx.strokeStyle = 'rgba(30, 32, 36, 0.24)';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(getStWallSWX(yTop), yTop);
    ctx.lineTo(getStWallSWX(yBotSW), yBotSW);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(30, 32, 36, 0.22)';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(getStDockNEX(yTop) - 3.0, yTop);
    ctx.lineTo(getStDockNEX(yBotNE) - 3.0, yBotNE);
    ctx.stroke();
    ctx.restore();

    // 7D. 极少量零星细微刮痕/矿灰点（中性灰微差，克制可读）
    for (let i = 0; i < 24; i++) {
        const h1 = platHash(i, 7, 173.3);
        const h2 = platHash(i, 9, 179.7);
        const isNE = i >= 15;
        const sx = isNE
            ? (105 + h1 * 385)
            : (-540 + h1 * 475);
        const sy = isNE
            ? (-62 + h2 * 18)
            : (-58 + h2 * 44);
        drawSoftRadial(
            ctx,
            sx,
            sy,
            2.4 + platHash(i, 11, 181.1) * 3.8,
            1.4 + platHash(i, 13, 191.3) * 2.2,
            platHash(i, 15, 197.9) * Math.PI,
            'rgba(46, 48, 52, 0.095)',
            'rgba(46, 48, 52, 0.036)',
            'rgba(46, 48, 52, 0)'
        );
    }

    ctx.restore();
    void xStep;
}

// =========================================================================
// 8. 周边衔接（圆形主控室底缘弧线收口 + 三边建筑压边 + 临轨冰雪/融水柔和交界过渡）
// =========================================================================
function drawPerimeterAndWinterTransitions(ctx) {
    const {
        yTop, yBotNE, yBotSW, xStep,
        controlRoomLocalX: crX,
        controlRoomLocalY: crY,
        controlRoomROut: crR,
    } = EAST_STATION_PLATFORM_SPEC;

    const xTopSW = getStWallSWX(yTop);
    const xTopNE = getStDockNEX(yTop) - 3.0;
    const xBotNE = getStDockNEX(yBotNE) - 3.0;
    const xBotSW = getStWallSWX(yBotSW);

    ctx.save();

    // --- 8A. 上缘建筑收口条（深灰石材/金属收边 + 圆形主控室底缘弧形贴合阴影） ---
    const topTrimGrad = ctx.createLinearGradient(0, yTop, 0, yTop + 2.4);
    topTrimGrad.addColorStop(0.0, '#2e3034');
    topTrimGrad.addColorStop(0.55, '#4c5055');
    topTrimGrad.addColorStop(1.0, 'rgba(76, 80, 85, 0)');
    ctx.fillStyle = topTrimGrad;
    ctx.fillRect(xTopSW, yTop, xTopNE - xTopSW, 2.4);

    // 紧贴圆形主控室底缘 (crX=+345.77, crY=-185.73, R=115.6) 的弧形建筑压边与接触 AO
    ctx.save();
    ctx.beginPath();
    ctx.rect(crX - 105, yTop, 210, 18.0);
    ctx.clip();

    // 接触微暗投影弧（中性深灰柔和消退）
    for (let k = 0; k < 4; k++) {
        ctx.strokeStyle = `rgba(16, 18, 21, ${(0.24 - k * 0.05).toFixed(3)})`;
        ctx.lineWidth = 2.6 + k * 2.2;
        ctx.beginPath();
        ctx.arc(crX, crY, crR + 1.8 + k * 2.0, Math.PI * 0.30, Math.PI * 0.70);
        ctx.stroke();
    }

    // 紧贴主控室底缘的弧形不锈钢收口压条
    ctx.strokeStyle = '#6f7379';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(crX, crY, crR + 1.5, Math.PI * 0.34, Math.PI * 0.66);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(232, 236, 240, 0.32)';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.arc(crX, crY, crR + 2.1, Math.PI * 0.35, Math.PI * 0.65);
    ctx.stroke();
    ctx.restore();

    // 上缘细密密封伸缩缝线
    ctx.strokeStyle = 'rgba(22, 24, 28, 0.80)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(xTopSW, yTop + 0.45);
    ctx.lineTo(xTopNE, yTop + 0.45);
    ctx.stroke();

    // --- 8B. SW 斜墙侧 & NE 干船坞侧干净深灰石材踢脚收口线 ---
    ctx.strokeStyle = '#484b50';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(xTopSW + 0.8, yTop);
    ctx.lineTo(xBotSW + 0.8, yBotSW);
    ctx.moveTo(xTopNE - 0.8, yTop);
    ctx.lineTo(xBotNE - 0.8, yBotNE);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(20, 22, 26, 0.82)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(xTopSW + 0.3, yTop);
    ctx.lineTo(xBotSW + 0.3, yBotSW);
    ctx.moveTo(xTopNE - 0.3, yTop);
    ctx.lineTo(xBotNE - 0.3, yBotNE);
    ctx.stroke();

    // --- 8C. 站台临轨边与铁轨已有积雪、冰面、融化效果的柔和交界过渡 ---
    // 对齐北侧支线北肩积雪/冰面/水洼实际位置（x_local = x_raw * 1.14 - 31.5）：
    //   雪块位置：-33.8, +18.7, +87.1, +146.3, +194.2, +296.8, +360.7, +456.4, +499.7
    //   融水水洼：-6.4, +185.1, +328.7, +483.8；薄冰：+141.8, +374.3
    const neWinterContacts = [
        { x: -34.0,  wetRx: 13.0, frostRx: 6.2,  hasMelt: true,  seed: 301 },
        { x: -6.0,   wetRx: 11.5, frostRx: 0.0,  hasMelt: true,  seed: 302 },
        { x: 19.0,   wetRx: 12.5, frostRx: 5.8,  hasMelt: true,  seed: 303 },
        { x: 87.0,   wetRx: 13.5, frostRx: 6.4,  hasMelt: false, seed: 304 },
        { x: 145.0,  wetRx: 14.5, frostRx: 6.6,  hasMelt: true,  seed: 305 },
        { x: 190.0,  wetRx: 13.0, frostRx: 5.4,  hasMelt: true,  seed: 306 },
        { x: 297.0,  wetRx: 12.5, frostRx: 5.8,  hasMelt: false, seed: 307 },
        { x: 332.0,  wetRx: 12.0, frostRx: 0.0,  hasMelt: true,  seed: 308 },
        { x: 368.0,  wetRx: 14.0, frostRx: 6.0,  hasMelt: true,  seed: 309 },
        { x: 458.0,  wetRx: 13.5, frostRx: 6.2,  hasMelt: true,  seed: 310 },
        { x: 496.0,  wetRx: 11.5, frostRx: 5.5,  hasMelt: true,  seed: 311 },
    ];

    neWinterContacts.forEach((wc) => {
        // 1) 压顶石外缘受轨道雪水浸润的克制潮湿暗晕（仅限于压顶石表层 3~6px，绝不侵入安全线）
        drawSoftRadial(
            ctx,
            wc.x,
            yBotNE - 1.6,
            wc.wetRx,
            4.2,
            0,
            'rgba(8, 15, 24, 0.34)',
            'rgba(10, 18, 28, 0.16)',
            'rgba(10, 18, 28, 0)'
        );
        // 2) 极克制薄水膜冷润过渡微光（与支线水洼色调一致，绝不发白）
        if (wc.hasMelt) {
            traceOrganicPatch(ctx, wc.x + 1.2, yBotNE - 1.2, wc.wetRx * 0.45, 1.5, 0.04, wc.seed + 5);
            ctx.fillStyle = 'rgba(102, 146, 180, 0.15)';
            ctx.fill();
        }
        // 3) 极薄半透明风吹残粉雪边缘舌（紧贴最外 1.5~3.2px 台缘唇边，自然呼应道床雪块）
        if (wc.frostRx > 0.5) {
            traceOrganicPatch(ctx, wc.x, yBotNE - 0.9, wc.frostRx, 1.55, 0.03, wc.seed + 13);
            ctx.fillStyle = 'rgba(196, 212, 226, 0.30)';
            ctx.fill();
            traceOrganicPatch(ctx, wc.x - 0.6, yBotNE - 0.65, wc.frostRx * 0.56, 0.95, -0.05, wc.seed + 21);
            ctx.fillStyle = 'rgba(218, 230, 240, 0.28)';
            ctx.fill();
        }
    });

    // 折退内角背风处 (-51.0, -29.5) 与竖边 (x = -51.0) 的自然融水潮润与极轻风吹霜边
    drawSoftRadial(ctx, xStep - 2.2, yBotNE - 2.0, 7.5, 6.0, 0.2, 'rgba(8, 15, 24, 0.32)', 'rgba(10, 18, 28, 0.14)', 'rgba(10, 18, 28, 0)');
    traceOrganicPatch(ctx, xStep - 1.4, yBotNE - 1.1, 3.6, 2.2, 0.35, 341);
    ctx.fillStyle = 'rgba(202, 216, 228, 0.32)';
    ctx.fill();

    [-18.0, -4.0, 6.5].forEach((sy, idx) => {
        drawSoftRadial(ctx, xStep - 1.8, sy, 3.8, 7.5, 0, 'rgba(8, 15, 24, 0.28)', 'rgba(10, 18, 28, 0.12)', 'rgba(10, 18, 28, 0)');
        if (idx !== 1) {
            traceOrganicPatch(ctx, xStep - 1.0, sy, 1.45, 3.8, 0.08, 351 + idx * 9);
            ctx.fillStyle = 'rgba(198, 214, 228, 0.26)';
            ctx.fill();
        }
    });

    // SW 主登车段临主轨外缘 (y = +10.5)：对应列车车檐滴水与道床薄雪的克制潮湿边与极微霜迹
    const swWinterContacts = [
        { x: -576.0, wetRx: 13.0, frostRx: 5.2, seed: 401 },
        { x: -512.0, wetRx: 14.0, frostRx: 4.8, seed: 402 },
        { x: -388.0, wetRx: 12.5, frostRx: 4.4, seed: 403 },
        { x: -318.0, wetRx: 14.5, frostRx: 5.5, seed: 404 },
        { x: -162.0, wetRx: 13.5, frostRx: 4.9, seed: 405 },
        { x: -92.0,  wetRx: 12.0, frostRx: 4.5, seed: 406 },
    ];
    swWinterContacts.forEach((wc) => {
        drawSoftRadial(
            ctx,
            wc.x,
            yBotSW - 1.8,
            wc.wetRx,
            4.5,
            0,
            'rgba(8, 15, 24, 0.30)',
            'rgba(10, 18, 28, 0.14)',
            'rgba(10, 18, 28, 0)'
        );
        traceOrganicPatch(ctx, wc.x + 1.0, yBotSW - 1.3, wc.wetRx * 0.42, 1.35, -0.04, wc.seed + 7);
        ctx.fillStyle = 'rgba(104, 146, 178, 0.13)';
        ctx.fill();

        traceOrganicPatch(ctx, wc.x, yBotSW - 0.9, wc.frostRx, 1.45, 0.04, wc.seed + 17);
        ctx.fillStyle = 'rgba(196, 212, 226, 0.26)';
        ctx.fill();
    });

    ctx.restore();
}

// =========================================================================
// 静态 2× 超采样离屏烘焙缓存 & 对外绘制入口
// =========================================================================
let _platformCache = null;

const BAKE_MIN_X = -614.0;
const BAKE_MAX_X = 528.0;
const BAKE_MIN_Y = -78.0;
const BAKE_MAX_Y = 22.0;
const BAKE_W = BAKE_MAX_X - BAKE_MIN_X; // 1142
const BAKE_H = BAKE_MAX_Y - BAKE_MIN_Y; // 100
const BAKE_SS = 2;

function getStationPlatformBakedCanvas() {
    if (_platformCache) return _platformCache;
    if (typeof document === 'undefined') return null;

    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(BAKE_W * BAKE_SS);
    canvas.height = Math.ceil(BAKE_H * BAKE_SS);
    const bctx = canvas.getContext('2d');

    bctx.save();
    bctx.scale(BAKE_SS, BAKE_SS);
    bctx.translate(-BAKE_MIN_X, -BAKE_MIN_Y);

    // Layer 0：台缘外侧高差落影、道床压边与主控室底缘衔接垫底（位于多边形裁切外）
    drawTrackSideDropAndBallastInterface(bctx);

    // 严格裁切在站台六边形阶梯轮廓内平铺绘制所有台面构成
    bctx.save();
    tracePlatformPolygon(bctx);
    bctx.clip();

    // Layer 1：台面铺装（冷蓝灰通道同系砖块、顺长向模数、微质感与砖缝）
    drawPlatformPavingTiles(bctx);
    // Layer 2：排水系统（北侧低处线性缝隙排水沟 + 关键低洼铸铁地漏）
    drawPlatformDrainage(bctx);
    // Layer 3：台缘（预制压顶石、防滑刻槽、转角斜接与临轨高差收口）
    drawPlatformCoping(bctx);
    // Layer 4：安全线与盲道警示带（成套连续沿台缘排布，90° 折角贯通）
    drawSafetyLineAndTactileStrip(bctx);
    // Layer 5：伸缩缝（按 6 砖模数严格对齐竖缝，贯穿铺装/警示带/台缘）
    drawExpansionJoints(bctx);
    // Layer 6：登车标记与地面标识（对齐车厢登车门与预留门位，游戏内漏字模板字体）
    drawBoardingMarkersAndSignage(bctx);
    // Layer 7：使用痕迹（新设施干净度：克制人流微磨、登车淡脚印与墙脚微灰）
    drawLightNewFacilityWear(bctx);
    // Layer 8：周边衔接（圆形主控室底缘弧线收口、墙缘压条与临轨冰雪融水过渡）
    drawPerimeterAndWinterTransitions(bctx);

    bctx.restore(); // end platform clip
    bctx.restore();

    _platformCache = canvas;
    return _platformCache;
}

/**
 * 在车站 5B 局部坐标系（已 translate(2413.8, 1514.2) 并 rotate(-0.5824)）内
 * 一次性平铺绘制 L8 东侧房间正式站台地面层（无透视、无动态、零 shadowBlur）。
 */
export function drawEastStationPlatform(ctx) {
    const baked = getStationPlatformBakedCanvas();
    if (!baked) return;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    if ('imageSmoothingQuality' in ctx) {
        ctx.imageSmoothingQuality = 'high';
    }
    ctx.drawImage(baked, BAKE_MIN_X, BAKE_MIN_Y, BAKE_W, BAKE_H);
    ctx.restore();
}
