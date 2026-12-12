// engine-draw-props.js — 道具绘制（从 engine.js 拆出，2026-12-12）
// 共享状态（ctx/width/height/levelManager/props/isObjectRevealed）仍由 engine.js 持有，
// 这里通过 import  live binding 读取，engine.js 改值后这里自动看到最新值。
import { ctx, width, height, levelManager, props, isObjectRevealed } from './engine.js';
function drawPropTagLabel(p) {
    if (p.hideLabel) return;
    const text = p.displayName !== undefined ? p.displayName : p.label;
    if (!text) return;

    ctx.save();

    ctx.font = 'bold 7.5px monospace';
    // 2026-11-29 第三轮优化：标签宽度缓存（字体固定，文本作键；语言切换文本变即自动重测）
    const txtW = (p._labelW && p._labelW.t === text) ? p._labelW.w : (p._labelW = { t: text, w: ctx.measureText(text).width }).w;
    let tagX = p.labelX !== undefined ? p.labelX : (p.x + (p.w - txtW) / 2);
    let tagY = p.labelY !== undefined ? p.labelY : (p.y - 5);
    
    if (p.tagPosition === 'bottom') {
        tagY = p.y + p.h + 8;
    } else if (p.tagPosition === 'top') {
        tagY = p.y - 5;
    } else if (p.tagPosition === 'inside') {
        tagY = p.y + p.h / 2 + 3;
    } else if (p.tagPosition === 'right') {
        tagX = p.x + p.w + 6;
        tagY = p.y + p.h / 2 + 3;
    } else if (p.tagPosition === 'left') {
        tagX = p.x - txtW - 6;
        tagY = p.y + p.h / 2 + 3;
    } else if (p.labelY === undefined && p.y < 85 && p.tagPosition !== 'top') {
        tagY = p.y + p.h + 8;
    }

    if (p.tagXOffset) tagX += p.tagXOffset;
    if (p.tagYOffset) tagY += p.tagYOffset;

    const levelId = (typeof levelManager !== 'undefined' && levelManager.getCurrentLevel) ? levelManager.getCurrentLevel().id : 'level1_airport';
    const limitWidth = levelId === 'level4_yacht' ? (window.level4MapWidth || 2400) : (levelId === 'level0_test' ? (window.level0MapWidth || 3200) : (levelId === 'level6_train' ? (window.level6MapWidth || 7200) : (levelId === 'level7_lab' ? (window.level7MapWidth || 3200) : width)));
    tagX = Math.max(4, Math.min(limitWidth - txtW - 6, tagX));

    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fillRect(tagX - 4, tagY - 7, txtW + 8, 10);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.4)';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(tagX - 4, tagY - 7, txtW + 8, 10);

    ctx.fillStyle = '#e2e8f0';
    ctx.textAlign = 'left';
    ctx.fillText(text, tagX, tagY);

    ctx.restore();
}

// 2026-11-29 第三轮优化：道具包围盒抽成共用函数并缓存一次（drawProps 与
// drawAllPropLabels 原各算一遍；道具几何静态，p.x/p.y/p.points/circle/w/h 运行时不改，缓存安全；
// 算不出包围盒的不缓存（_bbox 保持 null，下次重算，照画不漏画）
function getPropBBox(p) {
    if (p._bbox) return p._bbox;
    let _b = null;
    if (p.points && Array.isArray(p.points) && p.points.length) {
        let _minX = Infinity, _maxX = -Infinity, _minY = Infinity, _maxY = -Infinity;
        for (let _i = 0; _i < p.points.length; _i++) {
            const _pt = p.points[_i];
            if (typeof _pt.x !== 'number' || typeof _pt.y !== 'number') continue;
            if (_pt.x < _minX) _minX = _pt.x;
            if (_pt.x > _maxX) _maxX = _pt.x;
            if (_pt.y < _minY) _minY = _pt.y;
            if (_pt.y > _maxY) _maxY = _pt.y;
        }
        if (_minX !== Infinity) _b = { minX: _minX, maxX: _maxX, minY: _minY, maxY: _maxY };
    } else if (p.circle && typeof p.circle.cx === 'number') {
        const _r = p.circle.radius || 0;
        _b = { minX: p.circle.cx - _r, maxX: p.circle.cx + _r, minY: p.circle.cy - _r, maxY: p.circle.cy + _r };
    } else if (typeof p.cx === 'number' && typeof p.cy === 'number') {
        const _hw = (typeof p.w === 'number' ? p.w : 50) / 2, _hh = (typeof p.h === 'number' ? p.h : 50) / 2;
        _b = { minX: p.cx - _hw, maxX: p.cx + _hw, minY: p.cy - _hh, maxY: p.cy + _hh };
    } else if (typeof p.x === 'number' && typeof p.y === 'number') {
        _b = { minX: p.x, maxX: p.x + (p.w || 50), minY: p.y, maxY: p.y + (p.h || 50) };
    }
    if (_b) p._bbox = _b;
    return _b;
}

function drawAllPropLabels() {
    props.forEach(p => {
        if (typeof isObjectRevealed === 'function' && !isObjectRevealed(p.x, p.y, p.w || 1, p.h || 1)) {
            return;
        }
        // 2026-11-21：视口剔除修好——之前只按 X 轴、且只认 p.x/p.w；cx/cy + points 的道具（如 L8 试验台/培养舱）p.x 是 undefined，
        // NaN 比较恒为 false，等于没剔除，全图每帧都画。现在按包围盒（points / circle / cx-cy / x-y）做 X+Y 剔除，留 400px 余量
        // （盖住辉光/标签等画出包围盒的部分）；算不出包围盒的照画，不漏画。
        const camX = window.cameraX || 0;
        const camY = window.cameraY || 0;
        const _b = getPropBBox(p);
        if (_b && (_b.maxX < camX - 400 || _b.minX > camX + width + 400 || _b.maxY < camY - 400 || _b.minY > camY + height + 400)) {
            return;
        }
        drawPropTagLabel(p);
    });
}



// 生成讲台道具对象 (比角色略大，刚好能站上去，严格遵循关卡隔离)

function drawProps() {
    props.forEach(p => {
        if (typeof isObjectRevealed === 'function' && !isObjectRevealed(p.x, p.y, p.w || 1, p.h || 1)) {
            return;
        }
        // 2026-11-21：视口剔除修好——之前只按 X 轴、且只认 p.x/p.w；cx/cy + points 的道具（如 L8 试验台/培养舱）p.x 是 undefined，
        // NaN 比较恒为 false，等于没剔除，全图每帧都画。现在按包围盒（points / circle / cx-cy / x-y）做 X+Y 剔除，留 400px 余量
        // （盖住辉光/标签等画出包围盒的部分）；算不出包围盒的照画，不漏画。
        const camX = window.cameraX || 0;
        const camY = window.cameraY || 0;
        const _b = getPropBBox(p);
        if (_b && (_b.maxX < camX - 400 || _b.minX > camX + width + 400 || _b.maxY < camY - 400 || _b.minY > camY + height + 400)) {
            return;
        }
        ctx.save();
        if (typeof p.draw === 'function') {
            p.draw(ctx);
            ctx.restore();
            return;
        }
        const lbl = (p.label || '').toUpperCase();

        const currentLevelId = (typeof levelManager !== 'undefined' && levelManager.getCurrentLevel) ? levelManager.getCurrentLevel().id : 'level1_airport';
        const isHotelLevel = (currentLevelId === 'level5_hotel');
        const isTrainLevel = ((currentLevelId === 'level0_test' || currentLevelId === 'level6_train'));
        const isYachtLevel = (currentLevelId === 'level4_yacht');
        const isSubwayLevel = (currentLevelId === 'level2_subway');
        const isBankLevel = (currentLevelId === 'level3_bank');
        const isAirportLevel = (currentLevelId === 'level1_airport');

        if (p.type === 'auto_glass_door' || p.type === 'glass_sliding_door' || (lbl.includes('GLASS') && lbl.includes('DOOR')) || lbl.includes('AUTO GATE') || p.type === 'subway_gate') {
            // High-Fidelity Automatic Double-Leaf Sliding Glass Door / Platform Screen Gate
            ctx.save();
            const openProg = p.openProgress !== undefined ? p.openProgress : 0;
            const isOpening = openProg > 0.05;
            const isHorizontal = p.w >= p.h;

            if (isHorizontal) {
                // === 水平感应自动双开玻璃屏蔽门 / 站台闸门 (Horizontal Automatic Double Sliding Glass Gate) ===
                // 1. 结构阴影
                ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
                ctx.fillRect(p.x + 2, p.y + 2, p.w, p.h);

                // 2. 左右两侧机械立柱收纳机箱 (Side Jamb Housing Posts)
                const postW = 8;
                ctx.fillStyle = '#0f172a';
                ctx.fillRect(p.x, p.y, postW, p.h);
                ctx.fillRect(p.x + p.w - postW, p.y, postW, p.h);
                ctx.strokeStyle = '#38bdf8';
                ctx.lineWidth = 1;
                ctx.strokeRect(p.x, p.y, postW, p.h);
                ctx.strokeRect(p.x + p.w - postW, p.y, postW, p.h);

                // 上下双道导轨基座 (Top & Bottom Track Guide Rails)
                ctx.fillStyle = '#1e293b';
                ctx.fillRect(p.x + postW, p.y, p.w - postW * 2, 2);
                ctx.fillRect(p.x + postW, p.y + p.h - 2, p.w - postW * 2, 2);
                ctx.fillStyle = '#475569';
                ctx.fillRect(p.x + postW, p.y + 0.5, p.w - postW * 2, 1);
                ctx.fillRect(p.x + postW, p.y + p.h - 1.5, p.w - postW * 2, 1);

                // 3. 中央微波红外运动感应器 (Center Motion Sensor)
                const sensorX = p.x + p.w / 2;
                const sensorY = p.y + p.h / 2;

                // 感应器透镜指示灯 (待机明青色 / 感应开启亮绿色)
                ctx.fillStyle = isOpening ? '#22c55e' : '#06b6d4';
                ctx.shadowColor = isOpening ? '#22c55e' : '#06b6d4';
                ctx.shadowBlur = 4;
                ctx.beginPath();
                ctx.arc(sensorX, sensorY, 2.5, 0, Math.PI * 2);
                ctx.fill();
                ctx.shadowBlur = 0;

                // 地面感应微光扫描区域
                if (isOpening) {
                    const scanGrad = ctx.createRadialGradient(sensorX, sensorY, 2, sensorX, sensorY, 36);
                    scanGrad.addColorStop(0, 'rgba(34, 197, 94, 0.32)');
                    scanGrad.addColorStop(1, 'rgba(34, 197, 94, 0)');
                    ctx.fillStyle = scanGrad;
                    ctx.beginPath();
                    ctx.arc(sensorX, sensorY, 36, 0, Math.PI * 2);
                    ctx.fill();
                }

                // 4. 左右双向水平滑动钢化玻璃门扇 (Dual Sliding Glass Leaves)
                const trackXLeft = p.x + postW;
                const trackXRight = p.x + p.w - postW;
                const totalW = trackXRight - trackXLeft;
                const halfW = totalW / 2;

                const maxRetract = halfW - 2;
                const slideOffset = maxRetract * openProg;

                // 左门扇向左缩进
                const leftLeafX = trackXLeft - slideOffset;
                const leftLeafW = halfW;

                // 右门扇向右缩进
                const rightLeafX = trackXLeft + halfW + slideOffset;
                const rightLeafW = halfW;

                const glassY = p.y + 1;
                const glassH = p.h - 2;

                const drawHorizontalLeaf = (gx, gw, isLeftPanel) => {
                    if (gw <= 1) return;

                    // 高透青色安全玻璃
                    ctx.fillStyle = 'rgba(6, 182, 212, 0.28)';
                    ctx.fillRect(gx, glassY, gw, glassH);

                    // 不锈钢包边
                    ctx.strokeStyle = '#cbd5e1';
                    ctx.lineWidth = 1;
                    ctx.strokeRect(gx, glassY, gw, glassH);

                    // 安全警示磨砂竖条纹 (Frosted Manifestation Stripe)
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
                    ctx.lineWidth = 0.8;
                    const frostX = gx + gw / 2;
                    ctx.beginPath();
                    ctx.moveTo(frostX - 4, glassY + 1); ctx.lineTo(frostX - 4, glassY + glassH - 1);
                    ctx.moveTo(frostX + 4, glassY + 1); ctx.lineTo(frostX + 4, glassY + glassH - 1);
                    ctx.stroke();

                    // 中缝醒目黄色防夹警示胶条 (Safety Edge)
                    ctx.fillStyle = '#f59e0b';
                    const seamX = isLeftPanel ? (gx + gw - 2) : gx;
                    ctx.fillRect(seamX, glassY, 2, glassH);

                    // 斜向防反光镜面高光
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
                    ctx.beginPath();
                    ctx.moveTo(gx, glassY);
                    ctx.lineTo(gx + gw * 0.4, glassY);
                    ctx.lineTo(gx + gw * 0.2, glassY + glassH);
                    ctx.lineTo(gx, glassY + glassH);
                    ctx.closePath();
                    ctx.fill();
                };

                ctx.save();
                ctx.beginPath();
                ctx.rect(p.x - 10, p.y - 4, p.w + 20, p.h + 8);
                ctx.clip();

                drawHorizontalLeaf(leftLeafX, leftLeafW, true);
                drawHorizontalLeaf(rightLeafX, rightLeafW, false);

                ctx.restore();

                // 闭合时中央缓冲密封胶条
                if (openProg < 0.1) {
                    ctx.fillStyle = '#0f172a';
                    ctx.fillRect(trackXLeft + halfW - 1, glassY, 2, glassH);
                }

                // 左右机箱立柱警示光带
                ctx.strokeStyle = isOpening ? '#22c55e' : '#38bdf8';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + postW, p.y);
                ctx.moveTo(p.x + p.w - postW, p.y); ctx.lineTo(p.x + p.w, p.y);
                ctx.moveTo(p.x, p.y + p.h); ctx.lineTo(p.x + postW, p.y + p.h);
                ctx.moveTo(p.x + p.w - postW, p.y + p.h); ctx.lineTo(p.x + p.w, p.y + p.h);
                ctx.stroke();

            } else {
                // === 垂直感应自动双开玻璃门 (Vertical Automatic Double Sliding Glass Door) ===
                // 1. Structural Drop Shadow
                ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
                ctx.fillRect(p.x + 2, p.y + 2, p.w, p.h);

                // 2. Heavy Titanium Steel Outer Frame (Side Posts)
                ctx.fillStyle = '#1e293b'; // Slate dark steel
                ctx.fillRect(p.x, p.y, p.w, p.h);
                ctx.strokeStyle = '#475569';
                ctx.lineWidth = 1.2;
                ctx.strokeRect(p.x, p.y, p.w, p.h);

                // Top Header Box (Motor housing & optical sensor mount)
                ctx.fillStyle = '#0f172a';
                ctx.fillRect(p.x - 2, p.y, p.w + 4, 8);
                ctx.strokeStyle = '#38bdf8';
                ctx.lineWidth = 1;
                ctx.strokeRect(p.x - 2, p.y, p.w + 4, 8);

                // Bottom Floor Guide Rail Track
                ctx.fillStyle = '#0f172a';
                ctx.fillRect(p.x - 2, p.y + p.h - 8, p.w + 4, 8);
                ctx.strokeStyle = '#38bdf8';
                ctx.lineWidth = 1;
                ctx.strokeRect(p.x - 2, p.y + p.h - 8, p.w + 4, 8);

                // 3. Overhead Infrared Optical Motion Sensor
                const sensorX = p.x + p.w / 2;
                const sensorY = p.y + 4;

                // Sensor Lens Indicator LED (Cyan standby, Green opening)
                ctx.fillStyle = isOpening ? '#22c55e' : '#06b6d4';
                ctx.beginPath();
                ctx.arc(sensorX, sensorY, 2.5, 0, Math.PI * 2);
                ctx.fill();

                // Sensor Laser Scan Cone on floor when triggered
                if (isOpening) {
                    const scanGrad = ctx.createRadialGradient(sensorX, sensorY, 2, sensorX, p.y + p.h / 2, 36);
                    scanGrad.addColorStop(0, 'rgba(34, 197, 94, 0.35)');
                    scanGrad.addColorStop(1, 'rgba(34, 197, 94, 0)');
                    ctx.fillStyle = scanGrad;
                    ctx.beginPath();
                    ctx.arc(sensorX, sensorY, 36, 0, Math.PI * 2);
                    ctx.fill();
                }

                // 4. Dual Sliding Tempered Glass Panels (Retracting Top & Bottom)
                const trackYTop = p.y + 6;
                const trackYBot = p.y + p.h - 6;
                const totalH = trackYBot - trackYTop; // ~78px
                const halfH = totalH / 2;             // ~39px

                // Maximum slide retraction distance into housing frames
                const maxRetract = halfH - 4;
                const slideOffset = maxRetract * openProg;

                // Top Panel: Retracts UPWARDS into top header housing
                const topLeafY = trackYTop - slideOffset;
                const topLeafH = halfH;

                // Bottom Panel: Retracts DOWNWARDS into bottom floor guide
                const botLeafY = trackYTop + halfH + slideOffset;
                const botLeafH = halfH;

                const glassX = p.x + 2;
                const glassW = p.w - 4;

                // Helper to render 1 glass leaf panel
                const drawGlassLeaf = (gy, gh, isTopPanel) => {
                    if (gh <= 1) return;

                    // Translucent Cyan Tinted Safety Glass Body
                    ctx.fillStyle = 'rgba(6, 182, 212, 0.28)';
                    ctx.fillRect(glassX, gy, glassW, gh);

                    // Polished Stainless Steel Edging Bezel
                    ctx.strokeStyle = '#cbd5e1';
                    ctx.lineWidth = 1;
                    ctx.strokeRect(glassX, gy, glassW, gh);

                    // Etched Frosted Safety Manifestation Lines
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
                    ctx.lineWidth = 0.8;
                    const frostY = gy + gh / 2;
                    ctx.beginPath();
                    ctx.moveTo(glassX + 1, frostY - 4);
                    ctx.lineTo(glassX + glassW - 1, frostY - 4);
                    ctx.moveTo(glassX + 1, frostY + 4);
                    ctx.lineTo(glassX + glassW - 1, frostY + 4);
                    ctx.stroke();

                    // VIP Gold Crest Strip at center meeting seam
                    ctx.fillStyle = '#f59e0b';
                    const seamY = isTopPanel ? (gy + gh - 2) : gy;
                    ctx.fillRect(glassX + 1, seamY, glassW - 2, 2);

                    // Diagonal Specular Reflection Highlight
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
                    ctx.beginPath();
                    ctx.moveTo(glassX, gy);
                    ctx.lineTo(glassX + glassW, gy + gh * 0.4);
                    ctx.lineTo(glassX + glassW, gy + gh * 0.6);
                    ctx.lineTo(glassX, gy + gh * 0.2);
                    ctx.closePath();
                    ctx.fill();
                };

                // Clip within outer frame bounds so panels slide into housings neatly
                ctx.save();
                ctx.beginPath();
                ctx.rect(p.x - 4, p.y - 10, p.w + 8, p.h + 20);
                ctx.clip();

                // Render Top & Bottom Sliding Glass Leaves
                drawGlassLeaf(topLeafY, topLeafH, true);
                drawGlassLeaf(botLeafY, botLeafH, false);

                ctx.restore();

                // Center Seam Rubber Buffer Strip (visible when closed)
                if (openProg < 0.1) {
                    ctx.fillStyle = '#0f172a';
                    ctx.fillRect(glassX + 1, trackYTop + halfH - 1, glassW - 2, 2);
                }

                // Vertical Frame Jamb Soft Illumination LED Strips
                ctx.strokeStyle = isOpening ? '#22c55e' : '#38bdf8';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(p.x + 1, p.y + 8); ctx.lineTo(p.x + 1, p.y + p.h - 8);
                ctx.moveTo(p.x + p.w - 1, p.y + 8); ctx.lineTo(p.x + p.w - 1, p.y + p.h - 8);
                ctx.stroke();
            }

            ctx.restore();
            drawPropTagLabel(p);

        } else if (p.type === 'heavy_auto_door' || lbl.includes('HEAVY AUTO DOOR') || lbl.includes('HEAVY DOOR') || lbl.includes('厚重自动门') || lbl.includes('ARMORED DOOR')) {
            // Heavy Armored Automatic Blast Sliding Door
            ctx.save();
            const openProg = p.openProgress !== undefined ? p.openProgress : 0;
            const isOpening = openProg > 0.05;

            // Support rotation for doors on slanted walls
            const doorCx = p.cx !== undefined ? p.cx : (p.x + p.w / 2);
            const doorCy = p.cy !== undefined ? p.cy : (p.y + p.h / 2);
            if (p.angle) {
                ctx.translate(doorCx, doorCy);
                ctx.rotate(p.angle);
                ctx.translate(-doorCx, -doorCy);
            }

            const isEmeraldTheme = (currentLevelId === 'level7_test' || currentLevelId === 'level7_lab');
            const frameSteel = isEmeraldTheme ? '#051914' : '#0f172a';
            const frameStroke = isEmeraldTheme ? '#10b981' : '#38bdf8';
            const cylinderColor = isEmeraldTheme ? '#064e3b' : '#1e293b';
            const leafSteel = isEmeraldTheme ? '#06201b' : '#334155';
            const leafBezel = isEmeraldTheme ? '#34d399' : '#94a3b8';
            const leafBrace = isEmeraldTheme ? '#02120e' : '#1e293b';
            const glassColor = isEmeraldTheme ? 'rgba(16, 185, 129, 0.8)' : 'rgba(56, 189, 248, 0.7)';
            const glassBorder = isEmeraldTheme ? '#10b981' : '#0284c7';

            const isNarrow = isEmeraldTheme || (p.w <= 16);
            const pad = isNarrow ? 1 : 3;
            const jambW = isNarrow ? 2 : 4;
            const barH = isNarrow ? 7 : 10;

            // 1. Heavy Drop Shadow
            ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
            ctx.fillRect(p.x + 1, p.y + 1, p.w, p.h);

            // 2. Heavy Armored Frame Base - Left and Right side jamb posts only (center passage is open!)
            ctx.fillStyle = frameSteel;
            ctx.fillRect(p.x - pad, p.y, jambW, p.h);
            ctx.fillRect(p.x + p.w + pad - jambW, p.y, jambW, p.h);
            ctx.strokeStyle = frameStroke;
            ctx.lineWidth = isNarrow ? 1 : 1.4;
            ctx.strokeRect(p.x - pad, p.y, jambW, p.h);
            ctx.strokeRect(p.x + p.w + pad - jambW, p.y, jambW, p.h);

            // Hazard Stripes on Side Pillars (Black & Yellow diagonal safety warnings)
            const stripeStep = 6;
            ctx.save();
            ctx.beginPath();
            ctx.rect(p.x - pad, p.y, jambW, p.h);
            ctx.rect(p.x + p.w + pad - jambW, p.y, jambW, p.h);
            ctx.clip();
            ctx.fillStyle = '#f59e0b'; // Hazard Yellow
            for (let sy = p.y - 10; sy < p.y + p.h + 10; sy += stripeStep * 2) {
                ctx.beginPath();
                ctx.moveTo(p.x - pad - 2, sy);
                ctx.lineTo(p.x + p.w + pad + 2, sy + 8);
                ctx.lineTo(p.x + p.w + pad + 2, sy + 12);
                ctx.lineTo(p.x - pad - 2, sy + 4);
                ctx.closePath();
                ctx.fill();
            }
            ctx.restore();

            // Heavy Top Pneumatic Cylinder Housing
            ctx.fillStyle = cylinderColor;
            ctx.fillRect(p.x - pad, p.y, p.w + pad * 2, barH);
            ctx.strokeStyle = isEmeraldTheme ? '#10b981' : '#f59e0b';
            ctx.lineWidth = 1.1;
            ctx.strokeRect(p.x - pad, p.y, p.w + pad * 2, barH);

            // Hydraulic pressure gauge / status LED
            ctx.fillStyle = isOpening ? (isEmeraldTheme ? '#10b981' : '#22c55e') : '#ef4444'; // Red locked, Green opening
            ctx.beginPath();
            ctx.arc(p.x + p.w / 2, p.y + barH / 2, isNarrow ? 2 : 3, 0, Math.PI * 2);
            ctx.fill();

            // Heavy Bottom Reinforced Threshold Rail
            ctx.fillStyle = cylinderColor;
            ctx.fillRect(p.x - pad, p.y + p.h - barH, p.w + pad * 2, barH);
            ctx.strokeStyle = isEmeraldTheme ? '#34d399' : '#64748b';
            ctx.lineWidth = 1.1;
            ctx.strokeRect(p.x - pad, p.y + p.h - barH, p.w + pad * 2, barH);

            // 3. Sliding Blast Door Panels (Top & Bottom heavy armored steel leaves)
            const trackYTop = p.y + barH;
            const trackYBot = p.y + p.h - barH;
            const totalH = trackYBot - trackYTop;
            const halfH = totalH / 2;

            const maxRetract = halfH + 2;
            const slideOffset = maxRetract * openProg;

            const topLeafY = trackYTop - slideOffset;
            const botLeafY = trackYTop + halfH + slideOffset;

            const doorX = isNarrow ? (p.x + 0.5) : (p.x + 1);
            const doorW = isNarrow ? (p.w - 1) : (p.w - 2);

            // Clip sliding leaves within the frame and wall pockets
            ctx.save();
            ctx.beginPath();
            ctx.rect(p.x - pad - 1, p.y - 45, p.w + pad * 2 + 2, p.h + 90);
            ctx.clip();

            const drawArmoredLeaf = (gy, gh, isTopPanel) => {
                if (gh <= 1) return;

                // Gunmetal Steel Armor Plate
                ctx.fillStyle = leafSteel;
                ctx.fillRect(doorX, gy, doorW, gh);

                // Steel Plate Outer Bezel
                ctx.strokeStyle = leafBezel;
                ctx.lineWidth = isNarrow ? 1 : 1.2;
                ctx.strokeRect(doorX, gy, doorW, gh);

                // Reinforced Armor Cross Bracing / Ribs
                ctx.strokeStyle = leafBrace;
                ctx.lineWidth = isNarrow ? 1 : 1.5;
                ctx.beginPath();
                ctx.moveTo(doorX + 1, gy + 3); ctx.lineTo(doorX + doorW - 1, gy + gh - 3);
                ctx.moveTo(doorX + doorW - 1, gy + 3); ctx.lineTo(doorX + 1, gy + gh - 3);
                ctx.stroke();

                // Narrow Armored Glass Slit (Tactical observation window)
                const slitY = gy + gh / 2 - (isNarrow ? 1.5 : 2);
                const slitH = isNarrow ? 3 : 4;
                ctx.fillStyle = glassColor;
                ctx.fillRect(doorX + 1, slitY, doorW - 2, slitH);
                ctx.strokeStyle = glassBorder;
                ctx.lineWidth = 0.8;
                ctx.strokeRect(doorX + 1, slitY, doorW - 2, slitH);

                // Heavy Interlocking Steel Lock Teeth at center seam
                ctx.fillStyle = '#f59e0b';
                const seamY = isTopPanel ? (gy + gh - 2.5) : gy;
                ctx.fillRect(doorX, seamY, doorW, 2.5);
            };

            drawArmoredLeaf(topLeafY, halfH, true);
            drawArmoredLeaf(botLeafY, halfH, false);

            ctx.restore();

            // Center Red Glowing Laser Seam when fully closed
            if (openProg < 0.08) {
                ctx.strokeStyle = '#ef4444';
                ctx.lineWidth = 1.5;
                ctx.shadowColor = '#ef4444';
                ctx.shadowBlur = 4;
                ctx.beginPath();
                ctx.moveTo(doorX - 2, trackYTop + halfH);
                ctx.lineTo(doorX + doorW + 2, trackYTop + halfH);
                ctx.stroke();
                ctx.shadowBlur = 0;
            }

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isTrainLevel && (p.type === 'control_console' || lbl.includes('CONTROL CONSOLE') || lbl.includes('SCREEN CONSOLE') || lbl.includes('控制台'))) {
            // High-Tech Semi-Enclosed U-Shaped Operator Command Console Pod (环绕型多屏幕控制台)
            ctx.save();
            const isFacingDown = p.facing === 'down';

            // 1. Soft Ambient Cyan Light Emission Glow on Floor
            ctx.shadowColor = '#06b6d4';
            ctx.shadowBlur = 12;
            ctx.fillStyle = 'rgba(6, 182, 212, 0.15)';
            ctx.fillRect(p.x - 4, p.y - 4, p.w + 8, p.h + 8);
            ctx.shadowBlur = 0;

            // 2. Drop Shadow for 3D Elevation
            ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            // 3. U-Shaped Carbon-Fiber & Slate Titanium Hull Base (Recessed center pocket for operator seat)
            const cx = p.x + p.w / 2;
            const pocketW = 32;
            const pocketH = 22;
            const pocketX = cx - pocketW / 2;

            ctx.beginPath();
            if (isFacingDown) {
                ctx.moveTo(p.x, p.y);
                ctx.lineTo(p.x + p.w, p.y);
                ctx.lineTo(p.x + p.w, p.y + p.h);
                ctx.lineTo(pocketX + pocketW, p.y + p.h);
                ctx.lineTo(pocketX + pocketW, p.y + p.h - pocketH);
                ctx.lineTo(pocketX, p.y + p.h - pocketH);
                ctx.lineTo(pocketX, p.y + p.h);
                ctx.lineTo(p.x, p.y + p.h);
            } else {
                ctx.moveTo(p.x, p.y + p.h);
                ctx.lineTo(p.x + p.w, p.y + p.h);
                ctx.lineTo(p.x + p.w, p.y);
                ctx.lineTo(pocketX + pocketW, p.y);
                ctx.lineTo(pocketX + pocketW, p.y + pocketH);
                ctx.lineTo(pocketX, p.y + pocketH);
                ctx.lineTo(pocketX, p.y);
                ctx.lineTo(p.x, p.y);
            }
            ctx.closePath();

            const deskGrad = ctx.createLinearGradient(p.x, p.y, p.x + p.w, p.y + p.h);
            deskGrad.addColorStop(0, '#0f172a');
            deskGrad.addColorStop(0.5, '#1e293b');
            deskGrad.addColorStop(1, '#0f172a');
            ctx.fillStyle = deskGrad;
            ctx.fill();

            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 1.6;
            ctx.stroke();

            // Corner Metallic Brackets
            ctx.fillStyle = '#64748b';
            ctx.fillRect(p.x - 1, p.y - 1, 6, 4);
            ctx.fillRect(p.x + p.w - 5, p.y - 1, 6, 4);
            ctx.fillRect(p.x - 1, p.y + p.h - 3, 6, 4);
            ctx.fillRect(p.x + p.w - 5, p.y + p.h - 3, 6, 4);

            // 4. Wrapped 3-Monitor Curved Display Array
            const cenW = 36;
            const cenH = 11;
            const cenX = cx - cenW / 2;
            const cenY = isFacingDown ? (p.y + 4) : (p.y + p.h - cenH - 4);

            const sideW = 18;
            const sideH = 12;
            const leftX = p.x + 4;
            const leftY = isFacingDown ? (p.y + 6) : (p.y + p.h - sideH - 6);
            const rightX = p.x + p.w - sideW - 4;
            const rightY = leftY;

            const drawConsoleScreen = (sx, sy, sw, sh, colorTheme, screenType) => {
                ctx.fillStyle = '#020617';
                ctx.fillRect(sx - 1, sy - 1, sw + 2, sh + 2);
                ctx.strokeStyle = colorTheme;
                ctx.lineWidth = 1;
                ctx.strokeRect(sx - 1, sy - 1, sw + 2, sh + 2);

                const scrGrad = ctx.createLinearGradient(sx, sy, sx + sw, sy + sh);
                scrGrad.addColorStop(0, '#020617');
                scrGrad.addColorStop(0.6, colorTheme === '#38bdf8' ? '#0369a1' : (colorTheme === '#22c55e' ? '#15803d' : '#0f766e'));
                scrGrad.addColorStop(1, '#020617');
                ctx.fillStyle = scrGrad;
                ctx.fillRect(sx, sy, sw, sh);

                if (screenType === 'radar') {
                    // Tactical Radar Scope with concentric rings & blip
                    const rx = sx + sw / 2;
                    const ry = sy + sh / 2;
                    ctx.strokeStyle = 'rgba(34, 197, 94, 0.5)';
                    ctx.lineWidth = 0.8;
                    ctx.beginPath();
                    ctx.arc(rx, ry, 3, 0, Math.PI * 2);
                    ctx.arc(rx, ry, 5.5, 0, Math.PI * 2);
                    ctx.stroke();
                    ctx.strokeStyle = '#22c55e';
                    ctx.beginPath();
                    ctx.moveTo(rx, ry); ctx.lineTo(rx + 4, ry - 3);
                    ctx.stroke();
                    ctx.fillStyle = '#ef4444'; ctx.fillRect(rx + 2, ry - 3, 1.5, 1.5);
                    ctx.fillStyle = '#eab308'; ctx.fillRect(rx - 3, ry + 2, 1.5, 1.5);
                } else if (screenType === 'center') {
                    // Train Schematic + Telemetry Wave
                    ctx.strokeStyle = '#38bdf8';
                    ctx.lineWidth = 0.8;
                    ctx.strokeRect(sx + 2, sy + 2, sw - 4, 3);
                    // 6 car status blocks
                    for (let c = 0; c < 6; c++) {
                        ctx.fillStyle = c === 4 ? '#eab308' : '#22c55e';
                        ctx.fillRect(sx + 3 + c * 5, sy + 3, 4, 1.5);
                    }
                    // Telemetry sine line
                    ctx.strokeStyle = '#22d3ee';
                    ctx.beginPath();
                    let wx = sx + 2;
                    ctx.moveTo(wx, sy + sh - 3);
                    for (let i = 0; i < 7; i++) {
                        wx += 4;
                        ctx.lineTo(wx, sy + sh - 3 + (i % 2 === 0 ? -3 : 2));
                    }
                    ctx.stroke();
                } else if (screenType === 'telemetry') {
                    // Equalizer spectrum bars + status indicators
                    for (let b = 0; b < 5; b++) {
                        const bh = 3 + (b % 3) * 2;
                        ctx.fillStyle = b === 4 ? '#f59e0b' : '#2dd4bf';
                        ctx.fillRect(sx + 2 + b * 3, sy + sh - 2 - bh, 2, bh);
                    }
                    ctx.fillStyle = '#22c55e';
                    ctx.fillRect(sx + 2, sy + 2, sw - 4, 1.5);
                    ctx.fillRect(sx + 2, sy + 4.5, sw - 8, 1.5);
                }

                ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(sx + 2, sy + sh - 2); ctx.lineTo(sx + sw - 2, sy + 2);
                ctx.stroke();
            };

            drawConsoleScreen(leftX, leftY, sideW, sideH, '#22c55e', 'radar');
            drawConsoleScreen(cenX, cenY, cenW, cenH, '#38bdf8', 'center');
            drawConsoleScreen(rightX, rightY, sideW, sideH, '#2dd4bf', 'telemetry');

            // 5. Desktop Controls & Hardware
            const deskY = isFacingDown ? (p.y + p.h - 14) : (p.y + 6);

            ctx.fillStyle = '#475569';
            ctx.fillRect(p.x + 6, deskY, 8, 8);
            ctx.fillStyle = '#f59e0b';
            ctx.beginPath();
            ctx.arc(p.x + 10, deskY + 4, 2.5, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#475569';
            ctx.fillRect(p.x + p.w - 14, deskY, 8, 8);
            ctx.fillStyle = '#f59e0b';
            ctx.beginPath();
            ctx.arc(p.x + p.w - 10, deskY + 4, 2.5, 0, Math.PI * 2);
            ctx.fill();

            const kbX = cx - 18;
            const kbW = 36;
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(kbX, deskY + 1, kbW, 6);
            ctx.strokeStyle = '#64748b';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(kbX, deskY + 1, kbW, 6);

            ctx.fillStyle = '#38bdf8'; ctx.fillRect(kbX + 2, deskY + 2.5, 4, 3);
            ctx.fillStyle = '#22c55e'; ctx.fillRect(kbX + 8, deskY + 2.5, 4, 3);
            ctx.fillStyle = '#eab308'; ctx.fillRect(kbX + 14, deskY + 2.5, 4, 3);
            ctx.fillStyle = '#ef4444'; ctx.fillRect(kbX + 20, deskY + 2.5, 4, 3);

            ctx.fillStyle = '#06b6d4';
            ctx.beginPath();
            ctx.arc(kbX + 30, deskY + 4, 2.5, 0, Math.PI * 2);
            ctx.fill();

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isTrainLevel && (p.type === 'command_display' || lbl.includes('COMMAND MAIN DISPLAY') || lbl.includes('COMMAND SCREEN') || lbl.includes('大屏幕'))) {
            // High-Fidelity Ultra-Wide Tactical Command Display Screen Array
            ctx.save();

            // 1. Soft Floor Cyan Illumination Glow
            ctx.shadowColor = '#0284c7';
            ctx.shadowBlur = 15;
            ctx.fillStyle = 'rgba(2, 132, 199, 0.2)';
            ctx.fillRect(p.x - 6, p.y, p.w + 12, p.h + 20);
            ctx.shadowBlur = 0;

            // 2. Heavy Steel Wall Mounting Brackets
            ctx.fillStyle = '#334155';
            ctx.fillRect(p.x + 20, p.y - 2, 8, 4);
            ctx.fillRect(p.x + 70, p.y - 2, 8, 4);
            ctx.fillRect(p.x + 120, p.y - 2, 8, 4);
            ctx.fillRect(p.x + 170, p.y - 2, 8, 4);

            // 3. Drop Shadow
            ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            // 4. Heavy Titanium Bezel Frame
            ctx.fillStyle = '#020617';
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 1.8;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // Seamless Multi-Tile Bezels (3 Panels)
            const tileW = (p.w - 4) / 3;
            ctx.strokeStyle = '#1e293b';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(p.x + 2 + tileW, p.y); ctx.lineTo(p.x + 2 + tileW, p.y + p.h);
            ctx.moveTo(p.x + 2 + tileW * 2, p.y); ctx.lineTo(p.x + 2 + tileW * 2, p.y + p.h);
            ctx.stroke();

            // Active Display Face Gradient
            const screenGrad = ctx.createLinearGradient(p.x, p.y, p.x + p.w, p.y + p.h);
            screenGrad.addColorStop(0, '#0f172a');
            screenGrad.addColorStop(0.3, '#0369a1');
            screenGrad.addColorStop(0.7, '#0f172a');
            screenGrad.addColorStop(1, '#0284c7');
            ctx.fillStyle = screenGrad;
            ctx.fillRect(p.x + 2, p.y + 2, p.w - 4, p.h - 4);

            // Global Wireframe Grid
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
            ctx.lineWidth = 0.8;
            for (let gx = p.x + 12; gx < p.x + p.w - 10; gx += 16) {
                ctx.beginPath(); ctx.moveTo(gx, p.y + 2); ctx.lineTo(gx, p.y + p.h - 2); ctx.stroke();
            }
            ctx.beginPath(); ctx.moveTo(p.x + 2, p.y + p.h / 2); ctx.lineTo(p.x + p.w - 2, p.y + p.h / 2); ctx.stroke();

            // Panel 1 (Left Tile): Track Profile & System Status
            ctx.fillStyle = '#38bdf8';
            ctx.font = '8px monospace';
            ctx.fillText('ROUTE OK', p.x + 6, p.y + 10);
            ctx.fillStyle = '#22c55e';
            ctx.fillRect(p.x + 6, p.y + 12, 38, 3);

            // Elevation profile curve
            ctx.strokeStyle = '#22d3ee';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(p.x + 6, p.y + p.h - 4);
            ctx.lineTo(p.x + 25, p.y + p.h - 8);
            ctx.lineTo(p.x + 45, p.y + p.h - 5);
            ctx.lineTo(p.x + 60, p.y + p.h - 10);
            ctx.stroke();

            // Panel 2 (Center Tile): Whole Train 6-Car Power Grid Schematic
            const cT2 = p.x + tileW + 6;
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 1;
            ctx.strokeRect(cT2, p.y + 4, tileW - 12, 6);
            for (let c = 0; c < 6; c++) {
                ctx.fillStyle = c === 4 ? '#eab308' : '#22c55e';
                ctx.fillRect(cT2 + 2 + c * 8, p.y + 5.5, 6, 3);
            }
            ctx.fillStyle = '#38bdf8';
            ctx.font = '7px monospace';
            ctx.fillText('SYS: NOMINAL', cT2 + 4, p.y + 16);

            // Panel 3 (Right Tile): Security Matrix & Annunciators
            const rT3 = p.x + tileW * 2 + 6;
            for (let z = 0; z < 6; z++) {
                ctx.fillStyle = z === 5 ? '#f59e0b' : '#22c55e';
                ctx.fillRect(rT3 + (z % 3) * 10, p.y + 4 + Math.floor(z / 3) * 6, 8, 4);
            }
            ctx.fillStyle = '#22c55e';
            ctx.fillRect(rT3 + 36, p.y + 4, 18, 4);
            ctx.fillRect(rT3 + 36, p.y + 10, 14, 4);

            // Diagonal Specular Glare Lines
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(p.x + 30, p.y + p.h - 2); ctx.lineTo(p.x + 70, p.y + 2);
            ctx.moveTo(p.x + 120, p.y + p.h - 2); ctx.lineTo(p.x + 160, p.y + 2);
            ctx.stroke();

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isTrainLevel && (p.type === 'conference_table' || lbl.includes('CONFERENCE TABLE') || lbl.includes('MEETING TABLE') || lbl.includes('会议桌'))) {
            // High-Tech Executive Command Conference Table (长形指挥会议桌)
            ctx.save();
            // Drop Shadow
            ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            // Metallic Table Body with Rounded Chamfered Corners
            ctx.fillStyle = '#0f172a';
            ctx.beginPath();
            ctx.roundRect(p.x, p.y, p.w, p.h, 6);
            ctx.fill();
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 1.6;
            ctx.stroke();

            // Inner Dark Slate / Carbon Fiber Inlay
            ctx.fillStyle = '#1e293b';
            ctx.beginPath();
            ctx.roundRect(p.x + 4, p.y + 4, p.w - 8, p.h - 8, 4);
            ctx.fill();

            // Center Embedded Tactical Holographic Glass Ribbon / Screen Stripe
            const stripeGrad = ctx.createLinearGradient(p.x, p.y, p.x + p.w, p.y);
            stripeGrad.addColorStop(0, 'rgba(2, 132, 199, 0.4)');
            stripeGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.85)');
            stripeGrad.addColorStop(1, 'rgba(2, 132, 199, 0.4)');
            ctx.fillStyle = stripeGrad;
            ctx.fillRect(p.x + 12, p.y + p.h / 2 - 3, p.w - 24, 6);
            ctx.strokeStyle = '#22d3ee';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(p.x + 12, p.y + p.h / 2 - 3, p.w - 24, 6);

            // Integrated Microphone Stalks & Touch Terminal Nodes for Attendees
            const numNodes = 5;
            const nodeStep = (p.w - 30) / (numNodes - 1);
            for (let i = 0; i < numNodes; i++) {
                const nx = p.x + 15 + i * nodeStep;
                // North Side Node
                ctx.fillStyle = '#38bdf8';
                ctx.fillRect(nx - 2, p.y + 6, 4, 2);
                ctx.fillStyle = '#22c55e';
                ctx.fillRect(nx - 1, p.y + 9, 2, 2);

                // South Side Node
                ctx.fillStyle = '#38bdf8';
                ctx.fillRect(nx - 2, p.y + p.h - 8, 4, 2);
                ctx.fillStyle = '#22c55e';
                ctx.fillRect(nx - 1, p.y + p.h - 11, 2, 2);
            }

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isTrainLevel && (p.type === 'command_seat' || lbl.includes('COMMAND SEAT') || lbl.includes('COMMAND CHAIR') || lbl.includes('指挥座位'))) {
            // High-Tech Ergonomic Tactical Operator Chair
            ctx.save();
            ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
            ctx.fillRect(p.x + 2, p.y + 2, p.w, p.h);

            const cx = p.x + p.w / 2;
            const cy = p.y + p.h / 2;

            // 5-Star Metallic Base with Caster Wheels
            ctx.strokeStyle = '#64748b';
            ctx.lineWidth = 1.2;
            for (let a = 0; a < 5; a++) {
                const ang = (a * Math.PI * 2) / 5;
                ctx.beginPath();
                ctx.moveTo(cx, cy);
                ctx.lineTo(cx + Math.cos(ang) * (p.w * 0.4), cy + Math.sin(ang) * (p.h * 0.4));
                ctx.stroke();
                ctx.fillStyle = '#0f172a';
                ctx.fillRect(cx + Math.cos(ang) * (p.w * 0.4) - 1.5, cy + Math.sin(ang) * (p.h * 0.4) - 1.5, 3, 3);
            }

            // Ergonomic Dark Navy Leather Seat Cushion
            ctx.fillStyle = '#1e293b';
            ctx.beginPath();
            ctx.roundRect(p.x + 5, p.y + 5, p.w - 10, p.h - 10, 4);
            ctx.fill();
            ctx.strokeStyle = '#0284c7';
            ctx.lineWidth = 1.2;
            ctx.stroke();

            // Seat Stitched Cushion Grooves
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.4)';
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(p.x + 8, cy); ctx.lineTo(p.x + p.w - 8, cy);
            ctx.stroke();

            // Backrest & Headrest Pillow
            const isFacingDown = p.facing === 'down';
            const brY = isFacingDown ? (p.y + 3) : (p.y + p.h - 7);
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(p.x + 6, brY, p.w - 12, 4);
            ctx.strokeStyle = '#38bdf8';
            ctx.strokeRect(p.x + 6, brY, p.w - 12, 4);

            // Headrest Cushion Accent
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(cx - 4, isFacingDown ? p.y + 2 : p.y + p.h - 4, 8, 2);

            // Padded Armrests with Touch Indicator LED
            ctx.fillStyle = '#334155';
            ctx.fillRect(p.x + 2, cy - 4, 3, 8);
            ctx.fillRect(p.x + p.w - 5, cy - 4, 3, 8);
            ctx.fillStyle = '#22c55e';
            ctx.fillRect(p.x + 3, cy - 2, 1, 2);
            ctx.fillRect(p.x + p.w - 4, cy - 2, 1, 2);

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isTrainLevel && (p.type === 'cockpit_chair' || lbl.includes('CAPTAIN PILOT CHAIR') || lbl.includes('PILOT SEAT') || lbl.includes('驾驶员座椅') || lbl.includes('CAPTAIN CHAIR'))) {
            // High-Tech Armored Flight Captain Seat
            ctx.save();
            ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.fillRect(p.x + 2, p.y + 2, p.w, p.h);

            const cx = p.x + p.w / 2;
            const cy = p.y + p.h / 2;

            // Heavy Duty Steel Pedestal Base
            ctx.fillStyle = '#020617';
            ctx.fillRect(p.x + 4, p.y + 4, p.w - 8, p.h - 8);
            ctx.strokeStyle = '#334155';
            ctx.lineWidth = 1.4;
            ctx.strokeRect(p.x + 4, p.y + 4, p.w - 8, p.h - 8);

            // Armored Leather Bucket Seat
            ctx.fillStyle = '#0b1329';
            ctx.beginPath();
            ctx.roundRect(p.x + 5, p.y + 5, p.w - 10, p.h - 10, 4);
            ctx.fill();
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 1.2;
            ctx.stroke();

            // Side Support Wings
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(p.x + 3, cy - 8, 3, 16);
            ctx.fillRect(p.x + p.w - 6, cy - 8, 3, 16);

            // Safety Harness Straps (Crossed Amber Straps)
            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(cx - 6, cy - 7); ctx.lineTo(cx + 6, cy + 7);
            ctx.moveTo(cx + 6, cy - 7); ctx.lineTo(cx - 6, cy + 7);
            ctx.stroke();

            // Central Quick-Release Metal Buckle
            ctx.fillStyle = '#e2e8f0';
            ctx.fillRect(cx - 2.5, cy - 2.5, 5, 5);

            // Flight Control Joysticks on Armrests
            ctx.fillStyle = '#475569';
            ctx.fillRect(p.x + 1, cy - 6, 2, 12);
            ctx.fillRect(p.x + p.w - 3, cy - 6, 2, 12);
            ctx.fillStyle = '#f59e0b';
            ctx.fillRect(p.x + 1, cy - 8, 2, 3);
            ctx.fillRect(p.x + p.w - 3, cy - 8, 2, 3);

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isTrainLevel && (p.type === 'cockpit_main_console' || lbl.includes('COCKPIT MAIN CONSOLE') || lbl.includes('FLIGHT CONTROL') || lbl.includes('屏幕中控'))) {
            // Master Front Flight Deck Hyper-Realistic 180° Wrap-Around Panoramic HUD Cockpit Console (屏幕中控)
            ctx.save();
            const cy = p.y + p.h / 2;

            // 1. Ambient Floor Cyan/Teal Glow Emission
            ctx.shadowColor = '#06b6d4';
            ctx.shadowBlur = 16;
            ctx.fillStyle = 'rgba(6, 182, 212, 0.2)';
            ctx.beginPath();
            ctx.arc(p.x + p.w * 0.7, cy, p.h / 2, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;

            // 2. Horseshoe / Semi-Circular Wrap-Around Titanium Hull Base
            const outerR = Math.min(p.w * 0.92, p.h / 2);
            const innerR = Math.max(12, outerR - 26);
            const arcCx = p.x + p.w - outerR - 4;

            // Build perfectly 100% symmetrical horseshoe path function
            const drawConsoleHullPath = (ox = 0, oy = 0) => {
                ctx.beginPath();
                // Outer semi-circle arc wrapping from North (-PI/2) to South (PI/2)
                ctx.arc(arcCx + ox, cy + oy, outerR, -Math.PI / 2, Math.PI / 2, false);
                // Bottom leg to inner arc
                ctx.lineTo(arcCx + ox, cy + innerR + oy);
                // Inner semi-circle arc wrapping from South (PI/2) to North (-PI/2)
                ctx.arc(arcCx + ox, cy + oy, innerR, Math.PI / 2, -Math.PI / 2, true);
                // Top leg to outer arc
                ctx.lineTo(arcCx + ox, cy - outerR + oy);
                ctx.closePath();
            };

            // Path-based drop shadow (exact shape match, no rectangular overhangs)
            ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
            drawConsoleHullPath(3, 3);
            ctx.fill();

            // Draw main console body
            drawConsoleHullPath(0, 0);

            // Metallic Dark Slate Carbon-Fiber Radial Gradient
            const bodyGrad = ctx.createRadialGradient(arcCx, cy, innerR, arcCx, cy, outerR);
            bodyGrad.addColorStop(0, '#0f172a');
            bodyGrad.addColorStop(0.5, '#1e293b');
            bodyGrad.addColorStop(0.85, '#0f172a');
            bodyGrad.addColorStop(1, '#020617');
            ctx.fillStyle = bodyGrad;
            ctx.fill();

            // Chamfered Metallic Outer Bevel Accent Line
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 1.8;
            ctx.stroke();

            // 3. Wrapped 3-Segment Panoramic Curved HUD Glasses (North Radar Arc, Center Flight Vector Arc, South Engine Arc)
            const drawArcScreen = (startAngle, endAngle, mainColor, scrType) => {
                ctx.save();
                ctx.beginPath();
                ctx.arc(arcCx, cy, outerR - 3, startAngle, endAngle, false);
                ctx.arc(arcCx, cy, outerR - 20, endAngle, startAngle, true);
                ctx.closePath();

                // Glass Gradient
                const glassGrad = ctx.createRadialGradient(arcCx, cy, outerR - 20, arcCx, cy, outerR - 3);
                glassGrad.addColorStop(0, '#020617');
                glassGrad.addColorStop(0.5, mainColor);
                glassGrad.addColorStop(1, '#020617');
                ctx.fillStyle = glassGrad;
                ctx.fill();

                ctx.strokeStyle = '#22d3ee';
                ctx.lineWidth = 1.2;
                ctx.stroke();

                // Custom Graphic Overlay per Segment
                if (scrType === 'radar') {
                    // Radar Arc Overlay
                    const midA = (startAngle + endAngle) / 2;
                    const rx = arcCx + Math.cos(midA) * (outerR - 11);
                    const ry = cy + Math.sin(midA) * (outerR - 11);
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
                    ctx.lineWidth = 0.8;
                    ctx.beginPath();
                    ctx.arc(rx, ry, 5, 0, Math.PI * 2);
                    ctx.stroke();
                    ctx.fillStyle = '#ef4444';
                    ctx.fillRect(rx - 1, ry - 1, 2, 2);
                } else if (scrType === 'flight') {
                    // Flight Artificial Horizon Line & Pitch Ticks
                    ctx.strokeStyle = '#fef08a';
                    ctx.lineWidth = 1.2;
                    ctx.beginPath();
                    ctx.moveTo(p.x + 16, cy - 6); ctx.lineTo(p.x + 36, cy); ctx.lineTo(p.x + 16, cy + 6);
                    ctx.stroke();

                    ctx.strokeStyle = '#22c55e';
                    ctx.lineWidth = 0.8;
                    ctx.beginPath();
                    ctx.moveTo(p.x + 24, cy - 12); ctx.lineTo(p.x + 36, cy - 12);
                    ctx.moveTo(p.x + 24, cy + 12); ctx.lineTo(p.x + 36, cy + 12);
                    ctx.stroke();
                } else if (scrType === 'engine') {
                    // Engine Heat Bars
                    const midA = (startAngle + endAngle) / 2;
                    const ex = arcCx + Math.cos(midA) * (outerR - 11);
                    const ey = cy + Math.sin(midA) * (outerR - 11);
                    ctx.fillStyle = '#22c55e';
                    ctx.fillRect(ex - 5, ey - 2, 10, 2);
                    ctx.fillRect(ex - 5, ey + 2, 7, 2);
                }
                ctx.restore();
            };

            // Top North Arc (Tactical Radar Scope)
            drawArcScreen(-Math.PI * 0.44, -Math.PI * 0.16, 'rgba(2, 132, 199, 0.75)', 'radar');
            // Center Arc (Flight Vector & Velocity Windshield HUD)
            drawArcScreen(-Math.PI * 0.13, Math.PI * 0.13, 'rgba(6, 182, 212, 0.85)', 'flight');
            // Bottom South Arc (Engine Reactor & Telemetry Dials)
            drawArcScreen(Math.PI * 0.16, Math.PI * 0.44, 'rgba(15, 118, 110, 0.75)', 'engine');

            // 4. Physical Flight Controls (Throttle Levers, Yoke Handles & Illuminated Switches)
            // Throttle Quadrant (North Side)
            ctx.fillStyle = '#334155';
            ctx.fillRect(p.x + 6, cy - 44, 12, 7);
            ctx.fillStyle = '#f59e0b'; // Amber lever knobs
            ctx.fillRect(p.x + 8, cy - 46, 3, 10);
            ctx.fillRect(p.x + 13, cy - 46, 3, 10);

            // Emergency Stop Button (South Side)
            ctx.fillStyle = '#ef4444';
            ctx.beginPath();
            ctx.arc(p.x + 12, cy + 42, 4.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#f59e0b'; // Yellow hazard shroud
            ctx.lineWidth = 1.2;
            ctx.stroke();

            // Array of Glowing LED Toggle Switches along inner rim
            for (let i = 0; i < 6; i++) {
                const ang = -Math.PI * 0.35 + i * (Math.PI * 0.7 / 5);
                const swX = arcCx + Math.cos(ang) * (innerR + 3);
                const swY = cy + Math.sin(ang) * (innerR + 3);
                ctx.fillStyle = i % 2 === 0 ? '#38bdf8' : '#22c55e';
                ctx.fillRect(swX - 1.5, swY - 1.5, 3, 3);
            }

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isTrainLevel && (lbl.includes('PREP COUNTER') || (p.type === 'counter' && lbl.includes('PREP')))) {
            // High-fidelity Train Kitchen Preparation Station (不锈钢与胡桃木复古备餐操作台)
            ctx.save();
            // 1. Drop Shadow
            ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
            ctx.fillRect(p.x + 2, p.y + 2, p.w, p.h);

            // 2. Base Dark Mahogany Cabinet
            ctx.fillStyle = '#3b1106';
            ctx.fillRect(p.x, p.y, p.w, p.h);

            // 3. Food-Grade Brushed Stainless Steel Top Surface
            const metalGrad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
            metalGrad.addColorStop(0, '#f1f5f9');
            metalGrad.addColorStop(0.5, '#cbd5e1');
            metalGrad.addColorStop(1, '#94a3b8');
            ctx.fillStyle = metalGrad;
            ctx.fillRect(p.x + 1, p.y + 1, p.w - 2, p.h - 2);

            // Outer Brass Frame Edge
            ctx.strokeStyle = '#d97706';
            ctx.lineWidth = 1;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // 4. Built-in Double-Basin Stainless Steel Sink (双槽不锈钢水槽)
            const sinkX = p.x + 6;
            const sinkY = p.y + 3;
            const sinkW = 22;
            const sinkH = p.h - 6;
            ctx.fillStyle = '#475569';
            ctx.fillRect(sinkX, sinkY, sinkW, sinkH);
            ctx.strokeStyle = '#334155';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(sinkX, sinkY, sinkW, sinkH);
            // Left & right basin basins with metallic gradient
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(sinkX + 2, sinkY + 2, 8, sinkH - 4);
            ctx.fillRect(sinkX + 12, sinkY + 2, 8, sinkH - 4);
            // Chrome Goose-neck Faucet Tap
            ctx.strokeStyle = '#f8fafc';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(sinkX + 11, sinkY + sinkH / 2, 2.5, 0, Math.PI);
            ctx.stroke();

            // 5. Wooden Cutting Board with Lemon Slices & Chef Knife (切菜砧板与水果片)
            const boardX = p.x + 34;
            const boardY = p.y + 4;
            ctx.fillStyle = '#78350f'; // Maple wood
            ctx.fillRect(boardX, boardY, 16, p.h - 8);
            ctx.strokeStyle = '#451a03';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(boardX, boardY, 16, p.h - 8);
            // Lemon & Lime rounds
            ctx.fillStyle = '#fef08a';
            ctx.beginPath(); ctx.arc(boardX + 4, boardY + 5, 2.5, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#84cc16';
            ctx.beginPath(); ctx.arc(boardX + 11, boardY + 9, 2, 0, Math.PI * 2); ctx.fill();

            // 6. Stack of Fine Blue-Pattern Porcelain Dishes (青花餐盘叠放)
            const plateX = p.x + 58;
            const plateY = p.y + p.h / 2;
            for (let i = 0; i < 3; i++) {
                ctx.fillStyle = '#f8fafc';
                ctx.beginPath(); ctx.arc(plateX + i * 3, plateY, 4.5, 0, Math.PI * 2); ctx.fill();
                ctx.strokeStyle = '#1d4ed8'; // Blue rim accent
                ctx.lineWidth = 0.7;
                ctx.stroke();
            }

            // 7. Condiment/Sauce Dispenser Bottles (调味酱罐)
            const condX = p.x + p.w - 14;
            const condY = p.y + 4;
            const sauces = ['#ef4444', '#eab308', '#16a34a'];
            for (let s = 0; s < 3; s++) {
                ctx.fillStyle = sauces[s];
                ctx.fillRect(condX + s * 4, condY, 3, p.h - 8);
            }

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isTrainLevel && (lbl.includes('PREP CABINET') || (p.type === 'display_cabinet' && lbl.includes('PREP')))) {
            // High-fidelity Train Preparation Glass Display & Wine Cabinet (餐车展示柜与冷藏储酒柜)
            ctx.save();
            // 1. Drop Shadow
            ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
            ctx.fillRect(p.x + 2, p.y + 2, p.w, p.h);

            // 2. Rich Mahogany Outer Frame
            ctx.fillStyle = '#2c0e06';
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#b45309';
            ctx.lineWidth = 1;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // 3. Illuminated Glass Window Pane
            ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
            ctx.fillRect(p.x + 4, p.y + 3, p.w - 8, p.h - 6);
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(p.x + 4, p.y + 3, p.w - 8, p.h - 6);

            // 4. Stainless Steel Wire Shelves
            ctx.strokeStyle = '#94a3b8';
            ctx.lineWidth = 0.6;
            ctx.beginPath();
            ctx.moveTo(p.x + 5, p.y + p.h / 2);
            ctx.lineTo(p.x + p.w - 5, p.y + p.h / 2);
            ctx.stroke();

            // 5. Display Items inside: Wine Decanter, Fruit Bowl, Dessert Tray
            // Crystal Wine Decanter (水晶醒酒器)
            ctx.fillStyle = 'rgba(239, 68, 68, 0.85)';
            ctx.beginPath(); ctx.arc(p.x + 15, p.y + p.h / 2 - 2, 4, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 0.6; ctx.stroke();

            // Fruit Bowl (水果拼盘)
            ctx.fillStyle = '#f8fafc';
            ctx.beginPath(); ctx.ellipse(p.x + 40, p.y + p.h / 2 + 1, 8, 3, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#dc2626'; // Red apples
            ctx.beginPath(); ctx.arc(p.x + 36, p.y + p.h / 2, 2, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#84cc16'; // Green grapes
            ctx.beginPath(); ctx.arc(p.x + 42, p.y + p.h / 2, 2, 0, Math.PI * 2); ctx.fill();

            // French Dessert Cake Tray (法式精致糕点托盘)
            ctx.fillStyle = '#fbbf24';
            ctx.fillRect(p.x + 62, p.y + p.h / 2 - 4, 12, 6);
            ctx.fillStyle = '#ec4899'; // Strawberry icing
            ctx.fillRect(p.x + 64, p.y + p.h / 2 - 3, 3, 4);
            ctx.fillStyle = '#8b5cf6'; // Blueberry icing
            ctx.fillRect(p.x + 69, p.y + p.h / 2 - 3, 3, 4);

            // 6. Refrigeration Temperature Digital LED Status Display (04°C 冷藏度指示)
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(p.x + p.w - 18, p.y + 4, 12, 5);
            ctx.fillStyle = '#22c55e';
            ctx.fillRect(p.x + p.w - 16, p.y + 5, 8, 3);

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isTrainLevel && (p.type === 'vip_seat' || p.type === 'vip_booth' || lbl.includes('VIP SEAT') || lbl.includes('VIP RECLINER') || lbl.includes('VIP座椅'))) {
            // VIP First-Class Executive Deep Crimson Leather Recliner Seat (深红真皮头等舱座椅, 靠背朝左, 面朝右)
            ctx.save();
            ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            // 1. Dark Mahogany Outer Shell on LEFT / West (靠背左侧包围木壳与黄铜包边 - 靠背朝左)
            const shellW = Math.max(6, Math.floor(p.w * 0.18));
            ctx.fillStyle = '#2a0c0e'; // Dark red mahogany wood
            ctx.beginPath();
            ctx.roundRect(p.x, p.y, shellW + 3, p.h, [6, 0, 0, 6]);
            ctx.fill();
            ctx.strokeStyle = '#d97706'; ctx.lineWidth = 1.2;
            ctx.stroke();

            // 2. High Plush Tufted Deep Crimson Leather Backrest & Headrest on LEFT (靠背与深红真皮头枕 - 靠背朝左)
            const backX = p.x + 3;
            const backW = Math.max(8, Math.floor(p.w * 0.22));
            const backH = Math.max(14, p.h - 6);
            const backY = p.y + 3;

            // Deep Crimson / Wine Red Stitched Leather (深红/酒红皇室真皮)
            const backGrad = ctx.createLinearGradient(backX, backY, backX + backW, backY);
            backGrad.addColorStop(0, '#450a0a');
            backGrad.addColorStop(0.5, '#7f1d1d');
            backGrad.addColorStop(1, '#991b1b');
            ctx.fillStyle = backGrad;
            ctx.fillRect(backX, backY, backW, backH);
            ctx.strokeStyle = '#be123c'; ctx.lineWidth = 0.8;
            ctx.strokeRect(backX, backY, backW, backH);

            // Vertical tufting stitch lines & Brass rivets (靠背竖向缝线与铆钉)
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)'; ctx.lineWidth = 0.6;
            for (let s = 1; s <= 3; s++) {
                const sy = backY + (backH / 4) * s;
                ctx.beginPath(); ctx.moveTo(backX, sy); ctx.lineTo(backX + backW, sy); ctx.stroke();
            }
            ctx.fillStyle = '#fbbf24';
            ctx.fillRect(backX + 1, backY + 2, 1.5, 1.5);
            ctx.fillRect(backX + 1, backY + backH - 3.5, 1.5, 1.5);

            // 3. Ergonomic Main Cushion (深红主座椅垫, 向右延伸)
            const seatX = backX + backW;
            const seatW = Math.max(12, Math.floor(p.w * 0.35));
            const seatY = p.y + 4;
            const seatH = p.h - 8;

            ctx.fillStyle = '#881337'; // Deep crimson red
            ctx.fillRect(seatX, seatY, seatW, seatH);
            ctx.strokeStyle = '#f43f5e'; ctx.lineWidth = 0.8;
            ctx.strokeRect(seatX, seatY, seatW, seatH);

            // Double contrast gold stitching on cushion
            ctx.strokeStyle = 'rgba(251, 191, 36, 0.4)'; ctx.lineWidth = 0.5;
            ctx.strokeRect(seatX + 2, seatY + 2, Math.max(2, seatW - 4), Math.max(2, seatH - 4));

            // 4. Power Extendable Footrest / Legrest on RIGHT (右侧电动脚托/腿托 - 延伸至右)
            const footX = seatX + seatW;
            const footW = Math.max(4, Math.floor(p.w * 0.12));
            const footY = p.y + 6;
            const footH = p.h - 12;
            ctx.fillStyle = '#7f1d1d';
            ctx.fillRect(footX, footY, footW, footH);
            ctx.strokeStyle = '#be123c'; ctx.lineWidth = 0.6;
            ctx.strokeRect(footX, footY, footW, footH);

            // 5. Top & Bottom Ergonomic Armrests (上下两侧红木扶手)
            const armH = Math.max(4, Math.floor(p.h * 0.16));
            // Top Armrest
            ctx.fillStyle = '#2a0c0e';
            ctx.fillRect(p.x + 2, p.y + 1, p.w - 12, armH);
            ctx.strokeStyle = '#d97706'; ctx.lineWidth = 0.8;
            ctx.strokeRect(p.x + 2, p.y + 1, p.w - 12, armH);
            // Cup Holder & Control Button on Top Armrest
            ctx.fillStyle = '#e2e8f0';
            ctx.beginPath(); ctx.arc(p.x + seatX + 4, p.y + 1 + armH / 2, 2, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#38bdf8'; // Glowing blue button
            ctx.fillRect(p.x + backX + 2, p.y + 2, 2.5, 1.5);

            // Bottom Armrest
            ctx.fillStyle = '#2a0c0e';
            ctx.fillRect(p.x + 2, p.y + p.h - 1 - armH, p.w - 12, armH);
            ctx.strokeStyle = '#d97706'; ctx.lineWidth = 0.8;
            ctx.strokeRect(p.x + 2, p.y + p.h - 1 - armH, p.w - 12, armH);

            // 6. Personal Mahogany Cocktail Tray & Drink (右侧个人专属小木桌与饮料 - 木质外观)
            const trayX = p.x + p.w - Math.max(6, Math.floor(p.w * 0.18));
            const trayY = p.y + armH + 2;
            const trayW = Math.max(5, Math.floor(p.w * 0.16));
            const trayH = Math.max(8, p.h - (armH * 2) - 4);

            // Polished Mahogany Wooden Tray (小桌板改用红木/胡桃木材质，去除廉价灰色)
            ctx.fillStyle = '#1c0a00';
            ctx.fillRect(trayX, trayY, trayW, trayH);
            ctx.fillStyle = '#451a03'; // Warm polished mahogany wood top
            ctx.fillRect(trayX + 1, trayY + 1, Math.max(1, trayW - 2), Math.max(1, trayH - 2));
            ctx.strokeStyle = '#d97706'; ctx.lineWidth = 0.8; // Brass edging
            ctx.strokeRect(trayX, trayY, trayW, trayH);

            // Drink glass on tray
            ctx.fillStyle = 'rgba(56, 189, 248, 0.85)';
            ctx.beginPath(); ctx.arc(trayX + trayW / 2, trayY + trayH / 2, 2, 0, Math.PI * 2); ctx.fill();

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isTrainLevel && (p.type === 'dining_booth' || lbl.includes('DINING BOOTH') || lbl.includes('餐车卡座') || lbl.includes('BISTRO BOOTH'))) {
            // Restaurant Car Booth per Sketch: 3 SEPARATE RECTANGLES with CLEAR 8px GAP - Left Chair [ ], Center Table [   ], Right Chair [ ]
            ctx.save();

            const chairW = 10;
            const chairH = p.h;
            const leftChairX = p.x;
            const leftChairY = p.y;

            // 1. Left Chair (左侧独立豪华墨绿绒面卡座 [ ])
            ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
            ctx.fillRect(leftChairX + 2, leftChairY + 2, chairW, chairH);

            // Wood Frame (West edge) & Deep Emerald Velvet Cushion (facing East)
            ctx.fillStyle = '#2b1810'; // 暗红木雕花靠背
            ctx.fillRect(leftChairX, leftChairY, 3, chairH);
            
            // Cushion Gradient (墨绿丝绒垫)
            const leftCushGrad = ctx.createLinearGradient(leftChairX + 3, leftChairY, leftChairX + chairW, leftChairY);
            leftCushGrad.addColorStop(0, '#052e16');
            leftCushGrad.addColorStop(0.5, '#14532d');
            leftCushGrad.addColorStop(1, '#166534');
            ctx.fillStyle = leftCushGrad;
            ctx.fillRect(leftChairX + 3, leftChairY, chairW - 3, chairH);
            ctx.strokeStyle = '#22c55e';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(leftChairX, leftChairY, chairW, chairH);

            // Soft Vertical Tufting Stitch Lines (靠背缝线工艺)
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
            ctx.lineWidth = 0.6;
            for (let s = 1; s <= 3; s++) {
                const sy = leftChairY + (chairH / 4) * s;
                ctx.beginPath();
                ctx.moveTo(leftChairX + 3, sy);
                ctx.lineTo(leftChairX + chairW, sy);
                ctx.stroke();
            }

            // Brass Corner Studs (黄铜铆钉)
            ctx.fillStyle = '#fbbf24';
            ctx.fillRect(leftChairX + 0.5, leftChairY + 1, 1.5, 1.5);
            ctx.fillRect(leftChairX + 0.5, leftChairY + chairH - 2.5, 1.5, 1.5);

            // 2. Right Chair (右侧独立豪华墨绿绒面卡座 [ ])
            const rightChairX = p.x + p.w - chairW;
            const rightChairY = p.y;

            ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
            ctx.fillRect(rightChairX + 2, rightChairY + 2, chairW, chairH);

            // Wood Frame (East edge) & Deep Emerald Velvet Cushion (facing West)
            ctx.fillStyle = '#2b1810'; // 暗红木雕花靠背
            ctx.fillRect(rightChairX + chairW - 3, rightChairY, 3, chairH);

            const rightCushGrad = ctx.createLinearGradient(rightChairX, rightChairY, rightChairX + chairW - 3, rightChairY);
            rightCushGrad.addColorStop(0, '#166534');
            rightCushGrad.addColorStop(0.5, '#14532d');
            rightCushGrad.addColorStop(1, '#052e16');
            ctx.fillStyle = rightCushGrad;
            ctx.fillRect(rightChairX, rightChairY, chairW - 3, chairH);
            ctx.strokeStyle = '#22c55e';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(rightChairX, rightChairY, chairW, chairH);

            // Soft Vertical Tufting Stitch Lines
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
            ctx.lineWidth = 0.6;
            for (let s = 1; s <= 3; s++) {
                const sy = rightChairY + (chairH / 4) * s;
                ctx.beginPath();
                ctx.moveTo(rightChairX, sy);
                ctx.lineTo(rightChairX + chairW - 3, sy);
                ctx.stroke();
            }

            // Brass Corner Studs
            ctx.fillStyle = '#fbbf24';
            ctx.fillRect(rightChairX + chairW - 2, rightChairY + 1, 1.5, 1.5);
            ctx.fillRect(rightChairX + chairW - 2, rightChairY + chairH - 2.5, 1.5, 1.5);

            // 3. Center Table (中间独立餐桌 [   ]) - 两侧保持 8px 清晰露出的拼花木地板缝隙
            const gap = 8;
            const tableX = leftChairX + chairW + gap;
            const tableW = p.w - (chairW * 2 + gap * 2);
            const tableY = p.y + 4;
            const tableH = p.h - 8;

            // Table Drop Shadow
            ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
            ctx.fillRect(tableX + 1.5, tableY + 2, tableW - 1, tableH);

            // Outer Dark Mahogany Table Border Frame
            ctx.fillStyle = '#451a03';
            ctx.fillRect(tableX, tableY, tableW, tableH);

            // Crisp White Linen Tablecloth with soft texture
            ctx.fillStyle = '#f8fafc';
            ctx.fillRect(tableX + 1.5, tableY + 1.5, tableW - 3, tableH - 3);

            // Golden Silk Table Runner (桌中间金色丝绒桌旗)
            ctx.fillStyle = 'rgba(180, 83, 9, 0.25)';
            ctx.fillRect(tableX + tableW * 0.35, tableY + 1.5, tableW * 0.3, tableH - 3);

            ctx.strokeStyle = '#cbd5e1';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(tableX, tableY, tableW, tableH);

            // Center Warm Art-Deco Brass Lamp & Light Beam (中心复古台灯与暖光源)
            const lampX = tableX + tableW / 2;
            const lampY = tableY + tableH / 2;

            // Warm radial illumination cast on tablecloth
            const lampLight = ctx.createRadialGradient(lampX, lampY, 1, lampX, lampY, 14);
            lampLight.addColorStop(0, 'rgba(254, 240, 138, 0.65)');
            lampLight.addColorStop(1, 'rgba(254, 240, 138, 0)');
            ctx.fillStyle = lampLight;
            ctx.beginPath(); ctx.arc(lampX, lampY, 14, 0, Math.PI * 2); ctx.fill();

            // Brass Lamp Base & Shade
            ctx.fillStyle = '#fbbf24';
            ctx.beginPath(); ctx.arc(lampX, lampY, 3.5, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#b45309'; ctx.lineWidth = 0.8; ctx.stroke();

            // Fine Dining Place Settings (精致西餐餐具配置):
            // Top & Bottom Porcelain Dinner Plates with Gold Rims (上/下金边青花主餐盘)
            const plateRadius = 4.5;
            // Top Plate
            ctx.fillStyle = '#f8fafc';
            ctx.beginPath(); ctx.arc(lampX, tableY + 9, plateRadius, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#d97706'; ctx.lineWidth = 0.6; ctx.stroke();
            ctx.fillStyle = '#451a03'; // Main course dish center
            ctx.beginPath(); ctx.arc(lampX, tableY + 9, 2, 0, Math.PI * 2); ctx.fill();

            // Bottom Plate
            ctx.fillStyle = '#f8fafc';
            ctx.beginPath(); ctx.arc(lampX, tableY + tableH - 9, plateRadius, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#d97706'; ctx.lineWidth = 0.6; ctx.stroke();
            ctx.fillStyle = '#451a03';
            ctx.beginPath(); ctx.arc(lampX, tableY + tableH - 9, 2, 0, Math.PI * 2); ctx.fill();

            // Silver Cutlery (Fork left, Knife right)
            ctx.strokeStyle = '#94a3b8';
            ctx.lineWidth = 0.7;
            // Top cutlery
            ctx.beginPath(); ctx.moveTo(lampX - 7, tableY + 6); ctx.lineTo(lampX - 7, tableY + 12); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(lampX + 7, tableY + 6); ctx.lineTo(lampX + 7, tableY + 12); ctx.stroke();
            // Bottom cutlery
            ctx.beginPath(); ctx.moveTo(lampX - 7, tableY + tableH - 12); ctx.lineTo(lampX - 7, tableY + tableH - 6); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(lampX + 7, tableY + tableH - 12); ctx.lineTo(lampX + 7, tableY + tableH - 6); ctx.stroke();

            // Crystal Wine Glasses filled with Translucent Ruby Red Wine (红酒高脚杯)
            ctx.fillStyle = '#991b1b';
            ctx.beginPath(); ctx.arc(lampX - 9, lampY - 2, 2, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.5; ctx.stroke();

            ctx.fillStyle = '#991b1b';
            ctx.beginPath(); ctx.arc(lampX + 9, lampY + 2, 2, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.5; ctx.stroke();

            // Center Table Mini Flower Vase (桌中微型小花瓶)
            ctx.fillStyle = '#f43f5e'; // Pink rose flower bloom
            ctx.beginPath(); ctx.arc(lampX + 4, lampY - 4, 1.5, 0, Math.PI * 2); ctx.fill();

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isTrainLevel && (p.type === 'train_bistro_bar' || lbl.includes('BISTRO BAR') || lbl.includes('BAR COUNTER') || lbl.includes('餐车吧台'))) {
            // Train Dining Car & VIP Car Bar Counter per IMG_6915 Sketch:
            // North Bar: ━━━━━━┚ (Main horizontal body on left, vertical L-wing at RIGHT end extending UP to wall)
            // South Bar: ━━━━━━┓ (Main horizontal body on left, vertical L-wing at RIGHT end extending DOWN to wall)
            ctx.save();
            const isNorth = p.facing === 'down' || (p.label && p.label.includes('NORTH'));
            const isVipBar = lbl.includes('VIP') || (p.displayName && p.displayName.includes('VIP')) || (p.label && p.label.includes('VIP'));
            
            // L-wing dimensions: vertical wing is on the RIGHT (East) side
            const wingW = p.wingW || 20;
            const wingX = p.x + p.w - wingW;
            const barH = p.h || 18;

            // 1. Drop Shadows for L-shape per sketch
            ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.beginPath();
            if (isNorth) {
                // North Shadow
                ctx.moveTo(p.x + 3, p.y + 3);
                ctx.lineTo(wingX + 3, p.y + 3);
                ctx.lineTo(wingX + 3, 13);
                ctx.lineTo(p.x + p.w + 3, 13);
                ctx.lineTo(p.x + p.w + 3, p.y + barH + 3);
                ctx.lineTo(p.x + 3, p.y + barH + 3);
            } else {
                // South Shadow
                ctx.moveTo(p.x + 3, p.y + 3);
                ctx.lineTo(p.x + p.w + 3, p.y + 3);
                ctx.lineTo(p.x + p.w + 3, 233);
                ctx.lineTo(wingX + 3, 233);
                ctx.lineTo(wingX + 3, p.y + barH + 3);
                ctx.lineTo(p.x + 3, p.y + barH + 3);
            }
            ctx.closePath();
            ctx.fill();

            // 2. Countertop Material: VIP Bar gets Black Obsidian Gold-Vein Marble, Dining Bar gets Mahogany Wood
            if (isVipBar) {
                // High-End VIP Black Calacatta Gold Marble Countertop
                const barGrad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + barH);
                barGrad.addColorStop(0, '#1e293b');
                barGrad.addColorStop(0.5, '#0f172a');
                barGrad.addColorStop(1, '#020617');
                ctx.fillStyle = barGrad;
                ctx.strokeStyle = '#fbbf24'; // Solid gold brass edging trim
                ctx.lineWidth = 1.6;
            } else {
                // Dining Car Mahogany Wood Countertop
                const barGrad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + barH);
                barGrad.addColorStop(0, '#581c0c');
                barGrad.addColorStop(0.5, '#451a03');
                barGrad.addColorStop(1, '#2c0e06');
                ctx.fillStyle = barGrad;
                ctx.strokeStyle = '#f59e0b'; // Brass edging trim
                ctx.lineWidth = 1.4;
            }

            // Draw Unified L-Shape Polygon Path per IMG_6915 Sketch
            ctx.beginPath();
            if (isNorth) {
                // North L-Bar: ━━━━━━┚ (vertical wing at RIGHT end goes UP to top wall y=10)
                ctx.moveTo(p.x, p.y);
                ctx.lineTo(wingX, p.y);
                ctx.lineTo(wingX, 10);
                ctx.lineTo(p.x + p.w, 10);
                ctx.lineTo(p.x + p.w, p.y + barH);
                ctx.lineTo(p.x, p.y + barH);
            } else {
                // South L-Bar: ━━━━━━┓ (vertical wing at RIGHT end goes DOWN to bottom wall y=230)
                ctx.moveTo(p.x, p.y);
                ctx.lineTo(p.x + p.w, p.y);
                ctx.lineTo(p.x + p.w, 230);
                ctx.lineTo(wingX, 230);
                ctx.lineTo(wingX, p.y + barH);
                ctx.lineTo(p.x, p.y + barH);
            }
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // Gold veins for VIP Marble Countertop (Kept strictly inside the bar countertop)
            if (isVipBar) {
                ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)'; ctx.lineWidth = 0.8;
                ctx.beginPath();
                ctx.moveTo(p.x + 10, p.y + 3); ctx.lineTo(p.x + 45, p.y + barH - 3);
                ctx.moveTo(p.x + 60, p.y + 2); ctx.lineTo(p.x + 110, p.y + barH - 4);
                ctx.stroke();
            }

            // Warm Ambient Under-lip LED Glow Strip (吧台下沿暖色氛围灯)
            ctx.strokeStyle = isVipBar ? 'rgba(251, 191, 36, 0.65)' : 'rgba(251, 191, 36, 0.4)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            const glowY = isNorth ? (p.y + barH) : p.y;
            ctx.moveTo(p.x + 2, glowY);
            ctx.lineTo(wingX + (isNorth ? 0 : wingW), glowY);
            ctx.stroke();

            if (isVipBar) {
                // ==================== VIP BAR EXCLUSIVE AMENITIES ====================
                // A. Silver Ice Bucket & Dom Pérignon Champagne (左侧银质冰桶与香槟)
                const champX = p.x + 18;
                const champY = isNorth ? (p.y + 4) : (p.y + barH - 12);
                // Silver Bucket
                ctx.fillStyle = '#cbd5e1';
                ctx.fillRect(champX, champY, 10, 8);
                ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 0.6;
                ctx.strokeRect(champX, champY, 10, 8);
                // Ice Cubes inside bucket
                ctx.fillStyle = '#e0e7ff';
                ctx.fillRect(champX + 1, champY + 1, 8, 2.5);
                // Dark Green Champagne Bottle with Gold Foil Neck
                ctx.fillStyle = '#14532d';
                ctx.fillRect(champX + 3.5, champY - 4, 3, 5);
                ctx.fillStyle = '#fbbf24'; // Gold Foil Top
                ctx.fillRect(champX + 4, champY - 6, 2, 2);

                // B. Luxury Crystal Cut Whiskey Carafe Decanter & Tumblers (中左侧水晶醒酒器与琥珀干邑)
                const decantX = p.x + 52;
                const decantY = isNorth ? (p.y + 3) : (p.y + barH - 11);
                // Diamond Crystal Stopper & Bottle
                ctx.fillStyle = 'rgba(251, 191, 36, 0.25)';
                ctx.fillRect(decantX, decantY, 8, 8);
                ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 0.8;
                ctx.strokeRect(decantX, decantY, 8, 8);
                ctx.fillStyle = '#d97706'; // Rich Cognac liquid inside
                ctx.fillRect(decantX + 1, decantY + 2.5, 6, 5);
                ctx.fillStyle = '#fbbf24'; // Crystal Stopper top
                ctx.beginPath(); ctx.arc(decantX + 4, decantY - 1, 2, 0, Math.PI * 2); ctx.fill();

                // Two Crystal Tumbler Glasses
                ctx.fillStyle = '#d97706';
                ctx.beginPath(); ctx.arc(decantX + 13, decantY + 4, 2, 0, Math.PI * 2); ctx.fill();
                ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.5; ctx.stroke();
                ctx.beginPath(); ctx.arc(decantX + 19, decantY + 4, 2, 0, Math.PI * 2); ctx.fill();
                ctx.stroke();

                // C. Gold Cocktail Shaker & Ruby Martini Glass (中右侧黄金调酒器与红宝石鸡尾酒)
                const vipShakerX = p.x + p.w * 0.52;
                const shakerItemY = isNorth ? (p.y + 3) : (p.y + barH - 9);
                // Gold Shaker
                ctx.fillStyle = '#fbbf24';
                ctx.fillRect(vipShakerX, shakerItemY, 6, 7);
                ctx.strokeStyle = '#d97706'; ctx.lineWidth = 0.6; ctx.strokeRect(vipShakerX, shakerItemY, 6, 7);
                // Ruby Cocktail in Crystal Glass
                ctx.fillStyle = 'rgba(190, 18, 60, 0.9)';
                ctx.beginPath(); ctx.arc(vipShakerX + 12, shakerItemY + 3.5, 3, 0, Math.PI * 2); ctx.fill();
                ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.6; ctx.stroke();

            } else {
                // ==================== STANDARD DINING CAR BAR AMENITIES ====================
                // 3. Brass & Chrome Triple Draft Beer Tap Tower
                const tapX = p.x + 18;
                const tapTrayY = isNorth ? (p.y + 1) : (p.y + barH - 5);
                const tapBodyY = isNorth ? (p.y + 5) : (p.y + 1);

                ctx.fillStyle = '#475569';
                ctx.fillRect(tapX - 2, tapTrayY, 18, 4);
                ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 0.5;
                ctx.strokeRect(tapX - 2, tapTrayY, 18, 4);

                ctx.fillStyle = '#cbd5e1';
                ctx.fillRect(tapX + 4, tapBodyY, 6, barH - 7);
                ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 0.6;
                ctx.strokeRect(tapX + 4, tapBodyY, 6, barH - 7);

                ctx.fillStyle = '#fbbf24';
                for (let t = 0; t < 3; t++) {
                    const handleY = isNorth ? (tapTrayY + 1) : (tapBodyY + 1);
                    const knobY = isNorth ? (tapTrayY - 1) : (tapBodyY + 5);
                    ctx.fillRect(tapX + 1 + t * 5, handleY, 2.5, 4);
                    ctx.fillStyle = '#0f172a';
                    ctx.beginPath(); ctx.arc(tapX + 2.25 + t * 5, knobY, 1.2, 0, Math.PI * 2); ctx.fill();
                    ctx.fillStyle = '#fbbf24';
                }

                // 4. Stainless Steel Cocktail Shaker, Jigger & Black Rubber Bar Spill Mat
                const shakerX = p.x + 46;
                ctx.fillStyle = '#0f172a';
                ctx.fillRect(shakerX - 2, p.y + 2, 28, barH - 4);
                ctx.strokeStyle = '#334155'; ctx.lineWidth = 0.5;
                ctx.strokeRect(shakerX - 2, p.y + 2, 28, barH - 4);

                const bartenderItemY = isNorth ? (p.y + 3) : (p.y + barH - 7);
                const customerDrinkY = isNorth ? (p.y + barH - 6) : (p.y + 3);

                ctx.fillStyle = '#f8fafc';
                ctx.fillRect(shakerX + 2, bartenderItemY, 5.5, 5);
                ctx.fillStyle = '#94a3b8';
                const capY = isNorth ? (bartenderItemY - 1.5) : (bartenderItemY + 4.5);
                ctx.fillRect(shakerX + 2.75, capY, 4, 2);

                ctx.fillStyle = '#cbd5e1';
                ctx.beginPath();
                ctx.moveTo(shakerX + 11, bartenderItemY);
                ctx.lineTo(shakerX + 14, bartenderItemY + 2.5);
                ctx.lineTo(shakerX + 11, bartenderItemY + 5);
                ctx.lineTo(shakerX + 15, bartenderItemY + 5);
                ctx.lineTo(shakerX + 12, bartenderItemY + 2.5);
                ctx.lineTo(shakerX + 15, bartenderItemY);
                ctx.closePath();
                ctx.fill();

                ctx.fillStyle = 'rgba(244, 63, 94, 0.85)';
                ctx.beginPath(); ctx.arc(shakerX + 20, customerDrinkY + 2, 2.5, 0, Math.PI * 2); ctx.fill();
                ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.6; ctx.stroke();
                ctx.fillStyle = '#84cc16';
                ctx.beginPath(); ctx.arc(shakerX + 19, customerDrinkY + 1.5, 1, 0, Math.PI * 2); ctx.fill();

                ctx.fillStyle = '#d97706';
                ctx.fillRect(shakerX + 24, customerDrinkY + 1, 3.5, 4.5);
                ctx.fillStyle = '#f8fafc';
                const foamY = isNorth ? (customerDrinkY + 4) : customerDrinkY;
                ctx.fillRect(shakerX + 23.5, foamY, 4.5, 2);

                // 5. Touch POS Cash Register System & Thermal Receipt Printer (二者皆向内朝向酒保)
                const posX = p.x + p.w * 0.52;
                const posW = 14;
                const posH = 8.5;
                const posY = isNorth ? (p.y + 4) : (p.y + barH - 12.5);

                // --- POS Cash Register Chassis ---
                ctx.fillStyle = '#0f172a';
                ctx.fillRect(posX, posY, posW, posH);

                if (isNorth) {
                    // NORTH BAR (酒保在北侧，向内朝向北侧酒保):
                    // Stand / Rear casing on SOUTH side (朝外，面向顾客侧)
                    ctx.fillStyle = '#334155';
                    ctx.fillRect(posX + 2.5, posY + 6.5, 9, 2); // Rear stand / hinge
                    ctx.fillStyle = '#1e293b';
                    ctx.fillRect(posX + 3.5, posY + 6.8, 7, 1); // Customer-facing price display bezel
                    ctx.fillStyle = '#0284c7';
                    ctx.fillRect(posX + 4.5, posY + 7.0, 5, 0.6); // Customer price LED
                    
                    // Touch LCD screen on NORTH side (朝内，正对北侧酒保眼睛)
                    ctx.fillStyle = '#1e293b'; // Screen frame
                    ctx.fillRect(posX + 1, posY + 1.2, 12, 5.0);
                    ctx.fillStyle = '#38bdf8'; // Glowing backlit touch display
                    ctx.fillRect(posX + 1.6, posY + 1.6, 10.8, 4.2);
                    ctx.fillStyle = '#0284c7'; // Order grid header
                    ctx.fillRect(posX + 2.2, posY + 2.0, 9.6, 1.0);
                    ctx.fillStyle = '#0369a1'; // Menu items / touch keys
                    ctx.fillRect(posX + 2.2, posY + 3.4, 4.5, 0.8);
                    ctx.fillRect(posX + 7.3, posY + 3.4, 4.5, 0.8);
                    ctx.fillRect(posX + 2.2, posY + 4.5, 4.5, 0.8);
                    ctx.fillRect(posX + 7.3, posY + 4.5, 4.5, 0.8);
                } else {
                    // SOUTH BAR (酒保在南侧，向内朝向南侧酒保):
                    // Stand / Rear casing on NORTH side (朝外，面向顾客侧)
                    ctx.fillStyle = '#334155';
                    ctx.fillRect(posX + 2.5, posY, 9, 2); // Rear stand / hinge
                    ctx.fillStyle = '#1e293b';
                    ctx.fillRect(posX + 3.5, posY + 0.7, 7, 1); // Customer-facing price display bezel
                    ctx.fillStyle = '#0284c7';
                    ctx.fillRect(posX + 4.5, posY + 0.9, 5, 0.6); // Customer price LED

                    // Touch LCD screen on SOUTH side (朝内，正对南侧酒保眼睛)
                    ctx.fillStyle = '#1e293b'; // Screen frame
                    ctx.fillRect(posX + 1, posY + 2.3, 12, 5.0);
                    ctx.fillStyle = '#38bdf8'; // Glowing backlit touch display
                    ctx.fillRect(posX + 1.6, posY + 2.7, 10.8, 4.2);
                    ctx.fillStyle = '#0284c7'; // Order grid header
                    ctx.fillRect(posX + 2.2, posY + 3.1, 9.6, 1.0);
                    ctx.fillStyle = '#0369a1'; // Menu items / touch keys
                    ctx.fillRect(posX + 2.2, posY + 4.5, 4.5, 0.8);
                    ctx.fillRect(posX + 7.3, posY + 4.5, 4.5, 0.8);
                    ctx.fillRect(posX + 2.2, posY + 5.6, 4.5, 0.8);
                    ctx.fillRect(posX + 7.3, posY + 5.6, 4.5, 0.8);
                }

                // --- Thermal Receipt Printer (热敏小票机，紧贴POS右侧，朝内向着酒保出纸) ---
                const prX = posX + 16.5;
                const prW = 8;
                const prH = 8.5;
                const prY = posY;

                // Printer dark charcoal body
                ctx.fillStyle = '#1e293b';
                ctx.fillRect(prX, prY, prW, prH);
                ctx.strokeStyle = '#334155';
                ctx.lineWidth = 0.6;
                ctx.strokeRect(prX, prY, prW, prH);

                if (isNorth) {
                    // NORTH BAR: 出纸口与小票朝向北侧(内侧酒保手边)
                    // Tear-bar slit at NORTH edge
                    ctx.fillStyle = '#0f172a';
                    ctx.fillRect(prX + 1.5, prY + 1.5, 5, 1.2);
                    // Green status LED near front
                    ctx.fillStyle = '#22c55e';
                    ctx.fillRect(prX + 6.8, prY + 1.5, 0.8, 1);
                    // Freshly printed white thermal receipt paper feeding NORTH into bartender's reach
                    ctx.fillStyle = '#f8fafc';
                    ctx.fillRect(prX + 2, prY - 2.5, 4, 4);
                    ctx.fillStyle = '#64748b'; // Printed text micro-lines on paper
                    ctx.fillRect(prX + 2.4, prY - 1.8, 3.2, 0.5);
                    ctx.fillRect(prX + 2.4, prY - 0.8, 3.2, 0.5);
                } else {
                    // SOUTH BAR: 出纸口与小票朝向南侧(内侧酒保手边)
                    // Tear-bar slit at SOUTH edge
                    ctx.fillStyle = '#0f172a';
                    ctx.fillRect(prX + 1.5, prY + prH - 2.7, 5, 1.2);
                    // Green status LED near front
                    ctx.fillStyle = '#22c55e';
                    ctx.fillRect(prX + 6.8, prY + prH - 2.5, 0.8, 1);
                    // Freshly printed white thermal receipt paper feeding SOUTH into bartender's reach
                    ctx.fillStyle = '#f8fafc';
                    ctx.fillRect(prX + 2, prY + prH - 1.5, 4, 4);
                    ctx.fillStyle = '#64748b'; // Printed text micro-lines on paper
                    ctx.fillRect(prX + 2.4, prY + prH + 0.3, 3.2, 0.5);
                    ctx.fillRect(prX + 2.4, prY + prH + 1.3, 3.2, 0.5);
                }
            }

            // 6. Tiered Liquor Bottle Shelf on RIGHT L-Wing
            const botColors = isVipBar ? 
                ['#d97706', '#991b1b', '#1e3a8a', '#854d0e', '#7f1d1d', '#14532d'] : 
                ['#b45309', '#15803d', '#0369a1', '#991b1b', '#d97706', '#166534'];
            for (let b = 0; b < 6; b++) {
                const bx = wingX + 4 + (b % 2) * 9;
                const by = isNorth ? (14 + Math.floor(b / 2) * 9) : (p.y + barH + 5 + Math.floor(b / 2) * 9);
                ctx.fillStyle = botColors[b % botColors.length];
                ctx.beginPath(); ctx.arc(bx, by, 2.5, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = '#fbbf24';
                ctx.fillRect(bx - 0.8, by - 3.2, 1.6, 1.2);
                ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
                ctx.fillRect(bx - 1, by - 1, 1, 1);
            }

            // 7. Rotating Bar Stools lined along outer service edge (VIP gets Royal Crimson Velvet & Gold)
            const stoolY = isNorth ? (p.y + barH + 6) : (p.y - 6);
            const stoolCount = Math.max(2, Math.floor((p.w - 30) / 28));
            const stoolStep = (p.w - 30) / (stoolCount + 1);
            for (let i = 1; i <= stoolCount; i++) {
                const stoolX = p.x + 18 + i * stoolStep;
                // Pedestal Stand shadow & bar
                ctx.strokeStyle = isVipBar ? '#d97706' : '#64748b';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(stoolX, p.y + barH / 2);
                ctx.lineTo(stoolX, stoolY);
                ctx.stroke();

                // Leather/Velvet Cushion Top (VIP Bar gets Deep Royal Crimson Velvet Cushion `#881337`)
                ctx.fillStyle = isVipBar ? '#881337' : '#78350f';
                ctx.beginPath(); ctx.arc(stoolX, stoolY, 4.5, 0, Math.PI * 2); ctx.fill();
                ctx.strokeStyle = '#fbbf24'; // Brass Trim Ring
                ctx.lineWidth = 1.0;
                ctx.stroke();
            }

            ctx.restore();
            drawPropTagLabel(p);

        } else if (p.type === 'baggage_cart' || (isHotelLevel && (lbl.includes('BAGGAGE CART') || lbl.includes('LUGGAGE CART') || lbl.includes('行李车')))) {
            // Executive Grand Hotel Bellman Trolley (Birdcage Brass Baggage Cart)
            ctx.save();
            ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            // 1. Rubber-tired brass castor wheels at 4 corners
            const wheelSize = Math.max(4, Math.min(6, Math.min(p.w, p.h) * 0.22));
            ctx.fillStyle = '#0f172a'; // rubber tire
            ctx.fillRect(p.x, p.y, wheelSize, wheelSize);
            ctx.fillRect(p.x + p.w - wheelSize, p.y, wheelSize, wheelSize);
            ctx.fillRect(p.x, p.y + p.h - wheelSize, wheelSize, wheelSize);
            ctx.fillRect(p.x + p.w - wheelSize, p.y + p.h - wheelSize, wheelSize, wheelSize);
            ctx.fillStyle = '#f59e0b'; // brass hub
            ctx.fillRect(p.x + 1, p.y + 1, wheelSize - 2, wheelSize - 2);
            ctx.fillRect(p.x + p.w - wheelSize + 1, p.y + 1, wheelSize - 2, wheelSize - 2);
            ctx.fillRect(p.x + 1, p.y + p.h - wheelSize + 1, wheelSize - 2, wheelSize - 2);
            ctx.fillRect(p.x + p.w - wheelSize + 1, p.y + p.h - wheelSize + 1, wheelSize - 2, wheelSize - 2);

            // 2. Base platform deck: Rich Crimson Velvet Carpet
            const deckPad = 2;
            ctx.fillStyle = '#881337'; // Deep hotel velvet crimson
            ctx.fillRect(p.x + deckPad, p.y + deckPad, p.w - deckPad * 2, p.h - deckPad * 2);

            // 3. Heavy Polished Brass Bumper Rail
            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 2.0;
            ctx.strokeRect(p.x + deckPad, p.y + deckPad, p.w - deckPad * 2, p.h - deckPad * 2);

            // Inner gold trim thread
            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(p.x + deckPad + 2, p.y + deckPad + 2, p.w - deckPad * 2 - 4, p.h - deckPad * 2 - 4);

            // 4. Stacked Vintage Luxury Suitcases on the platform deck
            // Trunk 1 (Rich Mahogany Leather)
            ctx.fillStyle = '#78350f';
            ctx.fillRect(p.x + 4, p.y + 4, p.w * 0.44, p.h - 8);
            ctx.strokeStyle = '#b45309';
            ctx.lineWidth = 1;
            ctx.strokeRect(p.x + 4, p.y + 4, p.w * 0.44, p.h - 8);
            ctx.fillStyle = '#d97706';
            ctx.fillRect(p.x + 4 + p.w * 0.18, p.y + 4, p.w * 0.08, p.h - 8);

            // Suitcase 2 (Deep Navy Blue)
            ctx.fillStyle = '#1e3a8a';
            ctx.fillRect(p.x + p.w * 0.51, p.y + 5, p.w * 0.42, p.h - 10);
            ctx.strokeStyle = '#3b82f6';
            ctx.lineWidth = 1;
            ctx.strokeRect(p.x + p.w * 0.51, p.y + 5, p.w * 0.42, p.h - 10);

            // 5. Birdcage Canopy Tubular Brass Frame (Top-down view)
            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = 2.0;
            ctx.beginPath();
            ctx.moveTo(p.x + p.w / 2, p.y + 2);
            ctx.lineTo(p.x + p.w / 2, p.y + p.h - 2);
            ctx.moveTo(p.x + 2, p.y + p.h / 2);
            ctx.lineTo(p.x + p.w - 2, p.y + p.h / 2);
            ctx.stroke();

            // Corner vertical brass support posts
            ctx.fillStyle = '#fde047';
            ctx.beginPath(); ctx.arc(p.x + 3, p.y + 3, 2, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(p.x + p.w - 3, p.y + 3, 2, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(p.x + 3, p.y + p.h - 3, 2, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(p.x + p.w - 3, p.y + p.h - 3, 2, 0, Math.PI * 2); ctx.fill();

            // Center Top Ring / Finial Knob
            ctx.fillStyle = '#f59e0b';
            ctx.beginPath(); ctx.arc(p.x + p.w / 2, p.y + p.h / 2, 3, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#fef08a';
            ctx.beginPath(); ctx.arc(p.x + p.w / 2, p.y + p.h / 2, 1.2, 0, Math.PI * 2); ctx.fill();

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isTrainLevel && (p.type === 'holo_screen' || lbl.includes('HOLO SCREEN') || lbl.includes('HOLO_SCREEN') || (p.type === 'display_cabinet' && lbl.includes('HOLO')))) {
            // High-Tech Futuristic Holographic Command & Telemetry Display Screen (全息战术/列车监控大屏)
            ctx.save();
            const isFacingUp = p.facing === 'up' || (!p.facing && p.y > 100);

            // 1. Drop shadow
            ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            // 2. Carbon-fiber / dark titanium alloy outer chassis
            ctx.fillStyle = '#0b1329';
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#1e293b';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // Solid Wall Backing Frame
            ctx.fillStyle = '#020617';
            if (isFacingUp) {
                // Back frame attached to South wall (BOTTOM)
                ctx.fillRect(p.x, p.y + p.h - 4, p.w, 4);
                ctx.fillStyle = '#334155'; ctx.fillRect(p.x + 1, p.y + p.h - 4, p.w - 2, 1);
            } else {
                // Back frame attached to North wall (TOP)
                ctx.fillRect(p.x, p.y, p.w, 4);
                ctx.fillStyle = '#334155'; ctx.fillRect(p.x + 1, p.y + 3, p.w - 2, 1);
            }

            // 3. Screen Glass Surface & Bezel
            const scrX = p.x + 3;
            const scrY = isFacingUp ? (p.y + 1) : (p.y + 4);
            const scrW = p.w - 6;
            const scrH = p.h - 5;

            // Deep cyan-black screen glass backdrop
            ctx.fillStyle = '#041d2d';
            ctx.fillRect(scrX, scrY, scrW, scrH);

            // Glowing cyan screen grid background
            ctx.strokeStyle = 'rgba(6, 182, 212, 0.22)';
            ctx.lineWidth = 0.5;
            for (let gx = scrX + 4; gx < scrX + scrW; gx += 8) {
                ctx.beginPath(); ctx.moveTo(gx, scrY); ctx.lineTo(gx, scrY + scrH); ctx.stroke();
            }
            for (let gy = scrY + 3; gy < scrY + scrH; gy += 5) {
                ctx.beginPath(); ctx.moveTo(scrX, gy); ctx.lineTo(scrX + scrW, gy); ctx.stroke();
            }

            // 4. Dynamic Holographic Telemetry & Waveform Visuals
            // Real-time train speed sine-wave waveform
            ctx.strokeStyle = '#22d3ee'; // Bright neon cyan wave
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            const waveY = scrY + scrH * 0.5;
            for (let wx = 0; wx <= scrW - 8; wx += 2) {
                const wy = waveY + Math.sin(wx * 0.35) * (scrH * 0.24);
                if (wx === 0) ctx.moveTo(scrX + 4 + wx, wy);
                else ctx.lineTo(scrX + 4 + wx, wy);
            }
            ctx.stroke();

            // Status indicator blocks (Green OK, Amber Warning dots)
            ctx.fillStyle = '#10b981'; // Green status block
            ctx.fillRect(scrX + 4, isFacingUp ? (scrY + scrH - 5) : (scrY + 2), 6, 3);
            ctx.fillStyle = '#f59e0b'; // Amber warning block
            ctx.fillRect(scrX + 12, isFacingUp ? (scrY + scrH - 5) : (scrY + 2), 4, 3);
            ctx.fillStyle = '#38bdf8'; // Cyan data block
            ctx.fillRect(scrX + 18, isFacingUp ? (scrY + scrH - 5) : (scrY + 2), 8, 3);

            // Holographic data bars on right side
            ctx.fillStyle = '#06b6d4';
            ctx.fillRect(scrX + scrW - 12, scrY + 3, 8, 2);
            ctx.fillRect(scrX + scrW - 14, scrY + 7, 10, 2);
            ctx.fillRect(scrX + scrW - 10, scrY + 11, 6, 2);

            // 5. Laser Holographic Emitter Array Strip facing corridor
            ctx.fillStyle = '#06b6d4'; // Glowing cyan laser projector bar
            const projY = isFacingUp ? scrY : (scrY + scrH - 2);
            ctx.fillRect(scrX + 2, projY, scrW - 4, 1.8);

            // Projector Lens Dots (3 LED lenses)
            ctx.fillStyle = '#a5f3fc';
            ctx.fillRect(scrX + scrW * 0.2, projY, 3, 1.8);
            ctx.fillRect(scrX + scrW * 0.5, projY, 3, 1.8);
            ctx.fillRect(scrX + scrW * 0.8, projY, 3, 1.8);

            // Glass Surface Glare / Reflection Line
            ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
            ctx.beginPath();
            ctx.moveTo(scrX, scrY);
            ctx.lineTo(scrX + scrW * 0.35, scrY);
            ctx.lineTo(scrX, scrY + scrH);
            ctx.closePath();
            ctx.fill();

            // Outer Metallic Bezel Trim
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 1;
            ctx.strokeRect(scrX, scrY, scrW, scrH);

            ctx.restore();
            drawPropTagLabel(p);

        } else if (p.type === 'display_cabinet' || lbl.includes('DISPLAY CABINET') || lbl.includes('SHOWCASE') || lbl.includes('VIP DISPLAY')) {
            // Luxury Executive Glass Display Showcase for VIP Salon / Hotel (顶级高透玻璃珍品展柜)
            ctx.save();
            // 1. Soft Realistic Drop Shadow
            ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            // 2. Rich Polished Mahogany Wooden Casing Base
            ctx.fillStyle = '#241202'; // Deep mahogany
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#d97706'; // Polished gold brass trim
            ctx.lineWidth = 1.6;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // 3. Midnight Royal Navy Velvet Display Lining
            const pad = 2.5;
            const vx = p.x + pad;
            const vy = p.y + pad;
            const vw = p.w - pad * 2;
            const vh = p.h - pad * 2;
            ctx.fillStyle = '#0a1426'; // Deep midnight velvet
            ctx.fillRect(vx, vy, vw, vh);

            // 4. Concealed Warm LED Showcase Spotlights (Glowing from top inner edge)
            const ledGrad = ctx.createLinearGradient(vx, vy, vx, vy + vh);
            ledGrad.addColorStop(0, 'rgba(254, 240, 138, 0.45)');
            ledGrad.addColorStop(0.5, 'rgba(254, 240, 138, 0.18)');
            ledGrad.addColorStop(1, 'rgba(254, 240, 138, 0.03)');
            ctx.fillStyle = ledGrad;
            ctx.fillRect(vx, vy, vw, vh);

            // 5. Curated Luxury Treasures on the Velvet Display Bed:
            // Item A: Left - Vintage Grand Cru Champagne in Brass Presentation Cradle
            const botW = Math.max(3, vw * 0.16);
            const botX = vx + vw * 0.14;
            const botY = vy + vh * 0.5;
            // Brass presentation cradle
            ctx.strokeStyle = '#d97706'; ctx.lineWidth = 1;
            ctx.strokeRect(botX - 1, botY - 3.5, botW + 2, 7);
            // Emerald green glass bottle
            ctx.fillStyle = '#064e3b';
            ctx.fillRect(botX, botY - 2.5, botW, 5);
            // Golden foil neck
            ctx.fillStyle = '#fbbf24';
            ctx.fillRect(botX + botW - 2.5, botY - 1.5, 2.5, 3);
            // Vintage label
            ctx.fillStyle = '#fef08a';
            ctx.fillRect(botX + 1, botY - 1.5, Math.max(1, botW - 4), 3);

            // Item B: Center - Open Jeweler's Velvet Presentation Box with Luxury Gold Watch
            const boxW = Math.max(7, vw * 0.26);
            const boxH = Math.max(5, vh * 0.65);
            const boxX = vx + vw * 0.5 - boxW / 2;
            const boxY = vy + vh * 0.5 - boxH / 2;
            // Burgundy velvet box
            ctx.fillStyle = '#450a0a';
            ctx.fillRect(boxX, boxY, boxW, boxH);
            ctx.strokeStyle = '#991b1b'; ctx.lineWidth = 0.8;
            ctx.strokeRect(boxX, boxY, boxW, boxH);
            // Gleaming gold chronograph watch dial
            ctx.fillStyle = '#fbbf24';
            ctx.beginPath();
            ctx.arc(boxX + boxW / 2, boxY + boxH / 2, Math.min(3, boxH * 0.35), 0, Math.PI * 2);
            ctx.fill();
            // Diamond glint sparkle in center
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(boxX + boxW / 2 - 0.5, boxY + boxH / 2 - 0.5, 1.2, 1.2);

            // Item C: Right - Crystal Decanter / Faceted Trophy catching the light
            const tropX = vx + vw * 0.82;
            const tropY = vy + vh * 0.5;
            ctx.fillStyle = '#fbbf24'; // Solid gold award trophy
            ctx.beginPath();
            ctx.arc(tropX, tropY, Math.min(3.2, vh * 0.32), 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 0.8;
            ctx.stroke();

            // 6. Ultra-Clear Tempered Crystal Glass Cover with Crystalline Edge
            ctx.fillStyle = 'rgba(224, 242, 254, 0.16)';
            ctx.fillRect(vx, vy, vw, vh);
            ctx.strokeStyle = 'rgba(186, 230, 253, 0.7)';
            ctx.lineWidth = 1;
            ctx.strokeRect(vx, vy, vw, vh);

            // 7. Dynamic Diagonal Glass Reflections across Showcase Top
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(vx + 2, vy + 2);
            ctx.lineTo(vx + vw * 0.45, vy + vh - 2);
            ctx.stroke();

            ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(vx + 6, vy + 2);
            ctx.lineTo(vx + vw * 0.55, vy + vh - 2);
            ctx.stroke();

            // 8. Polished Brass Retention Corner Brackets
            ctx.fillStyle = '#fbbf24';
            const clipSz = 2;
            ctx.fillRect(p.x + 1, p.y + 1, clipSz, clipSz);
            ctx.fillRect(p.x + p.w - 1 - clipSz, p.y + 1, clipSz, clipSz);
            ctx.fillRect(p.x + 1, p.y + p.h - 1 - clipSz, clipSz, clipSz);
            ctx.fillRect(p.x + p.w - 1 - clipSz, p.y + p.h - 1 - clipSz, clipSz, clipSz);

            ctx.restore();
            drawPropTagLabel(p);

        } else if (p.type === 'key_rack' || lbl.includes('KEY RACK') || lbl.includes('KEY CABINET') || lbl.includes('CONCIERGE KEY')) {
            // Grand Hotel Front Desk Concierge Room Key & Mail Cabinet
            ctx.save();
            ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            // Rich mahogany cabinet backing
            ctx.fillStyle = '#2c1a04';
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#d97706'; 
            ctx.lineWidth = 1.8;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // Top Header: Engraved Brass Plate "KEYS"
            const headerH = Math.min(6, p.h * 0.25);
            ctx.fillStyle = '#b45309';
            ctx.fillRect(p.x + 2, p.y + 2, p.w - 4, headerH);
            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(p.x + 2, p.y + 2, p.w - 4, headerH);

            // Pigeonhole grid for Room Keys
            const gridY = p.y + 2 + headerH + 1;
            const gridH = p.h - headerH - 5;
            const cols = Math.max(2, Math.floor((p.w - 4) / 5));
            const rows = Math.max(2, Math.floor(gridH / 5));
            const cellW = (p.w - 4) / cols;
            const cellH = gridH / rows;

            for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols; c++) {
                    const cx = p.x + 2 + c * cellW;
                    const cy = gridY + r * cellH;
                    
                    ctx.fillStyle = '#1c0f03';
                    ctx.fillRect(cx + 0.5, cy + 0.5, cellW - 1, cellH - 1);
                    ctx.strokeStyle = '#543f33';
                    ctx.lineWidth = 0.5;
                    ctx.strokeRect(cx + 0.5, cy + 0.5, cellW - 1, cellH - 1);

                    if ((r + c * 2) % 3 !== 0) {
                        ctx.fillStyle = '#fbbf24';
                        ctx.fillRect(cx + cellW * 0.3, cy + cellH * 0.2, 1.5, Math.max(2, cellH * 0.5));
                        ctx.fillStyle = '#dc2626';
                        ctx.fillRect(cx + cellW * 0.5, cy + cellH * 0.3, 2, Math.max(2, cellH * 0.4));
                    }
                }
            }
            ctx.restore();
            drawPropTagLabel(p);

        } else if (p.type === 'luggage_stack' || lbl.includes('LUGGAGE STACK') || lbl.includes('行李堆叠') || lbl.includes('LUGGAGE RACK') || lbl.includes('行李架')) {
            // High-fidelity Tiered Luggage Rack & Travel Bags (酒店行李架/列车行李架与高级旅行拉杆箱)
            ctx.save();
            ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            // Frame Base Structure: Rich mahogany with polished brass for hotel, slate steel for train
            ctx.fillStyle = isHotelLevel ? '#3b1d0c' : '#1e293b';
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = isHotelLevel ? '#d97706' : '#64748b';
            ctx.lineWidth = 1.3;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // Metallic / Brass rack slats
            ctx.strokeStyle = isHotelLevel ? '#b45309' : '#94a3b8';
            ctx.lineWidth = 0.8;
            for (let sy = p.y + 3; sy < p.y + p.h - 2; sy += 4) {
                ctx.beginPath();
                ctx.moveTo(p.x + 2, sy);
                ctx.lineTo(p.x + p.w - 2, sy);
                ctx.stroke();
            }

            // Multiple Stored Luggage Suitcases & Travel Bags
            // Suitcase 1: Rich Crimson/Burgundy Hard-shell Spinner (Left)
            ctx.fillStyle = '#991b1b'; // Crimson / Burgundy Red
            ctx.beginPath();
            ctx.roundRect(p.x + 3, p.y + 2, Math.max(4, p.w * 0.42), p.h - 4, 3);
            ctx.fill();
            ctx.strokeStyle = '#f87171';
            ctx.lineWidth = 0.8;
            ctx.stroke();

            // Corner protectors & Handle for Suitcase 1
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(p.x + 2, p.y + p.h / 2 - 3, 2, 6); // Handle
            ctx.fillStyle = isHotelLevel ? '#fbbf24' : '#cbd5e1'; // Brass / Silver corner caps
            ctx.fillRect(p.x + 4, p.y + 3, 2.5, 2.5);
            ctx.fillRect(p.x + 4, p.y + p.h - 5.5, 2.5, 2.5);

            // Suitcase 2: Navy Tactical Duffel / Luxury Leather Bag (Right)
            const s2x = p.x + p.w * 0.48;
            const s2w = p.w * 0.48;
            if (s2w > 6) {
                ctx.fillStyle = isHotelLevel ? '#78350f' : '#1e3a8a'; // Rich saddle leather for hotel, navy for train
                ctx.beginPath();
                ctx.roundRect(s2x, p.y + 2, s2w, p.h - 4, 3);
                ctx.fill();
                ctx.strokeStyle = isHotelLevel ? '#d97706' : '#60a5fa';
                ctx.lineWidth = 0.8;
                ctx.stroke();

                // Leather straps across duffel
                ctx.strokeStyle = isHotelLevel ? '#451a03' : '#b45309'; // Tan / dark leather straps
                ctx.lineWidth = 1.2;
                ctx.beginPath();
                ctx.moveTo(s2x + s2w * 0.3, p.y + 2);
                ctx.lineTo(s2x + s2w * 0.3, p.y + p.h - 2);
                ctx.moveTo(s2x + s2w * 0.7, p.y + 2);
                ctx.lineTo(s2x + s2w * 0.7, p.y + p.h - 2);
                ctx.stroke();

                // Buckle accents
                ctx.fillStyle = '#fbbf24';
                ctx.fillRect(s2x + s2w * 0.3 - 1, p.y + p.h / 2 - 1, 2, 2);
                ctx.fillRect(s2x + s2w * 0.7 - 1, p.y + p.h / 2 - 1, 2, 2);
            }

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isSubwayLevel && (p.type === 'conveyor' || lbl.includes('TRAIN') || p.type === 'train')) {
            // === 关卡 5 地铁列车：高辨识度现代不锈钢客运地铁 (Clean & Recognizable Subway Train) ===
            ctx.save();
            const isNorthbound = (p.y < ((typeof height !== 'undefined' ? height : 700) * 0.5) || lbl.includes('NORTHBOUND'));

            // 1. 轨道与枕木道床 (Clean Steel Rails & Sleepers Track Bed)
            const trackX = p.x - 12;
            const trackW = p.w + 24;
            const trackY = p.y;
            const trackH = p.h;

            // 深色道床底座
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(trackX, trackY + 2, trackW, trackH - 4);

            // 轨枕 (Sleepers)
            ctx.fillStyle = '#334155';
            for (let sx = trackX + 2; sx < trackX + trackW - 2; sx += 12) {
                ctx.fillRect(sx, trackY + 2, 4, trackH - 4);
            }

            // 两根平行的明亮钢轨 (Parallel Silver Steel Rails)
            ctx.fillStyle = '#94a3b8';
            ctx.fillRect(trackX, trackY + 4, trackW, 2);
            ctx.fillRect(trackX, trackY + trackH - 6, trackW, 2);
            ctx.fillStyle = '#f8fafc';
            ctx.fillRect(trackX, trackY + 4.5, trackW, 0.8);
            ctx.fillRect(trackX, trackY + trackH - 5.5, trackW, 0.8);

            // 站台侧黄色安全警示盲道线
            const platEdgeY = isNorthbound ? (p.y + p.h + 1) : (p.y - 3);
            ctx.fillStyle = '#f59e0b';
            ctx.fillRect(p.x - 6, platEdgeY, p.w + 12, 2);

            // 2. 双节编组车体结构 (2-Car Articulated Train Body)
            const midX = p.x + p.w / 2;
            const gangwayW = 12;
            const carW = (p.w - gangwayW - 8) / 2;
            const car1X = p.x + 4;
            const car2X = midX + gangwayW / 2;
            const carY = p.y + 3;
            const carH = p.h - 6;

            // 车底深色投影
            ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.fillRect(car1X + 2, carY + 2, carW, carH);
            ctx.fillRect(car2X + 2, carY + 2, carW, carH);

            // 中央黑色铰接折棚风挡 (Gangway Connection)
            ctx.fillStyle = '#111827';
            ctx.fillRect(midX - gangwayW / 2, carY + 2, gangwayW, carH - 4);
            ctx.strokeStyle = '#475569';
            ctx.lineWidth = 1;
            for (let gx = midX - gangwayW / 2 + 2; gx < midX + gangwayW / 2; gx += 3) {
                ctx.beginPath();
                ctx.moveTo(gx, carY + 2);
                ctx.lineTo(gx, carY + carH - 2);
                ctx.stroke();
            }

            // 3. 绘制两节高辨识度车厢 (Car 1 and Car 2)
            const cars = [
                {
                    x: car1X, w: carW,
                    isLeading: !isNorthbound, // 南行车西端为车头
                    isTrailing: isNorthbound
                },
                {
                    x: car2X, w: carW,
                    isLeading: isNorthbound,  // 北行车东端为车头
                    isTrailing: !isNorthbound
                }
            ];

            cars.forEach((car) => {
                // 车体亮银/拉丝不锈钢底色 (Bright Silver-Grey Metro Car Body)
                const bodyGrad = ctx.createLinearGradient(car.x, carY, car.x, carY + carH);
                bodyGrad.addColorStop(0.0, '#cbd5e1');
                bodyGrad.addColorStop(0.2, '#f1f5f9');
                bodyGrad.addColorStop(0.5, '#e2e8f0');
                bodyGrad.addColorStop(0.8, '#f1f5f9');
                bodyGrad.addColorStop(1.0, '#94a3b8');
                ctx.fillStyle = bodyGrad;

                // 车头车尾圆角区分
                let noseRadius = 3;
                if (car.isLeading) {
                    const isFacingRight = isNorthbound;
                    ctx.beginPath();
                    ctx.roundRect(car.x, carY, car.w, carH, isFacingRight ? [3, 8, 8, 3] : [8, 3, 3, 8]);
                    ctx.fill();
                } else if (car.isTrailing) {
                    const isFacingRight = !isNorthbound;
                    ctx.beginPath();
                    ctx.roundRect(car.x, carY, car.w, carH, isFacingRight ? [3, 6, 6, 3] : [6, 3, 3, 6]);
                    ctx.fill();
                } else {
                    ctx.beginPath();
                    ctx.roundRect(car.x, carY, car.w, carH, 3);
                    ctx.fill();
                }

                // 车身边框 (Clean Outline)
                ctx.strokeStyle = '#334155';
                ctx.lineWidth = 1.2;
                ctx.stroke();

                // 标志性 2 号线亮蓝涂装腰线 (Iconic Blue Metro Livery Stripe)
                const stripeH = 3.5;
                const stripeY = carY + (carH - stripeH) / 2;
                ctx.fillStyle = '#0284c7';
                ctx.fillRect(car.x + (car.isLeading && !isNorthbound ? 6 : 2), stripeY, car.w - 8, stripeH);
                ctx.fillStyle = '#38bdf8';
                ctx.fillRect(car.x + (car.isLeading && !isNorthbound ? 6 : 2), stripeY + 1, car.w - 8, 1.2);

                // 车顶空调散热机组 (Rooftop AC Units)
                const acW = car.w * 0.35;
                const acX = car.x + (car.w - acW) / 2;
                ctx.fillStyle = '#94a3b8';
                ctx.fillRect(acX, carY + 3, acW, carH - 6);
                ctx.strokeStyle = '#475569';
                ctx.lineWidth = 0.8;
                ctx.strokeRect(acX, carY + 3, acW, carH - 6);
                // 散热格栅
                ctx.fillStyle = '#475569';
                for (let ax = acX + 3; ax < acX + acW - 3; ax += 4) {
                    ctx.fillRect(ax, carY + 4.5, 2, carH - 9);
                }

                // 车窗排布：清晰易认的深色客室侧窗 (Clear Rhythmic Passenger Windows)
                const numWins = 6;
                const winW = 10;
                const winH = 3.2;
                const winSpacing = (car.w - 24) / (numWins - 1);

                for (let wi = 0; wi < numWins; wi++) {
                    const wx = car.x + 12 + wi * winSpacing - winW / 2;
                    // 上排窗 (North Windows)
                    ctx.fillStyle = '#0f172a';
                    ctx.fillRect(wx, carY + 1.2, winW, winH);
                    ctx.fillStyle = '#38bdf8';
                    ctx.fillRect(wx + 1, carY + 1.5, winW - 2, 0.8);

                    // 下排窗 (South Windows)
                    ctx.fillStyle = '#0f172a';
                    ctx.fillRect(wx, carY + carH - winH - 1.2, winW, winH);
                    ctx.fillStyle = '#38bdf8';
                    ctx.fillRect(wx + 1, carY + carH - 2.3, winW - 2, 0.8);
                }

                // 客室双开车门 (Passenger Sliding Doors with Yellow Safety Edge)
                const doorPositions = [car.x + car.w * 0.28, car.x + car.w * 0.72];
                doorPositions.forEach((dx) => {
                    const doorY = isNorthbound ? (carY + carH - 3.5) : carY;
                    ctx.fillStyle = '#f59e0b';
                    ctx.fillRect(dx - 6, doorY, 12, 3.5);
                    ctx.fillStyle = '#0f172a';
                    ctx.fillRect(dx - 5, isNorthbound ? doorY + 0.8 : doorY, 10, 2.7);
                    // 门缝
                    ctx.fillStyle = '#f1f5f9';
                    ctx.fillRect(dx - 0.5, doorY, 1, 3.5);
                });

                // 车头驾驶室与车灯 (Cab Windshield & Headlights / Taillights)
                if (car.isLeading) {
                    const isFacingRight = isNorthbound;
                    const noseX = isFacingRight ? (car.x + car.w - 9) : car.x;
                    
                    // 挡风玻璃 (Windshield)
                    ctx.fillStyle = '#0f172a';
                    ctx.beginPath();
                    ctx.roundRect(isFacingRight ? noseX + 1 : noseX + 3, carY + 3, 5, carH - 6, [2, 2, 2, 2]);
                    ctx.fill();
                    ctx.fillStyle = '#38bdf8';
                    ctx.fillRect(isFacingRight ? noseX + 2 : noseX + 4, carY + 4, 3, carH - 8);

                    // 前照大灯 (Bright White/Cyan Headlights)
                    const hlX = isFacingRight ? (car.x + car.w - 3) : car.x + 0.5;
                    ctx.fillStyle = '#ffffff';
                    ctx.shadowColor = '#38bdf8';
                    ctx.shadowBlur = 6;
                    ctx.fillRect(hlX, carY + 3.5, 2.5, 3.5);
                    ctx.fillRect(hlX, carY + carH - 7, 2.5, 3.5);
                    ctx.shadowBlur = 0;

                } else if (car.isTrailing) {
                    const isFacingRight = !isNorthbound;
                    const tlX = isFacingRight ? (car.x + car.w - 3) : car.x + 0.5;
                    // 红色车尾灯 (Ruby Red Taillights)
                    ctx.fillStyle = '#ef4444';
                    ctx.shadowColor = '#ef4444';
                    ctx.shadowBlur = 5;
                    ctx.fillRect(tlX, carY + 3.5, 2.5, 3.5);
                    ctx.fillRect(tlX, carY + carH - 7, 2.5, 3.5);
                    ctx.shadowBlur = 0;
                }
            });

            // 4. 清晰的车身路线编号标识 (Clean Train Livery Text)
            const routeText = isNorthbound ? "METRO LINE 2 ➔ NORTHBOUND" : "METRO LINE 2 ➔ SOUTHBOUND";
            ctx.font = 'bold 8px monospace';
            ctx.fillStyle = '#0369a1';
            ctx.textAlign = 'center';
            ctx.fillText(routeText, p.x + p.w / 2, carY + carH / 2 + 2.8);

            ctx.restore();
            drawPropTagLabel(p);

        } else if (lbl.includes('TV') || lbl.includes('TELEVISION')) {
            // High-fidelity wall-mounted TV
            ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
            ctx.fillRect(p.x + 2, p.y + 2, p.w, p.h);

            ctx.fillStyle = '#0f172a'; // Matte black bezel
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#475569'; // Charcoal border
            ctx.lineWidth = 1.5;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // Glowing blue screen
            ctx.fillStyle = '#0f172a'; // Screen glass
            ctx.fillRect(p.x + 3, p.y + 3, p.w - 6, p.h - 6);
            
            const tvGrad = ctx.createLinearGradient(p.x + 3, p.y + 3, p.x + 3, p.y + p.h - 3);
            tvGrad.addColorStop(0, '#0284c7');
            tvGrad.addColorStop(0.5, '#06b6d4');
            tvGrad.addColorStop(1, '#0284c7');
            ctx.fillStyle = tvGrad;
            ctx.fillRect(p.x + 4, p.y + 4, p.w - 8, p.h - 8);

            // Reflection line
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(p.x + 4, p.y + 4);
            ctx.lineTo(p.x + p.w - 4, p.y + p.h - 4);
            ctx.stroke();

            // Status LED
            ctx.fillStyle = '#00FF66';
            ctx.beginPath();
            ctx.arc(p.x + p.w - 8, p.y + p.h - 6, 1.2, 0, Math.PI * 2);
            ctx.fill();

            drawPropTagLabel(p);

        } else if (p.type === 'conveyor' || lbl.includes('CAROUSEL') || lbl.includes('BELT')) {
            // 传送带 / 行李提取转盘细节 (Baggage Claim Carousel) - 精细化设计，参考安检 X-Ray 机高科技质感
            ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h); // 阴影

            // 1. 外部大框 (Dark Blue-Grey casing)
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#00CCFF';
            ctx.lineWidth = 1.8;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // 2. 两端驱动/控制金属端盖 (Control/Drive Housing at both ends, like X-Ray machine sides)
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(p.x, p.y, 8, p.h);
            ctx.fillRect(p.x + p.w - 8, p.y, 8, p.h);
            ctx.strokeStyle = '#00CCFF';
            ctx.lineWidth = 1;
            ctx.strokeRect(p.x, p.y, 8, p.h);
            ctx.strokeRect(p.x + p.w - 8, p.y, 8, p.h);

            // 3. 内部主皮带运行床 (Dark Core)
            ctx.fillStyle = '#09131a';
            ctx.fillRect(p.x + 10, p.y + 4, p.w - 20, p.h - 8);
            ctx.strokeStyle = 'rgba(0, 204, 255, 0.5)';
            ctx.strokeRect(p.x + 10, p.y + 4, p.w - 20, p.h - 8);

            // 4. 重复的细皮带缝隙/叶片纹理 (Finer conveyor slats, directly mirroring X-Ray scanning line pattern)
            ctx.strokeStyle = 'rgba(0, 204, 255, 0.4)';
            ctx.lineWidth = 1;
            for (let lx = p.x + 14; lx < p.x + p.w - 14; lx += 5) {
                ctx.beginPath();
                ctx.moveTo(lx, p.y + 4);
                ctx.lineTo(lx, p.y + p.h - 4);
                ctx.stroke();
            }

            // 5. 传送带中央金属隔离岛 (Central Metal Island inside the claim loop)
            const islandW = p.w * 0.55;
            const islandH = p.h * 0.35;
            const islandX = p.x + (p.w - islandW) / 2;
            const islandY = p.y + (p.h - islandH) / 2;
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(islandX, islandY, islandW, islandH);
            ctx.strokeStyle = '#00CCFF';
            ctx.lineWidth = 1.2;
            ctx.strokeRect(islandX, islandY, islandW, islandH);

            // 隔离岛内部细节
            ctx.fillStyle = '#07111a';
            ctx.fillRect(islandX + 3, islandY + 3, islandW - 6, islandH - 6);
            ctx.strokeStyle = 'rgba(0, 204, 255, 0.3)';
            ctx.strokeRect(islandX + 3, islandY + 3, islandW - 6, islandH - 6);

            // 6. 状态指示灯 (LED lights on side panels - Green & Red status)
            // 动力就绪指示
            ctx.fillStyle = '#00FF66';
            ctx.beginPath(); ctx.arc(p.x + 4, p.y + 6, 1.8, 0, Math.PI * 2); ctx.fill();
            // 载荷警示指示
            ctx.fillStyle = '#FF3344';
            ctx.beginPath(); ctx.arc(p.x + 4, p.y + p.h - 6, 1.8, 0, Math.PI * 2); ctx.fill();

            // 右侧端盖指示
            const pulseLight = (Date.now() % 800 < 400);
            ctx.fillStyle = pulseLight ? '#00CCFF' : 'rgba(0, 204, 255, 0.3)';
            ctx.beginPath(); ctx.arc(p.x + p.w - 4, p.y + p.h / 2, 2, 0, Math.PI * 2); ctx.fill();

            // 7. 转盘上的行李箱 (Suitcases) - 绘制极其精细的拉杆行李箱和背包
            if (p.w >= 80) {
                // 行李 A: 经典蓝皮箱 (含把手、拉杆与绑带)
                const bagAX = p.x + p.w * 0.18;
                const bagAY = p.y + p.h * 0.12;
                ctx.fillStyle = '#1e3a8a'; // 宝蓝色
                ctx.fillRect(bagAX, bagAY, 18, 11);
                ctx.strokeStyle = '#60a5fa';
                ctx.lineWidth = 1;
                ctx.strokeRect(bagAX, bagAY, 18, 11);
                // 行李箱把手 & 金属边角
                ctx.strokeStyle = '#94a3b8';
                ctx.beginPath(); ctx.moveTo(bagAX + 4, bagAY); ctx.lineTo(bagAX + 4, bagAY - 2); ctx.lineTo(bagAX + 14, bagAY - 2); ctx.lineTo(bagAX + 14, bagAY); ctx.stroke();
                ctx.fillStyle = '#60a5fa';
                ctx.fillRect(bagAX + 1, bagAY + 1, 2, 2);
                ctx.fillRect(bagAX + 15, bagAY + 1, 2, 2);
                // 箱体固定捆带 (Yellow luggage strap)
                ctx.fillStyle = '#FFCC00';
                ctx.fillRect(bagAX + 8, bagAY, 2.5, 11);

                // 行李 B: 艳丽紫皮箱
                const bagBX = p.x + p.w - 44;
                const bagBY = p.y + p.h - 22;
                ctx.fillStyle = '#701a75'; // 紫色
                ctx.fillRect(bagBX, bagBY, 18, 11);
                ctx.strokeStyle = '#f472b6';
                ctx.lineWidth = 1;
                ctx.strokeRect(bagBX, bagBY, 18, 11);
                // 行李箱拉杆
                ctx.strokeStyle = '#94a3b8';
                ctx.beginPath(); ctx.moveTo(bagBX + 4, bagBY + 11); ctx.lineTo(bagBX + 4, bagBY + 13); ctx.lineTo(bagBX + 14, bagBY + 13); ctx.lineTo(bagBX + 14, bagBY + 11); ctx.stroke();
                // 捆带
                ctx.fillStyle = '#00FF66';
                ctx.fillRect(bagBX + 9, bagBY, 2, 11);

                // 行理 C: 极具质感的军绿旅行袋 (Duffel Bag) (放在中间空白偏右处)
                const bagCX = p.x + p.w * 0.32;
                const bagCY = p.y + p.h * 0.58;
                ctx.fillStyle = '#14532d'; // 深绿色
                ctx.beginPath();
                ctx.roundRect(bagCX, bagCY, 16, 9, 3);
                ctx.fill();
                ctx.strokeStyle = '#4ade80';
                ctx.stroke();
                // 手提带
                ctx.strokeStyle = '#4ade80';
                ctx.beginPath();
                ctx.arc(bagCX + 8, bagCY, 4, Math.PI, 0);
                ctx.stroke();
            }

            // 8. 文字标识
            ctx.fillStyle = '#00CCFF';
            ctx.font = 'bold 9px monospace';
            ctx.fillText(p.label || "CAROUSEL", p.x + 12, p.y + p.h - 6, Math.max(10, p.w - 24));

        } else if (isAirportLevel && lbl.includes('FLIGHT BOARD')) {
            // === 关卡 1 机场大型中央航班信息告示大屏 (FIDS - Flight Information Display System) ===
            ctx.save();
            // 1. 地面安全清空边界虚线
            ctx.strokeStyle = 'rgba(234, 179, 8, 0.35)';
            ctx.lineWidth = 1;
            ctx.setLineDash([3, 2]);
            ctx.strokeRect(p.x - 3, p.y - 3, p.w + 6, p.h + 6);
            ctx.setLineDash([]);

            // 2. 基础落影
            ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.fillRect(p.x + 4, p.y + 4, p.w, p.h);

            // 3. 巨幅机箱大外框 (黑灰主体配青蓝高光)
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#00CCFF';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // 左右两侧结构承重支柱
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(p.x, p.y, 5, p.h);
            ctx.fillRect(p.x + p.w - 5, p.y, 5, p.h);
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(p.x, p.y, 5, p.h);
            ctx.strokeRect(p.x + p.w - 5, p.y, 5, p.h);

            // 4. 内部高分点阵大屏幕 (充分利用扩展尺寸，空间开阔)
            const scrX = p.x + 6;
            const scrY = p.y + 3;
            const scrW = p.w - 12;
            const scrH = p.h - 6;
            ctx.fillStyle = '#020617';
            ctx.fillRect(scrX, scrY, scrW, scrH);

            // 屏幕顶部蓝色标题栏 (DEPARTURES // 航班起飞)
            ctx.fillStyle = '#0369a1';
            ctx.fillRect(scrX, scrY, scrW, 11);
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(scrX, scrY + 10.4, scrW, 0.6);

            ctx.font = 'bold 6.5px monospace';
            ctx.fillStyle = '#ffffff';
            ctx.fillText("DEPARTURES 航班信息", scrX + 4, scrY + 8);

            // 实时时间与信号绿灯
            ctx.fillStyle = '#fbbf24';
            ctx.fillText("14:35", scrX + scrW - 28, scrY + 8);
            const blinkOn = (Math.floor(Date.now() / 600) % 2 === 0);
            ctx.fillStyle = blinkOn ? '#00FF66' : 'rgba(0, 255, 102, 0.3)';
            ctx.beginPath(); ctx.arc(scrX + scrW - 6, scrY + 5.5, 1.8, 0, Math.PI * 2); ctx.fill();

            // 航讯分列表头 (横向大幅排开，留足列间距)
            const colFlt = scrX + 4;
            const colTo = scrX + 38;
            const colGate = scrX + 68;
            const colStatus = scrX + 94;
            const headerY = scrY + 19;

            ctx.font = 'bold 6px monospace';
            ctx.fillStyle = '#94a3b8';
            ctx.fillText("FLIGHT", colFlt, headerY);
            ctx.fillText("TO", colTo, headerY);
            ctx.fillText("GATE", colGate, headerY);
            ctx.fillText("STATUS", colStatus, headerY);

            // 分割细线
            ctx.strokeStyle = 'rgba(71, 85, 105, 0.45)';
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(scrX + 3, scrY + 22.5);
            ctx.lineTo(scrX + scrW - 3, scrY + 22.5);
            ctx.stroke();

            // 多行真实感航班数据排版 (行高充裕，字母与字间距整齐疏朗，不拥挤)
            const flightRows = [
                { flt: 'CA981', to: 'JFK', gate: 'A12', st: 'BOARDING', col: '#00FF66' },
                { flt: 'JL086', to: 'HND', gate: 'B04', st: 'ON TIME', col: '#00FF66' },
                { flt: 'AF112', to: 'CDG', gate: 'A08', st: 'DELAYED', col: '#f87171' }
            ];

            // 隔行微弱底色斑马纹
            ctx.fillStyle = 'rgba(30, 41, 59, 0.35)';
            ctx.fillRect(scrX + 2, scrY + 32, scrW - 4, 8);

            ctx.font = 'bold 6.2px monospace';
            const rowYs = [scrY + 29.5, scrY + 38, scrY + 46.5];
            flightRows.forEach((row, idx) => {
                const ry = rowYs[idx];
                if (ry < scrY + scrH - 1) {
                    ctx.fillStyle = '#f8fafc';
                    ctx.fillText(row.flt, colFlt, ry);
                    ctx.fillStyle = '#38bdf8';
                    ctx.fillText(row.to, colTo, ry);
                    ctx.fillStyle = '#facc15';
                    ctx.fillText(row.gate, colGate, ry);
                    ctx.fillStyle = row.col;
                    ctx.fillText(row.st, colStatus, ry);
                }
            });

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isAirportLevel && lbl.includes('CHECK-IN')) {
            // 值机打票与登机柜台 (Check-in & Boarding Desk with equipment facing NORTH towards ground staff)
            ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            // Counter body
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#00FF66';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // 1. 值机电脑终端 (Check-in Computer Terminal facing NORTH towards staff)
            // Keyboard on North side
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(p.x + 5, p.y + 2.5, 11, 3.2);
            ctx.fillStyle = '#334155';
            ctx.fillRect(p.x + 6, p.y + 3.0, 9, 1.2);
            // Screen on South side facing North towards staff
            ctx.fillStyle = '#09131a';
            ctx.fillRect(p.x + 4.5, p.y + 6.8, 12, 4.2);
            ctx.strokeStyle = '#00FF66'; ctx.lineWidth = 0.8;
            ctx.strokeRect(p.x + 4.5, p.y + 6.8, 12, 4.2);
            ctx.fillStyle = '#00FF66';
            ctx.fillRect(p.x + 5.5, p.y + 7.2, 10, 1.4); // Green flight system data feed
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(p.x + 8.5, p.y + 11.2, 4, 1.5); // Stand neck and foot behind screen

            // 2. 行李称重托盘 (Baggage Scale)
            ctx.fillStyle = '#334155';
            ctx.fillRect(p.x + 22, p.y + 4, 28, p.h - 8);
            ctx.strokeStyle = '#00CCFF';
            ctx.strokeRect(p.x + 22, p.y + 4, 28, p.h - 8);
            ctx.fillStyle = '#0284c7';
            ctx.fillRect(p.x + 25, p.y + 6, 22, 1.5); // Scale conveyor roller strip
            ctx.fillRect(p.x + 25, p.y + 11, 22, 1.5);
            ctx.fillRect(p.x + 25, p.y + 16, 22, 1.5);

            // 3. 登机核验/文件夹板（签约板）- 夹子部分朝外(南侧)，文件部分朝内(北侧，面向地勤工作人员)
            const apClipX = p.x + 53;
            // Dark navy binder board
            ctx.fillStyle = '#1e3a8a';
            ctx.fillRect(apClipX, p.y + 3, 10, 14);
            // White boarding manifest paperwork sheet
            ctx.fillStyle = '#f8fafc';
            ctx.fillRect(apClipX + 1, p.y + 3.5, 8, 13);
            // Metallic chrome spring clip at the SOUTH edge (朝外 - 柜台外侧)
            ctx.fillStyle = '#cbd5e1';
            ctx.fillRect(apClipX + 2, p.y + 14.5, 6, 1.8);
            ctx.fillStyle = '#475569';
            ctx.fillRect(apClipX + 4, p.y + 14.8, 2, 0.8);
            // Flight header banner at outer side
            ctx.fillStyle = '#0284c7';
            ctx.fillRect(apClipX + 2, p.y + 13.0, 6, 0.8);
            // Passenger list lines (文件部分朝内，面向地勤人员阅读)
            ctx.fillStyle = '#94a3b8';
            ctx.fillRect(apClipX + 2, p.y + 11.2, 6, 0.6);
            ctx.fillRect(apClipX + 2, p.y + 9.5, 6, 0.6);
            ctx.fillRect(apClipX + 2, p.y + 7.8, 5, 0.6);
            // Gate clearance stamp & staff signature line at NORTH edge (朝内，工作人员执笔处)
            ctx.fillStyle = '#ef4444';
            ctx.beginPath();
            ctx.arc(apClipX + 3.5, p.y + 5.2, 1.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#2563eb';
            ctx.fillRect(apClipX + 5.5, p.y + 5.2, 2.5, 0.8);
            // Pen on right of clipboard, grip at North for staff
            ctx.fillStyle = '#2563eb';
            ctx.fillRect(apClipX + 10.5, p.y + 3.5, 1.2, 3.5);
            ctx.fillStyle = '#94a3b8';
            ctx.fillRect(apClipX + 10.5, p.y + 7.0, 1.2, 7);

            // 4. 登机广播与呼叫叫号终端 - 屏幕对着工作人员(北侧)
            const apTermX = p.x + 66.5;
            ctx.fillStyle = '#09101f';
            ctx.fillRect(apTermX, p.y + 3, 11.5, 14);

            // Call buttons & Numpad on NORTH side (朝内，地勤直接按压)
            ctx.fillStyle = '#10b981'; // Green "BOARDING CALL"
            ctx.fillRect(apTermX + 1.2, p.y + 3.8, 4, 2.4);
            ctx.fillStyle = '#f59e0b'; // Amber "PRIORITY CALL"
            ctx.fillRect(apTermX + 6.2, p.y + 3.8, 4, 2.4);
            ctx.fillStyle = '#334155'; // Keypad grid
            ctx.fillRect(apTermX + 1.2, p.y + 6.8, 9, 1.8);

            // Backlit digital queue / gate LCD display on SOUTH side (斜仰式屏幕，朝向北侧地勤人员眼睛)
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(apTermX + 1, p.y + 9.4, 9.5, 4.4);
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(apTermX + 1.5, p.y + 9.8, 8.5, 3.6);
            ctx.fillStyle = '#047857';
            ctx.fillRect(apTermX + 2, p.y + 10.3, 7.5, 2.6);
            ctx.fillStyle = '#34d399'; // Digital green gate queue indicator
            ctx.fillRect(apTermX + 2.5, p.y + 10.8, 4.5, 1.6);

            // Gooseneck announcement microphone curving NORTH towards ground agent
            ctx.strokeStyle = '#94a3b8';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(apTermX + 1, p.y + 9.0);
            ctx.quadraticCurveTo(apTermX - 3, p.y + 3, apTermX - 1.5, p.y - 2);
            ctx.stroke();
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(apTermX - 3, p.y - 4, 3, 2.2);
            ctx.fillStyle = '#22c55e';
            ctx.fillRect(apTermX - 3, p.y - 4, 3, 0.8);

            drawPropTagLabel(p);

        } else if (isAirportLevel && (lbl.includes('VIP BAR') || (lbl.includes('BAR') && !lbl.includes('DUTY FREE')))) {
            // === 关卡 1 机场 VIP 休息室特等酒吧台 (Airport VIP Lounge Bar Counter - 半写实风，呼应值机柜台与行李转盘) ===
            ctx.save();
            // 1. 基础阴影
            ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            // 2. 柜体主体 (深板岩蓝黑基底 + 航空青蓝高光包边，与 CHECK-IN / CAROUSEL 统一)
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#00CCFF';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // 3. 咖啡与热饮机模块 (西侧，类似值机柜台上的终端设备)
            const coffeeX = p.x + 5;
            const coffeeY = p.y + 3;
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(coffeeX, coffeeY, 16, p.h - 6);
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(coffeeX, coffeeY, 16, p.h - 6);
            // 滴滤托盘与双指示灯
            ctx.fillStyle = '#334155';
            ctx.fillRect(coffeeX + 2, coffeeY + p.h - 11, 12, 3);
            ctx.fillStyle = '#00FF66';
            ctx.beginPath(); ctx.arc(coffeeX + 4, coffeeY + 4, 1.2, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#f59e0b';
            ctx.beginPath(); ctx.arc(coffeeX + 8, coffeeY + 4, 1.2, 0, Math.PI * 2); ctx.fill();
            // 2 只白瓷咖啡杯
            ctx.fillStyle = '#f8fafc';
            ctx.beginPath(); ctx.arc(coffeeX + 5, coffeeY + 11, 2, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(coffeeX + 11, coffeeY + 11, 2, 0, Math.PI * 2); ctx.fill();

            // 4. 中央酒轨凹槽与精品名酒 (类似转盘上的行李块，色彩分明半写实)
            const railX = p.x + 26;
            const railY = p.y + 4;
            const railW = 32;
            const railH = p.h - 8;
            ctx.fillStyle = '#09131a';
            ctx.fillRect(railX, railY, railW, railH);
            ctx.strokeStyle = 'rgba(0, 204, 255, 0.4)';
            ctx.lineWidth = 1;
            ctx.strokeRect(railX, railY, railW, railH);

            // 四款高辨识度方形/矩形酒瓶 (香槟绿、威士忌金、杜松子蓝、力娇红)
            const bottles = [
                { color: '#14532d', cap: '#f59e0b', x: railX + 3 },
                { color: '#d97706', cap: '#78350f', x: railX + 9 },
                { color: '#0284c7', cap: '#cbd5e1', x: railX + 15 },
                { color: '#dc2626', cap: '#f59e0b', x: railX + 21 }
            ];
            bottles.forEach(b => {
                ctx.fillStyle = b.color;
                ctx.fillRect(b.x, railY + 4, 4.5, 9);
                ctx.fillStyle = b.cap;
                ctx.fillRect(b.x + 1.2, railY + 1.5, 2, 2.5);
            });
            // 调酒杯与冰块
            ctx.fillStyle = '#38bdf8';
            ctx.beginPath(); ctx.arc(railX + 28, railY + 8, 2.5, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#f8fafc';
            ctx.fillRect(railX + 27.2, railY + 7.2, 1.4, 1.4);

            // 5. VIP 点单电脑屏幕 (东侧，造型呼应值机柜台屏幕)
            const posTermX = p.x + 63;
            const posTermY = p.y + 3.5;
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(posTermX, posTermY, 16, p.h - 7);
            ctx.strokeStyle = '#00FF66';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(posTermX, posTermY, 16, p.h - 7);
            // 屏幕绿字数据流
            ctx.fillStyle = '#00FF66';
            ctx.fillRect(posTermX + 2.5, posTermY + 3, 11, 2);
            ctx.fillRect(posTermX + 2.5, posTermY + 7, 8, 1.5);
            ctx.fillRect(posTermX + 2.5, posTermY + 11, 6, 1.5);

            // 6. 客人侧吧椅 (北侧/上方 3 把圆形吧椅，深海军蓝配银边，与机场主色调契合)
            const stoolY = p.y - 8;
            const stoolStep = (p.w - 24) / 2;
            for (let i = 0; i < 3; i++) {
                const sx = p.x + 12 + i * stoolStep;
                ctx.strokeStyle = '#64748b';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(sx, p.y);
                ctx.lineTo(sx, stoolY);
                ctx.stroke();

                ctx.fillStyle = '#1e3a8a';
                ctx.beginPath();
                ctx.arc(sx, stoolY, 4.5, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = '#38bdf8';
                ctx.stroke();
            }

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isAirportLevel && (lbl.includes('DUTY FREE') || (lbl.includes('KIOSK') && lbl.includes('DUTY')))) {
            // === 关卡 1 机场免税店展柜 (Duty Free Kiosk - 半写实风格，呼应值机柜台与转盘) ===
            ctx.save();
            // 1. 基础阴影
            ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            // 2. 柜体主体
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#00CCFF';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // 3. 双侧玻璃展橱 (左侧香水、右侧名表)
            const vitW = 16;
            const vitH = p.h - 8;
            // 左橱窗 (香氛展示)
            ctx.fillStyle = '#09131a';
            ctx.fillRect(p.x + 3, p.y + 4, vitW, vitH);
            ctx.strokeStyle = 'rgba(0, 204, 255, 0.4)';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(p.x + 3, p.y + 4, vitW, vitH);

            // 三瓶几何香水 (金色、青色、玫红)
            ctx.fillStyle = '#f59e0b';
            ctx.fillRect(p.x + 5, p.y + 10, 3.5, 6);
            ctx.fillStyle = '#cbd5e1';
            ctx.fillRect(p.x + 6, p.y + 8, 1.5, 2);

            ctx.fillStyle = '#0284c7';
            ctx.fillRect(p.x + 10, p.y + 9, 3.5, 7);
            ctx.fillStyle = '#cbd5e1';
            ctx.fillRect(p.x + 11, p.y + 7, 1.5, 2);

            ctx.fillStyle = '#ec4899';
            ctx.fillRect(p.x + 15, p.y + 11, 3, 5);
            ctx.fillStyle = '#f8fafc';
            ctx.fillRect(p.x + 15.5, p.y + 9.5, 2, 1.5);

            // 右橱窗 (腕表首饰展示)
            const rVitX = p.x + p.w - 3 - vitW;
            ctx.fillStyle = '#09131a';
            ctx.fillRect(rVitX, p.y + 4, vitW, vitH);
            ctx.strokeStyle = 'rgba(0, 204, 255, 0.4)';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(rVitX, p.y + 4, vitW, vitH);

            // 红色丝绒表盘底托
            ctx.fillStyle = '#7f1d1d';
            ctx.fillRect(rVitX + 2, p.y + 7, vitW - 4, vitH - 6);
            // 2 只精致圆形腕表 (金、银)
            ctx.fillStyle = '#fbbf24';
            ctx.beginPath(); ctx.arc(rVitX + 5.5, p.y + 13, 2.5, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#0f172a';
            ctx.beginPath(); ctx.arc(rVitX + 5.5, p.y + 13, 1.5, 0, Math.PI * 2); ctx.fill();

            ctx.fillStyle = '#cbd5e1';
            ctx.beginPath(); ctx.arc(rVitX + 11.5, p.y + 13, 2.5, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#0284c7';
            ctx.beginPath(); ctx.arc(rVitX + 11.5, p.y + 13, 1.5, 0, Math.PI * 2); ctx.fill();

            // 玻璃对角高光斜线 (呼应转盘和值机柜台风格)
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(p.x + 5, p.y + vitH + 2); ctx.lineTo(p.x + 15, p.y + 5);
            ctx.moveTo(rVitX + 3, p.y + vitH + 2); ctx.lineTo(rVitX + 13, p.y + 5);
            ctx.stroke();

            // 4. 中间收银扫码小立柱
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(p.x + 20, p.y + 5, 2, p.h - 10);
            ctx.fillStyle = '#00FF66';
            ctx.beginPath(); ctx.arc(p.x + 21, p.y + 9, 1.2, 0, Math.PI * 2); ctx.fill();

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isYachtLevel && (lbl.includes('BAR') || lbl.includes('DUTY FREE'))) {
            // 保留原有游艇酒吧台逻辑不变
            ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            // Luxury Yacht Bar Counter with Teak Wood, cocktails, and stools!
            ctx.fillStyle = '#7c2d12'; // Warm mahogany wood base
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#a16207'; // Polished gold/wood edge
            ctx.lineWidth = 1.8;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // Shiny polished countertop overlay
            ctx.fillStyle = 'rgba(251, 191, 36, 0.15)';
            ctx.fillRect(p.x + 2, p.y + 2, p.w - 4, p.h - 4);

            // Cocktail glasses / bottles on the counter
            // Cocktail A (Teal drink with lemon)
            ctx.fillStyle = '#06b6d4';
            ctx.beginPath(); ctx.arc(p.x + 12, p.y + p.h/2, 2.5, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#fef08a'; // lemon wedge
            ctx.fillRect(p.x + 14, p.y + p.h/2 - 2, 1.5, 1.5);

            // Cocktail B (Cherry red drink)
            ctx.fillStyle = '#f43f5e';
            ctx.beginPath(); ctx.arc(p.x + p.w - 12, p.y + p.h/2, 2.5, 0, Math.PI * 2); ctx.fill();

            // 3 Bar Stools aligned (either above or below the counter depending on Y coordinate!)
            const stoolsBelow = (p.y < 350);
            const stoolY = stoolsBelow ? (p.y + p.h + 8) : (p.y - 8);

            ctx.strokeStyle = '#94a3b8';
            ctx.lineWidth = 1;
            const stoolCount = 3;
            const stoolStep = p.w / (stoolCount + 1);
            for (let i = 1; i <= stoolCount; i++) {
                const stoolX = p.x + i * stoolStep;
                // Draw stool leg line
                ctx.beginPath();
                ctx.moveTo(stoolX, p.y + p.h / 2);
                ctx.lineTo(stoolX, stoolY);
                ctx.stroke();

                // Draw circular stool seat (luxury red leather)
                ctx.fillStyle = '#991b1b'; // Red leather seat
                ctx.beginPath();
                ctx.arc(stoolX, stoolY, 4.5, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = '#cbd5e1';
                ctx.stroke();
            }

            drawPropTagLabel(p);

        } else if (isAirportLevel && (lbl.includes('CARGO') || lbl.includes('CONTAINER'))) {
            // === 关卡 1 航空集装箱 (Aviation Cargo Container - 半写实风格，与转盘和值机台统一) ===
            ctx.save();
            // 1. 结构落影
            ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            // 2. 主体外壳 (下侧右下角具标志性 45° 异形切角)
            const chamfer = 8;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p.x + p.w, p.y);
            ctx.lineTo(p.x + p.w, p.y + p.h - chamfer);
            ctx.lineTo(p.x + p.w - chamfer, p.y + p.h);
            ctx.lineTo(p.x, p.y + p.h);
            ctx.closePath();

            // 纯粹的深板岩箱体 fill 与青蓝包边，与地图主体和谐统一
            ctx.fillStyle = '#1e293b';
            ctx.fill();
            ctx.strokeStyle = '#00CCFF';
            ctx.lineWidth = 1.5;
            ctx.stroke();

            // 3. 内部加强肋骨与格栅条纹 (直接呼应 CAROUSEL 传送带叶片线风格)
            ctx.strokeStyle = 'rgba(0, 204, 255, 0.35)';
            ctx.lineWidth = 1;
            for (let lx = p.x + 8; lx < p.x + p.w - 8; lx += 6) {
                ctx.beginPath();
                ctx.moveTo(lx, p.y + 3);
                ctx.lineTo(lx, p.y + p.h - (lx > p.x + p.w - chamfer - 2 ? chamfer : 3));
                ctx.stroke();
            }

            // 4. 货舱门加固横梁与黄色固定绑带 (黄色织带 + 黑色卡扣，与行李箱捆带材质同调)
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(p.x + 3, p.y + p.h / 2 - 2, p.w - 6, 4);
            ctx.fillStyle = '#FFCC00';
            ctx.fillRect(p.x + 8, p.y + p.h / 2 - 1, 14, 2);
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(p.x + 14, p.y + p.h / 2 - 2, 2.5, 4);

            // 5. 醒目航空喷码与状态铭牌 (类似转盘上的字样)
            ctx.fillStyle = '#00CCFF';
            ctx.font = 'bold 8px monospace';
            ctx.textAlign = 'left';
            ctx.fillText('AKE', p.x + 5, p.y + 11);

            // 琥珀色危险品菱形小标
            ctx.fillStyle = '#f59e0b';
            ctx.beginPath();
            const hx = p.x + p.w - 11;
            const hy = p.y + 10;
            ctx.moveTo(hx, hy - 3); ctx.lineTo(hx + 3, hy); ctx.lineTo(hx, hy + 3); ctx.lineTo(hx - 3, hy);
            ctx.closePath();
            ctx.fill();

            // 四角金属加固块
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(p.x + 1, p.y + 1, 3, 3);
            ctx.fillRect(p.x + p.w - 4, p.y + 1, 3, 3);
            ctx.fillRect(p.x + 1, p.y + p.h - 4, 3, 3);

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isAirportLevel && lbl.includes('X-RAY')) {
            // === 关卡 1 机场安检行李 X 光扫描机 (Airport Luggage X-Ray Inspection Scanner) ===
            ctx.save();
            // 1. 基础落影
            ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            // 2. 主体外壳框架 (深灰金属机身 + 护框高光)
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 1.4;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // 3. 贯通式传送滚轮导轨 (Pass-through Conveyor Roller Bed)
            const bedY = p.y + 5;
            const bedH = p.h - 10;
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(p.x + 2, bedY, p.w - 4, bedH);

            // 滚轴细纹
            ctx.strokeStyle = '#475569';
            ctx.lineWidth = 1;
            for (let rx = p.x + 4; rx < p.x + p.w - 4; rx += 5) {
                ctx.beginPath();
                ctx.moveTo(rx, bedY + 1);
                ctx.lineTo(rx, bedY + bedH - 1);
                ctx.stroke();
            }

            // 4. 中央重型铅屏蔽检测通道机舱 (Lead-shielded Inspection Chamber Tunnel)
            const tunW = p.w * 0.46;
            const tunX = p.x + (p.w - tunW) / 2;
            ctx.fillStyle = '#334155';
            ctx.fillRect(tunX, p.y + 2, tunW, p.h - 4);
            ctx.strokeStyle = '#00CCFF';
            ctx.lineWidth = 1.2;
            ctx.strokeRect(tunX, p.y + 2, tunW, p.h - 4);

            // 铅胶防辐射帘 (进出口黑色条状门帘)
            ctx.fillStyle = '#020617';
            ctx.fillRect(tunX, bedY, 3.5, bedH);
            ctx.fillRect(tunX + tunW - 3.5, bedY, 3.5, bedH);
            // 门帘分缝条纹
            ctx.strokeStyle = '#475569';
            ctx.lineWidth = 0.6;
            ctx.beginPath();
            ctx.moveTo(tunX + 1.8, bedY); ctx.lineTo(tunX + 1.8, bedY + bedH);
            ctx.moveTo(tunX + tunW - 1.8, bedY); ctx.lineTo(tunX + tunW - 1.8, bedY + bedH);
            ctx.stroke();

            // 5. 传送带上的行李物品塑料托盘 (Plastic Security Inspection Tray & Carry-on Bag)
            // 西侧进料塑料托盘 (深灰边框、浅底)
            const trayW = 12;
            const trayH = bedH - 4;
            const trayX = p.x + 3;
            const trayY = bedY + 2;
            ctx.fillStyle = '#94a3b8';
            ctx.fillRect(trayX, trayY, trayW, trayH);
            ctx.strokeStyle = '#cbd5e1';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(trayX, trayY, trayW, trayH);
            // 托盘内待检随身物品 (笔记本电脑与护照小件)
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(trayX + 2, trayY + 2, 7, trayH - 4);
            ctx.fillStyle = '#f59e0b';
            ctx.fillRect(trayX + 9.5, trayY + 3, 1.8, 3.5);

            // 6. 安检员双能 X 射线伪彩判图监视器工作台 (Operator LCD Monitor Display Console)
            // 位于机身北侧突出悬臂操作台
            const monW = 11;
            const monH = 6;
            const monX = tunX + tunW / 2 - monW / 2;
            const monY = p.y - 2;
            ctx.fillStyle = '#020617';
            ctx.fillRect(monX, monY, monW, monH);
            ctx.strokeStyle = '#00FF66';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(monX, monY, monW, monH);
            // 监视器屏幕上的橙色/青色双能 X 光成像 (有机物橙色 / 金属青蓝)
            ctx.fillStyle = '#ea580c';
            ctx.fillRect(monX + 1.5, monY + 1.5, 3.5, 3);
            ctx.fillStyle = '#00CCFF';
            ctx.fillRect(monX + 5.5, monY + 1.5, 4, 3);

            // 7. 机身指示灯与红色急停开关 (Indicator LEDs & E-Stop)
            ctx.fillStyle = '#00FF66'; // 绿色运行灯
            ctx.beginPath(); ctx.arc(tunX + 3, p.y + 3.5, 1.2, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#ef4444'; // 红色急停按钮
            ctx.beginPath(); ctx.arc(tunX + tunW - 3, p.y + 3.5, 1.4, 0, Math.PI * 2); ctx.fill();

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isAirportLevel && (lbl.includes('BAGGAGE CART') || lbl.includes('LUGGAGE CART') || (lbl.includes('BAGGAGE') && !lbl.includes('SIZER'))) && !lbl.includes('CAROUSEL')) {
            // === 关卡 1 机场行李手推车 (Baggage Carts - 半写实风格，直接复用转盘上的经典行李箱视觉语言) ===
            ctx.save();
            // 1. 停靠车位微弱地线
            ctx.strokeStyle = 'rgba(234, 179, 8, 0.35)';
            ctx.lineWidth = 1;
            ctx.setLineDash([3, 2]);
            ctx.strokeRect(p.x - 2, p.y - 2, p.w + 4, p.h + 4);
            ctx.setLineDash([]);

            // 2. 基础落影
            ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
            ctx.fillRect(p.x + 2, p.y + 3, p.w - 4, p.h - 2);

            // 3. 不锈钢手推车架 (与值机台、转盘风格协调)
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(p.x + 2, p.y + 2, p.w - 4, p.h - 4);
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 1.2;
            ctx.strokeRect(p.x + 2, p.y + 2, p.w - 4, p.h - 4);

            // 金属底板栅格线
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
            ctx.lineWidth = 0.8;
            for (let lx = p.x + 7; lx < p.x + p.w - 4; lx += 6) {
                ctx.beginPath();
                ctx.moveTo(lx, p.y + 4);
                ctx.lineTo(lx, p.y + p.h - 4);
                ctx.stroke();
            }

            // 西侧推车防滑红色握把与支架
            ctx.fillStyle = '#ef4444';
            ctx.fillRect(p.x, p.y + 4, 2.5, p.h - 8);
            ctx.fillStyle = '#94a3b8';
            ctx.fillRect(p.x + 2.5, p.y + 6, 1.5, 2);
            ctx.fillRect(p.x + 2.5, p.y + p.h - 8, 1.5, 2);

            // 4. 车载行李箱 (完全采用 CAROUSEL 上经典的半写实行李箱设计，高度统一！)
            // 行李 1: 经典宝蓝皮箱 (带把手与黄色捆带，与转盘箱子 100% 同款风格)
            const bag1X = p.x + 8;
            const bag1Y = p.y + 4;
            const bag1W = 16;
            const bag1H = 10;
            ctx.fillStyle = '#1e3a8a';
            ctx.fillRect(bag1X, bag1Y, bag1W, bag1H);
            ctx.strokeStyle = '#60a5fa';
            ctx.lineWidth = 1;
            ctx.strokeRect(bag1X, bag1Y, bag1W, bag1H);
            // 把手
            ctx.strokeStyle = '#94a3b8';
            ctx.beginPath();
            ctx.moveTo(bag1X + 3, bag1Y); ctx.lineTo(bag1X + 3, bag1Y - 1.5);
            ctx.lineTo(bag1X + 11, bag1Y - 1.5); ctx.lineTo(bag1X + 11, bag1Y);
            ctx.stroke();
            // 黄色固定捆带
            ctx.fillStyle = '#FFCC00';
            ctx.fillRect(bag1X + 7, bag1Y, 2.5, bag1H);

            // 行李 2: 艳丽紫红皮箱 (带把手与绿色捆带)
            const bag2X = p.x + 18;
            const bag2Y = p.y + 11;
            const bag2W = 14;
            const bag2H = 9;
            ctx.fillStyle = '#701a75';
            ctx.fillRect(bag2X, bag2Y, bag2W, bag2H);
            ctx.strokeStyle = '#f472b6';
            ctx.lineWidth = 1;
            ctx.strokeRect(bag2X, bag2Y, bag2W, bag2H);
            // 绿色捆带
            ctx.fillStyle = '#00FF66';
            ctx.fillRect(bag2X + 6, bag2Y, 2, bag2H);

            // 行李 3: 商务公文包 / 便携旅行袋 (棕色)
            const bag3X = p.x + 27;
            const bag3Y = p.y + 4;
            ctx.fillStyle = '#78350f';
            ctx.fillRect(bag3X, bag3Y, 10, 6);
            ctx.strokeStyle = '#d97706';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(bag3X, bag3Y, 10, 6);
            ctx.fillStyle = '#f59e0b';
            ctx.fillRect(bag3X + 4, bag3Y - 1, 2, 1);

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isAirportLevel && (lbl.includes('BOARDING GATE') || lbl.includes('BOARDING'))) {
            // === 关卡 1 机场登机口电子验票闸机与服务台 (Airport E-Boarding Gate & Counter - Zone D) ===
            ctx.save();
            // 1. 基础落影
            ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            // 2. 登机柜台主体 (与值机台一致的深灰金属底座 + 亮蓝包边)
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 1.4;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // 3. 登机牌条码扫描器与人脸识别立柱 (位于西侧)
            const scanW = 16;
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(p.x + 4, p.y + 3, scanW, p.h - 6);
            ctx.strokeStyle = '#00CCFF';
            ctx.lineWidth = 1;
            ctx.strokeRect(p.x + 4, p.y + 3, scanW, p.h - 6);
            // 扫描窗红色红外线光缝
            ctx.fillStyle = 'rgba(239, 68, 68, 0.85)';
            ctx.fillRect(p.x + 7, p.y + 6, scanW - 6, 2);
            // 通行指示灯
            ctx.fillStyle = '#00FF66';
            ctx.beginPath(); ctx.arc(p.x + 12, p.y + p.h - 6, 1.5, 0, Math.PI * 2); ctx.fill();

            // 4. 中央电子自动摆闸玻璃翼门 (Electronic Swing Glass Flaps)
            const flapX = p.x + 23;
            const flapW = 16;
            ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
            ctx.fillRect(flapX, p.y + 4, flapW, p.h - 8);
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 1;
            ctx.strokeRect(flapX, p.y + 4, flapW, p.h - 8);
            // 闸门中间闭合缝与绿色导光带
            ctx.strokeStyle = '#00FF66';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(flapX + flapW / 2, p.y + 4);
            ctx.lineTo(flapX + flapW / 2, p.y + p.h - 4);
            ctx.stroke();

            // 5. 东侧登机口微缩航班信息屏 (Gate Information Screen)
            const gScrX = p.x + 42;
            const gScrW = p.w - 46;
            ctx.fillStyle = '#020617';
            ctx.fillRect(gScrX, p.y + 3, gScrW, p.h - 6);
            ctx.strokeStyle = '#00FF66';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(gScrX, p.y + 3, gScrW, p.h - 6);
            // 微缩文字
            ctx.font = 'bold 5px monospace';
            ctx.fillStyle = '#facc15';
            ctx.fillText("A10", gScrX + 2, p.y + 9);
            ctx.fillStyle = '#00FF66';
            ctx.fillText("BOARD", gScrX + 2, p.y + p.h - 5);

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isAirportLevel && (lbl.includes('BAGGAGE SIZER') || lbl.includes('SIZER'))) {
            // === 关卡 1 机场手提行李规格/称重测试架 (Cabin Baggage Sizer & Scale - Zone D) ===
            ctx.save();
            // 1. 基础落影
            ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
            ctx.fillRect(p.x + 2, p.y + 2, p.w, p.h);

            // 2. 电子地秤底座 (Weighing Scale Base)
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 1.2;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // 3. 钢管行李尺寸测量框架 (Luggage Sizing Frame Basket)
            const fX = p.x + 3;
            const fY = p.y + 3;
            const fW = p.w - 6;
            const fH = p.h - 8;
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(fX, fY, fW, fH);
            ctx.strokeStyle = '#0284c7';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(fX, fY, fW, fH);

            // 规格框架分隔隔条 (55 x 40 x 20cm 标准槽位)
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(fX + fW * 0.4, fY);
            ctx.lineTo(fX + fW * 0.4, fY + fH);
            ctx.stroke();

            // 4. 数字称重显数仪表盘 (Digital Weight Display)
            ctx.fillStyle = '#020617';
            ctx.fillRect(p.x + 4, p.y + p.h - 4.5, p.w - 8, 3.5);
            ctx.strokeStyle = '#00FF66';
            ctx.lineWidth = 0.5;
            ctx.strokeRect(p.x + 4, p.y + p.h - 4.5, p.w - 8, 3.5);
            ctx.font = 'bold 3.5px monospace';
            ctx.fillStyle = '#00FF66';
            ctx.fillText("10.0KG", p.x + 5.5, p.y + p.h - 1.8);

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isAirportLevel && lbl.includes('KIOSK')) {
            // 自助终端
            ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            ctx.fillStyle = '#1e293b';
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#00FF66';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            ctx.fillStyle = '#042f2e';
            ctx.fillRect(p.x + 4, p.y + 4, p.w - 8, p.h * 0.45);
            ctx.strokeStyle = '#00FF66';
            ctx.lineWidth = 1;
            ctx.strokeRect(p.x + 4, p.y + 4, p.w - 8, p.h * 0.45);

            ctx.fillStyle = '#00FF66';
            ctx.fillRect(p.x + 6, p.y + 7, p.w - 12, 2);
            ctx.fillRect(p.x + 6, p.y + 11, p.w * 0.5, 2);

            ctx.fillStyle = '#0f172a';
            ctx.fillRect(p.x + 5, p.y + p.h * 0.55, p.w - 10, p.h * 0.22);
            ctx.fillStyle = '#00CCFF';
            ctx.fillRect(p.x + p.w - 10, p.y + p.h * 0.58, 3, 2);

            drawPropTagLabel(p);

        } else if (isAirportLevel && (lbl.includes('BOOTH') || lbl.includes('CONSOLE'))) {
            // 控制台 / 监控台
            ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            ctx.fillStyle = '#1e293b';
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#00FF66';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            const monW = (p.w - 12) / 2;
            ctx.fillStyle = '#09131a';
            ctx.fillRect(p.x + 4, p.y + 4, monW, 12);
            ctx.fillRect(p.x + 4 + monW + 4, p.y + 4, monW, 12);

            ctx.strokeStyle = '#00FF66';
            ctx.lineWidth = 1;
            ctx.strokeRect(p.x + 4, p.y + 4, monW, 12);
            ctx.strokeRect(p.x + 4 + monW + 4, p.y + 4, monW, 12);

            ctx.fillStyle = '#0f172a';
            ctx.fillRect(p.x + 5, p.y + 18, p.w - 10, p.h - 22);

            drawPropTagLabel(p);

        } else if (isAirportLevel && lbl.includes('SERVER')) {
            // 服务器机架
            ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            ctx.fillStyle = '#0f172a';
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#00CCFF';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            ctx.strokeStyle = 'rgba(0, 204, 255, 0.3)';
            ctx.lineWidth = 1;
            for (let sy = p.y + 4; sy < p.y + p.h - 10; sy += 5) {
                ctx.beginPath();
                ctx.moveTo(p.x + 4, sy); ctx.lineTo(p.x + p.w - 4, sy);
                ctx.stroke();
                ctx.fillStyle = (sy % 2 === 0) ? '#00FF66' : '#FF9900';
                ctx.fillRect(p.x + p.w - 6, sy - 1, 2, 2);
            }

            drawPropTagLabel(p);

        } else if (isAirportLevel && (lbl.includes('GENERATOR') || lbl.includes('CRATES') || lbl.includes('GEAR'))) {
            // 物资箱 / 发电机
            ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            ctx.fillStyle = '#1e293b';
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#FF9900';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            if (lbl.includes('GENERATOR')) {
                ctx.strokeStyle = 'rgba(255, 153, 0, 0.45)';
                ctx.lineWidth = 1;
                for (let vy = p.y + 6; vy < p.y + p.h - 10; vy += 4) {
                    ctx.beginPath();
                    ctx.moveTo(p.x + 5, vy); ctx.lineTo(p.x + p.w - 5, vy);
                    ctx.stroke();
                }
                ctx.fillStyle = '#FF9900';
                ctx.beginPath(); ctx.arc(p.x + p.w / 2, p.y + 7, 2.5, 0, Math.PI * 2); ctx.fill();
            } else {
                ctx.strokeStyle = 'rgba(255, 153, 0, 0.35)';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + p.w, p.y + p.h);
                ctx.moveTo(p.x + p.w, p.y); ctx.lineTo(p.x, p.y + p.h);
                ctx.stroke();
            }

            drawPropTagLabel(p);

        } else if (isSubwayLevel && lbl.includes('TICKET BOOTH')) {
            // === 关卡 5 地铁票务中心工作台 (Subway Realistic Ticket Office Counter) ===
            ctx.save();
            // 1. 基础落影
            ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            // 2. 办公工作台桌体 (深灰色防火板 + 暖灰木纹台面)
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#475569';
            ctx.lineWidth = 1.4;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // 台面与外沿不锈钢压条
            ctx.fillStyle = '#334155';
            ctx.fillRect(p.x + 1, p.y + 1, p.w - 2, p.h - 2);
            ctx.fillStyle = '#64748b';
            ctx.fillRect(p.x + 1, p.y + 1, p.w - 2, 2);

            // 3. 不锈钢票款/找零小托盘 (Change & Ticket Pass Tray - 靠上贴近售票窗)
            const trayW = 16;
            const trayH = 5;
            const trayX = p.x + (p.w - trayW) / 2;
            const trayY = p.y + 3;
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(trayX, trayY, trayW, trayH);
            ctx.strokeStyle = '#94a3b8';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(trayX, trayY, trayW, trayH);
            ctx.fillStyle = '#cbd5e1';
            ctx.fillRect(trayX + 2, trayY + 1.5, trayW - 4, 1.5);

            // 4. 标准票务工作站电脑屏幕与外设 (Ticketing PC & Peripherals)
            // 电脑显示器 (LCD Monitor)
            const monW = 14;
            const monH = 9;
            const monX = p.x + 4;
            const monY = p.y + 11;
            ctx.fillStyle = '#020617';
            ctx.fillRect(monX, monY, monW, monH);
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(monX, monY, monW, monH);
            // 屏幕上的票务系统界面 (蓝/绿色信息条)
            ctx.fillStyle = '#0284c7';
            ctx.fillRect(monX + 1.5, monY + 2, monW - 3, 1.8);
            ctx.fillStyle = '#22c55e';
            ctx.fillRect(monX + 1.5, monY + 4.5, 6, 1.5);

            // 紧凑型键盘与鼠标 (Keyboard & Mouse)
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(monX + 1, monY + monH + 2, 10, 5);
            ctx.fillStyle = '#64748b';
            ctx.fillRect(monX + 12, monY + monH + 3, 2.5, 3.5);

            // 5. 现金钱箱/抽屉 (Cash Drawer / Register)
            const cashX = p.x + 22;
            const cashY = p.y + 11;
            const cashW = p.w - 26;
            const cashH = 14;
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(cashX, cashY, cashW, cashH);
            ctx.strokeStyle = '#64748b';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(cashX, cashY, cashW, cashH);
            // 钱箱钞票与硬币格 (Currency Slots)
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(cashX + 2, cashY + 2, cashW - 4, 3);
            ctx.fillRect(cashX + 2, cashY + 6, cashW - 4, 3);
            ctx.fillStyle = '#22c55e'; // 绿色钞票示意
            ctx.fillRect(cashX + 3, cashY + 2.5, 5, 2);
            ctx.fillStyle = '#f59e0b'; // 硬币黄色示意
            ctx.fillRect(cashX + 10, cashY + 6.5, 3, 2);

            // 6. POS刷卡机与小票打印机 (POS Terminal & Receipt Printer)
            const posPinX = p.x + 5;
            const posPinY = p.y + p.h - 9;
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(posPinX, posPinY, 8, 6);
            ctx.fillStyle = '#06b6d4'; // 刷卡感应区
            ctx.fillRect(posPinX + 1.5, posPinY + 1.5, 5, 3);

            // 小票打印机 (Receipt Printer)
            const prtX = p.x + 16;
            const prtY = p.y + p.h - 9;
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(prtX, prtY, 9, 6);
            ctx.strokeStyle = '#475569';
            ctx.lineWidth = 0.6;
            ctx.strokeRect(prtX, prtY, 9, 6);
            ctx.fillStyle = '#ffffff'; // 出纸口白色热敏纸
            ctx.fillRect(prtX + 2, prtY + 1, 5, 1);

            // 7. 桌面鹅颈式对话麦克风与文件夹 (Gooseneck Intercom Mic & Paperwork)
            ctx.strokeStyle = '#94a3b8';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(p.x + p.w - 8, p.y + 6);
            ctx.lineTo(p.x + p.w - 5, p.y + 3);
            ctx.stroke();
            ctx.fillStyle = '#ef4444';
            ctx.fillRect(p.x + p.w - 6, p.y + 2, 2, 2);

            // 票夹/文件 (Paperwork File Folder)
            ctx.fillStyle = '#f59e0b';
            ctx.fillRect(p.x + p.w - 11, p.y + p.h - 9, 8, 6);
            ctx.fillStyle = '#fef08a';
            ctx.fillRect(p.x + p.w - 10, p.y + p.h - 8, 6, 4);

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isSubwayLevel && (lbl.includes('KIOSK 1') || lbl.includes('KIOSK 2') || (lbl.includes('KIOSK') && p.x < 300))) {
            // === 关卡 5 地铁站厅自动售票机 / 充值终端 (Subway Automatic Ticket Vending Machine - TVM) ===
            ctx.save();
            // 1. 基础落影
            ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            // 2. 售票机重型冷轧钢防暴机柜 (Dark Slate Cold-Rolled Steel Housing)
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 1.4;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // 3. 顶部发光指示招牌与中英双语标识 (Top Illuminated Signboard)
            ctx.fillStyle = '#0284c7';
            ctx.fillRect(p.x + 2, p.y + 2, p.w - 4, 6.5);
            ctx.fillStyle = '#e0f2fe';
            ctx.font = 'bold 5.5px monospace';
            ctx.textAlign = 'center';
            ctx.fillText("TICKETS 售票", p.x + p.w / 2, p.y + 7);

            // 4. 超大高亮交互式触摸地铁线网图显示屏 (Interactive Touch Metro Network Display)
            const scrW = p.w - 8;
            const scrH = p.h * 0.44;
            const scrX = p.x + 4;
            const scrY = p.y + 10;
            ctx.fillStyle = '#020617';
            ctx.fillRect(scrX, scrY, scrW, scrH);
            ctx.strokeStyle = '#06b6d4';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(scrX, scrY, scrW, scrH);

            // 屏幕内地铁线路网络走线图 (Metro Route Lines & Interchange Dots)
            // 1号线 (Green Line)
            ctx.strokeStyle = '#22c55e'; ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(scrX + 3, scrY + scrH * 0.3);
            ctx.lineTo(scrX + scrW - 4, scrY + scrH * 0.7);
            ctx.stroke();
            // 2号线 (Cyan Line - Current Station highlighted)
            ctx.strokeStyle = '#00e5ff'; ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(scrX + 4, scrY + scrH * 0.75);
            ctx.lineTo(scrX + scrW * 0.5, scrY + scrH * 0.25);
            ctx.lineTo(scrX + scrW - 3, scrY + scrH * 0.35);
            ctx.stroke();
            // 换乘站高亮白色圆点
            ctx.fillStyle = '#ffffff';
            ctx.beginPath(); ctx.arc(scrX + scrW * 0.5, scrY + scrH * 0.25, 1.8, 0, Math.PI * 2); ctx.fill();
            // 当前站闪烁红点 (You Are Here)
            ctx.fillStyle = '#ef4444';
            ctx.beginPath(); ctx.arc(scrX + scrW * 0.32, scrY + scrH * 0.52, 2, 0, Math.PI * 2); ctx.fill();

            // 5. 下半部投币、纸币、扫码与出票硬件区 (Payment & Ticket Hardware Modules)
            const hwY = scrY + scrH + 2;

            // 纸币投入口 (Banknote Insertion Slot with Flashing Green Light)
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(p.x + 4, hwY, 13, 3);
            ctx.fillStyle = '#22c55e';
            ctx.fillRect(p.x + 5, hwY + 0.8, 11, 1.4);

            // 硬币投入漏斗口 (Coin Drop Slot)
            ctx.fillStyle = '#334155';
            ctx.fillRect(p.x + 19, hwY, 4, 3);
            ctx.fillStyle = '#cbd5e1';
            ctx.fillRect(p.x + 20, hwY + 0.8, 2, 1.4);

            // 一卡通/银联/移动支付感应区 (Contactless NFC & QR Tap Area)
            ctx.fillStyle = '#0369a1';
            ctx.fillRect(p.x + 25, hwY, 9, 3);
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(p.x + 26.5, hwY + 0.8, 6, 1.4);

            // 车票吐票口 (Ticket Dispenser Slot with Blue Beacon)
            const tktY = hwY + 4.5;
            ctx.fillStyle = '#020617';
            ctx.fillRect(p.x + 4, tktY, 14, 2.5);
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 0.5;
            ctx.strokeRect(p.x + 4, tktY, 14, 2.5);

            // 底部找零出币斗 (Change Return Bin with Stainless Flap)
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(p.x + 20, tktY - 0.5, 14, 3.5);
            ctx.strokeStyle = '#64748b';
            ctx.lineWidth = 0.6;
            ctx.strokeRect(p.x + 20, tktY - 0.5, 14, 3.5);

            // 底部安全防撞地脚
            ctx.fillStyle = '#334155';
            ctx.fillRect(p.x + 2, p.y + p.h - 2, 6, 2);
            ctx.fillRect(p.x + p.w - 8, p.y + p.h - 2, 6, 2);

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isSubwayLevel && (lbl === 'KIOSK' || lbl.includes('CONVENIENCE') || (lbl.includes('KIOSK') && p.x >= 300))) {
            // === 关卡 5 地铁站台便民服务便利店 / 报刊亭 (Subway Platform Newsstand & Convenience Kiosk) ===
            ctx.save();
            // 1. 基础落影
            ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            // 2. 现代不锈钢与玻璃亭身 (Steel & Glass Kiosk Frame)
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 1.4;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // 顶部店招与照明檐蓬 (Illuminated Awning)
            ctx.fillStyle = '#0369a1';
            ctx.fillRect(p.x + 1, p.y + 1, p.w - 2, 5.5);
            ctx.fillStyle = '#f59e0b';
            ctx.font = 'bold 5px monospace';
            ctx.textAlign = 'center';
            ctx.fillText("METRO EXPRESS", p.x + p.w / 2, p.y + 5.5);

            // 3. 左侧三层阶梯式杂志报刊陈列架 (Tiered Newspaper & Magazine Rack)
            const magX = p.x + 3;
            const magY = p.y + 8;
            const magW = 16;
            const magH = p.h - 11;
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(magX, magY, magW, magH);
            ctx.strokeStyle = '#475569';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(magX, magY, magW, magH);

            // 陈列架上的彩色报刊杂志与地图 (Magazines in Red, Blue, Amber)
            for (let mi = 0; mi < 3; mi++) {
                const rowY = magY + 2 + mi * 8.5;
                ctx.fillStyle = mi === 0 ? '#ef4444' : (mi === 1 ? '#0284c7' : '#f59e0b');
                ctx.fillRect(magX + 2, rowY, 5.5, 6.5);
                ctx.fillStyle = mi === 0 ? '#10b981' : (mi === 1 ? '#8b5cf6' : '#ec4899');
                ctx.fillRect(magX + 8.5, rowY, 5.5, 6.5);
                // 封面高光
                ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
                ctx.fillRect(magX + 2, rowY, 5.5, 1.5);
                ctx.fillRect(magX + 8.5, rowY, 5.5, 1.5);
            }

            // 4. 右侧立式透明冷饮展示柜 (Backlit Beverage Cooler Cabinet)
            const coolX = p.x + 21;
            const coolY = p.y + 8;
            const coolW = p.w - 24;
            const coolH = p.h - 11;
            ctx.fillStyle = '#020617';
            ctx.fillRect(coolX, coolY, coolW, coolH);
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(coolX, coolY, coolW, coolH);

            // 玻璃冷柜内冷光照明与四排饮品 (Beverage Cans & Bottles)
            ctx.fillStyle = 'rgba(56, 189, 248, 0.15)';
            ctx.fillRect(coolX + 1, coolY + 1, coolW - 2, coolH - 2);

            for (let bi = 0; bi < 3; bi++) {
                const by = coolY + 2 + bi * 8.5;
                // 货架隔板
                ctx.strokeStyle = '#64748b';
                ctx.lineWidth = 0.5;
                ctx.beginPath();
                ctx.moveTo(coolX + 1, by + 6.5);
                ctx.lineTo(coolX + coolW - 1, by + 6.5);
                ctx.stroke();

                // 饮料罐 (红可乐、青绿茶、橙果汁)
                ctx.fillStyle = '#ef4444'; ctx.fillRect(coolX + 2, by, 3, 5.5);
                ctx.fillStyle = '#10b981'; ctx.fillRect(coolX + 6, by, 3, 5.5);
                ctx.fillStyle = '#06b6d4'; ctx.fillRect(coolX + 10, by, 3, 5.5);
            }

            // 玻璃推拉门反光斜线
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(coolX + 2, coolY + coolH - 3);
            ctx.lineTo(coolX + coolW - 3, coolY + 3);
            ctx.stroke();

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isSubwayLevel && lbl.includes('X-RAY')) {
            // === 关卡 5 地铁进站安检双能 X 射线行李检查仪 (Subway Security Dual-Energy X-Ray Scanner) ===
            ctx.save();
            // 1. 基础落影
            ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            // 2. 主体机柜外壳 (深钛灰防暴机体 + 高光装甲包边)
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 1.4;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // 3. 贯通式橡胶输送带与两端不锈钢导向滚筒 (Motorized Conveyor Belt & Rollers)
            const beltY = p.y + 6;
            const beltH = p.h - 12;
            ctx.fillStyle = '#020617';
            ctx.fillRect(p.x + 2, beltY, p.w - 4, beltH);

            // 输送皮带防滑横肋纹
            ctx.strokeStyle = '#334155';
            ctx.lineWidth = 1;
            for (let bx = p.x + 4; bx < p.x + p.w - 4; bx += 4.5) {
                ctx.beginPath();
                ctx.moveTo(bx, beltY + 1);
                ctx.lineTo(bx, beltY + beltH - 1);
                ctx.stroke();
            }

            // 4. 中央重型铅屏蔽检测通道机舱 (Lead-Shielded Radiation Tunnel Chamber)
            const tunW = p.w * 0.44;
            const tunX = p.x + (p.w - tunW) / 2;
            ctx.fillStyle = '#334155';
            ctx.fillRect(tunX, p.y + 2, tunW, p.h - 4);
            ctx.strokeStyle = '#0284c7';
            ctx.lineWidth = 1.2;
            ctx.strokeRect(tunX, p.y + 2, tunW, p.h - 4);

            // 铅胶防辐射双层门帘 (Heavy Lead Rubber Strip Curtains at Both Ends)
            ctx.fillStyle = '#020617';
            ctx.fillRect(tunX, beltY, 3, beltH);
            ctx.fillRect(tunX + tunW - 3, beltY, 3, beltH);
            ctx.strokeStyle = '#475569';
            ctx.lineWidth = 0.6;
            ctx.beginPath();
            ctx.moveTo(tunX + 1.5, beltY); ctx.lineTo(tunX + 1.5, beltY + beltH);
            ctx.moveTo(tunX + tunW - 1.5, beltY); ctx.lineTo(tunX + tunW - 1.5, beltY + beltH);
            ctx.stroke();

            // 电离辐射安全三叶警告黄色徽标 (Yellow Radiation Hazard Symbol)
            const hazX = tunX + tunW / 2;
            const hazY = p.y + 5;
            ctx.fillStyle = '#f59e0b';
            ctx.beginPath(); ctx.arc(hazX, hazY, 2.5, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#020617';
            ctx.beginPath(); ctx.arc(hazX, hazY, 1, 0, Math.PI * 2); ctx.fill();

            // 5. 西侧进料端安检塑料托盘 (Polymer Security Inspection Tray)
            const trayW = 11;
            const trayH = beltH - 4;
            const trayX = p.x + 3;
            const trayY = beltY + 2;
            ctx.fillStyle = '#94a3b8';
            ctx.fillRect(trayX, trayY, trayW, trayH);
            ctx.strokeStyle = '#cbd5e1';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(trayX, trayY, trayW, trayH);
            // 托盘内随身物品 (智能手机与金属钥匙)
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(trayX + 2, trayY + 2, 6, trayH - 4);
            ctx.fillStyle = '#eab308';
            ctx.fillRect(trayX + 8.5, trayY + 3, 1.8, 3.5);

            // 6. 东侧出料端待检旅行双肩包 (Scanned Backpack on Exit Roller)
            const bagX = tunX + tunW + 2;
            const bagY = beltY + 3;
            const bagW = 8;
            const bagH = beltH - 6;
            ctx.fillStyle = '#0369a1';
            ctx.beginPath();
            ctx.roundRect(bagX, bagY, bagW, bagH, 2);
            ctx.fill();
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 0.8;
            ctx.stroke();

            // 7. 安检员双能伪彩判图监视器悬臂工作站 (Operator HD Dual-Energy LCD Monitor Console)
            const monW = 12;
            const monH = 6.5;
            const monX = tunX + tunW / 2 - monW / 2;
            const monY = p.y - 2.5;
            ctx.fillStyle = '#020617';
            ctx.fillRect(monX, monY, monW, monH);
            ctx.strokeStyle = '#22c55e';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(monX, monY, monW, monH);

            // 监视器屏幕上的双能 X 光伪彩成像 (有机物橙色 / 金属无机物青蓝)
            ctx.fillStyle = '#f97316'; // 橙色有机物特征 (衣服/液体)
            ctx.fillRect(monX + 1.5, monY + 1.5, 4, 3.5);
            ctx.fillStyle = '#06b6d4'; // 青蓝色高密度金属特征 (刀具/金属罐)
            ctx.fillRect(monX + 6, monY + 1.5, 4.5, 3.5);

            // 8. 运行就绪指示灯与红色急停蘑菇头按钮 (Status Indicator & E-Stop)
            ctx.fillStyle = '#22c55e'; // 绿色正常指示
            ctx.beginPath(); ctx.arc(tunX + 3, p.y + 3.5, 1.2, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#ef4444'; // 红色急停大按钮
            ctx.beginPath(); ctx.arc(tunX + tunW - 3, p.y + 3.5, 1.5, 0, Math.PI * 2); ctx.fill();

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isSubwayLevel && lbl.includes('BAGGAGE')) {
            // === 关卡 5 地铁安检开箱复检与大件行李暂存区 (Subway Inspected Baggage Holding Staging Area) ===
            ctx.save();
            // 1. 地面黄黑安全划线斑马隔离框 (Safety Demarcation Hatching Border)
            ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
            ctx.lineWidth = 1;
            ctx.setLineDash([4, 2.5]);
            ctx.strokeRect(p.x - 2, p.y - 2, p.w + 4, p.h + 4);
            ctx.setLineDash([]);

            // 2. 基础落影
            ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            // 3. 不锈钢行李置物垫台 (Stainless Steel Luggage Staging Rack)
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#475569';
            ctx.lineWidth = 1.2;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // 金属防滑格栅条纹
            ctx.strokeStyle = 'rgba(71, 85, 105, 0.5)';
            ctx.lineWidth = 0.8;
            for (let ly = p.y + 4; ly < p.y + p.h - 2; ly += 5) {
                ctx.beginPath(); ctx.moveTo(p.x + 2, ly); ctx.lineTo(p.x + p.w - 2, ly); ctx.stroke();
            }

            // 4. 精细写实行李箱组 (High-Fidelity Realistic Passenger Suitcases & Bags)
            // 行李 1: 银色金属拉丝万向轮拉杆箱 (Metallic Silver Polycarbonate Hard-Shell Case)
            const bag1X = p.x + 3;
            const bag1Y = p.y + 3;
            const bag1W = 16;
            const bag1H = 12;
            ctx.fillStyle = '#64748b'; // 银灰色
            ctx.fillRect(bag1X, bag1Y, bag1W, bag1H);
            ctx.strokeStyle = '#cbd5e1';
            ctx.lineWidth = 1;
            ctx.strokeRect(bag1X, bag1Y, bag1W, bag1H);
            // 箱体横向抗压加强筋
            ctx.fillStyle = '#475569';
            ctx.fillRect(bag1X + 2, bag1Y + 3.5, bag1W - 4, 1.2);
            ctx.fillRect(bag1X + 2, bag1Y + 7.5, bag1W - 4, 1.2);
            // 顶部提手与银色双伸缩拉杆 (Top Handle & Dual Tubes)
            ctx.fillStyle = '#94a3b8';
            ctx.fillRect(bag1X + 4, bag1Y - 2, 8, 2);
            // 荧光黄行李安检标签 (Yellow Security Luggage Tag)
            ctx.fillStyle = '#facc15';
            ctx.fillRect(bag1X + 11, bag1Y + 1, 3.5, 2.5);

            // 行李 2: 商务深蓝/藏青旅行箱 (Navy Blue Hard-Shell Trolley Case)
            const bag2X = p.x + 18;
            const bag2Y = p.y + 5;
            const bag2W = 15;
            const bag2H = 13;
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(bag2X, bag2Y, bag2W, bag2H);
            ctx.strokeStyle = '#0284c7';
            ctx.lineWidth = 1;
            ctx.strokeRect(bag2X, bag2Y, bag2W, bag2H);
            // 箱体黄色固定绑带
            ctx.fillStyle = '#f59e0b';
            ctx.fillRect(bag2X + 6, bag2Y, 2.5, bag2H);
            // 提手
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(bag2X + 4, bag2Y - 1.5, 7, 1.5);

            // 行李 3: 战术防水双肩旅行袋 (Heavy-Duty Olive Nylon Duffel Bag)
            const bag3X = p.x + 4;
            const bag3Y = p.y + 19;
            const bag3W = 18;
            const bag3H = 13;
            ctx.fillStyle = '#14532d'; // 军绿色
            ctx.beginPath();
            ctx.roundRect(bag3X, bag3Y, bag3W, bag3H, 3);
            ctx.fill();
            ctx.strokeStyle = '#22c55e';
            ctx.lineWidth = 0.8;
            ctx.stroke();
            // 双织带手提环 (Nylon Webbing Straps)
            ctx.strokeStyle = '#15803d';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(bag3X + 4, bag3Y); ctx.lineTo(bag3X + 4, bag3Y + bag3H);
            ctx.moveTo(bag3X + 14, bag3Y); ctx.lineTo(bag3X + 14, bag3Y + bag3H);
            ctx.stroke();

            // 行李 4: 浅灰安检塑料复检框 (Inspection Tray with Tablet & Keys)
            const trayX = p.x + 23;
            const trayY = p.y + 20;
            const trayW = 11;
            const trayH = 12;
            ctx.fillStyle = '#94a3b8';
            ctx.fillRect(trayX, trayY, trayW, trayH);
            ctx.strokeStyle = '#e2e8f0';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(trayX, trayY, trayW, trayH);
            // 框内平板电脑与金属卡包
            ctx.fillStyle = '#020617';
            ctx.fillRect(trayX + 2, trayY + 2, 7, 5);
            ctx.fillStyle = '#eab308';
            ctx.fillRect(trayX + 3, trayY + 8, 5, 2.5);

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isSubwayLevel && lbl.includes('CONSOLE')) {
            // === 关卡 5 地铁列车运行综合调度与信号控制台 (Subway CTC Railway Traffic Dispatch Console) ===
            ctx.save();
            // 1. 基础落影
            ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            // 2. 调度工作台大理石/防静电钢质台身 (Heavy Ergonomic Dispatch Desk Body)
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 1.4;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // 3. 三联屏全景行车监控显示阵列 (Triple-Screen Panoramic Railway Surveillance Array)
            const screenW = (p.w - 14) / 3;
            const screenH = 14;
            const scrY = p.y + 3;

            // 左屏幕: 地铁全线闭塞区间轨道占用图 (CTC Track Block Occupancy Diagram)
            const scr1X = p.x + 3;
            ctx.fillStyle = '#020617';
            ctx.fillRect(scr1X, scrY, screenW, screenH);
            ctx.strokeStyle = '#0284c7';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(scr1X, scrY, screenW, screenH);
            // 轨道线路与绿色/红黄色区间信号
            ctx.strokeStyle = '#22c55e'; ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(scr1X + 2, scrY + 5); ctx.lineTo(scr1X + screenW - 2, scrY + 5);
            ctx.moveTo(scr1X + 2, scrY + 10); ctx.lineTo(scr1X + screenW - 2, scrY + 10);
            ctx.stroke();
            // 占用区间列车方块 (TR-02)
            ctx.fillStyle = '#f59e0b';
            ctx.fillRect(scr1X + 4, scrY + 4, 4, 2);

            // 中屏幕: 牵引供电与接触网三轨电压遥测 (Substation & Third-Rail Telemetry)
            const scr2X = scr1X + screenW + 4;
            ctx.fillStyle = '#020617';
            ctx.fillRect(scr2X, scrY, screenW, screenH);
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(scr2X, scrY, screenW, screenH);
            // 示波器正弦波与柱状功率指示
            ctx.strokeStyle = '#00e5ff'; ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(scr2X + 2, scrY + 7);
            ctx.lineTo(scr2X + 4, scrY + 4);
            ctx.lineTo(scr2X + 6, scrY + 10);
            ctx.lineTo(scr2X + 8, scrY + 6);
            ctx.lineTo(scr2X + screenW - 2, scrY + 7);
            ctx.stroke();

            // 右屏幕: 站台四分割 CCTV 实时安防画面 (Platform CCTV Quad-Split Feeds)
            const scr3X = scr2X + screenW + 4;
            ctx.fillStyle = '#020617';
            ctx.fillRect(scr3X, scrY, screenW, screenH);
            ctx.strokeStyle = '#22c55e';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(scr3X, scrY, screenW, screenH);
            // 四宫格分屏线
            ctx.strokeStyle = 'rgba(34, 197, 94, 0.4)';
            ctx.lineWidth = 0.5;
            ctx.beginPath();
            ctx.moveTo(scr3X + screenW / 2, scrY); ctx.lineTo(scr3X + screenW / 2, scrY + screenH);
            ctx.moveTo(scr3X, scrY + screenH / 2); ctx.lineTo(scr3X + screenW, scrY + screenH / 2);
            ctx.stroke();

            // 4. 键盘操作区与道岔控制按键矩阵 (Switch Matrix & Keyboards)
            const kbY = p.y + 19;
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(p.x + 4, kbY, p.w - 8, p.h - 22);
            ctx.strokeStyle = '#475569';
            ctx.lineWidth = 0.6;
            ctx.strokeRect(p.x + 4, kbY, p.w - 8, p.h - 22);

            // 道岔控制按键排 (绿色正常、黄色待命、红色锁闭)
            for (let bi = 0; bi < 6; bi++) {
                const bx = p.x + 6 + bi * 4.5;
                ctx.fillStyle = bi === 4 ? '#f59e0b' : (bi === 5 ? '#ef4444' : '#22c55e');
                ctx.fillRect(bx, kbY + 2, 3, 2.5);
            }

            // 5. 紧急列车紧急制动/断电大闸 (Red Emergency Train Brake Lever with Hazard Cover)
            const eBrakeX = p.x + p.w - 12;
            const eBrakeY = kbY + 2;
            ctx.fillStyle = '#f59e0b'; // 黄黑警戒底座
            ctx.fillRect(eBrakeX - 1, eBrakeY - 1, 7, 7);
            ctx.fillStyle = '#ef4444'; // 红色紧急拉杆
            ctx.fillRect(eBrakeX, eBrakeY, 5, 5);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(eBrakeX + 1.5, eBrakeY + 1.5, 2, 2);

            // 调度对讲鹅颈麦克风 (Dispatch Intercom Mic)
            ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(p.x + 6, p.y + p.h - 3);
            ctx.lineTo(p.x + 8, p.y + p.h - 8);
            ctx.stroke();
            ctx.fillStyle = '#0284c7';
            ctx.fillRect(p.x + 7.5, p.y + p.h - 9.5, 2, 2);

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isSubwayLevel && lbl.includes('SERVER')) {
            // === 关卡 5 地铁通信信号 SCADA / ATS 高密服务器机柜 (Subway Signaling SCADA Server Racks) ===
            ctx.save();
            // 1. 基础落影
            ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            // 2. 19英寸 42U 重型冷轧钢工业机柜 (19-inch 42U Black Steel Server Rack)
            ctx.fillStyle = '#020617';
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 1.4;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // 3. 内部刀片服务器层级与拉丝前面板 (Stacked 1U/2U Blade Units)
            const numUnits = 5;
            const unitH = (p.h - 10) / numUnits;
            for (let ui = 0; ui < numUnits; ui++) {
                const uy = p.y + 4 + ui * unitH;
                // 服务器前面板
                ctx.fillStyle = '#0f172a';
                ctx.fillRect(p.x + 3, uy, p.w - 6, unitH - 1.5);
                ctx.strokeStyle = '#334155';
                ctx.lineWidth = 0.5;
                ctx.strokeRect(p.x + 3, uy, p.w - 6, unitH - 1.5);

                // 蜂窝散热孔横条
                ctx.strokeStyle = 'rgba(71, 85, 105, 0.4)';
                ctx.lineWidth = 0.6;
                ctx.beginPath();
                ctx.moveTo(p.x + 5, uy + (unitH - 1.5) / 2);
                ctx.lineTo(p.x + p.w - 14, uy + (unitH - 1.5) / 2);
                ctx.stroke();

                // 高频闪烁千兆网络/光纤链路指示灯 (Ethernet & Fiber Activity LEDs)
                const pulseGreen = ((Date.now() + ui * 200) % 600 < 300);
                const pulseAmber = ((Date.now() + ui * 350) % 800 < 400);
                ctx.fillStyle = pulseGreen ? '#22c55e' : '#15803d';
                ctx.fillRect(p.x + p.w - 11, uy + 1.5, 2, 2);
                ctx.fillStyle = pulseAmber ? '#f59e0b' : '#78350f';
                ctx.fillRect(p.x + p.w - 7, uy + 1.5, 2, 2);
            }

            // 4. 左侧垂直走线槽与青色光纤跳线 (Vertical Fiber Optic Jumper Bundles)
            ctx.strokeStyle = '#06b6d4';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(p.x + 4, p.y + 4);
            ctx.lineTo(p.x + 4, p.y + p.h - 6);
            ctx.stroke();
            ctx.strokeStyle = '#14b8a6';
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(p.x + 6, p.y + 6);
            ctx.lineTo(p.x + 6, p.y + p.h - 4);
            ctx.stroke();

            // 5. 顶部机房排风散热风扇格栅 (Top Dual Exhaust Fan Louvers)
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(p.x + 4, p.y + 1, p.w - 8, 2.5);
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(p.x + 6, p.y + 1.5, 4, 1.5);
            ctx.fillRect(p.x + p.w - 10, p.y + 1.5, 4, 1.5);

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isSubwayLevel && lbl.includes('CRATES')) {
            // === 关卡 5 地铁工务段重型工业金属货箱与维保物资箱 (Subway Industrial Metal Cargo Lockers) ===
            ctx.save();
            // 1. 基础落影
            ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            // 2. 重型镀锌瓦楞钢板箱体 (Corrugated Steel Cargo Container Body)
            const steelGrad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
            steelGrad.addColorStop(0, '#334155'); // 工业钛钢灰
            steelGrad.addColorStop(0.5, '#1e293b'); // 瓦楞深暗
            steelGrad.addColorStop(1, '#0f172a');
            ctx.fillStyle = steelGrad;
            ctx.fillRect(p.x, p.y, p.w, p.h);

            // 瓦楞加强抗压凹凸槽筋 (Horizontal Corrugated Metal Ribs)
            const ribCount = 4;
            const ribStep = (p.h - 6) / ribCount;
            for (let ri = 1; ri <= ribCount; ri++) {
                const ry = p.y + 3 + (ri - 1) * ribStep;
                ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
                ctx.fillRect(p.x + 4, ry, p.w - 8, 2.5);
                ctx.fillStyle = 'rgba(148, 163, 184, 0.4)';
                ctx.fillRect(p.x + 4, ry, p.w - 8, 0.8);
            }

            // 3. 周边重型角钢加强框 (Heavy-Duty Steel Perimeter Frame)
            ctx.strokeStyle = '#64748b';
            ctx.lineWidth = 1.6;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // 四角铸钢防撞球形护角 (Cast Steel Corner Ball Brackets)
            const cs = 5.5;
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(p.x, p.y, cs, cs);
            ctx.fillRect(p.x + p.w - cs, p.y, cs, cs);
            ctx.fillRect(p.x, p.y + p.h - cs, cs, cs);
            ctx.fillRect(p.x + p.w - cs, p.y + p.h - cs, cs, cs);

            // 镀锌六角螺栓加固点 (Bright Zinc Hex Bolts)
            ctx.fillStyle = '#cbd5e1';
            ctx.fillRect(p.x + 1.5, p.y + 1.5, 2, 2);
            ctx.fillRect(p.x + p.w - 3.5, p.y + 1.5, 2, 2);
            ctx.fillRect(p.x + 1.5, p.y + p.h - 3.5, 2, 2);
            ctx.fillRect(p.x + p.w - 3.5, p.y + p.h - 3.5, 2, 2);

            // 4. 双垂直不锈钢凸轮锁闭拉杆与挂锁 (Dual Locking Cam Rods & Padlock)
            ctx.fillStyle = '#475569';
            ctx.fillRect(p.x + p.w * 0.35 - 1, p.y + 2, 2, p.h - 4);
            ctx.fillRect(p.x + p.w * 0.65 - 1, p.y + 2, 2, p.h - 4);
            ctx.fillStyle = '#94a3b8';
            ctx.fillRect(p.x + p.w * 0.35 - 0.5, p.y + 2, 1, p.h - 4);
            ctx.fillRect(p.x + p.w * 0.65 - 0.5, p.y + 2, 1, p.h - 4);

            // 中央锁止把手与重型挂锁 (Center Lock & Padlock)
            ctx.fillStyle = '#e2e8f0';
            ctx.fillRect(p.x + p.w / 2 - 2.5, p.y + p.h / 2 - 3, 5, 6);
            ctx.fillStyle = '#eab308'; // 黄铜挂锁
            ctx.fillRect(p.x + p.w / 2 - 1.5, p.y + p.h / 2, 3, 3);

            // 5. 工业模板黄色喷字与警示标识 (Stenciled Industrial Markings)
            ctx.fillStyle = 'rgba(250, 204, 21, 0.9)';
            ctx.font = 'bold 5.5px monospace';
            ctx.textAlign = 'center';
            ctx.fillText("METRO CARGO", p.x + p.w / 2, p.y + 9);
            ctx.fillStyle = '#94a3b8';
            ctx.font = 'bold 5px monospace';
            ctx.fillText("HEAVY FREIGHT", p.x + p.w / 2, p.y + p.h - 6);

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isSubwayLevel && lbl.includes('GEAR')) {
            // === 关卡 5 地铁线路轨道检修工具、液压起道器与路锥组 (Subway Track Repair Tools & Stash) ===
            ctx.save();
            // 1. 基础落影
            ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            // 2. 维保防油污橡胶托盘底座 (Heavy Duty Work Base)
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#475569';
            ctx.lineWidth = 1.2;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // 3. 黄色重型液压起道器 / 轨道千斤顶 (Heavy Hydraulic Railway Toe Jack)
            const jackX = p.x + 4;
            const jackY = p.y + 4;
            const jackW = 12;
            const jackH = 12;
            ctx.fillStyle = '#eab308'; // 明黄色底座
            ctx.fillRect(jackX, jackY, jackW, jackH);
            ctx.strokeStyle = '#ca8a04';
            ctx.lineWidth = 1;
            ctx.strokeRect(jackX, jackY, jackW, jackH);
            // 镀铬顶升油缸 (Chrome Lifting Ram)
            ctx.fillStyle = '#cbd5e1';
            ctx.beginPath(); ctx.arc(jackX + jackW / 2, jackY + jackH / 2, 3.5, 0, Math.PI * 2); ctx.fill();
            // 压动手柄 (Pump Lever)
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(jackX + jackW / 2, jackY + jackH / 2);
            ctx.lineTo(jackX + jackW + 3, jackY - 1);
            ctx.stroke();

            // 4. 双反光高亮荧光橙色橡胶安全路锥 (Fluorescent Orange Traffic Safety Cones)
            // 锥体 1 (右上)
            const c1X = p.x + p.w - 10;
            const c1Y = p.y + 8;
            ctx.fillStyle = '#f97316'; // 亮橙色方形底座
            ctx.fillRect(c1X - 5, c1Y - 5, 10, 10);
            ctx.fillStyle = '#ea580c'; // 锥身圆环
            ctx.beginPath(); ctx.arc(c1X, c1Y, 4, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#f1f5f9'; // 3M 银白高反光带 (Reflective Band)
            ctx.beginPath(); ctx.arc(c1X, c1Y, 2.5, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#ea580c'; // 锥尖
            ctx.beginPath(); ctx.arc(c1X, c1Y, 1.2, 0, Math.PI * 2); ctx.fill();

            // 5. 红色重型机械师钢制工具箱 (Red Mechanic's Steel Cantilever Toolbox)
            const boxX = p.x + 3;
            const boxY = p.y + 19;
            const boxW = 14;
            const boxH = 11;
            ctx.fillStyle = '#dc2626'; // 经典工业红
            ctx.fillRect(boxX, boxY, boxW, boxH);
            ctx.strokeStyle = '#991b1b';
            ctx.lineWidth = 1;
            ctx.strokeRect(boxX, boxY, boxW, boxH);
            // 镀铬手柄与搭扣
            ctx.fillStyle = '#cbd5e1';
            ctx.fillRect(boxX + 4, boxY + boxH / 2 - 1, 6, 2);
            ctx.fillRect(boxX + 2, boxY + 2, 2, 2);
            ctx.fillRect(boxX + boxW - 4, boxY + 2, 2, 2);

            // 6. 重型高压电缆卷盘 (High-Voltage Cable Drum / Wire Spool)
            const spoolX = p.x + p.w - 9;
            const spoolY = p.y + p.h - 9;
            ctx.fillStyle = '#78350f'; // 卷盘侧板
            ctx.beginPath(); ctx.arc(spoolX, spoolY, 6, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#ea580c'; // 卷绕的高压橙色电缆
            ctx.beginPath(); ctx.arc(spoolX, spoolY, 4.5, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#0f172a'; // 卷轴中心轴
            ctx.beginPath(); ctx.arc(spoolX, spoolY, 2, 0, Math.PI * 2); ctx.fill();

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isSubwayLevel && lbl.includes('GENERATOR')) {
            // === 关卡 5 地铁地下车站应急备用重型柴油发电机组 (Subway Station Emergency Diesel Generator) ===
            ctx.save();
            // 1. 基础落影
            ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
            ctx.fillRect(p.x + 4, p.y + 4, p.w, p.h);

            // 2. 重型减震防振工字钢底座 (Anti-Vibration Steel Skid Base)
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 1.4;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // 橡胶避震地脚垫 (Rubber Isolation Pads)
            ctx.fillStyle = '#334155';
            ctx.fillRect(p.x + 2, p.y + 1, 6, 2.5);
            ctx.fillRect(p.x + p.w - 8, p.y + 1, 6, 2.5);
            ctx.fillRect(p.x + 2, p.y + p.h - 3.5, 6, 2.5);
            ctx.fillRect(p.x + p.w - 8, p.y + p.h - 3.5, 6, 2.5);

            // 3. 左侧大型散热水箱与强力冷却风扇网罩 (Large Radiator Cooling Fan Grille)
            const radW = 16;
            const radH = p.h - 10;
            const radX = p.x + 4;
            const radY = p.y + 5;
            ctx.fillStyle = '#020617';
            ctx.fillRect(radX, radY, radW, radH);
            ctx.strokeStyle = '#475569';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(radX, radY, radW, radH);

            // 圆形风扇罩与叶片剪影
            const fanCX = radX + radW / 2;
            const fanCY = radY + radH / 2;
            ctx.strokeStyle = '#64748b';
            ctx.lineWidth = 1.2;
            ctx.beginPath(); ctx.arc(fanCX, fanCY, 6, 0, Math.PI * 2); ctx.stroke();
            // 旋转叶片十字
            ctx.strokeStyle = '#94a3b8';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(fanCX - 5, fanCY); ctx.lineTo(fanCX + 5, fanCY);
            ctx.moveTo(fanCX, fanCY - 5); ctx.lineTo(fanCX, fanCY + 5);
            ctx.stroke();

            // 4. 中央柴油发动机缸体与黄色防热饰盖 (Diesel Engine Cylinder Block)
            const engX = radX + radW + 3;
            const engW = 12;
            const engY = p.y + 6;
            const engH = p.h - 12;
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(engX, engY, engW, engH);
            ctx.strokeStyle = '#f59e0b'; // 黄色防护盖
            ctx.lineWidth = 1;
            ctx.strokeRect(engX, engY, engW, engH);

            // 黄色燃油箱注油口盖 (Yellow Diesel Fuel Cap)
            ctx.fillStyle = '#eab308';
            ctx.beginPath(); ctx.arc(engX + engW / 2, engY + 3, 2.2, 0, Math.PI * 2); ctx.fill();

            // 5. 右侧发电机电控控制柜与双模拟电压表盘 (Generator Control Panel & Gauges)
            const ctrlX = engX + engW + 3;
            const ctrlW = p.w - (ctrlX - p.x) - 4;
            const ctrlY = p.y + 5;
            const ctrlH = p.h - 10;
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(ctrlX, ctrlY, ctrlW, ctrlH);
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(ctrlX, ctrlY, ctrlW, ctrlH);

            // 双圆形仪表盘 (电压表与频率表 - Volt & Hz Analog Dials)
            // 上仪表
            ctx.fillStyle = '#020617';
            ctx.beginPath(); ctx.arc(ctrlX + ctrlW / 2, ctrlY + 5, 3.5, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#22c55e'; ctx.lineWidth = 0.6; ctx.stroke();
            ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 0.8;
            ctx.beginPath(); ctx.moveTo(ctrlX + ctrlW / 2, ctrlY + 5); ctx.lineTo(ctrlX + ctrlW / 2 + 2, ctrlY + 3.5); ctx.stroke();

            // 主断路器空气开关与急停 (Breaker Toggle & Emergency Stop)
            ctx.fillStyle = '#22c55e'; // 绿色合闸灯
            ctx.fillRect(ctrlX + 2, ctrlY + 11, 2.5, 2.5);
            ctx.fillStyle = '#ef4444'; // 红色急停按键
            ctx.fillRect(ctrlX + ctrlW - 4.5, ctrlY + 11, 2.5, 2.5);

            // 6. 顶部排气消音管 (Insulated Exhaust Muffler Pipe)
            ctx.fillStyle = '#475569';
            ctx.fillRect(engX + 2, p.y + 1, 8, 3.5);
            ctx.strokeStyle = '#94a3b8';
            ctx.lineWidth = 0.6;
            ctx.strokeRect(engX + 2, p.y + 1, 8, 3.5);

            ctx.restore();
            drawPropTagLabel(p);

        } else if (p.type === 'chair_group') {
            ctx.save();
            const isVipSeat = isAirportLevel && (p.subType === 'vip' || p.isVip || p.y < 350);
            const isTerminalSeat = isAirportLevel && !isVipSeat;
            const isSubwaySeat = isSubwayLevel;

            if (isVipSeat) {
                // ==================== VIP 贵宾室豪华真皮扶手沙发座 (面向大厅中央: 朝南/朝下) ====================
                // 1. 地面柔和阴影
                ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
                for (let i = 0; i < 4; i++) {
                    ctx.fillRect(p.x + i * 22 + 1.5, p.y + 2.5, 18, 19);
                }

                // 2. 四张独立的豪华俱乐部真皮单人扶手沙发
                for (let i = 0; i < 4; i++) {
                    const cx = p.x + i * 22;
                    const cy = p.y;

                    // 沙发外底座
                    ctx.fillStyle = '#0f172a';
                    ctx.fillRect(cx, cy, 18, 20);
                    ctx.strokeStyle = '#1e293b';
                    ctx.lineWidth = 1;
                    ctx.strokeRect(cx, cy, 18, 20);

                    // 北侧高靠背 (置于北端，使用者朝南俯瞰大厅): 弧形厚实真皮高靠背
                    ctx.fillStyle = '#1e293b';
                    ctx.fillRect(cx + 2, cy + 1, 14, 5.5);
                    ctx.strokeStyle = '#f59e0b'; // 贵宾专属奢华琥珀金包边
                    ctx.lineWidth = 0.9;
                    ctx.strokeRect(cx + 2, cy + 1, 14, 5.5);

                    // 靠背绗缝拉扣细节
                    ctx.fillStyle = '#f59e0b';
                    ctx.fillRect(cx + 5, cy + 2.8, 1.5, 2);
                    ctx.fillRect(cx + 11.5, cy + 2.8, 1.5, 2);

                    // 左右宽大软包真皮扶手 (从靠背延伸至座椅南侧前端)
                    // 左扶手
                    ctx.fillStyle = '#1e293b';
                    ctx.fillRect(cx + 1, cy + 3.5, 3.2, 15);
                    ctx.strokeStyle = '#38bdf8';
                    ctx.lineWidth = 0.7;
                    ctx.strokeRect(cx + 1, cy + 3.5, 3.2, 15);
                    // 右扶手
                    ctx.fillStyle = '#1e293b';
                    ctx.fillRect(cx + 13.8, cy + 3.5, 3.2, 15);
                    ctx.strokeRect(cx + 13.8, cy + 3.5, 3.2, 15);

                    // 朝南敞开的奢华坐垫 (深皇家蓝软包 + 前沿双压线 + 微反光)
                    const seatX = cx + 4.2;
                    const seatY = cy + 6.5;
                    const seatW = 9.6;
                    const seatH = 12.5;
                    ctx.fillStyle = '#1e3a8a';
                    ctx.fillRect(seatX, seatY, seatW, seatH);

                    // 坐垫前沿弧形凸起/缝线 (面向南侧大厅中央)
                    ctx.fillStyle = '#2563eb';
                    ctx.fillRect(seatX + 0.5, seatY + seatH - 3, seatW - 1, 2.5);
                    ctx.strokeStyle = 'rgba(56, 189, 248, 0.6)';
                    ctx.lineWidth = 0.8;
                    ctx.strokeRect(seatX, seatY, seatW, seatH);

                    // 靠背与坐垫结合处阴影
                    ctx.fillStyle = '#090d16';
                    ctx.fillRect(seatX, seatY, seatW, 1.5);
                }

                // 沙发底盘间的实木/大理石连接小几
                ctx.fillStyle = '#0b1320';
                for (let i = 0; i < 3; i++) {
                    ctx.fillRect(p.x + (i + 1) * 22 - 4, p.y + 6, 4, 10);
                    ctx.fillStyle = 'rgba(245, 158, 11, 0.4)';
                    ctx.fillRect(p.x + (i + 1) * 22 - 3, p.y + 9, 2, 2);
                    ctx.fillStyle = '#0b1320';
                }

            } else if (isTerminalSeat) {
                // ==================== 候机大厅连排金属横梁排椅 (面向大厅中央: 朝北/朝上) ====================
                // 1. 底层贯穿式铝合金金属主横梁 (Tandem Seating Beam) 与阴影
                ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
                ctx.fillRect(p.x - 1, p.y + 4, 4 * 22, 18);

                // 金属主横梁
                ctx.fillStyle = '#334155';
                ctx.fillRect(p.x - 2, p.y + 6, 4 * 22, 3.5);
                ctx.strokeStyle = '#64748b';
                ctx.lineWidth = 0.8;
                ctx.strokeRect(p.x - 2, p.y + 6, 4 * 22, 3.5);

                // 两端与中间的金属压铸底脚 (Floor Mounts)
                ctx.fillStyle = '#94a3b8';
                ctx.fillRect(p.x - 3, p.y + 4, 3, 14);
                ctx.fillRect(p.x + 4 * 22 - 2, p.y + 4, 3, 14);
                ctx.fillRect(p.x + 2 * 22 - 1.5, p.y + 4, 3, 14);

                // 2. 四连排符合人体工学的现代候机工程贝壳椅 (面朝北/朝上)
                for (let i = 0; i < 4; i++) {
                    const cx = p.x + i * 22;
                    const cy = p.y;

                    // 南侧靠背 (置于南端，使用者面朝北仰望中央航班屏): 弧形现代模压靠背
                    const backY = cy + 13;
                    const backH = 5.5;
                    ctx.fillStyle = '#0f172a';
                    ctx.fillRect(cx + 2, backY, 14, backH);
                    ctx.strokeStyle = '#00FF66'; // 机场航站楼主色调青绿发光边框
                    ctx.lineWidth = 0.9;
                    ctx.strokeRect(cx + 2, backY, 14, backH);

                    // 靠背防滑透气槽
                    ctx.fillStyle = '#00FF66';
                    ctx.fillRect(cx + 4.5, backY + 2, 9, 1.2);

                    // 细长流线型不锈钢金属扶手 (分隔每个座位)
                    // 左侧扶手
                    ctx.fillStyle = '#64748b';
                    ctx.fillRect(cx + 1, cy + 2, 1.8, 14);
                    ctx.fillStyle = '#cbd5e1';
                    ctx.fillRect(cx + 1.2, cy + 2, 1, 14);

                    // 右侧扶手
                    ctx.fillStyle = '#64748b';
                    ctx.fillRect(cx + 15.2, cy + 2, 1.8, 14);
                    ctx.fillStyle = '#cbd5e1';
                    ctx.fillRect(cx + 15.4, cy + 2, 1, 14);

                    // 朝北敞开的模压座面 (凹陷曲面造型，前沿瀑布流弧线)
                    const seatX = cx + 3;
                    const seatY = cy + 1.5;
                    const seatW = 12;
                    const seatH = 11.5;
                    ctx.fillStyle = '#064e3b'; // 航站楼深墨绿工程材料
                    ctx.fillRect(seatX, seatY, seatW, seatH);

                    // 座面北端前沿瀑布弧口高光 (突出面向北侧大厅中央)
                    ctx.fillStyle = '#00FF66';
                    ctx.fillRect(seatX + 1, seatY, seatW - 2, 2);
                    ctx.strokeStyle = 'rgba(0, 255, 102, 0.7)';
                    ctx.lineWidth = 0.8;
                    ctx.strokeRect(seatX, seatY, seatW, seatH);

                    // 靠背与座面转折处深色阴影凹槽
                    ctx.fillStyle = '#022c22';
                    ctx.fillRect(seatX, seatY + seatH - 1.5, seatW, 1.5);
                }
            } else if (isSubwaySeat) {
                // ==================== 关卡 5 地铁站台不锈钢连排候车长椅 (Subway Platform Tandem Passenger Benches) ====================
                const isUp = (p.facing === 'up');
                const numSeats = p.count || 4;

                // 1. 地面落影与贯穿式长条承重横梁 (Tandem Beam Dropshadow & Steel Beam)
                ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
                ctx.fillRect(p.x - 2, p.y + 3, numSeats * 22 + 4, 18);

                // 贯穿式不锈钢承重横梁
                ctx.fillStyle = '#334155';
                ctx.fillRect(p.x - 3, p.y + 7.5, numSeats * 22 + 6, 4);
                ctx.strokeStyle = '#64748b';
                ctx.lineWidth = 1;
                ctx.strokeRect(p.x - 3, p.y + 7.5, numSeats * 22 + 6, 4);

                // 地面压铸铸铁锚固脚 (Floor Anchor Mounts)
                ctx.fillStyle = '#1e293b';
                ctx.fillRect(p.x - 2, p.y + 3, 4, 16);
                ctx.fillRect(p.x + numSeats * 22 - 2, p.y + 3, 4, 16);
                if (numSeats >= 4) {
                    ctx.fillRect(p.x + Math.floor(numSeats / 2) * 22 - 2, p.y + 3, 4, 16);
                }

                // 2. 连排人体工学不锈钢微孔模压座椅 (根据 facing 呈现精确的 朝北/朝上 或 朝南/朝下 视角)
                for (let i = 0; i < numSeats; i++) {
                    const cx = p.x + i * 22;
                    const cy = p.y;

                    if (isUp) {
                        // === 座位朝向上方 / 北向 (使用者面朝北侧列车) ===
                        // 南侧靠背 (置于下方/南侧)
                        const backY = cy + 13.5;
                        const backH = 5.5;
                        ctx.fillStyle = '#1e293b';
                        ctx.fillRect(cx + 2, backY, 15, backH);
                        ctx.strokeStyle = '#64748b';
                        ctx.lineWidth = 0.9;
                        ctx.strokeRect(cx + 2, backY, 15, backH);

                        // 靠背地铁线路标识色镶嵌装饰线
                        ctx.fillStyle = '#38bdf8';
                        ctx.fillRect(cx + 4, backY + 1.8, 11, 1.5);

                        // 左右两侧流线型金属扶手 (从南侧靠背延伸至北侧座面前沿)
                        ctx.fillStyle = '#64748b';
                        ctx.fillRect(cx + 1, cy + 1.5, 2, 17);
                        ctx.fillRect(cx + 16, cy + 1.5, 2, 17);
                        ctx.fillStyle = '#cbd5e1';
                        ctx.fillRect(cx + 1.3, cy + 1.5, 0.8, 17);
                        ctx.fillRect(cx + 16.3, cy + 1.5, 0.8, 17);

                        // 北侧模压座面 (位于上方/北侧，朝上敞开)
                        const seatX = cx + 3;
                        const seatY = cy + 1.5;
                        const seatW = 13;
                        const seatH = 12;
                        ctx.fillStyle = '#0f172a';
                        ctx.fillRect(seatX, seatY, seatW, seatH);
                        ctx.fillStyle = '#1e293b';
                        ctx.fillRect(seatX + 1.5, seatY + 2, seatW - 3, seatH - 4);

                        // 座面北端前沿弧度与亮蓝包边 (高光倒角清晰指向北方)
                        ctx.fillStyle = '#38bdf8';
                        ctx.fillRect(seatX + 1, seatY, seatW - 2, 2);
                        ctx.strokeStyle = '#0284c7';
                        ctx.lineWidth = 0.8;
                        ctx.strokeRect(seatX, seatY, seatW, seatH);

                        // 靠背与座面转折凹槽
                        ctx.fillStyle = '#020617';
                        ctx.fillRect(seatX, seatY + seatH - 1.5, seatW, 1.5);

                    } else {
                        // === 座位朝向下方 / 南向 (使用者面朝南侧列车) ===
                        // 北侧靠背 (置于上方/北侧)
                        const backY = cy + 1;
                        const backH = 5.5;
                        ctx.fillStyle = '#1e293b';
                        ctx.fillRect(cx + 2, backY, 15, backH);
                        ctx.strokeStyle = '#64748b';
                        ctx.lineWidth = 0.9;
                        ctx.strokeRect(cx + 2, backY, 15, backH);

                        // 靠背地铁线路标识色镶嵌装饰线
                        ctx.fillStyle = '#38bdf8';
                        ctx.fillRect(cx + 4, backY + 2.2, 11, 1.5);

                        // 左右两侧流线型金属扶手 (从北侧靠背延伸至南侧座面前沿)
                        ctx.fillStyle = '#64748b';
                        ctx.fillRect(cx + 1, cy + 1.5, 2, 17);
                        ctx.fillRect(cx + 16, cy + 1.5, 2, 17);
                        ctx.fillStyle = '#cbd5e1';
                        ctx.fillRect(cx + 1.3, cy + 1.5, 0.8, 17);
                        ctx.fillRect(cx + 16.3, cy + 1.5, 0.8, 17);

                        // 南侧模压座面 (位于下方/南侧，朝下敞开)
                        const seatX = cx + 3;
                        const seatY = cy + 6.5;
                        const seatW = 13;
                        const seatH = 12;
                        ctx.fillStyle = '#0f172a';
                        ctx.fillRect(seatX, seatY, seatW, seatH);
                        ctx.fillStyle = '#1e293b';
                        ctx.fillRect(seatX + 1.5, seatY + 2, seatW - 3, seatH - 4);

                        // 座面南端前沿弧度与亮蓝包边 (高光倒角清晰指向南方)
                        ctx.fillStyle = '#38bdf8';
                        ctx.fillRect(seatX + 1, seatY + seatH - 2, seatW - 2, 2);
                        ctx.strokeStyle = '#0284c7';
                        ctx.lineWidth = 0.8;
                        ctx.strokeRect(seatX, seatY, seatW, seatH);

                        // 靠背与座面转折凹槽
                        ctx.fillStyle = '#020617';
                        ctx.fillRect(seatX, seatY, seatW, 1.5);
                    }
                }
            } else {
                // 通用排椅 (如其他关卡长椅等)
                ctx.fillStyle = '#334155';
                ctx.fillRect(p.x, p.y + 4, 4 * 22, 10);
                for (let i = 0; i < 4; i++) {
                    ctx.fillStyle = '#1e293b';
                    ctx.fillRect(p.x + i * 22 + 1, p.y + 1, 16, 16);
                    ctx.strokeStyle = '#64748b';
                    ctx.strokeRect(p.x + i * 22 + 1, p.y + 1, 16, 16);
                }
            }

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isTrainLevel && (p.type === 'luxury_bed' || lbl.includes('LUXURY BED'))) {
            // VIP Presidential Suite King-Size Luxury Bed (总统套房真皮大床 - 床头靠左, 床尾靠右)
            ctx.save();
            ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            const bedH = p.h - 4;

            // 1. Carved Mahogany Headboard Frame on LEFT Edge (床头 - 最左侧暗红木高靠背与金边)
            ctx.fillStyle = '#2c0e06';
            ctx.fillRect(p.x, p.y, 8, p.h);
            ctx.fillStyle = '#d97706'; // Gold accent line
            ctx.fillRect(p.x + 6.5, p.y, 1.5, p.h);

            // 2. Leather Headrest Backing on LEFT (床头软包)
            ctx.fillStyle = '#4c0519'; // Rich burgundy leather
            ctx.fillRect(p.x + 8, p.y + 2, 6, bedH);

            // 3. Two Fluffy Ivory Pillows against the Headboard on LEFT (床头靠左双羽绒枕头 - 枕头在左侧)
            const pillowW = 12;
            const pillowH = Math.floor(bedH * 0.42);
            ctx.fillStyle = '#f8fafc'; // Ivory pillows
            ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 0.6;
            // Top Pillow (Left side, top)
            ctx.fillRect(p.x + 15, p.y + 3, pillowW, pillowH);
            ctx.strokeRect(p.x + 15, p.y + 3, pillowW, pillowH);
            // Bottom Pillow (Left side, bottom)
            ctx.fillRect(p.x + 15, p.y + p.h - 3 - pillowH, pillowW, pillowH);
            ctx.strokeRect(p.x + 15, p.y + p.h - 3 - pillowH, pillowW, pillowH);

            // 4. White Sheet Layer Folded Back (左侧翻折白床单)
            const quiltX = p.x + 14;
            const quiltW = p.w - 20;
            ctx.fillStyle = '#f1f5f9';
            ctx.fillRect(quiltX, p.y + 2, 14, bedH);

            // 5. Silk Duvet Quilt (床身丝绸金红被褥 - 向右延伸)
            ctx.fillStyle = '#881337'; // Rosewood silk duvet
            ctx.fillRect(quiltX + 10, p.y + 2, quiltW - 10, bedH);
            ctx.strokeStyle = '#be123c'; ctx.lineWidth = 0.8;
            ctx.strokeRect(quiltX + 10, p.y + 2, quiltW - 10, bedH);

            // 6. Golden Satin Bed Runner Throw on RIGHT / Foot of Bed (床尾巾 - 明确在右侧)
            ctx.fillStyle = '#d97706';
            ctx.fillRect(p.x + p.w - 18, p.y + 2, 10, bedH);
            ctx.fillStyle = '#b45309';
            ctx.fillRect(p.x + p.w - 18, p.y + 2, 2, bedH); // Fringe border

            // 7. Mahogany Footboard Frame on RIGHT Edge (床尾 - 右侧低矮木立框)
            ctx.fillStyle = '#2c0e06';
            ctx.fillRect(p.x + p.w - 4, p.y, 4, p.h);
            ctx.strokeStyle = '#d97706'; ctx.lineWidth = 0.8;
            ctx.strokeRect(p.x + p.w - 4, p.y, 4, p.h);

            ctx.restore();
            drawPropTagLabel(p);

        } else if (p.type === 'bed' || lbl.includes('BED')) {
            // High-fidelity bed drawing (Standard vs Luxury with 4-way orientation support)
            // 1. Shadow
            ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            const isLuxury = lbl.includes('OWNER') || lbl.includes('MASTER') || lbl.includes('GUEST') || lbl.includes('VIP') || lbl.includes('KING') || lbl.includes('豪华') || lbl.includes('欧式');
            
            // 2. Bed Base (Teak wood frame for staff, rich royal mahogany wood for luxury)
            ctx.fillStyle = isLuxury ? '#2a1205' : '#78350f'; 
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = isLuxury ? '#d97706' : '#451a03';
            ctx.lineWidth = isLuxury ? 2 : 1.5;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // 3. Mattress / Bed Sheet (Clean white for staff, premium silk ivory/champagne for luxury)
            ctx.fillStyle = isLuxury ? '#fdfbf7' : '#f8fafc'; 
            ctx.fillRect(p.x + 2, p.y + 2, p.w - 4, p.h - 4);

            // Determine facing
            let face = p.facing || 'up';

            if (face === 'left') {
                // Headboard on the left
                if (isLuxury) {
                    ctx.fillStyle = '#3b1a0e';
                    ctx.fillRect(p.x - 2, p.y - 1, 5, p.h + 2);
                    ctx.strokeStyle = '#d97706';
                    ctx.strokeRect(p.x - 2, p.y - 1, 5, p.h + 2);

                    // Two luxury pillows
                    ctx.fillStyle = '#f1f5f9';
                    ctx.strokeStyle = '#cbd5e1';
                    ctx.lineWidth = 1;
                    const pillH = (p.h - 10) / 2;
                    ctx.fillRect(p.x + 4, p.y + 4, 11, pillH);
                    ctx.strokeRect(p.x + 4, p.y + 4, 11, pillH);
                    ctx.fillRect(p.x + 4, p.y + 6 + pillH, 11, pillH);
                    ctx.strokeRect(p.x + 4, p.y + 6 + pillH, 11, pillH);
                } else {
                    ctx.fillStyle = '#cbd5e1'; 
                    ctx.fillRect(p.x + 4, p.y + 4, 10, p.h - 8);
                    ctx.strokeStyle = '#94a3b8';
                    ctx.strokeRect(p.x + 4, p.y + 4, 10, p.h - 8);
                }

                // 5. Folded Blanket / Duvet (Burgundy / Royal Wine Red silk for luxury)
                const blanketColor = isLuxury ? '#7f1d1d' : '#1e3a8a';
                ctx.fillStyle = blanketColor;
                ctx.fillRect(p.x + p.w - 20, p.y + 2, 18, p.h - 4);
                if (isLuxury) {
                    // Golden elegant details on royal wine red blanket
                    ctx.fillStyle = '#fbbf24';
                    ctx.fillRect(p.x + p.w - 16, p.y + 4, 2, p.h - 8);
                    ctx.fillRect(p.x + p.w - 10, p.y + 4, 2, p.h - 8);
                } else {
                    ctx.fillStyle = '#3b82f6';
                    ctx.fillRect(p.x + p.w - 14, p.y + 4, 3, p.h - 8);
                }
            } else if (face === 'right') {
                // Headboard on the right
                if (isLuxury) {
                    ctx.fillStyle = '#3b1a0e';
                    ctx.fillRect(p.x + p.w - 3, p.y - 1, 5, p.h + 2);
                    ctx.strokeStyle = '#d97706';
                    ctx.strokeRect(p.x + p.w - 3, p.y - 1, 5, p.h + 2);

                    ctx.fillStyle = '#f1f5f9';
                    ctx.strokeStyle = '#cbd5e1';
                    ctx.lineWidth = 1;
                    const pillH = (p.h - 10) / 2;
                    ctx.fillRect(p.x + p.w - 15, p.y + 4, 11, pillH);
                    ctx.strokeRect(p.x + p.w - 15, p.y + 4, 11, pillH);
                    ctx.fillRect(p.x + p.w - 15, p.y + 6 + pillH, 11, pillH);
                    ctx.strokeRect(p.x + p.w - 15, p.y + 6 + pillH, 11, pillH);
                } else {
                    ctx.fillStyle = '#cbd5e1'; 
                    ctx.fillRect(p.x + p.w - 14, p.y + 4, 10, p.h - 8);
                    ctx.strokeStyle = '#94a3b8';
                    ctx.strokeRect(p.x + p.w - 14, p.y + 4, 10, p.h - 8);
                }

                const blanketColor = isLuxury ? '#7f1d1d' : '#1e3a8a';
                ctx.fillStyle = blanketColor;
                ctx.fillRect(p.x + 2, p.y + 2, 18, p.h - 4);
                if (isLuxury) {
                    ctx.fillStyle = '#fbbf24';
                    ctx.fillRect(p.x + 6, p.y + 4, 2, p.h - 8);
                    ctx.fillRect(p.x + 12, p.y + 4, 2, p.h - 8);
                } else {
                    ctx.fillStyle = '#3b82f6';
                    ctx.fillRect(p.x + 6, p.y + 4, 3, p.h - 8);
                }
            } else if (face === 'down') {
                if (isLuxury) {
                    ctx.fillStyle = '#3b1a0e';
                    ctx.fillRect(p.x - 1, p.y + p.h - 2, p.w + 2, 5);
                    ctx.strokeStyle = '#d97706';
                    ctx.strokeRect(p.x - 1, p.y + p.h - 2, p.w + 2, 5);

                    ctx.fillStyle = '#f1f5f9';
                    ctx.strokeStyle = '#cbd5e1';
                    ctx.lineWidth = 1;
                    const pillW = (p.w - 10) / 2;
                    ctx.fillRect(p.x + 4, p.y + p.h - 15, pillW, 11);
                    ctx.strokeRect(p.x + 4, p.y + p.h - 15, pillW, 11);
                    ctx.fillRect(p.x + 6 + pillW, p.y + p.h - 15, pillW, 11);
                    ctx.strokeRect(p.x + 6 + pillW, p.y + p.h - 15, pillW, 11);
                } else {
                    ctx.fillStyle = '#cbd5e1'; 
                    ctx.fillRect(p.x + 4, p.y + p.h - 14, p.w - 8, 10);
                    ctx.strokeStyle = '#94a3b8';
                    ctx.strokeRect(p.x + 4, p.y + p.h - 14, p.w - 8, 10);
                }

                const blanketColor = isLuxury ? '#7f1d1d' : '#1e3a8a';
                ctx.fillStyle = blanketColor;
                ctx.fillRect(p.x + 2, p.y + 2, p.w - 4, 18);
                if (isLuxury) {
                    ctx.fillStyle = '#fbbf24';
                    ctx.fillRect(p.x + 4, p.y + 6, p.w - 8, 2);
                    ctx.fillRect(p.x + 4, p.y + 12, p.w - 8, 2);
                } else {
                    ctx.fillStyle = '#3b82f6';
                    ctx.fillRect(p.x + 4, p.y + 6, p.w - 8, 3);
                }
            } else {
                if (isLuxury) {
                    ctx.fillStyle = '#3b1a0e';
                    ctx.fillRect(p.x - 1, p.y - 3, p.w + 2, 5);
                    ctx.strokeStyle = '#d97706';
                    ctx.strokeRect(p.x - 1, p.y - 3, p.w + 2, 5);

                    ctx.fillStyle = '#f1f5f9';
                    ctx.strokeStyle = '#cbd5e1';
                    ctx.lineWidth = 1;
                    const pillW = (p.w - 10) / 2;
                    ctx.fillRect(p.x + 4, p.y + 4, pillW, 11);
                    ctx.strokeRect(p.x + 4, p.y + 4, pillW, 11);
                    ctx.fillRect(p.x + 6 + pillW, p.y + 4, pillW, 11);
                    ctx.strokeRect(p.x + 6 + pillW, p.y + 4, pillW, 11);
                } else {
                    ctx.fillStyle = '#cbd5e1'; 
                    ctx.fillRect(p.x + 4, p.y + 4, p.w - 8, 10);
                    ctx.strokeStyle = '#94a3b8';
                    ctx.strokeRect(p.x + 4, p.y + 4, p.w - 8, 10);
                }

                const blanketColor = isLuxury ? '#7f1d1d' : '#1e3a8a';
                ctx.fillStyle = blanketColor;
                ctx.fillRect(p.x + 2, p.y + p.h - 20, p.w - 4, 18);
                if (isLuxury) {
                    ctx.fillStyle = '#fbbf24';
                    ctx.fillRect(p.x + 4, p.y + p.h - 16, p.w - 8, 2);
                    ctx.fillRect(p.x + 4, p.y + p.h - 10, p.w - 8, 2);
                } else {
                    ctx.fillStyle = '#3b82f6';
                    ctx.fillRect(p.x + 4, p.y + p.h - 14, p.w - 8, 3);
                }
            }

            drawPropTagLabel(p);

        } else if (p.type === 'elevator' || lbl.includes('ELEVATOR') || lbl.includes('电梯')) {
            // High-fidelity luxury brass & marble hotel elevator cab
            ctx.save();
            
            // 1. Drop Shadow
            ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.fillRect(p.x + 4, p.y + 4, p.w, p.h);
            
            // Outer Elevator Cab Frame (Polished dark mahogany & brass border)
            ctx.fillStyle = '#1e1b18';
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#d97706'; // Gold outer trim
            ctx.lineWidth = 2;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // Cab Floor Interior (Dark granite floor with brass inlay)
            ctx.fillStyle = '#292524';
            ctx.fillRect(p.x + 3, p.y + 3, p.w - 6, p.h - 6);
            ctx.strokeStyle = '#78350f';
            ctx.strokeRect(p.x + 5, p.y + 5, p.w - 10, p.h - 10);

            // Brass Handrails inside cab
            ctx.fillStyle = '#f59e0b';
            ctx.fillRect(p.x + 6, p.y + 6, p.w - 12, 2); // North rail
            ctx.fillRect(p.x + 6, p.y + 6, 2, p.h - 12); // West rail
            ctx.fillRect(p.x + p.w - 8, p.y + 6, 2, p.h - 12); // East rail

            // Sliding Brushed Steel Doors (Split doors with center gap)
            const doorW = (p.w - 12) / 2;
            const doorH = p.h - 10;
            
            // Left Door
            ctx.fillStyle = '#475569';
            ctx.fillRect(p.x + 6, p.y + 5, doorW, doorH);
            ctx.strokeStyle = '#94a3b8';
            ctx.lineWidth = 1;
            ctx.strokeRect(p.x + 6, p.y + 5, doorW, doorH);

            // Right Door
            ctx.fillStyle = '#475569';
            ctx.fillRect(p.x + 6 + doorW, p.y + 5, doorW, doorH);
            ctx.strokeRect(p.x + 6 + doorW, p.y + 5, doorW, doorH);

            // Door Center Seam & Glint Line
            ctx.strokeStyle = '#cbd5e1';
            ctx.beginPath();
            ctx.moveTo(p.x + 6 + doorW, p.y + 5);
            ctx.lineTo(p.x + 6 + doorW, p.y + 5 + doorH);
            ctx.stroke();

            // Elevator Header Floor Indicator Box (Display: "1F ▲")
            const indW = Math.min(36, p.w - 12);
            const indH = 8;
            const indX = p.x + (p.w - indW) / 2;
            const indY = p.y + 1;
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(indX, indY, indW, indH);
            ctx.strokeStyle = '#b45309';
            ctx.strokeRect(indX, indY, indW, indH);

            // Green LED text "1F ▲"
            ctx.fillStyle = '#22c55e';
            ctx.font = 'bold 7px monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('1F ▲', indX + indW / 2, indY + indH / 2);

            // Call button panel on the right outer frame
            ctx.fillStyle = '#f59e0b';
            ctx.fillRect(p.x + p.w - 4, p.y + p.h / 2 - 4, 3, 8);
            ctx.fillStyle = '#22c55e';
            ctx.fillRect(p.x + p.w - 3, p.y + p.h / 2 - 3, 1, 2);

            ctx.restore();
            drawPropTagLabel(p);

        } else if (p.type === 'sofa' || lbl.includes('SOFA') || lbl.includes('CHAIR') || lbl.includes('COUCH')) {
            // High-fidelity luxury leather sofa drawing
            // 1. Shadow
            ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
            ctx.fillRect(p.x + 4, p.y + 4, p.w, p.h);

            // 2. Base cushion / main couch body color selection
            const isWhite = (p.color === 'white' || (lbl.includes('WHITE') && p.color !== 'brown') || (lbl.includes('CHAIR') && !lbl.includes('STUDY') && p.color !== 'brown')) && !lbl.includes('OWNER') && !lbl.includes('MASTER') && !lbl.includes('VIP');
            const baseColor = isWhite ? '#f8fafc' : '#451a03'; // White leather vs Dark brown leather
            const strokeColor = isWhite ? '#cbd5e1' : '#d97706'; // Slate vs Golden brown stitching
            const accentColor = isWhite ? '#e2e8f0' : '#78350f'; // Shaded backrest/armrest

            ctx.fillStyle = baseColor;
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = strokeColor;
            ctx.lineWidth = 1.5;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // 3. Backrest & Armrest depending on custom facing orientation
            let face = p.facing;
            if (!face) {
                face = (p.w >= p.h) ? 'down' : 'right'; // fallback
            }

            ctx.fillStyle = accentColor;
            if (face === 'down') {
                // Backrest at top, arms on left/right
                ctx.fillRect(p.x, p.y, p.w, 4); // backrest
                ctx.strokeRect(p.x, p.y, p.w, 4);
                ctx.fillRect(p.x, p.y, 4, p.h); // left arm
                ctx.strokeRect(p.x, p.y, 4, p.h);
                ctx.fillRect(p.x + p.w - 4, p.y, 4, p.h); // right arm
                ctx.strokeRect(p.x + p.w - 4, p.y, 4, p.h);

                // Cushion split line
                ctx.strokeStyle = strokeColor;
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(p.x + p.w / 2, p.y + 4);
                ctx.lineTo(p.x + p.w / 2, p.y + p.h);
                ctx.stroke();
            } else if (face === 'up') {
                // Backrest at bottom, arms on left/right
                ctx.fillRect(p.x, p.y + p.h - 4, p.w, 4); // backrest
                ctx.strokeRect(p.x, p.y + p.h - 4, p.w, 4);
                ctx.fillRect(p.x, p.y, 4, p.h); // left arm
                ctx.strokeRect(p.x, p.y, 4, p.h);
                ctx.fillRect(p.x + p.w - 4, p.y, 4, p.h); // right arm
                ctx.strokeRect(p.x + p.w - 4, p.y, 4, p.h);

                // Cushion split line
                ctx.strokeStyle = strokeColor;
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(p.x + p.w / 2, p.y);
                ctx.lineTo(p.x + p.w / 2, p.y + p.h - 4);
                ctx.stroke();
            } else if (face === 'right') {
                // Backrest at left, arms on top/bottom
                ctx.fillRect(p.x, p.y, 4, p.h); // backrest
                ctx.strokeRect(p.x, p.y, 4, p.h);
                ctx.fillRect(p.x, p.y, p.w, 4); // top arm
                ctx.strokeRect(p.x, p.y, p.w, 4);
                ctx.fillRect(p.x, p.y + p.h - 4, p.w, 4); // bottom arm
                ctx.strokeRect(p.x, p.y + p.h - 4, p.w, 4);

                // Cushion split line
                ctx.strokeStyle = strokeColor;
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(p.x + 4, p.y + p.h / 2);
                ctx.lineTo(p.x + p.w, p.y + p.h / 2);
                ctx.stroke();
            } else if (face === 'left') {
                // Backrest at right, arms on top/bottom
                ctx.fillRect(p.x + p.w - 4, p.y, 4, p.h); // backrest
                ctx.strokeRect(p.x + p.w - 4, p.y, 4, p.h);
                ctx.fillRect(p.x, p.y, p.w, 4); // top arm
                ctx.strokeRect(p.x, p.y, p.w, 4);
                ctx.fillRect(p.x, p.y + p.h - 4, p.w, 4); // bottom arm
                ctx.strokeRect(p.x, p.y + p.h - 4, p.w, 4);

                // Cushion split line
                ctx.strokeStyle = strokeColor;
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(p.x, p.y + p.h / 2);
                ctx.lineTo(p.x + p.w - 4, p.y + p.h / 2);
                ctx.stroke();
            }

            // 4. Luxurious decorative details for high-end owner/master/VIP sofas
            const isLuxurySofa = lbl.includes('STUDY') || lbl.includes('OWNER') || lbl.includes('MASTER') || lbl.includes('VIP');
            if (isLuxurySofa) {
                // Button tufting / stitching pattern on the cushions
                ctx.fillStyle = '#1c0a00'; // Dark leather tuft button
                ctx.strokeStyle = '#d97706'; // Golden stitch circle
                ctx.lineWidth = 0.5;

                // Tufting positions based on size
                if (p.w > p.h) {
                    // Horizontal sofa
                    const tuftCount = p.w > 80 ? 4 : 2;
                    const step = p.w / (tuftCount + 1);
                    for (let i = 1; i <= tuftCount; i++) {
                        const tx = p.x + i * step;
                        const ty = p.y + p.h / 2;
                        ctx.beginPath(); ctx.arc(tx, ty, 1.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
                    }
                } else {
                    // Vertical sofa
                    const tuftCount = p.h > 80 ? 4 : 2;
                    const step = p.h / (tuftCount + 1);
                    for (let i = 1; i <= tuftCount; i++) {
                        const tx = p.x + p.w / 2;
                        const ty = p.y + i * step;
                        ctx.beginPath(); ctx.arc(tx, ty, 1.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
                    }
                }

                // Add unique colorful throw pillows to make each room's sofa look different!
                if (lbl.includes('MASTER') && lbl.includes('LONG')) {
                    // Master Long Couch gets two gold silk throw pillows at both ends
                    ctx.fillStyle = '#fbbf24'; // Gold
                    ctx.strokeStyle = '#d97706';
                    ctx.lineWidth = 1;
                    // Pillow Left
                    ctx.fillRect(p.x + 8, p.y + 6, 10, 10);
                    ctx.strokeRect(p.x + 8, p.y + 6, 10, 10);
                    // Pillow Right
                    ctx.fillRect(p.x + p.w - 18, p.y + 6, 10, 10);
                    ctx.strokeRect(p.x + p.w - 18, p.y + 6, 10, 10);
                } else if (lbl.includes('MASTER')) {
                    // Master couch gets a single crimson red throw pillow
                    ctx.fillStyle = '#ef4444'; // Crimson
                    ctx.strokeStyle = '#b91c1c';
                    ctx.lineWidth = 1;
                    if (p.w > p.h) {
                        ctx.fillRect(p.x + p.w/2 - 5, p.y + 6, 10, 10);
                        ctx.strokeRect(p.x + p.w/2 - 5, p.y + 6, 10, 10);
                    } else {
                        ctx.fillRect(p.x + 6, p.y + p.h/2 - 5, 10, 10);
                        ctx.strokeRect(p.x + 6, p.y + p.h/2 - 5, 10, 10);
                    }
                } else if (lbl.includes('VIP')) {
                    // VIP couch gets an emerald green silk throw pillow
                    ctx.fillStyle = '#10b981'; // Emerald
                    ctx.strokeStyle = '#047857';
                    ctx.lineWidth = 1;
                    if (p.w > p.h) {
                        ctx.fillRect(p.x + p.w/2 - 5, p.y + 6, 10, 10);
                        ctx.strokeRect(p.x + p.w/2 - 5, p.y + 6, 10, 10);
                    } else {
                        ctx.fillRect(p.x + 6, p.y + p.h/2 - 5, 10, 10);
                        ctx.strokeRect(p.x + 6, p.y + p.h/2 - 5, 10, 10);
                    }
                } else if (lbl.includes('STUDY')) {
                    // Study chairs are rounded executive armchairs!
                    ctx.strokeStyle = '#fbbf24'; // Shiny gold rivets
                    ctx.lineWidth = 1.2;
                    ctx.beginPath();
                    if (face === 'right') {
                        ctx.arc(p.x + 4, p.y + p.h/2, p.h/3, -Math.PI/2, Math.PI/2);
                    } else {
                        ctx.arc(p.x + p.w - 4, p.y + p.h/2, p.h/3, Math.PI/2, -Math.PI/2);
                    }
                    ctx.stroke();
                }
            }

            drawPropTagLabel(p);

        } else if (p.type === 'cash_rack' || lbl.includes('CASH') || lbl.includes('RACK')) {
            // Ultra-realistic cash and gold storage rack drawing
            // 1. Shadow
            ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
            ctx.fillRect(p.x + 4, p.y + 4, p.w, p.h);

            // 2. Base steel frame
            ctx.fillStyle = '#1e293b'; // Slate dark grey rack
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#64748b'; // Metallic steel borders
            ctx.lineWidth = 2;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // 3. Draw shelves/dividers (4 columns/compartments)
            ctx.strokeStyle = '#475569';
            ctx.lineWidth = 1.5;
            const cols = 4;
            const colW = p.w / cols;
            for (let i = 1; i < cols; i++) {
                ctx.beginPath();
                ctx.moveTo(p.x + i * colW, p.y);
                ctx.lineTo(p.x + i * colW, p.y + p.h);
                ctx.stroke();
            }

            // 4. Fill compartments with money stacks and gold bars alternately!
            for (let i = 0; i < cols; i++) {
                const startX = p.x + i * colW + 3;
                const endX = p.x + (i + 1) * colW - 3;
                const currentW = endX - startX;
                
                if (i % 2 === 0) {
                    // Gold bars: Draw shiny yellow golden rectangles with orange highlights
                    ctx.fillStyle = '#f59e0b'; // Gold base
                    ctx.fillRect(startX, p.y + 3, currentW, p.h - 6);
                    
                    // Shiny highlights
                    ctx.fillStyle = '#fef08a'; // Golden shine
                    for (let gy = p.y + 5; gy < p.y + p.h - 5; gy += 4) {
                        ctx.fillRect(startX + 2, gy, currentW - 4, 1.5);
                    }
                    // Border around gold pile
                    ctx.strokeStyle = '#d97706';
                    ctx.lineWidth = 1;
                    ctx.strokeRect(startX, p.y + 3, currentW, p.h - 6);
                } else {
                    // Dollar bundles: Draw emerald green rectangles with a white ribbon/strap in the center
                    ctx.fillStyle = '#10b981'; // Money green
                    ctx.fillRect(startX, p.y + 3, currentW, p.h - 6);
                    
                    // White strap/band in the center of the bundle
                    ctx.fillStyle = '#f8fafc'; // Clean white paper strap
                    ctx.fillRect(startX + currentW / 2 - 2, p.y + 3, 4, p.h - 6);
                    
                    // Money paper lines
                    ctx.strokeStyle = '#047857';
                    ctx.lineWidth = 1;
                    ctx.strokeRect(startX, p.y + 3, currentW, p.h - 6);
                }
            }

            // Red security LED indicator
            ctx.fillStyle = '#ef4444'; 
            ctx.beginPath();
            ctx.arc(p.x + 6, p.y + p.h / 2, 2, 0, Math.PI * 2);
            ctx.fill();

            drawPropTagLabel(p);

        } else if (p.type === 'deposit_boxes' || lbl.includes('DEPOSIT') || lbl.includes('BOXES')) {
            // High-fidelity Safe Deposit Lockers
            ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
            ctx.fillRect(p.x + 4, p.y + 4, p.w, p.h);

            // Metallic safe base
            ctx.fillStyle = '#334155'; // Dark slate
            ctx.fillRect(p.x, p.y, p.w, p.h);
            
            ctx.strokeStyle = '#94a3b8'; // Metallic grey frame
            ctx.lineWidth = 2;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // Draw a grid of safe deposit box doors
            const rows = p.h > 45 ? 3 : 2;
            const cols = p.w > 65 ? 4 : 3;
            const boxW = p.w / cols;
            const boxH = p.h / rows;

            for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols; c++) {
                    const bx = p.x + c * boxW;
                    const by = p.y + r * boxH;
                    
                    // Box borders
                    ctx.strokeStyle = '#475569';
                    ctx.lineWidth = 1;
                    ctx.strokeRect(bx, by, boxW, boxH);
                    
                    // Golden keyhole dot
                    ctx.fillStyle = '#eab308';
                    ctx.beginPath();
                    ctx.arc(bx + boxW * 0.3, by + boxH * 0.5, 1.5, 0, Math.PI * 2);
                    ctx.fill();

                    // Tiny lock latch line
                    ctx.strokeStyle = '#1e293b';
                    ctx.beginPath();
                    ctx.moveTo(bx + boxW * 0.3, by + boxH * 0.5);
                    ctx.lineTo(bx + boxW * 0.5, by + boxH * 0.5);
                    ctx.stroke();

                    // Miniature indicator LED
                    ctx.fillStyle = (r + c) % 3 === 0 ? '#10b981' : '#ef4444'; // blink-like static lights
                    ctx.fillRect(bx + boxW - 5, by + 3, 2, 2);
                }
            }

            drawPropTagLabel(p);

        } else if (p.type === 'wardrobe' || lbl.includes('WARDROBE') || lbl.includes('CLOSET') || (isHotelLevel && lbl.includes('CABINET') && p.type !== 'display_cabinet') || lbl.includes('衣柜')) {
            // High-fidelity luxury wardrobe/closet with clothes, hangers, and shelves of daily supplies
            ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            // 1. Solid Mahogany/Teak wood outer body
            ctx.fillStyle = '#2c1a04'; // Deep luxurious wood
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#d97706'; // Golden wood-grain/brass trim
            ctx.lineWidth = 1.8;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // 2. Wardrobe split into clothes-hanging bay (left) and shelves bay (right)
            const dividerX = p.x + p.w * 0.58;
            ctx.strokeStyle = '#543f33';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(dividerX, p.y);
            ctx.lineTo(dividerX, p.y + p.h);
            ctx.stroke();

            // === LEFT BAY: CLOTHES AND HANGERS ===
            // Hanging rod
            ctx.strokeStyle = '#94a3b8'; // Metal hanger pole
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(p.x + 6, p.y + p.h/2);
            ctx.lineTo(dividerX - 4, p.y + p.h/2);
            ctx.stroke();

            // Hanging clothes
            const garmentColors = ['#ef4444', '#3b82f6', '#10b981', '#fbbf24', '#ec4899', '#f8fafc'];
            let currentCX = p.x + 10;
            const leftLimit = dividerX - 8;
            let index = 0;
            while (currentCX < leftLimit) {
                // Little hanger hook (thin curved grey stroke above rod)
                ctx.strokeStyle = '#94a3b8';
                ctx.lineWidth = 0.8;
                ctx.beginPath();
                ctx.arc(currentCX, p.y + p.h/2 - 2, 1.8, Math.PI, 0);
                ctx.stroke();

                // Colored garment rect below rod
                ctx.fillStyle = garmentColors[index % garmentColors.length];
                ctx.fillRect(currentCX - 3, p.y + p.h/2 + 1, 6, p.h * 0.45);
                ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
                ctx.lineWidth = 0.5;
                ctx.strokeRect(currentCX - 3, p.y + p.h/2 + 1, 6, p.h * 0.45);

                currentCX += 10;
                index++;
            }

            // === RIGHT BAY: SHELVES & FOLDED LINENS ===
            // 2 Stacked supply sections on right side
            // Horizontal shelf divider
            ctx.strokeStyle = '#543f33';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(dividerX, p.y + p.h/2);
            ctx.lineTo(p.x + p.w, p.y + p.h/2);
            ctx.stroke();

            // Shelf 1 (Top-Right): Neatly folded white/cream luxury bath towels
            ctx.fillStyle = '#f8fafc'; // Ivory towels
            ctx.fillRect(dividerX + 4, p.y + 3, p.w * 0.3, 3);
            ctx.fillStyle = '#f1f5f9';
            ctx.fillRect(dividerX + 4, p.y + 7, p.w * 0.3, 3);

            // Shelf 2 (Bottom-Right): Neatly folded silk lavender/blue linens
            ctx.fillStyle = '#bae6fd'; // Light blue sheets
            ctx.fillRect(dividerX + 4, p.y + p.h/2 + 3, p.w * 0.3, 3);
            ctx.fillStyle = '#e0f2fe';
            ctx.fillRect(dividerX + 4, p.y + p.h/2 + 7, p.w * 0.3, 3);

            // 3. Sliding Glass reflection overlay & handles
            // Elegant gold sliding door handles
            ctx.fillStyle = '#fbbf24';
            ctx.fillRect(p.x + p.w/2 - 3, p.y + 4, 1.5, p.h - 8);
            ctx.fillRect(p.x + p.w/2 + 1.5, p.y + 4, 1.5, p.h - 8);

            // Diagonal high-gloss glass reflection lines
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(p.x + 8, p.y + 2);
            ctx.lineTo(p.x + p.w - 8, p.y + p.h - 2);
            ctx.stroke();

            drawPropTagLabel(p);

        } else if (p.type === 'stair' || p.type === 'stairs' || lbl.includes('STAIR') || lbl.includes('楼梯') || lbl.includes('STEP')) {
            // Elegant wooden stairs
            ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);
            ctx.fillStyle = '#341a04'; 
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#1e0c02';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(p.x, p.y, p.w, p.h);
            const stepCount = Math.max(4, Math.floor(p.h / 14));
            const stepH = p.h / stepCount;
            for (let i = 0; i < stepCount; i++) {
                const sy = p.y + i * stepH;
                ctx.fillStyle = i % 2 === 0 ? '#512d11' : '#45220c';
                ctx.fillRect(p.x, sy, p.w, stepH);
                ctx.fillStyle = '#fbbf24'; 
                ctx.fillRect(p.x, sy + stepH - 1.5, p.w, 1.5);
                ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
                ctx.fillRect(p.x, sy, p.w, 1.5);
            }
            ctx.strokeStyle = '#22c55e';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(p.x + p.w/2, p.y + p.h - 10);
            ctx.lineTo(p.x + p.w/2, p.y + 10);
            ctx.stroke();
            ctx.fillStyle = '#22c55e';
            ctx.beginPath();
            ctx.moveTo(p.x + p.w/2 - 4, p.y + 14);
            ctx.lineTo(p.x + p.w/2, p.y + 8);
            ctx.lineTo(p.x + p.w/2 + 4, p.y + 14);
            ctx.closePath();
            ctx.fill();
            drawPropTagLabel(p);

        } else if (p.type === 'piano' || lbl.includes('PIANO') || lbl.includes('钢琴')) {
            // High-fidelity Grand Piano
            ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.fillRect(p.x + 4, p.y + 4, p.w, p.h);
            ctx.fillStyle = '#090d16'; 
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.fillStyle = '#b45309'; 
            ctx.fillRect(p.x + 4, p.y + 4, p.w - 8, p.h - 8);
            ctx.strokeStyle = '#d97706';
            ctx.lineWidth = 0.5;
            for (let i = p.x + 8; i < p.x + p.w - 8; i += 3) {
                ctx.beginPath();
                ctx.moveTo(i, p.y + 6);
                ctx.lineTo(i, p.y + p.h - 6);
                ctx.stroke();
            }
            ctx.fillStyle = '#1e293b'; 
            ctx.fillRect(p.x, p.y, p.w * 0.22, p.h); 
            ctx.fillRect(p.x, p.y, p.w, p.h * 0.2); 
            const keyH = 8;
            ctx.fillStyle = '#f8fafc'; 
            ctx.fillRect(p.x + 2, p.y + p.h - keyH - 2, p.w - 4, keyH);
            ctx.strokeStyle = '#cbd5e1';
            for (let k = p.x + 5; k < p.x + p.w - 5; k += 4) {
                ctx.beginPath();
                ctx.moveTo(k, p.y + p.h - keyH - 2);
                ctx.lineTo(k, p.y + p.h - 2);
                ctx.stroke();
            }
            ctx.fillStyle = '#020617';
            for (let k = p.x + 7; k < p.x + p.w - 7; k += 8) {
                ctx.fillRect(k - 1, p.y + p.h - keyH - 2, 2, keyH * 0.6);
            }
            ctx.fillStyle = '#78350f';
            ctx.fillRect(p.x + p.w * 0.25, p.y + p.h * 0.35, p.w * 0.5, 2.5);
            ctx.strokeStyle = '#94a3b8';
            ctx.strokeRect(p.x, p.y, p.w, p.h);
            drawPropTagLabel(p);

        } else if (p.type === 'plant' || lbl.includes('PLANT') || lbl.includes('POTTED') || lbl.includes('椰子') || lbl.includes('绿植') || lbl.includes('盆栽')) {
            // Elegant Lobby Potted Plant
            ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
            ctx.beginPath();
            ctx.arc(p.x + p.w/2 + 2, p.y + p.h/2 + 2, Math.min(p.w, p.h)/2, 0, Math.PI * 2);
            ctx.fill();
            const cx = p.x + p.w/2;
            const cy = p.y + p.h/2;
            const radius = Math.min(p.w, p.h) * 0.35;
            ctx.fillStyle = '#c2410c'; 
            ctx.beginPath();
            ctx.arc(cx, cy, radius, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#7c2d12';
            ctx.lineWidth = 1.5;
            ctx.stroke();
            ctx.fillStyle = '#451a03'; 
            ctx.beginPath();
            ctx.arc(cx, cy, radius * 0.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#15803d'; 
            ctx.lineWidth = 2.5;
            const leafLength = Math.min(p.w, p.h) * 0.65;
            const angles = [0, Math.PI/3, 2*Math.PI/3, Math.PI, 4*Math.PI/3, 5*Math.PI/3];
            angles.forEach((ang) => {
                const lx = cx + Math.cos(ang) * leafLength;
                const ly = cy + Math.sin(ang) * leafLength;
                ctx.beginPath();
                ctx.moveTo(cx, cy);
                ctx.quadraticCurveTo(cx + Math.cos(ang + 0.2) * (leafLength * 0.5), cy + Math.sin(ang + 0.2) * (leafLength * 0.5), lx, ly);
                ctx.stroke();
            });
            ctx.fillStyle = '#4ade80';
            ctx.beginPath();
            ctx.arc(cx, cy, 2.5, 0, Math.PI * 2);
            ctx.fill();
            drawPropTagLabel(p);

        } else if (p.type === 'toilet' || lbl.includes('TOILET') || lbl.includes('LAVATORY') || lbl.includes('马桶')) {
            // Sanitary Ceramic Toilet (标准卫生瓷马桶 - 支持真实人体工学朝向与标准长宽比)
            ctx.save();
            ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
            ctx.fillRect(p.x + 2, p.y + 2, p.w, p.h);

            // Base Porcelain Frame
            ctx.fillStyle = '#f8fafc';
            ctx.beginPath();
            ctx.roundRect(p.x, p.y, p.w, p.h, 3);
            ctx.fill();
            ctx.strokeStyle = '#cbd5e1';
            ctx.lineWidth = 1.0;
            ctx.stroke();

            const tFace = p.facing || (p.h >= p.w ? 'down' : 'right');

            if (tFace === 'down') {
                // North wall mount, facing south/down
                const tankH = Math.max(3.5, Math.min(5, p.h * 0.28));
                ctx.fillStyle = '#e2e8f0';
                ctx.fillRect(p.x + 1, p.y + 1, p.w - 2, tankH);
                ctx.strokeStyle = '#94a3b8';
                ctx.lineWidth = 0.6;
                ctx.strokeRect(p.x + 1, p.y + 1, p.w - 2, tankH);

                // Chrome flush button on top of water tank
                ctx.fillStyle = '#38bdf8';
                ctx.fillRect(p.x + p.w / 2 - 1.5, p.y + 1.5, 3, 1.2);

                // Toilet Seat Rim & Water Bowl
                const bowlY = p.y + tankH + 1;
                const bowlH = p.h - tankH - 2;
                const bowlW = p.w - 2;

                ctx.fillStyle = '#38bdf8'; // Water blue bowl basin
                ctx.beginPath();
                ctx.ellipse(p.x + p.w / 2, bowlY + bowlH * 0.48, Math.max(1, bowlW * 0.28), Math.max(1, bowlH * 0.34), 0, 0, Math.PI * 2);
                ctx.fill();

                // White Porcelain Seat Ring
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 1.4;
                ctx.beginPath();
                ctx.ellipse(p.x + p.w / 2, bowlY + bowlH * 0.48, Math.max(1.5, bowlW * 0.40), Math.max(1.5, bowlH * 0.42), 0, 0, Math.PI * 2);
                ctx.stroke();

            } else if (tFace === 'up') {
                // South wall mount, facing north/up
                const tankH = Math.max(3.5, Math.min(5, p.h * 0.28));
                const tankY = p.y + p.h - tankH - 1;
                ctx.fillStyle = '#e2e8f0';
                ctx.fillRect(p.x + 1, tankY, p.w - 2, tankH);
                ctx.strokeStyle = '#94a3b8';
                ctx.lineWidth = 0.6;
                ctx.strokeRect(p.x + 1, tankY, p.w - 2, tankH);

                // Flush button
                ctx.fillStyle = '#38bdf8';
                ctx.fillRect(p.x + p.w / 2 - 1.5, tankY + tankH - 2.5, 3, 1.2);

                // Bowl
                const bowlH = p.h - tankH - 2;
                const bowlW = p.w - 2;
                ctx.fillStyle = '#38bdf8';
                ctx.beginPath();
                ctx.ellipse(p.x + p.w / 2, p.y + bowlH * 0.52, Math.max(1, bowlW * 0.28), Math.max(1, bowlH * 0.34), 0, 0, Math.PI * 2);
                ctx.fill();

                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 1.4;
                ctx.beginPath();
                ctx.ellipse(p.x + p.w / 2, p.y + bowlH * 0.52, Math.max(1.5, bowlW * 0.40), Math.max(1.5, bowlH * 0.42), 0, 0, Math.PI * 2);
                ctx.stroke();

            } else if (tFace === 'left') {
                // East wall mount, facing west/left
                const tankW = Math.max(3.5, Math.min(5, p.w * 0.28));
                const tankX = p.x + p.w - tankW - 1;
                ctx.fillStyle = '#e2e8f0';
                ctx.fillRect(tankX, p.y + 1, tankW, p.h - 2);
                ctx.strokeStyle = '#94a3b8';
                ctx.lineWidth = 0.6;
                ctx.strokeRect(tankX, p.y + 1, tankW, p.h - 2);

                ctx.fillStyle = '#38bdf8';
                ctx.beginPath();
                ctx.arc(tankX + tankW / 2, p.y + p.h / 2, 1.2, 0, Math.PI * 2);
                ctx.fill();

                const bowlW = p.w - tankW - 2;
                ctx.fillStyle = '#38bdf8';
                ctx.beginPath();
                ctx.ellipse(p.x + 1 + bowlW / 2, p.y + p.h / 2, Math.max(1, bowlW / 2 - 1.2), Math.max(1, p.h / 2 - 2.5), 0, 0, Math.PI * 2);
                ctx.fill();

                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 1.4;
                ctx.stroke();

            } else {
                // West wall mount, facing east/right (default legacy)
                const tankW = Math.max(3.5, Math.min(5, p.w * 0.28));
                ctx.fillStyle = '#e2e8f0';
                ctx.fillRect(p.x + 1, p.y + 1, tankW, p.h - 2);
                ctx.strokeStyle = '#94a3b8';
                ctx.lineWidth = 0.6;
                ctx.strokeRect(p.x + 1, p.y + 1, tankW, p.h - 2);

                ctx.fillStyle = '#38bdf8';
                ctx.beginPath();
                ctx.arc(p.x + tankW / 2 + 0.5, p.y + p.h / 2, 1.2, 0, Math.PI * 2);
                ctx.fill();

                const bowlX = p.x + tankW + 1.5;
                const bowlW = p.w - tankW - 2.5;
                ctx.fillStyle = '#38bdf8';
                ctx.beginPath();
                ctx.ellipse(bowlX + bowlW / 2, p.y + p.h / 2, Math.max(1, bowlW / 2 - 1.2), Math.max(1, p.h / 2 - 2.5), 0, 0, Math.PI * 2);
                ctx.fill();

                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 1.4;
                ctx.stroke();
            }

            ctx.restore();
            drawPropTagLabel(p);

        } else if (!isYachtLevel && (p.type === 'sink' || p.type === 'counter' || p.type === 'vanity' || lbl.includes('SINK') || (isTrainLevel && lbl.includes('VANITY')) || (p.displayName && p.displayName.includes('VANITY') && isTrainLevel) || (p.displayName && p.displayName.includes('SINK')) || lbl.includes('盥洗台') || lbl.includes('洗手池') || lbl.includes('洗手台'))) {
            // Washbasin / Vanity Counter (洗手台/洗手池/VIP洁白梳妆盥洗台)
            ctx.save();
            const isVanity = lbl.includes('VANITY') || (p.displayName && p.displayName.includes('VANITY')) || p.type === 'vanity';

            if (isVanity) {
                // Pristine Pure White Marble Vanity Console with Gold Accents
                // 1. Drop Shadow
                ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
                ctx.fillRect(p.x + 2, p.y + 2, p.w, p.h);

                // 2. Pure White Marble Surface
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(p.x, p.y, p.w, p.h);

                // Border: Clean Marble Edge with Fine Gold Trim
                ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 1.2;
                ctx.strokeRect(p.x, p.y, p.w, p.h);
                ctx.strokeStyle = '#d97706'; ctx.lineWidth = 0.8; // Brass gold inlay
                ctx.strokeRect(p.x + 1, p.y + 1, p.w - 2, p.h - 2);

                // 3. Mirror Strip on top/wall edge
                ctx.fillStyle = 'rgba(224, 242, 254, 0.7)';
                ctx.fillRect(p.x + 2, p.y + 1.5, p.w - 4, 2.5);
                ctx.fillStyle = '#fbbf24'; // Mirror brass frame
                ctx.fillRect(p.x + 2, p.y + 3.8, p.w - 4, 0.8);

                // 4. Porcelain White Oval Basin with Translucent Water Pool
                const basinW = Math.min(18, p.w * 0.45);
                const basinH = Math.min(12, p.h * 0.65);
                const basinX = p.x + p.w / 2;
                const basinY = p.y + p.h / 2 + 1;

                ctx.fillStyle = '#ffffff';
                ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.ellipse(basinX, basinY, basinW / 2, basinH / 2, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();

                // Water pool
                ctx.fillStyle = 'rgba(56, 189, 248, 0.3)';
                ctx.beginPath();
                ctx.ellipse(basinX, basinY, basinW / 3, basinH / 3, 0, 0, Math.PI * 2);
                ctx.fill();

                // 5. Swan-neck Gold Brass Faucet & Knobs
                ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.moveTo(basinX, p.y + 4.5);
                ctx.lineTo(basinX, basinY - 2);
                ctx.stroke();
                ctx.fillStyle = '#fbbf24';
                ctx.beginPath(); ctx.arc(basinX, p.y + 4.5, 1.2, 0, Math.PI * 2); ctx.fill();

                // Hot & Cold temperature dots
                ctx.fillStyle = '#ef4444'; ctx.fillRect(basinX - 3, p.y + 4, 1, 1);
                ctx.fillStyle = '#38bdf8'; ctx.fillRect(basinX + 2, p.y + 4, 1, 1);

                // 6. Luxury Toiletries (Soap Pump & Gold-bound Towels)
                // Left side: Pure White Soap Pump
                const soapX = p.x + 3;
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(soapX, p.y + p.h / 2 - 3, 4, 6);
                ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 0.5;
                ctx.strokeRect(soapX, p.y + p.h / 2 - 3, 4, 6);
                ctx.fillStyle = '#fbbf24'; // Gold dispenser
                ctx.fillRect(soapX + 0.5, p.y + p.h / 2 - 5, 3, 2);

                // Right side: Rolled White Towels with Gold Ribbon
                const towelX = p.x + p.w - 7;
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(towelX, p.y + p.h / 2 - 3, 5, 6);
                ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 0.5;
                ctx.strokeRect(towelX, p.y + p.h / 2 - 3, 5, 6);
                ctx.fillStyle = '#d97706'; // Gold ribbon tie
                ctx.fillRect(towelX, p.y + p.h / 2 - 0.5, 5, 1);

            } else {
                // Standard Washbasin / Sink Counter (标准卫生洗手台/盥洗池 - 支持多朝向与关卡定制风格)
                ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
                ctx.fillRect(p.x + 2, p.y + 2, p.w, p.h);

                // Countertop Surface: Hotel gets polished light marble, others get granite
                if (isHotelLevel) {
                    ctx.fillStyle = '#e2e8f0'; // Luxury polished white-marble
                    ctx.beginPath();
                    ctx.roundRect(p.x, p.y, p.w, p.h, 2.5);
                    ctx.fill();
                    ctx.strokeStyle = '#cbd5e1';
                    ctx.lineWidth = 1.0;
                    ctx.stroke();
                } else {
                    ctx.fillStyle = '#334155'; // Granite / Slate
                    ctx.beginPath();
                    ctx.roundRect(p.x, p.y, p.w, p.h, 2.5);
                    ctx.fill();
                    ctx.strokeStyle = '#64748b';
                    ctx.lineWidth = 1.0;
                    ctx.stroke();
                }

                // Porcelain Basin Sink (Oval)
                const basinW = Math.max(6, Math.min(p.w - 3.5, p.w * 0.62));
                const basinH = Math.max(5, Math.min(p.h - 3.5, p.h * 0.62));
                const basinX = p.x + (p.w - basinW) / 2;
                const basinY = p.y + (p.h - basinH) / 2;

                ctx.fillStyle = '#f8fafc';
                ctx.beginPath();
                ctx.ellipse(basinX + basinW / 2, basinY + basinH / 2, basinW / 2, basinH / 2, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = '#94a3b8';
                ctx.lineWidth = 0.8;
                ctx.stroke();

                // Water shimmer inside basin
                ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
                ctx.beginPath();
                ctx.ellipse(basinX + basinW / 2, basinY + basinH / 2, basinW * 0.35, basinH * 0.35, 0, 0, Math.PI * 2);
                ctx.fill();

                // Water basin drain plug
                ctx.fillStyle = '#475569';
                ctx.beginPath();
                ctx.arc(basinX + basinW / 2, basinY + basinH / 2, 1.2, 0, Math.PI * 2);
                ctx.fill();

                // Chrome Faucet / Mixer Tap according to facing
                const sFace = p.facing || (p.w >= p.h ? 'down' : 'left');
                ctx.strokeStyle = '#94a3b8';
                ctx.lineWidth = 1.4;

                if (sFace === 'down') {
                    // Tap on North wall (top), extending down into basin
                    ctx.beginPath();
                    ctx.moveTo(p.x + p.w / 2, p.y + 1);
                    ctx.lineTo(p.x + p.w / 2, basinY + basinH * 0.32);
                    ctx.stroke();

                    // Temperature dots
                    ctx.fillStyle = '#ef4444'; ctx.fillRect(p.x + p.w / 2 - 2.5, p.y + 1, 1.2, 1.2);
                    ctx.fillStyle = '#38bdf8'; ctx.fillRect(p.x + p.w / 2 + 1.5, p.y + 1, 1.2, 1.2);

                    // Liquid Soap Dispenser Bottle on top-right corner
                    ctx.fillStyle = '#10b981';
                    ctx.fillRect(p.x + p.w - 3.5, p.y + 1.5, 2, 2.5);
                } else if (sFace === 'up') {
                    // Tap on South wall (bottom), extending up
                    ctx.beginPath();
                    ctx.moveTo(p.x + p.w / 2, p.y + p.h - 1);
                    ctx.lineTo(p.x + p.w / 2, basinY + basinH * 0.68);
                    ctx.stroke();

                    ctx.fillStyle = '#ef4444'; ctx.fillRect(p.x + p.w / 2 - 2.5, p.y + p.h - 2.2, 1.2, 1.2);
                    ctx.fillStyle = '#38bdf8'; ctx.fillRect(p.x + p.w / 2 + 1.5, p.y + p.h - 2.2, 1.2, 1.2);
                } else if (sFace === 'right') {
                    // Tap on West wall (left), extending east
                    ctx.beginPath();
                    ctx.moveTo(p.x + 1, p.y + p.h / 2);
                    ctx.lineTo(basinX + basinW * 0.32, p.y + p.h / 2);
                    ctx.stroke();

                    ctx.fillStyle = '#ef4444'; ctx.fillRect(p.x + 1, p.y + p.h / 2 - 2.5, 1.2, 1.2);
                    ctx.fillStyle = '#38bdf8'; ctx.fillRect(p.x + 1, p.y + p.h / 2 + 1.5, 1.2, 1.2);
                } else {
                    // Tap on East wall (right), extending west
                    ctx.beginPath();
                    ctx.moveTo(p.x + p.w - 1, p.y + p.h / 2);
                    ctx.lineTo(basinX + basinW * 0.68, p.y + p.h / 2);
                    ctx.stroke();

                    ctx.fillStyle = '#ef4444'; ctx.fillRect(p.x + p.w - 2.2, p.y + p.h / 2 - 2.5, 1.2, 1.2);
                    ctx.fillStyle = '#38bdf8'; ctx.fillRect(p.x + p.w - 2.2, p.y + p.h / 2 + 1.5, 1.2, 1.2);

                    // Liquid Soap Dispenser Bottle on West corner
                    ctx.fillStyle = '#10b981';
                    ctx.fillRect(p.x + 1.5, p.y + 2, 2.5, 2.5);
                }
            }

            ctx.restore();
            drawPropTagLabel(p);

        } else if (p.type === 'bathtub' || lbl.includes('BATHTUB') || lbl.includes('浴缸') || lbl.includes('浴盆')) {
            // Elegant clawfoot porcelain & brass bathtub
            ctx.save();
            ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
            ctx.fillRect(p.x + 4, p.y + 4, p.w, p.h);
            
            // Outer clawfoot porcelain rim
            ctx.fillStyle = '#f8fafc';
            ctx.beginPath();
            ctx.roundRect(p.x, p.y, p.w, p.h, 10);
            ctx.fill();
            ctx.strokeStyle = '#d97706'; // Gold accent trim
            ctx.lineWidth = 1.8;
            ctx.stroke();

            // Inner tub basin (Clear blue water)
            ctx.fillStyle = '#38bdf8'; 
            ctx.beginPath();
            ctx.roundRect(p.x + 5, p.y + 5, p.w - 10, p.h - 10, 6);
            ctx.fill();
            ctx.strokeStyle = '#0284c7';
            ctx.lineWidth = 1;
            ctx.stroke();

            // Water shimmer highlight
            ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
            ctx.beginPath();
            ctx.roundRect(p.x + 8, p.y + 7, (p.w - 16) * 0.4, (p.h - 14) * 0.4, 3);
            ctx.fill();

            // Polished brass faucet and taps at top edge
            ctx.fillStyle = '#fbbf24';
            ctx.fillRect(p.x + p.w / 2 - 3, p.y + 1, 6, 4);
            ctx.fillStyle = '#d97706';
            ctx.fillRect(p.x + p.w / 2 - 5, p.y + 1, 3, 2);
            ctx.fillRect(p.x + p.w / 2 + 2, p.y + 1, 3, 2);

            ctx.restore();
            drawPropTagLabel(p);

        } else if (p.type === 'office_chair' || lbl.includes('OFFICE CHAIR') || lbl.includes('办公椅') || lbl.includes('转椅')) {
            // High-fidelity executive reception office chair (Rotatable leather office chair)
            ctx.save();
            ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
            ctx.fillRect(p.x + 2, p.y + 2, p.w, p.h);

            const cx = p.x + p.w / 2;
            const cy = p.y + p.h / 2;

            // 1. Five-star wheeled base (Metal brass/chrome legs)
            ctx.strokeStyle = isBankLevel ? '#94a3b8' : '#64748b';
            ctx.lineWidth = 1.8;
            for (let i = 0; i < 5; i++) {
                const angle = (i * Math.PI * 2) / 5 - Math.PI / 2;
                ctx.beginPath();
                ctx.moveTo(cx, cy);
                ctx.lineTo(cx + Math.cos(angle) * (p.w * 0.45), cy + Math.sin(angle) * (p.h * 0.45));
                ctx.stroke();
            }

            // Central Stem
            ctx.fillStyle = '#0f172a';
            ctx.beginPath();
            ctx.arc(cx, cy, 3, 0, Math.PI * 2);
            ctx.fill();

            // 2. Leather Seat Cushion (Bank: Cool Navy Slate / Hotel: Rich mahogany)
            const seatW = p.w * 0.7;
            const seatH = p.h * 0.65;
            ctx.fillStyle = isBankLevel ? '#1e293b' : '#451a03';
            ctx.strokeStyle = isBankLevel ? '#3b82f6' : '#b45309';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.roundRect(cx - seatW / 2, cy - seatH / 2 + 1, seatW, seatH, 4);
            ctx.fill();
            ctx.stroke();

            // 3. Ergonomic High Backrest (Top end depending on facing or default down)
            const backW = p.w * 0.72;
            const backH = 6;
            let backY = cy - seatH / 2 - 2;
            if (p.facing === 'down') {
                backY = cy - seatH / 2 - 3;
            } else if (p.facing === 'up') {
                backY = cy + seatH / 2 - 3;
            }

            ctx.fillStyle = isBankLevel ? '#0f172a' : '#270e02';
            ctx.strokeStyle = isBankLevel ? '#60a5fa' : '#d97706';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.roundRect(cx - backW / 2, backY, backW, backH, 2);
            ctx.fill();
            ctx.stroke();

            // Armrests (Left & Right)
            ctx.fillStyle = isBankLevel ? '#334155' : '#78350f';
            ctx.fillRect(cx - seatW / 2 - 2, cy - 3, 2, 8);
            ctx.fillRect(cx + seatW / 2, cy - 3, 2, 8);

            ctx.restore();
            drawPropTagLabel(p);

        } else if (p.type === 'reception_desk' || lbl.includes('RECEPTION DESK') || lbl.includes('RECEPTION COUNTER') || lbl.includes('前台')) {
            // High-fidelity Front Desk - Distinct custom styles for Bank (Modern Titanium Slate) vs Hotel (Classic Mahogany & Brass)
            ctx.save();
            ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            // Countertop Gradient
            const deskGrad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
            if (isBankLevel) {
                // Bank style: High-tech Titanium Slate & Dark Obsidian Navy
                deskGrad.addColorStop(0, '#1e293b'); 
                deskGrad.addColorStop(1, '#0f172a'); 
            } else {
                // Luxury hotel mahogany wood texture
                deskGrad.addColorStop(0, '#5C1D0F'); 
                deskGrad.addColorStop(1, '#300E06'); 
            }
            ctx.fillStyle = deskGrad;
            ctx.fillRect(p.x, p.y, p.w, p.h);

            // Outer Inlay Trim
            ctx.strokeStyle = isBankLevel ? 'rgba(59, 130, 246, 0.85)' : '#fbbf24'; 
            ctx.lineWidth = 1.4;
            ctx.strokeRect(p.x + 2, p.y + 2, p.w - 4, p.h - 4);

            const face = p.facing || 'up'; // Default 'up' as staff stands on North side (inward)

            if (face === 'up') {
                // Raised guest privacy counter on bottom (facing the lobby/guests)
                if (isBankLevel) {
                    ctx.fillStyle = '#09101f';
                    ctx.fillRect(p.x + 2, p.y + p.h - 4, p.w - 4, 3);
                    // Blue optic glowing fiber security strip
                    ctx.fillStyle = 'rgba(56, 189, 248, 0.9)';
                    ctx.fillRect(p.x + 3, p.y + p.h - 3.2, p.w - 6, 1.2);
                } else {
                    ctx.fillStyle = '#451208';
                    ctx.fillRect(p.x + 2, p.y + p.h - 4, p.w - 4, 3);
                    ctx.strokeStyle = '#d97706';
                    ctx.lineWidth = 0.8;
                    ctx.strokeRect(p.x + 2, p.y + p.h - 4, p.w - 4, 3);
                }

                if (isBankLevel) {
                    // === Bank Specific Lobby Items - All oriented facing NORTH towards staff ===
                    // 1. Bank Computer Terminal (Centered with receptionist chair)
                    const stX = p.x + 24;
                    // Keyboard on staff side (North edge, right under receptionist's fingers)
                    ctx.fillStyle = '#0b0f19';
                    ctx.fillRect(stX - 6, p.y + 2, 12, 3.2);
                    ctx.fillStyle = '#334155';
                    ctx.fillRect(stX - 5, p.y + 2.4, 10, 1.2); // Key grid
                    ctx.fillStyle = '#475569';
                    ctx.fillRect(stX - 2.5, p.y + 3.8, 5, 0.8); // Spacebar
                    // Optical mouse on right of keyboard
                    ctx.fillStyle = '#0f172a';
                    ctx.fillRect(stX + 7.5, p.y + 2.2, 2.2, 3);

                    // Monitor Bezel & Stand
                    // Screen surface facing NORTH towards staff's eyes
                    ctx.fillStyle = '#0f172a'; // Monitor chassis
                    ctx.fillRect(stX - 7, p.y + 6.2, 14, 3.5);
                    // Glowing cyan banking terminal screen on NORTH side of bezel
                    ctx.fillStyle = '#38bdf8';
                    ctx.fillRect(stX - 6, p.y + 6.2, 12, 1.6);
                    ctx.fillStyle = '#0284c7';
                    ctx.fillRect(stX - 5, p.y + 6.6, 6, 0.8); // Terminal data feed
                    // Monitor Stand Base on SOUTH side (behind the screen, facing counter)
                    ctx.fillStyle = '#1e293b';
                    ctx.fillRect(stX - 1, p.y + 9.5, 2, 1.8); // Stand neck
                    ctx.fillStyle = '#334155';
                    ctx.fillRect(stX - 3.5, p.y + 11.2, 7, 1.8); // Sturdy weighted stand foot

                    // 2. Bank Signing Clipboard (文件夹板/签约板) on Left - 夹子部分朝外(南侧)，文件部分朝内(北侧，面向工作人员)
                    const clipX = p.x + 4;
                    // Navy blue portfolio hardboard
                    ctx.fillStyle = '#1e3a8a';
                    ctx.fillRect(clipX, p.y + 2, 9.5, 13);
                    // Crisp white contract paperwork sheet
                    ctx.fillStyle = '#f8fafc';
                    ctx.fillRect(clipX + 1, p.y + 2.5, 7.5, 12);
                    // Metallic chrome spring clip at the SOUTH edge (朝外 - 柜台外侧)
                    ctx.fillStyle = '#cbd5e1';
                    ctx.fillRect(clipX + 2, p.y + 12.8, 5.5, 1.8);
                    ctx.fillStyle = '#475569';
                    ctx.fillRect(clipX + 3.8, p.y + 13.2, 2, 0.8); // Clip rivet
                    // Contract document header near outer edge (South side)
                    ctx.fillStyle = '#3b82f6';
                    ctx.fillRect(clipX + 2, p.y + 11.2, 5.5, 0.8); // Header banner
                    // Document clauses text lines (文件部分朝内，面向工作人员阅读)
                    ctx.fillStyle = '#94a3b8';
                    ctx.fillRect(clipX + 2, p.y + 9.4, 5.5, 0.6); // Clause 1
                    ctx.fillRect(clipX + 2, p.y + 7.8, 5.5, 0.6); // Clause 2
                    ctx.fillRect(clipX + 2, p.y + 6.2, 4.5, 0.6); // Clause 3
                    // Active signature line & Red Bank Official Stamp (印章) at NORTH edge (朝内，工作人员执笔处)
                    ctx.fillStyle = '#ef4444';
                    ctx.beginPath();
                    ctx.arc(clipX + 3.5, p.y + 4.2, 1.5, 0, Math.PI * 2); // Official bank red seal
                    ctx.fill();
                    ctx.fillStyle = '#1e40af';
                    ctx.fillRect(clipX + 5.5, p.y + 4.2, 2.5, 0.8); // Staff signature mark
                    // Stylus / bank signature pen on right side, grip and tip positioned at NORTH for staff's right hand
                    ctx.fillStyle = '#3b82f6';
                    ctx.fillRect(clipX + 9.8, p.y + 2.2, 1.2, 3.5); // Ergonomic grip closest to staff fingers
                    ctx.fillStyle = '#94a3b8';
                    ctx.fillRect(clipX + 9.8, p.y + 5.7, 1.2, 6.5); // Pen shaft

                    // 3. Queue Calling & Intercom Terminal (呼叫叫号终端) on Right - 屏幕对着工作人员(北侧)
                    const termX = p.x + p.w - 14.5;
                    // Console base chassis
                    ctx.fillStyle = '#09101f';
                    ctx.fillRect(termX, p.y + 2, 11, 13);

                    // TACTILE CALLING BUTTONS & NUMPAD on NORTH side (朝内，工作人员直接按压)
                    ctx.fillStyle = '#10b981'; // Large Green "CALL / NEXT" button
                    ctx.fillRect(termX + 1.2, p.y + 2.5, 3.8, 2.2);
                    ctx.fillStyle = '#f59e0b'; // Amber "RECALL" button
                    ctx.fillRect(termX + 5.8, p.y + 2.5, 3.8, 2.2);
                    // Mini numeric keypad matrix facing staff
                    ctx.fillStyle = '#334155';
                    ctx.fillRect(termX + 1.2, p.y + 5.2, 8.4, 1.8);
                    ctx.fillStyle = '#64748b';
                    ctx.fillRect(termX + 1.8, p.y + 5.5, 1.6, 1.2);
                    ctx.fillRect(termX + 4.6, p.y + 5.5, 1.6, 1.2);
                    ctx.fillRect(termX + 7.4, p.y + 5.5, 1.6, 1.2);

                    // BACKLIT DIGITAL QUEUE LCD SCREEN on SOUTH side (斜仰式屏幕，朝向北侧工作人员眼睛)
                    ctx.fillStyle = '#1e293b'; // Screen bezel housing
                    ctx.fillRect(termX + 1, p.y + 7.6, 9, 4.6);
                    ctx.fillStyle = '#38bdf8'; // Backlit LCD panel
                    ctx.fillRect(termX + 1.5, p.y + 8.1, 8, 3.6);
                    ctx.fillStyle = '#047857';
                    ctx.fillRect(termX + 2, p.y + 8.6, 7, 2.6); // Dark contrast display area
                    ctx.fillStyle = '#34d399'; // Bright green digital ticket LED ("A028") facing staff
                    ctx.fillRect(termX + 2.5, p.y + 9.2, 3, 1.4);
                    ctx.fillStyle = '#38bdf8'; // Counter window LED ("W1")
                    ctx.fillRect(termX + 6.2, p.y + 9.2, 2.2, 1.4);

                    // Intercom speaker grille on bottom edge
                    ctx.fillStyle = '#0f172a';
                    ctx.fillRect(termX + 1.2, p.y + 12.6, 8.6, 1.8);

                    // Gooseneck Microphone arching NORTH directly towards staff's mouth
                    ctx.strokeStyle = '#94a3b8';
                    ctx.lineWidth = 1.2;
                    ctx.beginPath();
                    ctx.moveTo(termX + 1, p.y + 7.5);
                    ctx.quadraticCurveTo(termX - 3.5, p.y + 2, termX - 2, p.y - 2.5);
                    ctx.stroke();
                    // Microphone capsule with active green LED ring aimed at staff
                    ctx.fillStyle = '#0f172a';
                    ctx.fillRect(termX - 3.5, p.y - 4.5, 3.2, 2.2);
                    ctx.fillStyle = '#22c55e';
                    ctx.fillRect(termX - 3.5, p.y - 4.5, 3.2, 0.8);

                } else if (p.w > 75) {
                    // === Hotel Front Desk (Wide Luxury Counter with 3 Staff Workstations) ===
                    // All equipment oriented facing NORTH towards staff sitting behind the desk
                    const stations = [
                        p.x + p.w * 0.17, // Station 1 (aligns with Chair 1)
                        p.x + p.w * 0.50, // Station 2 (aligns with Chair 2)
                        p.x + p.w * 0.83  // Station 3 (aligns with Chair 3)
                    ];

                    // Draw 3 Computer Terminals facing NORTH towards staff
                    for (let i = 0; i < stations.length; i++) {
                        const stX = stations[i];
                        // Keyboard closest to receptionist (North edge)
                        ctx.fillStyle = '#0f172a';
                        ctx.fillRect(stX - 6, p.y + 2, 12, 3.2);
                        ctx.fillStyle = '#334155';
                        ctx.fillRect(stX - 5, p.y + 2.4, 10, 1.2); // Keycaps facing staff
                        ctx.fillStyle = '#475569';
                        ctx.fillRect(stX - 2.5, p.y + 3.8, 5, 0.8); // Spacebar
                        // Optical Mouse on right of keyboard
                        ctx.fillStyle = '#0f172a';
                        ctx.fillRect(stX + 7.5, p.y + 2.5, 2.2, 3);

                        // Monitor Bezel & Stand
                        // Screen surface facing NORTH towards receptionist
                        ctx.fillStyle = '#1e293b';
                        ctx.fillRect(stX - 7, p.y + 6.2, 14, 3.5);
                        // Glowing hotel PMS screen (cyan & warm amber) facing NORTH
                        ctx.fillStyle = '#06b6d4';
                        ctx.fillRect(stX - 6, p.y + 6.2, 12, 1.6);
                        ctx.fillStyle = '#fef08a';
                        ctx.fillRect(stX - 5, p.y + 6.5, 4, 0.8); // Reservation booking bar
                        // Monitor Stand Base on SOUTH side (behind the screen, facing counter)
                        ctx.fillStyle = '#0f172a';
                        ctx.fillRect(stX - 1, p.y + 9.5, 2, 1.8); // Stand neck
                        ctx.fillStyle = '#334155';
                        ctx.fillRect(stX - 3.5, p.y + 11.2, 7, 1.8); // Base foot
                    }

                    // 宾客入住登记册 (Guest Ledger Book) - between Station 1 & 2, oriented facing NORTH towards staff
                    const bookX = p.x + p.w * 0.335;
                    ctx.fillStyle = '#450a0a'; // Rich burgundy leather binder
                    ctx.fillRect(bookX - 6, p.y + 2, 12, 12.5);
                    ctx.fillStyle = '#fffbeb'; // Ivory open parchment pages
                    ctx.fillRect(bookX - 5.2, p.y + 2.5, 10.4, 11.2);
                    ctx.fillStyle = '#b45309'; // Center spine crease
                    ctx.fillRect(bookX - 0.4, p.y + 2.5, 0.8, 11.2);

                    // Top header row of guest ledger table at NORTH side (closest to staff)
                    ctx.fillStyle = '#d97706';
                    ctx.fillRect(bookX - 4.6, p.y + 3.2, 4, 1.2);
                    ctx.fillRect(bookX + 0.6, p.y + 3.2, 4, 1.2);
                    // Ruled guest entry lines flowing downwards towards south
                    ctx.fillStyle = '#94a3b8';
                    ctx.fillRect(bookX - 4.6, p.y + 5.2, 4, 0.6);
                    ctx.fillRect(bookX - 4.6, p.y + 7.0, 4, 0.6);
                    ctx.fillRect(bookX - 4.6, p.y + 8.8, 4, 0.6);
                    ctx.fillRect(bookX + 0.6, p.y + 5.2, 4, 0.6);
                    ctx.fillRect(bookX + 0.6, p.y + 7.0, 4, 0.6);
                    ctx.fillRect(bookX + 0.6, p.y + 8.8, 4, 0.6);
                    // Active entry line with blue checkmark at SOUTH edge
                    ctx.fillStyle = '#1d4ed8';
                    ctx.fillRect(bookX - 4.6, p.y + 11.0, 3.5, 0.8);
                    ctx.fillRect(bookX + 0.6, p.y + 11.0, 3.5, 0.8);

                    // Gold satin ribbon bookmark anchored at top of spine (North) and trailing downwards
                    ctx.fillStyle = '#fbbf24';
                    ctx.fillRect(bookX - 0.5, p.y + 1.5, 1, 4.5);

                    // Polished brass desk stand pen on staff side (North-East, right by receptionist's right hand)
                    ctx.fillStyle = '#b45309';
                    ctx.beginPath();
                    ctx.arc(bookX + 7, p.y + 3.2, 1.8, 0, Math.PI * 2); // Heavy weighted brass base
                    ctx.fill();
                    ctx.strokeStyle = '#fbbf24';
                    ctx.lineWidth = 1.2;
                    ctx.beginPath();
                    ctx.moveTo(bookX + 7, p.y + 3.2);
                    ctx.lineTo(bookX + 4.5, p.y + 4.2); // Pen angled towards writing line
                    ctx.stroke();

                    // 前台内线电话 (Concierge Desk Phone) - between Station 2 & 3
                    const phoneX = p.x + p.w * 0.665;
                    ctx.fillStyle = '#020617'; // Matte black phone console
                    ctx.fillRect(phoneX - 5.5, p.y + 2, 11, 12.8);

                    if (isHotelLevel) {
                        // Level 5 酒店前台专属：电话颠倒过来朝向工作人员 (面向北侧坐着的前台员工)
                        // 1. Handset on LEFT side (标准左侧话筒听筒布局，话筒在北/听筒在南)
                        ctx.fillStyle = '#0f172a';
                        ctx.fillRect(phoneX - 4.6, p.y + 2.6, 3.2, 11.2);
                        ctx.strokeStyle = '#334155';
                        ctx.lineWidth = 0.6;
                        ctx.strokeRect(phoneX - 4.6, p.y + 2.6, 3.2, 11.2);
                        // Handset earpiece & mouthpiece detail
                        ctx.fillStyle = '#1e293b';
                        ctx.fillRect(phoneX - 4.2, p.y + 2.9, 2.4, 2.5); // Mouthpiece near staff
                        ctx.fillRect(phoneX - 4.2, p.y + 11.0, 2.4, 2.5); // Earpiece
                        // Coiled handset cable at NORTH edge (话筒线自话筒底端连入主机，靠近工作人员)
                        ctx.strokeStyle = '#475569';
                        ctx.lineWidth = 1;
                        ctx.beginPath();
                        ctx.moveTo(phoneX - 3.0, p.y + 2.6);
                        ctx.quadraticCurveTo(phoneX - 1.2, p.y + 1.6, phoneX - 0.2, p.y + 2.6);
                        ctx.stroke();

                        // 2. DIAL BUTTON KEYPAD on NORTH side (按键朝向北侧工作人员，便于操作)
                        ctx.fillStyle = '#1e293b';
                        ctx.fillRect(phoneX - 0.8, p.y + 2.6, 5.6, 6.0); // Keypad recess
                        // 12-Button Numeric Dial Grid
                        ctx.fillStyle = '#64748b';
                        // Row 1 (1, 2, 3)
                        ctx.fillRect(phoneX - 0.4, p.y + 3.0, 1.2, 1);
                        ctx.fillRect(phoneX + 1.2, p.y + 3.0, 1.2, 1);
                        ctx.fillRect(phoneX + 2.8, p.y + 3.0, 1.2, 1);
                        // Row 2 (4, 5, 6)
                        ctx.fillRect(phoneX - 0.4, p.y + 4.3, 1.2, 1);
                        ctx.fillRect(phoneX + 1.2, p.y + 4.3, 1.2, 1);
                        ctx.fillRect(phoneX + 2.8, p.y + 4.3, 1.2, 1);
                        // Row 3 (7, 8, 9)
                        ctx.fillRect(phoneX - 0.4, p.y + 5.6, 1.2, 1);
                        ctx.fillRect(phoneX + 1.2, p.y + 5.6, 1.2, 1);
                        ctx.fillRect(phoneX + 2.8, p.y + 5.6, 1.2, 1);
                        // Speed dial extension keys with amber/green status LEDs (快速转接键)
                        ctx.fillStyle = '#f59e0b';
                        ctx.fillRect(phoneX - 0.4, p.y + 7.0, 1.8, 0.8);
                        ctx.fillStyle = '#10b981';
                        ctx.fillRect(phoneX + 2.0, p.y + 7.0, 1.8, 0.8);

                        // 3. ANGLED BACKLIT LCD DISPLAY on SOUTH side (屏幕在南侧仰角朝北，正对工作人员视线)
                        ctx.fillStyle = '#1e293b'; // Wedge display housing
                        ctx.fillRect(phoneX - 0.8, p.y + 9.2, 5.6, 4.8);
                        ctx.fillStyle = '#38bdf8'; // Glowing cyan screen
                        ctx.fillRect(phoneX - 0.4, p.y + 9.6, 4.8, 4.0);
                        ctx.fillStyle = '#0f172a'; // Contrast text line "EXT 101"
                        ctx.fillRect(phoneX, p.y + 10.8, 4.0, 1.4);
                        ctx.strokeStyle = '#0284c7';
                        ctx.lineWidth = 0.5;
                        ctx.strokeRect(phoneX - 0.4, p.y + 9.6, 4.8, 4.0);

                    } else {
                        // Default / other levels fallback
                        // ANGLED BACKLIT LCD DISPLAY on NORTH side
                        ctx.fillStyle = '#1e293b';
                        ctx.fillRect(phoneX - 4.8, p.y + 2.5, 5.2, 4.2);
                        ctx.fillStyle = '#38bdf8';
                        ctx.fillRect(phoneX - 4.4, p.y + 2.9, 4.4, 3.4);
                        ctx.fillStyle = '#0f172a';
                        ctx.fillRect(phoneX - 3.8, p.y + 3.8, 3.2, 1.2);

                        // DIAL BUTTON KEYPAD on SOUTH side
                        ctx.fillStyle = '#1e293b';
                        ctx.fillRect(phoneX - 4.8, p.y + 7.4, 5.2, 6.8);
                        ctx.fillStyle = '#64748b';
                        ctx.fillRect(phoneX - 4.3, p.y + 7.8, 1.2, 1);
                        ctx.fillRect(phoneX - 2.8, p.y + 7.8, 1.2, 1);
                        ctx.fillRect(phoneX - 1.3, p.y + 7.8, 1.2, 1);
                        ctx.fillRect(phoneX - 4.3, p.y + 9.2, 1.2, 1);
                        ctx.fillRect(phoneX - 2.8, p.y + 9.2, 1.2, 1);
                        ctx.fillRect(phoneX - 1.3, p.y + 9.2, 1.2, 1);
                        ctx.fillRect(phoneX - 4.3, p.y + 10.6, 1.2, 1);
                        ctx.fillRect(phoneX - 2.8, p.y + 10.6, 1.2, 1);
                        ctx.fillRect(phoneX - 1.3, p.y + 10.6, 1.2, 1);
                        ctx.fillStyle = '#f59e0b';
                        ctx.fillRect(phoneX - 4.3, p.y + 12.2, 1.8, 0.8);
                        ctx.fillStyle = '#10b981';
                        ctx.fillRect(phoneX - 2.0, p.y + 12.2, 1.8, 0.8);

                        // Handset on right side
                        ctx.fillStyle = '#0f172a';
                        ctx.fillRect(phoneX + 1.2, p.y + 2.4, 3.2, 11.2);
                        ctx.strokeStyle = '#334155';
                        ctx.lineWidth = 0.6;
                        ctx.strokeRect(phoneX + 1.2, p.y + 2.4, 3.2, 11.2);
                        ctx.strokeStyle = '#475569';
                        ctx.lineWidth = 1;
                        ctx.beginPath();
                        ctx.moveTo(phoneX + 2.8, p.y + 2.4);
                        ctx.quadraticCurveTo(phoneX + 0.8, p.y + 1.5, phoneX - 0.5, p.y + 2.4);
                        ctx.stroke();
                    }

                    // Polished Brass Service Call Bell (on guest counter ledge)
                    ctx.fillStyle = '#eab308';
                    ctx.beginPath();
                    ctx.arc(p.x + p.w * 0.50, p.y + p.h - 4, 2.5, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.fillStyle = '#78350f';
                    ctx.fillRect(p.x + p.w * 0.50 - 1.2, p.y + p.h - 5.5, 2.4, 1.2); // Bell plunger

                } else {
                    // Standard Compact Reception Desk (Single staff workstation, all items facing NORTH towards staff)
                    const stX = p.x + p.w * 0.50;
                    // Keyboard facing staff
                    ctx.fillStyle = '#090d16';
                    ctx.fillRect(stX - 5, p.y + 2, 10, 2.8);
                    // Monitor with screen facing NORTH
                    ctx.fillStyle = '#1e293b';
                    ctx.fillRect(stX - 6, p.y + 5.5, 12, 3);
                    ctx.fillStyle = '#06b6d4';
                    ctx.fillRect(stX - 5, p.y + 5.5, 10, 1.2); // Screen face
                    ctx.fillStyle = '#334155';
                    ctx.fillRect(stX - 2.5, p.y + 9.5, 5, 1.5); // Stand base on South

                    // Compact Guest Ledger Book (left side, facing NORTH towards staff)
                    ctx.fillStyle = '#f8fafc';
                    ctx.fillRect(p.x + 3, p.y + 2.5, 7, 6);
                    ctx.strokeStyle = '#94a3b8';
                    ctx.lineWidth = 0.6;
                    ctx.strokeRect(p.x + 3, p.y + 2.5, 7, 6);
                    ctx.fillStyle = '#fbbf24';
                    ctx.fillRect(p.x + 6, p.y + 2, 1, 6.5); // Bookmark

                    // Compact Hotel Telephone on right side (keypad & display facing NORTH towards staff)
                    ctx.fillStyle = '#020617';
                    ctx.fillRect(p.x + p.w - 10, p.y + 2.5, 7, 6);
                    ctx.fillStyle = '#38bdf8';
                    ctx.fillRect(p.x + p.w - 9, p.y + 3, 4, 1.5); // LCD facing North

                    // Brass Call Bell on guest counter ledge
                    ctx.fillStyle = '#eab308';
                    ctx.beginPath();
                    ctx.arc(p.x + p.w * 0.75, p.y + p.h - 4, 2, 0, Math.PI * 2);
                    ctx.fill();
                }

            } else if (face === 'left') {
                // Staff on West (left) side inside booth, guests on East (right) side
                // Raised guest privacy counter on right (facing lobby)
                if (isBankLevel) {
                    ctx.fillStyle = '#09101f';
                    ctx.fillRect(p.x + p.w - 4, p.y + 2, 3, p.h - 4);
                    ctx.fillStyle = 'rgba(56, 189, 248, 0.9)';
                    ctx.fillRect(p.x + p.w - 3.2, p.y + 3, 1.2, p.h - 6);

                    // Bank paperwork tray on staff side
                    ctx.fillStyle = '#1e3a8a';
                    ctx.fillRect(p.x + 3, p.y + p.h * 0.30 - 4, Math.min(10, p.w - 8), 8);
                    ctx.fillStyle = '#f8fafc';
                    ctx.fillRect(p.x + 4, p.y + p.h * 0.30 - 3, Math.min(8, p.w - 10), 6);

                    // Internal secure phone
                    ctx.fillStyle = '#09101f';
                    ctx.fillRect(p.x + 3, p.y + p.h * 0.68 - 4, Math.min(8, p.w - 8), 7);
                    ctx.fillStyle = '#38bdf8';
                    ctx.fillRect(p.x + 4, p.y + p.h * 0.68 - 3, 4, 2);
                } else {
                    ctx.fillStyle = '#451208';
                    ctx.fillRect(p.x + p.w - 4, p.y + 2, 3, p.h - 4);
                    ctx.strokeStyle = '#d97706';
                    ctx.lineWidth = 0.8;
                    ctx.strokeRect(p.x + p.w - 4, p.y + 2, 3, p.h - 4);

                    // Staff items on the left edge (facing inward toward reception interior)
                    ctx.fillStyle = '#f8fafc';
                    ctx.fillRect(p.x + 3, p.y + p.h * 0.30 - 4, Math.min(10, p.w - 8), 8);
                    ctx.strokeStyle = '#94a3b8';
                    ctx.lineWidth = 0.6;
                    ctx.strokeRect(p.x + 3, p.y + p.h * 0.30 - 4, Math.min(10, p.w - 8), 8);

                    ctx.fillStyle = '#020617';
                    ctx.fillRect(p.x + 3, p.y + p.h * 0.65 - 4, Math.min(8, p.w - 8), 7);
                    ctx.fillStyle = '#38bdf8';
                    ctx.fillRect(p.x + 4, p.y + p.h * 0.65 - 3, 4, 2);
                }

            } else if (face === 'right') {
                // Staff on East (right) side, guests on West (left) side
                if (isBankLevel) {
                    ctx.fillStyle = '#09101f';
                    ctx.fillRect(p.x + 1, p.y + 2, 3, p.h - 4);
                    ctx.fillStyle = 'rgba(56, 189, 248, 0.9)';
                    ctx.fillRect(p.x + 1.8, p.y + 3, 1.2, p.h - 6);

                    ctx.fillStyle = '#1e3a8a';
                    ctx.fillRect(p.x + p.w - 11, p.y + p.h * 0.30 - 4, 8, 8);
                    ctx.fillStyle = '#09101f';
                    ctx.fillRect(p.x + p.w - 11, p.y + p.h * 0.65 - 4, 8, 7);
                } else {
                    ctx.fillStyle = '#451208';
                    ctx.fillRect(p.x + 1, p.y + 2, 3, p.h - 4);
                    ctx.strokeStyle = '#d97706';
                    ctx.lineWidth = 0.8;
                    ctx.strokeRect(p.x + 1, p.y + 2, 3, p.h - 4);

                    ctx.fillStyle = '#f8fafc';
                    ctx.fillRect(p.x + p.w - 11, p.y + p.h * 0.30 - 4, 8, 8);
                    ctx.fillStyle = '#020617';
                    ctx.fillRect(p.x + p.w - 11, p.y + p.h * 0.65 - 4, 8, 7);
                }

            } else {
                // Default / Downwards facing (staff on bottom, guests on top)
                if (isBankLevel) {
                    ctx.fillStyle = '#09101f';
                    ctx.fillRect(p.x + 2, p.y + 1, p.w - 4, 3);
                    ctx.fillStyle = 'rgba(56, 189, 248, 0.9)';
                    ctx.fillRect(p.x + 3, p.y + 1.8, p.w - 6, 1.2);

                    ctx.fillStyle = '#090d16';
                    ctx.fillRect(p.x + p.w * 0.35 - 6, p.y + p.h - 5, 12, 3);
                    ctx.fillStyle = '#0f172a';
                    ctx.fillRect(p.x + p.w * 0.35 - 7, p.y + p.h - 9, 14, 3);
                    ctx.fillStyle = '#38bdf8';
                    ctx.fillRect(p.x + p.w * 0.35 - 6, p.y + p.h - 7.5, 12, 1.2);

                    ctx.fillStyle = '#1e3a8a'; 
                    ctx.fillRect(p.x + 6, p.y + p.h - 8.5, 10, 6);
                    ctx.fillStyle = '#09101f'; 
                    ctx.fillRect(p.x + p.w - 18, p.y + p.h - 8.5, 9, 6);
                } else {
                    ctx.fillStyle = '#451208';
                    ctx.fillRect(p.x + 2, p.y + 1, p.w - 4, 3);

                    ctx.fillStyle = '#0f172a';
                    ctx.fillRect(p.x + p.w * 0.35 - 6, p.y + p.h - 5, 12, 3);
                    ctx.fillStyle = '#1e293b';
                    ctx.fillRect(p.x + p.w * 0.35 - 7, p.y + p.h - 9, 14, 3);
                    ctx.fillStyle = '#06b6d4';
                    ctx.fillRect(p.x + p.w * 0.35 - 6, p.y + p.h - 7.5, 12, 1.2);

                    ctx.fillStyle = '#f8fafc'; 
                    ctx.fillRect(p.x + 6, p.y + p.h - 8.5, 10, 6);
                    ctx.fillStyle = '#020617'; 
                    ctx.fillRect(p.x + p.w - 18, p.y + p.h - 8.5, 9, 6);

                    ctx.fillStyle = '#eab308'; 
                    ctx.beginPath();
                    ctx.arc(p.x + p.w * 0.50, p.y + 4, 2.5, 0, Math.PI * 2);
                    ctx.fill();
                }
            }

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isTrainLevel && (p.type === 'luggage_stack' || lbl.includes('LUGGAGE') || lbl.includes('BAGGAGE') || lbl.includes('行李'))) {
            // High-Speed Train Tiered Luggage Rack & Suitcases (客舱多层行李架与拉杆箱)
            ctx.save();
            ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            // Metal Frame Base Structure
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#64748b';
            ctx.lineWidth = 1.2;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // Metallic rack slats
            ctx.strokeStyle = '#94a3b8';
            ctx.lineWidth = 0.8;
            for (let sy = p.y + 3; sy < p.y + p.h - 2; sy += 4) {
                ctx.beginPath();
                ctx.moveTo(p.x + 2, sy);
                ctx.lineTo(p.x + p.w - 2, sy);
                ctx.stroke();
            }

            // Multiple Stored Luggage Suitcases & Travel Bags
            // Suitcase 1: Red Hard-shell Spinner (Left)
            ctx.fillStyle = '#991b1b'; // Crimson Red
            ctx.beginPath();
            ctx.roundRect(p.x + 3, p.y + 2, Math.max(4, p.w * 0.42), p.h - 4, 3);
            ctx.fill();
            ctx.strokeStyle = '#f87171';
            ctx.lineWidth = 0.8;
            ctx.stroke();

            // Corner protectors & Handle for Suitcase 1
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(p.x + 2, p.y + p.h / 2 - 3, 2, 6); // Handle
            ctx.fillStyle = '#cbd5e1'; // Silver corner caps
            ctx.fillRect(p.x + 4, p.y + 3, 2.5, 2.5);
            ctx.fillRect(p.x + 4, p.y + p.h - 5.5, 2.5, 2.5);

            // Suitcase 2: Navy Tactical Duffel / Leather Bag (Right)
            const s2x = p.x + p.w * 0.48;
            const s2w = p.w * 0.48;
            if (s2w > 6) {
                ctx.fillStyle = '#1e3a8a'; // Deep Navy
                ctx.beginPath();
                ctx.roundRect(s2x, p.y + 2, s2w, p.h - 4, 3);
                ctx.fill();
                ctx.strokeStyle = '#60a5fa';
                ctx.lineWidth = 0.8;
                ctx.stroke();

                // Leather straps across duffel
                ctx.strokeStyle = '#b45309'; // Tan leather straps
                ctx.lineWidth = 1.2;
                ctx.beginPath();
                ctx.moveTo(s2x + s2w * 0.3, p.y + 2);
                ctx.lineTo(s2x + s2w * 0.3, p.y + p.h - 2);
                ctx.moveTo(s2x + s2w * 0.7, p.y + 2);
                ctx.lineTo(s2x + s2w * 0.7, p.y + p.h - 2);
                ctx.stroke();
            }

            ctx.restore();
            drawPropTagLabel(p);

        } else if (p.type === 'water_dispenser' || lbl.includes('WATER DISPENSER') || lbl.includes('WATER') || lbl.includes('饮水机')) {
            // Cabin Water Cooler & Hot Dispenser (车厢立式饮水机)
            ctx.save();
            ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
            ctx.fillRect(p.x + 2, p.y + 2, p.w, p.h);

            // Brushed Metallic Base Body Cabinet
            ctx.fillStyle = '#e2e8f0';
            ctx.beginPath();
            ctx.roundRect(p.x, p.y, p.w, p.h, 3);
            ctx.fill();
            ctx.strokeStyle = '#94a3b8';
            ctx.lineWidth = 1.2;
            ctx.stroke();

            // Translucent Blue Water Jug / Reservoir in middle
            const bottleRadius = Math.min(p.w, p.h) * 0.32;
            const cx = p.x + p.w / 2;
            const cy = p.y + p.h * 0.42;

            const waterGrad = ctx.createRadialGradient(cx, cy, 1, cx, cy, bottleRadius);
            waterGrad.addColorStop(0, '#7dd3fc');
            waterGrad.addColorStop(0.7, '#0284c7');
            waterGrad.addColorStop(1, '#0369a1');

            ctx.fillStyle = waterGrad;
            ctx.beginPath();
            ctx.arc(cx, cy, bottleRadius, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 0.8;
            ctx.stroke();

            // Hot & Cold Taps & Drip Tray Area
            const trayY = p.y + p.h - 5;
            ctx.fillStyle = '#334155'; // Dark drip tray
            ctx.fillRect(p.x + 2, trayY, p.w - 4, 3);

            // Hot Water Tap (Red) & Cold Water Tap (Blue)
            ctx.fillStyle = '#ef4444'; // Hot tap
            ctx.fillRect(cx - 3, trayY - 2.5, 2, 2);
            ctx.fillStyle = '#38bdf8'; // Cold tap
            ctx.fillRect(cx + 1, trayY - 2.5, 2, 2);

            // Green Power LED
            ctx.fillStyle = '#22c55e';
            ctx.fillRect(p.x + 2, p.y + 2, 1.5, 1.5);

            ctx.restore();
            drawPropTagLabel(p);

        } else if (p.type === 'rug' || lbl.includes('RUG') || lbl.includes('CARPET') || lbl.includes('地毯') || lbl.includes('织毯')) {
            // Ornamental carpet/rug
            ctx.save();
            ctx.fillStyle = 'rgba(0, 0, 0, 0.15)';
            ctx.fillRect(p.x + 2, p.y + 2, p.w, p.h);
            ctx.fillStyle = lbl.includes('EMERALD') || p.x % 2 === 0 ? '#064e3b' : '#7f1d1d'; 
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 1.8;
            ctx.strokeRect(p.x + 4, p.y + 4, p.w - 8, p.h - 8);
            const cx = p.x + p.w / 2;
            const cy = p.y + p.h / 2;
            const r = Math.min(p.w, p.h) * 0.28;
            ctx.fillStyle = 'rgba(245, 158, 11, 0.8)';
            ctx.beginPath();
            for (let i = 0; i < 8; i++) {
                const angle = (i * Math.PI) / 4;
                ctx.lineTo(cx + Math.cos(angle) * r, cy + Math.sin(angle) * r);
            }
            ctx.closePath();
            ctx.fill();
            for (let ly = p.y + 2; ly < p.y + p.h - 2; ly += 4) {
                ctx.strokeStyle = '#f3f4f6';
                ctx.lineWidth = 0.8;
                ctx.beginPath(); ctx.moveTo(p.x, ly); ctx.lineTo(p.x - 3, ly); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(p.x + p.w, ly); ctx.lineTo(p.x + p.w + 3, ly); ctx.stroke();
            }
            ctx.restore();
            drawPropTagLabel(p);

        } else if (p.type === 'lamp' || lbl.includes('LAMP') || lbl.includes('LIGHT') || lbl.includes('灯')) {
            // Standing floor lamp with radial light glow
            ctx.save();
            const cx = p.x + p.w/2;
            const cy = p.y + p.h/2;
            const glowRadius = Math.max(80, Math.min(p.w, p.h) * 5);
            const radialGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, glowRadius);
            radialGrad.addColorStop(0, 'rgba(254, 240, 138, 0.35)'); 
            radialGrad.addColorStop(0.3, 'rgba(253, 224, 71, 0.15)'); 
            radialGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');      
            ctx.fillStyle = radialGrad;
            ctx.beginPath();
            ctx.arc(cx, cy, glowRadius, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
            ctx.beginPath(); ctx.arc(cx + 2, cy + 2, p.w/2, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#d97706'; 
            ctx.beginPath(); ctx.arc(cx, cy, p.w/2, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#fef08a';
            ctx.beginPath(); ctx.arc(cx, cy, p.w/6, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
            drawPropTagLabel(p);

        } else if (isTrainLevel && (p.type === 'wardrobe' || lbl.includes('WARDROBE') || lbl.includes('CLOSET') || lbl.includes('衣柜') || lbl.includes('柜子'))) {
            // Executive luxury mahogany wardrobe with brass hardware & paneled doors facing corridor
            ctx.save();
            const isFacingUp = p.facing === 'up' || (!p.facing && p.y > 100);

            // 1. Drop shadow
            ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);
            
            // 2. Main cabinet outer body (Rich dark mahogany)
            ctx.fillStyle = '#230e04';
            ctx.fillRect(p.x, p.y, p.w, p.h);
            
            // 3. Back wall solid panel (Thick dark timber backing attached to room wall)
            ctx.fillStyle = '#0f0502';
            if (isFacingUp) {
                // Back wall is at the BOTTOM (attached to South carriage wall)
                ctx.fillRect(p.x, p.y + p.h - 5, p.w, 5);
                ctx.fillStyle = '#4a1b08'; ctx.fillRect(p.x + 1, p.y + p.h - 5, p.w - 2, 1);
            } else {
                // Back wall is at the TOP (attached to North carriage wall)
                ctx.fillRect(p.x, p.y, p.w, 5);
                ctx.fillStyle = '#4a1b08'; ctx.fillRect(p.x + 1, p.y + 4, p.w - 2, 1);
            }
            
            // Outer cabinet border
            ctx.strokeStyle = '#5a230a';
            ctx.lineWidth = 1.2;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // 4. Double Front Doors facing corridor
            const doorCount = p.w >= 36 ? 2 : 1;
            const doorW = (p.w - 6 - (doorCount - 1) * 2) / doorCount;
            const doorH = p.h - 7;
            const doorY = isFacingUp ? (p.y + 1) : (p.y + 5);

            for (let d = 0; d < doorCount; d++) {
                const dx = p.x + 3 + d * (doorW + 2);
                
                // Door face base
                ctx.fillStyle = '#4c1e08';
                ctx.fillRect(dx, doorY, doorW, doorH);
                
                // Recessed panel border
                ctx.strokeStyle = '#270e02';
                ctx.lineWidth = 1;
                ctx.strokeRect(dx + 2, doorY + 2, doorW - 4, doorH - 4);
                
                // Inner wood panel
                ctx.fillStyle = '#3a1605';
                ctx.fillRect(dx + 3, doorY + 3, doorW - 6, doorH - 6);

                // Polished brass handles located AT THE CORRIDOR FRONT EDGE
                const handleX = d === 0 ? (dx + doorW - 4) : (dx + 3);
                const handleY = isFacingUp ? (doorY + 2) : (doorY + doorH - 7);
                
                // Handle shadow
                ctx.fillStyle = 'rgba(0,0,0,0.6)';
                ctx.fillRect(handleX + 0.5, handleY + 0.5, 2, 5);
                
                // Handle brass metal
                ctx.fillStyle = '#f59e0b';
                ctx.fillRect(handleX, handleY, 2, 5);
                
                // Specular glint
                ctx.fillStyle = '#fef08a';
                ctx.fillRect(handleX, handleY + 1, 2, 2);
            }

            // Central partition seam if double door
            if (doorCount === 2) {
                ctx.strokeStyle = '#1e0a01';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(p.x + p.w / 2, doorY);
                ctx.lineTo(p.x + p.w / 2, doorY + doorH);
                ctx.stroke();
            }

            // 5. Prominent Front Door Brass Edge & Door Lip facing corridor
            ctx.fillStyle = '#fbbf24'; // Bright brass front edge facing corridor
            if (isFacingUp) {
                // Front door lip at TOP (facing North corridor)
                ctx.fillRect(p.x + 1, p.y, p.w - 2, 2);
                // Door knob indicator dots on top front edge
                ctx.fillStyle = '#d97706';
                ctx.fillRect(p.x + p.w / 2 - 4, p.y, 3, 2);
                ctx.fillRect(p.x + p.w / 2 + 1, p.y, 3, 2);
            } else {
                // Front door lip at BOTTOM (facing South corridor)
                ctx.fillRect(p.x + 1, p.y + p.h - 2, p.w - 2, 2);
                // Door knob indicator dots on bottom front edge
                ctx.fillStyle = '#d97706';
                ctx.fillRect(p.x + p.w / 2 - 4, p.y + p.h - 2, 3, 2);
                ctx.fillRect(p.x + p.w / 2 + 1, p.y + p.h - 2, 3, 2);
            }

            ctx.restore();
            drawPropTagLabel(p);

        } else if (p.type === 'coffee_table' || p.type === 'tea_table' || lbl.includes('茶几') || lbl.includes('茶台')) {
            // Luxury hotel tea/coffee table with a clay teapot and cups
            ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);
            ctx.fillStyle = '#5c2d11'; 
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#3b1d0a';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(p.x, p.y, p.w, p.h);
            ctx.fillStyle = 'rgba(224, 242, 254, 0.2)';
            ctx.fillRect(p.x + 4, p.y + 4, p.w - 8, p.h - 8);
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.4)';
            ctx.strokeRect(p.x + 4, p.y + 4, p.w - 8, p.h - 8);
            const cx = p.x + p.w / 2;
            const cy = p.y + p.h / 2;
            ctx.fillStyle = '#9a3412'; 
            ctx.beginPath(); ctx.arc(cx, cy, 4.5, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#7c2d12';
            ctx.fillRect(cx - 7, cy - 1, 3, 2); 
            ctx.strokeStyle = '#7c2d12';
            ctx.beginPath(); ctx.arc(cx + 5, cy, 1.8, -Math.PI/2, Math.PI/2); ctx.stroke();
            ctx.fillStyle = '#f8fafc'; 
            const cupOffsets = [[-7, -7], [7, -7], [-7, 7], [7, 7]];
            cupOffsets.forEach(([ox, oy]) => {
                ctx.beginPath(); ctx.arc(cx + ox, cy + oy, 2, 0, Math.PI * 2); ctx.fill();
                ctx.strokeStyle = '#0284c7'; ctx.lineWidth = 0.5; ctx.stroke();
            });
            drawPropTagLabel(p);

        } else if (isTrainLevel && (p.type === 'writing_desk' || lbl.includes('写字台') || lbl.includes('STUDY DESK'))) {
            // Executive VIP Mahogany Writing & Study Desk (符合VIP车厢的高级细节书桌)
            ctx.save();
            ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            // 1. Polished Dark Mahogany Wood Surface
            ctx.fillStyle = '#2b1105'; 
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#1a0d06'; ctx.lineWidth = 1.5;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // Gold foil edge inlay
            ctx.strokeStyle = '#d97706'; ctx.lineWidth = 0.8;
            ctx.strokeRect(p.x + 1.5, p.y + 1.5, p.w - 3, p.h - 3);

            // 4 Brass L-shaped Corner Protectors
            ctx.fillStyle = '#fbbf24';
            ctx.fillRect(p.x, p.y, 3, 3);
            ctx.fillRect(p.x + p.w - 3, p.y, 3, 3);
            ctx.fillRect(p.x, p.y + p.h - 3, 3, 3);
            ctx.fillRect(p.x + p.w - 3, p.y + p.h - 3, 3, 3);

            // 2. Central Burgundy Leather Blotter Desk Pad with Gold Stitching
            const padW = Math.max(16, p.w - 12);
            const padH = Math.max(10, p.h - 8);
            const padX = p.x + p.w/2 - padW/2;
            const padY = p.y + p.h/2 - padH/2;
            ctx.fillStyle = '#2a0c0e'; // Deep burgundy leather
            ctx.fillRect(padX, padY, padW, padH);
            ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 0.5;
            ctx.strokeRect(padX + 0.5, padY + 0.5, padW - 1, padH - 1);

            // 3. Art-Deco Emerald Glass Banker's Desk Lamp with Soft Radial Warm Light Glow
            const lampX = p.x + 8;
            const lampY = p.y + 6;
            // Warm light cone glow
            const glowGrad = ctx.createRadialGradient(lampX, lampY, 1, lampX, lampY, 14);
            glowGrad.addColorStop(0, 'rgba(254, 240, 138, 0.45)');
            glowGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
            ctx.fillStyle = glowGrad;
            ctx.beginPath(); ctx.arc(lampX, lampY, 14, 0, Math.PI * 2); ctx.fill();

            // Brass Lamp Stand & Emerald Shade
            ctx.fillStyle = '#fbbf24';
            ctx.fillRect(lampX - 1, lampY - 1, 2, 4); // Brass stem
            ctx.fillStyle = '#047857'; // Emerald green glass shade
            ctx.fillRect(lampX - 3.5, lampY - 3.5, 7, 3);
            ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 0.5; ctx.strokeRect(lampX - 3.5, lampY - 3.5, 7, 3);

            // 4. Open Executive Leather Dossier Folder & Golden Fountain Pen (文件夹与金羽毛笔)
            const dosX = p.x + p.w - 16;
            const dosY = p.y + 4;
            ctx.fillStyle = '#78350f'; // Leather dossier cover
            ctx.fillRect(dosX, dosY, 11, 10);
            ctx.fillStyle = '#f8fafc'; // White paper sheet inside
            ctx.fillRect(dosX + 1, dosY + 1, 9, 8);
            ctx.fillStyle = '#94a3b8'; // Delicate writing text lines
            ctx.fillRect(dosX + 2, dosY + 3, 7, 0.8);
            ctx.fillRect(dosX + 2, dosY + 5, 5, 0.8);

            // Gold Fountain Pen
            ctx.fillStyle = '#fbbf24';
            ctx.fillRect(dosX - 3, dosY + 4, 1.5, 6);

            // 5. Ultra-thin Slate Executive Laptop
            const lapW = Math.min(18, padW - 4);
            const lapH = Math.min(11, padH - 3);
            const lapX = padX + padW/2 - lapW/2;
            const lapY = padY + padH/2 - lapH/2;
            ctx.fillStyle = '#0f172a'; // Slate dark body
            ctx.fillRect(lapX, lapY, lapW, lapH);
            ctx.fillStyle = '#38bdf8'; // Cyan keyboard glow line
            ctx.fillRect(lapX + 2, lapY + lapH - 3, lapW - 4, 1.5);
            ctx.fillStyle = '#94a3b8'; // Metallic edge highlight
            ctx.fillRect(lapX, lapY, lapW, 1);

            ctx.restore();
            drawPropTagLabel(p);

        } else if (p.type === 'pillar' || lbl.includes('大理石柱') || lbl.includes('立柱')) {
            // Grand lobby Support Column
            ctx.save();
            ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
            ctx.beginPath(); ctx.arc(p.x + p.w/2 + 2, p.y + p.h/2 + 2, Math.min(p.w, p.h)/2, 0, Math.PI * 2); ctx.fill();
            const cx = p.x + p.w/2;
            const cy = p.y + p.h/2;
            const radius = Math.min(p.w, p.h)/2;
            ctx.fillStyle = '#7f1d1d'; 
            ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#450a0a'; ctx.lineWidth = 1.5; ctx.stroke();
            ctx.strokeStyle = '#eab308'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(cx, cy, radius - 1, 0, Math.PI * 2); ctx.stroke();
            ctx.restore();
            drawPropTagLabel(p);

        } else if (p.type === 'fountain' || lbl.includes('景观喷泉') || lbl.includes('喷泉')) {
            // Lobby Water Fountain
            ctx.save();
            ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
            ctx.beginPath(); ctx.arc(p.x + p.w/2 + 4, p.y + p.h/2 + 4, p.w/2, 0, Math.PI * 2); ctx.fill();
            const cx = p.x + p.w/2;
            const cy = p.y + p.h/2;
            const r = p.w/2;
            ctx.fillStyle = '#475569'; 
            ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#334155'; ctx.lineWidth = 2.5; ctx.stroke();
            ctx.fillStyle = '#06b6d4'; 
            ctx.beginPath(); ctx.arc(cx, cy, r * 0.8, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath(); ctx.arc(cx, cy, r * 0.15, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)'; ctx.lineWidth = 1.2;
            ctx.beginPath(); ctx.arc(cx, cy, r * 0.6, 0, Math.PI * 2); ctx.stroke();
            ctx.restore();
            drawPropTagLabel(p);

        } else if (p.type === 'desk' || p.type === 'table' || p.type === 'counter' || lbl.includes('DESK') || lbl.includes('TABLE') || lbl.includes('RECEPTION') || lbl.includes('PANTRY') || lbl.includes('TELLER') || lbl.includes('COUNTER')) {
            // Custom Office Workspace Desk / Conference Table / Pantry Leisure Table
            ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            const isLeisure = lbl.includes('PANTRY') || lbl.includes('COFFEE') || lbl.includes('TEA') || lbl.includes('LOUNGE') || lbl.includes('SOFA') || lbl.includes('REST') || lbl.includes('BREAK') || lbl.includes('SIDE') || lbl.includes('DINING') || lbl.includes('VANITY') || lbl.includes('LEISURE') || p.type === 'table';
            const isConference = lbl.includes('CONF') || p.w > 120;
            const isKitchen = lbl.includes('GALLEY') || lbl.includes('COOKING') || lbl.includes('KITCHEN') || lbl.includes('STOVE') || lbl.includes('OVEN');
            const isOwnerDesk = (lbl.includes('OWNER') || lbl.includes('MASTER') || lbl.includes('CHIEF')) && !lbl.includes('VANITY');

            if (isKitchen) {
                // High-end Yacht Galley Cooking Station (Stainless steel top with glowing orange burners and cutting board)
                ctx.fillStyle = '#cbd5e1'; // Stainless steel base
                ctx.fillRect(p.x, p.y, p.w, p.h);
                ctx.strokeStyle = '#64748b'; // Sleek slate border
                ctx.lineWidth = 1.8;
                ctx.strokeRect(p.x, p.y, p.w, p.h);

                // Draw burners (stove top)
                ctx.fillStyle = '#1e293b'; // Burner grates
                ctx.strokeStyle = '#ea580c'; // Glowing orange coil
                ctx.lineWidth = 1.2;
                
                if (p.h > p.w) {
                    // Vertical stove top layout
                    ctx.beginPath(); ctx.arc(p.x + p.w/2, p.y + 20, p.w * 0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
                    ctx.beginPath(); ctx.arc(p.x + p.w/2, p.y + p.h - 20, p.w * 0.25, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

                    // Wooden cutting board in the middle
                    ctx.fillStyle = '#b45309'; // Warm bamboo wood cutting board
                    ctx.fillRect(p.x + 3, p.y + p.h/2 - 12, p.w - 6, 24);
                    ctx.strokeStyle = '#78350f';
                    ctx.lineWidth = 0.5;
                    ctx.strokeRect(p.x + 3, p.y + p.h/2 - 12, p.w - 6, 24);
                    
                    // Tiny steel knife on board
                    ctx.fillStyle = '#e2e8f0';
                    ctx.fillRect(p.x + p.w/2 - 1, p.y + p.h/2 - 6, 2, 12);
                } else {
                    // Horizontal stove top layout
                    ctx.beginPath(); ctx.arc(p.x + 20, p.y + p.h/2, p.h * 0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
                    ctx.beginPath(); ctx.arc(p.x + p.w - 20, p.y + p.h/2, p.h * 0.25, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

                    ctx.fillStyle = '#b45309';
                    ctx.fillRect(p.x + p.w/2 - 12, p.y + 3, 24, p.h - 6);
                    ctx.strokeStyle = '#78350f';
                    ctx.lineWidth = 0.5;
                    ctx.strokeRect(p.x + p.w/2 - 12, p.y + 3, 24, p.h - 6);

                    ctx.fillStyle = '#e2e8f0';
                    ctx.fillRect(p.x + p.w/2 - 6, p.y + p.h/2 - 1, 12, 2);
                }

            } else if (isOwnerDesk) {
                // Luxurious mahogany study desk (No standard office look!)
                ctx.fillStyle = '#2c1a04'; // Dark mahogany
                ctx.fillRect(p.x, p.y, p.w, p.h);
                ctx.strokeStyle = '#fbbf24'; // Premium golden/brass border
                ctx.lineWidth = 1.8;
                ctx.strokeRect(p.x, p.y, p.w, p.h);

                // High-end leather desk mat (dark forest green) in center
                ctx.fillStyle = '#064e3b';
                const matW = p.w * 0.6;
                const matH = p.h * 0.6;
                ctx.fillRect(p.x + p.w/2 - matW/2, p.y + p.h/2 - matH/2, matW, matH);
                ctx.strokeStyle = '#fbbf24';
                ctx.lineWidth = 0.5;
                ctx.strokeRect(p.x + p.w/2 - matW/2, p.y + p.h/2 - matH/2, matW, matH);

                // Curved ultra-wide monitor with glowing cyan screen & golden desk lamp based on facing direction
                let face = p.facing || 'left';
                const screenH = Math.min(22, p.h * 0.5);
                const screenW = Math.min(22, p.w * 0.5);

                ctx.fillStyle = '#1e293b'; // Premium matte black monitor bezel
                
                // Draw 3 gold-handled office desk drawers on left/right edges for custom executive detail
                ctx.fillStyle = '#1c0a00'; // Dark drawer face
                ctx.fillRect(p.x + 2, p.y + 2, 8, p.h - 4);
                ctx.fillRect(p.x + p.w - 10, p.y + 2, 8, p.h - 4);
                ctx.fillStyle = '#fbbf24'; // Gold handles
                ctx.fillRect(p.x + 6, p.y + p.h/2 - 4, 1.5, 8);
                ctx.fillRect(p.x + p.w - 7.5, p.y + p.h/2 - 4, 1.5, 8);

                // Add an elegant leather notepad / writing pad on the desk corner
                ctx.fillStyle = '#f8fafc'; // Ivory paper
                ctx.fillRect(p.x + p.w/2 - 12, p.y + 4, 10, 8);
                ctx.strokeStyle = '#b45309'; // Wood rim holder
                ctx.strokeRect(p.x + p.w/2 - 12, p.y + 4, 10, 8);
                ctx.fillStyle = '#1e3a8a'; // Tiny fountain pen
                ctx.fillRect(p.x + p.w/2 - 4, p.y + 6, 1.5, 6);

                if (face === 'left') {
                    const monitorX = p.x + p.w - 16;
                    const monitorY = p.y + p.h/2 - screenH/2;
                    ctx.fillRect(monitorX, monitorY, 4, screenH);
                    
                    ctx.fillStyle = '#06b6d4'; // Cyan display glow
                    ctx.fillRect(monitorX - 2, monitorY + 2, 2, screenH - 4);

                    // Keyboard to the left (perfectly aligned under the study chair)
                    ctx.fillStyle = '#0f172a';
                    ctx.fillRect(p.x + 14, p.y + p.h/2 - 8, 4, 16);
                    
                    // Gold executive desk lamp on the top-left
                    ctx.fillStyle = '#fbbf24';
                    ctx.beginPath(); ctx.arc(p.x + p.w/2 + 6, p.y + 6, 2.5, 0, Math.PI * 2); ctx.fill();
                    ctx.fillStyle = '#fef08a'; // Glowing yellow cone
                    ctx.beginPath(); ctx.arc(p.x + p.w/2 + 10, p.y + 6, 1.5, 0, Math.PI * 2); ctx.fill();
                } else if (face === 'right') {
                    const monitorX = p.x + 12;
                    const monitorY = p.y + p.h/2 - screenH/2;
                    ctx.fillRect(monitorX, monitorY, 4, screenH);

                    ctx.fillStyle = '#06b6d4';
                    ctx.fillRect(monitorX + 4, monitorY + 2, 2, screenH - 4);

                    // Keyboard to the right (perfectly aligned under the guest study chair)
                    ctx.fillStyle = '#0f172a';
                    ctx.fillRect(p.x + p.w - 18, p.y + p.h/2 - 8, 4, 16);

                    // Gold desk lamp on the top-right
                    ctx.fillStyle = '#fbbf24';
                    ctx.beginPath(); ctx.arc(p.x + p.w/2 - 6, p.y + 6, 2.5, 0, Math.PI * 2); ctx.fill();
                } else if (face === 'down') {
                    const monitorX = p.x + p.w/2 - screenW/2;
                    const monitorY = p.y + p.h - 12;
                    ctx.fillRect(monitorX, monitorY, screenW, 4);

                    ctx.fillStyle = '#06b6d4';
                    ctx.fillRect(monitorX + 2, monitorY - 2, screenW - 4, 2);

                    // Keyboard above
                    ctx.fillStyle = '#0f172a';
                    ctx.fillRect(p.x + p.w/2 - 8, monitorY - 12, 16, 4);

                    // Gold lamp on top-right
                    ctx.fillStyle = '#fbbf24';
                    ctx.beginPath(); ctx.arc(p.x + p.w - 16, p.y + 6, 2.5, 0, Math.PI * 2); ctx.fill();
                } else {
                    const monitorX = p.x + p.w/2 - screenW/2;
                    const monitorY = p.y + 12;
                    ctx.fillRect(monitorX, monitorY, screenW, 4);

                    ctx.fillStyle = '#06b6d4';
                    ctx.fillRect(monitorX + 2, monitorY + 4, screenW - 4, 2);

                    // Keyboard below
                    ctx.fillStyle = '#0f172a';
                    ctx.fillRect(p.x + p.w/2 - 8, monitorY + 8, 16, 4);

                    // Gold lamp on top-right
                    ctx.fillStyle = '#fbbf24';
                    ctx.beginPath(); ctx.arc(p.x + p.w - 16, p.y + p.h - 12, 2.5, 0, Math.PI * 2); ctx.fill();
                }

            } else if (isLeisure) {
                const isDining = lbl.includes('DINING');
                const isVanity = lbl.includes('VANITY');

                if (isDining) {
                    // Luxurious Yacht Dining Table (No computers, with plates, wine glasses and flower vase)
                    ctx.fillStyle = '#451a03'; // Rich dark mahogany oak wood
                    ctx.fillRect(p.x, p.y, p.w, p.h);
                    ctx.strokeStyle = '#d97706';
                    ctx.lineWidth = 2;
                    ctx.strokeRect(p.x, p.y, p.w, p.h);

                    // Central white flower runner
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
                    ctx.fillRect(p.x + 10, p.y + p.h/2 - 2, p.w - 20, 4);

                    // Draw elegant dining plates and tiny wine glasses
                    ctx.fillStyle = '#f8fafc'; // White ceramic plates
                    ctx.strokeStyle = '#e2e8f0';
                    ctx.lineWidth = 0.5;
                    const plateCount = Math.max(2, Math.floor(p.w / 30));
                    const plateStep = p.w / (plateCount + 1);
                    for (let i = 1; i <= plateCount; i++) {
                        const plateX = p.x + i * plateStep;
                        // Top plate
                        ctx.fillStyle = '#f8fafc';
                        ctx.beginPath(); ctx.arc(plateX, p.y + 6, 3.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
                        // Top wine glass (tiny ruby red circle)
                        ctx.fillStyle = '#991b1b';
                        ctx.beginPath(); ctx.arc(plateX + 6, p.y + 6, 1.2, 0, Math.PI * 2); ctx.fill();

                        // Bottom plate
                        ctx.fillStyle = '#f8fafc';
                        ctx.beginPath(); ctx.arc(plateX, p.y + p.h - 6, 3.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
                        // Bottom wine glass
                        ctx.fillStyle = '#991b1b';
                        ctx.beginPath(); ctx.arc(plateX - 6, p.y + p.h - 6, 1.2, 0, Math.PI * 2); ctx.fill();
                    }

                    // Central Rose Vase
                    ctx.fillStyle = '#10b981'; // Green stem/leaves
                    ctx.fillRect(p.x + p.w / 2 - 1, p.y + p.h / 2 - 2, 2, 4);
                    ctx.fillStyle = '#ef4444'; // Red rose petals
                    ctx.beginPath(); ctx.arc(p.x + p.w / 2, p.y + p.h / 2 - 3, 2, 0, Math.PI * 2); ctx.fill();

                } else if (isVanity) {
                    if (isYachtLevel) {
                        // Luxury Superyacht Stateroom & Bathroom Vanity (顶级豪华游艇专属梳妆盥洗台)
                        ctx.save();
                        // 1. Drop shadow
                        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
                        ctx.fillRect(p.x + 2, p.y + 2, p.w, p.h);

                        // 2. High-gloss Polished Teak & Italian White Marble Console
                        ctx.fillStyle = '#2c1404'; // Deep polished teak wood base
                        ctx.fillRect(p.x, p.y, p.w, p.h);
                        ctx.strokeStyle = '#d97706'; ctx.lineWidth = 1.5; // Polished brass frame
                        ctx.strokeRect(p.x, p.y, p.w, p.h);

                        // Top surface: Polished White Carrara Marble inlay
                        ctx.fillStyle = '#f8fafc';
                        ctx.fillRect(p.x + 1.5, p.y + 1.5, p.w - 3, p.h - 3);
                        ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 0.8;
                        ctx.strokeRect(p.x + 1.5, p.y + 1.5, p.w - 3, p.h - 3);

                        // Gold mirror strip at wall edge
                        const isFacingDown = (p.facing === 'down') || (p.y < 200);
                        const mirrorY = isFacingDown ? (p.y + 2) : (p.y + p.h - 4.5);
                        ctx.fillStyle = 'rgba(224, 242, 254, 0.85)'; // Mirrored glass
                        ctx.fillRect(p.x + 3, mirrorY, p.w - 6, 2.5);
                        ctx.fillStyle = '#fbbf24'; // Brass mirror bezel
                        ctx.fillRect(p.x + 3, isFacingDown ? (mirrorY + 2.5) : (mirrorY - 0.8), p.w - 6, 0.8);

                        // Sink Basin(s)
                        const isMaster = lbl.includes('MASTER');
                        const isVip = lbl.includes('VIP');

                        if (isMaster && p.w >= 50) {
                            // Double luxury sinks for Master Stateroom!
                            const sY = p.y + p.h / 2 + (isFacingDown ? 1.5 : -1.5);
                            [p.x + p.w * 0.32, p.x + p.w * 0.68].forEach(sx => {
                                // Porcelain basin
                                ctx.fillStyle = '#ffffff';
                                ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 1;
                                ctx.beginPath(); ctx.ellipse(sx, sY, 6, 4.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
                                // Turquoise ocean water pool
                                ctx.fillStyle = 'rgba(6, 182, 212, 0.3)';
                                ctx.beginPath(); ctx.ellipse(sx, sY, 3.8, 2.6, 0, 0, Math.PI * 2); ctx.fill();
                                // Gold swan-neck faucet
                                ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 1.3;
                                ctx.beginPath();
                                ctx.moveTo(sx, isFacingDown ? (p.y + 5) : (p.y + p.h - 5));
                                ctx.lineTo(sx, sY + (isFacingDown ? -1.5 : 1.5));
                                ctx.stroke();
                            });
                        } else {
                            // Single central oval luxury sink
                            const sx = p.x + p.w / 2;
                            const sy = p.y + p.h / 2 + (isFacingDown ? 1.5 : -1.5);
                            ctx.fillStyle = '#ffffff';
                            ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 1;
                            ctx.beginPath(); ctx.ellipse(sx, sy, 7, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
                            // Turquoise ocean water pool
                            ctx.fillStyle = 'rgba(6, 182, 212, 0.3)';
                            ctx.beginPath(); ctx.ellipse(sx, sy, 4.5, 3, 0, 0, Math.PI * 2); ctx.fill();
                            // Gold faucet
                            ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 1.3;
                            ctx.beginPath();
                            ctx.moveTo(sx, isFacingDown ? (p.y + 5) : (p.y + p.h - 5));
                            ctx.lineTo(sx, sy + (isFacingDown ? -2 : 2));
                            ctx.stroke();
                        }

                        // Luxury Yacht Toiletries on sides:
                        // 1. Left side: Emerald green artisan glass soap lotion pump with brass nozzle
                        ctx.fillStyle = '#10b981'; // Emerald glass bottle
                        ctx.fillRect(p.x + 3.5, p.y + p.h / 2 - 2, 4, 6);
                        ctx.strokeStyle = '#047857'; ctx.lineWidth = 0.5;
                        ctx.strokeRect(p.x + 3.5, p.y + p.h / 2 - 2, 4, 6);
                        ctx.fillStyle = '#fbbf24'; // Brass pump head
                        ctx.fillRect(p.x + 4, p.y + p.h / 2 - 4.5, 3, 2.5);
                        ctx.fillRect(p.x + 2.5, p.y + p.h / 2 - 4.5, 2, 1.2); // Nozzle

                        // 2. Right side: French Ruby Crystal Perfume Atomizer
                        ctx.fillStyle = '#ec4899'; // Ruby pink crystal glass
                        ctx.beginPath();
                        ctx.ellipse(p.x + p.w - 6, p.y + p.h / 2, 3.2, 4.2, 0, 0, Math.PI * 2);
                        ctx.fill();
                        ctx.strokeStyle = '#be185d'; ctx.lineWidth = 0.6;
                        ctx.stroke();
                        ctx.fillStyle = '#fbbf24'; // Gold spray cap
                        ctx.fillRect(p.x + p.w - 7.5, p.y + p.h / 2 - 4, 3, 2);

                        // 3. Stateroom special:
                        if (isMaster) {
                            // Master Stateroom: Gold jewelry & watch tray
                            ctx.fillStyle = '#3b0712'; // Burgundy velvet jewelry tray
                            ctx.fillRect(p.x + p.w / 2 - 4.5, p.y + (isFacingDown ? 3 : p.h - 6), 9, 3.5);
                            ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 0.5;
                            ctx.strokeRect(p.x + p.w / 2 - 4.5, p.y + (isFacingDown ? 3 : p.h - 6), 9, 3.5);
                            // Gold watch glint
                            ctx.fillStyle = '#fbbf24';
                            ctx.fillRect(p.x + p.w / 2 - 1.5, p.y + (isFacingDown ? 4 : p.h - 5), 3, 1.5);
                        } else if (isVip) {
                            // VIP Stateroom: Rolled white hand towels with gold ribbon tie
                            ctx.fillStyle = '#ffffff';
                            ctx.fillRect(p.x + p.w - 13, p.y + p.h / 2 - 2.5, 4.5, 5);
                            ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 0.5;
                            ctx.strokeRect(p.x + p.w - 13, p.y + p.h / 2 - 2.5, 4.5, 5);
                            ctx.fillStyle = '#d97706'; // Gold ribbon tie
                            ctx.fillRect(p.x + p.w - 13, p.y + p.h / 2 - 0.5, 4.5, 1);
                        } else {
                            // Guest Bathroom: Toothbrush porcelain cup
                            ctx.fillStyle = '#ffffff';
                            ctx.fillRect(p.x + 9, p.y + p.h / 2 - 1, 3.5, 5);
                            ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 1;
                            ctx.beginPath(); ctx.moveTo(p.x + 10, p.y + p.h / 2 + 1); ctx.lineTo(p.x + 8, p.y + p.h / 2 - 3); ctx.stroke();
                            ctx.strokeStyle = '#3b82f6';
                            ctx.beginPath(); ctx.moveTo(p.x + 11, p.y + p.h / 2 + 1); ctx.lineTo(p.x + 13, p.y + p.h / 2 - 3); ctx.stroke();
                        }
                        ctx.restore();

                    } else if (isVipVanity) {
                        // VIP Carriage Exclusive Pristine Pure White Vanity Console (洁白高级VIP洗手池)
                        ctx.fillStyle = '#ffffff'; // Pristine pure white marble surface
                        ctx.fillRect(p.x, p.y, p.w, p.h);
                        ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 1.2;
                        ctx.strokeRect(p.x, p.y, p.w, p.h);
                        // Fine gold trim inlay
                        ctx.strokeStyle = '#d97706'; ctx.lineWidth = 0.8;
                        ctx.strokeRect(p.x + 1, p.y + 1, p.w - 2, p.h - 2);

                        // Gold Mirror Backsplash strip at top
                        ctx.fillStyle = '#f8fafc';
                        ctx.fillRect(p.x + 2, p.y + 2, p.w - 4, 3);
                        ctx.fillStyle = '#fbbf24'; // Brass gold mirror frame line
                        ctx.fillRect(p.x + 2, p.y + 4.5, p.w - 4, 1);

                        // Oval Porcelain White Sink Basin
                        const sinkX = p.x + p.w / 2;
                        const sinkY = p.y + p.h / 2 + 1;
                        ctx.fillStyle = '#ffffff';
                        ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 1;
                        ctx.beginPath(); ctx.ellipse(sinkX, sinkY, 7, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
                        // Inner water pool
                        ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
                        ctx.beginPath(); ctx.ellipse(sinkX, sinkY, 4.5, 3, 0, 0, Math.PI * 2); ctx.fill();
                        // Polished Swan-neck Gold Faucet
                        ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 1.4;
                        ctx.beginPath();
                        ctx.moveTo(sinkX, p.y + 5);
                        ctx.lineTo(sinkX, sinkY - 2);
                        ctx.stroke();
                        ctx.fillStyle = '#fbbf24';
                        ctx.beginPath(); ctx.arc(sinkX, p.y + 4.5, 1.2, 0, Math.PI * 2); ctx.fill();

                        // Luxury Pure White & Gold Toiletries on sides
                        // 1. Pure White Ceramic Hand Soap Pump (Left side)
                        ctx.fillStyle = '#ffffff';
                        ctx.fillRect(p.x + 3, p.y + p.h/2 - 2, 4, 6);
                        ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 0.5;
                        ctx.strokeRect(p.x + 3, p.y + p.h/2 - 2, 4, 6);
                        ctx.fillStyle = '#fbbf24'; // Gold dispenser head
                        ctx.fillRect(p.x + 3.5, p.y + p.h/2 - 4, 2.5, 2);

                        // 2. Rolled Plush White Hand Towels with Gold Ribbon (Right side)
                        ctx.fillStyle = '#ffffff';
                        ctx.fillRect(p.x + p.w - 8, p.y + p.h/2 - 3, 5, 6);
                        ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 0.5;
                        ctx.strokeRect(p.x + p.w - 8, p.y + p.h/2 - 3, 5, 6);
                        ctx.fillStyle = '#d97706'; // Gold ribbon tie around towels
                        ctx.fillRect(p.x + p.w - 8, p.y + p.h/2 - 0.5, 5, 1);

                    } else {
                        // General Carriage Standard Toilet Vanity (一般车厢洗手池保持不变)
                        ctx.fillStyle = '#f1f5f9'; // Clean white Carrara marble
                        ctx.fillRect(p.x, p.y, p.w, p.h);
                        ctx.strokeStyle = '#94a3b8';
                        ctx.lineWidth = 1.5;
                        ctx.strokeRect(p.x, p.y, p.w, p.h);

                        // Luxury gold back splash / mirror line at the top
                        ctx.fillStyle = '#fbbf24'; // Golden brass border
                        ctx.fillRect(p.x, p.y, p.w, 2);

                        // 2 circular porcelain sink bowls
                        ctx.fillStyle = '#ffffff';
                        ctx.strokeStyle = '#cbd5e1';
                        ctx.lineWidth = 1;
                        const sinkCount = Math.max(1, Math.floor(p.w / 30));
                        const sinkStep = p.w / (sinkCount + 1);
                        for (let i = 1; i <= sinkCount; i++) {
                            const sinkX = p.x + i * sinkStep;
                            const sinkY = p.y + p.h/2;
                            // Outer bowl
                            ctx.beginPath(); ctx.arc(sinkX, sinkY, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
                            // Water center (cyan)
                            ctx.fillStyle = '#e0f2fe';
                            ctx.beginPath(); ctx.arc(sinkX, sinkY, 2.5, 0, Math.PI * 2); ctx.fill();
                            // Chrome faucet (golden or silver line)
                            ctx.strokeStyle = '#d97706'; // brass faucet
                            ctx.lineWidth = 1.2;
                            ctx.beginPath();
                            ctx.moveTo(sinkX, sinkY - 6);
                            ctx.lineTo(sinkX, sinkY - 2);
                            ctx.stroke();
                        }

                        // Highly visible, beautiful luxury toiletries on the sides
                        // 1. Hand Soap Lotion Pump (Left side of vanity counter)
                        ctx.fillStyle = '#10b981'; // Emerald green glass base
                        ctx.fillRect(p.x + 4, p.y + p.h/2 - 3, 5, 8);
                        ctx.strokeStyle = '#047857';
                        ctx.strokeRect(p.x + 4, p.y + p.h/2 - 3, 5, 8);
                        ctx.fillStyle = '#fbbf24'; // Golden brass pump head
                        ctx.fillRect(p.x + 5, p.y + p.h/2 - 6, 3, 3);
                        ctx.fillRect(p.x + 3, p.y + p.h/2 - 6, 3, 1.5); // nozzle pointing left

                        // 2. French Perfume Atomizer (Right side of vanity counter)
                        ctx.fillStyle = '#ec4899'; // Ruby pink glass bottle
                        ctx.beginPath(); ctx.ellipse(p.x + p.w - 7, p.y + p.h/2 + 1, 3.5, 4.5, 0, 0, Math.PI * 2); ctx.fill();
                        ctx.strokeStyle = '#be185d';
                        ctx.beginPath(); ctx.ellipse(p.x + p.w - 7, p.y + p.h/2 + 1, 3.5, 4.5, 0, 0, Math.PI * 2); ctx.stroke();
                        ctx.fillStyle = '#fbbf24'; // Gold cap
                        ctx.fillRect(p.x + p.w - 8.5, p.y + p.h/2 - 5, 3, 2.5);

                        // 3. Toothbrush Cup with red and blue toothbrushes (Next to the soap lotion pump)
                        ctx.fillStyle = '#ffffff'; // White porcelain cup
                        ctx.fillRect(p.x + 12, p.y + p.h/2 - 1, 5, 7);
                        ctx.strokeStyle = '#cbd5e1';
                        ctx.strokeRect(p.x + 12, p.y + p.h/2 - 1, 5, 7);
                        // Toothbrushes angled out
                        ctx.strokeStyle = '#ef4444'; // Red toothbrush
                        ctx.lineWidth = 1.2;
                        ctx.beginPath(); ctx.moveTo(p.x + 13, p.y + p.h/2 + 2); ctx.lineTo(p.x + 10, p.y + p.h/2 - 5); ctx.stroke();
                        ctx.strokeStyle = '#3b82f6'; // Blue toothbrush
                        ctx.beginPath(); ctx.moveTo(p.x + 15, p.y + p.h/2 + 2); ctx.lineTo(p.x + 18, p.y + p.h/2 - 5); ctx.stroke();
                    }

                } else {
                    // Leisure Coffee / Pantry / Lounge Table (NO computers, keyboards or monitors!)
                    ctx.fillStyle = '#7c2d12'; // Rich warm mahogany wood
                    ctx.fillRect(p.x, p.y, p.w, p.h);
                    ctx.strokeStyle = '#a16207'; // Polished wooden border
                    ctx.lineWidth = 1.5;
                    ctx.strokeRect(p.x, p.y, p.w, p.h);

                    // Glass top / decorative center runner
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
                    ctx.fillRect(p.x + 3, p.y + 3, p.w - 6, p.h - 6);

                    // Leisure Items: Coffee Mugs, Snacks/Pastries on a plate, Books/Magazines, Teapot
                    // 1. Coffee / Tea Mug
                    const mugX = p.x + 8;
                    const mugY = p.y + p.h / 2;
                    ctx.fillStyle = '#ffffff'; // Porcelain white mug
                    ctx.beginPath();
                    ctx.arc(mugX, mugY, 3, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.fillStyle = '#451a03'; // Coffee brown liquid center
                    ctx.beginPath();
                    ctx.arc(mugX, mugY, 1.8, 0, Math.PI * 2);
                    ctx.fill();

                    // 2. Snack Plate with pastries/doughnuts/cookies
                    const plateX = p.x + p.w / 2;
                    const plateY = p.y + p.h / 2;
                    ctx.fillStyle = '#f8fafc'; // White ceramic plate
                    ctx.beginPath();
                    ctx.arc(plateX, plateY, 4.5, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.strokeStyle = '#cbd5e1';
                    ctx.lineWidth = 0.8;
                    ctx.stroke();

                    // Croissant / cookies on plate
                    ctx.fillStyle = '#f59e0b'; // Golden pastry
                    ctx.beginPath();
                    ctx.arc(plateX - 1.5, plateY - 1, 1.8, 0, Math.PI * 2);
                    ctx.arc(plateX + 1.5, plateY + 1, 1.8, 0, Math.PI * 2);
                    ctx.fill();

                    // 3. Books & Magazines stacked
                    if (p.w > 40) {
                        const bookX = p.x + p.w - 14;
                        const bookY = p.y + 3;
                        ctx.fillStyle = '#0284c7'; // Blue book
                        ctx.fillRect(bookX, bookY, 10, 6);
                        ctx.fillStyle = '#ef4444'; // Red magazine on top
                        ctx.fillRect(bookX + 2, bookY + 1.5, 8, 4.5);
                    }

                    // 4. Teapot / Glass carafe if larger table
                    if (p.w > 60) {
                        const potX = p.x + 22;
                        const potY = p.y + p.h / 2;
                        ctx.fillStyle = '#38bdf8'; // Glass tea kettle
                        ctx.beginPath();
                        ctx.arc(potX, potY, 3.5, 0, Math.PI * 2);
                        ctx.fill();
                    }
                }

            } else if (isConference) {
                // Conference Table: Draw modern central frosted glass strip and wooden inlay
                ctx.fillStyle = '#7c2d12';
                ctx.fillRect(p.x, p.y, p.w, p.h);
                ctx.strokeStyle = '#9a3412';
                ctx.lineWidth = 1.5;
                ctx.strokeRect(p.x, p.y, p.w, p.h);

                ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
                ctx.fillRect(p.x + 8, p.y + p.h / 2 - 2, p.w - 16, 4);
                
                // Draw multiple paper/documentation folders around the table for meetings
                ctx.fillStyle = '#f8fafc'; // White docs
                for (let dx = p.x + 15; dx < p.x + p.w - 15; dx += 30) {
                    ctx.fillRect(dx, p.y + 3, 8, 6);
                    ctx.fillRect(dx + 10, p.y + p.h - 9, 8, 6);
                }

            } else {
                // Standard Office Workspace Desk / Staff Desk / Teller Counter
                ctx.fillStyle = '#475569'; // Office steel grey
                ctx.fillRect(p.x, p.y, p.w, p.h);
                ctx.strokeStyle = '#64748b';
                ctx.lineWidth = 1.5;
                ctx.strokeRect(p.x, p.y, p.w, p.h);

                // 1. Dual computer screens with glowing cyan display
                const screenW = Math.min(22, p.w * 0.4);
                const screenX = p.x + p.w / 2 - screenW / 2;
                const screenY = p.y + 4;
                
                ctx.fillStyle = '#0f172a'; // Monitor bezel
                ctx.fillRect(screenX, screenY, screenW, 4);
                ctx.fillStyle = '#06b6d4'; // Cyan display screen glow
                ctx.fillRect(screenX + 2, screenY + 1, screenW - 4, 2);

                // 2. Keyboard
                ctx.fillStyle = '#1e293b';
                ctx.fillRect(screenX + 2, screenY + 6, screenW - 4, 3);
                
                // 3. Papers / folders on the side
                ctx.fillStyle = '#e2e8f0'; // Folder sheets
                ctx.fillRect(p.x + 4, p.y + p.h - 10, 8, 6);
                ctx.fillStyle = '#3b82f6'; // Blue folder spine
                ctx.fillRect(p.x + 4, p.y + p.h - 12, 8, 2);

                // 4. Coffee cup
                ctx.fillStyle = '#f43f5e'; // Red mug
                ctx.beginPath();
                ctx.arc(p.x + p.w - 8, p.y + p.h - 8, 2.5, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#78350f';
                ctx.beginPath();
                ctx.arc(p.x + p.w - 8, p.y + p.h - 8, 1.5, 0, Math.PI * 2);
                ctx.fill();
            }

            drawPropTagLabel(p);

        } else if (p.type === 'sunbed' || lbl.includes('SUNBED') || lbl.includes('LOUNGER') || lbl.includes('CHAISE')) {
            // High-fidelity luxury sunbed/sunlounger
            // 1. Shadow (Draw simple rect shadow)
            ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            // If an angle or custom rotation is provided, we can rotate centered at the prop
            if (p.angle !== undefined) {
                ctx.translate(p.x + p.w / 2, p.y + p.h / 2);
                ctx.rotate(p.angle);
                const cx = -p.w / 2;
                const cy = -p.h / 2;

                // 2. Teak Wood Base / Frame
                ctx.fillStyle = '#b45309'; // Warm teak wood color
                ctx.fillRect(cx, cy, p.w, p.h);
                ctx.strokeStyle = '#78350f';
                ctx.lineWidth = 1;
                ctx.strokeRect(cx, cy, p.w, p.h);

                // Wood slats lines
                ctx.strokeStyle = 'rgba(120, 53, 15, 0.4)';
                for (let sl = cx + 4; sl < cx + p.w - 4; sl += 6) {
                    ctx.beginPath(); ctx.moveTo(sl, cy); ctx.lineTo(sl, cy + p.h); ctx.stroke();
                }

                // 3. Crisp white/cyan luxury cushion on top
                ctx.fillStyle = p.color || '#bae6fd'; // Light blue / Cyan cushion
                ctx.fillRect(cx + 3, cy + 2, p.w - 6, p.h - 4);
                ctx.strokeStyle = '#38bdf8';
                ctx.lineWidth = 0.8;
                ctx.strokeRect(cx + 3, cy + 2, p.w - 6, p.h - 4);

                // Cushion ribbing (stitching lines across)
                ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
                for (let rx = cx + 8; rx < cx + p.w - 8; rx += 4) {
                    ctx.beginPath(); ctx.moveTo(rx, cy + 2); ctx.lineTo(rx, cy + p.h - 2); ctx.stroke();
                }

                // 4. Headrest / Pillow (at left end or right end based on facing/default)
                ctx.fillStyle = '#f8fafc'; // White fluffy pillow
                ctx.fillRect(cx + 4, cy + 4, 8, p.h - 8);
                ctx.strokeStyle = '#e2e8f0';
                ctx.strokeRect(cx + 4, cy + 4, 8, p.h - 8);

                // 5. Tiny side glass of cocktail with orange slice!
                ctx.fillStyle = '#f59e0b'; // Orange juice
                ctx.beginPath();
                ctx.arc(cx + p.w - 8, cy + p.h / 2, 2.5, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = '#ffffff'; // Glass rim
                ctx.stroke();
                ctx.strokeStyle = '#ef4444'; // Red straw
                ctx.beginPath();
                ctx.moveTo(cx + p.w - 8, cy + p.h / 2);
                ctx.lineTo(cx + p.w - 11, cy + p.h / 2 - 3);
                ctx.stroke();

            } else {
                // Axis-aligned draw
                // 2. Teak Wood Base / Frame
                ctx.fillStyle = '#b45309'; // Warm teak wood color
                ctx.fillRect(p.x, p.y, p.w, p.h);
                ctx.strokeStyle = '#78350f';
                ctx.lineWidth = 1;
                ctx.strokeRect(p.x, p.y, p.w, p.h);

                // Wood slats lines
                ctx.strokeStyle = 'rgba(120, 53, 15, 0.4)';
                if (p.w > p.h) {
                    for (let sl = p.x + 4; sl < p.x + p.w - 4; sl += 6) {
                        ctx.beginPath(); ctx.moveTo(sl, p.y); ctx.lineTo(sl, p.y + p.h); ctx.stroke();
                    }
                } else {
                    for (let sl = p.y + 4; sl < p.y + p.h - 4; sl += 6) {
                        ctx.beginPath(); ctx.moveTo(p.x, sl); ctx.lineTo(p.x + p.w, sl); ctx.stroke();
                    }
                }

                // 3. Crisp white/cyan luxury cushion on top
                ctx.fillStyle = p.color || '#bae6fd'; // Light blue / Cyan cushion
                ctx.fillRect(p.x + 3, p.y + 2, p.w - 6, p.h - 4);
                ctx.strokeStyle = '#38bdf8';
                ctx.lineWidth = 0.8;
                ctx.strokeRect(p.x + 3, p.y + 2, p.w - 6, p.h - 4);

                // Cushion ribbing (stitching lines across)
                ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
                if (p.w > p.h) {
                    for (let rx = p.x + 8; rx < p.x + p.w - 8; rx += 4) {
                        ctx.beginPath(); ctx.moveTo(rx, p.y + 2); ctx.lineTo(rx, p.y + p.h - 2); ctx.stroke();
                    }
                } else {
                    for (let ry = p.y + 8; ry < p.y + p.h - 8; ry += 4) {
                        ctx.beginPath(); ctx.moveTo(p.x + 2, ry); ctx.lineTo(p.x + p.w - 2, ry); ctx.stroke();
                    }
                }

                // 4. Headrest / Pillow
                ctx.fillStyle = '#f8fafc'; // White fluffy pillow
                if (p.facing === 'right') {
                    ctx.fillRect(p.x + p.w - 12, p.y + 4, 8, p.h - 8);
                    ctx.strokeStyle = '#e2e8f0';
                    ctx.strokeRect(p.x + p.w - 12, p.y + 4, 8, p.h - 8);
                } else {
                    ctx.fillRect(p.x + 4, p.y + 4, 8, p.h - 8);
                    ctx.strokeStyle = '#e2e8f0';
                    ctx.strokeRect(p.x + 4, p.y + 4, 8, p.h - 8);
                }

                // 5. Tiny side glass of cocktail with orange slice!
                ctx.fillStyle = '#f59e0b'; // Orange juice
                const glX = p.facing === 'right' ? p.x + 8 : p.x + p.w - 8;
                ctx.beginPath();
                ctx.arc(glX, p.y + p.h / 2, 2.5, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = '#ffffff'; // Glass rim
                ctx.stroke();
                ctx.strokeStyle = '#ef4444'; // Red straw
                ctx.beginPath();
                ctx.moveTo(glX, p.y + p.h / 2);
                ctx.lineTo(glX - 3, p.y + p.h / 2 - 3);
                ctx.stroke();
            }

            drawPropTagLabel(p);

        } else if (p.type === 'helicopter' || lbl.includes('HELICOPTER')) {
            // High-fidelity executive/military tactical helicopter (top-down view)
            ctx.save();
            ctx.translate(p.x + p.w / 2, p.y + p.h / 2);
            if (p.angle !== undefined) {
                ctx.rotate(p.angle);
            }

            // Dimensions relative to center
            const bodyLength = p.w * 0.45; // core cabin body length
            const bodyWidth = p.h * 0.22;  // core cabin body width (made sleeker/skinnier as requested)

            // 1. Landing Skids (underneath, drawn first)
            ctx.strokeStyle = '#475569'; // Steel dark grey
            ctx.lineWidth = 3;
            // Left Skid
            ctx.beginPath();
            ctx.moveTo(-bodyLength * 0.7, -bodyWidth * 0.75);
            ctx.lineTo(bodyLength * 0.7, -bodyWidth * 0.75);
            ctx.stroke();
            // Right Skid
            ctx.beginPath();
            ctx.moveTo(-bodyLength * 0.7, bodyWidth * 0.75);
            ctx.lineTo(bodyLength * 0.7, bodyWidth * 0.75);
            ctx.stroke();

            // Skid Struts (connectors to body)
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(-bodyLength * 0.3, -bodyWidth * 0.75); ctx.lineTo(-bodyLength * 0.3, -bodyWidth * 0.5);
            ctx.moveTo(bodyLength * 0.3, -bodyWidth * 0.75); ctx.lineTo(bodyLength * 0.3, -bodyWidth * 0.5);
            ctx.moveTo(-bodyLength * 0.3, bodyWidth * 0.75); ctx.lineTo(-bodyLength * 0.3, bodyWidth * 0.5);
            ctx.moveTo(bodyLength * 0.3, bodyWidth * 0.75); ctx.lineTo(bodyLength * 0.3, bodyWidth * 0.5);
            ctx.stroke();

            // 2. Tail Boom
            ctx.fillStyle = '#1e293b'; // Slate charcoal grey
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(-bodyLength * 0.4, -bodyWidth * 0.25);
            ctx.lineTo(-p.w * 0.65, -bodyWidth * 0.08);
            ctx.lineTo(-p.w * 0.65, bodyWidth * 0.08);
            ctx.lineTo(-bodyLength * 0.4, bodyWidth * 0.25);
            ctx.closePath();
            ctx.fill(); ctx.stroke();

            // Tail Fin & Rotor
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(-p.w * 0.72, -bodyWidth * 0.35, 8, bodyWidth * 0.7);
            ctx.strokeRect(-p.w * 0.72, -bodyWidth * 0.35, 8, bodyWidth * 0.7);

            // Tail Rotor Blades
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
            ctx.lineWidth = 1.2;
            const tailRotorTime = (Date.now() / 60) % (Math.PI * 2);
            ctx.save();
            ctx.translate(-p.w * 0.68, -bodyWidth * 0.3);
            ctx.rotate(tailRotorTime);
            ctx.beginPath();
            ctx.moveTo(-12, 0); ctx.lineTo(12, 0);
            ctx.moveTo(0, -12); ctx.lineTo(0, 12);
            ctx.stroke();
            ctx.restore();

            // Tail warning decals (diagonal yellow/black stripes)
            ctx.fillStyle = '#fbbf24'; // Yellow
            ctx.fillRect(-p.w * 0.55, -bodyWidth * 0.08, 12, bodyWidth * 0.16);
            ctx.fillStyle = '#0f172a'; // Black stripes
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(-p.w * 0.55, -bodyWidth * 0.08); ctx.lineTo(-p.w * 0.51, bodyWidth * 0.08);
            ctx.moveTo(-p.w * 0.51, -bodyWidth * 0.08); ctx.lineTo(-p.w * 0.47, bodyWidth * 0.08);
            ctx.stroke();

            // 3. Main Fuselage Cabin
            const cabinGrad = ctx.createLinearGradient(-bodyLength, 0, bodyLength, 0);
            cabinGrad.addColorStop(0, '#0f172a');
            cabinGrad.addColorStop(0.4, '#1e293b');
            cabinGrad.addColorStop(1, '#334155');
            ctx.fillStyle = cabinGrad;
            ctx.beginPath();
            ctx.ellipse(0, 0, bodyLength, bodyWidth, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#475569';
            ctx.lineWidth = 1.8;
            ctx.stroke();

            // 4. Cockpit Windshield
            ctx.fillStyle = '#0891b2'; // Rich glossy cyan
            ctx.beginPath();
            ctx.arc(bodyLength * 0.4, 0, bodyWidth * 0.72, -Math.PI * 0.4, Math.PI * 0.4);
            ctx.lineTo(bodyLength, 0);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#06b6d4';
            ctx.lineWidth = 1.2;
            ctx.stroke();

            // Cockpit sheen reflection
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(bodyLength * 0.5, -bodyWidth * 0.1, bodyWidth * 0.4, -Math.PI * 0.25, Math.PI * 0.15);
            ctx.stroke();

            // Side passenger windows
            ctx.fillStyle = '#020617';
            ctx.beginPath();
            ctx.roundRect(-bodyLength * 0.3, -bodyWidth * 0.65, bodyLength * 0.5, bodyWidth * 0.18, 2);
            ctx.roundRect(-bodyLength * 0.3, bodyWidth * 0.47, bodyLength * 0.5, bodyWidth * 0.18, 2);
            ctx.fill();

            // 5. Main Rotor Hub & Mast
            ctx.fillStyle = '#0f172a';
            ctx.beginPath();
            ctx.arc(0, 0, 8, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#64748b';
            ctx.lineWidth = 1.5;
            ctx.stroke();

            // Secondary shiny center bolt
            ctx.fillStyle = '#94a3b8';
            ctx.beginPath();
            ctx.arc(0, 0, 3, 0, Math.PI * 2);
            ctx.fill();

            // 6. 4 Massive Main Rotor Blades
            const mainRotorTime = (Date.now() / 250) % (Math.PI * 2);
            ctx.save();
            ctx.rotate(mainRotorTime);
            ctx.strokeStyle = '#334155';
            ctx.lineWidth = 3.5;
            const bladeLen = p.w * 0.72;

            for (let b = 0; b < 4; b++) {
                const angle = (b * Math.PI) / 2;
                ctx.save();
                ctx.rotate(angle);
                ctx.beginPath();
                ctx.moveTo(8, 0);
                ctx.lineTo(bladeLen, 0);
                ctx.stroke();

                ctx.fillStyle = '#ef4444';
                ctx.fillRect(bladeLen - 8, -1.8, 8, 3.6);
                ctx.restore();
            }
            ctx.restore();

            // 7. Tactical flashing anti-collision strobe beacon
            const strobeOn = (Date.now() % 1000 < 150);
            if (strobeOn) {
                ctx.fillStyle = '#ef4444';
                ctx.shadowColor = '#ef4444';
                ctx.shadowBlur = 10;
                ctx.beginPath();
                ctx.arc(-bodyLength * 0.25, 0, 3.5, 0, Math.PI * 2);
                ctx.fill();
                ctx.shadowBlur = 0;
            }

            ctx.restore();
            drawPropTagLabel(p);

        } else if (p.type === 'jetski' || lbl.includes('JETSKI') || lbl.includes('JET SKI')) {
            // High-fidelity racing jet ski (top-down view)
            ctx.save();
            ctx.translate(p.x + p.w / 2, p.y + p.h / 2);
            
            // Set rotation based on facing or angle
            let rot = 0;
            if (p.angle !== undefined) {
                rot = p.angle;
            } else if (p.facing === 'left') {
                rot = Math.PI;
            } else if (p.facing === 'up') {
                rot = -Math.PI / 2;
            } else if (p.facing === 'down') {
                rot = Math.PI / 2;
            }
            ctx.rotate(rot);

            const hw = p.w / 2;
            const hh = p.h / 2;

            // 1. Water wake & Ripple shadow (since it floats in swimming pool)
            ctx.fillStyle = 'rgba(56, 189, 248, 0.2)';
            ctx.beginPath();
            ctx.arc(-hw * 0.2, 0, hh * 1.5, 0, Math.PI * 2);
            ctx.fill();

            // 2. Hull Shadow
            ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
            ctx.beginPath();
            ctx.moveTo(-hw, -hh * 0.7);
            ctx.quadraticCurveTo(-hw * 0.5, -hh, hw, 0);
            ctx.quadraticCurveTo(-hw * 0.5, hh, -hw, hh * 0.7);
            ctx.closePath();
            ctx.fill();

            // 3. Sleek Jet Ski Hull Base (Aerodynamic design)
            // Royal deep blue & metallic silver color palette
            const hullGrad = ctx.createLinearGradient(-hw, 0, hw, 0);
            hullGrad.addColorStop(0, '#0f172a'); // Dark slate navy back
            hullGrad.addColorStop(0.4, '#1e3a8a'); // Rich deep navy blue
            hullGrad.addColorStop(1, '#1d4ed8'); // Vibrant royal navy blue nose
            
            ctx.fillStyle = hullGrad;
            ctx.strokeStyle = '#e2e8f0'; // Bright metallic silver outline
            ctx.lineWidth = 1.5;
            
            ctx.beginPath();
            ctx.moveTo(-hw, -hh * 0.75);
            ctx.quadraticCurveTo(-hw * 0.5, -hh * 0.95, hw, 0); // Upper curved nose
            ctx.quadraticCurveTo(-hw * 0.5, hh * 0.95, -hw, hh * 0.75); // Lower curved nose
            ctx.lineTo(-hw * 0.95, hh * 0.3);
            ctx.lineTo(-hw * 0.95, -hh * 0.3);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // 4. Center Seat Saddle (Leathery textured saddle)
            ctx.fillStyle = '#0f172a'; // Black leather
            ctx.strokeStyle = '#94a3b8'; // Metallic silver seam
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.roundRect(-hw * 0.65, -hh * 0.28, hw * 0.75, hh * 0.56, 4);
            ctx.fill();
            ctx.stroke();

            // 5. Handlebars & Steering Column (chrome / black)
            ctx.strokeStyle = '#94a3b8'; // Silver steel bracket
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(hw * 0.25, 0); // Stem
            ctx.stroke();

            // Handlebar bar
            ctx.strokeStyle = '#0f172a'; // Handlebars
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(hw * 0.25, -hh * 0.65);
            ctx.lineTo(hw * 0.25, hh * 0.65);
            ctx.stroke();

            // Handlebar rubber grips
            ctx.fillStyle = '#cbd5e1'; // Silver grips
            ctx.fillRect(hw * 0.25 - 1.5, -hh * 0.65, 3, 4);
            ctx.fillRect(hw * 0.25 - 1.5, hh * 0.65 - 4, 3, 4);

            // 6. Windshield / Control Console (Glass reflection)
            ctx.fillStyle = '#0f172a'; // Deep console body
            ctx.beginPath();
            ctx.moveTo(hw * 0.2, -hh * 0.4);
            ctx.lineTo(hw * 0.45, -hh * 0.25);
            ctx.lineTo(hw * 0.45, hh * 0.25);
            ctx.lineTo(hw * 0.2, hh * 0.4);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = '#38bdf8'; // Glowing ice blue HUD / windshield screen
            ctx.beginPath();
            ctx.moveTo(hw * 0.32, -hh * 0.25);
            ctx.lineTo(hw * 0.48, -hh * 0.15);
            ctx.lineTo(hw * 0.48, hh * 0.15);
            ctx.lineTo(hw * 0.32, hh * 0.25);
            ctx.closePath();
            ctx.fill();

            // 7. Footwells (Traction pads)
            ctx.fillStyle = '#020617'; // Grip tape black
            ctx.fillRect(-hw * 0.55, -hh * 0.62, hw * 0.5, hh * 0.22);
            ctx.fillRect(-hw * 0.55, hh * 0.4, hw * 0.5, hh * 0.22);

            // 8. Jet Nozzle at the back
            ctx.fillStyle = '#475569'; // Silver metallic nozzle
            ctx.fillRect(-hw - 6, -hh * 0.2, 6, hh * 0.4);
            ctx.strokeStyle = '#94a3b8';
            ctx.strokeRect(-hw - 6, -hh * 0.2, 6, hh * 0.4);

            // 9. Sponsor/Racing decals on the side hull (Metallic silver stripes)
            ctx.fillStyle = '#f8fafc'; // Silver/white metallic stripes
            ctx.beginPath();
            ctx.moveTo(hw * 0.1, -hh * 0.82);
            ctx.lineTo(hw * 0.5, -hh * 0.55);
            ctx.lineTo(hw * 0.3, -hh * 0.5);
            ctx.closePath();
            ctx.fill();

            ctx.beginPath();
            ctx.moveTo(hw * 0.1, hh * 0.82);
            ctx.lineTo(hw * 0.5, hh * 0.55);
            ctx.lineTo(hw * 0.3, hh * 0.5);
            ctx.closePath();
            ctx.fill();

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isTrainLevel && (p.type === 'train_seat' || lbl.includes('TRAIN SEAT') || lbl.includes('航空座椅') || lbl.includes('PASSENGER SEAT'))) {
            // High-fidelity Train Passenger Airline Seat Pair
            ctx.save();
            // Drop shadow
            ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
            ctx.fillRect(p.x + 2, p.y + 2, p.w, p.h);

            const isFacingRight = p.facing === 'right' || (!p.facing && p.w >= p.h);
            const isFacingLeft = p.facing === 'left';
            const isFacingDown = p.facing === 'down';

            // Base frame / seat cushion
            const seatGrad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
            seatGrad.addColorStop(0, '#334155');
            seatGrad.addColorStop(1, '#1e293b');
            ctx.fillStyle = seatGrad;
            ctx.beginPath();
            ctx.roundRect(p.x, p.y, p.w, p.h, 3);
            ctx.fill();
            ctx.strokeStyle = '#64748b';
            ctx.lineWidth = 1.0;
            ctx.stroke();

            if (isFacingRight || isFacingLeft) {
                // Horizontal orientation: 2 seats stacked along height (Y-axis)
                const halfH = p.h / 2;
                for (let s = 0; s < 2; s++) {
                    const sy = p.y + s * halfH;
                    ctx.fillStyle = '#1e3a8a';
                    ctx.beginPath();
                    ctx.roundRect(
                        isFacingRight ? p.x + 7 : p.x + 2,
                        sy + 2,
                        p.w - 9,
                        halfH - 4,
                        2
                    );
                    ctx.fill();
                    ctx.strokeStyle = '#3b82f6';
                    ctx.lineWidth = 0.6;
                    ctx.stroke();

                    // Headrest / Backrest (white cover #f8fafc)
                    if (isFacingRight) {
                        // Facing right: Backrest and white headrest cloth on the LEFT (x: p.x + 1..5)
                        ctx.fillStyle = '#0f172a';
                        ctx.fillRect(p.x + 1, sy + 1, 5, halfH - 2);
                        ctx.fillStyle = '#f8fafc';
                        ctx.fillRect(p.x + 2, sy + 2, 4, halfH - 4);
                    } else {
                        // Facing left: Backrest and white headrest cloth on the RIGHT
                        ctx.fillStyle = '#0f172a';
                        ctx.fillRect(p.x + p.w - 6, sy + 1, 5, halfH - 2);
                        ctx.fillStyle = '#f8fafc';
                        ctx.fillRect(p.x + p.w - 6, sy + 2, 4, halfH - 4);
                    }

                    // Safety buckle
                    ctx.fillStyle = '#f59e0b';
                    ctx.fillRect(p.x + p.w * 0.5 - 1.5, sy + halfH / 2 - 1.5, 3, 3);
                }

                // Armrests (Top, Middle, Bottom)
                ctx.fillStyle = '#0f172a';
                ctx.fillRect(p.x + 4, p.y, p.w - 6, 2.5);
                ctx.fillRect(p.x + 4, p.y + halfH - 1.25, p.w - 6, 2.5);
                ctx.fillRect(p.x + 4, p.y + p.h - 2.5, p.w - 6, 2.5);
            } else {
                // Two individual seats divide (vertical orientation)
                const halfW = p.w / 2;
                for (let s = 0; s < 2; s++) {
                    const sx = p.x + s * halfW;
                    ctx.fillStyle = '#1e3a8a';
                    ctx.beginPath();
                    ctx.roundRect(sx + 2, p.y + 2, halfW - 4, p.h - 4, 2);
                    ctx.fill();
                    ctx.strokeStyle = '#3b82f6';
                    ctx.lineWidth = 0.6;
                    ctx.stroke();

                    ctx.fillStyle = '#f8fafc';
                    if (isFacingDown) {
                        ctx.fillRect(sx + 3, p.y + 1, halfW - 6, 4);
                    } else {
                        ctx.fillRect(sx + 3, p.y + p.h - 5, halfW - 6, 4);
                    }

                    ctx.fillStyle = '#f59e0b';
                    ctx.fillRect(sx + halfW / 2 - 1.5, p.y + p.h / 2 - 1.5, 3, 3);
                }

                ctx.fillStyle = '#0f172a';
                ctx.fillRect(p.x, p.y + 2, 2.5, p.h - 4);
                ctx.fillRect(p.x + halfW - 1.25, p.y + 2, 2.5, p.h - 4);
                ctx.fillRect(p.x + p.w - 2.5, p.y + 2, 2.5, p.h - 4);
            }

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isTrainLevel && (p.type === 'water_dispenser' || lbl.includes('WATER DISPENSER') || lbl.includes('WATER') || lbl.includes('饮水机'))) {
            // Cabin Water Cooler & Hot Dispenser (车厢立式饮水机)
            ctx.save();
            ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
            ctx.fillRect(p.x + 2, p.y + 2, p.w, p.h);

            // Brushed Metallic Base Body Cabinet
            ctx.fillStyle = '#e2e8f0';
            ctx.beginPath();
            ctx.roundRect(p.x, p.y, p.w, p.h, 3);
            ctx.fill();
            ctx.strokeStyle = '#94a3b8';
            ctx.lineWidth = 1.2;
            ctx.stroke();

            // Translucent Blue Water Jug / Reservoir in middle
            const bottleRadius = Math.min(p.w, p.h) * 0.32;
            const cx = p.x + p.w / 2;
            const cy = p.y + p.h * 0.42;

            const waterGrad = ctx.createRadialGradient(cx, cy, 1, cx, cy, bottleRadius);
            waterGrad.addColorStop(0, '#7dd3fc');
            waterGrad.addColorStop(0.7, '#0284c7');
            waterGrad.addColorStop(1, '#0369a1');

            ctx.fillStyle = waterGrad;
            ctx.beginPath();
            ctx.arc(cx, cy, bottleRadius, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 0.8;
            ctx.stroke();

            // Inverted water bottle cap detail / water lines inside
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.arc(cx, cy, bottleRadius * 0.5, 0, Math.PI);
            ctx.stroke();

            // Hot & Cold Taps & Drip Tray Area
            const trayY = p.y + p.h - 6;
            ctx.fillStyle = '#334155'; // Dark drip tray
            ctx.fillRect(p.x + 3, trayY, p.w - 6, 4);

            // Hot Water Tap (Red) & Cold Water Tap (Blue)
            ctx.fillStyle = '#ef4444'; // Hot tap
            ctx.fillRect(cx - 4, trayY - 3, 2.5, 2.5);
            ctx.fillStyle = '#38bdf8'; // Cold tap
            ctx.fillRect(cx + 1.5, trayY - 3, 2.5, 2.5);

            // Green Power LED
            ctx.fillStyle = '#22c55e';
            ctx.fillRect(p.x + 3, p.y + 3, 2, 2);

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isTrainLevel && (p.type === 'luggage_stack' || lbl.includes('LUGGAGE') || lbl.includes('BAGGAGE') || lbl.includes('行李'))) {
            // High-Speed Train Tiered Luggage Rack & Suitcases (客舱多层行李架与拉杆箱)
            ctx.save();
            ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            // Metal Frame Base Structure
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#64748b';
            ctx.lineWidth = 1.2;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // Multiple Stored Luggage Suitcases & Travel Bags
            // Suitcase 1: Red Hard-shell Spinner (Left)
            ctx.fillStyle = '#991b1b'; // Crimson Red
            ctx.beginPath();
            ctx.roundRect(p.x + 3, p.y + 3, p.w * 0.42, p.h - 6, 3);
            ctx.fill();
            ctx.strokeStyle = '#f87171';
            ctx.lineWidth = 0.8;
            ctx.stroke();

            // Corner protectors & Handle for Suitcase 1
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(p.x + 2, p.y + p.h / 2 - 3, 2, 6); // Handle
            ctx.fillStyle = '#cbd5e1'; // Silver corner caps
            ctx.fillRect(p.x + 4, p.y + 4, 3, 3);
            ctx.fillRect(p.x + 4, p.y + p.h - 7, 3, 3);

            // Suitcase 2: Navy Tactical Duffel / Leather Bag (Right)
            ctx.fillStyle = '#1e3a8a'; // Deep Navy
            ctx.beginPath();
            ctx.roundRect(p.x + p.w * 0.48, p.y + 3, p.w * 0.48, p.h - 6, 4);
            ctx.fill();
            ctx.strokeStyle = '#60a5fa';
            ctx.lineWidth = 0.8;
            ctx.stroke();

            // Leather straps across duffel
            ctx.strokeStyle = '#b45309'; // Tan leather straps
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(p.x + p.w * 0.62, p.y + 3);
            ctx.lineTo(p.x + p.w * 0.62, p.y + p.h - 3);
            ctx.moveTo(p.x + p.w * 0.82, p.y + 3);
            ctx.lineTo(p.x + p.w * 0.82, p.y + p.h - 3);
            ctx.stroke();

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isTrainLevel && (p.type === 'train_cart' || lbl.includes('TRAIN CART') || lbl.includes('TROLLEY') || lbl.includes('乘务推车'))) {
            // Train Cabin Food & Beverage Service Trolley (乘务员不锈钢送餐推车)
            ctx.save();
            ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
            ctx.fillRect(p.x + 2, p.y + 2, p.w, p.h);

            // Stainless steel body
            ctx.fillStyle = '#cbd5e1';
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#64748b';
            ctx.lineWidth = 1.4;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // Metal end push-handles
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(p.x - 2, p.y + 2, 2, p.h - 4);
            ctx.fillRect(p.x + p.w, p.y + 2, 2, p.h - 4);

            // Drink cans / snack boxes on top tray
            const canColors = ['#ef4444', '#3b82f6', '#10b981', '#f59e0b'];
            for (let i = 0; i < 4; i++) {
                const cx = p.x + 4 + i * ((p.w - 8) / 4);
                ctx.fillStyle = canColors[i % canColors.length];
                ctx.beginPath();
                ctx.arc(cx + 2.5, p.y + p.h / 2, 2.5, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 0.5;
                ctx.stroke();
            }

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isTrainLevel && (p.type === 'leather_lounge' || lbl.includes('LEATHER LOUNGE') || lbl.includes('VIP SOFA') || lbl.includes('真皮沙发'))) {
            // VIP Salon Curved Italian Leather Sofa (VIP商务真皮沙发)
            ctx.save();
            ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            // Deep Espresso Brown Leather
            ctx.fillStyle = '#271006';
            ctx.beginPath();
            ctx.roundRect(p.x, p.y, p.w, p.h, 6);
            ctx.fill();
            ctx.strokeStyle = '#78350f';
            ctx.lineWidth = 1.5;
            ctx.stroke();

            // Padded cushion indentations
            const cushionCount = Math.max(2, Math.floor(p.w / 20));
            const cW = p.w / cushionCount;
            ctx.fillStyle = '#3c1a0c';
            for (let c = 0; c < cushionCount; c++) {
                ctx.beginPath();
                ctx.roundRect(p.x + c * cW + 2, p.y + 4, cW - 4, p.h - 8, 3);
                ctx.fill();
                ctx.strokeStyle = '#d97706';
                ctx.lineWidth = 0.5;
                ctx.stroke();
            }

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isTrainLevel && (p.type === 'safe_box' || lbl.includes('SAFE') || lbl.includes('VAULT BOX') || lbl.includes('保险箱'))) {
            // High-Security Mechanical & Biometric Vault Safe Box (重型机械/电子密码保险箱)
            ctx.save();
            const isFacingUp = p.facing === 'up' || (!p.facing && p.y > 100);

            // 1. Drop shadow
            ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            // 2. Heavy reinforced steel vault body (Dark slate steel)
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#475569';
            ctx.lineWidth = 1.8;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // 4 Metallic Corner Armor Plates with rivets
            const cornerSize = 4;
            ctx.fillStyle = '#64748b';
            ctx.fillRect(p.x, p.y, cornerSize, cornerSize);
            ctx.fillRect(p.x + p.w - cornerSize, p.y, cornerSize, cornerSize);
            ctx.fillRect(p.x, p.y + p.h - cornerSize, cornerSize, cornerSize);
            ctx.fillRect(p.x + p.w - cornerSize, p.y + p.h - cornerSize, cornerSize, cornerSize);

            // Metallic rivet dots
            ctx.fillStyle = '#cbd5e1';
            ctx.fillRect(p.x + 1, p.y + 1, 1.5, 1.5);
            ctx.fillRect(p.x + p.w - 2.5, p.y + 1, 1.5, 1.5);
            ctx.fillRect(p.x + 1, p.y + p.h - 2.5, 1.5, 1.5);
            ctx.fillRect(p.x + p.w - 2.5, p.y + p.h - 2.5, 1.5, 1.5);

            // 3. Steel vault door panel (Recessed face)
            // If isFacingUp: Door front face is at TOP (North)
            // If !isFacingUp: Door front face is at BOTTOM (South)
            const doorY = isFacingUp ? (p.y + 2) : (p.y + 5);
            const doorH = p.h - 7;
            const doorX = p.x + 3;
            const doorW = p.w - 6;

            ctx.fillStyle = '#1e293b'; // Brushed dark steel door
            ctx.fillRect(doorX, doorY, doorW, doorH);
            ctx.strokeStyle = '#334155';
            ctx.lineWidth = 1;
            ctx.strokeRect(doorX, doorY, doorW, doorH);

            // Back wall / mounting hinge side (opposite of door front)
            ctx.fillStyle = '#020617';
            if (isFacingUp) {
                // Hinge / wall mount backing at bottom
                ctx.fillRect(p.x + 1, p.y + p.h - 4, p.w - 2, 3);
            } else {
                // Hinge / wall mount backing at top
                ctx.fillRect(p.x + 1, p.y + 1, p.w - 2, 3);
            }

            // 4. Biometric Keypad & LED Status Panel
            // Positioned near top edge if isFacingUp, or near bottom edge if !isFacingUp
            const controlY = isFacingUp ? (doorY + 3) : (doorY + doorH - 9);

            // Electronic LCD Screen & Status LEDs
            ctx.fillStyle = '#020617'; // LCD dark screen
            ctx.fillRect(p.x + 6, controlY, 12, 5);
            ctx.fillStyle = '#22c55e'; // Green locked/active status light
            ctx.fillRect(p.x + 8, controlY + 1, 4, 3);
            ctx.fillStyle = '#38bdf8'; // Cyan digital code readout
            ctx.fillRect(p.x + 13, controlY + 1.5, 3, 2);

            // 5. Heavy Circular Mechanical Dial & 3-Spoke Turning Wheel Handle
            const dialX = p.x + p.w - 11;
            const dialY = doorY + doorH / 2;
            const dialR = Math.min(doorW, doorH) * 0.28;

            // Brass combination dial ring
            ctx.fillStyle = '#f59e0b';
            ctx.beginPath();
            ctx.arc(dialX, dialY, dialR, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#b45309';
            ctx.lineWidth = 0.8;
            ctx.stroke();

            // Inner brass dial cap
            ctx.fillStyle = '#fef08a';
            ctx.beginPath();
            ctx.arc(dialX, dialY, dialR * 0.45, 0, Math.PI * 2);
            ctx.fill();

            // 3-Spoke Chrome Turn Handle
            ctx.strokeStyle = '#f8fafc';
            ctx.lineWidth = 1.2;
            for (let sp = 0; sp < 3; sp++) {
                const ang = (sp * Math.PI * 2) / 3 + (isFacingUp ? Math.PI : 0);
                ctx.beginPath();
                ctx.moveTo(dialX, dialY);
                ctx.lineTo(dialX + Math.cos(ang) * (dialR + 2.5), dialY + Math.sin(ang) * (dialR + 2.5));
                ctx.stroke();
            }

            // Door Opening Front Lip & Brass Edge facing room
            ctx.fillStyle = '#fbbf24';
            if (isFacingUp) {
                // Door front edge at TOP
                ctx.fillRect(p.x + 2, p.y, p.w - 4, 1.8);
            } else {
                // Door front edge at BOTTOM
                ctx.fillRect(p.x + 2, p.y + p.h - 1.8, p.w - 4, 1.8);
            }

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isTrainLevel && (p.type === 'hologram_table' || lbl.includes('HOLOGRAM') || lbl.includes('全息沙盘') || lbl.includes('RADAR TABLE'))) {
            // 3D Tactical Holographic Projection Sandtable (3D列车运行全息沙盘投影台)
            ctx.save();
            const cx = p.x + p.w / 2;
            const cy = p.y + p.h / 2;
            const r = Math.min(p.w, p.h) / 2;

            // Ambient holographic cyan glow field
            const holoGlow = ctx.createRadialGradient(cx, cy, 5, cx, cy, r * 1.6);
            holoGlow.addColorStop(0, 'rgba(6, 182, 212, 0.45)');
            holoGlow.addColorStop(0.5, 'rgba(6, 182, 212, 0.15)');
            holoGlow.addColorStop(1, 'rgba(6, 182, 212, 0)');
            ctx.fillStyle = holoGlow;
            ctx.beginPath();
            ctx.arc(cx, cy, r * 1.6, 0, Math.PI * 2);
            ctx.fill();

            // Heavy octagonal base platform
            ctx.fillStyle = '#0f172a';
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#06b6d4';
            ctx.lineWidth = 2.0;
            ctx.stroke();

            // Concentric rotating projection rings
            const time = Date.now() / 800;
            ctx.strokeStyle = 'rgba(34, 211, 238, 0.8)';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.arc(cx, cy, r * 0.7, time, time + Math.PI * 1.4);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(cx, cy, r * 0.45, -time * 1.3, -time * 1.3 + Math.PI * 1.2);
            ctx.stroke();

            // Mini 3D Train Hologram Wireframe in center
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(cx - 8, cy - 2.5, 16, 5);
            ctx.strokeStyle = '#22d3ee';
            ctx.strokeRect(cx - 8, cy - 2.5, 16, 5);

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isTrainLevel && (p.type === 'control_bridge' || lbl.includes('CONTROL BRIDGE') || lbl.includes('PILOT CONSOLE') || lbl.includes('主控驾驶台'))) {
            // Master Train Bridge Cockpit Multi-Monitor Console (列车主控驾驶台)
            ctx.save();
            ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            // Ergonomic matte carbon base
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#06b6d4';
            ctx.lineWidth = 1.8;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // 3 Multi-screen tactical avionics displays
            const screenW = (p.w - 16) / 3;
            for (let sc = 0; sc < 3; sc++) {
                const sx = p.x + 4 + sc * (screenW + 4);
                // Bezel
                ctx.fillStyle = '#1e293b';
                ctx.fillRect(sx, p.y + 3, screenW, p.h - 6);
                // High-tech Screen (Radar / Speedometer / Route graph)
                ctx.fillStyle = sc === 1 ? '#0369a1' : '#042f2e';
                ctx.fillRect(sx + 1.5, p.y + 4.5, screenW - 3, p.h - 9);
                ctx.strokeStyle = '#38bdf8';
                ctx.lineWidth = 0.5;
                ctx.strokeRect(sx + 1.5, p.y + 4.5, screenW - 3, p.h - 9);

                // Waveform / gauge line
                ctx.strokeStyle = '#22d3ee';
                ctx.lineWidth = 0.8;
                ctx.beginPath();
                ctx.moveTo(sx + 3, p.y + p.h / 2);
                ctx.lineTo(sx + screenW / 2, p.y + p.h / 2 - 2);
                ctx.lineTo(sx + screenW - 3, p.y + p.h / 2 + 1);
                ctx.stroke();
            }

            // Dual Throttle Handles & Emergency Stop Flap
            ctx.fillStyle = '#ef4444'; // Red emergency brake button
            ctx.beginPath();
            ctx.arc(p.x + p.w - 8, p.y + p.h - 6, 2.5, 0, Math.PI * 2);
            ctx.fill();

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isTrainLevel && (p.type === 'server_rack' || lbl.includes('SERVER RACK') || lbl.includes('COMMS RACK') || lbl.includes('服务器机柜'))) {
            // Data Server & Comms Cabinet with Blinking LEDs (通信服务器机柜)
            ctx.save();
            ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            // Cold-rolled steel rack frame
            ctx.fillStyle = '#090d16';
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#334155';
            ctx.lineWidth = 1.6;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // 1U/2U Blade Server Units stacked
            const units = Math.max(3, Math.floor(p.h / 7));
            const uH = (p.h - 4) / units;
            const now = Date.now();
            for (let u = 0; u < units; u++) {
                const uy = p.y + 2 + u * uH;
                ctx.fillStyle = '#1e293b';
                ctx.fillRect(p.x + 2, uy, p.w - 4, uH - 1);
                ctx.strokeStyle = '#475569';
                ctx.lineWidth = 0.4;
                ctx.strokeRect(p.x + 2, uy, p.w - 4, uH - 1);

                // LED activity lights
                for (let led = 0; led < 4; led++) {
                    const ledX = p.x + 5 + led * 4;
                    const isBlinking = ((now + u * 170 + led * 330) % 600) < 300;
                    ctx.fillStyle = isBlinking ? (led === 0 ? '#ef4444' : '#22c55e') : '#0f172a';
                    ctx.fillRect(ledX, uy + uH / 2 - 1, 1.8, 1.8);
                }
            }

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isTrainLevel && (p.type === 'gun_turret' || p.type === 'turret' || lbl.includes('TURRET') || lbl.includes('炮台'))) {
            // Realistic Heavy Military Cannon Turret with Integrated Circular Rotary Ammo Drum (真实军工重型炮台与圆盘弹药架)
            ctx.save();
            const cx = p.x + p.w / 2;
            const cy = p.y + p.h / 2;
            const outerR = Math.min(p.w, p.h) / 2;
            const ammoR = outerR * 0.88; // Circular Ammo Rack Radius
            const trackR = outerR * 0.68; // Base Turret Ring
            const domeR = outerR * 0.48;  // Inner Dome

            // Drop Shadow
            ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
            ctx.beginPath();
            ctx.arc(cx + 3, cy + 3, outerR, 0, Math.PI * 2);
            ctx.fill();

            // 1. Outermost Heavy Armor Base Plate (Dark Gunmetal Steel)
            ctx.fillStyle = '#18181b';
            ctx.beginPath();
            ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#3f3f46';
            ctx.lineWidth = 1.6;
            ctx.stroke();

            // 2. Circular Rotary Ammo Rack Drum (圆盘形弹药架结构 - 军工暗色合金)
            ctx.fillStyle = '#27272a';
            ctx.beginPath();
            ctx.arc(cx, cy, ammoR, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#52525b';
            ctx.lineWidth = 1.2;
            ctx.stroke();

            // Radially-arranged Real Brass Artillery Shells loaded around the Circular Rack Ring
            const shellCount = 14;
            for (let i = 0; i < shellCount; i++) {
                const sAng = (i * Math.PI * 2) / shellCount;
                const shellDist = (trackR + ammoR) / 2;
                const sx = cx + Math.cos(sAng) * shellDist;
                const sy = cy + Math.sin(sAng) * shellDist;

                ctx.save();
                ctx.translate(sx, sy);
                ctx.rotate(sAng + Math.PI / 2);

                // Brass Casing (Authentic military brass tone)
                ctx.fillStyle = '#b45309';
                ctx.fillRect(-2, -4, 4, 8);
                // Brass Highlight
                ctx.fillStyle = '#d97706';
                ctx.fillRect(-1.5, -4, 1.5, 8);
                // Heavy Armor-Piercing Projectile Head (Olive Drab / Gunmetal with Red Band)
                ctx.fillStyle = '#3f4236';
                ctx.beginPath();
                ctx.moveTo(-2, -4);
                ctx.lineTo(0, -7.5);
                ctx.lineTo(2, -4);
                ctx.closePath();
                ctx.fill();
                // Red HE Ordnance Band
                ctx.fillStyle = '#dc2626';
                ctx.fillRect(-1.8, -5, 3.6, 1.2);

                ctx.restore();
            }

            // 5. Dual Heavy Cannon Barrels & Rotating Mantlet Assembly (支持小幅弧度旋转扫描)
            const isNorth = p.y < 120;
            const baseAngle = p.facing === 'up' ? -Math.PI / 2 : (p.facing === 'down' ? Math.PI / 2 : (isNorth ? -Math.PI / 2 : Math.PI / 2));
            // Oscillation angle: back-and-forth scanning within +/-22 degrees (+/- 0.38 rad)
            const rotSweep = Math.sin(Date.now() / 1400 + (cx * 0.03 + cy * 0.02)) * 0.38;
            const barrelAng = baseAngle + rotSweep;

            // Dual Steel Auto-Feeder Guide Rails (oriented with turret angle)
            const feederAng = barrelAng + Math.PI / 2;
            ctx.strokeStyle = '#71717a';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(cx - Math.cos(feederAng) * domeR, cy - Math.sin(feederAng) * domeR);
            ctx.lineTo(cx - Math.cos(feederAng) * ammoR, cy - Math.sin(feederAng) * ammoR);
            ctx.moveTo(cx + Math.cos(feederAng) * domeR, cy + Math.sin(feederAng) * domeR);
            ctx.lineTo(cx + Math.cos(feederAng) * ammoR, cy + Math.sin(feederAng) * ammoR);
            ctx.stroke();

            // 3. Middle Rotary Race Ring (Bearing Race)
            const ringGrad = ctx.createRadialGradient(cx, cy, domeR, cx, cy, trackR);
            ringGrad.addColorStop(0, '#52525b');
            ringGrad.addColorStop(0.7, '#27272a');
            ringGrad.addColorStop(1, '#18181b');
            ctx.fillStyle = ringGrad;
            ctx.beginPath();
            ctx.arc(cx, cy, trackR, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#a1a1aa'; // Metallic steel track edge
            ctx.lineWidth = 1.2;
            ctx.stroke();

            // Steel Bearing Ball Rivets (rotates slightly with bearing race)
            ctx.fillStyle = '#e4e4e7';
            for (let i = 0; i < 8; i++) {
                const rang = (i * Math.PI) / 4 + rotSweep * 0.5;
                const rx = cx + Math.cos(rang) * (trackR - 3);
                const ry = cy + Math.sin(rang) * (trackR - 3);
                ctx.beginPath();
                ctx.arc(rx, ry, 1.5, 0, Math.PI * 2);
                ctx.fill();
            }

            // 4. Rotating Armored Turret Mantlet & Main Dome (Gunmetal Titanium)
            const domeGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, domeR);
            domeGrad.addColorStop(0, '#52525b');
            domeGrad.addColorStop(0.6, '#27272a');
            domeGrad.addColorStop(1, '#09090b');
            ctx.fillStyle = domeGrad;
            ctx.beginPath();
            ctx.arc(cx, cy, domeR, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#71717a';
            ctx.lineWidth = 1.5;
            ctx.stroke();

            // Angular Mantlet Armor Plate
            ctx.fillStyle = '#3f3f46';
            ctx.beginPath();
            ctx.arc(cx, cy, domeR * 0.75, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#27272a';
            ctx.lineWidth = 1;
            ctx.stroke();

            // Dual Heavy Cannon Barrels & Muzzle Brakes (Rigidly unified rotation)
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(barrelAng);

            const bLen = outerR + 14;
            const perpOff = 5;

            // Outer Gun Tube Barrels (Dark Gunmetal Steel)
            ctx.strokeStyle = '#09090b';
            ctx.lineWidth = 4.8;
            ctx.beginPath();
            ctx.moveTo(0, -perpOff);
            ctx.lineTo(bLen, -perpOff);
            ctx.moveTo(0, perpOff);
            ctx.lineTo(bLen, perpOff);
            ctx.stroke();

            // Inner Metallic Steel Barrel Highlights
            ctx.strokeStyle = '#3f3f46';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(0, -perpOff);
            ctx.lineTo(bLen - 5, -perpOff);
            ctx.moveTo(0, perpOff);
            ctx.lineTo(bLen - 5, perpOff);
            ctx.stroke();

            // Integrated Steel Muzzle Brakes at tips (100% rigid with barrel angle - zero wobble)
            const mbLen = 7.5;
            const mbH = 6;
            
            // Left Barrel Muzzle Brake
            ctx.fillStyle = '#27272a';
            ctx.fillRect(bLen - 3, -perpOff - mbH / 2, mbLen, mbH);
            ctx.strokeStyle = '#a1a1aa';
            ctx.lineWidth = 1.0;
            ctx.strokeRect(bLen - 3, -perpOff - mbH / 2, mbLen, mbH);

            // Right Barrel Muzzle Brake
            ctx.fillStyle = '#27272a';
            ctx.fillRect(bLen - 3, perpOff - mbH / 2, mbLen, mbH);
            ctx.strokeStyle = '#a1a1aa';
            ctx.lineWidth = 1.0;
            ctx.strokeRect(bLen - 3, perpOff - mbH / 2, mbLen, mbH);

            // Muzzle Brake Gas Ventilation Slots
            ctx.fillStyle = '#09090b';
            ctx.fillRect(bLen - 1, -perpOff - mbH / 2 + 1, 1.5, mbH - 2);
            ctx.fillRect(bLen + 2, -perpOff - mbH / 2 + 1, 1.5, mbH - 2);
            ctx.fillRect(bLen - 1, perpOff - mbH / 2 + 1, 1.5, mbH - 2);
            ctx.fillRect(bLen + 2, perpOff - mbH / 2 + 1, 1.5, mbH - 2);

            ctx.restore();

            // 6. Center Targeting Sight Optics Lens & Status LED
            ctx.fillStyle = '#0f172a';
            ctx.beginPath();
            ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#ca8a04'; // Tactical Amber Lens Rim
            ctx.lineWidth = 1.0;
            ctx.stroke();

            ctx.fillStyle = '#22c55e'; // Operational Green Indicator
            ctx.beginPath();
            ctx.arc(cx, cy, 1.8, 0, Math.PI * 2);
            ctx.fill();

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isTrainLevel && (p.type === 'wheel_motor' || p.type === 'bogie_wheel' || lbl.includes('WHEEL') || lbl.includes('MOTOR') || lbl.includes('车轮'))) {
            // Highly Detailed Heavy Train Bogie Wheel Set & Central Electric Traction Motor (精细工业级中置电动机与动态转动车轮组)
            ctx.save();
            const now = performance.now() / 1000;
            const trainSpeed = 520; // 对应列车巡航时速
            const isNorthBogie = (p.y < 100);

            // 阴影底衬
            ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
            ctx.fillRect(p.x + 4, p.y + 4, p.w, p.h);

            // 1. Parallel Steel Rails Underneath (真实钢轨与微光)
            ctx.fillStyle = '#27272a';
            ctx.fillRect(p.x, p.y + 3, p.w, 3.5);
            ctx.fillRect(p.x, p.y + p.h - 6.5, p.w, 3.5);
            ctx.fillStyle = '#a1a1aa'; // Shiny polished steel rail crown
            ctx.fillRect(p.x, p.y + 4, p.w, 1.2);
            ctx.fillRect(p.x, p.y + p.h - 5.2, p.w, 1.2);

            // 钢轨反光滑动流光 (随列车平稳高速巡航优雅掠过)
            const railGleamOffset = (now * 120) % (p.w + 30);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
            ctx.fillRect(p.x + p.w - railGleamOffset, p.y + 4, 10, 1.2);
            ctx.fillRect(p.x + p.w - railGleamOffset, p.y + p.h - 5.2, 10, 1.2);

            // 2. Heavy Cast-Iron Bogie Frame Crossbeams
            ctx.fillStyle = '#18181b';
            ctx.fillRect(p.x + 4, p.y + 6, p.w - 8, p.h - 12);
            ctx.strokeStyle = '#3f3f46';
            ctx.lineWidth = 1.4;
            ctx.strokeRect(p.x + 4, p.y + 6, p.w - 8, p.h - 12);

            // 3. Flanged Steel Train Wheels (Left & Right) - 动力转向架旋转车轮组 (精准匹配车速，消除视觉频闪)
            const w1x = p.x + 16;
            const w2x = p.x + p.w - 16;
            const wy = p.y + p.h / 2;
            const wRadius = Math.min(13, p.h / 2 - 2);
            // 经过人眼刷新率光学优化的角速度 (顺时针平滑转动，与外部向左飞掠的雪景与大地完美吻合)
            const wheelRot = now * 6.8;

            [w1x, w2x].forEach((wx, wIdx) => {
                // Steel Flange Rim
                ctx.fillStyle = '#3f3f46';
                ctx.beginPath();
                ctx.arc(wx, wy, wRadius, 0, Math.PI * 2);
                ctx.fill();

                // Wheel Tread (Polished Metallic Steel)
                const wGrad = ctx.createRadialGradient(wx - 2, wy - 2, 1, wx, wy, wRadius - 2);
                wGrad.addColorStop(0, '#e4e4e7');
                wGrad.addColorStop(0.7, '#a1a1aa');
                wGrad.addColorStop(1, '#52525b');
                ctx.fillStyle = wGrad;
                ctx.beginPath();
                ctx.arc(wx, wy, wRadius - 2.5, 0, Math.PI * 2);
                ctx.fill();

                // Heavy Brake Disc Ring (刹车制动盘底圈)
                ctx.strokeStyle = '#991b1b';
                ctx.lineWidth = 1.4;
                ctx.beginPath();
                ctx.arc(wx, wy, wRadius - 5.5, 0, Math.PI * 2);
                ctx.stroke();

                // 旋转轮盘辐条与散热通风孔 (动态转动核心 - 采用清晰的重型三角对称辐条，杜绝频闪混叠)
                ctx.save();
                ctx.translate(wx, wy);
                // 两只轮子稍有微相位差，更加生动自然
                ctx.rotate(wheelRot + wIdx * 0.95);

                // 3 条重型锻造传动辐条
                ctx.strokeStyle = '#18181b';
                ctx.lineWidth = 2.0;
                for (let a = 0; a < 3; a++) {
                    const ang = ((Math.PI * 2) / 3) * a;
                    ctx.beginPath();
                    ctx.moveTo(Math.cos(ang) * 3.8, Math.sin(ang) * 3.8);
                    ctx.lineTo(Math.cos(ang) * (wRadius - 3.2), Math.sin(ang) * (wRadius - 3.2));
                    ctx.stroke();
                }

                // 3 颗高强度合金固定螺栓 (随轮同步旋转)
                ctx.fillStyle = '#f59e0b';
                for (let a = 0; a < 3; a++) {
                    const ang = ((Math.PI * 2) / 3) * a + Math.PI / 3;
                    const bx = Math.cos(ang) * 6.8;
                    const by = Math.sin(ang) * 6.8;
                    ctx.fillRect(bx - 1, by - 1, 2, 2);
                }

                // 轮面旋转动态金属反光切线 (环形掠影)
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
                ctx.lineWidth = 1.2;
                ctx.beginPath();
                ctx.arc(0, 0, wRadius - 3.8, 0, Math.PI * 0.5);
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(0, 0, wRadius - 3.8, Math.PI, Math.PI * 1.5);
                ctx.stroke();

                ctx.restore();

                // 轴箱中心固定的重型防尘盖与高亮黄铜轴端
                ctx.fillStyle = '#18181b';
                ctx.beginPath();
                ctx.arc(wx, wy, 4.5, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#d97706'; // Heavy brass center bolt cap
                ctx.beginPath();
                ctx.arc(wx, wy, 2, 0, Math.PI * 2);
                ctx.fill();

                // 偶发轮轨接触微弱摩擦电弧微光 (极具重工业质感)
                if (Math.sin(now * 15 + wx * 1.7) > 0.94) {
                    const sparkY = isNorthBogie ? (wy - wRadius + 1) : (wy + wRadius - 1);
                    ctx.fillStyle = '#67e8f9';
                    ctx.fillRect(wx - 1, sparkY - 1, 2, 2);
                }

                // Heavy Helical Suspension Springs (重型减震弹簧)
                ctx.fillStyle = '#ca8a04';
                ctx.fillRect(wx - 4, p.y + 3, 8, 3);
                ctx.fillRect(wx - 4, p.y + p.h - 6, 8, 3);
            });

            // 4. Detailed Central Electric Traction Motor Assembly (精细工业中置电动机组)
            const mWidth = p.w - 52;
            const mHeight = p.h - 10;
            const mX = p.x + 26;
            // 运行机械微震颤 (0.2px 沉稳工业微颤)
            const motorHum = Math.sin(now * 22 + p.x) * 0.2;
            const mY = p.y + 5 + motorHum;

            // 4a. Gearbox Housings (减速齿轮箱)
            ctx.fillStyle = '#27272a';
            ctx.fillRect(mX - 6, mY + 2, 6, mHeight - 4);
            ctx.fillRect(mX + mWidth, mY + 2, 6, mHeight - 4);
            ctx.strokeStyle = '#52525b';
            ctx.lineWidth = 1;
            ctx.strokeRect(mX - 6, mY + 2, 6, mHeight - 4);
            ctx.strokeRect(mX + mWidth, mY + 2, 6, mHeight - 4);

            // Drive Axle Coupling Shafts (高转速旋转传动轴 - 纹理旋转平滑匹配)
            ctx.fillStyle = '#52525b';
            ctx.fillRect(w1x + 4, wy - 2, mX - 10 - w1x, 4);
            ctx.fillRect(mX + mWidth + 6, wy - 2, w2x - 4 - (mX + mWidth + 6), 4);

            // 传动轴旋转切槽流光
            ctx.save();
            ctx.beginPath();
            ctx.rect(w1x + 4, wy - 2, mX - 10 - w1x, 4);
            ctx.rect(mX + mWidth + 6, wy - 2, w2x - 4 - (mX + mWidth + 6), 4);
            ctx.clip();
            const shaftStripeOffset = (now * 28) % 8;
            ctx.strokeStyle = '#d4d4d8';
            ctx.lineWidth = 1.2;
            for (let sx = p.x - 10 + shaftStripeOffset; sx < p.x + p.w + 10; sx += 6) {
                ctx.beginPath();
                ctx.moveTo(sx, wy - 3);
                ctx.lineTo(sx + 3, wy + 3);
                ctx.stroke();
            }
            ctx.restore();

            // 4b. Main Cylindrical Motor Stator Housing (3D Metallic Gradient)
            const mGrad = ctx.createLinearGradient(mX, mY, mX, mY + mHeight);
            mGrad.addColorStop(0, '#18181b');
            mGrad.addColorStop(0.25, '#3f3f46');
            mGrad.addColorStop(0.5, '#52525b');
            mGrad.addColorStop(0.75, '#27272a');
            mGrad.addColorStop(1, '#09090b');
            ctx.fillStyle = mGrad;
            ctx.fillRect(mX, mY, mWidth, mHeight);
            ctx.strokeStyle = '#71717a'; // Industrial dark steel frame
            ctx.lineWidth = 1.2;
            ctx.strokeRect(mX, mY, mWidth, mHeight);

            // 4c. Motor End-Bell Flanges & Ring Bolts
            ctx.fillStyle = '#27272a';
            ctx.fillRect(mX, mY, 3, mHeight);
            ctx.fillRect(mX + mWidth - 3, mY, 3, mHeight);
            ctx.fillStyle = '#a1a1aa';
            for (let bY = mY + 3; bY <= mY + mHeight - 3; bY += 4) {
                ctx.fillRect(mX + 1, bY, 1, 1.5);
                ctx.fillRect(mX + mWidth - 2, bY, 1, 1.5);
            }

            // 4d. Heavy Heat Sink Cooling Ribs & Electromagnetic Pulse (电机定子散热片与电磁磁通脉冲)
            const pulsePhase = now * 3.5;
            for (let fx = mX + 6; fx < mX + mWidth - 4; fx += 3.5) {
                // 槽口暗线
                ctx.strokeStyle = '#18181b';
                ctx.lineWidth = 1;
                ctx.beginPath(); ctx.moveTo(fx, mY + 1.5); ctx.lineTo(fx, mY + mHeight - 1.5); ctx.stroke();
                // 鳍片金属高光
                ctx.strokeStyle = '#94a3b8';
                ctx.lineWidth = 0.8;
                ctx.beginPath(); ctx.moveTo(fx + 1, mY + 1.5); ctx.lineTo(fx + 1, mY + mHeight - 1.5); ctx.stroke();

                // 电机电磁工作光晕 (磁通沿定子平稳流转)
                const flux = Math.sin((fx - mX) * 0.35 - pulsePhase);
                if (flux > 0.45) {
                    ctx.strokeStyle = `rgba(56, 189, 248, ${(flux - 0.45) * 0.7})`;
                    ctx.lineWidth = 1;
                    ctx.beginPath(); ctx.moveTo(fx + 0.5, mY + 2); ctx.lineTo(fx + 0.5, mY + mHeight - 2); ctx.stroke();
                }
            }

            // 4e. Top Junction Terminal Box (顶置防爆接线盒)
            const jBoxW = 16;
            const jBoxH = 6;
            const jBoxX = mX + (mWidth - jBoxW) / 2;
            const jBoxY = mY + 2;
            ctx.fillStyle = '#18181b';
            ctx.fillRect(jBoxX, jBoxY, jBoxW, jBoxH);
            ctx.strokeStyle = '#d97706'; // Warning brass/amber border
            ctx.lineWidth = 1;
            ctx.strokeRect(jBoxX, jBoxY, jBoxW, jBoxH);
            // Junction Box Bolts
            ctx.fillStyle = '#e4e4e7';
            ctx.fillRect(jBoxX + 1, jBoxY + 1, 1.5, 1.5);
            ctx.fillRect(jBoxX + jBoxW - 2.5, jBoxY + 1, 1.5, 1.5);
            ctx.fillRect(jBoxX + 1, jBoxY + jBoxH - 2.5, 1.5, 1.5);
            ctx.fillRect(jBoxX + jBoxW - 2.5, jBoxY + jBoxH - 2.5, 1.5, 1.5);

            // 4f. High-Voltage Conduit Cables (动态高压供电电缆微光)
            ctx.strokeStyle = '#ca8a04';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(jBoxX + jBoxW, jBoxY + 3);
            ctx.lineTo(mX + mWidth - 2, mY + 3);
            ctx.stroke();

            // 电缆能量脉冲小亮点
            const cablePacket = (now * 10) % Math.max(1, (mX + mWidth - 2) - (jBoxX + jBoxW));
            ctx.fillStyle = '#fde047';
            ctx.fillRect(jBoxX + jBoxW + cablePacket, jBoxY + 2.2, 2.5, 1.6);

            // 4g. Status LED Indicator (电机运行状态指示灯平稳呼吸脉动)
            const ledPulse = (Math.sin(now * 3) + 1) * 0.5;
            ctx.fillStyle = ledPulse > 0.4 ? '#4ade80' : '#16a34a';
            ctx.beginPath();
            ctx.arc(mX + mWidth / 2, mY + mHeight - 4, 1.6, 0, Math.PI * 2);
            ctx.fill();

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isTrainLevel && (p.type === 'diesel_engine' || lbl.includes('DIESEL') || lbl.includes('柴油机'))) {
            // Highly Realistic Industrial V16 Heavy Diesel Generator Unit (真实工业柴油发电机组)
            ctx.save();
            ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
            ctx.fillRect(p.x + 5, p.y + 5, p.w, p.h);

            // 1. Heavy Base Skid Frame (Dark Industrial Graphite Steel)
            ctx.fillStyle = '#18181b';
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#3f3f46';
            ctx.lineWidth = 2;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // Black & Yellow Industrial Hazard Stripes on Corners
            ctx.fillStyle = '#ca8a04';
            ctx.beginPath();
            ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + 10, p.y); ctx.lineTo(p.x, p.y + 10); ctx.closePath(); ctx.fill();
            ctx.beginPath();
            ctx.moveTo(p.x + p.w, p.y); ctx.lineTo(p.x + p.w - 10, p.y); ctx.lineTo(p.x + p.w, p.y + 10); ctx.closePath(); ctx.fill();
            ctx.beginPath();
            ctx.moveTo(p.x, p.y + p.h); ctx.lineTo(p.x + 10, p.y + p.h); ctx.lineTo(p.x, p.y + p.h - 10); ctx.closePath(); ctx.fill();
            ctx.beginPath();
            ctx.moveTo(p.x + p.w, p.y + p.h); ctx.lineTo(p.x + p.w - 10, p.y + p.h); ctx.lineTo(p.x + p.w, p.y + p.h - 10); ctx.closePath(); ctx.fill();

            // Anti-Vibration Mounts
            ctx.fillStyle = '#52525b';
            [p.x + 16, p.x + p.w / 2, p.x + p.w - 16].forEach(dx => {
                ctx.fillRect(dx - 5, p.y + 1, 10, 3);
                ctx.fillRect(dx - 5, p.y + p.h - 4, 10, 3);
            });

            // 2. Front Radiator Module (Left Section)
            const radX = p.x + 6;
            const radY = p.y + 6;
            const radW = 24;
            const radH = p.h - 12;

            ctx.fillStyle = '#09090b';
            ctx.fillRect(radX, radY, radW, radH);
            ctx.strokeStyle = '#52525b'; // Industrial steel shroud
            ctx.lineWidth = 1.4;
            ctx.strokeRect(radX, radY, radW, radH);

            // Radiator Mesh Fins
            ctx.strokeStyle = '#3f3f46';
            ctx.lineWidth = 1;
            for (let ry = radY + 3; ry < radY + radH - 2; ry += 3) {
                ctx.beginPath(); ctx.moveTo(radX + 2, ry); ctx.lineTo(radX + radW - 2, ry); ctx.stroke();
            }

            // Twin Radiator Cooling Fan Blades
            const fanR = radH / 4 - 1;
            [radY + radH / 4 + 1, radY + (radH * 3) / 4 - 1].forEach(fcy => {
                const fcx = radX + radW / 2;
                ctx.fillStyle = '#18181b';
                ctx.beginPath(); ctx.arc(fcx, fcy, fanR, 0, Math.PI * 2); ctx.fill();
                ctx.strokeStyle = '#52525b'; ctx.lineWidth = 0.8; ctx.stroke();

                // Spinning Blade Animation
                const spin = Date.now() / 200;
                ctx.strokeStyle = '#a1a1aa';
                ctx.lineWidth = 1.4;
                for (let b = 0; b < 4; b++) {
                    const ba = spin + (b * Math.PI) / 2;
                    ctx.beginPath();
                    ctx.moveTo(fcx, fcy);
                    ctx.lineTo(fcx + Math.cos(ba) * (fanR - 1.5), fcy + Math.sin(ba) * (fanR - 1.5));
                    ctx.stroke();
                }
                ctx.fillStyle = '#b91c1c'; // Dark red center hub
                ctx.beginPath(); ctx.arc(fcx, fcy, 2, 0, Math.PI * 2); ctx.fill();
            });

            // 3. Central V16 Engine Block & Dual Cylinder Valve Covers (Dark Mechanical Olive/Slate)
            const engX = p.x + 32;
            const engW = p.w - 72;
            const bankH = (p.h - 22) / 2;

            // Crankcase Block
            ctx.fillStyle = '#1c1917';
            ctx.fillRect(engX, p.y + 6, engW, p.h - 12);
            ctx.strokeStyle = '#44403c';
            ctx.lineWidth = 1.2;
            ctx.strokeRect(engX, p.y + 6, engW, p.h - 12);

            // North & South Cylinder Head Valve Covers
            const coverN_Y = p.y + 7;
            const coverS_Y = p.y + p.h - 7 - bankH;

            [coverN_Y, coverS_Y].forEach((cyPos, idx) => {
                const coverGrad = ctx.createLinearGradient(engX, cyPos, engX, cyPos + bankH);
                coverGrad.addColorStop(0, '#2d3029');
                coverGrad.addColorStop(0.5, '#45483f');
                coverGrad.addColorStop(1, '#1c1d19');
                ctx.fillStyle = coverGrad;
                ctx.fillRect(engX + 4, cyPos, engW - 8, bankH);
                ctx.strokeStyle = '#575a50';
                ctx.lineWidth = 1;
                ctx.strokeRect(engX + 4, cyPos, engW - 8, bankH);

                // High Pressure Fuel Injector Plugs
                ctx.fillStyle = '#ca8a04'; // Brass injector caps
                for (let ix = engX + 12; ix < engX + engW - 12; ix += 12) {
                    const plugY = idx === 0 ? cyPos + bankH - 3 : cyPos + 1;
                    ctx.fillRect(ix, plugY, 4, 2);
                }
            });

            // Twin Turbochargers & Exhaust Manifolds (Center Valley)
            const turboX = engX + engW / 2;
            const turboY = p.y + p.h / 2;
            ctx.fillStyle = '#09090b';
            ctx.beginPath(); ctx.arc(turboX - 16, turboY, 8, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(turboX + 16, turboY, 8, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#b45309'; // Oxidized copper/bronze heat pipes
            ctx.lineWidth = 1.4;
            ctx.stroke();

            // Twin Vertical Exhaust Stacks
            ctx.fillStyle = '#3f3f46';
            ctx.fillRect(turboX - 19, turboY - 3, 6, 6);
            ctx.fillRect(turboX + 13, turboY - 3, 6, 6);
            ctx.fillStyle = '#09090b'; // Soot tips
            ctx.fillRect(turboX - 18, turboY - 2, 4, 4);
            ctx.fillRect(turboX + 14, turboY - 2, 4, 4);

            // 4. Rear Generator Head (Heavy Slate Navy/Dark Alloy)
            const genX = p.x + p.w - 36;
            const genY = p.y + 6;
            const genW = 30;
            const genH = p.h - 12;

            const genGrad = ctx.createLinearGradient(genX, genY, genX, genY + genH);
            genGrad.addColorStop(0, '#1e293b');
            genGrad.addColorStop(0.5, '#334155');
            genGrad.addColorStop(1, '#0f172a');
            ctx.fillStyle = genGrad;
            ctx.fillRect(genX, genY, genW, genH);
            ctx.strokeStyle = '#475569';
            ctx.lineWidth = 1.4;
            ctx.strokeRect(genX, genY, genW, genH);

            // Crankshaft Coupling
            ctx.fillStyle = '#18181b';
            ctx.fillRect(genX - 4, p.y + p.h / 2 - 8, 4, 16);

            // Control Box & Meters
            ctx.fillStyle = '#09090b';
            ctx.fillRect(genX + 6, genY + 4, 18, 12);
            ctx.strokeStyle = '#475569'; ctx.lineWidth = 0.8; ctx.strokeRect(genX + 6, genY + 4, 18, 12);

            // LEDs
            ctx.fillStyle = '#22c55e'; ctx.fillRect(genX + 8, genY + 6, 3, 3);
            ctx.fillStyle = '#ca8a04'; ctx.fillRect(genX + 13, genY + 6, 3, 3);
            ctx.fillStyle = '#38bdf8'; ctx.fillRect(genX + 18, genY + 6, 3, 3);

            // Emergency Stop Button
            ctx.fillStyle = '#dc2626';
            ctx.beginPath(); ctx.arc(genX + genW - 6, genY + genH - 6, 3, 0, Math.PI * 2); ctx.fill();

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isTrainLevel && (p.type === 'ammo_rack' || lbl.includes('AMMO') || lbl.includes('弹药架') || lbl.includes('SHELL RACK'))) {
            // Heavy Armored Artillery Shell & Ammo Rack (重型炮弹与弹药架)
            ctx.save();
            ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            // 1. Heavy Armor Frame
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 1.4;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // 2. Rows of Artillery Shells
            const shellW = 6;
            const shellH = p.h - 8;
            const shellY = p.y + 4;
            const spacing = 8;

            for (let sx = p.x + 6; sx < p.x + p.w - 6; sx += spacing) {
                ctx.fillStyle = '#d97706';
                ctx.fillRect(sx, shellY + 4, shellW, shellH - 4);
                ctx.fillStyle = '#ef4444';
                ctx.beginPath();
                ctx.moveTo(sx, shellY + 4);
                ctx.lineTo(sx + shellW / 2, shellY);
                ctx.lineTo(sx + shellW, shellY + 4);
                ctx.closePath();
                ctx.fill();
            }

            // 3. Locking Steel Strap
            ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
            ctx.fillRect(p.x, p.y + p.h / 2 - 2, p.w, 4);
            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(p.x, p.y + p.h / 2 - 2, p.w, 4);

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isTrainLevel && (p.type === 'turbine_engine' || lbl.includes('TURBINE') || lbl.includes('REACTOR') || lbl.includes('动力引擎') || lbl.includes('涡轮'))) {
            // Heavy Magnetohydrodynamic Power Turbine Engine (重型动力涡轮反应堆)
            ctx.save();
            const cx = p.x + p.w / 2;
            const cy = p.y + p.h / 2;
            const r = Math.min(p.w, p.h) / 2;

            // Heat glow halo
            const engineHeat = ctx.createRadialGradient(cx, cy, 6, cx, cy, r * 1.5);
            engineHeat.addColorStop(0, 'rgba(239, 68, 68, 0.45)');
            engineHeat.addColorStop(0.4, 'rgba(249, 115, 22, 0.25)');
            engineHeat.addColorStop(1, 'rgba(249, 115, 22, 0)');
            ctx.fillStyle = engineHeat;
            ctx.beginPath();
            ctx.arc(cx, cy, r * 1.5, 0, Math.PI * 2);
            ctx.fill();

            // Heavy Octagonal Cast Iron Housing
            ctx.fillStyle = '#1e1b18';
            ctx.beginPath();
            for (let i = 0; i < 8; i++) {
                const ang = (i * Math.PI) / 4;
                const ox = cx + Math.cos(ang) * r;
                const oy = cy + Math.sin(ang) * r;
                if (i === 0) ctx.moveTo(ox, oy);
                else ctx.lineTo(ox, oy);
            }
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#f97316'; // Glowing orange frame
            ctx.lineWidth = 2.0;
            ctx.stroke();

            // Turbine Stator Core & Spinning Rotor Blades
            const spin = Date.now() / 300;
            ctx.fillStyle = '#0f172a';
            ctx.beginPath();
            ctx.arc(cx, cy, r * 0.65, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#ea580c';
            ctx.lineWidth = 1.4;
            ctx.stroke();

            // Turbine multi-blades
            ctx.strokeStyle = '#f97316';
            ctx.lineWidth = 1.8;
            for (let b = 0; b < 6; b++) {
                const bAng = spin + (b * Math.PI) / 3;
                ctx.beginPath();
                ctx.moveTo(cx, cy);
                ctx.lineTo(cx + Math.cos(bAng) * (r * 0.6), cy + Math.sin(bAng) * (r * 0.6));
                ctx.stroke();
            }

            // Core Energy Plasma Singularity in Center
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#fef08a';
            ctx.beginPath();
            ctx.arc(cx, cy, 2, 0, Math.PI * 2);
            ctx.fill();

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isTrainLevel && (p.type === 'power_generator' || lbl.includes('GENERATOR') || lbl.includes('POWER TRANSFORMER') || lbl.includes('配电柜') || lbl.includes('变电'))) {
            // High Voltage Electrical Transformer & Distribution Unit (380V高压配电变电柜)
            ctx.save();
            ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            // Industrial dark armor steel
            ctx.fillStyle = '#1c1917';
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#eab308'; // High-voltage yellow warning frame
            ctx.lineWidth = 1.6;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // High Voltage Warning Triangle in Center
            const triCX = p.x + p.w / 2;
            const triCY = p.y + p.h / 2;
            ctx.fillStyle = '#eab308';
            ctx.beginPath();
            ctx.moveTo(triCX, triCY - 6);
            ctx.lineTo(triCX - 6, triCY + 5);
            ctx.lineTo(triCX + 6, triCY + 5);
            ctx.closePath();
            ctx.fill();
            // Black lightning bolt inside triangle
            ctx.fillStyle = '#0f172a';
            ctx.beginPath();
            ctx.moveTo(triCX, triCY - 4);
            ctx.lineTo(triCX - 2, triCY + 1);
            ctx.lineTo(triCX + 1, triCY + 1);
            ctx.lineTo(triCX - 1, triCY + 4);
            ctx.lineTo(triCX + 2, triCY);
            ctx.lineTo(triCX - 1, triCY);
            ctx.closePath();
            ctx.fill();

            // Analog Dial Voltmeters
            ctx.fillStyle = '#f8fafc';
            ctx.beginPath();
            ctx.arc(p.x + 8, p.y + 7, 3, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#ef4444'; // Red meter needle
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(p.x + 8, p.y + 7);
            ctx.lineTo(p.x + 9.5, p.y + 5.5);
            ctx.stroke();

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isTrainLevel && (p.type === 'shipping_container' || lbl.includes('CONTAINER') || lbl.includes('集装箱')) && !lbl.includes('CARGO CRATE') && p.type !== 'military_cargo_box') {
            // Heavy Intermodal Freight Shipping Container (重型标准化货运集装箱)
            ctx.save();
            ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            // Container Colors: Military Olive, Hazard Orange, or Deep Navy Blue
            let contColor = '#2e3a24'; // Military olive
            let trimColor = '#4d5d3e';
            if (lbl.includes('HAZARD') || lbl.includes('DANGER') || p.x % 3 === 0) {
                contColor = '#7c2d12'; // Rust Orange/Red
                trimColor = '#ea580c';
            } else if (lbl.includes('CRYO') || p.x % 2 === 0) {
                contColor = '#1e3a5f'; // Cold Chain Navy
                trimColor = '#3b82f6';
            }

            ctx.fillStyle = contColor;
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = trimColor;
            ctx.lineWidth = 2.0;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // Corrugated steel vertical ribs (瓦楞钢板波纹)
            ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';
            ctx.lineWidth = 1.2;
            const ribStep = 8;
            for (let rx = p.x + 8; rx < p.x + p.w - 8; rx += ribStep) {
                ctx.beginPath();
                ctx.moveTo(rx, p.y + 2);
                ctx.lineTo(rx, p.y + p.h - 2);
                ctx.stroke();
            }

            // Heavy Locking Bars on container doors
            ctx.fillStyle = '#94a3b8';
            ctx.fillRect(p.x + 3, p.y + 4, 3, p.h - 8);
            ctx.fillRect(p.x + p.w - 6, p.y + 4, 3, p.h - 8);

            // Stenciled Hazard Warning / ID Label in center
            ctx.fillStyle = '#fbbf24';
            ctx.fillRect(p.x + p.w / 2 - 8, p.y + p.h / 2 - 4, 16, 8);
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(p.x + p.w / 2 - 6, p.y + p.h / 2 - 2, 12, 4);

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isTrainLevel && (p.type === 'forklift' || lbl.includes('FORKLIFT') || lbl.includes('叉车'))) {
            // Industrial Hydraulic Warehouse Forklift (工业液压叉车)
            ctx.save();
            ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            // High-visibility Industrial Yellow Chassis
            ctx.fillStyle = '#eab308';
            ctx.beginPath();
            ctx.roundRect(p.x, p.y, p.w - 12, p.h, 4);
            ctx.fill();
            ctx.strokeStyle = '#ca8a04';
            ctx.lineWidth = 1.6;
            ctx.stroke();

            // Overhead Operator Protective Roll Cage
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(p.x + 8, p.y + 4, p.w - 26, p.h - 8);
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 1.0;
            ctx.strokeRect(p.x + 8, p.y + 4, p.w - 26, p.h - 8);

            // Driver Steering Wheel & Seat
            ctx.fillStyle = '#451a03'; // Seat
            ctx.fillRect(p.x + 12, p.y + p.h / 2 - 4, 8, 8);

            // Front Steel Lifting Mast & Dual Heavy Forks (前置门架与货叉)
            ctx.fillStyle = '#475569';
            ctx.fillRect(p.x + p.w - 12, p.y + 3, 4, p.h - 6); // Mast
            // Dual forks extending right
            ctx.fillStyle = '#94a3b8';
            ctx.fillRect(p.x + p.w - 8, p.y + 5, 8, 2.5);
            ctx.fillRect(p.x + p.w - 8, p.y + p.h - 7.5, 8, 2.5);

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isTrainLevel && (p.type === 'pallet_stack' || lbl.includes('PALLET') || lbl.includes('木托盘') || lbl.includes('CARGO PALLET'))) {
            // Wooden Cargo Pallet with Strapped Goods (带尼龙绑带的木托盘货物)
            ctx.save();
            ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            // Base wood pallet planks
            ctx.fillStyle = '#b45309';
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#78350f';
            ctx.lineWidth = 1.2;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // Boxed goods / tarpaulin cover
            ctx.fillStyle = '#d97706';
            ctx.fillRect(p.x + 3, p.y + 3, p.w - 6, p.h - 6);

            // Cross nylon cargo securing straps (黄黑防坠尼龙拉紧带)
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(p.x + 3, p.y + 3);
            ctx.lineTo(p.x + p.w - 3, p.y + p.h - 3);
            ctx.moveTo(p.x + p.w - 3, p.y + 3);
            ctx.lineTo(p.x + 3, p.y + p.h - 3);
            ctx.stroke();

            // Center steel buckle
            ctx.fillStyle = '#f8fafc';
            ctx.fillRect(p.x + p.w / 2 - 2, p.y + p.h / 2 - 2, 4, 4);

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isTrainLevel && (p.type === 'infantry_fighting_vehicle' || lbl.includes('INFANTRY FIGHTING VEHICLE') || lbl.includes('步战车') || lbl.includes('IFV'))) {
            // =========================================================================
            // 步战车 (Infantry Fighting Vehicle - 重写为极其逼真、科学比例的并列双管现代步战车)
            // 100% 还原真实步战车（例如 04A / BMP-3 系列）的顶部透视图比例与硬核外形细节
            // =========================================================================
            ctx.save();
            
            // 地面阴影 (柔和环境光遮蔽)
            ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
            ctx.fillRect(p.x + 4, p.y + 4, p.w + 2, p.h + 2);

            const bodyW = p.w; // 260
            const bodyH = p.h; // 110

            // 1. 写实连续金属履带 (两侧仅端部露出，中间受侧裙保护)
            const trackH = 15;
            const topTrackY = p.y + 2;
            const botTrackY = p.y + p.h - 17;

            [topTrackY, botTrackY].forEach((ty, tIdx) => {
                // 黑色重型连续履带带
                ctx.fillStyle = '#0f1420';
                ctx.fillRect(p.x + 10, ty, bodyW - 20, trackH);
                ctx.strokeStyle = '#1e293b';
                ctx.lineWidth = 1.2;
                ctx.strokeRect(p.x + 10, ty, bodyW - 20, trackH);

                // 履带板节销细节与人字形防滑块 (仅在露出的前后端明显)
                for (let tx = p.x + 12; tx < p.x + bodyW - 12; tx += 6) {
                    if (tx < p.x + 35 || tx > p.x + bodyW - 35) {
                        ctx.strokeStyle = '#334155';
                        ctx.lineWidth = 0.8;
                        ctx.beginPath();
                        ctx.moveTo(tx, ty);
                        ctx.lineTo(tx, ty + trackH);
                        ctx.stroke();

                        // 橡胶减震防滑块
                        ctx.fillStyle = '#090a10';
                        ctx.fillRect(tx + 1, ty + 1.5, 3.5, 3.5);
                        ctx.fillRect(tx + 1, ty + trackH - 5, 3.5, 3.5);
                    }
                }

                // 履带端部主动轮/诱导轮侧影
                ctx.fillStyle = '#2d3748';
                ctx.beginPath();
                ctx.arc(p.x + 16, ty + trackH / 2, 5.5, 0, Math.PI * 2);
                ctx.arc(p.x + bodyW - 16, ty + trackH / 2, 5.5, 0, Math.PI * 2);
                ctx.fill();
            });

            // 2. 重型模块化复合裙装甲 (Composite Side Skirts) - 覆盖在履带中段
            const skirtW = bodyW - 48;
            const skirtX = p.x + 24;
            const topSkirtY = p.y + 2;
            const botSkirtY = p.y + bodyH - 17;

            // 北侧裙板
            ctx.fillStyle = '#283548'; // 专业深钢甲灰色
            ctx.fillRect(skirtX, topSkirtY, skirtW, 8);
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 1.4;
            ctx.strokeRect(skirtX, topSkirtY, skirtW, 8);

            // 南侧裙板
            ctx.fillStyle = '#222e3d';
            ctx.fillRect(skirtX, botSkirtY + 7, skirtW, 8);
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 1.4;
            ctx.strokeRect(skirtX, botSkirtY + 7, skirtW, 8);

            // 裙板上的模块化拼接线与铰链螺栓
            ctx.strokeStyle = '#10170d';
            ctx.lineWidth = 1.0;
            for (let sx = skirtX + 30; sx < skirtX + skirtW - 15; sx += 32) {
                // 北裙拼接线
                ctx.beginPath();
                ctx.moveTo(sx, topSkirtY);
                ctx.lineTo(sx, topSkirtY + 8);
                ctx.stroke();
                // 铰链
                ctx.fillStyle = '#4a5568';
                ctx.fillRect(sx - 2, topSkirtY + 1, 4, 1.8);

                // 南裙拼接线
                ctx.beginPath();
                ctx.moveTo(sx, botSkirtY + 7);
                ctx.lineTo(sx, botSkirtY + 15);
                ctx.stroke();
                // 铰链
                ctx.fillStyle = '#4a5568';
                ctx.fillRect(sx - 2, botSkirtY + 12, 4, 1.8);
            }

            // 3. 车体主装甲壳体 (Main Armored Hull) - 黄金长宽比 2.25:1 视觉比例
            const hullX = p.x + 12;
            const hullY = p.y + 14;
            const hullW = bodyW - 24; // 236
            const hullH = bodyH - 28; // 82

            // 斜角楔形车体轮廓
            ctx.fillStyle = '#2a3b25';
            ctx.beginPath();
            ctx.moveTo(hullX, hullY); // 左上角
            ctx.lineTo(hullX + hullW - 25, hullY); // 前斜装甲上侧切线起角
            ctx.lineTo(hullX + hullW, hullY + 14); // 尖端右上切角
            ctx.lineTo(hullX + hullW, hullY + hullH - 14); // 尖端右下切角
            ctx.lineTo(hullX + hullW - 25, hullY + hullH); // 前斜装甲下侧切线落角
            ctx.lineTo(hullX, hullY + hullH); // 左下角
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#10180d';
            ctx.lineWidth = 2.0;
            ctx.stroke();

            // 倾斜表面裁剪保护，添加战术数码三色迷彩
            ctx.save();
            ctx.clip();

            // 迷彩块 1 - 碳素黑斑块 (Carbon Black Camo Patch)
            ctx.fillStyle = '#181f14';
            ctx.beginPath();
            ctx.ellipse(hullX + 45, hullY + 20, 36, 16, 0.4, 0, Math.PI * 2);
            ctx.ellipse(hullX + 155, hullY + hullH - 15, 45, 18, -0.2, 0, Math.PI * 2);
            ctx.ellipse(hullX + hullW - 35, hullY + 15, 25, 12, 0.3, 0, Math.PI * 2);
            ctx.fill();

            // 迷彩块 2 - 荒漠狼棕斑块 (Field Brown Camo Patch)
            ctx.fillStyle = '#3f3123';
            ctx.beginPath();
            ctx.ellipse(hullX + 110, hullY + hullH - 18, 38, 14, 0.15, 0, Math.PI * 2);
            ctx.ellipse(hullX + hullW - 55, hullY + hullH - 15, 28, 12, -0.25, 0, Math.PI * 2);
            ctx.fill();

            // 迷彩块 3 - 橄榄亮绿斑块 (Light Olive Camo Patch)
            ctx.fillStyle = '#3a5133';
            ctx.beginPath();
            ctx.ellipse(hullX + 100, hullY + 18, 28, 12, -0.1, 0, Math.PI * 2);
            ctx.ellipse(hullX + 190, hullY + hullH / 2, 32, 14, 0.3, 0, Math.PI * 2);
            ctx.fill();

            // 车身表面防滑细砂网纹
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
            ctx.lineWidth = 0.8;
            for (let lx = hullX + 15; lx < hullX + hullW - 20; lx += 12) {
                ctx.beginPath();
                ctx.moveTo(lx, hullY);
                ctx.lineTo(lx + 10, hullY + hullH);
                ctx.stroke();
            }

            // 发动机排气与散热格栅 (位于车身右前部动力舱)
            const engX = hullX + hullW - 68;
            const engY = hullY + 6;
            const engW = 24;
            const engH = hullH - 12;

            ctx.fillStyle = '#0d0f14';
            ctx.fillRect(engX, engY, engW, engH);
            ctx.strokeStyle = '#2d3748';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(engX, engY, engW, engH);

            // 金属排气叶片与百叶窗网孔
            ctx.strokeStyle = '#4a5568';
            ctx.lineWidth = 1.0;
            for (let ey = engY + 4; ey < engY + engH - 4; ey += 4) {
                ctx.beginPath();
                ctx.moveTo(engX + 2, ey);
                ctx.lineTo(engX + engW - 2, ey);
                ctx.stroke();
            }

            // 车辆折叠防浪板 (Trim Vane) - 车头最前端
            const vaneX = hullX + hullW - 14;
            ctx.fillStyle = '#22301e';
            ctx.beginPath();
            ctx.moveTo(vaneX, hullY + 4);
            ctx.lineTo(hullX + hullW - 2, hullY + 12);
            ctx.lineTo(hullX + hullW - 2, hullY + hullH - 12);
            ctx.lineTo(vaneX, hullY + hullH - 4);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#10160d';
            ctx.lineWidth = 1.2;
            ctx.stroke();

            // 驾驶舱舱盖与三周反射潜望镜
            const dHatchX = hullX + hullW - 35;
            const dHatchY = hullY + 14;
            ctx.fillStyle = '#1e291b';
            ctx.beginPath();
            ctx.arc(dHatchX, dHatchY, 7, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#000';
            ctx.stroke();
            // 三联装蓝色反光镜
            ctx.fillStyle = '#0ea5e9';
            ctx.fillRect(dHatchX + 2, dHatchY - 4, 2.5, 2);
            ctx.fillRect(dHatchX + 4, dHatchY - 1, 2.5, 2);
            ctx.fillRect(dHatchX + 2, dHatchY + 2, 2.5, 2);

            // 车尾载员舱双扇液压安全门
            const rearDoorX = hullX + 1;
            const rearDoorY = hullY + 10;
            const rDoorW = 8;
            const rDoorH = hullH - 20;

            ctx.fillStyle = '#161f13';
            ctx.fillRect(rearDoorX, rearDoorY, rDoorW, rDoorH);
            ctx.strokeStyle = '#0a0d09';
            ctx.strokeRect(rearDoorX, rearDoorY, rDoorW, rDoorH);
            // 车门中缝
            ctx.strokeStyle = '#050705';
            ctx.beginPath();
            ctx.moveTo(rearDoorX, rearDoorY + rDoorH / 2);
            ctx.lineTo(rearDoorX + rDoorW, rearDoorY + rDoorH / 2);
            ctx.stroke();

            // 车身战术识别符
            ctx.font = 'bold 8px Courier New';
            ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
            ctx.fillText('★04A-IFV', hullX + 22, hullY + hullH / 2 + 3);

            ctx.restore(); // 结束车体clip

            // 4. 写实比例焊接式多面体炮塔 (Proportioned Angular Armored Turret)
            // 真实比例：炮塔底座外径恰当，位于车身中后部，符合发动机前置布局
            const turCenterX = p.x + bodyW * 0.44; // ~114 像素处
            const turCenterY = p.y + bodyH / 2;
            const turRadius = 26; // 炮塔最大回转半径，完美适配

            // 炮塔阴影
            ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.beginPath();
            ctx.arc(turCenterX + 2, turCenterY + 2, turRadius + 2, 0, Math.PI * 2);
            ctx.fill();

            // 多面体倾斜焊接装甲线条
            ctx.fillStyle = '#1e291a';
            ctx.beginPath();
            ctx.moveTo(turCenterX - 28, turCenterY - 20); // 后
            ctx.lineTo(turCenterX + 12, turCenterY - 22); // 前削角起
            ctx.lineTo(turCenterX + 26, turCenterY - 11); // 炮盾右侧北角
            ctx.lineTo(turCenterX + 26, turCenterY + 11); // 炮盾右侧南角
            ctx.lineTo(turCenterX + 12, turCenterY + 22); // 前削角终
            ctx.lineTo(turCenterX - 28, turCenterY + 20); // 后
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#0b100a';
            ctx.lineWidth = 1.8;
            ctx.stroke();

            // 炮塔表面迷彩斑块
            ctx.fillStyle = '#344530';
            ctx.beginPath();
            ctx.ellipse(turCenterX + 6, turCenterY - 10, 15, 8, 0.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#10150e';
            ctx.beginPath();
            ctx.ellipse(turCenterX - 14, turCenterY + 10, 10, 6, -0.3, 0, Math.PI * 2);
            ctx.fill();

            // 炮塔后置储物挂格 (Bustle Basket)
            ctx.strokeStyle = '#4a5568';
            ctx.lineWidth = 1.0;
            ctx.strokeRect(turCenterX - 36, turCenterY - 14, 8, 28);
            ctx.fillStyle = '#0f141a';
            ctx.fillRect(turCenterX - 36, turCenterY - 14, 8, 28);
            for (let by = turCenterY - 10; by < turCenterY + 14; by += 5) {
                ctx.beginPath();
                ctx.moveTo(turCenterX - 36, by);
                ctx.lineTo(turCenterX - 28, by);
                ctx.stroke();
            }

            // 5. 黄金比例并列双武器系统 (Coaxial Weapons - 04A式主武器：100mm低压炮 + 30mm高压机炮)
            // 真实比例：两门炮并列排放，长度自然适中，仅稍微伸出车头，威严而不累赘
            const mantletX = turCenterX + 24;
            const mantletY = turCenterY;

            // 装甲炮盾 (Gun Mantlet with Coaxial Shroud)
            ctx.fillStyle = '#0f131a';
            ctx.fillRect(mantletX, mantletY - 9, 10, 18);
            ctx.strokeStyle = '#000';
            ctx.lineWidth = 1.2;
            ctx.strokeRect(mantletX, mantletY - 9, 10, 18);

            // A) 100mm 低压滑膛炮 (粗且较短，主要发射反坦克导弹和高爆弹)
            const lowGunH = 5.0;
            const lowGunW = 55; // 伸出到车体前部，不超出
            ctx.fillStyle = '#2d3748';
            ctx.fillRect(mantletX + 10, mantletY - 5.5, lowGunW, lowGunH);
            ctx.strokeStyle = '#0f131a';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(mantletX + 10, mantletY - 5.5, lowGunW, lowGunH);
            // 粗根排烟器装置 (Fume Extractor)
            ctx.fillStyle = '#1a202c';
            ctx.fillRect(mantletX + 22, mantletY - 6.5, 14, lowGunH + 2);

            // B) 30mm 高压机炮 (细且较长，炮身伸出车头 8 像素)
            // 真实火炮炮口坐标刚好在 p.x + bodyW + 8
            const autocannonEndX = p.x + bodyW + 8;
            const autocannonStartX = mantletX + 10;
            const autocannonY = mantletY + 2.0; // 与 100 炮并列
            const autocannonW = autocannonEndX - autocannonStartX;

            ctx.fillStyle = '#111827';
            ctx.fillRect(autocannonStartX, autocannonY - 1.5, autocannonW, 3.0);

            // 30mm 炮身多孔散热套筒
            ctx.fillStyle = '#1f2937';
            ctx.fillRect(autocannonStartX, autocannonY - 2.5, 28, 5.0);
            ctx.strokeStyle = '#111827';
            ctx.lineWidth = 0.6;
            ctx.strokeRect(autocannonStartX, autocannonY - 2.5, 28, 5.0);
            // 散热孔
            ctx.fillStyle = '#4b5563';
            for (let hx = autocannonStartX + 4; hx < autocannonStartX + 24; hx += 4) {
                ctx.fillRect(hx, autocannonY - 1.5, 1.2, 1.2);
                ctx.fillRect(hx, autocannonY + 0.5, 1.2, 1.2);
            }

            // 炮口双室退缩制退器 (Muzzle Brake)
            ctx.fillStyle = '#030712';
            ctx.fillRect(autocannonEndX - 8, autocannonY - 2.5, 8, 5.0);
            ctx.strokeStyle = '#cbd5e1';
            ctx.lineWidth = 0.5;
            ctx.strokeRect(autocannonEndX - 8, autocannonY - 2.5, 8, 5.0);

            // C) 7.62毫米并列机枪 (Coaxial MG)
            ctx.fillStyle = '#000';
            ctx.fillRect(mantletX + 10, mantletY - 8.5, 15, 1.5);

            // 6. 炮塔附具：双联装反坦克导弹发射箱与观瞄
            // A) 侧置重型反坦克导弹发射箱 (HJ-8 / HJ-10 红箭系列双联发射架)
            const podX = turCenterX - 10;
            const podY = turCenterY - 32;
            const podW = 32;
            const podH = 10;
            
            ctx.fillStyle = '#1e291b';
            ctx.fillRect(podX, podY, podW, podH);
            ctx.strokeStyle = '#050705';
            ctx.lineWidth = 1.0;
            ctx.strokeRect(podX, podY, podW, podH);
            // 双筒导弹前防尘红盖
            ctx.fillStyle = '#e11d48';
            ctx.fillRect(podX + podW - 2, podY + 1.5, 3, 2.5);
            ctx.fillRect(podX + podW - 2, podY + 6.0, 3, 2.5);

            // B) 车长周视镜 (CITV) 与 炮长多通道观瞄镜
            const citvX = turCenterX - 10;
            const citvY = turCenterY + 10;
            ctx.fillStyle = '#0f172a';
            ctx.beginPath();
            ctx.arc(citvX, citvY, 5.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#475569';
            ctx.stroke();
            // 潜望镜头镀膜
            ctx.fillStyle = '#6366f1';
            ctx.beginPath();
            ctx.arc(citvX + 1.5, citvY, 2.5, 0, Math.PI * 2);
            ctx.fill();

            // 炮长微光电视/红外测距复合瞄准仪 (在右前方)
            const gpsX = turCenterX + 10;
            const gpsY = turCenterY - 15;
            ctx.fillStyle = '#111827';
            ctx.fillRect(gpsX, gpsY, 10, 8);
            ctx.strokeStyle = '#4b5563';
            ctx.strokeRect(gpsX, gpsY, 10, 8);
            // 蓝色反射物镜
            ctx.fillStyle = '#06b6d4';
            ctx.fillRect(gpsX + 6, gpsY + 1.5, 3.5, 5.0);

            // C) 4 联装烟幕弹电控抛射器 (两侧倾斜排列，共 8 具)
            for (let i = 0; i < 4; i++) {
                // 北侧
                ctx.fillStyle = '#374151';
                ctx.fillRect(turCenterX + 2 + i * 5, turCenterY - 21, 3, 3);
                ctx.fillStyle = '#111827';
                ctx.fillRect(turCenterX + 2 + i * 5 + 1, turCenterY - 22, 1, 1.5);
                // 南侧
                ctx.fillStyle = '#374151';
                ctx.fillRect(turCenterX + 2 + i * 5, turCenterY + 18, 3, 3);
                ctx.fillStyle = '#111827';
                ctx.fillRect(turCenterX + 2 + i * 5 + 1, turCenterY + 20.5, 1, 1.5);
            }

            // 7. 装载约束：重型紧线拉链和地锚捆扎 (Rashing Chains & Tensioners)
            // 四个角落绘制拉力拉紧链条，倾斜固定在平板车厢甲板的地锚上
            const drawAnchorChain = (sx, sy, tx, ty) => {
                ctx.strokeStyle = 'rgba(71, 85, 105, 0.75)'; // 高碳钢链条色
                ctx.lineWidth = 1.6;
                ctx.setLineDash([3, 3]);
                ctx.beginPath();
                ctx.moveTo(sx, sy);
                ctx.lineTo(tx, ty);
                ctx.stroke();
                ctx.setLineDash([]);

                // 链条中央的棘轮手动拉紧双向调节阀 (Ratchet Tensioner Buckle)
                const mx = (sx + tx) / 2;
                const my = (sy + ty) / 2;
                ctx.fillStyle = '#334155';
                ctx.fillRect(mx - 4, my - 2.5, 8, 5.0);
                ctx.strokeStyle = '#94a3b8';
                ctx.lineWidth = 0.8;
                ctx.strokeRect(mx - 4, my - 2.5, 8, 5.0);
            };

            // 分别拉向平板车的固定地锚位置 (精准对齐甲板上的实体固定环中央 y: 27 和 y: 213)
            drawAnchorChain(p.x + 25, p.y + 16, p.x + 12, 27); // 前左
            drawAnchorChain(p.x + bodyW - 25, p.y + 16, p.x + bodyW - 12, 27); // 前右
            drawAnchorChain(p.x + 25, p.y + bodyH - 16, p.x + 12, 213); // 后左
            drawAnchorChain(p.x + bodyW - 25, p.y + bodyH - 16, p.x + bodyW - 12, 213); // 后右

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isTrainLevel && (p.type === 'military_cargo_box' || lbl.includes('SUPPLY CRATE') || lbl.includes('物资箱') || lbl.includes('物资') || lbl.includes('CARGO CRATE'))) {
            // =========================================================================
            // 真实军用物资箱 (Mil-Spec Heavy-Duty Tactical Polymer & Aluminum Cargo Cases)
            // =========================================================================
            ctx.save();
            // Drop shadow
            ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
            ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

            // 区分不同物资箱的战术军用配色 (Olive Drab 哑光橄榄绿 / Tan 荒漠沙色)
            const isOlive = p.x % 2 === 0;
            const bodyFill = isOlive ? '#2b3620' : '#453a29'; // 哑光战术军绿 / 荒漠狼棕
            const ribFill = isOlive ? '#39472d' : '#574a36';  // 凸起加强筋高光
            const grooveFill = isOlive ? '#1a2213' : '#2b2318'; // 加强筋深槽阴影
            const borderStroke = isOlive ? '#13190e' : '#1e1810';

            // 主箱体 (高分子耐冲击工程塑料聚乙烯外壳)
            ctx.fillStyle = bodyFill;
            ctx.beginPath();
            ctx.roundRect(p.x, p.y, p.w, p.h, 4);
            ctx.fill();
            ctx.strokeStyle = borderStroke;
            ctx.lineWidth = 1.8;
            ctx.stroke();

            // 模压十字/横向互锁防滑加强筋 (Molded Interlocking Stacking Ribs)
            for (let ry = p.y + 10; ry < p.y + p.h - 10; ry += 12) {
                // 凸起高光边
                ctx.fillStyle = ribFill;
                ctx.fillRect(p.x + 4, ry - 1.5, p.w - 8, 3);
                // 凹槽投影边
                ctx.fillStyle = grooveFill;
                ctx.fillRect(p.x + 4, ry + 1.5, p.w - 8, 1.5);
            }
            // 纵向居中加强筋
            ctx.fillStyle = ribFill;
            ctx.fillRect(p.x + p.w / 2 - 3, p.y + 6, 6, p.h - 12);
            ctx.fillStyle = grooveFill;
            ctx.fillRect(p.x + p.w / 2 + 1.5, p.y + 6, 1.5, p.h - 12);

            // 黑色重型模压防撞包角 (Molded Shock-Absorbing Corner Bosses)
            const cbW = 8;
            const cbH = 8;
            ctx.fillStyle = '#111827';
            ctx.fillRect(p.x, p.y, cbW, cbH);
            ctx.fillRect(p.x + p.w - cbW, p.y, cbW, cbH);
            ctx.fillRect(p.x, p.y + p.h - cbH, cbW, cbH);
            ctx.fillRect(p.x + p.w - cbW, p.y + p.h - cbH, cbW, cbH);
            // 镀锌钢制加固铆钉
            ctx.fillStyle = '#94a3b8';
            ctx.fillRect(p.x + 2, p.y + 2, 2, 2);
            ctx.fillRect(p.x + p.w - 4, p.y + 2, 2, 2);
            ctx.fillRect(p.x + 2, p.y + p.h - 4, 2, 2);
            ctx.fillRect(p.x + p.w - 4, p.y + p.h - 4, 2, 2);

            // 嵌入式不锈钢旋转蝶形锁扣 (Recessed Butterfly Twist Latches)
            const drawTwistLatch = (lx, ly) => {
                ctx.fillStyle = '#0f172a'; // 凹槽底座
                ctx.fillRect(lx - 4, ly - 4, 8, 8);
                ctx.fillStyle = '#cbd5e1'; // 不锈钢蝶形旋转翅片
                ctx.fillRect(lx - 3, ly - 1.5, 6, 3);
                ctx.fillRect(lx - 1.5, ly - 3, 3, 6);
                ctx.strokeStyle = '#334155';
                ctx.lineWidth = 0.6;
                ctx.strokeRect(lx - 3, ly - 1.5, 6, 3);
            };
            drawTwistLatch(p.x + 2, p.y + p.h * 0.28);
            drawTwistLatch(p.x + 2, p.y + p.h * 0.72);
            drawTwistLatch(p.x + p.w - 2, p.y + p.h * 0.28);
            drawTwistLatch(p.x + p.w - 2, p.y + p.h * 0.72);

            // 弹簧回位重型包胶提手 (Spring-Loaded Heavy-Duty Drop Handles)
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(p.x + p.w / 2 - 9, p.y + 1, 18, 4);
            ctx.fillRect(p.x + p.w / 2 - 9, p.y + p.h - 5, 18, 4);
            ctx.fillStyle = '#475569';
            ctx.fillRect(p.x + p.w / 2 - 7, p.y + 2, 14, 2);
            ctx.fillRect(p.x + p.w / 2 - 7, p.y + p.h - 4, 14, 2);

            // 自动微孔气压平衡阀 (Automatic Gore-Tex Purge Valve)
            ctx.fillStyle = '#0f172a';
            ctx.beginPath();
            ctx.arc(p.x + p.w - 11, p.y + 11, 3.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#eab308';
            ctx.lineWidth = 0.8;
            ctx.stroke();

            // 军用标准油墨喷涂技术标识 (Military Stencil Markings & Placards)
            // 国际危险品 1.1 类火工品/弹药橙黄菱形标
            const hx = p.x + p.w / 2;
            const hy = p.y + 22;
            ctx.fillStyle = '#ea580c';
            ctx.beginPath();
            ctx.moveTo(hx, hy - 6);
            ctx.lineTo(hx + 6, hy);
            ctx.lineTo(hx, hy + 6);
            ctx.lineTo(hx - 6, hy);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 0.8;
            ctx.stroke();
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(hx - 1.5, hy - 1.5, 3, 3);

            // 白/灰军用模板字
            ctx.font = 'bold 6.5px monospace';
            ctx.fillStyle = isOlive ? '#cbd5e1' : '#f1f5f9';
            ctx.fillText(isOlive ? '30MM APFSDS' : 'NATO 120MM', p.x + 8, p.y + p.h / 2 + 8);
            ctx.font = 'bold 5.5px monospace';
            ctx.fillStyle = isOlive ? '#94a3b8' : '#d1d5db';
            ctx.fillText('LOT 4819-B', p.x + 8, p.y + p.h / 2 + 18);
            ctx.fillText('WT: 260KG', p.x + 8, p.y + p.h / 2 + 27);

            // "THIS SIDE UP" 朝上箭头标识
            ctx.font = 'bold 8px monospace';
            ctx.fillStyle = '#e2e8f0';
            ctx.fillText('↑↑', p.x + p.w - 16, p.y + p.h - 10);

            // 高强度工业尼龙棘轮拉紧带 (Heavy-Duty Ratchet Tie-Down Strap)
            ctx.strokeStyle = '#ca8a04';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(p.x + 4, p.y + 14);
            ctx.lineTo(p.x + p.w - 4, p.y + p.h - 14);
            ctx.stroke();
            // 锻钢棘轮收紧器 (Steel Ratchet Tensioner Mechanism)
            ctx.fillStyle = '#f8fafc';
            ctx.fillRect(p.x + p.w / 2 - 4.5, p.y + p.h / 2 - 4.5, 9, 9);
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 1.0;
            ctx.strokeRect(p.x + p.w / 2 - 4.5, p.y + p.h / 2 - 4.5, 9, 9);
            ctx.fillStyle = '#475569';
            ctx.fillRect(p.x + p.w / 2 - 1.5, p.y + p.h / 2 - 3.5, 3, 7);

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isTrainLevel && (p.type === 'deck_tie_down' || lbl.includes('TIE-DOWN') || lbl.includes('地锚') || (lbl.includes('ANCHOR') && lbl.includes('固定')))) {
            // =========================================================================
            // 固定 - 重型D型甲板系固地锚 (Flush-Mounted D-Ring Deck Anchor Lashing Cleat)
            // （高可见性安全警示黄铜/重防腐黄锌表面，绝不与战车军绿混淆）
            // =========================================================================
            ctx.save();
            const cx = p.x + p.w / 2;
            const cy = p.y + p.h / 2;
            const rad = Math.min(p.w, p.h) / 2;

            // 1. 凹入式铸钢底座圆井 (Recessed Circular Steel Deck Pan)
            ctx.fillStyle = '#0f172a';
            ctx.beginPath();
            ctx.arc(cx, cy, rad, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#334155'; // 标准工业暗钢外缘
            ctx.lineWidth = 1.4;
            ctx.stroke();

            // 4颗防腐镀锌外六角底座紧固螺栓 (Heavy Galvanized Hex Bolts)
            ctx.fillStyle = '#cbd5e1'; // 亮银白色
            for (let a = Math.PI / 4; a < Math.PI * 2; a += Math.PI / 2) {
                const bx = cx + Math.cos(a) * (rad - 3);
                const by = cy + Math.sin(a) * (rad - 3);
                ctx.fillRect(bx - 1, by - 1, 2, 2);
            }

            // 2. 锻钢D型卸扣环 (Heavy Forged Steel D-Ring Shackle)
            // 采用标准的工业不锈钢/镀锌色
            const isNorth = p.y < 120;
            ctx.strokeStyle = '#e2e8f0'; // 标准亮钢色
            ctx.lineWidth = 2.6; // 标准工业粗细
            ctx.beginPath();
            if (isNorth) {
                // 朝南开口的D环
                ctx.moveTo(cx - 5.5, cy - 3);
                ctx.lineTo(cx + 5.5, cy - 3);
                ctx.arc(cx, cy - 3, 5.5, 0, Math.PI);
            } else {
                // 朝北开口的D环
                ctx.moveTo(cx - 5.5, cy + 3);
                ctx.lineTo(cx + 5.5, cy + 3);
                ctx.arc(cx, cy + 3, 5.5, Math.PI, 0);
            }
            ctx.stroke();

            // 锻造枢轴压板 (Heavy Weld-On Retaining Pivot Strap)
            // 采用深炭灰不锈钢材质
            ctx.fillStyle = '#475569';
            ctx.fillRect(cx - 4.5, cy - 2.5, 9, 5);
            ctx.strokeStyle = '#1e293b';
            ctx.lineWidth = 1.0;
            ctx.strokeRect(cx - 4.5, cy - 2.5, 9, 5);

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isTrainLevel && (p.type === 'vehicle_deck_chock' || lbl.includes('VEHICLE CHOCK') || lbl.includes('止轮') || (lbl.includes('CHOCK') && lbl.includes('固定')))) {
            // =========================================================================
            // 固定 - 履带重型铸钢止轮锁止器 [口] (Heavy Cast-Steel Track Chock & Deck Anchor Plate)
            // （纯正工业重装风格：深炭灰铸钢底座、加固筋与镀锌锁止销，绝无花哨斜纹）
            // =========================================================================
            ctx.save();
            ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.fillRect(p.x + 2, p.y + 2, p.w, p.h);

            // 1. 重型锻钢底座 (草图中的 [口] 方框安装板)
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#475569';
            ctx.lineWidth = 1.4;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            // 2. 嵌入式铸铁止轮楔形槽 (Recessed Chock Well)
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(p.x + 3, p.y + 3, p.w - 6, p.h - 6);
            ctx.strokeStyle = '#334155';
            ctx.lineWidth = 1.0;
            ctx.strokeRect(p.x + 3, p.y + 3, p.w - 6, p.h - 6);

            // 3. 锻钢防滑双向止退齿 (Serrated Chock Grips)
            ctx.fillStyle = '#475569';
            const toothW = 4;
            for (let tx = p.x + 5; tx < p.x + p.w - 6; tx += toothW + 3) {
                ctx.fillRect(tx, p.y + 4, toothW, p.h - 8);
                ctx.fillStyle = '#64748b';
                ctx.fillRect(tx, p.y + 4, 1.2, p.h - 8);
                ctx.fillStyle = '#475569';
            }

            // 4. 中心重型锁止销轴与不锈钢拉环 (Heavy Turnbuckle Anchor Pin & Steel Shackle)
            ctx.fillStyle = '#020617';
            ctx.fillRect(p.x + p.w / 2 - 4.5, p.y + p.h / 2 - 4.5, 9, 9);
            ctx.strokeStyle = '#e2e8f0';
            ctx.lineWidth = 1.6;
            ctx.strokeRect(p.x + p.w / 2 - 4.5, p.y + p.h / 2 - 4.5, 9, 9);
            ctx.fillStyle = '#cbd5e1';
            ctx.fillRect(p.x + p.w / 2 - 1.5, p.y + p.h / 2 - 1.5, 3, 3);

            ctx.restore();
            drawPropTagLabel(p);

        } else if (isTrainLevel && (p.type === 'flatcar_steel_rails' || lbl.includes('STEEL RAILS') || lbl.includes('WELDED RAILS') || lbl.includes('工字钢轨'))) {
            // =========================================================================
            // 【100%真实铁道长轨装载】：沿平板车纵向平铺的真实工字钢轨与横向承托防腐木枕
            // （绝无托盘包裹，横向多根真实木枕，纵向平铺真实蓝灰/银亮工字钢轨与固定卡钳）
            // =========================================================================
            ctx.save();

            // 1. 横向承托防腐木枕 (横向分布在甲板上的真实木枕，让甲板从中间完全露出)
            const sleeperYs = [p.y + 12, p.y + 44, p.y + 76];
            sleeperYs.forEach(sy => {
                // 木枕投影
                ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
                ctx.fillRect(p.x + 3, sy + 2, p.w - 6, 12);

                // 杂酚油焦油深褐木色
                let sGrad = ctx.createLinearGradient(p.x, sy, p.x, sy + 12);
                sGrad.addColorStop(0, '#5c3a21');
                sGrad.addColorStop(0.5, '#3d2413');
                sGrad.addColorStop(1, '#4e301a');
                ctx.fillStyle = sGrad;
                ctx.beginPath();
                ctx.roundRect(p.x + 2, sy, p.w - 4, 12, 1.5);
                ctx.fill();

                ctx.strokeStyle = '#26150a';
                ctx.lineWidth = 1.0;
                ctx.stroke();

                // 木纹裂痕 (Checks)
                ctx.strokeStyle = '#24140a';
                ctx.lineWidth = 0.8;
                ctx.beginPath();
                ctx.moveTo(p.x + 10, sy + 3.5); ctx.lineTo(p.x + p.w - 12, sy + 3.5);
                ctx.moveTo(p.x + 22, sy + 8.5); ctx.lineTo(p.x + p.w - 20, sy + 8.5);
                ctx.stroke();

                // 两端银亮镀锌S型防裂铁钉
                ctx.fillStyle = '#cbd5e1';
                ctx.fillRect(p.x + 4, sy + 3, 2, 6);
                ctx.fillRect(p.x + p.w - 6, sy + 3, 2, 6);
            });

            // 2. 纵向长钢轨 (2条主轨 + 2条备轨，真实的工字钢截面与银白轮轨磨耗镜面光泽)
            const railXs = [p.x + 18, p.x + 42, p.x + 66, p.x + 90];
            railXs.forEach((rx, idx) => {
                // (A) 宽展轨底板 (Base Flange - 轧制深蓝灰 #334155)
                ctx.fillStyle = '#1e293b';
                ctx.fillRect(rx - 7, p.y - 4, 14, p.h + 8);
                ctx.strokeStyle = '#0f172a';
                ctx.lineWidth = 0.8;
                ctx.strokeRect(rx - 7, p.y - 4, 14, p.h + 8);

                // (B) 竖向轨腰 (Web - 工业钢灰 #475569)
                ctx.fillStyle = '#475569';
                ctx.fillRect(rx - 3, p.y - 4, 6, p.h + 8);

                // (C) 轨头顶面镜面磨光接触带 (Polished Rail Crown - 顶部银亮高光 #cbd5e1 / #ffffff)
                ctx.fillStyle = '#cbd5e1';
                ctx.fillRect(rx - 1.8, p.y - 4, 3.6, p.h + 8);
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(rx - 0.7, p.y - 4, 1.4, p.h + 8);

                // (D) 钢轨端头冲孔与倒角
                [p.y + 2, p.y + p.h - 2].forEach(pyHole => {
                    ctx.fillStyle = '#020617';
                    ctx.beginPath();
                    ctx.arc(rx, pyHole, 1.6, 0, Math.PI * 2);
                    ctx.fill();
                });
            });

            // 3. 重型锻钢轨底弹条固定扣件 (Pandrol Rail Fasteners & Tie Plates)
            sleeperYs.forEach(sy => {
                railXs.forEach(rx => {
                    // 铸铁垫板 (Tie Plate)
                    ctx.fillStyle = '#1e293b';
                    ctx.fillRect(rx - 9, sy + 1, 18, 10);
                    ctx.strokeStyle = '#0f172a';
                    ctx.lineWidth = 0.6;
                    ctx.strokeRect(rx - 9, sy + 1, 18, 10);

                    // 镀锌弹条与方头螺栓 (E-Clip & Spike)
                    ctx.fillStyle = '#e2e8f0';
                    ctx.fillRect(rx - 8, sy + 3, 2.5, 6);
                    ctx.fillRect(rx + 5.5, sy + 3, 2.5, 6);
                });
            });

            ctx.restore();
            drawPropTagLabel(p);

        } else if (p.type === 'rail_maintenance_bars' || lbl.includes('CLAW BARS') || lbl.includes('TOOL CHEST') || lbl.includes('起钉爪') || lbl.includes('工具箱')) {
            // =========================================================================
            // 【列车特装：超写实一体化应急工具备品箱】(Train Emergency Tool Chest & Cabinet)
            // （高物理质感不锈钢包角、重度磨损防锈漆、双侧机械张紧锁扣、黄黑斜纹警示以及五格EVA精细工具凹槽）
            // =========================================================================
            ctx.save();
            
            // 1. 地面重工业环境阴影
            ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
            ctx.fillRect(p.x + 4, p.y + 4, p.w, p.h);

            // 2. 备品箱钢质外壳 (Heavy Duty Corrugated Industrial Steel Shell)
            // 采用经典的防锈重工业安全红及防潮涂层，拉丝质感
            let boxGrad = ctx.createLinearGradient(p.x, p.y, p.x + p.w, p.y);
            boxGrad.addColorStop(0, '#7f1d1d');   // 左侧阴影
            boxGrad.addColorStop(0.2, '#dc2626'); // 受光面高反光红
            boxGrad.addColorStop(0.5, '#b91c1c'); // 中部红
            boxGrad.addColorStop(0.8, '#991b1b'); // 右侧过渡
            boxGrad.addColorStop(1, '#450a0a');   // 右侧深色折角
            ctx.fillStyle = boxGrad;
            ctx.beginPath();
            ctx.roundRect(p.x, p.y, p.w, p.h, 3);
            ctx.fill();

            // 3. 门扉冲压防变形折筋 (Pressed Steel Reinforcement Ridges)
            ctx.lineWidth = 2.0;
            const ribSpacing = p.w / 10;
            for (let rx = p.x + ribSpacing; rx < p.x + p.w - 5; rx += ribSpacing) {
                // 暗面折痕
                ctx.strokeStyle = '#3b0712';
                ctx.beginPath();
                ctx.moveTo(rx, p.y + 2);
                ctx.lineTo(rx, p.y + p.h - 2);
                ctx.stroke();
                // 亮面反射高光线
                ctx.strokeStyle = '#fca5a5';
                ctx.beginPath();
                ctx.moveTo(rx - 1.0, p.y + 2);
                ctx.lineTo(rx - 1.0, p.y + p.h - 2);
                ctx.stroke();
            }

            // 4. 黄黑相间高能见度安全警戒带 (Railway-Grade Warning Chevrons)
            const stripeW = 10;
            const drawWarningBand = (bx) => {
                ctx.save();
                ctx.beginPath();
                ctx.rect(bx, p.y + 3, stripeW, p.h - 6);
                ctx.clip();
                ctx.fillStyle = '#facc15'; // 亮警示黄
                ctx.fillRect(bx, p.y + 3, stripeW, p.h - 6);
                ctx.strokeStyle = '#18181b'; // 工业黑
                ctx.lineWidth = 3.0;
                for (let offset = -10; offset < p.h + 10; offset += 7) {
                    ctx.beginPath();
                    ctx.moveTo(bx, p.y + offset);
                    ctx.lineTo(bx + stripeW, p.y + offset + stripeW);
                    ctx.stroke();
                }
                ctx.restore();
            };
            drawWarningBand(p.x + 5);
            drawWarningBand(p.x + p.w - 15);

            // 5. 铸铁不锈钢固定包角与定位钢栓 (Reinforced Steel Corner Brackets & Rivets)
            ctx.strokeStyle = '#374151'; 
            ctx.lineWidth = 1.2;
            ctx.strokeRect(p.x + 1.5, p.y + 1.5, p.w - 3, p.h - 3);

            // 四角不锈钢防撞铆钉
            const rivets = [
                {x: p.x + 7, y: p.y + 7}, {x: p.x + 7, y: p.y + p.h - 7},
                {x: p.x + p.w - 7, y: p.y + 7}, {x: p.x + p.w - 7, y: p.y + p.h - 7},
                {x: p.x + p.w/2 - 20, y: p.y + 3.5}, {x: p.x + p.w/2 + 20, y: p.y + 3.5},
                {x: p.x + p.w/2 - 20, y: p.y + p.h - 3.5}, {x: p.x + p.w/2 + 20, y: p.y + p.h - 3.5}
            ];
            ctx.fillStyle = '#e2e8f0'; // 银色金属光泽
            ctx.strokeStyle = '#020617';
            ctx.lineWidth = 0.5;
            rivets.forEach(r => {
                ctx.beginPath();
                ctx.arc(r.x, r.y, 1.4, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
            });

            // 6. 箱门中央双金属紧固锁扣 (Toggle Latch Assemblies)
            const latchPositions = [p.x + p.w * 0.32, p.x + p.w * 0.68];
            latchPositions.forEach(lx => {
                // 底座扣板
                ctx.fillStyle = '#4b5563';
                ctx.fillRect(lx - 4, p.y - 1, 8, 3.5);
                ctx.strokeRect(lx - 4, p.y - 1, 8, 3.5);
                // 挂锁吊环
                ctx.strokeStyle = '#9ca3af';
                ctx.lineWidth = 0.8;
                ctx.strokeRect(lx - 2, p.y - 3, 4, 3);
                // 下锁舌
                ctx.fillStyle = '#1f2937';
                ctx.fillRect(lx - 4, p.y + p.h - 3, 8, 4.5);
                ctx.strokeRect(lx - 4, p.y + p.h - 3, 8, 4.5);
            });

            // 7. 做旧：重度铁路焦煤粉尘、油污痕迹 (Grease, Dirt & Rust Scrapes)
            ctx.fillStyle = 'rgba(15, 23, 42, 0.5)'; // 深色泥煤油渍
            ctx.beginPath();
            ctx.arc(p.x + p.w * 0.25, p.y + p.h * 0.3, 6, 0, Math.PI * 2);
            ctx.arc(p.x + p.w * 0.75, p.y + p.h * 0.7, 7, 0, Math.PI * 2);
            ctx.fill();
            // 刮擦露出银白金属底色
            ctx.strokeStyle = '#f1f5f9';
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(p.x + p.w * 0.48, p.y + 10);
            ctx.lineTo(p.x + p.w * 0.52, p.y + 14);
            ctx.moveTo(p.x + p.w * 0.15, p.y + p.h - 12);
            ctx.lineTo(p.x + p.w * 0.18, p.y + p.h - 15);
            ctx.stroke();

            // 8. 钢制铭牌标识文字 (Industrial Equipment Label removed to prevent overflow)

            // =========================================================================
            // 9. 内部高精度五格模切高密度 EVA 泡棉工具收纳托盘 (5-Slot Precision Molded Shadow Tray)
            // =========================================================================
            const ty = p.y + 11;
            const th = p.h - 20;
            const tx = p.x + 18;
            const tw = p.w - 36;
            
            ctx.fillStyle = '#09090b'; // EVA 泡棉深黑底色
            ctx.fillRect(tx, ty, tw, th);
            // 托盘下凹立体暗影
            let trayShad = ctx.createLinearGradient(tx, ty, tx, ty + 4);
            trayShad.addColorStop(0, 'rgba(0,0,0,0.9)');
            trayShad.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = trayShad;
            ctx.fillRect(tx, ty, tw, 4);

            // =========================================================================
            // 10. 五格备品工具微缩绘制
            // =========================================================================
            const slotCount = 5;
            const slotW = tw / slotCount;

            for (let i = 0; i < slotCount; i++) {
                const sx = tx + i * slotW;
                const sy = ty;
                const sw = slotW;
                const sh = th;

                // 绘制卡槽内切暗角
                ctx.fillStyle = '#020617';
                ctx.fillRect(sx + 3, sy + 3, sw - 6, sh - 6);

                if (i === 0) {
                    // -----------------------------------------------------------------
                    // [1/5 撬棍格 (Carbon Steel Railroad Claw Bar)]
                    // -----------------------------------------------------------------
                    const barX = sx + sw/2;
                    // 起钉撬棍主体 (重型发蓝碳钢涂层)
                    let barGrad = ctx.createLinearGradient(barX - 2, sy, barX + 2, sy);
                    barGrad.addColorStop(0, '#1e3a8a');
                    barGrad.addColorStop(0.3, '#3b82f6');
                    barGrad.addColorStop(1, '#172554');
                    ctx.fillStyle = barGrad;
                    ctx.fillRect(barX - 1.5, sy + 6, 3, sh - 14);

                    // 撬棍高光折边
                    ctx.fillStyle = '#93c5fd';
                    ctx.fillRect(barX - 0.7, sy + 6, 0.7, sh - 14);

                    // 尾部扁平斜向起钉爪 (Beveled Claw Tip)
                    let tipGrad = ctx.createLinearGradient(barX - 2, sy, barX + 2, sy);
                    tipGrad.addColorStop(0, '#64748b');
                    tipGrad.addColorStop(1, '#cbd5e1');
                    ctx.fillStyle = tipGrad;
                    ctx.beginPath();
                    ctx.moveTo(barX - 2.5, sy + sh - 8);
                    ctx.lineTo(barX + 2.5, sy + sh - 8);
                    ctx.lineTo(barX + 1.2, sy + sh - 3);
                    ctx.lineTo(barX - 1.2, sy + sh - 3);
                    ctx.closePath();
                    ctx.fill();

                    // 顶端鹅颈弯头双爪 (Gooseneck Hammer Head End)
                    ctx.strokeStyle = '#94a3b8';
                    ctx.lineWidth = 2.0;
                    ctx.beginPath();
                    ctx.moveTo(barX, sy + 8);
                    ctx.quadraticCurveTo(barX - 2.5, sy + 4, barX - 1.5, sy + 2);
                    ctx.stroke();

                } else if (i === 1) {
                    // -----------------------------------------------------------------
                    // [2/5 千斤顶格 (Miniature Simplex Mechanical Rack Jack)]
                    // -----------------------------------------------------------------
                    const jx = sx + sw/2;
                    // 千斤顶黑色高硬度淬火齿条
                    ctx.fillStyle = '#1e293b';
                    ctx.fillRect(jx - 2, sy + 4, 4, sh - 10);
                    // 齿条棘齿细节
                    ctx.fillStyle = '#0f172a';
                    for (let gy = sy + 6; gy < sy + sh - 8; gy += 3) {
                        ctx.fillRect(jx - 1.5, gy, 3, 1.0);
                    }

                    // 铸铁暗黄主油缸/齿条外壳
                    let bodyGrad = ctx.createLinearGradient(jx - 5, sy, jx + 5, sy);
                    bodyGrad.addColorStop(0, '#d97706'); // 铸铁暗黄
                    bodyGrad.addColorStop(0.5, '#f59e0b');
                    bodyGrad.addColorStop(1, '#78350f');
                    ctx.fillStyle = bodyGrad;
                    ctx.beginPath();
                    ctx.roundRect(jx - 4.5, sy + 10, 9, sh - 16, 1.5);
                    ctx.fill();
                    ctx.strokeStyle = '#451a03';
                    ctx.lineWidth = 0.5;
                    ctx.stroke();

                    // 下底承重托爪 (Lifting Toe)
                    ctx.fillStyle = '#0f172a';
                    ctx.fillRect(jx - 6, sy + sh - 10, 3, 4);

                } else if (i === 2) {
                    // -----------------------------------------------------------------
                    // [3/5 工兵铲格 (NATO Tactical Tri-fold Shovel)]
                    // -----------------------------------------------------------------
                    const sx_c = sx + sw/2;
                    // 哑光橄榄绿折叠铲面 (Spade Blade)
                    let spadeGrad = ctx.createLinearGradient(sx_c - 6, sy, sx_c + 6, sy);
                    spadeGrad.addColorStop(0, '#2d3a2c');
                    spadeGrad.addColorStop(0.5, '#4c5f4a');
                    spadeGrad.addColorStop(1, '#1b241a');
                    ctx.fillStyle = spadeGrad;
                    ctx.beginPath();
                    ctx.moveTo(sx_c - 5, sy + 4);
                    ctx.lineTo(sx_c + 5, sy + 4);
                    ctx.lineTo(sx_c + 6, sy + 11);
                    ctx.lineTo(sx_c, sy + 16); // 铲尖
                    ctx.lineTo(sx_c - 6, sy + 11);
                    ctx.closePath();
                    ctx.fill();

                    // 铲面凹凸加强筋线
                    ctx.strokeStyle = '#141a13';
                    ctx.lineWidth = 0.6;
                    ctx.beginPath();
                    ctx.moveTo(sx_c - 2.5, sy + 5);
                    ctx.lineTo(sx_c - 2.5, sy + 11);
                    ctx.moveTo(sx_c + 2.5, sy + 5);
                    ctx.lineTo(sx_c + 2.5, sy + 11);
                    ctx.stroke();

                    // 铲柄固定套管
                    ctx.fillStyle = '#94a3b8';
                    ctx.fillRect(sx_c - 2, sy + 16, 4, 3.5);

                    // 折叠铝制手柄 (Handle Base)
                    ctx.strokeStyle = '#475569';
                    ctx.lineWidth = 1.4;
                    ctx.beginPath();
                    ctx.moveTo(sx_c, sy + 19);
                    ctx.lineTo(sx_c, sy + sh - 5);
                    ctx.stroke();

                } else if (i === 3) {
                    // -----------------------------------------------------------------
                    // [4/5 大锤与备用铁钉格 (Spike Maul & Extra Track Spikes)]
                    // -----------------------------------------------------------------
                    const mx = sx + sw/2;
                    // 山核桃木大锤柄 (Hickory Handle)
                    let hndGrad = ctx.createLinearGradient(mx - 1, sy, mx + 1, sy);
                    hndGrad.addColorStop(0, '#78350f');
                    hndGrad.addColorStop(0.5, '#f59e0b');
                    hndGrad.addColorStop(1, '#451a03');
                    ctx.fillStyle = hndGrad;
                    ctx.fillRect(mx - 0.9, sy + 12, 1.8, sh - 17);

                    // 狭长铸钢大锤头 (AREMA Narrow Forged Maul Head)
                    let headGrad = ctx.createLinearGradient(mx - 6, sy, mx + 6, sy);
                    headGrad.addColorStop(0, '#334155');
                    headGrad.addColorStop(0.5, '#64748b');
                    headGrad.addColorStop(1, '#0f172a');
                    ctx.fillStyle = headGrad;
                    ctx.fillRect(mx - 5.5, sy + 5, 11, 4.5);
                    ctx.strokeStyle = '#020617';
                    ctx.lineWidth = 0.5;
                    ctx.strokeRect(mx - 5.5, sy + 5, 11, 4.5);

                    // 备用长道钉槽 (Extra Heavy Spikes in slot)
                    ctx.fillStyle = '#334155';
                    ctx.fillRect(mx - 5, sy + sh - 8, 2, 4);
                    ctx.fillRect(mx - 1, sy + sh - 8, 2, 4);
                    ctx.fillRect(mx + 3, sy + sh - 8, 2, 4);

                } else if (i === 4) {
                    // -----------------------------------------------------------------
                    // [5/5 双头棘轮/梅花扳手格 (Chrome Vanadium Wrenches)]
                    // -----------------------------------------------------------------
                    const wx = sx + sw/2;
                    // 镜面金属质感柄身 (Mirror Finish Shaft)
                    let wGrad = ctx.createLinearGradient(wx - 1, sy, wx + 1, sy);
                    wGrad.addColorStop(0, '#f8fafc');
                    wGrad.addColorStop(0.4, '#cbd5e1');
                    wGrad.addColorStop(1, '#64748b');
                    ctx.fillStyle = wGrad;
                    ctx.fillRect(wx - 1.0, sy + 6, 2.0, sh - 13);

                    // 两头咬合开口 (Polished Wrench Ends)
                    ctx.fillStyle = '#94a3b8';
                    ctx.strokeStyle = '#1e293b';
                    ctx.lineWidth = 0.5;

                    // 顶部开口端
                    ctx.beginPath();
                    ctx.arc(wx, sy + 6, 3, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();
                    ctx.fillStyle = '#020617';
                    ctx.beginPath();
                    ctx.arc(wx, sy + 5.0, 1.2, 0, Math.PI * 2);
                    ctx.fill();

                    // 底部梅花端
                    ctx.fillStyle = '#cbd5e1';
                    ctx.beginPath();
                    ctx.arc(wx, sy + sh - 7, 3, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();
                    ctx.fillStyle = '#020617';
                    ctx.beginPath();
                    ctx.arc(wx, sy + sh - 7, 1.2, 0, Math.PI * 2);
                    ctx.fill();
                }
            }

            ctx.restore();
            drawPropTagLabel(p);

        } else if (p.type === 'maintenance_supplies' || lbl.includes('MAINTENANCE SUPPLIES') || lbl.includes('整备物资') || lbl.includes('备品物资')) {
            // =========================================================================
            // 【列车特装：超写实工程整备备品物资组】 (Railway Maintenance Supplies & Spares Pack)
            // （包含：不锈钢高压气体阻燃瓶、重型高压液压管卷盘、防爆安全储存油桶、道砟轨枕垫木组）
            // =========================================================================
            ctx.save();
            // 地面阴影
            ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
            ctx.fillRect(p.x + 4, p.y + 4, p.w, p.h);

            // A) 1个重型高压气体钢瓶 (Steel Gas Cylinder - 卧式摆放并由木制鞍座托架固定)
            const cylX = p.x + 8;
            const cylY = p.y + 6;
            const cylW = p.w * 0.45;
            const cylH = 15;
            
            // 木质托架鞍座 (Saddle Cribbing)
            ctx.fillStyle = '#78350f';
            ctx.fillRect(cylX + 4, cylY + cylH - 2, 8, 4);
            ctx.fillRect(cylX + cylW - 12, cylY + cylH - 2, 8, 4);

            // 钢瓶瓶身 (高强度合金灰)
            let cylGrad = ctx.createLinearGradient(cylX, cylY, cylX, cylY + cylH);
            cylGrad.addColorStop(0, '#64748b');
            cylGrad.addColorStop(0.3, '#94a3b8');
            cylGrad.addColorStop(1, '#334155');
            ctx.fillStyle = cylGrad;
            ctx.beginPath();
            ctx.roundRect(cylX, cylY, cylW, cylH, 3);
            ctx.fill();

            // 瓶身防撞加强圈与压力表 (Cylinder Rings & Dial Gauge)
            ctx.strokeStyle = '#1e293b';
            ctx.lineWidth = 1.0;
            ctx.strokeRect(cylX, cylY, cylW, cylH);
            ctx.fillStyle = '#cbd5e1';
            ctx.fillRect(cylX + 8, cylY - 0.5, 2, cylH + 1);
            ctx.fillRect(cylX + cylW - 10, cylY - 0.5, 2, cylH + 1);

            // 纯铜控制阀门与调节器 (Brass Valve Assembly)
            let brassGrad = ctx.createLinearGradient(cylX + cylW, cylY + 4, cylX + cylW + 4, cylY + 12);
            brassGrad.addColorStop(0, '#f59e0b');
            brassGrad.addColorStop(1, '#b45309');
            ctx.fillStyle = brassGrad;
            ctx.fillRect(cylX + cylW, cylY + 5, 4, 6);
            ctx.beginPath();
            ctx.arc(cylX + cylW + 4, cylY + 8, 2, 0, Math.PI*2);
            ctx.fill();

            // B) 重型高压液压软管卷盘 (Heavy Hydraulic Hose Reel)
            const reelX = p.x + p.w * 0.55;
            const reelY = p.y + 4;
            const reelSize = p.h - 8;

            // 卷盘钢架底座
            ctx.strokeStyle = '#475569';
            ctx.lineWidth = 2.0;
            ctx.beginPath();
            ctx.moveTo(reelX, reelY + reelSize);
            ctx.lineTo(reelX + reelSize, reelY + reelSize);
            ctx.moveTo(reelX + reelSize / 2, reelY + reelSize);
            ctx.lineTo(reelX + reelSize / 2, reelY + reelSize / 2);
            ctx.stroke();

            // 黑色耐油液压软管圈束 (Coiled Rubber Hoses)
            ctx.fillStyle = '#0f172a';
            ctx.beginPath();
            ctx.arc(reelX + reelSize / 2, reelY + reelSize / 2, reelSize / 2 - 2, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#1e293b';
            ctx.lineWidth = 1.5;
            ctx.stroke();

            // 软管层叠同心螺旋纹
            ctx.strokeStyle = '#334155';
            ctx.lineWidth = 1.0;
            for (let r = 4; r < reelSize / 2 - 2; r += 3.5) {
                ctx.beginPath();
                ctx.arc(reelX + reelSize / 2, reelY + reelSize / 2, r, 0, Math.PI * 2);
                ctx.stroke();
            }

            // 镀锌锁紧分配阀阀头 (Polished Fittings)
            ctx.fillStyle = '#cbd5e1';
            ctx.fillRect(reelX + reelSize/2 - 2, reelY + 1, 4, 3);
            ctx.fillStyle = '#ef4444'; // 红色截止旋钮
            ctx.beginPath();
            ctx.arc(reelX + reelSize/2, reelY + 1, 1.5, 0, Math.PI * 2);
            ctx.fill();

            // C) 1个重工业防爆机修储油桶 (Heavy Industrial Explosion-Proof Jerrycan)
            const canX = p.x + 8;
            const canY = p.y + 26;
            const canW = 18;
            const canH = p.h - 32;

            // 鲜红防爆防锈涂装 (Safety Red Paint)
            let canGrad = ctx.createLinearGradient(canX, canY, canX + canW, canY);
            canGrad.addColorStop(0, '#b91c1c');
            canGrad.addColorStop(0.3, '#ef4444');
            canGrad.addColorStop(1, '#7f1d1d');
            ctx.fillStyle = canGrad;
            ctx.beginPath();
            ctx.roundRect(canX, canY, canW, canH, 2);
            ctx.fill();
            ctx.strokeStyle = '#450a0a';
            ctx.lineWidth = 1.0;
            ctx.strokeRect(canX, canY, canW, canH);

            // 冲压十字筋 (Stamped Cross-X Ridge)
            ctx.strokeStyle = '#991b1b';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(canX + 3, canY + 3);
            ctx.lineTo(canX + canW - 3, canY + canH - 3);
            ctx.moveTo(canX + canW - 3, canY + 3);
            ctx.lineTo(canX + 3, canY + canH - 3);
            ctx.stroke();

            // 镀铬提手与金属排气孔螺塞 (Chrome Handles & Breather Cap)
            ctx.strokeStyle = '#94a3b8';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(canX + 4, canY);
            ctx.lineTo(canX + 4, canY - 2);
            ctx.lineTo(canX + canW - 4, canY - 2);
            ctx.lineTo(canX + canW - 4, canY);
            ctx.stroke();
            // 黄色加油口塞 (Yellow Brass Spout Cap)
            ctx.fillStyle = '#eab308';
            ctx.fillRect(canX + canW - 6, canY - 3.5, 3.5, 2);

            // D) 实木重型轨枕缓冲垫木组 (Heavy Wooden Cribbing Blocks)
            const blockX = p.x + 30;
            const blockY = p.y + 28;
            const blockW = p.w * 0.20;
            const blockH = 14;

            let woodGrad = ctx.createLinearGradient(blockX, blockY, blockX, blockY + blockH);
            woodGrad.addColorStop(0, '#d97706');
            woodGrad.addColorStop(0.5, '#b45309');
            woodGrad.addColorStop(1, '#78350f');
            ctx.fillStyle = woodGrad;
            ctx.beginPath();
            ctx.roundRect(blockX, blockY, blockW, blockH, 1.5);
            ctx.fill();
            ctx.strokeStyle = '#451a03';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(blockX, blockY, blockW, blockH);

            // 木材横向年轮纤维纹理
            ctx.strokeStyle = '#78350f';
            ctx.lineWidth = 0.6;
            ctx.beginPath();
            ctx.moveTo(blockX + 2, blockY + 4); ctx.lineTo(blockX + blockW - 2, blockY + 4);
            ctx.moveTo(blockX + 2, blockY + 10); ctx.lineTo(blockX + blockW - 2, blockY + 10);
            ctx.stroke();

            ctx.restore();
            drawPropTagLabel(p);

        } else if (p.type === 'rail_track_jacks' || lbl.includes('TRACK JACKS') || lbl.includes('起道机')) {
            // =========================================================================
            // 【100%真实铁道起重设备】：写实单体起道机（Simplex 齿条起道机 + 工业便携液压起道机）
            // （绝无托盘包裹，真实硬核工业设备单体，沉稳工业暗黄色与深红色）
            // =========================================================================
            ctx.save();

            // --- (A) 真实 Simplex 机械齿条式起道机 (Simplex Mechanical Rack Jack) ---
            // 工业暗黄/铸铁黑机体 + 黑色淬火齿条 + 底部低位轨底托爪
            const rjX = p.x + 4;
            const rjY = p.y + 6;

            // 投影
            ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.fillRect(rjX + 2, rjY + 2, 20, 42);

            // 黑色淬火方齿条立柱 (Hardened Notch Rack)
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(rjX + 7, rjY - 4, 7, 12);
            ctx.strokeStyle = '#475569';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(rjX + 7, rjY - 4, 7, 12);
            // 顶端承重托盘
            ctx.fillStyle = '#94a3b8';
            ctx.fillRect(rjX + 5, rjY - 6, 11, 2.5);

            // 工业安全暗黄铸铁机体 (Industrial Ochre Cast Iron Body)
            let yGrad = ctx.createLinearGradient(rjX, rjY, rjX + 20, rjY);
            yGrad.addColorStop(0, '#eab308');
            yGrad.addColorStop(0.5, '#ca8a04');
            yGrad.addColorStop(1, '#a16207');
            ctx.fillStyle = yGrad;
            ctx.beginPath();
            ctx.roundRect(rjX + 2, rjY + 6, 17, 34, 2);
            ctx.fill();
            ctx.strokeStyle = '#713f12';
            ctx.lineWidth = 1.0;
            ctx.stroke();

            // 底部伸出的低位轨底托爪 (Lifting Toe)
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(rjX - 3, rjY + 32, 6, 8);
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 0.6;
            ctx.strokeRect(rjX - 3, rjY + 32, 6, 8);

            // 侧向插杆棘轮套筒 (Ratchet Lever Socket)
            ctx.fillStyle = '#f8fafc';
            ctx.fillRect(rjX + 18, rjY + 16, 5, 6);
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 0.6;
            ctx.strokeRect(rjX + 18, rjY + 16, 5, 6);

            // 机身标牌 (SIMPLEX 5-TON)
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(rjX + 5, rjY + 13, 11, 4.5);

            // --- (B) 真实便携液压立式起道机 (Hydraulic Railroad Toe Jack) ---
            // 工业深红圆柱油缸 + 镀铬镜面活塞杆 + 黄铜旋钮
            const hjX = p.x + 32;
            const hjY = p.y + 8;

            // 投影
            ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.fillRect(hjX + 2, hjY + 2, 18, 40);

            // 镜面镀铬银白活塞杆 (Chrome Piston)
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(hjX + 5, hjY - 3, 8, 9);
            ctx.strokeStyle = '#cbd5e1';
            ctx.lineWidth = 0.6;
            ctx.strokeRect(hjX + 5, hjY - 3, 8, 9);

            // 工业深红主油缸 (Red Cylindrical Body)
            let rGrad = ctx.createLinearGradient(hjX, hjY, hjX + 18, hjY);
            rGrad.addColorStop(0, '#ef4444');
            rGrad.addColorStop(0.3, '#dc2626');
            rGrad.addColorStop(1, '#991b1b');
            ctx.fillStyle = rGrad;
            ctx.beginPath();
            ctx.roundRect(hjX + 2, hjY + 6, 14, 32, 2);
            ctx.fill();
            ctx.strokeStyle = '#7f1d1d';
            ctx.lineWidth = 1.0;
            ctx.stroke();

            // 底部起道爪
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(hjX - 2, hjY + 30, 5, 8);

            // 黄铜泄压旋钮 (Brass Release Valve)
            ctx.fillStyle = '#f59e0b';
            ctx.fillRect(hjX + 15, hjY + 20, 4, 4);

            ctx.restore();
            drawPropTagLabel(p);

        } else if (p.type === 'tactical_entrenching_shovels' || lbl.includes('E-TOOLS') || lbl.includes('工兵铲')) {
            // =========================================================================
            // 【100%真实铁道工装】：写实单兵三折工兵铲 + 铁道方头道钉补给桶
            // （绝无托盘包裹，真实工兵铲折叠结构与黑铁铸造道钉）
            // =========================================================================
            ctx.save();

            // --- (A) 真实北约军规三折便携工兵铲 (NATO Tri-Fold Entrenching Tool) ---
            const etX = p.x + 4;
            const etY = p.y + 10;

            // 投影
            ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.fillRect(etX + 2, etY + 2, 22, 36);

            // 战术哑光橄榄绿铲头 (Olive Drab Spade Head)
            ctx.fillStyle = '#3f4f3e';
            ctx.beginPath();
            ctx.moveTo(etX + 3, etY + 2);
            ctx.lineTo(etX + 19, etY + 2);
            ctx.lineTo(etX + 22, etY + 12);
            ctx.lineTo(etX + 19, etY + 19);
            ctx.lineTo(etX + 3, etY + 19);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#1e281d';
            ctx.lineWidth = 1.0;
            ctx.stroke();

            // 单侧根锯齿割刀 (Silver Root-Saw Serrations)
            ctx.fillStyle = '#cbd5e1';
            for (let sx = etX + 5; sx < etX + 18; sx += 3) {
                ctx.fillRect(sx, etY + 1, 1.4, 2);
            }

            // 铝合金滚花折叠锁紧套管 (Knurled Locking Collar)
            ctx.fillStyle = '#94a3b8';
            ctx.fillRect(etX + 8, etY + 19, 6, 5);
            ctx.strokeStyle = '#475569';
            ctx.lineWidth = 0.6;
            ctx.strokeRect(etX + 8, etY + 19, 6, 5);

            // 黑色钢管三角形折叠握把 (Triangular D-Grip)
            ctx.strokeStyle = '#1e293b';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(etX + 11, etY + 24);
            ctx.lineTo(etX + 4, etY + 30);
            ctx.lineTo(etX + 4, etY + 42);
            ctx.lineTo(etX + 18, etY + 42);
            ctx.lineTo(etX + 18, etY + 30);
            ctx.closePath();
            ctx.stroke();

            // --- (B) 真实铁道方头道钉收纳金属桶 (Spike Keg / Bucket) ---
            const kegX = p.x + 32;
            const kegY = p.y + 14;

            // 投影
            ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.beginPath();
            ctx.arc(kegX + 10, kegY + 16, 11, 0, Math.PI * 2);
            ctx.fill();

            // 镀锌钢桶圆形桶身
            let kGrad = ctx.createRadialGradient(kegX + 8, kegY + 12, 2, kegX + 10, kegY + 14, 11);
            kGrad.addColorStop(0, '#94a3b8');
            kGrad.addColorStop(0.7, '#64748b');
            kGrad.addColorStop(1, '#334155');
            ctx.fillStyle = kGrad;
            ctx.beginPath();
            ctx.arc(kegX + 10, kegY + 14, 10, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 1.0;
            ctx.stroke();

            // 桶内堆满的真实铁道黑铁方头道钉 (Track Spikes)
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(kegX + 5, kegY + 8, 3, 7);
            ctx.fillRect(kegX + 10, kegY + 7, 3, 7);
            ctx.fillRect(kegX + 7, kegY + 12, 7, 3);
            ctx.fillRect(kegX + 12, kegY + 13, 3, 6);
            // 道钉方凸头银光
            ctx.fillStyle = '#cbd5e1';
            ctx.fillRect(kegX + 4, kegY + 8, 4, 2.5);
            ctx.fillRect(kegX + 9, kegY + 7, 4, 2.5);
            ctx.fillRect(kegX + 6, kegY + 13, 2.5, 4);

            ctx.restore();
            drawPropTagLabel(p);

        } else {
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#00FF66';
            ctx.lineWidth = 1.2;
            ctx.strokeRect(p.x, p.y, p.w, p.h);

            drawPropTagLabel(p);
        }
        ctx.restore();
    });
}
export { drawProps, drawAllPropLabels };
