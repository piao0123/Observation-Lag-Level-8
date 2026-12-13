// engine-draw-world.js — 世界/障碍/武器HUD/角色绘制（从 engine.js 拆出，2026-12-12）
// 共享状态与辅助函数仍由 engine.js 持有，这里通过 import live binding 读取。
import { setCtx, L78_RELOAD_FRAMES_MAP, WEAPONS, __l78AmmoGet, __l78ReloadTimer, __l78ReloadWeaponId, __l78Reloading, arcToPolygon, blindActive, ctx, currentFrameCount, currentWeapon, dropItems, ensureObstacleBBox, gateAlarmCooldown, getCurrentLevelId, height, inBlindZone, isKillstreakSupportedLevel, isObjectRevealed, level0InfiniteBlindTimer, level0MgAmmo, level0StreakCount, level0UavAmmo, levelManager, mouse, player, securityGates, traps, unlockedWeapons, width } from './engine.js';
function drawTraps() {
    traps.forEach(t => {
        if (typeof isObjectRevealed === 'function' && !isObjectRevealed(t.x, t.y, 1, 1)) {
            return;
        }
        ctx.save();
        // Outer pulsing ring
        t.pulseTimer += 0.08;
        const pulseRadius = 10 + Math.sin(t.pulseTimer) * 5;
        ctx.strokeStyle = 'rgba(255, 102, 0, 0.7)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(t.x, t.y, pulseRadius, 0, Math.PI * 2);
        ctx.stroke();

        // Inner solid core
        ctx.fillStyle = '#FF6600';
        ctx.shadowColor = '#FF6600';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(t.x, t.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    });
}

function drawRealisticVolcano(ctx, obs) {
    const time = Date.now() * 0.001;
    let cx = 0, cy = 0;
    if (obs.points && obs.points.length > 0) {
        obs.points.forEach(p => { cx += p.x; cy += p.y; });
        cx /= obs.points.length;
        cy /= obs.points.length;
    } else {
        cx = 1580; cy = 480;
    }

    ctx.save();
    ctx.translate(cx, cy);

    // 1. 山体黑曜石崖壁与剖面多边形底座 (Obsidian Basalt Mountain Base)
    ctx.fillStyle = '#0a0d14';
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 2.5;

    ctx.beginPath();
    const pts = obs.points || [];
    if (pts.length > 0) {
        ctx.moveTo(pts[0].x - cx, pts[0].y - cy);
        for (let i = 1; i < pts.length; i++) {
            ctx.lineTo(pts[i].x - cx, pts[i].y - cy);
        }
    } else {
        ctx.arc(0, 0, 110, 0, Math.PI * 2);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 2. 山体黑曜石崖壁与剖面山脊线 (Obsidian Basalt Ridges & Facets)
    if (pts.length > 0) {
        ctx.strokeStyle = 'rgba(120, 53, 15, 0.65)';
        ctx.lineWidth = 1.8;
        pts.forEach((p) => {
            const relX = p.x - cx;
            const relY = p.y - cy;
            ctx.beginPath();
            ctx.moveTo(relX, relY);
            ctx.quadraticCurveTo(relX * 0.5, relY * 0.5, relX * 0.2, relY * 0.2);
            ctx.stroke();
        });
    }

    // 3. 5条从火山口向山脚蜿蜒流淌的炽热岩浆河 (Cascading Magma Rivers Down Slopes)
    for (let i = 0; i < 5; i++) {
        const ang = (i * Math.PI * 2) / 5 + 0.2;
        const wave = Math.sin(time * 2.5 + i * 1.4) * 7;
        const startR = 32;
        const endR = 95;
        const sx = Math.cos(ang) * startR;
        const sy = Math.sin(ang) * startR;
        const ex = Math.cos(ang + 0.25) * endR + wave;
        const ey = Math.sin(ang + 0.25) * endR + wave;

        // Magma stream outer glow
        ctx.strokeStyle = 'rgba(249, 115, 22, 0.4)';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo((sx + ex) * 0.5 + wave, (sy + ey) * 0.5 - wave, ex, ey);
        ctx.stroke();

        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo((sx + ex) * 0.5 + wave, (sy + ey) * 0.5 - wave, ex, ey);
        ctx.stroke();

        // Inner incandescent liquid core
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Dripping lava drop animation along river
        const progress = (time * 0.45 + i * 0.2) % 1.0;
        const dropX = sx + (ex - sx) * progress;
        const dropY = sy + (ey - sy) * progress;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(dropX, dropY, 2.5, 0, Math.PI * 2);
        ctx.fill();
    }

    // 4. 火山喷发口齿状黑曜石壁 (Crater Rim)
    ctx.fillStyle = '#1c1917';
    ctx.strokeStyle = '#991b1b';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(0, 0, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 5. 火山深处沸腾熔岩湖 (Boiling Magma Caldera)
    const magmaPulse = 0.85 + Math.sin(time * 3) * 0.15;
    ctx.fillStyle = `rgba(239, 68, 68, ${magmaPulse})`;
    ctx.beginPath();
    ctx.arc(0, 0, 28, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = `rgba(254, 240, 138, ${magmaPulse})`;
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();

    // Magma bubbles popping inside crater
    for (let b = 0; b < 3; b++) {
        const bubbleAng = time * (1.6 + b) + b * 2;
        const bubbleR = 5 + (b * 7) % 16;
        const bx = Math.cos(bubbleAng) * bubbleR;
        const by = Math.sin(bubbleAng) * bubbleR;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(bx, by, 2, 0, Math.PI * 2);
        ctx.fill();
    }

    // 6. 动态喷发火山灰烟云与炽热火花 (Dynamic Erupting Ash Plume & Ember Sparks)
    for (let e = 0; e < 6; e++) {
        const emberProgress = (time * 0.8 + e * 0.16) % 1.0;
        const emberAng = (e * Math.PI) / 3 + time * 0.2;
        const emberDist = emberProgress * 55;
        const ex = Math.cos(emberAng) * emberDist;
        const ey = Math.sin(emberAng) * emberDist - emberProgress * 25; // float upward

        // Smoke puff
        const smokeR = 8 + emberProgress * 18;
        const smokeAlpha = (1.0 - emberProgress) * 0.35;
        ctx.fillStyle = `rgba(30, 41, 59, ${smokeAlpha})`;
        ctx.beginPath();
        ctx.arc(ex, ey, smokeR, 0, Math.PI * 2);
        ctx.fill();

        // Glowing spark particle
        const sparkAlpha = (1.0 - emberProgress);
        ctx.fillStyle = `rgba(254, 240, 138, ${sparkAlpha})`;
        ctx.beginPath();
        ctx.arc(ex, ey, 2.5 * (1.0 - emberProgress * 0.5), 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.restore();
}

function drawInfernalMonolith(ctx, obs) {
    const time = Date.now() * 0.001;
    let cx = 0, cy = 0;
    if (obs.points && obs.points.length > 0) {
        obs.points.forEach(p => { cx += p.x; cy += p.y; });
        cx /= obs.points.length;
        cy /= obs.points.length;
    } else {
        cx = obs.x || 0; cy = obs.y || 0;
    }

    ctx.save();
    ctx.translate(cx, cy);

    // 0. 地面加固石碑符文基圈 (Runic Base Anchor Circle)
    const baseGlow = 0.6 + Math.sin(time * 2.5 + cx) * 0.25;
    ctx.strokeStyle = `rgba(244, 63, 94, ${baseGlow * 0.8})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 40, 0, Math.PI * 2);
    ctx.stroke();

    // 8 Border Rune ticks
    for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4 + time * 0.15;
        const x1 = Math.cos(a) * 37, y1 = Math.sin(a) * 37;
        const x2 = Math.cos(a) * 43, y2 = Math.sin(a) * 43;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }

    // 1. 黑曜石方尖碑基座多边形 (Dark Basalt Pillar)
    ctx.fillStyle = '#090d16';
    ctx.strokeStyle = '#ea580c';
    ctx.lineWidth = 2.8;

    ctx.beginPath();
    const pts = obs.points || [];
    if (pts.length > 0) {
        ctx.moveTo(pts[0].x - cx, pts[0].y - cy);
        for (let i = 1; i < pts.length; i++) {
            ctx.lineTo(pts[i].x - cx, pts[i].y - cy);
        }
    } else {
        ctx.arc(0, 0, 30, 0, Math.PI * 2);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 2. 3D 晶体斜面切角 (Crystalline Bevels & Facets)
    if (pts.length > 0) {
        ctx.strokeStyle = 'rgba(251, 146, 60, 0.5)';
        ctx.lineWidth = 1.5;
        pts.forEach(p => {
            ctx.beginPath();
            ctx.moveTo(p.x - cx, p.y - cy);
            ctx.lineTo(0, 0);
            ctx.stroke();
        });
    }

    // 3. 雕刻发光地狱熔岩符文 (Glowing Infernal Magma Runes)
    const runePulse = 0.7 + Math.sin(time * 3 + cx) * 0.3;
    ctx.strokeStyle = `rgba(254, 240, 138, ${runePulse})`;
    ctx.lineWidth = 2;

    // Center vertical rune spine with cross-hatching
    ctx.beginPath();
    ctx.moveTo(0, -22); ctx.lineTo(0, 22);
    ctx.moveTo(-12, -8); ctx.lineTo(12, 8);
    ctx.moveTo(-10, 10); ctx.lineTo(10, -10);
    ctx.stroke();

    // Corner sigils
    ctx.fillStyle = `rgba(249, 115, 22, ${runePulse})`;
    for (let angle = 0; angle < Math.PI * 2; angle += Math.PI * 0.5) {
        const rx = Math.cos(angle) * 16;
        const ry = Math.sin(angle) * 16;
        ctx.beginPath();
        ctx.arc(rx, ry, 2.5, 0, Math.PI * 2);
        ctx.fill();
    }

    // 4. 悬浮悬空火魔精核 (Floating Apex Power Crystal Flame)
    const floatY = Math.sin(time * 3.5 + cx) * 2;
    ctx.shadowColor = '#f43f5e';
    ctx.shadowBlur = 12;

    ctx.fillStyle = '#ff2200';
    ctx.beginPath();
    ctx.arc(0, floatY, 6.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, floatY, 2.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

function drawAbyssalAltar(ctx, obs) {
    const time = Date.now() * 0.001;
    let cx = 0, cy = 0;
    if (obs.points && obs.points.length > 0) {
        obs.points.forEach(p => { cx += p.x; cy += p.y; });
        cx /= obs.points.length;
        cy /= obs.points.length;
    } else {
        cx = obs.x || 0; cy = obs.y || 0;
    }

    ctx.save();
    ctx.translate(cx, cy);

    // 0. 祭坛基底超大型血红魔阵外环 (Grand Blood Sanctum Perimeter Ring)
    const grandGlow = 0.7 + Math.sin(time * 2.2) * 0.3;
    ctx.save();
    ctx.strokeStyle = `rgba(244, 63, 94, ${grandGlow * 0.75})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, 78, 0, Math.PI * 2);
    ctx.stroke();

    // 12 Perimeter Rune Nodes
    ctx.fillStyle = `rgba(251, 146, 60, ${grandGlow})`;
    for (let i = 0; i < 12; i++) {
        const ang = (i * Math.PI * 2) / 12 + time * 0.08;
        const rx = Math.cos(ang) * 78;
        const ry = Math.sin(ang) * 78;
        ctx.beginPath();
        ctx.arc(rx, ry, 2.5, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();

    // 1. 六角祭台黑曜石阶梯与深红边缘 (Tiered Hexagonal Altar Base)
    ctx.fillStyle = '#080101';
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 3.5;

    ctx.beginPath();
    const pts = obs.points || [];
    if (pts.length > 0) {
        ctx.moveTo(pts[0].x - cx, pts[0].y - cy);
        for (let i = 1; i < pts.length; i++) {
            ctx.lineTo(pts[i].x - cx, pts[i].y - cy);
        }
    } else {
        ctx.arc(0, 0, 65, 0, Math.PI * 2);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 2. 祭台内层金红金属烫印衬圈 (Gold & Crimson Inner Metal Filigree)
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    if (pts.length > 0) {
        pts.forEach((p, idx) => {
            const rx = (p.x - cx) * 0.82;
            const ry = (p.y - cy) * 0.82;
            if (idx === 0) ctx.moveTo(rx, ry);
            else ctx.lineTo(rx, ry);
        });
    } else {
        ctx.arc(0, 0, 52, 0, Math.PI * 2);
    }
    ctx.closePath();
    ctx.stroke();

    // 3. 祭坛地面蚀刻发光恶魔召唤法阵/双交错符文印记 (Inscribed Infernal Hexagram Ritual Circle)
    const starGlow = 0.75 + Math.sin(time * 2.8) * 0.25;
    ctx.strokeStyle = `rgba(239, 68, 68, ${starGlow})`;
    ctx.lineWidth = 2;

    // Outer ritual circle
    ctx.beginPath(); ctx.arc(0, 0, 42, 0, Math.PI * 2); ctx.stroke();

    // Inner hexagram star
    ctx.strokeStyle = `rgba(254, 240, 138, ${starGlow})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
        const a1 = (i * Math.PI * 2) / 3;
        const a2 = a1 + (Math.PI * 2) / 3;
        const x1 = Math.cos(a1) * 38, y1 = Math.sin(a1) * 38;
        const x2 = Math.cos(a2) * 38, y2 = Math.sin(a2) * 38;
        ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
    }
    for (let i = 0; i < 3; i++) {
        const a1 = (i * Math.PI * 2) / 3 + Math.PI / 3;
        const a2 = a1 + (Math.PI * 2) / 3;
        const x1 = Math.cos(a1) * 38, y1 = Math.sin(a1) * 38;
        const x2 = Math.cos(a2) * 38, y2 = Math.sin(a2) * 38;
        ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
    }
    ctx.stroke();

    // 4. 四角地狱圣火盆 (4 Corner Hellfire Braziers with Flickering Flames)
    for (let i = 0; i < 4; i++) {
        const brazierAng = (i * Math.PI) / 2 + Math.PI / 4;
        const bx = Math.cos(brazierAng) * 48;
        const by = Math.sin(brazierAng) * 48;

        // Stone bowl
        ctx.fillStyle = '#1c1917';
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(bx, by, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

        // Flickering fire
        const flameHeight = 6 + Math.random() * 5;
        ctx.fillStyle = '#ff3300';
        ctx.beginPath();
        ctx.moveTo(bx - 4, by);
        ctx.quadraticCurveTo(bx, by - flameHeight - 3, bx + 4, by);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(bx, by - 2, 2.5, 0, Math.PI * 2);
        ctx.fill();
    }

    // 5. 祭坛核心魔眼 (Sanctum Core Eye with pulsating pulse)
    ctx.shadowColor = '#ff2200';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#ff0000';
    ctx.beginPath(); ctx.arc(0, 0, 8.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;

    // 6. 连接祭坛与四角方尖碑的魔符封印重型铁链 (Heavy Magma Sealing Chains connecting Altar to 4 Monoliths)
    const chainTargets = [
        { x: -110, y: -160 }, // Northwest Monolith
        { x: -110, y: 160 },  // Southwest Monolith
        { x: 110, y: -160 },  // Northeast Monolith
        { x: 110, y: 160 }    // Southeast Monolith
    ];

    chainTargets.forEach(target => {
        // Main dark chain core
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(target.x, target.y);
        ctx.stroke();

        // Inner glowing magma thread
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(target.x, target.y);
        ctx.stroke();

        // Detailed chain links along the chain line
        const dist = Math.hypot(target.x, target.y);
        const steps = Math.floor(dist / 12);
        const dx = target.x / steps;
        const dy = target.y / steps;

        for (let s = 1; s < steps; s++) {
            const lx = dx * s;
            const ly = dy * s;
            
            ctx.save();
            ctx.translate(lx, ly);
            ctx.rotate(Math.atan2(dy, dx) + (s % 2 === 0 ? 0 : Math.PI / 2));
            
            // Link outer iron loop
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.ellipse(0, 0, 5.5, 3.2, 0, 0, Math.PI * 2);
            ctx.stroke();

            // Link magma glow core
            ctx.strokeStyle = '#f97316';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.ellipse(0, 0, 4.5, 2.5, 0, 0, Math.PI * 2);
            ctx.stroke();

            ctx.restore();
        }
    });

    ctx.restore();
}

function drawDetailedStalagmite(ctx, obs) {
    const time = Date.now() * 0.001;
    let cx = 0, cy = 0;
    const pts = obs.points || [];
    if (pts.length > 0) {
        pts.forEach(p => { cx += p.x; cy += p.y; });
        cx /= pts.length;
        cy /= pts.length;
    } else {
        cx = obs.x || 0; cy = obs.y || 0;
    }

    ctx.save();
    ctx.translate(cx, cy);

    // 1. Base dark basalt/cave stone fill & gradient
    const grad = ctx.createRadialGradient(0, 0, 5, 0, 0, 50);
    grad.addColorStop(0, '#2d2320');
    grad.addColorStop(0.7, '#1c1917');
    grad.addColorStop(1, '#0f0d0c');

    ctx.fillStyle = grad;
    ctx.strokeStyle = '#e11d48';
    ctx.lineWidth = 2.2;

    ctx.beginPath();
    if (pts.length > 0) {
        ctx.moveTo(pts[0].x - cx, pts[0].y - cy);
        for (let i = 1; i < pts.length; i++) {
            ctx.lineTo(pts[i].x - cx, pts[i].y - cy);
        }
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 2. Internal 3D Crystalline Facets & Ridge Lines
    if (pts.length > 0) {
        const apexX = (pts[0].x - cx) * 0.25;
        const apexY = (pts[0].y - cy) * 0.25;

        ctx.strokeStyle = 'rgba(244, 63, 94, 0.45)';
        ctx.lineWidth = 1.4;
        pts.forEach((p, idx) => {
            ctx.beginPath();
            ctx.moveTo(p.x - cx, p.y - cy);
            ctx.lineTo(apexX, apexY);
            ctx.stroke();

            if (idx % 2 === 0) {
                const nextP = pts[(idx + 2) % pts.length];
                ctx.strokeStyle = 'rgba(251, 113, 133, 0.25)';
                ctx.beginPath();
                ctx.moveTo(p.x - cx, p.y - cy);
                ctx.lineTo((nextP.x - cx + apexX) * 0.5, (nextP.y - cy + apexY) * 0.5);
                ctx.stroke();
            }
        });

        // Glowing magma vein
        const veinPulse = 0.6 + Math.sin(time * 2.5 + cx * 0.1) * 0.4;
        ctx.strokeStyle = `rgba(251, 146, 60, ${veinPulse})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i < pts.length; i += 2) {
            const p1 = pts[i];
            const p2 = pts[(i + 3) % pts.length];
            ctx.moveTo((p1.x - cx) * 0.6, (p1.y - cy) * 0.6);
            ctx.lineTo((p2.x - cx) * 0.3, (p2.y - cy) * 0.3);
        }
        ctx.stroke();
    }

    // 3. Sharp Crystalline Edge Glints
    if (pts.length > 0) {
        ctx.fillStyle = '#fef08a';
        for (let i = 0; i < pts.length; i += 3) {
            const p = pts[i];
            ctx.beginPath();
            ctx.arc(p.x - cx, p.y - cy, 2, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    ctx.restore();
}

function drawDetailedRock(ctx, obs) {
    const time = Date.now() * 0.001;
    let cx = 0, cy = 0;
    const pts = obs.points || [];
    if (pts.length > 0) {
        pts.forEach(p => { cx += p.x; cy += p.y; });
        cx /= pts.length;
        cy /= pts.length;
    } else {
        cx = obs.x || 0; cy = obs.y || 0;
    }

    ctx.save();
    ctx.translate(cx, cy);

    // 1. Dark Obsidian & Volcanic Basalt Base
    const grad = ctx.createLinearGradient(-30, -30, 30, 30);
    grad.addColorStop(0, '#1e293b');
    grad.addColorStop(0.5, '#0f172a');
    grad.addColorStop(1, '#020617');

    ctx.fillStyle = grad;
    ctx.strokeStyle = '#ea580c';
    ctx.lineWidth = 2.5;

    ctx.beginPath();
    if (pts.length > 0) {
        ctx.moveTo(pts[0].x - cx, pts[0].y - cy);
        for (let i = 1; i < pts.length; i++) {
            ctx.lineTo(pts[i].x - cx, pts[i].y - cy);
        }
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 2. Jagged Fracture Planes
    if (pts.length > 0) {
        ctx.strokeStyle = 'rgba(249, 115, 22, 0.4)';
        ctx.lineWidth = 1.5;

        for (let i = 0; i < pts.length; i++) {
            const p1 = pts[i];
            const p2 = pts[(i + Math.floor(pts.length / 2)) % pts.length];
            ctx.beginPath();
            ctx.moveTo((p1.x - cx) * 0.9, (p1.y - cy) * 0.9);
            ctx.lineTo((p2.x - cx) * 0.3, (p2.y - cy) * 0.3);
            ctx.stroke();
        }

        // Inner glowing lava fissure
        const lavaGlow = 0.7 + Math.sin(time * 3 + cy * 0.05) * 0.3;
        ctx.strokeStyle = `rgba(239, 68, 68, ${lavaGlow})`;
        ctx.lineWidth = 2.2;

        ctx.beginPath();
        for (let i = 0; i < pts.length - 1; i += 2) {
            const p1 = pts[i];
            const p2 = pts[i + 1];
            ctx.moveTo((p1.x - cx) * 0.7, (p1.y - cy) * 0.7);
            ctx.lineTo((p2.x - cx) * 0.7, (p2.y - cy) * 0.7);
        }
        ctx.stroke();
    }

    // 3. Specular Obsidian Glass Highlights
    if (pts.length > 0) {
        ctx.strokeStyle = 'rgba(255, 237, 213, 0.6)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        const p0 = pts[0];
        const p1 = pts[1];
        ctx.moveTo(p0.x - cx, p0.y - cy);
        ctx.lineTo(p1.x - cx, p1.y - cy);
        ctx.stroke();
    }

    ctx.restore();
}

function drawDetailedIceLake(ctx, obs) {
    if (!obs) return;
    const time = Date.now() * 0.001;
    let cx = 0, cy = 0;
    const pts = (obs.points && Array.isArray(obs.points)) ? obs.points : [];
    if (pts.length > 0) {
        pts.forEach(p => { if (p) { cx += p.x; cy += p.y; } });
        cx /= pts.length;
        cy /= pts.length;
    } else {
        cx = obs.x || 0; cy = obs.y || 0;
    }

    ctx.save();
    try {
        // 1. Deep frosted ice blue fill with glowing radial aura
        ctx.fillStyle = 'rgba(12, 74, 110, 0.55)';
        ctx.fill();

        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // 2. Animated ice crack lattice & glowing frost veins
        if (pts.length >= 3) {
            const numCracks = Math.min(pts.length, 6);
            for (let i = 0; i < numCracks; i += 2) {
                const p1 = pts[i];
                const p2 = pts[(i + Math.floor(pts.length / 2)) % pts.length];
                const p3 = pts[(i + 1) % pts.length];
                if (!p1 || !p2 || !p3) continue;

                const crackGlow = 0.4 + Math.sin(time * 2.2 + i) * 0.35;
                ctx.strokeStyle = `rgba(186, 230, 254, ${crackGlow})`;
                ctx.lineWidth = 1.4;

                ctx.beginPath();
                ctx.moveTo(p1.x, p1.y);
                ctx.quadraticCurveTo(cx + Math.sin(time + i) * 12, cy + Math.cos(time + i) * 12, p2.x, p2.y);
                ctx.stroke();

                // Branching crack line
                ctx.beginPath();
                ctx.moveTo((p1.x + p2.x) * 0.5, (p1.y + p2.y) * 0.5);
                ctx.lineTo(p3.x, p3.y);
                ctx.stroke();
            }

            // 3. Dynamic floating frost sparkles / ice crystals shimmering
            for (let s = 0; s < 7; s++) {
                const sparkleAng = time * 0.7 + s * 0.9;
                const sparkleR = 40 + Math.sin(time * 1.5 + s) * 35;
                const sx = cx + Math.cos(sparkleAng) * sparkleR;
                const sy = cy + Math.sin(sparkleAng) * sparkleR * 0.6;

                const alpha = 0.3 + Math.sin(time * 3 + s) * 0.3;
                ctx.fillStyle = `rgba(186, 230, 254, ${alpha})`;
                ctx.beginPath();
                ctx.arc(sx, sy, 2 + Math.sin(time * 4 + s), 0, Math.PI * 2);
                ctx.fill();
            }
        }
    } catch (e) {
        console.error("Error in drawDetailedIceLake:", e);
    } finally {
        ctx.restore();
    }

    // 4. Render Cocytus Satan at ice lake center (Generous bounds to prevent false culling)
    const levelId = (typeof levelManager !== 'undefined' && levelManager.getCurrentLevel) ? levelManager.getCurrentLevel().id : '';
    if (levelId === 'level0_test') {
        const satanX = 500, satanY = 480, satanR = 360;
        const camX = Math.max(0, window.cameraX || 0);
        const camY = Math.max(0, window.cameraY || 0);
        const viewL = camX - satanR;
        const viewR = camX + (typeof width !== 'undefined' ? width : 1200) + satanR;
        const viewT = camY - satanR;
        const viewB = camY + (typeof height !== 'undefined' ? height : 720) + satanR;
        if (satanX >= viewL && satanX <= viewR && satanY >= viewT && satanY <= viewB) {
            try {
                drawFrozenSatan(ctx, satanX, satanY);
            } catch (err) {
                console.error("Error drawing frozen satan:", err);
            }
        }
    }
}

function drawDetailedLava(ctx, obs) {
    if (!obs) return;
    const time = Date.now() * 0.001;
    let cx = 0, cy = 0;
    const pts = (obs.points && Array.isArray(obs.points)) ? obs.points : [];
    if (pts.length > 0) {
        pts.forEach(p => { if (p) { cx += p.x; cy += p.y; } });
        cx /= pts.length;
        cy /= pts.length;
    } else {
        cx = obs.x || 0; cy = obs.y || 0;
    }

    ctx.save();
    try {
        // 1. Molten magma fill with pulsing glowing core
        const lavaPulse = 0.8 + Math.sin(time * 3.2 + cx * 0.02) * 0.18;
        ctx.fillStyle = `rgba(220, 38, 38, ${lavaPulse})`;
        ctx.fill();

        // Incandescent magma bank stroke
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 3;
        ctx.stroke();

        // Inner bright yellow crust outline
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // 2. Animated flowing magma current ripples
        if (pts.length >= 2) {
            ctx.lineWidth = 2;
            const numRipples = Math.min(pts.length, 8);
            for (let i = 0; i < numRipples; i += 2) {
                const p1 = pts[i];
                const p2 = pts[(i + 1) % pts.length];
                if (!p1 || !p2) continue;

                const flowAlpha = 0.5 + Math.sin(time * 4 + i) * 0.3;
                ctx.strokeStyle = `rgba(254, 240, 138, ${flowAlpha})`;

                ctx.beginPath();
                ctx.moveTo(p1.x, p1.y);
                ctx.quadraticCurveTo(
                    (p1.x + p2.x) * 0.5 + Math.sin(time * 2 + i) * 15,
                    (p1.y + p2.y) * 0.5 + Math.cos(time * 2 + i) * 15,
                    p2.x, p2.y
                );
                ctx.stroke();
            }

            // 3. Popping lava bubbles & floating embers
            for (let b = 0; b < 5; b++) {
                const bubbleProgress = (time * 1.5 + b * 0.4) % 1.0;
                const bp1 = pts[b % pts.length];
                const bp2 = pts[(b + 3) % pts.length] || pts[0];
                if (!bp1 || !bp2) continue;
                const bx = bp1.x + (bp2.x - bp1.x) * bubbleProgress;
                const by = bp1.y + (bp2.y - bp1.y) * bubbleProgress;

                // Popping bubble ring
                const bubbleR = 2 + bubbleProgress * 6;
                const bubbleAlpha = 1.0 - bubbleProgress;

                ctx.strokeStyle = `rgba(255, 255, 255, ${bubbleAlpha})`;
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.arc(bx, by, bubbleR, 0, Math.PI * 2);
                ctx.stroke();

                ctx.fillStyle = `rgba(254, 240, 138, ${bubbleAlpha})`;
                ctx.beginPath();
                ctx.arc(bx, by - bubbleProgress * 12, 1.8, 0, Math.PI * 2);
                ctx.fill();
            }
        }
    } catch (e) {
        console.error("Error in drawDetailedLava:", e);
    } finally {
        ctx.restore();
    }
}

function applyObstacleTheme(obs) {
    const time = Date.now() * 0.001;
    const levelId = (typeof levelManager !== 'undefined' && levelManager.getCurrentLevel) ? levelManager.getCurrentLevel().id : '';
    if (obs.type === 'volcano') {
        drawRealisticVolcano(ctx, obs);
    } else if (obs.type === 'monolith') {
        drawInfernalMonolith(ctx, obs);
    } else if (obs.type === 'altar') {
        drawAbyssalAltar(ctx, obs);
    } else if (obs.type === 'lava') {
        drawDetailedLava(ctx, obs);
    } else if (obs.type === 'ice_lake' || obs.type === 'ice') {
        drawDetailedIceLake(ctx, obs);
    } else if (obs.type === 'stalagmite' || obs.type === 'stalactite') {
        drawDetailedStalagmite(ctx, obs);
    } else if (obs.type === 'rock' || obs.type === 'obsidian' || obs.type === 'nature') {
        drawDetailedRock(ctx, obs);
    } else if (obs.type === 'glass') {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
        ctx.fill();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([6, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
    } else {
        if (levelId === 'level7_lab') {
            if (obs.isBufferCorridorWall && obs.points && obs.points.length >= 2) {
                // 2026-12-09 移植：通道专属银白外墙（与 L8 同款，只改标记了 isBufferCorridorWall 的两扇通道外墙，不动共用墙体）
                const bb = ensureObstacleBBox(obs);
                const wallGrad = ctx.createLinearGradient(bb.minX, bb.minY, bb.maxX, bb.maxY);
                wallGrad.addColorStop(0, '#94a3b8');
                wallGrad.addColorStop(0.32, '#e2e8f0');
                wallGrad.addColorStop(0.68, '#cbd5e1');
                wallGrad.addColorStop(1, '#94a3b8');
                ctx.fillStyle = wallGrad;
                ctx.fill();
                ctx.strokeStyle = '#1e293b';
                ctx.lineWidth = 2.0;
                ctx.stroke();
                ctx.strokeStyle = '#38bdf8';
                ctx.lineWidth = 0.9;
                ctx.stroke();
            } else {
                // V22：墙体恢复原来深色扁平填色，移除 V14–V21 新加的渐变效果（用户：墙体不用管了）
                ctx.fillStyle = (obs.type === 'low_wall') ? '#064e3b' : '#051914';
                ctx.fill();
                ctx.strokeStyle = (obs.type === 'low_wall') ? '#34d399' : '#10b981';
                ctx.lineWidth = 2.2;
                ctx.stroke();
            }
        } else if (levelId === 'level7_test') {
            if (obs.isBufferCorridorWall && obs.points && obs.points.length >= 2) {
                // 通道专属银白外墙（只改标记了 isBufferCorridorWall 的两扇通道外墙，不动共用墙体）
                const bb = ensureObstacleBBox(obs);
                const wallGrad = ctx.createLinearGradient(bb.minX, bb.minY, bb.maxX, bb.maxY);
                wallGrad.addColorStop(0, '#94a3b8');
                wallGrad.addColorStop(0.32, '#e2e8f0');
                wallGrad.addColorStop(0.68, '#cbd5e1');
                wallGrad.addColorStop(1, '#94a3b8');
                ctx.fillStyle = wallGrad;
                ctx.fill();
                ctx.strokeStyle = '#1e293b';
                ctx.lineWidth = 2.0;
                ctx.stroke();
                ctx.strokeStyle = '#38bdf8';
                ctx.lineWidth = 0.9;
                ctx.stroke();
            } else {
                // V22：墙体恢复原来深色扁平填色，移除 V14–V21 新加的渐变效果（用户：墙体不用管了）
                ctx.fillStyle = (obs.type === 'low_wall') ? '#064e3b' : '#051914';
                ctx.fill();
                ctx.strokeStyle = (obs.type === 'low_wall') ? '#34d399' : '#10b981';
                ctx.lineWidth = 2.2;
                ctx.stroke();
                ctx.strokeStyle = 'rgba(52, 211, 153, 0.35)';
                ctx.lineWidth = 1;
                ctx.stroke();
            }
        } else {
            ctx.fillStyle = '#0f172a';
            ctx.fill();
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 2;
            ctx.stroke();
        }
    }
}

function isWorldRectVisible(x, y, w, h, margin = 150) {
    const levelId = (typeof levelManager !== 'undefined' && levelManager.getCurrentLevel) ? levelManager.getCurrentLevel().id : '';
    if (levelId !== 'level0_test' && levelId !== 'level4_yacht' && levelId !== 'level6_train' && levelId !== 'level7_lab' && levelId !== 'level7_test') {
        return true;
    }
    const camX = Math.max(0, window.cameraX || 0);
    const camY = Math.max(0, window.cameraY || 0);
    const effMargin = (levelId === 'level0_test') ? 350 : margin;
    const viewL = camX - effMargin;
    const viewR = camX + (typeof width !== 'undefined' ? width : 1200) + effMargin;
    const viewT = camY - effMargin;
    const viewB = camY + (typeof height !== 'undefined' ? height : 720) + effMargin;

    return (x + w >= viewL && x <= viewR && y + h >= viewT && y <= viewB);
}

// 2026-11-29 第三轮优化：16px 墙面网格改 pattern 一次填充（原每格 strokeRect，
// 每面墙 (w/16)*(h/16) 次调用）。平铺原点用 translate 对齐到 obs 左上角，
// 与原逐格网格线位置一致；外框另有高光描边，远端边缘线不依赖网格。
const __wallGridPatternCache = {};
function getWallGridPattern(gridStroke) {
    let pat = __wallGridPatternCache[gridStroke];
    if (!pat) {
        const tile = document.createElement('canvas');
        tile.width = 16; tile.height = 16;
        const tctx = tile.getContext('2d');
        tctx.fillStyle = gridStroke;
        tctx.fillRect(0, 0, 1, 16);
        tctx.fillRect(0, 0, 16, 1);
        pat = ctx.createPattern(tile, 'repeat');
        __wallGridPatternCache[gridStroke] = pat;
    }
    return pat;
}

// 2026-11-29 第三轮优化：多边形墙体绘制体（抽出，供直接绘制与离屏烘焙共用同一份代码，视觉完全一致）
function drawPolygonObstacleBody(obs, levelId) {
    ctx.save();
    try {
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath();
        ctx.moveTo(obs.points[0].x + 3, obs.points[0].y + 3);
        for (let i = 1; i < obs.points.length; i++) {
            if (obs.points[i]) ctx.lineTo(obs.points[i].x + 3, obs.points[i].y + 3);
        }
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(obs.points[0].x, obs.points[0].y);
        for (let i = 1; i < obs.points.length; i++) {
            if (obs.points[i]) ctx.lineTo(obs.points[i].x, obs.points[i].y);
        }
        ctx.closePath();

        applyObstacleTheme(obs);

        if ((levelId === 'level7_test' || (levelId === 'level7_lab' && obs.label && (obs.label.includes('HEAVY ARMORED WALL') || obs.isBufferCorridorWall))) && obs.points && obs.points.length >= 2) {
            const isCorridorSilver = !!((levelId === 'level7_test' || levelId === 'level7_lab') && obs.isBufferCorridorWall);
            for (let i = 0; i < obs.points.length; i++) {
                const p1 = obs.points[i];
                const p2 = obs.points[(i + 1) % obs.points.length];
                const segLen = Math.hypot(p2.x - p1.x, p2.y - p1.y);
                if (segLen >= 30) {
                    const numRivets = Math.floor(segLen / 26);
                    for (let r = 1; r <= numRivets; r++) {
                        const t = r / (numRivets + 1);
                        const rx = p1.x + (p2.x - p1.x) * t;
                        const ry = p1.y + (p2.y - p1.y) * t;
                        ctx.fillStyle = isCorridorSilver ? '#334155' : '#02120e';
                        ctx.beginPath();
                        ctx.arc(rx, ry, 2.2, 0, Math.PI * 2);
                        ctx.fill();
                        ctx.fillStyle = isCorridorSilver ? '#94a3b8' : '#064e3b';
                        ctx.beginPath();
                        ctx.arc(rx - 0.4, ry - 0.4, 1.4, 0, Math.PI * 2);
                        ctx.fill();
                        ctx.fillStyle = isCorridorSilver ? '#38bdf8' : '#34d399';
                        ctx.beginPath();
                        ctx.arc(rx - 0.6, ry - 0.6, 0.6, 0, Math.PI * 2);
                        ctx.fill();
                    }
                }
            }
        }
    } catch (e) {
        console.error("Error drawing obstacle:", e);
    } finally {
        ctx.restore();
    }
}

// 2026-11-29 第三轮优化：L7/L8 扁平多边形墙烘焙（阴影+填色+铆钉全烘进静态 canvas，
// 每帧 1:1 贴图；墙静态、填色不含时间项，视觉完全一致）。缓存键含版本号 + 几何/主题签名，
// 签名变化（点位/类型/通道墙标记/标签）即重烘；超大包围盒不烘焙，走原路径。
const WALL_BAKE_VERSION = 1;
function tryDrawBakedWall(obs, levelId, bb) {
    if (levelId !== 'level7_test' && levelId !== 'level7_lab') return false;
    if (obs.type !== 'solid' && obs.type !== 'poly_wall' && obs.type !== 'low_wall') return false;
    if (!bb || bb.w <= 0 || bb.h <= 0 || bb.w > 3000 || bb.h > 3000) return false;
    let sig = WALL_BAKE_VERSION * 1000003 + obs.points.length * 131;
    for (let i = 0; i < obs.points.length; i++) {
        const p = obs.points[i];
        if (!p) continue;
        sig = ((sig * 31 + Math.round(p.x * 100)) | 0) * 31 + Math.round(p.y * 100) | 0;
    }
    sig = (sig * 31 + (obs.isBufferCorridorWall ? 7 : 0)) | 0;
    const bake = obs._wallBakeV1;
    if (bake && bake.sig === sig && bake.levelId === levelId) {
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(bake.canvas, bake.x, bake.y);
        ctx.imageSmoothingEnabled = true;
        return true;
    }
    const PAD = 8;
    const cw = Math.ceil(bb.w) + PAD * 2;
    const ch = Math.ceil(bb.h) + PAD * 2;
    const off = document.createElement('canvas');
    off.width = cw; off.height = ch;
    const bctx = off.getContext('2d');
    const prevCtx = ctx;
    try {
        setCtx(bctx);
        bctx.translate(-bb.minX + PAD, -bb.minY + PAD);
        drawPolygonObstacleBody(obs, levelId);
    } finally {
        setCtx(prevCtx);
    }
    obs._wallBakeV1 = { canvas: off, x: bb.minX - PAD, y: bb.minY - PAD, sig: sig, levelId: levelId };
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(off, bb.minX - PAD, bb.minY - PAD);
    ctx.imageSmoothingEnabled = true;
    return true;
}

function drawObstacle(obs) {
    if (!obs) return;
    const levelId = (typeof levelManager !== 'undefined' && levelManager.getCurrentLevel) ? levelManager.getCurrentLevel().id : '';
    const camX = Math.max(0, window.cameraX || 0);
    const camY = Math.max(0, window.cameraY || 0);
    const bb = ensureObstacleBBox(obs);

    const margin = (levelId === 'level0_test') ? 350 : 150;
    // 2026-11-29 第三轮优化：包围盒剔除移到 obs.draw 分支前（原会议桌等自定义绘制离屏也白画）。
    // 只有带真实几何（points/arc/circle 或 w/h）的才剔除：无几何的自定义绘制（如 angle=0 的
    // 解剖台/托盘/水桶，只有 cx/cy，包围盒会退化成 0,0,0,0）照旧画，不漏画。自定义绘制常画出
    // 包围盒外（会议桌 500px 缓存 vs r=155 包围盒，外延 95px），margin 150 足够盖住。
    const hasGeom = (obs.points && Array.isArray(obs.points) && obs.points.length > 0) || !!obs.arc || !!obs.circle || ((obs.w || 0) > 0 && (obs.h || 0) > 0);
    if (hasGeom && (bb.maxX < camX - margin || bb.minX > camX + width + margin || bb.maxY < camY - margin || bb.minY > camY + height + margin)) return;
    if (typeof obs.draw === 'function') {
        obs.draw(ctx);
        return;
    }

    if (obs.points && Array.isArray(obs.points) && obs.points.length > 0 && obs.points[0]) {
        // 2026-11-29：L7/L8 扁平墙先走烘焙（命中即贴图返回），其余走原绘制体
        if (tryDrawBakedWall(obs, levelId, bb)) return;
        drawPolygonObstacleBody(obs, levelId);
        return;
    }

    if (obs.arc) {
        if (!obs._polyCache) obs._polyCache = arcToPolygon(obs.arc);
        ctx.save();
        const pts = obs._polyCache;

        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath();
        ctx.moveTo(pts[0].x + 3, pts[0].y + 3);
        for (let i = 1; i < pts.length; i++) {
            ctx.lineTo(pts[i].x + 3, pts[i].y + 3);
        }
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) {
            ctx.lineTo(pts[i].x, pts[i].y);
        }
        ctx.closePath();

        applyObstacleTheme(obs);
        ctx.restore();
        return;
    }

    // 2026-11-02：正圆（canvas arc 绘制，完美光滑无棱角）
    if (obs.circle) {
        const { cx, cy, radius } = obs.circle;
        ctx.save();
        // 阴影
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath();
        ctx.arc(cx + 3, cy + 3, radius, 0, Math.PI * 2);
        ctx.fill();
        // 本体
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        applyObstacleTheme(obs);

        // 如果存在内部同心圆环（如 Level 7 圆桌上的悬空灯环）
        if (obs.innerRing || (levelId === 'level7_lab' && obs.circle)) {
            const ringR = obs.innerRing ? obs.innerRing.radius : (radius - 12);
            const ringW = obs.innerRing ? obs.innerRing.width : 8;
            ctx.beginPath();
            ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
            ctx.strokeStyle = '#34d399';
            ctx.lineWidth = ringW;
            ctx.stroke();

            // 发光细高光线
            ctx.beginPath();
            ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
            ctx.strokeStyle = '#e6fffa';
            ctx.lineWidth = 2;
            ctx.stroke();
        }

        ctx.restore();
        return;
    }

    if (obs.x + obs.w < camX - 150 || obs.x > camX + width + 150) {
        return;
    }
    if (levelId === 'level3_bank' && !obs.isOuterBorder) {
        if (typeof isObjectRevealed === 'function' && !isObjectRevealed(obs.x, obs.y, obs.w, obs.h)) {
            return;
        }
    }
    if (obs.invisible) {
        return;
    }
    if (obs.isOceanMask) {
        ctx.save();
        if ((levelId === 'level0_test' || levelId === 'level6_train') || levelId === 'level4_yacht') {
            let isUpper = obs.y < 360;
            let grad;
            if (isUpper) {
                grad = ctx.createLinearGradient(obs.x, obs.y + obs.h, obs.x, obs.y);
            } else {
                grad = ctx.createLinearGradient(obs.x, obs.y, obs.x, obs.y + obs.h);
            }
            
            // Outer fade to deep night-sea blue
            grad.addColorStop(0, 'rgba(34, 211, 238, 0.45)'); // Intense cyan at the hull edge
            grad.addColorStop(0.15, 'rgba(13, 148, 136, 0.28)'); // Rich teal
            grad.addColorStop(0.45, 'rgba(6, 182, 212, 0.12)'); // Soft glow
            grad.addColorStop(1, '#051429'); // Deep sea background
            
            ctx.fillStyle = grad;
            ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
            
            // Draw an extremely bright neon line along the inner jagged edge
            ctx.shadowColor = '#22d3ee';
            ctx.shadowBlur = 15;
            
            // 1. Layer of thick cyan glow line
            ctx.strokeStyle = 'rgba(6, 182, 212, 0.85)';
            ctx.lineWidth = 10;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();
            if (isUpper) {
                ctx.moveTo(obs.x, obs.y + obs.h);
                ctx.lineTo(obs.x + obs.w, obs.y + obs.h);
                if (obs.x < 2250) {
                    ctx.lineTo(obs.x + obs.w, obs.y + obs.h + 80);
                } else if (obs.x === 2250) {
                    ctx.lineTo(obs.x + obs.w, 360);
                }
            } else {
                ctx.moveTo(obs.x, obs.y);
                ctx.lineTo(obs.x + obs.w, obs.y);
                if (obs.x < 2250) {
                    ctx.lineTo(obs.x + obs.w, obs.y - 80);
                } else if (obs.x === 2250) {
                    ctx.lineTo(obs.x + obs.w, 360);
                }
            }
            ctx.stroke();

            // 2. Layer of intense white-cyan core line for superb brightness (发光感)
            ctx.save();
            ctx.strokeStyle = '#E0F7FA';
            ctx.lineWidth = 3.5;
            ctx.shadowBlur = 5;
            ctx.stroke();
            ctx.restore();
        } else {
            // Keep original level4 behavior (solid ocean mask)
            ctx.fillStyle = '#051429';
            ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
        }
        ctx.restore();
        return;
    }
    ctx.save();

    if (obs.type === 'solid' || obs.type === 'pool') {
        const levelId = (typeof levelManager !== 'undefined' && levelManager.getCurrentLevel) ? levelManager.getCurrentLevel().id : 'level1_airport';
        
        // 实体墙：阴影 + 渐变墙体
        ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        ctx.fillRect(obs.x + 4, obs.y + 4, obs.w, obs.h);

        let grad = ctx.createLinearGradient(obs.x, obs.y, obs.x, obs.y + obs.h);
        let wallStroke, gridStroke;
        
        if (obs.type === 'pool' || obs.label === 'SWIMMING POOL') {
            grad.addColorStop(0, '#0284c7'); // 湛蓝水体
            grad.addColorStop(1, '#0c4a6e'); // 深蓝底
            wallStroke = '#00e5ff'; // 亮青高光池边
            gridStroke = 'rgba(0, 229, 255, 0.25)'; // 水波网格线
        } else if ((levelId === 'level0_test' || levelId === 'level6_train')) {
            // 军用特别快车装甲车体外壳：暗黑装甲钢 + 冰蓝战术描边
            grad.addColorStop(0, '#1c1917');
            grad.addColorStop(1, '#0f172a');
            wallStroke = '#38bdf8';
            gridStroke = 'rgba(56, 189, 248, 0.2)';
        } else if (levelId === 'level7_lab' || levelId === 'level7_test') {
            grad.addColorStop(0, '#06201b');
            grad.addColorStop(1, '#02120e');
            wallStroke = '#10b981';
            gridStroke = 'rgba(16, 185, 129, 0.2)';
        } else if (levelId === 'level5_hotel') {
            // 闪灵红酒店大堂：奢华暗红色实心墙（深度极高，极易辨识）
            grad.addColorStop(0, '#360407'); // 深绛红色/红褐玛瑙
            grad.addColorStop(1, '#1A0102'); // 深沉血影红
            wallStroke = '#A81C21'; // 高饱和红色霓虹感轮廓，清晰脱俗
            gridStroke = 'rgba(168, 28, 33, 0.24)'; // 对应红线暗隔缝
        } else if (levelId === 'level1_airport') {
            // 机场关卡：亮白色/浅灰色实墙，搭配深灰高光描边与精致灰色网格纹
            grad.addColorStop(0, '#FFFFFF');
            grad.addColorStop(1, '#EAECEF');
            wallStroke = 'rgba(107, 114, 128, 0.85)'; // 深灰色描边
            gridStroke = 'rgba(156, 163, 175, 0.18)'; // 灰色网格缝隙
        } else if (levelId === 'level3_bank') {
            // 金库关卡：夜间战术装甲墙，深海夜蓝与高硬度钛钢底色，搭配皇家夜蓝高亮描边
            grad.addColorStop(0, '#1E293B'); // 深钛金灰
            grad.addColorStop(1, '#0F172A'); // 暗夜炭黑
            wallStroke = 'rgba(59, 130, 246, 0.85)'; // 皇家夜蓝高亮描边
            gridStroke = 'rgba(59, 130, 246, 0.2)'; // 深蓝拼接缝
        } else if (levelId === 'level4_yacht') {
            // 豪华游艇关卡：船身外框和全船实体墙改为尊贵亮白色（豪华游艇烤漆质感）
            grad.addColorStop(0, '#ffffff'); // 顶级亮白钢琴烤漆（游艇白）
            grad.addColorStop(1, '#f1f5f9'); // 渐变浅灰白色，增加立体光影
            wallStroke = '#cbd5e1'; // 钢银高精描边
            gridStroke = 'rgba(148, 163, 184, 0.12)'; // 船舱板拼缝
        } else {
            // 地铁关卡：深褐色/暗棕色车站实墙，搭配浅褐/暖沙高光与细腻褐棕色网格
            grad.addColorStop(0, '#543F33'); // 饱满的战术褐
            grad.addColorStop(1, '#271B16'); // 哑光暗沙褐
            wallStroke = 'rgba(140, 110, 90, 0.85)'; // 浅棕/沙色高光描边
            gridStroke = 'rgba(140, 110, 90, 0.18)'; // 褐棕色网格缝隙
        }
        
        ctx.fillStyle = grad;
        ctx.fillRect(obs.x, obs.y, obs.w, obs.h);

        // 墙面混凝土网格纹理（2026-11-29：pattern 一次填充，替代逐格 strokeRect）
        ctx.save();
        ctx.translate(obs.x, obs.y);
        ctx.fillStyle = getWallGridPattern(gridStroke);
        ctx.fillRect(0, 0, obs.w, obs.h);
        ctx.restore();

        // 高光描边
        ctx.strokeStyle = wallStroke;
        ctx.lineWidth = 1.8;
        ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);

        // 银行关卡额外细节：在边角绘制防爆铆钉
        if (levelId === 'level3_bank' && obs.w >= 16 && obs.h >= 16) {
            ctx.fillStyle = 'rgba(59, 130, 246, 0.6)';
            const rSize = 2.5;
            ctx.fillRect(obs.x + 3, obs.y + 3, rSize, rSize);
            ctx.fillRect(obs.x + obs.w - 3 - rSize, obs.y + 3, rSize, rSize);
            ctx.fillRect(obs.x + 3, obs.y + obs.h - 3 - rSize, rSize, rSize);
            ctx.fillRect(obs.x + obs.w - 3 - rSize, obs.y + obs.h - 3 - rSize, rSize, rSize);
        }

    } else if (obs.type === 'glass') {
        const levelId = (typeof levelManager !== 'undefined' && levelManager.getCurrentLevel) ? levelManager.getCurrentLevel().id : 'level1_airport';
        if ((levelId === 'level0_test' || levelId === 'level6_train')) {
            // 装甲列车车厢观景强化防弹玻璃
            ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
            ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 1.5;
            ctx.setLineDash([6, 3]);
            ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
            ctx.setLineDash([]);
        } else if (levelId === 'level5_hotel') {
            // 闪灵红酒店大厅：高级拉丝钢/银灰色防弹玻璃屏风 (不遮挡视线/阻挡枪弹与玩家)
            ctx.fillStyle = 'rgba(226, 232, 240, 0.16)'; // 银灰反光底色
            ctx.fillRect(obs.x, obs.y, obs.w, obs.h);

            // 银灰色反光斜条纹
            ctx.strokeStyle = 'rgba(203, 213, 225, 0.3)';
            ctx.lineWidth = 1.2;
            for (let sx = obs.x - obs.h; sx < obs.x + obs.w; sx += 12) {
                ctx.beginPath();
                ctx.moveTo(Math.max(obs.x, sx), obs.y);
                ctx.lineTo(Math.min(obs.x + obs.w, sx + obs.h), obs.y + obs.h);
                ctx.stroke();
            }

            ctx.strokeStyle = '#94A3B8'; // 银灰色高光边框
            ctx.lineWidth = 1.6;
            ctx.setLineDash([6, 3]);
            ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
            ctx.setLineDash([]);

            // 四边不锈钢银灰色加固底夹
            ctx.fillStyle = '#CBD5E1';
            const cs = 4;
            ctx.fillRect(obs.x - 1, obs.y - 1, cs, cs);
            ctx.fillRect(obs.x + obs.w - cs + 1, obs.y - 1, cs, cs);
            ctx.fillRect(obs.x - 1, obs.y + obs.h - cs + 1, cs, cs);
            ctx.fillRect(obs.x + obs.w - cs + 1, obs.y + obs.h - cs + 1, cs, cs);
        } else if (levelId === 'level3_bank') {
            // 银行防弹安全玻璃：半透夜蓝色 + 透视金属竖条纹
            ctx.fillStyle = 'rgba(59, 130, 246, 0.08)';
            ctx.fillRect(obs.x, obs.y, obs.w, obs.h);

            ctx.strokeStyle = 'rgba(59, 130, 246, 0.14)';
            ctx.lineWidth = 1;
            for (let gx = obs.x + 10; gx < obs.x + obs.w; gx += 16) {
                ctx.beginPath();
                ctx.moveTo(gx, obs.y);
                ctx.lineTo(gx, obs.y + obs.h);
                ctx.stroke();
            }

            ctx.strokeStyle = 'rgba(59, 130, 246, 0.85)';
            ctx.lineWidth = 1.6;
            ctx.setLineDash([5, 3]);
            ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
            ctx.setLineDash([]);
        } else {
            // 玻璃墙：半透明底色 + 虚线框 + 四角加固件
            ctx.fillStyle = 'rgba(0, 204, 255, 0.1)';
            ctx.fillRect(obs.x, obs.y, obs.w, obs.h);

            ctx.strokeStyle = 'rgba(0, 204, 255, 0.8)';
            ctx.lineWidth = 1.5;
            ctx.setLineDash([6, 3]);
            ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
            ctx.setLineDash([]);

            ctx.fillStyle = '#00CCFF';
            const cs = 4;
            ctx.fillRect(obs.x - 1, obs.y - 1, cs, cs);
            ctx.fillRect(obs.x + obs.w - cs + 1, obs.y - 1, cs, cs);
            ctx.fillRect(obs.x - 1, obs.y + obs.h - cs + 1, cs, cs);
            ctx.fillRect(obs.x + obs.w - cs + 1, obs.y + obs.h - cs + 1, cs, cs);
        }

    } else if (obs.type === 'low_wall') {
        const levelId = (typeof levelManager !== 'undefined' && levelManager.getCurrentLevel) ? levelManager.getCurrentLevel().id : 'level1_airport';
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.fillRect(obs.x + 3, obs.y + 3, obs.w, obs.h);

        // 2026-11-29：渐变按需建（原顶上先建 1 个，默认分支又建 orangeGrad 丢弃掉一个）
        let counterGrad = null;
        if ((levelId === 'level0_test' || levelId === 'level6_train')) {
            // 列车金库战术隔板矮墙
            counterGrad = ctx.createLinearGradient(obs.x, obs.y, obs.x, obs.y + obs.h);
            counterGrad.addColorStop(0, '#292524');
            counterGrad.addColorStop(1, '#1c1917');
            ctx.fillStyle = counterGrad;
            ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 1.6;
            ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
        } else if (levelId === 'level5_hotel') {
            // 闪灵红酒店大堂：高级古典实木胡桃色矮墙/前台 (视线遮挡/阻挡枪弹/可抛越手雷)
            counterGrad = ctx.createLinearGradient(obs.x, obs.y, obs.x, obs.y + obs.h);
            counterGrad.addColorStop(0, '#5A3825'); // 暖调胡桃木
            counterGrad.addColorStop(1, '#341D12'); // 深黑古董红木
            ctx.fillStyle = counterGrad;
            ctx.fillRect(obs.x, obs.y, obs.w, obs.h);

            // 仿木质年轮年纹雕刻拉丝理
            ctx.strokeStyle = 'rgba(28, 14, 8, 0.45)';
            ctx.lineWidth = 1.2;
            if (obs.w > obs.h) {
                // 横向木纹
                for (let wy = obs.y + 2; wy < obs.y + obs.h; wy += 4) {
                    ctx.beginPath();
                    ctx.moveTo(obs.x, wy);
                    ctx.lineTo(obs.x + obs.w, wy);
                    ctx.stroke();
                }
            } else {
                // 纵向木纹
                for (let wx = obs.x + 2; wx < obs.x + obs.w; wx += 4) {
                    ctx.beginPath();
                    ctx.moveTo(wx, obs.y);
                    ctx.lineTo(wx, obs.y + obs.h);
                    ctx.stroke();
                }
            }

            // 精美实木哑光金边包边
            ctx.strokeStyle = '#8E5E3C'; // 饱满的黄花梨/橡木棕
            ctx.lineWidth = 1.8;
            ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
        } else if (levelId === 'level3_bank') {
            // 银行关卡：战术琥珀橙底色，明确标注橙色物理属性！（视线被遮挡、枪支被阻挡、手雷可抛越）
            counterGrad = ctx.createLinearGradient(obs.x, obs.y, obs.x, obs.y + obs.h);
            counterGrad.addColorStop(0, '#D97706'); // 琥珀橙
            counterGrad.addColorStop(1, '#78350F'); // 深褐橙
            ctx.fillStyle = counterGrad;
            ctx.fillRect(obs.x, obs.y, obs.w, obs.h);

            ctx.strokeStyle = '#F59E0B'; // 战术亮橙高光包边
            ctx.lineWidth = 1.8;
            ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);

            // 橙色战术斜线条纹
            ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
            ctx.lineWidth = 1;
            for (let sx = obs.x - obs.h; sx < obs.x + obs.w; sx += 8) {
                ctx.beginPath();
                ctx.moveTo(Math.max(obs.x, sx), obs.y);
                ctx.lineTo(Math.min(obs.x + obs.w, sx + obs.h), obs.y + obs.h);
                ctx.stroke();
            }
        } else if (levelId === 'level4_yacht') {
            // 豪华游艇特殊属性低墙/护栏：深邃钛合金银灰，搭配精细拉丝钢格栅与极地冰蓝LED发光指示线
            counterGrad = ctx.createLinearGradient(obs.x, obs.y, obs.x, obs.y + obs.h);
            counterGrad.addColorStop(0, '#334155'); // 磨砂钢灰 (Slate 700)
            counterGrad.addColorStop(1, '#0f172a'); // 深邃钛黑 (Slate 900)
            ctx.fillStyle = counterGrad;
            ctx.fillRect(obs.x, obs.y, obs.w, obs.h);

            // 亮银钢边包围
            ctx.strokeStyle = '#94a3b8'; // 尊贵不锈钢银灰
            ctx.lineWidth = 2.5;
            ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);

            // 绘制精细的拉丝格栅肋条与铆钉，提供明显的工业外观和深度区分
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
            ctx.lineWidth = 1.2;
            if (obs.w > obs.h) {
                // 横向板：绘制密集纵向金属格栅
                for (let px = obs.x + 10; px < obs.x + obs.w - 5; px += 20) {
                    ctx.beginPath();
                    ctx.moveTo(px, obs.y + 2);
                    ctx.lineTo(px, obs.y + obs.h - 2);
                    ctx.stroke();

                    // 顶部与底部小铆钉点缀
                    ctx.fillStyle = '#cbd5e1';
                    ctx.fillRect(px - 1, obs.y + 1, 2, 2);
                    ctx.fillRect(px - 1, obs.y + obs.h - 3, 2, 2);
                }
            } else {
                // 纵向板：绘制密集横向金属格栅
                for (let py = obs.y + 10; py < obs.y + obs.h - 5; py += 20) {
                    ctx.beginPath();
                    ctx.moveTo(obs.x + 2, py);
                    ctx.lineTo(obs.x + obs.w - 2, py);
                    ctx.stroke();

                    // 左侧与右侧小铆钉点缀
                    ctx.fillStyle = '#cbd5e1';
                    ctx.fillRect(obs.x + 1, py - 1, 2, 2);
                    ctx.fillRect(obs.x + obs.w - 3, py - 1, 2, 2);
                }
            }

            // 绘制极地冰蓝LED指示发光条，凸显这是一个有“特殊物理属性（可抛雷/视线遮挡/阻挡枪弹）”的战术隔断
            ctx.save();
            ctx.shadowColor = '#00e5ff';
            ctx.shadowBlur = 4;
            ctx.strokeStyle = '#00e5ff'; // 极地亮青发光
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            if (obs.w > obs.h) {
                ctx.moveTo(obs.x + 4, obs.y + obs.h / 2);
                ctx.lineTo(obs.x + obs.w - 4, obs.y + obs.h / 2);
            } else {
                ctx.moveTo(obs.x + obs.w / 2, obs.y + 4);
                ctx.lineTo(obs.x + obs.w / 2, obs.y + obs.h - 4);
            }
            ctx.stroke();
            ctx.restore();
        } else {
            // 战术橙色低矮掩体 (原版经典战术橙：视线遮挡 / 阻挡枪弹 / 可抛越手雷)
            const orangeGrad = ctx.createLinearGradient(obs.x, obs.y, obs.x, obs.y + obs.h);
            orangeGrad.addColorStop(0, 'rgba(249, 115, 22, 0.28)'); // 亮橙
            orangeGrad.addColorStop(1, 'rgba(194, 65, 12, 0.38)'); // 深橙
            ctx.fillStyle = orangeGrad;
            ctx.fillRect(obs.x, obs.y, obs.w, obs.h);

            // 橙色战术斜线条纹
            ctx.strokeStyle = 'rgba(251, 146, 60, 0.32)';
            ctx.lineWidth = 1;
            for (let sx = obs.x - obs.h; sx < obs.x + obs.w; sx += 8) {
                ctx.beginPath();
                ctx.moveTo(Math.max(obs.x, sx), obs.y);
                ctx.lineTo(Math.min(obs.x + obs.w, sx + obs.h), obs.y + obs.h);
                ctx.stroke();
            }

            // 战术亮橙高光边框
            ctx.strokeStyle = '#FF9900';
            ctx.lineWidth = 1.8;
            ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
        }
    }

    const curLvlId = (typeof getCurrentLevelId === 'function') ? getCurrentLevelId() : '';
    if (obs.label && !obs.hideLabel && curLvlId !== 'level0_test') {
        const text = obs.displayName !== undefined ? obs.displayName : obs.label;
        ctx.font = 'bold 7.5px monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        // 2026-11-29 第三轮优化：标签宽度缓存（字体固定，文本作键；语言切换文本变即自动重测）
        const txtW = (obs._labelW && obs._labelW.t === text) ? obs._labelW.w : (obs._labelW = { t: text, w: ctx.measureText(text).width }).w;
        let labelX = obs.labelX !== undefined ? obs.labelX : (obs.x + 3);
        let labelY = obs.labelY !== undefined ? obs.labelY : (obs.y - 4);
        if (obs.labelY === undefined && obs.y < 95) {
            labelY = (obs.h > 20) ? obs.y + 12 : obs.y + obs.h + 8;
        }
        if (obs.tagXOffset) labelX += obs.tagXOffset;
        if (obs.tagYOffset) labelY += obs.tagYOffset;

        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fillRect(labelX - 2, labelY - 7, txtW + 4, 9);
        ctx.strokeStyle = 'rgba(100, 116, 139, 0.4)';
        ctx.lineWidth = 0.6;
        ctx.strokeRect(labelX - 2, labelY - 7, txtW + 4, 9);

        ctx.fillStyle = '#cbd5e1';
        ctx.fillText(text, labelX, labelY);
    }

    const isInfiniteBlind = (level0InfiniteBlindTimer > 0);
    if (blindActive && !isInfiniteBlind && (obs.type === 'pool' || obs.label === 'SWIMMING POOL' || inBlindZone(obs.x + obs.w / 2, obs.y + obs.h / 2))) {
        ctx.save();
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 1.8;
        ctx.strokeRect(obs.x - 1, obs.y - 1, obs.w + 2, obs.h + 2);
        ctx.restore();
    }

    ctx.restore();
}

function drawSecurityGates() {
    securityGates.forEach(gate => {
        if (typeof isObjectRevealed === 'function' && !isObjectRevealed(gate.x, gate.y, gate.w, gate.h)) {
            return;
        }
        ctx.save();

        const currentLevelId = (typeof levelManager !== 'undefined' && levelManager.getCurrentLevel) ? levelManager.getCurrentLevel().id : 'level1_airport';
        const isAirport = (currentLevelId === 'level1_airport');
        if (isAirport) {
            // === 关卡 1 机场安检金属探测门 (Airport Checkpoint WTMD - 半写实风，呼应值机台与转盘) ===
            const isAlarm = (typeof gateAlarmCooldown !== 'undefined' && gateAlarmCooldown > 0);
            const pillarW = gate.w + 6;
            const pillarH = 9;
            const pX = gate.x + gate.w / 2 - pillarW / 2;
            const openSpan = gate.h - pillarH * 2; // corridor height between posts

            // 1. 地面过道防滑耐磨垫 (深色耐磨橡胶垫 + 防滑纹理 + 黄黑安全防跌边界)
            ctx.fillStyle = '#09131a';
            ctx.fillRect(gate.x - 3, gate.y, gate.w + 6, gate.h);
            
            // 地板防滑肋条细纹
            ctx.strokeStyle = 'rgba(51, 65, 85, 0.45)';
            ctx.lineWidth = 1;
            for (let my = gate.y + pillarH + 4; my < gate.y + gate.h - pillarH - 4; my += 5) {
                ctx.beginPath();
                ctx.moveTo(gate.x - 1, my);
                ctx.lineTo(gate.x + gate.w + 1, my);
                ctx.stroke();
            }

            // 行人通行方向引导微箭头 (极淡极地青色)
            ctx.strokeStyle = isAlarm ? 'rgba(255, 51, 68, 0.3)' : 'rgba(0, 204, 255, 0.3)';
            ctx.lineWidth = 1.2;
            const midY = gate.y + gate.h / 2;
            ctx.beginPath();
            ctx.moveTo(gate.x + 4, midY); ctx.lineTo(gate.x + gate.w - 4, midY);
            ctx.moveTo(gate.x + gate.w - 8, midY - 3); ctx.lineTo(gate.x + gate.w - 4, midY); ctx.lineTo(gate.x + gate.w - 8, midY + 3);
            ctx.stroke();

            // 门框地基外侧黄色警告虚线
            ctx.strokeStyle = 'rgba(234, 179, 8, 0.4)';
            ctx.lineWidth = 0.8;
            ctx.setLineDash([3, 2]);
            ctx.strokeRect(gate.x - 4, gate.y - 1, gate.w + 8, gate.h + 2);
            ctx.setLineDash([]);

            // 2. 南北两侧超宽重型探测立柱 (Walk-Through Metal Detector Archway Columns)
            const gateStroke = isAlarm ? '#FF3344' : '#00CCFF';

            // 顶部立柱 (North Pillar)
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(pX, gate.y, pillarW, pillarH);
            ctx.strokeStyle = gateStroke;
            ctx.lineWidth = 1.4;
            ctx.strokeRect(pX, gate.y, pillarW, pillarH);
            // 柱体多区段感应 LED 阵列 (Multi-Zone Detection Indicator LEDs)
            for (let li = 0; li < 3; li++) {
                const lx = pX + 4 + li * 7;
                ctx.fillStyle = isAlarm ? '#FF3344' : (li === 1 ? '#00CCFF' : '#00FF66');
                ctx.fillRect(lx, gate.y + 2, 4, pillarH - 4);
            }

            // 底部立柱 (South Pillar)
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(pX, gate.y + gate.h - pillarH, pillarW, pillarH);
            ctx.strokeStyle = gateStroke;
            ctx.lineWidth = 1.4;
            ctx.strokeRect(pX, gate.y + gate.h - pillarH, pillarW, pillarH);
            // 柱体多区段感应 LED 阵列
            for (let li = 0; li < 3; li++) {
                const lx = pX + 4 + li * 7;
                ctx.fillStyle = isAlarm ? '#FF3344' : (li === 1 ? '#00CCFF' : '#00FF66');
                ctx.fillRect(lx, gate.y + gate.h - pillarH + 2, 4, pillarH - 4);
            }

            // 3. 中央贯通式高敏电磁与光幕感应束 (Dual Optical / EM Scan Sensors)
            // 两道纵向高敏光栅
            ctx.strokeStyle = isAlarm ? 'rgba(255, 51, 68, 0.85)' : 'rgba(0, 255, 102, 0.65)';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(gate.x + 6, gate.y + pillarH);
            ctx.lineTo(gate.x + 6, gate.y + gate.h - pillarH);
            ctx.moveTo(gate.x + gate.w - 6, gate.y + pillarH);
            ctx.lineTo(gate.x + gate.w - 6, gate.y + gate.h - pillarH);
            ctx.stroke();

            // 动态扫描脉冲光点 (沿光幕上下移动)
            const pulseT = ((Date.now() % 1400) / 1400);
            const pulseY1 = (gate.y + pillarH + 4) + pulseT * (openSpan - 8);
            const pulseY2 = (gate.y + gate.h - pillarH - 4) - pulseT * (openSpan - 8);
            ctx.fillStyle = isAlarm ? '#FF3344' : '#00FF66';
            ctx.beginPath(); ctx.arc(gate.x + 6, pulseY1, 1.8, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(gate.x + gate.w - 6, pulseY2, 1.8, 0, Math.PI * 2); ctx.fill();

            // 4. 战术标签铭牌 (呼应 CAROUSEL / CHECK-IN 的文字标签规范)
            ctx.font = 'bold 7.5px monospace';
            ctx.textAlign = 'left';
            const txt = gate.label + (isAlarm ? ' [ALARM]' : ' [SECURE]');
            const txtW = ctx.measureText(txt).width;
            let gateLabelX = gate.labelX !== undefined ? gate.labelX : (gate.x - 5);
            let gateLabelY = gate.labelY !== undefined ? gate.labelY : (gate.y - 4);
            if (gate.labelY === undefined && gate.y < 95) {
                gateLabelY = gate.y + gate.h + 8;
            }
            if (gate.tagXOffset) gateLabelX += gate.tagXOffset;
            if (gate.tagYOffset) gateLabelY += gate.tagYOffset;

            ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
            ctx.fillRect(gateLabelX - 2, gateLabelY - 7, txtW + 4, 9);
            ctx.strokeStyle = isAlarm ? '#FF3344' : '#00FF66';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(gateLabelX - 2, gateLabelY - 7, txtW + 4, 9);

            ctx.fillStyle = isAlarm ? '#FF3344' : '#00FF66';
            ctx.fillText(txt, gateLabelX, gateLabelY);

            ctx.restore();
            return;
        }

        const isSubway = (currentLevelId === 'level2_subway');
        if (isSubway) {
            // === 关卡 5 地铁站厅智能自动剪票/验票拍卡闸机 (Subway AFC Retractable Flap Turnstile Gate) ===
            const isAlarm = (typeof gateAlarmCooldown !== 'undefined' && gateAlarmCooldown > 0);
            const pillarW = gate.w;
            const pillarH = 10;
            const openSpan = gate.h - pillarH * 2;

            // 1. 地面黑色防滑通道导流垫 (Transit Floor Guide Mat)
            ctx.fillStyle = '#090d16';
            ctx.fillRect(gate.x, gate.y, gate.w, gate.h);

            // 通道中心高亮通行导向箭头 (Directional Transit Arrow)
            ctx.strokeStyle = isAlarm ? 'rgba(239, 68, 68, 0.6)' : 'rgba(56, 189, 248, 0.6)';
            ctx.lineWidth = 1.4;
            const midY = gate.y + gate.h / 2;
            ctx.beginPath();
            ctx.moveTo(gate.x + 3, midY); ctx.lineTo(gate.x + gate.w - 3, midY);
            ctx.moveTo(gate.x + gate.w - 7, midY - 3.5); ctx.lineTo(gate.x + gate.w - 3, midY); ctx.lineTo(gate.x + gate.w - 7, midY + 3.5);
            ctx.stroke();

            // 2. 南北两侧流线型拉丝不锈钢机箱 (North & South Brushed Stainless Steel Pedestals)
            const gateBoxStroke = isAlarm ? '#ef4444' : '#38bdf8';

            // 北机箱 (North Turnstile Pedestal)
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(gate.x, gate.y, pillarW, pillarH);
            ctx.strokeStyle = gateBoxStroke;
            ctx.lineWidth = 1.4;
            ctx.strokeRect(gate.x, gate.y, pillarW, pillarH);

            // 北机箱刷卡感应区与通行指示灯
            ctx.fillStyle = '#020617';
            ctx.fillRect(gate.x + 3, gate.y + 2, 7, pillarH - 4);
            ctx.fillStyle = isAlarm ? '#ef4444' : '#06b6d4';
            ctx.fillRect(gate.x + 4.5, gate.y + 3.5, 4, pillarH - 7);
            ctx.fillStyle = isAlarm ? '#ef4444' : '#22c55e';
            ctx.fillRect(gate.x + pillarW - 8, gate.y + 2.5, 5, pillarH - 5);

            // 南机箱 (South Turnstile Pedestal)
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(gate.x, gate.y + gate.h - pillarH, pillarW, pillarH);
            ctx.strokeStyle = gateBoxStroke;
            ctx.lineWidth = 1.4;
            ctx.strokeRect(gate.x, gate.y + gate.h - pillarH, pillarW, pillarH);

            // 南机箱刷卡感应区与通行指示灯
            ctx.fillStyle = '#020617';
            ctx.fillRect(gate.x + 3, gate.y + gate.h - pillarH + 2, 7, pillarH - 4);
            ctx.fillStyle = isAlarm ? '#ef4444' : '#06b6d4';
            ctx.fillRect(gate.x + 4.5, gate.y + gate.h - pillarH + 3.5, 4, pillarH - 7);
            ctx.fillStyle = isAlarm ? '#ef4444' : '#22c55e';
            ctx.fillRect(gate.x + pillarW - 8, gate.y + gate.h - pillarH + 2.5, 5, pillarH - 5);

            // 3. 中央半透明阻挡翼闸/剪式拍打门 (Retractable Acrylic Flap Barrier Wings - 留出宽敞中心通行空间)
            // 北阻挡翼 (North Flap Wing)
            ctx.fillStyle = isAlarm ? 'rgba(239, 68, 68, 0.75)' : 'rgba(16, 185, 129, 0.75)';
            ctx.beginPath();
            ctx.moveTo(gate.x + gate.w / 2 - 2, gate.y + pillarH);
            ctx.lineTo(gate.x + gate.w / 2 + 2, gate.y + pillarH);
            ctx.lineTo(gate.x + gate.w / 2 + 5, gate.y + pillarH + openSpan * 0.3);
            ctx.lineTo(gate.x + gate.w / 2 - 5, gate.y + pillarH + openSpan * 0.3);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = isAlarm ? '#ef4444' : '#10b981';
            ctx.lineWidth = 1;
            ctx.stroke();

            // 南阻挡翼 (South Flap Wing)
            ctx.fillStyle = isAlarm ? 'rgba(239, 68, 68, 0.75)' : 'rgba(16, 185, 129, 0.75)';
            ctx.beginPath();
            ctx.moveTo(gate.x + gate.w / 2 - 2, gate.y + gate.h - pillarH);
            ctx.lineTo(gate.x + gate.w / 2 + 2, gate.y + gate.h - pillarH);
            ctx.lineTo(gate.x + gate.w / 2 + 5, gate.y + gate.h - pillarH - openSpan * 0.3);
            ctx.lineTo(gate.x + gate.w / 2 - 5, gate.y + gate.h - pillarH - openSpan * 0.3);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = isAlarm ? '#ef4444' : '#10b981';
            ctx.lineWidth = 1;
            ctx.stroke();

            // 4. 红外对射光幕传感器 (Infrared Optical Beams)
            ctx.strokeStyle = isAlarm ? 'rgba(239, 68, 68, 0.65)' : 'rgba(56, 189, 248, 0.35)';
            ctx.lineWidth = 0.8;
            for (let iy = gate.y + pillarH + 7; iy < gate.y + gate.h - pillarH - 5; iy += 8) {
                ctx.beginPath();
                ctx.moveTo(gate.x + 3, iy);
                ctx.lineTo(gate.x + gate.w - 3, iy);
                ctx.stroke();
            }

            // 5. 战术标签铭牌 (AFC Gate Tag)
            ctx.font = 'bold 7.5px monospace';
            ctx.textAlign = 'left';
            const txt = (gate.label || 'TICKET GATE') + (isAlarm ? ' [LOCKED]' : ' [READY]');
            const txtW = ctx.measureText(txt).width;
            let gateLabelX = gate.labelX !== undefined ? gate.labelX : (gate.x - 5);
            let gateLabelY = gate.labelY !== undefined ? gate.labelY : (gate.y - 4);
            if (gate.labelY === undefined && gate.y < 95) {
                gateLabelY = gate.y + gate.h + 8;
            }
            if (gate.tagXOffset) gateLabelX += gate.tagXOffset;
            if (gate.tagYOffset) gateLabelY += gate.tagYOffset;

            ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
            ctx.fillRect(gateLabelX - 2, gateLabelY - 7, txtW + 4, 9);
            ctx.strokeStyle = isAlarm ? '#ef4444' : '#38bdf8';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(gateLabelX - 2, gateLabelY - 7, txtW + 4, 9);

            ctx.fillStyle = isAlarm ? '#ef4444' : '#38bdf8';
            ctx.fillText(txt, gateLabelX, gateLabelY);

            ctx.restore();
            return;
        }

        // 1. 地面安检警示区域 (Floor indicator: subtle red glow zone)
        ctx.fillStyle = 'rgba(255, 51, 68, 0.05)';
        ctx.fillRect(gate.x, gate.y, gate.w, gate.h);

        // 2. 侧边机箱柱体 (Top and Bottom posts/pillars of the walkthrough detector frame)
        const pillarW = gate.w + 4;
        const pillarH = 7;
        const pX = gate.x + gate.w / 2 - pillarW / 2;

        // 顶部立柱 (Top Post)
        ctx.fillStyle = '#1e293b'; // 钢灰色
        ctx.fillRect(pX, gate.y, pillarW, pillarH);
        ctx.strokeStyle = '#ef4444'; // 红色警示包边
        ctx.lineWidth = 1.2;
        ctx.strokeRect(pX, gate.y, pillarW, pillarH);

        // 顶部小红/绿LED工作指示灯
        ctx.fillStyle = '#ef4444';
        ctx.beginPath(); ctx.arc(pX + 3, gate.y + pillarH / 2, 1.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#22c55e';
        ctx.beginPath(); ctx.arc(pX + pillarW - 3, gate.y + pillarH / 2, 1.2, 0, Math.PI * 2); ctx.fill();

        // 底部立柱 (Bottom Post)
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(pX, gate.y + gate.h - pillarH, pillarW, pillarH);
        ctx.strokeRect(pX, gate.y + gate.h - pillarH, pillarW, pillarH);

        // 底部小红/绿LED工作指示灯
        ctx.fillStyle = '#ef4444';
        ctx.beginPath(); ctx.arc(pX + 3, gate.y + gate.h - pillarH / 2, 1.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#22c55e';
        ctx.beginPath(); ctx.arc(pX + pillarW - 3, gate.y + gate.h - pillarH / 2, 1.2, 0, Math.PI * 2); ctx.fill();

        // 3. 中央红外检测光束 (Infrared beam)
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(gate.x + gate.w / 2, gate.y + pillarH);
        ctx.lineTo(gate.x + gate.w / 2, gate.y + gate.h - pillarH);
        ctx.stroke();

        // 4. 安检门外框轮廓描边
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.3)';
        ctx.lineWidth = 1;
        ctx.strokeRect(gate.x, gate.y, gate.w, gate.h);

        // 5. 关卡文字标识 (CHECKPOINT / GATE)
        ctx.font = 'bold 7.5px monospace';
        ctx.textAlign = 'left';
        const txtW = ctx.measureText(gate.label).width;
        let gateLabelX = gate.labelX !== undefined ? gate.labelX : (gate.x - 5);
        let gateLabelY = gate.labelY !== undefined ? gate.labelY : (gate.y - 4);
        if (gate.labelY === undefined && gate.y < 95) {
            gateLabelY = gate.y + gate.h + 8;
        }
        if (gate.tagXOffset) gateLabelX += gate.tagXOffset;
        if (gate.tagYOffset) gateLabelY += gate.tagYOffset;

        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fillRect(gateLabelX - 2, gateLabelY - 7, txtW + 4, 9);
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.4)';
        ctx.lineWidth = 0.6;
        ctx.strokeRect(gateLabelX - 2, gateLabelY - 7, txtW + 4, 9);

        ctx.fillStyle = '#f87171';
        ctx.fillText(gate.label, gateLabelX, gateLabelY);

        ctx.restore();
    });
}

// 统一精细武器矢量绘制函数 (1步枪-AR15, 2手枪-GLOCK, 3狙击枪-R700, 4冲锋枪-SMG, 5手雷-M67)
// 实验优化：武器图标 SVG 矢量（2026-11-06）
// 每个 SVG 用 viewBox 0 0 44 30，枪口朝左，与原来 fillRect 绘制方向一致。
// CURRENT 会被替换成传入的 color 参数。
// 武器真实照片剪影（用户提供，去白底透明 PNG，440px 宽）
// 1=XM8步枪 2=MK23手枪 4=SCAR-H射手步枪 5=XM25榴弹发射器
// 枪口朝左（用户确认）
// 武器图标三级隔离（测试版V1，用户要求写进代码，勿再混装）：
//   L0 地狱关：不用任何照片图标，走 drawWeaponSilhouetteOriginal（fillRect 剪影）。
//   L1–L6：WEAPON_PHOTO_L16（用户剪影合图，id 3 = 冲锋枪）。
//   L7/L8：WEAPON_PHOTO_L78（V24 旧照片，id 3 = GEN-12 霰弹枪）。
// 三套互不共用：改 L1–L6 只动 L16，改 L7/L8 只动 L78，改 L0 不动照片表。
const WEAPON_PHOTO_L16 = {
    1: 'data:image/png;base64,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',
    2: 'data:image/png;base64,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',
    3: 'data:image/png;base64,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',
    4: 'data:image/png;base64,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',
    5: 'data:image/png;base64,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',
};
// L7/L8 专用（V24 旧照片；id 3 是霰弹枪，不是冲锋枪）
const WEAPON_PHOTO_L78 = {
    1: 'data:image/png;base64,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',
    2: 'data:image/png;base64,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',
    3: 'data:image/png;base64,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',
    4: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAbgAAACMCAYAAAAOVry8AAAm+UlEQVR42u2deZxsVXXvv6uq+16Gy2WeB9EICAIi4JzghIQkDoA4oIl+nkN80ad5Pv0k6jMx+omJikmMxo9zUMMzTijgTERkiAMqo8yjMnjhwmW6c1fV7/2x1761+9yq6uru6u7q6vX7fM6naleds88++5yzfnutvfZaEAgEtoKkmn+eoYSGbw9Keo6kmqR69FQgEAgEFiO5PVZSU1LLtwknu7P9/yC4QCAQCCwqghvzz7c4oWVikxOeJB0TJBcIDDdq0QWBwNYc559P7PHf30Y3BQKBQGAxaW/mnysk3enaWqvQ4LK5siHpEEmWTZqBQCA0uEBgMcCAbbv83gTqwEvNTMAySXVJY122eM8CgUAgsOAaXHYwOVDSI4XGpso8XEvSjZJWRK8FAsOJseiCwBIiL3PNS1vUMbNmBw0N4FHACqDF1paOmtdxEPBjSTf5b63KfvnYL5rZ9yTVzKwVdyIQCIILBAYKNyc2+iTCqcyK5iR3jG+9sI+kH3QhwUAgEAQXCMxcczMzSdofeAbwkBPUJuBCM2tM5kGTpMMrWlg3kmv1IK08V7fRNbfWIK+pg9ZpxfdJuxdaq5zoA4EguEBgBFB3ze1E4NOV/w6TdCNt55GWpJXAYU4KNkXdtR4EmP/bQ9JBwGYz+80AyK1q6tQ0j693MM0GAkFwgcAixmYnsYY/+wasLYW9pG8CTwH2cuKYzULuTHxHATcAGyUdZma3z2Y+zsxaksa9uCuwh2uHewKPLog5f94APAhMALeY2UQ8CoEguEBgtFArNJ6ml0+WdKWT3zrghRVyGARyXdsyi6U5mRQlnQT8i/+8M7Bjn1U0gTslfcTMPhJOL4FAILDI4WvRTNKr1RnrJK2WdJu7/zc1eDS87md5W5YXi8rN21jvcQ11//ybHudoelix6tbqsO+Hy3oDgdDgAoHFiaY7jpwJPAwcSHu5wFnAXcD2wAHAL4BlA9bgSi3uAHfy2FQQTCs7umSHmC7HQ5pHzN6gdSY7ltT60BAn/LinVeoNBILgAoFFpr1lr8gVwL7AKjP7ZvH/c4FlZnajNC+yfhdvy6nAt8zsfm/HK4EHzew7UxDdBie0fsisE/Jxm+LpCAQCgcVNcDkzwEsK89yXJR0j6b1evlHSsZJeU0QpGTSy2fOHks717+dJOlnSp4r9vliaLovryBFWLihMnjM1lUrSuWW9gUAgEFggLcwTjNYqQr/8vdu2zD9P8tBb92s4MNGhPFEQ8PKSfIo5uFfPkuDyOd5XDgACgVFEjN4CQ09uZiYza/lWhtkqf++2bfbPs4GVwG7AY4AXAacDl3Y4bV5K0GLwc1Qtr3+s+J7Ldf/+MmAv95isvqN3DqgdFk9XYNQRo7fA0JObpB2A3f3ndWZ2j/+/nDSvNpUgF7ATyblEJEeLDcD5JCeT5aTcbycBRzsRlmj4YNAGQAy1KQaYdXrPjy0bpcFtJSILEWUlEAQXWArkVksfOgr4DmkxswFrJd3tu20H7NcnwfVyh78cuAw4B/iwk8iTgeOAp1bek6bXN1Mnj37JZ3MPDXAQWLtA97Rci9iqElphMh0U0fU7IBEpjFmsCwyCCwTmHDUza0j6Q2Af2nEdd6T/hc100MSqxDfm2lvO3v0Q8CPgEuDdTgTHAKeQXOtXVIRic4DaXY5tWSdFJPldUWcWvNe59rktM1vKkPe/rBORuEZVjXNZLnxvzkTLcm18q3ic7lGqpLzZ2kpc0AWzGsTrFwQXCMyprPHPo2kHC1YHodyvgLcez3s517YjcLJvAFcVmt3DJFPp8cCzgSMqdbYK7c4GdP1V8lnrpDpbtKrmQdhiIhyYgM+E6fOJRwBPB/b2QUOeDxVgku4ixQrdGbiGFFnG+mhP3icnqN1AO3PDHqS0Rp0GA/m3m4F7gVvN7NYguSC4QGCukUf6j6O97sumSWp9a4sVoZeJqg4c6RvAPcAFwIXA94Ad/L/nAYeQ5vlmS2o56PPabNJTWqBXN7MJSY8izRn2ynLQD3Hu6POb44XW1gR2IZl+VwCPkOY49yrO93NgdZ/EA8kM2ZJ0GnDmFG3eA/jEAj5zGyWdbGbfj4DUo4HwpAoMp/rWdjD5pY/2ZyrQB0G0+dzV898AnEcyaa4iBTs+EXg5bTPqdN6xTBhN4LHVzAM+P/UD4Dm0TbYzuR4DbgKON7M7Kue4GdjfB78NtnZqOdPM/mwa97EOfBR4I22TbtkvnQYXg5ZN/WiADR84vN/M3i1pbKHNpYHQ4AKjTW67kMJnLeRgbCvHCNpzd4f49mbXan4FfMv//4uCTKYz4MwmzhdI+knl3H/j5NZi5lkOsunuYOCHkj5Ke+5vJWnuL59zWeWaDThe0puZbNYdB57E1h6iLeBQUjYF9SFz+kk0O6ePHvDYPkkxEBpcIDAjgstR8/cHbnWhqCF8XlWQ2HwJ5kFpsr3qqabbmS1mqm3OJ3Ibv2FmLw4TZWhwgcB8CPPGED+nVgjuqnY3iGvv5BQxKCLNGlarg0zoNddZmhn7Pc9iyliwIl67ILhAIKwM3cluUAQ0130xk7V8NuJyI9bBjRAiVFdgmEnt8aR5oCZhTg8EAkFwgRHCdkFsgUAgCC4wighzUSCeuUAQXCAQCAwA20aOvCC4QCCez8AoPmsHkOZ9O4YyC4QACQQGhbUM5/q3wOhiBSksWiz0DoILBOYEWbhcS0obUyMiSwTm55m7lRSTshYkFwQXCMwlQnMLzDfBrfEIJvHsjQBioXcgMHfCMn+vpvepTbOOVjEgHbTgzQlcbRpta05To64vIsIImRgEFwgsCFkMezs7herqFu5qKoFvFYKYzrH9YqZBm2eaxWAxWIximUAQXCAwL6gN+TOaYznmMF2l4F/rv99HSqVTJuU8so+6N5LicDaAG/23o70/chZxddASsybWYnLOtk7Bk+vAz0ipcw4ieQ8+oQeBCZgAfkyaH+2VEy7/tz3wetqxL/sluYEmXp2GVhoyMQguEJgXre0hUpLRfYeQ1GpMjuX4AHAR8F3gp6QM0QAPm9mGLReWXM9/6WRVFfiZgO4FngasBxpmdp8f+xLgqwUB2RSDg6nwPjN7T9G2bYHbSHntqm3L0fYvNrM/nNbNlL4CnEHKMzdB51xw5fWX23wh5727q4++DQTBBQIzg+eCMzN7WNLvnOAWarlA1fRYktpNwH8DFwPnmdmdXQR8bveYZ+W+zQlOXc63EqiZ2SpJ5olOzcy+JukU4IOuCWYSuKHQGMe9v24r+qtMf7O7f37TzE6XtMzbtR7YjZSVvFNf5/Ke3p46k3PC9biddr6kJwE/AR7TZ7/fQ/Kg7Tdz+GxwP3A7cAfwIb9fkSpnFGRJdEFgKFW4dtLTq4HDmd85nDIlTHUQ+AvgCuArrs1sLtqcnSkmCf7sbu7/t4BvA39M5zxp+TqvBl5iZjfMU3/vCZwJHN+jr7P2epyZ/VTScpIJtdp3qgxWxsysIelQ4FSSORRSMtSVtOe9VgGfdMK+lWSmnXOCK+9hIAguEJgPgVs3s6akr7lQnOukmZnUqmlvNjghfQ+40swuq7Yzk5qZtfq8pjOBV/a4pqxBPQB8lHaWcPn+jYrQH/fPfUgmwFW+396khcs3FURRJmjdkZTZey/gdb5/L005E9/NwAlmdls/A5V8PjNrdPg/J7PVVP0318+bt7MZ699GB2GiDAz74OuuQjD3IriZCsdyPi2/D6uBbwJXAt83s1u7COXWNLM+52u6xsktO4t0Mge2gJ2B9/g2H5hKS86OLY8FLpX0eeASYE2xz29Ic6fmpPVQcf86aU+Nol9rBRHPG8mYmSJ7dxBcILAQ+BX9ORzM1HyZj7vbNaULgPOzY0cnLa2TJjINLRGSV2TpdVnNkp01rBbTc+VXhUgzUdR67J+Jp95nH2by3Q14u29UNN4Nmagk3UDb1HgV8Ahbmx1vBi4kzYMpNKjAoEfJgcBQoXDM2MkF435THHInyTw3HSJYQ/J4vJDkJPJIRUuDPkyP070un5d6K/Amkmfhsj4ObfS4jvJ9tinKA7sU2iZdG8BA47Nm9vo8XxdvQCAILjASRFaO2MtyQQZ7k8x1pTZS1VZuAzZVnml1KG85pipIXVPbovlU2+XHqJ9yt2urHDMGHAjsAhwGPNqJ/NHAIcAehXY1iHe1WZBQVXsblCyokm6rx3+ZuMeB7wAnkaxKjYpjzpb5uWzGzCZF79OaD0RUlMtj6t7vzX7qKI4py51MyV0HPqGFBsEtRWFeY+u1RbUOL39pwsmOBa3CPFQv/m8V/2NmrUo+K00h9Kfcx+vccs4+z0GHOmrVcuUzE9qk8lzfj0x03c7XiXR7EV8vkisFaq95H0k7OPGJ5ChyqD8rm4EdXPPbk7RWruX7bOdEucG/H0ByJHnE69pmCF+L7GhzuZkdPZVG362fu93fUvvuMgjpuU9+ZqerxWeHopB6C4uYg5vP0UR6SVpdRtXTMU91LXd6YTu8nOpj5F0VAs1uL2+Xc3Sqo1Wto8PncjPbVLiWb/Fu88+8RmyNpHEX5MvMbLULo2Uu7NcUg4OdgHVmtsH32RnYaGbrSHm/tge2MbP7XcDVgR1z2Ul3V9Ki7Qlv007A5mzWdJf5FUUdNWCnah1mdr9/l6Td/LoerBKe1/tI0ZfXdun7Xf08t3h5JXAEcLn3157Ak13D3cn75FDXHB/2dv4FsCsLm5ponaQdgWOBnwPr/D4cB6wys3z9xwLbm9mF3s97Oqn/zMzW+8DgScBt2ctT0jOBDWZ2qZePIK0HvMifsV2Ao4CrzWy17/MHwM1m9jsv709a3pD7aAK4rsu7tLk0dwcCS0FzQ9JzJZ0u6R/880BJz5N0hqQfSjpC0hMlfUvSJZL+XNLekj4t6SJJr5K0nR/7ZUl/5wuBP+D7n+Xn+T9ePsfLb/LyRV7fUZIu9t+eImmZpPO9/EpJ20j6jpc/5HV82Muf8/K7vHy+pLqkZ3n5Akn7STrAyxdKeqof81/+23u8/ElJ10v6uJf/p6RbJf1X0V/XSfq1pF0k7Sbpd5Luk3S473ODpIckvcPLZ3o598VrvXyjpOWS9pH0gJ/nAN/nckkPSnp+0a6HJL3Xy6/z8g8k1SQ91su3Sdrd++vn/luu4/1ePtnLJ3j505LGJO3h7bhS0rjfx495v/+eH/PXkm6W9MosmCWtlfSFTGaSVktquQBG0jedPN/p5Zd7Od+3nb3/riqez+t8n6bmHw3//KH3mYrn43gv/9zv3V7eZyqeqdO9/FdefpuXL5W0vz+XkjTh79YOft8k6RX+rH7Kyx/3+/kKL1/s/z/Gn7MqHqpsD3r7Vvm9HIukqYGlQHB1//x+5QW5TNKaonytpJuK8ioXgBkbJP24KLckfa9S51mF0JCk70raWJQvrJzjaknnFeU7JX2jQ50l/kPSpso57irKl7hQyri+Usc6SV+vXMfXJN1f/PalQhBlYXNOUb6mUm76PhuK366QdE9R/rHvU17rr4vyfX5Mo1LH2qJ8naRbivJvnYQy1voxG4trvcKJKOPGisC8qSAZeT9Uz3uFk3smhSsqddzpv232vnjQn53fef+u93tdtv1Wv/5NWnhs9j5rOhld4e9GJt1b/H1o+rbG95nw8ia/3nXFMZuK/sgkd7eXG17e6P3T8O2B4hzy/yeKZ6xZ+b8Xjinf/0DMwY0qwWVz2/uBv3KT4lhhIm4weYFxNkHVu/zfKP4vwwqV6U6qdcy2nKNzlJPts62zkxt7mRqmU7mTK3z1We40J1h1UOnlsNJvHeUxeY60byeXLnWIycsCusWr7Fbu65FcAu//oM2t3eauu00p1IG3mdlHwjN04RAJT+eP5HIQ3bFiK2McZkeR7DSSnTpaxf/ZNTuXGyTPQRX7bvT5gfzbJtru8zU/Jju31Px7o1KeYHLMxSxkM6E2CkFcpx2JvSyX19Gi7UxQXscWj7eijlrRzlalXaVbeqtSLuuoEoZ1qKNcZ1bW0epCOt2OKYMvl3WoS9mmqKNeOabWoQ4qdZTlUviWIcPU47zDREpU+r1bWVNcb6cF41OVe+1jXRSETlt+Zn9/CiIMzDHCyWS+VOXkWDAxxQCj1uUFKstlJPnxPu7pVOV6h3K9w4h02TTrmOq66j3K/Zxjqjo77VOfZn/3c4/6uWe2SOoYJovSIK5vuuV+9+kXK4rA1M2pBsAVz00NuD+3nKqLV+8kWdVlgN51n5nUMZW8DIJbPJpbS9KBpLxYmqVgyaPJ9cCHSZHQewWkzfuvJkWM6Dd4bW7jY4C3krzbZtv2QGCpYCNwu5smGx3W0VlptiyXxwwwsIC6yKRy3WPHMGVFoAPoEOygUkenNaVbLYmaDmmV85azWW4RBDf3qPv82wkkV+TGLPs9myg/W+bymkOCfi/J7Xqugx0HAiMxpnXBvgZYLem1pCUqX+6m0Ti51YuF5wfhYctm2Zb9SctoSqw2s3t7kNW2ZvZIB8Iaq2iBzV6E5se3etTRC60Oy5Bm1BdBcPOHQc93rPMHZozOYZz6HtF1MW20SHnFjg/NLRDoG5ko9gHeXQjpvUm5A42UvWF7M/uS//dG4K89NdQupHWLdw6A4PZh6zBwD0j6KSnl073AHwBPLN7v5ZLuJWV6v54UVOD3SVkntgSXkHQRKRg5pHWIzy74xCTdCPzQZdM2wImkwAP9OP80fBlLC/iymZ1VXUc73ZsRmDsNKHtQvhb47AA0uHz8B8zsnXPhoVW0+c+AL4b2FgjMSJMrHYM6vT9fB/7cCe8K+otJutSwCdjfAzlMW5OLUfn8YdAEsXwe2hxeYIHAzDW5OpM9pLNHZvZUPhU4j5S9/ERSVvYJJnu8zmbrFrEoe07nrXpMq/J/s0PdjR51tDqcoznNtjed3JYBT58pX4WJcv6wfkBacz4+x+2bCzfvbP8+IjT9QGAgqFUGu3mZz7Gk7OXXkLyix+f4nbM+BtvWB5nMh3KUtd9nAud065MiqW653CcIbp6QCeiKAWtydb+xY5KaU5DhdB4oSDZ0EWbJQGAukdfC7lhoKYE+yTQvp3CzpUKDG52bLeDxpIDAD87Z8GnrdXuBQGBu3udw5OqOtR1H7+10SDuSEvAeQHKYOZYUcP3bQXDzBxtgPSJFxD9b0sWuHa7rsN8xTD1Xl80Ad5C8qjb67+P+wAyy7YFAoPM7He9Yd2znSxlqrrXlOc2nAf9Iyp24I1s76bzAOizIg9k5FfR7o+YzNYcG0PaZtjeHd3occHU8q4FAoE+ZlcOqLVXNLntvn29mx2/VQdJ/M9m0Wy7FMsDGuuQoCwz6aU1zWoMm9uYU9U13oNIplFOMLAOB+Se3avD1pTgfnmXPfpKeATxEe43ucSRTZKOQU1spa+Z5tZ5LO+jvsXSOcdjvTbkZWEXnkFD5t91drWwAv6T/hcozwZGkJJlTEYF5u8twVvlzP1KCyF/SjgywS2XfI/zzZleX72Fy1PhTSW73LcLWHggEesui1aQktfu4/Im1qNPHBpP0beBPoi8CgUBgQZFNktcAzzOzVZ6x/Z+BV9HOArLUrCqd0jv1IvysRPzMJG1wzU2EOWouUQvNLRAI9EAW2ieb2dmSlpnZZgBJbwdOrwjwQO9+/NSYF7aJPgkEAoGhwAHu/Nfyta41M/uwpN8A/05ygQ+TZXdkRe2KGrB99EcgEAgMDU5w5z+ZmcysKWnczL4G/BEpEHOOhBLojrtrtNc9BQKBQGDhNY+jJK1wYsspdSY8CPolwFNIS46mk0lkKSHP2T21BmygvZI+trnbAoFAoBdqJNPjvsCzit9wkmt43ri7SfEZv+Ik14yum0RuNVKg5rNrwF3FyMFim7MtEAgE+hHQAl5YBBGmILmm50Z7wMxeDnyeZK4MkpusBQNsZ5LeCfxddbQQmJPRWZBdoF8hl4MvhCPB0kL2kLzazI70EFWdUCel1qmT1tzuQnjCU/TBw8ARBiDpUbSDfoYAHizyZPC/ACcx+4SngUBgtAU0rpEdY2ZX9dxZOs21uPGQ3ZMGCNcCz7OZZEkNzOCplQ4Eziald4/I4aOjlQ/yPuYB5jrgUh8IPYXI9LxUtZB7gcvYOipUGXD9KdFdk5CXT3zHzJ4/ZmbyNReBOdTizOx2STcAT4juGNlR4yBezjHgA2b29z4wygFlY93T0kHWxPYgZfruhwwDkzXgtZJsDNp5dQJzpr3l5Hwfp53evTaHNzjH1bwJ2IHkUbSZzvFBp/viCdgLOGiaL9cVwCOkOJ1HLvIXM/fDwaTYrbUB39Mb/XkZC+1tyQvrqWRzDHo640EzU8wFzYc0bA8gLvItMDqDlyeTYgU+gzTpPxuSazp57m5mLUkri4FEWFmWpiYXBDYz3ALh7DDfwjDiUY4WWmZ2qaQ/Ai5m9ubnLMyO9YHRfZLOBl7t5DkeXR4ITDkoEMlaFAS3AJpcmINHa9AyZmaPSDoBeAdwaPGiTZswfQD0Oa/bgHcDp5BMzfn/RozuA4GeJLd+pi9hIBCYTHJz4onsC3pbko4Dvgzs3YUQA4FAe5H8ZuBEM7swNLhAYPaauVzbqjOYsGwys5aTW83MLvLExPvQXjpwCnAC4UUXCFSRQ3XFixEILAINsdbJ01nSm4B/I5YQBAIUg8t7gSPN7N7Q4AKB4dcQW5W4hDX//eOStgc+GCQXCGzBNsB2ocEFAotYq/P3dwVwHWl+LsyVg9UEpvote+y1aMeZVfHfvI+Flvj9z3PS9wCPMbP1ocEFAotXq6uZ2UMeIWdvf8FDi5udgGzR2bvcepBKbQivYSkvSVoDLJO0IQguEFjcmpwRy30GgWzizVFpJor/1pKyaFc1useQ0o1d4gOM/UnzP9v7Nt8a9aOAnQpiay1RrW5Ljrx4MQKBxa3JSVIESx8Mud1Cctr5Pingde7X9Wa2psPgYg9g9bAEq5e0O3A0ybv2+aRQcuX1jfx4zz9X+/2zsNcHAotXe8vr5C4EjiMcTWaCbM47A/hfZra+h6a81eDC/xvzerLGtiCEVxKtpHHgJcA/kWLHLoU0Xfle/srMjt0SbDkQCCxqDHsIr9YUQr+feay5cN7IA4JvmdlrKmQ16dydtLRMembW6NDOhRjw5H40M5sAviTpIifv4/16a4yuyTL3fda2LaIgBAKLF1lQ3bDQwrWHwMmj6nqPrebCtzXFtQ5SO8oBrB8CXifJJNXNrJEX2RebumlMw5RL09vTzITrYeTuNLPnAR/1vrYhfE4GjeX5S2hwgcDiJ7g7hrh95u1bRffEndsARxRaVVXLkI/Kt8XXNw1IexsDvm1m9zq5NUfq4TBr5FyfZvaXkm4FPkRKwTTKYd7ydUW6nEBgBLDrEGpuuHb0BieR9T0PkN4M/CXwexXtrw5cALyUZIp9DvAfFUE2G2zsNL82QiTXcu103Mz+VdKvgXN9sDCq6yYfyZcfJspAYPEiRzj5gwEK/IG0ywXnu8zsq2a23oVsx80F8cdI6YbeQ4ojWCb7vN/M7gfuMbMvkeaUsllztthtmMyMc0RyMrMJJ7nzSR6WDdrBiUcNzSC4QGARw01qLeBE4HCGx+SUta41wBck1d3bU902v54xM1tnZu8D/qRyLXUnwm3c5HbWIOS+f+7kdY78UouC5C4APkZ7zd/IvBb+uWUNYxBcILBoOU7jwN8yXI4DuR3XZU2sU6DoDsK34RrdMtcy3kXbO7TmRNjyujYVWuJsCe5gYFkR73PU0XRCP2MEOSDfv5X5WQyCCwQWr/b2eFLqnGEM0XWfO230TRpOYhOS6sAHgMv8rzWFdghwrZPcbDSvfOzuwKMrwaxH+vHxZ2cVaUH0KHpVtkKDCwQWP7ajvYZs2ExNM3Jgc5LLCWTP9Z936DJSn7U24+18vp9vKcnDB32QwAgS3HgQXCCwqJU4GXA78EuSw8Aovsu3ZG1wjurPffYuSStJ5jtbAg9P1lYfGHGCCxNlILDYkBcfm9ndwJOBI4FPFVrJMGA27cgC99f+eWNFcxsUCWVPzJ2A/+1a3NiIPzsizWlOFP06agSXl6SEF2UgsMhH4nUzu462OW9YhNWKWXgnZgJ7nH/eVPn/caTF4dOa4+tBci3gbZL2dE/DpSIXR1Vb3T40uEBgNNCStCPw94XAHgah+fisDc3A7JdJ8TQnn5+0OV010sJ2G3B7VwLnStoZsBE3VeZ+3HFEiW5TaHCBwAiMwN0jbgfgiUMirLLZb3fgj719y/J6uD62cRfALwFeCHwEeFDSMr/gFimqyaDb3CCZez/p3p8jaaqUlJ+ZsUJDHjWCE0My2gsEArNHk/a8w0ILloa3pwl8XNITzGyTBwFu9bFNuAB+OXCWmb3N5xs3u/nw9cCLaS+NGFQ0jjFv+0slvdHPNeqhDBsdnqNG0Z/5PuZyi8lBsVXsQ+UYpqhDlTpaPeqYLnK8UkU+uEBg8Y7Gcz64/Ugeh8sYzviCnyJlvb4O2Oxk0quNWSu9j3Ymgl2B1wB/6kI4ewLWCmFdn+W1Z2FbA15gZt8dtSDMrsHJNeLfArvRThtUr5Df2DTLNSZnE2/Nso5MhP0ONPJ1/IKUH3FzSIlAYBELK/9cKekeJbQ0/8jnXCXpdZJOl/RP/nmupNv9/43+uVnS+i7bpmme++HKNc/2+pu+PSzpcO/f+og9N9kcfE7l2t8s6Y1+fyTpnZJeLukOL58n6UWSLvPyLV7+aFHHaZLeUpTfL+lUSWu9/C0vr/LyXZJOkfTt4phTJP3rDJ/DlqR1kh4HS2PlfiAwyiRXN7OmpK+76W4hsnrnOJhXm9mRXdq5M8nz8XGk/HWbmBxFI39fRnJ+2Kc43GgnTS2vbZPXtScpfuW7gRUD0GKzZnEp8AyvrzUqQZkLB5odgFOAA4A1ZvZv/v+LSIGvP2hmmyQdCZxEMhlfI2kf4HXAJWb2Ix8AvJMUDPszXsfrSWHQ3uXm3qcCJwD/bmZ3FnVebGYX+Nzr24Hbzew/vY0vAw4jZZlY2cd9zeHbbvX7dm9IiEBgcQurMY/h+BkfxU4sgAbX9M9rJY17m/JWn8e+OM41hcYANLncj//sdY8vgWepVp13nEG5Xr3nM6zDivIdledsKg3uIUkHQyQ8DQQWvVzyOZVtCm1nIdsyMYXWkNfG9dKGphMXMo/ax83sIknvIEXKn60mO+Z1vFXSVWb2ec940BghQrOyj/zaWk5QBjSLpKk112LLsnKQ7FxPmU3cq811dKuzWofcIlHzY7ad5n3Mjk4rQjQEAiMgpHy7rM9R7lyh4fNnp+VR+AL0Q13SCkl3D2g+ruXXtVnSsxfiupbwc13zz8OnqZHn5/8ZeTQVCAQWqRDweaE9gYMWWIPL82fPWYh2FEGa1wLfzNrDbKvN2iHw/yQdmLWLePrmDctnoMEJOCYILhAYDdQpIqgvMNYutEYL/HSAJJsXru9NinSynNGPdDJU47gZ7G8+2AqCCwRGRAgMS7qc5QvZD67JPTQHA4gGcATwBV8XF6bK4cbBQXCBwOgQ3LA4jN25gOfOWtURTI6WMQjkSCcvk/SqwnEiMJxYGQQXCCxieBSTGmm9z4/854XW5K4bgq7ZzGDDeJWaXBP4hKSDYj5u6Ad9QXCBwCJHzU1mN5Qv9gJiIecCc8LSM4Fve1tsgH2SNcTtgM/kxKExHzdc74N/Hi5p+yC4QGA00FzqHeBBmWVmq8zsBaRIGPcMmOTyfNwzgTfEfNz8aGIz2P8qYGMQXCCwNAXBXGFiwTsirYkbM7OvAieSQnoN0lyZk6T+X0krCs0xMHiMzfA9uNPMmkFwgUBgkDhgSDS5hqRlZnYFKRlsJqVBEZyA/YBPuOdmaHFzg9W0l55MZ4DyaEmR8DQQGBGsH5J2HDJEfZI1q/+knQZnUMimyj+V9Irwqpwzi8RdwINMzhvXa6CSNelHmVl4AAUCI4Irh6Qdw5SDKwvCO4CbaGclGBSyVvgBSTvBpJibgVlq4T5gaAF3e1+PMTlfXC+C203SDkFwgcBoYJchaceyYRKSJC/TzcD1Fc1gUAQnYH/gdHc4CZk6QC3O+/S9wOU+SLmZlA6nOQXB7QPsGTcjEBgN7Dkk7fj10EjHpE21PHv1Y5mbbOd5bdz/kPRUXxsXpsrBDFBa/vldMzualEvwMFKUko96v2+inSuQQktfDhwWBBcIjAauX0guKQT9D/y3oQgdVjiAHMhglwtUtYY68DknU4WpcqADlVpBeE3X6s7yPl/uWnOZFDenUFoeBBcIjAYWOthy1o52L4T+gpObC8eNpGzfOcLJoMm3RnI4OQw4zQVxaHED1uR80JDv6c+ANwDnAb/15y8TXQ6rdmuMMgKBxT26HXMPvtOAL/mLPd9xKTO5NYFDzewmT+XTGpI+Mie7pwJnkExdLQY7X5av9XfAUcD9hQYZmNv7uy3waFL8yfwsrjOzqyOjdyAQGCTJbTOEGoB8IPAzT4R5JbDvgEkup9XZFzjVzD7pWa0b8WjMGbHlLOIbgGs7DWzCRBkIBAbCI05yDwxl45KWO25ma4BX0E5mOhd98BbPG9eMx2JO72nTnXpMUs0zuuetFuvgAoHAoJAn9vcrhP2wCcQJ1+QuBr5B26w6SIJrAIcChxRzgIE51tDNrJUJz7cWxJqNQCAwOM3FgBXD3lh3VvhhLs6mKifIRkHw46SF5auyU0Q8HguHILhAYHSQQxktpFAddoGes34/MANNM7ugl4RWpx1hYzUpLNhzzezepFyEk8lCIpxMAoHFjey9d5UL23pFu8hCvNzmgtTyOri5iBgyaG0TYO8+2qnKNubHZ8VgNXAFcIlvV5rZ/VlLHBYv0iC4QCCwKFEI0euBfwROJUU1Wdnl/Vah5Q2S+HJ9u5AC5A6tBuemw+e4JtZpDq7WpV8awDXAOcCPndDWVCqvu5YY5BYEFwgEBkR0TeBdkt4D7EwKTXWkayrHkBYh7+T/1bsQ1Ew1vuxcMQY8HriawaanmQs84O3tJQPXkCLZX0eK0PID4KbS7OhOJDkmZcvvQ2DI1PVAILDIIaneTcB6CKkdgINIC533AJ4GPNG1vZ17aGYl8dW6yI2c2fobZvbiYVroXemHvOh7B+D1wFNIjiHXA/eRErZe5tdzI7DWgzWXdYwVhBZzbEFwgUBgvgS4fy2JSD2Ib9zJbV9SBI6DgSeQIkPs66TYCaWZs1YQ3DVmdngmklEZOFDEOgxSWzwIE2UgMEoj1rbwbfZJfBPAvb5dXjlmLye8PUlmzqeTTJ97sbUHdj7vbcXgeWiJwPujzuQo9NVrydHsw+wYBBcIBEaE+Fq+cHYVsMp/+5rvv4uT3l4k895zSWbOjMuL+lpD3h8RRmvE8f8BJOvv6JGFNnkAAAAASUVORK5CYII=',
    5: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAbgAAADICAYAAACan/TGAAAjNUlEQVR42u2de5ykZXXnv6eqepjhjpfhfhMlIovgongBxWggBhBHZU0Ejbpm181u9OPlY6LJblASNTFm1TWYza6RGIwaBKICElEBQVG8K4iAQlCWqwgzCMNMd1Wd/eM5z/Q771T3VHfX5X2rft/Ppz7VXV3dXfXU857fc85znnMMMXbcvWFm3SkfgycCzYq9LAMc2BF4bQVfXz+vfS1wanxt2/sY4jl3AHfG784A+/T5+5lOjNX/NbP/rCtcjPMiEOM17C0za7v7YcCBSzQk/dICXgWsib+fP/tPh/G7HDgcOADoAo0RD0MLeH7ci8niK8BDBdE728wuzfNewyMkcBPuubn7c4BLw1MQ1aRT49e+VM/TSwut5dqJXou1T5nZy929aWYdTSshgZtQcQsD8Fzgc8DOwNwYvKe6GmFRr4VBjgzcaWYHaFjEKFBIaDzi1gJaZrbJ3d8Z4tYm7XcIMYkLFwuBe0RDIiRwk+w2p72HtrvPAHsynn0vIcaB5rmQwE2o52akRI83AXuFuB3KcBJLhBBCAidGIm45oeRg4M+LP5K4CSGEBK7OZBE7hrTx3ibtT+gzEEIICdxECNwJIWyu8RdCiOGhDd/Rs1FDIIQQEjiNuRBCCBlbjbkQQggZ2/Ghg65CCCGBmyi67r4j8OT4XkcDhBBCAldv3N2iHc6uwDM19kIIIYGbNDooRCmEEBK4CR3vVRoGIYSQwE0MUYdyDvhlfkijIoQQEri6Y6RWOOuBS+KxroZFCCGGh0pFjULdUoLJbHhy6mIshBASuMnA3Z9E2ntrA48teHVCCCEkcLUTtZaZtd395cAnejylqVESU4i2RYQm22RonBvwH+L7OZRYIoSOyQgJXM2VzcysQwpDHlvw2BSWFNNK3nv+eFwjMxoSIYHTilWISWJWQyAkcBpjISYRRTGEjK8QQgghgdNqVQhdE0JI4EZ4JadEE2VOCjHPnIZASOAmYJXq7nuQDnhL5ISuicTauNc1ISRwNR/XFwB7kVKkNdZC1wS8HMDM2hoSIYGrNyqoLMTWdKIAghASOCHEZC36zMwlckICJ4SYFIy077aLuz86RE71WIUETggxMQK3N3C5u681M4UrhQROCDEx9qYLPBn4krvvD5hETkjghBCTYnM2A0cAp0czYLXtEhK4GpErp18K3EXqJKCMSiESRmr+K2ETErjaXsVmD5IqNygEI0TCScUPWsCV8ZgWf2IoaAU1zCs5ZYmpYoMQ8+LmwAbgf5nZ19y9ESXthFjIjjYWcMa64Uh0JXDju6B31DCImgvSoCI9XVK4/lIzO9PdW6poIhYQNYt55yFg3e09t9dCSQI3BApnfLrAF4BXxNcKCYtaTWXm0/sHGWbfqOiGWMxjC1HrxPdHAC8B9i3Y0c3Ax4A5M/sBqUJOsyxyErjh0YhzPj8kbahrn0HUyXMz4PvAhcBZYWyaA/i7XeDGuDZkf0RZ3GbMbM7ddwP+E/Ai4LgFnv4H8TtXAe8xs391dzOzLQsneRQjELpYSDSYz64U/RnDTummFf/oxh7gYeAfgIdKjy+HTmH1/R0NsVjAc5tz9xOB64G/CnHzcBLKt7xgeg5wqbu/tVwhRwI3PNoRG/5b4O2x+m0WLnYZ6+17EM3STdmoo2U3M7sduDnGfzMpKzjfuszv0y10y8aoScqe/Gvg6jBm2n+bHvGy0q3l7jOF+4aZdd39LOCzwH4xxzpx3bd63KzgOHSB97r7MyM60EAGY6Qf8FOAPwJOKwndsD4DK/xtr9FnnUNhD0SI4oH4vg381xg/naEaLtnTup5UdeQlwPkr/JvnAWeb2VXZ4BVDSaLe4tXDvmz12PYWM+6+GrgCeEZpDvbtUMTzP2xmr8+hTgncaD78Zv6A3f1gYB1wJrDbCMSiuMoZhedVnOBL+Z2czNACfgmcYGbfK43lX8QiYQ6Y0ewausD9GDgiVsRPA36n9Bm/NOZwrwVUft6/AD8j7ZG03X0V2o8ed3RksCvpPo55xOe+a+GhU0jNby3mw9NjPs3GtW3LeF8G3A4cToTVhyZwhfpyxTMMDnSWsnKboDp1zeJKxt2fBXyoIECDmKTFrLe9me+e/DCwU03G6XrgVWb2XXefick/E6L2PuCNEriRedGXmNkpGg6xHRvdCE8/HylxYGfgd5mv4nQscFBh8bRmkYXVcoXbgAeBtWa22d2tNaQ3XAw/dFbiPUxQGKNdel/XAEcPcdLtHiuZOVK5sAMKk2DNEBY3a4DXxAQ14MvADQXBpeSpHUSqR3gQsImUzDAHXG1mm9x9h4IHauWQhxgq2cgc7O5XFMa+bHxmt+MROLAD6WD3OWjfeVzka+7RwBkMfstiD+DIZSyiuqU5t9Is3SyQjwd+BAxe4LK4ufuaUPGnAEfFjzcCZy8mXqUeUfkC2Zl67SP1a0SWc8E/bGYPLzD2u8V4ZePz7RizGeCeHA4ws7khvafPDTDssbm8OHD3h2WrRmYQAZ4Ut0EgT3DCHbke35cFrGi/mwMQtPKcbYdWnBgC1xyowOVworvvDHwzVudlV/RwM/v9ELJOD8PWKf3Nj5LOQkx7YkEW+Dvd/coenhHAyczviZRDw3lyddz9M6SMuGEZRpYg3lZ6fmeBxUCO0zPgC0MsviL2Ac5fUZ3Fy6D/ZqOPx0bFFts2aMFoxkbyq4HD2DpVOLuPJ7v7Y4EHStUMcqz27cDzw9CtAZ6lObkVh8RtJbx8ArxfoXEWYlERbw3pD+8fYtUmnX2ZKawI9wf2M7NflFeL7n488Gda+W13JbxQFlq/nk1dD5w3ZHSFEP0yrJDfLNvGXIsG+gx3zwa5U7h/XUEYm0s02tO0OmlU9HMXQoiJF7jGdh5/S9wWYpU+GiGEECvRn2EJ3Pay9LqLeHcKQQkhhFgOTsrWH4rAeWRS7hnf2xI9PJ1zEkIIsRxhmyGdubwgHmsPzFuK8285qeSl8bD2z4QQQoyKDoWiGsMKB6pKuBBCiFGzpqhrwxI4hRqFEEKMinx06nLgkeju7cMQOImbEEKIUZLPS98YpQgbMKAkk6gm3fB0uE3NPIUQQoyDrbbHVixwkVzSzS6iu+9KSjSRyAkhhBgFrdCcf4zvOysWuEKb8YOAvyNVst+X1JZh0qr/CyGEqC7bFKBftsBFWNLcfQ/Sxt7BPf6ZEEIIMUyyM/VT4L7QJodlZlHGYe5GtLZ5T4jbLNs2sRNCCCGGSdac66KIfyP3Gl2uB9eItjjvJxVIzge8hRBCiHGwQ+5Jmmltx1Nrsm2osUFqbXMU8Ea2rvwvhBBCjBoH/t7MPLL5ty9w5e7aJfF7IfMbetpvE0IIMS4MeLj8YKsgWFv1bzOzjrsfB+zN1hmROVPl9+JreW9CCCHG5bkZ8CBwd+GxeYHL6f4lD+1dwB/3qZxCCCHEOASuAdxmZj8onMtOApcfcPcnATvFL6wB3hDPmVtAxJoSNyGEEBWgVU4wAWjFptxpwD+z7bGB3GNHCCGEqCrd0LKtRK7h7muB94e45XNs2cWThyaEEKKq5ETIc+N+q5yQFrAHsF+vHwohhBA14P5eDzaAw0ihSBVHFkIIUUd2WUjgXkoKRarElhBCiDrRADYB34rvvfzDjRojIYQQNcNJ22obgWvjsW5Z4FoaJyGEEDXFSEfberp3j2h8hBBC1JjuQgJ3YuFrIYQQYiJoAE8ouHlCCCFEnfDFBE7Zk0IIIerKqoUcNIUlhRBC1Nlzuwto96pF2ZDICSGEqCG5TNdnzewRorZyWeC+V1JDIYQQom6eHL08uKvja+3FCSGEqAs5JLmXuzd7CV0DeKzGSQghRM3IzQHWAWvMbJt9uAbwZebbfgshhBB1Ym6hH7SAq0LcJHBCCCHqhrFAsmQD2AysJ2WkzAHtuAkhhBBVx1mg5GTDzH4OnEWKZ86EV9cq/KIQQghRRbqkQstPK3hzW2i5u5nZ+939FmDXELU1wNmkE+LtBYSuhcKaQgghxoOFPq0BjgGuoVSdq2Vm7u4NM/vcVj6f+3HAGaidjhBCiGqzuVclEysIWpP5ZJMusBrYndTx+1Gl33HgDcAeKANTCCHEeOiG1/Z1M3tWRCR9G4FbKu7+PuDNpOQUeXlCCCFGTRaznwNPISVMkkWusYiAmbs33L3l7jOF22p3bwGfLXhzQgghxKjJEccDgSND2Lbo2oICZ2ZuZl0za5vZXOG2Ceia2dXAZ0iZl3MaZyGEEGPk2eUHlhta9NizexlwIXAKMBtiN+kenQ7FCyFEdQXOKH+xDIWzghd4IXDqFA1kHQ/C9/NZN3WNCCFqRk50vB84DPgFRBRyRX81HS/ohjf3DuBVTH5/uRlgreaUEEJUhpxN+Soz+0d3b5lZe8WhtmJaZiSfTCo5oWZH4GTqFaZsAa8mHf1Y6H01SIclFX4VQtSNNikC9WEz+wN3nzGzuYEYswhXNs1MNSzr7Oe7/y3wX2Ky6OiHEKJuHtxNwFGkGsuDMWLhwbV7nSSfUJo1nQALsYqUJHR/1jpdL0KIGpEjUfsDe5jZXe5uA12lF0+QT4E7PEmeWzv2Uu8pTBYhhKiTwM2R6lKe4u4fAVoNjYsoeHfnMV+ZRl6cEKJONELoXh7OVkcCJ4qsRkcFhBCDY5QL5Rx5OtjdVwOuUJTISUINYAfgi8CzwpOT2AlRf4Epikx3hKIzE/e55VqxoP+w6MTff4GZfVGZcoJomWRmttHdbwuBU4hSiHoLW7cgKplRR+3mCkJXFKFhLp4b+X9K4ESZTRoCIWovbhYispGUHZ0f+zxwB8MtlJ9T9r8M/BvwCtL2x6nAk0N82j3Ed5CcDnxeIUqRrgj3ppl13P1Y4GrmD38LIepDFpeNwDnAh4Bb43p2M+uM0cYYcATwp6Q+o90heJX5/X8DeL4ETpQF7njgysJEEULUy3N7CDjZzK7qdZ2P8LrulhbKnbwdEl7dOeHFDcvWHCWBE8XVFcB+wDXAvvLihKiVuHXCczvFzK5295l4bL7D9ZjPKrt7I15H191PAM4GnjAEkXPgCTJeojjxzcxuB25HzWyFqJvAtYCXZXGL/p3d6O3pVSjEEa+n6+6rzOyLwOtJ+/4+QHvTDfv1Ygmc6OXJybMXoj50wvv5P2b2hSxuFV9Qz7r7Dmb2BeDNpFDloPYHs1AeJYETRRqxyjunNFGEENX34P6m4MHUgdnYE/wIcHN4oIN87eslcKLnxNMQCFEb760JXAHcED06O3V44bGYboS3+bHC+1nxn477AyRwopdrfytps1r7cEJUn03AO0LYare9ENsiqwf4J7OuvVACJ4p0Y2V1FSnVuCmBE6LSC9ImsIGU+bzlGq6TzQlP7hvx/SArnLgETmyzmnL3VcBdDDazSQgxHBoD9oBGRpy9NeArpAorjQGKtEngRHGyOdAys1ngfFK4o6uREaL6nlCNX3suKXYJ8zU0B4Ha5YhtJ0WsqD5Jiu03kMiJIQQLlngTEzwXYnF9XiyqV6pLOVHlkxI4UfbiukDTzG4B/jfzBVG7pMrg7fh6lG03xPhEqDuAWyfmTr7lZIil3DTXJtj7jAon3yYluA3KI51VNwGxkBfXBP4I2Ad4EalXXK8FUZv5yuWi2kJV/L4fWgwuK688Pzb3IVz55zug4gOTvKj2qIW7wd2vAF4bC6HlOmCN+P2Pa9KI3hYx9Yfz+Hov4LnAIaTN7FfEJFpLTTe3p0DMvOD9LNdQPAz8ciUr8/jfXweuKwjWncClfQocMc8uRvVRe33WBvwCOCj6OVoVSnItw97kz/Qg4FrgMSyvPmU7FmbXmNmxEjjRl8iVHs/HB54EHAY8HjgrJqOMz3gMXWeR8d8A/JD5/dR/IB0D2Z4wfYfUz2tFIcIIe690Ll4DPBN1mu8lcPcC+0f5q1oKXBa5qFN5FKmX3C4xD/v9vItz43Qz+6RClGJ7oQMruP0N0oZwOx67Pm64+1rgjfTu4CuG6601mW9evBn4Gqlg9jfjdp+Z3Tbm1XmzYJCzIPdDszDfxLYebgd4FHAy8C9xjXZqam+6UUfz++5+FvCBgldmfVwLLVJi3O+Z2SfdvSmBE9sVucLqqFP07MJw7UAq7XUzSgQYJd3C6vb/AZcBXwCuNrO7FvG6l1JMO1d+X5FXEB7ckr24mF8ddz8QOBCFJxcz7GsLoldnezMX+3EfdPdfAW8Fntjnr/8AOM3Mfpr7WypEKVa6Os9itxcpnLW6YEjFcMihmE3Am4Bzzezh0ufSKiw4fBBhwjHMrdyE97mkWotqwrstec/ptWb2UXdvTYLHW7Arq4DXAGcsYFdya5yvAB8ws/uLYyAPTgzS6FbRg1vsOEOjhkJcLK77OjP7ScFDy++XCQvrzSo6sH3nZ6LeTBK3XHTi7+LWl9dfnPsSODEomqRwZaUWgn2s+PMK0EvCV0XyftuVpK7NG6Nrc7suFeSXSQOdhZs+xTZrRw5Av9djtxypkMCJQay0msADwOXAbxQM8bjFzYBbSGnpvQzkMQVRrvoKOL/2zcCrQ9xaVW9sOSDmdKVNr31hBUkzEjgxoHlom939tpIxHqcYdEn17V5sZtctEM54ArAr8xv1HeB0UofhqqWjd+I1nmNmP6tD1+ZBzKu4P6PgwWoPTkjgxFh4pELeThP4lZldVzhEakXvLu9flURvPfDfqOZRhzZwXoRtpilct68uLbEctBoSgyDHvT9WkXmVX88lIW5mZl0z68StG9l5DXdvFu5ngNtINfGqdJ6oG4vRO4CvmplP2dmwzbrEhDw4MW46VKPzQH4Nt8U5rlW9xKq8Ie0pN7nrXlnnqD0le27Fz8RQ4QAhD06MixCFJvAjUmfecXo/eT9tNjwxqGllh+IQh2g/xt2fGE1pJ/raLaR7702q0gEq0SUkcGKMQjdXESPUCJH7Zsmj69djqFpGZRa43YAXRGbZtFy7LWCNri4hgRNV4HvjXvzH/Y1Jr5bm6YR4zFb0WnXg9e6+M6mH1jRUi2lPgAcuJHCi7g5c3F9UEppRk721r5jZBqDRTx3FnJkYJcceT/XqHuZOAI8DXsl8puikszs65C0kcKIi7FKR17HHEp/fDCF8OrAf8xVOqraIcOBtRILYBHtxWbxz78E2qm8qJHBiTOQw0mWkyiFNxpNRmY3gd5boSeaKLG+rsLeQvbgDgPdEEsakX8MbdWn1F7mYkpC1BE6MQVUiDGhmD5Cq3I/rYsv/9/P9ClyUvOoAJwLPoBqlxha7ZjvAm9z9GXGeb6JClWGoO9ER4dlTaKtyeSpnvipPu3TzwtyeA14APDXqNyrbVAInhmScGsCqCryUHZdgTLOn+ad9em/Z6IzD0ysWn73M3fdhGck0NVgw5UXGMVNoqyzeuxU+71bpln/WIp0TfEkIH2i/cgs66C0GKW6tWEF+ktSocJy1A/sNjzbjNa8L720z83Upy6JWvG62Kvs1BgPYJe13ftjM1oW3052wKdUklX/bfYo8NwPuJZ0nPSEe/yWpma0VnvNCYGfg58CXYh7cEH3UurJGEjgxHMMLcH+NVpJ57+JW4D7gMX38zq/iuWuBndg2IaUTwj5McW/G/3mRu59uZp/IDUInRNjawDpgT+abek6DuLWB483sRnffM+bWI2b2UGkxuVtESn5lZptyNGIlndclcEJs/yIFuItqZiFuq8ipCkvDzH7o7scBhwOHACcVPKJGrJJvCOP7vRDE3wE+CDx2getq2B5sg7T/cq6732xm354gkcvzqTGBnun2FonrY07eU4yOlObthtLPuvLcFl5xC7FyazTfZn53UmHgHRl9CC+LytFm9t0wFN0+XntjOQYizs3tXRD3BqnlzgnAkxl+2538fr8DPIeU4ON1XslnkXb3vwT+cMo8uM3AIWZ2RySL5A7tXr7WCmInr00enBghq+q2eMqeHPMVQxZbEHYLnt/dwN2l5303VtV/CLxryAY6Z1UeDbzVzN4ZXRHqXJQ5j//JU7QQz/3+LgLuyvvZi8xXiVqfF4cQw6B2qcrRRqddaKtTvrXj1i2IokW7neKtBXTM7N3An9A7aWXQ13EbeIe7H2FmcxOSKv7QFF43mxRqlMCJagpEPix9P3Bx9nYm/T2HMBZvbdiSVfpu0t7dMPeSrODJXeTue5OSZ2p3fedQsbsfDRzB9HXxVt1NCZyots23NpA3yH1KB8HDYBvwToZfTzGHVg8E/jL+fx29uByOnGE8e7jjtMUOnDPN140ETtSF3TQEW1bjVwMPs/j+3iBokfbeXunuZ0aosm7NQrOYvWgKDb1RzU4WEjghSgbp2yWDNerXMHbDmPu2mdldwIeZP6A9TFqk/bi3uvvTarwf92tTds3kA9735M4WMiUSOFFdgfv8GOdYLmFUJS4csQe0E/A/3X011KrrgEeSzqoxLpBGTT4zeqOZ3ZrWRko0kcCJKrPzGA3FDcBPIslirCvhOM9lpO7ilzNfgWTYXtwccBzwhjj4XXkvLhJMOsD+wG/Fw9NUOHiNOgJI4ESFKZwnu4EUphxFWK7oPRpwt5mtj5VwFUI9zViRfyLGYhTjkUOV73L3f0eqzl8XsZi2Fjl5jp6bw9qyJBI4UWmds0eADaULeFS0KrYSzh7bJaQkgpkRjEmxCv258bVX3EPI9ui58fqnLWX+LpkOCZyoDzuM6f+2qlTpoXA+8BekhrA+Ii8un407Cvjj8CKrfM1n8X3qiD3/qrBaJkMCJ2rgwcX9x0bsweX/c07pdVRF6DrAX7B1T7dRXONzwFnuvq6qDVLDs2xHUsxJ8fA07L/lvnd3A5cWHhMSOFFx7h/h/8otam4CPhqFn9tVMmSFvclbR+ihZDHtAv+9yvtw4XXPkVrkVG6BMuTPyMzslyNeEErghFim2EBq2nh3rFCHfdHmzfl3F7pBV814W7Q5+esRG7I8/kcDp4YXV7VjFNkW/QbpiENnSgQuz4GfuXtTWZQSOFH15Wjsf5nZnaSOzMM+uNolJVN8H/jnSDdvV3BocpLHF4EHRzAuvYzpme6+B9VLOMmvZU/SXtS0eDHZi78gQtgtdQqQwImqL0tTlX1jPpNy2LSBM8xsc4WFvxte3E+AHzPaZp65S/aRwOuyMa2g+D+nJHjTwq6yGhI4UR/ySvSf4vthpXy3Yx5fYGY3RAX/Km/SZ+H/qxiTUa7Wc6jyxVGjslMhLy43aT1mygQu78X+W8HLFhI4URehG6ZRDANxHylLsA6p5d0w5BfH626N0Khlj/EY4HlV2avMtRfdfV9gF6ang4DH5z8LfCbPD5kMCZyox8UL8MAQDVb23s42sxvCa6y0gYgzcbnj9iUxNp0xfC6/XSGPoRGi/zjgIOZLrk0Lq4E1MhkSOFEfstE+n5RoMgxPJXsfnwsvoC6VL7ohxJ8OQz5KLyoLx9MqJHD5NZ1IRTpBjGoexP2XgPviCIdClBI4USOGlSmYq3L8CLieelVgz2firgXuYPTZlACPVGH/LYeV3X1X4MWM9hB8VaIc95rZJqpTO1UCJ8QSBG4YJbuymH3WzGbrNJcLfeIeIJXuKr6fUXqRXo3hsC4pi/DwKbNLeWFzVYW8aQmcEP0Y8Qi5bCCd+xq0Ec9hvQvGJBADcF7cgPNGbNiyUd3D3Xdn/Ofhsg06KT7D9jRdJnH7liyGBE7UUudsFrhlwCvULGY/AH4cB7vrJnD59X6VFKYcVe+6nEl5KHBUBdqzWIRrjxjhGFRigRPidiewXl28JXCivuw2BHEw4HOxd1G7eVwIUz4EfIHRt4fxcXtLUS90Lt77qfFwa0quiTyHf6Yu3hI4Ud9VKsyHEQc13wzYxPzZodqufGPlfj6jzwDN4bGx6nzcHwTsPmUeTH6vF8ccUA1KCZyo6UV8E4M7C5cPJ//UzL4b3lBdG2PmRI8rSb3iRnnou0r25zhSksm0FFguXh8/zIW4ZS4kcKKe7DTACziL2QVR73KmroNSOPQ9S6psMvaw4agFPu6PL3l00/C+W6T9ty+X5rWQwIm6rFAjgeAnpISQQZTSyntVP46Vb909nnEe+q7C/DDgGVMmcMVFziMyExI4UVMPJd3Zg8Agmjnm2n2PAJ+fkJVvPvT9TVLB3VF2GBinsuXyXIcDBzJ/cH+aPNdPRRRCLXIkcKLGxmzQbXMMWDVBi4CGma0nVWWB6Si4m23PacCOTFeR4SxmG7T/JoETtbfh5sBHGWydwUla8eZQ3SUFAZ+Whc9Tmb7syRZpr/WyCYlCSODE1LNGK9UFVwDZwP09cCtpH25iPZpCYexHA8cyfXuPRgqz3zyBizUJnJgqsqH+LikVvqELekGhmwNun4K32gyv/iTS+bdpOh6QFzOXAQ9q/00CJ+pttLtxfwupN9ygBG7SjEIzPJtPxXsbhQc3Li8xdzX/9yN8r1Xy3gCur/H5TQmcEFuUyL0VBi2f9VrphT2sDgVj9XRjJX8RqUrLMEN2eXHwypLRHcVcMNL+0wzwAqYzPAkTUIVHAidEXMRhvM9f4bwzUifsNcCpkV4/EbULzawb3RfuBK6J9zrsQ99rx/NWzYGdgX0YXrf3KvMwSiyRwIkJWbKaddy9aWZfBy6NeddZwZw14Lcj/OmTNVTmpEPfo2B2jB7Mm0PkukzX/lsDuMHMrotrQkIngROT4MVFeOosVtbBuhmG4nnu/hYza7v7TBW6Uw+AfOg7988bpnfaJYUJR/4e4z53757GzNprZQ5GQ0tDIEbkmnQjY+xad38P8PbwIJZzYDun0b8vVsHvDQVdzn5OZ0jvd6mNRJukA9+z7v6WeKw94Gs0n0PsxN9dP+5FT7yWbuFzm2TBy4u6K6bgvQoxdS6cuXvD3Xdx9295Ys7du750uvG77u5nuvujK/Zem8v8vd93907cBkWnMFaZ69398PyZjHBcGnF/8QKvdTZe66DHYNx047bB3fcrLMjEMBfWGgIxYsPfCG/uUaSsymcWvJXmMuZkrmF4N3Av8HFg4xJW1Bcu4fn90jazje6+a5/PX0UK2a0jnQ0bROKFF8bGCt7qj4APAp8ws03RdNRH+PlbeLc7k2pQ/iapu/g6YI8eHn1xn9Wo77ZKJ+b3RWZ2ak270EvghFiCyDVIyQZ/QjrwS8G4+yKGotdjyz028FCI60r2BctsJPV4O6nP5zdI/dBYobgVS6EVheAG4J+AfwWuiwPljFrctjMndgH2BU4kJZ+8Mt7DoT3eY6fwHq0mtiyH498GvBeYMbNZWQMJnJhMkTPYsld1KPA+UtmmRw3j3/UQsG4YndUVuQ6yyC4ntJm9nOLv3g18DfiAmX21NPZN5s/djfPz3+KRmVl7gec9P7zbQ0LsHrfAn5wreXhV8vS8sBB7lpl9Sx6cBE5MkTcXX+8TnlzZi8nitBtw+hK8oi6wJykMVv6bqxlcR4J2DyHtLlGslhqe7ZR+F9IB8WuB9wPfMLN7CuPcykJYxdJQ/QhehHyPBl4aY/xs4OCC97uYp98Yo73L82IDcKCZbaiS9yyBE2L4xq0xrDNB7r5bD7F8LP3td+Xn/zrwRLbtW7YjcMCAV/qLGepeXt4tpE4EHzKzn5Y8Nep81qqYrFN+H9ENfUfgKODI8O5+c5HPxAvebha8UdjAvL/86Vig2UIeq5DAiQn25vqYr/2GnrJwdYYZCnL3nYDjFxHKVcBrtuMttoDnL/F6vBz4LHATcHneVyuIQnfSPIS8EMrCVHzPpeftDDwnvPT/GOLyvAU+g05B8GA4oc2cYHKamV2gA94SOCEGbRhXIpaEYAxTKA9l67NguW/Y74ahzp7jncCFZnZTD0/Hp2lfp/C5ZtHzhYTD3Q8JgVtHKhH2dODX2Da8OejQZvYa15O6l98b3qjCkxI4IWrjVazsQlziij68XSuIrwzmIp9Jj/CmkfZ015H28V4WC4rHb0eo+vm8ix0SOiGsf25m/yOKHSg8KYETYqqM8kJGs1Hw6LYksCgDb9nj22CB8GaI3gnxnCNJSSxPJSUqrYRvkjonbKCiST4SOCGEmCwvDyIsvMgxhf1JYcxfD9F7InAc2yYbUXjsJuCq+Pp64CNm9pAyJ0fP/wd8axPTIsiKngAAAABJRU5ErkJggg==',
};
const __weaponPhotoCacheL16 = {};
const __weaponPhotoCacheL78 = {};
function getWeaponPhotoL16(weaponId) {
    if (!__weaponPhotoCacheL16[weaponId]) {
        const img = new Image();
        img.src = WEAPON_PHOTO_L16[weaponId];
        __weaponPhotoCacheL16[weaponId] = img;
    }
    return __weaponPhotoCacheL16[weaponId];
}
function getWeaponPhotoL78(weaponId) {
    if (!__weaponPhotoCacheL78[weaponId]) {
        const img = new Image();
        img.src = WEAPON_PHOTO_L78[weaponId];
        __weaponPhotoCacheL78[weaponId] = img;
    }
    return __weaponPhotoCacheL78[weaponId];
}

// 防毒面具图标（2026-12-08，用户提供的面具图转成的 L8 主题色 #10b981 剪影 PNG，96x96 透明底；耐久框用）
const GAS_MASK_ICON_DATA_URL = 'data:image/png;base64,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';
let __gasMaskIconImg = null;
function getGasMaskIcon() {
    if (!__gasMaskIconImg) {
        __gasMaskIconImg = new Image();
        __gasMaskIconImg.src = GAS_MASK_ICON_DATA_URL;
    }
    return __gasMaskIconImg;
}

// 防毒面具图标（告急红版）：耐久所剩无几时整个面具 UI 变红，图标切红版
const GAS_MASK_ICON_RED_DATA_URL = 'data:image/png;base64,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';
let __gasMaskIconRedImg = null;
function getGasMaskIconRed() {
    if (!__gasMaskIconRedImg) {
        __gasMaskIconRedImg = new Image();
        __gasMaskIconRedImg.src = GAS_MASK_ICON_RED_DATA_URL;
    }
    return __gasMaskIconRedImg;
}

const WEAPON_SVG = {
    // 1 步枪 XM8：照参考图画——可伸缩枪托 + 大型瞄准具 + 透明弹匣（可见子弹）+ 4 散热孔护木 + 枪口制退器
    1: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 30"><path fill="CURRENT" d="M1 12h2v-1h2v1h1v8H5v-1H3v-1H1z M6 13h10v-1h2v1h1v4h-1v1h-2v-1H6z M19 12h2v-2h4v2h1v5h-1v1h-2v-1h-4z M26 13h9v-1h2v1h1v3h-1v1h-2v-1h-9z M38 14h3v1h-3z M39 13h2v3h-2z M21 9h6v2h-6z M22 7h4v2h-4z M16 17h4l1 6-1 1h-3l-1-1z M17 18h2l1 4h-2z M27 16h6v1h-6z M28 18h1v1h-1z M30 18h1v1h-1z M32 18h1v1h-1z"/></svg>',
    // 2 手枪：短枪身 + 握把
    2: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 30"><path fill="CURRENT" d="M6 11h22v4H14l-2 8H8l2-8H6z M28 12h3v2h-3z"/></svg>',
    // 3 冲锋枪：中等长度 + 长弹匣
    3: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 30"><path fill="CURRENT" d="M1 13h24v-2h5v2h4v3h-4v2h-5v-2H10l-1 6H5l1-6H3v-3z M14 18h4v6h-4z"/></svg>',
    // 4 狙击枪：超长枪管 + 瞄准镜
    4: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 30"><path fill="CURRENT" d="M0 14h30v-1h4v1h4v2h-4v1h-4v-1H8l-2 4H3l2-4H2v-2z M18 10h8v3h-8z M20 8h4v2h-4z"/></svg>',
    // 5 手雷：圆形弹体 + 拉环
    5: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 30"><path fill="CURRENT" d="M22 8a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M22 5h4v3h-4z M26 4a3 3 0 1 1 3 3"/></svg>',
    // 6 机枪：长枪身 + 弹箱 + 两脚架
    6: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 30"><path fill="CURRENT" d="M1 13h26v-2h6v2h4v3h-4v2h-6v-2H8l-2 5H3l2-5H2v-3z M14 18h8v6h-8z M10 24h3v3h-3z M24 24h3v3h-3z"/></svg>',
    // 7 UAV：四旋翼 X 形 + 机身
    7: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 30"><path fill="CURRENT" d="M20 12h4v6h-4z M6 4h8v3H9l6 5h-3L6 7z M30 4h8v3h-5l-6 5h-3l6-5h-5z M6 23h8v3H9l6-5h-3l-6 5H6z M30 23h8v3h-5l-6-5h-3l6 5h-5z M4 5a4 4 0 1 0 0.1 0z M36 5a4 4 0 1 0 0.1 0z M4 22a4 4 0 1 0 0.1 0z M36 22a4 4 0 1 0 0.1 0z"/></svg>',
    // 8 三管猎枪：粗三管 + 宽枪身
    8: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 30"><path fill="CURRENT" d="M1 11h24v2h-24z M1 14h24v2H1z M1 17h24v2H1z M25 12h8v6h-8z M33 13h6v4h-6z M14 19h4v5h-4z"/></svg>',
    // 9 符文光镰：弯曲镰刀 + 长柄
    9: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 30"><path fill="CURRENT" d="M4 4C14 4 24 8 28 16c-6-4-14-6-20-4 4 2 8 6 10 10-4-2-10-8-14-22z M28 14l12 12-2 2-12-12z"/></svg>',
    // 10 熔岩阵：同心圆环 + 内核
    10: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 30"><path fill="CURRENT" d="M22 4a11 11 0 1 0 0 22 11 11 0 0 0 0-22z M22 9a6 6 0 1 0 0 12 6 6 0 0 0 0-12z M22 13a2 2 0 1 0 0 4 2 2 0 0 0 0-4z"/></svg>',
    // 11 灵魂汲取：细长法杖 + 顶端宝珠
    11: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 30"><path fill="CURRENT" d="M21 8h2v18h-2z M22 3a5 5 0 1 0 0 10 5 5 0 0 0 0-10z M22 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6z M15 26h14v2H15z"/></svg>',
};
// SVG 图片缓存：key = weaponId + color + isSelected
const __weaponSvgCache = {};
function getWeaponSvgImage(weaponId, color, isSelected) {
    const key = weaponId + '|' + color + '|' + (isSelected ? 1 : 0);
    if (__weaponSvgCache[key]) return __weaponSvgCache[key];
    const svg = WEAPON_SVG[weaponId];
    if (!svg) return null;
    // 选中时描边加粗：给 path 加 stroke
    let svgText = svg.replace('CURRENT', color);
    if (isSelected) {
        svgText = svgText.replace('<path ', '<path stroke="' + color + '" stroke-width="1.2" ');
    }
    const img = new Image();
    img.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(svgText);
    __weaponSvgCache[key] = img;
    return img;
}

function drawWeaponSilhouetteOriginal(ctx, weaponId, x, y, w, h, color, isSelected) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = isSelected ? 1.8 : 1.4;

    const cx = x + w / 2;
    const cy = y + h / 2 + 3.5;
    const darkColor = (color === '#00FF66' || color.startsWith('#00FF')) ? '#020e06' : '#050c08';

    if (weaponId === 1) {
        // --- 1: RIFLE - 参考 AR-15 / M4A1 (图片2) ---
        // 枪管与枪口防焰器
        ctx.fillRect(cx - 22, cy - 2, 6, 3);
        ctx.fillRect(cx - 16, cy - 1.5, 5, 2);

        // 散热护木与皮轨
        ctx.fillRect(cx - 11, cy - 3, 11, 5);
        ctx.fillRect(cx - 11, cy - 4.5, 11, 1.5);

        // 散热孔
        ctx.fillStyle = darkColor;
        for (let i = 0; i < 5; i++) {
            ctx.beginPath();
            ctx.arc(cx - 9 + i * 2, cy - 0.5, 0.8, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.fillStyle = color;

        // 主机匣与抛壳窗
        ctx.fillRect(cx, cy - 4.5, 10, 7.5);
        ctx.fillStyle = darkColor;
        ctx.fillRect(cx + 1, cy - 3.5, 5, 1.5);
        ctx.fillStyle = color;

        // 扳机护圈
        ctx.fillRect(cx + 1, cy + 3, 5, 1.2);
        ctx.fillRect(cx + 5, cy + 3, 1.2, 3);
        ctx.fillRect(cx + 1, cy + 5.5, 5, 1);

        // 弯曲 STANAG 弹匣
        ctx.beginPath();
        ctx.moveTo(cx - 4, cy + 3);
        ctx.lineTo(cx - 8, cy + 11);
        ctx.lineTo(cx - 3, cy + 11);
        ctx.lineTo(cx + 1, cy + 3);
        ctx.closePath();
        ctx.fill();

        // 弹匣纵向肋条
        ctx.strokeStyle = darkColor;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(cx - 5.5, cy + 4.5); ctx.lineTo(cx - 8.5, cy + 10.5);
        ctx.moveTo(cx - 3.5, cy + 4.5); ctx.lineTo(cx - 6.5, cy + 10.5);
        ctx.moveTo(cx - 1.5, cy + 4.5); ctx.lineTo(cx - 4.5, cy + 10.5);
        ctx.stroke();
        ctx.strokeStyle = color;

        // 人体工程学握把
        ctx.beginPath();
        ctx.moveTo(cx + 6, cy + 3);
        ctx.lineTo(cx + 10, cy + 11);
        ctx.lineTo(cx + 14, cy + 10);
        ctx.lineTo(cx + 10, cy + 3);
        ctx.closePath();
        ctx.fill();

        // 战术伸缩枪托
        ctx.fillRect(cx + 10, cy - 2, 5, 2.5);
        ctx.beginPath();
        ctx.moveTo(cx + 13, cy - 4);
        ctx.lineTo(cx + 21, cy - 4);
        ctx.lineTo(cx + 21, cy + 6);
        ctx.lineTo(cx + 17, cy + 6);
        ctx.lineTo(cx + 15, cy + 2);
        ctx.lineTo(cx + 13, cy + 2);
        ctx.closePath();
        ctx.fill();

        // 枪托底板散热孔
        ctx.fillStyle = darkColor;
        for (let r = 0; r < 3; r++) {
            for (let c = 0; c < 2; c++) {
                ctx.beginPath();
                ctx.arc(cx + 18.5 + c * 1.5, cy + 1.5 + r * 1.5, 0.6, 0, Math.PI * 2);
                ctx.fill();
            }
        }

    } else if (weaponId === 2) {
        // --- 2: PISTOL - 参考 GLOCK 17 (图片1) ---
        // 套筒
        ctx.fillRect(cx - 14, cy - 7, 24, 6.5);

        // 前后准星
        ctx.fillRect(cx - 12, cy - 8.5, 1.5, 1.8);
        ctx.fillRect(cx + 8, cy - 8.5, 1.5, 1.8);

        // 套筒抛壳窗与凹槽线
        ctx.fillStyle = darkColor;
        ctx.fillRect(cx - 3, cy - 6, 9, 2);
        ctx.fillRect(cx - 13, cy - 2.5, 22, 0.9);
        ctx.fillStyle = color;

        // 枪管前端
        ctx.fillRect(cx - 15, cy - 5, 1.5, 3);

        // 套筒座与扳机护圈
        ctx.fillRect(cx - 14, cy - 0.5, 12, 2.5);

        ctx.beginPath();
        ctx.moveTo(cx - 3, cy - 0.5);
        ctx.lineTo(cx - 3, cy + 4.5);
        ctx.lineTo(cx + 3, cy + 4.5);
        ctx.lineTo(cx + 3, cy - 0.5);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = darkColor;
        ctx.fillRect(cx - 1.8, cy + 0.8, 3.6, 2.7);
        ctx.fillStyle = color;

        // 扳机
        ctx.beginPath();
        ctx.moveTo(cx - 0.5, cy + 0.8);
        ctx.quadraticCurveTo(cx + 1, cy + 2, cx - 0.5, cy + 3.2);
        ctx.lineTo(cx + 0.5, cy + 3.2);
        ctx.fill();

        // 聚合物握把 (含海狸尾弧线)
        ctx.beginPath();
        ctx.moveTo(cx + 2, cy - 0.5);
        ctx.lineTo(cx + 3, cy + 11);
        ctx.lineTo(cx + 10, cy + 11);
        ctx.lineTo(cx + 9, cy + 1);
        ctx.quadraticCurveTo(cx + 11, cy - 2, cx + 8, cy - 0.5);
        ctx.closePath();
        ctx.fill();

    } else if (weaponId === 3) {
        // --- 3: SMG - 参考 Micro Uzi / MP9 (图片3右侧) ---
        // 枪管与枪口
        ctx.fillRect(cx - 13, cy - 5, 4, 2);

        // 紧凑型机匣与抛壳窗
        ctx.fillRect(cx - 9, cy - 7, 18, 6);
        ctx.fillStyle = darkColor;
        ctx.fillRect(cx - 3, cy - 6, 7, 1.8);
        ctx.fillStyle = color;

        // 顶置折叠托
        ctx.beginPath();
        ctx.moveTo(cx + 6, cy - 7);
        ctx.lineTo(cx + 12, cy - 11);
        ctx.lineTo(cx + 11, cy - 12);
        ctx.lineTo(cx + 5, cy - 8);
        ctx.closePath();
        ctx.fill();

        // 垂直手柄
        ctx.fillRect(cx - 2, cy - 1, 6, 8);

        // 直型弹匣 (缩短以适配掉落卡片)
        ctx.fillRect(cx - 1, cy + 7, 4, 3);
        ctx.fillRect(cx - 1.5, cy + 9.5, 5, 1.5);

        // 扳机护圈
        ctx.beginPath();
        ctx.moveTo(cx - 7, cy - 1);
        ctx.lineTo(cx - 7, cy + 4);
        ctx.lineTo(cx - 2, cy + 4);
        ctx.lineTo(cx - 2, cy - 1);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = darkColor;
        ctx.fillRect(cx - 5.8, cy + 0.2, 3.6, 2.8);
        ctx.fillStyle = color;
        ctx.fillRect(cx - 4, cy + 0.5, 1, 2);

    } else if (weaponId === 4) {
        // --- 4: SNIPER - 枪口朝左 ---
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(-1, 1);
        ctx.translate(-cx, -cy);

        // 消音器与重型枪管
        ctx.fillRect(cx - 5, cy - 1, 18, 2);
        ctx.fillRect(cx + 11, cy - 2.5, 13, 5);

        // 双目战术高倍瞄准镜
        ctx.fillRect(cx - 7, cy - 4.5, 2, 2);
        ctx.fillRect(cx + 1, cy - 4.5, 2, 2);
        ctx.fillRect(cx - 10, cy - 7, 16, 2.5);

        // 前物镜大喇叭
        ctx.beginPath();
        ctx.moveTo(cx + 4, cy - 7);
        ctx.lineTo(cx + 9, cy - 8.5);
        ctx.lineTo(cx + 9, cy - 3);
        ctx.lineTo(cx + 4, cy - 4.5);
        ctx.closePath();
        ctx.fill();

        // 后目镜
        ctx.fillRect(cx - 12, cy - 8, 3, 4.5);
        // 调节塔
        ctx.fillRect(cx - 2, cy - 8.5, 2.5, 2);

        // 机匣与拉机柄
        ctx.fillRect(cx - 12, cy - 2.5, 14, 5);
        ctx.fillRect(cx - 9, cy - 4, 1.5, 2);
        ctx.beginPath();
        ctx.arc(cx - 10, cy - 4, 1.2, 0, Math.PI * 2);
        ctx.fill();

        // 拆卸式盒状弹匣
        ctx.fillRect(cx - 3, cy + 2.5, 6, 6);

        // 扳机护圈与握把
        ctx.beginPath();
        ctx.moveTo(cx - 8, cy + 2.5);
        ctx.lineTo(cx - 11, cy + 9.5);
        ctx.lineTo(cx - 7, cy + 9.5);
        ctx.lineTo(cx - 5, cy + 2.5);
        ctx.closePath();
        ctx.fill();

        // 战术枪托与贴腮板
        ctx.beginPath();
        ctx.moveTo(cx - 12, cy - 1);
        ctx.lineTo(cx - 22, cy - 1);
        ctx.lineTo(cx - 22, cy + 7);
        ctx.lineTo(cx - 19, cy + 7);
        ctx.lineTo(cx - 18, cy + 3);
        ctx.lineTo(cx - 12, cy + 2);
        ctx.closePath();
        ctx.fill();

        ctx.fillRect(cx - 20, cy - 4, 7, 2.5);
        ctx.fillStyle = darkColor;
        ctx.fillRect(cx - 21.5, cy + 0.5, 1.5, 5);
        ctx.fillStyle = color;

        ctx.restore();

    } else if (weaponId === 5) {
        // --- 5: GRENADE - 参考 M67 手雷 (图片4) ---
        // 圆形破片弹体
        ctx.beginPath();
        ctx.arc(cx + 1, cy + 3, 8.5, 0, Math.PI * 2);
        ctx.fill();

        // 右上方高光弧线
        ctx.strokeStyle = darkColor;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(cx + 1, cy + 3, 6.8, -Math.PI * 0.35, -Math.PI * 0.05);
        ctx.stroke();

        // 顶部引信与旋钮
        ctx.fillStyle = color;
        ctx.fillRect(cx - 2.5, cy - 6, 5, 3);
        ctx.fillRect(cx - 4.5, cy - 11, 8.5, 5);

        ctx.beginPath();
        ctx.arc(cx + 5, cy - 10, 1.8, 0, Math.PI * 2);
        ctx.fill();

        // 左侧曲面保险压片
        ctx.beginPath();
        ctx.moveTo(cx - 4.5, cy - 10.5);
        ctx.lineTo(cx - 9, cy - 5);
        ctx.lineTo(cx - 9.5, cy + 3);
        ctx.lineTo(cx - 8.5, cy + 8);
        ctx.lineTo(cx - 7, cy + 8);
        ctx.lineTo(cx - 8, cy + 3);
        ctx.lineTo(cx - 7.5, cy - 4.5);
        ctx.lineTo(cx - 3.5, cy - 9);
        ctx.closePath();
        ctx.fill();
    } else if (weaponId === 6) {
        // --- 6: M240 GENERAL PURPOSE MACHINE GUN (通用机枪) ---
        ctx.fillStyle = color;
        ctx.fillRect(cx - 12, cy - 2, 30, 3.5); // 长枪管
        ctx.fillRect(cx + 18, cy - 3.5, 4, 6.5); // 消焰制退器
        ctx.fillRect(cx + 12, cy - 6, 2, 4); // 准星

        // 折叠脚架
        ctx.beginPath();
        ctx.moveTo(cx + 12, cy + 1.5); ctx.lineTo(cx + 17, cy + 10);
        ctx.moveTo(cx + 12, cy + 1.5); ctx.lineTo(cx + 8, cy + 10);
        ctx.strokeStyle = color; ctx.lineWidth = 1.4; ctx.stroke();

        // 提把
        ctx.beginPath();
        ctx.moveTo(cx - 3, cy - 2); ctx.lineTo(cx - 1, cy - 8);
        ctx.lineTo(cx + 7, cy - 8); ctx.lineTo(cx + 8, cy - 2);
        ctx.strokeStyle = color; ctx.lineWidth = 1.4; ctx.stroke();

        // 机匣与顶盖
        ctx.fillRect(cx - 16, cy - 5, 14, 8);
        ctx.fillRect(cx - 14, cy - 7, 10, 2);

        // 下挂方形软弹药包
        ctx.fillRect(cx - 10, cy + 3, 10, 8);

        // 枪托与握把
        ctx.fillRect(cx - 24, cy - 3, 9, 5);
        ctx.fillRect(cx - 24, cy - 5, 2, 9);
        ctx.fillRect(cx - 14, cy + 3, 3, 7);
    } else if (weaponId === 7) {
        // --- 7: UAV - 战术无人机/高空爆破 ---
        ctx.beginPath();
        ctx.arc(cx, cy, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = color; ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(cx - 12, cy); ctx.lineTo(cx + 12, cy);
        ctx.moveTo(cx, cy - 11); ctx.lineTo(cx, cy + 11);
        ctx.stroke();
        [[-8,-8], [8,-8], [-8,8], [8,8]].forEach(([ox, oy]) => {
            ctx.beginPath();
            ctx.arc(cx + ox, cy + oy, 2.8, 0, Math.PI * 2);
            ctx.stroke();
        });
    } else if (weaponId === 8) {
        // --- 8: HEAVY TRIPLE-BARREL SHOTGUN (重型三管猎枪) ---
        ctx.fillStyle = color;
        // 3 根平行沉重枪管
        ctx.fillRect(cx - 16, cy - 4.5, 20, 2.5); // 上枪管
        ctx.fillRect(cx - 16, cy - 1.5, 20, 2.5); // 中下枪管1
        ctx.fillRect(cx - 16, cy + 1.5, 20, 2.5); // 下枪管2
        // 三管枪口收束环 / 防焰罩
        ctx.fillRect(cx + 4, cy - 5.5, 3, 10);

        // 木质/聚合物重型战术护木
        ctx.fillRect(cx - 10, cy + 1.5, 12, 5);

        // 绞链式重型枪机机匣
        ctx.fillRect(cx + 4, cy - 5, 8, 10);
        ctx.fillStyle = darkColor;
        ctx.fillRect(cx + 6, cy - 3, 4, 6);
        ctx.fillStyle = color;

        // 击锤与双/三扳机组
        ctx.fillRect(cx + 10, cy - 6, 2, 3);
        ctx.beginPath();
        ctx.arc(cx + 8, cy + 7, 3, 0, Math.PI);
        ctx.fill();

        // 沉重人体工程学枪托
        ctx.beginPath();
        ctx.moveTo(cx + 12, cy - 2);
        ctx.lineTo(cx + 22, cy - 4);
        ctx.lineTo(cx + 22, cy + 8);
        ctx.lineTo(cx + 16, cy + 8);
        ctx.lineTo(cx + 12, cy + 4);
        ctx.closePath();
        ctx.fill();
    } else if (weaponId === 9) {
        // --- 9: SOUL-RIPPING RUNE SCYTHE (符文光镰 - 银灰刀刃) ---
        // 银灰金属主刀刃
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.arc(cx, cy, 13, -Math.PI * 0.65, Math.PI * 0.65, false);
        ctx.stroke();

        // 锋利刃锋高光
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(cx, cy, 14.2, -Math.PI * 0.5, Math.PI * 0.5, false);
        ctx.stroke();

        // 内部血色符文脉络
        ctx.strokeStyle = '#f43f5e';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(cx, cy, 10, -Math.PI * 0.5, Math.PI * 0.5, false);
        ctx.stroke();

        // 暗铁镰柄
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx + 8, cy - 10); ctx.lineTo(cx - 12, cy + 11);
        ctx.stroke();
    } else if (weaponId === 10) {
        // --- 10: INFERNAL LAVA CIRCLE (地狱熔岩阵) ---
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(cx, cy, 13, 0, Math.PI * 2);
        ctx.stroke();
        ctx.lineWidth = 1.1;
        for (let k = 0; k < 2; k++) {
            const offset = k * (Math.PI / 3);
            ctx.beginPath();
            for (let i = 0; i <= 3; i++) {
                const a = offset + (i * Math.PI * 2) / 3;
                const px = cx + Math.cos(a) * 11;
                const py = cy + Math.sin(a) * 11;
                if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            }
            ctx.stroke();
        }
    } else if (weaponId === 11) {
        // --- 11: DEMONIC SOUL SIPHON (灵魂汲取 - 精致缩小邪能光球) ---
        ctx.fillStyle = '#f43f5e';
        ctx.strokeStyle = '#f43f5e';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#fff1f2';
        ctx.beginPath();
        ctx.arc(cx, cy, 2.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#fda4af';
        ctx.lineWidth = 1.2;
        for (let a = 0; a < Math.PI * 2; a += Math.PI / 2) {
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(a) * 6, cy + Math.sin(a) * 6);
            ctx.lineTo(cx + Math.cos(a) * 11, cy + Math.sin(a) * 11);
            ctx.stroke();
        }
    }

    ctx.restore();
}

// 武器剪影缓存（优化：drawWeaponSilhouette 每帧约 6–8 次调用，原来每次都 createElement + 2 倍下采样 + source-in 染色；剪影按（关卡组/武器/颜色/选中态/尺寸）不变，缓存后命中只剩一次 drawImage；键名带 V1 防旧格式复用）
const __weaponSilhouetteCacheV1 = new Map();

function drawWeaponSilhouette(ctx, weaponId, x, y, w, h, color, isSelected) {
    // L0 地狱关仍用原版 fillRect 画法；L1–L6 用 WEAPON_PHOTO_L16，L7/L8 用 WEAPON_PHOTO_L78（三级隔离，见上）
    const lvl = (typeof getCurrentLevelId === 'function') ? getCurrentLevelId() : '';
    if (lvl === 'level0_test') {
        drawWeaponSilhouetteOriginal(ctx, weaponId, x, y, w, h, color, isSelected);
        return;
    }
    ctx.save();
    // 三级隔离（测试版V1）：L7/L8 用 WEAPON_PHOTO_L78，L1–L6 用 WEAPON_PHOTO_L16；
    // id 3 在两表里是不同武器（L16=冲锋枪，L78=霰弹枪），分表后不再冲突。
    const isL78 = (lvl === 'level7_lab' || lvl === 'level7_test');
    const photoMap = isL78 ? WEAPON_PHOTO_L78 : WEAPON_PHOTO_L16;
    const getPhoto = isL78 ? getWeaponPhotoL78 : getWeaponPhotoL16;
    // L1–L6 冲锋枪（id 3）显示放大 1.3 倍（测试版V1，用户：smg 小了稍放大点）；
    // 只在非 L7/L8 分支生效，L7/L8 的霰弹枪（同为 id 3）不受影响。
    const iconScale = (!isL78 && weaponId === 3) ? 1.3 : 1;
    if (photoMap[weaponId]) {
        const img = getPhoto(weaponId);
        if (img.complete && img.naturalWidth > 0) {
            // 按原图比例适配（440x166 = 2.65:1），不拉伸，居中
            const imgRatio = img.naturalWidth / img.naturalHeight;
            const boxRatio = w / h;
            let dw, dh, dx, dy;
            if (imgRatio > boxRatio) {
                dw = w * iconScale; dh = w / imgRatio * iconScale;
                dx = x + (w - dw) / 2; dy = y + (h - dh) / 2;
            } else {
                dh = h * iconScale; dw = h * imgRatio * iconScale;
                dx = x + (w - dw) / 2; dy = y + (h - dh) / 2;
            }
            // 剪影是白色的，用 source-in 染成武器颜色
            // 超采样 2 倍建离屏：掉落卡的世界框除以 viewScale 后很小（如 47x16），直接把 1100px 原图压进去再放大就变形；2 倍离屏再缩回，形状与武器栏一致
            // 剪影缓存（优化）：同（关卡组/武器/颜色/选中态/尺寸）只建一次离屏，之后命中直接贴图
            const _silKey = 'wsV1|' + (isL78 ? 78 : 16) + '|' + weaponId + '|' + color + '|' + isSelected + '|' + Math.round(w * 10) + 'x' + Math.round(h * 10);
            let off = __weaponSilhouetteCacheV1.get(_silKey);
            if (!off) {
                const SS = 2;
                off = document.createElement('canvas');
                off.width = Math.max(Math.round(dw * SS), 2); off.height = Math.max(Math.round(dh * SS), 2);
                const octx = off.getContext('2d');
                octx.drawImage(img, 0, 0, off.width, off.height);
                octx.globalCompositeOperation = 'source-in';
                octx.fillStyle = color;
                octx.fillRect(0, 0, off.width, off.height);
                if (__weaponSilhouetteCacheV1.size >= 256) __weaponSilhouetteCacheV1.clear();
                __weaponSilhouetteCacheV1.set(_silKey, off);
            }
            ctx.drawImage(off, dx, dy, dw, dh);
        }
        ctx.restore();
        return;
    }
    const img = getWeaponSvgImage(weaponId, color, isSelected);
    // 图片首次加载是异步的，未加载完时本帧跳过，下帧即可显示
    if (img && img.complete && img.naturalWidth > 0) {
        ctx.drawImage(img, x, y, w, h);
    }
    ctx.restore();
}

// 实验：L7/L8 换弹圆形进度条（准星周围的黄色圆环，顺时针填充）
function drawReloadProgress() {
    if (!__l78Reloading) return;
    const lvl = (typeof getCurrentLevelId === 'function') ? getCurrentLevelId() : '';
    if (lvl !== 'level7_lab' && lvl !== 'level7_test') return;
    const maxFrames = (typeof L78_RELOAD_FRAMES_MAP !== 'undefined' && L78_RELOAD_FRAMES_MAP[__l78ReloadWeaponId]) ? L78_RELOAD_FRAMES_MAP[__l78ReloadWeaponId] : 54;
    const progress = Math.min(1, __l78ReloadTimer / maxFrames);
    const cx = mouse.x, cy = mouse.y, r = 18;
    ctx.save();
    // 背景淡色完整圆环
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 215, 0, 0.2)';
    ctx.lineWidth = 3;
    ctx.stroke();
    // 前景黄色进度弧（从顶部开始顺时针）
    ctx.beginPath();
    ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
    ctx.strokeStyle = '#FFD700';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
}

function drawWeaponIconsImpl() {
    const lvl = getCurrentLevelId();
    const isL78 = (lvl === 'level7_lab' || lvl === 'level7_test');
    if (!isL78) {
        // V25：武器栏分流——L0 地狱关保持原版 46x46；L1–L6 改成 L7 样式的 110x45（照片图标）
        // 2026-11-02 修复：键位标签错位——显式设置文本对齐，防止继承残留的 center/middle
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';

        const isLevel0 = (getCurrentLevelId() === 'level0_test');

        // 2026-12-05 修复：连杀栏在两个武器栏分支之外用了 startY，两个分支里的 const 都是块级作用域，L1–L6 每帧抛 ReferenceError；改成块顶 let、分支里赋值。
        let startY;

        if (isLevel0) {
            // L0 地狱关：原版 46x46 武器栏（不动）
            const boxSize = 46;
            const gap = 10;
            const startX = 25;
            startY = height - 62;
            const normalWeapons = [WEAPONS.TRIPLE_SHOTGUN, WEAPONS.RUNE_SCYTHE, WEAPONS.LAVA_CIRCLE, WEAPONS.SOUL_SIPHON];

            normalWeapons.forEach((w, index) => {
                let x = startX + index * (boxSize + gap);
                let y = startY;
                let isUnlocked = unlockedWeapons.includes(w.id);
                let isSelected = !!(currentWeapon && w.id === currentWeapon.id);

                ctx.save();
                if (!isUnlocked) {
                    ctx.fillStyle = isLevel0 ? 'rgba(22, 10, 12, 0.65)' : 'rgba(12, 18, 15, 0.65)';
                    ctx.strokeStyle = isLevel0 ? 'rgba(100, 60, 60, 0.3)' : 'rgba(80, 100, 90, 0.3)';
                    ctx.lineWidth = 1;
                    ctx.fillRect(x, y, boxSize, boxSize);
                    ctx.strokeRect(x, y, boxSize, boxSize);

                    drawWeaponSilhouette(ctx, w.id, x, y, boxSize, boxSize, isLevel0 ? 'rgba(100, 60, 60, 0.35)' : 'rgba(80, 100, 90, 0.35)', false);

                    // 绘制独立小标牌，绝不遮挡武器图标
                    ctx.fillStyle = 'rgba(0, 0, 0, 0.70)';
                    ctx.fillRect(x + 2, y + 2, 17, 10);
                    ctx.strokeStyle = 'rgba(100, 60, 60, 0.4)';
                    ctx.lineWidth = 0.8;
                    ctx.strokeRect(x + 2, y + 2, 17, 10);

                    ctx.fillStyle = isLevel0 ? 'rgba(160, 90, 90, 0.6)' : 'rgba(100, 130, 110, 0.6)';
                    ctx.font = 'bold 9px monospace';
                    ctx.fillText(isLevel0 ? `[${index + 1}]` : `[${w.id}]`, x + 3.5, y + 9.5);

                } else {
                    ctx.fillStyle = isSelected
                        ? (isLevel0 ? 'rgba(255, 51, 68, 0.30)' : 'rgba(0, 255, 102, 0.28)')
                        : (isLevel0 ? 'rgba(22, 6, 8, 0.88)' : 'rgba(4, 16, 10, 0.88)');
                    ctx.strokeStyle = isSelected
                        ? (isLevel0 ? '#FF2200' : '#FFFF00')
                        : (isLevel0 ? 'rgba(255, 51, 68, 0.50)' : 'rgba(0, 255, 102, 0.45)');
                    ctx.lineWidth = isSelected ? 2 : 1.2;
                    ctx.fillRect(x, y, boxSize, boxSize);
                    ctx.strokeRect(x, y, boxSize, boxSize);

                    const iconColor = isSelected ? (isLevel0 ? '#FF2200' : '#FFFF00') : (isLevel0 ? '#FF3344' : '#00FF66');
                    drawWeaponSilhouette(ctx, w.id, x, y, boxSize, boxSize, iconColor, isSelected);

                    // 绘制独立小标牌，绝不遮挡武器图标
                    ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
                    ctx.fillRect(x + 2, y + 2, 17, 10);
                    ctx.strokeStyle = isSelected ? (isLevel0 ? '#FF3344' : '#00FF66') : 'rgba(255, 255, 255, 0.15)';
                    ctx.lineWidth = 0.8;
                    ctx.strokeRect(x + 2, y + 2, 17, 10);

                    ctx.fillStyle = isSelected ? (isLevel0 ? '#FF5566' : '#00FF66') : '#E2E8F0';
                    ctx.font = 'bold 9px monospace';
                    ctx.fillText(isLevel0 ? `[${index + 1}]` : `[${w.id}]`, x + 3.5, y + 9.5);
                }

                ctx.restore();
            });
        } else {
            // V25：L1–L6 改成 L7 样式的 110x45 武器栏（照片图标，翡翠主题）；L1–L6 弹药无限，右下角显示 ∞
            const boxW = 110, boxH = 45;
            const gap = 8;
            const startX = 25;
            startY = height - boxH - 12;
            const normalWeapons = [WEAPONS.RIFLE, WEAPONS.PISTOL, WEAPONS.SMG, WEAPONS.SNIPER, WEAPONS.GRENADE];

            normalWeapons.forEach((w, index) => {
                let x = startX + index * (boxW + gap);
                let y = startY;
                let isUnlocked = unlockedWeapons.includes(w.id);
                let isSelected = !!(currentWeapon && w.id === currentWeapon.id);

                ctx.save();
                // V28：L1–L6 用自己的绿/黄（#00FF66 / #FFFF00），不用 L7/L8 的翡翠/天蓝
                const cellColor = isSelected ? '#FFFF00' : '#00FF66';
                // 背景框
                ctx.fillStyle = isSelected ? 'rgba(0, 255, 102, 0.28)' : 'rgba(4, 16, 10, 0.88)';
                ctx.fillRect(x, y, boxW, boxH);
                ctx.strokeStyle = isSelected ? '#FFFF00' : (isUnlocked ? 'rgba(0, 255, 102, 0.45)' : '#333');
                ctx.lineWidth = isSelected ? 2 : 1.2;
                ctx.strokeRect(x, y, boxW, boxH);

                if (isUnlocked) {
                    // 武器名（顶部）
                    ctx.fillStyle = cellColor;
                    ctx.font = 'bold 9px monospace';
                    ctx.textAlign = 'left';
                    ctx.textBaseline = 'top';
                    const wname = (window.__gameLang === 'zh')
                        ? (w.id === 5 ? '手雷' : (w.name || w.nameEn || ''))
                        : ((w.nameEn || w.name || '').toUpperCase());
                    ctx.fillText(wname, x + 5, y + 3);
                    // 键位（右上角）
                    ctx.fillStyle = cellColor;
                    ctx.font = '9px monospace';
                    ctx.textAlign = 'right';
                    ctx.fillText('[' + (index + 1) + ']', x + boxW - 5, y + 3);
                    // 武器大图（居中，90x24）
                    {
                        const iw = 90, ih = 24;
                        const ix = x + (boxW - iw) / 2, iy = y + 12;
                        drawWeaponSilhouette(ctx, w.id, ix, iy, iw, ih, cellColor, isSelected);
                    }
                    // L1–L6 弹药无限：右下角显示 ∞（无弹匣/换弹概念）
                    ctx.fillStyle = cellColor;
                    ctx.font = '9px monospace';
                    ctx.textBaseline = 'alphabetic';
                    ctx.textAlign = 'right';
                    ctx.fillText('∞', x + boxW - 5, y + boxH - 4);
                } else {
                    // 测试版V2：未解锁不再画黑底问号，改为图标+名+键位整体变暗（可预览是哪把武器）
                    const dimColor = '#555';
                    ctx.fillStyle = dimColor;
                    ctx.font = 'bold 9px monospace';
                    ctx.textAlign = 'left';
                    ctx.textBaseline = 'top';
                    const wname = (window.__gameLang === 'zh')
                        ? (w.id === 5 ? '手雷' : (w.name || w.nameEn || ''))
                        : ((w.nameEn || w.name || '').toUpperCase());
                    ctx.fillText(wname, x + 5, y + 3);
                    ctx.font = '9px monospace';
                    ctx.textAlign = 'right';
                    ctx.fillText('[' + (index + 1) + ']', x + boxW - 5, y + 3);
                    {
                        const iw = 90, ih = 24;
                        const ix = x + (boxW - iw) / 2, iy = y + 12;
                        drawWeaponSilhouette(ctx, w.id, ix, iy, iw, ih, dimColor, false);
                    }
                }
                ctx.restore();
            });
        }

        const currentLevelId = getCurrentLevelId();
        if (isKillstreakSupportedLevel(currentLevelId) && !isLevel0) {
            const ksBoxSize = 46;
            const ksGap = 10;
            const ksStartX = width - 180;

            const isEn = (window.__gameLang === 'en');
            ctx.save();
            ctx.fillStyle = '#FF9900';
            ctx.font = 'bold 11px monospace';
            ctx.fillText(isEn ? `⚡ STREAK [${level0StreakCount}]` : `⚡ 连杀奖励 [当前: ${level0StreakCount}]`, ksStartX, startY - 8);
            ctx.restore();

            const ksRewards = [
                {
                    num: 1,
                    id: WEAPONS.MACHINE_GUN.id,
                    reqKills: 3,
                    name: 'M240',
                    keyStr: '[6]',
                    isUnlocked: level0StreakCount >= 3 || level0MgAmmo > 0,
                    isSelected: !!(currentWeapon && currentWeapon.id === WEAPONS.MACHINE_GUN.id),
                    ammoText: level0MgAmmo > 0 ? `${level0MgAmmo}` : (level0StreakCount >= 3 ? '30' : '0')
                },
                {
                    num: 2,
                    id: WEAPONS.UAV.id,
                    reqKills: 5,
                    name: 'UAV',
                    keyStr: '[7]',
                    isUnlocked: level0StreakCount >= 5 || level0UavAmmo > 0,
                    isSelected: !!(currentWeapon && currentWeapon.id === WEAPONS.UAV.id),
                    ammoText: level0UavAmmo > 0 ? `${level0UavAmmo}x` : (level0StreakCount >= 5 ? '5x' : '0x')
                },
                {
                    num: 3,
                    id: 'BLINDZONE',
                    reqKills: 7,
                    name: isEn ? 'BLIND' : '盲区',
                    keyStr: '[8]',
                    isUnlocked: level0StreakCount >= 7 || level0InfiniteBlindTimer > 0,
                    isSelected: level0InfiniteBlindTimer > 0,
                    ammoText: level0InfiniteBlindTimer > 0 ? `${(level0InfiniteBlindTimer/60).toFixed(0)}s` : '7s'
                }
            ];

            ksRewards.forEach((r, idx) => {
                let x = ksStartX + idx * (ksBoxSize + ksGap);
                let y = startY;

                ctx.save();
                if (!r.isUnlocked) {
                    // 1. 未解锁状态
                    ctx.fillStyle = 'rgba(10, 14, 20, 0.85)';
                    ctx.strokeStyle = 'rgba(100, 116, 139, 0.4)';
                    ctx.lineWidth = 1;
                    ctx.fillRect(x, y, ksBoxSize, ksBoxSize);
                    ctx.strokeRect(x, y, ksBoxSize, ksBoxSize);

                    if (r.id === 'BLINDZONE') {
                        ctx.beginPath();
                        ctx.arc(x + ksBoxSize/2, y + ksBoxSize/2, 8, 0, Math.PI * 2);
                        ctx.strokeStyle = 'rgba(100, 116, 139, 0.4)';
                        ctx.stroke();
                    } else {
                        drawWeaponSilhouetteOriginal(ctx, r.id, x, y, ksBoxSize, ksBoxSize, 'rgba(100, 116, 139, 0.4)', false);
                    }

                    ctx.fillStyle = '#64748B';
                    ctx.font = 'bold 9px monospace';
                    ctx.fillText(isEn ? `${r.reqKills} K` : `${r.reqKills} 杀`, x + 3, y + 11);

                    ctx.fillStyle = 'rgba(148, 163, 184, 0.4)';
                    ctx.font = 'bold 9px monospace';
                    ctx.fillText(r.keyStr, x + ksBoxSize - (r.keyStr.length * 5 + 3), y + ksBoxSize - 4);

                } else if (!r.isSelected) {
                    // 2. 解锁但未选中状态 -> 灰色，显示连杀数和按键提示
                    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
                    ctx.strokeStyle = '#94A3B8';
                    ctx.lineWidth = 1.5;
                    ctx.fillRect(x, y, ksBoxSize, ksBoxSize);
                    ctx.strokeRect(x, y, ksBoxSize, ksBoxSize);

                    const grayColor = '#94A3B8';

                    if (r.id === 'BLINDZONE') {
                        ctx.beginPath();
                        ctx.arc(x + ksBoxSize/2, y + ksBoxSize/2, 9, 0, Math.PI * 2);
                        ctx.strokeStyle = grayColor;
                        ctx.lineWidth = 1.5;
                        ctx.stroke();
                        ctx.beginPath();
                        ctx.arc(x + ksBoxSize/2, y + ksBoxSize/2, 3, 0, Math.PI * 2);
                        ctx.fillStyle = grayColor;
                        ctx.fill();
                    } else {
                        drawWeaponSilhouetteOriginal(ctx, r.id, x, y, ksBoxSize, ksBoxSize, grayColor, false);
                    }

                    ctx.fillStyle = grayColor;
                    ctx.font = 'bold 9px monospace';
                    ctx.fillText(isEn ? `${r.reqKills} K` : `${r.reqKills} 杀`, x + 3, y + 11);

                    ctx.fillStyle = grayColor;
                    ctx.font = 'bold 9px monospace';
                    ctx.fillText(r.keyStr, x + ksBoxSize - (r.keyStr.length * 5 + 3), y + ksBoxSize - 4);

                } else {
                    // 3. 选中状态 -> 橙色高亮，显示名称和弹药数/剩余数
                    ctx.fillStyle = 'rgba(255, 153, 0, 0.2)';
                    ctx.strokeStyle = '#FF9900';
                    ctx.lineWidth = 2.2;
                    ctx.fillRect(x, y, ksBoxSize, ksBoxSize);
                    ctx.strokeRect(x, y, ksBoxSize, ksBoxSize);

                    const orangeColor = '#FF9900';

                    if (r.id === 'BLINDZONE') {
                        ctx.beginPath();
                        ctx.arc(x + ksBoxSize/2, y + ksBoxSize/2, 9, 0, Math.PI * 2);
                        ctx.strokeStyle = orangeColor;
                        ctx.lineWidth = 2.0;
                        ctx.stroke();
                        ctx.beginPath();
                        ctx.arc(x + ksBoxSize/2, y + ksBoxSize/2, 3, 0, Math.PI * 2);
                        ctx.fillStyle = orangeColor;
                        ctx.fill();
                    } else {
                        drawWeaponSilhouetteOriginal(ctx, r.id, x, y, ksBoxSize, ksBoxSize, orangeColor, true);
                    }

                    ctx.fillStyle = orangeColor;
                    ctx.font = 'bold 9px monospace';
                    ctx.fillText(r.name, x + 3, y + 11);

                    ctx.fillStyle = orangeColor;
                    ctx.font = 'bold 9px monospace';
                    const label = r.ammoText;
                    ctx.fillText(label, x + ksBoxSize - (label.length * 5 + 3), y + ksBoxSize - 4);
                }
                ctx.restore();
            });
        }
    } else {
        // L7/L8 新版 110x45 武器栏（照片图标）
        // 实验：武器选择框改成展示框缩小版（等比缩小：220x90 -> 110x45）
        const boxW = 110, boxH = 45;
        const gap = 8;
        const startX = 25;
        const startY = height - boxH - 12;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';

        const isLevel0 = (getCurrentLevelId() === 'level0_test');

        const normalWeapons = isLevel0
            ? [WEAPONS.TRIPLE_SHOTGUN, WEAPONS.RUNE_SCYTHE, WEAPONS.LAVA_CIRCLE, WEAPONS.SOUL_SIPHON]
            : [WEAPONS.RIFLE, WEAPONS.PISTOL, WEAPONS.SMG, WEAPONS.SNIPER, WEAPONS.GRENADE];

        normalWeapons.forEach((w, index) => {
            let x = startX + index * (boxW + gap);
            let y = startY;
            let isUnlocked = unlockedWeapons.includes(w.id);
            let isSelected = !!(currentWeapon && w.id === currentWeapon.id);

            ctx.save();
            // 实验 v10：弹药耗尽检测（弹匣 0 且总弹药 0），整个格子变红
            const _ammoEarly = isUnlocked ? __l78AmmoGet(w.id) : null;
            const isAmmoEmpty = !!(_ammoEarly && _ammoEarly.mag === 0 && _ammoEarly.reserve === 0);
            const cellColor = isAmmoEmpty ? '#FF3344' : (isSelected ? '#38bdf8' : '#10b981');
            // 背景框
            ctx.fillStyle = isAmmoEmpty ? 'rgba(255, 51, 68, 0.15)' : (isSelected ? 'rgba(56, 189, 248, 0.15)' : 'rgba(2, 6, 4, 0.85)');
            ctx.fillRect(x, y, boxW, boxH);
            ctx.strokeStyle = isAmmoEmpty ? '#FF3344' : (isSelected ? '#38bdf8' : (isUnlocked ? '#10b981' : '#333'));
            ctx.lineWidth = isSelected ? 2 : 1;
            ctx.strokeRect(x, y, boxW, boxH);

            if (isUnlocked) {
                // 武器名（顶部）
                ctx.fillStyle = cellColor;
                ctx.font = 'bold 9px monospace';
                ctx.textAlign = 'left';
                ctx.textBaseline = 'top';
                // Level 7/8 武器 UI 动态显示
                const wname = (window.__gameLang === 'zh')
                    ? (w.id === 3 ? '霰弹枪' : w.id === 5 ? (isL78 ? '榴弹' : '手雷') : (w.name || w.nameEn || '').toUpperCase())
                    : (w.id === 3 ? 'SHOTGUN' : (w.nameEn || w.name || '').toUpperCase());
                ctx.fillText(wname, x + 5, y + 3);
                // 键位（右上角，实验 v10：改成 [1] [2] 格式，避免和弹药数混淆）
                ctx.fillStyle = cellColor;
                ctx.font = '9px monospace';
                ctx.textAlign = 'right';
                ctx.fillText('[' + (index + 1) + ']', x + boxW - 5, y + 3);
                // 武器大图（居中，90x24，底部留空给弹药数）
                // 实验 v5：3 号位是 GEN-12 霰弹枪照片，不再留空
                {
                    const iw = 90, ih = 24;
                    const ix = x + (boxW - iw) / 2, iy = y + 12;
                    const wcolor = cellColor;
                    drawWeaponSilhouette(ctx, w.id, ix, iy, iw, ih, wcolor, isSelected);
                }
                // 实验 v4：步枪快慢机标识（武器名下方小字）
                if (w.id === 1) {
                    ctx.fillStyle = cellColor;
                    ctx.font = 'bold 8px monospace';
                    ctx.textAlign = 'left';
                    ctx.textBaseline = 'top';
                    ctx.fillText(window.__l7RifleAutoMode ? 'AUTO' : 'SEMI', x + 5, y + 13);
                }
                // 实验：弹药数拆开写——弹匣余量左下角，总弹药数右下角（无 /，颜色跟随图标）
                const _ammo = __l78AmmoGet(w.id);
                ctx.fillStyle = cellColor;
                ctx.font = '9px monospace';
                ctx.textBaseline = 'alphabetic';
                ctx.textAlign = 'left';
                ctx.fillText(String(_ammo.mag), x + 5, y + boxH - 4);
                if (isSelected) {
                    ctx.fillStyle = isAmmoEmpty ? '#FF3344' : 'rgba(56, 189, 248, 0.75)';
                    ctx.font = 'bold 8px monospace';
                    ctx.fillText('[R]', x + 26, y + boxH - 4);
                }
                ctx.textAlign = 'right';
                ctx.fillStyle = cellColor;
                ctx.font = '9px monospace';
                ctx.fillText(String(_ammo.reserve), x + boxW - 5, y + boxH - 4);
            } else {
                // 未解锁：锁图标
                ctx.fillStyle = '#333';
                ctx.font = 'bold 16px monospace';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('?', x + boxW / 2, y + boxH / 2);
            }
            ctx.restore();
        });

        // 防毒面具耐久框已移至左上 UI 右侧，由 drawGasMaskHud() 单独绘制

        // 连杀奖励（右下角，与新版武器栏不冲突）
        const currentLevelId = getCurrentLevelId();
        if (isKillstreakSupportedLevel(currentLevelId) && !isLevel0) {
            const ksBoxSize = 46;
            const ksGap = 10;
            const ksStartX = width - 180;

            const isEn = (window.__gameLang === 'en');
            ctx.save();
            ctx.fillStyle = '#10b981';
            ctx.font = 'bold 11px monospace';
            ctx.fillText(isEn ? `⚡ STREAK [${level0StreakCount}]` : `⚡ 连杀奖励 [当前: ${level0StreakCount}]`, ksStartX, startY - 8);
            ctx.restore();

            const ksRewards = [
                {
                    num: 1,
                    id: WEAPONS.MACHINE_GUN.id,
                    reqKills: 3,
                    name: 'M240',
                    keyStr: '[6]',
                    isUnlocked: level0StreakCount >= 3 || level0MgAmmo > 0,
                    isSelected: !!(currentWeapon && currentWeapon.id === WEAPONS.MACHINE_GUN.id),
                    ammoText: level0MgAmmo > 0 ? `${level0MgAmmo}` : (level0StreakCount >= 3 ? '30' : '0')
                },
                {
                    num: 2,
                    id: WEAPONS.UAV.id,
                    reqKills: 5,
                    name: 'UAV',
                    keyStr: '[7]',
                    isUnlocked: level0StreakCount >= 5 || level0UavAmmo > 0,
                    isSelected: !!(currentWeapon && currentWeapon.id === WEAPONS.UAV.id),
                    ammoText: level0UavAmmo > 0 ? `${level0UavAmmo}x` : (level0StreakCount >= 5 ? '5x' : '0x')
                },
                {
                    num: 3,
                    id: 'BLINDZONE',
                    reqKills: 7,
                    name: isEn ? 'BLIND' : '盲区',
                    keyStr: '[8]',
                    isUnlocked: level0StreakCount >= 7 || level0InfiniteBlindTimer > 0,
                    isSelected: level0InfiniteBlindTimer > 0,
                    ammoText: level0InfiniteBlindTimer > 0 ? `${(level0InfiniteBlindTimer/60).toFixed(0)}s` : '7s'
                }
            ];

            ksRewards.forEach((r, idx) => {
                let x = ksStartX + idx * (ksBoxSize + ksGap);
                let y = startY;

                ctx.save();
                if (!r.isUnlocked) {
                    // 1. 未解锁状态
                    ctx.fillStyle = 'rgba(10, 14, 20, 0.85)';
                    ctx.strokeStyle = 'rgba(100, 116, 139, 0.4)';
                    ctx.lineWidth = 1;
                    ctx.fillRect(x, y, ksBoxSize, ksBoxSize);
                    ctx.strokeRect(x, y, ksBoxSize, ksBoxSize);

                    if (r.id === 'BLINDZONE') {
                        ctx.beginPath();
                        ctx.arc(x + ksBoxSize/2, y + ksBoxSize/2, 8, 0, Math.PI * 2);
                        ctx.strokeStyle = 'rgba(100, 116, 139, 0.4)';
                        ctx.stroke();
                    } else {
                        drawWeaponSilhouetteOriginal(ctx, r.id, x, y, ksBoxSize, ksBoxSize, 'rgba(100, 116, 139, 0.4)', false);
                    }

                    ctx.fillStyle = '#64748B';
                    ctx.font = 'bold 9px monospace';
                    ctx.fillText(isEn ? `${r.reqKills} K` : `${r.reqKills} 杀`, x + 3, y + 11);

                    ctx.fillStyle = 'rgba(148, 163, 184, 0.4)';
                    ctx.font = 'bold 9px monospace';
                    ctx.fillText(r.keyStr, x + ksBoxSize - (r.keyStr.length * 5 + 3), y + ksBoxSize - 4);

                } else if (!r.isSelected) {
                    // 2. 解锁但未选中状态 -> 灰色，显示连杀数和按键提示
                    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
                    ctx.strokeStyle = '#94A3B8';
                    ctx.lineWidth = 1.5;
                    ctx.fillRect(x, y, ksBoxSize, ksBoxSize);
                    ctx.strokeRect(x, y, ksBoxSize, ksBoxSize);

                    const grayColor = '#94A3B8';

                    if (r.id === 'BLINDZONE') {
                        ctx.beginPath();
                        ctx.arc(x + ksBoxSize/2, y + ksBoxSize/2, 9, 0, Math.PI * 2);
                        ctx.strokeStyle = grayColor;
                        ctx.lineWidth = 1.5;
                        ctx.stroke();
                        ctx.beginPath();
                        ctx.arc(x + ksBoxSize/2, y + ksBoxSize/2, 3, 0, Math.PI * 2);
                        ctx.fillStyle = grayColor;
                        ctx.fill();
                    } else {
                        drawWeaponSilhouetteOriginal(ctx, r.id, x, y, ksBoxSize, ksBoxSize, grayColor, false);
                    }

                    ctx.fillStyle = grayColor;
                    ctx.font = 'bold 9px monospace';
                    ctx.fillText(isEn ? `${r.reqKills} K` : `${r.reqKills} 杀`, x + 3, y + 11);

                    ctx.fillStyle = grayColor;
                    ctx.font = 'bold 9px monospace';
                    ctx.fillText(r.keyStr, x + ksBoxSize - (r.keyStr.length * 5 + 3), y + ksBoxSize - 4);

                } else {
                    // 3. 选中状态 -> 屏幕蓝高亮，显示名称和弹药数/剩余数
                    ctx.fillStyle = 'rgba(56, 189, 248, 0.2)';
                    ctx.strokeStyle = '#38bdf8';
                    ctx.lineWidth = 2.2;
                    ctx.fillRect(x, y, ksBoxSize, ksBoxSize);
                    ctx.strokeRect(x, y, ksBoxSize, ksBoxSize);

                    const orangeColor = '#38bdf8';

                    if (r.id === 'BLINDZONE') {
                        ctx.beginPath();
                        ctx.arc(x + ksBoxSize/2, y + ksBoxSize/2, 9, 0, Math.PI * 2);
                        ctx.strokeStyle = orangeColor;
                        ctx.lineWidth = 2.0;
                        ctx.stroke();
                        ctx.beginPath();
                        ctx.arc(x + ksBoxSize/2, y + ksBoxSize/2, 3, 0, Math.PI * 2);
                        ctx.fillStyle = orangeColor;
                        ctx.fill();
                    } else {
                        drawWeaponSilhouetteOriginal(ctx, r.id, x, y, ksBoxSize, ksBoxSize, orangeColor, true);
                    }

                    ctx.fillStyle = orangeColor;
                    ctx.font = 'bold 9px monospace';
                    ctx.fillText(r.name, x + 3, y + 11);

                    ctx.fillStyle = orangeColor;
                    ctx.font = 'bold 9px monospace';
                    const label = r.ammoText;
                    ctx.fillText(label, x + ksBoxSize - (label.length * 5 + 3), y + ksBoxSize - 4);
                }
                ctx.restore();
            });
        }
    }
}

// 2026-11-29 第三轮优化：武器栏烘焙——框/武器名/键位/剪影/连杀格只在签名变化时重画进离屏，
// 每帧贴图。签名覆盖全部影响输出的输入（关卡、语言、尺寸、解锁、当前武器、L7/8 各武器弹匣/
// 备弹、步枪快慢机、连杀计数/弹药/无限盲区剩余秒与开关态）；60 帧强制重烘一次，兜底图片
// 异步加载完成前 bake 到空白剪影的情况。栏区高 80px：覆盖连杀标题顶（startY-8 再往上约 11px）。
let __weaponBarCache = null;
function __weaponBarSignature() {
    const lvl = getCurrentLevelId();
    let s = lvl + '|' + (window.__gameLang || '') + '|' + width + 'x' + height
        + '|' + (unlockedWeapons ? unlockedWeapons.join(',') : '')
        + '|' + (currentWeapon ? currentWeapon.id : '')
        + '|' + level0StreakCount + '|' + level0MgAmmo + '|' + level0UavAmmo
        + '|' + Math.round(level0InfiniteBlindTimer / 60) + '|' + (level0InfiniteBlindTimer > 0 ? 1 : 0)
        + '|' + (window.__l7RifleAutoMode ? 1 : 0);
    if (lvl === 'level7_lab' || lvl === 'level7_test') {
        const ids = [1, 2, 3, 4, 5];
        for (let i = 0; i < ids.length; i++) {
            const a = __l78AmmoGet(ids[i]);
            if (a) s += '|' + a.mag + '/' + a.reserve;
        }
    }
    return s;
}
let __gasMaskAnchorCache = null;
function drawGasMaskHud() {
    if (typeof player === 'undefined' || !player || player.modelVariant !== 'gasmask') return;
    const maskBoxW = 140, maskBoxH = 45;
    const langKey = window.__gameLang || 'zh';
    if (!__gasMaskAnchorCache || __gasMaskAnchorCache.w !== width || __gasMaskAnchorCache.h !== height || __gasMaskAnchorCache.lang !== langKey || (currentFrameCount % 60 === 0)) {
        let ax = 282, ay = 15;
        if (typeof document !== 'undefined') {
            const sb = document.querySelector('.hud-overlay > .status-box:not(.right-status)');
            if (sb) {
                const rect = sb.getBoundingClientRect();
                if (rect && rect.width > 0) {
                    ax = Math.round(rect.right + 12);
                    ay = Math.round(rect.top);
                }
            }
        }
        __gasMaskAnchorCache = { x: ax, y: ay, w: width, h: height, lang: langKey };
    }
    const maskX = __gasMaskAnchorCache.x;
    const maskY = __gasMaskAnchorCache.y;
    const dur = (typeof player.gasMaskDurability === 'number') ? player.gasMaskDurability : 100;
    const isLowDur = dur <= 25;
    const uiColor = isLowDur ? '#FF3344' : '#10b981';
    const durColor = isLowDur ? '#FF3344' : '#00FF66';
    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 4, 0.85)';
    ctx.fillRect(maskX, maskY, maskBoxW, maskBoxH);
    ctx.strokeStyle = uiColor;
    ctx.lineWidth = 1;
    ctx.strokeRect(maskX, maskY, maskBoxW, maskBoxH);
    // 面具图标（L8 主题色 #10b981 剪影，告急时切红版；96x96 按比例画成 32x32）
    const maskImg = isLowDur ? getGasMaskIconRed() : getGasMaskIcon();
    if (maskImg) ctx.drawImage(maskImg, maskX + 8, maskY + 6, 32, 32);
    // 标题
    ctx.fillStyle = uiColor;
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(langKey === 'en' ? 'GAS MASK' : '防毒面具', maskX + 44, maskY + 6);
    // 耐久条（竖向短边做窄至 5px）
    const barX = maskX + 44, barY = maskY + 25, barW = 60, barH = 5;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.70)';
    ctx.fillRect(barX, barY, barW, barH);
    ctx.fillStyle = durColor;
    ctx.fillRect(barX, barY, Math.max(0, barW * dur / 100), barH);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(barX, barY, barW, barH);
    // 数值
    ctx.fillStyle = durColor;
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(Math.ceil(dur)), barX + barW + 6, barY + barH * 0.5);
    ctx.restore();
}
function drawWeaponIcons() {
    const sig = __weaponBarSignature();
    const barH = 80;
    const barY = height - barH;
    let c = __weaponBarCache;
    if (!c || c.sig !== sig || c.w !== width || c.h !== barH || currentFrameCount - c.frame >= 60) {
        const off = document.createElement('canvas');
        off.width = Math.max(2, width); off.height = barH;
        const octx = off.getContext('2d');
        const prevCtx = ctx;
        try {
            setCtx(octx);
            octx.translate(0, -barY);
            drawWeaponIconsImpl();
        } finally {
            setCtx(prevCtx);
        }
        c = __weaponBarCache = { canvas: off, sig: sig, w: width, h: barH, frame: currentFrameCount };
    }
    ctx.drawImage(c.canvas, 0, barY);
}

// 实验：大型武器展示框（右下角，220x90），显示当前武器大图
function drawInfernalWatcher(cam) {
    if (!cam || typeof cam !== 'object') return;
    if (typeof cam.x !== 'number' || typeof cam.y !== 'number' || isNaN(cam.x) || isNaN(cam.y)) return;
    
    const baseAng = (typeof cam.baseAngle === 'number' && !isNaN(cam.baseAngle)) ? cam.baseAngle : 0;
    if (cam.currentAngle === undefined || isNaN(cam.currentAngle)) {
        cam.currentAngle = baseAng;
    }
    const range = (typeof cam.fovRange === 'number' && !isNaN(cam.fovRange) && cam.fovRange > 0) ? cam.fovRange : 520;
    const halfAngle = (typeof cam.fovAngle === 'number' && !isNaN(cam.fovAngle) && cam.fovAngle > 0) ? (cam.fovAngle / 2) : 0.42;
    const ang = (typeof cam.currentAngle === 'number' && !isNaN(cam.currentAngle)) ? cam.currentAngle : baseAng;
    const isDetecting = !!cam.detecting;
    const type = cam.type || 'soul_lantern';

    ctx.save();
    try {
        ctx.translate(cam.x, cam.y);

    // =========================================================
    // 1. 扫描视锥绘制 (TACTICAL INFERNAL SCAN CONE WITH RUNE RINGS)
    // =========================================================
    ctx.save();
    const timeNow = Date.now() * 0.001;
    // 2026-11-07：视锥顶点移到眼睛处（魂灯烈焰核心前方 18px、石像鬼双眼中点 7px、魔眼瞳孔 3.5px）
    // Level 0 地狱装置（魂灯/石像鬼/魔眼）视野不受岩石等障碍物遮挡
    const eyeOff = type === 'soul_lantern' ? 18 : type === 'gargoyle_sentinel' ? 7 : 3.5;
    const ex = Math.cos(ang) * eyeOff, ey = Math.sin(ang) * eyeOff;
    if (type === 'soul_lantern') {
        ctx.fillStyle = isDetecting ? 'rgba(168, 85, 247, 0.48)' : 'rgba(56, 189, 248, 0.25)';
        ctx.strokeStyle = isDetecting ? 'rgba(216, 180, 254, 0.9)' : 'rgba(56, 189, 248, 0.7)';
    } else if (type === 'gargoyle_sentinel') {
        ctx.fillStyle = isDetecting ? 'rgba(239, 68, 68, 0.5)' : 'rgba(249, 115, 22, 0.28)';
        ctx.strokeStyle = isDetecting ? 'rgba(254, 202, 202, 0.9)' : 'rgba(249, 115, 22, 0.75)';
    } else {
        ctx.fillStyle = isDetecting ? 'rgba(255, 17, 34, 0.55)' : 'rgba(239, 68, 68, 0.3)';
        ctx.strokeStyle = isDetecting ? '#ff0033' : 'rgba(244, 63, 94, 0.8)';
    }

    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.arc(ex, ey, range, ang - halfAngle, ang + halfAngle);
    ctx.closePath();
    ctx.fill();

    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.lineTo(ex + Math.cos(ang - halfAngle) * range, ey + Math.sin(ang - halfAngle) * range);
    ctx.moveTo(ex, ey);
    ctx.lineTo(ex + Math.cos(ang + halfAngle) * range, ey + Math.sin(ang + halfAngle) * range);
    ctx.arc(ex, ey, range, ang - halfAngle, ang + halfAngle);
    ctx.stroke();

    // 动态符文矩阵弧线（2026-11-07：起点抖动钳制在扇形边内，之前摆到负向时会越过扇形边约 20px）
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = isDetecting ? 'rgba(255, 255, 255, 0.8)' : 'rgba(255, 255, 255, 0.35)';
    for (let rFactor of [0.35, 0.65, 0.88]) {
        const arcStart = Math.max(ang - halfAngle, ang - halfAngle + Math.sin(timeNow + rFactor) * 0.05);
        ctx.beginPath();
        ctx.arc(ex, ey, range * rFactor, arcStart, ang + halfAngle);
        ctx.stroke();
    }
    ctx.restore();

    // =========================================================
    // 2. 写实地狱暗黑实体模型绘制 (ULTRA-REALISTIC DARK FANTASY PROP RENDERING)
    // =========================================================
    if (type === 'soul_lantern') {
        // --- 幽冥噬魂魂灯 (Soul Lantern Pharos) ---
        // 多边形黑曜石祭台底座
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
            const ha = (i * Math.PI) / 3;
            const hx = Math.cos(ha) * 18;
            const hy = Math.sin(ha) * 18;
            if (i === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 冰晶骨骼支柱
        for (let i = 0; i < 3; i++) {
            const legAng = (i * Math.PI * 2) / 3 + timeNow * 0.2;
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 2.0;
            ctx.beginPath();
            ctx.moveTo(Math.cos(legAng) * 8, Math.sin(legAng) * 8);
            ctx.lineTo(Math.cos(legAng) * 20, Math.sin(legAng) * 20);
            ctx.stroke();
        }

        // 旋转吊臂与六角噬魂魂灯
        ctx.save();
        ctx.rotate(ang);
        
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 1.8;
        ctx.fillRect(0, -3.5, 18, 7);
        ctx.strokeRect(0, -3.5, 18, 7);

        ctx.translate(18, 0);
        ctx.fillStyle = '#020617';
        ctx.beginPath();
        ctx.moveTo(10, 0);
        ctx.lineTo(5, 9);
        ctx.lineTo(-5, 9);
        ctx.lineTo(-10, 0);
        ctx.lineTo(-5, -9);
        ctx.lineTo(5, -9);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 核心幽冥烈焰与光晕
        const flicker = Math.sin(Date.now() * 0.01) * 3;
        ctx.fillStyle = isDetecting ? '#d8b4fe' : '#38bdf8';
        ctx.shadowColor = isDetecting ? '#c084fc' : '#0284c7';
        ctx.shadowBlur = 15 + flicker;
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.restore();

    } else if (type === 'gargoyle_sentinel') {
        // --- 狱火石像鬼巨像 (Gargoyle Sentinel) ---
        // 重型火山玄武岩基座
        ctx.fillStyle = '#18120e';
        ctx.strokeStyle = '#ea580c';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 熔岩灼烧脉络
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-12, -4); ctx.lineTo(-3, 3); ctx.lineTo(7, -5); ctx.lineTo(14, 5);
        ctx.stroke();

        // 折叠暗黑石翼
        ctx.save();
        ctx.rotate(baseAng + Math.sin(timeNow * 1.5) * 0.05);
        ctx.fillStyle = '#221915';
        ctx.strokeStyle = '#0f0a08';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-10, -6); ctx.lineTo(-28, -18); ctx.lineTo(-18, -3); ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-10, 6); ctx.lineTo(-28, 18); ctx.lineTo(-18, 3); ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.restore();

        // 石像鬼旋转头颅与熔岩双眼
        ctx.save();
        ctx.rotate(ang);
        
        ctx.fillStyle = '#2c221e';
        ctx.strokeStyle = '#120d0b';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.ellipse(0, 0, 11, 9.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 角冠
        ctx.fillStyle = '#120d0b';
        ctx.beginPath();
        ctx.moveTo(4, -8); ctx.lineTo(11, -15); ctx.lineTo(0, -9); ctx.closePath();
        ctx.moveTo(4, 8); ctx.lineTo(11, 15); ctx.lineTo(0, 9); ctx.closePath();
        ctx.fill();
        ctx.stroke();

        const eyeColor = isDetecting ? '#ff0000' : '#f59e0b';
        ctx.fillStyle = eyeColor;
        ctx.shadowColor = eyeColor;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(7, -4, 2.2, 0, Math.PI * 2);
        ctx.arc(7, 4, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.restore();

    } else {
        // --- 深渊全视魔眼图腾 (The Watchful Eye) ---
        // 精美六角黑曜石决战祭坛底座
        ctx.fillStyle = '#050303';
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        const rBase = 22;
        for (let i = 0; i < 6; i++) {
            const hAng = (i * Math.PI) / 3 + timeNow * 0.05;
            const hx = Math.cos(hAng) * rBase;
            const hy = Math.sin(hAng) * rBase;
            if (i === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 4座黑曜石守护尖塔
        ctx.fillStyle = '#110c0c';
        ctx.strokeStyle = '#991b1b';
        ctx.lineWidth = 1.6;
        for (let i = 0; i < 4; i++) {
            const spAng = (i * Math.PI) / 2 + Math.PI / 4 + timeNow * 0.1;
            ctx.beginPath();
            ctx.moveTo(Math.cos(spAng) * 14, Math.sin(spAng) * 14);
            ctx.lineTo(Math.cos(spAng) * 26, Math.sin(spAng) * 26);
            ctx.lineTo(Math.cos(spAng + 0.3) * 12, Math.sin(spAng + 0.3) * 12);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        }

        // 脉动血火能量光环
        const pulse = Math.sin(timeNow * 6) * 3;
        ctx.fillStyle = isDetecting ? '#ff0033' : '#991b1b';
        ctx.shadowColor = '#ef4444';
        ctx.shadowBlur = 16 + pulse;
        ctx.beginPath();
        ctx.arc(0, 0, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        // 邪神旋转巨眼
        ctx.save();
        ctx.rotate(ang);
        
        ctx.fillStyle = isDetecting ? '#fff5f5' : '#fee2e2';
        ctx.beginPath();
        ctx.ellipse(0, 0, 11, 8, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#020101';
        ctx.beginPath();
        ctx.ellipse(3.5, 0, isDetecting ? 5.5 : 3.0, isDetecting ? 6.5 : 5.0, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(4.0, -2.2, 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
    } catch (e) {
        console.error("Error in drawInfernalWatcher:", e);
    } finally {
        ctx.restore();
    }
}

function drawCamera(cam) {
    if (!cam || typeof cam !== 'object') return;
    if (typeof cam.x !== 'number' || typeof cam.y !== 'number' || isNaN(cam.x) || isNaN(cam.y)) return;
    if (cam.baseAngle === undefined || isNaN(cam.baseAngle)) cam.baseAngle = 0;
    if (cam.currentAngle === undefined || isNaN(cam.currentAngle)) {
        cam.currentAngle = cam.baseAngle;
    }
    if (cam.type === 'soul_lantern' || cam.type === 'gargoyle_sentinel' || cam.type === 'infernal_eye' || (typeof getCurrentLevelId === 'function' && getCurrentLevelId() === 'level0_test')) {
        drawInfernalWatcher(cam);
        return;
    }
    ctx.save();
    try {
        ctx.translate(cam.x, cam.y);

    // 2026-11-09 重组 V3：L7 摄像头变体（theme 'l7'）——整体缩小（scale）、偏黑 + 翡翠描边；视锥半径改用 fovRange（无则 320，与旧行为一致）
    const _camScale = (typeof cam.scale === 'number' && cam.scale > 0) ? cam.scale : 1;
    const _isL7Cam = (cam.theme === 'l7');
    const _isL8WhiteCam = (cam.theme === 'l8white');
    const _camRange = cam.fovRange || 320;

    // 2026-11-07：视锥顶点移到镜头处（镜片中心在前方 16.5px）
    // 2026-11-21：摄像头视野不再受墙/障碍物遮挡——扇形不再按遮挡裁剪（之前用 getVisionConePolygon 做射线裁剪，
    // 面墙的摄像头视野几乎全被挡住）；下方扇形直接按满幅画。检测逻辑同步改（见摄像头检测处）。
    const _camA = cam.currentAngle;
    const _ax = Math.cos(_camA) * 16.5 * _camScale, _ay = Math.sin(_camA) * 16.5 * _camScale;
    ctx.save();
    // 1. 监控扇区视觉：显著加强的半透明锥形光，保留高对比度原色且十分凸显 (Highly visible scan cone)
    ctx.fillStyle = cam.detecting ? 'rgba(255, 51, 51, 0.32)' : (_isL7Cam ? 'rgba(16, 185, 129, 0.16)' : (_isL8WhiteCam ? 'rgba(255, 185, 0, 0.30)' : 'rgba(0, 255, 102, 0.16)'));
    ctx.beginPath();
    ctx.moveTo(_ax, _ay);
    ctx.arc(_ax, _ay, _camRange, cam.currentAngle - 0.45, cam.currentAngle + 0.45);
    ctx.closePath();
    ctx.fill();

    // 绘制清晰的扇区边缘线与轮廓弧线，使视野边界分外凸显
    ctx.strokeStyle = cam.detecting ? 'rgba(255, 51, 51, 0.75)' : (_isL7Cam ? 'rgba(16, 185, 129, 0.45)' : (_isL8WhiteCam ? 'rgba(255, 185, 0, 0.72)' : 'rgba(0, 255, 102, 0.45)'));
    ctx.lineWidth = 1.5;

    // 左边界
    ctx.beginPath();
    ctx.moveTo(_ax, _ay);
    ctx.lineTo(_ax + Math.cos(cam.currentAngle - 0.45) * _camRange, _ay + Math.sin(cam.currentAngle - 0.45) * _camRange);
    ctx.stroke();

    // 右边界
    ctx.beginPath();
    ctx.moveTo(_ax, _ay);
    ctx.lineTo(_ax + Math.cos(cam.currentAngle + 0.45) * _camRange, _ay + Math.sin(cam.currentAngle + 0.45) * _camRange);
    ctx.stroke();

    // 最外圈扇区弧线
    ctx.beginPath();
    ctx.arc(_ax, _ay, _camRange, cam.currentAngle - 0.45, cam.currentAngle + 0.45);
    ctx.stroke();

    // 扫描扇区中间的同心雷达辅助线
    ctx.strokeStyle = cam.detecting ? 'rgba(255, 51, 51, 0.45)' : (_isL7Cam ? 'rgba(16, 185, 129, 0.3)' : (_isL8WhiteCam ? 'rgba(255, 185, 0, 0.45)' : 'rgba(0, 255, 102, 0.3)'));
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(_ax, _ay, _camRange * 0.5, cam.currentAngle - 0.45, cam.currentAngle + 0.45);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(_ax, _ay, _camRange * 0.8125, cam.currentAngle - 0.45, cam.currentAngle + 0.45);
    ctx.stroke();
    ctx.restore();

    // 2026-11-09 重组 V3：L7 摄像头整体缩小（scale 只作用于支架与机身，不影响视锥）
    ctx.save();
    ctx.scale(_camScale, _camScale);

    // 2. 墙体壁挂支架结构 (Camera Mounting Bracket - opposite to camera angle for realism)
    const oppositeAngle = cam.currentAngle + Math.PI;
    ctx.save();
    ctx.rotate(oppositeAngle);
    // 支架底座
    ctx.fillStyle = _isL7Cam ? '#0d0d10' : '#2A312D';
    ctx.strokeStyle = '#0B110E';
    ctx.lineWidth = 1.5;
    ctx.fillRect(16, -7, 5, 14);
    ctx.strokeRect(16, -7, 5, 14);
    // 伸缩双关节悬臂
    ctx.fillStyle = _isL7Cam ? '#1c1e22' : '#3E4742';
    ctx.fillRect(0, -3, 17, 6);
    ctx.strokeRect(0, -3, 17, 6);
    ctx.restore();

    // 3. 监控器本体（3D视角俯瞰质感）
    ctx.rotate(cam.currentAngle);
    
    // 3.1 球形旋转阻尼云台 (Swivel Joint Base)
    ctx.fillStyle = _isL7Cam ? '#1c1e22' : '#48524C';
    ctx.strokeStyle = _isL7Cam ? '#10b981' : (_isL8WhiteCam ? '#dc2626' : '#0F1612');
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 3.2 枪机型枪式监控机身与遮阳雨罩 (Main Bullet Camera Housing & Sun Shield)
    // 底部暗色散热格栅阴影
    ctx.fillStyle = '#080E0A';
    ctx.fillRect(-6, -7, 24, 14);

    // 主机身外壳（哑光战术银灰/白；L7 变体：偏黑机身 + 翡翠描边；L8 白变体：#f2f2f2 机身 + #dc2626 红描边）
    ctx.fillStyle = _isL7Cam ? '#0d0d10' : (_isL8WhiteCam ? '#f2f2f2' : '#E3EAE5');
    ctx.strokeStyle = cam.detecting ? '#FF3344' : (_isL7Cam ? '#10b981' : (_isL8WhiteCam ? '#dc2626' : '#57615B'));
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-4, -6, 21, 12, [2, 4, 4, 2]);
    ctx.fill();
    ctx.stroke();

    // 机顶一体化遮阳防护板 (Sun Shield Overlay)
    ctx.fillStyle = '#1D2420';
    ctx.fillRect(-7, -7, 25, 2.5);

    // 3.3 镜头组与红外传感器
    // 暗色光学玻璃面罩
    ctx.fillStyle = '#060B08';
    ctx.fillRect(15, -4, 3, 8);

    // 镜片中心蓝色镀膜反光 (Glossy Camera Lens Optics；L7 变体：翡翠绿)
    ctx.fillStyle = _isL7Cam ? '#22ff88' : '#00CCFF';
    ctx.shadowColor = _isL7Cam ? '#22ff88' : '#00CCFF';
    ctx.shadowBlur = cam.detecting ? 4 : 1;
    ctx.beginPath();
    ctx.arc(16.5, 0, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // 3.4 动态状态指示灯 (Pulsing Rec LED)
    // 根据系统毫秒进行红/绿闪烁，增强实机工作感
    const isLedOn = Date.now() % 900 < 450;
    if (cam.detecting) {
        ctx.fillStyle = isLedOn ? '#FF1133' : '#770011';
    } else {
        ctx.fillStyle = _isL7Cam ? (isLedOn ? '#22ff88' : '#052e1b') : (isLedOn ? '#00FF66' : '#004411');
    }
    ctx.beginPath();
    ctx.arc(4, -3, 1.5, 0, Math.PI * 2);
    ctx.fill();
    if (_isL8WhiteCam) {
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 0.7;
        ctx.stroke();
    }

    ctx.restore(); // 2026-11-09 重组 V3：收回机身缩放

    } catch (e) {
        console.error("Error in drawCamera:", e);
    } finally {
        ctx.restore();
    }
}

function drawDropItems() {
    dropItems.forEach(item => {
        ctx.save();
        ctx.translate(item.x, item.y);
        ctx.shadowBlur = 12;

        if (item.type === 'medkit') {
            ctx.fillStyle = '#00FF66'; ctx.shadowColor = '#00FF66';
            ctx.fillRect(-9, -9, 18, 18);
            ctx.fillStyle = '#000'; ctx.fillRect(-2, -6, 4, 12); ctx.fillRect(-6, -2, 12, 4);
        } else if (item.type === 'battery') {
            ctx.fillStyle = '#00CCFF'; ctx.shadowColor = '#00CCFF';
            ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#000'; ctx.fillRect(-4, -4, 8, 8);
        } else if (item.type === 'ammo') {
            // 实验 v6：L7/L8 弹药包——28x28 + 子弹图标（无文字）+ 黄色光晕
            ctx.fillStyle = '#FFCC00'; ctx.shadowColor = '#FFCC00';
            ctx.shadowBlur = 10;
            ctx.fillRect(-14, -14, 28, 28);
            ctx.shadowBlur = 0;
            ctx.strokeStyle = '#000'; ctx.lineWidth = 2;
            ctx.strokeRect(-14, -14, 28, 28);
            // 子弹图标：三颗细长子弹并排（左、中、右），每颗 4px 宽、间隔 2px
            const _bx = [-6, 0, 6];
            for (const _cx of _bx) {
                // 弹头（铜色三角形，顶部尖）
                ctx.fillStyle = '#B87333';
                ctx.beginPath();
                ctx.moveTo(_cx - 2, -4); ctx.lineTo(_cx + 2, -4); ctx.lineTo(_cx, -9);
                ctx.closePath(); ctx.fill();
                // 弹壳（黄色细长矩形 4x14）
                ctx.fillStyle = '#FFD700';
                ctx.fillRect(_cx - 2, -4, 4, 14);
                // 底缘（底部横线）
                ctx.fillStyle = '#B8860B';
                ctx.fillRect(_cx - 2, 10, 4, 2);
            }
        } else if (item.type === 'weapon') {
            const wp = item.weaponData || WEAPONS.RIFLE;
            // 与左下武器栏同屏尺寸：世界坐标会被 viewScale 放大，卡片世界尺寸除以 viewScale，屏上正好 110x45（与武器栏格子一样大）；
            // 颜色原来黄色（黄边+黄图标），不恢复黄光晕（shadowBlur=0）
            const vs = Math.min(width / 1280, height / 720) || 1;
            const cw = 110 / vs, ch = 45 / vs;
            const iw = 90 / vs, ih = 24 / vs;
            const ix = -cw / 2 + (cw - iw) / 2;
            const iy = -ch / 2 + 12 / vs;
            ctx.shadowBlur = 0;
            ctx.shadowColor = 'transparent';
            ctx.fillStyle = 'rgba(10, 20, 15, 0.9)';
            ctx.fillRect(-cw / 2, -ch / 2, cw, ch);
            ctx.strokeStyle = '#FFFF00';
            ctx.lineWidth = 1.5 / vs;
            ctx.strokeRect(-cw / 2, -ch / 2, cw, ch);

            // 武器图标（与武器栏同款 90x24 区域）
            drawWeaponSilhouette(ctx, wp.id, ix, iy, iw, ih, '#FFFF00', false);
        } else if (item.type === 'classified_drive' || item.type === 'gold_vault_crown') {
            // High-Tech Cyber Classified Drive
            ctx.fillStyle = '#0f172a';
            ctx.shadowColor = '#00CCFF';
            ctx.shadowBlur = 12;
            ctx.strokeStyle = '#00CCFF';
            ctx.lineWidth = 1.5;

            // Sleek metallic drive casing
            ctx.fillRect(-14, -10, 28, 20);
            ctx.strokeRect(-14, -10, 28, 20);

            // Diagonal inner chip bed
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(-10, -7, 20, 14);

            // Holographic data core dot
            ctx.fillStyle = '#00FF66';
            ctx.beginPath();
            ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
            ctx.fill();

            // Cyber trace lines
            ctx.strokeStyle = '#00CCFF';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(-8, 0); ctx.lineTo(-3.5, 0);
            ctx.moveTo(3.5, 0); ctx.lineTo(8, 0);
            ctx.moveTo(0, -5); ctx.lineTo(0, -3.5);
            ctx.moveTo(0, 3.5); ctx.lineTo(0, 5);
            ctx.stroke();

            // Status LEDs
            ctx.fillStyle = '#10b981';
            ctx.fillRect(-12, -7, 2, 2);
            ctx.fillStyle = '#ef4444';
            ctx.fillRect(-12, -4, 2, 2);

            ctx.fillStyle = '#00CCFF';
            ctx.font = 'bold 8px monospace';
            ctx.fillText("CLASSIFIED DRIVE", -28, 18);
        }
        ctx.restore();
    });
}

function drawFrozenSatan(ctx, cx, cy) {
    ctx.save();
    ctx.translate(cx, cy);

    const time = Date.now() * 0.001;

    // 1. 深层地狱符文封印阵 (Cocytus Demonic Seal Circle)
    ctx.save();
    ctx.rotate(time * 0.1);
    ctx.strokeStyle = 'rgba(14, 165, 233, 0.45)';
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(0, 0, 125, 0, Math.PI * 2); ctx.stroke();
    
    // 内星芒阵
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
        const ang = (i * Math.PI) / 3;
        const nx = Math.cos(ang) * 125;
        const ny = Math.sin(ang) * 125;
        if (i === 0) ctx.moveTo(nx, ny);
        else ctx.lineTo(nx, ny);
    }
    ctx.closePath();
    ctx.stroke();

    // 符文节点
    for (let i = 0; i < 6; i++) {
        const ang = (i * Math.PI) / 3;
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * 125, Math.sin(ang) * 125, 3.5, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();

    // 2. 六翼 - 尖锐利刃恶魔蝙蝠翅膀 (Six Sharp Spiky Bat Wings with Scalloped Membranes & Talon Spikes)
    for (let side of [-1, 1]) {
        // --- 2.1 上对巨型主蝙蝠翼 (Upper Dominant Spiky Bat Wings) ---
        const wingGradUpper = ctx.createLinearGradient(0, -100, side * 150, 0);
        wingGradUpper.addColorStop(0, '#02040a');
        wingGradUpper.addColorStop(0.5, '#091322');
        wingGradUpper.addColorStop(1, '#030712');

        ctx.fillStyle = wingGradUpper;
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 2.2;

        // 蝙蝠主骨架 + 3个尖锐指节 + 凹面膜边缘 (Scalloped bat membrane)
        ctx.beginPath();
        ctx.moveTo(side * 12, -25);
        // 主上骨骼延伸至第一指尖 (Upper main bone to finger 1 tip)
        ctx.quadraticCurveTo(side * 90, -130, side * 165, -105);
        // 指尖1至指尖2的蝙蝠膜凹弧 (Scalloped arc 1->2)
        ctx.quadraticCurveTo(side * 148, -75, side * 140, -45);
        // 指尖2至指尖3的蝙蝠膜凹弧 (Scalloped arc 2->3)
        ctx.quadraticCurveTo(side * 120, -25, side * 105, -5);
        // 指尖3折回根部的蝙蝠膜凹弧 (Scalloped arc 3->root)
        ctx.quadraticCurveTo(side * 55, 0, side * 12, -25);
        ctx.closePath();
        ctx.fill(); ctx.stroke();

        // 3根尖锐指节骨 (3 Pointed Finger Struts)
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.5;
        // 指骨 1
        ctx.beginPath(); ctx.moveTo(side * 12, -25); ctx.lineTo(side * 165, -105); ctx.stroke();
        // 指骨 2
        ctx.beginPath(); ctx.moveTo(side * 12, -25); ctx.lineTo(side * 140, -45); ctx.stroke();
        // 指骨 3
        ctx.beginPath(); ctx.moveTo(side * 12, -25); ctx.lineTo(side * 105, -5); ctx.stroke();

        // 翼尖利爪突刺 (Talon Claws at Finger Tips)
        ctx.strokeStyle = '#ff3300';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(side * 165, -105); ctx.lineTo(side * 178, -118);
        ctx.moveTo(side * 140, -45); ctx.lineTo(side * 150, -52);
        ctx.moveTo(side * 105, -5); ctx.lineTo(side * 114, -8);
        ctx.stroke();

        // 翼膜多级细密暗纹与冰晶裂隙 (Vein details & Magma)
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
        ctx.lineWidth = 0.9;
        for (let r = 1; r <= 3; r++) {
            ctx.beginPath();
            ctx.moveTo(side * (30 + r * 20), -65 + r * 12);
            ctx.quadraticCurveTo(side * (45 + r * 20), -50 + r * 12, side * (60 + r * 20), -35 + r * 12);
            ctx.stroke();
        }

        const wingMagmaPulse = 0.35 + Math.sin(time * 3 + side) * 0.25;
        ctx.strokeStyle = `rgba(249, 115, 22, ${wingMagmaPulse})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(side * 12, -25);
        ctx.quadraticCurveTo(side * 85, -125, side * 165, -105);
        ctx.stroke();


        // --- 2.2 中对侧面蝙蝠翼 (Middle Lateral Spiky Bat Wings) ---
        ctx.fillStyle = '#080d1a';
        ctx.strokeStyle = '#0369a1';
        ctx.lineWidth = 1.8;

        ctx.beginPath();
        ctx.moveTo(side * 14, -5);
        ctx.quadraticCurveTo(side * 80, -35, side * 150, 15);
        ctx.quadraticCurveTo(side * 130, 40, side * 120, 60);
        ctx.quadraticCurveTo(side * 95, 75, side * 80, 85);
        ctx.quadraticCurveTo(side * 45, 40, side * 14, -5);
        ctx.closePath();
        ctx.fill(); ctx.stroke();

        // 中翼指骨与利爪
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.6)';
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(side * 14, -5); ctx.lineTo(side * 150, 15); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(side * 14, -5); ctx.lineTo(side * 120, 60); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(side * 14, -5); ctx.lineTo(side * 80, 85); ctx.stroke();

        ctx.strokeStyle = '#ff3300';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(side * 150, 15); ctx.lineTo(side * 162, 12);
        ctx.moveTo(side * 120, 60); ctx.lineTo(side * 128, 68);
        ctx.moveTo(side * 80, 85); ctx.lineTo(side * 86, 94);
        ctx.stroke();


        // --- 2.3 下对底侧蝙蝠翼 (Lower Infernal Spiky Bat Wings) ---
        ctx.fillStyle = '#050914';
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 1.5;

        ctx.beginPath();
        ctx.moveTo(side * 12, 20);
        ctx.quadraticCurveTo(side * 70, 50, side * 125, 105);
        ctx.quadraticCurveTo(side * 105, 125, side * 90, 140);
        ctx.quadraticCurveTo(side * 65, 130, side * 50, 120);
        ctx.quadraticCurveTo(side * 30, 70, side * 12, 20);
        ctx.closePath();
        ctx.fill(); ctx.stroke();

        // 下翼指骨与利爪
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
        ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.moveTo(side * 12, 20); ctx.lineTo(side * 125, 105); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(side * 12, 20); ctx.lineTo(side * 90, 140); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(side * 12, 20); ctx.lineTo(side * 50, 120); ctx.stroke();

        ctx.strokeStyle = '#ff3300';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(side * 125, 105); ctx.lineTo(side * 134, 114);
        ctx.moveTo(side * 90, 140); ctx.lineTo(side * 96, 150);
        ctx.moveTo(side * 50, 120); ctx.lineTo(side * 54, 129);
        ctx.stroke();
    }

    // 3. 撒旦解剖学胸肋与肌肉魔躯 (Muscular Demonic Anatomy & Chest)
    // 肩膀与胸肌
    const bodyGrad = ctx.createRadialGradient(0, 0, 5, 0, 0, 45);
    bodyGrad.addColorStop(0, '#0f172a');
    bodyGrad.addColorStop(0.6, '#060a12');
    bodyGrad.addColorStop(1, '#020408');
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = '#0e7490';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-35, -28);
    ctx.bezierCurveTo(-45, -10, -32, 10, -22, 25);
    ctx.lineTo(-12, 45);
    ctx.lineTo(12, 45);
    ctx.lineTo(22, 25);
    ctx.bezierCurveTo(32, 10, 45, -10, 35, -28);
    ctx.bezierCurveTo(20, -38, -20, -38, -35, -28);
    ctx.fill(); ctx.stroke();

    // 恶魔皮层鳞片与冰晶纹理 (Demonic Skin Scales & Frost Crystal Veins)
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 0.8;
    for (let sy = -20; sy <= 30; sy += 8) {
        ctx.beginPath();
        for (let sx = -25; sx <= 25; sx += 10) {
            ctx.moveTo(sx, sy);
            ctx.lineTo(sx + 4, sy - 3);
            ctx.lineTo(sx + 8, sy);
        }
        ctx.stroke();
    }

    // 皮下地狱灼热熔岩隐脉 (Subdermal Glowing Magma Veins)
    const veinPulse = 0.4 + Math.sin(time * 2.5) * 0.3;
    ctx.strokeStyle = `rgba(249, 115, 22, ${veinPulse})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-28, -15); ctx.quadraticCurveTo(-15, 5, -8, 20);
    ctx.moveTo(28, -15); ctx.quadraticCurveTo(15, 5, 8, 20);
    ctx.moveTo(0, -25); ctx.lineTo(0, 15);
    ctx.stroke();

    // 肋骨与解剖胸骨 (Anatomical Ribcage)
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 1.6;
    for (let r = 0; r < 5; r++) {
        ctx.beginPath();
        ctx.moveTo(-22 + r * 2, -18 + r * 10);
        ctx.quadraticCurveTo(0, -10 + r * 10, 22 - r * 2, -18 + r * 10);
        ctx.stroke();
    }

    // 地狱熔岩心脏核心 (Infernal Heart Core)
    const heartPulse = 0.6 + Math.sin(time * 3) * 0.35;
    ctx.fillStyle = `rgba(239, 68, 68, ${heartPulse})`;
    ctx.shadowColor = '#ef4444';
    ctx.shadowBlur = 20;
    ctx.beginPath(); ctx.arc(0, -2, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = `rgba(255, 200, 100, ${heartPulse})`;
    ctx.beginPath(); ctx.arc(0, -2, 5, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;

    // 4. 封印重型冰霜铁链与金属枷锁 (Heavy Iron Sealing Chains & Shackle Collars)
    const satanChains = [
        { sx: -28, sy: -15, tx: -175, ty: -110 },
        { sx: 28, sy: -15, tx: 175, ty: -110 },
        { sx: -22, sy: 25, tx: -160, ty: 125 },
        { sx: 22, sy: 25, tx: 160, ty: 125 }
    ];

    satanChains.forEach(c => {
        // Main dark chain core
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 4.5;
        ctx.shadowColor = '#0284c7';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.moveTo(c.sx, c.sy);
        ctx.lineTo(c.tx, c.ty);
        ctx.stroke();

        // Inner Frost Cyan Thread
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(c.sx, c.sy);
        ctx.lineTo(c.tx, c.ty);
        ctx.stroke();

        // Individual chain links
        const dist = Math.hypot(c.tx - c.sx, c.ty - c.sy);
        const steps = Math.floor(dist / 11);
        const dx = (c.tx - c.sx) / steps;
        const dy = (c.ty - c.sy) / steps;

        for (let s = 1; s < steps; s++) {
            const lx = c.sx + dx * s;
            const ly = c.sy + dy * s;

            ctx.save();
            ctx.translate(lx, ly);
            ctx.rotate(Math.atan2(dy, dx) + (s % 2 === 0 ? 0 : Math.PI / 2));

            ctx.strokeStyle = '#1e293b';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.ellipse(0, 0, 5, 2.8, 0, 0, Math.PI * 2);
            ctx.stroke();

            ctx.strokeStyle = '#7dd3fc';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.ellipse(0, 0, 4, 2, 0, 0, Math.PI * 2);
            ctx.stroke();

            ctx.restore();
        }

        // Ice anchor spike at chain terminus
        ctx.fillStyle = '#0284c7';
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(c.tx, c.ty, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    });

    // 5. 三首魔颅与巨型黑曜曲角 (Lucifer's 3 Heads & Realistic Horns)
    // 侧首 (Left & Right Heads)
    for (let side of [-1, 1]) {
        ctx.save();
        ctx.translate(side * 26, -38);
        ctx.rotate(side * 0.3);

        ctx.fillStyle = '#060a12';
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.bezierCurveTo(side * 15, -35, side * 35, -45, side * 28, -65);
        ctx.stroke();

        ctx.fillStyle = '#ef4444';
        ctx.shadowColor = '#ef4444'; ctx.shadowBlur = 8;
        ctx.fillRect(-2, -2, 4, 3);
        ctx.shadowBlur = 0;

        ctx.restore();
    }

    // 主首 (Central Main Head - Lucifer)
    ctx.save();
    ctx.translate(0, -50);

    ctx.fillStyle = '#020617';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-18, -10);
    ctx.bezierCurveTo(-22, -30, 22, -30, 18, -10);
    ctx.bezierCurveTo(15, 10, -15, 10, -18, -10);
    ctx.fill(); ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(-10, 5); ctx.lineTo(0, 16); ctx.lineTo(10, 5);
    ctx.closePath(); ctx.fill();

    ctx.fillStyle = '#e2e8f0';
    for (let t = -6; t <= 6; t += 3) {
        ctx.fillRect(t, 4, 1.8, 4);
    }

    for (let side of [-1, 1]) {
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(side * 12, -22);
        ctx.bezierCurveTo(side * 35, -70, side * 75, -85, side * 55, -125);
        ctx.stroke();

        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 1.5;
        for (let h = 1; h <= 5; h++) {
            ctx.beginPath();
            ctx.arc(side * (12 + h * 8), -22 - h * 16, 4, 0, Math.PI * 2);
            ctx.stroke();
        }
    }

    ctx.fillStyle = '#00f0ff';
    ctx.shadowColor = '#00f0ff'; ctx.shadowBlur = 12;
    ctx.fillRect(-8, -12, 5, 3.5);
    ctx.fillRect(3, -12, 5, 3.5);
    ctx.fillStyle = '#ff2200';
    ctx.shadowColor = '#ff2200';
    ctx.fillRect(-2, -2, 4, 4);
    ctx.shadowBlur = 0;

    ctx.restore();

    // 6. 冰封层厚重开裂与冰晶纹理 (Realistic Ice Cracks & Frost Crystals)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.lineWidth = 1.8;
    const crackPaths = [
        [ {x: 0, y: -2}, {x: -35, y: -45}, {x: -85, y: -70}, {x: -120, y: -60} ],
        [ {x: 0, y: -2}, {x: 45, y: -35}, {x: 95, y: -80}, {x: 130, y: -95} ],
        [ {x: 0, y: -2}, {x: -50, y: 35}, {x: -90, y: 85}, {x: -115, y: 120} ],
        [ {x: 0, y: -2}, {x: 40, y: 45}, {x: 85, y: 95}, {x: 125, y: 110} ]
    ];

    crackPaths.forEach(path => {
        ctx.beginPath();
        ctx.moveTo(path[0].x, path[0].y);
        for (let p = 1; p < path.length; p++) {
            ctx.lineTo(path[p].x, path[p].y);
        }
        ctx.stroke();
    });

    // 7. 冰封撒旦战术铭牌 (Frozen Satan Badge) - 移至冰湖下半部分远离岩石的开阔区域 (y = +181)
    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 23, 0.92)';
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-140, 168, 280, 26, 6);
    ctx.fill();
    ctx.stroke();

    ctx.font = 'bold 11px monospace';
    ctx.fillStyle = '#e0f2fe';
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 10;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText("🧊 LUCIFER SATAN - FROZEN IN COCYTUS 🧊", 0, 181);
    ctx.restore();

    ctx.restore();
}

// =========================================================================
// 地狱三头犬 (Cerberus) 专属高度写实美术渲染系统 (三头·蛇毛·龙尾·双层护甲)
// =========================================================================
function drawCerberus(e) {
    if (!e || typeof e !== 'object') return;
    if (typeof e.x !== 'number' || typeof e.y !== 'number' || isNaN(e.x) || isNaN(e.y)) return;

    const x = e.x, y = e.y;
    const angle = (typeof e.angle === 'number' && !isNaN(e.angle)) ? e.angle : 0;
    const hp = (typeof e.hp === 'number' && !isNaN(e.hp)) ? e.hp : 0;
    const maxHp = (typeof e.maxHp === 'number' && !isNaN(e.maxHp) && e.maxHp > 0) ? e.maxHp : 260;
    const shield = (typeof e.shield === 'number' && !isNaN(e.shield)) ? e.shield : 0;
    const isZombie = !!e.isZombie;
    const isEnragedPod = !!e.isEnragedPod;
    const podWetness = (isEnragedPod && typeof e.podWetness === 'number') ? Math.max(0, Math.min(1, e.podWetness)) : 0;
    const hasShieldBar = (typeof e.maxShield === 'number' && !isNaN(e.maxShield)) ? (e.maxShield > 0) : !isZombie;
    const maxShield = (typeof e.maxShield === 'number' && !isNaN(e.maxShield) && e.maxShield > 0) ? e.maxShield : 160;
    const walkCycle = (typeof e.walkCycle === 'number' && !isNaN(e.walkCycle)) ? e.walkCycle : 0;
    const isAlert = !!e.alert;
    const hitFlash = typeof e.hitTimer === 'number' && e.hitTimer > 0;
    const alpha = (typeof e.deathAlpha === 'number' && !isNaN(e.deathAlpha)) ? Math.max(0, e.deathAlpha) : 1.0;
    const isPouncing = !!e.isPouncing;
    const tailLash = (typeof e.tailLashAnim === 'number' && !isNaN(e.tailLashAnim)) ? e.tailLashAnim : 0;
    const podScale = (typeof e.podScale === 'number' && e.podScale > 0) ? e.podScale : 1;
    const pulseScale = (e.podBreakout && typeof e.podBreakout.scalePulse === 'number')
        ? e.podBreakout.scalePulse
        : ((e.autopsyBreakout && typeof e.autopsyBreakout.scalePulse === 'number') ? e.autopsyBreakout.scalePulse : 1);
    const bodyScale = podScale * pulseScale;

    ctx.save();
    try {
        ctx.globalAlpha = alpha;

    const isInBlind = inBlindZone(x, y);

    // 1. 盲区紫色战术高亮轮廓 (Purple Outline in Blind Zone)
    if (isInBlind) {
        ctx.save();
        ctx.strokeStyle = '#dc2626';
        ctx.shadowColor = '#991b1b';
        ctx.shadowBlur = 18;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.ellipse(x, y, 38 * podScale, 28 * podScale, angle, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#fca5a5';
        ctx.setLineDash([5, 4]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(x, y, 46 * podScale, 34 * podScale, angle, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
    }

    // 2. 双层血条与专属名字标签 (Floating HUD)
    if (hp > 0) {
        ctx.save();
        ctx.translate(x, y);
        const barW = 58;
        const barX = -barW / 2;
        const barY = Math.round(-52 * podScale);

        // Header Title
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = isZombie ? '#b91c1c' : (isEnragedPod ? '#ff3b1f' : (isAlert ? '#ff3300' : '#f97316'));
        ctx.shadowColor = '#000000';
        ctx.shadowBlur = 4;
        const isEnLang = (typeof window !== 'undefined' && window.__gameLang === 'en');
        const cerbTitle = isEnragedPod
            ? (isEnLang ? '🐺 ENRAGED CERBERUS' : '🐺 暴怒地狱三头犬 · ENRAGED')
            : '🐺 CERBERUS · 地狱三头犬';
        ctx.fillText(cerbTitle, 0, barY - 4);

        if (e.pendingDamage && e.pendingDamage > 0 && (typeof getCurrentLevelId === 'function' && getCurrentLevelId() === 'level0_test')) {
            ctx.font = 'bold 10px monospace';
            ctx.fillStyle = '#c084fc';
            ctx.shadowColor = '#a855f7';
            ctx.shadowBlur = 12;
            ctx.fillText(`⚡ 盲区存伤: +${e.pendingDamage}`, 0, barY - 16);
            ctx.shadowBlur = 0;
        }

        const hpPct = Math.max(0, Math.min(1, hp / maxHp));
        if (hasShieldBar) {
            // Frame
            ctx.fillStyle = 'rgba(10, 10, 15, 0.88)';
            ctx.fillRect(barX - 1.5, barY - 1, barW + 3, 11);

            // Upper Bar: Demonic Crest Armor / Shield (Molten Ember)
            const sPct = Math.max(0, Math.min(1, shield / maxShield));
            ctx.fillStyle = '#ea580c';
            ctx.fillRect(barX, barY, barW * sPct, 4);

            // Lower Bar: Infernal Flesh HP (Deep Crimson)
            ctx.fillStyle = '#ef4444';
            ctx.fillRect(barX, barY + 5, barW * hpPct, 4);

            ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(barX - 1.5, barY - 1, barW + 3, 11);
        } else {
            // 无护盾单血条（解剖台僵尸三头犬）
            ctx.fillStyle = 'rgba(10, 10, 15, 0.88)';
            ctx.fillRect(barX - 1.5, barY + 2, barW + 3, 7);
            ctx.fillStyle = '#dc2626';
            ctx.fillRect(barX, barY + 3, barW * hpPct, 5);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(barX - 1.5, barY + 2, barW + 3, 7);
        }
        ctx.restore();
    }

    // 3. 实体局部变换 (Local transform: (0,0) is Cerberus center, +X is facing forward)
    ctx.save();
    ctx.translate(x, y);
    const zombieBodySway = isZombie ? (Math.sin(walkCycle * 1.2) * 0.055) : 0;
    ctx.rotate(angle + zombieBodySway);
    if (bodyScale !== 1) ctx.scale(bodyScale, bodyScale);

    // 3.1 双层护甲外层魔力法阵与力场护罩 (Demonic Shield Barrier)
    if (shield > 0) {
        ctx.save();
        const pulse = 1 + Math.sin(Date.now() * 0.008) * 0.05;
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.75)';
        ctx.lineWidth = 1.8;
        ctx.shadowColor = '#dc2626';
        ctx.shadowBlur = podScale < 1 ? 8 : 14;
        ctx.beginPath();
        // Hexagonal runic shield boundary (tighter hug for lab podScale < 1 so live matches zombie footprint)
        const baseSr = podScale < 1 ? 28 : 36;
        const sr = baseSr * pulse;
        for (let i = 0; i < 6; i++) {
            const a = (i * Math.PI) / 3;
            const px = Math.cos(a) * (sr + (podScale < 1 ? 3 : 4));
            const py = Math.sin(a) * sr;
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();

        // 3 floating infernal ward runes
        ctx.fillStyle = 'rgba(249, 115, 22, 0.85)';
        const runePad = podScale < 1 ? 3.5 : 6;
        const runePadY = podScale < 1 ? 2.5 : 4;
        for (let i = 0; i < 3; i++) {
            const ra = (i * Math.PI * 2 / 3) + Date.now() * 0.002;
            ctx.beginPath();
            ctx.arc(Math.cos(ra) * (sr + runePad), Math.sin(ra) * (sr + runePadY), 2.2, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }

    // 3.2 柔和阴影 (Soft Shadow)
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    if (isZombie || isEnragedPod) {
        // 僵尸/暴怒地狱犬：阴影严格居中于身体正下方（消除局部 y=+2 侧偏与过大后凸）
        ctx.ellipse(3, 0, 26, 16.5, 0, 0, Math.PI * 2);
    } else {
        ctx.ellipse(2, 2, 34, 22, 0, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.restore();

    // 3.3 四肢与巨爪 (Four Muscular Demonic Legs & Hell-Talons)
    const legOffsetFront = isPouncing ? (isZombie ? 7 : 12) : Math.sin(walkCycle) * (isZombie ? 3.6 : 6);
    const legOffsetBack = isPouncing ? (isZombie ? -4 : -8) : Math.cos(walkCycle) * (isZombie ? 3.6 : 6);

    // Hind legs (Back Left & Back Right) - keep firmly rooted into torso ellipse (no outward detachment)
    [ -1, 1 ].forEach(side => {
        ctx.save();
        const ly = isZombie ? (side * 12.6) : (side * 14);
        const lx = (isZombie ? -13.5 : -14) - side * legOffsetBack * (isZombie ? 0.42 : 0.5);
        // Haunch muscle
        ctx.fillStyle = isZombie ? '#18181b' : '#1c1917';
        ctx.beginPath();
        ctx.ellipse(lx, ly, 8, 5, side * 0.2, 0, Math.PI * 2);
        ctx.fill();
        // Lower paw
        const pawDx = isZombie ? -3.5 : -4;
        const pawDy = side * (isZombie ? 3.4 : 4);
        ctx.fillStyle = isZombie ? '#27272a' : '#292524';
        ctx.beginPath();
        ctx.arc(lx + pawDx, ly + pawDy, 4.5, 0, Math.PI * 2);
        ctx.fill();
        // Claws
        ctx.strokeStyle = isZombie ? '#78716c' : '#f97316';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(lx + pawDx - 2, ly + pawDy);
        ctx.lineTo(lx + pawDx - 6, ly + pawDy + side * 1);
        ctx.stroke();
        ctx.restore();
    });

    // Fore legs (Front Left & Front Right) - keep firmly rooted into torso shoulders
    [ -1, 1 ].forEach(side => {
        ctx.save();
        const ly = isZombie ? (side * 13.4) : (side * 15);
        const lx = (isPouncing ? (isZombie ? 14 : 18) : (isZombie ? 11.5 : 12)) + side * legOffsetFront * (isZombie ? 0.48 : 0.6);
        // Shoulder & Bicep
        ctx.fillStyle = isZombie ? '#18181b' : '#1c1917';
        ctx.beginPath();
        ctx.ellipse(lx - 2, ly, 9, 6, -side * 0.3, 0, Math.PI * 2);
        ctx.fill();
        // Talon Paw
        const pawDx = isZombie ? 4.5 : 5;
        const pawDy = side * (isZombie ? 2.6 : 3);
        ctx.fillStyle = isZombie ? '#27272a' : '#292524';
        ctx.beginPath();
        ctx.arc(lx + pawDx, ly + pawDy, 5, 0, Math.PI * 2);
        ctx.fill();
        // Razor claws with magma heat (or bone claws for zombie)
        ctx.strokeStyle = isZombie ? '#78716c' : (isPouncing ? '#ff2200' : '#ea580c');
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(lx + pawDx + 2, ly + pawDy - side * 1);
        ctx.lineTo(lx + pawDx + 8, ly + pawDy - side * 1);
        ctx.moveTo(lx + pawDx + 1, ly + pawDy + side * 1);
        ctx.lineTo(lx + pawDx + 7, ly + pawDy + side * 2);
        ctx.stroke();
        ctx.restore();
    });

    // 3.4 龙尾 (Dragon-Scaled Tail with Serpentine Viper Tip)
    ctx.save();
    const tailBaseX = -20;
    const tailBaseY = 0;
    let sway = isEnragedPod
        ? Math.sin(walkCycle * 1.9 + Date.now() * 0.012) * 0.52
        : Math.sin(walkCycle * 0.8) * 0.35;
    if (tailLash > 0) {
        const lashNorm = (25 - tailLash) / 25;
        sway += Math.sin(lashNorm * Math.PI * 2) * (isEnragedPod ? 1.85 : 1.5);
    }

    // Draw multi-segmented dragon tail joints
    const segments = 8;
    let currX = tailBaseX, currY = tailBaseY;
    let currAngle = Math.PI + sway;

    const tailPoints = [{ x: currX, y: currY, angle: currAngle, scaleW: 7 }];
    for (let s = 1; s <= segments; s++) {
        const segLen = 5.2;
        currAngle += (sway * 0.22);
        currX += Math.cos(currAngle) * segLen;
        currY += Math.sin(currAngle) * segLen;
        tailPoints.push({ x: currX, y: currY, angle: currAngle, scaleW: Math.max(3, 7 - s * 0.5) });
    }

    // Draw tail spine segment links
    for (let s = 0; s < tailPoints.length - 1; s++) {
        const p1 = tailPoints[s];
        const p2 = tailPoints[s + 1];

        // Segment body
        ctx.lineWidth = p1.scaleW;
        ctx.strokeStyle = (s % 2 === 0) ? '#18181b' : '#27272a';
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();

        // Dragon scales dorsal ridge (triangular spikes)
        const midX = (p1.x + p2.x) / 2;
        const midY = (p1.y + p2.y) / 2;
        const normA = p1.angle + Math.PI / 2;
        ctx.fillStyle = isZombie ? '#5c1919' : '#b91c1c';
        ctx.beginPath();
        ctx.moveTo(midX, midY);
        ctx.lineTo(midX + Math.cos(normA) * (p1.scaleW * 0.7), midY + Math.sin(normA) * (p1.scaleW * 0.7));
        ctx.lineTo(midX - Math.cos(p1.angle) * 3, midY - Math.sin(p1.angle) * 3);
        ctx.fill();
    }

    // Tail Tip: Serpentine Dragon Viper Head (龙尾之首)
    const tip = tailPoints[tailPoints.length - 1];
    ctx.save();
    ctx.translate(tip.x, tip.y);
    ctx.rotate(tip.angle);

    // Viper skull
    ctx.fillStyle = isZombie ? '#2c0a0a' : '#450a0a';
    ctx.beginPath();
    ctx.moveTo(0, -3.5);
    ctx.lineTo(7, -1);
    ctx.lineTo(9, 0);
    ctx.lineTo(7, 1);
    ctx.lineTo(0, 3.5);
    ctx.closePath();
    ctx.fill();

    // Molten amber dragon-viper eye (or dead dull eye for zombie)
    ctx.fillStyle = isZombie ? '#52525b' : '#f59e0b';
    ctx.beginPath();
    ctx.arc(3, -1.8, 1.2, 0, Math.PI * 2);
    ctx.fill();

    // Open jaw & dripping magma fangs
    ctx.strokeStyle = isZombie ? '#78716c' : '#f87171';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(6, 1);
    ctx.lineTo(8, 3.5); // lower viper jaw
    ctx.stroke();

    if (!isZombie) {
        // Molten magma drip particle
        ctx.fillStyle = '#ea580c';
        ctx.beginPath();
        ctx.arc(8, 4.2, 1.4, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();
    ctx.restore();

    // 3.5 躯干与黑曜石肌肉熔岩肌理 (Muscular Torso & Volcanic Ash Flesh)
    ctx.save();
    // Torso Base
    ctx.fillStyle = isEnragedPod ? '#161b20' : '#18181b';
    ctx.beginPath();
    ctx.ellipse(2, 0, 24, 15, 0, 0, Math.PI * 2);
    ctx.fill();

    // Ribcage & back shading
    const grad = ctx.createLinearGradient(-16, 0, 18, 0);
    if (isEnragedPod) {
        grad.addColorStop(0, '#0f1419');
        grad.addColorStop(0.45, '#35404a');
        grad.addColorStop(1, '#1a2228');
    } else {
        grad.addColorStop(0, '#09090b');
        grad.addColorStop(0.4, '#27272a');
        grad.addColorStop(1, '#18181b');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(3, 0, 21, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    if (isZombie) {
        // 解剖台尸体配色：去熔岩发光，叠加法医纵切伤口、暴露肋骨、缝合线与暗红血污
        ctx.fillStyle = 'rgba(69, 10, 10, 0.82)';
        ctx.beginPath();
        ctx.ellipse(-6, 7.2, 7.5, 4.2, 0.28, 0, Math.PI * 2);
        ctx.ellipse(9, -6.5, 6.2, 3.4, -0.35, 0, Math.PI * 2);
        ctx.fill();

        // 开胸/背剖切口腔
        ctx.fillStyle = '#2c080b';
        ctx.strokeStyle = '#7f1d1d';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.ellipse(1, 0, 14.5, 5.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#450a0a';
        ctx.beginPath();
        ctx.ellipse(1, 0, 11.5, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();

        // 隐约暴露的暗骨肋条
        ctx.strokeStyle = '#78716c';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        [-7, -2, 3, 8].forEach(rx => {
            ctx.moveTo(rx, -6.5);
            ctx.lineTo(rx + 1.2, -2.0);
            ctx.moveTo(rx, 6.5);
            ctx.lineTo(rx + 1.2, 2.0);
        });
        ctx.stroke();

        // 纵贯解剖缝线 + 交叉外科针脚
        ctx.strokeStyle = '#a8a29e';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(-12, 0);
        ctx.lineTo(14, 0);
        for (let sx = -10; sx <= 12; sx += 3.6) {
            ctx.moveTo(sx - 0.8, -3.4);
            ctx.lineTo(sx + 0.8, 3.4);
        }
        ctx.stroke();
    } else {
        // Glowing molten lava veins etched across ribs
        ctx.strokeStyle = (isPouncing || isEnragedPod) ? '#ff3b1f' : '#f97316';
        ctx.lineWidth = isEnragedPod ? 1.55 : 1.3;
        ctx.shadowColor = isEnragedPod ? '#ff2200' : '#ea580c';
        ctx.shadowBlur = isEnragedPod ? 8 : 6;
        ctx.beginPath();
        // Rib vein lines
        [-8, -2, 4, 10].forEach(vx => {
            ctx.moveTo(vx, -8);
            ctx.lineTo(vx + 3, 0);
            ctx.lineTo(vx, 8);
        });
        ctx.stroke();
        ctx.shadowBlur = 0;

        // Demonic bone spine ridge along center
        ctx.fillStyle = isEnragedPod ? '#71717a' : '#52525b';
        for (let sx = -14; sx <= 12; sx += 6) {
            ctx.beginPath();
            ctx.moveTo(sx, -2.5);
            ctx.lineTo(sx + 3.5, 0);
            ctx.lineTo(sx, 2.5);
            ctx.lineTo(sx - 1.5, 0);
            ctx.closePath();
            ctx.fill();
        }

        if (isEnragedPod) {
            // 培养舱暴怒三头犬：毛发湿亮带翡翠反光 + 湿润期挂液珠
            const sheenA = 0.24 + 0.56 * podWetness;
            ctx.strokeStyle = `rgba(52, 211, 153, ${sheenA.toFixed(2)})`;
            ctx.lineWidth = 1.65;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(-11, -10.5); ctx.quadraticCurveTo(3, -12.6, 15, -9.2);
            ctx.moveTo(-11, 10.5); ctx.quadraticCurveTo(3, 12.6, 15, 9.2);
            ctx.stroke();

            ctx.strokeStyle = `rgba(209, 250, 229, ${(sheenA * 0.78).toFixed(2)})`;
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            ctx.moveTo(-7, -9.8); ctx.quadraticCurveTo(3, -11.4, 12, -8.8);
            ctx.moveTo(-5, 9.8); ctx.quadraticCurveTo(4, 11.2, 11, 8.8);
            ctx.stroke();

            if (podWetness > 0.05) {
                const beadR = 1.15 + 0.95 * podWetness;
                ctx.fillStyle = `rgba(52, 211, 153, ${(0.45 + 0.45 * podWetness).toFixed(2)})`;
                [[-12, -8.5], [1, -11.8], [11, 10.2], [-6, 11.4]].forEach(([bx, by]) => {
                    ctx.beginPath();
                    ctx.arc(bx, by, beadR, 0, Math.PI * 2);
                    ctx.fill();
                });
                ctx.fillStyle = `rgba(236, 253, 245, ${(0.55 * podWetness).toFixed(2)})`;
                [[-12.3, -8.9], [0.7, -12.2], [10.7, 9.8]].forEach(([bx, by]) => {
                    ctx.beginPath();
                    ctx.arc(bx, by, beadR * 0.45, 0, Math.PI * 2);
                    ctx.fill();
                });
            }
        }
    }
    ctx.restore();

    // 3.6 蛇毛 (Serpentine Scorched Mane along Neck and Shoulders)
    // 8 writhing viper heads emerging from the neck ridge and shoulders
    ctx.save();
    const snakeOffsets = [
        { bx: 6, by: -11, dir: -0.6, len: 13, phase: 0.1 },
        { bx: 9, by: -8, dir: -0.3, len: 14, phase: 1.2 },
        { bx: 11, by: -12, dir: -0.8, len: 15, phase: 2.3 },
        { bx: 14, by: -5, dir: -0.2, len: 12, phase: 3.4 },
        { bx: 6, by: 11, dir: 0.6, len: 13, phase: 4.5 },
        { bx: 9, by: 8, dir: 0.3, len: 14, phase: 5.6 },
        { bx: 11, by: 12, dir: 0.8, len: 15, phase: 0.7 },
        { bx: 14, by: 5, dir: 0.2, len: 12, phase: 1.8 }
    ];

    snakeOffsets.forEach((snk, idx) => {
        const wave = isZombie
            ? Math.sin(walkCycle * 0.7 + snk.phase) * 0.16
            : (isEnragedPod
                ? Math.sin(walkCycle * 2.1 + Date.now() * 0.008 + snk.phase) * 0.52
                : Math.sin(walkCycle * 1.3 + snk.phase) * 0.4);
        const totalAngle = snk.dir + wave;
        const midX = snk.bx + Math.cos(totalAngle - 0.2) * (snk.len * 0.55);
        const midY = snk.by + Math.sin(totalAngle - 0.2) * (snk.len * 0.55);
        const headX = snk.bx + Math.cos(totalAngle) * snk.len;
        const headY = snk.by + Math.sin(totalAngle) * snk.len;

        // Snake slender body (Scorched charcoal and deep crimson)
        ctx.strokeStyle = isZombie
            ? ((idx % 2 === 0) ? '#18181b' : '#2c0a0a')
            : (isEnragedPod
                ? ((idx % 2 === 0) ? '#1e293b' : '#7f1d1d')
                : ((idx % 2 === 0) ? '#18181b' : '#450a0a'));
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(snk.bx, snk.by);
        ctx.quadraticCurveTo(midX, midY, headX, headY);
        ctx.stroke();

        // Tiny diamond viper head (Deep volcanic red)
        ctx.fillStyle = isZombie ? '#27272a' : (isEnragedPod ? '#7f1d1d' : '#3b0f0f');
        ctx.beginPath();
        ctx.arc(headX, headY, 2.2, 0, Math.PI * 2);
        ctx.fill();

        // Molten ember glowing viper eye (dim dead eye for zombie)
        ctx.fillStyle = isZombie ? '#52525b' : (isEnragedPod ? '#ff5500' : '#f97316');
        ctx.beginPath();
        ctx.arc(headX + Math.cos(totalAngle) * 1.2, headY + Math.sin(totalAngle) * 1.2, 0.85, 0, Math.PI * 2);
        ctx.fill();
    });
    ctx.restore();

    // 3.7 三头 (Three Distinct Ferocious Hellhound Heads: Left, Center, Right)
    if (isZombie) {
        const headLol = Math.sin(walkCycle * 1.0) * 0.045;
        drawHoundHead(ctx, 16, -11, -0.48 - headLol * 0.5, walkCycle, isPouncing, hitFlash, false, true, false, 0);
        drawHoundHead(ctx, 16, 11, 0.48 + headLol * 0.5, walkCycle, isPouncing, hitFlash, false, true, false, 0);
        drawHoundHead(ctx, 22, 0, 0.08 + headLol, walkCycle, isPouncing, hitFlash, true, true, false, 0);
    } else if (isEnragedPod) {
        // 暴怒变体：三头全抬起前探龇牙咆哮
        const snarlBeat = Math.sin(Date.now() * 0.022) * 0.045;
        drawHoundHead(ctx, 17.5, -11.5, -0.40 - snarlBeat, walkCycle, isPouncing, hitFlash, false, false, true, podWetness);
        drawHoundHead(ctx, 17.5, 11.5, 0.40 + snarlBeat, walkCycle, isPouncing, hitFlash, false, false, true, podWetness);
        drawHoundHead(ctx, 23.5, 0, snarlBeat * 0.6, walkCycle, isPouncing, hitFlash, true, false, true, podWetness);
    } else {
        // Left Hound Head (Angled ~ -26°)
        drawHoundHead(ctx, 16, -11, -0.46, walkCycle, isPouncing, hitFlash, false, false, false, 0);

        // Right Hound Head (Angled ~ +26°)
        drawHoundHead(ctx, 16, 11, 0.46, walkCycle, isPouncing, hitFlash, false, false, false, 0);

        // Central Dominant Alpha Head (Facing Straight Ahead, Larger)
        drawHoundHead(ctx, 22, 0, 0, walkCycle, isPouncing, hitFlash, true, false, false, 0);
    }

    // 3.8 挨打受创红白闪光覆盖 (Hit Flash)
    if (hitFlash) {
        ctx.save();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.beginPath();
        ctx.ellipse(10, 0, 32, 22, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    ctx.restore(); // Restore local entity transform
    } catch (err) {
        console.error("Error in drawCerberus:", err);
    } finally {
        ctx.restore(); // Restore global context
    }
}

// 独立犬首绘制函数 (Individual Hound Head Renderer)
function drawHoundHead(ctx, hx, hy, baseAng, walkCycle, isPouncing, hitFlash, isAlpha, isZombie = false, isEnragedPod = false, podWetness = 0) {
    if (!ctx) return;
    const safeHx = (typeof hx === 'number' && !isNaN(hx)) ? hx : 0;
    const safeHy = (typeof hy === 'number' && !isNaN(hy)) ? hy : 0;
    const safeAng = (typeof baseAng === 'number' && !isNaN(baseAng)) ? baseAng : 0;
    ctx.save();
    try {
        ctx.translate(safeHx, safeHy);
        const snarlJitter = isPouncing
            ? (Math.random() - 0.5) * 0.08
            : (isEnragedPod ? Math.sin(Date.now() * 0.032 + safeHy) * 0.045 : 0);
        ctx.rotate(safeAng + snarlJitter);

        const scale = isEnragedPod ? (isAlpha ? 1.28 : 1.06) : (isAlpha ? 1.25 : 1.0);
        ctx.scale(scale, scale);

    // Muscular neck connection
    ctx.fillStyle = isEnragedPod ? '#161b20' : '#18181b';
    ctx.beginPath();
    ctx.ellipse(-6, 0, 8, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Backward sweeping obsidian demonic horns with molten crimson accents (darkened bone stroke for zombie)
    ctx.fillStyle = '#1c1917';
    // Top Horn
    ctx.beginPath();
    ctx.moveTo(-2, -5);
    ctx.quadraticCurveTo(-8, -12, -14, -14);
    ctx.quadraticCurveTo(-7, -8, 0, -4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = isZombie ? '#57534e' : (isEnragedPod ? '#ef4444' : '#991b1b');
    ctx.lineWidth = isEnragedPod ? 1.05 : 0.9;
    ctx.stroke();

    // Bottom Horn
    ctx.beginPath();
    ctx.moveTo(-2, 5);
    ctx.quadraticCurveTo(-8, 12, -14, 14);
    ctx.quadraticCurveTo(-7, 8, 0, 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = isZombie ? '#57534e' : (isEnragedPod ? '#ef4444' : '#991b1b');
    ctx.lineWidth = isEnragedPod ? 1.05 : 0.9;
    ctx.stroke();

    // Hound Skull
    ctx.fillStyle = isEnragedPod ? '#2c353d' : '#27272a';
    ctx.beginPath();
    ctx.moveTo(-4, -5);
    ctx.lineTo(8, -4);
    ctx.lineTo(13, -2);
    ctx.lineTo(15, 0); // nose tip
    ctx.lineTo(13, 2);
    ctx.lineTo(8, 4);
    ctx.lineTo(-4, 5);
    ctx.closePath();
    ctx.fill();

    if (isEnragedPod) {
        // 颅骨湿亮翡翠反光高光
        const headSheen = 0.28 + 0.52 * podWetness;
        ctx.strokeStyle = `rgba(110, 231, 183, ${headSheen.toFixed(2)})`;
        ctx.lineWidth = 0.95;
        ctx.beginPath();
        ctx.moveTo(-1, -3.6);
        ctx.quadraticCurveTo(5, -3.5, 10.5, -1.6);
        ctx.stroke();
    }

    // Snout & Upper Jaw
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.ellipse(9, 0, isEnragedPod ? 6.5 : 6, isEnragedPod ? 3.8 : 3.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Snarl Maw Cavity (Dark Crimson interior mouth — wider bared snarl for enraged pod)
    ctx.fillStyle = isZombie ? '#450a0a' : (isEnragedPod ? '#b91c1c' : '#7f1d1d');
    ctx.beginPath();
    ctx.ellipse(isEnragedPod ? 10.2 : 10, 0, isEnragedPod ? 5.3 : 4.5, isEnragedPod ? 2.9 : 2.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Bared Sharp Fangs (Upper & Lower razor teeth — more prominent when enraged)
    ctx.fillStyle = isZombie ? '#a8a29e' : (isEnragedPod ? '#ffffff' : '#fef08a');
    ctx.beginPath();
    if (isEnragedPod) {
        ctx.moveTo(8.2, -3.2); ctx.lineTo(10.8, -3.2); ctx.lineTo(9.5, -0.3); ctx.closePath();
        ctx.moveTo(8.2, 3.2); ctx.lineTo(10.8, 3.2); ctx.lineTo(9.5, 0.3); ctx.closePath();
        ctx.moveTo(11.4, -2.4); ctx.lineTo(13.2, -2.2); ctx.lineTo(12.2, -0.4); ctx.closePath();
        ctx.moveTo(11.4, 2.4); ctx.lineTo(13.2, 2.2); ctx.lineTo(12.2, 0.4); ctx.closePath();
    } else {
        ctx.moveTo(9, -2.8); ctx.lineTo(11, -2.8); ctx.lineTo(10, -0.6); ctx.closePath();
        ctx.moveTo(9, 2.8); ctx.lineTo(11, 2.8); ctx.lineTo(10, 0.6); ctx.closePath();
    }
    ctx.fill();
    // Front teeth
    ctx.fillStyle = isZombie ? '#d6d3d1' : '#ffffff';
    ctx.fillRect(11, isEnragedPod ? -1.5 : -1.2, 1.3, isEnragedPod ? 3.0 : 2.4);

    if (isZombie) {
        // 尸化犬首：口角暗凝血污 + 颅骨解剖缝针 + 失去光芒的死眼裂隙
        ctx.fillStyle = 'rgba(127, 29, 29, 0.78)';
        ctx.beginPath();
        ctx.ellipse(11.8, 1.6, 2.4, 1.2, 0.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#a8a29e';
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        ctx.moveTo(-1, -1.8); ctx.lineTo(5.5, 1.8);
        ctx.moveTo(1.2, -2.0); ctx.lineTo(0.2, 0.4);
        ctx.moveTo(3.6, -0.6); ctx.lineTo(2.6, 1.8);
        ctx.stroke();

        const eyeX = 4, eyeY = -3.0;
        ctx.fillStyle = '#18181b';
        ctx.beginPath();
        ctx.ellipse(eyeX, eyeY, isAlpha ? 1.9 : 1.5, 1.0, -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#4c1d1d';
        ctx.beginPath();
        ctx.ellipse(eyeX, eyeY, isAlpha ? 1.1 : 0.85, 0.55, -0.2, 0, Math.PI * 2);
        ctx.fill();
    } else {
        // Glowing Magma Saliva / Enraged Emerald-Tinged Snort Vapor
        if (isEnragedPod) {
            const puffPhase = ((Date.now() * 0.008 + safeHy) % 1);
            ctx.fillStyle = podWetness > 0.2
                ? `rgba(167, 243, 208, ${((1 - puffPhase) * 0.55).toFixed(2)})`
                : `rgba(254, 215, 170, ${((1 - puffPhase) * 0.48).toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(15.5 + puffPhase * 5.5, -1.6 - puffPhase * 1.4, 1.2 + puffPhase * 1.6, 0, Math.PI * 2);
            ctx.arc(15.5 + puffPhase * 5.5, 1.6 + puffPhase * 1.4, 1.2 + puffPhase * 1.6, 0, Math.PI * 2);
            ctx.fill();
        } else if (Math.random() < 0.6) {
            ctx.fillStyle = '#f97316';
            ctx.beginPath();
            ctx.arc(13.5, 0.8, 1.2, 0, Math.PI * 2);
            ctx.fill();
        }

        // Ferocious Infernal Eye (Blazing Amber/Red Iris — extra bright glow for enraged pod)
        ctx.save();
        const eyeX = 4, eyeY = -3.2;
        ctx.fillStyle = (isPouncing || isEnragedPod) ? '#ff1e00' : '#f97316';
        ctx.shadowColor = '#ff2200';
        ctx.shadowBlur = (isPouncing || isEnragedPod) ? 11 : 5;
        ctx.beginPath();
        ctx.arc(eyeX, eyeY, isAlpha ? (isEnragedPod ? 2.1 : 1.8) : (isEnragedPod ? 1.65 : 1.4), 0, Math.PI * 2);
        ctx.fill();
        // Slit pupil
        ctx.fillStyle = isEnragedPod ? '#fef08a' : '#ffffff';
        ctx.fillRect(eyeX - 0.35, eyeY - 1.1, 0.7, 2.2);
        ctx.restore();
    }

    } catch (err) {
        console.error("Error in drawHoundHead:", err);
    } finally {
        ctx.restore();
    }
}

// 实验优化：把 hex 颜色提亮 amt（0-255），用于渐变高光 (2026-11-06)
function lightenColor(hex, amt) {
    const n = hex.replace('#', '');
    const r = Math.min(255, parseInt(n.substring(0, 2), 16) + amt);
    const g = Math.min(255, parseInt(n.substring(2, 4), 16) + amt);
    const b = Math.min(255, parseInt(n.substring(4, 6), 16) + amt);
    return '#' + ((r << 16) | (g << 8) | b).toString(16).padStart(6, '0');
}


function drawRecord017GasMask(isWhiteMask = false) {
    const bodyFill = isWhiteMask ? '#e8e8ec' : '#16181c';
    const bodyStroke = isWhiteMask ? '#dc2626' : '#000000';
    const canisterFill = isWhiteMask ? '#e8e8ec' : '#101114';
    const boxFill = isWhiteMask ? '#e8e8ec' : '#101114';
    const accentStroke = isWhiteMask ? '#dc2626' : '#22ff88';
    const ribStroke = isWhiteMask ? '#9a9aa2' : '#2a2d33';
    const visorFill = isWhiteMask ? '#f2f2f2' : '#12211a';

    // 1. 面罩主体（保持原版尺寸；白款为白灰底 + #dc2626 红描边）
    ctx.fillStyle = bodyFill;
    ctx.strokeStyle = bodyStroke;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(1, -5.5, 10, 11, 3); ctx.fill(); ctx.stroke();
    // 2. 中央滤毒盒（保持原版尺寸，带两道加强筋）
    ctx.fillStyle = boxFill;
    ctx.fillRect(9, -2.5, 3.5, 5);
    ctx.strokeStyle = ribStroke; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(9.8, -2.5); ctx.lineTo(9.8, 2.5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(11, -2.5); ctx.lineTo(11, 2.5); ctx.stroke();
    // 3. 目镜（保持原版尺寸；白款目镜本身为白色 #f2f2f2 + #dc2626 红描边，玩家款保持暗绿 + #22ff88）
    ctx.fillStyle = visorFill;
    ctx.strokeStyle = accentStroke; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(4, -4, 5, 8, 2); ctx.fill(); ctx.stroke();
    // 4. 两侧滤毒罐最后画（系带之前），x=6.2 与面罩中心在一条线上、正好贴在面罩两侧 (y=±7.4)
    ctx.fillStyle = canisterFill;
    ctx.beginPath(); ctx.arc(6.2, -7.4, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(6.2, 7.4, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = accentStroke; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(6.2, -7.4, 2.2, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(6.2, 7.4, 2.2, 0, Math.PI * 2); ctx.stroke();
    // 5. 头带（面罩系带，绕过头盔两侧）
    ctx.strokeStyle = '#0a0a0a'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(1, -5.5); ctx.lineTo(-6, -7.5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(1, 5.5); ctx.lineTo(-6, 7.5); ctx.stroke();
}

function drawAgent(x, y, angle, isPlayer, walkCycle, hitFlash, hp, maxHp, pendingDamage, alpha = 1.0, isObserver = false, enemyShield = 0, maxShield = 80, alert = false, flashTimer = 0, isDemon = false, isJammer = false, isSuited = false, isSpecial = false, isWhite = false, hasGasMask = false, maskStyle = '', scale = 1, pulseScale = 1, isZombie = false, isEnragedPod = false, podWetness = 0) {
    const podScale = (typeof scale === 'number' && scale > 0) ? scale : 1;
    const pScale = (typeof pulseScale === 'number' && pulseScale > 0) ? pulseScale : 1;
    const bodyScale = podScale * pScale;
    const enragedWet = isEnragedPod ? Math.max(0, Math.min(1, typeof podWetness === 'number' ? podWetness : 0)) : 0;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);

    const isInBlind = !isPlayer && inBlindZone(x, y);

    const isL78Level = (typeof getCurrentLevelId === 'function') && (getCurrentLevelId() === 'level7_lab' || getCurrentLevelId() === 'level7_test');
    const isWhiteEnemy = !isPlayer && isL78Level && !isDemon && !isJammer && !isObserver && !!isWhite;

    // ------------------- 盲区高亮紫色战术轮廓 (Purple Outline in Blind Zone) -------------------
    if (isInBlind) {
        ctx.save();
        ctx.strokeStyle = isL78Level ? '#38bdf8' : '#c084fc';
        ctx.shadowColor = isL78Level ? '#38bdf8' : '#a855f7';
        ctx.shadowBlur = 0; // 优化：敌人盲区描边去光晕（描边本身不变）
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        if (isDemon) {
            ctx.ellipse(0, 0, 28 * podScale, 22 * podScale, 0, 0, Math.PI * 2);
        } else {
            ctx.arc(0, 0, 20, 0, Math.PI * 2);
        }
        ctx.stroke();

        ctx.strokeStyle = isL78Level ? '#bae6fd' : '#f3e8ff';
        ctx.setLineDash([5, 4]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        if (isDemon) {
            ctx.ellipse(0, 0, 35 * podScale, 28 * podScale, 0, 0, Math.PI * 2);
        } else {
            ctx.arc(0, 0, 26, 0, Math.PI * 2);
        }
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
    }

    // ------------------- 1. 头顶血条与护盾 -------------------
    // 2026-12-09：删玩家头顶浮动血条——玩家血量/护盾已有左上 HUD 状态框，头顶血条多余；
    // 且在敌方盲区内它盖在 PENDING 累积伤害数字上（PENDING 在 y-30，血条 y-36、护盾条 y-42，drawAgent 在 PENDING 之后画，直接盖住）。敌人血条保留。
    const demonBarYOff = isDemon ? Math.round(44 * (1 - podScale)) : 0;
    if (!isPlayer && hp > 0) {
        if (isDemon) {
            // 恶魔血条（有护盾画双层，解剖台无盾僵尸画单层血条）
            const barW = 44;
            const barX = -barW / 2;
            const barTopY = -44 + demonBarYOff;
            const hpPct = Math.max(0, Math.min(1, hp / maxHp));
            const hasDemonShield = (typeof maxShield === 'number') ? (maxShield > 0) : !isZombie;

            if (hasDemonShield) {
                // Background Frame
                ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
                ctx.fillRect(barX - 1, barTopY, barW + 2, 11);

                // Upper Bar: Pact Shield / Armor (Amber Gold / Flame Orange)
                const shieldVal = (enemyShield !== undefined && enemyShield > 0) ? enemyShield : 0;
                const shieldMax = (maxShield || 100);
                const shieldPct = Math.max(0, Math.min(1, shieldVal / shieldMax));
                ctx.fillStyle = '#f97316';
                ctx.fillRect(barX, barTopY + 1, barW * shieldPct, 4);

                // Lower Bar: Demonic HP (Crimson)
                ctx.fillStyle = '#f43f5e';
                ctx.fillRect(barX, barTopY + 6, barW * hpPct, 4);
            } else {
                ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
                ctx.fillRect(barX - 1, barTopY + 3, barW + 2, 7);
                ctx.fillStyle = '#dc2626';
                ctx.fillRect(barX, barTopY + 4, barW * hpPct, 5);
            }

            // Label
            ctx.font = 'bold 8px monospace';
            ctx.fillStyle = isZombie ? '#b91c1c' : (isEnragedPod ? '#ff3b1f' : '#ff2200');
            ctx.textAlign = 'center';
            const isEnLang = (typeof window !== 'undefined' && window.__gameLang === 'en');
            const demonTitle = isEnragedPod
                ? (isEnLang ? '🔥 ENRAGED DEMON 🔥' : '🔥 暴怒恶魔 · ENRAGED 🔥')
                : '🔥 DEMON 🔥';
            ctx.fillText(demonTitle, 0, barTopY - 3);
        } else {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.7)'; ctx.fillRect(-20, -36, 40, 5);
            ctx.fillStyle = isPlayer ? ((getCurrentLevelId() === 'level0_test') ? '#FF3344' : '#00FF66') : (isInBlind ? (isL78Level ? '#38bdf8' : '#FFFF00') : '#FF3344');
            ctx.fillRect(-20, -36, (Math.max(0, hp) / maxHp) * 40, 5);
            
            if (enemyShield > 0) {
                ctx.fillStyle = isJammer ? '#C084FC' : ((isL78Level && !isPlayer && !isDemon && !isJammer && !isObserver && !isSuited) ? (isWhiteEnemy ? '#ff8800' : '#10b981') : '#00CCFF'); // L7/L8 默认/白色特种兵头顶护盾条
                ctx.fillRect(-20, -42, (enemyShield / maxShield) * 40, 4);
            }
        }

        if (!isPlayer && pendingDamage && pendingDamage > 0 && (typeof getCurrentLevelId === 'function' && getCurrentLevelId() === 'level0_test')) {
            ctx.font = 'bold 9.5px monospace';
            ctx.fillStyle = '#c084fc';
            ctx.shadowColor = '#a855f7';
            ctx.shadowBlur = 0; // 优化：敌人存伤文字去光晕（文字本身不变）
            ctx.textAlign = 'center';
            ctx.fillText(`⚡ 盲区存伤: +${pendingDamage}`, 0, isDemon ? (-58 + demonBarYOff) : -48);
            ctx.shadowBlur = 0;
        }
    }

    ctx.rotate(angle);

    if (isDemon) {
        if (isZombie) {
            // 解剖台僵尸恶魔：整体微幅僵硬摇晃（刚体旋转，不拆散肢体）
            ctx.rotate(Math.sin(walkCycle * 1.3) * 0.055);
        }
        if (bodyScale !== 1) ctx.scale(bodyScale, bodyScale);
        // ------------------- 纯魔物/恶魔生物渲染 (Pure Demonic Fiend Renderer) -------------------
        ctx.shadowColor = '#ff2200';
        ctx.shadowBlur = 0; // 优化：恶魔全身去光晕（翅膀/躯干/头颅形状颜色不变）

        // 1. 恶魔地狱翼 (Infernal Bat Wings spreading laterally along Y-axis) — 完全对齐 Level 0 展开翼形，仅随 bodyScale 等比缩放
        const isLabVariant = (podScale < 1) || isZombie;
        const wingFlap = isZombie
            ? (Math.sin(walkCycle * 1.8) * 6.5)
            : (isEnragedPod
                ? (Math.sin(walkCycle * 3.4) * 8.5)
                : (Math.sin(walkCycle * 2.8) * 8));
        for (let side of [-1, 1]) {
            const rootX = -3;
            const rootY = side * 8;
            const rearRootX = isLabVariant ? -10 : (rootX - 10);
            const rearRootY = isLabVariant ? (side * 6.5) : rootY;
            const tipX = -20;
            const tipY = side * (38 + wingFlap);
            const midX = 8;
            const midY = side * (26 + wingFlap * 0.5);

            ctx.fillStyle = isZombie
                ? '#190303'
                : (isEnragedPod ? '#8b0c0c' : (alert ? '#580808' : '#2b0404'));
            ctx.strokeStyle = isZombie
                ? '#7f1d1d'
                : (isEnragedPod ? '#ff2e2e' : '#ef4444');
            ctx.lineWidth = isEnragedPod ? 2.2 : 2;
            ctx.beginPath();
            ctx.moveTo(rootX, rootY);
            ctx.quadraticCurveTo(midX, midY, tipX, tipY);
            ctx.quadraticCurveTo(tipX * 0.5, side * 22, rearRootX, rearRootY);
            ctx.closePath();
            ctx.fill(); ctx.stroke();

            // Wing ribs
            ctx.strokeStyle = isZombie ? '#7c2d12' : (isEnragedPod ? '#fb923c' : '#f97316');
            ctx.lineWidth = isEnragedPod ? 1.35 : 1.2;
            ctx.beginPath();
            ctx.moveTo(rootX, rootY);
            ctx.lineTo(tipX, tipY);
            ctx.moveTo(rootX, rootY);
            ctx.lineTo(tipX * 0.6, side * (28 + wingFlap * 0.7));
            ctx.stroke();

            // Wing tip talon claw
            ctx.strokeStyle = isZombie ? '#9a3412' : (isEnragedPod ? '#ff5500' : '#ff3300');
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(tipX, tipY);
            ctx.lineTo(tipX - 6, tipY + side * 5);
            ctx.stroke();

            if (isZombie) {
                // 僵尸翼膜破损与干凝血污
                ctx.fillStyle = 'rgba(69, 10, 10, 0.85)';
                ctx.beginPath();
                ctx.ellipse(-9, side * 21, 3.8, 2.2, side * 0.4, 0, Math.PI * 2);
                ctx.fill();
            } else if (isEnragedPod) {
                // 暴怒恶魔翼面翡翠色液膜高光与挂液珠
                const filmA = 0.24 + 0.56 * enragedWet;
                ctx.strokeStyle = `rgba(52, 211, 153, ${filmA.toFixed(2)})`;
                ctx.lineWidth = 1.7;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(rootX + 1, side * 11);
                ctx.quadraticCurveTo(midX - 2, side * (24 + wingFlap * 0.48), tipX + 4, side * (34 + wingFlap * 0.9));
                ctx.stroke();

                ctx.strokeStyle = `rgba(209, 250, 229, ${(filmA * 0.78).toFixed(2)})`;
                ctx.lineWidth = 0.9;
                ctx.beginPath();
                ctx.moveTo(-2, side * 15);
                ctx.quadraticCurveTo(-5, side * (24 + wingFlap * 0.55), -14, side * (31 + wingFlap * 0.8));
                ctx.stroke();

                if (enragedWet > 0.05) {
                    const dropR = 1.1 + 0.85 * enragedWet;
                    ctx.fillStyle = `rgba(52, 211, 153, ${(0.45 + 0.45 * enragedWet).toFixed(2)})`;
                    ctx.beginPath();
                    ctx.arc(-8, side * (23 + wingFlap * 0.45), dropR, 0, Math.PI * 2);
                    ctx.arc(tipX + 3, side * (33 + wingFlap * 0.82), dropR * 0.85, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
        }

        // 2. 4只利爪与前肢 (4 Fiendish Claws with Stride)
        ctx.fillStyle = isZombie ? '#120202' : (isEnragedPod ? '#2e0505' : '#180202');
        ctx.strokeStyle = isZombie ? '#5c1414' : (isEnragedPod ? '#ef4444' : '#991b1b');
        ctx.lineWidth = 1.5;

        if (isLabVariant) {
            // L7/L8 活体与僵尸恶魔：沿 X 轴前后迈步，四肢始终紧贴躯干不脱节，利爪从前掌中心生出
            const strideX = isZombie ? (Math.sin(walkCycle * 1.5) * 3.6) : (Math.sin(walkCycle * (isEnragedPod ? 2.9 : 2.4)) * (isEnragedPod ? 5.2 : 4.8));
            const rearL = { x: -9 + strideX, y: -9.5 };
            const rearR = { x: -9 - strideX, y: 9.5 };
            const frontL = { x: 9 - strideX, y: -10.5 };
            const frontR = { x: 9 + strideX, y: 10.5 };

            ctx.beginPath(); ctx.arc(rearL.x, rearL.y, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.beginPath(); ctx.arc(rearR.x, rearR.y, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.beginPath(); ctx.arc(frontL.x, frontL.y, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.beginPath(); ctx.arc(frontR.x, frontR.y, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

            ctx.strokeStyle = isZombie ? '#78716c' : (isEnragedPod ? '#ff5500' : '#ff3300');
            ctx.lineWidth = 2;
            [
                { p: frontL, side: -1 },
                { p: frontR, side: 1 }
            ].forEach(({ p, side }) => {
                ctx.beginPath();
                ctx.moveTo(p.x + 2, p.y);
                ctx.lineTo(p.x + 9.5, p.y + side * 1.8);
                ctx.stroke();
            });
        } else {
            const legStride = Math.sin(walkCycle * 2.5) * 8;
            // Rear claws
            ctx.beginPath(); ctx.arc(-10, -11 + legStride, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.beginPath(); ctx.arc(-10, 11 - legStride, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

            // Front claws
            ctx.beginPath(); ctx.arc(10, -12 - legStride, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.beginPath(); ctx.arc(10, 12 + legStride, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

            // Sharp fiery claw tips
            ctx.strokeStyle = '#ff3300';
            ctx.lineWidth = 2;
            for (let side of [-1, 1]) {
                const offset = side * (12 + (side > 0 ? legStride : -legStride));
                ctx.beginPath();
                ctx.moveTo(12, offset);
                ctx.lineTo(20, offset + side * 2);
                ctx.stroke();
            }
        }

        // 3. 恶魔魔兽躯干与黑曜脊刺 (Demonic Beast Torso & Spines along X axis)
        ctx.fillStyle = isZombie ? '#100202' : (isEnragedPod ? '#2a0505' : '#0f0202');
        ctx.strokeStyle = isZombie ? '#7f1d1d' : (isEnragedPod ? '#ff2a1f' : (alert ? '#ff2200' : '#dc2626'));
        ctx.lineWidth = isEnragedPod ? 2.4 : 2.2;
        ctx.beginPath();
        ctx.ellipse(0, 0, 16, 10, 0, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();

        if (isZombie) {
            // 暗化脊刺 + 解剖台开胸切口/暴露肋骨/缝线/血污（熄灭核心，无发光）
            ctx.fillStyle = '#7c2d12';
            for (let s = -10; s <= 4; s += 5) {
                ctx.beginPath();
                ctx.moveTo(s, -2.5);
                ctx.lineTo(s + 2, -6.8);
                ctx.lineTo(s + 4, -2.5);
                ctx.closePath();
                ctx.fill();
            }

            // 胸腔暗红剖口与熄灭核心残窝
            ctx.fillStyle = '#2c080b';
            ctx.strokeStyle = '#7f1d1d';
            ctx.lineWidth = 0.85;
            ctx.beginPath(); ctx.ellipse(-1, 0, 10.5, 4.8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#450a0a';
            ctx.beginPath(); ctx.ellipse(-1, 0, 8.2, 3.2, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#7c2d12';
            ctx.beginPath(); ctx.ellipse(0.5, 0, 3.2, 1.9, 0, 0, Math.PI * 2); ctx.fill();

            // 暴露肋骨与外科交叉缝线
            ctx.strokeStyle = '#78716c';
            ctx.lineWidth = 0.85;
            ctx.beginPath();
            [-6.5, -2.5, 1.5, 5.5].forEach(rx => {
                ctx.moveTo(rx, -6.2); ctx.lineTo(rx + 0.8, -1.8);
                ctx.moveTo(rx, 6.2); ctx.lineTo(rx + 0.8, 1.8);
            });
            ctx.stroke();

            ctx.strokeStyle = '#a8a29e';
            ctx.lineWidth = 0.85;
            ctx.beginPath();
            ctx.moveTo(-10, 0); ctx.lineTo(8, 0);
            for (let sx = -8; sx <= 6; sx += 3.5) {
                ctx.moveTo(sx - 0.7, -3.2); ctx.lineTo(sx + 0.7, 3.2);
            }
            ctx.stroke();

            // 躯干侧缘暗红血污
            ctx.fillStyle = 'rgba(127, 29, 29, 0.72)';
            ctx.beginPath();
            ctx.ellipse(-6, 5.6, 4.2, 2.2, 0.3, 0, Math.PI * 2);
            ctx.fill();
        } else {
            // Dorsal obsidian spines along the center spine
            ctx.fillStyle = isEnragedPod ? '#fb923c' : '#ea580c';
            for (let s = -10; s <= 4; s += 5) {
                ctx.beginPath();
                ctx.moveTo(s, -2);
                ctx.lineTo(s + 2, -7);
                ctx.lineTo(s + 4, -2);
                ctx.closePath();
                ctx.fill();
            }

            // 熔岩流淌心核 (Glowing Lava Veins & Core)
            const coreGlow = isEnragedPod
                ? (0.78 + Math.sin(Date.now() * 0.014) * 0.22)
                : (0.6 + Math.sin(Date.now() * 0.008) * 0.35);
            ctx.fillStyle = isEnragedPod
                ? `rgba(255, 102, 0, ${coreGlow.toFixed(2)})`
                : `rgba(249, 115, 22, ${coreGlow})`;
            ctx.beginPath(); ctx.ellipse(-2, 0, isEnragedPod ? 8.8 : 8, isEnragedPod ? 5.4 : 5, 0, 0, Math.PI * 2); ctx.fill();

            if (isEnragedPod) {
                ctx.fillStyle = `rgba(254, 240, 138, ${(0.55 + 0.35 * coreGlow).toFixed(2)})`;
                ctx.beginPath(); ctx.ellipse(-1.5, 0, 4.0, 2.3, 0, 0, Math.PI * 2); ctx.fill();

                // 躯干湿亮翡翠液膜反光
                const torsoSheen = 0.25 + 0.55 * enragedWet;
                ctx.strokeStyle = `rgba(110, 231, 183, ${torsoSheen.toFixed(2)})`;
                ctx.lineWidth = 1.25;
                ctx.beginPath();
                ctx.moveTo(-9, -7.2); ctx.quadraticCurveTo(0, -8.5, 8, -6.2);
                ctx.moveTo(-9, 7.2); ctx.quadraticCurveTo(0, 8.5, 8, 6.2);
                ctx.stroke();
            }
        }

        // 4. 恶魔头颅、黑曜弯角与血红巨口 (Beast Skull & Horns)
        ctx.save();
        if (isZombie) {
            // 僵尸头部绕颈心 (10, 0) 轻微歪斜摇晃（无侧移错位）
            const headTilt = 0.08 + Math.sin(walkCycle * 1.1) * 0.05;
            ctx.translate(10, 0);
            ctx.rotate(headTilt);
            ctx.translate(-10, 0);
        }
        ctx.fillStyle = isEnragedPod ? '#220303' : '#080101';
        ctx.strokeStyle = isZombie ? '#7f1d1d' : (isEnragedPod ? '#ff2e2e' : '#ff2200');
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(10, 0, 9.5, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();

        // Demonic Curved Horns (sweeping backward from head)
        for (let side of [-1, 1]) {
            ctx.strokeStyle = isZombie ? '#7c2d12' : (isEnragedPod ? '#fb923c' : '#f97316');
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(8, side * 5);
            ctx.quadraticCurveTo(2, side * 22, -6, side * 24);
            ctx.stroke();

            ctx.fillStyle = isZombie ? '#450a0a' : (isEnragedPod ? '#ff3b1f' : '#ff2200');
            ctx.beginPath(); ctx.arc(-6, side * 24, 2, 0, Math.PI * 2); ctx.fill();
        }

        if (isZombie) {
            // 熄灭暗红双目（无发光）
            ctx.fillStyle = '#450a0a';
            ctx.fillRect(13, -4, 3.5, 2.5);
            ctx.fillRect(13, 1.5, 3.5, 2.5);
            ctx.fillStyle = '#7f1d1d';
            ctx.fillRect(14.1, -3.4, 1.3, 1.2);
            ctx.fillRect(14.1, 2.1, 1.3, 1.2);

            // 暗血口 + 骨白獠牙（无火花）
            ctx.fillStyle = '#450a0a';
            ctx.beginPath();
            ctx.moveTo(16, -3.2); ctx.lineTo(23, 0); ctx.lineTo(16, 3.2);
            ctx.closePath(); ctx.fill();
            ctx.fillStyle = '#d6d3d1';
            ctx.beginPath();
            ctx.moveTo(16.2, -2.5); ctx.lineTo(19.2, -1.3); ctx.lineTo(16.2, -0.4);
            ctx.moveTo(16.2, 0.4); ctx.lineTo(19.2, 1.3); ctx.lineTo(16.2, 2.5);
            ctx.fill();

            // 颅骨额侧外科缝合伤疤与口角血污
            ctx.strokeStyle = '#a8a29e';
            ctx.lineWidth = 0.7;
            ctx.beginPath();
            ctx.moveTo(6.2, -4.5); ctx.lineTo(11.5, -1.2);
            ctx.moveTo(7.4, -4.8); ctx.lineTo(6.6, -2.6);
            ctx.moveTo(9.4, -3.6); ctx.lineTo(8.6, -1.4);
            ctx.stroke();
        } else {
            // Glowing Fiery Eyes (extra intense luminous core for enraged pod)
            ctx.fillStyle = isEnragedPod ? '#ff2200' : '#ff0000';
            ctx.shadowColor = '#ff0000'; ctx.shadowBlur = isEnragedPod ? 15 : 12;
            ctx.fillRect(13, -4, isEnragedPod ? 3.8 : 3.5, isEnragedPod ? 2.7 : 2.5);
            ctx.fillRect(13, 1.3, isEnragedPod ? 3.8 : 3.5, isEnragedPod ? 2.7 : 2.5);
            if (isEnragedPod) {
                ctx.fillStyle = '#fef08a';
                ctx.fillRect(14.2, -3.2, 1.5, 1.3);
                ctx.fillRect(14.2, 2.0, 1.5, 1.3);
            }

            // Open Fiery Maw / Mouth
            ctx.fillStyle = isEnragedPod ? '#ff4500' : '#ff3300';
            ctx.beginPath();
            ctx.moveTo(16, isEnragedPod ? -3.6 : -3); ctx.lineTo(isEnragedPod ? 24.2 : 23, 0); ctx.lineTo(16, isEnragedPod ? 3.6 : 3);
            ctx.closePath(); ctx.fill();

            if (isEnragedPod) {
                // 暴怒恶魔亮白獠牙与翡翠颅顶湿光
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.moveTo(16.3, -2.8); ctx.lineTo(19.6, -1.4); ctx.lineTo(16.3, -0.4);
                ctx.moveTo(16.3, 0.4); ctx.lineTo(19.6, 1.4); ctx.lineTo(16.3, 2.8);
                ctx.fill();
            }

            if (alert) {
                ctx.fillStyle = '#fef08a';
                ctx.beginPath();
                ctx.arc(24 + Math.random() * 4, (Math.random() - 0.5) * 4, 2, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        ctx.restore();

        ctx.shadowBlur = 0;
        ctx.restore();
        return;
    }
    
    // 决定色彩与动态战术主题配色组 (Dynamic Tactical Color Palettes based on Faction)
    let mainColor = '#FF3344';
    
    // 我们将所有角色的基础衣着、防弹衣和重型装备调整为专业的、无绿色/红色偏差的深灰色/暗碳色，
    // 并适当调浅（从接近纯黑到极具质感的碳灰、钢灰），以便看清其细节。
    let baseTacticalColor = '#2F3336'; // 战术衣物基底：深碳灰色 (Dark Charcoal Gray)
    let vestColor = '#3A4146';          // 战术防弹衣：碳灰色 (Carbon Gray)
    let plateColor = '#464E54';         // 防弹重型插板：深钢灰色 (Steel Gray)
    let gearColor = '#535B62';          // 头盔、背背包、弹匣包、耳机等挂载装备：中深灰色 (Slate Gray)
    let gearColor2 = '#202326';         // 枪支机匣、枪托、战术靴底、墨镜镜框：哑光石墨灰 (Matte Graphite Gray)
    
    const isLvl0Player = isPlayer && (getCurrentLevelId() === 'level0_test');
    const isL78Player = isPlayer && (getCurrentLevelId() === 'level7_lab' || getCurrentLevelId() === 'level7_test');
    // L7 专属角色模型分支点 (2026-11-05)：player.modelVariant === 'special' 时画特殊模型
    // 现在两个分支画一样的模型（占位），等特殊模型设计好后只改 'special' 分支里的颜色/形状，
    // 不要改 isPlayer 判断本身，也不要在其他地方加模型分支。
    const isL7SpecialModel = isPlayer && (getCurrentLevelId() === 'level7_lab') && (typeof player !== 'undefined' && player.modelVariant === 'special');
    // L7/L8 防毒面具状态分支点 (2026-11-09，Record 017 扩展到 L7；L8 支持敌人与白色面具配色)
    const isGasMaskModel = isPlayer
        ? ((getCurrentLevelId() === 'level7_lab' || getCurrentLevelId() === 'level7_test') && (typeof player !== 'undefined' && player.modelVariant === 'gasmask'))
        : Boolean(hasGasMask);
    const isWhiteMask = !isPlayer && (maskStyle === 'white' || isWhiteEnemy);

    if (isPlayer) {
        mainColor = isLvl0Player ? '#FF3344' : (isL78Player ? '#10b981' : (isL7SpecialModel ? '#00FF66' : '#00FF66')); // L7/L8 玩家主色翡翠绿
        if (isL78Player) {
            // L7/L8 玩家身体/头盔 tint 成深翡翠绿（保持战术灰调，只偏色）
            baseTacticalColor = '#0c2b21';
            vestColor = '#0f3d2c';
            plateColor = '#11503a';
            gearColor = '#14663f';
            gearColor2 = '#081f17';
        }
    } else if (isInBlind) {
        mainColor = isL78Level ? '#38bdf8' : '#FFFF00';
    } else if (isJammer) {
        mainColor = alert ? '#F43F5E' : '#C084FC';
        baseTacticalColor = '#1c102b';
        vestColor = '#2d1445';
        plateColor = '#3b1859';
        gearColor = '#581c87';
        gearColor2 = '#130924';
    } else if (isObserver) {
        mainColor = alert ? '#FF3344' : '#00CCFF';
    } else if (hitFlash) {
        mainColor = '#FFFFFF';
    }

    // L7/L8 默认敌人（及 L8 左房间白色特种兵变体）：底色/背心/插板/装备配色（细节结构不动）
    if (isL78Level && !isPlayer && !isDemon && !isJammer && !isObserver && !isSuited) {
        if (isWhiteEnemy) {
            baseTacticalColor = '#e2e2e6';
            vestColor = '#2a2a2e';
            plateColor = '#1c1e22';
            gearColor = '#dcdce2';
            gearColor2 = '#17181c';
            mainColor = '#FF3344';
        } else {
            baseTacticalColor = '#0d0d10';
            vestColor = '#1c1e22';
            plateColor = '#232529';
            gearColor = '#232529';
            gearColor2 = '#17181c';
            mainColor = '#10b981'; // L7/L8 主题色（翡翠绿）
        }
    }

    // L7/L8 主角：照西装特工配色改近黑系，绿色强调色保留（2026-11-09）
    // mainColor 不动（L7/L8 玩家主色已是翡翠绿 #10b981）：反光条/描边/镜片仍绿，与敌人红加以区分
    if (isL78Level && isPlayer) {
        baseTacticalColor = '#0d0d10';
        vestColor = '#1c1e22';
        plateColor = '#232529';
        gearColor = '#232529';
        gearColor2 = '#17181c';
    }

    // ------------------- 1.5 L7/L8 新敌人模型（Record 014 新画法，仅 L7/L8 默认敌人） -------------------
    // 2026-11-09：L7/L8 每波全部刷新默认敌人（新模型 + 敌方护盾，无盲区技能）；主角、其他关卡、恶魔/干扰者/观察者保持原样。
    const isNewModelEnemy = !isPlayer && isL78Level && !isDemon && !isJammer && !isObserver;
    let bodyGrad = null;
    let helmetGrad = null;
    if (isNewModelEnemy) {
        bodyGrad = ctx.createRadialGradient(0, 0, 2, -1, 0, 14);
        bodyGrad.addColorStop(0, lightenColor(baseTacticalColor, 40));
        bodyGrad.addColorStop(1, baseTacticalColor);
        helmetGrad = ctx.createRadialGradient(-0.5, 0, 1, -0.5, 0, 9);
        helmetGrad.addColorStop(0, lightenColor(gearColor, 35));
        helmetGrad.addColorStop(1, gearColor);
    }

    // ------------------- 2. 四肢：精细军用战术靴 & 步态动画 -------------------
    if (!isSuited) {
    const legOffset = Math.sin(walkCycle) * 5.5;
    
    // 战术靴底部边缘（双层橡胶鞋底质感 - 调浅细节）
    ctx.fillStyle = gearColor2;
    ctx.beginPath(); ctx.roundRect(-9, -11.5 + legOffset, 8, 6, 2.5); ctx.fill();
    ctx.beginPath(); ctx.roundRect(-9, 5.5 - legOffset, 8, 6, 2.5); ctx.fill();
    
    // 战术靴绑带与正面皮革 (白色变体靴子一律保持深色)
    ctx.fillStyle = isWhiteEnemy ? '#232529' : gearColor;
    ctx.beginPath(); ctx.roundRect(-8, -10.5 + legOffset, 6.5, 4, 1.5); ctx.fill();
    ctx.beginPath(); ctx.roundRect(-8, 6.5 - legOffset, 6.5, 4, 1.5); ctx.fill();

    }

    // ------------------- 3. 躯干：重型战术防弹衣 & MOLLE挂载系统 -------------------
    if (!isSuited) {
    // 3.1 战术防弹护甲基底 (Plate Carrier Base)
    // Record 014 新画法（仅 L8 普通敌人）：身体渐变 + 光晕描边
    if (isNewModelEnemy && bodyGrad) {
        ctx.fillStyle = bodyGrad;
        ctx.shadowColor = mainColor;
        ctx.shadowBlur = 0; // 优化：L8 默认敌人躯干去光晕（渐变填充不变）
    } else {
        ctx.fillStyle = baseTacticalColor;
    }
    ctx.strokeStyle = mainColor;
    ctx.lineWidth = isInBlind ? 2.8 : 1.8;
    ctx.beginPath();
    ctx.roundRect(-10, -10, 18, 20, 4.5);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0; // 光晕只作用于躯干基底，后续不再发光
    // Record 014：胸前战术背心横纹（两条亮色横线，区别于 MOLLE 织带）
    if (isNewModelEnemy) {
        ctx.strokeStyle = isWhiteEnemy ? '#9a9aa2' : '#f2f2f2'; // L8 默认敌人照西装配色：横纹改白（呼应白衬衫）
        ctx.globalAlpha = alpha * 0.85;
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(-6, -3); ctx.lineTo(4, -3); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-6, 2); ctx.lineTo(4, 2); ctx.stroke();
        ctx.globalAlpha = alpha;
    }
    if (isWhiteEnemy) {
        // 白色特种兵躯干迷彩浅灰/中灰碎斑块（5 处小不规则斑块，在护甲插板外缘仍清晰可辨）
        const torsoPatches = [
            { color: '#d0d0d6', pts: [[-8, -8], [-4, -9], [-3, -5], [-7, -5]] },
            { color: '#a9a9b2', pts: [[2, -9], [6, -7], [5, -4], [1, -6]] },
            { color: '#d0d0d6', pts: [[-7, 5], [-3, 4], [-2, 8], [-6, 9]] },
            { color: '#a9a9b2', pts: [[1, 5], [6, 5], [7, 8], [2, 8]] },
            { color: '#d0d0d6', pts: [[-9, -2], [-6, -3], [-5, 2], [-8, 3]] }
        ];
        for (const patch of torsoPatches) {
            ctx.fillStyle = patch.color;
            ctx.beginPath();
            ctx.moveTo(patch.pts[0][0], patch.pts[0][1]);
            for (let k = 1; k < patch.pts.length; k++) ctx.lineTo(patch.pts[k][0], patch.pts[k][1]);
            ctx.closePath();
            ctx.fill();
        }
    }

    // 3.2 背部战术电台、背包装备包与天线 (Tactical Radio Back Unit & Antenna - 调浅细节)
    ctx.fillStyle = gearColor;
    ctx.fillRect(-13, -5, 4, 10);
    ctx.strokeStyle = gearColor2;
    ctx.lineWidth = 1;
    ctx.strokeRect(-13, -5, 4, 10);
    
    // 战术防折电台鞭状天线 (Flexible Whip Antenna)
    ctx.strokeStyle = gearColor2;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-11, -3);
    ctx.quadraticCurveTo(-18, -4, -14, -12); // 微弯的天线形态
    ctx.stroke();

    // 3.3 胸前战术重插板 (Ballistic Insert Plates - 调浅细节)
    ctx.fillStyle = plateColor;
    ctx.beginPath(); ctx.roundRect(-7, -7.5, 12, 15, 2.5); ctx.fill();

    // 3.4 战术防弹衣 MOLLE 织带 (MOLLE Webbing Straps)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.lineWidth = 1;
    for (let i = -5; i <= 5; i += 3.5) {
        ctx.beginPath();
        ctx.moveTo(-6, i);
        ctx.lineTo(4, i);
        ctx.stroke();
    }

    // 3.5 战术弹匣快拔套与投掷物挂包 (Magazine Pouches & Grenades - 调浅细节)
    ctx.fillStyle = gearColor;
    // 前方挂载两个弹匣包
    ctx.fillRect(-1.5, -8.5, 4, 2);
    ctx.fillRect(3.5, -8.5, 4, 2);
    // 后方挂载两个杂物包
    ctx.fillRect(-1.5, 6.5, 4, 2);
    ctx.fillRect(3.5, 6.5, 4, 2);

    // 3.6 战术肩章
    ctx.fillStyle = mainColor;
    ctx.fillRect(-4, -9.2, 4, 1.5);
    ctx.fillRect(-4, 7.7, 4, 1.5);

    }

    // ------------------- 4. 技能与状态光环 -------------------
    if (!isSuited) {
    if (isInBlind && hp > 0) {
        ctx.strokeStyle = isL78Level ? '#38bdf8' : '#FFFF00'; ctx.lineWidth = 2; ctx.shadowColor = isL78Level ? '#38bdf8' : '#FFFF00'; ctx.shadowBlur = 0; // 优化：敌人盲区光环去光晕（圆环描边不变）
        ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.stroke();
        ctx.shadowBlur = 0;
    }

    if (isObserver && enemyShield > 0) {
        ctx.strokeStyle = '#00CCFF'; ctx.lineWidth = 2; ctx.shadowColor = '#00CCFF'; ctx.shadowBlur = 0; // 优化：观察者护盾环去光晕（圆环描边不变）
        ctx.beginPath(); ctx.arc(0, 0, 21, 0, Math.PI * 2); ctx.stroke();
        ctx.shadowBlur = 0;
    }

    if (enemyShield > 0 && (isJammer || (isL78Level && isNewModelEnemy))) {
        // 半弧形的高能前向护盾 (Front Semi-Arc Energy Shield)
        ctx.save();
        ctx.strokeStyle = isWhiteEnemy ? '#FF3344' : (isL78Level ? '#10b981' : '#C084FC'); // 白色特种兵警戒红 / L7-L8 默认翡翠绿
        ctx.shadowColor = isWhiteEnemy ? '#FF3344' : (isL78Level ? '#10b981' : '#A855F7');
        ctx.shadowBlur = 0; // 优化：敌人护盾弧去光晕（弧线本身不变）
        ctx.lineWidth = 3.2;
        // 半弧：智能体正前方 (-Math.PI * 0.48 到 +Math.PI * 0.48)
        ctx.beginPath();
        ctx.arc(0, 0, 23, -Math.PI * 0.48, Math.PI * 0.48);
        ctx.stroke();

        // 内部微电弧
        ctx.strokeStyle = isWhiteEnemy ? '#fca5a5' : (isL78Level ? '#A7F3D0' : '#F3E8FF'); // 内弧：浅红 / 浅绿
        ctx.lineWidth = 1.2;
        ctx.shadowBlur = 0; // 优化：敌人护盾内弧去光晕（弧线本身不变）
        ctx.beginPath();
        ctx.arc(0, 0, 20.5, -Math.PI * 0.42, Math.PI * 0.42);
        ctx.stroke();

        // 两端能量发生器节点 (Arc Emitter Nodes)
        const tipAngles = [-Math.PI * 0.48, Math.PI * 0.48];
        tipAngles.forEach(tipAng => {
            const tx = Math.cos(tipAng) * 23;
            const ty = Math.sin(tipAng) * 23;
            ctx.fillStyle = isWhiteEnemy ? '#f87171' : (isL78Level ? '#34D399' : '#E879F9'); // 发生器节点：亮红 / 亮绿
            ctx.beginPath();
            ctx.arc(tx, ty, 2.5, 0, Math.PI * 2);
            ctx.fill();
        });
        ctx.restore();
    }

    if (isPlayer && player.shield > 0) {
        const shieldColor = isLvl0Player ? '#FF3344' : '#00CCFF';
        ctx.strokeStyle = shieldColor;
        ctx.shadowColor = shieldColor;
        ctx.shadowBlur = 10;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 20, 0, Math.PI * 2);
        ctx.stroke();
        ctx.shadowBlur = 0;
    }

    }

    // ------------------- 5. 枪械渲染 (Gun Rendering) -------------------
    if (!isSuited) {
    ctx.save();
    ctx.translate(4, 3); // 枪械基底偏移

    if (isLvl0Player) {
        // --- Level 0 专有：粗野原始的重型三管猎枪 (Primitive Heavy Triple-Barrel Shotgun) ---
        // 5.1 粗糙锻造铸铁枪机与结实机匣 (Crude Cast-Iron Receiver)
        ctx.fillStyle = '#22252a';
        ctx.fillRect(-4, -4, 9, 8);
        ctx.strokeStyle = '#0e1012';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(-4, -4, 9, 8);

        // 粗糙铆钉与铁焊痕
        ctx.fillStyle = '#78808a';
        ctx.fillRect(-2.5, -2.8, 1.2, 1.2);
        ctx.fillRect(1, -2.8, 1.2, 1.2);
        ctx.fillRect(-2.5, 1.6, 1.2, 1.2);
        ctx.fillRect(1, 1.6, 1.2, 1.2);

        // 3个独立暴露的重型击锤 (3 Mechanical External Hammers)
        ctx.fillStyle = '#3a3e44';
        ctx.fillRect(-5.5, -3.2, 2, 1.8);
        ctx.fillRect(-5.5, -0.8, 2, 1.8);
        ctx.fillRect(-5.5, 1.6, 2, 1.8);

        // 5.2 粗野锯短实木手柄与枪托 (Sawn-Off Solid Wood Stock)
        ctx.fillStyle = '#542813';
        ctx.beginPath();
        ctx.moveTo(-4, -2);
        ctx.lineTo(-11, -3.2);
        ctx.lineTo(-12, 5);
        ctx.lineTo(-7, 5.5);
        ctx.lineTo(-4, 3);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#2d1408';
        ctx.lineWidth = 1;
        ctx.stroke();

        // 5.3 粗野原木前护木 (Wood Forend)
        ctx.fillStyle = '#663218';
        ctx.fillRect(2.5, -3.8, 8.5, 7.6);
        ctx.strokeStyle = '#2d1408';
        ctx.lineWidth = 0.8;
        ctx.strokeRect(2.5, -3.8, 8.5, 7.6);

        // 加固铁环箍 (Steel Retention Bands)
        ctx.fillStyle = '#2e3238';
        ctx.fillRect(4.5, -4.2, 1.5, 8.4);
        ctx.fillRect(8.5, -4.2, 1.5, 8.4);

        // 5.4 3根排列极其清晰凸显的重型铸铁枪管 (3 Distinct Parallel Heavy Steel Barrels)
        // 枪管1 (Top Barrel: y = -4.2 ~ -1.8)
        // 枪管2 (Center Barrel: y = -1.2 ~ +1.2)
        // 枪管3 (Bottom Barrel: y = +1.8 ~ +4.2)
        const barrels = [
            { y: -4.2, h: 2.4, len: 19.5, muzzleX: 24.5 },
            { y: -1.2, h: 2.4, len: 21.0, muzzleX: 26.0 },
            { y: 1.8, h: 2.4, len: 19.5, muzzleX: 24.5 }
        ];

        // 枪管深暗黑隐深沟 separator
        ctx.fillStyle = '#050608';
        ctx.fillRect(5, -1.8, 19.5, 0.6);
        ctx.fillRect(5, 1.2, 19.5, 0.6);

        barrels.forEach(b => {
            // 枪管钢材主体 (Dark Cast Steel)
            ctx.fillStyle = '#1c2026';
            ctx.fillRect(5, b.y, b.len, b.h);

            // 枪管圆柱曲面立体银灰高亮 (Metallic Cylinder Ridge Highlight)
            ctx.fillStyle = '#8a94a0';
            ctx.fillRect(5, b.y + 0.4, b.len - 1, 0.7);

            // 枪管外轮廓线
            ctx.strokeStyle = '#080a0c';
            ctx.lineWidth = 0.6;
            ctx.strokeRect(5, b.y, b.len, b.h);

            // 枪口黑洞开孔 (Muzzle Hole)
            ctx.fillStyle = '#050506';
            ctx.beginPath();
            ctx.arc(b.muzzleX, b.y + b.h / 2, 1.1, 0, Math.PI * 2);
            ctx.fill();

            // 枪口炽热发光内圈 (Hot Glowing Orifice)
            ctx.fillStyle = '#ff3300';
            ctx.beginPath();
            ctx.arc(b.muzzleX, b.y + b.h / 2, 0.55, 0, Math.PI * 2);
            ctx.fill();
        });

    } else {
        const gunDark1 = isWhiteEnemy ? '#17181c' : gearColor2;
        const gunDark2 = isWhiteEnemy ? '#232529' : gearColor;
        // 5.1 战术伸缩枪托 (Collapsible Stock - 调浅细节；白色变体保持深色)
        ctx.fillStyle = gunDark1;
        ctx.fillRect(-4, -1.5, 4, 3);
        // 枪托托腮板细节
        ctx.fillStyle = gunDark2;
        ctx.fillRect(-3, -2, 2.5, 1);

        // 5.2 精密枪身与机匣 (Upper Receiver & Handguard)
        ctx.fillStyle = gunDark1;
        ctx.fillRect(0, -2, 17, 4);

        // 5.3 弯曲战术弹匣 (Tactical Curved Magazine)
        ctx.fillStyle = gunDark2;
        ctx.beginPath();
        ctx.moveTo(7, 1);
        ctx.quadraticCurveTo(8, 5, 10, 8);
        ctx.lineTo(8, 8.5);
        ctx.quadraticCurveTo(6, 5, 5, 1);
        ctx.closePath();
        ctx.fill();

        // 5.4 顶部全息/红点战术瞄具 (长方形填 #17181c 近黑，红点填 #FF3344)
        ctx.fillStyle = isWhiteEnemy ? '#17181c' : gearColor2;
        ctx.fillRect(2, -3.2, 7, 1.5);
        ctx.fillStyle = (isWhiteEnemy || (isNewModelEnemy && !isSuited)) ? '#FF3344' : mainColor;
        ctx.fillRect(4.5, -3.6, 2, 1);

        // 5.5 侧挂激光瞄准器 (PEQ-15 Laser Designator)
        ctx.fillStyle = gunDark2;
        ctx.fillRect(6, 1.8, 4.5, 1.5);

        // 5.6 战术快拆消音器 (QD Suppressor)
        ctx.fillStyle = gunDark1;
        ctx.fillRect(17, -2.5, 6, 5);

        // 5.7 枪口极微弱消焰指示
        ctx.fillStyle = (isWhiteEnemy || (isNewModelEnemy && !isSuited)) ? '#FF3344' : mainColor;
        ctx.fillRect(22.5, -0.8, 1.5, 1.6);
    }

    ctx.restore();

    }

    // ------------------- 6. 战术双手 & 护甲手套 (白色变体圆形持枪手套保持 #17181c + #FF3344 描边，不填白) -------------------
    if (!isSuited) {
    ctx.fillStyle = isWhiteEnemy ? '#17181c' : gearColor;
    ctx.strokeStyle = isWhiteEnemy ? '#FF3344' : mainColor;
    ctx.lineWidth = 1;

    if (isLvl0Player) {
        // 左手 (抓握三管猎枪粗木护木)
        ctx.beginPath(); ctx.arc(10, -1, 2.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        // 右手 (握持锯短木柄与扳机)
        ctx.beginPath(); ctx.arc(4, 3, 2.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else {
        // 左手 (抓握前部导轨护木)
        ctx.beginPath(); ctx.arc(14, -2, 2.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        // 右手 (握持后握把与扳机)
        ctx.beginPath(); ctx.arc(5, 5, 2.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }

    // 开火枪口焰
    const showFlash = isPlayer ? (player.flashTimer > 0) : (flashTimer > 0);
    if (showFlash) {
        if (isLvl0Player) {
            ctx.fillStyle = '#FF3300'; ctx.shadowColor = '#FF2200'; ctx.shadowBlur = 16;
            ctx.beginPath(); ctx.arc(28, 1, 9, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#FEF08A';
            ctx.beginPath(); ctx.arc(28, 1, 4, 0, Math.PI * 2); ctx.fill();
            ctx.shadowBlur = 0;
        } else {
            ctx.fillStyle = '#FF9900'; ctx.shadowColor = '#FF6600'; ctx.shadowBlur = isPlayer ? 12 : 0; // 优化：枪口焰光晕只留给玩家（敌人只留焰形）
            ctx.beginPath(); ctx.arc(28, 3, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
        }
    }

    }

    // ------------------- 7. 战术头盔、拾音降噪耳机 & GPNVG-18 四目夜视仪 -------------------
    if (!isSuited) {
    // 7.1 特种兵降噪降温拾音耳机 (Peltor Tactical Earmuffs - 调浅细节)
    // 头部两侧的椭圆耳机结构
    ctx.fillStyle = gearColor;
    ctx.strokeStyle = mainColor;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(-1.5, -9.5, 3.5, 2.5, 1); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(-1.5, 7.0, 3.5, 2.5, 1); ctx.fill(); ctx.stroke();

    // 7.2 模块化 FAST 战术头盔 (FAST Base Jump Helmet - 调浅细节)
    // Record 014 新画法（仅 L8 普通敌人）：头盔渐变
    ctx.fillStyle = (isNewModelEnemy && helmetGrad) ? helmetGrad : gearColor;
    ctx.beginPath(); ctx.arc(-0.5, 0, 8.8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = mainColor; ctx.lineWidth = 1.6; ctx.stroke();
    if (isWhiteEnemy) {
        // 白色特种兵头盔迷彩碎斑块（3 处小不规则斑块）
        const helmetPatches = [
            { color: '#d0d0d6', pts: [[-4, -5], [1, -6], [2, -2], [-3, -1]] },
            { color: '#a9a9b2', pts: [[1, 1], [5, 0], [4, 5], [0, 4]] },
            { color: '#d0d0d6', pts: [[-5, 2], [-1, 3], [-2, 6], [-6, 5]] }
        ];
        for (const patch of helmetPatches) {
            ctx.fillStyle = patch.color;
            ctx.beginPath();
            ctx.moveTo(patch.pts[0][0], patch.pts[0][1]);
            for (let k = 1; k < patch.pts.length; k++) ctx.lineTo(patch.pts[k][0], patch.pts[k][1]);
            ctx.closePath();
            ctx.fill();
        }
    }
    // Record 014 改版（2026-11-09）：头盔反光条改成横着的窄长方形，位于头盔中后部；L7/L8 主角同款反光条为绿色（mainColor #10b981），与敌人红区分
    // 原版是沿朝向轴贯穿全头的细带；现改为横向窄条（侧向 9px），贴在头盔中后部（x -6.1~-3.9）
    if (isNewModelEnemy || (isPlayer && isL78Level)) {
        ctx.fillStyle = (isNewModelEnemy && !isSuited) ? '#FF3344' : mainColor; // L7/L8 默认敌人反光条保持红色；主角反光条为绿（mainColor #10b981）
        ctx.globalAlpha = alpha * 0.9;
        ctx.fillRect(-6.1, -4.5, 2.2, 9);
        ctx.globalAlpha = alpha;
    }

    // 头盔两侧战术导轨 (ARC Helmet Rails - 调浅细节)
    ctx.fillStyle = gearColor2;
    ctx.fillRect(-3, -8.2, 4.5, 1.2);
    ctx.fillRect(-3, 7.0, 4.5, 1.2);

    // 7.3 防弹护目镜/墨镜 (Oakley Tactical Goggles - 调浅细节；防毒面具状态不画，面具代替)
    if (!isGasMaskModel) {
        ctx.fillStyle = gearColor2;
        ctx.fillRect(3.2, -5.2, 2.2, 10.4);
    }

    if (!isGasMaskModel) {
        // 7.4 标志性的 GPNVG-18 四目全景夜视仪 (Panoramic Quad-Eye Night Vision Goggles)
        // 连接额头墨镜的固定墨镜架 (调浅细节)
        ctx.fillStyle = gearColor;
        ctx.fillRect(4.5, -1.5, 1.8, 3);

        // 扇形展开的四组镜筒结构 (调浅细节)
        ctx.fillStyle = gearColor;
        // 1号、2号镜筒 (左侧外展与内直)
        ctx.fillRect(5.5, -5.0, 4, 2.2);
        ctx.fillRect(5.8, -2.4, 4, 2.2);
        // 3号、4号镜筒 (右侧内直与外展)
        ctx.fillRect(5.8, 0.2, 4, 2.2);
        ctx.fillRect(5.5, 2.8, 4, 2.2);

        // 7.5 四个镀膜镜头发光镜片 (4 GPNVG Glowing Lenses)
        // 经典的 Tier-1 幽灵绿/天蓝荧光镜片，增强画面特种作战科技感
        // L7/L8 默认敌人照西装特工配色：镜片改经典绿（西装特工同款）
        const lensColor = (isL78Level && isNewModelEnemy) ? '#22ff88' : mainColor;
        ctx.fillStyle = lensColor;
        ctx.shadowColor = lensColor;
        ctx.shadowBlur = isPlayer ? 6 : 0; // 优化：夜视仪镜片光晕只留给玩家（敌人只留镜片）
        ctx.beginPath();
        ctx.arc(9.7, -3.9, 1.2, 0, Math.PI * 2); // 1
        ctx.arc(10.0, -1.3, 1.2, 0, Math.PI * 2); // 2
        ctx.arc(10.0, 1.3, 1.2, 0, Math.PI * 2);  // 3
        ctx.arc(9.7, 3.9, 1.2, 0, Math.PI * 2);  // 4
        ctx.fill();
        ctx.shadowBlur = 0; // 恢复 shadowBlur
    } else {
        // 防毒面具（Record 017，玩家近黑+绿边 / L8 左房间白色面具+红边）
        drawRecord017GasMask(isWhiteMask);
    }

    }

    // ------------------- 西装特工（Record 015，仅 isSuited 敌人） -------------------
    // 2026-11-09：黑白西装 + 防弹衣 + 携行具 + 夜视仪 + 枪；无其他装备、无状态光环。
    // L8 现有默认敌人不受影响（本分支只在 isSuited 时走，2-7 节对西装特工整体跳过）。
    if (isSuited) {
        const isWhiteOvercoat = isWhiteEnemy;
        const legOffset = Math.sin(walkCycle) * 5.5;

        // 黑皮鞋（代替战术靴，保留步态摆动；白色大衣款鞋尖/后跟明确露在 x=-17 下摆外）
        const shoeX = isWhiteOvercoat ? -20 : -9;
        const shoeYTop = isWhiteOvercoat ? (-9.5 + legOffset * 0.4) : (-11.5 + legOffset);
        const shoeYBot = isWhiteOvercoat ? (3.5 - legOffset * 0.4) : (5.5 - legOffset);
        ctx.fillStyle = '#050505';
        ctx.beginPath(); ctx.roundRect(shoeX, shoeYTop, 8, 6, 2.5); ctx.fill();
        ctx.beginPath(); ctx.roundRect(shoeX, shoeYBot, 8, 6, 2.5); ctx.fill();
        // 鞋面微光
        ctx.fillStyle = '#1c1c1f';
        ctx.fillRect(shoeX + 1, shoeYTop + 1, 6, 1.2);
        ctx.fillRect(shoeX + 1, shoeYBot + 1, 6, 1.2);

        if (isWhiteOvercoat) {
            // 白色大衣特工：明显前窄后宽倒梯形多边形（前缘 (8,-8.5)/(8,8.5) 宽17 → 下摆 (-17,14.5)/(-17,-14.5) 宽29）
            // 衣摆摆动：下摆整体沿 y 向以 ±2px 随 walkCycle 左右摆动，站立时 walkCycle 不推进自然停住
            const hemSway = Math.sin(walkCycle) * 2;
            const hemYTop = -14.5 + hemSway;
            const hemYBot = 14.5 + hemSway;
            const hemMidY = (hemYTop + hemYBot) * 0.5;

            ctx.fillStyle = '#e2e2e6';
            ctx.strokeStyle = '#9a9aa2';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(8, -8.5);
            ctx.lineTo(8, 8.5);
            ctx.lineTo(-17, hemYBot);
            ctx.lineTo(-17, hemYTop);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // 下摆边沿细线 (x=-17, y=hemYTop..hemYBot) + 后背中缝开衩 ((-17,hemMidY) 到 (-10,hemMidY)) + 领口薄领边 (x=-8 短横线)
            ctx.strokeStyle = '#9a9aa2';
            ctx.lineWidth = 1.2;
            ctx.beginPath(); ctx.moveTo(-17, hemYTop); ctx.lineTo(-17, hemYBot); ctx.stroke();
            ctx.lineWidth = 1.3;
            ctx.beginPath(); ctx.moveTo(-17, hemMidY); ctx.lineTo(-10, hemMidY); ctx.stroke();
            ctx.lineWidth = 1.2;
            ctx.beginPath(); ctx.moveTo(-8, -5.5); ctx.lineTo(-8, 5.5); ctx.stroke();
        } else {
            // 西装外套（黑）
            ctx.fillStyle = '#0d0d10';
            ctx.strokeStyle = '#000000';
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.roundRect(-10, -10, 18, 20, 4.5); ctx.fill(); ctx.stroke();
        }

        // 白衬衫（胸前）
        ctx.fillStyle = isWhiteOvercoat ? '#ffffff' : '#f2f2f2';
        ctx.fillRect(-2, -3.5, 10, 7);
        // 细黑领带
        ctx.fillStyle = '#0a0a0a';
        ctx.fillRect(0, -1.2, 7, 2.4);

        // 防弹衣：左右两片插板（敞开式，中间露出衬衫 + 领带）
        ctx.fillStyle = isWhiteOvercoat ? '#dcdce2' : '#1c1e22';
        ctx.strokeStyle = isWhiteOvercoat ? '#9a9aa2' : '#33363b';
        ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.roundRect(-7, -8.5, 12, 6, 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.roundRect(-7, 2.5, 12, 6, 2); ctx.fill(); ctx.stroke();

        // 携行具：胸前两条织带 + 两个小弹匣包
        ctx.strokeStyle = isWhiteOvercoat ? '#0a0a0a' : '#000000';
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(-3, -8.5); ctx.lineTo(-3, 8.5); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(1, -8.5); ctx.lineTo(1, 8.5); ctx.stroke();
        ctx.fillStyle = isWhiteOvercoat ? '#c9c9cf' : '#16181c';
        ctx.fillRect(3, -7, 3, 3);
        ctx.fillRect(3, 4, 3, 3);
        if (isWhiteOvercoat) {
            ctx.strokeStyle = '#9a9aa2';
            ctx.lineWidth = 0.6;
            ctx.strokeRect(3, -7, 3, 3);
            ctx.strokeRect(3, 4, 3, 3);
        }

        // 枪械（标准步枪画法，深色版）
        ctx.save();
        ctx.translate(4, 3);
        // 5.1 战术伸缩枪托
        ctx.fillStyle = '#17181c';
        ctx.fillRect(-4, -1.5, 4, 3);
        ctx.fillStyle = '#232529';
        ctx.fillRect(-3, -2, 2.5, 1);
        // 5.2 精密枪身与机匣
        ctx.fillStyle = '#17181c';
        ctx.fillRect(0, -2, 17, 4);
        // 5.3 弯曲战术弹匣
        ctx.fillStyle = '#232529';
        ctx.beginPath();
        ctx.moveTo(7, 1);
        ctx.quadraticCurveTo(8, 5, 10, 8);
        ctx.lineTo(8, 8.5);
        ctx.quadraticCurveTo(6, 5, 5, 1);
        ctx.closePath();
        ctx.fill();
        // 5.4 顶部全息/红点战术瞄具（#17181c 近黑 + #FF3344 红点）
        ctx.fillStyle = '#17181c';
        ctx.fillRect(2, -3.2, 7, 1.5);
        ctx.fillStyle = isWhiteOvercoat ? '#FF3344' : mainColor;
        ctx.fillRect(4.5, -3.6, 2, 1);
        // 5.5 侧挂激光瞄准器
        ctx.fillStyle = '#232529';
        ctx.fillRect(6, 1.8, 4.5, 1.5);
        // 5.6 战术快拆消音器
        ctx.fillStyle = '#17181c';
        ctx.fillRect(17, -2.5, 6, 5);
        // 5.7 枪口极微弱消焰指示
        ctx.fillStyle = isWhiteOvercoat ? '#FF3344' : mainColor;
        ctx.fillRect(22.5, -0.8, 1.5, 1.6);
        ctx.restore();

        // 双手（黑手套，#17181c + 描边 #FF3344 / #222222）
        ctx.fillStyle = isWhiteOvercoat ? '#17181c' : '#0a0a0a';
        ctx.strokeStyle = isWhiteOvercoat ? '#FF3344' : '#222222';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(14, -2, 2.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(5, 5, 2.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

        // 开火枪口焰
        if (flashTimer > 0) {
            ctx.fillStyle = '#FF9900'; ctx.shadowColor = '#FF6600'; ctx.shadowBlur = 0; // 优化：西装特工枪口焰去光晕（焰形不变）
            ctx.beginPath(); ctx.arc(28, 3, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
        }

        // 简化头盔（只有盔体 + 横向反光条，与 L8 新模型同款位置）
        ctx.fillStyle = isWhiteOvercoat ? '#e8e8ec' : '#141416';
        ctx.beginPath(); ctx.arc(-0.5, 0, 8.0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#000000'; ctx.lineWidth = 1.2; ctx.stroke();
        ctx.fillStyle = isWhiteOvercoat ? '#FF3344' : mainColor;
        ctx.globalAlpha = alpha * 0.9;
        ctx.fillRect(-6.1, -4.5, 2.2, 9);
        ctx.globalAlpha = alpha;

        // 单耳耳麦（一侧耳罩 + 麦克风杆）
        ctx.fillStyle = '#232326';
        ctx.strokeStyle = '#333333';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.roundRect(-1.5, -9.5, 3.5, 2.5, 1); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#232326';
        ctx.beginPath(); ctx.moveTo(0, -8); ctx.quadraticCurveTo(3, -6, 4.5, -3.5); ctx.stroke();

        if (isGasMaskModel) {
            // 佩戴防毒面具时代替四目夜视仪（Record 017 风格）
            drawRecord017GasMask(isWhiteMask);
        } else {
            // GPNVG-18 四目夜视仪（固定架 + 4 镜筒 + 4 绿镜片）
            ctx.fillStyle = '#111113';
            ctx.fillRect(4.5, -1.5, 1.8, 3);
            ctx.fillRect(5.5, -5.0, 4, 2.2);
            ctx.fillRect(5.8, -2.4, 4, 2.2);
            ctx.fillRect(5.8, 0.2, 4, 2.2);
            ctx.fillRect(5.5, 2.8, 4, 2.2);
            ctx.fillStyle = '#22ff88';
            ctx.shadowColor = '#22ff88';
            ctx.shadowBlur = 0; // 优化：西装特工镜片去光晕（镜片不变）
            ctx.beginPath();
            ctx.arc(9.7, -3.9, 1.2, 0, Math.PI * 2);
            ctx.arc(10.0, -1.3, 1.2, 0, Math.PI * 2);
            ctx.arc(10.0, 1.3, 1.2, 0, Math.PI * 2);
            ctx.arc(9.7, 3.9, 1.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
        }
    }
    ctx.restore();

    // ------------------- 8. 文字标识 (不随视角旋转) -------------------
    if (isInBlind && hp > 0) {
        ctx.fillStyle = isL78Level ? '#38bdf8' : '#FFFF00'; ctx.font = 'bold 10px monospace';
        ctx.fillText("[IN BLIND ZONE]", x - 35, y - 46);
    } else if (!isPlayer && isJammer && hp > 0) {
        ctx.fillStyle = alert ? '#F43F5E' : '#C084FC'; ctx.font = 'bold 9px monospace';
        ctx.fillText("[JAMMER]", x - 23, y - 46);
    } else if (!isPlayer && isObserver && hp > 0) {
        ctx.fillStyle = alert ? '#FF3344' : '#00CCFF'; ctx.font = 'bold 9px monospace';
        ctx.fillText("[OBSERVER]", x - 26, y - 46);
    }

    if (!isPlayer && pendingDamage > 0 && hp > 0) {
        ctx.fillStyle = '#00FF66'; ctx.font = 'bold 10px monospace';
        ctx.fillText(`[DEBT: ${pendingDamage}]`, x - 26, y - (isInBlind ? 58 : 46));
    }
}
export { WEAPON_PHOTO_L16, WEAPON_PHOTO_L78, drawAgent, drawCamera, drawCerberus, drawDropItems, drawGasMaskHud, drawObstacle, drawReloadProgress, drawSecurityGates, drawTraps, drawWeaponIcons, getGasMaskIcon, getGasMaskIconRed, getWeaponPhotoL16, getWeaponPhotoL78 };
