// =========================================================================
// Level 8 西侧三角房 · 0.7x 等比重建法医解剖室与四联胶囊培养舱 (2026-11-18)
// 尺寸锚点：地狱犬实际尺寸 68px (影子椭圆 68x44)，全屋等比 ×0.7 缩小
// 约束：文字 >= 2.4px；描边 lineWidth <= 1.8 (中位 ~0.8)；仅改 level7_test.js
// =========================================================================

function drawAutopsySupineHoundHead(ctx, hx, hy, baseAng, isAlpha) {
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(baseAng);
    const scale = isAlpha ? 1.22 : 0.96;
    ctx.scale(scale, scale);

    // 1) 颈部肌肉连接（暗哑黑炭色）
    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.ellipse(-5, 0, 7.5, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2-3) 后掠暗色角刺（去发光）
    ctx.fillStyle = '#1c1917';
    ctx.strokeStyle = '#57534e';
    ctx.lineWidth = 0.8;
    [-1, 1].forEach(side => {
        ctx.beginPath();
        ctx.moveTo(-2, side * 4.6);
        ctx.quadraticCurveTo(-7.5, side * 11, -13, side * 13);
        ctx.quadraticCurveTo(-6.5, side * 7.2, 0, side * 3.8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    });

    // 4-5) 仰躺犬耳轮廓
    ctx.fillStyle = '#27272a';
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 0.7;
    [-1, 1].forEach(side => {
        ctx.beginPath();
        ctx.moveTo(-2.5, side * 4.0);
        ctx.lineTo(-6.2, side * 8.0);
        ctx.lineTo(1.2, side * 5.2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    });

    // 6) 仰躺犬颅骨轮廓
    ctx.fillStyle = '#27272a';
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-4, -4.8);
    ctx.lineTo(8, -3.8);
    ctx.lineTo(12.8, -1.9);
    ctx.lineTo(14.5, 0);
    ctx.lineTo(12.8, 1.9);
    ctx.lineTo(8, 3.8);
    ctx.lineTo(-4, 4.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 7-8) 颅骨眉脊毛发纹理
    ctx.strokeStyle = '#52525b';
    ctx.lineWidth = 0.65;
    [-1, 1].forEach(side => {
        ctx.beginPath();
        ctx.moveTo(-2.2, side * 2.2);
        ctx.lineTo(3.5, side * 3.0);
        ctx.lineTo(6.2, side * 2.0);
        ctx.stroke();
    });

    // 9-10) 吻部鼻梁 + 鼻尖软骨块
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.ellipse(8.8, 0, 5.5, 2.9, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#3f3f46';
    ctx.beginPath();
    ctx.ellipse(13.2, 0, 1.4, 1.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // 11-12) 微张暗红口腔 + 哑白上下利齿
    ctx.fillStyle = '#450a0a';
    ctx.beginPath();
    ctx.ellipse(9.8, 0, 4.0, 1.9, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#a8a29e';
    ctx.beginPath();
    ctx.moveTo(8.5, -2.5); ctx.lineTo(10.3, -2.5); ctx.lineTo(9.4, -0.6); ctx.closePath();
    ctx.moveTo(8.5, 2.5); ctx.lineTo(10.3, 2.5); ctx.lineTo(9.4, 0.6); ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#d6d3d1';
    ctx.fillRect(10.8, -1.1, 1.0, 2.2);

    // 13-14) 失去光芒的死眼裂隙
    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.ellipse(3.8, -2.8, isAlpha ? 1.9 : 1.5, 1.0, -0.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#4c1d1d';
    ctx.beginPath();
    ctx.ellipse(3.8, -2.8, isAlpha ? 1.2 : 0.9, 0.55, -0.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

function drawAutopsySupineCerberus(ctx, cx, cy, angle) {
    // 复用 engine.js Cerberus 模型改平躺姿态：总长严格对齐 68px（敌人实际尺寸 68x44），颜色调暗、去发光
    // 模型局部 x ∈ [-52, +43] (跨度 95)，缩放 0.715 -> 95 * 0.715 ≈ 67.9px 长
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.scale(0.84, 0.82);

    // 1) 尸体贴槽柔和接触影
    ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
    ctx.beginPath();
    ctx.ellipse(-2, 0, 34, 19, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2) 四肢仰躺外摊
    [-1, 1].forEach(side => {
        ctx.fillStyle = '#18181b';
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.ellipse(-15, side * 14.5, 7.5, 4.5, side * 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#27272a';
        ctx.beginPath();
        ctx.arc(-19, side * 17.5, 3.8, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#3f3f46';
        ctx.beginPath();
        ctx.arc(-19, side * 17.8, 1.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#78716c';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(-21, side * 17.0); ctx.lineTo(-24.5, side * 18.2);
        ctx.moveTo(-20.4, side * 18.6); ctx.lineTo(-23.8, side * 19.9);
        ctx.stroke();

        ctx.fillStyle = '#18181b';
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.ellipse(10, side * 15.2, 8.2, 4.8, -side * 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#27272a';
        ctx.beginPath();
        ctx.arc(15.5, side * 17.8, 4.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#3f3f46';
        ctx.beginPath();
        ctx.arc(15.8, side * 18.0, 1.6, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#78716c';
        ctx.lineWidth = 0.95;
        ctx.beginPath();
        ctx.moveTo(17.5, side * 17.0); ctx.lineTo(21.5, side * 18.0);
        ctx.moveTo(16.8, side * 18.8); ctx.lineTo(20.5, side * 20.0);
        ctx.stroke();
    });

    // 3) 分节龙尾骨脊与尾端蛇首
    const tailPts = [
        { x: -19, y: 0, r: 3.1 },
        { x: -25, y: 2.2, r: 2.7 },
        { x: -31, y: 4.1, r: 2.3 },
        { x: -37, y: 3.6, r: 1.9 },
        { x: -42.5, y: 1.2, r: 1.6 },
        { x: -46.8, y: -1.6, r: 1.3 }
    ];
    for (let i = 0; i < tailPts.length - 1; i++) {
        const p1 = tailPts[i], p2 = tailPts[i + 1];
        ctx.fillStyle = (i % 2 === 0) ? '#18181b' : '#27272a';
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.ellipse((p1.x + p2.x) * 0.5, (p1.y + p2.y) * 0.5, 4.2, p1.r, Math.atan2(p2.y - p1.y, p2.x - p1.x), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#5c1919';
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y - 1.0);
        ctx.lineTo(p1.x - 1.5, p1.y - p1.r - 1.8);
        ctx.lineTo(p1.x - 3.0, p1.y - 0.8);
        ctx.closePath();
        ctx.fill();
    }
    ctx.save();
    ctx.translate(-48, -2.5);
    ctx.rotate(Math.PI + 0.55);
    ctx.fillStyle = '#2c0b0e';
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(0, -2.8);
    ctx.lineTo(6.8, 0);
    ctx.lineTo(0, 2.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#52525b';
    ctx.beginPath();
    ctx.arc(2.5, -1.0, 0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 4) 躯干仰躺轮廓与法医开胸解剖切口
    ctx.fillStyle = '#141417';
    ctx.beginPath();
    ctx.ellipse(2, 0, 23, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    const torsoGrad = ctx.createLinearGradient(-16, 0, 18, 0);
    torsoGrad.addColorStop(0, '#09090b');
    torsoGrad.addColorStop(0.45, '#27272a');
    torsoGrad.addColorStop(1, '#18181b');
    ctx.fillStyle = torsoGrad;
    ctx.beginPath();
    ctx.ellipse(2.5, 0, 20, 11.8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#2c080b';
    ctx.beginPath();
    ctx.ellipse(3, 0, 12.2, 5.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7f1d1d';
    ctx.lineWidth = 0.9;
    ctx.stroke();

    ctx.fillStyle = '#450a0a';
    ctx.beginPath();
    ctx.ellipse(3, 0, 9.8, 4.0, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#78716c';
    ctx.lineWidth = 0.85;
    [-6.5, -2.0, 2.5, 7.0].forEach(rx => {
        ctx.beginPath();
        ctx.moveTo(rx, -7.2);
        ctx.quadraticCurveTo(rx + 2.2, -4.5, rx + 1.2, -1.5);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(rx, 7.2);
        ctx.quadraticCurveTo(rx + 2.2, 4.5, rx + 1.2, 1.5);
        ctx.stroke();
    });

    ctx.strokeStyle = '#a8a29e';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.lineTo(13, 0);
    ctx.stroke();

    // 5) 垂落颈侧的暗化蛇毛
    [
        { bx: 7, by: -10, ex: 13, ey: -17 },
        { bx: 11, by: -8, ex: 18, ey: -15 },
        { bx: 14, by: -5, ex: 21, ey: -10 },
        { bx: 7, by: 10, ex: 13, ey: 17 },
        { bx: 11, by: 8, ex: 18, ey: 15 },
        { bx: 14, by: 5, ex: 21, ey: 10 }
    ].forEach((sn, idx) => {
        ctx.strokeStyle = (idx % 2 === 0) ? '#18181b' : '#3b0d0d';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(sn.bx, sn.by);
        ctx.quadraticCurveTo((sn.bx + sn.ex) * 0.5, sn.by * 1.15, sn.ex, sn.ey);
        ctx.stroke();

        ctx.fillStyle = '#3b0d0d';
        ctx.beginPath();
        ctx.arc(sn.ex, sn.ey, 1.6, 0, Math.PI * 2);
        ctx.fill();
    });

    // 6) 三颗仰躺地狱犬首
    drawAutopsySupineHoundHead(ctx, 16, -12.5, -0.56, false);
    drawAutopsySupineHoundHead(ctx, 16, 12.5, 0.56, false);
    drawAutopsySupineHoundHead(ctx, 22, 0, 0.06, true);

    ctx.restore();
}

function drawAutopsySupineDemon(ctx, cx, cy, angle) {
    // 与舱内样本及活体/僵尸统一比例（长约 65px、头径 ~16.8px），略小于三头犬尸体（~80px）
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.scale(0.78, 0.78);

    // 1) 尸体贴槽柔和接触影
    ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 19, 34, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2) 收拢暗化双翼（平铺贴槽）
    [-1, 1].forEach(side => {
        const wGrad = ctx.createLinearGradient(side * 4, -38, side * 20, 34);
        wGrad.addColorStop(0, '#2a0606');
        wGrad.addColorStop(0.55, '#190303');
        wGrad.addColorStop(1, '#0e0202');
        ctx.fillStyle = wGrad;
        ctx.strokeStyle = '#7f1d1d';
        ctx.lineWidth = 1.05;
        ctx.beginPath();
        ctx.moveTo(side * 5, -18);
        ctx.quadraticCurveTo(side * 20.5, -39, side * 19.5, -12);
        ctx.quadraticCurveTo(side * 18.5, 14, side * 14, 34);
        ctx.quadraticCurveTo(side * 9, 18, side * 5, 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = '#7c2d12';
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.moveTo(side * 5, -16); ctx.lineTo(side * 18.5, -33);
        ctx.moveTo(side * 5, -10); ctx.lineTo(side * 18.5, -8);
        ctx.moveTo(side * 6, 0); ctx.lineTo(side * 14.5, 25);
        ctx.stroke();

        ctx.fillStyle = '#9a3412';
        ctx.beginPath();
        ctx.arc(side * 16.8, -39, 1.2, 0, Math.PI * 2);
        ctx.fill();
    });

    // 3) 尾棘与四肢（去发光，爪尖暗化骨色）
    ctx.strokeStyle = '#450a0a';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.quadraticCurveTo(-5, -32, 2, -41);
    ctx.stroke();
    ctx.fillStyle = '#7c2d12';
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
        ctx.fillStyle = '#120202';
        ctx.strokeStyle = '#5c1414';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.ellipse(limb.x, limb.y, limb.r * 0.9, limb.r * 1.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#1f0404';
        ctx.beginPath();
        ctx.arc(limb.cx, limb.cy, limb.r * 0.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#78716c';
        ctx.lineWidth = 1.0;
        const dirY = limb.cy > 0 ? 1 : -1;
        ctx.beginPath();
        ctx.moveTo(limb.cx - 1.6, limb.cy + dirY * 2);
        ctx.lineTo(limb.cx - 2.3, limb.cy + dirY * 7);
        ctx.moveTo(limb.cx + 1.6, limb.cy + dirY * 2);
        ctx.lineTo(limb.cx + 2.3, limb.cy + dirY * 7);
        ctx.stroke();
    });

    // 4) 躯干与法医开胸解剖切口（暗化核心腔 + 肋骨剖面）
    const torsoGrad = ctx.createLinearGradient(-12, -22, 12, 18);
    torsoGrad.addColorStop(0, '#090101');
    torsoGrad.addColorStop(0.5, '#200505');
    torsoGrad.addColorStop(1, '#100202');
    ctx.fillStyle = torsoGrad;
    ctx.strokeStyle = '#7f1d1d';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(0, -1, 13.0, 21.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 胸腔解剖剖口
    ctx.fillStyle = '#2c080b';
    ctx.beginPath();
    ctx.ellipse(0, 1.5, 6.2, 12.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7f1d1d';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    ctx.fillStyle = '#450a0a';
    ctx.beginPath();
    ctx.ellipse(0, 1.5, 4.2, 9.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // 熄灭的核心残窝
    ctx.fillStyle = '#7c2d12';
    ctx.beginPath();
    ctx.ellipse(0, 3, 2.4, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // 暴露肋骨与胸骨切线
    ctx.strokeStyle = '#78716c';
    ctx.lineWidth = 0.75;
    [-6.5, -2.0, 2.5, 7.0].forEach(ry => {
        ctx.beginPath();
        ctx.moveTo(-7.2, ry);
        ctx.quadraticCurveTo(-4.2, ry + 1.5, -1.5, ry + 0.8);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(7.2, ry);
        ctx.quadraticCurveTo(4.2, ry + 1.5, 1.5, ry + 0.8);
        ctx.stroke();
    });
    ctx.strokeStyle = '#a8a29e';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(0, -9.5);
    ctx.lineTo(0, 12);
    ctx.stroke();

    // 5) 头颅、双角、熄灭眼窝、獠牙血口
    ctx.fillStyle = '#080101';
    ctx.strokeStyle = '#7f1d1d';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 23.5, 10.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    [-1, 1].forEach(side => {
        ctx.strokeStyle = '#7c2d12';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(side * 5.8, 19.5);
        ctx.quadraticCurveTo(side * 20, 12, side * 17.5, -2);
        ctx.stroke();
        ctx.fillStyle = '#450a0a';
        ctx.beginPath();
        ctx.arc(side * 17.5, -2, 1.6, 0, Math.PI * 2);
        ctx.fill();
    });

    // 熄灭暗红双目
    ctx.fillStyle = '#450a0a';
    ctx.fillRect(-5.2, 24.5, 3.4, 2.2);
    ctx.fillRect(1.8, 24.5, 3.4, 2.2);
    ctx.fillStyle = '#7f1d1d';
    ctx.fillRect(-4.1, 25.0, 1.2, 1.1);
    ctx.fillRect(2.9, 25.0, 1.2, 1.1);

    // 暗血口与骨白獠牙
    ctx.fillStyle = '#450a0a';
    ctx.beginPath();
    ctx.moveTo(-4.5, 29.8); ctx.lineTo(0, 37.5); ctx.lineTo(4.5, 29.8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#d6d3d1';
    ctx.beginPath();
    ctx.moveTo(-3.4, 29.8); ctx.lineTo(-2.1, 33.2); ctx.lineTo(-0.9, 29.8);
    ctx.moveTo(0.9, 29.8); ctx.lineTo(2.1, 33.2); ctx.lineTo(3.4, 29.8);
    ctx.fill();

    ctx.restore();
}

function drawAutopsyDriedBloodSlot(ctx) {
    // 第三解剖台：无尸体，解剖槽内暗红褐色干涸血迹、边缘干裂、几处血泊与拖痕、沿尸体轮廓留一圈血印
    ctx.save();

    // 1) 沿尸体轮廓留一圈血印（头枕端头颅轮廓 + 躯干肩背外圈血晕 + 四肢/尾端轮廓印痕）
    ctx.save();
    ctx.strokeStyle = 'rgba(69, 10, 10, 0.88)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(-18, 0, 23.5, 11.8, 0.03, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(92, 20, 20, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(-18, 0, 25.2, 13.0, 0.03, 0, Math.PI * 2);
    ctx.stroke();
    // 头部轮廓血印（贴近西端头枕）
    ctx.strokeStyle = 'rgba(69, 10, 10, 0.85)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(-44.5, 0.5, 7.6, 0, Math.PI * 2);
    ctx.stroke();
    // 轮廓内部略淡的压痕底色，突出外圈干血印
    ctx.fillStyle = 'rgba(43, 7, 7, 0.28)';
    ctx.beginPath();
    ctx.ellipse(-18, 0, 21, 9.6, 0.03, 0, Math.PI * 2);
    ctx.fill();
    // 四肢外摊残印
    [
        { x: -29, y: -11.5, rx: 5.5, ry: 2.2, a: -0.35 },
        { x: -29, y: 11.5, rx: 5.5, ry: 2.2, a: 0.35 },
        { x: -4, y: -10.5, rx: 6.0, ry: 2.4, a: 0.28 },
        { x: -4, y: 10.5, rx: 6.0, ry: 2.4, a: -0.28 }
    ].forEach(lp => {
        ctx.strokeStyle = 'rgba(76, 16, 16, 0.72)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(lp.x, lp.y, lp.rx, lp.ry, lp.a, 0, Math.PI * 2);
        ctx.stroke();
    });
    ctx.restore();

    // 2) 几处干涸血泊 + 边缘干裂纹（暗红褐色 #3b0a0a / #4c1111 / #260505）
    const pools = [
        { x: -46, y: 3.5, rx: 8.2, ry: 4.5, rot: -0.22 },
        { x: -26, y: -6.8, rx: 10.5, ry: 4.2, rot: 0.14 },
        { x: -12, y: 7.4, rx: 9.4, ry: 4.6, rot: -0.15 },
        { x: 9, y: -4.2, rx: 7.6, ry: 3.8, rot: 0.28 },
        { x: 18, y: 2.2, rx: 6.2, ry: 3.5, rot: -0.1 }
    ];
    pools.forEach((bp, idx) => {
        // 外层薄血渍晕边
        ctx.fillStyle = 'rgba(69, 10, 10, 0.48)';
        ctx.beginPath();
        ctx.ellipse(bp.x, bp.y, bp.rx + 1.8, bp.ry + 1.3, bp.rot, 0, Math.PI * 2);
        ctx.fill();

        // 主干涸暗红褐血泊
        ctx.fillStyle = '#3b0a0a';
        ctx.beginPath();
        ctx.ellipse(bp.x, bp.y, bp.rx, bp.ry, bp.rot, 0, Math.PI * 2);
        ctx.fill();

        // 干裂硬壳暗心
        ctx.fillStyle = '#260505';
        ctx.beginPath();
        ctx.ellipse(bp.x + 0.5, bp.y + 0.3, bp.rx * 0.58, bp.ry * 0.54, bp.rot, 0, Math.PI * 2);
        ctx.fill();

        // 边缘干裂翘边（暗褐边 + 放射细裂纹）
        ctx.strokeStyle = '#5c1919';
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        ctx.ellipse(bp.x, bp.y, bp.rx * 0.92, bp.ry * 0.90, bp.rot, 0.2 + idx * 0.4, 2.3 + idx * 0.4);
        ctx.stroke();

        ctx.strokeStyle = '#140303';
        ctx.lineWidth = 0.5;
        for (let c = 0; c < 6; c++) {
            const ang = bp.rot + c * (Math.PI / 3) + idx * 0.3;
            const r0 = 0.55;
            const r1 = 1.06;
            ctx.beginPath();
            ctx.moveTo(bp.x + Math.cos(ang) * bp.rx * r0, bp.y + Math.sin(ang) * bp.ry * r0);
            ctx.lineTo(bp.x + Math.cos(ang + 0.12) * bp.rx * r1, bp.y + Math.sin(ang + 0.12) * bp.ry * r1);
            ctx.stroke();
        }
    });

    // 3) 拖痕（从躯干区向东及槽右下缘拖出的暗红褐色刮擦/拖拽条纹）
    ctx.lineCap = 'round';
    [
        { x0: -20, y0: -2.5, cx: 4, cy: 1.8, x1: 27, y1: 9.2, w: 2.2, col: 'rgba(69, 10, 10, 0.78)' },
        { x0: -16, y0: 1.5, cx: 6, cy: 5.5, x1: 28, y1: 12.6, w: 1.7, col: 'rgba(92, 20, 20, 0.68)' },
        { x0: -24, y0: 4.8, cx: 1, cy: 8.8, x1: 25, y1: 14.2, w: 1.3, col: 'rgba(59, 10, 10, 0.65)' },
        { x0: -8, y0: -6.2, cx: 10, cy: -1.5, x1: 26, y1: 5.4, w: 1.1, col: 'rgba(69, 10, 10, 0.55)' },
        { x0: -34, y0: 0.2, cx: -15, cy: 2.8, x1: 6, y1: 4.5, w: 1.5, col: 'rgba(43, 7, 7, 0.72)' }
    ].forEach(tr => {
        ctx.strokeStyle = tr.col;
        ctx.lineWidth = tr.w;
        ctx.beginPath();
        ctx.moveTo(tr.x0, tr.y0);
        ctx.quadraticCurveTo(tr.cx, tr.cy, tr.x1, tr.y1);
        ctx.stroke();
    });

    // 零星干溅血点
    [
        [-54, -9, 1.1], [-49, 11, 1.4], [-37, -12.5, 0.9], [-18, 13.2, 1.2],
        [4, -12.2, 1.0], [15, 11.4, 1.3], [24, -8.5, 0.95], [27, 13.8, 1.15]
    ].forEach(([sx, sy, sr]) => {
        ctx.fillStyle = '#3b0a0a';
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
    });

    ctx.restore();
}

function drawWestAutopsyTableDeckStatic(ctx, cx, cy, angle = 0) {
    // 0.7x 等比缩小：桌下胶垫 + 台身(2抽屉/下层搁板/交叉撑/调平脚/向东电源线插头) + 140x45 304不锈钢台面 + 28x34一体水槽 + 台面小件
    const W = 140;
    const H = 45;
    const halfW = W / 2;   // 70
    const halfH = H / 2;   // 22.5

    ctx.save();
    ctx.translate(cx, cy);
    if (angle) ctx.rotate(angle);

    // 0) 桌下深色防疲劳胶垫（比台面略大 154x58，无碰撞）
    ctx.fillStyle = '#090d11';
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(-77, -29, 154, 58, 4) : ctx.rect(-77, -29, 154, 58);
    ctx.fill();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.0;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 0.55;
    ctx.strokeRect(-74.5, -26.5, 149, 53);
    for (let mx = -70; mx <= 70; mx += 14) {
        ctx.beginPath();
        ctx.moveTo(mx, -25.5); ctx.lineTo(mx, -23.5);
        ctx.moveTo(mx, 23.5); ctx.lineTo(mx, 25.5);
        ctx.stroke();
    }

    // 0.5) 电源线（台身向东接墙方向延伸 + 地面线卡 + 三脚工业插头与地板插座盒）
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(68, -4);
    ctx.bezierCurveTo(86, -4, 96, -10, 114, -6);
    ctx.bezierCurveTo(126, -3, 134, -5, 143, -5);
    ctx.stroke();

    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(68, -4);
    ctx.bezierCurveTo(86, -4, 96, -10, 114, -6);
    ctx.bezierCurveTo(126, -3, 134, -5, 143, -5);
    ctx.stroke();

    // 2 个线卡 + 插头 + 墙面/地脚接线插座盒
    [94, 122].forEach(kx => {
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(kx - 1.5, -8.5, 3, 3.2);
    });
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 0.65;
    ctx.fillRect(138, -7.8, 6.2, 5.6);
    ctx.strokeRect(138, -7.8, 6.2, 5.6);
    ctx.fillStyle = '#334155';
    ctx.fillRect(144, -9.5, 7, 9);
    ctx.strokeStyle = '#64748b';
    ctx.strokeRect(144, -9.5, 7, 9);
    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.arc(147.5, -7.0, 0.9, 0, Math.PI * 2);
    ctx.fill();

    // 0.7) 台身地面投影、调平脚、桌腿交叉撑、下层搁板（瓶子+叠布）、中央立柱与南面 2 个抽屉
    ctx.fillStyle = 'rgba(2, 10, 8, 0.56)';
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(-halfW - 1.5, -halfH + 1, W + 3, H + 7, 3.5) : ctx.rect(-halfW - 1.5, -halfH + 1, W + 3, H + 7);
    ctx.fill();

    // 4 个调平脚 + 防滑垫（四角微探出，增强立体台身感）
    [
        [-64, -22.5], [60, -22.5], [-64, 24.5], [60, 24.5]
    ].forEach(([fx, fy]) => {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(fx, fy - 1.2, 4.5, 3.2);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(fx + 0.8, fy - 1.6, 2.9, 1.5);
    });

    // 桌腿交叉撑（在南缘微露与下层框架）
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-61, halfH); ctx.lineTo(-42, halfH + 5.2);
    ctx.moveTo(-42, halfH); ctx.lineTo(-61, halfH + 5.2);
    ctx.moveTo(42, halfH); ctx.lineTo(61, halfH + 5.2);
    ctx.moveTo(61, halfH); ctx.lineTo(42, halfH + 5.2);
    ctx.stroke();

    // 中央单立柱基座法兰
    ctx.fillStyle = '#334155';
    ctx.fillRect(-14, halfH - 0.5, 28, 5.2);
    ctx.strokeStyle = '#061511';
    ctx.lineWidth = 0.85;
    ctx.strokeRect(-14, halfH - 0.5, 28, 5.2);

    // 下层搁板（居中在桌下南缘可视带 y ∈ [22.5, 28.5]，上放玻璃瓶 2 个 + 叠布 1 叠）
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-44, halfH + 0.6, 88, 5.2);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 0.65;
    ctx.strokeRect(-44, halfH + 0.6, 88, 5.2);
    // 搁板上的试剂瓶 + 叠布
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(-38, halfH + 1.5, 3.5, 3.4);
    ctx.fillStyle = '#10b981';
    ctx.fillRect(-33, halfH + 1.5, 3.5, 3.4);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(28, halfH + 1.8, 10, 2.8);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(29, halfH + 1.2, 8, 1.3);

    // 南面 2 个不锈钢抽屉（带拉手与标签槽，位于 y ∈ [21.5, 25.6]）
    [-22, 4].forEach(dx => {
        ctx.fillStyle = '#64748b';
        ctx.fillRect(dx, halfH - 0.8, 18, 4.2);
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 0.7;
        ctx.strokeRect(dx, halfH - 0.8, 18, 4.2);
        // 拉手 + 锁孔
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(dx + 5.5, halfH + 0.8, 7, 1.2);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(dx + 15.0, halfH + 0.9, 1.2, 1.2);
    });

    // 1) 304 不锈钢主台面 (140x45)
    const deckGrad = ctx.createLinearGradient(-halfW, -halfH, halfW, halfH);
    deckGrad.addColorStop(0, '#94a3b8');
    deckGrad.addColorStop(0.28, '#e2e8f0');
    deckGrad.addColorStop(0.62, '#cbd5e1');
    deckGrad.addColorStop(1, '#64748b');
    ctx.fillStyle = deckGrad;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(-halfW, -halfH, W, H, 2.5) : ctx.rect(-halfW, -halfH, W, H);
    ctx.fill();

    ctx.strokeStyle = '#061511';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.52)';
    ctx.lineWidth = 0.65;
    ctx.stroke();

    // 四周 4.2px 高凸边与斜接角线
    const rim = 4.2;
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 0.65;
    ctx.strokeRect(-halfW + 1.0, -halfH + 1.0, W - 2.0, H - 2.0);

    ctx.fillStyle = '#aebbc9';
    ctx.fillRect(-halfW + rim, -halfH + rim, W - rim * 2, H - rim * 2);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(-halfW + rim, -halfH + rim, W - rim * 2, H - rim * 2);

    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(-halfW, -halfH); ctx.lineTo(-halfW + rim, -halfH + rim);
    ctx.moveTo(halfW, -halfH); ctx.lineTo(halfW - rim, -halfH + rim);
    ctx.moveTo(halfW, halfH); ctx.lineTo(halfW - rim, halfH - rim);
    ctx.moveTo(-halfW, halfH); ctx.lineTo(-halfW + rim, halfH - rim);
    ctx.stroke();

    // 台面精细激光网格蚀刻
    ctx.strokeStyle = 'rgba(71, 85, 105, 0.25)';
    ctx.lineWidth = 0.4;
    for (let ex = -60; ex <= 30; ex += 10) {
        ctx.beginPath();
        ctx.moveTo(ex, -halfH + rim);
        ctx.lineTo(ex, halfH - rim);
        ctx.stroke();
    }

    // 2) 解剖槽 (92x31 @ x ∈ [-61.5, +30.5], y ∈ [-15.5, +15.5])
    const slotX = -61.5, slotY = -15.5, slotW = 92, slotH = 31;
    const slotGrad = ctx.createLinearGradient(0, slotY, 0, slotY + slotH);
    slotGrad.addColorStop(0, '#1e293b');
    slotGrad.addColorStop(0.5, '#334155');
    slotGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = slotGrad;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(slotX, slotY, slotW, slotH, 1.8) : ctx.rect(slotX, slotY, slotW, slotH);
    ctx.fill();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    // 槽内格栅肋条与排水孔 (9 条)
    [-45, -36, -27, -18, -9, 0, 9, 18, 26].forEach(gx => {
        ctx.fillStyle = '#64748b';
        ctx.fillRect(gx - 1.5, slotY + 1.8, 3.0, slotH - 3.6);
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 0.45;
        ctx.strokeRect(gx - 1.5, slotY + 1.8, 3.0, slotH - 3.6);
        [-8.5, 0, 8.5].forEach(hy => {
            ctx.fillStyle = '#0f172a';
            ctx.beginPath();
            ctx.arc(gx, hy, 0.85, 0, Math.PI * 2);
            ctx.fill();
        });
    });

    // 槽内排污滤网孔
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.arc(19, 0, 3.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 0.55;
    ctx.stroke();
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(17, 0); ctx.lineTo(21, 0);
    ctx.moveTo(19, -2); ctx.lineTo(19, 2);
    ctx.stroke();

    // 3) 西端头枕小凸台
    const hrGrad = ctx.createLinearGradient(-59.5, 0, -47, 0);
    hrGrad.addColorStop(0, '#64748b');
    hrGrad.addColorStop(0.5, '#cbd5e1');
    hrGrad.addColorStop(1, '#475569');
    ctx.fillStyle = hrGrad;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(-59.5, -7.8, 12.5, 15.6, 2.5) : ctx.rect(-59.5, -7.8, 12.5, 15.6);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.75;
    ctx.stroke();
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.ellipse(-52, 0, 3.6, 4.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // 4) 东端一体水槽 (28x34 @ x ∈ [35, 63], y ∈ [-17, +17])
    const sinkX = 35, sinkY = -17, sinkW = 28, sinkH = 34;
    // 槽边挡水沿
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(sinkX - 1.5, sinkY - 1.5, sinkW + 3.0, sinkH + 3.0);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 0.75;
    ctx.strokeRect(sinkX - 1.5, sinkY - 1.5, sinkW + 3.0, sinkH + 3.0);

    const sinkGrad = ctx.createLinearGradient(sinkX, sinkY, sinkX + sinkW, sinkY + sinkH);
    sinkGrad.addColorStop(0, '#09111e');
    sinkGrad.addColorStop(0.55, '#1e293b');
    sinkGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = sinkGrad;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(sinkX, sinkY, sinkW, sinkH, 2.2) : ctx.rect(sinkX, sinkY, sinkW, sinkH);
    ctx.fill();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 0.85;
    ctx.stroke();

    // 排水口 + 橡胶塞 + 珠链
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.arc(48, 2, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.arc(48, 2, 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.arc(44.5, 5.2, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.moveTo(44.5, 5.2);
    ctx.quadraticCurveTo(42, 0, 41, -7.5);
    ctx.stroke();

    // 双龙头 + 冷热红蓝点 (#ef4444 / #38bdf8)
    [
        { fy: -12.5, dot: '#ef4444', nx: 49, ny: -7.5 },
        { fy: -6.5, dot: '#38bdf8', nx: 51.5, ny: -4.2 }
    ].forEach(f => {
        ctx.fillStyle = '#94a3b8';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.arc(59, f.fy, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = f.dot;
        ctx.beginPath();
        ctx.arc(60.2, f.fy, 0.85, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(59, f.fy);
        ctx.quadraticCurveTo(54, f.fy, f.nx, f.ny);
        ctx.stroke();

        ctx.strokeStyle = '#f1f5f9';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(59, f.fy);
        ctx.quadraticCurveTo(54, f.fy, f.nx, f.ny);
        ctx.stroke();
    });

    // 皂液器（水槽北西角）
    ctx.fillStyle = '#bae6fd';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.arc(38.5, -13.5, 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(38.0, -14.2, 2.5, 1.0);

    // 弹簧软管喷头（水槽东南侧）
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(58, 5.5, 2.4, 2.4);
    [
        { cx: 57, cy: 10.5, r: 4.0, a0: -0.5, a1: Math.PI * 1.15 },
        { cx: 56.2, cy: 10.7, r: 2.7, a0: 0.2, a1: Math.PI * 1.65 }
    ].forEach(seg => {
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(seg.cx, seg.cy, seg.r, seg.a0, seg.a1);
        ctx.stroke();
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.arc(seg.cx, seg.cy, seg.r, seg.a0, seg.a1);
        ctx.stroke();
    });
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.55;
    ctx.fillRect(46.5, 11.8, 4.2, 2.2);
    ctx.strokeRect(46.5, 11.8, 4.2, 2.2);

    // 晾架挂 2 件工具（水槽东侧不锈钢挂杆 + 刷子与探针）
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(65.5, -13);
    ctx.lineTo(65.5, 13);
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(64.5, -9, 2.2, 6.5);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(64.8, 2, 1.6, 8);

    // 5) 台面两侧刻度标尺线 + 标本编号钢印 (SPEC-00)
    [-20.2, 20.2].forEach(ry => {
        const dir = ry < 0 ? 1 : -1;
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        ctx.moveTo(-56, ry);
        ctx.lineTo(28, ry);
        ctx.stroke();
        for (let tx = -56; tx <= 28; tx += 4) {
            const off = tx + 56;
            const isMaj = (off % 16 === 0);
            const len = isMaj ? 2.6 : 1.2;
            ctx.strokeStyle = isMaj ? '#1e293b' : '#475569';
            ctx.lineWidth = isMaj ? 0.7 : 0.45;
            ctx.beginPath();
            ctx.moveTo(tx, ry);
            ctx.lineTo(tx, ry + dir * len);
            ctx.stroke();
        }
    });

    // 标本编号钢印 (SPEC-00 @ 西南边框凸缘旁)
    ctx.fillStyle = '#64748b';
    ctx.fillRect(-67, 15.8, 18, 5.2);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.55;
    ctx.strokeRect(-67, 15.8, 18, 5.2);
    ctx.font = 'bold 2.5px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#0f172a';
    ctx.fillText('SPEC-00', -58, 18.5);

    // 6) 台面小件（不遮挡尸体，分布于台面西端与槽边空位）：
    // 6A) 标本罐（台面西端 x=-65.5, y=-9：玻璃罐 + 绿液 + 小标本 + 盖）
    ctx.fillStyle = '#064e3b';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.arc(-65.5, -10, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#34d399';
    ctx.beginPath();
    ctx.arc(-65.5, -10, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#991b1b';
    ctx.beginPath();
    ctx.arc(-65.3, -9.8, 1.0, 0, Math.PI * 2);
    ctx.fill();

    // 6B) 试剂瓶（带标签 @ x=-65.5, y=6）
    ctx.fillStyle = '#78350f';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.6;
    ctx.fillRect(-67.8, 3.0, 4.6, 6.2);
    ctx.strokeRect(-67.8, 3.0, 4.6, 6.2);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-67.4, 4.6, 3.8, 2.6);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-66.6, 1.8, 2.2, 1.2);

    // 6C) 写字板（板+纸+夹+2-3行潦草字 @ x=25, y=17.5）
    ctx.fillStyle = '#451a03';
    ctx.fillRect(19, 13.8, 11.5, 7.8);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(19.8, 14.5, 9.9, 6.4);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(22.8, 13.6, 4.0, 1.4);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 0.45;
    ctx.beginPath();
    ctx.moveTo(21, 16.2); ctx.lineTo(28.5, 16.2);
    ctx.moveTo(21, 17.8); ctx.lineTo(27.0, 17.8);
    ctx.moveTo(21, 19.4); ctx.lineTo(28.0, 19.4);
    ctx.stroke();

    // 6D) 叠巾（@ x=-40, y=-18.5）
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(-45, -20.5, 10, 4.2);
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(-44.2, -19.8, 8.4, 2.8);
    ctx.strokeStyle = '#0369a1';
    ctx.lineWidth = 0.5;
    ctx.strokeRect(-45, -20.5, 10, 4.2);

    // 6E) 工具卷（卷布 + 露出工具柄 @ x=4, y=16.5）
    ctx.fillStyle = '#334155';
    ctx.fillRect(-4, 15.0, 14, 5.2);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.55;
    ctx.strokeRect(-4, 15.0, 14, 5.2);
    [-1.5, 1.8, 5.0, 7.8].forEach(tx => {
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(tx, 13.2, 1.3, 2.5);
    });

    // 6F) 摇臂放大镜（从北沿 x=-26 伸出，镜片直径 12 @ (-18, -16)，不遮挡尸体）
    ctx.fillStyle = '#475569';
    ctx.fillRect(-29, -22.2, 4.5, 3.0);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-26.8, -20.5);
    ctx.lineTo(-24, -17.5);
    ctx.lineTo(-18, -16);
    ctx.stroke();
    ctx.fillStyle = 'rgba(186, 230, 253, 0.34)';
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(-18, -16, 6.0, 0, Math.PI * 2); // 直径 12
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.arc(-18, -16, 4.0, -2.5, -1.2);
    ctx.stroke();

    ctx.restore();
}

// 2026-11-21 动态层节流缓存：每 0.1s 重绘一次进离屏缓存，其余帧直接贴图（见 __dynDrawCached）。
function drawWestAutopsyTableGlowDynamic(ctx, cx, cy, time, angle = 0) {
    __dynDrawCached(ctx, 'drawWestAutopsyTableGlowDynamic', 360, 320, cx, cy, (octx) => drawWestAutopsyTableGlowDynamicImpl(octx, cx, cy, time, angle));
}
function drawWestAutopsyTableGlowDynamicImpl(ctx, cx, cy, time, angle = 0) {
    // 淡蓝白光晕椭圆 140x56 (×0.7 缩小)，透明度呼吸 (0.05 - 0.25)，周期 2 秒
    const breath = 0.5 + 0.5 * Math.sin(time * Math.PI);
    const centerAlpha = 0.05 + 0.20 * breath;
    const midAlpha = centerAlpha * 0.72;

    ctx.save();
    ctx.translate(cx, cy);
    if (angle) ctx.rotate(angle);
    ctx.scale(70, 28); // 140x56
    const glowGrad = ctx.createRadialGradient(0, 0, 0.05, 0, 0, 1);
    glowGrad.addColorStop(0, `rgba(224, 242, 254, ${centerAlpha.toFixed(3)})`);
    glowGrad.addColorStop(0.55, `rgba(56, 189, 248, ${midAlpha.toFixed(3)})`);
    glowGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = glowGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

const WEST_AUTOPSY_CORPSE_MAX_HP = 120;
const WEST_AUTOPSY_TABLES = {
    j1_cerberus: {
        id: 'j1_cerberus',
        corpseType: 'cerberus',
        cx: 601.3,
        cy: 1035.6,
        angle: -0.665,
        maxHp: WEST_AUTOPSY_CORPSE_MAX_HP,
        hp: WEST_AUTOPSY_CORPSE_MAX_HP,
        strap1Broken: false,
        strap2Broken: false,
        freed: false,
        creatureSpawned: false,
        lastHitTime: -10,
        strap1SnapTime: -10,
        strap2SnapTime: -10,
        hitSeed: 0
    },
    j2_demon: {
        id: 'j2_demon',
        corpseType: 'demon',
        cx: 594.2,
        cy: 1335.3,
        angle: 0.5824,
        maxHp: WEST_AUTOPSY_CORPSE_MAX_HP,
        hp: WEST_AUTOPSY_CORPSE_MAX_HP,
        strap1Broken: false,
        strap2Broken: false,
        freed: false,
        creatureSpawned: false,
        lastHitTime: -10,
        strap1SnapTime: -10,
        strap2SnapTime: -10,
        hitSeed: 0
    }
};

function getWestAutopsyTableId(cx, cy, corpseType) {
    if (corpseType === 'empty_blood') return null;
    if (corpseType === 'demon') return 'j2_demon';
    if (corpseType === 'cerberus') return 'j1_cerberus';
    return null;
}

function getWestAutopsyTableState(tableId) {
    if (!tableId || !WEST_AUTOPSY_TABLES[tableId]) return null;
    return WEST_AUTOPSY_TABLES[tableId];
}

function isPointInWestAutopsyCorpseSlot(lx, ly) {
    // 解剖槽局部区域：slotX = -61.5, slotY = -15.5, slotW = 92, slotH = 31
    return lx >= -61.5 && lx <= 30.5 && ly >= -15.5 && ly <= 15.5;
}

function evictWestAutopsyTableCache(tableId) {
    if (typeof window === 'undefined' || !tableId) return;
    const prefix = '__westAutopsyCorpseV7_' + tableId + '_';
    const keys = Object.keys(window);
    for (let i = 0; i < keys.length; i++) {
        if (keys[i].startsWith(prefix)) {
            delete window[keys[i]];
        }
    }
}

function resetWestAutopsyTables() {
    const ids = Object.keys(WEST_AUTOPSY_TABLES);
    for (let i = 0; i < ids.length; i++) {
        const st = WEST_AUTOPSY_TABLES[ids[i]];
        if (!st) continue;
        st.maxHp = WEST_AUTOPSY_CORPSE_MAX_HP;
        st.hp = WEST_AUTOPSY_CORPSE_MAX_HP;
        st.strap1Broken = false;
        st.strap2Broken = false;
        st.freed = false;
        st.creatureSpawned = false;
        st.lastHitTime = -10;
        st.strap1SnapTime = -10;
        st.strap2SnapTime = -10;
        st.hitSeed = 0;
    }
    if (typeof window !== 'undefined') {
        const keys = Object.keys(window);
        for (let i = 0; i < keys.length; i++) {
            if (keys[i].startsWith('__westAutopsyCorpseV7_')) {
                delete window[keys[i]];
            }
        }
    }
}

function damageWestAutopsyTable(tableId, damage, hitLocalX, hitLocalY) {
    const st = getWestAutopsyTableState(tableId);
    if (!st || st.freed || st.hp <= 0) return { hit: false };

    const dmg = Math.max(0, Number(damage) || 0);
    if (dmg <= 0) return { hit: false };

    const now = Date.now() * 0.001;
    const prevHp = st.hp;
    st.hp = Math.max(0, st.hp - dmg);
    st.lastHitTime = now;
    st.hitSeed = (st.hitSeed + 1) % 1000;

    let justBrokeStrap1 = false;
    let justBrokeStrap2 = false;
    let justFreed = false;

    // 血量过半（<= 50%，即 <= 60）第一条束带（胸肩 bx=-22）崩断
    if (!st.strap1Broken && st.hp <= st.maxHp * 0.5) {
        st.strap1Broken = true;
        st.strap1SnapTime = now;
        justBrokeStrap1 = true;
    }

    // 血量归零瞬间：第二条束带（腰腹 bx=-6）崩断，尸体同步脱离台面
    if (st.hp <= 0) {
        st.hp = 0;
        if (!st.strap2Broken) {
            st.strap2Broken = true;
            st.strap2SnapTime = now;
            justBrokeStrap2 = true;
        }
        st.freed = true;
        justFreed = true;
        evictWestAutopsyTableCache(tableId);
    }

    return {
        hit: true,
        table: st,
        prevHp,
        hp: st.hp,
        maxHp: st.maxHp,
        justBrokeStrap1,
        justBrokeStrap2,
        justFreed,
        hitLocalX: typeof hitLocalX === 'number' ? hitLocalX : -14,
        hitLocalY: typeof hitLocalY === 'number' ? hitLocalY : 0
    };
}

if (typeof window !== 'undefined') {
    window.WEST_AUTOPSY_TABLES = WEST_AUTOPSY_TABLES;
    window.getWestAutopsyTableId = getWestAutopsyTableId;
    window.getWestAutopsyTableState = getWestAutopsyTableState;
    window.isPointInWestAutopsyCorpseSlot = isPointInWestAutopsyCorpseSlot;
    window.damageWestAutopsyTable = damageWestAutopsyTable;
    window.resetWestAutopsyTables = resetWestAutopsyTables;
}

function drawWestAutopsyRingLampFrameStatic(ctx) {
    // 环形灯组静态支架：北侧吊臂 (0, -22) -> (0, -38)
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-1.4, -38, 2.8, 16);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-0.9, -38, 1.8, 16);

    ctx.fillStyle = '#94a3b8';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.arc(0, -38, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 吊臂上的灯控盒（小盒 + 开关 + 绿色指示灯）+ 细珠拉链
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 0.6;
    ctx.fillRect(-3.6, -34.5, 7.2, 4.5);
    ctx.strokeRect(-3.6, -34.5, 7.2, 4.5);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-2.4, -33.0, 2.2, 1.4);
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(1.8, -32.2, 0.8, 0, Math.PI * 2);
    ctx.fill();

    // 拉链（细珠链从灯控盒右侧垂下）
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 0.5;
    ctx.setLineDash([0.8, 0.8]);
    ctx.beginPath();
    ctx.moveTo(4.2, -31.5);
    ctx.lineTo(4.6, -23.0);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(4.6, -22.5, 0.9, 0, Math.PI * 2);
    ctx.fill();

    // 环形灯框：直径 37 (r = 18.5)
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, 18.5, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.arc(0, 0, 18.5, 0, Math.PI * 2);
    ctx.stroke();

    // 8 盏灯直径 7 (r = 3.5)
    for (let i = 0; i < 8; i++) {
        const theta = -Math.PI / 2 + i * (Math.PI / 4);
        const lx = Math.cos(theta) * 18.5;
        const ly = Math.sin(theta) * 18.5;

        const housingGrad = ctx.createRadialGradient(lx - 0.8, ly - 0.8, 0.4, lx, ly, 3.5);
        housingGrad.addColorStop(0, '#f1f5f9');
        housingGrad.addColorStop(0.7, '#94a3b8');
        housingGrad.addColorStop(1, '#475569');
        ctx.fillStyle = housingGrad;
        ctx.beginPath();
        ctx.arc(lx, ly, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 0.85;
        ctx.stroke();

        // 暗态基底：蓝环与灯芯保留可见
        ctx.fillStyle = '#0c4a6e';
        ctx.beginPath();
        ctx.arc(lx, ly, 2.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 0.5;
        ctx.stroke();
        ctx.fillStyle = '#7dd3fc';
        ctx.beginPath();
        ctx.arc(lx, ly, 0.8, 0, Math.PI * 2);
        ctx.fill();
    }
}

function drawWestAutopsyBrokenStrapEnds(ctx, bx, isFreed = false, whip = 0) {
    // 崩断垂挂束带：断口锯齿不齐、向槽外缘斜向垂落（与 J3/J4 整齐收好的空台束带明显区分）
    const seed = (bx === -22) ? 1 : -1;
    const northLen = isFreed ? (bx === -22 ? 9.5 : 8.2) : 7.0;
    const southLen = isFreed ? (bx === -22 ? 8.0 : 10.2) : 6.6;
    const northTilt = (isFreed ? (0.34 * seed) : (0.52 * seed)) + whip * 0.25 * seed;
    const southTilt = (isFreed ? (-0.42 * seed) : (-0.48 * seed)) - whip * 0.25 * seed;

    // 北侧崩断垂头（从 y=-15.5 处向北/斜外侧弹开垂挂）
    ctx.save();
    ctx.translate(bx, -15.5);
    ctx.rotate(northTilt);
    ctx.fillStyle = '#451a03';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.moveTo(-1.6, 0);
    ctx.lineTo(1.6, 0);
    ctx.lineTo(1.7, -northLen + 1.4);
    ctx.lineTo(0.4, -northLen);
    ctx.lineTo(-0.5, -northLen + 1.8);
    ctx.lineTo(-1.7, -northLen + 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // 撕裂毛边线头
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 0.45;
    ctx.beginPath();
    ctx.moveTo(-0.8, -northLen + 1.2); ctx.lineTo(-1.4, -northLen - 1.3);
    ctx.moveTo(0.6, -northLen + 0.6); ctx.lineTo(1.2, -northLen - 1.6);
    ctx.stroke();
    ctx.restore();

    // 南侧崩断垂头（从 y=+15.5 处向南/斜外侧垂落）
    ctx.save();
    ctx.translate(bx, 15.5);
    ctx.rotate(southTilt);
    ctx.fillStyle = '#451a03';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.moveTo(-1.6, 0);
    ctx.lineTo(1.6, 0);
    ctx.lineTo(1.8, southLen - 1.1);
    ctx.lineTo(0.5, southLen + 0.4);
    ctx.lineTo(-0.4, southLen - 1.6);
    ctx.lineTo(-1.7, southLen - 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // 崩断残留半片歪斜金属扣环（仅一侧偶留残件）
    if (bx === -6) {
        ctx.fillStyle = '#94a3b8';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 0.45;
        ctx.fillRect(-1.8, southLen - 3.6, 3.6, 1.8);
        ctx.strokeRect(-1.8, southLen - 3.6, 3.6, 1.8);
    }
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 0.45;
    ctx.beginPath();
    ctx.moveTo(-0.9, southLen - 0.6); ctx.lineTo(-1.5, southLen + 1.5);
    ctx.moveTo(0.7, southLen - 0.4); ctx.lineTo(1.3, southLen + 1.4);
    ctx.stroke();
    ctx.restore();
}

function drawWestAutopsyStrainedStrap(ctx, bx, strain, bulgeX) {
    // 受力绷紧变形的束带：向挣扎方向拉弯、皮带边缘发白绷紧、带扣偏移颤动
    const bend = bulgeX * (1 + strain * 1.4);
    ctx.save();
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.moveTo(bx, -15.5);
    ctx.quadraticCurveTo(bx + bend, 0, bx, 15.5);
    ctx.stroke();

    ctx.strokeStyle = strain > 0.55 ? '#b45309' : '#78350f';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(bx - 1.4, -15.5);
    ctx.quadraticCurveTo(bx - 1.4 + bend, 0, bx - 1.4, 15.5);
    ctx.moveTo(bx + 1.4, -15.5);
    ctx.quadraticCurveTo(bx + 1.4 + bend, 0, bx + 1.4, 15.5);
    ctx.stroke();

    // 金属带扣随拉弯偏移
    const buckleX = bx + bend * 0.52;
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.55;
    ctx.fillRect(buckleX - 2.1, -2.0, 4.2, 4.0);
    ctx.strokeRect(buckleX - 2.1, -2.0, 4.2, 4.0);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(buckleX - 0.8, -0.8, 1.6, 1.6);
    ctx.restore();
}

function drawWestAutopsyCorpseDynamic(ctx, cx, cy, angle, corpseType, state, time) {
    // 受损挣扎动态层（0 < hp < maxHp 且未挣脱）：实时抽搐、束带绷紧变形、过半血量第一条束带崩断后半边挣起挣扎
    const maxHp = state.maxHp || WEST_AUTOPSY_CORPSE_MAX_HP;
    const dmgRatio = Math.max(0, Math.min(1, 1 - state.hp / maxHp)); // 0 -> 1
    const hitAge = Math.max(0, time - (state.lastHitTime || -10));
    const hitKick = hitAge < 0.45 ? Math.pow(1 - hitAge / 0.45, 1.8) : 0;

    // 抽搐幅度随血量降低加大，第一条束带崩断后挣扎显著加剧
    const baseAmp = 0.55 + dmgRatio * 2.2 + (state.strap1Broken ? 1.45 : 0);
    const freq = 14 + dmgRatio * 14 + (state.strap1Broken ? 8 : 0);
    const jitterX = (Math.sin(time * freq) * 0.6 + Math.sin(time * (freq * 1.73 + 1.2)) * 0.4) * (baseAmp * 0.55 + hitKick * 2.2);
    const jitterY = (Math.cos(time * (freq * 1.15)) * 0.65 + Math.sin(time * (freq * 2.1)) * 0.35) * (baseAmp * 0.85 + hitKick * 2.6);

    // 过半血量第一条束带崩断：半边挣起又被第二条束带 (bx=-6) 压住的周期性挣脱动作
    const heaveWave = state.strap1Broken ? (0.5 + 0.5 * Math.sin(time * 9.5 + (corpseType === 'demon' ? 1.4 : 0))) : 0;
    const halfRiseSign = (corpseType === 'demon') ? -1 : 1; // 朝房间空地一侧扭身挣起
    const rotWrench = state.strap1Broken
        ? (halfRiseSign * (0.09 + 0.14 * heaveWave) + Math.sin(time * 24) * (0.045 + hitKick * 0.08))
        : (Math.sin(time * freq * 0.9) * (0.025 + dmgRatio * 0.045 + hitKick * 0.05));
    const liftScale = 1 + (state.strap1Broken ? (0.04 + 0.05 * heaveWave) : (dmgRatio * 0.025)) + hitKick * 0.04;

    ctx.save();
    ctx.translate(cx, cy);
    if (angle) ctx.rotate(angle);

    // 槽内暗色血迹（受损后略微扩散）
    [
        { x: -32, y: 8.5, rx: 7.4 + dmgRatio * 1.4, ry: 3.4 + dmgRatio * 0.8, rot: 0.25 },
        { x: -10, y: -9.5, rx: 8.5 + dmgRatio * 1.6, ry: 3.1 + dmgRatio * 0.8, rot: -0.18 },
        { x: 12, y: 6.2, rx: 6.0 + dmgRatio * 1.0, ry: 2.8 + dmgRatio * 0.6, rot: 0.15 }
    ].forEach(bp => {
        ctx.fillStyle = '#450a0a';
        ctx.beginPath();
        ctx.ellipse(bp.x, bp.y, bp.rx, bp.ry, bp.rot, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(127, 29, 29, 0.85)';
        ctx.beginPath();
        ctx.ellipse(bp.x - 0.8, bp.y - 0.4, bp.rx * 0.68, bp.ry * 0.62, bp.rot, 0, Math.PI * 2);
        ctx.fill();
    });

    // 挣扎中的尸体（以第二条束带 bx=-6 为支点扭动/半起）
    ctx.save();
    ctx.translate(-6, 0);
    ctx.rotate(rotWrench);
    ctx.scale(liftScale, liftScale);
    ctx.translate(6 + jitterX, jitterY + (state.strap1Broken ? halfRiseSign * heaveWave * 2.2 : 0));
    if (corpseType === 'demon') {
        drawAutopsySupineDemon(ctx, -18, 0, Math.PI / 2);
    } else {
        drawAutopsySupineCerberus(ctx, -17, 0, Math.PI);
    }
    ctx.restore();

    // 束带 1（胸肩 bx=-22）：完好时随抽搐绷紧，过半血量崩断弹开
    if (state.strap1Broken) {
        const snapAge = Math.max(0, time - (state.strap1SnapTime || -10));
        const whip = snapAge < 0.35 ? Math.sin(snapAge * 36) * (1 - snapAge / 0.35) : 0;
        drawWestAutopsyBrokenStrapEnds(ctx, -22, false, whip);
    } else {
        const bulge1 = jitterX * 0.75 + Math.sin(time * freq) * (0.8 + dmgRatio * 2.1);
        drawWestAutopsyStrainedStrap(ctx, -22, dmgRatio, bulge1);
    }

    // 束带 2（腰腹 bx=-6）：持续承压变形，第一条断后受力明显加剧
    const strain2 = state.strap1Broken ? Math.min(1, 0.55 + dmgRatio * 0.45) : dmgRatio * 0.75;
    const bulge2 = jitterX * 0.9 + (state.strap1Broken ? (halfRiseSign * heaveWave * 2.4 + Math.sin(time * 22) * 1.4) : (Math.sin(time * freq + 0.8) * (0.6 + dmgRatio * 1.6)));
    drawWestAutopsyStrainedStrap(ctx, -6, strain2, bulge2);

    ctx.restore();
}

function drawWestAutopsyCorpseLayerStatic(ctx, cx, cy, angle = 0, corpseType = 'cerberus', freedState = false) {
    // 槽内暗色血迹 + 尸体（三头犬 / 恶魔 / 无尸体干涸血迹 / 挣脱后干涸血迹与崩断垂挂束带） + Ø37 环形灯组支架/拉链/灯控盒
    ctx.save();
    ctx.translate(cx, cy);
    if (angle) ctx.rotate(angle);

    if (corpseType === 'empty_blood') {
        drawAutopsyDriedBloodSlot(ctx);

        // 解开的束带（垂挂/收于槽南北边缘）
        [-22, -6].forEach(bx => {
            [-15.5, 10.5].forEach((sy, idx) => {
                ctx.fillStyle = '#451a03';
                ctx.fillRect(bx - 1.6, sy, 3.2, 5.0);
                ctx.strokeStyle = '#78350f';
                ctx.lineWidth = 0.55;
                ctx.strokeRect(bx - 1.6, sy, 3.2, 5.0);
                if (idx === 0) {
                    ctx.fillStyle = '#cbd5e1';
                    ctx.strokeStyle = '#0f172a';
                    ctx.lineWidth = 0.5;
                    ctx.fillRect(bx - 1.9, sy + 2.8, 3.8, 2.2);
                    ctx.strokeRect(bx - 1.9, sy + 2.8, 3.8, 2.2);
                }
            });
        });
    } else if (freedState) {
        // 挣脱后解剖台外观：尸体消失，槽内留干涸血迹（参照 J3/J4 方案）+ 两条束带崩断垂挂状
        drawAutopsyDriedBloodSlot(ctx);

        // 挣脱翻下台侧的暗红拖擦血迹
        const exitDir = (corpseType === 'demon') ? -1 : 1;
        ctx.strokeStyle = 'rgba(92, 16, 16, 0.72)';
        ctx.lineWidth = 2.0;
        ctx.lineCap = 'round';
        [-24, -14, -4].forEach((sx, k) => {
            ctx.beginPath();
            ctx.moveTo(sx, exitDir * 4.5);
            ctx.quadraticCurveTo(sx + (k - 1) * 2.5, exitDir * 11.5, sx + (k - 1) * 3.8, exitDir * 16.5);
            ctx.stroke();
        });

        // 两条崩断垂挂束带（断口锯齿、垂落带头，不整齐收起）
        drawWestAutopsyBrokenStrapEnds(ctx, -22, true, 0);
        drawWestAutopsyBrokenStrapEnds(ctx, -6, true, 0);
    } else {
        // 暗色血迹
        [
            { x: -32, y: 8.5, rx: 7.4, ry: 3.4, rot: 0.25 },
            { x: -10, y: -9.5, rx: 8.5, ry: 3.1, rot: -0.18 },
            { x: 12, y: 6.2, rx: 6.0, ry: 2.8, rot: 0.15 }
        ].forEach(bp => {
            ctx.fillStyle = '#450a0a';
            ctx.beginPath();
            ctx.ellipse(bp.x, bp.y, bp.rx, bp.ry, bp.rot, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(127, 29, 29, 0.85)';
            ctx.beginPath();
            ctx.ellipse(bp.x - 0.8, bp.y - 0.4, bp.rx * 0.68, bp.ry * 0.62, bp.rot, 0, Math.PI * 2);
            ctx.fill();
        });

        // 68px 尸体（居中于解剖槽）
        if (corpseType === 'demon') {
            drawAutopsySupineDemon(ctx, -18, 0, Math.PI / 2);
        } else {
            drawAutopsySupineCerberus(ctx, -17, 0, Math.PI);
        }

        // 2 条固定束带（横过尸体：棕色皮带 + 金属带扣 + 扣孔）
        [-22, -6].forEach(bx => {
            ctx.fillStyle = '#451a03';
            ctx.fillRect(bx - 1.6, -15.5, 3.2, 31);
            ctx.strokeStyle = '#78350f';
            ctx.lineWidth = 0.55;
            ctx.strokeRect(bx - 1.6, -15.5, 3.2, 31);
            // 金属皮带扣
            ctx.fillStyle = '#cbd5e1';
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 0.55;
            ctx.fillRect(bx - 2.1, -2.0, 4.2, 4.0);
            ctx.strokeRect(bx - 2.1, -2.0, 4.2, 4.0);
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(bx - 0.8, -0.8, 1.6, 1.6);
        });
    }

    drawWestAutopsyRingLampFrameStatic(ctx);

    ctx.restore();
}

// 2026-11-21 动态层节流缓存：每 0.1s 重绘一次进离屏缓存，其余帧直接贴图（见 __dynDrawCached）。
function drawWestAutopsyRingLampsDynamic(ctx, cx, cy, time, angle = 0) {
    __dynDrawCached(ctx, 'drawWestAutopsyRingLampsDynamic', 360, 320, cx, cy, (octx) => drawWestAutopsyRingLampsDynamicImpl(octx, cx, cy, time, angle));
}
function drawWestAutopsyRingLampsDynamicImpl(ctx, cx, cy, time, angle = 0) {
    // 8 盏灯单双号反相呼吸：周期 2 秒，亮度 0.30 - 1.00，直径 7 (r = 3.5)
    const phaseBase = Math.sin(time * Math.PI);
    ctx.save();
    ctx.translate(cx, cy);
    if (angle) ctx.rotate(angle);
    for (let i = 0; i < 8; i++) {
        const theta = -Math.PI / 2 + i * (Math.PI / 4);
        const lx = Math.cos(theta) * 18.5;
        const ly = Math.sin(theta) * 18.5;
        const groupWave = (i % 2 === 0) ? (0.5 + 0.5 * phaseBase) : (0.5 - 0.5 * phaseBase);
        const brightness = 0.30 + 0.70 * groupWave;

        ctx.save();
        ctx.globalAlpha = brightness;

        if (brightness > 0.42) {
            const haloGrad = ctx.createRadialGradient(lx, ly, 1.0, lx, ly, 6.0);
            haloGrad.addColorStop(0, 'rgba(56, 189, 248, 0.38)');
            haloGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
            ctx.fillStyle = haloGrad;
            ctx.beginPath();
            ctx.arc(lx, ly, 6.0, 0, Math.PI * 2);
            ctx.fill();
        }

        const lensGrad = ctx.createRadialGradient(lx, ly, 0.3, lx, ly, 2.35);
        lensGrad.addColorStop(0, '#ffffff');
        lensGrad.addColorStop(0.45, '#7dd3fc');
        lensGrad.addColorStop(0.85, '#0284c7');
        lensGrad.addColorStop(1, '#0369a1');
        ctx.fillStyle = lensGrad;
        ctx.beginPath();
        ctx.arc(lx, ly, 2.35, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#bae6fd';
        ctx.lineWidth = 0.55;
        ctx.stroke();

        ctx.fillStyle = '#f0f9ff';
        ctx.beginPath();
        ctx.arc(lx, ly, 0.85, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
    ctx.restore();
}

function drawWestAutopsyTableAssembly(ctx, cx, cy, time = 0, angle = 0, corpseType = 'cerberus') {
    drawWestAutopsyTableDeckStatic(ctx, cx, cy, angle);
    drawWestAutopsyTableGlowDynamic(ctx, cx, cy, time, angle);
    drawWestAutopsyCorpseLayerStatic(ctx, cx, cy, angle, corpseType);
    drawWestAutopsyRingLampsDynamic(ctx, cx, cy, time, angle);
}

function drawDetailedHeartOrgan(ctx, hx, hy, sc, hasCore, time = 0, phase = 0) {
    // 心脏搏动不变：周期约 1 秒，缩放 1.0 - 1.06，裂纹与核心呼吸 0.5 - 1.0
    const beatWave = 0.5 + 0.5 * Math.sin(time * Math.PI * 2 + phase);
    const beatScale = 1.0 + 0.06 * beatWave;
    const crackAlpha = 0.5 + 0.5 * beatWave;

    ctx.save();
    ctx.translate(hx, hy);
    ctx.scale(sc * beatScale, sc * beatScale);

    ctx.fillStyle = 'rgba(15, 5, 5, 0.48)';
    ctx.beginPath();
    ctx.ellipse(0.6, 1.4, 5.4, 4.8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#5c1414';
    ctx.strokeStyle = '#2c0808';
    ctx.lineWidth = 0.6;
    ctx.fillRect(-2.1, -7.0, 2.0, 2.8);
    ctx.strokeRect(-2.1, -7.0, 2.0, 2.8);
    ctx.fillRect(0.5, -6.6, 1.8, 2.5);
    ctx.strokeRect(0.5, -6.6, 1.8, 2.5);

    const hGrad = ctx.createRadialGradient(-1.2, -1.2, 0.8, 0, 0, 7.0);
    hGrad.addColorStop(0, '#991b1b');
    hGrad.addColorStop(0.65, '#7f1d1d');
    hGrad.addColorStop(1, '#450a0a');
    ctx.fillStyle = hGrad;
    ctx.beginPath();
    ctx.moveTo(0, 6.0);
    ctx.bezierCurveTo(-6.4, 2.5, -6.8, -4.2, -2.1, -5.0);
    ctx.bezierCurveTo(0, -5.2, 0, -3.1, 0, -3.1);
    ctx.bezierCurveTo(0, -3.1, 0, -5.2, 2.1, -5.0);
    ctx.bezierCurveTo(6.8, -4.2, 6.4, 2.5, 0, 6.0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#2c0808';
    ctx.lineWidth = 0.85;
    ctx.stroke();

    ctx.strokeStyle = '#3b0707';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-0.3, -2.9);
    ctx.quadraticCurveTo(0.8, 1.1, -0.2, 5.2);
    ctx.stroke();

    ctx.strokeStyle = '#4c0519';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(-1.0, -2.1); ctx.quadraticCurveTo(-3.1, -0.2, -3.6, 2.1);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0.4, -1.5); ctx.quadraticCurveTo(2.9, 0.2, 3.5, 2.3);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-0.2, 0.8); ctx.quadraticCurveTo(-2.1, 2.4, -1.5, 4.2);
    ctx.stroke();

    ctx.save();
    ctx.globalAlpha = crackAlpha;
    ctx.strokeStyle = hasCore ? '#fb923c' : '#ea580c';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(-3.1, -2.4); ctx.lineTo(-0.8, 0.2); ctx.lineTo(2.7, -1.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-0.8, 0.2); ctx.lineTo(0.4, 3.9);
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = 'rgba(254, 202, 202, 0.42)';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.arc(-2.3, -1.9, 2.1, -2.6, -1.1);
    ctx.stroke();

    if (hasCore) {
        const coreAlpha = 0.55 + 0.45 * beatWave;
        ctx.save();
        ctx.globalAlpha = coreAlpha;
        ctx.fillStyle = 'rgba(249, 115, 22, 0.48)';
        ctx.beginPath();
        ctx.arc(-0.4, 0.3, 2.3 + 0.35 * beatWave, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fde68a';
        ctx.beginPath();
        ctx.arc(-0.4, 0.3, 1.25 + 0.2 * beatWave, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    ctx.restore();
}

function drawWestAutopsyTrayStatic(ctx, cx, cy, trayKind, angle = 0, driedBloodOnly = false) {
    // 0.7x 托盘 30x20：盘脚 + 外翻盘沿 + 角排水孔 + 蚀刻小标签 (HEART/TOOLS/LIVER/GUT)
    const W = 30, H = 20;
    const halfW = W / 2, halfH = H / 2;
    const tagText = trayKind === 'hearts' ? 'HEART' : (trayKind === 'organs' ? 'LIVER' : (trayKind === 'intestines' ? 'GUT' : 'TOOLS'));

    ctx.save();
    ctx.translate(cx, cy);
    if (angle) ctx.rotate(angle);

    // 1) 盘脚 + 地面投影
    ctx.fillStyle = 'rgba(2, 10, 8, 0.55)';
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(-halfW - 0.8, -halfH + 0.6, W + 1.6, H + 1.6, 2.8) : ctx.rect(-halfW - 0.8, -halfH + 0.6, W + 1.6, H + 1.6);
    ctx.fill();
    [
        [-halfW + 1.5, -halfH + 1.5], [halfW - 1.5, -halfH + 1.5],
        [-halfW + 1.5, halfH - 1.5], [halfW - 1.5, halfH - 1.5]
    ].forEach(([fx, fy]) => {
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(fx, fy, 1.3, 0, Math.PI * 2);
        ctx.fill();
    });

    // 2) 不锈钢浅口盘外翻沿
    const rimGrad = ctx.createLinearGradient(-halfW, -halfH, halfW, halfH);
    rimGrad.addColorStop(0, '#f1f5f9');
    rimGrad.addColorStop(0.5, '#cbd5e1');
    rimGrad.addColorStop(1, '#64748b');
    ctx.fillStyle = rimGrad;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(-halfW, -halfH, W, H, 2.8) : ctx.rect(-halfW, -halfH, W, H);
    ctx.fill();
    ctx.strokeStyle = '#061511';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.45)';
    ctx.lineWidth = 0.55;
    ctx.stroke();

    // 3) 内盘底 (25x15) + 四角排水孔
    const innerGrad = ctx.createLinearGradient(-halfW + 2.5, -halfH + 2.5, halfW - 2.5, halfH - 2.5);
    innerGrad.addColorStop(0, '#64748b');
    innerGrad.addColorStop(0.5, '#94a3b8');
    innerGrad.addColorStop(1, '#475569');
    ctx.fillStyle = innerGrad;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(-halfW + 2.4, -halfH + 2.4, W - 4.8, H - 4.8, 1.8) : ctx.rect(-halfW + 2.4, -halfH + 2.4, W - 4.8, H - 4.8);
    ctx.fill();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 0.65;
    ctx.stroke();

    [
        [-halfW + 3.6, -halfH + 3.6], [halfW - 3.6, -halfH + 3.6],
        [-halfW + 3.6, halfH - 3.6], [halfW - 3.6, halfH - 3.6]
    ].forEach(([dx, dy]) => {
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(dx, dy, 0.55, 0, Math.PI * 2);
        ctx.fill();
    });

    // 4) 内容（按 0.64 缩放在内盘排布；若 driedBloodOnly 则删去内脏改为干涸血迹）
    if (driedBloodOnly && trayKind !== 'tools') {
        ctx.save();
        ctx.scale(0.64, 0.64);
        const seedIdx = trayKind === 'hearts' ? 0 : (trayKind === 'organs' ? 1 : 2);
        const bloodBlobs = seedIdx === 0 ? [
            { x: -7.5, y: -1.8, rx: 6.4, ry: 4.0, rot: 0.25 },
            { x: 7.8, y: 2.2, rx: 5.5, ry: 3.4, rot: -0.3 }
        ] : (seedIdx === 1 ? [
            { x: -6.0, y: 1.5, rx: 7.0, ry: 4.2, rot: -0.18 },
            { x: 6.8, y: -2.5, rx: 5.8, ry: 3.6, rot: 0.22 }
        ] : [
            { x: -3.5, y: -0.5, rx: 8.2, ry: 4.6, rot: 0.12 },
            { x: 9.2, y: 3.0, rx: 4.6, ry: 2.8, rot: -0.25 }
        ]);
        bloodBlobs.forEach((b, idx) => {
            ctx.fillStyle = 'rgba(69, 10, 10, 0.52)';
            ctx.beginPath();
            ctx.ellipse(b.x, b.y, b.rx + 1.4, b.ry + 1.0, b.rot, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#3b0a0a';
            ctx.beginPath();
            ctx.ellipse(b.x, b.y, b.rx, b.ry, b.rot, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#260505';
            ctx.beginPath();
            ctx.ellipse(b.x + 0.4, b.y + 0.2, b.rx * 0.56, b.ry * 0.52, b.rot, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = '#5c1919';
            ctx.lineWidth = 0.55;
            ctx.beginPath();
            ctx.ellipse(b.x, b.y, b.rx * 0.9, b.ry * 0.88, b.rot, 0.3 + idx * 0.7, 2.5 + idx * 0.7);
            ctx.stroke();

            ctx.strokeStyle = '#140303';
            ctx.lineWidth = 0.45;
            for (let c = 0; c < 5; c++) {
                const ang = b.rot + c * (Math.PI * 2 / 5) + seedIdx * 0.4;
                ctx.beginPath();
                ctx.moveTo(b.x + Math.cos(ang) * b.rx * 0.52, b.y + Math.sin(ang) * b.ry * 0.52);
                ctx.lineTo(b.x + Math.cos(ang + 0.12) * b.rx * 1.08, b.y + Math.sin(ang + 0.12) * b.ry * 1.08);
                ctx.stroke();
            }
        });
        // 干涸拖抹血痕与零星干血点
        ctx.strokeStyle = 'rgba(76, 16, 16, 0.75)';
        ctx.lineCap = 'round';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(-13.5 + seedIdx * 2, 4.5 - seedIdx * 3);
        ctx.quadraticCurveTo(0, 1.5 - seedIdx, 12.5 - seedIdx, -3.5 + seedIdx * 2.5);
        ctx.stroke();
        [[-13, -6], [12, -5.5], [1.5, 6.2], [-10, 6.5]].forEach(([sx, sy], k) => {
            ctx.fillStyle = '#3b0a0a';
            ctx.beginPath();
            ctx.arc(sx + (seedIdx - 1) * 1.2, sy, 0.85 + (k % 2) * 0.35, 0, Math.PI * 2);
            ctx.fill();
        });
        ctx.restore();
    } else if (trayKind === 'hearts') {
        ctx.save();
        ctx.scale(0.64, 0.64);
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(20, 4, 4, 0.50)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-16.5, 6.2); ctx.bezierCurveTo(-11.5, 10.6, -4.0, 3.2, 2.8, 8.2);
        ctx.stroke();
        ctx.strokeStyle = '#7f1d1d';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-16.5, 5.6); ctx.bezierCurveTo(-11.5, 10.0, -4.0, 2.6, 2.8, 7.6);
        ctx.stroke();
        ctx.strokeStyle = '#b91c1c';
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        ctx.moveTo(-16.2, 5.3); ctx.bezierCurveTo(-11.5, 9.6, -4.0, 2.2, 2.5, 7.2);
        ctx.stroke();
        ctx.restore();
    } else if (trayKind === 'organs') {
        ctx.save();
        ctx.scale(0.64, 0.64);
        const liverGrad = ctx.createLinearGradient(-17, -8.5, -1, 3.5);
        liverGrad.addColorStop(0, '#6b21a8');
        liverGrad.addColorStop(0.6, '#4c1d95');
        liverGrad.addColorStop(1, '#3b0764');
        ctx.fillStyle = liverGrad;
        ctx.beginPath();
        ctx.moveTo(-17.2, 1.5);
        ctx.quadraticCurveTo(-16.5, -8.8, -5.5, -8.4);
        ctx.quadraticCurveTo(0.2, -6.6, -1.8, 0.5);
        ctx.quadraticCurveTo(-9.0, 3.5, -17.2, 1.5);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#1e1b4b';
        ctx.lineWidth = 0.8;
        ctx.stroke();

        ctx.fillStyle = '#475569';
        ctx.fillRect(8.3, -9.8, 2.4, 4.4);
        [-1, 1].forEach(side => {
            const lx = 9.5 + side * 4.5;
            const lungGrad = ctx.createRadialGradient(lx - 1.0, -2.0, 0.5, lx, -0.5, 6.5);
            lungGrad.addColorStop(0, '#6b21a8');
            lungGrad.addColorStop(0.65, '#581c87');
            lungGrad.addColorStop(1, '#3b0764');
            ctx.fillStyle = lungGrad;
            ctx.beginPath();
            ctx.ellipse(lx, -0.5, 3.8, 6.1, side * 0.12, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#2e1065';
            ctx.lineWidth = 0.75;
            ctx.stroke();
        });
        ctx.restore();
    } else if (trayKind === 'intestines') {
        ctx.save();
        ctx.scale(0.64, 0.64);
        const bowelLoops = [
            { x0: -15.5, y0: -5.5, cx: -11.5, cy: -10.5, x1: -7.5, y1: -5.2 },
            { x0: -7.5, y0: -5.2, cx: -3.5, cy: 0.2, x1: 0.5, y1: -5.0 },
            { x0: 0.5, y0: -5.0, cx: 4.5, cy: -10.2, x1: 8.2, y1: -4.8 },
            { x0: -15.2, y0: 0.2, cx: -11.2, cy: -4.5, x1: -7.2, y1: 0.5 },
            { x0: -7.2, y0: 0.5, cx: -3.2, cy: 5.5, x1: 0.8, y1: 0.5 },
            { x0: 0.8, y0: 0.5, cx: 4.8, cy: -4.2, x1: 8.5, y1: 1.0 },
            { x0: -14.8, y0: 5.5, cx: -10.8, cy: 1.2, x1: -6.8, y1: 6.0 },
            { x0: -6.8, y0: 6.0, cx: -2.8, cy: 10.6, x1: 1.2, y1: 5.8 },
            { x0: 1.2, y0: 5.8, cx: 5.2, cy: 1.5, x1: 9.0, y1: 6.2 }
        ];
        ctx.lineCap = 'round';
        bowelLoops.forEach((lp, idx) => {
            ctx.strokeStyle = '#2e1065';
            ctx.lineWidth = 1.7;
            ctx.beginPath();
            ctx.moveTo(lp.x0, lp.y0);
            ctx.quadraticCurveTo(lp.cx, lp.cy, lp.x1, lp.y1);
            ctx.stroke();
            ctx.strokeStyle = (idx % 2 === 0) ? '#6b21a8' : '#7e22ce';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(lp.x0, lp.y0);
            ctx.quadraticCurveTo(lp.cx, lp.cy, lp.x1, lp.y1);
            ctx.stroke();
        });
        const gbGrad = ctx.createRadialGradient(13.2, -5.2, 0.6, 14.0, -4.4, 4.5);
        gbGrad.addColorStop(0, '#6ee7b7');
        gbGrad.addColorStop(0.55, '#10b981');
        gbGrad.addColorStop(1, '#065f46');
        ctx.fillStyle = gbGrad;
        ctx.beginPath();
        ctx.ellipse(14.0, -4.4, 3.8, 2.5, -0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    } else {
        // TOOLS：解剖刀x2 + 手术刀柄 + 手术剪 + 镊子 + 止血钳 + 缝合针 + 持针器
        ctx.save();
        ctx.scale(0.64, 0.64);
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 0.65;

        // 解剖刀 x2 + 额外手术刀柄
        [-16.2, -11.4].forEach(sx => {
            ctx.fillStyle = '#e2e8f0';
            ctx.fillRect(sx - 1.0, -2.0, 2.0, 10.5);
            ctx.strokeRect(sx - 1.0, -2.0, 2.0, 10.5);
            ctx.fillStyle = '#f8fafc';
            ctx.beginPath();
            ctx.moveTo(sx - 0.8, -2.0);
            ctx.lineTo(sx - 0.8, -8.5);
            ctx.quadraticCurveTo(sx + 1.8, -6.2, sx + 0.8, -2.0);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        });
        // 备用手术刀柄（带刻槽与接口）
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(-7.2, -7.8, 1.8, 15.5);
        ctx.strokeRect(-7.2, -7.8, 1.8, 15.5);

        // 手术剪
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-2.5, -8.2); ctx.lineTo(1.2, 3.8);
        ctx.moveTo(1.2, -8.2); ctx.lineTo(-2.5, 3.8);
        ctx.stroke();
        [-2.8, 1.5].forEach(rx => {
            ctx.fillStyle = '#cbd5e1';
            ctx.strokeStyle = '#1e293b';
            ctx.lineWidth = 0.6;
            ctx.beginPath();
            ctx.arc(rx, 6.5, 2.1, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        });

        // 镊子
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(5.6, -8.2); ctx.lineTo(4.1, 7.6);
        ctx.moveTo(5.6, -8.2); ctx.lineTo(7.1, 7.6);
        ctx.stroke();

        // 止血钳
        ctx.fillStyle = '#e2e8f0';
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 0.6;
        ctx.fillRect(9.5, -8.2, 2.0, 12.2);
        ctx.strokeRect(9.5, -8.2, 2.0, 12.2);
        [8.7, 12.2].forEach(rx => {
            ctx.fillStyle = '#cbd5e1';
            ctx.beginPath();
            ctx.arc(rx, 6.5, 1.9, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        });

        // 持针器 + 弯缝合针（最东侧）
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(15.0, -5.5, 1.8, 12.5);
        ctx.strokeRect(15.0, -5.5, 1.8, 12.5);
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.arc(15.8, -7.2, 2.4, 0.2, Math.PI * 1.15);
        ctx.stroke();
        ctx.restore();
    }

    // 5) 蚀刻小标签 (HEART / TOOLS / LIVER / GUT，最小字号 >= 2.4px)
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fillRect(-10.5, halfH - 3.6, 21, 3.3);
    ctx.font = 'bold 2.5px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(tagText, 0, halfH - 1.9);

    ctx.restore();
}

// 2026-11-21 动态层节流缓存：每 0.1s 重绘一次进离屏缓存，其余帧直接贴图（见 __dynDrawCached）。
function drawWestAutopsyTrayDynamic(ctx, cx, cy, trayKind, time, angle = 0, driedBloodOnly = false) {
    if (driedBloodOnly || trayKind === 'tools') return;
    __dynDrawCached(ctx, 'drawWestAutopsyTrayDynamic', 90, 90, cx, cy, (octx) => drawWestAutopsyTrayDynamicImpl(octx, cx, cy, trayKind, time, angle));
}
function drawWestAutopsyTrayDynamicImpl(ctx, cx, cy, trayKind, time, angle = 0) {
    if (trayKind === 'tools') return;

    ctx.save();
    ctx.translate(cx, cy);
    if (angle) ctx.rotate(angle);
    ctx.scale(0.64, 0.64);

    if (trayKind === 'hearts') {
        drawDetailedHeartOrgan(ctx, -8.2, -2.0, 1.00, true, time, 0.0);
        drawDetailedHeartOrgan(ctx, 8.8, -4.5, 0.66, false, time, 2.1);
        drawDetailedHeartOrgan(ctx, 10.2, 4.6, 0.63, false, time, 4.2);
    } else if (trayKind === 'organs') {
        const arcaneVessels = [
            { x0: -14.5, y0: 6.2, cx: -6.0, cy: 9.8, x1: 3.5, y1: 6.8, glow: 'rgba(16,185,129,0.42)', core: '#34d399' },
            { x0: 3.5, y0: 6.8, cx: 9.5, cy: 5.0, x1: 15.5, y1: 8.0, glow: 'rgba(16,185,129,0.42)', core: '#34d399' },
            { x0: -9.5, y0: 7.4, cx: -4.5, cy: 4.5, x1: 0.5, y1: 3.2, glow: 'rgba(52,211,153,0.38)', core: '#6ee7b7' },
            { x0: -9.0, y0: -4.2, cx: -1.5, cy: -2.2, x1: 4.2, y1: 0.8, glow: 'rgba(192,132,252,0.45)', core: '#e9d5ff' },
            { x0: 4.2, y0: 0.8, cx: 7.5, cy: -1.5, x1: 12.2, y1: -2.8, glow: 'rgba(192,132,252,0.45)', core: '#d8b4fe' },
            { x0: -4.2, y0: -1.8, cx: -1.2, cy: 2.2, x1: 1.2, y1: 5.5, glow: 'rgba(168,85,247,0.40)', core: '#c084fc' }
        ];
        ctx.lineCap = 'round';
        arcaneVessels.forEach((v, idx) => {
            const pulseA = 0.75 + 0.25 * Math.sin(time * Math.PI + idx * 0.55);
            ctx.save();
            ctx.globalAlpha = pulseA;
            ctx.strokeStyle = v.glow;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(v.x0, v.y0);
            ctx.quadraticCurveTo(v.cx, v.cy, v.x1, v.y1);
            ctx.stroke();
            ctx.strokeStyle = v.core;
            ctx.lineWidth = 0.7;
            ctx.beginPath();
            ctx.moveTo(v.x0, v.y0);
            ctx.quadraticCurveTo(v.cx, v.cy, v.x1, v.y1);
            ctx.stroke();
            ctx.restore();
        });
    } else if (trayKind === 'intestines') {
        const gbPulse = 0.75 + 0.25 * Math.sin(time * Math.PI + 0.8);
        ctx.save();
        ctx.globalAlpha = gbPulse;
        ctx.fillStyle = 'rgba(16, 185, 129, 0.34)';
        ctx.beginPath();
        ctx.ellipse(13.8, -4.5, 4.6, 3.4, -0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#d1fae5';
        ctx.beginPath();
        ctx.ellipse(13.4, -5.0, 1.3, 0.75, -0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        [
            { x0: -12.5, y0: -7.2, cx: -8.0, cy: -2.0, x1: -3.8, y1: 1.5, c: '#c084fc' },
            { x0: -4.2, y0: -6.5, cx: 0.5, cy: -1.8, x1: 5.0, y1: -5.5, c: '#34d399' },
            { x0: -10.5, y0: 3.5, cx: -6.0, cy: 7.5, x1: -1.5, y1: 4.2, c: '#e9d5ff' },
            { x0: 1.2, y0: 2.5, cx: 5.5, cy: 6.2, x1: 9.8, y1: 3.5, c: '#34d399' }
        ].forEach((v, idx) => {
            ctx.save();
            ctx.globalAlpha = 0.75 + 0.25 * Math.sin(time * Math.PI + idx * 0.7);
            ctx.strokeStyle = v.c;
            ctx.lineWidth = 0.75;
            ctx.beginPath();
            ctx.moveTo(v.x0, v.y0);
            ctx.quadraticCurveTo(v.cx, v.cy, v.x1, v.y1);
            ctx.stroke();
            ctx.restore();
        });
    }

    ctx.restore();
}

function drawWestAutopsyTray(ctx, cx, cy, trayKind, time = 0, angle = 0, driedBloodOnly = false) {
    drawWestAutopsyTrayStatic(ctx, cx, cy, trayKind, angle, driedBloodOnly);
    drawWestAutopsyTrayDynamic(ctx, cx, cy, trayKind, time, angle, driedBloodOnly);
}

function getWestAutopsyTableObstacle(cx, cy, angle = 0, corpseType = 'cerberus') {
    const W = 140;
    const H = 45;
    const halfW = W / 2;
    const halfH = H / 2;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const tableId = getWestAutopsyTableId(cx, cy, corpseType);
    if (tableId && WEST_AUTOPSY_TABLES[tableId]) {
        WEST_AUTOPSY_TABLES[tableId].cx = cx;
        WEST_AUTOPSY_TABLES[tableId].cy = cy;
        WEST_AUTOPSY_TABLES[tableId].angle = angle;
    }
    const worldPts = angle ? [
        { x: -halfW, y: -halfH },
        { x: halfW, y: -halfH },
        { x: halfW, y: halfH },
        { x: -halfW, y: halfH }
    ].map(p => ({
        x: +(cx + p.x * cosA - p.y * sinA).toFixed(2),
        y: +(cy + p.x * sinA + p.y * cosA).toFixed(2)
    })) : null;

    const obs = {
        type: 'solid',
        cx: cx,
        cy: cy,
        tableAngle: angle,
        corpseType: corpseType,
        autopsyTableId: tableId,
        label: 'WEST AUTOPSY TABLE',
        displayName: 'FORENSIC AUTOPSY TABLE',
        hideLabel: true,
        draw: (ctx) => {
            const camX = Math.max(0, window.cameraX || 0);
            const camY = Math.max(0, window.cameraY || 0);
            const vw = window.innerWidth || 1920;
            const vh = window.innerHeight || 1080;
            if (cx + 200 < camX || cx - 200 > camX + vw || cy + 180 < camY || cy - 180 > camY + vh) return;

            const SS = 2; // 2026-11-21 优化：静态缓存超采样 4→2（源像素减 4 倍，drawImage 大降；2x 仍超采样，细字无损）;
            const cw = 360, ch = 320;

            const deckKey = '__westAutopsyDeckV6_' + cx + '_' + cy + '_' + angle;
            if (!window[deckKey]) {
                const off = document.createElement('canvas');
                off.width = cw * SS;
                off.height = ch * SS;
                const octx = off.getContext('2d');
                octx.save();
                octx.scale(SS, SS);
                octx.translate(cw / 2 - cx, ch / 2 - cy);
                drawWestAutopsyTableDeckStatic(octx, cx, cy, angle);
                octx.restore();
                // 2026-11-22 优化：2x 下采样一次烘焙进逻辑尺寸缓存——之前每帧 drawImage 都要把 720x640 源双线性下采样到 360x320，
                // 下采样成本按目标像素算，SS 4→2 只减了源像素所以帧率没动；烘焙后每帧只是 1:1 平铺，像素与原来完全一致，内存也减半。
                const baked = document.createElement('canvas');
                baked.width = cw; baked.height = ch;
                const bctx = baked.getContext('2d');
                bctx.imageSmoothingEnabled = true;
                bctx.imageSmoothingQuality = 'high';
                bctx.drawImage(off, 0, 0, cw, ch);
                window[deckKey] = { canvas: baked, w: cw, h: ch };
            }

            const st = tableId ? getWestAutopsyTableState(tableId) : null;
            const isStruggling = !!(st && !st.freed && (st.hp < st.maxHp || st.strap1Broken));
            const isFreed = !!(st && st.freed);

            const time = Date.now() * 0.001;
            const dCache = window[deckKey];

            ctx.save();
            // 2026-11-22 优化：静态缓存已烘焙到逻辑尺寸，每帧只是 1:1 平铺，不需要重采样——关掉平滑，强制走最便宜的平铺路径
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(dCache.canvas, cx - dCache.w / 2, cy - dCache.h / 2, dCache.w, dCache.h);
            drawWestAutopsyTableGlowDynamic(ctx, cx, cy, time, angle);

            if (isStruggling) {
                // 受损挣扎阶段：尸体与受力/半断束带逐帧实时绘制，静态环形灯框单独复用 1:1 缓存
                ctx.save();
                ctx.imageSmoothingEnabled = true;
                drawWestAutopsyCorpseDynamic(ctx, cx, cy, angle, corpseType, st, time);
                ctx.restore();

                const lampKey = '__westAutopsyLampFrameV7_' + cx + '_' + cy + '_' + angle;
                if (!window[lampKey]) {
                    const off = document.createElement('canvas');
                    off.width = cw * SS;
                    off.height = ch * SS;
                    const octx = off.getContext('2d');
                    octx.save();
                    octx.scale(SS, SS);
                    octx.translate(cw / 2, ch / 2);
                    if (angle) octx.rotate(angle);
                    drawWestAutopsyRingLampFrameStatic(octx);
                    octx.restore();
                    const baked = document.createElement('canvas');
                    baked.width = cw; baked.height = ch;
                    const bctx = baked.getContext('2d');
                    bctx.imageSmoothingEnabled = true;
                    bctx.imageSmoothingQuality = 'high';
                    bctx.drawImage(off, 0, 0, cw, ch);
                    window[lampKey] = { canvas: baked, w: cw, h: ch };
                }
                const lCache = window[lampKey];
                ctx.drawImage(lCache.canvas, cx - lCache.w / 2, cy - lCache.h / 2, lCache.w, lCache.h);
            } else {
                // 完好态 / 空台态 / 挣脱态：缓存键带每张台独立 tableId 与挣脱状态，互相严格隔离
                const stateTag = tableId ? (isFreed ? 'freed' : 'intact') : 'empty';
                const corpseKey = '__westAutopsyCorpseV7_' + (tableId || 'empty') + '_' + cx + '_' + cy + '_' + angle + '_' + corpseType + '_' + stateTag;
                if (!window[corpseKey]) {
                    if (tableId) {
                        const prefix = '__westAutopsyCorpseV7_' + tableId + '_';
                        const keys = Object.keys(window);
                        for (let i = 0; i < keys.length; i++) {
                            if (keys[i].startsWith(prefix) && keys[i] !== corpseKey) {
                                delete window[keys[i]];
                            }
                        }
                    }
                    const off = document.createElement('canvas');
                    off.width = cw * SS;
                    off.height = ch * SS;
                    const octx = off.getContext('2d');
                    octx.save();
                    octx.scale(SS, SS);
                    octx.translate(cw / 2 - cx, ch / 2 - cy);
                    drawWestAutopsyCorpseLayerStatic(octx, cx, cy, angle, corpseType, isFreed);
                    octx.restore();
                    const baked = document.createElement('canvas');
                    baked.width = cw; baked.height = ch;
                    const bctx = baked.getContext('2d');
                    bctx.imageSmoothingEnabled = true;
                    bctx.imageSmoothingQuality = 'high';
                    bctx.drawImage(off, 0, 0, cw, ch);
                    window[corpseKey] = { canvas: baked, w: cw, h: ch };
                }
                const cCache = window[corpseKey];
                ctx.drawImage(cCache.canvas, cx - cCache.w / 2, cy - cCache.h / 2, cCache.w, cCache.h);
            }

            drawWestAutopsyRingLampsDynamic(ctx, cx, cy, time, angle);
            ctx.restore();
        }
    };
    if (worldPts) {
        obs.points = worldPts;
    } else {
        obs.x = cx - halfW;
        obs.y = cy - halfH;
        obs.w = W;
        obs.h = H;
    }
    return obs;
}

function getWestAutopsyTrayObstacle(cx, cy, trayKind, label, angle = 0, driedBloodOnly = false) {
    const W = 30;
    const H = 20;
    const halfW = W / 2;
    const halfH = H / 2;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const worldPts = angle ? [
        { x: -halfW, y: -halfH },
        { x: halfW, y: -halfH },
        { x: halfW, y: halfH },
        { x: -halfW, y: halfH }
    ].map(p => ({
        x: +(cx + p.x * cosA - p.y * sinA).toFixed(2),
        y: +(cy + p.x * sinA + p.y * cosA).toFixed(2)
    })) : null;

    const obs = {
        type: 'solid',
        cx: cx,
        cy: cy,
        label: label,
        displayName: label,
        hideLabel: true,
        draw: (ctx) => {
            const camX = Math.max(0, window.cameraX || 0);
            const camY = Math.max(0, window.cameraY || 0);
            const vw = window.innerWidth || 1920;
            const vh = window.innerHeight || 1080;
            if (cx + 45 < camX || cx - 45 > camX + vw || cy + 45 < camY || cy - 45 > camY + vh) return;

            const cacheKey = '__westAutopsyTrayV6_' + trayKind + '_' + cx + '_' + cy + '_' + angle + (driedBloodOnly ? '_dry' : '');
            if (!window[cacheKey]) {
                const SS = 2; // 2026-11-21 优化：静态缓存超采样 4→2（源像素减 4 倍，drawImage 大降；2x 仍超采样，细字无损）;
                const cw = 52, ch = 52;
                const off = document.createElement('canvas');
                off.width = cw * SS;
                off.height = ch * SS;
                const octx = off.getContext('2d');
                octx.save();
                octx.scale(SS, SS);
                octx.translate(cw / 2 - cx, ch / 2 - cy);
                drawWestAutopsyTrayStatic(octx, cx, cy, trayKind, angle, driedBloodOnly);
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
            drawWestAutopsyTrayDynamic(ctx, cx, cy, trayKind, time, angle, driedBloodOnly);
            ctx.restore();
        }
    };
    if (worldPts) {
        obs.points = worldPts;
    } else {
        obs.x = cx - halfW;
        obs.y = cy - halfH;
        obs.w = W;
        obs.h = H;
    }
    return obs;
}

// =========================================================================
// 解剖室地面设施：水桶 (14x14 solid)、踏凳 (20x14 solid)、盘管 (Ø24 无碰撞)、器械推车 + 4 培养皿 (50x36 solid)
// =========================================================================
function drawWestBucketStatic(ctx, cx, cy, angle = 0) {
    ctx.save();
    ctx.translate(cx, cy);
    if (angle) ctx.rotate(angle);
    // 地面投影
    ctx.fillStyle = 'rgba(2, 10, 8, 0.52)';
    ctx.beginPath();
    ctx.ellipse(0.6, 1.2, 7.6, 7.2, 0, 0, Math.PI * 2);
    ctx.fill();
    // 桶身 (Ø14 -> r = 7)
    const bGrad = ctx.createRadialGradient(-2, -2, 1, 0, 0, 7);
    bGrad.addColorStop(0, '#e2e8f0');
    bGrad.addColorStop(0.65, '#94a3b8');
    bGrad.addColorStop(1, '#475569');
    ctx.fillStyle = bGrad;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // 桶内浑浊清洗水
    ctx.fillStyle = '#0f3d3e';
    ctx.beginPath();
    ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.45)';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.arc(-0.5, -0.5, 3.6, -2.5, -1.0);
    ctx.stroke();
    // 不锈钢提手弧
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.arc(0, 0, 7.3, -Math.PI * 0.85, -Math.PI * 0.15);
    ctx.stroke();
    ctx.restore();
}

function getWestBucketObstacle(cx, cy, angle = 0) {
    const half = 7;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const worldPts = angle ? [
        { x: -half, y: -half },
        { x: half, y: -half },
        { x: half, y: half },
        { x: -half, y: half }
    ].map(p => ({
        x: +(cx + p.x * cosA - p.y * sinA).toFixed(2),
        y: +(cy + p.x * sinA + p.y * cosA).toFixed(2)
    })) : null;

    const obs = {
        type: 'solid',
        cx: cx, cy: cy,
        label: 'WEST MOP BUCKET',
        displayName: 'CLEANING BUCKET',
        hideLabel: true,
        draw: (ctx) => {
            const k = '__westBucketV6_' + cx + '_' + cy + '_' + angle;
            if (!window[k]) {
                const SS = 2, cw = 30, ch = 30; // 2026-11-21 优化：超采样 4→2;
                const off = document.createElement('canvas');
                off.width = cw * SS; off.height = ch * SS;
                const octx = off.getContext('2d');
                octx.save(); octx.scale(SS, SS); octx.translate(cw / 2 - cx, ch / 2 - cy);
                drawWestBucketStatic(octx, cx, cy, angle);
                octx.restore();
                // 2026-11-22 优化：2x 下采样一次烘焙进逻辑尺寸缓存（烘焙一次 + 每帧 1:1）。
                const baked = document.createElement('canvas');
                baked.width = cw; baked.height = ch;
                const bctx = baked.getContext('2d');
                bctx.imageSmoothingEnabled = true;
                bctx.imageSmoothingQuality = 'high';
                bctx.drawImage(off, 0, 0, cw, ch);
                window[k] = { canvas: baked, w: cw, h: ch };
            }
            const c = window[k];
            ctx.save();
            ctx.imageSmoothingEnabled = false; // 2026-11-22 优化：静态缓存已烘焙到逻辑尺寸，每帧只是 1:1 平铺，不需要重采样——关掉平滑，强制走最便宜的平铺路径（烘焙一次 + 每帧 1:1）。
            ctx.drawImage(c.canvas, cx - c.w / 2, cy - c.h / 2, c.w, c.h);
            ctx.restore();
        }
    };
    if (worldPts) {
        obs.points = worldPts;
    } else {
        obs.x = cx - half; obs.y = cy - half; obs.w = 14; obs.h = 14;
    }
    return obs;
}

function drawWestStepStoolStatic(ctx, cx, cy, angle = 0) {
    // 20x14 两级不锈钢踏凳
    ctx.save();
    ctx.translate(cx, cy);
    if (angle) ctx.rotate(angle);
    ctx.fillStyle = 'rgba(2, 10, 8, 0.52)';
    ctx.fillRect(-10.5, -6.5, 21, 14.5);
    // 4 支脚胶垫
    [[-9.5, -6.5], [7.5, -6.5], [-9.5, 4.5], [7.5, 4.5]].forEach(([lx, ly]) => {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(lx, ly, 2.2, 2.2);
    });
    // 下级踏板 (19x6.5 @ y ∈ [0.5, +7])
    ctx.fillStyle = '#64748b';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.85;
    ctx.fillRect(-9.5, 0.4, 19, 6.4);
    ctx.strokeRect(-9.5, 0.4, 19, 6.4);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-8.0, 1.5, 16, 4.0);
    // 上级踏板 (19x7 @ y ∈ [-7, 0])
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-9.5, -7.0, 19, 7.0);
    ctx.strokeRect(-9.5, -7.0, 19, 7.0);
    ctx.fillStyle = '#334155';
    ctx.fillRect(-8.0, -5.8, 16, 4.6);
    // 防滑凹槽纹理
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 0.5;
    [-4.4, -3.1, 2.8, 4.1].forEach(ry => {
        ctx.beginPath(); ctx.moveTo(-7.2, ry); ctx.lineTo(7.2, ry); ctx.stroke();
    });
    ctx.restore();
}

function getWestStepStoolObstacle(cx, cy, angle = 0) {
    const W = 20, H = 14;
    const halfW = W / 2, halfH = H / 2;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const worldPts = angle ? [
        { x: -halfW, y: -halfH },
        { x: halfW, y: -halfH },
        { x: halfW, y: halfH },
        { x: -halfW, y: halfH }
    ].map(p => ({
        x: +(cx + p.x * cosA - p.y * sinA).toFixed(2),
        y: +(cy + p.x * sinA + p.y * cosA).toFixed(2)
    })) : null;

    const obs = {
        type: 'solid',
        cx: cx, cy: cy,
        label: 'WEST STEP STOOL',
        displayName: 'TWO-STEP STOOL',
        hideLabel: true,
        draw: (ctx) => {
            const k = '__westStepStoolV6_' + cx + '_' + cy + '_' + angle;
            if (!window[k]) {
                const SS = 2, cw = 36, ch = 36; // 2026-11-21 优化：超采样 4→2;
                const off = document.createElement('canvas');
                off.width = cw * SS; off.height = ch * SS;
                const octx = off.getContext('2d');
                octx.save(); octx.scale(SS, SS); octx.translate(cw / 2 - cx, ch / 2 - cy);
                drawWestStepStoolStatic(octx, cx, cy, angle);
                octx.restore();
                // 2026-11-22 优化：2x 下采样一次烘焙进逻辑尺寸缓存（烘焙一次 + 每帧 1:1）。
                const baked = document.createElement('canvas');
                baked.width = cw; baked.height = ch;
                const bctx = baked.getContext('2d');
                bctx.imageSmoothingEnabled = true;
                bctx.imageSmoothingQuality = 'high';
                bctx.drawImage(off, 0, 0, cw, ch);
                window[k] = { canvas: baked, w: cw, h: ch };
            }
            const c = window[k];
            ctx.save();
            ctx.imageSmoothingEnabled = false; // 2026-11-22 优化：静态缓存已烘焙到逻辑尺寸，每帧只是 1:1 平铺，不需要重采样——关掉平滑，强制走最便宜的平铺路径（烘焙一次 + 每帧 1:1）。
            ctx.drawImage(c.canvas, cx - c.w / 2, cy - c.h / 2, c.w, c.h);
            ctx.restore();
        }
    };
    if (worldPts) {
        obs.points = worldPts;
    } else {
        obs.x = cx - halfW; obs.y = cy - halfH; obs.w = W; obs.h = H;
    }
    return obs;
}

function drawWestCoiledHoseProp(ctx, cx, cy) {
    // 地面一卷盘管 (直径 24 @ 680,1330，无碰撞)
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = 'rgba(2, 10, 8, 0.42)';
    ctx.beginPath();
    ctx.arc(0.8, 1.2, 12.2, 0, Math.PI * 2);
    ctx.fill();
    [11.0, 8.6, 6.2, 4.0].forEach((r, idx) => {
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, r, idx * 0.4, idx * 0.4 + Math.PI * 1.85);
        ctx.stroke();

        ctx.strokeStyle = (idx % 2 === 0) ? '#047857' : '#10b981';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(0, 0, r, idx * 0.4, idx * 0.4 + Math.PI * 1.85);
        ctx.stroke();
    });
    // 铜制快接头与喷嘴末端
    ctx.fillStyle = '#f59e0b';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.6;
    ctx.fillRect(8.5, 4.0, 4.0, 2.4);
    ctx.strokeRect(8.5, 4.0, 4.0, 2.4);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(12.2, 4.3, 3.0, 1.8);
    ctx.restore();
}

function getWestCoiledHoseProp(cx, cy) {
    return {
        x: cx - 14, y: cy - 14, w: 28, h: 28,
        noCollision: true,
        hideLabel: true,
        draw: (ctx) => {
            const k = '__westCoiledHoseV6_' + cx + '_' + cy;
            if (!window[k]) {
                const SS = 2, cw = 44, ch = 44; // 2026-11-21 优化：超采样 4→2;
                const off = document.createElement('canvas');
                off.width = cw * SS; off.height = ch * SS;
                const octx = off.getContext('2d');
                octx.save(); octx.scale(SS, SS); octx.translate(cw / 2 - cx, ch / 2 - cy);
                drawWestCoiledHoseProp(octx, cx, cy);
                octx.restore();
                // 2026-11-22 优化：2x 下采样一次烘焙进逻辑尺寸缓存（烘焙一次 + 每帧 1:1）。
                const baked = document.createElement('canvas');
                baked.width = cw; baked.height = ch;
                const bctx = baked.getContext('2d');
                bctx.imageSmoothingEnabled = true;
                bctx.imageSmoothingQuality = 'high';
                bctx.drawImage(off, 0, 0, cw, ch);
                window[k] = { canvas: baked, w: cw, h: ch };
            }
            const c = window[k];
            ctx.save();
            ctx.imageSmoothingEnabled = false; // 2026-11-22 优化：静态缓存已烘焙到逻辑尺寸，每帧只是 1:1 平铺，不需要重采样——关掉平滑，强制走最便宜的平铺路径（烘焙一次 + 每帧 1:1）。
            ctx.drawImage(c.canvas, cx - c.w / 2, cy - c.h / 2, c.w, c.h);
            ctx.restore();
        }
    };
}

function drawWestToolCartStatic(ctx, cx, cy, angle = 0) {
    // 器械推车 50x36 @ (420, 1300)：4脚轮(Ø5) + 下层搁板(试剂瓶x2+叠布x1) + 上层不锈钢台面 + 西侧推把 + 侧栏杆 + 4 培养皿
    const W = 50, H = 36;
    const hw = W / 2, hh = H / 2; // 25, 18
    ctx.save();
    ctx.translate(cx, cy);
    if (angle) ctx.rotate(angle);

    // 1) 地面阴影 + 4 个脚轮 (直径 5 -> r=2.5，探出四角)
    ctx.fillStyle = 'rgba(2, 10, 8, 0.56)';
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(-hw - 2, -hh + 1.5, W + 4, H + 5, 3) : ctx.rect(-hw - 2, -hh + 1.5, W + 4, H + 5);
    ctx.fill();
    [[-22.5, -17.5], [22.5, -17.5], [-22.5, 17.5], [22.5, 17.5]].forEach(([wx, wy]) => {
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(wx, wy, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#94a3b8';
        ctx.beginPath();
        ctx.arc(wx, wy, 1.1, 0, Math.PI * 2);
        ctx.fill();
    });

    // 2) 下层搁板（略微南错立体展现：试剂瓶 2 个 + 叠布 1 叠）
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-hw + 3, hh - 1.5, W - 6, 4.8);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 0.65;
    ctx.strokeRect(-hw + 3, hh - 1.5, W - 6, 4.8);
    // 2 个试剂瓶
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-17, hh - 0.6, 3.6, 3.4);
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(-11.5, hh - 0.6, 3.6, 3.4);
    // 1 叠白蓝外科布
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(8, hh - 0.5, 11, 3.0);
    ctx.fillStyle = '#7dd3fc';
    ctx.fillRect(9, hh - 1.2, 9, 1.3);

    // 3) 西侧推把 (U 形不锈钢推手)
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-hw, -12);
    ctx.lineTo(-hw - 5.2, -12);
    ctx.lineTo(-hw - 5.2, 12);
    ctx.lineTo(-hw, 12);
    ctx.stroke();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(-hw, -12);
    ctx.lineTo(-hw - 5.2, -12);
    ctx.lineTo(-hw - 5.2, 12);
    ctx.lineTo(-hw, 12);
    ctx.stroke();

    // 4) 上层不锈钢台面 (50x36) + 蓝色点缀边缘线
    const cartGrad = ctx.createLinearGradient(-hw, -hh, hw, hh);
    cartGrad.addColorStop(0, '#cbd5e1');
    cartGrad.addColorStop(0.5, '#f1f5f9');
    cartGrad.addColorStop(1, '#94a3b8');
    ctx.fillStyle = cartGrad;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(-hw, -hh, W, H, 2.5) : ctx.rect(-hw, -hh, W, H);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 0.65;
    ctx.strokeRect(-hw + 1.6, -hh + 1.6, W - 3.2, H - 3.2);

    // 侧栏杆（南北两条金属栏杆 + 固定柱）
    [-hh + 1.2, hh - 1.2].forEach(ry => {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(-hw + 4, ry);
        ctx.lineTo(hw - 4, ry);
        ctx.stroke();
        [-hw + 4, 0, hw - 4].forEach(px => {
            ctx.fillStyle = '#334155';
            ctx.beginPath();
            ctx.arc(px, ry, 1.0, 0, Math.PI * 2);
            ctx.fill();
        });
    });

    // 5) 4 个培养皿 (直径 12-16，2x2 摆放，淡黄/淡粉/淡绿/淡蓝琼脂 + 菌落 + 1 个半开皿盖 + A1/A2/B1/B2)
    const dishes = [
        { dx: -10.5, dy: -7.2, r: 6.5, agar: '#fef9c3', col: '#eab308', id: 'A1', halfOpen: false, dots: [[-2,-1.5],[1.8,-2.2],[0.5,1.8],[-2.5,2.2]] },
        { dx: 10.5, dy: -7.2, r: 7.0, agar: '#fce7f3', col: '#ec4899', id: 'A2', halfOpen: false, dots: [[-2.2,-1.2],[2.0,0.4],[-0.5,2.4],[2.4,-2.0],[0.2,-0.5]] },
        { dx: -10.5, dy: 7.2, r: 6.5, agar: '#dcfce7', col: '#10b981', id: 'B1', halfOpen: false, dots: [[-1.8,-2.0],[2.2,1.6],[-0.8,2.0],[1.5,-1.8]] },
        { dx: 10.5, dy: 7.2, r: 7.2, agar: '#e0f2fe', col: '#0284c7', id: 'B2', halfOpen: true, dots: [[-2.4,-0.8],[1.8,-1.8],[0.6,2.1],[-1.0,2.5],[2.6,0.9],[0.0,-0.2]] }
    ];
    dishes.forEach(d => {
        // 玻璃皿外圈与内琼脂面
        ctx.fillStyle = '#cbd5e1';
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.arc(d.dx, d.dy, d.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = d.agar;
        ctx.beginPath();
        ctx.arc(d.dx, d.dy, d.r - 1.0, 0, Math.PI * 2);
        ctx.fill();

        // 菌落小点簇
        d.dots.forEach(([ox, oy], k) => {
            ctx.fillStyle = d.col;
            ctx.beginPath();
            ctx.arc(d.dx + ox, d.dy + oy, 0.75 + (k % 2) * 0.35, 0, Math.PI * 2);
            ctx.fill();
        });

        // 皿底小标签 (A1/A2/B1/B2，>= 2.4px)
        ctx.font = 'bold 2.4px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#0f172a';
        ctx.fillText(d.id, d.dx, d.dy + d.r - 2.2);

        // 玻璃圆弧反光高光
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        ctx.arc(d.dx, d.dy, d.r - 1.5, -2.5, -1.1);
        ctx.stroke();

        // 1 个皿盖半开（斜靠在皿边）
        if (d.halfOpen) {
            ctx.save();
            ctx.translate(d.dx + 4.8, d.dy - 2.4);
            ctx.rotate(0.45);
            ctx.fillStyle = 'rgba(224, 242, 254, 0.38)';
            ctx.strokeStyle = '#94a3b8';
            ctx.lineWidth = 0.75;
            ctx.beginPath();
            ctx.ellipse(0, 0, d.r * 0.96, d.r * 0.52, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
        }
    });

    ctx.restore();
}

function getWestToolCartObstacle(cx, cy, angle = 0) {
    const W = 50, H = 36;
    const halfW = W / 2, halfH = H / 2;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const worldPts = angle ? [
        { x: -halfW, y: -halfH },
        { x: halfW, y: -halfH },
        { x: halfW, y: halfH },
        { x: -halfW, y: halfH }
    ].map(p => ({
        x: +(cx + p.x * cosA - p.y * sinA).toFixed(2),
        y: +(cy + p.x * sinA + p.y * cosA).toFixed(2)
    })) : null;

    const obs = {
        type: 'solid',
        cx: cx, cy: cy,
        label: 'WEST TOOL CART',
        displayName: 'SPECIMEN TOOL CART',
        hideLabel: true,
        draw: (ctx) => {
            const camX = Math.max(0, window.cameraX || 0);
            const camY = Math.max(0, window.cameraY || 0);
            const vw = window.innerWidth || 1920;
            const vh = window.innerHeight || 1080;
            if (cx + 55 < camX || cx - 55 > camX + vw || cy + 55 < camY || cy - 55 > camY + vh) return;
            const k = '__westToolCartV6_' + cx + '_' + cy + '_' + angle;
            if (!window[k]) {
                const SS = 2, cw = 96, ch = 96; // 2026-11-21 优化：超采样 4→2;
                const off = document.createElement('canvas');
                off.width = cw * SS; off.height = ch * SS;
                const octx = off.getContext('2d');
                octx.save(); octx.scale(SS, SS); octx.translate(cw / 2 - cx, ch / 2 - cy);
                drawWestToolCartStatic(octx, cx, cy, angle);
                octx.restore();
                // 2026-11-22 优化：2x 下采样一次烘焙进逻辑尺寸缓存（烘焙一次 + 每帧 1:1）。
                const baked = document.createElement('canvas');
                baked.width = cw; baked.height = ch;
                const bctx = baked.getContext('2d');
                bctx.imageSmoothingEnabled = true;
                bctx.imageSmoothingQuality = 'high';
                bctx.drawImage(off, 0, 0, cw, ch);
                window[k] = { canvas: baked, w: cw, h: ch };
            }
            const c = window[k];
            ctx.save();
            ctx.imageSmoothingEnabled = false; // 2026-11-22 优化：静态缓存已烘焙到逻辑尺寸，每帧只是 1:1 平铺，不需要重采样——关掉平滑，强制走最便宜的平铺路径（烘焙一次 + 每帧 1:1）。
            ctx.drawImage(c.canvas, cx - c.w / 2, cy - c.h / 2, c.w, c.h);
            ctx.restore();
        }
    };
    if (worldPts) {
        obs.points = worldPts;
    } else {
        obs.x = cx - halfW; obs.y = cy - halfH; obs.w = W; obs.h = H;
    }
    return obs;
}


// ---- L8 拆分：显式导出本文件全部顶层定义（供 level7_test.js 壳文件 import；打包器靠 import 保留定义，原代码逐字不动）----
export {
  WEST_AUTOPSY_CORPSE_MAX_HP,
  WEST_AUTOPSY_TABLES,
  damageWestAutopsyTable,
  drawAutopsyDriedBloodSlot,
  drawAutopsySupineCerberus,
  drawAutopsySupineDemon,
  drawAutopsySupineHoundHead,
  drawDetailedHeartOrgan,
  drawWestAutopsyBrokenStrapEnds,
  drawWestAutopsyCorpseDynamic,
  drawWestAutopsyCorpseLayerStatic,
  drawWestAutopsyRingLampFrameStatic,
  drawWestAutopsyRingLampsDynamic,
  drawWestAutopsyRingLampsDynamicImpl,
  drawWestAutopsyStrainedStrap,
  drawWestAutopsyTableAssembly,
  drawWestAutopsyTableDeckStatic,
  drawWestAutopsyTableGlowDynamic,
  drawWestAutopsyTableGlowDynamicImpl,
  drawWestAutopsyTray,
  drawWestAutopsyTrayDynamic,
  drawWestAutopsyTrayDynamicImpl,
  drawWestAutopsyTrayStatic,
  drawWestBucketStatic,
  drawWestCoiledHoseProp,
  drawWestStepStoolStatic,
  drawWestToolCartStatic,
  getWestAutopsyTableId,
  getWestAutopsyTableObstacle,
  getWestAutopsyTableState,
  getWestAutopsyTrayObstacle,
  getWestBucketObstacle,
  getWestCoiledHoseProp,
  getWestStepStoolObstacle,
  getWestToolCartObstacle,
  isPointInWestAutopsyCorpseSlot,
  resetWestAutopsyTables,
};
