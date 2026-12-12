// =========================================================================
// Level 8 西侧三角房 · 0.7x 四联胶囊型培养舱系统 (182x114 @ 612,959)
// 单舱 42x114：6px 厚不锈钢外壳(r=21) -> 玻璃(r=15) -> 液体(r=14)，三层同轴胶囊型
// 屏内置于胶囊南端壳内 (20x8 @ ly=+42)，颈部倒 C 释放闸，短接墙管总高 <= 12px
// =========================================================================
function traceStadiumPath(ctx, cx, ycTop, ycBot, r) {
    ctx.beginPath();
    ctx.arc(cx, ycTop, r, Math.PI, 0, false);
    ctx.lineTo(cx + r, ycBot);
    ctx.arc(cx, ycBot, r, 0, Math.PI, false);
    ctx.closePath();
}

function drawQuadPodDemonFull(ctx, time, seed) {
    // 复用恶魔结构，按 ~68px 等比体量（对齐 Cerberus 68px，翼收拢漂浮于 34x80 胶囊液中）
    const floatY = Math.sin(time * 1.15 + seed) * 1.2;
    const swayA = Math.sin(time * 0.75 + seed) * 0.03;
    const wingPulse = Math.sin(time * 1.3 + seed) * 0.9;

    ctx.save();
    ctx.translate(0, 2.5 + floatY);
    ctx.rotate(swayA);
    ctx.scale(0.69, 0.71); // ~68px 高, ~30px 宽

    // 1) 生物周围渗色微光晕
    const auraAlpha = 0.20 + 0.08 * Math.sin(time * 2.0 + seed);
    const auraGrad = ctx.createRadialGradient(0, 4, 2, 0, 4, 24);
    auraGrad.addColorStop(0, `rgba(249, 115, 22, ${auraAlpha.toFixed(2)})`);
    auraGrad.addColorStop(0.6, `rgba(220, 38, 38, ${(auraAlpha * 0.45).toFixed(2)})`);
    auraGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.arc(0, 4, 24, 0, Math.PI * 2);
    ctx.fill();

    // 2) 收拢双翼
    [-1, 1].forEach(side => {
        const wGrad = ctx.createLinearGradient(side * 4, -38, side * 20, 34);
        wGrad.addColorStop(0, '#450a0a');
        wGrad.addColorStop(0.55, '#2b0404');
        wGrad.addColorStop(1, '#180202');
        ctx.fillStyle = wGrad;
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(side * 5, -18);
        ctx.quadraticCurveTo(side * (21 + wingPulse), -40, side * (20 + wingPulse), -12);
        ctx.quadraticCurveTo(side * (19 + wingPulse * 0.6), 14, side * 14, 34);
        ctx.quadraticCurveTo(side * 9, 18, side * 5, 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(side * 5, -16); ctx.lineTo(side * (19 + wingPulse), -34);
        ctx.moveTo(side * 5, -10); ctx.lineTo(side * (19 + wingPulse), -8);
        ctx.moveTo(side * 6, 0); ctx.lineTo(side * 15, 26);
        ctx.stroke();

        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.arc(side * (17 + wingPulse), -40, 1.3, 0, Math.PI * 2);
        ctx.fill();
    });

    // 3) 尾棘与四肢
    ctx.strokeStyle = '#7f1d1d';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.quadraticCurveTo(-5, -32, 2, -41);
    ctx.stroke();
    ctx.fillStyle = '#ea580c';
    ctx.beginPath();
    ctx.moveTo(2, -41); ctx.lineTo(-1.5, -46); ctx.lineTo(5.2, -44);
    ctx.closePath();
    ctx.fill();

    [
        { x: -9.5, y: -21, r: 4.8, cx: -12, cy: -30 },
        { x: 9.5, y: -21, r: 4.8, cx: 12, cy: -30 },
        { x: -11.5, y: 14, r: 5.4, cx: -14, cy: 25 },
        { x: 11.5, y: 14, r: 5.4, cx: 14, cy: 25 }
    ].forEach(limb => {
        ctx.fillStyle = '#180202';
        ctx.strokeStyle = '#991b1b';
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.ellipse(limb.x, limb.y, limb.r * 0.9, limb.r * 1.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#290404';
        ctx.beginPath();
        ctx.arc(limb.cx, limb.cy, limb.r * 0.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#ff3300';
        ctx.lineWidth = 1.2;
        const dirY = limb.cy > 0 ? 1 : -1;
        ctx.beginPath();
        ctx.moveTo(limb.cx - 1.6, limb.cy + dirY * 2);
        ctx.lineTo(limb.cx - 2.3, limb.cy + dirY * 7);
        ctx.moveTo(limb.cx + 1.6, limb.cy + dirY * 2);
        ctx.lineTo(limb.cx + 2.3, limb.cy + dirY * 7);
        ctx.stroke();
    });

    // 4) 躯干与发光核心
    const torsoGrad = ctx.createLinearGradient(-12, -22, 12, 18);
    torsoGrad.addColorStop(0, '#090101');
    torsoGrad.addColorStop(0.5, '#2b0606');
    torsoGrad.addColorStop(1, '#120202');
    ctx.fillStyle = torsoGrad;
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, -1, 13.0, 21.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#7f1d1d';
    ctx.lineWidth = 0.8;
    [-11, -4, 3, 10].forEach(ry => {
        ctx.beginPath();
        ctx.moveTo(-8, ry);
        ctx.quadraticCurveTo(0, ry + 2.2, 8, ry);
        ctx.stroke();
    });

    const coreGlow = 0.55 + 0.35 * Math.sin(time * 2.4 + seed);
    ctx.fillStyle = `rgba(249, 115, 22, ${coreGlow.toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(0, 3, 6.2, 9.0, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(0, 3, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // 5) 头颅、双角、炽红双目、獠牙血口
    ctx.fillStyle = '#080101';
    ctx.strokeStyle = '#ff2200';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 23.5, 10.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    [-1, 1].forEach(side => {
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(side * 5.8, 19.5);
        ctx.quadraticCurveTo(side * 20, 12, side * 17.5, -2);
        ctx.stroke();
        ctx.fillStyle = '#ff2200';
        ctx.beginPath();
        ctx.arc(side * 17.5, -2, 1.8, 0, Math.PI * 2);
        ctx.fill();
    });

    ctx.fillStyle = '#ff0000';
    ctx.fillRect(-5.2, 24.5, 3.4, 2.3);
    ctx.fillRect(1.8, 24.5, 3.4, 2.3);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-4.1, 25.0, 1.2, 1.2);
    ctx.fillRect(2.9, 25.0, 1.2, 1.2);

    ctx.fillStyle = '#991b1b';
    ctx.beginPath();
    ctx.moveTo(-4.5, 29.8); ctx.lineTo(0, 37.5); ctx.lineTo(4.5, 29.8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.moveTo(-3.4, 29.8); ctx.lineTo(-2.1, 33.2); ctx.lineTo(-0.9, 29.8);
    ctx.moveTo(0.9, 29.8); ctx.lineTo(2.1, 33.2); ctx.lineTo(3.4, 29.8);
    ctx.fill();

    ctx.restore();
}

function drawQuadPodCerberusFull(ctx, time, seed) {
    // 复用 engine.js Cerberus 模型，严格 68px 长漂浮舒展姿态，结构齐全
    const floatY = Math.sin(time * 1.05 + seed) * 1.2;
    const swayA = Math.sin(time * 0.72 + seed) * 0.025;

    ctx.save();
    ctx.translate(0, 3 + floatY);
    ctx.rotate(Math.PI / 2 + swayA); // +x 指向南端观察面 (+y)
    ctx.scale(0.695, 0.64); // 长 98 * 0.695 ≈ 68.1px，宽 46 * 0.64 ≈ 29.4px (稳在 34px 液宽内)

    // 1) 生物周围熔岩渗光微晕
    const auraAlpha = 0.22 + 0.08 * Math.sin(time * 1.8 + seed);
    const auraGrad = ctx.createRadialGradient(8, 0, 2, 8, 0, 26);
    auraGrad.addColorStop(0, `rgba(249, 115, 22, ${auraAlpha.toFixed(2)})`);
    auraGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.arc(8, 0, 26, 0, Math.PI * 2);
    ctx.fill();

    // 2) 四肢与利爪
    [-1, 1].forEach(side => {
        ctx.fillStyle = '#1c1917';
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.ellipse(-15, side * 13.5, 7.6, 4.6, side * 0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#292524';
        ctx.beginPath();
        ctx.arc(-19.5, side * 16.5, 4.0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(-21, side * 16.0); ctx.lineTo(-25, side * 17.2);
        ctx.moveTo(-20.5, side * 17.6); ctx.lineTo(-24, side * 18.8);
        ctx.stroke();

        ctx.fillStyle = '#1c1917';
        ctx.beginPath();
        ctx.ellipse(11, side * 14.5, 8.2, 5.0, -side * 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#292524';
        ctx.beginPath();
        ctx.arc(17, side * 16.8, 4.3, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#ea580c';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(19, side * 16.0); ctx.lineTo(24, side * 16.8);
        ctx.moveTo(18.5, side * 18.0); ctx.lineTo(23, side * 19.2);
        ctx.stroke();
    });

    // 3) 分节龙尾与蛇首
    const tailPts = [
        { x: -19, y: 0, r: 3.1 },
        { x: -25, y: 2.6, r: 2.6 },
        { x: -31, y: 4.0, r: 2.2 },
        { x: -37, y: 2.2, r: 1.8 },
        { x: -42.5, y: -1.4, r: 1.5 },
        { x: -46.5, y: -4.2, r: 1.2 }
    ];
    for (let i = 0; i < tailPts.length - 1; i++) {
        const p1 = tailPts[i], p2 = tailPts[i + 1];
        ctx.fillStyle = (i % 2 === 0) ? '#18181b' : '#27272a';
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        ctx.ellipse((p1.x + p2.x) * 0.5, (p1.y + p2.y) * 0.5, 4.0, p1.r, Math.atan2(p2.y - p1.y, p2.x - p1.x), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#b91c1c';
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y - 0.8);
        ctx.lineTo(p1.x - 1.5, p1.y - p1.r - 1.6);
        ctx.lineTo(p1.x - 2.8, p1.y - 0.6);
        ctx.closePath();
        ctx.fill();
    }
    ctx.save();
    ctx.translate(-47.5, -5.0);
    ctx.rotate(Math.PI + 0.6);
    ctx.fillStyle = '#450a0a';
    ctx.beginPath();
    ctx.moveTo(0, -3.0); ctx.lineTo(7.2, 0); ctx.lineTo(0, 3.0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(2.8, -1.2, 0.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 4) 黑曜石躯干 + 熔岩肋脉 + 骨脊
    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.ellipse(2, 0, 22, 13.8, 0, 0, Math.PI * 2);
    ctx.fill();

    const tGrad = ctx.createLinearGradient(-16, 0, 18, 0);
    tGrad.addColorStop(0, '#09090b');
    tGrad.addColorStop(0.45, '#27272a');
    tGrad.addColorStop(1, '#18181b');
    ctx.fillStyle = tGrad;
    ctx.beginPath();
    ctx.ellipse(3, 0, 19.5, 11.8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    [-8, -2, 4, 10].forEach(vx => {
        ctx.moveTo(vx, -7.2); ctx.lineTo(vx + 2.6, 0); ctx.lineTo(vx, 7.2);
    });
    ctx.stroke();

    ctx.fillStyle = '#52525b';
    for (let sx = -13; sx <= 11; sx += 6) {
        ctx.beginPath();
        ctx.moveTo(sx, -2.2); ctx.lineTo(sx + 3.0, 0); ctx.lineTo(sx, 2.2); ctx.lineTo(sx - 1.3, 0);
        ctx.closePath();
        ctx.fill();
    }

    // 5) 颈肩蛇毛
    [
        { bx: 7, by: -9.5, ex: 13, ey: -16 },
        { bx: 11, by: -7.5, ex: 17.5, ey: -14 },
        { bx: 7, by: 9.5, ex: 13, ey: 16 },
        { bx: 11, by: 7.5, ex: 17.5, ey: 14 }
    ].forEach((sn, idx) => {
        ctx.strokeStyle = (idx % 2 === 0) ? '#18181b' : '#450a0a';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(sn.bx, sn.by);
        ctx.quadraticCurveTo((sn.bx + sn.ex) * 0.5, sn.by * 1.15, sn.ex, sn.ey);
        ctx.stroke();
        ctx.fillStyle = '#3b0f0f';
        ctx.beginPath();
        ctx.arc(sn.ex, sn.ey, 1.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(sn.ex + 0.6, sn.ey, 0.6, 0, Math.PI * 2);
        ctx.fill();
    });

    // 6) 三颗地狱犬首
    [
        { hx: 16, hy: -11.5, ang: -0.46, isAlpha: false },
        { hx: 16, hy: 11.5, ang: 0.46, isAlpha: false },
        { hx: 21.5, hy: 0, ang: 0, isAlpha: true }
    ].forEach(h => {
        ctx.save();
        ctx.translate(h.hx, h.hy);
        ctx.rotate(h.ang);
        ctx.scale(h.isAlpha ? 1.18 : 0.94, h.isAlpha ? 1.18 : 0.94);

        ctx.fillStyle = '#18181b';
        ctx.beginPath();
        ctx.ellipse(-5, 0, 7.2, 5.2, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#1c1917';
        ctx.strokeStyle = '#991b1b';
        ctx.lineWidth = 0.8;
        [-1, 1].forEach(s => {
            ctx.beginPath();
            ctx.moveTo(-2, s * 4.5);
            ctx.quadraticCurveTo(-7, s * 10, -12, s * 12);
            ctx.quadraticCurveTo(-6, s * 7, 0, s * 3.6);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        });

        ctx.fillStyle = '#27272a';
        ctx.beginPath();
        ctx.moveTo(-4, -4.5); ctx.lineTo(8, -3.5); ctx.lineTo(14, 0); ctx.lineTo(8, 3.5); ctx.lineTo(-4, 4.5);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#09090b';
        ctx.beginPath();
        ctx.ellipse(8.5, 0, 5.2, 2.8, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#7f1d1d';
        ctx.beginPath();
        ctx.ellipse(9.5, 0, 3.8, 1.8, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.moveTo(8.2, -2.3); ctx.lineTo(10.0, -2.3); ctx.lineTo(9.1, -0.5); ctx.closePath();
        ctx.moveTo(8.2, 2.3); ctx.lineTo(10.0, 2.3); ctx.lineTo(9.1, 0.5); ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(3.8, -2.8, h.isAlpha ? 1.5 : 1.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(3.5, -3.5, 0.5, 1.5);
        ctx.restore();
    });

    ctx.restore();
}

function drawQuadPodSmallValve(ctx, hx, hy) {
    // 管道手轮阀门（直径 8 -> r = 4，圆环 + 4 辐 + 阀杆，区别于大型拉杆释放闸）
    const r = 4.0;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(hx, hy, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.arc(hx, hy, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(hx - r + 0.6, hy); ctx.lineTo(hx + r - 0.6, hy);
    ctx.moveTo(hx, hy - r + 0.6); ctx.lineTo(hx, hy + r - 0.6);
    ctx.stroke();

    ctx.fillStyle = '#475569';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.arc(hx, hy, 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
}

function drawQuadPodReleaseGate(ctx, bx, gy, flipped = false) {
    // 手动释放闸（非阀门！）：12x5 横闸槽 + 闸板 + PULL 小牌 + 倒扣弧形把手
    // flipped=false 时弧顶朝向北墙 -y；flipped=true 时上下颠倒，弧顶朝向 +y 舱体一侧（PULL 文字保持正立）
    ctx.save();
    if (flipped) {
        ctx.translate(bx, gy);
        ctx.scale(1, -1);
        ctx.translate(-bx, -gy);
    }

    // 1) 闸槽 12x5 横于胶囊颈部
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.9;
    ctx.fillRect(bx - 6, gy - 2.5, 12, 5);
    ctx.strokeRect(bx - 6, gy - 2.5, 12, 5);

    // 2) 闸板（带橙红锁止条的机械挡板）
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(bx - 5.0, gy - 1.7, 10, 3.4);
    ctx.fillStyle = '#ea580c';
    ctx.fillRect(bx - 4.4, gy - 0.85, 3.4, 1.7);

    // 3) PULL 小牌底框（文字在下方正立绘制）
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(bx - 15.8, gy - 2.4, 8.8, 4.6);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 0.5;
    ctx.strokeRect(bx - 15.8, gy - 2.4, 8.8, 4.6);

    // 4) 弧形释放把手（粗 3px 金属杆弯成拱门形）
    ctx.fillStyle = '#475569';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.65;
    ctx.fillRect(bx - 5.2, gy - 3.2, 10.4, 3.0);
    ctx.strokeRect(bx - 5.2, gy - 3.2, 10.4, 3.0);

    const cGrad = ctx.createLinearGradient(bx - 5.0, gy - 12.0, bx + 5.0, gy - 2.0);
    cGrad.addColorStop(0, '#cbd5e1');
    cGrad.addColorStop(0.45, '#f8fafc');
    cGrad.addColorStop(0.85, '#94a3b8');
    cGrad.addColorStop(1, '#475569');
    ctx.fillStyle = cGrad;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(bx - 5.0, gy - 2.0);
    ctx.lineTo(bx - 5.0, gy - 7.0);
    ctx.arc(bx, gy - 7.0, 5.0, Math.PI, 0, false);
    ctx.lineTo(bx + 5.0, gy - 2.0);
    ctx.lineTo(bx + 2.0, gy - 2.0);
    ctx.lineTo(bx + 2.0, gy - 7.0);
    ctx.arc(bx, gy - 7.0, 2.0, 0, Math.PI, true);
    ctx.lineTo(bx - 2.0, gy - 2.0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(bx, gy - 7.0, 3.5, Math.PI + 0.72, -0.72, false);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(bx - 3.9, gy - 2.6);
    ctx.lineTo(bx - 3.9, gy - 7.0);
    ctx.arc(bx, gy - 7.0, 3.9, Math.PI, -Math.PI * 0.45, false);
    ctx.stroke();

    [-3.5, 3.5].forEach(ox => {
        ctx.fillStyle = '#e2e8f0';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        ctx.arc(bx + ox, gy - 2.0, 0.95, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    });

    ctx.restore();

    // PULL 小牌文字始终保持正立可读
    ctx.font = 'bold 2.4px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fde68a';
    ctx.fillText('PULL', bx - 11.4, gy - 0.1);
}

const WEST_PENTA_POD_BAYS = [
    { idx: 1, bx: -92, creature: null, spec: 'SPEC-01', name: '样本-01 · 空舱', hr: 0, o2: 0, seed: 0.0, fillPct: 0.0, empty: true },
    { idx: 2, bx: -46, creature: 'demon', spec: 'SPEC-02', name: '样本-02 · 恶魔', hr: 62, o2: 98, seed: 0.0, fillPct: 0.84, empty: false },
    { idx: 3, bx: 0, creature: 'cerberus', spec: 'SPEC-03', name: '样本-03 · 地狱三头犬', hr: 74, o2: 96, seed: 1.6, fillPct: 0.90, empty: false },
    { idx: 4, bx: 46, creature: 'demon', spec: 'SPEC-04', name: '样本-04 · 恶魔', hr: 58, o2: 99, seed: 3.1, fillPct: 0.78, empty: false },
    { idx: 5, bx: 92, creature: 'cerberus', spec: 'SPEC-05', name: '样本-05 · 地狱三头犬', hr: 81, o2: 95, seed: 4.7, fillPct: 0.88, empty: false }
];

function drawWestPentaIncubationUnitStatic(ctx, cx, cy, unitAngle) {
    // 0.7x 五联胶囊连体单元 228x114 @ (1024.06, 743.44)，x ∈ [-114, +114], y ∈ [-57, +57]
    // 最上方 1 号舱 (bx=-92) 为空舱：无液体、无生物、释放闸颠倒、红警单舱屏；2–5 号舱正常；共用主控屏橙色状态
    const ycTop = -27.5;
    const ycBotOuter = 29.5;
    const ycBotGlass = 22.0;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(unitAngle);

    // 1. 地面淡淡的溅洒渍 + 阴影 + Ø10 地漏 + 短排水管 (按半长 114 平移)
    [
        { x: -117, y: 26, rx: 11, ry: 7.5 },
        { x: -34, y: 63, rx: 13, ry: 4.5 },
        { x: 71, y: 62, rx: 9, ry: 3.8 }
    ].forEach(sp => {
        ctx.fillStyle = 'rgba(16, 185, 129, 0.08)';
        ctx.beginPath();
        ctx.ellipse(sp.x, sp.y, sp.rx, sp.ry, 0.2, 0, Math.PI * 2);
        ctx.fill();
    });

    ctx.fillStyle = 'rgba(2, 10, 8, 0.56)';
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(-116, -58, 232, 118, 3) : ctx.rect(-116, -58, 232, 118);
    ctx.fill();

    // 地漏 Ø10 + 周围格栅 (按半长 114 平移 -> 局部 (-113.96, 25.26))
    const drainX = -113.96, drainY = 25.26;
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 0.65;
    ctx.fillRect(drainX - 6.5, drainY - 6.5, 13, 13);
    ctx.strokeRect(drainX - 6.5, drainY - 6.5, 13, 13);
    for (let gx = -4; gx <= 4; gx += 2.6) {
        ctx.beginPath();
        ctx.moveTo(drainX + gx, drainY - 5.5); ctx.lineTo(drainX + gx, drainY + 5.5);
        ctx.stroke();
    }
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.arc(drainX, drainY, 5.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.arc(drainX, drainY, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // 排水管（基座西端向南/西接地漏）
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-113, 50); ctx.lineTo(-119.5, 50); ctx.lineTo(-119.5, drainY); ctx.lineTo(drainX, drainY);
    ctx.stroke();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(-113, 50); ctx.lineTo(-119.5, 50); ctx.lineTo(-119.5, drainY); ctx.lineTo(drainX, drainY);
    ctx.stroke();

    // 2. 顶部接墙短管区（移到东端 x = 101, 108.5，总高 12px 以内）
    [
        { x: 101, w: 5.0, c1: '#475569', c2: '#e2e8f0' },
        { x: 108.5, w: 3.6, c1: '#334155', c2: '#94a3b8' }
    ].forEach(p => {
        ctx.fillStyle = p.c1;
        ctx.fillRect(p.x - p.w / 2, -63.0, p.w, 7.0);
        ctx.fillStyle = p.c2;
        ctx.fillRect(p.x - p.w * 0.25, -63.0, p.w * 0.5, 7.0);
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 0.65;
        ctx.strokeRect(p.x - p.w / 2, -63.0, p.w, 7.0);
    });
    ctx.fillStyle = '#94a3b8';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.55;
    ctx.fillRect(97.5, -60.2, 14, 2.0);
    ctx.strokeRect(97.5, -60.2, 14, 2.0);

    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 0.7;
    ctx.fillRect(96.5, -64.0, 22.0, 2.8);
    ctx.strokeRect(96.5, -64.0, 22.0, 2.8);

    // 3. 调平脚 (4个) + 共用基座条 (228x16 @ x ∈ [-114, +114], y ∈ [+41, +57])
    [[-111, -56], [105, -56], [-111, 56], [105, 56]].forEach(([fx, fy]) => {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(fx, fy, 6, 2.5);
        ctx.fillStyle = '#64748b';
        ctx.fillRect(fx + 1, fy + 0.5, 4, 1.5);
    });

    const baseGrad = ctx.createLinearGradient(0, 41, 0, 57);
    baseGrad.addColorStop(0, '#475569');
    baseGrad.addColorStop(0.55, '#94a3b8');
    baseGrad.addColorStop(1, '#334155');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(-114, 41, 228, 16);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.0;
    ctx.strokeRect(-114, 41, 228, 16);

    // 基座条南沿警示斜纹 (y ∈ [53.8, 56.6])
    ctx.save();
    ctx.beginPath();
    ctx.rect(-112, 53.8, 224, 2.8);
    ctx.clip();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-112, 53.8, 224, 2.8);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.2;
    for (let sx = -115; sx <= 115; sx += 5) {
        ctx.beginPath();
        ctx.moveTo(sx, 56.8); ctx.lineTo(sx + 3.2, 53.6);
        ctx.stroke();
    }
    ctx.restore();

    // 基座南沿线缆束（2 根 1px 线 + 卡扣 + 格兰头，东端北折至接线法兰）
    [57.8, 59.4].forEach((cyLine, idx) => {
        const ox = idx === 0 ? 115.2 : 116.8;
        ctx.strokeStyle = idx === 0 ? '#334155' : '#0284c7';
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(-107, cyLine);
        ctx.lineTo(ox, cyLine);
        ctx.lineTo(ox, -62.5);
        ctx.stroke();
    });
    [
        { x: -79, y: 56.8, w: 4.5, h: 3.4 },
        { x: 23, y: 56.8, w: 4.5, h: 3.4 },
        { x: 69, y: 56.8, w: 4.5, h: 3.4 },
        { x: 114.2, y: 4, w: 3.4, h: 4.5 }
    ].forEach(cl => {
        ctx.fillStyle = '#cbd5e1';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 0.55;
        ctx.fillRect(cl.x, cl.y, cl.w, cl.h);
        ctx.strokeRect(cl.x, cl.y, cl.w, cl.h);
    });
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(112.5, 55.2, 3.2, 3.6);

    // 4. 顶部总管 (y ∈ [-56, -52])
    const hdrGrad = ctx.createLinearGradient(0, -56, 0, -52);
    hdrGrad.addColorStop(0, '#64748b');
    hdrGrad.addColorStop(0.45, '#f1f5f9');
    hdrGrad.addColorStop(1, '#334155');
    ctx.fillStyle = hdrGrad;
    ctx.fillRect(-102, -56, 212, 4.0);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.7;
    ctx.strokeRect(-102, -56, 212, 4.0);

    // 保温带
    [-58, 58].forEach(ix => {
        ctx.fillStyle = '#475569';
        ctx.fillRect(ix - 5, -56.4, 10, 4.8);
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 0.5;
        for (let sx = ix - 4; sx <= ix + 4; sx += 2) {
            ctx.beginPath(); ctx.moveTo(sx, -56.4); ctx.lineTo(sx - 1, -51.6); ctx.stroke();
        }
    });

    // 西端压力表 (Ø10 -> r=5 @ -109, -45) + 竖向液位条 (3x9.5 @ -113, -37.5)
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-102, -54); ctx.lineTo(-109, -54); ctx.lineTo(-109, -45);
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.arc(-109, -45, 5.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.arc(-109, -45, 3.5, -0.4, 0.9);
    ctx.stroke();
    ctx.font = 'bold 2.4px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#38bdf8';
    ctx.fillText('PRS', -109, -42.6);

    ctx.fillStyle = '#041f18';
    ctx.fillRect(-113, -37.5, 3, 9.5);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 0.55;
    ctx.strokeRect(-113, -37.5, 3, 9.5);

    // 5. 四道舱间 3px 隔断 + 4 个小手轮阀门 (Ø8 @ x = -69, -23, +23, +69) + 流量计
    [-69, -23, 23, 69].forEach(dx => {
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(dx - 1.5, -44, 3.0, 85);
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 0.7;
        ctx.strokeRect(dx - 1.5, -44, 3.0, 85);

        ctx.fillStyle = '#475569';
        ctx.beginPath();
        ctx.moveTo(dx - 4.5, 41); ctx.lineTo(dx + 4.5, 41); ctx.lineTo(dx, 35); ctx.closePath();
        ctx.fill();

        [-30, -14, 2, 18, 34].forEach(ry => {
            ctx.fillStyle = '#0f172a';
            ctx.beginPath();
            ctx.arc(dx, ry, 0.75, 0, Math.PI * 2);
            ctx.fill();
        });

        ctx.fillStyle = '#082f49';
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 0.5;
        ctx.fillRect(dx - 1.5, -40, 3.0, 9);
        ctx.strokeRect(dx - 1.5, -40, 3.0, 9);

        ctx.fillStyle = '#64748b';
        ctx.fillRect(dx - 2.5, -56.5, 5, 5.5);
        drawQuadPodSmallValve(ctx, dx, -54);
    });

    // 6. 五舱胶囊主体（1 号最上方为空舱：无液体、无生物、释放闸颠倒、红警单舱屏；2–5 号有液体与生物）
    WEST_PENTA_POD_BAYS.forEach(bay => {
        const bx = bay.bx;

        // 3px 短支管 + 接口环 + 泄压阀 + 加液口
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(bx - 1.5, -52.5, 3, 5.0);
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 0.6;
        ctx.strokeRect(bx - 1.5, -52.5, 3, 5.0);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(bx - 3.5, -49.6, 7, 2.0);
        ctx.strokeRect(bx - 3.5, -49.6, 7, 2.0);

        ctx.fillStyle = '#64748b';
        ctx.fillRect(bx - 14.5, -50.2, 2.2, 3.8);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(bx - 15.0, -51.2, 3.2, 1.4);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(bx + 12.2, -49.5, 2.6, 2.8);
        ctx.fillStyle = bay.empty ? '#ef4444' : '#38bdf8';
        ctx.beginPath();
        ctx.arc(bx + 13.5, -50.2, 1.3, 0, Math.PI * 2);
        ctx.fill();

        // 6A) 第 1 层：6px 厚实心不锈钢外壳胶囊 (r=21)
        const shellGrad = ctx.createLinearGradient(bx - 21, 0, bx + 21, 0);
        shellGrad.addColorStop(0, '#334155');
        shellGrad.addColorStop(0.16, '#94a3b8');
        shellGrad.addColorStop(0.32, '#e2e8f0');
        shellGrad.addColorStop(0.68, '#94a3b8');
        shellGrad.addColorStop(0.86, '#475569');
        shellGrad.addColorStop(1, '#1e293b');
        ctx.fillStyle = shellGrad;
        traceStadiumPath(ctx, bx, ycTop, ycBotOuter, 21);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.15;
        ctx.stroke();

        ctx.strokeStyle = 'rgba(248, 250, 252, 0.48)';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.arc(bx, ycTop, 19.7, Math.PI * 0.96, Math.PI * 1.75, false);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(bx - 19.7, ycTop); ctx.lineTo(bx - 19.7, ycBotOuter);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(bx + 19.7, ycTop); ctx.lineTo(bx + 19.7, ycBotOuter);
        ctx.arc(bx, ycBotOuter, 19.7, 0, Math.PI * 0.85, false);
        ctx.stroke();

        [-14, 4, 20].forEach(ribY => {
            [-18.0, 18.0].forEach(rx => {
                ctx.fillStyle = '#0f172a';
                ctx.beginPath();
                ctx.arc(bx + rx, ribY, 0.85, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#cbd5e1';
                ctx.beginPath();
                ctx.arc(bx + rx - 0.25, ribY - 0.25, 0.35, 0, Math.PI * 2);
                ctx.fill();
            });
        });

        ctx.save();
        traceStadiumPath(ctx, bx, ycTop, ycBotOuter, 20.4);
        ctx.clip();
        const capGrad = ctx.createLinearGradient(0, -48.5, 0, -40);
        capGrad.addColorStop(0, '#f1f5f9');
        capGrad.addColorStop(0.55, '#94a3b8');
        capGrad.addColorStop(1, '#475569');
        ctx.fillStyle = capGrad;
        ctx.beginPath();
        ctx.arc(bx, ycTop, 20.5, Math.PI, 0, false);
        ctx.quadraticCurveTo(bx, -41.0, bx - 20.5, -42.5);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 0.65;
        ctx.stroke();
        for (let b = 0; b < 6; b++) {
            const ba = Math.PI * (1.14 + b * 0.144);
            ctx.fillStyle = '#e2e8f0';
            ctx.beginPath();
            ctx.arc(bx + Math.cos(ba) * 18.2, ycTop + Math.sin(ba) * 18.2, 0.8, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();

        ctx.fillStyle = '#1e293b';
        traceStadiumPath(ctx, bx, ycTop, ycBotGlass, 16.8);
        ctx.fill();
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 0.65;
        traceStadiumPath(ctx, bx, ycTop, ycBotGlass, 16.0);
        ctx.stroke();

        // 6B) 第 2 层：玻璃胶囊 (r=15)
        ctx.fillStyle = bay.empty ? '#04080a' : '#031712';
        traceStadiumPath(ctx, bx, ycTop, ycBotGlass, 15);
        ctx.fill();
        ctx.strokeStyle = bay.empty ? '#64748b' : '#6ee7b7';
        ctx.lineWidth = 0.75;
        ctx.stroke();

        // 6C) 第 3 层：空舱无液体（暗色干燥内腔）；其余舱保持翡翠营养液底衬 (r=14)
        if (bay.empty) {
            const dryGrad = ctx.createLinearGradient(bx - 14, 0, bx + 14, 0);
            dryGrad.addColorStop(0, '#020608');
            dryGrad.addColorStop(0.5, '#0b1215');
            dryGrad.addColorStop(1, '#020608');
            ctx.fillStyle = dryGrad;
            traceStadiumPath(ctx, bx, ycTop, ycBotGlass, 14);
            ctx.fill();

            ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
            ctx.lineWidth = 0.5;
            for (let ty = -24; ty <= 18; ty += 10.5) {
                ctx.beginPath();
                ctx.moveTo(bx - 13.0, ty); ctx.lineTo(bx - 10.2, ty);
                ctx.moveTo(bx + 10.2, ty); ctx.lineTo(bx + 13.0, ty);
                ctx.stroke();
            }
        } else {
            const liqGrad = ctx.createLinearGradient(0, -41.5, 0, 36);
            liqGrad.addColorStop(0, '#065f46');
            liqGrad.addColorStop(0.5, '#044736');
            liqGrad.addColorStop(1, '#02221a');
            ctx.fillStyle = liqGrad;
            traceStadiumPath(ctx, bx, ycTop, ycBotGlass, 14);
            ctx.fill();

            ctx.strokeStyle = 'rgba(52, 211, 153, 0.18)';
            ctx.lineWidth = 0.5;
            for (let ty = -24; ty <= 18; ty += 10.5) {
                ctx.beginPath();
                ctx.moveTo(bx - 13.0, ty); ctx.lineTo(bx - 10.2, ty);
                ctx.moveTo(bx + 10.2, ty); ctx.lineTo(bx + 13.0, ty);
                ctx.stroke();
            }
        }

        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(bx + 17.5, 6, 4.2, 2.0);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(bx + 20.4, 4.6, 1.4, 1.4);

        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        ctx.moveTo(bx - 9.5, -44.2); ctx.lineTo(bx - 9.5, -27);
        ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#cbd5e1';
        ctx.beginPath();
        ctx.arc(bx - 9.5, -44.6, 1.85, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 6D) 内置底部小屏 20x8（空舱显示红警框 + SPEC-01 + EMPTY；其余显示蓝框 + STABLE）
        const sx = bx - 10.0, sy = 38.0;
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 0.55;
        ctx.fillRect(sx - 0.8, sy - 0.6, 21.6, 9.2);
        ctx.strokeRect(sx - 0.8, sy - 0.6, 21.6, 9.2);

        ctx.fillStyle = bay.empty ? '#26080a' : '#06263d';
        ctx.fillRect(sx, sy, 20, 8);
        ctx.strokeStyle = bay.empty ? '#ef4444' : '#38bdf8';
        ctx.lineWidth = 0.7;
        ctx.strokeRect(sx, sy, 20, 8);

        ctx.font = 'bold 2.4px monospace';
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'left';
        ctx.fillStyle = bay.empty ? '#fecaca' : '#bae6fd';
        ctx.fillText(bay.spec, sx + 0.9, sy + 1.85);

        ctx.textAlign = 'center';
        ctx.fillStyle = bay.empty ? '#f87171' : '#34d399';
        ctx.fillText(bay.empty ? 'EMPTY' : 'STABLE', bx, sy + 6.55);

        // 6E) 胶囊颈部倒 C 手动释放闸（1 号空舱上下颠倒，弧顶朝向舱体侧）
        drawQuadPodReleaseGate(ctx, bx, -51.6, !!bay.empty);
    });

    // 7. UNIT-05 框架小标牌 + 中央共用主控屏 (40x12，橙色告警状态：代表一个舱清空、其他正常)
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-11.5, 48.2, 23, 3.8);
    ctx.font = 'bold 2.4px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText('UNIT-05', 0, 50.1);

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-21.5, 52.4, 43, 14.0);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(-21.5, 52.4, 43, 14.0);

    ctx.fillStyle = '#1f1203';
    ctx.fillRect(-20, 53.6, 40, 11.6);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 0.75;
    ctx.strokeRect(-20, 53.6, 40, 11.6);

    ctx.strokeStyle = 'rgba(245, 158, 11, 0.25)';
    ctx.lineWidth = 0.45;
    ctx.beginPath();
    ctx.moveTo(-19.5, 56.6); ctx.lineTo(19.5, 56.6);
    ctx.moveTo(10.6, 54.0); ctx.lineTo(10.6, 64.8);
    ctx.stroke();

    const bhX = 15.2, bhY = 59.3;
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 0.65;
    [0, 1, 2].forEach(k => {
        const a = -Math.PI / 2 + k * (Math.PI * 2 / 3);
        ctx.beginPath();
        ctx.arc(bhX + Math.cos(a) * 1.35, bhY + Math.sin(a) * 1.35, 1.45, 0, Math.PI * 2);
        ctx.stroke();
    });
    ctx.fillStyle = '#1f1203';
    ctx.beginPath();
    ctx.arc(bhX, bhY, 0.85, 0, Math.PI * 2);
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 2.4px monospace';
    ctx.fillStyle = '#fb923c';
    ctx.fillText('BIO-5', 15.2, 63.7);

    ctx.restore();
}

// 2026-11-21 动态层节流缓存：每 0.1s 重绘一次进离屏缓存，其余帧直接贴图（见 __dynDrawCached）。
function drawWestPentaIncubationUnitDynamic(ctx, cx, cy, unitAngle, time) {
    __dynDrawCached(ctx, 'drawWestPentaIncubationUnitDynamic', 380, 380, cx, cy, (octx) => drawWestPentaIncubationUnitDynamicImpl(octx, cx, cy, unitAngle, time));
}
function drawWestPentaIncubationUnitDynamicImpl(ctx, cx, cy, unitAngle, time) {
    const ycTop = -27.5;
    const ycBotGlass = 22.0;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(unitAngle);

    // 1. 西端压力表指针 (@ -109, -45) + 竖向液位条 (@ -113, -37.5)
    const prsAngle = -0.5 + 0.16 * Math.sin(time * 1.8);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-109, -45);
    ctx.lineTo(-109 + Math.cos(prsAngle) * 3.4, -45 + Math.sin(prsAngle) * 3.4);
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(-109, -45, 0.75, 0, Math.PI * 2);
    ctx.fill();

    const prsLedAlpha = 0.5 + 0.45 * Math.sin(time * 2.2);
    ctx.fillStyle = `rgba(52, 211, 153, ${prsLedAlpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(-105.8, -48.3, 0.7, 0, Math.PI * 2);
    ctx.fill();

    const lvlRatio = 0.68 + 0.12 * Math.sin(time * 1.2);
    const lvlH = 8.0 * lvlRatio;
    ctx.fillStyle = '#10b981';
    ctx.fillRect(-112.4, -28.6 - lvlH, 1.8, lvlH);

    // 1B. 四道隔断上的流量计动态浮标 + 顶部联机指示灯
    [-69, -23, 23, 69].forEach((dx, fIdx) => {
        const bobY = -35.5 + Math.sin(time * 1.9 + fIdx * 1.1) * 2.1;
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(dx, bobY, 0.9, 0, Math.PI * 2);
        ctx.fill();

        const partPulse = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(time * 2.4 + fIdx * 1.8));
        ctx.fillStyle = `rgba(56, 189, 248, ${partPulse.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(dx, -42.4, 0.75, 0, Math.PI * 2);
        ctx.fill();
    });

    // 2. 五舱胶囊玻璃液体动态层（1 号空舱无液体、无生物；顶灯红警闪烁、单舱屏平直线）
    WEST_PENTA_POD_BAYS.forEach((bay, bIdx) => {
        const bx = bay.bx;

        if (!bay.empty) {
            ctx.save();
            traceStadiumPath(ctx, bx, ycTop, ycBotGlass, 14);
            ctx.clip();

            ctx.save();
            ctx.translate(bx, 0);

            ctx.fillStyle = 'rgba(2, 24, 18, 0.72)';
            ctx.beginPath();
            ctx.arc(0, ycBotGlass, 14, 0.15, Math.PI - 0.15);
            ctx.closePath();
            ctx.fill();
            [-7, -2.5, 2, 6, 9].forEach((gx, k) => {
                ctx.fillStyle = (k % 2 === 0) ? '#064e3b' : '#115e59';
                ctx.beginPath();
                ctx.arc(gx, 31.2 + (k % 3) * 0.7, 0.8, 0, Math.PI * 2);
                ctx.fill();
            });

            ctx.save();
            ctx.translate(0, 31.5);
            ctx.rotate(time * 1.2 + bay.seed);
            ctx.fillStyle = '#e2e8f0';
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 0.45;
            ctx.beginPath();
            ctx.roundRect ? ctx.roundRect(-2.2, -0.65, 4.4, 1.3, 0.65) : ctx.rect(-2.2, -0.65, 4.4, 1.3);
            ctx.fill();
            ctx.stroke();
            ctx.restore();

            ctx.save();
            ctx.translate(0, -1.5);
            if (bay.creature === 'demon') {
                drawQuadPodDemonFull(ctx, time, bay.seed);
            } else {
                drawQuadPodCerberusFull(ctx, time, bay.seed);
            }
            ctx.restore();

            const fluidAlpha = 0.17 + 0.03 * Math.sin(time * 1.4 + bay.seed);
            const fGrad = ctx.createLinearGradient(0, -34, 0, 36);
            fGrad.addColorStop(0, `rgba(52, 211, 153, ${(fluidAlpha * 0.8).toFixed(3)})`);
            fGrad.addColorStop(0.55, `rgba(16, 185, 129, ${(fluidAlpha * 1.1).toFixed(3)})`);
            fGrad.addColorStop(1, `rgba(4, 47, 46, ${(fluidAlpha * 1.65).toFixed(3)})`);
            ctx.fillStyle = fGrad;
            ctx.fillRect(-15, -34, 30, 72);

            const menY = -33.0 + Math.sin(time * 1.5 + bay.seed) * 0.6;
            ctx.fillStyle = 'rgba(209, 250, 229, 0.22)';
            ctx.fillRect(-15, -43, 30, menY + 43);
            ctx.strokeStyle = 'rgba(167, 243, 208, 0.72)';
            ctx.lineWidth = 0.85;
            ctx.beginPath();
            ctx.moveTo(-13.5, menY - 0.9);
            ctx.quadraticCurveTo(0, menY + 1.6, 13.5, menY - 0.9);
            ctx.stroke();

            ctx.strokeStyle = 'rgba(110, 231, 183, 0.24)';
            ctx.lineWidth = 0.65;
            [0, 1, 2].forEach(sIdx => {
                const flowY = ((time * 5.5 + sIdx * 22 + bay.seed * 7) % 60) - 28;
                ctx.beginPath();
                ctx.moveTo(-9 + sIdx * 4.5, flowY + 8);
                ctx.quadraticCurveTo(-5.5 + sIdx * 5.0, flowY, -8.5 + sIdx * 4.5, flowY - 8);
                ctx.stroke();
            });

            ctx.strokeStyle = `rgba(167, 243, 208, ${(0.22 + 0.12 * Math.sin(time * 1.7 + bay.seed)).toFixed(2)})`;
            ctx.lineWidth = 0.75;
            ctx.beginPath();
            ctx.arc(Math.sin(time * 1.1 + bay.seed) * 2.0, 25, 8.2, 0.35, Math.PI - 0.35);
            ctx.stroke();

            [[-12.6, -12], [-12.8, 6], [12.6, -4], [12.7, 14], [-9, 27], [8.5, 28]].forEach(([wx, wy]) => {
                ctx.fillStyle = 'rgba(209, 250, 229, 0.45)';
                ctx.beginPath();
                ctx.arc(wx, wy, 0.6, 0, Math.PI * 2);
                ctx.fill();
            });

            for (let p = 0; p < 6; p++) {
                const px = Math.sin(time * 0.45 + p * 1.7 + bay.seed) * 10;
                const py = -25 + ((time * 3.2 + p * 11 + bay.seed * 5) % 56);
                ctx.fillStyle = 'rgba(167, 243, 208, 0.42)';
                ctx.fillRect(px, py, 1.0, 1.0);
            }

            [
                { ox: -9.0, r: 1.8, off: 0.05 },
                { ox: 9.5, r: 1.3, off: 0.22 },
                { ox: -4.0, r: 2.1, off: 0.41 },
                { ox: 6.5, r: 1.1, off: 0.58 },
                { ox: -10.5, r: 1.25, off: 0.74 },
                { ox: 3.5, r: 1.5, off: 0.89 }
            ].forEach((b, idx) => {
                const prog = ((time / 6.0) + b.off + bay.seed * 0.1) % 1;
                const by = 32 - prog * 63;
                const bxWob = b.ox + Math.sin(time * 1.8 + idx * 1.3) * 1.1;
                ctx.fillStyle = 'rgba(167, 243, 208, 0.48)';
                ctx.strokeStyle = 'rgba(236, 253, 245, 0.78)';
                ctx.lineWidth = 0.5;
                ctx.beginPath();
                ctx.arc(bxWob, by, b.r * 0.62, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
            });
            for (let eb = 0; eb < 2; eb++) {
                const eProg = ((time / 4.8) + eb * 0.5 + bay.seed * 0.2) % 1;
                const ey = 21 - eProg * 52;
                const ex = Math.sin(time * 2.1 + eb * 2.0) * 1.4;
                ctx.fillStyle = 'rgba(254, 240, 138, 0.52)';
                ctx.beginPath();
                ctx.arc(ex, ey, 1.0 - eProg * 0.35, 0, Math.PI * 2);
                ctx.fill();
            }

            ctx.restore();
            ctx.restore();
        }

        // 2K) 玻璃高光带 + 玻璃胶囊描边
        ctx.strokeStyle = bay.empty ? 'rgba(224, 242, 254, 0.22)' : 'rgba(224, 242, 254, 0.38)';
        ctx.lineWidth = 1.3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(bx, ycTop, 12.4, Math.PI * 1.20, Math.PI, true);
        ctx.lineTo(bx - 12.4, ycBotGlass);
        ctx.arc(bx, ycBotGlass, 12.4, Math.PI, Math.PI * 0.78, true);
        ctx.stroke();

        ctx.strokeStyle = bay.empty ? 'rgba(148, 163, 184, 0.45)' : 'rgba(167, 243, 208, 0.62)';
        ctx.lineWidth = 0.75;
        traceStadiumPath(ctx, bx, ycTop, ycBotGlass, 15);
        ctx.stroke();

        // 2L) 顶板状态主灯 + 副遥测小灯（空舱为主灯红闪告警 + 副灯离线暗红）
        const sx = bx - 10.0, sy = 38.0;
        if (bay.empty) {
            const alertBlink = 0.5 + 0.5 * Math.sin(time * 4.5);
            ctx.fillStyle = `rgba(239, 68, 68, ${(0.18 + 0.32 * alertBlink).toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(bx, -45.5, 2.5, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = alertBlink > 0.45 ? '#ef4444' : '#991b1b';
            ctx.beginPath();
            ctx.arc(bx, -45.5, 1.15, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
            ctx.beginPath();
            ctx.arc(bx - 0.35, -45.85, 0.32, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#450a0a';
            ctx.beginPath();
            ctx.arc(bx + 5.2, -45.5, 0.72, 0, Math.PI * 2);
            ctx.fill();

            // 2M) 空舱 20x8 小屏：红色闪烁灯 + 平直生命线
            ctx.fillStyle = alertBlink > 0.45 ? '#ef4444' : '#7f1d1d';
            ctx.beginPath();
            ctx.arc(sx + 18.2, sy + 1.85, 0.75, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = 'rgba(248, 113, 113, 0.85)';
            ctx.lineWidth = 0.65;
            ctx.beginPath();
            ctx.moveTo(sx + 1.2, sy + 4.35);
            ctx.lineTo(sx + 18.8, sy + 4.35);
            ctx.stroke();

            const flatDotX = sx + 1.2 + ((time * 8.0) % 17.6);
            ctx.fillStyle = '#fecaca';
            ctx.beginPath();
            ctx.arc(flatDotX, sy + 4.35, 0.6, 0, Math.PI * 2);
            ctx.fill();
        } else {
            const ledPulse = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(time * 2.1 + bay.seed));
            ctx.fillStyle = `rgba(16, 185, 129, ${(0.26 * ledPulse).toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(bx, -45.5, 2.5, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = ledPulse > 0.75 ? '#34d399' : '#059669';
            ctx.beginPath();
            ctx.arc(bx, -45.5, 1.15, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
            ctx.beginPath();
            ctx.arc(bx - 0.35, -45.85, 0.35, 0, Math.PI * 2);
            ctx.fill();

            const linkOn = Math.sin(time * 2.8 + bIdx * 1.55) > -0.1;
            ctx.fillStyle = linkOn ? '#38bdf8' : '#0c4a6e';
            ctx.beginPath();
            ctx.arc(bx + 5.2, -45.5, 0.72, 0, Math.PI * 2);
            ctx.fill();

            // 2M) 内置 20x8 蓝屏动态生命体征波形 + 脉动状态灯
            const scrPulse = 0.5 + 0.5 * Math.sin(time * 3.2 - bay.seed);
            ctx.fillStyle = scrPulse > 0.4 ? '#34d399' : '#065f46';
            ctx.beginPath();
            ctx.arc(sx + 18.2, sy + 1.85, 0.75, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 0.7;
            ctx.beginPath();
            for (let wx = 1.2; wx <= 18.8; wx += 1.1) {
                const phase = (wx * 0.55 - time * 3.2 + bay.seed) % (Math.PI * 2);
                const spike = Math.exp(-Math.pow(Math.sin(phase), 2) * 12) * 1.25 * Math.cos(phase);
                const wy = sy + 4.35 - spike;
                if (wx === 1.2) ctx.moveTo(sx + wx, wy);
                else ctx.lineTo(sx + wx, wy);
            }
            ctx.stroke();
        }
    });

    // 3. 中央共用主控屏：橙色部分清空状态（代表 1 个舱清空，其余 4 个舱正常）
    const pressKpa = Math.round(104 + 2 * Math.sin(time * 0.9));
    const avgHr = Math.round(69 + 2.2 * Math.sin(time * 0.85));
    const avgO2 = Math.round(97 + 0.8 * Math.sin(time * 0.45));
    const tempC = (3.8 + 0.14 * Math.sin(time * 0.55)).toFixed(1);

    const mainBeacon = 0.5 + 0.5 * Math.sin(time * 2.3);
    ctx.fillStyle = `rgba(245, 158, 11, ${(0.25 + 0.35 * mainBeacon).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(-18.2, 55.2, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = mainBeacon > 0.4 ? '#fbbf24' : '#d97706';
    ctx.beginPath();
    ctx.arc(-18.2, 55.2, 0.75, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = 'bold 2.4px monospace';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fed7aa';
    ctx.fillText('ABYSS-05 4/5', -16.6, 55.25);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#fb923c';
    ctx.fillText(`${pressKpa}kPa`, 9.8, 55.25);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#fdba74';
    ctx.fillText(`HR:${avgHr} O2:${avgO2}%`, -18.8, 58.15);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#fde68a';
    ctx.fillText(`${tempC}C`, 9.8, 58.15);

    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    for (let lx = -18.6; lx <= 9.2; lx += 1.0) {
        const ph = (lx * 0.45 - time * 3.0) % (Math.PI * 2);
        const amp = Math.exp(-Math.pow(Math.sin(ph), 2) * 10) * 1.15 * Math.cos(ph);
        const ly = 60.85 - amp;
        if (lx === -18.6) ctx.moveTo(lx, ly);
        else ctx.lineTo(lx, ly);
    }
    ctx.stroke();

    const scanProg = (time * 0.42) % 1;
    const scanX = -18.6 + scanProg * 27.8;
    ctx.fillStyle = 'rgba(253, 186, 116, 0.90)';
    ctx.beginPath();
    ctx.arc(scanX, 60.85, 0.7, 0, Math.PI * 2);
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#fb923c';
    ctx.fillText('1-BAY CLR', -18.8, 63.65);

    WEST_PENTA_POD_BAYS.forEach((bay, bIdx) => {
        const lx = -2.0 + bIdx * 2.4;
        if (bay.empty) {
            ctx.fillStyle = Math.sin(time * 4.5) > 0 ? '#ef4444' : '#7f1d1d';
        } else {
            const p = 0.5 + 0.5 * Math.sin(time * 2.5 + bay.seed);
            ctx.fillStyle = p > 0.45 ? '#34d399' : '#047857';
        }
        ctx.beginPath();
        ctx.arc(lx, 63.55, 0.74, 0, Math.PI * 2);
        ctx.fill();
    });

    const bioAlpha = 0.24 + 0.24 * Math.sin(time * 2.2);
    ctx.strokeStyle = `rgba(245, 158, 11, ${bioAlpha.toFixed(2)})`;
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.arc(15.2, 59.3, 3.6, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = Math.sin(time * 2.6) > 0 ? '#fb923c' : '#7c2d12';
    ctx.beginPath();
    ctx.arc(18.5, 55.2, 0.65, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

function drawWestPentaIncubationUnit(ctx, cx, cy, unitAngle, time = 0) {
    drawWestPentaIncubationUnitStatic(ctx, cx, cy, unitAngle);
    drawWestPentaIncubationUnitDynamic(ctx, cx, cy, unitAngle, time);
}

function getWestPentaIncubationUnitObstacle() {
    const cx = 1018.93, cy = 712.87;
    const unitAngle = 1.4048;
    const cosA = Math.cos(unitAngle);
    const sinA = Math.sin(unitAngle);
    const halfW = 114; // 228 / 2
    const halfH = 57;  // 114 / 2

    const worldPts = [
        { x: -halfW, y: -halfH },
        { x: halfW, y: -halfH },
        { x: halfW, y: halfH },
        { x: -halfW, y: halfH }
    ].map(p => ({
        x: +(cx + p.x * cosA - p.y * sinA).toFixed(2),
        y: +(cy + p.x * sinA + p.y * cosA).toFixed(2)
    }));

    return {
        type: 'solid',
        cx: cx,
        cy: cy,
        points: worldPts,
        label: 'WEST PENTA INCUBATION UNIT',
        displayName: 'ABYSS SPECIMEN PENTA-INCUBATOR',
        hideLabel: true,
        draw: (ctx) => {
            const camX = Math.max(0, window.cameraX || 0);
            const camY = Math.max(0, window.cameraY || 0);
            const vw = window.innerWidth || 1920;
            const vh = window.innerHeight || 1080;
            if (cx + 220 < camX || cx - 220 > camX + vw || cy + 220 < camY || cy - 220 > camY + vh) return;

            const cacheKey = '__westPentaIncubationUnitV2_' + cx + '_' + cy;
            if (!window[cacheKey]) {
                const SS = 2; // 2026-11-21 优化：静态缓存超采样 4→2（源像素减 4 倍，drawImage 大降；2x 仍超采样，细字无损）;
                const cw = 360, ch = 360;
                const off = document.createElement('canvas');
                off.width = cw * SS;
                off.height = ch * SS;
                const octx = off.getContext('2d');
                octx.save();
                octx.scale(SS, SS);
                octx.translate(cw / 2 - cx, ch / 2 - cy);
                drawWestPentaIncubationUnitStatic(octx, cx, cy, unitAngle);
                octx.restore();
                // 2026-11-22 优化：2x 下采样一次烘焙进逻辑尺寸缓存（烘焙一次 + 每帧 1:1）。
                const baked = document.createElement('canvas');
                baked.width = cw; baked.height = ch;
                const bctx = baked.getContext('2d');
                bctx.imageSmoothingEnabled = true;
                bctx.imageSmoothingQuality = 'high';
                bctx.drawImage(off, 0, 0, cw, ch);
                window[cacheKey] = { canvas: baked, w: cw, h: ch };
            }
            const c = window[cacheKey];
            const time = Date.now() * 0.001;
            ctx.save();
            ctx.imageSmoothingEnabled = false; // 2026-11-22 优化：静态缓存已烘焙到逻辑尺寸，每帧只是 1:1 平铺，不需要重采样——关掉平滑，强制走最便宜的平铺路径（烘焙一次 + 每帧 1:1）。
            ctx.drawImage(c.canvas, cx - c.w / 2, cy - c.h / 2, c.w, c.h);
            drawWestPentaIncubationUnitDynamic(ctx, cx, cy, unitAngle, time);
            ctx.restore();
        }
    };
}

const WEST_HEPTA_POD_BAYS = [
    { idx: 1, bx: -138, creature: 'demon', spec: 'SPEC-01', name: '样本-01 · 恶魔', hr: 62, o2: 98, seed: 0.0, fillPct: 0.84, empty: false },
    { idx: 2, bx: -92, creature: 'cerberus', spec: 'SPEC-02', name: '样本-02 · 地狱三头犬', hr: 74, o2: 96, seed: 1.6, fillPct: 0.90, empty: false },
    { idx: 3, bx: -46, creature: 'demon', spec: 'SPEC-03', name: '样本-03 · 恶魔', hr: 58, o2: 99, seed: 3.1, fillPct: 0.78, empty: false },
    { idx: 4, bx: 0, creature: 'cerberus', spec: 'SPEC-04', name: '样本-04 · 地狱三头犬', hr: 81, o2: 95, seed: 4.7, fillPct: 0.88, empty: false },
    { idx: 5, bx: 46, creature: 'demon', spec: 'SPEC-05', name: '样本-05 · 恶魔', hr: 66, o2: 97, seed: 6.2, fillPct: 0.82, empty: false },
    { idx: 6, bx: 92, creature: 'cerberus', spec: 'SPEC-06', name: '样本-06 · 地狱三头犬', hr: 77, o2: 96, seed: 7.8, fillPct: 0.86, empty: false },
    { idx: 7, bx: 138, creature: null, spec: 'SPEC-07', name: '样本-07 · 空舱', hr: 0, o2: 0, seed: 9.4, fillPct: 0.0, empty: true }
];

function drawWestHeptaIncubationUnitStatic(ctx, cx, cy, unitAngle) {
    // 0.7x 七联胶囊连体单元 318x114 @ (1108.81, 1227.69)，x ∈ [-159, +159], y ∈ [-57, +57]
    const ycTop = -27.5;
    const ycBotOuter = 29.5;
    const ycBotGlass = 22.0;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(unitAngle);

    // 1. 地面淡淡的溅洒渍 + 阴影 + Ø10 地漏 + 短排水管 (按半长 159 平移)
    [
        { x: -162, y: 26, rx: 11, ry: 7.5 },
        { x: -45, y: 63, rx: 13, ry: 4.5 },
        { x: 116, y: 62, rx: 9, ry: 3.8 }
    ].forEach(sp => {
        ctx.fillStyle = 'rgba(16, 185, 129, 0.08)';
        ctx.beginPath();
        ctx.ellipse(sp.x, sp.y, sp.rx, sp.ry, 0.2, 0, Math.PI * 2);
        ctx.fill();
    });

    ctx.fillStyle = 'rgba(2, 10, 8, 0.56)';
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(-161, -58, 322, 118, 3) : ctx.rect(-161, -58, 322, 118);
    ctx.fill();

    // 地漏 Ø10 + 周围格栅 (按半长 159 平移 -> 局部 (-158.96, 25.26))
    const drainX = -158.96, drainY = 25.26;
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 0.65;
    ctx.fillRect(drainX - 6.5, drainY - 6.5, 13, 13);
    ctx.strokeRect(drainX - 6.5, drainY - 6.5, 13, 13);
    for (let gx = -4; gx <= 4; gx += 2.6) {
        ctx.beginPath();
        ctx.moveTo(drainX + gx, drainY - 5.5); ctx.lineTo(drainX + gx, drainY + 5.5);
        ctx.stroke();
    }
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.arc(drainX, drainY, 5.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.arc(drainX, drainY, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // 排水管（基座西端向南/西接地漏）
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-158, 50); ctx.lineTo(-164.5, 50); ctx.lineTo(-164.5, drainY); ctx.lineTo(drainX, drainY);
    ctx.stroke();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(-158, 50); ctx.lineTo(-164.5, 50); ctx.lineTo(-164.5, drainY); ctx.lineTo(drainX, drainY);
    ctx.stroke();

    // 2. 顶部接墙短管区（移到东端 x = 146, 153.5，总高 12px 以内）
    [
        { x: 146, w: 5.0, c1: '#475569', c2: '#e2e8f0' },
        { x: 153.5, w: 3.6, c1: '#334155', c2: '#94a3b8' }
    ].forEach(p => {
        ctx.fillStyle = p.c1;
        ctx.fillRect(p.x - p.w / 2, -63.0, p.w, 7.0);
        ctx.fillStyle = p.c2;
        ctx.fillRect(p.x - p.w * 0.25, -63.0, p.w * 0.5, 7.0);
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 0.65;
        ctx.strokeRect(p.x - p.w / 2, -63.0, p.w, 7.0);
    });
    ctx.fillStyle = '#94a3b8';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.55;
    ctx.fillRect(142.5, -60.2, 14, 2.0);
    ctx.strokeRect(142.5, -60.2, 14, 2.0);

    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 0.7;
    ctx.fillRect(141.5, -64.0, 22.0, 2.8);
    ctx.strokeRect(141.5, -64.0, 22.0, 2.8);

    // 3. 调平脚 (4个) + 共用基座条 (318x16 @ x ∈ [-159, +159], y ∈ [+41, +57])
    [[-156, -56], [150, -56], [-156, 56], [150, 56]].forEach(([fx, fy]) => {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(fx, fy, 6, 2.5);
        ctx.fillStyle = '#64748b';
        ctx.fillRect(fx + 1, fy + 0.5, 4, 1.5);
    });

    const baseGrad = ctx.createLinearGradient(0, 41, 0, 57);
    baseGrad.addColorStop(0, '#475569');
    baseGrad.addColorStop(0.55, '#94a3b8');
    baseGrad.addColorStop(1, '#334155');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(-159, 41, 318, 16);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.0;
    ctx.strokeRect(-159, 41, 318, 16);

    // 基座条南沿警示斜纹 (y ∈ [53.8, 56.6])
    ctx.save();
    ctx.beginPath();
    ctx.rect(-157, 53.8, 314, 2.8);
    ctx.clip();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-157, 53.8, 314, 2.8);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.2;
    for (let sx = -160; sx <= 160; sx += 5) {
        ctx.beginPath();
        ctx.moveTo(sx, 56.8); ctx.lineTo(sx + 3.2, 53.6);
        ctx.stroke();
    }
    ctx.restore();

    // 基座南沿线缆束（2 根 1px 线 + 卡扣 + 格兰头，东端北折至接线法兰）
    [57.8, 59.4].forEach((cyLine, idx) => {
        const ox = idx === 0 ? 160.2 : 161.8;
        ctx.strokeStyle = idx === 0 ? '#334155' : '#0284c7';
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(-152, cyLine);
        ctx.lineTo(ox, cyLine);
        ctx.lineTo(ox, -62.5);
        ctx.stroke();
    });
    [
        { x: -124, y: 56.8, w: 4.5, h: 3.4 },
        { x: -23, y: 56.8, w: 4.5, h: 3.4 },
        { x: 114, y: 56.8, w: 4.5, h: 3.4 },
        { x: 159.2, y: 4, w: 3.4, h: 4.5 }
    ].forEach(cl => {
        ctx.fillStyle = '#cbd5e1';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 0.55;
        ctx.fillRect(cl.x, cl.y, cl.w, cl.h);
        ctx.strokeRect(cl.x, cl.y, cl.w, cl.h);
    });
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(157.5, 55.2, 3.2, 3.6);

    // 4. 顶部总管 (y ∈ [-56, -52])
    const hdrGrad = ctx.createLinearGradient(0, -56, 0, -52);
    hdrGrad.addColorStop(0, '#64748b');
    hdrGrad.addColorStop(0.45, '#f1f5f9');
    hdrGrad.addColorStop(1, '#334155');
    ctx.fillStyle = hdrGrad;
    ctx.fillRect(-147, -56, 302, 4.0);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.7;
    ctx.strokeRect(-147, -56, 302, 4.0);

    // 保温带
    [-103, 103].forEach(ix => {
        ctx.fillStyle = '#475569';
        ctx.fillRect(ix - 5, -56.4, 10, 4.8);
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 0.5;
        for (let sx = ix - 4; sx <= ix + 4; sx += 2) {
            ctx.beginPath(); ctx.moveTo(sx, -56.4); ctx.lineTo(sx - 1, -51.6); ctx.stroke();
        }
    });

    // 西端压力表 (Ø10 -> r=5 @ -154, -45) + 竖向液位条 (3x9.5 @ -158, -37.5)
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-147, -54); ctx.lineTo(-154, -54); ctx.lineTo(-154, -45);
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.arc(-154, -45, 5.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.arc(-154, -45, 3.5, -0.4, 0.9);
    ctx.stroke();
    ctx.font = 'bold 2.4px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#38bdf8';
    ctx.fillText('PRS', -154, -42.6);

    ctx.fillStyle = '#041f18';
    ctx.fillRect(-158, -37.5, 3, 9.5);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 0.55;
    ctx.strokeRect(-158, -37.5, 3, 9.5);

    // 5. 六道舱间 3px 隔断 + 6 个小手轮阀门 (Ø8 @ x = -115, -69, -23, +23, +69, +115) + 流量计
    [-115, -69, -23, 23, 69, 115].forEach(dx => {
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(dx - 1.5, -44, 3.0, 85);
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 0.7;
        ctx.strokeRect(dx - 1.5, -44, 3.0, 85);

        ctx.fillStyle = '#475569';
        ctx.beginPath();
        ctx.moveTo(dx - 4.5, 41); ctx.lineTo(dx + 4.5, 41); ctx.lineTo(dx, 35); ctx.closePath();
        ctx.fill();

        [-30, -14, 2, 18, 34].forEach(ry => {
            ctx.fillStyle = '#0f172a';
            ctx.beginPath();
            ctx.arc(dx, ry, 0.75, 0, Math.PI * 2);
            ctx.fill();
        });

        ctx.fillStyle = '#082f49';
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 0.5;
        ctx.fillRect(dx - 1.5, -40, 3.0, 9);
        ctx.strokeRect(dx - 1.5, -40, 3.0, 9);

        ctx.fillStyle = '#64748b';
        ctx.fillRect(dx - 2.5, -56.5, 5, 5.5);
        drawQuadPodSmallValve(ctx, dx, -54);
    });

    // 6. 七舱胶囊主体（1–6 号有液体与生物；7 号最下面为空舱：无液体、无生物、释放闸颠倒、红警屏幕）
    WEST_HEPTA_POD_BAYS.forEach(bay => {
        const bx = bay.bx;

        // 3px 短支管 + 接口环 + 泄压阀 + 加液口
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(bx - 1.5, -52.5, 3, 5.0);
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 0.6;
        ctx.strokeRect(bx - 1.5, -52.5, 3, 5.0);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(bx - 3.5, -49.6, 7, 2.0);
        ctx.strokeRect(bx - 3.5, -49.6, 7, 2.0);

        ctx.fillStyle = '#64748b';
        ctx.fillRect(bx - 14.5, -50.2, 2.2, 3.8);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(bx - 15.0, -51.2, 3.2, 1.4);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(bx + 12.2, -49.5, 2.6, 2.8);
        ctx.fillStyle = bay.empty ? '#ef4444' : '#38bdf8';
        ctx.beginPath();
        ctx.arc(bx + 13.5, -50.2, 1.3, 0, Math.PI * 2);
        ctx.fill();

        // 6A) 第 1 层：6px 厚实心不锈钢外壳胶囊 (r=21)
        const shellGrad = ctx.createLinearGradient(bx - 21, 0, bx + 21, 0);
        shellGrad.addColorStop(0, '#334155');
        shellGrad.addColorStop(0.16, '#94a3b8');
        shellGrad.addColorStop(0.32, '#e2e8f0');
        shellGrad.addColorStop(0.68, '#94a3b8');
        shellGrad.addColorStop(0.86, '#475569');
        shellGrad.addColorStop(1, '#1e293b');
        ctx.fillStyle = shellGrad;
        traceStadiumPath(ctx, bx, ycTop, ycBotOuter, 21);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.15;
        ctx.stroke();

        ctx.strokeStyle = 'rgba(248, 250, 252, 0.48)';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.arc(bx, ycTop, 19.7, Math.PI * 0.96, Math.PI * 1.75, false);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(bx - 19.7, ycTop); ctx.lineTo(bx - 19.7, ycBotOuter);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(bx + 19.7, ycTop); ctx.lineTo(bx + 19.7, ycBotOuter);
        ctx.arc(bx, ycBotOuter, 19.7, 0, Math.PI * 0.85, false);
        ctx.stroke();

        [-14, 4, 20].forEach(ribY => {
            [-18.0, 18.0].forEach(rx => {
                ctx.fillStyle = '#0f172a';
                ctx.beginPath();
                ctx.arc(bx + rx, ribY, 0.85, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#cbd5e1';
                ctx.beginPath();
                ctx.arc(bx + rx - 0.25, ribY - 0.25, 0.35, 0, Math.PI * 2);
                ctx.fill();
            });
        });

        ctx.save();
        traceStadiumPath(ctx, bx, ycTop, ycBotOuter, 20.4);
        ctx.clip();
        const capGrad = ctx.createLinearGradient(0, -48.5, 0, -40);
        capGrad.addColorStop(0, '#f1f5f9');
        capGrad.addColorStop(0.55, '#94a3b8');
        capGrad.addColorStop(1, '#475569');
        ctx.fillStyle = capGrad;
        ctx.beginPath();
        ctx.arc(bx, ycTop, 20.5, Math.PI, 0, false);
        ctx.quadraticCurveTo(bx, -41.0, bx - 20.5, -42.5);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 0.65;
        ctx.stroke();
        for (let b = 0; b < 6; b++) {
            const ba = Math.PI * (1.14 + b * 0.144);
            ctx.fillStyle = '#e2e8f0';
            ctx.beginPath();
            ctx.arc(bx + Math.cos(ba) * 18.2, ycTop + Math.sin(ba) * 18.2, 0.8, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();

        ctx.fillStyle = '#1e293b';
        traceStadiumPath(ctx, bx, ycTop, ycBotGlass, 16.8);
        ctx.fill();
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 0.65;
        traceStadiumPath(ctx, bx, ycTop, ycBotGlass, 16.0);
        ctx.stroke();

        // 6B) 第 2 层：玻璃胶囊 (r=15)
        ctx.fillStyle = bay.empty ? '#04080a' : '#031712';
        traceStadiumPath(ctx, bx, ycTop, ycBotGlass, 15);
        ctx.fill();
        ctx.strokeStyle = bay.empty ? '#64748b' : '#6ee7b7';
        ctx.lineWidth = 0.75;
        ctx.stroke();

        // 6C) 第 3 层：空舱无液体（暗色干燥内腔）；其余舱保持翡翠营养液底衬 (r=14)
        if (bay.empty) {
            const dryGrad = ctx.createLinearGradient(bx - 14, 0, bx + 14, 0);
            dryGrad.addColorStop(0, '#020608');
            dryGrad.addColorStop(0.5, '#0b1215');
            dryGrad.addColorStop(1, '#020608');
            ctx.fillStyle = dryGrad;
            traceStadiumPath(ctx, bx, ycTop, ycBotGlass, 14);
            ctx.fill();

            ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
            ctx.lineWidth = 0.5;
            for (let ty = -24; ty <= 18; ty += 10.5) {
                ctx.beginPath();
                ctx.moveTo(bx - 13.0, ty); ctx.lineTo(bx - 10.2, ty);
                ctx.moveTo(bx + 10.2, ty); ctx.lineTo(bx + 13.0, ty);
                ctx.stroke();
            }
        } else {
            const liqGrad = ctx.createLinearGradient(0, -41.5, 0, 36);
            liqGrad.addColorStop(0, '#065f46');
            liqGrad.addColorStop(0.5, '#044736');
            liqGrad.addColorStop(1, '#02221a');
            ctx.fillStyle = liqGrad;
            traceStadiumPath(ctx, bx, ycTop, ycBotGlass, 14);
            ctx.fill();

            ctx.strokeStyle = 'rgba(52, 211, 153, 0.18)';
            ctx.lineWidth = 0.5;
            for (let ty = -24; ty <= 18; ty += 10.5) {
                ctx.beginPath();
                ctx.moveTo(bx - 13.0, ty); ctx.lineTo(bx - 10.2, ty);
                ctx.moveTo(bx + 10.2, ty); ctx.lineTo(bx + 13.0, ty);
                ctx.stroke();
            }
        }

        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(bx + 17.5, 6, 4.2, 2.0);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(bx + 20.4, 4.6, 1.4, 1.4);

        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        ctx.moveTo(bx - 9.5, -44.2); ctx.lineTo(bx - 9.5, -27);
        ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#cbd5e1';
        ctx.beginPath();
        ctx.arc(bx - 9.5, -44.6, 1.85, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 6D) 内置底部小屏 20x8（空舱显示红/橙警框 + SPEC-07 + EMPTY；其余显示蓝框 + STABLE）
        const sx = bx - 10.0, sy = 38.0;
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 0.55;
        ctx.fillRect(sx - 0.8, sy - 0.6, 21.6, 9.2);
        ctx.strokeRect(sx - 0.8, sy - 0.6, 21.6, 9.2);

        ctx.fillStyle = bay.empty ? '#26080a' : '#06263d';
        ctx.fillRect(sx, sy, 20, 8);
        ctx.strokeStyle = bay.empty ? '#ef4444' : '#38bdf8';
        ctx.lineWidth = 0.7;
        ctx.strokeRect(sx, sy, 20, 8);

        ctx.font = 'bold 2.4px monospace';
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'left';
        ctx.fillStyle = bay.empty ? '#fecaca' : '#bae6fd';
        ctx.fillText(bay.spec, sx + 0.9, sy + 1.85);

        ctx.textAlign = 'center';
        ctx.fillStyle = bay.empty ? '#f87171' : '#34d399';
        ctx.fillText(bay.empty ? 'EMPTY' : 'STABLE', bx, sy + 6.55);

        // 6E) 胶囊颈部倒 C 手动释放闸（7 号空舱上下颠倒，弧顶朝向舱体侧）
        drawQuadPodReleaseGate(ctx, bx, -51.6, !!bay.empty);
    });

    // 7. UNIT-07 框架小标牌 + 中央共用总控屏 (40x12)
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-11.5, 48.2, 23, 3.8);
    ctx.font = 'bold 2.4px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText('UNIT-07', 0, 50.1);

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-21.5, 52.4, 43, 14.0);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(-21.5, 52.4, 43, 14.0);

    ctx.fillStyle = '#1f1203';
    ctx.fillRect(-20, 53.6, 40, 11.6);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 0.75;
    ctx.strokeRect(-20, 53.6, 40, 11.6);

    ctx.strokeStyle = 'rgba(245, 158, 11, 0.25)';
    ctx.lineWidth = 0.45;
    ctx.beginPath();
    ctx.moveTo(-19.5, 56.6); ctx.lineTo(19.5, 56.6);
    ctx.moveTo(10.6, 54.0); ctx.lineTo(10.6, 64.8);
    ctx.stroke();

    const bhX = 15.2, bhY = 59.3;
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 0.65;
    [0, 1, 2].forEach(k => {
        const a = -Math.PI / 2 + k * (Math.PI * 2 / 3);
        ctx.beginPath();
        ctx.arc(bhX + Math.cos(a) * 1.35, bhY + Math.sin(a) * 1.35, 1.45, 0, Math.PI * 2);
        ctx.stroke();
    });
    ctx.fillStyle = '#1f1203';
    ctx.beginPath();
    ctx.arc(bhX, bhY, 0.85, 0, Math.PI * 2);
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 2.4px monospace';
    ctx.fillStyle = '#fb923c';
    ctx.fillText('BIO-7', 15.2, 63.7);

    ctx.restore();
}

// 2026-11-21 动态层节流缓存：每 0.1s 重绘一次进离屏缓存，其余帧直接贴图（见 __dynDrawCached）。
function drawWestHeptaIncubationUnitDynamic(ctx, cx, cy, unitAngle, time) {
    __dynDrawCached(ctx, 'drawWestHeptaIncubationUnitDynamic', 440, 440, cx, cy, (octx) => drawWestHeptaIncubationUnitDynamicImpl(octx, cx, cy, unitAngle, time));
}
function drawWestHeptaIncubationUnitDynamicImpl(ctx, cx, cy, unitAngle, time) {
    const ycTop = -27.5;
    const ycBotGlass = 22.0;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(unitAngle);

    // 1. 西端压力表指针 (@ -154, -45) + 竖向液位条 (@ -158, -37.5)
    const prsAngle = -0.5 + 0.16 * Math.sin(time * 1.8);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-154, -45);
    ctx.lineTo(-154 + Math.cos(prsAngle) * 3.4, -45 + Math.sin(prsAngle) * 3.4);
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(-154, -45, 0.75, 0, Math.PI * 2);
    ctx.fill();

    const prsLedAlpha = 0.5 + 0.45 * Math.sin(time * 2.2);
    ctx.fillStyle = `rgba(52, 211, 153, ${prsLedAlpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(-150.8, -48.3, 0.7, 0, Math.PI * 2);
    ctx.fill();

    const lvlRatio = 0.68 + 0.12 * Math.sin(time * 1.2);
    const lvlH = 8.0 * lvlRatio;
    ctx.fillStyle = '#10b981';
    ctx.fillRect(-157.4, -28.6 - lvlH, 1.8, lvlH);

    // 1B. 六道隔断上的流量计动态浮标 + 顶部联机指示灯
    [-115, -69, -23, 23, 69, 115].forEach((dx, fIdx) => {
        const bobY = -35.5 + Math.sin(time * 1.9 + fIdx * 1.1) * 2.1;
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(dx, bobY, 0.9, 0, Math.PI * 2);
        ctx.fill();

        const partPulse = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(time * 2.4 + fIdx * 1.8));
        ctx.fillStyle = `rgba(56, 189, 248, ${partPulse.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(dx, -42.4, 0.75, 0, Math.PI * 2);
        ctx.fill();
    });

    // 2. 七舱胶囊玻璃液体动态层（7 号空舱无液体、无生物；顶灯红警闪烁、单舱屏平直线）
    WEST_HEPTA_POD_BAYS.forEach((bay, bIdx) => {
        const bx = bay.bx;

        if (!bay.empty) {
            ctx.save();
            traceStadiumPath(ctx, bx, ycTop, ycBotGlass, 14);
            ctx.clip();

            ctx.save();
            ctx.translate(bx, 0);

            ctx.fillStyle = 'rgba(2, 24, 18, 0.72)';
            ctx.beginPath();
            ctx.arc(0, ycBotGlass, 14, 0.15, Math.PI - 0.15);
            ctx.closePath();
            ctx.fill();
            [-7, -2.5, 2, 6, 9].forEach((gx, k) => {
                ctx.fillStyle = (k % 2 === 0) ? '#064e3b' : '#115e59';
                ctx.beginPath();
                ctx.arc(gx, 31.2 + (k % 3) * 0.7, 0.8, 0, Math.PI * 2);
                ctx.fill();
            });

            ctx.save();
            ctx.translate(0, 31.5);
            ctx.rotate(time * 1.2 + bay.seed);
            ctx.fillStyle = '#e2e8f0';
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 0.45;
            ctx.beginPath();
            ctx.roundRect ? ctx.roundRect(-2.2, -0.65, 4.4, 1.3, 0.65) : ctx.rect(-2.2, -0.65, 4.4, 1.3);
            ctx.fill();
            ctx.stroke();
            ctx.restore();

            ctx.save();
            ctx.translate(0, -1.5);
            if (bay.creature === 'demon') {
                drawQuadPodDemonFull(ctx, time, bay.seed);
            } else {
                drawQuadPodCerberusFull(ctx, time, bay.seed);
            }
            ctx.restore();

            const fluidAlpha = 0.17 + 0.03 * Math.sin(time * 1.4 + bay.seed);
            const fGrad = ctx.createLinearGradient(0, -34, 0, 36);
            fGrad.addColorStop(0, `rgba(52, 211, 153, ${(fluidAlpha * 0.8).toFixed(3)})`);
            fGrad.addColorStop(0.55, `rgba(16, 185, 129, ${(fluidAlpha * 1.1).toFixed(3)})`);
            fGrad.addColorStop(1, `rgba(4, 47, 46, ${(fluidAlpha * 1.65).toFixed(3)})`);
            ctx.fillStyle = fGrad;
            ctx.fillRect(-15, -34, 30, 72);

            const menY = -33.0 + Math.sin(time * 1.5 + bay.seed) * 0.6;
            ctx.fillStyle = 'rgba(209, 250, 229, 0.22)';
            ctx.fillRect(-15, -43, 30, menY + 43);
            ctx.strokeStyle = 'rgba(167, 243, 208, 0.72)';
            ctx.lineWidth = 0.85;
            ctx.beginPath();
            ctx.moveTo(-13.5, menY - 0.9);
            ctx.quadraticCurveTo(0, menY + 1.6, 13.5, menY - 0.9);
            ctx.stroke();

            ctx.strokeStyle = 'rgba(110, 231, 183, 0.24)';
            ctx.lineWidth = 0.65;
            [0, 1, 2].forEach(sIdx => {
                const flowY = ((time * 5.5 + sIdx * 22 + bay.seed * 7) % 60) - 28;
                ctx.beginPath();
                ctx.moveTo(-9 + sIdx * 4.5, flowY + 8);
                ctx.quadraticCurveTo(-5.5 + sIdx * 5.0, flowY, -8.5 + sIdx * 4.5, flowY - 8);
                ctx.stroke();
            });

            ctx.strokeStyle = `rgba(167, 243, 208, ${(0.22 + 0.12 * Math.sin(time * 1.7 + bay.seed)).toFixed(2)})`;
            ctx.lineWidth = 0.75;
            ctx.beginPath();
            ctx.arc(Math.sin(time * 1.1 + bay.seed) * 2.0, 25, 8.2, 0.35, Math.PI - 0.35);
            ctx.stroke();

            [[-12.6, -12], [-12.8, 6], [12.6, -4], [12.7, 14], [-9, 27], [8.5, 28]].forEach(([wx, wy]) => {
                ctx.fillStyle = 'rgba(209, 250, 229, 0.45)';
                ctx.beginPath();
                ctx.arc(wx, wy, 0.6, 0, Math.PI * 2);
                ctx.fill();
            });

            for (let p = 0; p < 6; p++) {
                const px = Math.sin(time * 0.45 + p * 1.7 + bay.seed) * 10;
                const py = -25 + ((time * 3.2 + p * 11 + bay.seed * 5) % 56);
                ctx.fillStyle = 'rgba(167, 243, 208, 0.42)';
                ctx.fillRect(px, py, 1.0, 1.0);
            }

            [
                { ox: -9.0, r: 1.8, off: 0.05 },
                { ox: 9.5, r: 1.3, off: 0.22 },
                { ox: -4.0, r: 2.1, off: 0.41 },
                { ox: 6.5, r: 1.1, off: 0.58 },
                { ox: -10.5, r: 1.25, off: 0.74 },
                { ox: 3.5, r: 1.5, off: 0.89 }
            ].forEach((b, idx) => {
                const prog = ((time / 6.0) + b.off + bay.seed * 0.1) % 1;
                const by = 32 - prog * 63;
                const bxWob = b.ox + Math.sin(time * 1.8 + idx * 1.3) * 1.1;
                ctx.fillStyle = 'rgba(167, 243, 208, 0.48)';
                ctx.strokeStyle = 'rgba(236, 253, 245, 0.78)';
                ctx.lineWidth = 0.5;
                ctx.beginPath();
                ctx.arc(bxWob, by, b.r * 0.62, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
            });
            for (let eb = 0; eb < 2; eb++) {
                const eProg = ((time / 4.8) + eb * 0.5 + bay.seed * 0.2) % 1;
                const ey = 21 - eProg * 52;
                const ex = Math.sin(time * 2.1 + eb * 2.0) * 1.4;
                ctx.fillStyle = 'rgba(254, 240, 138, 0.52)';
                ctx.beginPath();
                ctx.arc(ex, ey, 1.0 - eProg * 0.35, 0, Math.PI * 2);
                ctx.fill();
            }

            ctx.restore();
            ctx.restore();
        }

        // 2K) 玻璃高光带 + 玻璃胶囊描边
        ctx.strokeStyle = bay.empty ? 'rgba(224, 242, 254, 0.22)' : 'rgba(224, 242, 254, 0.38)';
        ctx.lineWidth = 1.3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(bx, ycTop, 12.4, Math.PI * 1.20, Math.PI, true);
        ctx.lineTo(bx - 12.4, ycBotGlass);
        ctx.arc(bx, ycBotGlass, 12.4, Math.PI, Math.PI * 0.78, true);
        ctx.stroke();

        ctx.strokeStyle = bay.empty ? 'rgba(148, 163, 184, 0.45)' : 'rgba(167, 243, 208, 0.62)';
        ctx.lineWidth = 0.75;
        traceStadiumPath(ctx, bx, ycTop, ycBotGlass, 15);
        ctx.stroke();

        // 2L) 顶板状态主灯 + 副遥测小灯（空舱为主灯红闪告警 + 副灯熄灭）
        const sx = bx - 10.0, sy = 38.0;
        if (bay.empty) {
            const alertBlink = 0.5 + 0.5 * Math.sin(time * 4.5);
            ctx.fillStyle = `rgba(239, 68, 68, ${(0.18 + 0.32 * alertBlink).toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(bx, -45.5, 2.5, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = alertBlink > 0.45 ? '#ef4444' : '#991b1b';
            ctx.beginPath();
            ctx.arc(bx, -45.5, 1.15, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
            ctx.beginPath();
            ctx.arc(bx - 0.35, -45.85, 0.32, 0, Math.PI * 2);
            ctx.fill();

            // 副遥测灯离线暗红
            ctx.fillStyle = '#450a0a';
            ctx.beginPath();
            ctx.arc(bx + 5.2, -45.5, 0.72, 0, Math.PI * 2);
            ctx.fill();

            // 2M) 空舱 20x8 小屏：红色闪烁灯 + 平直生命线（无心跳峰）
            ctx.fillStyle = alertBlink > 0.45 ? '#ef4444' : '#7f1d1d';
            ctx.beginPath();
            ctx.arc(sx + 18.2, sy + 1.85, 0.75, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = 'rgba(248, 113, 113, 0.85)';
            ctx.lineWidth = 0.65;
            ctx.beginPath();
            ctx.moveTo(sx + 1.2, sy + 4.35);
            ctx.lineTo(sx + 18.8, sy + 4.35);
            ctx.stroke();

            const flatDotX = sx + 1.2 + ((time * 8.0) % 17.6);
            ctx.fillStyle = '#fecaca';
            ctx.beginPath();
            ctx.arc(flatDotX, sy + 4.35, 0.6, 0, Math.PI * 2);
            ctx.fill();
        } else {
            const ledPulse = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(time * 2.1 + bay.seed));
            ctx.fillStyle = `rgba(16, 185, 129, ${(0.26 * ledPulse).toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(bx, -45.5, 2.5, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = ledPulse > 0.75 ? '#34d399' : '#059669';
            ctx.beginPath();
            ctx.arc(bx, -45.5, 1.15, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
            ctx.beginPath();
            ctx.arc(bx - 0.35, -45.85, 0.35, 0, Math.PI * 2);
            ctx.fill();

            const linkOn = Math.sin(time * 2.8 + bIdx * 1.55) > -0.1;
            ctx.fillStyle = linkOn ? '#38bdf8' : '#0c4a6e';
            ctx.beginPath();
            ctx.arc(bx + 5.2, -45.5, 0.72, 0, Math.PI * 2);
            ctx.fill();

            // 2M) 内置 20x8 蓝屏动态生命体征波形 + 脉动状态灯
            const scrPulse = 0.5 + 0.5 * Math.sin(time * 3.2 - bay.seed);
            ctx.fillStyle = scrPulse > 0.4 ? '#34d399' : '#065f46';
            ctx.beginPath();
            ctx.arc(sx + 18.2, sy + 1.85, 0.75, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 0.7;
            ctx.beginPath();
            for (let wx = 1.2; wx <= 18.8; wx += 1.1) {
                const phase = (wx * 0.55 - time * 3.2 + bay.seed) % (Math.PI * 2);
                const spike = Math.exp(-Math.pow(Math.sin(phase), 2) * 12) * 1.25 * Math.cos(phase);
                const wy = sy + 4.35 - spike;
                if (wx === 1.2) ctx.moveTo(sx + wx, wy);
                else ctx.lineTo(sx + wx, wy);
            }
            ctx.stroke();
        }
    });

    // 3. 中央主控屏：橙色部分清空状态（代表 1 个舱清空，其余 6 个舱正常）
    const pressKpa = Math.round(104 + 2 * Math.sin(time * 0.9));
    const avgHr = Math.round(70 + 2.2 * Math.sin(time * 0.85));
    const avgO2 = Math.round(97 + 0.8 * Math.sin(time * 0.45));
    const tempC = (3.8 + 0.14 * Math.sin(time * 0.55)).toFixed(1);

    const mainBeacon = 0.5 + 0.5 * Math.sin(time * 2.3);
    ctx.fillStyle = `rgba(245, 158, 11, ${(0.25 + 0.35 * mainBeacon).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(-18.2, 55.2, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = mainBeacon > 0.4 ? '#fbbf24' : '#d97706';
    ctx.beginPath();
    ctx.arc(-18.2, 55.2, 0.75, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = 'bold 2.4px monospace';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fed7aa';
    ctx.fillText('ABYSS-07 6/7', -16.6, 55.25);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#fb923c';
    ctx.fillText(`${pressKpa}kPa`, 9.8, 55.25);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#fdba74';
    ctx.fillText(`HR:${avgHr} O2:${avgO2}%`, -18.8, 58.15);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#fde68a';
    ctx.fillText(`${tempC}C`, 9.8, 58.15);

    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    for (let lx = -18.6; lx <= 9.2; lx += 1.0) {
        const ph = (lx * 0.45 - time * 3.0) % (Math.PI * 2);
        const amp = Math.exp(-Math.pow(Math.sin(ph), 2) * 10) * 1.15 * Math.cos(ph);
        const ly = 60.85 - amp;
        if (lx === -18.6) ctx.moveTo(lx, ly);
        else ctx.lineTo(lx, ly);
    }
    ctx.stroke();

    const scanProg = (time * 0.42) % 1;
    const scanX = -18.6 + scanProg * 27.8;
    ctx.fillStyle = 'rgba(253, 186, 116, 0.90)';
    ctx.beginPath();
    ctx.arc(scanX, 60.85, 0.7, 0, Math.PI * 2);
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#fb923c';
    ctx.fillText('1-BAY CLR', -18.8, 63.65);

    WEST_HEPTA_POD_BAYS.forEach((bay, bIdx) => {
        const lx = -2.2 + bIdx * 1.65;
        if (bay.empty) {
            ctx.fillStyle = Math.sin(time * 4.5) > 0 ? '#ef4444' : '#7f1d1d';
        } else {
            const p = 0.5 + 0.5 * Math.sin(time * 2.5 + bay.seed);
            ctx.fillStyle = p > 0.45 ? '#34d399' : '#047857';
        }
        ctx.beginPath();
        ctx.arc(lx, 63.55, 0.68, 0, Math.PI * 2);
        ctx.fill();
    });

    const bioAlpha = 0.24 + 0.24 * Math.sin(time * 2.2);
    ctx.strokeStyle = `rgba(245, 158, 11, ${bioAlpha.toFixed(2)})`;
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.arc(15.2, 59.3, 3.6, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = Math.sin(time * 2.6) > 0 ? '#fb923c' : '#7c2d12';
    ctx.beginPath();
    ctx.arc(18.5, 55.2, 0.65, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

function drawWestHeptaIncubationUnit(ctx, cx, cy, unitAngle, time = 0) {
    drawWestHeptaIncubationUnitStatic(ctx, cx, cy, unitAngle);
    drawWestHeptaIncubationUnitDynamic(ctx, cx, cy, unitAngle, time);
}

function getWestHeptaIncubationUnitObstacle() {
    const cx = 1110.88, cy = 1239.52;
    const unitAngle = 1.3977;
    const cosA = Math.cos(unitAngle);
    const sinA = Math.sin(unitAngle);
    const halfW = 159; // 318 / 2
    const halfH = 57; // 114 / 2

    const worldPts = [
        { x: -halfW, y: -halfH },
        { x: halfW, y: -halfH },
        { x: halfW, y: halfH },
        { x: -halfW, y: halfH }
    ].map(p => ({
        x: +(cx + p.x * cosA - p.y * sinA).toFixed(2),
        y: +(cy + p.x * sinA + p.y * cosA).toFixed(2)
    }));

    return {
        type: 'solid',
        cx: cx,
        cy: cy,
        points: worldPts,
        label: 'WEST HEPTA INCUBATION UNIT',
        displayName: 'ABYSS SPECIMEN HEPTA-INCUBATOR',
        hideLabel: true,
        draw: (ctx) => {
            const camX = Math.max(0, window.cameraX || 0);
            const camY = Math.max(0, window.cameraY || 0);
            const vw = window.innerWidth || 1920;
            const vh = window.innerHeight || 1080;
            if (cx + 260 < camX || cx - 260 > camX + vw || cy + 260 < camY || cy - 260 > camY + vh) return;

            const cacheKey = '__westHeptaIncubationUnitV2_' + cx + '_' + cy;
            if (!window[cacheKey]) {
                const SS = 2; // 2026-11-21 优化：静态缓存超采样 4→2（源像素减 4 倍，drawImage 大降；2x 仍超采样，细字无损）;
                const cw = 420, ch = 420;
                const off = document.createElement('canvas');
                off.width = cw * SS;
                off.height = ch * SS;
                const octx = off.getContext('2d');
                octx.save();
                octx.scale(SS, SS);
                octx.translate(cw / 2 - cx, ch / 2 - cy);
                drawWestHeptaIncubationUnitStatic(octx, cx, cy, unitAngle);
                octx.restore();
                // 2026-11-22 优化：2x 下采样一次烘焙进逻辑尺寸缓存（烘焙一次 + 每帧 1:1）。
                const baked = document.createElement('canvas');
                baked.width = cw; baked.height = ch;
                const bctx = baked.getContext('2d');
                bctx.imageSmoothingEnabled = true;
                bctx.imageSmoothingQuality = 'high';
                bctx.drawImage(off, 0, 0, cw, ch);
                window[cacheKey] = { canvas: baked, w: cw, h: ch };
            }
            const c = window[cacheKey];
            const time = Date.now() * 0.001;
            ctx.save();
            ctx.imageSmoothingEnabled = false; // 2026-11-22 优化：静态缓存已烘焙到逻辑尺寸，每帧只是 1:1 平铺，不需要重采样——关掉平滑，强制走最便宜的平铺路径（烘焙一次 + 每帧 1:1）。
            ctx.drawImage(c.canvas, cx - c.w / 2, cy - c.h / 2, c.w, c.h);
            drawWestHeptaIncubationUnitDynamic(ctx, cx, cy, unitAngle, time);
            ctx.restore();
        }
    };
}


// ---- L8 拆分：显式导出本文件全部顶层定义（供 level7_test.js 壳文件 import；打包器靠 import 保留定义，原代码逐字不动）----
export {
  WEST_HEPTA_POD_BAYS,
  WEST_PENTA_POD_BAYS,
  drawQuadPodCerberusFull,
  drawQuadPodDemonFull,
  drawQuadPodReleaseGate,
  drawQuadPodSmallValve,
  drawWestHeptaIncubationUnit,
  drawWestHeptaIncubationUnitDynamic,
  drawWestHeptaIncubationUnitDynamicImpl,
  drawWestHeptaIncubationUnitStatic,
  drawWestPentaIncubationUnit,
  drawWestPentaIncubationUnitDynamic,
  drawWestPentaIncubationUnitDynamicImpl,
  drawWestPentaIncubationUnitStatic,
  getWestHeptaIncubationUnitObstacle,
  getWestPentaIncubationUnitObstacle,
  traceStadiumPath,
};
