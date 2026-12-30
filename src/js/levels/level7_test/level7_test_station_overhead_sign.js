// =========================================================================
// Level 8 东侧房间 · 车站站台悬臂吊挂站牌实装（3D 斜俯视立体构件，纯静态无动态）
// 职责：
//   - 严格复用列车区与冬日支线铁道的统一 2.5D 透视投影（origin 2413.8, 1514.2，
//     angle = -0.5824 rad，obliqueK = 0.40 -> PROJ_ZX = +0.2200, PROJ_ZY = -0.3341），
//     所有立杆、法兰盘、横杆、斜拉杆、吊挂件与吊牌箱体严格共面于 X = mastX 对称平面。
//   - 精确 2.5D 遮挡与比例校核（沿横杆垂直方向 p_perp = dX + 0.2200 * Z）：
//       * 悬吊轻薄灯箱牌面（半厚 signHalfX = 1.40，Z = 68.0..104.0）顶窄面落于 p_perp ∈ [21.48, 24.28]；
//       * 顶部箱型钢横杆（半宽 armHalfX = 2.25，Z = 105.5..110.2）覆盖 p_perp ∈ [20.96, 26.49]，
//         在此斜俯视角度下横杆与牌面严格平行并完整遮挡牌面最上方窄面，仅留清晰牌面正面与上沿 U 型吊夹。
//       * 牌面下沿净空 Z = 68.0 明显越过装甲列车车顶 (51.9) 及车顶设备 (57.6)，列车从牌面下方通过。
//       * 三角形受力斜拉杆：立杆顶端拔高至 Z = 154.0（高出横杆 +43.8），上下耳板与拉杆销轴
//         严格锁定同一对 3D 坐标点 A(mastX, mastY+2.0, 150.5) 与 B(mastX, 74.0, 111.6)，
//         中部配锻钢花篮张紧器，三角形张角饱满、零错位。
//   - 牌面内容（静态呈现，无动态）：
//       * 左侧主标识区：深蓝灰哑光灯箱底板 + 大字世界内站名代号「STN-E8」及副标「PLAT-01 · EAST BAY」。
//       * 右侧信息显示屏：嵌入式深海军蓝车站信息屏，克制蓝青信息光静态排布真实行车信息
//         （股道 TRK-01 / 状态 HOLD / 车组 BP-01 6-CAR / 到发时刻 ARR 08:15 · DEP 08:40）。
//   - 3× 超采样离屏静态烘焙（零 shadowBlur），纯视觉无碰撞（noCollision: true），
//     绘于装甲列车之后以确保横杆与牌面自然跨越列车车顶上方。
// =========================================================================

const SIGN_ANGLE = -0.5824;
const SIGN_COS = Math.cos(SIGN_ANGLE);
const SIGN_SIN = Math.sin(SIGN_ANGLE);
const SIGN_OBLIQUE_K = 0.40;
const PROJ_ZX = -SIGN_SIN * SIGN_OBLIQUE_K; // +0.220016
const PROJ_ZY = -SIGN_COS * SIGN_OBLIQUE_K; // -0.334056

export const EAST_STATION_OVERHEAD_SIGN_SPEC = {
    originX: 2413.8,
    originY: 1514.2,
    angle: SIGN_ANGLE,
    obliqueK: SIGN_OBLIQUE_K,
    zx: PROJ_ZX,
    zy: PROJ_ZY,

    // 立杆站台侧锚点（1:1 车站局部坐标，Z = 0 为地面基准）
    // 位于主站台东段临轨空档：距站台门末端 (-96.0) +16.6px、距折退角 (-51.0) +17.6px、距黄安全线 (-10.3) +9.4px
    mastX: -74.0,
    mastY: 4.5,

    // 法兰盘与立杆规格（下粗上细，总高 Z = 154.0 明显高出列车车顶 51.9）
    flangeR: 5.4,
    flangeH: 2.0,
    collarH: 3.4,
    mastRBot: 3.05,
    mastRTop: 1.65,
    mastZTop: 154.0,

    // 垂直于轨道方向 (+Y) 伸出的顶部悬臂钢横杆（适度利落，沿 +Y 贯穿牌面全长，自然压盖牌面顶部大部分窄面）
    armYStart: 4.5,
    armYEnd: 76.5,
    armZBot: 115.2,
    armZTop: 118.4,
    armHalfX: 1.30,

    // 三角形受力斜拉杆精确 3D 销轴锚点（随横杆抬升同步调整倾角，与立杆、横杆严格共面于 X = mastX）
    tieTopY: 6.5,
    tieTopZ: 150.8,
    tieEndY: 74.0,
    tieEndZ: 119.6,

    // 悬吊长条形适中厚度灯箱牌面（抬高至 Z = 78..114，下沿净空高出列车车顶 51.9 / 设备 57.6 更充裕）
    signY0: 12.5,
    signY1: 74.5,
    signZBot: 78.0,
    signZTop: 114.0,
    signHalfX: 1.55,

    // 3 组上沿抱箍吊挂夹具 Y 坐标
    hangerYs: [21.5, 43.5, 65.5],

    // 装甲列车车顶参考高度（投射克制柔影，强化空间净空）
    trainRoofZ: 51.9,
    trainRoofY0: 32.0,
    trainRoofY1: 57.6,
};

// 配色板：参考真实铁路悬臂站牌并融入列车区冷蓝灰 / 站台灰花岗岩 / 纯银玻璃色系
const PAL = {
    outline: '#090e16',
    steelLit: '#7d8fa3',
    steelMid: '#4c5b6d',
    steelDark: '#263240',
    steelDeep: '#161f2b',

    flangeTop: '#4a5766',
    boltTop: '#9aa9ba',
    boltDark: '#121821',

    tieLit: '#b6c8da',
    tieMid: '#5a6d82',
    tieDark: '#1b2532',

    boxSide: '#182230',
    boxFrame: '#253344',
    boxFrameHi: '#5e748c',

    faceAccent: '#38bdf8',
    faceRule: 'rgba(125, 211, 252, 0.36)',
    textMain: '#eef5fc',
    textSub: '#a6bfd6',

    scrGrid: 'rgba(56, 189, 248, 0.10)',
    cyanHot: '#e0f2fe',
    cyanBright: '#7dd3fc',
    cyanMain: '#38bdf8',
    cyanDim: 'rgba(56, 189, 248, 0.58)',
    amberHold: '#f59e0b',
    amberText: '#141008',
};

let _cachedSignCanvas = null;
let _cachedSignBounds = null;

// =========================================================================
// 统一 3D -> 车站局部 2D 投影工具（与装甲列车、铁道完全同源）
// =========================================================================
function proj3D(x, y, z) {
    return {
        x: x + PROJ_ZX * z,
        y: y + PROJ_ZY * z,
    };
}

function localToWorld(lx, ly) {
    const S = EAST_STATION_OVERHEAD_SIGN_SPEC;
    return {
        x: S.originX + lx * SIGN_COS - ly * SIGN_SIN,
        y: S.originY + lx * SIGN_SIN + ly * SIGN_COS,
    };
}

function tracePoly(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.closePath();
}

function fillStrokePoly(ctx, pts, fillStyle, strokeStyle, lineWidth = 0.62) {
    tracePoly(ctx, pts);
    if (fillStyle) {
        ctx.fillStyle = fillStyle;
        ctx.fill();
    }
    if (strokeStyle) {
        ctx.strokeStyle = strokeStyle;
        ctx.lineWidth = lineWidth;
        ctx.lineJoin = 'round';
        ctx.stroke();
    }
}

function drawTopQuad(ctx, x0, x1, y0, y1, z, fill, stroke, lw = 0.58) {
    fillStrokePoly(ctx, [
        proj3D(x0, y0, z),
        proj3D(x1, y0, z),
        proj3D(x1, y1, z),
        proj3D(x0, y1, z),
    ], fill, stroke, lw);
}

function drawSideQuad(ctx, x0, x1, y, z0, z1, fill, stroke, lw = 0.58) {
    fillStrokePoly(ctx, [
        proj3D(x0, y, z1),
        proj3D(x1, y, z1),
        proj3D(x1, y, z0),
        proj3D(x0, y, z0),
    ], fill, stroke, lw);
}

function drawEndQuad(ctx, x, y0, y1, z0, z1, fill, stroke, lw = 0.58) {
    fillStrokePoly(ctx, [
        proj3D(x, y0, z1),
        proj3D(x, y1, z1),
        proj3D(x, y1, z0),
        proj3D(x, y0, z0),
    ], fill, stroke, lw);
}

function drawBox3D(ctx, x0, x1, y0, y1, z0, z1, opts = {}) {
    const stroke = opts.stroke !== undefined ? opts.stroke : PAL.outline;
    const lw = opts.lw || 0.60;
    drawEndQuad(ctx, x0, y0, y1, z0, z1, opts.endFill || PAL.steelMid, stroke, lw);
    drawSideQuad(ctx, x0, x1, y1, z0, z1, opts.sideFill || PAL.steelDark, stroke, lw);
    drawTopQuad(ctx, x0, x1, y0, y1, z1, opts.topFill || PAL.steelLit, stroke, lw);
}

// 垂直圆台（下粗上细变径钢杆：严格沿世界垂直轴投影，底圆/顶圆保持正圆外切光滑包络）
function drawTaperedCylinder3D(ctx, cx, cy, rBot, rTop, z0, z1, opts = {}) {
    const pBot = proj3D(cx, cy, z0);
    const pTop = proj3D(cx, cy, z1);
    const dx = pTop.x - pBot.x;
    const dy = pTop.y - pBot.y;
    const dist = Math.hypot(dx, dy) || 1;
    const nx = -dy / dist;
    const ny = dx / dist;
    const ang = Math.atan2(ny, nx);

    const grad = ctx.createLinearGradient(
        pBot.x - nx * rBot, pBot.y - ny * rBot,
        pBot.x + nx * rBot, pBot.y + ny * rBot
    );
    grad.addColorStop(0.00, opts.sideSpec || '#9fb2c5');
    grad.addColorStop(0.24, opts.sideLit || '#6e8094');
    grad.addColorStop(0.58, opts.sideMid || '#374556');
    grad.addColorStop(1.00, opts.sideDark || '#151d28');

    ctx.beginPath();
    ctx.arc(pBot.x, pBot.y, rBot, ang, ang + Math.PI, false);
    ctx.lineTo(pTop.x - nx * rTop, pTop.y - ny * rTop);
    ctx.arc(pTop.x, pTop.y, rTop, ang + Math.PI, ang, true);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
    if (opts.stroke !== null) {
        ctx.strokeStyle = opts.stroke || PAL.outline;
        ctx.lineWidth = opts.lw || 0.62;
        ctx.stroke();
    }

    if (opts.specularLine !== false) {
        ctx.strokeStyle = 'rgba(214, 228, 242, 0.36)';
        ctx.lineWidth = Math.max(0.45, rTop * 0.34);
        ctx.beginPath();
        ctx.moveTo(pBot.x - nx * rBot * 0.42, pBot.y - ny * rBot * 0.42);
        ctx.lineTo(pTop.x - nx * rTop * 0.42, pTop.y - ny * rTop * 0.42);
        ctx.stroke();
    }

    if (opts.drawTop !== false) {
        ctx.beginPath();
        ctx.arc(pTop.x, pTop.y, rTop, 0, Math.PI * 2);
        ctx.fillStyle = opts.topFill || '#586a7e';
        ctx.fill();
        if (opts.stroke !== null) {
            ctx.strokeStyle = opts.stroke || PAL.outline;
            ctx.lineWidth = opts.lw || 0.62;
            ctx.stroke();
        }
    }
    return { pBot, pTop };
}

// 空间圆柱拉杆段（带圆润端头，确保斜拉杆与两端销轴精准对心）
function drawTubeSegment3D(ctx, p0, p1, radius, opts = {}) {
    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;

    const grad = ctx.createLinearGradient(
        p0.x + nx * radius, p0.y + ny * radius,
        p0.x - nx * radius, p0.y - ny * radius
    );
    grad.addColorStop(0.00, opts.lit || PAL.tieLit);
    grad.addColorStop(0.48, opts.mid || PAL.tieMid);
    grad.addColorStop(1.00, opts.dark || PAL.tieDark);

    ctx.beginPath();
    ctx.moveTo(p0.x + nx * radius, p0.y + ny * radius);
    ctx.lineTo(p1.x + nx * radius, p1.y + ny * radius);
    ctx.lineTo(p1.x - nx * radius, p1.y - ny * radius);
    ctx.lineTo(p0.x - nx * radius, p0.y - ny * radius);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
    if (opts.stroke !== null) {
        ctx.strokeStyle = opts.stroke || PAL.outline;
        ctx.lineWidth = opts.lw || 0.48;
        ctx.stroke();
    }
}

function mastRadiusAt(S, z) {
    const t = Math.max(0, Math.min(1, (z - S.collarH) / (S.mastZTop - S.collarH)));
    return S.mastRBot + (S.mastRTop - S.mastRBot) * t;
}

// =========================================================================
// 1. 地面与车顶投影（杆脚接触影 + 跨列车车顶克制柔影，强化高空悬空净空）
// =========================================================================
function drawCastShadows(ctx, S) {
    const pFoot = proj3D(S.mastX, S.mastY, 0);
    const shGrad = ctx.createRadialGradient(
        pFoot.x - 1.2, pFoot.y + 1.4, 1.0,
        pFoot.x - 1.2, pFoot.y + 1.4, S.flangeR * 1.55
    );
    shGrad.addColorStop(0.0, 'rgba(4, 8, 14, 0.52)');
    shGrad.addColorStop(0.65, 'rgba(4, 8, 14, 0.24)');
    shGrad.addColorStop(1.0, 'rgba(4, 8, 14, 0)');
    ctx.fillStyle = shGrad;
    ctx.beginPath();
    ctx.ellipse(pFoot.x - 1.2, pFoot.y + 1.4, S.flangeR * 1.55, S.flangeR * 1.32, 0.12, 0, Math.PI * 2);
    ctx.fill();

    // 悬吊牌面投射在下方装甲列车车顶的柔和暗影带
    const roofPts = [
        proj3D(S.mastX - 3.6, S.trainRoofY0, S.trainRoofZ),
        proj3D(S.mastX + 2.0, S.trainRoofY0, S.trainRoofZ),
        proj3D(S.mastX + 2.0, S.trainRoofY1, S.trainRoofZ),
        proj3D(S.mastX - 3.6, S.trainRoofY1, S.trainRoofZ),
    ];
    fillStrokePoly(ctx, roofPts, 'rgba(4, 9, 16, 0.22)', null);
}

// =========================================================================
// 2. 站台侧立杆底座与下段杆身（法兰盘 + 8 颗六角螺栓 + 4 片加劲肋 + 下粗上细变径杆身）
// =========================================================================
function drawMastLowerAndBaseFlange(ctx, S) {
    const mx = S.mastX;
    const my = S.mastY;

    // 2A) 底部圆形灌浆垫层微边（Z = 0..0.65）
    drawTaperedCylinder3D(ctx, mx, my, S.flangeR + 0.85, S.flangeR + 0.65, 0.0, 0.65, {
        topFill: '#3b434d',
        sideLit: '#4b5561',
        sideMid: '#2d3540',
        sideDark: '#171d24',
        specularLine: false,
        lw: 0.55,
    });

    // 2B) 重型圆钢法兰盘本体（Z = 0.65..2.0）
    drawTaperedCylinder3D(ctx, mx, my, S.flangeR, S.flangeR, 0.65, S.flangeH, {
        topFill: PAL.flangeTop,
        sideLit: '#607082',
        sideMid: '#344150',
        sideDark: '#17202b',
        specularLine: false,
        lw: 0.65,
    });

    const pFlangeTop = proj3D(mx, my, S.flangeH);
    ctx.strokeStyle = 'rgba(196, 212, 228, 0.34)';
    ctx.lineWidth = 0.45;
    ctx.beginPath();
    ctx.arc(pFlangeTop.x, pFlangeTop.y, S.flangeR - 0.55, 0, Math.PI * 2);
    ctx.stroke();

    // 2C) 8 颗均布六角地脚螺栓与垫圈
    const boltRingR = S.flangeR - 1.35;
    for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
        const bx = mx + Math.cos(a) * boltRingR;
        const by = my + Math.sin(a) * boltRingR;
        const pw = proj3D(bx, by, S.flangeH + 0.1);
        ctx.fillStyle = PAL.boltDark;
        ctx.beginPath();
        ctx.arc(pw.x, pw.y, 0.72, 0, Math.PI * 2);
        ctx.fill();
        drawTaperedCylinder3D(ctx, bx, by, 0.52, 0.48, S.flangeH + 0.1, S.flangeH + 1.05, {
            topFill: PAL.boltTop,
            sideLit: '#8697aa',
            sideMid: '#435263',
            sideDark: '#19212c',
            specularLine: false,
            lw: 0.35,
        });
    }

    // 2D) 4 片十字形加劲肋板
    [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
    ].forEach(([dx, dy]) => {
        const rIn = S.mastRBot - 0.25;
        const rOut = S.flangeR - 0.45;
        const zRibTop = S.flangeH + 7.2;
        const pts = [
            proj3D(mx + dx * rIn, my + dy * rIn, S.flangeH),
            proj3D(mx + dx * rOut, my + dy * rOut, S.flangeH),
            proj3D(mx + dx * rIn, my + dy * rIn, zRibTop),
        ];
        fillStrokePoly(
            ctx,
            pts,
            (dy > 0 || dx < 0) ? '#324050' : '#4a5a6c',
            PAL.outline,
            0.48
        );
    });

    // 2E) 杆脚加固套环
    drawTaperedCylinder3D(ctx, mx, my, S.mastRBot + 0.55, S.mastRBot + 0.30, S.flangeH, S.collarH, {
        topFill: '#556679',
        sideLit: '#74869a',
        sideMid: '#3c4b5c',
        sideDark: '#19222d',
        lw: 0.55,
    });

    // 2F) 主立杆下段（Z = collarH .. armZBot，带工艺焊缝箍环）
    const segs = [
        { z0: S.collarH, z1: 40.0 },
        { z0: 40.0, z1: 78.0 },
        { z0: 78.0, z1: S.armZBot + 0.5 },
    ];
    segs.forEach((sg, idx) => {
        const r0 = mastRadiusAt(S, sg.z0);
        const r1 = mastRadiusAt(S, sg.z1);
        drawTaperedCylinder3D(ctx, mx, my, r0, r1, sg.z0, sg.z1, {
            sideSpec: '#a9bccf',
            sideLit: '#738599',
            sideMid: '#3a495a',
            sideDark: '#161f2b',
            drawTop: false,
            lw: 0.62,
        });
        if (idx > 0) {
            drawTaperedCylinder3D(ctx, mx, my, r0 + 0.32, r0 + 0.28, sg.z0 - 0.8, sg.z0 + 1.0, {
                sideLit: '#8698ac',
                sideMid: '#3f4f61',
                sideDark: '#17202b',
                specularLine: false,
                drawTop: false,
                lw: 0.45,
            });
        }
    });

    // 2G) 杆身下段检修接线门盖（Z = 14..25）
    const pDoorBot = proj3D(mx - S.mastRBot * 0.72, my + S.mastRBot * 0.25, 14.0);
    const pDoorTop = proj3D(mx - S.mastRBot * 0.70, my + S.mastRBot * 0.25, 25.0);
    ctx.strokeStyle = PAL.outline;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(pDoorBot.x, pDoorBot.y);
    ctx.lineTo(pDoorTop.x, pDoorTop.y);
    ctx.stroke();
    ctx.strokeStyle = '#6c7f94';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(pDoorBot.x, pDoorBot.y);
    ctx.lineTo(pDoorTop.x, pDoorTop.y);
    ctx.stroke();

    // 2H) 立杆-横杆交接下托三角加劲牛腿（严格落于横杆底面下方、牌面之前）
    const gussetPts = [
        proj3D(mx - 0.55, my + 1.8, S.armZBot),
        proj3D(mx - 0.55, my + 7.6, S.armZBot),
        proj3D(mx - 0.55, my + 1.8, S.armZBot - 8.6),
    ];
    fillStrokePoly(ctx, gussetPts, '#3a4a5c', PAL.outline, 0.52);
}

// =========================================================================
// 3. 牌面内容绘制（映射至牌面 SW 正面 X = mastX - signHalfX，严格贴合同一 2.5D 透视平面）
// =========================================================================
function drawSignboardFrontFaceContent(ctx, S) {
    const faceX = S.mastX - S.signHalfX;
    const L = S.signY1 - S.signY0;        // 62.0px（沿 +Y，与横杆严格平行）
    const H = S.signZTop - S.signZBot;    // 36.0（沿 -Z，竖直向下）
    const pTL = proj3D(faceX, S.signY0, S.signZTop);

    ctx.save();
    // 精确 3D 牌面仿射矩阵 (u ∈ [0..L] 沿 +Y，v ∈ [0..H] 沿 -Z)
    ctx.transform(0, 1, -PROJ_ZX, -PROJ_ZY, pTL.x, pTL.y);

    // 3A) 金属外包边框（顶边将被横杆自然遮挡一窄条，故内容排布略留顶距确保 100% 露出）
    ctx.fillStyle = PAL.boxFrame;
    ctx.fillRect(0, 0, L, H);

    ctx.fillStyle = PAL.boxFrameHi;
    ctx.fillRect(0, 0, L, 1.4);
    ctx.fillStyle = PAL.steelDeep;
    ctx.fillRect(0, H - 1.5, L, 1.5);

    // 内凹灯箱板面底色
    const padU = 1.6;
    const padVTop = 2.2;
    const padVBot = 2.2;
    const inW = L - padU * 2;
    const inH = H - padVTop - padVBot;

    const bgGrad = ctx.createLinearGradient(0, padVTop, 0, padVTop + inH);
    bgGrad.addColorStop(0.00, '#182536');
    bgGrad.addColorStop(0.55, '#111b28');
    bgGrad.addColorStop(1.00, '#0b131d');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(padU, padVTop, inW, inH);

    ctx.strokeStyle = PAL.outline;
    ctx.lineWidth = 0.55;
    ctx.strokeRect(padU, padVTop, inW, inH);

    // 底部与左右角装配铆钉
    [
        [padU + 0.9, padVTop + 1.2],
        [L - padU - 0.9, padVTop + 1.2],
        [padU + 0.9, H - padVBot - 1.2],
        [L - padU - 0.9, H - padVBot - 1.2],
    ].forEach(([rx, ry]) => {
        ctx.fillStyle = '#5e7389';
        ctx.fillRect(rx - 0.35, ry - 0.50, 0.70, 1.00);
    });

    const splitU = 36.4;

    // 左侧竖向蓝青线路识别色条
    ctx.fillStyle = PAL.faceAccent;
    ctx.fillRect(padU + 1.0, padVTop + 2.2, 1.45, inH - 4.4);
    ctx.fillStyle = 'rgba(224, 242, 254, 0.65)';
    ctx.fillRect(padU + 1.0, padVTop + 2.2, 0.45, inH - 4.4);

    // 纵横比补偿工业字体（补偿 k=0.40 垂直压缩，字形舒展锐利不压扁）
    const drawSignText = (text, u, v, pxSize, color, align = 'left', weight = 'bold', scaleY = 2.00) => {
        ctx.save();
        ctx.translate(u, v);
        ctx.scale(1.0, scaleY);
        ctx.font = `${weight} ${pxSize}px monospace`;
        ctx.textAlign = align;
        ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(4, 8, 14, 0.75)';
        ctx.fillText(text, 0.25, 0.25);
        ctx.fillStyle = color;
        ctx.fillText(text, 0, 0);
        ctx.restore();
    };

    // 主站名大字：「STN-E8」（世界内站名代号，高对比大字）
    drawSignText('STN-E8', padU + 4.0, padVTop + 10.6, 7.6, PAL.textMain, 'left', '900', 1.92);

    // 站名下分割细线
    ctx.fillStyle = PAL.faceRule;
    ctx.fillRect(padU + 4.0, padVTop + 19.6, splitU - padU - 5.8, 0.90);

    // 副标：站台与区域代号
    drawSignText('PLAT-01 · EAST BAY', padU + 4.0, padVTop + 25.4, 2.40, PAL.textSub, 'left', 'bold', 2.05);

    // 主区与信息屏区之间的金属隔条
    ctx.fillStyle = '#090e16';
    ctx.fillRect(splitU - 0.5, padVTop, 1.1, inH);
    ctx.fillStyle = '#3f5368';
    ctx.fillRect(splitU + 0.3, padVTop + 0.5, 0.55, inH - 1.0);

    // =====================================================================
    // 右侧列车信息显示屏（静态深底蓝青信息光，排布股道/状态/车组/到发时刻）
    // =====================================================================
    const scrU = splitU + 1.5;
    const scrV = padVTop + 1.6;
    const scrW = (L - padU - 1.2) - scrU; // 21.3px
    const scrH = inH - 3.2;               // 27.6

    ctx.fillStyle = '#0b121b';
    ctx.fillRect(scrU - 0.7, scrV - 0.9, scrW + 1.4, scrH + 1.8);
    ctx.strokeStyle = '#3b5066';
    ctx.lineWidth = 0.45;
    ctx.strokeRect(scrU - 0.7, scrV - 0.9, scrW + 1.4, scrH + 1.8);

    const scrGrad = ctx.createLinearGradient(scrU, scrV, scrU, scrV + scrH);
    scrGrad.addColorStop(0.0, '#071524');
    scrGrad.addColorStop(1.0, '#050d18');
    ctx.fillStyle = scrGrad;
    ctx.fillRect(scrU, scrV, scrW, scrH);

    // 行分隔微线
    ctx.fillStyle = PAL.scrGrid;
    for (let gv = scrV + 6.6; gv < scrV + scrH - 1.2; gv += 6.9) {
        ctx.fillRect(scrU + 0.6, gv, scrW - 1.2, 0.50);
    }

    // 第 1 行：股道 TRK-01 + 状态色块 HOLD
    ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.fillRect(scrU + 0.4, scrV + 0.4, scrW - 0.8, 6.0);
    drawSignText('TRK-01', scrU + 1.2, scrV + 3.5, 2.50, PAL.cyanHot, 'left', 'bold', 1.92);

    const badgeW = 7.4;
    const badgeU = scrU + scrW - badgeW - 0.9;
    ctx.fillStyle = PAL.amberHold;
    ctx.fillRect(badgeU, scrV + 1.1, badgeW, 4.6);
    drawSignText('HOLD', badgeU + badgeW * 0.5, scrV + 3.5, 2.10, PAL.amberText, 'center', '900', 1.90);

    // 第 2 行：列车编组 BP-01 / 6-CAR
    drawSignText('BP-01', scrU + 1.2, scrV + 10.2, 2.45, PAL.cyanBright, 'left', 'bold', 1.92);
    drawSignText('6-CAR', scrU + scrW - 1.1, scrV + 10.2, 2.05, PAL.cyanMain, 'right', 'bold', 1.92);

    // 第 3 行：到达时刻
    drawSignText('ARR', scrU + 1.2, scrV + 17.0, 2.00, PAL.cyanDim, 'left', 'bold', 1.92);
    drawSignText('08:15', scrU + scrW - 1.1, scrV + 17.0, 2.20, PAL.cyanBright, 'right', 'bold', 1.92);

    // 第 4 行：发车时刻
    drawSignText('DEP', scrU + 1.2, scrV + 23.8, 2.00, PAL.cyanDim, 'left', 'bold', 1.92);
    drawSignText('08:40', scrU + scrW - 1.1, scrV + 23.8, 2.20, PAL.cyanHot, 'right', 'bold', 1.92);

    // 极轻玻璃斜反光
    ctx.fillStyle = 'rgba(200, 232, 255, 0.065)';
    ctx.beginPath();
    ctx.moveTo(scrU, scrV);
    ctx.lineTo(scrU + scrW * 0.52, scrV);
    ctx.lineTo(scrU + scrW * 0.22, scrV + scrH);
    ctx.lineTo(scrU, scrV + scrH);
    ctx.closePath();
    ctx.fill();

    // 外框精描边
    ctx.strokeStyle = PAL.outline;
    ctx.lineWidth = 0.65;
    ctx.strokeRect(0, 0, L, H);

    ctx.restore();
}

// =========================================================================
// 4. 悬吊长条牌面箱体（绘于横杆之前，其顶部窄面随后被宽横杆自然完整遮挡）
// =========================================================================
function drawSignboardBody(ctx, S) {
    const x0 = S.mastX - S.signHalfX;
    const x1 = S.mastX + S.signHalfX;
    const y0 = S.signY0;
    const y1 = S.signY1;
    const z0 = S.signZBot;
    const z1 = S.signZTop;

    // SE 外侧端盖（体现适中厚度的灯箱箱体与检修加强竖条）
    drawSideQuad(ctx, x0, x1, y1, z0, z1, PAL.boxSide, PAL.outline, 0.60);
    drawSideQuad(ctx, S.mastX - 0.45, S.mastX + 0.45, y1 + 0.04, z0 + 2.8, z1 - 2.8, '#283647', PAL.outline, 0.36);

    // 牌面顶面（真实 3D 灯箱顶面，后部与主体由正上方横杆自然遮挡，仅前沿留出真实微薄倒角边沿）
    drawTopQuad(ctx, x0, x1, y0, y1, z1, '#2b3a4d', PAL.outline, 0.52);

    // SW 正面灯箱与静态显示屏
    drawSignboardFrontFaceContent(ctx, S);

    // 上沿 3 组吊挂耳片（紧贴牌面上沿正面，向上伸入横杆底面 U 型抱箍内）
    S.hangerYs.forEach((hy) => {
        drawEndQuad(ctx, x0 - 0.10, hy - 1.25, hy + 1.25, z1 - 2.3, S.armZBot + 0.25, '#53667a', PAL.outline, 0.44);
        const b1 = proj3D(x0 - 0.14, hy - 0.60, z1 - 1.15);
        const b2 = proj3D(x0 - 0.14, hy + 0.60, z1 - 1.15);
        ctx.fillStyle = PAL.boltDark;
        ctx.beginPath();
        ctx.arc(b1.x, b1.y, 0.34, 0, Math.PI * 2);
        ctx.arc(b2.x, b2.y, 0.34, 0, Math.PI * 2);
        ctx.fill();
    });
}

// =========================================================================
// 5. 杆顶悬臂横杆（纤细利落，平行于牌面并遮挡牌面顶窄面）+ 立杆上段 + 精确对心斜拉杆
// =========================================================================
function drawCantileverArmUpperMastAndTieRod(ctx, S) {
    const mx = S.mastX;
    const my = S.mastY;
    const x0 = mx - S.armHalfX;
    const x1 = mx + S.armHalfX;
    const yStart = S.armYStart;
    const yEnd = S.armYEnd;
    const zBot = S.armZBot;
    const zTop = S.armZTop;

    // 5A) 横杆立杆端紧凑抱箍（包裹主立杆并承接横杆根部）
    drawTaperedCylinder3D(ctx, mx, my, 2.40, 2.35, zBot - 1.0, zTop + 0.9, {
        topFill: '#5d7084',
        sideLit: '#8699ad',
        sideMid: '#3d4d5f',
        sideDark: '#16202c',
        specularLine: false,
        drawTop: true,
        lw: 0.52,
    });

    // 5B) 悬臂钢横杆本体（半宽 1.30，比例利落且从斜俯视角度自然压盖牌面顶部主体）
    drawBox3D(ctx, x0, x1, yStart + 0.8, yEnd, zBot, zTop, {
        topFill: '#5e7186',
        sideFill: '#1d2734',
        endFill: '#3b4b5e',
        lw: 0.56,
    });

    // 横杆顶面受光前沿细亮棱
    const pHi0 = proj3D(x0 + 0.28, yStart + 1.5, zTop + 0.04);
    const pHi1 = proj3D(x0 + 0.28, yEnd - 0.5, zTop + 0.04);
    ctx.strokeStyle = 'rgba(208, 224, 240, 0.45)';
    ctx.lineWidth = 0.48;
    ctx.beginPath();
    ctx.moveTo(pHi0.x, pHi0.y);
    ctx.lineTo(pHi1.x, pHi1.y);
    ctx.stroke();

    // 外端封端盖
    drawBox3D(ctx, x0 - 0.18, x1 + 0.18, yEnd - 0.30, yEnd + 0.65, zBot - 0.18, zTop + 0.18, {
        topFill: '#6d8196',
        sideFill: '#1b2430',
        endFill: '#45576b',
        lw: 0.46,
    });

    // 5C) 横杆上对应 3 处吊点的 U 型抱箍压板
    S.hangerYs.forEach((hy) => {
        drawBox3D(ctx, x0 - 0.25, x1 + 0.25, hy - 1.25, hy + 1.25, zBot - 0.24, zTop + 0.42, {
            topFill: '#788ca2',
            sideFill: '#202b38',
            endFill: '#495b6f',
            lw: 0.44,
        });
    });

    // 5D) 横杆外端斜拉耳板（严格以 B(mx, tieEndY, tieEndZ) 为中心坐落于横杆顶面）
    drawBox3D(ctx, mx - 0.68, mx + 0.68, S.tieEndY - 1.35, S.tieEndY + 1.35, zTop, S.tieEndZ + 1.0, {
        topFill: '#7a8ea3',
        sideFill: '#253140',
        endFill: '#4e6074',
        lw: 0.46,
    });

    // 5E) 立杆上段（严格从横杆抱箍顶面向上拔起至 Z = 154.0，为三角形斜拉提供饱满张角）
    drawTaperedCylinder3D(ctx, mx, my, mastRadiusAt(S, zTop + 0.6), mastRadiusAt(S, S.mastZTop - 2.4), zTop + 0.6, S.mastZTop - 2.4, {
        sideSpec: '#a9bccf',
        sideLit: '#738599',
        sideMid: '#3a495a',
        sideDark: '#161f2b',
        drawTop: false,
        lw: 0.62,
    });

    // 立杆顶端斜拉抱箍与耳板（严格以 A(mx, tieTopY, tieTopZ) 为中心伸向 +Y 侧）
    drawTaperedCylinder3D(ctx, mx, my, 2.25, 2.20, S.tieTopZ - 1.6, S.tieTopZ + 1.4, {
        topFill: '#687b90',
        sideLit: '#8fa3b7',
        sideMid: '#415264',
        sideDark: '#17212d',
        specularLine: false,
        drawTop: true,
        lw: 0.50,
    });
    drawBox3D(ctx, mx - 0.80, mx + 0.80, my + 0.8, S.tieTopY + 1.2, S.tieTopZ - 1.2, S.tieTopZ + 1.2, {
        topFill: '#7a8ea3',
        sideFill: '#253140',
        endFill: '#4e6074',
        lw: 0.46,
    });

    // 杆顶防雨锥形顶帽（Z = 151.6..154.0）
    drawTaperedCylinder3D(ctx, mx, my, S.mastRTop + 0.42, S.mastRTop * 0.72, S.mastZTop - 2.4, S.mastZTop, {
        topFill: '#7b8fa3',
        sideLit: '#94a7ba',
        sideMid: '#465668',
        sideDark: '#18222e',
        specularLine: false,
        drawTop: true,
        lw: 0.55,
    });

    // 5F) 三角形受力斜拉杆（严格连接上下两处 3D 耳板中心点 A -> B，零错位）
    const pTieA = proj3D(mx, S.tieTopY, S.tieTopZ);
    const pTieB = proj3D(mx, S.tieEndY, S.tieEndZ);

    // 钢拉杆本体
    drawTubeSegment3D(ctx, pTieA, pTieB, 0.76, {
        lit: PAL.tieLit,
        mid: PAL.tieMid,
        dark: PAL.tieDark,
        lw: 0.48,
    });

    // 中部锻钢花篮螺栓张紧器（Turnbuckle，居中位于斜拉杆 40%..52%）
    const lerpPt = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    const pTb0 = lerpPt(pTieA, pTieB, 0.40);
    const pTb1 = lerpPt(pTieA, pTieB, 0.52);
    drawTubeSegment3D(ctx, pTb0, pTb1, 1.30, {
        lit: '#c2d3e4',
        mid: '#4d6074',
        dark: '#161f2b',
        lw: 0.50,
    });
    const pTbIn0 = lerpPt(pTieA, pTieB, 0.43);
    const pTbIn1 = lerpPt(pTieA, pTieB, 0.49);
    ctx.strokeStyle = '#0a0f17';
    ctx.lineWidth = 0.72;
    ctx.beginPath();
    ctx.moveTo(pTbIn0.x, pTbIn0.y);
    ctx.lineTo(pTbIn1.x, pTbIn1.y);
    ctx.stroke();

    // 两端 U 型销轴耳帽（严格同心落于 A、B 两处耳板中心）
    [pTieA, pTieB].forEach((pt) => {
        ctx.fillStyle = PAL.boltDark;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 1.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = PAL.boltTop;
        ctx.beginPath();
        ctx.arc(pt.x - 0.14, pt.y - 0.14, 0.65, 0, Math.PI * 2);
        ctx.fill();
    });
}

// =========================================================================
// 6. 3× 超采样离屏静态烘焙（零 shadowBlur）
// =========================================================================
function buildOverheadSignOffscreen() {
    const S = EAST_STATION_OVERHEAD_SIGN_SPEC;

    const probePts = [
        proj3D(S.mastX - S.flangeR - 4, S.mastY - S.flangeR - 4, 0),
        proj3D(S.mastX + S.flangeR + 4, S.mastY + S.flangeR + 4, 0),
        proj3D(S.mastX - S.signHalfX - 2, S.signY0, S.signZBot),
        proj3D(S.mastX + S.signHalfX + 2, S.signY1, S.signZBot),
        proj3D(S.mastX - S.armHalfX - 2, S.signY0, S.armZTop + 4),
        proj3D(S.mastX + S.armHalfX + 2, S.armYEnd + 3, S.armZTop + 4),
        proj3D(S.mastX - 4, S.mastY - 4, S.mastZTop + 4),
        proj3D(S.mastX + 4, S.mastY + 4, S.mastZTop + 4),
        proj3D(S.mastX - 5, S.trainRoofY0, S.trainRoofZ),
        proj3D(S.mastX + 3, S.trainRoofY1, S.trainRoofZ),
    ];

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const pt of probePts) {
        if (pt.x < minX) minX = pt.x;
        if (pt.x > maxX) maxX = pt.x;
        if (pt.y < minY) minY = pt.y;
        if (pt.y > maxY) maxY = pt.y;
    }
    const pad = 8.0;
    minX = Math.floor(minX - pad);
    maxX = Math.ceil(maxX + pad);
    minY = Math.floor(minY - pad);
    maxY = Math.ceil(maxY + pad);

    const logicalW = maxX - minX;
    const logicalH = maxY - minY;
    const SS = 3;

    const canvas = document.createElement('canvas');
    canvas.width = logicalW * SS;
    canvas.height = logicalH * SS;
    const ctx = canvas.getContext('2d');
    ctx.scale(SS, SS);
    ctx.translate(-minX, -minY);

    // 严格 3D 遮挡层次：
    //   1) 杆脚贴地影与跨车顶柔影
    //   2) 立杆底座法兰盘、螺栓、加劲肋、立杆下段与根部托板
    //   3) 悬吊轻薄灯箱牌面（顶窄面待横杆自然遮盖）与上沿吊耳
    //   4) 顶部箱型横杆（完整盖住牌面顶窄面）、U 型抱箍、立杆上段与精确对心斜拉杆
    drawCastShadows(ctx, S);
    drawMastLowerAndBaseFlange(ctx, S);
    drawSignboardBody(ctx, S);
    drawCantileverArmUpperMastAndTieRod(ctx, S);

    _cachedSignCanvas = canvas;
    _cachedSignBounds = { minX, minY, logicalW, logicalH };
}

function drawStationOverheadSign(ctx) {
    const S = EAST_STATION_OVERHEAD_SIGN_SPEC;
    if (!_cachedSignCanvas) {
        buildOverheadSignOffscreen();
    }
    const b = _cachedSignBounds;

    ctx.save();
    ctx.translate(S.originX, S.originY);
    ctx.rotate(S.angle);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(_cachedSignCanvas, b.minX, b.minY, b.logicalW, b.logicalH);
    ctx.restore();
}

// =========================================================================
// 导出道具工厂（注册于 getEastArmoredTrainProp 之后，纯视觉无碰撞）
// =========================================================================
export function getEastStationOverheadSignProp() {
    const S = EAST_STATION_OVERHEAD_SIGN_SPEC;

    const probeLocal = [
        proj3D(S.mastX - S.flangeR - 6, S.mastY - S.flangeR - 6, 0),
        proj3D(S.mastX + S.flangeR + 6, S.armYEnd + 6, 0),
        proj3D(S.mastX - S.armHalfX - 6, S.mastY - 6, S.mastZTop + 6),
        proj3D(S.mastX + S.armHalfX + 6, S.armYEnd + 6, S.mastZTop + 6),
        proj3D(S.mastX - S.signHalfX - 6, S.signY1 + 6, S.signZBot),
    ];
    let lMinX = Infinity, lMaxX = -Infinity, lMinY = Infinity, lMaxY = -Infinity;
    for (const p of probeLocal) {
        if (p.x < lMinX) lMinX = p.x;
        if (p.x > lMaxX) lMaxX = p.x;
        if (p.y < lMinY) lMinY = p.y;
        if (p.y > lMaxY) lMaxY = p.y;
    }

    const corners = [
        localToWorld(lMinX, lMinY),
        localToWorld(lMaxX, lMinY),
        localToWorld(lMaxX, lMaxY),
        localToWorld(lMinX, lMaxY),
    ];
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const c of corners) {
        if (c.x < minX) minX = c.x;
        if (c.x > maxX) maxX = c.x;
        if (c.y < minY) minY = c.y;
        if (c.y > maxY) maxY = c.y;
    }

    return {
        id: 'l8_east_station_overhead_sign',
        type: 'east_station_overhead_sign',
        cx: (minX + maxX) * 0.5,
        cy: (minY + maxY) * 0.5,
        x: minX,
        y: minY,
        w: maxX - minX,
        h: maxY - minY,
        cullMinX: minX,
        cullMaxX: maxX,
        cullMinY: minY,
        cullMaxY: maxY,
        noCollision: true,
        hideLabel: true,
        label: 'EAST STATION CANTILEVER OVERHEAD SIGN',
        draw: function(ctx) {
            drawStationOverheadSign(ctx);
        },
    };
}
