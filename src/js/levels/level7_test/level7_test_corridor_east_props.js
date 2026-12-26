// =========================================================================
// Level 8 东侧房间 · 停机坪水平通道东段整备区正式道具（返修 V2）
//   1. 氮气充填车 (Nitrogen Servicing Cart)：等比放大 1.20× → 36.0×19.2px 主车体，
//      低调整洁哑光白钢管车架 + 4 只深绿/深灰高压气瓶 + 减压双表 + 盘管充气接头，紧贴南划线内侧不重合
//   2. 头盔架 (Helmet Rack)：35.0×17.5px 独立哑光白金属头盔架，3 顶大尺寸错色头盔（白/灰/橄榄）一字排开，
//      盔体、深色面罩、眉罩、侧扣与通讯线清晰可辨，紧贴北划线内侧不重合
//   3. 飞行服架 (Flight Suit Rack)：52.0×21.5px 独立哑光白金属挂衣与鞋搁架（与头盔架留 6px 明确间距），
//      3 套大尺寸橄榄绿/灰绿连体飞行服（躯干/双袖/分叉裤腿/拉链/胸腿口袋清晰可辨）+ 下层 3 双大号成对飞行靴
// 架构（严格沿用现有 L8 道具体系）：
//   - 静态主体 3× 超采样一次烘焙至 2× 逻辑离屏缓存（绘制时 5 参数 1:1 映射，细节锐利）
//   - 动态层保留全部运转/微气流动态（氮气车双表针微抖+状态灯错峰微闪；装具架极微弱衣摆与通讯线微摆）
//   - 全链路 shadowBlur = 0（预烘焙径向光晕贴图），纯视觉无碰撞（noCollision: true）
// =========================================================================

const TWO_PI = Math.PI * 2;

// 预烘焙径向微光贴图（零 shadowBlur，克制收敛）
function getEastPropGlowSprite(key, innerRgba, midRgba, outerRgba) {
    if (!window.__l8CorridorEastPropGlowV2) window.__l8CorridorEastPropGlowV2 = {};
    if (window.__l8CorridorEastPropGlowV2[key]) return window.__l8CorridorEastPropGlowV2[key];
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
    window.__l8CorridorEastPropGlowV2[key] = c;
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
// 1. 氮气充填车 (Nitrogen Servicing Cart) — 整体等比放大 1.20×，哑光白车架
//    原主车体 30×16px → 放大 1.20× 后 36.0×19.2px，看齐 GPU (46×21) 与液压车 (40×17.5)
//    停放：东段居中贴南墙 (cx=2440.5, cy=1208.25)，
//          南后轮最外沿 y=1219.23 严格位于南划线内沿 (1219.75) 内侧，贴线不重合
// =========================================================================
const N2_SCALE = 1.20;

export const EAST_NITROGEN_CART_SPEC = {
    cx: 2440.5,
    cy: 1208.25,
    scale: N2_SCALE,
    bodyW: 30.0 * N2_SCALE, // 36.0px
    bodyH: 16.0 * N2_SCALE, // 19.2px
    // 局部坐标系（已含 1.20× 放大后的世界偏移）
    boxLeft: -27,
    boxTop: -14,
    boxW: 54,
    boxH: 28,
};

function drawNitrogenCartStatic(ctx) {
    ctx.save();
    ctx.scale(N2_SCALE, N2_SCALE);

    const hw = 15.0; // 基准半长 15px (×1.20 = 18.0px，全长 36.0px)
    const hh = 8.0;  // 基准半宽 8px  (×1.20 = 9.6px，全宽 19.2px)

    // -----------------------------------------------------------------
    // A. 紧凑落地暗影（南沿收紧不越过通道下划线）
    // -----------------------------------------------------------------
    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 10, 0.28)';
    traceRoundRect(ctx, -hw + 1.0, -hh + 0.85, hw * 2 + 1.2, hh * 2 + 0.25, 2.2);
    ctx.fill();
    ctx.fillStyle = 'rgba(2, 6, 10, 0.42)';
    traceRoundRect(ctx, -hw + 0.4, -hh + 0.45, hw * 2 + 0.5, hh * 2 + 0.15, 1.9);
    ctx.fill();
    ctx.restore();

    // -----------------------------------------------------------------
    // B. 防静电接地线（西南车架角向西微弯，严格留在通道南线以内）
    // -----------------------------------------------------------------
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(2, 6, 10, 0.36)';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(-12.4, hh - 1.3);
    ctx.bezierCurveTo(-14.6, hh + 0.1, -17.0, hh - 1.0, -18.0, hh - 0.15);
    ctx.stroke();

    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 0.78;
    ctx.beginPath();
    ctx.moveTo(-12.4, hh - 1.5);
    ctx.bezierCurveTo(-14.6, hh - 0.1, -17.0, hh - 1.2, -18.0, hh - 0.35);
    ctx.stroke();

    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 0.32;
    ctx.beginPath();
    ctx.moveTo(-12.4, hh - 1.55);
    ctx.bezierCurveTo(-14.6, hh - 0.18, -17.0, hh - 1.28, -18.0, hh - 0.42);
    ctx.stroke();

    // 黄铜接地鳄鱼夹
    ctx.fillStyle = '#eab308';
    ctx.fillRect(-19.0, hh - 0.85, 1.3, 0.9);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(-19.8, hh - 0.7, 0.9, 0.62);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.25;
    ctx.strokeRect(-19.8, hh - 0.7, 0.9, 0.62);
    ctx.restore();

    // -----------------------------------------------------------------
    // C. 四轮底盘（前万向小轮 + 后充气大轮，带轮胎灰质感）
    // -----------------------------------------------------------------
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(-10.2, -hh - 0.5);
    ctx.lineTo(-10.2, hh + 0.5);
    ctx.moveTo(10.0, -hh - 0.75);
    ctx.lineTo(10.0, hh + 0.75);
    ctx.stroke();

    // 西侧前万向小轮
    [-hh - 0.65, hh - 0.75].forEach((wy) => {
        ctx.fillStyle = '#252b33';
        traceRoundRect(ctx, -12.0, wy, 3.6, 1.45, 0.45);
        ctx.fill();
        ctx.strokeStyle = '#0c1016';
        ctx.lineWidth = 0.28;
        ctx.stroke();
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(-10.6, wy + 0.3, 0.9, 0.85);
    });

    // 东侧后大轮（带微灰胎纹 + 轮毂压盖，南沿紧收不压线）
    [-hh - 1.0, hh - 0.9].forEach((wy) => {
        ctx.fillStyle = '#242a32';
        traceRoundRect(ctx, 7.2, wy, 5.6, 1.9, 0.55);
        ctx.fill();
        ctx.strokeStyle = '#0c1016';
        ctx.lineWidth = 0.3;
        ctx.stroke();
        ctx.strokeStyle = '#4a5460';
        ctx.lineWidth = 0.34;
        for (let tx = 8.1; tx <= 11.9; tx += 1.25) {
            ctx.beginPath();
            ctx.moveTo(tx, wy + 0.2);
            ctx.lineTo(tx, wy + 1.7);
            ctx.stroke();
        }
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
    // D. 东侧车尾推行把手（哑光白钢管 U 形推把 + 黑色防滑胶套）
    // -----------------------------------------------------------------
    ctx.save();
    ctx.strokeStyle = 'rgba(2, 6, 10, 0.32)';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(hw - 0.2, -5.0);
    ctx.lineTo(hw + 3.8, -4.5);
    ctx.lineTo(hw + 3.8, 5.2);
    ctx.lineTo(hw - 0.2, 5.6);
    ctx.stroke();

    ctx.strokeStyle = '#24303e';
    ctx.lineWidth = 1.75;
    ctx.beginPath();
    ctx.moveTo(hw - 0.4, -5.2);
    ctx.lineTo(hw + 3.4, -4.8);
    ctx.lineTo(hw + 3.4, 4.8);
    ctx.lineTo(hw - 0.4, 5.2);
    ctx.stroke();

    // 哑光白漆面推把管身
    ctx.strokeStyle = '#e7ecef';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(hw - 0.4, -5.2);
    ctx.lineTo(hw + 3.4, -4.8);
    ctx.lineTo(hw + 3.4, 4.8);
    ctx.lineTo(hw - 0.4, 5.2);
    ctx.stroke();

    // 推把横握黑色防滑胶套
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
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.moveTo(hw, -2.5);
    ctx.lineTo(hw + 2.6, -4.6);
    ctx.moveTo(hw, 2.5);
    ctx.lineTo(hw + 2.6, 4.6);
    ctx.stroke();
    ctx.restore();

    // -----------------------------------------------------------------
    // E. 焊接钢管车架与托槽底板（略低调的哑光白漆面，高明度不刺眼）
    // -----------------------------------------------------------------
    // 瓶槽内部浅灰底托（衬托深绿高压气瓶，不发黑灰）
    const deckGrad = ctx.createLinearGradient(0, -hh, 0, hh);
    deckGrad.addColorStop(0, '#cfd7df');
    deckGrad.addColorStop(0.55, '#b6c0ca');
    deckGrad.addColorStop(1, '#9ba6b2');
    ctx.fillStyle = deckGrad;
    traceRoundRect(ctx, -hw, -hh, hw * 2, hh * 2, 1.6);
    ctx.fill();

    // 瓶槽凹槽微暗影
    ctx.fillStyle = 'rgba(22, 30, 40, 0.26)';
    ctx.fillRect(-12.4, -2.2, 24.8, 8.7);

    // 四周焊接钢管主边框（低调哑光白）
    const frameGrad = ctx.createLinearGradient(-hw, -hh, hw, hh);
    frameGrad.addColorStop(0, '#f0f3f5');
    frameGrad.addColorStop(0.52, '#e2e7ec');
    frameGrad.addColorStop(1, '#cdd5de');
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2.4;
    traceRoundRect(ctx, -hw + 0.55, -hh + 0.55, hw * 2 - 1.1, hh * 2 - 1.1, 1.4);
    ctx.stroke();
    ctx.strokeStyle = frameGrad;
    ctx.lineWidth = 1.65;
    traceRoundRect(ctx, -hw + 0.55, -hh + 0.55, hw * 2 - 1.1, hh * 2 - 1.1, 1.4);
    ctx.stroke();

    // 管壁受光高光边线
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.62)';
    ctx.lineWidth = 0.35;
    traceRoundRect(ctx, -hw + 0.45, -hh + 0.45, hw * 2 - 0.9, hh * 2 - 0.9, 1.3);
    ctx.stroke();

    // 四角焊接加强板与铆钉
    const corners = [
        [-hw + 1.2, -hh + 1.2],
        [hw - 2.6, -hh + 1.2],
        [-hw + 1.2, hh - 2.6],
        [hw - 2.6, hh - 2.6],
    ];
    for (const [cx0, cy0] of corners) {
        ctx.fillStyle = '#dde3e9';
        ctx.fillRect(cx0, cy0, 1.4, 1.4);
        ctx.fillStyle = '#475569';
        ctx.beginPath();
        ctx.arc(cx0 + 0.7, cy0 + 0.7, 0.28, 0, TWO_PI);
        ctx.fill();
    }

    // 南沿安全黄/黑警示条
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
    // F. 四只并排高压氮气瓶（保持正确深绿/深灰瓶体颜色 + 色环 + 瓶阀保护帽 + 小色块标签）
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

        ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
        traceRoundRect(ctx, bx0 + 0.35, -1.7, bw, 8.2, 1.8);
        ctx.fill();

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

        // 肩部识别色环
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(bx0 + 0.25, -0.85, bw - 0.5, 0.8);
        ctx.fillStyle = b.band;
        ctx.fillRect(bx0 + 0.2, -0.05, bw - 0.4, 0.65);

        // 柱面受光高光筋
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.26)';
        ctx.lineWidth = 0.45;
        ctx.beginPath();
        ctx.moveTo(b.bx - 0.9, -1.1);
        ctx.lineTo(b.bx - 0.9, 5.5);
        ctx.stroke();

        // 瓶身小色块标签（无文字）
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

        // 瓶口保护帽 + 内部黄铜瓶阀与手轮
        ctx.fillStyle = '#64748b';
        traceRoundRect(ctx, b.bx - 1.25, -3.25, 2.5, 1.45, 0.55);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 0.32;
        ctx.stroke();
        ctx.fillStyle = '#ca8a04';
        ctx.fillRect(b.bx - 0.55, -2.95, 1.1, 0.95);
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
    // G. 哑光白固定钢抱箍（上下两道）与防倾倒安全链条
    // -----------------------------------------------------------------
    [1.35, 4.75].forEach((sy) => {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
        ctx.fillRect(-12.6, sy + 0.25, 25.2, 0.95);

        const strapGrad = ctx.createLinearGradient(0, sy - 0.4, 0, sy + 0.5);
        strapGrad.addColorStop(0, '#eef2f5');
        strapGrad.addColorStop(0.55, '#d5dde5');
        strapGrad.addColorStop(1, '#aeb8c4');
        ctx.fillStyle = strapGrad;
        ctx.fillRect(-12.6, sy - 0.42, 25.2, 0.85);
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 0.24;
        ctx.strokeRect(-12.6, sy - 0.42, 25.2, 0.85);

        [-12.1, -6.2, 0.0, 6.2, 12.1].forEach((bx) => {
            ctx.fillStyle = '#334155';
            ctx.fillRect(bx - 0.45, sy - 0.58, 0.9, 1.16);
            ctx.fillStyle = '#f1f5f9';
            ctx.beginPath();
            ctx.arc(bx, sy, 0.22, 0, TWO_PI);
            ctx.fill();
        });
    });

    // 安全链条
    ctx.save();
    for (let i = 0; i < 15; i++) {
        const u = i / 14;
        const lx = -12.0 + u * 24.0;
        const sag = Math.sin(u * Math.PI) * 0.65;
        const ly = 5.65 + sag;
        ctx.strokeStyle = (i % 2 === 0) ? '#dce3ea' : '#a8b4c0';
        ctx.lineWidth = 0.34;
        ctx.beginPath();
        ctx.ellipse(lx, ly, 0.72, 0.42, (i % 2 === 0) ? 0.2 : -0.2, 0, TWO_PI);
        ctx.stroke();
    }
    ctx.restore();

    // -----------------------------------------------------------------
    // H. 北侧操作减压仪表总成（哑光白防护罩板 + 汇流管 + 减压器 + 双表 + 旋钮 + 安全阀 + N2 铭牌）
    // -----------------------------------------------------------------
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 0.55;
    for (const b of bottles) {
        ctx.beginPath();
        ctx.moveTo(b.bx, -3.25);
        ctx.quadraticCurveTo(b.bx, -4.15, b.bx * 0.65, -4.2);
        ctx.stroke();
    }
    ctx.fillStyle = '#b45309';
    ctx.fillRect(-9.6, -4.5, 19.2, 0.75);
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 0.22;
    ctx.beginPath();
    ctx.moveTo(-9.4, -4.25);
    ctx.lineTo(9.4, -4.25);
    ctx.stroke();

    // 哑光白防护仪表罩板
    const panelGrad = ctx.createLinearGradient(0, -hh + 0.9, 0, -3.4);
    panelGrad.addColorStop(0, '#eef1f4');
    panelGrad.addColorStop(1, '#d3dce4');
    ctx.fillStyle = panelGrad;
    traceRoundRect(ctx, -11.6, -hh + 1.0, 23.2, 3.65, 0.7);
    ctx.fill();
    ctx.strokeStyle = '#24303e';
    ctx.lineWidth = 0.42;
    ctx.stroke();

    // 深色内嵌仪表盘面
    ctx.fillStyle = '#141e2a';
    traceRoundRect(ctx, -10.8, -hh + 1.45, 21.6, 2.75, 0.45);
    ctx.fill();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 0.25;
    ctx.stroke();

    // 中央减压器与黑色 T 形调压旋钮
    ctx.fillStyle = '#ca8a04';
    traceRoundRect(ctx, -1.6, -hh + 1.75, 3.2, 2.1, 0.4);
    ctx.fill();
    ctx.strokeStyle = '#422006';
    ctx.lineWidth = 0.28;
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0, -hh + 2.8, 1.05, 0, TWO_PI);
    ctx.fill();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 0.26;
    ctx.stroke();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 0.34;
    ctx.beginPath();
    ctx.moveTo(-0.7, -hh + 2.8);
    ctx.lineTo(0.7, -hh + 2.8);
    ctx.moveTo(0, -hh + 2.1);
    ctx.lineTo(0, -hh + 3.5);
    ctx.stroke();

    // 高/低压双压力表底盘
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

        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 0.35;
        ctx.beginPath();
        ctx.arc(gx, gy, r - 0.28, -0.5, 0.65);
        ctx.stroke();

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

    // 安全泄压阀
    ctx.fillStyle = '#eab308';
    ctx.fillRect(7.45, -hh + 2.0, 1.15, 1.55);
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(8.02, -hh + 2.35, 0.48, 0, TWO_PI);
    ctx.fill();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.22;
    ctx.stroke();

    // 放气小阀与状态灯座
    ctx.fillStyle = '#eab308';
    ctx.fillRect(-8.8, -hh + 2.1, 1.4, 0.65);
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-8.1, -hh + 3.45, 0.52, 0, TWO_PI);
    ctx.fill();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 0.22;
    ctx.stroke();

    // 极简 N2 铭牌
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(9.2, -hh + 1.85, 2.6, 1.9);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 0.24;
    ctx.strokeRect(9.2, -hh + 1.85, 2.6, 1.9);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 1.45px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N2', 10.5, -hh + 2.82);

    // -----------------------------------------------------------------
    // I. 西侧软管挂钩 + 盘绕高压充气软管 + 带迷你压力表充气接头
    // -----------------------------------------------------------------
    ctx.fillStyle = '#d97706';
    traceRoundRect(ctx, -hw - 1.9, -4.4, 2.1, 8.8, 0.55);
    ctx.fill();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.32;
    ctx.stroke();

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

    // 末端带表充气接头
    ctx.save();
    ctx.translate(-hw - 2.6, 4.4);
    ctx.rotate(-0.35);
    ctx.fillStyle = '#334155';
    ctx.fillRect(-1.4, -0.5, 2.4, 1.0);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(-2.1, -0.38, 0.85, 0.76);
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
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-2.6, -0.25, 0.55, 0.5);
    ctx.restore();

    // -----------------------------------------------------------------
    // J. 哑光白车架使用质感（边角轻掉漆露底灰 + 面板边微油污）
    // -----------------------------------------------------------------
    ctx.fillStyle = 'rgba(71, 85, 105, 0.42)';
    ctx.fillRect(-hw + 0.5, -hh + 0.4, 1.5, 0.55);
    ctx.fillRect(hw - 2.0, hh - 0.9, 1.4, 0.5);
    ctx.fillRect(hw - 1.8, -hh + 0.5, 1.1, 0.45);
    ctx.fillStyle = 'rgba(38, 28, 16, 0.16)';
    ctx.beginPath();
    ctx.ellipse(-2.6, -hh + 1.35, 1.8, 0.65, 0.1, 0, TWO_PI);
    ctx.fill();

    ctx.restore();
}

function drawNitrogenCartDynamic(ctx, t) {
    ctx.save();
    ctx.scale(N2_SCALE, N2_SCALE);

    const hh = 8.0;
    const gy = -hh + 2.82;

    // 1. 高压表与低压表指针极轻微抖动（节奏与 GPU / HPU 错开）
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

    // 2. 状态指示灯错峰缓脉动（零 shadowBlur）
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

    ctx.restore();
}

export function getEastCorridorNitrogenCartProp(opts = {}) {
    const cx = opts.cx ?? EAST_NITROGEN_CART_SPEC.cx;
    const cy = opts.cy ?? EAST_NITROGEN_CART_SPEC.cy;
    const { boxLeft, boxTop, boxW, boxH } = EAST_NITROGEN_CART_SPEC;
    const cacheKey = `__l8CorridorNitrogenCartStatic_v2_${cx.toFixed(1)}_${cy.toFixed(1)}`;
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
// 2. 独立头盔架 (Helmet Rack) — 与飞行服架明确拆分、大尺寸高辨识、哑光白架体
//    尺寸：35.0×17.5px，贴北划线内侧 (cx=2411.5, cy=1145.5 → x=2394.0..2429.0, y=1136.75..1154.25)
//    顶沿 y=1136.75 严格位于北划线内沿 (1136.25) 内侧，西沿距中门东沿(2383.0) 留空 11.0px
//    内容：3 顶大号航空飞行头盔（哑光白 / 航空灰 / 橄榄绿）成排置放，大块圆盔体与深色护目面罩一眼可辨，
//          删去看不清的小名牌与碎挂件，保留清晰的面罩反光、眉罩、侧卡扣与垂落通讯线
// =========================================================================
export const EAST_HELMET_RACK_SPEC = {
    cx: 2411.5,
    cy: 1145.5,
    bodyW: 35.0,
    bodyH: 17.5,
    boxLeft: -20,
    boxTop: -10,
    boxW: 40,
    boxH: 22,
};

const HELMET_SLOTS = [
    {
        hx: -10.8,
        shellHi: '#f8fafc',
        shellMid: '#e6ecf1',
        shellShade: '#b8c3ce',
        visor: '#0d1520',
        brow: '#1f2937',
        stripe: null,
        ang: -0.06,
        cordDir: 1,
    },
    {
        hx: 0.0,
        shellHi: '#bcc6d0',
        shellMid: '#8a96a3',
        shellShade: '#566270',
        visor: '#14171d',
        brow: '#1e252e',
        stripe: '#eab308',
        ang: 0.05,
        cordDir: -1,
    },
    {
        hx: 10.8,
        shellHi: '#748567',
        shellMid: '#526247',
        shellShade: '#34402d',
        visor: '#0a1018',
        brow: '#1b2419',
        stripe: null,
        ang: -0.04,
        cordDir: 1,
    },
];

function drawHelmetRackStatic(ctx) {
    const hw = 17.5;  // 全长 35.0px
    const hh = 8.75;  // 全宽 17.5px

    // A. 南沿短落影（北沿绝不探出上划线）
    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 10, 0.30)';
    traceRoundRect(ctx, -hw + 0.6, -hh + 1.2, hw * 2 + 0.8, hh * 2 + 1.1, 1.5);
    ctx.fill();
    ctx.fillStyle = 'rgba(2, 6, 10, 0.44)';
    traceRoundRect(ctx, -hw + 0.25, -hh + 0.6, hw * 2 + 0.3, hh * 2 + 0.45, 1.2);
    ctx.fill();
    ctx.restore();

    // B. 哑光白金属头盔架柜体与防滑搁板
    const bodyGrad = ctx.createLinearGradient(0, -hh, 0, hh);
    bodyGrad.addColorStop(0.0, '#eff2f5');
    bodyGrad.addColorStop(0.6, '#dfe5eb');
    bodyGrad.addColorStop(1.0, '#c8d1da');
    ctx.fillStyle = bodyGrad;
    traceRoundRect(ctx, -hw, -hh, hw * 2, hh * 2, 1.3);
    ctx.fill();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.95;
    ctx.stroke();

    // 内部柔和灰钢凹槽台面（衬托白/灰/橄榄三色头盔）
    ctx.fillStyle = '#475569';
    traceRoundRect(ctx, -hw + 1.4, -hh + 1.3, hw * 2 - 2.8, hh * 2 - 3.9, 0.8);
    ctx.fill();
    ctx.strokeStyle = '#24303e';
    ctx.lineWidth = 0.45;
    ctx.stroke();

    // 南侧哑光白前挡唇板（带两侧短安全黄角贴）
    ctx.fillStyle = '#e4e9ee';
    ctx.fillRect(-hw + 1.0, hh - 2.4, hw * 2 - 2.0, 1.85);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 0.35;
    ctx.strokeRect(-hw + 1.0, hh - 2.4, hw * 2 - 2.0, 1.85);

    [-hw + 0.9, hw - 2.6].forEach((cx0) => {
        ctx.fillStyle = '#eab308';
        ctx.fillRect(cx0, hh - 2.2, 1.7, 1.45);
        ctx.fillStyle = '#18181b';
        ctx.fillRect(cx0 + 0.65, hh - 2.2, 0.45, 1.45);
    });

    // 两道哑光白分格立筋（将架体清晰分为 3 个宽裕头盔位）
    [-5.4, 5.4].forEach((dx) => {
        ctx.fillStyle = '#dce3ea';
        ctx.fillRect(dx - 0.55, -hh + 1.0, 1.1, hh * 2 - 3.3);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 0.32;
        ctx.strokeRect(dx - 0.55, -hh + 1.0, 1.1, hh * 2 - 3.3);
    });

    // C. 三顶大尺寸飞行头盔（单顶约 8.8×7.6px，盔体与大面罩一眼辨认）
    for (const h of HELMET_SLOTS) {
        ctx.save();
        ctx.translate(h.hx, -1.1);
        ctx.rotate(h.ang);

        // 黑色泡棉环形盔托
        ctx.fillStyle = '#1e2733';
        ctx.beginPath();
        ctx.ellipse(0, 0.55, 4.45, 3.85, 0, 0, TWO_PI);
        ctx.fill();

        // 圆盔体主体（球面立体渐变）
        const shellGrad = ctx.createRadialGradient(-1.3, -1.4, 0.5, 0, 0, 4.6);
        shellGrad.addColorStop(0.0, h.shellHi);
        shellGrad.addColorStop(0.42, h.shellMid);
        shellGrad.addColorStop(0.86, h.shellShade);
        shellGrad.addColorStop(1.0, '#18202a');
        ctx.fillStyle = shellGrad;
        ctx.beginPath();
        ctx.ellipse(0, -0.1, 4.25, 3.65, 0, 0, TWO_PI);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 0.52;
        ctx.stroke();

        // 可选中轴警示带
        if (h.stripe) {
            ctx.fillStyle = h.stripe;
            ctx.fillRect(-0.65, -3.55, 1.3, 3.3);
        }

        // 朝南宽大深色护目面罩（核心辨识特征）
        ctx.fillStyle = h.visor;
        ctx.beginPath();
        ctx.ellipse(0, 1.45, 3.35, 1.95, 0, 0, Math.PI);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 0.35;
        ctx.stroke();

        // 面罩醒目玻璃弧面高光（强化护目镜反光感）
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.58)';
        ctx.lineWidth = 0.52;
        ctx.beginPath();
        ctx.arc(0, 1.15, 2.55, 0.28, 1.28);
        ctx.stroke();

        // 额部护目镜滑轨遮罩盖
        ctx.fillStyle = h.brow;
        traceRoundRect(ctx, -2.55, -0.35, 5.1, 1.65, 0.55);
        ctx.fill();
        ctx.strokeStyle = '#0b1118';
        ctx.lineWidth = 0.32;
        ctx.stroke();
        // 滑轨顶推钮
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(-0.55, 0.15, 1.1, 0.65);

        // 左右两侧氧气面罩金属卡扣
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(-4.5, 0.55, 0.85, 1.35);
        ctx.fillRect(3.65, 0.55, 0.85, 1.35);
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 0.28;
        ctx.strokeRect(-4.5, 0.55, 0.85, 1.35);
        ctx.strokeRect(3.65, 0.55, 0.85, 1.35);

        ctx.restore();
    }

    // D. 哑光白架体使用痕迹（边角微掉漆露底灰 + 搁板前沿浅手痕）
    ctx.fillStyle = 'rgba(71, 85, 105, 0.40)';
    ctx.fillRect(-hw + 0.5, -hh + 0.4, 1.6, 0.55);
    ctx.fillRect(hw - 2.1, -hh + 0.4, 1.5, 0.55);
    ctx.fillRect(-5.9, hh - 2.4, 1.1, 0.5);
    ctx.fillStyle = 'rgba(38, 30, 20, 0.12)';
    ctx.beginPath();
    ctx.ellipse(2.2, hh - 1.4, 2.5, 0.65, 0, 0, TWO_PI);
    ctx.fill();
}

// 动态层：保持极微弱通讯线气流微摆（幅度 <= 0.14px，几乎静止）
function drawHelmetRackDynamic(ctx, t) {
    for (let i = 0; i < HELMET_SLOTS.length; i++) {
        const h = HELMET_SLOTS[i];
        const sway = Math.sin(t * 0.62 + i * 1.7) * 0.14;
        const x0 = h.hx + h.cordDir * 3.1;
        const y0 = 1.6;
        const x1 = h.hx + h.cordDir * 4.3 + sway * 0.5;
        const y1 = 4.2;
        const x2 = h.hx + h.cordDir * 3.2 + sway;
        const y2 = 6.9;

        ctx.strokeStyle = '#111827';
        ctx.lineWidth = 0.82;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(x1, y1, x2, y2);
        ctx.stroke();

        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 0.25;
        ctx.stroke();

        // 通讯插头金属端头
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(x2 - 0.35, y2 - 0.25, 0.7, 0.72);
    }
}

export function getEastCorridorHelmetRackProp(opts = {}) {
    const cx = opts.cx ?? EAST_HELMET_RACK_SPEC.cx;
    const cy = opts.cy ?? EAST_HELMET_RACK_SPEC.cy;
    const { boxLeft, boxTop, boxW, boxH } = EAST_HELMET_RACK_SPEC;
    const cacheKey = `__l8CorridorHelmetRackStatic_v2_${cx.toFixed(1)}_${cy.toFixed(1)}`;
    const worldX = cx + boxLeft;
    const worldY = cy + boxTop;

    return {
        type: 'east_corridor_helmet_rack',
        cx,
        cy,
        x: worldX,
        y: worldY,
        w: boxW,
        h: boxH,
        label: 'FLIGHT HELMET RACK',
        displayName: '头盔架',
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
                drawHelmetRackStatic(hctx);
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
            drawHelmetRackDynamic(ctx, t);
            ctx.restore();
        },
    };
}

// =========================================================================
// 3. 独立飞行服架 (Flight Suit & Boot Rack) — 大尺寸高辨识、哑光白金属架体
//    尺寸：52.0×21.5px，贴北划线内侧 (cx=2461.0, cy=1147.5 → x=2435.0..2487.0, y=1136.75..1158.25)
//    与西侧头盔架 (2394.0..2429.0) 留 6.0px 明确间距；东沿距入口门西沿 (2498.0) 留空 11.0px
//    内容：3 套大尺寸橄榄绿/灰绿连体飞行服（躯干、双袖、分叉裤腿、中央拉链、胸袋与腿袋清晰醒目）+
//          下层搁板 3 双大号成对飞行靴；删去细小名牌与冗余挂件，屏上清晰直观
// =========================================================================
export const EAST_FLIGHT_SUIT_RACK_SPEC = {
    cx: 2461.0,
    cy: 1147.5,
    bodyW: 52.0,
    bodyH: 21.5,
    boxLeft: -29,
    boxTop: -12,
    boxW: 58,
    boxH: 28,
};

const SUIT_SLOTS = [
    {
        sx: -16.0,
        suitHi: '#748a6b',
        suitMain: '#586d4f',
        suitDark: '#3d4f37',
        tilt: -0.035,
        sleeveL: -6.5,
        sleeveR: 6.2,
        patch: '#dc2626',
        bootCol: '#171c22',
        bootHi: '#424c59',
        bootAngL: -0.09,
        bootAngR: 0.07,
    },
    {
        sx: 0.0,
        suitHi: '#64795d',
        suitMain: '#495d42',
        suitDark: '#32422c',
        tilt: 0.028,
        sleeveL: -6.1,
        sleeveR: 6.6,
        patch: '#eab308',
        bootCol: '#261f1b',
        bootHi: '#4d4139',
        bootAngL: -0.04,
        bootAngR: 0.12,
    },
    {
        sx: 16.0,
        suitHi: '#79897a',
        suitMain: '#5e7060',
        suitDark: '#435245',
        tilt: -0.022,
        sleeveL: -6.6,
        sleeveR: 6.1,
        patch: '#2563eb',
        bootCol: '#14191f',
        bootHi: '#3d4754',
        bootAngL: 0.05,
        bootAngR: -0.08,
    },
];

function drawFlightSuitRackStatic(ctx) {
    const hw = 26.0;  // 全长 52.0px
    const hh = 10.75; // 全宽 21.5px

    // A. 架前极克制的鞋印微尘与南沿短落影（北沿严格不越上划线）
    ctx.save();
    const shoePrints = [
        { x: -17.2, y: hh + 1.5, ang: 0.12 },
        { x: -14.3, y: hh + 1.9, ang: -0.08 },
        { x: 1.4,   y: hh + 1.6, ang: -0.15 },
        { x: 15.6,  y: hh + 1.7, ang: 0.14 },
    ];
    for (const sp of shoePrints) {
        ctx.save();
        ctx.translate(sp.x, sp.y);
        ctx.rotate(sp.ang);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.13)';
        ctx.beginPath();
        ctx.ellipse(0, -0.4, 0.95, 1.35, 0, 0, TWO_PI);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(0, 1.1, 0.72, 0.62, 0, 0, TWO_PI);
        ctx.fill();
        ctx.restore();
    }

    ctx.fillStyle = 'rgba(2, 6, 10, 0.30)';
    traceRoundRect(ctx, -hw + 0.7, -hh + 1.3, hw * 2 + 1.0, hh * 2 + 1.1, 1.5);
    ctx.fill();
    ctx.fillStyle = 'rgba(2, 6, 10, 0.44)';
    traceRoundRect(ctx, -hw + 0.3, -hh + 0.65, hw * 2 + 0.4, hh * 2 + 0.45, 1.2);
    ctx.fill();
    ctx.restore();

    // B. 哑光白钢结构衣架外框 + 内背槽 + 下层哑光白透风鞋搁板
    const outerGrad = ctx.createLinearGradient(0, -hh, 0, hh);
    outerGrad.addColorStop(0.0, '#eff2f5');
    outerGrad.addColorStop(0.55, '#dfe5eb');
    outerGrad.addColorStop(1.0, '#c8d1da');
    ctx.fillStyle = outerGrad;
    traceRoundRect(ctx, -hw, -hh, hw * 2, hh * 2, 1.3);
    ctx.fill();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.95;
    ctx.stroke();

    // 内部中暗灰钢背腔（高对比衬托橄榄绿飞行服轮廓）
    ctx.fillStyle = '#334155';
    ctx.fillRect(-hw + 1.5, -hh + 1.4, hw * 2 - 3.0, hh * 2 - 6.8);

    // 下层突出哑光白鞋搁板（y = +4.8 .. +10.2）
    const shelfGrad = ctx.createLinearGradient(0, 4.8, 0, hh - 0.5);
    shelfGrad.addColorStop(0.0, '#d2dae2');
    shelfGrad.addColorStop(0.5, '#e5eaef');
    shelfGrad.addColorStop(1.0, '#eef2f5');
    ctx.fillStyle = shelfGrad;
    ctx.fillRect(-hw + 1.3, 4.8, hw * 2 - 2.6, hh - 5.35);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 0.4;
    ctx.strokeRect(-hw + 1.3, 4.8, hw * 2 - 2.6, hh - 5.35);

    // 顶部不锈钢挂杆（y = -8.6）
    const rodGrad = ctx.createLinearGradient(0, -9.2, 0, -8.0);
    rodGrad.addColorStop(0, '#f8fafc');
    rodGrad.addColorStop(0.5, '#cbd5e1');
    rodGrad.addColorStop(1, '#64748b');
    ctx.fillStyle = rodGrad;
    ctx.fillRect(-hw + 1.4, -9.15, hw * 2 - 2.8, 1.15);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.3;
    ctx.strokeRect(-hw + 1.4, -9.15, hw * 2 - 2.8, 1.15);

    // C. 三套大尺寸连体飞行服（单套约 13.5×14.5px：肩袖、躯干、分叉裤腿、拉链、胸腿口袋一目了然）
    for (const s of SUIT_SLOTS) {
        ctx.save();
        ctx.translate(s.sx, -1.6);
        ctx.rotate(s.tilt);

        // 挂衣落影
        ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
        ctx.beginPath();
        ctx.moveTo(-5.2, -5.6);
        ctx.lineTo(5.6, -5.6);
        ctx.lineTo(s.sleeveR + 0.9, 1.8);
        ctx.lineTo(4.0, 6.9);
        ctx.lineTo(-3.6, 6.9);
        ctx.lineTo(s.sleeveL + 0.2, 1.8);
        ctx.closePath();
        ctx.fill();

        // 粗金属衣架肩臂 + 挂钩
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 0.68;
        ctx.beginPath();
        ctx.moveTo(-5.0, -5.4);
        ctx.lineTo(0, -6.9);
        ctx.lineTo(5.0, -5.4);
        ctx.stroke();

        // 飞行服主体渐变
        const suitGrad = ctx.createLinearGradient(-6.2, -5.8, 6.2, 6.6);
        suitGrad.addColorStop(0.0, s.suitHi);
        suitGrad.addColorStop(0.55, s.suitMain);
        suitGrad.addColorStop(1.0, s.suitDark);
        ctx.fillStyle = suitGrad;

        // 左长袖（与躯干有清晰袖腋分界）
        ctx.beginPath();
        ctx.moveTo(-4.7, -5.6);
        ctx.lineTo(s.sleeveL - 0.75, 1.35);
        ctx.lineTo(s.sleeveL + 1.75, 1.75);
        ctx.lineTo(-2.9, -2.1);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#141e16';
        ctx.lineWidth = 0.48;
        ctx.stroke();

        // 右长袖
        ctx.beginPath();
        ctx.moveTo(4.7, -5.6);
        ctx.lineTo(s.sleeveR + 0.75, 1.35);
        ctx.lineTo(s.sleeveR - 1.75, 1.75);
        ctx.lineTo(2.9, -2.1);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 躯干 + 清晰分叉双裤腿
        ctx.beginPath();
        ctx.moveTo(-4.75, -5.6);
        ctx.lineTo(-1.65, -6.05);
        ctx.lineTo(0, -4.9);
        ctx.lineTo(1.65, -6.05);
        ctx.lineTo(4.75, -5.6);
        ctx.lineTo(4.05, 0.6);
        ctx.lineTo(3.85, 6.65);
        ctx.lineTo(0.75, 6.65);
        ctx.lineTo(0.0, 2.35);
        ctx.lineTo(-0.75, 6.65);
        ctx.lineTo(-3.85, 6.65);
        ctx.lineTo(-4.05, 0.6);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#131d15';
        ctx.lineWidth = 0.52;
        ctx.stroke();

        // V 形立领暗口
        ctx.fillStyle = '#18221b';
        ctx.beginPath();
        ctx.moveTo(-1.7, -5.95);
        ctx.lineTo(1.7, -5.95);
        ctx.lineTo(0, -4.4);
        ctx.closePath();
        ctx.fill();

        // 中央醒目全长金属拉链线 + 拉链头
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 0.52;
        ctx.beginPath();
        ctx.moveTo(0, -4.45);
        ctx.lineTo(0, 2.15);
        ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(-0.38, -4.15, 0.76, 0.65);

        // 腰带抽绳缝线（强化上下身比例）
        ctx.strokeStyle = 'rgba(15, 23, 18, 0.58)';
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        ctx.moveTo(-3.85, 0.25);
        ctx.lineTo(3.85, 0.25);
        ctx.stroke();

        // 左右清晰胸袋（带拉链压条）
        ctx.fillStyle = s.suitDark;
        ctx.strokeStyle = '#162118';
        ctx.lineWidth = 0.38;
        ctx.fillRect(-3.35, -3.5, 2.35, 2.1);
        ctx.strokeRect(-3.35, -3.5, 2.35, 2.1);
        ctx.fillRect(1.0, -3.5, 2.35, 2.1);
        ctx.strokeRect(1.0, -3.5, 2.35, 2.1);
        // 胸袋斜拉链高光线
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 0.26;
        ctx.beginPath();
        ctx.moveTo(-3.1, -3.15); ctx.lineTo(-1.25, -2.65);
        ctx.moveTo(3.1, -3.15);  ctx.lineTo(1.25, -2.65);
        ctx.stroke();

        // 左右清晰大腿航图口袋
        ctx.fillStyle = s.suitDark;
        ctx.strokeStyle = '#162118';
        ctx.lineWidth = 0.38;
        ctx.fillRect(-3.4, 2.25, 2.15, 2.25);
        ctx.strokeRect(-3.4, 2.25, 2.15, 2.25);
        ctx.fillRect(1.25, 2.25, 2.15, 2.25);
        ctx.strokeRect(1.25, 2.25, 2.15, 2.25);

        // 左肩醒目小色块臂章
        ctx.fillStyle = s.patch;
        ctx.fillRect(-5.05, -4.15, 1.35, 1.25);
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 0.24;
        ctx.strokeRect(-5.05, -4.15, 1.35, 1.25);

        // 垂坠柔和折光筋
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.18)';
        ctx.lineWidth = 0.38;
        ctx.beginPath();
        ctx.moveTo(-2.1, -4.8); ctx.lineTo(-1.95, 5.8);
        ctx.moveTo(2.15, -4.6); ctx.lineTo(1.9, 5.7);
        ctx.stroke();

        ctx.restore();
    }

    // D. 下层鞋搁板上 3 双大号成对飞行靴（单只约 2.8×4.5px，成对一目了然）
    for (const s of SUIT_SLOTS) {
        const drawLargeBoot = (bx, by, ang) => {
            ctx.save();
            ctx.translate(bx, by);
            ctx.rotate(ang);
            // 落影与厚橡胶靴底
            ctx.fillStyle = 'rgba(0, 0, 0, 0.40)';
            traceRoundRect(ctx, -1.35, -1.9, 2.95, 4.65, 1.15);
            ctx.fill();
            ctx.fillStyle = '#090d12';
            traceRoundRect(ctx, -1.45, -2.15, 2.9, 4.55, 1.15);
            ctx.fill();
            // 皮革靴面
            ctx.fillStyle = s.bootCol;
            traceRoundRect(ctx, -1.2, -1.9, 2.4, 4.05, 1.0);
            ctx.fill();
            // 靴口深凹椭圆 + 三道鞋带横纹 + 靴头皮面反光
            ctx.fillStyle = '#05080c';
            ctx.beginPath();
            ctx.ellipse(0, -1.05, 0.85, 0.62, 0, 0, TWO_PI);
            ctx.fill();
            ctx.strokeStyle = s.bootHi;
            ctx.lineWidth = 0.32;
            for (const ly of [-0.15, 0.35, 0.85]) {
                ctx.beginPath();
                ctx.moveTo(-0.58, ly);
                ctx.lineTo(0.58, ly);
                ctx.stroke();
            }
            ctx.fillStyle = 'rgba(226, 232, 240, 0.22)';
            ctx.beginPath();
            ctx.ellipse(0, 1.52, 0.72, 0.42, 0, 0, TWO_PI);
            ctx.fill();
            ctx.restore();
        };
        drawLargeBoot(s.sx - 2.25, 7.65, s.bootAngL);
        drawLargeBoot(s.sx + 2.25, 7.8, s.bootAngR);
    }

    // E. 哑光白外框加粗描边、2 道分格立柱与边角使用磨损
    [-8.0, 8.0].forEach((dx) => {
        ctx.fillStyle = '#dce3ea';
        ctx.fillRect(dx - 0.6, -hh + 0.8, 1.2, hh * 2 - 1.6);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 0.34;
        ctx.strokeRect(dx - 0.6, -hh + 0.8, 1.2, hh * 2 - 1.6);
    });

    // 左右南角安全黄防撞短角贴
    [-hw + 0.8, hw - 2.6].forEach((cx0) => {
        ctx.fillStyle = '#eab308';
        ctx.fillRect(cx0, hh - 1.75, 1.8, 1.15);
        ctx.fillStyle = '#18181b';
        ctx.fillRect(cx0 + 0.68, hh - 1.75, 0.45, 1.15);
    });

    // 边角轻微掉漆露底灰
    ctx.fillStyle = 'rgba(71, 85, 105, 0.42)';
    ctx.fillRect(-hw + 0.5, -hh + 0.4, 1.8, 0.55);
    ctx.fillRect(hw - 2.3, -hh + 0.4, 1.6, 0.55);
    ctx.fillRect(-8.4, hh - 1.4, 1.2, 0.55);
    ctx.fillRect(7.6, hh - 1.4, 1.1, 0.55);
}

// 动态层：基本静态；仅三套飞行服裤脚边缘随通风气流有极轻微呼吸微摆（幅度 <= 0.14px，绝不飘成旗子）
function drawFlightSuitRackDynamic(ctx, t) {
    for (let i = 0; i < SUIT_SLOTS.length; i++) {
        const s = SUIT_SLOTS[i];
        const shift = Math.sin(t * 0.54 + i * 1.9) * 0.14;
        ctx.strokeStyle = 'rgba(19, 29, 21, 0.24)';
        ctx.lineWidth = 0.42;
        ctx.beginPath();
        ctx.moveTo(s.sx - 3.6 + shift, 5.15);
        ctx.lineTo(s.sx - 0.8 + shift, 5.15);
        ctx.moveTo(s.sx + 0.8 + shift, 5.15);
        ctx.lineTo(s.sx + 3.6 + shift, 5.15);
        ctx.stroke();
    }
}

export function getEastCorridorFlightSuitRackProp(opts = {}) {
    const cx = opts.cx ?? EAST_FLIGHT_SUIT_RACK_SPEC.cx;
    const cy = opts.cy ?? EAST_FLIGHT_SUIT_RACK_SPEC.cy;
    const { boxLeft, boxTop, boxW, boxH } = EAST_FLIGHT_SUIT_RACK_SPEC;
    const cacheKey = `__l8CorridorFlightSuitRackStatic_v2_${cx.toFixed(1)}_${cy.toFixed(1)}`;
    const worldX = cx + boxLeft;
    const worldY = cy + boxTop;

    return {
        type: 'east_corridor_flight_suit_rack',
        cx,
        cy,
        x: worldX,
        y: worldY,
        w: boxW,
        h: boxH,
        label: 'FLIGHT SUIT RACK',
        displayName: '飞行服架',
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
                drawFlightSuitRackStatic(hctx);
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
            drawFlightSuitRackDynamic(ctx, t);
            ctx.restore();
        },
    };
}
