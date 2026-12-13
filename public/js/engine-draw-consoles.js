// engine-draw-consoles.js — 控制台/工作站绘制函数（从 engine.js 拆出，2026-12-12）
// 自包含：所有函数以 ctx 为参数，通过 window.* 暴露给关卡文件调用。

// =========================================================
// CONSOLE DRAW FUNCTIONS (migrated from level7_lab.js, 2026-11-05)
// These were previously self-contained in level files. Moved to engine.js
// so level files only contain data + get*() wrappers.
// =========================================================


// =========================================================
// drawSectorWorkstation (migrated from level7_lab.js, 2026-11-05)
// =========================================================
function drawSectorWorkstation(ctx, cx, cy, angle = 0, scale = 1.0, freezeTime = false) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    if (scale !== 1.0) ctx.scale(scale, scale);

    const time = freezeTime ? 0 : Date.now() * 0.001;

    // --- 1. 扇形控制台主体工作台面 (Fan-shaped Console Desk Surface) ---
    const R_out = 112;
    const R_in = 52;
    const maxTheta = 36 * Math.PI / 180;
    const startAngle = -Math.PI / 2 - maxTheta;
    const endAngle = -Math.PI / 2 + maxTheta;

    // 1A. 底座与重型军工装甲包边
    ctx.beginPath();
    ctx.arc(0, 0, R_out + 2, startAngle - 0.02, endAngle + 0.02, false);
    ctx.lineTo(Math.sin(maxTheta) * (R_in - 2), -Math.cos(maxTheta) * (R_in - 2));
    ctx.arc(0, 0, R_in - 2, endAngle + 0.02, startAngle - 0.02, true);
    ctx.closePath();
    ctx.fillStyle = "#02120e";
    ctx.fill();
    ctx.strokeStyle = "#064e3b";
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // 1B. 碳纤军工翡翠科技台面 (Radial Gradient Surface)
    ctx.beginPath();
    ctx.arc(0, 0, R_out, startAngle, endAngle, false);
    ctx.lineTo(Math.sin(maxTheta) * R_in, -Math.cos(maxTheta) * R_in);
    ctx.arc(0, 0, R_in, endAngle, startAngle, true);
    ctx.closePath();
    const gradDesk = ctx.createRadialGradient(0, 0, R_in, 0, 0, R_out);
    gradDesk.addColorStop(0, "#08251e");
    gradDesk.addColorStop(0.6, "#041712");
    gradDesk.addColorStop(1, "#020d0a");
    ctx.fillStyle = gradDesk;
    ctx.fill();
    ctx.strokeStyle = "#10b981";
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // 1C. 台面金属嵌缝与导轨线
    ctx.strokeStyle = "rgba(52, 211, 153, 0.28)";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(0, 0, (R_out + R_in) / 2 + 12, startAngle + 0.03, endAngle - 0.03);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, (R_out + R_in) / 2 - 12, startAngle + 0.03, endAngle - 0.03);
    ctx.stroke();

    // 两侧功能分界径向嵌线
    [-16 * Math.PI / 180, 16 * Math.PI / 180].forEach(radTheta => {
        ctx.beginPath();
        ctx.moveTo(Math.sin(radTheta) * (R_in + 2), -Math.cos(radTheta) * (R_in + 2));
        ctx.lineTo(Math.sin(radTheta) * (R_out - 4), -Math.cos(radTheta) * (R_out - 4));
        ctx.strokeStyle = "#064e3b";
        ctx.lineWidth = 1.5;
        ctx.stroke();
    });

    // --- 2. 前部 3 连体全景弧面高科技显示屏 ("前部是三个连在一起的屏幕") ---
    const R_scr_out = 110;
    const R_scr_in = 94;
    const scrBezelOuter = 111.5;
    const scrBezelInner = 92.5;

    // 2A. 屏幕一体化金属悬臂底座与支架
    ctx.save();
    for (let sa = -30; sa <= 30; sa += 15) {
        const rad = sa * Math.PI / 180;
        const bx = Math.sin(rad) * 91;
        const by = -Math.cos(rad) * 91;
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(bx - 3, by - 2, 6, 4);
        ctx.fillStyle = "#10b981";
        ctx.fillRect(bx - 1.5, by - 1, 3, 2);
    }
    ctx.restore();

    // 屏幕角度定义: Left (-33° to -11°), Center (-11° to +11°), Right (+11° to +33°)
    const screens = [
        { id: "L", startDeg: -33, endDeg: -11, label: "SPECTRAL / COMMS" },
        { id: "C", startDeg: -11, endDeg: 11, label: "TACTICAL RADAR HUD" },
        { id: "R", startDeg: 11, endDeg: 33, label: "REACTOR / SHIELD" }
    ];

    screens.forEach(scr => {
        ctx.save();
        const a1 = -Math.PI / 2 + scr.startDeg * Math.PI / 180;
        const a2 = -Math.PI / 2 + scr.endDeg * Math.PI / 180;

        // 边框 (Bezel)
        ctx.beginPath();
        ctx.arc(0, 0, scrBezelOuter, a1 + 0.01, a2 - 0.01, false);
        ctx.arc(0, 0, scrBezelInner, a2 - 0.01, a1 + 0.01, true);
        ctx.closePath();
        ctx.fillStyle = "#03100b";
        ctx.fill();
        ctx.strokeStyle = "#047857";
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // 屏幕玻璃面
        ctx.beginPath();
        ctx.arc(0, 0, R_scr_out, a1 + 0.02, a2 - 0.02, false);
        ctx.arc(0, 0, R_scr_in, a2 - 0.02, a1 + 0.02, true);
        ctx.closePath();
        ctx.fillStyle = "#021611";
        ctx.fill();
        ctx.strokeStyle = "#10b981";
        ctx.lineWidth = 0.8;
        ctx.stroke();

        // 限制在屏幕内裁切绘制高精度 UI
        ctx.clip();

        // 屏幕背景细密同心圆弧扫描线 (完美贴合屏幕弧度，杜绝斜切走样)
        ctx.strokeStyle = "rgba(16, 185, 129, 0.12)";
        ctx.lineWidth = 0.6;
        for (let r = R_scr_in + 2; r < R_scr_out - 1; r += 2.5) {
            ctx.beginPath();
            ctx.arc(0, 0, r, a1 + 0.02, a2 - 0.02);
            ctx.stroke();
        }

        // 屏幕局部中心坐标与倾斜角度
        const midDeg = (scr.startDeg + scr.endDeg) / 2;
        const midRad = midDeg * Math.PI / 180;
        const midR = (R_scr_out + R_scr_in) / 2;
        const smx = Math.sin(midRad) * midR;
        const smy = -Math.cos(midRad) * midR;

        // 旋转局部坐标系，与该屏幕弧度切线与法线完全平行 (消除一切歪斜)
        ctx.save();
        ctx.translate(smx, smy);
        ctx.rotate(midRad);

        if (scr.id === "C") {
            // 中央雷达与准星 (Radar HUD)
            ctx.strokeStyle = "rgba(52, 211, 153, 0.55)";
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(0, 0, 3, 0, Math.PI * 2);
            ctx.stroke();
            // 准星十字刻度
            ctx.beginPath();
            ctx.moveTo(-8, 0); ctx.lineTo(8, 0);
            ctx.moveTo(0, -7); ctx.lineTo(0, 7);
            ctx.stroke();

            // 动态旋转雷达扫描线
            const sweepA = (time * 2.5) % (Math.PI * 2);
            ctx.strokeStyle = "#34d399";
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(sweepA) * 7.5, Math.sin(sweepA) * 7.5);
            ctx.stroke();

            // 目标信号点 (Blips)
            ctx.fillStyle = "#38bdf8";
            ctx.beginPath(); ctx.arc(-3.5, -2.5, 1, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(4, 2, 1, 0, Math.PI * 2); ctx.fill();
        } else if (scr.id === "L") {
            // 左屏: 频谱波形与遥测条形图 (Telemetric Spectrogram, 角度完全与屏对齐)
            const bars = 7;
            const barW = 2;
            for (let b = 0; b < bars; b++) {
                const bx = -10 + b * 3.2;
                const hVal = 3 + Math.abs(Math.sin(time * 3 + b * 0.9)) * 8;
                ctx.fillStyle = b === 5 ? "#f59e0b" : "#10b981";
                ctx.fillRect(bx, 4 - hVal, barW, hVal);
            }
            // 顶端通信微型波形
            ctx.strokeStyle = "#38bdf8";
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            ctx.moveTo(-12, -4);
            ctx.lineTo(-6, -6);
            ctx.lineTo(0, -3);
            ctx.lineTo(6, -7);
            ctx.lineTo(12, -4);
            ctx.stroke();
        } else if (scr.id === "R") {
            // 右屏: 反应堆核心环与防线状态指示 (Reactor Diagnostics, 角度完全与屏对齐)
            ctx.strokeStyle = "#f59e0b";
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.arc(-5, 0, 4, 0, Math.PI * 1.5);
            ctx.stroke();

            // 能量阶梯条
            ctx.fillStyle = "#10b981";
            ctx.fillRect(2, -5, 8, 2);
            ctx.fillRect(2, -2, 6, 2);
            ctx.fillStyle = "#38bdf8";
            ctx.fillRect(2, 1, 9, 2);
            ctx.fillStyle = "#ef4444";
            ctx.fillRect(2, 4, 4, 2);
        }

        // 玻璃高光反光倾斜斜线 (沿屏幕切线)
        ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
        ctx.beginPath();
        ctx.moveTo(-14, -10);
        ctx.lineTo(-4, -10);
        ctx.lineTo(6, 10);
        ctx.lineTo(-4, 10);
        ctx.closePath();
        ctx.fill();

        ctx.restore(); // 结束各屏幕旋转 HUD
        ctx.restore(); // 结束各屏幕主裁剪区
    });

    // 屏幕间关节铰链连接锁扣 ("前部是三个连在一起的屏幕")
    [-11 * Math.PI / 180, 11 * Math.PI / 180].forEach(jTheta => {
        const jx = Math.sin(jTheta) * ((R_scr_out + R_scr_in) / 2);
        const jy = -Math.cos(jTheta) * ((R_scr_out + R_scr_in) / 2);
        ctx.save();
        ctx.translate(jx, jy);
        ctx.rotate(jTheta);
        ctx.fillStyle = "#022c22";
        ctx.fillRect(-2, -9, 4, 18);
        ctx.strokeStyle = "#34d399";
        ctx.lineWidth = 1;
        ctx.strokeRect(-2, -9, 4, 18);
        // 金属铰链螺栓
        ctx.fillStyle = "#10b981";
        ctx.beginPath(); ctx.arc(0, -5, 1, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(0, 5, 1, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
    });

    // --- 3. 屏幕后方的键盘控制模块 ("屏幕后方是键盘和座椅") ---
    ctx.save();
    // 键盘凹槽托盘
    const kbCenterR = 74;
    const kbW = 28;
    const kbH = 14;
    ctx.translate(0, -kbCenterR);

    ctx.fillStyle = "#021a14";
    ctx.fillRect(-kbW / 2 - 2, -kbH / 2 - 2, kbW + 4, kbH + 4);
    ctx.strokeStyle = "#065f46";
    ctx.lineWidth = 1;
    ctx.strokeRect(-kbW / 2 - 2, -kbH / 2 - 2, kbW + 4, kbH + 4);

    // 机械键盘背光底板
    ctx.fillStyle = "rgba(16, 185, 129, 0.15)";
    ctx.fillRect(-kbW / 2, -kbH / 2, kbW, kbH);

    // 4 排机械键帽阵列
    const keyRows = 4;
    const keyCols = 8;
    const kw = 2.4;
    const kh = 1.9;
    const gapX = 0.8;
    const gapY = 0.8;
    const startKx = -kbW / 2 + 1.2;
    const startKy = -kbH / 2 + 1;

    for (let r = 0; r < keyRows; r++) {
        for (let c = 0; c < keyCols; c++) {
            if (r === 3 && (c >= 2 && c <= 5)) continue; // 空格键留空
            const kx = startKx + c * (kw + gapX);
            const ky = startKy + r * (kh + gapY);
            ctx.fillStyle = "#052e24";
            ctx.fillRect(kx, ky, kw, kh);
            ctx.fillStyle = (r === 0 && c === 0) ? "#ef4444" : "#34d399";
            ctx.fillRect(kx + 0.5, ky + 0.4, kw - 1, kh - 0.8);
        }
    }
    // 特别绘制长条空格键
    const spaceX = startKx + 2 * (kw + gapX);
    const spaceY = startKy + 3 * (kh + gapY);
    const spaceW = 4 * kw + 3 * gapX;
    ctx.fillStyle = "#064e3b";
    ctx.fillRect(spaceX, spaceY, spaceW, kh);
    ctx.fillStyle = "#6ee7b7";
    ctx.fillRect(spaceX + 1, spaceY + 0.4, spaceW - 2, kh - 0.8);

    // 键盘下方集成高精度触控板/定位轨迹球模块
    ctx.fillStyle = "#041d16";
    ctx.fillRect(-6, kbH / 2 + 2, 12, 4);
    ctx.strokeStyle = "#10b981";
    ctx.lineWidth = 0.7;
    ctx.strokeRect(-6, kbH / 2 + 2, 12, 4);
    // 轨迹发光中线
    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(-2, kbH / 2 + 3.5, 4, 1);
    ctx.restore();

    // --- 4. 左右两侧各有几排控制按钮 ("左右两侧各有几排控制按钮") ---
    // 4A. 左侧操作翼 (Left Wing Controls: 3 Rows of Push Switches, Rockers, Safety Toggles)
    ctx.save();
    const lAngle = -26 * Math.PI / 180;
    ctx.translate(Math.sin(lAngle) * 75, -Math.cos(lAngle) * 75);
    ctx.rotate(lAngle);

    // 控制板底座
    ctx.fillStyle = "#021a14";
    ctx.fillRect(-12, -12, 24, 24);
    ctx.strokeStyle = "#047857";
    ctx.lineWidth = 1;
    ctx.strokeRect(-12, -12, 24, 24);

    // 第一排: 4 枚方型带背光指令按钮 (Row 1)
    const btnColors1 = ["#10b981", "#06b6d4", "#f59e0b", "#ef4444"];
    for (let i = 0; i < 4; i++) {
        const bx = -9 + i * 5;
        const by = -8;
        ctx.fillStyle = "#03120e";
        ctx.fillRect(bx, by, 3.8, 3.8);
        ctx.fillStyle = btnColors1[i];
        ctx.fillRect(bx + 0.6, by + 0.6, 2.6, 2.6);
    }

    // 第二排: 4 枚长条型联动翘板开关 (Row 2)
    for (let i = 0; i < 4; i++) {
        const bx = -9 + i * 5;
        const by = -1;
        ctx.fillStyle = "#03120e";
        ctx.fillRect(bx, by, 3.8, 4.5);
        ctx.fillStyle = (i % 2 === 0) ? "#047857" : "#0f766e";
        ctx.fillRect(bx + 0.5, by + 0.5, 2.8, 3.5);
        // 状态指示灯
        ctx.fillStyle = (Math.sin(time * 4 + i) > 0) ? "#34d399" : "#022c22";
        ctx.beginPath(); ctx.arc(bx + 1.9, by + 1.5, 0.6, 0, Math.PI * 2); ctx.fill();
    }

    // 第三排: 3 枚带安全护盖的拨动开关 (Row 3: Heavy Guarded Toggle Switches)
    for (let i = 0; i < 3; i++) {
        const bx = -7.5 + i * 6.5;
        const by = 6.5;
        // 金属护盖座
        ctx.fillStyle = "#064e3b";
        ctx.fillRect(bx - 1.5, by - 1.5, 4, 4);
        ctx.strokeStyle = "#10b981";
        ctx.lineWidth = 0.6;
        ctx.strokeRect(bx - 1.5, by - 1.5, 4, 4);
        // 金属拨杆
        ctx.strokeStyle = "#f3f4f6";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(bx + 0.5, by + 1.5);
        ctx.lineTo(bx + 0.5, by - 2);
        ctx.stroke();
    }
    ctx.restore();

    // 4B. 右侧操作翼 (Right Wing Controls: Linear Sliders, Rotary Dials, Key Matrix, Emergency Stop)
    ctx.save();
    const rAngle = 26 * Math.PI / 180;
    ctx.translate(Math.sin(rAngle) * 75, -Math.cos(rAngle) * 75);
    ctx.rotate(rAngle);

    // 控制板底座
    ctx.fillStyle = "#021a14";
    ctx.fillRect(-12, -12, 24, 24);
    ctx.strokeStyle = "#047857";
    ctx.lineWidth = 1;
    ctx.strokeRect(-12, -12, 24, 24);

    // 第一排: 双线性电位器推子 (Dual Linear Sliders)
    [-7, -2].forEach((sx, sidx) => {
        // 滑轨槽
        ctx.fillStyle = "#020f0b";
        ctx.fillRect(sx, -9, 2.2, 11);
        ctx.strokeStyle = "#064e3b";
        ctx.lineWidth = 0.5;
        ctx.strokeRect(sx, -9, 2.2, 11);
        // 刻度线
        ctx.strokeStyle = "rgba(52, 211, 153, 0.4)";
        ctx.lineWidth = 0.5;
        for (let ty = -8; ty <= 1; ty += 2) {
            ctx.beginPath(); ctx.moveTo(sx - 1.5, ty); ctx.lineTo(sx - 0.3, ty); ctx.stroke();
        }
        // 滑块手柄
        const faderY = -7 + (sidx === 0 ? 3 : 5.5);
        ctx.fillStyle = "#10b981";
        ctx.fillRect(sx - 1, faderY, 4.2, 2.2);
        ctx.fillStyle = "#e0f2fe";
        ctx.fillRect(sx, faderY + 0.7, 2.2, 0.8);
    });

    // 旋钮组: 2 个高精密旋转编码器旋钮 (Rotary Knurled Dials)
    [4, 9].forEach((dx, didx) => {
        const dy = -4;
        ctx.fillStyle = "#03120e";
        ctx.beginPath(); ctx.arc(dx, dy, 3.2, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#10b981";
        ctx.lineWidth = 0.8;
        ctx.stroke();
        // 旋钮刻度指示指针
        const pointerRad = (time * 1.5 + didx * 2) % (Math.PI * 2);
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(dx, dy);
        ctx.lineTo(dx + Math.cos(pointerRad) * 2.8, dy + Math.sin(pointerRad) * 2.8);
        ctx.stroke();
    });

    // 第二排: 4 枚战术微动矩阵按键 (Tactical Microswitch Matrix)
    for (let c = 0; c < 2; c++) {
        for (let r = 0; r < 2; r++) {
            const bx = -8 + c * 5;
            const by = 4 + r * 3.8;
            ctx.fillStyle = (r === 0 ? "#10b981" : "#f59e0b");
            ctx.fillRect(bx, by, 3.5, 2.6);
            ctx.strokeStyle = "#022c22";
            ctx.lineWidth = 0.5;
            ctx.strokeRect(bx, by, 3.5, 2.6);
        }
    }

    // 第三排: 大型带黄黑警示环的红色紧急制动主控按钮 (Guarded E-STOP Actuator Button)
    const eX = 6;
    const eY = 5.5;
    // 黄黑相间安全防护座圈
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath(); ctx.arc(eX, eY, 4.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#000000";
    ctx.beginPath(); ctx.arc(eX, eY, 4.8, 0, Math.PI * 0.5); ctx.lineTo(eX, eY); ctx.fill();
    ctx.beginPath(); ctx.arc(eX, eY, 4.8, Math.PI, Math.PI * 1.5); ctx.lineTo(eX, eY); ctx.fill();
    // 红色蘑菇头紧急按钮
    ctx.fillStyle = "#ef4444";
    ctx.beginPath(); ctx.arc(eX, eY, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#fee2e2";
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.restore();

    // --- 5. 屏幕后方中央凹槽处的操作员座椅 ("屏幕后方是键盘和座椅", 座位靠近控制台，底下黑影已删除) ---
    ctx.save();
    const seatY = -22; // 贴近内凹扇形弧操作工位，无缝就坐
    ctx.translate(0, seatY);

    // 5A. 五星万向轮金属底座 (5-Star Swivel Caster Base)
    ctx.strokeStyle = "#042018";
    ctx.lineWidth = 2.4;
    for (let arm = 0; arm < 5; arm++) {
        const starA = arm * (Math.PI * 2 / 5) - Math.PI / 2;
        const wx = Math.cos(starA) * 14;
        const wy = Math.sin(starA) * 11;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(wx, wy);
        ctx.stroke();
        // 轮子端头
        ctx.fillStyle = "#064e3b";
        ctx.beginPath(); ctx.arc(wx, wy, 1.8, 0, Math.PI * 2); ctx.fill();
    }
    // 气压升降液压中柱
    ctx.fillStyle = "#10b981";
    ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.fill();

    // 5B. 坐垫本体 (Ergonomic Bucket Seat Cushion with Stitching)
    ctx.fillStyle = "#031712";
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-12, -10, 24, 18, 5); else ctx.rect(-12, -10, 24, 18);
    ctx.fill();
    ctx.strokeStyle = "#047857";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // 坐垫加厚层与中央双缝线
    ctx.fillStyle = "#064e3b";
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-9, -8, 18, 14, 3); else ctx.rect(-9, -8, 18, 14);
    ctx.fill();
    ctx.strokeStyle = "rgba(52, 211, 153, 0.5)";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(0, -7); ctx.lineTo(0, 5);
    ctx.stroke();

    // 5C. 左右两侧带垫扶手 (Armrests)
    [-13, 11].forEach(ax => {
        ctx.fillStyle = "#02120e";
        ctx.fillRect(ax, -8, 2.6, 12);
        ctx.strokeStyle = "#10b981";
        ctx.lineWidth = 0.8;
        ctx.strokeRect(ax, -8, 2.6, 12);
        // 扶手软垫表面
        ctx.fillStyle = "#065f46";
        ctx.fillRect(ax + 0.4, -6, 1.8, 8);
    });

    // 5D. 人体工学高靠背与头枕 (High Backrest & Integrated Headrest)
    ctx.fillStyle = "#021a14";
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-11, 3, 22, 10, 4); else ctx.rect(-11, 3, 22, 10);
    ctx.fill();
    ctx.strokeStyle = "#10b981";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // 靠背腰托隆起部与头枕
    ctx.fillStyle = "#044e3b";
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-7, 6, 14, 5, 2.5); else ctx.rect(-7, 6, 14, 5);
    ctx.fill();
    ctx.strokeStyle = "#34d399";
    ctx.lineWidth = 0.8;
    ctx.stroke();

    ctx.restore();

    ctx.restore(); // end drawSectorWorkstation
}
window.drawSectorWorkstation = drawSectorWorkstation;

// ===== 动态元素独立绘制 (2026-11-04 动静分离优化)：仅 4 处时间动画 =====

// =========================================================
// drawSectorWorkstationDynamic (migrated from level7_lab.js, 2026-11-05)
// =========================================================
// 2026-11-21 动态层节流缓存：动态内容（气泡/液滴/数字闪烁等）每 0.1s 重绘一次进离屏缓存，其余帧直接贴图。
// 之前每帧对每个动态道具做上百次 arc/fill，是 L8 掉帧的主因。缓存按 (函数名, cx, cy) 区分道具；
// 动态函数都在世界坐标里画（内部自己 translate(cx,cy)），所以缓存用“画布中心对准 (cx,cy)”的平移，与静态缓存同款。
// 刷新间隔 0.1s（10Hz）：气泡/液滴周期约 1s，10Hz 更新肉眼基本看不出阶梯。
// 注意：必须挂在 window 上——level7_test.js 是独立模块作用域，看不到 engine.js 的顶层函数（之前只声明为普通函数，
// 左房间的包装器每帧报 ReferenceError，道具整批不画；中室的包装器在 engine.js 同文件内所以没事）。
window.__dynDrawCached = function (ctx, key, w, h, cx, cy, redrawFn) {
    const k = '__dyn_' + key + '_' + cx + '_' + cy;
    let d = window[k];
    const now = Date.now() * 0.001;
    if (!d) {
        const off = document.createElement('canvas');
        off.width = Math.max(2, Math.ceil(w));
        off.height = Math.max(2, Math.ceil(h));
        d = window[k] = { canvas: off, w: Math.ceil(w), h: Math.ceil(h), lastT: -1 };
    }
    if (now - d.lastT >= 0.1 || d.lastT < 0) {
        const octx = d.canvas.getContext('2d');
        octx.clearRect(0, 0, d.canvas.width, d.canvas.height);
        octx.save();
        octx.translate(d.w / 2, d.h / 2);
        octx.translate(-cx, -cy);
        redrawFn(octx);
        octx.restore();
        d.lastT = now;
    }
    // 2026-12-12 修道具变糊：缓存贴图在小数相机偏移下开双线性会被糊掉，关平滑走最近邻保持锐利（与西侧房静态缓存同法）。
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(d.canvas, cx - d.w / 2, cy - d.h / 2);
    ctx.imageSmoothingEnabled = true;
};

// 2026-11-21 动态层节流缓存：每 0.1s 重绘一次进离屏缓存，其余帧直接贴图（见 __dynDrawCached）。
function drawSectorWorkstationDynamic(ctx, cx, cy, angle = 0, scale = 1.0) {
    __dynDrawCached(ctx, 'drawSectorWorkstationDynamic', 340, 340, cx, cy, (octx) => drawSectorWorkstationDynamicImpl(octx, cx, cy, angle, scale));
}
function drawSectorWorkstationDynamicImpl(ctx, cx, cy, angle = 0, scale = 1.0) {
    const time = Date.now() * 0.001;
    const R_scr_out = 110, R_scr_in = 94;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    if (scale !== 1.0) ctx.scale(scale, scale);

    // 1. 中央屏幕雷达扫描线
    {
        const midR = (R_scr_out + R_scr_in) / 2;
        ctx.save();
        ctx.translate(0, -midR);
        const sweepA = (time * 2.5) % (Math.PI * 2);
        ctx.strokeStyle = "#34d399";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(sweepA) * 7.5, Math.sin(sweepA) * 7.5);
        ctx.stroke();
        ctx.restore();
    }

    // 2. 左侧屏幕频谱柱
    {
        const midDeg = -22, midRad = midDeg * Math.PI / 180;
        const midR = (R_scr_out + R_scr_in) / 2;
        ctx.save();
        ctx.translate(Math.sin(midRad) * midR, -Math.cos(midRad) * midR);
        ctx.rotate(midRad);
        for (let b = 0; b < 7; b++) {
            const bx = -10 + b * 3.2;
            const hVal = 3 + Math.abs(Math.sin(time * 3 + b * 0.9)) * 8;
            ctx.fillStyle = b === 5 ? "#f59e0b" : "#10b981";
            ctx.fillRect(bx, 4 - hVal, 2, hVal);
        }
        ctx.restore();
    }

    // 3. 左侧操作翼指示灯
    {
        const lAngle = -26 * Math.PI / 180;
        ctx.save();
        ctx.translate(Math.sin(lAngle) * 75, -Math.cos(lAngle) * 75);
        ctx.rotate(lAngle);
        for (let i = 0; i < 4; i++) {
            const bx = -9 + i * 5;
            ctx.fillStyle = (Math.sin(time * 4 + i) > 0) ? "#34d399" : "#022c22";
            ctx.beginPath(); ctx.arc(bx + 1.9, 0.5, 0.6, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
    }

    // 4. 右侧操作翼旋钮指针
    {
        const rAngle = 26 * Math.PI / 180;
        ctx.save();
        ctx.translate(Math.sin(rAngle) * 75, -Math.cos(rAngle) * 75);
        ctx.rotate(rAngle);
        [4, 9].forEach((dx, didx) => {
            const pointerRad = (time * 1.5 + didx * 2) % (Math.PI * 2);
            ctx.strokeStyle = "#38bdf8";
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(dx, -4);
            ctx.lineTo(dx + Math.cos(pointerRad) * 2.8, -4 + Math.sin(pointerRad) * 2.8);
            ctx.stroke();
        });
        ctx.restore();
    }

    ctx.restore();
}
window.drawSectorWorkstationDynamic = drawSectorWorkstationDynamic;

// =====================================================================
// 圆形全包围控制台 (从 Level 8 移植，2026-11-04)
// =====================================================================

// =========================================================
// drawCircularPodWorkstation (migrated from level7_lab.js, 2026-11-05)
// =========================================================
function drawCircularPodWorkstation(ctx, cx, cy, angle = 0, scale = 1.0, freezeTime = 0) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    if (scale !== 1.0) ctx.scale(scale, scale);

    const time = freezeTime ? 0 : Date.now() * 0.001;

    // --- 几何常量 (标准正圆外壳与平直后隔板位置) ---
    const R_out = 62; // 外壳正圆半径
    const R_in = 57;  // 外壳内壁正圆半径 (外壳厚度仅 5px，释放充裕内部空间)
    const y_part = 38; // 平直隔板位于水平 y = 38
    // 在正圆 x^2 + y^2 = 72^2 上，y = 44 时：x = sqrt(72^2 - 44^2) = sqrt(5184 - 1936) = sqrt(3248) ≈ 56.99
    const x_part = 49;
    const door_hw = 16; // 中央进出门洞半宽 19px，净通道宽 38px
    const theta_r = Math.atan2(y_part, x_part);  // ~0.657 rad (37.66°)
    const theta_l = Math.atan2(y_part, -x_part); // ~2.484 rad (142.34°)

    // --- 1. 标准圆形全包围舱内地坪与科技微导轨 (Standard Circular Cabin Floor) ---
    ctx.save();
    ctx.beginPath();
    // 顺时针沿原生标准正圆弧自左后点绕过顶部圆弧至右后点
    ctx.arc(0, 0, R_in, theta_l, Math.PI * 2 + theta_r, false);
    ctx.lineTo(door_hw, y_part);
    ctx.lineTo(-door_hw, y_part);
    ctx.lineTo(-x_part, y_part);
    ctx.closePath();
    ctx.fillStyle = "#061c3a";
    ctx.fill();

    // (已删除：偏心同心圆导轨线)
    ctx.restore();

    // --- 2. 纤薄轻量化标准正圆重型装甲外壳 (Slim Standard Circular Outer Shell: 5px) ---
    ctx.save();
    // 2A. 纤薄外壳本体 (在 R_in 和 R_out 之间形成规整正圆环壁)
    ctx.beginPath();
    ctx.arc(0, 0, R_out, theta_l, Math.PI * 2 + theta_r, false);
    ctx.lineTo(x_part, y_part);
    ctx.arc(0, 0, R_in, Math.PI * 2 + theta_r, theta_l, true);
    ctx.lineTo(-x_part, y_part);
    ctx.closePath();
    const gradShell = ctx.createRadialGradient(0, 0, R_in, 0, 0, R_out);
    gradShell.addColorStop(0, "#031c15");
    gradShell.addColorStop(0.5, "#063e30");
    gradShell.addColorStop(1, "#02120e");
    ctx.fillStyle = gradShell;
    ctx.fill();
    ctx.strokeStyle = "#047857";
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // 2B. 外壳最外沿高亮翡翠科技饰圈 (Precision Outer Ring)
    ctx.beginPath();
    ctx.arc(0, 0, R_out + 0.6, theta_l - 0.01, Math.PI * 2 + theta_r + 0.01, false);
    ctx.strokeStyle = "#10b981";
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // 2C. 外壳内沿金属导轨强化线
    ctx.beginPath();
    ctx.arc(0, 0, R_in, theta_l, Math.PI * 2 + theta_r, false);
    ctx.strokeStyle = "#059669";
    ctx.lineWidth = 1.0;
    ctx.stroke();

    // 2D. 纤薄外壳圆周微型钛合金紧固铆钉 (均匀分布于正圆弧上)
    const totalBolts = 15;
    for (let i = 0; i < totalBolts; i++) {
        const bt = theta_l + (Math.PI * 2 + theta_r - theta_l) * (i / (totalBolts - 1));
        const bx = Math.cos(bt) * (R_out - 2.5);
        const by = Math.sin(bt) * (R_out - 2.5);
        ctx.fillStyle = "#021a14";
        ctx.beginPath(); ctx.arc(bx, by, 1.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#34d399";
        ctx.beginPath(); ctx.arc(bx, by, 0.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    // --- 3. 左右两侧完全顺应外壳曲线排列的操作按钮控制台台面底衬 ---
    // 左控制台弧形台板 (从 phi = -67° 至 -136°)
    const leftDeskS = -Math.PI / 2 - 136 * Math.PI / 180;
    const leftDeskE = -Math.PI / 2 - 67 * Math.PI / 180;
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, 56, leftDeskS, leftDeskE, false);
    ctx.arc(0, 0, 36, leftDeskE, leftDeskS, true);
    ctx.closePath();
    ctx.fillStyle = "#061c3a";
    ctx.fill();
    ctx.strokeStyle = "#075985";
    ctx.lineWidth = 1.0;
    ctx.stroke();

    // 右控制台弧形台板 (从 phi = 67° 至 136°)
    const rightDeskS = -Math.PI / 2 + 67 * Math.PI / 180;
    const rightDeskE = -Math.PI / 2 + 136 * Math.PI / 180;
    ctx.beginPath();
    ctx.arc(0, 0, 56, rightDeskS, rightDeskE, false);
    ctx.arc(0, 0, 36, rightDeskE, rightDeskS, true);
    ctx.closePath();
    ctx.fillStyle = "#061c3a";
    ctx.fill();
    ctx.strokeStyle = "#075985";
    ctx.lineWidth = 1.0;
    ctx.stroke();
    ctx.restore();

    // --- 4. 前部三块连在一起的弧面大屏 ("位于座位前方 排列完全顺着圆形外壳的曲线") ---
    const R_scr_out = 57.0;
    const R_scr_in = 42.0; // 13px 宽屏高度，气势磅礴

    // 三块屏幕各自的弧度定义 (以北向 -PI/2 为中心对称，完全紧贴外壳曲线排列)
    const screens = [
        {
            name: "LEFT_MONITOR",
            startDeg: -65,
            endDeg: -23,
            midDeg: -44,
            hudType: "reactor"
        },
        {
            name: "CENTER_MONITOR",
            startDeg: -20,
            endDeg: 20,
            midDeg: 0,
            hudType: "radar"
        },
        {
            name: "RIGHT_MONITOR",
            startDeg: 23,
            endDeg: 65,
            midDeg: 44,
            hudType: "defense"
        }
    ];

    screens.forEach(scr => {
        const sRad = -Math.PI / 2 + scr.startDeg * Math.PI / 180;
        const eRad = -Math.PI / 2 + scr.endDeg * Math.PI / 180;
        const midRad = scr.midDeg * Math.PI / 180;

        ctx.save();
        // 4A. 屏幕外壳加固边框 (Screen Heavy Bezel)
        ctx.beginPath();
        ctx.arc(0, 0, R_scr_out + 0.8, sRad - 0.015, eRad + 0.015, false);
        ctx.arc(0, 0, R_scr_in - 0.8, eRad + 0.015, sRad - 0.015, true);
        ctx.closePath();
        ctx.fillStyle = "#061c3a";
        ctx.fill();
        ctx.strokeStyle = "#00E5FF";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // 4B. 屏幕活跃显示表面 (Active Phosphor Glass Surface)
        ctx.beginPath();
        ctx.arc(0, 0, R_scr_out, sRad, eRad, false);
        ctx.arc(0, 0, R_scr_in, eRad, sRad, true);
        ctx.closePath();
        const gradScr = ctx.createRadialGradient(0, 0, R_scr_in, 0, 0, R_scr_out);
        gradScr.addColorStop(0, "#061c3a");
        gradScr.addColorStop(0.65, "#0b355c");
        gradScr.addColorStop(1, "#033d2f");
        ctx.fillStyle = gradScr;
        ctx.fill();
        ctx.strokeStyle = "#00CCFF";
        ctx.lineWidth = 1.0;
        ctx.stroke();

        // 4C. 同心同弧度扫描线 (Concentric Scanlines strictly fitting curve)
        ctx.strokeStyle = "rgba(0, 229, 255, 0.22)";
        ctx.lineWidth = 0.7;
        for (let r = R_scr_in + 2; r < R_scr_out - 1.0; r += 2.4) {
            ctx.beginPath();
            ctx.arc(0, 0, r, sRad + 0.02, eRad - 0.02, false);
            ctx.stroke();
        }

        // 4D. 屏幕内部高精切向 HUD 渲染
        const midR = (R_scr_out + R_scr_in) / 2;
        const smx = Math.sin(midRad) * midR;
        const smy = -Math.cos(midRad) * midR;

        ctx.save();
        ctx.translate(smx, smy);
        ctx.rotate(midRad);

        if (scr.hudType === "radar") {
            // === 正中大屏: 战术全景扫描雷达 (Facing Seat Directly) ===
            ctx.strokeStyle = "rgba(0, 229, 255, 0.5)";
            ctx.lineWidth = 0.7;
            ctx.beginPath(); ctx.arc(0, 0, 4.2, 0, Math.PI * 2); ctx.stroke();
            ctx.beginPath(); ctx.arc(0, 0, 2.0, 0, Math.PI * 2); ctx.stroke();

            // 雷达旋转扫描波束
            const sweepA = (time * 2.5) % (Math.PI * 2);
            ctx.strokeStyle = "#00CCFF";
            ctx.lineWidth = 1.0;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(sweepA) * 4.6, Math.sin(sweepA) * 4.6);
            ctx.stroke();

            // 动态敌我识别目标光点
            if (Math.sin(time * 3) > 0) {
                ctx.fillStyle = "#ef4444";
                ctx.fillRect(-2.8, -2.2, 1.2, 1.2);
            }
            ctx.fillStyle = "#00E5FF";
            ctx.fillRect(2.4, 1.6, 1.0, 1.0);

            // 屏幕顶部科技标示
            ctx.font = "bold 3.2px monospace";
            ctx.fillStyle = "#7dd3fc";
            ctx.textAlign = "center";
            ctx.fillText("TACTICAL RADAR", 0, -3.6);

            // 屏幕底部状态与锁定标记
            ctx.font = "bold 2.8px monospace";
            ctx.fillStyle = "#38bdf8";
            ctx.fillText("LOCK: ENGAGED", 0, 4.6);

        } else if (scr.hudType === "reactor") {
            // === 左侧大屏: 反应堆动力流与能量示波波形 ===
            ctx.font = "bold 3.0px monospace";
            ctx.fillStyle = "#00CCFF";
            ctx.textAlign = "center";
            ctx.fillText("REACTOR TELEM", 0, -3.6);

            // 动态实时正弦能量波形
            ctx.strokeStyle = "#00E5FF";
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            for (let px = -12; px <= 12; px += 1.2) {
                const py = Math.sin(time * 4.8 + px * 0.45) * 2.0;
                if (px === -12) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
            }
            ctx.stroke();

            // 4 阶梯动力输出指示条
            const powerBars = [1, 1, 1, Math.sin(time * 2) > 0 ? 1 : 0];
            const pColors = ["#00E5FF", "#00CCFF", "#38bdf8", "#f59e0b"];
            for (let b = 0; b < 4; b++) {
                ctx.fillStyle = powerBars[b] ? pColors[b] : "#0b355c";
                ctx.fillRect(-9 + b * 4.6, 3.4, 3.6, 1.4);
            }

        } else if (scr.hudType === "defense") {
            // === 右侧大屏: 防护力场频谱与加密通信矩阵 ===
            ctx.font = "bold 3.0px monospace";
            ctx.fillStyle = "#38bdf8";
            ctx.textAlign = "center";
            ctx.fillText("SHIELD MATRIX", 0, -3.6);

            // 6 段跳动脉冲均衡柱
            const freqVals = [0.85, 0.45, 0.95, 0.65, 0.8, 0.55];
            for (let f = 0; f < 6; f++) {
                const fh = 1.4 + Math.abs(Math.sin(time * 3.8 + f * 1.2)) * 3.4 * freqVals[f];
                ctx.fillStyle = "#0284c7";
                ctx.fillRect(-10 + f * 3.4, 2.8 - fh, 2.4, fh);
            }

            // 底部防御状态
            ctx.font = "bold 2.8px monospace";
            ctx.fillStyle = "#00E5FF";
            ctx.fillText("SHIELD: 100%", 0, 4.6);
        }

        ctx.restore(); // end local screen content
        ctx.restore(); // end screen clip/stroke
    });

    // 4E. 屏幕间一体化钛合金连接锁扣 ("三块连在一起的屏幕")
    [-21.5 * Math.PI / 180, 21.5 * Math.PI / 180].forEach(jTheta => {
        const jx = Math.sin(jTheta) * ((R_scr_out + R_scr_in) / 2);
        const jy = -Math.cos(jTheta) * ((R_scr_out + R_scr_in) / 2);
        ctx.save();
        ctx.translate(jx, jy);
        ctx.rotate(jTheta);
        ctx.fillStyle = "#0b355c";
        ctx.fillRect(-2.0, -7, 4.0, 14);
        ctx.strokeStyle = "#00CCFF";
        ctx.lineWidth = 1.0;
        ctx.strokeRect(-2.0, -7, 4.0, 14);
        // 连接螺栓
        ctx.fillStyle = "#00E5FF";
        ctx.beginPath(); ctx.arc(0, -4, 0.9, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(0, 4, 0.9, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
    });

    // 4F. 屏幕表面晶体高光斜向弧反光 (Curved Screen Glare Sheen)
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, R_scr_out - 1, -Math.PI / 2 - 0.9, -Math.PI / 2 + 0.9, false);
    ctx.arc(0, 0, R_scr_out - 4, -Math.PI / 2 + 0.9, -Math.PI / 2 - 0.9, true);
    ctx.closePath();
    ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
    ctx.fill();
    ctx.restore();

    // --- 5. 左右两侧完全顺应圆弧曲线排列的控制按钮 ("左右两侧的按钮也要顺着他的曲线排列") ---
    // 5A. 左侧操作翼: 顺应圆形曲率的三排弧形按键组
    // 外弧排 (Radius 62): 5 枚顺弧排列的带背光方形指令按键
    const leftBtnsAngles = [-75, -89, -103, -117, -131];
    const leftBtnColors = ["#00E5FF", "#0284c7", "#f59e0b", "#ef4444", "#38bdf8"];
    leftBtnsAngles.forEach((deg, idx) => {
        const aRad = deg * Math.PI / 180;
        ctx.save();
        ctx.rotate(aRad);
        ctx.translate(0, -52);
    ctx.scale(1.2, 1.2); // 沿法线定位到半径 62
        // 按键底座与键帽
        ctx.fillStyle = "#061c3a";
        ctx.fillRect(-2.4, -2.4, 4.8, 4.8);
        ctx.strokeStyle = "#075985";
        ctx.lineWidth = 0.6;
        ctx.strokeRect(-2.4, -2.4, 4.8, 4.8);
        ctx.fillStyle = leftBtnColors[idx];
        ctx.fillRect(-1.7, -1.7, 3.4, 3.4);
        ctx.restore();
    });

    // 中弧排 (Radius 54): 4 枚顺弧排列的翘板开关 (带脉冲指示灯)
    const leftRockersAngles = [-81, -96, -111, -125];
    leftRockersAngles.forEach((deg, idx) => {
        const aRad = deg * Math.PI / 180;
        ctx.save();
        ctx.rotate(aRad);
        ctx.translate(0, -47);
    ctx.scale(1.2, 1.2);
        ctx.fillStyle = "#061c3a";
        ctx.fillRect(-2.2, -2.8, 4.4, 5.6);
        ctx.strokeStyle = "#064e3b";
        ctx.lineWidth = 0.5;
        ctx.strokeRect(-2.2, -2.8, 4.4, 5.6);
        ctx.fillStyle = (idx % 2 === 0) ? "#075985" : "#0f766e";
        ctx.fillRect(-1.6, -2.2, 3.2, 4.4);
        // 状态微灯
        ctx.fillStyle = (Math.sin(time * 4 + idx) > 0) ? "#00CCFF" : "#0b355c";
        ctx.beginPath(); ctx.arc(0, -1.0, 0.6, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
    });

    // 内弧排 (Radius 46): 3 枚顺弧排列的带安全护盖重型拨动开关
    const leftTogglesAngles = [-88, -104, -120];
    leftTogglesAngles.forEach((deg) => {
        const aRad = deg * Math.PI / 180;
        ctx.save();
        ctx.rotate(aRad);
        ctx.translate(0, -41);
    ctx.scale(1.2, 1.2);
        ctx.fillStyle = "#064e3b";
        ctx.fillRect(-1.6, -1.6, 3.2, 3.2);
        ctx.strokeStyle = "#00E5FF";
        ctx.lineWidth = 0.5;
        ctx.strokeRect(-1.6, -1.6, 3.2, 3.2);
        // 金属拨杆
        ctx.strokeStyle = "#f3f4f6";
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(0, 1.2); ctx.lineTo(0, -1.8);
        ctx.stroke();
        ctx.restore();
    });

    // 5B. 右侧操作翼: 顺应圆形曲率的三排弧形按键组
    // 外弧排 (Radius 62): 顺弧双线性推子电位器与双旋转编码器旋钮
    // 弧形推子滑轨 1 (deg 75 到 89)
    ctx.save();
    const fader1S = -Math.PI / 2 + 74 * Math.PI / 180;
    const fader1E = -Math.PI / 2 + 88 * Math.PI / 180;
    ctx.beginPath(); ctx.arc(0, 0, 62, fader1S, fader1E, false);
    ctx.strokeStyle = "#061c3a"; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.strokeStyle = "#064e3b"; ctx.lineWidth = 0.6; ctx.stroke();
    // 推子滑块 (deg 81)
    ctx.rotate(81 * Math.PI / 180);
    ctx.translate(0, -52);
    ctx.scale(1.2, 1.2);
    ctx.fillStyle = "#00E5FF"; ctx.fillRect(-1.6, -2.4, 3.2, 4.8);
    ctx.fillStyle = "#e0f2fe"; ctx.fillRect(-0.8, -1.4, 1.6, 2.8);
    ctx.restore();

    // 弧形推子滑轨 2 (deg 93 到 107)
    ctx.save();
    const fader2S = -Math.PI / 2 + 93 * Math.PI / 180;
    const fader2E = -Math.PI / 2 + 107 * Math.PI / 180;
    ctx.beginPath(); ctx.arc(0, 0, 62, fader2S, fader2E, false);
    ctx.strokeStyle = "#061c3a"; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.strokeStyle = "#064e3b"; ctx.lineWidth = 0.6; ctx.stroke();
    // 推子滑块 (deg 101)
    ctx.rotate(101 * Math.PI / 180);
    ctx.translate(0, -52);
    ctx.scale(1.2, 1.2);
    ctx.fillStyle = "#00E5FF"; ctx.fillRect(-1.6, -2.4, 3.2, 4.8);
    ctx.fillStyle = "#e0f2fe"; ctx.fillRect(-0.8, -1.4, 1.6, 2.8);
    ctx.restore();

    // 顺弧双高精旋钮 (deg 115 与 127)
    [115, 127].forEach((deg, idx) => {
        ctx.save();
        ctx.rotate(deg * Math.PI / 180);
        ctx.translate(0, -52);
    ctx.scale(1.2, 1.2);
        ctx.fillStyle = "#061c3a";
        ctx.beginPath(); ctx.arc(0, 0, 2.8, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#00E5FF"; ctx.lineWidth = 0.7; ctx.stroke();
        // 旋钮指针
        const pRad = (time * 1.8 + idx * 2.2) % (Math.PI * 2);
        ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 0.9;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(pRad) * 2.4, Math.sin(pRad) * 2.4); ctx.stroke();
        ctx.restore();
    });

    // 中弧排 (Radius 54): 4 枚顺弧排列的战术微动按键
    const rightMicroAngles = [80, 94, 108, 122];
    rightMicroAngles.forEach((deg, idx) => {
        ctx.save();
        ctx.rotate(deg * Math.PI / 180);
        ctx.translate(0, -47);
    ctx.scale(1.2, 1.2);
        ctx.fillStyle = (idx % 2 === 0 ? "#00E5FF" : "#f59e0b");
        ctx.fillRect(-2.0, -1.8, 4.0, 3.6);
        ctx.strokeStyle = "#0b355c"; ctx.lineWidth = 0.5;
        ctx.strokeRect(-2.0, -1.8, 4.0, 3.6);
        ctx.restore();
    });

    // 内弧排 (Radius 46): 大型带黄黑警示圈的红色紧急制动主控按钮 (E-STOP)
    ctx.save();
    ctx.rotate(115 * Math.PI / 180);
    ctx.translate(0, -41);
    ctx.scale(1.2, 1.2);
    // 黄黑相间安全防护座圈
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath(); ctx.arc(0, 0, 4.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#000000";
    ctx.beginPath(); ctx.arc(0, 0, 4.4, 0, Math.PI * 0.5); ctx.lineTo(0, 0); ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, 4.4, Math.PI, Math.PI * 1.5); ctx.lineTo(0, 0); ctx.fill();
    // 红色蘑菇头紧急制动按钮
    ctx.fillStyle = "#ef4444";
    ctx.beginPath(); ctx.arc(0, 0, 3.0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#fee2e2"; ctx.lineWidth = 0.8; ctx.stroke();
    ctx.restore();

    // --- 6. 屏幕后方的机械键盘与操作员滑轮座椅 ("后方是键盘和座位", 靠近控制台，面向北方屏幕) ---
    // 6A. 机械键盘模块
    ctx.save();
    const kbY = -22;
    const kbW = 24;
    const kbH = 11;
    ctx.translate(0, kbY);
    ctx.scale(1.2, 1.2);

    // 键盘底托
    ctx.fillStyle = "#061c3a";
    ctx.fillRect(-kbW / 2 - 1.5, -kbH / 2 - 1.5, kbW + 3, kbH + 3);
    ctx.strokeStyle = "#0c4a6e";
    ctx.lineWidth = 0.9;
    ctx.strokeRect(-kbW / 2 - 1.5, -kbH / 2 - 1.5, kbW + 3, kbH + 3);

    // 机械键盘背光基板
    ctx.fillStyle = "rgba(0, 204, 255, 0.16)";
    ctx.fillRect(-kbW / 2, -kbH / 2, kbW, kbH);

    // 4 排机械键帽
    const keyRows = 4;
    const keyCols = 7;
    const kw = 2.2;
    const kh = 1.6;
    const gapX = 0.8;
    const gapY = 0.7;
    const startKx = -kbW / 2 + 1.2;
    const startKy = -kbH / 2 + 0.9;

    for (let r = 0; r < keyRows; r++) {
        for (let c = 0; c < keyCols; c++) {
            if (r === 3 && (c >= 2 && c <= 4)) continue; // 空格留空
            const kx = startKx + c * (kw + gapX);
            const ky = startKy + r * (kh + gapY);
            ctx.fillStyle = "#052e24";
            ctx.fillRect(kx, ky, kw, kh);
            ctx.fillStyle = (r === 0 && c === 0) ? "#ef4444" : "#00CCFF";
            ctx.fillRect(kx + 0.4, ky + 0.3, kw - 0.8, kh - 0.6);
        }
    }
    // 空格键
    const spaceX = startKx + 2 * (kw + gapX);
    const spaceY = startKy + 3 * (kh + gapY);
    const spaceW = 3 * kw + 2 * gapX;
    ctx.fillStyle = "#064e3b";
    ctx.fillRect(spaceX, spaceY, spaceW, kh);
    ctx.fillStyle = "#7dd3fc";
    ctx.fillRect(spaceX + 0.8, spaceY + 0.3, spaceW - 1.6, kh - 0.6);

    // 触控板
    ctx.fillStyle = "#041d16";
    ctx.fillRect(-4.5, kbH / 2 + 1.6, 9, 3.2);
    ctx.strokeStyle = "#00E5FF";
    ctx.lineWidth = 0.6;
    ctx.strokeRect(-4.5, kbH / 2 + 1.6, 9, 3.2);
    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(-1.5, kbH / 2 + 2.8, 3, 0.8);
    ctx.restore();

    // 6B. 操作员滑轮座椅 (就坐于键盘后方中心，面朝前部屏幕)
    ctx.save();
    const seatY = 10;
    ctx.translate(0, seatY);
    ctx.scale(1.2, 1.2);

    // 五星万向轮金属底座
    ctx.strokeStyle = "#042018";
    ctx.lineWidth = 2.2;
    for (let arm = 0; arm < 5; arm++) {
        const starA = arm * (Math.PI * 2 / 5) - Math.PI / 2;
        const wx = Math.cos(starA) * 12;
        const wy = Math.sin(starA) * 10;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(wx, wy);
        ctx.stroke();
        ctx.fillStyle = "#064e3b";
        ctx.beginPath(); ctx.arc(wx, wy, 1.5, 0, Math.PI * 2); ctx.fill();
    }
    // 气压升降液压中柱
    ctx.fillStyle = "#00E5FF";
    ctx.beginPath(); ctx.arc(0, 0, 2.6, 0, Math.PI * 2); ctx.fill();

    // 坐垫本体
    ctx.fillStyle = "#031712";
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-10, -8, 20, 15, 4); else ctx.rect(-10, -8, 20, 15);
    ctx.fill();
    ctx.strokeStyle = "#075985";
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // 坐垫加厚层与中央双缝线
    ctx.fillStyle = "#064e3b";
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-8, -6, 16, 11, 2.5); else ctx.rect(-8, -6, 16, 11);
    ctx.fill();
    ctx.strokeStyle = "rgba(0, 229, 255, 0.5)";
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(0, -5); ctx.lineTo(0, 4);
    ctx.stroke();

    // 左右两侧扶手
    [-11, 9].forEach(ax => {
        ctx.fillStyle = "#061c3a";
        ctx.fillRect(ax, -6, 2.4, 10);
        ctx.strokeStyle = "#00E5FF";
        ctx.lineWidth = 0.7;
        ctx.strokeRect(ax, -6, 2.4, 10);
        ctx.fillStyle = "#0c4a6e";
        ctx.fillRect(ax + 0.3, -4.5, 1.8, 7);
    });

    // 人体工学高靠背与头枕
    ctx.fillStyle = "#061c3a";
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-9, 4, 18, 9, 3.5); else ctx.rect(-9, 4, 18, 9);
    ctx.fill();
    ctx.strokeStyle = "#00E5FF";
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // 靠背腰托
    ctx.fillStyle = "#044e3b";
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-6, 6.5, 12, 4.5, 2); else ctx.rect(-6, 6.5, 12, 4.5);
    ctx.fill();
    ctx.strokeStyle = "#00CCFF";
    ctx.lineWidth = 0.7;
    ctx.stroke();

    ctx.restore(); // end seat

    // --- 7. 座位后方蓝色玻璃质感平直隔板 ("隔板做的基本没问题 但是要改成蓝色玻璃质感的") ---
    // 【核心规范】: 隔板本身严格保持平直横线，绝非弧形！全面换装科技通透蓝玻璃质感
    ctx.save();

    // 7A. 中央门洞通道地坪导向耐磨板 (Blue Tech Walk-in Entrance Threshold)
    ctx.fillStyle = "#031726";
    ctx.fillRect(-door_hw, y_part - 2.5, door_hw * 2, 5.0);
    ctx.strokeStyle = "#0284c7";
    ctx.lineWidth = 1.0;
    ctx.strokeRect(-door_hw, y_part - 2.5, door_hw * 2, 5.0);

    // 门洞进入导向箭头 (Blue Entry Chevron Decals: ▲ ▲ ▲)
    ctx.fillStyle = "#38bdf8";
    [-8, 0, 8].forEach(arrX => {
        ctx.beginPath();
        ctx.moveTo(arrX, y_part - 1.4);
        ctx.lineTo(arrX - 2.4, y_part + 1.4);
        ctx.lineTo(arrX + 2.4, y_part + 1.4);
        ctx.closePath();
        ctx.fill();
    });

    // 7B. 左侧平直蓝色玻璃隔板面板 (Left Straight Blue Glass Panel: x from -x_part to -door_hw, y = y_part)
    const glassThickness = 5.0;
    const lGlassW = x_part - door_hw; // 57 - 19 = 38px

    // 左侧通透纯正科技蓝玻璃本体渐变
    const gradBlueL = ctx.createLinearGradient(-x_part, y_part - glassThickness / 2, -door_hw, y_part + glassThickness / 2);
    gradBlueL.addColorStop(0, "rgba(56, 189, 248, 0.75)");  // 顶部天蓝高光边缘
    gradBlueL.addColorStop(0.25, "rgba(14, 165, 233, 0.45)"); // 清透蔚蓝主体
    gradBlueL.addColorStop(0.75, "rgba(30, 64, 175, 0.40)");  // 宝石深蓝核心
    gradBlueL.addColorStop(1, "rgba(96, 165, 250, 0.70)");   // 底部电光蓝边
    ctx.fillStyle = gradBlueL;
    ctx.fillRect(-x_part, y_part - glassThickness / 2, lGlassW, glassThickness);

    // 左隔板顶部平直蓝钛金属固定导轨 (Straight Top Blue Rail)
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-x_part, y_part - glassThickness / 2);
    ctx.lineTo(-door_hw, y_part - glassThickness / 2);
    ctx.stroke();

    // 左隔板底部平直钴蓝锁止底梁 (Straight Bottom Cobalt Rail)
    ctx.strokeStyle = "#1d4ed8";
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(-x_part, y_part + glassThickness / 2);
    ctx.lineTo(-door_hw, y_part + glassThickness / 2);
    ctx.stroke();

    // 纯平直 45 度亮白水晶镜面反光斜线 (Crisp Specular Reflection Streaks)
    ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-48, y_part + glassThickness / 2);
    ctx.lineTo(-42, y_part - glassThickness / 2);
    ctx.stroke();

    ctx.strokeStyle = "rgba(186, 230, 253, 0.90)";
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(-33, y_part + glassThickness / 2);
    ctx.lineTo(-27, y_part - glassThickness / 2);
    ctx.stroke();

    // 内部平直蓝色激光防撞指示中线 (Internal Blue Refraction Line)
    ctx.strokeStyle = "rgba(56, 189, 248, 0.85)";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-x_part, y_part);
    ctx.lineTo(-door_hw, y_part);
    ctx.stroke();

    // 7C. 右侧平直蓝色玻璃隔板面板 (Right Straight Blue Glass Panel: x from door_hw to x_part, y = y_part)
    const rGlassW = x_part - door_hw; // 38px

    // 右侧通透纯正科技蓝玻璃本体渐变
    const gradBlueR = ctx.createLinearGradient(door_hw, y_part - glassThickness / 2, x_part, y_part + glassThickness / 2);
    gradBlueR.addColorStop(0, "rgba(56, 189, 248, 0.70)");
    gradBlueR.addColorStop(0.25, "rgba(30, 64, 175, 0.40)");
    gradBlueR.addColorStop(0.75, "rgba(14, 165, 233, 0.45)");
    gradBlueR.addColorStop(1, "rgba(96, 165, 250, 0.75)");
    ctx.fillStyle = gradBlueR;
    ctx.fillRect(door_hw, y_part - glassThickness / 2, rGlassW, glassThickness);

    // 右隔板顶部平直导轨
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(door_hw, y_part - glassThickness / 2);
    ctx.lineTo(x_part, y_part - glassThickness / 2);
    ctx.stroke();

    // 右隔板底部平直底梁
    ctx.strokeStyle = "#1d4ed8";
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(door_hw, y_part + glassThickness / 2);
    ctx.lineTo(x_part, y_part + glassThickness / 2);
    ctx.stroke();

    // 右隔板表面平直 45 度反光斜线
    ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(27, y_part + glassThickness / 2);
    ctx.lineTo(33, y_part - glassThickness / 2);
    ctx.stroke();

    ctx.strokeStyle = "rgba(186, 230, 253, 0.90)";
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(42, y_part + glassThickness / 2);
    ctx.lineTo(48, y_part - glassThickness / 2);
    ctx.stroke();

    // 内部平直蓝色激光防撞指示中线
    ctx.strokeStyle = "rgba(56, 189, 248, 0.85)";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(door_hw, y_part);
    ctx.lineTo(x_part, y_part);
    ctx.stroke();

    // 7D. 四根重型金属圆柱立柱与蓝光安全感应器 (Four Stanchion Posts with Blue LED Rings)
    // 坐标: 外左端 (-57, 44)、门洞左立柱 (-19, 44)、门洞右立柱 (19, 44)、外右端 (57, 44)
    const stanchions = [-x_part, -door_hw, door_hw, x_part];
    stanchions.forEach((sx, idx) => {
        // 立柱金属基座
        ctx.fillStyle = "#061c3a";
        ctx.beginPath(); ctx.arc(sx, y_part, 3.4, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#1e3a8a";
        ctx.lineWidth = 1;
        ctx.stroke();

        // 不锈钢镀铬圆芯
        ctx.fillStyle = "#93c5fd";
        ctx.beginPath(); ctx.arc(sx, y_part, 2.0, 0, Math.PI * 2); ctx.fill();

        // 门洞两侧立柱蓝色安全红外感应光圈 (Blue Optical Trip-Beam Sensor)
        if (idx === 1 || idx === 2) {
            ctx.fillStyle = (Math.sin(time * 3.5) > 0) ? "#38bdf8" : "#0284c7";
            ctx.beginPath(); ctx.arc(sx, y_part, 1.0, 0, Math.PI * 2); ctx.fill();
        }
    });

    ctx.restore(); // end blue straight glass partition

    ctx.restore(); // end drawCircularPodWorkstation
}
window.drawCircularPodWorkstation = drawCircularPodWorkstation;

// ===== 动静分离优化 (2026-11-05)：圆形舱动态元素每帧重画 =====

// =========================================================
// drawCircularPodWorkstationDynamic (migrated from level7_lab.js, 2026-11-05)
// =========================================================
// 2026-11-21 动态层节流缓存：每 0.1s 重绘一次进离屏缓存，其余帧直接贴图（见 __dynDrawCached）。
function drawCircularPodWorkstationDynamic(ctx, cx, cy, angle = 0, scale = 1.0) {
    __dynDrawCached(ctx, 'drawCircularPodWorkstationDynamic', 320, 320, cx, cy, (octx) => drawCircularPodWorkstationDynamicImpl(octx, cx, cy, angle, scale));
}
function drawCircularPodWorkstationDynamicImpl(ctx, cx, cy, angle = 0, scale = 1.0) {
    const time = Date.now() * 0.001;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    if (scale !== 1.0) ctx.scale(scale, scale);

    // 屏幕定义（与主函数一致，用于定位动态元素）
    const screens = [
        { name: "LEFT_MONITOR", startDeg: -65, endDeg: -23, midDeg: -44, hudType: "reactor" },
        { name: "CENTER_MONITOR", startDeg: -20, endDeg: 20, midDeg: 0, hudType: "radar" },
        { name: "RIGHT_MONITOR", startDeg: 23, endDeg: 65, midDeg: 44, hudType: "defense" }
    ];

    // --- 动态 1-5：三块屏幕的 HUD 动画 ---
    screens.forEach(scr => {
        const midRad = scr.midDeg * Math.PI / 180;
        const R_scr_out = 57, R_scr_in = 42;
        const midR = (R_scr_out + R_scr_in) / 2;
        const smx = Math.sin(midRad) * midR;
        const smy = -Math.cos(midRad) * midR;

        ctx.save();
        ctx.translate(smx, smy);
        ctx.rotate(midRad);

        if (scr.hudType === "radar") {
            // 动态1：雷达旋转扫描波束
            const sweepA = (time * 2.5) % (Math.PI * 2);
            ctx.strokeStyle = "#00CCFF";
            ctx.lineWidth = 1.0;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(sweepA) * 4.6, Math.sin(sweepA) * 4.6);
            ctx.stroke();

            // 动态2：敌我识别目标光点闪烁
            if (Math.sin(time * 3) > 0) {
                ctx.fillStyle = "#ef4444";
                ctx.fillRect(-2.8, -2.2, 1.2, 1.2);
            }
        } else if (scr.hudType === "reactor") {
            // 动态3：实时正弦能量波形
            ctx.strokeStyle = "#00E5FF";
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            for (let px = -12; px <= 12; px += 1.2) {
                const py = Math.sin(time * 4.8 + px * 0.45) * 2.0;
                if (px === -12) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
            }
            ctx.stroke();

            // 动态4：4阶梯动力输出指示条
            const powerBars = [1, 1, 1, Math.sin(time * 2) > 0 ? 1 : 0];
            const pColors = ["#00E5FF", "#00CCFF", "#38bdf8", "#f59e0b"];
            for (let b = 0; b < 4; b++) {
                ctx.fillStyle = powerBars[b] ? pColors[b] : "#0b355c";
                ctx.fillRect(-9 + b * 4.6, 3.4, 3.6, 1.4);
            }
        } else if (scr.hudType === "defense") {
            // 动态5：6段跳动脉冲均衡柱
            const freqVals = [0.85, 0.45, 0.95, 0.65, 0.8, 0.55];
            for (let f = 0; f < 6; f++) {
                const fh = 1.4 + Math.abs(Math.sin(time * 3.8 + f * 1.2)) * 3.4 * freqVals[f];
                ctx.fillStyle = "#0284c7";
                ctx.fillRect(-10 + f * 3.4, 2.8 - fh, 2.4, fh);
            }
        }

        ctx.restore();
    });

    // --- 动态6：翘板开关状态微灯 ---
    const leftRockersAngles = [-81, -96, -111, -125];
    leftRockersAngles.forEach((deg, idx) => {
        const aRad = deg * Math.PI / 180;
        ctx.save();
        ctx.rotate(aRad);
        ctx.translate(0, -47);
        ctx.scale(1.2, 1.2);
        // 状态微灯（只画动态部分，静态底座在缓存里）
        ctx.fillStyle = (Math.sin(time * 4 + idx) > 0) ? "#00CCFF" : "#0b355c";
        ctx.beginPath(); ctx.arc(0, -1.0, 0.6, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
    });

    // --- 动态7：旋钮指针 ---
    [115, 127].forEach((deg, idx) => {
        ctx.save();
        ctx.rotate(deg * Math.PI / 180);
        ctx.translate(0, -52);
        ctx.scale(1.2, 1.2);
        // 旋钮指针（只画动态部分）
        const pRad = (time * 1.8 + idx * 2.2) % (Math.PI * 2);
        ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 0.9;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(pRad) * 2.4, Math.sin(pRad) * 2.4); ctx.stroke();
        ctx.restore();
    });

    // --- 动态8：隔断立柱红外感应光圈 ---
    const y_part = 38;
    const door_hw = 16;
    const x_part = 49;
    const stanchions = [-x_part, -door_hw, door_hw, x_part];
    stanchions.forEach((sx, idx) => {
        if (idx === 1 || idx === 2) {
            ctx.fillStyle = (Math.sin(time * 3.5) > 0) ? "#38bdf8" : "#0284c7";
            ctx.beginPath(); ctx.arc(sx, y_part, 1.0, 0, Math.PI * 2); ctx.fill();
        }
    });

    ctx.restore();
}
window.drawCircularPodWorkstationDynamic = drawCircularPodWorkstationDynamic;


// =========================================================
// drawTripleCubicleWorkstation (migrated from level7_lab.js, 2026-11-05)
// =========================================================
function drawTripleCubicleWorkstation(ctx, cx, cy, angle = 0, scale = 1.0, freezeTime = 0) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    if (scale !== 1.0) ctx.scale(scale, scale);

    const time = freezeTime ? 0 : Date.now() * 0.001;

    // --- 几何与尺寸常量 (精确 2.2016 倍原正圆控制台，严格控制在 2.2 倍左右) ---
    // 原正圆外壳直径 124px，2.2016 倍 = 273px (轴间距 91px)
    const totalW = 273;
    const halfW = totalW / 2; // 136.5
    const bayPitch = 91;      // 每个隔间轴间距 91px (3个隔间刚好 273px)
    const bayOffsets = [-bayPitch, 0, bayPitch]; // 三个隔间中心 x 坐标: -91, 0, 91
    const partitionX = [-136.5, -45.5, 45.5, 136.5]; // 4 根隔断侧壁 x 坐标
    const partYTop = -49;                        // 隔断墙顶端 (北部前沿)
    const partYBottom = 48;                      // 隔断墙底端 (南部进出口)
    const deskYTop = -29;                        // 桌面北沿
    const deskYBottom = 5;                       // 桌面南沿 (深度 34px)

    // --- 1. 三隔间整体地坪底衬与科技防静电耐磨地席 ---
    ctx.save();
    ctx.fillStyle = "#020f0b";
    ctx.fillRect(-halfW - 2, partYTop - 2, totalW + 4, (partYBottom - partYTop) + 4);
    ctx.strokeStyle = "#064e3b";
    ctx.lineWidth = 1.0;
    ctx.strokeRect(-halfW - 2, partYTop - 2, totalW + 4, (partYBottom - partYTop) + 4);

    // 三个隔间各自的坐席地坪微导轨与边缘警示线
    bayOffsets.forEach(bx => {
        ctx.fillStyle = "#031712";
        ctx.fillRect(bx - 39.5, deskYBottom + 2, 79, partYBottom - deskYBottom - 4);
        ctx.strokeStyle = "rgba(16, 185, 129, 0.15)";
        ctx.lineWidth = 0.8;
        ctx.strokeRect(bx - 39.5, deskYBottom + 2, 79, partYBottom - deskYBottom - 4);

        for (let gy = deskYBottom + 8; gy < partYBottom - 4; gy += 6) {
            ctx.beginPath();
            ctx.moveTo(bx - 33, gy);
            ctx.lineTo(bx + 33, gy);
            ctx.strokeStyle = "rgba(16, 185, 129, 0.08)";
            ctx.lineWidth = 0.6;
            ctx.stroke();
        }
    });
    ctx.restore();

    // --- 2. 三隔间贯通桌面底板与前部主梁框架 ---
    ctx.save();
    // 前部主梁 (Bulkhead Beam)
    ctx.fillStyle = "#01140e";
    ctx.fillRect(-halfW - 1, partYTop, totalW + 2, 6);
    ctx.strokeStyle = "#047857";
    ctx.lineWidth = 1.4;
    ctx.strokeRect(-halfW - 1, partYTop, totalW + 2, 6);

    ctx.strokeStyle = "#10b981";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-halfW, partYTop + 3);
    ctx.lineTo(halfW, partYTop + 3);
    ctx.stroke();

    // 三隔间碳纤维军工翡翠科技台面 (Desk Counter Surface)
    bayOffsets.forEach((bx, bIdx) => {
        const deskX = bx - 43.5;
        const deskW = 87;
        const deskH = deskYBottom - deskYTop;

        const gradDesk = ctx.createLinearGradient(0, deskYTop, 0, deskYBottom);
        gradDesk.addColorStop(0, "#031d16");
        gradDesk.addColorStop(0.5, "#062b21");
        gradDesk.addColorStop(1, "#021611");
        ctx.fillStyle = gradDesk;
        ctx.fillRect(deskX, deskYTop, deskW, deskH);

        ctx.strokeStyle = "#047857";
        ctx.lineWidth = 1.0;
        ctx.strokeRect(deskX, deskYTop, deskW, deskH);

        // 桌面南侧金属包边与微发光翡翠导光条
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(deskX, deskYBottom - 1.5, deskW, 2.5);
        ctx.fillStyle = "#10b981";
        ctx.fillRect(deskX + 2, deskYBottom, deskW - 4, 1.0);

        // 线缆收纳孔
        [-35, 35].forEach(gx => {
            ctx.fillStyle = "#010a07";
            ctx.beginPath();
            ctx.arc(bx + gx, deskYTop + 4.5, 2.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = "#064e3b";
            ctx.lineWidth = 0.6;
            ctx.stroke();
        });

        // 桌面编号
        ctx.font = "bold 3.5px monospace";
        ctx.fillStyle = "rgba(52, 211, 153, 0.4)";
        ctx.textAlign = "left";
        ctx.fillText(`TAC-BAY 0${bIdx + 1}`, deskX + 4, deskYTop + 6);
    });
    ctx.restore();

    // --- 3. 逐个隔间核心内装：每个隔间前部3连屏 + 键盘 + 左右控制按钮 + 座位 ---
    bayOffsets.forEach((bx, bIdx) => {
        ctx.save();
        ctx.translate(bx, 0);

        // 3A. 前部三个连在一起的屏幕 (Three Connected Screens side-by-side, 明显做大至 27.5 x 16.5)
        const scrW = 27.5;
        const scrH = 16.5;
        const scrY = -44.0;
        const scrConfigs = [
            { id: "L", sx: -28.0 },
            { id: "C", sx: 0 },
            { id: "R", sx: 28.0 }
        ];

        scrConfigs.forEach((scr, sIdx) => {
            const scx = scr.sx;

            // 屏幕边框
            ctx.fillStyle = "#01120d";
            ctx.fillRect(scx - scrW / 2 - 0.8, scrY - 0.8, scrW + 1.6, scrH + 1.6);
            ctx.strokeStyle = (bIdx === 1) ? "#00E5FF" : "#10b981";
            ctx.lineWidth = 1.0;
            ctx.strokeRect(scx - scrW / 2 - 0.8, scrY - 0.8, scrW + 1.6, scrH + 1.6);

            // 屏幕玻璃面
            const gradScr = ctx.createLinearGradient(scx - scrW / 2, scrY, scx + scrW / 2, scrY + scrH);
            if (bIdx === 1) {
                gradScr.addColorStop(0, "#031d2e");
                gradScr.addColorStop(0.65, "#072b3b");
                gradScr.addColorStop(1, "#021622");
            } else {
                gradScr.addColorStop(0, "#021a14");
                gradScr.addColorStop(0.65, "#042c22");
                gradScr.addColorStop(1, "#02130e");
            }
            ctx.fillStyle = gradScr;
            ctx.fillRect(scx - scrW / 2, scrY, scrW, scrH);

            ctx.strokeStyle = (bIdx === 1) ? "rgba(0, 229, 255, 0.7)" : "rgba(16, 185, 129, 0.7)";
            ctx.lineWidth = 0.6;
            ctx.strokeRect(scx - scrW / 2, scrY, scrW, scrH);

            ctx.save();
            ctx.beginPath();
            ctx.rect(scx - scrW / 2, scrY, scrW, scrH);
            ctx.clip();

            // 细密扫描线
            ctx.strokeStyle = (bIdx === 1) ? "rgba(0, 229, 255, 0.12)" : "rgba(16, 185, 129, 0.12)";
            ctx.lineWidth = 0.5;
            for (let ly = scrY + 1.5; ly < scrY + scrH; ly += 2.0) {
                ctx.beginPath();
                ctx.moveTo(scx - scrW / 2, ly);
                ctx.lineTo(scx + scrW / 2, ly);
                ctx.stroke();
            }

            // 战术 HUD
            if (bIdx === 0) {
                // 左隔间: 通信、频谱与扇区雷达
                if (sIdx === 0) {
                    for (let b = 0; b < 6; b++) {
                        const bxBar = scx - 10 + b * 3.4;
                        const hVal = 2.0 + Math.abs(Math.sin(time * 3.2 + b * 1.1)) * 7.5;
                        ctx.fillStyle = (b === 4) ? "#f59e0b" : "#10b981";
                        ctx.fillRect(bxBar, scrY + scrH - 2 - hVal, 2.2, hVal);
                    }
                    ctx.font = "bold 2.6px monospace";
                    ctx.fillStyle = "#34d399";
                    ctx.textAlign = "center";
                    ctx.fillText("SPEC-RF", scx, scrY + 3.5);
                } else if (sIdx === 1) {
                    ctx.strokeStyle = "rgba(52, 211, 153, 0.6)";
                    ctx.lineWidth = 0.7;
                    ctx.beginPath(); ctx.arc(scx, scrY + scrH / 2, 4.5, 0, Math.PI * 2); ctx.stroke();
                    ctx.beginPath(); ctx.arc(scx, scrY + scrH / 2, 2.2, 0, Math.PI * 2); ctx.stroke();
                    ctx.beginPath();
                    ctx.moveTo(scx - 5.5, scrY + scrH / 2); ctx.lineTo(scx + 5.5, scrY + scrH / 2);
                    ctx.moveTo(scx, scrY + scrH / 2 - 5.5); ctx.lineTo(scx, scrY + scrH / 2 + 5.5);
                    ctx.stroke();
                    const sw = (time * 2.8) % (Math.PI * 2);
                    ctx.strokeStyle = "#34d399";
                    ctx.lineWidth = 1.0;
                    ctx.beginPath();
                    ctx.moveTo(scx, scrY + scrH / 2);
                    ctx.lineTo(scx + Math.cos(sw) * 4.8, scrY + scrH / 2 + Math.sin(sw) * 4.8);
                    ctx.stroke();
                    ctx.fillStyle = "#38bdf8";
                    ctx.fillRect(scx - 2.5, scrY + scrH / 2 - 2, 1.2, 1.2);
                } else {
                    ctx.font = "bold 2.6px monospace";
                    ctx.fillStyle = "#38bdf8";
                    ctx.textAlign = "center";
                    ctx.fillText("UPLINK: 99%", scx, scrY + 3.5);
                    ctx.strokeStyle = "#10b981";
                    ctx.lineWidth = 0.8;
                    ctx.beginPath();
                    for (let wx = -10; wx <= 10; wx += 1.5) {
                        const wy = Math.sin(time * 4.0 + wx * 0.4) * 2.2;
                        if (wx === -10) ctx.moveTo(scx + wx, scrY + scrH / 2 + 1 + wy);
                        else ctx.lineTo(scx + wx, scrY + scrH / 2 + 1 + wy);
                    }
                    ctx.stroke();
                }
            } else if (bIdx === 1) {
                // 中隔间: 反应堆核心、主控准星与防御护盾
                if (sIdx === 0) {
                    ctx.font = "bold 2.6px monospace";
                    ctx.fillStyle = "#00E5FF";
                    ctx.textAlign = "center";
                    ctx.fillText("REACTOR", scx, scrY + 3.5);
                    ctx.strokeStyle = "#38bdf8";
                    ctx.lineWidth = 0.9;
                    ctx.beginPath();
                    for (let rx = -10; rx <= 10; rx += 1.5) {
                        const ry = Math.cos(time * 5.0 + rx * 0.5) * 2.5;
                        if (rx === -10) ctx.moveTo(scx + rx, scrY + scrH / 2 + 1 + ry);
                        else ctx.lineTo(scx + rx, scrY + scrH / 2 + 1 + ry);
                    }
                    ctx.stroke();
                    ctx.fillStyle = "#10b981";
                    ctx.fillRect(scx - 8, scrY + scrH - 3.5, 4, 1.5);
                    ctx.fillRect(scx - 2, scrY + scrH - 3.5, 4, 1.5);
                    ctx.fillStyle = "#f59e0b";
                    ctx.fillRect(scx + 4, scrY + scrH - 3.5, 4, 1.5);
                } else if (sIdx === 1) {
                    ctx.strokeStyle = "#00E5FF";
                    ctx.lineWidth = 0.8;
                    ctx.strokeRect(scx - 4.5, scrY + scrH / 2 - 4, 9, 8);
                    ctx.beginPath();
                    ctx.moveTo(scx - 7, scrY + scrH / 2); ctx.lineTo(scx + 7, scrY + scrH / 2);
                    ctx.moveTo(scx, scrY + scrH / 2 - 5); ctx.lineTo(scx, scrY + scrH / 2 + 5);
                    ctx.stroke();
                    if (Math.sin(time * 4) > 0) {
                        ctx.fillStyle = "#ef4444";
                        ctx.fillRect(scx - 1.2, scrY + scrH / 2 - 1.2, 2.4, 2.4);
                    }
                    ctx.font = "bold 2.4px monospace";
                    ctx.fillStyle = "#7dd3fc";
                    ctx.textAlign = "center";
                    ctx.fillText("TARGET: LOCK", scx, scrY + scrH - 2);
                } else {
                    ctx.font = "bold 2.6px monospace";
                    ctx.fillStyle = "#38bdf8";
                    ctx.textAlign = "center";
                    ctx.fillText("SHIELD: 100%", scx, scrY + 3.5);
                    const sBars = [1, 1, 1, 1, Math.sin(time * 2.5) > 0 ? 1 : 0];
                    for (let sb = 0; sb < 5; sb++) {
                        ctx.fillStyle = sBars[sb] ? "#00E5FF" : "#0c4a6e";
                        ctx.fillRect(scx - 9 + sb * 3.8, scrY + scrH / 2, 3.0, 3.5);
                    }
                }
            } else {
                // 右隔间: 无人机、防火墙与供电
                if (sIdx === 0) {
                    ctx.strokeStyle = "#10b981";
                    ctx.lineWidth = 0.7;
                    ctx.strokeRect(scx - 6, scrY + 3.5, 12, 7);
                    ctx.fillStyle = "#34d399";
                    ctx.beginPath(); ctx.arc(scx - 3, scrY + 6, 1, 0, Math.PI * 2); ctx.fill();
                    ctx.beginPath(); ctx.arc(scx + 3, scrY + 8, 1, 0, Math.PI * 2); ctx.fill();
                    ctx.font = "bold 2.4px monospace";
                    ctx.fillStyle = "#6ee7b7";
                    ctx.textAlign = "center";
                    ctx.fillText("DRONE: 02", scx, scrY + scrH - 1.5);
                } else if (sIdx === 1) {
                    ctx.font = "bold 2.6px monospace";
                    ctx.fillStyle = "#10b981";
                    ctx.textAlign = "center";
                    ctx.fillText("FIREWALL: OK", scx, scrY + 3.5);
                    for (let cxp = -8; cxp <= 8; cxp += 4) {
                        for (let cyp = scrY + 5; cyp <= scrY + scrH - 3; cyp += 2.5) {
                            ctx.fillStyle = (Math.sin(time * 4 + cxp + cyp) > 0) ? "#34d399" : "#064e3b";
                            ctx.fillRect(scx + cxp, cyp, 1.8, 1.2);
                        }
                    }
                } else {
                    ctx.font = "bold 2.6px monospace";
                    ctx.fillStyle = "#f59e0b";
                    ctx.textAlign = "center";
                    ctx.fillText("GRID: 480V", scx, scrY + 3.5);
                    ctx.strokeStyle = "#f59e0b";
                    ctx.lineWidth = 0.9;
                    ctx.beginPath();
                    ctx.arc(scx, scrY + scrH / 2 + 1.5, 3.5, Math.PI * 0.8, Math.PI * 2.2);
                    ctx.stroke();
                    const pA = Math.PI * 0.8 + Math.abs(Math.sin(time * 2.2)) * Math.PI * 1.4;
                    ctx.beginPath();
                    ctx.moveTo(scx, scrY + scrH / 2 + 1.5);
                    ctx.lineTo(scx + Math.cos(pA) * 3.2, scrY + scrH / 2 + 1.5 + Math.sin(pA) * 3.2);
                    ctx.stroke();
                }
            }

            // 玻璃斜高光
            ctx.fillStyle = "rgba(255, 255, 255, 0.10)";
            ctx.beginPath();
            ctx.moveTo(scx - scrW / 2 + 2, scrY);
            ctx.lineTo(scx - scrW / 2 + 7, scrY);
            ctx.lineTo(scx - scrW / 2 + 1, scrY + scrH);
            ctx.lineTo(scx - scrW / 2 - 4, scrY + scrH);
            ctx.closePath();
            ctx.fill();

            ctx.restore();
        });

        // 铰链连接扣
        [-14.0, 14.0].forEach(jx => {
            ctx.fillStyle = "#031d16";
            ctx.fillRect(jx - 1.5, scrY + 1, 3.0, scrH - 2);
            ctx.strokeStyle = (bIdx === 1) ? "#00E5FF" : "#10b981";
            ctx.lineWidth = 0.8;
            ctx.strokeRect(jx - 1.5, scrY + 1, 3.0, scrH - 2);
            ctx.fillStyle = "#93c5fd";
            ctx.beginPath(); ctx.arc(jx, scrY + 3.5, 0.7, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(jx, scrY + scrH - 3.5, 0.7, 0, Math.PI * 2); ctx.fill();
        });

        // 3B. 屏幕后方中央机械键盘 ("屏幕后是键盘")
        const kbY = -14.0;
        const kbW = 24.0;
        const kbH = 11.5;

        ctx.fillStyle = "#021711";
        ctx.fillRect(-kbW / 2 - 1.2, kbY - kbH / 2 - 1.2, kbW + 2.4, kbH + 2.4);
        ctx.strokeStyle = "#064e3b";
        ctx.lineWidth = 0.8;
        ctx.strokeRect(-kbW / 2 - 1.2, kbY - kbH / 2 - 1.2, kbW + 2.4, kbH + 2.4);

        ctx.fillStyle = (bIdx === 1) ? "rgba(0, 229, 255, 0.16)" : "rgba(16, 185, 129, 0.16)";
        ctx.fillRect(-kbW / 2, kbY - kbH / 2, kbW, kbH);

        const kRows = 4;
        const kCols = 7;
        const kw = 2.2;
        const kh = 1.7;
        const gx = 0.8;
        const gy = 0.7;
        const startKx = -kbW / 2 + 1.2;
        const startKy = kbY - kbH / 2 + 0.9;

        for (let r = 0; r < kRows; r++) {
            for (let c = 0; c < kCols; c++) {
                if (r === 3 && (c >= 2 && c <= 4)) continue;
                const kx = startKx + c * (kw + gx);
                const ky = startKy + r * (kh + gy);
                ctx.fillStyle = "#031c15";
                ctx.fillRect(kx, ky, kw, kh);
                ctx.fillStyle = (r === 0 && c === 0) ? "#ef4444" : ((bIdx === 1) ? "#00E5FF" : "#34d399");
                ctx.fillRect(kx + 0.3, ky + 0.3, kw - 0.6, kh - 0.6);
            }
        }
        const spX = startKx + 2 * (kw + gx);
        const spY = startKy + 3 * (kh + gy);
        const spW = 3 * kw + 2 * gx;
        ctx.fillStyle = "#064e3b";
        ctx.fillRect(spX, spY, spW, kh);
        ctx.fillStyle = (bIdx === 1) ? "#7dd3fc" : "#6ee7b7";
        ctx.fillRect(spX + 0.6, spY + 0.3, spW - 1.2, kh - 0.6);

        ctx.fillStyle = "#02120e";
        ctx.fillRect(-4.5, kbY + kbH / 2 + 1.5, 9.0, 3.0);
        ctx.strokeStyle = (bIdx === 1) ? "#00E5FF" : "#10b981";
        ctx.lineWidth = 0.5;
        ctx.strokeRect(-4.5, kbY + kbH / 2 + 1.5, 9.0, 3.0);
        ctx.fillStyle = "#38bdf8";
        ctx.fillRect(-1.5, kbY + kbH / 2 + 2.6, 3.0, 0.8);

        // 3C. 键盘左右两侧的多排控制按钮 ("键盘左右两侧有按钮")
        // 左侧操作面板
        const lpX = -27.0;
        const lpY = -13.0;
        const lpW = 19.0;
        const lpH = 20.0;

        ctx.fillStyle = "#021711";
        ctx.fillRect(lpX - lpW / 2, lpY - lpH / 2, lpW, lpH);
        ctx.strokeStyle = "#064e3b";
        ctx.lineWidth = 0.9;
        ctx.strokeRect(lpX - lpW / 2, lpY - lpH / 2, lpW, lpH);

        const lBtnColors = ["#10b981", "#06b6d4", "#f59e0b"];
        for (let i = 0; i < 3; i++) {
            const bxBtn = lpX - 6.5 + i * 5.0;
            const byBtn = lpY - 7.0;
            ctx.fillStyle = "#01120d";
            ctx.fillRect(bxBtn, byBtn, 3.6, 3.6);
            ctx.fillStyle = lBtnColors[i];
            ctx.fillRect(bxBtn + 0.5, byBtn + 0.5, 2.6, 2.6);
        }

        for (let i = 0; i < 3; i++) {
            const rxBtn = lpX - 6.5 + i * 5.0;
            const ryBtn = lpY - 1.0;
            ctx.fillStyle = "#01120d";
            ctx.fillRect(rxBtn, ryBtn, 3.6, 4.2);
            ctx.strokeStyle = "#047857";
            ctx.lineWidth = 0.5;
            ctx.strokeRect(rxBtn, ryBtn, 3.6, 4.2);
            ctx.fillStyle = (i % 2 === 0) ? "#075985" : "#047857";
            ctx.fillRect(rxBtn + 0.4, ryBtn + 0.4, 2.8, 3.4);
            ctx.fillStyle = (Math.sin(time * 4.0 + i + bIdx) > 0) ? "#34d399" : "#022c22";
            ctx.beginPath(); ctx.arc(rxBtn + 1.8, ryBtn + 1.2, 0.6, 0, Math.PI * 2); ctx.fill();
        }

        [-4, 4].forEach(tx => {
            const tbx = lpX + tx;
            const tby = lpY + 5.5;
            ctx.fillStyle = "#064e3b";
            ctx.fillRect(tbx - 1.5, tby - 1.5, 3.0, 3.0);
            ctx.strokeStyle = "#10b981";
            ctx.lineWidth = 0.5;
            ctx.strokeRect(tbx - 1.5, tby - 1.5, 3.0, 3.0);
            ctx.strokeStyle = "#f3f4f6";
            ctx.lineWidth = 1.0;
            ctx.beginPath();
            ctx.moveTo(tbx, tby + 1.2);
            ctx.lineTo(tbx, tby - 1.8);
            ctx.stroke();
        });

        // 右侧操作面板
        const rpX = 27.0;
        const rpY = -13.0;
        const rpW = 19.0;
        const rpH = 20.0;

        ctx.fillStyle = "#021711";
        ctx.fillRect(rpX - rpW / 2, rpY - rpH / 2, rpW, rpH);
        ctx.strokeStyle = "#064e3b";
        ctx.lineWidth = 0.9;
        ctx.strokeRect(rpX - rpW / 2, rpY - rpH / 2, rpW, rpH);

        [-5.5, -1.0].forEach((fx, fIdx) => {
            const fxPos = rpX + fx;
            ctx.fillStyle = "#010e09";
            ctx.fillRect(fxPos - 0.9, rpY - 7.5, 1.8, 9.0);
            ctx.strokeStyle = "#064e3b";
            ctx.lineWidth = 0.4;
            ctx.strokeRect(fxPos - 0.9, rpY - 7.5, 1.8, 9.0);
            const fyPos = rpY - 6.0 + (fIdx === 0 ? 3.0 : 5.0);
            ctx.fillStyle = (bIdx === 1) ? "#00E5FF" : "#10b981";
            ctx.fillRect(fxPos - 1.5, fyPos, 3.0, 1.8);
            ctx.fillStyle = "#e0f2fe";
            ctx.fillRect(fxPos - 0.7, fyPos + 0.5, 1.4, 0.8);
        });

        const dialX = rpX + 5.0;
        const dialY = rpY - 3.0;
        ctx.fillStyle = "#01120d";
        ctx.beginPath(); ctx.arc(dialX, dialY, 2.8, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = (bIdx === 1) ? "#00E5FF" : "#10b981";
        ctx.lineWidth = 0.7;
        ctx.stroke();
        const dialA = (time * 1.5 + bIdx) % (Math.PI * 2);
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(dialX, dialY);
        ctx.lineTo(dialX + Math.cos(dialA) * 2.4, dialY + Math.sin(dialA) * 2.4);
        ctx.stroke();

        for (let mc = 0; mc < 2; mc++) {
            for (let mr = 0; mr < 2; mr++) {
                const mxPos = rpX - 6.0 + mc * 4.0;
                const myPos = rpY + 3.0 + mr * 3.0;
                ctx.fillStyle = (mr === 0) ? "#10b981" : "#f59e0b";
                ctx.fillRect(mxPos, myPos, 2.8, 2.0);
                ctx.strokeStyle = "#01120d";
                ctx.lineWidth = 0.4;
                ctx.strokeRect(mxPos, myPos, 2.8, 2.0);
            }
        }

        const estopX = rpX + 4.8;
        const estopY = rpY + 4.8;
        ctx.fillStyle = "#f59e0b";
        ctx.beginPath(); ctx.arc(estopX, estopY, 3.6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#000000";
        ctx.beginPath(); ctx.arc(estopX, estopY, 3.6, 0, Math.PI * 0.5); ctx.lineTo(estopX, estopY); ctx.fill();
        ctx.beginPath(); ctx.arc(estopX, estopY, 3.6, Math.PI, Math.PI * 1.5); ctx.lineTo(estopX, estopY); ctx.fill();
        ctx.fillStyle = "#ef4444";
        ctx.beginPath(); ctx.arc(estopX, estopY, 2.4, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#fee2e2";
        ctx.lineWidth = 0.6;
        ctx.stroke();

        // 3D. 再后方中央的操作员座椅 ("座椅跟其他控制台的座椅大小相同即可")
        const seatY = 24.0;
        ctx.save();
        ctx.translate(0, seatY);
        ctx.scale(1.2, 1.2); // 放大20%，与圆形舱座椅一致

        // 五星万向轮金属底座 (5-Star Swivel Base, 尺寸与其他控制台座椅严格相同)
        ctx.strokeStyle = "#042018";
        ctx.lineWidth = 1.8;
        for (let arm = 0; arm < 5; arm++) {
            const starA = arm * (Math.PI * 2 / 5) - Math.PI / 2;
            const wx = Math.cos(starA) * 11.0;
            const wy = Math.sin(starA) * 9.5;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(wx, wy);
            ctx.stroke();
            // 滚轮
            ctx.fillStyle = "#064e3b";
            ctx.beginPath(); ctx.arc(wx, wy, 1.5, 0, Math.PI * 2); ctx.fill();
        }
        // 液压升降中柱
        ctx.fillStyle = (bIdx === 1) ? "#00E5FF" : "#10b981";
        ctx.beginPath(); ctx.arc(0, 0, 2.6, 0, Math.PI * 2); ctx.fill();

        // 坐垫本体 (与其他控制台座椅尺寸严格一致: 宽 20px, 深 15px)
        ctx.fillStyle = "#031712";
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(-10.0, -8.0, 20.0, 15.0, 4.0); else ctx.rect(-10.0, -8.0, 20.0, 15.0);
        ctx.fill();
        ctx.strokeStyle = (bIdx === 1) ? "#0284c7" : "#047857";
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // 坐垫加厚层与中央双缝线 (与圆形控制台座椅一致: 宽 16px, 深 11px)
        ctx.fillStyle = "#064e3b";
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(-8.0, -6.0, 16.0, 11.0, 2.5); else ctx.rect(-8.0, -6.0, 16.0, 11.0);
        ctx.fill();
        ctx.strokeStyle = "rgba(52, 211, 153, 0.5)";
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(0, -5.0); ctx.lineTo(0, 4.0);
        ctx.stroke();

        // 左右两侧扶手 (外跨间距 22.4px，与圆形控制台座椅严格一致)
        [-11.0, 9.0].forEach(ax => {
            ctx.fillStyle = "#061c3a";
            ctx.fillRect(ax, -6.0, 2.4, 10.0);
            ctx.strokeStyle = (bIdx === 1) ? "#00E5FF" : "#10b981";
            ctx.lineWidth = 0.7;
            ctx.strokeRect(ax, -6.0, 2.4, 10.0);
            ctx.fillStyle = (bIdx === 1) ? "#0c4a6e" : "#065f46";
            ctx.fillRect(ax + 0.3, -4.5, 1.8, 7.0);
        });

        // 人体工学靠背 (与圆形控制台座椅严格一致: 宽 18px, 高 9px)
        ctx.fillStyle = "#061c3a";
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(-9.0, 4.0, 18.0, 9.0, 3.5); else ctx.rect(-9.0, 4.0, 18.0, 9.0);
        ctx.fill();
        ctx.strokeStyle = (bIdx === 1) ? "#00E5FF" : "#10b981";
        ctx.lineWidth = 1.3;
        ctx.stroke();

        // 靠背腰托 (与圆形控制台座椅严格一致: 宽 12px, 高 4.5px)
        ctx.fillStyle = "#044e3b";
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(-6.0, 6.5, 12.0, 4.5, 2.0); else ctx.rect(-6.0, 6.5, 12.0, 4.5);
        ctx.fill();
        ctx.strokeStyle = "#34d399";
        ctx.lineWidth = 0.7;
        ctx.stroke();

        ctx.restore(); // end seat

        ctx.restore(); // end bay
    });

    // --- 4. 四根纵向重型金属隔断侧壁 ("外形上相当于三个连在一起的方形隔间") ---
    partitionX.forEach((px, idx) => {
        const isOuter = (idx === 0 || idx === 3);
        const pWidth = isOuter ? 5.2 : 4.2;
        const pLeft = px - pWidth / 2;
        const pHeight = partYBottom - partYTop;

        ctx.save();
        const gradPart = ctx.createLinearGradient(pLeft, 0, pLeft + pWidth, 0);
        gradPart.addColorStop(0, "#01120c");
        gradPart.addColorStop(0.5, "#063e2f");
        gradPart.addColorStop(1, "#021610");
        ctx.fillStyle = gradPart;
        ctx.fillRect(pLeft, partYTop, pWidth, pHeight);

        ctx.strokeStyle = isOuter ? "#10b981" : "#047857";
        ctx.lineWidth = isOuter ? 1.4 : 1.0;
        ctx.strokeRect(pLeft, partYTop, pWidth, pHeight);

        ctx.strokeStyle = isOuter ? "#34d399" : "rgba(52, 211, 153, 0.4)";
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(px, partYTop + 4);
        ctx.lineTo(px, partYBottom - 4);
        ctx.stroke();

        [partYTop, partYBottom].forEach(py => {
            ctx.fillStyle = "#021f17";
            ctx.beginPath();
            ctx.arc(px, py, isOuter ? 3.4 : 2.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = isOuter ? "#10b981" : "#059669";
            ctx.lineWidth = 1.0;
            ctx.stroke();

            ctx.fillStyle = (Math.sin(time * 3.0 + idx) > 0) ? "#34d399" : "#022c22";
            ctx.beginPath();
            ctx.arc(px, py, isOuter ? 1.5 : 1.1, 0, Math.PI * 2);
            ctx.fill();
        });

        ctx.restore();
    });

    ctx.restore(); // end drawTripleCubicleWorkstation
}
window.drawTripleCubicleWorkstation = drawTripleCubicleWorkstation;

// ===== 动静分离优化 (2026-11-05)：三联控制台动态元素每帧重画 =====

// =========================================================
// drawTripleCubicleWorkstationDynamic (migrated from level7_lab.js, 2026-11-05)
// =========================================================
// 2026-11-21 动态层节流缓存：每 0.1s 重绘一次进离屏缓存，其余帧直接贴图（见 __dynDrawCached）。
function drawTripleCubicleWorkstationDynamic(ctx, cx, cy, angle = 0, scale = 1.0) {
    __dynDrawCached(ctx, 'drawTripleCubicleWorkstationDynamic', 320, 160, cx, cy, (octx) => drawTripleCubicleWorkstationDynamicImpl(octx, cx, cy, angle, scale));
}
function drawTripleCubicleWorkstationDynamicImpl(ctx, cx, cy, angle = 0, scale = 1.0) {
    const time = Date.now() * 0.001;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    if (scale !== 1.0) ctx.scale(scale, scale);

    const bayPitch = 91;
    const bayOffsets = [-bayPitch, 0, bayPitch];
    const scrW = 27.5, scrH = 16.5, scrY = -44.0;
    const scrConfigs = [{ id: "L", sx: -28.0 }, { id: "C", sx: 0 }, { id: "R", sx: 28.0 }];

    // --- 屏幕 HUD 动态 (3隔间 x 3屏) ---
    bayOffsets.forEach((bx, bIdx) => {
        ctx.save();
        ctx.translate(bx, 0);

        scrConfigs.forEach((scr, sIdx) => {
            const scx = scr.sx;

            // 战术 HUD
            if (bIdx === 0) {
                // 左隔间
                if (sIdx === 0) {
                    // 动态1：频谱条
                    for (let b = 0; b < 6; b++) {
                        const bxBar = scx - 10 + b * 3.4;
                        const hVal = 2.0 + Math.abs(Math.sin(time * 3.2 + b * 1.1)) * 7.5;
                        ctx.fillStyle = (b === 4) ? "#f59e0b" : "#10b981";
                        ctx.fillRect(bxBar, scrY + scrH - 2 - hVal, 2.2, hVal);
                    }
                } else if (sIdx === 1) {
                    // 动态2：雷达扫描
                    const sw = (time * 2.8) % (Math.PI * 2);
                    ctx.strokeStyle = "#34d399";
                    ctx.lineWidth = 1.0;
                    ctx.beginPath();
                    ctx.moveTo(scx, scrY + scrH / 2);
                    ctx.lineTo(scx + Math.cos(sw) * 4.8, scrY + scrH / 2 + Math.sin(sw) * 4.8);
                    ctx.stroke();
                } else if (sIdx === 2) {
                    // 动态3a：上行波形
                    ctx.strokeStyle = "#10b981";
                    ctx.lineWidth = 0.8;
                    ctx.beginPath();
                    for (let wx = -10; wx <= 10; wx += 1.5) {
                        const wy = Math.sin(time * 4.0 + wx * 0.4) * 2.2;
                        if (wx === -10) ctx.moveTo(scx + wx, scrY + scrH / 2 + 1 + wy);
                        else ctx.lineTo(scx + wx, scrY + scrH / 2 + 1 + wy);
                    }
                    ctx.stroke();
                }
            } else if (bIdx === 1) {
                // 中隔间
                if (sIdx === 0) {
                    // 动态3b：反应堆波形
                    ctx.strokeStyle = "#38bdf8";
                    ctx.lineWidth = 0.9;
                    ctx.beginPath();
                    for (let rx = -10; rx <= 10; rx += 1.5) {
                        const ry = Math.cos(time * 5.0 + rx * 0.5) * 2.5;
                        if (rx === -10) ctx.moveTo(scx + rx, scrY + scrH / 2 + 1 + ry);
                        else ctx.lineTo(scx + rx, scrY + scrH / 2 + 1 + ry);
                    }
                    ctx.stroke();
                } else if (sIdx === 1) {
                    // 动态4：目标锁定闪烁
                    if (Math.sin(time * 4) > 0) {
                        ctx.fillStyle = "#ef4444";
                        ctx.fillRect(scx - 1.2, scrY + scrH / 2 - 1.2, 2.4, 2.4);
                    }
                } else if (sIdx === 2) {
                    // 动态5：护盾指示条
                    const sBars = [1, 1, 1, 1, Math.sin(time * 2.5) > 0 ? 1 : 0];
                    for (let sb = 0; sb < 5; sb++) {
                        ctx.fillStyle = sBars[sb] ? "#00E5FF" : "#0c4a6e";
                        ctx.fillRect(scx - 9 + sb * 3.8, scrY + scrH / 2, 3.0, 3.5);
                    }
                }
            } else if (bIdx === 2) {
                // 右隔间
                if (sIdx === 0) {
                    // 动态6：防火墙矩阵闪烁
                    for (let cxp = -8; cxp <= 8; cxp += 4) {
                        for (let cyp = scrY + 5; cyp <= scrY + scrH - 3; cyp += 2.5) {
                            ctx.fillStyle = (Math.sin(time * 4 + cxp + cyp) > 0) ? "#34d399" : "#064e3b";
                            ctx.fillRect(scx + cxp, cyp, 1.8, 1.2);
                        }
                    }
                } else if (sIdx === 1) {
                    // 动态7：电网仪表指针
                    const pA = Math.PI * 0.8 + Math.abs(Math.sin(time * 2.2)) * Math.PI * 1.4;
                    ctx.strokeStyle = "#f59e0b";
                    ctx.lineWidth = 1.0;
                    ctx.beginPath();
                    ctx.moveTo(scx, scrY + scrH / 2 + 1.5);
                    ctx.lineTo(scx + Math.cos(pA) * 3.2, scrY + scrH / 2 + 1.5 + Math.sin(pA) * 3.2);
                    ctx.stroke();
                }
                // sIdx===2 右隔间右屏：静态，无动态
            }
        });

        // --- 按钮指示灯 (动态8) ---
        const lpX = -27.0, lpY = -13.0;
        for (let i = 0; i < 3; i++) {
            const rxBtn = lpX - 6.5 + i * 5.0;
            const ryBtn = lpY - 1.0;
            ctx.fillStyle = (Math.sin(time * 4.0 + i + bIdx) > 0) ? "#34d399" : "#022c22";
            ctx.beginPath(); ctx.arc(rxBtn + 1.8, ryBtn + 1.2, 0.6, 0, Math.PI * 2); ctx.fill();
        }

        // --- 仪表指针 (动态9) ---
        const rpX = 27.0, rpY = -13.0;
        const dialX = rpX + 5.0, dialY = rpY - 3.0;
        const dialA = (time * 1.5 + bIdx) % (Math.PI * 2);
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(dialX, dialY);
        ctx.lineTo(dialX + Math.cos(dialA) * 2.4, dialY + Math.sin(dialA) * 2.4);
        ctx.stroke();

        ctx.restore();
    });

    // --- 隔断立柱传感器 (动态10) ---
    const partitionX = [-136.5, -45.5, 45.5, 136.5];
    const partYTop = -49, partYBottom = 48;
    partitionX.forEach((px, idx) => {
        const isOuter = (idx === 0 || idx === 3);
        [partYTop, partYBottom].forEach(py => {
            ctx.fillStyle = (Math.sin(time * 3.0 + idx) > 0) ? "#34d399" : "#022c22";
            ctx.beginPath();
            ctx.arc(px, py, isOuter ? 1.5 : 1.1, 0, Math.PI * 2);
            ctx.fill();
        });
    });

    ctx.restore();
}
window.drawTripleCubicleWorkstationDynamic = drawTripleCubicleWorkstationDynamic;


// =========================================================
// drawPodium (migrated from level7_lab.js, 2026-11-05)
// =========================================================
function drawPodium(ctx, cx, cy, angle = 0, scale = 1.0) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    if (scale !== 1.0) ctx.scale(scale, scale);

    const time = Date.now() * 0.001;

    // --- 几何与尺寸常量 ---
    // 角色碰撞半径为 18 (直径 36px)
    // 讲台内侧净宽设定为 40px (x: -20 到 +20)，左右留有 2px 舒适裕量，比角色略大刚好能站上去
    const deskHalfW = 28;     // 桌面总半宽 28px (总宽 56px)
    const wingThick = 8;      // 两侧护翼厚度 8px (inner x: -20 与 20)
    const deskYTop = -24;     // 主体长方形桌面顶端 (北沿)
    const deskYBot = -6;      // 主体长方形桌面底端 (深度 18px)
    const wingYBot = 18;      // 两侧护翼底端 (从桌面延伸至南侧 y=18，总长 42px)
    const baseRadius = 20;    // 黑色半圆形底座半径 20px (刚好铺满两侧护翼内侧间距 40px)
    const baseYCenter = 2;    // 半圆形底座圆心 y 坐标 (底部外弧延伸至 2 + 20 = 22px)

    // --- 1. 底层环境遮蔽微阴影 (Soft Ambient Occlusion Drop Shadow) ---
    ctx.save();
    ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
    ctx.beginPath();
    ctx.moveTo(-deskHalfW + 2, deskYTop + 3);
    ctx.lineTo(deskHalfW + 2, deskYTop + 3);
    ctx.lineTo(deskHalfW + 2, wingYBot + 3);
    ctx.lineTo(deskHalfW - wingThick + 2, wingYBot + 3);
    ctx.arc(2, baseYCenter + 3, baseRadius, 0, Math.PI, false);
    ctx.lineTo(-deskHalfW + 2, wingYBot + 3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // --- 2. 黑色半圆形底座支撑 ("下有黑色半圆形底座支撑") ---
    // 承托内侧站立平台，与主体及护翼下方自然咬合
    ctx.save();
    ctx.beginPath();
    // 矩形连接部 (深入桌底与护翼底面)
    ctx.moveTo(-baseRadius, deskYBot - 4);
    ctx.lineTo(baseRadius, deskYBot - 4);
    ctx.lineTo(baseRadius, baseYCenter);
    // 南向突出的标准半圆弧 (从 0 到 Math.PI，弧线向下鼓出)
    ctx.arc(0, baseYCenter, baseRadius, 0, Math.PI, false);
    ctx.lineTo(-baseRadius, deskYBot - 4);
    ctx.closePath();

    // 2A. 底座黑色主质感填充 (深邃沉稳哑光黑)
    const gradBase = ctx.createRadialGradient(0, baseYCenter, 3, 0, baseYCenter, baseRadius);
    gradBase.addColorStop(0, "#161c1a");
    gradBase.addColorStop(0.65, "#0a0f0d");
    gradBase.addColorStop(1, "#030605");
    ctx.fillStyle = gradBase;
    ctx.fill();

    // 2B. 底座防滑橡胶纹理与同心踏板导轨
    ctx.strokeStyle = "rgba(52, 211, 153, 0.16)";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(0, baseYCenter, baseRadius - 4, 0, Math.PI, false);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, baseYCenter, baseRadius - 9, 0, Math.PI, false);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, baseYCenter, baseRadius - 14, 0, Math.PI, false);
    ctx.stroke();

    // 防滑径向放射微嵌槽
    for (let deg = 20; deg <= 160; deg += 20) {
        const rad = deg * Math.PI / 180;
        const x1 = Math.cos(rad) * (baseRadius - 15);
        const y1 = baseYCenter + Math.sin(rad) * (baseRadius - 15);
        const x2 = Math.cos(rad) * (baseRadius - 3);
        const y2 = baseYCenter + Math.sin(rad) * (baseRadius - 3);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.strokeStyle = "rgba(52, 211, 153, 0.12)";
        ctx.lineWidth = 0.6;
        ctx.stroke();
    }

    // 2C. 底座边缘重型合金包边与紧固铆钉
    ctx.strokeStyle = "#042018";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, baseYCenter, baseRadius, 0, Math.PI, false);
    ctx.stroke();

    // 紧固铆钉 (均匀分布在半圆弧外沿)
    [25, 55, 90, 125, 155].forEach(deg => {
        const rad = deg * Math.PI / 180;
        const rx = Math.cos(rad) * (baseRadius - 2.2);
        const ry = baseYCenter + Math.sin(rad) * (baseRadius - 2.2);
        ctx.fillStyle = "#02120e";
        ctx.beginPath(); ctx.arc(rx, ry, 1.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#10b981";
        ctx.beginPath(); ctx.arc(rx, ry, 0.6, 0, Math.PI * 2); ctx.fill();
    });

    // 2D. 底座半圆外轮廓与 Level 8 外墙相同的蓝绿色线勾勒
    ctx.strokeStyle = "#10b981";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, baseYCenter, baseRadius, 0, Math.PI, false);
    ctx.stroke();

    ctx.restore();

    // --- 3. 讲台主体长方形与后方两侧护翼 ("主体和护翼部分为深色木质质感") ---
    // 构造一体化封闭 U 型木质台体路径：
    // 北侧：长方形主体桌面顶沿 (-deskHalfW, deskYTop) -> (deskHalfW, deskYTop)
    // 东侧：右护翼外沿 (deskHalfW, deskYTop) -> (deskHalfW, wingYBot)
    // 南侧：右护翼底沿 (deskHalfW, wingYBot) -> (deskHalfW - wingThick, wingYBot)
    // 内侧：右护翼内沿 (deskHalfW - wingThick, wingYBot) -> (deskHalfW - wingThick, deskYBot)
    // 内北：桌面后沿 (deskHalfW - wingThick, deskYBot) -> (-deskHalfW + wingThick, deskYBot)
    // 内侧：左护翼内沿 (-deskHalfW + wingThick, deskYBot) -> (-deskHalfW + wingThick, wingYBot)
    // 南侧：左护翼底沿 (-deskHalfW + wingThick, wingYBot) -> (-deskHalfW, wingYBot)
    // 西侧：左护翼外沿 (-deskHalfW, wingYBot) -> (-deskHalfW, deskYTop)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-deskHalfW, deskYTop);
    ctx.lineTo(deskHalfW, deskYTop);
    ctx.lineTo(deskHalfW, wingYBot);
    ctx.lineTo(deskHalfW - wingThick, wingYBot);
    ctx.lineTo(deskHalfW - wingThick, deskYBot);
    ctx.lineTo(-deskHalfW + wingThick, deskYBot);
    ctx.lineTo(-deskHalfW + wingThick, wingYBot);
    ctx.lineTo(-deskHalfW, wingYBot);
    ctx.closePath();

    // 3A. 深色红木/黑胡桃木底色线性渐变 (Dark Mahogany/Walnut Wood Base Gradient)
    const woodGrad = ctx.createLinearGradient(0, deskYTop, 0, wingYBot);
    woodGrad.addColorStop(0, "#481b11");   // 顶面光线受光部（深红胡桃木）
    woodGrad.addColorStop(0.35, "#32120a"); // 核心木质色
    woodGrad.addColorStop(0.75, "#200a05"); // 背光暗调
    woodGrad.addColorStop(1, "#110402");   // 深色阴影收边
    ctx.fillStyle = woodGrad;
    ctx.fill();

    // 3B. 限制在木质区域内精细绘制真实木纹 (Procedural Wood Grain Texture)
    ctx.save();
    ctx.clip();

    // 1) 桌面横向自然木纹 (Longitudinal Wavy Wood Grain Across Desk)
    const woodGrainsY = [-21, -17, -13, -9];
    woodGrainsY.forEach((wy, idx) => {
        ctx.beginPath();
        ctx.moveTo(-deskHalfW, wy + (idx % 2 === 0 ? 0.8 : -0.6));
        ctx.bezierCurveTo(
            -10, wy + (idx % 2 === 0 ? -1.2 : 1.4),
            8, wy + (idx % 2 === 0 ? 1.5 : -1.0),
            deskHalfW, wy + (idx % 2 === 0 ? -0.5 : 0.8)
        );
        ctx.strokeStyle = idx % 2 === 0 ? "rgba(92, 34, 18, 0.45)" : "rgba(18, 5, 2, 0.55)";
        ctx.lineWidth = 1.0;
        ctx.stroke();

        // 次级细密微纤维木纹
        ctx.beginPath();
        ctx.moveTo(-deskHalfW, wy + 1.6);
        ctx.bezierCurveTo(
            -8, wy + 0.8,
            12, wy + 2.2,
            deskHalfW, wy + 1.2
        );
        ctx.strokeStyle = "rgba(124, 45, 22, 0.25)";
        ctx.lineWidth = 0.6;
        ctx.stroke();
    });

    // 2) 两侧护翼竖向纵向延伸木纹 (Vertical Wood Grains Along Left and Right Wings)
    [-25, -23, -21].forEach(wx => {
        ctx.beginPath();
        ctx.moveTo(wx, deskYTop);
        ctx.bezierCurveTo(wx + 0.6, 0, wx - 0.4, 8, wx, wingYBot);
        ctx.strokeStyle = "rgba(92, 34, 18, 0.4)";
        ctx.lineWidth = 0.8;
        ctx.stroke();
    });
    [21, 23, 25].forEach(wx => {
        ctx.beginPath();
        ctx.moveTo(wx, deskYTop);
        ctx.bezierCurveTo(wx - 0.6, 0, wx + 0.5, 8, wx, wingYBot);
        ctx.strokeStyle = "rgba(92, 34, 18, 0.4)";
        ctx.lineWidth = 0.8;
        ctx.stroke();
    });

    // 3) 木质漆面高光斜向反光 (Polished Lacquer Satin Sheen)
    ctx.fillStyle = "rgba(255, 255, 255, 0.07)";
    ctx.beginPath();
    ctx.moveTo(-deskHalfW, deskYTop);
    ctx.lineTo(-deskHalfW + 24, deskYTop);
    ctx.lineTo(-deskHalfW + 10, deskYBot);
    ctx.lineTo(-deskHalfW, deskYBot);
    ctx.closePath();
    ctx.fill();

    ctx.restore(); // end clip for wood grain

    // 3C. 桌面内凹式防滑置物沉槽 (Recessed Inner Desktop Slant Trim)
    ctx.fillStyle = "#1b0804";
    ctx.fillRect(-deskHalfW + wingThick + 2, deskYTop + 2.5, (deskHalfW - wingThick) * 2 - 4, deskYBot - deskYTop - 5);
    ctx.strokeStyle = "#38150c";
    ctx.lineWidth = 0.8;
    ctx.strokeRect(-deskHalfW + wingThick + 2, deskYTop + 2.5, (deskHalfW - wingThick) * 2 - 4, deskYBot - deskYTop - 5);

    // 3D. 护翼内侧包边金属卡件与加固嵌角
    [[-deskHalfW + wingThick, wingYBot], [deskHalfW - wingThick, wingYBot]].forEach(([cxPos, cyPos], idx) => {
        ctx.fillStyle = "#064e3b";
        ctx.fillRect(idx === 0 ? cxPos - 6 : cxPos, cyPos - 4, 6, 4);
        ctx.strokeStyle = "#10b981";
        ctx.lineWidth = 0.6;
        ctx.strokeRect(idx === 0 ? cxPos - 6 : cxPos, cyPos - 4, 6, 4);
    });

    // --- 4. 讲台整体轮廓与 Level 8 外墙相同的蓝绿色线勾勒 ("有和level 8外墙相同的蓝绿色线勾勒") ---
    // 外轮廓主线 (与 Level 8 外墙 #10b981 完全相同，线条宽度 1.8)
    ctx.strokeStyle = "#10b981";
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // 内沿翡翠科技发光副线 (与 Level 8 外墙 rgba(52, 211, 153, 0.35) 完美契合)
    ctx.strokeStyle = "rgba(52, 211, 153, 0.4)";
    ctx.lineWidth = 0.8;
    ctx.stroke();

    ctx.restore();

    // --- 5. 朝后的麦克风 ("摆放有朝后的麦克风") ---
    // 位于长方形桌面左侧，固定底座紧贴桌面，悬臂弯曲伸向后方站立者
    ctx.save();
    const micBaseX = -13;
    const micBaseY = -16;
    const micTipX = -9;
    const micTipY = -4; // 向后（南向）伸向讲台站位中心

    // 5A. 麦克风重型金属减震底座 (Circular Shockmount Flange)
    ctx.fillStyle = "#0c151e";
    ctx.beginPath();
    ctx.arc(micBaseX, micBaseY, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 0.8;
    ctx.stroke();
    // 钛合金紧固螺丝
    ctx.fillStyle = "#cbd5e1";
    ctx.beginPath(); ctx.arc(micBaseX, micBaseY, 0.8, 0, Math.PI * 2); ctx.fill();
    // 麦克风底座绿色通电指示微灯
    ctx.fillStyle = "#10b981";
    ctx.beginPath(); ctx.arc(micBaseX + 1.8, micBaseY - 1.2, 0.6, 0, Math.PI * 2); ctx.fill();

    // 5B. 朝后的金属鹅颈弯管 (Corrugated Flexible Gooseneck Stalk bending backward)
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(micBaseX, micBaseY);
    ctx.bezierCurveTo(micBaseX + 0.5, micBaseY + 6, micTipX - 1.5, micTipY - 5, micTipX, micTipY);
    ctx.stroke();

    // 弯管金属高光与分段螺纹
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(micBaseX, micBaseY);
    ctx.bezierCurveTo(micBaseX + 0.5, micBaseY + 6, micTipX - 1.5, micTipY - 5, micTipX, micTipY);
    ctx.stroke();

    // 5C. 麦克风拾音咪头与防风防喷罩 (Microphone Capsule & Cardioid Windscreen)
    // 咪头本体 (黑色防喷海绵罩，朝后正对发言者)
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(micTipX, micTipY, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 0.7;
    ctx.stroke();

    // 金属防风滤网中环
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.arc(micTipX, micTipY, 1.8, 0, Math.PI * 2);
    ctx.stroke();

    // 拾音就绪状态光环 (Pulsing Emerald Green/Cyan Glow)
    const micGlowA = 0.6 + Math.sin(time * 4) * 0.35;
    ctx.strokeStyle = `rgba(52, 211, 153, ${micGlowA})`;
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.arc(micTipX, micTipY, 2.8, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();

    // --- 6. 平板电脑 / 终端 ("一平板电脑（终端）... 电脑屏幕则为蓝色（参考level7其他蓝色屏幕的颜色）") ---
    // 位于长方形桌面右侧，屏幕面向后方站立者，采用 Level 7 战术蓝色屏幕调色板
    ctx.save();
    const tabW = 16;
    const tabH = 12;
    const tabX = 3;
    const tabY = -21;

    // 6A. 平板电脑人体工学倾角金属支架 (Ergonomic Stand Bracket)
    ctx.fillStyle = "#061019";
    ctx.fillRect(tabX - 1, tabY - 1, tabW + 2, tabH + 2);
    ctx.strokeStyle = "#0c4a6e";
    ctx.lineWidth = 0.8;
    ctx.strokeRect(tabX - 1, tabY - 1, tabW + 2, tabH + 2);

    // 6B. 平板电脑屏幕本体 (Active Phosphor Blue Glass Display)
    // 参考 Level 7 战术屏幕蓝颜色配置：#061c3a -> #0b355c，外框 #00CCFF / #00E5FF
    const gradTabScr = ctx.createLinearGradient(tabX, tabY, tabX + tabW, tabY + tabH);
    gradTabScr.addColorStop(0, "#061c3a");
    gradTabScr.addColorStop(0.65, "#0b355c");
    gradTabScr.addColorStop(1, "#032845");
    ctx.fillStyle = gradTabScr;
    ctx.fillRect(tabX, tabY, tabW, tabH);

    // 蓝光边框外发光
    ctx.strokeStyle = "#00CCFF";
    ctx.lineWidth = 1.0;
    ctx.strokeRect(tabX, tabY, tabW, tabH);

    // 6C. 平板屏幕内部高精 UI (Level 7 战术演讲终端)
    ctx.save();
    ctx.beginPath();
    if (ctx.rect) ctx.rect(tabX, tabY, tabW, tabH);
    else {
        ctx.moveTo(tabX, tabY);
        ctx.lineTo(tabX + tabW, tabY);
        ctx.lineTo(tabX + tabW, tabY + tabH);
        ctx.lineTo(tabX, tabY + tabH);
        ctx.closePath();
    }
    ctx.clip();

    // 水平微细扫描线
    ctx.strokeStyle = "rgba(0, 229, 255, 0.18)";
    ctx.lineWidth = 0.5;
    for (let sy = tabY + 1.8; sy < tabY + tabH; sy += 1.8) {
        ctx.beginPath();
        ctx.moveTo(tabX, sy);
        ctx.lineTo(tabX + tabW, sy);
        ctx.stroke();
    }

    // 顶端微型标题与状态灯
    ctx.fillStyle = "#00E5FF";
    ctx.font = "bold 2.4px monospace";
    ctx.textAlign = "left";
    ctx.fillText("CMD HUD", tabX + 1.2, tabY + 3.0);

    // 绿/蓝电池与信号状态微点
    ctx.fillStyle = "#00FF66";
    ctx.beginPath(); ctx.arc(tabX + tabW - 2.0, tabY + 2.2, 0.6, 0, Math.PI * 2); ctx.fill();

    // 中央实时语音示波波形 (Audio Voice Telemetry Waveform)
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    for (let wx = 0; wx <= tabW - 2.5; wx += 1.0) {
        const wy = tabY + 6.2 + Math.sin(time * 5.5 + wx * 0.8) * 1.5;
        if (wx === 0) ctx.moveTo(tabX + 1.2 + wx, wy);
        else ctx.lineTo(tabX + 1.2 + wx, wy);
    }
    ctx.stroke();

    // 底部 4 阶梯声级/力场指示条 (Level 7 屏幕样式)
    const voiceBars = [1, 1, Math.sin(time * 3) > 0 ? 1 : 0, Math.sin(time * 4.5) > 0 ? 1 : 0];
    const barColors = ["#00E5FF", "#00CCFF", "#38bdf8", "#34d399"];
    for (let b = 0; b < 4; b++) {
        ctx.fillStyle = voiceBars[b] ? barColors[b] : "#08243d";
        ctx.fillRect(tabX + 1.5 + b * 3.2, tabY + tabH - 2.6, 2.4, 1.3);
    }

    // 屏幕玻璃表面 45° 晶体反光高光 (Curved Glare Sheen)
    ctx.fillStyle = "rgba(255, 255, 255, 0.20)";
    ctx.beginPath();
    ctx.moveTo(tabX + 2, tabY);
    ctx.lineTo(tabX + 6, tabY);
    ctx.lineTo(tabX, tabY + 6);
    ctx.lineTo(tabX, tabY + 2);
    ctx.closePath();
    ctx.fill();

    ctx.restore(); // end tablet clip
    ctx.restore(); // end tablet

    // --- 7. 站立提示地坪光效 (Stand-On Detection Ambient Effect) ---
    // 讲台内侧净空 (x: -20~20, y: -6~18) 完美容纳角色，站上时呈现战术通联微光
    ctx.save();
    ctx.strokeStyle = "rgba(16, 185, 129, 0.35)";
    ctx.setLineDash([2, 3]);
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.arc(0, 7, 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    ctx.restore(); // end drawPodium
}
window.drawPodium = drawPodium;

// =========================================================
// 会议桌系统 (从 Level 8 移植，2026-11-05)
// =========================================================
// =========================================================================
function drawConferenceTableSystem(ctx, cx, cy, radius = 155, freezeTime = 0) {
    const time = freezeTime ? 0 : Date.now() * 0.001;
    const numSeats = 12;
    const seatRadius = 202; // 座位中心距桌心距离
    const itemRadius = 118; // 桌上物品摆放距桌心距离

    // 辅助圆角矩形绘制函数
    const drawRoundRect = (x, y, w, h, r) => {
        if (typeof ctx.roundRect === 'function') {
            ctx.beginPath();
            ctx.roundRect(x, y, w, h, r);
        } else {
            const rad = Math.min(Math.abs(w) / 2, Math.abs(h) / 2, r || 0);
            ctx.beginPath();
            ctx.moveTo(x + rad, y);
            ctx.arcTo(x + w, y, x + w, y + h, rad);
            ctx.arcTo(x + w, y + h, x, y + h, rad);
            ctx.arcTo(x, y + h, x, y, rad);
            ctx.arcTo(x, y, x + w, y, rad);
            ctx.closePath();
        }
    };

    // =========================================================================
    // 1. 环绕大圆会议桌的 12 个高管战术人体工学转椅 (位置与桌上物品一一对应)
    // 尺寸放大至与其他控制台椅子相当 (宽 24px 坐垫 + 28.8px 扶手间距)，面向会议桌中心
    // 包含五星脚轮底座、深色皮革加厚软垫与双人体工学扶手靠背
    // =========================================================================
    for (let k = 0; k < numSeats; k++) {
        // 角度偏移 15° (半个席位)，确保正北 (12点) 与正南 (6点) 留出宽达 105px 的主通行干道，角色自由行走畅通无阻
        const theta = (k + 0.5) * (2 * Math.PI / numSeats) - Math.PI / 2;
        const sx = cx + Math.cos(theta) * seatRadius;
        const sy = cy + Math.sin(theta) * seatRadius;

        ctx.save();
        ctx.translate(sx, sy);
        // 朝向桌心 (theta + Math.PI/2 使局部 +y 指向桌心，-y 朝向背部)
        ctx.rotate(theta + Math.PI / 2);

        // 1A. 座椅地坪柔和环境微阴影 (与放大后的座椅尺寸相匹配)
        ctx.fillStyle = "rgba(0, 0, 0, 0.44)";
        ctx.beginPath();
        ctx.ellipse(0, 0, 17, 15, 0, 0, Math.PI * 2);
        ctx.fill();

        // 1B. 重型五星滚轮合金底座 (Five-Star Heavy Swivel Base，与其它控制台座椅规格统一)
        const hubY = -1;
        ctx.fillStyle = "#0c1412";
        ctx.beginPath();
        ctx.arc(0, hubY, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#475569";
        ctx.lineWidth = 1.0;
        ctx.stroke();

        // 5 个星芒滚轮臂 (臂长 14.5px)
        for (let a = 0; a < 5; a++) {
            const spokeAng = a * (2 * Math.PI / 5) - Math.PI / 2;
            const spkX = Math.cos(spokeAng) * 14.5;
            const spkY = hubY + Math.sin(spokeAng) * 14.5;

            ctx.strokeStyle = "#1e293b";
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.moveTo(0, hubY);
            ctx.lineTo(spkX, spkY);
            ctx.stroke();

            ctx.strokeStyle = "#64748b";
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(0, hubY);
            ctx.lineTo(spkX, spkY);
            ctx.stroke();

            // 双轮静音尼龙脚轮
            ctx.fillStyle = "#090d0c";
            ctx.fillRect(spkX - 1.5, spkY - 1.5, 3.0, 3.0);
        }

        // 中心液压升降立柱镀铬顶盖
        ctx.fillStyle = "#cbd5e1";
        ctx.beginPath();
        ctx.arc(0, hubY, 1.6, 0, Math.PI * 2);
        ctx.fill();

        // 1C. 高级炭黑真皮加厚座垫 (Executive Leather Seat Cushion)
        // 尺寸放大到宽 24px, 深 17px (与其他工作台 24-26px 完全一致)
        const seatGrad = ctx.createLinearGradient(-12, -7.5, 12, 9.5);
        seatGrad.addColorStop(0, "#1c2421");
        seatGrad.addColorStop(0.5, "#141b18");
        seatGrad.addColorStop(1, "#0a0f0d");

        drawRoundRect(-12, -7.5, 24, 17, 4.0);
        ctx.fillStyle = seatGrad;
        ctx.fill();

        // 边缘战术翡翠缝线包边 (Piping Seam)
        ctx.strokeStyle = "rgba(16, 185, 129, 0.45)";
        ctx.lineWidth = 0.8;
        ctx.stroke();

        // 内部加厚坐垫与纵向微凹缝线
        drawRoundRect(-9.5, -5.5, 19, 13, 3.0);
        ctx.fillStyle = "#161e1b";
        ctx.fill();
        ctx.strokeStyle = "rgba(5, 150, 105, 0.28)";
        ctx.lineWidth = 0.6;
        ctx.stroke();

        ctx.strokeStyle = "rgba(0, 0, 0, 0.45)";
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(0, -5.5);
        ctx.lineTo(0, 7.5);
        ctx.stroke();

        // 1D. 左右人体工学宽扶手 (Dual Ergonomic Armrests, 外跨度 28.8px)
        // 左扶手
        drawRoundRect(-14.4, -7.5, 2.8, 13, 1.4);
        ctx.fillStyle = "#1e2926";
        ctx.fill();
        ctx.strokeStyle = "#334155";
        ctx.lineWidth = 0.7;
        ctx.stroke();

        // 右扶手
        drawRoundRect(11.6, -7.5, 2.8, 13, 1.4);
        ctx.fillStyle = "#1e2926";
        ctx.fill();
        ctx.strokeStyle = "#334155";
        ctx.lineWidth = 0.7;
        ctx.stroke();

        // 1E. 人体工学加宽靠背与腰托 (Sculpted High-Back Backrest，宽 22px，面向桌心)
        drawRoundRect(-11, -14.5, 22, 7.0, 3.0);
        ctx.fillStyle = "#151d1a";
        ctx.fill();
        ctx.strokeStyle = "rgba(16, 185, 129, 0.5)";
        ctx.lineWidth = 0.8;
        ctx.stroke();

        // 后方金属背部支撑龙骨
        ctx.fillStyle = "#334155";
        ctx.fillRect(-2.5, -15.5, 5.0, 3.5);

        // 柔软腰靠枕
        drawRoundRect(-8, -11.5, 16, 3.0, 1.4);
        ctx.fillStyle = "#202d28";
        ctx.fill();

        ctx.restore();
    }

    // =========================================================================
    // 2. 大圆会议桌本体 (深色木制质感，类似已做好的讲台道具的红木/黑胡桃木纹理)
    // 保持原本正圆形状 (radius = 155px)
    // =========================================================================
    ctx.save();

    // 2A. 会议桌底层大型环境遮蔽阴影
    ctx.fillStyle = "rgba(0, 0, 0, 0.52)";
    ctx.beginPath();
    ctx.arc(cx + 4, cy + 6, radius + 2, 0, Math.PI * 2);
    ctx.fill();

    // 2B. 会议桌深色实木外倒角防撞重包边 (Solid Wood Chamfer Rim)
    ctx.fillStyle = "#120503";
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();

    // 外轮廓翡翠装甲装饰环 (与 Level 8 外墙及讲台轮廓 #10b981 统一风格)
    ctx.strokeStyle = "#10b981";
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // 倒角分界暗缝
    ctx.strokeStyle = "#080201";
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(cx, cy, radius - 2.5, 0, Math.PI * 2);
    ctx.stroke();

    // 2C. 会议桌面主体：奢华深色红木/黑胡桃木底色与天然木纹 (Dark Mahogany / Walnut Grain)
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius - 3.5, 0, Math.PI * 2);
    ctx.clip(); // 限制木纹在实木桌面范围内

    // 模拟从左上角 45° 投射的全局柔和环境光深邃木质渐变
    const woodGrad = ctx.createRadialGradient(cx - 45, cy - 45, 15, cx, cy, radius);
    woodGrad.addColorStop(0, "#4a1c12");   // 受光面：深红胡桃木
    woodGrad.addColorStop(0.35, "#34130a"); // 核心质感色：奢华黑胡桃木
    woodGrad.addColorStop(0.70, "#220b06"); // 暗调区：深邃红木暗影
    woodGrad.addColorStop(1, "#110402");   // 边缘深邃沉稳黑檀收边
    ctx.fillStyle = woodGrad;
    ctx.fill();

    // 1) 真实同心微波木材年轮 (Concentric Wavy Tree Rings)
    const ringRadii = [48, 62, 76, 90, 104, 118, 132, 144];
    ringRadii.forEach((r, idx) => {
        ctx.beginPath();
        for (let a = 0; a <= Math.PI * 2 + 0.1; a += 0.1) {
            const waveR = r + Math.sin(a * 7) * 1.3 + Math.cos(a * 13) * 0.7;
            const px = cx + Math.cos(a) * waveR;
            const py = cy + Math.sin(a) * waveR;
            if (a === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = (idx % 2 === 0) ? "rgba(92, 34, 18, 0.42)" : "rgba(18, 5, 2, 0.52)";
        ctx.lineWidth = 0.8;
        ctx.stroke();
    });

    // 2) 放射状木质射线微纹 (Radial Medullary Rays)
    for (let rDeg = 0; rDeg < 360; rDeg += 15) {
        const rad = rDeg * Math.PI / 180;
        const x1 = cx + Math.cos(rad) * 46;
        const y1 = cy + Math.sin(rad) * 46;
        const x2 = cx + Math.cos(rad) * (radius - 5);
        const y2 = cy + Math.sin(rad) * (radius - 5);
        ctx.strokeStyle = "rgba(92, 34, 18, 0.18)";
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
    }

    // 3) 桌面高光漆面斜向漫反射 (Polished Lacquer Satin Sheen)
    const sheenGrad = ctx.createLinearGradient(cx - 150, cy - 150, cx + 150, cy + 150);
    sheenGrad.addColorStop(0, "rgba(255, 255, 255, 0.08)");
    sheenGrad.addColorStop(0.35, "rgba(255, 255, 255, 0.03)");
    sheenGrad.addColorStop(0.7, "transparent");
    sheenGrad.addColorStop(1, "rgba(255, 255, 255, 0.02)");
    ctx.fillStyle = sheenGrad;
    ctx.fill();

    // 4) 桌面席位分区同心黄铜/翡翠嵌条 (Inlaid Trim Rings)
    ctx.strokeStyle = "rgba(16, 185, 129, 0.4)";
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.arc(cx, cy, 92, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "rgba(16, 185, 129, 0.3)";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(cx, cy, 148, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore(); // 结束木纹裁剪

    // =========================================================================
    // 3. 会议桌中央高科技全向音频与全息战术核心 (Boardroom Central Hub)
    // =========================================================================
    const hubGrad = ctx.createRadialGradient(cx, cy, 5, cx, cy, 44);
    hubGrad.addColorStop(0, "#081410");
    hubGrad.addColorStop(0.7, "#030a08");
    hubGrad.addColorStop(1, "#010504");
    ctx.fillStyle = hubGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#0d4a3c";
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // 环形 360° 全向会议麦克风透声微网格 (Acoustic Mesh Grille)
    ctx.fillStyle = "#020705";
    ctx.beginPath();
    ctx.arc(cx, cy, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(52, 211, 153, 0.35)";
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.arc(cx, cy, 38, 0, Math.PI * 2);
    ctx.stroke();

    for (let mg = 0; mg < 24; mg++) {
        const ma = mg * (Math.PI * 2 / 24);
        const mx = cx + Math.cos(ma) * 33;
        const my = cy + Math.sin(ma) * 33;
        ctx.fillStyle = "rgba(16, 185, 129, 0.65)";
        ctx.beginPath(); ctx.arc(mx, my, 0.7, 0, Math.PI * 2); ctx.fill();
    }

    // 中央全息投影透镜与微型战术状态光环 (Central Holo Projector Lens)
    ctx.fillStyle = "#010806";
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.fill();

    // 全息十字微准星
    ctx.strokeStyle = "rgba(0, 229, 255, 0.75)";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(cx - 7, cy); ctx.lineTo(cx + 7, cy);
    ctx.moveTo(cx, cy - 7); ctx.lineTo(cx, cy + 7);
    ctx.stroke();

    // 4 枚十字方位微型状态 LED
    for (let cLed = 0; cLed < 4; cLed++) {
        const ca = cLed * (Math.PI / 2);
        const clx = cx + Math.cos(ca) * 23;
        const cly = cy + Math.sin(ca) * 23;
        ctx.fillStyle = "#00FF66";
        ctx.beginPath(); ctx.arc(clx, cly, 0.8, 0, Math.PI * 2); ctx.fill();
    }

    // =========================================================================
    // 4. 会议桌上排满一圈的 12 席高精度战术终端、TOP SECRET 机密文件夹与金属签字笔
    // 与四周 12 个座位一一对应，严密顺应圆桌曲率排列
    // 关键朝向规范：
    // - 局部坐标系中，+y 朝向会议桌中心，-y 朝向就坐席位
    // - 笔：笔帽与笔尖朝向桌子中心 (+y)，笔尾朝向座位 (-y)
    // - 文件夹：文件顶部/回形针/TOP SECRET 印章朝向桌子中心 (+y)，公文正文向下流向座位 (-y)
    // - 平板：顶部边框/摄像头/状态栏朝向桌子中心 (+y)，底部触控条朝向座位 (-y)
    // =========================================================================
    for (let k = 0; k < numSeats; k++) {
        const theta = (k + 0.5) * (2 * Math.PI / numSeats) - Math.PI / 2;
        const wx = cx + Math.cos(theta) * itemRadius;
        const wy = cy + Math.sin(theta) * itemRadius;

        ctx.save();
        ctx.translate(wx, wy);
        // 朝向桌心 (+y 指向会议桌中心，-y 指向就座人员)
        ctx.rotate(theta + Math.PI / 2);

        // 4A. 绝密文件夹 / 战术简报公文 (位于座位左侧 x: -18.5 到 -4.5)
        // 规范朝向：文件顶部（回形针、TOP SECRET 戳记）朝向桌心 (+y)，纸张底部朝向座位 (-y)
        const docX = -18.5;
        const docY = -7.5;
        const docW = 14.0;
        const docH = 15.5;

        // 文件夹底层暗影
        ctx.fillStyle = "rgba(0, 0, 0, 0.38)";
        ctx.fillRect(docX + 0.8, docY + 0.8, docW, docH);

        // 文件夹真皮封套 (深蓝黑 #0c131d 搭配金色护角)
        ctx.fillStyle = "#0c131d";
        ctx.fillRect(docX, docY, docW, docH);
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 0.6;
        ctx.strokeRect(docX, docY, docW, docH);

        // 4 角黄铜/金属防磨包角
        ctx.fillStyle = "#d97706";
        ctx.fillRect(docX, docY, 1.4, 1.4);
        ctx.fillRect(docX + docW - 1.4, docY, 1.4, 1.4);
        ctx.fillRect(docX, docY + docH - 1.4, 1.4, 1.4);
        ctx.fillRect(docX + docW - 1.4, docY + docH - 1.4, 1.4, 1.4);

        // 左侧皮革书脊压痕线
        ctx.strokeStyle = "#05090f";
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(docX + 1.8, docY);
        ctx.lineTo(docX + 1.8, docY + docH);
        ctx.stroke();

        // 内部雪白机密公文纸张 (内页摊开效果)
        const pX = docX + 2.5;
        const pY = docY + 1.2;
        const pW = docW - 3.5;
        const pH = docH - 2.4;
        ctx.fillStyle = "#f1f5f9";
        ctx.fillRect(pX, pY, pW, pH);

        // 顶部金属票夹 / 镀金回形针 (朝向桌心 +y，即 pY + pH 顶部)
        ctx.fillStyle = "#f59e0b";
        ctx.fillRect(pX + 1.2, pY + pH - 1.6, 2.2, 1.8);
        ctx.strokeStyle = "#b45309";
        ctx.lineWidth = 0.4;
        ctx.strokeRect(pX + 1.2, pY + pH - 1.6, 2.2, 1.8);

        // 绝密公文右上角红色 TOP SECRET 戳记 (朝向桌心 +y，右上角)
        ctx.fillStyle = "rgba(239, 68, 68, 0.25)";
        ctx.fillRect(pX + pW - 4.4, pY + pH - 3.2, 3.6, 2.0);
        ctx.strokeStyle = "#ef4444";
        ctx.lineWidth = 0.5;
        ctx.strokeRect(pX + pW - 4.4, pY + pH - 3.2, 3.6, 2.0);

        // 纸张上 4 排深灰微型横向打印正文线条 (从 +y 朝向 -y 排列)
        ctx.strokeStyle = "#94a3b8";
        ctx.lineWidth = 0.5;
        for (let rw = 0; rw < 4; rw++) {
            const ry = pY + pH - 4.8 - rw * 1.8;
            ctx.beginPath();
            ctx.moveTo(pX + 1.2, ry);
            ctx.lineTo(pX + pW - 1.2, ry);
            ctx.stroke();
        }

        // 4B. 金属行政签字笔 / 战术手写笔 (摆放在文件夹与平板电脑之间)
        // 关键规范：笔帽与笔尖朝向桌子中心 (+y)，笔尾朝向座位 (-y)
        const penX = -2.8;
        const penW = 1.8;
        const penTailY = -5.8;  // 笔尾朝向座位 (-y)
        const penNibY = 6.2;    // 笔尖朝向桌心 (+y)
        const penBodyH = 12.0;

        // 笔下细微投影
        ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
        ctx.fillRect(penX + 0.6, penTailY + 0.6, penW, penBodyH);

        // 1) 笔尾 (Pen End Cap / Tail，朝向座位 -y)
        ctx.fillStyle = "#475569";
        drawRoundRect(penX - 0.1, penTailY, penW + 0.2, 1.6, 0.7);
        ctx.fill();

        // 2) 钛黑金属笔杆主体 (Pen Barrel)
        const penGrad = ctx.createLinearGradient(penX, 0, penX + penW, 0);
        penGrad.addColorStop(0, "#0f172a");
        penGrad.addColorStop(0.5, "#334155");
        penGrad.addColorStop(1, "#0f172a");
        ctx.fillStyle = penGrad;
        ctx.fillRect(penX, penTailY + 1.6, penW, 6.5);

        // 3) 中段高亮镀铬饰环 (Chrome Accent Ring)
        ctx.fillStyle = "#cbd5e1";
        ctx.fillRect(penX - 0.15, penTailY + 8.1, penW + 0.3, 0.9);

        // 4) 笔帽 (Pen Cap，朝向桌心 +y)
        ctx.fillStyle = "#090d16";
        ctx.fillRect(penX - 0.1, penTailY + 9.0, penW + 0.2, 2.5);

        // 笔夹 (Pocket Clip，附着在笔帽上，朝向右侧)
        ctx.strokeStyle = "#cbd5e1";
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        ctx.moveTo(penX + penW + 0.2, penTailY + 8.5);
        ctx.lineTo(penX + penW + 0.2, penTailY + 11.2);
        ctx.stroke();

        // 5) 黄金色锥形笔尖 (Golden Nib，精准朝向桌心 +y 尖锐聚拢)
        ctx.fillStyle = "#fbbf24";
        ctx.beginPath();
        ctx.moveTo(penX, penTailY + 11.5);
        ctx.lineTo(penX + penW, penTailY + 11.5);
        ctx.lineTo(penX + penW / 2, penNibY);
        ctx.closePath();
        ctx.fill();

        // 铱金笔尖微亮点
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(penX + penW / 2, penNibY - 0.2, 0.3, 0, Math.PI * 2);
        ctx.fill();

        // 4C. 平板电脑 / 战术终端 (位于座位右侧 x: 1.5 到 18.0)
        // 规范朝向：顶部边框与状态栏朝向桌心 (+y)，底部触控条朝向座位 (-y)
        const tabX = 1.5;
        const tabY = -6.0;
        const tabW = 16.5;
        const tabH = 12.5;

        // 终端微阴影
        ctx.fillStyle = "rgba(0, 0, 0, 0.38)";
        ctx.fillRect(tabX + 0.8, tabY + 0.8, tabW, tabH);

        // 钛灰哑光外壳
        drawRoundRect(tabX, tabY, tabW, tabH, 1.6);
        ctx.fillStyle = "#0b131c";
        ctx.fill();
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 0.7;
        ctx.stroke();

        // 顶部边框微型前置摄像头与光线传感器 (朝向桌心 +y 边缘)
        ctx.fillStyle = "#04080c";
        ctx.beginPath();
        ctx.arc(tabX + tabW / 2, tabY + tabH - 0.7, 0.55, 0, Math.PI * 2);
        ctx.fill();

        // 战术蓝光液晶显示屏
        const scrX = tabX + 1.2;
        const scrY = tabY + 1.2;
        const scrW = tabW - 2.4;
        const scrH = tabH - 2.4;

        const scrGrad = ctx.createLinearGradient(scrX, scrY + scrH, scrX + scrW, scrY);
        scrGrad.addColorStop(0, "#032845");
        scrGrad.addColorStop(0.5, "#0b355c");
        scrGrad.addColorStop(1, "#061c3a");
        ctx.fillStyle = scrGrad;
        ctx.fillRect(scrX, scrY, scrW, scrH);

        ctx.strokeStyle = "#00CCFF";
        ctx.lineWidth = 0.6;
        ctx.strokeRect(scrX, scrY, scrW, scrH);

        // 屏幕高精 UI 与动态频谱波形
        ctx.save();
        ctx.beginPath();
        ctx.rect(scrX, scrY, scrW, scrH);
        ctx.clip();

        // 水平细微扫描线
        ctx.strokeStyle = "rgba(0, 229, 255, 0.18)";
        ctx.lineWidth = 0.4;
        for (let l = scrY + 1.2; l < scrY + scrH; l += 1.6) {
            ctx.beginPath();
            ctx.moveTo(scrX, l);
            ctx.lineTo(scrX + scrW, l);
            ctx.stroke();
        }


        // 顶部微型战术状态文字条 (朝向桌心 +y)
        ctx.fillStyle = "rgba(0, 229, 255, 0.75)";
        ctx.fillRect(scrX + 1.0, scrY + scrH - 1.4, 4.0, 0.6);

        // 底部触控指示条 (朝向座位 -y)
        ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
        ctx.fillRect(scrX + scrW / 2 - 2.0, scrY + 0.6, 4.0, 0.5);

        // 45° 玻璃反光
        ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
        ctx.beginPath();
        ctx.moveTo(scrX, scrY);
        ctx.lineTo(scrX + 4.5, scrY);
        ctx.lineTo(scrX + 1.5, scrY + scrH);
        ctx.lineTo(scrX, scrY + scrH);
        ctx.closePath();
        ctx.fill();

        ctx.restore();

        // 平板右上角绿/蓝微型指示灯点 (朝向桌心 +y 侧)
        ctx.fillStyle = (k % 3 === 0) ? "#00FF66" : "#00E5FF";
        ctx.beginPath();
        ctx.arc(scrX + scrW - 1.2, scrY + scrH - 1.2, 0.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    // =========================================================================
    // 5. 大圆会议桌悬挂发光灯环 (圆环形灯环保持原本形状与颜色，做出一颗一颗微型灯珠和发光点亮效果)
    // 半径严格保持原本 143px，配色保持天空蓝/极光青蓝 (rgba(56, 189, 248, 0.95) 与 #00E5FF)
    // =========================================================================
    const ringRadius = 143;
    const numBeads = 64; // 64 颗高精度独立 LED 灯珠

    // 5A. 灯环在木质桌面上的宏大发光光晕与泛光投影
    ctx.strokeStyle = "rgba(56, 189, 248, 0.24)";
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(cx, cy, ringRadius, 0, Math.PI * 2);
    ctx.stroke();

    // 5B. 原原本本的圆环灯槽基座导轨 (宽 8px 的金属灯环凹槽)
    ctx.strokeStyle = "#041620";
    ctx.lineWidth = 7.5;
    ctx.beginPath();
    ctx.arc(cx, cy, ringRadius, 0, Math.PI * 2);
    ctx.stroke();

    // 双侧导轨金属边缘线
    ctx.strokeStyle = "#0284c7";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(cx, cy, ringRadius - 3.8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, ringRadius + 3.8, 0, Math.PI * 2);
    ctx.stroke();

    // 导轨中央高亮青蓝光纤发光管
    ctx.strokeStyle = "rgba(56, 189, 248, 0.65)";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(cx, cy, ringRadius, 0, Math.PI * 2);
    ctx.stroke();

    // 5C. 一颗一颗清晰可辨的 LED 灯珠与点亮效果 ("做出一颗一颗灯珠和点亮的效果")
    for (let b = 0; b < numBeads; b++) {
        const bAngle = b * (Math.PI * 2 / numBeads);
        const bx = cx + Math.cos(bAngle) * ringRadius;
        const by = cy + Math.sin(bAngle) * ringRadius;


        // 1) 微型灯珠固定金属底座
        ctx.fillStyle = "#010e17";
        ctx.beginPath();
        ctx.arc(bx, by, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#0369a1";
        ctx.lineWidth = 0.5;
        ctx.stroke();


        // 3) 原版经典青蓝发光灯体核心 (Electric Cyan Phosphor Lens)
        ctx.fillStyle = "#00E5FF";
        ctx.beginPath();
        ctx.arc(bx, by, 1.35, 0, Math.PI * 2);
        ctx.fill();

        // 4) 极其明亮的一颗颗点亮发光极小亮点 (Specular Lit Phosphor Core)
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(bx, by, 0.65, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.restore();
}
window.drawConferenceTableSystem = drawConferenceTableSystem;
// =========================================================
// 会议桌动态层 (动静分离，2026-11-05)：全息光环呼吸 + 平板波形 + 灯珠光晕
// 只画随时间变化的元素；静态部分已预渲染进缓存
// =========================================================
// 2026-11-21 动态层节流缓存：每 0.1s 重绘一次进离屏缓存，其余帧直接贴图（见 __dynDrawCached）。
function drawConferenceTableSystemDynamic(ctx, cx, cy, radius = 155) {
    __dynDrawCached(ctx, 'drawConferenceTableSystemDynamic', 420, 420, cx, cy, (octx) => drawConferenceTableSystemDynamicImpl(octx, cx, cy, radius));
}
function drawConferenceTableSystemDynamicImpl(ctx, cx, cy, radius = 155) {
    const time = Date.now() * 0.001;
    const numSeats = 12;
    const itemRadius = 118;

    // 动态1：中央全息透镜光环呼吸 + 内圈辉光
    const holoPulse = Math.sin(time * 3.0) * 0.2 + 0.8;
    ctx.strokeStyle = `rgba(0, 229, 255, ${0.75 * holoPulse})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = `rgba(0, 229, 255, ${0.15 * holoPulse})`;
    ctx.beginPath();
    ctx.arc(cx, cy, 14, 0, Math.PI * 2);
    ctx.fill();

    // 动态2：12 块平板的实时波形曲线
    for (let k = 0; k < numSeats; k++) {
        const theta = (k + 0.5) * (2 * Math.PI / numSeats) - Math.PI / 2;
        const wx = cx + Math.cos(theta) * itemRadius;
        const wy = cy + Math.sin(theta) * itemRadius;

        ctx.save();
        ctx.translate(wx, wy);
        ctx.rotate(theta + Math.PI / 2);

        const tabX = 1.5;
        const tabY = -6.0;
        const tabW = 16.5;
        const tabH = 12.5;
        const scrX = tabX + 1.2;
        const scrY = tabY + 1.2;
        const scrW = tabW - 2.4;
        const scrH = tabH - 2.4;

        ctx.save();
        ctx.beginPath();
        ctx.rect(scrX, scrY, scrW, scrH);
        ctx.clip();

        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        for (let bx = 0; bx < scrW - 1; bx += 1.2) {
            const by = scrY + scrH / 2 + Math.sin(time * 5.0 + bx * 0.9 + k * 1.5) * 1.4;
            if (bx === 0) ctx.moveTo(scrX + 0.5 + bx, by);
            else ctx.lineTo(scrX + 0.5 + bx, by);
        }
        ctx.stroke();

        ctx.restore();
        ctx.restore();
    }

    // 动态3：64 颗 LED 灯珠发光光晕（顺时针巡回微波动效）
    const ringRadius = 143;
    const numBeads = 64;
    for (let b = 0; b < numBeads; b++) {
        const bAngle = b * (Math.PI * 2 / numBeads);
        const bx = cx + Math.cos(bAngle) * ringRadius;
        const by = cy + Math.sin(bAngle) * ringRadius;
        const beadPulse = Math.sin(time * 3.2 + b * 0.35) * 0.18 + 0.82;

        ctx.fillStyle = `rgba(56, 189, 248, ${0.48 * beadPulse})`;
        ctx.beginPath();
        ctx.arc(bx, by, 3.8, 0, Math.PI * 2);
        ctx.fill();
    }
}
window.drawConferenceTableSystemDynamic = drawConferenceTableSystemDynamic;

// =========================================================
// 服务器集群 (从 Level 7/8 移植并动静分离，2026-11-05)
// =========================================================
function drawServerCluster(ctx, cx, cy, angle = 0, scale = 1.0, freezeTime = 0) {
    ctx.save();
    ctx.translate(cx, cy);
    if (angle !== 0) ctx.rotate(angle);
    if (scale !== 1.0) ctx.scale(scale, scale);

    const time = freezeTime ? 0 : Date.now() * 0.001;
    const numCabinets = 5;
    const cabW = 66; // 单机柜宽 66px (约为角色模型 26px 的 2.54 倍，显著宽厚)
    const cabH = 96; // 单机柜深 96px
    const totalW = numCabinets * cabW; // 330px 总宽 (放大 2.36 倍)
    const halfW = totalW / 2;
    const halfH = cabH / 2;

    // --- 0. 地坪散热与重型机房减震基座 (Floor Heavy Vibration-Damping Base) ---
    ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
    ctx.fillRect(-halfW - 4, -halfH + 4, totalW + 8, cabH + 4);

    // 强化机房钢质底座槽钢 (Heavy Steel Base Frame)
    ctx.fillStyle = "#010e0b";
    ctx.fillRect(-halfW - 2, -halfH, totalW + 4, cabH);
    ctx.strokeStyle = "#043327";
    ctx.lineWidth = 1.8;
    ctx.strokeRect(-halfW - 2, -halfH, totalW + 4, cabH);

    // 底部机柜固定膨胀地脚螺栓
    for (let c = 0; c < numCabinets; c++) {
        const bx = -halfW + c * cabW;
        ctx.fillStyle = "#021a14";
        ctx.fillRect(bx + 4, halfH - 3, 6, 2.5);
        ctx.fillRect(bx + cabW - 10, halfH - 3, 6, 2.5);
        ctx.fillStyle = "#10b981";
        ctx.beginPath(); ctx.arc(bx + 7, halfH - 1.8, 0.9, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(bx + cabW - 7, halfH - 1.8, 0.9, 0, Math.PI * 2); ctx.fill();
    }

    // 机柜专业职能分类定义与多彩主题配置
    const cabinetConfigs = [
        { id: "SRV-01", name: "CRYPTO", primaryColor: "#c084fc", accentColor: "#00E5FF", beacon: "#d946ef" },
        { id: "SRV-02", name: "NEURAL", primaryColor: "#00FF66", accentColor: "#a3e635", beacon: "#10b981" },
        { id: "SRV-03", name: "MAINFRAME", primaryColor: "#fbbf24", accentColor: "#ef4444", beacon: "#f59e0b" },
        { id: "SRV-04", name: "RADAR-FX", primaryColor: "#00E5FF", accentColor: "#3b82f6", beacon: "#38bdf8" },
        { id: "SRV-05", name: "SIM-CORE", primaryColor: "#f43f5e", accentColor: "#fb923c", beacon: "#ef4444" }
    ];

    // --- 1. 逐个绘制 5 个大型独立机柜 ---
    for (let c = 0; c < numCabinets; c++) {
        const cabX = -halfW + c * cabW;
        const cfg = cabinetConfigs[c];

        // 1A. 单机柜外壳装甲框 (Heavy Armored Exterior Frame with Chamfers)
        const gradCasing = ctx.createLinearGradient(cabX, -halfH, cabX + cabW, -halfH + cabH);
        gradCasing.addColorStop(0, "#06241d");
        gradCasing.addColorStop(0.35, "#093328");
        gradCasing.addColorStop(0.7, "#041b16");
        gradCasing.addColorStop(1, "#02120e");
        ctx.fillStyle = gradCasing;
        ctx.fillRect(cabX, -halfH, cabW, cabH);

        // 外框装甲精细倒角描边
        ctx.strokeStyle = "#0d4a3c";
        ctx.lineWidth = 1.4;
        ctx.strokeRect(cabX + 0.7, -halfH + 0.7, cabW - 1.4, cabH - 1.4);

        // 顶部门楣金属横梁与机柜专业铭牌 (Header Nameplate)
        ctx.fillStyle = "#031712";
        ctx.fillRect(cabX + 2, -halfH + 2, cabW - 4, 11);
        ctx.strokeStyle = "#064e3b";
        ctx.lineWidth = 0.8;
        ctx.strokeRect(cabX + 2, -halfH + 2, cabW - 4, 11);

        // 顶棚激光蚀刻机柜编号与职能
        ctx.font = "bold 5.2px monospace";
        ctx.fillStyle = cfg.primaryColor;
        ctx.textAlign = "center";
        ctx.fillText(cfg.id, cabX + cabW / 2 - 10, -halfH + 9.5);

        ctx.font = "bold 4.4px monospace";
        ctx.fillStyle = "#a7f3d0";
        ctx.textAlign = "left";
        ctx.fillText(cfg.name, cabX + cabW / 2 + 1, -halfH + 9.5);


        // 1B. 内部深暗机架舱室 (Dark Recessed Equipment Bay)
        const bayX = cabX + 5.0;
        const bayY = -halfH + 15.0;
        const bayW = cabW - 10.0; // 56px
        const bayH = cabH - 22.0; // 74px

        ctx.fillStyle = "#010a08";
        ctx.fillRect(bayX, bayY, bayW, bayH);
        ctx.strokeStyle = "#053d30";
        ctx.lineWidth = 1.0;
        ctx.strokeRect(bayX, bayY, bayW, bayH);

        // 左右 19 英寸机架立柱与 EIA 方孔导轨 (Vertical EIA-310 Heavy Mounting Rails)
        ctx.fillStyle = "#04241c";
        ctx.fillRect(bayX, bayY, 3.2, bayH);
        ctx.fillRect(bayX + bayW - 3.2, bayY, 3.2, bayH);

        ctx.fillStyle = "#010806";
        for (let ry = bayY + 2.5; ry < bayY + bayH - 2; ry += 3.8) {
            ctx.fillRect(bayX + 0.8, ry, 1.6, 1.6);
            ctx.fillRect(bayX + bayW - 2.4, ry, 1.6, 1.6);
        }

        // 1C. 纵向排列的多层服务器抽屉 (7 层 1U/2U 刀片服务器机箱)
        const numServers = 7;
        const srvH = 8.6;
        const srvGap = 1.6;
        const startSrvY = bayY + 1.6;

        for (let s = 0; s < numServers; s++) {
            const sy = startSrvY + s * (srvH + srvGap);
            const sx = bayX + 3.8;
            const sw = bayW - 7.6; // ~48.4px

            // 服务器外壳金属底板渐变
            const srvGrad = ctx.createLinearGradient(sx, sy, sx + sw, sy + srvH);
            srvGrad.addColorStop(0, "#0a261f");
            srvGrad.addColorStop(0.35, "#103a30");
            srvGrad.addColorStop(0.7, "#0d2e26");
            srvGrad.addColorStop(1, "#071c17");
            ctx.fillStyle = srvGrad;
            ctx.fillRect(sx, sy, sw, srvH);

            // 服务器上下边缘微细装甲倒角线条
            ctx.strokeStyle = "rgba(52, 211, 153, 0.4)";
            ctx.lineWidth = 0.5;
            ctx.strokeRect(sx, sy, sw, srvH);

            // 左右双侧机架抽拉拉手 (Rack Handles)
            ctx.fillStyle = "#031712";
            ctx.fillRect(sx + 0.4, sy + 1.2, 1.4, srvH - 2.4);
            ctx.fillRect(sx + sw - 1.8, sy + 1.2, 1.4, srvH - 2.4);
            ctx.fillStyle = "#059669";
            ctx.fillRect(sx + 0.6, sy + 2.0, 0.8, srvH - 4.0);
            ctx.fillRect(sx + sw - 1.4, sy + 2.0, 0.8, srvH - 4.0);

            // --- 左侧：热插拔 NVMe/SSD 硬盘仓 (Hot-Swap Drive Caddies with Status LEDs) ---
            const driveW = 3.6;
            const driveGap = 1.0;
            const numDrives = 3;
            const driveStartX = sx + 2.6;

            for (let d = 0; d < numDrives; d++) {
                const dx = driveStartX + d * (driveW + driveGap);
                ctx.fillStyle = "#02120e";
                ctx.fillRect(dx, sy + 1.2, driveW, srvH - 2.4);
                ctx.strokeStyle = "#064e3b";
                ctx.lineWidth = 0.4;
                ctx.strokeRect(dx, sy + 1.2, driveW, srvH - 2.4);

                // 硬盘插拔手柄扣
                ctx.fillStyle = "#06382b";
                ctx.fillRect(dx + 0.6, sy + srvH - 3.2, driveW - 1.2, 1.4);

            }

            // --- 中间：高精度六角形蜂窝状散热网格 (Honeycomb Cooling Mesh) ---
            const meshX = driveStartX + numDrives * (driveW + driveGap) + 1.4;
            const meshW = 16.5; // 16.5px 宽进风网格
            const meshY = sy + 1.0;
            const meshH = srvH - 2.0;

            // 风道暗部与微弱科技气流内光
            ctx.fillStyle = "rgba(4, 38, 29, 0.85)";
            ctx.fillRect(meshX, meshY, meshW, meshH);

            // 雕刻正六边形蜂窝微阵列 (True Hexagonal Lattice)
            ctx.strokeStyle = "rgba(52, 211, 153, 0.65)";
            ctx.lineWidth = 0.4;
            for (let hx = meshX + 1.1; hx < meshX + meshW - 0.6; hx += 2.2) {
                for (let hy = meshY + 1.0; hy < meshY + meshH - 0.4; hy += 1.8) {
                    const stagger = (Math.round((hx - meshX) / 2.2) % 2 === 1) ? 0.9 : 0;
                    const chy = hy + stagger;
                    if (chy >= meshY + meshH - 0.3) continue;

                    ctx.beginPath();
                    for (let a = 0; a < 6; a++) {
                        const ang = (Math.PI / 3) * a;
                        const px = hx + 0.85 * Math.cos(ang);
                        const py = chy + 0.85 * Math.sin(ang);
                        if (a === 0) ctx.moveTo(px, py);
                        else ctx.lineTo(px, py);
                    }
                    ctx.closePath();
                    ctx.stroke();
                }
            }

            // --- 右侧：多彩丰富绚丽的 LED 指示灯矩阵与微型 LCD 仪表窗 ---
            const rightAreaX = meshX + meshW + 1.6;
            const rightAreaW = (sx + sw - 2.4) - rightAreaX;

            // 特殊 Master 节点绘制微型高科技 LCD 状态视窗 (Mini Telemetry LCD)
            const hasLcd = (s === 1 && (c === 1 || c === 2 || c === 3));
            if (hasLcd) {
                ctx.fillStyle = "#02120e";
                ctx.fillRect(rightAreaX, sy + 1.2, rightAreaW - 0.6, srvH - 2.4);
                ctx.strokeStyle = cfg.primaryColor;
                ctx.lineWidth = 0.5;
                ctx.strokeRect(rightAreaX, sy + 1.2, rightAreaW - 0.6, srvH - 2.4);
            }
        }

        // 1D. 四角重型钛合金装甲加固角铁与六角沉头螺栓 (Heavy Corner Brackets & Hex Bolts)
        const cornerSize = 4.2;
        const cornerOffsets = [
            [cabX + 2, -halfH + 2],
            [cabX + cabW - 2 - cornerSize, -halfH + 2],
            [cabX + 2, halfH - 2 - cornerSize],
            [cabX + cabW - 2 - cornerSize, halfH - 2 - cornerSize]
        ];
        cornerOffsets.forEach(([bx, by]) => {
            ctx.fillStyle = "#010e0b";
            ctx.fillRect(bx, by, cornerSize, cornerSize);
            ctx.strokeStyle = "#0d4a3c";
            ctx.lineWidth = 0.6;
            ctx.strokeRect(bx, by, cornerSize, cornerSize);

            // 六角螺栓
            ctx.fillStyle = "#10b981";
            ctx.beginPath(); ctx.arc(bx + cornerSize / 2, by + cornerSize / 2, 0.9, 0, Math.PI * 2); ctx.fill();
        });

        // 机柜正面防静电钢化玻璃/金属孔网门边框锁扣与拉手 (Door Frame & Heavy Lock Handle)
        ctx.fillStyle = "#04382c";
        ctx.fillRect(cabX + cabW - 3.2, -halfH + 32, 2.0, 24);
        ctx.fillStyle = "#a7f3d0";
        ctx.fillRect(cabX + cabW - 2.6, -halfH + 38, 1.2, 10);

        // 机柜之间模块化防爆重缝拼装线 (Inter-cabinet Heavy Seams)
        if (c < numCabinets - 1) {
            ctx.strokeStyle = "#010a08";
            ctx.lineWidth = 2.0;
            ctx.beginPath();
            ctx.moveTo(cabX + cabW, -halfH);
            ctx.lineTo(cabX + cabW, halfH);
            ctx.stroke();

            ctx.strokeStyle = "#064e3b";
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(cabX + cabW, -halfH + 2);
            ctx.lineTo(cabX + cabW, halfH - 2);
            ctx.stroke();
        }
    }

    // --- 2. 横贯 5 机柜后部的重型发光光纤主干桥架 (Top Multi-Color Optical Trunk Duct) ---
    const racewayH = 5.0;
    ctx.fillStyle = "#010b09";
    ctx.fillRect(-halfW, -halfH - racewayH, totalW, racewayH);
    ctx.strokeStyle = "#064e3b";
    ctx.lineWidth = 1.0;
    ctx.strokeRect(-halfW, -halfH - racewayH, totalW, racewayH);

    // 内部四路多彩发光光纤光缆 (Emerald Green, Electric Cyan, Neon Purple, Safety Amber)
    const fibers = [
        { color: "#00FF66", yPct: 0.2 },
        { color: "#00E5FF", yPct: 0.45 },
        { color: "#c084fc", yPct: 0.7 },
        { color: "#fbbf24", yPct: 0.9 }
    ];
    fibers.forEach(fib => {
        ctx.strokeStyle = fib.color;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(-halfW + 4, -halfH - racewayH * fib.yPct);
        ctx.lineTo(halfW - 4, -halfH - racewayH * fib.yPct);
        ctx.stroke();
    });

    // 桥架外壳高光金属倒角反射线
    ctx.strokeStyle = "rgba(52, 211, 153, 0.45)";
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(-halfW, -halfH);
    ctx.lineTo(halfW, -halfH);
    ctx.stroke();

    ctx.restore();
}
window.drawServerCluster = drawServerCluster;

// =========================================================
// 服务器集群动态层 (动静分离，2026-11-05)：信标灯 + 硬盘 LED + LCD 波形 + VU 柱 + LED 阵列
// 只画随时间变化的元素；静态部分已预渲染进缓存
// =========================================================
// 2026-11-21 动态层节流缓存：每 0.1s 重绘一次进离屏缓存，其余帧直接贴图（见 __dynDrawCached）。
function drawServerClusterDynamic(ctx, cx, cy, angle = 0, scale = 1.0) {
    __dynDrawCached(ctx, 'drawServerClusterDynamic', 320, 220, cx, cy, (octx) => drawServerClusterDynamicImpl(octx, cx, cy, angle, scale));
}
function drawServerClusterDynamicImpl(ctx, cx, cy, angle = 0, scale = 1.0) {
    const time = Date.now() * 0.001;

    ctx.save();
    ctx.translate(cx, cy);
    if (angle !== 0) ctx.rotate(angle);
    if (scale !== 1.0) ctx.scale(scale, scale);

    const numCabinets = 5;
    const cabW = 66;
    const cabH = 96;
    const halfW = numCabinets * cabW / 2;
    const halfH = cabH / 2;

    // 机柜专业职能分类定义与多彩主题配置（与静态函数一致）
    const cabinetConfigs = [
        { id: "SRV-01", name: "CRYPTO", primaryColor: "#c084fc", accentColor: "#00E5FF", beacon: "#d946ef" },
        { id: "SRV-02", name: "NEURAL", primaryColor: "#00FF66", accentColor: "#a3e635", beacon: "#10b981" },
        { id: "SRV-03", name: "MAINFRAME", primaryColor: "#fbbf24", accentColor: "#ef4444", beacon: "#f59e0b" },
        { id: "SRV-04", name: "RADAR-FX", primaryColor: "#00E5FF", accentColor: "#3b82f6", beacon: "#38bdf8" },
        { id: "SRV-05", name: "SIM-CORE", primaryColor: "#f43f5e", accentColor: "#fb923c", beacon: "#ef4444" }
    ];

    for (let c = 0; c < numCabinets; c++) {
        const cabX = -halfW + c * cabW;
        const cfg = cabinetConfigs[c];

        // 动态1：机柜门楣顶部双色状态信标灯塔
        const bPulse = Math.sin(time * 3.5 + c * 1.6) > -0.1;
        ctx.fillStyle = bPulse ? cfg.beacon : "#042018";
        ctx.beginPath(); ctx.arc(cabX + 6.5, -halfH + 7.5, 1.4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = (bPulse ? "#ffffff" : "#02120e");
        ctx.beginPath(); ctx.arc(cabX + 6.5, -halfH + 7.5, 0.7, 0, Math.PI * 2); ctx.fill();

        ctx.fillStyle = (Math.sin(time * 5.2 + c * 2.1) > 0.2) ? cfg.accentColor : "#052e24";
        ctx.beginPath(); ctx.arc(cabX + cabW - 6.5, -halfH + 7.5, 1.4, 0, Math.PI * 2); ctx.fill();

        // 服务器抽屉行定位（与静态函数一致）
        const bayX = cabX + 5.0;
        const bayY = -halfH + 15.0;
        const bayW = cabW - 10.0;
        const numServers = 7;
        const srvH = 8.6;
        const srvGap = 1.6;
        const startSrvY = bayY + 1.6;

        for (let s = 0; s < numServers; s++) {
            const sy = startSrvY + s * (srvH + srvGap);
            const sx = bayX + 3.8;
            const sw = bayW - 7.6;

            // 动态2：硬盘读写指示灯
            const driveW = 3.6;
            const driveGap = 1.0;
            const numDrives = 3;
            const driveStartX = sx + 2.6;
            for (let d = 0; d < numDrives; d++) {
                const dx = driveStartX + d * (driveW + driveGap);
                const dActive = (Math.sin(time * 23 + c * 13 + s * 7 + d * 5) + Math.cos(time * 41 + d * 11)) > 0.4;
                let dColor = "#00FF66";
                if (c === 0) dColor = dActive ? "#00E5FF" : "#0284c7";
                else if (c === 2) dColor = dActive ? "#fbbf24" : "#b45309";
                else if (c === 4) dColor = dActive ? "#f43f5e" : "#881337";
                else dColor = dActive ? "#10b981" : "#064e3b";

                ctx.fillStyle = dColor;
                ctx.fillRect(dx + 1.1, sy + 2.0, 1.4, 1.2);
            }

            // 右侧区域定位
            const meshX = driveStartX + numDrives * (driveW + driveGap) + 1.4;
            const meshW = 16.5;
            const rightAreaX = meshX + meshW + 1.6;
            const rightAreaW = (sx + sw - 2.4) - rightAreaX;

            const hasLcd = (s === 1 && (c === 1 || c === 2 || c === 3));
            if (hasLcd) {
                // 动态3：LCD 内部微型频谱波形
                ctx.strokeStyle = cfg.accentColor;
                ctx.lineWidth = 0.6;
                ctx.beginPath();
                for (let lx = 0; lx < rightAreaW - 2; lx += 1.5) {
                    const ly = sy + srvH / 2 + Math.sin(time * 8 + lx * 0.8 + c) * 1.5;
                    if (lx === 0) ctx.moveTo(rightAreaX + 1 + lx, ly);
                    else ctx.lineTo(rightAreaX + 1 + lx, ly);
                }
                ctx.stroke();
            } else {
                // 动态4：3 阶垂直 VU 柱
                const vuX = rightAreaX + 0.8;
                const vuColors = ["#ef4444", "#fbbf24", "#00FF66"];
                for (let v = 0; v < 3; v++) {
                    const vy = sy + 1.4 + v * 2.0;
                    const vActive = Math.sin(time * 6 + c * 3 + s * 2 + (2 - v)) > -0.2;
                    ctx.fillStyle = vActive ? vuColors[v] : "#041a13";
                    ctx.fillRect(vuX, vy, 1.8, 1.4);
                }

                // 动态5：4 枚主控指示灯
const ledColorsPool = [
                // 根据机柜特色与服务器层级分配绚烂多彩的颜色组合
                [
                    { on: "#c084fc", off: "#2e1065", glow: "rgba(192, 132, 252, 0.5)" }, // 紫色
                    { on: "#00E5FF", off: "#083344", glow: "rgba(0, 229, 255, 0.5)" },   // 冰蓝
                    { on: "#38bdf8", off: "#0c4a6e", glow: "rgba(56, 189, 248, 0.4)" },  // 天蓝
                    { on: "#ffffff", off: "#1e293b", glow: "rgba(255, 255, 255, 0.5)" }   // 纯白
                ],
                [
                    { on: "#00FF66", off: "#022c22", glow: "rgba(0, 255, 102, 0.5)" },   // 翡翠绿
                    { on: "#a3e635", off: "#1a2e05", glow: "rgba(163, 230, 53, 0.5)" },   // 荧光黄绿
                    { on: "#00E5FF", off: "#083344", glow: "rgba(0, 229, 255, 0.5)" },   // 冰蓝
                    { on: "#fbbf24", off: "#451a03", glow: "rgba(251, 191, 36, 0.5)" }   // 琥珀金
                ],
                [
                    { on: "#fbbf24", off: "#451a03", glow: "rgba(251, 191, 36, 0.5)" },   // 琥珀金
                    { on: "#ef4444", off: "#450a0a", glow: "rgba(239, 68, 68, 0.5)" },   // 警戒红
                    { on: "#00FF66", off: "#022c22", glow: "rgba(0, 255, 102, 0.5)" },   // 翡翠绿
                    { on: "#3b82f6", off: "#172554", glow: "rgba(59, 130, 246, 0.5)" }   // 皇家蓝
                ],
                [
                    { on: "#38bdf8", off: "#082f49", glow: "rgba(56, 189, 248, 0.5)" },  // 天蓝
                    { on: "#3b82f6", off: "#172554", glow: "rgba(59, 130, 246, 0.5)" },  // 宝蓝
                    { on: "#d946ef", off: "#4a044e", glow: "rgba(217, 70, 239, 0.5)" },  // 霓虹品红
                    { on: "#00FF66", off: "#022c22", glow: "rgba(0, 255, 102, 0.5)" }   // 翡翠绿
                ],
                [
                    { on: "#ef4444", off: "#450a0a", glow: "rgba(239, 68, 68, 0.5)" },   // 警戒红
                    { on: "#f97316", off: "#431407", glow: "rgba(249, 115, 22, 0.5)" },  // 烈焰橙
                    { on: "#fbbf24", off: "#451a03", glow: "rgba(251, 191, 36, 0.5)" },  // 琥珀金
                    { on: "#ffffff", off: "#1e293b", glow: "rgba(255, 255, 255, 0.5)" }   // 闪光白
                ]
                ][c];
                const ledStartX = vuX + 3.4;
                const ledSpacingX = 2.4;

                for (let l = 0; l < 4; l++) {
                    const lx = ledStartX + l * ledSpacingX;
                    const ly = sy + srvH / 2;
                    const lDef = ledColorsPool[l];

                    let lit = false;
                    if (l === 0) {
                        lit = (Math.sin(time * 3 + c + s) > -0.6);
                    } else if (l === 1) {
                        lit = (Math.sin(time * 19 + c * 11 + s * 17 + l * 7) + Math.cos(time * 37 + s * 23)) > 0.3;
                    } else if (l === 2) {
                        lit = (Math.sin(time * 9.5 + c * 5 + s * 13 + l * 3) > 0.0);
                    } else {
                        lit = (Math.sin(time * 14 + s * 19 + c * 7) > 0.4);
                    }

                    if (lit) {
                        ctx.fillStyle = lDef.glow;
                        ctx.beginPath(); ctx.arc(lx, ly, 1.8, 0, Math.PI * 2); ctx.fill();
                        ctx.fillStyle = lDef.on;
                        ctx.beginPath(); ctx.arc(lx, ly, 0.9, 0, Math.PI * 2); ctx.fill();
                        ctx.fillStyle = "#ffffff";
                        ctx.beginPath(); ctx.arc(lx, ly, 0.4, 0, Math.PI * 2); ctx.fill();
                    } else {
                        ctx.fillStyle = lDef.off;
                        ctx.beginPath(); ctx.arc(lx, ly, 0.7, 0, Math.PI * 2); ctx.fill();
                    }
                }
            }
        }
    }

    ctx.restore();
}
window.drawServerClusterDynamic = drawServerClusterDynamic;
