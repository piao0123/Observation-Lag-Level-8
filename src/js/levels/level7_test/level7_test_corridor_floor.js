// =========================================================================
// Level 8 东侧房间 · 水平连接通道室内地砖地面（独立 2× 超采样静态烘焙）
// 几何与模数严格衔接停机坪（同源一套设施）：
//   - 砖格尺寸：27.456 × 27.456 px（严格借用停机坪 slabStep = 0.088 * 312.0）
//   - 网格相位：对齐停机坪世界原点 (2055.10, 1028.88)，通道砖缝与停机坪伸缩缝一线相连
//   - 覆盖范围：停机坪安全网东侧折边 → 主控室入口门西沿 x = 2498.0，通道全宽 y = 1135.0..1221.0
//     中门下方连续通过，四件整备道具位于本层之上
// 材质与配色：
//   - 保持停机坪深蓝灰同色系，提亮为干净的现代室内瓷质/石质灰蓝地砖（#384b5d → #2b3c4c），一眼可与室外深灰坪面区分
//   - 不带停机坪系留点/胎痕/油渍，保留清晰砖缝、倒角高光/暗边、逐砖微色差、柔和室内顶光反光与克制中线通行微磨损
//   - 零 shadowBlur，纯视觉无碰撞
// =========================================================================

const HELIPAD_U = 312.0;

export const EAST_CORRIDOR_FLOOR_SPEC = {
    corYTop: 1135.0,
    corYBot: 1221.0,
    entryDoorX: 2498.0,
    // 停机坪同源参数（与 level7_test_helipad.js / level7_test.js 严格一致）
    hpCx: 2164.3,
    hpCy: 1172.4,
    hpScale: HELIPAD_U * (0.90 + 0.04808 / 0.25096),
    // 借用停机坪方格模数与世界原点相位
    tileSize: 0.088 * HELIPAD_U,            // 27.456 px
    gridOriginX: 2164.3 - 0.35 * HELIPAD_U, // 2055.10
    gridOriginY: 1172.4 - 0.46 * HELIPAD_U, // 1028.88
};

function tileHash(gx, gy, seed = 0) {
    const h = Math.sin(gx * 12.9898 + gy * 78.233 + seed * 37.719) * 43758.5453;
    return h - Math.floor(h);
}

function renderCorridorFloorHiRes(ctx, spec) {
    const {
        corYTop,
        corYBot,
        entryDoorX,
        hpCx,
        hpCy,
        hpScale,
        tileSize,
        gridOriginX,
        gridOriginY,
    } = spec;

    const corH = corYBot - corYTop; // 86.0
    const corYMid = (corYTop + corYBot) * 0.5; // 1178.0

    const hpNW = { x: hpCx + (-0.17532) * hpScale, y: hpCy + (-0.45641) * hpScale };
    const hpApex = { x: hpCx + (0.42917) * hpScale, y: hpCy + (0.01795) * hpScale };
    const hpSW = { x: hpCx + (-0.34712) * hpScale, y: hpCy + (0.52885) * hpScale };
    const xOnSeg = (a, b, y) => a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x);
    const corWestTopX = xOnSeg(hpNW, hpApex, corYTop); // ~2255.02
    const corWestBotX = xOnSeg(hpSW, hpApex, corYBot); // ~2245.90
    const minX = Math.min(corWestTopX, corWestBotX);

    const traceCorridorPoly = () => {
        ctx.beginPath();
        ctx.moveTo(corWestTopX, corYTop);
        ctx.lineTo(entryDoorX, corYTop);
        ctx.lineTo(entryDoorX, corYBot);
        ctx.lineTo(corWestBotX, corYBot);
        ctx.lineTo(hpApex.x, hpApex.y);
        ctx.closePath();
    };

    ctx.save();
    traceCorridorPoly();
    ctx.clip();

    // ---------------------------------------------------------------------
    // 1. 室内地砖主底色（与停机坪 #1d2935 同冷蓝灰色系，但明度提高约 1.5 档呈洁净室内砖面）
    // ---------------------------------------------------------------------
    const baseGrad = ctx.createLinearGradient(minX, corYTop, entryDoorX, corYBot);
    baseGrad.addColorStop(0.00, '#364a5c');
    baseGrad.addColorStop(0.45, '#304354');
    baseGrad.addColorStop(1.00, '#2a3c4c');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(minX - 2, corYTop - 2, (entryDoorX - minX) + 4, corH + 4);

    // ---------------------------------------------------------------------
    // 2. 逐块室内瓷质地砖渲染（同停机坪 27.456×27.456px 方格模数 + 同相位）
    //    每块砖含独立微色差、柔和斜向釉面微反光、倒角亮边与暗边
    // ---------------------------------------------------------------------
    const gxStart = Math.floor((minX - gridOriginX) / tileSize);
    const gxEnd = Math.ceil((entryDoorX - gridOriginX) / tileSize);
    const gyStart = Math.floor((corYTop - gridOriginY) / tileSize);
    const gyEnd = Math.ceil((corYBot - gridOriginY) / tileSize);

    const groutGap = 1.15;

    for (let gx = gxStart; gx <= gxEnd; gx++) {
        for (let gy = gyStart; gy <= gyEnd; gy++) {
            const tx = gridOriginX + gx * tileSize;
            const ty = gridOriginY + gy * tileSize;
            const r1 = tileHash(gx, gy, 1);
            const r2 = tileHash(gx, gy, 2);
            const r3 = tileHash(gx, gy, 3);

            const ix = tx + groutGap * 0.5;
            const iy = ty + groutGap * 0.5;
            const iw = tileSize - groutGap;
            const ih = tileSize - groutGap;

            // 2A) 单砖微色差（轻盈克制，避免拼花感，保留真实分批地砖的细微明暗起伏）
            if (r1 > 0.55) {
                ctx.fillStyle = `rgba(210, 232, 250, ${(0.025 + (r1 - 0.55) * 0.065).toFixed(3)})`;
                ctx.fillRect(ix, iy, iw, ih);
            } else if (r1 < 0.38) {
                ctx.fillStyle = `rgba(10, 18, 28, ${(0.03 + (0.38 - r1) * 0.12).toFixed(3)})`;
                ctx.fillRect(ix, iy, iw, ih);
            }

            // 2B) 室内釉面/缎面地砖轻微反光（沿左上→右下柔和斜光梯度，逐砖微调角度与明度）
            const sheenAlpha = 0.035 + r2 * 0.055;
            const tileSheen = ctx.createLinearGradient(
                ix,
                iy + (r3 > 0.5 ? 0 : ih * 0.25),
                ix + iw,
                iy + ih
            );
            tileSheen.addColorStop(0.00, `rgba(226, 242, 255, ${(sheenAlpha * 1.15).toFixed(3)})`);
            tileSheen.addColorStop(0.42, `rgba(215, 235, 252, ${(sheenAlpha * 0.35).toFixed(3)})`);
            tileSheen.addColorStop(0.75, 'rgba(210, 232, 250, 0)');
            tileSheen.addColorStop(1.00, `rgba(8, 15, 23, ${(0.04 + (1 - r2) * 0.04).toFixed(3)})`);
            ctx.fillStyle = tileSheen;
            ctx.fillRect(ix, iy, iw, ih);

            // 2C) 砖面微细矿物颗粒纹理（极克制的双点浅哑光斑，增加近看石质瓷砖细节）
            ctx.fillStyle = 'rgba(208, 228, 246, 0.035)';
            ctx.fillRect(ix + 3.5 + r2 * 9.0, iy + 4.0 + r3 * 8.0, 5.5, 2.2);
            ctx.fillStyle = 'rgba(12, 20, 30, 0.05)';
            ctx.fillRect(ix + 11.0 + r1 * 8.0, iy + 14.0 + r2 * 6.5, 4.8, 2.0);

            // 2D) 单砖内倒角高光（上/左受光微倒角，立刻区分室内瓷砖与室外平铺混凝土）
            ctx.strokeStyle = 'rgba(216, 236, 252, 0.16)';
            ctx.lineWidth = 0.6;
            ctx.beginPath();
            ctx.moveTo(ix + 0.3, iy + ih - 0.5);
            ctx.lineTo(ix + 0.3, iy + 0.3);
            ctx.lineTo(ix + iw - 0.5, iy + 0.3);
            ctx.stroke();

            // 2E) 单砖内倒角暗边（下/右背光微倒角）
            ctx.strokeStyle = 'rgba(10, 16, 24, 0.30)';
            ctx.lineWidth = 0.6;
            ctx.beginPath();
            ctx.moveTo(ix + iw - 0.3, iy + 0.5);
            ctx.lineTo(ix + iw - 0.3, iy + ih - 0.3);
            ctx.lineTo(ix + 0.5, iy + ih - 0.3);
            ctx.stroke();
        }
    }

    // ---------------------------------------------------------------------
    // 3. 凹陷砖缝网格（清晰而克制的深色填缝剂）
    // ---------------------------------------------------------------------
    ctx.strokeStyle = 'rgba(11, 17, 24, 0.72)';
    ctx.lineWidth = groutGap;
    for (let gx = gxStart; gx <= gxEnd + 1; gx++) {
        const lx = gridOriginX + gx * tileSize;
        ctx.beginPath();
        ctx.moveTo(lx, corYTop - 2);
        ctx.lineTo(lx, corYBot + 2);
        ctx.stroke();
    }
    for (let gy = gyStart; gy <= gyEnd + 1; gy++) {
        const ly = gridOriginY + gy * tileSize;
        ctx.beginPath();
        ctx.moveTo(minX - 2, ly);
        ctx.lineTo(entryDoorX + 2, ly);
        ctx.stroke();
    }

    // ---------------------------------------------------------------------
    // 4. 室内顶灯走廊反光带（沿通道中轴柔和漫反射亮带，强化室内光洁地砖感）
    // ---------------------------------------------------------------------
    const walkGloss = ctx.createLinearGradient(0, corYTop, 0, corYBot);
    walkGloss.addColorStop(0.00, 'rgba(8, 14, 21, 0.22)');
    walkGloss.addColorStop(0.16, 'rgba(16, 26, 36, 0.04)');
    walkGloss.addColorStop(0.42, 'rgba(220, 240, 255, 0.075)');
    walkGloss.addColorStop(0.50, 'rgba(232, 246, 255, 0.095)');
    walkGloss.addColorStop(0.58, 'rgba(220, 240, 255, 0.075)');
    walkGloss.addColorStop(0.84, 'rgba(16, 26, 36, 0.04)');
    walkGloss.addColorStop(1.00, 'rgba(8, 14, 21, 0.24)');
    ctx.fillStyle = walkGloss;
    ctx.fillRect(minX - 2, corYTop, (entryDoorX - minX) + 4, corH);

    // ---------------------------------------------------------------------
    // 5. 轻度使用磨损（中轴高频通行与小车滚轮微哑光磨痕 + 细微划痕，整体保持先进设施洁净度）
    // ---------------------------------------------------------------------
    const scuffSeeds = [
        { x: 2306, y: 1173, rx: 18, ry: 5.5, a: -0.05, alpha: 0.085 },
        { x: 2344, y: 1181, rx: 22, ry: 6.2, a:  0.04, alpha: 0.090 },
        { x: 2375, y: 1178, rx: 14, ry: 8.5, a:  0.00, alpha: 0.100 }, // 门洞高频踩踏微哑光区
        { x: 2418, y: 1176, rx: 20, ry: 5.8, a: -0.03, alpha: 0.080 },
        { x: 2462, y: 1180, rx: 17, ry: 6.0, a:  0.05, alpha: 0.085 },
        { x: 2328, y: 1156, rx: 13, ry: 3.6, a:  0.08, alpha: 0.070 }, // GPU 旁推车轻微胎磨
        { x: 2440, y: 1198, rx: 12, ry: 3.4, a: -0.07, alpha: 0.070 }, // 氮气车旁微磨
    ];
    for (const sc of scuffSeeds) {
        ctx.save();
        ctx.translate(sc.x, sc.y);
        ctx.rotate(sc.a);
        ctx.scale(1.0, sc.ry / sc.rx);
        const sg = ctx.createRadialGradient(0, 0, sc.rx * 0.1, 0, 0, sc.rx);
        sg.addColorStop(0.00, `rgba(14, 22, 31, ${sc.alpha.toFixed(3)})`);
        sg.addColorStop(0.60, `rgba(18, 28, 38, ${(sc.alpha * 0.45).toFixed(3)})`);
        sg.addColorStop(1.00, 'rgba(18, 28, 38, 0)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(0, 0, sc.rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    // 几道极细微的推车/鞋底微划痕（低对比，仅近看可辨）
    ctx.strokeStyle = 'rgba(205, 226, 244, 0.085)';
    ctx.lineWidth = 0.55;
    ctx.lineCap = 'round';
    const microScratches = [
        [2314, 1171, 2325, 1173],
        [2352, 1185, 2363, 1184],
        [2398, 1174, 2410, 1177],
        [2448, 1183, 2459, 1181],
    ];
    for (const [x0, y0, x1, y1] of microScratches) {
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
    }

    // ---------------------------------------------------------------------
    // 6. 上下玻璃墙根微压暗踢脚影 + 停机坪/主控室交界金属收口压条
    // ---------------------------------------------------------------------
    const topAo = ctx.createLinearGradient(0, corYTop, 0, corYTop + 6.0);
    topAo.addColorStop(0, 'rgba(6, 11, 17, 0.44)');
    topAo.addColorStop(1, 'rgba(6, 11, 17, 0)');
    ctx.fillStyle = topAo;
    ctx.fillRect(minX - 2, corYTop, (entryDoorX - minX) + 4, 6.0);

    const botAo = ctx.createLinearGradient(0, corYBot, 0, corYBot - 6.0);
    botAo.addColorStop(0, 'rgba(6, 11, 17, 0.46)');
    botAo.addColorStop(1, 'rgba(6, 11, 17, 0)');
    ctx.fillStyle = botAo;
    ctx.fillRect(minX - 2, corYBot - 6.0, (entryDoorX - minX) + 4, 6.0);

    // 停机坪交界折边金属过渡收口条（清晰分隔室外停机坪混凝土与室内瓷质地砖）
    ctx.strokeStyle = 'rgba(10, 15, 22, 0.72)';
    ctx.lineWidth = 2.4;
    ctx.lineJoin = 'miter';
    ctx.beginPath();
    ctx.moveTo(corWestTopX, corYTop);
    ctx.lineTo(hpApex.x, hpApex.y);
    ctx.lineTo(corWestBotX, corYBot);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(176, 198, 218, 0.42)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(corWestTopX + 1.0, corYTop);
    ctx.lineTo(hpApex.x + 1.0, hpApex.y);
    ctx.lineTo(corWestBotX + 1.0, corYBot);
    ctx.stroke();

    // 东端与主控室防滑钢板接缝细金属过渡条（位于入口门西沿 x = 2498.0）
    ctx.fillStyle = 'rgba(14, 20, 28, 0.58)';
    ctx.fillRect(entryDoorX - 1.6, corYTop, 1.6, corH);
    ctx.fillStyle = 'rgba(186, 206, 224, 0.30)';
    ctx.fillRect(entryDoorX - 2.3, corYTop, 0.7, corH);

    // 轻微微调中轴压暗平衡（避免过亮抢走道具焦点）
    ctx.fillStyle = 'rgba(14, 24, 34, 0.04)';
    ctx.fillRect(minX - 2, corYMid - 43, (entryDoorX - minX) + 4, 86);

    ctx.restore();
}

export function drawEastCorridorFloor(ctx, opts = {}) {
    const spec = {
        corYTop: opts.corYTop ?? EAST_CORRIDOR_FLOOR_SPEC.corYTop,
        corYBot: opts.corYBot ?? EAST_CORRIDOR_FLOOR_SPEC.corYBot,
        entryDoorX: opts.entryDoorX ?? EAST_CORRIDOR_FLOOR_SPEC.entryDoorX,
        hpCx: opts.hpCx ?? EAST_CORRIDOR_FLOOR_SPEC.hpCx,
        hpCy: opts.hpCy ?? EAST_CORRIDOR_FLOOR_SPEC.hpCy,
        hpScale: opts.hpScale ?? EAST_CORRIDOR_FLOOR_SPEC.hpScale,
        tileSize: opts.tileSize ?? EAST_CORRIDOR_FLOOR_SPEC.tileSize,
        gridOriginX: opts.gridOriginX ?? EAST_CORRIDOR_FLOOR_SPEC.gridOriginX,
        gridOriginY: opts.gridOriginY ?? EAST_CORRIDOR_FLOOR_SPEC.gridOriginY,
    };

    // 包围盒覆盖 x = 2242..2502 (260px), y = 1132..1224 (92px)
    const bx = 2242;
    const by = 1132;
    const bw = 260;
    const bh = 92;
    const cacheKey = `__l8EastCorridorTileFloor_v1_${spec.entryDoorX.toFixed(1)}`;

    if (!window[cacheKey]) {
        const SS = 2;
        const hi = document.createElement('canvas');
        hi.width = bw * SS;
        hi.height = bh * SS;
        const hctx = hi.getContext('2d');
        hctx.save();
        hctx.scale(SS, SS);
        hctx.translate(-bx, -by);
        renderCorridorFloorHiRes(hctx, spec);
        hctx.restore();

        const baked = document.createElement('canvas');
        baked.width = bw;
        baked.height = bh;
        const bctx = baked.getContext('2d');
        bctx.imageSmoothingEnabled = true;
        bctx.imageSmoothingQuality = 'high';
        bctx.drawImage(hi, 0, 0, bw, bh);
        window[cacheKey] = baked;
    }

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(window[cacheKey], bx, by);
    ctx.restore();
}
