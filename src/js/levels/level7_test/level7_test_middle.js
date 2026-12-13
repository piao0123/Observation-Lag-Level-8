// =========================================================================
// 全新扇形战术控制台绘制系统 (自 Level 8 移植，完全依据手绘草稿 IMG_7693 设计)
// 包含 5 大核心要素：
// 1. 控制台本身呈扇形（弧形外边、内凹弧形座舱边缘、径向收拢侧翼）
// 2. 前部三个连在一起的弧面显示屏（一体化铰链连接，雷达、频谱、动力监测，角度贴合弧度）
// 3. 屏幕后方中央的机械键盘与操作员滑轮座椅（紧贴内凹工位，带腰托高靠背与扶手，无黑影）
// 4. 左侧操作翼多排控制按钮（方块按键、指示摇臂、金属防护拨动开关）
// 5. 右侧操作翼多排控制按钮（双推子电位器、旋转刻度旋钮、微动矩阵、带黄黑警示圈的大型紧急制动按钮）
// =========================================================================
function getCircularPodWorkstation(cx, cy, angle = 0, scale = 1.0, label = "CIRCULAR POD CONSOLE") {
    const boundR = 65 * scale; // 剔除框半径（比视觉略大，用于视锥剔除）
    const collR = 62 * scale; // 碰撞半径 = 视觉外壳 R_out，16边形逼近
    // 16边形碰撞多边形，贴近圆形视觉
    const points = [];
    for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        points.push({ x: cx + Math.cos(a) * collR, y: cy + Math.sin(a) * collR });
    }
    return {
        type: "circular_pod_workstation",
        cx: cx,
        cy: cy,
        angle: angle,
        scale: scale,
        x: cx - boundR,
        y: cy - boundR,
        w: boundR * 2,
        h: boundR * 2,
        points: points,
        label: label,
        displayName: "CIRCULAR ENCLOSED COMMAND POD",
        noCollision: false,
        hideLabel: true,
        draw: (ctx) => {
            // ===== 动静分离优化 (2026-11-05)：静态预渲染 + 动态叠加 =====
            const cacheKey = '__podCache_' + cx + '_' + cy + '_' + angle + '_' + scale;
            if (!window[cacheKey]) {
                const sz = Math.ceil(boundR * 2 + 20);
                const off = document.createElement('canvas');
                off.width = sz; off.height = sz;
                const octx = off.getContext('2d');
                octx.save();
                octx.translate(sz / 2, sz / 2);
                // 静态绘制（时间冻结在0），反向补偿让 (cx,cy) 落在 offscreen 中心
                octx.translate(-cx, -cy);
                drawCircularPodWorkstation(octx, cx, cy, angle, scale, 1);
                octx.restore();
                window[cacheKey] = { canvas: off, size: sz };
            }
            const c = window[cacheKey];
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(c.canvas, cx - c.size / 2, cy - c.size / 2);
            ctx.imageSmoothingEnabled = true;
            // 动态元素每帧叠加
            drawCircularPodWorkstationDynamic(ctx, cx, cy, angle, scale);
        }
    };
}




// =========================================================
// 三联方形隔间战术控制台 (从 Level 8 移植，2026-11-05)
// =========================================================
function getTripleCubicleWorkstation(cx, cy, angle = 0, scale = 1.0, label = "TRIPLE CUBICLE WORKSTATION") {
    const boundW = 280 * scale;
    const boundH = 106 * scale;
    return {
        type: "triple_cubicle_workstation",
        cx: cx,
        cy: cy,
        angle: angle,
        scale: scale,
        x: cx - boundW / 2,
        y: cy - boundH / 2,
        w: boundW,
        h: boundH,
        label: label,
        displayName: "TRIPLE CUBICLE COMMAND POD",
        noCollision: false,
        hideLabel: true,
        draw: (ctx) => {
            // ===== 动静分离优化 (2026-11-05)：静态预渲染 + 动态叠加 =====
            const cacheKey = '__tripleCache_' + cx + '_' + cy + '_' + angle + '_' + scale;
            if (!window[cacheKey]) {
                const cw = Math.ceil(boundW + 20), ch = Math.ceil(boundH + 20);
                const off = document.createElement('canvas');
                off.width = cw; off.height = ch;
                const octx = off.getContext('2d');
                octx.save();
                octx.translate(cw / 2, ch / 2);
                octx.translate(-cx, -cy);
                drawTripleCubicleWorkstation(octx, cx, cy, angle, scale, 1);
                octx.restore();
                window[cacheKey] = { canvas: off, w: cw, h: ch };
            }
            const c = window[cacheKey];
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(c.canvas, cx - c.w / 2, cy - c.h / 2);
            ctx.imageSmoothingEnabled = true;
            drawTripleCubicleWorkstationDynamic(ctx, cx, cy, angle, scale);
        }
    };
}




// =========================================================
// 指挥讲台 (从 Level 8 移植，2026-11-05)
// =========================================================
// =========================================================================
function getPodium(cx, cy, angle = 0, scale = 1.0, label = "COMMAND PODIUM") {
    const boundW = 60 * scale;
    const boundH = 50 * scale;
    return {
        type: "command_podium",
        cx: cx,
        cy: cy,
        angle: angle,
        scale: scale,
        x: cx - boundW / 2,
        y: cy - boundH / 2,
        w: boundW,
        h: boundH,
        label: label,
        displayName: "COMMAND PODIUM",
        noCollision: true, // 确保角色能自然走入护翼并站上底座
        hideLabel: true,
        draw: (ctx) => {
            drawPodium(ctx, cx, cy, angle, scale);
        }
    };
}

// 生成扇形控制台的高精度物理碰撞多边形顶点及道具对象
function getSectorWorkstation(cx, cy, angle = 0, scale = 1.0, label = "SECTOR WORKSTATION") {
    const R_out = 114 * scale;
    const R_in = 50 * scale;
    const maxTheta = 38 * Math.PI / 180;
    const pts = [];
    const steps = 8;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);

    for (let i = 0; i <= steps; i++) {
        const t = -maxTheta + (2 * maxTheta) * (i / steps);
        const lx = Math.sin(t) * R_out;
        const ly = -Math.cos(t) * R_out;
        pts.push({
            x: Math.round(cx + (lx * cosA - ly * sinA)),
            y: Math.round(cy + (lx * sinA + ly * cosA))
        });
    }
    for (let i = steps; i >= 0; i--) {
        const t = -maxTheta + (2 * maxTheta) * (i / steps);
        const lx = Math.sin(t) * R_in;
        const ly = -Math.cos(t) * R_in;
        pts.push({
            x: Math.round(cx + (lx * cosA - ly * sinA)),
            y: Math.round(cy + (lx * sinA + ly * cosA))
        });
    }

    const boundR = 135 * scale;
    return {
        type: "sector_workstation",
        cx: cx,
        cy: cy,
        angle: angle,
        scale: scale,
        x: cx - boundR,
        y: cy - boundR,
        w: boundR * 2,
        h: boundR * 2,
        points: pts,
        label: label,
        displayName: "SECTOR COMMAND CONSOLE",
        hideLabel: true,
        draw: (ctx) => {
            // ===== 动静分离优化 (2026-11-04)：静态预渲染 + 动态叠加 =====
            const cacheKey = '__wsCache_' + cx + '_' + cy + '_' + angle + '_' + scale;
            if (!window[cacheKey]) {
                const sz = Math.ceil(boundR * 2);
                const off = document.createElement('canvas');
                off.width = sz; off.height = sz;
                const octx = off.getContext('2d');
                octx.save();
                octx.translate(boundR, boundR);
                // 静态绘制（时间冻结在0），注意：原函数内部会 translate(cx,cy)，
                // 这里我们反向补偿，让 (cx,cy) 落在 offscreen 中心
                octx.translate(-cx, -cy);
                drawSectorWorkstation(octx, cx, cy, angle, scale, true);
                octx.restore();
                window[cacheKey] = { canvas: off, size: sz };
            }
            const c = window[cacheKey];
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(c.canvas, cx - boundR, cy - boundR);
            ctx.imageSmoothingEnabled = true;
            // 动态元素每帧叠加
            drawSectorWorkstationDynamic(ctx, cx, cy, angle, scale);
        }
    };
}

// =========================================================
// 服务器集群 (从 Level 8 移植，2026-11-05)
// =========================================================
// =========================================================================


function getServerCluster(cx, cy, angle = 0, scale = 1.0, label = "TACTICAL 5-RACK SERVER CLUSTER") {
    // 整体尺寸放大 2.35 倍：宽 330px，高 96px (单柜宽 66px 远超角色宽度，气势磅礴)
    const boundW = 330 * scale;
    const boundH = 96 * scale;
    const halfW = boundW / 2;
    const halfH = boundH / 2;

    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const localCorners = [
        { x: -halfW, y: -halfH },
        { x: halfW, y: -halfH },
        { x: halfW, y: halfH },
        { x: -halfW, y: halfH }
    ];
    const points = localCorners.map(p => ({
        x: Math.round(cx + (p.x * cosA - p.y * sinA)),
        y: Math.round(cy + (p.x * sinA + p.y * cosA))
    }));

    return {
        type: "server_cluster",
        cx: cx,
        cy: cy,
        angle: angle,
        scale: scale,
        x: cx - halfW,
        y: cy - halfH,
        w: boundW,
        h: boundH,
        points: points,
        label: label,
        displayName: "SERVER CLUSTER RACK ARRAY",
        hideLabel: true,
        draw: (ctx) => {
            // ===== 动静分离优化 (2026-11-05)：静态预渲染 + 动态叠加 =====
            const cacheKey = '__serverCache_' + cx + '_' + cy + '_' + angle + '_' + scale;
            if (!window[cacheKey]) {
                const sz = Math.ceil(Math.hypot(boundW + 10, boundH + 14) + 20);
                const off = document.createElement('canvas');
                off.width = sz; off.height = sz;
                const octx = off.getContext('2d');
                octx.save();
                octx.translate(sz / 2, sz / 2);
                octx.translate(-cx, -cy);
                drawServerCluster(octx, cx, cy, angle, scale, 1);
                octx.restore();
                window[cacheKey] = { canvas: off, size: sz };
            }
            const c = window[cacheKey];
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(c.canvas, cx - c.size / 2, cy - c.size / 2);
            ctx.imageSmoothingEnabled = true;
            // 动态元素每帧叠加
            drawServerClusterDynamic(ctx, cx, cy, angle, scale);
        }
    };
}

// =========================================================================
// Level 8 缓冲区 · 更衣区精密道具绘制系统 (等比 ×0.7 缩放，减细节保清晰)
// 全区总量对标三联工作站 (~140图元, ~60色, 线宽中位 0.8/最大 1.8)
// =========================================================================
function buildCorridorPropBox(cx, cy, angle, w, h, noCollision, type, label, displayName, drawStatic, drawDynamic, cachePrefix) {
    const halfW = w / 2;
    const halfH = h / 2;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const points = [
        { x: -halfW, y: -halfH },
        { x: halfW, y: -halfH },
        { x: halfW, y: halfH },
        { x: -halfW, y: halfH }
    ].map(pt => ({
        x: +(cx + pt.x * cosA - pt.y * sinA).toFixed(1),
        y: +(cy + pt.x * sinA + pt.y * cosA).toFixed(1)
    }));
    const xs = points.map(p => p.x);
    const ys = points.map(p => p.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);

    return {
        type: type,
        cx: cx,
        cy: cy,
        angle: angle,
        x: minX,
        y: minY,
        w: maxX - minX,
        h: maxY - minY,
        points: points,
        label: label,
        displayName: displayName,
        noCollision: noCollision,
        hideLabel: true,
        draw: (ctx) => {
            const cacheKey = cachePrefix + '_v3_ss4_' + cx.toFixed(1) + '_' + cy.toFixed(1) + '_' + angle.toFixed(4);
            if (!window[cacheKey]) {
                const SS = 2; // 2026-11-21 优化：静态缓存超采样 4→2（源像素减 4 倍，drawImage 大降；2x 仍超采样，细字无损）;
                const sz = Math.ceil(Math.hypot(w + 18, h + 18) + 12);
                const off = document.createElement('canvas');
                off.width = sz * SS;
                off.height = sz * SS;
                const octx = off.getContext('2d');
                octx.save();
                octx.scale(SS, SS);
                octx.translate(sz / 2, sz / 2);
                octx.translate(-cx, -cy);
                drawStatic(octx, cx, cy, angle);
                octx.restore();
                // 2026-11-22 优化：2x 下采样一次烘焙进逻辑尺寸缓存（烘焙一次 + 每帧 1:1）。
                const baked = document.createElement('canvas');
                baked.width = sz; baked.height = sz;
                const bctx = baked.getContext('2d');
                bctx.imageSmoothingEnabled = true;
                bctx.imageSmoothingQuality = 'high';
                bctx.drawImage(off, 0, 0, sz, sz);
                window[cacheKey] = { canvas: baked, size: sz };
            }
            const c = window[cacheKey];
            ctx.save();
            ctx.imageSmoothingEnabled = false; // 2026-11-22 优化：静态缓存已烘焙到逻辑尺寸，每帧只是 1:1 平铺，不需要重采样——关掉平滑，强制走最便宜的平铺路径（烘焙一次 + 每帧 1:1）。
            ctx.drawImage(c.canvas, cx - c.size / 2, cy - c.size / 2, c.size, c.size);
            ctx.restore();
            if (drawDynamic) {
                drawDynamic(ctx, cx, cy, angle);
            }
        }
    };
}

// -------------------------------------------------------------------------
// 1. 更衣区：4 门洁净室储物柜 (78.4 x 21.0 = 112x30 ×0.7，靠北墙朝南面向通道)
// -------------------------------------------------------------------------
function drawBufferDressingLockersStatic(ctx, cx, cy, angle) {
    const W = 78.4;
    const H = 21.0;
    const halfW = W / 2;
    const halfH = H / 2;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    // 地面阴影与前缘木塑踏台 (朝向 +y 通道中央)
    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.fillRect(-halfW - 1.5, -halfH + 1.2, W + 3.0, H + 2.2);

    ctx.fillStyle = '#5e432a';
    ctx.fillRect(-halfW + 1, halfH - 4.0, W - 2, 4.0);
    ctx.strokeStyle = '#9c754d';
    ctx.lineWidth = 0.7;
    ctx.strokeRect(-halfW + 1, halfH - 4.0, W - 2, 4.0);

    // 柜体钢制主外壳 (浅灰绿面板 + 深色打底 + 0.8 翡翠倒角)
    const bodyGrad = ctx.createLinearGradient(0, -halfH, 0, halfH - 3.5);
    bodyGrad.addColorStop(0, '#2a423b');
    bodyGrad.addColorStop(0.5, '#3b5c52');
    bodyGrad.addColorStop(1, '#233831');
    ctx.fillStyle = bodyGrad;
    ctx.fillRect(-halfW, -halfH, W, H - 3.5);
    ctx.strokeStyle = '#030807';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-halfW, -halfH, W, H - 3.5);
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(-halfW, -halfH, W, H - 3.5);

    // 4 扇清晰大块门扇 (每门 ~18x13px，并碎成整块)
    const pitch = 19.0;
    const bayW = 17.6;
    const startX = -halfW + 1.9;
    const doorY = -halfH + 3.8;
    const doorH = 12.6;

    for (let i = 0; i < 4; i++) {
        const dx = startX + i * pitch;
        ctx.fillStyle = '#476b60';
        ctx.fillRect(dx, doorY, bayW, doorH);
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 0.7;
        ctx.strokeRect(dx, doorY, bayW, doorH);

        // 合并式百叶通风槽块 (5.6 x 4.6)
        ctx.fillStyle = '#0a1814';
        ctx.fillRect(dx + 1.6, doorY + 1.6, 5.8, 4.4);
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 0.55;
        ctx.strokeRect(dx + 1.6, doorY + 1.6, 5.8, 4.4);

        // 清晰编号铭牌 (L1..L4)
        ctx.font = 'bold 4.2px monospace';
        ctx.fillStyle = '#d1fae5';
        ctx.textAlign = 'center';
        ctx.fillText(`0${i + 1}`, dx + 4.5, doorY + 10.6);

        // 右侧竖向锁柄条 (4.2 x 8.4)
        ctx.fillStyle = '#142326';
        ctx.fillRect(dx + 11.4, doorY + 2.0, 4.4, 8.6);
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 0.55;
        ctx.strokeRect(dx + 11.4, doorY + 2.0, 4.4, 8.6);
    }

    ctx.restore();
}

// 2026-11-21 动态层节流缓存：每 0.1s 重绘一次进离屏缓存，其余帧直接贴图（见 __dynDrawCached）。
function drawBufferDressingLockersDynamic(ctx, cx, cy, angle) {
    __dynDrawCached(ctx, 'drawBufferDressingLockersDynamic', 200, 160, cx, cy, (octx) => drawBufferDressingLockersDynamicImpl(octx, cx, cy, angle));
}
function drawBufferDressingLockersDynamicImpl(ctx, cx, cy, angle) {
    const time = Date.now() * 0.001;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    const startX = -39.2 + 1.9;
    const doorY = -10.5 + 3.8;
    for (let i = 0; i < 4; i++) {
        const dx = startX + i * 19.0;
        const pulse = Math.sin(time * 2.2 + i * 1.7) > 0;
        ctx.fillStyle = (i === 2) ? (pulse ? '#f59e0b' : '#78350f') : (pulse ? '#34d399' : '#064e3b');
        ctx.fillRect(dx + 12.6, doorY + 4.8, 2.0, 3.0);
    }
    ctx.restore();
}

function getBufferDressingLockers(cx, cy, angle) {
    return buildCorridorPropBox(
        cx, cy, angle, 78.4, 21.0, false,
        'buffer_dressing_lockers',
        'BUFFER DRESSING LOCKERS',
        'SEALED DRESSING LOCKERS',
        drawBufferDressingLockersStatic,
        drawBufferDressingLockersDynamic,
        '__bufLockersCache'
    );
}

// -------------------------------------------------------------------------
// 2. 更衣区：缓冲区环境监控屏幕 (64.4 x 18.2 = 92x26 ×0.7，靠北墙朝南面向通道)
// -------------------------------------------------------------------------
function drawBufferDressingMonitorStatic(ctx, cx, cy, angle) {
    const W = 64.4;
    const H = 18.2;
    const halfW = W / 2;
    const halfH = H / 2;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    // 投影 + 墙体安装悬臂板
    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.fillRect(-halfW + 1.0, -halfH + 1.8, W + 1.0, H - 0.5);

    ctx.fillStyle = '#2d4046';
    ctx.fillRect(-20, -halfH, 40, 4.2);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 0.65;
    ctx.strokeRect(-20, -halfH, 40, 4.2);

    // 主机金属壳体 (62 x 14.8)
    const boxX = -31.0;
    const boxY = -halfH + 3.0;
    const boxW = 62.0;
    const boxH = 14.8;
    const frameGrad = ctx.createLinearGradient(0, boxY, 0, boxY + boxH);
    frameGrad.addColorStop(0, '#475f66');
    frameGrad.addColorStop(1, '#202e33');
    ctx.fillStyle = frameGrad;
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.strokeStyle = '#030807';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(boxX, boxY, boxW, boxH);
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 0.85;
    ctx.strokeRect(boxX, boxY, boxW, boxH);

    // 清晰高对比度蓝色监控液晶面板 (56.4 x 11.2，保留外壳翡翠色描边)
    const scrX = boxX + 2.8;
    const scrY = boxY + 1.8;
    const scrW = boxW - 5.6;
    const scrH = boxH - 3.6;
    const scrGrad = ctx.createLinearGradient(scrX, scrY, scrX + scrW, scrY + scrH);
    scrGrad.addColorStop(0, '#020617');
    scrGrad.addColorStop(0.45, '#075985');
    scrGrad.addColorStop(0.75, '#0369a1');
    scrGrad.addColorStop(1, '#020617');
    ctx.fillStyle = scrGrad;
    ctx.fillRect(scrX, scrY, scrW, scrH);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 0.75;
    ctx.strokeRect(scrX, scrY, scrW, scrH);

    // 屏幕内部水平扫描底纹
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.lineWidth = 0.4;
    for (let sy = scrY + 1.6; sy < scrY + scrH - 0.8; sy += 2.0) {
        ctx.beginPath();
        ctx.moveTo(scrX + 0.5, sy);
        ctx.lineTo(scrX + scrW - 0.5, sy);
        ctx.stroke();
    }

    // 双分栏隔线 + 蓝色等宽读数 (气压 / 温度 / O2)
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(scrX + 20.5, scrY + 0.8);
    ctx.lineTo(scrX + 20.5, scrY + scrH - 0.8);
    ctx.moveTo(scrX + 39.0, scrY + 0.8);
    ctx.lineTo(scrX + 39.0, scrY + scrH - 0.8);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.font = 'bold 3.1px monospace';
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText('PRESS', scrX + 1.4, scrY + 3.2);
    ctx.fillText('TEMP', scrX + 21.8, scrY + 3.2);
    ctx.fillText('O2', scrX + 40.4, scrY + 3.2);

    ctx.font = '3.2px monospace';
    ctx.fillStyle = '#e0f2fe';
    ctx.fillText('+18.4P', scrX + 1.4, scrY + 6.5);
    ctx.fillText('21.4C', scrX + 21.8, scrY + 6.5);
    ctx.fillStyle = '#bae6fd';
    ctx.fillText('21.0%', scrX + 40.4, scrY + 6.5);

    // 底部三栏动态指示条暗槽背景
    const barY = scrY + 7.7;
    const barH = 2.2;
    [
        { x: scrX + 1.4, w: 17.5 },
        { x: scrX + 21.8, w: 15.6 },
        { x: scrX + 40.4, w: 14.4 }
    ].forEach(slot => {
        ctx.fillStyle = '#082f49';
        ctx.fillRect(slot.x, barY, slot.w, barH);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
        ctx.lineWidth = 0.4;
        ctx.strokeRect(slot.x, barY, slot.w, barH);
    });

    ctx.restore();
}

// 2026-11-21 动态层节流缓存：每 0.1s 重绘一次进离屏缓存，其余帧直接贴图（见 __dynDrawCached）。
function drawBufferDressingMonitorDynamic(ctx, cx, cy, angle) {
    __dynDrawCached(ctx, 'drawBufferDressingMonitorDynamic', 200, 160, cx, cy, (octx) => drawBufferDressingMonitorDynamicImpl(octx, cx, cy, angle));
}
function drawBufferDressingMonitorDynamicImpl(ctx, cx, cy, angle) {
    const time = Date.now() * 0.001;
    const scrX = -28.2;
    const scrY = -4.3;
    const scrW = 56.4;
    const scrH = 11.2;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    // 1. 屏幕扫描光束 (柔和循环扫过蓝屏)
    const sweepT = (time * 0.42) % 1;
    const sweepX = scrX + 1.0 + sweepT * (scrW - 5.0);
    const sweepGrad = ctx.createLinearGradient(sweepX, 0, sweepX + 4.0, 0);
    sweepGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
    sweepGrad.addColorStop(0.5, 'rgba(125, 211, 252, 0.22)');
    sweepGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = sweepGrad;
    ctx.fillRect(sweepX, scrY + 0.5, 4.0, scrH - 1.0);

    // 2. 三栏实时动态指示条 (PRESS / TEMP / O2)
    const barY = scrY + 8.05;
    const barH = 1.5;
    const bars = [
        { x: scrX + 1.75, maxW: 16.8, ratio: 0.68 + 0.16 * Math.sin(time * 2.1) },
        { x: scrX + 22.15, maxW: 14.9, ratio: 0.58 + 0.14 * Math.sin(time * 1.6 + 1.2) },
        { x: scrX + 40.75, maxW: 13.7, ratio: 0.78 + 0.10 * Math.sin(time * 2.6 + 2.4) }
    ];
    bars.forEach(b => {
        const fillW = Math.max(2.0, b.maxW * b.ratio);
        const barGrad = ctx.createLinearGradient(b.x, 0, b.x + fillW, 0);
        barGrad.addColorStop(0, '#0284c7');
        barGrad.addColorStop(0.75, '#38bdf8');
        barGrad.addColorStop(1, '#e0f2fe');
        ctx.fillStyle = barGrad;
        ctx.fillRect(b.x, barY, fillW, barH);
        // 高亮前端游标线
        ctx.fillStyle = '#f0f9ff';
        ctx.fillRect(b.x + fillW - 0.8, barY - 0.15, 0.8, barH + 0.3);
    });

    // 3. 右上角闪烁蓝屏在线指示灯 + 左上呼吸脉冲点
    const blink = Math.sin(time * 3.8) > 0;
    ctx.fillStyle = blink ? '#38bdf8' : '#0c4a6e';
    ctx.fillRect(22.4, -3.6, 4.0, 1.8);
    if (blink) {
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(23.1, -3.2, 2.6, 1.0);
    }
    const pulseAlpha = 0.45 + 0.55 * (Math.sin(time * 3.0) * 0.5 + 0.5);
    ctx.fillStyle = `rgba(56, 189, 248, ${pulseAlpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(scrX + 17.4, scrY + 2.2, 0.75, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

function getBufferDressingMonitor(cx, cy, angle) {
    return buildCorridorPropBox(
        cx, cy, angle, 64.4, 18.2, true,
        'buffer_dressing_monitor',
        'BUFFER ENV TELEMETRY MONITOR',
        'BUFFER PRESSURE & TEMP MONITOR',
        drawBufferDressingMonitorStatic,
        drawBufferDressingMonitorDynamic,
        '__bufMonitorCacheV2'
    );
}

// -------------------------------------------------------------------------
// 3. 更衣区：双联防污染洗手池 (57.4 x 20.3 = 82x29 ×0.7，靠南墙朝北面向通道)
// -------------------------------------------------------------------------
function drawBufferDressingSinkStatic(ctx, cx, cy, angle) {
    const W = 57.4;
    const H = 20.3;
    const halfW = W / 2;
    const halfH = H / 2;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    // 地面投影 + 拉丝不锈钢主台面
    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.fillRect(-halfW - 1.4, -halfH - 1.2, W + 2.8, H + 2.0);

    const deckGrad = ctx.createLinearGradient(0, -halfH, 0, halfH);
    deckGrad.addColorStop(0, '#5a7882');
    deckGrad.addColorStop(0.5, '#688a96');
    deckGrad.addColorStop(1, '#394f57');
    ctx.fillStyle = deckGrad;
    ctx.fillRect(-halfW, -halfH, W, H);
    ctx.strokeStyle = '#030807';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-halfW, -halfH, W, H);
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(-halfW, -halfH, W, H);

    // 南侧加厚后挡板 (+y 靠南墙) + 前沿木塑防撞条 (-y 朝通道)
    ctx.fillStyle = '#25363c';
    ctx.fillRect(-halfW + 0.8, halfH - 4.2, W - 1.6, 3.6);
    ctx.fillStyle = '#694b31';
    ctx.fillRect(-halfW + 1.0, -halfH + 0.4, W - 2.0, 2.0);

    // 双洁净洗池盆腔 + 排水口 + 朝北探出鹅颈水龙头
    [-11.5, 11.5].forEach(bx => {
        const bw = 18.0;
        const bh = 12.2;
        const by = -halfH + 3.4;

        ctx.fillStyle = '#102722';
        ctx.fillRect(bx - bw / 2, by, bw, bh);
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 0.75;
        ctx.strokeRect(bx - bw / 2, by, bw, bh);

        // 排水孔圆环 (>=4px)
        ctx.fillStyle = '#475569';
        ctx.beginPath();
        ctx.arc(bx, by + bh * 0.56, 2.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 0.55;
        ctx.stroke();

        // 鹅颈水龙头 (由南侧后挡板朝北探出)
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(bx, halfH - 2.2);
        ctx.lineTo(bx, by + 4.4);
        ctx.stroke();
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(bx - 1.8, by + 3.2, 3.6, 2.2);
    });

    // 左侧点睛：琥珀皂液器 (4.2 x 9.0)
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-halfW + 1.8, -halfH + 5.0, 4.2, 8.8);
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 0.55;
    ctx.strokeRect(-halfW + 1.8, -halfH + 5.0, 4.2, 8.8);

    ctx.restore();
}

// 2026-11-21 动态层节流缓存：每 0.1s 重绘一次进离屏缓存，其余帧直接贴图（见 __dynDrawCached）。
function drawBufferDressingSinkDynamic(ctx, cx, cy, angle) {
    __dynDrawCached(ctx, 'drawBufferDressingSinkDynamic', 200, 160, cx, cy, (octx) => drawBufferDressingSinkDynamicImpl(octx, cx, cy, angle));
}
function drawBufferDressingSinkDynamicImpl(ctx, cx, cy, angle) {
    const time = Date.now() * 0.001;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    const fBaseY = 10.15 - 2.2;
    [-11.5, 11.5].forEach((bx, idx) => {
        const active = Math.sin(time * 2.6 + idx * 1.4) > -0.3;
        ctx.fillStyle = active ? '#34d399' : '#064e3b';
        ctx.fillRect(bx - 5.2, fBaseY - 1.0, 2.4, 1.8);
    });
    ctx.restore();
}

function getBufferDressingSink(cx, cy, angle) {
    return buildCorridorPropBox(
        cx, cy, angle, 57.4, 20.3, false,
        'buffer_dressing_sink',
        'BUFFER DECON WASH BASIN',
        'DUAL DECON WASH SINK',
        drawBufferDressingSinkStatic,
        drawBufferDressingSinkDynamic,
        '__bufSinkCache'
    );
}

// -------------------------------------------------------------------------
// 4. 更衣区：壁挂一体式正压防护服 ×4 + 供氧软管 (86.8 x 21.7 = 124x31 ×0.7)
// -------------------------------------------------------------------------
function drawBufferDressingSuitRackStatic(ctx, cx, cy, angle) {
    const W = 86.8;
    const H = 21.7;
    const halfW = W / 2;
    const halfH = H / 2;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    // 投影与不锈钢防潮托盘
    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.fillRect(-halfW - 1.4, -halfH - 1.0, W + 2.8, H + 1.8);

    const trayGrad = ctx.createLinearGradient(0, -halfH, 0, halfH);
    trayGrad.addColorStop(0, '#273f38');
    trayGrad.addColorStop(1, '#182823');
    ctx.fillStyle = trayGrad;
    ctx.fillRect(-halfW, -halfH, W, H);
    ctx.strokeStyle = '#030807';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-halfW, -halfH, W, H);
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(-halfW, -halfH, W, H);

    // 墙面主供氧总管 (+y 靠南墙) + 1 个点睛琥珀截止阀
    const pipeY = halfH - 2.6;
    ctx.fillStyle = '#536e77';
    ctx.fillRect(-halfW + 1.5, pipeY - 1.6, W - 3.0, 3.2);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 0.55;
    ctx.strokeRect(-halfW + 1.5, pipeY - 1.6, W - 3.0, 3.2);

    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-halfW + 2.6, pipeY - 2.2, 4.4, 2.2);

    // 4 套正压防护服 (留足间隔，每套 3~4 个大块清晰零件 >=4px)
    const suitPositions = [-30.6, -10.2, 10.2, 30.6];
    suitPositions.forEach(sx => {
        // 1) 一体式防护服肩胸+袖轮廓
        const suitGrad = ctx.createLinearGradient(sx - 7, -6, sx + 7, 4);
        suitGrad.addColorStop(0, '#628374');
        suitGrad.addColorStop(1, '#395246');
        ctx.fillStyle = suitGrad;
        ctx.beginPath();
        ctx.moveTo(sx - 7.8, 4.6);
        ctx.lineTo(sx - 8.2, -3.6);
        ctx.lineTo(sx - 5.2, -6.8);
        ctx.lineTo(sx + 5.2, -6.8);
        ctx.lineTo(sx + 8.2, -3.6);
        ctx.lineTo(sx + 7.8, 4.6);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 0.75;
        ctx.stroke();

        // 2) 充气头罩 + 朝北(-y)深色全景面罩
        ctx.fillStyle = '#587869';
        ctx.beginPath();
        ctx.ellipse(sx, 0.2, 4.8, 4.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 0.65;
        ctx.stroke();

        ctx.fillStyle = '#07221b';
        ctx.beginPath();
        ctx.ellipse(sx, -2.0, 3.6, 2.1, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 0.65;
        ctx.stroke();

        // 3) 墙面垂下供氧软管 (统一弧线，无碎虚线)
        const tapX = sx + 5.2;
        const portX = sx + 2.8;
        const portY = -3.8;
        ctx.strokeStyle = '#1f2f35';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(tapX, pipeY);
        ctx.bezierCurveTo(tapX + 3.2, pipeY - 5.5, portX + 4.4, portY - 3.2, portX, portY);
        ctx.stroke();
        ctx.strokeStyle = '#6ee7b7';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(tapX, pipeY);
        ctx.bezierCurveTo(tapX + 3.2, pipeY - 5.5, portX + 4.4, portY - 3.2, portX, portY);
        ctx.stroke();
    });

    ctx.restore();
}

// 2026-11-21 动态层节流缓存：每 0.1s 重绘一次进离屏缓存，其余帧直接贴图（见 __dynDrawCached）。
function drawBufferDressingSuitRackDynamic(ctx, cx, cy, angle) {
    __dynDrawCached(ctx, 'drawBufferDressingSuitRackDynamic', 200, 160, cx, cy, (octx) => drawBufferDressingSuitRackDynamicImpl(octx, cx, cy, angle));
}
function drawBufferDressingSuitRackDynamicImpl(ctx, cx, cy, angle) {
    const time = Date.now() * 0.001;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    const suitPositions = [-30.6, -10.2, 10.2, 30.6];
    suitPositions.forEach((sx, idx) => {
        const pulse = Math.sin(time * 2.0 + idx * 1.3) > 0;
        ctx.fillStyle = (idx === 3) ? (pulse ? '#f59e0b' : '#78350f') : (pulse ? '#34d399' : '#064e3b');
        ctx.beginPath();
        ctx.arc(sx + 2.8, -3.8, 1.3, 0, Math.PI * 2);
        ctx.fill();
    });
    ctx.restore();
}

function getBufferDressingSuitRack(cx, cy, angle) {
    return buildCorridorPropBox(
        cx, cy, angle, 86.8, 21.7, false,
        'buffer_dressing_suit_rack',
        'POSITIVE PRESSURE SUIT RACK',
        'POSITIVE-PRESSURE SUIT & O2 RACK',
        drawBufferDressingSuitRackStatic,
        drawBufferDressingSuitRackDynamic,
        '__bufSuitRackCache'
    );
}

// =========================================================================
// Level 8 缓冲区 · 消毒区精密道具绘制系统 (等比 ×0.7 缩放，减细节保清晰)
// 全区总量对标三联工作站 (~140图元, ~60色)；红绿指示灯直接读取通道状态字段
// =========================================================================

// 状态驱动的三态指示灯 (没轮到/暂停=琥珀 #f59e0b，喷洒中=红 #ef4444，已完成=绿 #10b981)
function drawNozzleDualIndicatorLamps(ctx, bx, yRed, yGreen, isSpraying, isDone) {
    if (isSpraying) {
        ctx.fillStyle = '#ef4444';
        ctx.strokeStyle = '#fca5a5';
    } else if (isDone) {
        ctx.fillStyle = '#3b0d0d';
        ctx.strokeStyle = '#1f2937';
    } else {
        ctx.fillStyle = '#f59e0b';
        ctx.strokeStyle = '#fde68a';
    }
    ctx.beginPath();
    ctx.arc(bx, yRed, 1.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 0.5;
    ctx.stroke();

    ctx.fillStyle = isDone ? '#10b981' : (isSpraying ? '#052e22' : '#0b4a35');
    ctx.beginPath();
    ctx.arc(bx, yGreen, 1.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isDone ? '#6ee7b7' : '#1f2937';
    ctx.lineWidth = 0.5;
    ctx.stroke();
}

// -------------------------------------------------------------------------
// 5. 消毒区：地面格栅与废液收集槽 (67.2 x 46.2 = 96x66 ×0.7)
// -------------------------------------------------------------------------
function drawBufferDeconGratingStatic(ctx, cx, cy, angle) {
    const W = 67.2;
    const H = 46.2;
    const halfW = W / 2;
    const halfH = H / 2;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    // 沉坑投影与集液槽底盘
    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.fillRect(-halfW - 1.2, -halfH - 1.2, W + 2.4, H + 2.4);

    ctx.fillStyle = '#061a14';
    ctx.fillRect(-halfW + 1.5, -halfH + 1.5, W - 3.0, H - 3.0);

    // 中央废液收集槽道 + 双多孔排污口 (直径 6.8px)
    ctx.fillStyle = '#0e2d25';
    ctx.fillRect(-halfW + 3.0, -6.5, W - 6.0, 13.0);
    ctx.strokeStyle = '#4f6d63';
    ctx.lineWidth = 0.65;
    ctx.strokeRect(-halfW + 3.0, -6.5, W - 6.0, 13.0);

    [-15, 15].forEach(dx => {
        ctx.fillStyle = '#475f66';
        ctx.beginPath();
        ctx.arc(dx, 0, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 0.6;
        ctx.stroke();
        ctx.fillStyle = '#040a08';
        ctx.beginPath();
        ctx.arc(dx, 0, 1.3, 0, Math.PI * 2);
        ctx.fill();
    });

    // 疏朗清晰的横向拉丝钢格栅条 (8条，留出暗底槽空隙，缩放下明晰不发糊)
    for (let gy = -halfH + 4.8; gy <= halfH - 4.8; gy += 5.2) {
        ctx.fillStyle = '#455e66';
        ctx.fillRect(-halfW + 2.5, gy - 0.9, W - 5.0, 1.8);
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        ctx.moveTo(-halfW + 2.6, gy - 0.8);
        ctx.lineTo(halfW - 2.6, gy - 0.8);
        ctx.stroke();
    }

    // 纵向工字梁 + 外框 + 单一点睛琥珀液位视窗
    [-17, 17].forEach(bx => {
        ctx.fillStyle = '#2d4047';
        ctx.fillRect(bx - 1.2, -halfH + 2.2, 2.4, H - 4.4);
    });

    ctx.strokeStyle = '#030807';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-halfW, -halfH, W, H);
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(-halfW, -halfH, W, H);

    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(halfW - 3.6, -6.0, 2.2, 12.0);

    ctx.restore();
}

// 2026-11-21 动态层节流缓存：每 0.1s 重绘一次进离屏缓存，其余帧直接贴图（见 __dynDrawCached）。
function drawBufferDeconGratingDynamic(ctx, cx, cy, angle, getCorridor) {
    __dynDrawCached(ctx, 'drawBufferDeconGratingDynamic', 480, 200, cx, cy, (octx) => drawBufferDeconGratingDynamicImpl(octx, cx, cy, angle, getCorridor));
}
function drawBufferDeconGratingDynamicImpl(ctx, cx, cy, angle, getCorridor) {
    const corridor = typeof getCorridor === 'function' ? getCorridor() : getCorridor;
    const isAir = !!(corridor && corridor.airSpraying);
    const isLiq = !!(corridor && corridor.liquidSpraying);
    const isActive = isAir || isLiq;
    const duration = (corridor && corridor.sprayDuration) ? corridor.sprayDuration : 180;
    const activeRatio = corridor
        ? (isLiq
            ? Math.min(1, (corridor.liquidProgress || 0) / duration)
            : (isAir ? Math.min(1, (corridor.airProgress || 0) / duration) : Math.max(0, Math.min(1, ((corridor.airProgress || 0) + (corridor.liquidProgress || 0)) / (duration * 2)))))
        : 0;
    const time = Date.now() * 0.001;
    const halfW = 33.6;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    // 1. 右侧液位视窗动态液柱条 (联动喷淋进度与实时波动)
    const gx = halfW - 3.6;
    const gy = -6.0;
    const gw = 2.2;
    const gh = 12.0;
    ctx.fillStyle = '#082f49';
    ctx.fillRect(gx, gy, gw, gh);
    const levelRatio = isLiq
        ? (0.35 + 0.55 * activeRatio + 0.08 * Math.sin(time * 7.0))
        : (isAir ? (0.30 + 0.45 * activeRatio + 0.08 * Math.sin(time * 5.0)) : (0.28 + 0.12 * Math.sin(time * 1.8)));
    const clampedLevel = Math.max(0.15, Math.min(0.96, levelRatio));
    const fillH = Math.max(2.0, (gh - 0.8) * clampedLevel);
    const fillY = gy + gh - 0.4 - fillH;
    ctx.fillStyle = isLiq ? '#22d3ee' : (isAir ? '#bae6fd' : '#f59e0b');
    ctx.fillRect(gx + 0.35, fillY, gw - 0.7, fillH);
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(gx + 0.25, fillY, gw - 0.5, 0.9);
    ctx.strokeStyle = isActive ? '#38bdf8' : '#0ea5e9';
    ctx.lineWidth = 0.45;
    ctx.strokeRect(gx, gy, gw, gh);

    // 2. 格栅左框角双遥测脉冲指示灯
    [-19.5, 19.5].forEach((ly, idx) => {
        const pulse = Math.sin(time * (isActive ? 7.0 : 2.6) + idx * Math.PI) > 0;
        ctx.fillStyle = isActive
            ? (pulse ? (isLiq ? '#22d3ee' : '#e0f2fe') : '#075985')
            : (pulse ? '#34d399' : '#064e3b');
        ctx.beginPath();
        ctx.arc(-halfW + 1.8, ly, 0.9, 0, Math.PI * 2);
        ctx.fill();
    });

    // 3. 喷淋/气流激活时，双排污口动态排水波纹与液体积水反光
    if (isLiq) {
        ctx.fillStyle = `rgba(34, 211, 238, ${(0.18 + 0.08 * Math.sin(time * 4.5)).toFixed(2)})`;
        ctx.fillRect(-halfW + 3.5, -6.0, (halfW - 4.0) * 2, 12.0);
    }
    if (isActive) {
        [-15, 15].forEach((dx, idx) => {
            for (let rIdx = 0; rIdx < 2; rIdx++) {
                const wave = (time * (isLiq ? 1.5 : 2.2) + idx * 0.35 + rIdx * 0.5) % 1;
                const r = 3.2 + wave * (isLiq ? 6.5 : 4.6);
                const alpha = (1 - wave) * (isLiq ? 0.75 : 0.45);
                ctx.strokeStyle = isLiq
                    ? `rgba(34, 211, 238, ${alpha.toFixed(2)})`
                    : `rgba(224, 242, 254, ${alpha.toFixed(2)})`;
                ctx.lineWidth = isLiq ? 0.85 : 0.55;
                ctx.beginPath();
                ctx.arc(dx, 0, r, 0, Math.PI * 2);
                ctx.stroke();
            }
        });
    }

    ctx.restore();
}

function getBufferDeconGrating(cx, cy, angle, getCorridor) {
    return buildCorridorPropBox(
        cx, cy, angle, 67.2, 46.2, true,
        'buffer_decon_grating',
        'DECON FLOOR GRATING & WASTE SUMP',
        'DECON DRAINAGE GRATING & SUMP',
        drawBufferDeconGratingStatic,
        (ctx, x, y, a) => drawBufferDeconGratingDynamic(ctx, x, y, a, getCorridor),
        '__bufDeconGratingCache'
    );
}

// -------------------------------------------------------------------------
// 6. 消毒区：高压气流喷嘴组 (64.4 x 18.2 = 92x26 ×0.7，每侧 4 枚大间距喷嘴)
// -------------------------------------------------------------------------
const BUFFER_DECON_AIR_NOZZLE_XS = [-21.0, -7.0, 7.0, 21.0];

function drawBufferDeconAirNozzlesStatic(ctx, cx, cy, angle, isNorth) {
    const W = 64.4;
    const H = 18.2;
    const halfW = W / 2;
    const halfH = H / 2;
    const dir = isNorth ? 1 : -1;
    const wallY = isNorth ? -halfH : halfH;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    // 地面与墙体投影
    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.fillRect(-halfW - 1.2, -halfH + (isNorth ? 0.5 : -1.5), W + 2.4, H + 1.0);

    // 墙面安装底座与高压不锈钢供气总管
    const baseH = 7.6;
    const baseRectY = isNorth ? wallY : (wallY - baseH);
    ctx.fillStyle = '#243832';
    ctx.fillRect(-halfW, baseRectY, W, baseH);
    ctx.strokeStyle = '#030807';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-halfW, baseRectY, W, baseH);
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(-halfW, baseRectY, W, baseH);

    const pipeY = wallY + dir * 3.8;
    ctx.fillStyle = '#47616b';
    ctx.fillRect(-halfW + 2.5, pipeY - 1.7, W - 5.0, 3.4);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 0.55;
    ctx.strokeRect(-halfW + 2.5, pipeY - 1.7, W - 5.0, 3.4);

    // 点睛：左端琥珀截断阀块
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-halfW + 2.2, pipeY - 1.5, 4.0, 3.0);

    // 4 枚清晰大间距高压气流喷嘴 (每枚 3~4 个大块零件 >=4px)
    BUFFER_DECON_AIR_NOZZLE_XS.forEach(nx => {
        // 1) 主阀管体 + 铜螺母融合块
        const tubeY0 = wallY + dir * 5.2;
        const tubeY1 = wallY + dir * 11.4;
        const tTop = Math.min(tubeY0, tubeY1);
        const tH = Math.abs(tubeY1 - tubeY0);
        ctx.fillStyle = '#4d6770';
        ctx.fillRect(nx - 2.4, tTop, 4.8, tH);
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 0.55;
        ctx.strokeRect(nx - 2.4, tTop, 4.8, tH);

        const nutY = wallY + dir * 10.6;
        ctx.fillStyle = '#8b683e';
        ctx.fillRect(nx - 3.2, nutY - 1.3, 6.4, 2.6);

        // 2) 高压气流锥形喷嘴头
        const coneY0 = wallY + dir * 12.2;
        const coneY1 = wallY + dir * 17.2;
        ctx.fillStyle = '#5a7680';
        ctx.beginPath();
        ctx.moveTo(nx - 2.8, coneY0);
        ctx.lineTo(nx + 2.8, coneY0);
        ctx.lineTo(nx + 1.8, coneY1);
        ctx.lineTo(nx - 1.8, coneY1);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 0.75;
        ctx.stroke();

        // 3) 独立红绿灯座底框 (4.0 x 6.0)
        const ledX = nx + 4.4;
        const ledMidY = wallY + dir * 9.2;
        ctx.fillStyle = '#07120f';
        ctx.fillRect(ledX - 2.0, ledMidY - 3.0, 4.0, 6.0);
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 0.5;
        ctx.strokeRect(ledX - 2.0, ledMidY - 3.0, 4.0, 6.0);
    });

    ctx.restore();
}

// 2026-11-21 动态层节流缓存：每 0.1s 重绘一次进离屏缓存，其余帧直接贴图（见 __dynDrawCached）。
function drawBufferDeconAirNozzlesDynamic(ctx, cx, cy, angle, isNorth, getCorridor) {
    __dynDrawCached(ctx, 'drawBufferDeconAirNozzlesDynamic', 480, 200, cx, cy, (octx) => drawBufferDeconAirNozzlesDynamicImpl(octx, cx, cy, angle, isNorth, getCorridor));
}
function drawBufferDeconAirNozzlesDynamicImpl(ctx, cx, cy, angle, isNorth, getCorridor) {
    const corridor = typeof getCorridor === 'function' ? getCorridor() : getCorridor;
    const duration = (corridor && corridor.sprayDuration) ? corridor.sprayDuration : 180;
    const progress = corridor ? (corridor.airProgress || 0) : 0;
    const progressRatio = Math.max(0, Math.min(1, progress / duration));
    const isSpraying = !!(corridor && corridor.airSpraying);
    const isDone = !!(corridor && (corridor.airStatus === 'done' || progress >= duration));
    const time = Date.now() * 0.001;

    const W = 64.4;
    const halfW = W / 2;
    const halfH = 9.1;
    const dir = isNorth ? 1 : -1;
    const wallY = isNorth ? -halfH : halfH;
    const pipeY = wallY + dir * 3.8;

    // 尺寸按通道几何推导：从喷嘴末端 (wallY + dir * 17.2) 到通道中线 (wallY + dir * corridor.width * 0.5)
    const corridorHalfW = ((corridor && corridor.width) ? corridor.width : 91.5) * 0.5;
    const tipOffset = 17.2;
    const centerReach = Math.max(18, corridorHalfW - tipOffset);
    const jetReach = centerReach + 4.0;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    // 1. 左端截断阀块动态脉冲指示灯 (待机琥珀 / 吹扫高亮青白 / 完成绿)
    const valvePulse = isSpraying
        ? (Math.sin(time * 9.0) > 0)
        : (Math.sin(time * 2.4) > 0);
    ctx.fillStyle = isSpraying
        ? (valvePulse ? '#e0f2fe' : '#38bdf8')
        : (isDone ? '#10b981' : (valvePulse ? '#fbbf24' : '#b45309'));
    ctx.fillRect(-halfW + 3.0, pipeY - 0.75, 2.4, 1.5);

    // 2. 供气总管上的分段计时进度反馈条 (仅在有进度/喷洒中/已完成时叠加，不改静态底座)
    if (isSpraying || progress > 0) {
        const trackX = -halfW + 7.2;
        const trackW = W - 10.2;
        const trackY = pipeY - 1.3;
        const trackH = 2.6;
        ctx.fillStyle = 'rgba(2, 12, 22, 0.85)';
        ctx.fillRect(trackX, trackY, trackW, trackH);
        const fillW = Math.max(1.2, trackW * progressRatio);
        if (isDone) {
            ctx.fillStyle = '#10b981';
        } else if (isSpraying) {
            const pGrad = ctx.createLinearGradient(trackX, 0, trackX + fillW, 0);
            pGrad.addColorStop(0, '#0284c7');
            pGrad.addColorStop(0.75, '#7dd3fc');
            pGrad.addColorStop(1, '#f0f9ff');
            ctx.fillStyle = pGrad;
        } else {
            ctx.fillStyle = '#f59e0b';
        }
        ctx.fillRect(trackX + 0.4, trackY + 0.4, Math.max(0, fillW - 0.8), trackH - 0.8);
        if (isSpraying && progressRatio < 1) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(trackX + fillW - 1.0, trackY + 0.2, 1.2, trackH - 0.4);
        }
        // 3 秒刻度线
        ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
        ctx.fillRect(trackX + trackW / 3 - 0.3, trackY + 0.3, 0.6, trackH - 0.6);
        ctx.fillRect(trackX + (trackW * 2) / 3 - 0.3, trackY + 0.3, 0.6, trackH - 0.6);
        ctx.strokeStyle = isDone ? '#6ee7b7' : (isSpraying ? '#7dd3fc' : '#fbbf24');
        ctx.lineWidth = 0.45;
        ctx.strokeRect(trackX, trackY, trackW, trackH);
    }

    // 3. 喷头指示灯 + 气喷流动态粒子层 (快而淡，向通道中线高压喷射)
    BUFFER_DECON_AIR_NOZZLE_XS.forEach((nx, idx) => {
        const ledX = nx + 4.4;
        const yRed = wallY + dir * 7.8;
        const yGreen = wallY + dir * 10.6;
        drawNozzleDualIndicatorLamps(ctx, ledX, yRed, yGreen, isSpraying, isDone);

        if (isSpraying) {
            const tipY = wallY + dir * tipOffset;
            const endY = tipY + dir * jetReach;

            // A) 淡白青高速气流扩散锥
            const coneGrad = ctx.createLinearGradient(nx, tipY, nx, endY);
            coneGrad.addColorStop(0, 'rgba(224, 242, 254, 0.30)');
            coneGrad.addColorStop(0.55, 'rgba(186, 230, 253, 0.14)');
            coneGrad.addColorStop(1, 'rgba(186, 230, 253, 0.0)');
            ctx.fillStyle = coneGrad;
            ctx.beginPath();
            ctx.moveTo(nx - 1.8, tipY);
            ctx.lineTo(nx + 1.8, tipY);
            ctx.lineTo(nx + 6.8, endY);
            ctx.lineTo(nx - 6.8, endY);
            ctx.closePath();
            ctx.fill();

            // B) 高速锐利气流线 (8 条/喷头，高速冲向通道中线)
            for (let k = 0; k < 8; k++) {
                const p = (time * 6.2 + idx * 0.27 + k * 0.125) % 1;
                const latSeed = (k - 3.5) / 3.5;
                const x0 = nx + latSeed * (1.4 + p * 3.4);
                const x1 = nx + latSeed * (1.6 + Math.min(1, p + 0.22) * 4.4);
                const sLen = 5.0 + (k % 3) * 2.2;
                const yStart = tipY + dir * (p * (jetReach - 2.0));
                const yEnd = yStart + dir * sLen;
                const alpha = Math.max(0.08, (1 - p) * 0.72);
                ctx.strokeStyle = (k % 2 === 0)
                    ? `rgba(240, 249, 255, ${alpha.toFixed(2)})`
                    : `rgba(186, 230, 253, ${(alpha * 0.85).toFixed(2)})`;
                ctx.lineWidth = (k % 3 === 0) ? 1.15 : 0.8;
                ctx.beginPath();
                ctx.moveTo(x0, yStart);
                ctx.lineTo(x1, yEnd);
                ctx.stroke();
            }

            // C) 淡白气旋微粒 (7 粒/喷头，中线附近微微散开)
            for (let m = 0; m < 7; m++) {
                const mp = (time * 5.0 + idx * 0.31 + m * 0.143) % 1;
                const jitter = Math.sin(time * 14.0 + m * 2.1 + idx) * 1.6;
                const px = nx + ((m - 3) / 3) * (1.5 + mp * 4.2) + jitter * mp;
                const py = tipY + dir * (mp * jetReach);
                const mAlpha = Math.max(0.05, (1 - mp * 0.85) * 0.52);
                ctx.fillStyle = `rgba(240, 249, 255, ${mAlpha.toFixed(2)})`;
                ctx.beginPath();
                ctx.arc(px, py, 0.8 + mp * 0.7, 0, Math.PI * 2);
                ctx.fill();
            }
        }
    });

    ctx.restore();
}

function getBufferDeconAirNozzles(cx, cy, angle, isNorth, getCorridor) {
    const sideTag = isNorth ? 'N' : 'S';
    return buildCorridorPropBox(
        cx, cy, angle, 64.4, 18.2, false,
        `buffer_decon_air_${sideTag.toLowerCase()}`,
        `HIGH-PRESSURE AIR NOZZLES (${sideTag})`,
        `AIR-JET DECON NOZZLE BANK (${sideTag})`,
        (ctx, x, y, a) => drawBufferDeconAirNozzlesStatic(ctx, x, y, a, isNorth),
        (ctx, x, y, a) => drawBufferDeconAirNozzlesDynamic(ctx, x, y, a, isNorth, getCorridor),
        `__bufDeconAir${sideTag}Cache`
    );
}

// -------------------------------------------------------------------------
// 7. 消毒区：消毒液雾化喷头组 (68.6 x 18.2 = 98x26 ×0.7，每侧 4 枚宽幅雾化喷头)
// -------------------------------------------------------------------------
const BUFFER_DECON_LIQ_NOZZLE_XS = [-22.5, -7.5, 7.5, 22.5];

function drawBufferDeconLiquidNozzlesStatic(ctx, cx, cy, angle, isNorth) {
    const W = 68.6;
    const H = 18.2;
    const halfW = W / 2;
    const halfH = H / 2;
    const dir = isNorth ? 1 : -1;
    const wallY = isNorth ? -halfH : halfH;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    // 地面与墙体投影
    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.fillRect(-halfW - 1.2, -halfH + (isNorth ? 0.5 : -1.5), W + 2.4, H + 1.0);

    // 防腐底座板 + 双色供液管(钢+铜)区分于气流组
    const baseH = 8.0;
    const baseRectY = isNorth ? wallY : (wallY - baseH);
    ctx.fillStyle = '#253a3d';
    ctx.fillRect(-halfW, baseRectY, W, baseH);
    ctx.strokeStyle = '#030807';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-halfW, baseRectY, W, baseH);
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(-halfW, baseRectY, W, baseH);

    const mainPipeY = wallY + dir * 2.8;
    ctx.fillStyle = '#4e6972';
    ctx.fillRect(-halfW + 2.5, mainPipeY - 1.4, W - 5.0, 2.8);

    const secPipeY = wallY + dir * 5.6;
    ctx.fillStyle = '#7c5b36';
    ctx.fillRect(-halfW + 3.5, secPipeY - 1.0, W - 7.0, 2.0);

    // 点睛：左侧琥珀药液视窗
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-halfW + 1.8, wallY + dir * 4.0 - 2.2, 4.0, 4.4);

    // 4 枚宽幅喇叭雾化喷头 (每枚 3~4 个大块零件 >=4px)
    BUFFER_DECON_LIQ_NOZZLE_XS.forEach(nx => {
        // 1) 电磁阀方体
        const solY = wallY + dir * 8.2;
        ctx.fillStyle = '#33484f';
        ctx.fillRect(nx - 3.2, solY - 2.2, 6.4, 4.4);
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 0.55;
        ctx.strokeRect(nx - 3.2, solY - 2.2, 6.4, 4.4);

        // 2) 铜质锁紧大螺母
        const nutY = wallY + dir * 11.4;
        ctx.fillStyle = '#9c754d';
        ctx.fillRect(nx - 3.4, nutY - 1.3, 6.8, 2.6);

        // 3) 宽幅喇叭形雾化喷嘴钟罩
        const coneY0 = wallY + dir * 12.6;
        const coneY1 = wallY + dir * 17.4;
        ctx.fillStyle = '#5f7d87';
        ctx.beginPath();
        ctx.moveTo(nx - 2.4, coneY0);
        ctx.lineTo(nx + 2.4, coneY0);
        ctx.lineTo(nx + 4.2, coneY1);
        ctx.lineTo(nx - 4.2, coneY1);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 0.8;
        ctx.stroke();

        // 4) 红绿指示灯座框 (4.0 x 6.0)
        const ledX = nx + 4.8;
        const ledMidY = wallY + dir * 9.2;
        ctx.fillStyle = '#07120f';
        ctx.fillRect(ledX - 2.0, ledMidY - 3.0, 4.0, 6.0);
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 0.5;
        ctx.strokeRect(ledX - 2.0, ledMidY - 3.0, 4.0, 6.0);
    });

    ctx.restore();
}

// 2026-11-21 动态层节流缓存：每 0.1s 重绘一次进离屏缓存，其余帧直接贴图（见 __dynDrawCached）。
function drawBufferDeconLiquidNozzlesDynamic(ctx, cx, cy, angle, isNorth, getCorridor) {
    __dynDrawCached(ctx, 'drawBufferDeconLiquidNozzlesDynamic', 480, 200, cx, cy, (octx) => drawBufferDeconLiquidNozzlesDynamicImpl(octx, cx, cy, angle, isNorth, getCorridor));
}
function drawBufferDeconLiquidNozzlesDynamicImpl(ctx, cx, cy, angle, isNorth, getCorridor) {
    const corridor = typeof getCorridor === 'function' ? getCorridor() : getCorridor;
    const duration = (corridor && corridor.sprayDuration) ? corridor.sprayDuration : 180;
    const progress = corridor ? (corridor.liquidProgress || 0) : 0;
    const progressRatio = Math.max(0, Math.min(1, progress / duration));
    const isSpraying = !!(corridor && corridor.liquidSpraying);
    const isDone = !!(corridor && (corridor.liquidStatus === 'done' || progress >= duration));
    const time = Date.now() * 0.001;

    const W = 68.6;
    const halfW = W / 2;
    const halfH = 9.1;
    const dir = isNorth ? 1 : -1;
    const wallY = isNorth ? -halfH : halfH;
    const mainPipeY = wallY + dir * 2.8;

    // 尺寸按通道几何推导：从喷嘴末端 (wallY + dir * 17.4) 到通道中线格栅区 (wallY + dir * corridor.width * 0.5)
    const corridorHalfW = ((corridor && corridor.width) ? corridor.width : 91.5) * 0.5;
    const tipOffset = 17.4;
    const centerReach = Math.max(18, corridorHalfW - tipOffset);
    const mistReach = centerReach + 3.0;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    // 1. 左侧药液视窗动态液位条
    const winX = -halfW + 1.8;
    const winY = wallY + dir * 4.0 - 2.2;
    const winW = 4.0;
    const winH = 4.4;
    ctx.fillStyle = '#082f49';
    ctx.fillRect(winX, winY, winW, winH);
    const liqRatio = isSpraying
        ? (0.45 + 0.45 * Math.sin(time * 7.5))
        : (isDone ? 0.85 : (0.55 + 0.20 * Math.sin(time * 2.0)));
    const liqH = Math.max(1.0, (winH - 0.6) * liqRatio);
    ctx.fillStyle = isSpraying ? '#22d3ee' : (isDone ? '#10b981' : '#f59e0b');
    ctx.fillRect(winX + 0.4, winY + winH - 0.3 - liqH, winW - 0.8, liqH);
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(winX + 0.3, winY + winH - 0.3 - liqH, winW - 0.6, 0.7);
    ctx.strokeStyle = isSpraying ? '#22d3ee' : '#64748b';
    ctx.lineWidth = 0.45;
    ctx.strokeRect(winX, winY, winW, winH);

    // 2. 供液总管分段计时进度反馈条 (仅在有进度/喷洒中/已完成时叠加，不改静态底座)
    if (isSpraying || progress > 0) {
        const trackX = -halfW + 7.2;
        const trackW = W - 10.2;
        const trackY = mainPipeY - 1.3;
        const trackH = 2.6;
        ctx.fillStyle = 'rgba(2, 16, 18, 0.88)';
        ctx.fillRect(trackX, trackY, trackW, trackH);
        const fillW = Math.max(1.2, trackW * progressRatio);
        if (isDone) {
            ctx.fillStyle = '#10b981';
        } else if (isSpraying) {
            const pGrad = ctx.createLinearGradient(trackX, 0, trackX + fillW, 0);
            pGrad.addColorStop(0, '#059669');
            pGrad.addColorStop(0.65, '#22d3ee');
            pGrad.addColorStop(1, '#cffafe');
            ctx.fillStyle = pGrad;
        } else {
            ctx.fillStyle = '#f59e0b';
        }
        ctx.fillRect(trackX + 0.4, trackY + 0.4, Math.max(0, fillW - 0.8), trackH - 0.8);
        if (isSpraying && progressRatio < 1) {
            ctx.fillStyle = '#ecfeff';
            ctx.fillRect(trackX + fillW - 1.0, trackY + 0.2, 1.2, trackH - 0.4);
        }
        // 3 秒刻度线
        ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
        ctx.fillRect(trackX + trackW / 3 - 0.3, trackY + 0.3, 0.6, trackH - 0.6);
        ctx.fillRect(trackX + (trackW * 2) / 3 - 0.3, trackY + 0.3, 0.6, trackH - 0.6);
        ctx.strokeStyle = isDone ? '#6ee7b7' : (isSpraying ? '#22d3ee' : '#fbbf24');
        ctx.lineWidth = 0.45;
        ctx.strokeRect(trackX, trackY, trackW, trackH);
    }

    // 3. 喷头指示灯 + 消毒液雾化喷流与落地溅射 (慢、带色、粒密清晰)
    BUFFER_DECON_LIQ_NOZZLE_XS.forEach((nx, idx) => {
        const ledX = nx + 4.8;
        const yRed = wallY + dir * 7.8;
        const yGreen = wallY + dir * 10.6;
        drawNozzleDualIndicatorLamps(ctx, ledX, yRed, yGreen, isSpraying, isDone);

        if (isSpraying) {
            const tipY = wallY + dir * tipOffset;
            const impY = tipY + dir * (centerReach - 1.0);
            const endY = tipY + dir * mistReach;

            // A) 浓郁带色翡翠青雾锥
            const mistGrad = ctx.createLinearGradient(nx, tipY, nx, endY);
            mistGrad.addColorStop(0, 'rgba(16, 185, 129, 0.34)');
            mistGrad.addColorStop(0.55, 'rgba(34, 211, 238, 0.44)');
            mistGrad.addColorStop(1, 'rgba(56, 189, 248, 0.14)');
            ctx.fillStyle = mistGrad;
            ctx.beginPath();
            ctx.moveTo(nx - 3.6, tipY);
            ctx.lineTo(nx + 3.6, tipY);
            ctx.lineTo(nx + 8.4, endY);
            ctx.lineTo(nx - 8.4, endY);
            ctx.closePath();
            ctx.fill();

            // B) 较慢且密集的带色药液液滴 (10 粒/喷头，带高亮核，缩放下清晰)
            for (let k = 0; k < 10; k++) {
                const p = (time * 2.0 + idx * 0.21 + k * 0.1) % 1;
                const spreadSeed = (k - 4.5) / 4.5;
                const dropReach = centerReach * (0.76 + (k % 3) * 0.13);
                const dx = nx + spreadSeed * (2.6 + p * 5.2) + Math.sin(time * 5.0 + k) * 0.6;
                const dy = tipY + dir * (p * dropReach);
                const alpha = Math.max(0.25, 1 - p * 0.45);
                const r = 1.25 + (k % 3) * 0.35;
                ctx.fillStyle = (k % 2 === 0)
                    ? `rgba(34, 211, 238, ${alpha.toFixed(2)})`
                    : `rgba(52, 211, 153, ${alpha.toFixed(2)})`;
                ctx.beginPath();
                ctx.arc(dx, dy, r, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = `rgba(207, 250, 254, ${(alpha * 0.85).toFixed(2)})`;
                ctx.beginPath();
                ctx.arc(dx, dy, r * 0.42, 0, Math.PI * 2);
                ctx.fill();
            }

            // C) 落地积液光晕 + 扩散水花波纹 + 四散溅射微滴
            ctx.fillStyle = 'rgba(34, 211, 238, 0.22)';
            ctx.beginPath();
            ctx.ellipse(nx, impY, 6.2, 3.4, 0, 0, Math.PI * 2);
            ctx.fill();

            for (let rIdx = 0; rIdx < 2; rIdx++) {
                const rp = (time * 2.3 + idx * 0.28 + rIdx * 0.5) % 1;
                const rr = 1.6 + rp * 5.6;
                const rAlpha = (1 - rp) * 0.72;
                ctx.strokeStyle = (rIdx === 0)
                    ? `rgba(34, 211, 238, ${rAlpha.toFixed(2)})`
                    : `rgba(110, 231, 183, ${rAlpha.toFixed(2)})`;
                ctx.lineWidth = 0.85;
                ctx.beginPath();
                ctx.ellipse(nx, impY, rr, rr * 0.62, 0, 0, Math.PI * 2);
                ctx.stroke();
            }

            for (let sp = 0; sp < 6; sp++) {
                const spProg = (time * 2.9 + idx * 0.19 + sp * 0.167) % 1;
                const ang = (sp / 6) * Math.PI * 2 + idx * 0.7;
                const dist = 1.8 + spProg * 5.8;
                const sx = nx + Math.cos(ang) * dist;
                const sy = impY + Math.sin(ang) * dist * 0.65 - Math.sin(spProg * Math.PI) * 1.6;
                const sAlpha = (1 - spProg) * 0.85;
                ctx.fillStyle = (sp % 2 === 0)
                    ? `rgba(165, 243, 252, ${sAlpha.toFixed(2)})`
                    : `rgba(52, 211, 153, ${sAlpha.toFixed(2)})`;
                ctx.beginPath();
                ctx.arc(sx, sy, 0.95 + (1 - spProg) * 0.45, 0, Math.PI * 2);
                ctx.fill();
            }
        }
    });

    ctx.restore();
}

function getBufferDeconLiquidNozzles(cx, cy, angle, isNorth, getCorridor) {
    const sideTag = isNorth ? 'N' : 'S';
    return buildCorridorPropBox(
        cx, cy, angle, 68.6, 18.2, false,
        `buffer_decon_liquid_${sideTag.toLowerCase()}`,
        `DISINFECTANT LIQUID NOZZLES (${sideTag})`,
        `DISINFECTANT SPRAY NOZZLE BANK (${sideTag})`,
        (ctx, x, y, a) => drawBufferDeconLiquidNozzlesStatic(ctx, x, y, a, isNorth),
        (ctx, x, y, a) => drawBufferDeconLiquidNozzlesDynamic(ctx, x, y, a, isNorth, getCorridor),
        `__bufDeconLiq${sideTag}Cache`
    );
}

// =========================================================================
// Level 8 缓冲区 · 全新气密防爆门系统 (2026-11-15)
// 严格遵循 drawTripleCubicleWorkstation 锚点分层画法：
// - 实验室气闸 / 洁净气密门风格（对标更衣区：浅色复合面板 + 钢化玻璃观察窗 + 翡翠 #10b981 edge 光）
// - 保留机械转轮锁与掌纹/虹膜识别终端，改瘦改贴平，少铆钉少装甲片；线宽 0.4–1.0 为主（<=1.6）
// - 4倍超采样(SS=4)离屏精灵 + 实时读取 openProgress / wheelAngle / isLocked
// =========================================================================
function createCorridorDoorSprite(logicalW, logicalH, drawFn) {
    const SS = 4; // 2026-12-09 回调 4：气密门 + 生物识别终端（指纹锁）细节极细（屏仅 8.5x17.6、指纹弧线 r0.8、线宽 0.45），SS=2 烘焙后糊成一片、锯齿明显；
    // 2026-11-21 曾为省性能从 4 降到 2，但门精灵只烘焙一次、每帧贴的是逻辑尺寸烘焙图，SS 只影响一次性烘焙质量，不影响每帧 drawImage 成本，故回调 4。
    const off = document.createElement('canvas');
    off.width = Math.ceil(logicalW * SS);
    off.height = Math.ceil(logicalH * SS);
    const octx = off.getContext('2d');
    octx.save();
    octx.scale(SS, SS);
    octx.translate(logicalW / 2, logicalH / 2);
    drawFn(octx);
    octx.restore();
    // 2026-11-22 优化：2x 下采样一次烘焙进逻辑尺寸缓存（烘焙一次 + 每帧 1:1）。
    const baked = document.createElement('canvas');
    baked.width = Math.ceil(logicalW); baked.height = Math.ceil(logicalH);
    const bctx = baked.getContext('2d');
    bctx.imageSmoothingEnabled = true;
    bctx.imageSmoothingQuality = 'high';
    bctx.drawImage(off, 0, 0, baked.width, baked.height);
    return { canvas: baked, w: logicalW, h: logicalH };
}

function drawBiometricTerminalStatic(ctx, sideSign) {
    // 贴平紧凑型实验室门侧生物识别终端 (位于北侧门垛肩部 px: ±[6.3..16.8], py: [-45.5..-21.5])
    const cx = sideSign * 11.55;
    const cy = -33.5;
    const bw = 10.5;
    const bh = 24.0;
    const x0 = cx - bw / 2;
    const y0 = cy - bh / 2;

    // 1. 贴平轻阴影
    ctx.fillStyle = 'rgba(2, 10, 18, 0.42)';
    ctx.fillRect(x0 + sideSign * 0.5 - 0.25, y0 + 0.5, bw + 0.5, bh + 0.5);

    // 2. 浅灰实验室复合面板外壳 (与门板同调：#94a3b8 / #e2e8f0 / #cbd5e1 + 细描边，贴平安装)
    const bodyGrad = ctx.createLinearGradient(x0, y0, x0 + bw, y0 + bh);
    bodyGrad.addColorStop(0, '#cbd5e1');
    bodyGrad.addColorStop(0.35, '#e2e8f0');
    bodyGrad.addColorStop(0.75, '#cbd5e1');
    bodyGrad.addColorStop(1, '#94a3b8');
    ctx.fillStyle = bodyGrad;
    ctx.fillRect(x0, y0, bw, bh);

    // 细描边与贴平高光倒角
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.0;
    ctx.strokeRect(x0, y0, bw, bh);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.moveTo(x0 + 0.7, y0 + bh - 0.7);
    ctx.lineTo(x0 + 0.7, y0 + 0.7);
    ctx.lineTo(x0 + bw - 0.7, y0 + 0.7);
    ctx.stroke();

    // 顶部状态灯槽底座 (由 drawAirtightBlastDoor 动态填充 isLocked/openProgress 灯条)
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(cx - 2.8, y0 + 1.0, 5.6, 1.9);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 0.4;
    ctx.strokeRect(cx - 2.8, y0 + 1.0, 5.6, 1.9);

    // 3. 主科技蓝屏 (与控制台屏幕同色系 #38bdf8 / #0369a1 / #020617)
    const scrX = x0 + 1.0;
    const scrY = y0 + 3.7;
    const scrW = bw - 2.0; // 8.5px
    const scrH = 17.6;     // 17.6px
    const scrGrad = ctx.createLinearGradient(scrX, scrY, scrX + scrW, scrY + scrH);
    scrGrad.addColorStop(0, '#020617');
    scrGrad.addColorStop(0.45, '#075985');
    scrGrad.addColorStop(0.7, '#0369a1');
    scrGrad.addColorStop(1, '#020617');
    ctx.fillStyle = scrGrad;
    ctx.fillRect(scrX, scrY, scrW, scrH);

    // 屏幕细边框 (#38bdf8)
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 0.85;
    ctx.strokeRect(scrX, scrY, scrW, scrH);

    // 屏幕内部水平扫描底纹
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.lineWidth = 0.45;
    for (let sy = scrY + 1.6; sy < scrY + scrH - 1.0; sy += 2.2) {
        ctx.beginPath();
        ctx.moveTo(scrX + 0.5, sy);
        ctx.lineTo(scrX + scrW - 0.5, sy);
        ctx.stroke();
    }

    // 3A. 上区：虹膜识别准星环
    const irisY = scrY + 4.3;
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.arc(cx, irisY, 2.75, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.arc(cx, irisY, 1.65, -0.4, Math.PI * 1.35);
    ctx.stroke();

    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(cx, irisY, 0.8, 0, Math.PI * 2);
    ctx.fill();

    // 虹膜准星十字微标
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(cx - 3.6, irisY); ctx.lineTo(cx - 2.3, irisY);
    ctx.moveTo(cx + 2.3, irisY); ctx.lineTo(cx + 3.6, irisY);
    ctx.stroke();

    // 分隔扫描线
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.moveTo(scrX + 0.7, scrY + 8.4);
    ctx.lineTo(scrX + scrW - 0.7, scrY + 8.4);
    ctx.stroke();

    // 3B. 下区：掌纹扫描界面 + 高亮扫描激光线
    const palmTop = scrY + 9.4;
    ctx.fillStyle = 'rgba(14, 165, 233, 0.24)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 0.65;
    // 掌心主体
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(cx - 2.3, palmTop + 2.7, 4.6, 4.1, 1.2) : ctx.rect(cx - 2.3, palmTop + 2.7, 4.6, 4.1);
    ctx.fill();
    ctx.stroke();
    // 4根清晰手指条 + 拇指
    ctx.fillStyle = '#7dd3fc';
    [-1.8, -0.6, 0.6, 1.8].forEach((fx, idx) => {
        const fh = (idx === 1 || idx === 2) ? 2.4 : 2.0;
        ctx.fillRect(cx + fx - 0.38, palmTop + (2.4 - fh), 0.76, fh);
    });
    ctx.fillRect(cx - 3.2, palmTop + 3.4, 0.85, 2.0);

    // 亮蓝白色横向激光扫描线
    const scanY = palmTop + 3.7;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(scrX + 0.5, scanY);
    ctx.lineTo(scrX + scrW - 0.5, scanY);
    ctx.stroke();
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(scrX + 0.7, scanY);
    ctx.lineTo(scrX + scrW - 0.7, scanY);
    ctx.stroke();

    // 屏幕玻璃斜向高光反光
    ctx.fillStyle = 'rgba(224, 242, 254, 0.14)';
    ctx.beginPath();
    ctx.moveTo(scrX + 0.4, scrY + 0.4);
    ctx.lineTo(scrX + scrW * 0.65, scrY + 0.4);
    ctx.lineTo(scrX + 0.4, scrY + scrH * 0.45);
    ctx.closePath();
    ctx.fill();

    // 4. 底部齐平蓝色读卡指示槽
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(cx - 1.5, y0 + bh - 1.7, 3.0, 0.8);
}

function drawPneumaticManifoldBoxStatic(ctx, sideSign) {
    // 贴平型气密压差阀盒 (位于南侧门垛肩部 px: ±[6.5..12.7], py: [+29.5..+45.5])
    const cx = sideSign * 9.6;
    const cy = 37.5;
    const bw = 6.2;
    const bh = 16.0;
    const x0 = cx - bw / 2;
    const y0 = cy - bh / 2;

    ctx.fillStyle = 'rgba(2, 10, 8, 0.50)';
    ctx.fillRect(x0 + sideSign * 0.6 - 0.3, y0 + 0.7, bw + 0.6, bh + 0.6);

    const boxGrad = ctx.createLinearGradient(x0, y0, x0 + bw, y0 + bh);
    boxGrad.addColorStop(0, '#cbd5e1');
    boxGrad.addColorStop(1, '#64748b');
    ctx.fillStyle = boxGrad;
    ctx.fillRect(x0, y0, bw, bh);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(x0, y0, bw, bh);
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 0.7;
    ctx.strokeRect(x0, y0, bw, bh);

    // 圆形微型压差表
    const gy = y0 + 5.2;
    ctx.fillStyle = '#062019';
    ctx.beginPath();
    ctx.arc(cx, gy, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 0.6;
    ctx.stroke();

    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(cx, gy);
    ctx.lineTo(cx + 1.3, gy - 1.0);
    ctx.stroke();

    // 齐平应急泄压拨片
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(x0 + 1.1, y0 + 10.0, bw - 2.2, 4.2);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(cx - 1.6, y0 + 11.4, 3.2, 1.4);
}

function drawDoorLeafHalf(ctx, isNorth) {
    // 实验室气闸半扇门体: 宽 13.5 (px: -6.75..+6.75), 高 31.5 (py: -15.75..+15.75)
    const W = 13.5;
    const H = 31.5;
    const halfW = W / 2;
    const halfH = H / 2;
    const seamSign = isNorth ? 1 : -1;

    // [零件1] 轻柔侧向投影
    ctx.fillStyle = 'rgba(2, 12, 9, 0.45)';
    ctx.fillRect(-halfW - 1.0, -halfH, W + 2.0, H);

    // [零件2] 浅色洁净实验室复合门板主体 (铝钛浅灰 + 翡翠 edge 光)
    const leafGrad = ctx.createLinearGradient(-halfW, 0, halfW, 0);
    leafGrad.addColorStop(0, '#94a3b8');
    leafGrad.addColorStop(0.28, '#e2e8f0');
    leafGrad.addColorStop(0.72, '#cbd5e1');
    leafGrad.addColorStop(1, '#7c909d');
    ctx.fillStyle = leafGrad;
    ctx.fillRect(-halfW, -halfH, W, H);

    // 深色打底描边 + 翡翠 edge 光亮边
    ctx.strokeStyle = '#061511';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-halfW, -halfH, W, H);
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 0.85;
    ctx.strokeRect(-halfW, -halfH, W, H);

    // 门板表面极简高光倒角线
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(-halfW + 1.0, -halfH + 1.2);
    ctx.lineTo(-halfW + 1.0, halfH - 1.2);
    ctx.stroke();

    // [零件3] 纵向钢化玻璃观察窗 (深翡翠透视感 + 边缘亮光，显著区分于旧装甲门)
    const winW = 7.4;
    const winH = 14.5;
    const winY = isNorth ? -8.8 : -5.7;
    ctx.fillStyle = '#334155';
    ctx.fillRect(-winW / 2 - 0.7, winY - 0.7, winW + 1.4, winH + 1.4);

    const glassGrad = ctx.createLinearGradient(-winW / 2, winY, winW / 2, winY + winH);
    glassGrad.addColorStop(0, '#04231b');
    glassGrad.addColorStop(0.45, '#0b4a38');
    glassGrad.addColorStop(1, '#041b14');
    ctx.fillStyle = glassGrad;
    ctx.fillRect(-winW / 2, winY, winW, winH);
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 0.65;
    ctx.strokeRect(-winW / 2, winY, winW, winH);

    // 玻璃斜向高光反光条
    ctx.strokeStyle = 'rgba(167, 243, 208, 0.50)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(-winW / 2 + 1.2, winY + 3.5);
    ctx.lineTo(winW / 2 - 1.2, winY + 1.4);
    ctx.moveTo(-winW / 2 + 1.2, winY + 6.5);
    ctx.lineTo(winW / 2 - 2.0, winY + 4.8);
    ctx.stroke();

    // [零件4] 齐平不锈钢推拉传动滑轨条 (替代粗重斜肋装甲板)
    ctx.fillStyle = '#64748b';
    ctx.fillRect(-0.9, -halfH + 1.2, 1.8, H - 2.4);

    // [零件5] 合拢缝 EPDM 气密胶条 + 翡翠密封亮线
    const sealY = isNorth ? (halfH - 2.2) : (-halfH);
    ctx.fillStyle = '#0a1f18';
    ctx.fillRect(-halfW + 0.4, sealY, W - 0.8, 2.2);
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(-halfW + 0.8, seamSign * (halfH - 1.1));
    ctx.lineTo(halfW - 0.8, seamSign * (halfH - 1.1));
    ctx.stroke();
}

function drawMechanicalWheelLockSprite(ctx) {
    // 实验室瘦身版精密机械转轮锁 (半径 R=10.2，清晰可读且不臃肿厚重)
    // 1. 轻阴影
    ctx.fillStyle = 'rgba(2, 12, 9, 0.55)';
    ctx.beginPath();
    ctx.arc(0.6, 0.8, 10.6, 0, Math.PI * 2);
    ctx.fill();

    // 2. 4 根纤细拉丝不锈钢辐条
    for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2;
        ctx.save();
        ctx.rotate(ang);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(2.6, -0.85, 6.8, 1.7);
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 0.55;
        ctx.strokeRect(2.6, -0.85, 6.8, 1.7);
        ctx.restore();
    }

    // 3. 光滑外手轮环 (浅铝灰主体 + 翡翠 edge 高光环，去掉厚重 12 齿齿轮)
    ctx.beginPath();
    ctx.arc(0, 0, 10.2, 0, Math.PI * 2);
    ctx.arc(0, 0, 7.9, 0, Math.PI * 2, true);
    const rimGrad = ctx.createLinearGradient(-10, -10, 10, 10);
    rimGrad.addColorStop(0, '#e2e8f0');
    rimGrad.addColorStop(0.5, '#94a3b8');
    rimGrad.addColorStop(1, '#475569');
    ctx.fillStyle = rimGrad;
    ctx.fill();

    ctx.strokeStyle = '#061511';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, 10.2, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.arc(0, 0, 10.2, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.arc(0, 0, 7.9, 0, Math.PI * 2);
    ctx.stroke();

    // 4. 0 号位琥珀转动标识块 + 4 处纤细握持凸点 (保证 wheelAngle 旋转一目了然)
    for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2;
        const bx = Math.cos(ang) * 9.1;
        const by = Math.sin(ang) * 9.1;
        ctx.fillStyle = (i === 0) ? '#f59e0b' : '#475569';
        ctx.beginPath();
        ctx.arc(bx, by, 1.05, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(4.8, -0.65, 2.8, 1.3);

    // 5. 中心洁净不锈钢轴毂 + 翡翠点缀环
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(0, 0, 3.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 0.75;
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(0, 0, 1.25, 0, Math.PI * 2);
    ctx.fill();
}

function ensureAirtightBlastDoorSprites() {
    if (window.__airtightDoorSpritesV3) return window.__airtightDoorSpritesV3;

    // 1. 地面洁净不锈钢门槛轨道槽 (20 x 66，适配 91.5px 窄通道)
    const sillSprite = createCorridorDoorSprite(24, 70, (ctx) => {
        ctx.fillStyle = 'rgba(2, 12, 9, 0.45)';
        ctx.fillRect(-10.0, -32.5, 20.0, 65.0);

        const sillGrad = ctx.createLinearGradient(-9, 0, 9, 0);
        sillGrad.addColorStop(0, '#64748b');
        sillGrad.addColorStop(0.3, '#cbd5e1');
        sillGrad.addColorStop(0.5, '#334155');
        sillGrad.addColorStop(0.7, '#cbd5e1');
        sillGrad.addColorStop(1, '#64748b');
        ctx.fillStyle = sillGrad;
        ctx.fillRect(-9.0, -31.5, 18.0, 63.0);

        ctx.strokeStyle = '#061511';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(-9.0, -31.5, 18.0, 63.0);
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 0.65;
        ctx.strokeRect(-9.0, -31.5, 18.0, 63.0);

        // 中央气密滑槽 + 翡翠导引亮线
        ctx.fillStyle = '#061a14';
        ctx.fillRect(-2.6, -31.0, 5.2, 62.0);
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        ctx.moveTo(0, -30.5);
        ctx.lineTo(0, 30.5);
        ctx.stroke();
    });

    // 2. 贴平实验室门框收纳门兜 + 放大版蓝屏生物识别与气密阀盒 (严格落在 ±45.75 内)
    const housingSprite = createCorridorDoorSprite(40, 96, (ctx) => {
        // 南北两侧门兜 (py: -46..-30.5 与 +30.5..+46, 宽 13.0)
        [-1, 1].forEach(ySign => {
            const jy = (ySign < 0) ? -46.0 : 30.5;
            const jh = 15.5;

            ctx.fillStyle = 'rgba(2, 12, 9, 0.52)';
            ctx.fillRect(-7.2, jy - (ySign < 0 ? 0.3 : 0.6), 14.4, jh + 0.9);

            const jGrad = ctx.createLinearGradient(-6.5, jy, 6.5, jy + jh);
            jGrad.addColorStop(0, '#cbd5e1');
            jGrad.addColorStop(0.55, '#94a3b8');
            jGrad.addColorStop(1, '#64748b');
            ctx.fillStyle = jGrad;
            ctx.fillRect(-6.5, jy, 13.0, jh);

            ctx.strokeStyle = '#061511';
            ctx.lineWidth = 1.4;
            ctx.strokeRect(-6.5, jy, 13.0, jh);
            ctx.strokeStyle = '#10b981';
            ctx.lineWidth = 0.75;
            ctx.strokeRect(-6.5, jy, 13.0, jh);

            // 门兜收口边 + 翡翠边光条
            const lipY = (ySign < 0) ? (jy + jh - 2.4) : jy;
            ctx.fillStyle = '#334155';
            ctx.fillRect(-6.2, lipY, 12.4, 2.4);
            ctx.strokeStyle = '#34d399';
            ctx.lineWidth = 0.6;
            ctx.strokeRect(-6.2, lipY, 12.4, 2.4);

            // 中央锁状态指示灯座
            ctx.fillStyle = '#062019';
            ctx.fillRect(-2.6, jy + 5.8, 5.2, 3.6);
            ctx.strokeStyle = '#10b981';
            ctx.lineWidth = 0.45;
            ctx.strokeRect(-2.6, jy + 5.8, 5.2, 3.6);
        });

        // 北侧门垛东西两侧：贴平生物识别终端
        drawBiometricTerminalStatic(ctx, 1);
        drawBiometricTerminalStatic(ctx, -1);

        // 南侧门垛东西两侧：贴平气密压差阀盒
        drawPneumaticManifoldBoxStatic(ctx, 1);
        drawPneumaticManifoldBoxStatic(ctx, -1);
    });

    // 3. 北门扇 & 南门扇 (13.5 x 31.5)
    const leafNorthSprite = createCorridorDoorSprite(20, 38, (ctx) => drawDoorLeafHalf(ctx, true));
    const leafSouthSprite = createCorridorDoorSprite(20, 38, (ctx) => drawDoorLeafHalf(ctx, false));

    // 4. 瘦身机械转轮锁
    const wheelSprite = createCorridorDoorSprite(26, 26, drawMechanicalWheelLockSprite);

    window.__airtightDoorSpritesV3 = {
        sillSprite,
        housingSprite,
        leafNorthSprite,
        leafSouthSprite,
        wheelSprite
    };
    return window.__airtightDoorSpritesV3;
}

function drawAirtightBlastDoor(ctx, door) {
    if (!door) return;
    const sprites = ensureAirtightBlastDoorSprites();
    const openProg = Math.max(0, Math.min(1, door.openProgress !== undefined ? door.openProgress : 0));
    const wheelAng = door.wheelAngle || 0;
    const isLocked = !!door.isLocked;
    const time = Date.now() * 0.001;
    const phase = door.id === 'airtight_door_2' ? 1.4 : (door.id === 'airtight_door_3' ? 0.7 : (door.id === 'airtight_door_4' ? 2.1 : 0));

    ctx.save();
    ctx.translate(door.cx, door.cy);
    ctx.rotate(door.angle);
    // 2026-12-09：门精灵是带旋转贴的（rotate 后再 drawImage），平滑必须开——2026-11-22 把平滑关了省性能，
    // 但旋转贴图不用双线性重采样就是最近邻，边缘直接锯齿；SS=4 烘焙再好也被这一步毁掉。门每帧只贴几张小图，双线性成本忽略不计。
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // 1. 底层洁净门槛导轨槽
    const sill = sprites.sillSprite;
    ctx.drawImage(sill.canvas, -sill.w / 2, -sill.h / 2, sill.w, sill.h);

    // 2. 滑动实验室气闸门扇 + 机械旋转转轮锁 (裁剪在 ±45.75 通道内)
    const slideOffset = 31.5 * openProg;
    ctx.save();
    ctx.beginPath();
    ctx.rect(-14, -46, 28, 92);
    ctx.clip();

    const ln = sprites.leafNorthSprite;
    ctx.drawImage(ln.canvas, -ln.w / 2, -15.75 - slideOffset - ln.h / 2, ln.w, ln.h);

    const ls = sprites.leafSouthSprite;
    ctx.drawImage(ls.canvas, -ls.w / 2, 15.75 + slideOffset - ls.h / 2, ls.w, ls.h);

    // 机械转轮锁：闭合时居中 (0,0)，开启时随北门扇缩入门兜并按 wheelAngle 转动
    const wh = sprites.wheelSprite;
    const wheelY = -32.0 * openProg;
    ctx.save();
    ctx.translate(0, wheelY);
    ctx.rotate(wheelAng);
    ctx.drawImage(wh.canvas, -wh.w / 2, -wh.h / 2, wh.w, wh.h);
    ctx.restore();

    ctx.restore();

    // 3. 顶层南北门兜、贴平生物识别终端与气密阀盒
    const hsg = sprites.housingSprite;
    ctx.drawImage(hsg.canvas, -hsg.w / 2, -hsg.h / 2, hsg.w, hsg.h);

    // 4. 动态状态指示灯 + 生物识别蓝屏动态扫描 + 气密表指针微动 (不改门扇、转轮与 edge 光)
    const ledColor = isLocked ? '#ef4444' : (openProg > 0.05 ? '#10b981' : '#f59e0b');
    const ledRim = isLocked ? '#fca5a5' : (openProg > 0.05 ? '#a7f3d0' : '#fde68a');
    const ledCore = isLocked ? '#fee2e2' : (openProg > 0.05 ? '#d1fae5' : '#fef3c7');
    const ledPulse = isLocked
        ? (0.45 + 0.55 * (Math.sin(time * 5.2 + phase) * 0.5 + 0.5))
        : (openProg > 0.05 ? (0.72 + 0.28 * (Math.sin(time * 2.4 + phase) * 0.5 + 0.5)) : (0.55 + 0.45 * (Math.sin(time * 3.2 + phase) * 0.5 + 0.5)));

    // 南北门垛锁状态小灯 (动态脉动)
    [-38.4, 38.1].forEach(ly => {
        ctx.save();
        ctx.globalAlpha = ledPulse;
        ctx.fillStyle = ledColor;
        ctx.fillRect(-1.8, ly - 0.9, 3.6, 1.8);
        ctx.strokeStyle = ledRim;
        ctx.lineWidth = 0.45;
        ctx.strokeRect(-1.8, ly - 0.9, 3.6, 1.8);
        ctx.fillStyle = ledCore;
        ctx.fillRect(-0.9, ly - 0.35, 1.8, 0.7);
        ctx.restore();
    });

    // 东西两侧生物识别蓝屏与顶部状态条动态层
    [-1, 1].forEach(sideSign => {
        const bx = sideSign * 11.55;
        const scrX = bx - 4.25;
        const scrY = -41.8;
        const scrW = 8.5;
        const scrH = 17.6;

        // 顶部状态条动态闪烁/呼吸
        ctx.save();
        ctx.globalAlpha = ledPulse;
        ctx.fillStyle = ledColor;
        ctx.fillRect(bx - 2.4, -44.2, 4.8, 1.3);
        ctx.fillStyle = ledCore;
        ctx.fillRect(bx - 1.4, -43.9, 2.8, 0.7);
        ctx.restore();

        // 蓝屏内部动态扫描线 + 虹膜准星旋转 + 掌纹高亮波
        ctx.save();
        ctx.beginPath();
        ctx.rect(scrX + 0.3, scrY + 0.3, scrW - 0.6, scrH - 0.6);
        ctx.clip();

        // 虹膜动态旋转弧线
        const irisY = scrY + 4.3;
        const rotAng = time * 1.9 * sideSign + phase;
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.arc(bx, irisY, 2.15, rotAng, rotAng + Math.PI * 0.75);
        ctx.stroke();

        // 掌纹区呼吸亮点
        const palmPulse = 0.14 + 0.16 * (Math.sin(time * 3.1 + phase) * 0.5 + 0.5);
        ctx.fillStyle = `rgba(56, 189, 248, ${palmPulse.toFixed(2)})`;
        ctx.fillRect(bx - 2.6, scrY + 9.4, 5.2, 7.2);

        // 全屏上下往返激光扫描线
        const scanNorm = Math.sin(time * 2.3 + phase) * 0.5 + 0.5;
        const scanY = scrY + 1.2 + scanNorm * (scrH - 2.4);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(scrX + 0.4, scanY);
        ctx.lineTo(scrX + scrW - 0.4, scanY);
        ctx.stroke();
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(scrX + 0.6, scanY);
        ctx.lineTo(scrX + scrW - 0.6, scanY);
        ctx.stroke();
        ctx.restore();

        // 底部蓝色读卡指示槽动态闪烁
        const cardPulse = Math.sin(time * 4.0 + phase + sideSign) > 0;
        ctx.fillStyle = cardPulse ? '#e0f2fe' : '#0284c7';
        ctx.fillRect(bx - 1.5, -23.2, 3.0, 0.8);

        // 南侧气密压差阀盒：动态微振压差表指针 + 底部阀门闪烁微灯
        const mx = sideSign * 9.6;
        const gy = 34.7;
        ctx.fillStyle = '#062019';
        ctx.beginPath();
        ctx.arc(mx, gy, 1.8, 0, Math.PI * 2);
        ctx.fill();
        const needleAng = -0.65 + (openProg > 0.05 ? 0.5 : 0) + 0.28 * Math.sin(time * 3.4 + phase + sideSign);
        ctx.strokeStyle = openProg > 0.05 ? '#34d399' : '#7dd3fc';
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        ctx.moveTo(mx, gy);
        ctx.lineTo(mx + Math.cos(needleAng) * 1.45, gy + Math.sin(needleAng) * 1.45);
        ctx.stroke();

        const valveBlink = Math.sin(time * 2.8 + phase) > 0;
        ctx.fillStyle = valveBlink ? '#fbbf24' : '#78350f';
        ctx.fillRect(mx - 1.6, 40.9, 3.2, 1.4);
    });

    ctx.restore();
}

function getAirtightBlastDoor(id, cx, cy, angle, isLocked) {
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const rotPt = (lx, ly) => ({
        x: +(cx + lx * cosA - ly * sinA).toFixed(1),
        y: +(cy + lx * sinA + ly * cosA).toFixed(1)
    });

    // 门体碰撞与视线遮挡多边形 (覆盖中央 63px 净门洞，闭合时阻挡通行与视野，开启后 engine.js 置 noCollision=true)
    const points = [
        rotPt(-7, -32.5),
        rotPt(7, -32.5),
        rotPt(7, 32.5),
        rotPt(-7, 32.5)
    ];

    // 视锥剔除包围盒 (包含 36x94 完整门框+贴平生物识别终端)
    const boundPts = [
        rotPt(-18, -47),
        rotPt(18, -47),
        rotPt(18, 47),
        rotPt(-18, 47)
    ];
    const xs = boundPts.map(p => p.x);
    const ys = boundPts.map(p => p.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);

    return {
        id: id,
        type: 'airtight_blast_door',
        cx: cx,
        cy: cy,
        angle: angle,
        x: minX,
        y: minY,
        w: maxX - minX,
        h: maxY - minY,
        points: points,
        openProgress: 0,
        wheelAngle: 0,
        isLocked: !!isLocked,
        noCollision: false,
        playerWasInDressing: false,
        label: id === 'airtight_door_1' ? 'AIRTIGHT BLAST DOOR 1' : (id === 'airtight_door_2' ? 'AIRTIGHT BLAST DOOR 2' : (id === 'airtight_door_3' ? 'AIRTIGHT BLAST DOOR 3' : 'AIRTIGHT BLAST DOOR 4')),
        displayName: id === 'airtight_door_1' ? 'AIRLOCK BLAST GATE 01' : (id === 'airtight_door_2' ? 'AIRLOCK BLAST GATE 02' : (id === 'airtight_door_3' ? 'AIRLOCK BLAST GATE 03' : 'AIRLOCK BLAST GATE 04')),
        hideLabel: true,
        draw: function(ctx) {
            drawAirtightBlastDoor(ctx, this);
        }
    };
}

// =========================================================================
// 斜向缓冲通道外壳（长 392px / 宽 91.5px 实验室气闸底盘）
// =========================================================================
function drawBufferCorridorSystem(ctx, corridor) {
    const L = corridor.length || 392; // 通道总长 (通道1=392px，通道2按南端至北端实算)
    const W = corridor.width || 91.5; // 通道净宽 91.5px
    const halfL = L / 2;
    const halfW = W / 2;
    // 更衣区与消毒区分界局部 x (默认 0 = halfL，通道2按门3实算偏移)
    const splitX = (typeof corridor.deconSplitS === 'number') ? (corridor.deconSplitS - halfL) : 0;

    ctx.save();
    ctx.translate(corridor.cx, corridor.cy);
    ctx.rotate(corridor.angle);

    // 若该通道带东侧门洞衔接踏步区 (通道2留口跨越东外墙 14px)，先铺设银白门洞过渡地坪
    if (corridor.doorwayThresholdLocal) {
        const th = corridor.doorwayThresholdLocal;
        ctx.save();
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(th.x, th.y, th.w, th.h);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
        ctx.lineWidth = 1;
        for (let tx = th.x; tx <= th.x + th.w + 0.1; tx += 14) {
            ctx.beginPath(); ctx.moveTo(tx, th.y); ctx.lineTo(tx, th.y + th.h); ctx.stroke();
        }
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(th.x, th.y + th.h);
        ctx.lineTo(th.x + th.w, th.y + th.h);
        ctx.stroke();
        ctx.restore();
    }

    // 若指定了斜切多边形裁剪区（通道2南端贴底部墙斜切），将地坪、网格与警戒带严密裁剪在通道轮廓内
    if (Array.isArray(corridor.floorClipLocal) && corridor.floorClipLocal.length >= 3) {
        ctx.beginPath();
        ctx.moveTo(corridor.floorClipLocal[0].x, corridor.floorClipLocal[0].y);
        for (let i = 1; i < corridor.floorClipLocal.length; i++) {
            ctx.lineTo(corridor.floorClipLocal[i].x, corridor.floorClipLocal[i].y);
        }
        ctx.closePath();
        ctx.clip();
    }

    // =========================================================
    // 1. 缓冲区银白高洁净金属地坪与屏幕蓝警戒线
    // 更衣区: minX ~ splitX (通道1内端斜切时 minX < -halfL)
    // 消毒区: splitX ~ +halfL
    // =========================================================
    const minX = Array.isArray(corridor.floorClipLocal) && corridor.floorClipLocal.length > 0
        ? Math.min(-halfL, ...corridor.floorClipLocal.map(p => p.x))
        : -halfL;
    const dressW = Math.max(1, splitX - minX);
    const deconW = Math.max(1, halfL - splitX);

    // 更衣区地坪 (银白复合洁净地坪，对标门板浅灰渐变 #94a3b8 / #e2e8f0 / #cbd5e1)
    const gradDress = ctx.createLinearGradient(minX, 0, splitX, 0);
    gradDress.addColorStop(0, '#cbd5e1');
    gradDress.addColorStop(0.5, '#e2e8f0');
    gradDress.addColorStop(1, '#cbd5e1');
    ctx.fillStyle = gradDress;
    ctx.fillRect(minX, -halfW, dressW, W);

    // 消毒区地坪 (银灰拉丝不锈钢工业地坪，稍深一阶以区分功能区)
    const gradDecon = ctx.createLinearGradient(splitX, 0, halfL, 0);
    gradDecon.addColorStop(0, '#94a3b8');
    gradDecon.addColorStop(0.5, '#cbd5e1');
    gradDecon.addColorStop(1, '#94a3b8');
    ctx.fillStyle = gradDecon;
    ctx.fillRect(splitX, -halfW, deconW, W);

    // 导静电防滑网格与焊缝 (屏幕蓝 #38bdf8 点缀)
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.32)';
    ctx.lineWidth = 1;
    const gridStartX = minX < -halfL ? (-halfL - Math.ceil((-halfL - minX) / 28) * 28) : -halfL;
    for (let lx = gridStartX; lx <= halfL; lx += 28) {
        ctx.beginPath(); ctx.moveTo(lx, -halfW); ctx.lineTo(lx, halfW); ctx.stroke();
    }
    for (let ly = -halfW; ly <= halfW; ly += 15.25) {
        ctx.beginPath(); ctx.moveTo(minX, ly); ctx.lineTo(halfL, ly); ctx.stroke();
    }

    // 更衣区 / 消毒区中央蓝色分界标线
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(splitX, -halfW);
    ctx.lineTo(splitX, halfW);
    ctx.stroke();

    // 两侧屏幕蓝高光防滑斜纹警戒带 (4px 窄带适配 91.5px 宽度，改蓝，不留琥珀色)
    const stripeStartX = minX < -halfL ? (-halfL - Math.ceil((-halfL - minX) / 12) * 12) : -halfL;
    const drawHazardStripe = (startY) => {
        ctx.save();
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(minX, startY, halfL - minX, 4);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.88)';
        for (let hx = stripeStartX; hx < halfL; hx += 12) {
            ctx.beginPath();
            ctx.moveTo(hx, startY + 4);
            ctx.lineTo(hx + 5, startY);
            ctx.lineTo(hx + 8, startY);
            ctx.lineTo(hx + 3, startY + 4);
            ctx.closePath();
            ctx.fill();
        }
        ctx.restore();
    };
    drawHazardStripe(-halfW);
    drawHazardStripe(halfW - 4);

    ctx.restore();
}


// ---- L8 拆分：显式导出本文件全部顶层定义（供 level7_test.js 壳文件 import；打包器靠 import 保留定义，原代码逐字不动）----
export {
  BUFFER_DECON_AIR_NOZZLE_XS,
  BUFFER_DECON_LIQ_NOZZLE_XS,
  buildCorridorPropBox,
  createCorridorDoorSprite,
  drawAirtightBlastDoor,
  drawBiometricTerminalStatic,
  drawBufferCorridorSystem,
  drawBufferDeconAirNozzlesDynamic,
  drawBufferDeconAirNozzlesDynamicImpl,
  drawBufferDeconAirNozzlesStatic,
  drawBufferDeconGratingDynamic,
  drawBufferDeconGratingDynamicImpl,
  drawBufferDeconGratingStatic,
  drawBufferDeconLiquidNozzlesDynamic,
  drawBufferDeconLiquidNozzlesDynamicImpl,
  drawBufferDeconLiquidNozzlesStatic,
  drawBufferDressingLockersDynamic,
  drawBufferDressingLockersDynamicImpl,
  drawBufferDressingLockersStatic,
  drawBufferDressingMonitorDynamic,
  drawBufferDressingMonitorDynamicImpl,
  drawBufferDressingMonitorStatic,
  drawBufferDressingSinkDynamic,
  drawBufferDressingSinkDynamicImpl,
  drawBufferDressingSinkStatic,
  drawBufferDressingSuitRackDynamic,
  drawBufferDressingSuitRackDynamicImpl,
  drawBufferDressingSuitRackStatic,
  drawDoorLeafHalf,
  drawMechanicalWheelLockSprite,
  drawNozzleDualIndicatorLamps,
  drawPneumaticManifoldBoxStatic,
  ensureAirtightBlastDoorSprites,
  getAirtightBlastDoor,
  getBufferDeconAirNozzles,
  getBufferDeconGrating,
  getBufferDeconLiquidNozzles,
  getBufferDressingLockers,
  getBufferDressingMonitor,
  getBufferDressingSink,
  getBufferDressingSuitRack,
  getCircularPodWorkstation,
  getPodium,
  getSectorWorkstation,
  getServerCluster,
  getTripleCubicleWorkstation,
};
