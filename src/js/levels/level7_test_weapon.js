// =========================================================================
// Level 8 · 西侧三角房 · 武器测试站（小型室内靶场，静态 + 动态分离）
// 中心 (977.79, 1291.21)，占位 220x110，长轴角度 -1.7439 rad（平行七联培养舱保持 28px 间距不贴靠，沿倾斜轴上移且距上方通道留约 16.6px 净隙，朝向上方通道）
// 下端(-110)为射击线+36px门洞(TEST-01)，中部为仪器区，上端(+110)为14px挡弹墙+靶区
// 全站含 64 件独立可辨识部件（8 格每格 >=5 件），枪械严格 <=30px（步枪28/狙击30/冲锋22/手枪12）
// 朝向已校：屏幕/仪表/靶子朝下(门洞方向)，枪口朝上(上方通道方向)
// =========================================================================
function drawWestWeaponRangeStatic(ctx, cx, cy, angle) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    const W = 220, H = 110;
    const hw = W / 2, hh = H / 2; // 110, 55
    const wt = 8;                 // 外墙厚 8px
    const bt = 14;                // 挡弹墙厚 14px

    // 局部立体阴影辅助（匹配全局左上光源 -> 右下投影）
    const drawShadowRect = (x, y, w, h, dx = -1.6, dy = 1.6, a = 0.42) => {
        ctx.fillStyle = `rgba(2, 6, 23, ${a})`;
        ctx.fillRect(x + dx, y + dy, w, h);
    };

    // -----------------------------------------------------------------
    // 0. 外部多层立体投影（墙体高度感，无地面警示线）
    // -----------------------------------------------------------------
    ctx.fillStyle = 'rgba(2, 6, 23, 0.24)';
    ctx.fillRect(-hw - 4.5, -hh + 1.5, W + 4, H + 5);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.46)';
    ctx.fillRect(-hw - 2.6, -hh + 0.8, W + 2, H + 3);

    // -----------------------------------------------------------------
    // 1. 室内深邃防滑地坪（渐变 + 四周墙根环境光遮蔽 + 踢脚线 + 道号 1/2/3）
    // -----------------------------------------------------------------
    const fx0 = -hw + wt, fx1 = hw - bt; // -102 .. +96 (198px)
    const fy0 = -hh + wt, fy1 = hh - wt; // -47 .. +47 (94px)
    const floorGrad = ctx.createLinearGradient(fx1, fy0, fx0, fy1);
    floorGrad.addColorStop(0, '#3b4a60');
    floorGrad.addColorStop(0.55, '#2b3749');
    floorGrad.addColorStop(1, '#1e293b');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(fx0, fy0, fx1 - fx0, fy1 - fy0);

    // 顶灯投射地坪微光斑（强化室内景深）
    [[-35, -2], [35, 3]].forEach(([lx, ly]) => {
        const pool = ctx.createRadialGradient(lx, ly, 2, lx, ly, 36);
        pool.addColorStop(0, 'rgba(186, 230, 253, 0.14)');
        pool.addColorStop(0.6, 'rgba(56, 189, 248, 0.05)');
        pool.addColorStop(1, 'rgba(15, 23, 42, 0)');
        ctx.fillStyle = pool;
        ctx.beginPath();
        ctx.arc(lx, ly, 36, 0, Math.PI * 2);
        ctx.fill();
    });

    // 防滑菱纹微纹理
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.13)';
    ctx.lineWidth = 0.5;
    for (let gx = fx0 + 6; gx < fx1 - 4; gx += 10) {
        for (let gy = fy0 + 6; gy < fy1 - 4; gy += 10) {
            ctx.beginPath();
            ctx.moveTo(gx - 2, gy);
            ctx.lineTo(gx, gy - 2);
            ctx.lineTo(gx + 2, gy);
            ctx.lineTo(gx, gy + 2);
            ctx.closePath();
            ctx.stroke();
        }
    }

    // 室内四壁墙根环境光遮蔽阴影 (AO)
    const aoTop = ctx.createLinearGradient(0, fy0, 0, fy0 + 9);
    aoTop.addColorStop(0, 'rgba(2, 6, 23, 0.45)');
    aoTop.addColorStop(1, 'rgba(2, 6, 23, 0)');
    ctx.fillStyle = aoTop;
    ctx.fillRect(fx0, fy0, fx1 - fx0, 9);

    const aoBot = ctx.createLinearGradient(0, fy1, 0, fy1 - 9);
    aoBot.addColorStop(0, 'rgba(2, 6, 23, 0.55)');
    aoBot.addColorStop(1, 'rgba(2, 6, 23, 0)');
    ctx.fillStyle = aoBot;
    ctx.fillRect(fx0, fy1 - 9, fx1 - fx0, 9);

    const aoBack = ctx.createLinearGradient(fx1, 0, fx1 - 12, 0);
    aoBack.addColorStop(0, 'rgba(2, 6, 23, 0.48)');
    aoBack.addColorStop(1, 'rgba(2, 6, 23, 0)');
    ctx.fillStyle = aoBack;
    ctx.fillRect(fx1 - 12, fy0, 12, fy1 - fy0);

    const aoEntry = ctx.createLinearGradient(fx0, 0, fx0 + 10, 0);
    aoEntry.addColorStop(0, 'rgba(2, 6, 23, 0.45)');
    aoEntry.addColorStop(1, 'rgba(2, 6, 23, 0)');
    ctx.fillStyle = aoEntry;
    ctx.fillRect(fx0, fy0, 10, fy1 - fy0);

    // 3 条射击道分界线（约 30px 道宽，亮黄线 + 投影微槽 + 道号 1/2/3）
    [-44, -15, 15].forEach(ly => {
        ctx.strokeStyle = 'rgba(2, 6, 23, 0.45)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.setLineDash([7, 3]);
        ctx.moveTo(fx0 + 4, ly + 0.6);
        ctx.lineTo(fx1 - 8, ly + 0.6);
        ctx.stroke();

        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(fx0 + 4, ly);
        ctx.lineTo(fx1 - 8, ly);
        ctx.stroke();
    });
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.50)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(fx0 + 4, 44);
    ctx.lineTo(fx1 - 8, 44);
    ctx.stroke();

    // 射击道编号 1 / 2 / 3（旋转 90° 使朝向正立可读）
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 4.4px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    [[-30, '1'], [0, '2'], [30, '3']].forEach(([ly, num]) => {
        ctx.save();
        ctx.translate(-89, ly);
        ctx.rotate(Math.PI / 2);
        ctx.fillStyle = 'rgba(2, 6, 23, 0.55)';
        ctx.fillText(num, 0.35, 0.35);
        ctx.fillStyle = '#fde047';
        ctx.fillText(num, 0, 0);
        ctx.restore();
    });

    // -----------------------------------------------------------------
    // 2. 射击线区域 (Col 0 & Col 1: 20 件独立部件)
    // -----------------------------------------------------------------

    // [1] 急救箱 (白箱立体斜切面、红十字、把手、锁扣 @ -96, -40)
    ctx.save();
    ctx.translate(-96, -40);
    drawShadowRect(-5.5, -4, 11, 8, -1.3, 1.3, 0.45);
    const medGrad = ctx.createLinearGradient(5.5, -4, -5.5, 4);
    medGrad.addColorStop(0, '#ffffff');
    medGrad.addColorStop(1, '#cbd5e1');
    ctx.fillStyle = medGrad;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.8;
    ctx.fillRect(-5.5, -4, 11, 8);
    ctx.strokeRect(-5.5, -4, 11, 8);
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 0.55;
    ctx.strokeRect(-4.9, -3.4, 9.8, 6.8);
    // 把手
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 0.85;
    ctx.strokeRect(-2.2, -5.3, 4.4, 1.3);
    // 锁扣 x2
    ctx.fillStyle = '#64748b';
    ctx.fillRect(-4.2, 3.2, 2, 1.1);
    ctx.fillRect(2.2, 3.2, 2, 1.1);
    // 红十字
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-1, -2.5, 2, 5);
    ctx.fillRect(-2.5, -1, 5, 2);
    ctx.restore();

    // [2] 垃圾桶 (圆柱渐变桶身、内腔暗影、半开双瓣金属盖 @ -84, -40)
    ctx.save();
    ctx.translate(-84, -40);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.45)';
    ctx.beginPath(); ctx.arc(-1.2, 1.2, 4.7, 0, Math.PI * 2); ctx.fill();
    const binGrad = ctx.createRadialGradient(1.4, -1.4, 0.6, 0, 0, 4.6);
    binGrad.addColorStop(0, '#f1f5f9');
    binGrad.addColorStop(0.65, '#94a3b8');
    binGrad.addColorStop(1, '#475569');
    ctx.fillStyle = binGrad;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // 桶口深腔
    ctx.fillStyle = '#1e293b';
    ctx.beginPath(); ctx.arc(0, 0, 3.3, 0, Math.PI * 2); ctx.fill();
    // 桶盖（半开双瓣金属盖）
    ctx.fillStyle = '#64748b';
    ctx.beginPath(); ctx.arc(0, 0, 3.2, -0.4, Math.PI + 0.4); ctx.fill();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 0.65;
    ctx.beginPath(); ctx.moveTo(-2.5, 0); ctx.lineTo(2.5, 0); ctx.stroke();
    ctx.restore();

    // [3] 计分板 (木质渐变板、计分纸投影、夹子、笔 @ -97, -26)
    ctx.save();
    ctx.translate(-97, -26);
    drawShadowRect(-4.2, -5.8, 8.4, 11.6, -1.2, 1.2, 0.42);
    const clipBoardGrad = ctx.createLinearGradient(4.2, -5.8, -4.2, 5.8);
    clipBoardGrad.addColorStop(0, '#f59e0b');
    clipBoardGrad.addColorStop(1, '#b45309');
    ctx.fillStyle = clipBoardGrad;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.8;
    ctx.fillRect(-4.2, -5.8, 8.4, 11.6);
    ctx.strokeRect(-4.2, -5.8, 8.4, 11.6);
    // 计分纸
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-3.2, -4.2, 6.4, 8.8);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 0.45;
    for (let r = -2.4; r <= 3.4; r += 1.9) {
        ctx.beginPath(); ctx.moveTo(-2.4, r); ctx.lineTo(2.4, r); ctx.stroke();
    }
    // 金属夹
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-2, -6.2, 4, 1.9);
    ctx.strokeRect(-2, -6.2, 4, 1.9);
    // 笔
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 0.95;
    ctx.beginPath(); ctx.moveTo(2.2, -3.4); ctx.lineTo(3.5, 4.0); ctx.stroke();
    ctx.restore();

    // [4] 射击台 (地面深投影 + 台腿 + 立体斜角台面 + 前护板 + 内凹防滑垫 @ -69, -25, 32x20)
    ctx.save();
    ctx.translate(-69, -25);
    drawShadowRect(-15.5, -9.5, 32.4, 19.8, -2.2, 2.2, 0.52);
    // 台腿 x2
    ctx.fillStyle = '#64748b';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.7;
    ctx.fillRect(-14, 9, 4, 3); ctx.strokeRect(-14, 9, 4, 3);
    ctx.fillRect(10, 9, 4, 3); ctx.strokeRect(10, 9, 4, 3);
    // 前挡板（立面金属渐变）
    const frontGuardGrad = ctx.createLinearGradient(14.5, -9, 16.9, 9);
    frontGuardGrad.addColorStop(0, '#f1f5f9');
    frontGuardGrad.addColorStop(1, '#94a3b8');
    ctx.fillStyle = frontGuardGrad;
    ctx.fillRect(14.5, -9, 2.4, 18);
    ctx.strokeRect(14.5, -9, 2.4, 18);
    // 台面斜角渐变
    const benchGrad = ctx.createLinearGradient(14.5, -9.5, -15.5, 9.5);
    benchGrad.addColorStop(0, '#f8fafc');
    benchGrad.addColorStop(0.55, '#cbd5e1');
    benchGrad.addColorStop(1, '#94a3b8');
    ctx.fillStyle = benchGrad;
    ctx.fillRect(-15.5, -9.5, 30, 19);
    ctx.strokeRect(-15.5, -9.5, 30, 19);
    // 台面高光棱线
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.lineWidth = 0.6;
    ctx.beginPath(); ctx.moveTo(14.2, -9.0); ctx.lineTo(-15.0, -9.0); ctx.moveTo(14.0, -9.0); ctx.lineTo(14.0, 9.0); ctx.stroke();
    // 内凹台面防滑垫
    ctx.fillStyle = '#334155';
    ctx.fillRect(-13.5, -7.5, 26, 15);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.65;
    ctx.strokeRect(-13.5, -7.5, 26, 15);
    ctx.restore();

    // [5] 虎钳 (底座投影、金属切削体、角度刻度盘、立体钳口、手轮 @ -73, -25)
    ctx.save();
    ctx.translate(-73, -25);
    drawShadowRect(-13, -8, 26, 16, -1.3, 1.3, 0.42);
    const viseGrad = ctx.createLinearGradient(13, -8, -13, 8);
    viseGrad.addColorStop(0, '#cbd5e1');
    viseGrad.addColorStop(0.5, '#94a3b8');
    viseGrad.addColorStop(1, '#64748b');
    ctx.fillStyle = viseGrad;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.8;
    ctx.fillRect(-13, -8, 26, 16);
    ctx.strokeRect(-13, -8, 26, 16);
    // 角度刻度盘
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath(); ctx.arc(-8.5, 3.8, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 0.55;
    ctx.stroke();
    for (let a = 0; a < 8; a++) {
        const ang = (a * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(-8.5 + Math.cos(ang) * 2.0, 3.8 + Math.sin(ang) * 2.0);
        ctx.lineTo(-8.5 + Math.cos(ang) * 3.3, 3.8 + Math.sin(ang) * 3.3);
        ctx.stroke();
    }
    // 立体钳口（上下双颚带高光）
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.7;
    ctx.fillRect(-3, -5.5, 11, 2.6); ctx.strokeRect(-3, -5.5, 11, 2.6);
    ctx.fillRect(-3, 2.6, 11, 2.6); ctx.strokeRect(-3, 2.6, 11, 2.6);
    // 锁紧手轮
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 1.05;
    ctx.beginPath(); ctx.arc(-9.2, -4.4, 2.7, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-11.7, -4.4); ctx.lineTo(-6.7, -4.4);
    ctx.moveTo(-9.2, -6.9); ctx.lineTo(-9.2, -1.9);
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath(); ctx.arc(-9.2, -4.4, 0.85, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // [6] 步枪 A (28px: 带投影与立体高光的精密枪身)
    const drawWeaponRifle = (rx, ry, bodyCol, accentCol) => {
        ctx.save();
        ctx.translate(rx, ry); // 总长严格 -14 .. +14 = 28px
        // 枪械接触阴影
        ctx.fillStyle = 'rgba(2, 6, 23, 0.42)';
        ctx.fillRect(-14.6, -0.4, 28, 3.2);
        // 枪托 (-14 .. -8)
        ctx.fillStyle = accentCol;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        ctx.moveTo(-14, -1.6); ctx.lineTo(-8, -1.2); ctx.lineTo(-8, 1.4); ctx.lineTo(-14, 2.2); ctx.closePath();
        ctx.fill(); ctx.stroke();
        // 枪身 (-8 .. +2)
        ctx.fillStyle = bodyCol;
        ctx.fillRect(-8, -1.5, 10, 2.9);
        ctx.strokeRect(-8, -1.5, 10, 2.9);
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.fillRect(-7.5, -1.2, 9, 0.7);
        // 枪管 (+2 .. +14)
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(2, -0.7, 12, 1.4);
        ctx.strokeRect(2, -0.7, 12, 1.4);
        // 瞄准镜
        ctx.fillStyle = '#334155';
        ctx.fillRect(-5.5, -3.2, 6.5, 1.6);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(0.2, -3.0, 1.0, 1.2);
        // 弹匣
        ctx.fillStyle = accentCol;
        ctx.beginPath();
        ctx.moveTo(-1.5, 1.4); ctx.lineTo(1, 1.4); ctx.lineTo(2, 4.4); ctx.lineTo(-0.5, 4.4); ctx.closePath();
        ctx.fill(); ctx.stroke();
        // 扳机 + 握把
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.moveTo(-6.8, 1.4); ctx.lineTo(-4.8, 1.4); ctx.lineTo(-5.8, 4.0); ctx.lineTo(-7.6, 4.0); ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 0.5;
        ctx.beginPath(); ctx.moveTo(-3.4, 1.4); ctx.lineTo(-3.8, 2.8); ctx.stroke();
        ctx.restore();
    };
    drawWeaponRifle(-70, -25, '#e2e8f0', '#475569');

    // [7] 射击沙袋 (饱满渐变、阴影、褶皱、扎口 @ -58, -20)
    ctx.save();
    ctx.translate(-58, -20);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.42)';
    ctx.beginPath(); ctx.ellipse(-0.9, 0.9, 4.6, 2.7, 0.1, 0, Math.PI * 2); ctx.fill();
    const bagGrad1 = ctx.createRadialGradient(1.2, -0.8, 0.4, 0, 0, 4.8);
    bagGrad1.addColorStop(0, '#f3e0be');
    bagGrad1.addColorStop(0.65, '#d6b98c');
    bagGrad1.addColorStop(1, '#9a7b4f');
    ctx.fillStyle = bagGrad1;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.7;
    ctx.beginPath(); ctx.ellipse(0, 0, 4.5, 2.6, 0.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.moveTo(-2.2, -1.6); ctx.quadraticCurveTo(-0.5, 0, -2.0, 1.7);
    ctx.moveTo(1.2, -1.5); ctx.quadraticCurveTo(0.2, 0.2, 1.5, 1.6);
    ctx.stroke();
    ctx.fillStyle = '#b45309';
    ctx.fillRect(-5.1, -1.1, 1.6, 2.2);
    ctx.restore();

    // [8] 护目镜 (立体镜片反光、镜框、镜腿 @ -69, -31.5)
    ctx.save();
    ctx.translate(-69, -31.5);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(-4.5, -1); ctx.lineTo(-5.2, -3.5);
    ctx.moveTo(4.5, -1); ctx.lineTo(5.2, -3.5);
    ctx.stroke();
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(-4.2, -1.5, 3.6, 2.4);
    ctx.fillRect(0.6, -1.5, 3.6, 2.4);
    ctx.fillStyle = 'rgba(224, 242, 254, 0.65)';
    ctx.fillRect(-3.8, -1.2, 2.4, 0.7);
    ctx.fillRect(1.0, -1.2, 2.4, 0.7);
    ctx.strokeStyle = '#1e293b';
    ctx.strokeRect(-4.4, -1.7, 4.0, 2.8);
    ctx.strokeRect(0.4, -1.7, 4.0, 2.8);
    ctx.restore();

    // [9] 计时器静态机身/凹陷屏幕/立体按钮 (@ -58, -31.5)
    ctx.save();
    ctx.translate(-58, -31.5);
    drawShadowRect(-2.8, -4.2, 5.6, 8.4, -1.0, 1.0, 0.42);
    ctx.rotate(Math.PI / 2);
    const timerGrad = ctx.createLinearGradient(-4.2, -2.8, 4.2, 2.8);
    timerGrad.addColorStop(0, '#fbbf24');
    timerGrad.addColorStop(1, '#d97706');
    ctx.fillStyle = timerGrad;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.7;
    ctx.fillRect(-4.2, -2.8, 8.4, 5.6);
    ctx.strokeRect(-4.2, -2.8, 8.4, 5.6);
    // 凹陷屏幕
    ctx.fillStyle = '#090f1d';
    ctx.fillRect(-3.4, -2.1, 6.8, 2.7);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 0.45;
    ctx.strokeRect(-3.4, -2.1, 6.8, 2.7);
    // 按钮
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath(); ctx.arc(-1.8, 1.6, 0.75, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath(); ctx.arc(1.8, 1.6, 0.75, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // [10] 弹壳收集网 (投影、支架、网兜、黄铜弹壳 @ -69, -13)
    ctx.save();
    ctx.translate(-69, -13);
    drawShadowRect(-3.8, -2, 7.6, 4, -1.0, 1.0, 0.35);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(-4, -2.5); ctx.lineTo(-4, 2.2); ctx.lineTo(4, 2.2); ctx.lineTo(4, -2.5);
    ctx.stroke();
    ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.fillRect(-3.8, -2, 7.6, 4);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 0.45;
    for (let nx = -2.5; nx <= 2.5; nx += 1.7) {
        ctx.beginPath(); ctx.moveTo(nx, -2); ctx.lineTo(nx, 2); ctx.stroke();
    }
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-2, -0.5, 1.6, 0.8);
    ctx.fillRect(0.6, 0.4, 1.6, 0.8);
    ctx.restore();

    // [11] 公告板 (边框投影、金属框、通知×2、图钉 @ -97, +24)
    ctx.save();
    ctx.translate(-97, 24);
    drawShadowRect(-4.5, -5.8, 9, 11.6, -1.2, 1.2, 0.42);
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.8;
    ctx.fillRect(-4.5, -5.8, 9, 11.6);
    ctx.strokeRect(-4.5, -5.8, 9, 11.6);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-3.4, -4.5, 6.8, 3.8);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-3.4, 0.4, 6.8, 4.0);
    ctx.fillStyle = '#ef4444';
    ctx.beginPath(); ctx.arc(0, -4.1, 0.85, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath(); ctx.arc(0, 0.9, 0.85, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // [12] 弹壳桶 (桶身立体渐变、深槽内腔、铜弹壳、半开桶盖 @ -95, +40)
    ctx.save();
    ctx.translate(-95, 40);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.48)';
    ctx.beginPath(); ctx.arc(-1.4, 1.4, 5.2, 0, Math.PI * 2); ctx.fill();
    const brassBinGrad = ctx.createRadialGradient(1.6, -1.6, 0.6, 0, 0, 5.1);
    brassBinGrad.addColorStop(0, '#fcd34d');
    brassBinGrad.addColorStop(0.65, '#f59e0b');
    brassBinGrad.addColorStop(1, '#b45309');
    ctx.fillStyle = brassBinGrad;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1e293b';
    ctx.beginPath(); ctx.arc(0, 0, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-2, -1.6, 1.8, 0.9);
    ctx.fillRect(0.3, -0.4, 1.8, 0.9);
    ctx.fillRect(-1.4, 1.0, 1.8, 0.9);
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath(); ctx.arc(-1.8, -1.8, 3.2, Math.PI * 0.7, Math.PI * 1.8); ctx.fill(); ctx.stroke();
    ctx.restore();

    // [13] 安全标识牌 (带金属倒角边框与投影)
    ctx.save();
    ctx.translate(-81, 42.5);
    drawShadowRect(-6.5, -3.0, 13, 6.0, -0.9, 0.9, 0.35);
    ctx.fillStyle = '#16a34a';
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 0.7;
    ctx.fillRect(-6.5, -3.0, 13, 6.0);
    ctx.strokeRect(-6.5, -3.0, 13, 6.0);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 2.7px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SAFE', 0, -0.8);
    ctx.fillRect(-4.5, 1.1, 9, 0.7);
    ctx.restore();

    ctx.save();
    ctx.translate(38, -44.2);
    drawShadowRect(-6, -2.2, 12, 4.4, -0.9, 0.9, 0.35);
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.7;
    ctx.fillRect(-6, -2.2, 12, 4.4);
    ctx.strokeRect(-6, -2.2, 12, 4.4);
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 2.6px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CAUTION', 0, 0.2);
    ctx.restore();

    // [14] 武器架 (立柱投影+金属渐变+横轨立体感+挂钩 @ -67, +26, 40x20)
    ctx.save();
    ctx.translate(-67, 26);
    drawShadowRect(-20, -9.5, 40, 19, -1.8, 1.8, 0.38);
    const rackPostGrad = ctx.createLinearGradient(20, -9.5, -20, 9.5);
    rackPostGrad.addColorStop(0, '#e2e8f0');
    rackPostGrad.addColorStop(1, '#64748b');
    ctx.fillStyle = rackPostGrad;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.8;
    ctx.fillRect(-20, -9.5, 2.6, 19); ctx.strokeRect(-20, -9.5, 2.6, 19);
    ctx.fillRect(17.4, -9.5, 2.6, 19); ctx.strokeRect(17.4, -9.5, 2.6, 19);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(-17.4, -5.5, 34.8, 2.0); ctx.strokeRect(-17.4, -5.5, 34.8, 2.0);
    ctx.fillRect(-17.4, 3.0, 34.8, 2.0); ctx.strokeRect(-17.4, 3.0, 34.8, 2.0);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 0.9;
    [[-10, -5.5], [4, -5.5], [-10, 3.0], [11, 3.0]].forEach(([hx, hy]) => {
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(hx, hy + 2.2);
        ctx.arc(hx + 1.0, hy + 2.2, 1.0, Math.PI, 0, true);
        ctx.stroke();
    });
    ctx.restore();

    // [15] 步枪 B (28px，沙漠金配色)
    drawWeaponRifle(-67, 19, '#d97706', '#fef3c7');

    // [16] 狙击枪 (30px: 含底部投影与高光金属枪管)
    ctx.save();
    ctx.translate(-67, 25); // 严格 -15 .. +15 = 30px
    ctx.fillStyle = 'rgba(2, 6, 23, 0.42)';
    ctx.fillRect(-15.6, -0.3, 30, 3.0);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.65;
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.moveTo(-15, -1.6); ctx.lineTo(-9, -1.2); ctx.lineTo(-9, 1.4); ctx.lineTo(-15, 2.2); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(-9, -1.4, 9, 2.8); ctx.strokeRect(-9, -1.4, 9, 2.8);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, -0.6, 12, 1.2); ctx.strokeRect(0, -0.6, 12, 1.2);
    ctx.fillStyle = '#334155';
    ctx.fillRect(12, -1.2, 3, 2.4);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 0.4;
    ctx.beginPath(); ctx.moveTo(13, -1); ctx.lineTo(13, 1); ctx.moveTo(14, -1); ctx.lineTo(14, 1); ctx.stroke();
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-7, -3.2, 8.5, 1.6);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(0.5, -3.0, 1.2, 1.2);
    ctx.fillStyle = '#475569';
    ctx.fillRect(-3.5, 1.4, 3.0, 2.5);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 0.5;
    ctx.beginPath(); ctx.moveTo(-5.2, 1.4); ctx.lineTo(-5.6, 2.6); ctx.stroke();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(7, 0.6); ctx.lineTo(5.2, 3.6);
    ctx.moveTo(7, 0.6); ctx.lineTo(9.0, 3.6);
    ctx.stroke();
    ctx.restore();

    // [17] 冲锋枪 (22px: 带投影)
    ctx.save();
    ctx.translate(-73, 31.5); // 严格 -11 .. +11 = 22px
    ctx.fillStyle = 'rgba(2, 6, 23, 0.42)';
    ctx.fillRect(-11.5, -0.2, 22, 2.8);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.6;
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(-11, -1.1, 4, 2.2); ctx.strokeRect(-11, -1.1, 4, 2.2);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-7, -1.4, 8, 2.8); ctx.strokeRect(-7, -1.4, 8, 2.8);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(1, -0.6, 4, 1.2);
    ctx.fillStyle = '#334155';
    ctx.fillRect(5, -1.1, 6, 2.2); ctx.strokeRect(5, -1.1, 6, 2.2);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-4, -2.8, 3.2, 1.3);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-2.7, -2.5, 0.8, 0.7);
    ctx.fillStyle = '#475569';
    ctx.fillRect(-1.2, 1.4, 1.8, 3.0);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-5.8, 1.4, 1.8, 2.3);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 0.45;
    ctx.beginPath(); ctx.moveTo(-3.4, 1.4); ctx.lineTo(-3.8, 2.5); ctx.stroke();
    ctx.restore();

    // [18] 手枪 (12px: 带投影)
    ctx.save();
    ctx.translate(-55.5, 31.5); // 严格 -6 .. +6 = 12px
    ctx.fillStyle = 'rgba(2, 6, 23, 0.42)';
    ctx.fillRect(-6.5, -0.3, 12, 2.4);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.55;
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(-6, -1.6, 12, 1.9); ctx.strokeRect(-6, -1.6, 12, 1.9);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-5.4, -2.2, 1.0, 0.6);
    ctx.fillRect(4.5, -2.2, 1.0, 0.6);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(-5.2, 0.3, 9.6, 1.2);
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.moveTo(-5.2, 1.5); ctx.lineTo(-2.6, 1.5); ctx.lineTo(-3.4, 4.4); ctx.lineTo(-6.0, 4.4); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-6.0, 4.3, 2.6, 0.8);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 0.45;
    ctx.beginPath(); ctx.moveTo(-1.2, 1.5); ctx.lineTo(-1.5, 2.8); ctx.stroke();
    ctx.restore();

    // [19] 耳罩×2 (带接触投影 @ -69, +42 和 -60, +42)
    [[-69, 42, '#ef4444'], [-60, 42, '#facc15']].forEach(([ex, ey, col]) => {
        ctx.save();
        ctx.translate(ex, ey);
        drawShadowRect(-3.6, -0.5, 7.2, 2.8, -0.9, 0.9, 0.35);
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 0.85;
        ctx.beginPath(); ctx.arc(0, 0, 2.8, Math.PI, 0); ctx.stroke();
        ctx.fillStyle = col;
        ctx.fillRect(-3.6, -0.5, 2.0, 2.8); ctx.strokeRect(-3.6, -0.5, 2.0, 2.8);
        ctx.fillRect(1.6, -0.5, 2.0, 2.8); ctx.strokeRect(1.6, -0.5, 2.0, 2.8);
        ctx.restore();
    });

    // [20] 观靶镜 (立体圆柱镜筒 + 三脚架阴影 @ -44, -22)
    ctx.save();
    ctx.translate(-44, -22);
    ctx.strokeStyle = 'rgba(2, 6, 23, 0.45)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-0.8, 0.8); ctx.lineTo(-5.3, 5.3);
    ctx.moveTo(-0.8, 0.8); ctx.lineTo(3.7, 5.3);
    ctx.moveTo(-0.8, 0.8); ctx.lineTo(-0.8, -3.7);
    ctx.stroke();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(-4.5, 4.5);
    ctx.moveTo(0, 0); ctx.lineTo(4.5, 4.5);
    ctx.moveTo(0, 0); ctx.lineTo(0, -4.5);
    ctx.stroke();
    const scopeGrad = ctx.createLinearGradient(0, -1.8, 0, 1.8);
    scopeGrad.addColorStop(0, '#ffffff');
    scopeGrad.addColorStop(0.5, '#e2e8f0');
    scopeGrad.addColorStop(1, '#94a3b8');
    ctx.fillStyle = scopeGrad;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.7;
    ctx.fillRect(-4.5, -1.8, 10, 3.6);
    ctx.strokeRect(-4.5, -1.8, 10, 3.6);
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(-6.5, -1.2, 2.0, 2.4);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-1.0, -2.5, 2.2, 1.2);
    ctx.restore();

    // [21] 清洁套装 (立面投影+内凹衬垫 @ -20, -37.5, 18x11)
    ctx.save();
    ctx.translate(-20, -37.5);
    drawShadowRect(-9, -5.5, 18, 11, -1.4, 1.4, 0.42);
    ctx.fillStyle = '#0284c7';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.75;
    ctx.fillRect(-9, -5.5, 18, 11);
    ctx.strokeRect(-9, -5.5, 18, 11);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(-7.8, -4.3, 15.6, 8.6);
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.moveTo(-6.5, -2.5); ctx.lineTo(6.5, -2.5); ctx.stroke();
    ctx.fillStyle = '#d97706';
    ctx.fillRect(3.2, -3.5, 3.5, 2.0);
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(-6.2, -0.5, 3.2, 4.0);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 0.5;
    ctx.fillRect(-1.5, 0.2, 4.5, 3.2);
    ctx.strokeRect(-1.5, 0.2, 4.5, 3.2);
    ctx.restore();

    // [22] 弹药箱·步枪弹 (箱体投影、金属沿口高光、深腔内壁 @ -28, -17)
    ctx.save();
    ctx.translate(-28, -17);
    drawShadowRect(-8, -13, 16, 26, -1.8, 1.8, 0.48);
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = '#4d7c0f';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.75;
    ctx.fillRect(-13, -10.5, 26, 3.0); ctx.strokeRect(-13, -10.5, 26, 3.0);
    const ammoBox1Grad = ctx.createLinearGradient(-13, -8, 13, 8);
    ammoBox1Grad.addColorStop(0, '#84cc16');
    ammoBox1Grad.addColorStop(1, '#4d7c0f');
    ctx.fillStyle = ammoBox1Grad;
    ctx.fillRect(-13, -8, 26, 16); ctx.strokeRect(-13, -8, 26, 16);
    ctx.fillStyle = '#1a2e05';
    ctx.fillRect(-11, -6, 22, 10);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-9, -4.5, 7, 7);
    ctx.fillRect(0, -4.5, 7, 7);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-8, -4.5, 5, 1.5);
    ctx.fillRect(1, -4.5, 5, 1.5);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-9, 4.5, 18, 2.8);
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 2.5px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('5.56 RIFLE', 0, 5.9);
    ctx.restore();

    // [23] 弹药箱·手枪弹 (箱体投影、金属渐变、深腔散装弹 @ -37, +29)
    ctx.save();
    ctx.translate(-37, 29);
    drawShadowRect(-8, -13, 16, 26, -1.8, 1.8, 0.48);
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = '#475569';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.75;
    ctx.fillRect(-13, -10.5, 26, 3.0); ctx.strokeRect(-13, -10.5, 26, 3.0);
    const ammoBox2Grad = ctx.createLinearGradient(-13, -8, 13, 8);
    ammoBox2Grad.addColorStop(0, '#cbd5e1');
    ammoBox2Grad.addColorStop(1, '#64748b');
    ctx.fillStyle = ammoBox2Grad;
    ctx.fillRect(-13, -8, 26, 16); ctx.strokeRect(-13, -8, 26, 16);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-11, -6, 22, 10);
    ctx.fillStyle = '#fbbf24';
    for (let bx = -9.5; bx <= 8.5; bx += 3) {
        for (let by = -4.5; by <= 2; by += 2.6) {
            ctx.beginPath(); ctx.arc(bx, by, 1.0, 0, Math.PI * 2); ctx.fill();
        }
    }
    ctx.fillStyle = '#fde047';
    ctx.fillRect(-9, 4.5, 18, 2.8);
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 2.5px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('9MM AMMO', 0, 5.9);
    ctx.restore();

    // [24] 弹匣×3 (带投影 @ -41, +10)
    ctx.save();
    ctx.translate(-41, 10);
    drawShadowRect(-7, -2, 3.5, 5.5, -0.9, 0.9, 0.35);
    drawShadowRect(-1.8, -3.5, 4.2, 8.2, -0.9, 0.9, 0.35);
    drawShadowRect(4.5, -5.0, 3.2, 10.5, -0.9, 0.9, 0.35);
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.65;
    ctx.fillRect(-7, -2, 3.5, 5.5); ctx.strokeRect(-7, -2, 3.5, 5.5);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(-1.8, -3.5, 4.2, 8.2); ctx.strokeRect(-1.8, -3.5, 4.2, 8.2);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-1.2, -4.4, 3.0, 1.2);
    ctx.fillStyle = '#475569';
    ctx.fillRect(4.5, -5.0, 3.2, 10.5); ctx.strokeRect(4.5, -5.0, 3.2, 10.5);
    ctx.restore();

    // -----------------------------------------------------------------
    // 3. 中部·仪器区 (Col 1 & Col 2: 14 件独立部件)
    // -----------------------------------------------------------------

    // [25] 测速仪光幕门×2 (门框投影、立柱渐变、传感器凹槽、支架 @ -15,-18 和 -16,+12)
    [[-15, -18, 16, 4.5], [-16, 12, 14, 2.8]].forEach(([cxp, cyp, gateH, legLen]) => {
        ctx.save();
        ctx.translate(cxp, cyp);
        drawShadowRect(-3.5, -gateH / 2, 7, gateH, -1.6, 1.6, 0.44);
        const gateGrad = ctx.createLinearGradient(3.5, -gateH / 2, -3.5, gateH / 2);
        gateGrad.addColorStop(0, '#f8fafc');
        gateGrad.addColorStop(1, '#94a3b8');
        ctx.fillStyle = gateGrad;
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 0.75;
        ctx.fillRect(-3.5, -gateH / 2, 7, gateH);
        ctx.strokeRect(-3.5, -gateH / 2, 7, gateH);
        // 光幕传感器凹槽
        ctx.fillStyle = '#0ea5e9';
        ctx.fillRect(-1.2, -gateH / 2 + 1.5, 2.4, gateH - 3);
        ctx.strokeStyle = '#0369a1';
        ctx.lineWidth = 0.45;
        ctx.strokeRect(-1.2, -gateH / 2 + 1.5, 2.4, gateH - 3);
        // 支架
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 1.05;
        ctx.beginPath();
        ctx.moveTo(-3.5, gateH / 2); ctx.lineTo(-3.5 - legLen, gateH / 2 + 2.5);
        ctx.moveTo(3.5, gateH / 2); ctx.lineTo(3.5 + legLen, gateH / 2 + 2.5);
        ctx.stroke();
        ctx.restore();
    });

    // [26] 测速屏静态底座/立柱/斜面屏框/玻璃反光 (@ +2, -24)
    ctx.save();
    ctx.translate(2, -24);
    drawShadowRect(-11.5, -17.5, 22.5, 35, -2.2, 2.2, 0.5);
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = '#64748b';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.8;
    ctx.fillRect(-3, -13.5, 6, 2.2); ctx.strokeRect(-3, -13.5, 6, 2.2);
    const mon1Grad = ctx.createLinearGradient(-17.5, -11.5, 17.5, 11.0);
    mon1Grad.addColorStop(0, '#f1f5f9');
    mon1Grad.addColorStop(0.5, '#cbd5e1');
    mon1Grad.addColorStop(1, '#64748b');
    ctx.fillStyle = mon1Grad;
    ctx.fillRect(-17.5, -11.5, 35, 22.5); ctx.strokeRect(-17.5, -11.5, 35, 22.5);
    // 凹陷屏幕底
    ctx.fillStyle = '#060c18';
    ctx.fillRect(-16, -10.5, 32, 21);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 0.7;
    ctx.strokeRect(-16, -10.5, 32, 21);
    // 屏幕玻璃斜向微反光
    ctx.fillStyle = 'rgba(224, 242, 254, 0.06)';
    ctx.beginPath();
    ctx.moveTo(-16, -10.5); ctx.lineTo(-2, -10.5); ctx.lineTo(-16, 4); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 2.8px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('CHRONO V1', -14, -9.2);
    ctx.restore();

    // [27] 数据屏静态底座/立式支架/斜面屏框/玻璃反光 (@ +25, -24)
    ctx.save();
    ctx.translate(25, -24);
    drawShadowRect(-11.5, -17.5, 22.5, 35, -2.2, 2.2, 0.5);
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = '#64748b';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.8;
    ctx.fillRect(-4, -13.5, 8, 2.2); ctx.strokeRect(-4, -13.5, 8, 2.2);
    const mon2Grad = ctx.createLinearGradient(-17.5, -11.5, 17.5, 11.0);
    mon2Grad.addColorStop(0, '#f8fafc');
    mon2Grad.addColorStop(0.55, '#cbd5e1');
    mon2Grad.addColorStop(1, '#64748b');
    ctx.fillStyle = mon2Grad;
    ctx.fillRect(-17.5, -11.5, 35, 22.5); ctx.strokeRect(-17.5, -11.5, 35, 22.5);
    ctx.fillStyle = '#060c18';
    ctx.fillRect(-16, -10.5, 32, 21);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 0.7;
    ctx.strokeRect(-16, -10.5, 32, 21);
    ctx.fillStyle = 'rgba(224, 242, 254, 0.06)';
    ctx.beginPath();
    ctx.moveTo(-16, -10.5); ctx.lineTo(-2, -10.5); ctx.lineTo(-16, 4); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 2.6px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('DISP 0.42MOA', -14, -9.2);
    ctx.restore();

    // [28] 靶标回收轨道 (高架地坪投影、立体工字钢轨、钢缆、滑轮 @ y = -2)
    ctx.save();
    // 顶轨投射地面的高度阴影（增强悬空立体感）
    ctx.strokeStyle = 'rgba(2, 6, 23, 0.36)';
    ctx.lineWidth = 2.0;
    ctx.beginPath(); ctx.moveTo(-50, 0.5); ctx.lineTo(70, 0.5); ctx.stroke();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(-48, -2); ctx.lineTo(72, -2); ctx.stroke();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.0;
    ctx.beginPath(); ctx.moveTo(-48, -2.2); ctx.lineTo(72, -2.2); ctx.stroke();
    // 钢缆
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 0.6;
    ctx.beginPath(); ctx.moveTo(-48, -0.3); ctx.lineTo(72, -0.3); ctx.stroke();
    // 滑轮 x3
    ctx.fillStyle = '#f59e0b';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.6;
    [-35, 10, 68].forEach(px => {
        ctx.beginPath(); ctx.arc(px, -2, 2.0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    });
    ctx.restore();

    // [29] 靶标回收控制台 (底座投影、斜面金属壳、内嵌黑面板、立体按钮×3、旋钮、指示灯 @ +8, +12.5)
    ctx.save();
    ctx.translate(8, 12.5);
    drawShadowRect(-6.5, -8.5, 13, 17, -1.8, 1.8, 0.46);
    ctx.rotate(Math.PI / 2);
    const ctrlGrad = ctx.createLinearGradient(-8.5, -6.5, 8.5, 6.5);
    ctrlGrad.addColorStop(0, '#f1f5f9');
    ctrlGrad.addColorStop(1, '#64748b');
    ctx.fillStyle = ctrlGrad;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.8;
    ctx.fillRect(-8.5, -6.5, 17, 13); ctx.strokeRect(-8.5, -6.5, 17, 13);
    ctx.fillStyle = '#334155';
    ctx.fillRect(-7, -5, 14, 10);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.5;
    ctx.strokeRect(-7, -5, 14, 10);
    ctx.fillStyle = '#22c55e'; ctx.fillRect(-5.5, -3.2, 2.6, 2.6);
    ctx.fillStyle = '#facc15'; ctx.fillRect(-1.5, -3.2, 2.6, 2.6);
    ctx.fillStyle = '#ef4444'; ctx.fillRect(2.5, -3.2, 2.6, 2.6);
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath(); ctx.arc(-3.5, 2.2, 2.0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#1e293b'; ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath(); ctx.arc(3.0, 2.2, 1.3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // [30] 仪器桌 (深地面投影、桌腿、金属斜角桌面、带拉手抽屉 @ +17, +31, 36x20)
    ctx.save();
    ctx.translate(17, 31);
    drawShadowRect(-18, -10, 36, 20, -2.2, 2.2, 0.52);
    ctx.fillStyle = '#64748b';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.7;
    ctx.fillRect(-17, -10.5, 3, 2);
    ctx.fillRect(14, -10.5, 3, 2);
    const deskGrad = ctx.createLinearGradient(18, -10, -18, 10);
    deskGrad.addColorStop(0, '#f8fafc');
    deskGrad.addColorStop(0.55, '#cbd5e1');
    deskGrad.addColorStop(1, '#94a3b8');
    ctx.fillStyle = deskGrad;
    ctx.fillRect(-18, -10, 36, 20); ctx.strokeRect(-18, -10, 36, 20);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 0.6;
    ctx.beginPath(); ctx.moveTo(17.4, -9.5); ctx.lineTo(-17.4, -9.5); ctx.moveTo(17.4, -9.5); ctx.lineTo(17.4, 9.5); ctx.stroke();
    ctx.fillStyle = '#64748b';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.65;
    ctx.fillRect(-16, 8.2, 14, 2.2); ctx.strokeRect(-16, 8.2, 14, 2.2);
    ctx.fillRect(2, 8.2, 14, 2.2); ctx.strokeRect(2, 8.2, 14, 2.2);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(-11, 8.9, 4, 0.8);
    ctx.fillRect(7, 8.9, 4, 0.8);
    ctx.restore();

    // [31] 笔记本电脑静态机身/黑屏/键盘 (带接触阴影与铝质外壳渐变 @ +7, +31)
    ctx.save();
    ctx.translate(7, 31);
    drawShadowRect(-5, -6.5, 10, 13, -1.2, 1.2, 0.42);
    ctx.rotate(Math.PI / 2);
    const lapGrad = ctx.createLinearGradient(-6.5, -5, 6.5, 5);
    lapGrad.addColorStop(0, '#f1f5f9');
    lapGrad.addColorStop(1, '#94a3b8');
    ctx.fillStyle = lapGrad;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.7;
    ctx.fillRect(-6.5, -5, 13, 10); ctx.strokeRect(-6.5, -5, 13, 10);
    ctx.fillStyle = '#060c18';
    ctx.fillRect(-5.4, -4.1, 10.8, 4.4);
    ctx.fillStyle = '#334155';
    ctx.fillRect(-5.4, 1.0, 10.8, 3.2);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 0.4;
    for (let kx = -4.2; kx <= 4.2; kx += 2.1) {
        ctx.beginPath(); ctx.moveTo(kx, 1.2); ctx.lineTo(kx, 4.0); ctx.stroke();
    }
    ctx.restore();

    // [32] 备件盒 (盒体投影、透明盒盖高光、零件 @ +21, +27)
    ctx.save();
    ctx.translate(21, 27);
    drawShadowRect(-6, -4, 12, 8, -1.1, 1.1, 0.4);
    ctx.fillStyle = 'rgba(226, 232, 240, 0.65)';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.65;
    ctx.fillRect(-6, -6.5, 12, 2.5); ctx.strokeRect(-6, -6.5, 12, 2.5);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-6, -4, 12, 8); ctx.strokeRect(-6, -4, 12, 8);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(-4.8, -1.5); ctx.lineTo(-3.8, 0.5); ctx.lineTo(-2.8, -1.5); ctx.lineTo(-1.8, 0.5);
    ctx.stroke();
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(-0.5, -1.5); ctx.lineTo(3.5, -1.5); ctx.stroke();
    ctx.fillStyle = '#334155';
    ctx.beginPath(); ctx.arc(1.2, 1.8, 0.9, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(3.8, 1.8, 0.9, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // [33] 卡尺 (带微阴影 @ +21, +36)
    ctx.save();
    ctx.translate(21, 36);
    drawShadowRect(-6, -1.0, 12, 2.0, -0.7, 0.7, 0.35);
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.6;
    ctx.fillRect(-6, -1.0, 12, 2.0); ctx.strokeRect(-6, -1.0, 12, 2.0);
    ctx.fillRect(-6, -2.5, 1.4, 4.5);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.4;
    for (let cxk = -4; cxk <= 4; cxk += 1.6) {
        ctx.beginPath(); ctx.moveTo(cxk, -1.0); ctx.lineTo(cxk, -0.2); ctx.stroke();
    }
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-2.0, -1.6, 3.6, 3.2);
    ctx.restore();

    // [34] 枪膛灯 (带圆柱高光与阴影 @ +31, +26)
    ctx.save();
    ctx.translate(31, 26);
    drawShadowRect(-4.5, -1.2, 8.9, 2.4, -0.8, 0.8, 0.35);
    ctx.fillStyle = '#475569';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.6;
    ctx.fillRect(-4.5, -1.2, 6.5, 2.4); ctx.strokeRect(-4.5, -1.2, 6.5, 2.4);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(2.0, -1.6, 2.4, 3.2); ctx.strokeRect(2.0, -1.6, 2.4, 3.2);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-2.2, -1.8, 1.6, 0.8);
    ctx.restore();

    // [35] 润滑油瓶×2 (带接触阴影 @ +31, +34)
    [[29.5, 34, '#38bdf8', '#ef4444'], [33.5, 34, '#f8fafc', '#16a34a']].forEach(([ox, oy, bodyC, capC]) => {
        ctx.save();
        ctx.translate(ox, oy);
        drawShadowRect(-1.5, -2.2, 3.0, 5.2, -0.8, 0.8, 0.35);
        ctx.fillStyle = bodyC;
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 0.6;
        ctx.fillRect(-1.5, -2.2, 3.0, 5.2); ctx.strokeRect(-1.5, -2.2, 3.0, 5.2);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(-1.2, -0.2, 2.4, 2.0);
        ctx.fillStyle = capC;
        ctx.fillRect(-1.0, -3.4, 2.0, 1.2);
        ctx.restore();
    });

    // [36] 工具架 (带板面阴影与金属高光工具 @ +27, +13)
    ctx.save();
    ctx.translate(27, 13);
    drawShadowRect(-7, -7, 14, 14, -1.4, 1.4, 0.42);
    const toolBoardGrad = ctx.createLinearGradient(7, -7, -7, 7);
    toolBoardGrad.addColorStop(0, '#cbd5e1');
    toolBoardGrad.addColorStop(1, '#64748b');
    ctx.fillStyle = toolBoardGrad;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.7;
    ctx.fillRect(-7, -7, 14, 14); ctx.strokeRect(-7, -7, 14, 14);
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(-4.5, -5.2); ctx.lineTo(-4.5, 5.2); ctx.stroke();
    ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(-1.5, -4.5); ctx.lineTo(-1.5, -1.0); ctx.stroke();
    ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(-1.5, -1.0); ctx.lineTo(-1.5, 4.5); ctx.stroke();
    ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 1.0;
    ctx.beginPath(); ctx.moveTo(1.5, -3.5); ctx.lineTo(1.5, 3.2); ctx.stroke();
    ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.moveTo(4.5, -2.5); ctx.lineTo(4.5, 1.8); ctx.lineTo(5.8, 1.8); ctx.stroke();
    ctx.restore();

    // [37] 线缆盘 (立体轮盘渐变 + 盘架投影 @ -8, +37)
    ctx.save();
    ctx.translate(-8, 37);
    drawShadowRect(-5.5, -5.5, 11, 11, -1.3, 1.3, 0.42);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 0.9;
    ctx.strokeRect(-5.5, -5.5, 11, 11);
    const reelGrad = ctx.createRadialGradient(1.4, -1.4, 0.5, 0, 0, 4.8);
    reelGrad.addColorStop(0, '#fcd34d');
    reelGrad.addColorStop(0.65, '#f59e0b');
    reelGrad.addColorStop(1, '#b45309');
    ctx.fillStyle = reelGrad;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.7;
    ctx.beginPath(); ctx.arc(0, 0, 4.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.arc(0, 0, 3.1, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 1.7, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();

    // [38] 插线板 (投影 + 主体 + 插孔 @ +10, +44)
    ctx.save();
    ctx.translate(10, 44);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.85;
    ctx.beginPath(); ctx.moveTo(-7.5, 0); ctx.lineTo(-14, -4); ctx.stroke();
    drawShadowRect(-7.5, -2.2, 15, 4.4, -1.0, 1.0, 0.4);
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.65;
    ctx.fillRect(-7.5, -2.2, 15, 4.4); ctx.strokeRect(-7.5, -2.2, 15, 4.4);
    ctx.fillStyle = '#334155';
    for (let sx = -5.5; sx <= 2.5; sx += 2.6) {
        ctx.fillRect(sx, -1.1, 1.8, 2.2);
    }
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(4.8, -1.1, 1.8, 2.2);
    ctx.restore();

    // -----------------------------------------------------------------
    // 4. 上端·靶区 (Col 2/3: 13 件独立部件)
    // -----------------------------------------------------------------

    // [39] 明胶块×2 (搁板深投影、金属托架、透光琥珀立体凝胶块 @ +53.5, +-31.5)
    const drawGelatinShelf = (gx, gy, isUpper) => {
        ctx.save();
        ctx.translate(gx, gy);
        drawShadowRect(-16.5, -10.8, 33, 21.6, -2.0, 2.0, 0.5);
        const shelfGrad = ctx.createLinearGradient(16.5, -10.8, -16.5, 10.8);
        shelfGrad.addColorStop(0, '#e2e8f0');
        shelfGrad.addColorStop(1, '#64748b');
        ctx.fillStyle = shelfGrad;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 0.75;
        ctx.fillRect(-16.5, -10.8, 33, 21.6); ctx.strokeRect(-16.5, -10.8, 33, 21.6);
        const grad = ctx.createLinearGradient(15.5, -10, -15.5, 10);
        grad.addColorStop(0, 'rgba(253, 224, 71, 0.88)');
        grad.addColorStop(0.5, 'rgba(245, 158, 11, 0.92)');
        grad.addColorStop(1, 'rgba(180, 83, 9, 0.90)');
        ctx.fillStyle = grad;
        ctx.fillRect(-15.5, -10, 31, 20);
        ctx.strokeStyle = '#fef3c7';
        ctx.lineWidth = 0.7;
        ctx.strokeRect(-15.5, -10, 31, 20);
        // 顶部透明高光棱面
        ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.fillRect(-14.5, -9.0, 29, 4.2);
        ctx.fillStyle = '#78350f';
        ctx.strokeStyle = '#fef3c7';
        ctx.lineWidth = 0.55;
        if (isUpper) {
            ctx.beginPath(); ctx.arc(-9.5, -2.5, 1.4, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath();
            ctx.moveTo(-9.5, -2.5); ctx.lineTo(3, -5.5);
            ctx.moveTo(-9.5, -2.5); ctx.lineTo(6, 0.5);
            ctx.moveTo(-9.5, -2.5); ctx.lineTo(1, 3.8);
            ctx.stroke();
        } else {
            ctx.beginPath(); ctx.arc(-10.0, 3.2, 1.5, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(-8.5, -3.5, 1.2, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath();
            ctx.moveTo(-10.0, 3.2); ctx.lineTo(5, 1.5);
            ctx.moveTo(-10.0, 3.2); ctx.lineTo(4, 6.2);
            ctx.moveTo(-8.5, -3.5); ctx.lineTo(2, -5.2);
            ctx.stroke();
        }
        ctx.restore();
    };
    drawGelatinShelf(53.5, -31.5, true);
    drawGelatinShelf(53.5, 31.5, false);

    // [40] 钢靶·圆形 (立体投影、厚底座、车削金属盘面与凹陷弹痕 Ø26 @ +54, -6)
    ctx.save();
    ctx.translate(54, -6);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.48)';
    ctx.beginPath(); ctx.arc(-2.0, 2.0, 13.4, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = '#475569';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.75;
    ctx.fillRect(-5, -14.2, 10, 2.8); ctx.strokeRect(-5, -14.2, 10, 2.8);
    const steelGrad = ctx.createRadialGradient(4.0, -4.0, 1.5, 0, 0, 13.2);
    steelGrad.addColorStop(0, '#ffffff');
    steelGrad.addColorStop(0.55, '#cbd5e1');
    steelGrad.addColorStop(1, '#64748b');
    ctx.fillStyle = steelGrad;
    ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 0.6;
    ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath(); ctx.arc(0, 0, 3.4, 0, Math.PI * 2); ctx.fill();
    // 凹陷弹痕（暗心 + 亮金属卷边）
    [[-5, -4], [4, -6], [3, 5]].forEach(([ix, iy]) => {
        ctx.fillStyle = '#94a3b8';
        ctx.beginPath(); ctx.arc(ix, iy, 1.4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1e293b';
        ctx.beginPath(); ctx.arc(ix, iy, 0.9, 0, Math.PI * 2); ctx.fill();
    });
    ctx.restore();

    // [41] 钢靶·旋转靶 (带投影与球形立靶片 @ +45, +14)
    ctx.save();
    ctx.translate(45, 14);
    drawShadowRect(-5, -6, 10, 12, -1.5, 1.5, 0.36);
    ctx.rotate(Math.PI / 2);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.05;
    ctx.beginPath(); ctx.moveTo(-6, -5); ctx.lineTo(0, 5); ctx.lineTo(6, -5); ctx.stroke();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(-6.5, 0); ctx.lineTo(6.5, 0); ctx.stroke();
    ctx.fillStyle = '#f97316';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.65;
    ctx.beginPath(); ctx.arc(-3.5, -2.5, 2.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath(); ctx.arc(3.5, 2.5, 2.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();

    // [42] 钢靶·人形 (立体投影、厚钢板渐变、凹陷弹痕 @ +61, +14)
    ctx.save();
    ctx.translate(61, 14);
    drawShadowRect(-7.5, -6.2, 16.5, 12.4, -1.8, 1.8, 0.48);
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = '#475569';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.7;
    ctx.fillRect(-5, -10.0, 10, 2.4); ctx.strokeRect(-5, -10.0, 10, 2.4);
    const silGrad = ctx.createLinearGradient(-6, -9, 6, 7.5);
    silGrad.addColorStop(0, '#ffffff');
    silGrad.addColorStop(0.6, '#e2e8f0');
    silGrad.addColorStop(1, '#94a3b8');
    ctx.fillStyle = silGrad;
    ctx.beginPath();
    ctx.moveTo(-2.5, -9); ctx.lineTo(2.5, -9);
    ctx.lineTo(3.0, -5.2); ctx.lineTo(6.2, -3.5);
    ctx.lineTo(5.6, 7.5); ctx.lineTo(-5.6, 7.5);
    ctx.lineTo(-6.2, -3.5); ctx.lineTo(-3.0, -5.2);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    [[-1.2, -2.0], [1.6, 0.5], [-0.4, 2.8]].forEach(([ix, iy]) => {
        ctx.fillStyle = '#94a3b8';
        ctx.beginPath(); ctx.arc(ix, iy, 1.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1e293b';
        ctx.beginPath(); ctx.arc(ix, iy, 0.8, 0, Math.PI * 2); ctx.fill();
    });
    ctx.restore();

    // [43] 靶纸贴 (贴纸、盒 + 投影 @ +73.5, +14)
    ctx.save();
    ctx.translate(73.5, 14);
    drawShadowRect(-4, -3, 8, 6, -1.0, 1.0, 0.38);
    ctx.fillStyle = '#fef08a';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.65;
    ctx.fillRect(-4, -3, 8, 6); ctx.strokeRect(-4, -3, 8, 6);
    ctx.fillStyle = '#d97706';
    ctx.beginPath(); ctx.arc(-1.2, 0, 1.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(1.6, 0, 1.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // [44] 靶架×3 静态框架/重底座/夹子 (带地面投影 @ +80,-31 / +80,0 / +80,+31)
    const drawPaperStandStatic = (tx, ty) => {
        ctx.save();
        ctx.translate(tx, ty);
        drawShadowRect(-7.5, -6.5, 15, 13, -1.8, 1.8, 0.42);
        ctx.rotate(Math.PI / 2);
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 1.05;
        ctx.strokeRect(-6.5, -7.5, 13, 15);
        ctx.fillStyle = '#94a3b8';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 0.6;
        ctx.fillRect(-7.5, -9.2, 15, 1.8); ctx.strokeRect(-7.5, -9.2, 15, 1.8);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(-4.5, -7.6, 2.2, 1.6);
        ctx.fillRect(2.3, -7.6, 2.2, 1.6);
        ctx.restore();
    };
    drawPaperStandStatic(80, -31);
    drawPaperStandStatic(80, 0);
    drawPaperStandStatic(80, 31);

    // [48] 命中指示灯静态底座/灯罩 (带投影 @ +73, -18)
    ctx.save();
    ctx.translate(73, -18);
    drawShadowRect(-2.6, -3.0, 5.2, 6.0, -1.2, 1.2, 0.42);
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(-1.2, -5.0, 2.4, 2.5);
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 0.7;
    ctx.fillRect(-3.0, -3.5, 6.0, 5.2); ctx.strokeRect(-3.0, -3.5, 6.0, 5.2);
    ctx.restore();

    // [49] 弹丸收集箱 (立体箱盖渐变+投影 @ +89.5, -2)
    ctx.save();
    ctx.translate(89.5, -2);
    drawShadowRect(-3.5, -9.5, 7.0, 19, -1.8, 1.8, 0.48);
    const trapBoxGrad = ctx.createLinearGradient(3.5, -9.5, -3.5, 9.5);
    trapBoxGrad.addColorStop(0, '#e2e8f0');
    trapBoxGrad.addColorStop(1, '#64748b');
    ctx.fillStyle = trapBoxGrad;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.8;
    ctx.fillRect(-3.5, -9.5, 7.0, 19); ctx.strokeRect(-3.5, -9.5, 7.0, 19);
    ctx.fillStyle = '#334155';
    ctx.fillRect(-2.3, -7.8, 4.6, 15.6); ctx.strokeRect(-2.3, -7.8, 4.6, 15.6);
    ctx.restore();

    // [50] 沙袋×2 (立体径向渐变与接地阴影 @ +89, -20 和 +89, +19)
    [[89, -20, 0.15, true], [89, 19, -0.18, false]].forEach(([sx, sy, rot, alt]) => {
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(rot);
        ctx.fillStyle = 'rgba(2, 6, 23, 0.44)';
        ctx.beginPath(); ctx.ellipse(-1.1, 1.1, 3.6, 5.6, 0, 0, Math.PI * 2); ctx.fill();
        const sbGrad = ctx.createRadialGradient(1.2, -1.2, 0.5, 0, 0, 5.8);
        sbGrad.addColorStop(0, alt ? '#f3e0be' : '#ead4af');
        sbGrad.addColorStop(0.65, alt ? '#d6b98c' : '#c7a97b');
        sbGrad.addColorStop(1, '#8c6d42');
        ctx.fillStyle = sbGrad;
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 0.7;
        ctx.beginPath(); ctx.ellipse(0, 0, 3.5, 5.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        if (alt) {
            ctx.moveTo(-2, -2); ctx.lineTo(2, -1);
            ctx.moveTo(-2, 1.5); ctx.lineTo(2, 2.2);
        } else {
            ctx.moveTo(-1.8, -2.5); ctx.quadraticCurveTo(0.8, 0, -1.8, 2.5);
        }
        ctx.stroke();
        ctx.fillStyle = '#92400e';
        ctx.fillRect(-1.2, alt ? -6.0 : 4.6, 2.4, 1.5);
        ctx.restore();
    });

    // [51] 灭火器 (球形高光红罐 + 投影 @ +89.5, +40)
    ctx.save();
    ctx.translate(89.5, 40);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.46)';
    ctx.beginPath(); ctx.arc(-1.3, 1.3, 4.2, 0, Math.PI * 2); ctx.fill();
    const extGrad = ctx.createRadialGradient(1.3, -1.3, 0.5, 0, 0, 4.2);
    extGrad.addColorStop(0, '#fca5a5');
    extGrad.addColorStop(0.45, '#ef4444');
    extGrad.addColorStop(1, '#991b1b');
    ctx.fillStyle = extGrad;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.arc(0, 0, 4.0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-1.0, -2.4, 2.0, 4.8);
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath(); ctx.arc(-2.2, 0, 1.1, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.0;
    ctx.beginPath(); ctx.arc(0, 2.3, 2.9, 0.2, 2.6); ctx.stroke();
    ctx.restore();

    // -----------------------------------------------------------------
    // 5. 房间结构与通用壁挂/顶装件 (Col 0–3)
    // -----------------------------------------------------------------

    // [52] 吸音板×4 (带投影与斜纹凹槽)
    [[-58, -44.8], [56, -44.8], [-44, 44.8], [29, 44.8]].forEach(([ax, ay]) => {
        ctx.save();
        ctx.translate(ax, ay);
        drawShadowRect(-9, -2.0, 18, 4.0, -0.9, 0.9, 0.36);
        ctx.fillStyle = '#475569';
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 0.65;
        ctx.fillRect(-9, -2.0, 18, 4.0); ctx.strokeRect(-9, -2.0, 18, 4.0);
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 0.5;
        for (let vx = -7.5; vx <= 7.5; vx += 2.5) {
            ctx.beginPath(); ctx.moveTo(vx, -1.8); ctx.lineTo(vx + 1.2, 1.8); ctx.stroke();
        }
        ctx.restore();
    });

    // [53] 通风管 (圆柱管道金属渐变 + 阴影 @ x: -46..-2, y: -46.8..-43.0)
    ctx.save();
    drawShadowRect(-46, -46.8, 44, 3.8, -1.2, 1.2, 0.42);
    const ductGrad = ctx.createLinearGradient(0, -46.8, 0, -43.0);
    ductGrad.addColorStop(0, '#f8fafc');
    ductGrad.addColorStop(0.5, '#cbd5e1');
    ductGrad.addColorStop(1, '#64748b');
    ctx.fillStyle = ductGrad;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.7;
    ctx.fillRect(-46, -46.8, 44, 3.8); ctx.strokeRect(-46, -46.8, 44, 3.8);
    [-34, -14].forEach(vx => {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(vx - 4, -46.2, 8, 2.6);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 0.45;
        ctx.beginPath();
        ctx.moveTo(vx - 3, -45.3); ctx.lineTo(vx + 3, -45.3);
        ctx.moveTo(vx - 3, -44.3); ctx.lineTo(vx + 3, -44.3);
        ctx.stroke();
    });
    ctx.restore();

    // [54] 储物架 (架体投影+金属层板 @ -42, -37)
    ctx.save();
    ctx.translate(-42, -37);
    drawShadowRect(-10.5, -4.5, 21, 9, -1.5, 1.5, 0.45);
    ctx.fillStyle = '#64748b';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.7;
    ctx.fillRect(-10.5, -4.5, 21, 9); ctx.strokeRect(-10.5, -4.5, 21, 9);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-9.5, -3.5, 19, 3.0);
    ctx.fillRect(-9.5, 0.5, 19, 3.0);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-8.5, -3.0, 8, 2.0);
    ctx.fillRect(-8.5, 1.0, 8, 2.0);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(2, -3.0, 3.2, 2.4);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(6, 0.8, 2.8, 2.4);
    ctx.restore();

    // [55] 时钟静态表盘与金属表框 (带投影 @ +77, -43.5)
    ctx.save();
    ctx.translate(77, -43.5);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.42)';
    ctx.beginPath(); ctx.arc(-0.9, 0.9, 3.9, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.75;
    ctx.beginPath(); ctx.arc(0, 0, 3.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, 0, 2.9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 0.45;
    for (let t = 0; t < 4; t++) {
        const a = (t * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 2.1, Math.sin(a) * 2.1);
        ctx.lineTo(Math.cos(a) * 2.8, Math.sin(a) * 2.8);
        ctx.stroke();
    }
    ctx.restore();

    // [56] 顶灯×2 (高架投影+反光罩+亮光灯管 @ -35, -2 和 +35, +3)
    [[-35, -2], [35, 3]].forEach(([lx, ly]) => {
        ctx.save();
        ctx.translate(lx, ly);
        drawShadowRect(-6.0, -2.2, 12, 4.4, -2.2, 2.2, 0.34);
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(-4.8, -2.3); ctx.lineTo(-4.8, 2.3);
        ctx.moveTo(4.8, -2.3); ctx.lineTo(4.8, 2.3);
        ctx.stroke();
        ctx.fillStyle = 'rgba(226, 232, 240, 0.65)';
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 0.65;
        ctx.fillRect(-6.0, -2.2, 12, 4.4); ctx.strokeRect(-6.0, -2.2, 12, 4.4);
        ctx.fillStyle = '#f0f9ff';
        ctx.fillRect(-5.0, -0.75, 10, 1.5);
        ctx.restore();
    });

    // [57] 外墙 (立体斜面金属墙帽+铆钉角码, 8px 厚) + [58] 门洞 (36px、阶梯门槛、立体门框、TEST-01)
    // + [59] 挡弹墙 (14px 加厚立体装甲墙) + [60] 防弹背板 (厚钢板、凸起圆顶铆钉)
    // A. 防弹背板（贴挡弹墙内侧 x = +92 .. +96）
    const backPlateGrad = ctx.createLinearGradient(hw - bt - 4, 0, hw - bt, 0);
    backPlateGrad.addColorStop(0, '#64748b');
    backPlateGrad.addColorStop(0.5, '#cbd5e1');
    backPlateGrad.addColorStop(1, '#475569');
    ctx.fillStyle = backPlateGrad;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.85;
    ctx.fillRect(hw - bt - 4, -hh + wt, 4, H - wt * 2);
    ctx.strokeRect(hw - bt - 4, -hh + wt, 4, H - wt * 2);
    // 凸起立体铆钉
    for (let ry = -42; ry <= 42; ry += 12) {
        ctx.fillStyle = '#0f172a';
        ctx.beginPath(); ctx.arc(hw - bt - 2.3, ry + 0.4, 0.95, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath(); ctx.arc(hw - bt - 2.0, ry, 0.85, 0, Math.PI * 2); ctx.fill();
    }

    // B. 14px 加厚立体装甲挡弹墙（多层阶梯斜角）
    const btWallGrad = ctx.createLinearGradient(hw, -hh, hw - bt, hh);
    btWallGrad.addColorStop(0, '#cbd5e1');
    btWallGrad.addColorStop(0.5, '#94a3b8');
    btWallGrad.addColorStop(1, '#475569');
    ctx.fillStyle = btWallGrad;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.1;
    ctx.fillRect(hw - bt, -hh, bt, H);
    ctx.strokeRect(hw - bt, -hh, bt, H);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(hw - bt + 2.2, -hh + 3, bt - 5.2, H - 6);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 0.6;
    ctx.strokeRect(hw - bt + 2.2, -hh + 3, bt - 5.2, H - 6);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(hw - bt + 5.2, -hh + 4, 3.0, H - 8);

    // C. 两侧长外墙 (8px 厚 + 立体倒角墙帽)
    const drawOuterWallBar = (wx, wy, ww, wh, horiz) => {
        const wGrad = horiz
            ? ctx.createLinearGradient(0, wy, 0, wy + wh)
            : ctx.createLinearGradient(wx, 0, wx + ww, 0);
        wGrad.addColorStop(0, '#cbd5e1');
        wGrad.addColorStop(0.5, '#94a3b8');
        wGrad.addColorStop(1, '#475569');
        ctx.fillStyle = wGrad;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.05;
        ctx.fillRect(wx, wy, ww, wh);
        ctx.strokeRect(wx, wy, ww, wh);
        // 立体墙帽高光顶面
        ctx.fillStyle = '#e2e8f0';
        if (horiz) {
            ctx.fillRect(wx + 2, wy + 2.0, ww - 4, 4.0);
            ctx.fillStyle = 'rgba(255,255,255,0.65)';
            ctx.fillRect(wx + 2, wy + 2.0, ww - 4, 1.1);
        } else {
            ctx.fillRect(wx + 2.0, wy + 2, 4.0, wh - 4);
            ctx.fillStyle = 'rgba(255,255,255,0.65)';
            ctx.fillRect(wx + 4.8, wy + 2, 1.2, wh - 4);
        }
    };
    drawOuterWallBar(-hw, -hh, W - bt, wt, true);
    drawOuterWallBar(-hw, hh - wt, W - bt, wt, true);

    // D. 入口端外墙两段（中部留 36px 门洞 y: -18 .. +18）
    drawOuterWallBar(-hw, -hh, wt, hh - 18, false);
    drawOuterWallBar(-hw, 18, wt, hh - 18, false);

    // 四角重型加固角码 + 铆钉（增强建筑结构立体感）
    [[-hw, -hh], [-hw, hh - 10], [hw - bt, -hh], [hw - bt, hh - 10]].forEach(([gx, gy]) => {
        ctx.fillStyle = '#64748b';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 0.7;
        ctx.fillRect(gx, gy, 10, 10); ctx.strokeRect(gx, gy, 10, 10);
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath(); ctx.arc(gx + 3, gy + 3, 0.85, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(gx + 7, gy + 7, 0.85, 0, Math.PI * 2); ctx.fill();
    });

    // 36px 门洞防滑金属门槛条 + 门框立柱
    ctx.fillStyle = '#64748b';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.65;
    ctx.fillRect(-hw + 1, -16.5, wt - 2, 33);
    ctx.strokeRect(-hw + 1, -16.5, wt - 2, 33);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 0.55;
    for (let ty = -14; ty <= 14; ty += 3.5) {
        ctx.beginPath(); ctx.moveTo(-hw + 2, ty); ctx.lineTo(-hw + wt - 2, ty); ctx.stroke();
    }
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.85;
    ctx.fillRect(-hw - 0.6, -19.5, wt + 1.2, 3.2); ctx.strokeRect(-hw - 0.6, -19.5, wt + 1.2, 3.2);
    ctx.fillRect(-hw - 0.6, 16.3, wt + 1.2, 3.2); ctx.strokeRect(-hw - 0.6, 16.3, wt + 1.2, 3.2);

    // 门牌 TEST-01（带金属背板投影与铆钉，朝门洞外向正读）
    ctx.save();
    ctx.translate(-hw - 4.5, 29);
    drawShadowRect(-3.2, -10, 6.4, 20, -1.1, 1.1, 0.45);
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = '#090f1d';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 0.75;
    ctx.fillRect(-10, -3.2, 20, 6.4); ctx.strokeRect(-10, -3.2, 20, 6.4);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 3.6px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TEST-01', 0, 0.2);
    ctx.restore();

    // [61] 排风机静态机身与风口 (带立体框与深腔 @ +102, -36)
    ctx.save();
    ctx.translate(102, -36);
    drawShadowRect(-5, -5.5, 10, 11, -1.0, 1.0, 0.4);
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.75;
    ctx.fillRect(-5, -5.5, 10, 11); ctx.strokeRect(-5, -5.5, 10, 11);
    ctx.fillStyle = '#1e293b';
    ctx.beginPath(); ctx.arc(0, 0, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // [62] 墙顶警示灯静态金属灯座 (@ -106, -26)
    ctx.save();
    ctx.translate(-106, -26);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.46)';
    ctx.beginPath(); ctx.arc(-1.0, 1.0, 3.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#64748b';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.75;
    ctx.beginPath(); ctx.arc(0, 0, 3.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();

    ctx.restore();
}

function drawWestWeaponRangePaperTargetSheet(ctx, kind) {
    ctx.fillStyle = 'rgba(2, 6, 23, 0.36)';
    ctx.fillRect(-4.3, -5.3, 11, 13);
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.6;
    ctx.fillRect(-5.5, -6.5, 11, 13);
    ctx.strokeRect(-5.5, -6.5, 11, 13);
    if (kind === 'ring') {
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 0.5;
        [4.5, 3.0].forEach(r => { ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke(); });
        ctx.fillStyle = '#ef4444';
        ctx.beginPath(); ctx.arc(0, 0, 1.4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1e293b';
        ctx.font = 'bold 2.4px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('10', 0, -3.5);
        ctx.beginPath(); ctx.arc(1.2, -0.8, 0.7, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(-0.9, 1.1, 0.7, 0, Math.PI * 2); ctx.fill();
    } else if (kind === 'silhouette') {
        ctx.fillStyle = '#475569';
        ctx.beginPath();
        ctx.moveTo(-1.8, -5.0); ctx.lineTo(1.8, -5.0);
        ctx.lineTo(2.0, -2.5); ctx.lineTo(4.0, -1.5);
        ctx.lineTo(3.6, 5.2); ctx.lineTo(-3.6, 5.2);
        ctx.lineTo(-4.0, -1.5); ctx.lineTo(-2.0, -2.5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ef4444';
        ctx.beginPath(); ctx.arc(0, -1.2, 0.75, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(0.8, 0.6, 0.75, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(-0.7, -3.6, 0.7, 0, Math.PI * 2); ctx.fill();
    } else {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 0.45;
        for (let gx = -3.6; gx <= 3.6; gx += 2.4) {
            ctx.beginPath(); ctx.moveTo(gx, -5.5); ctx.lineTo(gx, 5.5); ctx.stroke();
        }
        for (let gy = -4.0; gy <= 4.0; gy += 2.6) {
            ctx.beginPath(); ctx.moveTo(-4.5, gy); ctx.lineTo(4.5, gy); ctx.stroke();
        }
        ctx.fillStyle = '#1e293b';
        ctx.beginPath(); ctx.arc(-0.8, -0.5, 0.75, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(1.2, 0.8, 0.75, 0, Math.PI * 2); ctx.fill();
    }
}

// 2026-11-21 动态层节流缓存：每 0.1s 重绘一次进离屏缓存，其余帧直接贴图（见 __dynDrawCached）。
function drawWestWeaponRangeDynamic(ctx, cx, cy, angle, time) {
    __dynDrawCached(ctx, 'drawWestWeaponRangeDynamic', 320, 280, cx, cy, (octx) => drawWestWeaponRangeDynamicImpl(octx, cx, cy, angle, time));
}
function drawWestWeaponRangeDynamicImpl(ctx, cx, cy, angle, time) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    // 1. 原有动态一：测速屏数字滚动 (朝西北 @ +2, -24)
    ctx.save();
    ctx.translate(2, -24);
    ctx.rotate(Math.PI / 2);
    const velVal = (882 + Math.sin(time * 0.9) * 14 + ((Math.floor(time * 0.8) % 5) - 2) * 1.4).toFixed(1);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 5.2px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(velVal, -2.5, 0.5);
    ctx.fillStyle = '#e0f2fe';
    ctx.font = 'bold 3.2px monospace';
    ctx.fillText('m/s', 10.5, 1.2);
    ctx.fillStyle = '#22c55e';
    ctx.font = 'bold 2.6px monospace';
    ctx.fillText('OK', 10.5, -5.8);
    ctx.restore();

    // 2. 原有动态二：数据屏波形滚动 (朝西北 @ +25, -24)
    ctx.save();
    ctx.translate(25, -24);
    ctx.rotate(Math.PI / 2);
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    for (let wx = -14; wx <= 14; wx += 2) {
        const wy = 2.0 + Math.sin(wx * 0.35 - time * 2.1) * 3.4 + Math.cos(wx * 0.7 + time * 1.1) * 1.1;
        if (wx === -14) ctx.moveTo(wx, wy);
        else ctx.lineTo(wx, wy);
    }
    ctx.stroke();
    ctx.fillStyle = '#a7f3d0';
    ctx.font = 'bold 2.5px monospace';
    ctx.textAlign = 'right';
    ctx.fillText('LIVE', 14, -5.8);
    ctx.restore();

    // 3. 原有动态三：命中指示灯缓慢闪烁 (朝西北 @ +73, -18)
    ctx.save();
    ctx.translate(73, -18);
    ctx.rotate(Math.PI / 2);
    const hitAlpha = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(time * 2.2));
    ctx.fillStyle = `rgba(34, 197, 94, ${hitAlpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(0, 0.5, 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(134, 239, 172, ${(hitAlpha * 0.55).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(0, 0.5, 4.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 4. 原有动态四：墙顶警示灯旋转呼吸 (@ -106, -26)
    ctx.save();
    ctx.translate(-106, -26);
    const pulse = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(time * 1.8));
    ctx.fillStyle = `rgba(245, 158, 11, ${(0.28 * pulse).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(0, 0, 5.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(time * 1.2);
    ctx.fillStyle = `rgba(251, 191, 36, ${(0.55 * pulse).toFixed(2)})`;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 5.2, -0.45, 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 5. 新增动态一：排风机扇叶缓慢匀速旋转 (@ +102, -36)
    ctx.save();
    ctx.translate(102, -36);
    ctx.save();
    ctx.rotate(time * 1.15);
    ctx.fillStyle = '#94a3b8';
    for (let b = 0; b < 4; b++) {
        ctx.save();
        ctx.rotate((b * Math.PI) / 2);
        ctx.fillRect(-0.8, 0.4, 1.6, 2.8);
        ctx.restore();
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.72)';
    ctx.lineWidth = 0.45;
    for (let gy = -3; gy <= 3; gy += 2) {
        ctx.beginPath(); ctx.moveTo(-4, gy); ctx.lineTo(4, gy); ctx.stroke();
    }
    ctx.restore();

    // 6. 新增动态二：时钟指针按真实时间走动 (朝西北 @ +77, -43.5)
    ctx.save();
    ctx.translate(77, -43.5);
    ctx.rotate(Math.PI / 2);
    const nowDate = new Date();
    const secFrac = nowDate.getSeconds() + nowDate.getMilliseconds() * 0.001;
    const minFrac = nowDate.getMinutes() + secFrac / 60;
    const hrFrac = (nowDate.getHours() % 12) + minFrac / 60;
    // 时针
    const hrA = -Math.PI / 2 + (hrFrac * Math.PI) / 6;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.85;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(hrA) * 1.7, Math.sin(hrA) * 1.7); ctx.stroke();
    // 分针
    const minA = -Math.PI / 2 + (minFrac * Math.PI) / 30;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.6;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(minA) * 2.5, Math.sin(minA) * 2.5); ctx.stroke();
    // 秒针
    const secA = -Math.PI / 2 + (secFrac * Math.PI) / 30;
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 0.4;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(secA) * 2.7, Math.sin(secA) * 2.7); ctx.stroke();
    ctx.restore();

    // 7. 新增动态三：靶标回收轨道靶架沿顶轨缓慢往返移动 (@ y = -2, x: -24..+62)
    ctx.save();
    const trackProgress = 0.5 - 0.5 * Math.cos(time * 0.28); // ~22s 往返一次
    const trolleyX = -24 + trackProgress * 86;
    ctx.translate(trolleyX, -2);
    ctx.rotate(Math.PI / 2);
    // 高架滑车与悬吊靶标地坪投影
    ctx.fillStyle = 'rgba(2, 6, 23, 0.36)';
    ctx.fillRect(-2.0, -0.6, 6.8, 3.2);
    ctx.fillRect(-1.8, 2.8, 6.4, 5.0);
    // 滑车本体
    ctx.fillStyle = '#f59e0b';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.6;
    ctx.fillRect(-3.4, -2.0, 6.8, 3.2);
    ctx.strokeRect(-3.4, -2.0, 6.8, 3.2);
    // 悬吊小型靶标
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-3.2, 1.4, 6.4, 5.0);
    ctx.strokeRect(-3.2, 1.4, 6.4, 5.0);
    ctx.fillStyle = '#ef4444';
    ctx.beginPath(); ctx.arc(0, 3.9, 1.1, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // 8. 新增动态四：纸靶命中后轻微晃动（摆一下再停稳，朝西北 @ +80,-31 / +80,0 / +80,+31）
    [[80, -31, 'ring', 0.0], [80, 0, 'silhouette', 0.36], [80, 31, 'grid', 0.68]].forEach(([tx, ty, kind, phaseOffset]) => {
        ctx.save();
        ctx.translate(tx, ty);
        ctx.rotate(Math.PI / 2);
        const cyc = (time * 0.22 + phaseOffset) % 1;
        const sway = cyc < 0.28 ? Math.sin(cyc * 42) * Math.exp(-cyc * 13) * 0.085 : 0;
        ctx.translate(0, -6.5);
        ctx.rotate(sway);
        ctx.translate(0, 6.5);
        drawWestWeaponRangePaperTargetSheet(ctx, kind);
        ctx.restore();
    });

    // 9. 新增动态五：笔记本电脑屏幕数据行缓慢上滚 (朝西北 @ +7, +31)
    ctx.save();
    ctx.translate(7, 31);
    ctx.rotate(Math.PI / 2);
    ctx.save();
    ctx.beginPath();
    ctx.rect(-5.0, -3.9, 10.0, 4.0);
    ctx.clip();
    const scrollOff = (time * 1.4) % 1.4;
    const rowWidths = [7.8, 5.4, 8.2, 6.2, 7.0];
    for (let r = 0; r < 5; r++) {
        const ry = -0.3 - r * 1.4 - scrollOff + 1.4;
        ctx.fillStyle = r % 2 === 0 ? '#38bdf8' : '#34d399';
        ctx.fillRect(-4.3, ry, rowWidths[r], 0.7);
    }
    ctx.restore();
    ctx.restore();

    // 10. 新增动态六：计时器数字秒数递增变化 (朝西北 @ -58, -31.5)
    ctx.save();
    ctx.translate(-58, -31.5);
    ctx.rotate(Math.PI / 2);
    const timerSec = ((time * 0.5) % 9.9).toFixed(1);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 2.4px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('0' + timerSec + 's', 0, -0.75);
    ctx.restore();

    ctx.restore();
}

function getWestWeaponRangeObstacle() {
    const cx = 977.79, cy = 1291.21;
    const W = 220, H = 110;
    const unitAngle = -1.7439; // 1.3977 - Math.PI: 平行七联培养舱(保持 28px 间距不贴靠)，沿倾斜方向上移且距上方通道约 16.6px 净隙
    const halfW = W / 2, halfH = H / 2;
    const cosA = Math.cos(unitAngle);
    const sinA = Math.sin(unitAngle);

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
        label: 'WEST WEAPON TESTING RANGE',
        displayName: 'WEAPON TESTING STATION TEST-01',
        hideLabel: true,
        draw: (ctx) => {
            const camX = Math.max(0, window.cameraX || 0);
            const camY = Math.max(0, window.cameraY || 0);
            const vw = window.innerWidth || 1920;
            const vh = window.innerHeight || 1080;
            if (cx + 200 < camX || cx - 200 > camX + vw || cy + 220 < camY || cy - 220 > camY + vh) return;

            const cacheKey = '__westWeaponRangeV4_' + cx + '_' + cy;
            if (!window[cacheKey]) {
                const SS = 2;
                const cw = 320, ch = 280;
                const off = document.createElement('canvas');
                off.width = cw * SS;
                off.height = ch * SS;
                const octx = off.getContext('2d');
                octx.save();
                octx.scale(SS, SS);
                octx.translate(cw / 2 - cx, ch / 2 - cy);
                drawWestWeaponRangeStatic(octx, cx, cy, unitAngle);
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
            drawWestWeaponRangeDynamic(ctx, cx, cy, unitAngle, time);
            ctx.restore();
        }
    };
}


// =========================================================================
// Level 8 · 西侧三角房 · 独立红干粉灭火器（3/4 斜角竖立，14x14 solid）
// 总高 28.5px（y: -24.4 .. +4.1），总宽 16px（含外摆喷嘴），瓶身宽 12px × 高 21.6px（高宽比 1.80）
// 瓶身始终竖直立在画面上；angle 仅控制正面朝向（标签、压力表、软管朝向），不转横
// 静态层 2x 离屏烘焙 + 每帧 1:1 平铺；动态层：压力表指针微颤
// =========================================================================
function drawFireExtinguisherStandalone(ctx, cx, cy, angle = 0) {
    const RED_SCALE = 1.08;
    const fx = Math.cos(angle || 0);
    const frontShift = fx * 1.6;
    const hoseSide = -1;
    const gaugeSide = 1;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(RED_SCALE, RED_SCALE);

    // 1. 地面投影 + 圆形底座圈/法兰 (放大后 Ø13.6px，底缘 +4.43)
    ctx.fillStyle = 'rgba(2, 10, 8, 0.52)';
    ctx.beginPath();
    ctx.ellipse(1.0, 2.2, 8.2, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();

    const baseRimGrad = ctx.createLinearGradient(-6.3, 0, 6.3, 0);
    baseRimGrad.addColorStop(0, '#1e293b');
    baseRimGrad.addColorStop(0.35, '#64748b');
    baseRimGrad.addColorStop(0.65, '#334155');
    baseRimGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = baseRimGrad;
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.ellipse(0, 1.5, 6.3, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 2. 红色干粉钢瓶主体（放大后宽 13.0px，高 23.3px，3/4 斜角圆柱）
    const bodyGrad = ctx.createLinearGradient(-6.0, 0, 6.0, 0);
    bodyGrad.addColorStop(0, '#7f1d1d');
    bodyGrad.addColorStop(0.22, '#ef4444');
    bodyGrad.addColorStop(0.45, '#dc2626');
    bodyGrad.addColorStop(0.78, '#b91c1c');
    bodyGrad.addColorStop(1, '#450a0a');

    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = '#450a0a';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(-6.0, 1.2);
    ctx.lineTo(-6.0, -13.5);
    ctx.bezierCurveTo(-6.0, -16.8, -3.4, -18.0, -2.2, -18.0);
    ctx.lineTo(2.2, -18.0);
    ctx.bezierCurveTo(3.4, -18.0, 6.0, -16.8, 6.0, -13.5);
    ctx.lineTo(6.0, 1.2);
    ctx.ellipse(0, 1.2, 6.0, 2.4, 0, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 左侧圆柱纵向高光条 + 肩部受光高光弧
    ctx.fillStyle = 'rgba(254, 226, 226, 0.45)';
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(-4.1, -14.2, 1.4, 15.2, 0.6) : ctx.rect(-4.1, -14.2, 1.4, 15.2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(254, 202, 202, 0.50)';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(-4.6, -14.0);
    ctx.quadraticCurveTo(-3.6, -16.6, -1.6, -17.3);
    ctx.stroke();

    // 瓶底深色橡胶/钢制护裙底圈
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(0, 1.2, 5.9, 2.2, 0, 0.12, Math.PI - 0.12);
    ctx.stroke();

    // 3. 瓶身正面说明标签（7.4x10.2px：白底 + 红标题条 + 4 行文字线 + 左下小图示方块）
    {
        const lw = 7.4, lh = 10.2;
        const lx = frontShift - lw / 2;
        const ly = -13.0;
        ctx.fillStyle = '#f8fafc';
        ctx.strokeStyle = '#7f1d1d';
        ctx.lineWidth = 0.45;
        ctx.fillRect(lx, ly, lw, lh);
        ctx.strokeRect(lx, ly, lw, lh);

        // 红标题条
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(lx + 0.4, ly + 0.4, lw - 0.8, 2.1);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(lx + 1.2, ly + 1.05, 3.0, 0.8);
        ctx.fillRect(lx + 4.8, ly + 1.05, 1.4, 0.8);

        // 4 行说明文字横线
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(lx + 0.9, ly + 3.2, lw - 1.8, 0.7);
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(lx + 0.9, ly + 4.5, lw - 2.4, 0.65);
        ctx.fillStyle = '#334155';
        ctx.fillRect(lx + 3.6, ly + 6.0, lw - 4.4, 0.65);
        ctx.fillRect(lx + 3.6, ly + 7.3, lw - 4.8, 0.65);

        // 小图示方块（左下角暗底火苗/操作示意框）
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(lx + 0.8, ly + 5.8, 2.3, 3.2);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(lx + 1.3, ly + 6.4, 1.3, 1.6);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(lx + 1.6, ly + 6.8, 0.7, 0.9);
    }

    // 4. 瓶顶阀门（黄铜颈环 + 银灰阀体 + 分开的双杠杆提把/压把 + 安全销与铅封小环）
    ctx.fillStyle = '#d97706';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.65;
    ctx.fillRect(-2.3, -19.5, 4.6, 1.7);
    ctx.strokeRect(-2.3, -19.5, 4.6, 1.7);

    const valGrad = ctx.createLinearGradient(-2.0, -22.2, 2.0, -19.5);
    valGrad.addColorStop(0, '#e2e8f0');
    valGrad.addColorStop(0.55, '#94a3b8');
    valGrad.addColorStop(1, '#475569');
    ctx.fillStyle = valGrad;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.65;
    ctx.fillRect(-2.0, -22.2, 4.0, 2.7);
    ctx.strokeRect(-2.0, -22.2, 4.0, 2.7);

    // 下方固定提把
    ctx.fillStyle = '#64748b';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(-1.2 * gaugeSide, -20.8);
    ctx.lineTo(gaugeSide * 4.8, -20.4);
    ctx.lineTo(gaugeSide * 4.8, -19.3);
    ctx.lineTo(-1.2 * gaugeSide, -19.7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 上方张开压把（与提把之间明显分开留缝，顶点达 -24.4）
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(-1.4 * gaugeSide, -22.3);
    ctx.lineTo(gaugeSide * 5.1, -24.4);
    ctx.lineTo(gaugeSide * 5.4, -23.3);
    ctx.lineTo(-0.8 * gaugeSide, -21.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 安全插销 + 黄色拉环 + 红色铅封小环
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(-2.1 * gaugeSide, -21.0);
    ctx.lineTo(gaugeSide * 2.5, -21.0);
    ctx.stroke();

    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.arc(gaugeSide * 3.1, -21.0, 1.25, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(gaugeSide * 2.0, -20.1, 0.65, 0, Math.PI * 2);
    ctx.fill();

    // 5. 黑色弯折喷射软管 + 锥形喇叭喷嘴（从阀门侧口弯出沿瓶身一侧下垂）
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 1.85;
    ctx.beginPath();
    ctx.moveTo(hoseSide * 1.9, -21.0);
    ctx.bezierCurveTo(hoseSide * 7.6, -21.4, hoseSide * 8.1, -12.8, hoseSide * 7.2, -4.6);
    ctx.stroke();

    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.moveTo(hoseSide * 2.1, -21.2);
    ctx.bezierCurveTo(hoseSide * 7.3, -21.4, hoseSide * 7.8, -12.8, hoseSide * 6.9, -4.8);
    ctx.stroke();

    // 软管末端锥形/喇叭喷嘴
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(hoseSide * 6.3 + (hoseSide < 0 ? -1.8 : 0), -5.0, 1.8, 1.4);
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(hoseSide * 6.7, -3.7);
    ctx.lineTo(hoseSide * 7.7, -3.7);
    ctx.lineTo(hoseSide * 9.8, 0.5);
    ctx.lineTo(hoseSide * 6.5, 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(hoseSide * 6.6, 0.6);
    ctx.lineTo(hoseSide * 9.6, 0.4);
    ctx.stroke();

    // 6. 瓶顶压力表静态底盘（Ø4.4px，白表盘 + 绿区 + 红区，动态层画微颤指针）
    {
        const gx = gaugeSide * 3.2;
        const gy = -22.2;
        ctx.fillStyle = '#334155';
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.arc(gx, gy, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.arc(gx, gy, 1.75, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#16a34a';
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.arc(gx, gy, 1.25, -Math.PI * 0.72, -Math.PI * 0.28);
        ctx.stroke();

        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.arc(gx, gy, 1.25, Math.PI * 0.75, Math.PI * 1.25);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(gx, gy, 1.25, -0.35, 0.45);
        ctx.stroke();
    }

    ctx.restore();
}

function drawFireExtinguisherStandaloneDynamic(ctx, cx, cy, angle = 0, time = 0) {
    const RED_SCALE = 1.08;
    const gaugeSide = 1;
    const gx = gaugeSide * 3.2;
    const gy = -22.2;
    const needleAng = -Math.PI * 0.5 + Math.sin(time * 4.2) * 0.14 + Math.cos(time * 7.1) * 0.05;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(RED_SCALE, RED_SCALE);
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + Math.cos(needleAng) * 1.45, gy + Math.sin(needleAng) * 1.45);
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(gx, gy, 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

function getFireExtinguisherStandaloneObstacle(cx, cy, angle = 0) {
    const W = 15, H = 15;
    const halfW = W / 2, halfH = H / 2;
    return {
        type: 'solid',
        cx: cx,
        cy: cy,
        x: +(cx - halfW).toFixed(2),
        y: +(cy - halfH).toFixed(2),
        w: W,
        h: H,
        label: 'WEST DRY POWDER FIRE EXTINGUISHER',
        displayName: 'FIRE EXTINGUISHER ABC-01',
        hideLabel: true,
        draw: (ctx) => {
            const camX = Math.max(0, window.cameraX || 0);
            const camY = Math.max(0, window.cameraY || 0);
            const vw = window.innerWidth || 1920;
            const vh = window.innerHeight || 1080;
            if (cx + 42 < camX || cx - 42 > camX + vw || cy + 42 < camY || cy - 42 > camY + vh) return;

            const cacheKey = '__westFireExtinguisherStandaloneV2_' + cx + '_' + cy + '_' + angle;
            if (!window[cacheKey]) {
                const SS = 2;
                const cw = 52, ch = 68;
                const off = document.createElement('canvas');
                off.width = cw * SS;
                off.height = ch * SS;
                const octx = off.getContext('2d');
                octx.save();
                octx.scale(SS, SS);
                octx.translate(cw / 2 - cx, ch / 2 - cy);
                drawFireExtinguisherStandalone(octx, cx, cy, angle);
                octx.restore();
                const baked = document.createElement('canvas');
                baked.width = cw;
                baked.height = ch;
                const bctx = baked.getContext('2d');
                bctx.imageSmoothingEnabled = true;
                bctx.imageSmoothingQuality = 'high';
                bctx.drawImage(off, 0, 0, cw, ch);
                window[cacheKey] = { canvas: baked, w: cw, h: ch };
            }
            const c = window[cacheKey];
            const time = Date.now() * 0.001;
            ctx.save();
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(c.canvas, cx - c.w / 2, cy - c.h / 2, c.w, c.h);
            drawFireExtinguisherStandaloneDynamic(ctx, cx, cy, angle, time);
            ctx.restore();
        }
    };
}

// =========================================================================
// Level 8 · 西侧三角房 · 独立绿色洁净气体/CO2灭火器（3/4 斜角竖立）
// 总高 30.4px（y: -26.0 .. +4.4），瓶身 11.5×23.0px（比红细 1.5px），总宽 17.5px
// 5 处结构差异：1) 深绿瓶身+双高光+开槽底座+方肩；2) 短直管+6.6px宽喇叭喷筒朝外；
// 3) 白底绿条标签+右侧图示框+警示底边；4) 压力表换到另一侧+深蓝表盘；5) 单环提把+拇指压把+前垂安全销
// =========================================================================
function drawGreenFireExtinguisherStandalone(ctx, cx, cy, angle = 0) {
    const fx = Math.cos(angle || 0);
    const frontShift = fx * 1.4;
    const hornSide = 1;
    const gaugeSide = -1;

    ctx.save();
    ctx.translate(cx, cy);

    // 1. 地面投影 + 带切槽金属底座圈 (Ø11.8px @ y = +2.0, 底缘 +4.4)
    ctx.fillStyle = 'rgba(2, 10, 8, 0.50)';
    ctx.beginPath();
    ctx.ellipse(0.9, 2.5, 7.6, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();

    const footGrad = ctx.createLinearGradient(-5.9, 0, 5.9, 0);
    footGrad.addColorStop(0, '#0f172a');
    footGrad.addColorStop(0.35, '#475569');
    footGrad.addColorStop(0.7, '#334155');
    footGrad.addColorStop(1, '#090d16');
    ctx.fillStyle = footGrad;
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.ellipse(0, 2.0, 5.9, 2.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 底座前缘两处防滑切槽（区别于红色的光面橡胶底圈）
    ctx.fillStyle = '#052e16';
    ctx.fillRect(-3.6, 2.7, 1.4, 0.95);
    ctx.fillRect(2.2, 2.7, 1.4, 0.95);

    // 2. 深绿洁净气体钢瓶主体（宽 11.5px x: -5.75..+5.75，高 23.0px y: -19.2..+3.8，平肩略细长）
    const greenGrad = ctx.createLinearGradient(-5.75, 0, 5.75, 0);
    greenGrad.addColorStop(0, '#052e16');
    greenGrad.addColorStop(0.24, '#15803d');
    greenGrad.addColorStop(0.50, '#22c55e');
    greenGrad.addColorStop(0.76, '#16a34a');
    greenGrad.addColorStop(1, '#064e3b');

    ctx.fillStyle = greenGrad;
    ctx.strokeStyle = '#052e16';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(-5.75, 1.4);
    ctx.lineTo(-5.75, -15.6);
    ctx.lineTo(-4.1, -18.5);
    ctx.lineTo(-2.1, -19.2);
    ctx.lineTo(2.1, -19.2);
    ctx.lineTo(4.1, -18.5);
    ctx.lineTo(5.75, -15.6);
    ctx.lineTo(5.75, 1.4);
    ctx.ellipse(0, 1.4, 5.75, 2.3, 0, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 异位双条纵向高光（中左细高光 + 右缘窄反光，区别于红的左侧宽单条）
    ctx.fillStyle = 'rgba(220, 252, 231, 0.42)';
    ctx.fillRect(-2.1, -16.2, 0.9, 17.0);
    ctx.fillStyle = 'rgba(187, 247, 208, 0.28)';
    ctx.fillRect(3.3, -15.8, 0.65, 16.4);

    // 瓶肩折角受光亮线
    ctx.strokeStyle = 'rgba(187, 247, 208, 0.55)';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(-5.2, -15.6);
    ctx.lineTo(-3.9, -18.1);
    ctx.lineTo(-1.8, -18.7);
    ctx.stroke();

    // 3. 瓶身正面绿标说明牌（7.2x10.6px：白底 + 绿标题条 + 右侧图示框 + 左侧 3 行文 + 底部警示带）
    {
        const lw = 7.2, lh = 10.6;
        const lx = frontShift - lw / 2;
        const ly = -14.2;
        ctx.fillStyle = '#f8fafc';
        ctx.strokeStyle = '#14532d';
        ctx.lineWidth = 0.45;
        ctx.fillRect(lx, ly, lw, lh);
        ctx.strokeRect(lx, ly, lw, lh);

        // 绿标题条 + 双白徽标块
        ctx.fillStyle = '#15803d';
        ctx.fillRect(lx + 0.4, ly + 0.4, lw - 0.8, 2.0);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(lx + 0.9, ly + 1.0, 1.6, 0.8);
        ctx.fillRect(lx + 3.0, ly + 1.0, 3.0, 0.8);

        // 上段两行通栏文字线 + 分隔细线
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(lx + 0.8, ly + 3.0, lw - 1.6, 0.65);
        ctx.fillStyle = '#15803d';
        ctx.fillRect(lx + 0.8, ly + 4.1, lw - 2.2, 0.6);

        // 左侧三行短文字（与右侧图示框并列）
        ctx.fillStyle = '#334155';
        ctx.fillRect(lx + 0.8, ly + 5.3, 2.6, 0.6);
        ctx.fillRect(lx + 0.8, ly + 6.4, 2.2, 0.6);
        ctx.fillRect(lx + 0.8, ly + 7.5, 2.5, 0.6);

        // 右侧小图示方块（深蓝底 + 冰蓝CO2/电气标识，位置在右不在左）
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(lx + 3.9, ly + 5.0, 2.5, 3.3);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(lx + 4.5, ly + 5.6, 1.3, 1.3);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(lx + 4.8, ly + 7.1, 0.7, 0.8);

        // 底部绿黄警示边条
        ctx.fillStyle = '#16a34a';
        ctx.fillRect(lx + 0.4, ly + 9.0, lw - 0.8, 1.1);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(lx + 0.8, ly + 9.25, 2.0, 0.6);
    }

    // 4. 阀门系统（不锈钢六角颈环 + 单拱形环提把 + 侧向拇指压把 + 前垂安全销）
    // 银色六角颈螺母
    ctx.fillStyle = '#94a3b8';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.65;
    ctx.fillRect(-2.1, -20.6, 4.2, 1.4);
    ctx.strokeRect(-2.1, -20.6, 4.2, 1.4);

    // 暗铬阀体
    const vGrad = ctx.createLinearGradient(-1.8, -23.4, 1.8, -20.6);
    vGrad.addColorStop(0, '#cbd5e1');
    vGrad.addColorStop(0.5, '#64748b');
    vGrad.addColorStop(1, '#334155');
    ctx.fillStyle = vGrad;
    ctx.fillRect(-1.8, -23.4, 3.6, 2.8);
    ctx.strokeRect(-1.8, -23.4, 3.6, 2.8);

    // 单拱形环提把（顶弧达 -26.0，与红的上下双杆完全不同）
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-1.3, -23.4);
    ctx.lineTo(-1.5, -25.4);
    ctx.quadraticCurveTo(0, -26.2, 1.5, -25.4);
    ctx.lineTo(1.3, -23.4);
    ctx.stroke();

    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.moveTo(-1.3, -23.4);
    ctx.lineTo(-1.5, -25.4);
    ctx.quadraticCurveTo(0, -26.2, 1.5, -25.4);
    ctx.lineTo(1.3, -23.4);
    ctx.stroke();

    // 喷筒侧紧凑拇指压把（单侧斜向上翘的短拨片）
    ctx.fillStyle = '#475569';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(hornSide * 0.6, -23.2);
    ctx.lineTo(hornSide * 4.2, -24.8);
    ctx.lineTo(hornSide * 4.5, -23.7);
    ctx.lineTo(hornSide * 1.4, -22.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 前垂式安全销 + 绿色铅封（插于阀体前下方，黄色拉环向下垂，区别于红的水平侧插）
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.arc(-0.4, -19.8, 1.15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(0.9, -20.1, 0.6, 0, Math.PI * 2);
    ctx.fill();

    // 5. 短直硬管 + 宽喇叭口扩散喷筒（口径 6.6px，扩散口朝外）
    {
        const stemX0 = hornSide * 1.8;
        const stemY0 = -21.8;
        const elbowX = hornSide * 5.1;
        const elbowY = -20.5;
        const mouthX = hornSide * 11.4;
        const mouthY = -12.6;

        // 银色短直硬管
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2.1;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(stemX0, stemY0);
        ctx.lineTo(elbowX, elbowY);
        ctx.stroke();

        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(stemX0, stemY0);
        ctx.lineTo(elbowX, elbowY);
        ctx.stroke();

        // 旋转接头套环
        ctx.fillStyle = '#d97706';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        ctx.arc(elbowX, elbowY, 1.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 宽喇叭口黑色 CO2 喷筒（由接头斜向外下方张开，末端外口径 6.6px）
        const dirX = mouthX - elbowX;
        const dirY = mouthY - elbowY;
        const len = Math.hypot(dirX, dirY);
        const nx = -dirY / len;
        const ny = dirX / len;

        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(elbowX + nx * 1.0, elbowY + ny * 1.0);
        ctx.lineTo(mouthX + nx * 3.3, mouthY + ny * 3.3);
        ctx.lineTo(mouthX - nx * 3.3, mouthY - ny * 3.3);
        ctx.lineTo(elbowX - nx * 1.0, elbowY - ny * 1.0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 喷筒加强筋高光线
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        ctx.moveTo(elbowX + nx * 0.4, elbowY + ny * 0.4);
        ctx.lineTo(mouthX + nx * 1.8, mouthY + ny * 1.8);
        ctx.stroke();

        // 朝外的喇叭口深腔椭圆（口径 6.6px）
        ctx.fillStyle = '#020617';
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        ctx.ellipse(mouthX, mouthY, 1.4, 3.3, Math.atan2(dirY, dirX), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    }

    // 6. 瓶顶另一侧压力表静态底盘（Ø4.4px，换到与红相反的一侧 + 深蓝表盘配色）
    {
        const gx = gaugeSide * 3.3;
        const gy = -23.4;
        ctx.fillStyle = '#475569';
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.arc(gx, gy, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 深蓝黑工业表盘（区别于红的白色表盘）
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(gx, gy, 1.75, 0, Math.PI * 2);
        ctx.fill();

        // 冰蓝充压区 + 绿色正常区 + 琥珀警戒区
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.arc(gx, gy, 1.25, Math.PI * 0.8, Math.PI * 1.3);
        ctx.stroke();

        ctx.strokeStyle = '#22c55e';
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.arc(gx, gy, 1.25, -Math.PI * 0.68, -Math.PI * 0.22);
        ctx.stroke();

        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.arc(gx, gy, 1.25, -0.2, 0.55);
        ctx.stroke();
    }

    ctx.restore();
}

function drawGreenFireExtinguisherStandaloneDynamic(ctx, cx, cy, angle = 0, time = 0) {
    const gaugeSide = -1;
    const gx = cx + gaugeSide * 3.3;
    const gy = cy - 23.4;
    const needleAng = -Math.PI * 0.45 + Math.sin(time * 3.7 + 1.9) * 0.15 + Math.cos(time * 6.4) * 0.05;

    ctx.save();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + Math.cos(needleAng) * 1.45, gy + Math.sin(needleAng) * 1.45);
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(gx, gy, 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

function getGreenFireExtinguisherStandaloneObstacle(cx, cy, angle = 0) {
    const W = 14, H = 14;
    const halfW = W / 2, halfH = H / 2;
    return {
        type: 'solid',
        cx: cx,
        cy: cy,
        x: +(cx - halfW).toFixed(2),
        y: +(cy - halfH).toFixed(2),
        w: W,
        h: H,
        label: 'WEST CLEAN AGENT FIRE EXTINGUISHER',
        displayName: 'FIRE EXTINGUISHER CO2-02',
        hideLabel: true,
        draw: (ctx) => {
            const camX = Math.max(0, window.cameraX || 0);
            const camY = Math.max(0, window.cameraY || 0);
            const vw = window.innerWidth || 1920;
            const vh = window.innerHeight || 1080;
            if (cx + 42 < camX || cx - 42 > camX + vw || cy + 42 < camY || cy - 42 > camY + vh) return;

            const cacheKey = '__westGreenFireExtinguisherStandaloneV1_' + cx + '_' + cy + '_' + angle;
            if (!window[cacheKey]) {
                const SS = 2;
                const cw = 52, ch = 68;
                const off = document.createElement('canvas');
                off.width = cw * SS;
                off.height = ch * SS;
                const octx = off.getContext('2d');
                octx.save();
                octx.scale(SS, SS);
                octx.translate(cw / 2 - cx, ch / 2 - cy);
                drawGreenFireExtinguisherStandalone(octx, cx, cy, angle);
                octx.restore();
                const baked = document.createElement('canvas');
                baked.width = cw;
                baked.height = ch;
                const bctx = baked.getContext('2d');
                bctx.imageSmoothingEnabled = true;
                bctx.imageSmoothingQuality = 'high';
                bctx.drawImage(off, 0, 0, cw, ch);
                window[cacheKey] = { canvas: baked, w: cw, h: ch };
            }
            const c = window[cacheKey];
            const time = Date.now() * 0.001;
            ctx.save();
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(c.canvas, cx - c.w / 2, cy - c.h / 2, c.w, c.h);
            drawGreenFireExtinguisherStandaloneDynamic(ctx, cx, cy, angle, time);
            ctx.restore();
        }
    };
}

// =========================================================================
// Level 8 · 西侧三角房 · 双联装灭火器组（红左绿右 + 共用托底底座 + 瓶身固定卡箍）
// 支持 trayAngle 让底座托架贴合斜墙/斜通道角度摆放，同时两只瓶身始终竖直立在画面上并按 Y 前后遮挡排序
// 静态层 2x 离屏烘焙 + 每帧 1:1 平铺；动态层画两只压力表指针独立微颤
// =========================================================================
function getPairBottleOffsets(trayAngle = 0) {
    const absSin = Math.abs(Math.sin(trayAngle || 0));
    const halfSep = absSin > 0.85 ? 10.6 : 9.6;
    const cosT = Math.cos(trayAngle || 0);
    const sinT = Math.sin(trayAngle || 0);
    return {
        halfSep,
        rx: -halfSep * cosT,
        ry: -halfSep * sinT,
        gx: halfSep * cosT,
        gy: halfSep * sinT
    };
}

function drawFireExtinguisherPairStandalone(ctx, cx, cy, angle = 0, trayAngle = 0) {
    const { rx, ry, gx, gy } = getPairBottleOffsets(trayAngle);
    const trayW = Math.abs(Math.sin(trayAngle || 0)) > 0.85 ? 42.0 : 40.0;
    const trayD = 16.6;

    // 1. 地面投影 + 共用金属托底托架（随 trayAngle 倾斜贴合附近墙/道具方向，仅托底无背板柜体）
    ctx.save();
    ctx.translate(cx, cy);
    if (trayAngle) ctx.rotate(trayAngle);

    // 组地面投影
    ctx.fillStyle = 'rgba(2, 10, 8, 0.50)';
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(-trayW / 2 + 0.5, -9.6, trayW + 1.0, trayD, 3.6) : ctx.rect(-trayW / 2 + 0.5, -9.6, trayW + 1.0, trayD);
    ctx.fill();

    // 托底钢架外框
    const trayGrad = ctx.createLinearGradient(-trayW / 2, -11.4, trayW / 2, 5.2);
    trayGrad.addColorStop(0, '#475569');
    trayGrad.addColorStop(0.5, '#334155');
    trayGrad.addColorStop(1, '#1e293b');
    ctx.fillStyle = trayGrad;
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(-trayW / 2, -11.4, trayW, trayD, 2.8) : ctx.rect(-trayW / 2, -11.4, trayW, trayD);
    ctx.fill();
    ctx.stroke();

    // 托架内凹承托槽底板
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(-trayW / 2 + 1.8, -9.6, trayW - 3.6, 12.6, 1.8) : ctx.rect(-trayW / 2 + 1.8, -9.6, trayW - 3.6, 12.6);
    ctx.fill();
    ctx.stroke();

    // 前缘斜切亮边 + 四角锚固螺栓
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(-trayW / 2 + 1.5, 4.4);
    ctx.lineTo(trayW / 2 - 1.5, 4.4);
    ctx.stroke();

    [[-trayW / 2 + 1.8, -9.8], [trayW / 2 - 1.8, -9.8], [-trayW / 2 + 1.8, 3.6], [trayW / 2 - 1.8, 3.6]].forEach(([bx, by]) => {
        ctx.fillStyle = '#94a3b8';
        ctx.beginPath();
        ctx.arc(bx, by, 0.75, 0, Math.PI * 2);
        ctx.fill();
    });

    // 两个橡胶减震圆槽座 + 后侧短支撑立耳
    const sepX = Math.abs(Math.sin(trayAngle || 0)) > 0.85 ? 10.6 : 9.6;
    [
        { ox: -sepX, rSeat: 6.7 },
        { ox: sepX, rSeat: 6.0 }
    ].forEach(({ ox, rSeat }) => {
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.ellipse(ox, -2.6, rSeat, 3.1, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    });
    ctx.restore();

    // 2. 按 Y 从后到前绘制两只竖直灭火器及各自卡箍（保证斜放时后方瓶身不压前景瓶身）
    const bottles = [
        { kind: 'red', ox: rx, oy: ry, halfW: 6.55 },
        { kind: 'green', ox: gx, oy: gy, halfW: 5.85 }
    ].sort((a, b) => a.oy - b.oy);

    bottles.forEach((b) => {
        // 瓶后侧短立耳（位于瓶后上方 -3.2）
        ctx.save();
        ctx.translate(cx + b.ox, cy + b.oy);
        ctx.fillStyle = '#475569';
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 0.55;
        ctx.fillRect(-1.6, -3.2, 3.2, 3.4);
        ctx.strokeRect(-1.6, -3.2, 3.2, 3.4);
        ctx.restore();

        if (b.kind === 'red') {
            drawFireExtinguisherStandalone(ctx, cx + b.ox, cy + b.oy, angle);
        } else {
            drawGreenFireExtinguisherStandalone(ctx, cx + b.ox, cy + b.oy, angle);
        }

        // 每只瓶身前侧固定卡箍（位于标签下方，不遮挡标签与喷管）
        ctx.save();
        ctx.translate(cx + b.ox, cy + b.oy);
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 2.3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-b.halfW, -1.6);
        ctx.quadraticCurveTo(0, -0.3, b.halfW, -1.6);
        ctx.stroke();

        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(-b.halfW, -1.6);
        ctx.quadraticCurveTo(0, -0.3, b.halfW, -1.6);
        ctx.stroke();

        ctx.fillStyle = '#94a3b8';
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 0.55;
        ctx.fillRect(-1.4, -1.9, 2.8, 1.85);
        ctx.strokeRect(-1.4, -1.9, 2.8, 1.85);

        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(-0.55, -1.45, 1.1, 0.95);
        ctx.restore();
    });
}

function drawFireExtinguisherPairStandaloneDynamic(ctx, cx, cy, angle = 0, time = 0, trayAngle = 0) {
    const { rx, ry, gx, gy } = getPairBottleOffsets(trayAngle);
    drawFireExtinguisherStandaloneDynamic(ctx, cx + rx, cy + ry, angle, time);
    drawGreenFireExtinguisherStandaloneDynamic(ctx, cx + gx, cy + gy, angle, time);
}

function getFireExtinguisherPairStandaloneObstacle(cx, cy, angle = 0, trayAngle = 0) {
    const W = Math.abs(Math.sin(trayAngle || 0)) > 0.85 ? 42 : 40;
    const H = 18;
    const halfW = W / 2, halfH = H / 2;
    const cosA = Math.cos(trayAngle || 0);
    const sinA = Math.sin(trayAngle || 0);
    const worldPts = trayAngle ? [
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
        label: 'WEST TWIN FIRE EXTINGUISHER STATION',
        displayName: 'TWIN EXTINGUISHERS ABC/CO2',
        hideLabel: true,
        draw: (ctx) => {
            const camX = Math.max(0, window.cameraX || 0);
            const camY = Math.max(0, window.cameraY || 0);
            const vw = window.innerWidth || 1920;
            const vh = window.innerHeight || 1080;
            if (cx + 60 < camX || cx - 60 > camX + vw || cy + 60 < camY || cy - 60 > camY + vh) return;

            const cacheKey = '__westFireExtinguisherPairStandaloneV3_' + cx + '_' + cy + '_' + angle + '_' + trayAngle;
            if (!window[cacheKey]) {
                const SS = 2;
                const cw = 96, ch = 96;
                const off = document.createElement('canvas');
                off.width = cw * SS;
                off.height = ch * SS;
                const octx = off.getContext('2d');
                octx.save();
                octx.scale(SS, SS);
                octx.translate(cw / 2 - cx, ch / 2 - cy);
                drawFireExtinguisherPairStandalone(octx, cx, cy, angle, trayAngle);
                octx.restore();
                const baked = document.createElement('canvas');
                baked.width = cw;
                baked.height = ch;
                const bctx = baked.getContext('2d');
                bctx.imageSmoothingEnabled = true;
                bctx.imageSmoothingQuality = 'high';
                bctx.drawImage(off, 0, 0, cw, ch);
                window[cacheKey] = { canvas: baked, w: cw, h: ch };
            }
            const c = window[cacheKey];
            const time = Date.now() * 0.001;
            ctx.save();
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(c.canvas, cx - c.w / 2, cy - c.h / 2, c.w, c.h);
            drawFireExtinguisherPairStandaloneDynamic(ctx, cx, cy, angle, time, trayAngle);
            ctx.restore();
        }
    };
    if (worldPts) {
        obs.points = worldPts;
    } else {
        obs.x = +(cx - halfW).toFixed(2);
        obs.y = +(cy - halfH).toFixed(2);
        obs.w = W;
        obs.h = H;
    }
    return obs;
}

// =========================================================================
// Level 8 · 西侧三角房 · 独立洗眼器（3/4 斜角竖立，整体缩小至 0.88x，只改尺寸不改画法）
// 总高 29.9px，盆宽 20.2px × 深 13.2px，立柱 Ø4.8px × 高 16.7px，底座 Ø12.3px，21x16 solid
// 立柱与盆体始终竖直立在画面上；angle 仅控制正面朝向，不转横
// 静态层 2x 离屏烘焙 + 每帧 1:1 平铺；动态层：喷头每 3 秒滴一滴水入盆激起涟漪
// =========================================================================
function drawEyewashStationStandalone(ctx, cx, cy, angle = 0, flipY = false) {
    const EW_SCALE = 0.88;
    const fx = Math.cos(angle || 0);
    const fy = Math.sin(angle || 0);
    const isNorthFacing = fy < -0.25;
    const frontShift = fx * 1.4;
    const handleSide = fx >= 0 ? 1 : -1;
    const pipeSide = -handleSide;

    const drawSupplyPipe = () => {
        const px = pipeSide * (isNorthFacing ? 4.4 : 5.2);
        const pyTop = isNorthFacing ? -5.0 : -6.5;
        const pyBot = isNorthFacing ? 3.2 : 2.2;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(px, pyBot);
        ctx.lineTo(px, pyTop + 2.0);
        ctx.quadraticCurveTo(px, pyTop, pipeSide * 1.6, pyTop);
        ctx.stroke();

        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(px, pyBot);
        ctx.lineTo(px, pyTop + 2.0);
        ctx.quadraticCurveTo(px, pyTop, pipeSide * 1.6, pyTop);
        ctx.stroke();

        // 绿色供水管色环
        ctx.strokeStyle = '#16a34a';
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        ctx.moveTo(px, pyBot - 2.6);
        ctx.lineTo(px, pyBot - 5.0);
        ctx.stroke();

        // 阀门红手轮
        const wx = px + pipeSide * 1.5;
        const wy = pyTop;
        ctx.fillStyle = '#dc2626';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.arc(wx, wy, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#fecaca';
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        ctx.moveTo(wx - 1.5, wy); ctx.lineTo(wx + 1.5, wy);
        ctx.moveTo(wx, wy - 1.5); ctx.lineTo(wx, wy + 1.5);
        ctx.stroke();
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(wx, wy, 0.75, 0, Math.PI * 2);
        ctx.fill();
    };

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(EW_SCALE, flipY ? -EW_SCALE : EW_SCALE);

    // 1. 地面投影 + 圆形底座 Ø14px（带 4 颗法兰螺栓，底缘 +7.8）
    ctx.fillStyle = 'rgba(2, 10, 8, 0.50)';
    ctx.beginPath();
    ctx.ellipse(1.0, 4.4, 10.6, 5.4, 0, 0, Math.PI * 2);
    ctx.fill();

    const flangeGrad = ctx.createLinearGradient(-7.0, 0, 7.0, 0);
    flangeGrad.addColorStop(0, '#475569');
    flangeGrad.addColorStop(0.35, '#e2e8f0');
    flangeGrad.addColorStop(0.7, '#94a3b8');
    flangeGrad.addColorStop(1, '#334155');
    ctx.fillStyle = flangeGrad;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.ellipse(0, 4.0, 7.0, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 4 颗底座法兰固定螺栓
    [[-4.7, 3.8], [4.7, 3.8], [-2.2, 6.0], [2.2, 6.0]].forEach(([bx, by]) => {
        ctx.fillStyle = '#f8fafc';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 0.45;
        ctx.beginPath();
        ctx.arc(bx, by, 0.75, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    });

    // 底座焊环
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.ellipse(0, 3.6, 3.6, 1.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 2. 朝南/东/西时进水管在立柱后侧；朝北时进水管转到立柱南侧前景
    if (!isNorthFacing) drawSupplyPipe();

    // 3. 竖直不锈钢立柱（Ø5.5px x: -2.75..+2.75，高 19.0px y: -15.0..+4.0）
    {
        const colGrad = ctx.createLinearGradient(-2.75, 0, 2.75, 0);
        colGrad.addColorStop(0, '#334155');
        colGrad.addColorStop(0.32, '#f1f5f9');
        colGrad.addColorStop(0.65, '#94a3b8');
        colGrad.addColorStop(1, '#1e293b');
        ctx.fillStyle = colGrad;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 0.8;
        ctx.fillRect(-2.75, -15.0, 5.5, 19.0);
        ctx.strokeRect(-2.75, -15.0, 5.5, 19.0);

        // 中段管接箍
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(-3.1, -1.6, 6.2, 1.5);
        ctx.strokeRect(-3.1, -1.6, 6.2, 1.5);
    }

    // 4. 立柱标识牌：朝南/前时绿底白十字居正面；朝北时标识牌在远侧仅留侧缘露于房间侧，南侧前景露进水管与手轮
    if (!isNorthFacing) {
        const sw = 8.0, sh = 6.0;
        const sx = frontShift * 0.7 - sw / 2;
        const sy = -10.2;
        ctx.fillStyle = 'rgba(2, 6, 12, 0.45)';
        ctx.fillRect(sx + 0.6, sy + 0.6, sw, sh);

        ctx.fillStyle = '#16a34a';
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 0.55;
        ctx.fillRect(sx, sy, sw, sh);
        ctx.strokeRect(sx, sy, sw, sh);

        const cxSign = sx + sw / 2;
        const cySign = sy + sh / 2;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cxSign - 0.75, cySign - 2.1, 1.5, 4.2);
        ctx.fillRect(cxSign - 2.1, cySign - 0.75, 4.2, 1.5);
    } else {
        // 朝北时绿牌在背面，仅在房间侧立柱边缘透出窄边
        const edgeX = handleSide > 0 ? 2.2 : -4.2;
        ctx.fillStyle = '#15803d';
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 0.45;
        ctx.fillRect(edgeX, -10.2, 2.0, 5.6);
        ctx.strokeRect(edgeX, -10.2, 2.0, 5.6);
        drawSupplyPipe();
    }

    // 5. 一侧红色推压按压柄（随 fx, fy 向房间方向斜伸：朝南斜下、朝北斜上）
    {
        const vx = handleSide * 2.8;
        const vy = -14.2;
        const vyTip = vy + fy * 2.6;
        ctx.fillStyle = '#d97706';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 0.65;
        ctx.fillRect(handleSide > 0 ? vx : vx - 2.6, vy - 1.4, 2.6, 2.8);
        ctx.strokeRect(handleSide > 0 ? vx : vx - 2.6, vy - 1.4, 2.6, 2.8);

        const armEnd = handleSide * 11.0;
        ctx.fillStyle = '#ef4444';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        ctx.moveTo(handleSide * 4.8, vy - 0.9);
        ctx.lineTo(armEnd, vyTip - 2.1);
        ctx.lineTo(armEnd + handleSide * 2.5, vyTip - 2.1);
        ctx.lineTo(armEnd + handleSide * 2.5, vyTip + 2.1);
        ctx.lineTo(armEnd, vyTip + 2.1);
        ctx.lineTo(handleSide * 4.8, vy + 0.9);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
        ctx.fillRect(handleSide > 0 ? armEnd + 0.6 : armEnd - 1.7, vyTip - 1.2, 1.1, 2.4);
    }

    // 6. 3/4 斜角洗眼盆（盆口椭圆 23x15px，缩放后 20.2x13.2px，盆沿加厚+高光，同心内腔+淡蓝水面）
    const bellyGrad = ctx.createLinearGradient(-11.5, -17.5, 11.5, -11.0);
    bellyGrad.addColorStop(0, '#475569');
    bellyGrad.addColorStop(0.45, '#94a3b8');
    bellyGrad.addColorStop(1, '#1e293b');
    ctx.fillStyle = bellyGrad;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(-11.3, -17.3);
    ctx.quadraticCurveTo(-9.5, -10.8, 0, -10.5);
    ctx.quadraticCurveTo(9.5, -10.8, 11.3, -17.3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const rimGrad = ctx.createLinearGradient(-11.5, -25.0, 11.5, -10.0);
    rimGrad.addColorStop(0, '#f8fafc');
    rimGrad.addColorStop(0.5, '#cbd5e1');
    rimGrad.addColorStop(1, '#64748b');
    ctx.fillStyle = rimGrad;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.ellipse(0, -17.5, 11.5, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 受光高亮随朝向放在正面盆沿
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.70)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    if (isNorthFacing) {
        ctx.ellipse(0, -17.3, 10.6, 6.8, 0, Math.PI * 0.12, Math.PI * 0.88);
    } else {
        ctx.ellipse(0, -17.7, 10.6, 6.8, 0, Math.PI * 1.1, Math.PI * 1.9);
    }
    ctx.stroke();

    const innerGrad = ctx.createRadialGradient(-2.0, -19.0, 1.5, 0, -17.2, 9.6);
    innerGrad.addColorStop(0, '#334155');
    innerGrad.addColorStop(0.6, '#64748b');
    innerGrad.addColorStop(1, '#cbd5e1');
    ctx.fillStyle = innerGrad;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.ellipse(0, -17.2, 9.5, 5.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const waterGrad = ctx.createRadialGradient(-1.5, -17.4, 1.0, 0, -16.6, 7.2);
    waterGrad.addColorStop(0, '#e0f2fe');
    waterGrad.addColorStop(0.55, '#7dd3fc');
    waterGrad.addColorStop(1, '#0284c7');
    ctx.fillStyle = waterGrad;
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.75)';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.ellipse(0, -16.5, 7.2, 3.9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0c4a6e';
    ctx.beginPath();
    ctx.ellipse(0, -16.3, 1.3, 0.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // 7. 盆内对称双喷头（随 fx, fy 朝房间中心倾斜：朝南前倾、朝北向北上倾 + 翻开状防尘盖）
    const barShiftX = -fx * 0.6;
    const barShiftY = -fy * 1.1;
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-4.8 + barShiftX, -18.0 + barShiftY);
    ctx.lineTo(4.8 + barShiftX, -18.0 + barShiftY);
    ctx.stroke();

    [-1, 1].forEach((side) => {
        const baseX = side * 4.7 + barShiftX;
        const baseY = -18.0 + barShiftY;
        const tipX = side * 3.2 + fx * 1.1;
        const tipY = -22.0 + fy * 0.9;

        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(baseX, baseY);
        ctx.lineTo(tipX, tipY);
        ctx.stroke();
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(baseX, baseY);
        ctx.lineTo(tipX, tipY);
        ctx.stroke();

        // 翻开状黄色防尘盖（朝背面翻开）
        const capDirY = isNorthFacing ? 1.8 : -2.2;
        ctx.save();
        ctx.translate(tipX + side * 2.0, tipY + capDirY);
        ctx.rotate(side * (isNorthFacing ? -0.55 : 0.62));
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        ctx.ellipse(0, 0, 1.7, 1.1, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        ctx.moveTo(tipX + side * 0.9, tipY + (isNorthFacing ? 0.5 : -0.5));
        ctx.lineTo(tipX + side * 1.7, tipY + (isNorthFacing ? 1.5 : -1.8));
        ctx.stroke();

        // 喷嘴小圆（绿/黄起泡头 + 中心出水微孔）
        ctx.fillStyle = '#16a34a';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.arc(tipX, tipY, 1.75, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(tipX, tipY, 1.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(tipX, tipY, 0.45, 0, Math.PI * 2);
        ctx.fill();
    });

    ctx.restore();
}

// 洗眼器动态（选择方案：喷头每 3 秒滴一滴水入盆激起涟漪，等比 0.88x 缩放）
function drawEyewashStationStandaloneDynamic(ctx, cx, cy, angle = 0, time = 0, flipY = false) {
    const EW_SCALE = 0.88;
    const fx = Math.cos(angle || 0);
    const fy = Math.sin(angle || 0);
    const dropPeriod = 3.0;
    const dp = (time % dropPeriod) / dropPeriod;
    const nozzleX = 3.2 + fx * 1.1;
    const nozzleY = -22.0 + fy * 0.9;
    const waterX = 2.7 + fx * 0.8;
    const waterY = -16.4 + fy * 0.6;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(EW_SCALE, flipY ? -EW_SCALE : EW_SCALE);
    if (dp < 0.22) {
        const r = 0.45 + (dp / 0.22) * 0.65;
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.arc(nozzleX, nozzleY + 1.1, r, 0, Math.PI * 2);
        ctx.fill();
    } else if (dp < 0.38) {
        const f = (dp - 0.22) / 0.16;
        const dy = nozzleY + 1.1 + f * (waterY - (nozzleY + 1.1));
        ctx.fillStyle = '#bae6fd';
        ctx.beginPath();
        ctx.ellipse(waterX, dy, 0.7, 1.15, 0, 0, Math.PI * 2);
        ctx.fill();
    } else if (dp < 0.92) {
        const sp = (dp - 0.38) / 0.54;
        const alpha = (1 - sp) * 0.85;
        ctx.strokeStyle = `rgba(224, 242, 254, ${alpha.toFixed(2)})`;
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.ellipse(waterX, waterY, 1.0 + sp * 4.4, 0.6 + sp * 2.4, 0, 0, Math.PI * 2);
        ctx.stroke();
        if (sp > 0.28) {
            const sp2 = (sp - 0.28) / 0.72;
            ctx.strokeStyle = `rgba(125, 211, 252, ${((1 - sp2) * 0.6).toFixed(2)})`;
            ctx.lineWidth = 0.55;
            ctx.beginPath();
            ctx.ellipse(waterX, waterY, 0.8 + sp2 * 3.0, 0.5 + sp2 * 1.6, 0, 0, Math.PI * 2);
            ctx.stroke();
        }
    }
    ctx.restore();
}

// =========================================================================
// Level 8 · 西侧三角房（实验室）常驻电压不稳动态暗色罩子（5大区单区单事件版）
// 分区：5 个大区（1区 x<400, 2区 400<=x<600, 3区 600<=x<850, 4区 850<=x<1050, 5区 x>=1050）
// 边界：四条沿 50px 砖缝走的折线（y 每 100px 一段，k=floor((y-450)/100)，x 偏移 ((k*5+phase)%3-1)*50）
// 闪烁：无状态纯墙钟驱动，固定 3.94 秒周期 = 0.94 秒事件 + 3.00 秒安静；每次只闪 zoneForEvent(n) 选中的 1 个区；
//      事件内先 3 次微幅闪（0.86–0.88，下降段 >= 0.12s 防低帧丢峰），再 1 次深闪（0.62，停 0.08s，0.18s 回升）；
//      其余 4 个区及安静期亮度均为 1.0，不画遮罩；视口裁剪仅跳过绘制，不碰任何状态。
// =========================================================================
const _l8LabZones = (function() {
    function getBoundaryX(base, phase, k) {
        const off = (((k * 5 + phase) % 3) - 1) * 50;
        return base + off;
    }

    const bounds = [
        { base: 400, phase: 1 },  // B1
        { base: 600, phase: 3 },  // B2
        { base: 850, phase: 2 },  // B3
        { base: 1050, phase: 0 }  // B4
    ];

    const delays = [0.0, 0.4, 0.8, 0.4, 0.0];

    const zones = [];
    for (let i = 0; i < 5; i++) {
        const leftB = i === 0 ? null : bounds[i - 1];
        const rightB = i === 4 ? null : bounds[i];
        const pts = [];

        // 沿左边界向下走（k 从 0 到 15）
        for (let k = 0; k <= 15; k++) {
            const yTop = 450 + k * 100;
            const yBottom = yTop + 100;
            const x = leftB ? getBoundaryX(leftB.base, leftB.phase, k) : 100;
            pts.push({ x: x, y: yTop });
            pts.push({ x: x, y: yBottom });
        }

        // 沿右边界向上走（k 从 15 到 0）
        for (let k = 15; k >= 0; k--) {
            const yTop = 450 + k * 100;
            const yBottom = yTop + 100;
            const x = rightB ? getBoundaryX(rightB.base, rightB.phase, k) : 1350;
            pts.push({ x: x, y: yBottom });
            pts.push({ x: x, y: yTop });
        }

        zones.push({
            id: i + 1,
            delay: delays[i],
            pts: pts
        });
    }
    return zones;
})();

// 无状态固定波形关键帧表 [事件内秒数, 亮度]：周期 3.94s = 事件 0.94s + 安静 3.00s
const _L8_FLICKER_PERIOD_MS = 3940;
const _L8_FLICKER_EVENT_SEC = 0.94;
const _L8_FLICKER_KEYS = [
    [0.00, 1.00], [0.12, 0.88], [0.20, 1.00],
    [0.32, 0.86], [0.40, 1.00],
    [0.52, 0.88], [0.60, 1.00],
    [0.68, 0.62], [0.76, 0.62], [0.94, 1.00]
];

function _rawZoneForEvent(n) {
    const u = ((n * 2654435761) >>> 0) / 4294967296;
    if (u < 4 / 24) return 1;
    if (u < 9 / 24) return 2;
    if (u < 15 / 24) return 3;
    if (u < 20 / 24) return 4;
    return 5;
}

function zoneForEvent(n) {
    const z = _rawZoneForEvent(n);
    const prev = _rawZoneForEvent(n - 1);
    return z === prev ? (z % 5) + 1 : z;
}

function _sampleL8FlickerBrightness(phase) {
    if (phase <= 0 || phase >= _L8_FLICKER_EVENT_SEC) return 1.0;
    const keys = _L8_FLICKER_KEYS;
    for (let i = 0; i < keys.length - 1; i++) {
        const t0 = keys[i][0], b0 = keys[i][1];
        const t1 = keys[i + 1][0], b1 = keys[i + 1][1];
        if (phase >= t0 && phase < t1) {
            const u = (phase - t0) / (t1 - t0);
            return Math.max(0.60, Math.min(1.0, b0 + (b1 - b0) * u));
        }
    }
    return 1.0;
}

window.__drawL8LabFlicker = function(ctx, minScreenX, minScreenY, maxScreenX, maxScreenY) {
    if (!ctx) return;

    // 1. 纯画图视口裁剪：西侧三角房包围盒 x 130–1330、y 460–1975；不在画面内仅跳过绘制
    const camX = (typeof window !== 'undefined' && typeof window.cameraX === 'number') ? window.cameraX : 0;
    const camY = (typeof window !== 'undefined' && typeof window.cameraY === 'number') ? window.cameraY : 0;
    const vw = (typeof width !== 'undefined' && width > 0) ? width : (window.innerWidth || 1280);
    const vh = (typeof height !== 'undefined' && height > 0) ? height : (window.innerHeight || 720);
    const viewL = camX;
    const viewR = camX + vw;
    const viewT = camY;
    const viewB = camY + vh;
    if (viewR < 130 || viewL > 1330 || viewB < 460 || viewT > 1975) {
        return;
    }

    // 2. 纯墙钟时间计算：phase ∈ [0, 3.94)，phase >= 0.94 时全亮跳过
    const now = Date.now();
    const phase = (now % _L8_FLICKER_PERIOD_MS) / 1000;
    if (phase >= _L8_FLICKER_EVENT_SEC) return;

    const n = Math.floor(now / _L8_FLICKER_PERIOD_MS);
    const b = _sampleL8FlickerBrightness(phase);
    const alpha = Math.max(0, Math.min(0.40, 1.0 - b));
    if (alpha <= 0.002) return;

    // 3. 只画当前事件选中那 1 个区，其余 4 个区保持 1.0 不动
    const zone = _l8LabZones[zoneForEvent(n) - 1];
    if (!zone) return;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(150, 1200);
    ctx.lineTo(1055, 470);
    ctx.lineTo(1304, 1960);
    ctx.closePath();
    ctx.clip();

    ctx.beginPath();
    ctx.moveTo(zone.pts[0].x, zone.pts[0].y);
    for (let p = 1; p < zone.pts.length; p++) {
        ctx.lineTo(zone.pts[p].x, zone.pts[p].y);
    }
    ctx.closePath();
    ctx.fillStyle = `rgba(0, 0, 0, ${alpha.toFixed(3)})`;
    ctx.fill();

    ctx.restore();
};

function getEyewashStationStandaloneObstacle(cx, cy, angle = 0, flipY = false) {
    const W = 21, H = 16;
    const halfW = W / 2, halfH = H / 2;
    return {
        type: 'solid',
        cx: cx,
        cy: cy,
        x: +(cx - halfW).toFixed(2),
        y: +(cy - halfH).toFixed(2),
        w: W,
        h: H,
        label: 'WEST STANDALONE EYEWASH STATION',
        displayName: 'EYEWASH STATION EW-01',
        hideLabel: true,
        draw: (ctx) => {
            const camX = Math.max(0, window.cameraX || 0);
            const camY = Math.max(0, window.cameraY || 0);
            const vw = window.innerWidth || 1920;
            const vh = window.innerHeight || 1080;
            if (cx + 45 < camX || cx - 45 > camX + vw || cy + 45 < camY || cy - 45 > camY + vh) return;

            const cacheKey = '__westEyewashStationStandaloneV4_' + cx + '_' + cy + '_' + angle + '_' + (flipY ? 1 : 0);
            if (!window[cacheKey]) {
                const SS = 2;
                const cw = 52, ch = 72;
                const off = document.createElement('canvas');
                off.width = cw * SS;
                off.height = ch * SS;
                const octx = off.getContext('2d');
                octx.save();
                octx.scale(SS, SS);
                octx.translate(cw / 2 - cx, ch / 2 - cy);
                drawEyewashStationStandalone(octx, cx, cy, angle, flipY);
                octx.restore();
                const baked = document.createElement('canvas');
                baked.width = cw;
                baked.height = ch;
                const bctx = baked.getContext('2d');
                bctx.imageSmoothingEnabled = true;
                bctx.imageSmoothingQuality = 'high';
                bctx.drawImage(off, 0, 0, cw, ch);
                window[cacheKey] = { canvas: baked, w: cw, h: ch };
            }
            const c = window[cacheKey];
            const time = Date.now() * 0.001;
            ctx.save();
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(c.canvas, cx - c.w / 2, cy - c.h / 2, c.w, c.h);
            drawEyewashStationStandaloneDynamic(ctx, cx, cy, angle, time, flipY);
            ctx.restore();
        }
    };
}

// =========================================================================
// Level 8 · 西侧三角房 · 地面干涸血迹与尸体标本拖动痕迹（烘焙进蓝图银砖地面缓存）
// =========================================================================
function drawWestFloorBloodAndDragTrails(ctx) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 1) 不规则干涸血泊 + 飞溅血点（在银白地砖上呈暗褐/深红凝结层次）
    const drawBloodPool = (x, y, rx, ry, rot = 0, seed = 1) => {
        ctx.save();
        ctx.translate(x, y);
        if (rot) ctx.rotate(rot);

        const traceBlob = (scaleX, scaleY, phaseOff) => {
            ctx.beginPath();
            const steps = 18;
            for (let i = 0; i <= steps; i++) {
                const a = (i / steps) * Math.PI * 2;
                const wobble = 1
                    + 0.16 * Math.sin(a * 3 + seed * 1.7 + phaseOff)
                    + 0.11 * Math.cos(a * 5 - seed * 2.3)
                    + 0.06 * Math.sin(a * 7 + seed);
                const px = Math.cos(a) * rx * scaleX * wobble;
                const py = Math.sin(a) * ry * scaleY * wobble;
                if (i === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
            }
            ctx.closePath();
        };

        // 渗入砖缝的淡褐红晕染外缘
        traceBlob(1.18, 1.16, 0.2);
        ctx.fillStyle = 'rgba(127, 29, 29, 0.22)';
        ctx.fill();

        // 主体暗红干血斑
        traceBlob(1.0, 1.0, 0.0);
        ctx.fillStyle = 'rgba(69, 10, 10, 0.68)';
        ctx.fill();

        // 偏心深褐凝结厚痂核心
        ctx.save();
        ctx.translate(rx * 0.12, ry * 0.08);
        traceBlob(0.58, 0.54, 1.1);
        ctx.fillStyle = 'rgba(38, 5, 5, 0.64)';
        ctx.fill();
        ctx.restore();

        // 干血收缩细裂边缘高光
        ctx.strokeStyle = 'rgba(153, 27, 27, 0.34)';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx * 0.92, ry * 0.88, 0, 0.25 + seed, 2.3 + seed);
        ctx.stroke();

        // 周边卫星溅射小血滴
        for (let k = 0; k < 7; k++) {
            const ang = seed * 1.3 + k * 0.91;
            const dist = 1.05 + ((k * 37 + Math.floor(seed * 13)) % 10) * 0.06;
            const sx = Math.cos(ang) * rx * dist;
            const sy = Math.sin(ang) * ry * dist;
            const sr = 0.9 + (k % 3) * 0.65;
            ctx.fillStyle = k % 2 === 0 ? 'rgba(69, 10, 10, 0.72)' : 'rgba(127, 29, 29, 0.56)';
            ctx.beginPath();
            ctx.ellipse(sx, sy, sr * 1.35, sr * 0.85, ang, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    };

    // 2) 尸体标本拖动长痕（宽涂抹底痕 + 双/三股平行拖曳条纹 + 断续凝血刮擦线）
    const drawDragTrail = (pts, widthScale = 1.0, seed = 1) => {
        if (!pts || pts.length < 2) return;
        const traceSmooth = (offsetPts) => {
            ctx.beginPath();
            ctx.moveTo(offsetPts[0].x, offsetPts[0].y);
            for (let i = 1; i < offsetPts.length - 1; i++) {
                const mx = (offsetPts[i].x + offsetPts[i + 1].x) * 0.5;
                const my = (offsetPts[i].y + offsetPts[i + 1].y) * 0.5;
                ctx.quadraticCurveTo(offsetPts[i].x, offsetPts[i].y, mx, my);
            }
            const last = offsetPts[offsetPts.length - 1];
            ctx.lineTo(last.x, last.y);
        };

        const offsetCurve = (lateral) => pts.map((p, idx) => {
            const pPrev = pts[Math.max(0, idx - 1)];
            const pNext = pts[Math.min(pts.length - 1, idx + 1)];
            const dx = pNext.x - pPrev.x;
            const dy = pNext.y - pPrev.y;
            const len = Math.hypot(dx, dy) || 1;
            const nx = -dy / len;
            const ny = dx / len;
            const jitter = Math.sin(idx * 1.9 + seed + lateral) * 1.4;
            return { x: p.x + nx * (lateral + jitter), y: p.y + ny * (lateral + jitter) };
        });

        // 宽底擦拭渗色带
        traceSmooth(pts);
        ctx.strokeStyle = 'rgba(127, 29, 29, 0.20)';
        ctx.lineWidth = 17 * widthScale;
        ctx.stroke();

        // 中层拖拽躯体主痕
        traceSmooth(offsetCurve(-1.5 * widthScale));
        ctx.strokeStyle = 'rgba(90, 14, 14, 0.38)';
        ctx.lineWidth = 7.5 * widthScale;
        ctx.stroke();

        // 两条主要肢体/爪甲平行拖痕（带自然断续）
        [-4.6, 4.2].forEach((lat, idx) => {
            traceSmooth(offsetCurve(lat * widthScale));
            ctx.save();
            ctx.setLineDash(idx === 0 ? [22, 6, 14, 5] : [16, 7, 24, 6]);
            ctx.strokeStyle = 'rgba(69, 10, 10, 0.60)';
            ctx.lineWidth = (2.6 - idx * 0.3) * widthScale;
            ctx.stroke();
            ctx.restore();
        });

        // 细暗凝血刮丝
        traceSmooth(offsetCurve(0.8 * widthScale));
        ctx.save();
        ctx.setLineDash([12, 8, 9, 11]);
        ctx.strokeStyle = 'rgba(38, 5, 5, 0.62)';
        ctx.lineWidth = 1.4 * widthScale;
        ctx.stroke();
        ctx.restore();

        // 沿途滴落血点与侧擦痕
        for (let i = 0; i < pts.length - 1; i++) {
            const a = pts[i], b = pts[i + 1];
            const mx = (a.x + b.x) * 0.5;
            const my = (a.y + b.y) * 0.5;
            const ang = Math.atan2(b.y - a.y, b.x - a.x);
            const side = ((i + Math.floor(seed)) % 2 === 0) ? 1 : -1;
            const sx = mx - Math.sin(ang) * side * (7.5 + (i % 3) * 2.2);
            const sy = my + Math.cos(ang) * side * (7.5 + (i % 3) * 2.2);
            ctx.fillStyle = 'rgba(69, 10, 10, 0.58)';
            ctx.beginPath();
            ctx.ellipse(sx, sy, 2.3 * widthScale, 1.15 * widthScale, ang + side * 0.25, 0, Math.PI * 2);
            ctx.fill();
        }
    };

    // 3) 少量沾血鞋印/拖步印
    const drawBloodyStep = (x, y, ang, alpha = 0.42) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(ang);
        ctx.fillStyle = `rgba(69, 10, 10, ${alpha})`;
        ctx.beginPath();
        ctx.ellipse(1.6, 0, 3.2, 1.45, 0, 0, Math.PI * 2);
        ctx.ellipse(-2.5, 0, 1.6, 1.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    };

    // --- A. 五联舱 <-> 新空解剖台 <-> 三头犬解剖台1 之间空档 ---
    // 1) 五联舱最上方 1 号空舱 (bx=-92 @ 965,630) 与新解剖台东北端 (875,765) 之间空档的血迹与溅滴
    drawBloodPool(942, 662, 10.5, 6.8, -0.42, 1.6);
    drawBloodPool(924, 706, 12.0, 7.5, 0.32, 2.4);
    drawBloodPool(898, 746, 8.5, 5.2, -0.28, 3.1);
    drawBloodyStep(936, 684, 0.95, 0.42);
    drawBloodyStep(918, 722, 1.02, 0.35);
    drawBloodyStep(902, 752, 1.08, 0.28);

    // 2) 新空解剖台 -> 1号三头犬解剖台 拖行弧线
    drawDragTrail([
        { x: 796, y: 868 },
        { x: 758, y: 896 },
        { x: 722, y: 928 },
        { x: 688, y: 952 },
        { x: 656, y: 974 }
    ], 1.0, 2.6);
    drawBloodPool(756, 898, 10.5, 6.8, -0.62, 4.2);
    drawBloodPool(696, 946, 8.2, 5.2, -0.45, 5.1);

    // 3) 五联舱南侧/R3洗眼器西侧与缓冲通道1北墙间零散血迹 + 脚印
    drawBloodPool(894, 916, 11.0, 6.6, 0.35, 6.3);
    drawBloodPool(954, 886, 6.5, 4.2, -0.25, 7.0);
    drawBloodyStep(820, 892, 0.72, 0.44);
    drawBloodyStep(836, 902, 0.68, 0.36);
    drawBloodyStep(850, 915, 0.75, 0.28);

    // --- B. 上下两座有尸体的解剖台（1号三头犬台与2号恶魔台）之间的标本拖动痕迹与血泊 ---
    drawDragTrail([
        { x: 632, y: 1070 },
        { x: 642, y: 1115 },
        { x: 646, y: 1170 },
        { x: 638, y: 1225 },
        { x: 622, y: 1280 },
        { x: 610, y: 1310 }
    ], 1.05, 3.8);
    drawBloodPool(636, 1088, 8.5, 5.4, 0.25, 8.1);
    drawBloodPool(644, 1145, 11.5, 7.2, -0.35, 9.2);
    drawBloodPool(642, 1205, 10.0, 6.5, 0.42, 10.0);
    drawBloodPool(624, 1272, 9.2, 5.8, -0.28, 10.8);
    drawBloodyStep(652, 1135, 1.48, 0.40);
    drawBloodyStep(654, 1178, 1.52, 0.34);
    drawBloodyStep(648, 1222, 1.56, 0.28);

    // --- C. 七联舱南侧广场 <-> 武器靶场 <-> 3号空解剖台 <-> 2号恶魔解剖台 ---
    // 1) 七联舱南端拖向3号空解剖台（大段标本拖动轨迹）
    drawDragTrail([
        { x: 1088, y: 1412 },
        { x: 1046, y: 1432 },
        { x: 996, y: 1446 },
        { x: 962, y: 1468 }
    ], 1.12, 4.9);
    drawBloodPool(1080, 1418, 14.5, 9.0, -0.22, 11.3);
    drawBloodPool(1010, 1444, 11.5, 7.0, 0.15, 12.4);

    // 2) 2号恶魔解剖台 <-> 3号空解剖台 沿底墙通道拖痕
    drawDragTrail([
        { x: 718, y: 1388 },
        { x: 758, y: 1416 },
        { x: 802, y: 1438 },
        { x: 838, y: 1455 }
    ], 0.98, 6.1);
    drawBloodPool(768, 1422, 10.0, 6.2, 0.56, 13.5);
    drawBloodPool(828, 1448, 7.8, 4.8, 0.42, 14.1);

    // 3) 2号解剖台与武器靶场之间 + 靶场与七联舱过道 + 3号台东南空档零星血迹
    drawBloodPool(832, 1296, 9.2, 5.6, -0.5, 15.2);
    drawBloodPool(858, 1348, 11.8, 7.2, 0.38, 16.0);
    drawBloodPool(876, 1392, 6.8, 4.4, -0.18, 16.8);
    drawBloodPool(1042, 1248, 6.2, 4.0, 1.25, 17.4);
    drawBloodPool(1046, 1338, 7.5, 4.6, 1.38, 18.2);
    drawBloodPool(1098, 1576, 10.5, 6.5, -0.45, 19.0);
    drawBloodPool(1102, 1656, 8.0, 5.0, 0.3, 19.8);
    drawBloodyStep(892, 1396, 0.92, 0.40);
    drawBloodyStep(906, 1412, 0.88, 0.32);
    drawBloodyStep(922, 1426, 0.84, 0.24);

    ctx.restore();
}


// ---- L8 拆分：显式导出本文件全部顶层定义（供 level7_test.js 壳文件 import；打包器靠 import 保留定义，原代码逐字不动）----
export {
  _l8LabZones,
  _sampleL8FlickerBrightness,
  zoneForEvent,
  drawEyewashStationStandalone,
  drawEyewashStationStandaloneDynamic,
  drawFireExtinguisherPairStandalone,
  drawFireExtinguisherPairStandaloneDynamic,
  drawFireExtinguisherStandalone,
  drawFireExtinguisherStandaloneDynamic,
  drawGreenFireExtinguisherStandalone,
  drawGreenFireExtinguisherStandaloneDynamic,
  drawWestFloorBloodAndDragTrails,
  drawWestWeaponRangeDynamic,
  drawWestWeaponRangeDynamicImpl,
  drawWestWeaponRangePaperTargetSheet,
  drawWestWeaponRangeStatic,
  getEyewashStationStandaloneObstacle,
  getFireExtinguisherPairStandaloneObstacle,
  getFireExtinguisherStandaloneObstacle,
  getGreenFireExtinguisherStandaloneObstacle,
  getPairBottleOffsets,
  getWestWeaponRangeObstacle,
};
