// =========================================================================
// Level 8 东侧房间 · 俄亥俄级 SSGN 巡航导弹核潜艇 + 干船坞坞底与支撑鞍座
// 架构：动静分层（2x 超采样一次下采样至 1:1 轴对齐逻辑缓存：坞底底层 + 潜艇上层，
//       中间与下部叠加 90s 循环涨落抽水动态水体 + 轻量动态灯光层）、
//       视口剔除、全链路 shadowBlur = 0（预烘焙径向光晕贴图），纯视觉无碰撞。
// 视角：自西南侧 (+d) 向东北侧 (-d) 的轻微斜俯视（约 16° 倾角，高程 z 向 -d 偏移 0.28*z），
//       完整展现围壳侧面高度、艇身西南侧弧面、双 DDS/SDV 及全部 2×10 开启导弹舱口。
// 朝向：A 端 (s=84) = 艇艉，B 端 (s=1074) = 艇艏；围壳靠 B 端前部，双 DDS 紧贴围壳后方，
//       2×10 导弹舱区紧随 DDS 之后向 A 端排布。
// =========================================================================

const MODULE_START_MS = Date.now();

// 局部坐标几何常量（原点为东北外墙内表面西北端 2140.1, 496.3；+s 沿东北外墙指向东尖端，+d 指向西南室内）
const DOCK_POLY_SD = [[29, 8], [1126, 8], [1086, 128], [95, 128]];
const OBLIQUE_K = 0.28; // ~16° 轻微斜俯视：高程每抬升 1px，画面向东北 (-d) 偏移 0.28px

// 干船坞排水/进水设施固定点位
const INTAKE_CULVERTS_S = [132, 412, 702, 982]; // 东北下阶梯坞壁 4 处矩形进水涵洞口
const SUMP_PITS_S = [156, 374, 592, 810, 1004]; // 双侧排水沟各 5 处集水坑
const WORK_LIGHT_S = [190, 560, 930];           // 双侧坞壁 6 盏工作灯
const PUMP_LAMP_SD = { s: 592, d: 122.5 };      // 西南坞顶中央集水坑旁：小型排水泵运行指示灯

// 90 秒循环涨落抽水周期常量（涨水 25s -> 高水位停留 10s -> 抽水 35s -> 低水位停留 20s）
const WATER_CYCLE = {
    total: 90,
    floodEnd: 25,
    highHoldEnd: 35,
    drainEnd: 70,
};

// 2×10 导弹发射筒固定网格（不可为对齐吊臂而挪动任何舱口）
// s=250..620（总长 370px，间距 37.0px），两排位于平坦导弹甲板 d=42..80 内：
// 东北排（左舷）d=50.5，西南排（右舷）d=70.5；筒口半径 6.2px，远近两排均 100% 完整可见
const MISSILE_TUBE_START_S = 250;
const MISSILE_TUBE_COLS = 10;
const MISSILE_TUBE_PITCH = 37.0;
const MISSILE_TUBE_R = 6.2;
const MISSILE_ROW_NE_D = 50.5;
const MISSILE_ROW_SW_D = 70.5;

// 与装填吊臂对齐的目标舱位：西南排（右舷）自 A 端起第 6 号（colIndex = 5，自围壳起第 5 号）
// 状态：完全留空（仅空筒内壁与底部储运筒座/导向结构，留待后续装填吊臂阶段安排装填状态）
export const EAST_SUB_CRANE_ALIGN = {
    colIndex: 5,
    row: 'SW',
    s: MISSILE_TUBE_START_S + (5 + 0.5) * MISSILE_TUBE_PITCH, // 453.5
    d: MISSILE_ROW_SW_D, // 70.5
    baseS: 342,
    baseD: 148,
    bayStartS: MISSILE_TUBE_START_S,
    bayEndS: MISSILE_TUBE_START_S + MISSILE_TUBE_COLS * MISSILE_TUBE_PITCH, // 620
};

// 各发射筒装填状态表：'loaded' = 已装入三枚导弹露头，'empty' = 空筒（含 SW #6 吊臂对齐位完全留空）
// 20 个舱盖全部统一由中线向两侧外翻开启：共 13 个满载舱位（每舱三枚露头）+ 7 个空舱
const TUBE_STATES_NE = ['loaded', 'loaded', 'empty', 'loaded', 'loaded', 'empty', 'loaded', 'loaded', 'empty', 'loaded'];
const TUBE_STATES_SW = ['loaded', 'empty', 'loaded', 'loaded', 'empty', 'empty', 'loaded', 'empty', 'loaded', 'loaded'];

// 确定性伪随机（用于静态锈渍、做旧磨损、导弹露头微高差与水滴相位）
function dockHash(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
}

function clamp01(v) {
    return v < 0 ? 0 : (v > 1 ? 1 : v);
}

function smoothstep(edge0, edge1, x) {
    const t = clamp01((x - edge0) / (edge1 - edge0));
    return t * t * (3 - 2 * t);
}

// =========================================================================
// 三联装巡航导弹露头绘制（本轮侧重颜色与明暗层次区分三枚个体，不堆微小标识与细结构；
// 完整弹体折叠翼/尾翼/进气口等留待后续吊臂与装载小车阶段再做）
// =========================================================================
export const TOMAHAWK_SPEC = {
    model: 'BGM-109',
    siloDiameterRatio: 0.43, // 单枚弹径约占发射筒内径 43%（40%–45% 区间）
    // 三枚个体的细微明暗与色温差异（冷浅灰 / 中暖灰 / 稍暗冷灰），一眼数清三枚
    variants: [
        {
            noseHi: '#e4eaf0',
            noseMid: '#c6cfd8',
            noseShadow: '#7b8794',
            bodyLit: '#9aa6b2',
            bodyMid: '#7d8996',
            bodyShadow: '#515c67',
            band: '#28313b',
        },
        {
            noseHi: '#dcd9d2',
            noseMid: '#b8b6ae',
            noseShadow: '#75746e',
            bodyLit: '#8e8e88',
            bodyMid: '#72736e',
            bodyShadow: '#4c4e4b',
            band: '#2a2d2e',
        },
        {
            noseHi: '#d3dce4',
            noseMid: '#adb8c3',
            noseShadow: '#687481',
            bodyLit: '#85929f',
            bodyMid: '#687481',
            bodyShadow: '#434d58',
            band: '#232c36',
        },
    ],
};

/**
 * 绘制单枚导弹筒内露头（纯颜色/明暗体块层次：浅灰钝圆头锥+高光/背光面、深色分界带、稍深弹体段）
 */
export function drawTomahawkMissile(ctx, opts) {
    const x = (opts && opts.x) || 0;
    const y = (opts && opts.y) || 0;
    const r = (opts && opts.radius) || 2.65;
    const peekH = (opts && opts.peekHeight !== undefined) ? opts.peekHeight : 3.0;
    const vIdx = (opts && opts.variantIndex !== undefined) ? (opts.variantIndex % TOMAHAWK_SPEC.variants.length) : 0;
    const pal = TOMAHAWK_SPEC.variants[vIdx];
    const bodyBaseY = y + peekH;

    ctx.save();
    // 1) 稍深的圆柱弹体段（清晰暗于浅灰头锥，左右明暗过渡）
    const bodyGrad = ctx.createLinearGradient(x - r, 0, x + r, 0);
    bodyGrad.addColorStop(0.00, pal.bodyLit);
    bodyGrad.addColorStop(0.55, pal.bodyMid);
    bodyGrad.addColorStop(1.00, pal.bodyShadow);

    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = '#141a21';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(x - r, bodyBaseY);
    ctx.lineTo(x - r, y);
    ctx.arc(x, y, r, Math.PI, 0, false);
    ctx.lineTo(x + r, bodyBaseY);
    ctx.arc(x, bodyBaseY, r, 0, Math.PI, false);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 2) 头锥与弹体之间的深色分界带（宽约 1.0px，远观即能分辨头锥与弹体两段）
    ctx.strokeStyle = pal.band;
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.ellipse(x, y + r * 0.44, r * 0.96, r * 0.36, 0, 0.06, Math.PI - 0.06);
    ctx.stroke();

    // 3) 浅灰钝圆头锥（明确高光面与背光面，无任何微小标识或细碎线条）
    const noseGrad = ctx.createRadialGradient(
        x - r * 0.36, y - r * 0.32, r * 0.12,
        x + r * 0.18, y + r * 0.12, r * 1.18
    );
    noseGrad.addColorStop(0.00, pal.noseHi);     // 受光高光面
    noseGrad.addColorStop(0.52, pal.noseMid);    // 头锥浅灰主面
    noseGrad.addColorStop(1.00, pal.noseShadow); // 背光暗面

    ctx.fillStyle = noseGrad;
    ctx.beginPath();
    ctx.ellipse(x, y - 0.05, r * 0.95, r * 0.80, 0, 0, Math.PI * 2);
    ctx.fill();

    // 头锥背光右下缘柔和压暗月牙，进一步拉开三枚相邻头锥的体积轮廓
    ctx.strokeStyle = 'rgba(18, 24, 32, 0.45)';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.ellipse(x, y - 0.05, r * 0.94, r * 0.79, 0, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();

    ctx.restore();
}

/**
 * 在圆形发射筒口内绘制“品”字三枚导弹露头（明暗/色温略有区分、露头高度错落、略低于至齐平筒口）
 */
export function drawTomahawkTriplet(ctx, cx, cy, siloR, opts) {
    const seed = (opts && opts.seed !== undefined) ? opts.seed : 1;
    const baseLift = (opts && opts.baseLift !== undefined) ? opts.baseLift : 0;
    const clipToSilo = (opts && opts.clipToSilo !== undefined) ? opts.clipToSilo : true;
    const mR = siloR * TOMAHAWK_SPEC.siloDiameterRatio; // ~2.66px（占筒径 43%）

    // 筒间微幅整体深浅差异（确保略低于至齐平筒口，不探出过高）
    const siloDepthShift = (dockHash(seed * 13.7 + 1.9) - 0.5) * 1.1;
    const rotJitter = (dockHash(seed * 7.3 + 5.1) - 0.5) * 0.22;
    const clusterR = siloR * 0.49;

    const missiles = [];
    for (let k = 0; k < 3; k++) {
        // 标准“品”字三角形：顶 1 枚 + 底 2 枚
        const a = -Math.PI * 0.5 + (k * Math.PI * 2) / 3 + rotJitter;
        const indivShift = (dockHash(seed * 29.3 + k * 11.7) - 0.5) * 1.25;
        const lift = baseLift + siloDepthShift + indivShift;
        const mx = cx + Math.cos(a) * clusterR;
        const my = cy + Math.sin(a) * (clusterR * 0.88) - lift;
        missiles.push({
            x: mx,
            y: my,
            peekH: Math.max(1.9, 2.75 + lift * 0.60),
            variantIndex: (k + (seed % 3)) % 3,
        });
    }

    // 严格按斜俯视由远及近（d 从小到大）排序
    missiles.sort((a, b) => a.y - b.y);

    ctx.save();
    if (clipToSilo) {
        ctx.beginPath();
        ctx.ellipse(cx, cy - 0.30, siloR - 0.15, siloR + 0.20, 0, 0, Math.PI * 2);
        ctx.clip();
    }

    for (let i = 0; i < missiles.length; i++) {
        const m = missiles[i];
        // 个体之间深色投影隔离，保证三枚轮廓互不黏连
        ctx.fillStyle = 'rgba(4, 7, 11, 0.58)';
        ctx.beginPath();
        ctx.ellipse(m.x + 0.45, m.y + m.peekH * 0.65, mR * 1.08, mR * 0.90, 0, 0, Math.PI * 2);
        ctx.fill();

        drawTomahawkMissile(ctx, {
            x: m.x,
            y: m.y,
            radius: mR,
            peekHeight: m.peekH,
            variantIndex: m.variantIndex,
        });
    }
    ctx.restore();
}

// 预烘焙克制径向光晕贴图（替代 shadowBlur，零霓虹溢散）
function getSubGlowSprite(key, innerRgba, midRgba, outerRgba) {
    if (!window.__l8SubGlowSpritesV1) window.__l8SubGlowSpritesV1 = {};
    if (window.__l8SubGlowSpritesV1[key]) return window.__l8SubGlowSpritesV1[key];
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
    window.__l8SubGlowSpritesV1[key] = c;
    return c;
}

function drawGlowDot(ctx, sprite, x, y, radius, alpha) {
    if (alpha <= 0.01 || radius <= 0.1) return;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2);
    ctx.restore();
}

function tracePoly(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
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

// 潜艇流线型外轮廓辅助（s = 112..1074，返回该 s 处对称半宽；s=84..112 为尾轴与七叶螺旋桨）
function getHullHalfBeam(s) {
    const maxR = 31.0; // 总宽 62px (d = 37..99, 轴线 d = 68)
    if (s < 112 || s > 1074) return 0;
    if (s < 246) {
        // A 端艇艉平滑收敛锥（s=112 尾轴端半径 4.0 -> s=246 满宽 31.0）
        const t = (s - 112) / (246 - 112);
        return 4.0 + (maxR - 4.0) * Math.pow(Math.sin(t * Math.PI * 0.5), 0.78);
    }
    if (s <= 974) {
        return maxR; // 平行圆柱中段（导弹舱 + DDS + 围壳 + 前部压力壳）
    }
    // B 端圆钝声呐罩艇艏（抛物/半椭圆钝头，s=974..1074）
    const t = (s - 974) / (1074 - 974);
    return maxR * Math.sqrt(Math.max(0, 1 - Math.pow(t, 2.25)));
}

// 追踪完整潜艇外轮廓路径（含偏移用于多层投影或主体裁切）
function traceHullOutline(ctx, offsetS, offsetD, scaleD) {
    const ox = offsetS || 0;
    const oy = offsetD || 0;
    const sd = scaleD || 1.0;
    const axisD = 68;
    const samples = [];
    for (let s = 112; s <= 1074; s += 6) samples.push(s);
    if (samples[samples.length - 1] !== 1074) samples.push(1074);

    ctx.beginPath();
    // 东北缘 (上沿 -d)
    for (let i = 0; i < samples.length; i++) {
        const s = samples[i];
        const hb = getHullHalfBeam(s) * sd;
        const px = s + ox;
        const py = axisD - hb + oy;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
    }
    // 西南缘 (下沿 +d，反向回到艇艉)
    for (let i = samples.length - 1; i >= 0; i--) {
        const s = samples[i];
        const hb = getHullHalfBeam(s) * sd;
        const px = s + ox;
        const py = axisD + hb + oy;
        ctx.lineTo(px, py);
    }
    ctx.closePath();
}

// =========================================================================
// 1. 干船坞风化土黄褐混凝土坞底、铁锈红锈渍与流痕、阶梯坞壁、进水涵洞口、排水沟、做旧龙骨墩与远侧鞍座
// =========================================================================
function drawDrydockFloorAndUnderSaddles(ctx) {
    ctx.save();

    // --- 1A. 干船坞外框深褐下沉阴影边缘 ---
    tracePoly(ctx, DOCK_POLY_SD);
    ctx.fillStyle = '#241c14';
    ctx.fill();

    // 裁切在干船坞多边形内部绘制风化土黄混凝土坞底与坞壁
    ctx.save();
    tracePoly(ctx, DOCK_POLY_SD);
    ctx.clip();

    // 风化土黄褐混凝土主渐变（压暗以融入房间深色蓝图风，不亮成沙滩黄，彻底取消冷蓝灰）
    const floorGrad = ctx.createLinearGradient(0, 8, 0, 128);
    floorGrad.addColorStop(0.00, '#5d4e3a'); // 东北坞顶/上台阶风化土黄
    floorGrad.addColorStop(0.10, '#3b3023'); // 东北阶梯坞壁阴面立面
    floorGrad.addColorStop(0.16, '#4f4230'); // 坞底北侧干燥区土黄褐
    floorGrad.addColorStop(0.48, '#5a4b37'); // 坞底中央受光土黄褐主面
    floorGrad.addColorStop(0.84, '#473a2a'); // 西南排水带侧略潮暗土褐
    floorGrad.addColorStop(0.92, '#34291e'); // 西南阶梯坞壁阴面转折
    floorGrad.addColorStop(1.00, '#5a4c39'); // 西南坞顶混凝土收边
    ctx.fillStyle = floorGrad;
    ctx.fillRect(20, 4, 1120, 130);

    // 混凝土现浇分块伸缩缝 + 轻微板间土黄/深褐明暗差
    const slabPitch = 58;
    for (let sx = 40, idx = 0; sx < 1120; sx += slabPitch, idx++) {
        const tone = ((idx * 17) % 5 - 2) * 0.018;
        if (tone !== 0) {
            ctx.fillStyle = tone > 0
                ? `rgba(198, 168, 120, ${tone})`
                : `rgba(26, 18, 10, ${-tone * 1.15})`;
            ctx.fillRect(sx, 20, slabPitch, 96);
        }
        // 横向伸缩缝
        ctx.strokeStyle = 'rgba(24, 17, 10, 0.42)';
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(sx, 20);
        ctx.lineTo(sx, 116);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(182, 152, 110, 0.09)';
        ctx.beginPath();
        ctx.moveTo(sx + 1, 20);
        ctx.lineTo(sx + 1, 116);
        ctx.stroke();
    }

    // 纵向混凝土分缝（中线及两侧）
    ctx.strokeStyle = 'rgba(24, 17, 10, 0.30)';
    ctx.lineWidth = 1.0;
    [44, 68, 92].forEach((ly) => {
        ctx.beginPath();
        ctx.moveTo(45, ly);
        ctx.lineTo(1110, ly);
        ctx.stroke();
    });

    // --- 1A-2. 大面积铁锈红/赭石色不规则锈渍斑块、低洼潮湿深褐沉积带 ---
    // 干燥高区偏土黄，低洼处和排水沟两侧偏深褐 + 铁锈红沉积
    for (let i = 0; i < 42; i++) {
        const rs = 76 + dockHash(i * 3.1 + 1.2) * 990;
        const rd = 23 + dockHash(i * 5.7 + 2.4) * 90;
        const rx = 14 + dockHash(i * 7.3 + 4.1) * 34;
        const ry = 5 + dockHash(i * 11.1 + 0.8) * 14;
        const rot = (dockHash(i * 13.9) - 0.5) * 0.55;
        const isRust = dockHash(i * 17.3 + 3.0) > 0.34;
        const alpha = 0.14 + dockHash(i * 19.7 + 6.2) * 0.20;

        ctx.save();
        ctx.translate(rs, rd);
        ctx.rotate(rot);
        ctx.fillStyle = isRust
            ? `rgba(116, 50, 30, ${alpha})`   // 铁锈红/赭石斑块
            : `rgba(52, 34, 21, ${alpha})`;   // 潮湿深褐沉积斑
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        // 内部深一阶锈心，强化不规则层次
        if (isRust && rx > 20) {
            ctx.fillStyle = `rgba(94, 38, 22, ${alpha * 0.72})`;
            ctx.beginPath();
            ctx.ellipse(rx * 0.12, ry * 0.08, rx * 0.52, ry * 0.56, 0.2, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }

    // 排水沟两侧铁锈红与深褐沉积带（越靠近排水沟越深越潮湿）
    [27, 110].forEach((gy, gi) => {
        const bandGrad = ctx.createLinearGradient(0, gy - 13, 0, gy + 13);
        bandGrad.addColorStop(0.0, 'rgba(62, 33, 20, 0)');
        bandGrad.addColorStop(0.32, 'rgba(92, 41, 24, 0.24)');
        bandGrad.addColorStop(0.50, 'rgba(42, 26, 16, 0.42)');
        bandGrad.addColorStop(0.68, 'rgba(88, 39, 23, 0.24)');
        bandGrad.addColorStop(1.0, 'rgba(62, 33, 20, 0)');
        ctx.fillStyle = bandGrad;
        ctx.fillRect(88, gy - 13, 990, 26);

        // 沿沟边分布的不规则沉积锈块
        for (let k = 0; k < 22; k++) {
            const ds = 104 + k * 44 + (dockHash(k * 9.1 + gi * 31) - 0.5) * 18;
            const dw = 10 + dockHash(k * 5.3 + gi * 17) * 20;
            const dh = 3.5 + dockHash(k * 8.7 + gi * 13) * 5.5;
            ctx.fillStyle = (k % 2 === 0)
                ? 'rgba(112, 46, 26, 0.24)'
                : 'rgba(46, 28, 17, 0.26)';
            ctx.beginPath();
            ctx.ellipse(ds, gy + (gi === 0 ? 3.5 : -3.5), dw, dh, 0, 0, Math.PI * 2);
            ctx.fill();
        }
    });

    // --- 1B. 阶梯式风化混凝土坞壁（同色系土黄褐 + 沿坞壁向下的铁锈流痕 + 台阶边磨损） ---
    const innerBasinPoly = [[42, 20], [1114, 20], [1079, 116], [103, 116]];
    ctx.strokeStyle = 'rgba(20, 14, 9, 0.78)';
    ctx.lineWidth = 2.0;
    tracePoly(ctx, innerBasinPoly);
    ctx.stroke();

    // 东北与西南两级阶梯坞壁磨损棱线（暖土灰受光棱 + 锈迹断续磨损）
    ctx.strokeStyle = 'rgba(168, 144, 108, 0.26)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(35, 14); ctx.lineTo(1120, 14);
    ctx.moveTo(100, 122); ctx.lineTo(1082, 122);
    ctx.stroke();

    // 沿东北坞壁与西南坞壁向下垂落的铁锈红/深褐水渍流痕
    for (let i = 0; i < 36; i++) {
        const ws = 58 + i * 29 + (dockHash(i * 6.3 + 2.1) - 0.5) * 14;
        const streakW = 1.8 + dockHash(i * 4.7) * 3.8;
        const streakLenNE = 8 + dockHash(i * 8.3 + 1.5) * 11;
        // 东北坞壁向下流痕（d=10 -> d=20+）
        const gNE = ctx.createLinearGradient(0, 10, 0, 12 + streakLenNE);
        gNE.addColorStop(0.0, 'rgba(118, 48, 26, 0.36)');
        gNE.addColorStop(0.55, 'rgba(84, 36, 20, 0.26)');
        gNE.addColorStop(1.0, 'rgba(58, 30, 18, 0)');
        ctx.fillStyle = gNE;
        ctx.fillRect(ws, 10, streakW, streakLenNE);

        // 西南坞壁向池底流痕（d=126 -> d=112）
        if (ws > 112 && ws < 1072) {
            const streakLenSW = 7 + dockHash(i * 10.1 + 7.4) * 9;
            const gSW = ctx.createLinearGradient(0, 126, 0, 126 - streakLenSW);
            gSW.addColorStop(0.0, 'rgba(110, 46, 26, 0.34)');
            gSW.addColorStop(0.6, 'rgba(72, 34, 20, 0.22)');
            gSW.addColorStop(1.0, 'rgba(50, 28, 16, 0)');
            ctx.fillStyle = gSW;
            ctx.fillRect(ws + 4, 126 - streakLenSW, streakW * 0.9, streakLenSW);
        }
    }

    // 两端顺墙收分坞壁混凝土台阶斜线（西北端 & 东南端）
    ctx.strokeStyle = 'rgba(24, 17, 10, 0.52)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(35, 14); ctx.lineTo(99, 122);
    ctx.moveTo(1120, 14); ctx.lineTo(1082, 122);
    ctx.stroke();

    // --- 1B-2. 东北下阶梯坞壁 4 处矩形进水涵洞口（循环涨水时水流与白沫涌出口） ---
    INTAKE_CULVERTS_S.forEach((cs) => {
        // 涵洞口下方冲刷出的深褐+锈红扇形水痕
        const washGrad = ctx.createRadialGradient(cs, 21, 2, cs, 25, 18);
        washGrad.addColorStop(0.0, 'rgba(32, 22, 14, 0.45)');
        washGrad.addColorStop(0.55, 'rgba(98, 44, 24, 0.24)');
        washGrad.addColorStop(1.0, 'rgba(60, 32, 18, 0)');
        ctx.fillStyle = washGrad;
        ctx.beginPath();
        ctx.ellipse(cs, 24, 16, 7.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // 混凝土涵洞门框
        ctx.fillStyle = '#33281d';
        ctx.strokeStyle = '#6c5a44';
        ctx.lineWidth = 0.9;
        ctx.fillRect(cs - 9.5, 13.8, 19, 6.6);
        ctx.strokeRect(cs - 9.5, 13.8, 19, 6.6);

        // 涵洞深邃内腔
        ctx.fillStyle = '#110d0a';
        ctx.fillRect(cs - 7.5, 15.0, 15, 5.2);

        // 锈蚀铁质拦污栅竖条
        ctx.strokeStyle = '#5c4333';
        ctx.lineWidth = 0.95;
        ctx.beginPath();
        for (let bx = cs - 5.0; bx <= cs + 5.0; bx += 2.5) {
            ctx.moveTo(bx, 15.0);
            ctx.lineTo(bx, 20.2);
        }
        ctx.stroke();
    });

    // --- 1C. 双侧纵向混凝土排水沟（NE d=27 & SW d=110）与 10 处方形集水坑（锈蚀铁铸格栅） ---
    [27, 110].forEach((gy) => {
        // 排水沟锈蚀铁铸格栅槽
        ctx.fillStyle = '#201913';
        ctx.fillRect(98, gy - 2.6, 968, 5.2);
        ctx.strokeStyle = '#6b533e';
        ctx.lineWidth = 0.85;
        ctx.strokeRect(98, gy - 2.6, 968, 5.2);

        // 格栅横条纹（带铁锈褐质感）
        ctx.strokeStyle = 'rgba(138, 102, 74, 0.34)';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        for (let gx = 104; gx < 1062; gx += 7) {
            ctx.moveTo(gx, gy - 2.2);
            ctx.lineTo(gx, gy + 2.2);
        }
        ctx.stroke();

        // 沿排水沟分布的方形集水坑盖板（每边 5 处，抽水时产生小漩涡）
        SUMP_PITS_S.forEach((px) => {
            ctx.fillStyle = '#261d16';
            ctx.fillRect(px - 6, gy - 4.8, 12, 9.6);
            ctx.strokeStyle = '#75563e';
            ctx.lineWidth = 1.0;
            ctx.strokeRect(px - 6, gy - 4.8, 12, 9.6);
            ctx.strokeStyle = 'rgba(16, 11, 8, 0.78)';
            ctx.lineWidth = 0.85;
            ctx.beginPath();
            ctx.moveTo(px - 4, gy - 2); ctx.lineTo(px + 4, gy - 2);
            ctx.moveTo(px - 4, gy);     ctx.lineTo(px + 4, gy);
            ctx.moveTo(px - 4, gy + 2); ctx.lineTo(px + 4, gy + 2);
            ctx.stroke();
        });
    });

    // --- 1D. 做旧黄色安全标线（保留并磨损、被锈渍与潮渍局部覆盖，绝非崭新亮黄） ---
    const drawWeatheredYellowLine = (x1, x2, y, seedOffset) => {
        ctx.strokeStyle = 'rgba(198, 150, 34, 0.70)';
        ctx.lineWidth = 1.7;
        let cur = x1;
        let segIdx = 0;
        while (cur < x2) {
            const segLen = 28 + dockHash(segIdx * 7.1 + seedOffset) * 52;
            const gapLen = 3 + dockHash(segIdx * 11.3 + seedOffset) * 8; // 磨损剥落缺口
            const segEnd = Math.min(x2, cur + segLen);
            ctx.beginPath();
            ctx.moveTo(cur, y);
            ctx.lineTo(segEnd, y);
            ctx.stroke();
            cur = segEnd + gapLen;
            segIdx++;
        }
        // 局部锈渍与泥渍叠压在黄线上，体现真实长期浸水磨损
        for (let k = 0; k < 14; k++) {
            const sx = x1 + 35 + dockHash(k * 13.7 + seedOffset) * (x2 - x1 - 70);
            ctx.fillStyle = (k % 2 === 0)
                ? 'rgba(104, 46, 26, 0.44)'
                : 'rgba(54, 38, 24, 0.42)';
            ctx.fillRect(sx - 6, y - 1.4, 12 + dockHash(k * 5.9) * 10, 2.8);
        }
    };
    drawWeatheredYellowLine(44, 1112, 18.2, 11);
    drawWeatheredYellowLine(104, 1078, 118.2, 47);

    // 坞底中线做旧淡黄龙骨对中虚线（超出艇身两头清晰可见）
    ctx.save();
    ctx.setLineDash([10, 8]);
    ctx.strokeStyle = 'rgba(196, 150, 38, 0.36)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(64, 68);
    ctx.lineTo(1100, 68);
    ctx.stroke();
    ctx.restore();

    // --- 1E. 中线龙骨墩（11 座，s=174..974 间距 80px，跟着做旧：土黄灰混凝土 + 锈痕 + 橡木垫） ---
    const keelStations = [];
    for (let ks = 174; ks <= 974; ks += 80) keelStations.push(ks);

    ctx.font = 'bold 6.5px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    keelStations.forEach((ks, idx) => {
        // 墩座投影（向西南偏东南 +s, +d 投射）
        ctx.fillStyle = 'rgba(12, 8, 5, 0.44)';
        ctx.fillRect(ks - 11 + 3.5, 68 - 9 + 4.5, 22, 18);
        // 土黄灰风化混凝土底墩
        ctx.fillStyle = '#685b48';
        ctx.strokeStyle = '#2d241a';
        ctx.lineWidth = 1.0;
        ctx.fillRect(ks - 11, 68 - 9, 22, 18);
        ctx.strokeRect(ks - 11, 68 - 9, 22, 18);
        // 底墩边缘铁锈痕
        ctx.fillStyle = 'rgba(114, 48, 28, 0.32)';
        ctx.fillRect(ks - 10.5, 68 + 3.5, 21, 5.0);
        // 锈蚀暗钢夹紧卡箍
        ctx.fillStyle = '#44352c';
        ctx.fillRect(ks - 8.5, 68 - 7, 17, 14);
        ctx.fillStyle = 'rgba(126, 56, 32, 0.35)';
        ctx.fillRect(ks - 8.0, 68 - 6.5, 4.5, 13);
        // 顶部木质垫块（保持真实橡木棕）
        ctx.fillStyle = '#826645';
        ctx.strokeStyle = '#3d2c1b';
        ctx.lineWidth = 0.8;
        ctx.fillRect(ks - 7, 68 - 5.5, 14, 11);
        ctx.strokeRect(ks - 7, 68 - 5.5, 14, 11);

        // 坞底支撑点功能编号（K01..K11 保留并轻微做旧）
        const label = 'K' + String(idx + 1).padStart(2, '0');
        ctx.fillStyle = 'rgba(204, 158, 42, 0.68)';
        ctx.fillText(label, ks, 115.2);
        // 东北侧对应基准点短刻度
        ctx.fillStyle = 'rgba(204, 158, 42, 0.56)';
        ctx.fillRect(ks - 0.7, 18.2, 1.4, 3.2);
    });

    // --- 1F. 侧支撑鞍座底层：8 对对称布置（s=214..914 间距 100px，做旧土黄灰混凝土墩 + 锈钢斜撑 + 橡木垫） ---
    const bilgeStations = [214, 314, 414, 514, 614, 714, 814, 914];
    bilgeStations.forEach((bs, bi) => {
        const hb = getHullHalfBeam(bs);
        const neEdgeD = 68 - hb;
        const swEdgeD = 68 + hb;

        // (i) 东北侧（远侧）侧支撑鞍座完整绘制在艇身下方
        ctx.fillStyle = 'rgba(12, 8, 5, 0.42)';
        ctx.fillRect(bs - 8 + 3, neEdgeD - 9 + 3.5, 16, 11);
        ctx.fillStyle = '#655846';
        ctx.strokeStyle = '#2b2218';
        ctx.lineWidth = 0.9;
        ctx.fillRect(bs - 8, neEdgeD - 9.5, 16, 9);
        ctx.strokeRect(bs - 8, neEdgeD - 9.5, 16, 9);
        // 混凝土基座锈渍
        ctx.fillStyle = 'rgba(116, 48, 28, 0.30)';
        ctx.fillRect(bs - 7.5, neEdgeD - 9.0, 6.5, 8.0);
        // 带锈暗钢双斜撑
        ctx.fillStyle = '#47362c';
        ctx.fillRect(bs - 6, neEdgeD - 6, 4.2, 8.5);
        ctx.fillRect(bs + 1.8, neEdgeD - 6, 4.2, 8.5);
        ctx.fillStyle = 'rgba(132, 58, 32, 0.38)';
        ctx.fillRect(bs - 5.5, neEdgeD - 4.5, 1.8, 5.5);
        // 橡木垫块顶住船腹（保持木色）
        ctx.fillStyle = '#826645';
        ctx.fillRect(bs - 6.5, neEdgeD - 1.5, 13, 4.2);

        // (ii) 西南侧（近侧）侧支撑鞍座的地面混凝土基座与地影
        ctx.fillStyle = 'rgba(12, 8, 5, 0.46)';
        ctx.fillRect(bs - 8.5 + 3.5, swEdgeD + 1 + 4, 17, 10.5);
        ctx.fillStyle = '#665947';
        ctx.strokeStyle = '#2b2218';
        ctx.lineWidth = 0.9;
        ctx.fillRect(bs - 8.5, swEdgeD + 1.5, 17, 9.5);
        ctx.strokeRect(bs - 8.5, swEdgeD + 1.5, 17, 9.5);
        // 混凝土基座铁锈流渍
        ctx.fillStyle = 'rgba(118, 50, 28, 0.34)';
        ctx.fillRect(bs - 8.0 + (bi % 2) * 5, swEdgeD + 2.2, 8.5, 8.2);
        // 锈蚀基座钢板
        ctx.fillStyle = '#403229';
        ctx.fillRect(bs - 6.5, swEdgeD + 3.2, 13, 6);
    });

    // --- 1G. 潜艇悬空坐于鞍座上的多层坞底投影（向西南偏东南 +s=+10, +d=+14） ---
    ctx.save();
    [
        { os: 12, od: 16.5, sd: 1.04, alpha: 0.16 },
        { os: 10, od: 14.0, sd: 1.00, alpha: 0.28 },
        { os: 7.5, od: 10.5, sd: 0.96, alpha: 0.36 },
    ].forEach(({ os, od, sd, alpha }) => {
        ctx.fillStyle = `rgba(10, 7, 4, ${alpha})`;
        traceHullOutline(ctx, os, od, sd);
        ctx.fill();
    });
    // 围壳与艉舵投向西南坞底的附加高耸投影
    ctx.fillStyle = 'rgba(10, 7, 4, 0.25)';
    traceRoundRect(ctx, 766, 98, 96, 17, 7);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(126, 98);
    ctx.lineTo(164, 96);
    ctx.lineTo(156, 114);
    ctx.lineTo(122, 112);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // --- 1H. 干船坞内壁 6 盏小型嵌入式工作灯灯壳 + 1 处排水泵状态灯座（静态外壳，灯光放动态层） ---
    WORK_LIGHT_S.forEach((ls) => {
        [13.5, 122.5].forEach((ld) => {
            ctx.fillStyle = '#2c241d';
            ctx.strokeStyle = '#6c5c4a';
            ctx.lineWidth = 0.8;
            ctx.fillRect(ls - 4.5, ld - 2.0, 9, 4.0);
            ctx.strokeRect(ls - 4.5, ld - 2.0, 9, 4.0);
            ctx.fillStyle = '#d4c9b8';
            ctx.fillRect(ls - 3.0, ld - 1.0, 6, 2.0);
        });
    });

    // 排水泵小型状态指示灯壳（西南坞顶中央集水坑旁，抽水段亮、其余时段暗）
    ctx.fillStyle = '#29221c';
    ctx.strokeStyle = '#6b5b49';
    ctx.lineWidth = 0.8;
    ctx.fillRect(PUMP_LAMP_SD.s - 3.8, PUMP_LAMP_SD.d - 2.2, 7.6, 4.4);
    ctx.strokeRect(PUMP_LAMP_SD.s - 3.8, PUMP_LAMP_SD.d - 2.2, 7.6, 4.4);
    ctx.fillStyle = '#3b332b';
    ctx.beginPath();
    ctx.arc(PUMP_LAMP_SD.s, PUMP_LAMP_SD.d, 1.45, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore(); // end dock clip

    // 干船坞外围风化土黄褐混凝土收边清晰描边
    tracePoly(ctx, DOCK_POLY_SD);
    ctx.strokeStyle = '#705f4a';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.restore();
}

// =========================================================================
// 2. 西南侧（近侧）侧支撑鞍座上部带锈钢斜撑与橡木托垫（压合在潜艇弧形下腹上）
// =========================================================================
function drawNearSideBilgeSaddlesOverLowerHull(ctx) {
    const bilgeStations = [214, 314, 414, 514, 614, 714, 814, 914];
    ctx.save();
    bilgeStations.forEach((bs, bi) => {
        const hb = getHullHalfBeam(bs);
        const swEdgeD = 68 + hb;

        // 带铁锈暗钢双腿斜撑（从坞底混凝土基座向上斜顶至艇身西南下腹弧面）
        ctx.fillStyle = '#473930';
        ctx.strokeStyle = '#1b1410';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(bs - 6.5, swEdgeD + 7.5);
        ctx.lineTo(bs - 5.2, swEdgeD - 4.5);
        ctx.lineTo(bs - 1.5, swEdgeD - 4.5);
        ctx.lineTo(bs - 2.2, swEdgeD + 7.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(bs + 2.2, swEdgeD + 7.5);
        ctx.lineTo(bs + 1.5, swEdgeD - 4.5);
        ctx.lineTo(bs + 5.2, swEdgeD - 4.5);
        ctx.lineTo(bs + 6.5, swEdgeD + 7.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 钢斜撑表面铁锈红蚀斑
        ctx.fillStyle = 'rgba(138, 60, 34, 0.42)';
        ctx.fillRect(bs - 5.2, swEdgeD - 1.5 + (bi % 2), 2.4, 5.2);
        ctx.fillRect(bs + 2.6, swEdgeD + 0.5, 2.3, 4.8);

        // 中央锈蚀钢横拉梁
        ctx.fillStyle = '#5a4536';
        ctx.fillRect(bs - 5.2, swEdgeD + 1.0, 10.4, 2.2);

        // 顶部贴合船腹的厚橡木托垫（保持自然木色）
        ctx.fillStyle = '#8b6e4b';
        ctx.strokeStyle = '#342618';
        ctx.lineWidth = 0.8;
        ctx.fillRect(bs - 6.8, swEdgeD - 6.2, 13.6, 3.6);
        ctx.strokeRect(bs - 6.8, swEdgeD - 6.2, 13.6, 3.6);
        // 顶缘木面受光微高光
        ctx.fillStyle = 'rgba(216, 189, 152, 0.34)';
        ctx.fillRect(bs - 6.0, swEdgeD - 5.6, 12.0, 1.0);
    });
    ctx.restore();
}

// =========================================================================
// 3. 俄亥俄级 SSGN 潜艇本体（艇艏 B 端 s=1074 -> 艇艉 A 端 s=84，轻微斜俯视）
// =========================================================================
function drawOhioSSGNStatic(ctx) {
    ctx.save();

    // -----------------------------------------------------------------
    // 3A. A 端艇艉：单具七叶大侧斜螺旋桨（静止不转）+ 水平艉舵（底层）
    // -----------------------------------------------------------------
    // (1) 水平艉舵（s=118..156，对称伸向 NE 与 SW，含活动舵面分缝与垂直稳定端板）
    ctx.save();
    // 东北侧水平艉舵（远侧）
    ctx.fillStyle = '#1b222a';
    ctx.strokeStyle = '#0c1015';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(156, 60);
    ctx.lineTo(144, 41.5);
    ctx.lineTo(123, 42.5);
    ctx.lineTo(120, 62);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // 舵面后缘铰链缝与稳定端板
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(130, 42.5); ctx.lineTo(131, 61);
    ctx.stroke();
    ctx.fillStyle = '#2b3540';
    ctx.fillRect(122, 40.5, 22, 2.2);

    // 西南侧水平艉舵（近侧，受光面更清透）
    const swPlaneGrad = ctx.createLinearGradient(0, 74, 0, 96);
    swPlaneGrad.addColorStop(0, '#2a343f');
    swPlaneGrad.addColorStop(1, '#192028');
    ctx.fillStyle = swPlaneGrad;
    ctx.strokeStyle = '#0c1015';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(156, 76);
    ctx.lineTo(144, 95.5);
    ctx.lineTo(123, 94.5);
    ctx.lineTo(120, 74);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(130, 94.5); ctx.lineTo(131, 75);
    ctx.stroke();
    // 近侧端板与斜视立面高光
    ctx.fillStyle = '#333f4c';
    ctx.strokeStyle = '#11161c';
    ctx.fillRect(122, 93.8, 22, 2.6);
    ctx.strokeRect(122, 93.8, 22, 2.6);
    ctx.restore();

    // (2) 单具七叶大侧斜螺旋桨（静止于干船坞，位于 s=97, d=68，锰铝青铜暗哑金属色）
    ctx.save();
    const propS = 99;
    const propD = 68;
    // 桨轴与尾轴套管
    ctx.fillStyle = '#252e37';
    ctx.strokeStyle = '#0e1318';
    ctx.lineWidth = 1.0;
    ctx.fillRect(98, 65.5, 16, 5.0);
    ctx.strokeRect(98, 65.5, 16, 5.0);

    // 7 片大侧斜镰刀状桨叶（轻微斜俯视透视压扁，呈现螺旋桨面扭转与后掠弯刃）
    const bladeCount = 7;
    const bladeR = 13.8;
    for (let bi = 0; bi < bladeCount; bi++) {
        const theta = (bi / bladeCount) * Math.PI * 2 + 0.22;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);
        // 斜俯视下沿轴向 (s) 略有透视前后错落，径向主要展布在 d 方向
        const tipS = propS - 4.2 + cosT * 5.2;
        const tipD = propD + sinT * bladeR;
        const leadMidS = propS + cosT * 3.8 + 1.8;
        const leadMidD = propD + sinT * (bladeR * 0.52) + cosT * 2.8;
        const trailMidS = propS - 3.6 + cosT * 2.4;
        const trailMidD = propD + sinT * (bladeR * 0.72) - cosT * 3.2;

        // 暗哑镍铝青铜受光差异（上方/受光桨叶略亮，下方略暗）
        const shade = sinT < 0 ? '#786649' : '#584a34';
        const edgeHi = sinT < 0 ? '#9c8866' : '#6d5c41';

        ctx.beginPath();
        ctx.moveTo(propS + 1.0, propD);
        ctx.quadraticCurveTo(leadMidS, leadMidD, tipS, tipD);
        ctx.quadraticCurveTo(trailMidS, trailMidD, propS - 2.0, propD);
        ctx.closePath();
        ctx.fillStyle = shade;
        ctx.fill();
        ctx.strokeStyle = '#282015';
        ctx.lineWidth = 0.85;
        ctx.stroke();

        // 导边微弱金属棱光
        ctx.strokeStyle = edgeHi;
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        ctx.moveTo(propS + 0.6, propD);
        ctx.quadraticCurveTo(leadMidS, leadMidD, tipS, tipD);
        ctx.stroke();
    }

    // 锥形桨毂导流帽
    ctx.beginPath();
    ctx.moveTo(propS + 3.2, propD - 3.0);
    ctx.lineTo(propS - 7.5, propD);
    ctx.lineTo(propS + 3.2, propD + 3.0);
    ctx.closePath();
    ctx.fillStyle = '#6b5b41';
    ctx.fill();
    ctx.strokeStyle = '#251e13';
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ctx.restore();

    // -----------------------------------------------------------------
    // 3B. 主艇体外壳（真实潜艇近黑深灰 + 斜俯视圆柱弧面明暗 + 消声瓦拼缝）
    // -----------------------------------------------------------------
    ctx.save();
    traceHullOutline(ctx, 0, 0, 1.0);
    // 垂直于轴线 (d=37..99) 的真实圆柱斜俯视渐变：
    // d=37..42 远侧东北肩部微轮廓光 -> d=42..80 平坦导弹甲板龟背 -> d=80..99 近侧西南圆柱侧弧面由明入暗
    const hullGrad = ctx.createLinearGradient(0, 37, 0, 99);
    hullGrad.addColorStop(0.00, '#2a333d'); // 东北远缘轮廓反光（与深色阴影分开）
    hullGrad.addColorStop(0.08, '#1a2028'); // 远侧弧面转折
    hullGrad.addColorStop(0.14, '#242c35'); // 甲板东北肩棱
    hullGrad.addColorStop(0.45, '#202831'); // 平坦甲板主体
    hullGrad.addColorStop(0.68, '#28313b'); // 甲板西南棱受光带（斜俯视最清晰的结构转折线）
    hullGrad.addColorStop(0.74, '#222a33'); // 西南侧面弧面上部
    hullGrad.addColorStop(0.86, '#171d24'); // 西南侧面弧面中下部
    hullGrad.addColorStop(1.00, '#0d1117'); // 西南舭部底弧暗面
    ctx.fillStyle = hullGrad;
    ctx.fill();

    // 裁切至主艇体内部绘制蒙皮结构、消声瓦拼缝、甲板防滑区、流水孔、鱼雷口盖与吃水标记
    ctx.save();
    traceHullOutline(ctx, 0, 0, 1.0);
    ctx.clip();

    // (1) 平坦龟背/上甲板面（d=42..80，含前后收窄，略浅暗灰防滑涂层，确保 2×10 导弹舱口有清晰甲板基底）
    ctx.beginPath();
    ctx.moveTo(196, 61);
    ctx.quadraticCurveTo(232, 42, 260, 42);
    ctx.lineTo(955, 42);
    ctx.quadraticCurveTo(1002, 45, 1024, 61);
    ctx.quadraticCurveTo(1002, 77, 955, 80);
    ctx.lineTo(260, 80);
    ctx.quadraticCurveTo(232, 80, 196, 61);
    ctx.closePath();
    const deckGrad = ctx.createLinearGradient(0, 42, 0, 80);
    deckGrad.addColorStop(0.0, '#1e252e');
    deckGrad.addColorStop(0.5, '#252e37');
    deckGrad.addColorStop(1.0, '#2b3540');
    ctx.fillStyle = deckGrad;
    ctx.fill();
    // 甲板与西南弧面之间的清晰明暗折线
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1.0;
    ctx.stroke();

    // (2) 消声瓦拼缝（低对比度细密网格，近看现结构层次、远看绝不花哨）
    ctx.strokeStyle = 'rgba(8, 12, 18, 0.34)';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    // 环向分段肋骨/消声瓦接缝
    for (let ts = 152; ts <= 1038; ts += 18) {
        ctx.moveTo(ts, 37);
        ctx.lineTo(ts, 99);
    }
    // 纵向拼缝（甲板面与西南弧面）
    [45, 55, 66, 77, 85, 92].forEach((td) => {
        ctx.moveTo(148, td);
        ctx.lineTo(1040, td);
    });
    ctx.stroke();

    // 声呐罩前端环向玻璃钢接缝（B 端艇艏 s=1016）
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.20)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(1016, 40);
    ctx.quadraticCurveTo(1022, 68, 1016, 96);
    ctx.stroke();
    // 声呐罩前缘微弱弧面高光
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.14)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(1044, 68, 25, -0.75, 0.75);
    ctx.stroke();

    // (3) 流水孔（Limber Holes / 自由液面进排水口：沿西南上壳体与压力壳交界 d=81.5 真实规律排布）
    ctx.fillStyle = '#090d12';
    for (let ls = 248; ls <= 936; ls += 14) {
        // 避开鱼雷发射管口盖区
        if (ls > 910) continue;
        ctx.fillRect(ls, 80.6, 5.2, 2.0);
    }
    // 东北远侧对称微露的一排细小流水孔
    ctx.fillStyle = 'rgba(7, 10, 15, 0.78)';
    for (let ls = 254; ls <= 910; ls += 16) {
        ctx.fillRect(ls, 40.2, 4.6, 1.4);
    }

    // (4) B 端艇艏西南侧：斜向布置的鱼雷发射管口盖（俄亥俄级 4 具 533mm 发射管：右舷/西南侧 2 具上/下错列完整可见）
    [
        { s: 944, d: 84.5 }, // 右舷上发射管口盖
        { s: 960, d: 90.2 }, // 右舷下发射管口盖（斜向错列）
    ].forEach(({ s: ts, d: td }) => {
        ctx.save();
        ctx.translate(ts, td);
        ctx.rotate(-0.18); // 符合俄亥俄级艇艏外倾发射管角度
        // 口盖凹槽暗框
        ctx.fillStyle = '#0b0f15';
        traceRoundRect(ctx, -7.2, -2.5, 14.4, 5.0, 2.2);
        ctx.fill();
        // 弧形外翻口盖板
        ctx.fillStyle = '#252e38';
        ctx.strokeStyle = '#475563';
        ctx.lineWidth = 0.75;
        traceRoundRect(ctx, -6.2, -1.9, 12.4, 3.8, 1.7);
        ctx.fill();
        ctx.stroke();
        // 口盖中缝与铰链点
        ctx.fillStyle = '#0f151d';
        ctx.fillRect(4.2, -1.5, 1.4, 3.0);
        ctx.restore();
    });

    // (5) 低可视度吃水标记（艇艏 s=1008 与艇艉 s=216 西南弧面，暗灰白细横刻度）
    [
        { s: 1006, dTop: 83, dBot: 94 },
        { s: 218,  dTop: 81, dBot: 90 },
    ].forEach(({ s: ds, dTop, dBot }) => {
        ctx.strokeStyle = 'rgba(186, 198, 210, 0.42)';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        for (let y = dTop; y <= dBot; y += 2.6) {
            ctx.moveTo(ds - 2.2, y);
            ctx.lineTo(ds + 2.2, y);
        }
        ctx.stroke();
    });

    // (6) 前后甲板真实系缆桩、导缆孔与前逃生/装填圆形舱口（无发明结构）
    // 前甲板逃生/武器装载圆舱口（s=902, d=61）
    ctx.fillStyle = '#181f27';
    ctx.strokeStyle = '#475563';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.arc(902, 61, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.30)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.arc(902, 61, 3.0, 0, Math.PI * 2);
    ctx.stroke();

    // 可收放系缆桩与导缆孔（艇艏 s=964, 1026；艇艉 s=198）
    [
        { s: 964, d: 61 },
        { s: 1024, d: 61 },
        { s: 202, d: 61 },
    ].forEach(({ s: cs, d: cd }) => {
        ctx.fillStyle = '#10151c';
        ctx.fillRect(cs - 4.5, cd - 2.4, 9.0, 4.8);
        ctx.strokeStyle = '#53616e';
        ctx.lineWidth = 0.75;
        ctx.strokeRect(cs - 4.5, cd - 2.4, 9.0, 4.8);
        // 双柱系缆桩头
        ctx.fillStyle = '#6c7a88';
        ctx.beginPath();
        ctx.arc(cs - 2.1, cd, 1.3, 0, Math.PI * 2);
        ctx.arc(cs + 2.1, cd, 1.3, 0, Math.PI * 2);
        ctx.fill();
    });

    // (7) A 端拖曳声呐导流罩收尾（沿艇艉右上/西南肩部 s=164..256 细长整流管）
    ctx.fillStyle = '#252f3a';
    ctx.strokeStyle = '#0e1319';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(256, 78.5);
    ctx.lineTo(164, 72.5);
    ctx.lineTo(164, 75.5);
    ctx.lineTo(256, 82.0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore(); // end hull clip

    // 主艇体清晰外轮廓线（东北侧带微冷轮廓光，西南侧深阴影线）
    traceHullOutline(ctx, 0, 0, 1.0);
    ctx.strokeStyle = 'rgba(115, 134, 152, 0.36)';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.restore();

    // 紧贴艇体下腹的近侧西南支撑鞍座上部斜撑与橡木垫块（表现托住圆弧艇腹）
    drawNearSideBilgeSaddlesOverLowerHull(ctx);

    // -----------------------------------------------------------------
    // 3C. A 端垂直艉舵（高出艇艉中线，斜俯视向 -d 展开竖直立面与顶部拖曳声呐发射管）
    // -----------------------------------------------------------------
    ctx.save();
    // 垂直艉舵在艇艉上的投影
    ctx.fillStyle = 'rgba(4, 8, 14, 0.45)';
    ctx.beginPath();
    ctx.moveTo(154, 68);
    ctx.lineTo(122, 68);
    ctx.lineTo(128, 79);
    ctx.lineTo(158, 76);
    ctx.closePath();
    ctx.fill();

    // 垂直艉舵西南立面（根部在 d=68，舵顶高 z≈22px -> 向 NE 偏移 ~6.2px 到 d=54..68）
    const rudGrad = ctx.createLinearGradient(0, 52, 0, 69);
    rudGrad.addColorStop(0, '#303b47');
    rudGrad.addColorStop(1, '#1a212a');
    ctx.fillStyle = rudGrad;
    ctx.strokeStyle = '#0c1015';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(156, 68);   // 舵根前缘
    ctx.lineTo(144, 53.5); // 舵顶前缘
    ctx.lineTo(120, 54.5); // 舵顶后缘
    ctx.lineTo(122, 68.5); // 舵根后缘
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 活动方向舵铰链分缝线
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.30)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(131, 54.2);
    ctx.lineTo(132, 68.2);
    ctx.stroke();

    // 垂直舵顶缘拖曳声呐细长整流荚（俄亥俄级标志性舵顶圆管）
    ctx.fillStyle = '#3a4654';
    ctx.strokeStyle = '#121820';
    ctx.lineWidth = 0.85;
    traceRoundRect(ctx, 118, 52.4, 27, 2.8, 1.4);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // -----------------------------------------------------------------
    // 3D. 导弹舱区：2×10 = 20 具发射筒（全部开启，由艇身中线向两侧外翻开启）
    //     东北排铰链在东北外侧纵边（d=frameY）向东北 (-d) 翻开；西南排铰链在西南外侧纵边（d=frameY+frameH）向西南 (+d) 翻开
    //     外矩形内圆形双层盖同向外翻，布局严格固定：s=268.5..601.5 (pitch 37px), NE d=50.5, SW d=70.5
    // -----------------------------------------------------------------
    ctx.save();
    // 导弹舱甲板轻微抬高的龟背外框分缝（s=246..624, d=42.5..79.5）
    ctx.strokeStyle = 'rgba(10, 15, 22, 0.55)';
    ctx.lineWidth = 1.1;
    ctx.strokeRect(246, 42.5, 378, 37.0);
    // 中央脊线走道（分隔东北/西南两排发射筒）
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(248, 60.5);
    ctx.lineTo(622, 60.5);
    ctx.stroke();

    const drawMissileTube = (sCenter, dCenter, state, colIndex, rowTag) => {
        const r = MISSILE_TUBE_R; // 6.2px
        // 外矩形甲板基座框（长边沿艇身纵向 s，宽 19.6px × 高 15.4px，保持明确矩形）
        const frameW = 19.6;
        const frameH = 15.4;
        const frameX = sCenter - frameW * 0.5;
        const frameY = dCenter - frameH * 0.5;
        const siloSeed = colIndex * 7 + (rowTag === 'NE' ? 13 : 41);

        // 1) 外层矩形甲板凹框（明确“外方内圆”结构）
        ctx.fillStyle = '#181f27';
        ctx.strokeStyle = '#0c1016';
        ctx.lineWidth = 1.0;
        traceRoundRect(ctx, frameX, frameY, frameW, frameH, 1.1);
        ctx.fill();
        ctx.stroke();

        // 矩形外框内缘倒角金属高光边
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
        ctx.lineWidth = 0.75;
        traceRoundRect(ctx, frameX + 0.9, frameY + 0.9, frameW - 1.8, frameH - 1.8, 0.8);
        ctx.stroke();

        // 四角小螺栓/定位销
        ctx.fillStyle = '#475563';
        [
            [frameX + 2.1, frameY + 2.1],
            [frameX + frameW - 2.1, frameY + 2.1],
            [frameX + 2.1, frameY + frameH - 2.1],
            [frameX + frameW - 2.1, frameY + frameH - 2.1],
        ].forEach(([bx, by]) => {
            ctx.fillRect(bx - 0.65, by - 0.65, 1.3, 1.3);
        });

        // 2) 内层厚重圆形发射筒法兰环与深黑圆形井口（r = 6.2px）
        ctx.fillStyle = '#313c48';
        ctx.strokeStyle = '#0d1218';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.arc(sCenter, dCenter, r + 1.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#06090d';
        ctx.beginPath();
        ctx.arc(sCenter, dCenter, r, 0, Math.PI * 2);
        ctx.fill();

        // 圆形发射筒内壁受光半弧（体现深井层次）
        ctx.strokeStyle = 'rgba(106, 124, 144, 0.42)';
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.arc(sCenter, dCenter, r - 0.7, Math.PI * 0.95, Math.PI * 1.95);
        ctx.stroke();

        // 3) 筒内状态：'empty'（7 处空筒，含 SW #6 吊臂对齐位完全留空）/ 'loaded'（13 处三枚品字露头）
        if (state === 'empty') {
            // 空置发射筒：深色空筒内壁环肋 + 底部储运筒座圆环 + 三向导向轨（无导弹、无储运筒）
            ctx.strokeStyle = 'rgba(78, 92, 110, 0.36)';
            ctx.lineWidth = 0.7;
            ctx.beginPath();
            ctx.arc(sCenter, dCenter, r * 0.72, 0, Math.PI * 2);
            ctx.stroke();

            // 底部储运筒承托座
            ctx.fillStyle = '#0d131a';
            ctx.strokeStyle = 'rgba(64, 78, 96, 0.48)';
            ctx.lineWidth = 0.75;
            ctx.beginPath();
            ctx.arc(sCenter, dCenter, r * 0.40, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // 内壁 3 条径向导向结构筋
            ctx.strokeStyle = 'rgba(84, 98, 116, 0.34)';
            ctx.lineWidth = 0.7;
            for (let g = 0; g < 3; g++) {
                const ga = -Math.PI * 0.5 + (g * Math.PI * 2) / 3;
                ctx.beginPath();
                ctx.moveTo(sCenter + Math.cos(ga) * (r * 0.42), dCenter + Math.sin(ga) * (r * 0.42));
                ctx.lineTo(sCenter + Math.cos(ga) * (r * 0.92), dCenter + Math.sin(ga) * (r * 0.92));
                ctx.stroke();
            }
        } else if (state === 'loaded') {
            // 已装填舱位：品字排列的 3 枚导弹露头（颜色与明暗层次清晰，略低于至齐平筒口）
            drawTomahawkTriplet(ctx, sCenter, dCenter, r, {
                seed: siloSeed,
                baseLift: 0.20,
                clipToSilo: true,
            });
            // 筒口近缘微压弧，增强导弹置身筒口之内的纵深感
            ctx.strokeStyle = 'rgba(18, 24, 32, 0.72)';
            ctx.lineWidth = 0.95;
            ctx.beginPath();
            ctx.arc(sCenter, dCenter, r, 0.15, Math.PI - 0.15);
            ctx.stroke();
        }

        // 4) 外矩形内圆形双层开启舱盖：由艇身中线向两侧外翻开启（铰链在每排外侧纵边，铰链轴平行于艇身纵轴 s）
        //    NE 排 -> 铰链在东北外侧纵边 (frameY)，向东北 (-d) 外翻立起于筒口外侧
        //    SW 排 -> 铰链在西南外侧纵边 (frameY + frameH)，向西南 (+d) 外翻立起于筒口外侧
        const isNE = (rowTag === 'NE');
        const hingeD = isNE ? frameY : (frameY + frameH);
        const lidW = frameW; // 与甲板矩形外框等宽 19.6px（长边沿纵向 s）
        const lidH = 8.4;    // 翻开立起后的斜俯视展开深度（立在筒口外侧，不压相邻舱位、不挡筒内导弹）
        const lidX = frameX;
        const lidY = isNE ? (hingeD - lidH - 0.5) : (hingeD + 0.5);

        // 舱盖外翻后投在外侧甲板/艇肩上的短影
        ctx.fillStyle = 'rgba(4, 8, 13, 0.46)';
        if (isNE) {
            ctx.fillRect(lidX + 1.0, lidY + 1.2, lidW, lidH + 0.6);
        } else {
            ctx.fillRect(lidX + 1.2, lidY + 1.6, lidW, lidH + 1.2);
        }

        // (a) 立起的矩形外盖（外层矩形整流盖，直角轮廓 + 结构边框 + 外沿受光高光）
        const outerLidGrad = isNE
            ? ctx.createLinearGradient(0, lidY, 0, lidY + lidH)
            : ctx.createLinearGradient(0, lidY + lidH, 0, lidY);
        outerLidGrad.addColorStop(0.0, '#374452'); // 翻开顶棱受光
        outerLidGrad.addColorStop(0.5, '#27313c'); // 外盖内板面
        outerLidGrad.addColorStop(1.0, '#1a222b'); // 靠近铰链纵边阴面

        ctx.fillStyle = outerLidGrad;
        ctx.strokeStyle = '#0d1218';
        ctx.lineWidth = 0.95;
        traceRoundRect(ctx, lidX, lidY, lidW, lidH, 0.9);
        ctx.fill();
        ctx.stroke();

        // 矩形外盖内沿加强框
        ctx.strokeStyle = 'rgba(156, 172, 188, 0.30)';
        ctx.lineWidth = 0.65;
        ctx.strokeRect(lidX + 1.0, lidY + 1.0, lidW - 2.0, lidH - 2.0);

        // 矩形外盖外翻远端顶棱高光（强化水平纵向矩形直边轮廓）
        const topEdgeY = isNE ? (lidY + 0.55) : (lidY + lidH - 0.55);
        ctx.strokeStyle = 'rgba(212, 224, 236, 0.44)';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(lidX + 0.9, topEdgeY);
        ctx.lineTo(lidX + lidW - 0.9, topEdgeY);
        ctx.stroke();

        // (b) 嵌于矩形外盖内侧同心安装的圆形耐压内盖（与外盖同向外翻，斜俯视呈清晰横椭圆圆盘）
        const innerCx = lidX + lidW * 0.50;
        const innerCy = lidY + lidH * (isNE ? 0.52 : 0.48);
        const innerRx = r * 0.86; // 5.33px，清晰嵌套在 19.6px 矩形外盖内
        const innerRy = 2.95;     // 斜俯视压扁比例，与外盖 8.4px 深度严格匹配

        ctx.fillStyle = 'rgba(7, 11, 16, 0.52)';
        ctx.beginPath();
        ctx.ellipse(innerCx + 0.5, innerCy + (isNE ? 0.6 : -0.5), innerRx, innerRy, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#3c4856';
        ctx.strokeStyle = '#0e1319';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.ellipse(innerCx, innerCy, innerRx, innerRy, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 圆形内盖黑色橡胶密封圈与中心锁紧盘（明确“内圆外方”双层层次）
        ctx.strokeStyle = '#141a22';
        ctx.lineWidth = 1.05;
        ctx.beginPath();
        ctx.ellipse(innerCx, innerCy, innerRx * 0.74, innerRy * 0.72, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(186, 198, 212, 0.42)';
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        ctx.ellipse(innerCx, innerCy, innerRx * 0.36, innerRy * 0.36, 0, 0, Math.PI * 2);
        ctx.stroke();

        // (c) 固定在外侧纵边上的双重重型铰链座（铰链轴严格平行于艇身纵轴 s，连接矩形外框与外翻盖体）
        ctx.fillStyle = '#536270';
        ctx.strokeStyle = '#0f141b';
        ctx.lineWidth = 0.7;
        [-5.8, 5.8].forEach((hs) => {
            ctx.fillRect(sCenter + hs - 1.5, hingeD - 1.2, 3.0, 2.4);
            ctx.strokeRect(sCenter + hs - 1.5, hingeD - 1.2, 3.0, 2.4);
        });
    };

    // 先画远侧（东北排 d=50.5），再画近侧（西南排 d=70.5），严格遵循自远向近斜视遮挡顺序
    for (let ci = 0; ci < MISSILE_TUBE_COLS; ci++) {
        const ts = MISSILE_TUBE_START_S + (ci + 0.5) * MISSILE_TUBE_PITCH;
        drawMissileTube(ts, MISSILE_ROW_NE_D, TUBE_STATES_NE[ci], ci, 'NE');
    }
    for (let ci = 0; ci < MISSILE_TUBE_COLS; ci++) {
        const ts = MISSILE_TUBE_START_S + (ci + 0.5) * MISSILE_TUBE_PITCH;
        drawMissileTube(ts, MISSILE_ROW_SW_D, TUBE_STATES_SW[ci], ci, 'SW');
    }
    ctx.restore();

    // -----------------------------------------------------------------
    // 3E. 双蛙人载具掩蔽舱 DDS（紧贴围壳后方 s=656..748，并排占最前两发射筒位）
    //     东北侧 DDS 关闭；西南侧 DDS 后舱门开启，清晰露出 SDV 小型潜水器艇艏与驾驶舱盖
    // -----------------------------------------------------------------
    const drawSingleDDS = (dCenter, isOpenWithSDV) => {
        const sAft = 658;
        const sFore = 746;
        const len = sFore - sAft; // 88px
        const rad = 7.4;          // 圆筒直径 14.8px
        const lift = -4.2;        // 斜俯视下高出甲板向 NE 的垂直抬升

        ctx.save();
        // (1) DDS 落在甲板上的西南侧投影
        ctx.fillStyle = 'rgba(4, 8, 13, 0.52)';
        traceRoundRect(ctx, sAft + 2, dCenter - rad + 3.5, len + 2, rad * 2 + 1.5, rad);
        ctx.fill();

        // (2) 与甲板连接的重型马鞍形钢制连接座（前/中/后 3 组底座螺栓固定在甲板上）
        [sAft + 14, sAft + 44, sFore - 14].forEach((ms) => {
            ctx.fillStyle = '#252f39';
            ctx.strokeStyle = '#0e1319';
            ctx.lineWidth = 0.85;
            ctx.fillRect(ms - 5.5, dCenter - rad - 1.2, 11, rad * 2 + 3.8);
            ctx.strokeRect(ms - 5.5, dCenter - rad - 1.2, 11, rad * 2 + 3.8);
            // 底座螺栓角钢高光
            ctx.fillStyle = '#536270';
            ctx.fillRect(ms - 4.2, dCenter + rad + 0.6, 8.4, 1.3);
        });

        // (3) DDS 长圆筒主体（圆柱体立体明暗，东北缘受光、西南侧柱面立体过渡）
        const ddsTopD = dCenter + lift;
        const cylGrad = ctx.createLinearGradient(0, ddsTopD - rad, 0, ddsTopD + rad);
        cylGrad.addColorStop(0.00, '#36414d');
        cylGrad.addColorStop(0.28, '#28323c');
        cylGrad.addColorStop(0.62, '#1f2730');
        cylGrad.addColorStop(1.00, '#12171e');

        ctx.fillStyle = cylGrad;
        ctx.strokeStyle = '#0b0f14';
        ctx.lineWidth = 1.05;
        ctx.beginPath();
        // 前端（靠围壳侧 sFore）封闭半球封头
        ctx.arc(sFore - rad, ddsTopD, rad, -Math.PI * 0.5, Math.PI * 0.5, false);
        if (isOpenWithSDV) {
            // 后端平齐开口筒口
            ctx.lineTo(sAft, ddsTopD + rad);
            ctx.lineTo(sAft, ddsTopD - rad);
        } else {
            // 后端封闭半球舱门
            ctx.arc(sAft + rad, ddsTopD, rad, Math.PI * 0.5, Math.PI * 1.5, false);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 圆筒顶面柔和金属高光带
        ctx.strokeStyle = 'rgba(186, 198, 210, 0.22)';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(sAft + (isOpenWithSDV ? 2 : rad), ddsTopD - rad * 0.45);
        ctx.lineTo(sFore - rad, ddsTopD - rad * 0.45);
        ctx.stroke();

        // (4) 圆筒外壁 5 道环向加强筋环（Stiffening Rings）
        [sAft + 10, sAft + 26, sAft + 44, sAft + 62, sFore - 12].forEach((rs) => {
            ctx.strokeStyle = '#10151c';
            ctx.lineWidth = 2.1;
            ctx.beginPath();
            ctx.moveTo(rs, ddsTopD - rad + 0.5);
            ctx.lineTo(rs, ddsTopD + rad - 0.5);
            ctx.stroke();
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.34)';
            ctx.lineWidth = 0.85;
            ctx.beginPath();
            ctx.moveTo(rs + 0.8, ddsTopD - rad + 0.8);
            ctx.lineTo(rs + 0.8, ddsTopD + rad - 0.8);
            ctx.stroke();
        });

        // (5) 后部舱门、重型舱门铰链与 SDV 露头细节
        if (!isOpenWithSDV) {
            // 关闭状态：后舱门环向接缝、锁定卡扣与重型侧铰链
            ctx.strokeStyle = '#0a0e13';
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.moveTo(sAft + rad, ddsTopD - rad + 0.5);
            ctx.lineTo(sAft + rad, ddsTopD + rad - 0.5);
            ctx.stroke();
            // 侧边重型门铰链臂
            ctx.fillStyle = '#475563';
            ctx.strokeStyle = '#11161c';
            ctx.lineWidth = 0.7;
            ctx.fillRect(sAft + 2, ddsTopD - rad - 1.2, 8.5, 2.6);
            ctx.strokeRect(sAft + 2, ddsTopD - rad - 1.2, 8.5, 2.6);
        } else {
            // 开启状态（西南侧 DDS）：深色圆筒舱内腔 + 向西南侧大开的后舱门 + 露出 SDV 艇艏与驾驶舱盖！
            // 深黑舱口内腔
            ctx.fillStyle = '#06090d';
            ctx.strokeStyle = '#536270';
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.ellipse(sAft, ddsTopD, 2.8, rad, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // 舱内伸出的 SDV 释放滑轨（延伸出舱口约 14px）
            ctx.strokeStyle = '#475563';
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.moveTo(sAft, ddsTopD - 3.2); ctx.lineTo(sAft - 16, ddsTopD - 2.6);
            ctx.moveTo(sAft, ddsTopD + 3.2); ctx.lineTo(sAft - 16, ddsTopD + 3.8);
            ctx.stroke();

            // 露出舱口的 SDV（SEAL Delivery Vehicle 蛙人载具）艇艏一截：s=636..661
            // 1) SDV 圆头深橄榄炭灰艇身
            const sdvGrad = ctx.createLinearGradient(0, ddsTopD - 5.2, 0, ddsTopD + 5.2);
            sdvGrad.addColorStop(0.0, '#4a5752');
            sdvGrad.addColorStop(0.45, '#333e3a');
            sdvGrad.addColorStop(1.0, '#1a211f');
            ctx.fillStyle = sdvGrad;
            ctx.strokeStyle = '#0b0f13';
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            ctx.moveTo(sAft + 1.5, ddsTopD - 4.8);
            ctx.lineTo(sAft - 13.5, ddsTopD - 4.4);
            ctx.quadraticCurveTo(sAft - 21.5, ddsTopD, sAft - 13.5, ddsTopD + 4.4);
            ctx.lineTo(sAft + 1.5, ddsTopD + 4.8);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // 2) SDV 前部小型水平潜舵（微探出两侧）
            ctx.fillStyle = '#3d4945';
            ctx.fillRect(sAft - 12.5, ddsTopD - 6.8, 3.2, 2.4);
            ctx.fillRect(sAft - 12.5, ddsTopD + 4.4, 3.2, 2.4);

            // 3) SDV 醒目的深青灰透明驾驶舱盖（带窗框分隔筋与柔和玻璃反光，一眼识别潜水器）
            const canopyGrad = ctx.createLinearGradient(sAft - 15, ddsTopD - 3, sAft - 4, ddsTopD + 3);
            canopyGrad.addColorStop(0.0, '#628594');
            canopyGrad.addColorStop(0.45, '#2b4754');
            canopyGrad.addColorStop(1.0, '#13242c');
            ctx.fillStyle = canopyGrad;
            ctx.strokeStyle = '#8aa8b6';
            ctx.lineWidth = 0.7;
            traceRoundRect(ctx, sAft - 14.2, ddsTopD - 3.0, 10.2, 6.0, 2.8);
            ctx.fill();
            ctx.stroke();
            // 驾驶舱盖横框筋与玻璃高光
            ctx.strokeStyle = '#1e2c33';
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(sAft - 9.0, ddsTopD - 2.9);
            ctx.lineTo(sAft - 9.0, ddsTopD + 2.9);
            ctx.stroke();
            ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)';
            ctx.lineWidth = 0.7;
            ctx.beginPath();
            ctx.moveTo(sAft - 12.6, ddsTopD - 1.6);
            ctx.lineTo(sAft - 6.0, ddsTopD - 1.6);
            ctx.stroke();

            // 4) 向西南侧翻开的厚重半球后舱门 + 粗壮铰链臂
            ctx.fillStyle = '#475563';
            ctx.strokeStyle = '#11161c';
            ctx.lineWidth = 0.8;
            // 铰链双臂连接舱口西南缘与敞开舱门
            ctx.beginPath();
            ctx.moveTo(sAft + 1.5, ddsTopD + rad - 1.0);
            ctx.lineTo(sAft - 5.2, ddsTopD + rad + 5.8);
            ctx.lineTo(sAft - 2.4, ddsTopD + rad + 6.8);
            ctx.lineTo(sAft + 3.6, ddsTopD + rad - 0.2);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // 敞开的圆形舱门壳体（斜立在舱口西南外侧，露出内圈密封法兰）
            ctx.save();
            ctx.translate(sAft - 4.8, ddsTopD + rad + 6.2);
            ctx.rotate(0.65);
            ctx.fillStyle = '#2b3540';
            ctx.strokeStyle = '#0e1319';
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            ctx.ellipse(0, 0, 5.2, 2.6, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.42)';
            ctx.lineWidth = 0.65;
            ctx.beginPath();
            ctx.ellipse(0, 0, 3.6, 1.6, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();

            // 状态灯静态灯座（位于开放式 DDS 后缘顶部，动态灯光在动态层叠加）
            ctx.fillStyle = '#1e293b';
            ctx.strokeStyle = '#64748b';
            ctx.lineWidth = 0.6;
            ctx.beginPath();
            ctx.arc(sAft + 3.5, ddsTopD - rad + 2.2, 1.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        }

        ctx.restore();
    };

    // 先画远侧关闭的东北 DDS，再画近侧开启露 SDV 的西南 DDS
    drawSingleDDS(50.5, false);
    drawSingleDDS(70.5, true);

    // -----------------------------------------------------------------
    // 3F. 围壳（Conning Tower / Sail，靠 B 端前部 s=755..855，全艇最高结构件）
    //     包含：围壳侧面高度、双侧围壳舵、瞭望台挡风、小窗与低可视艇号 726、高低错落顶部桅杆组
    // -----------------------------------------------------------------
    ctx.save();
    const sailBaseD = 61.0;        // 围壳根部坐落在甲板中轴 d=61
    const sailH = 14.5;            // 轻微斜俯视下的围壳西南侧面可见高度（明显高于 DDS 与艇身）
    const sailTopD = sailBaseD - sailH; // 顶部驾驶台位于 d=46.5
    const sailAftS = 755;
    const sailForeS = 855;

    // (1) 围壳与围壳舵落在甲板及西南弧面上的投影
    ctx.fillStyle = 'rgba(4, 8, 13, 0.56)';
    ctx.beginPath();
    ctx.moveTo(sailAftS + 6, sailBaseD + 2);
    ctx.lineTo(sailForeS + 8, sailBaseD + 2);
    ctx.lineTo(sailForeS + 14, sailBaseD + 17);
    ctx.lineTo(sailAftS + 10, sailBaseD + 16);
    ctx.closePath();
    ctx.fill();

    // (2) 远侧（东北侧）围壳舵（水平舵面自围壳远侧伸出，位于围壳前中部 s=802..826）
    ctx.fillStyle = '#1d252e';
    ctx.strokeStyle = '#0c1015';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(826, sailTopD + 5.5);
    ctx.lineTo(818, sailTopD - 10.5);
    ctx.lineTo(803, sailTopD - 10.0);
    ctx.lineTo(800, sailTopD + 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(822, sailTopD - 9.8);
    ctx.lineTo(804, sailTopD - 9.4);
    ctx.stroke();

    // (3) 围壳西南侧完整立面（流线型微后倾轮廓，真实竖直明暗过渡撑起高度感）
    const sailWallGrad = ctx.createLinearGradient(0, sailTopD, 0, sailBaseD + 5);
    sailWallGrad.addColorStop(0.00, '#36424f'); // 顶部受光面
    sailWallGrad.addColorStop(0.22, '#28323d'); // 围壳上侧面
    sailWallGrad.addColorStop(0.75, '#1d252e'); // 围壳中下侧面
    sailWallGrad.addColorStop(1.00, '#12171e'); // 根部圆角过渡阴影
    ctx.fillStyle = sailWallGrad;
    ctx.strokeStyle = '#0b0f14';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(sailAftS, sailBaseD + 4.5);              // 后下根部
    ctx.lineTo(sailAftS + 3.5, sailTopD + 3.2);         // 后上缘
    ctx.lineTo(sailForeS - 5.5, sailTopD + 2.2);        // 前上缘（略前倾空气/水动力圆角）
    ctx.quadraticCurveTo(sailForeS + 2, sailTopD + 8.5, sailForeS, sailBaseD + 4.5); // 圆润前缘垂落至甲板
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 围壳根部与甲板圆角整流片（fillet）
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(sailAftS + 1, sailBaseD + 4.4);
    ctx.lineTo(sailForeS - 1, sailBaseD + 4.4);
    ctx.stroke();

    // 围壳侧面结构线：分段蒙皮线、侧面检修登攀阶梯凹槽、瞭望小窗与低可视度艇号 "726"
    ctx.strokeStyle = 'rgba(10, 14, 20, 0.45)';
    ctx.lineWidth = 0.75;
    [776, 798, 826].forEach((sx) => {
        ctx.beginPath();
        ctx.moveTo(sx, sailTopD + 3);
        ctx.lineTo(sx, sailBaseD + 4);
        ctx.stroke();
    });
    // 围壳前上部瞭望/航行小窗（深色长条凹窗 + 微弱玻璃蓝灰反光）
    ctx.fillStyle = '#0c1620';
    ctx.strokeStyle = '#536270';
    ctx.lineWidth = 0.75;
    ctx.fillRect(834, sailTopD + 4.2, 13, 3.0);
    ctx.strokeRect(834, sailTopD + 4.2, 13, 3.0);
    ctx.fillStyle = 'rgba(125, 211, 252, 0.26)';
    ctx.fillRect(835.2, sailTopD + 4.7, 5.5, 1.2);

    // 围壳侧面登攀脚蹬孔（后部一列细小凹槽）
    ctx.fillStyle = '#0c1016';
    for (let ry = sailTopD + 5.5; ry <= sailBaseD + 1.5; ry += 2.8) {
        ctx.fillRect(764, ry, 2.8, 1.1);
    }

    // 低可视度军舰标准暗灰小号艇号（USS Ohio SSGN-726，仅克制低对比标示）
    ctx.font = 'bold 6.5px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(176, 189, 202, 0.52)';
    ctx.fillText('726', 787, sailTopD + 9.2);

    // (4) 围壳顶面（狭长流线型顶盖 + 前部露天瞭望台凹槽与挡风罩）
    ctx.fillStyle = '#2e3945';
    ctx.strokeStyle = '#0e1319';
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.moveTo(sailAftS + 3.5, sailTopD + 3.2);
    ctx.quadraticCurveTo(sailAftS + 1.5, sailTopD, sailAftS + 6, sailTopD - 2.4);
    ctx.lineTo(sailForeS - 9, sailTopD - 2.6);
    ctx.quadraticCurveTo(sailForeS - 1, sailTopD - 0.5, sailForeS - 5.5, sailTopD + 2.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 前缘瞭望台露天驾驶井与挡风导流罩（s=830..847）
    ctx.fillStyle = '#0d131a';
    ctx.strokeStyle = '#627180';
    ctx.lineWidth = 0.8;
    traceRoundRect(ctx, 831, sailTopD - 1.6, 15.5, 3.8, 1.5);
    ctx.fill();
    ctx.stroke();
    // 前挡风半弧高光边
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.45)';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.arc(845.5, sailTopD + 0.3, 2.2, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.stroke();

    // (5) 近侧（西南侧）围壳舵（位于围壳立面中部，受光清晰并向下方投影）
    ctx.fillStyle = 'rgba(4, 8, 13, 0.42)';
    ctx.beginPath();
    ctx.moveTo(828, sailBaseD + 1.5);
    ctx.lineTo(820, sailBaseD + 17.5);
    ctx.lineTo(806, sailBaseD + 17.0);
    ctx.lineTo(802, sailBaseD + 1.5);
    ctx.closePath();
    ctx.fill();

    const nearFairGrad = ctx.createLinearGradient(0, sailTopD + 8, 0, sailBaseD + 15);
    nearFairGrad.addColorStop(0.0, '#364350');
    nearFairGrad.addColorStop(0.5, '#27313c');
    nearFairGrad.addColorStop(1.0, '#192028');
    ctx.fillStyle = nearFairGrad;
    ctx.strokeStyle = '#0c1015';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(826, sailTopD + 9.2);
    ctx.lineTo(818, sailTopD + 25.0);
    ctx.lineTo(803, sailTopD + 24.4);
    ctx.lineTo(800, sailTopD + 9.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // 近侧围壳舵前缘导流高光与根部转轴护罩
    ctx.strokeStyle = 'rgba(186, 198, 210, 0.34)';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(825.2, sailTopD + 9.8);
    ctx.lineTo(817.6, sailTopD + 24.4);
    ctx.stroke();
    ctx.fillStyle = '#1b232b';
    ctx.fillRect(801, sailTopD + 8.0, 24, 2.2);

    // (6) 围壳顶部桅杆组（高低错落、粗细各异，沿斜俯视高程向 -d 竖起：光电/潜望镜、雷达、通信、通气管）
    const masts = [
        // 通气管/进气桅杆（较矮较粗，靠后）
        { s: 769, h: 6.5,  w: 2.8, head: 'snorkel' },
        // 通信/电子支援细长鞭状桅杆（最高最细）
        { s: 785, h: 14.5, w: 1.4, head: 'comms' },
        // 导航雷达桅杆（中等高度，带横置平板雷达天线头）
        { s: 801, h: 10.5, w: 2.2, head: 'radar' },
        // 主光电/进攻潜望镜桅杆（次高，带圆柱光学传感头，位于最前侧）
        { s: 817, h: 12.2, w: 2.0, head: 'photonics' },
    ];
    masts.forEach((m) => {
        const baseD = sailTopD + 0.2;
        const topD = baseD - m.h;
        // 桅杆根部升降水密座
        ctx.fillStyle = '#181f27';
        ctx.beginPath();
        ctx.ellipse(m.s, baseD, m.w * 1.15, 1.6, 0, 0, Math.PI * 2);
        ctx.fill();
        // 桅杆在围壳顶面上的微短影
        ctx.strokeStyle = 'rgba(5, 9, 14, 0.45)';
        ctx.lineWidth = m.w;
        ctx.beginPath();
        ctx.moveTo(m.s, baseD);
        ctx.lineTo(m.s + m.h * 0.25, baseD + 2.0);
        ctx.stroke();
        // 桅杆柱身（深暗钢灰 + 一侧细高光）
        ctx.fillStyle = '#384552';
        ctx.strokeStyle = '#0f141a';
        ctx.lineWidth = 0.7;
        ctx.fillRect(m.s - m.w * 0.5, topD, m.w, m.h);
        ctx.strokeRect(m.s - m.w * 0.5, topD, m.w, m.h);
        ctx.fillStyle = 'rgba(203, 213, 225, 0.35)';
        ctx.fillRect(m.s - m.w * 0.5 + 0.3, topD, Math.max(0.5, m.w * 0.35), m.h);

        // 顶部真实传感头特征
        if (m.head === 'radar') {
            ctx.fillStyle = '#475563';
            ctx.strokeStyle = '#0f141a';
            ctx.lineWidth = 0.7;
            ctx.fillRect(m.s - 4.5, topD - 1.5, 9.0, 2.2);
            ctx.strokeRect(m.s - 4.5, topD - 1.5, 9.0, 2.2);
        } else if (m.head === 'photonics') {
            ctx.fillStyle = '#4b5968';
            ctx.strokeStyle = '#0f141a';
            ctx.lineWidth = 0.7;
            traceRoundRect(ctx, m.s - 2.0, topD - 2.6, 4.0, 3.2, 1.0);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#67a6c2';
            ctx.fillRect(m.s + 0.4, topD - 1.7, 1.4, 1.3);
        } else if (m.head === 'comms') {
            // 顶部十字偶极与航行灯基座
            ctx.strokeStyle = '#94a3b8';
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(m.s - 3.2, topD + 2.2);
            ctx.lineTo(m.s + 3.2, topD + 2.2);
            ctx.stroke();
            ctx.fillStyle = '#cbd5e1';
            ctx.beginPath();
            ctx.arc(m.s, topD, 1.2, 0, Math.PI * 2);
            ctx.fill();
        } else if (m.head === 'snorkel') {
            ctx.fillStyle = '#2d3743';
            ctx.strokeStyle = '#0f141a';
            ctx.lineWidth = 0.7;
            traceRoundRect(ctx, m.s - 2.4, topD - 1.6, 4.8, 2.4, 0.8);
            ctx.fill();
            ctx.stroke();
        }
    });

    ctx.restore(); // end sail
    ctx.restore(); // end submarine
}

// =========================================================================
// 4. 90 秒循环涨落抽水状态机 + 双层动态水体/干湿过渡/挂水滴 + 轻量动态灯光层
//    全链路无 shadowBlur，水体严格裁切于干船坞 DOCK_POLY_SD 内，绝不漫出坞外、绝不淹过甲板/舱盖/DDS
// =========================================================================
function getDrydockWaterState(time) {
    const t = ((time % WATER_CYCLE.total) + WATER_CYCLE.total) % WATER_CYCLE.total;
    let phase = 'low';
    let level = 0;
    let wetLevel = 0;
    let inflowStrength = 0;
    let drainFlow = 0;
    let dripStrength = 0;
    let pumpActive = false;

    if (t < WATER_CYCLE.floodEnd) {
        // 阶段 1：涨水段 (0..25s)
        phase = 'flood';
        const u = t / WATER_CYCLE.floodEnd;
        level = smoothstep(0, 1, u);
        wetLevel = level;
        // 进水涵洞口前 2s 开启、中段稳定涌流、最后 3s 收阀
        const rampIn = smoothstep(0, 2.0, t);
        const rampOut = 1 - smoothstep(WATER_CYCLE.floodEnd - 3.0, WATER_CYCLE.floodEnd, t);
        inflowStrength = rampIn * rampOut;
    } else if (t < WATER_CYCLE.highHoldEnd) {
        // 阶段 2：高水位停留 (25..35s)
        phase = 'high';
        level = 1.0;
        wetLevel = 1.0;
    } else if (t < WATER_CYCLE.drainEnd) {
        // 阶段 3：抽水段 (35..70s)
        phase = 'drain';
        const dt = t - WATER_CYCLE.highHoldEnd;
        const dur = WATER_CYCLE.drainEnd - WATER_CYCLE.highHoldEnd; // 35s
        const u = dt / dur;
        level = 1.0 - smoothstep(0, 1, u);
        pumpActive = true;
        // 排水流向与集水坑漩涡
        const pIn = smoothstep(0, 2.5, dt);
        const pOut = 1 - smoothstep(dur - 4.0, dur, dt) * 0.65;
        drainFlow = pIn * pOut;
        // 干湿过渡：湿润高度滞后于真实水位，绝不立刻变干
        wetLevel = clamp01(Math.max(level, level + 0.34 * (1 - u * 0.12)));
        // 艇身与鞍座挂水滴：水面自高水位回落后开始滴水，中后段最明显
        const dropOn = smoothstep(0.03, 0.16, 1 - level);
        const dropOff = 1 - smoothstep(dur - 5.5, dur, dt) * 0.55;
        dripStrength = dropOn * dropOff;
    } else {
        // 阶段 4：低水位停留 (70..90s)
        phase = 'low';
        const lt = t - WATER_CYCLE.drainEnd;
        const dur = WATER_CYCLE.total - WATER_CYCLE.drainEnd; // 20s
        level = 0.0;
        // 低水位期间湿润区与湿线缓缓风干变浅，直到归零重新进入涨水段
        wetLevel = 0.30 * (1 - smoothstep(0, dur - 2.0, lt));
        // 刚抽完的前几秒仍有极少量余滴
        dripStrength = 0.35 * (1 - smoothstep(0, 4.5, lt));
    }

    // 高水位时西南艇腹接触水线 d=93.5（位于艇身中下部弧面 d=80..99 内，淹没龙骨墩与侧鞍座下半部 93.5..110，
    // 距甲板缘 d=80 保持 13.5px 安全净空，绝不漫及甲板、导弹舱盖或 DDS）
    // 低水位时水线退至 d=106.5（完全脱离艇身与鞍座斜撑，露出全部龙骨墩与鞍座）
    const waterHullD = 106.5 - level * 13.0; // level=1 -> 93.5, level=0 -> 106.5

    return {
        cycleT: t,
        phase,
        level,
        wetLevel,
        inflowStrength,
        drainFlow,
        dripStrength,
        pumpActive,
        waterHullD,
    };
}

// 辅助：根据水位比例计算干船坞内部动态水面多边形（从低水位池底内框逐步攀升至阶梯坞壁中上台阶）
function getWaterBasinPoly(ratio) {
    const r = clamp01(ratio);
    const neD = 20.4 - r * 5.6;     // 20.4 -> 14.8（攀上东北下阶梯坞壁，贴近进水涵洞口下缘）
    const swD = 115.6 + r * 5.6;    // 115.6 -> 121.2（攀上西南下阶梯坞壁，留在坞顶内侧）
    const nwS = 43.0 - r * 6.5;
    const neS = 1113.0 + r * 5.5;
    const seS = 1078.5 + r * 3.5;
    const swS = 103.5 - r * 3.5;
    return [
        [nwS, neD],
        [neS, neD],
        [seS, swD],
        [swS, swD],
    ];
}

// -------------------------------------------------------------------------
// 4A. 动态水体底层（位于坞底静态层之上、潜艇本体静态层之下）
//     浑浊灰绿/橄榄绿半透明脏水（不透明度明显高于清澈水面，明显压暗水下结构并带泥沙悬浮杂质、
//     流动漂移纹理；四段状态仅靠水体自身动态一眼可分）
// -------------------------------------------------------------------------
function drawDrydockWaterUnderHull(ctx, time, state) {
    const { phase, level, wetLevel, inflowStrength, drainFlow } = state;

    ctx.save();
    tracePoly(ctx, DOCK_POLY_SD);
    ctx.clip();

    // 1) 干湿过渡：水位退去后的深色湿润带与缓缓风干的湿线（wetLevel > level 时明显）
    if (wetLevel > 0.01) {
        const wetPoly = getWaterBasinPoly(wetLevel);
        const dryLag = clamp01((wetLevel - level) * 1.9);
        const wetAlpha = clamp01(0.14 + dryLag * 0.32) * Math.min(1, wetLevel * 2.4);

        ctx.fillStyle = `rgba(18, 13, 9, ${wetAlpha})`;
        tracePoly(ctx, wetPoly);
        ctx.fill();

        // 坞壁与池底退水潮湿边缘线（随风干逐渐淡化）
        if (dryLag > 0.03) {
            ctx.strokeStyle = `rgba(22, 16, 10, ${0.46 * dryLag})`;
            ctx.lineWidth = 2.2;
            tracePoly(ctx, wetPoly);
            ctx.stroke();
        }
    }

    // 2) 低水位残留：低洼处不规则浑浊水洼 + 排水沟安静细流（低水位停留期基本静止）
    const puddleVis = clamp01(1.0 - level * 1.35);
    if (puddleVis > 0.02) {
        const puddleAlpha = 0.44 * puddleVis;
        const edgeAlpha = 0.10 * puddleVis;
        // 排水沟内残余暗浑浊水带与极缓细流
        [27, 110].forEach((gy, gi) => {
            ctx.fillStyle = `rgba(38, 49, 37, ${puddleAlpha * 1.18})`;
            ctx.fillRect(104, gy - 2.6, 956, 5.2);

            // 排水沟内低水位慢细流纹（非常克制，几乎静止）
            ctx.strokeStyle = `rgba(148, 162, 144, ${0.12 * puddleVis})`;
            ctx.lineWidth = 0.7;
            for (let tIdx = 0; tIdx < 8; tIdx++) {
                const tx = 130 + ((tIdx * 116 + time * 4.2) % 900);
                ctx.beginPath();
                ctx.moveTo(tx, gy);
                ctx.lineTo(tx + 14, gy);
                ctx.stroke();
            }

            // 集水坑周边不规则残留浑浊小水洼
            SUMP_PITS_S.forEach((px, pi) => {
                const pw = 15 + dockHash(pi * 7.3 + gi * 19) * 15;
                const ph = 5.8 + dockHash(pi * 11.7 + gi * 13) * 4.8;
                ctx.fillStyle = `rgba(43, 54, 40, ${puddleAlpha})`;
                ctx.beginPath();
                ctx.ellipse(px + (pi % 2 ? 3 : -2), gy + (gi === 0 ? 1.5 : -1.5), pw, ph, 0.08 * (pi - 2), 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = `rgba(164, 178, 158, ${edgeAlpha})`;
                ctx.lineWidth = 0.65;
                ctx.stroke();
            });
        });

        // 坞底低洼不规则浑浊浅水洼
        const lowPuddles = [
            { s: 256, d: 35, rx: 25, ry: 5.8 },
            { s: 518, d: 102, rx: 32, ry: 6.2 },
            { s: 774, d: 34, rx: 23, ry: 5.2 },
            { s: 942, d: 103, rx: 27, ry: 6.0 },
            { s: 122, d: 68, rx: 20, ry: 10.8 },
        ];
        lowPuddles.forEach((p, idx) => {
            ctx.fillStyle = `rgba(45, 56, 41, ${puddleAlpha * 0.94})`;
            ctx.beginPath();
            ctx.ellipse(p.s, p.d, p.rx, p.ry, (idx % 2 ? 0.1 : -0.1), 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = `rgba(166, 180, 160, ${edgeAlpha * 0.9})`;
            ctx.lineWidth = 0.6;
            ctx.stroke();
        });
    }

    // 3) 主半透明浑浊水体（浑浊灰绿/橄榄绿带泥沙感，绝不清澈见底、绝不不透明糊死）
    //    高水位整体不透明度约 0.66–0.70，显著压暗并虚化水下坞底与鞍座边缘，同时仍保留 ~30% 透视度看清结构
    if (level > 0.01) {
        const waterPoly = getWaterBasinPoly(level);
        ctx.save();
        tracePoly(ctx, waterPoly);
        ctx.clip();

        // (a) 浑浊灰绿/橄榄绿主水层（高水位 alpha ~0.66，明显区别于清澈玻璃感）
        const baseAlpha = 0.34 + level * 0.34; // 0.34 -> 0.68
        const waterGrad = ctx.createLinearGradient(0, 14, 0, 122);
        waterGrad.addColorStop(0.00, `rgba(55, 62, 44, ${baseAlpha * 0.94})`); // 东北近壁偏泥沙橄榄
        waterGrad.addColorStop(0.24, `rgba(42, 54, 41, ${baseAlpha})`);        // 主浑浊灰绿
        waterGrad.addColorStop(0.55, `rgba(36, 48, 38, ${Math.min(0.73, baseAlpha * 1.06)})`); // 池心较深浑浊灰绿
        waterGrad.addColorStop(0.84, `rgba(47, 56, 41, ${baseAlpha * 0.98})`); // 西南排水带微浑泥绿
        waterGrad.addColorStop(1.00, `rgba(58, 61, 43, ${baseAlpha * 0.92})`); // 近壁泥沙色
        ctx.fillStyle = waterGrad;
        ctx.fillRect(28, 12, 1100, 114);

        // (b) 泥沙浑浊雾感叠加（进一步削弱水下硬边对比度，营造“隔着脏水看”的边缘发虚感）
        ctx.fillStyle = `rgba(64, 66, 46, ${0.11 * level})`;
        ctx.fillRect(28, 12, 1100, 114);

        // (c) 悬浮杂质斑块与细小泥沙颗粒（按当前阶段水流方向移动：涨水向西南扩散、高水位慢漂、抽水向排水沟与集水坑汇流）
        const isFlood = (phase === 'flood');
        const isDrain = (phase === 'drain');
        const siltVis = clamp01(0.30 + level * 0.70);

        // 大块缓慢漂移的深浅浑浊泥沙云斑（28 处）
        for (let i = 0; i < 28; i++) {
            const h1 = dockHash(i * 5.1 + 1.3);
            const h2 = dockHash(i * 9.7 + 4.2);
            const h3 = dockHash(i * 13.3 + 7.1);
            let ms = 68 + h1 * 1000;
            let md = 20 + h2 * 96;

            if (isFlood) {
                // 涨水：自东北进水口向西南池中推移扩散
                const shiftD = ((time * (6.5 + h3 * 5.0) + h2 * 96) % 96);
                md = 18 + shiftD;
                ms = 68 + ((h1 * 1000 + time * (h3 > 0.5 ? 4.2 : -4.2)) % 1000 + 1000) % 1000;
            } else if (isDrain) {
                // 抽水：明显向最近一侧排水沟（d=27 或 d=110）与最近集水坑收拢流动
                const targetGy = (h2 < 0.5) ? 27 : 110;
                const nearestSump = SUMP_PITS_S[Math.floor(h1 * SUMP_PITS_S.length) % SUMP_PITS_S.length];
                const prog = ((time * (0.24 + h3 * 0.16) + h2) % 1);
                const startD = (targetGy === 27) ? (58 - h2 * 16) : (78 + (h2 - 0.5) * 16);
                const startS = nearestSump + (h3 - 0.5) * 155;
                ms = startS + (nearestSump - startS) * prog * 0.85;
                md = startD + (targetGy - startD) * prog;
            } else {
                // 高水位停留：极缓慢无方向感微漂
                ms = 68 + ((h1 * 1000 + time * 1.4) % 1000);
                md = 20 + h2 * 96 + Math.sin(time * 0.4 + i) * 1.6;
            }

            const isLightSilt = (i % 3 !== 0);
            ctx.fillStyle = isLightSilt
                ? `rgba(88, 86, 56, ${(0.12 + h3 * 0.10) * siltVis})`   // 泥沙浅褐橄榄浑浊斑
                : `rgba(22, 30, 23, ${(0.14 + h3 * 0.10) * siltVis})`;  // 较深藻泥暗斑
            ctx.beginPath();
            ctx.ellipse(ms, md, 22 + h3 * 28, 5.5 + (i % 4) * 2.4, (h1 - 0.5) * 0.35, 0, Math.PI * 2);
            ctx.fill();
        }

        // 细小悬浮杂质颗粒纹理（84 个随水流漂移的细颗粒，强化脏水浑浊质感）
        for (let p = 0; p < 84; p++) {
            const ph1 = dockHash(p * 3.7 + 19.1);
            const ph2 = dockHash(p * 8.3 + 31.7);
            const ph3 = dockHash(p * 11.9 + 5.3);
            let px = 58 + ph1 * 1020;
            let py = 18 + ph2 * 100;

            if (isFlood) {
                py = 17 + ((ph2 * 100 + time * (10 + ph3 * 9)) % 100);
                px = 58 + ((ph1 * 1020 + Math.sin(time * 1.2 + p) * 8) % 1020 + 1020) % 1020;
            } else if (isDrain) {
                const targetGy = (ph2 < 0.5) ? 27 : 110;
                const nearestSump = SUMP_PITS_S[p % SUMP_PITS_S.length];
                const prog = ((time * (0.38 + ph3 * 0.22) + ph1) % 1);
                const startY = (targetGy === 27) ? (60 - ph2 * 22) : (76 + (ph2 - 0.5) * 22);
                const startX = nearestSump + (ph3 - 0.5) * 170;
                px = startX + (nearestSump - startX) * prog * 0.90;
                py = startY + (targetGy - startY) * prog;
            } else {
                px = 58 + ((ph1 * 1020 + time * 1.6) % 1020);
                py = 18 + ph2 * 100 + Math.sin(time * 0.5 + p * 0.9) * 1.0;
            }

            ctx.fillStyle = (p % 2 === 0)
                ? `rgba(116, 114, 78, ${(0.20 + ph3 * 0.14) * siltVis})`
                : `rgba(26, 34, 24, ${(0.22 + ph3 * 0.14) * siltVis})`;
            ctx.fillRect(px, py, 1.3 + (p % 2) * 0.7, 1.1 + (p % 3 === 0 ? 0.6 : 0));
        }

        // (d) 水面微波（高水位停留时仅保留缓慢轻微波，绝不喧闹）
        const waveAmp = isFlood ? 1.15 : (isDrain ? 0.65 : 0.45);
        const waveSpeed = isFlood ? 2.6 : (isDrain ? 1.9 : 0.9);
        const waveDrift = isFlood ? 11.0 : (isDrain ? 7.5 : 2.2);
        ctx.strokeStyle = `rgba(164, 178, 158, ${(isFlood ? 0.11 : (isDrain ? 0.09 : 0.075)) * siltVis})`;
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        for (let row = 0; row < 7; row++) {
            const wy = 21 + row * 15.2 + Math.sin(time * 0.55 + row) * (isFlood ? 1.6 : 0.8);
            for (let seg = 0; seg < 11; seg++) {
                const wx0 = 60 + seg * 96 + ((time * waveDrift * (row % 2 === 0 ? 1 : -0.65) + row * 29) % 96);
                const len = 24 + (seg % 3) * 12;
                ctx.moveTo(wx0, wy);
                ctx.quadraticCurveTo(
                    wx0 + len * 0.5,
                    wy + Math.sin(time * waveSpeed + seg * 1.3 + row) * waveAmp,
                    wx0 + len,
                    wy
                );
            }
        }
        ctx.stroke();

        // 4) 涨水段：东北阶梯坞壁 4 处矩形进水涵洞口强烈涌水柱、白色翻涌泡沫/气泡与向外推进波纹（一眼辨认涨水）
        if (inflowStrength > 0.02) {
            INTAKE_CULVERTS_S.forEach((cs, idx) => {
                const pulse = 0.88 + 0.12 * Math.sin(time * 7.2 + idx * 1.9);
                const jetLen = (18 + inflowStrength * 20) * pulse;

                // 明显涌入水柱与白浊湍流水舌
                const jetGrad = ctx.createLinearGradient(0, 16, 0, 16 + jetLen);
                jetGrad.addColorStop(0.00, `rgba(228, 234, 222, ${0.78 * inflowStrength})`);
                jetGrad.addColorStop(0.35, `rgba(196, 208, 190, ${0.52 * inflowStrength})`);
                jetGrad.addColorStop(0.75, `rgba(146, 164, 144, ${0.22 * inflowStrength})`);
                jetGrad.addColorStop(1.00, 'rgba(116, 136, 118, 0)');
                ctx.fillStyle = jetGrad;
                ctx.beginPath();
                ctx.moveTo(cs - 7.5, 16.5);
                ctx.lineTo(cs + 7.5, 16.5);
                ctx.lineTo(cs + 18.0, 16.5 + jetLen);
                ctx.lineTo(cs - 18.0, 16.5 + jetLen);
                ctx.closePath();
                ctx.fill();

                // 涵洞口翻涌白色湍流泡沫团与密集气泡
                ctx.fillStyle = `rgba(236, 240, 232, ${0.72 * inflowStrength})`;
                for (let b = 0; b < 11; b++) {
                    const phaseB = ((time * 2.1 + idx * 0.37 + b * 0.095) % 1);
                    const bx = cs + Math.sin(b * 3.1 + time * 4.5 + idx) * (5 + phaseB * 14);
                    const by = 18 + phaseB * (jetLen * 0.96);
                    const br = (2.1 - phaseB * 1.4) * (0.8 + 0.35 * (b % 2));
                    ctx.beginPath();
                    ctx.arc(bx, by, Math.max(0.45, br), 0, Math.PI * 2);
                    ctx.fill();
                }

                // 涵洞口向外推进的 4 道波纹与白色泡沫推进弧
                for (let rIdx = 0; rIdx < 4; rIdx++) {
                    const rp = ((time * 0.78 + idx * 0.23 + rIdx * 0.25) % 1);
                    const radS = 11 + rp * 54;
                    const radD = 5 + rp * 26;
                    ctx.strokeStyle = `rgba(218, 228, 212, ${(1 - rp) * 0.52 * inflowStrength})`;
                    ctx.lineWidth = 1.25 - rp * 0.45;
                    ctx.beginPath();
                    ctx.ellipse(cs, 18.5 + rp * 8, radS, radD, 0, 0.06 * Math.PI, 0.94 * Math.PI);
                    ctx.stroke();
                }
            });
        }

        // 5) 抽水段：全场向排水沟与集水坑汇集的明显流动纹理与细流线、排水沟加速急流、10 处集水坑醒目漩涡与泡沫（一眼辨认抽水）
        if (drainFlow > 0.02) {
            const flowAlpha = drainFlow * clamp01(0.45 + level * 0.85);

            // (a) 沿双侧排水沟（d=27, 110）加速冲向最近集水坑的急流细丝与泡沫条
            [27, 110].forEach((gy, gi) => {
                for (let f = 0; f < 24; f++) {
                    const baseS = 108 + f * 41;
                    // 确定朝向最近集水坑的流动方向
                    let nearest = SUMP_PITS_S[0];
                    let bestDist = Math.abs(baseS - nearest);
                    for (let si = 1; si < SUMP_PITS_S.length; si++) {
                        const d0 = Math.abs(baseS - SUMP_PITS_S[si]);
                        if (d0 < bestDist) {
                            bestDist = d0;
                            nearest = SUMP_PITS_S[si];
                        }
                    }
                    const dir = nearest >= baseS ? 1 : -1;
                    const prog = ((time * 1.45 + f * 0.19 + gi * 0.37) % 1);
                    const fx = baseS + dir * prog * Math.min(46, bestDist);
                    const fy = gy + (f % 3 - 1) * 1.3;
                    ctx.strokeStyle = `rgba(206, 218, 200, ${(0.34 + 0.16 * (1 - prog)) * flowAlpha})`;
                    ctx.lineWidth = 1.05;
                    ctx.beginPath();
                    ctx.moveTo(fx - dir * 13, fy);
                    ctx.lineTo(fx + dir * 4, fy);
                    ctx.stroke();
                }
            });

            // (b) 池面全域朝两侧排水沟与 10 处集水坑汇集的弧形流线（不看水位也能一眼看出在抽水）
            [27, 110].forEach((gy, gi) => {
                const inwardSign = (gi === 0) ? 1 : -1;
                SUMP_PITS_S.forEach((px, pi) => {
                    // 7 条呈扇形从池心曲折汇入每个集水坑的细流线
                    for (let k = -3; k <= 3; k++) {
                        const prog = ((time * 0.95 + pi * 0.17 + (k + 3) * 0.14) % 1);
                        const startDist = 26 + Math.abs(k) * 4;
                        const curDist = (1 - prog) * startDist + 3.5;
                        const nextDist = Math.max(2.0, curDist - 9.5);
                        const sx = px + k * curDist * 0.92;
                        const sy = gy + inwardSign * curDist * 0.82;
                        const ex = px + k * nextDist * 0.72;
                        const ey = gy + inwardSign * nextDist * 0.76;

                        ctx.strokeStyle = `rgba(198, 212, 192, ${(0.36 * (0.35 + 0.65 * Math.sin(prog * Math.PI))) * flowAlpha})`;
                        ctx.lineWidth = 0.95;
                        ctx.beginPath();
                        ctx.moveTo(sx, sy);
                        ctx.quadraticCurveTo((sx + ex) * 0.5, (sy + ey) * 0.5 + inwardSign * 1.2, ex, ey);
                        ctx.stroke();
                    }

                    // 集水坑上方醒目旋转漩涡（外/中/内三圈螺旋白沫弧 + 深色抽吸涡眼）
                    const spin = (time * 4.8 + pi * 1.1 + gi * 2.0) % (Math.PI * 2);
                    // 漩涡外围浅沫晕圈
                    ctx.strokeStyle = `rgba(218, 228, 212, ${0.42 * flowAlpha})`;
                    ctx.lineWidth = 1.2;
                    ctx.beginPath();
                    ctx.arc(px, gy, 7.2, spin, spin + Math.PI * 1.05);
                    ctx.stroke();

                    ctx.strokeStyle = `rgba(230, 238, 224, ${0.58 * flowAlpha})`;
                    ctx.lineWidth = 1.05;
                    ctx.beginPath();
                    ctx.arc(px, gy, 4.6, spin + Math.PI * 0.85, spin + Math.PI * 1.95);
                    ctx.stroke();

                    ctx.strokeStyle = `rgba(222, 232, 216, ${0.52 * flowAlpha})`;
                    ctx.lineWidth = 0.85;
                    ctx.beginPath();
                    ctx.arc(px, gy, 2.5, spin + Math.PI * 0.25, spin + Math.PI * 1.35);
                    ctx.stroke();

                    // 漩涡中心深色吸口
                    ctx.fillStyle = `rgba(12, 18, 13, ${0.62 * flowAlpha})`;
                    ctx.beginPath();
                    ctx.arc(px, gy, 1.75, 0, Math.PI * 2);
                    ctx.fill();
                });
            });
        }

        // 6) 坞壁 6 盏工作灯在浑浊水面上的微弱模糊摇曳反光（压低清晰度，绝非镜面清澈感）
        const reflSprite = getSubGlowSprite(
            'sub_water_refl_v1',
            'rgba(232, 212, 152, 0.34)',
            'rgba(196, 168, 100, 0.12)',
            'rgba(196, 168, 100, 0)'
        );
        const reflAlpha = clamp01(0.16 + level * 0.42);
        WORK_LIGHT_S.forEach((ls, idx) => {
            const wob1 = Math.sin(time * 2.4 + idx * 1.7) * 2.0;
            const wob2 = Math.cos(time * 2.1 + idx * 2.3) * 1.6;
            ctx.save();
            ctx.globalAlpha = 0.36 * reflAlpha;
            ctx.drawImage(reflSprite, ls - 14 + wob1, 18.5, 28, 12);
            ctx.drawImage(reflSprite, ls - 14 + wob2, 106.5, 28, 12);
            ctx.restore();

            // 极柔和浑浊波光断条
            ctx.strokeStyle = `rgba(230, 212, 156, ${0.14 * reflAlpha})`;
            ctx.lineWidth = 0.85;
            for (let b = 0; b < 2; b++) {
                const bx = ls + Math.sin(time * 2.9 + idx + b * 2.1) * 3.2;
                const halfW = 3.2 - b * 0.8;
                ctx.beginPath();
                ctx.moveTo(bx - halfW, 21.8 + b * 2.8);
                ctx.lineTo(bx + halfW, 21.8 + b * 2.8);
                ctx.moveTo(bx - halfW, 114.8 - b * 2.8);
                ctx.lineTo(bx + halfW, 114.8 - b * 2.8);
                ctx.stroke();
            }
        });

        ctx.restore(); // end waterPoly clip

        // 7) 坞壁与水面交界处的浅色泡沫带（涨水/抽水时更明显，严格跟随水位上下移动）
        const edgeAlpha = clamp01(level * 2.4);
        const foamBoost = 1.0 + inflowStrength * 0.45 + drainFlow * 0.35;
        ctx.strokeStyle = `rgba(202, 214, 196, ${Math.min(0.56, 0.36 * edgeAlpha * foamBoost)})`;
        ctx.lineWidth = 1.35;
        tracePoly(ctx, waterPoly);
        ctx.stroke();

        ctx.save();
        ctx.setLineDash([7, 5, 3, 6]);
        ctx.lineDashOffset = -((time * (isFlood ? 7.5 : (isDrain ? 6.0 : 2.2))) % 21);
        ctx.strokeStyle = `rgba(228, 236, 222, ${Math.min(0.52, 0.30 * edgeAlpha * foamBoost)})`;
        ctx.lineWidth = 1.05;
        tracePoly(ctx, waterPoly);
        ctx.stroke();
        ctx.restore();
    }

    ctx.restore(); // end DOCK_POLY_SD clip
}

// -------------------------------------------------------------------------
// 4B. 潜艇下腹水线、被淹没的西南鞍座下半部浑浊半透明水膜、挂水滴 + 动态灯光层
//     水线严格位于艇身中下部（d=93.5..106.5），绝不淹没甲板（d=42..80）、导弹舱盖或 DDS！
// -------------------------------------------------------------------------
function drawDrydockWaterOverLowerHullAndLights(ctx, time, state) {
    const { level, wetLevel, inflowStrength, drainFlow, dripStrength, waterHullD, pumpActive } = state;
    const bilgeStations = [214, 314, 414, 514, 614, 714, 814, 914];

    ctx.save();
    tracePoly(ctx, DOCK_POLY_SD);
    ctx.clip();

    // 1) 艇身中下部及近侧西南鞍座下半部的水下覆盖层（与池水保持一致的浑浊不透明度）
    if (level > 0.04) {
        const submergeAlpha = clamp01((level - 0.04) / 0.96);
        const foamBoost = 1.0 + inflowStrength * 0.35 + drainFlow * 0.30;

        // (a) 覆盖在西南鞍座下半部 + 潜艇西南下腹弧面（d >= waterHullD）的浑浊半透明水膜
        ctx.save();
        ctx.beginPath();
        ctx.rect(40, waterHullD, 1070, 128 - waterHullD);
        ctx.clip();

        ctx.fillStyle = `rgba(42, 54, 41, ${0.64 * submergeAlpha})`;
        traceHullOutline(ctx, 0, 0, 1.0);
        ctx.fill();

        bilgeStations.forEach((bs) => {
            const hb = getHullHalfBeam(bs);
            const swEdgeD = 68 + hb;
            ctx.fillRect(bs - 9.5, swEdgeD - 7, 19, 17);
        });
        ctx.restore();

        // (b) 沿潜艇西南弧面水线交界处的浅色水线与泡沫边（动态随水位在 d=99 -> d=93.5 间升降）
        let contactStart = -1;
        let contactEnd = -1;
        for (let s = 114; s <= 1072; s += 6) {
            if (68 + getHullHalfBeam(s) >= waterHullD + 0.5) {
                if (contactStart < 0) contactStart = s;
                contactEnd = s;
            }
        }
        if (contactStart >= 0 && contactEnd > contactStart + 8) {
            ctx.strokeStyle = `rgba(208, 220, 202, ${Math.min(0.68, 0.50 * submergeAlpha * foamBoost)})`;
            ctx.lineWidth = 1.3;
            ctx.beginPath();
            for (let s = contactStart; s <= contactEnd; s += 10) {
                const wy = waterHullD + Math.sin(time * 2.4 + s * 0.055) * 0.55;
                if (s === contactStart) ctx.moveTo(s, wy);
                else ctx.lineTo(s, wy);
            }
            ctx.stroke();

            // 贴合艇身水线的断续泡沫带
            ctx.save();
            ctx.setLineDash([6, 5, 2, 5]);
            ctx.lineDashOffset = (time * 3.8) % 18;
            ctx.strokeStyle = `rgba(232, 240, 228, ${Math.min(0.62, 0.42 * submergeAlpha * foamBoost)})`;
            ctx.lineWidth = 1.0;
            ctx.beginPath();
            for (let s = contactStart + 4; s <= contactEnd - 4; s += 12) {
                const wy = waterHullD + 1.0 + Math.sin(time * 2.1 + s * 0.06) * 0.45;
                if (s === contactStart + 4) ctx.moveTo(s, wy);
                else ctx.lineTo(s, wy);
            }
            ctx.stroke();
            ctx.restore();
        }

        // (c) 西南侧 8 座鞍座钢斜撑与水面的环绕泡沫线
        ctx.strokeStyle = `rgba(220, 232, 214, ${Math.min(0.62, 0.46 * submergeAlpha * foamBoost)})`;
        ctx.lineWidth = 1.05;
        bilgeStations.forEach((bs, bi) => {
            const hb = getHullHalfBeam(bs);
            const swEdgeD = 68 + hb;
            if (waterHullD <= swEdgeD + 7.5 && waterHullD >= swEdgeD - 6.0) {
                const wob = Math.sin(time * 2.6 + bi * 1.4) * 0.4;
                ctx.beginPath();
                ctx.moveTo(bs - 7.5, waterHullD + wob);
                ctx.lineTo(bs + 7.5, waterHullD + wob);
                ctx.stroke();
            }
        });
    }

    // 2) 艇身下腹干湿过渡带（水位下降后，高水位线 93.5 到当前水线之间留有暗色潮湿反光带，缓慢风干）
    if (wetLevel > level + 0.02) {
        const wetHullD = 106.5 - wetLevel * 13.0;
        const hullDryAlpha = clamp01((wetLevel - level) * 2.2) * Math.min(1, wetLevel * 2.4);
        if (waterHullD > wetHullD + 0.5) {
            ctx.save();
            traceHullOutline(ctx, 0, 0, 1.0);
            ctx.clip();
            ctx.fillStyle = `rgba(6, 10, 12, ${0.42 * hullDryAlpha})`;
            ctx.fillRect(110, wetHullD, 965, Math.min(99.5, waterHullD) - wetHullD);
            // 湿润下腹细微水光棱
            ctx.strokeStyle = `rgba(176, 194, 184, ${0.18 * hullDryAlpha})`;
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            ctx.moveTo(195, wetHullD + 0.5);
            ctx.lineTo(1025, wetHullD + 0.5);
            ctx.stroke();
            ctx.restore();
        }
    }

    // 3) 抽水段艇身下腹与西南鞍座挂水滴并向下滴落（含落点微小水花环）
    if (dripStrength > 0.02) {
        const dripSites = [
            214, 268, 314, 366, 414, 464, 514, 566,
            614, 666, 714, 766, 814, 864, 914, 968,
        ];
        dripSites.forEach((ds, idx) => {
            const period = 1.15 + (idx % 4) * 0.27;
            const prog = ((time / period) + dockHash(idx * 17.3)) % 1;
            const hb = getHullHalfBeam(ds);
            const startD = Math.min(68 + hb - 1.5, Math.max(88.5, waterHullD - 2.0));
            const fallDist = Math.max(4.5, Math.min(15.5, (68 + hb + 9.5) - startD));

            if (prog < 0.78) {
                // 下坠中的细小水滴
                const fp = prog / 0.78;
                const dy = startD + fp * fp * fallDist;
                const a = dripStrength * (0.28 + 0.42 * (1 - fp * 0.35));
                ctx.fillStyle = `rgba(196, 212, 200, ${a})`;
                ctx.beginPath();
                ctx.ellipse(ds + (idx % 2 ? 1.5 : -1.5), dy, 0.85, 1.75, 0, 0, Math.PI * 2);
                ctx.fill();
            } else {
                // 滴落到退去的水面/潮湿坞底时激起的微小涟漪环
                const rp = (prog - 0.78) / 0.22;
                const landY = startD + fallDist;
                ctx.strokeStyle = `rgba(202, 216, 202, ${dripStrength * (1 - rp) * 0.38})`;
                ctx.lineWidth = 0.7;
                ctx.beginPath();
                ctx.ellipse(ds + (idx % 2 ? 1.5 : -1.5), landY, 1.2 + rp * 4.2, 0.7 + rp * 2.0, 0, 0, Math.PI * 2);
                ctx.stroke();
            }
        });
    }

    ctx.restore(); // end DOCK_POLY_SD clip

    // 4) 轻量动态灯光层（含围壳航行灯、DDS 状态灯、6 盏坞壁工作灯、以及抽水段专属排水泵指示灯）
    drawSubmarineDynamicLights(ctx, time, pumpActive);
}

// =========================================================================
// 5. 轻量动态灯光层（围壳顶航行灯、DDS 状态灯、坞壁工作灯、排水泵运行指示灯）
//    全链路无 shadowBlur
// =========================================================================
function drawSubmarineDynamicLights(ctx, time, pumpActive) {
    const glowWarm = getSubGlowSprite(
        'sub_warm_v1',
        'rgba(255, 248, 225, 0.92)',
        'rgba(253, 215, 130, 0.34)',
        'rgba(253, 215, 130, 0)'
    );
    const glowStatus = getSubGlowSprite(
        'sub_status_v1',
        'rgba(187, 247, 208, 0.90)',
        'rgba(52, 211, 153, 0.30)',
        'rgba(52, 211, 153, 0)'
    );
    const glowWork = getSubGlowSprite(
        'sub_work_v1',
        'rgba(254, 243, 199, 0.78)',
        'rgba(245, 194, 102, 0.22)',
        'rgba(245, 194, 102, 0)'
    );
    const glowPump = getSubGlowSprite(
        'sub_pump_v1',
        'rgba(254, 215, 120, 0.92)',
        'rgba(217, 138, 36, 0.32)',
        'rgba(217, 138, 36, 0)'
    );

    // 1) 围壳顶部航行/锚泊灯（缓慢平稳闪烁 ~0.40 Hz，克制小光晕）
    const navCycle = (Math.sin(time * 2.5) + 1) * 0.5;
    const navPulse = 0.22 + 0.78 * Math.pow(navCycle, 2.2);
    const navS = 785;
    const navD = 46.5 + 0.2 - 14.5; // 最高通信桅杆顶端 (785, 32.2)
    drawGlowDot(ctx, glowWarm, navS, navD, 9.5 + navPulse * 3.5, 0.28 + navPulse * 0.42);
    ctx.fillStyle = `rgba(255, 250, 230, ${0.45 + navPulse * 0.55})`;
    ctx.beginPath();
    ctx.arc(navS, navD, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // 2) 西南侧开启 DDS 后缘状态指示灯（克制慢呼吸，不刺眼）
    const ddsPulse = 0.55 + 0.45 * Math.sin(time * 1.85 + 1.1);
    const ddsLampS = 661.5;
    const ddsLampD = 70.5 - 4.2 - 7.4 + 2.2; // (661.5, 61.1)
    drawGlowDot(ctx, glowStatus, ddsLampS, ddsLampD, 6.2 + ddsPulse * 1.8, 0.24 + ddsPulse * 0.26);
    ctx.fillStyle = `rgba(167, 243, 208, ${0.50 + ddsPulse * 0.45})`;
    ctx.beginPath();
    ctx.arc(ddsLampS, ddsLampD, 1.25, 0, Math.PI * 2);
    ctx.fill();

    // 3) 干船坞坞壁边缘 6 盏小型工业工作灯（极克制微暖光，无霓虹溢散）
    for (let i = 0; i < WORK_LIGHT_S.length; i++) {
        const ls = WORK_LIGHT_S[i];
        const flicker = 0.88 + 0.12 * Math.sin(time * 1.3 + i * 2.1);
        drawGlowDot(ctx, glowWork, ls, 14.2, 11.5, 0.26 * flicker);
        drawGlowDot(ctx, glowWork, ls, 121.8, 11.5, 0.26 * flicker);
    }

    // 4) 排水泵运行状态指示灯（仅在抽水段亮起，其余三段保持熄灭）
    if (pumpActive) {
        const pumpPulse = 0.65 + 0.35 * Math.sin(time * 4.2);
        drawGlowDot(ctx, glowPump, PUMP_LAMP_SD.s, PUMP_LAMP_SD.d, 6.5 + pumpPulse * 1.8, 0.34 + pumpPulse * 0.28);
        ctx.fillStyle = `rgba(254, 215, 110, ${0.65 + pumpPulse * 0.35})`;
        ctx.beginPath();
        ctx.arc(PUMP_LAMP_SD.s, PUMP_LAMP_SD.d, 1.5, 0, Math.PI * 2);
        ctx.fill();
    }
}

// =========================================================================
// 导出入口：双层 2x 超采样静态烘焙（坞底 + 潜艇）+ 90s 循环动态水体 + 轻量动态灯光
// =========================================================================
export function getEastSubmarineDrydockProp(config) {
    const originX = (config && config.originX !== undefined) ? config.originX : 2140.1;
    const originY = (config && config.originY !== undefined) ? config.originY : 496.3;
    const angle = (config && config.angle !== undefined)
        ? config.angle
        : Math.atan2(1206.3 - 496.3, 3045.1 - 2140.1);

    // 计算轴对齐世界包围盒（确保完整囊括干船坞、潜艇、斜俯视桅杆与西南投影）
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const toWorld = (s, d) => ({
        x: originX + s * cosA - d * sinA,
        y: originY + s * sinA + d * cosA,
    });
    const corners = [[15, -5], [1140, -5], [1140, 140], [15, 140]].map(([s, d]) => toWorld(s, d));
    const minX = Math.floor(Math.min(...corners.map((p) => p.x))) - 10;
    const maxX = Math.ceil(Math.max(...corners.map((p) => p.x))) + 10;
    const minY = Math.floor(Math.min(...corners.map((p) => p.y))) - 10;
    const maxY = Math.ceil(Math.max(...corners.map((p) => p.y))) + 10;
    const boxW = maxX - minX;
    const boxH = maxY - minY;
    const cx = minX + boxW * 0.5;
    const cy = minY + boxH * 0.5;

    const bakeLayer = (drawFn) => {
        const SS = 2;
        const hi = document.createElement('canvas');
        hi.width = boxW * SS;
        hi.height = boxH * SS;
        const hctx = hi.getContext('2d');
        hctx.save();
        hctx.scale(SS, SS);
        hctx.translate(originX - minX, originY - minY);
        hctx.rotate(angle);
        drawFn(hctx);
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
        type: 'east_submarine_drydock',
        cx,
        cy,
        x: minX,
        y: minY,
        w: boxW,
        h: boxH,
        noCollision: true,
        hideLabel: true,
        draw: (ctx) => {
            // 视口剔除
            const camX = Math.max(0, window.cameraX || 0);
            const camY = Math.max(0, window.cameraY || 0);
            const vw = window.innerWidth || 1920;
            const vh = window.innerHeight || 1080;
            if (maxX + 60 < camX || minX - 60 > camX + vw ||
                maxY + 60 < camY || minY - 60 > camY + vh) {
                return;
            }

            const cacheKey = '__l8EastOhioSSGNV3_' + Math.round(originX) + '_' + Math.round(originY);
            if (!window[cacheKey]) {
                window[cacheKey] = {
                    dockCanvas: bakeLayer(drawDrydockFloorAndUnderSaddles),
                    subCanvas: bakeLayer(drawOhioSSGNStatic),
                };
            }
            const layers = window[cacheKey];

            const time = (typeof performance !== 'undefined' && performance.now)
                ? (performance.now() * 0.001)
                : ((Date.now() - MODULE_START_MS) * 0.001);
            const waterState = getDrydockWaterState(time);

            // 1) 1:1 轴对齐贴图：风化土黄/铁锈红干船坞坞底 + 龙骨墩与远侧鞍座
            ctx.save();
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(layers.dockCanvas, minX, minY, boxW, boxH);
            ctx.imageSmoothingEnabled = true;

            // 2) 夹层动态水体：干湿过渡、残留水洼、半透明浑浊水体、进水涌流、抽水漩涡、工作灯摇曳倒影
            ctx.save();
            ctx.translate(originX, originY);
            ctx.rotate(angle);
            drawDrydockWaterUnderHull(ctx, time, waterState);
            ctx.restore();

            // 3) 1:1 轴对齐贴图：潜艇本体 + 近侧鞍座上部斜撑 + 台风级式双层舱盖与三枚战斧露头 + 双 DDS + 围壳
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(layers.subCanvas, minX, minY, boxW, boxH);
            ctx.imageSmoothingEnabled = true;

            // 4) 艇身下腹水线与鞍座下半部浸水膜、下腹潮湿风干带、抽水挂水滴 + 轻量动态灯光（含抽水泵状态灯）
            ctx.translate(originX, originY);
            ctx.rotate(angle);
            drawDrydockWaterOverLowerHullAndLights(ctx, time, waterState);
            ctx.restore();
        },
    };
}
