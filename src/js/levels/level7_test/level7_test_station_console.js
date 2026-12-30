// =========================================================================
// Level 8 东侧房间 · 车站站台控制台（行车调度台）实装（平铺绘制，无透视，动态显示与指示灯）
// 职责：
//   - 朝向：相对站台与列车旋转 180°（操作者站/坐于北侧大厅面向南侧站台与列车操作；
//     下层笔电操作区在北侧靠近操作者，上层大屏排在南侧靠站台面向操作者后仰排布）。
//   - 尺寸与比例：
//       * 整体台体扩展至 256×84px（车站局部 x = -128..+128, y = -134..-50，中心 0, -92），
//         南沿守死原占位 y = -50.0（距 NE 安全线 6.8px），北向大厅空地扩展，距走廊玻璃 >83px、
//         距主控室外圈 >108px，不侵占任何周边道具。
//       * 打破“笔电区必须与大屏区等大、强行塞 5 台拉伸笔电”的教条：上层大屏区占深 42px
//         （其中央轨道示意大屏达 142×40.4px，清晰容纳 6 条互联铁路、多组道岔渡线、9 处信号点与 4 列编组）；
//         下层笔电按真实人体/玩家比例（单台 20.4×26.2px，约为 32px 玩家肩宽的 0.64 倍，
//         上盖 16:9 宽屏 + 3:2 真实键盘底座，绝不压扁）均匀排布 7 台，两侧配真实行调附件。
//   - 2× 超采样静态底座烘焙 + 轻量动态屏幕/指示灯层，全链路 shadowBlur = 0，纯视觉无碰撞（noCollision: true），
//     光效仅来源于工作屏幕本体与设备指示灯，无纯装饰灯光。
// =========================================================================

const MODULE_START_MS = Date.now();
const TWO_PI = Math.PI * 2;

export const EAST_STATION_CONSOLE_SPEC = {
    originX: 2413.8,
    originY: 1514.2,
    angle: -0.5824,

    // 车站局部坐标下台体中心与尺寸（x = -128..+128, y = -134..-50，旋转 180° 面向北侧操作者）
    centerX: 0.0,
    centerY: -92.0,
    w: 256.0,
    h: 84.0,
    halfW: 128.0,
    halfH: 42.0,
    facingRot: Math.PI, // 精确旋转 180°：上层大屏落于南侧靠站台，下层笔电落于北侧靠操作者
};

// 铁路行调台配色板：深灰/蓝灰台体（协调灰花岗岩、蓝灰列车与纯银站台门）+ 深底蓝青信息光 + 信号红黄绿
const PAL = {
    bodyDeep: '#10161e',
    bodyDark: '#17202b',
    bodyBase: '#1f2b38',
    bodyMid: '#2a3848',
    bodyHi: '#3d5064',
    ink: '#080c12',

    deskDark: '#151d26',
    deskBase: '#1d2733',
    deskMid: '#253240',
    wristPad: '#13181f',

    keyWell: '#0d1218',
    keyCap: '#1c242e',
    keyCapHi: '#2c3846',
    touchpad: '#18212b',

    scrBg: '#060f1a',
    scrBgSoft: '#0a1929',
    scrGrid: 'rgba(56, 189, 248, 0.10)',
    cyanDim: 'rgba(56, 189, 248, 0.24)',
    cyanMid: '#0284c7',
    cyanMain: '#38bdf8',
    cyanBright: '#7dd3fc',
    cyanHot: '#e0f2fe',
    tealMain: '#2dd4bf',

    sigRed: '#ef4444',
    sigRedCore: '#fecaca',
    sigAmber: '#f59e0b',
    sigAmberCore: '#fef3c7',
    sigGreen: '#22c55e',
    sigGreenCore: '#dcfce7',

    powerCord: '#11151b',
    ethCable: '#2f6ea8',
    ethCableHi: '#5694cc',
};

// =========================================================================
// 台体局部坐标 (u ∈ [-128, +128], v ∈ [-42, +42])：
//   v < 0：后排上层大屏排（经 180° 旋转后位于南侧靠站台，屏面后仰朝向北侧操作者）
//   v > 0：前排下层笔电排（经 180° 旋转后位于北侧靠操作者，键盘近操作者、屏幕靠大屏侧）
// =========================================================================
const UPPER_MONITORS = [
    {
        id: 'SIG_STATUS',
        x: -123.5,
        y: -38.6,
        w: 50.0,
        h: 39.2,
        scrPadX: 2.2,
        scrPadTop: 2.2,
        scrPadBot: 2.8,
    },
    {
        id: 'TRACK_MIMIC',
        x: -71.0,
        y: -39.6,
        w: 142.0,
        h: 40.6,
        scrPadX: 2.4,
        scrPadTop: 2.2,
        scrPadBot: 2.8,
    },
    {
        id: 'DATA_TELEM',
        x: 73.5,
        y: -38.6,
        w: 50.0,
        h: 39.2,
        scrPadX: 2.2,
        scrPadTop: 2.2,
        scrPadBot: 2.8,
    },
];

// 真实人体比例全尺寸开启式工业笔电（单台 20.4 × 26.2px：上盖 11.4 + 转轴 1.0 + 键盘底座 13.8）
// 7 台均匀排布于 u = -99.6 .. +99.6（间距 9.4px），尺度约 0.64 倍玩家肩宽，自然不压扁
const LAPTOP_W = 20.4;
const LAPTOP_H = 26.2;
const LAPTOP_LID_H = 11.4;
const LAPTOP_HINGE_H = 1.0;
const LAPTOP_GAP = 9.4;
const LAPTOP_Y = 10.6; // v = 10.6 .. 36.8（前方留 1.4px 边距接 38.2..41.4 护腕垫）

const LAPTOP_MODES = [
    { id: 'LT_TRACK',   mode: 'track_zoom', sleeping: false, title: 'SW-01' },
    { id: 'LT_SIGNALS', mode: 'sig_list',   sleeping: false, title: 'SIG-L' },
    { id: 'LT_CONSIST', mode: 'consist',    sleeping: false, title: 'BP-01' },
    { id: 'LT_CCTV',    mode: 'cctv',       sleeping: false, title: 'CAM-1' },
    { id: 'LT_SLEEP',   mode: 'sleep',      sleeping: true,  title: 'STBY'  },
    { id: 'LT_SCHED',   mode: 'schedule',   sleeping: false, title: 'TT-E8' },
    { id: 'LT_POWER',   mode: 'power_diag', sleeping: false, title: 'PWR-T' },
];

const LOWER_LAPTOPS = LAPTOP_MODES.map((cfg, idx) => {
    const totalRowW = LAPTOP_MODES.length * LAPTOP_W + (LAPTOP_MODES.length - 1) * LAPTOP_GAP;
    const startX = -totalRowW * 0.5; // -99.6
    return {
        ...cfg,
        x: startX + idx * (LAPTOP_W + LAPTOP_GAP),
        y: LAPTOP_Y,
        w: LAPTOP_W,
        h: LAPTOP_H,
    };
});

let _cachedStaticCanvas = null;
let _cachedStaticBounds = null;
const _glowCache = new Map();

function consoleLocalToWorld(u, v) {
    const S = EAST_STATION_CONSOLE_SPEC;
    // 先在车站局部系中绕台体中心旋转 180° => lx = centerX - u, ly = centerY - v
    const lx = S.centerX - u;
    const ly = S.centerY - v;
    const c = Math.cos(S.angle);
    const s = Math.sin(S.angle);
    return {
        x: S.originX + lx * c - ly * s,
        y: S.originY + lx * s + ly * c,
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

function getSoftGlowSprite(key, innerRgba, midRgba) {
    let spr = _glowCache.get(key);
    if (spr) return spr;
    const size = 64;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const gctx = c.getContext('2d');
    const half = size * 0.5;
    const grad = gctx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0.00, innerRgba);
    grad.addColorStop(0.36, midRgba);
    grad.addColorStop(1.00, 'rgba(0, 0, 0, 0)');
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, size, size);
    _glowCache.set(key, c);
    return c;
}

function drawScrew(ctx, cx, cy, r = 0.62) {
    ctx.fillStyle = '#0c1118';
    ctx.beginPath();
    ctx.arc(cx, cy, r + 0.15, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = '#718499';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = '#202a36';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.42, 0, TWO_PI);
    ctx.fill();
}

function drawTinyLed(ctx, cx, cy, r, fillColor, coreColor, glowKey, glowIn, glowMid, alpha = 1.0, glowScale = 4.4) {
    ctx.save();
    ctx.fillStyle = '#0a0f16';
    ctx.beginPath();
    ctx.arc(cx, cy, r + 0.24, 0, TWO_PI);
    ctx.fill();

    ctx.globalAlpha = alpha;
    ctx.fillStyle = fillColor;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TWO_PI);
    ctx.fill();
    if (coreColor) {
        ctx.fillStyle = coreColor;
        ctx.beginPath();
        ctx.arc(cx - r * 0.18, cy - r * 0.18, r * 0.42, 0, TWO_PI);
        ctx.fill();
    }
    if (glowKey && alpha > 0.05) {
        const spr = getSoftGlowSprite(glowKey, glowIn, glowMid);
        const gs = r * glowScale * 2;
        ctx.drawImage(spr, cx - gs * 0.5, cy - gs * 0.5, gs, gs);
    }
    ctx.restore();
}

// -------------------------------------------------------------------------
// 静态烘焙层 1：长条调度桌底柜/桌腿、桌面、桌沿、护腕垫、理线槽与左右行调翼件
// -------------------------------------------------------------------------
function drawDeskStructureStatic(ctx, S) {
    const x0 = -S.halfW; // -128
    const x1 = S.halfW;  // +128
    const y0 = -S.halfH; // -42
    const y1 = S.halfH;  // +42
    const w = S.w;       // 256
    const h = S.h;       // 84

    ctx.save();

    // 1A) 双层接地接触暗影（零 shadowBlur）
    ctx.fillStyle = 'rgba(4, 7, 12, 0.24)';
    traceRoundRect(ctx, x0 - 3.6, y0 - 3.2, w + 7.2, h + 7.2, 7.2);
    ctx.fill();
    ctx.fillStyle = 'rgba(4, 7, 12, 0.58)';
    traceRoundRect(ctx, x0 - 1.8, y0 - 1.6, w + 3.6, h + 3.8, 6.0);
    ctx.fill();

    // 1B) 桌下三组重型钢制底柜/桌腿支承结构（后排机柜散热脚 + 前排桌腿收脚 + 两侧机柜检修侧板）
    const legs = [
        { lx: x0 + 8.0,  lw: 38.0 },
        { lx: -22.0,     lw: 44.0 },
        { lx: x1 - 46.0, lw: 38.0 },
    ];
    legs.forEach(({ lx, lw }) => {
        // 后侧底柜机脚微探出桌后沿 1.8px
        ctx.fillStyle = '#141c26';
        traceRoundRect(ctx, lx, y0 - 1.9, lw, 4.0, 1.1);
        ctx.fill();
        ctx.strokeStyle = PAL.ink;
        ctx.lineWidth = 0.65;
        ctx.stroke();

        ctx.fillStyle = '#0b1017';
        for (let vx = lx + 5.0; vx < lx + lw - 5.0; vx += 3.2) {
            ctx.fillRect(vx, y0 - 1.35, 1.5, 0.85);
        }
        drawScrew(ctx, lx + 2.4, y0 - 0.85, 0.45);
        drawScrew(ctx, lx + lw - 2.4, y0 - 0.85, 0.45);

        // 前侧钢制桌腿踢脚收边
        ctx.fillStyle = '#18222e';
        ctx.fillRect(lx + 3.0, y1 - 0.4, lw - 6.0, 1.5);
        ctx.strokeStyle = PAL.ink;
        ctx.lineWidth = 0.55;
        ctx.strokeRect(lx + 3.0, y1 - 0.4, lw - 6.0, 1.5);
    });

    // 左右外侧机柜侧板拉手
    [-1, 1].forEach((side) => {
        const sx = side < 0 ? (x0 - 1.4) : (x1 - 0.2);
        ctx.fillStyle = '#1b2633';
        traceRoundRect(ctx, sx, y0 + 14.0, 1.6, h - 28.0, 0.6);
        ctx.fill();
        ctx.strokeStyle = PAL.ink;
        ctx.lineWidth = 0.55;
        ctx.stroke();
    });

    // 1C) 调度台外框：深蓝灰工业阳极氧化铝合金/钢制台框
    const frameGrad = ctx.createLinearGradient(x0, y0, x1, y1);
    frameGrad.addColorStop(0.00, '#18222d');
    frameGrad.addColorStop(0.22, '#273646');
    frameGrad.addColorStop(0.42, '#3a4d61');
    frameGrad.addColorStop(0.54, '#222f3d');
    frameGrad.addColorStop(0.78, '#2b3b4c');
    frameGrad.addColorStop(1.00, '#16202a');
    ctx.fillStyle = frameGrad;
    traceRoundRect(ctx, x0, y0, w, h, 5.0);
    ctx.fill();
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = 1.25;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(148, 174, 200, 0.44)';
    ctx.lineWidth = 0.72;
    traceRoundRect(ctx, x0 + 0.9, y0 + 0.9, w - 1.8, h - 1.8, 4.2);
    ctx.stroke();

    // 1D) 主工作台面内嵌面板（清晰分出上层大屏支撑台 v=-40..+3 与下层笔电工作台 v=+3..+38）
    const deckX = x0 + 2.4;
    const deckY = y0 + 2.4;
    const deckW = w - 4.8;
    const deckH = h - 6.6;

    const deckGrad = ctx.createLinearGradient(0, deckY, 0, deckY + deckH);
    deckGrad.addColorStop(0.00, '#131b24');
    deckGrad.addColorStop(0.52, '#1a2531');
    deckGrad.addColorStop(0.56, '#233140'); // 上下层阶梯交界棱线
    deckGrad.addColorStop(0.60, '#1f2b38');
    deckGrad.addColorStop(1.00, '#17212c');
    ctx.fillStyle = deckGrad;
    traceRoundRect(ctx, deckX, deckY, deckW, deckH, 3.0);
    ctx.fill();
    ctx.strokeStyle = 'rgba(8, 12, 18, 0.85)';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    // 模块化三段拼接缝
    [-42.0, 42.0].forEach((sx) => {
        ctx.strokeStyle = 'rgba(8, 12, 18, 0.62)';
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        ctx.moveTo(sx, deckY + 1.0);
        ctx.lineTo(sx, deckY + deckH - 1.0);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(130, 156, 182, 0.16)';
        ctx.lineWidth = 0.45;
        ctx.beginPath();
        ctx.moveTo(sx + 0.65, deckY + 1.0);
        ctx.lineTo(sx + 0.65, deckY + deckH - 1.0);
        ctx.stroke();
    });

    // 1E) 上下层分界贯穿理线槽 + 毛刷穿线口 + 桌面配电/网口盖板（v = +2.8 .. +6.8）
    const troughY = 2.8;
    const troughH = 4.0;
    ctx.fillStyle = '#0c1118';
    ctx.fillRect(x0 + 8.0, troughY, w - 16.0, troughH);
    ctx.strokeStyle = 'rgba(126, 152, 178, 0.36)';
    ctx.lineWidth = 0.55;
    ctx.strokeRect(x0 + 8.0, troughY, w - 16.0, troughH);

    // 7 段模块化理线翻盖与防尘毛刷槽
    for (let gx = -114.0; gx < 110.0; gx += 32.0) {
        const gw = Math.min(29.2, 114.0 - gx);
        ctx.fillStyle = '#24313f';
        ctx.fillRect(gx, troughY + 0.45, gw, 1.45);
        ctx.fillStyle = '#090d13';
        ctx.fillRect(gx + 0.8, troughY + 2.15, gw - 1.6, 1.35);
        ctx.strokeStyle = 'rgba(62, 76, 94, 0.45)';
        ctx.lineWidth = 0.35;
        for (let bx = gx + 2.2; bx < gx + gw - 1.6; bx += 2.0) {
            ctx.beginPath();
            ctx.moveTo(bx, troughY + 2.15);
            ctx.lineTo(bx, troughY + 3.50);
            ctx.stroke();
        }
    }

    // 1F) 前缘连续人体工学护腕软垫条（v = +38.0 .. +41.2）
    const padY = y1 - 4.0;
    const padH = 3.2;
    ctx.fillStyle = PAL.wristPad;
    traceRoundRect(ctx, x0 + 6.0, padY, w - 12.0, padH, 1.4);
    ctx.fill();
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = 0.65;
    ctx.stroke();
    ctx.fillStyle = 'rgba(120, 142, 166, 0.22)';
    ctx.fillRect(x0 + 8.0, padY + 0.45, w - 16.0, 0.65);

    // 四角重型固定螺栓
    [
        [x0 + 3.2, y0 + 3.2],
        [x1 - 3.2, y0 + 3.2],
        [x0 + 3.2, y1 - 3.2],
        [x1 - 3.2, y1 - 3.2],
    ].forEach(([bx, by]) => drawScrew(ctx, bx, by, 0.72));

    // 后排顶部一体化 VESA 大屏龙门横梁（v = -40.8 .. -38.8）
    const railY = y0 + 1.2;
    ctx.fillStyle = '#2d3c4d';
    ctx.fillRect(x0 + 8.0, railY, w - 16.0, 2.0);
    ctx.fillStyle = 'rgba(170, 196, 222, 0.34)';
    ctx.fillRect(x0 + 8.0, railY + 0.2, w - 16.0, 0.45);
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = 0.55;
    ctx.strokeRect(x0 + 8.0, railY, w - 16.0, 2.0);

    // 1G) 左侧翼行调附件区（u = -123.5 .. -103.5，宽 20px）：行调无线对讲座 + 调度值班记录夹 + 快捷按键排
    const lwX = -123.5;
    // 左侧上部：行调有线对讲机座
    ctx.fillStyle = '#18212b';
    traceRoundRect(ctx, lwX, 10.6, 8.6, 25.4, 1.3);
    ctx.fill();
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = 0.6;
    ctx.stroke();
    ctx.fillStyle = '#0c1117';
    for (let sy = 12.6; sy <= 17.6; sy += 1.15) {
        ctx.fillRect(lwX + 1.3, sy, 6.0, 0.52);
    }
    ctx.fillStyle = '#12161d';
    traceRoundRect(ctx, lwX + 1.8, 19.8, 5.0, 14.2, 1.8);
    ctx.fill();
    ctx.strokeStyle = '#3a495a';
    ctx.lineWidth = 0.45;
    ctx.stroke();
    ctx.fillStyle = '#242e3a';
    ctx.fillRect(lwX + 2.5, 24.0, 3.6, 5.8);
    // 卷线接入理线槽
    ctx.strokeStyle = '#10141a';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(lwX + 4.3, 19.8);
    ctx.bezierCurveTo(lwX + 3.5, 11.0, lwX + 5.8, 8.5, lwX + 8.5, 5.4);
    ctx.stroke();

    // 左侧中部：铁路运行图值班夹板 + 钢笔（真实调度台桌面物件）
    const cbX = -113.4;
    const cbY = 12.2;
    ctx.fillStyle = '#253140';
    traceRoundRect(ctx, cbX, cbY, 9.6, 13.8, 0.8);
    ctx.fill();
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = 0.5;
    ctx.stroke();
    // 纸面与手写行车横格
    ctx.fillStyle = '#bcc6d2';
    ctx.fillRect(cbX + 1.1, cbY + 2.0, 7.4, 10.6);
    ctx.fillStyle = '#5f6f82';
    for (let ly = cbY + 3.4; ly <= cbY + 11.4; ly += 1.5) {
        ctx.fillRect(cbX + 1.8, ly, 6.0, 0.45);
    }
    // 顶部金属纸夹
    ctx.fillStyle = '#7b8fa4';
    ctx.fillRect(cbX + 2.8, cbY + 0.6, 4.0, 1.6);

    // 左侧下部：物理进路确认小键盘模块（3×3 机械按键）
    ctx.fillStyle = '#161f29';
    traceRoundRect(ctx, cbX, 27.4, 9.6, 8.6, 0.8);
    ctx.fill();
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = 0.5;
    ctx.stroke();
    for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
            ctx.fillStyle = (r === 0 && c === 2) ? '#854d0e' : '#263342';
            ctx.fillRect(cbX + 1.2 + c * 2.6, 28.6 + r * 2.3, 1.9, 1.6);
        }
    }

    // 1H) 右侧翼行调附件区（u = +103.5 .. +123.5，宽 20px）：联锁急停盒 + 站台广播控制台
    const paX = 103.8;
    // 站台多信道广播面板（PA-COM）
    ctx.fillStyle = '#18212b';
    traceRoundRect(ctx, paX, 10.8, 9.6, 25.2, 1.1);
    ctx.fill();
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = 0.55;
    ctx.stroke();
    // 广播扬声器细栅
    ctx.fillStyle = '#0c1118';
    for (let sy = 12.6; sy <= 20.6; sy += 1.2) {
        ctx.fillRect(paX + 1.3, sy, 7.0, 0.55);
    }
    // 3 组推子滑杆（广播通道音量）
    for (let f = 0; f < 3; f++) {
        const fx = paX + 2.1 + f * 2.7;
        ctx.fillStyle = '#0a0f15';
        ctx.fillRect(fx - 0.35, 23.0, 0.7, 9.6);
        const knobY = 25.2 + f * 1.9;
        ctx.fillStyle = '#8fa4ba';
        ctx.fillRect(fx - 0.95, knobY, 1.9, 1.4);
    }

    // 最右：站台紧急停车蘑菇头 & 主联锁钥匙开关盒
    const emX = 114.8;
    const emY = 10.8;
    const emW = 8.8;
    const emH = 25.2;
    ctx.fillStyle = '#1a232e';
    traceRoundRect(ctx, emX, emY, emW, emH, 1.2);
    ctx.fill();
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = 0.6;
    ctx.stroke();

    // 急停防护黄黑框 + 红色蘑菇头
    ctx.fillStyle = '#d4a017';
    traceRoundRect(ctx, emX + 1.1, emY + 2.2, emW - 2.2, 7.2, 0.9);
    ctx.fill();
    ctx.strokeStyle = '#11151b';
    ctx.lineWidth = 0.55;
    ctx.stroke();
    const btnCx = emX + emW * 0.5;
    const btnCy = emY + 5.8;
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.arc(btnCx, btnCy, 2.55, 0, TWO_PI);
    ctx.fill();
    const redBtnGrad = ctx.createRadialGradient(btnCx - 0.5, btnCy - 0.5, 0.2, btnCx, btnCy, 2.35);
    redBtnGrad.addColorStop(0.0, '#f87171');
    redBtnGrad.addColorStop(0.55, '#dc2626');
    redBtnGrad.addColorStop(1.0, '#7f1d1d');
    ctx.fillStyle = redBtnGrad;
    ctx.beginPath();
    ctx.arc(btnCx, btnCy, 2.25, 0, TWO_PI);
    ctx.fill();

    // 主联锁旋转钥匙开关
    const keyCy = emY + 14.4;
    ctx.fillStyle = '#334152';
    ctx.beginPath();
    ctx.arc(btnCx, keyCy, 2.15, 0, TWO_PI);
    ctx.fill();
    ctx.strokeStyle = '#0c1118';
    ctx.lineWidth = 0.5;
    ctx.stroke();
    ctx.fillStyle = '#9db0c4';
    ctx.fillRect(btnCx - 1.25, keyCy - 0.38, 2.5, 0.76);

    drawScrew(ctx, emX + 1.2, emY + 1.0, 0.35);
    drawScrew(ctx, emX + emW - 1.2, emY + 1.0, 0.35);
    drawScrew(ctx, emX + 1.2, emY + emH - 1.0, 0.35);
    drawScrew(ctx, emX + emW - 1.2, emY + emH - 1.0, 0.35);

    ctx.restore();
}

// -------------------------------------------------------------------------
// 静态烘焙层 2：上层三联后仰大屏外壳与 VESA 支架
// -------------------------------------------------------------------------
function drawUpperMonitorsStatic(ctx) {
    ctx.save();

    UPPER_MONITORS.forEach((m) => {
        const cx = m.x + m.w * 0.5;
        const armY0 = -40.4;

        // 后方多组 VESA 支臂固定于龙门横梁
        const armOffsets = m.w > 100 ? [-44.0, -14.0, 14.0, 44.0] : [-13.0, 13.0];
        armOffsets.forEach((ox) => {
            ctx.fillStyle = '#253240';
            ctx.fillRect(cx + ox - 2.2, armY0, 4.4, m.y - armY0 + 1.4);
            ctx.strokeStyle = PAL.ink;
            ctx.lineWidth = 0.5;
            ctx.strokeRect(cx + ox - 2.2, armY0, 4.4, m.y - armY0 + 1.4);
            drawScrew(ctx, cx + ox, armY0 + 0.9, 0.40);
        });

        // 屏幕底部贴台暗影
        ctx.fillStyle = 'rgba(4, 7, 12, 0.56)';
        traceRoundRect(ctx, m.x - 1.0, m.y - 0.6, m.w + 2.0, m.h + 2.0, 2.2);
        ctx.fill();

        // 后仰工业大屏机壳
        const caseGrad = ctx.createLinearGradient(0, m.y, 0, m.y + m.h);
        caseGrad.addColorStop(0.00, '#364658');
        caseGrad.addColorStop(0.10, '#24303e');
        caseGrad.addColorStop(0.88, '#1a232e');
        caseGrad.addColorStop(1.00, '#2b3948');
        ctx.fillStyle = caseGrad;
        traceRoundRect(ctx, m.x, m.y, m.w, m.h, 1.8);
        ctx.fill();
        ctx.strokeStyle = PAL.ink;
        ctx.lineWidth = 0.85;
        ctx.stroke();

        // 上顶棱受光高光条
        ctx.fillStyle = 'rgba(174, 200, 224, 0.36)';
        ctx.fillRect(m.x + 2.2, m.y + 0.45, m.w - 4.4, 0.65);

        // 下边框左侧品牌微铭条 + 右侧 3 枚 OSD 微按键
        ctx.fillStyle = 'rgba(166, 188, 210, 0.46)';
        ctx.fillRect(m.x + 3.2, m.y + m.h - 1.65, 6.2, 0.62);
        for (let b = 0; b < 3; b++) {
            ctx.fillStyle = '#0f161f';
            ctx.fillRect(m.x + m.w - 11.2 + b * 2.2, m.y + m.h - 1.75, 1.35, 0.85);
        }

        // 内凹屏幕显示底槽
        const sx = m.x + m.scrPadX;
        const sy = m.y + m.scrPadTop;
        const sw = m.w - m.scrPadX * 2;
        const sh = m.h - m.scrPadTop - m.scrPadBot;
        ctx.fillStyle = PAL.scrBg;
        ctx.fillRect(sx, sy, sw, sh);
        ctx.strokeStyle = '#05090e';
        ctx.lineWidth = 0.7;
        ctx.strokeRect(sx, sy, sw, sh);
    });

    ctx.restore();
}

// -------------------------------------------------------------------------
// 静态烘焙层 3：下层 7 台真实比例开启式工业笔电（20.4×26.2）+ 完整键帽/触控板/接口/电源砖/网线
// -------------------------------------------------------------------------
function drawLowerLaptopsAndCablesStatic(ctx) {
    const troughMidY = 5.4;

    ctx.save();

    LOWER_LAPTOPS.forEach((lt, idx) => {
        const lidH = LAPTOP_LID_H;       // 11.4
        const hingeH = LAPTOP_HINGE_H;   // 1.0
        const baseY = lt.y + lidH + hingeH; // 23.0
        const baseH = lt.h - lidH - hingeH; // 13.8 (20.4 / 13.8 = 1.48:1 真实未压扁键盘底座!)

        // 3A) 电源线（含电源砖）+ 蓝灰 Cat6 网线（由笔电后口自然走入理线槽）
        const dcPortX = lt.x + 4.2;
        const ethPortX = lt.x + lt.w - 4.4;
        const brickX = lt.x + 1.4;
        const brickY = lt.y - 3.0;

        // 黑色橡胶电源线
        ctx.strokeStyle = PAL.powerCord;
        ctx.lineWidth = 0.82;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(dcPortX, lt.y + 0.3);
        ctx.bezierCurveTo(dcPortX, lt.y - 1.1, brickX + 4.8, brickY + 1.0, brickX + 3.8, brickY + 0.95);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(brickX + 1.0, brickY + 0.5);
        ctx.quadraticCurveTo(brickX + 0.6, troughMidY + 0.8, brickX + 2.8, troughMidY);
        ctx.stroke();

        // 迷你工业 AC 电源砖（3.8 × 1.85px）
        ctx.fillStyle = '#151b23';
        traceRoundRect(ctx, brickX, brickY, 3.8, 1.85, 0.4);
        ctx.fill();
        ctx.strokeStyle = '#070a0f';
        ctx.lineWidth = 0.4;
        ctx.stroke();
        ctx.fillStyle = 'rgba(130, 148, 168, 0.22)';
        ctx.fillRect(brickX + 0.5, brickY + 0.3, 2.8, 0.35);

        // 蓝灰 Cat6 网线
        const bendShift = (idx % 2 === 0) ? 1.8 : -1.6;
        ctx.strokeStyle = '#090e15';
        ctx.lineWidth = 1.18;
        ctx.beginPath();
        ctx.moveTo(ethPortX, lt.y + 0.3);
        ctx.bezierCurveTo(ethPortX + bendShift, lt.y - 1.6, ethPortX - bendShift * 0.5, troughMidY + 1.8, ethPortX + 0.8, troughMidY);
        ctx.stroke();
        ctx.strokeStyle = PAL.ethCable;
        ctx.lineWidth = 0.72;
        ctx.stroke();
        ctx.strokeStyle = PAL.ethCableHi;
        ctx.lineWidth = 0.22;
        ctx.stroke();

        // 3B) 笔记本贴桌面投影
        ctx.fillStyle = 'rgba(4, 7, 12, 0.55)';
        traceRoundRect(ctx, lt.x - 0.75, lt.y - 0.45, lt.w + 1.5, lt.h + 1.45, 1.6);
        ctx.fill();

        // 3C) 笔记本上盖（16:9 真实比例屏幕盖，不压扁！）
        const lidGrad = ctx.createLinearGradient(0, lt.y, 0, lt.y + lidH);
        lidGrad.addColorStop(0.00, '#3a495b');
        lidGrad.addColorStop(0.16, '#273341');
        lidGrad.addColorStop(1.00, '#1a232d');
        ctx.fillStyle = lidGrad;
        traceRoundRect(ctx, lt.x, lt.y, lt.w, lidH, 1.15);
        ctx.fill();
        ctx.strokeStyle = PAL.ink;
        ctx.lineWidth = 0.6;
        ctx.stroke();

        ctx.fillStyle = 'rgba(182, 204, 226, 0.34)';
        ctx.fillRect(lt.x + 1.4, lt.y + 0.28, lt.w - 2.8, 0.38);
        ctx.fillStyle = '#0b1016';
        ctx.beginPath();
        ctx.arc(lt.x + lt.w * 0.5, lt.y + 0.66, 0.32, 0, TWO_PI);
        ctx.fill();

        // 屏幕显示内框底槽（18.0 × 9.35px => 1.92:1 真实 16:9 笔记本屏比例！）
        const scrX = lt.x + 1.2;
        const scrY = lt.y + 1.15;
        const scrW = lt.w - 2.4;
        const scrH = lidH - 2.0;
        ctx.fillStyle = lt.sleeping ? '#070a0f' : PAL.scrBg;
        ctx.fillRect(scrX, scrY, scrW, scrH);
        ctx.strokeStyle = '#060a10';
        ctx.lineWidth = 0.5;
        ctx.strokeRect(scrX, scrY, scrW, scrH);

        // 3D) 双金属转轴与散热缝
        const hingeY = lt.y + lidH;
        ctx.fillStyle = '#0e141c';
        ctx.fillRect(lt.x + 0.7, hingeY, lt.w - 1.4, hingeH);
        [lt.x + 2.2, lt.x + lt.w - 5.4].forEach((hx) => {
            const hg = ctx.createLinearGradient(0, hingeY, 0, hingeY + hingeH);
            hg.addColorStop(0.0, '#788da3');
            hg.addColorStop(0.5, '#c2d2e2');
            hg.addColorStop(1.0, '#364454');
            ctx.fillStyle = hg;
            ctx.fillRect(hx, hingeY + 0.1, 3.2, hingeH - 0.2);
            ctx.strokeStyle = PAL.ink;
            ctx.lineWidth = 0.3;
            ctx.strokeRect(hx, hingeY + 0.1, 3.2, hingeH - 0.2);
        });
        ctx.fillStyle = '#232e3b';
        for (let vx = lt.x + 6.4; vx < lt.x + lt.w - 6.4; vx += 1.4) {
            ctx.fillRect(vx, hingeY + 0.25, 0.65, hingeH - 0.5);
        }

        // 3E) 真实 3:2 比例键盘底座（20.4 × 13.8px）
        const baseGrad = ctx.createLinearGradient(0, baseY, 0, baseY + baseH);
        baseGrad.addColorStop(0.00, '#2c3947');
        baseGrad.addColorStop(0.45, '#25313e');
        baseGrad.addColorStop(1.00, '#1d2732');
        ctx.fillStyle = baseGrad;
        traceRoundRect(ctx, lt.x, baseY, lt.w, baseH, 1.15);
        ctx.fill();
        ctx.strokeStyle = PAL.ink;
        ctx.lineWidth = 0.6;
        ctx.stroke();

        ctx.strokeStyle = 'rgba(156, 180, 206, 0.28)';
        ctx.lineWidth = 0.38;
        traceRoundRect(ctx, lt.x + 0.42, baseY + 0.42, lt.w - 0.84, baseH - 0.84, 0.9);
        ctx.stroke();

        // 侧边与后沿真实接口凹口
        ctx.fillStyle = '#0a0f15';
        ctx.fillRect(lt.x - 0.12, baseY + 2.2, 0.48, 1.6);
        ctx.fillRect(lt.x - 0.12, baseY + 4.8, 0.48, 1.3);
        ctx.fillRect(lt.x + lt.w - 0.36, baseY + 2.2, 0.48, 1.8);
        ctx.fillStyle = '#536578';
        ctx.fillRect(dcPortX - 0.75, lt.y - 0.3, 1.5, 0.48);
        ctx.fillRect(ethPortX - 0.9, lt.y - 0.3, 1.8, 0.48);

        // 3F) 全套孤岛式 QWERTY 键盘槽（17.6 × 7.5px，5 排逐颗清晰键帽 + 长空格 + 方向键）
        const kbX = lt.x + 1.4;
        const kbY = baseY + 1.15;
        const kbW = lt.w - 2.8; // 17.6px
        const kbH = 7.45;
        ctx.fillStyle = PAL.keyWell;
        traceRoundRect(ctx, kbX, kbY, kbW, kbH, 0.5);
        ctx.fill();

        const rows = [
            { y: kbY + 0.42, h: 0.78, cols: 11 }, // 功能键排
            { y: kbY + 1.52, h: 1.08, cols: 11 }, // 数字排
            { y: kbY + 2.92, h: 1.08, cols: 11 }, // QWERTY 排
            { y: kbY + 4.32, h: 1.08, cols: 10 }, // ASDF 排
        ];
        rows.forEach((r) => {
            const gap = 0.28;
            const kw = (kbW - 0.72 - gap * (r.cols - 1)) / r.cols;
            for (let c = 0; c < r.cols; c++) {
                const kx = kbX + 0.36 + c * (kw + gap);
                ctx.fillStyle = PAL.keyCap;
                ctx.fillRect(kx, r.y, kw, r.h);
                ctx.fillStyle = PAL.keyCapHi;
                ctx.fillRect(kx + 0.08, r.y + 0.08, kw - 0.16, 0.26);
            }
        });
        // 第 5 排：底排功能键 + 长空格键 + 方向键
        const r5y = kbY + 5.72;
        const r5h = 1.18;
        const bottomKeys = [
            [0.36, 1.8], [2.46, 1.5], [4.26, 1.5],
            [6.06, 5.6], // 宽空格键
            [11.96, 1.4], [13.66, 1.1], [14.96, 1.1], [16.26, 1.0],
        ];
        bottomKeys.forEach(([ox, kw]) => {
            ctx.fillStyle = PAL.keyCap;
            ctx.fillRect(kbX + ox, r5y, kw, r5h);
            ctx.fillStyle = PAL.keyCapHi;
            ctx.fillRect(kbX + ox + 0.08, r5y + 0.08, kw - 0.16, 0.28);
        });

        // 3G) 居中玻璃触控板 + 物理左右独立按键（高宽比真实自然，不压扁）
        const tpW = 6.8;
        const tpH = 3.9;
        const tpX = lt.x + (lt.w - tpW) * 0.5;
        const tpY = baseY + 9.2;
        ctx.fillStyle = PAL.touchpad;
        traceRoundRect(ctx, tpX, tpY, tpW, tpH, 0.5);
        ctx.fill();
        ctx.strokeStyle = 'rgba(136, 160, 186, 0.30)';
        ctx.lineWidth = 0.38;
        ctx.stroke();
        ctx.strokeStyle = '#0b1016';
        ctx.lineWidth = 0.38;
        ctx.beginPath();
        ctx.moveTo(tpX + 0.35, tpY + tpH - 0.95);
        ctx.lineTo(tpX + tpW - 0.35, tpY + tpH - 0.95);
        ctx.moveTo(tpX + tpW * 0.5, tpY + tpH - 0.95);
        ctx.lineTo(tpX + tpW * 0.5, tpY + tpH - 0.15);
        ctx.stroke();

        // 掌托微标签与前缘开合凹槽
        ctx.fillStyle = 'rgba(128, 152, 178, 0.22)';
        ctx.fillRect(lt.x + 1.6, baseY + 10.3, 2.6, 1.3);
        ctx.fillStyle = '#0e141c';
        ctx.fillRect(lt.x + lt.w * 0.5 - 2.0, baseY + baseH - 0.5, 4.0, 0.5);
    });

    ctx.restore();
}

function buildConsoleStaticOffscreen() {
    const S = EAST_STATION_CONSOLE_SPEC;
    const pad = 10.0;
    const minX = -S.halfW - pad;
    const maxX = S.halfW + pad;
    const minY = -S.halfH - pad;
    const maxY = S.halfH + pad;
    const logicalW = Math.ceil(maxX - minX);
    const logicalH = Math.ceil(maxY - minY);
    const dpr = 2;

    const canvas = document.createElement('canvas');
    canvas.width = logicalW * dpr;
    canvas.height = logicalH * dpr;
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    ctx.translate(-minX, -minY);

    drawDeskStructureStatic(ctx, S);
    drawUpperMonitorsStatic(ctx);
    drawLowerLaptopsAndCablesStatic(ctx);

    _cachedStaticCanvas = canvas;
    _cachedStaticBounds = { minX, minY, logicalW, logicalH };
}

// =========================================================================
// 动态层 1：多线枢纽铁路行调仿真状态（6 股道 + 多道岔 + 4 列车组 + 信号联锁同源联动）
// =========================================================================
function computeDispatchState(t) {
    const cycle = t % 36.0;
    const sw1Rev = (cycle >= 14.5 && cycle < 28.5);
    const sw1Mov = (cycle >= 13.4 && cycle < 15.0) || (cycle >= 27.6 && cycle < 29.2);
    const sw4Rev = (cycle >= 6.0 && cycle < 21.0);
    const sw4Mov = (cycle >= 5.0 && cycle < 6.5) || (cycle >= 20.2 && cycle < 21.7);

    const blinkFast = (Math.floor(t * 2.8) % 2) === 0;
    const blinkSlow = (Math.floor(t * 1.1) % 2) === 0;

    // 1) TRK-02 支线调车编组 SH-02 在东段与车挡间缓慢往返
    let sidingPos = 0.84;
    if (cycle >= 15.2 && cycle < 27.0) {
        const u = (cycle - 15.2) / 11.8;
        sidingPos = 0.84 - Math.sin(u * Math.PI) * 0.48;
    }

    // 2) TRK-03 正线直通列车 EX-04 沿全线平稳匀速穿过各闭塞分区 (0..1)
    const expPos = ((t * 0.038) % 1.24) - 0.12;

    // 3) TRK-05 / TRK-06 货场编组 FR-09 在北侧股道缓慢逆向调车运行
    const frtPos = 1.08 - ((t * 0.026 + 0.35) % 1.20);

    const trk1Signal = sw1Rev ? 'red' : (sw1Mov ? 'amber' : 'green');
    const trk2Signal = (cycle >= 16.0 && cycle < 26.5) ? 'green' : (sw1Mov ? 'amber' : 'red');
    const trk3WestSig = (expPos > 0.02 && expPos < 0.42) ? 'red' : ((expPos >= 0.42 && expPos < 0.65) ? 'amber' : 'green');
    const trk3EastSig = (expPos > 0.45 && expPos < 0.88) ? 'red' : ((expPos >= 0.88) ? 'amber' : 'green');
    const trk5Signal = sw4Rev ? 'green' : (sw4Mov ? 'amber' : 'red');
    const trk6Signal = (frtPos > 0.15 && frtPos < 0.72) ? 'red' : 'green';
    const psdSyncedOpen = (cycle >= 4.0 && cycle < 11.5);

    const tick = Math.floor(t / 0.85);
    const voltV = 748 + ((tick * 7) % 5);
    const currKa = (1.82 + 0.24 * Math.sin(t * 0.42)).toFixed(2);
    const brakeBar = (5.3 + ((tick * 3) % 3) * 0.1).toFixed(1);
    const railTemp = (-6.5 + ((tick * 5) % 3) * 0.1).toFixed(1);
    const loadPct = 0.48 + 0.16 * Math.sin(t * 0.45) + 0.05 * Math.sin(t * 1.3);

    return {
        t,
        cycle,
        tick,
        sw1Rev,
        sw1Mov,
        sw4Rev,
        sw4Mov,
        blinkFast,
        blinkSlow,
        sidingPos,
        expPos,
        frtPos,
        trk1Signal,
        trk2Signal,
        trk3WestSig,
        trk3EastSig,
        trk5Signal,
        trk6Signal,
        psdSyncedOpen,
        voltV,
        currKa,
        brakeBar,
        railTemp,
        loadPct,
    };
}

function getSignalColor(aspect) {
    if (aspect === 'green') return PAL.sigGreen;
    if (aspect === 'amber') return PAL.sigAmber;
    return PAL.sigRed;
}

// -------------------------------------------------------------------------
// 上层大屏 A（左，50×39.2）：10 通道信号与联锁状态屏（SIG-CTL）
// -------------------------------------------------------------------------
function drawUpperSignalScreen(ctx, m, st) {
    const sx = m.x + m.scrPadX;
    const sy = m.y + m.scrPadTop;
    const sw = m.w - m.scrPadX * 2; // 45.6
    const sh = m.h - m.scrPadTop - m.scrPadBot; // 34.2

    ctx.save();
    ctx.beginPath();
    ctx.rect(sx, sy, sw, sh);
    ctx.clip();

    ctx.fillStyle = PAL.scrBg;
    ctx.fillRect(sx, sy, sw, sh);
    ctx.fillStyle = PAL.scrBgSoft;
    ctx.fillRect(sx, sy, sw, 4.0);
    ctx.fillStyle = PAL.cyanDim;
    ctx.fillRect(sx, sy + 4.0, sw, 0.42);

    ctx.font = 'bold 2.8px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PAL.cyanBright;
    ctx.fillText('SIG-CTL · 10CH', sx + 1.5, sy + 2.1);

    ctx.fillStyle = st.blinkSlow ? PAL.sigGreen : '#15803d';
    ctx.fillRect(sx + sw - 3.4, sy + 1.2, 2.0, 1.5);

    const items = [
        { code: 'S-101', aspect: st.trk1Signal,  bar: 0.86 },
        { code: 'S-201', aspect: st.trk2Signal,  bar: st.sw1Rev ? 0.90 : 0.34 },
        { code: 'S-301', aspect: st.trk3WestSig, bar: 0.78 },
        { code: 'S-302', aspect: st.trk3EastSig, bar: 0.66 },
        { code: 'S-501', aspect: st.trk5Signal,  bar: st.sw4Rev ? 0.84 : 0.42 },
        { code: 'S-601', aspect: st.trk6Signal,  bar: 0.72 },
        { code: 'SW-01', aspect: st.sw1Mov ? 'amber' : (st.sw1Rev ? 'amber' : 'green'), bar: st.sw1Rev ? 0.92 : 0.46 },
        { code: 'SW-04', aspect: st.sw4Mov ? 'amber' : (st.sw4Rev ? 'amber' : 'green'), bar: st.sw4Rev ? 0.88 : 0.50 },
        { code: 'PSD-1', aspect: st.psdSyncedOpen ? 'green' : 'red', bar: st.psdSyncedOpen ? 0.94 : 0.28 },
        { code: 'PSD-2', aspect: st.psdSyncedOpen ? 'green' : 'red', bar: st.psdSyncedOpen ? 0.94 : 0.28 },
    ];

    const colW = (sw - 3.4) * 0.5;
    const rowH = 4.6;
    const activeRow = st.tick % 10;

    items.forEach((it, idx) => {
        const col = idx < 5 ? 0 : 1;
        const row = idx % 5;
        const rx = sx + 1.1 + col * (colW + 1.2);
        const ry = sy + 5.0 + row * (rowH + 0.52);

        ctx.fillStyle = (idx === activeRow) ? 'rgba(56, 189, 248, 0.16)' : 'rgba(14, 30, 48, 0.55)';
        ctx.fillRect(rx, ry, colW, rowH);
        ctx.strokeStyle = (idx === activeRow) ? 'rgba(125, 211, 252, 0.46)' : 'rgba(56, 189, 248, 0.16)';
        ctx.lineWidth = 0.35;
        ctx.strokeRect(rx, ry, colW, rowH);

        const isFlashing = (it.aspect === 'amber' && (st.sw1Mov || st.sw4Mov) && !st.blinkFast);
        ctx.fillStyle = isFlashing ? '#78350f' : getSignalColor(it.aspect);
        ctx.fillRect(rx + 0.95, ry + 1.2, 2.0, 2.15);

        ctx.font = 'bold 2.35px monospace';
        ctx.fillStyle = PAL.cyanHot;
        ctx.fillText(it.code, rx + 3.6, ry + 1.7);

        ctx.fillStyle = 'rgba(56, 189, 248, 0.20)';
        ctx.fillRect(rx + 3.6, ry + 3.15, colW - 4.6, 0.72);
        ctx.fillStyle = (it.aspect === 'red') ? '#f87171' : PAL.cyanMain;
        ctx.fillRect(rx + 3.6, ry + 3.15, (colW - 4.6) * it.bar, 0.72);
    });

    // 底部联锁总条
    ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
    ctx.fillRect(sx + 1.1, sy + sh - 2.9, sw - 2.2, 2.1);
    ctx.font = 'bold 2.2px monospace';
    ctx.fillStyle = (st.sw1Rev || st.sw4Rev) ? PAL.sigAmber : PAL.cyanBright;
    ctx.fillText(st.sw1Rev ? 'INTLK: SIDING REV' : 'INTLK: ALL CLEAR', sx + 2.0, sy + sh - 1.8);

    // 屏幕微斜反光
    ctx.fillStyle = 'rgba(224, 242, 254, 0.045)';
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + sw * 0.42, sy);
    ctx.lineTo(sx + sw * 0.16, sy + sh);
    ctx.lineTo(sx, sy + sh);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
}

// -------------------------------------------------------------------------
// 上层大屏 B（中，142×40.6）：超宽 6 股道枢纽轨道示意大屏（CTC-HUB）
//   - 展示 6 条互联铁路（TRK-01..TRK-06）、6 组渡线道岔、2 座站台、9 处红黄绿信号点、4 列车组实时动态
// -------------------------------------------------------------------------
function drawUpperTrackMimicScreen(ctx, m, st) {
    const sx = m.x + m.scrPadX;
    const sy = m.y + m.scrPadTop;
    const sw = m.w - m.scrPadX * 2; // 137.2px
    const sh = m.h - m.scrPadTop - m.scrPadBot; // 35.6px

    ctx.save();
    ctx.beginPath();
    ctx.rect(sx, sy, sw, sh);
    ctx.clip();

    // 1) 深蓝黑 CTC 底盘 + 纵横分区网格
    ctx.fillStyle = PAL.scrBg;
    ctx.fillRect(sx, sy, sw, sh);

    ctx.strokeStyle = PAL.scrGrid;
    ctx.lineWidth = 0.35;
    for (let gx = sx + 14; gx < sx + sw; gx += 16) {
        ctx.beginPath();
        ctx.moveTo(gx, sy + 4.2);
        ctx.lineTo(gx, sy + sh - 3.0);
        ctx.stroke();
    }

    // 2) 顶栏标题与区段联锁模式
    ctx.fillStyle = PAL.scrBgSoft;
    ctx.fillRect(sx, sy, sw, 4.2);
    ctx.fillStyle = PAL.cyanDim;
    ctx.fillRect(sx, sy + 4.2, sw, 0.42);

    ctx.font = 'bold 2.9px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PAL.cyanHot;
    ctx.fillText('CTC-HUB E8 · 6-TRACK RAIL NETWORK (TRK-01..06)', sx + 2.2, sy + 2.2);

    ctx.textAlign = 'right';
    ctx.fillStyle = (st.sw1Mov || st.sw4Mov) ? PAL.sigAmber : PAL.tealMain;
    ctx.fillText((st.sw1Mov || st.sw4Mov) ? 'SWITCH TRANSIT' : 'AUTO-CTC ONLINE', sx + sw - 2.2, sy + 2.2);
    ctx.textAlign = 'left';

    // 3) 6 条互联铁路线 Y 坐标（自上而下均匀排布于 sy+7.6 .. sy+29.6，间距 4.4px，清晰不拥挤）
    //    T6 (北迂回线), T5 (编组/车库进线), T4 (货运/装甲支线), T3 (正线直通快线), T2 (北尽头支线), T1 (站台主线)
    const yT = [
        sy + 7.6,  // idx 0 -> TRK-06
        sy + 12.0, // idx 1 -> TRK-05
        sy + 16.4, // idx 2 -> TRK-04
        sy + 20.8, // idx 3 -> TRK-03
        sy + 25.2, // idx 4 -> TRK-02 (尽头支线)
        sy + 29.6, // idx 5 -> TRK-01 (主站台线)
    ];

    const lx0 = sx + 11.5;
    const lx1 = sx + sw - 3.0;
    const t2BufX = sx + 54.0;
    const t4BufX = sx + 24.0;

    // 左侧股道编号（T6..T1）
    ctx.font = 'bold 2.15px monospace';
    ['T6', 'T5', 'T4', 'T3', 'T2', 'T1'].forEach((lbl, i) => {
        ctx.fillStyle = (i >= 4) ? PAL.cyanHot : PAL.cyanBright;
        ctx.fillText(lbl, sx + 1.8, yT[i] + 0.1);
    });

    // 站台结构示意区块（PLAT-01 介于 T1/T2 间，PLAT-02 介于 T3/T4 间）
    const p1X = sx + 18.0;
    const p1W = 34.0;
    ctx.fillStyle = 'rgba(56, 189, 248, 0.15)';
    ctx.fillRect(p1X, yT[5] - 3.1, p1W, 2.0);
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.45)';
    ctx.lineWidth = 0.35;
    ctx.strokeRect(p1X, yT[5] - 3.1, p1W, 2.0);
    // PLAT-01 站台门 G1 / G2 状态条
    ctx.fillStyle = st.psdSyncedOpen ? PAL.sigGreen : PAL.sigRed;
    ctx.fillRect(p1X + 4.5, yT[5] - 1.5, 7.0, 0.55);
    ctx.fillRect(p1X + 19.0, yT[5] - 1.5, 7.0, 0.55);

    // 副站台 PLAT-02 示意区块（T3/T4 之间东段）
    ctx.fillStyle = 'rgba(56, 189, 248, 0.11)';
    ctx.fillRect(sx + 62.0, yT[3] - 3.0, 30.0, 1.8);
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.32)';
    ctx.strokeRect(sx + 62.0, yT[3] - 3.0, 30.0, 1.8);

    // 4) 绘制 6 条基础线路
    const drawRailLine = (xStart, xEnd, y, color, lw = 1.15) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.moveTo(xStart, y);
        ctx.lineTo(xEnd, y);
        ctx.stroke();
    };
    drawRailLine(lx0, lx1, yT[0], 'rgba(56, 189, 248, 0.44)', 1.1);                                      // T6
    drawRailLine(lx0, lx1, yT[1], st.sw4Rev ? 'rgba(45, 212, 191, 0.82)' : 'rgba(56, 189, 248, 0.44)', 1.1); // T5
    drawRailLine(t4BufX, lx1, yT[2], 'rgba(56, 189, 248, 0.38)', 1.05);                                  // T4 尽头装甲线
    drawRailLine(lx0, lx1, yT[3], 'rgba(56, 189, 248, 0.72)', 1.25);                                     // T3 直通快线
    drawRailLine(t2BufX, lx1, yT[4], st.sw1Rev ? 'rgba(45, 212, 191, 0.86)' : 'rgba(56, 189, 248, 0.42)', 1.15); // T2 支线
    drawRailLine(lx0, lx1, yT[5], st.sw1Rev ? 'rgba(239, 68, 68, 0.65)' : 'rgba(56, 189, 248, 0.85)', 1.3); // T1 主线

    // 尽头车挡红竖杠（T2 与 T4 西端）
    ctx.strokeStyle = PAL.sigRed;
    ctx.lineWidth = 1.05;
    [
        [t2BufX, yT[4]],
        [t4BufX, yT[2]],
    ].forEach(([bx, by]) => {
        ctx.beginPath();
        ctx.moveTo(bx, by - 1.3);
        ctx.lineTo(bx, by + 1.3);
        ctx.stroke();
    });

    // 5) 6 组互联渡线/道岔（SW-01..SW-06，连接全部 6 条线路）
    const crossovers = [
        { x0: sx + 88, y0: yT[4], x1: sx + 100, y1: yT[5], active: st.sw1Rev, moving: st.sw1Mov }, // SW-01 (T2<->T1)
        { x0: sx + 106, y0: yT[3], x1: sx + 118, y1: yT[4], active: false,    moving: false },     // SW-02 (T3<->T2)
        { x0: sx + 44, y0: yT[2], x1: sx + 55, y1: yT[3],  active: false,    moving: false },     // SW-03 (T4<->T3)
        { x0: sx + 74, y0: yT[1], x1: sx + 86, y1: yT[2],  active: st.sw4Rev, moving: st.sw4Mov }, // SW-04 (T5<->T4)
        { x0: sx + 32, y0: yT[0], x1: sx + 44, y1: yT[1],  active: true,     moving: false },     // SW-05 (T6<->T5)
        { x0: sx + 112, y0: yT[0], x1: sx + 123, y1: yT[1], active: false,    moving: false },     // SW-06 (T6<->T5 东)
    ];
    crossovers.forEach((swObj) => {
        ctx.strokeStyle = swObj.moving
            ? (st.blinkFast ? PAL.sigAmber : 'rgba(245, 158, 11, 0.32)')
            : (swObj.active ? PAL.tealMain : 'rgba(56, 189, 248, 0.30)');
        ctx.lineWidth = (swObj.active || swObj.moving) ? 1.2 : 0.85;
        ctx.beginPath();
        ctx.moveTo(swObj.x0, swObj.y0);
        ctx.lineTo(swObj.x1, swObj.y1);
        ctx.stroke();
    });

    // 闭塞分区绝缘节刻度
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.42)';
    ctx.lineWidth = 0.4;
    [sx + 30, sx + 56, sx + 82, sx + 108].forEach((bx) => {
        yT.forEach((yy, idx) => {
            if (idx === 4 && bx < t2BufX + 2) return;
            ctx.beginPath();
            ctx.moveTo(bx, yy - 0.9);
            ctx.lineTo(bx, yy + 0.9);
            ctx.stroke();
        });
    });

    // 6) 4 列实时列车位置示占：
    //    (a) TRK-01 主线：6 节满编装甲列车 BP-01 稳停于 PLAT-01
    const bpX = sx + 17.0;
    const bpW = 36.0;
    const carW = (bpW - 2.5) / 6;
    for (let c = 0; c < 6; c++) {
        ctx.fillStyle = (c === 5) ? PAL.sigAmber : '#ef4444';
        ctx.fillRect(bpX + c * (carW + 0.5), yT[5] - 1.05, carW, 2.1);
    }

    //    (b) TRK-02 支线：调车编组 SH-02 往返巡移
    const shX = t2BufX + 6.0 + st.sidingPos * (lx1 - t2BufX - 22.0);
    ctx.fillStyle = st.sw1Rev ? PAL.sigAmber : 'rgba(245, 158, 11, 0.72)';
    ctx.fillRect(shX, yT[4] - 0.95, 10.5, 1.9);
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(shX + 0.5, yT[4] - 0.35, 2.0, 0.7);

    //    (c) TRK-03 直通快线：运行列车 EX-04 平稳自西向东穿越全线
    const exX = lx0 + st.expPos * (lx1 - lx0);
    if (exX + 16 > lx0 && exX < lx1) {
        const cx0 = Math.max(lx0, exX);
        const cx1 = Math.min(lx1, exX + 15.0);
        ctx.fillStyle = PAL.cyanBright;
        ctx.fillRect(cx0, yT[3] - 0.95, cx1 - cx0, 1.9);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.max(cx0, cx1 - 2.4), yT[3] - 0.4, Math.min(2.2, cx1 - cx0), 0.8);
    }

    //    (d) TRK-06 / TRK-05 北侧线：货车编组 FR-09 自东向西缓缓巡行
    const frX = lx0 + st.frtPos * (lx1 - lx0);
    if (frX + 18 > lx0 && frX < lx1) {
        const fx0 = Math.max(lx0, frX);
        const fx1 = Math.min(lx1, frX + 17.5);
        ctx.fillStyle = '#f97316';
        ctx.fillRect(fx0, yT[0] - 0.9, fx1 - fx0, 1.8);
        ctx.fillStyle = '#ffedd5';
        ctx.fillRect(fx0 + 0.4, yT[0] - 0.35, Math.min(2.0, fx1 - fx0), 0.7);
    }

    //    (e) TRK-04 装甲待命线：静态停放补给车组
    ctx.fillStyle = 'rgba(239, 68, 68, 0.78)';
    ctx.fillRect(t4BufX + 4.5, yT[2] - 0.85, 14.0, 1.7);

    // 7) 9 处红/黄/绿信号点（清晰落于各股道咽喉）
    const signals = [
        { x: sx + 56.5,  y: yT[5] - 1.8, aspect: st.trk1Signal },
        { x: sx + 83.5,  y: yT[4] - 1.7, aspect: st.trk2Signal },
        { x: sx + 104.0, y: yT[5] - 1.8, aspect: st.sw1Rev ? 'red' : 'green' },
        { x: sx + 34.0,  y: yT[3] - 1.7, aspect: st.trk3WestSig },
        { x: sx + 96.0,  y: yT[3] - 1.7, aspect: st.trk3EastSig },
        { x: sx + 41.0,  y: yT[2] - 1.7, aspect: st.sw4Rev ? 'amber' : 'red' },
        { x: sx + 69.5,  y: yT[1] - 1.7, aspect: st.trk5Signal },
        { x: sx + 52.0,  y: yT[0] - 1.7, aspect: st.trk6Signal },
        { x: sx + 107.0, y: yT[0] - 1.7, aspect: 'green' },
    ];
    signals.forEach((sig) => {
        const col = (sig.aspect === 'amber' && (st.sw1Mov || st.sw4Mov) && !st.blinkFast)
            ? '#78350f'
            : getSignalColor(sig.aspect);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(sig.x, sig.y, 1.05, 0, TWO_PI);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(sig.x - 0.25, sig.y - 0.25, 0.32, 0, TWO_PI);
        ctx.fill();
    });

    // 8) 底部区段与编组摘要栏
    ctx.fillStyle = 'rgba(56, 189, 248, 0.10)';
    ctx.fillRect(sx, sy + sh - 2.9, sw, 2.9);
    ctx.font = 'bold 2.15px monospace';
    ctx.fillStyle = PAL.cyanBright;
    ctx.fillText('B01      B02      PLAT-01      SW-01/04      B05      EAST-EXIT', sx + 4.0, sy + sh - 1.45);

    // 屏幕微斜玻璃反光
    ctx.fillStyle = 'rgba(224, 242, 254, 0.04)';
    ctx.beginPath();
    ctx.moveTo(sx + sw * 0.10, sy);
    ctx.lineTo(sx + sw * 0.34, sy);
    ctx.lineTo(sx + sw * 0.16, sy + sh);
    ctx.lineTo(sx - sw * 0.06, sy + sh);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
}

// -------------------------------------------------------------------------
// 上层大屏 C（右，50×39.2）：数据与系统遥测屏（SYS-DAT）
// -------------------------------------------------------------------------
function drawUpperDataScreen(ctx, m, st) {
    const sx = m.x + m.scrPadX;
    const sy = m.y + m.scrPadTop;
    const sw = m.w - m.scrPadX * 2; // 45.6
    const sh = m.h - m.scrPadTop - m.scrPadBot; // 34.2

    ctx.save();
    ctx.beginPath();
    ctx.rect(sx, sy, sw, sh);
    ctx.clip();

    ctx.fillStyle = PAL.scrBg;
    ctx.fillRect(sx, sy, sw, sh);
    ctx.fillStyle = PAL.scrBgSoft;
    ctx.fillRect(sx, sy, sw, 4.0);
    ctx.fillStyle = PAL.cyanDim;
    ctx.fillRect(sx, sy + 4.0, sw, 0.42);

    ctx.font = 'bold 2.75px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PAL.cyanBright;
    ctx.fillText('SYS-DAT · PWR', sx + 1.5, sy + 2.1);

    const metrics = [
        { k: 'TRAC', v: `${st.voltV}V`,  pct: 0.78 + (st.voltV - 750) * 0.02, col: PAL.cyanMain },
        { k: 'LOAD', v: `${st.currKa}kA`, pct: st.loadPct,                     col: PAL.cyanBright },
        { k: 'BRAK', v: `${st.brakeBar}B`, pct: 0.68,                         col: PAL.tealMain },
        { k: 'RAIL', v: `${st.railTemp}C`, pct: 0.56,                         col: PAL.sigAmber },
    ];
    metrics.forEach((mt, i) => {
        const ry = sy + 6.0 + i * 4.05;
        ctx.font = 'bold 2.3px monospace';
        ctx.fillStyle = PAL.cyanBright;
        ctx.fillText(mt.k, sx + 1.5, ry);
        ctx.textAlign = 'right';
        ctx.fillStyle = PAL.cyanHot;
        ctx.fillText(mt.v, sx + sw - 1.5, ry);
        ctx.textAlign = 'left';

        ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
        ctx.fillRect(sx + 1.5, ry + 1.35, sw - 3.0, 1.0);
        ctx.fillStyle = mt.col;
        ctx.fillRect(sx + 1.5, ry + 1.35, (sw - 3.0) * Math.min(1, Math.max(0.1, mt.pct)), 1.0);
    });

    // 中下部实时供电负荷柱状波形
    const chartY = sy + 22.0;
    const chartH = 6.8;
    ctx.fillStyle = 'rgba(10, 26, 44, 0.72)';
    ctx.fillRect(sx + 1.4, chartY, sw - 2.8, chartH);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.24)';
    ctx.lineWidth = 0.35;
    ctx.strokeRect(sx + 1.4, chartY, sw - 2.8, chartH);

    const bars = 12;
    const bw = (sw - 5.2) / bars;
    for (let i = 0; i < bars; i++) {
        const wave = 0.28 + 0.50 * Math.abs(Math.sin(st.t * 0.72 + i * 0.56 + st.loadPct * 2.0));
        const bh = Math.max(0.8, (chartH - 1.0) * wave);
        ctx.fillStyle = (wave > 0.72) ? PAL.cyanHot : PAL.cyanMain;
        ctx.fillRect(sx + 2.4 + i * bw, chartY + chartH - 0.5 - bh, bw - 0.85, bh);
    }

    // 底部行调事件滚动日志（2 行）
    const logIdx = st.tick % 4;
    const logLines = [
        'BP-01 PLAT1 HOLD',
        'EX-04 TRK3 PASS',
        'SW-01 HTR ACTIVE',
        'FR-09 YARD SHIFT',
    ];
    ctx.fillStyle = 'rgba(56, 189, 248, 0.10)';
    ctx.fillRect(sx + 1.4, sy + 29.6, sw - 2.8, 3.8);
    ctx.font = 'bold 2.05px monospace';
    ctx.fillStyle = PAL.cyanHot;
    ctx.fillText(logLines[logIdx], sx + 2.0, sy + 30.8);
    ctx.fillStyle = PAL.cyanBright;
    ctx.fillText(logLines[(logIdx + 1) % 4], sx + 2.0, sy + 32.5);

    ctx.restore();
}

// -------------------------------------------------------------------------
// 下层 7 台真实比例笔电动态屏面（6 台不同行调界面 + 1 台休眠黑屏）
// -------------------------------------------------------------------------
function drawLowerLaptopScreenDynamic(ctx, lt, st) {
    const scrX = lt.x + 1.2;
    const scrY = lt.y + 1.15;
    const scrW = lt.w - 2.4;           // 18.0px
    const scrH = LAPTOP_LID_H - 2.0;   // 9.4px (1.91:1 真实宽屏比例)

    ctx.save();
    ctx.beginPath();
    ctx.rect(scrX, scrY, scrW, scrH);
    ctx.clip();

    if (lt.sleeping) {
        // 休眠黑屏：熄屏深黑玻璃 + 微弱斜反光，无背光、无画面
        ctx.fillStyle = '#070b10';
        ctx.fillRect(scrX, scrY, scrW, scrH);
        const offGrad = ctx.createLinearGradient(scrX, scrY, scrX + scrW, scrY + scrH);
        offGrad.addColorStop(0.00, 'rgba(180, 200, 224, 0.10)');
        offGrad.addColorStop(0.35, 'rgba(180, 200, 224, 0.02)');
        offGrad.addColorStop(0.60, 'rgba(200, 220, 240, 0.06)');
        offGrad.addColorStop(1.00, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = offGrad;
        ctx.fillRect(scrX, scrY, scrW, scrH);
        ctx.restore();
        return;
    }

    // 统一深蓝黑行调终端底 + 顶栏
    ctx.fillStyle = PAL.scrBg;
    ctx.fillRect(scrX, scrY, scrW, scrH);
    ctx.fillStyle = PAL.scrBgSoft;
    ctx.fillRect(scrX, scrY, scrW, 1.9);
    ctx.fillStyle = PAL.cyanDim;
    ctx.fillRect(scrX, scrY + 1.9, scrW, 0.3);

    ctx.font = 'bold 1.8px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PAL.cyanBright;
    ctx.fillText(lt.title, scrX + 0.8, scrY + 1.0);

    if (lt.mode === 'track_zoom') {
        // 1. 轨道图局部（SW-01 道岔局部放大）
        ctx.fillStyle = st.sw1Rev ? PAL.sigAmber : PAL.sigGreen;
        ctx.fillRect(scrX + scrW - 2.2, scrY + 0.5, 1.4, 0.85);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.50)';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(scrX + 1.2, scrY + 4.0); ctx.lineTo(scrX + scrW - 1.2, scrY + 4.0);
        ctx.moveTo(scrX + 1.2, scrY + 7.2); ctx.lineTo(scrX + scrW - 1.2, scrY + 7.2);
        ctx.stroke();
        ctx.strokeStyle = st.sw1Mov ? PAL.sigAmber : (st.sw1Rev ? PAL.tealMain : PAL.cyanMain);
        ctx.lineWidth = 0.95;
        ctx.beginPath();
        ctx.moveTo(scrX + 5.8, scrY + 4.0);
        ctx.lineTo(scrX + 12.2, scrY + 7.2);
        ctx.stroke();
        ctx.fillStyle = st.sw1Rev ? PAL.sigAmber : PAL.sigGreen;
        ctx.beginPath();
        ctx.arc(scrX + 5.8, scrY + 4.0, 0.85, 0, TWO_PI);
        ctx.fill();
    } else if (lt.mode === 'sig_list') {
        // 2. 信号列表（滚动扫描高亮）
        const hi = st.tick % 4;
        const cols = [st.trk1Signal, st.trk2Signal, st.trk3WestSig, st.trk5Signal];
        for (let r = 0; r < 4; r++) {
            const ry = scrY + 2.45 + r * 1.62;
            if (r === hi) {
                ctx.fillStyle = 'rgba(56, 189, 248, 0.24)';
                ctx.fillRect(scrX + 0.6, ry, scrW - 1.2, 1.32);
            }
            ctx.fillStyle = getSignalColor(cols[r]);
            ctx.fillRect(scrX + 1.1, ry + 0.24, 1.2, 0.82);
            ctx.fillStyle = (r === hi) ? PAL.cyanHot : PAL.cyanBright;
            ctx.fillRect(scrX + 3.0, ry + 0.38, 4.8, 0.52);
            ctx.fillStyle = 'rgba(56, 189, 248, 0.48)';
            ctx.fillRect(scrX + 8.6, ry + 0.38, 5.2 + ((r * 2 + st.tick) % 3), 0.52);
        }
    } else if (lt.mode === 'consist') {
        // 3. 编组信息（BP-01 6 节逐节巡检）
        const scan = st.tick % 6;
        const cw = (scrW - 3.6) / 6;
        for (let c = 0; c < 6; c++) {
            const cx = scrX + 0.9 + c * (cw + 0.36);
            ctx.fillStyle = (c === scan) ? 'rgba(56, 189, 248, 0.36)' : 'rgba(56, 189, 248, 0.14)';
            ctx.fillRect(cx, scrY + 2.8, cw, 3.6);
            ctx.strokeStyle = (c === scan) ? PAL.cyanHot : PAL.cyanMain;
            ctx.lineWidth = 0.32;
            ctx.strokeRect(cx, scrY + 2.8, cw, 3.6);
            ctx.fillStyle = (c === 5) ? PAL.sigAmber : PAL.sigGreen;
            ctx.fillRect(cx + 0.35, scrY + 5.2, cw - 0.7, 0.75);
        }
        ctx.fillStyle = PAL.cyanDim;
        ctx.fillRect(scrX + 0.9, scrY + 7.2, scrW - 1.8, 1.15);
        ctx.fillStyle = PAL.tealMain;
        ctx.fillRect(scrX + 0.9, scrY + 7.2, (scrW - 1.8) * 0.82, 1.15);
    } else if (lt.mode === 'cctv') {
        // 4. 站台监控画面（CAM-1 + REC 红点 + 扫描线）
        if (st.blinkSlow) {
            ctx.fillStyle = PAL.sigRed;
            ctx.beginPath();
            ctx.arc(scrX + scrW - 1.6, scrY + 0.95, 0.52, 0, TWO_PI);
            ctx.fill();
        }
        ctx.fillStyle = '#091826';
        ctx.fillRect(scrX + 0.7, scrY + 2.3, scrW - 1.4, scrH - 2.9);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
        ctx.fillRect(scrX + 1.4, scrY + 5.6, scrW - 2.8, 2.5);
        ctx.fillStyle = 'rgba(245, 158, 11, 0.58)';
        ctx.fillRect(scrX + 1.4, scrY + 4.3, scrW - 2.8, 0.38);
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.58)';
        ctx.lineWidth = 0.4;
        ctx.strokeRect(scrX + 2.6, scrY + 4.8, 5.2, 0.65);
        ctx.strokeRect(scrX + 10.0, scrY + 4.8, 5.2, 0.65);
        const scanY = scrY + 2.4 + ((st.t * 2.1) % (scrH - 3.1));
        ctx.fillStyle = 'rgba(125, 211, 252, 0.24)';
        ctx.fillRect(scrX + 0.7, scanY, scrW - 1.4, 0.5);
    } else if (lt.mode === 'schedule') {
        // 6. 运行时刻与进路表（TT-E8）
        const rowAct = (st.tick + 1) % 4;
        for (let r = 0; r < 4; r++) {
            const ry = scrY + 2.45 + r * 1.62;
            ctx.fillStyle = (r === rowAct) ? 'rgba(45, 212, 191, 0.22)' : 'rgba(14, 30, 48, 0.48)';
            ctx.fillRect(scrX + 0.6, ry, scrW - 1.2, 1.28);
            ctx.fillStyle = (r === rowAct) ? PAL.cyanHot : PAL.cyanBright;
            ctx.fillRect(scrX + 1.1, ry + 0.36, 3.6, 0.52);
            ctx.fillStyle = (r === 0) ? PAL.sigGreen : ((r === 2) ? PAL.sigAmber : PAL.cyanMain);
            ctx.fillRect(scrX + 5.6, ry + 0.36, 7.2 + ((r + st.tick) % 3), 0.52);
        }
    } else if (lt.mode === 'power_diag') {
        // 7. 供电与冬日融雪监测（PWR-T：双柱负荷 + 融雪温度条）
        const bars = 6;
        const bw = (scrW - 3.0) / bars;
        for (let i = 0; i < bars; i++) {
            const wv = 0.30 + 0.55 * Math.abs(Math.sin(st.t * 0.8 + i * 0.7));
            const bh = (scrH - 3.6) * wv;
            ctx.fillStyle = (i >= 4) ? PAL.sigAmber : PAL.cyanMain;
            ctx.fillRect(scrX + 1.5 + i * bw, scrY + scrH - 0.8 - bh, bw - 0.6, bh);
        }
    }

    ctx.restore();
}

// =========================================================================
// 主动态绘制入口（绕台体中心旋转 180°，零 shadowBlur，光效仅来自屏幕与指示灯）
// =========================================================================
function drawStationConsoleDynamic(ctx) {
    const S = EAST_STATION_CONSOLE_SPEC;
    if (!_cachedStaticCanvas) {
        buildConsoleStaticOffscreen();
    }

    const nowSec = (typeof performance !== 'undefined' && performance.now)
        ? (performance.now() * 0.001)
        : ((Date.now() - MODULE_START_MS) * 0.001);
    const st = computeDispatchState(nowSec);

    ctx.save();
    ctx.translate(S.originX, S.originY);
    ctx.rotate(S.angle);
    ctx.translate(S.centerX, S.centerY);
    ctx.rotate(S.facingRot); // 精确旋转 180°：上层大屏在南侧靠站台，下层笔电在北侧靠操作者

    // 1) 静态 2× 超采样底座
    const b = _cachedStaticBounds;
    ctx.drawImage(_cachedStaticCanvas, b.minX, b.minY, b.logicalW, b.logicalH);

    // 2) 上层三联大屏动态画面 + 克制屏幕自发光 + 边框硬件电源/通讯灯
    const scrGlow = getSoftGlowSprite(
        'disp_scr_cyan',
        'rgba(56, 189, 248, 0.22)',
        'rgba(14, 165, 233, 0.07)'
    );
    UPPER_MONITORS.forEach((m, idx) => {
        if (m.id === 'SIG_STATUS') drawUpperSignalScreen(ctx, m, st);
        else if (m.id === 'TRACK_MIMIC') drawUpperTrackMimicScreen(ctx, m, st);
        else drawUpperDataScreen(ctx, m, st);

        const cx = m.x + m.w * 0.5;
        ctx.save();
        ctx.globalAlpha = 0.52;
        ctx.drawImage(scrGlow, cx - m.w * 0.54, m.y + m.h - 10.0, m.w * 1.08, 17.0);
        ctx.restore();

        drawTinyLed(
            ctx,
            m.x + m.w - 3.0,
            m.y + m.h - 1.35,
            0.50,
            PAL.sigGreen,
            PAL.sigGreenCore,
            'led_grn_sm',
            'rgba(34, 197, 94, 0.45)',
            'rgba(34, 197, 94, 0.12)',
            0.95,
            4.0
        );
        const rxBlink = ((Math.floor(st.t * (3.2 + idx * 0.7)) + idx) % 3) !== 0;
        drawTinyLed(
            ctx,
            m.x + m.w - 4.7,
            m.y + m.h - 1.35,
            0.38,
            rxBlink ? PAL.cyanMain : '#0c3048',
            rxBlink ? PAL.cyanHot : null,
            rxBlink ? 'led_cyn_sm' : null,
            'rgba(56, 189, 248, 0.40)',
            'rgba(56, 189, 248, 0.10)',
            rxBlink ? 0.90 : 0.45,
            3.4
        );
    });

    // 3) 下层 7 台真实比例笔电动态画面 + 屏幕自发光 + 电源/休眠/SSD/网卡/电源砖指示灯
    const ltGlow = getSoftGlowSprite(
        'disp_lt_cyan',
        'rgba(56, 189, 248, 0.18)',
        'rgba(14, 165, 233, 0.05)'
    );
    LOWER_LAPTOPS.forEach((lt, idx) => {
        drawLowerLaptopScreenDynamic(ctx, lt, st);

        const baseY = lt.y + LAPTOP_LID_H + LAPTOP_HINGE_H;
        const brickX = lt.x + 1.4;
        const brickY = lt.y - 3.0;

        // 电源砖通电微绿点
        drawTinyLed(ctx, brickX + 2.9, brickY + 0.92, 0.28, PAL.sigGreen, PAL.sigGreenCore, null, null, null, 0.85, 2.0);

        if (lt.sleeping) {
            // 休眠笔电：无屏幕光，仅留缓慢呼吸琥珀电源灯 + 前沿充电微绿点
            const sleepPulse = 0.22 + 0.78 * (0.5 + 0.5 * Math.sin(st.t * 2.4));
            drawTinyLed(
                ctx,
                lt.x + lt.w - 2.1,
                baseY + 0.85,
                0.44,
                PAL.sigAmber,
                PAL.sigAmberCore,
                'led_amb_sleep',
                'rgba(245, 158, 11, 0.52)',
                'rgba(245, 158, 11, 0.14)',
                sleepPulse,
                4.8
            );
            drawTinyLed(ctx, lt.x + 2.4, lt.y + lt.h - 0.65, 0.30, PAL.sigGreen, PAL.sigGreenCore, null, null, null, 0.78, 2.4);
        } else {
            ctx.save();
            ctx.globalAlpha = 0.38;
            ctx.drawImage(ltGlow, lt.x + 0.8, lt.y + 8.5, lt.w - 1.6, 9.2);
            ctx.restore();

            drawTinyLed(
                ctx,
                lt.x + lt.w - 2.1,
                baseY + 0.85,
                0.38,
                PAL.cyanBright,
                PAL.cyanHot,
                'led_cyn_sm',
                'rgba(125, 211, 252, 0.42)',
                'rgba(56, 189, 248, 0.12)',
                0.92,
                3.6
            );
            drawTinyLed(ctx, lt.x + 2.4, lt.y + lt.h - 0.65, 0.30, PAL.sigGreen, PAL.sigGreenCore, null, null, null, 0.90, 2.4);
            const hddAct = ((Math.floor(st.t * (4.4 + idx * 0.9)) + idx * 2) % 4) === 0;
            if (hddAct) {
                drawTinyLed(ctx, lt.x + 3.6, lt.y + lt.h - 0.65, 0.26, PAL.sigAmber, PAL.sigAmberCore, null, null, null, 0.85, 2.2);
            }

            // 后沿 RJ45 网口链路绿/黄活动微灯
            const ethPortX = lt.x + lt.w - 4.4;
            const ethAct = ((Math.floor(st.t * (5.0 + idx * 0.8)) + idx) % 2) === 0;
            ctx.fillStyle = PAL.sigGreen;
            ctx.fillRect(ethPortX - 0.7, lt.y - 0.28, 0.45, 0.38);
            if (ethAct) {
                ctx.fillStyle = PAL.sigAmber;
                ctx.fillRect(ethPortX + 0.2, lt.y - 0.28, 0.45, 0.38);
            }
        }
    });

    // 4) 两侧行调功能盒状态指示灯
    // 左侧对讲机通电绿灯 + 快捷键盘确认微灯
    drawTinyLed(ctx, -116.8, 12.1, 0.42, PAL.sigGreen, PAL.sigGreenCore, 'led_grn_sm', 'rgba(34, 197, 94, 0.42)', 'rgba(34, 197, 94, 0.10)', 0.90, 3.6);
    drawTinyLed(ctx, -105.6, 29.4, 0.36, st.sw1Rev ? PAL.sigAmber : PAL.sigGreen, null, null, null, null, 0.88, 2.5);

    // 右侧广播 PA 通电灯 + 急停/联锁 3 灯组
    drawTinyLed(ctx, 111.6, 12.2, 0.40, PAL.sigGreen, PAL.sigGreenCore, 'led_grn_sm', 'rgba(34, 197, 94, 0.40)', 'rgba(34, 197, 94, 0.10)', 0.88, 3.4);

    const emCx = 119.2;
    drawTinyLed(ctx, emCx - 2.1, 32.8, 0.44, PAL.sigGreen, PAL.sigGreenCore, 'led_grn_sm', 'rgba(34, 197, 94, 0.45)', 'rgba(34, 197, 94, 0.12)', 0.95, 3.8);
    const swLedOn = (st.sw1Mov || st.sw4Mov) ? st.blinkFast : (st.sw1Rev || st.sw4Rev);
    drawTinyLed(
        ctx,
        emCx,
        32.8,
        0.44,
        swLedOn ? PAL.sigAmber : '#452809',
        swLedOn ? PAL.sigAmberCore : null,
        swLedOn ? 'led_amb_sleep' : null,
        'rgba(245, 158, 11, 0.48)',
        'rgba(245, 158, 11, 0.14)',
        swLedOn ? 0.95 : 0.65,
        4.0
    );
    drawTinyLed(ctx, emCx + 2.1, 32.8, 0.44, '#7f1d1d', null, null, null, null, 0.80, 2.8);

    ctx.restore();
}

// =========================================================================
// 导出动态 Prop 工厂：独立动态道具层，纯视觉无碰撞（noCollision: true）
// =========================================================================
export function getEastStationConsoleProp() {
    const S = EAST_STATION_CONSOLE_SPEC;

    const corners = [
        consoleLocalToWorld(-S.halfW - 12, -S.halfH - 12),
        consoleLocalToWorld(S.halfW + 12, -S.halfH - 12),
        consoleLocalToWorld(-S.halfW - 12, S.halfH + 12),
        consoleLocalToWorld(S.halfW + 12, S.halfH + 12),
    ];
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const pt of corners) {
        if (pt.x < minX) minX = pt.x;
        if (pt.x > maxX) maxX = pt.x;
        if (pt.y < minY) minY = pt.y;
        if (pt.y > maxY) maxY = pt.y;
    }

    return {
        id: 'l8_east_station_dispatch_console',
        type: 'station_dispatch_console',
        x: minX,
        y: minY,
        w: maxX - minX,
        h: maxY - minY,
        cx: (minX + maxX) * 0.5,
        cy: (minY + maxY) * 0.5,
        cullMinX: minX,
        cullMaxX: maxX,
        cullMinY: minY,
        cullMaxY: maxY,
        noCollision: true,
        label: 'STATION DISPATCH CONSOLE',
        displayName: 'DISPATCH CONSOLE',
        hideLabel: true,
        draw: function(ctx) {
            drawStationConsoleDynamic(ctx);
        },
    };
}
