// =========================================================================
// Level 8 东侧房间 · 装甲列车 6 节满编实装 & 车站关共用外观渲染器
// 设计蓝本：苏联 BP-1 装甲列车重甲语言（倾斜装甲、铆钉焊缝、双层指挥舱、重型转向架）
//           + 现代军用改装件（旋转搜索雷达、光电球转塔、双联装自卫炮塔、防空/通信装备）
// 配色实测依据（直接取自 level6_train 列车关 engine.js / engine-draw-world.js / engine-draw-props.js）：
//   - 主色蓝灰：#243b53（外装甲底板）、#1e293b（车头排障犁/甲板）、#283548（步战车侧裙）
//   - 深色面：  #102a43（装甲肋梁）、#0f172a（深槽/外壳底）、#0b1d30（暗棱描边）
//   - 迷彩斑块：#2a3b25 / #344530 / #3a5133 / #1e291a（列车关步战车暗墨绿灰迷彩）
//   - 高光蓝灰：#627d98（重装甲合金防撞板）、#9fb3c8（钢板反光高光线）、#78889f（浅蓝灰倒角）
// 架构：
//   - 动静分层：2× 超采样静态烘焙缓存（零逐帧重绘静态细节）+ 轻量动态层
//   - 全链路 shadowBlur = 0（灯光与指示灯全部使用预烘焙径向光晕精灵）
//   - 纯视觉无碰撞（noCollision: true），严守红线（SW -510.9 / NE +489.2）内侧 [-509..+487]
// =========================================================================

const MODULE_START_MS = Date.now();

// 统一实测蓝灰迷彩装甲列车色板（L8 列车区与车站关共用单一数据源）
export const ARMORED_TRAIN_PALETTE = {
    // 主色蓝灰（实测 level6_train: #243b53 / #1e293b / #283548）
    armorMain: '#243548',
    armorBase: '#1e293b',
    armorHull: '#243b53',
    armorRoof: '#2b3d52',
    armorSlopeLit: '#3a4e64',

    // 深色面（实测 level6_train: #102a43 / #0f172a / #0b1d30）
    armorDark: '#102a43',
    armorDeep: '#0f172a',
    armorShadow: '#0b1422',
    armorSlopeShade: '#151e30',
    outline: '#090e17',

    // 墨绿灰迷彩斑块（实测 level6_train IFV: #2a3b25 / #344530 / #1e291a）
    camoOliveDark: '#263027',
    camoOliveMid: '#2e3d2d',
    camoOliveLight: '#344530',
    camoCharcoal: '#19222d',

    // 高光浅蓝灰（实测 level6_train: #627d98 / #9fb3c8）
    hiSteel: '#627d98',
    hiBevel: '#78889f',
    hiSpecular: '#9fb3c8',
    rivetLit: '#869bb4',
    rivetDark: '#0a101a',

    // 做旧老化（与主控室一致的克制锈渍、油污、烟熏、划痕）
    rustDark: 'rgba(92, 46, 28, 0.42)',
    rustLight: 'rgba(136, 72, 42, 0.28)',
    oilGrime: 'rgba(9, 13, 18, 0.48)',
    soot: 'rgba(12, 14, 18, 0.58)',

    // 观察窗 / 警示条纹 / 涂装编号
    glassDeep: '#081320',
    glassTint: '#38bdf8',
    hazardYellow: '#ca8a04',
    hazardBright: '#eab308',
    stencil: 'rgba(208, 222, 236, 0.76)',
    ammoGreen: '#334232',
    gunSteel: '#334155',
    gunDark: '#18202c',
};

// 视角倾角常量：严格按世界屏幕垂直上方 (0, -k*z) 投影的 2.5D 轻微斜俯视（k = 0.40，约 21.8° 倾角）
// 数学保证：在局部坐标系（旋转角 -33.37°）中，每抬升 1px 高度 z，偏移 (+0.2200, -0.3340)，
// 旋转回世界/屏幕空间后恰好为 (0, -0.40) 笔直朝上——全车所有立柱、门窗、指挥舱与炮座严格垂直重力方向，彻底消除歪斜变形！
export const TRAIN_OBLIQUE_K = 0.40;
const TRAIN_ANGLE = -0.5824;
const TRAIN_COS = Math.cos(TRAIN_ANGLE); // +0.8351
const TRAIN_SIN = Math.sin(TRAIN_ANGLE); // -0.5500
const PROJ_ZX = -TRAIN_SIN * TRAIN_OBLIQUE_K; // +0.2200
const PROJ_ZY = -TRAIN_COS * TRAIN_OBLIQUE_K; // -0.3340

// 5B 梯形边界线性插值（与 level7_test.js 5B 占位严格一致，用于测算红线外铁轨净空）
function getBayTrapSWX(y) {
    const t = (y + 67.5) / 135.0;
    return -528.7 + t * (-656.0 - (-528.7));
}
function getBayTrapNEX(y) {
    const t = (y + 67.5) / 135.0;
    return 506.7 + t * (551.9 - 506.7);
}

// 整列与铁轨等比例放大参数（纯各向同性缩放 Sx = Sy = Sz = 1.14，总视觉面积 +30.0%，绝不拉伸或压扁）
// 依托 5B 梯形下半部（y = 44.8）更宽净空微调平移，确保 6 节满编车体、车顶设备与铁轨车挡严守 SW 墙、NE 干船坞与 SE 外墙内侧
const TRAIN_UNIFORM_SCALE = 1.14;
const TRAIN_SCALE_SHIFT_X = -31.5;
const TRAIN_SCALE_SHIFT_Y = 3.3;

// L8 东侧房间列车区精确 3D 几何规格（整列刚体统一 3D 投影 + 1.14× 等比例放大）
export const EAST_ARMORED_TRAIN_SPEC = {
    originX: 2413.8,
    originY: 1514.2,
    angle: TRAIN_ANGLE,
    obliqueK: TRAIN_OBLIQUE_K,
    tiltDeg: 21.8,        // arctan(0.40) ≈ 21.8°，世界垂直向上投影，与东侧房间视角统一
    uniformScale: TRAIN_UNIFORM_SCALE,
    scaleShiftX: TRAIN_SCALE_SHIFT_X,
    scaleShiftY: TRAIN_SCALE_SHIFT_Y,
    zx: PROJ_ZX,
    zy: PROJ_ZY,
    startX: -509.0,       // 未缩放局部 SW 尾端（1.14× 放大后车长 1135.4px）
    endX: 487.0,          // 未缩放局部 NE 车头端
    // 统一 3D 横截面尺寸（1.14× 等比例放大后：车宽 31.9px，轨距 19.4px，车高 51.9px，比例完全不变）
    yGround: 41.5,        // 未缩放铁轨中心线地面基准（缩放并平移后落于 y = 44.8）
    railHalfGauge: 8.5,   // 轨距 17.0px（占车宽 60.7%，真实铁道比例，彻底杜绝宽轨/浮轮变形）
    hullHalfW: 14.0,      // 车身全宽 28.0px (y3d ∈ [-14.0, +14.0])
    roofHalfW: 11.2,      // BP-1 顶甲板平宽 22.4px (y3d ∈ [-11.2, +11.2]，两侧 2.8px 为装甲倒角斜肩)
    zBallast: -2.0,       // 碎石道床顶面
    zSleeper: -1.1,       // 混凝土枕木顶面
    zRail: 0.0,           // 钢轨踏面基准
    zSkirt: 10.0,         // 车身下裙板底沿（转向架与钢轮自然藏于裙板之下并稳踏近轨）
    zBogieArch: 13.8,     // 转向架轮拱裙板微抬高度
    zEave: 41.0,          // 垂直装甲侧壁上沿（侧壁 3D 高度 31.0px -> 屏幕垂直投影 12.4px）
    zRoof: 45.5,          // 车顶平甲板高度（BP-1 斜肩高度 4.5px）
    // 兼容字段（保留旧接口命名避免外部引用断裂）
    yTop: 2.0,
    yBot: 58.0,
    yMid: 30.0,
    bandH: 56.0,
    hullHalfH: 14.0,
    carLen: 160.0,
    carGap: 7.2,
    cars: [
        { id: 1, code: '01', role: 'PASSENGER', name: '客舱',         x: -509.0 },
        { id: 2, code: '02', role: 'DINING',    name: '餐车',         x: -341.8 },
        { id: 3, code: '03', role: 'VIP',       name: 'VIP 舱室',     x: -174.6 },
        { id: 4, code: '04', role: 'CMD',       name: '控制室',       x: -7.4   },
        { id: 5, code: '05', role: 'LOCO',      name: '动力舱',       x: 159.8  },
        { id: 6, code: '06', role: 'CARGO',     name: '货舱（车头）', x: 327.0  },
    ],
};

// 唯一统一 3D -> 局部 2D 投影函数（整列所有静态与动态构件 100% 共用此公式）
function proj3D(x, y3d, z) {
    return {
        x: x + PROJ_ZX * z,
        y: EAST_ARMORED_TRAIN_SPEC.yGround + y3d + PROJ_ZY * z,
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

function fillStrokePoly(ctx, pts, fillStyle, strokeStyle, lineWidth = 0.8) {
    tracePoly(ctx, pts);
    if (fillStyle) {
        ctx.fillStyle = fillStyle;
        ctx.fill();
    }
    if (strokeStyle) {
        ctx.strokeStyle = strokeStyle;
        ctx.lineWidth = lineWidth;
        ctx.stroke();
    }
}

// 在 +y3d 侧壁（或任意恒定 y3d 竖直平面）上绘制精确 3D 平行四边形矩形（门、窗、百叶、面板、饰条）
function sideQuadPts(x0, x1, y3d, z0, z1) {
    return [
        proj3D(x0, y3d, z1),
        proj3D(x1, y3d, z1),
        proj3D(x1, y3d, z0),
        proj3D(x0, y3d, z0),
    ];
}

function drawSideQuad(ctx, x0, x1, y3d, z0, z1, fillStyle, strokeStyle, lineWidth = 0.75) {
    fillStrokePoly(ctx, sideQuadPts(x0, x1, y3d, z0, z1), fillStyle, strokeStyle, lineWidth);
}

// 在恒定 x 的端面竖直平面上绘制精确 3D 平行四边形（SW 尾端门/尾灯/车厢端壁）
function endQuadPts(x, y0, y1, z0, z1) {
    return [
        proj3D(x, y0, z1),
        proj3D(x, y1, z1),
        proj3D(x, y1, z0),
        proj3D(x, y0, z0),
    ];
}

function drawEndQuad(ctx, x, y0, y1, z0, z1, fillStyle, strokeStyle, lineWidth = 0.75) {
    fillStrokePoly(ctx, endQuadPts(x, y0, y1, z0, z1), fillStyle, strokeStyle, lineWidth);
}

// 在恒定 z 水平面上绘制精确 3D 矩形（车顶甲板设备、舱盖、格栅）
function topQuadPts(x0, x1, y0, y1, z) {
    return [
        proj3D(x0, y0, z),
        proj3D(x1, y0, z),
        proj3D(x1, y1, z),
        proj3D(x0, y1, z),
    ];
}

function drawTopQuad(ctx, x0, x1, y0, y1, z, fillStyle, strokeStyle, lineWidth = 0.75) {
    fillStrokePoly(ctx, topQuadPts(x0, x1, y0, y1, z), fillStyle, strokeStyle, lineWidth);
}

// 通用 3D 实体长方体（自动渲染全部三个可见面：SW 端面 x=x0 + SE 侧面 y=y1 + 顶面 z=z1 + 柔和落影）
function drawBox3D(ctx, x0, x1, y0, y1, z0, z1, opts = {}) {
    const P = ARMORED_TRAIN_PALETTE;
    const topFill = opts.topFill || '#2f4358';
    const sideFill = opts.sideFill || '#172434';
    const endFill = opts.endFill || '#1d2d40';
    const stroke = opts.stroke !== undefined ? opts.stroke : P.outline;
    const lw = opts.lineWidth || 0.8;

    // 1. 贴合底座平面 z0 的轻微接地阴影
    if (opts.shadow !== false) {
        const sh = Math.min(2.6, (z1 - z0) * 0.22);
        const sPts = [
            proj3D(x0 - sh * 0.5, y0 + sh * 0.4, z0),
            proj3D(x1 - sh * 0.3, y0 + sh * 0.4, z0),
            proj3D(x1 - sh * 0.3, y1 + sh * 0.9, z0),
            proj3D(x0 - sh * 0.5, y1 + sh * 0.9, z0),
        ];
        fillStrokePoly(ctx, sPts, 'rgba(3, 6, 12, 0.42)', null);
    }

    // 2. SW 端面 (x = x0，朝屏幕左下，中暗受光面)
    drawEndQuad(ctx, x0, y0, y1, z0, z1, endFill, stroke, lw);

    // 3. SE 侧面 (y = y1，朝屏幕右下，背光暗面)
    drawSideQuad(ctx, x0, x1, y1, z0, z1, sideFill, stroke, lw);

    // 4. 顶面 (z = z1，朝天最亮面)
    drawTopQuad(ctx, x0, x1, y0, y1, z1, topFill, stroke, lw);

    // 5. 顶面受光前沿微亮棱
    if (opts.highlight !== false) {
        const pA = proj3D(x0 + 0.6, y1, z1);
        const pB = proj3D(x1 - 0.6, y1, z1);
        ctx.strokeStyle = 'rgba(159, 179, 200, 0.38)';
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        ctx.moveTo(pA.x, pA.y);
        ctx.lineTo(pB.x, pB.y);
        ctx.stroke();
    }
}

// 通用 3D 垂直圆柱体（炮塔座圈、雷达基座、光电基座、排烟筒、换气帽——严格沿世界垂直轴 (ZX, ZY) 挤出，顶面保持正圆 1:1）
function drawCylinder3D(ctx, cx, cy3d, r, z0, z1, opts = {}) {
    const P = ARMORED_TRAIN_PALETTE;
    const base = proj3D(cx, cy3d, z0);
    const top = proj3D(cx, cy3d, z1);
    const dx = top.x - base.x;
    const dy = top.y - base.y;
    const len = Math.hypot(dx, dy) || 1;
    // 垂直于挤出方向的切线单位向量，精确连接底圆与顶圆外切线
    const nx = -dy / len;
    const ny = dx / len;
    const angBase = Math.atan2(ny, nx);

    if (opts.shadow !== false) {
        ctx.fillStyle = 'rgba(3, 6, 12, 0.44)';
        ctx.beginPath();
        ctx.arc(base.x - 0.8, base.y + 1.1, r * 1.06, 0, Math.PI * 2);
        ctx.fill();
    }

    // 圆柱侧面壳体（沿挤出方向从底圆半弧包络至顶圆半弧）
    const wallGrad = ctx.createLinearGradient(
        base.x - nx * r, base.y - ny * r,
        base.x + nx * r, base.y + ny * r
    );
    wallGrad.addColorStop(0.0, opts.sideLit || '#2c3f54');
    wallGrad.addColorStop(0.55, opts.sideMid || '#192636');
    wallGrad.addColorStop(1.0, opts.sideDark || '#0f1824');

    ctx.beginPath();
    ctx.arc(base.x, base.y, r, angBase, angBase + Math.PI, false);
    ctx.arc(top.x, top.y, r, angBase + Math.PI, angBase, true);
    ctx.closePath();
    ctx.fillStyle = wallGrad;
    ctx.fill();
    if (opts.stroke !== null) {
        ctx.strokeStyle = opts.stroke || P.outline;
        ctx.lineWidth = opts.lineWidth || 0.8;
        ctx.stroke();
    }

    // 圆柱顶面正圆（1:1 水平面，与潜艇圆形舱口视角完全一致）
    ctx.beginPath();
    ctx.arc(top.x, top.y, r, 0, Math.PI * 2);
    ctx.fillStyle = opts.topFill || '#2d4054';
    ctx.fill();
    if (opts.stroke !== null) {
        ctx.strokeStyle = opts.stroke || P.outline;
        ctx.lineWidth = opts.lineWidth || 0.8;
        ctx.stroke();
    }
    return { base, top };
}

// 确定性伪随机（用于每节独立迷彩斑块与旧化磨损，刷新绝不闪烁）
function trainHash(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
}

function traceRoundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) {
        ctx.roundRect(x, y, w, h, r);
    } else {
        const rv = Array.isArray(r) ? (r[0] || 0) : r;
        const rr = Math.min(rv, w * 0.5, h * 0.5);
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

// 预烘焙径向光晕精灵缓存（全链路零 shadowBlur）
const GLOW_CACHE = {};
function getGlowSprite(key, innerRgba, midRgba, size = 48) {
    if (GLOW_CACHE[key]) return GLOW_CACHE[key];
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    const r = size * 0.5;
    const grad = g.createRadialGradient(r, r, 0, r, r, r);
    grad.addColorStop(0.0, innerRgba);
    grad.addColorStop(0.38, midRgba);
    grad.addColorStop(1.0, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    GLOW_CACHE[key] = c;
    return c;
}

// =========================================================================
// 通用底层构件（严格基于 proj3D(x, y3d, z)）：
//   1. 正交平直碎石道床 + 3D 混凝土枕木 + 17px 真实比例双钢轨 + NE 端 3D 钢铁车挡
//      （两端正交平直收口于 5B 安全净空内，彻底消除梯形斜切造成的透视扭曲错觉）
//   2. 藏于车身裙板之下的重型压轨转向架、钢轮与螺旋弹簧
//   3. 车厢间 3D 折棚装甲贯通风挡、对顶缓冲器与悬垂制动软管
// =========================================================================
function drawTrackBedUnderTrain(ctx) {
    const P = ARMORED_TRAIN_PALETTE;
    const spec = EAST_ARMORED_TRAIN_SPEC;
    const { yGround, railHalfGauge, zBallast, zSleeper, zRail } = spec;

    // 实测 5B 梯形在 1.14× 放大后道床北沿 y = 25.50 处的安全边界：SW = -616.4，NE = +537.8（南沿 y = 65.63 < +67.5）
    // 铁轨同步随 1.14× 等比例放大（轨距 17.0 -> 19.4px，枕木与道床全比例放大），两端正交平直收口于 5B 梯形安全净空内
    const trackX0 = -512.0; // 缩放后 -615.18（严守 SW = -616.4 内侧）
    const trackX1 = 498.0;  // 缩放后 +536.22（严守 NE = +537.8 内侧）
    const bedHalfW = 17.6;
    const slpHalfW = 13.4;

    const yBedTop = yGround - bedHalfW + PROJ_ZY * zBallast;
    const yBedBot = yGround + bedHalfW + PROJ_ZY * zBallast;

    ctx.save();

    // 1. 正交平直碎石道床（顶亮底暗截面）
    const bedGrad = ctx.createLinearGradient(0, yBedTop, 0, yBedBot);
    bedGrad.addColorStop(0.00, '#101722');
    bedGrad.addColorStop(0.14, '#192330');
    bedGrad.addColorStop(0.50, '#131b26');
    bedGrad.addColorStop(0.86, '#0e141e');
    bedGrad.addColorStop(1.00, '#070b11');
    drawTopQuad(ctx, trackX0, trackX1, -bedHalfW, bedHalfW, zBallast, bedGrad, 'rgba(71, 85, 105, 0.34)', 0.75);

    // 道床中央机油暗带
    drawTopQuad(ctx, trackX0 + 2, trackX1 - 2, -(railHalfGauge - 1.5), railHalfGauge - 1.5, zBallast, 'rgba(5, 9, 15, 0.54)', null);

    // 克制碎石颗粒纹理
    ctx.fillStyle = 'rgba(126, 144, 166, 0.14)';
    for (let gi = 0; gi < 84; gi++) {
        const gx = trackX0 + 4 + trainHash(gi * 11.3 + 4.1) * (trackX1 - trackX0 - 8);
        const gy3d = -bedHalfW + 1.8 + trainHash(gi * 17.7 + 9.2) * (bedHalfW * 2 - 3.6);
        const gp = proj3D(gx, gy3d, zBallast);
        ctx.fillRect(gp.x, gp.y, 2.0, 1.2);
    }

    // 2. 重型钢筋混凝土枕木（压稳明度，锈色铁垫板避免在轨旁连成灰白带）
    const pitch = 9.2;
    for (let sx = trackX0 + 3.0; sx <= trackX1 - 5.0; sx += pitch) {
        drawSideQuad(ctx, sx, sx + 3.4, slpHalfW, zBallast, zSleeper, '#0a0f17', null);
        drawTopQuad(ctx, sx, sx + 3.4, -slpHalfW, slpHalfW, zSleeper, '#1f2833', null);
        drawTopQuad(ctx, sx + 0.4, sx + 1.5, -slpHalfW + 0.4, slpHalfW - 0.4, zSleeper, '#283340', null);
        [-railHalfGauge, railHalfGauge].forEach((ry3d) => {
            drawTopQuad(ctx, sx - 0.5, sx + 3.9, ry3d - 1.4, ry3d + 1.4, zSleeper + 0.15, '#3a2318', null);
        });
    }

    // 3. 两条真实比例 3D 平行钢轨（沉稳深炭铁本色 + 深暗锈 + 局部潮湿压暗，彻底消除发白白道）
    [-railHalfGauge, railHalfGauge].forEach((ry3d) => {
        drawTopQuad(ctx, trackX0 + 1, trackX1 - 1, ry3d + 0.6, ry3d + 2.0, zSleeper, 'rgba(4, 7, 12, 0.72)', null);
        drawTopQuad(ctx, trackX0 + 1, trackX1 - 1, ry3d - 1.15, ry3d + 1.15, zSleeper + 0.1, '#381b12', null);
        drawSideQuad(ctx, trackX0 + 1, trackX1 - 1, ry3d + 0.55, zSleeper, zRail, '#452014', null);
        drawTopQuad(ctx, trackX0 + 1, trackX1 - 1, ry3d - 0.65, ry3d + 0.65, zRail, '#292e34', null);
        drawTopQuad(ctx, trackX0 + 1, trackX1 - 1, ry3d - 0.40, ry3d + 0.20, zRail + 0.03, '#33383e', null);
        drawTopQuad(ctx, trackX0 + 1, trackX1 - 1, ry3d + 0.14, ry3d + 0.58, zRail + 0.04, 'rgba(84, 39, 22, 0.48)', null);
        // 车厢滴水处局部潮湿发暗段
        [-430, -225, -30, 185, 370].forEach((wx) => {
            drawTopQuad(ctx, wx, wx + 28, ry3d - 0.58, ry3d + 0.58, zRail + 0.05, 'rgba(8, 12, 16, 0.44)', null);
        });
    });

    // 4. NE 端（干船坞侧）重型 3D 钢铁车挡（立于局部 x = +493.0，缩放后完整稳落于钢轨末端与干船坞净空内）
    const stopX = 493.0;
    drawTopQuad(ctx, stopX - 4.0, stopX + 4.8, -railHalfGauge - 2.0, railHalfGauge + 2.5, zSleeper, 'rgba(3, 6, 11, 0.56)', null);
    [-railHalfGauge, railHalfGauge].forEach((ry3d) => {
        const pFront = proj3D(stopX - 4.0, ry3d, zRail);
        const pTop = proj3D(stopX + 0.3, ry3d, 13.5);
        const pRear = proj3D(stopX + 4.5, ry3d, zRail);
        ctx.strokeStyle = '#151f2d';
        ctx.lineWidth = 3.0;
        ctx.beginPath();
        ctx.moveTo(pFront.x, pFront.y);
        ctx.lineTo(pTop.x, pTop.y);
        ctx.lineTo(pRear.x, pRear.y);
        ctx.stroke();
        ctx.strokeStyle = '#475b70';
        ctx.lineWidth = 1.6;
        ctx.stroke();
    });
    drawBox3D(ctx, stopX - 1.5, stopX + 2.0, -railHalfGauge - 2.6, railHalfGauge + 2.6, 9.5, 15.5, {
        topFill: '#33465c',
        sideFill: '#172332',
        endFill: '#1e2c3e',
        shadow: false,
    });
    for (let hy = -railHalfGauge - 1.6; hy < railHalfGauge + 1.0; hy += 4.2) {
        drawEndQuad(ctx, stopX - 1.55, hy, hy + 2.1, 10.3, 14.7, P.hazardYellow, null);
    }

    ctx.restore();
}

// 绘制藏于车体裙板之下的 3D 重型转向架（严格遵循真实铁路比例：钢轮压轨于 y3d = +8.5，构架位于 y3d = +11.3）
function drawBogieAssembly(ctx, cx, isThreeAxle = false) {
    const P = ARMORED_TRAIN_PALETTE;
    const { railHalfGauge } = EAST_ARMORED_TRAIN_SPEC;
    const axleOffsets = isThreeAxle ? [-12.5, 0, 12.5] : [-9.2, 9.2];
    const frameHalfW = isThreeAxle ? 17.5 : 13.5;
    const bogieY = railHalfGauge + 2.8; // +11.3（精准位于车体侧裙 y3d=+14.0 内侧，绝不悬空外飘）

    // 1. 车底转向架投影（落于枕木与钢轨之间）
    drawTopQuad(ctx, cx - frameHalfW - 1.5, cx + frameHalfW + 1.5, railHalfGauge - 1.5, bogieY + 3.2, -0.8, 'rgba(3, 6, 11, 0.65)', null);

    // 2. 钢制车轮（真实垂直圆盘按 3D 投影为准确椭圆，底缘精准压在近侧钢轨 y3d = +8.5, z = 0 上）
    axleOffsets.forEach((dx) => {
        const wx = cx + dx;
        const wheelR = 4.4;
        const ptsOuter = [];
        const ptsRim = [];
        const ptsHub = [];
        for (let i = 0; i < 16; i++) {
            const a = (i / 16) * Math.PI * 2;
            const ca = Math.cos(a);
            const sa = Math.sin(a);
            ptsOuter.push(proj3D(wx + ca * wheelR, railHalfGauge + 0.5, wheelR + sa * wheelR));
            ptsRim.push(proj3D(wx + ca * (wheelR * 0.78), railHalfGauge + 0.6, wheelR + sa * (wheelR * 0.78)));
            ptsHub.push(proj3D(wx + ca * (wheelR * 0.42), railHalfGauge + 0.7, wheelR + sa * (wheelR * 0.42)));
        }
        fillStrokePoly(ctx, ptsOuter, '#0d1420', '#060a10', 0.6);
        fillStrokePoly(ctx, ptsRim, '#232e3b', '#475463', 0.8);
        fillStrokePoly(ctx, ptsHub, '#1a2533', null);

        const contactL = proj3D(wx - 2.2, railHalfGauge + 0.2, 0.2);
        const contactR = proj3D(wx + 2.2, railHalfGauge + 0.2, 0.2);
        ctx.strokeStyle = '#3b4550';
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.moveTo(contactL.x, contactL.y);
        ctx.lineTo(contactR.x, contactR.y);
        ctx.stroke();
    });

    // 3. 铸钢转向架侧构架横梁
    drawSideQuad(ctx, cx - frameHalfW, cx + frameHalfW, bogieY, 3.2, 9.8, '#1b2838', P.outline, 0.75);
    drawSideQuad(ctx, cx - frameHalfW + 1.0, cx + frameHalfW - 1.0, bogieY, 8.6, 9.7, 'rgba(98, 114, 134, 0.28)', null);

    // 4. 外露轴承箱盖
    axleOffsets.forEach((dx) => {
        const wx = cx + dx;
        drawSideQuad(ctx, wx - 2.2, wx + 2.2, bogieY + 0.4, 2.4, 6.8, '#2b3b4e', P.outline, 0.65);
        drawSideQuad(ctx, wx - 0.9, wx + 0.9, bogieY + 0.45, 3.8, 5.5, '#526478', null);
    });

    // 5. 中央二系悬挂重型螺旋弹簧组
    const sprHalfW = isThreeAxle ? 4.0 : 3.2;
    drawSideQuad(ctx, cx - sprHalfW, cx + sprHalfW, bogieY + 0.2, 2.2, 8.2, '#0e1622', null);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 0.7;
    for (let sx = cx - sprHalfW + 1.0; sx <= cx + sprHalfW - 0.8; sx += 1.6) {
        const p0 = proj3D(sx, bogieY + 0.3, 2.6);
        const p1 = proj3D(sx, bogieY + 0.3, 7.8);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
    }
}

// 绘制两节车厢之间的 3D 装甲折棚贯通风挡、对顶缓冲器与悬垂制动软管
function drawVestibuleCoupler(ctx, xLeft, xRight) {
    const P = ARMORED_TRAIN_PALETTE;
    const { railHalfGauge, zSkirt } = EAST_ARMORED_TRAIN_SPEC;
    const midX = (xLeft + xRight) * 0.5;
    const bx0 = xLeft - 0.8;
    const bx1 = xRight + 0.8;

    // 1. 车厢间隙下方投影
    drawTopQuad(ctx, xLeft - 0.5, xRight + 0.5, -10.5, 11.5, -0.6, 'rgba(3, 6, 11, 0.52)', null);

    // 2. 远/近两侧标准铁道对顶缓冲器（对齐钢轨位置 y3d = ±8.5）
    [-railHalfGauge, railHalfGauge].forEach((by3d) => {
        drawBox3D(ctx, xLeft - 0.6, xRight + 0.6, by3d - 1.4, by3d + 1.4, 11.2, 14.8, {
            topFill: '#334559',
            sideFill: '#1a2636',
            endFill: '#243447',
            shadow: false,
            highlight: false,
            lineWidth: 0.6,
        });
        const pTop = proj3D(midX, by3d + 1.4, 15.2);
        const pBot = proj3D(midX, by3d + 1.4, 10.8);
        ctx.strokeStyle = P.hiBevel;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(pTop.x, pTop.y);
        ctx.lineTo(pBot.x, pBot.y);
        ctx.stroke();
    });

    // 3. 中央封闭式重装甲折棚贯通风挡（3D 实体盒子：y3d ∈ [-8.8, +8.8], z ∈ [13.0, 39.5]）
    drawBox3D(ctx, bx0, bx1, -8.8, 8.8, 13.0, 39.5, {
        topFill: '#1d2939',
        sideFill: '#101824',
        endFill: '#162130',
        shadow: false,
        lineWidth: 0.8,
    });

    // 折棚连续褶皱肋条
    for (let gx = xLeft + 0.9; gx <= xRight - 0.7; gx += 2.1) {
        const pFar = proj3D(gx, -8.2, 39.5);
        const pCor = proj3D(gx, 8.8, 39.5);
        const pBot = proj3D(gx, 8.8, 13.5);
        ctx.strokeStyle = '#334459';
        ctx.lineWidth = 0.95;
        ctx.beginPath();
        ctx.moveTo(pFar.x, pFar.y);
        ctx.lineTo(pCor.x, pCor.y);
        ctx.stroke();
        ctx.strokeStyle = '#1e2c3e';
        ctx.lineWidth = 0.95;
        ctx.beginPath();
        ctx.moveTo(pCor.x, pCor.y);
        ctx.lineTo(pBot.x, pBot.y);
        ctx.stroke();
    }

    // 折棚两侧克制工业黄警戒立边
    drawSideQuad(ctx, xLeft - 0.5, xLeft + 0.7, 8.85, 16.0, 37.0, P.hazardYellow, null);
    drawSideQuad(ctx, xRight - 0.7, xRight + 0.5, 8.85, 16.0, 37.0, P.hazardYellow, null);

    // 4. 跨车厢悬垂空气制动软管
    const hL = proj3D(xLeft - 0.8, 10.6, zSkirt + 1.5);
    const hM = proj3D(midX, 11.4, zSkirt - 5.2);
    const hR = proj3D(xRight + 0.8, 10.6, zSkirt + 1.5);
    ctx.strokeStyle = '#090e17';
    ctx.lineWidth = 1.45;
    ctx.beginPath();
    ctx.moveTo(hL.x, hL.y);
    ctx.quadraticCurveTo(hM.x, hM.y, hR.x, hR.y);
    ctx.stroke();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(hL.x, hL.y - 0.8);
    ctx.quadraticCurveTo(hM.x, hM.y - 1.2, hR.x, hR.y - 0.8);
    ctx.stroke();
}

// =========================================================================
// 通用 BP-1 风格 3D 重装甲车厢本体：
//   - 车体严格 3D 建模：SW 端面 + SE 垂直装甲侧壁 + BP-1 顶部倒角斜肩 + 平坦装甲顶甲板
//   - Car 06 车头采用真实考据的苏联 BP-1 / TG16("Колун" 斧楔式) 装甲前导车头：
//     宽肩不缩窄、前倾大角度装甲风挡 + 顶铰重型防弹遮阳罩 + 苏联标志性顶置中央探照大灯
//     + 下部双装甲遮光头灯 + 全宽防撞缓冲梁 + 对轨双缓冲器 + SA-3 车钩 + 满宽 V 型排障犁
// =========================================================================
function getCarEndGeom(x, w, opts = {}) {
    const isHead = !!opts.isHead;
    const isTail = !!opts.isTail;
    const xL = isTail ? x + 4.4 : x;          // SW 尾端预留 4.4px 给端面缓冲器/车钩，严守 -510.9
    const xR = isHead ? x + w - 4.0 : x + w;  // NE 车头本体前端，预留 4.0px 给前缓冲器/车钩/排障犁，严守 +489.2
    return { xL, xR, isHead, isTail };
}

// 辅助绘制车头(NE)或车尾(SW)外端缓冲梁、对轨双圆盘缓冲器、SA-3 重型车钩与 BP-1 满宽 V 型排障犁
function drawEndBuffersAndCoupler(ctx, endX, dir) {
    const P = ARMORED_TRAIN_PALETTE;
    const { railHalfGauge } = EAST_ARMORED_TRAIN_SPEC;

    if (dir > 0) {
        // === NE 车头底部：真实苏联 BP-1 / TG16 全宽 V 型钢铁排障犁 (Путеочиститель) ===
        const plowRearX = endX - 10.5;
        const plowTipX = endX - 0.8;
        const plowTopZ = 10.6;
        const plowBotZ = 1.6;

        // 排障犁投射在枕木与双轨上的重阴影
        fillStrokePoly(ctx, [
            proj3D(plowRearX, -13.2, -0.5),
            proj3D(plowTipX + 1.0, 0, -0.5),
            proj3D(plowRearX, 13.2, -0.5),
            proj3D(plowRearX - 3.0, 13.2, -0.5),
            proj3D(plowRearX - 3.0, -13.2, -0.5),
        ], 'rgba(3, 6, 12, 0.62)', null);

        // 远侧（北）V 型斜犁翼
        fillStrokePoly(ctx, [
            proj3D(plowRearX, -13.2, plowTopZ),
            proj3D(plowTipX - 1.2, 0, plowTopZ),
            proj3D(plowTipX, 0, plowBotZ),
            proj3D(plowRearX + 1.2, -13.2, plowBotZ),
        ], '#1f2d3e', P.outline, 0.8);

        // 近侧（南 SE）V 型斜犁翼（带 4 道重型排障加强肋与底部亮钢切刃）
        fillStrokePoly(ctx, [
            proj3D(plowRearX, 13.2, plowTopZ),
            proj3D(plowTipX - 1.2, 0, plowTopZ),
            proj3D(plowTipX, 0, plowBotZ),
            proj3D(plowRearX + 1.2, 13.2, plowBotZ),
        ], '#162230', P.outline, 0.85);
        ctx.strokeStyle = '#3b4e63';
        ctx.lineWidth = 0.8;
        for (let k = 1; k <= 4; k++) {
            const t = k / 5;
            const pA = proj3D(plowRearX + t * (plowTipX - 1.2 - plowRearX), 13.2 * (1 - t), plowTopZ);
            const pB = proj3D(plowRearX + 1.2 + t * (plowTipX - plowRearX - 1.2), 13.2 * (1 - t), plowBotZ);
            ctx.beginPath();
            ctx.moveTo(pA.x, pA.y);
            ctx.lineTo(pB.x, pB.y);
            ctx.stroke();
        }
        const pTipTop = proj3D(plowTipX - 1.2, 0, plowTopZ);
        const pTipBot = proj3D(plowTipX, 0, plowBotZ);
        const pRearBot = proj3D(plowRearX + 1.2, 13.2, plowBotZ);
        ctx.strokeStyle = P.hiSpecular;
        ctx.lineWidth = 0.95;
        ctx.beginPath();
        ctx.moveTo(pTipTop.x, pTipTop.y);
        ctx.lineTo(pTipBot.x, pTipBot.y);
        ctx.lineTo(pRearBot.x, pRearBot.y);
        ctx.stroke();

        // === NE 车头：双侧对轨弹簧缓冲器（精准对准远近钢轨 y3d = ±8.5）与中央 SA-3 重型车钩 ===
        const bufBaseX = endX - 4.4;
        [-railHalfGauge, railHalfGauge].forEach((by3d) => {
            drawBox3D(ctx, bufBaseX, endX - 1.0, by3d - 1.7, by3d + 1.7, 10.6, 14.2, {
                topFill: '#3b4d61',
                sideFill: '#1a2636',
                endFill: '#243447',
                shadow: false,
                highlight: false,
                lineWidth: 0.65,
            });
            drawBox3D(ctx, endX - 1.3, endX - 0.1, by3d - 2.6, by3d + 2.6, 9.8, 15.0, {
                topFill: P.hiBevel,
                sideFill: '#2a3a4d',
                endFill: '#3a4d62',
                shadow: false,
                highlight: false,
                lineWidth: 0.6,
            });
        });
        drawBox3D(ctx, bufBaseX - 0.4, endX - 0.4, -2.3, 2.3, 10.2, 14.8, {
            topFill: '#4d6178',
            sideFill: '#1f2d3e',
            endFill: '#2c3d52',
            shadow: false,
            lineWidth: 0.7,
        });
        drawTopQuad(ctx, endX - 1.6, endX - 0.2, -1.5, 1.5, 14.85, P.hiSpecular, null);
    } else {
        // === SW 车尾：后防撞缓冲梁 + 对轨双缓冲器 + SA-3 自动车钩 ===
        const bufBaseX = endX + 4.4;
        [-railHalfGauge, railHalfGauge].forEach((by3d) => {
            drawBox3D(ctx, endX + 1.2, bufBaseX, by3d - 1.6, by3d + 1.6, 10.4, 14.0, {
                topFill: '#3b4d61',
                sideFill: '#1a2636',
                endFill: '#2a3b4e',
                shadow: false,
                highlight: false,
                lineWidth: 0.6,
            });
            drawBox3D(ctx, endX + 0.1, endX + 1.3, by3d - 2.5, by3d + 2.5, 9.6, 14.8, {
                topFill: P.hiBevel,
                sideFill: '#263648',
                endFill: '#5a7088',
                shadow: false,
                highlight: false,
                lineWidth: 0.6,
            });
        });
        drawBox3D(ctx, endX + 0.4, bufBaseX + 0.2, -2.2, 2.2, 10.0, 14.6, {
            topFill: '#4d6178',
            sideFill: '#1e2c3d',
            endFill: '#3b4e63',
            shadow: false,
            lineWidth: 0.7,
        });
        drawEndQuad(ctx, endX + 0.35, -1.4, 1.4, 11.2, 13.6, P.hiSpecular, null);
    }
}

// 绘制通用 3D BP-1 重装甲车厢本体（Car 01–05 标准平端重装甲车体；Car 06 前段无缝衔接 BP-1/TG16 宽肩斜甲车头）
function drawBaseArmoredHull(ctx, carIdx, x, w, opts = {}) {
    const P = ARMORED_TRAIN_PALETTE;
    const spec = EAST_ARMORED_TRAIN_SPEC;
    const { hullHalfW, roofHalfW, zSkirt, zEave, zRoof } = spec;
    const isHead = !!opts.isHead;
    const isTail = !!opts.isTail;
    const isThreeAxle = !!opts.isThreeAxle;
    const geom = getCarEndGeom(x, w, opts);
    const { xL, xR } = geom;

    // 1. 车身接地柔和投影（沿车底投落于道床与近侧枕木上，零 shadowBlur）
    drawTopQuad(ctx, xL - 1.5, xR + 1.5, -hullHalfW + 1.0, hullHalfW + 3.2, -1.0, 'rgba(3, 6, 11, 0.36)', null);
    drawTopQuad(ctx, xL + 0.5, xR - 0.5, -hullHalfW + 2.5, hullHalfW + 1.2, -0.8, 'rgba(3, 6, 11, 0.56)', null);

    // 2. 车头底部排障犁、对轨缓冲器与 SA-3 车钩（画于车头斜甲之下，自然承接车鼻）
    if (isHead) drawEndBuffersAndCoupler(ctx, x + w, 1);

    // 3. 双组 3D 重型转向架与钢轮（先画于车身裙板之下，裙板自然遮盖上部轮缘）
    drawBogieAssembly(ctx, x + 31.0, isThreeAxle);
    drawBogieAssembly(ctx, x + w - 31.0, isThreeAxle);

    // Car 06 车头关键分段 X 坐标（真实 TG16 "Колун" / BP-1 斧楔宽肩斜甲车头几何）：
    //   侧壁全长保持严格平行于铁轨的平面 y3d = ±hullHalfW（noseCornerInset = 0，彻底消除车头下裙斜歪与前后不平行！）
    //   前额后倾大角度装甲风挡斜面（xRoofR = xR - 21.5 -> xBeltR = xR - 4.2, z = 45.5 -> 25.5）
    const xRoofR = isHead ? (xR - 21.5) : xR;
    const xEaveR = isHead ? (xR - 18.5) : xR;
    const xBeltR = isHead ? (xR - 4.2)  : xR;
    const zNoseBelt = 25.5;
    const noseCornerInset = 0.0;

    // (A) SW 暴露短端面 (x = xL，朝屏幕左下，Car 01 车尾与每节车厢左端壁完整可见！)
    const swEndPts = [
        proj3D(xL, -hullHalfW, zSkirt),
        proj3D(xL, -hullHalfW, zEave),
        proj3D(xL, -roofHalfW, zRoof),
        proj3D(xL,  roofHalfW, zRoof),
        proj3D(xL,  hullHalfW, zEave),
        proj3D(xL,  hullHalfW, zSkirt),
    ];

    // (B) SE 垂直装甲侧壁 (y3d = +hullHalfW，z = zSkirt..zEave)
    const seSidePts = isHead
        ? [
            proj3D(xL, hullHalfW, zEave),
            proj3D(xEaveR, hullHalfW, zEave),
            proj3D(xBeltR, hullHalfW - noseCornerInset, zNoseBelt),
            proj3D(xR, hullHalfW - noseCornerInset, zSkirt),
            proj3D(xL, hullHalfW, zSkirt),
        ]
        : sideQuadPts(xL, xR, hullHalfW, zSkirt, zEave);

    // (C) 近侧 BP-1 顶部倒角斜肩
    const nearShoulderPts = [
        proj3D(xL, roofHalfW, zRoof),
        proj3D(xRoofR, roofHalfW, zRoof),
        proj3D(xEaveR, hullHalfW, zEave),
        proj3D(xL, hullHalfW, zEave),
    ];

    // (D) 远侧 BP-1 顶部倒角斜肩
    const farShoulderPts = [
        proj3D(xL, -hullHalfW, zEave),
        proj3D(xEaveR, -hullHalfW, zEave),
        proj3D(xRoofR, -roofHalfW, zRoof),
        proj3D(xL, -roofHalfW, zRoof),
    ];

    // (E) 车顶平坦重装甲主甲板
    const roofDeckPts = topQuadPts(xL, xRoofR, -roofHalfW, roofHalfW, zRoof);

    // (F) Car 06 专属 3D 车头多面体斜甲（TG16 "Колун" 大倾角前风挡斜面 + 颊面 + 下鼻唇）
    const noseWindshieldPts = isHead ? [
        proj3D(xRoofR, -roofHalfW, zRoof),
        proj3D(xBeltR, -(hullHalfW - noseCornerInset), zNoseBelt),
        proj3D(xBeltR,  (hullHalfW - noseCornerInset), zNoseBelt),
        proj3D(xRoofR,  roofHalfW, zRoof),
    ] : null;
    const noseCheekNearPts = isHead ? [
        proj3D(xRoofR, roofHalfW, zRoof),
        proj3D(xBeltR, hullHalfW - noseCornerInset, zNoseBelt),
        proj3D(xEaveR, hullHalfW, zEave),
    ] : null;
    const noseCheekFarPts = isHead ? [
        proj3D(xRoofR, -roofHalfW, zRoof),
        proj3D(xEaveR, -hullHalfW, zEave),
        proj3D(xBeltR, -(hullHalfW - noseCornerInset), zNoseBelt),
    ] : null;
    const noseLowerGlacisPts = isHead ? [
        proj3D(xBeltR, -(hullHalfW - noseCornerInset), zNoseBelt),
        proj3D(xR,     -(hullHalfW - noseCornerInset), zSkirt),
        proj3D(xR,      (hullHalfW - noseCornerInset), zSkirt),
        proj3D(xBeltR,  (hullHalfW - noseCornerInset), zNoseBelt),
    ] : null;

    // 4. 填涂各 3D 平面的统一光照蓝灰装甲底色（顶最亮 > 斜肩/斜风挡次亮 > SW 端面中暗 > SE 侧壁最暗）
    const pSwTop = proj3D(xL, 0, zRoof);
    const pSwBot = proj3D(xL, 0, zSkirt);
    const swGrad = ctx.createLinearGradient(pSwTop.x, pSwTop.y, pSwBot.x, pSwBot.y);
    swGrad.addColorStop(0.0, '#2a3e54');
    swGrad.addColorStop(0.55, '#1e3044');
    swGrad.addColorStop(1.0, '#121e2d');
    fillStrokePoly(ctx, swEndPts, swGrad, null);

    const pRoofFar = proj3D(xL, -roofHalfW, zRoof);
    const pRoofNear = proj3D(xL, roofHalfW, zRoof);
    const roofGrad = ctx.createLinearGradient(pRoofFar.x, pRoofFar.y, pRoofNear.x, pRoofNear.y);
    roofGrad.addColorStop(0.00, P.armorSlopeLit); // #3a4e64
    roofGrad.addColorStop(0.28, P.armorRoof);     // #2b3d52
    roofGrad.addColorStop(0.76, P.armorHull);     // #243b53
    roofGrad.addColorStop(1.00, '#1f3348');
    fillStrokePoly(ctx, farShoulderPts, '#3c5268', null);
    fillStrokePoly(ctx, roofDeckPts, roofGrad, null);
    fillStrokePoly(ctx, nearShoulderPts, '#2f455c', null);

    const pSideTop = proj3D(xL, hullHalfW, zEave);
    const pSideBot = proj3D(xL, hullHalfW, zSkirt);
    const sideGrad = ctx.createLinearGradient(pSideTop.x, pSideTop.y, pSideBot.x, pSideBot.y);
    sideGrad.addColorStop(0.00, '#22354a');
    sideGrad.addColorStop(0.68, '#172638');
    sideGrad.addColorStop(0.84, '#111d2c');
    sideGrad.addColorStop(1.00, '#0c1522');
    fillStrokePoly(ctx, seSidePts, sideGrad, null);

    if (isHead) {
        fillStrokePoly(ctx, noseCheekFarPts, '#2c4157', null);
        const pNwTop = proj3D(xRoofR, 0, zRoof);
        const pNwBot = proj3D(xBeltR, 0, zNoseBelt);
        const nwGrad = ctx.createLinearGradient(pNwTop.x, pNwTop.y, pNwBot.x, pNwBot.y);
        nwGrad.addColorStop(0.0, '#364d64');
        nwGrad.addColorStop(0.6, '#273c52');
        nwGrad.addColorStop(1.0, '#1d2f43');
        fillStrokePoly(ctx, noseWindshieldPts, nwGrad, null);
        fillStrokePoly(ctx, noseCheekNearPts, '#223549', null);
        fillStrokePoly(ctx, noseLowerGlacisPts, '#1b2b3d', null);
    }

    // 5. 整车外轮廓裁剪：严格使用真实凸包外轮廓，确保南北两侧外缘（-33.37°）与前后端横边（+56.63°）100% 平行于铁轨与枕木
    const fullHullOutline = isHead
        ? [
            proj3D(xL, -hullHalfW, zSkirt),
            proj3D(xL, -hullHalfW, zEave),
            proj3D(xEaveR, -hullHalfW, zEave),
            proj3D(xBeltR, -hullHalfW, zNoseBelt),
            proj3D(xR, -hullHalfW, zSkirt),
            proj3D(xR,  hullHalfW, zSkirt),
            proj3D(xL,  hullHalfW, zSkirt),
        ]
        : [
            proj3D(xL, -hullHalfW, zSkirt),
            proj3D(xL, -hullHalfW, zEave),
            proj3D(xR, -hullHalfW, zEave),
            proj3D(xR, -roofHalfW, zRoof),
            proj3D(xR,  roofHalfW, zRoof),
            proj3D(xR,  hullHalfW, zEave),
            proj3D(xR,  hullHalfW, zSkirt),
            proj3D(xL,  hullHalfW, zSkirt),
        ];

    ctx.save();
    tracePoly(ctx, fullHullOutline);
    ctx.clip();

    // 5A. 蓝灰 + 墨绿灰折角迷彩斑块（保持既定蓝灰配色体系）
    const patchColors = [P.camoOliveDark, P.camoOliveMid, P.camoOliveLight, P.camoCharcoal];
    const patchCount = 7;
    for (let pi = 0; pi < patchCount; pi++) {
        const seed = carIdx * 37.3 + pi * 13.7;
        const px3 = xL + 10 + (pi + 0.25 + trainHash(seed) * 0.5) * ((xR - xL - 20) / patchCount);
        const onSide = pi % 2 === 1;
        const pCenter = onSide
            ? proj3D(px3, hullHalfW, zSkirt + 6 + trainHash(seed + 1.9) * (zEave - zSkirt - 10))
            : proj3D(px3, -roofHalfW + 3 + trainHash(seed + 1.9) * (roofHalfW * 2 - 4), zRoof);
        const rx = 12 + trainHash(seed + 3.1) * 13;
        const ry = onSide ? (4.8 + trainHash(seed + 4.7) * 4.5) : (6.2 + trainHash(seed + 4.7) * 5.8);
        const rot = (trainHash(seed + 6.3) - 0.5) * 0.7;
        ctx.fillStyle = patchColors[(carIdx + pi) % patchColors.length];
        ctx.globalAlpha = 0.64;
        ctx.beginPath();
        for (let vi = 0; vi < 6; vi++) {
            const ang = (vi / 6) * Math.PI * 2 + rot;
            const rr = 0.78 + trainHash(seed + vi * 2.3) * 0.40;
            const vx = pCenter.x + Math.cos(ang) * rx * rr;
            const vy = pCenter.y + Math.sin(ang) * ry * rr;
            if (vi === 0) ctx.moveTo(vx, vy);
            else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        ctx.fill();
    }
    ctx.globalAlpha = 1.0;

    // 侧壁统一背光压暗罩层 + 下裙加强折带
    fillStrokePoly(ctx, seSidePts, 'rgba(6, 12, 22, 0.28)', null);
    drawSideQuad(ctx, xL, xR, hullHalfW, zSkirt, zSkirt + 4.8, 'rgba(7, 13, 22, 0.42)', null);
    fillStrokePoly(ctx, swEndPts, 'rgba(9, 16, 26, 0.20)', null);

    // 5B. 清晰 3D 结构折棱高光线
    ctx.strokeStyle = 'rgba(159, 179, 200, 0.56)';
    ctx.lineWidth = 0.85;
    const strokeSeg = (a, b) => {
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
    };
    strokeSeg(proj3D(xL, roofHalfW, zRoof), proj3D(xRoofR, roofHalfW, zRoof));
    strokeSeg(proj3D(xL, -roofHalfW, zRoof), proj3D(xRoofR, -roofHalfW, zRoof));
    strokeSeg(proj3D(xL, hullHalfW, zEave), proj3D(xEaveR, hullHalfW, zEave));
    strokeSeg(proj3D(xL, hullHalfW, zEave), proj3D(xL, hullHalfW, zSkirt));
    strokeSeg(proj3D(xL, roofHalfW, zRoof), proj3D(xL, hullHalfW, zEave));
    strokeSeg(proj3D(xL, -roofHalfW, zRoof), proj3D(xL, -hullHalfW, zEave));
    // SW 端与 NE 端车顶横折棱（严格平行 +56.63°，与铁轨枕木及车头前横棱一致）
    strokeSeg(proj3D(xL, -roofHalfW, zRoof), proj3D(xL, roofHalfW, zRoof));
    if (!isHead) {
        strokeSeg(proj3D(xR, -roofHalfW, zRoof), proj3D(xR, roofHalfW, zRoof));
        strokeSeg(proj3D(xR, roofHalfW, zRoof), proj3D(xR, hullHalfW, zEave));
    }

    ctx.strokeStyle = 'rgba(6, 10, 18, 0.78)';
    ctx.lineWidth = 0.8;
    strokeSeg(proj3D(xL, hullHalfW, zSkirt + 4.8), proj3D(isHead ? xR - 1.3 : xR, hullHalfW, zSkirt + 4.8));

    // 5C. 3D 连续装甲分块焊缝（沿车顶 -> 折过近斜肩 -> 垂直沿 SE 侧壁直下裙板）
    const seamEndX = isHead ? (xRoofR - 6) : (xR - 18);
    for (let sx = xL + 28; sx <= seamEndX; sx += 32) {
        const p0 = proj3D(sx, -roofHalfW, zRoof);
        const p1 = proj3D(sx,  roofHalfW, zRoof);
        const p2 = proj3D(sx,  hullHalfW, zEave);
        const p3 = proj3D(sx,  hullHalfW, zSkirt);
        ctx.strokeStyle = 'rgba(7, 12, 20, 0.62)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.lineTo(p3.x, p3.y);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(134, 155, 180, 0.18)';
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        ctx.moveTo(p0.x + 0.8, p0.y);
        ctx.lineTo(p1.x + 0.8, p1.y);
        ctx.lineTo(p2.x + 0.8, p2.y);
        ctx.lineTo(p3.x + 0.8, p3.y);
        ctx.stroke();
    }

    // 5D. 标志性 BP-1 装甲铆钉排
    const rivetEnd = isHead ? (xRoofR - 3) : (xR - 5);
    for (let rx = xL + 6; rx <= rivetEnd; rx += 10.5) {
        [
            proj3D(rx, -roofHalfW + 1.2, zRoof),
            proj3D(rx, hullHalfW, zEave - 1.2),
            proj3D(rx, hullHalfW, zSkirt + 2.8),
        ].forEach((rp) => {
            ctx.fillStyle = P.rivetDark;
            ctx.fillRect(rp.x + 0.3, rp.y + 0.3, 0.95, 0.95);
            ctx.fillStyle = P.rivetLit;
            ctx.fillRect(rp.x, rp.y, 0.9, 0.9);
        });
    }

    // 5E. 老装备克制锈迹与油渍
    for (let wi = 0; wi < 5; wi++) {
        const s = carIdx * 71.1 + wi * 19.3;
        const wx3 = xL + 14 + trainHash(s) * (Math.max(40, xRoofR - xL - 28));
        const onSide = wi >= 3;
        const wp = onSide
            ? proj3D(wx3, hullHalfW, zSkirt + 5 + trainHash(s + 2.1) * 24)
            : proj3D(wx3, -roofHalfW + 4 + trainHash(s + 2.1) * (roofHalfW * 2 - 8), zRoof);
        ctx.fillStyle = (wi % 3 === 0) ? P.rustDark : ((wi % 3 === 1) ? P.rustLight : P.oilGrime);
        ctx.beginPath();
        ctx.ellipse(wp.x, wp.y, onSide ? 2.2 : 5.5, onSide ? 2.8 : 2.1, 0, 0, Math.PI * 2);
        ctx.fill();
    }

    // 5F. Car 06 车头多面体结构折棱亮线 + 下鼻唇黄黑防撞警戒条
    if (isHead) {
        ctx.strokeStyle = P.hiSteel;
        ctx.lineWidth = 0.95;
        strokeSeg(proj3D(xRoofR, -roofHalfW, zRoof), proj3D(xRoofR, roofHalfW, zRoof));
        strokeSeg(proj3D(xBeltR, -(hullHalfW - noseCornerInset), zNoseBelt), proj3D(xBeltR, hullHalfW - noseCornerInset, zNoseBelt));
        strokeSeg(proj3D(xRoofR, roofHalfW, zRoof), proj3D(xBeltR, hullHalfW - noseCornerInset, zNoseBelt));
        strokeSeg(proj3D(xBeltR, hullHalfW - noseCornerInset, zNoseBelt), proj3D(xR, hullHalfW - noseCornerInset, zSkirt));
        for (let hy = -12.0; hy <= 10.5; hy += 3.8) {
            fillStrokePoly(ctx, [
                proj3D(xR - 1.2, hy, zSkirt + 3.8),
                proj3D(xR - 1.2, hy + 1.9, zSkirt + 3.8),
                proj3D(xR - 0.1, hy + 1.9, zSkirt + 0.5),
                proj3D(xR - 0.1, hy, zSkirt + 0.5),
            ], P.hazardYellow, null);
        }
    }

    ctx.restore(); // end hull clip

    // 6. 整车清晰暗钢外轮廓线
    tracePoly(ctx, fullHullOutline);
    ctx.strokeStyle = P.outline;
    ctx.lineWidth = 1.25;
    ctx.stroke();

    // 7. Car 01 SW 尾端装甲贯通门与对轨尾缓冲器/SA-3 车钩
    if (isTail) {
        drawEndQuad(ctx, xL - 0.1, -4.6, 4.6, zSkirt + 3.5, zEave - 3.5, '#192636', P.outline, 0.75);
        drawEndQuad(ctx, xL - 0.15, -3.4, 3.4, zSkirt + 5.0, zEave - 5.0, '#24364a', null);
        drawEndQuad(ctx, xL - 0.2, -2.2, 2.2, zEave - 11.5, zEave - 6.8, P.glassDeep, P.outline, 0.55);
        drawEndBuffersAndCoupler(ctx, x, -1);
    }

    // 8. SE 侧壁端部攀爬钢梯（严格沿世界垂直轴向上！）
    const ladderX = isHead ? (x + 7.5) : (x + w - 13.5);
    ctx.strokeStyle = P.hiBevel;
    ctx.lineWidth = 0.8;
    [ladderX, ladderX + 3.8].forEach((lx) => {
        const pTop = proj3D(lx, hullHalfW + 0.2, zEave - 1.0);
        const pBot = proj3D(lx, hullHalfW + 0.2, zSkirt - 2.5);
        ctx.beginPath();
        ctx.moveTo(pTop.x, pTop.y);
        ctx.lineTo(pBot.x, pBot.y);
        ctx.stroke();
    });
    for (let lz = zSkirt + 1.0; lz <= zEave - 4.0; lz += 6.2) {
        const pL = proj3D(ladderX, hullHalfW + 0.2, lz);
        const pR = proj3D(ladderX + 3.8, hullHalfW + 0.2, lz);
        ctx.beginPath();
        ctx.moveTo(pL.x, pL.y);
        ctx.lineTo(pR.x, pR.y);
        ctx.stroke();
    }

    // 车顶远侧安全扶手杆
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.46)';
    ctx.lineWidth = 0.7;
    const railStart = xL + 9;
    const railEnd = xRoofR - 9;
    [
        [railStart, railStart + 18],
        [railEnd - 18, railEnd],
    ].forEach(([a, b]) => {
        const pA = proj3D(a, -roofHalfW + 1.2, zRoof + 1.2);
        const pB = proj3D(b, -roofHalfW + 1.2, zRoof + 1.2);
        ctx.beginPath();
        ctx.moveTo(pA.x, pA.y);
        ctx.lineTo(pB.x, pB.y);
        ctx.stroke();
    });

    return geom;
}

// =========================================================================
// 统一 3D 辅助组件（全部基于 proj3D，绝无平面拼接或透视错位）：
// =========================================================================
function drawRoofHatch3D(ctx, cx, cy3d, w, d, zBase, hasHandle = true) {
    const P = ARMORED_TRAIN_PALETTE;
    const h = 2.8;
    drawBox3D(ctx, cx - w * 0.5, cx + w * 0.5, cy3d - d * 0.5, cy3d + d * 0.5, zBase, zBase + h, {
        topFill: P.armorRoof,
        sideFill: P.armorDark,
        endFill: '#1d2c3e',
        lineWidth: 0.75,
    });
    drawTopQuad(ctx, cx - w * 0.5 - 0.4, cx - w * 0.5 + 0.9, cy3d - d * 0.30, cy3d - d * 0.14, zBase + h + 0.2, P.hiBevel, null);
    drawTopQuad(ctx, cx - w * 0.5 - 0.4, cx - w * 0.5 + 0.9, cy3d + d * 0.14, cy3d + d * 0.30, zBase + h + 0.2, P.hiBevel, null);
    if (hasHandle) {
        drawTopQuad(ctx, cx + w * 0.20, cx + w * 0.32, cy3d - 1.5, cy3d + 1.5, zBase + h + 0.2, P.hiSpecular, P.outline, 0.5);
    }
}

function drawTopLouvers3D(ctx, x0, y0, w, d, z, step = 2.6) {
    const P = ARMORED_TRAIN_PALETTE;
    drawTopQuad(ctx, x0, x0 + w, y0, y0 + d, z, '#0b121b', P.outline, 0.7);
    for (let lx = x0 + 1.7; lx < x0 + w - 1.1; lx += step) {
        drawTopQuad(ctx, lx, lx + 1.05, y0 + 0.9, y0 + d - 0.9, z + 0.1, '#334457', null);
        drawTopQuad(ctx, lx, lx + 0.45, y0 + 0.9, y0 + d - 0.9, z + 0.15, 'rgba(159, 179, 200, 0.28)', null);
    }
}

function drawSideLouvers3D(ctx, x0, w, y3d, z0, hZ, step = 3.8) {
    const P = ARMORED_TRAIN_PALETTE;
    drawSideQuad(ctx, x0, x0 + w, y3d, z0, z0 + hZ, '#0a111a', P.outline, 0.7);
    for (let lz = z0 + 2.2; lz < z0 + hZ - 1.4; lz += step) {
        drawSideQuad(ctx, x0 + 1.0, x0 + w - 1.0, y3d + 0.05, lz, lz + 1.6, '#33465a', null);
        drawSideQuad(ctx, x0 + 1.0, x0 + w - 1.0, y3d + 0.08, lz + 1.0, lz + 1.6, 'rgba(159, 179, 200, 0.30)', null);
    }
}

function drawRoofAcUnit3D(ctx, x0, y0, w, d, zBase) {
    const P = ARMORED_TRAIN_PALETTE;
    const h = 5.4;
    const zTop = zBase + h;
    drawBox3D(ctx, x0, x0 + w, y0, y0 + d, zBase, zTop, {
        topFill: '#31455a',
        sideFill: '#172332',
        endFill: '#213245',
        lineWidth: 0.75,
    });
    const r = Math.min(w, d) * 0.34;
    const fanCount = w > d * 1.5 ? 2 : 1;
    for (let i = 0; i < fanCount; i++) {
        const fx3 = fanCount === 1 ? (x0 + w * 0.5) : (x0 + w * (i === 0 ? 0.31 : 0.69));
        const fy3 = y0 + d * 0.5;
        const fp = proj3D(fx3, fy3, zTop);
        ctx.fillStyle = '#0e1622';
        ctx.beginPath();
        ctx.arc(fp.x, fp.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#52657a';
        ctx.lineWidth = 0.65;
        ctx.stroke();
        ctx.strokeStyle = '#334457';
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        ctx.moveTo(fp.x - r * 0.72, fp.y);
        ctx.lineTo(fp.x + r * 0.72, fp.y);
        ctx.moveTo(fp.x, fp.y - r * 0.72);
        ctx.lineTo(fp.x, fp.y + r * 0.72);
        ctx.stroke();
    }
}

function drawSideArmoredDoor3D(ctx, x0, w, y3d, zBot, zTop, opts = {}) {
    const P = ARMORED_TRAIN_PALETTE;
    const isDouble = !!opts.isDouble;
    const hasWindow = opts.hasWindow !== false;
    const hasStep = opts.hasStep !== false;
    const panelColor = opts.panelColor || '#223448';

    drawSideQuad(ctx, x0, x0 + w, y3d, zBot, zTop, '#141f2e', P.outline, 0.75);
    drawSideQuad(ctx, x0 + 0.9, x0 + w - 0.9, y3d + 0.05, zBot + 1.4, zTop - 1.4, panelColor, null);

    if (isDouble) {
        drawSideQuad(ctx, x0 + w * 0.5 - 0.4, x0 + w * 0.5 + 0.4, y3d + 0.08, zBot + 1.0, zTop - 1.0, '#090e17', null);
    }
    if (hasWindow) {
        const wz0 = zBot + (zTop - zBot) * 0.46;
        const wz1 = zTop - 3.6;
        if (isDouble) {
            const subW = (w - 5.0) * 0.5;
            [x0 + 1.8, x0 + w * 0.5 + 0.7].forEach((gx) => {
                drawSideQuad(ctx, gx, gx + subW, y3d + 0.08, wz0, wz1, P.glassDeep, null);
                drawSideQuad(ctx, gx + 0.4, gx + subW - 0.4, y3d + 0.1, wz1 - 2.6, wz1 - 0.6, 'rgba(125, 211, 252, 0.36)', null);
            });
        } else {
            drawSideQuad(ctx, x0 + 2.0, x0 + w - 2.0, y3d + 0.08, wz0, wz1, P.glassDeep, null);
            drawSideQuad(ctx, x0 + 2.5, x0 + w - 2.5, y3d + 0.1, wz1 - 2.6, wz1 - 0.6, 'rgba(125, 211, 252, 0.36)', null);
        }
    }
    const hx = isDouble ? (x0 + w * 0.5 - 1.4) : (x0 + w - 2.4);
    drawSideQuad(ctx, hx, hx + 0.9, y3d + 0.1, zBot + 9.0, zBot + 15.0, P.hiSpecular, null);
    if (hasStep) {
        drawSideQuad(ctx, x0 + 1.0, x0 + w - 1.0, y3d + 0.2, zBot - 3.2, zBot, '#3e5266', P.outline, 0.55);
    }
}

function drawCarStencil3D(ctx, text, x3, y3d, z3) {
    const p = proj3D(x3, y3d, z3);
    ctx.save();
    ctx.font = 'bold 5.2px monospace';
    ctx.fillStyle = ARMORED_TRAIN_PALETTE.stencil;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, p.x, p.y);
    ctx.restore();
}

// =========================================================================
// 六节车厢专属静态 3D 上层结构 + SE 侧立面细节（100% 基于 proj3D，与列车关内构严格对应）
// =========================================================================

// --- CAR 01: 客舱（PASSENGER COACH，SW 尾端，x = -509.0 .. -349.0）---
function drawCar01PassengerCoachStatic(ctx, x, w) {
    const P = ARMORED_TRAIN_PALETTE;
    const { hullHalfW, zSkirt, zEave, zRoof } = EAST_ARMORED_TRAIN_SPEC;
    const xL = x + 4.4;

    // 1. SW 暴露尾端双红尾灯罩（位于车尾端面 x = xL 左右对称，动态层叠加呼吸红光）
    [-8.6, 8.6].forEach((ly3d) => {
        drawEndQuad(ctx, xL - 0.2, ly3d - 1.7, ly3d + 1.7, 21.0, 26.8, '#1b2738', P.outline, 0.65);
        drawEndQuad(ctx, xL - 0.25, ly3d - 1.1, ly3d + 1.1, 22.0, 25.8, '#991b1b', null);
    });

    // 2. SE 侧立面：尾端卫生间磨砂小气窗
    drawSideQuad(ctx, x + 13.5, x + 20.5, hullHalfW + 0.05, 24.0, 34.5, '#141e2c', P.outline, 0.65);
    drawSideQuad(ctx, x + 14.5, x + 19.5, hullHalfW + 0.08, 25.5, 33.0, '#1e2f42', null);
    drawSideQuad(ctx, x + 15.0, x + 18.8, hullHalfW + 0.10, 30.2, 32.4, 'rgba(203, 213, 225, 0.36)', null);

    // 3. SE 侧立面：后侧乘务/登车装甲门
    drawSideArmoredDoor3D(ctx, x + 23.0, 9.4, hullHalfW + 0.05, zSkirt + 1.5, zEave - 3.0, {
        isDouble: false, hasWindow: true, hasStep: true,
    });

    // 4. SE 侧立面：成排 6 扇带护框防弹客运车窗（精确平行四边形透视，一眼可辨）
    for (let wi = 0; wi < 6; wi++) {
        const wx = x + 36.5 + wi * 16.4;
        const winW = 11.4;
        drawSideQuad(ctx, wx, wx + winW, hullHalfW + 0.05, 22.0, 35.8, '#131d2b', P.outline, 0.7);
        drawSideQuad(ctx, wx + 1.0, wx + winW - 1.0, hullHalfW + 0.08, 23.6, 34.2, P.glassDeep, null);
        drawSideQuad(ctx, wx + 1.5, wx + winW - 2.0, hullHalfW + 0.10, 31.2, 33.6, 'rgba(148, 197, 232, 0.38)', null);
        drawSideQuad(ctx, wx - 0.2, wx + winW + 0.2, hullHalfW + 0.12, 20.6, 22.0, 'rgba(134, 155, 180, 0.45)', null);
    }

    // 5. SE 侧立面：前侧双开宽客运登车门
    drawSideArmoredDoor3D(ctx, x + w - 22.5, 12.6, hullHalfW + 0.05, zSkirt + 1.5, zEave - 2.8, {
        isDouble: true, hasWindow: true, hasStep: true,
    });

    // 6. 车顶客舱基础设施（统一 3D 实体）：
    //    (a) 车尾重型供水箱 + 3 道加固钢箍 + 注水口盖
    drawBox3D(ctx, x + 16.0, x + 44.0, -5.6, 5.6, zRoof, zRoof + 6.6, {
        topFill: '#3b5167',
        sideFill: '#182534',
        endFill: '#243548',
        lineWidth: 0.75,
    });
    [x + 22.5, x + 30.0, x + 37.5].forEach((bx) => {
        drawSideQuad(ctx, bx - 0.8, bx + 0.8, 5.65, zRoof, zRoof + 6.6, '#121b27', null);
        drawTopQuad(ctx, bx - 0.8, bx + 0.8, -5.6, 5.6, zRoof + 6.65, '#192636', null);
        drawTopQuad(ctx, bx - 0.35, bx + 0.35, -4.6, 4.6, zRoof + 6.70, P.hiBevel, null);
    });
    drawCylinder3D(ctx, x + 26.2, 0, 1.9, zRoof + 6.6, zRoof + 8.0, {
        topFill: '#627d98',
        shadow: false,
        lineWidth: 0.55,
    });

    //    (b) 两组 3D 车顶空调机组
    drawRoofAcUnit3D(ctx, x + 56.0, -6.1, 24.0, 12.2, zRoof);
    drawRoofAcUnit3D(ctx, x + 98.0, -6.1, 24.0, 12.2, zRoof);

    //    (c) 3 处 3D 圆柱换气帽 + 前端检修口
    [x + 50.0, x + 89.0, x + 130.0].forEach((vx) => {
        const res = drawCylinder3D(ctx, vx, 0, 2.6, zRoof, zRoof + 3.2, {
            topFill: '#3b4e63',
            lineWidth: 0.65,
        });
        ctx.fillStyle = P.hiSpecular;
        ctx.beginPath();
        ctx.arc(res.top.x - 0.6, res.top.y - 0.6, 0.7, 0, Math.PI * 2);
        ctx.fill();
    });
    drawRoofHatch3D(ctx, x + 144.0, 0, 11.0, 11.2, zRoof, true);

    drawCarStencil3D(ctx, '01', x + 13.5, hullHalfW + 0.12, 14.5);
}

// --- CAR 02: 餐车（DINING & BISTRO CAR，x = -341.8 .. -181.8）---
function drawCar02DiningBistroStatic(ctx, x, w) {
    const P = ARMORED_TRAIN_PALETTE;
    const { hullHalfW, zSkirt, zEave, zRoof } = EAST_ARMORED_TRAIN_SPEC;

    // 1. SE 侧立面：左侧厨房冷链重型补给装卸门（双锁杆 + 警示边）
    const supX = x + 10.5;
    const supW = 16.5;
    drawSideQuad(ctx, supX, supX + supW, hullHalfW + 0.05, zSkirt + 1.5, zEave - 3.0, '#182433', P.outline, 0.8);
    drawSideQuad(ctx, supX + 0.9, supX + supW - 0.9, hullHalfW + 0.08, zSkirt + 2.8, zEave - 4.3, '#26384c', null);
    drawSideQuad(ctx, supX + supW * 0.5 - 0.4, supX + supW * 0.5 + 0.4, hullHalfW + 0.10, zSkirt + 2.2, zEave - 3.8, '#090e17', null);
    drawSideQuad(ctx, supX + supW * 0.5 - 2.6, supX + supW * 0.5 - 1.6, hullHalfW + 0.12, zSkirt + 3.6, zEave - 5.2, P.hiSpecular, null);
    drawSideQuad(ctx, supX + supW * 0.5 + 1.6, supX + supW * 0.5 + 2.6, hullHalfW + 0.12, zSkirt + 3.6, zEave - 5.2, P.hiSpecular, null);
    drawSideQuad(ctx, supX + 1.1, supX + 2.5, hullHalfW + 0.11, zSkirt + 3.8, zEave - 5.4, P.hazardYellow, null);
    drawSideQuad(ctx, supX + supW - 2.5, supX + supW - 1.1, hullHalfW + 0.11, zSkirt + 3.8, zEave - 5.4, P.hazardYellow, null);

    // 2. SE 侧立面：厨房侧面强排百叶通风/排烟口
    drawSideLouvers3D(ctx, x + 29.0, 9.6, hullHalfW + 0.06, 20.5, 15.5, 3.6);
    drawSideQuad(ctx, x + 29.5, x + 38.1, hullHalfW + 0.08, 36.2, 38.8, 'rgba(12, 16, 22, 0.36)', null);

    // 3. SE 侧立面：吧台区辅助餐窗（1 扇）
    const barX = x + 40.5;
    drawSideQuad(ctx, barX, barX + 11.6, hullHalfW + 0.05, 22.0, 35.8, '#141e2c', P.outline, 0.7);
    drawSideQuad(ctx, barX + 1.0, barX + 10.6, hullHalfW + 0.08, 23.6, 34.2, P.glassDeep, null);
    drawSideQuad(ctx, barX + 1.5, barX + 8.5, hullHalfW + 0.10, 29.0, 32.6, 'rgba(251, 191, 36, 0.40)', null);

    // 4. SE 侧立面：用餐区 4 扇加宽卡座观景餐窗（细中梃 + 暖金窗台）
    for (let wi = 0; wi < 4; wi++) {
        const wx = x + 58.0 + wi * 20.4;
        const winW = 15.4;
        drawSideQuad(ctx, wx, wx + winW, hullHalfW + 0.05, 21.5, 36.2, '#162231', P.outline, 0.75);
        drawSideQuad(ctx, wx + 1.1, wx + winW - 1.1, hullHalfW + 0.08, 23.2, 34.6, P.glassDeep, null);
        drawSideQuad(ctx, wx + 1.7, wx + winW - 2.3, hullHalfW + 0.10, 28.4, 32.6, 'rgba(251, 191, 36, 0.44)', null);
        drawSideQuad(ctx, wx + winW * 0.5 - 0.45, wx + winW * 0.5 + 0.45, hullHalfW + 0.12, 22.6, 35.2, '#243548', null);
        drawSideQuad(ctx, wx - 0.2, wx + winW + 0.2, hullHalfW + 0.12, 19.8, 21.4, 'rgba(217, 179, 98, 0.48)', null);
    }

    // 餐车侧壁克制暖金腰线
    drawSideQuad(ctx, x + 40.5, x + 138.0, hullHalfW + 0.09, 17.6, 19.2, 'rgba(202, 162, 86, 0.38)', null);

    // 5. SE 侧立面：右端乘客登车装甲门
    drawSideArmoredDoor3D(ctx, x + w - 19.5, 11.4, hullHalfW + 0.05, zSkirt + 1.5, zEave - 3.0, {
        isDouble: false, hasWindow: true, hasStep: true,
    });

    // 6. 车顶厨房 3D 排烟罩、双立式不锈钢排烟筒、冷机百叶与空调：
    drawRoofHatch3D(ctx, x + 18.5, 0, 12.0, 12.6, zRoof, true);

    const hoodX0 = x + 30.0;
    const hoodX1 = x + 55.0;
    const hoodZTop = zRoof + 8.0;
    drawBox3D(ctx, hoodX0, hoodX1, -7.2, 7.2, zRoof, hoodZTop, {
        topFill: '#2d4156',
        sideFill: '#172332',
        endFill: '#213245',
        lineWidth: 0.8,
    });
    drawSideLouvers3D(ctx, hoodX0 + 3.0, 11.5, 7.25, zRoof + 1.4, 5.2, 2.4);
    drawTopLouvers3D(ctx, hoodX0 + 2.4, -5.6, 11.4, 11.2, hoodZTop + 0.1, 2.3);

    // 双立式不锈钢抽油烟排烟筒（筒口精确位于 proj3D(x + 49.2, ±3.8, hoodZTop + 6.8)）
    const stackX = x + 49.2;
    [-3.8, 3.8].forEach((sy3d) => {
        const pBase = proj3D(stackX - 1.0, sy3d + 0.6, hoodZTop);
        ctx.fillStyle = 'rgba(12, 16, 22, 0.36)';
        ctx.beginPath();
        ctx.ellipse(pBase.x, pBase.y, 4.0, 2.5, 0, 0, Math.PI * 2);
        ctx.fill();
        const res = drawCylinder3D(ctx, stackX, sy3d, 2.4, hoodZTop, hoodZTop + 6.8, {
            topFill: '#52657a',
            sideLit: '#415569',
            sideMid: '#243344',
            sideDark: '#121b27',
            lineWidth: 0.65,
        });
        ctx.fillStyle = '#090e17';
        ctx.beginPath();
        ctx.arc(res.top.x, res.top.y, 1.35, 0, Math.PI * 2);
        ctx.fill();
    });

    // 冷藏机组散热百叶 + 用餐区 3D 空调机组 + 车顶排风帽 + 前端检修口
    drawTopLouvers3D(ctx, x + 60.5, -6.6, 15.5, 13.2, zRoof + 0.1, 2.5);
    drawRoofAcUnit3D(ctx, x + 84.0, -6.3, 26.0, 12.6, zRoof);

    [[x + 120.5, -4.0], [x + 132.5, 3.5]].forEach(([vx, vy3d]) => {
        drawCylinder3D(ctx, vx, vy3d, 2.5, zRoof, zRoof + 3.0, {
            topFill: '#3d5166',
            lineWidth: 0.65,
        });
    });
    drawRoofHatch3D(ctx, x + 146.5, 0, 10.5, 10.8, zRoof, true);

    drawCarStencil3D(ctx, '02', x + 29.0, hullHalfW + 0.12, 14.5);
}

// --- CAR 03: VIP 舱室（VIP LUXURY SUITES，x = -174.6 .. -14.6）---
function drawCar03VipSuitesStatic(ctx, x, w) {
    const P = ARMORED_TRAIN_PALETTE;
    const { hullHalfW, zSkirt, zEave, zRoof } = EAST_ARMORED_TRAIN_SPEC;

    // 1. SE 侧立面：贯通全车侧的精致香槟金腰饰与合金上眉线
    drawSideQuad(ctx, x + 25.5, x + w - 25.5, hullHalfW + 0.06, 17.6, 19.2, 'rgba(217, 179, 98, 0.56)', null);
    drawSideQuad(ctx, x + 25.5, x + w - 25.5, hullHalfW + 0.06, 38.2, 39.4, 'rgba(159, 179, 200, 0.36)', null);

    // 2. SE 侧立面：3 扇宽幅高挑 VIP 全景大窗（双层拉丝合金窗框 + 滴水檐 + 镀金窗台 + 三联细竖梃）
    for (let wi = 0; wi < 3; wi++) {
        const wx = x + 31.0 + wi * 36.0;
        const winW = 26.4;
        // 外厚拉丝合金框
        drawSideQuad(ctx, wx - 1.0, wx + winW + 1.0, hullHalfW + 0.05, 19.8, 37.8, '#4e647b', P.outline, 0.8);
        // 顶部滴水檐亮线 + 底部窗台镀金饰条
        drawSideQuad(ctx, wx - 0.4, wx + winW + 0.4, hullHalfW + 0.09, 36.9, 38.0, 'rgba(203, 213, 225, 0.65)', null);
        drawSideQuad(ctx, wx - 0.4, wx + winW + 0.4, hullHalfW + 0.09, 18.6, 20.0, 'rgba(217, 179, 98, 0.72)', null);
        // 内凹窗框与深色全景镀膜玻璃
        drawSideQuad(ctx, wx + 0.4, wx + winW - 0.4, hullHalfW + 0.07, 21.0, 36.6, '#0e1724', null);
        drawSideQuad(ctx, wx + 1.0, wx + winW - 1.0, hullHalfW + 0.09, 21.8, 35.8, '#14304a', null);
        // 玻璃上部反光 + 下部暖金反射 + 三联细竖梃
        drawSideQuad(ctx, wx + 1.6, wx + winW - 2.0, hullHalfW + 0.11, 32.8, 35.2, 'rgba(186, 230, 253, 0.46)', null);
        drawSideQuad(ctx, wx + 3.0, wx + winW - 3.0, hullHalfW + 0.11, 22.4, 24.6, 'rgba(217, 179, 98, 0.30)', null);
        drawSideQuad(ctx, wx + winW * 0.34, wx + winW * 0.34 + 0.95, hullHalfW + 0.13, 21.2, 36.4, '#627d98', null);
        drawSideQuad(ctx, wx + winW * 0.66, wx + winW * 0.66 + 0.95, hullHalfW + 0.13, 21.2, 36.4, '#627d98', null);
    }

    // 3. SE 侧立面：两端 VIP 贵宾自动平移装甲门（拉丝合金框 + 金铜饰楣 + 双高挑门窗）
    [x + 9.5, x + w - 24.0].forEach((dx) => {
        const dw = 14.5;
        drawSideQuad(ctx, dx, dx + dw, hullHalfW + 0.05, zSkirt + 1.4, zEave - 2.6, '#52687f', P.outline, 0.85);
        drawSideQuad(ctx, dx + 1.1, dx + dw - 1.1, hullHalfW + 0.08, zSkirt + 2.8, zEave - 4.0, '#1c2b3d', null);
        drawSideQuad(ctx, dx + 1.2, dx + dw - 1.2, hullHalfW + 0.10, zEave - 5.6, zEave - 3.8, 'rgba(217, 179, 98, 0.78)', null);
        [dx + 2.5, dx + 8.3].forEach((gx) => {
            drawSideQuad(ctx, gx, gx + 3.7, hullHalfW + 0.10, 21.8, 33.4, P.glassDeep, null);
            drawSideQuad(ctx, gx + 0.4, gx + 3.1, hullHalfW + 0.12, 30.2, 32.8, 'rgba(125, 211, 252, 0.42)', null);
        });
        drawSideQuad(ctx, dx + dw * 0.5 - 0.35, dx + dw * 0.5 + 0.35, hullHalfW + 0.12, zSkirt + 2.8, zEave - 4.0, '#090e17', null);
        drawSideQuad(ctx, dx + dw * 0.5 - 1.4, dx + dw * 0.5 - 0.75, hullHalfW + 0.13, 19.5, 25.5, '#d9b362', null);
        drawSideQuad(ctx, dx + dw * 0.5 + 0.75, dx + dw * 0.5 + 1.4, hullHalfW + 0.13, 19.5, 25.5, '#d9b362', null);
        drawSideQuad(ctx, dx + 1.0, dx + dw - 1.0, hullHalfW + 0.20, zSkirt - 2.4, zSkirt + 1.0, '#475b70', P.outline, 0.55);
    });

    // 4. 车顶 3D VIP 隔音装甲天窗 + 静音空调机组 + 前后精密检修口
    [x + 62.0, x + 98.0].forEach((cx) => {
        const sw = 26.0;
        const sd = 12.8;
        const zSkyTop = zRoof + 5.0;
        drawBox3D(ctx, cx - sw * 0.5, cx + sw * 0.5, -sd * 0.5, sd * 0.5, zRoof, zSkyTop, {
            topFill: '#2f4358',
            sideFill: '#182433',
            endFill: '#223346',
            lineWidth: 0.75,
        });
        drawTopQuad(ctx, cx - 10.6, cx + 10.6, -4.6, 4.6, zSkyTop + 0.1, null, P.hiBevel, 0.6);
        drawTopQuad(ctx, cx - 8.5, cx + 8.5, -3.3, 3.3, zSkyTop + 0.15, '#0f2236', P.outline, 0.55);
        drawTopQuad(ctx, cx - 7.5, cx + 7.5, -2.7, -1.2, zSkyTop + 0.2, 'rgba(148, 197, 232, 0.30)', null);
    });

    drawRoofAcUnit3D(ctx, x + 23.0, -5.8, 21.0, 11.6, zRoof);
    drawRoofAcUnit3D(ctx, x + 116.0, -5.8, 21.0, 11.6, zRoof);
    drawRoofHatch3D(ctx, x + 12.5, 0, 9.0, 10.4, zRoof, false);
    drawRoofHatch3D(ctx, x + 147.5, 0, 9.0, 10.4, zRoof, false);

    drawCarStencil3D(ctx, '03', x + 76.0, hullHalfW + 0.12, 14.5);
}

// --- CAR 04: 控制室（双层指挥舱 + 集成通讯设备群，x = -7.4 .. +152.6）---
function drawCar04CommandStatic(ctx, x, w) {
    const P = ARMORED_TRAIN_PALETTE;
    const { hullHalfW, zSkirt, zEave, zRoof } = EAST_ARMORED_TRAIN_SPEC;

    // 1. SE 下层侧立面：后段通讯机柜散热百叶 + 装甲观察窗排 + 接线箱 + 装甲乘员门
    drawSideLouvers3D(ctx, x + 7.5, 13.5, hullHalfW + 0.06, 19.5, 16.5, 3.6);
    [x + 26.0, x + 52.0, x + 78.0, x + 135.5].forEach((wx) => {
        drawSideQuad(ctx, wx, wx + 10.5, hullHalfW + 0.05, 24.5, 34.5, '#131d2b', P.outline, 0.7);
        drawSideQuad(ctx, wx + 1.1, wx + 9.4, hullHalfW + 0.08, 26.2, 32.8, P.glassDeep, null);
        drawSideQuad(ctx, wx + 1.6, wx + 7.0, hullHalfW + 0.10, 29.8, 32.2, 'rgba(56, 189, 248, 0.46)', null);
        drawSideQuad(ctx, wx - 0.5, wx + 11.0, hullHalfW + 0.14, 34.5, 36.2, P.hiSteel, null);
    });
    // 侧面外挂通讯接线箱
    drawSideQuad(ctx, x + 95.5, x + 107.0, hullHalfW + 0.06, 20.0, 35.0, '#25364a', P.outline, 0.7);
    drawSideQuad(ctx, x + 97.2, x + 105.3, hullHalfW + 0.09, 22.8, 32.2, '#111a26', null);
    // 重型装甲侧门
    drawSideArmoredDoor3D(ctx, x + 114.0, 11.0, hullHalfW + 0.05, zSkirt + 1.5, zEave - 3.0, {
        isDouble: false, hasWindow: true, hasStep: true,
    });

    // 2. 集成到控制室后段下层车顶（x_rel = 6..46）的通讯与环控设备群
    drawTopLouvers3D(ctx, x + 6.5, -9.6, 11.5, 7.8, zRoof + 0.1, 2.3);
    drawTopLouvers3D(ctx, x + 6.5,  1.8, 11.5, 7.8, zRoof + 0.1, 2.3);

    // 双联 3D 装甲电缆卷盘
    [-7.4, 7.4].forEach((ry3d) => {
        drawBox3D(ctx, x + 20.5, x + 31.5, ry3d - 2.6, ry3d + 2.6, zRoof, zRoof + 5.0, {
            topFill: '#1b2635',
            sideFill: '#111924',
            endFill: '#182230',
            lineWidth: 0.65,
        });
        drawTopQuad(ctx, x + 22.2, x + 29.8, ry3d - 1.9, ry3d + 1.9, zRoof + 5.05, '#0c1017', null);
        ctx.strokeStyle = '#3b4a5e';
        ctx.lineWidth = 0.6;
        for (let wx = x + 23.4; wx <= x + 28.6; wx += 1.4) {
            const pA = proj3D(wx, ry3d - 1.8, zRoof + 5.1);
            const pB = proj3D(wx, ry3d + 1.8, zRoof + 5.1);
            ctx.beginPath();
            ctx.moveTo(pA.x, pA.y);
            ctx.lineTo(pB.x, pB.y);
            ctx.stroke();
        }
        drawTopQuad(ctx, x + 21.2, x + 22.2, ry3d - 2.3, ry3d + 2.3, zRoof + 5.1, P.hiSteel, null);
        drawTopQuad(ctx, x + 29.8, x + 30.8, ry3d - 2.3, ry3d + 2.3, zRoof + 5.1, P.hiSteel, null);
    });

    // 中央加密通信设备箱 + 通入上层指挥舱的 3D 装甲电缆桥架
    drawBox3D(ctx, x + 20.5, x + 31.5, -3.5, 3.5, zRoof, zRoof + 6.0, {
        topFill: '#2c3d50',
        sideFill: '#15202e',
        endFill: '#1e2d3f',
        lineWidth: 0.75,
    });
    drawTopQuad(ctx, x + 22.3, x + 29.7, -2.2, 2.2, zRoof + 6.05, '#162130', null);
    drawBox3D(ctx, x + 31.5, x + 48.0, -1.6, 1.6, zRoof, zRoof + 2.4, {
        topFill: '#1d2b3b',
        sideFill: '#101824',
        endFill: '#15202e',
        shadow: false,
        lineWidth: 0.6,
    });

    // 北侧空调外机 + 南侧通信接口箱
    drawRoofAcUnit3D(ctx, x + 34.0, -9.8, 11.0, 7.6, zRoof);
    drawBox3D(ctx, x + 34.0, x + 45.0, 2.2, 9.4, zRoof, zRoof + 5.5, {
        topFill: '#293b4f',
        sideFill: '#15202e',
        endFill: '#1e2c3e',
        lineWidth: 0.75,
    });
    drawTopQuad(ctx, x + 35.8, x + 43.2, 3.5, 8.1, zRoof + 5.55, '#141e2b', null);

    // 3. 标志性 BP-1 双层 3D 上层指挥舱（严格垂直抬升至 z = 65.5，所有窗柱笔直垂直于屏幕）
    const cupX0 = x + 48.0;
    const cupX1 = x + 134.0;
    const cupBevelX = x + 124.0;
    const cupHalfW = 9.6;
    const cupNoseHalfW = 5.4;
    const zCupBot = zRoof;
    const zCupTop = zRoof + 20.0; // 65.5

    // 落影（贴合下层车顶 z = zRoof）
    fillStrokePoly(ctx, [
        proj3D(cupX0 - 1.5, -cupHalfW + 1.0, zCupBot),
        proj3D(cupBevelX, -cupHalfW + 1.0, zCupBot),
        proj3D(cupX1 + 1.5, -cupNoseHalfW + 1.0, zCupBot),
        proj3D(cupX1 + 1.5, cupNoseHalfW + 2.2, zCupBot),
        proj3D(cupBevelX, cupHalfW + 2.6, zCupBot),
        proj3D(cupX0 - 1.5, cupHalfW + 2.6, zCupBot),
    ], 'rgba(3, 6, 12, 0.50)', null);

    // (a) 上层指挥舱 SW 端壁 (x = cupX0)
    drawEndQuad(ctx, cupX0, -cupHalfW, cupHalfW, zCupBot, zCupTop, '#1c2c3f', P.outline, 0.9);

    // (b) 上层指挥舱 SE 主侧壁 (y3d = +cupHalfW, x = cupX0..cupBevelX)
    const pCupTopSE = proj3D(cupX0, cupHalfW, zCupTop);
    const pCupBotSE = proj3D(cupX0, cupHalfW, zCupBot);
    const cupSideGrad = ctx.createLinearGradient(0, pCupTopSE.y, 0, pCupBotSE.y);
    cupSideGrad.addColorStop(0.0, '#2a3e54');
    cupSideGrad.addColorStop(0.45, '#1d2f43');
    cupSideGrad.addColorStop(1.0, '#121e2d');
    drawSideQuad(ctx, cupX0, cupBevelX, cupHalfW, zCupBot, zCupTop, cupSideGrad, P.outline, 0.95);

    // (c) 上层指挥舱前右斜角壁 (cupBevelX..cupX1)
    const cupFrontBevelPts = [
        proj3D(cupBevelX, cupHalfW, zCupTop),
        proj3D(cupX1, cupNoseHalfW, zCupTop),
        proj3D(cupX1, cupNoseHalfW, zCupBot),
        proj3D(cupBevelX, cupHalfW, zCupBot),
    ];
    fillStrokePoly(ctx, cupFrontBevelPts, '#24364b', P.outline, 0.9);

    // (d) 上层指挥舱顶面（z = zCupTop）
    const cupTopPts = [
        proj3D(cupX0, -cupHalfW, zCupTop),
        proj3D(cupBevelX, -cupHalfW, zCupTop),
        proj3D(cupX1, -cupNoseHalfW, zCupTop),
        proj3D(cupX1,  cupNoseHalfW, zCupTop),
        proj3D(cupBevelX,  cupHalfW, zCupTop),
        proj3D(cupX0,  cupHalfW, zCupTop),
    ];
    const pCupRoofN = proj3D(cupX0, -cupHalfW, zCupTop);
    const pCupRoofS = proj3D(cupX0,  cupHalfW, zCupTop);
    const cupTopGrad = ctx.createLinearGradient(0, pCupRoofN.y, 0, pCupRoofS.y);
    cupTopGrad.addColorStop(0.0, '#465d75');
    cupTopGrad.addColorStop(0.30, '#32465c');
    cupTopGrad.addColorStop(0.80, '#243548');
    cupTopGrad.addColorStop(1.0, '#1c2c3f');
    fillStrokePoly(ctx, cupTopPts, cupTopGrad, P.outline, 1.0);

    // 上层舱顶克制迷彩点缀
    ctx.save();
    tracePoly(ctx, cupTopPts);
    ctx.clip();
    ctx.fillStyle = P.camoOliveMid;
    ctx.globalAlpha = 0.58;
    const cm1 = proj3D(cupX0 + 24, -2.5, zCupTop);
    const cm2 = proj3D(cupX0 + 62,  3.2, zCupTop);
    ctx.beginPath();
    ctx.ellipse(cm1.x, cm1.y, 17, 6.2, 0.2, 0, Math.PI * 2);
    ctx.ellipse(cm2.x, cm2.y, 14, 5.8, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1.0;
    ctx.restore();

    // 上层舱顶受光折棱
    ctx.strokeStyle = 'rgba(159, 179, 200, 0.56)';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    const pE1 = proj3D(cupX0, cupHalfW, zCupTop);
    const pE2 = proj3D(cupBevelX, cupHalfW, zCupTop);
    const pE3 = proj3D(cupX1, cupNoseHalfW, zCupTop);
    ctx.moveTo(pE1.x, pE1.y);
    ctx.lineTo(pE2.x, pE2.y);
    ctx.lineTo(pE3.x, pE3.y);
    ctx.stroke();

    // 4. 上层指挥舱环绕防弹观察窗（SE 主侧壁 4 扇连排 + 前右斜壁观察窗）
    drawSideQuad(ctx, cupX0 + 10.0, cupX0 + 72.0, cupHalfW + 0.05, zCupBot + 5.2, zCupTop - 4.0, '#0f1824', null);
    drawSideQuad(ctx, cupX0 + 11.0, cupX0 + 71.0, hullHalfW - (hullHalfW - cupHalfW) + 0.08, zCupBot + 6.4, zCupTop - 5.2, P.glassDeep, null);
    drawSideQuad(ctx, cupX0 + 12.0, cupX0 + 70.0, cupHalfW + 0.10, zCupTop - 7.8, zCupTop - 5.4, 'rgba(56, 189, 248, 0.46)', null);
    for (let bx = cupX0 + 25.0; bx < cupX0 + 68.0; bx += 15.0) {
        drawSideQuad(ctx, bx, bx + 2.4, cupHalfW + 0.12, zCupBot + 5.0, zCupTop - 3.8, '#243548', null);
    }
    // 前右斜角观察窗
    fillStrokePoly(ctx, [
        proj3D(cupBevelX + 1.4, cupHalfW - 0.6, zCupTop - 4.4),
        proj3D(cupX1 - 1.2, cupNoseHalfW + 0.5, zCupTop - 4.4),
        proj3D(cupX1 - 1.2, cupNoseHalfW + 0.5, zCupBot + 5.8),
        proj3D(cupBevelX + 1.4, cupHalfW - 0.6, zCupBot + 5.8),
    ], P.glassDeep, 'rgba(56, 189, 248, 0.52)', 0.65);

    // 5. 指挥舱顶部通讯与感知设备群（统一 3D 垂直圆柱底座，天线严格竖直向上！）
    //    (a) 后置定向通信小碟 (x + 57.5, y3d = 0)
    const dishBase = drawCylinder3D(ctx, x + 57.5, 0, 2.0, zCupTop, zCupTop + 4.5, {
        topFill: '#243548',
        lineWidth: 0.65,
    });
    const dishP = dishBase.top;
    const dishGrad = ctx.createRadialGradient(dishP.x - 1.2, dishP.y - 1.2, 0.5, dishP.x, dishP.y, 4.6);
    dishGrad.addColorStop(0.0, '#78889f');
    dishGrad.addColorStop(0.55, '#3b4f64');
    dishGrad.addColorStop(1.0, '#182433');
    ctx.fillStyle = dishGrad;
    ctx.strokeStyle = P.outline;
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.arc(dishP.x, dishP.y, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#9fb3c8';
    ctx.lineWidth = 0.55;
    for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + 0.4;
        ctx.beginPath();
        ctx.moveTo(dishP.x, dishP.y);
        ctx.lineTo(dishP.x + Math.cos(a) * 3.6, dishP.y + Math.sin(a) * 3.6);
        ctx.stroke();
    }
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(dishP.x, dishP.y, 1.2, 0, Math.PI * 2);
    ctx.fill();

    //    (b) 主角 1：车顶搜索雷达 3D 圆柱底座（z = 65.5 .. 74.5，顶面圆心 proj3D(x + 80.5, 0, 74.5)）
    const radarPed = drawCylinder3D(ctx, x + 80.5, 0, 7.0, zCupTop, zCupTop + 9.0, {
        topFill: '#25364a',
        sideLit: '#2c3f54',
        sideMid: '#182534',
        sideDark: '#0e1722',
        lineWidth: 0.85,
    });
    ctx.fillStyle = '#33485e';
    ctx.strokeStyle = P.hiBevel;
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.arc(radarPed.top.x, radarPed.top.y, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    //    (c) 主角 2：光电球 3D 支架基座（z = 65.5 .. 72.0，球心 proj3D(x + 114.5, 0, 72.0)）
    drawCylinder3D(ctx, x + 114.5, 0, 4.8, zCupTop, zCupTop + 6.5, {
        topFill: '#1c2b3d',
        sideLit: '#293b4f',
        sideMid: '#162230',
        sideDark: '#0e1722',
        lineWidth: 0.75,
    });

    //    (d) 错开高度与位置的 3D 立式天线阵列（每根严格沿世界垂直轴向上 proj3D(ax, ay, z0 -> z1)！）
    [-7.6, 7.6].forEach((ay3d) => {
        const pFoot = proj3D(x + 52.5, ay3d, zCupTop);
        const pTip = proj3D(x + 52.5, ay3d, zCupTop + 25.0);
        ctx.fillStyle = '#475569';
        ctx.strokeStyle = P.outline;
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        ctx.arc(pFoot.x, pFoot.y, 1.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#9fb3c8';
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.moveTo(pFoot.x, pFoot.y);
        ctx.lineTo(pTip.x, pTip.y);
        ctx.stroke();
    });
    // 中段外缘低矮 3D 刀形天线 ×2
    [-7.8, 7.8].forEach((ay3d) => {
        drawSideQuad(ctx, x + 97.5, x + 102.5, ay3d, zCupTop, zCupTop + 5.2, '#223244', P.outline, 0.55);
        drawSideQuad(ctx, x + 98.4, x + 101.6, ay3d + 0.05, zCupTop + 2.8, zCupTop + 5.0, P.hiSpecular, null);
    });
    // 下层前甲板错层天线（刀形 VHF + 竖向鞭状天线）
    drawSideQuad(ctx, x + 140.0, x + 145.6, -6.8, zRoof, zRoof + 5.8, '#223244', P.outline, 0.55);
    drawSideQuad(ctx, x + 141.0, x + 144.6, -6.75, zRoof + 3.2, zRoof + 5.6, P.hiSpecular, null);
    const pWhipFoot = proj3D(x + 145.5, 6.2, zRoof);
    const pWhipTip = proj3D(x + 145.5, 6.2, zRoof + 30.0);
    ctx.fillStyle = '#475569';
    ctx.strokeStyle = P.outline;
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.arc(pWhipFoot.x, pWhipFoot.y, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#9fb3c8';
    ctx.lineWidth = 0.72;
    ctx.beginPath();
    ctx.moveTo(pWhipFoot.x, pWhipFoot.y);
    ctx.lineTo(pWhipTip.x, pWhipTip.y);
    ctx.stroke();

    drawCarStencil3D(ctx, '04', x + 49.0, hullHalfW + 0.12, 14.5);
}

// --- CAR 05: 动力舱（装甲机车本体，x = +159.8 .. +319.8）---
function drawCar05LocomotiveStatic(ctx, x, w) {
    const P = ARMORED_TRAIN_PALETTE;
    const { hullHalfW, zSkirt, zEave, zRoof } = EAST_ARMORED_TRAIN_SPEC;

    // 1. 车底吊挂 3D 重型装甲燃油箱（位于前后三轴转向架之间，稳悬于裙板之下）
    drawBox3D(ctx, x + 56.0, x + 104.0, 9.2, hullHalfW - 0.3, 3.0, zSkirt + 0.2, {
        topFill: '#243548',
        sideFill: '#14202e',
        endFill: '#1b2b3d',
        shadow: false,
        highlight: false,
        lineWidth: 0.75,
    });
    drawSideQuad(ctx, x + 58.0, x + 102.0, hullHalfW - 0.25, 5.4, 8.8, '#243548', null);
    drawSideQuad(ctx, x + 78.0, x + 81.6, hullHalfW - 0.22, 5.2, 8.8, P.hiBevel, null);
    [x + 65.0, x + 94.0].forEach((rx) => {
        drawSideQuad(ctx, rx, rx + 1.1, hullHalfW - 0.22, 3.2, zSkirt, '#0c131d', null);
    });

    // 2. SE 侧立面：后端检修门 + 司机室观察窗 + 大型柴油散热格栅 + 主发动机双开检修门
    drawSideArmoredDoor3D(ctx, x + 14.0, 11.0, hullHalfW + 0.05, zSkirt + 1.5, zEave - 3.2, {
        isDouble: false, hasWindow: false, hasStep: false, panelColor: '#1f3042',
    });

    // 司机室两侧装甲观察窗
    [x + 32.5, x + 117.5].forEach((cx) => {
        drawSideQuad(ctx, cx, cx + 9.6, hullHalfW + 0.05, 24.0, 35.2, '#141e2c', P.outline, 0.7);
        drawSideQuad(ctx, cx + 1.0, cx + 8.6, hullHalfW + 0.08, 25.6, 33.6, P.glassDeep, null);
        drawSideQuad(ctx, cx + 1.6, cx + 6.8, hullHalfW + 0.10, 29.8, 32.8, 'rgba(251, 191, 36, 0.38)', null);
    });

    // 动力舱侧墙大型散热格栅（28px 主格栅 + 13.5px 副进气格栅）
    drawSideLouvers3D(ctx, x + 48.0, 28.0, hullHalfW + 0.06, 18.0, 18.2, 3.6);
    drawSideLouvers3D(ctx, x + 79.0, 13.5, hullHalfW + 0.06, 18.0, 18.2, 3.6);
    drawSideQuad(ctx, x + 48.0, x + 76.0, hullHalfW + 0.10, 18.0, 36.2, null, 'rgba(134, 155, 180, 0.42)', 0.65);
    drawSideQuad(ctx, x + 79.0, x + 92.5, hullHalfW + 0.10, 18.0, 36.2, null, 'rgba(134, 155, 180, 0.42)', 0.65);

    // 主发动机双开装甲检修门
    const emX = x + 96.5;
    const emW = 13.5;
    drawSideQuad(ctx, emX, emX + emW, hullHalfW + 0.05, zSkirt + 1.5, zEave - 3.0, '#182534', P.outline, 0.8);
    drawSideQuad(ctx, emX + 0.9, emX + emW - 0.9, hullHalfW + 0.08, zSkirt + 2.8, zEave - 4.3, '#25374b', null);
    drawSideQuad(ctx, emX + emW * 0.5 - 0.4, emX + emW * 0.5 + 0.4, hullHalfW + 0.10, zSkirt + 2.2, zEave - 3.6, '#090e17', null);
    [zSkirt + 5.2, zEave - 8.2].forEach((hz) => {
        drawSideQuad(ctx, emX + 1.0, emX + 2.8, hullHalfW + 0.12, hz, hz + 3.0, P.hiSpecular, null);
        drawSideQuad(ctx, emX + emW - 2.8, emX + emW - 1.0, hullHalfW + 0.12, hz, hz + 3.0, P.hiSpecular, null);
    });
    drawSideQuad(ctx, emX + emW * 0.5 - 2.0, emX + emW * 0.5 - 0.9, hullHalfW + 0.12, 22.0, 26.8, P.hiSpecular, null);
    drawSideQuad(ctx, emX + emW * 0.5 + 0.9, emX + emW * 0.5 + 2.0, hullHalfW + 0.12, 22.0, 26.8, P.hiSpecular, null);

    // 3. 车顶中央重型柴油动力舱 3D 凸起机罩（z = 45.5 .. 54.5）
    const engX0 = x + 54.0;
    const engX1 = x + 106.0;
    const zEngTop = zRoof + 9.0; // 54.5
    drawBox3D(ctx, engX0, engX1, -8.8, 8.8, zRoof, zEngTop, {
        topFill: '#2a3e54',
        sideFill: '#172433',
        endFill: '#203144',
        lineWidth: 0.9,
    });
    drawSideLouvers3D(ctx, engX0 + 4.5, 22.0, 8.85, zRoof + 1.8, 5.6, 2.5);
    drawTopLouvers3D(ctx, engX0 + 4.0, -7.2, 24.0, 6.4, zEngTop + 0.1, 2.5);
    drawTopLouvers3D(ctx, engX0 + 4.0,  0.8, 24.0, 6.4, zEngTop + 0.1, 2.5);

    // 右侧机罩双检修舱盖
    drawRoofHatch3D(ctx, engX0 + 40.5, -3.8, 13.5, 5.8, zEngTop, true);
    drawRoofHatch3D(ctx, engX0 + 40.5,  3.8, 13.5, 5.8, zEngTop, true);

    // 双立式柴油机排气消音筒（筒口位于 proj3D(x + 85.5, ±4.4, 60.0)）
    const exX = engX0 + 31.5; // x + 85.5
    [-4.4, 4.4].forEach((ey3d) => {
        const pSoot = proj3D(exX - 2.0, ey3d + 0.4, zEngTop);
        ctx.fillStyle = P.soot;
        ctx.beginPath();
        ctx.ellipse(pSoot.x, pSoot.y, 6.0, 3.5, 0, 0, Math.PI * 2);
        ctx.fill();
        const res = drawCylinder3D(ctx, exX, ey3d, 2.4, zEngTop, zEngTop + 5.5, {
            topFill: '#3b4d61',
            sideLit: '#334457',
            sideMid: '#1f2c3c',
            sideDark: '#101824',
            lineWidth: 0.65,
        });
        ctx.fillStyle = '#070a0f';
        ctx.beginPath();
        ctx.arc(res.top.x, res.top.y, 1.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 0.55;
        ctx.stroke();
    });

    // 机车车顶双音气喇叭
    [-1.8, 1.8].forEach((hy3d) => {
        drawBox3D(ctx, engX0 + 46.5, engX0 + 51.0, hy3d - 0.7, hy3d + 0.7, zEngTop, zEngTop + 2.0, {
            topFill: '#64748b',
            sideFill: '#2f3f52',
            endFill: '#475569',
            shadow: false,
            highlight: false,
            lineWidth: 0.5,
        });
    });

    // 4. 首尾两座双联装炮塔 3D 圆柱装甲座圈（严格沿世界垂直轴挤出至 z = 52.5，顶面 1:1 正圆无变形）
    const zTurretRing = zRoof + 7.0; // 52.5
    [x + 28.0, x + w - 28.0].forEach((tcx) => {
        const ped = drawCylinder3D(ctx, tcx, 0, 12.2, zRoof, zTurretRing, {
            topFill: P.armorDark,
            sideLit: '#25364a',
            sideMid: '#152232',
            sideDark: '#0b121c',
            lineWidth: 0.9,
        });
        ctx.fillStyle = '#1b2838';
        ctx.strokeStyle = P.hiSteel;
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.arc(ped.top.x, ped.top.y, 9.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = P.rivetLit;
        for (let bi = 0; bi < 10; bi++) {
            const a = (bi / 10) * Math.PI * 2;
            ctx.fillRect(ped.top.x + Math.cos(a) * 11.0 - 0.45, ped.top.y + Math.sin(a) * 11.0 - 0.45, 0.9, 0.9);
        }
    });

    drawCarStencil3D(ctx, '05', x + 32.5, hullHalfW + 0.12, 14.5);
}

// --- CAR 06: 货舱（车头，NE 端，x = +327.0 .. +487.0）---
// 外观严格考据真实苏联 BP-1 / TG16（"Колун" 斧楔）装甲机车/指挥先导车头结构：
//   - 后段 75% 保持战备货运与步战车运输车厢（超大 3D 推拉装甲货门 + 车顶凹陷货舱集装箱/步战车载荷轮廓）
//   - 前段 25% 采用宽肩后倾重装甲驾驶室（仅 2.2px 边角倒角，非尖头小船）：
//     1. 大倾角前装甲风挡双观察窗 + 标志性苏式上铰重型装甲遮弹檐（бронекозырьки）+ 中央厚装甲立柱
//     2. 经典苏联铁路"倒品字"三灯组：车顶前额中央大型装甲探照灯（прожектор）+ 鼻梁下沿左右对称带遮光罩缓冲梁前照灯
//     3. SE 侧面司机室装甲观察窗 + 乘员攀登扶手 + 前下鼻唇检修散热栅与防撞黄黑警示条（与底层全宽 V 型排障犁、对轨双缓冲器及 SA-3 车钩衔接成完整机车车头）
function drawCar06CargoHeadStatic(ctx, x, w) {
    const P = ARMORED_TRAIN_PALETTE;
    const { hullHalfW, roofHalfW, zSkirt, zEave, zRoof } = EAST_ARMORED_TRAIN_SPEC;
    const xR = x + w - 4.0;
    const xRoofR = xR - 21.5;      // x + 134.5（车顶前额折棱）
    const xBeltR = xR - 4.2;       // x + 151.8（鼻梁腰折棱）
    const zNoseBelt = 25.5;
    const noseCornerInset = 0.0;
    const noseBeltHalfW = hullHalfW - noseCornerInset; // 14.0（与车体垂直侧壁严格共面平行）

    // 辅助：在车头大倾角前风挡平面上精确插值（u=0 车顶前额 -> u=1 鼻梁折棱；v=-1 远侧 -> v=+1 近侧）
    const noseFacePt = (u, v, zLift = 0) => {
        const nx = xRoofR + (xBeltR - xRoofR) * u;
        const nz = zRoof + (zNoseBelt - zRoof) * u + zLift;
        const halfW = roofHalfW + (noseBeltHalfW - roofHalfW) * u;
        return proj3D(nx, v * halfW, nz);
    };

    // -----------------------------------------------------------------
    // 1. 后段 75% 战备货运区 SE 侧立面：通风百叶 + 50px 3D 重型推拉装甲货门 + 前乘员门
    // -----------------------------------------------------------------
    drawSideLouvers3D(ctx, x + 12.5, 13.0, hullHalfW + 0.06, 20.5, 15.0, 3.6);

    // (a) 核心辨识大件：50px 重型推拉/对开装甲货门（上下伸出 9px 滑轨、竖向加强肋、双锁杆、4 焊装铰链、警示边）
    const doorX = x + 37.0;
    const doorW = 50.0;
    const doorZ0 = zSkirt + 2.0; // 12.0
    const doorZ1 = zEave - 1.8;  // 39.2
    [doorZ1 - 0.4, doorZ0 - 1.4].forEach((tz) => {
        drawSideQuad(ctx, doorX - 9.0, doorX + doorW + 9.0, hullHalfW + 0.14, tz, tz + 2.4, '#0c131d', null);
        drawSideQuad(ctx, doorX - 8.2, doorX + doorW + 8.2, hullHalfW + 0.18, tz + 0.8, tz + 1.8, P.hiBevel, null);
    });
    drawSideQuad(ctx, doorX, doorX + doorW, hullHalfW + 0.06, doorZ0, doorZ1, '#182534', P.outline, 0.9);
    drawSideQuad(ctx, doorX + 1.0, doorX + doorW - 1.0, hullHalfW + 0.09, doorZ0 + 1.6, doorZ1 - 1.6, '#293c50', null);

    // 竖向装甲门加强肋
    ctx.strokeStyle = 'rgba(11, 18, 28, 0.62)';
    ctx.lineWidth = 0.75;
    for (let rx = doorX + 6.5; rx < doorX + doorW - 4.0; rx += 6.2) {
        if (Math.abs(rx - (doorX + doorW * 0.5)) < 2.8) continue;
        const pT = proj3D(rx, hullHalfW + 0.11, doorZ1 - 2.4);
        const pB = proj3D(rx, hullHalfW + 0.11, doorZ0 + 2.4);
        ctx.beginPath();
        ctx.moveTo(pT.x, pT.y);
        ctx.lineTo(pB.x, pB.y);
        ctx.stroke();
    }
    // 对开中缝 + 双全高亮钢锁杆 + 4 只重型焊装铰链 + 底部装卸警示条
    drawSideQuad(ctx, doorX + doorW * 0.5 - 0.55, doorX + doorW * 0.5 + 0.55, hullHalfW + 0.12, doorZ0 + 0.8, doorZ1 - 0.8, '#080c14', null);
    drawSideQuad(ctx, doorX + doorW * 0.5 - 3.6, doorX + doorW * 0.5 - 2.4, hullHalfW + 0.14, doorZ0 + 2.2, doorZ1 - 2.2, P.hiSpecular, null);
    drawSideQuad(ctx, doorX + doorW * 0.5 + 2.4, doorX + doorW * 0.5 + 3.6, hullHalfW + 0.14, doorZ0 + 2.2, doorZ1 - 2.2, P.hiSpecular, null);
    [doorZ0 + 4.4, doorZ1 - 7.8].forEach((hz) => {
        drawSideQuad(ctx, doorX + 1.2, doorX + 3.4, hullHalfW + 0.14, hz, hz + 3.4, '#627d98', null);
        drawSideQuad(ctx, doorX + doorW - 3.4, doorX + doorW - 1.2, hullHalfW + 0.14, hz, hz + 3.4, '#627d98', null);
    });
    drawSideQuad(ctx, doorX + 1.4, doorX + 8.4, hullHalfW + 0.14, doorZ0 + 1.4, doorZ0 + 4.0, P.hazardYellow, null);
    drawSideQuad(ctx, doorX + doorW - 8.4, doorX + doorW - 1.4, hullHalfW + 0.14, doorZ0 + 1.4, doorZ0 + 4.0, P.hazardYellow, null);

    // (b) 乘员前部重装甲登车门（带双侧竖直攀登扶手，紧邻驾驶室后方）
    drawSideArmoredDoor3D(ctx, x + 101.0, 10.6, hullHalfW + 0.05, zSkirt + 1.5, zEave - 3.0, {
        isDouble: false, hasWindow: true, hasStep: true, panelColor: '#213245',
    });
    [x + 99.2, x + 113.2].forEach((hx) => {
        const pT = proj3D(hx, hullHalfW + 0.28, zEave - 4.5);
        const pB = proj3D(hx, hullHalfW + 0.28, zSkirt + 2.0);
        ctx.strokeStyle = P.hiSpecular;
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.moveTo(pT.x, pT.y);
        ctx.lineTo(pB.x, pB.y);
        ctx.stroke();
    });

    // (c) 下裙板系留地锚环
    [x + 30.5, x + 94.0, x + 118.0].forEach((tx) => {
        const tp = proj3D(tx, hullHalfW + 0.12, zSkirt + 2.2);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(tp.x - 1.5, tp.y - 1.0, 3.0, 2.0);
        ctx.strokeStyle = P.hiSpecular;
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.arc(tp.x, tp.y, 1.1, 0, Math.PI * 2);
        ctx.stroke();
    });

    // -----------------------------------------------------------------
    // 2. 后段车顶 3D 货运载荷区（军用绑扎集装箱 + 覆甲步战车模块 + 8 系留环 + 检修口）
    // -----------------------------------------------------------------
    drawTopLouvers3D(ctx, x + 11.5, -8.4, 18.0, 16.8, zRoof + 0.1, 2.6);

    const bayX0 = x + 34.0;
    const bayX1 = x + 95.0;
    drawTopQuad(ctx, bayX0, bayX1, -9.4, 9.4, zRoof + 0.08, '#141e2c', P.outline, 0.85);

    // 载荷 1：3D 军用绑扎集装箱
    const c1X0 = bayX0 + 3.0;
    const c1X1 = bayX0 + 24.5;
    const zC1Top = zRoof + 6.4;
    drawBox3D(ctx, c1X0, c1X1, -6.6, 6.6, zRoof, zC1Top, {
        topFill: '#2f4357',
        sideFill: '#182534',
        endFill: '#223346',
        lineWidth: 0.75,
    });
    ctx.strokeStyle = 'rgba(202, 138, 4, 0.58)';
    ctx.lineWidth = 0.75;
    const pC1a = proj3D(c1X0 + 1.2, -5.6, zC1Top + 0.1);
    const pC1b = proj3D(c1X1 - 1.2,  5.6, zC1Top + 0.1);
    const pC1c = proj3D(c1X1 - 1.2, -5.6, zC1Top + 0.1);
    const pC1d = proj3D(c1X0 + 1.2,  5.6, zC1Top + 0.1);
    ctx.beginPath();
    ctx.moveTo(pC1a.x, pC1a.y); ctx.lineTo(pC1b.x, pC1b.y);
    ctx.moveTo(pC1c.x, pC1c.y); ctx.lineTo(pC1d.x, pC1d.y);
    ctx.stroke();

    // 载荷 2：3D 覆甲步战车/重装备模块轮廓
    const c2X0 = bayX0 + 28.0;
    const c2X1 = bayX1 - 3.0;
    const zC2Top = zRoof + 7.2;
    drawBox3D(ctx, c2X0, c2X1, -6.8, 6.8, zRoof, zC2Top, {
        topFill: '#2f3f30',
        sideFill: '#1a241b',
        endFill: '#233024',
        lineWidth: 0.8,
    });
    ctx.strokeStyle = '#161f17';
    ctx.lineWidth = 0.65;
    for (let rx = c2X0 + 5.5; rx < c2X1 - 3.0; rx += 6.0) {
        const pN = proj3D(rx, -6.0, zC2Top + 0.1);
        const pS = proj3D(rx,  6.0, zC2Top + 0.1);
        ctx.beginPath();
        ctx.moveTo(pN.x, pN.y);
        ctx.lineTo(pS.x, pS.y);
        ctx.stroke();
    }
    drawBox3D(ctx, c2X0 + 11.5, c2X0 + 20.0, -3.2, 3.2, zC2Top, zC2Top + 2.8, {
        topFill: P.hiBevel,
        sideFill: '#2c3d50',
        endFill: '#3b4e63',
        shadow: false,
        lineWidth: 0.6,
    });

    // 车顶边缘 8 处系留环 + 前部驾驶室顶检修口
    [x + 38.0, x + 58.0, x + 78.0, x + 94.0].forEach((tx) => {
        [-10.2, 10.2].forEach((ty3d) => {
            const tp = proj3D(tx, ty3d, zRoof + 0.2);
            ctx.fillStyle = '#111a26';
            ctx.fillRect(tp.x - 1.5, tp.y - 1.0, 3.0, 2.0);
            ctx.strokeStyle = P.hiSpecular;
            ctx.lineWidth = 0.55;
            ctx.beginPath();
            ctx.arc(tp.x, tp.y, 1.05, 0, Math.PI * 2);
            ctx.stroke();
        });
    });
    drawRoofHatch3D(ctx, x + 110.5, 0, 12.5, 11.8, zRoof, true);

    // -----------------------------------------------------------------
    // 3. BP-1 / TG16 ("Колун" 斧楔) 宽肩重装甲车头驾驶室细节
    // -----------------------------------------------------------------
    // (a) SE 侧面司机室装甲观察窗（带防弹上檐，位于车头斜颊紧后方）
    drawSideQuad(ctx, x + 118.5, x + 131.5, hullHalfW + 0.06, 24.5, 36.2, '#131d2b', P.outline, 0.75);
    drawSideQuad(ctx, x + 119.6, x + 130.4, hullHalfW + 0.09, 26.0, 34.8, P.glassDeep, null);
    drawSideQuad(ctx, x + 120.2, x + 128.5, hullHalfW + 0.11, 31.6, 34.2, 'rgba(125, 211, 252, 0.42)', null);
    drawSideQuad(ctx, x + 118.0, x + 132.0, hullHalfW + 0.16, 36.2, 38.0, P.hiSteel, P.outline, 0.5);

    // (b) 车头大倾角前装甲风挡双观察窗 + 重型装甲上遮弹檐（бронекозырьки）
    //     双窗对称落于宽肩前斜甲面（v ∈ [-0.82..-0.11] 与 [+0.11..+0.82]，u ∈ [0.22..0.58]）
    [[-0.82, -0.11], [0.11, 0.82]].forEach(([v0, v1]) => {
        // 凹陷重装甲窗框
        fillStrokePoly(ctx, [
            noseFacePt(0.22, v0),
            noseFacePt(0.22, v1),
            noseFacePt(0.58, v1),
            noseFacePt(0.58, v0),
        ], '#101824', P.outline, 0.85);
        // 防弹蓝黑装甲玻璃面
        fillStrokePoly(ctx, [
            noseFacePt(0.26, v0 + 0.06),
            noseFacePt(0.26, v1 - 0.06),
            noseFacePt(0.54, v1 - 0.06),
            noseFacePt(0.54, v0 + 0.06),
        ], '#0b1e33', null);
        // 玻璃上部微亮斜反光 + 车窗雨刮
        fillStrokePoly(ctx, [
            noseFacePt(0.28, v0 + 0.09),
            noseFacePt(0.28, v1 - 0.14),
            noseFacePt(0.37, v1 - 0.14),
            noseFacePt(0.37, v0 + 0.09),
        ], 'rgba(125, 211, 252, 0.40)', null);
        const wBase = noseFacePt(0.53, (v0 + v1) * 0.5);
        const wTip = noseFacePt(0.33, (v0 + v1) * 0.5 - 0.16);
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.moveTo(wBase.x, wBase.y);
        ctx.lineTo(wTip.x, wTip.y);
        ctx.stroke();

        // 标志性苏式 BP-1 重装甲遮弹檐（бронекозырёк）：自窗框上沿向外翘起，投射明显暗影
        fillStrokePoly(ctx, [
            noseFacePt(0.22, v0 - 0.02),
            noseFacePt(0.22, v1 + 0.02),
            noseFacePt(0.30, v1 + 0.02),
            noseFacePt(0.30, v0 - 0.02),
        ], 'rgba(3, 6, 12, 0.52)', null);
        fillStrokePoly(ctx, [
            noseFacePt(0.14, v0 - 0.03, 0.6),
            noseFacePt(0.14, v1 + 0.03, 0.6),
            noseFacePt(0.24, v1 + 0.03, 2.5),
            noseFacePt(0.24, v0 - 0.03, 2.5),
        ], '#34495f', P.outline, 0.7);
        // 遮弹檐前沿亮钢折棱
        const pvA = noseFacePt(0.24, v0 - 0.02, 2.5);
        const pvB = noseFacePt(0.24, v1 + 0.02, 2.5);
        ctx.strokeStyle = P.hiSpecular;
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(pvA.x, pvA.y);
        ctx.lineTo(pvB.x, pvB.y);
        ctx.stroke();
    });

    // 中央装甲风挡厚立柱亮脊
    const pMidT = noseFacePt(0.18, 0, 0.4);
    const pMidB = noseFacePt(0.62, 0, 0.4);
    ctx.strokeStyle = P.hiBevel;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(pMidT.x, pMidT.y);
    ctx.lineTo(pMidB.x, pMidB.y);
    ctx.stroke();

    // (c) 鼻梁下斜甲中央检修进气格栅 + 前横扶手杆
    fillStrokePoly(ctx, [
        noseFacePt(0.70, -0.44),
        noseFacePt(0.70,  0.44),
        noseFacePt(0.92,  0.44),
        noseFacePt(0.92, -0.44),
    ], '#101824', P.outline, 0.65);
    for (let li = 0; li < 3; li++) {
        const uL = 0.74 + li * 0.06;
        const pL1 = noseFacePt(uL, -0.38);
        const pL2 = noseFacePt(uL,  0.38);
        ctx.strokeStyle = '#3c5064';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(pL1.x, pL1.y);
        ctx.lineTo(pL2.x, pL2.y);
        ctx.stroke();
    }
    const pRailL = noseFacePt(0.96, -0.78, 0.8);
    const pRailR = noseFacePt(0.96,  0.78, 0.8);
    ctx.strokeStyle = P.hiSpecular;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(pRailL.x, pRailL.y);
    ctx.lineTo(pRailR.x, pRailR.y);
    ctx.stroke();

    // (d) 经典苏联铁路"倒品字"三灯组：
    //     1) 车顶前额中央重型装甲探照灯箱（прожектор，采用与风挡协调的前倾镜面，避免背面投影错位）
    drawBox3D(ctx, xRoofR - 3.2, xRoofR + 2.4, -3.1, 3.1, zRoof, zRoof + 5.6, {
        topFill: '#3b5167',
        sideFill: '#172332',
        endFill: '#24364a',
        lineWidth: 0.75,
    });
    // 前倾探照灯镜框与暖白反光镜面（顶沿接箱前沿 xRoofR+2.4、底沿前伸 xRoofR+4.4，严格朝前可见且横边平行 +56.63°）
    fillStrokePoly(ctx, [
        proj3D(xRoofR + 2.4, -2.5, zRoof + 5.2),
        proj3D(xRoofR + 2.4,  2.5, zRoof + 5.2),
        proj3D(xRoofR + 4.4,  2.5, zRoof + 0.8),
        proj3D(xRoofR + 4.4, -2.5, zRoof + 0.8),
    ], '#0e1622', P.hiBevel, 0.6);
    fillStrokePoly(ctx, [
        proj3D(xRoofR + 2.7, -1.7, zRoof + 4.6),
        proj3D(xRoofR + 2.7,  1.7, zRoof + 4.6),
        proj3D(xRoofR + 4.1,  1.7, zRoof + 1.4),
        proj3D(xRoofR + 4.1, -1.7, zRoof + 1.4),
    ], '#fef3c7', null);

    //     2) 鼻梁下沿左右对称带装甲遮光罩的缓冲梁前照灯（буферные фонари，对轨位于 y3d = ±8.5）
    [-8.5, 8.5].forEach((ly3d) => {
        drawBox3D(ctx, xBeltR - 2.6, xBeltR + 1.0, ly3d - 2.1, ly3d + 2.1, zNoseBelt - 3.6, zNoseBelt + 1.8, {
            topFill: '#33485e',
            sideFill: '#15202e',
            endFill: '#1f2e40',
            shadow: false,
            lineWidth: 0.7,
        });
        // 前倾装甲灯镜面（顺应前鼻坡度前伸至 xBeltR+2.6，绝不倒扣盖在灯箱顶面）
        fillStrokePoly(ctx, [
            proj3D(xBeltR + 1.0, ly3d - 1.5, zNoseBelt + 1.2),
            proj3D(xBeltR + 1.0, ly3d + 1.5, zNoseBelt + 1.2),
            proj3D(xBeltR + 2.6, ly3d + 1.5, zNoseBelt - 3.0),
            proj3D(xBeltR + 2.6, ly3d - 1.5, zNoseBelt - 3.0),
        ], '#fef3c7', P.outline, 0.5);
        // 顶部防空遮光罩帽檐
        drawTopQuad(ctx, xBeltR - 1.0, xBeltR + 1.6, ly3d - 2.1, ly3d + 2.1, zNoseBelt + 1.85, '#26384c', P.outline, 0.5);
    });

    // (e) 车头前侧颊工业防撞竖条与车厢编号 '06'
    drawSideQuad(ctx, x + 134.8, x + 137.2, hullHalfW + 0.12, 16.0, 34.0, P.hazardYellow, null);
    drawSideQuad(ctx, x + 134.8, x + 137.2, hullHalfW + 0.14, 20.0, 23.6, '#0f172a', null);
    drawSideQuad(ctx, x + 134.8, x + 137.2, hullHalfW + 0.14, 27.6, 31.2, '#0f172a', null);

    drawCarStencil3D(ctx, '06', x + 120.5, hullHalfW + 0.12, 14.5);
}

// =========================================================================
// 列车冬日风化层（仅用于 L8 东侧房间 2.5D 装甲列车；克制分散、不规则外形）：
//   1. 车顶积雪：不规则风吹凹咬小雪斑（哑光粉雪、带半透明边缘消退 + 雪缘湿痕，避开排烟/热散口）
//   2. 车身中下部结冰：不规则多角破碎薄冰壳（z = 10..26 侧裙/中下甲板/转向架缘）+ 零星细小冰凌
//   3. 融化效果：车顶雪缘暗湿、侧壁顺流垂直融水细滴痕、主轨南侧边缘零星不规则融水小洼
// =========================================================================
function traceTrainSmoothClosed(ctx, pts) {
    const n = pts.length;
    ctx.beginPath();
    ctx.moveTo((pts[n - 1].x + pts[0].x) * 0.5, (pts[n - 1].y + pts[0].y) * 0.5);
    for (let i = 0; i < n; i++) {
        const cur = pts[i];
        const nxt = pts[(i + 1) % n];
        ctx.quadraticCurveTo(cur.x, cur.y, (cur.x + nxt.x) * 0.5, (cur.y + nxt.y) * 0.5);
    }
    ctx.closePath();
}

// 车顶水平面 (z = const) 不规则风吹小雪斑顶点
function buildTrainRoofSnowPts(cx, cy3d, rx, ry3d, z, seed) {
    const verts = 12;
    const pts = [];
    const biteA = trainHash(seed * 5.7) * Math.PI * 2;
    const tailA = (trainHash(seed * 8.3) > 0.5 ? 0.12 : Math.PI - 0.12) + (trainHash(seed * 3.1) - 0.5) * 0.45;
    for (let i = 0; i < verts; i++) {
        const a = (i / verts) * Math.PI * 2 + (trainHash(seed * 14.9 + i * 6.3) - 0.5) * 0.25;
        let rScale = 0.64 + (trainHash(seed * 21.1 + i * 9.1) - 0.5) * 0.56;
        const dB = Math.abs(Math.atan2(Math.sin(a - biteA), Math.cos(a - biteA)));
        const dT = Math.abs(Math.atan2(Math.sin(a - tailA), Math.cos(a - tailA)));
        if (dB < 0.60) rScale *= 0.45 + (dB / 0.60) * 0.48;
        if (dT < 0.52) rScale *= 1.15 + (1 - dT / 0.52) * 0.40;
        rScale = Math.max(0.32, Math.min(1.52, rScale));
        pts.push(proj3D(cx + Math.cos(a) * rx * rScale, cy3d + Math.sin(a) * ry3d * rScale, z));
    }
    return pts;
}

// SE 侧壁竖直平面 (y3d = hullHalfW) 不规则破碎薄冰壳顶点（多角折边 + 尖角凹缺，非规整椭圆）
function buildTrainSideIcePts(cx, cz, rx, rz, y3d, seed) {
    const verts = 10 + Math.floor(trainHash(seed * 4.3) * 3);
    const pts = [];
    const notchA = trainHash(seed * 6.1) * Math.PI * 2;
    const spurA = notchA + 1.55 + trainHash(seed * 9.7) * 1.1;
    const skew = (trainHash(seed * 11.3) - 0.5) * 0.45;
    for (let i = 0; i < verts; i++) {
        const a = (i / verts) * Math.PI * 2 + (trainHash(seed * 17.7 + i * 7.3) - 0.5) * 0.34;
        let rScale = 0.58 + trainHash(seed * 23.9 + i * 10.1) * 0.72;
        const dN = Math.abs(Math.atan2(Math.sin(a - notchA), Math.cos(a - notchA)));
        const dS = Math.abs(Math.atan2(Math.sin(a - spurA), Math.cos(a - spurA)));
        if (dN < 0.55) rScale *= 0.44 + (dN / 0.55) * 0.46;
        if (dS < 0.48) rScale *= 1.16 + (1 - dS / 0.48) * 0.38;
        const dx = Math.cos(a) * rx * rScale;
        const dz = Math.sin(a) * rz * rScale;
        const clampedZ = Math.max(EAST_ARMORED_TRAIN_SPEC.zSkirt + 0.3, Math.min(27.5, cz + dz));
        pts.push(proj3D(cx + dx + dz * skew, y3d, clampedZ));
    }
    return pts;
}

// 生成车顶“薄片状”不规则薄积雪层轮廓（宽长延展、自然风蚀收边与融缺凹湾，拒绝一团一块的厚坨感）
function buildTrainThinSnowSheetPts(x0, x1, y0, y1, z, seed) {
    const pts = [];
    const len = x1 - x0;
    const wid = y1 - y0;
    const stepsX = Math.max(5, Math.min(9, Math.round(len / 9.5)));
    const biteN = 0.18 + trainHash(seed * 3.7) * 0.64; // 北沿一处风蚀/融缺凹湾
    const biteS = 0.18 + trainHash(seed * 6.1) * 0.64; // 南沿一处融缺凹湾

    // 北沿（x0 -> x1）
    for (let i = 0; i <= stepsX; i++) {
        const u = i / stepsX;
        const endTaper = Math.sin(u * Math.PI);
        const h = (trainHash(seed * 11.3 + i * 7.1) - 0.5) * wid * 0.34;
        const dB = Math.abs(u - biteN);
        const bay = dB < 0.24 ? (1 - dB / 0.24) * wid * 0.28 : 0;
        const py = y0 + (1 - endTaper) * wid * 0.16 + h + bay;
        const px = x0 + u * len + (i === 0 || i === stepsX ? 0 : (trainHash(seed * 15.7 + i * 4.3) - 0.5) * 2.2);
        pts.push(proj3D(px, Math.min(y1 - 0.5, py), z));
    }
    // 东端柔和收尖
    const eastMidY = (y0 + y1) * 0.5 + (trainHash(seed * 19.1) - 0.5) * wid * 0.28;
    pts.push(proj3D(x1 + 1.4 + trainHash(seed * 21.3) * 2.2, eastMidY, z));
    // 南沿（x1 -> x0）
    for (let i = stepsX; i >= 0; i--) {
        const u = i / stepsX;
        const endTaper = Math.sin(u * Math.PI);
        const h = (trainHash(seed * 27.9 + i * 8.3) - 0.5) * wid * 0.34;
        const dB = Math.abs(u - biteS);
        const bay = dB < 0.26 ? (1 - dB / 0.26) * wid * 0.30 : 0;
        const py = y1 - (1 - endTaper) * wid * 0.16 + h - bay;
        const px = x0 + u * len + (i === 0 || i === stepsX ? 0 : (trainHash(seed * 31.1 + i * 5.9) - 0.5) * 2.2);
        pts.push(proj3D(px, Math.max(y0 + 0.5, py), z));
    }
    // 西端柔和收尖
    const westMidY = (y0 + y1) * 0.5 + (trainHash(seed * 37.3) - 0.5) * wid * 0.28;
    pts.push(proj3D(x0 - 1.4 - trainHash(seed * 41.7) * 2.2, westMidY, z));
    return pts;
}

// 主轨南/北道床外肩的不规则积雪小块、薄冰片、融水水洼与汇流细迹（严格落在道床肩部 |y3d| >= 11.2，绝不压盖钢轨顶面 ±8.5）
function drawMainTrackMeltDripsStatic(ctx) {
    const { zBallast, zSleeper } = EAST_ARMORED_TRAIN_SPEC;
    const zP = zBallast + 0.25;
    const zIce = zBallast + 0.52;
    const zSn = zSleeper + 0.14;

    // 1. 融水小洼（适中密度 13 处分散在南侧道床肩部，半透明深冷水面带柔和冷天光倒影）
    const puddles = [
        { cx: -486, cy: 14.1, rx: 8.8, ry: 2.3, seed: 35.1 },
        { cx: -412, cy: 14.2, rx: 9.4, ry: 2.5, seed: 41.2 },
        { cx: -328, cy: 13.9, rx: 8.8, ry: 2.4, seed: 47.6 },
        { cx: -228, cy: 14.2, rx: 9.2, ry: 2.4, seed: 53.7 },
        { cx: -136, cy: 13.9, rx: 8.6, ry: 2.3, seed: 60.8 },
        { cx: -32,  cy: 14.0, rx: 9.6, ry: 2.5, seed: 67.4 },
        { cx: 58,   cy: 14.2, rx: 8.8, ry: 2.4, seed: 74.3 },
        { cx: 146,  cy: 14.0, rx: 9.0, ry: 2.4, seed: 78.5 },
        { cx: 214,  cy: 14.2, rx: 9.2, ry: 2.4, seed: 81.9 },
        { cx: 304,  cy: 13.9, rx: 8.8, ry: 2.3, seed: 88.2 },
        { cx: 382,  cy: 14.1, rx: 9.4, ry: 2.5, seed: 94.5 },
        { cx: 458,  cy: 14.0, rx: 8.8, ry: 2.4, seed: 99.3 },
        { cx: -86,  cy: 14.2, rx: 8.6, ry: 2.3, seed: 64.1 },
    ];
    puddles.forEach((p) => {
        // 外圈暗湿润晕
        const rimPts = buildTrainRoofSnowPts(p.cx, p.cy, p.rx + 1.5, p.ry + 0.7, zP - 0.04, p.seed);
        traceTrainSmoothClosed(ctx, rimPts);
        ctx.fillStyle = 'rgba(4, 9, 15, 0.38)';
        ctx.fill();

        const pts = buildTrainRoofSnowPts(p.cx, p.cy, p.rx, p.ry, zP, p.seed);
        const cp = proj3D(p.cx, p.cy, zP);
        ctx.save();
        traceTrainSmoothClosed(ctx, pts);
        ctx.fillStyle = 'rgba(13, 31, 48, 0.58)';
        ctx.fill();
        ctx.clip();
        ctx.fillStyle = 'rgba(128, 178, 214, 0.22)';
        ctx.beginPath();
        ctx.ellipse(cp.x - p.rx * 0.10, cp.y - p.ry * 0.14, p.rx * 0.52, p.ry * 0.32, -0.16, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        traceTrainSmoothClosed(ctx, pts);
        ctx.strokeStyle = 'rgba(138, 188, 222, 0.24)';
        ctx.lineWidth = 0.50;
        ctx.stroke();
    });

    // 1B. 南侧道床外坡融水汇流细迹（6 条顺坡脚汇出）
    const shoulderRivulets = [
        [ [-438, 13.8], [-428, 15.6], [-416, 16.8] ],
        [ [-296, 13.9], [-284, 15.7], [-270, 16.9] ],
        [ [-132, 14.0], [-120, 15.7], [-106, 16.9] ],
        [ [36,   14.0], [48,   15.8], [62,   16.9] ],
        [ [218,  13.9], [230,  15.7], [244,  16.9] ],
        [ [394,  13.8], [406,  15.7], [420,  16.8] ],
    ];
    shoulderRivulets.forEach((chain) => {
        const pts = chain.map(([x, y]) => proj3D(x, y, zBallast + 0.1));
        ctx.strokeStyle = 'rgba(4, 9, 16, 0.48)';
        ctx.lineWidth = 1.65;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(110, 160, 198, 0.24)';
        ctx.lineWidth = 0.60;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y - 0.25);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y - 0.25);
        ctx.stroke();
    });

    // 2. 主轨外肩不规则碎薄冰片（适中 10 处沿南肩分布，清透折角多边形 + 细裂纹 + 游离碎冰，严守钢轨外侧 |y3d| >= 11.2）
    const shoulderIce = [
        { cx: -454, cy: 13.7, rx: 10.0, ry: 2.4, seed: 141.3 },
        { cx: -352, cy: 13.8, rx: 9.8,  ry: 2.4, seed: 147.9 },
        { cx: -268, cy: 13.7, rx: 10.4, ry: 2.5, seed: 152.7 },
        { cx: -166, cy: 13.6, rx: 9.8,  ry: 2.4, seed: 163.9 },
        { cx: -62,  cy: 13.8, rx: 10.0, ry: 2.4, seed: 169.4 },
        { cx: 34,   cy: 13.7, rx: 10.4, ry: 2.5, seed: 174.1 },
        { cx: 144,  cy: 13.7, rx: 10.0, ry: 2.4, seed: 185.6 },
        { cx: 254,  cy: 13.8, rx: 10.2, ry: 2.5, seed: 196.4 },
        { cx: 348,  cy: 13.7, rx: 9.8,  ry: 2.4, seed: 201.5 },
        { cx: 432,  cy: 13.6, rx: 10.4, ry: 2.5, seed: 207.8 },
    ];
    shoulderIce.forEach((ic) => {
        const verts = 10;
        const pts = [];
        for (let i = 0; i < verts; i++) {
            const a = (i / verts) * Math.PI * 2 + (trainHash(ic.seed * 7.3 + i * 5.1) - 0.5) * 0.28;
            const rs = 0.60 + trainHash(ic.seed * 13.1 + i * 8.9) * 0.64;
            const py = Math.max(11.2, ic.cy + Math.sin(a) * ic.ry * rs);
            pts.push(proj3D(ic.cx + Math.cos(a) * ic.rx * rs, py, zIce));
        }
        fillStrokePoly(ctx, pts, 'rgba(150, 204, 236, 0.25)', 'rgba(186, 226, 248, 0.35)', 0.48);
        const pA = proj3D(ic.cx - ic.rx * 0.42, ic.cy - 0.3, zIce + 0.04);
        const pB = proj3D(ic.cx + ic.rx * 0.08, ic.cy + 0.42, zIce + 0.04);
        const pC = proj3D(ic.cx + ic.rx * 0.44, ic.cy - 0.2, zIce + 0.04);
        ctx.strokeStyle = 'rgba(208, 238, 254, 0.40)';
        ctx.lineWidth = 0.42;
        ctx.beginPath();
        ctx.moveTo(pA.x, pA.y); ctx.lineTo(pB.x, pB.y); ctx.lineTo(pC.x, pC.y);
        ctx.stroke();

        // 1 枚游离小碎冰片
        const fs = ic.seed + 31.7;
        const fx = ic.cx + (trainHash(fs) > 0.5 ? 1 : -1) * (ic.rx * (0.95 + trainHash(fs + 1.1) * 0.30));
        const fy = Math.max(11.6, ic.cy + (trainHash(fs + 2.1) - 0.4) * 2.0);
        const sp = proj3D(fx, fy, zIce);
        ctx.fillStyle = 'rgba(168, 216, 244, 0.26)';
        ctx.beginPath();
        ctx.moveTo(sp.x - 1.6, sp.y - 0.4);
        ctx.lineTo(sp.x + 0.5, sp.y - 1.0);
        ctx.lineTo(sp.x + 1.8, sp.y + 0.5);
        ctx.lineTo(sp.x - 0.7, sp.y + 0.9);
        ctx.closePath();
        ctx.fill();
    });

    // 3. 主轨外肩不规则哑光积雪小块（平衡 17 处分散在南肩与端头及北肩间隙，半透明清晰可读，严避钢轨 ±8.5）
    const shoulderSnow = [
        // 南侧道床外肩沿线
        { cx: -494, cy: 14.1, rx: 9.8,  ry: 2.5, th: 0.78, seed: 211.4 },
        { cx: -418, cy: 14.3, rx: 10.4, ry: 2.5, th: 0.74, seed: 217.2 },
        { cx: -348, cy: 14.2, rx: 10.8, ry: 2.5, th: 0.74, seed: 223.7 },
        { cx: -268, cy: 14.3, rx: 10.2, ry: 2.4, th: 0.72, seed: 236.1 },
        { cx: -188, cy: 14.1, rx: 10.4, ry: 2.5, th: 0.74, seed: 244.5 },
        { cx: -102, cy: 14.2, rx: 10.8, ry: 2.5, th: 0.76, seed: 256.1 },
        { cx: -18,  cy: 14.3, rx: 9.8,  ry: 2.4, th: 0.72, seed: 262.4 },
        { cx: 64,   cy: 14.2, rx: 10.4, ry: 2.5, th: 0.74, seed: 274.0 },
        { cx: 142,  cy: 14.1, rx: 10.6, ry: 2.5, th: 0.74, seed: 279.8 },
        { cx: 232,  cy: 14.3, rx: 10.2, ry: 2.4, th: 0.72, seed: 291.2 },
        { cx: 318,  cy: 14.2, rx: 10.4, ry: 2.5, th: 0.74, seed: 298.4 },
        { cx: 396,  cy: 14.3, rx: 10.2, ry: 2.5, th: 0.74, seed: 311.1 },
        { cx: 458,  cy: 14.1, rx: 10.4, ry: 2.6, th: 0.78, seed: 317.4 },
        // 北侧道床肩部（两端与车厢间隙可见残雪）
        { cx: -500, cy: -13.6,rx: 8.8,  ry: 2.3, th: 0.74, seed: 320.5 },
        { cx: -346, cy: -13.8,rx: 9.2,  ry: 2.3, th: 0.70, seed: 323.8 },
        { cx: -10,  cy: -13.8,rx: 9.2,  ry: 2.3, th: 0.70, seed: 327.4 },
        { cx: 486,  cy: -13.4,rx: 9.2,  ry: 2.5, th: 0.76, seed: 329.1 }, // NE 车挡背风积雪
    ];
    shoulderSnow.forEach((d) => {
        const wetPts = buildTrainRoofSnowPts(d.cx + 0.3, d.cy + 0.3, d.rx + 1.6, d.ry + 0.65, zSn - 0.04, d.seed);
        traceTrainSmoothClosed(ctx, wetPts);
        ctx.fillStyle = 'rgba(5, 10, 16, 0.31)';
        ctx.fill();

        const fPts = buildTrainRoofSnowPts(d.cx, d.cy, d.rx + 1.1, d.ry + 0.5, zSn, d.seed + 1.3);
        traceTrainSmoothClosed(ctx, fPts);
        ctx.fillStyle = `rgba(192, 210, 226, ${(0.28 * d.th).toFixed(2)})`;
        ctx.fill();

        const bPts = buildTrainRoofSnowPts(d.cx, d.cy, d.rx * 0.91, d.ry * 0.86, zSn + 0.14, d.seed);
        traceTrainSmoothClosed(ctx, bPts);
        ctx.fillStyle = `rgba(226, 238, 248, ${(0.71 * d.th).toFixed(2)})`;
        ctx.fill();
    });
}

// 单节车厢冬日积雪（真实薄片状薄雪层）/ 中下部破碎结冰 / 融水滴痕（静态 2.5× 烘焙，严格跟随每节画家序）
const TRAIN_ICE_GLINT_ANCHORS = [];

function drawCarWinterWeatheringStatic(ctx, carIdx, x, w, role) {
    const { hullHalfW, roofHalfW, zSkirt, zEave, zRoof } = EAST_ARMORED_TRAIN_SPEC;
    const baseSeed = (carIdx + 1) * 37.3;

    // 辅助：在水平车顶/设备顶面上铺设一片薄薄的、半透明风蚀哑光薄雪片（无厚坨高光、清晰透出底层蓝灰涂装与铆缝）
    const drawThinRoofSnowSheet = (x0, x1, y0, y1, z, opacity, seed) => {
        // (a) 仅沿南向/融化侧留极淡湿润边，不画厚重黑边
        const meltPts = buildTrainThinSnowSheetPts(x0 + 0.4, x1 + 0.6, y0 + 0.5, y1 + 1.0, z - 0.03, seed);
        traceTrainSmoothClosed(ctx, meltPts);
        ctx.fillStyle = 'rgba(6, 13, 22, 0.20)';
        ctx.fill();

        // (b) 外延极薄粉雪霜雾过渡（自然羽化消融进车顶冷装甲）
        const apronPts = buildTrainThinSnowSheetPts(x0 - 1.4, x1 + 1.4, y0 - 0.9, y1 + 0.9, z, seed + 2.3);
        traceTrainSmoothClosed(ctx, apronPts);
        ctx.fillStyle = `rgba(198, 214, 228, ${(opacity * 0.34).toFixed(2)})`;
        ctx.fill();

        // (c) 薄片状哑光积雪主体（平薄半透明，透出下方迷彩与设备边界）
        const sheetPts = buildTrainThinSnowSheetPts(x0, x1, y0, y1, z + 0.10, seed);
        const midPt = proj3D((x0 + x1) * 0.5, (y0 + y1) * 0.5, z + 0.10);
        const spanY = Math.max(4, (y1 - y0) * 0.65);
        const sg = ctx.createLinearGradient(midPt.x, midPt.y - spanY, midPt.x, midPt.y + spanY);
        sg.addColorStop(0.0, `rgba(232, 240, 248, ${(opacity * 0.92).toFixed(2)})`);
        sg.addColorStop(0.55,`rgba(210, 223, 236, ${(opacity * 0.78).toFixed(2)})`);
        sg.addColorStop(1.0, `rgba(176, 194, 212, ${(opacity * 0.54).toFixed(2)})`);
        traceTrainSmoothClosed(ctx, sheetPts);
        ctx.fillStyle = sg;
        ctx.fill();

        // (d) 内部极轻的风吹条纹薄层（模拟真实风扫过平顶形成的薄雪深浅层次，绝非厚雪包）
        const len = x1 - x0;
        const wid = y1 - y0;
        if (len >= 16 && wid >= 4.2) {
            const innerPts = buildTrainThinSnowSheetPts(
                x0 + len * 0.10, x1 - len * 0.22,
                y0 + wid * 0.08, y0 + wid * 0.58,
                z + 0.16, seed + 9.1
            );
            traceTrainSmoothClosed(ctx, innerPts);
            ctx.fillStyle = `rgba(240, 246, 252, ${(opacity * 0.42).toFixed(2)})`;
            ctx.fill();
        }
    };

    // 1. 车顶薄片状真实薄雪层（保持薄片质感，在克制基础上微增一点点覆盖：每节 3~4 片轻薄延展薄雪，大片露出蓝灰装甲与设备细节）
    const roofSheetsByRole = {
        PASSENGER: [
            { x0: 12,  x1: 54,  y0: -10.6, y1: -5.5, z: zRoof + 0.08, op: 0.52 },
            { x0: 88,  x1: 136, y0: 5.0,   y1: 10.5, z: zRoof + 0.08, op: 0.49 },
            { x0: 110, x1: 144, y0: -10.5, y1: -6.0, z: zRoof + 0.08, op: 0.46 },
            { x0: 19,  x1: 40,  y0: -4.8,  y1: 1.8,  z: zRoof + 6.72, op: 0.48 }, // 供水箱顶薄雪片
        ],
        DINING: [
            // 避开热排烟罩/双烟囱，在后段平顶、南沿一处与空调顶留薄雪
            { x0: 84,  x1: 138, y0: -10.5, y1: -5.2, z: zRoof + 0.08, op: 0.52 },
            { x0: 114, x1: 148, y0: 5.2,   y1: 10.5, z: zRoof + 0.08, op: 0.46 },
            { x0: 88,  x1: 107, y0: -5.0,  y1: 1.6,  z: zRoof + 5.52, op: 0.46 },
        ],
        VIP: [
            // 沿天窗外侧留 2 片薄雪 + 前后空调顶极薄残雪（天窗玻璃完全清爽）
            { x0: 12,  x1: 56,  y0: -10.6, y1: -5.4, z: zRoof + 0.08, op: 0.52 },
            { x0: 76,  x1: 122, y0: 5.8,   y1: 10.6, z: zRoof + 0.08, op: 0.48 },
            { x0: 26,  x1: 41,  y0: -4.6,  y1: 1.4,  z: zRoof + 5.52, op: 0.44 },
            { x0: 119, x1: 134, y0: -4.4,  y1: 1.8,  z: zRoof + 5.52, op: 0.45 },
        ],
        CMD: [
            // 下层前后两处局部薄雪 + 上层指挥舱北侧局部薄雪（雷达与光电球周边清爽）
            { x0: 10,  x1: 44,  y0: -10.5, y1: -4.4, z: zRoof + 0.08, op: 0.50 },
            { x0: 128, x1: 152, y0: -9.6,  y1: -3.6, z: zRoof + 0.08, op: 0.46 },
            { x0: 55,  x1: 90,  y0: -7.7,  y1: -1.8, z: zRoof + 20.12, op: 0.52 },
        ],
        LOCO: [
            // 动力舱散热与双炮塔保持洁净，在首尾边角与机罩凉端留 3 条轻薄雪片
            { x0: 10,  x1: 48,  y0: -10.6, y1: -6.2, z: zRoof + 0.08, op: 0.48 },
            { x0: 110, x1: 148, y0: 6.0,   y1: 10.5, z: zRoof + 0.08, op: 0.46 },
            { x0: 91,  x1: 104, y0: -7.0,  y1: -0.6, z: zRoof + 9.10, op: 0.42 }, // 机罩凉端极薄残雪
        ],
        CARGO: [
            // 货舱北/南边沿各 1 条 + 步战车模块顶 1 片 + 驾驶室顶局部薄雪
            { x0: 12,  x1: 46,  y0: -10.6, y1: -5.8, z: zRoof + 0.08, op: 0.50 },
            { x0: 22,  x1: 58,  y0: 6.2,   y1: 10.6, z: zRoof + 0.08, op: 0.45 },
            { x0: 65,  x1: 89,  y0: -5.6,  y1: 2.6,  z: zRoof + 7.32, op: 0.48 },
            { x0: 98,  x1: 130, y0: -6.4,  y1: 4.8,  z: zRoof + 0.08, op: 0.52 },
        ],
    };
    const roofList = roofSheetsByRole[role] || [];
    roofList.forEach((sh, si) => {
        const s = baseSeed + si * 13.7 + 4.1;
        drawThinRoofSnowSheet(x + sh.x0, x + sh.x1, sh.y0, sh.y1, sh.z, sh.op, s);
    });

    // 近侧 BP-1 顶部倒角斜肩保留 1 处克制短薄雪檐（与侧壁融水自然呼应，不铺满肩线）
    const shX0 = x + 34 + (carIdx % 3) * 28;
    const shX1 = Math.min(role === 'CARGO' ? x + 128 : x + 144, shX0 + 27);
    const shPts = [
        proj3D(shX0, roofHalfW - 0.5, zRoof + 0.06),
        proj3D(shX1, roofHalfW - 0.5, zRoof + 0.06),
        proj3D(shX1 - 2.0, roofHalfW + 1.35, zRoof - 2.0),
        proj3D((shX0 + shX1) * 0.5, roofHalfW + 0.95, zRoof - 1.35),
        proj3D(shX0 + 1.8, roofHalfW + 1.45, zRoof - 2.05),
    ];
    traceTrainSmoothClosed(ctx, shPts);
    ctx.fillStyle = 'rgba(216, 230, 242, 0.28)';
    ctx.fill();

    // 2. 融化效果：自车顶斜肩/窗台顺流而下的垂直融水湿痕（每节增至 5 条长短深浅不一的湿迹 + 裙板底沿暗湿带）
    const dripXs = [
        x + 18.0 + (carIdx % 2) * 6.0,
        x + 48.0 + (carIdx % 3) * 5.0,
        x + 82.0 + (carIdx % 2) * 7.0,
        x + 112.0 - (carIdx % 3) * 4.0,
        x + 138.0 - (carIdx % 2) * 6.0,
    ];
    dripXs.forEach((dx, di) => {
        const ds = baseSeed + 51.3 + di * 9.7;
        const zTop = (di % 2 === 1) ? (zEave - 0.8) : (zEave - 5.0 - trainHash(ds) * 9.0);
        const zBot = zSkirt + 0.6 + trainHash(ds + 2.3) * 5.0;
        const pTop = proj3D(dx, hullHalfW + 0.14, zTop);
        const pBot = proj3D(dx, hullHalfW + 0.14, zBot);

        // 暗湿水痕主体
        ctx.strokeStyle = 'rgba(6, 13, 22, 0.38)';
        ctx.lineWidth = 1.35 + (di % 2) * 0.25;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(pTop.x, pTop.y);
        ctx.lineTo(pBot.x, pBot.y);
        ctx.stroke();

        // 湿润边缘微弱水膜反光
        ctx.strokeStyle = 'rgba(164, 214, 242, 0.22)';
        ctx.lineWidth = 0.45;
        ctx.beginPath();
        ctx.moveTo(pTop.x - 0.35, pTop.y);
        ctx.lineTo(pBot.x - 0.35, pBot.y);
        ctx.stroke();
    });
    // 裙板下沿零星融水湿暗段
    [x + 16, x + 76, x + 124].forEach((wx, wi) => {
        drawSideQuad(ctx, wx, wx + 22 + (wi % 2) * 6, hullHalfW + 0.13, zSkirt + 0.3, zSkirt + 3.0, 'rgba(6, 12, 20, 0.26)', null);
    });

    // 3. 车身中下部不规则破碎结冰（每节增至 3~4 处分散薄冰壳，半透明透出蓝灰涂装铆钉与门窗，附细小冰凌）
    const icePatches = [
        { ox: 20.0 + (carIdx % 2) * 8.0,  cz: 15.6, rx: 11.5, rz: 4.8 },
        { ox: 60.0 + (carIdx % 3) * 6.0,  cz: 14.0, rx: 10.5, rz: 4.3 },
        { ox: 102.0 + (carIdx % 2) * 7.0, cz: 15.2, rx: 12.2, rz: 4.7 },
    ];
    if (role === 'CARGO') {
        // 车头排障侧颊下部额外一处飞溅结冰
        icePatches.push({ ox: 138.0, cz: 15.0, rx: 8.6, rz: 4.4 });
    } else if (carIdx % 2 === 0) {
        icePatches.push({ ox: 140.0, cz: 14.6, rx: 9.2, rz: 4.1 });
    }

    icePatches.forEach((ip, ii) => {
        const s = baseSeed + 91.1 + ii * 17.3;
        const cx = x + ip.ox;
        const pts = buildTrainSideIcePts(cx, ip.cz, ip.rx, ip.rz, hullHalfW + 0.16, s);
        const center = proj3D(cx, hullHalfW + 0.16, ip.cz);

        // 冰壳边缘浅湿晕
        const wetPts = buildTrainSideIcePts(cx, ip.cz - 0.4, ip.rx + 1.5, ip.rz + 0.8, hullHalfW + 0.14, s);
        tracePoly(ctx, wetPts);
        ctx.fillStyle = 'rgba(5, 11, 18, 0.28)';
        ctx.fill();

        // 半透明破碎薄冰壳本体（折角轮廓，清晰透出下方蓝灰装甲）
        ctx.save();
        tracePoly(ctx, pts);
        const ig = ctx.createLinearGradient(center.x - ip.rx * 0.7, center.y - ip.rz, center.x + ip.rx * 0.7, center.y + ip.rz);
        ig.addColorStop(0.00, 'rgba(150, 206, 238, 0.17)');
        ig.addColorStop(0.38, 'rgba(206, 238, 255, 0.30)');
        ig.addColorStop(0.68, 'rgba(136, 196, 232, 0.18)');
        ig.addColorStop(1.00, 'rgba(194, 232, 252, 0.27)');
        ctx.fillStyle = ig;
        ctx.fill();
        ctx.clip();

        // 锐利玻璃态斜高光
        ctx.save();
        ctx.translate(center.x, center.y);
        ctx.rotate(-0.42);
        const sg = ctx.createLinearGradient(-ip.rx, 0, ip.rx, 0);
        sg.addColorStop(0.0, 'rgba(255, 255, 255, 0)');
        sg.addColorStop(0.45, 'rgba(228, 246, 255, 0.22)');
        sg.addColorStop(0.52, 'rgba(248, 253, 255, 0.36)');
        sg.addColorStop(0.60, 'rgba(216, 242, 255, 0.08)');
        sg.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = sg;
        ctx.fillRect(-ip.rx * 1.4, -ip.rz * 1.4, ip.rx * 2.8, ip.rz * 2.8);
        ctx.restore();

        // 1~2 条细冰裂纹
        const pA = proj3D(cx - ip.rx * 0.4, hullHalfW + 0.18, ip.cz + ip.rz * 0.3);
        const pB = proj3D(cx + ip.rx * 0.05, hullHalfW + 0.18, ip.cz - ip.rz * 0.1);
        const pC = proj3D(cx + ip.rx * 0.45, hullHalfW + 0.18, ip.cz + ip.rz * 0.15);
        ctx.strokeStyle = 'rgba(226, 246, 255, 0.46)';
        ctx.lineWidth = 0.42;
        ctx.beginPath();
        ctx.moveTo(pA.x, pA.y);
        ctx.lineTo(pB.x, pB.y);
        ctx.lineTo(pC.x, pC.y);
        ctx.stroke();

        ctx.restore();

        // 折角冰晶边线
        tracePoly(ctx, pts);
        ctx.strokeStyle = 'rgba(206, 236, 255, 0.34)';
        ctx.lineWidth = 0.48;
        ctx.stroke();

        // 裙板底沿挂着 3 根长短不一的细小尖冰凌（严格沿世界垂直向下 -z）
        for (let k = 0; k < 3; k++) {
            const ks = s + 19.3 + k * 7.1;
            const ix = cx + (k - 1) * (ip.rx * 0.52) + (trainHash(ks) - 0.5) * 2.4;
            const len = 2.1 + trainHash(ks + 3.1) * 2.9;
            const hw = 0.55 + trainHash(ks + 5.7) * 0.45;
            fillStrokePoly(ctx, [
                proj3D(ix - hw, hullHalfW + 0.17, zSkirt + 0.8),
                proj3D(ix + hw, hullHalfW + 0.17, zSkirt + 0.8),
                proj3D(ix + (trainHash(ks + 8.3) - 0.5) * 0.4, hullHalfW + 0.17, zSkirt + 0.8 - len),
            ], 'rgba(204, 236, 255, 0.54)', 'rgba(236, 248, 255, 0.42)', 0.35);
        }

        // 记录动态微光锚点（防重复，覆盖全部 6 节车厢）
        if (TRAIN_ICE_GLINT_ANCHORS.length < 24) {
            TRAIN_ICE_GLINT_ANCHORS.push({
                x: cx,
                z: ip.cz,
                rx: ip.rx * 0.72,
                rz: ip.rz * 0.55,
                phase: s * 0.37,
            });
        }
    });
}

// =========================================================================
// 整列 6 节静态层总装（统一世界垂直向上 2.5D 投影 + 严格由远到近画家遮挡序，2× 超采样烘焙）
// =========================================================================
function drawFullArmoredTrainStatic(ctx) {
    const spec = EAST_ARMORED_TRAIN_SPEC;
    const { cars, carLen } = spec;

    TRAIN_ICE_GLINT_ANCHORS.length = 0;

    // 1. 正交平直立体碎石道床、枕木、17px 真实比例双钢轨与 NE 端 3D 钢铁车挡 + 少量融水小洼
    drawTrackBedUnderTrain(ctx);
    drawMainTrackMeltDripsStatic(ctx);

    // 2. 严格由远到近（Painter's Order：Car 06 NE 远端 -> 风挡 -> Car 05 -> ... -> Car 01 SW 近端）
    //    因局部旋转角 -33.4°，NE 端屏幕 Y 更小（更远），SW 端屏幕 Y 更大（更近）；
    //    倒序绘制确保每节近侧车顶自然遮挡后方风挡与下一节车厢下端裙，彻底消除穿帮！
    for (let idx = cars.length - 1; idx >= 0; idx--) {
        const car = cars[idx];
        const opts = {
            isTail: idx === 0,
            isHead: idx === cars.length - 1,
            isThreeAxle: car.role === 'LOCO',
        };
        drawBaseArmoredHull(ctx, idx, car.x, carLen, opts);

        if (car.role === 'PASSENGER') {
            drawCar01PassengerCoachStatic(ctx, car.x, carLen);
        } else if (car.role === 'DINING') {
            drawCar02DiningBistroStatic(ctx, car.x, carLen);
        } else if (car.role === 'VIP') {
            drawCar03VipSuitesStatic(ctx, car.x, carLen);
        } else if (car.role === 'CMD') {
            drawCar04CommandStatic(ctx, car.x, carLen);
        } else if (car.role === 'LOCO') {
            drawCar05LocomotiveStatic(ctx, car.x, carLen);
        } else if (car.role === 'CARGO') {
            drawCar06CargoHeadStatic(ctx, car.x, carLen);
        }

        // 本节车厢克制冬日积雪（车顶）/ 破碎结冰（中下部）/ 融水滴痕（严格跟随画家遮挡序）
        drawCarWinterWeatheringStatic(ctx, idx, car.x, carLen, car.role);

        // 绘制本节车厢 SW 侧与前一节（更近）之间的 3D 装甲折棚风挡与缓冲器
        if (idx > 0) {
            drawVestibuleCoupler(ctx, cars[idx - 1].x + carLen, car.x);
        }
    }
}

// =========================================================================
// 动态层绘制：整车强化一档、幅度一眼可见、节奏真实不加速、全链路零 shadowBlur
//   1. 客舱（01）：逐窗明暗活动（含过道人影微暗波）+ 窗帘/遮光帘轻摆 + 车尾呼吸红灯
//   2. 餐车（02）：餐车暖光车窗 + 厨房双排烟口持续冒热气轻烟 + 偶尔高压蒸汽喷出
//   3. VIP 舱室（03）：全景大窗与天窗柔和香槟金呼吸灯 + 电动双开窗帘缓慢开合轻摆
//   4. 控制室（04）：大号搜索雷达持续旋转扫描（附青色扫描扇面）+ 光电球大幅摆动巡视 + 通讯链路灯
//   5. 动力舱（05）：首尾双联炮塔大角度错开巡视 + 明显炮管俯仰 + 浓厚排气热浪轻烟 + 可见克制怠速振动
//   6. 货舱（06）：车头双前照灯明确呼吸闪烁 + 两侧货门双拍状态警示灯
// =========================================================================
function drawTwinTurretDynamic(ctx, cx, cy, turretAngle, elevNorm) {
    const P = ARMORED_TRAIN_PALETTE;
    // elevNorm ∈ [-1, +1]：强化俯仰幅度（±3.2px 炮管投影长度伸缩与炮盾/炮耳微移，一眼可见）
    const barrelLen = 20.0 - elevNorm * 3.2;
    const mantletShift = -elevNorm * 1.1;

    // 1. 严格沿世界垂直下方向 (-PROJ_ZX * 5.2, -PROJ_ZY * 5.2) 挤出的 3D 炮塔下缘装甲侧裙
    //    保证炮塔在任意水平回转角下均与全车 21.8° 世界垂直向上透视完全统一！
    const skirtDx = -PROJ_ZX * 5.2;
    const skirtDy = -PROJ_ZY * 5.2;
    ctx.save();
    ctx.translate(cx + skirtDx, cy + skirtDy);
    ctx.rotate(turretAngle);
    ctx.fillStyle = 'rgba(3, 6, 12, 0.46)';
    ctx.beginPath();
    ctx.moveTo(-11.2, -7.8 + 1.2);
    ctx.lineTo(6.0, -8.4 + 1.2);
    ctx.lineTo(11.0, -4.8 + 1.2);
    ctx.lineTo(11.0, 4.8 + 1.2);
    ctx.lineTo(6.0, 8.4 + 1.2);
    ctx.lineTo(-11.2, 7.8 + 1.2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#131f2e';
    ctx.strokeStyle = P.outline;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-10.4, -7.6);
    ctx.lineTo(5.4, -8.2);
    ctx.lineTo(10.0, -4.8);
    ctx.lineTo(10.0, 4.8);
    ctx.lineTo(5.4, 8.2);
    ctx.lineTo(-10.4, 7.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 2. 炮塔顶面本体 + 俯仰双联机炮炮管
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(turretAngle);

    // 双联装机炮炮管（随俯仰明显伸缩投影长度，带多孔制退器与俯仰反光变化）
    [-2.9, 2.9].forEach((by) => {
        const shadowOff = 1.4 + Math.max(0, elevNorm) * 1.1;
        ctx.fillStyle = 'rgba(3, 6, 12, 0.45)';
        ctx.fillRect(8.2 + mantletShift, by - 0.8 + shadowOff, barrelLen, 2.2);
        ctx.fillStyle = P.gunDark;
        ctx.strokeStyle = P.outline;
        ctx.lineWidth = 0.6;
        ctx.fillRect(8.2 + mantletShift, by - 1.2, barrelLen, 2.4);
        ctx.strokeRect(8.2 + mantletShift, by - 1.2, barrelLen, 2.4);
        ctx.fillStyle = elevNorm > 0.2 ? P.hiSpecular : P.hiBevel;
        ctx.fillRect(9.2 + mantletShift, by - 0.7, Math.max(4, barrelLen - 3.5), 0.75);
        ctx.fillStyle = P.gunSteel;
        ctx.fillRect(8.8 + mantletShift, by - 1.55, 6.0, 3.1);
        ctx.fillStyle = '#0a0f18';
        ctx.fillRect(8.2 + mantletShift + barrelLen - 2.6, by - 1.55, 2.8, 3.1);
        ctx.fillStyle = P.hiSpecular;
        ctx.fillRect(8.2 + mantletShift + barrelLen - 1.9, by - 1.1, 0.85, 2.2);
    });

    // 装甲炮盾
    ctx.fillStyle = '#2d3f54';
    ctx.strokeStyle = P.outline;
    ctx.lineWidth = 0.8;
    ctx.fillRect(6.8 + mantletShift, -5.4, 4.2, 10.8);
    ctx.strokeRect(6.8 + mantletShift, -5.4, 4.2, 10.8);

    // 多面体倾斜焊接炮塔顶面
    const turGrad = ctx.createLinearGradient(0, -8.5, 0, 8.5);
    turGrad.addColorStop(0.0, '#486079');
    turGrad.addColorStop(0.45, P.armorHull);
    turGrad.addColorStop(1.0, '#162435');
    ctx.beginPath();
    ctx.moveTo(-10.4, -7.6);
    ctx.lineTo(5.4, -8.2);
    ctx.lineTo(9.8, -4.8);
    ctx.lineTo(9.8, 4.8);
    ctx.lineTo(5.4, 8.2);
    ctx.lineTo(-10.4, 7.6);
    ctx.closePath();
    ctx.fillStyle = turGrad;
    ctx.fill();
    ctx.strokeStyle = P.outline;
    ctx.lineWidth = 0.95;
    ctx.stroke();

    // 炮塔迷彩块
    ctx.fillStyle = P.camoOliveLight;
    ctx.beginPath();
    ctx.ellipse(-2.6, -1.8, 5.0, 3.0, 0.2, 0, Math.PI * 2);
    ctx.fill();

    // 观瞄窗与圆形指挥塔盖
    ctx.fillStyle = P.glassDeep;
    ctx.fillRect(2.8, -5.2, 3.4, 3.1);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.85)';
    ctx.fillRect(3.8, -4.6, 1.8, 1.7);

    ctx.fillStyle = P.armorRoof;
    ctx.strokeStyle = P.outline;
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.arc(-3.4, 1.8, 3.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(159, 179, 200, 0.56)';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(-8.8, -6.2);
    ctx.lineTo(4.8, -6.6);
    ctx.stroke();

    ctx.restore();
}

function drawFullArmoredTrainDynamic(ctx, time) {
    const P = ARMORED_TRAIN_PALETTE;
    const spec = EAST_ARMORED_TRAIN_SPEC;
    const { cars, carLen, hullHalfW, zRoof } = spec;

    const carCoach  = cars[0];
    const carDining = cars[1];
    const carVip    = cars[2];
    const carCmd    = cars[3];
    const carLoco   = cars[4];
    const carHead   = cars[5];

    const glowAmber = getGlowSprite('train_amber', 'rgba(254, 243, 199, 0.90)', 'rgba(250, 204, 21, 0.30)', 48);
    const glowWarm  = getGlowSprite('train_warm',  'rgba(255, 237, 178, 0.88)', 'rgba(245, 158, 11, 0.28)', 40);
    const glowGold  = getGlowSprite('train_gold',  'rgba(254, 249, 215, 0.88)', 'rgba(217, 179, 98, 0.30)', 44);
    const glowCool  = getGlowSprite('train_cool',  'rgba(232, 244, 255, 0.82)', 'rgba(147, 197, 253, 0.24)', 36);
    const glowRed   = getGlowSprite('train_red',   'rgba(254, 202, 202, 0.88)', 'rgba(239, 68, 68, 0.32)',  40);
    const glowCyan  = getGlowSprite('train_cyan',  'rgba(224, 242, 254, 0.88)', 'rgba(56, 189, 248, 0.32)', 36);
    const glowGreen = getGlowSprite('train_green', 'rgba(220, 252, 231, 0.88)', 'rgba(34, 197, 94, 0.30)',  32);

    // ---------------------------------------------------------------------
    // 1. Car 01 客舱（SE 侧壁 6 扇 3D 客窗）：逐窗明暗活动 + 人影经过 + 窗帘轻摆
    // ---------------------------------------------------------------------
    const walkerPos = ((time * 0.40) % 9.8) - 1.6;
    for (let wi = 0; wi < 6; wi++) {
        const wx = carCoach.x + 36.5 + wi * 16.4;
        const winW = 11.4;
        const seed = wi * 2.17 + 1.3;

        const slowWave = 0.5 + 0.5 * Math.sin(time * (0.42 + (wi % 3) * 0.14) + seed * 1.9);
        const midShift = 0.5 + 0.5 * Math.sin(time * 1.15 + seed * 3.1);
        let lit = 0.18 + 0.82 * Math.pow(slowWave * 0.72 + midShift * 0.28, 1.35);

        const distToWalker = Math.abs(wi - walkerPos);
        if (distToWalker < 0.85) {
            lit *= 0.32 + 0.68 * (distToWalker / 0.85);
        }

        drawSideQuad(ctx, wx + 1.0, wx + winW - 1.0, hullHalfW + 0.09, 23.6, 34.2, `rgba(224, 240, 255, ${(lit * 0.82).toFixed(3)})`, null);
        drawSideQuad(ctx, wx + 1.8, wx + winW - 1.8, hullHalfW + 0.10, 25.0, 32.8, `rgba(255, 250, 224, ${(lit * 0.52).toFixed(3)})`, null);

        if (glowCool && lit > 0.32) {
            const gp = proj3D(wx + winW * 0.5, hullHalfW, 28.9);
            ctx.save();
            ctx.globalAlpha = (lit - 0.25) * 0.44;
            ctx.drawImage(glowCool, gp.x - 8.0, gp.y - 6.8, 16.0, 13.6);
            ctx.restore();
        }

        // 侧面客窗遮光帘 / 小窗帘轻微摆动（精准贴合 3D 平行四边形窗框）
        if (wi % 2 === 0 || wi === 5) {
            const sway = Math.sin(time * (1.35 + (wi % 3) * 0.25) + seed * 2.4) * 1.05;
            const curtainW = 2.8 + sway * 0.65;
            const onLeft = (wi % 3 !== 1);
            const cx0 = onLeft ? (wx + 1.0) : (wx + winW - 1.0 - curtainW);
            drawSideQuad(ctx, cx0, cx0 + curtainW, hullHalfW + 0.11, 23.6, 34.2, 'rgba(26, 36, 52, 0.86)', null);
            const trimX = onLeft ? (cx0 + curtainW - 0.75) : cx0;
            drawSideQuad(ctx, trimX, trimX + 0.75, hullHalfW + 0.12, 23.6, 34.2, 'rgba(148, 163, 184, 0.68)', null);
        }
    }
    // 尾端卫生间磨砂小窗间歇占用灯
    const wcOcc = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(time * 0.36 + 1.4));
    drawSideQuad(ctx, carCoach.x + 14.5, carCoach.x + 19.5, hullHalfW + 0.09, 25.5, 33.0, `rgba(254, 243, 199, ${(wcOcc * 0.66).toFixed(3)})`, null);

    // ---------------------------------------------------------------------
    // 2. Car 02 餐车（SE 侧壁 5 扇暖光窗 + 车顶双 3D 排烟筒世界垂直冒热气与高压蒸汽）
    // ---------------------------------------------------------------------
    const diningWins = [
        { rx: 40.5, rw: 11.6, z0: 23.6, z1: 34.2, hasMullion: false },
        { rx: 58.0, rw: 15.4, z0: 23.2, z1: 34.6, hasMullion: true },
        { rx: 78.4, rw: 15.4, z0: 23.2, z1: 34.6, hasMullion: true },
        { rx: 98.8, rw: 15.4, z0: 23.2, z1: 34.6, hasMullion: true },
        { rx: 119.2, rw: 15.4, z0: 23.2, z1: 34.6, hasMullion: true },
    ];
    diningWins.forEach((dw, wi) => {
        const wx = carDining.x + dw.rx;
        const warmFlicker = 0.78 + 0.22 * Math.sin(time * (1.25 + wi * 0.19) + wi * 1.7);
        drawSideQuad(ctx, wx + 1.1, wx + dw.rw - 1.1, hullHalfW + 0.09, dw.z0, dw.z1, `rgba(251, 191, 36, ${(0.76 * warmFlicker).toFixed(3)})`, null);
        drawSideQuad(ctx, wx + 2.0, wx + dw.rw - 2.0, hullHalfW + 0.10, dw.z0 + 1.6, dw.z1 - 1.6, `rgba(255, 247, 205, ${(0.68 * warmFlicker).toFixed(3)})`, null);
        if (dw.hasMullion) {
            drawSideQuad(ctx, wx + dw.rw * 0.5 - 0.45, wx + dw.rw * 0.5 + 0.45, hullHalfW + 0.12, dw.z0 - 0.4, dw.z1 + 0.4, '#1e293b', null);
        }
        if (glowWarm) {
            const gp = proj3D(wx + dw.rw * 0.5, hullHalfW, (dw.z0 + dw.z1) * 0.5);
            ctx.save();
            ctx.globalAlpha = 0.44 * warmFlicker;
            ctx.drawImage(glowWarm, gp.x - (dw.rw * 0.5 + 2.4), gp.y - 7.2, dw.rw + 4.8, 14.4);
            ctx.restore();
        }
    });

    // 厨房车顶双立式不锈钢排烟筒口（z = 60.3）持续沿世界垂直上方冒热气轻烟 + 每 6.8s 高压蒸汽喷出
    const kStackX = carDining.x + 49.2;
    const kStackZ = zRoof + 8.0 + 6.8; // 60.3
    const kStackY3ds = [-3.8, 3.8];
    ctx.save();
    kStackY3ds.forEach((sy3d, sIdx) => {
        for (let pi = 0; pi < 4; pi++) {
            const phase = (time * 0.56 + pi / 4 + sIdx * 0.37) % 1.0;
            const px3 = kStackX - phase * 14.0 + Math.sin(time * 2.0 + pi * 1.9 + sIdx) * 1.4;
            const py3 = sy3d + (sIdx === 0 ? -1.4 : 1.0) * phase;
            const pz3 = kStackZ + phase * 24.0; // 严格沿世界垂直上方升腾
            const p = proj3D(px3, py3, pz3);
            const radius = 2.0 + phase * 4.2;
            const alpha = Math.sin(phase * Math.PI) * 0.35;
            ctx.fillStyle = `rgba(232, 240, 248, ${alpha.toFixed(3)})`;
            ctx.beginPath();
            ctx.ellipse(p.x, p.y, radius * 1.15, radius * 0.86, -0.25, 0, Math.PI * 2);
            ctx.fill();
        }
    });

    const steamPeriod = 6.8;
    const steamCycleIdx = Math.floor(time / steamPeriod);
    const steamLocalT = time - steamCycleIdx * steamPeriod;
    if (steamLocalT < 1.55) {
        const burstEnv = Math.sin((steamLocalT / 1.55) * Math.PI);
        const activeSy3d = kStackY3ds[steamCycleIdx % 2];
        for (let si = 0; si < 5; si++) {
            const p = Math.max(0, Math.min(1, (steamLocalT - si * 0.14) / 0.95));
            if (p <= 0 || p >= 1) continue;
            const bp = proj3D(kStackX - p * 18.0 + Math.sin(si * 2.1 + time * 5.0) * 1.3, activeSy3d, kStackZ + p * 34.0);
            const br = 2.6 + p * 5.8;
            const ba = Math.sin(p * Math.PI) * 0.56 * (0.55 + 0.45 * burstEnv);
            ctx.fillStyle = `rgba(248, 252, 255, ${ba.toFixed(3)})`;
            ctx.beginPath();
            ctx.ellipse(bp.x, bp.y, br * 1.22, br * 0.90, -0.35, 0, Math.PI * 2);
            ctx.fill();
        }
        const mp = proj3D(kStackX, activeSy3d, kStackZ);
        ctx.fillStyle = `rgba(255, 255, 255, ${(burstEnv * 0.65).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(mp.x, mp.y, 2.2 + burstEnv * 1.1, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();

    // ---------------------------------------------------------------------
    // 3. Car 03 VIP 舱室（SE 侧壁 3 扇宽大 VIP 全景窗 + 电动丝绒窗帘 + 车顶双天窗）
    // ---------------------------------------------------------------------
    for (let wi = 0; wi < 3; wi++) {
        const wx = carVip.x + 31.0 + wi * 36.0;
        const winW = 26.4;
        const innerX0 = wx + 1.0;
        const innerX1 = wx + winW - 1.0;
        const z0 = 21.8;
        const z1 = 35.8;

        const breathe = 0.44 + 0.56 * (0.5 + 0.5 * Math.sin(time * (0.92 - wi * 0.08) + wi * 2.05));
        const drapeCycle = 0.5 + 0.5 * Math.sin(time * (0.48 + wi * 0.07) + wi * 2.35);
        const drapeSway = Math.sin(time * 1.15 + wi * 1.9) * 0.48;
        const panelW = 2.4 + drapeCycle * 5.8 + drapeSway;

        drawSideQuad(ctx, innerX0, innerX1, hullHalfW + 0.09, z0, z1, `rgba(254, 240, 199, ${(0.78 * breathe).toFixed(3)})`, null);
        drawSideQuad(ctx, innerX0 + 2.0, innerX1 - 2.0, hullHalfW + 0.10, z0 + 2.0, z1 - 2.0, `rgba(245, 208, 128, ${(0.56 * breathe).toFixed(3)})`, null);

        // 左右对称深酒红金边电动丝绒窗帘
        drawSideQuad(ctx, innerX0, innerX0 + panelW, hullHalfW + 0.11, z0, z1, '#3b1d2a', null);
        drawSideQuad(ctx, innerX1 - panelW, innerX1, hullHalfW + 0.11, z0, z1, '#3b1d2a', null);
        drawSideQuad(ctx, innerX0 + panelW - 0.9, innerX0 + panelW, hullHalfW + 0.12, z0, z1, 'rgba(234, 197, 114, 0.90)', null);
        drawSideQuad(ctx, innerX1 - panelW, innerX1 - panelW + 0.9, hullHalfW + 0.12, z0, z1, 'rgba(234, 197, 114, 0.90)', null);

        // 保留三联全景细竖梃
        drawSideQuad(ctx, wx + winW * 0.34, wx + winW * 0.34 + 0.95, hullHalfW + 0.14, 21.2, 36.4, '#627d98', null);
        drawSideQuad(ctx, wx + winW * 0.66, wx + winW * 0.66 + 0.95, hullHalfW + 0.14, 21.2, 36.4, '#627d98', null);

        if (glowGold) {
            const openRatio = Math.max(0.28, 1.0 - drapeCycle * 0.52);
            const gp = proj3D(wx + winW * 0.5, hullHalfW, 28.8);
            ctx.save();
            ctx.globalAlpha = 0.50 * breathe * openRatio;
            ctx.drawImage(glowGold, gp.x - 15.8, gp.y - 8.4, 31.6, 16.8);
            ctx.restore();
        }
    }
    // VIP 车顶 2 组套房天窗同步柔和呼吸光 + 侧门智能门禁微光点
    [carVip.x + 62.0, carVip.x + 98.0].forEach((cx, idx) => {
        const skyBreathe = 0.38 + 0.62 * (0.5 + 0.5 * Math.sin(time * 0.86 + idx * 2.1 + 0.6));
        const zSky = zRoof + 5.2;
        drawTopQuad(ctx, cx - 8.2, cx + 8.2, -3.1, 3.1, zSky, `rgba(254, 240, 199, ${(0.36 * skyBreathe).toFixed(3)})`, null);
        if (glowGold) {
            const sp = proj3D(cx, 0, zSky);
            ctx.save();
            ctx.globalAlpha = 0.30 * skyBreathe;
            ctx.drawImage(glowGold, sp.x - 13.0, sp.y - 7.5, 26.0, 15.0);
            ctx.restore();
        }
    });
    [carVip.x + 16.75, carVip.x + carLen - 16.75].forEach((dx, idx) => {
        const doorPulse = 0.5 + 0.5 * Math.sin(time * 1.4 + idx * 1.6);
        const dp = proj3D(dx, hullHalfW + 0.14, 34.8);
        ctx.fillStyle = `rgba(125, 211, 252, ${(0.50 + 0.45 * doorPulse).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(dp.x, dp.y, 0.95, 0, Math.PI * 2);
        ctx.fill();
    });

    // ---------------------------------------------------------------------
    // 4. Car 04 控制室（上层指挥舱观察窗蓝光 + 3D 圆柱座搜索雷达旋转 + 光电球摆动）
    // ---------------------------------------------------------------------
    const bridgePulse = 0.55 + 0.45 * Math.sin(time * 1.6);
    const cupX0 = carCmd.x + 48.0;
    const cupHalfW = 9.6;
    const zCupBot = zRoof;
    const zCupTop = zRoof + 20.0; // 65.5
    drawSideQuad(ctx, cupX0 + 11.2, cupX0 + 70.8, cupHalfW + 0.09, zCupBot + 6.6, zCupTop - 5.4, `rgba(56, 189, 248, ${(0.32 + 0.34 * bridgePulse).toFixed(3)})`, null);
    for (let bx = cupX0 + 25.0; bx < cupX0 + 68.0; bx += 15.0) {
        drawSideQuad(ctx, bx, bx + 2.4, cupHalfW + 0.13, zCupBot + 5.0, zCupTop - 3.8, '#243548', null);
    }
    [carCmd.x + 26.0, carCmd.x + 52.0, carCmd.x + 78.0, carCmd.x + 135.5].forEach((wx, idx) => {
        const p = 0.45 + 0.55 * Math.sin(time * 1.8 + idx * 1.3);
        drawSideQuad(ctx, wx + 1.2, wx + 9.3, hullHalfW + 0.10, 26.5, 32.5, `rgba(56, 189, 248, ${(0.24 + 0.28 * p).toFixed(3)})`, null);
    });

    // 车顶搜索雷达（严格对齐 3D 圆柱基座顶面圆心 proj3D(x + 80.5, 0, 74.5)）
    const radarP = proj3D(carCmd.x + 80.5, 0, zCupTop + 9.0);
    const radarAng = time * 1.10;
    ctx.save();
    ctx.translate(radarP.x, radarP.y);
    ctx.rotate(radarAng);

    const sweepGrad = ctx.createRadialGradient(0, 0, 2.0, 0, 0, 16.5);
    sweepGrad.addColorStop(0.0, 'rgba(56, 189, 248, 0.34)');
    sweepGrad.addColorStop(0.65, 'rgba(56, 189, 248, 0.14)');
    sweepGrad.addColorStop(1.0, 'rgba(56, 189, 248, 0.0)');
    ctx.fillStyle = sweepGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 16.5, -0.34, 0.34);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(3, 6, 12, 0.46)';
    ctx.fillRect(-14.6, -1.6 + 1.4, 29.2, 4.0);
    ctx.fillStyle = '#33485e';
    ctx.strokeStyle = P.outline;
    ctx.lineWidth = 0.8;
    traceRoundRect(ctx, -14.6, -2.0, 29.2, 4.0, 1.0);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#d8e4f0';
    ctx.fillRect(-13.2, -1.4, 26.4, 1.4);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-13.6, -0.75, 1.5, 1.5);
    ctx.fillRect(12.1, -0.75, 1.5, 1.5);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-3.0, -2.2, 6.0, 4.4);
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(0, 0, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const radarStrobe = Math.pow(Math.max(0, Math.sin(time * 2.85)), 6);
    if (radarStrobe > 0.06 && glowRed) {
        ctx.save();
        ctx.globalAlpha = 0.48 + radarStrobe * 0.52;
        ctx.drawImage(glowRed, radarP.x - 6.8, radarP.y - 6.8, 13.6, 13.6);
        ctx.fillStyle = '#fecaca';
        ctx.beginPath();
        ctx.arc(radarP.x, radarP.y, 1.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    // 光电球转塔（严格对齐 3D 支架顶面 proj3D(x + 114.5, 0, 72.0)）
    const eoP = proj3D(carCmd.x + 114.5, 0, zCupTop + 6.5);
    const eoAng = Math.sin(time * 0.72 - 0.4) * 1.18 + Math.sin(time * 2.16 - 1.2) * 0.18;
    ctx.save();
    ctx.translate(eoP.x, eoP.y);
    ctx.rotate(eoAng);

    const eoConeGrad = ctx.createLinearGradient(3.5, 0, 16.5, 0);
    eoConeGrad.addColorStop(0.0, 'rgba(56, 189, 248, 0.34)');
    eoConeGrad.addColorStop(1.0, 'rgba(56, 189, 248, 0.0)');
    ctx.fillStyle = eoConeGrad;
    ctx.beginPath();
    ctx.moveTo(3.5, -1.7);
    ctx.lineTo(16.5, -5.6);
    ctx.lineTo(16.5, 5.6);
    ctx.lineTo(3.5, 1.7);
    ctx.closePath();
    ctx.fill();

    const eoGrad = ctx.createRadialGradient(-1.4, -1.4, 0.5, 0, 0, 4.9);
    eoGrad.addColorStop(0.0, '#8ba0b8');
    eoGrad.addColorStop(0.55, '#2b3d52');
    eoGrad.addColorStop(1.0, '#0f172a');
    ctx.fillStyle = eoGrad;
    ctx.strokeStyle = P.outline;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(0, 0, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#060c14';
    ctx.fillRect(1.9, -2.6, 2.6, 5.2);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(2.7, -1.8, 1.4, 1.5);
    ctx.fillStyle = '#c084fc';
    ctx.fillRect(2.7, 0.4, 1.4, 1.3);
    ctx.restore();

    // ---------------------------------------------------------------------
    // 5. Car 05 动力舱（3D 圆柱炮座双联炮塔巡视俯仰 + 散热暖光 + 怠速微振 + 排气轻烟）
    // ---------------------------------------------------------------------
    const zTurretTop = zRoof + 7.0; // 52.5
    const aftTurP = proj3D(carLoco.x + 28.0, 0, zTurretTop);
    const aftYaw = -Math.PI * 0.58 + Math.sin(time * 0.46 + 0.4) * 0.94 + Math.sin(time * 1.38 + 1.2) * 0.08;
    const aftElev = Math.sin(time * 0.82 + 1.1);
    drawTwinTurretDynamic(ctx, aftTurP.x, aftTurP.y, aftYaw, aftElev);

    const foreTurP = proj3D(carLoco.x + carLen - 28.0, 0, zTurretTop);
    const foreYaw = -Math.PI * 0.26 + Math.sin(time * 0.56 + 2.6) * 0.88 + Math.sin(time * 1.68 + 0.5) * 0.08;
    const foreElev = Math.sin(time * 0.70 + 3.7);
    drawTwinTurretDynamic(ctx, foreTurP.x, foreTurP.y, foreYaw, foreElev);

    // 柴油机散热格栅引擎温热呼吸光（车顶 + SE 侧壁）
    const engX0 = carLoco.x + 54.0;
    const zEngTop = zRoof + 9.0; // 54.5
    const engGlowAlpha = 0.14 + 0.10 * Math.sin(time * 2.3);
    const engGlowStyle = `rgba(251, 146, 60, ${engGlowAlpha.toFixed(3)})`;
    drawTopQuad(ctx, engX0 + 5.0, engX0 + 27.0, -6.6, -1.4, zEngTop + 0.15, engGlowStyle, null);
    drawTopQuad(ctx, engX0 + 5.0, engX0 + 27.0,  1.4,  6.6, zEngTop + 0.15, engGlowStyle, null);
    drawSideQuad(ctx, carLoco.x + 49.0, carLoco.x + 75.0, hullHalfW + 0.11, 19.2, 35.0, engGlowStyle, null);
    drawSideQuad(ctx, carLoco.x + 80.0, carLoco.x + 91.5, hullHalfW + 0.11, 19.2, 35.0, engGlowStyle, null);

    // 柴油机怠速微振（作用于双立式排气管口与机罩检修盖高光）
    const lope = 0.72 + 0.28 * Math.sin(time * 5.2);
    const idleVibX = Math.sin(time * 32.0) * 0.36 * lope;
    const idleVibY = Math.cos(time * 39.0) * 0.40 * lope;
    const exX = engX0 + 31.5; // carLoco.x + 85.5
    const exZ = zEngTop + 5.5; // 60.0
    const exY3ds = [-4.4, 4.4];

    ctx.save();
    ctx.translate(idleVibX, idleVibY);
    exY3ds.forEach((ey3d) => {
        const ep = proj3D(exX, ey3d, exZ);
        ctx.fillStyle = '#070a0f';
        ctx.beginPath();
        ctx.arc(ep.x, ep.y, 1.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(186, 204, 224, 0.72)';
        ctx.lineWidth = 0.7;
        ctx.stroke();
        ctx.fillStyle = `rgba(251, 146, 60, ${(0.22 + 0.18 * Math.sin(time * 9.5 + ey3d)).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(ep.x, ep.y, 1.05, 0, Math.PI * 2);
        ctx.fill();
    });
    drawTopQuad(ctx, engX0 + 34.0, engX0 + 47.0, -6.5, -1.1, zEngTop + 2.9, null, 'rgba(159, 179, 200, 0.42)', 0.65);
    drawTopQuad(ctx, engX0 + 34.0, engX0 + 47.0,  1.1,  6.5, zEngTop + 2.9, null, 'rgba(159, 179, 200, 0.42)', 0.65);
    ctx.restore();

    // 柴油机排气热浪折射圈 + 饱满轻烟（严格沿世界垂直上方升腾并微向车尾飘散）
    ctx.save();
    exY3ds.forEach((ey3d, stackIdx) => {
        for (let hi = 0; hi < 2; hi++) {
            const hp = (time * 1.15 + hi * 0.5 + stackIdx * 0.25) % 1.0;
            const hrp = proj3D(exX - hp * 6.5, ey3d, exZ + hp * 12.0);
            ctx.strokeStyle = `rgba(226, 232, 240, ${(Math.sin(hp * Math.PI) * 0.22).toFixed(3)})`;
            ctx.lineWidth = 0.75;
            ctx.beginPath();
            ctx.ellipse(hrp.x, hrp.y, 2.2 + hp * 3.8, 1.6 + hp * 2.6, -0.3, 0, Math.PI * 2);
            ctx.stroke();
        }
        for (let pi = 0; pi < 5; pi++) {
            const phase = (time * 0.58 + pi / 5 + stackIdx * 0.43) % 1.0;
            const sp = proj3D(
                exX - phase * 20.0 + Math.sin(time * 2.4 + pi * 1.9 + stackIdx) * 1.6,
                ey3d + (stackIdx === 0 ? -1.4 : 1.0) * phase,
                exZ + phase * 30.0
            );
            const radius = 2.4 + phase * 5.0;
            const alpha = Math.sin(phase * Math.PI) * 0.36;
            ctx.fillStyle = `rgba(186, 202, 218, ${alpha.toFixed(3)})`;
            ctx.beginPath();
            ctx.ellipse(sp.x, sp.y, radius * 1.22, radius * 0.86, -0.35, 0, Math.PI * 2);
            ctx.fill();
        }
    });
    ctx.restore();

    // ---------------------------------------------------------------------
    // 6. Car 06 BP-1/TG16 车头经典苏式"倒品字"三前照灯 + 货门警示灯 & Car 01 SW 尾红灯 & LED
    // ---------------------------------------------------------------------
    const headXR = carHead.x + carLen - 4.0;
    const xRoofR = headXR - 21.5;
    const xBeltR = headXR - 4.2;
    const zNoseBelt = 25.5;
    const headBreathe = 0.48 + 0.52 * (0.5 + 0.5 * Math.sin(time * 2.25));

    // (a1) 车顶前额中央大型装甲探照灯（прожектор）呼吸光束（严格沿铁轨正前方向对称投射）
    const topLampP = proj3D(xRoofR + 3.4, 0, zRoof + 3.0);
    if (glowAmber) {
        ctx.save();
        ctx.globalAlpha = 0.90 * headBreathe;
        ctx.drawImage(glowAmber, topLampP.x - 8.2, topLampP.y - 8.2, 16.4, 16.4);
        ctx.restore();
    }
    const topBeamGrad = ctx.createLinearGradient(topLampP.x + 0.5, topLampP.y, topLampP.x + 11.0, topLampP.y);
    topBeamGrad.addColorStop(0.0, `rgba(254, 243, 199, ${(0.74 * headBreathe).toFixed(3)})`);
    topBeamGrad.addColorStop(1.0, 'rgba(254, 243, 199, 0.0)');
    ctx.fillStyle = topBeamGrad;
    ctx.beginPath();
    ctx.moveTo(topLampP.x + 0.4, topLampP.y - 1.5);
    ctx.lineTo(topLampP.x + 11.0, topLampP.y - 4.4);
    ctx.lineTo(topLampP.x + 11.0, topLampP.y + 4.4);
    ctx.lineTo(topLampP.x + 0.4, topLampP.y + 1.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fffbeb';
    ctx.globalAlpha = 0.72 + 0.28 * headBreathe;
    ctx.beginPath();
    ctx.arc(topLampP.x, topLampP.y, 1.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1.0;

    // (a2) 鼻梁下沿左右对称缓冲梁前照灯（буферные фонари，对轨 y3d = ±8.5）
    [-8.5, 8.5].forEach((ly3d) => {
        const lp = proj3D(xBeltR + 1.8, ly3d, zNoseBelt - 0.9);
        if (glowAmber) {
            ctx.save();
            ctx.globalAlpha = 0.86 * headBreathe;
            ctx.drawImage(glowAmber, lp.x - 6.0, lp.y - 6.0, 12.0, 12.0);
            ctx.restore();
        }
        const beamGrad = ctx.createLinearGradient(lp.x + 0.4, lp.y, lp.x + 3.4, lp.y);
        beamGrad.addColorStop(0.0, `rgba(254, 243, 199, ${(0.72 * headBreathe).toFixed(3)})`);
        beamGrad.addColorStop(1.0, 'rgba(254, 243, 199, 0.0)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(lp.x + 0.4, lp.y - 1.3);
        ctx.lineTo(lp.x + 3.4, lp.y - 3.2);
        ctx.lineTo(lp.x + 3.4, lp.y + 3.2);
        ctx.lineTo(lp.x + 0.4, lp.y + 1.3);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fffbeb';
        ctx.globalAlpha = 0.68 + 0.32 * headBreathe;
        ctx.beginPath();
        ctx.arc(lp.x, lp.y, 1.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1.0;
    });

    // (b) Car 01 客舱 SW 暴露端面双红尾灯（精准贴合车尾端面 xL = carCoach.x + 4.4）
    const tailXL = carCoach.x + 4.4;
    const tailPulse = 0.38 + 0.62 * (0.5 + 0.5 * Math.sin(time * 2.1));
    [-8.6, 8.6].forEach((ly3d) => {
        const tp = proj3D(tailXL - 0.25, ly3d, 23.9);
        if (glowRed) {
            ctx.save();
            ctx.globalAlpha = 0.92 * tailPulse;
            ctx.drawImage(glowRed, tp.x - 6.2, tp.y - 6.2, 12.4, 12.4);
            ctx.restore();
        }
        ctx.fillStyle = '#ff6b6b';
        ctx.globalAlpha = 0.55 + 0.45 * tailPulse;
        ctx.beginPath();
        ctx.arc(tp.x, tp.y, 1.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1.0;
    });

    // (c) 车厢功能状态指示灯（全部由 proj3D 精确锚定）
    const cargoDoubleBeat = Math.max(
        Math.pow(Math.max(0, Math.sin(time * 3.2)), 6),
        Math.pow(Math.max(0, Math.sin(time * 3.2 - 0.65)), 6) * 0.85
    );
    const leds = [
        { p: proj3D(carCmd.x + 131.0, -4.6, zCupTop + 0.4), sprite: glowCyan,  core: '#bae6fd', a: 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(time * 2.4)), r: 1.15 },
        { p: proj3D(carCmd.x + 131.0,  4.6, zCupTop + 0.4), sprite: glowGreen, core: '#bbf7d0', a: 0.65 + 0.35 * (0.5 + 0.5 * Math.sin(time * 1.6 + 1.1)), r: 1.1 },
        { p: proj3D(carCmd.x + 26.0,   0.0, zRoof + 6.2),   sprite: glowCyan,  core: '#7dd3fc', a: 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(time * 3.6 + 0.5), 3), r: 1.2 },
        { p: proj3D(carLoco.x + 56.5, -7.2, zEngTop + 0.4), sprite: glowAmber, core: '#fde68a', a: 0.50 + 0.50 * (0.5 + 0.5 * Math.sin(time * 2.1 + 2.0)), r: 1.15 },
        { p: proj3D(carLoco.x + 103.5, 7.2, zEngTop + 0.4), sprite: glowGreen, core: '#86efac', a: 0.65 + 0.35 * (0.5 + 0.5 * Math.sin(time * 1.5)), r: 1.1 },
        // 货舱大型侧面推拉货门上滑轨两侧双拍警示灯 + 车顶装卸锁闭灯
        { p: proj3D(carHead.x + 36.2, hullHalfW + 0.2, 39.8), sprite: glowAmber, core: '#fef08a', a: 0.24 + 0.76 * cargoDoubleBeat, r: 1.25 },
        { p: proj3D(carHead.x + 87.8, hullHalfW + 0.2, 39.8), sprite: glowAmber, core: '#fef08a', a: 0.24 + 0.76 * cargoDoubleBeat, r: 1.25 },
        { p: proj3D(carHead.x + 110.5, -8.5, zRoof + 0.4),    sprite: glowGreen, core: '#bbf7d0', a: 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(time * 2.25 + 1.2)), r: 1.15 },
        { p: proj3D(carHead.x + 110.5,  8.5, zRoof + 0.4),    sprite: glowAmber, core: '#fef08a', a: 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(time * 2.25)), r: 1.15 },
    ];
    leds.forEach((l) => {
        if (l.sprite) {
            ctx.save();
            ctx.globalAlpha = l.a * 0.82;
            ctx.drawImage(l.sprite, l.p.x - 5.2, l.p.y - 5.2, 10.4, 10.4);
            ctx.restore();
        }
        ctx.fillStyle = l.core;
        ctx.globalAlpha = Math.min(1, l.a + 0.18);
        ctx.beginPath();
        ctx.arc(l.p.x, l.p.y, l.r || 1.05, 0, Math.PI * 2);
        ctx.fill();
    });
    // (d) 车身中下部破碎冰壳随环境光线缓慢微弱反光（与铁道冰面动态一致的克制节奏）
    for (let i = 0; i < TRAIN_ICE_GLINT_ANCHORS.length; i++) {
        const a = TRAIN_ICE_GLINT_ANCHORS[i];
        const wave = 0.5 + 0.5 * Math.sin(time * 0.72 + a.phase);
        const shift = Math.sin(time * 0.38 + a.phase) * a.rx * 0.25;
        const gp = proj3D(a.x + shift, hullHalfW + 0.19, a.z);
        const alpha = 0.04 + 0.12 * Math.pow(wave, 2.4);
        ctx.save();
        ctx.translate(gp.x, gp.y);
        ctx.rotate(-0.42);
        const g = ctx.createLinearGradient(-a.rx * 0.55, 0, a.rx * 0.55, 0);
        g.addColorStop(0.0, 'rgba(235, 248, 255, 0)');
        g.addColorStop(0.5, `rgba(240, 250, 255, ${alpha.toFixed(3)})`);
        g.addColorStop(1.0, 'rgba(235, 248, 255, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(-a.rx * 0.55, -a.rz * 0.55, a.rx * 1.1, a.rz * 1.1);
        ctx.restore();
    }
    ctx.globalAlpha = 1.0;
}

// L8 东侧房间 6 节满编 2.5D 装甲列车静态 2.5× 超采样烘焙缓存（配合 1.14× 放大仍保持 >2.1× 屏幕锐度）
// 覆盖正交平直铁轨（未缩放 SW -512 .. NE +498）与上层指挥舱/天线/雷达抬升高度（y = -16 .. +66）
const SHARED_TRAIN_MIN_X = -524;
const SHARED_TRAIN_MAX_X = 512;
const SHARED_TRAIN_MIN_Y = -16;
const SHARED_TRAIN_MAX_Y = 66;
const SHARED_TRAIN_BOX_W = SHARED_TRAIN_MAX_X - SHARED_TRAIN_MIN_X; // 1036
const SHARED_TRAIN_BOX_H = SHARED_TRAIN_MAX_Y - SHARED_TRAIN_MIN_Y; // 82
const SHARED_TRAIN_CACHE_KEY = '__l8EastArmoredTrainStatic_v13';

function getSharedArmoredTrainStaticCanvas() {
    if (window[SHARED_TRAIN_CACHE_KEY]) return window[SHARED_TRAIN_CACHE_KEY];
    const SS = 2.5;
    const off = document.createElement('canvas');
    off.width = Math.ceil(SHARED_TRAIN_BOX_W * SS);
    off.height = Math.ceil(SHARED_TRAIN_BOX_H * SS);
    const octx = off.getContext('2d');
    octx.save();
    octx.scale(SS, SS);
    octx.translate(-SHARED_TRAIN_MIN_X, -SHARED_TRAIN_MIN_Y);
    drawFullArmoredTrainStatic(octx);
    octx.restore();
    window[SHARED_TRAIN_CACHE_KEY] = off;
    return off;
}

// =========================================================================
// 导出 1：Level 8 东侧房间 6 节满编装甲列车道具工厂（纯视觉无碰撞）
// =========================================================================
export function getEastArmoredTrainProp(opts = {}) {
    const spec = EAST_ARMORED_TRAIN_SPEC;
    const originX = opts.originX ?? spec.originX;
    const originY = opts.originY ?? spec.originY;
    const angle = opts.angle ?? spec.angle;
    const uniformScale = spec.uniformScale;
    const scaleShiftX = spec.scaleShiftX;
    const scaleShiftY = spec.scaleShiftY;
    const yGround = spec.yGround;

    // 计算经 1.14× 等比例放大与居中平移后的世界轴对齐包围盒，确保视口剔除精准不裁切
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const corners = [
        [SHARED_TRAIN_MIN_X, SHARED_TRAIN_MIN_Y],
        [SHARED_TRAIN_MAX_X, SHARED_TRAIN_MIN_Y],
        [SHARED_TRAIN_MAX_X, SHARED_TRAIN_MAX_Y],
        [SHARED_TRAIN_MIN_X, SHARED_TRAIN_MAX_Y],
    ].map(([lx, ly]) => {
        const sx = lx * uniformScale + scaleShiftX;
        const sy = (ly - yGround) * uniformScale + yGround + scaleShiftY;
        return {
            x: originX + sx * cosA - sy * sinA,
            y: originY + sx * sinA + sy * cosA,
        };
    });
    const worldMinX = Math.min(...corners.map(c => c.x));
    const worldMaxX = Math.max(...corners.map(c => c.x));
    const worldMinY = Math.min(...corners.map(c => c.y));
    const worldMaxY = Math.max(...corners.map(c => c.y));

    return {
        type: 'east_armored_train',
        cx: (worldMinX + worldMaxX) * 0.5,
        cy: (worldMinY + worldMaxY) * 0.5,
        x: worldMinX,
        y: worldMinY,
        w: worldMaxX - worldMinX,
        h: worldMaxY - worldMinY,
        label: 'EAST BAY ARMORED TRAIN (6-CAR BP-1 MODERN)',
        displayName: 'ARMORED TRAIN',
        noCollision: true,
        hideLabel: true,
        draw: (ctx) => {
            // 视口剔除
            const camX = Math.max(0, window.cameraX || 0);
            const camY = Math.max(0, window.cameraY || 0);
            const vw = (typeof window !== 'undefined' && window.innerWidth) ? window.innerWidth : 1920;
            const vh = (typeof window !== 'undefined' && window.innerHeight) ? window.innerHeight : 1080;
            if (worldMaxX + 40 < camX || worldMinX - 40 > camX + vw || worldMaxY + 40 < camY || worldMinY - 40 > camY + vh) {
                return;
            }

            const staticCanvas = getSharedArmoredTrainStaticCanvas();
            const time = (typeof performance !== 'undefined' && performance.now)
                ? (performance.now() * 0.001)
                : ((Date.now() - MODULE_START_MS) * 0.001);

            ctx.save();
            ctx.translate(originX, originY);
            ctx.rotate(angle);
            ctx.translate(scaleShiftX, scaleShiftY);
            ctx.translate(0, yGround);
            ctx.scale(uniformScale, uniformScale);
            ctx.translate(0, -yGround);
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(staticCanvas, SHARED_TRAIN_MIN_X, SHARED_TRAIN_MIN_Y, SHARED_TRAIN_BOX_W, SHARED_TRAIN_BOX_H);
            drawFullArmoredTrainDynamic(ctx, time);
            ctx.restore();
        },
    };
}

// =========================================================================
// 导出 2：车站关（level2_subway）北侧轨道 6 节装甲列车 —— 简化偏卡通风格 + 准确蓝灰迷彩
//   - 车站关地面为暖沙褐 #A88E7D 且 ZONE C 顶层叠加 6% 琥珀色罩层 rgba(245,158,11,0.06)，
//     直接照搬极暗底色+大面积墨绿会在画面上偏成暗灰绿/黑块；此处做冷蓝灰校准，
//     使最终落屏色彩与 L8 / 列车关实测低饱和冷蓝灰迷彩观感严格一致
//   - 迷彩控制为 ~30% 利落硬边折角军用分块（深蓝灰 + 浅钢蓝灰为主，点缀克制冷灰绿），蓝灰本体占绝对主体
//   - 编组顺序与朝向不变（西/左 → 东/右）：
//       01 客舱 → 02 餐车 → 03 VIP 舱室 → 04 控制室 → 05 动力舱 → 06 货舱（车头）
// =========================================================================
export function drawStationNorthArmoredTrain(ctx, p) {
    const P = ARMORED_TRAIN_PALETTE;
    // 车站关落屏蓝灰校准色板（补偿暖沙地面与 ZONE C 6% 琥珀罩层的去蓝偏灰效应，使落屏色相稳定在 209°–211°、饱和度 ~31–34%，呈现纯正军用蓝灰）
    const S = {
        hullLit:     '#4e749c', // 上斜甲受光蓝灰（落屏 #587793，清晰冷钢蓝灰）
        hullUpper:   '#355a82', // 主车顶冷蓝灰（落屏 #415e7b，纯正蓝灰）
        hullMid:     '#27496e', // 车体主色蓝灰（落屏 #334e68，纯正蓝灰）
        hullLower:   '#1c3858', // 下侧深蓝灰（落屏 #293e53，对标列车关 #243b53）
        hullShade:   '#132842', // 下斜甲暗面蓝灰（落屏 #212f3f）
        roofTop:     '#466d94', // 车顶设备/炮塔受光蓝灰（落屏 #50708c）
        roofMid:     '#315478', // 车顶设备中调蓝灰（落屏 #3d5972）
        roofDark:    '#1a334f', // 凹槽/座圈深蓝灰（落屏 #273a4b）
        camoDark:    '#142a44', // 迷彩深海军蓝灰折块
        camoLight:   '#5d84ab', // 迷彩浅钢蓝灰折块
        camoMoss:    '#223d46', // 迷彩冷青灰暗块（不发灰、不发草绿）
        outline:     '#0c1a2b', // 清晰深海军钢蓝描边
        trimSteel:   '#82a3c4', // 冷钢蓝灰饰条/环框
        bevelLit:    'rgba(166, 202, 236, 0.50)',
        bevelShade:  'rgba(10, 22, 38, 0.24)',
    };

    const time = (typeof performance !== 'undefined' && performance.now)
        ? (performance.now() * 0.001)
        : ((Date.now() - MODULE_START_MS) * 0.001);

    const glowAmber = getGlowSprite('st_amber', 'rgba(254, 243, 199, 0.90)', 'rgba(250, 204, 21, 0.32)', 32);
    const glowRed   = getGlowSprite('st_red',   'rgba(254, 202, 202, 0.90)', 'rgba(239, 68, 68, 0.34)',  28);
    const glowCyan  = getGlowSprite('st_cyan',  'rgba(224, 242, 254, 0.88)', 'rgba(56, 189, 248, 0.32)', 28);

    // 6 组利落硬边折角蓝灰迷彩模板（面积克制在 ~28–32%，保留 70% 蓝灰装甲主体）
    const CAMO_PATTERNS = [
        [
            { c: S.camoDark,  a: 0.78, pts: [[-0.02, 0.0], [0.22, 0.0], [0.14, 0.48], [-0.02, 0.38]] },
            { c: S.camoLight, a: 0.62, pts: [[0.34, 0.0], [0.56, 0.0], [0.48, 0.40], [0.28, 0.28]] },
            { c: S.camoMoss,  a: 0.56, pts: [[0.72, 0.56], [0.96, 0.44], [1.02, 1.02], [0.66, 1.02]] },
        ],
        [
            { c: S.camoLight, a: 0.60, pts: [[0.06, 0.58], [0.30, 0.44], [0.36, 1.02], [0.02, 1.02]] },
            { c: S.camoDark,  a: 0.78, pts: [[0.44, 0.0], [0.68, 0.0], [0.60, 0.46], [0.38, 0.32]] },
            { c: S.camoMoss,  a: 0.54, pts: [[0.78, 0.0], [1.02, 0.0], [1.02, 0.42], [0.84, 0.34]] },
        ],
        [
            { c: S.camoDark,  a: 0.76, pts: [[-0.02, 0.52], [0.24, 0.40], [0.30, 1.02], [-0.02, 1.02]] },
            { c: S.camoMoss,  a: 0.54, pts: [[0.38, 0.0], [0.60, 0.0], [0.52, 0.42], [0.32, 0.30]] },
            { c: S.camoLight, a: 0.62, pts: [[0.70, 0.54], [0.98, 0.42], [1.02, 1.02], [0.64, 1.02]] },
        ],
        [
            { c: S.camoMoss,  a: 0.54, pts: [[-0.02, 0.0], [0.20, 0.0], [0.26, 0.44], [-0.02, 0.52]] },
            { c: S.camoDark,  a: 0.76, pts: [[0.24, 0.60], [0.52, 0.48], [0.58, 1.02], [0.18, 1.02]] },
            { c: S.camoLight, a: 0.62, pts: [[0.74, 0.0], [1.02, 0.0], [1.02, 0.46], [0.78, 0.38]] },
        ],
        [
            { c: S.camoLight, a: 0.62, pts: [[-0.02, 0.0], [0.24, 0.0], [0.18, 0.44], [-0.02, 0.34]] },
            { c: S.camoDark,  a: 0.78, pts: [[0.36, 0.54], [0.62, 0.42], [0.68, 1.02], [0.30, 1.02]] },
            { c: S.camoMoss,  a: 0.54, pts: [[0.76, 0.0], [1.02, 0.0], [1.02, 0.40], [0.70, 0.28]] },
        ],
        [
            { c: S.camoDark,  a: 0.78, pts: [[-0.02, 0.0], [0.22, 0.0], [0.28, 0.46], [-0.02, 0.54]] },
            { c: S.camoLight, a: 0.62, pts: [[0.34, 0.56], [0.60, 0.44], [0.66, 1.02], [0.28, 1.02]] },
            { c: S.camoMoss,  a: 0.54, pts: [[0.58, 0.0], [0.80, 0.0], [0.74, 0.40], [0.52, 0.28]] },
        ],
    ];

    ctx.save();

    // 1. 车站关同款轨道与枕木道床（与南侧原版客运地铁轨枕语言一致）
    const trackX = p.x - 12;
    const trackW = p.w + 24;
    const trackY = p.y;
    const trackH = p.h;

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(trackX, trackY + 2, trackW, trackH - 4);

    ctx.fillStyle = '#334155';
    for (let sx = trackX + 2; sx < trackX + trackW - 2; sx += 12) {
        ctx.fillRect(sx, trackY + 2, 4, trackH - 4);
    }

    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(trackX, trackY + 4, trackW, 2);
    ctx.fillRect(trackX, trackY + trackH - 6, trackW, 2);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(trackX, trackY + 4.5, trackW, 0.8);
    ctx.fillRect(trackX, trackY + trackH - 5.5, trackW, 0.8);

    // 站台侧黄色安全警示盲道线（紧贴北侧列车南缘）
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(p.x - 6, p.y + p.h + 1, p.w + 12, 2);

    // 2. 六节等长编组几何（与南侧地铁等高 carH = p.h - 6 = 24px，满铺 p.w）
    const carCount = 6;
    const padX = 3;
    const gap = 3.5;
    const carW = (p.w - padX * 2 - gap * (carCount - 1)) / carCount;
    const carY = p.y + 3;
    const carH = p.h - 6;
    const carMidY = carY + carH * 0.5;

    // 车厢连接折棚风挡 ×5
    for (let i = 0; i < carCount - 1; i++) {
        const gx = p.x + padX + (i + 1) * carW + i * gap;
        ctx.fillStyle = '#132236';
        ctx.fillRect(gx - 0.8, carY + 3.5, gap + 1.6, carH - 7);
        ctx.fillStyle = S.trimSteel;
        ctx.fillRect(gx + gap * 0.5 - 0.5, carY + 4.5, 1.0, carH - 9);
    }

    // 逐节绘制：0=客舱, 1=餐车, 2=VIP舱室, 3=控制室, 4=动力舱, 5=货舱（车头）
    for (let i = 0; i < carCount; i++) {
        const cx = p.x + padX + i * (carW + gap);
        const isTail = (i === 0);
        const isHead = (i === carCount - 1);

        // 车底简洁投影
        ctx.fillStyle = 'rgba(5, 10, 18, 0.44)';
        ctx.fillRect(cx + 1.5, carY + 2.0, carW, carH);

        // 车体轮廓（简化偏卡通干净大形）
        ctx.save();
        ctx.beginPath();
        if (isHead) {
            ctx.moveTo(cx + 2, carY);
            ctx.lineTo(cx + carW - 7.5, carY);
            ctx.lineTo(cx + carW, carY + 5.0);
            ctx.lineTo(cx + carW, carY + carH - 5.0);
            ctx.lineTo(cx + carW - 7.5, carY + carH);
            ctx.lineTo(cx + 2, carY + carH);
            ctx.lineTo(cx, carY + carH - 2);
            ctx.lineTo(cx, carY + 2);
            ctx.closePath();
        } else if (isTail) {
            traceRoundRect(ctx, cx, carY, carW, carH, [5, 2, 2, 5]);
        } else {
            traceRoundRect(ctx, cx, carY, carW, carH, 2.0);
        }

        // 纯正冷蓝灰倾斜装甲渐变（落屏稳定呈现军用蓝灰，不偏普通灰、不偏绿）
        const bodyGrad = ctx.createLinearGradient(cx, carY, cx, carY + carH);
        bodyGrad.addColorStop(0.00, S.hullLit);
        bodyGrad.addColorStop(0.20, S.hullUpper);
        bodyGrad.addColorStop(0.54, S.hullMid);
        bodyGrad.addColorStop(0.84, S.hullLower);
        bodyGrad.addColorStop(1.00, S.hullShade);
        ctx.fillStyle = bodyGrad;
        ctx.fill();

        // 利落硬边折角军用蓝灰迷彩斑块（30% 覆盖率，蓝灰本体清晰主导）
        ctx.save();
        ctx.clip();
        const pattern = CAMO_PATTERNS[i % CAMO_PATTERNS.length];
        pattern.forEach((poly) => {
            ctx.globalAlpha = poly.a;
            ctx.fillStyle = poly.c;
            ctx.beginPath();
            poly.pts.forEach(([u, v], idx) => {
                const px = cx + u * carW;
                const py = carY + v * carH;
                if (idx === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
            });
            ctx.closePath();
            ctx.fill();
        });
        ctx.globalAlpha = 1.0;

        // 上下倾斜装甲明暗折带与钢板高光棱线（呼应 BP-1 / 列车关重甲防撞条）
        ctx.fillStyle = 'rgba(166, 202, 236, 0.18)';
        ctx.fillRect(cx, carY, carW, 3.0);
        ctx.fillStyle = S.bevelShade;
        ctx.fillRect(cx, carY + carH - 2.8, carW, 2.8);
        ctx.strokeStyle = S.bevelLit;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(cx + 2, carY + 3.0);
        ctx.lineTo(cx + carW - (isHead ? 8 : 2), carY + 3.0);
        ctx.stroke();
        ctx.restore();

        // 清晰偏卡通暗钢蓝外描边
        ctx.strokeStyle = S.outline;
        ctx.lineWidth = 1.25;
        ctx.stroke();
        ctx.restore();

        // -----------------------------------------------------------------
        // 按每节定位绘制标志性简化大件 + 卡通幅度动态（统一蓝灰冷钢色系）
        // -----------------------------------------------------------------
        if (i === 0) {
            // === 01 客舱：整齐 5 扇车窗排 + 蓝灰空调顶块 + 逐窗明暗闪烁 + 车尾呼吸红灯 ===
            const winCount = 5;
            const winSpan = carW - 14;
            const winStep = winSpan / winCount;
            const winW = Math.max(4.5, winStep - 3.0);
            for (let wi = 0; wi < winCount; wi++) {
                const wx = cx + 8 + wi * winStep;
                const lit = 0.40 + 0.60 * (0.5 + 0.5 * Math.sin(time * 1.45 + wi * 1.5));
                [carY + 1.4, carY + carH - 4.6].forEach((wy) => {
                    ctx.fillStyle = S.outline;
                    ctx.fillRect(wx, wy, winW, 3.2);
                    ctx.fillStyle = `rgba(186, 230, 253, ${(0.42 + 0.58 * lit).toFixed(2)})`;
                    ctx.fillRect(wx + 0.8, wy + 0.7, winW - 1.6, 1.8);
                });
            }
            // 简洁蓝灰车顶空调块 ×2
            ctx.fillStyle = S.roofTop;
            ctx.strokeStyle = S.outline;
            ctx.lineWidth = 0.85;
            traceRoundRect(ctx, cx + carW * 0.24, carMidY - 4.0, carW * 0.22, 8.0, 1.6);
            ctx.fill(); ctx.stroke();
            traceRoundRect(ctx, cx + carW * 0.56, carMidY - 4.0, carW * 0.22, 8.0, 1.6);
            ctx.fill(); ctx.stroke();
            ctx.fillStyle = S.roofDark;
            ctx.beginPath();
            ctx.arc(cx + carW * 0.35, carMidY, 2.2, 0, Math.PI * 2);
            ctx.arc(cx + carW * 0.67, carMidY, 2.2, 0, Math.PI * 2);
            ctx.fill();

            // 车尾双红呼吸尾灯
            const tailP = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * 2.5));
            [carY + 4.5, carY + carH - 6.8].forEach((ly) => {
                if (glowRed) {
                    ctx.save();
                    ctx.globalAlpha = 0.85 * tailP;
                    ctx.drawImage(glowRed, cx - 3.5, ly - 3.5, 9.5, 9.5);
                    ctx.restore();
                }
                ctx.fillStyle = '#ef4444';
                ctx.fillRect(cx + 0.5, ly, 2.2, 2.5);
            });

        } else if (i === 1) {
            // === 02 餐车：醒目蓝灰厨房排烟罩与双排烟孔（卡通白烟飘出）+ 暖黄餐窗 + 黄色补给边条 ===
            const hoodW = Math.max(12, carW * 0.28);
            ctx.fillStyle = S.roofTop;
            ctx.strokeStyle = S.outline;
            ctx.lineWidth = 0.9;
            traceRoundRect(ctx, cx + 6, carMidY - 5.8, hoodW, 11.6, 1.8);
            ctx.fill(); ctx.stroke();
            ctx.fillStyle = S.roofDark;
            ctx.fillRect(cx + 8, carMidY - 4.2, hoodW * 0.34, 8.4);

            // 左侧补给门警示边条
            ctx.fillStyle = P.hazardYellow;
            ctx.fillRect(cx + 2.2, carY + 1.2, 2.2, 3.0);
            ctx.fillRect(cx + 2.2, carY + carH - 4.2, 2.2, 3.0);

            const stackX = cx + 6 + hoodW * 0.66;
            [carMidY - 2.9, carMidY + 2.9].forEach((sy, sIdx) => {
                ctx.fillStyle = S.trimSteel;
                ctx.strokeStyle = S.outline;
                ctx.lineWidth = 0.7;
                ctx.beginPath();
                ctx.arc(stackX, sy, 2.2, 0, Math.PI * 2);
                ctx.fill(); ctx.stroke();
                ctx.fillStyle = S.outline;
                ctx.beginPath();
                ctx.arc(stackX, sy, 1.1, 0, Math.PI * 2);
                ctx.fill();
                // 卡通清晰白烟团持续飘出
                for (let pi = 0; pi < 3; pi++) {
                    const ph = (time * 0.75 + pi / 3 + sIdx * 0.45) % 1.0;
                    const px = stackX - ph * 11.5;
                    const py = sy - ph * 5.2 + (sIdx === 0 ? -1.4 : 1.4) * ph;
                    const pr = 1.6 + ph * 3.0;
                    ctx.fillStyle = `rgba(241, 245, 249, ${(Math.sin(ph * Math.PI) * 0.62).toFixed(2)})`;
                    ctx.beginPath();
                    ctx.arc(px, py, pr, 0, Math.PI * 2);
                    ctx.fill();
                }
            });

            // 中右段 3 扇暖黄餐车观景窗
            const dStart = cx + hoodW + 10;
            const dSpan = Math.max(18, carW - hoodW - 14);
            const dStep = dSpan / 3;
            const dWinW = Math.max(5.5, dStep - 3.0);
            for (let wi = 0; wi < 3; wi++) {
                const wx = dStart + wi * dStep;
                const warmP = 0.72 + 0.28 * Math.sin(time * 1.9 + wi * 1.6);
                [carY + 1.4, carY + carH - 4.8].forEach((wy) => {
                    ctx.fillStyle = S.outline;
                    ctx.fillRect(wx, wy, dWinW, 3.4);
                    ctx.fillStyle = `rgba(253, 224, 71, ${warmP.toFixed(2)})`;
                    ctx.fillRect(wx + 0.9, wy + 0.7, dWinW - 1.8, 2.0);
                });
            }

        } else if (i === 2) {
            // === 03 VIP 舱室：2 扇标志性超宽合金框大窗（柔和金光呼吸+双开窗帘）+ 蓝灰天窗 ===
            const vipWinW = Math.max(12, carW * 0.34);
            const xs = [cx + carW * 0.12, cx + carW * 0.54];
            const vipBreathe = 0.52 + 0.48 * (0.5 + 0.5 * Math.sin(time * 1.15));
            const curtainSlide = 0.5 + 0.5 * Math.sin(time * 0.65);
            const cPanel = 1.6 + curtainSlide * (vipWinW * 0.24);

            xs.forEach((wx) => {
                [carY + 1.1, carY + carH - 5.1].forEach((wy) => {
                    // 拉丝蓝灰合金外框
                    ctx.fillStyle = S.trimSteel;
                    ctx.fillRect(wx - 0.8, wy, vipWinW + 1.6, 4.0);
                    ctx.fillStyle = S.outline;
                    ctx.fillRect(wx, wy + 0.6, vipWinW, 2.8);
                    // 奢华香槟金柔和呼吸灯光
                    ctx.fillStyle = `rgba(254, 240, 138, ${(0.55 + 0.45 * vipBreathe).toFixed(2)})`;
                    ctx.fillRect(wx + 0.8, wy + 1.0, vipWinW - 1.6, 2.0);
                    // 双开红金窗帘
                    ctx.fillStyle = '#5b2333';
                    ctx.fillRect(wx + 0.8, wy + 1.0, cPanel, 2.0);
                    ctx.fillRect(wx + vipWinW - 0.8 - cPanel, wy + 1.0, cPanel, 2.0);
                });
            });

            // 车顶洁净双圆角蓝灰隔音天窗块
            [cx + carW * 0.32, cx + carW * 0.68].forEach((tx) => {
                ctx.fillStyle = S.roofTop;
                ctx.strokeStyle = S.outline;
                ctx.lineWidth = 0.85;
                traceRoundRect(ctx, tx - carW * 0.13, carMidY - 4.5, carW * 0.26, 9.0, 2.0);
                ctx.fill(); ctx.stroke();
                ctx.fillStyle = `rgba(254, 243, 199, ${(0.24 + 0.30 * vipBreathe).toFixed(2)})`;
                ctx.fillRect(tx - carW * 0.08, carMidY - 2.1, carW * 0.16, 4.2);
            });

        } else if (i === 3) {
            // === 04 控制室：双层蓝灰指挥舱大形 + 旋转雷达 + 摆动光电球 + 简洁天线 ===
            ctx.fillStyle = S.roofMid;
            ctx.strokeStyle = S.outline;
            ctx.lineWidth = 0.8;
            ctx.fillRect(cx + 5, carMidY - 5.2, Math.max(7, carW * 0.14), 10.4);
            ctx.strokeRect(cx + 5, carMidY - 5.2, Math.max(7, carW * 0.14), 10.4);
            ctx.strokeStyle = S.trimSteel;
            ctx.lineWidth = 0.95;
            ctx.beginPath();
            ctx.moveTo(cx + 12, carMidY - 5.5); ctx.lineTo(cx + 4, carMidY - 8.5);
            ctx.moveTo(cx + 12, carMidY + 5.5); ctx.lineTo(cx + 4, carMidY + 8.5);
            ctx.stroke();

            // 凸起双层指挥舱主体（蓝灰受光渐变，立体层次清晰）
            const cupX = cx + carW * 0.26;
            const cupW = carW * 0.62;
            const cupGrad = ctx.createLinearGradient(cupX, carMidY - 8.2, cupX, carMidY + 8.2);
            cupGrad.addColorStop(0.0, '#567ea6');
            cupGrad.addColorStop(0.55, S.roofTop);
            cupGrad.addColorStop(1.0, S.hullMid);
            ctx.fillStyle = cupGrad;
            ctx.strokeStyle = S.outline;
            ctx.lineWidth = 1.1;
            traceRoundRect(ctx, cupX, carMidY - 8.2, cupW, 16.4, 2.6);
            ctx.fill(); ctx.stroke();
            // 环绕装甲观察窗
            ctx.fillStyle = P.glassDeep;
            ctx.fillRect(cupX + cupW - 3.8, carMidY - 5.6, 2.8, 11.2);
            ctx.fillStyle = P.glassTint;
            ctx.fillRect(cupX + cupW - 3.2, carMidY - 5.0, 1.6, 10.0);
            ctx.fillRect(cupX + 6, carMidY - 7.3, cupW - 14, 1.5);
            ctx.fillRect(cupX + 6, carMidY + 5.8, cupW - 14, 1.5);

            // 主角 1：旋转搜索雷达 + 青色扫描扇面
            const rCx = cupX + cupW * 0.36;
            const rAng = time * 1.45;
            ctx.save();
            ctx.translate(rCx, carMidY);
            ctx.rotate(rAng);
            ctx.fillStyle = 'rgba(56, 189, 248, 0.32)';
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.arc(0, 0, 10.5, -0.45, 0.45);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#9ec0e0';
            ctx.strokeStyle = S.outline;
            ctx.lineWidth = 0.9;
            traceRoundRect(ctx, -8.5, -1.9, 17.0, 3.8, 1.0);
            ctx.fill(); ctx.stroke();
            ctx.fillStyle = P.glassTint;
            ctx.fillRect(-7.2, -0.7, 14.4, 1.4);
            ctx.restore();

            // 雷达中心频闪红灯
            const rBlink = Math.pow(Math.max(0, Math.sin(time * 3.6)), 4);
            if (rBlink > 0.15 && glowRed) {
                ctx.save();
                ctx.globalAlpha = rBlink;
                ctx.drawImage(glowRed, rCx - 4.5, carMidY - 4.5, 9, 9);
                ctx.restore();
            }
            ctx.fillStyle = rBlink > 0.3 ? '#fca5a5' : '#ef4444';
            ctx.beginPath();
            ctx.arc(rCx, carMidY, 1.4, 0, Math.PI * 2);
            ctx.fill();

            // 主角 2：明显摆动光电球 + 蓝镜头与短扫描光束
            const eoX = cupX + cupW * 0.74;
            const eoA = Math.sin(time * 1.1) * 1.25;
            ctx.save();
            ctx.translate(eoX, carMidY);
            ctx.rotate(eoA);
            ctx.fillStyle = 'rgba(56, 189, 248, 0.32)';
            ctx.beginPath();
            ctx.moveTo(2.5, -1.2);
            ctx.lineTo(10.5, -4.2);
            ctx.lineTo(10.5, 4.2);
            ctx.lineTo(2.5, 1.2);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#9ec0e0';
            ctx.strokeStyle = S.outline;
            ctx.lineWidth = 0.85;
            ctx.beginPath();
            ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
            ctx.fill(); ctx.stroke();
            ctx.fillStyle = P.glassTint;
            ctx.fillRect(1.2, -1.8, 2.2, 3.6);
            ctx.restore();

        } else if (i === 4) {
            // === 05 动力舱：中央散热格栅 + 卡通尾气 + 首尾两座蓝灰双联炮塔 ===
            const gW = Math.max(12, carW * 0.28);
            const gX = cx + (carW - gW) * 0.5;
            ctx.fillStyle = S.roofDark;
            ctx.strokeStyle = S.outline;
            ctx.lineWidth = 0.9;
            ctx.fillRect(gX, carMidY - 6.2, gW, 12.4);
            ctx.strokeRect(gX, carMidY - 6.2, gW, 12.4);
            ctx.fillStyle = S.trimSteel;
            for (let lx = gX + 2.2; lx < gX + gW - 1.5; lx += 3.2) {
                ctx.fillRect(lx, carMidY - 5.0, 1.3, 10.0);
            }

            // 卡通轻烟尾气
            for (let pi = 0; pi < 3; pi++) {
                const ph = (time * 0.85 + pi / 3) % 1.0;
                const px = cx + carW * 0.5 - ph * 12.0;
                const py = carMidY - 5.0 - ph * 5.0;
                ctx.fillStyle = `rgba(203, 222, 240, ${(Math.sin(ph * Math.PI) * 0.52).toFixed(2)})`;
                ctx.beginPath();
                ctx.arc(px, py, 1.8 + ph * 3.0, 0, Math.PI * 2);
                ctx.fill();
            }

            // 首尾双联装炮塔（大角度错开巡视，纯正蓝灰炮塔壳）
            const turrets = [
                { tx: cx + carW * 0.20, ang: -Math.PI * 0.56 + Math.sin(time * 0.82) * 0.95 },
                { tx: cx + carW * 0.80, ang: -Math.PI * 0.28 + Math.sin(time * 0.96 + 2.3) * 0.92 },
            ];
            turrets.forEach((t) => {
                ctx.fillStyle = S.roofDark;
                ctx.strokeStyle = S.trimSteel;
                ctx.lineWidth = 0.85;
                ctx.beginPath();
                ctx.arc(t.tx, carMidY, 6.4, 0, Math.PI * 2);
                ctx.fill(); ctx.stroke();

                ctx.save();
                ctx.translate(t.tx, carMidY);
                ctx.rotate(t.ang);
                ctx.fillStyle = '#1b3048';
                ctx.fillRect(3.2, -2.7, 10.5, 1.8);
                ctx.fillRect(3.2, 0.9, 10.5, 1.8);
                ctx.fillStyle = '#9ec0e0';
                ctx.fillRect(4.5, -2.3, 7.5, 0.7);
                ctx.fillRect(4.5, 1.3, 7.5, 0.7);
                ctx.fillStyle = S.roofTop;
                ctx.strokeStyle = S.outline;
                ctx.lineWidth = 0.95;
                traceRoundRect(ctx, -5.2, -4.4, 10.0, 8.8, 2.0);
                ctx.fill(); ctx.stroke();
                ctx.fillStyle = P.glassTint;
                ctx.fillRect(1.5, -2.6, 2.0, 1.8);
                ctx.restore();
            });

        } else if (i === 5) {
            // === 06 货舱（车头）：厚重蓝灰斜甲车头 + 醒目货门 + 集装箱/装甲载荷块 + 呼吸车头灯 ===
            const doorW = Math.max(14, carW * 0.34);
            const doorX = cx + carW * 0.16;
            [carY + 1.0, carY + carH - 4.4].forEach((dy) => {
                ctx.fillStyle = S.roofTop;
                ctx.strokeStyle = S.outline;
                ctx.lineWidth = 0.9;
                ctx.fillRect(doorX, dy, doorW, 3.4);
                ctx.strokeRect(doorX, dy, doorW, 3.4);
                ctx.fillStyle = S.outline;
                ctx.fillRect(doorX + doorW * 0.5 - 0.5, dy, 1.0, 3.4);
            });

            // 车顶简洁双载荷块（蓝灰集装箱 + 深青蓝灰装甲车载块，整体保持纯正蓝灰）
            const loadW = Math.max(14, carW * 0.44);
            const loadX = cx + carW * 0.14;
            ctx.fillStyle = S.roofTop;
            ctx.strokeStyle = S.outline;
            ctx.lineWidth = 0.9;
            ctx.fillRect(loadX, carMidY - 5.6, loadW * 0.46, 11.2);
            ctx.strokeRect(loadX, carMidY - 5.6, loadW * 0.46, 11.2);
            ctx.fillStyle = '#2d4e62';
            traceRoundRect(ctx, loadX + loadW * 0.52, carMidY - 5.6, loadW * 0.48, 11.2, 1.8);
            ctx.fill(); ctx.stroke();

            // 车头黄黑警戒条
            ctx.fillStyle = P.hazardYellow;
            ctx.fillRect(cx + carW - 10.5, carMidY - 5.5, 2.6, 11.0);
            ctx.fillStyle = S.outline;
            ctx.fillRect(cx + carW - 10.5, carMidY - 2.6, 2.6, 2.0);
            ctx.fillRect(cx + carW - 10.5, carMidY + 1.2, 2.6, 2.0);

            // 车头双暖白前照灯（节奏明快呼吸闪烁 + 清晰短光锥）
            const headP = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(time * 2.8));
            [carMidY - 4.8, carMidY + 4.8].forEach((ly) => {
                const bx = cx + carW - 1.2;
                const beam = ctx.createLinearGradient(bx, ly, bx + 11.0, ly);
                beam.addColorStop(0.0, `rgba(254, 243, 199, ${(0.78 * headP).toFixed(2)})`);
                beam.addColorStop(1.0, 'rgba(254, 243, 199, 0.0)');
                ctx.fillStyle = beam;
                ctx.beginPath();
                ctx.moveTo(bx, ly - 1.5);
                ctx.lineTo(bx + 11.0, ly - 4.4);
                ctx.lineTo(bx + 11.0, ly + 4.4);
                ctx.lineTo(bx, ly + 1.5);
                ctx.closePath();
                ctx.fill();
                if (glowAmber) {
                    ctx.save();
                    ctx.globalAlpha = 0.9 * headP;
                    ctx.drawImage(glowAmber, bx - 5.5, ly - 5.5, 11, 11);
                    ctx.restore();
                }
                ctx.fillStyle = '#fffbeb';
                ctx.fillRect(bx - 1.4, ly - 1.4, 2.2, 2.8);
            });

            // 货舱闪烁状态指示灯
            const stBlink = 0.3 + 0.7 * Math.pow(Math.max(0, Math.sin(time * 3.4)), 4);
            if (glowCyan) {
                ctx.save();
                ctx.globalAlpha = stBlink * 0.8;
                ctx.drawImage(glowCyan, cx + carW - 15.5, carMidY - 8.5, 7, 7);
                ctx.restore();
            }
            ctx.fillStyle = '#fde047';
            ctx.globalAlpha = stBlink;
            ctx.beginPath();
            ctx.arc(cx + carW - 12.0, carMidY - 5.0, 1.3, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1.0;
        }
    }

    ctx.restore();
}
