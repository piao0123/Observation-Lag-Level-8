// =========================================================================
// Level 8 东侧房间 · 弹药装载小车模块（样板车：战斧 BGM-109 三联装小车）
// 架构：
//   - 与俄亥俄级 SSGN 干船坞、固定设施及装填吊臂共用同一局部坐标系 (2140.1, 496.3, +0.66524 rad)
//   - 统一导出 BGM-109 战斧完整弹体绘制定义 (TOMAHAWK_FULL_SPEC / drawTomahawkMissileFull)，
//     供后续吊臂联动吊运与其余小车直接复用，绝不发明第二种战斧。
//   - 车架按未来可动/拆件需求分层（接地影 / 车轮与前轮转向拉杆 / 轮挡 / 牵引杆 / 开放式型钢车架 /
//     承力吊耳 / 侧挂附件 / 鞍座立柱与独立固定带），便于日后联动无需重画。
//   - 2x 超采样一次下采样至 1:1 逻辑缓存 + 极轻动态层（仅接线盒单颗克制待机灯）、视口剔除、全链路 shadowBlur = 0。
//   - 实体碰撞：type='solid' 旋转矩形 points 紧贴车架+轮组实际占地 (116×40px)，挡玩家、挡敌人、按现有道具规矩挡子弹。
// =========================================================================

import { TOMAHAWK_SPEC, getDrydockWaterState, getSubGlowSprite } from './level7_test_submarine.js';
import { getEastDockSyncTraverseState } from './level7_test_cranes.js';

const MODULE_START_MS = Date.now();
const DEFAULT_ORIGIN_X = 2140.1;
const DEFAULT_ORIGIN_Y = 496.3;
const DEFAULT_ANGLE = Math.atan2(1206.3 - 496.3, 3045.1 - 2140.1);
const OBLIQUE_K = 0.28; // 与潜艇及吊臂一致的 ~16° 轻微斜俯视高程抬升系数

// 统一战斧巡航导弹完整弹体口径（实弹 6.25m × 0.52m，长径比严格 12:1）
export const TOMAHAWK_FULL_SPEC = {
    model: 'BGM-109',
    length: 108.0,       // 含 Mk 106 固体助推器总长 108px
    diameter: 9.0,       // 主弹体直径 9.0px（长径比严格 108 / 9 = 12.0 : 1）
    boosterDiameter: 9.8,// 尾部助推器段略粗台阶直径
    noseLen: 11.0,       // 钝圆卵形/半球头锥段
    boosterLen: 12.5,    // 尾部短粗固体助推器段（~11.6%，对照实弹 0.69/6.25）
    variants: TOMAHAWK_SPEC.variants,
};

// 样板战斧小车实测停放参数（倒品字上排右上红框位，等比缩放 scale=0.60，正对装填吊臂作业线 s=453.5）
export const TOMAHAWK_TROLLEY_POSE = {
    scale: 0.60,         // 全车统一等比例缩放系数（车架/3枚战斧/鞍座固定带/轮组/转向/牵引杆/吊耳/附件/标记/碰撞体同走此系数）
    centerS: 453.5,      // 精确对准装填吊臂空吊钩作业线 hookS=453.5（右上红框中心）
    centerD: 199.0,      // 倒品字上排中心线 d=199.0（北侧净空充裕，下排留足三叉戟与行距）
    frameLen: 114.0,     // 基准开放式矩形钢架长 114px -> 等比缩放后 68.40px (长宽比 3.1667 不变)
    frameWid: 36.0,      // 基准开放式矩形钢架宽 36px  -> 等比缩放后 21.60px
    collisionLen: 116.0, // 基准实体碰撞长 116px       -> 等比缩放后 69.60px (长宽比 2.9000 不变)
    collisionWid: 40.0,  // 基准实体碰撞宽 40px        -> 等比缩放后 24.00px
    wheelBaseHalf: 36.0, // 基准半轴距 36px            -> 等比缩放后 21.60px
    trackHalf: 17.8,     // 基准半轮距 17.8px          -> 等比缩放后 10.68px
    lugOffsetX: 46.0,    // 基准四角承力吊耳 X (±46.0) -> 等比缩放后 ±27.60px
    lugOffsetY: 18.4,    // 基准四角承力吊耳 Y (±18.4) -> 等比缩放后 ±11.04px
    towBarLen: 15.0,     // 基准车头放下牵引杆长 15px  -> 等比缩放后 9.00px (尖端 s=496.70)
};

// 统一 Mk 48 ADCAP 重型鱼雷完整雷体口径（21 英寸级，实弹 5.79m × 0.533m，与战斧 10.37px/m 严格同比例）
export const MK48_TORPEDO_SPEC = {
    model: 'MK-48 ADCAP',
    length: 60.0,        // 5.79m × 10.368 ≈ 60.0px
    diameter: 5.55,      // 0.533m × 10.368 ≈ 5.53px (长径比 10.81 : 1)
};

// 统一 Mk 54 轻型鱼雷完整雷体口径（12.75 英寸级，实弹 2.715m × 0.324m，鱼雷车与三叉戟车侧架共用同一绘制定义）
export const MK54_TORPEDO_SPEC = {
    model: 'MK-54',
    length: 28.2,        // 2.715m × 10.368 ≈ 28.15px
    diameter: 3.40,      // 0.324m × 10.368 ≈ 3.36px (长径比 8.29 : 1)
};

// 统一三叉戟 II D5 潜射弹道导弹完整弹体口径（实弹 13.41m × 2.11m，严格实弹长径比 6.353 : 1，仅车上彩蛋）
export const TRIDENT_D5_SPEC = {
    model: 'UGM-133 D5',
    length: 108.0,       // 1.67× 战斧长度，严格落于 116px 重型运输架内不溢出
    diameter: 17.0,      // 3.15× 战斧直径、5.0× Mk 54 直径（108 / 17 = 6.353 ≈ 实弹 6.355）
};

// 鱼雷小车实测停放参数（严格承接原左上占位：center=(364,199), 68×23px, s=330..398, d=187.5..210.5）
export const TORPEDO_TROLLEY_POSE = {
    centerS: 364.0,      // 与战斧碰撞左缘 s=418.7 留 20.7px 中间绿空档，西侧留 54px 西绿空档
    centerD: 199.0,      // 与战斧小车同处倒品字上排中心线 d=199.0
    frameLen: 68.0,      // 开放式矩形钢架长 68px (s=330.0..398.0)
    frameWid: 23.0,      // 开放式矩形钢架宽 23px (d=187.5..210.5)
    wheelBaseHalf: 22.0, // 前后轴距 44px
    trackHalf: 11.2,     // 左右轮距 22.4px
    lugOffsetX: 27.5,    // 四角承力吊耳 X (±27.5)
    lugOffsetY: 11.7,    // 四角承力吊耳 Y (±11.7)
};

// 三叉戟重型小车实测停放与联动行进参数（全程严格落于小车区黄线框 xL=280.5..xR=519.5, yT=178.0..yB=254.0 内）
// 初始位置：小车区左侧 startCenterS=342.0（车尾 s=284.0 严守 xL=280.5 内侧 3.5px，牵引杆尖 s=408.5）
// 目标位置：原停放位 destCenterS=390.0（丝毫不差，车架 s=332.0..448.0，牵引杆尖 s=456.5）
export const TRIDENT_TROLLEY_POSE = {
    startCenterS: 342.0, // 初始位置：小车区下排左侧（全车含牵引杆与负载 100% 严守黄线框内）
    destCenterS: 390.0,  // 目标位置：与原停放位 100% 一致（去程向右 +48.0px，回程向左 -48.0px）
    centerS: 390.0,      // 兼容旧引用（目标停放位中心）
    centerD: 236.0,      // 与上排战斧/鱼雷间留 11.5px 行距，南轮胎缘 d=251.35 严守 yB=254.0 内
    frameLen: 116.0,     // 加强型重型钢架长 116px
    frameWid: 27.0,      // 加强型重型钢架宽 27px
    wheelBaseHalf: 39.0, // 重型车前后轴距 78px
    trackHalf: 13.3,     // 重型车左右轮距 26.6px
    lugOffsetX: 48.0,    // 四角重型承力吊耳 X (±48.0)
    lugOffsetY: 13.8,    // 四角重型承力吊耳 Y (±13.8)
    towBarLen: 8.5,      // 重型车头放下态短 A 字牵引杆伸出 8.5px
};

// 同族工业灰/铁锈红涂装（直接取自同区吊臂、龙门架与船用装甲门）
const CHASSIS_PALETTE = {
    rustHi: '#9a4830',
    rustLit: '#863923',
    rustMid: '#72301e',
    rustDark: '#592416',
    rustDeep: '#3f190f',
    steelHi: '#6b7682',
    steelLit: '#525c67',
    steelMid: '#3d4650',
    steelDark: '#2b323a',
    steelDeep: '#1a1f25',
    outline: '#121519',
    rubber: '#181c20',
    rubberHi: '#2a3037',
    strap: '#1f2520',
    strapEdge: '#39423a',
    ochre: '#b4872c',
};

function trolleyHash(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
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

function shadowShift(z) {
    return { ds: z * 0.45, dd: z * 0.72 };
}

// =========================================================================
// 一、统一可复用 BGM-109 战斧巡航导弹完整弹体（运输/装载折叠态，绝不展开机翼与尾翼）
//     坐标系：局部中心 (0, 0)，+x 指向弹头方向，-x 指向尾部助推器喷口，+y 朝西南近侧（阴影侧）
// =========================================================================
export function drawTomahawkMissileFull(ctx, opts) {
    const cx = (opts && opts.cx) || 0;
    const cy = (opts && opts.cy) || 0;
    const scale = (opts && opts.scale !== undefined) ? opts.scale : 1.0;
    const L = ((opts && opts.length) || TOMAHAWK_FULL_SPEC.length) * scale;
    const D = ((opts && opts.diameter) || TOMAHAWK_FULL_SPEC.diameter) * scale;
    const angle = (opts && opts.angle) || 0;
    const vIdx = (opts && opts.variantIndex !== undefined)
        ? (opts.variantIndex % TOMAHAWK_FULL_SPEC.variants.length)
        : 0;
    const pal = TOMAHAWK_FULL_SPEC.variants[vIdx];
    const seed = (opts && opts.seed) || (vIdx * 37 + 11);

    const sx = L / 108.0;
    const sy = D / 9.0;
    const R = 4.5;         // 基准半径 4.5 -> 直径 9.0，长 108 -> 严格 12:1
    const Rb = 4.9;        // 助推器段略粗半径（形成真实台阶差）
    const Raft = 4.15;     // 后弹体尾段微收细半径

    ctx.save();
    ctx.translate(cx, cy);
    if (angle) ctx.rotate(angle);
    ctx.scale(sx, sy);

    // --- 0) 极细本体局部下缘自投影（增强多枚叠放时的分离立体感） ---
    if (opts && opts.castShadow) {
        const sh = opts.castShadow;
        ctx.save();
        ctx.fillStyle = `rgba(6, 9, 13, ${sh.alpha || 0.42})`;
        ctx.beginPath();
        ctx.ellipse(sh.dx || 2.5, sh.dy || 4.0, 52.5, R * 0.96, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    // --- 1) 尾部固体助推器段 (x: -54.0 .. -41.5)：略粗圆柱段 + 末段收敛喷口深色凹陷与同心环（无火焰） ---
    // 1A. 助推器收敛喷口外壁 (-54.0 .. -50.6)
    const nozGrad = ctx.createLinearGradient(0, -4.4, 0, 4.4);
    nozGrad.addColorStop(0.0, '#5a6470');
    nozGrad.addColorStop(0.45, '#3b434d');
    nozGrad.addColorStop(1.0, '#1c2128');
    ctx.fillStyle = nozGrad;
    ctx.strokeStyle = '#101418';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(-50.6, -Rb * 0.96);
    ctx.lineTo(-53.6, -3.55);
    ctx.lineTo(-53.6, 3.55);
    ctx.lineTo(-50.6, Rb * 0.96);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 1B. 喷口末端深色凹陷与同心环（轻微斜视角可见凹陷唇缘与内喉同心环，绝不画火焰）
    ctx.fillStyle = '#0d1115';
    ctx.strokeStyle = '#4f5a66';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.ellipse(-53.7, 0, 1.35, 3.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // 喷口内同心金属收敛环 1 & 2
    ctx.strokeStyle = 'rgba(136, 150, 166, 0.55)';
    ctx.lineWidth = 0.45;
    ctx.beginPath();
    ctx.ellipse(-53.55, 0, 0.88, 2.45, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(72, 84, 96, 0.75)';
    ctx.lineWidth = 0.45;
    ctx.beginPath();
    ctx.ellipse(-53.45, 0, 0.46, 1.35, 0, 0, Math.PI * 2);
    ctx.stroke();

    // 1C. 助推器圆柱主壳体 (-50.6 .. -41.5，较弹体深一档灰钢质感，突出直径差)
    const boostGrad = ctx.createLinearGradient(0, -Rb, 0, Rb);
    boostGrad.addColorStop(0.00, '#788491');
    boostGrad.addColorStop(0.28, '#95a1ad');
    boostGrad.addColorStop(0.62, '#5c6672');
    boostGrad.addColorStop(1.00, '#313942');
    ctx.fillStyle = boostGrad;
    ctx.strokeStyle = '#12161c';
    ctx.lineWidth = 0.75;
    traceRoundRect(ctx, -50.8, -Rb, 9.4, Rb * 2, 0.8);
    ctx.fill();
    ctx.stroke();

    // 助推器壳体环向加强带与微铆接缝
    ctx.strokeStyle = 'rgba(20, 25, 32, 0.65)';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(-47.2, -Rb + 0.4); ctx.lineTo(-47.2, Rb - 0.4);
    ctx.stroke();
    ctx.fillStyle = 'rgba(164, 124, 48, 0.58)'; // 克制助推器推进剂暗黄标识细环
    ctx.fillRect(-45.2, -Rb + 0.5, 1.3, Rb * 2 - 1.0);

    // --- 2) 主弹体圆柱+微收细后段连续外壳 (x: -41.5 .. +43.0，浅灰带真实圆柱明暗渐变) ---
    const bodyGrad = ctx.createLinearGradient(0, -R, 0, R);
    bodyGrad.addColorStop(0.00, pal.bodyMid);
    bodyGrad.addColorStop(0.24, pal.noseMid);    // 受光上棱浅灰高光带
    bodyGrad.addColorStop(0.56, pal.bodyLit);    // 浅灰主面
    bodyGrad.addColorStop(0.84, pal.bodyShadow); // 背光暗面
    bodyGrad.addColorStop(1.00, '#363f48');      // 底缘深阴影

    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = '#141a21';
    ctx.lineWidth = 0.78;
    ctx.beginPath();
    ctx.moveTo(-41.5, -Raft);
    ctx.lineTo(-32.5, -Raft - 0.15);
    ctx.lineTo(-14.0, -R);
    ctx.lineTo(43.0, -R);
    ctx.lineTo(43.0, R);
    ctx.lineTo(-14.0, R);
    ctx.lineTo(-32.5, Raft + 0.15);
    ctx.lineTo(-41.5, Raft);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 助推器与弹体之间的深色台阶分界环与锁紧卡箍 (-42.2 .. -40.6)
    ctx.fillStyle = pal.band;
    ctx.strokeStyle = '#0e1217';
    ctx.lineWidth = 0.55;
    ctx.fillRect(-42.1, -Rb - 0.15, 1.8, (Rb + 0.15) * 2);
    ctx.strokeRect(-42.1, -Rb - 0.15, 1.8, (Rb + 0.15) * 2);
    ctx.fillStyle = '#8b97a4';
    ctx.fillRect(-41.6, -2.5, 0.8, 1.1);
    ctx.fillRect(-41.6, 1.4, 0.8, 1.1);

    // 弹体上部柔和纵贯受光棱（增强圆柱体块感，绝不纯平色）
    ctx.fillStyle = 'rgba(232, 238, 244, 0.22)';
    ctx.fillRect(-31.0, -R * 0.62, 72.5, 1.35);

    // --- 3) 尾段：十字折叠尾翼收拢状态 (x: -40.2 .. -31.8，四片尾翼紧贴弹体，绝不展开成风车) ---
    // 十字尾翼根部致动环 (-40.2 .. -38.4)
    ctx.fillStyle = '#38414b';
    ctx.strokeStyle = '#12161c';
    ctx.lineWidth = 0.55;
    ctx.fillRect(-40.2, -Raft - 0.1, 1.9, (Raft + 0.1) * 2);
    ctx.strokeRect(-40.2, -Raft - 0.1, 1.9, (Raft + 0.1) * 2);

    // 3A. 左侧 (-y / NE) 收拢尾翼：紧贴弹体北侧外壁的窄长折翼轮廓
    ctx.fillStyle = '#6c7783';
    ctx.strokeStyle = '#14191f';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.moveTo(-39.6, -Raft);
    ctx.lineTo(-32.2, -Raft - 0.15);
    ctx.lineTo(-32.8, -Raft - 0.95);
    ctx.lineTo(-39.0, -Raft - 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 3B. 右侧 (+y / SW) 收拢尾翼：紧贴弹体南侧外壁的窄长折翼轮廓
    ctx.fillStyle = '#47515c';
    ctx.beginPath();
    ctx.moveTo(-39.6, Raft);
    ctx.lineTo(-32.2, Raft + 0.15);
    ctx.lineTo(-32.8, Raft + 0.95);
    ctx.lineTo(-39.0, Raft + 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 3C. 上方背脊收拢尾翼（十字顶片贴于弹背，带细窄侧影与根部转轴凸耳）
    ctx.fillStyle = 'rgba(14, 18, 24, 0.42)';
    ctx.fillRect(-39.3, 0.35, 7.6, 0.95);
    ctx.fillStyle = '#8b96a3';
    ctx.strokeStyle = '#1a2129';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(-39.6, -0.55);
    ctx.lineTo(-32.0, -0.45);
    ctx.lineTo(-31.6, 0.45);
    ctx.lineTo(-39.6, 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // 十字根部 4 处铰接凸台点（清晰读出十字四片布局）
    ctx.fillStyle = '#242b33';
    ctx.fillRect(-39.7, -0.65, 1.3, 1.3);
    ctx.fillRect(-39.7, -Raft - 0.55, 1.2, 0.9);
    ctx.fillRect(-39.7, Raft - 0.35, 1.2, 0.9);

    // --- 4) 后弹体：进气口盖板（位于弹体下方靠后，运输态收起/齐平盖板轮廓，绝不张开大口子） ---
    // 后弹体分段环缝
    ctx.strokeStyle = 'rgba(20, 26, 33, 0.52)';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.moveTo(-31.5, -Raft - 0.1); ctx.lineTo(-31.5, Raft + 0.1);
    ctx.moveTo(-13.8, -R + 0.2); ctx.lineTo(-13.8, R - 0.2);
    ctx.stroke();

    // 腹侧进气口收起盖板（位于中段翼槽后方、后鞍座前方 x=-23.8..-14.0，贴体齐平轮廓+暗色细缝，绝不张开大口子）
    ctx.fillStyle = '#535e69';
    ctx.strokeStyle = '#1b222a';
    ctx.lineWidth = 0.55;
    traceRoundRect(ctx, -23.8, 1.65, 9.8, 2.35, 0.55);
    ctx.fill();
    ctx.stroke();
    // 盖板前缘收拢进气细缝与微铰链扣（表现"收起盖板"而非张开大进气道）
    ctx.fillStyle = '#151a20';
    ctx.fillRect(-15.1, 1.95, 1.05, 1.75);
    ctx.strokeStyle = 'rgba(186, 198, 210, 0.34)';
    ctx.lineWidth = 0.4;
    ctx.beginPath();
    ctx.moveTo(-23.2, 2.05); ctx.lineTo(-15.3, 2.05);
    ctx.stroke();

    // --- 5) 中段折叠翼：运输态直翼折叠收进弹体两侧翼槽内 (x: -11.8 .. +11.6，绝不展开) ---
    // 5A. 两侧纵长翼槽外框（深色凹槽边界）+ 槽内收拢直翼边缘线 + 前端折翼枢轴整流罩
    [-1, 1].forEach((sideSign) => {
        const slotY = sideSign < 0 ? (-R + 0.35) : (R - 2.05);
        const slotH = 1.70;
        // 翼槽暗凹底
        ctx.fillStyle = '#1c232b';
        ctx.fillRect(-11.4, slotY, 22.8, slotH);
        // 折叠收拢在槽内的直翼边缘面板（微亮于凹槽底，一眼看出收着一对直翼）
        ctx.fillStyle = sideSign < 0 ? '#a8b3be' : '#737f8c';
        ctx.fillRect(-10.8, slotY + (sideSign < 0 ? 0.35 : 0.28), 21.4, 1.02);
        // 翼片内缘深色间隙缝
        ctx.strokeStyle = '#11161c';
        ctx.lineWidth = 0.45;
        ctx.beginPath();
        ctx.moveTo(-11.2, slotY + (sideSign < 0 ? slotH : 0));
        ctx.lineTo(11.2, slotY + (sideSign < 0 ? slotH : 0));
        ctx.stroke();
        // 翼根前端折翼枢轴微整流凸台 (x ≈ +8.8)
        ctx.fillStyle = '#47525d';
        ctx.fillRect(7.8, slotY + 0.15, 3.0, slotH - 0.3);
    });
    // 中段翼槽上方中央背脊加强蒙皮线与双吊挂接口微孔（供未来吊装对位）
    ctx.strokeStyle = 'rgba(24, 30, 38, 0.42)';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(-11.4, -1.65); ctx.lineTo(11.4, -1.65);
    ctx.moveTo(-11.4, 1.65); ctx.lineTo(11.4, 1.65);
    ctx.stroke();
    ctx.fillStyle = '#232a32';
    ctx.fillRect(-15.5, -0.65, 1.4, 1.3);
    ctx.fillRect(15.5, -0.65, 1.4, 1.3);

    // --- 6) 前弹体：圆柱段、分段线、检修口盖与克制深色标记 (x: +12.0 .. +42.2) ---
    // 分段环缝（每枚略微错开检修口位置，避免三枚像素级复制粘贴）
    const hatchOff = (vIdx - 1) * 1.4;
    ctx.strokeStyle = 'rgba(20, 26, 33, 0.56)';
    ctx.lineWidth = 0.58;
    ctx.beginPath();
    ctx.moveTo(12.2, -R + 0.2); ctx.lineTo(12.2, R - 0.2);
    ctx.moveTo(23.5, -R + 0.2); ctx.lineTo(23.5, R - 0.2);
    ctx.moveTo(33.2, -R + 0.2); ctx.lineTo(33.2, R - 0.2);
    ctx.stroke();

    // 两处矩形检修口盖（错开前固定带位置，细微阴影边框 + 微锁扣）
    [16.2 + hatchOff * 0.6, 32.4 - hatchOff * 0.5].forEach((hx, hi) => {
        const hy = hi === 0 ? -2.1 : 1.0;
        ctx.fillStyle = 'rgba(34, 42, 50, 0.22)';
        ctx.strokeStyle = 'rgba(20, 26, 34, 0.55)';
        ctx.lineWidth = 0.45;
        ctx.fillRect(hx - 2.3, hy - 1.05, 4.6, 2.1);
        ctx.strokeRect(hx - 2.3, hy - 1.05, 4.6, 2.1);
    });

    // 克制的前段战术环带（暗黄实弹标识细环 + 深灰窄带，仅 1~2 处）
    ctx.fillStyle = 'rgba(176, 134, 42, 0.72)';
    ctx.fillRect(37.4, -R + 0.35, 1.65, (R - 0.35) * 2);
    ctx.fillStyle = 'rgba(30, 38, 46, 0.65)';
    ctx.fillRect(19.6 + hatchOff * 0.4, -R + 0.4, 1.05, (R - 0.4) * 2);

    // 极小号深色弹体型号微标（BGM-109，避开前固定带，克制不花哨）
    ctx.font = 'bold 2.6px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(28, 35, 43, 0.72)';
    ctx.fillText('BGM-109', 31.8 + hatchOff * 0.3, -2.15);

    // --- 7) 弹头：圆钝的半球/卵形头锥 + 与弹体之间的深色分界环带 (x: +41.8 .. +54.0) ---
    // 7A. 深色分界环带
    ctx.fillStyle = pal.band;
    ctx.fillRect(41.8, -R - 0.05, 1.85, (R + 0.05) * 2);

    // 7B. 圆钝卵形/半球头锥（严禁尖锥、严禁玻璃罩）
    const noseGrad = ctx.createLinearGradient(43.2, -R, 43.2, R);
    noseGrad.addColorStop(0.00, pal.noseMid);
    noseGrad.addColorStop(0.24, pal.noseHi);     // 受光面浅灰高光
    noseGrad.addColorStop(0.58, pal.noseMid);    // 头锥浅灰主面
    noseGrad.addColorStop(1.00, pal.noseShadow); // 背光暗面

    ctx.fillStyle = noseGrad;
    ctx.strokeStyle = '#141a21';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(43.5, -R);
    ctx.bezierCurveTo(48.8, -R, 53.9, -R * 0.62, 54.0, 0);
    ctx.bezierCurveTo(53.9, R * 0.62, 48.8, R, 43.5, R);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 头锥受光面细微亮带（强化圆润立体感）
    ctx.fillStyle = 'rgba(244, 248, 252, 0.30)';
    ctx.beginPath();
    ctx.ellipse(47.6, -1.7, 3.6, 0.95, 0.14, 0, Math.PI * 2);
    ctx.fill();

    // 极轻使用痕迹微擦点（让三枚在细看时有真实服役质感差异）
    ctx.fillStyle = 'rgba(26, 32, 40, 0.16)';
    for (let k = 0; k < 3; k++) {
        const mx = -24 + trolleyHash(seed + k * 9.1) * 58;
        const my = (trolleyHash(seed + k * 15.7) - 0.5) * 6.0;
        ctx.fillRect(mx, my, 2.2, 0.7);
    }

    ctx.restore();
}

// =========================================================================
// 二、弹药运输小车分件绘制（同系列车架语言，后续鱼雷车/三叉戟车直接沿用）
//     局部坐标系：以小车中心 (centerS, centerD) 为原点，+x=+s(东南车头)，+y=+d(西南侧)
// =========================================================================

// 2A. 整车落地阴影与轮胎接触阴影（零悬空、零 shadowBlur）
function drawTrolleyGroundShadow(ctx, pose) {
    const hw = pose.frameLen * 0.5; // 57
    const hh = pose.frameWid * 0.5; // 18
    const wb = pose.wheelBaseHalf;  // 36
    const tr = pose.trackHalf;      // 17.8
    const sh = shadowShift(7.5);    // 车身低矮主影偏移

    ctx.save();
    // 1) 车架与三枚导弹整体低矮投影（向 +s, +d 柔和偏移）
    ctx.fillStyle = 'rgba(8, 6, 4, 0.34)';
    traceRoundRect(ctx, -hw + sh.ds, -hh + sh.dd, pose.frameLen, pose.frameWid + 1.5, 3.5);
    ctx.fill();

    // 2) 四只实心轮胎紧贴地面的深黑接触阴影（明确接地感）
    ctx.fillStyle = 'rgba(6, 5, 4, 0.62)';
    [-wb, wb].forEach((wx) => {
        [-tr, tr].forEach((wy) => {
            ctx.beginPath();
            ctx.ellipse(wx + 0.8, wy + 1.3, 6.6, 3.0, 0, 0, Math.PI * 2);
            ctx.fill();
        });
    });

    // 3) 放下状态的牵引杆与牵引环接地阴影
    ctx.strokeStyle = 'rgba(6, 5, 4, 0.45)';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hw + 1.0, -5.5 + 1.5);
    ctx.lineTo(hw + pose.towBarLen + 1.0, 1.5);
    ctx.lineTo(hw + 1.0, 5.5 + 1.5);
    ctx.stroke();

    ctx.restore();
}

// 2B. 四轮实心工业轮、前后车轴、转向节与前轮转向拉杆（停放时轮子摆正）
function drawTrolleyWheelsAndSteering(ctx, pose) {
    const wb = pose.wheelBaseHalf; // 36
    const tr = pose.trackHalf;     // 17.8

    ctx.save();
    // 1) 前后实心钢车轴（横贯左右轮毂，透过开放式钢架清晰可见）
    [-wb, wb].forEach((ax, idx) => {
        const isFront = idx === 1;
        // 车轴主圆钢梁
        ctx.fillStyle = '#2d353e';
        ctx.strokeStyle = CHASSIS_PALETTE.outline;
        ctx.lineWidth = 0.7;
        ctx.fillRect(ax - 1.5, -tr, 3.0, tr * 2);
        ctx.strokeRect(ax - 1.5, -tr, 3.0, tr * 2);
        ctx.fillStyle = '#64707d';
        ctx.fillRect(ax - 0.7, -tr + 1.5, 0.8, tr * 2 - 3.0);

        // 2) 前轮可转向机构：左右转向节、转向臂与横向转向拉杆 + 牵引连杆
        if (isFront) {
            // 左右转向节主销壳体
            [-tr + 3.2, tr - 3.2].forEach((ky) => {
                ctx.fillStyle = '#4f5a66';
                ctx.strokeStyle = CHASSIS_PALETTE.outline;
                ctx.lineWidth = 0.65;
                traceRoundRect(ctx, ax - 2.6, ky - 1.8, 5.2, 3.6, 0.7);
                ctx.fill();
                ctx.stroke();
                // 转向臂向后伸出连至横向拉杆
                ctx.strokeStyle = '#687482';
                ctx.lineWidth = 1.4;
                ctx.beginPath();
                ctx.moveTo(ax, ky);
                ctx.lineTo(ax - 5.2, ky * 0.88);
                ctx.stroke();
            });
            // 横向转向拉杆（平行于前轴位于 ax - 5.2）
            ctx.strokeStyle = '#111519';
            ctx.lineWidth = 2.1;
            ctx.beginPath();
            ctx.moveTo(ax - 5.2, -(tr - 3.2) * 0.88);
            ctx.lineTo(ax - 5.2, (tr - 3.2) * 0.88);
            ctx.stroke();
            ctx.strokeStyle = '#8b97a4';
            ctx.lineWidth = 1.05;
            ctx.beginPath();
            ctx.moveTo(ax - 5.2, -(tr - 3.2) * 0.88);
            ctx.lineTo(ax - 5.2, (tr - 3.2) * 0.88);
            ctx.stroke();
            // 前轴中央转向摇臂连向牵引杆铰接支座
            ctx.strokeStyle = '#758290';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(ax - 5.2, 0);
            ctx.lineTo(pose.frameLen * 0.5, 0);
            ctx.stroke();
            ctx.fillStyle = '#cbd5e1';
            ctx.beginPath();
            ctx.arc(ax - 5.2, 0, 1.15, 0, Math.PI * 2);
            ctx.fill();
        }
    });

    // 3) 四只重型实心工业轮（近黑橡胶胎面 + 胎纹 + 钢制轮毂 + 轮轴端盖）
    [-wb, wb].forEach((wx) => {
        [-tr, tr].forEach((wy) => {
            const isSouth = wy > 0;
            const tireL = 12.2;
            const tireW = 5.0;

            ctx.save();
            ctx.translate(wx, wy);

            // 实心近黑工业橡胶轮胎
            const tireGrad = ctx.createLinearGradient(0, -tireW * 0.5, 0, tireW * 0.5);
            tireGrad.addColorStop(0.0, '#2a3037');
            tireGrad.addColorStop(0.35, '#181c20');
            tireGrad.addColorStop(1.0, '#0e1114');
            ctx.fillStyle = tireGrad;
            ctx.strokeStyle = '#090b0d';
            ctx.lineWidth = 0.75;
            traceRoundRect(ctx, -tireL * 0.5, -tireW * 0.5, tireL, tireW, 1.4);
            ctx.fill();
            ctx.stroke();

            // 橡胶胎面横向花纹槽
            ctx.strokeStyle = 'rgba(54, 62, 70, 0.45)';
            ctx.lineWidth = 0.6;
            ctx.beginPath();
            for (let tx = -4.0; tx <= 4.0; tx += 2.0) {
                ctx.moveTo(tx, -tireW * 0.44);
                ctx.lineTo(tx, tireW * 0.44);
            }
            ctx.stroke();

            // 外露钢制轮毂与轮轴端盖（俯斜视角微露于轮胎外缘）
            const hubY = isSouth ? (tireW * 0.5 - 0.5) : (-tireW * 0.5 - 1.1);
            ctx.fillStyle = '#5a6572';
            ctx.strokeStyle = '#111519';
            ctx.lineWidth = 0.55;
            ctx.fillRect(-3.1, hubY, 6.2, 1.6);
            ctx.strokeRect(-3.1, hubY, 6.2, 1.6);
            // 轮轴中心螺栓盖
            ctx.fillStyle = '#9aa6b4';
            ctx.fillRect(-1.1, hubY + 0.3, 2.2, 1.0);

            ctx.restore();
        });
    });

    ctx.restore();
}

// 2C. 轮挡（楔形防滑轮挡 + 提绳，紧卡于前后南侧车轮）
function drawTrolleyWheelChocks(ctx, pose) {
    const wb = pose.wheelBaseHalf;
    const tr = pose.trackHalf;

    ctx.save();
    [
        { x: -wb - 7.6, y: tr, dir: -1 }, // 后轮后侧轮挡
        { x: wb + 7.6, y: tr, dir: 1 },   // 前轮前侧轮挡
    ].forEach((c) => {
        ctx.save();
        ctx.translate(c.x, c.y);

        // 地面投影
        ctx.fillStyle = 'rgba(6, 5, 4, 0.52)';
        ctx.fillRect(-2.0 + 0.8, -2.5 + 1.0, 4.0, 5.2);

        // 楔形钢/橡胶轮挡本体（做旧安全黄斜坡面 + 深黑防滑橡胶底边）
        ctx.fillStyle = '#9a7526';
        ctx.strokeStyle = '#14120d';
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        ctx.moveTo(-c.dir * 2.0, -2.4);
        ctx.lineTo(c.dir * 2.2, -2.1);
        ctx.lineTo(c.dir * 2.2, 2.1);
        ctx.lineTo(-c.dir * 2.0, 2.4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 楔面防滑黑肋条
        ctx.fillStyle = '#181c20';
        ctx.fillRect(-0.5, -2.0, 1.1, 4.0);

        // 轮挡提绳（自然垂落于混凝土地面，弯曲收尾）
        ctx.strokeStyle = '#8b7d65';
        ctx.lineWidth = 0.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(c.dir * 2.0, 1.5);
        ctx.quadraticCurveTo(c.dir * 4.8, 3.6, c.dir * 3.0, 5.2);
        ctx.stroke();

        ctx.restore();
    });
    ctx.restore();
}

// 2D. 车头牵引杆（停放态放下接地，A 字管架 + 末端锻钢牵引环）
function drawTrolleyTowBar(ctx, pose) {
    const hw = pose.frameLen * 0.5; // +57
    const tipX = hw + pose.towBarLen; // +72

    ctx.save();
    // 车头双耳铰接支座（与前横梁焊接固定）
    [-5.8, 5.8].forEach((by) => {
        ctx.fillStyle = '#47515c';
        ctx.strokeStyle = CHASSIS_PALETTE.outline;
        ctx.lineWidth = 0.7;
        ctx.fillRect(hw - 1.5, by - 1.6, 3.6, 3.2);
        ctx.strokeRect(hw - 1.5, by - 1.6, 3.6, 3.2);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(hw + 0.3, by - 0.55, 1.1, 1.1);
    });

    // A 字双管牵引臂（工业灰带铁锈磨损，平放贴地）
    ctx.strokeStyle = CHASSIS_PALETTE.outline;
    ctx.lineWidth = 3.0;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(hw + 1.0, -5.8);
    ctx.lineTo(tipX - 2.6, 0);
    ctx.lineTo(hw + 1.0, 5.8);
    ctx.stroke();

    ctx.strokeStyle = '#626d78';
    ctx.lineWidth = 1.65;
    ctx.beginPath();
    ctx.moveTo(hw + 1.0, -5.8);
    ctx.lineTo(tipX - 2.6, 0);
    ctx.lineTo(hw + 1.0, 5.8);
    ctx.stroke();

    // 牵引杆加强横撑与前部警戒色条
    ctx.strokeStyle = '#3f4852';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(hw + 5.8, -3.5);
    ctx.lineTo(hw + 5.8, 3.5);
    ctx.stroke();
    ctx.strokeStyle = CHASSIS_PALETTE.ochre;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(tipX - 6.2, -1.3);
    ctx.lineTo(tipX - 4.0, -0.5);
    ctx.moveTo(tipX - 6.2, 1.3);
    ctx.lineTo(tipX - 4.0, 0.5);
    ctx.stroke();

    // 末端重型锻钢牵引环（Lunette Ring）
    ctx.strokeStyle = CHASSIS_PALETTE.outline;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(tipX, 0, 2.55, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#7e8a96';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(tipX, 0, 2.55, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
}

// 2E. 低矮开放式矩形钢车架（工字/槽钢纵梁 + 6道横梁 + 交叉拉撑 + 边角加强筋 + 模板功能喷字）
function drawTrolleySteelFrame(ctx, pose) {
    const hw = pose.frameLen * 0.5; // 57
    const hh = pose.frameWid * 0.5; // 18
    const railW = 3.8;              // 纵梁翼缘宽度

    ctx.save();

    // 1) 中部 X 型斜拉扁钢撑（透过开放车架清晰看到地面，绝不是一整块实心板）
    ctx.strokeStyle = '#2d353e';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-36, -hh + railW); ctx.lineTo(0, hh - railW);
    ctx.moveTo(-36, hh - railW);  ctx.lineTo(0, -hh + railW);
    ctx.moveTo(0, -hh + railW);   ctx.lineTo(36, hh - railW);
    ctx.moveTo(0, hh - railW);    ctx.lineTo(36, -hh + railW);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(132, 146, 160, 0.25)';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(-36, -hh + railW); ctx.lineTo(0, hh - railW);
    ctx.moveTo(0, -hh + railW);   ctx.lineTo(36, hh - railW);
    ctx.stroke();

    // 2) 中央纵贯辅助脊梁（用于承托中层上排鞍座立柱，两侧留大片镂空）
    ctx.fillStyle = '#333b44';
    ctx.strokeStyle = CHASSIS_PALETTE.outline;
    ctx.lineWidth = 0.7;
    ctx.fillRect(-hw + 3.5, -2.0, pose.frameLen - 7.0, 4.0);
    ctx.strokeRect(-hw + 3.5, -2.0, pose.frameLen - 7.0, 4.0);
    ctx.fillStyle = '#586470';
    ctx.fillRect(-hw + 4.2, -1.4, pose.frameLen - 8.4, 0.85);

    // 3) 6 道横向槽钢横梁（两端端梁 + 前后轴梁 + 中段双鞍座承重梁）
    const crossXs = [-hw + 2.0, -36.0, -28.0, 24.5, 36.0, hw - 2.0];
    crossXs.forEach((cx, ci) => {
        const isEnd = ci === 0 || ci === crossXs.length - 1;
        const cw = isEnd ? 4.0 : 3.4;
        const cg = ctx.createLinearGradient(cx - cw * 0.5, 0, cx + cw * 0.5, 0);
        cg.addColorStop(0.0, isEnd ? CHASSIS_PALETTE.rustLit : '#525d69');
        cg.addColorStop(0.5, isEnd ? CHASSIS_PALETTE.rustMid : '#3c454f');
        cg.addColorStop(1.0, isEnd ? CHASSIS_PALETTE.rustDeep : '#242b32');
        ctx.fillStyle = cg;
        ctx.strokeStyle = CHASSIS_PALETTE.outline;
        ctx.lineWidth = 0.75;
        ctx.fillRect(cx - cw * 0.5, -hh + 0.5, cw, pose.frameWid - 1.0);
        ctx.strokeRect(cx - cw * 0.5, -hh + 0.5, cw, pose.frameWid - 1.0);

        // 槽钢腹板凹影线（表现型钢截面）
        ctx.strokeStyle = 'rgba(12, 16, 20, 0.55)';
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.moveTo(cx, -hh + railW);
        ctx.lineTo(cx, hh - railW);
        ctx.stroke();
    });

    // 两端极小块防滑花纹检修小踏板（仅端梁内侧窄条，大部车架保持开放通透）
    [-hw + 4.2, hw - 13.8].forEach((px) => {
        ctx.fillStyle = '#2c333b';
        ctx.strokeStyle = CHASSIS_PALETTE.outline;
        ctx.lineWidth = 0.65;
        ctx.fillRect(px, -hh + railW, 9.6, pose.frameWid - railW * 2);
        ctx.strokeRect(px, -hh + railW, 9.6, pose.frameWid - railW * 2);
        ctx.strokeStyle = 'rgba(130, 144, 158, 0.22)';
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        for (let py = -12; py <= 12; py += 4) {
            ctx.moveTo(px + 1.2, py); ctx.lineTo(px + 8.4, py);
        }
        ctx.stroke();
    });

    // 4) 南北两侧主工字钢纵梁（干船坞铁锈红涂装 + 工业灰内腹 + 加强筋 + 掉漆磨亮棱角）
    [-1, 1].forEach((sideSign) => {
        const y0 = sideSign < 0 ? -hh : (hh - railW);
        const rg = ctx.createLinearGradient(0, y0, 0, y0 + railW);
        rg.addColorStop(0.0, CHASSIS_PALETTE.rustHi);
        rg.addColorStop(0.45, CHASSIS_PALETTE.rustMid);
        rg.addColorStop(1.0, CHASSIS_PALETTE.rustDeep);

        ctx.fillStyle = rg;
        ctx.strokeStyle = CHASSIS_PALETTE.outline;
        ctx.lineWidth = 0.85;
        traceRoundRect(ctx, -hw, y0, pose.frameLen, railW, 1.0);
        ctx.fill();
        ctx.stroke();

        // 工字钢上翼缘受光棱与内侧槽口阴影线
        ctx.fillStyle = 'rgba(214, 138, 106, 0.34)';
        ctx.fillRect(-hw + 1.5, y0 + 0.45, pose.frameLen - 3.0, 0.75);
        ctx.fillStyle = 'rgba(16, 12, 10, 0.55)';
        ctx.fillRect(-hw + 2.0, sideSign < 0 ? (y0 + railW - 1.1) : (y0 + 0.35), pose.frameLen - 4.0, 0.75);

        // 纵梁沿线焊接加强筋肋板 + 螺栓角板（位于横梁交点）
        crossXs.forEach((cx) => {
            ctx.fillStyle = '#47525e';
            ctx.strokeStyle = '#12161b';
            ctx.lineWidth = 0.55;
            ctx.fillRect(cx - 1.4, y0 + 0.3, 2.8, railW - 0.6);
            ctx.strokeRect(cx - 1.4, y0 + 0.3, 2.8, railW - 0.6);
            // 金属螺栓点
            ctx.fillStyle = '#9aa6b4';
            ctx.fillRect(cx - 0.45, y0 + 0.9, 0.9, 0.9);
            ctx.fillRect(cx - 0.45, y0 + railW - 1.8, 0.9, 0.9);
        });

        // 边角磨损金属露底掉漆（克制、仅数处）
        ctx.fillStyle = 'rgba(156, 168, 180, 0.45)';
        [-54, -12, 18, 51].forEach((wx) => {
            ctx.fillRect(wx, y0 + (sideSign > 0 ? railW - 0.8 : 0.1), 2.6, 0.65);
        });
    });

    // 5) 四角防撞护角与黄黑警示短角标（克制功能涂装）
    [[-hw, -hh], [hw - 4.5, -hh], [-hw, hh - 3.8], [hw - 4.5, hh - 3.8]].forEach(([cx, cy]) => {
        ctx.fillStyle = CHASSIS_PALETTE.ochre;
        ctx.fillRect(cx + 0.6, cy + 0.6, 3.3, 2.6);
        ctx.fillStyle = '#181a1d';
        ctx.fillRect(cx + 1.8, cy + 0.6, 1.1, 2.6);
    });

    // 6) 车架南侧纵梁上的克制模板喷字（车号 ORD-01 / 限载 MAX 5.5T / 重心 CG 标记）
    ctx.font = 'bold 2.8px monospace';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(222, 226, 220, 0.72)';
    ctx.fillText('ORD-01', -19.5, hh - 1.9);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(218, 178, 72, 0.72)';
    ctx.fillText('MAX 5.5T', 20.5, hh - 1.9);

    // 重心 CG 十字圆标（车架中心 x=0, 南纵梁面）
    ctx.strokeStyle = 'rgba(224, 192, 92, 0.76)';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.arc(0, hh - 1.9, 1.35, 0, Math.PI * 2);
    ctx.moveTo(-2.1, hh - 1.9); ctx.lineTo(2.1, hh - 1.9);
    ctx.moveTo(0, hh - 3.6); ctx.lineTo(0, hh - 0.2);
    ctx.stroke();

    ctx.restore();
}

// 2F. 四角承力吊耳/吊环（厚耳板 + 加强衬板 + 销孔 + 锻钢卸扣 + 吊点三角标）
function drawTrolleyLiftingLugs(ctx, pose) {
    const lx = pose.lugOffsetX; // ±46
    const ly = pose.lugOffsetY; // ±18.4

    ctx.save();
    [-lx, lx].forEach((px) => {
        [-1, 1].forEach((sideSign) => {
            const py = sideSign * ly;
            ctx.save();
            ctx.translate(px, py);

            // 加厚梯形钢耳板（直接焊接在主纵梁外侧）
            ctx.fillStyle = '#4e5965';
            ctx.strokeStyle = CHASSIS_PALETTE.outline;
            ctx.lineWidth = 0.7;
            ctx.beginPath();
            ctx.moveTo(-3.6, -sideSign * 1.4);
            ctx.lineTo(3.6, -sideSign * 1.4);
            ctx.lineTo(2.4, sideSign * 2.2);
            ctx.lineTo(-2.4, sideSign * 2.2);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // 耳板承力加强圆环与销孔
            ctx.fillStyle = '#73808d';
            ctx.beginPath();
            ctx.arc(0, sideSign * 0.65, 1.65, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#111519';
            ctx.beginPath();
            ctx.arc(0, sideSign * 0.65, 0.85, 0, Math.PI * 2);
            ctx.fill();

            // 承力吊环/卸扣弓（外探微弧，清晰辨识吊点）
            ctx.strokeStyle = '#9aa7b5';
            ctx.lineWidth = 0.85;
            ctx.beginPath();
            ctx.arc(0, sideSign * 1.4, 1.3, sideSign > 0 ? 0.1 : Math.PI + 0.1, sideSign > 0 ? Math.PI - 0.1 : Math.PI * 2 - 0.1);
            ctx.stroke();

            // 紧贴耳板内侧纵梁上的做旧黄吊点三角微标
            ctx.fillStyle = 'rgba(210, 168, 54, 0.78)';
            ctx.beginPath();
            ctx.moveTo(0, -sideSign * 1.6);
            ctx.lineTo(-1.3, -sideSign * 3.1);
            ctx.lineTo(1.3, -sideSign * 3.1);
            ctx.closePath();
            ctx.fill();

            ctx.restore();
        });
    });
    ctx.restore();
}

// 2G. 侧挂功能附件（小型接线/接地盒+接地线、红色海军灭火器、工具箱、侧手刹拉杆，克制不堆满）
function drawTrolleyAccessories(ctx, pose) {
    const hh = pose.frameWid * 0.5; // 18

    ctx.save();

    // 1) 西北/北侧控制与静电接地接线盒 (x=-48, y=-15.5) + 接地线拖至地面接地夹
    const jbX = -49.5;
    const jbY = -hh + 0.6;
    ctx.fillStyle = '#2d373d';
    ctx.strokeStyle = CHASSIS_PALETTE.outline;
    ctx.lineWidth = 0.7;
    traceRoundRect(ctx, jbX, jbY, 8.2, 4.8, 0.8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#47555e';
    ctx.fillRect(jbX + 0.9, jbY + 0.7, 6.4, 1.3);
    // 静态待机灯底座（微弱动态绿灯绘于动态层）
    ctx.fillStyle = '#101518';
    ctx.beginPath();
    ctx.arc(jbX + 2.1, jbY + 2.8, 0.95, 0, Math.PI * 2);
    ctx.fill();
    // 接地电缆拖落至车旁地面 + 黄铜接地夹
    ctx.strokeStyle = '#15191d';
    ctx.lineWidth = 1.15;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(jbX + 1.0, jbY);
    ctx.quadraticCurveTo(jbX - 4.2, jbY - 3.6, jbX - 7.8, jbY - 2.0);
    ctx.stroke();
    ctx.fillStyle = '#b88a38';
    ctx.fillRect(jbX - 9.0, jbY - 2.7, 2.0, 1.3);

    // 2) 西南后侧支架式红色船用灭火器一具 (x=-49.5, y=+13.0)
    const feX = -49.5;
    const feY = hh - 5.2;
    // 安装支架底托
    ctx.fillStyle = '#2a3036';
    ctx.fillRect(feX - 0.6, feY - 0.3, 8.8, 3.8);
    // 暗红灭火器筒身（圆柱明暗）
    const feGrad = ctx.createLinearGradient(0, feY, 0, feY + 3.2);
    feGrad.addColorStop(0.0, '#c23b30');
    feGrad.addColorStop(0.45, '#96271e');
    feGrad.addColorStop(1.0, '#5a1611');
    ctx.fillStyle = feGrad;
    ctx.strokeStyle = '#140c0b';
    ctx.lineWidth = 0.6;
    traceRoundRect(ctx, feX, feY, 6.8, 3.2, 1.1);
    ctx.fill();
    ctx.stroke();
    // 顶部阀门喷嘴与双固定铁箍
    ctx.fillStyle = '#1c2024';
    ctx.fillRect(feX + 6.5, feY + 0.6, 1.5, 2.0);
    ctx.fillStyle = '#788490';
    ctx.fillRect(feX + 1.6, feY - 0.2, 0.9, 3.6);
    ctx.fillRect(feX + 4.4, feY - 0.2, 0.9, 3.6);

    // 3) 车头前舱内一格小型钢制工具/销栓箱 (x=+42.5, y=+9.2)
    const tbX = 43.2;
    const tbY = hh - 8.8;
    ctx.fillStyle = '#36413b';
    ctx.strokeStyle = CHASSIS_PALETTE.outline;
    ctx.lineWidth = 0.7;
    traceRoundRect(ctx, tbX, tbY, 8.8, 4.8, 0.7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#4e5d55';
    ctx.fillRect(tbX + 0.8, tbY + 0.6, 7.2, 1.1);
    ctx.fillStyle = '#9aa6b2';
    ctx.fillRect(tbX + 3.2, tbY + 2.0, 2.4, 0.9); // 顶提手
    ctx.fillRect(tbX + 1.4, tbY + 4.1, 1.0, 0.7); // 锁扣1
    ctx.fillRect(tbX + 6.4, tbY + 4.1, 1.0, 0.7); // 锁扣2

    // 4) 车架西南侧机械手刹拉杆 (x=+12, y=+18.2，带棘齿扇形座与拉杆连向后轮)
    const hbX = 11.5;
    const hbY = hh;
    // 手刹连杆沿内侧通向后轴刹车鼓
    ctx.strokeStyle = '#5c6672';
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.moveTo(hbX, hbY - 1.0);
    ctx.lineTo(-pose.wheelBaseHalf + 2.0, hbY - 1.2);
    ctx.stroke();
    // 棘齿座与倾斜手刹柄
    ctx.fillStyle = '#333b44';
    ctx.strokeStyle = CHASSIS_PALETTE.outline;
    ctx.lineWidth = 0.6;
    ctx.fillRect(hbX - 2.4, hbY - 0.4, 4.8, 2.0);
    ctx.strokeRect(hbX - 2.4, hbY - 0.4, 4.8, 2.0);
    ctx.strokeStyle = '#8b96a3';
    ctx.lineWidth = 1.45;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hbX, hbY + 0.6);
    ctx.lineTo(hbX - 4.2, hbY + 2.8);
    ctx.stroke();
    // 黑色防滑手柄握把
    ctx.strokeStyle = '#14181c';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(hbX - 2.4, hbY + 1.9);
    ctx.lineTo(hbX - 4.8, hbY + 3.1);
    ctx.stroke();

    ctx.restore();
}

// 2H. 单个弧形托架鞍座底座（立柱/斜撑 + 贴合弹径的钢鞍座 + 深色橡胶垫层）
function drawMissileSaddleBase(ctx, x, yVis, isUpper) {
    const padHalfH = 5.4; // 贴合 9.0px 弹径的弧形托槽半宽
    const padW = isUpper ? 5.2 : 5.6;

    ctx.save();
    // 立柱与斜撑（向下连接至车架横梁/脊梁）
    if (isUpper) {
        ctx.fillStyle = '#3a434d';
        ctx.strokeStyle = CHASSIS_PALETTE.outline;
        ctx.lineWidth = 0.65;
        ctx.fillRect(x - 2.1, yVis - 6.8, 4.2, 13.6);
        ctx.strokeRect(x - 2.1, yVis - 6.8, 4.2, 13.6);
        // 门式上托架斜撑肋
        ctx.fillStyle = CHASSIS_PALETTE.rustMid;
        ctx.fillRect(x - 1.5, yVis - 6.2, 3.0, 2.0);
        ctx.fillRect(x - 1.5, yVis + 4.2, 3.0, 2.0);
    } else {
        ctx.fillStyle = '#343d46';
        ctx.strokeStyle = CHASSIS_PALETTE.outline;
        ctx.lineWidth = 0.65;
        ctx.fillRect(x - 2.4, yVis - 6.0, 4.8, 12.0);
        ctx.strokeRect(x - 2.4, yVis - 6.0, 4.8, 12.0);
    }

    // 钢制弧形鞍座翼缘（两翼抱住弹体）
    ctx.fillStyle = isUpper ? CHASSIS_PALETTE.rustLit : '#525d69';
    ctx.strokeStyle = CHASSIS_PALETTE.outline;
    ctx.lineWidth = 0.65;
    traceRoundRect(ctx, x - padW * 0.5, yVis - padHalfH, padW, padHalfH * 2, 0.9);
    ctx.fill();
    ctx.stroke();

    // 鞍座内衬深色防磨橡胶垫层（清晰露出于弹体两侧边缘）
    ctx.fillStyle = CHASSIS_PALETTE.rubber;
    ctx.fillRect(x - padW * 0.36, yVis - padHalfH + 0.5, padW * 0.72, (padHalfH - 0.5) * 2);
    ctx.restore();
}

// 2I. 跨过弹体的独立重型固定带（深色织带 + 锁扣 + 金属棘轮张紧器）
function drawMissileStrapOverlay(ctx, x, yVis, diameter) {
    const r = diameter * 0.5;
    const strapW = 2.1;

    ctx.save();
    // 1) 固定带在弹体表面的极细投影
    ctx.fillStyle = 'rgba(8, 10, 14, 0.34)';
    ctx.fillRect(x - strapW * 0.5 + 0.6, yVis - r + 0.3, strapW, diameter - 0.2);

    // 2) 深色重型织带主体（带明暗折弯感，贴合圆柱表面）
    const sg = ctx.createLinearGradient(0, yVis - r - 0.5, 0, yVis + r + 0.5);
    sg.addColorStop(0.0, '#2a322c');
    sg.addColorStop(0.32, '#3d473f'); // 弹顶受光带面
    sg.addColorStop(0.75, '#1d231e');
    sg.addColorStop(1.0, '#101411');
    ctx.fillStyle = sg;
    ctx.strokeStyle = '#0c0f0d';
    ctx.lineWidth = 0.5;
    ctx.fillRect(x - strapW * 0.5, yVis - r - 0.55, strapW, diameter + 1.1);
    ctx.strokeRect(x - strapW * 0.5, yVis - r - 0.55, strapW, diameter + 1.1);

    // 织带边沿加强缝线
    ctx.strokeStyle = 'rgba(134, 148, 130, 0.32)';
    ctx.lineWidth = 0.35;
    ctx.beginPath();
    ctx.moveTo(x - strapW * 0.28, yVis - r); ctx.lineTo(x - strapW * 0.28, yVis + r);
    ctx.moveTo(x + strapW * 0.28, yVis - r); ctx.lineTo(x + strapW * 0.28, yVis + r);
    ctx.stroke();

    // 3) 弹体近侧的金属棘轮张紧器与锁扣（清晰可见的机械扣件）
    ctx.fillStyle = '#8b97a4';
    ctx.strokeStyle = '#12161b';
    ctx.lineWidth = 0.5;
    ctx.fillRect(x - 1.55, yVis + r - 1.1, 3.1, 2.35);
    ctx.strokeRect(x - 1.55, yVis + r - 1.1, 3.1, 2.35);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(x - 0.9, yVis + r - 0.55, 1.8, 0.75);
    // 远侧锚固锁环
    ctx.fillStyle = '#687480';
    ctx.fillRect(x - 1.2, yVis - r - 1.15, 2.4, 1.15);

    ctx.restore();
}

// =========================================================================
// 三、整车组装绘制（严格按从下到上、从远到近遮挡顺序：地面影 -> 轮/转向/轮挡/牵引杆 ->
//     开放式钢架/吊耳/附件 -> 下层2枚鞍座+战斧+固定带 -> 上层居中1枚门式托架+战斧+固定带）
// =========================================================================
function drawTomahawkTrolleyStatic(ctx, pose) {
    const scale = (pose && pose.scale !== undefined) ? pose.scale : 1.0;
    ctx.save();
    ctx.translate(pose.centerS, pose.centerD);
    if (scale !== 1.0) ctx.scale(scale, scale);

    // 1. 接触影与整车低矮投影
    drawTrolleyGroundShadow(ctx, pose);

    // 2. 四轮、前后轴、前轮转向拉杆、轮挡与放下态牵引杆
    drawTrolleyWheelsAndSteering(ctx, pose);
    drawTrolleyWheelChocks(ctx, pose);
    drawTrolleyTowBar(ctx, pose);

    // 3. 低矮开放式矩形钢架、四角承力吊耳与克制侧挂附件
    drawTrolleySteelFrame(ctx, pose);
    drawTrolleyLiftingLugs(ctx, pose);
    drawTrolleyAccessories(ctx, pose);

    // 4. 品字排布 3 枚 BGM-109 战斧导弹（弹头统一朝 +s 东南潜艇艇艏方向）
    //    下层并排 2 枚 (localY = -7.8 / +7.8, 高程 z = 6.0 -> 视觉 y = -9.48 / +6.12)
    //    上层居中 1 枚 (localY = 0.0, 高程 z = 13.5 -> 视觉 y = -3.78)
    const lowerZ = 6.0;
    const upperZ = 13.5;
    const lowerYNE = -7.8 - OBLIQUE_K * lowerZ; // -9.48
    const lowerYSW = 7.8 - OBLIQUE_K * lowerZ;  // +6.12
    const upperYC  = 0.0 - OBLIQUE_K * upperZ;  // -3.78
    const lowerSaddleXs = [-28.4, 24.8];
    const upperSaddleXs = [-27.6, 23.8];

    // 4A. 下层远侧 (NE) 导弹：先画鞍座底座 -> 导弹本体 -> 独立固定带与张紧器
    lowerSaddleXs.forEach((sx) => drawMissileSaddleBase(ctx, sx, lowerYNE, false));
    drawTomahawkMissileFull(ctx, {
        cx: 0,
        cy: lowerYNE,
        variantIndex: 0,
        seed: 101,
        castShadow: { dx: 1.8, dy: 3.1, alpha: 0.34 },
    });
    lowerSaddleXs.forEach((sx) => drawMissileStrapOverlay(ctx, sx, lowerYNE, TOMAHAWK_FULL_SPEC.diameter));

    // 4B. 下层近侧 (SW) 导弹：先画鞍座底座 -> 导弹本体 -> 独立固定带与张紧器
    lowerSaddleXs.forEach((sx) => drawMissileSaddleBase(ctx, sx, lowerYSW, false));
    drawTomahawkMissileFull(ctx, {
        cx: 0,
        cy: lowerYSW,
        variantIndex: 1,
        seed: 211,
        castShadow: { dx: 1.8, dy: 3.1, alpha: 0.36 },
    });
    lowerSaddleXs.forEach((sx) => drawMissileStrapOverlay(ctx, sx, lowerYSW, TOMAHAWK_FULL_SPEC.diameter));

    // 4C. 上层居中 1 枚导弹（品字顶枚）：门式架空托架鞍座 -> 上层投影 -> 导弹本体 -> 独立固定带
    upperSaddleXs.forEach((sx) => drawMissileSaddleBase(ctx, sx, upperYC, true));
    drawTomahawkMissileFull(ctx, {
        cx: 0,
        cy: upperYC,
        variantIndex: 2,
        seed: 317,
        castShadow: { dx: 2.6, dy: 4.8, alpha: 0.44 },
    });
    upperSaddleXs.forEach((sx) => drawMissileStrapOverlay(ctx, sx, upperYC, TOMAHAWK_FULL_SPEC.diameter));

    ctx.restore();
}

// 轻量动态层：仅绘制车架西北侧接线/接地盒上单颗极克制的待机指示灯（随整车同比例缩放，零 shadowBlur）
function drawTomahawkTrolleyDynamic(ctx, time, pose) {
    const scale = (pose && pose.scale !== undefined) ? pose.scale : 1.0;
    const glowGreen = getSubGlowSprite(
        'sub_status_v1',
        'rgba(187, 247, 208, 0.90)',
        'rgba(52, 211, 153, 0.30)',
        'rgba(52, 211, 153, 0)'
    );
    const ledS = pose.centerS - 47.4 * scale;
    const ledD = pose.centerD + (-pose.frameWid * 0.5 + 3.4) * scale;
    const pulse = 0.5 + 0.5 * Math.sin(time * 1.8 + 0.9);
    const alpha = 0.16 + 0.28 * pulse;
    const glowHalf = 3.6 * scale;
    const ledR = 0.78 * scale;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(glowGreen, ledS - glowHalf, ledD - glowHalf, glowHalf * 2, glowHalf * 2);
    ctx.globalAlpha = 1.0;
    ctx.fillStyle = `rgba(134, 239, 172, ${(0.36 + 0.54 * pulse).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(ledS, ledD, ledR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

// =========================================================================
// 四、导出实体障碍物对象（2x 超采样缓存 + 轻量动态层 + 旋转多边形实体碰撞）
// =========================================================================
export function getEastDockTomahawkTrolleyObstacle(config) {
    const originX = (config && config.originX !== undefined) ? config.originX : DEFAULT_ORIGIN_X;
    const originY = (config && config.originY !== undefined) ? config.originY : DEFAULT_ORIGIN_Y;
    const angle = (config && config.angle !== undefined) ? config.angle : DEFAULT_ANGLE;
    const pose = Object.assign({}, TOMAHAWK_TROLLEY_POSE, (config && config.pose) || {});
    const scale = (pose.scale !== undefined) ? pose.scale : 1.0;

    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const toWorld = (s, d) => ({
        x: +(originX + s * cosA - d * sinA).toFixed(2),
        y: +(originY + s * sinA + d * cosA).toFixed(2),
    });

    // 实体碰撞矩形严格同步等比缩放，紧贴车架 + 轮胎 + 载荷实际占地
    // (scale=0.60 -> 69.6×24.0px: s=418.7..488.3, d=187.0..211.0，不留旧尺寸/旧位置隐形墙)
    const colHalfL = pose.collisionLen * scale * 0.5;
    const colHalfW = pose.collisionWid * scale * 0.5;
    const worldPoints = [
        toWorld(pose.centerS - colHalfL, pose.centerD - colHalfW),
        toWorld(pose.centerS + colHalfL, pose.centerD - colHalfW),
        toWorld(pose.centerS + colHalfL, pose.centerD + colHalfW),
        toWorld(pose.centerS - colHalfL, pose.centerD + colHalfW),
    ];
    const worldCenter = toWorld(pose.centerS, pose.centerD);

    // 静态烘焙离屏画布包围盒（同步按 scale 缩放，覆盖牵引杆、轮挡、接地线与落地投影）
    const padSMin = pose.centerS - (pose.frameLen * 0.5 + 14) * scale;
    const padSMax = pose.centerS + (pose.frameLen * 0.5 + pose.towBarLen + 10) * scale;
    const padDMin = pose.centerD - (pose.frameWid * 0.5 + 14) * scale;
    const padDMax = pose.centerD + (pose.frameWid * 0.5 + 14) * scale;
    const bakeCorners = [
        toWorld(padSMin, padDMin),
        toWorld(padSMax, padDMin),
        toWorld(padSMax, padDMax),
        toWorld(padSMin, padDMax),
    ];
    const minX = Math.floor(Math.min(...bakeCorners.map((p) => p.x))) - 6;
    const maxX = Math.ceil(Math.max(...bakeCorners.map((p) => p.x))) + 6;
    const minY = Math.floor(Math.min(...bakeCorners.map((p) => p.y))) - 6;
    const maxY = Math.ceil(Math.max(...bakeCorners.map((p) => p.y))) + 6;
    const boxW = maxX - minX;
    const boxH = maxY - minY;

    const bakeLayer = () => {
        const SS = 2;
        const hi = document.createElement('canvas');
        hi.width = boxW * SS;
        hi.height = boxH * SS;
        const hctx = hi.getContext('2d');
        hctx.save();
        hctx.scale(SS, SS);
        hctx.translate(originX - minX, originY - minY);
        hctx.rotate(angle);
        drawTomahawkTrolleyStatic(hctx, pose);
        hctx.restore();

        const lo = document.createElement('canvas');
        lo.width = boxW;
        lo.height = boxH;
        const lctx = lo.getContext('2d');
        lctx.imageSmoothingEnabled = true;
        lctx.imageSmoothingQuality = 'high';
        lctx.drawImage(hi, 0, 0, boxW, boxH);
        return lo;
    };

    return {
        type: 'solid',
        cx: worldCenter.x,
        cy: worldCenter.y,
        points: worldPoints,
        label: 'EAST DOCK TOMAHAWK TROLLEY 01',
        displayName: 'TOMAHAWK ORDNANCE TROLLEY',
        hideLabel: true,
        draw: (ctx) => {
            const camX = Math.max(0, window.cameraX || 0);
            const camY = Math.max(0, window.cameraY || 0);
            const vw = window.innerWidth || 1920;
            const vh = window.innerHeight || 1080;
            if (maxX + 60 < camX || minX - 60 > camX + vw ||
                maxY + 60 < camY || minY - 60 > camY + vh) {
                return;
            }

            const cacheKey = '__l8EastTomahawkTrolleyV2_'
                + Math.round(pose.centerS * 10) + '_'
                + Math.round(pose.centerD * 10) + '_'
                + Math.round(scale * 100);
            if (!window[cacheKey]) {
                window[cacheKey] = bakeLayer();
            }

            ctx.save();
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(window[cacheKey], minX, minY, boxW, boxH);
            ctx.imageSmoothingEnabled = true;

            const time = (typeof performance !== 'undefined' && performance.now)
                ? (performance.now() * 0.001)
                : ((Date.now() - MODULE_START_MS) * 0.001);
            ctx.translate(originX, originY);
            ctx.rotate(angle);
            drawTomahawkTrolleyDynamic(ctx, time, pose);
            ctx.restore();
        },
    };
}

// =========================================================================
// 五、统一可复用弹药绘制定义：Mk 48 ADCAP 重型鱼雷 / Mk 54 轻型鱼雷 / 三叉戟 II D5
//     严格实物色与实物外形：鱼雷无翼无火箭喷口、钝圆雷头+尾舵+泵喷/螺旋桨；
//     三叉戟白体黑环钝圆整流罩、巨型比例；Mk 54 由鱼雷车与三叉戟车侧架共同复用。
// =========================================================================

// 5A. Mk 48 ADCAP 重型鱼雷（21英寸级，基准 60.0×5.55px，深炭橄榄暗色海军雷体）
//     +x 为钝圆声纳雷头，-x 为十字尾舵与涵道泵喷推进器
export function drawMk48TorpedoFull(ctx, opts) {
    const cx = (opts && opts.cx) || 0;
    const cy = (opts && opts.cy) || 0;
    const scale = (opts && opts.scale !== undefined) ? opts.scale : 1.0;
    const L = ((opts && opts.length) || MK48_TORPEDO_SPEC.length) * scale;
    const D = ((opts && opts.diameter) || MK48_TORPEDO_SPEC.diameter) * scale;
    const angle = (opts && opts.angle) || 0;
    const seed = (opts && opts.seed) || 17;

    const sx = L / 60.0;
    const sy = D / 5.55;
    const R = 2.775; // 直径 5.55px

    ctx.save();
    ctx.translate(cx, cy);
    if (angle) ctx.rotate(angle);
    ctx.scale(sx, sy);

    // 0) 极细本体局部投射影
    if (opts && opts.castShadow) {
        const sh = opts.castShadow;
        ctx.fillStyle = `rgba(5, 7, 9, ${sh.alpha || 0.42})`;
        ctx.beginPath();
        ctx.ellipse(sh.dx || 1.2, sh.dy || 2.0, 28.5, R * 0.94, 0, 0, Math.PI * 2);
        ctx.fill();
    }

    // 1) 尾部涵道泵喷推进器 (-30.0 .. -25.4) + 内部定子/转子叶影（绝不画火箭喷口/火焰）
    const ductGrad = ctx.createLinearGradient(0, -2.15, 0, 2.15);
    ductGrad.addColorStop(0.0, '#454e4b');
    ductGrad.addColorStop(0.35, '#2b3230');
    ductGrad.addColorStop(1.0, '#131716');
    ctx.fillStyle = ductGrad;
    ctx.strokeStyle = '#0b0e0d';
    ctx.lineWidth = 0.48;
    traceRoundRect(ctx, -29.8, -2.05, 4.4, 4.10, 0.55);
    ctx.fill();
    ctx.stroke();

    // 涵道喷口后缘深孔与内部泵喷叶片微细节
    ctx.fillStyle = '#090c0c';
    ctx.beginPath();
    ctx.ellipse(-29.75, 0, 0.62, 1.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#606b67';
    ctx.lineWidth = 0.38;
    ctx.beginPath();
    ctx.moveTo(-29.7, -1.25); ctx.lineTo(-29.7, 1.25);
    ctx.moveTo(-29.95, 0); ctx.lineTo(-29.35, 0);
    ctx.stroke();
    // 涵道外环加强筋线
    ctx.strokeStyle = 'rgba(134, 148, 140, 0.34)';
    ctx.lineWidth = 0.35;
    ctx.beginPath();
    ctx.moveTo(-26.8, -1.9); ctx.lineTo(-26.8, 1.9);
    ctx.stroke();

    // 2) 尾部十字舵面（位于涵道前方的收尾段 -26.2 .. -21.2，贴合雷体直径，绝不画导弹长翼）
    // 左右水平舵
    ctx.fillStyle = '#343d39';
    ctx.strokeStyle = '#0c0f0e';
    ctx.lineWidth = 0.42;
    ctx.beginPath();
    ctx.moveTo(-25.8, -1.6); ctx.lineTo(-22.2, -2.55); ctx.lineTo(-22.2, -2.95); ctx.lineTo(-25.6, -2.55);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    ctx.fillStyle = '#202624';
    ctx.beginPath();
    ctx.moveTo(-25.8, 1.6); ctx.lineTo(-22.2, 2.55); ctx.lineTo(-22.2, 2.95); ctx.lineTo(-25.6, 2.55);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // 3) 深炭橄榄色主雷体与后段收细尾锥 (-25.6 .. +25.0)
    const hullGrad = ctx.createLinearGradient(0, -R, 0, R);
    hullGrad.addColorStop(0.00, '#2a332f');
    hullGrad.addColorStop(0.24, '#3e4a44'); // 暗橄榄灰圆柱受光棱
    hullGrad.addColorStop(0.56, '#262f2c'); // 深色雷体主面
    hullGrad.addColorStop(0.84, '#181e1c');
    hullGrad.addColorStop(1.00, '#0f1312');

    ctx.fillStyle = hullGrad;
    ctx.strokeStyle = '#0b0e0d';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.moveTo(-25.6, -1.65);
    ctx.lineTo(-19.5, -2.55);
    ctx.lineTo(-14.0, -R);
    ctx.lineTo(24.8, -R);
    ctx.lineTo(24.8, R);
    ctx.lineTo(-14.0, R);
    ctx.lineTo(-19.5, 2.55);
    ctx.lineTo(-25.6, 1.65);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 顶部十字垂直尾舵背棱（清晰表达十字四片尾舵）
    ctx.fillStyle = '#48544e';
    ctx.strokeStyle = '#0d1110';
    ctx.lineWidth = 0.36;
    ctx.fillRect(-25.4, -0.42, 4.1, 0.84);
    ctx.strokeRect(-25.4, -0.42, 4.1, 0.84);

    // 圆柱纵贯微弱高光棱
    ctx.fillStyle = 'rgba(182, 198, 188, 0.16)';
    ctx.fillRect(-14.0, -R * 0.60, 38.0, 0.82);

    // 4) 雷体分段线（声纳头/战雷头/燃料舱/动力后段）+ 克制暗黄战雷识别细带
    ctx.strokeStyle = 'rgba(8, 11, 10, 0.68)';
    ctx.lineWidth = 0.45;
    ctx.beginPath();
    [-14.2, -3.5, 8.8, 19.6].forEach((sxLine) => {
        ctx.moveTo(sxLine, -R + 0.15);
        ctx.lineTo(sxLine, R - 0.15);
    });
    ctx.stroke();

    // 战雷头克制暗黄细识别环（实物鱼雷常见色带，不做亮黄）
    ctx.fillStyle = 'rgba(170, 134, 44, 0.68)';
    ctx.fillRect(15.6, -R + 0.25, 1.25, (R - 0.25) * 2);
    ctx.fillStyle = 'rgba(116, 128, 120, 0.32)';
    ctx.fillRect(-4.2, -R + 0.25, 0.9, (R - 0.25) * 2);

    // 5) 后段线导导线管接口（Wire Dispenser Port：贴雷体侧后方的细管整流罩与出线套口）
    ctx.fillStyle = '#3b4541';
    ctx.strokeStyle = '#0c0f0e';
    ctx.lineWidth = 0.36;
    traceRoundRect(ctx, -18.6, 1.05, 5.4, 1.25, 0.35);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0d1211';
    ctx.beginPath();
    ctx.arc(-18.2, 1.68, 0.45, 0, Math.PI * 2);
    ctx.fill();
    // 导线接口铜色微接头环
    ctx.strokeStyle = '#9a8250';
    ctx.lineWidth = 0.32;
    ctx.beginPath();
    ctx.arc(-18.2, 1.68, 0.56, 0, Math.PI * 2);
    ctx.stroke();

    // 6) 极小号模板型号微标（MK-48）
    ctx.font = 'bold 1.85px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(196, 206, 198, 0.56)';
    ctx.fillText('MK-48', 3.0, -1.1);

    // 7) 钝圆声纳雷头 (+24.4 .. +30.0，平滑钝圆半球+深色声纳阵端面，绝非导弹尖头锥)
    const noseGrad = ctx.createLinearGradient(24.5, -R, 24.5, R);
    noseGrad.addColorStop(0.0, '#27302d');
    noseGrad.addColorStop(0.28, '#3d4843');
    noseGrad.addColorStop(0.65, '#212926');
    noseGrad.addColorStop(1.0, '#101413');
    ctx.fillStyle = noseGrad;
    ctx.strokeStyle = '#0b0e0d';
    ctx.lineWidth = 0.52;
    ctx.beginPath();
    ctx.moveTo(24.6, -R);
    ctx.bezierCurveTo(27.8, -R, 30.0, -R * 0.72, 30.0, 0);
    ctx.bezierCurveTo(30.0, R * 0.72, 27.8, R, 24.6, R);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 雷头前端扁平微弧声纳换能器暗面（标志性鱼雷圆钝声纳头特征）
    ctx.fillStyle = '#141918';
    ctx.strokeStyle = 'rgba(128, 142, 134, 0.30)';
    ctx.lineWidth = 0.32;
    ctx.beginPath();
    ctx.ellipse(29.05, 0, 0.75, R * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 细微服役擦痕差异
    ctx.fillStyle = 'rgba(176, 188, 180, 0.12)';
    for (let k = 0; k < 2; k++) {
        const mx = -8 + trolleyHash(seed + k * 7.3) * 26;
        const my = (trolleyHash(seed + k * 13.1) - 0.5) * 3.4;
        ctx.fillRect(mx, my, 1.4, 0.45);
    }

    ctx.restore();
}

// 5B. Mk 54 轻型鱼雷（12.75英寸级，基准 28.2×3.40px，浅灰雷体；鱼雷车与三叉戟车侧架共用同一绘制定义）
//     +x 为钝圆声纳雷头，-x 为尾部十字舵面与对转螺旋桨
export function drawMk54TorpedoFull(ctx, opts) {
    const cx = (opts && opts.cx) || 0;
    const cy = (opts && opts.cy) || 0;
    const scale = (opts && opts.scale !== undefined) ? opts.scale : 1.0;
    const L = ((opts && opts.length) || MK54_TORPEDO_SPEC.length) * scale;
    const D = ((opts && opts.diameter) || MK54_TORPEDO_SPEC.diameter) * scale;
    const angle = (opts && opts.angle) || 0;

    const sx = L / 28.2;
    const sy = D / 3.40;
    const R = 1.70; // 直径 3.40px

    ctx.save();
    ctx.translate(cx, cy);
    if (angle) ctx.rotate(angle);
    ctx.scale(sx, sy);

    // 0) 极细投射影
    if (opts && opts.castShadow) {
        const sh = opts.castShadow;
        ctx.fillStyle = `rgba(6, 8, 11, ${sh.alpha || 0.36})`;
        ctx.beginPath();
        ctx.ellipse(sh.dx || 0.8, sh.dy || 1.3, 13.4, R * 0.92, 0, 0, Math.PI * 2);
        ctx.fill();
    }

    // 1) 尾部对转双螺旋桨（-14.1 .. -12.6，暗青铜/钢色小桨叶，明确鱼雷推进器特征）
    ctx.fillStyle = '#8b7a52';
    ctx.strokeStyle = '#141618';
    ctx.lineWidth = 0.28;
    // 前后双排对转桨叶
    ctx.fillRect(-13.9, -1.25, 0.55, 2.50);
    ctx.fillRect(-13.1, -1.10, 0.55, 2.20);
    ctx.fillStyle = '#47505a';
    ctx.fillRect(-14.1, -0.32, 1.6, 0.64); // 桨毂尾轴

    // 2) 尾部十字安定舵面与护环 (-12.8 .. -10.0)
    ctx.fillStyle = '#5e6873';
    ctx.strokeStyle = '#12161b';
    ctx.lineWidth = 0.34;
    // 左右舵片
    ctx.fillRect(-12.5, -1.85, 2.4, 0.65);
    ctx.strokeRect(-12.5, -1.85, 2.4, 0.65);
    ctx.fillRect(-12.5, 1.20, 2.4, 0.65);
    ctx.strokeRect(-12.5, 1.20, 2.4, 0.65);
    // 尾舵护环细框
    ctx.strokeStyle = '#3b444e';
    ctx.lineWidth = 0.42;
    ctx.beginPath();
    ctx.moveTo(-12.2, -1.78); ctx.lineTo(-12.2, 1.78);
    ctx.stroke();

    // 3) 浅灰圆柱主雷体与微收尾锥 (-12.5 .. +11.4)
    const bodyGrad = ctx.createLinearGradient(0, -R, 0, R);
    bodyGrad.addColorStop(0.00, '#8894a0');
    bodyGrad.addColorStop(0.26, '#aeb9c4'); // 浅灰受光面（一眼与深色 Mk 48 区分）
    bodyGrad.addColorStop(0.58, '#85909c');
    bodyGrad.addColorStop(0.86, '#58626d');
    bodyGrad.addColorStop(1.00, '#363e47');

    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = '#141920';
    ctx.lineWidth = 0.44;
    ctx.beginPath();
    ctx.moveTo(-12.5, -0.95);
    ctx.lineTo(-9.2, -R);
    ctx.lineTo(11.3, -R);
    ctx.lineTo(11.3, R);
    ctx.lineTo(-9.2, R);
    ctx.lineTo(-12.5, 0.95);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 背脊垂直尾舵片
    ctx.fillStyle = '#9aa6b2';
    ctx.fillRect(-12.4, -0.28, 2.3, 0.56);

    // 雷体分段环缝 + 1 处克制暗黄细标识环
    ctx.strokeStyle = 'rgba(20, 26, 33, 0.55)';
    ctx.lineWidth = 0.36;
    ctx.beginPath();
    [-5.8, 1.2, 7.2].forEach((sxLine) => {
        ctx.moveTo(sxLine, -R + 0.12);
        ctx.lineTo(sxLine, R - 0.12);
    });
    ctx.stroke();
    ctx.fillStyle = 'rgba(176, 140, 48, 0.72)';
    ctx.fillRect(5.2, -R + 0.18, 0.95, (R - 0.18) * 2);

    // 4) 钝圆声纳雷头 (+11.2 .. +14.1，浅灰配深灰声纳端帽，非导弹尖锥)
    const noseGrad = ctx.createLinearGradient(11.2, -R, 11.2, R);
    noseGrad.addColorStop(0.0, '#727e8a');
    noseGrad.addColorStop(0.28, '#96a2ae');
    noseGrad.addColorStop(0.72, '#5c6671');
    noseGrad.addColorStop(1.0, '#363e46');
    ctx.fillStyle = noseGrad;
    ctx.strokeStyle = '#141920';
    ctx.lineWidth = 0.42;
    ctx.beginPath();
    ctx.moveTo(11.2, -R);
    ctx.bezierCurveTo(13.0, -R, 14.1, -R * 0.68, 14.1, 0);
    ctx.bezierCurveTo(14.1, R * 0.68, 13.0, R, 11.2, R);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 声纳头深色换能端盖
    ctx.fillStyle = '#38414a';
    ctx.beginPath();
    ctx.ellipse(13.55, 0, 0.45, R * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

// 5C. 三叉戟 II D5 潜射弹道导弹（基准 108.0×17.0px，严格实弹长径比 6.353:1，白体黑环钝圆整流罩）
//     +x 为钝圆头锥整流罩（含收起态气动尖顶盖），-x 为一级固体发动机暗色尾裙，绝无机翼/尾翼
export function drawTridentD5MissileFull(ctx, opts) {
    const cx = (opts && opts.cx) || 0;
    const cy = (opts && opts.cy) || 0;
    const scale = (opts && opts.scale !== undefined) ? opts.scale : 1.0;
    const L = ((opts && opts.length) || TRIDENT_D5_SPEC.length) * scale;
    const D = ((opts && opts.diameter) || TRIDENT_D5_SPEC.diameter) * scale;
    const angle = (opts && opts.angle) || 0;

    const sx = L / 108.0;
    const sy = D / 17.0;
    const R = 8.50; // 直径 17.0px（战斧 5.4px 的 3.15 倍，全场最大主体）

    ctx.save();
    ctx.translate(cx, cy);
    if (angle) ctx.rotate(angle);
    ctx.scale(sx, sy);

    // 0) 巨型弹体落在重型架上的厚重自投影
    if (opts && opts.castShadow) {
        const sh = opts.castShadow;
        ctx.fillStyle = `rgba(6, 8, 11, ${sh.alpha || 0.46})`;
        ctx.beginPath();
        ctx.ellipse(sh.dx || 2.0, sh.dy || 3.4, 52.0, R * 0.94, 0, 0, Math.PI * 2);
        ctx.fill();
    }

    // 1) 尾部一级发动机保护尾裙与凹陷喷口护盖 (-54.0 .. -47.2，暗石墨金属色，无火焰)
    const skirtGrad = ctx.createLinearGradient(0, -R * 0.95, 0, R * 0.95);
    skirtGrad.addColorStop(0.00, '#4a535e');
    skirtGrad.addColorStop(0.28, '#65707d');
    skirtGrad.addColorStop(0.65, '#343b44');
    skirtGrad.addColorStop(1.00, '#191e24');
    ctx.fillStyle = skirtGrad;
    ctx.strokeStyle = '#0e1216';
    ctx.lineWidth = 0.72;
    ctx.beginPath();
    ctx.moveTo(-47.2, -R * 0.98);
    ctx.lineTo(-52.8, -R * 0.88);
    ctx.lineTo(-52.8, R * 0.88);
    ctx.lineTo(-47.2, R * 0.98);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 尾端凹陷发动机喷口保护环（轻微斜视可见厚重深灰内壁与同心密封环，无火焰）
    ctx.fillStyle = '#12161b';
    ctx.strokeStyle = '#535e6b';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.ellipse(-52.9, 0, 1.35, R * 0.82, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(148, 160, 174, 0.42)';
    ctx.lineWidth = 0.48;
    ctx.beginPath();
    ctx.ellipse(-52.7, 0, 0.75, R * 0.52, 0, 0, Math.PI * 2);
    ctx.stroke();

    // 2) 巨型白色三级圆柱主体 (-47.2 .. +33.5，做旧哑光白带饱满圆柱明暗体积感)
    const bodyGrad = ctx.createLinearGradient(0, -R, 0, R);
    bodyGrad.addColorStop(0.00, '#c6cdd4');
    bodyGrad.addColorStop(0.20, '#ebeff2'); // 受光上弧饱满亮白高光
    bodyGrad.addColorStop(0.48, '#d4dbe2'); // 实物哑光白主面
    bodyGrad.addColorStop(0.78, '#95a0ac'); // 过渡灰影
    bodyGrad.addColorStop(1.00, '#525c67'); // 底部深阴影

    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = '#151a20';
    ctx.lineWidth = 0.78;
    ctx.fillRect(-47.2, -R, 80.8, R * 2);
    ctx.strokeRect(-47.2, -R, 80.8, R * 2);

    // 3) 钝圆大整流罩头锥 (+33.4 .. +54.0，标志性三叉戟宽钝圆卵形整流罩 + 顶部收起态气动减阻帽)
    const noseGrad = ctx.createLinearGradient(33.4, -R, 33.4, R);
    noseGrad.addColorStop(0.00, '#c4cbd3');
    noseGrad.addColorStop(0.22, '#eef2f5');
    noseGrad.addColorStop(0.54, '#d1d8e0');
    noseGrad.addColorStop(0.82, '#8d98a4');
    noseGrad.addColorStop(1.00, '#4c5661');

    ctx.fillStyle = noseGrad;
    ctx.strokeStyle = '#151a20';
    ctx.lineWidth = 0.78;
    ctx.beginPath();
    ctx.moveTo(33.4, -R);
    ctx.bezierCurveTo(43.8, -R * 0.98, 53.6, -R * 0.66, 54.0, 0);
    ctx.bezierCurveTo(53.6, R * 0.66, 43.8, R * 0.98, 33.4, R);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 整流罩顶部标志性扁圆气动减阻帽盖（Aerospike 收起保护帽，非尖刺）
    ctx.fillStyle = '#252c34';
    ctx.strokeStyle = '#101419';
    ctx.lineWidth = 0.45;
    ctx.beginPath();
    ctx.ellipse(53.35, 0, 0.85, 2.35, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#7f8b98';
    ctx.beginPath();
    ctx.ellipse(53.25, -0.45, 0.35, 1.05, 0, 0, Math.PI * 2);
    ctx.fill();

    // 整流罩柔和受光亮弧
    ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.beginPath();
    ctx.ellipse(42.5, -3.5, 6.2, 1.55, 0.14, 0, Math.PI * 2);
    ctx.fill();

    // 4) 标志性黑色环带（一级尾环、一/二级间黑环、二级/设备段黑环、整流罩分界黑环）
    //    带微圆柱高光衰减，确保黑环也贴合圆柱曲面而非纯黑贴片
    const drawBlackBand = (bx, bw) => {
        const bg = ctx.createLinearGradient(0, -R, 0, R);
        bg.addColorStop(0.00, '#222830');
        bg.addColorStop(0.24, '#363f4a');
        bg.addColorStop(0.58, '#1b2027');
        bg.addColorStop(1.00, '#0d1014');
        ctx.fillStyle = bg;
        ctx.fillRect(bx, -R + 0.25, bw, (R - 0.25) * 2);
    };
    drawBlackBand(-47.2, 2.8);  // 尾裙衔接黑环
    drawBlackBand(-15.5, 3.2);  // 一/二级级间主黑环
    drawBlackBand(16.0, 2.6);   // 二/三级设备舱黑环
    drawBlackBand(31.6, 2.3);   // 整流罩分界黑环

    // 5) 弹体分段线与级间螺栓法兰线（清晰的级间装配结构）
    ctx.strokeStyle = 'rgba(24, 30, 38, 0.56)';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    [-31.5, -13.9, 1.5, 17.3, 32.8, 41.8].forEach((sxLine) => {
        const halfH = sxLine > 33.4 ? (R * 0.84) : (R - 0.3);
        ctx.moveTo(sxLine, -halfH);
        ctx.lineTo(sxLine, halfH);
    });
    ctx.stroke();

    // 沿弹体背脊的纵贯外部电缆槽（Systems Tunnel / Raceway，真实 D5 标志性外凸细槽）
    ctx.fillStyle = '#aeb7c1';
    ctx.strokeStyle = 'rgba(24, 30, 38, 0.55)';
    ctx.lineWidth = 0.42;
    ctx.fillRect(-44.0, -1.05, 75.5, 2.1);
    ctx.strokeRect(-44.0, -1.05, 75.5, 2.1);
    ctx.fillStyle = 'rgba(248, 250, 252, 0.35)';
    ctx.fillRect(-43.5, -0.82, 74.5, 0.65);

    // 光学滚转测控黑白小方块（仅 1 处克制实弹涂装细节，位于设备舱前段 x=20..25）
    ctx.fillStyle = '#1b2027';
    ctx.fillRect(20.6, -5.6, 2.4, 2.2);
    ctx.fillRect(23.0, -3.4, 2.4, 2.2);
    ctx.fillStyle = 'rgba(240, 244, 248, 0.78)';
    ctx.fillRect(23.0, -5.6, 2.4, 2.2);
    ctx.fillRect(20.6, -3.4, 2.4, 2.2);

    // 两处齐平脐带/检修小口盖
    [-24.2, 8.2].forEach((hx) => {
        ctx.fillStyle = 'rgba(130, 140, 152, 0.28)';
        ctx.strokeStyle = 'rgba(28, 35, 43, 0.52)';
        ctx.lineWidth = 0.45;
        ctx.fillRect(hx - 2.4, 2.4, 4.8, 2.6);
        ctx.strokeRect(hx - 2.4, 2.4, 4.8, 2.6);
    });

    // 克制深灰小号型号喷字（UGM-133 D5 / US NAVY，无大字标语）
    ctx.font = 'bold 2.7px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(34, 42, 52, 0.72)';
    ctx.fillText('UGM-133 D5', -3.5, -4.35);
    ctx.font = 'bold 2.2px monospace';
    ctx.fillStyle = 'rgba(46, 55, 66, 0.62)';
    ctx.fillText('US NAVY', -31.0, 4.45);

    // 轻微服役搬运擦痕（破除纯白塑料感）
    ctx.fillStyle = 'rgba(42, 48, 56, 0.14)';
    [[-38, -5.2], [-8, 5.4], [11, -5.8], [26, 4.8]].forEach(([mx, my]) => {
        ctx.fillRect(mx, my, 3.2, 0.75);
    });

    ctx.restore();
}

// =========================================================================
// 六、鱼雷小车实装（左上占位：center=(364,199), 68×23px，2×Mk 48 + 2×Mk 54 混装）
//     同战斧车样板车架语言，分件留好（轮/转向/轮挡/收起态牵引杆/开放钢架/吊耳/附件/雷径鞍座与独立固定带）
// =========================================================================

function drawTorpedoTrolleyStatic(ctx, pose) {
    const hw = pose.frameLen * 0.5; // 34.0
    const hh = pose.frameWid * 0.5; // 11.5
    const wb = pose.wheelBaseHalf;  // 22.0
    const tr = pose.trackHalf;      // 11.2
    const railW = 2.3;
    const sh = shadowShift(4.6);

    ctx.save();
    ctx.translate(pose.centerS, pose.centerD);

    // --- 1) 整车接地影与四轮接触影（零悬空、零 shadowBlur） ---
    ctx.fillStyle = 'rgba(8, 6, 4, 0.34)';
    traceRoundRect(ctx, -hw + sh.ds, -hh + sh.dd, pose.frameLen, pose.frameWid + 1.0, 2.2);
    ctx.fill();
    ctx.fillStyle = 'rgba(6, 5, 4, 0.62)';
    [-wb, wb].forEach((wx) => {
        [-tr, tr].forEach((wy) => {
            ctx.beginPath();
            ctx.ellipse(wx + 0.5, wy + 0.85, 4.2, 1.95, 0, 0, Math.PI * 2);
            ctx.fill();
        });
    });

    // --- 2) 四轮实心工业轮、前后钢轴、前轮转向节与横向拉杆（停放态摆正） ---
    [-wb, wb].forEach((ax, idx) => {
        const isFront = idx === 1;
        ctx.fillStyle = '#2d353e';
        ctx.strokeStyle = CHASSIS_PALETTE.outline;
        ctx.lineWidth = 0.5;
        ctx.fillRect(ax - 0.95, -tr, 1.9, tr * 2);
        ctx.strokeRect(ax - 0.95, -tr, 1.9, tr * 2);
        if (isFront) {
            [-tr + 2.1, tr - 2.1].forEach((ky) => {
                ctx.fillStyle = '#4f5a66';
                ctx.fillRect(ax - 1.5, ky - 1.1, 3.0, 2.2);
                ctx.strokeStyle = '#687482';
                ctx.lineWidth = 0.9;
                ctx.beginPath();
                ctx.moveTo(ax, ky);
                ctx.lineTo(ax - 3.2, ky * 0.86);
                ctx.stroke();
            });
            ctx.strokeStyle = '#111519';
            ctx.lineWidth = 1.45;
            ctx.beginPath();
            ctx.moveTo(ax - 3.2, -(tr - 2.1) * 0.86);
            ctx.lineTo(ax - 3.2, (tr - 2.1) * 0.86);
            ctx.stroke();
            ctx.strokeStyle = '#8b97a4';
            ctx.lineWidth = 0.72;
            ctx.beginPath();
            ctx.moveTo(ax - 3.2, -(tr - 2.1) * 0.86);
            ctx.lineTo(ax - 3.2, (tr - 2.1) * 0.86);
            ctx.stroke();
            // 转向连杆连向车头支座
            ctx.strokeStyle = '#758290';
            ctx.lineWidth = 0.95;
            ctx.beginPath();
            ctx.moveTo(ax - 3.2, 0);
            ctx.lineTo(hw, 0);
            ctx.stroke();
        }
    });

    [-wb, wb].forEach((wx) => {
        [-tr, tr].forEach((wy) => {
            const isSouth = wy > 0;
            const tireL = 7.4;
            const tireW = 3.1;
            ctx.save();
            ctx.translate(wx, wy);
            const tg = ctx.createLinearGradient(0, -tireW * 0.5, 0, tireW * 0.5);
            tg.addColorStop(0.0, '#2a3037');
            tg.addColorStop(0.35, '#181c20');
            tg.addColorStop(1.0, '#0e1114');
            ctx.fillStyle = tg;
            ctx.strokeStyle = '#090b0d';
            ctx.lineWidth = 0.52;
            traceRoundRect(ctx, -tireL * 0.5, -tireW * 0.5, tireL, tireW, 0.85);
            ctx.fill();
            ctx.stroke();
            // 胎面横纹
            ctx.strokeStyle = 'rgba(56, 64, 72, 0.45)';
            ctx.lineWidth = 0.42;
            ctx.beginPath();
            for (let tx = -2.4; tx <= 2.4; tx += 1.2) {
                ctx.moveTo(tx, -tireW * 0.42);
                ctx.lineTo(tx, tireW * 0.42);
            }
            ctx.stroke();
            // 钢轮毂与轮轴螺栓端盖
            const hubY = isSouth ? (tireW * 0.5 - 0.35) : (-tireW * 0.5 - 0.72);
            ctx.fillStyle = '#5a6572';
            ctx.strokeStyle = '#111519';
            ctx.lineWidth = 0.4;
            ctx.fillRect(-1.9, hubY, 3.8, 1.05);
            ctx.strokeRect(-1.9, hubY, 3.8, 1.05);
            ctx.fillStyle = '#9aa6b4';
            ctx.fillRect(-0.7, hubY + 0.2, 1.4, 0.65);
            ctx.restore();
        });
    });

    // --- 3) 南侧前后双轮楔形防滑轮挡 + 提绳（紧卡两轮） ---
    [
        { x: -wb - 4.7, y: tr, dir: -1 },
        { x: wb + 4.7, y: tr, dir: 1 },
    ].forEach((c) => {
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.fillStyle = 'rgba(6, 5, 4, 0.50)';
        ctx.fillRect(-1.2 + 0.5, -1.5 + 0.6, 2.5, 3.2);
        ctx.fillStyle = '#9a7526';
        ctx.strokeStyle = '#14120d';
        ctx.lineWidth = 0.45;
        ctx.fillRect(-1.3, -1.45, 2.6, 2.9);
        ctx.strokeRect(-1.3, -1.45, 2.6, 2.9);
        ctx.fillStyle = '#181c20';
        ctx.fillRect(-0.35, -1.25, 0.7, 2.5);
        ctx.strokeStyle = '#8b7d65';
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        ctx.moveTo(c.dir * 1.25, 0.9);
        ctx.quadraticCurveTo(c.dir * 3.0, 2.3, c.dir * 1.9, 3.2);
        ctx.stroke();
        ctx.restore();
    });

    // --- 4) 车头收起靠车架的折叠态牵引杆（不侵入中上 20.7px 绿空档） ---
    ctx.save();
    [-3.6, 3.6].forEach((by) => {
        ctx.fillStyle = '#47515c';
        ctx.strokeStyle = CHASSIS_PALETTE.outline;
        ctx.lineWidth = 0.45;
        ctx.fillRect(hw - 0.9, by - 0.95, 2.1, 1.9);
        ctx.strokeRect(hw - 0.9, by - 0.95, 2.1, 1.9);
    });
    // 竖折锁紧在前端梁外侧的 A 字牵引臂与顶部牵引环（投影极窄，仅探出 +2.6px）
    ctx.strokeStyle = CHASSIS_PALETTE.outline;
    ctx.lineWidth = 2.0;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hw + 0.7, -3.6);
    ctx.lineTo(hw + 2.3, 0);
    ctx.lineTo(hw + 0.7, 3.6);
    ctx.stroke();
    ctx.strokeStyle = '#687480';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(hw + 0.7, -3.6);
    ctx.lineTo(hw + 2.3, 0);
    ctx.lineTo(hw + 0.7, 3.6);
    ctx.stroke();
    // 顶部收起锻钢牵引环与竖锁销
    ctx.strokeStyle = '#8b97a4';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.arc(hw + 2.3, 0, 1.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = CHASSIS_PALETTE.ochre;
    ctx.fillRect(hw + 0.7, -1.6, 0.85, 3.2);
    ctx.restore();

    // --- 5) 低矮开放式矩形钢车架（镂空可见地面，工字纵梁 + 6 道横梁 + X 交叉拉撑 + 隔档纵梁） ---
    // X 斜拉扁钢撑
    ctx.strokeStyle = '#2d353e';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(-22, -hh + railW); ctx.lineTo(0, hh - railW);
    ctx.moveTo(-22, hh - railW);  ctx.lineTo(0, -hh + railW);
    ctx.moveTo(0, -hh + railW);   ctx.lineTo(22, hh - railW);
    ctx.moveTo(0, hh - railW);    ctx.lineTo(22, -hh + railW);
    ctx.stroke();

    // 中南分舱纵梁（隔开北侧重型 Mk 48 槽位与南侧轻型 Mk 54 托架槽位）
    ctx.fillStyle = '#363f48';
    ctx.strokeStyle = CHASSIS_PALETTE.outline;
    ctx.lineWidth = 0.45;
    ctx.fillRect(-hw + 2.2, 3.2, pose.frameLen - 4.4, 1.65);
    ctx.strokeRect(-hw + 2.2, 3.2, pose.frameLen - 4.4, 1.65);

    // 6 道槽钢横梁
    const crossXs = [-hw + 1.3, -22.0, -14.5, 14.5, 22.0, hw - 1.3];
    crossXs.forEach((cx, ci) => {
        const isEnd = ci === 0 || ci === crossXs.length - 1;
        const cw = isEnd ? 2.5 : 2.1;
        const cg = ctx.createLinearGradient(cx - cw * 0.5, 0, cx + cw * 0.5, 0);
        cg.addColorStop(0.0, isEnd ? CHASSIS_PALETTE.rustLit : '#525d69');
        cg.addColorStop(0.5, isEnd ? CHASSIS_PALETTE.rustMid : '#3c454f');
        cg.addColorStop(1.0, isEnd ? CHASSIS_PALETTE.rustDeep : '#242b32');
        ctx.fillStyle = cg;
        ctx.strokeStyle = CHASSIS_PALETTE.outline;
        ctx.lineWidth = 0.5;
        ctx.fillRect(cx - cw * 0.5, -hh + 0.35, cw, pose.frameWid - 0.7);
        ctx.strokeRect(cx - cw * 0.5, -hh + 0.35, cw, pose.frameWid - 0.7);
    });

    // 南北主工字钢纵梁（同族工业灰/铁锈红涂装 + 加强筋角板 + 磨损掉漆）
    [-1, 1].forEach((sideSign) => {
        const y0 = sideSign < 0 ? -hh : (hh - railW);
        const rg = ctx.createLinearGradient(0, y0, 0, y0 + railW);
        rg.addColorStop(0.0, CHASSIS_PALETTE.rustHi);
        rg.addColorStop(0.45, CHASSIS_PALETTE.rustMid);
        rg.addColorStop(1.0, CHASSIS_PALETTE.rustDeep);
        ctx.fillStyle = rg;
        ctx.strokeStyle = CHASSIS_PALETTE.outline;
        ctx.lineWidth = 0.55;
        traceRoundRect(ctx, -hw, y0, pose.frameLen, railW, 0.65);
        ctx.fill();
        ctx.stroke();

        // 上翼缘受光棱
        ctx.fillStyle = 'rgba(214, 138, 106, 0.32)';
        ctx.fillRect(-hw + 1.0, y0 + 0.28, pose.frameLen - 2.0, 0.48);

        // 纵横交点焊接加强角板与螺栓点
        crossXs.forEach((cx) => {
            ctx.fillStyle = '#47525e';
            ctx.fillRect(cx - 0.85, y0 + 0.2, 1.7, railW - 0.4);
            ctx.fillStyle = '#9aa6b4';
            ctx.fillRect(cx - 0.28, y0 + 0.6, 0.56, 0.56);
        });
        // 克制掉漆露钢
        ctx.fillStyle = 'rgba(156, 168, 180, 0.44)';
        [-31, -6, 12, 29].forEach((wx) => {
            ctx.fillRect(wx, y0 + (sideSign > 0 ? railW - 0.55 : 0.08), 1.6, 0.42);
        });
    });

    // 四角短警示角标
    [[-hw, -hh], [hw - 2.9, -hh], [-hw, hh - 2.3], [hw - 2.9, hh - 2.3]].forEach(([cx, cy]) => {
        ctx.fillStyle = CHASSIS_PALETTE.ochre;
        ctx.fillRect(cx + 0.4, cy + 0.38, 2.1, 1.55);
        ctx.fillStyle = '#181a1d';
        ctx.fillRect(cx + 1.15, cy + 0.38, 0.68, 1.55);
    });

    // 南纵梁模板功能喷字（ORD-02 / MAX 4.5T / CG）
    ctx.font = 'bold 1.85px monospace';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(222, 226, 220, 0.72)';
    ctx.fillText('ORD-02', -12.5, hh - 1.12);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(218, 178, 72, 0.72)';
    ctx.fillText('MAX 4.5T', 13.0, hh - 1.12);
    ctx.strokeStyle = 'rgba(224, 192, 92, 0.76)';
    ctx.lineWidth = 0.4;
    ctx.beginPath();
    ctx.arc(0, hh - 1.12, 0.85, 0, Math.PI * 2);
    ctx.moveTo(-1.3, hh - 1.12); ctx.lineTo(1.3, hh - 1.12);
    ctx.moveTo(0, hh - 2.2); ctx.lineTo(0, hh - 0.1);
    ctx.stroke();

    // --- 6) 四角承力吊耳（厚耳板 + 销孔 + 卸扣 + 吊点三角） ---
    [-pose.lugOffsetX, pose.lugOffsetX].forEach((px) => {
        [-1, 1].forEach((sideSign) => {
            const py = sideSign * pose.lugOffsetY;
            ctx.save();
            ctx.translate(px, py);
            ctx.fillStyle = '#4e5965';
            ctx.strokeStyle = CHASSIS_PALETTE.outline;
            ctx.lineWidth = 0.45;
            ctx.beginPath();
            ctx.moveTo(-2.2, -sideSign * 0.85);
            ctx.lineTo(2.2, -sideSign * 0.85);
            ctx.lineTo(1.5, sideSign * 1.35);
            ctx.lineTo(-1.5, sideSign * 1.35);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#111519';
            ctx.beginPath();
            ctx.arc(0, sideSign * 0.4, 0.55, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#9aa7b5';
            ctx.lineWidth = 0.55;
            ctx.beginPath();
            ctx.arc(0, sideSign * 0.9, 0.82, sideSign > 0 ? 0.1 : Math.PI + 0.1, sideSign > 0 ? Math.PI - 0.1 : Math.PI * 2 - 0.1);
            ctx.stroke();
            ctx.fillStyle = 'rgba(210, 168, 54, 0.78)';
            ctx.beginPath();
            ctx.moveTo(0, -sideSign * 0.95);
            ctx.lineTo(-0.85, -sideSign * 1.9);
            ctx.lineTo(0.85, -sideSign * 1.9);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        });
    });

    // --- 7) 克制侧挂附件（西北接线盒+接地线、西南小型红灭火器、侧手刹拉杆，不堆满） ---
    // 西北静电接地/接线盒
    const jbX = -30.5;
    const jbY = -hh + 0.35;
    ctx.fillStyle = '#2d373d';
    ctx.strokeStyle = CHASSIS_PALETTE.outline;
    ctx.lineWidth = 0.45;
    traceRoundRect(ctx, jbX, jbY, 5.0, 2.9, 0.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#101518';
    ctx.beginPath();
    ctx.arc(jbX + 1.35, jbY + 1.65, 0.58, 0, Math.PI * 2);
    ctx.fill();
    // 拖地接地电缆与铜夹
    ctx.strokeStyle = '#15191d';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(jbX + 0.6, jbY);
    ctx.quadraticCurveTo(jbX - 2.6, jbY - 2.2, jbX - 4.8, jbY - 1.2);
    ctx.stroke();
    ctx.fillStyle = '#b88a38';
    ctx.fillRect(jbX - 5.6, jbY - 1.65, 1.2, 0.8);

    // 西南小型红色海军灭火器（卧挂于南侧西端端梁内侧）
    const feX = -32.2;
    const feY = hh - 3.95;
    const feGrad = ctx.createLinearGradient(0, feY, 0, feY + 2.0);
    feGrad.addColorStop(0.0, '#c23b30');
    feGrad.addColorStop(0.5, '#96271e');
    feGrad.addColorStop(1.0, '#5a1611');
    ctx.fillStyle = feGrad;
    ctx.strokeStyle = '#140c0b';
    ctx.lineWidth = 0.4;
    traceRoundRect(ctx, feX, feY, 4.2, 2.0, 0.65);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1c2024';
    ctx.fillRect(feX + 4.0, feY + 0.35, 0.9, 1.3);

    // 南侧机械手刹拉杆
    ctx.fillStyle = '#333b44';
    ctx.fillRect(6.2, hh - 0.25, 3.0, 1.25);
    ctx.strokeStyle = '#8b96a3';
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.moveTo(7.7, hh + 0.35);
    ctx.lineTo(5.1, hh + 1.75);
    ctx.stroke();

    // --- 8) 载荷：2 枚 Mk 48 ADCAP 重型鱼雷（北/中并排）+ 2 枚 Mk 54 轻型鱼雷（南侧纵列双位） ---
    //     四枚全部完整无遮挡、雷径与长度对比一目了然，全部雷头朝 +s (东南艇艏方向)
    const drawTorpSaddle = (x, yVis, radius, accentRust) => {
        const padW = radius > 2.2 ? 3.4 : 2.3;
        const padH = radius * 2 + 1.5;
        ctx.fillStyle = '#343d46';
        ctx.strokeStyle = CHASSIS_PALETTE.outline;
        ctx.lineWidth = 0.42;
        ctx.fillRect(x - padW * 0.44, yVis - padH * 0.56, padW * 0.88, padH * 1.12);
        ctx.strokeRect(x - padW * 0.44, yVis - padH * 0.56, padW * 0.88, padH * 1.12);
        ctx.fillStyle = accentRust ? CHASSIS_PALETTE.rustLit : '#525d69';
        traceRoundRect(ctx, x - padW * 0.5, yVis - padH * 0.5, padW, padH, 0.55);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = CHASSIS_PALETTE.rubber;
        ctx.fillRect(x - padW * 0.34, yVis - padH * 0.44, padW * 0.68, padH * 0.88);
    };
    const drawTorpStrap = (x, yVis, diameter) => {
        const r = diameter * 0.5;
        const sw = diameter > 4.5 ? 1.35 : 0.95;
        ctx.fillStyle = 'rgba(8, 10, 14, 0.32)';
        ctx.fillRect(x - sw * 0.5 + 0.4, yVis - r + 0.2, sw, diameter);
        ctx.fillStyle = '#2b332d';
        ctx.strokeStyle = '#0c0f0d';
        ctx.lineWidth = 0.35;
        ctx.fillRect(x - sw * 0.5, yVis - r - 0.35, sw, diameter + 0.7);
        ctx.strokeRect(x - sw * 0.5, yVis - r - 0.35, sw, diameter + 0.7);
        // 金属棘轮张紧锁扣（位于南近侧）
        ctx.fillStyle = '#8b97a4';
        ctx.strokeStyle = '#12161b';
        ctx.lineWidth = 0.32;
        ctx.fillRect(x - sw * 0.72, yVis + r - 0.75, sw * 1.44, 1.45);
        ctx.strokeRect(x - sw * 0.72, yVis + r - 0.75, sw * 1.44, 1.45);
    };

    const mk48SaddleXs = [-14.5, 14.5];
    const mk48Y1 = -6.9; // 北槽 Mk 48（占 -9.68 .. -4.12）
    const mk48Y2 = -0.1; // 中槽 Mk 48（占 -2.88 .. +2.68，与北槽留 1.24px 清晰槽隙）

    // 8A. 北槽 Mk 48 ADCAP 重型鱼雷 #1
    mk48SaddleXs.forEach((sx) => drawTorpSaddle(sx, mk48Y1, MK48_TORPEDO_SPEC.diameter * 0.5, false));
    drawMk48TorpedoFull(ctx, {
        cx: 0,
        cy: mk48Y1,
        seed: 481,
        castShadow: { dx: 1.0, dy: 1.7, alpha: 0.36 },
    });
    mk48SaddleXs.forEach((sx) => drawTorpStrap(sx, mk48Y1, MK48_TORPEDO_SPEC.diameter));

    // 8B. 中槽 Mk 48 ADCAP 重型鱼雷 #2
    mk48SaddleXs.forEach((sx) => drawTorpSaddle(sx, mk48Y2, MK48_TORPEDO_SPEC.diameter * 0.5, false));
    drawMk48TorpedoFull(ctx, {
        cx: 0,
        cy: mk48Y2,
        seed: 482,
        castShadow: { dx: 1.0, dy: 1.7, alpha: 0.38 },
    });
    mk48SaddleXs.forEach((sx) => drawTorpStrap(sx, mk48Y2, MK48_TORPEDO_SPEC.diameter));

    // 8C. 南侧轻型鱼雷专用托架：2 枚 Mk 54 轻型鱼雷纵列排布（复用 drawMk54TorpedoFull，无遮挡）
    const mk54Y = 6.55; // 占 +4.85 .. +8.25，与 Mk 48 #2 留 2.17px 隔档，且南纵梁完全露出
    [-16.6, 16.6].forEach((mx) => {
        const sxs = [mx - 6.8, mx + 6.8];
        sxs.forEach((sx) => drawTorpSaddle(sx, mk54Y, MK54_TORPEDO_SPEC.diameter * 0.5, true));
        drawMk54TorpedoFull(ctx, {
            cx: mx,
            cy: mk54Y,
            castShadow: { dx: 0.7, dy: 1.2, alpha: 0.34 },
        });
        sxs.forEach((sx) => drawTorpStrap(sx, mk54Y, MK54_TORPEDO_SPEC.diameter));
    });

    ctx.restore();
}

// =========================================================================
// 七、三叉戟重型小车实装（下排占位：center=(390,236), 116×27px，1×Trident II D5 + 2×Mk 54 侧架）
//     明显更粗壮的重型运输车架 + 3 道重型深抱弧形鞍座与加宽固定带 + 南侧悬臂轻雷侧架（复用 Mk 54）
// =========================================================================

// 三叉戟小车实时同步运动状态（共用 getEastDockSyncTraverseState 四时点 T0/T1/T2/T3，零独立计时器、零漂移）
export function getTridentTrolleyCycleState(time, opsState) {
    const P = TRIDENT_TROLLEY_POSE;
    const sync = getEastDockSyncTraverseState(time, opsState);
    const deltaS = P.destCenterS - P.startCenterS; // +48.0 px (去程向右驶入目标位)
    const centerS = P.startCenterS + deltaS * sync.progress;
    const travelDisp = centerS - P.startCenterS;

    // 沿 +s 方向的归一化加速度（去程起步加速 > 0，去程刹车 < 0；回程起步 < 0，回程刹车 > 0）
    const accelS = sync.signedAccelNorm;
    const settleS = sync.settleRing;

    // 1) 克制的重型惯性纵倾（起步微仰/刹车微沉，最大约 ±0.26°；三叉戟与侧挂轻雷随刚性捆扎一同微倾，绝不滑移跳动）
    const pitchRad = Math.max(-0.0052, Math.min(0.0052, -accelS * 0.0044 - settleS * 0.0018));
    // 2) 重型实心胎与悬架微压/回弹（垂直位移 <= 0.34px，极克制无弹簧感）
    const suspDy = Math.max(-0.22, Math.min(0.36, Math.abs(accelS) * 0.30 + settleS * 0.14));

    return {
        ...sync,
        centerS,
        travelDisp,
        accelS,
        pitchRad,
        suspDy,
    };
}

// 7A. 三叉戟重型小车实时地面投影（随车位移与微悬架起伏同步更新，零 shadowBlur）
function drawTridentTrolleyShadow(ctx, pose, dyn) {
    const hw = pose.frameLen * 0.5; // 58.0
    const hh = pose.frameWid * 0.5; // 13.5
    const wb = pose.wheelBaseHalf;  // 39.0
    const tr = pose.trackHalf;      // 13.3
    const cs = (dyn && dyn.centerS !== undefined) ? dyn.centerS : pose.centerS;
    const suspDy = (dyn && dyn.suspDy) || 0;
    const sh = shadowShift(Math.max(4.5, 6.2 - suspDy * 1.6));

    ctx.save();
    ctx.translate(cs, pose.centerD);

    // 整车底盘落地影、四只重型宽胎接触影与牵引杆影
    ctx.fillStyle = 'rgba(7, 5, 4, 0.38)';
    traceRoundRect(ctx, -hw + sh.ds, -hh + sh.dd, pose.frameLen, pose.frameWid + 1.2, 2.8);
    ctx.fill();
    ctx.fillStyle = 'rgba(5, 4, 3, 0.66)';
    [-wb, wb].forEach((wx) => {
        [-tr, tr].forEach((wy) => {
            ctx.beginPath();
            ctx.ellipse(wx + 0.65, wy + 1.0, 6.2, 2.45, 0, 0, Math.PI * 2);
            ctx.fill();
        });
    });
    // 放下态重型短牵引杆地面影
    ctx.strokeStyle = 'rgba(6, 5, 4, 0.45)';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hw + 0.6, -4.4 + 1.1);
    ctx.lineTo(hw + pose.towBarLen + 0.6, 1.1);
    ctx.lineTo(hw + 0.6, 4.4 + 1.1);
    ctx.stroke();
    ctx.restore();
}

// 7B. 三叉戟重型小车动态四轮与转向桥（轮胎粗胎纹与车体实际位移 1:1 真实滚动，前转向轮保持直行不晃，停稳即静）
function drawTridentTrolleyWheels(ctx, pose, dyn) {
    const hw = pose.frameLen * 0.5; // 58.0
    const wb = pose.wheelBaseHalf;  // 39.0
    const tr = pose.trackHalf;      // 13.3
    const cs = (dyn && dyn.centerS !== undefined) ? dyn.centerS : pose.centerS;
    const travelDisp = (dyn && dyn.travelDisp !== undefined) ? dyn.travelDisp : 0;

    // 胎纹滚动相位严格锁定实际位移 travelDisp（向右时胎顶纹路向前滚动，向左时反向滚动，静止即定格）
    const treadPitch = 1.52;
    const treadPhase = ((travelDisp * 0.92) % treadPitch + treadPitch) % treadPitch;

    ctx.save();
    ctx.translate(cs, pose.centerD);

    // 粗钢轴、前轮转向节与横向转向拉杆（直行锁定，无转向晃动）
    [-wb, wb].forEach((ax, idx) => {
        const isFront = idx === 1;
        ctx.fillStyle = '#29313a';
        ctx.strokeStyle = CHASSIS_PALETTE.outline;
        ctx.lineWidth = 0.6;
        ctx.fillRect(ax - 1.35, -tr, 2.7, tr * 2);
        ctx.strokeRect(ax - 1.35, -tr, 2.7, tr * 2);
        ctx.fillStyle = '#5d6875';
        ctx.fillRect(ax - 0.55, -tr + 1.2, 0.65, tr * 2 - 2.4);

        if (isFront) {
            [-tr + 2.5, tr - 2.5].forEach((ky) => {
                ctx.fillStyle = '#4c5763';
                ctx.strokeStyle = CHASSIS_PALETTE.outline;
                ctx.lineWidth = 0.5;
                traceRoundRect(ctx, ax - 2.1, ky - 1.4, 4.2, 2.8, 0.5);
                ctx.fill();
                ctx.stroke();
                ctx.strokeStyle = '#6b7785';
                ctx.lineWidth = 1.15;
                ctx.beginPath();
                ctx.moveTo(ax, ky);
                ctx.lineTo(ax - 4.2, ky * 0.86);
                ctx.stroke();
            });
            ctx.strokeStyle = '#111519';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(ax - 4.2, -(tr - 2.5) * 0.86);
            ctx.lineTo(ax - 4.2, (tr - 2.5) * 0.86);
            ctx.stroke();
            ctx.strokeStyle = '#8b97a4';
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            ctx.moveTo(ax - 4.2, -(tr - 2.5) * 0.86);
            ctx.lineTo(ax - 4.2, (tr - 2.5) * 0.86);
            ctx.stroke();
            ctx.strokeStyle = '#758290';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(ax - 4.2, 0);
            ctx.lineTo(hw, 0);
            ctx.stroke();
        }
    });

    // 四只重型实心宽胎（胎纹按真实轮周滚动，带高对比度抓地纹确保慢速移动也可清晰辨识转动）
    [-wb, wb].forEach((wx) => {
        [-tr, tr].forEach((wy) => {
            const isSouth = wy > 0;
            const tireL = 11.2;
            const tireW = 4.1;
            ctx.save();
            ctx.translate(wx, wy);
            const tg = ctx.createLinearGradient(0, -tireW * 0.5, 0, tireW * 0.5);
            tg.addColorStop(0.0, '#2a3037');
            tg.addColorStop(0.35, '#171b1f');
            tg.addColorStop(1.0, '#0d1013');
            ctx.fillStyle = tg;
            ctx.strokeStyle = '#080a0c';
            ctx.lineWidth = 0.62;
            traceRoundRect(ctx, -tireL * 0.5, -tireW * 0.5, tireL, tireW, 1.05);
            ctx.fill();
            ctx.stroke();

            // 真实滚动双排防滑粗胎纹（随 treadPhase 连续推移）
            ctx.strokeStyle = 'rgba(78, 88, 98, 0.62)';
            ctx.lineWidth = 0.58;
            ctx.beginPath();
            for (let tx = -4.5 + treadPhase; tx <= 4.5; tx += treadPitch) {
                ctx.moveTo(tx, -tireW * 0.42);
                ctx.lineTo(tx, tireW * 0.42);
            }
            ctx.stroke();

            // 重型钢轮毂与多栓端盖
            const hubY = isSouth ? (tireW * 0.5 - 0.45) : (-tireW * 0.5 - 0.9);
            ctx.fillStyle = '#5c6774';
            ctx.strokeStyle = '#111519';
            ctx.lineWidth = 0.48;
            ctx.fillRect(-2.7, hubY, 5.4, 1.35);
            ctx.strokeRect(-2.7, hubY, 5.4, 1.35);
            ctx.fillStyle = '#a0acb9';
            ctx.fillRect(-0.95, hubY + 0.25, 1.9, 0.85);
            ctx.restore();
        });
    });

    ctx.restore();
}

// 7C. 三叉戟重型小车上装车架 + 捆扎三叉戟 II D5 + 2 枚 Mk 54 侧架（以 (0,0) 为中心供 2x 局部精灵烘焙；
//     因本车已投入循环行进作业，不再在地面放置轮挡，防止轮挡随车滑移或被碾压）
function drawTridentTrolleyUpperBodyLocal(ctx, pose) {
    const hw = pose.frameLen * 0.5; // 58.0
    const hh = pose.frameWid * 0.5; // 13.5
    const wb = pose.wheelBaseHalf;  // 39.0
    const tr = pose.trackHalf;      // 13.3
    const railW = 3.1;              // 较战斧/鱼雷车更厚重的双翼缘重型纵梁

    ctx.save();

    // --- 4) 车头放下态重型 A 字牵引杆 + 锻钢牵引环（仅伸出 8.5px） ---
    const tipX = hw + pose.towBarLen;
    [-4.4, 4.4].forEach((by) => {
        ctx.fillStyle = '#47515c';
        ctx.strokeStyle = CHASSIS_PALETTE.outline;
        ctx.lineWidth = 0.58;
        ctx.fillRect(hw - 1.2, by - 1.25, 2.9, 2.5);
        ctx.strokeRect(hw - 1.2, by - 1.25, 2.9, 2.5);
    });
    ctx.strokeStyle = CHASSIS_PALETTE.outline;
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(hw + 0.8, -4.4);
    ctx.lineTo(tipX - 2.0, 0);
    ctx.lineTo(hw + 0.8, 4.4);
    ctx.stroke();
    ctx.strokeStyle = '#626d78';
    ctx.lineWidth = 1.45;
    ctx.beginPath();
    ctx.moveTo(hw + 0.8, -4.4);
    ctx.lineTo(tipX - 2.0, 0);
    ctx.lineTo(hw + 0.8, 4.4);
    ctx.stroke();
    ctx.strokeStyle = CHASSIS_PALETTE.ochre;
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(tipX - 4.6, -1.1); ctx.lineTo(tipX - 3.0, -0.45);
    ctx.moveTo(tipX - 4.6, 1.1);  ctx.lineTo(tipX - 3.0, 0.45);
    ctx.stroke();
    // 末端重型锻钢牵引环
    ctx.strokeStyle = CHASSIS_PALETTE.outline;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(tipX, 0, 2.05, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#828e9b';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.arc(tipX, 0, 2.05, 0, Math.PI * 2);
    ctx.stroke();

    // --- 5) 重型加强开放式矩形钢架（粗壮工字纵梁 + 7 道重型横梁 + 桁架斜撑 + 南侧轻雷副纵梁） ---
    // 重型桁架斜撑（镂空透见底面混凝土，绝非实心钢板）
    ctx.strokeStyle = '#293139';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    [-39, 0].forEach((bx) => {
        ctx.moveTo(bx, -hh + railW); ctx.lineTo(bx + 39, hh - railW);
        ctx.moveTo(bx, hh - railW);  ctx.lineTo(bx + 39, -hh + railW);
    });
    ctx.stroke();

    // 中央承重双脊梁（承载三叉戟 3 道重型主鞍座）
    ctx.fillStyle = '#333b44';
    ctx.strokeStyle = CHASSIS_PALETTE.outline;
    ctx.lineWidth = 0.55;
    ctx.fillRect(-hw + 3.0, -5.0, pose.frameLen - 6.0, 2.6);
    ctx.strokeRect(-hw + 3.0, -5.0, pose.frameLen - 6.0, 2.6);
    // 南侧轻型鱼雷侧架副纵梁 (y ≈ +6.6)
    ctx.fillStyle = '#3a434d';
    ctx.fillRect(-hw + 14.0, 6.0, pose.frameLen - 28.0, 1.65);
    ctx.strokeRect(-hw + 14.0, 6.0, pose.frameLen - 28.0, 1.65);

    // 7 道重型槽钢横梁（两端加强端梁 + 前后轴梁 + 3 道三叉戟主鞍座承重横梁）
    const crossXs = [-hw + 1.8, -39.0, -28.0, 0.0, 28.0, 39.0, hw - 1.8];
    crossXs.forEach((cx, ci) => {
        const isEnd = ci === 0 || ci === crossXs.length - 1;
        const isSaddleBeam = ci === 2 || ci === 3 || ci === 4;
        const cw = isEnd ? 3.6 : (isSaddleBeam ? 3.2 : 2.7);
        const cg = ctx.createLinearGradient(cx - cw * 0.5, 0, cx + cw * 0.5, 0);
        cg.addColorStop(0.0, isEnd ? CHASSIS_PALETTE.rustLit : '#54606c');
        cg.addColorStop(0.5, isEnd ? CHASSIS_PALETTE.rustMid : '#3d4650');
        cg.addColorStop(1.0, isEnd ? CHASSIS_PALETTE.rustDeep : '#232a31');
        ctx.fillStyle = cg;
        ctx.strokeStyle = CHASSIS_PALETTE.outline;
        ctx.lineWidth = 0.62;
        ctx.fillRect(cx - cw * 0.5, -hh + 0.4, cw, pose.frameWid - 0.8);
        ctx.strokeRect(cx - cw * 0.5, -hh + 0.4, cw, pose.frameWid - 0.8);
    });

    // 南北主重型工字钢纵梁（厚重双翼缘铁锈红/灰钢 + 密集肋板与螺栓 + 克制掉漆磨损）
    [-1, 1].forEach((sideSign) => {
        const y0 = sideSign < 0 ? -hh : (hh - railW);
        const rg = ctx.createLinearGradient(0, y0, 0, y0 + railW);
        rg.addColorStop(0.0, CHASSIS_PALETTE.rustHi);
        rg.addColorStop(0.45, CHASSIS_PALETTE.rustMid);
        rg.addColorStop(1.0, CHASSIS_PALETTE.rustDeep);
        ctx.fillStyle = rg;
        ctx.strokeStyle = CHASSIS_PALETTE.outline;
        ctx.lineWidth = 0.72;
        traceRoundRect(ctx, -hw, y0, pose.frameLen, railW, 0.85);
        ctx.fill();
        ctx.stroke();

        // 工字钢上翼缘受光棱与内侧槽影
        ctx.fillStyle = 'rgba(214, 138, 106, 0.34)';
        ctx.fillRect(-hw + 1.4, y0 + 0.38, pose.frameLen - 2.8, 0.62);
        ctx.fillStyle = 'rgba(16, 12, 10, 0.52)';
        ctx.fillRect(-hw + 1.8, sideSign < 0 ? (y0 + railW - 0.9) : (y0 + 0.28), pose.frameLen - 3.6, 0.62);

        // 沿线焊接加强角板与双螺栓
        crossXs.forEach((cx) => {
            ctx.fillStyle = '#47525e';
            ctx.strokeStyle = '#12161b';
            ctx.lineWidth = 0.45;
            ctx.fillRect(cx - 1.2, y0 + 0.25, 2.4, railW - 0.5);
            ctx.strokeRect(cx - 1.2, y0 + 0.25, 2.4, railW - 0.5);
            ctx.fillStyle = '#9aa6b4';
            ctx.fillRect(cx - 0.35, y0 + 0.7, 0.7, 0.7);
            ctx.fillRect(cx - 0.35, y0 + railW - 1.4, 0.7, 0.7);
        });
        // 克制掉漆磨损金属露底
        ctx.fillStyle = 'rgba(156, 168, 180, 0.44)';
        [-52, -16, 14, 49].forEach((wx) => {
            ctx.fillRect(wx, y0 + (sideSign > 0 ? railW - 0.65 : 0.1), 2.3, 0.52);
        });
    });

    // 四角防撞警示角标
    [[-hw, -hh], [hw - 3.8, -hh], [-hw, hh - 3.1], [hw - 3.8, hh - 3.1]].forEach(([cx, cy]) => {
        ctx.fillStyle = CHASSIS_PALETTE.ochre;
        ctx.fillRect(cx + 0.5, cy + 0.48, 2.8, 2.1);
        ctx.fillStyle = '#181a1d';
        ctx.fillRect(cx + 1.5, cy + 0.48, 0.9, 2.1);
    });

    // 南重型纵梁模板功能喷字（ORD-03 / MAX 18T / CG）
    ctx.font = 'bold 2.25px monospace';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(222, 226, 220, 0.74)';
    ctx.fillText('ORD-03', -20.5, hh - 1.55);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(218, 178, 72, 0.76)';
    ctx.fillText('MAX 18T', 21.5, hh - 1.55);
    ctx.strokeStyle = 'rgba(224, 192, 92, 0.78)';
    ctx.lineWidth = 0.48;
    ctx.beginPath();
    ctx.arc(0, hh - 1.55, 1.05, 0, Math.PI * 2);
    ctx.moveTo(-1.65, hh - 1.55); ctx.lineTo(1.65, hh - 1.55);
    ctx.moveTo(0, hh - 2.9); ctx.lineTo(0, hh - 0.2);
    ctx.stroke();

    // --- 6) 四角重型承力吊耳（加厚梯形耳板 + 加强圆环 + 销孔 + 锻钢卸扣 + 吊点三角标） ---
    [-pose.lugOffsetX, pose.lugOffsetX].forEach((px) => {
        [-1, 1].forEach((sideSign) => {
            const py = sideSign * pose.lugOffsetY;
            ctx.save();
            ctx.translate(px, py);
            ctx.fillStyle = '#4e5965';
            ctx.strokeStyle = CHASSIS_PALETTE.outline;
            ctx.lineWidth = 0.58;
            ctx.beginPath();
            ctx.moveTo(-3.1, -sideSign * 1.15);
            ctx.lineTo(3.1, -sideSign * 1.15);
            ctx.lineTo(2.1, sideSign * 1.85);
            ctx.lineTo(-2.1, sideSign * 1.85);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#73808d';
            ctx.beginPath();
            ctx.arc(0, sideSign * 0.52, 1.35, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#111519';
            ctx.beginPath();
            ctx.arc(0, sideSign * 0.52, 0.70, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#9aa7b5';
            ctx.lineWidth = 0.72;
            ctx.beginPath();
            ctx.arc(0, sideSign * 1.15, 1.1, sideSign > 0 ? 0.1 : Math.PI + 0.1, sideSign > 0 ? Math.PI - 0.1 : Math.PI * 2 - 0.1);
            ctx.stroke();
            ctx.fillStyle = 'rgba(210, 168, 54, 0.80)';
            ctx.beginPath();
            ctx.moveTo(0, -sideSign * 1.3);
            ctx.lineTo(-1.1, -sideSign * 2.55);
            ctx.lineTo(1.1, -sideSign * 2.55);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        });
    });

    // --- 7) 克制侧挂附件（西北接地接线盒+接地线、西南红灭火器、东南工具箱、侧手刹拉杆，至多各一） ---
    // 西北静电接地/遥测接线盒
    const jbX = -53.2;
    const jbY = -hh + 0.45;
    ctx.fillStyle = '#2d373d';
    ctx.strokeStyle = CHASSIS_PALETTE.outline;
    ctx.lineWidth = 0.55;
    traceRoundRect(ctx, jbX, jbY, 6.4, 3.6, 0.6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#101518';
    ctx.beginPath();
    ctx.arc(jbX + 1.65, jbY + 2.1, 0.72, 0, Math.PI * 2);
    ctx.fill();
    // 接地线收拢挂钩（行进车将黄铜接地夹盘扣于车尾西梁内侧，不拖地不超黄线框）
    ctx.strokeStyle = '#15191d';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(jbX + 0.5, jbY + 1.0);
    ctx.quadraticCurveTo(jbX - 2.0, jbY + 1.6, jbX - 2.8, jbY + 3.1);
    ctx.stroke();
    ctx.fillStyle = '#b88a38';
    ctx.fillRect(jbX - 3.6, jbY + 2.6, 1.4, 0.95);

    // 新增实件：车头东北角护框上的小型行车警示灯座（用于三叉戟重型载具移动预告与行驶警示，停稳熄灭）
    const wbx = 53.6;
    const wby = -hh + 2.1;
    ctx.fillStyle = '#1e252c';
    ctx.strokeStyle = '#0c1014';
    ctx.lineWidth = 0.52;
    ctx.beginPath();
    ctx.arc(wbx, wby, 1.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#5a3a14';
    ctx.beginPath();
    ctx.arc(wbx, wby, 0.92, 0, Math.PI * 2);
    ctx.fill();

    // 西南红灭火器（一具）
    const feX = -53.5;
    const feY = hh - 5.4;
    const feGrad = ctx.createLinearGradient(0, feY, 0, feY + 2.4);
    feGrad.addColorStop(0.0, '#c23b30');
    feGrad.addColorStop(0.5, '#96271e');
    feGrad.addColorStop(1.0, '#5a1611');
    ctx.fillStyle = feGrad;
    ctx.strokeStyle = '#140c0b';
    ctx.lineWidth = 0.48;
    traceRoundRect(ctx, feX, feY, 5.4, 2.4, 0.8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1c2024';
    ctx.fillRect(feX + 5.2, feY + 0.45, 1.15, 1.5);

    // 东南紧凑钢制工具/销栓箱（一个）
    const tbX = 46.2;
    const tbY = hh - 6.3;
    ctx.fillStyle = '#36413b';
    ctx.strokeStyle = CHASSIS_PALETTE.outline;
    ctx.lineWidth = 0.55;
    traceRoundRect(ctx, tbX, tbY, 6.8, 3.4, 0.55);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#4e5d55';
    ctx.fillRect(tbX + 0.6, tbY + 0.45, 5.6, 0.85);
    ctx.fillStyle = '#9aa6b2';
    ctx.fillRect(tbX + 2.4, tbY + 1.5, 2.0, 0.65);

    // 南侧机械手刹拉杆
    ctx.fillStyle = '#333b44';
    ctx.strokeStyle = CHASSIS_PALETTE.outline;
    ctx.lineWidth = 0.48;
    ctx.fillRect(10.0, hh - 0.3, 3.8, 1.6);
    ctx.strokeRect(10.0, hh - 0.3, 3.8, 1.6);
    ctx.strokeStyle = '#8b96a3';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(11.9, hh + 0.45);
    ctx.lineTo(8.5, hh + 2.25);
    ctx.stroke();

    // --- 8) 主角载荷：1 枚三叉戟 II D5（108×17px，躺于 3 道重型深抱弧形钢鞍座 + 宽幅双棘轮固定带） ---
    const tridentY = -3.4; // 占 -11.9 .. +5.1（严守北纵梁 -13.5 以内，与南侧 Mk 54 侧架留清晰 2.3px 间隙）
    const tridentSaddleXs = [-28.0, 0.0, 28.0];
    const tRad = TRIDENT_D5_SPEC.diameter * 0.5; // 8.5

    // 8A. 3 道重型深抱钢鞍座底座（带加厚三角斜撑肋板与防磨厚橡胶衬垫）
    tridentSaddleXs.forEach((sx) => {
        const padW = 5.4;
        const padHalfH = tRad + 1.25; // 9.75 -> 抱紧 17px 巨型弹体
        // 下方三角加强撑脚
        ctx.fillStyle = '#313a43';
        ctx.strokeStyle = CHASSIS_PALETTE.outline;
        ctx.lineWidth = 0.55;
        ctx.fillRect(sx - 3.3, tridentY - padHalfH - 0.4, 6.6, padHalfH * 2 + 0.8);
        ctx.strokeRect(sx - 3.3, tridentY - padHalfH - 0.4, 6.6, padHalfH * 2 + 0.8);
        // 铁锈红/深灰弧形鞍座翼缘
        ctx.fillStyle = CHASSIS_PALETTE.rustMid;
        traceRoundRect(ctx, sx - padW * 0.5, tridentY - padHalfH, padW, padHalfH * 2, 0.85);
        ctx.fill();
        ctx.stroke();
        // 厚黑色防磨橡胶衬垫
        ctx.fillStyle = CHASSIS_PALETTE.rubber;
        ctx.fillRect(sx - padW * 0.34, tridentY - padHalfH + 0.45, padW * 0.68, (padHalfH - 0.45) * 2);
    });

    // 8B. 三叉戟 II D5 完整白体黑环弹体
    drawTridentD5MissileFull(ctx, {
        cx: 0,
        cy: tridentY,
        castShadow: { dx: 1.8, dy: 3.1, alpha: 0.42 },
    });

    // 8C. 3 道跨过三叉戟巨型弹体的加宽重型尼龙固定带 + 双侧大号棘轮张紧器
    tridentSaddleXs.forEach((sx) => {
        const sw = 2.35;
        ctx.fillStyle = 'rgba(8, 10, 14, 0.32)';
        ctx.fillRect(sx - sw * 0.5 + 0.65, tridentY - tRad + 0.2, sw, tRad * 2);

        const sg = ctx.createLinearGradient(0, tridentY - tRad - 0.6, 0, tridentY + tRad + 0.6);
        sg.addColorStop(0.0, '#272f29');
        sg.addColorStop(0.28, '#414c43');
        sg.addColorStop(0.72, '#1d241f');
        sg.addColorStop(1.0, '#0f1310');
        ctx.fillStyle = sg;
        ctx.strokeStyle = '#0b0e0c';
        ctx.lineWidth = 0.48;
        ctx.fillRect(sx - sw * 0.5, tridentY - tRad - 0.65, sw, tRad * 2 + 1.3);
        ctx.strokeRect(sx - sw * 0.5, tridentY - tRad - 0.65, sw, tRad * 2 + 1.3);

        // 织带双缝线
        ctx.strokeStyle = 'rgba(148, 162, 144, 0.32)';
        ctx.lineWidth = 0.35;
        ctx.beginPath();
        ctx.moveTo(sx - 0.68, tridentY - tRad); ctx.lineTo(sx - 0.68, tridentY + tRad);
        ctx.moveTo(sx + 0.68, tridentY - tRad); ctx.lineTo(sx + 0.68, tridentY + tRad);
        ctx.stroke();

        // 南侧大号重型金属棘轮张紧器 & 北侧锚固锁环
        ctx.fillStyle = '#8b97a4';
        ctx.strokeStyle = '#12161b';
        ctx.lineWidth = 0.48;
        ctx.fillRect(sx - 1.75, tridentY + tRad - 1.0, 3.5, 2.3);
        ctx.strokeRect(sx - 1.75, tridentY + tRad - 1.0, 3.5, 2.3);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(sx - 1.0, tridentY + tRad - 0.45, 2.0, 0.72);
        ctx.fillStyle = '#687480';
        ctx.fillRect(sx - 1.4, tridentY - tRad - 1.25, 2.8, 1.1);
    });

    // --- 9) 南侧悬臂轻雷侧架：挂装 2 枚 Mk 54 轻型鱼雷（严格复用 drawMk54TorpedoFull，衬托三叉戟巨型体量） ---
    const sideMk54Y = 8.95; // 占 +7.25 .. +10.65（清晰浮于三叉戟南缘 +5.1 前方，且南重型纵梁与喷字清晰露出）
    [-21.5, 21.5].forEach((mx) => {
        const sxs = [mx - 7.0, mx + 7.0];
        // 侧挂轻雷专用托架与橡胶垫
        sxs.forEach((sx) => {
            ctx.fillStyle = '#48535e';
            ctx.strokeStyle = CHASSIS_PALETTE.outline;
            ctx.lineWidth = 0.42;
            traceRoundRect(ctx, sx - 1.2, sideMk54Y - 2.35, 2.4, 4.7, 0.45);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = CHASSIS_PALETTE.rubber;
            ctx.fillRect(sx - 0.8, sideMk54Y - 2.0, 1.6, 4.0);
        });
        // 复用统一 Mk 54 轻型鱼雷定义
        drawMk54TorpedoFull(ctx, {
            cx: mx,
            cy: sideMk54Y,
            castShadow: { dx: 0.7, dy: 1.2, alpha: 0.34 },
        });
        // 每枚 Mk 54 双道独立固定带与小棘轮锁扣
        sxs.forEach((sx) => {
            const r = MK54_TORPEDO_SPEC.diameter * 0.5;
            ctx.fillStyle = '#2b332d';
            ctx.strokeStyle = '#0c0f0d';
            ctx.lineWidth = 0.34;
            ctx.fillRect(sx - 0.48, sideMk54Y - r - 0.35, 0.96, r * 2 + 0.7);
            ctx.strokeRect(sx - 0.48, sideMk54Y - r - 0.35, 0.96, r * 2 + 0.7);
            ctx.fillStyle = '#8b97a4';
            ctx.fillRect(sx - 0.72, sideMk54Y + r - 0.65, 1.44, 1.3);
        });
    });

    ctx.restore();
}

// 鱼雷车静态待机绿灯（原封不动）
function drawTorpedoStandbyLedDynamic(ctx, time, torpPose) {
    const glowGreen = getSubGlowSprite(
        'sub_status_v1',
        'rgba(187, 247, 208, 0.90)',
        'rgba(52, 211, 153, 0.30)',
        'rgba(52, 211, 153, 0)'
    );
    const s = torpPose.centerS - 29.15;
    const d = torpPose.centerD - torpPose.frameWid * 0.5 + 2.0;
    const pulse = 0.5 + 0.5 * Math.sin(time * 1.6 + 2.1);
    ctx.save();
    ctx.globalAlpha = 0.14 + 0.24 * pulse;
    ctx.drawImage(glowGreen, s - 2.2, d - 2.2, 4.4, 4.4);
    ctx.globalAlpha = 1.0;
    ctx.fillStyle = `rgba(134, 239, 172, ${(0.34 + 0.50 * pulse).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(s, d, 0.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

// 三叉戟小车局部坐标指示灯：西北接线盒待机绿灯 + 车头东北角移动警示琥珀灯（预闪/行进闪/停稳灭，零 shadowBlur）
function drawTridentIndicatorsLocal(ctx, time, pose, dyn) {
    const hh = pose.frameWid * 0.5;
    // 1) 西北接线盒低亮待机绿灯
    const glowGreen = getSubGlowSprite(
        'sub_status_v1',
        'rgba(187, 247, 208, 0.90)',
        'rgba(52, 211, 153, 0.30)',
        'rgba(52, 211, 153, 0)'
    );
    const gs = -51.55;
    const gd = -hh + 2.55;
    const gPulse = 0.5 + 0.5 * Math.sin(time * 1.6 + 4.3);
    ctx.save();
    ctx.globalAlpha = 0.14 + 0.24 * gPulse;
    ctx.drawImage(glowGreen, gs - 2.7, gd - 2.7, 5.4, 5.4);
    ctx.globalAlpha = 1.0;
    ctx.fillStyle = `rgba(134, 239, 172, ${(0.34 + 0.50 * gPulse).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(gs, gd, 0.58, 0, Math.PI * 2);
    ctx.fill();

    // 2) 车头东北角重型车辆移动警示灯（停稳熄灭；移动前双闪预告；移动中琥珀脉冲）
    const wp = (dyn && dyn.warnPulse) || 0;
    if (wp > 0.03) {
        const wbx = 53.6;
        const wby = -hh + 2.1;
        const glowAmber = getSubGlowSprite(
            'crane_amber_beacon_v1',
            'rgba(255, 212, 92, 0.85)',
            'rgba(245, 142, 24, 0.34)',
            'rgba(217, 106, 12, 0)'
        );
        ctx.fillStyle = `rgba(255, ${Math.round(176 + wp * 62)}, ${Math.round(38 + wp * 70)}, ${(0.60 + wp * 0.40).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(wbx, wby, 0.95, 0, Math.PI * 2);
        ctx.fill();

        const rad = 4.2 + wp * 3.2;
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.16 + wp * 0.36;
        ctx.drawImage(glowAmber, wbx - rad, wby - rad, rad * 2, rad * 2);
    }
    ctx.restore();
}

// =========================================================================
// 八、导出鱼雷车（静态 2x 烘焙，原封不动）& 三叉戟车（2x 上装局部精灵 + 动态实时影/转轮/纵倾/警示灯）
//     纯视觉无碰撞，视口剔除，全链路 shadowBlur = 0，与装填吊臂 48s 周期 T0/T1/T2/T3 严格同步零漂移
// =========================================================================
export function getEastDockTorpedoAndTridentTrolleysProp(config) {
    const originX = (config && config.originX !== undefined) ? config.originX : DEFAULT_ORIGIN_X;
    const originY = (config && config.originY !== undefined) ? config.originY : DEFAULT_ORIGIN_Y;
    const angle = (config && config.angle !== undefined) ? config.angle : DEFAULT_ANGLE;
    const torpPose = Object.assign({}, TORPEDO_TROLLEY_POSE, (config && config.torpPose) || {});
    const tridPose = Object.assign({}, TRIDENT_TROLLEY_POSE, (config && config.tridPose) || {});

    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const toWorld = (s, d) => ({
        x: originX + s * cosA - d * sinA,
        y: originY + s * sinA + d * cosA,
    });

    // 1) 鱼雷车独立静态 2x 烘焙紧包围盒（原封不动）
    const tSMin = torpPose.centerS - torpPose.frameLen * 0.5 - 12;
    const tSMax = torpPose.centerS + torpPose.frameLen * 0.5 + 10;
    const tDMin = torpPose.centerD - torpPose.frameWid * 0.5 - 10;
    const tDMax = torpPose.centerD + torpPose.frameWid * 0.5 + 12;
    const torpCorners = [
        toWorld(tSMin, tDMin),
        toWorld(tSMax, tDMin),
        toWorld(tSMax, tDMax),
        toWorld(tSMin, tDMax),
    ];
    const tMinX = Math.floor(Math.min(...torpCorners.map((p) => p.x))) - 6;
    const tMaxX = Math.ceil(Math.max(...torpCorners.map((p) => p.x))) + 6;
    const tMinY = Math.floor(Math.min(...torpCorners.map((p) => p.y))) - 6;
    const tMaxY = Math.ceil(Math.max(...torpCorners.map((p) => p.y))) + 6;
    const tBoxW = tMaxX - tMinX;
    const tBoxH = tMaxY - tMinY;

    // 2) 整体视口剔除包围盒（涵盖静止鱼雷车 + 三叉戟车全行程 startCenterS=342..destCenterS=390 及投影）
    const tridLeftS = Math.min(tridPose.startCenterS, tridPose.destCenterS) - tridPose.frameLen * 0.5 - 12;
    const tridRightS = Math.max(tridPose.startCenterS, tridPose.destCenterS) + tridPose.frameLen * 0.5 + tridPose.towBarLen + 10;
    const sMin = Math.min(tSMin, tridLeftS);
    const sMax = Math.max(tSMax, tridRightS);
    const dMin = Math.min(tDMin, tridPose.centerD - tridPose.frameWid * 0.5 - 10);
    const dMax = Math.max(tDMax, tridPose.centerD + tridPose.frameWid * 0.5 + 14);
    const corners = [
        toWorld(sMin, dMin),
        toWorld(sMax, dMin),
        toWorld(sMax, dMax),
        toWorld(sMin, dMax),
    ];
    const minX = Math.floor(Math.min(...corners.map((p) => p.x))) - 6;
    const maxX = Math.ceil(Math.max(...corners.map((p) => p.x))) + 6;
    const minY = Math.floor(Math.min(...corners.map((p) => p.y))) - 6;
    const maxY = Math.ceil(Math.max(...corners.map((p) => p.y))) + 6;
    const boxW = maxX - minX;
    const boxH = maxY - minY;

    const bakeTorpedoStatic = () => {
        const SS = 2;
        const hi = document.createElement('canvas');
        hi.width = tBoxW * SS;
        hi.height = tBoxH * SS;
        const hctx = hi.getContext('2d');
        hctx.save();
        hctx.scale(SS, SS);
        hctx.translate(originX - tMinX, originY - tMinY);
        hctx.rotate(angle);
        drawTorpedoTrolleyStatic(hctx, torpPose);
        hctx.restore();

        const lo = document.createElement('canvas');
        lo.width = tBoxW;
        lo.height = tBoxH;
        const lctx = lo.getContext('2d');
        lctx.imageSmoothingEnabled = true;
        lctx.imageSmoothingQuality = 'high';
        lctx.drawImage(hi, 0, 0, tBoxW, tBoxH);
        return lo;
    };

    // 三叉戟上装 2x 局部精灵（含车架、牵引杆、3 道鞍座与绷紧固定带、三叉戟 II D5、2 枚侧挂 Mk 54；
    // 烘焙为刚性一体，确保行驶中导弹与固定带绝对零滑移、零跳动，同时保留 2x 超采样抗锯齿精细度）
    const TRID_SP_W = 152;
    const TRID_SP_H = 52;
    const TRID_SP_OX = 70; // 覆盖 x ∈ [-70, +82]（车尾 -58 .. 牵引杆尖 +66.5）
    const TRID_SP_OY = 26; // 覆盖 y ∈ [-26, +26]（车宽 ±13.5 + 吊耳/配件）
    const bakeTridentUpperSprite = () => {
        const SS = 2;
        const hi = document.createElement('canvas');
        hi.width = TRID_SP_W * SS;
        hi.height = TRID_SP_H * SS;
        const hctx = hi.getContext('2d');
        hctx.save();
        hctx.scale(SS, SS);
        hctx.translate(TRID_SP_OX, TRID_SP_OY);
        drawTridentTrolleyUpperBodyLocal(hctx, tridPose);
        hctx.restore();

        const lo = document.createElement('canvas');
        lo.width = TRID_SP_W;
        lo.height = TRID_SP_H;
        const lctx = lo.getContext('2d');
        lctx.imageSmoothingEnabled = true;
        lctx.imageSmoothingQuality = 'high';
        lctx.drawImage(hi, 0, 0, TRID_SP_W, TRID_SP_H);
        return lo;
    };

    return {
        x: minX,
        y: minY,
        w: boxW,
        h: boxH,
        noCollision: true,
        hideLabel: true,
        label: 'EAST DOCK TORPEDO & TRIDENT TROLLEYS',
        draw: (ctx) => {
            const camX = Math.max(0, window.cameraX || 0);
            const camY = Math.max(0, window.cameraY || 0);
            const vw = window.innerWidth || 1920;
            const vh = window.innerHeight || 1080;
            if (maxX + 60 < camX || minX - 60 > camX + vw ||
                maxY + 60 < camY || minY - 60 > camY + vh) {
                return;
            }

            // 1) 鱼雷车静态 2x 烘焙层（原封不动）
            const torpCacheKey = '__l8EastTorpedoTrolleyStaticV2';
            if (!window[torpCacheKey]) {
                window[torpCacheKey] = bakeTorpedoStatic();
            }
            const tridSpriteKey = '__l8EastTridentUpperSpriteV2';
            if (!window[tridSpriteKey]) {
                window[tridSpriteKey] = bakeTridentUpperSprite();
            }

            ctx.save();
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(window[torpCacheKey], tMinX, tMinY, tBoxW, tBoxH);
            ctx.imageSmoothingEnabled = true;

            const time = (typeof performance !== 'undefined' && performance.now)
                ? (performance.now() * 0.001)
                : ((Date.now() - MODULE_START_MS) * 0.001);
            const opsState = getDrydockWaterState(time);
            const tridState = getTridentTrolleyCycleState(time, opsState);

            ctx.translate(originX, originY);
            ctx.rotate(angle);

            // 2) 鱼雷车待机绿灯
            drawTorpedoStandbyLedDynamic(ctx, time, torpPose);

            // 3) 三叉戟重型小车同步动态绘制：实时投影 -> 4 只真实滚动宽胎 -> 2x 上装本体（带微惯性纵倾与悬架起伏） -> 指示/警示灯
            drawTridentTrolleyShadow(ctx, tridPose, tridState);
            drawTridentTrolleyWheels(ctx, tridPose, tridState);

            ctx.save();
            ctx.translate(tridState.centerS, tridPose.centerD + tridState.suspDy);
            if (Math.abs(tridState.pitchRad) > 0.0002) {
                ctx.rotate(tridState.pitchRad);
            }
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(window[tridSpriteKey], -TRID_SP_OX, -TRID_SP_OY, TRID_SP_W, TRID_SP_H);
            drawTridentIndicatorsLocal(ctx, time, tridPose, tridState);
            ctx.restore();

            ctx.restore();
        },
    };
}
