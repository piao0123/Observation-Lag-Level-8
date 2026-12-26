// =========================================================================
// Level 8 东侧房间 · 水平连接通道蓝银色观察玻璃（上下两侧，独立静态烘焙）
// 几何严格对齐：
//   - 内侧边界：原通道上下绿线位置 y = 1135.0（北）/ y = 1221.0（南）
//   - 玻璃宽度：27.6px，与主控室夹层玻璃环带宽度 (crROut 115.6 - crRIn 88.0 = 27.6px) 完全一致
//   - 外侧边界：y = 1107.4（北）/ y = 1248.6（南），与用户参考红线严格吻合
//   - 西端贴合停机坪外安全网东侧折边（hpNW→hpApex / hpSW→hpApex）
//   - 通道中门留空：x = 2368.0..2383.0（宽 15.0px，同中门宽），两端暗色垂直压条收口
//   - 主控室入口留空：严格对齐入口门占位 x = 2498.0..2514.0（宽 16.0px）；蓝银通道东段为完整矩形直达 x = 2498.0
//     并垂直压条收口，主控室黄银玻璃仅保留 x >= 2514.0 主环带并垂直压条收口（无零碎黄角）
//   - 全通道蓝银玻璃统一等距分段（单段严格相等 = 38.33px，左右两侧均刚好整分、上下压条严格同 x 对齐）：
//     * 东段（x = 2383.0..2498.0，总长 115.0px）：3 等分 × 38.33px（压条 x = 2421.3 / 2459.7）
//     * 西段（自中门西沿 x = 2368.0 向西等距步进 38.33px）：3 整段 × 38.33px + 停机坪斜边端块（压条 x = 2253.0 / 2291.3 / 2329.7）
// 视觉与分层（保持 V1 蓝银折中铺色 + 9 层结构与轻度旧化完全不变）：
//   - 主控铺色底：rgba(166, 214, 255, 0.72)
//   - 2× 超采样离线烘焙，零 shadowBlur，纯视觉无碰撞（noCollision: true）
// =========================================================================

const DEG2RAD = Math.PI / 180;

export const EAST_CORRIDOR_GLASS_SPEC = {
    crCx: 2600.4,
    crCy: 1168.9,
    crROut: 115.6,
    crRIn: 88.0,
    glassWidth: 27.6, // 严格等于 crROut - crRIn = 27.6px
    corYTop: 1135.0,
    corYBot: 1221.0,
    glassTopYOut: 1107.4, // 1135.0 - 27.6
    glassBotYOut: 1248.6, // 1221.0 + 27.6
    midDoorX: 2368.0,
    midDoorW: 15.0,
    entryDoorX: 2498.0,
    entryDoorW: 16.0,
    // 停机坪外安全网东侧折边参数（与 level7_test.js / level7_test_helipad.js 严格同源）
    hpCx: 2164.3,
    hpCy: 1172.4,
    hpScale: 312.0 * (0.90 + 0.04808 / 0.25096),
    // 蓝银主控铺色参数（供汇报与排查核对）
    baseFillRgba: 'rgba(166, 214, 255, 0.72)',
};

function computeCorridorGlassGeometry() {
    const S = EAST_CORRIDOR_GLASS_SPEC;
    const hpNW = { x: S.hpCx + (-0.17532) * S.hpScale, y: S.hpCy + (-0.45641) * S.hpScale };
    const hpApex = { x: S.hpCx + (0.42917) * S.hpScale, y: S.hpCy + (0.01795) * S.hpScale };
    const hpSW = { x: S.hpCx + (-0.34712) * S.hpScale, y: S.hpCy + (0.52885) * S.hpScale };
    const xOnSeg = (a, b, y) => a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x);
    const xOnOuterCircle = (y) => S.crCx - Math.sqrt(S.crROut * S.crROut - (y - S.crCy) * (y - S.crCy));

    const midDoorEnd = S.midDoorX + S.midDoorW; // 2383.0
    const entryDoorX = S.entryDoorX;            // 2498.0（入口门占位西沿，东段完整矩形直达此线）

    // 北侧西端关键 X 坐标
    const nWestOutX = xOnSeg(hpNW, hpApex, S.glassTopYOut);  // ~2219.83
    const nWestInX = xOnSeg(hpNW, hpApex, S.corYTop);        // ~2255.02

    // 南侧西端关键 X 坐标
    const sWestInX = xOnSeg(hpSW, hpApex, S.corYBot);        // ~2245.90
    const sWestOutX = xOnSeg(hpSW, hpApex, S.glassBotYOut);  // ~2203.96

    // 统一等距分格步距（蓝玻璃左右两侧共用同一段长，上下压条严格同 x 对齐）：
    //   - 东段（x = 2383.0..2498.0，总长 115.0px）：3 等分 → 统一步距 paneStep = 38.333px（看齐主控室 44.6px）
    //   - 西段（自中门西沿 x = 2368.0 向西以相同步距 38.333px 排布）：
    //     3 个完整等宽矩形段（2253.0..2368.0，每段严格 38.333px）+ 停机坪斜边端块（x < 2253.0）
    const paneStep = (entryDoorX - midDoorEnd) / 3; // 115.0 / 3 = 38.3333px
    const eastMullionXs = [
        midDoorEnd + paneStep,     // 2421.33
        midDoorEnd + paneStep * 2, // 2459.67
    ];
    const westMullionXs = [
        S.midDoorX - paneStep * 3, // 2253.00
        S.midDoorX - paneStep * 2, // 2291.33
        S.midDoorX - paneStep,     // 2329.67
    ];

    return {
        midDoorX: S.midDoorX,
        midDoorEnd,
        entryDoorX,
        nWestOutX, nWestInX,
        sWestInX, sWestOutX,
        westMullionXs,
        eastMullionXs,
    };
}

// 统一三层细暗压条绘制（与主控室玻璃压条宽度与质感完全一致，微调冷银细高光）
function strokeSlimMullionLine(ctx, x0, y0, x1, y1, isJamb = false) {
    ctx.strokeStyle = 'rgba(12, 16, 22, 0.85)';
    ctx.lineWidth = isJamb ? 1.75 : 1.50;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    ctx.strokeStyle = isJamb ? '#465462' : '#404d5b';
    ctx.lineWidth = isJamb ? 1.00 : 0.88;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(178, 212, 236, 0.32)';
    ctx.lineWidth = 0.36;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
}

function strokeSlimMullionArc(ctx, cx, cy, r, a0, a1, anticlockwise) {
    ctx.strokeStyle = 'rgba(12, 16, 22, 0.85)';
    ctx.lineWidth = 1.65;
    ctx.beginPath();
    ctx.arc(cx, cy, r, a0, a1, anticlockwise);
    ctx.stroke();

    ctx.strokeStyle = '#435160';
    ctx.lineWidth = 0.92;
    ctx.beginPath();
    ctx.arc(cx, cy, r, a0, a1, anticlockwise);
    ctx.stroke();
}

// 绘制单段通道玻璃（折中蓝银铺色 + 极薄白透 + 反光 + 轻度旧化 + 截面亮线 + 压条）
function drawCorridorGlassSegment(ctx, seg) {
    const {
        tracePath,
        yIn,
        yOut,
        mullionXs,
        paneConfigs,
        xMin,
        xMax,
        inLineX0,
        inLineX1,
        outLineX0,
        outLineX1,
        westEdge,
        eastEdge,
        isNorth,
    } = seg;

    const yLo = Math.min(yIn, yOut);
    const yHi = Math.max(yIn, yOut);
    const bandH = yHi - yLo; // 27.6px
    const yMid = (yLo + yHi) * 0.5;

    ctx.save();
    tracePath();
    ctx.clip();

    // =====================================================================
    // Layer 3. 蓝银折中铺色底（Record 067 科技蓝银模板，与主控室黄银明度齐平但色相偏冷科技感）
    // =====================================================================
    ctx.fillStyle = EAST_CORRIDOR_GLASS_SPEC.baseFillRgba;
    ctx.fillRect(xMin - 4, yLo - 4, (xMax - xMin) + 8, bandH + 8);

    // =====================================================================
    // Layer 4. 极薄冷白素底（复刻主控室 0.08 极薄素底）
    // =====================================================================
    ctx.fillStyle = 'rgba(244, 251, 255, 0.08)';
    ctx.fillRect(xMin - 4, yLo - 4, (xMax - xMin) + 8, bandH + 8);

    // =====================================================================
    // Layer 5. 平板玻璃厚度渐变（复刻主控室 0.15 / 0.06 / 0.06 / 0.15 结构）
    // =====================================================================
    const glassTint = ctx.createLinearGradient(0, yIn, 0, yOut);
    glassTint.addColorStop(0.00, 'rgba(242, 250, 255, 0.15)');
    glassTint.addColorStop(0.10, 'rgba(242, 250, 255, 0.06)');
    glassTint.addColorStop(0.90, 'rgba(242, 250, 255, 0.06)');
    glassTint.addColorStop(1.00, 'rgba(242, 250, 255, 0.15)');
    ctx.fillStyle = glassTint;
    ctx.fillRect(xMin - 4, yLo - 4, (xMax - xMin) + 8, bandH + 8);

    // =====================================================================
    // Layer 6 & 7. 分格斜向柔和反光带 + 局部光源亮斑 + 轻于主控室的轻微使用痕迹
    // =====================================================================
    const bounds = [xMin - 2, ...mullionXs, xMax + 2];
    for (let i = 0; i < bounds.length - 1; i++) {
        const px0 = bounds[i];
        const px1 = bounds[i + 1];
        const pmx = (px0 + px1) * 0.5;
        const cfg = paneConfigs[i % paneConfigs.length];

        // 6A) 窗格内斜向柔和反光带（-38° 同主控室，干净清透蓝白反光）
        ctx.save();
        ctx.beginPath();
        ctx.rect(px0 + 0.6, yLo + 0.8, Math.max(2, (px1 - px0) - 1.2), bandH - 1.6);
        ctx.clip();

        ctx.translate(pmx, yMid);
        ctx.rotate(-38 * DEG2RAD);

        const shift = cfg.shift;
        const rA = cfg.refl;

        // 主宽斜向柔光带
        const mainRefl = ctx.createLinearGradient(shift - 13, 0, shift + 7, 0);
        mainRefl.addColorStop(0.00, 'rgba(240, 250, 255, 0)');
        mainRefl.addColorStop(0.36, `rgba(244, 252, 255, ${(0.24 * rA).toFixed(3)})`);
        mainRefl.addColorStop(0.62, `rgba(255, 255, 255, ${(0.34 * rA).toFixed(3)})`);
        mainRefl.addColorStop(1.00, 'rgba(240, 250, 255, 0)');
        ctx.fillStyle = mainRefl;
        ctx.fillRect(shift - 13, -30, 20, 60);

        // 伴随细亮斜丝
        if (cfg.focal) {
            const brightBand = ctx.createLinearGradient(shift + 3.0, 0, shift + 9.0, 0);
            brightBand.addColorStop(0.0, 'rgba(255, 255, 255, 0)');
            brightBand.addColorStop(0.5, `rgba(255, 255, 255, ${(0.46 * rA).toFixed(3)})`);
            brightBand.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
            ctx.fillStyle = brightBand;
            ctx.fillRect(shift + 3.0, -30, 6.0, 60);
        } else {
            const faintBand = ctx.createLinearGradient(shift + 2.6, 0, shift + 7.2, 0);
            faintBand.addColorStop(0.0, 'rgba(248, 253, 255, 0)');
            faintBand.addColorStop(0.5, `rgba(248, 253, 255, ${(0.21 * rA).toFixed(3)})`);
            faintBand.addColorStop(1.0, 'rgba(248, 253, 255, 0)');
            ctx.fillStyle = faintBand;
            ctx.fillRect(shift + 2.6, -30, 4.6, 60);
        }

        // 6B) 局部固定光源柔和亮斑（仅迎光窗格出现，柔和羽化）
        if (cfg.spot > 0) {
            ctx.save();
            ctx.translate(shift - 1.2, isNorth ? -1.8 : 1.8);
            ctx.scale(1.0, 2.05);
            const spotGrad = ctx.createRadialGradient(0, 0, 0.6, 0, 0, 7.2);
            spotGrad.addColorStop(0.00, `rgba(255, 255, 255, ${(0.46 * cfg.spot).toFixed(3)})`);
            spotGrad.addColorStop(0.46, `rgba(236, 248, 255, ${(0.22 * cfg.spot).toFixed(3)})`);
            spotGrad.addColorStop(1.00, 'rgba(236, 248, 255, 0)');
            ctx.fillStyle = spotGrad;
            ctx.beginPath();
            ctx.arc(0, 0, 7.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
        ctx.restore();

        // 7A) 轻度使用痕迹：边角极浅冷灰尘（明显轻于主控室旧化，保持先进设施通透洁净）
        if (cfg.dust > 0.01) {
            const dYOuter = isNorth ? (yOut + 3.0) : (yOut - 3.0);
            const dSpots = [
                { cx: Math.max(px0 + 4.0, xMin + 4.0), cy: dYOuter, rad: 9.2, alpha: cfg.dust },
                { cx: Math.min(px1 - 4.0, xMax - 4.0), cy: dYOuter, rad: 8.4, alpha: cfg.dust * 0.82 },
            ];
            for (const ds of dSpots) {
                const dg = ctx.createRadialGradient(ds.cx, ds.cy, 0.8, ds.cx, ds.cy, ds.rad);
                dg.addColorStop(0.00, `rgba(48, 64, 82, ${ds.alpha.toFixed(3)})`);
                dg.addColorStop(0.55, `rgba(52, 68, 86, ${(ds.alpha * 0.42).toFixed(3)})`);
                dg.addColorStop(1.00, 'rgba(52, 68, 86, 0)');
                ctx.fillStyle = dg;
                ctx.beginPath();
                ctx.arc(ds.cx, ds.cy, ds.rad, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        // 7B) 极淡边缘微雾（仅个别外角出现，克制通透）
        if (cfg.fog >= 0.05) {
            const fy = isNorth ? (yOut + 6.5) : (yOut - 6.5);
            const fx = pmx + (i % 2 === 0 ? 4.5 : -4.5);
            const fg = ctx.createRadialGradient(fx, fy, 1.0, fx, fy, 11.5);
            fg.addColorStop(0.00, `rgba(220, 238, 252, ${cfg.fog.toFixed(3)})`);
            fg.addColorStop(0.58, `rgba(208, 228, 246, ${(cfg.fog * 0.42).toFixed(3)})`);
            fg.addColorStop(1.00, 'rgba(208, 228, 246, 0)');
            ctx.fillStyle = fg;
            ctx.beginPath();
            ctx.arc(fx, fy, 11.5, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    // =====================================================================
    // Layer 8. 内外玻璃截面连续细亮线（复刻主控室 4E 层，冷白纯净一线光）
    // =====================================================================
    const inDir = isNorth ? -1 : 1; // 从内边向玻璃内部偏移方向
    const outDir = -inDir;          // 从外边向玻璃内部偏移方向

    // 内侧截面折射衬底 + 纤细连续一线光（位于裁切区内，延展至 xMin..xMax 以严密抵到斜边与圆弧）
    ctx.strokeStyle = 'rgba(232, 246, 255, 0.18)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(xMin - 2, yIn + inDir * 1.55);
    ctx.lineTo(xMax + 2, yIn + inDir * 1.55);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(248, 253, 255, 0.74)';
    ctx.lineWidth = 0.72;
    ctx.beginPath();
    ctx.moveTo(xMin - 2, yIn + inDir * 1.30);
    ctx.lineTo(xMax + 2, yIn + inDir * 1.30);
    ctx.stroke();

    // 外侧截面折射衬底 + 纤细连续一线光
    ctx.strokeStyle = 'rgba(230, 245, 255, 0.16)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(xMin - 2, yOut + outDir * 1.55);
    ctx.lineTo(xMax + 2, yOut + outDir * 1.55);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(245, 252, 255, 0.70)';
    ctx.lineWidth = 0.72;
    ctx.beginPath();
    ctx.moveTo(xMin - 2, yOut + outDir * 1.30);
    ctx.lineTo(xMax + 2, yOut + outDir * 1.30);
    ctx.stroke();

    ctx.restore(); // end segment clip

    // =====================================================================
    // Layer 9. 细暗内外封边、端头收口压条与等距分格压条（无红绿占位描边）
    // =====================================================================
    // 1) 内部等距垂直分格压条（裁切于玻璃段轮廓内，停机坪斜边处自动精准截齐不越界）
    ctx.save();
    tracePath();
    ctx.clip();
    for (const mx of mullionXs) {
        strokeSlimMullionLine(ctx, mx, yIn, mx, yOut, false);
    }
    ctx.restore();

    // 2) 内外水平封边压条
    strokeSlimMullionLine(ctx, inLineX0, yIn, inLineX1, yIn, false);
    strokeSlimMullionLine(ctx, outLineX0, yOut, outLineX1, yOut, false);

    // 3) 西端收口压条（停机坪斜边或中门东侧门框收口）
    strokeSlimMullionLine(ctx, westEdge.x0, westEdge.y0, westEdge.x1, westEdge.y1, true);

    // 4) 东端收口压条（中门西侧或入口门西沿垂直门框收口）
    if (eastEdge.type === 'arc') {
        strokeSlimMullionArc(ctx, eastEdge.cx, eastEdge.cy, eastEdge.r, eastEdge.a0, eastEdge.a1, eastEdge.anticlockwise);
    } else if (eastEdge.type === 'jamb_and_arc') {
        strokeSlimMullionArc(ctx, eastEdge.arc.cx, eastEdge.arc.cy, eastEdge.arc.r, eastEdge.arc.a0, eastEdge.arc.a1, eastEdge.arc.anticlockwise);
        strokeSlimMullionLine(ctx, eastEdge.jamb.x0, eastEdge.jamb.y0, eastEdge.jamb.x1, eastEdge.jamb.y1, true);
    } else {
        strokeSlimMullionLine(ctx, eastEdge.x0, eastEdge.y0, eastEdge.x1, eastEdge.y1, true);
    }
}

function drawCorridorGlassStatic(ctx) {
    const S = EAST_CORRIDOR_GLASS_SPEC;
    const g = computeCorridorGlassGeometry();

    // 4 段独立通道玻璃（全通道统一单段宽 38.33px，所有压条南北严格同 x 对齐）：
    //   - 西段：自中门西沿 x = 2368.0 向西等距步进 38.33px → 3 个完整 38.33px 矩形段 + 1 个停机坪斜边端块
    //   - 中门留空：x = 2368.0..2383.0（宽 15.0px），两端暗色垂直压条收口
    //   - 东段：完整矩形 x = 2383.0..2498.0（总长 115.0px），3 个完整 38.33px 矩形段，东端 x = 2498.0 垂直压条收口
    //   - 主控室入口留空：x = 2498.0..2514.0（宽 16.0px），与入口门占位严格对齐

    // 1. 北西段（停机坪东北斜边 → 中门西沿 x=2368.0，3 整段 × 38.33px + 斜边端块）
    drawCorridorGlassSegment(ctx, {
        isNorth: true,
        yIn: S.corYTop,
        yOut: S.glassTopYOut,
        xMin: g.nWestOutX,
        xMax: g.midDoorX,
        inLineX0: g.nWestInX,
        inLineX1: g.midDoorX,
        outLineX0: g.nWestOutX,
        outLineX1: g.midDoorX,
        mullionXs: g.westMullionXs,
        paneConfigs: [
            { refl: 0.72, focal: false, spot: 0.00, shift: -1.8, dust: 0.07, fog: 0.05 },
            { refl: 1.05, focal: true,  spot: 0.72, shift: -3.2, dust: 0.08, fog: 0.05 },
            { refl: 0.56, focal: false, spot: 0.00, shift:  0.8, dust: 0.05, fog: 0.00 },
            { refl: 0.94, focal: true,  spot: 0.48, shift:  3.4, dust: 0.07, fog: 0.06 },
        ],
        westEdge: { x0: g.nWestOutX, y0: S.glassTopYOut, x1: g.nWestInX, y1: S.corYTop },
        eastEdge: { type: 'line', x0: g.midDoorX, y0: S.glassTopYOut, x1: g.midDoorX, y1: S.corYTop },
        tracePath: () => {
            ctx.beginPath();
            ctx.moveTo(g.nWestOutX, S.glassTopYOut);
            ctx.lineTo(g.midDoorX, S.glassTopYOut);
            ctx.lineTo(g.midDoorX, S.corYTop);
            ctx.lineTo(g.nWestInX, S.corYTop);
            ctx.closePath();
        },
    });

    // 2. 北东段（中门东沿 x=2383.0 → 入口门西沿 x=2498.0，完整矩形 115.0px，3 等分 × 38.33px）
    drawCorridorGlassSegment(ctx, {
        isNorth: true,
        yIn: S.corYTop,
        yOut: S.glassTopYOut,
        xMin: g.midDoorEnd,
        xMax: g.entryDoorX,
        inLineX0: g.midDoorEnd,
        inLineX1: g.entryDoorX,
        outLineX0: g.midDoorEnd,
        outLineX1: g.entryDoorX,
        mullionXs: g.eastMullionXs,
        paneConfigs: [
            { refl: 0.64, focal: false, spot: 0.00, shift: -2.4, dust: 0.06, fog: 0.00 },
            { refl: 1.12, focal: true,  spot: 0.78, shift:  1.6, dust: 0.08, fog: 0.06 },
            { refl: 0.76, focal: false, spot: 0.34, shift: -1.0, dust: 0.06, fog: 0.05 },
        ],
        westEdge: { x0: g.midDoorEnd, y0: S.glassTopYOut, x1: g.midDoorEnd, y1: S.corYTop },
        eastEdge: { type: 'line', x0: g.entryDoorX, y0: S.glassTopYOut, x1: g.entryDoorX, y1: S.corYTop },
        tracePath: () => {
            ctx.beginPath();
            ctx.moveTo(g.midDoorEnd, S.glassTopYOut);
            ctx.lineTo(g.entryDoorX, S.glassTopYOut);
            ctx.lineTo(g.entryDoorX, S.corYTop);
            ctx.lineTo(g.midDoorEnd, S.corYTop);
            ctx.closePath();
        },
    });

    // 3. 南西段（停机坪东南斜边 → 中门西沿 x=2368.0，与北西段严格同 x 对齐）
    drawCorridorGlassSegment(ctx, {
        isNorth: false,
        yIn: S.corYBot,
        yOut: S.glassBotYOut,
        xMin: g.sWestOutX,
        xMax: g.midDoorX,
        inLineX0: g.sWestInX,
        inLineX1: g.midDoorX,
        outLineX0: g.sWestOutX,
        outLineX1: g.midDoorX,
        mullionXs: g.westMullionXs,
        paneConfigs: [
            { refl: 0.68, focal: false, spot: 0.24, shift:  1.4, dust: 0.08, fog: 0.05 },
            { refl: 0.74, focal: false, spot: 0.34, shift:  2.6, dust: 0.09, fog: 0.06 },
            { refl: 1.02, focal: true,  spot: 0.64, shift: -1.6, dust: 0.06, fog: 0.00 },
            { refl: 0.54, focal: false, spot: 0.00, shift:  2.2, dust: 0.08, fog: 0.05 },
        ],
        westEdge: { x0: g.sWestInX, y0: S.corYBot, x1: g.sWestOutX, y1: S.glassBotYOut },
        eastEdge: { type: 'line', x0: g.midDoorX, y0: S.corYBot, x1: g.midDoorX, y1: S.glassBotYOut },
        tracePath: () => {
            ctx.beginPath();
            ctx.moveTo(g.sWestInX, S.corYBot);
            ctx.lineTo(g.midDoorX, S.corYBot);
            ctx.lineTo(g.midDoorX, S.glassBotYOut);
            ctx.lineTo(g.sWestOutX, S.glassBotYOut);
            ctx.closePath();
        },
    });

    // 4. 南东段（中门东沿 x=2383.0 → 入口门西沿 x=2498.0，完整矩形 115.0px，与北东段严格同 x 对齐）
    drawCorridorGlassSegment(ctx, {
        isNorth: false,
        yIn: S.corYBot,
        yOut: S.glassBotYOut,
        xMin: g.midDoorEnd,
        xMax: g.entryDoorX,
        inLineX0: g.midDoorEnd,
        inLineX1: g.entryDoorX,
        outLineX0: g.midDoorEnd,
        outLineX1: g.entryDoorX,
        mullionXs: g.eastMullionXs,
        paneConfigs: [
            { refl: 0.92, focal: true,  spot: 0.52, shift: -2.2, dust: 0.07, fog: 0.05 },
            { refl: 0.68, focal: false, spot: 0.32, shift:  1.4, dust: 0.08, fog: 0.06 },
            { refl: 0.98, focal: true,  spot: 0.58, shift: -1.2, dust: 0.06, fog: 0.00 },
        ],
        westEdge: { x0: g.midDoorEnd, y0: S.corYBot, x1: g.midDoorEnd, y1: S.glassBotYOut },
        eastEdge: { type: 'line', x0: g.entryDoorX, y0: S.corYBot, x1: g.entryDoorX, y1: S.glassBotYOut },
        tracePath: () => {
            ctx.beginPath();
            ctx.moveTo(g.midDoorEnd, S.corYBot);
            ctx.lineTo(g.entryDoorX, S.corYBot);
            ctx.lineTo(g.entryDoorX, S.glassBotYOut);
            ctx.lineTo(g.midDoorEnd, S.glassBotYOut);
            ctx.closePath();
        },
    });
}

export function getEastCorridorGlassProp() {
    // 包围盒覆盖 x = 2198..2524 (326px), y = 1102..1254 (152px)
    const bx = 2198;
    const by = 1102;
    const bw = 326;
    const bh = 152;
    const cacheKey = '__l8EastCorridorBlueSilverGlass_v4';

    return {
        type: 'east_corridor_glass',
        cx: bx + bw * 0.5,
        cy: by + bh * 0.5,
        x: bx,
        y: by,
        w: bw,
        h: bh,
        label: 'EAST CORRIDOR BLUE-SILVER OBSERVATION GLASS',
        displayName: 'CORRIDOR OBSERVATION GLASS',
        noCollision: true,
        hideLabel: true,
        draw: (ctx) => {
            if (!window[cacheKey]) {
                const SS = 2;
                const hi = document.createElement('canvas');
                hi.width = bw * SS;
                hi.height = bh * SS;
                const hctx = hi.getContext('2d');
                hctx.save();
                hctx.scale(SS, SS);
                hctx.translate(-bx, -by);
                drawCorridorGlassStatic(hctx);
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
        },
    };
}
