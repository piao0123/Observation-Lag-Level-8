// =========================================================================
// Level 8 东侧房间 · 停机坪水平通道东段整备区正式道具
//   1. 氮气充填车 (Nitrogen Servicing Cart)：30×16px 主车体，四瓶高压氮气推车 + 减压双表 + 盘管充气接头
//   2. 飞行装具架 (Flight Gear Rack)：82×16.5px 贴墙五格金属装具架，挂 5 套差异化飞行服 + 4 顶错色头盔 +
//      救生背心/抗荷服 + 手套 + 4 双飞行靴 + 2 套带波纹软管氧气面罩
// 架构（严格沿用现有 L8 道具体系）：
//   - 静态主体 3× 超采样一次烘焙至 2× 逻辑离屏缓存（绘制时 5 参数 1:1 映射，细节锐利不糊）
//   - 动态层仅逐帧绘制极克制的运转/气流微动（氮气车双表针微抖与指示灯错峰微闪；装具架几乎静止，仅氧气软管与衣摆极微弱飘动）
//   - 全链路 shadowBlur = 0（发光提示采用预烘焙径向光晕贴图），纯视觉无碰撞（noCollision: true）
//   - 色系对齐停机坪与 CV-22（浅灰白哑光漆面 + 局部安全黄/橙警示 + 轻于主控室的实用旧化）
// =========================================================================

const TWO_PI = Math.PI * 2;

// 预烘焙径向微光贴图（零 shadowBlur，克制收敛）
function getEastPropGlowSprite(key, innerRgba, midRgba, outerRgba) {
    if (!window.__l8CorridorEastPropGlowV1) window.__l8CorridorEastPropGlowV1 = {};
    if (window.__l8CorridorEastPropGlowV1[key]) return window.__l8CorridorEastPropGlowV1[key];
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
    window.__l8CorridorEastPropGlowV1[key] = c;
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

function isEastPropVisible(x, y, w, h) {
    const camX = Math.max(0, window.cameraX || 0);
    const camY = Math.max(0, window.cameraY || 0);
    const viewW = (typeof window !== 'undefined' && window.innerWidth) ? window.innerWidth : 1400;
    const viewH = (typeof window !== 'undefined' && window.innerHeight) ? window.innerHeight : 900;
    const pad = 120;
    return !(x + w < camX - pad || x > camX + viewW + pad || y + h < camY - pad || y > camY + viewH + pad);
}

// =========================================================================
// 1. 氮气充填车 (Nitrogen Servicing Cart)
//    停放：通道东段居中贴南墙，主车体 30×16px (x=2425.5..2455.5, y=1203.5..1219.5)
//    三台车尺寸梯度：GPU (46×21) > 液压车 (40×17.5) > 氮气车 (30×16)
//    结构：焊接钢管车架 + 前小后大四轮 + 4 只并排深绿/深灰高压气瓶（色环/瓶阀/保护帽/抱箍/安全链）+
//          北侧操作面减压器/双压力表/调节旋钮/安全阀/状态灯 + 西侧盘绕高压充气软管与带表充气接头 +
//          东侧推把 + 警示条/N2铭牌/瓶身小色块标签/接地线
// =========================================================================
export const EAST_NITROGEN_CART_SPEC = {
    cx: 2440.5,
    cy: 1211.5,
    bodyW: 30.0,
    bodyH: 16.0,
    // 局部坐标系原点在主车体中心 (2440.5, 1211.5)：
    // 主车体 x=[-15..+15], y=[-8..+8]
    // 西侧软管挂钩延展至 x=-19.8，东侧推把延展至 x=+19.4，接地线夹伸至 y=+9.6
    boxLeft: -22,
    boxTop: -12,
    boxW: 44,
    boxH: 25,
};

function drawNitrogenCartStatic(ctx) {
    const hw = 15.0; // 半长 15px (全长 30px)
    const hh = 8.0;  // 半宽 8px (全宽 16px)

    // -----------------------------------------------------------------
    // A. 双层接地落影（紧凑轻型推车影厚，低于 GPU 与液压车）
    // -----------------------------------------------------------------
    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 10, 0.28)';
    traceRoundRect(ctx, -hw + 1.2, -hh + 1.8, hw * 2 + 1.6, hh * 2 + 0.9, 2.2);
    ctx.fill();
    ctx.fillStyle = 'rgba(2, 6, 10, 0.44)';
    traceRoundRect(ctx, -hw + 0.5, -hh + 0.9, hw * 2 + 0.5, hh * 2 + 0.3, 1.9);
    ctx.fill();
    ctx.restore();

    // -----------------------------------------------------------------
    // B. 接地线（从西南车架底角引出至通道地面的铜芯防静电接地夹）
    // -----------------------------------------------------------------
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(2, 6, 10, 0.38)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-12.4, hh - 1.2);
    ctx.bezierCurveTo(-14.6, hh + 0.4, -17.0, hh - 0.8, -18.0, hh + 0.1);
    ctx.stroke();

    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 0.78;
    ctx.beginPath();
    ctx.moveTo(-12.4, hh - 1.4);
    ctx.bezierCurveTo(-14.6, hh + 0.1, -17.0, hh - 1.1, -18.0, hh - 0.2);
    ctx.stroke();

    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 0.32;
    ctx.beginPath();
    ctx.moveTo(-12.4, hh - 1.45);
    ctx.bezierCurveTo(-14.6, hh + 0.02, -17.0, hh - 1.18, -18.0, hh - 0.28);
    ctx.stroke();

    // 接地鳄鱼夹（黄铜钳口 + 安全黄绝缘套）
    ctx.fillStyle = '#eab308';
    ctx.fillRect(-19.0, hh - 0.7, 1.3, 0.95);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(-19.8, hh - 0.55, 0.9, 0.65);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.25;
    ctx.strokeRect(-19.8, hh - 0.55, 0.9, 0.65);
    ctx.restore();

    // -----------------------------------------------------------------
    // C. 四轮底盘（西侧前万向脚轮 2 只 + 东侧后实心充气大轮 2 只 + 驻车刹踏板）
    // -----------------------------------------------------------------
    // 车轴钢梁
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(-10.2, -hh - 0.5);
    ctx.lineTo(-10.2, hh + 0.5);
    ctx.moveTo(10.0, -hh - 0.8);
    ctx.lineTo(10.0, hh + 0.8);
    ctx.stroke();

    // 西侧前万向小轮（南北各一）
    [-hh - 0.65, hh - 0.75].forEach((wy) => {
        ctx.fillStyle = '#111827';
        traceRoundRect(ctx, -12.0, wy, 3.6, 1.45, 0.45);
        ctx.fill();
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 0.28;
        ctx.stroke();
        // 脚轮叉架与轮轴芯
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(-10.6, wy + 0.3, 0.9, 0.85);
    });

    // 东侧后大轮（更宽厚，带胎纹与安全黄轮毂盖）
    [-hh - 1.0, hh - 0.9].forEach((wy) => {
        ctx.fillStyle = '#0f172a';
        traceRoundRect(ctx, 7.2, wy, 5.6, 1.9, 0.55);
        ctx.fill();
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 0.3;
        ctx.stroke();
        // 胎面细槽纹（4条）
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 0.32;
        for (let tx = 8.1; tx <= 11.9; tx += 1.25) {
            ctx.beginPath();
            ctx.moveTo(tx, wy + 0.2);
            ctx.lineTo(tx, wy + 1.7);
            ctx.stroke();
        }
        // 轮毂压盖
        ctx.fillStyle = '#d97706';
        ctx.fillRect(9.3, wy + 0.45, 1.4, 1.0);
    });

    // 东北角脚踏驻车制动杆
    ctx.fillStyle = '#ea580c';
    ctx.fillRect(11.6, -hh - 1.15, 1.8, 0.9);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.28;
    ctx.strokeRect(11.6, -hh - 1.15, 1.8, 0.9);

    // -----------------------------------------------------------------
    // D. 东侧车尾推行把手（钢管焊接 U 形推把 + 黑色防滑胶套 + 斜撑管）
    // -----------------------------------------------------------------
    ctx.save();
    // 把手投影
    ctx.strokeStyle = 'rgba(2, 6, 10, 0.36)';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(hw - 0.2, -5.0);
    ctx.lineTo(hw + 3.8, -4.5);
    ctx.lineTo(hw + 3.8, 5.3);
    ctx.lineTo(hw - 0.2, 5.8);
    ctx.stroke();

    // 浅灰白钢管外轮廓 + 亮边
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(hw - 0.4, -5.2);
    ctx.lineTo(hw + 3.4, -4.8);
    ctx.lineTo(hw + 3.4, 4.8);
    ctx.lineTo(hw - 0.4, 5.2);
    ctx.stroke();

    ctx.strokeStyle = '#d6dfe8';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(hw - 0.4, -5.2);
    ctx.lineTo(hw + 3.4, -4.8);
    ctx.lineTo(hw + 3.4, 4.8);
    ctx.lineTo(hw - 0.4, 5.2);
    ctx.stroke();

    // 推把横握黑色防滑橡胶套 + 细纹
    ctx.fillStyle = '#1e293b';
    traceRoundRect(ctx, hw + 2.75, -3.5, 1.35, 7.0, 0.5);
    ctx.fill();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 0.25;
    for (let gy = -2.7; gy <= 2.7; gy += 1.08) {
        ctx.beginPath();
        ctx.moveTo(hw + 2.85, gy);
        ctx.lineTo(hw + 4.0, gy);
        ctx.stroke();
    }
    // 两根斜向加强筋
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.moveTo(hw, -2.5);
    ctx.lineTo(hw + 2.6, -4.6);
    ctx.moveTo(hw, 2.5);
    ctx.lineTo(hw + 2.6, 4.6);
    ctx.stroke();
    ctx.restore();

    // -----------------------------------------------------------------
    // E. 焊接钢管车架与气瓶底托甲板（浅灰白哑光漆面，对齐停机坪 GSE 色系）
    // -----------------------------------------------------------------
    // 底层深灰凹陷瓶槽底板
    const deckGrad = ctx.createLinearGradient(0, -hh, 0, hh);
    deckGrad.addColorStop(0, '#334155');
    deckGrad.addColorStop(0.55, '#1e293b');
    deckGrad.addColorStop(1, '#111827');
    ctx.fillStyle = deckGrad;
    traceRoundRect(ctx, -hw, -hh, hw * 2, hh * 2, 1.6);
    ctx.fill();

    // 四周焊接钢管主边框（浅灰白哑光漆面）
    const frameGrad = ctx.createLinearGradient(-hw, -hh, hw, hh);
    frameGrad.addColorStop(0, '#e2e8f0');
    frameGrad.addColorStop(0.5, '#cbd5e1');
    frameGrad.addColorStop(1, '#94a3b8');
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2.35;
    traceRoundRect(ctx, -hw + 0.55, -hh + 0.55, hw * 2 - 1.1, hh * 2 - 1.1, 1.4);
    ctx.stroke();
    ctx.strokeStyle = frameGrad;
    ctx.lineWidth = 1.55;
    traceRoundRect(ctx, -hw + 0.55, -hh + 0.55, hw * 2 - 1.1, hh * 2 - 1.1, 1.4);
    ctx.stroke();

    // 边框顶部微弱高光边线（体现管壁圆弧受光）
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.55)';
    ctx.lineWidth = 0.35;
    traceRoundRect(ctx, -hw + 0.45, -hh + 0.45, hw * 2 - 0.9, hh * 2 - 0.9, 1.3);
    ctx.stroke();

    // 四角焊接三角加强板与铆钉
    const corners = [
        [-hw + 1.2, -hh + 1.2],
        [hw - 2.6, -hh + 1.2],
        [-hw + 1.2, hh - 2.6],
        [hw - 2.6, hh - 2.6],
    ];
    for (const [cx0, cy0] of corners) {
        ctx.fillStyle = '#b6c2cf';
        ctx.fillRect(cx0, cy0, 1.4, 1.4);
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.arc(cx0 + 0.7, cy0 + 0.7, 0.28, 0, TWO_PI);
        ctx.fill();
    }

    // 南侧与东侧局部安全黄/黑警示条（车架尾沿与防撞角）
    ctx.save();
    ctx.beginPath();
    ctx.rect(-hw + 1.4, hh - 1.25, hw * 2 - 2.8, 0.95);
    ctx.clip();
    ctx.fillStyle = '#eab308';
    ctx.fillRect(-hw + 1.4, hh - 1.25, hw * 2 - 2.8, 0.95);
    ctx.fillStyle = '#18181b';
    for (let sx = -hw - 1; sx < hw + 2; sx += 2.6) {
        ctx.beginPath();
        ctx.moveTo(sx, hh - 1.25);
        ctx.lineTo(sx + 1.1, hh - 1.25);
        ctx.lineTo(sx + 0.3, hh - 0.3);
        ctx.lineTo(sx - 0.8, hh - 0.3);
        ctx.closePath();
        ctx.fill();
    }
    ctx.restore();

    // -----------------------------------------------------------------
    // F. 四只并排高压氮气瓶（深绿/深灰交替微差 + 色环 + 瓶阀 + 保护帽 + 小标签色块）
    //    排布：沿车长方向 4 只并排 (x = -9.6, -3.2, +3.2, +9.6)，
    //          瓶身卧斜坐于车架托槽内 (y = -1.6 .. +6.4)，瓶肩与瓶阀朝北接总管
    // -----------------------------------------------------------------
    const bottles = [
        { bx: -9.3, cDark: '#13261f', cMid: '#234437', cHi: '#3d6957', band: '#d97706', tagA: '#f8fafc', tagB: '#16a34a' },
        { bx: -3.1, cDark: '#152822', cMid: '#26493c', cHi: '#42705e', band: '#eab308', tagA: '#fef08a', tagB: '#15803d' },
        { bx:  3.1, cDark: '#172529', cMid: '#283d44', cHi: '#46646e', band: '#d97706', tagA: '#f8fafc', tagB: '#16a34a' },
        { bx:  9.3, cDark: '#142620', cMid: '#214235', cHi: '#3a6654', band: '#eab308', tagA: '#e2e8f0', tagB: '#15803d' },
    ];

    for (const b of bottles) {
        const bw = 4.9;
        const bx0 = b.bx - bw * 0.5;

        // 瓶底凹槽阴影
        ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
        traceRoundRect(ctx, bx0 + 0.35, -1.7, bw, 8.2, 1.8);
        ctx.fill();

        // 高压气瓶圆柱主体（横向圆柱立体渐变）
        const cylGrad = ctx.createLinearGradient(bx0, 0, bx0 + bw, 0);
        cylGrad.addColorStop(0.0, b.cDark);
        cylGrad.addColorStop(0.28, b.cHi);
        cylGrad.addColorStop(0.56, b.cMid);
        cylGrad.addColorStop(1.0, b.cDark);
        ctx.fillStyle = cylGrad;
        traceRoundRect(ctx, bx0, -2.0, bw, 8.2, 1.9);
        ctx.fill();
        ctx.strokeStyle = '#09110e';
        ctx.lineWidth = 0.4;
        ctx.stroke();

        // 气瓶肩部识别色环（工业氮气黑+琥珀警示双环）
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(bx0 + 0.25, -0.85, bw - 0.5, 0.8);
        ctx.fillStyle = b.band;
        ctx.fillRect(bx0 + 0.2, -0.05, bw - 0.4, 0.65);

        // 气瓶纵轴细高光筋（体现柱面金属烤漆）
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.26)';
        ctx.lineWidth = 0.45;
        ctx.beginPath();
        ctx.moveTo(b.bx - 0.9, -1.1);
        ctx.lineTo(b.bx - 0.9, 5.5);
        ctx.stroke();

        // 瓶身小标签（小色块组合：危化菱形块+小条，不写具体文字）
        ctx.fillStyle = b.tagA;
        ctx.fillRect(b.bx - 1.15, 2.35, 2.1, 1.35);
        ctx.fillStyle = b.tagB;
        ctx.beginPath();
        ctx.moveTo(b.bx - 0.1, 2.5);
        ctx.lineTo(b.bx + 0.5, 3.02);
        ctx.lineTo(b.bx - 0.1, 3.55);
        ctx.lineTo(b.bx - 0.7, 3.02);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(b.bx - 1.05, 3.9, 1.8, 0.42);

        // 瓶口保护帽（带散热开口的钢制安全保护帽）+ 内部黄铜瓶阀与黑色手轮
        ctx.fillStyle = '#64748b';
        traceRoundRect(ctx, b.bx - 1.25, -3.25, 2.5, 1.45, 0.55);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 0.32;
        ctx.stroke();
        // 保护帽视窗露出内部黄铜阀颈
        ctx.fillStyle = '#ca8a04';
        ctx.fillRect(b.bx - 0.55, -2.95, 1.1, 0.95);
        // 阀门手轮（深灰多边形圆盘）
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(b.bx, -2.55, 0.62, 0, TWO_PI);
        ctx.fill();
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath();
        ctx.arc(b.bx, -2.55, 0.22, 0, TWO_PI);
        ctx.fill();
    }

    // -----------------------------------------------------------------
    // G. 气瓶固定钢抱箍（上下两道）与防倾倒安全链条
    // -----------------------------------------------------------------
    // 两道水平钢抱箍卡条 + 瓶间螺栓夹块
    [1.35, 4.75].forEach((sy) => {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
        ctx.fillRect(-12.6, sy + 0.25, 25.2, 0.95);

        const strapGrad = ctx.createLinearGradient(0, sy - 0.4, 0, sy + 0.5);
        strapGrad.addColorStop(0, '#e2e8f0');
        strapGrad.addColorStop(0.5, '#94a3b8');
        strapGrad.addColorStop(1, '#475569');
        ctx.fillStyle = strapGrad;
        ctx.fillRect(-12.6, sy - 0.42, 25.2, 0.85);
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 0.24;
        ctx.strokeRect(-12.6, sy - 0.42, 25.2, 0.85);

        // 抱箍压紧螺栓（瓶间 5 处）
        [-12.1, -6.2, 0.0, 6.2, 12.1].forEach((bx) => {
            ctx.fillStyle = '#334155';
            ctx.fillRect(bx - 0.45, sy - 0.58, 0.9, 1.16);
            ctx.fillStyle = '#f1f5f9';
            ctx.beginPath();
            ctx.arc(bx, sy, 0.22, 0, TWO_PI);
            ctx.fill();
        });
    });

    // 钢制防松安全链条（沿 4 瓶中下部垂挂的一串微金属环）
    ctx.save();
    for (let i = 0; i < 15; i++) {
        const u = i / 14;
        const lx = -12.0 + u * 24.0;
        const sag = Math.sin(u * Math.PI) * 0.65;
        const ly = 5.65 + sag;
        ctx.strokeStyle = (i % 2 === 0) ? '#cbd5e1' : '#94a3b8';
        ctx.lineWidth = 0.34;
        ctx.beginPath();
        ctx.ellipse(lx, ly, 0.72, 0.42, (i % 2 === 0) ? 0.2 : -0.2, 0, TWO_PI);
        ctx.stroke();
    }
    ctx.restore();

    // -----------------------------------------------------------------
    // H. 北侧操作减压仪表总成（朝向通道中央：汇流管 + 减压器 + 高/低压双表 + 调节旋钮 + 安全阀 + 指示灯 + N2 铭牌）
    // -----------------------------------------------------------------
    // 汇流总管与 4 根金属编织汇流软管（连接 4 个瓶阀到中央减压阀块）
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 0.55;
    for (const b of bottles) {
        ctx.beginPath();
        ctx.moveTo(b.bx, -3.25);
        ctx.quadraticCurveTo(b.bx, -4.15, b.bx * 0.65, -4.2);
        ctx.stroke();
    }
    // 汇流铜管主干
    ctx.fillStyle = '#b45309';
    ctx.fillRect(-9.6, -4.5, 19.2, 0.75);
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 0.22;
    ctx.beginPath();
    ctx.moveTo(-9.4, -4.25);
    ctx.lineTo(9.4, -4.25);
    ctx.stroke();

    // 北侧浅灰白防护仪表罩板（斜面向北打开，便于通道内读数）
    const panelGrad = ctx.createLinearGradient(0, -hh + 0.9, 0, -3.4);
    panelGrad.addColorStop(0, '#cfd8e3');
    panelGrad.addColorStop(1, '#94a3b8');
    ctx.fillStyle = panelGrad;
    traceRoundRect(ctx, -11.6, -hh + 1.0, 23.2, 3.65, 0.7);
    ctx.fill();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.42;
    ctx.stroke();

    // 深色内嵌仪表盘面
    ctx.fillStyle = '#141e2a';
    traceRoundRect(ctx, -10.8, -hh + 1.45, 21.6, 2.75, 0.45);
    ctx.fill();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 0.25;
    ctx.stroke();

    // 中央减压器阀体（加工黄铜主体 + 黑色 T 形调压旋钮）
    ctx.fillStyle = '#ca8a04';
    traceRoundRect(ctx, -1.6, -hh + 1.75, 3.2, 2.1, 0.4);
    ctx.fill();
    ctx.strokeStyle = '#422006';
    ctx.lineWidth = 0.28;
    ctx.stroke();

    // 调压旋钮（黑色带棱纹大旋钮）
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0, -hh + 2.8, 1.05, 0, TWO_PI);
    ctx.fill();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 0.26;
    ctx.stroke();
    // 旋钮十字握筋
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 0.34;
    ctx.beginPath();
    ctx.moveTo(-0.7, -hh + 2.8);
    ctx.lineTo(0.7, -hh + 2.8);
    ctx.moveTo(0, -hh + 2.1);
    ctx.lineTo(0, -hh + 3.5);
    ctx.stroke();

    // 双压力表底盘（左：高压供给表 HP @ x=-4.8；右：低压输出表 LP @ x=+4.8）
    const drawGaugeDial = (gx, gy, r, accentColor) => {
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath();
        ctx.arc(gx, gy, r + 0.35, 0, TWO_PI);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 0.28;
        ctx.stroke();

        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.arc(gx, gy, r, 0, TWO_PI);
        ctx.fill();

        // 刻度红/橙警戒弧
        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 0.35;
        ctx.beginPath();
        ctx.arc(gx, gy, r - 0.28, -0.5, 0.65);
        ctx.stroke();

        // 7 条细刻度线
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 0.2;
        for (let k = 0; k < 7; k++) {
            const a = Math.PI * 0.78 + (k / 6) * Math.PI * 1.44;
            ctx.beginPath();
            ctx.moveTo(gx + Math.cos(a) * (r - 0.48), gy + Math.sin(a) * (r - 0.48));
            ctx.lineTo(gx + Math.cos(a) * (r - 0.14), gy + Math.sin(a) * (r - 0.14));
            ctx.stroke();
        }
    };
    drawGaugeDial(-4.8, -hh + 2.82, 1.25, '#dc2626');
    drawGaugeDial(4.8, -hh + 2.82, 1.25, '#ea580c');

    // 安全泄压阀（右偏中，黄铜阀体 + 安全红防误触阀帽）
    ctx.fillStyle = '#eab308';
    ctx.fillRect(7.45, -hh + 2.0, 1.15, 1.55);
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(8.02, -hh + 2.35, 0.48, 0, TWO_PI);
    ctx.fill();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.22;
    ctx.stroke();

    // 左侧放气/隔离小拨阀 + 状态指示灯灯座
    ctx.fillStyle = '#eab308';
    ctx.fillRect(-8.8, -hh + 2.1, 1.4, 0.65);
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-8.1, -hh + 3.45, 0.52, 0, TWO_PI);
    ctx.fill();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 0.22;
    ctx.stroke();

    // 东侧小铭牌（仅极简 "N2" 标识）
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(9.2, -hh + 1.85, 2.6, 1.9);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 0.24;
    ctx.strokeRect(9.2, -hh + 1.85, 2.6, 1.9);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 1.45px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N2', 10.5, -hh + 2.82);

    // -----------------------------------------------------------------
    // I. 西侧车边高压充气软管盘挂支架 + 盘绕软管 + 带表充气接头（朝停机坪方向）
    // -----------------------------------------------------------------
    // 安全黄钢板软管挂钩（伸出车体西沿）
    ctx.fillStyle = '#d97706';
    traceRoundRect(ctx, -hw - 1.9, -4.4, 2.1, 8.8, 0.55);
    ctx.fill();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.32;
    ctx.stroke();

    // 从减压器低压出口引向西侧挂钩的引出管
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.25;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-10.8, -hh + 2.8);
    ctx.bezierCurveTo(-13.8, -hh + 2.6, -15.6, -4.2, -16.2, -2.6);
    ctx.stroke();
    ctx.strokeStyle = '#1e3a5f';
    ctx.lineWidth = 0.72;
    ctx.stroke();

    // 3 圈紧凑盘绕的高压充气细软管（深蓝黑高压编织管 + 细高光）
    for (let c = 0; c < 3; c++) {
        const rx = 1.65 + c * 0.42;
        const ry = 3.25 + c * 0.55;
        const cxCoil = -hw - 1.55 - c * 0.16;
        ctx.strokeStyle = '#090e18';
        ctx.lineWidth = 1.12;
        ctx.beginPath();
        ctx.ellipse(cxCoil, 0.2, rx, ry, 0.08, 0, TWO_PI);
        ctx.stroke();

        ctx.strokeStyle = '#1d4ed8';
        ctx.lineWidth = 0.62;
        ctx.beginPath();
        ctx.ellipse(cxCoil, 0.2, rx, ry, 0.08, 0, TWO_PI);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(147, 197, 253, 0.45)';
        ctx.lineWidth = 0.22;
        ctx.beginPath();
        ctx.ellipse(cxCoil - 0.1, 0.05, rx, ry, 0.08, -Math.PI * 0.85, -Math.PI * 0.15);
        ctx.stroke();
    }

    // 末端带小型压力表的充气接头（挂在西下挂扣上）
    ctx.save();
    ctx.translate(-hw - 2.6, 4.4);
    ctx.rotate(-0.35);
    // 握柄与黄铜阀门本体
    ctx.fillStyle = '#334155';
    ctx.fillRect(-1.4, -0.5, 2.4, 1.0);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(-2.1, -0.38, 0.85, 0.76);
    // 接头自带迷你圆压力表
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(-0.2, -0.75, 0.78, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(-0.2, -0.75, 0.58, 0, TWO_PI);
    ctx.fill();
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 0.2;
    ctx.beginPath();
    ctx.moveTo(-0.2, -0.75);
    ctx.lineTo(0.18, -1.05);
    ctx.stroke();
    // 充气嘴尖端（Schrader 快接铜头）
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-2.6, -0.25, 0.55, 0.5);
    ctx.restore();

    // -----------------------------------------------------------------
    // J. 轻度实用磨损（克制，轻于主控室：角部微掉漆与轻微灰痕）
    // -----------------------------------------------------------------
    ctx.fillStyle = 'rgba(51, 65, 85, 0.34)';
    ctx.fillRect(-hw + 0.5, -hh + 0.4, 1.4, 0.55);
    ctx.fillRect(hw - 1.9, hh - 0.9, 1.3, 0.5);
    ctx.fillStyle = 'rgba(241, 245, 249, 0.35)';
    ctx.fillRect(-hw + 0.7, hh - 0.8, 0.9, 0.35);
    ctx.fillRect(hw - 1.6, -hh + 0.5, 0.8, 0.3);
}

function drawNitrogenCartDynamic(ctx, t) {
    const hh = 8.0;
    const gy = -hh + 2.82;

    // 1. 高压表与低压表指针极轻微抖动（频率与相位和 GPU / HPU 明显错开）
    const hpAng = -0.35 + Math.sin(t * 2.15 + 1.1) * 0.032 + Math.sin(t * 5.7 + 0.4) * 0.014;
    const lpAng = -1.15 + Math.sin(t * 1.45 + 2.7) * 0.042 + Math.cos(t * 4.3 + 1.9) * 0.016;

    const drawNeedle = (gx, ang) => {
        ctx.save();
        ctx.translate(gx, gy);
        ctx.rotate(ang);
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 0.28;
        ctx.beginPath();
        ctx.moveTo(-0.22, 0);
        ctx.lineTo(0.95, 0);
        ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(0, 0, 0.22, 0, TWO_PI);
        ctx.fill();
        ctx.restore();
    };
    drawNeedle(-4.8, hpAng);
    drawNeedle(4.8, lpAng);

    // 2. 状态指示灯错峰缓脉动（克制翡翠绿就绪微光，零 shadowBlur）
    const greenGlow = getEastPropGlowSprite(
        'n2_green',
        'rgba(74, 222, 128, 0.95)',
        'rgba(34, 197, 94, 0.36)',
        'rgba(34, 197, 94, 0)'
    );
    const ledWave = 0.5 + 0.5 * Math.sin(t * 1.85 + 2.25);
    const ledOn = ledWave > 0.24;
    const lx = -8.1;
    const ly = -hh + 3.45;
    ctx.fillStyle = ledOn ? '#4ade80' : '#14532d';
    ctx.beginPath();
    ctx.arc(lx, ly, 0.34, 0, TWO_PI);
    ctx.fill();
    if (ledOn) {
        drawGlowDot(ctx, greenGlow, lx, ly, 1.55, 0.28 + 0.22 * ledWave);
    }
}

export function getEastCorridorNitrogenCartProp(opts = {}) {
    const cx = opts.cx ?? EAST_NITROGEN_CART_SPEC.cx;
    const cy = opts.cy ?? EAST_NITROGEN_CART_SPEC.cy;
    const { boxLeft, boxTop, boxW, boxH } = EAST_NITROGEN_CART_SPEC;
    const cacheKey = `__l8CorridorNitrogenCartStatic_v1_${cx.toFixed(1)}_${cy.toFixed(1)}`;
    const worldX = cx + boxLeft;
    const worldY = cy + boxTop;

    return {
        type: 'east_corridor_nitrogen_cart',
        cx,
        cy,
        x: worldX,
        y: worldY,
        w: boxW,
        h: boxH,
        label: 'NITROGEN SERVICING CART',
        displayName: '氮气充填车',
        noCollision: true,
        hideLabel: true,
        draw: (ctx) => {
            if (!isEastPropVisible(worldX, worldY, boxW, boxH)) return;
            if (!window[cacheKey]) {
                const SS = 3;
                const hi = document.createElement('canvas');
                hi.width = Math.ceil(boxW * SS);
                hi.height = Math.ceil(boxH * SS);
                const hctx = hi.getContext('2d');
                hctx.save();
                hctx.scale(SS, SS);
                hctx.translate(-boxLeft, -boxTop);
                drawNitrogenCartStatic(hctx);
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
            drawNitrogenCartDynamic(ctx, t);
            ctx.restore();
        },
    };
}

// =========================================================================
// 2. 飞行装具架 (Flight Gear Rack)
//    停放：通道东段居中贴北墙，沿通道方向拉长至 82×16.5px (x=2399.5..2481.5, y=1136.0..1152.5)
//    距通道中门东沿(2383.0)与入口门西沿(2498.0)各留 16.5px 净空，完全不压门、不挡门
//    结构：浅灰白金属五格框架 + 上层头盔搁架与空名牌 + 中层不锈钢挂杆 + 下层透风鞋搁板 +
//          5 套存在色差与垂坠差异的连体飞行服（躯干/袖子/裤腿/拉链线/口袋/臂章）+
//          4 顶错色飞行头盔（白/灰/橄榄/浅灰，带面罩/氧气挂钩/垂落通讯线）+
//          救生背心与抗荷服 + 横杆搭挂手套 + 下层 4 双飞行靴 + 2 套侧挂氧气面罩与波纹软管 +
//          架体边角轻度磨损与地面克制鞋印微尘
// =========================================================================
export const EAST_FLIGHT_GEAR_RACK_SPEC = {
    cx: 2440.5,
    cy: 1144.25,
    bodyW: 82.0,
    bodyH: 16.5,
    // 局部坐标系原点在架体中心 (2440.5, 1144.25)：
    // 主架体 x=[-41..+41], y=[-8.25..+8.25]
    // 南侧靴尖及地面极轻微鞋印灰尘延展至 y=+12.0
    boxLeft: -44,
    boxTop: -10,
    boxW: 88,
    boxH: 23,
};

// 5 个格位中心 X 与独立差异化参数（避免复制粘贴感）
const GEAR_BAYS = [
    {
        bx: -31.2,
        suitMain: '#586b51',
        suitDark: '#3f4f3a',
        suitHi: '#718569',
        suitTilt: -0.04,
        sleeveL: -4.7,
        sleeveR: 4.5,
        patchColor: '#dc2626',
        patchTrim: '#facc15',
        helmet: { shell: '#e6ecf2', shade: '#bcc7d4', visor: '#0f172a', stripe: null, angle: -0.08, cordSide: 1 },
        extra: 'o2mask_right',
        boots: { color: '#171c22', hi: '#3a434f', ox: -0.8, angL: -0.1, angR: 0.08 },
    },
    {
        bx: -15.6,
        suitMain: '#4a5c44',
        suitDark: '#33422f',
        suitHi: '#62755b',
        suitTilt: 0.03,
        sleeveL: -4.5,
        sleeveR: 4.8,
        patchColor: '#2563eb',
        patchTrim: '#e2e8f0',
        helmet: { shell: '#8c97a4', shade: '#616d7a', visor: '#1e1b18', stripe: '#f59e0b', angle: 0.06, cordSide: -1 },
        extra: 'life_vest',
        boots: { color: '#261e1a', hi: '#4a3d35', ox: 0.6, angL: -0.05, angR: 0.14 },
    },
    {
        bx: 0.0,
        suitMain: '#606f62',
        suitDark: '#455347',
        suitHi: '#78887a',
        suitTilt: -0.02,
        sleeveL: -4.9,
        sleeveR: 4.4,
        patchColor: '#eab308',
        patchTrim: '#18181b',
        helmet: null, // 中间格位顶层放折叠头盔收纳袋 + 巡检夹板，制造自然使用节奏
        extra: 'helmet_bag',
        boots: { color: '#14191f', hi: '#333d4a', ox: -0.3, angL: 0.06, angR: -0.07 },
    },
    {
        bx: 15.6,
        suitMain: '#5d6848',
        suitDark: '#444d33',
        suitHi: '#74815c',
        suitTilt: 0.04,
        sleeveL: -4.4,
        sleeveR: 4.9,
        patchColor: '#ea580c',
        patchTrim: '#fef3c7',
        helmet: { shell: '#536249', shade: '#394532', visor: '#0b1118', stripe: null, angle: -0.05, cordSide: 1 },
        extra: 'g_suit_and_o2',
        boots: null, // 第 4 格靴子穿走了，只留格板浅印，更真实
    },
    {
        bx: 31.2,
        suitMain: '#4f6258',
        suitDark: '#384840',
        suitHi: '#677c71',
        suitTilt: -0.03,
        sleeveL: -4.6,
        sleeveR: 4.6,
        patchColor: '#0284c7',
        patchTrim: '#e0f2fe',
        helmet: { shell: '#d5dde5', shade: '#9ea9b6', visor: '#111827', stripe: '#eab308', angle: 0.09, cordSide: -1 },
        extra: 'gloves_clip',
        boots: { color: '#1c2026', hi: '#3f4752', ox: 0.4, angL: -0.12, angR: 0.05 },
    },
];

function drawFlightGearRackStatic(ctx) {
    const hw = 41.0;  // 半长 41px (全长 82px)
    const hh = 8.25;  // 半宽 8.25px (全宽 16.5px)

    // -----------------------------------------------------------------
    // A. 架前地面极克制的鞋印与干尘微痕（不脏成一片）+ 架体投影
    // -----------------------------------------------------------------
    ctx.save();
    // 淡鞋印轮廓（分布于第 1、3、4 格前侧通道地坪）
    const shoePrints = [
        { x: -31.8, y: hh + 1.5, ang: 0.14, s: 1.0 },
        { x: -29.3, y: hh + 1.9, ang: -0.08, s: 0.95 },
        { x: -1.4,  y: hh + 1.7, ang: -0.18, s: 0.9 },
        { x: 14.8,  y: hh + 1.4, ang: 0.22, s: 0.92 },
        { x: 17.5,  y: hh + 1.8, ang: 0.06, s: 0.88 },
    ];
    for (const sp of shoePrints) {
        ctx.save();
        ctx.translate(sp.x, sp.y);
        ctx.rotate(sp.ang);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
        // 鞋掌印 + 鞋跟印
        ctx.beginPath();
        ctx.ellipse(0, -0.45, 0.92 * sp.s, 1.35 * sp.s, 0, 0, TWO_PI);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(0, 1.15, 0.72 * sp.s, 0.65 * sp.s, 0, 0, TWO_PI);
        ctx.fill();
        ctx.restore();
    }
    // 极少量干灰细尘点
    ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
    const dustPts = [
        [-34.2, hh + 1.1], [-27.8, hh + 2.3], [-14.2, hh + 1.4],
        [-3.6, hh + 2.1], [2.4, hh + 1.2], [12.5, hh + 1.9],
        [19.1, hh + 1.3], [29.4, hh + 1.6], [33.6, hh + 1.2],
    ];
    for (const [dx, dy] of dustPts) {
        ctx.beginPath();
        ctx.arc(dx, dy, 0.55, 0, TWO_PI);
        ctx.fill();
    }

    // 架体双层落地暗影（沿南沿投出干净短影）
    ctx.fillStyle = 'rgba(2, 6, 10, 0.30)';
    traceRoundRect(ctx, -hw + 0.8, -hh + 1.4, hw * 2 + 1.2, hh * 2 + 1.2, 1.6);
    ctx.fill();
    ctx.fillStyle = 'rgba(2, 6, 10, 0.44)';
    traceRoundRect(ctx, -hw + 0.3, -hh + 0.7, hw * 2 + 0.4, hh * 2 + 0.5, 1.3);
    ctx.fill();
    ctx.restore();

    // -----------------------------------------------------------------
    // B. 金属柜体背板、下层透风鞋搁板与外框架底壳（浅灰白哑光漆面）
    // -----------------------------------------------------------------
    // 内部深灰钢背槽（衬托橄榄绿飞行服与头盔）
    const backGrad = ctx.createLinearGradient(0, -hh, 0, hh);
    backGrad.addColorStop(0, '#2a3542');
    backGrad.addColorStop(0.55, '#1e2732');
    backGrad.addColorStop(1, '#2d3947');
    ctx.fillStyle = backGrad;
    traceRoundRect(ctx, -hw, -hh, hw * 2, hh * 2, 1.2);
    ctx.fill();

    // 下层鞋搁板（沿南侧 y = +3.9 .. +7.85，浅灰冷轧钢带透风长孔）
    const shoeShelfGrad = ctx.createLinearGradient(0, 3.8, 0, hh);
    shoeShelfGrad.addColorStop(0, '#7c8a99');
    shoeShelfGrad.addColorStop(0.55, '#aebac6');
    shoeShelfGrad.addColorStop(1, '#cbd5e1');
    ctx.fillStyle = shoeShelfGrad;
    ctx.fillRect(-hw + 1.1, 3.9, hw * 2 - 2.2, hh - 4.45);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 0.35;
    ctx.strokeRect(-hw + 1.1, 3.9, hw * 2 - 2.2, hh - 4.45);

    // 鞋搁板透风条槽（每格 3 条细孔）
    ctx.fillStyle = '#25303d';
    for (const bay of GEAR_BAYS) {
        for (let sx = -4.2; sx <= 4.2; sx += 4.2) {
            ctx.fillRect(bay.bx + sx - 1.3, 4.75, 2.6, 0.55);
            ctx.fillRect(bay.bx + sx - 1.3, 6.25, 2.6, 0.55);
        }
    }

    // -----------------------------------------------------------------
    // C. 五套连体飞行服（挂于中层横杆下，逐格不同色调、垂坠倾角、口袋与臂章）
    // -----------------------------------------------------------------
    for (const bay of GEAR_BAYS) {
        const bx = bay.bx;
        ctx.save();
        ctx.translate(bx, 0.6);
        ctx.rotate(bay.suitTilt);

        // 挂衣阴影
        ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
        ctx.beginPath();
        ctx.moveTo(-3.9, -2.5);
        ctx.lineTo(4.2, -2.5);
        ctx.lineTo(bay.sleeveR + 0.6, 2.4);
        ctx.lineTo(2.9, 4.4);
        ctx.lineTo(-2.7, 4.4);
        ctx.lineTo(bay.sleeveL + 0.3, 2.4);
        ctx.closePath();
        ctx.fill();

        // 粗钢丝衣架肩臂
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 0.52;
        ctx.beginPath();
        ctx.moveTo(-3.6, -2.2);
        ctx.lineTo(0, -3.15);
        ctx.lineTo(3.6, -2.2);
        ctx.stroke();

        // 飞行服主体渐变（躯干 + 左右垂袖 + 下摆裤腿上段）
        const suitGrad = ctx.createLinearGradient(-4.5, -2.6, 4.5, 4.2);
        suitGrad.addColorStop(0, bay.suitHi);
        suitGrad.addColorStop(0.55, bay.suitMain);
        suitGrad.addColorStop(1, bay.suitDark);
        ctx.fillStyle = suitGrad;

        // 左袖
        ctx.beginPath();
        ctx.moveTo(-3.4, -2.4);
        ctx.lineTo(bay.sleeveL - 0.6, 1.9);
        ctx.lineTo(bay.sleeveL + 1.15, 2.2);
        ctx.lineTo(-2.1, -0.6);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#18211b';
        ctx.lineWidth = 0.32;
        ctx.stroke();

        // 右袖
        ctx.beginPath();
        ctx.moveTo(3.4, -2.4);
        ctx.lineTo(bay.sleeveR + 0.6, 1.9);
        ctx.lineTo(bay.sleeveR - 1.15, 2.2);
        ctx.lineTo(2.1, -0.6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 躯干与双裤腿分叉轮廓
        ctx.beginPath();
        ctx.moveTo(-3.45, -2.4);
        ctx.lineTo(-1.1, -2.7);
        ctx.lineTo(0, -2.0);
        ctx.lineTo(1.1, -2.7);
        ctx.lineTo(3.45, -2.4);
        ctx.lineTo(2.95, 1.15);
        ctx.lineTo(2.75, 4.15);
        ctx.lineTo(0.45, 4.15);
        ctx.lineTo(0.0, 2.15);
        ctx.lineTo(-0.45, 4.15);
        ctx.lineTo(-2.75, 4.15);
        ctx.lineTo(-2.95, 1.15);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#161f19';
        ctx.lineWidth = 0.36;
        ctx.stroke();

        // 立领领口暗影
        ctx.fillStyle = '#1a221d';
        ctx.beginPath();
        ctx.moveTo(-1.15, -2.65);
        ctx.lineTo(1.15, -2.65);
        ctx.lineTo(0, -1.65);
        ctx.closePath();
        ctx.fill();

        // 中央全长金属拉链线 + 拉链头
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 0.32;
        ctx.beginPath();
        ctx.moveTo(0, -1.75);
        ctx.lineTo(0, 2.05);
        ctx.stroke();
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(-0.24, -1.55, 0.48, 0.42);

        // 腰部抽绳松紧缝线
        ctx.strokeStyle = 'rgba(15, 23, 18, 0.45)';
        ctx.lineWidth = 0.36;
        ctx.beginPath();
        ctx.moveTo(-2.75, 0.95);
        ctx.lineTo(2.75, 0.95);
        ctx.stroke();

        // 左右斜插胸袋 + 大腿航图袋（线条+压盖）
        ctx.strokeStyle = 'rgba(20, 28, 22, 0.65)';
        ctx.lineWidth = 0.28;
        ctx.strokeRect(-2.35, -1.15, 1.55, 1.35);
        ctx.strokeRect(0.8, -1.15, 1.55, 1.35);
        ctx.fillStyle = bay.suitDark;
        ctx.fillRect(-2.4, 2.25, 1.45, 1.2);
        ctx.fillRect(0.95, 2.25, 1.45, 1.2);

        // 左肩飞行中队臂章（小双色块，不写字）
        ctx.fillStyle = bay.patchTrim;
        ctx.fillRect(-3.65, -1.55, 1.15, 1.05);
        ctx.fillStyle = bay.patchColor;
        ctx.fillRect(-3.48, -1.38, 0.81, 0.71);

        // 垂坠微褶皱高光线
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.16)';
        ctx.lineWidth = 0.28;
        ctx.beginPath();
        ctx.moveTo(-1.45, -1.8);
        ctx.lineTo(-1.35, 3.6);
        ctx.moveTo(1.55, -1.6);
        ctx.lineTo(1.35, 3.5);
        ctx.stroke();

        // 格位 2 叠加救生/浮力背心（LPU 航空救生背心：军褐织带 + 安全橙气囊领片 + 快拆金属扣）
        if (bay.extra === 'life_vest') {
            ctx.fillStyle = '#3f4536';
            ctx.fillRect(-2.55, -1.9, 1.85, 2.95);
            ctx.fillRect(0.7, -1.9, 1.85, 2.95);
            // 安全橙充气浮领色片（高辨识度航空装具特征）
            ctx.fillStyle = '#ea580c';
            ctx.fillRect(-2.25, -2.05, 1.15, 1.05);
            ctx.fillRect(1.1, -2.05, 1.15, 1.05);
            // 胸前快拆钢扣与安全带
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(-2.3, -0.05, 4.6, 0.65);
            ctx.fillStyle = '#cbd5e1';
            ctx.fillRect(-0.55, -0.18, 1.1, 0.9);
        }

        // 格位 4 叠加抗荷服（CSU-13B 型：深灰绿加压气囊腰腹带与双大腿捆绑片 + 充气接头管）
        if (bay.extra === 'g_suit_and_o2') {
            ctx.fillStyle = '#374434';
            ctx.strokeStyle = '#141c13';
            ctx.lineWidth = 0.28;
            // 腹压带
            ctx.fillRect(-2.85, 0.45, 5.7, 1.35);
            ctx.strokeRect(-2.85, 0.45, 5.7, 1.35);
            // 左右大腿加压绑片
            ctx.fillRect(-2.75, 1.95, 2.15, 2.05);
            ctx.strokeRect(-2.75, 1.95, 2.15, 2.05);
            ctx.fillRect(0.6, 1.95, 2.15, 2.05);
            ctx.strokeRect(0.6, 1.95, 2.15, 2.05);
            // 气囊绗缝横条
            ctx.strokeStyle = '#657560';
            ctx.lineWidth = 0.22;
            ctx.beginPath();
            ctx.moveTo(-2.5, 1.1);
            ctx.lineTo(2.5, 1.1);
            ctx.moveTo(-2.45, 2.95);
            ctx.lineTo(-0.85, 2.95);
            ctx.moveTo(0.85, 2.95);
            ctx.lineTo(2.45, 2.95);
            ctx.stroke();
            // 抗荷服左侧充气短管
            ctx.strokeStyle = '#1e293b';
            ctx.lineWidth = 0.65;
            ctx.beginPath();
            ctx.moveTo(-2.7, 1.2);
            ctx.quadraticCurveTo(-4.1, 2.1, -3.5, 3.4);
            ctx.stroke();
            ctx.fillStyle = '#94a3b8';
            ctx.fillRect(-3.8, 3.25, 0.65, 0.55);
        }

        ctx.restore();
    }

    // -----------------------------------------------------------------
    // D. 中层不锈钢横杆挂杆 + 搭挂的飞行手套（2 处）
    // -----------------------------------------------------------------
    const rodY = -2.25;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.fillRect(-hw + 1.0, rodY + 0.35, hw * 2 - 2.0, 0.75);
    const rodGrad = ctx.createLinearGradient(0, rodY - 0.5, 0, rodY + 0.5);
    rodGrad.addColorStop(0, '#f1f5f9');
    rodGrad.addColorStop(0.5, '#94a3b8');
    rodGrad.addColorStop(1, '#475569');
    ctx.fillStyle = rodGrad;
    ctx.fillRect(-hw + 1.0, rodY - 0.42, hw * 2 - 2.0, 0.84);

    // 搭在横杆上的两副 Nomex 飞行手套（灰绿针织背 + 深灰山羊皮指掌）
    const drawDrapedGloves = (gx, palmCol, cuffCol) => {
        ctx.save();
        ctx.translate(gx, rodY);
        for (const ox of [-1.05, 0.85]) {
            ctx.fillStyle = cuffCol;
            traceRoundRect(ctx, ox - 0.72, -0.55, 1.45, 1.75, 0.35);
            ctx.fill();
            ctx.fillStyle = palmCol;
            ctx.fillRect(ox - 0.65, 0.95, 1.3, 1.15);
            // 细指缝
            ctx.strokeStyle = '#182026';
            ctx.lineWidth = 0.22;
            ctx.beginPath();
            ctx.moveTo(ox - 0.22, 1.35);
            ctx.lineTo(ox - 0.22, 2.1);
            ctx.moveTo(ox + 0.22, 1.35);
            ctx.lineTo(ox + 0.22, 2.1);
            ctx.stroke();
        }
        ctx.restore();
    };
    drawDrapedGloves(-23.3, '#3c454f', '#5a6b55');
    drawDrapedGloves(7.8, '#46413b', '#636f60');

    // -----------------------------------------------------------------
    // E. 下层鞋搁板上的 4 双飞行靴（成对摆放、角度略有自然差异）
    // -----------------------------------------------------------------
    for (const bay of GEAR_BAYS) {
        if (!bay.boots) continue;
        const { color, hi, ox, angL, angR } = bay.boots;
        const drawSingleBoot = (x, y, ang) => {
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(ang);
            // 鞋影
            ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
            traceRoundRect(ctx, -1.05, -1.4, 2.35, 3.6, 0.95);
            ctx.fill();
            // 橡胶鞋底沿
            ctx.fillStyle = '#090d12';
            traceRoundRect(ctx, -1.15, -1.65, 2.3, 3.55, 0.95);
            ctx.fill();
            // 皮革靴面与圆润靴头
            ctx.fillStyle = color;
            traceRoundRect(ctx, -0.95, -1.45, 1.9, 3.15, 0.82);
            ctx.fill();
            // 靴筒口凹暗圆 + 鞋带高光横纹
            ctx.fillStyle = '#070a0f';
            ctx.beginPath();
            ctx.ellipse(0, -0.82, 0.68, 0.48, 0, 0, TWO_PI);
            ctx.fill();
            ctx.strokeStyle = hi;
            ctx.lineWidth = 0.25;
            ctx.beginPath();
            ctx.moveTo(-0.45, -0.05);
            ctx.lineTo(0.45, -0.05);
            ctx.moveTo(-0.45, 0.45);
            ctx.lineTo(0.45, 0.45);
            ctx.stroke();
            // 靴头微反光弧
            ctx.fillStyle = 'rgba(226, 232, 240, 0.16)';
            ctx.beginPath();
            ctx.ellipse(0, 1.12, 0.55, 0.35, 0, 0, TWO_PI);
            ctx.fill();
            ctx.restore();
        };
        drawSingleBoot(bay.bx - 1.85 + ox, 6.05, angL);
        drawSingleBoot(bay.bx + 1.85 + ox, 6.2, angR);
    }

    // -----------------------------------------------------------------
    // F. 上层头盔搁架（浅灰白钢板顶沿）+ 4 顶错色飞行头盔 + 折叠头盔袋 + 5 块无字小名牌
    // -----------------------------------------------------------------
    // 上层搁板主体（沿北沿 y = -hh + 0.6 .. -2.55）
    const topShelfGrad = ctx.createLinearGradient(0, -hh + 0.6, 0, -2.55);
    topShelfGrad.addColorStop(0, '#dce4ec');
    topShelfGrad.addColorStop(0.7, '#b9c5d1');
    topShelfGrad.addColorStop(1, '#8c9aa8');
    ctx.fillStyle = topShelfGrad;
    ctx.fillRect(-hw + 1.0, -hh + 0.6, hw * 2 - 2.0, 5.1);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 0.36;
    ctx.strokeRect(-hw + 1.0, -hh + 0.6, hw * 2 - 2.0, 5.1);

    // 搁板南沿折边阴影（压在飞行服肩部上方，立体分层）
    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
    ctx.fillRect(-hw + 1.0, -2.55, hw * 2 - 2.0, 0.65);

    // 5 个格位顶层内容：4 顶错色飞行头盔 + 中间格位橄榄绿头盔收纳袋
    for (const bay of GEAR_BAYS) {
        const bx = bay.bx;

        // 格位上方小名牌（北沿边框上，深蓝灰底 + 银白细框，不写具体文字）
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(bx - 2.7, -hh + 0.12, 5.4, 1.05);
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 0.22;
        ctx.strokeRect(bx - 2.7, -hh + 0.12, 5.4, 1.05);
        // 抽象短白杠模拟标签条（无可读文字）
        ctx.fillStyle = 'rgba(226, 232, 240, 0.68)';
        ctx.fillRect(bx - 1.8, -hh + 0.5, 3.6, 0.28);

        if (bay.helmet) {
            const h = bay.helmet;
            ctx.save();
            ctx.translate(bx, -5.05);
            ctx.rotate(h.angle);

            // 缓冲海绵头盔垫圈
            ctx.fillStyle = '#27323f';
            ctx.beginPath();
            ctx.ellipse(0, 0.35, 3.45, 2.35, 0, 0, TWO_PI);
            ctx.fill();

            // 垂落通讯螺旋线（从头盔侧后垂出至搁板边缘）
            const cSide = h.cordSide;
            ctx.strokeStyle = '#111827';
            ctx.lineWidth = 0.58;
            ctx.beginPath();
            ctx.moveTo(cSide * 2.4, 0.6);
            ctx.bezierCurveTo(cSide * 3.8, 1.5, cSide * 3.4, 2.9, cSide * 2.5, 3.65);
            ctx.stroke();
            ctx.strokeStyle = '#64748b';
            ctx.lineWidth = 0.2;
            ctx.stroke();
            // 通讯插头金属头
            ctx.fillStyle = '#cbd5e1';
            ctx.fillRect(cSide * 2.5 - 0.3, 3.45, 0.6, 0.55);

            // 圆盔体主体（球面径向渐变）
            const hGrad = ctx.createRadialGradient(-0.9, -0.8, 0.4, 0, 0, 3.2);
            hGrad.addColorStop(0, '#ffffff');
            hGrad.addColorStop(0.28, h.shell);
            hGrad.addColorStop(0.85, h.shade);
            hGrad.addColorStop(1, '#1e293b');
            ctx.fillStyle = hGrad;
            ctx.beginPath();
            ctx.ellipse(0, 0, 2.95, 2.35, 0, 0, TWO_PI);
            ctx.fill();
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 0.34;
            ctx.stroke();

            // 可选装饰色带（部分头盔带航空识别细条）
            if (h.stripe) {
                ctx.fillStyle = h.stripe;
                ctx.fillRect(-0.42, -2.2, 0.84, 2.1);
            }

            // 朝南（+y）深色墨镜护目面罩 + 额部遮罩滑轨盖
            ctx.fillStyle = h.visor;
            ctx.beginPath();
            ctx.ellipse(0, 1.02, 2.25, 1.05, 0, 0, Math.PI);
            ctx.closePath();
            ctx.fill();
            // 面罩弧面反光条
            ctx.strokeStyle = 'rgba(226, 232, 240, 0.42)';
            ctx.lineWidth = 0.32;
            ctx.beginPath();
            ctx.arc(0, 0.85, 1.8, 0.28, 1.25);
            ctx.stroke();

            // 额部护目镜滑块盖
            ctx.fillStyle = '#1f2937';
            traceRoundRect(ctx, -1.65, -0.35, 3.3, 1.05, 0.4);
            ctx.fill();
            // 左右两侧氧气面罩卡扣挂钩（金属刺刀扣）
            ctx.fillStyle = '#cbd5e1';
            ctx.fillRect(-3.12, 0.35, 0.65, 0.95);
            ctx.fillRect(2.47, 0.35, 0.65, 0.95);
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 0.22;
            ctx.strokeRect(-3.12, 0.35, 0.65, 0.95);
            ctx.strokeRect(2.47, 0.35, 0.65, 0.95);

            ctx.restore();
        } else if (bay.extra === 'helmet_bag') {
            // 格位 3 顶层：软质橄榄绿头盔收纳袋 + 铝制飞行检查单夹板
            ctx.fillStyle = '#4c5b45';
            traceRoundRect(ctx, bx - 4.4, -6.9, 5.2, 3.55, 0.85);
            ctx.fill();
            ctx.strokeStyle = '#1e281b';
            ctx.lineWidth = 0.32;
            ctx.stroke();
            // 袋面缝线与提手
            ctx.strokeStyle = '#2d3928';
            ctx.lineWidth = 0.28;
            ctx.strokeRect(bx - 3.9, -6.35, 4.2, 2.45);
            ctx.fillStyle = '#eab308';
            ctx.fillRect(bx - 2.3, -5.4, 1.1, 0.45);

            // 旁侧小铝制巡检夹板
            ctx.fillStyle = '#cbd5e1';
            ctx.fillRect(bx + 1.5, -6.5, 2.8, 2.95);
            ctx.fillStyle = '#f8fafc';
            ctx.fillRect(bx + 1.78, -6.1, 2.24, 2.25);
            ctx.fillStyle = '#334155';
            ctx.fillRect(bx + 2.35, -6.62, 1.1, 0.42);
        }
    }

    // -----------------------------------------------------------------
    // G. 外金属立柱、6 道分格隔板框、安全黄边角警示与轻度磨损
    // -----------------------------------------------------------------
    // 外框包边（浅灰白哑光涂装）
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.65;
    traceRoundRect(ctx, -hw + 0.4, -hh + 0.4, hw * 2 - 0.8, hh * 2 - 0.8, 1.1);
    ctx.stroke();
    ctx.strokeStyle = '#d3dce6';
    ctx.lineWidth = 0.95;
    traceRoundRect(ctx, -hw + 0.4, -hh + 0.4, hw * 2 - 0.8, hh * 2 - 0.8, 1.1);
    ctx.stroke();

    // 6 道垂直分格金属隔板立筋（分隔 5 个清晰格位）
    const dividerXs = [-39.0, -23.4, -7.8, 7.8, 23.4, 39.0];
    for (let i = 0; i < dividerXs.length; i++) {
        const dx = dividerXs[i];
        const isEnd = (i === 0 || i === dividerXs.length - 1);
        const dw = isEnd ? 1.55 : 1.1;
        ctx.fillStyle = isEnd ? '#cfd8e3' : '#b4c0cd';
        ctx.fillRect(dx - dw * 0.5, -hh + 0.5, dw, hh * 2 - 1.0);
        ctx.strokeStyle = '#24303e';
        ctx.lineWidth = 0.28;
        ctx.strokeRect(dx - dw * 0.5, -hh + 0.5, dw, hh * 2 - 1.0);
        // 立柱南北端螺栓头
        ctx.fillStyle = '#475569';
        ctx.beginPath();
        ctx.arc(dx, -hh + 1.25, 0.25, 0, TWO_PI);
        ctx.arc(dx, hh - 1.25, 0.25, 0, TWO_PI);
        ctx.fill();
    }

    // 左右两端南角安全黄/黑短防撞警示角贴（对齐停机坪 GSE 语汇）
    [-hw + 0.8, hw - 2.3].forEach((cx0) => {
        ctx.fillStyle = '#eab308';
        ctx.fillRect(cx0, hh - 1.35, 1.5, 0.95);
        ctx.fillStyle = '#18181b';
        ctx.fillRect(cx0 + 0.55, hh - 1.35, 0.45, 0.95);
    });

    // 氧气面罩挂钩（格位 1 右隔板 & 格位 4 左隔板）与面罩本体（波纹软管在动态层绘极微飘动）
    const drawMaskCup = (mx, my) => {
        // 挂钩金属片
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(mx - 0.35, my - 1.2, 0.7, 0.9);
        // MBU 航空氧气面罩主体（深灰橡胶杯 + 浅灰调压壳 + 金属卡扣）
        ctx.fillStyle = '#1f2937';
        ctx.beginPath();
        ctx.ellipse(mx, my, 1.15, 1.35, 0, 0, TWO_PI);
        ctx.fill();
        ctx.strokeStyle = '#090d12';
        ctx.lineWidth = 0.28;
        ctx.stroke();
        ctx.fillStyle = '#64748b';
        ctx.beginPath();
        ctx.arc(mx, my + 0.25, 0.55, 0, TWO_PI);
        ctx.fill();
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(mx - 1.25, my - 0.35, 0.35, 0.7);
        ctx.fillRect(mx + 0.9, my - 0.35, 0.35, 0.7);
    };
    drawMaskCup(-25.1, -0.45);
    drawMaskCup(9.55, -0.35);

    // 架体边角轻度漆面磨损（克制，露出底灰钢边）
    ctx.fillStyle = 'rgba(51, 65, 85, 0.38)';
    ctx.fillRect(-hw + 0.4, hh - 2.6, 0.65, 1.1);
    ctx.fillRect(hw - 1.05, -hh + 0.7, 0.65, 1.2);
    ctx.fillRect(-7.9, hh - 1.6, 0.75, 0.7);
    ctx.fillRect(23.1, hh - 1.4, 0.65, 0.6);
    ctx.fillStyle = 'rgba(248, 250, 252, 0.36)';
    ctx.fillRect(-23.6, hh - 1.5, 0.5, 0.55);
    ctx.fillRect(7.6, -hh + 0.9, 0.5, 0.55);
}

// 动态层：基本静态；仅 2 根挂钩氧气面罩波纹软管与极微衣角随通道气流做几乎不可察觉的微摆（幅度 <= 0.18px）
function drawFlightGearRackDynamic(ctx, t) {
    const drawO2CorrugatedHose = (mx, my, phase, dir) => {
        const sway = Math.sin(t * 0.68 + phase) * 0.16;
        const x0 = mx;
        const y0 = my + 1.15;
        const x1 = mx + dir * 0.85 + sway * 0.5;
        const y1 = my + 3.05;
        const x2 = mx + dir * 0.35 + sway;
        const y2 = my + 4.95;

        // 软管外暗皮
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.05;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(x1, y1, x2, y2);
        ctx.stroke();

        // 波纹节段质感（深灰绿细短点划）
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 0.62;
        ctx.setLineDash([0.55, 0.45]);
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(x1, y1, x2, y2);
        ctx.stroke();
        ctx.setLineDash([]);

        // 软管末端金属快插接头
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath();
        ctx.arc(x2, y2, 0.36, 0, TWO_PI);
        ctx.fill();
    };

    drawO2CorrugatedHose(-25.1, -0.45, 0.4, 1);
    drawO2CorrugatedHose(9.55, -0.35, 2.3, -1);

    // 极微弱飞行服衣摆阴影呼吸微动（幅度 <= 0.12px，几乎静止，绝不飘成旗子）
    const hemShift = Math.sin(t * 0.55 + 1.4) * 0.12;
    ctx.strokeStyle = 'rgba(22, 31, 25, 0.22)';
    ctx.lineWidth = 0.35;
    ctx.beginPath();
    ctx.moveTo(-33.4 + hemShift, 4.75);
    ctx.lineTo(-29.0 + hemShift, 4.75);
    ctx.moveTo(13.4 - hemShift, 4.75);
    ctx.lineTo(17.8 - hemShift, 4.75);
    ctx.stroke();
}

export function getEastCorridorFlightGearRackProp(opts = {}) {
    const cx = opts.cx ?? EAST_FLIGHT_GEAR_RACK_SPEC.cx;
    const cy = opts.cy ?? EAST_FLIGHT_GEAR_RACK_SPEC.cy;
    const { boxLeft, boxTop, boxW, boxH } = EAST_FLIGHT_GEAR_RACK_SPEC;
    const cacheKey = `__l8CorridorFlightGearRackStatic_v1_${cx.toFixed(1)}_${cy.toFixed(1)}`;
    const worldX = cx + boxLeft;
    const worldY = cy + boxTop;

    return {
        type: 'east_corridor_flight_gear_rack',
        cx,
        cy,
        x: worldX,
        y: worldY,
        w: boxW,
        h: boxH,
        label: 'FLIGHT GEAR RACK',
        displayName: '飞行装具架',
        noCollision: true,
        hideLabel: true,
        draw: (ctx) => {
            if (!isEastPropVisible(worldX, worldY, boxW, boxH)) return;
            if (!window[cacheKey]) {
                const SS = 3;
                const hi = document.createElement('canvas');
                hi.width = Math.ceil(boxW * SS);
                hi.height = Math.ceil(boxH * SS);
                const hctx = hi.getContext('2d');
                hctx.save();
                hctx.scale(SS, SS);
                hctx.translate(-boxLeft, -boxTop);
                drawFlightGearRackStatic(hctx);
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
            drawFlightGearRackDynamic(ctx, t);
            ctx.restore();
        },
    };
}
