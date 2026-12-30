// =========================================================================
// Level 8 东侧房间 · 通道中间双开自动感应玻璃门（轻薄玻璃主体 + 对称高光泽拉丝不锈钢框体 + 轨内藏灯）
// 几何严格嵌入通道玻璃已留缺口：
//   - 缺口 X 范围：x = 2368.0..2383.0（中线 x = 2375.5）
//   - 通道净门洞 Y：y = 1135.0..1221.0（净宽 86.0px，中线 y = 1178.0）
//   - 上下玻璃带收纳行程区：北 y = 1107.4..1135.0（深 27.6px）、南 y = 1221.0..1248.6（深 27.6px）
//   - 轻薄双门扇：每扇长 43.0px × 厚 7.0px（整数对齐 x = 2372..2379），左右拉丝不锈钢包边严格整数镜像对称（各 1.0px），
//     对向滑开行程 27.6px；全开外端齐平 1107.4 / 1248.6，净通行宽 55.2px
// 材质与渲染稳定性要点：
//   - 地面滑轨宽 6.4px（严格收在 7.0px 门扇正下方不外露）且直接矢量绘制，彻底消除旧版位图最近邻取整导致与矢量门扇
//     产生 ±1px 错位、右边缘时宽时窄的问题
//   - 门扇与机箱左右不锈钢边框采用严格镜像对称的横截面光影与对称接地影，彻底消除右包边内沿融玻璃、外沿融阴影的不对称现象
//   - 轨内藏灯（参考 L5 车站门）：无任何外置灯与外凸盒；状态导光条、中心灯珠与同步皮带藏在中央下沉滑轨槽内并位于门扇下方，
//     闭门完全被门扇盖住不可见，门扇滑开后随轨槽清晰显露（动作中琥珀 / 全开翠绿，预烘焙微光零 shadowBlur）
//   - 触发与碰撞完全复用 engine.js 既有 auto_glass_door 规则
// =========================================================================

const DEG2RAD = Math.PI / 180;
const TWO_PI = Math.PI * 2;

export const EAST_CORRIDOR_MID_DOOR_SPEC = {
    x: 2368.0,
    w: 15.0,
    cx: 2375.5,
    corYTop: 1135.0,
    corYBot: 1221.0,
    cy: 1178.0,
    clearOpeningH: 86.0,    // 1221.0 - 1135.0
    glassTopYOut: 1107.4,   // 1135.0 - 27.6
    glassBotYOut: 1248.6,   // 1221.0 + 27.6
    trackWidth: 6.4,        // 严格收于 7.0px 门扇正下方，闭门绝不外露错位，开门露出纤细亮面不锈钢导轨
    pocketBoxWidth: 12.0,   // 严格对称南北拉丝不锈钢框门机箱宽（2369.5..2381.5）
    leafLength: 43.0,       // 每扇门扇长 43.0px（双扇闭合严密覆盖 86.0px）
    leafThickness: 7.0,     // 轻薄玻璃门扇厚 7.0px（整数边界 2372..2379，左右包边各精确 1.0px）
    slideTravel: 27.6,      // 每扇滑开行程 27.6px（全开净宽 55.2px，外沿齐平 1107.4 / 1248.6）
    pulleyRadius: 2.9,      // 主/从动滑轮半径（无打滑角速度联动，转动清晰可辨）
    openDurationSec: 0.72,  // 平稳顺畅开门时长
    closeDurationSec: 0.88, // 略缓平稳关门时长
    baseFillRgba: 'rgba(156, 210, 255, 0.36)',
};

function clamp01(v) {
    return v < 0 ? 0 : (v > 1 ? 1 : v);
}

function wrapAngle(rad) {
    return ((rad % TWO_PI) + TWO_PI) % TWO_PI;
}

// 平滑加减速 S 曲线（平稳起步加速 + 到位缓冲减速）
function easeDoorSlide(t) {
    const u = clamp01(t);
    return u * u * (3 - 2 * u);
}

// 预烘焙轨内状态灯光晕贴图（替代 shadowBlur，克制紧凑）
function getTrackLedGlowSprite(key, innerRgba, midRgba) {
    if (!window.__l8CorridorDoorTrackGlows_v3) window.__l8CorridorDoorTrackGlows_v3 = {};
    if (window.__l8CorridorDoorTrackGlows_v3[key]) return window.__l8CorridorDoorTrackGlows_v3[key];
    const sz = 48;
    const c = document.createElement('canvas');
    c.width = sz;
    c.height = sz;
    const gctx = c.getContext('2d');
    const h = sz * 0.5;
    const grad = gctx.createRadialGradient(h, h, 0.5, h, h, h);
    grad.addColorStop(0.00, innerRgba);
    grad.addColorStop(0.38, midRgba);
    grad.addColorStop(1.00, 'rgba(0, 0, 0, 0)');
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, sz, sz);
    window.__l8CorridorDoorTrackGlows_v3[key] = c;
    return c;
}

function drawGlowSprite(ctx, sprite, x, y, rx, ry, alpha) {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = clamp01(alpha);
    ctx.drawImage(sprite, x - rx, y - ry, rx * 2, ry * 2);
    ctx.restore();
}

// =========================================================================
// 高光泽亮面 304 拉丝不锈钢材质工具（支持左右/上下镜像对称，避免单边融进暗影或玻璃）
// =========================================================================
function makeBrightStainlessGradX(ctx, x0, x1) {
    const g = ctx.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0.00, '#9cb0c4');
    g.addColorStop(0.18, '#e6f1fa');
    g.addColorStop(0.34, '#ffffff');  // 锐利纯白高光脊
    g.addColorStop(0.50, '#72879d');  // 克制冷钢反射暗谷（有金属反差又不发黑消失）
    g.addColorStop(0.68, '#dce9f6');  // 迅速弹回亮银面
    g.addColorStop(0.84, '#f8fbff');  // 二次冷白亮银峰
    g.addColorStop(1.00, '#95a9be');
    return g;
}

function makeBrightStainlessGradY(ctx, y0, y1) {
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0.00, '#a6bad0');
    g.addColorStop(0.16, '#ffffff');  // 上段纯白镜面高光
    g.addColorStop(0.30, '#70859b');  // 清晰冷钢反射暗谷（保持可见明度，不致局部显得变窄）
    g.addColorStop(0.48, '#e8f2fc');  // 中段亮银拉丝面
    g.addColorStop(0.62, '#ffffff');  // 第二道金属扫光峰
    g.addColorStop(0.76, '#768ba1');  // 次级暗反射谷
    g.addColorStop(0.90, '#e2eef8');  // 下段亮银回光
    g.addColorStop(1.00, '#9bb0c4');
    return g;
}

// 绘制单条高光泽拉丝不锈钢边框条
// flipCross = false：外缘在左/上（外亮内微暗）；flipCross = true：外缘在右/下（镜像对称，右/下外亮内微暗）
function fillBrushedStainlessBar(ctx, x, y, w, h, vertical = true, flipCross = false) {
    ctx.save();
    ctx.fillStyle = vertical
        ? makeBrightStainlessGradY(ctx, y, y + h)
        : makeBrightStainlessGradX(ctx, x, x + w);
    ctx.fillRect(x, y, w, h);

    // 镜像对称横截面立体明暗：外侧受光亮、靠内玻璃/视窗侧略压暗拉出边界
    const crossGrad = vertical
        ? (flipCross ? ctx.createLinearGradient(x + w, 0, x, 0) : ctx.createLinearGradient(x, 0, x + w, 0))
        : (flipCross ? ctx.createLinearGradient(0, y + h, 0, y) : ctx.createLinearGradient(0, y, 0, y + h));
    crossGrad.addColorStop(0.00, 'rgba(255, 255, 255, 0.38)');
    crossGrad.addColorStop(0.42, 'rgba(255, 255, 255, 0.08)');
    crossGrad.addColorStop(0.78, 'rgba(32, 46, 64, 0.10)');
    crossGrad.addColorStop(1.00, 'rgba(20, 32, 46, 0.24)');
    ctx.fillStyle = crossGrad;
    ctx.fillRect(x, y, w, h);

    // 细密拉丝丝纹（宽度 >= 1.5px 时绘制清晰对称丝纹，避免在 1.0px 极细边上产生左右采样不等）
    if ((vertical && w >= 1.5) || (!vertical && h >= 1.5)) {
        ctx.beginPath();
        ctx.rect(x, y, w, h);
        ctx.clip();
        if (vertical) {
            const count = Math.max(2, Math.round(w / 0.7));
            for (let i = 0; i < count; i++) {
                const t = (i + 0.5) / count;
                const lx = flipCross ? (x + w * (1 - t)) : (x + w * t);
                ctx.strokeStyle = (i % 2 === 0) ? 'rgba(255, 255, 255, 0.44)' : 'rgba(38, 52, 70, 0.24)';
                ctx.lineWidth = 0.32;
                ctx.beginPath();
                ctx.moveTo(lx, y);
                ctx.lineTo(lx, y + h);
                ctx.stroke();
            }
        } else {
            const count = Math.max(2, Math.round(h / 0.7));
            for (let i = 0; i < count; i++) {
                const t = (i + 0.5) / count;
                const ly = flipCross ? (y + h * (1 - t)) : (y + h * t);
                ctx.strokeStyle = (i % 2 === 0) ? 'rgba(255, 255, 255, 0.44)' : 'rgba(38, 52, 70, 0.24)';
                ctx.lineWidth = 0.32;
                ctx.beginPath();
                ctx.moveTo(x, ly);
                ctx.lineTo(x + w, ly);
                ctx.stroke();
            }
        }
    }
    ctx.restore();
}

// =========================================================================
// 底层 A：纤细嵌入式亮面拉丝不锈钢地面滑轨（直接矢量绘制，与门扇严格同坐标零跳动）
//   - 总宽 6.4px（x = 2372.3..2378.7），严格收于 7.0px 门扇正下方，闭门绝不外露干扰左右包边
// =========================================================================
function drawSlimFloorTrack(ctx, S) {
    const tw = S.trackWidth;              // 6.4
    const tx0 = S.cx - tw * 0.5;          // 2372.3
    const y0 = S.glassTopYOut;            // 1107.4
    const y1 = S.glassBotYOut;            // 1248.6
    const totalH = y1 - y0;               // 141.2

    const slotW = 3.2;
    const slotX = S.cx - slotW * 0.5;     // 2373.9
    const sideRailW = (tw - slotW) * 0.5; // 1.6px 每侧，严格镜像对称

    // 1) 对称嵌入式微暗接缝
    ctx.fillStyle = 'rgba(7, 12, 18, 0.46)';
    ctx.fillRect(tx0 - 0.35, y0, tw + 0.7, totalH);

    // 2) 左右两条严格镜像对称的亮面拉丝不锈钢导轨边条
    fillBrushedStainlessBar(ctx, tx0, y0, sideRailW, totalH, true, false);
    fillBrushedStainlessBar(ctx, slotX + slotW, y0, sideRailW, totalH, true, true);

    // 3) 中央下沉暗色滑轨槽（宽 3.2px，内藏状态灯与细同步皮带）
    ctx.fillStyle = '#091019';
    ctx.fillRect(slotX, y0 + 0.8, slotW, totalH - 1.6);

    // 滑轨槽内壁对称双道镜面亮银倒角棱线
    ctx.fillStyle = '#f4f9ff';
    ctx.fillRect(slotX - 0.55, y0 + 0.8, 0.55, totalH - 1.6);
    ctx.fillRect(slotX + slotW, y0 + 0.8, 0.55, totalH - 1.6);

    // 槽内底面对称双道机加工钢微导丝
    ctx.fillStyle = '#3c5066';
    ctx.fillRect(slotX + 0.4, y0 + 1.5, 0.45, totalH - 3.0);
    ctx.fillRect(slotX + slotW - 0.85, y0 + 1.5, 0.45, totalH - 3.0);

    // 4) 导轨外轮廓细暗收口
    ctx.strokeStyle = 'rgba(16, 26, 38, 0.72)';
    ctx.lineWidth = 0.5;
    ctx.strokeRect(tx0, y0 + 0.3, tw, totalH - 0.6);
}

// =========================================================================
// 动态层 1：轨内暗藏状态灯 & 槽内同步齿形皮带（完全藏在滑轨槽内、门扇下方）
//   - 闭门时被双扇玻璃门完全盖住不可见，门扇滑开后随露出的轨槽清晰显露
// =========================================================================
function drawHiddenInTrackLightsAndBelt(ctx, S, state, northLeafY, southLeafY) {
    const revealedTop = northLeafY + S.leafLength; // 北门扇下沿
    const revealedBot = southLeafY;                // 南门扇上沿
    const revealedH = revealedBot - revealedTop;   // 闭合时 = 0，全开时 = 55.2px

    if (revealedH <= 0.8) return;

    const slotW = 3.2;
    const slotX = S.cx - slotW * 0.5;

    ctx.save();
    // 严格裁切在滑轨槽且仅限双门扇已滑开的露空段内，确保闭门完全隐藏、开门清晰可见
    ctx.beginPath();
    ctx.rect(slotX - 4.5, revealedTop, slotW + 9.0, revealedH);
    ctx.clip();

    // 1) 轨槽东壁同步齿形皮带（门开后肉眼可清晰看见皮带随门移动与停止）
    const beltX = S.cx + 0.9;
    ctx.fillStyle = '#0e1622';
    ctx.fillRect(beltX - 0.5, S.corYTop, 1.0, S.clearOpeningH);
    const toothPitch = 3.2;
    const phase = ((state.beltOffsetPx % toothPitch) + toothPitch) % toothPitch;
    ctx.fillStyle = '#e2ecf6';
    for (let y = S.corYTop - toothPitch; y <= S.corYBot + toothPitch; y += toothPitch) {
        ctx.fillRect(beltX - 0.4, y + phase, 0.8, 1.15);
    }

    // 2) 轨槽内隐藏式状态导光条 + 中央光学灯珠（移动中琥珀金 / 全开翠绿）
    const openProg = clamp01(state.openProgress || 0);
    const revealAlpha = clamp01((openProg - 0.03) / 0.20);
    const isFullOpen = openProg >= 0.94;

    const ledColor = isFullOpen ? '#4ade80' : '#fbbf24';
    const ledCoreHi = isFullOpen ? '#f0fdf4' : '#fffbeb';
    const glowKey = isFullOpen ? 'track_open' : 'track_move';
    const glowInner = isFullOpen ? 'rgba(74, 222, 128, 0.88)' : 'rgba(251, 191, 36, 0.84)';
    const glowMid = isFullOpen ? 'rgba(34, 197, 94, 0.28)' : 'rgba(245, 158, 11, 0.25)';
    const glowSprite = getTrackLedGlowSprite(glowKey, glowInner, glowMid);

    // 槽内嵌入式导光条（略偏向槽中心西侧，与东壁皮带错开互不遮挡）
    const lightX = S.cx - 0.35;
    const stripTop = S.cy - 21.0;
    const stripH = 42.0;
    const stripGrad = ctx.createLinearGradient(0, stripTop, 0, stripTop + stripH);
    stripGrad.addColorStop(0.00, 'rgba(0, 0, 0, 0)');
    stripGrad.addColorStop(0.16, ledColor);
    stripGrad.addColorStop(0.50, ledCoreHi);
    stripGrad.addColorStop(0.84, ledColor);
    stripGrad.addColorStop(1.00, 'rgba(0, 0, 0, 0)');

    ctx.save();
    ctx.globalAlpha = 0.90 * revealAlpha;
    ctx.fillStyle = stripGrad;
    ctx.fillRect(lightX - 0.8, stripTop, 1.6, stripH);
    ctx.restore();

    // 轨槽内柔和纵向泛光（预烘焙贴图，克制不溢散）
    drawGlowSprite(ctx, glowSprite, lightX, S.cy, 5.0, Math.min(25.0, revealedH * 0.54), 0.78 * revealAlpha);

    // 轨槽正中央嵌入式状态灯珠（对齐 L5 车站门中央藏灯）
    ctx.save();
    ctx.globalAlpha = revealAlpha;
    ctx.fillStyle = '#09101a';
    ctx.beginPath();
    ctx.arc(lightX, S.cy, 1.8, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = ledColor;
    ctx.beginPath();
    ctx.arc(lightX, S.cy, 1.3, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(lightX - 0.26, S.cy - 0.26, 0.5, 0, TWO_PI);
    ctx.fill();
    ctx.restore();

    ctx.restore();
}

// =========================================================================
// 动态层 2：纤薄蓝银玻璃门扇（严格左右整数对称，杜绝左右包边不等宽或闪烁跳动）
//   - 门扇范围：x = 2372.0..2379.0（宽 7.0px）
//   - 左包边：x = 2372.0..2373.0（精确 1.0px，无描边侵占）
//   - 蓝银玻璃主体：x = 2373.0..2378.0（精确 5.0px，占主体）
//   - 右包边：x = 2378.0..2379.0（精确 1.0px，与左包边像素级镜像对称）
// =========================================================================
function drawSleekGlassLeaf(ctx, S, leafY, isNorthLeaf) {
    const leafW = S.leafThickness;     // 7.0px
    const leafH = S.leafLength;        // 43.0px
    const leafX = S.cx - leafW * 0.5;  // 2372.0（整数起点）
    const sideTrim = 1.0;              // 精确整数 1.0px（与外框线不互吃，左右严格等宽）
    const endTrim = 1.5;               // 南北端头亮面不锈钢收口条

    // 1) 整块纯净蓝银玻璃主体几何（x = 2373.0..2378.0，宽 5.0px）
    const gx = leafX + sideTrim;
    const gy = leafY + endTrim;
    const gw = leafW - sideTrim * 2;   // 5.0px
    const gh = leafH - endTrim * 2;    // 40.0px

    // 左右对称柔和贴地暗影（镂空玻璃可视区，避免暗影罩脏下方真实地面与滑轨）
    ctx.fillStyle = 'rgba(6, 12, 20, 0.28)';
    ctx.beginPath();
    ctx.rect(leafX - 0.45, leafY + 0.3, leafW + 0.9, leafH);
    ctx.rect(gx, gy, gw, gh);
    ctx.fill('evenodd');

    // 2) 真半透明蓝银玻璃主体（与通道玻璃、站台门透明度对齐）
    ctx.save();
    ctx.beginPath();
    ctx.rect(gx, gy, gw, gh);
    ctx.clip();

    // 2A) 真半透明蓝银底色
    ctx.fillStyle = S.baseFillRgba;
    ctx.fillRect(gx, gy, gw, gh);

    // 2C) 玻璃截面横向对称微明暗（中部 0.00 完全通透，两侧边缘保留厚切面折光）
    const thickGrad = ctx.createLinearGradient(gx, 0, gx + gw, 0);
    thickGrad.addColorStop(0.00, 'rgba(248, 253, 255, 0.26)');
    thickGrad.addColorStop(0.28, 'rgba(240, 250, 255, 0.00)');
    thickGrad.addColorStop(0.72, 'rgba(240, 250, 255, 0.00)');
    thickGrad.addColorStop(1.00, 'rgba(248, 253, 255, 0.26)');
    ctx.fillStyle = thickGrad;
    ctx.fillRect(gx, gy, gw, gh);

    // 2D) -38° 柔和斜向玻璃反光带
    ctx.save();
    ctx.translate(gx + gw * 0.5, gy + gh * 0.5);
    ctx.rotate(-38 * DEG2RAD);
    const shift = isNorthLeaf ? -2.0 : 1.8;
    const reflGrad = ctx.createLinearGradient(shift - 9, 0, shift + 8, 0);
    reflGrad.addColorStop(0.00, 'rgba(240, 250, 255, 0)');
    reflGrad.addColorStop(0.38, 'rgba(248, 253, 255, 0.34)');
    reflGrad.addColorStop(0.62, 'rgba(255, 255, 255, 0.52)');
    reflGrad.addColorStop(1.00, 'rgba(240, 250, 255, 0)');
    ctx.fillStyle = reflGrad;
    ctx.fillRect(shift - 9, -28, 17, 56);

    const fineStreak = ctx.createLinearGradient(shift + 3.2, 0, shift + 6.6, 0);
    fineStreak.addColorStop(0.0, 'rgba(255, 255, 255, 0)');
    fineStreak.addColorStop(0.5, 'rgba(255, 255, 255, 0.48)');
    fineStreak.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = fineStreak;
    ctx.fillRect(shift + 3.2, -28, 3.4, 56);
    ctx.restore();

    // 2E) 玻璃内沿双道对称纯白截面细亮线（内缩 0.7px，留出清晰的胶槽暗线隔离不锈钢包边）
    ctx.strokeStyle = 'rgba(252, 254, 255, 0.85)';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(gx + 0.7, gy + 0.5);
    ctx.lineTo(gx + 0.7, gy + gh - 0.5);
    ctx.moveTo(gx + gw - 0.7, gy + 0.5);
    ctx.lineTo(gx + gw - 0.7, gy + gh - 0.5);
    ctx.stroke();

    // 2F) 玻璃与不锈钢交界处对称微暗嵌槽线（画在玻璃裁切区内侧，完全不侵占左右 1.0px 不锈钢包边，
    //     同时阻断玻璃斜反光与右侧不锈钢包边粘连）
    ctx.fillStyle = 'rgba(18, 30, 44, 0.58)';
    ctx.fillRect(gx, gy, 0.35, gh);
    ctx.fillRect(gx + gw - 0.35, gy, 0.35, gh);
    ctx.fillRect(gx, gy, gw, 0.35);
    ctx.fillRect(gx, gy + gh - 0.35, gw, 0.35);

    ctx.restore(); // end glass clip

    // 3) 高光泽亮面 304 拉丝不锈钢四周点缀包边（左右严格镜像对称，不受描边侵占）
    fillBrushedStainlessBar(ctx, leafX, leafY, sideTrim, leafH, true, false);
    fillBrushedStainlessBar(ctx, leafX + leafW - sideTrim, leafY, sideTrim, leafH, true, true);
    fillBrushedStainlessBar(ctx, leafX, leafY, leafW, endTrim, false, false);
    fillBrushedStainlessBar(ctx, leafX, leafY + leafH - endTrim, leafW, endTrim, false, true);

    // 左右两侧对称镜面纯白高光扫段（同 Y、同宽、同边距，确保左右视觉宽度 100% 一致）
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.fillRect(leafX + 0.2, leafY + 5.0, 0.38, 9.0);
    ctx.fillRect(leafX + 0.2, leafY + 24.0, 0.38, 8.5);
    ctx.fillRect(leafX + leafW - 0.58, leafY + 5.0, 0.38, 9.0);
    ctx.fillRect(leafX + leafW - 0.58, leafY + 24.0, 0.38, 8.5);

    // 外轮廓极细暗收口线（紧贴门扇最外沿外侧绘制，对称包裹且绝不吃掉 1.0px 包边宽度）
    ctx.strokeStyle = 'rgba(16, 26, 38, 0.78)';
    ctx.lineWidth = 0.45;
    ctx.strokeRect(leafX - 0.22, leafY - 0.22, leafW + 0.44, leafH + 0.44);

    // 4) 对开中缝黑色 EPDM 防夹细胶条（0.85px 核心 + 微弱冷灰边缘反光，闭门中缝利落清晰）
    const sealY = isNorthLeaf ? (leafY + leafH - 0.85) : leafY;
    ctx.fillStyle = '#090e16';
    ctx.fillRect(leafX + 0.25, sealY, leafW - 0.5, 0.85);
    ctx.fillStyle = 'rgba(186, 204, 224, 0.38)';
    ctx.fillRect(leafX + 0.4, isNorthLeaf ? (sealY - 0.3) : (sealY + 0.85), leafW - 0.8, 0.3);
}

// =========================================================================
// 动态层 3：南北两侧高光泽拉丝不锈钢框门机箱（宽 12.0px，严格对称 2369.5..2381.5）
//   - 四边独立且左右镜像对称的高光泽亮面 304 拉丝不锈钢框 + 45° 拼角线 + 内倒角亮框
//   - 局部剖开检修窗内强化马达、散热肋片、旋转尾轴、主/从动滑轮、同步皮带与拉簧的可读性
//   - 朝门洞内沿嵌齐平深黑镀膜红外感应微窗（零外凸、无外置灯）
// =========================================================================
function drawCompactOperatorBoxes(ctx, S, state) {
    const bw = S.pocketBoxWidth;       // 12.0（对称 .5 边界：2369.5..2381.5）
    const bx0 = S.cx - bw * 0.5;       // 2369.5
    const frameSide = 2.0;             // 左右各精确 2.0px 高光泽拉丝不锈钢框
    const frameTopBot = 2.35;          // 上下各 2.35px 高光泽拉丝不锈钢框
    const pulleyX = S.cx + 1.95;       // 2377.45
    const pulleyR = S.pulleyRadius;    // 2.9

    const drawPulleyWheel = (px, py, angle) => {
        ctx.save();
        ctx.translate(px, py);
        // 滑轮槽深暗衬底
        ctx.fillStyle = '#070c14';
        ctx.beginPath();
        ctx.arc(0, 0, pulleyR + 0.55, 0, TWO_PI);
        ctx.fill();
        // 高光泽亮银滑轮轮缘
        const pGrad = ctx.createLinearGradient(-pulleyR, -pulleyR, pulleyR, pulleyR);
        pGrad.addColorStop(0.00, '#ffffff');
        pGrad.addColorStop(0.38, '#d4e4f2');
        pGrad.addColorStop(0.70, '#7c92a8');
        pGrad.addColorStop(1.00, '#4f6276');
        ctx.fillStyle = pGrad;
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        ctx.arc(0, 0, pulleyR, 0, TWO_PI);
        ctx.fill();
        ctx.stroke();

        // 旋转轮辐（高对比暗槽 + 明亮银白相位标点，转动启停肉眼一目了然）
        ctx.rotate(angle);
        ctx.strokeStyle = '#0b111b';
        ctx.lineWidth = 0.9;
        for (let k = 0; k < 3; k++) {
            const a = (k * TWO_PI) / 3;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(a) * (pulleyR - 0.35), Math.sin(a) * (pulleyR - 0.35));
            ctx.stroke();
        }
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(pulleyR * 0.56, 0, 0.72, 0, TWO_PI);
        ctx.fill();

        // 中心轴头
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(0, 0, 1.0, 0, TWO_PI);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-0.22, -0.22, 0.38, 0, TWO_PI);
        ctx.fill();
        ctx.restore();
    };

    const drawStainlessFramedBox = (boxY, boxH, isNorth, drawInterior) => {
        const wx = bx0 + frameSide;
        const wy = boxY + frameTopBot;
        const ww = bw - frameSide * 2;     // 8.0px
        const wh = boxH - frameTopBot * 2; // 22.9px

        // 1) 局部剖开检修窗深暗金属内腔（先铺底并绘制内部运动机构）
        ctx.save();
        ctx.beginPath();
        ctx.rect(wx, wy, ww, wh);
        ctx.fillStyle = '#0a1019';
        ctx.fill();
        ctx.clip();

        ctx.fillStyle = '#111b28';
        ctx.fillRect(wx + 0.5, wy + 0.5, ww - 1.0, wh - 1.0);

        drawInterior(wx, wy, ww, wh);

        // 防尘透明视窗极轻斜反光
        const winGlint = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
        winGlint.addColorStop(0.00, 'rgba(220, 240, 255, 0.14)');
        winGlint.addColorStop(0.45, 'rgba(255, 255, 255, 0.02)');
        winGlint.addColorStop(0.62, 'rgba(255, 255, 255, 0.12)');
        winGlint.addColorStop(1.00, 'rgba(180, 220, 250, 0.02)');
        ctx.fillStyle = winGlint;
        ctx.fillRect(wx, wy, ww, wh);
        ctx.restore();

        // 2) 四边独立且镜像对称的高光泽亮面 304 拉丝不锈钢机箱框
        fillBrushedStainlessBar(ctx, bx0, boxY, frameSide, boxH, true, false);
        fillBrushedStainlessBar(ctx, bx0 + bw - frameSide, boxY, frameSide, boxH, true, true);
        fillBrushedStainlessBar(ctx, bx0, boxY, bw, frameTopBot, false, false);
        fillBrushedStainlessBar(ctx, bx0, boxY + boxH - frameTopBot, bw, frameTopBot, false, true);

        // 45° 框角斜拼细线
        ctx.strokeStyle = 'rgba(28, 42, 58, 0.55)';
        ctx.lineWidth = 0.45;
        ctx.beginPath();
        ctx.moveTo(bx0, boxY); ctx.lineTo(wx, wy);
        ctx.moveTo(bx0 + bw, boxY); ctx.lineTo(wx + ww, wy);
        ctx.moveTo(bx0, boxY + boxH); ctx.lineTo(wx, wy + wh);
        ctx.moveTo(bx0 + bw, boxY + boxH); ctx.lineTo(wx + ww, wy + wh);
        ctx.stroke();

        // 外框对称纯白受光倒角高光棱 + 整体外轮廓收口
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
        ctx.lineWidth = 0.55;
        ctx.strokeRect(bx0 + 0.45, boxY + 0.45, bw - 0.9, boxH - 0.9);

        ctx.strokeStyle = 'rgba(16, 26, 38, 0.84)';
        ctx.lineWidth = 0.65;
        ctx.strokeRect(bx0, boxY, bw, boxH);

        // 检修视窗内框机加工倒角（暗折槽 + 亮白倒角边）
        ctx.strokeStyle = 'rgba(14, 22, 34, 0.82)';
        ctx.lineWidth = 0.6;
        ctx.strokeRect(wx, wy, ww, wh);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.80)';
        ctx.lineWidth = 0.55;
        ctx.strokeRect(wx - 0.35, wy - 0.35, ww + 0.7, wh + 0.7);

        // 3) 齐平内嵌深黑镀膜红外感应微窗（完全齐平不凸出，肉眼清晰可辨）
        const slitW = 6.2;
        const slitH = 1.35;
        const slitX = S.cx - slitW * 0.5;
        const slitY = isNorth ? (boxY + boxH - slitH - 0.45) : (boxY + 0.45);
        ctx.fillStyle = '#05080f';
        ctx.fillRect(slitX, slitY, slitW, slitH);
        ctx.fillStyle = 'rgba(147, 215, 255, 0.72)';
        ctx.fillRect(slitX + 0.6, slitY + 0.32, slitW - 1.2, 0.42);
        ctx.strokeStyle = 'rgba(230, 242, 255, 0.75)';
        ctx.lineWidth = 0.4;
        ctx.strokeRect(slitX, slitY, slitW, slitH);
    };

    // 北侧门机箱（y = 1107.4..1135.0）：无刷马达本体 + 主动滑轮 + 高对比同步皮带
    drawStainlessFramedBox(S.glassTopYOut, 27.6, true, (wx, wy, ww, wh) => {
        const motorCx = wx + 2.35;
        const motorCy = 1117.0;
        const drivePy = 1124.5;

        // 机箱内高对比同步皮带段
        ctx.fillStyle = '#090e16';
        ctx.fillRect(pulleyX - 0.7, drivePy, 1.4, wy + wh - drivePy + 2);
        const toothPitch = 3.2;
        const phase = ((state.beltOffsetPx % toothPitch) + toothPitch) % toothPitch;
        ctx.fillStyle = '#e6f0fa';
        for (let y = drivePy; y <= wy + wh + toothPitch; y += toothPitch) {
            ctx.fillRect(pulleyX - 0.55, y + phase, 1.1, 1.1);
        }

        // 无刷马达圆柱外壳（亮面拉丝铝钢外壳 + 清晰暗散热肋片槽）
        const mw = 4.3;
        const mh = 11.2;
        const mx = motorCx - mw * 0.5;
        const my = motorCy - mh * 0.5;
        const mGrad = ctx.createLinearGradient(mx, 0, mx + mw, 0);
        mGrad.addColorStop(0.00, '#3e5064');
        mGrad.addColorStop(0.32, '#b8cde0');
        mGrad.addColorStop(0.55, '#f6faff');
        mGrad.addColorStop(0.80, '#6a7f96');
        mGrad.addColorStop(1.00, '#2a3848');
        ctx.fillStyle = mGrad;
        ctx.fillRect(mx, my, mw, mh);
        ctx.strokeStyle = '#070b12';
        ctx.lineWidth = 0.55;
        ctx.strokeRect(mx, my, mw, mh);

        ctx.strokeStyle = 'rgba(7, 12, 20, 0.85)';
        ctx.lineWidth = 0.65;
        for (let fy = my + 2.2; fy <= my + mh - 1.8; fy += 2.1) {
            ctx.beginPath();
            ctx.moveTo(mx + 0.25, fy);
            ctx.lineTo(mx + mw - 0.25, fy);
            ctx.stroke();
        }

        // 马达尾部旋转转子/风扇轮盘
        ctx.save();
        ctx.translate(motorCx, my + 2.45);
        ctx.fillStyle = '#070c14';
        ctx.beginPath();
        ctx.arc(0, 0, 1.9, 0, TWO_PI);
        ctx.fill();
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 0.45;
        ctx.stroke();
        ctx.rotate(state.motorAngle);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.moveTo(-1.45, 0); ctx.lineTo(1.45, 0);
        ctx.moveTo(0, -1.45); ctx.lineTo(0, 1.45);
        ctx.stroke();
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(0, 0, 0.6, 0, TWO_PI);
        ctx.fill();
        ctx.restore();

        // 主动驱动滑轮
        drawPulleyWheel(pulleyX, drivePy, state.pulleyAngle);
    });

    // 南侧张紧箱（y = 1221.0..1248.6）：从动张紧滑轮 + 弹簧张紧组件 + 高对比同步皮带
    drawStainlessFramedBox(S.corYBot, 27.6, false, (wx, wy, ww, wh) => {
        const idlerPy = 1234.4;

        ctx.fillStyle = '#090e16';
        ctx.fillRect(pulleyX - 0.7, wy - 2, 1.4, idlerPy - wy + 2);
        const toothPitch = 3.2;
        const phase = ((state.beltOffsetPx % toothPitch) + toothPitch) % toothPitch;
        ctx.fillStyle = '#e6f0fa';
        for (let y = wy - toothPitch; y <= idlerPy; y += toothPitch) {
            ctx.fillRect(pulleyX - 0.55, y + phase, 1.1, 1.1);
        }

        // 张紧滑块座
        ctx.fillStyle = makeBrightStainlessGradY(ctx, idlerPy - 2.2, idlerPy + 2.2);
        ctx.fillRect(wx + 0.6, idlerPy - 2.2, 3.2, 4.4);
        ctx.strokeStyle = '#090f18';
        ctx.lineWidth = 0.55;
        ctx.strokeRect(wx + 0.6, idlerPy - 2.2, 3.2, 4.4);

        // 张紧螺杆与亮钢弹簧线圈
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(pulleyX, idlerPy + pulleyR + 0.4);
        ctx.lineTo(pulleyX, wy + wh - 1.2);
        ctx.stroke();

        ctx.strokeStyle = '#f1f7fd';
        ctx.lineWidth = 0.8;
        for (let sy = idlerPy + pulleyR + 1.4; sy <= wy + wh - 2.0; sy += 1.65) {
            ctx.beginPath();
            ctx.moveTo(pulleyX - 1.3, sy);
            ctx.lineTo(pulleyX + 1.3, sy + 0.55);
            ctx.stroke();
        }

        // 从动张紧滑轮
        drawPulleyWheel(pulleyX, idlerPy, state.pulleyAngle);
    });
}

// =========================================================================
// 主绘制入口（严格图层顺序：矢量轨底 → 轨内藏灯与皮带 → 玻璃门扇 → 南北拉丝不锈钢框机箱）
// =========================================================================
function drawCorridorMidGlassDoor(ctx, prop) {
    const S = EAST_CORRIDOR_MID_DOOR_SPEC;
    const openProg = clamp01(prop.openProgress || 0);
    const slide = openProg * S.slideTravel;

    const northLeafY = S.corYTop - slide; // 闭合 1135.0 → 全开 1107.4
    const southLeafY = S.cy + slide;      // 闭合 1178.0 → 全开 1205.6

    // 1) 纤细嵌入式亮面不锈钢地面滑轨（直接矢量绘制，宽 6.4px 严格收于 7.0px 门扇正下方，零位图错位）
    drawSlimFloorTrack(ctx, S);

    // 2) 轨内藏灯 & 槽内同步齿形皮带（藏在滑轨槽中、门扇下方，闭门完全不可见，滑开清晰露出）
    drawHiddenInTrackLightsAndBelt(ctx, S, prop, northLeafY, southLeafY);

    // 3) 纤薄双开蓝银玻璃门扇（左右整数精确对称，主体蓝银玻璃 + 高光泽亮面拉丝不锈钢点缀包边）
    ctx.save();
    ctx.beginPath();
    ctx.rect(S.x - 2, S.glassTopYOut, S.w + 4, S.glassBotYOut - S.glassTopYOut);
    ctx.clip();
    drawSleekGlassLeaf(ctx, S, northLeafY, true);
    drawSleekGlassLeaf(ctx, S, southLeafY, false);
    ctx.restore();

    // 4) 南北两侧高光泽拉丝不锈钢框门机箱（隐藏在上下玻璃带收纳缺口内，不压门洞净空）
    drawCompactOperatorBoxes(ctx, S, prop);
}

// =========================================================================
// 导出工厂：复用 engine.js auto_glass_door 触发/碰撞/玻璃子弹规则
// =========================================================================
export function getEastCorridorMidGlassDoorProp() {
    const S = EAST_CORRIDOR_MID_DOOR_SPEC;

    return {
        id: 'l8_east_corridor_mid_glass_door',
        type: 'auto_glass_door',
        isCorridorMidGlassDoor: true,
        // 碰撞矩形对应门洞通道范围 (x=2368..2383, y=1135..1221)
        x: S.x,
        y: S.corYTop,
        w: S.w,
        h: S.clearOpeningH,
        cx: S.cx,
        cy: S.cy,
        // 沿门洞中线提供触发线段，复用 engine.js 标准 triggerDist = 80px 线段距离感应
        topX: S.cx,
        topY: S.corYTop,
        botX: S.cx,
        botY: S.corYBot,
        // 视口剔除包围盒
        cullMinX: 2364,
        cullMaxX: 2388,
        cullMinY: 1102,
        cullMaxY: 1254,
        openProgress: 0,
        rawT: 0,
        beltOffsetPx: 0,
        pulleyAngle: 0,
        motorAngle: 0,
        isMoving: false,
        _lastUpdateMs: 0,
        noCollision: false,
        label: 'CORRIDOR MID AUTO GLASS DOOR',
        displayName: 'AUTO GLASS DOOR',
        hideLabel: true,

        // 由 engine.js auto_glass_door 分支每帧驱动（传入 nearEntity、时间戳与 doorwayOccupied）
        updateDoorByTime: function(nearEntity, nowMs, doorwayOccupied) {
            const dt = this._lastUpdateMs > 0
                ? Math.min(0.05, Math.max(0, (nowMs - this._lastUpdateMs) * 0.001))
                : 0.016;
            this._lastUpdateMs = nowMs;

            if (nearEntity) {
                this.rawT = Math.min(1.0, this.rawT + dt / S.openDurationSec);
            } else if (this.rawT > 0) {
                // 防夹保护：门已开可通行且角色正站在门洞内时暂缓关闭，离开后立即平稳闭合
                if (doorwayOccupied && this.noCollision) {
                    const holdFloor = Math.min(this.rawT, 0.55);
                    this.rawT = Math.max(holdFloor, this.rawT - dt / S.closeDurationSec);
                } else {
                    this.rawT = Math.max(0.0, this.rawT - dt / S.closeDurationSec);
                }
            }

            const prevOpen = this.openProgress;
            this.openProgress = easeDoorSlide(this.rawT);
            const deltaSlidePx = (this.openProgress - prevOpen) * S.slideTravel;

            // 马达、皮带、主/从动滑轮严格随门扇位移同步联动，门停即停
            if (Math.abs(deltaSlidePx) > 1e-5) {
                this.beltOffsetPx += deltaSlidePx;
                this.pulleyAngle = wrapAngle(this.beltOffsetPx / S.pulleyRadius);
                this.motorAngle = wrapAngle(this.pulleyAngle * 2.4);
                this.isMoving = true;
            } else {
                this.isMoving = false;
            }

            // 沿用现有门的碰撞开关阈值 (> 0.4)
            this.noCollision = (this.openProgress > 0.4);
        },

        draw: function(ctx) {
            drawCorridorMidGlassDoor(ctx, this);
        },
    };
}
