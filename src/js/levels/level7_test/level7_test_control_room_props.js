// =========================================================================
// Level 8 东侧房间 · 主控室南北空档小件道具
//   1. 北侧空档：单具红色干粉灭火器（复用实验室 level7_test_weapon.js 的独立红灭火器，
//      不含双联托架与绿色 CO2 瓶，按 0.68× 比例缩小以适配主控室空档，靠墙居于北空档偏中位置）
//   2. 南侧空档（原急救箱已删除，改放两件高辨识度大件并排靠墙）：
//      - 信号枪（橙色枪身、粗短枪管、大扳机护圈、外露击锤、握把，挂于深灰墙面支架托架）
//      - 安全锤（鲜红手柄、双头金属锤头[左尖头+右平头]，壁挂于墙面卡座上）
// 约束：
//   - 纯视觉无碰撞（noCollision: true），全链路 shadowBlur = 0
//   - 不改动北侧灭火器、主控室三台控制台与座椅、玻璃夹层、地板、装甲门及其他任何区域
// =========================================================================

import {
    drawFireExtinguisherStandalone,
    drawFireExtinguisherStandaloneDynamic,
} from './level7_test_weapon.js';

const DEG2RAD = Math.PI / 180;

// 主控室公共几何参数（与 level7_test_control_room.js / level7_test_control_room_floor.js 严格一致）
const DEFAULT_CR_CX = 2600.4;
const DEFAULT_CR_CY = 1168.9;

export const EAST_CONTROL_ROOM_FIRE_EXTINGUISHER_SPEC = {
    crCx: DEFAULT_CR_CX,
    crCy: DEFAULT_CR_CY,
    // 相对主控室圆心的底座锚点偏移（视觉中心落在北空档 -145.3°，离内墙 1.7px、离北台 7.9px、离门角 9.9px）
    offsetX: -65.0,
    offsetY: -38.5,
    scale: 0.68,            // 相对实验室红灭火器（16.4×30.8px）缩放至 11.2×20.9px（瓶身 8.8×15.8px）
    frontAngle: 0.62,       // 标签朝向东南主控室中央
    totalWidth: 11.2,
    totalHeight: 20.9,
    bodyWidth: 8.8,
    bodyHeight: 15.8,
};

export const EAST_CONTROL_ROOM_FLARE_GUN_SPEC = {
    crCx: DEFAULT_CR_CX,
    crCy: DEFAULT_CR_CY,
    // 南空档靠门一侧（世界角 +137.8°，半径 81.2px，朝向主控室中央 rot = ang + 90°；离内墙 2.1px、离门角 5.2px）
    angleDeg: 137.8,
    radius: 81.2,
    scale: 0.80,
    width: 13.4,            // 枪口至握把尾全长 13.4px（原 16.8px × 0.80，保持 Orion 12-gauge ~1.38:1 比例）
    height: 9.8,            // 枪管顶至握把底全高 9.8px（原 12.2px × 0.80）
};

export const EAST_CONTROL_ROOM_SAFETY_HAMMER_SPEC = {
    crCx: DEFAULT_CR_CX,
    crCy: DEFAULT_CR_CY,
    // 南空档靠南台一侧（世界角 +126.8°，半径 78.2px，朝向主控室中央 rot = ang + 90°；离内墙 2.3px、离南台 7.5px、与信号枪间距 3.9px）
    angleDeg: 126.8,
    radius: 78.2,
    scale: 0.80,
    headWidth: 10.4,        // 双头金属锤头总宽 10.4px（原 13.0px × 0.80，左尖头 + 右平头）
    length: 15.0,           // 锤头顶至红柄底全长 15.0px（原 18.8px × 0.80）
};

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

function isSmallPropVisible(cx, cy, margin = 48) {
    const camX = Math.max(0, window.cameraX || 0);
    const camY = Math.max(0, window.cameraY || 0);
    const vw = (typeof window !== 'undefined' && window.innerWidth) ? window.innerWidth : 1920;
    const vh = (typeof window !== 'undefined' && window.innerHeight) ? window.innerHeight : 1080;
    return !(cx + margin < camX || cx - margin > camX + vw || cy + margin < camY || cy - margin > camY + vh);
}

// =========================================================================
// 1. 北侧空档：单具红色干粉灭火器（复用实验室素材 + 等比缩放至 0.68×）
// =========================================================================
export function getEastControlRoomFireExtinguisherProp(opts = {}) {
    const crCx = opts.crCx ?? EAST_CONTROL_ROOM_FIRE_EXTINGUISHER_SPEC.crCx;
    const crCy = opts.crCy ?? EAST_CONTROL_ROOM_FIRE_EXTINGUISHER_SPEC.crCy;
    const scale = opts.scale ?? EAST_CONTROL_ROOM_FIRE_EXTINGUISHER_SPEC.scale;
    const frontAngle = opts.frontAngle ?? EAST_CONTROL_ROOM_FIRE_EXTINGUISHER_SPEC.frontAngle;
    const cx = +(crCx + (opts.offsetX ?? EAST_CONTROL_ROOM_FIRE_EXTINGUISHER_SPEC.offsetX)).toFixed(2);
    const cy = +(crCy + (opts.offsetY ?? EAST_CONTROL_ROOM_FIRE_EXTINGUISHER_SPEC.offsetY)).toFixed(2);

    const boxW = 36;
    const boxH = 48;
    const originX = 20; // 相对离屏画布左上角的底座锚点 X（左侧多留空间给喷嘴）
    const originY = 36; // 相对离屏画布左上角的底座锚点 Y（上方多留空间给阀体与压把）
    const cacheKey = `__l8EastControlRoomRedExtinguisher_v1_${scale.toFixed(3)}_${frontAngle.toFixed(2)}`;

    return {
        type: 'east_control_room_fire_extinguisher',
        cx,
        cy,
        x: cx - originX,
        y: cy - originY,
        w: boxW,
        h: boxH,
        label: 'EAST CONTROL ROOM RED FIRE EXTINGUISHER',
        displayName: 'FIRE EXTINGUISHER',
        noCollision: true,
        hideLabel: true,
        draw: (ctx) => {
            if (!isSmallPropVisible(cx, cy, 48)) return;

            if (!window[cacheKey]) {
                const SS = 2;
                const off = document.createElement('canvas');
                off.width = boxW * SS;
                off.height = boxH * SS;
                const octx = off.getContext('2d');
                octx.save();
                octx.scale(SS, SS);
                octx.translate(originX, originY);
                octx.scale(scale, scale);
                drawFireExtinguisherStandalone(octx, 0, 0, frontAngle);
                octx.restore();
                window[cacheKey] = off;
            }

            const time = Date.now() * 0.001;
            ctx.save();
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(window[cacheKey], cx - originX, cy - originY, boxW, boxH);

            // 动态压力表微颤指针（复用实验室红色灭火器动态层，同步 0.68× 缩放）
            ctx.translate(cx, cy);
            ctx.scale(scale, scale);
            drawFireExtinguisherStandaloneDynamic(ctx, 0, 0, frontAngle, time);
            ctx.restore();
        },
    };
}

// =========================================================================
// 2. 南侧空档（靠门侧）：橙色船用信号枪（Orion 12-Gauge 比例，挂于深灰墙面支架托架）
//    局部坐标系约定（旋转 angRad + Math.PI * 0.5 后与三台控制台一致，朝向主控室内部）：
//      -y 靠西南内墙侧（枪管顶与外露击锤），+y 朝向主控室中央（扳机护圈与握把朝里）
//      -x 朝向东南南台侧（枪口朝室内方向），+x 朝向西北门侧（握把后沿）
//    核心辨识结构：高饱和信号橙枪身、粗短大口径枪管、大号镂空扳机护圈与扳机、斜角握把、墙面支架
// =========================================================================
function drawFlareGunStatic(ctx) {
    // 1. 柔和双层接地/贴墙暗影（零 shadowBlur）
    ctx.save();
    ctx.fillStyle = 'rgba(4, 7, 12, 0.34)';
    traceRoundRect(ctx, -8.2, -5.0, 16.4, 11.4, 2.2);
    ctx.fill();
    ctx.fillStyle = 'rgba(4, 7, 12, 0.52)';
    traceRoundRect(ctx, -7.2, -4.4, 14.4, 9.8, 1.8);
    ctx.fill();
    ctx.restore();

    // 2. 墙面深灰金属支架托架（挂枪背板 + 左右双 U 形托钩，衬托鲜橙信号枪轮廓）
    {
        const plateGrad = ctx.createLinearGradient(-7.2, -3.4, 6.2, 4.4);
        plateGrad.addColorStop(0.0, '#334155');
        plateGrad.addColorStop(0.5, '#1e293b');
        plateGrad.addColorStop(1.0, '#0f172a');
        traceRoundRect(ctx, -7.0, -2.6, 13.4, 6.4, 1.2);
        ctx.fillStyle = plateGrad;
        ctx.fill();
        ctx.strokeStyle = '#090d14';
        ctx.lineWidth = 0.75;
        ctx.stroke();

        // 托架两侧固定螺钉
        [-5.6, 5.0].forEach((bx) => {
            ctx.fillStyle = '#94a3b8';
            ctx.beginPath();
            ctx.arc(bx, 2.4, 0.65, 0, Math.PI * 2);
            ctx.fill();
        });

        // 前后两道承托托耳（托住枪管下方与握把颈部）
        [-4.8, 2.2].forEach((cxHook) => {
            ctx.fillStyle = '#475569';
            ctx.strokeStyle = '#090d14';
            ctx.lineWidth = 0.55;
            traceRoundRect(ctx, cxHook - 1.1, -1.6, 2.2, 2.5, 0.45);
            ctx.fill();
            ctx.stroke();
        });
    }

    // 3. 外露钢制击锤（Orion 信号枪单动击锤特征，从枪身右上方探出）
    ctx.save();
    ctx.fillStyle = '#64748b';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(2.4, -4.2);
    ctx.lineTo(4.6, -5.8);
    ctx.lineTo(5.6, -4.8);
    ctx.lineTo(3.9, -2.7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 0.45;
    ctx.beginPath();
    ctx.moveTo(3.0, -4.4);
    ctx.lineTo(4.6, -5.4);
    ctx.stroke();
    ctx.restore();

    // 4. 枪身主体 + 粗短大口径枪管 + 斜角握把（标志性高饱和船用信号橙）
    const orangeBodyGrad = ctx.createLinearGradient(0, -5.8, 0, 5.8);
    orangeBodyGrad.addColorStop(0.00, '#fb923c'); // 受光亮橙顶脊
    orangeBodyGrad.addColorStop(0.28, '#f97316'); // 经典救生信号橙主色
    orangeBodyGrad.addColorStop(0.70, '#ea580c'); // 中部饱和橙
    orangeBodyGrad.addColorStop(1.00, '#9a3412'); // 下缘暗部收边

    // 4A. 粗短大口径枪管（长 ~9.6px × 粗 4.4px，枪口略喇叭微扩）
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-8.4, -5.5);   // 枪口上沿
    ctx.lineTo(1.2, -5.4);    // 枪管尾上沿
    ctx.lineTo(1.2, -1.2);    // 折管铰链底
    ctx.lineTo(-7.6, -1.2);   // 枪管下沿
    ctx.lineTo(-8.4, -0.9);   // 枪口下唇微扩
    ctx.closePath();
    ctx.fillStyle = orangeBodyGrad;
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.85;
    ctx.stroke();

    // 枪管顶部清晰高光条（强化圆柱粗短感）
    ctx.fillStyle = 'rgba(255, 237, 213, 0.65)';
    ctx.fillRect(-7.7, -4.95, 8.2, 0.95);

    // 枪口端面暗口径竖条（凸显 12-gauge 粗口径信号枪口）
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-8.35, -5.1, 0.95, 3.85);
    ctx.fillStyle = '#fed7aa';
    ctx.fillRect(-7.4, -5.2, 0.45, 4.0);
    ctx.restore();

    // 4B. 机匣枪身与大倾角握把（整体一体式橙色聚合物造型）
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(1.1, -5.3);    // 闭锁面顶
    ctx.lineTo(3.6, -4.6);    // 机匣后肩
    ctx.lineTo(4.9, -2.2);    // 握把虎口上弧
    ctx.lineTo(8.1, 4.6);     // 握把后底角
    ctx.quadraticCurveTo(8.3, 5.7, 7.1, 5.9);
    ctx.lineTo(4.1, 5.7);     // 握把前底角
    ctx.quadraticCurveTo(3.2, 5.6, 3.2, 4.6);
    ctx.lineTo(2.4, 0.8);     // 握把前缘衔接扳机护圈
    ctx.lineTo(0.8, 0.2);     // 机匣下沿
    ctx.lineTo(1.1, -1.2);
    ctx.closePath();
    ctx.fillStyle = orangeBodyGrad;
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.85;
    ctx.stroke();

    // 折管铰链闭锁缝与钢制闭锁销（强化折管式信号枪结构感）
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(1.1, -5.2);
    ctx.lineTo(1.1, -1.2);
    ctx.stroke();
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.45;
    ctx.beginPath();
    ctx.arc(0.4, -1.7, 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 握把深炭灰防滑护片（强化握把轮廓对比）
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(4.4, -0.8);
    ctx.lineTo(6.7, 4.3);
    ctx.lineTo(4.7, 4.5);
    ctx.lineTo(3.5, 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 0.45;
    ctx.beginPath();
    ctx.moveTo(4.0, 1.1); ctx.lineTo(5.4, 0.8);
    ctx.moveTo(4.4, 2.3); ctx.lineTo(5.9, 2.0);
    ctx.moveTo(4.8, 3.5); ctx.lineTo(6.3, 3.2);
    ctx.stroke();
    ctx.restore();

    // 5. 大号镂空扳机护圈 + 内部弯钩扳机（戴手套可操作的大护圈，一眼辨识核心）
    ctx.save();
    // 护圈内部深色镂空底衬（保证在深背景上大护圈依然清晰可读）
    ctx.fillStyle = 'rgba(7, 10, 15, 0.72)';
    ctx.beginPath();
    ctx.ellipse(0.75, 0.65, 2.55, 1.95, 0.08, 0, Math.PI * 2);
    ctx.fill();

    // 粗实鲜橙色封闭大扳机护圈
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.95;
    ctx.beginPath();
    ctx.ellipse(0.75, 0.65, 2.55, 1.95, 0.08, -0.2, Math.PI + 0.35);
    ctx.stroke();

    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.ellipse(0.75, 0.65, 2.55, 1.95, 0.08, -0.2, Math.PI + 0.35);
    ctx.stroke();

    // 护圈内弯曲金属扳机（明显可见）
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.35;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(1.35, -0.9);
    ctx.quadraticCurveTo(0.45, 0.4, 1.35, 1.45);
    ctx.stroke();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(1.3, -0.8);
    ctx.quadraticCurveTo(0.5, 0.4, 1.3, 1.35);
    ctx.stroke();
    ctx.restore();
}

export function getEastControlRoomFlareGunProp(opts = {}) {
    const crCx = opts.crCx ?? EAST_CONTROL_ROOM_FLARE_GUN_SPEC.crCx;
    const crCy = opts.crCy ?? EAST_CONTROL_ROOM_FLARE_GUN_SPEC.crCy;
    const angleDeg = opts.angleDeg ?? EAST_CONTROL_ROOM_FLARE_GUN_SPEC.angleDeg;
    const radius = opts.radius ?? EAST_CONTROL_ROOM_FLARE_GUN_SPEC.radius;
    const scale = opts.scale ?? EAST_CONTROL_ROOM_FLARE_GUN_SPEC.scale;

    const angRad = angleDeg * DEG2RAD;
    const rotRad = angRad + Math.PI * 0.5; // 朝向主控室内部（与三台控制台统一朝里方向）
    const cx = +(crCx + Math.cos(angRad) * radius).toFixed(2);
    const cy = +(crCy + Math.sin(angRad) * radius).toFixed(2);

    const halfBox = 16;
    const boxSize = halfBox * 2; // 32×32 逻辑画布，足够容纳旋转后的信号枪与托架阴影
    const cacheKey = `__l8EastControlRoomFlareGun_v2_${angleDeg.toFixed(2)}_${radius.toFixed(1)}_${scale.toFixed(3)}`;

    return {
        type: 'east_control_room_flare_gun',
        cx,
        cy,
        x: cx - halfBox,
        y: cy - halfBox,
        w: boxSize,
        h: boxSize,
        label: 'EAST CONTROL ROOM FLARE GUN',
        displayName: 'SIGNAL FLARE GUN',
        noCollision: true,
        hideLabel: true,
        draw: (ctx) => {
            if (!isSmallPropVisible(cx, cy, 42)) return;

            if (!window[cacheKey]) {
                const SS = 4;
                const off = document.createElement('canvas');
                off.width = boxSize * SS;
                off.height = boxSize * SS;
                const octx = off.getContext('2d');
                octx.save();
                octx.scale(SS, SS);
                octx.translate(halfBox, halfBox);
                octx.rotate(rotRad);
                octx.scale(scale, scale);
                drawFlareGunStatic(octx);
                octx.restore();
                window[cacheKey] = off;
            }

            ctx.save();
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(window[cacheKey], cx - halfBox, cy - halfBox, boxSize, boxSize);
            ctx.restore();
        },
    };
}

// =========================================================================
// 3. 南侧空档（靠南台侧）：壁挂式安全锤（红柄 + 双头金属锤头[左尖头+右平头] + 墙面卡座）
//    局部坐标系约定（旋转 angRad + Math.PI * 0.5 后与三台控制台一致，朝向主控室内部）：
//      -y 靠西南内墙侧（醒目 T 形双头金属锤头，尖锥破窗头 + 平锤面）
//      +y 朝向主控室中央（高饱和安全红手柄朝里便于取用，中段卡入深灰墙面卡座）
// =========================================================================
function drawSafetyHammerStatic(ctx) {
    // 1. 柔和接地/贴墙暗影（零 shadowBlur）
    ctx.save();
    ctx.fillStyle = 'rgba(4, 7, 12, 0.42)';
    // 锤头投影
    traceRoundRect(ctx, -6.2, -8.8, 13.0, 4.4, 1.4);
    ctx.fill();
    // 锤柄与卡座投影
    traceRoundRect(ctx, -3.1, -4.6, 6.8, 14.3, 1.6);
    ctx.fill();
    ctx.restore();

    // 2. 墙面固定卡座底座（深灰工业壁挂座，位于锤柄中段背后）
    {
        const mountGrad = ctx.createLinearGradient(-3.2, -1.6, 3.2, 5.4);
        mountGrad.addColorStop(0.0, '#3b4654');
        mountGrad.addColorStop(0.5, '#242c36');
        mountGrad.addColorStop(1.0, '#141920');
        traceRoundRect(ctx, -3.1, -1.6, 6.2, 6.8, 1.1);
        ctx.fillStyle = mountGrad;
        ctx.fill();
        ctx.strokeStyle = '#090d14';
        ctx.lineWidth = 0.75;
        ctx.stroke();

        // 卡座上下角安装螺钉（视觉锚定在墙面上）
        [[-2.1, -0.5], [2.1, -0.5], [-2.1, 4.1], [2.1, 4.1]].forEach(([sx, sy]) => {
            ctx.fillStyle = '#94a3b8';
            ctx.beginPath();
            ctx.arc(sx, sy, 0.5, 0, Math.PI * 2);
            ctx.fill();
        });
    }

    // 3. 安全红锤柄（从锤头下方 y=-5.4 延伸至底端 y=+9.3，上窄下略扩的人体工学手柄）
    ctx.save();
    const handleGrad = ctx.createLinearGradient(-2.1, 0, 2.1, 0);
    handleGrad.addColorStop(0.00, '#f87171'); // 左侧受光亮红
    handleGrad.addColorStop(0.32, '#ef4444'); // 高饱和安全红
    handleGrad.addColorStop(0.72, '#dc2626'); // 主红体
    handleGrad.addColorStop(1.00, '#7f1d1d'); // 右侧暗红立体收边

    ctx.beginPath();
    ctx.moveTo(-1.55, -5.4);
    ctx.lineTo(1.55, -5.4);
    ctx.lineTo(1.85, 2.0);
    ctx.lineTo(2.05, 8.2);
    ctx.quadraticCurveTo(2.05, 9.3, 0.9, 9.3);
    ctx.lineTo(-0.9, 9.3);
    ctx.quadraticCurveTo(-2.05, 9.3, -2.05, 8.2);
    ctx.lineTo(-1.85, 2.0);
    ctx.closePath();
    ctx.fillStyle = handleGrad;
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.85;
    ctx.stroke();

    // 锤柄左侧细长高光脊
    ctx.fillStyle = 'rgba(254, 226, 226, 0.48)';
    ctx.fillRect(-1.15, -4.4, 0.65, 12.6);

    // 下段克制防滑横纹（3 条）+ 底部穿绳孔
    ctx.strokeStyle = 'rgba(69, 10, 10, 0.72)';
    ctx.lineWidth = 0.55;
    [5.6, 6.7, 7.8].forEach((gy) => {
        ctx.beginPath();
        ctx.moveTo(-1.35, gy);
        ctx.lineTo(1.35, gy);
        ctx.stroke();
    });
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0, 8.65, 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 4. 卡座前侧双抱爪卡扣（左右扣住红柄中段，清晰呈现“壁挂卡座”咬合关系）
    {
        const clipGrad = ctx.createLinearGradient(-3.1, 0, 3.1, 0);
        clipGrad.addColorStop(0.0, '#64748b');
        clipGrad.addColorStop(0.5, '#334155');
        clipGrad.addColorStop(1.0, '#1e293b');
        // 左卡爪与右卡爪（各抱住手柄外缘，中间留出鲜红手柄可见！）
        [-2.75, 1.35].forEach((cxClip) => {
            traceRoundRect(ctx, cxClip, 0.5, 1.4, 2.6, 0.4);
            ctx.fillStyle = clipGrad;
            ctx.fill();
            ctx.strokeStyle = '#090d14';
            ctx.lineWidth = 0.55;
            ctx.stroke();
        });
        // 卡爪顶面高光棱
        ctx.fillStyle = 'rgba(226, 232, 240, 0.55)';
        ctx.fillRect(-2.5, 0.75, 0.9, 0.45);
        ctx.fillRect(1.6, 0.75, 0.9, 0.45);
    }

    // 5. 双头锻钢锤头（总宽 13.0px：左端锐利尖锥破窗头 + 中央套筒 + 右端宽厚平锤头）
    ctx.save();
    const headGrad = ctx.createLinearGradient(0, -9.2, 0, -5.2);
    headGrad.addColorStop(0.00, '#ffffff');  // 顶部亮钢高光
    headGrad.addColorStop(0.35, '#cbd5e1');  // 拉丝锻钢
    headGrad.addColorStop(0.75, '#64748b');  // 中暗钢面
    headGrad.addColorStop(1.00, '#334155');  // 底部阴影棱

    ctx.beginPath();
    // 左侧尖头破窗钢锥（顶点 x = -6.5, y = -7.2）
    ctx.moveTo(-6.5, -7.2);
    ctx.lineTo(-2.3, -8.8);
    // 中央套筒顶面
    ctx.lineTo(2.4, -8.8);
    // 右侧平头锤面（略外扩成厚实平锤端面，x = +6.5, y = -9.2 .. -5.2）
    ctx.lineTo(5.6, -9.2);
    ctx.lineTo(6.5, -9.2);
    ctx.lineTo(6.5, -5.2);
    ctx.lineTo(5.6, -5.2);
    ctx.lineTo(2.4, -5.6);
    ctx.lineTo(-2.3, -5.6);
    ctx.closePath();
    ctx.fillStyle = headGrad;
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.85;
    ctx.stroke();

    // 左尖头钢锥锐利反光棱线（一眼突出“尖头”）
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(-6.0, -7.2);
    ctx.lineTo(-2.2, -8.25);
    ctx.stroke();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.moveTo(-5.8, -7.1);
    ctx.lineTo(-2.2, -6.3);
    ctx.stroke();

    // 右平头锻钢打击面高光与颈部阶梯线（一眼突出“平头”）
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.moveTo(5.3, -9.0);
    ctx.lineTo(5.3, -5.4);
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(5.65, -8.85, 0.55, 3.3);

    // 中央红柄穿套加强领圈（衔接锤头与红柄）
    ctx.fillStyle = '#dc2626';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.55;
    traceRoundRect(ctx, -1.7, -8.25, 3.4, 2.25, 0.45);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(-0.7, -7.65, 1.4, 1.05);
    ctx.restore();
}

export function getEastControlRoomSafetyHammerProp(opts = {}) {
    const crCx = opts.crCx ?? EAST_CONTROL_ROOM_SAFETY_HAMMER_SPEC.crCx;
    const crCy = opts.crCy ?? EAST_CONTROL_ROOM_SAFETY_HAMMER_SPEC.crCy;
    const angleDeg = opts.angleDeg ?? EAST_CONTROL_ROOM_SAFETY_HAMMER_SPEC.angleDeg;
    const radius = opts.radius ?? EAST_CONTROL_ROOM_SAFETY_HAMMER_SPEC.radius;
    const scale = opts.scale ?? EAST_CONTROL_ROOM_SAFETY_HAMMER_SPEC.scale;

    const angRad = angleDeg * DEG2RAD;
    const rotRad = angRad + Math.PI * 0.5; // 朝向主控室内部（与三台控制台统一朝里方向）
    const cx = +(crCx + Math.cos(angRad) * radius).toFixed(2);
    const cy = +(crCy + Math.sin(angRad) * radius).toFixed(2);

    const halfBox = 18;
    const boxSize = halfBox * 2; // 36×36 逻辑画布，足够容纳旋转后的安全锤与壁挂卡座阴影
    const cacheKey = `__l8EastControlRoomSafetyHammer_v2_${angleDeg.toFixed(2)}_${radius.toFixed(1)}_${scale.toFixed(3)}`;

    return {
        type: 'east_control_room_safety_hammer',
        cx,
        cy,
        x: cx - halfBox,
        y: cy - halfBox,
        w: boxSize,
        h: boxSize,
        label: 'EAST CONTROL ROOM SAFETY HAMMER',
        displayName: 'EMERGENCY SAFETY HAMMER',
        noCollision: true,
        hideLabel: true,
        draw: (ctx) => {
            if (!isSmallPropVisible(cx, cy, 42)) return;

            if (!window[cacheKey]) {
                const SS = 4;
                const off = document.createElement('canvas');
                off.width = boxSize * SS;
                off.height = boxSize * SS;
                const octx = off.getContext('2d');
                octx.save();
                octx.scale(SS, SS);
                octx.translate(halfBox, halfBox);
                octx.rotate(rotRad);
                octx.scale(scale, scale);
                drawSafetyHammerStatic(octx);
                octx.restore();
                window[cacheKey] = off;
            }

            ctx.save();
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(window[cacheKey], cx - halfBox, cy - halfBox, boxSize, boxSize);
            ctx.restore();
        },
    };
}
