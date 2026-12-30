// =========================================================================
// Level 8 东侧房间 · 车站站台门（屏蔽门 PSD）极简高辨识度动态实装（平铺绘制，无透视）
// 职责：
//   - 整组站台门为三扇一排的连体单元（极简高对比架构，优先确保俯视游戏比例下的清晰辨识度）：
//       1) 左侧滑动门扇 (PSD-01)：整块无框纯银色厚重玻璃，闭门覆盖 x = -490.0..-394.0（对齐 GATE-01），
//          感应后朝外侧（向左 -X）平稳滑开 84px。
//       2) 中间共用固定扇 (FIXED-MID)：整块无框纯银色厚重玻璃，位于两门洞之间 x = -387.6..-286.4，
//          退居靠轨侧平面与滑动扇形成清晰错层，固定不动，仅此一处。
//       3) 右侧滑动门扇 (PSD-02)：整块无框纯银色厚重玻璃，闭门覆盖 x = -280.0..-184.0（对齐 GATE-02），
//          感应后朝外侧（向右 +X）平稳滑开 84px。
//   - 简化结构与强可读性：
//       * 每扇门均是一整块完整纯银厚重玻璃，无三段分格、无不锈钢外框与细碎零件。
//       * 门框简化为 4 座深灰哑光结构锚柱，地面滑轨简化为单道干净连续暗色凹槽与简明端阻。
//       * 高亮联动指示灯：中央双柱大尺寸主灯 + 外侧双柱联动灯条，闭门亮红 / 启闭闪琥珀 / 全开亮绿，
//         叠加强效零 shadowBlur 径向辉光，确保正常视距下清晰醒目。
//   - 2× 超采样静态底座 + 轻量动态绘制层，纯视觉无碰撞（noCollision: true）。
// =========================================================================

const DEG2RAD = Math.PI / 180;

// 与 level7_test.js 5B 车站局部坐标系 (origin 2413.8, 1514.2, rot -0.5824) 严格一致
export const EAST_STATION_PLATFORM_DOORS_SPEC = {
    originX: 2413.8,
    originY: 1514.2,
    angle: -0.5824,

    // 三扇连体单元横向精确坐标（严格对齐地面登车区 GATE-01 / GATE-02 与列车车门）
    leftDoorX0: -490.0,     // 左门洞外缘（GATE-01 中心 = -442.0，宽 96.0）
    leftDoorX1: -394.0,     // 左门洞内缘 / 左中央立柱外缘
    rightDoorX0: -280.0,    // 右门洞内缘 / 右中央立柱外缘
    rightDoorX1: -184.0,    // 右门洞外缘（GATE-02 中心 = -232.0，宽 96.0）

    // 动态滑移行程：左右门扇各自朝外侧滑开 84.0px
    slideTravel: 84.0,
    openDurationSec: 1.12,
    closeDurationSec: 1.32,
    preCloseWarnSec: 0.28,  // 关门前琥珀色预警闪烁 0.28s

    // 连续滑轨全长（覆盖完整外开行程，严守站台边界）
    trackX0: -578.0,
    trackX1: -96.0,

    // 纵向双平面错层结构（总占深 y = -4.8 .. +7.8，位于盲道以南、台缘落差以内）
    unitYTop: -4.8,
    unitYBot: 7.8,

    // 平台侧滑动门扇平面（整块无框纯银厚玻璃，厚 7.8px）
    slideY0: -4.6,
    slideY1: 3.2,

    // 靠轨侧固定门扇平面（中央共用固定扇，厚 7.8px，与滑动扇错层 4.4px，层次清晰）
    fixedY0: -0.2,
    fixedY1: 7.6,

    // 简化连续嵌入式地面滑轨中心与宽度
    trackCenterY: -0.7,
    trackWidth: 3.0,        // y = -2.2 .. +0.8

    // 中央双柱宽度与外侧简化导向柱宽度
    centerPostW: 6.4,
    outerPostW: 4.4,

    // 真透明纯银色厚重玻璃配置（直接以真实 Alpha 混合透出画布下方真实站台花岗岩地面与滑轨，不伪造贴图）
    silverGlassSlidingRgba: 'rgba(218, 226, 236, 0.36)',
    silverGlassFixedRgba: 'rgba(208, 218, 228, 0.40)',
};

let _cachedStaticBaseCanvas = null;
let _cachedStaticBaseBounds = null;
const _glowSpriteCache = new Map();

function clamp01(v) {
    return v < 0 ? 0 : (v > 1 ? 1 : v);
}

// 平稳厚重的地铁屏蔽门 C² 梯形加减速曲线
function easePsdSlide(t, accelFrac = 0.22, decelFrac = 0.28) {
    const c = clamp01(t);
    const a = accelFrac;
    const b = decelFrac;
    const vc = 1.0 / (1.0 - 0.5 * (a + b));
    if (c < a) {
        return 0.5 * vc * (c - (a / Math.PI) * Math.sin((Math.PI * c) / a));
    }
    const cruiseEnd = 1.0 - b;
    const accelArea = 0.5 * vc * a;
    if (c <= cruiseEnd) {
        return accelArea + vc * (c - a);
    }
    const u = c - cruiseEnd;
    const cruiseArea = vc * (cruiseEnd - a);
    return clamp01(accelArea + cruiseArea + 0.5 * vc * (u + (b / Math.PI) * Math.sin((Math.PI * u) / b)));
}

function localToWorld(lx, ly) {
    const S = EAST_STATION_PLATFORM_DOORS_SPEC;
    const cosA = Math.cos(S.angle);
    const sinA = Math.sin(S.angle);
    return {
        x: S.originX + lx * cosA - ly * sinA,
        y: S.originY + lx * sinA + ly * cosA,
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

function getLedGlowSprite(key, coreRgba, midRgba, edgeRgba) {
    let spr = _glowSpriteCache.get(key);
    if (spr) return spr;
    const size = 64;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const gctx = c.getContext('2d');
    const half = size * 0.5;
    const grad = gctx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0.00, coreRgba);
    grad.addColorStop(0.28, midRgba);
    grad.addColorStop(0.62, edgeRgba);
    grad.addColorStop(1.00, 'rgba(0, 0, 0, 0)');
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, size, size);
    _glowSpriteCache.set(key, c);
    return c;
}

// =========================================================================
// 局部拉丝 304 不锈钢分段竖条（仅作门内分段夹条，绝不包裹门扇四周外框）
// =========================================================================
function drawStainlessDividerBar(ctx, x, y, w, h) {
    const padY = 0.30;
    const by = y - padY;
    const bh = h + padY * 2;

    ctx.save();

    // 紧贴玻璃接缝的微投影（落于竖条两侧边缘，不遮脏玻璃内部）
    ctx.fillStyle = 'rgba(10, 14, 20, 0.34)';
    ctx.fillRect(x - 0.55, by + 0.1, w + 1.1, bh);

    // 高光泽 304 拉丝不锈钢纵向金属明暗渐变
    const gradY = ctx.createLinearGradient(0, by, 0, by + bh);
    gradY.addColorStop(0.00, '#9aa5b2');
    gradY.addColorStop(0.18, '#ffffff');
    gradY.addColorStop(0.36, '#76828f');
    gradY.addColorStop(0.58, '#e8f0f7');
    gradY.addColorStop(0.76, '#ffffff');
    gradY.addColorStop(1.00, '#8d98a5');
    ctx.fillStyle = gradY;
    traceRoundRect(ctx, x, by, w, bh, 0.35);
    ctx.fill();

    // 侧面微圆弧受光层次
    const gradX = ctx.createLinearGradient(x, 0, x + w, 0);
    gradX.addColorStop(0.00, 'rgba(255, 255, 255, 0.35)');
    gradX.addColorStop(0.50, 'rgba(255, 255, 255, 0.05)');
    gradX.addColorStop(1.00, 'rgba(20, 26, 34, 0.28)');
    ctx.fillStyle = gradX;
    traceRoundRect(ctx, x, by, w, bh, 0.35);
    ctx.fill();

    // 极简拉丝金属细线（仅 2 道，保持清晰不杂乱）
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 0.28;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.34, by + 0.5);
    ctx.lineTo(x + w * 0.34, by + bh - 0.5);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(16, 22, 30, 0.86)';
    ctx.lineWidth = 0.50;
    traceRoundRect(ctx, x, by, w, bh, 0.35);
    ctx.stroke();

    ctx.restore();
}

// =========================================================================
// 真透明纯银色厚重玻璃片（实时 Alpha 混合透出画布下方真实地面与滑轨，无不透明底衬）
// =========================================================================
function drawWholeSilverGlassPanel(ctx, x, y, w, h, opts = {}) {
    const {
        phaseOffset = 0,
        slideParallax = 0,
        isFixed = false,
    } = opts;
    const S = EAST_STATION_PLATFORM_DOORS_SPEC;

    ctx.save();

    // 1) 仅在玻璃外沿投影（绝不填充玻璃内部，避免把下方真实地面罩灰罩脏）
    ctx.fillStyle = isFixed ? 'rgba(10, 14, 20, 0.28)' : 'rgba(8, 12, 18, 0.34)';
    ctx.fillRect(x - 0.2, y + h, w + 0.4, 0.85);
    ctx.fillRect(x - 0.2, y - 0.42, w + 0.4, 0.42);

    // 2) 玻璃主体裁切
    ctx.save();
    traceRoundRect(ctx, x, y, w, h, 0.55);
    ctx.clip();

    // 真正半透明纯银色玻璃底色（直接透出真实花岗岩台面、分缝、台缘与滑轨）
    ctx.fillStyle = isFixed ? S.silverGlassFixedRgba : S.silverGlassSlidingRgba;
    ctx.fillRect(x, y, w, h);

    // 3) 玻璃南北厚切边折光（中央保持完全通透，边缘泛起清亮纯银玻璃厚边反光）
    const bevelY = ctx.createLinearGradient(0, y, 0, y + h);
    bevelY.addColorStop(0.00, 'rgba(255, 255, 255, 0.78)');
    bevelY.addColorStop(0.17, 'rgba(240, 246, 252, 0.20)');
    bevelY.addColorStop(0.28, 'rgba(255, 255, 255, 0.00)');
    bevelY.addColorStop(0.72, 'rgba(255, 255, 255, 0.00)');
    bevelY.addColorStop(0.83, 'rgba(240, 246, 252, 0.18)');
    bevelY.addColorStop(1.00, 'rgba(255, 255, 255, 0.70)');
    ctx.fillStyle = bevelY;
    ctx.fillRect(x, y, w, h);

    // 4) 舒展大气的 -38° 斜向纯银玻璃扫光（滑动时带真实视差反光，同时不遮挡地面透视）
    ctx.save();
    ctx.translate(x + w * 0.5, y + h * 0.5);
    ctx.rotate(-38 * DEG2RAD);

    const pitch = isFixed ? 28.0 : 25.0;
    const span = w + h + 32;
    const shift = (((phaseOffset + slideParallax * 0.28) % pitch) + pitch) % pitch;

    for (let base = -span * 0.5 - pitch; base < span * 0.5 + pitch; base += pitch) {
        const sx = base + shift;
        const sheen = ctx.createLinearGradient(sx - 5.5, 0, sx + 5.5, 0);
        sheen.addColorStop(0.00, 'rgba(255, 255, 255, 0)');
        sheen.addColorStop(0.38, 'rgba(246, 250, 254, 0.26)');
        sheen.addColorStop(0.55, 'rgba(255, 255, 255, 0.58)');
        sheen.addColorStop(1.00, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = sheen;
        ctx.fillRect(sx - 5.5, -30, 11.0, 60);
    }
    ctx.restore();

    // 5) 左右端面玻璃抛光折光微棱
    ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
    ctx.fillRect(x, y, 0.95, h);
    ctx.fillRect(x + w - 0.95, y, 0.95, h);

    ctx.restore();

    // 6) 无框玻璃外沿双线收口：极细白亮切棱 + 干净深灰外描边
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 0.52;
    traceRoundRect(ctx, x + 0.42, y + 0.42, w - 0.84, h - 0.84, 0.40);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(16, 22, 30, 0.66)';
    ctx.lineWidth = 0.60;
    traceRoundRect(ctx, x, y, w, h, 0.55);
    ctx.stroke();

    ctx.restore();
}

// =========================================================================
// 滑动门（真透明纯银玻璃分两段 + 中间一道局部拉丝不锈钢分段条 + 闭合橡胶鼻条 + 靠轨双夹块）
// =========================================================================
function drawSlidingGlassDoorWithFittings(ctx, S, opts) {
    const { x0, x1, slideDir, slidePx, phaseOffset } = opts;
    const y0 = S.slideY0;               // -4.6
    const y1 = S.slideY1;               // +3.2
    const h = y1 - y0;                  // 7.8px

    // 闭合前端黑色厚实 EPDM 防夹橡胶鼻条（左门在右端靠中央柱，右门在左端靠中央柱）
    const noseW = 2.8;
    const leadOnRight = slideDir < 0;
    const glassX0 = leadOnRight ? x0 : (x0 + noseW - 0.25);
    const glassX1 = leadOnRight ? (x1 - noseW + 0.25) : x1;
    const glassW = glassX1 - glassX0;

    // 两边滑动门均分 2 段：中间仅加 1 道拉丝不锈钢竖向分段条（绝不整门包边）
    const divW = 2.6;
    const segW = (glassW - divW) * 0.5;
    const divX = glassX0 + segW;

    ctx.save();

    // 1) 两段真透明纯银厚重玻璃（实时透出下方真实地面与滑轨）
    drawWholeSilverGlassPanel(ctx, glassX0, y0, segW, h, {
        phaseOffset,
        slideParallax: slidePx * slideDir,
        isFixed: false,
    });
    drawWholeSilverGlassPanel(ctx, divX + divW, y0, segW, h, {
        phaseOffset: phaseOffset + 9.0,
        slideParallax: slidePx * slideDir,
        isFixed: false,
    });

    // 中间局部拉丝不锈钢分段竖条
    drawStainlessDividerBar(ctx, divX, y0, divW, h);

    // 2) 靠轨侧 2 处简洁暗钢滑轨夹持块（无螺栓，交代玻璃挂接滑轨的机械关系）
    const clampW = 10.6;
    const clampH = 2.05;
    const clampY = y1 - 1.05;
    const clampCenters = [glassX0 + 18.0, glassX1 - 18.0];
    clampCenters.forEach((ccx) => {
        const cx0 = ccx - clampW * 0.5;
        ctx.fillStyle = 'rgba(8, 12, 18, 0.42)';
        traceRoundRect(ctx, cx0 - 0.3, clampY - 0.2, clampW + 0.6, clampH + 0.55, 0.55);
        ctx.fill();

        const cg = ctx.createLinearGradient(0, clampY, 0, clampY + clampH);
        cg.addColorStop(0.0, '#4a5768');
        cg.addColorStop(0.5, '#2b3542');
        cg.addColorStop(1.0, '#1a212b');
        ctx.fillStyle = cg;
        traceRoundRect(ctx, cx0, clampY, clampW, clampH, 0.45);
        ctx.fill();

        ctx.fillStyle = 'rgba(218, 228, 240, 0.44)';
        ctx.fillRect(cx0 + 0.9, clampY + 0.22, clampW - 1.8, 0.34);

        ctx.strokeStyle = 'rgba(10, 14, 20, 0.86)';
        ctx.lineWidth = 0.50;
        traceRoundRect(ctx, cx0, clampY, clampW, clampH, 0.45);
        ctx.stroke();
    });

    // 3) 闭合端厚实 EPDM 黑色防夹橡胶鼻条（清晰标示门缝与合拢前端）
    const noseX = leadOnRight ? (x1 - noseW) : x0;
    ctx.fillStyle = 'rgba(8, 12, 18, 0.45)';
    traceRoundRect(ctx, noseX - 0.3, y0 - 0.25, noseW + 0.6, h + 0.7, 0.85);
    ctx.fill();

    const ng = ctx.createLinearGradient(noseX, 0, noseX + noseW, 0);
    if (leadOnRight) {
        ng.addColorStop(0.0, '#1c222b');
        ng.addColorStop(0.45, '#11151b');
        ng.addColorStop(1.0, '#0a0d12');
    } else {
        ng.addColorStop(0.0, '#0a0d12');
        ng.addColorStop(0.55, '#11151b');
        ng.addColorStop(1.0, '#1c222b');
    }
    ctx.fillStyle = ng;
    traceRoundRect(ctx, noseX, y0 + 0.1, noseW, h - 0.2, 0.75);
    ctx.fill();

    // 哑光橡胶纵棱微高光，避免纯黑读成空洞
    ctx.fillStyle = 'rgba(130, 144, 162, 0.34)';
    ctx.fillRect(noseX + (leadOnRight ? 0.65 : 1.55), y0 + 0.8, 0.55, h - 1.6);

    ctx.strokeStyle = 'rgba(6, 9, 14, 0.92)';
    ctx.lineWidth = 0.55;
    traceRoundRect(ctx, noseX, y0 + 0.1, noseW, h - 0.2, 0.75);
    ctx.stroke();

    ctx.restore();
}

// =========================================================================
// 静态烘焙层 1：简化连续地面滑轨（干净暗槽 + 外延大尺度外开箭头 + 终端橡胶缓冲块）
// =========================================================================
function drawSimpleFloorTrack(ctx, S) {
    const tx0 = S.trackX0;              // -578.0
    const tx1 = S.trackX1;              // -96.0
    const totalLen = tx1 - tx0;         // 482.0px
    const cy = S.trackCenterY;          // -0.7
    const tw = S.trackWidth;            // 3.0px
    const ty0 = cy - tw * 0.5;          // -2.2

    ctx.save();

    // 1) 滑轨外沿哑光深钢护边（干净整条，无螺栓与细密防滑刻纹）
    ctx.fillStyle = '#4e5866';
    ctx.fillRect(tx0, ty0, totalLen, tw);

    // 2) 中央连续暗色滑行凹槽（高对比，一眼读出滑轨走向）
    const slotH = 1.6;
    const slotY = cy - slotH * 0.5;
    ctx.fillStyle = '#0d1219';
    ctx.fillRect(tx0 + 1.5, slotY, totalLen - 3.0, slotH);

    // 3) 槽口极简亮灰细棱（清晰勾勒轨道边界）
    ctx.fillStyle = 'rgba(220, 228, 238, 0.58)';
    ctx.fillRect(tx0 + 1.5, slotY - 0.25, totalLen - 3.0, 0.25);
    ctx.fillRect(tx0 + 1.5, slotY + slotH, totalLen - 3.0, 0.25);

    // 4) 轨道外轮廓微描边
    ctx.strokeStyle = 'rgba(14, 18, 24, 0.72)';
    ctx.lineWidth = 0.45;
    ctx.strokeRect(tx0, ty0, totalLen, tw);

    // 5) 外侧滑行延伸段：每侧仅放 2 个大尺度、克制低对比的外开导向箭头（« / »）
    const outerArrows = [
        { ax: -520.0, dir: -1 },
        { ax: -548.0, dir: -1 },
        { ax: -154.0, dir: 1 },
        { ax: -126.0, dir: 1 },
    ];
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    outerArrows.forEach(({ ax, dir }) => {
        // 暗底细衬托，保证在滑轨与灰花岗岩上清晰不刺眼
        ctx.strokeStyle = 'rgba(10, 14, 20, 0.56)';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(ax - dir * 2.1, cy - 2.0);
        ctx.lineTo(ax + dir * 1.5, cy);
        ctx.lineTo(ax - dir * 2.1, cy + 2.0);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(214, 224, 236, 0.64)';
        ctx.lineWidth = 1.05;
        ctx.beginPath();
        ctx.moveTo(ax - dir * 2.1, cy - 2.0);
        ctx.lineTo(ax + dir * 1.5, cy);
        ctx.lineTo(ax - dir * 2.1, cy + 2.0);
        ctx.stroke();
    });

    // 6) 左右终端简洁钢制止挡座 + 醒目硫化黑橡胶缓冲块（无螺栓）
    const stopW = 3.0;
    const stopH = tw + 2.2;
    const bumpW = 2.2;
    const bumpH = tw + 1.1;
    [
        { x: tx0, dir: -1 },
        { x: tx1, dir: 1 },
    ].forEach(({ x, dir }) => {
        const sx = dir < 0 ? (x - 0.4) : (x - stopW + 0.4);
        const sy = cy - stopH * 0.5;

        // 终端金属止挡座
        ctx.fillStyle = 'rgba(8, 12, 18, 0.44)';
        traceRoundRect(ctx, sx - 0.3, sy - 0.25, stopW + 0.6, stopH + 0.6, 0.65);
        ctx.fill();

        const sg = ctx.createLinearGradient(sx, sy, sx + stopW, sy + stopH);
        sg.addColorStop(0.0, '#3a4452');
        sg.addColorStop(1.0, '#1e2630');
        ctx.fillStyle = sg;
        traceRoundRect(ctx, sx, sy, stopW, stopH, 0.55);
        ctx.fill();
        ctx.strokeStyle = 'rgba(10, 14, 20, 0.88)';
        ctx.lineWidth = 0.52;
        ctx.stroke();

        // 朝向门扇一侧的厚实黑橡胶防撞缓冲块
        const bx = dir < 0 ? (sx + stopW - 0.25) : (sx - bumpW + 0.25);
        const by = cy - bumpH * 0.5;
        ctx.fillStyle = '#10141a';
        traceRoundRect(ctx, bx, by, bumpW, bumpH, 0.5);
        ctx.fill();
        ctx.fillStyle = 'rgba(126, 138, 154, 0.36)';
        ctx.fillRect(bx + 0.45, by + 0.6, bumpW - 0.9, 0.55);
        ctx.strokeStyle = 'rgba(6, 9, 14, 0.92)';
        ctx.lineWidth = 0.48;
        traceRoundRect(ctx, bx, by, bumpW, bumpH, 0.5);
        ctx.stroke();
    });

    ctx.restore();
}

// =========================================================================
// 静态烘焙层 2：中间共用固定扇（真透明纯银玻璃分三段 + 中间两道局部拉丝不锈钢分段条，不包外框）
// =========================================================================
function drawCenterSharedFixedGlass(ctx, S) {
    const x0 = S.leftDoorX1 + S.centerPostW;    // -387.6
    const x1 = S.rightDoorX0 - S.centerPostW;   // -286.4
    const w = x1 - x0;                          // 101.2px
    const y0 = S.fixedY0;                       // -0.2
    const h = S.fixedY1 - S.fixedY0;            // 7.8px

    const divW = 2.7;
    const segCount = 3;
    const segW = (w - divW * (segCount - 1)) / segCount;

    // 3 段真透明纯银厚重玻璃（烘焙在透明离屏画布上，贴到主画布时直接透出下方真实地面）
    for (let i = 0; i < segCount; i++) {
        const sx = x0 + i * (segW + divW);
        drawWholeSilverGlassPanel(ctx, sx, y0, segW, h, {
            phaseOffset: 3.5 + i * 7.8,
            slideParallax: 0,
            isFixed: true,
        });
    }

    // 仅在三段之间加 2 道局部拉丝不锈钢竖向分段条（绝不包裹上下长边）
    for (let i = 1; i < segCount; i++) {
        const dx = x0 + i * segW + (i - 1) * divW;
        drawStainlessDividerBar(ctx, dx, y0, divW, h);
    }
}

function buildStaticBaseOffscreen() {
    const S = EAST_STATION_PLATFORM_DOORS_SPEC;
    const pad = 10.0;
    const minX = S.trackX0 - pad;
    const maxX = S.trackX1 + pad;
    const minY = S.unitYTop - pad;
    const maxY = S.unitYBot + pad;
    const logicalW = Math.ceil(maxX - minX);
    const logicalH = Math.ceil(maxY - minY);
    const dpr = 2;

    const canvas = document.createElement('canvas');
    canvas.width = logicalW * dpr;
    canvas.height = logicalH * dpr;
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    ctx.translate(-minX, -minY);

    drawSimpleFloorTrack(ctx, S);
    drawCenterSharedFixedGlass(ctx, S);

    _cachedStaticBaseCanvas = canvas;
    _cachedStaticBaseBounds = { minX, minY, logicalW, logicalH };
}

// =========================================================================
// 动态层 1：开门后门洞滑轨内的简明通行光带（替代细碎齿形皮带，高辨识度）
// =========================================================================
function drawOpenDoorwayThresholdGlow(ctx, S, prop, slidePx) {
    if (slidePx <= 1.2) return;

    const openProg = clamp01(prop.openProgress || 0);
    const revealAlpha = clamp01((openProg - 0.04) / 0.16);
    const isFullOpen = openProg >= 0.94 && !prop.isMoving && !prop.preCloseWarn;

    const cy = S.trackCenterY;
    const stripColor = isFullOpen ? '#22ff66' : '#ffaa00';
    const stripCore = '#ffffff';

    const exposedDoorways = [
        { x0: S.leftDoorX1 - slidePx + 0.6, x1: S.leftDoorX1 - 0.8 },
        { x0: S.rightDoorX0 + 0.8, x1: S.rightDoorX0 + slidePx - 0.6 },
    ];

    ctx.save();
    exposedDoorways.forEach(({ x0, x1 }) => {
        const span = x1 - x0;
        if (span <= 2.0) return;

        ctx.globalAlpha = 0.68 * revealAlpha;
        ctx.fillStyle = stripColor;
        ctx.fillRect(x0, cy - 0.45, span, 0.90);

        ctx.globalAlpha = 0.54 * revealAlpha;
        ctx.fillStyle = stripCore;
        ctx.fillRect(x0 + 1.0, cy - 0.16, Math.max(0, span - 2.0), 0.32);
    });
    ctx.restore();
}

// =========================================================================
// 动态层 2：简化深灰结构锚柱 + 清晰克制的动态状态指示灯（红/琥珀/绿）
// =========================================================================
function getIndicatorVisual(prop) {
    const openProg = clamp01(prop.openProgress || 0);
    const isMovingOrWarn = !!(prop.isMoving || prop.preCloseWarn);
    const isFullOpen = openProg >= 0.94 && !isMovingOrWarn;
    // 启闭预警高对比明暗闪动
    const pulse = 0.45 + 0.55 * Math.sin((prop.animTimeSec || 0) * 18.0);

    if (isMovingOrWarn) {
        return {
            mainFill: '#f2a018',
            mainCore: '#fff0c8',
            glowKey: 'psd_hi_amb',
            glowCore: 'rgba(255, 214, 96, 0.74)',
            glowMid: 'rgba(245, 158, 0, 0.36)',
            glowEdge: 'rgba(235, 122, 0, 0.10)',
            glowAlpha: 0.44 + 0.34 * pulse,
            ledAlpha: 0.70 + 0.26 * pulse,
        };
    }
    if (isFullOpen) {
        return {
            mainFill: '#24e060',
            mainCore: '#d8ffe4',
            glowKey: 'psd_hi_grn',
            glowCore: 'rgba(136, 248, 172, 0.72)',
            glowMid: 'rgba(32, 220, 96, 0.35)',
            glowEdge: 'rgba(20, 184, 78, 0.10)',
            glowAlpha: 0.76,
            ledAlpha: 0.95,
        };
    }
    return {
        mainFill: '#eb3232',
        mainCore: '#ffdada',
        glowKey: 'psd_hi_red',
        glowCore: 'rgba(255, 132, 132, 0.72)',
        glowMid: 'rgba(242, 42, 42, 0.35)',
        glowEdge: 'rgba(210, 28, 28, 0.10)',
        glowAlpha: 0.74,
        ledAlpha: 0.95,
    };
}

function drawBrightBeacon(ctx, cx, cy, w, h, indVis, haloScale = 1.0) {
    const x0 = cx - w * 0.5;
    const y0 = cy - h * 0.5;

    // 1) 深黑哑光灯座框，保持与门柱/地面的清晰对比
    ctx.fillStyle = '#090c11';
    traceRoundRect(ctx, x0 - 0.65, y0 - 0.65, w + 1.3, h + 1.3, 0.65);
    ctx.fill();

    // 2) 饱和发光灯体 + 柔和提亮灯芯（保留红/琥珀/绿色相，不刺眼泛白）
    ctx.save();
    ctx.globalAlpha = indVis.ledAlpha;
    ctx.fillStyle = indVis.mainFill;
    traceRoundRect(ctx, x0, y0, w, h, 0.45);
    ctx.fill();

    ctx.fillStyle = indVis.mainCore;
    traceRoundRect(ctx, x0 + w * 0.22, y0 + h * 0.26, w * 0.56, h * 0.48, 0.22);
    ctx.fill();
    ctx.restore();

    // 3) 收敛双层叠加径向辉光（零 shadowBlur，醒目可读且不溢出门柱边缘）
    const glowSpr = getLedGlowSprite(
        indVis.glowKey,
        indVis.glowCore,
        indVis.glowMid,
        indVis.glowEdge
    );
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // 外层收敛柔和光晕
    const outerW = 14.5 * haloScale;
    const outerH = 12.0 * haloScale;
    ctx.globalAlpha = indVis.glowAlpha * 0.42;
    ctx.drawImage(glowSpr, cx - outerW * 0.5, cy - outerH * 0.5, outerW, outerH);

    // 内层紧贴灯座的微亮光斑
    const innerW = 7.2 * haloScale;
    const innerH = 6.0 * haloScale;
    ctx.globalAlpha = indVis.glowAlpha * 0.56;
    ctx.drawImage(glowSpr, cx - innerW * 0.5, cy - innerH * 0.5, innerW, innerH);
    ctx.restore();
}

function drawSimpleCentralPost(ctx, S, cx, indVis) {
    const colW = S.centerPostW;         // 6.4px
    const x0 = cx - colW * 0.5;
    const y0 = S.unitYTop;              // -4.8
    const y1 = S.unitYBot;              // +7.8
    const h = y1 - y0;                  // 12.6px

    ctx.save();

    // 贴地投影
    ctx.fillStyle = 'rgba(8, 12, 18, 0.48)';
    traceRoundRect(ctx, x0 - 0.45, y0 - 0.35, colW + 0.9, h + 0.85, 0.95);
    ctx.fill();

    // 极简深灰金属立柱基体
    const postGrad = ctx.createLinearGradient(x0, y0, x0 + colW, y1);
    postGrad.addColorStop(0.00, '#36414f');
    postGrad.addColorStop(0.50, '#232c38');
    postGrad.addColorStop(1.00, '#161d26');
    ctx.fillStyle = postGrad;
    traceRoundRect(ctx, x0, y0, colW, h, 0.75);
    ctx.fill();

    // 顶面简洁两段式金属顶盖分块（站台侧灯座主盖 + 靠轨侧检修后盖，无螺栓无迷你滑轮窗）
    const capPadX = 0.65;
    const capW = colW - capPadX * 2;
    const splitY = y0 + 7.6;

    // 前盖板（承托高亮主指示灯，略亮哑光银灰金属层次）
    const frontCapGrad = ctx.createLinearGradient(0, y0 + 0.6, 0, splitY);
    frontCapGrad.addColorStop(0.0, '#495666');
    frontCapGrad.addColorStop(1.0, '#2c3643');
    ctx.fillStyle = frontCapGrad;
    traceRoundRect(ctx, x0 + capPadX, y0 + 0.65, capW, splitY - (y0 + 0.65), 0.45);
    ctx.fill();
    ctx.fillStyle = 'rgba(226, 236, 248, 0.34)';
    ctx.fillRect(x0 + capPadX + 0.45, y0 + 0.85, capW - 0.9, 0.42);

    // 顶盖分块暗缝
    ctx.fillStyle = '#0d1219';
    ctx.fillRect(x0 + 0.4, splitY + 0.1, colW - 0.8, 0.72);

    // 后盖板（靠轨侧深枪灰检修盖）
    const rearCapY = splitY + 0.92;
    const rearCapH = (y1 - 0.65) - rearCapY;
    const rearCapGrad = ctx.createLinearGradient(0, rearCapY, 0, rearCapY + rearCapH);
    rearCapGrad.addColorStop(0.0, '#26303d');
    rearCapGrad.addColorStop(1.0, '#182029');
    ctx.fillStyle = rearCapGrad;
    traceRoundRect(ctx, x0 + capPadX, rearCapY, capW, rearCapH, 0.40);
    ctx.fill();
    ctx.fillStyle = 'rgba(180, 196, 214, 0.22)';
    ctx.fillRect(x0 + capPadX + 0.45, rearCapY + 0.22, capW - 0.9, 0.34);

    ctx.strokeStyle = 'rgba(214, 224, 236, 0.30)';
    ctx.lineWidth = 0.42;
    traceRoundRect(ctx, x0 + 0.35, y0 + 0.35, colW - 0.7, h - 0.7, 0.55);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(10, 14, 20, 0.88)';
    ctx.lineWidth = 0.6;
    traceRoundRect(ctx, x0, y0, colW, h, 0.75);
    ctx.stroke();

    // 中央高亮主状态指示灯（居中落于前盖板中央，亮度与尺寸不变）
    drawBrightBeacon(ctx, cx, (y0 + 0.65 + splitY) * 0.5 + 0.15, 4.2, 3.2, indVis, 1.0);

    ctx.restore();
}

function drawSimpleOuterPost(ctx, S, edgeX, sideSign, indVis) {
    const colW = S.outerPostW;          // 4.4px
    const x0 = sideSign < 0 ? (edgeX - colW) : edgeX;
    const cx = x0 + colW * 0.5;
    const y0 = S.unitYTop;              // -4.8
    const y1 = S.unitYBot;              // +7.8

    // 靠轨侧锚柱体（中间留空让滑动玻璃门扇平滑外滑穿过）
    const rearY0 = S.slideY1 + 0.2;     // +3.4
    const rearH = y1 - rearY0;          // 4.4px
    const frontY0 = y0;                 // -4.8
    const frontH = 1.25;                // 极简站台侧导向短块

    ctx.save();

    // A) 靠轨侧简洁深灰锚柱 + 外侧高亮联动指示灯
    ctx.fillStyle = 'rgba(8, 12, 18, 0.42)';
    traceRoundRect(ctx, x0 - 0.35, rearY0 - 0.25, colW + 0.7, rearH + 0.6, 0.7);
    ctx.fill();

    const g = ctx.createLinearGradient(x0, rearY0, x0 + colW, y1);
    g.addColorStop(0.0, '#36404e');
    g.addColorStop(1.0, '#1b232d');
    ctx.fillStyle = g;
    traceRoundRect(ctx, x0, rearY0, colW, rearH, 0.6);
    ctx.fill();

    ctx.strokeStyle = 'rgba(10, 14, 20, 0.86)';
    ctx.lineWidth = 0.55;
    traceRoundRect(ctx, x0, rearY0, colW, rearH, 0.6);
    ctx.stroke();

    drawBrightBeacon(ctx, cx, rearY0 + rearH * 0.5, 2.9, 2.1, indVis, 0.74);

    // B) 站台侧极简导向块
    ctx.fillStyle = '#2b3440';
    traceRoundRect(ctx, x0, frontY0, colW, frontH, 0.45);
    ctx.fill();
    ctx.strokeStyle = 'rgba(10, 14, 20, 0.82)';
    ctx.lineWidth = 0.48;
    traceRoundRect(ctx, x0, frontY0, colW, frontH, 0.45);
    ctx.stroke();

    ctx.restore();
}

// =========================================================================
// 主绘制入口
// =========================================================================
function drawStationPlatformDoorsDynamic(ctx, prop) {
    const S = EAST_STATION_PLATFORM_DOORS_SPEC;
    if (!_cachedStaticBaseCanvas) {
        buildStaticBaseOffscreen();
    }

    const openProg = clamp01(prop.openProgress || 0);
    const slidePx = openProg * S.slideTravel;
    const indVis = getIndicatorVisual(prop);

    ctx.save();
    ctx.translate(S.originX, S.originY);
    ctx.rotate(S.angle);

    // 1) 静态底座层：简化连续地面滑轨 + 中间整块无框纯银固定玻璃扇
    const b = _cachedStaticBaseBounds;
    ctx.drawImage(_cachedStaticBaseCanvas, b.minX, b.minY, b.logicalW, b.logicalH);

    // 2) 开门后露出的简明通行光带
    drawOpenDoorwayThresholdGlow(ctx, S, prop, slidePx);

    // 3) 左右两扇整块无框纯银滑动玻璃门（带闭合端黑橡胶防夹鼻条 + 靠轨侧双暗钢夹块）
    //    左门 PSD-01：闭门 -490.0..-394.6 → 全开 -574.0..-478.6
    drawSlidingGlassDoorWithFittings(ctx, S, {
        x0: S.leftDoorX0 - slidePx,
        x1: S.leftDoorX1 - 0.6 - slidePx,
        slideDir: -1,
        slidePx,
        phaseOffset: 2.0,
    });

    //    右门 PSD-02：闭门 -279.4..-184.0 → 全开 -195.4..-100.0
    drawSlidingGlassDoorWithFittings(ctx, S, {
        x0: S.rightDoorX0 + 0.6 + slidePx,
        x1: S.rightDoorX1 + slidePx,
        slideDir: 1,
        slidePx,
        phaseOffset: 11.0,
    });

    // 4) 极简 4 座结构锚柱与高亮联动状态指示灯
    drawSimpleOuterPost(ctx, S, S.leftDoorX0, -1, indVis);
    drawSimpleOuterPost(ctx, S, S.rightDoorX1, 1, indVis);
    drawSimpleCentralPost(ctx, S, S.leftDoorX1 + S.centerPostW * 0.5, indVis);
    drawSimpleCentralPost(ctx, S, S.rightDoorX0 - S.centerPostW * 0.5, indVis);

    ctx.restore();
}

// =========================================================================
// 导出动态 Prop 工厂：复用 engine.js auto_glass_door 线段感应驱动，纯视觉无碰撞
// =========================================================================
export function getEastStationPlatformDoorsProp() {
    const S = EAST_STATION_PLATFORM_DOORS_SPEC;

    // 沿三扇连体站台门中线生成世界空间触发线段
    const pLeft = localToWorld(S.leftDoorX0, S.trackCenterY);
    const pRight = localToWorld(S.rightDoorX1, S.trackCenterY);
    const pCenter = localToWorld((S.leftDoorX0 + S.rightDoorX1) * 0.5, S.trackCenterY);

    // 覆盖完整外开行程、滑轨与指示灯光晕的世界空间包围盒
    const corners = [
        localToWorld(S.trackX0 - 18, S.unitYTop - 18),
        localToWorld(S.trackX1 + 18, S.unitYTop - 18),
        localToWorld(S.trackX0 - 18, S.unitYBot + 18),
        localToWorld(S.trackX1 + 18, S.unitYBot + 18),
    ];
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const pt of corners) {
        if (pt.x < minX) minX = pt.x;
        if (pt.x > maxX) maxX = pt.x;
        if (pt.y < minY) minY = pt.y;
        if (pt.y > maxY) maxY = pt.y;
    }

    return {
        id: 'l8_east_station_platform_doors',
        type: 'auto_glass_door',
        isStationPlatformDoors: true,
        x: minX,
        y: minY,
        w: maxX - minX,
        h: maxY - minY,
        cx: pCenter.x,
        cy: pCenter.y,
        topX: pLeft.x,
        topY: pLeft.y,
        botX: pRight.x,
        botY: pRight.y,
        cullMinX: minX,
        cullMaxX: maxX,
        cullMinY: minY,
        cullMaxY: maxY,

        openProgress: 0,
        rawT: 0,
        preCloseTimer: 0,
        preCloseWarn: false,
        animTimeSec: 0,
        isMoving: false,
        _lastUpdateMs: 0,

        noCollision: true,
        label: 'STATION PLATFORM SCREEN DOORS',
        displayName: 'PLATFORM DOORS',
        hideLabel: true,

        updateDoorByTime: function(nearEntity, nowMs, doorwayOccupied) {
            const dt = this._lastUpdateMs > 0
                ? Math.min(0.05, Math.max(0, (nowMs - this._lastUpdateMs) * 0.001))
                : 0.016;
            this._lastUpdateMs = nowMs;
            this.animTimeSec += dt;

            if (nearEntity || doorwayOccupied) {
                this.preCloseTimer = 0;
                this.preCloseWarn = false;
                this.rawT = Math.min(1.0, this.rawT + dt / S.openDurationSec);
            } else if (this.rawT > 0) {
                if (this.rawT >= 0.99 && this.preCloseTimer < S.preCloseWarnSec) {
                    this.preCloseTimer += dt;
                    this.preCloseWarn = true;
                } else {
                    this.preCloseWarn = false;
                    this.rawT = Math.max(0.0, this.rawT - dt / S.closeDurationSec);
                }
            } else {
                this.preCloseTimer = 0;
                this.preCloseWarn = false;
            }

            const prevOpen = this.openProgress;
            this.openProgress = easePsdSlide(this.rawT);
            const deltaSlidePx = (this.openProgress - prevOpen) * S.slideTravel;
            this.isMoving = Math.abs(deltaSlidePx) > 1e-5;

            this.noCollision = true;
        },

        draw: function(ctx) {
            drawStationPlatformDoorsDynamic(ctx, this);
        },
    };
}
