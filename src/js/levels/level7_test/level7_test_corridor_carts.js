// =========================================================================
// Level 8 东侧房间 · 停机坪水平通道整备区两台正式设备车
//   1. 地面电源车 (GPU - Ground Power Unit)：46×21px 主车体，高大柴油拖车，粗航空电缆
//   2. 液压油源车 (HPU - Hydraulic Power Unit)：40×17.5px 主车体，低矮长条推车，双色细软管 + 接油盘油渍
// 架构（严格沿用现有 L8 道具体系）：
//   - 静态主体 3× 超采样一次烘焙至 2× 逻辑离屏缓存（绘制时 5 参数 1:1 映射，细小仪表/百叶/螺栓锐利清晰）
//   - 动态层仅逐帧绘制运转待命部件（指针微摆、风扇隐现旋转、状态灯错峰闪烁、微弱排气热浪、液面微晃、软管微脉动）
//   - 全链路 shadowBlur = 0（发光提示采用预烘焙径向光晕贴图），纯视觉无碰撞（noCollision: true）
//   - 色系对齐停机坪与 CV-22（先进一代浅灰白机身 + 安全黄/橙警示件 + 轻度实用磨损）
// =========================================================================

const TWO_PI = Math.PI * 2;

// 预烘焙径向微光贴图（零 shadowBlur，克制收敛）
function getCartGlowSprite(key, innerRgba, midRgba, outerRgba) {
    if (!window.__l8CorridorCartGlowV1) window.__l8CorridorCartGlowV1 = {};
    if (window.__l8CorridorCartGlowV1[key]) return window.__l8CorridorCartGlowV1[key];
    const sz = 48;
    const c = document.createElement('canvas');
    c.width = sz;
    c.height = sz;
    const gctx = c.getContext('2d');
    const half = sz * 0.5;
    const grad = gctx.createRadialGradient(half, half, 0.5, half, half, half);
    grad.addColorStop(0, innerRgba);
    grad.addColorStop(0.35, midRgba);
    grad.addColorStop(1, outerRgba);
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, sz, sz);
    window.__l8CorridorCartGlowV1[key] = c;
    return c;
}

function drawGlowDot(ctx, sprite, x, y, radius, alpha) {
    if (alpha <= 0.01 || radius <= 0.1) return;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2);
    ctx.restore();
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

function isCartVisible(x, y, w, h) {
    const camX = Math.max(0, window.cameraX || 0);
    const camY = Math.max(0, window.cameraY || 0);
    const viewW = (typeof window !== 'undefined' && window.innerWidth) ? window.innerWidth : 1400;
    const viewH = (typeof window !== 'undefined' && window.innerHeight) ? window.innerHeight : 900;
    const pad = 120;
    return !(x + w < camX - pad || x > camX + viewW + pad || y + h < camY - pad || y > camY + viewH + pad);
}

// =========================================================================
// 1. 地面电源车 (GPU - Ground Power Unit)
//    停放：通道西段贴北墙，主车体 46×21px (x=2303..2349, y=1136.5..1157.5)
//    车头朝西（停机坪方向），操作面板朝南（通道中央），车尾牵引杆收起于东侧，粗航空电缆向西引出
// =========================================================================
export const EAST_GPU_CART_SPEC = {
    cx: 2326.0,
    cy: 1148.0,
    bodyW: 46.0,
    bodyH: 21.0,
    // 局部坐标系原点在主车体中心 (2326.0, 1148.0)：
    // 车体占 x=[-23..+23], y=[-10.5..+10.5]，北轮外沿 y=1136.55 严格贴于北划线内沿(1136.25)内侧不重合
    // 电缆向西延展至 x=-41.5，收起牵引杆向东延展至 x=+29.0
    boxLeft: -44,
    boxTop: -15,
    boxW: 78,
    boxH: 30,
};

function drawGpuStatic(ctx) {
    const hw = 23.0; // 半长 23px (全长 46px)
    const hh = 10.5; // 半宽 10.5px (全宽 21px)

    // -----------------------------------------------------------------
    // A. 双层接地暗影（较厚实高差落影，凸显 GPU 比液压车更高大厚重）
    // -----------------------------------------------------------------
    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 10, 0.34)';
    traceRoundRect(ctx, -hw + 1.8, -hh + 2.4, hw * 2 + 1.2, hh * 2 + 0.8, 2.8);
    ctx.fill();
    ctx.fillStyle = 'rgba(2, 6, 10, 0.48)';
    traceRoundRect(ctx, -hw + 0.8, -hh + 1.3, hw * 2 + 0.4, hh * 2 + 0.3, 2.4);
    ctx.fill();
    ctx.restore();

    // -----------------------------------------------------------------
    // B. 四轮拖车底盘、前轮转向架、轮拱、胎纹与轮毂螺栓（西侧为前转向轴）
    // -----------------------------------------------------------------
    // 纵梁底盘外露端头与前转向横拉杆
    ctx.fillStyle = '#252e38';
    ctx.fillRect(-hw - 0.6, -hh + 2.2, 2.0, hh * 2 - 4.4);
    ctx.fillRect(hw - 1.4, -hh + 2.2, 2.0, hh * 2 - 4.4);
    // 前轴转向拉杆与转向节（略微露于前轮内侧）
    ctx.strokeStyle = '#3b4754';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(-14.5, -hh - 0.4);
    ctx.lineTo(-14.5, hh + 0.4);
    ctx.stroke();
    ctx.fillStyle = '#4f5d6b';
    ctx.fillRect(-15.6, -hh - 0.8, 2.2, 1.5);
    ctx.fillRect(-15.6, hh - 0.7, 2.2, 1.5);

    // 4 只重型充气橡胶轮（带胎纹、轮毂、螺栓与轻微轮胎灰）
    const wheels = [
        { x: -14.5, y: -hh - 0.65, w: 7.4, h: 2.3, front: true, side: -1 },
        { x: -14.5, y:  hh - 1.65, w: 7.4, h: 2.3, front: true, side:  1 },
        { x:  13.8, y: -hh - 0.65, w: 7.8, h: 2.4, front: false, side: -1 },
        { x:  13.8, y:  hh - 1.75, w: 7.8, h: 2.4, front: false, side:  1 },
    ];
    for (const wh of wheels) {
        // 轮胎灰尘印迹（北侧收紧避免探出上划线）
        ctx.fillStyle = 'rgba(72, 80, 88, 0.24)';
        ctx.fillRect(wh.x - wh.w * 0.5 - 0.6, wh.y + (wh.side < 0 ? -0.1 : 0.35), wh.w + 1.2, wh.h + 0.2);
        // 轮胎主体（带轻微轮胎灰质感）
        ctx.fillStyle = '#252b33';
        ctx.strokeStyle = '#0c1016';
        ctx.lineWidth = 0.55;
        traceRoundRect(ctx, wh.x - wh.w * 0.5, wh.y, wh.w, wh.h, 0.8);
        ctx.fill();
        ctx.stroke();
        // 胎面花纹横槽（每胎 5 条，微灰胎尘）
        ctx.strokeStyle = '#47515c';
        ctx.lineWidth = 0.42;
        for (let t = -2; t <= 2; t++) {
            const tx = wh.x + t * 1.25;
            ctx.beginPath();
            ctx.moveTo(tx, wh.y + 0.25);
            ctx.lineTo(tx, wh.y + wh.h - 0.25);
            ctx.stroke();
        }
        // 外露轮毂盖与螺栓点
        const hubY = wh.side < 0 ? wh.y + 0.45 : wh.y + wh.h - 0.45;
        ctx.fillStyle = '#bcc6d0';
        ctx.fillRect(wh.x - 1.6, hubY - 0.35, 3.2, 0.7);
        ctx.fillStyle = '#1a2028';
        ctx.fillRect(wh.x - 1.0, hubY - 0.2, 0.45, 0.4);
        ctx.fillRect(wh.x + 0.55, hubY - 0.2, 0.45, 0.4);
        // 轮拱/挡泥板折边（低调哑光白机身同色）
        ctx.fillStyle = '#c4cdd6';
        ctx.strokeStyle = '#1f2937';
        ctx.lineWidth = 0.42;
        const archY = wh.side < 0 ? -hh - 0.15 : hh - 1.05;
        ctx.fillRect(wh.x - wh.w * 0.5 - 0.9, archY, wh.w + 1.8, 1.2);
        ctx.strokeRect(wh.x - wh.w * 0.5 - 0.9, archY, wh.w + 1.8, 1.2);
    }

    // -----------------------------------------------------------------
    // C. 车尾（东侧）收起态 A 形拖车牵引杆 + 牵引环 + 锁止支架
    // -----------------------------------------------------------------
    ctx.save();
    // 牵引杆落地阴影
    ctx.strokeStyle = 'rgba(2, 6, 10, 0.40)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(hw + 0.6, -3.6);
    ctx.lineTo(hw + 5.6, 0.8);
    ctx.lineTo(hw + 0.6, 4.8);
    ctx.stroke();

    // 东侧牵引铰链座（双耳座）
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.5;
    ctx.fillRect(hw - 0.5, -5.0, 2.0, 2.2);
    ctx.strokeRect(hw - 0.5, -5.0, 2.0, 2.2);
    ctx.fillRect(hw - 0.5, 2.8, 2.0, 2.2);
    ctx.strokeRect(hw - 0.5, 2.8, 2.0, 2.2);

    // A 形钢管牵引臂（收起微斜姿态，杆身深钢灰 + 尖端安全黄警示段）
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 2.0;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(hw + 0.6, -4.0);
    ctx.lineTo(hw + 5.2, 0.0);
    ctx.lineTo(hw + 0.6, 4.0);
    ctx.stroke();

    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(hw + 0.6, -4.0);
    ctx.lineTo(hw + 5.2, 0.0);
    ctx.lineTo(hw + 0.6, 4.0);
    ctx.stroke();

    // 中部加强横撑
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(hw + 2.5, -2.2);
    ctx.lineTo(hw + 2.5, 2.2);
    ctx.stroke();

    // 杆端安全黄缓冲箍 + 圆形牵引环
    ctx.fillStyle = '#e0a916';
    ctx.fillRect(hw + 4.0, -1.1, 1.5, 2.2);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    ctx.arc(hw + 6.4, 0.0, 1.45, 0, TWO_PI);
    ctx.stroke();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.arc(hw + 6.4, 0.0, 1.45, 0, TWO_PI);
    ctx.stroke();
    ctx.restore();

    // -----------------------------------------------------------------
    // D. 主车体与高机身裙边（低调哑光白航空地勤漆面，明度高不刺眼，带轻度使用质感）
    // -----------------------------------------------------------------
    // 1) 下部底盘外裙边（哑光浅灰白金属裙边 + 下沿黄黑斜纹警示条）
    const skirtGrad = ctx.createLinearGradient(0, -hh, 0, hh);
    skirtGrad.addColorStop(0, '#d8dfe5');
    skirtGrad.addColorStop(0.5, '#c7d0d8');
    skirtGrad.addColorStop(1, '#aeb9c4');
    ctx.fillStyle = skirtGrad;
    ctx.strokeStyle = '#141c24';
    ctx.lineWidth = 0.9;
    traceRoundRect(ctx, -hw, -hh, hw * 2, hh * 2, 2.2);
    ctx.fill();
    ctx.stroke();

    // 南/北下沿黄黑反光警示条（贴车体最下缘）
    const drawHazardStrip = (sx, sy, sw, sh) => {
        ctx.save();
        ctx.beginPath();
        ctx.rect(sx, sy, sw, sh);
        ctx.clip();
        ctx.fillStyle = '#e0a916';
        ctx.fillRect(sx, sy, sw, sh);
        ctx.fillStyle = '#161c24';
        for (let k = -sh; k < sw + sh; k += 3.0) {
            ctx.beginPath();
            ctx.moveTo(sx + k, sy);
            ctx.lineTo(sx + k + 1.4, sy);
            ctx.lineTo(sx + k + 0.4, sy + sh);
            ctx.lineTo(sx + k - 1.0, sy + sh);
            ctx.closePath();
            ctx.fill();
        }
        ctx.restore();
        ctx.strokeStyle = 'rgba(12, 17, 23, 0.65)';
        ctx.lineWidth = 0.35;
        ctx.strokeRect(sx, sy, sw, sh);
    };
    drawHazardStrip(-hw + 3.2, -hh + 0.45, hw * 2 - 6.4, 1.35);
    drawHazardStrip(-hw + 3.2,  hh - 1.80, hw * 2 - 6.4, 1.35);

    // 2) 上层主罩壳顶盖（略低调的哑光白漆面，微向西北受光，不刺眼不发死灰）
    const topL = -hw + 1.6;
    const topT = -hh + 2.1;
    const topW = hw * 2 - 3.2;
    const topH = hh * 2 - 6.2; // 留出南侧 4.1px 作为朝向通道的操作面板斜面/凹槽区
    const bodyGrad = ctx.createLinearGradient(topL, topT, topL + topW * 0.4, topT + topH);
    bodyGrad.addColorStop(0.0, '#eef1f4');
    bodyGrad.addColorStop(0.48, '#e2e7ec');
    bodyGrad.addColorStop(1.0, '#cfd7df');
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 0.65;
    traceRoundRect(ctx, topL, topT, topW, topH, 1.4);
    ctx.fill();
    ctx.stroke();

    // 顶盖西北受光柔和棱线
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.moveTo(topL + 1.2, topT + 0.45);
    ctx.lineTo(topL + topW - 1.2, topT + 0.45);
    ctx.stroke();

    // -----------------------------------------------------------------
    // E. 顶面功能区：散热格栅(12条细槽)、检修盖板分缝、侧百叶窗、油箱盖、排气管、灭火器、接地卷盘、铭牌
    // -----------------------------------------------------------------
    // 1) 西中段主散热格栅（12 条平行细槽 + 纵肋，下方动态层绘制隐现转动扇叶）
    const grX = -19.2, grY = -7.2, grW = 14.4, grH = 9.4;
    ctx.fillStyle = '#10171f';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 0.6;
    traceRoundRect(ctx, grX, grY, grW, grH, 0.9);
    ctx.fill();
    ctx.stroke();
    // 12 条细散热槽杠（静态底槽，动态层再叠一次细杠保证扇叶在格栅之后）
    ctx.strokeStyle = '#8b99a8';
    ctx.lineWidth = 0.48;
    for (let i = 0; i < 12; i++) {
        const sx = grX + 1.1 + i * 1.11;
        ctx.beginPath();
        ctx.moveTo(sx, grY + 0.6);
        ctx.lineTo(sx, grY + grH - 0.6);
        ctx.stroke();
    }
    // 格栅横向加强筋与四角螺丝
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.moveTo(grX + 0.5, grY + grH * 0.5);
    ctx.lineTo(grX + grW - 0.5, grY + grH * 0.5);
    ctx.stroke();
    ctx.fillStyle = '#334155';
    for (const [bx, by] of [[grX + 0.8, grY + 0.8], [grX + grW - 0.8, grY + 0.8], [grX + 0.8, grY + grH - 0.8], [grX + grW - 0.8, grY + grH - 0.8]]) {
        ctx.beginPath();
        ctx.arc(bx, by, 0.42, 0, TWO_PI);
        ctx.fill();
    }

    // 2) 中东段双拼检修盖板（分缝、铰链、嵌入式拉手、紧固锁扣）
    const hatchX = -3.4, hatchY = -7.6, hatchW = 16.2, hatchH = 10.6;
    ctx.strokeStyle = '#52606f';
    ctx.lineWidth = 0.55;
    ctx.strokeRect(hatchX, hatchY, hatchW, hatchH);
    // 中央双门分缝
    ctx.beginPath();
    ctx.moveTo(hatchX + hatchW * 0.5, hatchY);
    ctx.lineTo(hatchX + hatchW * 0.5, hatchY + hatchH);
    ctx.stroke();
    // 4 个顶部铰链 + 2 个嵌入式黑色提手 + 4 颗快拆锁扣
    ctx.fillStyle = '#64748b';
    for (const hx of [hatchX + 2.2, hatchX + 5.8, hatchX + 10.4, hatchX + 14.0]) {
        ctx.fillRect(hx - 0.7, hatchY - 0.45, 1.4, 0.9);
    }
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(hatchX + 2.6, hatchY + hatchH - 2.3, 2.8, 1.15);
    ctx.fillRect(hatchX + 10.8, hatchY + hatchH - 2.3, 2.8, 1.15);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(hatchX + 3.1, hatchY + hatchH - 1.95, 1.8, 0.45);
    ctx.fillRect(hatchX + 11.3, hatchY + hatchH - 1.95, 1.8, 0.45);
    for (const lx of [hatchX + 1.0, hatchX + 7.1, hatchX + 9.1, hatchX + 15.2]) {
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.arc(lx, hatchY + 1.2, 0.4, 0, TWO_PI);
        ctx.fill();
    }

    // 3) 侧面通风百叶窗（北侧斜肩两组共 12 条横条 + 东侧小百叶组）
    ctx.strokeStyle = '#2c3744';
    ctx.lineWidth = 0.5;
    for (let g = 0; g < 2; g++) {
        const bx = -2.5 + g * 8.4;
        for (let s = 0; s < 5; s++) {
            const sy = -6.7 + s * 1.15;
            ctx.beginPath();
            ctx.moveTo(bx, sy);
            ctx.lineTo(bx + 5.4, sy);
            ctx.stroke();
        }
    }
    // 东侧端面散热细百叶
    for (let s = 0; s < 5; s++) {
        const sy = -5.8 + s * 1.4;
        ctx.beginPath();
        ctx.moveTo(18.8, sy);
        ctx.lineTo(20.6, sy);
        ctx.stroke();
    }

    // 4) 柴油加油口盖（东北侧带黄色识别环与防丢链）
    const fuelX = 15.6, fuelY = -5.6;
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(fuelX, fuelY, 1.9, 0, TWO_PI);
    ctx.fill();
    ctx.strokeStyle = '#e0a916';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.arc(fuelX, fuelY, 1.65, 0, TWO_PI);
    ctx.stroke();
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.arc(fuelX, fuelY, 1.1, 0, TWO_PI);
    ctx.fill();
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 0.45;
    ctx.beginPath();
    ctx.moveTo(fuelX - 0.7, fuelY);
    ctx.lineTo(fuelX + 0.7, fuelY);
    ctx.stroke();

    // 5) 顶面短排气管（东中偏北，管口深色 + 周围轻微熏黑）
    const exhX = 15.8, exhY = -1.3;
    const sootGrad = ctx.createRadialGradient(exhX, exhY, 0.8, exhX, exhY, 4.4);
    sootGrad.addColorStop(0.0, 'rgba(18, 20, 24, 0.48)');
    sootGrad.addColorStop(0.55, 'rgba(24, 26, 30, 0.22)');
    sootGrad.addColorStop(1.0, 'rgba(24, 26, 30, 0)');
    ctx.fillStyle = sootGrad;
    ctx.beginPath();
    ctx.arc(exhX, exhY, 4.4, 0, TWO_PI);
    ctx.fill();
    // 排气法兰座 + 短钢管 + 管口内孔
    ctx.fillStyle = '#475569';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.arc(exhX, exhY, 2.0, 0, TWO_PI);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1e252d';
    ctx.beginPath();
    ctx.arc(exhX, exhY, 1.35, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = '#090c10';
    ctx.beginPath();
    ctx.arc(exhX + 0.15, exhY + 0.1, 0.85, 0, TWO_PI);
    ctx.fill();
    // 防雨翻盖细边
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 0.45;
    ctx.beginPath();
    ctx.arc(exhX, exhY, 1.4, -Math.PI * 0.8, -Math.PI * 0.15);
    ctx.stroke();

    // 6) 车侧外挂灭火器（西北侧红色小瓶 + 双卡箍 + 黑喷嘴 + 铜阀头）
    const extX = -20.8, extY = -8.6;
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(extX - 0.6, extY - 0.4, 6.2, 2.6);
    ctx.fillStyle = '#dc2626';
    ctx.strokeStyle = '#450a0a';
    ctx.lineWidth = 0.45;
    traceRoundRect(ctx, extX, extY, 5.0, 1.85, 0.75);
    ctx.fill();
    ctx.stroke();
    // 高光条 + 2 道黑钢绑带 + 铜阀 + 黑喷喇叭
    ctx.fillStyle = 'rgba(254, 202, 202, 0.55)';
    ctx.fillRect(extX + 0.6, extY + 0.25, 3.6, 0.35);
    ctx.fillStyle = '#111827';
    ctx.fillRect(extX + 1.2, extY - 0.1, 0.55, 2.05);
    ctx.fillRect(extX + 3.4, extY - 0.1, 0.55, 2.05);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(extX + 4.8, extY + 0.45, 0.7, 0.9);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(extX + 5.4, extY + 0.2, 0.9, 1.4);

    // 7) 接地线卷盘 / 接地桩接口（东北角铜色卷盘与接地夹）
    const gndX = 19.6, gndY = -7.1;
    ctx.fillStyle = '#27313d';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.45;
    ctx.beginPath();
    ctx.arc(gndX, gndY, 1.65, 0, TWO_PI);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#c2782e';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.arc(gndX, gndY, 1.05, 0, TWO_PI);
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(gndX, gndY, 0.42, 0, TWO_PI);
    ctx.fill();

    // 8) 金属铭牌（小矩形银牌，带四角铆钉与极简 "GPU" 字样）
    const plateX = 14.0, plateY = 1.1;
    ctx.fillStyle = '#9aa7b4';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.4;
    ctx.fillRect(plateX, plateY, 6.2, 2.8);
    ctx.strokeRect(plateX, plateY, 6.2, 2.8);
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 2.1px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('GPU', plateX + 3.1, plateY + 1.5);

    // 9) 四角重型防撞胶条（带固定螺钉）
    const bumpers = [
        [-hw - 0.35, -hh - 0.35, 3.2, 2.1],
        [ hw - 2.85, -hh - 0.35, 3.2, 2.1],
        [-hw - 0.35,  hh - 1.75, 3.2, 2.1],
        [ hw - 2.85,  hh - 1.75, 3.2, 2.1],
    ];
    for (const [bx, by, bw, bh] of bumpers) {
        ctx.fillStyle = '#181e25';
        ctx.strokeStyle = '#090c10';
        ctx.lineWidth = 0.45;
        traceRoundRect(ctx, bx, by, bw, bh, 0.7);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#475569';
        ctx.fillRect(bx + 0.5, by + 0.4, bw - 1.0, 0.35);
    }

    // 10) 哑光白漆面使用痕迹与质感（边角轻掉漆露底灰 + 检修盖/面板边浅油污，不锈蚀不发脏）
    ctx.fillStyle = 'rgba(38, 32, 24, 0.14)';
    ctx.beginPath();
    ctx.ellipse(-8.5, 2.3, 3.4, 1.3, 0.18, 0, TWO_PI);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(4.6, -1.7, 2.7, 1.15, -0.28, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = 'rgba(32, 26, 18, 0.16)';
    ctx.beginPath();
    ctx.ellipse(11.8, 2.5, 2.2, 0.85, 0.1, 0, TWO_PI);
    ctx.fill();
    // 边角微露底漆灰痕
    ctx.fillStyle = 'rgba(71, 85, 105, 0.42)';
    ctx.fillRect(-21.1, -8.1, 1.8, 0.55);
    ctx.fillRect(19.2, -8.1, 1.9, 0.55);
    ctx.fillRect(-20.8, 2.4, 1.4, 0.5);
    ctx.fillRect(19.6, 2.3, 1.5, 0.5);

    // -----------------------------------------------------------------
    // F. 朝向通道侧（南侧 y=+3.2..+9.1）操作面板区（≥45 图元！）
    //    电压/频率圆表 + 数字读数屏 + 电源开关/旋钮 + 指示灯组 + 急停蘑菇头 + 航空输出插座
    // -----------------------------------------------------------------
    const pX = -17.5, pY = 3.2, pW = 35.0, pH = 5.8;
    // 防雨檐阴影 + 深色仪器面板框
    ctx.fillStyle = 'rgba(4, 8, 12, 0.42)';
    ctx.fillRect(pX - 0.5, pY - 0.4, pW + 1.0, pH + 0.9);
    ctx.fillStyle = '#141c24';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 0.55;
    traceRoundRect(ctx, pX, pY, pW, pH, 0.7);
    ctx.fill();
    ctx.stroke();

    // 面板 6 颗外框螺钉 + 内部分区细丝印框
    ctx.fillStyle = '#94a3b8';
    for (const sx of [pX + 0.8, pX + pW * 0.5, pX + pW - 0.8]) {
        for (const sy of [pY + 0.7, pY + pH - 0.7]) {
            ctx.beginPath();
            ctx.arc(sx, sy, 0.3, 0, TWO_PI);
            ctx.fill();
        }
    }
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = 0.35;
    ctx.strokeRect(pX + 1.4, pY + 0.8, 13.8, pH - 1.6); // 仪表与数显区
    ctx.strokeRect(pX + 15.8, pY + 0.8, 11.2, pH - 1.6); // 开关与指示灯区
    ctx.strokeRect(pX + 27.6, pY + 0.8, 6.2, pH - 1.6); // 急停与输出插座区

    // 1) 左侧双圆表（电压表 V + 频率表 Hz，带刻度与玻璃反光；指针在动态层绘制）
    const meters = [
        { x: pX + 3.8, y: pY + 2.9, r: 1.75 },
        { x: pX + 8.0, y: pY + 2.9, r: 1.75 },
    ];
    for (const m of meters) {
        ctx.fillStyle = '#e5ece8';
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 0.45;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, TWO_PI);
        ctx.fill();
        ctx.stroke();
        // 表盘 5 条微型刻度线 + 绿区弧
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 0.35;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r - 0.4, -Math.PI * 0.75, -Math.PI * 0.25);
        ctx.stroke();
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 0.28;
        for (let t = 0; t < 5; t++) {
            const ang = -Math.PI * 0.85 + t * (Math.PI * 0.70 / 4);
            ctx.beginPath();
            ctx.moveTo(m.x + Math.cos(ang) * (m.r - 0.65), m.y + Math.sin(ang) * (m.r - 0.65));
            ctx.lineTo(m.x + Math.cos(ang) * (m.r - 0.2), m.y + Math.sin(ang) * (m.r - 0.2));
            ctx.stroke();
        }
        // 中心轴帽
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(m.x, m.y + 0.35, 0.32, 0, TWO_PI);
        ctx.fill();
    }

    // 2) 数字读数屏（115V / 400Hz LCD 窗口框架，实时微跳读数由动态层绘制）
    const lcdX = pX + 10.4, lcdY = pY + 1.35, lcdW = 4.3, lcdH = 3.1;
    ctx.fillStyle = '#061c17';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 0.4;
    ctx.fillRect(lcdX, lcdY, lcdW, lcdH);
    ctx.strokeRect(lcdX, lcdY, lcdW, lcdH);
    // 屏幕玻璃微斜高光
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.22)';
    ctx.lineWidth = 0.35;
    ctx.beginPath();
    ctx.moveTo(lcdX + 0.5, lcdY + 0.3);
    ctx.lineTo(lcdX + 1.9, lcdY + lcdH - 0.3);
    ctx.stroke();

    // 3) 电源开关组 + 断路器拨片 + 电压选择旋钮
    // 主电源旋钮开关
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 0.35;
    ctx.beginPath();
    ctx.arc(pX + 17.6, pY + 2.2, 1.0, 0, TWO_PI);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 0.4;
    ctx.beginPath();
    ctx.moveTo(pX + 17.6, pY + 2.2);
    ctx.lineTo(pX + 18.2, pY + 1.5);
    ctx.stroke();

    // 3 组微型断路器开关（底座 + 金属拨柄）
    for (let s = 0; s < 3; s++) {
        const bx = pX + 19.6 + s * 1.9;
        ctx.fillStyle = '#27313d';
        ctx.fillRect(bx, pY + 1.3, 1.25, 1.9);
        ctx.fillStyle = s === 0 ? '#e0a916' : '#cbd5e1';
        ctx.fillRect(bx + 0.25, pY + 1.55, 0.75, 0.8);
    }

    // 4) 指示灯组底座（绿/黄/红/白 4 颗灯座，动态层叠亮灭与微光）
    const ledXs = [pX + 17.2, pX + 19.4, pX + 21.6, pX + 23.8];
    for (const lx of ledXs) {
        ctx.fillStyle = '#0b1016';
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 0.32;
        ctx.beginPath();
        ctx.arc(lx, pY + 4.35, 0.72, 0, TWO_PI);
        ctx.fill();
        ctx.stroke();
    }

    // 5) 急停按钮（黄色底座护圈 + 红色蘑菇头 + 顶部高光）
    const esX = pX + 29.4, esY = pY + 2.75;
    ctx.fillStyle = '#eab308';
    ctx.fillRect(esX - 1.35, esY - 1.35, 2.7, 2.7);
    ctx.fillStyle = '#dc2626';
    ctx.strokeStyle = '#450a0a';
    ctx.lineWidth = 0.35;
    ctx.beginPath();
    ctx.arc(esX, esY, 1.05, 0, TWO_PI);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(254, 202, 202, 0.65)';
    ctx.beginPath();
    ctx.arc(esX - 0.28, esY - 0.28, 0.35, 0, TWO_PI);
    ctx.fill();

    // 6) 航空电源输出插座（带翻盖与锁紧环，位于面板最左或最右下角接出粗电缆）
    const socX = pX + 32.3, socY = pY + 3.0;
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 0.45;
    ctx.beginPath();
    ctx.arc(socX, socY, 1.35, 0, TWO_PI);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(socX, socY, 0.85, 0, TWO_PI);
    ctx.fill();
    // 6 针航空孔点 + 防尘翻盖
    ctx.fillStyle = '#eab308';
    for (let p = 0; p < 6; p++) {
        const a = (p / 6) * TWO_PI;
        ctx.fillRect(socX + Math.cos(a) * 0.42 - 0.12, socY + Math.sin(a) * 0.42 - 0.12, 0.24, 0.24);
    }
    ctx.fillStyle = '#64748b';
    ctx.fillRect(socX - 0.9, socY - 1.7, 1.8, 0.55);

    // 面板轻度指纹油污反光
    ctx.fillStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.beginPath();
    ctx.ellipse(pX + 20.5, pY + 3.2, 3.8, 1.5, 0.1, 0, TWO_PI);
    ctx.fill();

    // -----------------------------------------------------------------
    // G. 粗航空电源电缆（从西侧辅助输出口/挂钩盘绕一圈并向西拖出至停机坪方向，末端带航空插头）
    // -----------------------------------------------------------------
    // 车西端电缆出线防折弯护套 + 侧挂钩
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#090c10';
    ctx.lineWidth = 0.5;
    ctx.fillRect(-hw - 1.5, 2.2, 2.2, 3.4);
    ctx.strokeRect(-hw - 1.5, 2.2, 2.2, 3.4);
    ctx.fillStyle = '#e0a916';
    ctx.fillRect(-hw - 2.3, 3.0, 1.1, 1.8); // 黄色防拉脱护套

    // 电缆落地暗影
    const traceMainCable = (ox, oy) => {
        ctx.beginPath();
        // 1) 从西南出线口引出并贴车西侧盘出一个自然重垂电缆圈
        ctx.moveTo(-hw - 1.8 + ox, 3.9 + oy);
        ctx.bezierCurveTo(-hw - 6.8 + ox, 5.4 + oy, -hw - 8.2 + ox, -4.2 + oy, -hw - 2.8 + ox, -4.6 + oy);
        ctx.bezierCurveTo(-hw + 0.5 + ox, -4.8 + oy, -hw - 1.4 + ox, 2.6 + oy, -hw - 7.5 + ox, 2.8 + oy);
        // 2) 沿地面带垂坠 S 弧向西朝停机坪方向拖出一段
        ctx.bezierCurveTo(-hw - 11.2 + ox, 2.9 + oy, -hw - 12.6 + ox, -2.0 + oy, -hw - 16.4 + ox, -1.2 + oy);
    };

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // 暗影层
    ctx.strokeStyle = 'rgba(2, 6, 10, 0.46)';
    ctx.lineWidth = 3.2;
    traceMainCable(0.8, 1.1);
    ctx.stroke();
    // 粗黑橡胶外皮轮廓
    ctx.strokeStyle = '#0b0f14';
    ctx.lineWidth = 2.9;
    traceMainCable(0, 0);
    ctx.stroke();
    // 粗电缆深炭灰主皮
    ctx.strokeStyle = '#262f38';
    ctx.lineWidth = 2.05;
    traceMainCable(0, 0);
    ctx.stroke();
    // 电缆顶部圆弧受光筋线
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.42)';
    ctx.lineWidth = 0.6;
    traceMainCable(-0.2, -0.35);
    ctx.stroke();

    // 车西端电缆挂钩 U 扣（托住电缆盘圈）
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(-hw - 0.5, -5.0);
    ctx.lineTo(-hw - 3.0, -5.0);
    ctx.lineTo(-hw - 3.0, -3.5);
    ctx.stroke();

    // 末端 6 针重型航空插头（AN/MS 风格：黄黑防摔握柄 + 金属插针头）
    const plugX = -hw - 16.4, plugY = -1.2;
    ctx.save();
    ctx.translate(plugX, plugY);
    ctx.rotate(-0.18);
    // 插头影
    ctx.fillStyle = 'rgba(2, 6, 10, 0.45)';
    traceRoundRect(ctx, -3.0, -1.3, 4.4, 3.2, 0.7);
    ctx.fill();
    // 黄色橡塑护套 + 深灰锁紧握柄
    ctx.fillStyle = '#e0a916';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.45;
    traceRoundRect(ctx, -1.2, -1.45, 2.3, 2.9, 0.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1e293b';
    traceRoundRect(ctx, -3.1, -1.3, 2.1, 2.6, 0.45);
    ctx.fill();
    ctx.stroke();
    // 航空插头前端金属端盖与插针
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(-3.8, -0.9, 0.8, 1.8);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-4.3, -0.6, 0.5, 0.35);
    ctx.fillRect(-4.3,  0.25, 0.5, 0.35);
    ctx.restore();
    ctx.restore();
}

function drawGpuDynamic(ctx, t) {
    // -----------------------------------------------------------------
    // 1. 散热格栅后隐现旋转扇叶（先剪裁在格栅内低透明绘制，再补画格栅条确保扇叶在格栅之后）
    // -----------------------------------------------------------------
    const grX = -19.2, grY = -7.2, grW = 14.4, grH = 9.4;
    const fanCx = grX + grW * 0.5;
    const fanCy = grY + grH * 0.5;
    ctx.save();
    traceRoundRect(ctx, grX + 0.4, grY + 0.4, grW - 0.8, grH - 0.8, 0.6);
    ctx.clip();

    // 深槽底色微覆以刷清静态格栅下的区域，再画低对比隐现扇叶
    ctx.fillStyle = '#0e151c';
    ctx.fillRect(grX, grY, grW, grH);

    const fanAng = (t * 7.8) % TWO_PI;
    ctx.save();
    ctx.translate(fanCx, fanCy);
    ctx.rotate(fanAng);
    ctx.fillStyle = 'rgba(108, 124, 142, 0.30)';
    for (let b = 0; b < 5; b++) {
        ctx.rotate(TWO_PI / 5);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(2.4, -1.3, 4.4, -0.4);
        ctx.quadraticCurveTo(3.8, 1.2, 0, 0);
        ctx.fill();
    }
    ctx.fillStyle = 'rgba(64, 78, 94, 0.55)';
    ctx.beginPath();
    ctx.arc(0, 0, 1.25, 0, TWO_PI);
    ctx.fill();
    ctx.restore();

    // 盖回 12 条金属散热格栅细槽，确保扇叶“若隐若现”在格栅之后
    ctx.strokeStyle = '#8b99a8';
    ctx.lineWidth = 0.52;
    for (let i = 0; i < 12; i++) {
        const sx = grX + 1.1 + i * 1.11;
        ctx.beginPath();
        ctx.moveTo(sx, grY + 0.5);
        ctx.lineTo(sx, grY + grH - 0.5);
        ctx.stroke();
    }
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.moveTo(grX + 0.4, grY + grH * 0.5);
    ctx.lineTo(grX + grW - 0.4, grY + grH * 0.5);
    ctx.stroke();
    ctx.restore();

    // -----------------------------------------------------------------
    // 2. 面板动态：电压/频率双表指针微抖 + 数显小幅跳动 + 指示灯组
    // -----------------------------------------------------------------
    const pX = -17.5, pY = 3.2;

    // 2A) 电压表 & 频率表指针在正常值附近微抖
    const vJitter = Math.sin(t * 9.3) * 0.055 + Math.sin(t * 21.7) * 0.025;
    const fJitter = Math.sin(t * 7.1 + 1.4) * 0.045 + Math.cos(t * 17.3) * 0.02;
    const vAng = -Math.PI * 0.44 + vJitter;
    const fAng = -Math.PI * 0.48 + fJitter;

    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 0.42;
    ctx.beginPath();
    ctx.moveTo(pX + 3.8, pY + 3.25);
    ctx.lineTo(pX + 3.8 + Math.cos(vAng) * 1.35, pY + 3.25 + Math.sin(vAng) * 1.35);
    ctx.moveTo(pX + 8.0, pY + 3.25);
    ctx.lineTo(pX + 8.0 + Math.cos(fAng) * 1.35, pY + 3.25 + Math.sin(fAng) * 1.35);
    ctx.stroke();

    // 2B) 数字屏微跳读数（115V / 400Hz 极细电子数字）
    const lcdX = pX + 10.4, lcdY = pY + 1.35;
    const vVal = 115 + (Math.sin(t * 1.9) > 0.72 ? 1 : (Math.sin(t * 1.9) < -0.78 ? -1 : 0));
    const fVal = 400 + (Math.sin(t * 2.6 + 0.8) > 0.80 ? 1 : 0);
    ctx.save();
    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 1.45px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${vVal}V`, lcdX + 2.15, lcdY + 1.05);
    ctx.fillStyle = '#6ee7b7';
    ctx.fillText(`${fVal}`, lcdX + 2.15, lcdY + 2.25);
    ctx.restore();

    // 2C) 指示灯组（绿灯常亮为主，黄灯偶有负载检测切换，红灯极偶发自检闪）
    const glowGreen = getCartGlowSprite('g', 'rgba(74, 222, 128, 0.9)', 'rgba(16, 185, 129, 0.35)', 'rgba(16, 185, 129, 0)');
    const glowAmber = getCartGlowSprite('a', 'rgba(253, 224, 71, 0.9)', 'rgba(245, 158, 11, 0.35)', 'rgba(245, 158, 11, 0)');
    const glowRed   = getCartGlowSprite('r', 'rgba(248, 113, 113, 0.9)', 'rgba(239, 68, 68, 0.35)', 'rgba(239, 68, 68, 0)');

    const ledY = pY + 4.35;
    // 绿灯：常亮（带极轻微电源呼吸）
    const greenA = 0.86 + 0.14 * Math.sin(t * 1.7);
    ctx.fillStyle = `rgba(34, 197, 94, ${greenA.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(pX + 17.2, ledY, 0.55, 0, TWO_PI);
    ctx.fill();
    drawGlowDot(ctx, glowGreen, pX + 17.2, ledY, 2.2, 0.42 * greenA);

    // 黄灯：每 ~5.4 秒切换亮起约 1.2 秒
    const amberCycle = (t * 0.185) % 1.0;
    const amberOn = amberCycle > 0.74 && amberCycle < 0.94;
    ctx.fillStyle = amberOn ? '#facc15' : '#4a3b12';
    ctx.beginPath();
    ctx.arc(pX + 19.4, ledY, 0.55, 0, TWO_PI);
    ctx.fill();
    if (amberOn) drawGlowDot(ctx, glowAmber, pX + 19.4, ledY, 2.0, 0.38);

    // 红灯：极克制，常暗，仅偶发短促自检闪（每 9 秒闪 0.25 秒）
    const redCycle = (t * 0.11 + 0.37) % 1.0;
    const redOn = redCycle > 0.96;
    ctx.fillStyle = redOn ? '#ef4444' : '#3a1618';
    ctx.beginPath();
    ctx.arc(pX + 21.6, ledY, 0.55, 0, TWO_PI);
    ctx.fill();
    if (redOn) drawGlowDot(ctx, glowRed, pX + 21.6, ledY, 1.9, 0.34);

    // 4 号输出就绪白/青微灯（常亮微弱）
    ctx.fillStyle = 'rgba(224, 242, 254, 0.78)';
    ctx.beginPath();
    ctx.arc(pX + 23.8, ledY, 0.48, 0, TWO_PI);
    ctx.fill();

    // -----------------------------------------------------------------
    // 3. 排气管极淡烟气/热浪（低浓度、飘散快，绝不浓烟滚滚）
    // -----------------------------------------------------------------
    const exhX = 15.8, exhY = -1.3;
    for (let k = 0; k < 3; k++) {
        const phase = (t * 0.95 + k * 0.333) % 1.0;
        const px = exhX + phase * 3.8 + Math.sin(t * 2.8 + k * 2.1) * 0.65;
        const py = exhY - phase * 2.8;
        const pr = 0.85 + phase * 2.1;
        const pa = Math.sin(phase * Math.PI) * 0.13;
        if (pa > 0.01) {
            ctx.fillStyle = `rgba(216, 224, 232, ${pa.toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(px, py, pr, 0, TWO_PI);
            ctx.fill();
        }
    }
}

export function getEastCorridorGpuCartProp(opts = {}) {
    const cx = opts.cx ?? EAST_GPU_CART_SPEC.cx;
    const cy = opts.cy ?? EAST_GPU_CART_SPEC.cy;
    const { boxLeft, boxTop, boxW, boxH } = EAST_GPU_CART_SPEC;
    const cacheKey = `__l8CorridorGpuStatic_v2_${cx.toFixed(1)}_${cy.toFixed(1)}`;
    const worldX = cx + boxLeft;
    const worldY = cy + boxTop;

    return {
        type: 'east_corridor_gpu_cart',
        cx,
        cy,
        x: worldX,
        y: worldY,
        w: boxW,
        h: boxH,
        label: 'GROUND POWER UNIT (GPU)',
        displayName: '地面电源车',
        noCollision: true,
        hideLabel: true,
        draw: (ctx) => {
            if (!isCartVisible(worldX, worldY, boxW, boxH)) return;
            if (!window[cacheKey]) {
                const SS = 3;
                const hi = document.createElement('canvas');
                hi.width = Math.ceil(boxW * SS);
                hi.height = Math.ceil(boxH * SS);
                const hctx = hi.getContext('2d');
                hctx.save();
                hctx.scale(SS, SS);
                hctx.translate(-boxLeft, -boxTop);
                drawGpuStatic(hctx);
                hctx.restore();

                const baked = document.createElement('canvas');
                baked.width = Math.ceil(boxW * 2);
                baked.height = Math.ceil(boxH * 2);
                const bctx = baked.getContext('2d');
                bctx.imageSmoothingEnabled = true;
                bctx.imageSmoothingQuality = 'high';
                bctx.drawImage(hi, 0, 0, baked.width, baked.height);
                window[cacheKey] = baked;
            }

            const t = (typeof performance !== 'undefined' ? performance.now() : Date.now()) * 0.001;
            // 柴油机怠速极轻微车体微震（幅度 ≤ 0.14px，克制如实机怠速，绝不发抖）
            const vibX = Math.sin(t * 41.0) * 0.11;
            const vibY = Math.cos(t * 35.0) * 0.13;

            ctx.save();
            ctx.translate(cx + vibX, cy + vibY);
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(window[cacheKey], boxLeft, boxTop, boxW, boxH);
            drawGpuDynamic(ctx, t);
            ctx.restore();
        },
    };
}

// =========================================================================
// 2. 液压油源车 (HPU - Hydraulic Power Unit / Test Stand)
//    停放：通道西段贴南墙，主车体 40×17.5px (x=2308..2348, y=1202.0..1219.5)
//    车头朝西（停机坪方向），操作面板朝北（通道中央），车尾 U 形推行扶手在东侧，
//    双色液压细软管（红供压 + 蓝回油）向西引出，接油盘与接口下方带深色油渍
// =========================================================================
export const EAST_HYD_CART_SPEC = {
    cx: 2328.0,
    cy: 1209.25,
    bodyW: 40.0,
    bodyH: 17.5,
    // 局部坐标系原点在主车体中心 (2328.0, 1209.25)：
    // 车体占 x=[-20..+20], y=[-8.75..+8.75]，南后轮外沿 y=1219.08 严格贴于南划线内沿(1219.75)内侧不重合
    // 接油盘探至北侧 y=-10.2，双软管向西延展至 x=-42，U 形扶手向东延展至 x=+25.2
    boxLeft: -45,
    boxTop: -13,
    boxW: 74,
    boxH: 25,
};

function drawHydraulicStatic(ctx) {
    const hw = 20.0;  // 半长 20px (全长 40px)
    const hh = 8.75;  // 半宽 8.75px (全宽 17.5px，比 GPU 矮一截且更纤长)

    // -----------------------------------------------------------------
    // A. 低矮接地暗影（南缘收紧不越过通道下划线，影偏比 GPU 更短浅）
    // -----------------------------------------------------------------
    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 10, 0.34)';
    traceRoundRect(ctx, -hw + 1.0, -hh + 0.7, hw * 2 + 0.6, hh * 2 + 0.35, 2.0);
    ctx.fill();
    ctx.restore();

    // -----------------------------------------------------------------
    // B. 车底接油盘（北侧接口下方略探出，不锈钢浅盘 + 深色液压油渍，这台车的性格）
    // -----------------------------------------------------------------
    const trayX = -15.5, trayY = -hh - 1.45, trayW = 24.0, trayH = 3.2;
    ctx.fillStyle = '#3c4650';
    ctx.strokeStyle = '#10161d';
    ctx.lineWidth = 0.5;
    traceRoundRect(ctx, trayX, trayY, trayW, trayH, 0.5);
    ctx.fill();
    ctx.stroke();
    // 接油盘翻边内凹亮线
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 0.35;
    ctx.strokeRect(trayX + 0.45, trayY + 0.35, trayW - 0.9, trayH - 0.7);
    // 接油盘内多处深色液压油渍（偏暖深棕黑 + 微弱反光油膜）
    ctx.fillStyle = 'rgba(28, 17, 7, 0.78)';
    ctx.beginPath();
    ctx.ellipse(trayX + 5.2, trayY + 1.15, 3.8, 0.85, 0.08, 0, TWO_PI);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(trayX + 12.8, trayY + 1.25, 2.7, 0.72, -0.1, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = 'rgba(82, 46, 16, 0.52)';
    ctx.beginPath();
    ctx.ellipse(trayX + 18.2, trayY + 1.1, 2.1, 0.65, 0.12, 0, TWO_PI);
    ctx.fill();
    // 盘外滴落到地面的零星暗油点
    ctx.fillStyle = 'rgba(32, 20, 8, 0.55)';
    ctx.beginPath();
    ctx.arc(trayX + 3.8, trayY - 0.55, 0.75, 0, TWO_PI);
    ctx.arc(trayX + 6.4, trayY - 0.35, 0.5, 0, TWO_PI);
    ctx.fill();

    // -----------------------------------------------------------------
    // C. 四轮推车底盘：前轮万向小轮（西侧）、后轮大轮（东侧）+ 车尾 U 形钢管推行把手
    // -----------------------------------------------------------------
    // 1) 西侧前万向小轮（金属万向叉架 + 小轮）
    for (const side of [-1, 1]) {
        const wy = side < 0 ? -hh - 0.55 : hh - 1.15;
        ctx.fillStyle = '#64748b';
        ctx.fillRect(-15.6, wy + (side < 0 ? 0.4 : -0.2), 2.4, 1.3);
        ctx.fillStyle = '#1b2026';
        ctx.strokeStyle = '#090d12';
        ctx.lineWidth = 0.45;
        traceRoundRect(ctx, -16.8, wy, 4.4, 1.65, 0.65);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(-15.0, wy + 0.55, 0.9, 0.55);
    }

    // 2) 东侧后大轮（更宽大的实心工业轮 + 胎灰 + 轮毂，南侧胎灰收紧不压线）
    for (const side of [-1, 1]) {
        const wy = side < 0 ? -hh - 0.85 : hh - 1.45;
        ctx.fillStyle = 'rgba(72, 80, 88, 0.22)';
        ctx.fillRect(9.4, wy + (side < 0 ? -0.25 : 0.05), 7.8, 2.25);
        ctx.fillStyle = '#252b33';
        ctx.strokeStyle = '#0a0e14';
        ctx.lineWidth = 0.52;
        traceRoundRect(ctx, 9.8, wy, 7.2, 2.25, 0.8);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#47515c';
        ctx.lineWidth = 0.4;
        for (let k = 0; k < 4; k++) {
            const tx = 11.1 + k * 1.5;
            ctx.beginPath();
            ctx.moveTo(tx, wy + 0.25);
            ctx.lineTo(tx, wy + 2.0);
            ctx.stroke();
        }
        ctx.fillStyle = '#bcc6d0';
        ctx.fillRect(12.2, side < 0 ? wy + 0.2 : wy + 1.45, 2.4, 0.6);
    }

    // 3) 车尾（东侧）U 形钢管推行扶手（双焊座 + 哑光白弯管 + 橙黑防滑握套）
    ctx.save();
    // 扶手投影
    ctx.strokeStyle = 'rgba(2, 6, 10, 0.34)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(hw + 0.4, -5.0);
    ctx.lineTo(hw + 4.8, -5.0);
    ctx.lineTo(hw + 4.8, 5.6);
    ctx.lineTo(hw + 0.4, 5.6);
    ctx.stroke();

    // 焊接安装法兰座
    ctx.fillStyle = '#94a3b8';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.45;
    ctx.fillRect(hw - 0.6, -6.4, 1.8, 2.2);
    ctx.strokeRect(hw - 0.6, -6.4, 1.8, 2.2);
    ctx.fillRect(hw - 0.6, 4.2, 1.8, 2.2);
    ctx.strokeRect(hw - 0.6, 4.2, 1.8, 2.2);

    // U 形哑光白钢管本体
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2.05;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(hw + 0.5, -5.3);
    ctx.lineTo(hw + 4.5, -5.3);
    ctx.lineTo(hw + 4.5, 5.3);
    ctx.lineTo(hw + 0.5, 5.3);
    ctx.stroke();

    ctx.strokeStyle = '#e5eaef';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(hw + 0.5, -5.3);
    ctx.lineTo(hw + 4.5, -5.3);
    ctx.lineTo(hw + 4.5, 5.3);
    ctx.lineTo(hw + 0.5, 5.3);
    ctx.stroke();

    // 扶手横杆防滑护套（安全橙底 + 黑防滑纹）
    ctx.fillStyle = '#ea580c';
    ctx.fillRect(hw + 3.7, -3.5, 1.6, 7.0);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.4;
    for (let gy = -2.6; gy <= 2.6; gy += 1.3) {
        ctx.beginPath();
        ctx.moveTo(hw + 3.7, gy);
        ctx.lineTo(hw + 5.3, gy);
        ctx.stroke();
    }
    ctx.restore();

    // -----------------------------------------------------------------
    // D. 低矮纤长主车体（略低调的哑光白漆面 + 安全橙/黑警示条 + 边角轻磨损）
    // -----------------------------------------------------------------
    const bodyGrad = ctx.createLinearGradient(-hw, -hh, hw * 0.4, hh);
    bodyGrad.addColorStop(0.0, '#eef1f4');
    bodyGrad.addColorStop(0.55, '#e0e6eb');
    bodyGrad.addColorStop(1.0, '#cbd4dc');
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = '#151d26';
    ctx.lineWidth = 0.85;
    traceRoundRect(ctx, -hw, -hh, hw * 2, hh * 2, 1.8);
    ctx.fill();
    ctx.stroke();

    // 边角轻微磨损露底灰
    ctx.fillStyle = 'rgba(71, 85, 105, 0.40)';
    ctx.fillRect(-hw + 0.5, -hh + 0.4, 1.6, 0.55);
    ctx.fillRect(hw - 2.1, -hh + 0.4, 1.5, 0.55);
    ctx.fillRect(-hw + 0.6, hh - 2.1, 1.3, 0.5);

    // 车体南沿与东沿安全橙-黑警示条
    const drawOrangeStripe = (sx, sy, sw, sh) => {
        ctx.save();
        ctx.beginPath();
        ctx.rect(sx, sy, sw, sh);
        ctx.clip();
        ctx.fillStyle = '#ea580c';
        ctx.fillRect(sx, sy, sw, sh);
        ctx.fillStyle = '#181f27';
        for (let k = -sh; k < sw + sh; k += 2.8) {
            ctx.beginPath();
            ctx.moveTo(sx + k, sy);
            ctx.lineTo(sx + k + 1.2, sy);
            ctx.lineTo(sx + k + 0.3, sy + sh);
            ctx.lineTo(sx + k - 0.9, sy + sh);
            ctx.closePath();
            ctx.fill();
        }
        ctx.restore();
    };
    drawOrangeStripe(-hw + 2.4, hh - 1.55, hw * 2 - 4.8, 1.15);

    // 顶面轻微内框分缝（左冷却区 / 右油箱泵区）
    ctx.strokeStyle = '#5b6978';
    ctx.lineWidth = 0.5;
    ctx.strokeRect(-hw + 1.3, -2.0, hw * 2 - 2.6, hh + 0.2);
    ctx.beginPath();
    ctx.moveTo(-2.5, -2.0);
    ctx.lineTo(-2.5, hh - 1.8);
    ctx.stroke();

    // -----------------------------------------------------------------
    // E. 顶面与侧面结构：圆形散热风扇罩、液压油箱盖、顶面油位观察窗、竖条液位计、铭牌、工具挂钩与扳手
    // -----------------------------------------------------------------
    // 1) 左侧（西半）圆形散热风扇罩（同心圆金属防护格栅，与 GPU 矩形长槽一眼区分）
    const fanCx = -10.8, fanCy = 2.4, fanR = 4.35;
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.arc(fanCx, fanCy, fanR + 0.65, 0, TWO_PI);
    ctx.fill();
    ctx.stroke();
    // 罩圈 8 颗安装螺栓
    ctx.fillStyle = '#cbd5e1';
    for (let b = 0; b < 8; b++) {
        const a = (b / 8) * TWO_PI + 0.2;
        ctx.beginPath();
        ctx.arc(fanCx + Math.cos(a) * (fanR + 0.32), fanCy + Math.sin(a) * (fanR + 0.32), 0.28, 0, TWO_PI);
        ctx.fill();
    }
    // 罩内深腔（动态层绘制旋转扇叶后补画同心丝网与十字支架）
    ctx.fillStyle = '#0f161e';
    ctx.beginPath();
    ctx.arc(fanCx, fanCy, fanR - 0.15, 0, TWO_PI);
    ctx.fill();

    // 2) 右侧（东半）液压油箱顶盖（哑光白漆面带 8 颗紧固螺栓 + 加油口盖 + 渗油痕 + 顶面油位观察窗）
    const tankX = -0.8, tankY = -1.2, tankW = 13.8, tankH = 7.4;
    const tankGrad = ctx.createLinearGradient(tankX, tankY, tankX, tankY + tankH);
    tankGrad.addColorStop(0, '#e6ebef');
    tankGrad.addColorStop(1, '#ccd5de');
    ctx.fillStyle = tankGrad;
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 0.55;
    traceRoundRect(ctx, tankX, tankY, tankW, tankH, 0.9);
    ctx.fill();
    ctx.stroke();
    // 油箱盖 8 颗周边螺栓
    ctx.fillStyle = '#334155';
    for (let bx = 0; bx < 4; bx++) {
        const px = tankX + 1.0 + bx * 3.9;
        ctx.beginPath();
        ctx.arc(px, tankY + 0.75, 0.3, 0, TWO_PI);
        ctx.arc(px, tankY + tankH - 0.75, 0.3, 0, TWO_PI);
        ctx.fill();
    }

    // 加油口盖（周围带真实深色液压油渗渍环！）
    const capX = 2.6, capY = 2.4;
    const oilSeep = ctx.createRadialGradient(capX, capY, 0.9, capX, capY, 3.4);
    oilSeep.addColorStop(0.0, 'rgba(34, 20, 8, 0.56)');
    oilSeep.addColorStop(0.6, 'rgba(48, 28, 10, 0.24)');
    oilSeep.addColorStop(1.0, 'rgba(48, 28, 10, 0)');
    ctx.fillStyle = oilSeep;
    ctx.beginPath();
    ctx.arc(capX, capY, 3.4, 0, TWO_PI);
    ctx.fill();

    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#ea580c';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.arc(capX, capY, 1.7, 0, TWO_PI);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(capX, capY, 1.05, 0, TWO_PI);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.4;
    ctx.beginPath();
    ctx.moveTo(capX - 0.65, capY); ctx.lineTo(capX + 0.65, capY);
    ctx.moveTo(capX, capY - 0.65); ctx.lineTo(capX, capY + 0.65);
    ctx.stroke();

    // 顶面油位观察窗（胶囊形深腔玻璃框，内部动态液面在动态层绘制）
    const winX = 6.2, winY = 0.85, winW = 5.4, winH = 3.1;
    ctx.fillStyle = '#1a120a';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 0.55;
    traceRoundRect(ctx, winX, winY, winW, winH, 1.0);
    ctx.fill();
    ctx.stroke();

    // 3) 竖条透明油箱液位计（位于油箱东侧外沿，带刻度线与上下铜接头，液面微晃在动态层绘制）
    const sgX = 14.3, sgY = -1.2, sgW = 2.1, sgH = 7.4;
    ctx.fillStyle = '#181410';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 0.45;
    traceRoundRect(ctx, sgX, sgY, sgW, sgH, 0.5);
    ctx.fill();
    ctx.stroke();
    // 上下黄铜接头
    ctx.fillStyle = '#b47d2a';
    ctx.fillRect(sgX - 0.25, sgY - 0.35, sgW + 0.5, 0.8);
    ctx.fillRect(sgX - 0.25, sgY + sgH - 0.45, sgW + 0.5, 0.8);

    // 4) 金属铭牌（极简 "HYD"）
    ctx.fillStyle = '#94a3b8';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.38;
    ctx.fillRect(-18.6, 4.1, 5.2, 2.3);
    ctx.strokeRect(-18.6, 4.1, 5.2, 2.3);
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 1.9px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('HYD', -16.0, 5.3);

    // 5) 工具挂钩 + 外挂镀铬呆扳手（挂于东南侧挂架上）
    const wrX = 17.7, wrY = 2.4;
    ctx.fillStyle = '#334155';
    ctx.fillRect(wrX - 0.6, wrY - 3.3, 1.2, 0.9); // 挂钩座
    ctx.save();
    ctx.translate(wrX, wrY);
    ctx.rotate(0.14);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    ctx.moveTo(0, -2.6);
    ctx.lineTo(0, 2.6);
    ctx.stroke();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 0.72;
    ctx.beginPath();
    ctx.moveTo(0, -2.6);
    ctx.lineTo(0, 2.6);
    ctx.stroke();
    // 上下 U 形扳手开口头
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.35;
    ctx.beginPath();
    ctx.arc(0, -2.7, 0.95, 0.45, TWO_PI - 0.45);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 2.7, 0.8, -Math.PI + 0.45, Math.PI - 0.45);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // -----------------------------------------------------------------
    // F. 朝向通道侧（北侧 y=-8.2..-2.4）操作面板区（≥45 图元！）
    //    3 块压力表组 + 调压旋钮 + 流量计小窗 + 开关/指示灯 + 急停按钮 + 双液压快插阀块
    // -----------------------------------------------------------------
    const pX = -17.6, pY = -8.1, pW = 35.2, pH = 5.6;
    ctx.fillStyle = '#151d26';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 0.52;
    traceRoundRect(ctx, pX, pY, pW, pH, 0.65);
    ctx.fill();
    ctx.stroke();

    // 面板螺钉与丝印分区线
    ctx.fillStyle = '#94a3b8';
    for (const sx of [pX + 0.75, pX + pW * 0.5, pX + pW - 0.75]) {
        for (const sy of [pY + 0.65, pY + pH - 0.65]) {
            ctx.beginPath();
            ctx.arc(sx, sy, 0.28, 0, TWO_PI);
            ctx.fill();
        }
    }
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.26)';
    ctx.lineWidth = 0.32;
    ctx.strokeRect(pX + 1.3, pY + 0.7, 5.4, pH - 1.4);  // 双液压阀块接口区
    ctx.strokeRect(pX + 7.2, pY + 0.7, 13.6, pH - 1.4); // 压力表组区
    ctx.strokeRect(pX + 21.3, pY + 0.7, 12.6, pH - 1.4); // 调压/流量计/开关/急停区

    // 1) 西北角双液压接口阀块（红供压口 + 蓝回油口，接口正下方有深色油渍渗流）
    const port1X = pX + 2.8, port1Y = pY + 2.8;
    const port2X = pX + 5.2, port2Y = pY + 2.8;
    // 接口下方油污渍
    ctx.fillStyle = 'rgba(30, 18, 7, 0.62)';
    ctx.beginPath();
    ctx.ellipse(pX + 4.0, pY + 0.6, 2.8, 0.85, 0, 0, TWO_PI);
    ctx.fill();
    // 供压口（红色快插锁环）
    ctx.fillStyle = '#b47d2a';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.35;
    ctx.beginPath(); ctx.arc(port1X, port1Y, 1.05, 0, TWO_PI); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 0.5;
    ctx.beginPath(); ctx.arc(port1X, port1Y, 0.72, 0, TWO_PI); ctx.stroke();
    // 回油口（蓝色快插锁环）
    ctx.fillStyle = '#b47d2a';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.35;
    ctx.beginPath(); ctx.arc(port2X, port2Y, 1.05, 0, TWO_PI); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 0.5;
    ctx.beginPath(); ctx.arc(port2X, port2Y, 0.72, 0, TWO_PI); ctx.stroke();

    // 2) 三联压力表组（供压主表 + 回油副表 + 滤芯压差表，表盘有刻度与警示红弧，指针动态摆动）
    const gauges = [
        { x: pX + 9.8,  y: pY + 2.8, r: 1.85, redStart: -0.35, redEnd: 0.45 },
        { x: pX + 14.3, y: pY + 2.8, r: 1.70, redStart: -0.25, redEnd: 0.45 },
        { x: pX + 18.4, y: pY + 2.8, r: 1.40, redStart: -0.15, redEnd: 0.45 },
    ];
    for (const g of gauges) {
        ctx.fillStyle = '#f1f5f2';
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 0.45;
        ctx.beginPath();
        ctx.arc(g.x, g.y, g.r, 0, TWO_PI);
        ctx.fill();
        ctx.stroke();
        // 高压红区弧
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 0.38;
        ctx.beginPath();
        ctx.arc(g.x, g.y, g.r - 0.38, g.redStart, g.redEnd);
        ctx.stroke();
        // 7 条刻度线
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 0.25;
        for (let k = 0; k < 7; k++) {
            const ang = Math.PI * 0.75 + k * (Math.PI * 1.5 / 6);
            ctx.beginPath();
            ctx.moveTo(g.x + Math.cos(ang) * (g.r - 0.62), g.y + Math.sin(ang) * (g.r - 0.62));
            ctx.lineTo(g.x + Math.cos(ang) * (g.r - 0.18), g.y + Math.sin(ang) * (g.r - 0.18));
            ctx.stroke();
        }
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(g.x, g.y, 0.3, 0, TWO_PI);
        ctx.fill();
    }

    // 3) 调压旋钮（带滚花外齿与黄铜锁母）
    const regX = pX + 23.3, regY = pY + 2.8;
    ctx.fillStyle = '#27313d';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 0.42;
    ctx.beginPath();
    ctx.arc(regX, regY, 1.35, 0, TWO_PI);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.32;
    for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TWO_PI;
        ctx.beginPath();
        ctx.moveTo(regX + Math.cos(a) * 0.6, regY + Math.sin(a) * 0.6);
        ctx.lineTo(regX + Math.cos(a) * 1.25, regY + Math.sin(a) * 1.25);
        ctx.stroke();
    }
    ctx.fillStyle = '#eab308';
    ctx.beginPath();
    ctx.arc(regX, regY, 0.42, 0, TWO_PI);
    ctx.fill();

    // 4) 流量计小窗（竖条玻璃浮子窗 + 刻度）
    const flX = pX + 25.8, flY = pY + 1.1, flW = 1.9, flH = 3.4;
    ctx.fillStyle = '#0d1b20';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 0.38;
    ctx.fillRect(flX, flY, flW, flH);
    ctx.strokeRect(flX, flY, flW, flH);
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.65)';
    ctx.lineWidth = 0.25;
    for (let fy = flY + 0.55; fy < flY + flH - 0.3; fy += 0.55) {
        ctx.beginPath();
        ctx.moveTo(flX + 0.2, fy);
        ctx.lineTo(flX + 0.75, fy);
        ctx.stroke();
    }
    // 玻璃管内浮子小珠
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(flX + 0.85, flY + 1.35, 0.75, 0.55);

    // 5) 开关组 + 指示灯底座 + 红色急停按钮
    for (let s = 0; s < 2; s++) {
        const sx = pX + 28.6 + s * 1.4;
        ctx.fillStyle = '#334155';
        ctx.fillRect(sx, pY + 1.15, 0.95, 1.5);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(sx + 0.2, pY + 1.3, 0.55, 0.65);
    }
    for (let l = 0; l < 2; l++) {
        ctx.fillStyle = '#0b1016';
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 0.3;
        ctx.beginPath();
        ctx.arc(pX + 29.1 + l * 1.6, pY + 3.85, 0.58, 0, TWO_PI);
        ctx.fill();
        ctx.stroke();
    }
    // 急停按钮
    const esX = pX + 32.5, esY = pY + 2.8;
    ctx.fillStyle = '#eab308';
    ctx.fillRect(esX - 1.15, esY - 1.15, 2.3, 2.3);
    ctx.fillStyle = '#dc2626';
    ctx.strokeStyle = '#450a0a';
    ctx.lineWidth = 0.32;
    ctx.beginPath();
    ctx.arc(esX, esY, 0.88, 0, TWO_PI);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(254, 202, 202, 0.65)';
    ctx.beginPath();
    ctx.arc(esX - 0.22, esY - 0.22, 0.28, 0, TWO_PI);
    ctx.fill();

    // 面板轻微油手印
    ctx.fillStyle = 'rgba(28, 20, 10, 0.20)';
    ctx.beginPath();
    ctx.ellipse(regX + 0.5, regY + 0.6, 2.0, 1.1, -0.2, 0, TWO_PI);
    ctx.fill();

    // -----------------------------------------------------------------
    // G. 西侧软管挂架（固定双色软管盘圈，软管本体在动态层绘制以实现微弱通压脉动）
    // -----------------------------------------------------------------
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.45;
    ctx.fillRect(-hw - 1.6, -4.6, 1.8, 7.6);
    ctx.strokeRect(-hw - 1.6, -4.6, 1.8, 7.6);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(-hw - 2.3, -3.8, 1.0, 1.2);
    ctx.fillRect(-hw - 2.3,  1.0, 1.0, 1.2);
}

function drawHydraulicDynamic(ctx, t) {
    const hw = 20.0;
    const pX = -17.6, pY = -8.1;

    // -----------------------------------------------------------------
    // 1. 圆形散热风扇罩内隐现旋转扇叶（先画扇叶，再盖上同心圆金属防护格栅）
    // -----------------------------------------------------------------
    const fanCx = -10.8, fanCy = 2.4, fanR = 4.35;
    ctx.save();
    ctx.beginPath();
    ctx.arc(fanCx, fanCy, fanR - 0.15, 0, TWO_PI);
    ctx.clip();

    ctx.fillStyle = '#0e151d';
    ctx.fillRect(fanCx - fanR, fanCy - fanR, fanR * 2, fanR * 2);

    // 6 叶深灰风扇持续平稳旋转（节奏与 GPU 错开）
    const fanAng = (t * 6.1 + 1.3) % TWO_PI;
    ctx.save();
    ctx.translate(fanCx, fanCy);
    ctx.rotate(fanAng);
    ctx.fillStyle = 'rgba(116, 132, 148, 0.34)';
    for (let b = 0; b < 6; b++) {
        ctx.rotate(TWO_PI / 6);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(1.8, -1.1, 3.85, -0.35);
        ctx.quadraticCurveTo(3.2, 1.05, 0, 0);
        ctx.fill();
    }
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.arc(0, 0, 1.05, 0, TWO_PI);
    ctx.fill();
    ctx.restore();

    // 盖回 3 道同心圆钢丝网环 + 十字支撑筋
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 0.42;
    for (const rr of [1.55, 2.75, 3.85]) {
        ctx.beginPath();
        ctx.arc(fanCx, fanCy, rr, 0, TWO_PI);
        ctx.stroke();
    }
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 0.48;
    ctx.beginPath();
    ctx.moveTo(fanCx - fanR, fanCy); ctx.lineTo(fanCx + fanR, fanCy);
    ctx.moveTo(fanCx, fanCy - fanR); ctx.lineTo(fanCx, fanCy + fanR);
    ctx.stroke();
    ctx.restore();

    // -----------------------------------------------------------------
    // 2. 压力表组：双表指针缓慢保压摆动（两块表不同节奏）+ 第三表微颤
    // -----------------------------------------------------------------
    const g1Ang = -Math.PI * 0.15 + Math.sin(t * 0.68) * 0.16 + Math.sin(t * 1.9) * 0.03;
    const g2Ang = -Math.PI * 0.62 + Math.sin(t * 1.17 + 1.9) * 0.14;
    const g3Ang = -Math.PI * 0.48 + Math.sin(t * 0.45 + 0.7) * 0.06;

    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 0.42;
    ctx.beginPath();
    ctx.moveTo(pX + 9.8, pY + 2.8);
    ctx.lineTo(pX + 9.8 + Math.cos(g1Ang) * 1.45, pY + 2.8 + Math.sin(g1Ang) * 1.45);
    ctx.moveTo(pX + 14.3, pY + 2.8);
    ctx.lineTo(pX + 14.3 + Math.cos(g2Ang) * 1.32, pY + 2.8 + Math.sin(g2Ang) * 1.32);
    ctx.stroke();

    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.36;
    ctx.beginPath();
    ctx.moveTo(pX + 18.4, pY + 2.8);
    ctx.lineTo(pX + 18.4 + Math.cos(g3Ang) * 1.05, pY + 2.8 + Math.sin(g3Ang) * 1.05);
    ctx.stroke();

    // -----------------------------------------------------------------
    // 3. 状态指示灯（闪烁节奏与 GPU 完全错开）
    // -----------------------------------------------------------------
    const glowAmber = getCartGlowSprite('a', 'rgba(253, 224, 71, 0.9)', 'rgba(245, 158, 11, 0.35)', 'rgba(245, 158, 11, 0)');
    const glowCyan  = getCartGlowSprite('c', 'rgba(125, 211, 252, 0.9)', 'rgba(14, 165, 233, 0.35)', 'rgba(14, 165, 233, 0)');

    // 1 号保压运行青/绿灯（慢周期脉动）
    const pPulse = 0.62 + 0.38 * Math.sin(t * 2.15 + 1.1);
    ctx.fillStyle = `rgba(56, 189, 248, ${pPulse.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(pX + 29.1, pY + 3.85, 0.45, 0, TWO_PI);
    ctx.fill();
    drawGlowDot(ctx, glowCyan, pX + 29.1, pY + 3.85, 1.8, 0.36 * pPulse);

    // 2 号压力阀切换琥珀指示灯（与 GPU 错峰闪烁）
    const hydBlink = ((t * 0.43 + 0.58) % 1.0) > 0.62;
    ctx.fillStyle = hydBlink ? '#f59e0b' : '#422c0c';
    ctx.beginPath();
    ctx.arc(pX + 30.7, pY + 3.85, 0.45, 0, TWO_PI);
    ctx.fill();
    if (hydBlink) drawGlowDot(ctx, glowAmber, pX + 30.7, pY + 3.85, 1.75, 0.35);

    // -----------------------------------------------------------------
    // 4. 油位观察窗 & 竖条液位计（琥珀红航空液压油液面轻微晃动）
    // -----------------------------------------------------------------
    const slosh = Math.sin(t * 1.45) * 0.32 + Math.cos(t * 2.3) * 0.12;

    // 4A) 顶面油位观察窗内液面晃动
    const winX = 6.2, winY = 0.85, winW = 5.4, winH = 3.1;
    ctx.save();
    traceRoundRect(ctx, winX + 0.35, winY + 0.35, winW - 0.7, winH - 0.7, 0.75);
    ctx.clip();
    ctx.fillStyle = '#24140a';
    ctx.fillRect(winX, winY, winW, winH);
    const oilFillW = (winW - 0.7) * 0.68 + slosh;
    const oilGrad = ctx.createLinearGradient(winX, winY, winX + oilFillW, winY);
    oilGrad.addColorStop(0, '#991b1b');
    oilGrad.addColorStop(0.75, '#c2410c');
    oilGrad.addColorStop(1, '#f59e0b');
    ctx.fillStyle = oilGrad;
    ctx.fillRect(winX + 0.3, winY + 0.3, oilFillW, winH - 0.6);
    // 液面反光细线与玻璃斜反光
    ctx.strokeStyle = 'rgba(254, 243, 199, 0.55)';
    ctx.lineWidth = 0.35;
    ctx.beginPath();
    ctx.moveTo(winX + 0.3 + oilFillW, winY + 0.35);
    ctx.lineTo(winX + 0.3 + oilFillW, winY + winH - 0.35);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 0.45;
    ctx.beginPath();
    ctx.moveTo(winX + 1.0, winY + 0.35);
    ctx.lineTo(winX + 2.4, winY + winH - 0.35);
    ctx.stroke();
    ctx.restore();

    // 4B) 竖条透明油箱液位计（油柱高度轻微起伏 + 白色刻度）
    const sgX = 14.3, sgY = -1.2, sgW = 2.1, sgH = 7.4;
    ctx.save();
    traceRoundRect(ctx, sgX + 0.3, sgY + 0.4, sgW - 0.6, sgH - 0.8, 0.35);
    ctx.clip();
    ctx.fillStyle = '#181412';
    ctx.fillRect(sgX, sgY, sgW, sgH);
    const colH = 4.6 + slosh * 0.75;
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(sgX + 0.3, sgY + sgH - 0.4 - colH, sgW - 0.6, colH);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(sgX + 0.3, sgY + sgH - 0.4 - colH, sgW - 0.6, 0.45);
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.58)';
    ctx.lineWidth = 0.25;
    for (let my = sgY + 1.2; my <= sgY + sgH - 1.2; my += 1.25) {
        ctx.beginPath();
        ctx.moveTo(sgX + 0.35, my);
        ctx.lineTo(sgX + 0.95, my);
        ctx.stroke();
    }
    ctx.restore();

    // -----------------------------------------------------------------
    // 5. 双色液压细软管（红供压 + 蓝回油）从面板接口引出、小半径盘弯并向西引至停机坪方向
    //    通压时极轻微脉动（幅度 ≤ 0.20px，几乎看不见，仅显管路在保压工作）
    // -----------------------------------------------------------------
    const hosePulse = Math.sin(t * 3.1) * 0.18;

    const traceRedHose = (ox, oy) => {
        ctx.beginPath();
        // 从西北红色供压口出发，紧弯过西端挂架并向西拖出一段
        ctx.moveTo(pX + 2.8 + ox, pY + 2.8 + oy);
        ctx.bezierCurveTo(-hw - 1.8 + ox, -7.2 + oy, -hw - 6.0 + ox, -5.8 + oy, -hw - 5.2 + ox, -1.8 + hosePulse + oy);
        ctx.bezierCurveTo(-hw - 4.4 + ox, 2.2 + oy, -hw - 10.6 + ox, 2.6 + hosePulse + oy, -hw - 16.5 + ox, -0.4 + oy);
    };

    const traceBlueHose = (ox, oy) => {
        ctx.beginPath();
        // 从回油口出发，与供压管并行略错位、小弯折向西引出
        ctx.moveTo(pX + 5.2 + ox, pY + 2.8 + oy);
        ctx.bezierCurveTo(-hw - 0.2 + ox, -5.2 + oy, -hw - 7.8 + ox, -3.8 + oy, -hw - 7.4 + ox, 0.6 - hosePulse * 0.6 + oy);
        ctx.bezierCurveTo(-hw - 6.8 + ox, 4.6 + oy, -hw - 12.2 + ox, 4.8 + oy, -hw - 17.6 + ox, 2.5 + oy);
    };

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 软管落地微影
    ctx.strokeStyle = 'rgba(2, 6, 10, 0.40)';
    ctx.lineWidth = 1.85;
    traceRedHose(0.5, 0.8);
    ctx.stroke();
    traceBlueHose(0.5, 0.8);
    ctx.stroke();

    // 蓝回油管（外暗边 + 钢蓝主皮 + 细高光）
    ctx.strokeStyle = '#0c182c';
    ctx.lineWidth = 1.75;
    traceBlueHose(0, 0);
    ctx.stroke();
    ctx.strokeStyle = '#2563eb';
    ctx.lineWidth = 1.15;
    traceBlueHose(0, 0);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(147, 197, 253, 0.48)';
    ctx.lineWidth = 0.35;
    traceBlueHose(-0.1, -0.2);
    ctx.stroke();

    // 红供压管（外暗边 + 鲜红主皮 + 细高光，微压脉动时宽极微变化）
    ctx.strokeStyle = '#2c0a0a';
    ctx.lineWidth = 1.82 + Math.max(0, hosePulse) * 0.35;
    traceRedHose(0, 0);
    ctx.stroke();
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 1.22;
    traceRedHose(0, 0);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(252, 165, 165, 0.52)';
    ctx.lineWidth = 0.36;
    traceRedHose(-0.1, -0.2);
    ctx.stroke();

    // 两根软管末端快插接头（金属六角套筒 + 红/蓝防尘环）
    const drawQuickDisconnect = (qx, qy, ang, ringColor) => {
        ctx.save();
        ctx.translate(qx, qy);
        ctx.rotate(ang);
        ctx.fillStyle = '#94a3b8';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 0.35;
        ctx.fillRect(-2.4, -0.75, 2.5, 1.5);
        ctx.strokeRect(-2.4, -0.75, 2.5, 1.5);
        ctx.fillStyle = ringColor;
        ctx.fillRect(-1.0, -0.8, 0.75, 1.6);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(-3.0, -0.45, 0.65, 0.9);
        ctx.restore();
    };
    drawQuickDisconnect(-hw - 16.5, -0.4, 0.25, '#ef4444');
    drawQuickDisconnect(-hw - 17.6,  2.5, 0.22, '#3b82f6');
    ctx.restore();
}

export function getEastCorridorHydraulicCartProp(opts = {}) {
    const cx = opts.cx ?? EAST_HYD_CART_SPEC.cx;
    const cy = opts.cy ?? EAST_HYD_CART_SPEC.cy;
    const { boxLeft, boxTop, boxW, boxH } = EAST_HYD_CART_SPEC;
    const cacheKey = `__l8CorridorHydStatic_v2_${cx.toFixed(1)}_${cy.toFixed(1)}`;
    const worldX = cx + boxLeft;
    const worldY = cy + boxTop;

    return {
        type: 'east_corridor_hydraulic_cart',
        cx,
        cy,
        x: worldX,
        y: worldY,
        w: boxW,
        h: boxH,
        label: 'HYDRAULIC POWER UNIT (HPU)',
        displayName: '液压油源车',
        noCollision: true,
        hideLabel: true,
        draw: (ctx) => {
            if (!isCartVisible(worldX, worldY, boxW, boxH)) return;
            if (!window[cacheKey]) {
                const SS = 3;
                const hi = document.createElement('canvas');
                hi.width = Math.ceil(boxW * SS);
                hi.height = Math.ceil(boxH * SS);
                const hctx = hi.getContext('2d');
                hctx.save();
                hctx.scale(SS, SS);
                hctx.translate(-boxLeft, -boxTop);
                drawHydraulicStatic(hctx);
                hctx.restore();

                const baked = document.createElement('canvas');
                baked.width = Math.ceil(boxW * 2);
                baked.height = Math.ceil(boxH * 2);
                const bctx = baked.getContext('2d');
                bctx.imageSmoothingEnabled = true;
                bctx.imageSmoothingQuality = 'high';
                bctx.drawImage(hi, 0, 0, baked.width, baked.height);
                window[cacheKey] = baked;
            }

            const t = (typeof performance !== 'undefined' ? performance.now() : Date.now()) * 0.001;
            ctx.save();
            ctx.translate(cx, cy);
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(window[cacheKey], boxLeft, boxTop, boxW, boxH);
            drawHydraulicDynamic(ctx, t);
            ctx.restore();
        },
    };
}
