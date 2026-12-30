// =========================================================================
// Level 8 东侧房间 · 车站区冬日实装铁道（北侧尽头支线，长度至现有 6 节列车正中点）
// 架构与工程规格：
//   - 100% 共享装甲列车世界垂直向上 2.5D 斜俯视投影（k = 0.40，角 -33.37°，1.14× 等比例缩放），
//     精确落在车站区红色额外铁轨占位范围（未缩放 x = -11.0..+481.0，中心线 y = -3.94 -> 缩放后 y = -7.00）。
//   - 2.5× 超采样静态离屏烘焙缓存（零 shadowBlur）+ 每帧轻量动态层：
//       1) 碎石道床（自然收分肩坡、颗粒碎石、机油渍）
//       2) 融化层（雪缘湿痕、道床低洼水洼倒影、潮湿发暗枕木、道床边缘雪水汇流细迹）
//       3) 枕木一排（防腐木纹、磨耗裂纹、铁垫板与 4 钉扣件；道岔区渐加长岔枕）
//       4) 冰面层（道床低洼处半透明成片冰面、内部冰裂纹、玻璃态斜高光）
//       5) 积雪层（哑光粉雪，厚薄不均、边缘自然消退；轨顶无雪）
//       6) 道岔一处（P65 风格：润滑滑床板、密贴/斥离尖轨与 3 道连接拉杆、锰钢辙叉+翼轨+护轨、СП-6М 电动转辙机）
//       7) 钢轨两条（锈色轨底/轨腰、鱼尾板螺栓接头、完全无雪的磨亮反光轨顶）
//       8) 尽头重型钢构车挡（Тупиковый упор：A 型斜撑、斜纹警示防撞横梁、对轨双圆盘缓冲器、红白尽头标牌）
//       9) 铁路信号灯（混凝土基座、变压器箱、黑白条纹灯柱、双灯位灯头与深遮檐，真实红绿切换节奏 + 冰水微光动态）
//   - 纯视觉无碰撞（noCollision: true），绘于主装甲列车之前以维持正确 2.5D 遮挡关系。
// =========================================================================

const MODULE_START_MS = Date.now();

const TRACK_ANGLE = -0.5824;
const TRACK_COS = Math.cos(TRACK_ANGLE); // +0.8351
const TRACK_SIN = Math.sin(TRACK_ANGLE); // -0.5500
const TRACK_OBLIQUE_K = 0.40;
const PROJ_ZX = -TRACK_SIN * TRACK_OBLIQUE_K; // +0.2200
const PROJ_ZY = -TRACK_COS * TRACK_OBLIQUE_K; // -0.3340

export const EAST_STATION_TRACK_SPEC = {
    originX: 2413.8,
    originY: 1514.2,
    angle: TRACK_ANGLE,
    obliqueK: TRACK_OBLIQUE_K,
    uniformScale: 1.14,
    scaleShiftX: -31.5,
    scaleShiftY: 3.3,
    yGroundRef: 41.5,
    yExtraGround: -3.94,  // 缩放平移后精准落于局部 y = -7.00（与红框占位完全一致）
    xStart: -11.0,        // 现有 6 节列车正中点（03 VIP / 04 控制室间隙，缩放后 -44.04）
    xEnd: 481.0,          // NE 干船坞侧收口（缩放后 +516.84，严守干船坞内侧）
    railHalfGauge: 8.5,   // 未缩放 17.0px -> 缩放后 19.38px（与主轨严格 1:1）
    slpHalfW: 13.4,
    bedHalfW: 17.6,
    zBal: -2.0,
    zSlp: -1.1,
    zRail: 0.0,
    pitch: 9.2,
    // 关键设施坐标（未缩放局部 x）
    bufferStopX: -3.5,    // SW 尽头车挡横梁中心（整体落在 x = -11.0..+8.0）
    signalX: 206.0,       // 道岔前方北侧信号灯位置
    signalY3d: -14.6,
    turnoutToeX: 246.0,   // 道岔尖轨尖端
    turnoutFrogX: 362.0,  // 道岔辙叉心轨尖端（侧股北轨在此与南基本轨精确相交）
    turnoutEndX: 394.0,   // 道岔岔枕末端
};

// 统一 3D -> 局部 2D 投影（与装甲列车 proj3D 完全同源）
function proj3D(x, y3d, z) {
    return {
        x: x + PROJ_ZX * z,
        y: EAST_STATION_TRACK_SPEC.yExtraGround + y3d + PROJ_ZY * z,
    };
}

// 确定性伪随机（杜绝刷新闪烁）
function trHash(n) {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return s - Math.floor(s);
}

function tracePoly(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.closePath();
}

function fillStrokePoly(ctx, pts, fill, stroke, lw = 0.75) {
    tracePoly(ctx, pts);
    if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
    }
    if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lw;
        ctx.stroke();
    }
}

function drawTopQuad(ctx, x0, x1, y0, y1, z, fill, stroke, lw = 0.7) {
    fillStrokePoly(ctx, [
        proj3D(x0, y0, z),
        proj3D(x1, y0, z),
        proj3D(x1, y1, z),
        proj3D(x0, y1, z),
    ], fill, stroke, lw);
}

function drawSideQuad(ctx, x0, x1, y3d, z0, z1, fill, stroke, lw = 0.7) {
    fillStrokePoly(ctx, [
        proj3D(x0, y3d, z1),
        proj3D(x1, y3d, z1),
        proj3D(x1, y3d, z0),
        proj3D(x0, y3d, z0),
    ], fill, stroke, lw);
}

function drawEndQuad(ctx, x, y0, y1, z0, z1, fill, stroke, lw = 0.7) {
    fillStrokePoly(ctx, [
        proj3D(x, y0, z1),
        proj3D(x, y1, z1),
        proj3D(x, y1, z0),
        proj3D(x, y0, z0),
    ], fill, stroke, lw);
}

function drawBox3D(ctx, x0, x1, y0, y1, z0, z1, opts = {}) {
    const stroke = opts.stroke !== undefined ? opts.stroke : '#0b1018';
    const lw = opts.lw || 0.75;
    if (opts.shadow !== false) {
        const sh = Math.min(2.4, (z1 - z0) * 0.25);
        fillStrokePoly(ctx, [
            proj3D(x0 - sh * 0.5, y0 + sh * 0.35, z0),
            proj3D(x1 - sh * 0.25, y0 + sh * 0.35, z0),
            proj3D(x1 - sh * 0.25, y1 + sh * 0.85, z0),
            proj3D(x0 - sh * 0.5, y1 + sh * 0.85, z0),
        ], 'rgba(3, 6, 11, 0.46)', null);
    }
    drawEndQuad(ctx, x0, y0, y1, z0, z1, opts.endFill || '#1d2836', stroke, lw);
    drawSideQuad(ctx, x0, x1, y1, z0, z1, opts.sideFill || '#151e2a', stroke, lw);
    drawTopQuad(ctx, x0, x1, y0, y1, z1, opts.topFill || '#2f3f52', stroke, lw);
}

function drawCylinder3D(ctx, cx, cy3d, r, z0, z1, opts = {}) {
    const base = proj3D(cx, cy3d, z0);
    const top = proj3D(cx, cy3d, z1);
    const dx = top.x - base.x;
    const dy = top.y - base.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const angBase = Math.atan2(ny, nx);

    if (opts.shadow !== false) {
        ctx.fillStyle = 'rgba(3, 6, 12, 0.44)';
        ctx.beginPath();
        ctx.arc(base.x - 0.7, base.y + 1.0, r * 1.15, 0, Math.PI * 2);
        ctx.fill();
    }

    const grad = ctx.createLinearGradient(
        base.x - nx * r, base.y - ny * r,
        base.x + nx * r, base.y + ny * r
    );
    grad.addColorStop(0.0, opts.sideLit || '#5c6b7c');
    grad.addColorStop(0.55, opts.sideMid || '#2d3744');
    grad.addColorStop(1.0, opts.sideDark || '#141a22');

    ctx.beginPath();
    ctx.arc(base.x, base.y, r, angBase, angBase + Math.PI, false);
    ctx.arc(top.x, top.y, r, angBase + Math.PI, angBase, true);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
    if (opts.stroke !== null) {
        ctx.strokeStyle = opts.stroke || '#0b1018';
        ctx.lineWidth = opts.lw || 0.65;
        ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(top.x, top.y, r, 0, Math.PI * 2);
    ctx.fillStyle = opts.topFill || '#485768';
    ctx.fill();
    if (opts.stroke !== null) {
        ctx.strokeStyle = opts.stroke || '#0b1018';
        ctx.lineWidth = opts.lw || 0.65;
        ctx.stroke();
    }
    return { base, top };
}

// 预烘焙径向光晕精灵（零 shadowBlur）
const TRACK_GLOW_CACHE = {};
function getTrackGlowSprite(key, innerRgba, midRgba, size = 48) {
    if (TRACK_GLOW_CACHE[key]) return TRACK_GLOW_CACHE[key];
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    const r = size * 0.5;
    const grad = g.createRadialGradient(r, r, 0, r, r, r);
    grad.addColorStop(0.0, innerRgba);
    grad.addColorStop(0.36, midRgba);
    grad.addColorStop(1.0, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    TRACK_GLOW_CACHE[key] = c;
    return c;
}

// =========================================================================
// 有机冬日地貌定义（积雪 / 冰面 / 融水水洼三层分明且位置合理）
//   - 避开道岔尖轨滑床板区（x=242..282，融雪潮湿/油润，保证机械结构清晰可见）
//   - 车挡背风处、道床肩部、枕木间低洼处自然分布
// =========================================================================

// 生成不规则破碎冰面轮廓（多角折边 + 凹缺 + 尖角冰舌，彻底避免规则椭圆感）
function buildIrregularIcePts(cx, cy3d, rx, ry3d, z, seed) {
    const verts = 11 + Math.floor(trHash(seed * 3.7) * 4);
    const pts = [];
    const pinchAngle1 = trHash(seed * 5.3) * Math.PI * 2;
    const pinchAngle2 = pinchAngle1 + 1.8 + trHash(seed * 7.1) * 1.4;
    const spurAngle = pinchAngle1 + 0.9 + trHash(seed * 11.9) * 1.1;
    const skew = (trHash(seed * 13.7) - 0.5) * 0.55;

    for (let i = 0; i < verts; i++) {
        const baseA = (i / verts) * Math.PI * 2;
        const a = baseA + (trHash(seed * 17.1 + i * 5.9) - 0.5) * (Math.PI * 2 / verts) * 0.52;
        let rScale = 0.62 + trHash(seed * 23.3 + i * 9.7) * 0.66;
        // 制造明显凹口与不对称伸出冰舌
        const dPinch1 = Math.abs(Math.atan2(Math.sin(a - pinchAngle1), Math.cos(a - pinchAngle1)));
        const dPinch2 = Math.abs(Math.atan2(Math.sin(a - pinchAngle2), Math.cos(a - pinchAngle2)));
        const dSpur = Math.abs(Math.atan2(Math.sin(a - spurAngle), Math.cos(a - spurAngle)));
        if (dPinch1 < 0.58) rScale *= 0.48 + (dPinch1 / 0.58) * 0.45;
        if (dPinch2 < 0.48) rScale *= 0.56 + (dPinch2 / 0.48) * 0.40;
        if (dSpur < 0.46) rScale *= 1.18 + (1 - dSpur / 0.46) * 0.36;

        const lx = Math.cos(a) * rx * rScale;
        const ly = Math.sin(a) * ry3d * rScale;
        pts.push(proj3D(cx + lx + ly * skew, cy3d + ly, z));
    }
    return pts;
}

// 生成不规则风吹积雪轮廓（带融化凹咬、偏心风尾与参差碎缘，绝非规整鹅蛋）
function buildIrregularSnowPts(cx, cy3d, rx, ry3d, z, seed) {
    const verts = 13 + Math.floor(trHash(seed * 4.1) * 4);
    const pts = [];
    const biteA1 = trHash(seed * 6.7) * Math.PI * 2;
    const biteA2 = biteA1 + 2.1 + trHash(seed * 8.3) * 1.3;
    const tailA = (trHash(seed * 9.1) > 0.5 ? 0.15 : Math.PI - 0.15) + (trHash(seed * 2.9) - 0.5) * 0.5;

    for (let i = 0; i < verts; i++) {
        const baseA = (i / verts) * Math.PI * 2;
        const a = baseA + (trHash(seed * 19.3 + i * 7.1) - 0.5) * 0.24;
        let rScale = 0.66 + Math.sin(a * 2 + seed) * 0.22 + (trHash(seed * 29.1 + i * 11.3) - 0.5) * 0.56;
        const dB1 = Math.abs(Math.atan2(Math.sin(a - biteA1), Math.cos(a - biteA1)));
        const dB2 = Math.abs(Math.atan2(Math.sin(a - biteA2), Math.cos(a - biteA2)));
        const dTail = Math.abs(Math.atan2(Math.sin(a - tailA), Math.cos(a - tailA)));
        if (dB1 < 0.62) rScale *= 0.46 + (dB1 / 0.62) * 0.50;
        if (dB2 < 0.50) rScale *= 0.58 + (dB2 / 0.50) * 0.38;
        if (dTail < 0.55) rScale *= 1.15 + (1 - dTail / 0.55) * 0.42;
        rScale = Math.max(0.32, Math.min(1.55, rScale));
        pts.push(proj3D(cx + Math.cos(a) * rx * rScale, cy3d + Math.sin(a) * ry3d * rScale, z));
    }
    return pts;
}

// 生成不规则蜿蜒融水水洼轮廓（顺低洼碎石隙分叉收腰，拒绝规整椭圆）
function buildIrregularPuddlePts(cx, cy3d, rx, ry3d, z, seed) {
    const verts = 12;
    const pts = [];
    const waistA = trHash(seed * 5.9) * Math.PI;
    const armA = waistA + 1.45 + (trHash(seed * 12.7) - 0.5) * 0.6;
    for (let i = 0; i < verts; i++) {
        const a = (i / verts) * Math.PI * 2 + (trHash(seed * 15.3 + i * 6.1) - 0.5) * 0.22;
        let rScale = 0.68 + (trHash(seed * 21.7 + i * 8.9) - 0.5) * 0.52;
        const dW = Math.abs(Math.sin(a - waistA));
        rScale *= (0.58 + 0.52 * dW);
        const dArm = Math.abs(Math.atan2(Math.sin(a - armA), Math.cos(a - armA)));
        if (dArm < 0.45) rScale *= 1.25 + (1 - dArm / 0.45) * 0.35;
        pts.push(proj3D(cx + Math.cos(a) * rx * rScale, cy3d + Math.sin(a) * ry3d * rScale, z));
    }
    return pts;
}

function traceSmoothClosed(ctx, pts) {
    const n = pts.length;
    ctx.beginPath();
    const mid0x = (pts[n - 1].x + pts[0].x) * 0.5;
    const mid0y = (pts[n - 1].y + pts[0].y) * 0.5;
    ctx.moveTo(mid0x, mid0y);
    for (let i = 0; i < n; i++) {
        const cur = pts[i];
        const nxt = pts[(i + 1) % n];
        ctx.quadraticCurveTo(cur.x, cur.y, (cur.x + nxt.x) * 0.5, (cur.y + nxt.y) * 0.5);
    }
    ctx.closePath();
}

// 融水水洼列表（适中密度 14 处，分散在双侧道床肩部与轨间低洼，半透明透出湿石；动态层复用同一坐标做微弱水波反光）
const MELT_PUDDLES = [
    { cx: 22.0,  cy: -12.4, rx: 8.0,  ry: 2.3,  seed: 7.3,  phase: 1.1 },
    { cx: 52.0,  cy: 12.0,  rx: 9.2,  ry: 2.6,  seed: 11.4, phase: 0.4 },
    { cx: 88.0,  cy: 2.4,   rx: 8.6,  ry: 2.5,  seed: 17.9, phase: 2.7 },
    { cx: 132.0, cy: -2.0,  rx: 9.8,  ry: 2.9,  seed: 23.7, phase: 1.9 },
    { cx: 162.0, cy: 12.2,  rx: 8.6,  ry: 2.5,  seed: 29.1, phase: 0.7 },
    { cx: 190.0, cy: -12.6, rx: 8.4,  ry: 2.4,  seed: 34.5, phase: 3.4 },
    { cx: 226.0, cy: 12.0,  rx: 8.6,  ry: 2.5,  seed: 47.8, phase: 4.2 },
    { cx: 272.0, cy: 14.4,  rx: 8.8,  ry: 2.5,  seed: 58.1, phase: 2.2 },
    { cx: 316.0, cy: -12.4, rx: 8.8,  ry: 2.4,  seed: 68.5, phase: 0.9 },
    { cx: 344.0, cy: 18.2,  rx: 8.8,  ry: 2.5,  seed: 73.9, phase: 4.6 },
    { cx: 384.0, cy: 1.6,   rx: 8.8,  ry: 2.6,  seed: 79.3, phase: 3.8 },
    { cx: 428.0, cy: 11.6,  rx: 9.8,  ry: 2.8,  seed: 91.6, phase: 4.8 },
    { cx: 452.0, cy: -12.4, rx: 8.2,  ry: 2.4,  seed: 85.1, phase: 2.4 },
    { cx: 468.0, cy: -2.2,  rx: 8.0,  ry: 2.4,  seed: 97.4, phase: 1.5 },
];

// 成片不规则薄冰列表（适中密度 11 处，分散在轨间低洼与道床肩部，避开道岔尖轨滑床板区 x=242..288，保持清透破碎感）
const ICE_SHEETS = [
    { cx: 28.0,  cy: 1.6,   rx: 10.6, ry: 3.4,  seed: 96.4,  phase: 0.8, glintAng: -0.32 },
    { cx: 78.0,  cy: -1.8,  rx: 11.8, ry: 3.6,  seed: 102.3, phase: 0.0, glintAng: -0.35 },
    { cx: 120.0, cy: 12.2,  rx: 10.0, ry: 2.8,  seed: 110.7, phase: 3.1, glintAng: -0.25 },
    { cx: 152.0, cy: -12.4, rx: 9.6,  ry: 2.7,  seed: 114.2, phase: 1.5, glintAng: -0.31 },
    { cx: 182.0, cy: 2.6,   rx: 11.0, ry: 3.4,  seed: 118.9, phase: 2.1, glintAng: -0.28 },
    { cx: 228.0, cy: -2.4,  rx: 9.4,  ry: 3.0,  seed: 126.1, phase: 4.7, glintAng: -0.36 },
    { cx: 304.0, cy: 15.6,  rx: 10.2, ry: 2.9,  seed: 130.9, phase: 3.5, glintAng: -0.26 },
    { cx: 318.0, cy: -2.0,  rx: 10.8, ry: 3.3,  seed: 134.5, phase: 4.0, glintAng: -0.32 },
    { cx: 356.0, cy: -12.6, rx: 9.8,  ry: 2.7,  seed: 142.8, phase: 1.7, glintAng: -0.27 },
    { cx: 406.0, cy: 2.0,   rx: 11.4, ry: 3.5,  seed: 147.2, phase: 2.9, glintAng: -0.34 },
    { cx: 444.0, cy: -1.8,  rx: 11.8, ry: 3.6,  seed: 151.7, phase: 1.3, glintAng: -0.38 },
];

// 哑光积雪不规则小块列表（平衡密度 22 处：道床双肩 + 车挡/信号机/道岔外侧 + 轨间枕木低槽薄雪，半透明透出枕木碎石，钢轨顶面始终无雪）
const SNOW_DRIFTS = [
    // 北侧道床外肩与枕木端头
    { cx: -2.0,  cy: -12.8, rx: 9.2,  ry: 3.0,  thick: 0.80, seed: 201.1 }, // 车挡背风处
    { cx: 44.0,  cy: -13.0, rx: 10.2, ry: 2.8,  thick: 0.74, seed: 215.8 },
    { cx: 104.0, cy: -13.2, rx: 11.0, ry: 2.9,  thick: 0.76, seed: 226.3 },
    { cx: 156.0, cy: -13.0, rx: 9.8,  ry: 2.7,  thick: 0.70, seed: 238.4 },
    { cx: 198.0, cy: -13.5, rx: 10.0, ry: 2.8,  thick: 0.76, seed: 248.1 }, // 信号机底座背风雪
    { cx: 288.0, cy: -13.4, rx: 10.2, ry: 2.8,  thick: 0.74, seed: 274.6 },
    { cx: 344.0, cy: -13.2, rx: 10.0, ry: 2.7,  thick: 0.70, seed: 288.3 },
    { cx: 428.0, cy: -13.1, rx: 10.6, ry: 2.8,  thick: 0.74, seed: 306.2 },
    { cx: 466.0, cy: -12.8, rx: 9.8,  ry: 2.9,  thick: 0.78, seed: 318.7 },
    // 南侧道床外肩与道岔加宽南肩
    { cx: 14.0,  cy: 13.0,  rx: 10.6, ry: 2.9,  thick: 0.76, seed: 209.4 },
    { cx: 82.0,  cy: 13.1,  rx: 10.2, ry: 2.8,  thick: 0.72, seed: 221.2 },
    { cx: 154.0, cy: 13.0,  rx: 10.6, ry: 2.8,  thick: 0.74, seed: 234.7 },
    { cx: 212.0, cy: 13.2,  rx: 9.6,  ry: 2.7,  thick: 0.70, seed: 254.9 },
    { cx: 332.0, cy: 20.6,  rx: 10.8, ry: 3.0,  thick: 0.72, seed: 283.9 }, // 道岔加宽南肩残雪
    { cx: 404.0, cy: 13.0,  rx: 11.0, ry: 2.9,  thick: 0.76, seed: 294.5 },
    { cx: 454.0, cy: 12.8,  rx: 9.8,  ry: 2.8,  thick: 0.74, seed: 312.6 },
    // 轨间枕木低槽不规则薄粉雪（半透明轻薄，清晰透出下方枕木与碎石，严避道岔尖轨滑床板与辙叉核心）
    { cx: 6.0,   cy: -0.6,  rx: 9.6,  ry: 3.2,  thick: 0.64, seed: 331.4 }, // 车挡内侧背风薄雪
    { cx: 62.0,  cy: 1.4,   rx: 10.2, ry: 3.1,  thick: 0.56, seed: 339.2 },
    { cx: 112.0, cy: -1.4,  rx: 11.2, ry: 3.3,  thick: 0.58, seed: 347.9 },
    { cx: 168.0, cy: 1.6,   rx: 10.0, ry: 3.1,  thick: 0.54, seed: 362.5 },
    { cx: 214.0, cy: -0.6,  rx: 9.4,  ry: 3.0,  thick: 0.54, seed: 378.1 },
    { cx: 422.0, cy: -1.6,  rx: 11.0, ry: 3.2,  thick: 0.60, seed: 394.6 },
];

// 道岔南侧分支曲线几何（自 x = 246 尖轨起平滑向南侧分岔，精确在辙叉心轨 x = 362 处南偏 17.0px 与南基本轨相交，其后沿辙叉角直线引出）
function turnoutBranchOffsetY(x) {
    const x0 = EAST_STATION_TRACK_SPEC.turnoutToeX;  // 246
    const xf = EAST_STATION_TRACK_SPEC.turnoutFrogX; // 362
    const gauge = EAST_STATION_TRACK_SPEC.railHalfGauge * 2; // 17.0
    if (x <= x0) return 0;
    const span = xf - x0; // 116
    if (x <= xf) {
        const t = (x - x0) / span;
        return gauge * t * t;
    }
    const slope = (2 * gauge) / span; // 辙叉处切线斜率，直线平滑延出
    return gauge + (x - xf) * slope;
}

// =========================================================================
// 1. 碎石道床（自然收分肩坡、丰富花岗岩碎石颗粒、机油暗带）
// =========================================================================
function drawBallastBed(ctx) {
    const { xStart, xEnd, bedHalfW, zBal, railHalfGauge, turnoutToeX, turnoutEndX } = EAST_STATION_TRACK_SPEC;

    // 计算沿线南北道床边界（道岔南侧自然加宽承托岔枕，边缘带有机自然波动收分）
    const northPts = [];
    const southPts = [];
    const northOuterPts = [];
    const southOuterPts = [];
    const step = 12.0;

    for (let x = xStart; x <= xEnd + 0.1; x += step) {
        const xc = Math.min(x, xEnd);
        const edgeFade = Math.min(1, (xc - xStart) / 14.0, (xEnd - xc) / 14.0);
        const nJit = (trHash(xc * 0.37 + 1.3) - 0.5) * 1.45;
        const sJit = (trHash(xc * 0.41 + 9.7) - 0.5) * 1.55;

        // 道岔段南侧道床柔和外展（承托渐加长岔枕与侧股出口）
        let sExtra = 0;
        if (xc > turnoutToeX - 18 && xc < turnoutEndX + 20) {
            const u = Math.max(0, Math.min(1, (xc - (turnoutToeX - 14)) / (turnoutEndX - turnoutToeX + 12)));
            const tailFade = xc > turnoutEndX ? Math.max(0, 1 - (xc - turnoutEndX) / 20.0) : 1.0;
            sExtra = Math.sin(u * Math.PI * 0.68) * 14.5 * tailFade;
        }
        // 转辙机与信号灯北侧基座微展
        let nExtra = 0;
        if (xc > 194 && xc < 276) {
            const u = Math.sin(Math.max(0, Math.min(1, (xc - 194) / 82)) * Math.PI);
            nExtra = u * 1.2;
        }

        const yN = -(bedHalfW - 0.8 + nExtra) - nJit * edgeFade;
        const yS = (bedHalfW - 0.6 + sExtra) + sJit * edgeFade;
        northPts.push(proj3D(xc, yN, zBal));
        southPts.push(proj3D(xc, yS, zBal));
        northOuterPts.push(proj3D(xc, yN - 2.4, zBal - 0.6));
        southOuterPts.push(proj3D(xc, yS + 2.8, zBal - 0.6));
    }

    const outerPoly = [...northOuterPts, ...southOuterPts.slice().reverse()];
    const mainPoly = [...northPts, ...southPts.slice().reverse()];

    // (a) 外缘自然斜坡柔和过渡暗影（消除生硬矩形切边）
    traceSmoothClosed(ctx, outerPoly);
    ctx.fillStyle = 'rgba(6, 10, 16, 0.48)';
    ctx.fill();

    // (b) 碎石道床主体剖面明暗（沉稳深灰玄武岩碎石，与东侧暗调环境及主轨协调，不泛灰白）
    const pTop = proj3D(200, -bedHalfW - 2, zBal);
    const pBot = proj3D(200, bedHalfW + 8, zBal);
    const bedGrad = ctx.createLinearGradient(0, pTop.y, 0, pBot.y);
    bedGrad.addColorStop(0.00, '#0e141c');
    bedGrad.addColorStop(0.16, '#18202b');
    bedGrad.addColorStop(0.35, '#1e2733');
    bedGrad.addColorStop(0.68, '#171f29');
    bedGrad.addColorStop(0.88, '#10161f');
    bedGrad.addColorStop(1.00, '#0a0f16');

    ctx.save();
    traceSmoothClosed(ctx, mainPoly);
    ctx.fillStyle = bedGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(42, 52, 64, 0.24)';
    ctx.lineWidth = 0.65;
    ctx.stroke();
    ctx.clip();

    // (c) 道床中央机油暗带 + 钢轨下方氧化铁粉微褐带
    drawTopQuad(ctx, xStart + 2, xEnd - 2, -6.2, 6.2, zBal, 'rgba(6, 9, 14, 0.44)', null);
    [-railHalfGauge, railHalfGauge].forEach((ry) => {
        drawTopQuad(ctx, xStart + 2, xEnd - 2, ry - 2.6, ry + 2.6, zBal, 'rgba(54, 28, 18, 0.28)', null);
    });

    // (d) 高密度深色玄武岩/花岗岩碎石颗粒（压掉亮灰石子与发白棱面，杜绝整条道床泛白）
    const stonePalette = [
        '#10161e', '#161e28', '#1e2733', '#26303d',
        '#2e3845', '#2c2520', '#1f232a', '#343e4b',
    ];
    for (let i = 0; i < 560; i++) {
        const s = i * 13.7 + 3.1;
        const gx = xStart + 2 + trHash(s) * (xEnd - xStart - 4);
        const sExtra = (gx > turnoutToeX && gx < turnoutEndX) ? 6.5 : 0;
        const gy3d = -(bedHalfW - 0.5) + trHash(s + 2.3) * (bedHalfW * 2 - 1.0 + sExtra);
        const gp = proj3D(gx, gy3d, zBal);
        const rx = 0.9 + trHash(s + 4.1) * 1.9;
        const ry = 0.65 + trHash(s + 5.7) * 1.25;
        const ang = trHash(s + 7.9) * Math.PI;
        const col = stonePalette[Math.floor(trHash(s + 9.3) * stonePalette.length)];

        // 石子微暗底影 + 棱面主体
        ctx.fillStyle = 'rgba(4, 7, 12, 0.45)';
        ctx.fillRect(gp.x - rx * 0.5 + 0.4, gp.y - ry * 0.5 + 0.45, rx, ry);

        ctx.save();
        ctx.translate(gp.x, gp.y);
        ctx.rotate(ang);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(-rx, -ry * 0.4);
        ctx.lineTo(rx * 0.3, -ry);
        ctx.lineTo(rx, ry * 0.3);
        ctx.lineTo(-rx * 0.2, ry);
        ctx.closePath();
        ctx.fill();
        if (trHash(s + 11.1) > 0.85) {
            ctx.fillStyle = 'rgba(92, 104, 118, 0.14)';
            ctx.fillRect(-rx * 0.45, -ry * 0.6, rx * 0.65, ry * 0.42);
        }
        ctx.restore();
    }

    ctx.restore();

    // (e) 坡脚外散落零星碎石粒（强化自然收分）
    for (let i = 0; i < 110; i++) {
        const s = i * 29.3 + 41.7;
        const gx = xStart + 3 + trHash(s) * (xEnd - xStart - 6);
        const side = (i % 2 === 0) ? -1 : 1;
        const sExtra = (side > 0 && gx > turnoutToeX && gx < turnoutEndX) ? 5.8 : 0;
        const gy3d = side * (bedHalfW + 0.3 + trHash(s + 1.9) * 2.4) + sExtra;
        const gp = proj3D(gx, gy3d, zBal - 0.2);
        const sz = 0.8 + trHash(s + 4.3) * 1.2;
        ctx.fillStyle = (i % 3 === 0) ? 'rgba(44, 53, 66, 0.45)' : 'rgba(26, 33, 43, 0.54)';
        ctx.fillRect(gp.x, gp.y, sz * 1.2, sz * 0.85);
    }
}

// =========================================================================
// 2. 融化底层：积雪周边湿痕 + 沿道床边缘汇流雪水细迹
// =========================================================================
function drawMeltWetnessUnderlayer(ctx) {
    const { zBal } = EAST_STATION_TRACK_SPEC;

    // (a) 每块小积雪边缘一圈克制的不规则潮湿浸润晕
    SNOW_DRIFTS.forEach((d) => {
        const wetPts = buildIrregularSnowPts(d.cx + 0.5, d.cy + 0.3, d.rx + 1.9, d.ry + 1.0, zBal + 0.05, d.seed);
        traceSmoothClosed(ctx, wetPts);
        ctx.fillStyle = 'rgba(5, 9, 15, 0.30)';
        ctx.fill();
    });

    // (b) 破碎冰面边缘轻微不规则潮湿深痕
    ICE_SHEETS.forEach((ic) => {
        const wetPts = buildIrregularIcePts(ic.cx, ic.cy, ic.rx + 1.5, ic.ry + 0.8, zBal + 0.05, ic.seed);
        tracePoly(ctx, wetPts);
        ctx.fillStyle = 'rgba(4, 9, 16, 0.24)';
        ctx.fill();
    });

    // (c) 雪水沿道床边缘汇流细流痕（适中 10 条顺肩坡自然汇出的湿润细流）
    const rivulets = [
        [ [16, 12.6],  [25, 14.5],  [36, 15.9],  [48, 16.5] ],
        [ [46, -13.2], [56, -14.9], [68, -16.1] ],
        [ [102, -13.4],[112, -15.0],[124, -16.1],[136, -16.5] ],
        [ [156, 13.0], [168, 14.8], [180, 16.0], [194, 16.4] ],
        [ [226, 12.8], [238, 14.6], [250, 16.0] ],
        [ [286, 15.6], [298, 17.8], [312, 19.6] ],
        [ [298, -13.6],[309, -15.1],[320, -16.1] ],
        [ [352, -13.4],[364, -15.0],[376, -16.1] ],
        [ [408, 12.4], [418, 14.2], [430, 15.6], [442, 16.2] ],
        [ [436, -13.4],[448, -15.0],[460, -16.1] ],
    ];
    rivulets.forEach((chain) => {
        const pts = chain.map(([x, y]) => proj3D(x, y, zBal + 0.1));
        // 深色湿润汇流细槽
        ctx.strokeStyle = 'rgba(4, 9, 16, 0.50)';
        ctx.lineWidth = 1.72;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.stroke();

        // 汇流水膜冷蓝微湿细边（可读且不发白）
        ctx.strokeStyle = 'rgba(110, 160, 198, 0.24)';
        ctx.lineWidth = 0.62;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y - 0.25);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y - 0.25);
        ctx.stroke();
    });
}

// =========================================================================
// 3. 枕木一排（防腐木质纹理、磨损裂纹、潮湿发暗浸润、道岔加长岔枕、钢垫板+4扣件）
// =========================================================================
function drawSleepersAndFasteners(ctx) {
    const {
        xStart, xEnd, slpHalfW, railHalfGauge, zBal, zSlp, pitch,
        turnoutToeX, turnoutEndX,
    } = EAST_STATION_TRACK_SPEC;

    // 判别枕木表面是否受积雪融水浸润（仅紧邻小雪块/水洼的局部枕木发暗发潮，其余保持干木质感）
    const getWetness = (sx) => {
        let w = 0;
        for (let i = 0; i < MELT_PUDDLES.length; i++) {
            const p = MELT_PUDDLES[i];
            const d = Math.abs(sx - p.cx) / (p.rx + 3.0);
            if (d < 1) w = Math.max(w, (1 - d) * 0.78);
        }
        for (let i = 0; i < SNOW_DRIFTS.length; i++) {
            const s = SNOW_DRIFTS[i];
            const d = Math.abs(sx - s.cx) / (s.rx + 2.5);
            if (d < 1) w = Math.max(w, (1 - d) * 0.58);
        }
        return Math.min(1, w);
    };

    let idx = 0;
    for (let sx = xStart + 2.5; sx <= xEnd - 4.5; sx += pitch) {
        idx++;
        const h = trHash(idx * 17.3 + 4.9);
        const wSlp = 3.5 + (h - 0.5) * 0.35;
        const wetness = getWetness(sx);

        // 道岔段南侧渐加长岔枕（переводные брусья），转辙机处北侧两根加长托枕
        let yNorth = -slpHalfW;
        let ySouth = slpHalfW;
        if (sx >= 242 && sx <= 265) {
            yNorth = -17.2; // СП-6М 转辙机安装加长钢托枕
        }
        if (sx >= turnoutToeX - 6 && sx <= turnoutEndX + 2) {
            const bOff = turnoutBranchOffsetY(sx + 1.5);
            ySouth = Math.max(slpHalfW, railHalfGauge + bOff + 4.4);
            ySouth = Math.min(ySouth, 33.0);
        }

        // 1) 枕木接地暗影
        drawTopQuad(ctx, sx - 0.4, sx + wSlp + 0.6, yNorth + 0.5, ySouth + 1.0, zBal + 0.08, 'rgba(3, 6, 11, 0.58)', null);

        // 2) 枕木 3D 端面（SW）与南侧面（SE）
        const sideCol = wetness > 0.45 ? '#100d0b' : '#191411';
        drawEndQuad(ctx, sx, yNorth, ySouth, zBal, zSlp, '#1c1714', null);
        drawSideQuad(ctx, sx, sx + wSlp, ySouth, zBal, zSlp, sideCol, null);

        // 3) 枕木顶面（防腐深褐木质感 + 潮湿发暗区分 + 磨损污渍 + 木纹纵裂）
        const dryTone = h > 0.66 ? '#39312a' : (h > 0.33 ? '#302923' : '#28221d');
        const wetTone = h > 0.5 ? '#1b1715' : '#161312';
        const topCol = wetness > 0.55 ? wetTone : dryTone;
        drawTopQuad(ctx, sx, sx + wSlp, yNorth, ySouth, zSlp, topCol, 'rgba(8, 10, 14, 0.55)', 0.45);

        // 潮湿枕木压暗发潮（不做发白反光条）
        if (wetness > 0.35) {
            drawTopQuad(ctx, sx + 0.25, sx + wSlp - 0.25, yNorth + 0.4, ySouth - 0.4, zSlp + 0.02, `rgba(7, 11, 16, ${(wetness * 0.44).toFixed(2)})`, null);
        } else {
            // 干燥枕木极克制木质明暗棱
            drawTopQuad(ctx, sx + 0.35, sx + 1.35, yNorth + 0.4, ySouth - 0.4, zSlp + 0.02, 'rgba(110, 96, 82, 0.16)', null);
        }

        // 木纹裂隙细线与端头防裂铁卡（S 型铁箍）
        const crackX = sx + 1.1 + trHash(idx * 31.1) * 1.4;
        const cA = proj3D(crackX, yNorth + 1.5, zSlp + 0.04);
        const cB = proj3D(crackX + 0.2, ySouth - 1.8, zSlp + 0.04);
        ctx.strokeStyle = 'rgba(7, 5, 4, 0.52)';
        ctx.lineWidth = 0.45;
        ctx.beginPath();
        ctx.moveTo(cA.x, cA.y);
        ctx.lineTo(cB.x, cB.y);
        ctx.stroke();

        // 中央油污发黑磨损区
        if (trHash(idx * 23.9) > 0.45) {
            drawTopQuad(ctx, sx + 0.2, sx + wSlp - 0.2, -4.5, 4.5, zSlp + 0.03, 'rgba(7, 9, 12, 0.34)', null);
        }

        // 4) 钢轨下方铸铁垫板（подкладки）与 4 枚做旧暗铁道钉/扣件（避免亮银点连成发白痕迹）
        const railSeats = [-railHalfGauge, railHalfGauge];
        if (sx >= turnoutToeX + 8 && sx <= turnoutEndX) {
            const bOff = turnoutBranchOffsetY(sx + wSlp * 0.5);
            const divN = -railHalfGauge + bOff;
            const divS = railHalfGauge + bOff;
            if (Math.abs(divN - railHalfGauge) > 2.2) railSeats.push(divN);
            if (divS < ySouth - 1.6) railSeats.push(divS);
        }
        railSeats.forEach((ry) => {
            // 暗锈色垫板底框
            drawTopQuad(ctx, sx - 0.65, sx + wSlp + 0.65, ry - 1.85, ry + 1.85, zSlp + 0.08, '#381e14', '#120b08', 0.4);
            drawTopQuad(ctx, sx - 0.35, sx + wSlp + 0.35, ry - 1.45, ry + 1.45, zSlp + 0.11, '#442619', null);
            // 4 枚深暗铸铁道钉
            [
                [sx - 0.15, ry - 1.35],
                [sx + wSlp - 0.55, ry - 1.35],
                [sx - 0.15, ry + 0.85],
                [sx + wSlp - 0.55, ry + 0.85],
            ].forEach(([bx, by]) => {
                const bp = proj3D(bx, by, zSlp + 0.15);
                ctx.fillStyle = '#252a30';
                ctx.fillRect(bp.x, bp.y, 0.85, 0.65);
            });
        });
    }
}

// =========================================================================
// 4. 融化水洼（分散小洼、半透明透出湿石、边缘浅润湿与冷天光倒影）
// =========================================================================
function drawMeltPuddlesStatic(ctx) {
    const { zBal } = EAST_STATION_TRACK_SPEC;
    const zPuddle = zBal + 0.35;

    MELT_PUDDLES.forEach((p) => {
        const pts = buildIrregularPuddlePts(p.cx, p.cy, p.rx, p.ry, zPuddle, p.seed);
        const center = proj3D(p.cx, p.cy, zPuddle);

        // 水洼外圈潮湿暗边（同步不规则收腰轮廓）
        const rimPts = buildIrregularPuddlePts(p.cx, p.cy, p.rx + 1.4, p.ry + 0.75, zPuddle - 0.05, p.seed);
        traceSmoothClosed(ctx, rimPts);
        ctx.fillStyle = 'rgba(4, 9, 15, 0.38)';
        ctx.fill();

        // 半透明水面主体（能隐约看到下方湿石，带克制冷色调天光反射）
        ctx.save();
        traceSmoothClosed(ctx, pts);
        const pGrad = ctx.createLinearGradient(center.x - p.rx * 0.7, center.y - p.ry, center.x + p.rx * 0.7, center.y + p.ry);
        pGrad.addColorStop(0.00, 'rgba(12, 27, 43, 0.58)');
        pGrad.addColorStop(0.40, 'rgba(33, 66, 96, 0.49)');
        pGrad.addColorStop(0.65, 'rgba(18, 41, 64, 0.56)');
        pGrad.addColorStop(1.00, 'rgba(8, 18, 30, 0.60)');
        ctx.fillStyle = pGrad;
        ctx.fill();
        ctx.clip();

        // 水面冷灰蓝天光倒影（清晰可读出湿润水洼，绝不发白）
        ctx.fillStyle = 'rgba(126, 176, 212, 0.22)';
        ctx.beginPath();
        ctx.ellipse(center.x - p.rx * 0.12, center.y - p.ry * 0.18, p.rx * 0.55, p.ry * 0.33, -0.18, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();

        // 水岸湿润细边
        traceSmoothClosed(ctx, pts);
        ctx.strokeStyle = 'rgba(138, 188, 222, 0.24)';
        ctx.lineWidth = 0.50;
        ctx.stroke();
    });
}

// =========================================================================
// 5. 半透明不规则薄冰片（多角破碎折边 + 凹缺冰舌 + 零星碎冰渣，清透适中）
// =========================================================================
function drawIceSheetsStatic(ctx) {
    const { zBal } = EAST_STATION_TRACK_SPEC;
    const zIce = zBal + 0.62;

    ICE_SHEETS.forEach((ic) => {
        const pts = buildIrregularIcePts(ic.cx, ic.cy, ic.rx, ic.ry, zIce, ic.seed);
        const center = proj3D(ic.cx, ic.cy, zIce);

        // (a) 清透半透明薄冰体（锐利折角轮廓，可读出冰蓝薄冰且透出下方碎石与枕木）
        ctx.save();
        tracePoly(ctx, pts);
        const iceGrad = ctx.createLinearGradient(
            center.x - ic.rx * 0.8, center.y - ic.ry,
            center.x + ic.rx * 0.8, center.y + ic.ry
        );
        iceGrad.addColorStop(0.00, 'rgba(122, 178, 216, 0.19)');
        iceGrad.addColorStop(0.35, 'rgba(172, 220, 246, 0.29)');
        iceGrad.addColorStop(0.60, 'rgba(110, 166, 206, 0.18)');
        iceGrad.addColorStop(0.84, 'rgba(180, 224, 248, 0.28)');
        iceGrad.addColorStop(1.00, 'rgba(98, 154, 196, 0.16)');
        ctx.fillStyle = iceGrad;
        ctx.fill();
        ctx.clip();

        // (b) 斜向薄冰通透光泽带（玻璃态薄冰感，无刺眼实白块）
        ctx.save();
        ctx.translate(center.x, center.y);
        ctx.rotate(ic.glintAng);
        const sheenGrad = ctx.createLinearGradient(-ic.rx, 0, ic.rx, 0);
        sheenGrad.addColorStop(0.00, 'rgba(194, 228, 248, 0.0)');
        sheenGrad.addColorStop(0.42, 'rgba(202, 234, 252, 0.18)');
        sheenGrad.addColorStop(0.48, 'rgba(222, 244, 255, 0.28)');
        sheenGrad.addColorStop(0.55, 'rgba(190, 224, 246, 0.11)');
        sheenGrad.addColorStop(1.00, 'rgba(194, 228, 248, 0.0)');
        ctx.fillStyle = sheenGrad;
        ctx.fillRect(-ic.rx * 1.4, -ic.ry * 1.5, ic.rx * 2.8, ic.ry * 3.0);
        ctx.restore();

        // (c) 冰面内部 2 条精细应力裂纹与少量微气泡
        for (let ci = 0; ci < 2; ci++) {
            const cs = ic.seed + ci * 13.3;
            const xA = ic.cx + (trHash(cs) - 0.5) * ic.rx * 0.92;
            const yA = ic.cy + (trHash(cs + 1.7) - 0.5) * ic.ry * 0.9;
            const xB = xA + (trHash(cs + 3.1) - 0.5) * 7.8;
            const yB = yA + (trHash(cs + 4.9) - 0.5) * 3.1;
            const xC = xB + (trHash(cs + 6.7) - 0.5) * 5.6;
            const yC = yB + (trHash(cs + 8.3) - 0.5) * 2.4;
            const pA = proj3D(xA, yA, zIce + 0.04);
            const pB = proj3D(xB, yB, zIce + 0.04);
            const pC = proj3D(xC, yC, zIce + 0.04);

            ctx.strokeStyle = 'rgba(202, 234, 252, 0.40)';
            ctx.lineWidth = 0.45;
            ctx.beginPath();
            ctx.moveTo(pA.x, pA.y);
            ctx.lineTo(pB.x, pB.y);
            ctx.lineTo(pC.x, pC.y);
            ctx.stroke();
        }
        for (let bi = 0; bi < 4; bi++) {
            const bs = ic.seed + 80 + bi * 7.7;
            const bp = proj3D(
                ic.cx + (trHash(bs) - 0.5) * ic.rx * 1.1,
                ic.cy + (trHash(bs + 2.1) - 0.5) * ic.ry * 1.0,
                zIce + 0.03
            );
            ctx.fillStyle = 'rgba(196, 230, 248, 0.28)';
            ctx.beginPath();
            ctx.arc(bp.x, bp.y, 0.38 + trHash(bs + 4.3) * 0.40, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.restore();

        // (d) 冰片折角结晶边 + 2 枚游离碎冰片
        tracePoly(ctx, pts);
        ctx.strokeStyle = 'rgba(180, 220, 244, 0.33)';
        ctx.lineWidth = 0.52;
        ctx.stroke();

        for (let fi = 0; fi < 2; fi++) {
            const fs = ic.seed + 41.3 + fi * 19.7;
            const fa = trHash(fs) * Math.PI * 2;
            const fx = ic.cx + Math.cos(fa) * (ic.rx * (1.03 + trHash(fs + 2.1) * 0.45));
            const fy = ic.cy + Math.sin(fa) * (ic.ry * (0.95 + trHash(fs + 3.7) * 0.45));
            const shard = buildIrregularIcePts(fx, fy, 1.9 + trHash(fs + 5.1) * 1.5, 0.85 + trHash(fs + 6.9) * 0.65, zIce, fs);
            fillStrokePoly(ctx, shard, 'rgba(156, 204, 234, 0.23)', 'rgba(190, 226, 248, 0.30)', 0.40);
        }
    });
}

// =========================================================================
// 6. 哑光不规则积雪小块（平衡密度与通透度，半透明边缘消退，透出枕木碎石，零镜面反光）
// =========================================================================
function drawMatteSnowDriftsStatic(ctx) {
    const { zSlp } = EAST_STATION_TRACK_SPEC;

    SNOW_DRIFTS.forEach((d) => {
        const zSnow = zSlp + 0.13 + d.thick * 0.30;

        // (a) 外缘半透明薄霜消退过渡
        const featherPts = buildIrregularSnowPts(d.cx, d.cy, d.rx + 2.1, d.ry + 1.15, zSlp + 0.08, d.seed + 1.1);
        traceSmoothClosed(ctx, featherPts);
        ctx.fillStyle = `rgba(192, 210, 226, ${(0.27 * d.thick).toFixed(2)})`;
        ctx.fill();

        // (b) 积雪浅冷影底缘
        const shadowPts = buildIrregularSnowPts(d.cx + 0.3, d.cy + 0.55, d.rx * 0.94, d.ry * 0.92, zSlp + 0.11, d.seed);
        traceSmoothClosed(ctx, shadowPts);
        ctx.fillStyle = `rgba(116, 138, 160, ${(0.34 * d.thick).toFixed(2)})`;
        ctx.fill();

        // (c) 积雪主体（半透明哑光粉雪，不规则风蚀形状）
        const bodyPts = buildIrregularSnowPts(d.cx, d.cy, d.rx * 0.91, d.ry * 0.89, zSnow, d.seed);
        const cPt = proj3D(d.cx, d.cy, zSnow);
        const sGrad = ctx.createLinearGradient(cPt.x, cPt.y - d.ry * 1.1, cPt.x, cPt.y + d.ry * 1.1);
        sGrad.addColorStop(0.00, `rgba(234, 242, 249, ${(0.80 * d.thick).toFixed(2)})`);
        sGrad.addColorStop(0.58, `rgba(208, 222, 235, ${(0.70 * d.thick).toFixed(2)})`);
        sGrad.addColorStop(1.00, `rgba(168, 188, 208, ${(0.54 * d.thick).toFixed(2)})`);
        traceSmoothClosed(ctx, bodyPts);
        ctx.fillStyle = sGrad;
        ctx.fill();

        // (d) 偏心略厚小雪脊（哑光柔和）
        if (d.thick >= 0.66) {
            const crestPts = buildIrregularSnowPts(d.cx - d.rx * 0.14, d.cy - d.ry * 0.12, d.rx * 0.46, d.ry * 0.42, zSnow + 0.22, d.seed + 7.7);
            traceSmoothClosed(ctx, crestPts);
            ctx.fillStyle = `rgba(242, 248, 253, ${(0.50 * d.thick).toFixed(2)})`;
            ctx.fill();
        }

        // (e) 外缘零星干雪碎斑（自然消退）
        for (let k = 0; k < 6; k++) {
            const ks = d.seed * 3.1 + k * 9.7;
            const ang = trHash(ks) * Math.PI * 2;
            const dist = 0.88 + trHash(ks + 2.3) * 0.45;
            const sp = proj3D(d.cx + Math.cos(ang) * d.rx * dist, d.cy + Math.sin(ang) * d.ry * dist, zSlp + 0.1);
            const r = 0.46 + trHash(ks + 4.1) * 0.72;
            ctx.fillStyle = 'rgba(220, 232, 242, 0.40)';
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, r, 0, Math.PI * 2);
            ctx.fill();
        }
    });
}

// =========================================================================
// 7A. 道岔底层滑床板（绘于基本轨之前，使钢轨压在润滑滑床板之上）
// =========================================================================
function drawTurnoutSlidePlates(ctx) {
    const { railHalfGauge, zSlp, turnoutToeX } = EAST_STATION_TRACK_SPEC;
    for (let sx = turnoutToeX - 2; sx <= turnoutToeX + 46; sx += 9.2) {
        [-railHalfGauge, railHalfGauge].forEach((ry) => {
            drawTopQuad(ctx, sx - 0.8, sx + 4.3, ry - 2.4, ry + 2.8, zSlp + 0.12, '#171c22', '#0b0e13', 0.4);
            drawTopQuad(ctx, sx - 0.2, sx + 3.6, ry - 1.4, ry + 1.8, zSlp + 0.14, 'rgba(46, 54, 64, 0.38)', null);
        });
    }
}

// =========================================================================
// 7B. 道岔上部机械部件（尖轨与连接拉杆、侧股分岔轨、铸造锰钢辙叉+翼轨+护轨、СП-6М 转辙机）
//     绘于基本轨之后，确保辙叉轮缘槽、V型心轨与尖轨拉杆清晰呈现不被基本轨覆盖
// =========================================================================
function drawTurnoutMechanism(ctx) {
    const {
        railHalfGauge, zSlp, zRail, turnoutToeX, turnoutFrogX, turnoutEndX,
    } = EAST_STATION_TRACK_SPEC;

    // 7B. 尖轨（остряки）与 3 道横贯钢拉杆（стрелочные тяги）
    //     本道岔开通直股（主支线）：北尖轨紧密贴合北基本轨，南尖轨斥离南基本轨留出明显轮缘槽间隙
    const bladeLen = 48.0;
    const bladeEndX = turnoutToeX + bladeLen; // 294

    // 3 道钢制连接拉杆（第一杆为转辙机主动作杆，沉稳暗铁油润色）
    [turnoutToeX + 4.5, turnoutToeX + 19.0, turnoutToeX + 34.0].forEach((rx, ri) => {
        const yN = -railHalfGauge + 1.0 + ri * 0.45;
        const yS = railHalfGauge - 3.0 + ri * 0.35;
        drawTopQuad(ctx, rx - 0.85, rx + 0.85, yN, yS, zSlp + 0.35, ri === 0 ? '#353d46' : '#293038', '#0c1016', 0.45);
        // 拉杆端部耳铁与暗铁销轴
        [yN + 0.6, yS - 0.6].forEach((ly) => {
            const p = proj3D(rx, ly, zSlp + 0.45);
            ctx.fillStyle = '#323941';
            ctx.fillRect(p.x - 1.0, p.y - 0.7, 2.0, 1.4);
        });
    });

    // 南侧斥离尖轨（自然深炭铁钢本色 + 暗锈腰，彻底无发白）
    const sBladePts = [
        proj3D(turnoutToeX, railHalfGauge - 3.3, zRail + 0.06),
        proj3D(bladeEndX, railHalfGauge + turnoutBranchOffsetY(bladeEndX) - 0.55, zRail + 0.06),
        proj3D(bladeEndX, railHalfGauge + turnoutBranchOffsetY(bladeEndX) + 0.55, zRail + 0.06),
        proj3D(turnoutToeX, railHalfGauge - 2.6, zRail + 0.06),
    ];
    fillStrokePoly(ctx, sBladePts, '#30363c', '#3d1d12', 0.55);

    // 北侧密贴尖轨（沿北基本轨内缘逐渐楔出分岔北轨）
    const nBladePts = [
        proj3D(turnoutToeX, -railHalfGauge + 0.65, zRail + 0.06),
        proj3D(bladeEndX, -railHalfGauge + turnoutBranchOffsetY(bladeEndX) - 0.5, zRail + 0.06),
        proj3D(bladeEndX, -railHalfGauge + turnoutBranchOffsetY(bladeEndX) + 0.55, zRail + 0.06),
        proj3D(turnoutToeX, -railHalfGauge + 1.25, zRail + 0.06),
    ];
    fillStrokePoly(ctx, nBladePts, '#32383e', '#3d1d12', 0.55);

    // 7C. 侧股分岔双轨（自然深炭铁钢 + 暗锈轨腰）
    const segs = 14;
    const drawCurvedRail = (baseY) => {
        // 轨底锈翼 + 轨腰暗锈
        ctx.strokeStyle = '#401e13';
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'butt';
        ctx.beginPath();
        for (let i = 0; i <= segs; i++) {
            const x = bladeEndX + (turnoutEndX - bladeEndX) * (i / segs);
            const y3d = baseY + turnoutBranchOffsetY(x);
            const p = proj3D(x, y3d + 0.35, zSlp + 0.35);
            if (i === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();

        // 轨顶自然深炭铁钢面
        ctx.strokeStyle = '#30363c';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let i = 0; i <= segs; i++) {
            const x = bladeEndX + (turnoutEndX - bladeEndX) * (i / segs);
            const y3d = baseY + turnoutBranchOffsetY(x);
            const p = proj3D(x, y3d, zRail + 0.04);
            if (i === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
    };
    drawCurvedRail(-railHalfGauge);
    drawCurvedRail(railHalfGauge);

    // 7D. 铸造锰钢辙叉（Крестовина）+ 翼轨（Усовики）
    const fx = turnoutFrogX;
    drawTopQuad(ctx, fx - 13.0, fx + 16.0, railHalfGauge - 3.6, railHalfGauge + 4.4, zSlp + 0.22, '#21272f', '#0b0f14', 0.55);
    drawTopQuad(ctx, fx - 10.5, fx + 13.0, railHalfGauge - 2.1, railHalfGauge + 2.4, zSlp + 0.28, '#080b10', null);
    fillStrokePoly(ctx, [
        proj3D(fx - 1.5, railHalfGauge + 0.1, zRail + 0.12),
        proj3D(fx + 14.5, railHalfGauge - 0.85, zRail + 0.12),
        proj3D(fx + 14.5, railHalfGauge + 3.2, zRail + 0.12),
    ], '#2d333a', '#351c13', 0.65);
    fillStrokePoly(ctx, [
        proj3D(fx - 1.0, railHalfGauge + 0.15, zRail + 0.15),
        proj3D(fx + 12.5, railHalfGauge - 0.4, zRail + 0.15),
        proj3D(fx + 12.5, railHalfGauge + 1.8, zRail + 0.15),
    ], '#353c43', null);

    // 辙叉两侧外展翼轨（Усовики）
    const wingTopPts = [
        proj3D(fx - 11.5, railHalfGauge - 2.2, zRail + 0.1),
        proj3D(fx - 1.5,  railHalfGauge - 1.4, zRail + 0.1),
        proj3D(fx + 5.5,  railHalfGauge - 2.5, zRail + 0.1),
    ];
    const wingBotPts = [
        proj3D(fx - 11.5, railHalfGauge + 1.8, zRail + 0.1),
        proj3D(fx - 1.5,  railHalfGauge + 1.5, zRail + 0.1),
        proj3D(fx + 6.5,  railHalfGauge + 3.6, zRail + 0.1),
    ];
    [wingTopPts, wingBotPts].forEach((wpts) => {
        ctx.strokeStyle = '#421f13';
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.moveTo(wpts[0].x, wpts[0].y);
        ctx.lineTo(wpts[1].x, wpts[1].y);
        ctx.lineTo(wpts[2].x, wpts[2].y);
        ctx.stroke();

        ctx.strokeStyle = '#333940';
        ctx.lineWidth = 1.05;
        ctx.stroke();
    });

    // 7E. 对侧护轨（Контррельс）
    const gx0 = fx - 14.0;
    const gx1 = fx + 15.0;
    const gy = -railHalfGauge + 1.85;
    const guardPts = [
        proj3D(gx0 - 3.2, gy + 1.4, zRail + 0.08),
        proj3D(gx0,       gy,       zRail + 0.08),
        proj3D(gx1,       gy,       zRail + 0.08),
        proj3D(gx1 + 3.2, gy + 1.4, zRail + 0.08),
    ];
    [gx0 + 3.0, gx0 + 11.0, gx0 + 19.0, gx1 - 2.0].forEach((bx) => {
        drawTopQuad(ctx, bx - 1.1, bx + 1.1, -railHalfGauge + 0.4, gy + 0.2, zSlp + 0.35, '#2b323b', '#0d131c', 0.4);
    });
    ctx.strokeStyle = '#401e13';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(guardPts[0].x, guardPts[0].y);
    for (let i = 1; i < guardPts.length; i++) ctx.lineTo(guardPts[i].x, guardPts[i].y);
    ctx.stroke();
    ctx.strokeStyle = '#31373e';
    ctx.lineWidth = 0.95;
    ctx.stroke();

    // 7F. 电动转辙机（苏联 СП-6М 型，安装于北侧加长钢托枕 x = 246..263, y3d = -17.0..-11.6）
    const pmX0 = turnoutToeX + 0.5;  // 246.5
    const pmX1 = turnoutToeX + 17.0; // 263.0
    const pmY0 = -16.8;
    const pmY1 = -11.5;

    // 基础角钢安装托架（гарнитура）
    drawTopQuad(ctx, pmX0 - 2.2, pmX1 + 2.2, pmY0 - 0.6, -railHalfGauge, zSlp + 0.16, '#212a34', '#0b1018', 0.5);
    // 动作杆与表示杆（рабочая и контрольная тяги，直连尖轨，暗油钢色不发白）
    [pmX0 + 4.0, pmX0 + 11.5].forEach((rodX, idx) => {
        drawTopQuad(ctx, rodX - 0.85, rodX + 0.85, pmY1 - 0.4, -railHalfGauge + 1.2, zSlp + 0.55, idx === 0 ? '#3e4752' : '#313942', '#0d131c', 0.45);
        // 防尘橡胶护套
        drawTopQuad(ctx, rodX - 1.2, rodX + 1.2, pmY1 - 0.2, pmY1 + 1.3, zSlp + 0.65, '#191f28', null);
    });

    // СП-6М 铸铁防雪防水外壳主体（3D 盒体，工业灰蓝烤漆带磨耗与铆钉筋）
    drawBox3D(ctx, pmX0, pmX1, pmY0, pmY1, zSlp + 0.2, 4.4, {
        topFill: '#3b4c5e',
        sideFill: '#1d2937',
        endFill: '#293748',
        lw: 0.7,
    });
    // 顶部铸铁加强筋与防雨顶盖
    drawTopQuad(ctx, pmX0 + 0.8, pmX1 - 0.8, pmY0 + 0.7, pmY1 - 0.7, 4.52, '#4d6074', '#131b26', 0.5);
    for (let rx = pmX0 + 3.2; rx < pmX1 - 2.0; rx += 3.6) {
        const p1 = proj3D(rx, pmY0 + 1.0, 4.58);
        const p2 = proj3D(rx, pmY1 - 1.0, 4.58);
        ctx.strokeStyle = 'rgba(194, 210, 226, 0.34)';
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
    }
    // 手摇把（курбель）安全盖板与黄黑警示边角
    drawTopQuad(ctx, pmX1 - 4.6, pmX1 - 1.4, pmY0 + 1.2, pmY1 - 1.2, 4.62, '#2a3746', '#0e141d', 0.45);
    drawSideQuad(ctx, pmX0 + 0.8, pmX0 + 4.4, pmY1 + 0.05, 1.0, 3.2, '#d99b1e', null);
    drawSideQuad(ctx, pmX0 + 2.0, pmX0 + 3.1, pmY1 + 0.08, 1.0, 3.2, '#111827', null);

    // 铠装电缆引入盒（кабельная муфта）与向北引出的波纹穿线管
    drawBox3D(ctx, pmX0 - 3.2, pmX0, pmY0 + 1.2, pmY0 + 3.8, zSlp + 0.2, 2.2, {
        topFill: '#2d3a48',
        sideFill: '#17202b',
        endFill: '#1f2b38',
        shadow: false,
        lw: 0.55,
    });
    const cabA = proj3D(pmX0 - 2.0, pmY0 + 1.4, zSlp + 0.5);
    const cabB = proj3D(pmX0 - 7.5, pmY0 - 1.5, zSlp + 0.2);
    ctx.strokeStyle = '#18202a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cabA.x, cabA.y);
    ctx.lineTo(cabB.x, cabB.y);
    ctx.stroke();
}

// =========================================================================
// 8. 两条主支线钢轨（轨底/轨腰锈色 + 鱼尾板螺栓接头 + 无雪磨亮反光轨顶）
//    绘制于积雪/冰面之后，确保钢轨顶面 100% 无雪且持续磨亮反光！
// =========================================================================
function drawSteelRails(ctx) {
    const { xStart, xEnd, railHalfGauge, zSlp, zRail } = EAST_STATION_TRACK_SPEC;
    const x0 = xStart + 0.6;
    const x1 = xEnd - 0.6;

    [-railHalfGauge, railHalfGauge].forEach((ry) => {
        // (a) 钢轨投影暗影
        drawTopQuad(ctx, x0, x1, ry + 0.75, ry + 2.15, zSlp + 0.1, 'rgba(4, 7, 12, 0.64)', null);

        // (b) 轨底暗锈翼缘（深氧化铁锈色，避免亮橙反衬出冷白对比）
        drawTopQuad(ctx, x0, x1, ry - 1.35, ry + 1.35, zSlp + 0.14, '#381b12', null);
        drawTopQuad(ctx, x0, x1, ry - 1.05, ry - 0.65, zSlp + 0.18, '#4c2416', null);

        // (c) 轨腰南侧立面（沉稳暗铁锈红褐色）
        drawSideQuad(ctx, x0, x1, ry + 0.62, zSlp + 0.15, zRail - 0.12, '#452014', null);
        drawSideQuad(ctx, x0, x1, ry + 0.65, zSlp + 0.15, zSlp + 0.52, '#2a120b', null);

        // (d) 钢轨接头鱼尾板（накладки стыковые，深暗铁螺栓）
        [62.0, 168.0, 310.0, 424.0].forEach((jx) => {
            drawSideQuad(ctx, jx - 3.6, jx + 3.6, ry + 0.88, zSlp + 0.2, zRail - 0.1, '#3a1d13', '#120b08', 0.4);
            [-2.4, -0.8, 0.8, 2.4].forEach((bo) => {
                const bp = proj3D(jx + bo, ry + 0.96, zSlp + 0.58);
                ctx.fillStyle = '#333a42';
                ctx.fillRect(bp.x - 0.35, bp.y - 0.35, 0.7, 0.7);
            });
        });

        // (e) 轨顶（真实暗环境下的深炭铁/枪钢本色，无冷蓝提亮带、无反光白条，仅做暗锈与潮湿压暗）
        drawTopQuad(ctx, x0, x1, ry - 0.74, ry + 0.74, zRail, '#292e34', null);
        drawTopQuad(ctx, x0, x1, ry - 0.45, ry + 0.26, zRail + 0.03, '#33383e', null);
        // 踏面边沿氧化暗锈
        drawTopQuad(ctx, x0, x1, ry + 0.18, ry + 0.66, zRail + 0.04, 'rgba(84, 39, 22, 0.48)', null);

        // 靠近尽头车挡段（x = -10..+82，少走车）：渐进暗锈层
        for (let rx = x0; rx < 82; rx += 14) {
            const tEnd = Math.max(0, 1 - (rx - x0) / 92);
            const segEnd = Math.min(82, rx + 14.5);
            drawTopQuad(ctx, rx, segEnd, ry - 0.64, ry + 0.64, zRail + 0.05, `rgba(88, 42, 22, ${(0.50 * tEnd).toFixed(2)})`, null);
        }

        // 沿线零星暗锈与潮湿发暗段（纯压暗湿润与氧化暗锈，彻底杜绝发白）
        [
            [44, 68, 'wet'],
            [128, 158, 'wet'],
            [212, 236, 'wet'],
            [316, 340, 'wet'],
            [416, 444, 'wet'],
            [102, 120, 'rust'],
            [282, 304, 'rust'],
            [452, 476, 'rust'],
        ].forEach(([a, b, kind]) => {
            if (kind === 'wet') {
                drawTopQuad(ctx, a, b, ry - 0.60, ry + 0.60, zRail + 0.06, 'rgba(8, 12, 16, 0.46)', null);
            } else {
                drawTopQuad(ctx, a, b, ry - 0.58, ry + 0.58, zRail + 0.06, 'rgba(86, 40, 22, 0.42)', null);
            }
        });
    });
}

// =========================================================================
// 9. SW 尽头重型钢构车挡（Тупиковый упор，立于铁轨西南尽头 x = -11.0..+7.0）
//    完整缓冲结构：A 型斜撑钢轨梁、角钢加强板、交叉拉撑、防撞警示横梁、对轨双圆盘弹簧缓冲器、尽头标牌
// =========================================================================
function drawDeadEndBufferStop(ctx) {
    const { bufferStopX, railHalfGauge, zSlp, zRail } = EAST_STATION_TRACK_SPEC;
    const bx = bufferStopX; // -3.5

    // (a) 车挡接地阴影
    drawTopQuad(ctx, bx - 7.4, bx + 10.5, -railHalfGauge - 3.6, railHalfGauge + 4.0, zSlp + 0.12, 'rgba(3, 6, 12, 0.58)', null);

    // (b) 底部横向加固槽钢枕梁（锁紧双轨，抗冲击滑移）
    [-6.6, 5.8].forEach((ax) => {
        drawBox3D(ctx, bx + ax - 1.0, bx + ax + 1.0, -railHalfGauge - 2.4, railHalfGauge + 2.4, zSlp + 0.15, zRail + 1.4, {
            topFill: '#3b4a5b',
            sideFill: '#1a232e',
            endFill: '#24303e',
            shadow: false,
            lw: 0.55,
        });
    });

    // (c) 远侧与近侧重型 A 型斜撑钢梁（前撑接迎车侧 x = bx+9.2，后拉撑锚固于尽头 x = bx-6.8）
    const drawAFrameLeg = (ry) => {
        const pRear = proj3D(bx - 6.8, ry, zRail + 0.4);
        const pTop  = proj3D(bx - 0.6, ry, 13.8);
        const pFront = proj3D(bx + 9.2, ry, zRail + 0.4);
        const pMid  = proj3D(bx + 3.4, ry, 7.6);
        const pRearMid = proj3D(bx - 4.0, ry, 6.4);

        // 暗钢外轮廓 + 工字钢翼缘
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#0c121b';
        ctx.lineWidth = 3.6;
        ctx.beginPath();
        ctx.moveTo(pRear.x, pRear.y);
        ctx.lineTo(pTop.x, pTop.y);
        ctx.lineTo(pFront.x, pFront.y);
        ctx.stroke();

        // 主钢梁（微带铁锈工业钢蓝灰）
        ctx.strokeStyle = '#47596d';
        ctx.lineWidth = 2.0;
        ctx.stroke();

        // 受光脊微棱（沉稳不刺眼）
        ctx.strokeStyle = '#526478';
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.moveTo(pRear.x - 0.3, pRear.y - 0.4);
        ctx.lineTo(pTop.x - 0.3, pTop.y - 0.4);
        ctx.lineTo(pFront.x - 0.3, pFront.y - 0.4);
        ctx.stroke();

        // 中腰水平加强拉撑
        ctx.strokeStyle = '#2d3b4b';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(pRearMid.x, pRearMid.y);
        ctx.lineTo(pMid.x, pMid.y);
        ctx.stroke();

        // 轨脚铆接角铁护板（带锈渍）
        [bx - 6.8, bx + 9.2].forEach((fx) => {
            drawBox3D(ctx, fx - 1.5, fx + 1.5, ry - 1.5, ry + 1.5, zRail, zRail + 2.4, {
                topFill: '#5d3828',
                sideFill: '#291a14',
                endFill: '#3b251c',
                shadow: false,
                lw: 0.45,
            });
        });
    };

    // 先画远侧 A 型架 + 内部斜 X 交叉拉杆
    drawAFrameLeg(-railHalfGauge);
    const xA1 = proj3D(bx - 3.6, -railHalfGauge, 6.2);
    const xA2 = proj3D(bx + 2.6,  railHalfGauge, 7.2);
    const xB1 = proj3D(bx - 3.6,  railHalfGauge, 6.2);
    const xB2 = proj3D(bx + 2.6, -railHalfGauge, 7.2);
    ctx.strokeStyle = '#263445';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(xA1.x, xA1.y); ctx.lineTo(xA2.x, xA2.y);
    ctx.moveTo(xB1.x, xB1.y); ctx.lineTo(xB2.x, xB2.y);
    ctx.stroke();

    // (d) 重型防撞缓冲横梁（朝向 NE 来车端，高度 z = 9.0..15.2，横跨 y3d = ±11.6）
    drawBox3D(ctx, bx - 2.4, bx + 1.4, -railHalfGauge - 3.1, railHalfGauge + 3.1, 9.0, 15.2, {
        topFill: '#45596e',
        sideFill: '#1a2533',
        endFill: '#263547',
        shadow: false,
        lw: 0.8,
    });
    // 横梁背面（SW 可见端面）黄黑斜纹警示与加强肋（略带风化磨损）
    for (let hy = -railHalfGauge - 2.2; hy <= railHalfGauge + 0.8; hy += 4.2) {
        drawEndQuad(ctx, bx - 2.44, hy, hy + 2.0, 9.8, 14.4, '#d49d1d', null);
    }
    // 横梁顶面轻微薄霜
    drawTopQuad(ctx, bx - 1.8, bx + 0.7, -railHalfGauge - 1.2, railHalfGauge * 0.4, 15.32, 'rgba(222, 234, 244, 0.42)', null);

    // (e) 迎车侧（NE 端面）对轨双圆盘弹簧缓冲器（精准位于 y3d = ±8.5）
    [-railHalfGauge, railHalfGauge].forEach((ry) => {
        // 缓冲筒（弹簧外壳）
        drawBox3D(ctx, bx + 1.4, bx + 4.8, ry - 1.9, ry + 1.9, 10.2, 14.0, {
            topFill: '#4f6277',
            sideFill: '#1e2a38',
            endFill: '#2c3c4f',
            shadow: false,
            lw: 0.6,
        });
        // 宽钢缓冲圆盘（буферная тарелка）
        drawBox3D(ctx, bx + 4.6, bx + 6.0, ry - 2.8, ry + 2.8, 9.4, 14.8, {
            topFill: '#96a8bc',
            sideFill: '#334355',
            endFill: '#4d6075',
            shadow: false,
            lw: 0.6,
        });
    });

    // 后画近侧 A 型架确保正确 2.5D 遮挡
    drawAFrameLeg(railHalfGauge);

    // (f) 车挡顶部红白铁路尽头停标志牌（указатель путевого заграждения）
    drawCylinder3D(ctx, bx - 0.5, 0, 0.65, 15.2, 17.0, {
        topFill: '#546476',
        sideLit: '#4b5a6c',
        sideMid: '#242e3b',
        sideDark: '#121821',
        shadow: false,
        lw: 0.45,
    });
    drawBox3D(ctx, bx - 1.3, bx + 0.3, -3.2, 3.2, 16.8, 21.4, {
        topFill: '#d1dbe6',
        sideFill: '#1f2937',
        endFill: '#b91c1c',
        shadow: false,
        lw: 0.65,
    });
    drawEndQuad(ctx, bx - 1.35, -2.5, 2.5, 17.5, 20.7, '#dc2626', '#e2e8f0', 0.65);
    drawEndQuad(ctx, bx - 1.38, -2.2, 2.2, 18.7, 19.5, '#f1f5f9', null);
}

// =========================================================================
// 10. 铁路信号灯静态本体（混凝土基座、变压器箱、黑白条纹灯柱、双灯位灯头与深遮檐）
//     位置：道岔尖轨前方北肩（x = 206.0, y3d = -14.6），动态层叠加红绿光学切换与雪面溢光
// =========================================================================
function drawRailwaySignalStatic(ctx) {
    const { signalX, signalY3d, zBal } = EAST_STATION_TRACK_SPEC;
    const sx = signalX;
    const sy = signalY3d;

    // (a) 预制混凝土基础墩（带锚栓与积雪边角）
    drawBox3D(ctx, sx - 4.0, sx + 4.0, sy - 2.6, sy + 2.6, zBal, 1.4, {
        topFill: '#5f6b78',
        sideFill: '#2f3842',
        endFill: '#3f4a56',
        lw: 0.65,
    });
    // 基础墩顶面 4 颗锚栓与雪帽一角
    [[-2.8, -1.6], [2.8, -1.6], [-2.8, 1.6], [2.8, 1.6]].forEach(([ox, oy]) => {
        const bp = proj3D(sx + ox, sy + oy, 1.5);
        ctx.fillStyle = '#1b2430';
        ctx.fillRect(bp.x - 0.55, bp.y - 0.55, 1.1, 1.1);
    });
    drawTopQuad(ctx, sx - 3.4, sx - 1.0, sy - 2.0, sy - 0.5, 1.52, 'rgba(220, 234, 244, 0.42)', null);

    // (b) 旁侧继电/变压器铁箱（трансформаторный ящик，紧邻灯柱东侧）
    drawBox3D(ctx, sx + 4.4, sx + 9.2, sy - 2.0, sy + 1.8, zBal + 0.4, 5.2, {
        topFill: '#475769',
        sideFill: '#1e2835',
        endFill: '#2c394a',
        lw: 0.6,
    });
    drawTopQuad(ctx, sx + 5.0, sx + 8.2, sy - 1.4, sy + 0.6, 5.3, 'rgba(218, 230, 242, 0.36)', null);

    // (c) 信号机灯柱（垂直世界向上圆柱钢杆，带经典黑白警示环带）
    drawCylinder3D(ctx, sx, sy, 1.35, 1.4, 21.0, {
        topFill: '#64748b',
        sideLit: '#94a3b8',
        sideMid: '#475569',
        sideDark: '#1e293b',
        shadow: false,
        lw: 0.6,
    });
    // 灯柱黑白分段条纹（经典铁路信号柱辨识涂装）
    [4.2, 8.6].forEach((zb) => {
        drawCylinder3D(ctx, sx, sy, 1.38, zb, zb + 2.2, {
            topFill: '#111827',
            sideLit: '#2b3441',
            sideMid: '#151b24',
            sideDark: '#090d14',
            shadow: false,
            stroke: null,
        });
    });
    [6.4, 10.8].forEach((zw) => {
        drawCylinder3D(ctx, sx, sy, 1.38, zw, zw + 2.2, {
            topFill: '#cbd5e1',
            sideLit: '#e2e8f0',
            sideMid: '#94a3b8',
            sideDark: '#475569',
            shadow: false,
            stroke: null,
        });
    });

    // (d) 信号灯头与黑色白边背景板（фоновый щит，z = 11.4..25.6）
    //     灯头整体微朝 SW 来车/站台观察方向展现，清晰可见上下双光学灯孔与突出圆柱遮檐
    drawBox3D(ctx, sx - 2.4, sx + 2.4, sy - 2.9, sy + 2.9, 11.4, 25.6, {
        topFill: '#2c3846',
        sideFill: '#101620',
        endFill: '#182230',
        shadow: false,
        lw: 0.75,
    });
    // 背景板白色镶边轮廓（SW 观察面清晰可辨）
    drawEndQuad(ctx, sx - 2.45, sy - 2.75, sy + 2.75, 11.8, 25.2, '#0b1018', '#cbd5e1', 0.65);

    // 顶面轻微薄霜
    drawTopQuad(ctx, sx - 1.8, sx + 1.4, sy - 2.0, sy + 1.2, 25.72, 'rgba(228, 238, 246, 0.44)', null);

    // (e) 上下两处光学灯位凹槽与深圆弧遮檐（遮檐向外突出 3.6px 保护红/绿镜片）
    //     上位 z = 21.4（红灯），下位 z = 15.6（绿灯）
    [21.4, 15.6].forEach((lz) => {
        // 凹陷灯孔底框
        const lc = proj3D(sx - 2.5, sy, lz);
        ctx.fillStyle = '#070b11';
        ctx.beginPath();
        ctx.arc(lc.x, lc.y, 1.95, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 0.6;
        ctx.stroke();

        // 突出遮檐顶盖与侧翼（3D 遮光罩，向 SW 方向伸出 sx - 5.6）
        drawTopQuad(ctx, sx - 5.6, sx - 2.3, sy - 2.15, sy + 2.15, lz + 2.05, '#2b3746', '#0b1018', 0.6);
        drawSideQuad(ctx, sx - 5.2, sx - 2.3, sy + 2.15, lz + 0.2, lz + 2.05, '#121a26', '#090d14', 0.55);
        // 遮檐前沿亮钢折边
        const vhA = proj3D(sx - 5.6, sy - 2.0, lz + 2.05);
        const vhB = proj3D(sx - 5.6, sy + 2.0, lz + 2.05);
        ctx.strokeStyle = 'rgba(186, 204, 224, 0.52)';
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        ctx.moveTo(vhA.x, vhA.y);
        ctx.lineTo(vhB.x, vhB.y);
        ctx.stroke();
    });
}

// 完整静态组装（严格由底至顶材质层序：碎石道床 -> 融化底湿 -> 枕木与扣件 -> 融水水洼 -> 半透明冰面 -> 哑光积雪 -> 道岔滑床板 -> 磨亮无雪钢轨 -> 道岔尖轨/辙叉/转辙机 -> 尽头车挡 -> 信号灯本体）
function drawEastStationTrackStatic(ctx) {
    drawBallastBed(ctx);
    drawMeltWetnessUnderlayer(ctx);
    drawSleepersAndFasteners(ctx);
    drawMeltPuddlesStatic(ctx);
    drawIceSheetsStatic(ctx);
    drawMatteSnowDriftsStatic(ctx);
    drawTurnoutSlidePlates(ctx);
    drawSteelRails(ctx);
    drawTurnoutMechanism(ctx);
    drawDeadEndBufferStop(ctx);
    drawRailwaySignalStatic(ctx);
}

// =========================================================================
// 动态层：
//   1. 冰面与融水水洼反光随环境光线缓慢微动（非同步低频波，克制真实）
//   2. 铁路信号灯红绿真实联锁切换（长亮稳定 -> 继电器短暂切换暗隔 -> 另一灯位亮起）+ 下方雪/冰/轨面红绿溢光
// =========================================================================
function drawEastStationTrackDynamic(ctx, time) {
    const { zBal, signalX, signalY3d, railHalfGauge, zRail } = EAST_STATION_TRACK_SPEC;

    // 1. 冰面缓慢光线微动反光（极克制冷蓝微光随时间缓移，不发白）
    const zIce = zBal + 0.62;
    ICE_SHEETS.forEach((ic) => {
        const wave = 0.5 + 0.5 * Math.sin(time * 0.78 + ic.phase);
        const shift = Math.sin(time * 0.42 + ic.phase) * ic.rx * 0.22;
        const p = proj3D(ic.cx + shift, ic.cy - ic.ry * 0.10, zIce + 0.06);

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(ic.glintAng);
        const alpha = 0.05 + 0.13 * Math.pow(wave, 2.1);
        const g = ctx.createLinearGradient(-ic.rx * 0.5, 0, ic.rx * 0.5, 0);
        g.addColorStop(0.0, 'rgba(182, 220, 244, 0)');
        g.addColorStop(0.5, `rgba(208, 238, 254, ${alpha.toFixed(3)})`);
        g.addColorStop(1.0, 'rgba(182, 220, 244, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(-ic.rx * 0.5, -ic.ry * 0.48, ic.rx * 1.0, ic.ry * 0.96);
        ctx.restore();
    });

    // 2. 融水水洼柔和微光涟漪（暗调水面微反光）
    const zPuddle = zBal + 0.35;
    MELT_PUDDLES.forEach((p) => {
        const pulse = 0.5 + 0.5 * Math.sin(time * 0.95 + p.phase);
        const driftX = Math.cos(time * 0.52 + p.phase) * p.rx * 0.16;
        const cp = proj3D(p.cx + driftX, p.cy - p.ry * 0.08, zPuddle + 0.05);
        const a = 0.05 + 0.10 * pulse;
        ctx.fillStyle = `rgba(150, 198, 232, ${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(cp.x, cp.y, p.rx * (0.31 + 0.06 * pulse), p.ry * 0.21, -0.15, 0, Math.PI * 2);
        ctx.fill();
    });

    // 3. 铁路信号灯红绿联锁切换（真实周期 18.8s：绿灯 9.4s -> 0.35s 继电器切换 -> 红灯 8.7s -> 0.35s 切换）
    const cycle = 18.8;
    const tMod = ((time % cycle) + cycle) % cycle;
    let greenIntensity = 0.0;
    let redIntensity = 0.0;

    if (tMod < 9.4) {
        // 绿灯稳态（带极微弱光学灯丝活度）
        greenIntensity = 0.95 + 0.05 * Math.sin(time * 3.1);
    } else if (tMod < 9.75) {
        // 绿 -> 红 继电器切换（0.15s 熄灭 + 0.08s 暗隔 + 0.12s 红灯起亮）
        const u = tMod - 9.4;
        if (u < 0.14) greenIntensity = (1 - u / 0.14) * 0.9;
        else if (u > 0.22) redIntensity = ((u - 0.22) / 0.13) * 0.95;
    } else if (tMod < 18.45) {
        // 红灯稳态
        redIntensity = 0.95 + 0.05 * Math.sin(time * 2.8 + 1.2);
    } else {
        // 红 -> 绿 继电器切换
        const u = tMod - 18.45;
        if (u < 0.14) redIntensity = (1 - u / 0.14) * 0.9;
        else if (u > 0.22) greenIntensity = ((u - 0.22) / 0.13) * 0.95;
    }

    const glowRed   = getTrackGlowSprite('sig_red',   'rgba(255, 160, 160, 0.96)', 'rgba(239, 68, 68, 0.38)',  52);
    const glowGreen = getTrackGlowSprite('sig_green', 'rgba(187, 247, 208, 0.96)', 'rgba(34, 197, 94, 0.38)',  52);

    const pRed   = proj3D(signalX - 2.65, signalY3d, 21.4);
    const pGreen = proj3D(signalX - 2.65, signalY3d, 15.6);

    // 熄灭态深色菲涅尔光学玻璃底色
    ctx.fillStyle = '#2b0f12';
    ctx.beginPath(); ctx.arc(pRed.x, pRed.y, 1.55, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0c2618';
    ctx.beginPath(); ctx.arc(pGreen.x, pGreen.y, 1.55, 0, Math.PI * 2); ctx.fill();

    // 亮起态红灯 / 绿灯核心 + 菲涅尔内亮环 + 预烘焙径向光晕
    if (redIntensity > 0.01) {
        if (glowRed) {
            ctx.save();
            ctx.globalAlpha = 0.88 * redIntensity;
            ctx.drawImage(glowRed, pRed.x - 10.5, pRed.y - 10.5, 21.0, 21.0);
            ctx.restore();
        }
        ctx.fillStyle = `rgba(239, 68, 68, ${redIntensity.toFixed(3)})`;
        ctx.beginPath(); ctx.arc(pRed.x, pRed.y, 1.65, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = `rgba(254, 226, 226, ${(redIntensity * 0.95).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(pRed.x - 0.25, pRed.y - 0.25, 0.85, 0, Math.PI * 2); ctx.fill();

        // 红灯投射在下方积雪与北钢轨顶面的微弱红光溢色
        const spill = proj3D(signalX - 9.0, -railHalfGauge - 1.5, zRail);
        if (glowRed) {
            ctx.save();
            ctx.globalAlpha = 0.24 * redIntensity;
            ctx.drawImage(glowRed, spill.x - 14.0, spill.y - 8.5, 28.0, 17.0);
            ctx.restore();
        }
    }

    if (greenIntensity > 0.01) {
        if (glowGreen) {
            ctx.save();
            ctx.globalAlpha = 0.88 * greenIntensity;
            ctx.drawImage(glowGreen, pGreen.x - 10.5, pGreen.y - 10.5, 21.0, 21.0);
            ctx.restore();
        }
        ctx.fillStyle = `rgba(34, 197, 94, ${greenIntensity.toFixed(3)})`;
        ctx.beginPath(); ctx.arc(pGreen.x, pGreen.y, 1.65, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = `rgba(220, 252, 231, ${(greenIntensity * 0.95).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(pGreen.x - 0.25, pGreen.y - 0.25, 0.85, 0, Math.PI * 2); ctx.fill();

        // 绿灯投射在下方积雪与北钢轨顶面的微弱绿光溢色
        const spill = proj3D(signalX - 9.0, -railHalfGauge - 1.5, zRail);
        if (glowGreen) {
            ctx.save();
            ctx.globalAlpha = 0.24 * greenIntensity;
            ctx.drawImage(glowGreen, spill.x - 14.0, spill.y - 8.5, 28.0, 17.0);
            ctx.restore();
        }
    }
}

// =========================================================================
// 2.5× 超采样离屏静态烘焙缓存
//   覆盖范围：未缩放 x ∈ [-26 .. +492]，y ∈ [-36 .. +42]（含信号灯高度与道岔南侧宽道床/分岔轨）
// =========================================================================
const TRACK_CACHE_MIN_X = -26;
const TRACK_CACHE_MAX_X = 492;
const TRACK_CACHE_MIN_Y = -36;
const TRACK_CACHE_MAX_Y = 42;
const TRACK_CACHE_W = TRACK_CACHE_MAX_X - TRACK_CACHE_MIN_X; // 518
const TRACK_CACHE_H = TRACK_CACHE_MAX_Y - TRACK_CACHE_MIN_Y; // 78
const TRACK_CACHE_KEY = '__l8EastStationSidingTrackStatic_v11';

function getStationSidingStaticCanvas() {
    if (window[TRACK_CACHE_KEY]) return window[TRACK_CACHE_KEY];
    const SS = 2.5;
    const off = document.createElement('canvas');
    off.width = Math.ceil(TRACK_CACHE_W * SS);
    off.height = Math.ceil(TRACK_CACHE_H * SS);
    const octx = off.getContext('2d');
    octx.save();
    octx.scale(SS, SS);
    octx.translate(-TRACK_CACHE_MIN_X, -TRACK_CACHE_MIN_Y);
    drawEastStationTrackStatic(octx);
    octx.restore();
    window[TRACK_CACHE_KEY] = off;
    return off;
}

// =========================================================================
// 导出：Level 8 东侧房间 · 车站区冬日实装铁道道具工厂（纯视觉无碰撞）
// =========================================================================
export function getEastStationSidingTrackProp(opts = {}) {
    const spec = EAST_STATION_TRACK_SPEC;
    const originX = opts.originX ?? spec.originX;
    const originY = opts.originY ?? spec.originY;
    const angle = opts.angle ?? spec.angle;
    const { uniformScale, scaleShiftX, scaleShiftY, yGroundRef } = spec;

    // 经 1.14× 等比例放大与平移后的世界轴对齐包围盒（高效视口剔除，绝不误裁）
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const corners = [
        [TRACK_CACHE_MIN_X, TRACK_CACHE_MIN_Y],
        [TRACK_CACHE_MAX_X, TRACK_CACHE_MIN_Y],
        [TRACK_CACHE_MAX_X, TRACK_CACHE_MAX_Y],
        [TRACK_CACHE_MIN_X, TRACK_CACHE_MAX_Y],
    ].map(([lx, ly]) => {
        const sx = lx * uniformScale + scaleShiftX;
        const sy = (ly - yGroundRef) * uniformScale + yGroundRef + scaleShiftY;
        return {
            x: originX + sx * cosA - sy * sinA,
            y: originY + sx * sinA + sy * cosA,
        };
    });
    const worldMinX = Math.min(...corners.map((c) => c.x));
    const worldMaxX = Math.max(...corners.map((c) => c.x));
    const worldMinY = Math.min(...corners.map((c) => c.y));
    const worldMaxY = Math.max(...corners.map((c) => c.y));

    return {
        type: 'east_station_siding_track',
        cx: (worldMinX + worldMaxX) * 0.5,
        cy: (worldMinY + worldMaxY) * 0.5,
        x: worldMinX,
        y: worldMinY,
        w: worldMaxX - worldMinX,
        h: worldMaxY - worldMinY,
        label: 'EAST STATION WINTER SIDING TRACK (TURNOUT + SIGNAL + BUFFER STOP)',
        displayName: 'STATION SIDING TRACK',
        noCollision: true,
        hideLabel: true,
        draw: (ctx) => {
            const camX = Math.max(0, window.cameraX || 0);
            const camY = Math.max(0, window.cameraY || 0);
            const vw = (typeof window !== 'undefined' && window.innerWidth) ? window.innerWidth : 1920;
            const vh = (typeof window !== 'undefined' && window.innerHeight) ? window.innerHeight : 1080;
            if (worldMaxX + 50 < camX || worldMinX - 50 > camX + vw || worldMaxY + 50 < camY || worldMinY - 50 > camY + vh) {
                return;
            }

            const staticCanvas = getStationSidingStaticCanvas();
            const time = (typeof performance !== 'undefined' && performance.now)
                ? (performance.now() * 0.001)
                : ((Date.now() - MODULE_START_MS) * 0.001);

            ctx.save();
            ctx.translate(originX, originY);
            ctx.rotate(angle);
            ctx.translate(scaleShiftX, scaleShiftY);
            ctx.translate(0, yGroundRef);
            ctx.scale(uniformScale, uniformScale);
            ctx.translate(0, -yGroundRef);
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(staticCanvas, TRACK_CACHE_MIN_X, TRACK_CACHE_MIN_Y, TRACK_CACHE_W, TRACK_CACHE_H);
            drawEastStationTrackDynamic(ctx, time);
            ctx.restore();
        },
    };
}
