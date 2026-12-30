// =========================================================================
// Level 8 东侧房间 · 车站站台分段贴地照明实装（独立窄长方形嵌地灯段，平铺绘制，无透视）
// 职责：
//   - 排布于黄安全线内侧（站台花岗岩台面一侧，而非靠列车台缘一侧），沿安全线内缘稀疏均布
//     12 段独立窄长方形贴地灯段（SW 主站台 5 段 + 折退竖边 1 段 + NE 支线侧 6 段），
//     段间净留空 56–102px（约段长 22px 的 2.5–4.6 倍），完整露出灰花岗岩台面。
//   - 全部灯段精确避开黄安全线、所有乘车标记框与箭头、STAND BEHIND LINE / STAND CLEAR /
//     03-R / 支线停车刻度、地漏、144px 站台伸缩缝及站台调度台。
//   - 每段齐平嵌入花岗岩台面（无独立灯具、不凸起），含四周暗嵌缝、齐平金属灯槽边框、
//     两端封口与平整磨砂透光面。
//   - 高亮蓝银冷白点亮效果（看齐站台门指示灯亮度与自发光感）：纯白高亮灯芯 + 蓝银透光体 +
//     双层叠加（lighter）紧贴灯段的克制蓝银冷白光晕（零 shadowBlur，不做大面积泛光）。
//   - 动态：11 段稳定常亮，仅 SW-04（x = -171.0, y = -16.2）一段做旧并按本关现有灯光闪烁节奏
//     （3.94s 周期 = 0.94s 3 轻闪 1 深闪事件 + 3.00s 安静）忽明忽暗。
//   - 2× 超采样离屏静态灯槽底座 + 轻量逐帧叠加发光层，纯视觉无碰撞（noCollision: true）。
// =========================================================================

// 与 level7_test_station_platform.js 车站局部坐标系严格同源
export const EAST_STATION_LIGHTING_SPEC = {
    originX: 2413.8,
    originY: 1514.2,
    angle: -0.5824,

    // 嵌地灯段中心线：全部位于黄安全线内侧（站台灰花岗岩台面上，严格避开黄线暗边）
    //   SW 黄安全线中心 -11.9（暗边 -13.5..-10.3） -> 灯段中心 -16.2（外缝 -17.6..-14.8）
    //   折退黄安全线中心 -63.5（暗边 -65.1..-61.9） -> 灯段中心 -67.8（外缝 -69.2..-66.4）
    //   NE 黄安全线中心 -42.1（暗边 -43.7..-40.5） -> 灯段中心 -46.4（外缝 -47.8..-45.0，严避调度台 -50.0）
    ySW: -16.2,
    xStep: -67.8,
    yNE: -46.4,

    // 独立窄长方形灯段规格
    segLenH: 22.0,
    segLenStep: 11.6,

    // 横截面尺寸（齐平地面，结构清晰可读）
    grooveW: 2.80,      // 四周花岗岩切槽暗嵌缝总宽
    frameW: 2.30,       // 齐平深灰阳极氧化金属边框宽
    lensW: 1.42,        // 平整磨砂透光面宽
    endFrameT: 1.40,    // 两端金属收口厚度
};

// 严格复刻游戏内既有灯光闪烁节奏（level7_test_weapon.js _L8_FLICKER_KEYS：3.94s = 0.94s 事件 + 3.00s 安静）
const FLICKER_PERIOD_MS = 3940;
const FLICKER_EVENT_SEC = 0.94;
const FLICKER_KEYS = [
    [0.00, 1.00], [0.12, 0.88], [0.20, 1.00],
    [0.32, 0.86], [0.40, 1.00],
    [0.52, 0.88], [0.60, 1.00],
    [0.68, 0.62], [0.76, 0.62], [0.94, 1.00],
];

// 蓝银冷白照明色板（与通道、停机坪同语言，亮度看齐站台门高亮指示灯）
const PAL = {
    groutDark: 'rgba(8, 11, 16, 0.92)',
    frameHi: '#5a6675',
    frameMid: '#3b4450',
    frameLow: '#252c36',
    frameBevel: 'rgba(216, 232, 248, 0.40)',
    endSeam: 'rgba(8, 11, 16, 0.86)',
    cavityDark: '#0b1018',

    lensOff: '#2f3946',
    lensOffAged: '#43484e',
    lensLit: '#86c6f0',       // 克制清亮的蓝银冷白发光体（清晰点亮但不刺眼过曝）
    lensLitAged: '#82b4d0',
    coreLit: '#e4f4ff',       // 柔和冷白灯芯（保留自发光层次，避免纯白溢光）
    coreLitAged: '#d4e8f6',
};

// 构建 12 段位于黄线内侧（站台花岗岩台面）的稀疏独立灯段，严格避让所有乘车标记/文字/伸缩缝/地漏
function buildPlatformSideSegments() {
    const S = EAST_STATION_LIGHTING_SPEC;
    return [
        // 1) SW 主站台（y = -16.2，黄安全线北侧，精准落于各登车区与标语之间的开阔花岗岩空档）
        { id: 'SW-01', orient: 'h', cx: -506.0, cy: S.ySW, len: S.segLenH, agedFlicker: false }, // CAR 01-B 与 GATE-01 之间
        { id: 'SW-02', orient: 'h', cx: -384.5, cy: S.ySW, len: S.segLenH, agedFlicker: false }, // GATE-01 与 STAND BEHIND LINE 之间
        { id: 'SW-03', orient: 'h', cx: -293.0, cy: S.ySW, len: S.segLenH, agedFlicker: false }, // STAND BEHIND LINE 与 GATE-02 之间
        { id: 'SW-04', orient: 'h', cx: -171.0, cy: S.ySW, len: S.segLenH, agedFlicker: true  }, // GATE-02 与 CAR 03 标语之间（唯一老化闪烁段）
        { id: 'SW-05', orient: 'h', cx: -83.0,  cy: S.ySW, len: S.segLenH, agedFlicker: false }, // CAR 03 标语与折退黄线之间

        // 2) 折退竖边（x = -67.8，竖向黄线西侧，位于 03-R 东侧与折退地漏北侧的净空段）
        { id: 'STEP-01', orient: 'v', cx: S.xStep, cy: -34.5, len: S.segLenStep, agedFlicker: false },

        // 3) NE 支线侧（y = -46.4，NE 黄安全线北侧，避开调度台、停车黄刻度、STAND CLEAR 与 3 条伸缩缝）
        { id: 'NE-01', orient: 'h', cx: -10.0,  cy: S.yNE, len: S.segLenH, agedFlicker: false }, // 调度台正前方花岗岩带
        { id: 'NE-02', orient: 'h', cx: 114.0,  cy: S.yNE, len: S.segLenH, agedFlicker: false }, // +93 伸缩缝东侧至 PLAT-02 刻度西侧
        { id: 'NE-03', orient: 'h', cx: 212.0,  cy: S.yNE, len: S.segLenH, agedFlicker: false }, // PLAT-02 刻度与 +237 伸缩缝之间
        { id: 'NE-04', orient: 'h', cx: 310.0,  cy: S.yNE, len: S.segLenH, agedFlicker: false }, // BERTH-A 刻度与 STAND CLEAR 之间
        { id: 'NE-05', orient: 'h', cx: 406.0,  cy: S.yNE, len: S.segLenH, agedFlicker: false }, // +381 伸缩缝与 BERTH-B 刻度之间
        { id: 'NE-06', orient: 'h', cx: 484.0,  cy: S.yNE, len: S.segLenH, agedFlicker: false }, // BERTH-B 刻度至干船坞收口之间
    ];
}

const LIGHT_SEGMENTS = buildPlatformSideSegments();

let _cachedHousingCanvas = null;
let _cachedHousingBounds = null;
let _glowSpriteFresh = null;
let _glowSpriteAged = null;

function localToWorld(lx, ly) {
    const S = EAST_STATION_LIGHTING_SPEC;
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

// 预烘焙蓝银冷白高亮叠加光晕精灵（零 shadowBlur，配合 lighter 混合模式实现看齐指示灯的真实点亮感）
function getSegmentGlowSprite(aged) {
    if (!aged && _glowSpriteFresh) return _glowSpriteFresh;
    if (aged && _glowSpriteAged) return _glowSpriteAged;

    const w = 128;
    const h = 64;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const gctx = c.getContext('2d');

    gctx.save();
    gctx.translate(w * 0.5, h * 0.5);
    gctx.scale(w * 0.5, h * 0.5);
    const g = gctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    if (aged) {
        g.addColorStop(0.00, 'rgba(206, 230, 248, 0.64)');
        g.addColorStop(0.22, 'rgba(126, 186, 228, 0.28)');
        g.addColorStop(0.52, 'rgba(78, 142, 200, 0.08)');
        g.addColorStop(1.00, 'rgba(66, 128, 190, 0)');
    } else {
        g.addColorStop(0.00, 'rgba(215, 240, 255, 0.72)');
        g.addColorStop(0.22, 'rgba(122, 198, 248, 0.34)');
        g.addColorStop(0.52, 'rgba(76, 158, 232, 0.10)');
        g.addColorStop(1.00, 'rgba(62, 142, 224, 0)');
    }
    gctx.fillStyle = g;
    gctx.beginPath();
    gctx.arc(0, 0, 1, 0, Math.PI * 2);
    gctx.fill();
    gctx.restore();

    if (aged) {
        _glowSpriteAged = c;
    } else {
        _glowSpriteFresh = c;
    }
    return c;
}

// 复用游戏内既有灯光闪烁波形，将 [0.62..1.00] 映射为老化灯段的真实忽明忽暗强度
function sampleAgedSegmentIntensity(nowMs) {
    const phase = (nowMs % FLICKER_PERIOD_MS) / 1000;
    if (phase <= 0 || phase >= FLICKER_EVENT_SEC) {
        return 0.86; // 安静期：比完好段略低一丝老化底亮，保持稳亮
    }
    let rawB = 1.0;
    for (let i = 0; i < FLICKER_KEYS.length - 1; i++) {
        const [t0, b0] = FLICKER_KEYS[i];
        const [t1, b1] = FLICKER_KEYS[i + 1];
        if (phase >= t0 && phase < t1) {
            const u = (phase - t0) / (t1 - t0);
            rawB = b0 + (b1 - b0) * u;
            break;
        }
    }
    // rawB = 1.00 -> 0.86，0.86..0.88 -> 0.52..0.58，0.62 -> 0.08（近熄暗落）
    const norm = Math.max(0, Math.min(1, (rawB - 0.62) / (1.00 - 0.62)));
    return 0.08 + norm * 0.78;
}

// =========================================================================
// 1. 静态 2× 超采样灯槽底座烘焙（四周暗嵌缝、齐平金属边框、两端封口与熄灯腔底）
// =========================================================================
function drawSingleFlushHousing(ctx, S, seg) {
    const len = seg.len;
    const gw = S.grooveW;
    const fw = S.frameW;
    const lw = S.lensW;
    const endT = S.endFrameT;
    const lensLen = len - endT * 2;

    ctx.save();
    ctx.translate(seg.cx, seg.cy);
    if (seg.orient === 'v') {
        ctx.rotate(Math.PI * 0.5);
    }

    // 1A) 花岗岩台面切槽四周深暗嵌缝（在中性灰花岗岩上拉清金属边框与石材收口）
    ctx.fillStyle = PAL.groutDark;
    traceRoundRect(ctx, -len * 0.5 - 0.4, -gw * 0.5, len + 0.8, gw, 0.55);
    ctx.fill();

    // 1B) 齐平深灰金属灯槽边框（深色高对比框体，衬托蓝银冷白高亮发光面）
    const frameGrad = ctx.createLinearGradient(0, -fw * 0.5, 0, fw * 0.5);
    frameGrad.addColorStop(0.00, PAL.frameHi);
    frameGrad.addColorStop(0.45, PAL.frameMid);
    frameGrad.addColorStop(1.00, PAL.frameLow);
    ctx.fillStyle = frameGrad;
    traceRoundRect(ctx, -len * 0.5, -fw * 0.5, len, fw, 0.38);
    ctx.fill();

    // 齐平边框微倒角亮线
    ctx.strokeStyle = PAL.frameBevel;
    ctx.lineWidth = 0.30;
    traceRoundRect(ctx, -len * 0.5 + 0.22, -fw * 0.5 + 0.22, len - 0.44, fw - 0.44, 0.28);
    ctx.stroke();

    // 两端金属边框收口微缝
    ctx.fillStyle = PAL.endSeam;
    ctx.fillRect(-len * 0.5 + endT - 0.16, -fw * 0.5 + 0.14, 0.34, fw - 0.28);
    ctx.fillRect(len * 0.5 - endT - 0.18, -fw * 0.5 + 0.14, 0.34, fw - 0.28);

    // 1C) 深色光学内槽 + 未点亮磨砂透光面底衬（老化段暗落时清晰可见深暗灯槽）
    ctx.fillStyle = PAL.cavityDark;
    ctx.fillRect(-lensLen * 0.5 - 0.2, -(lw + 0.32) * 0.5, lensLen + 0.4, lw + 0.32);

    ctx.fillStyle = seg.agedFlicker ? PAL.lensOffAged : PAL.lensOff;
    ctx.fillRect(-lensLen * 0.5, -lw * 0.5, lensLen, lw);

    // 1D) 唯一老化段静态微熏旧化痕（两端发暗 + 中部微暗斑）
    if (seg.agedFlicker) {
        const lx0 = -lensLen * 0.5;
        const lx1 = lensLen * 0.5;
        const gL = ctx.createLinearGradient(lx0, 0, lx0 + 4.8, 0);
        gL.addColorStop(0.0, 'rgba(14, 16, 20, 0.72)');
        gL.addColorStop(1.0, 'rgba(14, 16, 20, 0)');
        ctx.fillStyle = gL;
        ctx.fillRect(lx0, -lw * 0.5, 4.8, lw);

        const gR = ctx.createLinearGradient(lx1, 0, lx1 - 4.8, 0);
        gR.addColorStop(0.0, 'rgba(14, 16, 20, 0.64)');
        gR.addColorStop(1.0, 'rgba(14, 16, 20, 0)');
        ctx.fillStyle = gR;
        ctx.fillRect(lx1 - 4.8, -lw * 0.5, 4.8, lw);

        ctx.fillStyle = 'rgba(20, 24, 28, 0.40)';
        ctx.fillRect(-2.4, -lw * 0.5 + 0.12, 3.4, lw - 0.24);
    }

    ctx.restore();
}

function buildStaticHousingOffscreen() {
    const S = EAST_STATION_LIGHTING_SPEC;
    const pad = 8.0;

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    LIGHT_SEGMENTS.forEach((seg) => {
        const hw = seg.orient === 'h' ? seg.len * 0.5 : S.grooveW * 0.5;
        const hh = seg.orient === 'h' ? S.grooveW * 0.5 : seg.len * 0.5;
        if (seg.cx - hw < minX) minX = seg.cx - hw;
        if (seg.cx + hw > maxX) maxX = seg.cx + hw;
        if (seg.cy - hh < minY) minY = seg.cy - hh;
        if (seg.cy + hh > maxY) maxY = seg.cy + hh;
    });
    minX -= pad;
    maxX += pad;
    minY -= pad;
    maxY += pad;

    const logicalW = Math.ceil(maxX - minX);
    const logicalH = Math.ceil(maxY - minY);
    const dpr = 2;

    const canvas = document.createElement('canvas');
    canvas.width = logicalW * dpr;
    canvas.height = logicalH * dpr;
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    ctx.translate(-minX, -minY);

    LIGHT_SEGMENTS.forEach((seg) => {
        drawSingleFlushHousing(ctx, S, seg);
    });

    _cachedHousingCanvas = canvas;
    _cachedHousingBounds = { minX, minY, logicalW, logicalH };
}

// =========================================================================
// 2. 实时高亮蓝银冷白发光层（看齐站台门指示灯的纯白灯芯 + 双层 lighter 叠加贴地微光）
// =========================================================================
function drawSingleSegmentLit(ctx, S, seg, intensity) {
    if (intensity <= 0.01) return;

    const len = seg.len;
    const lw = S.lensW;
    const lensLen = len - S.endFrameT * 2;
    const halfL = lensLen * 0.5;
    const isAged = !!seg.agedFlicker;

    ctx.save();
    ctx.translate(seg.cx, seg.cy);
    if (seg.orient === 'v') {
        ctx.rotate(Math.PI * 0.5);
    }

    // 2A) 高饱和蓝银发光透光面 + 纯白高光灯芯（直接看齐指示灯核心亮度）
    ctx.save();
    ctx.globalAlpha = Math.min(1.0, intensity);
    ctx.fillStyle = isAged ? PAL.lensLitAged : PAL.lensLit;
    traceRoundRect(ctx, -halfL, -lw * 0.5, lensLen, lw, 0.25);
    ctx.fill();

    // 柔和冷白内芯（占透光面约 48% 宽，清晰点亮而不冲糊边框）
    const coreH = lw * 0.48;
    ctx.fillStyle = isAged ? PAL.coreLitAged : PAL.coreLit;
    traceRoundRect(ctx, -halfL + 0.75, -coreH * 0.5, Math.max(0, lensLen - 1.5), coreH, 0.18);
    ctx.fill();

    // 老化段透光面保留极淡发暗斑点
    if (isAged) {
        ctx.globalAlpha = 0.28;
        ctx.fillStyle = '#1b222a';
        ctx.fillRect(-2.4, -lw * 0.5, 3.4, lw);
    }
    ctx.restore();

    // 2B) 克制双层叠加（lighter）贴地冷白微光（收紧范围与透明度，紧贴灯段四周不溢出）
    const glowSpr = getSegmentGlowSprite(isAged);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // 外层贴地柔和微光（紧收在灯槽外缘约 4px 内，不侵染黄线与大片花岗岩）
    const outerW = lensLen + 7.5;
    const outerH = 10.5;
    ctx.globalAlpha = Math.min(1.0, 0.32 * intensity);
    ctx.drawImage(glowSpr, -outerW * 0.5, -outerH * 0.5, outerW, outerH);

    // 内层紧贴灯槽的微亮光边（提供明确点亮感且不把金属框冲白）
    const innerW = lensLen + 2.6;
    const innerH = 5.2;
    ctx.globalAlpha = Math.min(1.0, 0.44 * intensity);
    ctx.drawImage(glowSpr, -innerW * 0.5, -innerH * 0.5, innerW, innerH);

    ctx.restore();
    ctx.restore();
}

// =========================================================================
// 3. 主绘制入口（先贴 2× 静态灯槽底座，再实时叠加蓝银冷白发光层与单段老化闪烁）
// =========================================================================
function drawStationPlatformLighting(ctx) {
    const S = EAST_STATION_LIGHTING_SPEC;
    if (!_cachedHousingCanvas) {
        buildStaticHousingOffscreen();
    }

    const flickerIntensity = sampleAgedSegmentIntensity(Date.now());

    ctx.save();
    ctx.translate(S.originX, S.originY);
    ctx.rotate(S.angle);

    const b = _cachedHousingBounds;
    ctx.drawImage(_cachedHousingCanvas, b.minX, b.minY, b.logicalW, b.logicalH);

    for (let i = 0; i < LIGHT_SEGMENTS.length; i++) {
        const seg = LIGHT_SEGMENTS[i];
        const intensity = seg.agedFlicker ? flickerIntensity : 1.0;
        drawSingleSegmentLit(ctx, S, seg, intensity);
    }

    ctx.restore();
}

// =========================================================================
// 导出地面层照明 Prop（注册于站台门、调度台、铁道与列车之前，纯视觉无碰撞）
// =========================================================================
export function getEastStationPlatformLightingProp() {
    const S = EAST_STATION_LIGHTING_SPEC;
    const pad = 22.0;

    let lMinX = Infinity, lMaxX = -Infinity, lMinY = Infinity, lMaxY = -Infinity;
    LIGHT_SEGMENTS.forEach((seg) => {
        const hw = seg.orient === 'h' ? seg.len * 0.5 : S.grooveW * 0.5;
        const hh = seg.orient === 'h' ? S.grooveW * 0.5 : seg.len * 0.5;
        if (seg.cx - hw < lMinX) lMinX = seg.cx - hw;
        if (seg.cx + hw > lMaxX) lMaxX = seg.cx + hw;
        if (seg.cy - hh < lMinY) lMinY = seg.cy - hh;
        if (seg.cy + hh > lMaxY) lMaxY = seg.cy + hh;
    });

    const corners = [
        localToWorld(lMinX - pad, lMinY - pad),
        localToWorld(lMaxX + pad, lMinY - pad),
        localToWorld(lMinX - pad, lMaxY + pad),
        localToWorld(lMaxX + pad, lMaxY + pad),
    ];

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const pt of corners) {
        if (pt.x < minX) minX = pt.x;
        if (pt.x > maxX) maxX = pt.x;
        if (pt.y < minY) minY = pt.y;
        if (pt.y > maxY) maxY = pt.y;
    }

    return {
        id: 'l8_east_station_platform_lighting',
        type: 'east_station_platform_lighting',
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
        label: 'STATION PLATFORM EDGE LIGHTING',
        draw: function(ctx) {
            drawStationPlatformLighting(ctx);
        },
    };
}
