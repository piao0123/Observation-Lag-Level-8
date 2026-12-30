// =========================================================================
// Level 8 东侧房间 · 主控室入口重型拉丝不锈钢装甲滑门（高精细重型机械实装）
// 几何 100% 吃满蓝银通道玻璃 (x=2498.0) 与切口黄银主控室玻璃 (x=2514.0) 之间的全部缺口：
//   - 缺口 X 范围：x = 2498.0..2514.0（全宽 16.0px，中线 cx = 2506.0，左右零留缝）
//   - 北侧装甲收纳与液压驱动机箱（完整四边形无缝贴合两段玻璃外沿）：
//     (2498.0, 1107.4) → (2514.0, 1092.1) → (2514.0, 1135.0) → (2498.0, 1135.0)
//     西高 27.6px 对齐蓝银玻璃外沿，东高 42.9px 严密吃满黄银玻璃切口高度
//   - 南侧重型锁扣端座（完整四边形无缝贴合两段玻璃外沿）：
//     (2498.0, 1221.0) → (2514.0, 1221.0) → (2514.0, 1245.7) → (2498.0, 1248.6)
//     西高 27.6px 对齐蓝银玻璃外沿，东高 24.7px 对齐黄银玻璃外沿
//   - 净门洞 Y 范围：y = 1135.0..1221.0（净高 86.0px，中线 cy = 1178.0）
// 机械结构与材质（深度承袭潜艇区水密装甲门重型机械语言，材质改用亮面 304 拉丝不锈钢）：
//   - 门框与门槛围板（Coaming）：全宽 16.0px 机械围板、两侧压紧犬楔座（Dog Keeper Wedges）、
//     暗钢防滑筋条踏板、泄水槽、嵌入式重型地面滑轨（宽 6.6px 直接矢量绘制零跳动）与轨内状态灯
//   - 滑轨旁红虚线（x = 2510.8）：紧贴滑轨东沿的新旧设施分界线，闭门完全被 14.0px 门扇盖住，滑开后沿露空段清晰显现
//   - 厚重装甲门扇（长 86.0px × 厚 14.0px，对标潜艇装甲门厚度）：高光泽亮面 304 拉丝不锈钢厚甲板、
//     四周 EPDM 防撞密封翻边、压印加强筋、重型铆钉/六角螺栓阵列、铆接 CR-01 编号铭牌、
//     6 辐重型圆形闸门手轮、手轮凸轮推拉连杆 + 4 点活动锁舌（左右压紧犬 + 南端双主锁栓）联动
//   - 中部厚重纯银防弹玻璃（40.0 × 9.6px）：第三种中性纯银 rgba(218, 224, 232, 0.80)，
//     1.8px 阶梯 45° 厚玻璃切面折射、双层错位斜反光、重型螺栓压条框与 14 颗紧固螺栓，形成蓝银→纯银→黄银三色过渡
//   - 三色状态灯（红锁死 / 橙解锁与动作脉冲 / 蓝开启）+ 轨内状态灯，全链路预烘焙径向光晕零 shadowBlur
//   - 触发与碰撞：严格复用 engine.js 既有 heavy_auto_door 接近感应 (80px)、>0.4 碰撞/视线/弹道解除与防夹保护
// =========================================================================

const DEG2RAD = Math.PI / 180;
const TWO_PI = Math.PI * 2;

export const EAST_CONTROL_ENTRY_DOOR_SPEC = {
    x: 2498.0,
    w: 16.0,
    cx: 2506.0,
    corYTop: 1135.0,
    corYBot: 1221.0,
    cy: 1178.0,
    clearOpeningH: 86.0,          // 1221.0 - 1135.0
    // 严格对齐两侧玻璃实测外角，吃满全部切口
    northWestY: 1107.4,           // 蓝银通道玻璃北外沿 (x = 2498.0)
    northEastY: 1092.1,           // 黄银主控室玻璃北切口外沿 (x = 2514.0, 1168.9 - 76.80)
    southWestY: 1248.6,           // 蓝银通道玻璃南外沿 (x = 2498.0)
    southEastY: 1245.7,           // 黄银主控室玻璃南切口外沿 (x = 2514.0, 1168.9 + 76.80)
    leafLength: 86.0,             // 重型单扇装甲门长 86.0px（严密封闭 1135..1221 净门洞）
    leafThickness: 14.0,          // 对标潜艇装甲门厚重尺度 14.0px（整数对称 2499.0..2513.0）
    slideTravel: 70.0,            // 向北滑入北侧收纳舱行程 70.0px（全开净通行宽 70.0px）
    trackWidth: 6.6,              // 嵌入式重型地面滑轨宽 6.6px（2502.7..2509.3）
    redLineX: 2510.8,             // 新旧设施分界红虚线 X（紧贴滑轨东沿 2509.3，闭门被 2499..2513 门扇完全盖住）
    glassPaneLength: 40.0,        // 中部厚重纯银防弹玻璃长 40.0px（相对门扇 y = 21..61）
    glassPaneThickness: 9.2,      // 厚重防弹玻璃净宽 9.2px（外加厚压条框总宽 11.4px）
    silverGlassRgba: 'rgba(218, 224, 232, 0.38)', // 第三种中性纯银真半透明（对齐站台门 0.36–0.40，透出下方真实门槛与地面）
    openDurationSec: 1.65,        // 手轮解锁退锁舌 + 密封泄压 + 重型液压滑开总时长
    closeDurationSec: 1.80,       // 重型液压滑回 + 压紧锁舌回压排气 + 锁轮总时长
    unlockEndT: 0.36,             // seqT ∈ [0, 0.36]: 手轮旋转解锁 + 凸轮连杆带动 6 点锁具退回
    dogsStartT: 0.10,             // seqT ∈ [0.10, 0.36]: 锁舌随手轮后段转动退回
    ventStartT: 0.30,             // 开门密封泄压微雾起始（锁舌刚退尽、门扇刚启缝）
    ventEndT: 0.48,               // 开门密封泄压微雾结束
    closeVentStartT: 0.12,        // 关门液压回压排气微雾起始（北缸黄铜阀）
    closeVentEndT: 0.32,          // 关门液压回压排气微雾结束
    safeHoldSeqT: 0.68,           // 防夹安全悬停阈值（对应 openProgress > 0.50 > 0.40）
};

function clamp01(v) {
    return v < 0 ? 0 : (v > 1 ? 1 : v);
}

// 沿用潜艇区装甲门重型液压 C² 梯形缓动曲线（沉重静摩擦起步 + 液压匀速推进 + 缓冲阻尼死停）
function easeHeavyHydraulic(t, accelFrac = 0.26, decelFrac = 0.30) {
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

function appendRoundRectSubpath(ctx, x, y, w, h, r) {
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

function traceRoundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    appendRoundRectSubpath(ctx, x, y, w, h, r);
}

// 预烘焙三色状态灯光晕贴图（红锁死 / 橙解锁 / 蓝开启，全链路零 shadowBlur）
function getEntryDoorGlowSprite(key, innerRgba, midRgba) {
    if (!window.__l8EntryArmoredDoorGlows_v2) window.__l8EntryArmoredDoorGlows_v2 = {};
    if (window.__l8EntryArmoredDoorGlows_v2[key]) return window.__l8EntryArmoredDoorGlows_v2[key];
    const sz = 48;
    const c = document.createElement('canvas');
    c.width = sz;
    c.height = sz;
    const gctx = c.getContext('2d');
    const h = sz * 0.5;
    const grad = gctx.createRadialGradient(h, h, 0.5, h, h, h);
    grad.addColorStop(0.00, innerRgba);
    grad.addColorStop(0.36, midRgba);
    grad.addColorStop(1.00, 'rgba(0, 0, 0, 0)');
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, sz, sz);
    window.__l8EntryArmoredDoorGlows_v2[key] = c;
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
// 高光泽亮面 304 拉丝不锈钢材质（与中间玻璃自动门同材质，严格镜像对称且金属对比强烈）
// =========================================================================
function makeBrushedSteelGradX(ctx, x0, x1) {
    const g = ctx.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0.00, '#8ea3b8');
    g.addColorStop(0.16, '#e2eef8');
    g.addColorStop(0.32, '#ffffff');
    g.addColorStop(0.48, '#697e94');
    g.addColorStop(0.66, '#d8e6f4');
    g.addColorStop(0.84, '#f8fbff');
    g.addColorStop(1.00, '#8499ae');
    return g;
}

function makeBrushedSteelGradY(ctx, y0, y1) {
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0.00, '#9cb0c4');
    g.addColorStop(0.16, '#ffffff');
    g.addColorStop(0.30, '#6a7f95');
    g.addColorStop(0.48, '#e8f2fc');
    g.addColorStop(0.62, '#ffffff');
    g.addColorStop(0.76, '#70859b');
    g.addColorStop(0.90, '#e0ecf7');
    g.addColorStop(1.00, '#92a7bc');
    return g;
}

function fillBrushedSteelPlate(ctx, x, y, w, h, vertical = true, flipCross = false) {
    ctx.save();
    ctx.fillStyle = vertical
        ? makeBrushedSteelGradY(ctx, y, y + h)
        : makeBrushedSteelGradX(ctx, x, x + w);
    ctx.fillRect(x, y, w, h);

    // 镜像对称横截面受光（外亮内微暗，立体感清晰且左右一致）
    const crossGrad = vertical
        ? (flipCross ? ctx.createLinearGradient(x + w, 0, x, 0) : ctx.createLinearGradient(x, 0, x + w, 0))
        : (flipCross ? ctx.createLinearGradient(0, y + h, 0, y) : ctx.createLinearGradient(0, y, 0, y + h));
    crossGrad.addColorStop(0.00, 'rgba(255, 255, 255, 0.36)');
    crossGrad.addColorStop(0.38, 'rgba(255, 255, 255, 0.08)');
    crossGrad.addColorStop(0.78, 'rgba(28, 42, 60, 0.12)');
    crossGrad.addColorStop(1.00, 'rgba(16, 28, 42, 0.24)');
    ctx.fillStyle = crossGrad;
    ctx.fillRect(x, y, w, h);

    // 细密拉丝丝纹
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    if (vertical) {
        const count = Math.max(2, Math.round(w / 0.9));
        for (let i = 0; i < count; i++) {
            const t = (i + 0.5) / count;
            const lx = flipCross ? (x + w * (1 - t)) : (x + w * t);
            ctx.strokeStyle = (i % 2 === 0) ? 'rgba(255, 255, 255, 0.40)' : 'rgba(34, 48, 66, 0.22)';
            ctx.lineWidth = 0.32;
            ctx.beginPath();
            ctx.moveTo(lx, y);
            ctx.lineTo(lx, y + h);
            ctx.stroke();
        }
    } else {
        const count = Math.max(2, Math.round(h / 0.9));
        for (let i = 0; i < count; i++) {
            const t = (i + 0.5) / count;
            const ly = flipCross ? (y + h * (1 - t)) : (y + h * t);
            ctx.strokeStyle = (i % 2 === 0) ? 'rgba(255, 255, 255, 0.40)' : 'rgba(34, 48, 66, 0.22)';
            ctx.lineWidth = 0.32;
            ctx.beginPath();
            ctx.moveTo(x, ly);
            ctx.lineTo(x + w, ly);
            ctx.stroke();
        }
    }
    ctx.restore();
}

// 通用高光泽六角螺栓/铆钉绘制（强机械厚重感核心细节）
function drawHexBolt(ctx, x, y, r = 0.82) {
    ctx.fillStyle = '#0e1622';
    ctx.beginPath();
    ctx.arc(x, y, r + 0.28, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = '#b4c6d8';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x - r * 0.28, y - r * 0.28, r * 0.42, 0, TWO_PI);
    ctx.fill();
}

// 统一解析三色状态灯：关闭红色 / 开启与动作中橙色脉冲 / 开启后绿色
function resolveTriStateLight(state, timeSec) {
    const seqT = clamp01(state.seqT || 0);
    if (seqT >= 0.96) {
        return {
            mode: 'open',
            core: '#22c55e',
            coreHi: '#dcfce7',
            sprite: getEntryDoorGlowSprite(
                'entry_green_v2',
                'rgba(187, 247, 208, 0.94)',
                'rgba(34, 197, 94, 0.36)'
            ),
            glowAlpha: 0.80,
        };
    }
    if (seqT > 0.02) {
        const pulse = 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(timeSec * 7.2));
        return {
            mode: 'moving',
            core: '#fb923c',
            coreHi: '#ffedd5',
            sprite: getEntryDoorGlowSprite(
                'entry_orange_v2',
                'rgba(254, 215, 170, 0.94)',
                'rgba(249, 115, 22, 0.36)'
            ),
            glowAlpha: 0.36 + 0.50 * pulse,
        };
    }
    return {
        mode: 'locked',
        core: '#ef4444',
        coreHi: '#fecaca',
        sprite: getEntryDoorGlowSprite(
            'entry_red_v2',
            'rgba(254, 202, 202, 0.90)',
            'rgba(239, 68, 68, 0.34)'
        ),
        glowAlpha: 0.58,
    };
}

// =========================================================================
// 1. 底层：重型门槛围板 (Coaming)、防滑钢踏板、压紧犬楔座、嵌入式地面滑轨、
//    轨内状态灯与滑轨东侧新旧设施红虚线分界线
// =========================================================================
function drawHeavyThresholdAndTrack(ctx, S, state, leafBotY, lightInfo, nowSec) {
    const x0 = S.x;                      // 2498.0
    const w = S.w;                       // 16.0
    const yTop = S.corYTop;              // 1135.0
    const yBot = S.corYBot;              // 1221.0
    const clearH = S.clearOpeningH;      // 86.0
    const openProg = clamp01(state.openProgress || 0);
    const lockExtend = clamp01(state.lockExtend !== undefined ? state.lockExtend : 1);
    const moveDir = state.moveDir || 0;

    // 1A) 全宽 16.0px 重型门槛围板底框（拉丝不锈钢外缘 + 暗钢防滑踏板内凹）
    fillBrushedSteelPlate(ctx, x0, yTop, 1.8, clearH, true, false);
    fillBrushedSteelPlate(ctx, x0 + w - 1.8, yTop, 1.8, clearH, true, true);

    // 内凹防滑暗钢门槛踏板（x = 2499.8..2512.2，对应潜艇装甲门防滑钢踏板与止滑筋条）
    const sillX = x0 + 1.8;
    const sillW = w - 3.6; // 12.4
    const sillGrad = ctx.createLinearGradient(sillX, 0, sillX + sillW, 0);
    sillGrad.addColorStop(0.00, '#1f2833');
    sillGrad.addColorStop(0.24, '#364352');
    sillGrad.addColorStop(0.50, '#27313d');
    sillGrad.addColorStop(0.76, '#394756');
    sillGrad.addColorStop(1.00, '#1c242e');
    ctx.fillStyle = sillGrad;
    ctx.fillRect(sillX, yTop, sillW, clearH);

    // 门槛横向防滑止滑筋条（沿门洞通长等距排布）
    ctx.strokeStyle = 'rgba(186, 206, 226, 0.24)';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    for (let ty = yTop + 4.0; ty <= yBot - 4.0; ty += 4.2) {
        ctx.moveTo(sillX + 0.6, ty);
        ctx.lineTo(sillX + 2.6, ty);
        ctx.moveTo(sillX + sillW - 2.6, ty);
        ctx.lineTo(sillX + sillW - 0.6, ty);
    }
    ctx.stroke();

    // 门槛围板两侧 4 处铸钢锁舌压紧楔座（Dog Keeper Wedges，锁死咬合时带压力阴影，开门后露出磨亮斜面）
    const keeperYs = [1152.0, 1208.5];
    const isEngaged = (openProg < 0.03) ? lockExtend : 0;
    for (const ky of keeperYs) {
        for (const isEast of [false, true]) {
            const kx = isEast ? (x0 + w - 2.3) : (x0 + 0.3);
            ctx.fillStyle = isEngaged > 0.5 ? '#1b242f' : '#25303c';
            ctx.strokeStyle = '#0b1118';
            ctx.lineWidth = 0.55;
            ctx.fillRect(kx, ky - 2.8, 2.0, 5.6);
            ctx.strokeRect(kx, ky - 2.8, 2.0, 5.6);
            // 磨亮楔面斜坡亮条（门开后清晰显露，咬合时压暗）
            ctx.fillStyle = isEngaged > 0.5 ? 'rgba(148, 168, 188, 0.55)' : '#d2e2f2';
            ctx.fillRect(isEast ? kx : (kx + 1.3), ky - 1.8, 0.65, 3.6);
        }
    }

    // 闭门完全压紧时沿门框内沿绘制轻微橡胶密封压痕（沿用潜艇装甲门细节，启缝即消）
    if (lockExtend > 0.15 && openProg < 0.02) {
        ctx.strokeStyle = `rgba(6, 10, 16, ${(lockExtend * 0.52).toFixed(3)})`;
        ctx.lineWidth = 1.25;
        ctx.strokeRect(x0 + 0.65, yTop + 0.5, w - 1.3, clearH - 1.0);
    }

    // 门槛围板外侧暗轮廓
    ctx.strokeStyle = 'rgba(12, 18, 28, 0.85)';
    ctx.lineWidth = 0.65;
    ctx.strokeRect(x0, yTop, w, clearH);

    // 1B) 嵌入式重型亮面拉丝不锈钢地面滑轨（沿缺口全长 y = 1135..1221，宽 6.6px 直接矢量绘制零跳动）
    const tw = S.trackWidth;             // 6.6
    const tx0 = S.cx - tw * 0.5;         // 2502.7
    const slotW = 3.0;
    const slotX = S.cx - slotW * 0.5;    // 2504.5
    const sideRailW = (tw - slotW) * 0.5; // 1.8px 每侧

    ctx.fillStyle = 'rgba(6, 10, 16, 0.58)';
    ctx.fillRect(tx0 - 0.45, yTop, tw + 0.9, clearH);

    fillBrushedSteelPlate(ctx, tx0, yTop, sideRailW, clearH, true, false);
    fillBrushedSteelPlate(ctx, slotX + slotW, yTop, sideRailW, clearH, true, true);

    // 中央深凹重型钢制滑轨槽
    ctx.fillStyle = '#070c14';
    ctx.fillRect(slotX, yTop + 0.6, slotW, clearH - 1.2);

    // 槽内壁对称镜面倒角亮棱
    ctx.fillStyle = '#f2f8ff';
    ctx.fillRect(slotX - 0.5, yTop + 0.6, 0.5, clearH - 1.2);
    ctx.fillRect(slotX + slotW, yTop + 0.6, 0.5, clearH - 1.2);

    // 槽内承重双钢轨丝与泄水微槽
    ctx.fillStyle = '#4c6075';
    ctx.fillRect(slotX + 0.4, yTop + 1.2, 0.45, clearH - 2.4);
    ctx.fillRect(slotX + slotW - 0.85, yTop + 1.2, 0.45, clearH - 2.4);

    ctx.strokeStyle = 'rgba(12, 20, 30, 0.82)';
    ctx.lineWidth = 0.55;
    ctx.strokeRect(tx0, yTop + 0.25, tw, clearH - 0.5);

    // 1C) 仅在门扇向北滑开、露出下方滑轨与门槛后，渲染轨内方向流动灯、滑靴接触高光与红虚线分界线
    const exposedTop = Math.min(yBot, leafBotY);
    const exposedH = yBot - exposedTop;
    if (exposedH <= 0.8) return;

    const revealAlpha = clamp01((openProg - 0.02) / 0.16);

    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, exposedTop, w, exposedH);
    ctx.clip();

    // 轨内状态指示灯条（动作中带流向脉动，全开冰蓝稳态）
    const stripTop = yTop + 17.0;
    const stripBot = yBot - 3.5;
    const stripGrad = ctx.createLinearGradient(0, stripTop, 0, stripBot);
    stripGrad.addColorStop(0.00, 'rgba(0, 0, 0, 0)');
    stripGrad.addColorStop(0.12, lightInfo.core);
    stripGrad.addColorStop(0.50, lightInfo.coreHi);
    stripGrad.addColorStop(0.88, lightInfo.core);
    stripGrad.addColorStop(1.00, 'rgba(0, 0, 0, 0)');

    ctx.save();
    ctx.globalAlpha = (lightInfo.mode === 'moving' ? 0.66 : 0.82) * revealAlpha;
    ctx.fillStyle = stripGrad;
    ctx.fillRect(S.cx - 0.65, stripTop, 1.3, stripBot - stripTop);
    ctx.restore();

    // 3 枚等距轨内灯珠：动作期间按开门(北行)/关门(南行)方向顺序追逐波浪闪耀，全开稳态蓝亮
    const trackNodesY = [1166.0, 1186.0, 1206.0];
    for (let idx = 0; idx < trackNodesY.length; idx++) {
        const ny = trackNodesY[idx];
        if (ny < exposedTop + 1.5 || ny > yBot - 1.5) continue;
        let nodeBoost = 1.0;
        if (lightInfo.mode === 'moving') {
            // 开门(moveDir >= 0)波浪由南向北(2→1→0)，关门(moveDir < 0)波浪由北向南(0→1→2)
            const dirSign = moveDir < 0 ? -1 : 1;
            const wave = 0.5 + 0.5 * Math.sin(nowSec * 9.5 + dirSign * idx * 1.45);
            nodeBoost = 0.34 + 0.86 * wave;
        }
        drawGlowSprite(ctx, lightInfo.sprite, S.cx, ny, 4.8, 4.8, lightInfo.glowAlpha * 0.78 * revealAlpha * nodeBoost);
        ctx.save();
        ctx.globalAlpha = clamp01(revealAlpha * (0.45 + 0.55 * nodeBoost));
        ctx.fillStyle = '#09101a';
        ctx.beginPath();
        ctx.arc(S.cx, ny, 1.45, 0, TWO_PI);
        ctx.fill();
        ctx.fillStyle = lightInfo.core;
        ctx.beginPath();
        ctx.arc(S.cx, ny, 1.0, 0, TWO_PI);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(S.cx - 0.22, ny - 0.22, 0.38, 0, TWO_PI);
        ctx.fill();
        ctx.restore();
    }

    // 滑轨内底端导向滑靴高光（门扇滑动中紧跟门扇底沿在滑轨槽中滑动）
    if (openProg > 0.02 && openProg < 0.995) {
        ctx.fillStyle = '#9db3c9';
        ctx.fillRect(S.cx - 1.1, exposedTop, 2.2, 2.0);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(S.cx - 0.55, exposedTop + 0.3, 1.1, 0.9);
    }

    // 滑轨东侧新旧设施分界红色虚线（x = 2510.8，紧贴滑轨东沿 2509.3，闭门被 2499..2513 门扇完全盖住）
    const lineX = S.redLineX;
    const lineStartY = yTop + 16.0;
    const lineEndY = yBot - 1.0;

    ctx.save();
    ctx.lineCap = 'butt';
    ctx.setLineDash([4.8, 3.2]);

    ctx.strokeStyle = 'rgba(10, 6, 6, 0.78)';
    ctx.lineWidth = 2.7;
    ctx.beginPath();
    ctx.moveTo(lineX, lineStartY);
    ctx.lineTo(lineX, lineEndY);
    ctx.stroke();

    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(lineX, lineStartY);
    ctx.lineTo(lineX, lineEndY);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(254, 202, 202, 0.58)';
    ctx.lineWidth = 0.45;
    ctx.beginPath();
    ctx.moveTo(lineX - 0.2, lineStartY);
    ctx.lineTo(lineX - 0.2, lineEndY);
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.restore();

    ctx.restore();
}

// =========================================================================
// 2. 预烘焙 6 辐重型亮面拉丝不锈钢闸门手轮（对标潜艇区 6 辐铸钢手轮结构与细节密度）
// =========================================================================
function getBrushedHandwheelSprite() {
    const key = '__l8EntryArmoredHandwheel_v2';
    if (window[key]) return window[key];

    const logicalSz = 20;
    const SS = 2;
    const hi = document.createElement('canvas');
    hi.width = logicalSz * SS;
    hi.height = logicalSz * SS;
    const hctx = hi.getContext('2d');
    const c = logicalSz * 0.5;
    const outerR = 6.5;
    const innerR = 4.75;

    hctx.save();
    hctx.scale(SS, SS);
    hctx.translate(c, c);

    // 1) 手轮厚重立体投影
    hctx.fillStyle = 'rgba(6, 10, 16, 0.55)';
    hctx.beginPath();
    hctx.arc(0.55, 0.65, outerR + 0.45, 0, TWO_PI);
    hctx.fill();

    // 2) 6 根锥形锻钢/不锈钢辐条（0 号位橙铜高对比转动指示辐条）
    for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * TWO_PI;
        hctx.save();
        hctx.rotate(ang);
        hctx.fillStyle = (i === 0) ? '#d97706' : '#dce8f4';
        hctx.strokeStyle = '#0d141e';
        hctx.lineWidth = 0.5;
        hctx.beginPath();
        hctx.moveTo(1.75, -0.82);
        hctx.lineTo(innerR + 0.4, -0.52);
        hctx.lineTo(innerR + 0.4, 0.52);
        hctx.lineTo(1.75, 0.82);
        hctx.closePath();
        hctx.fill();
        hctx.stroke();
        hctx.restore();
    }

    // 3) 高光泽厚重拉丝不锈钢手轮外环
    hctx.beginPath();
    hctx.arc(0, 0, outerR, 0, TWO_PI);
    hctx.arc(0, 0, innerR, 0, TWO_PI, true);
    const rimGrad = hctx.createLinearGradient(-outerR, -outerR, outerR, outerR);
    rimGrad.addColorStop(0.00, '#ffffff');
    rimGrad.addColorStop(0.28, '#dce9f6');
    rimGrad.addColorStop(0.52, '#64798f');
    rimGrad.addColorStop(0.78, '#e6f1fb');
    rimGrad.addColorStop(1.00, '#4f6277');
    hctx.fillStyle = rimGrad;
    hctx.fill();

    hctx.strokeStyle = '#0b121c';
    hctx.lineWidth = 0.95;
    hctx.beginPath();
    hctx.arc(0, 0, outerR, 0, TWO_PI);
    hctx.stroke();

    hctx.strokeStyle = '#1e2c3b';
    hctx.lineWidth = 0.55;
    hctx.beginPath();
    hctx.arc(0, 0, innerR, 0, TWO_PI);
    hctx.stroke();

    // 6 处滚花防滑抓握凸节（0 号位高亮琥珀铜转动标志）
    for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * TWO_PI;
        const gx = Math.cos(ang) * (outerR - 0.85);
        const gy = Math.sin(ang) * (outerR - 0.85);
        hctx.fillStyle = (i === 0) ? '#f59e0b' : '#2c3948';
        hctx.strokeStyle = '#0c121a';
        hctx.lineWidth = 0.35;
        hctx.beginPath();
        hctx.arc(gx, gy, i === 0 ? 1.05 : 0.72, 0, TWO_PI);
        hctx.fill();
        hctx.stroke();
    }

    // 4) 中心锁紧螺杆轴毂 + 六角铜钢防松螺母
    hctx.fillStyle = '#202b38';
    hctx.strokeStyle = '#0a1018';
    hctx.lineWidth = 0.65;
    hctx.beginPath();
    hctx.arc(0, 0, 2.35, 0, TWO_PI);
    hctx.fill();
    hctx.stroke();

    hctx.fillStyle = '#c49848';
    hctx.strokeStyle = '#1a150e';
    hctx.lineWidth = 0.45;
    hctx.beginPath();
    for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TWO_PI;
        const hx = Math.cos(a) * 1.35;
        const hy = Math.sin(a) * 1.35;
        if (k === 0) hctx.moveTo(hx, hy); else hctx.lineTo(hx, hy);
    }
    hctx.closePath();
    hctx.fill();
    hctx.stroke();

    hctx.fillStyle = '#ffffff';
    hctx.beginPath();
    hctx.arc(-0.28, -0.28, 0.45, 0, TWO_PI);
    hctx.fill();

    hctx.restore();

    const lo = document.createElement('canvas');
    lo.width = logicalSz;
    lo.height = logicalSz;
    const lctx = lo.getContext('2d');
    lctx.imageSmoothingEnabled = true;
    lctx.imageSmoothingQuality = 'high';
    lctx.drawImage(hi, 0, 0, logicalSz, logicalSz);

    window[key] = { canvas: lo, half: logicalSz * 0.5 };
    return window[key];
}

// =========================================================================
// 3. 动态层：厚重亮面拉丝不锈钢装甲门扇（长 86.0 × 厚 14.0px）
//    - 全面移植潜艇区装甲门机械细节：EPDM 橡胶防撞密封翻边、压印重型加强筋、
//      四周铆钉/六角螺栓阵列、铆接 CR-01 铭牌、6 辐圆形手轮、机械连杆 + 4 点活动锁舌
//    - 中部 40.0 × 9.2px 厚重纯银色防弹玻璃（阶梯厚切面 + 螺栓压条固定）
// =========================================================================
function drawHeavyArmoredSlidingLeaf(ctx, S, state, leafTopY, slide) {
    const leafW = S.leafThickness;         // 14.0（整数对称 2499..2513）
    const leafH = S.leafLength;            // 86.0
    const leafX = S.cx - leafW * 0.5;      // 2499.0
    const leafBotY = leafTopY + leafH;
    const lockExtend = clamp01(state.lockExtend !== undefined ? state.lockExtend : 1);
    const wheelAng = state.wheelAngle || 0;

    const glassH = S.glassPaneLength;      // 40.0
    const glassW = S.glassPaneThickness;   // 9.2
    const glassY = leafTopY + 21.0;        // 北装甲板 21px | 纯银防弹玻璃 40px | 南装甲板 25px
    const glassX = S.cx - glassW * 0.5;    // 2501.4
    const sideArmorW = (leafW - glassW) * 0.5; // 2.4px 左右厚重不锈钢纵梁

    const wheelCy = glassY + glassH + 12.6; // 闭门 y = 1208.6，全开 y = 1138.6（仍在门洞口清晰可见）

    // 1) 厚重门扇对称接地暗影（镂空防弹玻璃视窗区，确保玻璃下方门槛与滑轨真实透出不被阴影压黑）
    ctx.fillStyle = 'rgba(4, 8, 14, 0.52)';
    ctx.beginPath();
    appendRoundRectSubpath(ctx, leafX - 0.75, leafTopY + 0.6, leafW + 1.5, leafH + 1.0, 2.2);
    appendRoundRectSubpath(ctx, glassX, glassY, glassW, glassH, 0.9);
    ctx.fill('evenodd');

    // 2) 动态活动锁舌（与手轮和偏心凸轮严格联动：锁死实打实咬合楔座与锁盒，解锁完全退入体腔）
    // 2A) 南端重型双主锁栓（Primary Deadbolts，锁死探出 3.4px 深插南侧钢盒，解锁完全缩回）
    const mainBoltOut = -1.8 + lockExtend * 5.2;
    if (mainBoltOut > -1.4) {
        const boltH = 4.6;
        const boltY = leafBotY + mainBoltOut - boltH;
        for (const bx of [S.cx - 4.1, S.cx + 1.5]) {
            ctx.fillStyle = '#5a6b7d';
            ctx.strokeStyle = '#0b1119';
            ctx.lineWidth = 0.6;
            ctx.fillRect(bx, boltY, 2.6, boltH);
            ctx.strokeRect(bx, boltY, 2.6, boltH);
            // 磨亮楔形锁头与退回刻度线
            ctx.fillStyle = '#eef5fc';
            ctx.fillRect(bx + 0.35, boltY + boltH - 1.35, 1.9, 1.0);
            ctx.fillStyle = '#1b2633';
            ctx.fillRect(bx + 0.4, boltY + 1.1, 1.8, 0.45);
        }
    }

    // 2B) 东西两侧 4 组活动压紧犬（Watertight Side Dogs，锁死探出 1.8px 紧咬围板楔座，解锁平齐缩回）
    const sideDogOut = -1.2 + lockExtend * 3.0;
    const dogYs = [leafTopY + 17.0, wheelCy];
    for (const dy of dogYs) {
        for (const xSign of [-1, 1]) {
            const dogLen = 3.2;
            const dogH = 3.4;
            const tipX = S.cx + xSign * (leafW * 0.5 + sideDogOut);
            const baseX = tipX - xSign * dogLen;
            const rx = Math.min(baseX, tipX);

            ctx.fillStyle = '#4e5f71';
            ctx.strokeStyle = '#0c121a';
            ctx.lineWidth = 0.55;
            ctx.fillRect(rx, dy - dogH * 0.5, dogLen, dogH);
            ctx.strokeRect(rx, dy - dogH * 0.5, dogLen, dogH);
            ctx.fillStyle = '#e6f1fa';
            const tipStripX = xSign > 0 ? (rx + dogLen - 1.0) : rx;
            ctx.fillRect(tipStripX, dy - dogH * 0.5 + 0.4, 1.0, dogH - 0.8);
        }
    }

    // 3) 门扇主体：高光泽亮面 304 拉丝不锈钢厚重装甲板（圆角重型船用轮廓）
    ctx.save();
    traceRoundRect(ctx, leafX, leafTopY, leafW, leafH, 2.2);
    ctx.clip();

    // 3A) 北装甲板 (21px) + 南装甲板 (25px) + 中段东西对称重型纵梁 (各 2.4px)
    fillBrushedSteelPlate(ctx, leafX, leafTopY, leafW, glassY - leafTopY, false, false);
    fillBrushedSteelPlate(ctx, leafX, glassY + glassH, leafW, leafBotY - (glassY + glassH), false, true);
    fillBrushedSteelPlate(ctx, leafX, glassY, sideArmorW, glassH, true, false);
    fillBrushedSteelPlate(ctx, glassX + glassW, glassY, sideArmorW, glassH, true, true);

    // 3B) 船用重型压印加强筋（Swaged Stiffening Ribs：深槽压痕 + 高光泽凸脊，强立体厚重感）
    const drawStampedRib = (ry) => {
        ctx.fillStyle = 'rgba(18, 28, 42, 0.58)';
        ctx.fillRect(leafX + 1.6, ry, leafW - 3.2, 1.8);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.fillRect(leafX + 1.8, ry - 0.65, leafW - 3.6, 0.72);
        ctx.fillStyle = 'rgba(30, 44, 62, 0.32)';
        ctx.fillRect(leafX + 1.8, ry + 1.8, leafW - 3.6, 0.4);
    };
    // 北侧装甲板加强筋（围护铭牌上下）
    drawStampedRib(leafTopY + 3.2);
    drawStampedRib(leafTopY + 17.6);
    // 南侧装甲板加强筋（围护手轮机构上下）
    drawStampedRib(glassY + glassH + 2.4);
    drawStampedRib(leafBotY - 3.6);

    // 左右厚甲板外沿纵向冲压加强折边亮棱（严格镜像对称）
    ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
    ctx.fillRect(leafX + 1.15, leafTopY + 1.4, 0.5, leafH - 2.8);
    ctx.fillRect(leafX + leafW - 1.65, leafTopY + 1.4, 0.5, leafH - 2.8);

    // 3C) 南段凹槽滑道 + 机械传动推拉连杆 + 活动黄铜曲柄衬套（行程显著提升至 2.4px，解锁动作清晰可见）
    const rodPull = (1 - lockExtend) * 2.4;
    // 连杆导向凹槽底影（衬托金属杆在槽内来回伸缩）
    ctx.fillStyle = 'rgba(9, 14, 22, 0.68)';
    ctx.fillRect(leafX + 1.2, wheelCy - 1.25, leafW - 2.4, 2.5);
    ctx.fillRect(S.cx - 3.75, wheelCy + 1.6, 1.9, leafBotY - wheelCy - 2.8);
    ctx.fillRect(S.cx + 1.85, wheelCy + 1.6, 1.9, leafBotY - wheelCy - 2.8);

    // 金属连杆本体
    ctx.strokeStyle = '#0f1620';
    ctx.lineWidth = 2.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(leafX + 1.2 + rodPull, wheelCy);
    ctx.lineTo(leafX + leafW - 1.2 - rodPull, wheelCy);
    ctx.moveTo(S.cx - 2.8, wheelCy + 1.8);
    ctx.lineTo(S.cx - 2.8, leafBotY - 1.2 - rodPull);
    ctx.moveTo(S.cx + 2.8, wheelCy + 1.8);
    ctx.lineTo(S.cx + 2.8, leafBotY - 1.2 - rodPull);
    ctx.stroke();

    ctx.strokeStyle = '#b9cde0';
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.moveTo(leafX + 1.4 + rodPull, wheelCy);
    ctx.lineTo(leafX + leafW - 1.4 - rodPull, wheelCy);
    ctx.moveTo(S.cx - 2.8, wheelCy + 1.8);
    ctx.lineTo(S.cx - 2.8, leafBotY - 1.4 - rodPull);
    ctx.moveTo(S.cx + 2.8, wheelCy + 1.8);
    ctx.lineTo(S.cx + 2.8, leafBotY - 1.4 - rodPull);
    ctx.stroke();

    // 左右活动滑块导套 + 黄铜关节衬套（随 rodPull 同步内收外推！）
    for (const sign of [-1, 1]) {
        const bx = S.cx + sign * (4.8 - rodPull * 0.65);
        ctx.fillStyle = '#253140';
        ctx.strokeStyle = '#0d141e';
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        ctx.arc(bx, wheelCy, 1.4, 0, TWO_PI);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#d4a34a';
        ctx.beginPath();
        ctx.arc(bx, wheelCy, 0.65, 0, TWO_PI);
        ctx.fill();
    }

    ctx.restore(); // end leaf hull clip

    // 4) 外圈 EPDM 黑色橡胶防撞密封翻边 + 外部重型轮廓线（直接承袭潜艇区水密门标志特征）
    ctx.strokeStyle = '#141a22';
    ctx.lineWidth = 1.15;
    traceRoundRect(ctx, leafX + 0.55, leafTopY + 0.55, leafW - 1.1, leafH - 1.1, 1.9);
    ctx.stroke();

    ctx.strokeStyle = '#0a0f17';
    ctx.lineWidth = 0.85;
    traceRoundRect(ctx, leafX, leafTopY, leafW, leafH, 2.2);
    ctx.stroke();

    // 5) 北侧装甲板：铆接编号铭牌（CR-01，暗黑蚀刻钢底 + 黄铜细框 + 四角铆钉，对标潜艇门 D-01/D-02）
    const plateW = 10.0;
    const plateH = 9.2;
    const plateX = S.cx - plateW * 0.5;
    const plateY = leafTopY + 6.4;
    ctx.fillStyle = '#1b2129';
    ctx.strokeStyle = '#a0875a';
    ctx.lineWidth = 0.65;
    traceRoundRect(ctx, plateX, plateY, plateW, plateH, 1.0);
    ctx.fill();
    ctx.stroke();
    // 铭牌四角微铆钉
    ctx.fillStyle = '#d4b882';
    for (const [rx, ry] of [[-3.9, -3.4], [3.9, -3.4], [-3.9, 3.4], [3.9, 3.4]]) {
        ctx.fillRect(S.cx + rx - 0.35, plateY + plateH * 0.5 + ry - 0.35, 0.7, 0.7);
    }
    ctx.save();
    ctx.font = 'bold 3.6px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#eef2f6';
    ctx.fillText('CR-01', S.cx, plateY + plateH * 0.5 + 0.2);
    ctx.restore();

    // 门扇四角及纵梁重型六角螺栓阵列
    for (const [bx, by] of [
        [leafX + 2.2, leafTopY + 2.2], [leafX + leafW - 2.2, leafTopY + 2.2],
        [leafX + 2.2, leafBotY - 2.4], [leafX + leafW - 2.2, leafBotY - 2.4],
    ]) {
        drawHexBolt(ctx, bx, by, 0.62);
    }

    // 6) 中部厚重纯银色防弹玻璃（40.0 × 9.2px，重型螺栓压条固定 + 明显厚玻璃切面感 + 滑动视差扫光）
    const clampPad = 1.15;
    const frameX = glassX - clampPad;
    const frameY = glassY - clampPad;
    const frameW = glassW + clampPad * 2; // 11.5px
    const frameH = glassH + clampPad * 2; // 42.3px

    // 6A) 厚重机加工枪灰钢压条固定框（Heavy Bolted Clamping Frame，镂空中间玻璃孔洞以便真透明透底）
    ctx.fillStyle = '#24303e';
    ctx.beginPath();
    appendRoundRectSubpath(ctx, frameX, frameY, frameW, frameH, 1.6);
    appendRoundRectSubpath(ctx, glassX, glassY, glassW, glassH, 0.9);
    ctx.fill('evenodd');

    ctx.strokeStyle = '#090f17';
    ctx.lineWidth = 0.7;
    traceRoundRect(ctx, frameX, frameY, frameW, frameH, 1.6);
    ctx.stroke();

    // 压条框外缘拉丝亮银倒角棱
    ctx.strokeStyle = 'rgba(226, 238, 248, 0.75)';
    ctx.lineWidth = 0.5;
    traceRoundRect(ctx, frameX + 0.5, frameY + 0.5, frameW - 1.0, frameH - 1.0, 1.3);
    ctx.stroke();

    // 6B) 厚重多层纯银色防弹玻璃本体（通道蓝银、主控室黄银之外的第三种中性纯银，真半透明透出下方门槛与滑轨）
    ctx.save();
    traceRoundRect(ctx, glassX, glassY, glassW, glassH, 0.9);
    ctx.clip();

    // 真半透明中性纯银玻璃主铺色 rgba(218, 224, 232, 0.38)（去除原不透明 #191e25 底衬）
    ctx.fillStyle = S.silverGlassRgba;
    ctx.fillRect(glassX, glassY, glassW, glassH);

    // 明显厚于通道玻璃的阶梯 45° 厚切面折射带（1.8px 宽强切面折射 + 切面内折深界线 + 中央 0.00 全通透透底）
    const thickGrad = ctx.createLinearGradient(glassX, 0, glassX + glassW, 0);
    thickGrad.addColorStop(0.00, 'rgba(255, 255, 255, 0.78)'); // 西切面强折光
    thickGrad.addColorStop(0.16, 'rgba(236, 240, 244, 0.36)');
    thickGrad.addColorStop(0.22, 'rgba(30, 35, 42, 0.38)');    // 西切面内折深线（厚玻璃立体感核心）
    thickGrad.addColorStop(0.32, 'rgba(218, 224, 230, 0.00)'); // 中央保持通透，透出下方真实地面与导轨
    thickGrad.addColorStop(0.68, 'rgba(218, 224, 230, 0.00)');
    thickGrad.addColorStop(0.78, 'rgba(30, 35, 42, 0.38)');    // 东切面内折深线
    thickGrad.addColorStop(0.84, 'rgba(236, 240, 244, 0.36)');
    thickGrad.addColorStop(1.00, 'rgba(255, 255, 255, 0.78)'); // 东切面强折光
    ctx.fillStyle = thickGrad;
    ctx.fillRect(glassX, glassY, glassW, glassH);

    // 上下两端厚玻璃 45° 切面折光与内折界线
    ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
    ctx.fillRect(glassX, glassY, glassW, 1.65);
    ctx.fillRect(glassX, glassY + glassH - 1.65, glassW, 1.65);
    ctx.fillStyle = 'rgba(26, 32, 40, 0.48)';
    ctx.fillRect(glassX + 1.4, glassY + 1.65, glassW - 2.8, 0.6);
    ctx.fillRect(glassX + 1.4, glassY + glassH - 2.25, glassW - 2.8, 0.6);

    // -38° 双层错位斜反光（随门扇滑移产生内外层不同步的厚玻璃视差扫光！）
    const parallaxMain = ((slide * 0.22) % 24) - 6.0;
    const parallaxGhost = ((slide * 0.38) % 24) - 4.0;
    ctx.save();
    ctx.translate(glassX + glassW * 0.5, glassY + glassH * 0.5);
    ctx.rotate(-38 * DEG2RAD);
    const mainRefl = ctx.createLinearGradient(-11 + parallaxMain, 0, 9 + parallaxMain, 0);
    mainRefl.addColorStop(0.00, 'rgba(255, 255, 255, 0)');
    mainRefl.addColorStop(0.36, 'rgba(246, 248, 250, 0.38)');
    mainRefl.addColorStop(0.58, 'rgba(255, 255, 255, 0.68)');
    mainRefl.addColorStop(1.00, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = mainRefl;
    ctx.fillRect(-11 + parallaxMain, -32, 20, 64);

    const ghostRefl = ctx.createLinearGradient(5.2 + parallaxGhost, 0, 9.4 + parallaxGhost, 0);
    ghostRefl.addColorStop(0.0, 'rgba(255, 255, 255, 0)');
    ghostRefl.addColorStop(0.5, 'rgba(244, 246, 250, 0.52)');
    ghostRefl.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = ghostRefl;
    ctx.fillRect(5.2 + parallaxGhost, -32, 4.2, 64);
    ctx.restore();

    // 双层厚玻璃切面内角线框
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.90)';
    ctx.lineWidth = 0.6;
    ctx.strokeRect(glassX + 0.55, glassY + 0.55, glassW - 1.1, glassH - 1.1);
    ctx.strokeStyle = 'rgba(26, 32, 40, 0.54)';
    ctx.lineWidth = 0.5;
    ctx.strokeRect(glassX + 1.8, glassY + 1.8, glassW - 3.6, glassH - 3.6);

    ctx.restore(); // end glass clip

    // 6C) 压条固定螺栓（共 14 颗不锈钢内六角螺栓：左右各 5 颗 + 上下各 2 颗）
    const boltYs = [glassY + 2.8, glassY + 11.4, glassY + 20.0, glassY + 28.6, glassY + 37.2];
    for (const by of boltYs) {
        drawHexBolt(ctx, glassX - 0.6, by, 0.52);
        drawHexBolt(ctx, glassX + glassW + 0.6, by, 0.52);
    }
    for (const by of [glassY - 0.6, glassY + glassH + 0.6]) {
        drawHexBolt(ctx, S.cx - 2.6, by, 0.52);
        drawHexBolt(ctx, S.cx + 2.6, by, 0.52);
    }

    // 7) 南侧重型铸钢法兰底座 + 旋转偏心凸轮盘 + 6 辐圆形闸门手轮
    ctx.fillStyle = '#202b38';
    ctx.strokeStyle = '#0a1018';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.arc(S.cx, wheelCy, 4.9, 0, TWO_PI);
    ctx.fill();
    ctx.stroke();

    // 随手轮同步旋转的偏心驱动凸轮盘（连杆驱动核心可视化）
    ctx.save();
    ctx.translate(S.cx, wheelCy);
    ctx.rotate(wheelAng * 0.5);
    ctx.fillStyle = '#4c5f73';
    ctx.strokeStyle = '#0e1620';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.ellipse(0.55, 0, 3.8, 3.1, 0, 0, TWO_PI);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#d4a34a';
    ctx.beginPath();
    ctx.arc(2.2, 0, 0.65, 0, TWO_PI);
    ctx.fill();
    ctx.restore();

    const wheelSp = getBrushedHandwheelSprite();
    ctx.save();
    ctx.translate(S.cx, wheelCy);
    ctx.rotate(wheelAng);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(wheelSp.canvas, -wheelSp.half, -wheelSp.half);
    ctx.restore();
}

// =========================================================================
// 4. 顶层：完整吃满蓝银→黄银玻璃缺口的南北重型装甲舱体
//    - 北侧收纳与液压驱动机箱：(2498.0, 1107.4) → (2514.0, 1092.1) → (2514.0, 1135.0) → (2498.0, 1135.0)
//      严密填满黄银玻璃切口高出的 15.3px 区域，内置重型液压驱动油缸、高压管路、螺栓法兰与检修板
//    - 南侧重型锁扣接收舱：(2498.0, 1221.0) → (2514.0, 1221.0) → (2514.0, 1245.7) → (2498.0, 1248.6)
//      严密填满蓝银/黄银南沿，内置双锁栓接收钢盒、地脚螺栓与带护罩三色状态灯（红锁死/橙解锁/蓝开启）
// =========================================================================
function drawFullGapArmoredBulkheads(ctx, S, state, lightInfo, nowSec) {
    const xL = S.x;                  // 2498.0（严密贴合蓝银通道玻璃压条）
    const xR = S.x + S.w;            // 2514.0（严密贴合黄银主控室玻璃切口压条）
    const w = S.w;                   // 16.0
    const openProg = clamp01(state.openProgress || 0);
    const lockExtend = clamp01(state.lockExtend !== undefined ? state.lockExtend : 1);
    const hydAct = clamp01(state.hydraulicActive || 0);
    const moveDir = state.moveDir || 0;
    const valveAngle = state.valveAngle || 0;
    const valveVent = clamp01(state.valveVentIntensity || 0);
    const latchFlash = clamp01(state.latchFlash || 0);

    // =====================================================================
    // 4A. 北侧重型装甲收纳与液压驱动机箱（完整四边形吃满 1092.1..1135.0 全缺口！）
    // =====================================================================
    const traceNorthQuad = (inset = 0) => {
        ctx.beginPath();
        ctx.moveTo(xL + inset, S.northWestY + inset * 0.8);
        ctx.lineTo(xR - inset, S.northEastY + inset * 1.4);
        ctx.lineTo(xR - inset, S.corYTop - inset);
        ctx.lineTo(xL + inset, S.corYTop - inset);
        ctx.closePath();
    };

    // 北侧舱体投影
    ctx.save();
    ctx.translate(0.7, 0.8);
    traceNorthQuad(0);
    ctx.fillStyle = 'rgba(5, 9, 15, 0.45)';
    ctx.fill();
    ctx.restore();

    // 填充高光泽亮面拉丝不锈钢厚重外壳（严格裁切于完整切口四边形内）
    ctx.save();
    traceNorthQuad(0);
    ctx.clip();

    fillBrushedSteelPlate(ctx, xL, S.northEastY, w, S.corYTop - S.northEastY, false, false);

    // 顶部斜切装甲厚法兰带（沿蓝玻璃外角 1107.4 → 黄玻璃外角 1092.1 打造厚重斜切加强边）
    ctx.strokeStyle = 'rgba(20, 32, 46, 0.65)';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(xL, S.northWestY + 1.8);
    ctx.lineTo(xR, S.northEastY + 1.8);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(xL + 0.5, S.northWestY + 0.6);
    ctx.lineTo(xR - 0.5, S.northEastY + 0.6);
    ctx.stroke();

    // 液压加压工作时的极轻微机械震颤（静止时严格为 0）
    const vibX = hydAct > 0.04 ? Math.sin(nowSec * 48.0) * 0.22 * hydAct : 0;
    const vibY = hydAct > 0.04 ? Math.cos(nowSec * 39.0) * 0.16 * hydAct : 0;

    // 重型液压直线驱动油缸壳体（内置纵向剖窗 + 随门扇精准伸缩的镀铬活塞块与驱动主杆）
    const cylX = xL + 4.4 + vibX;
    const cylY = 1106.0 + vibY;
    const cylW = 9.0;
    const cylH = 14.5;

    // 连接油缸底部与收纳舱门眉的镀铬主活塞杆（随 openProgress 实时向北回缩拉动门扇 / 向南推出）
    const rodCx = cylX + cylW * 0.5;
    const rodTopY = cylY + cylH - 1.0;
    const rodBotY = S.corYTop - 1.2;
    ctx.fillStyle = '#0e1622';
    ctx.fillRect(rodCx - 1.35, rodTopY, 2.7, rodBotY - rodTopY);
    const rodGrad = ctx.createLinearGradient(rodCx - 1.0, 0, rodCx + 1.0, 0);
    rodGrad.addColorStop(0.0, '#6a7f94');
    rodGrad.addColorStop(0.42, '#ffffff');
    rodGrad.addColorStop(1.0, '#5a6f84');
    ctx.fillStyle = rodGrad;
    ctx.fillRect(rodCx - 0.95, rodTopY, 1.9, rodBotY - rodTopY);

    // 活塞杆上随门扇行程同步上下滚动的暗钢行程刻度环（一眼看清主杆在拉门）
    ctx.save();
    ctx.beginPath();
    ctx.rect(rodCx - 0.95, rodTopY, 1.9, rodBotY - rodTopY);
    ctx.clip();
    const ringStep = 3.2;
    const ringShift = (-(openProg * S.slideTravel * 0.35) % ringStep + ringStep) % ringStep;
    ctx.fillStyle = 'rgba(20, 32, 46, 0.72)';
    for (let ry = rodTopY - ringStep + ringShift; ry < rodBotY + ringStep; ry += ringStep) {
        ctx.fillRect(rodCx - 0.95, ry, 1.9, 0.7);
    }
    ctx.restore();

    // 双道不锈钢液压硬管（油缸左右两侧 + 向上接东北角高压分配阀）
    ctx.strokeStyle = '#0e1622';
    ctx.lineWidth = 1.65;
    ctx.beginPath();
    ctx.moveTo(cylX + 1.4, cylY + cylH);
    ctx.lineTo(cylX + 1.4, S.corYTop - 3.2);
    ctx.moveTo(cylX + cylW - 1.4, cylY + cylH);
    ctx.lineTo(cylX + cylW - 1.4, S.corYTop - 3.2);
    ctx.moveTo(cylX + cylW - 1.8, cylY);
    ctx.lineTo(cylX + cylW - 1.8, 1099.5);
    ctx.stroke();

    ctx.strokeStyle = '#d2e2f2';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(cylX + 1.4, cylY + cylH);
    ctx.lineTo(cylX + 1.4, S.corYTop - 3.2);
    ctx.moveTo(cylX + cylW - 1.4, cylY + cylH);
    ctx.lineTo(cylX + cylW - 1.4, S.corYTop - 3.2);
    ctx.moveTo(cylX + cylW - 1.8, cylY);
    ctx.lineTo(cylX + cylW - 1.8, 1099.5);
    ctx.stroke();

    // 液压加压工作时沿油管流动的克制高压脉动流光（停机即灭）
    if (hydAct > 0.06) {
        const flowDir = moveDir < 0 ? 1 : -1;
        const pulseSpan = (S.corYTop - 3.2) - (cylY + cylH);
        const u1 = ((nowSec * 2.2 * flowDir) % 1 + 1) % 1;
        const u2 = ((u1 + 0.5) % 1);
        ctx.fillStyle = `rgba(251, 146, 60, ${(0.88 * hydAct).toFixed(2)})`;
        for (const u of [u1, u2]) {
            const py = (cylY + cylH) + u * pulseSpan;
            ctx.fillRect(cylX + 1.0, py - 0.8, 0.85, 1.6);
            ctx.fillRect(cylX + cylW - 1.85, py - 0.8, 0.85, 1.6);
        }
        const uTop = ((nowSec * 2.4 * flowDir) % 1 + 1) % 1;
        const pyTop = 1099.5 + uTop * (cylY - 1099.5);
        ctx.fillRect(cylX + cylW - 2.2, pyTop - 0.7, 0.85, 1.4);
    }

    // 液压油缸本体
    ctx.fillStyle = '#25313e';
    ctx.strokeStyle = '#0c131c';
    ctx.lineWidth = 0.75;
    traceRoundRect(ctx, cylX, cylY, cylW, cylH, 1.3);
    ctx.fill();
    ctx.stroke();

    // 油缸左侧亮钢高光脊 + 上下加强卡箍环
    ctx.fillStyle = '#5e7388';
    ctx.fillRect(cylX + 0.9, cylY + 1.2, 1.4, cylH - 2.4);
    ctx.fillStyle = '#dce8f4';
    ctx.fillRect(cylX + 1.1, cylY + 1.2, 0.55, cylH - 2.4);

    ctx.fillStyle = '#94a9be';
    ctx.fillRect(cylX - 0.4, cylY + 2.2, cylW + 0.8, 1.2);
    ctx.fillRect(cylX - 0.4, cylY + cylH - 3.4, cylW + 0.8, 1.2);

    // 油缸正面纵向剖窗行程槽（实时可见内部镀铬活塞滑块随门扇开关上下往复！）
    const slotX = cylX + 2.8;
    const slotY = cylY + 2.2;
    const slotW = 3.4;
    const slotH = cylH - 4.4; // 10.1px
    ctx.fillStyle = '#080e16';
    ctx.fillRect(slotX, slotY, slotW, slotH);
    ctx.strokeStyle = '#7f95ab';
    ctx.lineWidth = 0.45;
    ctx.strokeRect(slotX, slotY, slotW, slotH);

    // 槽内活塞滑块（闭门在槽底 y=slotY+slotH-3.4，开门拉升至槽顶 y=slotY+0.4）
    const pistonH = 3.2;
    const pistonTravel = slotH - pistonH - 0.6;
    const pistonY = (slotY + slotH - pistonH - 0.3) - openProg * pistonTravel;
    const pGrad = ctx.createLinearGradient(slotX + 0.4, 0, slotX + slotW - 0.4, 0);
    pGrad.addColorStop(0.0, '#7c92a8');
    pGrad.addColorStop(0.45, '#ffffff');
    pGrad.addColorStop(1.0, '#5c7288');
    ctx.fillStyle = pGrad;
    ctx.fillRect(slotX + 0.35, pistonY, slotW - 0.7, pistonH);
    // 活塞中心黄铜密封环
    ctx.fillStyle = '#d4a34a';
    ctx.fillRect(slotX + 0.35, pistonY + pistonH * 0.5 - 0.35, slotW - 0.7, 0.7);

    // 油缸右侧黄铜高压泄压阀塞（关门回压排气时微亮）
    const reliefX = cylX + cylW - 1.3;
    const reliefY = cylY + cylH * 0.5;
    ctx.fillStyle = valveVent > 0.05 ? '#f59e0b' : '#c49642';
    ctx.strokeStyle = '#18140d';
    ctx.lineWidth = 0.45;
    ctx.fillRect(reliefX - 0.9, reliefY - 1.1, 1.8, 2.2);
    ctx.strokeRect(reliefX - 0.9, reliefY - 1.1, 1.8, 2.2);

    // 东北高角液压分配阀座（带随液压流向旋转的黄铜 T 型阀芯 + 工作指示微灯）
    const valveBx = xR - 7.0;
    const valveBy = 1098.2;
    const valveCx = valveBx + 2.6;
    const valveCy = valveBy + 2.5;
    ctx.fillStyle = '#334252';
    ctx.strokeStyle = '#0d141e';
    ctx.lineWidth = 0.6;
    ctx.fillRect(valveBx, valveBy, 5.2, 5.0);
    ctx.strokeRect(valveBx, valveBy, 5.2, 5.0);

    // 旋转黄铜阀柄（待机水平，开门/关门加压时旋至 ±75°）
    ctx.save();
    ctx.translate(valveCx, valveCy);
    ctx.rotate(valveAngle);
    ctx.fillStyle = '#1a150e';
    ctx.fillRect(-2.1, -0.7, 4.2, 1.4);
    ctx.fillStyle = '#dfb056';
    ctx.fillRect(-1.85, -0.45, 3.7, 0.9);
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(0, 0, 0.72, 0, TWO_PI);
    ctx.fill();
    ctx.restore();

    // 阀块左下角微型压力指示点（加压橙亮 / 开启后绿亮 / 关闭待机红暗点）
    ctx.fillStyle = hydAct > 0.08 ? '#fb923c' : (openProg > 0.95 ? '#22c55e' : '#b91c1c');
    ctx.beginPath();
    ctx.arc(valveBx + 1.0, valveBy + 4.0, 0.55, 0, TWO_PI);
    ctx.fill();

    // 舱体左侧竖向加强筋与检修盖细缝
    ctx.fillStyle = 'rgba(18, 28, 42, 0.50)';
    ctx.fillRect(xL + 2.0, 1110.5, 1.4, 19.5);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.fillRect(xL + 1.5, 1110.5, 0.55, 19.5);

    // 下沿厚重装甲门眉压条 + 门扇滑入暗缝（EPDM 防尘刮条）
    ctx.fillStyle = '#253240';
    ctx.fillRect(xL, S.corYTop - 3.4, w, 2.2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.80)';
    ctx.fillRect(xL + 0.6, S.corYTop - 3.4, w - 1.2, 0.55);
    ctx.fillStyle = '#070b12';
    ctx.fillRect(xL + 0.6, S.corYTop - 1.2, w - 1.2, 1.2);

    ctx.restore(); // end north clip

    // 北侧外框高光内棱与重型轮廓收口
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.lineWidth = 0.55;
    traceNorthQuad(0.55);
    ctx.stroke();

    ctx.strokeStyle = '#0c131e';
    ctx.lineWidth = 0.85;
    traceNorthQuad(0);
    ctx.stroke();

    // 北侧外缘地脚法兰六角螺栓（沿斜顶与左右边框，强机械厚重感）
    for (const [bx, by] of [
        [xL + 2.0, S.northWestY + 2.4],
        [xL + 7.2, 1102.2],
        [xR - 2.0, S.northEastY + 3.6],
        [xL + 2.0, 1121.0],
        [xR - 2.0, 1114.0],
        [xR - 2.0, 1126.0],
        [xL + 2.2, S.corYTop - 2.3],
        [xR - 2.2, S.corYTop - 2.3],
    ]) {
        drawHexBolt(ctx, bx, by, 0.62);
    }

    // 北侧液压油缸黄铜泄压阀回压排气微雾（关门锁紧回压瞬间向东飘散，零 shadowBlur）
    if (valveVent > 0.02) {
        const vx0 = xL + 4.4 + 9.0 - 0.5;
        const vy0 = 1106.0 + 7.25;
        ctx.save();
        for (let k = 0; k < 3; k++) {
            const spread = (1 - valveVent) * 4.2 + 0.8 + k * 1.1;
            const px = vx0 + spread;
            const py = vy0 + Math.sin(nowSec * 5.0 + k * 1.9) * 1.0 - k * 0.35;
            const rad = 1.2 + (1 - valveVent) * 1.8 + k * 0.35;
            ctx.fillStyle = `rgba(218, 228, 238, ${(valveVent * (0.34 - k * 0.08)).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(px, py, rad, 0, TWO_PI);
            ctx.fill();
        }
        ctx.restore();
    }

    // =====================================================================
    // 4B. 南侧重型锁扣接收舱（完整四边形吃满 1221.0..1248.6/1245.7 全缺口！）
    // =====================================================================
    const traceSouthQuad = (inset = 0) => {
        ctx.beginPath();
        ctx.moveTo(xL + inset, S.corYBot + inset);
        ctx.lineTo(xR - inset, S.corYBot + inset);
        ctx.lineTo(xR - inset, S.southEastY - inset);
        ctx.lineTo(xL + inset, S.southWestY - inset);
        ctx.closePath();
    };

    ctx.save();
    ctx.translate(0.7, 0.8);
    traceSouthQuad(0);
    ctx.fillStyle = 'rgba(5, 9, 15, 0.45)';
    ctx.fill();
    ctx.restore();

    ctx.save();
    traceSouthQuad(0);
    ctx.clip();

    fillBrushedSteelPlate(ctx, xL, S.corYBot, w, S.southWestY - S.corYBot, false, true);

    // 顶部重型主锁栓接收钢盒（内置弹簧限位挡片：锁栓拔出时自动弹出复位，锁栓插入时顶回）
    ctx.fillStyle = '#222d3a';
    ctx.strokeStyle = '#0a1018';
    ctx.lineWidth = 0.65;
    ctx.fillRect(xL + 1.8, S.corYBot + 0.4, w - 3.6, 5.4);
    ctx.strokeRect(xL + 1.8, S.corYBot + 0.4, w - 3.6, 5.4);

    // 双主锁栓深咬合槽 + 内部活动弹簧拨片
    const boltInserted = (openProg < 0.04) ? lockExtend : 0;
    const pawlLift = (1 - boltInserted) * 1.4; // 锁栓拔出后银色弹簧挡片向前弹出复位
    for (const sx of [S.cx - 4.4, S.cx + 1.2]) {
        ctx.fillStyle = '#070b12';
        ctx.fillRect(sx, S.corYBot + 0.6, 3.2, 3.8);
        // 锁槽底部弹簧限位挡片
        ctx.fillStyle = boltInserted > 0.5 ? '#5b6d80' : '#b7cadc';
        ctx.fillRect(sx + 0.45, S.corYBot + 3.4 - pawlLift, 2.3, 0.85);
    }

    // 锁口撞击磨亮高光边（关门主锁栓落槽瞬间产生清脆金属咬合反光）
    ctx.fillStyle = latchFlash > 0.05
        ? `rgba(255, 255, 255, ${(0.82 + 0.18 * latchFlash).toFixed(2)})`
        : '#dce8f5';
    ctx.fillRect(xL + 2.2, S.corYBot + 0.6, w - 4.4, 0.75 + latchFlash * 0.45);

    // 中部压印横向加强筋与重型检修盖
    ctx.fillStyle = 'rgba(18, 28, 42, 0.52)';
    ctx.fillRect(xL + 2.0, S.corYBot + 18.8, w - 4.0, 1.8);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.fillRect(xL + 2.2, S.corYBot + 18.2, w - 4.4, 0.65);

    // 底部防撞厚底边折角
    ctx.strokeStyle = 'rgba(16, 26, 38, 0.60)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(xL, S.southWestY - 1.2);
    ctx.lineTo(xR, S.southEastY - 1.2);
    ctx.stroke();

    ctx.restore(); // end south clip

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.lineWidth = 0.55;
    traceSouthQuad(0.55);
    ctx.stroke();

    ctx.strokeStyle = '#0c131e';
    ctx.lineWidth = 0.85;
    traceSouthQuad(0);
    ctx.stroke();

    // 南侧地脚法兰六角螺栓（6 颗）
    for (const [bx, by] of [
        [xL + 2.2, S.corYBot + 8.0],
        [xR - 2.2, S.corYBot + 8.0],
        [xL + 2.2, S.corYBot + 15.6],
        [xR - 2.2, S.corYBot + 15.6],
        [xL + 2.4, S.southWestY - 2.6],
        [xR - 2.4, S.southEastY - 2.4],
    ]) {
        drawHexBolt(ctx, bx, by, 0.62);
    }

    // 重型装甲护罩三色状态指示灯（红锁死 / 橙解锁与动作 / 蓝开启，零 shadowBlur）
    const ledX = S.cx;
    const ledY = S.corYBot + 12.0;
    ctx.fillStyle = '#18222e';
    ctx.strokeStyle = '#dce8f5';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.arc(ledX, ledY, 3.0, 0, TWO_PI);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#091018';
    ctx.beginPath();
    ctx.arc(ledX, ledY, 2.2, 0, TWO_PI);
    ctx.fill();

    drawGlowSprite(ctx, lightInfo.sprite, ledX, ledY, 7.8, 7.8, lightInfo.glowAlpha);
    ctx.fillStyle = lightInfo.core;
    ctx.beginPath();
    ctx.arc(ledX, ledY, 1.75, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = lightInfo.coreHi;
    ctx.beginPath();
    ctx.arc(ledX - 0.35, ledY - 0.35, 0.65, 0, TWO_PI);
    ctx.fill();

    // 极细防护罩横向护栅（增强装甲灯工业感而不挡光）
    ctx.strokeStyle = 'rgba(20, 30, 42, 0.55)';
    ctx.lineWidth = 0.42;
    ctx.beginPath();
    ctx.moveTo(ledX - 2.4, ledY);
    ctx.lineTo(ledX + 2.4, ledY);
    ctx.stroke();
}

// =========================================================================
// 5. 密封泄压瞬间微弱气雾（直接承袭潜艇区水密装甲门：锁舌退尽、门扇刚启缝前一瞬沿密封缝逸出，零 shadowBlur）
// =========================================================================
function drawEntrySealDepressurizePuffs(ctx, S, ventIntensity, nowSec) {
    if (ventIntensity <= 0.02) return;
    ctx.save();
    const spots = [
        // 西侧密封缝向通道侧逸出
        { x: S.x + 0.6,       y: 1152.0, dx: -1, dy: 0 },
        { x: S.x + 0.6,       y: 1178.0, dx: -1, dy: 0 },
        { x: S.x + 0.6,       y: 1206.0, dx: -1, dy: 0 },
        // 东侧密封缝向主控室侧逸出
        { x: S.x + S.w - 0.6, y: 1152.0, dx: 1,  dy: 0 },
        { x: S.x + S.w - 0.6, y: 1178.0, dx: 1,  dy: 0 },
        { x: S.x + S.w - 0.6, y: 1206.0, dx: 1,  dy: 0 },
        // 南端主锁口微雾向下逸出
        { x: S.cx - 2.6,      y: S.corYBot, dx: -0.35, dy: 0.9 },
        { x: S.cx + 2.6,      y: S.corYBot, dx: 0.35,  dy: 0.9 },
    ];
    for (let i = 0; i < spots.length; i++) {
        const sp = spots[i];
        const spread = (1 - ventIntensity) * 5.2 + 1.0;
        const jitter = Math.sin(nowSec * 3.8 + i * 1.7) * 0.95;
        const px = sp.x + sp.dx * spread + (sp.dy !== 0 ? jitter : 0);
        const py = sp.y + sp.dy * spread + (sp.dx !== 0 ? jitter : 0);
        const rad = 1.6 + (1 - ventIntensity) * 2.8;
        ctx.fillStyle = `rgba(214, 226, 236, ${(ventIntensity * 0.36).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, TWO_PI);
        ctx.fill();
    }
    ctx.restore();
}

// =========================================================================
// 主绘制入口
// =========================================================================
function drawControlEntryArmoredDoor(ctx, prop) {
    const S = EAST_CONTROL_ENTRY_DOOR_SPEC;
    const openProg = clamp01(prop.openProgress || 0);
    const slide = openProg * S.slideTravel;

    const leafTopY = S.corYTop - slide;         // 闭合 1135.0 → 全开 1065.0（滑入北侧收纳舱）
    const leafBotY = leafTopY + S.leafLength;   // 闭合 1221.0 → 全开 1151.0（净通行 70.0px）

    const nowSec = ((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now()) * 0.001;
    const lightInfo = resolveTriStateLight(prop, nowSec);

    // 1) 重型门槛围板 + 压紧楔座 + 防滑踏板 + 嵌入式地面滑轨 + 轨内方向流动灯 + 滑靴 + 红虚线分界线
    drawHeavyThresholdAndTrack(ctx, S, prop, leafBotY, lightInfo, nowSec);

    // 2) 厚重亮面拉丝不锈钢装甲门扇（裁切在北侧收纳舱口 y >= 1134.0 至南沿，平滑滑入北侧玻璃后方绝不外凸）
    ctx.save();
    ctx.beginPath();
    ctx.rect(S.x - 2.5, S.corYTop - 1.0, S.w + 5.0, S.clearOpeningH + 7.5);
    ctx.clip();
    drawHeavyArmoredSlidingLeaf(ctx, S, prop, leafTopY, slide);
    ctx.restore();

    // 3) 100% 吃满蓝银→黄银玻璃缺口的北侧活动液压机箱 & 南侧弹簧锁扣端座
    drawFullGapArmoredBulkheads(ctx, S, prop, lightInfo, nowSec);

    // 4) 密封泄压瞬间气雾（锁舌退尽启缝瞬间沿密封缝逸出）
    drawEntrySealDepressurizePuffs(ctx, S, clamp01(prop.ventIntensity || 0), nowSec);
}

// =========================================================================
// 导出工厂：严格复用 engine.js heavy_auto_door 触发/碰撞/防弹/视线规则
// =========================================================================
export function getEastCorridorEntryArmoredDoorProp() {
    const S = EAST_CONTROL_ENTRY_DOOR_SPEC;

    return {
        id: 'l8_east_control_entry_armored_door',
        // 复用现有 heavy_auto_door 触发、碰撞、阻挡弹道与防夹机制，不另创触发系统
        type: 'heavy_auto_door',
        isControlEntryArmoredDoor: true,
        // 碰撞矩形严格对应入口门槽与净门洞 (x=2498..2514, y=1135..1221)
        x: S.x,
        y: S.corYTop,
        w: S.w,
        h: S.clearOpeningH,
        cx: S.cx,
        cy: S.cy,
        // 沿净门洞中线提供触发线段，复用 engine.js 标准 triggerDist = 80px 线段距离感应
        topX: S.cx,
        topY: S.corYTop,
        botX: S.cx,
        botY: S.corYBot,
        // 精确视口剔除包围盒（覆盖完整北切口 1092.1 至南沿 1248.6 及泄压微雾外沿）
        cullMinX: 2488,
        cullMaxX: 2524,
        cullMinY: 1086,
        cullMaxY: 1254,
        openProgress: 0,
        seqT: 0,
        _prevSeqT: 0,
        _prevLockExtend: 1,
        lockExtend: 1,
        wheelAngle: 0,
        ventIntensity: 0,
        valveVentIntensity: 0,
        hydraulicActive: 0,
        valveAngle: 0,
        moveDir: 0,
        latchFlash: 0,
        _lastUpdateMs: 0,
        noCollision: false,
        label: 'CONTROL ROOM ENTRY ARMORED DOOR',
        displayName: 'ARMORED SLIDING DOOR',
        hideLabel: true,

        // 由 engine.js heavy_auto_door 分支每帧驱动（传入 nearEntity、时间戳与 doorwayOccupied）
        updateDoorByTime: function(nearEntity, nowMs, doorwayOccupied) {
            const dt = this._lastUpdateMs > 0
                ? Math.min(0.05, Math.max(0, (nowMs - this._lastUpdateMs) * 0.001))
                : 0.016;
            this._lastUpdateMs = nowMs;
            this._prevSeqT = this.seqT;
            this._prevLockExtend = this.lockExtend;

            if (nearEntity) {
                this.seqT = Math.min(1.0, this.seqT + dt / S.openDurationSec);
            } else if (this.seqT > 0) {
                // 防夹保护：门已开可通行且角色正站在门洞内时暂缓关闭，离开后平稳滑回并锁紧
                if (doorwayOccupied && this.noCollision) {
                    const holdFloor = Math.min(this.seqT, S.safeHoldSeqT);
                    this.seqT = Math.max(holdFloor, this.seqT - dt / S.closeDurationSec);
                } else {
                    this.seqT = Math.max(0.0, this.seqT - dt / S.closeDurationSec);
                }
            }

            const t = this.seqT;
            const dSeq = t - this._prevSeqT;
            const isOpening = dSeq > 1e-6;
            const isClosing = dSeq < -1e-6;
            this.moveDir = isOpening ? 1 : (isClosing ? -1 : 0);

            // 1) 手轮与偏心凸轮转动：seqT ∈ [0, 0.36] 逆时针旋转 1.5 圈 (-3π) 解锁，闭门顺时针回锁
            const wheelT = clamp01(t / S.unlockEndT);
            const wheelEased = easeHeavyHydraulic(wheelT, 0.22, 0.26);
            this.wheelAngle = -Math.PI * 3.0 * wheelEased;

            // 2) 6 点活动锁具（4 侧压紧犬 + 2 南主锁栓）与连杆：seqT ∈ [0.10, 0.36] 随手轮后段退回/压紧
            const dogT = clamp01((t - S.dogsStartT) / (S.unlockEndT - S.dogsStartT));
            this.lockExtend = 1.0 - easeHeavyHydraulic(dogT, 0.22, 0.26);

            // 3) 密封泄压气雾：开门穿过 [0.30, 0.48]（锁舌刚退尽、门扇刚启缝瞬间）沿密封缝逸出
            if (isOpening && t >= S.ventStartT && t <= S.ventEndT) {
                const u = (t - S.ventStartT) / (S.ventEndT - S.ventStartT);
                this.ventIntensity = Math.sin(u * Math.PI);
            } else {
                this.ventIntensity = Math.max(0, this.ventIntensity - dt * 3.2);
            }

            // 4) 北侧液压油缸黄铜阀回压排气微雾：关门穿过 [0.12, 0.32] 锁栓压紧回压时喷出
            if (isClosing && t >= S.closeVentStartT && t <= S.closeVentEndT) {
                const u = (t - S.closeVentStartT) / (S.closeVentEndT - S.closeVentStartT);
                this.valveVentIntensity = Math.sin(u * Math.PI);
            } else {
                this.valveVentIntensity = Math.max(0, this.valveVentIntensity - dt * 3.4);
            }

            // 5) 重型装甲门扇滑开：seqT ∈ [0.36, 1.00] 按重型液压 C² 曲线向北滑入收纳舱
            const slideT = clamp01((t - S.unlockEndT) / (1.0 - S.unlockEndT));
            this.openProgress = easeHeavyHydraulic(slideT, 0.26, 0.30);

            // 6) 北侧液压机箱工作度、分配阀芯转角与南端锁栓落槽咬合闪光
            const isHydWorking = (isOpening || isClosing) && t > (S.unlockEndT - 0.04) && t < 0.995;
            const targetHyd = isHydWorking ? 1.0 : 0.0;
            this.hydraulicActive += (targetHyd - this.hydraulicActive) * Math.min(1, dt * 10.0);

            const targetValveAngle = isHydWorking
                ? (isOpening ? (75 * DEG2RAD) : (-75 * DEG2RAD))
                : 0;
            this.valveAngle += (targetValveAngle - this.valveAngle) * Math.min(1, dt * 9.0);

            // 关门主锁栓刚完全落槽时触发一次短促金属咬合闪光
            if (isClosing && this._prevLockExtend < 0.94 && this.lockExtend >= 0.94) {
                this.latchFlash = 1.0;
            } else {
                this.latchFlash = Math.max(0, this.latchFlash - dt * 4.5);
            }

            // 沿用现有 heavy_auto_door 碰撞/视线/弹道切换阈值 (> 0.4)
            this.noCollision = (this.openProgress > 0.4);
        },

        draw: function(ctx) {
            drawControlEntryArmoredDoor(ctx, this);
        },
    };
}
