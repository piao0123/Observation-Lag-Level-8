// =========================================================================
// Level 8 东侧房间 · 三角高架停机坪与 CV-22 特战型倾转旋翼机（低饱和深蓝图风格）
// 架构：动静双层烘焙（2x 超采样一次下采样至 1:1 逻辑缓存 + 每帧 1:1 平铺）、
//       视口剔除、全链路 shadowBlur = 0（光晕采用预烘焙径向渐变贴图）、
//       全内部尺寸相对基准边长 U 比例化，调用处单一配置对象驱动位置/朝向/缩放。
// =========================================================================

const BASE_UNIT_U = 312.0; // 实测占位三角最长边（西边）作为单位量 U

// 占位三角顶点（相对内心 2199.0, 1172.4 的无量纲 U 比例坐标，保持不变）
const REF_TRI_N = [
    { x: -0.17532, y: -0.45641 }, // 0: 西北顶角
    { x:  0.42917, y:  0.01795 }, // 1: 东尖端（对齐主控室中线）
    { x: -0.34712, y:  0.52885 }, // 2: 西南底角
];

const R_IN_N = 0.25096;        // 内切圆半径 / U (78.30 / 312.0)
const DECK_SCALE = 0.90;       // 混凝土坪面主体线性缩至占位的 90%
const NET_WIDTH_N = 0.04808;   // 周边安全网平伸宽度 = 15.0px / U
const OUTER_SCALE = DECK_SCALE + NET_WIDTH_N / R_IN_N; // 1.09157

// CV-22 相对停机坪内心的比例参数（保持既定偏东停靠格局：机头抵东尖端，旋翼探出南北斜边）
const AC_POS_N = { x: 0.01603, y: 0.01615 };
const AC_ROTOR_X_N = 0.03205;
const AC_ROTOR_Y_N = 0.28205;
const AC_ROTOR_R_N = 0.23077;

const TWO_PI = Math.PI * 2;
const MODULE_START_MS = Date.now();

// 将任意弧度归一化到 [0, 2π)，避免 Chromium/Skia 32 位 float 矩阵对超大时间戳弧度产生精度截断导致旋转冻结
function wrapAngle(rad) {
    return ((rad % TWO_PI) + TWO_PI) % TWO_PI;
}

// 预烘焙径向光晕贴图（替代 shadowBlur，克制收敛光晕、无霓虹溢散）
function getGlowSprite(key, innerRgba, midRgba, outerRgba) {
    if (!window.__l8HelipadGlowSpritesV3) window.__l8HelipadGlowSpritesV3 = {};
    if (window.__l8HelipadGlowSpritesV3[key]) return window.__l8HelipadGlowSpritesV3[key];
    const sz = 64;
    const c = document.createElement('canvas');
    c.width = sz;
    c.height = sz;
    const gctx = c.getContext('2d');
    const half = sz / 2;
    const grad = gctx.createRadialGradient(half, half, 1, half, half, half);
    grad.addColorStop(0, innerRgba);
    grad.addColorStop(0.32, midRgba);
    grad.addColorStop(1, outerRgba);
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, sz, sz);
    window.__l8HelipadGlowSpritesV3[key] = c;
    return c;
}

function drawGlowDot(ctx, sprite, x, y, radius, alpha) {
    if (alpha <= 0.01 || radius <= 0.1) return;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2);
    ctx.restore();
}

function getScaledTri(U, k) {
    return REF_TRI_N.map((p) => ({ x: p.x * U * k, y: p.y * U * k }));
}

function tracePoly(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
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

function lerpPt(a, b, t) {
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function edgeUnitInfo(a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    const tx = dx / len;
    const ty = dy / len;
    let nx = ty;
    let ny = -tx;
    const mx = (a.x + b.x) * 0.5;
    const my = (a.y + b.y) * 0.5;
    if (mx * nx + my * ny < 0) {
        nx = -nx;
        ny = -ny;
    }
    return { len, tx, ty, nx, ny };
}

// 预计算全部 TLOF 绿色边缘灯 & 东侧同色系引导灯位置
function buildHelipadLightLayout(U) {
    const deck = getScaledTri(U, DECK_SCALE);
    const outer = getScaledTri(U, OUTER_SCALE);
    const insetScale = DECK_SCALE - (0.0192 * U) / (R_IN_N * U);
    const lightTri = getScaledTri(U, insetScale);

    const edgeLights = [];
    for (let i = 1; i <= 5; i++) {
        const t = i / 6;
        const p = lerpPt(lightTri[2], lightTri[0], t);
        const distFromMid = Math.abs(t - 0.5) * 2;
        edgeLights.push({ x: p.x, y: p.y, phase: distFromMid * 0.24, corner: false });
    }
    edgeLights.push({ x: lightTri[0].x, y: lightTri[0].y, phase: 0.30, corner: true });
    edgeLights.push({ x: lightTri[2].x, y: lightTri[2].y, phase: 0.30, corner: true });

    for (let i = 1; i <= 4; i++) {
        const t = i / 5;
        const p = lerpPt(lightTri[0], lightTri[1], t);
        edgeLights.push({ x: p.x, y: p.y, phase: 0.34 + t * 0.42, corner: false });
    }
    for (let i = 1; i <= 5; i++) {
        const t = i / 6;
        const p = lerpPt(lightTri[2], lightTri[1], t);
        edgeLights.push({ x: p.x, y: p.y, phase: 0.34 + t * 0.42, corner: false });
    }
    edgeLights.push({ x: lightTri[1].x, y: lightTri[1].y, phase: 0.80, corner: true });

    const apexDeck = deck[1];
    const apexOuter = outer[1];
    const approachLights = [
        { x: apexDeck.x - 0.024 * U, y: apexDeck.y, phase: 0.84 },
        { x: lerpPt(apexDeck, apexOuter, 0.52).x, y: lerpPt(apexDeck, apexOuter, 0.52).y, phase: 0.90 },
        { x: apexOuter.x + 0.008 * U, y: apexOuter.y, phase: 0.96 },
    ];

    return { deck, outer, lightTri, edgeLights, approachLights };
}

// =========================================================================
// 静态图层 A：深灰蓝混凝土停机坪 + 镀锌灰钢丝安全网 + 真实三项标线 + 素净功能设备 + 投影
// =========================================================================
function drawHelipadDeckAndNetStatic(ctx, U) {
    const { deck, outer, edgeLights, approachLights } = buildHelipadLightLayout(U);
    const acX = AC_POS_N.x * U;
    const acY = AC_POS_N.y * U;

    // -----------------------------------------------------------------
    // 1. 平台整体地面落影 & 安全网外缆投影（网下镂空见底）
    // -----------------------------------------------------------------
    const dropDx = 0.022 * U;
    const dropDy = 0.026 * U;

    ctx.save();
    ctx.fillStyle = 'rgba(1, 4, 8, 0.48)';
    ctx.beginPath();
    ctx.moveTo(deck[0].x + dropDx * 1.45, deck[0].y + dropDy * 1.45);
    ctx.lineTo(deck[1].x + dropDx * 1.45, deck[1].y + dropDy * 1.45);
    ctx.lineTo(deck[2].x + dropDx * 1.45, deck[2].y + dropDy * 1.45);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(1, 4, 8, 0.34)';
    ctx.lineWidth = 0.010 * U;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(outer[0].x + dropDx * 0.88, outer[0].y + dropDy * 0.88);
    ctx.lineTo(outer[1].x + dropDx * 0.88, outer[1].y + dropDy * 0.88);
    ctx.lineTo(outer[2].x + dropDx * 0.88, outer[2].y + dropDy * 0.88);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    // -----------------------------------------------------------------
    // 2. 高架平台侧壁厚度与加强肋（深蓝灰混凝土台体）
    // -----------------------------------------------------------------
    const sideShiftX = 0.011 * U;
    const sideShiftY = 0.016 * U;
    const deckBase = deck.map((p) => ({ x: p.x + sideShiftX, y: p.y + sideShiftY }));

    for (let ei = 0; ei < 3; ei++) {
        const a = deck[ei];
        const b = deck[(ei + 1) % 3];
        const ab = deckBase[ei];
        const bb = deckBase[(ei + 1) % 3];
        const info = edgeUnitInfo(a, b);
        const isSunlit = info.ny < 0;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.lineTo(bb.x, bb.y);
        ctx.lineTo(ab.x, ab.y);
        ctx.closePath();
        ctx.fillStyle = isSunlit ? '#151f28' : '#0c131a';
        ctx.fill();
        ctx.strokeStyle = '#070b10';
        ctx.lineWidth = 0.0030 * U;
        ctx.stroke();

        const ribCount = ei === 1 ? 6 : (ei === 2 ? 7 : 5);
        ctx.strokeStyle = isSunlit ? '#22303c' : '#16202a';
        ctx.lineWidth = 0.0042 * U;
        for (let r = 1; r < ribCount; r++) {
            const t = r / ribCount;
            const pTop = lerpPt(a, b, t);
            const pBot = lerpPt(ab, bb, t);
            ctx.beginPath();
            ctx.moveTo(pTop.x, pTop.y);
            ctx.lineTo(pBot.x, pBot.y);
            ctx.stroke();
        }
        ctx.restore();
    }

    // -----------------------------------------------------------------
    // 3. 周边安全网（深绿灰/炭灰网眼 + 统一安全黄涂装外缘框架管与分段斜撑 + 黑色接头/绑扎扣件）
    // -----------------------------------------------------------------
    const segCounts = [5, 6, 7];
    const meshPitch = 0.0175 * U;

    for (let ei = 0; ei < 3; ei++) {
        const i0 = deck[ei];
        const i1 = deck[(ei + 1) % 3];
        const o0 = outer[ei];
        const o1 = outer[(ei + 1) % 3];
        const info = edgeUnitInfo(i0, i1);
        const segs = segCounts[ei];

        // 3A. 斜撑投影
        ctx.save();
        ctx.strokeStyle = 'rgba(1, 4, 8, 0.38)';
        ctx.lineWidth = 0.0056 * U;
        for (let s = 0; s <= segs; s++) {
            const t = s / segs;
            const pi = lerpPt(i0, i1, t);
            const po = lerpPt(o0, o1, t);
            ctx.beginPath();
            ctx.moveTo(pi.x + sideShiftX * 0.8, pi.y + sideShiftY * 0.8);
            ctx.lineTo(po.x + dropDx * 0.75, po.y + dropDy * 0.75);
            ctx.stroke();
        }
        ctx.restore();

        // 3B. 网带深色网面（深绿灰/炭灰菱形网眼，保持通透深色，不涂黄）
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(i0.x, i0.y);
        ctx.lineTo(i1.x, i1.y);
        ctx.lineTo(o1.x, o1.y);
        ctx.lineTo(o0.x, o0.y);
        ctx.closePath();
        ctx.clip();

        const midGrad = ctx.createLinearGradient(
            i0.x, i0.y,
            i0.x + info.nx * (NET_WIDTH_N * U), i0.y + info.ny * (NET_WIDTH_N * U)
        );
        midGrad.addColorStop(0, 'rgba(7, 13, 12, 0.22)');
        midGrad.addColorStop(0.50, 'rgba(6, 11, 10, 0.30)');
        midGrad.addColorStop(0.88, 'rgba(24, 36, 33, 0.14)');
        midGrad.addColorStop(1, 'rgba(34, 46, 42, 0.18)');
        ctx.fillStyle = midGrad;
        ctx.fillRect(-U, -U, U * 2, U * 2);

        const edgeAngle = Math.atan2(i1.y - i0.y, i1.x - i0.x);
        ctx.save();
        ctx.translate(i0.x, i0.y);
        ctx.rotate(edgeAngle);
        const outLocalY = (o0.x - i0.x) * (-Math.sin(edgeAngle)) + (o0.y - i0.y) * Math.cos(edgeAngle);
        const outSign = outLocalY >= 0 ? 1 : -1;
        const bandH = NET_WIDTH_N * U * 1.35;
        const padX = NET_WIDTH_N * U * 2.2;

        // 深绿灰/炭灰钢丝菱形网眼
        ctx.lineWidth = 0.0028 * U;
        ctx.strokeStyle = 'rgba(66, 86, 80, 0.54)';
        ctx.beginPath();
        for (let x = -padX; x <= info.len + padX; x += meshPitch) {
            ctx.moveTo(x, 0);
            ctx.lineTo(x + bandH, outSign * bandH);
            ctx.moveTo(x + bandH, 0);
            ctx.lineTo(x, outSign * bandH);
        }
        ctx.stroke();

        // 细纵拉丝
        ctx.lineWidth = 0.0018 * U;
        ctx.strokeStyle = 'rgba(92, 114, 108, 0.24)';
        ctx.beginPath();
        for (let row = 1; row <= 2; row++) {
            const ry = outSign * (NET_WIDTH_N * U * (row / 3));
            ctx.moveTo(-padX, ry);
            ctx.lineTo(info.len + padX, ry);
        }
        ctx.stroke();
        ctx.restore();
        ctx.restore();

        // 3C. 统一安全黄涂装分段斜撑钢管 + 暗钢锚座与黑色绑扎扣件
        for (let s = 0; s <= segs; s++) {
            const t = s / segs;
            const pi = lerpPt(i0, i1, t);
            const po = lerpPt(o0, o1, t);
            const anchorPt = { x: pi.x + sideShiftX * 0.45, y: pi.y + sideShiftY * 0.45 };

            // 管体暗轮廓（衬托黄色框架管）
            ctx.strokeStyle = '#11161c';
            ctx.lineWidth = 0.0086 * U;
            ctx.beginPath();
            ctx.moveTo(anchorPt.x, anchorPt.y);
            ctx.lineTo(po.x, po.y);
            ctx.stroke();

            // 黄色涂装分段横杆/斜撑主体
            ctx.strokeStyle = '#e0a916';
            ctx.lineWidth = 0.0048 * U;
            ctx.beginPath();
            ctx.moveTo(pi.x, pi.y);
            ctx.lineTo(po.x, po.y);
            ctx.stroke();

            // 钢管顶部受光高光细线
            ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
            ctx.lineWidth = 0.0015 * U;
            ctx.beginPath();
            ctx.moveTo(pi.x, pi.y);
            ctx.lineTo(po.x, po.y);
            ctx.stroke();

            // 侧壁暗钢锚座
            ctx.fillStyle = '#1b242e';
            ctx.strokeStyle = '#0b1015';
            ctx.lineWidth = 0.0020 * U;
            ctx.beginPath();
            ctx.arc(pi.x + info.nx * (0.004 * U), pi.y + info.ny * (0.004 * U), 0.0062 * U, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // 中部黑色绑扎扣环（深色小段）
            const pMid = lerpPt(pi, po, 0.52);
            ctx.fillStyle = '#141a20';
            ctx.strokeStyle = '#475563';
            ctx.lineWidth = 0.0014 * U;
            ctx.beginPath();
            ctx.arc(pMid.x, pMid.y, 0.0042 * U, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // 外缘管 T 型暗钢接头套环
            ctx.fillStyle = '#182028';
            ctx.strokeStyle = '#64748b';
            ctx.lineWidth = 0.0016 * U;
            ctx.beginPath();
            ctx.arc(po.x, po.y, 0.0056 * U, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        }

        // 3D. 内侧暗钢锚固边轨 + 外缘黄色涂装钢管框架（带黑色绑扎带/接头小段）
        ctx.strokeStyle = '#2d3945';
        ctx.lineWidth = 0.0048 * U;
        ctx.beginPath();
        ctx.moveTo(i0.x + info.nx * (0.0045 * U), i0.y + info.ny * (0.0045 * U));
        ctx.lineTo(i1.x + info.nx * (0.0045 * U), i1.y + info.ny * (0.0045 * U));
        ctx.stroke();

        // 外缘框架管暗边底衬
        ctx.strokeStyle = '#0c1117';
        ctx.lineWidth = 0.0102 * U;
        ctx.beginPath();
        ctx.moveTo(o0.x, o0.y);
        ctx.lineTo(o1.x, o1.y);
        ctx.stroke();

        // 外缘安全黄涂装主钢管
        ctx.strokeStyle = '#eab308';
        ctx.lineWidth = 0.0064 * U;
        ctx.beginPath();
        ctx.moveTo(o0.x, o0.y);
        ctx.lineTo(o1.x, o1.y);
        ctx.stroke();

        // 外缘黄色钢管受光棱线（体现圆管立体感与微上扬）
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.62)';
        ctx.lineWidth = 0.0018 * U;
        ctx.beginPath();
        ctx.moveTo(o0.x - info.nx * (0.0018 * U), o0.y - info.ny * (0.0018 * U));
        ctx.lineTo(o1.x - info.nx * (0.0018 * U), o1.y - info.ny * (0.0018 * U));
        ctx.stroke();

        // 外缘管上的黑色绑扎带/扣件小段（位于每段中点与接头两侧，模拟网边扎带与管接头）
        ctx.strokeStyle = '#141a20';
        ctx.lineWidth = 0.0074 * U;
        ctx.lineCap = 'butt';
        for (let s = 0; s < segs; s++) {
            const tMid = (s + 0.5) / segs;
            const halfBand = 0.0095 / segs * 4.5;
            const b0 = lerpPt(o0, o1, Math.max(0.02, tMid - halfBand));
            const b1 = lerpPt(o0, o1, Math.min(0.98, tMid + halfBand));
            ctx.beginPath();
            ctx.moveTo(b0.x, b0.y);
            ctx.lineTo(b1.x, b1.y);
            ctx.stroke();
        }
    }

    // 3E. 安全网三个转角黄色撑杆与暗钢转角管接头
    for (let ci = 0; ci < 3; ci++) {
        const oc = outer[ci];
        const dc = deck[ci];
        ctx.save();
        ctx.strokeStyle = '#11161c';
        ctx.lineWidth = 0.0084 * U;
        ctx.beginPath();
        ctx.moveTo(dc.x, dc.y);
        ctx.lineTo(oc.x, oc.y);
        ctx.stroke();

        ctx.strokeStyle = '#e0a916';
        ctx.lineWidth = 0.0046 * U;
        ctx.beginPath();
        ctx.moveTo(dc.x, dc.y);
        ctx.lineTo(oc.x, oc.y);
        ctx.stroke();

        // 转角暗钢法兰接头 + 中心紧固帽
        ctx.fillStyle = '#161e26';
        ctx.strokeStyle = '#eab308';
        ctx.lineWidth = 0.0024 * U;
        ctx.beginPath();
        ctx.arc(oc.x, oc.y, 0.0108 * U, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#475563';
        ctx.beginPath();
        ctx.arc(oc.x, oc.y, 0.0040 * U, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    // -----------------------------------------------------------------
    // 4. 深灰蓝混凝土坪面底板（较上一版提亮半档，撑住标线与深灰机身，无彩色区块与装饰条纹）
    // -----------------------------------------------------------------
    ctx.save();
    tracePoly(ctx, deck);
    const deckGrad = ctx.createLinearGradient(deck[0].x, deck[0].y, deck[1].x, deck[2].y);
    deckGrad.addColorStop(0, '#24323f');
    deckGrad.addColorStop(0.50, '#1d2935');
    deckGrad.addColorStop(1, '#16202a');
    ctx.fillStyle = deckGrad;
    ctx.fill();

    ctx.save();
    tracePoly(ctx, deck);
    ctx.clip();

    // 4A. 低对比混凝土分格块 & 修补色差（质感，不是花纹）
    const slabStep = 0.088 * U;
    const slabOriginX = -0.35 * U;
    const slabOriginY = -0.46 * U;
    for (let gx = 0; gx < 9; gx++) {
        for (let gy = 0; gy < 11; gy++) {
            const sx = slabOriginX + gx * slabStep;
            const sy = slabOriginY + gy * slabStep;
            const hash = Math.sin(gx * 12.9898 + gy * 78.233) * 43758.5453;
            const rnd = hash - Math.floor(hash);
            if (rnd > 0.64) {
                ctx.fillStyle = 'rgba(186, 204, 220, 0.036)';
                ctx.fillRect(sx, sy, slabStep, slabStep);
            } else if (rnd < 0.28) {
                ctx.fillStyle = 'rgba(4, 8, 12, 0.11)';
                ctx.fillRect(sx, sy, slabStep, slabStep);
            }
        }
    }

    // 西北/西南露天区低对比混凝土修补痕
    [
        { x: -0.175 * U, y: -0.255 * U, w: 0.050 * U, h: 0.034 * U, a: -0.16 },
        { x: -0.235 * U, y:  0.295 * U, w: 0.064 * U, h: 0.040 * U, a:  0.12 },
        { x:  0.165 * U, y: -0.095 * U, w: 0.042 * U, h: 0.026 * U, a:  0.22 },
    ].forEach((pt) => {
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.a);
        ctx.fillStyle = 'rgba(10, 15, 20, 0.30)';
        ctx.fillRect(-pt.w / 2, -pt.h / 2, pt.w, pt.h);
        ctx.strokeStyle = 'rgba(5, 9, 13, 0.42)';
        ctx.lineWidth = 0.0020 * U;
        ctx.strokeRect(-pt.w / 2, -pt.h / 2, pt.w, pt.h);
        ctx.restore();
    });

    // 混凝土伸缩缝网格（细而低对比）
    for (let gx = 0; gx <= 9; gx++) {
        const lx = slabOriginX + gx * slabStep;
        ctx.strokeStyle = (gx % 2 === 0) ? 'rgba(5, 9, 14, 0.48)' : 'rgba(5, 9, 14, 0.26)';
        ctx.lineWidth = (gx % 2 === 0) ? 0.0032 * U : 0.0020 * U;
        ctx.beginPath();
        ctx.moveTo(lx, -0.50 * U);
        ctx.lineTo(lx, 0.52 * U);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(176, 196, 212, 0.05)';
        ctx.lineWidth = 0.0015 * U;
        ctx.beginPath();
        ctx.moveTo(lx + 0.0022 * U, -0.50 * U);
        ctx.lineTo(lx + 0.0022 * U, 0.52 * U);
        ctx.stroke();
    }
    for (let gy = 0; gy <= 11; gy++) {
        const ly = slabOriginY + gy * slabStep;
        ctx.strokeStyle = (gy % 2 === 0) ? 'rgba(5, 9, 14, 0.46)' : 'rgba(5, 9, 14, 0.24)';
        ctx.lineWidth = (gy % 2 === 0) ? 0.0030 * U : 0.0020 * U;
        ctx.beginPath();
        ctx.moveTo(-0.38 * U, ly);
        ctx.lineTo(0.45 * U, ly);
        ctx.stroke();
    }

    // （静态烘焙层不留任何旋翼或圆盘痕迹，旋翼与投影全部交由动态层绘制）

    // 4C. 西侧滑行轮胎擦痕（低对比深炭橡胶痕）
    ctx.save();
    ctx.strokeStyle = 'rgba(5, 9, 13, 0.34)';
    ctx.lineWidth = 0.011 * U;
    ctx.lineCap = 'round';
    [-1, 1].forEach((side) => {
        ctx.beginPath();
        ctx.moveTo(-0.245 * U, acY + side * 0.115 * U);
        ctx.quadraticCurveTo(-0.185 * U, acY + side * 0.085 * U, -0.105 * U, acY + side * 0.078 * U);
        ctx.stroke();
    });
    ctx.lineWidth = 0.007 * U;
    ctx.strokeStyle = 'rgba(5, 9, 13, 0.22)';
    ctx.beginPath();
    ctx.moveTo(-0.235 * U, acY + 0.018 * U);
    ctx.quadraticCurveTo(-0.165 * U, acY + 0.006 * U, -0.095 * U, acY);
    ctx.stroke();
    ctx.restore();

    // 4D. 机身两侧窄带液压油渍（低对比）
    [
        { x: -0.065 * U, y: acY - 0.105 * U, rx: 0.026 * U, ry: 0.013 * U, a: -0.25 },
        { x:  0.135 * U, y: acY - 0.098 * U, rx: 0.020 * U, ry: 0.010 * U, a:  0.30 },
        { x: -0.048 * U, y: acY + 0.112 * U, rx: 0.028 * U, ry: 0.014 * U, a:  0.18 },
        { x:  0.145 * U, y: acY + 0.102 * U, rx: 0.018 * U, ry: 0.009 * U, a: -0.35 },
    ].forEach((sp) => {
        ctx.save();
        ctx.translate(sp.x, sp.y);
        ctx.rotate(sp.a);
        const og = ctx.createRadialGradient(0, 0, sp.ry * 0.15, 0, 0, sp.rx);
        og.addColorStop(0, 'rgba(4, 7, 10, 0.42)');
        og.addColorStop(0.65, 'rgba(8, 12, 17, 0.18)');
        og.addColorStop(1, 'rgba(8, 12, 17, 0)');
        ctx.fillStyle = og;
        ctx.beginPath();
        ctx.ellipse(0, 0, sp.rx, sp.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    });

    // -----------------------------------------------------------------
    // 4E. 真实停机坪规范标线（功能色鲜明清晰，不铺装饰条纹）
    //     ① 坪边一圈干净白色 TLOF 边线
    //     ② 正黄色 TDPC 接地/定位圈（按遮挡账仅绘露出的弧段）+ 东侧正黄机头方向线
    //     ③ 干净白色 H 标识与坪号 01（西南露天角，克制微磨损）
    // -----------------------------------------------------------------
    // ① TLOF 连续干净白边线（内缩于绿色边灯带内侧）
    const tlofTri = getScaledTri(U, DECK_SCALE - 0.062);
    ctx.save();
    tracePoly(ctx, tlofTri);
    ctx.strokeStyle = 'rgba(240, 246, 250, 0.88)';
    ctx.lineWidth = 0.0088 * U;
    ctx.lineJoin = 'miter';
    ctx.stroke();
    ctx.restore();

    // ② 正黄色 TDPC 接地/定位圈（按遮挡账仅绘露天四段弧，第一眼即鲜明航空正黄）
    const aimR = 0.242 * U;
    ctx.save();
    ctx.strokeStyle = 'rgba(245, 200, 22, 0.94)';
    ctx.lineWidth = 0.0126 * U;
    ctx.lineCap = 'butt';
    const visibleArcs = [
        [-0.36 * Math.PI, -0.14 * Math.PI],
        [ 0.14 * Math.PI,  0.36 * Math.PI],
        [-0.80 * Math.PI, -0.60 * Math.PI],
        [ 0.60 * Math.PI,  0.80 * Math.PI],
    ];
    visibleArcs.forEach(([a0, a1]) => {
        ctx.beginPath();
        ctx.arc(acX, acY, aimR, a0, a1);
        ctx.stroke();
    });
    // 极克制微磨损细擦痕（不发灰、不削弱正黄识别）
    ctx.strokeStyle = 'rgba(29, 41, 53, 0.32)';
    ctx.lineWidth = 0.0030 * U;
    [-0.26 * Math.PI, 0.24 * Math.PI, -0.71 * Math.PI, 0.69 * Math.PI].forEach((sa) => {
        const sx = acX + Math.cos(sa) * aimR;
        const sy = acY + Math.sin(sa) * aimR;
        ctx.beginPath();
        ctx.moveTo(sx - 0.008 * U, sy - 0.004 * U);
        ctx.lineTo(sx + 0.008 * U, sy + 0.004 * U);
        ctx.stroke();
    });
    ctx.restore();

    // ③A 机头东侧尖端小楔形：正黄色机头方向对中短线（与 TDPC 黄圈同色）
    const apexX = deck[1].x;
    const apexY = deck[1].y;
    ctx.save();
    ctx.strokeStyle = 'rgba(245, 200, 22, 0.94)';
    ctx.lineWidth = 0.0086 * U;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.moveTo(apexX - 0.068 * U, apexY);
    ctx.lineTo(apexX - 0.026 * U, apexY);
    ctx.stroke();
    ctx.restore();

    // ③B 西南角最大露天区：干净明亮白色 H 标识 + 坪号 01（克制磨损，字号不抢飞机）
    ctx.save();
    ctx.translate(-0.232 * U, 0.332 * U);
    const hHalfW = 0.024 * U;
    const hHalfH = 0.026 * U;
    ctx.strokeStyle = 'rgba(244, 248, 252, 0.92)';
    ctx.lineWidth = 0.0092 * U;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.moveTo(-hHalfW, -hHalfH); ctx.lineTo(-hHalfW, hHalfH);
    ctx.moveTo( hHalfW, -hHalfH); ctx.lineTo( hHalfW, hHalfH);
    ctx.moveTo(-hHalfW, 0);       ctx.lineTo( hHalfW, 0);
    ctx.stroke();
    ctx.font = `700 ${(0.017 * U).toFixed(1)}px monospace`;
    ctx.fillStyle = 'rgba(232, 240, 246, 0.84)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('01', 0, hHalfH + 0.016 * U);
    // 轻微克制擦痕
    ctx.strokeStyle = 'rgba(29, 41, 53, 0.28)';
    ctx.lineWidth = 0.0030 * U;
    ctx.beginPath();
    ctx.moveTo(-0.026 * U, -0.014 * U); ctx.lineTo(0.022 * U, 0.010 * U);
    ctx.stroke();
    ctx.restore();

    // 4F. 两个西角低对比排水格栅（道面结构，非亮色图标）
    [
        { x: -0.148 * U, y: -0.345 * U, a: -0.173 },
        { x: -0.268 * U, y:  0.402 * U, a: -0.173 },
    ].forEach((g) => {
        ctx.save();
        ctx.translate(g.x, g.y);
        ctx.rotate(g.a);
        const gw = 0.034 * U, gh = 0.020 * U;
        ctx.fillStyle = '#0a1016';
        ctx.fillRect(-gw / 2, -gh / 2, gw, gh);
        ctx.strokeStyle = '#2d3b47';
        ctx.lineWidth = 0.0026 * U;
        ctx.strokeRect(-gw / 2, -gh / 2, gw, gh);
        ctx.strokeStyle = '#1e2a35';
        ctx.lineWidth = 0.0020 * U;
        for (let i = -2; i <= 2; i++) {
            const gx = i * (gw / 6);
            ctx.beginPath();
            ctx.moveTo(gx, -gh / 2 + 0.002 * U);
            ctx.lineTo(gx, gh / 2 - 0.002 * U);
            ctx.stroke();
        }
        ctx.restore();
    });

    // 4G. 西北角功能必需地面接口（素净灰钢色：嵌入式加油口盖板 + 接地桩 + GPU 电源接口箱）
    // 1) 加油口盖板（低对比凹陷钢板 + 细小 JP8 印记）
    const fuelPt = { x: -0.150 * U, y: -0.260 * U };
    ctx.save();
    ctx.translate(fuelPt.x, fuelPt.y);
    ctx.rotate(-0.173);
    const fw = 0.042 * U, fh = 0.030 * U;
    ctx.fillStyle = '#18222c';
    ctx.fillRect(-fw / 2, -fh / 2, fw, fh);
    ctx.strokeStyle = '#384756';
    ctx.lineWidth = 0.0026 * U;
    ctx.strokeRect(-fw / 2, -fh / 2, fw, fh);
    ctx.strokeStyle = '#0b1117';
    ctx.lineWidth = 0.0022 * U;
    ctx.beginPath();
    ctx.moveTo(0, -fh / 2); ctx.lineTo(0, fh / 2);
    ctx.stroke();
    ctx.font = `600 ${(0.013 * U).toFixed(1)}px monospace`;
    ctx.fillStyle = 'rgba(164, 178, 190, 0.48)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('JP8', 0, 0.001 * U);
    ctx.restore();

    // 2) 静电接地桩（暗钢凹盘 + 钝铜芯）
    const gndPt = { x: -0.118 * U, y: -0.215 * U };
    ctx.fillStyle = '#141d26';
    ctx.strokeStyle = '#3c4b59';
    ctx.lineWidth = 0.0024 * U;
    ctx.beginPath();
    ctx.arc(gndPt.x, gndPt.y, 0.010 * U, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#7c7048';
    ctx.beginPath();
    ctx.arc(gndPt.x, gndPt.y, 0.0038 * U, 0, Math.PI * 2);
    ctx.fill();

    // 3) 地面电源接口箱（GPU Box，素净工业灰钢箱，无彩色警示条）
    const gpuPt = { x: -0.158 * U, y: -0.185 * U };
    ctx.save();
    ctx.translate(gpuPt.x, gpuPt.y);
    ctx.rotate(-0.173);
    const gw = 0.046 * U, gh = 0.034 * U;
    ctx.fillStyle = 'rgba(2, 5, 9, 0.45)';
    ctx.fillRect(-gw / 2 + 0.005 * U, -gh / 2 + 0.006 * U, gw, gh);
    ctx.fillStyle = '#222d38';
    ctx.fillRect(-gw / 2, -gh / 2, gw, gh);
    ctx.strokeStyle = '#4e5f70';
    ctx.lineWidth = 0.0026 * U;
    ctx.strokeRect(-gw / 2, -gh / 2, gw, gh);
    // 面板接缝与散热百叶
    ctx.strokeStyle = '#0e151d';
    ctx.lineWidth = 0.0020 * U;
    ctx.beginPath();
    ctx.moveTo(-gw * 0.14, -gh / 2); ctx.lineTo(-gw * 0.14, gh / 2);
    for (let s = -1; s <= 1; s++) {
        ctx.moveTo(-gw * 0.04, s * 0.0065 * U);
        ctx.lineTo(gw / 2 - 0.005 * U, s * 0.0065 * U);
    }
    ctx.stroke();
    ctx.font = `600 ${(0.012 * U).toFixed(1)}px monospace`;
    ctx.fillStyle = 'rgba(182, 194, 204, 0.56)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('GPU', 0.006 * U, 0.001 * U);
    ctx.restore();

    // 4H. 地面电源线缆（深色橡胶缆身 + 仅在两端接头处采用黄色功能插头与黑色护套）
    ctx.save();
    const cableStart = { x: -0.145 * U, y: -0.168 * U };
    const cableCtrl1 = { x: -0.142 * U, y: -0.115 * U };
    const cableCtrl2 = { x: -0.112 * U, y: -0.072 * U };
    const cableEnd   = { x: acX - 0.092 * U, y: acY - 0.056 * U };
    ctx.strokeStyle = 'rgba(2, 5, 9, 0.44)';
    ctx.lineWidth = 0.0080 * U;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cableStart.x + 0.004 * U, cableStart.y + 0.005 * U);
    ctx.bezierCurveTo(
        cableCtrl1.x + 0.004 * U, cableCtrl1.y + 0.005 * U,
        cableCtrl2.x + 0.004 * U, cableCtrl2.y + 0.005 * U,
        cableEnd.x + 0.004 * U, cableEnd.y + 0.005 * U
    );
    ctx.stroke();
    ctx.strokeStyle = '#121820';
    ctx.lineWidth = 0.0068 * U;
    ctx.beginPath();
    ctx.moveTo(cableStart.x, cableStart.y);
    ctx.bezierCurveTo(cableCtrl1.x, cableCtrl1.y, cableCtrl2.x, cableCtrl2.y, cableEnd.x, cableEnd.y);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(110, 126, 140, 0.30)';
    ctx.lineWidth = 0.0020 * U;
    ctx.beginPath();
    ctx.moveTo(cableStart.x, cableStart.y);
    ctx.bezierCurveTo(cableCtrl1.x, cableCtrl1.y, cableCtrl2.x, cableCtrl2.y, cableEnd.x, cableEnd.y);
    ctx.stroke();
    // GPU 端黄色插头护套（仅接头处）
    ctx.fillStyle = '#eab308';
    ctx.strokeStyle = '#0c1218';
    ctx.lineWidth = 0.0018 * U;
    ctx.beginPath();
    ctx.arc(cableStart.x, cableStart.y, 0.0052 * U, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // 机侧黄色重型航插 + 黑色尾套（仅接头处）
    ctx.fillStyle = '#eab308';
    ctx.strokeStyle = '#0c1218';
    ctx.lineWidth = 0.0020 * U;
    ctx.beginPath();
    ctx.arc(cableEnd.x, cableEnd.y, 0.0062 * U, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#141a20';
    ctx.beginPath();
    ctx.arc(cableEnd.x - 0.0038 * U, cableEnd.y - 0.0020 * U, 0.0028 * U, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 4I. 低对比嵌入式系留点（道面凹盘结构，绝不画成亮色图标）
    [
        lerpPt(deck[0], deck[1], 0.24),
        lerpPt(deck[0], deck[1], 0.76),
        lerpPt(deck[2], deck[1], 0.22),
        lerpPt(deck[2], deck[1], 0.74),
        lerpPt(deck[0], deck[2], 0.20),
        lerpPt(deck[0], deck[2], 0.80),
    ].forEach((tp) => {
        const len = Math.hypot(tp.x, tp.y) || 1;
        const px = tp.x - (tp.x / len) * (0.048 * U);
        const py = tp.y - (tp.y / len) * (0.048 * U);
        ctx.save();
        ctx.translate(px, py);
        ctx.fillStyle = '#0e151d';
        ctx.strokeStyle = '#33414f';
        ctx.lineWidth = 0.0022 * U;
        ctx.beginPath();
        ctx.arc(0, 0, 0.0095 * U, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#536270';
        ctx.lineWidth = 0.0024 * U;
        ctx.beginPath();
        ctx.arc(0, 0, 0.0046 * U, -0.6, Math.PI + 0.6);
        ctx.stroke();
        ctx.restore();
    });

    // 4J. 坪面内边缘微倒角收边线
    const bevelInner = getScaledTri(U, DECK_SCALE - 0.014);
    ctx.strokeStyle = 'rgba(154, 172, 186, 0.14)';
    ctx.lineWidth = 0.0045 * U;
    tracePoly(ctx, bevelInner);
    ctx.stroke();

    ctx.restore(); // end concrete deck clip

    // 混凝土平台最外倒角轮廓线
    tracePoly(ctx, deck);
    ctx.strokeStyle = '#384654';
    ctx.lineWidth = 0.0052 * U;
    ctx.stroke();
    ctx.strokeStyle = '#0a0f14';
    ctx.lineWidth = 0.0022 * U;
    ctx.stroke();
    ctx.restore();

    // -----------------------------------------------------------------
    // 5. TLOF 嵌入式绿色边缘灯座（17 盏）+ 东侧 3 盏绿色引导灯座
    // -----------------------------------------------------------------
    edgeLights.forEach((lt) => {
        const rBase = (lt.corner ? 0.0115 : 0.0094) * U;
        const rLens = (lt.corner ? 0.0058 : 0.0048) * U;
        ctx.save();
        ctx.translate(lt.x, lt.y);
        ctx.fillStyle = '#18222c';
        ctx.strokeStyle = '#465768';
        ctx.lineWidth = 0.0022 * U;
        ctx.beginPath();
        ctx.arc(0, 0, rBase, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#0d3b27';
        ctx.beginPath();
        ctx.arc(0, 0, rLens, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    });

    approachLights.forEach((al) => {
        ctx.save();
        ctx.translate(al.x, al.y);
        const bw = 0.013 * U, bh = 0.022 * U;
        ctx.fillStyle = '#18222c';
        ctx.strokeStyle = '#4c5e6f';
        ctx.lineWidth = 0.0022 * U;
        ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
        ctx.strokeRect(-bw / 2, -bh / 2, bw, bh);
        ctx.fillStyle = '#0d3b27';
        ctx.beginPath();
        ctx.arc(0.001 * U, 0, 0.0048 * U, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    });

    // -----------------------------------------------------------------
    // 6. 西北角安全网外侧：风向标底座与立杆（灰色金属杆体，风袋在动态层恢复橙白相间）
    // -----------------------------------------------------------------
    const wsPt = { x: outer[0].x - 0.016 * U, y: outer[0].y - 0.012 * U };
    ctx.save();
    ctx.strokeStyle = '#5a6b7c';
    ctx.lineWidth = 0.0058 * U;
    ctx.beginPath();
    ctx.moveTo(outer[0].x, outer[0].y);
    ctx.lineTo(wsPt.x, wsPt.y);
    ctx.stroke();
    ctx.fillStyle = 'rgba(2, 5, 9, 0.44)';
    ctx.beginPath();
    ctx.arc(wsPt.x + 0.014 * U, wsPt.y + 0.018 * U, 0.013 * U, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2b3844';
    ctx.strokeStyle = '#8b9ba9';
    ctx.lineWidth = 0.0024 * U;
    ctx.beginPath();
    ctx.arc(wsPt.x, wsPt.y, 0.0105 * U, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#a3b2c0';
    ctx.beginPath();
    ctx.arc(wsPt.x, wsPt.y, 0.0042 * U, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // -----------------------------------------------------------------
    // 7. 西南角安全网外侧：红色消防箱（标准消防红箱体 + 干净白色标识）+ 坪角橙色旋转信标底座
    // -----------------------------------------------------------------
    const firePt = { x: outer[2].x - 0.022 * U, y: outer[2].y + 0.014 * U };
    ctx.save();
    ctx.translate(firePt.x, firePt.y);
    ctx.rotate(-0.173);
    const fx = 0.052 * U, fy = 0.034 * U;
    ctx.fillStyle = 'rgba(2, 5, 9, 0.48)';
    ctx.fillRect(-fx / 2 + 0.007 * U, -fy / 2 + 0.009 * U, fx, fy);
    // 暗钢托架
    ctx.fillStyle = '#1b242d';
    ctx.fillRect(-fx / 2 - 0.004 * U, -fy / 2 - 0.004 * U, fx + 0.008 * U, fy + 0.008 * U);
    // 标准消防红箱体
    const fireGrad = ctx.createLinearGradient(-fx / 2, -fy / 2, fx / 2, fy / 2);
    fireGrad.addColorStop(0, '#dc2626');
    fireGrad.addColorStop(0.55, '#b91c1c');
    fireGrad.addColorStop(1, '#881313');
    ctx.fillStyle = fireGrad;
    ctx.fillRect(-fx / 2, -fy / 2, fx, fy);
    ctx.strokeStyle = '#fca5a5';
    ctx.lineWidth = 0.0018 * U;
    ctx.strokeRect(-fx / 2 + 0.0015 * U, -fy / 2 + 0.0015 * U, fx - 0.003 * U, fy - 0.003 * U);
    ctx.strokeStyle = '#450a0a';
    ctx.lineWidth = 0.0024 * U;
    ctx.strokeRect(-fx / 2, -fy / 2, fx, fy);
    // 白色盒盖分缝与扣手
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.78)';
    ctx.lineWidth = 0.0020 * U;
    ctx.beginPath();
    ctx.moveTo(-fx / 2 + 0.004 * U, 0.008 * U); ctx.lineTo(fx / 2 - 0.004 * U, 0.008 * U);
    ctx.stroke();
    ctx.font = `700 ${(0.0135 * U).toFixed(1)}px monospace`;
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FIRE', 0, -0.002 * U);
    ctx.restore();

    // 7B. 西南安全网转角橙色旋转信标（位于安全网外角支架上，远离旋翼扫掠圆）
    const cornerBeaconPt = { x: outer[2].x + 0.022 * U, y: outer[2].y + 0.014 * U };
    ctx.save();
    ctx.strokeStyle = '#33414e';
    ctx.lineWidth = 0.0046 * U;
    ctx.beginPath();
    ctx.moveTo(outer[2].x, outer[2].y);
    ctx.lineTo(cornerBeaconPt.x, cornerBeaconPt.y);
    ctx.stroke();
    ctx.fillStyle = 'rgba(2, 5, 9, 0.44)';
    ctx.beginPath();
    ctx.arc(cornerBeaconPt.x + 0.005 * U, cornerBeaconPt.y + 0.006 * U, 0.0115 * U, 0, Math.PI * 2);
    ctx.fill();
    // 暗钢底座法兰
    ctx.fillStyle = '#1b242d';
    ctx.strokeStyle = '#5a6a7a';
    ctx.lineWidth = 0.0020 * U;
    ctx.beginPath();
    ctx.arc(cornerBeaconPt.x, cornerBeaconPt.y, 0.0102 * U, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // 橙色灯罩静态壳体
    const domeGrad = ctx.createRadialGradient(
        cornerBeaconPt.x - 0.002 * U, cornerBeaconPt.y - 0.002 * U, 0.001 * U,
        cornerBeaconPt.x, cornerBeaconPt.y, 0.0072 * U
    );
    domeGrad.addColorStop(0, '#fdba74');
    domeGrad.addColorStop(0.55, '#f97316');
    domeGrad.addColorStop(1, '#9a3412');
    ctx.fillStyle = domeGrad;
    ctx.strokeStyle = '#431407';
    ctx.lineWidth = 0.0016 * U;
    ctx.beginPath();
    ctx.arc(cornerBeaconPt.x, cornerBeaconPt.y, 0.0068 * U, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // -----------------------------------------------------------------
    // 8. CV-22 地面静态投影（贴合真实 CV-22 机身+长侧整流罩+机翼+双短舱+H尾轮廓）
    // -----------------------------------------------------------------
    ctx.save();
    ctx.translate(acX + 0.020 * U, acY + 0.026 * U);
    [
        { scale: 1.04, alpha: 0.18 },
        { scale: 1.00, alpha: 0.34 },
    ].forEach(({ scale, alpha }) => {
        ctx.save();
        ctx.scale(scale, scale);
        ctx.fillStyle = `rgba(2, 5, 9, ${alpha})`;
        // 机身 + 长侧整流罩投影
        ctx.beginPath();
        ctx.moveTo(0.332 * U, 0);
        ctx.quadraticCurveTo(0.300 * U, -0.048 * U, 0.215 * U, -0.068 * U);
        ctx.lineTo(0.115 * U, -0.088 * U);
        ctx.lineTo(-0.185 * U, -0.088 * U);
        ctx.lineTo(-0.235 * U, -0.056 * U);
        ctx.lineTo(-0.320 * U, -0.032 * U);
        ctx.lineTo(-0.320 * U,  0.032 * U);
        ctx.lineTo(-0.235 * U,  0.056 * U);
        ctx.lineTo(-0.185 * U,  0.088 * U);
        ctx.lineTo(0.115 * U,  0.088 * U);
        ctx.lineTo(0.215 * U,  0.068 * U);
        ctx.quadraticCurveTo(0.300 * U,  0.048 * U, 0.332 * U, 0);
        ctx.closePath();
        ctx.fill();
        // 机翼与双短舱投影
        ctx.fillRect(-0.014 * U, -0.282 * U, 0.094 * U, 0.564 * U);
        ctx.fillRect(-0.034 * U, -0.314 * U, 0.136 * U, 0.064 * U);
        ctx.fillRect(-0.034 * U,  0.250 * U, 0.136 * U, 0.064 * U);
        // H 型尾翼投影
        ctx.fillRect(-0.334 * U, -0.136 * U, 0.060 * U, 0.272 * U);
        ctx.fillRect(-0.338 * U, -0.146 * U, 0.080 * U, 0.022 * U);
        ctx.fillRect(-0.338 * U,  0.124 * U, 0.080 * U, 0.022 * U);
        ctx.restore();
    });
    ctx.restore();
}

// =========================================================================
// 静态图层 B：USAF AFSOC CV-22 特战型倾转旋翼机（通体单一枪炮灰 FS 36118）
// 外部特征件：机头地形跟随雷达整流罩、下巴 FLIR 光电转塔、收起空中加油探管、
//            全长侧整流罩（sponson）、IR 抑制排气短舱、告警传感器与尾部干扰弹投放器
// =========================================================================
function drawTiltrotorAircraftStatic(ctx, U) {
    const acX = AC_POS_N.x * U;
    const acY = AC_POS_N.y * U;
    ctx.save();
    ctx.translate(acX, acY);

    // -----------------------------------------------------------------
    // 1. 起落架（从全长侧整流罩下方伸出的主起落架+轮胎+暗色轮挡，及前起落架）
    // -----------------------------------------------------------------
    [-1, 1].forEach((side) => {
        const gx = -0.048 * U;
        const gy = side * 0.092 * U;
        // 轮胎接地暗影
        ctx.fillStyle = 'rgba(2, 5, 9, 0.56)';
        ctx.beginPath();
        ctx.ellipse(gx + 0.005 * U, gy + 0.006 * U, 0.024 * U, 0.013 * U, 0, 0, Math.PI * 2);
        ctx.fill();

        // 主起落架支柱与扭力臂（暗灰钢）
        ctx.strokeStyle = '#53606c';
        ctx.lineWidth = 0.0060 * U;
        ctx.beginPath();
        ctx.moveTo(gx, side * 0.068 * U);
        ctx.lineTo(gx, gy);
        ctx.stroke();
        ctx.strokeStyle = '#73818e';
        ctx.lineWidth = 0.0028 * U;
        ctx.beginPath();
        ctx.moveTo(gx + 0.008 * U, side * 0.072 * U);
        ctx.lineTo(gx + 0.002 * U, gy - side * 0.003 * U);
        ctx.stroke();

        // 橡胶双主胎（暗炭黑带胎面纹 + 灰钢轮毂）
        const tw = 0.034 * U, th = 0.015 * U;
        ctx.fillStyle = '#12161b';
        ctx.fillRect(gx - tw / 2, gy - th / 2, tw, th);
        ctx.strokeStyle = '#2d3741';
        ctx.lineWidth = 0.0020 * U;
        ctx.strokeRect(gx - tw / 2, gy - th / 2, tw, th);
        ctx.strokeStyle = '#222a32';
        ctx.lineWidth = 0.0018 * U;
        for (let k = -2; k <= 2; k++) {
            ctx.beginPath();
            ctx.moveTo(gx + k * 0.0058 * U, gy - th / 2 + 0.002 * U);
            ctx.lineTo(gx + k * 0.0058 * U, gy + th / 2 - 0.002 * U);
            ctx.stroke();
        }
        ctx.fillStyle = '#6c7a86';
        ctx.fillRect(gx - 0.007 * U, gy - 0.004 * U, 0.014 * U, 0.008 * U);
        ctx.fillStyle = '#38434e';
        ctx.fillRect(gx - 0.0035 * U, gy - 0.0025 * U, 0.007 * U, 0.005 * U);

        // 航空安全黄轮挡 ×2（真实停机坪地面保障功能色）+ 牵引绳
        [-1, 1].forEach((fore) => {
            const cxChock = gx + fore * (tw / 2 + 0.0055 * U);
            ctx.fillStyle = '#eab308';
            ctx.strokeStyle = '#14191f';
            ctx.lineWidth = 0.0018 * U;
            ctx.fillRect(cxChock - 0.0042 * U, gy - 0.010 * U, 0.0084 * U, 0.020 * U);
            ctx.strokeRect(cxChock - 0.0042 * U, gy - 0.010 * U, 0.0084 * U, 0.020 * U);
            ctx.fillStyle = '#fef08a';
            ctx.fillRect(cxChock - 0.0032 * U, gy - 0.009 * U, 0.0024 * U, 0.018 * U);
        });
        ctx.strokeStyle = '#9aa6b2';
        ctx.lineWidth = 0.0018 * U;
        ctx.beginPath();
        ctx.moveTo(gx - tw / 2 - 0.0055 * U, gy + side * 0.010 * U);
        ctx.quadraticCurveTo(gx, gy + side * 0.022 * U, gx + tw / 2 + 0.0055 * U, gy + side * 0.010 * U);
        ctx.stroke();
    });

    // 前起落架微露阴影
    const ngX = 0.228 * U;
    ctx.fillStyle = 'rgba(2, 5, 9, 0.48)';
    ctx.beginPath();
    ctx.ellipse(ngX + 0.005 * U, 0.007 * U, 0.015 * U, 0.012 * U, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#12161b';
    ctx.fillRect(ngX - 0.011 * U, -0.010 * U, 0.022 * U, 0.020 * U);

    // -----------------------------------------------------------------
    // 2. CV-22 特征件 A：两侧全长条形侧整流罩（Sponsons，容纳油箱与主起落架）
    //    从前舱门后一直延伸至后货舱收尾，带斜面折棱、检修盖板与起落架舱缝
    // -----------------------------------------------------------------
    [-1, 1].forEach((side) => {
        const sGrad = ctx.createLinearGradient(0, side * 0.062 * U, 0, side * 0.094 * U);
        if (side < 0) {
            sGrad.addColorStop(0, '#46505a');
            sGrad.addColorStop(1, '#303942');
        } else {
            sGrad.addColorStop(0, '#2a333c');
            sGrad.addColorStop(1, '#1a2128');
        }
        ctx.fillStyle = sGrad;
        ctx.strokeStyle = '#5a6672';
        ctx.lineWidth = 0.0030 * U;
        ctx.beginPath();
        ctx.moveTo(0.145 * U, side * 0.064 * U);   // 前缘斜切收口
        ctx.lineTo(0.102 * U, side * 0.088 * U);   // 整流罩外折棱起点
        ctx.lineTo(-0.158 * U, side * 0.088 * U);  // 整流罩外折棱后段
        ctx.lineTo(-0.212 * U, side * 0.058 * U);  // 后部流线收尾
        ctx.lineTo(-0.185 * U, side * 0.054 * U);
        ctx.lineTo(0.120 * U, side * 0.056 * U);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 侧整流罩分段线、主起落架轮舱盖缝与油箱检修盖板（低对比线）
        ctx.strokeStyle = 'rgba(10, 15, 20, 0.62)';
        ctx.lineWidth = 0.0020 * U;
        ctx.beginPath();
        // 纵向折棱线
        ctx.moveTo(0.100 * U, side * 0.077 * U);
        ctx.lineTo(-0.156 * U, side * 0.077 * U);
        // 隔框与轮舱盖分缝
        [0.068, 0.005, -0.078, -0.132].forEach((sx) => {
            ctx.moveTo(sx * U, side * 0.062 * U);
            ctx.lineTo(sx * U, side * 0.087 * U);
        });
        ctx.stroke();
        // 整流罩上方油箱微色差检修板
        ctx.fillStyle = 'rgba(120, 134, 146, 0.08)';
        ctx.fillRect(0.010 * U, side * 0.067 * U - (side > 0 ? 0 : 0.015 * U), 0.052 * U, 0.015 * U);
    });

    // -----------------------------------------------------------------
    // 3. CV-22 机身主体（通体单一枪炮灰 FS 36118，明暗仅来自曲面光影、微面板色差与污渍）
    // -----------------------------------------------------------------
    const bodyGrad = ctx.createLinearGradient(0, -0.074 * U, 0, 0.074 * U);
    bodyGrad.addColorStop(0, '#4c5660');     // 北侧曲面受光（浅枪炮灰）
    bodyGrad.addColorStop(0.28, '#3d4650');  // FS 36118 主调
    bodyGrad.addColorStop(0.62, '#303841');  // 机身中暗部
    bodyGrad.addColorStop(1, '#1e252c');     // 南侧曲面背光

    ctx.beginPath();
    ctx.moveTo(0.326 * U, 0);                // 圆钝 CV-22 机头前缘
    ctx.quadraticCurveTo(0.312 * U, -0.044 * U, 0.215 * U, -0.069 * U);
    ctx.lineTo(-0.185 * U, -0.065 * U);
    ctx.lineTo(-0.242 * U, -0.050 * U);
    ctx.lineTo(-0.320 * U, -0.031 * U);
    ctx.lineTo(-0.320 * U,  0.031 * U);
    ctx.lineTo(-0.242 * U,  0.050 * U);
    ctx.lineTo(-0.185 * U,  0.065 * U);
    ctx.lineTo(0.215 * U,  0.069 * U);
    ctx.quadraticCurveTo(0.312 * U,  0.044 * U, 0.326 * U, 0);
    ctx.closePath();
    ctx.fillStyle = bodyGrad;
    ctx.fill();

    // 裁剪至机身内部绘制单一灰阶内的面板色差、蒙皮缝、特征结构与低可视标识
    ctx.save();
    ctx.clip();

    // 3A. 机头地形跟随雷达整流罩（AN/APQ-186，与机身同色枪炮灰，圆钝凸起罩体 + 铰链缝）
    const radomeGrad = ctx.createRadialGradient(0.304 * U, -0.012 * U, 0.006 * U, 0.296 * U, 0, 0.048 * U);
    radomeGrad.addColorStop(0, '#505b66');
    radomeGrad.addColorStop(0.65, '#3b444e');
    radomeGrad.addColorStop(1, '#262e36');
    ctx.fillStyle = radomeGrad;
    ctx.beginPath();
    ctx.moveTo(0.332 * U, -0.048 * U);
    ctx.lineTo(0.272 * U, -0.048 * U);
    ctx.quadraticCurveTo(0.258 * U, 0, 0.272 * U, 0.048 * U);
    ctx.lineTo(0.332 * U, 0.048 * U);
    ctx.closePath();
    ctx.fill();
    // 雷达罩环向接缝与固定搭扣
    ctx.strokeStyle = 'rgba(12, 17, 22, 0.72)';
    ctx.lineWidth = 0.0028 * U;
    ctx.beginPath();
    ctx.moveTo(0.272 * U, -0.048 * U);
    ctx.quadraticCurveTo(0.258 * U, 0, 0.272 * U, 0.048 * U);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(136, 150, 162, 0.26)';
    ctx.lineWidth = 0.0018 * U;
    ctx.beginPath();
    ctx.moveTo(0.275 * U, -0.046 * U);
    ctx.quadraticCurveTo(0.262 * U, 0, 0.275 * U, 0.046 * U);
    ctx.stroke();

    // 3B. 同色系邻接蒙皮面板微色差（真实枪炮灰机身补漆与铆接蒙皮变化，无分色涂装）
    [
        { x: 0.132, y: -0.042, w: 0.056, h: 0.036, a: 'rgba(148, 162, 174, 0.055)' },
        { x: -0.088, y: -0.044, w: 0.072, h: 0.040, a: 'rgba(12, 17, 22, 0.10)' },
        { x: -0.172, y:  0.004, w: 0.068, h: 0.038, a: 'rgba(148, 162, 174, 0.05)' },
        { x: -0.248, y: -0.028, w: 0.055, h: 0.056, a: 'rgba(10, 15, 20, 0.09)' },
    ].forEach((p) => {
        ctx.fillStyle = p.a;
        ctx.fillRect(p.x * U, p.y * U, p.w * U, p.h * U);
    });

    // 机身顶部同色暗灰防滑走道（极低对比，无彩色边）
    [-1, 1].forEach((side) => {
        ctx.fillStyle = 'rgba(18, 23, 29, 0.44)';
        ctx.fillRect(-0.155 * U, side * 0.042 * U - (side > 0 ? 0.010 * U : 0), 0.265 * U, 0.010 * U);
    });

    // 3C. 蒙皮横向隔框线、纵向桁条与机身脊背曲面高光
    ctx.strokeStyle = 'rgba(11, 16, 22, 0.56)';
    ctx.lineWidth = 0.0022 * U;
    [0.192, 0.124, -0.028, -0.112, -0.184, -0.254].forEach((fx) => {
        ctx.beginPath();
        ctx.moveTo(fx * U, -0.072 * U);
        ctx.lineTo(fx * U,  0.072 * U);
        ctx.stroke();
    });
    // 机身纵向背脊桁条线 + 微弱油污流痕
    ctx.strokeStyle = 'rgba(164, 178, 190, 0.14)';
    ctx.lineWidth = 0.0026 * U;
    ctx.beginPath();
    ctx.moveTo(0.175 * U, -0.018 * U);
    ctx.lineTo(-0.295 * U, -0.010 * U);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(10, 15, 20, 0.26)';
    ctx.lineWidth = 0.0018 * U;
    ctx.beginPath();
    ctx.moveTo(0.175 * U, 0.022 * U);
    ctx.lineTo(-0.285 * U, 0.016 * U);
    ctx.stroke();

    // 3D. 闭合状态后货舱尾跳板轮廓线（停机闭合，无任何武器外露）
    ctx.strokeStyle = 'rgba(10, 15, 20, 0.72)';
    ctx.lineWidth = 0.0026 * U;
    ctx.strokeRect(-0.278 * U, -0.026 * U, 0.088 * U, 0.052 * U);
    ctx.strokeStyle = 'rgba(130, 144, 156, 0.20)';
    ctx.lineWidth = 0.0016 * U;
    ctx.beginPath();
    ctx.moveTo(-0.268 * U, -0.016 * U); ctx.lineTo(-0.198 * U, -0.016 * U);
    ctx.moveTo(-0.268 * U,  0.016 * U); ctx.lineTo(-0.198 * U,  0.016 * U);
    ctx.stroke();

    // 3E. 顶部功能检修盖板（细线条+四角微紧固件点）
    [
        { x: 0.148 * U, y: -0.016 * U, w: 0.028 * U, h: 0.020 * U },
        { x: -0.075 * U, y: 0.014 * U, w: 0.034 * U, h: 0.022 * U },
        { x: -0.152 * U, y: -0.020 * U, w: 0.026 * U, h: 0.018 * U },
    ].forEach((hb) => {
        ctx.fillStyle = 'rgba(20, 27, 34, 0.32)';
        ctx.fillRect(hb.x - hb.w / 2, hb.y - hb.h / 2, hb.w, hb.h);
        ctx.strokeStyle = 'rgba(116, 130, 142, 0.34)';
        ctx.lineWidth = 0.0018 * U;
        ctx.strokeRect(hb.x - hb.w / 2, hb.y - hb.h / 2, hb.w, hb.h);
    });

    // 3F. 右舷前侧舱门（低对比门框、铰链、把手）
    ctx.fillStyle = '#262f38';
    ctx.strokeStyle = '#566472';
    ctx.lineWidth = 0.0020 * U;
    ctx.fillRect(0.115 * U, 0.046 * U, 0.042 * U, 0.018 * U);
    ctx.strokeRect(0.115 * U, 0.046 * U, 0.042 * U, 0.018 * U);
    ctx.fillStyle = '#738290';
    ctx.fillRect(0.122 * U, 0.053 * U, 0.008 * U, 0.003 * U);

    // 3G. 舷窗（深色无发光小圆窗，极微暗玻璃反光）
    [-1, 1].forEach((side) => {
        [-0.152, -0.118, -0.084, -0.050].forEach((wx) => {
            const wy = side * 0.054 * U;
            ctx.fillStyle = '#0b1016';
            ctx.strokeStyle = '#4e5c69';
            ctx.lineWidth = 0.0018 * U;
            ctx.beginPath();
            ctx.ellipse(wx * U, wy, 0.0075 * U, 0.0042 * U, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        });
    });

    // 3H. CV-22 特征件：机身侧面小型告警传感器窗口（MAWS/RWR）+ 尾部干扰弹投放器（ALE-47）
    // 1) 前后机身两侧小型暗色光电/雷达告警传感器窗
    [-1, 1].forEach((side) => {
        ctx.fillStyle = '#10171f';
        ctx.strokeStyle = '#5e6d7a';
        ctx.lineWidth = 0.0016 * U;
        ctx.beginPath();
        ctx.arc(0.240 * U, side * 0.052 * U, 0.0044 * U, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(-0.246 * U, side * 0.040 * U, 0.0040 * U, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 2) 尾部双联矩形干扰弹投放器（Chaff/Flare dispenser，贴于尾梁两侧）
        const cfX = -0.228 * U;
        const cfY = side * 0.043 * U - (side > 0 ? 0.009 * U : 0);
        ctx.fillStyle = '#1b222a';
        ctx.strokeStyle = '#566472';
        ctx.lineWidth = 0.0018 * U;
        ctx.fillRect(cfX, cfY, 0.022 * U, 0.009 * U);
        ctx.strokeRect(cfX, cfY, 0.022 * U, 0.009 * U);
        // 投放器弹仓格子细线
        ctx.strokeStyle = '#0a0f14';
        ctx.lineWidth = 0.0014 * U;
        ctx.beginPath();
        ctx.moveTo(cfX + 0.011 * U, cfY); ctx.lineTo(cfX + 0.011 * U, cfY + 0.009 * U);
        ctx.stroke();
    });

    // 3I. 低可视小号机身编号（浅灰低对比，凑近可见，绝不抢眼）
    ctx.font = `600 ${(0.015 * U).toFixed(1)}px monospace`;
    ctx.fillStyle = 'rgba(154, 168, 180, 0.36)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('07', -0.095 * U, -0.016 * U);

    ctx.restore(); // end fuselage clip

    // 机身主轮廓克制金属边线（把深灰飞机从深灰蓝地面托出来）
    ctx.beginPath();
    ctx.moveTo(0.326 * U, 0);
    ctx.quadraticCurveTo(0.312 * U, -0.044 * U, 0.215 * U, -0.069 * U);
    ctx.lineTo(-0.185 * U, -0.065 * U);
    ctx.lineTo(-0.242 * U, -0.050 * U);
    ctx.lineTo(-0.320 * U, -0.031 * U);
    ctx.lineTo(-0.320 * U,  0.031 * U);
    ctx.lineTo(-0.242 * U,  0.050 * U);
    ctx.lineTo(-0.185 * U,  0.065 * U);
    ctx.lineTo(0.215 * U,  0.069 * U);
    ctx.quadraticCurveTo(0.312 * U,  0.044 * U, 0.326 * U, 0);
    ctx.closePath();
    ctx.strokeStyle = '#637280';
    ctx.lineWidth = 0.0040 * U;
    ctx.stroke();

    // -----------------------------------------------------------------
    // 4. CV-22 机头特征件 B & C：下巴 FLIR 光电转塔 + 右颊收起态空中加油探管
    // -----------------------------------------------------------------
    // 4A. 下巴 FLIR 光电转塔（AN/AAQ-27，机头前下方突出球形转塔 + 暗光学窗口）
    const flirX = 0.332 * U;
    const flirY = 0.003 * U;
    ctx.save();
    // 转塔下影
    ctx.fillStyle = 'rgba(2, 5, 9, 0.55)';
    ctx.beginPath();
    ctx.arc(flirX + 0.004 * U, flirY + 0.005 * U, 0.0135 * U, 0, Math.PI * 2);
    ctx.fill();
    // 球形转塔壳体（深枪炮灰）
    const flirGrad = ctx.createRadialGradient(flirX - 0.003 * U, flirY - 0.003 * U, 0.002 * U, flirX, flirY, 0.013 * U);
    flirGrad.addColorStop(0, '#55626f');
    flirGrad.addColorStop(0.65, '#303942');
    flirGrad.addColorStop(1, '#182028');
    ctx.fillStyle = flirGrad;
    ctx.strokeStyle = '#6b7a88';
    ctx.lineWidth = 0.0022 * U;
    ctx.beginPath();
    ctx.arc(flirX, flirY, 0.0125 * U, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // 光学镜头深色玻璃窗口（朝东前下方）
    ctx.fillStyle = '#070e15';
    ctx.strokeStyle = '#475563';
    ctx.lineWidth = 0.0016 * U;
    ctx.beginPath();
    ctx.ellipse(flirX + 0.0045 * U, flirY + 0.001 * U, 0.0052 * U, 0.0068 * U, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // 极克制镜面微反光点
    ctx.fillStyle = 'rgba(165, 198, 218, 0.36)';
    ctx.beginPath();
    ctx.arc(flirX + 0.0035 * U, flirY - 0.0015 * U, 0.0018 * U, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 4B. 右颊收起状态空中加油探管（沿右舷机身纵轴平直向前收拢，完全在座舱窗外且不超出机头/坪面）
    ctx.save();
    ctx.fillStyle = '#2d363f';
    ctx.strokeStyle = '#5c6a77';
    ctx.lineWidth = 0.0020 * U;
    ctx.fillRect(0.214 * U, 0.052 * U, 0.064 * U, 0.009 * U);
    ctx.strokeRect(0.214 * U, 0.052 * U, 0.064 * U, 0.009 * U);
    // 平直收起短探管桩（平行机身方向，止于 x = +0.312*U，稳在机头与坪面东尖端以内）
    ctx.strokeStyle = '#73818e';
    ctx.lineWidth = 0.0032 * U;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0.278 * U, 0.0565 * U);
    ctx.lineTo(0.312 * U, 0.0565 * U);
    ctx.stroke();
    ctx.fillStyle = '#9aa8b4';
    ctx.beginPath();
    ctx.arc(0.313 * U, 0.0565 * U, 0.0023 * U, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // -----------------------------------------------------------------
    // 5. 座舱玻璃（深色烟熏装甲风挡，干净玻璃面 + 真实对称风挡分格 + 柔和渐变反光，无任何斜跨部件）
    // -----------------------------------------------------------------
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0.264 * U, -0.028 * U);
    ctx.quadraticCurveTo(0.276 * U, 0, 0.264 * U, 0.028 * U);
    ctx.lineTo(0.194 * U, 0.052 * U);
    ctx.lineTo(0.180 * U, 0.046 * U);
    ctx.lineTo(0.180 * U, -0.046 * U);
    ctx.lineTo(0.194 * U, -0.052 * U);
    ctx.closePath();
    ctx.fillStyle = '#070b10';
    ctx.fill();

    // 内部隐约可见并列双座头枕与深色仪表遮光罩
    ctx.fillStyle = '#1b232b';
    ctx.fillRect(0.192 * U, -0.028 * U, 0.020 * U, 0.018 * U);
    ctx.fillRect(0.192 * U,  0.010 * U, 0.020 * U, 0.018 * U);
    ctx.fillStyle = '#111820';
    ctx.fillRect(0.234 * U, -0.030 * U, 0.020 * U, 0.060 * U);

    // 深色烟熏玻璃面 + 柔和受光渐变（删去硬边斜向反光条，确保玻璃面干净无斜件）
    const glassGrad = ctx.createLinearGradient(0.270 * U, -0.044 * U, 0.182 * U, 0.044 * U);
    glassGrad.addColorStop(0, 'rgba(66, 84, 100, 0.42)');
    glassGrad.addColorStop(0.32, 'rgba(26, 38, 48, 0.62)');
    glassGrad.addColorStop(0.68, 'rgba(13, 20, 28, 0.78)');
    glassGrad.addColorStop(1, 'rgba(7, 11, 16, 0.86)');
    ctx.fillStyle = glassGrad;
    ctx.fill();

    // 真实 CV-22 对称装甲窗框与正交分格中柱（无斜穿玻璃的线条）
    ctx.strokeStyle = '#38424c';
    ctx.lineWidth = 0.0048 * U;
    ctx.stroke();
    ctx.lineWidth = 0.0036 * U;
    ctx.beginPath();
    // 前后正中脊柱
    ctx.moveTo(0.272 * U, 0); ctx.lineTo(0.180 * U, 0);
    // 前风挡与后顶窗横梁
    ctx.moveTo(0.218 * U, -0.044 * U); ctx.lineTo(0.218 * U,  0.044 * U);
    // 前风挡左右侧柱（沿机身方向与侧窗 cleanly 分格）
    ctx.moveTo(0.254 * U, -0.031 * U); ctx.lineTo(0.218 * U, -0.031 * U);
    ctx.moveTo(0.254 * U,  0.031 * U); ctx.lineTo(0.218 * U,  0.031 * U);
    ctx.stroke();
    ctx.restore();

    // -----------------------------------------------------------------
    // 6. 机身外部天线（克制数量：背脊 2 根刀型天线 + 后段 1 根细鞭状天线）
    // -----------------------------------------------------------------
    // 背部前/后刀型通信天线
    [
        { x: -0.098 * U, y: -0.002 * U, l: 0.024 * U },
        { x: -0.188 * U, y:  0.003 * U, l: 0.020 * U },
    ].forEach((ant) => {
        ctx.fillStyle = '#586572';
        ctx.strokeStyle = '#121820';
        ctx.lineWidth = 0.0018 * U;
        ctx.beginPath();
        ctx.moveTo(ant.x - ant.l * 0.5, ant.y - 0.003 * U);
        ctx.lineTo(ant.x + ant.l * 0.5, ant.y - 0.0015 * U);
        ctx.lineTo(ant.x + ant.l * 0.35, ant.y + 0.0035 * U);
        ctx.lineTo(ant.x - ant.l * 0.5, ant.y + 0.0025 * U);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    });
    // 尾背细鞭状 HF 天线
    ctx.strokeStyle = '#8b99a6';
    ctx.lineWidth = 0.0016 * U;
    ctx.beginPath();
    ctx.moveTo(-0.236 * U, 0.010 * U);
    ctx.lineTo(-0.282 * U, 0.028 * U);
    ctx.stroke();

    // -----------------------------------------------------------------
    // 7. H 型尾翼（单一枪炮灰 + 升降舵/方向舵缝 + 低可视小号尾号，去所有彩条）
    // -----------------------------------------------------------------
    ctx.save();
    const tailGrad = ctx.createLinearGradient(-0.334 * U, -0.135 * U, -0.276 * U, 0.135 * U);
    tailGrad.addColorStop(0, '#46505a');
    tailGrad.addColorStop(0.5, '#343d46');
    tailGrad.addColorStop(1, '#222a32');
    ctx.fillStyle = tailGrad;
    ctx.strokeStyle = '#637280';
    ctx.lineWidth = 0.0034 * U;
    ctx.beginPath();
    ctx.moveTo(-0.278 * U, -0.134 * U);
    ctx.lineTo(-0.333 * U, -0.128 * U);
    ctx.lineTo(-0.333 * U,  0.128 * U);
    ctx.lineTo(-0.278 * U,  0.134 * U);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 升降舵铰链线与翼肋线
    ctx.strokeStyle = 'rgba(10, 15, 20, 0.68)';
    ctx.lineWidth = 0.0024 * U;
    ctx.beginPath();
    ctx.moveTo(-0.312 * U, -0.130 * U);
    ctx.lineTo(-0.312 * U,  0.130 * U);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(148, 162, 174, 0.18)';
    ctx.lineWidth = 0.0016 * U;
    [-0.085, -0.042, 0.042, 0.085].forEach((ty) => {
        ctx.beginPath();
        ctx.moveTo(-0.280 * U, ty * U);
        ctx.lineTo(-0.312 * U, ty * U);
        ctx.stroke();
    });

    // 双垂尾端板（单一枪炮灰，去黄条）
    [-1, 1].forEach((side) => {
        const fy = side * 0.136 * U;
        ctx.fillStyle = side < 0 ? '#4c5660' : '#252e37';
        ctx.strokeStyle = '#6b7a88';
        ctx.lineWidth = 0.0030 * U;
        ctx.beginPath();
        ctx.moveTo(-0.262 * U, fy - side * 0.009 * U);
        ctx.lineTo(-0.338 * U, fy - side * 0.006 * U);
        ctx.lineTo(-0.342 * U, fy + side * 0.011 * U);
        ctx.lineTo(-0.268 * U, fy + side * 0.008 * U);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // 方向舵分割细缝
        ctx.strokeStyle = 'rgba(10, 15, 20, 0.65)';
        ctx.lineWidth = 0.0018 * U;
        ctx.beginPath();
        ctx.moveTo(-0.314 * U, fy - side * 0.007 * U);
        ctx.lineTo(-0.314 * U, fy + side * 0.009 * U);
        ctx.stroke();
    });
    // 极小号低可视尾号
    ctx.font = `600 ${(0.014 * U).toFixed(1)}px monospace`;
    ctx.fillStyle = 'rgba(154, 168, 180, 0.36)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('07', -0.295 * U, -0.074 * U);
    ctx.restore();

    // -----------------------------------------------------------------
    // 8. 高置略前掠直机翼（单一枪炮灰 + 襟副翼缝 + 检修盖 + 低可视极小单色徽标轮廓）
    // -----------------------------------------------------------------
    ctx.save();
    const wingGrad = ctx.createLinearGradient(0.080 * U, -0.282 * U, -0.018 * U, 0.282 * U);
    wingGrad.addColorStop(0, '#4f5963');
    wingGrad.addColorStop(0.35, '#3c454f');
    wingGrad.addColorStop(0.72, '#303841');
    wingGrad.addColorStop(1, '#232b33');

    ctx.beginPath();
    ctx.moveTo(0.078 * U, -0.282 * U);
    ctx.lineTo(0.088 * U,  0);
    ctx.lineTo(0.078 * U,  0.282 * U);
    ctx.lineTo(-0.016 * U,  0.282 * U);
    ctx.lineTo(-0.022 * U,  0);
    ctx.lineTo(-0.016 * U, -0.282 * U);
    ctx.closePath();
    ctx.fillStyle = wingGrad;
    ctx.fill();
    ctx.strokeStyle = '#6b7a88';
    ctx.lineWidth = 0.0038 * U;
    ctx.stroke();

    // 襟副翼分段线与翼肋缝
    ctx.strokeStyle = 'rgba(10, 15, 20, 0.68)';
    ctx.lineWidth = 0.0026 * U;
    ctx.beginPath();
    ctx.moveTo(0.006 * U, -0.274 * U); ctx.lineTo(0.006 * U, -0.056 * U);
    ctx.moveTo(0.006 * U,  0.056 * U); ctx.lineTo(0.006 * U,  0.274 * U);
    ctx.moveTo(0.006 * U, -0.165 * U); ctx.lineTo(-0.016 * U, -0.165 * U);
    ctx.moveTo(0.006 * U,  0.165 * U); ctx.lineTo(-0.016 * U,  0.165 * U);
    ctx.stroke();

    // 翼面同色检修盖、重力加油口（灰钢盖，无红点）与翼尖转轴整流罩（无红框）
    [-1, 1].forEach((side) => {
        ctx.fillStyle = 'rgba(20, 26, 33, 0.34)';
        ctx.strokeStyle = 'rgba(124, 138, 150, 0.32)';
        ctx.lineWidth = 0.0018 * U;
        ctx.fillRect(0.026 * U, side * 0.118 * U - 0.015 * U, 0.030 * U, 0.030 * U);
        ctx.strokeRect(0.026 * U, side * 0.118 * U - 0.015 * U, 0.030 * U, 0.030 * U);

        // 翼上加油口暗钢盖
        ctx.fillStyle = '#252e37';
        ctx.strokeStyle = '#5c6a77';
        ctx.lineWidth = 0.0016 * U;
        ctx.beginPath();
        ctx.arc(0.052 * U, side * 0.188 * U, 0.0046 * U, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 翼尖转轴过渡整流罩
        ctx.fillStyle = '#303942';
        ctx.strokeStyle = '#5c6a77';
        ctx.lineWidth = 0.0020 * U;
        ctx.fillRect(0.010 * U, side * 0.244 * U - (side > 0 ? 0 : 0.017 * U), 0.054 * U, 0.017 * U);
        ctx.strokeRect(0.010 * U, side * 0.244 * U - (side > 0 ? 0 : 0.017 * U), 0.054 * U, 0.017 * U);
    });

    // 中央折叠转盘圆环（同色枪炮灰结构）
    ctx.fillStyle = '#2d3640';
    ctx.strokeStyle = '#5b6a78';
    ctx.lineWidth = 0.0028 * U;
    ctx.beginPath();
    ctx.arc(0.034 * U, 0, 0.042 * U, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 低可视极小尺寸单色线框百眼防务轮廓标（低对比浅灰，凑近可见，绝非彩色招牌）
    ctx.save();
    ctx.translate(0.034 * U, 0);
    const hr = 0.017 * U;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
        const a = i * (Math.PI / 3);
        const hx = Math.cos(a) * hr;
        const hy = Math.sin(a) * hr;
        if (i === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
    ctx.strokeStyle = 'rgba(154, 168, 180, 0.34)';
    ctx.lineWidth = 0.0020 * U;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-0.011 * U, 0);
    ctx.quadraticCurveTo(0, -0.008 * U, 0.011 * U, 0);
    ctx.quadraticCurveTo(0,  0.008 * U, -0.011 * U, 0);
    ctx.stroke();
    ctx.fillStyle = 'rgba(154, 168, 180, 0.34)';
    ctx.beginPath();
    ctx.arc(0, 0, 0.0028 * U, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.restore();

    // -----------------------------------------------------------------
    // 9. 双翼尖发动机倾转短舱（旋翼垂直态，枪炮灰单一色 + 进气格栅 + IR 抑制排气结构 + 克制烧蚀）
    //    去全部红黄警示条，左右独立轻微烟熏差异
    // -----------------------------------------------------------------
    const drawNacelle = (isSouth) => {
        const ny = (isSouth ? 1 : -1) * AC_ROTOR_Y_N * U;
        const nx = AC_ROTOR_X_N * U;
        const nLen = 0.140 * U;
        const nWid = 0.068 * U;
        ctx.save();
        ctx.translate(nx, ny);

        // 外侧 3/4 立体侧面
        const sideDir = isSouth ? 1 : -1;
        ctx.fillStyle = isSouth ? '#171f27' : '#323c46';
        traceRoundRect(ctx, -nLen * 0.50, -nWid * 0.50 + sideDir * 0.007 * U, nLen, nWid, 0.018 * U);
        ctx.fill();

        // 短舱单一枪炮灰曲面渐变
        const nGrad = ctx.createLinearGradient(0, -nWid / 2, 0, nWid / 2);
        nGrad.addColorStop(0, '#4e5862');
        nGrad.addColorStop(0.45, '#374049');
        nGrad.addColorStop(1, '#1e252d');
        ctx.fillStyle = nGrad;
        ctx.strokeStyle = '#6b7a88';
        ctx.lineWidth = 0.0034 * U;
        traceRoundRect(ctx, -nLen * 0.50, -nWid * 0.50, nLen, nWid, 0.018 * U);
        ctx.fill();
        ctx.stroke();

        // 前进气口 + 防护格栅
        ctx.fillStyle = '#0c1117';
        ctx.fillRect(nLen * 0.30, -nWid * 0.34, nLen * 0.16, nWid * 0.68);
        ctx.strokeStyle = '#53616e';
        ctx.lineWidth = 0.0020 * U;
        for (let g = -2; g <= 2; g++) {
            ctx.beginPath();
            ctx.moveTo(nLen * 0.30, g * nWid * 0.13);
            ctx.lineTo(nLen * 0.46, g * nWid * 0.13);
            ctx.stroke();
        }

        // CV-22 红外抑制（IR Suppressor）扁口百叶排气结构 + 克制暗烟熏烧蚀
        const exGrad = ctx.createLinearGradient(-nLen * 0.28, 0, -nLen * 0.60, 0);
        exGrad.addColorStop(0, isSouth ? 'rgba(22, 20, 19, 0.72)' : 'rgba(20, 21, 24, 0.66)');
        exGrad.addColorStop(0.55, isSouth ? 'rgba(54, 46, 42, 0.44)' : 'rgba(48, 48, 54, 0.38)');
        exGrad.addColorStop(1, 'rgba(18, 20, 22, 0)');
        ctx.fillStyle = exGrad;
        ctx.fillRect(-nLen * 0.60, -nWid * 0.30, nLen * 0.32, nWid * 0.60);

        // IR 抑制排气整流罩 + 内部导流片
        ctx.fillStyle = '#1f2429';
        ctx.strokeStyle = '#5e6b78';
        ctx.lineWidth = 0.0024 * U;
        ctx.fillRect(-nLen * 0.54, -nWid * 0.30, 0.018 * U, nWid * 0.60);
        ctx.strokeRect(-nLen * 0.54, -nWid * 0.30, 0.018 * U, nWid * 0.60);
        ctx.strokeStyle = '#0d1116';
        ctx.lineWidth = 0.0016 * U;
        for (let lv = -1; lv <= 1; lv++) {
            ctx.beginPath();
            ctx.moveTo(-nLen * 0.54, lv * nWid * 0.14);
            ctx.lineTo(-nLen * 0.54 + 0.018 * U, lv * nWid * 0.14);
            ctx.stroke();
        }

        // 发动机整流罩维护盖板缝与搭扣（左右不对称细微差异，无彩条）
        ctx.strokeStyle = 'rgba(10, 15, 20, 0.65)';
        ctx.lineWidth = 0.0020 * U;
        ctx.strokeRect(isSouth ? -0.022 * U : -0.012 * U, -nWid * 0.36, 0.034 * U, nWid * 0.72);
        ctx.beginPath();
        ctx.moveTo(0.028 * U, -nWid * 0.46);
        ctx.lineTo(0.028 * U,  nWid * 0.46);
        ctx.stroke();

        // 顶部旋翼变速箱基环（素枪炮灰金属环）
        ctx.fillStyle = '#1e262e';
        ctx.strokeStyle = '#6b7a88';
        ctx.lineWidth = 0.0028 * U;
        ctx.beginPath();
        ctx.arc(0, 0, 0.025 * U, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    };
    drawNacelle(false);
    drawNacelle(true);

    ctx.restore();
}

// -------------------------------------------------------------------------
// 共享旋翼相位计算（逐帧时间驱动，归一化至 [0, 2π) 彻底杜绝 Float32 截断冻结）
// 转速：0.55 圈/秒（3.46 rad/s，低速怠速，便于看清三片桨叶翼型/根部/桨尖细节，无频闪倒转）
// 左/北旋翼 (side=-1)：顺时针 dir=+1；右/南旋翼 (side=+1)：逆时针 dir=-1，相位错开 0.72 rad
// -------------------------------------------------------------------------
const ROTOR_SPEED_RPS = 0.55;
const ROTOR_BASE_OMEGA = ROTOR_SPEED_RPS * TWO_PI; // ≈ 3.4558 rad/s
const ROTOR_PHASE_OFFSET = 0.72;                   // 左右旋翼初始相位错开 ~41.3°

function getRotorPhaseState(time, side) {
    // 时间驱动连续转角 + 极微弱怠速呼吸起伏（角速度恒正、平滑无回跳）
    const theta = time * ROTOR_BASE_OMEGA + 0.04 * Math.sin(time * 0.85);
    const dir = side < 0 ? 1 : -1;
    const baseAngle = wrapAngle(side < 0 ? theta : (-theta + ROTOR_PHASE_OFFSET));
    return { dir, baseAngle };
}

// 勾勒真实 CV-22 阔弦扭转后掠桨叶外形（窄桨根过渡 -> 中段渐宽 -> 外段收窄 -> 桨尖略向后掠 -dir）
function traceCV22BladePath(ctx, U, rRad, dir, widthScale) {
    const sweep = -dir * 0.0145 * U;
    const lead = dir; // 前缘在旋转前进方向 +dir 一侧
    const hwNeck = 0.0068 * U * widthScale;
    const hwMid  = 0.0158 * U * widthScale;
    const hwOut  = 0.0102 * U * widthScale;
    const hwTip  = 0.0062 * U * widthScale;

    ctx.beginPath();
    // 前缘（由根部颈肩平滑展宽至中段，再优雅收窄并在桨尖向 -dir 后掠）
    ctx.moveTo(0.040 * U, lead * hwNeck);
    ctx.bezierCurveTo(
        rRad * 0.22, lead * hwMid * 1.06,
        rRad * 0.56, lead * hwMid * 0.92,
        rRad * 0.86, lead * hwOut
    );
    ctx.lineTo(rRad * 0.985, lead * hwTip + sweep * 0.68);
    // 桨尖略后掠圆角端面
    ctx.quadraticCurveTo(rRad * 1.005, sweep * 0.95, rRad * 0.972, -lead * hwTip + sweep);
    // 后缘（由后掠桨尖收向根部颈肩）
    ctx.lineTo(rRad * 0.84, -lead * hwOut * 0.96);
    ctx.bezierCurveTo(
        rRad * 0.54, -lead * hwMid * 0.88,
        rRad * 0.22, -lead * hwMid * 0.96,
        0.040 * U, -lead * hwNeck
    );
    ctx.closePath();
}

// =========================================================================
// 动态层 1（落在坪面与机身之间）：提亮绿色 TLOF 边灯追逐 + 引导灯 + 西南角橙色信标 + GPU 绿灯 + 同步旋翼地面投影
// =========================================================================
function drawHelipadDynamicUnderAircraft(ctx, U, time, layout) {
    // 提亮一档的真实绿色 TLOF 灯具光晕（醒目但光晕收敛，不霓虹）
    const glowGreen = getGlowSprite('tlof_green_bright', 'rgba(209,250,229,0.96)', 'rgba(16,185,129,0.48)', 'rgba(16,185,129,0)');
    const glowAmber = getGlowSprite('corner_amber', 'rgba(254,215,170,0.95)', 'rgba(249,115,22,0.46)', 'rgba(249,115,22,0)');

    // 1. 坪面边灯追逐（2.4s 周期朝东尖端流水点亮，真实绿灯醒目亮度）
    const chaseProg = (time / 2.4) % 1.0;
    const waveIntensity = (phase) => {
        let d = chaseProg - phase;
        if (d < -0.5) d += 1.0;
        if (d > 0.5) d -= 1.0;
        if (d >= 0 && d < 0.24) return Math.pow(1 - d / 0.24, 1.5);
        if (d < 0 && d > -0.06) return 1 + d / 0.06;
        return 0;
    };

    layout.edgeLights.forEach((lt) => {
        const w = waveIntensity(lt.phase);
        const level = 0.28 + 0.72 * w;
        const rCore = (lt.corner ? 0.0058 : 0.0048) * U;
        const rHalo = (lt.corner ? 0.022 : 0.017) * U * (0.62 + 0.38 * w);
        drawGlowDot(ctx, glowGreen, lt.x, lt.y, rHalo, level * 0.84);
        ctx.fillStyle = `rgba(134, 239, 172, ${(0.52 + 0.48 * w).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(lt.x, lt.y, rCore, 0, TWO_PI);
        ctx.fill();
        if (w > 0.45) {
            ctx.fillStyle = `rgba(236, 253, 245, ${((w - 0.45) * 1.45).toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(lt.x, lt.y, rCore * 0.52, 0, TWO_PI);
            ctx.fill();
        }
    });

    // 2. 东侧 3 盏绿色引导灯（同步提亮，光晕克制）
    layout.approachLights.forEach((al) => {
        const w = waveIntensity(al.phase);
        const level = 0.32 + 0.68 * w;
        drawGlowDot(ctx, glowGreen, al.x, al.y, 0.023 * U * (0.64 + 0.36 * w), level * 0.86);
        ctx.fillStyle = `rgba(134, 239, 172, ${(0.55 + 0.45 * w).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(al.x, al.y, 0.0052 * U, 0, TWO_PI);
        ctx.fill();
    });

    // 2B. 西南安全网转角橙色旋转信标（周期性旋转反射脉冲，克制光晕，不进旋翼扫掠圆）
    const cornerBeaconPt = { x: layout.outer[2].x + 0.022 * U, y: layout.outer[2].y + 0.014 * U };
    const rotBeamAng = wrapAngle(time * 3.8);
    const beaconPulse = 0.42 + 0.58 * Math.pow(0.5 + 0.5 * Math.sin(time * 3.8), 2.2);
    drawGlowDot(ctx, glowAmber, cornerBeaconPt.x, cornerBeaconPt.y, 0.024 * U * (0.72 + 0.28 * beaconPulse), 0.72 * beaconPulse);
    ctx.save();
    ctx.translate(cornerBeaconPt.x, cornerBeaconPt.y);
    ctx.rotate(rotBeamAng);
    const sweepGrad = ctx.createRadialGradient(0, 0, 0.002 * U, 0, 0, 0.026 * U);
    sweepGrad.addColorStop(0, 'rgba(255, 237, 213, 0.52)');
    sweepGrad.addColorStop(0.45, 'rgba(249, 115, 22, 0.20)');
    sweepGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = sweepGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 0.026 * U, -0.34, 0.34);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = `rgba(255, 237, 213, ${(0.55 + 0.45 * beaconPulse).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(0, 0, 0.0036 * U, 0, TWO_PI);
    ctx.fill();
    ctx.restore();

    // 3. 西北角 GPU 电源箱小状态绿灯
    const gpuLed = 0.38 + 0.52 * (0.5 + 0.5 * Math.sin(time * 3.1));
    const gpuLedX = -0.145 * U;
    const gpuLedY = -0.194 * U;
    drawGlowDot(ctx, glowGreen, gpuLedX, gpuLedY, 0.010 * U, gpuLed * 0.52);
    ctx.fillStyle = `rgba(134, 239, 172, ${gpuLed.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(gpuLedX, gpuLedY, 0.0028 * U, 0, TWO_PI);
    ctx.fill();

    // 4. 同步动态旋翼地面投影（与上方三片桨叶共享同一转角，带 3 层更淡更糊的拖尾投影残影）
    const acX = AC_POS_N.x * U;
    const acY = AC_POS_N.y * U;
    const shOffX = 0.020 * U;
    const shOffY = 0.026 * U;
    const rRad = AC_ROTOR_R_N * U;
    const shadowGhostLags = [0.065, 0.145, 0.240];
    const shadowGhostAlphas = [0.095, 0.052, 0.024];
    const shadowGhostWidths = [1.26, 1.58, 1.95];

    [-1, 1].forEach((side) => {
        const rx = acX + AC_ROTOR_X_N * U + shOffX;
        const ry = acY + side * AC_ROTOR_Y_N * U + shOffY;
        const { dir, baseAngle } = getRotorPhaseState(time, side);

        ctx.save();
        ctx.translate(rx, ry);

        // 极淡柔和圆盘投影雾影（无描边硬圈）
        const shDisc = ctx.createRadialGradient(0, 0, rRad * 0.14, 0, 0, rRad);
        shDisc.addColorStop(0, 'rgba(2, 5, 9, 0.018)');
        shDisc.addColorStop(0.75, 'rgba(2, 5, 9, 0.055)');
        shDisc.addColorStop(1, 'rgba(2, 5, 9, 0)');
        ctx.fillStyle = shDisc;
        ctx.beginPath();
        ctx.arc(0, 0, rRad, 0, TWO_PI);
        ctx.fill();

        // 三片桨叶同步旋转投影 + 反向拖尾软残影
        for (let b = 0; b < 3; b++) {
            const ba = wrapAngle(baseAngle + b * (TWO_PI / 3));
            for (let g = shadowGhostLags.length - 1; g >= 0; g--) {
                ctx.save();
                ctx.rotate(wrapAngle(ba - dir * shadowGhostLags[g]));
                ctx.fillStyle = `rgba(2, 5, 9, ${shadowGhostAlphas[g]})`;
                traceCV22BladePath(ctx, U, rRad, dir, shadowGhostWidths[g]);
                ctx.fill();
                ctx.restore();
            }
            ctx.save();
            ctx.rotate(ba);
            ctx.fillStyle = 'rgba(2, 5, 9, 0.20)';
            traceCV22BladePath(ctx, U, rRad, dir, 1.06);
            ctx.fill();
            ctx.restore();
        }
        ctx.restore();
    });
}

// =========================================================================
// 动态层 2（叠加在静态机身之上）：座舱微光 + 淡热浪 + 四层真实怠速双旋翼 +
//                                防撞双闪 + 航行灯/尾白频闪 + 橙白相间风向袋飘动
// =========================================================================
function drawHelipadDynamicOverAircraft(ctx, U, time, layout) {
    const glowRed = getGlowSprite('nav_red', 'rgba(252,165,165,0.82)', 'rgba(220,38,38,0.34)', 'rgba(220,38,38,0)');
    const glowGreen = getGlowSprite('nav_green', 'rgba(167,243,208,0.82)', 'rgba(22,163,74,0.34)', 'rgba(22,163,74,0)');
    const glowWhite = getGlowSprite('nav_white', 'rgba(241,245,249,0.88)', 'rgba(186,204,224,0.34)', 'rgba(186,204,224,0)');
    const glowTeal = getGlowSprite('mfd_teal', 'rgba(153,246,228,0.50)', 'rgba(16,185,129,0.18)', 'rgba(16,185,129,0)');

    const acX = AC_POS_N.x * U;
    const acY = AC_POS_N.y * U;

    ctx.save();
    ctx.translate(acX, acY);

    // -----------------------------------------------------------------
    // 动态 #6：座舱仪表微光（保持低档克制，透过深色烟熏风挡可见微弱通电绿光）
    // -----------------------------------------------------------------
    const mfdBreath = 0.55 + 0.35 * Math.sin(time * (Math.PI * 2 / 3.2));
    drawGlowDot(ctx, glowTeal, 0.242 * U, -0.014 * U, 0.013 * U, 0.16 * mfdBreath);
    drawGlowDot(ctx, glowTeal, 0.242 * U,  0.014 * U, 0.013 * U, 0.14 * mfdBreath);

    ctx.save();
    ctx.fillStyle = `rgba(34, 168, 132, ${(0.16 + 0.14 * mfdBreath).toFixed(2)})`;
    ctx.fillRect(0.238 * U, -0.023 * U, 0.010 * U, 0.017 * U);
    ctx.fillStyle = `rgba(34, 168, 132, ${(0.14 + 0.12 * mfdBreath).toFixed(2)})`;
    ctx.fillRect(0.238 * U,  0.006 * U, 0.010 * U, 0.017 * U);

    const scanT = (time * 0.85) % 1.0;
    ctx.fillStyle = 'rgba(134, 239, 172, 0.44)';
    ctx.fillRect(0.238 * U, (-0.023 + scanT * 0.016) * U, 0.010 * U, 0.0018 * U);

    ctx.strokeStyle = 'rgba(134, 239, 172, 0.46)';
    ctx.lineWidth = 0.0016 * U;
    ctx.beginPath();
    for (let i = 0; i <= 5; i++) {
        const wy = (0.008 + i * 0.0028) * U;
        const wx = (0.243 + Math.sin(time * 7.5 + i * 1.4) * 0.0032) * U;
        if (i === 0) ctx.moveTo(wx, wy);
        else ctx.lineTo(wx, wy);
    }
    ctx.stroke();
    ctx.restore();

    // -----------------------------------------------------------------
    // 极淡排气热浪微扭
    // -----------------------------------------------------------------
    [-1, 1].forEach((side) => {
        const ey = side * AC_ROTOR_Y_N * U;
        const exBase = (AC_ROTOR_X_N - 0.080) * U;
        for (let w = 0; w < 2; w++) {
            const p = ((time * 0.9 + w * 0.5 + (side > 0 ? 0.25 : 0)) % 1.0);
            const wx = exBase - p * 0.048 * U;
            const wy = ey + Math.sin(time * 5.2 + w * 2.1 + side) * 0.005 * U;
            const alpha = Math.sin(p * Math.PI) * 0.09;
            ctx.strokeStyle = `rgba(186, 198, 208, ${alpha.toFixed(2)})`;
            ctx.lineWidth = 0.0026 * U;
            ctx.beginPath();
            ctx.arc(wx, wy, (0.009 + p * 0.012) * U, -0.75, 0.75);
            ctx.stroke();
        }
    });

    // -----------------------------------------------------------------
    // 动态 #1：CV-22 真旋转怠速双旋翼（位于机翼与短舱上方、桨毂下方）
    //   Layer 1：柔和旋转面雾面圆盘 + 边缘暗绿桨尖指示灯长曝光光环（1.25px 细线 + 极淡外晕，仅在桨尖轨迹）
    //   Layer 2：每片桨叶向旋转反方向 (-dir) 拖 4 层递增拉宽、递减透明度的运动残影（左右反向）
    //   Layer 3：三片 120° 均布雕塑感 CV-22 桨叶（桨根连接套/变距铰 + 阔弦收窄扭转翼型明暗移位 + 后掠浅灰尖标 + 随转绿色桨尖小光点）
    //   Layer 4：随旋翼转动的中央桨毂整流罩与三向变距拉杆（短舱本体在静态层保持静止）
    // -----------------------------------------------------------------
    const rRad = AC_ROTOR_R_N * U;
    const glowTipGreen = getGlowSprite('rotor_tip_green', 'rgba(187,247,208,0.88)', 'rgba(34,197,94,0.34)', 'rgba(34,197,94,0)');
    const ghostLags   = [0.055, 0.120, 0.195, 0.280];
    const ghostAlphas = [0.24,  0.145, 0.080, 0.040];
    const ghostWidths = [1.16,  1.38,  1.66,  1.98];

    [-1, 1].forEach((side) => {
        const rx = AC_ROTOR_X_N * U;
        const ry = side * AC_ROTOR_Y_N * U;
        const { dir, baseAngle } = getRotorPhaseState(time, side);

        ctx.save();
        ctx.translate(rx, ry);

        // === Layer 1A：柔和空气扰动雾面圆盘（辅助层，半径严控为桨叶长度 rRad）===
        const discGrad = ctx.createRadialGradient(0, 0, rRad * 0.08, 0, 0, rRad);
        discGrad.addColorStop(0.00, 'rgba(170, 188, 202, 0)');
        discGrad.addColorStop(0.28, 'rgba(166, 184, 198, 0.020)');
        discGrad.addColorStop(0.62, 'rgba(178, 194, 208, 0.048)');
        discGrad.addColorStop(0.84, 'rgba(202, 216, 228, 0.080)');
        discGrad.addColorStop(0.93, 'rgba(212, 226, 238, 0.058)');
        discGrad.addColorStop(1.00, 'rgba(212, 226, 238, 0)');
        ctx.fillStyle = discGrad;
        ctx.beginPath();
        ctx.arc(0, 0, rRad, 0, TWO_PI);
        ctx.fill();

        // === Layer 1B：桨尖指示灯暗绿长曝光细环（严格贴合桨尖轨迹 r = rRad，低透明度暗绿、亮度压在边灯与 HUD 之下）===
        // 极淡外侧光晕带（纯半透明宽线替代 shadowBlur）
        ctx.strokeStyle = 'rgba(34, 197, 94, 0.072)';
        ctx.lineWidth = 0.0135 * U;
        ctx.beginPath();
        ctx.arc(0, 0, rRad + 0.0015 * U, 0, TWO_PI);
        ctx.stroke();

        // 1.25px 细暗绿轨迹主环
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.24)';
        ctx.lineWidth = 0.0040 * U;
        ctx.beginPath();
        ctx.arc(0, 0, rRad, 0, TWO_PI);
        ctx.stroke();

        // 每片桨尖灯在轨迹圆上留下的短段亮尾弧（随转角实时推进，强化环由桨尖灯拖出的运动感）
        for (let b = 0; b < 3; b++) {
            const tipAng = wrapAngle(baseAngle + b * (TWO_PI / 3) - dir * 0.053);
            const wakeStart = tipAng - dir * 0.28;
            ctx.strokeStyle = 'rgba(74, 222, 128, 0.20)';
            ctx.lineWidth = 0.0046 * U;
            ctx.beginPath();
            ctx.arc(0, 0, rRad, wakeStart, tipAng, dir < 0);
            ctx.stroke();
        }

        // === Layer 2：三片桨叶各拖 4 层滞后运动残影（严格沿 -dir 方向拖尾，左右旋翼反向）===
        for (let b = 0; b < 3; b++) {
            const ba = wrapAngle(baseAngle + b * (TWO_PI / 3));
            for (let g = ghostLags.length - 1; g >= 0; g--) {
                const ga = wrapAngle(ba - dir * ghostLags[g]);
                const alpha = ghostAlphas[g];
                ctx.save();
                ctx.rotate(ga);

                traceCV22BladePath(ctx, U, rRad, dir, ghostWidths[g]);
                ctx.fillStyle = `rgba(122, 138, 154, ${alpha.toFixed(3)})`;
                ctx.fill();
                ctx.clip();
                ctx.fillStyle = `rgba(210, 222, 232, ${(alpha * 1.12).toFixed(3)})`;
                ctx.fillRect(rRad * 0.865, -0.040 * U, rRad * 0.088, 0.080 * U);
                ctx.restore();
            }
        }

        // === Layer 3：三片完整雕塑感深灰 CV-22 桨叶本体（120° 均布，任意瞬间压在深地/坪面/机翼上皆清晰数清三片）===
        for (let b = 0; b < 3; b++) {
            const ba = wrapAngle(baseAngle + b * (TWO_PI / 3));
            const lead = dir;
            const sweep = -dir * 0.0145 * U;

            ctx.save();
            ctx.rotate(ba);

            // 3A. 桨根连接件 / 变距铰粗短结构（与桨毂衔接，带紧固环与安装肩）
            ctx.fillStyle = '#3c4854';
            ctx.strokeStyle = '#121820';
            ctx.lineWidth = 0.0018 * U;
            ctx.beginPath();
            ctx.moveTo(0.014 * U, -0.0086 * U);
            ctx.lineTo(0.036 * U, -0.0094 * U);
            ctx.lineTo(0.044 * U, -0.0068 * U);
            ctx.lineTo(0.044 * U,  0.0068 * U);
            ctx.lineTo(0.036 * U,  0.0094 * U);
            ctx.lineTo(0.014 * U,  0.0086 * U);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // 桨根套筒受光棱面与箍环
            ctx.fillStyle = '#687888';
            ctx.fillRect(0.016 * U, lead > 0 ? 0.0012 * U : -0.0062 * U, 0.022 * U, 0.0050 * U);
            ctx.strokeStyle = '#141c24';
            ctx.lineWidth = 0.0020 * U;
            ctx.beginPath();
            ctx.moveTo(0.033 * U, -0.0092 * U);
            ctx.lineTo(0.033 * U,  0.0092 * U);
            ctx.stroke();

            // 3B. 阔弦扭转翼型主叶片（深灰同机身色系，但明暗层次足以在暗坪面与机翼上清晰分出三片）
            const bladeBaseGrad = ctx.createLinearGradient(0, lead * 0.016 * U, 0, -lead * 0.016 * U);
            bladeBaseGrad.addColorStop(0.00, '#6a7a8a'); // 前缘迎光面
            bladeBaseGrad.addColorStop(0.32, '#4a5662'); // 翼型受光上表面
            bladeBaseGrad.addColorStop(0.70, '#333d47'); // 中后段背光弧面
            bladeBaseGrad.addColorStop(1.00, '#1e262f'); // 后缘厚度阴影

            traceCV22BladePath(ctx, U, rRad, dir, 1.0);
            ctx.fillStyle = bladeBaseGrad;
            ctx.fill();

            // 3C. 裁剪至叶片内部：表现真实 47° 展向扭转的斜移明暗分界脊 + 复材分段缝 + 桨尖防撞浅色带
            ctx.save();
            traceCV22BladePath(ctx, U, rRad, dir, 1.0);
            ctx.clip();

            // 展向扭转受光面（明暗分界线从桨根偏中后逐渐斜移到桨尖前缘，呈现真实叶片扭转与上反锥角）
            ctx.fillStyle = 'rgba(136, 154, 170, 0.34)';
            ctx.beginPath();
            ctx.moveTo(0.040 * U, lead * 0.010 * U);
            ctx.lineTo(rRad * 0.99, lead * 0.018 * U + sweep);
            ctx.lineTo(rRad * 0.99, lead * 0.0038 * U + sweep * 0.85);
            ctx.quadraticCurveTo(rRad * 0.45, lead * 0.0022 * U, 0.040 * U, -lead * 0.0025 * U);
            ctx.closePath();
            ctx.fill();

            // 后缘背光厚度暗条（立体厚度感）
            ctx.fillStyle = 'rgba(11, 16, 22, 0.42)';
            ctx.beginPath();
            ctx.moveTo(0.040 * U, -lead * 0.0035 * U);
            ctx.quadraticCurveTo(rRad * 0.45, -lead * 0.0082 * U, rRad * 0.98, -lead * 0.0042 * U + sweep);
            ctx.lineTo(rRad * 0.99, -lead * 0.018 * U + sweep);
            ctx.lineTo(0.040 * U, -lead * 0.016 * U);
            ctx.closePath();
            ctx.fill();

            // 展向复材蒙皮与除冰靴微接缝
            ctx.strokeStyle = 'rgba(14, 20, 27, 0.42)';
            ctx.lineWidth = 0.0015 * U;
            [0.26, 0.56, 0.84].forEach((f) => {
                ctx.beginPath();
                ctx.moveTo(rRad * f, -0.022 * U);
                ctx.lineTo(rRad * f,  0.022 * U);
                ctx.stroke();
            });

            // 桨尖防撞浅色标记带（浅灰白，旋转时在桨尖带自然形成略亮环带）
            ctx.fillStyle = '#c4d0da';
            ctx.fillRect(rRad * 0.865, -0.026 * U, rRad * 0.080, 0.052 * U);
            ctx.fillStyle = '#252f39';
            ctx.fillRect(rRad * 0.856, -0.026 * U, rRad * 0.010, 0.052 * U);
            ctx.restore();

            // 3D. 叶片精致外轮廓 + 前缘钛合金抗蚀包边高光（绝不给叶片加绿色描边）
            traceCV22BladePath(ctx, U, rRad, dir, 1.0);
            ctx.strokeStyle = 'rgba(12, 18, 25, 0.84)';
            ctx.lineWidth = 0.0018 * U;
            ctx.stroke();

            ctx.strokeStyle = 'rgba(164, 180, 194, 0.64)';
            ctx.lineWidth = 0.0016 * U;
            ctx.beginPath();
            ctx.moveTo(0.040 * U, lead * 0.0068 * U);
            ctx.bezierCurveTo(
                rRad * 0.22, lead * 0.0165 * U,
                rRad * 0.56, lead * 0.0142 * U,
                rRad * 0.86, lead * 0.0102 * U
            );
            ctx.lineTo(rRad * 0.985, lead * 0.0062 * U + sweep * 0.68);
            ctx.stroke();

            // 3E. 随桨叶同步旋转的桨尖绿色小指示灯（作为外缘暗绿轨迹环的光源点，克制不刺眼）
            const tipLightX = rRad * 0.996;
            const tipLightY = sweep * 0.85;
            drawGlowDot(ctx, glowTipGreen, tipLightX, tipLightY, 0.0145 * U, 0.50);
            ctx.fillStyle = 'rgba(134, 239, 172, 0.78)';
            ctx.beginPath();
            ctx.arc(tipLightX, tipLightY, 0.0040 * U, 0, TWO_PI);
            ctx.fill();

            ctx.restore();
        }

        // === Layer 4：随旋翼旋转的中央桨毂、三向摇臂接头与变距拉杆（位于桨叶根部之上，短舱不转）===
        ctx.save();
        ctx.rotate(baseAngle);

        for (let b = 0; b < 3; b++) {
            const ba = wrapAngle(b * (TWO_PI / 3));
            ctx.save();
            ctx.rotate(ba);
            // 变距摇臂 + 连杆（pitch-change links）
            ctx.strokeStyle = '#8494a4';
            ctx.lineWidth = 0.0022 * U;
            ctx.beginPath();
            ctx.moveTo(0.011 * U, -dir * 0.0098 * U);
            ctx.lineTo(0.027 * U, -dir * 0.0086 * U);
            ctx.stroke();
            ctx.fillStyle = '#1b232b';
            ctx.strokeStyle = '#94a3b8';
            ctx.lineWidth = 0.0014 * U;
            ctx.beginPath();
            ctx.arc(0.027 * U, -dir * 0.0086 * U, 0.0029 * U, 0, TWO_PI);
            ctx.fill();
            ctx.stroke();
            // 桨根连接耳片
            ctx.fillStyle = '#536270';
            ctx.fillRect(0.012 * U, -0.0045 * U, 0.011 * U, 0.0090 * U);
            ctx.restore();
        }

        // 中央旋转整流罩与紧固环
        const hubGrad = ctx.createRadialGradient(-0.004 * U, -0.004 * U, 0.002 * U, 0, 0, 0.019 * U);
        hubGrad.addColorStop(0, '#6a7a8a');
        hubGrad.addColorStop(0.55, '#394450');
        hubGrad.addColorStop(1, '#1c242c');
        ctx.fillStyle = hubGrad;
        ctx.strokeStyle = '#8494a4';
        ctx.lineWidth = 0.0024 * U;
        ctx.beginPath();
        ctx.arc(0, 0, 0.0188 * U, 0, TWO_PI);
        ctx.fill();
        ctx.stroke();

        // 整流罩 6 颗随动紧固螺钉
        ctx.fillStyle = '#141b22';
        for (let k = 0; k < 6; k++) {
            const ka = k * (Math.PI / 3);
            ctx.beginPath();
            ctx.arc(Math.cos(ka) * 0.0128 * U, Math.sin(ka) * 0.0128 * U, 0.0017 * U, 0, TWO_PI);
            ctx.fill();
        }

        // 桨毂顶帽
        ctx.fillStyle = '#7c8c9c';
        ctx.beginPath();
        ctx.arc(0, 0, 0.0074 * U, 0, TWO_PI);
        ctx.fill();
        ctx.fillStyle = '#182028';
        ctx.beginPath();
        ctx.arc(0, 0, 0.0030 * U, 0, TWO_PI);
        ctx.fill();
        ctx.restore();

        ctx.restore();
    });

    // -----------------------------------------------------------------
    // 动态 #2：防撞红信标双闪（机制周期 1.65s 不动）
    // -----------------------------------------------------------------
    const bT = time % 1.65;
    let beaconInt = 0;
    if (bT < 0.11) beaconInt = Math.sin((bT / 0.11) * Math.PI);
    else if (bT >= 0.21 && bT < 0.32) beaconInt = Math.sin(((bT - 0.21) / 0.11) * Math.PI);

    const dorsalBeacon = { x: -0.020 * U, y: 0 };
    const bellyBeacon  = { x: -0.228 * U, y: 0 };
    [dorsalBeacon, bellyBeacon].forEach((bp, idx) => {
        const amp = idx === 0 ? beaconInt : beaconInt * 0.65;
        if (amp > 0.02) {
            drawGlowDot(ctx, glowRed, bp.x, bp.y, (0.028 + 0.018 * amp) * U, amp * 0.68);
            ctx.fillStyle = `rgba(252, 185, 185, ${(amp * 0.88).toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(bp.x, bp.y, 0.0048 * U, 0, Math.PI * 2);
            ctx.fill();
        } else {
            ctx.fillStyle = '#4a1717';
            ctx.beginPath();
            ctx.arc(bp.x, bp.y, 0.0038 * U, 0, Math.PI * 2);
            ctx.fill();
        }
    });

    // -----------------------------------------------------------------
    // 动态 #3：左红右绿航行灯微呼吸（2.8s）+ 尾白单闪频闪（2.1s，错相 0.85s）
    // -----------------------------------------------------------------
    const navBreath = 0.68 + 0.32 * Math.sin(time * (Math.PI * 2 / 2.8));
    const navPort = { x: (AC_ROTOR_X_N + 0.048) * U, y: -(AC_ROTOR_Y_N + 0.033) * U };
    drawGlowDot(ctx, glowRed, navPort.x, navPort.y, 0.018 * U * (0.85 + 0.18 * navBreath), 0.56 * navBreath);
    ctx.fillStyle = `rgba(248, 130, 130, ${(0.82 * navBreath).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(navPort.x, navPort.y, 0.0042 * U, 0, Math.PI * 2);
    ctx.fill();

    const navStbd = { x: (AC_ROTOR_X_N + 0.048) * U, y: (AC_ROTOR_Y_N + 0.033) * U };
    drawGlowDot(ctx, glowGreen, navStbd.x, navStbd.y, 0.018 * U * (0.85 + 0.18 * navBreath), 0.56 * navBreath);
    ctx.fillStyle = `rgba(134, 239, 172, ${(0.82 * navBreath).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(navStbd.x, navStbd.y, 0.0042 * U, 0, Math.PI * 2);
    ctx.fill();

    const stT = (time + 0.85) % 2.1;
    const strobeInt = stT < 0.09 ? Math.sin((stT / 0.09) * Math.PI) : 0;
    const tailStrobe = { x: -0.336 * U, y: 0 };
    if (strobeInt > 0.02) {
        drawGlowDot(ctx, glowWhite, tailStrobe.x, tailStrobe.y, (0.030 + 0.022 * strobeInt) * U, strobeInt * 0.72);
        ctx.fillStyle = `rgba(241, 245, 249, ${(0.90 * strobeInt).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(tailStrobe.x, tailStrobe.y, 0.0052 * U, 0, Math.PI * 2);
        ctx.fill();
    } else {
        ctx.fillStyle = '#475563';
        ctx.beginPath();
        ctx.arc(tailStrobe.x, tailStrobe.y, 0.0034 * U, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.restore(); // end aircraft local coords

    // -----------------------------------------------------------------
    // 动态 #5：西北角风向标风袋（保持 5 节分节波浪飘动，恢复国际标准橙白相间）
    // -----------------------------------------------------------------
    const wsPt = { x: layout.outer[0].x - 0.016 * U, y: layout.outer[0].y - 0.012 * U };
    ctx.save();
    ctx.translate(wsPt.x, wsPt.y);

    const baseWindDir = -0.35 + Math.sin(time * 0.85) * 0.16 + Math.sin(time * 2.7) * 0.06;
    const gustAmp = 0.08 + 0.06 * (0.5 + 0.5 * Math.sin(time * 1.9 + Math.cos(time * 3.7)));
    const segLen = 0.0165 * U;
    const segWidths = [0.0120, 0.0106, 0.0090, 0.0075, 0.0060, 0.0046].map((v) => v * U);

    const nodes = [{ x: Math.cos(baseWindDir) * 0.009 * U, y: Math.sin(baseWindDir) * 0.009 * U }];
    for (let s = 1; s <= 5; s++) {
        const wave = Math.sin(time * 5.8 - s * 0.78) * gustAmp * (0.65 + s * 0.25)
                   + Math.sin(time * 11.2 - s * 1.35) * 0.04 * s;
        const a = baseWindDir + wave;
        const prev = nodes[s - 1];
        nodes.push({ x: prev.x + Math.cos(a) * segLen, y: prev.y + Math.sin(a) * segLen });
    }

    // 风袋落影
    ctx.save();
    ctx.translate(0.014 * U, 0.018 * U);
    ctx.fillStyle = 'rgba(2, 5, 9, 0.30)';
    for (let s = 0; s < 5; s++) {
        const p0 = nodes[s], p1 = nodes[s + 1];
        const ang = Math.atan2(p1.y - p0.y, p1.x - p0.x);
        const nx = -Math.sin(ang), ny = Math.cos(ang);
        ctx.beginPath();
        ctx.moveTo(p0.x + nx * segWidths[s], p0.y + ny * segWidths[s]);
        ctx.lineTo(p1.x + nx * segWidths[s + 1], p1.y + ny * segWidths[s + 1]);
        ctx.lineTo(p1.x - nx * segWidths[s + 1], p1.y - ny * segWidths[s + 1]);
        ctx.lineTo(p0.x - nx * segWidths[s], p0.y - ny * segWidths[s]);
        ctx.closePath();
        ctx.fill();
    }
    ctx.restore();

    // 5 节国际航空标准橙白相间风袋（橙/白/橙/白/橙）
    for (let s = 0; s < 5; s++) {
        const p0 = nodes[s], p1 = nodes[s + 1];
        const ang = Math.atan2(p1.y - p0.y, p1.x - p0.x);
        const nx = -Math.sin(ang), ny = Math.cos(ang);
        ctx.beginPath();
        ctx.moveTo(p0.x + nx * segWidths[s], p0.y + ny * segWidths[s]);
        ctx.lineTo(p1.x + nx * segWidths[s + 1], p1.y + ny * segWidths[s + 1]);
        ctx.lineTo(p1.x - nx * segWidths[s + 1], p1.y - ny * segWidths[s + 1]);
        ctx.lineTo(p0.x - nx * segWidths[s], p0.y - ny * segWidths[s]);
        ctx.closePath();
        ctx.fillStyle = (s % 2 === 0) ? '#ea580c' : '#f1f5f9';
        ctx.fill();
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.50)';
        ctx.lineWidth = 0.0018 * U;
        ctx.stroke();
    }

    // 旋转喉环（灰色金属件）
    ctx.strokeStyle = '#9aa8b4';
    ctx.lineWidth = 0.0028 * U;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(nodes[0].x, nodes[0].y);
    ctx.stroke();
    ctx.fillStyle = '#bac6d0';
    ctx.beginPath();
    ctx.arc(0, 0, 0.0044 * U, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

// =========================================================================
// 导出入口：保持上一版单一配置对象、2x 超采样一次下采样双层缓存与视口剔除不变
// =========================================================================
export function getEastHelipadTiltrotorProp(config) {
    const cx = config.cx;
    const cy = config.cy;
    const angle = config.angle || 0;
    const scale = config.scale || 1.0;

    const halfBox = Math.ceil(230 * scale);
    const fullBox = halfBox * 2;
    const layout = buildHelipadLightLayout(BASE_UNIT_U);

    return {
        type: 'east_helipad_tiltrotor',
        cx: cx,
        cy: cy,
        x: cx - halfBox,
        y: cy - halfBox,
        w: fullBox,
        h: fullBox,
        noCollision: true,
        hideLabel: true,
        draw: (ctx) => {
            const camX = Math.max(0, window.cameraX || 0);
            const camY = Math.max(0, window.cameraY || 0);
            const vw = window.innerWidth || 1920;
            const vh = window.innerHeight || 1080;
            if (cx + halfBox + 80 < camX || cx - halfBox - 80 > camX + vw ||
                cy + halfBox + 80 < camY || cy - halfBox - 80 > camY + vh) {
                return;
            }

            const cacheKey = '__l8EastHelipadCV22V3_' + cx + '_' + cy + '_' + angle + '_' + scale;
            if (!window[cacheKey]) {
                const SS = 2;
                const bakeLayer = (drawFn) => {
                    const hi = document.createElement('canvas');
                    hi.width = fullBox * SS;
                    hi.height = fullBox * SS;
                    const hctx = hi.getContext('2d');
                    hctx.save();
                    hctx.scale(SS, SS);
                    hctx.translate(halfBox, halfBox);
                    hctx.rotate(angle);
                    hctx.scale(scale, scale);
                    drawFn(hctx, BASE_UNIT_U);
                    hctx.restore();

                    const lo = document.createElement('canvas');
                    lo.width = fullBox;
                    lo.height = fullBox;
                    const lctx = lo.getContext('2d');
                    lctx.imageSmoothingEnabled = true;
                    lctx.imageSmoothingQuality = 'high';
                    lctx.drawImage(hi, 0, 0, fullBox, fullBox);
                    return lo;
                };

                window[cacheKey] = {
                    deckCanvas: bakeLayer(drawHelipadDeckAndNetStatic),
                    aircraftCanvas: bakeLayer(drawTiltrotorAircraftStatic),
                    halfBox,
                    fullBox,
                };
            }

            const cache = window[cacheKey];
            const time = (typeof performance !== 'undefined' && performance.now)
                ? (performance.now() * 0.001)
                : ((Date.now() - MODULE_START_MS) * 0.001);

            ctx.save();
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(cache.deckCanvas, cx - cache.halfBox, cy - cache.halfBox, cache.fullBox, cache.fullBox);
            ctx.imageSmoothingEnabled = true;

            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(angle);
            ctx.scale(scale, scale);
            drawHelipadDynamicUnderAircraft(ctx, BASE_UNIT_U, time, layout);
            ctx.restore();

            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(cache.aircraftCanvas, cx - cache.halfBox, cy - cache.halfBox, cache.fullBox, cache.fullBox);
            ctx.imageSmoothingEnabled = true;

            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(angle);
            ctx.scale(scale, scale);
            drawHelipadDynamicOverAircraft(ctx, BASE_UNIT_U, time, layout);
            ctx.restore();

            ctx.restore();
        }
    };
}
