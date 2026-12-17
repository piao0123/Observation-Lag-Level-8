// =========================================================================
// Level 8 东侧房间 · 龙门架本体 & 装填吊臂本体（静态停放与静态对齐，结构按未来可动部分拆件预留支点）
// 架构：与俄亥俄级 SSGN 干船坞及固定设施共用局部坐标系 (2140.1, 496.3, +0.66524 rad)，
//       2x 超采样一次下采样至 1:1 逻辑缓存，视口剔除，全链路 shadowBlur = 0，纯视觉无碰撞。
// 严格边界：
//   1) 龙门架静态停放在 s=216..308 (中心 s=262)，双腿轮组压在 d=134 & d=146 双轨上，
//      不压任何岸电接口/电缆沟/排水暗沟，不挡吊臂作业，不侵占人员通道。
//   2) 装填吊臂固定座于 (342, 148)，主臂伸向潜艇，空吊钩垂直对齐西南排 #6 空舱位 (453.5, 70.5)，
//      吊钩空载无导弹无储运筒，钢丝绳绷直。
//   3) 龙门架自带工作灯/警示灯仅绘静态灯壳，本轮不新增任何动态灯光。
// =========================================================================

import { EAST_SUB_CRANE_ALIGN } from './level7_test_submarine.js';

const OBLIQUE_K = 0.28; // 与潜艇及干船坞严格一致的 ~16° 轻微斜俯视抬升系数
const RAIL_D_NORTH = 134;
const RAIL_D_SOUTH = 146;

// 实测龙门架静态停放位置（轨距内净段落 s=206..327 之间，总长 92px，中心 s=262）
export const EAST_GANTRY_PARK_POSE = {
    centerS: 262,        // 轮组中心跨距 s=224..300，端梁/缓冲器 s=216..308
    wheelBaseHalf: 38,   // 76px 轴距
    frameHalfLen: 46,    // 92px 车身总长
    girderHalfLen: 48,   // 96px 顶梁总长 (s=214..310)
    girderZ: 26,         // 主梁离轨面高程
    trolleyRatio: 0.5,   // 小车居中停放 (s=262)
    hookDrop: 12,        // 空钩下垂距
};

export const EAST_LOADING_CRANE_POSE = {
    baseS: EAST_SUB_CRANE_ALIGN.baseS, // 342
    baseD: EAST_SUB_CRANE_ALIGN.baseD, // 148
    hookS: EAST_SUB_CRANE_ALIGN.s,     // 453.5
    hookD: EAST_SUB_CRANE_ALIGN.d,     // 70.5
    baseZ: 11,                         // 回转支承与转台高程
    tipZ: 22,                          // 臂头滑轮高程
    hookDeckZ: 2,                      // 吊钩悬停于舱口上方微高程
};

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

// 统一投影偏移（与潜艇围壳/船体及 CV-22 一致：光源位于西北，阴影投向 +s, +d）
function shadowShift(z) {
    return { ds: z * 0.45, dd: z * 0.72 };
}

// =========================================================================
// 一、龙门架本体（按未来可动部分拆件：行走底盘/门架桥体/起重小车与吊钩）
// =========================================================================

function drawGantryShadow(ctx, pose) {
    const cs = pose.centerS;
    const gShift = shadowShift(pose.girderZ);
    const leftS = cs - pose.wheelBaseHalf;
    const rightS = cs + pose.wheelBaseHalf;

    ctx.save();
    ctx.fillStyle = 'rgba(10, 7, 4, 0.36)';

    // 两侧立柱落地斜影
    [leftS, rightS].forEach((ls) => {
        ctx.beginPath();
        ctx.moveTo(ls - 3.5, RAIL_D_NORTH - 1);
        ctx.lineTo(ls + 3.5, RAIL_D_NORTH - 1);
        ctx.lineTo(ls + 3.5 + gShift.ds, RAIL_D_SOUTH + 2 + gShift.dd);
        ctx.lineTo(ls - 3.5 + gShift.ds, RAIL_D_SOUTH + 2 + gShift.dd);
        ctx.closePath();
        ctx.fill();
    });

    // 主梁及驾驶室在地面投下的整体投影（d 严格止于 ~166，绝不跨入蓝带 d=172）
    ctx.fillStyle = 'rgba(10, 7, 4, 0.30)';
    traceRoundRect(
        ctx,
        cs - pose.girderHalfLen + gShift.ds,
        RAIL_D_NORTH - 2 + gShift.dd * 0.78,
        pose.girderHalfLen * 2,
        14,
        2
    );
    ctx.fill();
    ctx.restore();
}

// 1A. 行走机构底盘（未来整机沿轨道平动 s 时整体随 centerS 移动）
function drawGantryTravelChassis(ctx, pose) {
    const cs = pose.centerS;
    const wb = pose.wheelBaseHalf; // 38
    const fl = pose.frameHalfLen;  // 46
    const leftS = cs - wb;
    const rightS = cs + wb;

    ctx.save();
    // 两侧平行于轨道的纵梁台车架（压在 d=134 与 d=146 两条钢轨正上方）
    [RAIL_D_NORTH, RAIL_D_SOUTH].forEach((rd) => {
        // 两端轮组暗铁轮体（每角双轮，直接咬合钢轨面）
        [leftS, rightS].forEach((ws) => {
            [-4.2, 4.2].forEach((off) => {
                ctx.fillStyle = '#1d2228';
                ctx.strokeStyle = '#0c0f13';
                ctx.lineWidth = 0.7;
                ctx.fillRect(ws + off - 2.3, rd - 1.9, 4.6, 3.8);
                ctx.strokeRect(ws + off - 2.3, rd - 1.9, 4.6, 3.8);
                // 轮缘高光
                ctx.fillStyle = '#64748b';
                ctx.fillRect(ws + off - 1.4, rd - 0.5, 2.8, 1.0);
            });

            // 轮箱平衡梁护罩（做旧安全黄+工业灰护板）
            ctx.fillStyle = '#7e6126';
            ctx.strokeStyle = '#18140d';
            ctx.lineWidth = 0.85;
            traceRoundRect(ctx, ws - 7.8, rd - 2.8, 15.6, 5.6, 1.0);
            ctx.fill();
            ctx.stroke();

            // 轮箱顶部受光棱线与铆钉
            ctx.fillStyle = '#a48136';
            ctx.fillRect(ws - 6.6, rd - 2.2, 13.2, 1.2);
            ctx.fillStyle = '#2c333a';
            ctx.fillRect(ws - 1.2, rd - 1.0, 2.4, 2.0);
        });
    });

    // 两端端梁（垂直横跨 d=134..146 双轨的厚重箱型下横梁）+ 扫轨板与橡胶缓冲器
    [leftS, rightS].forEach((es, idx) => {
        const isWest = idx === 0;
        const endSign = isWest ? -1 : 1;
        const bumpS = cs + endSign * fl;

        // 端梁主体箱型结构
        ctx.fillStyle = '#383f47';
        ctx.strokeStyle = '#111519';
        ctx.lineWidth = 0.9;
        ctx.fillRect(es - 3.6, RAIL_D_NORTH - 1.5, 7.2, RAIL_D_SOUTH - RAIL_D_NORTH + 3.0);
        ctx.strokeRect(es - 3.6, RAIL_D_NORTH - 1.5, 7.2, RAIL_D_SOUTH - RAIL_D_NORTH + 3.0);

        // 端梁顶面受光边与斜撑角板
        ctx.fillStyle = '#535d68';
        ctx.fillRect(es - 2.8, RAIL_D_NORTH - 0.8, 5.6, 1.4);

        // 端头外伸缓冲支臂与防撞缓冲器（位于 s=216 & s=308）
        [RAIL_D_NORTH, RAIL_D_SOUTH].forEach((rd) => {
            ctx.fillStyle = '#475059';
            ctx.strokeStyle = '#12161b';
            ctx.lineWidth = 0.7;
            const armX = isWest ? bumpS : (es + 3.6);
            const armW = isWest ? (es - 3.6 - bumpS) : (bumpS - (es + 3.6));
            ctx.fillRect(armX, rd - 1.5, armW, 3.0);
            ctx.strokeRect(armX, rd - 1.5, armW, 3.0);

            // 端部橡胶缓冲头与黄黑警戒纹
            ctx.fillStyle = '#b48228';
            ctx.fillRect(isWest ? bumpS - 1.2 : bumpS - 0.8, rd - 2.0, 2.0, 4.0);
            ctx.fillStyle = '#181a1d';
            ctx.fillRect(isWest ? bumpS - 1.2 : bumpS - 0.8, rd - 0.6, 2.0, 1.2);
        });
    });

    // 西端南侧外挂电动电缆卷筒（连接轨道供电）
    const reelS = leftS - 4.2;
    const reelD = RAIL_D_SOUTH + 3.2;
    ctx.fillStyle = '#2b3238';
    ctx.strokeStyle = '#101418';
    ctx.lineWidth = 0.8;
    traceRoundRect(ctx, reelS - 3.2, reelD - 2.4, 6.4, 4.8, 1.1);
    ctx.fill();
    ctx.stroke();
    // 卷筒上缠绕的黑缆纹
    ctx.strokeStyle = '#111519';
    ctx.lineWidth = 0.7;
    for (let sx = reelS - 1.8; sx <= reelS + 1.8; sx += 1.2) {
        ctx.beginPath();
        ctx.moveTo(sx, reelD - 1.8);
        ctx.lineTo(sx, reelD + 1.8);
        ctx.stroke();
    }
    ctx.restore();
}

// 1B. 门架立柱、斜撑、主梁、爬梯、检修平台与驾驶室（高程 z=0..26px）
function drawGantryBridgeStructure(ctx, pose) {
    const cs = pose.centerS;
    const leftS = cs - pose.wheelBaseHalf;
    const rightS = cs + pose.wheelBaseHalf;
    const gShiftD = -OBLIQUE_K * pose.girderZ; // -7.28px
    const topNorthD = RAIL_D_NORTH + gShiftD;  // ~126.7
    const topSouthD = RAIL_D_SOUTH + gShiftD;  // ~138.7
    const midBridgeD = (topNorthD + topSouthD) * 0.5;

    ctx.save();

    // (1) 门架四根斜腿与A字侧向斜撑（先画远侧东北两腿，再画近侧西南两腿）
    const drawLegPair = (railD, topD, isSouth) => {
        // 门架主体斜腿改用干船坞铁锈红配色（深灰/黄黑安全件保持不变）
        const legColor = isSouth ? '#783320' : '#5c2617';
        const legHi = isSouth ? '#9a4830' : '#763321';
        const braceColor = isSouth ? '#3a424b' : '#2a3138';

        [leftS, rightS].forEach((ls, li) => {
            const inwardSign = li === 0 ? 1 : -1;
            const topFootS = ls + inwardSign * 3.5;

            // 主立柱箱型斜腿
            ctx.fillStyle = legColor;
            ctx.strokeStyle = '#15120c';
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            ctx.moveTo(ls - 3.0, railD);
            ctx.lineTo(ls + 3.0, railD);
            ctx.lineTo(topFootS + 2.4, topD);
            ctx.lineTo(topFootS - 2.4, topD);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // 柱身受光棱与加强筋
            ctx.strokeStyle = legHi;
            ctx.lineWidth = 0.75;
            ctx.beginPath();
            ctx.moveTo(ls - 2.1, railD - 0.5);
            ctx.lineTo(topFootS - 1.6, topD + 0.5);
            ctx.stroke();

            // 与主梁交界处的三角八字斜撑（Gusset Strut）
            ctx.strokeStyle = braceColor;
            ctx.lineWidth = 2.0;
            ctx.beginPath();
            ctx.moveTo(ls + inwardSign * 1.2, (railD + topD) * 0.5 + 1.0);
            ctx.lineTo(ls + inwardSign * 12.5, topD + 0.8);
            ctx.stroke();
        });
    };

    // 远侧（北轨）门腿
    drawLegPair(RAIL_D_NORTH, topNorthD, false);

    // 立柱顶部两端横联桁架梁（连接南北双腿）
    [leftS, rightS].forEach((ls, li) => {
        const inwardSign = li === 0 ? 1 : -1;
        const topFootS = ls + inwardSign * 3.5;
        ctx.fillStyle = '#363e47';
        ctx.strokeStyle = '#101418';
        ctx.lineWidth = 0.85;
        ctx.fillRect(topFootS - 3.2, topNorthD - 1.5, 6.4, topSouthD - topNorthD + 3.0);
        ctx.strokeRect(topFootS - 3.2, topNorthD - 1.5, 6.4, topSouthD - topNorthD + 3.0);
    });

    // 近侧（南轨）门腿
    drawLegPair(RAIL_D_SOUTH, topSouthD, true);

    // 西南侧立柱附着钢爬梯（含护笼环，方便检修人员自设备区登顶平台）
    const ladS = leftS - 3.8;
    ctx.strokeStyle = '#737d88';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(ladS, RAIL_D_SOUTH - 0.5);
    ctx.lineTo(ladS + 3.2, topSouthD + 1.0);
    ctx.moveTo(ladS + 2.6, RAIL_D_SOUTH - 0.5);
    ctx.lineTo(ladS + 5.8, topSouthD + 1.0);
    ctx.stroke();
    ctx.strokeStyle = '#9aa5b1';
    ctx.lineWidth = 0.65;
    for (let r = 0.18; r <= 0.88; r += 0.17) {
        const rx = ladS + r * 3.2;
        const ry = (RAIL_D_SOUTH - 0.5) + r * (topSouthD + 1.5 - RAIL_D_SOUTH);
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx + 2.6, ry);
        ctx.stroke();
    }

    // (2) 双箱型主梁（Bridge Girders，跨越 s=214..310）
    const gStart = cs - pose.girderHalfLen;
    const gLen = pose.girderHalfLen * 2; // 96px

    // 先画远侧北主梁、再画中间检修格栅通道、再画近侧南主梁
    const drawMainGirderBeam = (centerD, isSouth) => {
        const beamH = 4.2;
        const gGrad = ctx.createLinearGradient(0, centerD - beamH * 0.5, 0, centerD + beamH * 0.5);
        gGrad.addColorStop(0.0, isSouth ? '#8c3c26' : '#73301d');
        gGrad.addColorStop(0.55, isSouth ? '#6b2c1a' : '#572314');
        gGrad.addColorStop(1.0, '#3e180e');
        ctx.fillStyle = gGrad;
        ctx.strokeStyle = '#14110b';
        ctx.lineWidth = 0.9;
        ctx.fillRect(gStart, centerD - beamH * 0.5, gLen, beamH);
        ctx.strokeRect(gStart, centerD - beamH * 0.5, gLen, beamH);

        // 腹板加强肋分隔缝（每 12px）
        ctx.strokeStyle = 'rgba(20, 16, 10, 0.42)';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        for (let sx = gStart + 10; sx < gStart + gLen - 6; sx += 12) {
            ctx.moveTo(sx, centerD - beamH * 0.5 + 0.5);
            ctx.lineTo(sx, centerD + beamH * 0.5 - 0.5);
        }
        ctx.stroke();

        // 梁顶小车跑轨亮钢线
        ctx.fillStyle = '#9aa4b0';
        ctx.fillRect(gStart + 3, centerD - 0.45, gLen - 6, 0.85);

        // 两端外伸悬臂黄黑端帽（工业起重机标准安全标识）
        [gStart, gStart + gLen - 4.5].forEach((capX) => {
            ctx.fillStyle = '#23282e';
            ctx.fillRect(capX, centerD - beamH * 0.5, 4.5, beamH);
            ctx.fillStyle = '#c4902a';
            ctx.fillRect(capX + 1.2, centerD - beamH * 0.5 + 0.6, 2.0, beamH - 1.2);
        });
    };

    drawMainGirderBeam(topNorthD, false);

    // 跨梁间顶部检修走道平台（斜纹格栅钢板 + 横向加劲横肋 + 北侧供电拖链导轨）
    ctx.fillStyle = '#252c33';
    ctx.fillRect(gStart + 8, topNorthD + 2.0, gLen - 16, topSouthD - topNorthD - 4.0);
    ctx.strokeStyle = 'rgba(138, 152, 166, 0.28)';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    for (let gx = gStart + 11; gx < gStart + gLen - 9; gx += 4.0) {
        ctx.moveTo(gx, topNorthD + 2.2);
        ctx.lineTo(gx, topSouthD - 2.2);
    }
    ctx.stroke();
    // 走道中央防滑踏板条与端头检修人孔/电缆拖链轨道
    ctx.fillStyle = '#333b44';
    ctx.fillRect(gStart + 10, midBridgeD - 1.1, gLen - 20, 2.2);
    ctx.strokeStyle = '#14181d';
    ctx.lineWidth = 0.6;
    ctx.strokeRect(gStart + 10, midBridgeD - 1.1, gLen - 20, 2.2);

    // 北侧滑触线供电拖链导槽与波浪形垂挂电缆（连向中部起重小车）
    const festoonD = topNorthD + 2.1;
    ctx.strokeStyle = '#5a6572';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(cs, festoonD);
    ctx.lineTo(rightS - 4, festoonD);
    ctx.stroke();
    ctx.strokeStyle = '#101418';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    for (let fx = cs + 9; fx < rightS - 8; fx += 6.0) {
        ctx.moveTo(fx, festoonD);
        ctx.quadraticCurveTo(fx + 3.0, festoonD + 1.8, fx + 6.0, festoonD);
    }
    ctx.stroke();

    drawMainGirderBeam(topSouthD, true);

    // 南北主梁外侧安全检修栏杆（含立柱）
    ctx.strokeStyle = 'rgba(196, 154, 62, 0.70)';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(gStart + 6, topNorthD - 2.8);
    ctx.lineTo(gStart + gLen - 6, topNorthD - 2.8);
    ctx.moveTo(gStart + 6, topSouthD + 2.8);
    ctx.lineTo(gStart + gLen - 6, topSouthD + 2.8);
    for (let px = gStart + 8; px <= gStart + gLen - 8; px += 12) {
        ctx.moveTo(px, topNorthD - 2.8);
        ctx.lineTo(px, topNorthD - 1.8);
        ctx.moveTo(px, topSouthD + 1.8);
        ctx.lineTo(px, topSouthD + 2.8);
    }
    ctx.stroke();

    // (3) 悬挂式司机驾驶室/操作台（悬吊在主梁东端南侧下方，朝向潜艇方向带防眩观察窗）
    const cabS = rightS - 11;
    const cabD = topSouthD + 3.2;
    ctx.fillStyle = '#2c353d';
    ctx.strokeStyle = '#0e1318';
    ctx.lineWidth = 0.9;
    traceRoundRect(ctx, cabS, cabD, 13, 8.2, 1.5);
    ctx.fill();
    ctx.stroke();
    // 驾驶室顶面受光与正面倾斜观察玻璃窗（深蓝灰）
    ctx.fillStyle = '#44515c';
    ctx.fillRect(cabS + 1.2, cabD + 0.8, 10.6, 2.2);
    ctx.fillStyle = '#122230';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 0.65;
    ctx.fillRect(cabS + 2.0, cabD + 3.6, 9.0, 3.2);
    ctx.strokeRect(cabS + 2.0, cabD + 3.6, 9.0, 3.2);
    ctx.fillStyle = 'rgba(148, 210, 238, 0.28)';
    ctx.fillRect(cabS + 2.6, cabD + 4.1, 3.8, 1.1);

    // (4) 龙门架自带工作灯/顶部警示灯静态灯壳（严格不亮灯、不加任何动态，留待下轮与可动效果同做）
    [
        { s: gStart + 6, d: topNorthD - 1.2 },
        { s: gStart + gLen - 6, d: topNorthD - 1.2 },
        { s: gStart + 6, d: topSouthD + 1.2 },
        { s: gStart + gLen - 6, d: topSouthD + 1.2 },
    ].forEach((lp) => {
        ctx.fillStyle = '#22282e';
        ctx.strokeStyle = '#53606d';
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        ctx.arc(lp.s, lp.d, 1.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    });

    ctx.restore();
}

// 1C. 起重小车、钢丝绳与空载吊钩组（未来可独立沿主梁横向移动 & 垂直升降）
function drawGantryTrolleyAndHook(ctx, pose) {
    const cs = pose.centerS;
    const travelHalf = pose.wheelBaseHalf - 10; // 小车运行半程 28px
    const trolleyS = cs + (pose.trolleyRatio - 0.5) * 2 * travelHalf;
    const gShiftD = -OBLIQUE_K * pose.girderZ;
    const topNorthD = RAIL_D_NORTH + gShiftD;
    const topSouthD = RAIL_D_SOUTH + gShiftD;
    const midD = (topNorthD + topSouthD) * 0.5;
    const frameW = 21.0;
    const frameLeft = trolleyS - frameW * 0.5;
    const frameTop = topNorthD - 2.0;
    const frameH = (topSouthD - topNorthD) + 4.0;

    ctx.save();
    // 0) 起重小车投影在主梁与走道上的微小斜影（凸显立体高差）
    ctx.fillStyle = 'rgba(8, 10, 12, 0.36)';
    traceRoundRect(ctx, frameLeft + 1.2, frameTop + 1.4, frameW, frameH, 1.4);
    ctx.fill();

    // 1) 四角小车跑轮组与橡胶行程限位缓冲块（骑跨在南北双主梁跑轨上）
    [-7.6, 7.6].forEach((wsOff) => {
        [topNorthD, topSouthD].forEach((rd) => {
            // 亮钢导轮轮缘
            ctx.fillStyle = '#94a3b8';
            ctx.strokeStyle = '#0f1317';
            ctx.lineWidth = 0.6;
            ctx.fillRect(trolleyS + wsOff - 2.0, rd - 2.3, 4.0, 4.6);
            ctx.strokeRect(trolleyS + wsOff - 2.0, rd - 2.3, 4.0, 4.6);
            // 轴承端盖小点
            ctx.fillStyle = '#334155';
            ctx.fillRect(trolleyS + wsOff - 0.8, rd - 0.8, 1.6, 1.6);
        });
    });
    // 四角外伸限位缓冲块
    [frameLeft - 1.0, frameLeft + frameW - 0.4].forEach((bx) => {
        ctx.fillStyle = '#1b1f24';
        ctx.fillRect(bx, topNorthD - 1.1, 1.4, 2.2);
        ctx.fillRect(bx, topSouthD - 1.1, 1.4, 2.2);
    });

    // 2) 起重小车多层箱型台车架（深钢底板 + 四角铆接角板 + 前后黄黑安全护裙）
    const deckGrad = ctx.createLinearGradient(frameLeft, frameTop, frameLeft, frameTop + frameH);
    deckGrad.addColorStop(0.0, '#3a434d');
    deckGrad.addColorStop(0.45, '#2b323a');
    deckGrad.addColorStop(1.0, '#1e2329');
    ctx.fillStyle = deckGrad;
    ctx.strokeStyle = '#0d1115';
    ctx.lineWidth = 0.9;
    traceRoundRect(ctx, frameLeft, frameTop, frameW, frameH, 1.3);
    ctx.fill();
    ctx.stroke();

    // 台车内部镂空检修格栅与纵横加强筋
    ctx.fillStyle = '#181d22';
    ctx.fillRect(frameLeft + 2.2, topNorthD + 1.1, frameW - 4.4, (topSouthD - topNorthD) - 2.2);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 0.55;
    ctx.strokeRect(frameLeft + 2.2, topNorthD + 1.1, frameW - 4.4, (topSouthD - topNorthD) - 2.2);

    // 南北轮箱护罩安全黄黑警戒条（增强小车顶部方形轮廓辨识度）
    [frameTop + 0.4, frameTop + frameH - 1.9].forEach((sy) => {
        ctx.fillStyle = '#b88928';
        ctx.fillRect(frameLeft + 1.6, sy, frameW - 3.2, 1.5);
        ctx.fillStyle = '#181a1d';
        for (let hx = frameLeft + 3.0; hx < frameLeft + frameW - 3.5; hx += 3.8) {
            ctx.fillRect(hx, sy, 1.7, 1.5);
        }
    });

    // 四角固定角板铆钉
    ctx.fillStyle = '#9aa6b2';
    [
        [frameLeft + 1.3, frameTop + 2.3],
        [frameLeft + frameW - 2.1, frameTop + 2.3],
        [frameLeft + 1.3, frameTop + frameH - 3.1],
        [frameLeft + frameW - 2.1, frameTop + frameH - 3.1],
    ].forEach(([rx, ry]) => {
        ctx.fillRect(rx, ry, 0.9, 0.9);
    });

    // 3) 左侧：起升驱动电机（带散热肋片、尾端风扇罩）+ 联轴器制动盘 + 减速箱
    const motorX = trolleyS - 8.6;
    const motorY = midD - 3.6;
    const motorW = 5.4;
    const motorH = 6.8;
    const mGrad = ctx.createLinearGradient(0, motorY, 0, motorY + motorH);
    mGrad.addColorStop(0.0, '#c69936');
    mGrad.addColorStop(0.45, '#997324');
    mGrad.addColorStop(1.0, '#5c4313');
    ctx.fillStyle = mGrad;
    ctx.strokeStyle = '#16120a';
    ctx.lineWidth = 0.7;
    traceRoundRect(ctx, motorX, motorY, motorW, motorH, 0.9);
    ctx.fill();
    ctx.stroke();

    // 电机外壳 4 道横向散热肋片与左端风扇防尘网
    ctx.strokeStyle = 'rgba(24, 18, 8, 0.62)';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    for (let fy = motorY + 1.4; fy <= motorY + motorH - 1.2; fy += 1.3) {
        ctx.moveTo(motorX + 1.4, fy);
        ctx.lineTo(motorX + motorW - 0.6, fy);
    }
    ctx.stroke();
    ctx.fillStyle = '#252b31';
    ctx.fillRect(motorX + 0.3, motorY + 0.8, 1.1, motorH - 1.6);

    // 电机顶部电气接线盒与引出黑线缆
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.55;
    ctx.fillRect(motorX + 1.6, motorY - 1.3, 2.6, 1.5);
    ctx.strokeRect(motorX + 1.6, motorY - 1.3, 2.6, 1.5);

    // 中央传动轴、高速联轴器与电磁盘式制动器（金属银轴 + 暗红制动钳点缀）
    const coupX = motorX + motorW;
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(coupX, midD - 1.0, 2.2, 2.0);
    ctx.fillStyle = '#475569';
    ctx.fillRect(coupX + 0.4, midD - 2.3, 1.1, 4.6);
    // 盘式制动钳卡块
    ctx.fillStyle = '#8b2b22';
    ctx.strokeStyle = '#1b0d0a';
    ctx.lineWidth = 0.5;
    ctx.fillRect(coupX + 0.2, midD - 3.3, 1.6, 1.4);
    ctx.strokeRect(coupX + 0.2, midD - 3.3, 1.6, 1.4);

    // 中央紧邻的齿轮减速箱壳体（斜角加工面 + 4 颗端盖螺栓）
    const gearX = coupX + 2.0;
    ctx.fillStyle = '#3d4752';
    ctx.strokeStyle = '#101419';
    ctx.lineWidth = 0.65;
    traceRoundRect(ctx, gearX, midD - 3.8, 2.4, 7.6, 0.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(gearX + 0.7, midD - 2.8, 0.8, 0.8);
    ctx.fillRect(gearX + 0.7, midD + 2.0, 0.8, 0.8);

    // 4) 右侧：双联钢丝绳卷筒（圆柱明暗梯度 + 两侧挡边法兰 + 密集绳槽 + 排绳导杆）
    const drumX = gearX + 2.5;
    const drumW = 6.2;
    const drumY = midD - 3.6;
    const drumH = 7.2;
    const drumGrad = ctx.createLinearGradient(0, drumY, 0, drumY + drumH);
    drumGrad.addColorStop(0.0, '#2c343d');
    drumGrad.addColorStop(0.32, '#73808e');
    drumGrad.addColorStop(0.65, '#414b55');
    drumGrad.addColorStop(1.0, '#1f252c');
    ctx.fillStyle = drumGrad;
    ctx.strokeStyle = '#0f1317';
    ctx.lineWidth = 0.65;
    ctx.fillRect(drumX, drumY, drumW, drumH);
    ctx.strokeRect(drumX, drumY, drumW, drumH);

    // 卷筒左右加厚金属挡边法兰
    ctx.fillStyle = '#64748b';
    ctx.fillRect(drumX - 0.5, drumY - 0.5, 1.0, drumH + 1.0);
    ctx.fillRect(drumX + drumW - 0.5, drumY - 0.5, 1.0, drumH + 1.0);

    // 密集绕绳槽纹与上部受光反光点
    ctx.strokeStyle = 'rgba(15, 20, 26, 0.72)';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    for (let rx = drumX + 1.1; rx <= drumX + drumW - 1.0; rx += 1.0) {
        ctx.moveTo(rx, drumY + 0.4);
        ctx.lineTo(rx, drumY + drumH - 0.4);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(226, 232, 240, 0.35)';
    ctx.fillRect(drumX + 0.6, drumY + 1.6, drumW - 1.2, 0.9);

    // 卷筒前缘排绳导杆与最右侧限位接线箱
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(drumX - 0.2, drumY + drumH + 0.8);
    ctx.lineTo(drumX + drumW + 0.2, drumY + drumH + 0.8);
    ctx.stroke();

    // 台车北缘超载限制器与随行控制箱（连接主梁供电拖链）
    ctx.fillStyle = '#2c353f';
    ctx.strokeStyle = '#0d1115';
    ctx.lineWidth = 0.6;
    ctx.fillRect(trolleyS - 1.2, frameTop - 0.9, 4.8, 2.0);
    ctx.strokeRect(trolleyS - 1.2, frameTop - 0.9, 4.8, 2.0);
    ctx.fillStyle = '#788492';
    ctx.fillRect(trolleyS - 0.4, frameTop - 0.5, 3.2, 0.7);

    // 台车顶部四角安全检修扶手栏杆（体现微立面高差）
    ctx.strokeStyle = 'rgba(214, 174, 72, 0.72)';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(frameLeft + 2.0, frameTop + 0.3);
    ctx.lineTo(frameLeft + frameW - 2.0, frameTop + 0.3);
    ctx.stroke();

    // 5) 垂直绷直双股钢丝绳 + 空载吊钩滑轮组（静止，无摆动、无载荷）
    const hx = drumX + drumW * 0.5;
    const ropeTopD = midD + 3.6;
    const hookBlockD = ropeTopD + pose.hookDrop * OBLIQUE_K + 1.4;
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(hx - 1.3, ropeTopD);
    ctx.lineTo(hx - 1.3, hookBlockD);
    ctx.moveTo(hx + 1.3, ropeTopD);
    ctx.lineTo(hx + 1.3, hookBlockD);
    ctx.stroke();

    // 滑轮钩组壳体（黑黄警戒条纹 + 锻钢空吊钩）
    ctx.fillStyle = '#9e7c2f';
    ctx.strokeStyle = '#14110b';
    ctx.lineWidth = 0.7;
    ctx.fillRect(hx - 2.4, hookBlockD, 4.8, 3.6);
    ctx.strokeRect(hx - 2.4, hookBlockD, 4.8, 3.6);
    ctx.fillStyle = '#1b1f24';
    ctx.fillRect(hx - 0.8, hookBlockD + 0.4, 1.6, 2.8);

    // 锻钢空钩钩弯（无导弹、无吊索）
    ctx.strokeStyle = '#586470';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.arc(hx, hookBlockD + 5.1, 1.6, -Math.PI * 0.35, Math.PI * 1.15, false);
    ctx.stroke();

    ctx.restore();
}

function drawGantryCraneComplete(ctx, pose) {
    drawGantryShadow(ctx, pose);
    drawGantryTravelChassis(ctx, pose);
    drawGantryBridgeStructure(ctx, pose);
    drawGantryTrolleyAndHook(ctx, pose);
}

// =========================================================================
// 二、装填吊臂本体（按未来可动部分拆件：固定底座 / 回转上车与配重 / 变幅主臂与液压缸 / 起吊空吊钩）
// =========================================================================

function getLoadingCraneKinematics(pose) {
    const pivotVis = {
        s: pose.baseS,
        d: pose.baseD - OBLIQUE_K * pose.baseZ,
    };
    const tipVis = {
        s: pose.hookS,
        d: pose.hookD - OBLIQUE_K * (pose.tipZ - pose.hookDeckZ),
    };
    const dx = tipVis.s - pivotVis.s;
    const dy = tipVis.d - pivotVis.d;
    return {
        pivotVis,
        tipVis,
        boomLen: Math.hypot(dx, dy),
        slewAng: Math.atan2(dy, dx),
    };
}

function drawLoadingCraneShadow(ctx, pose, kin) {
    const bSh = shadowShift(pose.baseZ);
    const tSh = shadowShift(pose.tipZ);
    const pGround = { s: pose.baseS + bSh.ds * 0.8, d: pose.baseD + bSh.dd * 0.8 };
    const tGround = { s: pose.hookS + tSh.ds, d: pose.hookD + tSh.dd };

    ctx.save();
    // 回转座与配重在设备区地面上的投影（严格止于 d<168，绝不压到蓝带 d=172）
    ctx.fillStyle = 'rgba(10, 7, 4, 0.38)';
    ctx.beginPath();
    ctx.ellipse(pose.baseS + 3.5, pose.baseD + 5.5, 13.5, 10.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 悬臂与空钩跨过船坞及水面的长投影（与潜艇围壳投影方向一致）
    ctx.strokeStyle = 'rgba(10, 12, 10, 0.28)';
    ctx.lineWidth = 6.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pGround.s, pGround.d);
    ctx.lineTo(tGround.s, tGround.d);
    ctx.stroke();

    // 空钩点微投影
    ctx.fillStyle = 'rgba(6, 8, 10, 0.34)';
    ctx.beginPath();
    ctx.ellipse(pose.hookS + 2.2, pose.hookD + 3.0, 3.2, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
    void kin;
    ctx.restore();
}

// 2A. 固定基座与回转支承环（严格落于原基座占位 30×30 内，不动不跨岸电与通道）
function drawLoadingCranePedestal(ctx, pose, kin) {
    const bs = pose.baseS;
    const bd = pose.baseD;
    const pv = kin.pivotVis;

    ctx.save();
    // 1) 重型方形加肋混凝土/钢板地脚基座（24×24，完全落在 30×30 占位 s=327..357, d=133..163 内）
    ctx.fillStyle = '#333a42';
    ctx.strokeStyle = '#12161b';
    ctx.lineWidth = 1.0;
    traceRoundRect(ctx, bs - 12.0, bd - 12.0, 24.0, 24.0, 2.2);
    ctx.fill();
    ctx.stroke();

    // 边角黄黑警戒漆细框与 8 颗地脚锚栓
    ctx.strokeStyle = 'rgba(184, 138, 42, 0.55)';
    ctx.lineWidth = 1.1;
    traceRoundRect(ctx, bs - 10.6, bd - 10.6, 21.2, 21.2, 1.4);
    ctx.stroke();

    ctx.fillStyle = '#8b96a3';
    [
        [-8.8, -8.8], [0, -9.2], [8.8, -8.8],
        [-9.2, 0],               [9.2, 0],
        [-8.8, 8.8],  [0, 9.2],  [8.8, 8.8],
    ].forEach(([ox, oy]) => {
        ctx.fillRect(bs + ox - 0.85, bd + oy - 0.85, 1.7, 1.7);
    });

    // 2) 径向三角形加强肋板（连接地脚板与圆柱立柱）
    ctx.strokeStyle = '#4f5a66';
    ctx.lineWidth = 1.8;
    [[-7.5, -7.5], [7.5, -7.5], [-7.5, 7.5], [7.5, 7.5]].forEach(([rx, ry]) => {
        ctx.beginPath();
        ctx.moveTo(bs + rx * 0.45, bd + ry * 0.45);
        ctx.lineTo(bs + rx, bd + ry);
        ctx.stroke();
    });

    // 3) 圆柱形回转塔柱（自地面 bd 斜抬升至 pv）
    ctx.fillStyle = '#3b4550';
    ctx.strokeStyle = '#101419';
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.arc(bs, bd, 7.2, 0, Math.PI, false);
    ctx.lineTo(pv.s - 7.2, pv.d);
    ctx.arc(pv.s, pv.d, 7.2, Math.PI, Math.PI * 2, false);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 回转支承齿圈外缘
    ctx.fillStyle = '#53606e';
    ctx.strokeStyle = '#14191f';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.arc(pv.s, pv.d, 7.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
}

// 2B. 回转上车转台、配重、操作台与 A 型变幅支耳架（绕 pivotVis 随 slewAng 回转）
function drawLoadingCraneUpper(ctx, kin) {
    const pv = kin.pivotVis;

    ctx.save();
    ctx.translate(pv.s, pv.d);
    ctx.rotate(kin.slewAng);

    // 1) 后部铸铁配重块（沿 -slewAng 向后延伸 15.5px，完全落在基座框内不侵占周边）
    const cwGrad = ctx.createLinearGradient(-16, -7, -16, 7);
    cwGrad.addColorStop(0.0, '#626c76');
    cwGrad.addColorStop(0.5, '#464f58');
    cwGrad.addColorStop(1.0, '#2c333a');
    ctx.fillStyle = cwGrad;
    ctx.strokeStyle = '#101419';
    ctx.lineWidth = 0.95;
    traceRoundRect(ctx, -16.0, -6.8, 12.0, 13.6, 2.0);
    ctx.fill();
    ctx.stroke();

    // 配重尾部做旧安全黄警戒边与吊耳
    ctx.fillStyle = '#a88132';
    ctx.fillRect(-15.5, -5.6, 2.2, 11.2);
    ctx.fillStyle = '#1b2026';
    ctx.fillRect(-15.5, -2.2, 2.2, 4.4);

    // 2) 中央回转机舱转台（主体改用干船坞铁锈红机壳，配重与操作台保持深灰+黄黑条）
    const turGrad = ctx.createLinearGradient(0, -6.5, 0, 6.5);
    turGrad.addColorStop(0.0, '#883a24');
    turGrad.addColorStop(0.5, '#6b2c1a');
    turGrad.addColorStop(1.0, '#471c10');
    ctx.fillStyle = turGrad;
    ctx.strokeStyle = '#16120b';
    ctx.lineWidth = 0.95;
    traceRoundRect(ctx, -5.5, -6.0, 14.5, 12.0, 1.8);
    ctx.fill();
    ctx.stroke();

    // 主起升绞车卷筒（藏于转台后上方）
    ctx.fillStyle = '#2d353e';
    ctx.strokeStyle = '#101418';
    ctx.lineWidth = 0.7;
    ctx.fillRect(-4.2, -3.5, 4.8, 7.0);
    ctx.strokeRect(-4.2, -3.5, 4.8, 7.0);

    // 3) 侧置操作台（位于臂根右舷侧：座椅、双操控杆、防眩仪表挡板）
    ctx.fillStyle = '#29323a';
    ctx.strokeStyle = '#0e1318';
    ctx.lineWidth = 0.85;
    traceRoundRect(ctx, -2.8, 5.6, 8.8, 6.4, 1.2);
    ctx.fill();
    ctx.stroke();
    // 操作员座椅与双操纵手柄
    ctx.fillStyle = '#1b2229';
    ctx.fillRect(-1.5, 6.8, 3.4, 3.8);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(2.6, 6.4, 2.4, 4.6);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(1.8, 7.2, 1.2, 0.9);
    ctx.fillRect(1.8, 9.4, 1.2, 0.9);
    // 控制台微弱静态指示屏反光（非动态灯）
    ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.fillRect(3.2, 7.1, 1.2, 3.2);

    // 4) A 型变幅支耳架与大臂铰接销耳板（作为主臂与液压缸的机械支点）
    ctx.fillStyle = '#47525e';
    ctx.strokeStyle = '#11161c';
    ctx.lineWidth = 0.8;
    ctx.fillRect(-0.5, -4.4, 7.5, 1.8);
    ctx.strokeRect(-0.5, -4.4, 7.5, 1.8);
    ctx.fillRect(-0.5, 2.6, 7.5, 1.8);
    ctx.strokeRect(-0.5, 2.6, 7.5, 1.8);

    // 主臂根销与液压缸下耳销轴
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(4.2, 0, 1.35, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

// 2C. 变幅主臂与双级液压缸（沿 slewAng 伸展，留出臂根铰接支点）
function drawLoadingCraneBoom(ctx, kin) {
    const pv = kin.pivotVis;
    const heelDist = 4.2;
    const boomSpan = kin.boomLen - heelDist;

    ctx.save();
    ctx.translate(pv.s, pv.d);
    ctx.rotate(kin.slewAng);

    // (1) 主臂下侧变幅液压缸（自转台支点伸至主臂约 40% 处耳座）
    const cylStart = 2.0;
    const cylEnd = boomSpan * 0.42;
    const cylMid = cylStart + (cylEnd - cylStart) * 0.54;

    // 液压缸外缸筒（深枪灰钢）
    ctx.fillStyle = '#2c353e';
    ctx.strokeStyle = '#0e1318';
    ctx.lineWidth = 0.8;
    ctx.fillRect(cylStart, 2.2, cylMid - cylStart, 3.0);
    ctx.strokeRect(cylStart, 2.2, cylMid - cylStart, 3.0);
    // 端盖法兰
    ctx.fillStyle = '#52606e';
    ctx.fillRect(cylMid - 1.8, 1.8, 2.2, 3.8);
    // 镀铬明亮液压活塞杆
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 0.55;
    ctx.fillRect(cylMid + 0.4, 2.9, cylEnd - cylMid, 1.6);
    ctx.strokeRect(cylMid + 0.4, 2.9, cylEnd - cylMid, 1.6);

    // 软管弧线
    ctx.strokeStyle = '#181c20';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(cylStart + 4, 5.2);
    ctx.quadraticCurveTo(cylStart + 14, 7.6, cylMid - 6, 5.2);
    ctx.stroke();

    // (2) 渐缩重型箱式桁架主臂（主体改用干船坞铁锈红，内部桁架灰孔/液压缸/吊钩保持深灰+黄黑条）
    const boomGrad = ctx.createLinearGradient(0, -3.5, 0, 3.5);
    boomGrad.addColorStop(0.0, '#8f3e27');
    boomGrad.addColorStop(0.55, '#6d2d1b');
    boomGrad.addColorStop(1.0, '#471c10');

    ctx.fillStyle = boomGrad;
    ctx.strokeStyle = '#15120b';
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.moveTo(heelDist, -3.3);
    ctx.lineTo(kin.boomLen - 2.0, -2.0);
    ctx.lineTo(kin.boomLen - 2.0, 2.0);
    ctx.lineTo(heelDist, 3.3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 臂身腹部工业灰减重孔/桁架肋板纹理（真实吊臂结构层次，绝不画成纯色扁棒）
    ctx.fillStyle = '#2b333b';
    ctx.strokeStyle = 'rgba(20, 16, 10, 0.45)';
    ctx.lineWidth = 0.6;
    const bays = 9;
    for (let i = 0; i < bays; i++) {
        const u0 = (i + 0.25) / (bays + 0.4);
        const u1 = (i + 0.80) / (bays + 0.4);
        const x0 = heelDist + u0 * (boomSpan - 5);
        const x1 = heelDist + u1 * (boomSpan - 5);
        const hw = (3.3 - u0 * 1.2) * 0.48;
        ctx.fillRect(x0, -hw, x1 - x0, hw * 2);
        ctx.strokeRect(x0, -hw, x1 - x0, hw * 2);
    }

    // 臂背受光棱与沿臂走行的两根起升钢丝绳
    ctx.strokeStyle = 'rgba(208, 128, 96, 0.45)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(heelDist + 2, -2.8);
    ctx.lineTo(kin.boomLen - 3, -1.6);
    ctx.stroke();

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(0, -1.4);
    ctx.lineTo(kin.boomLen, -0.7);
    ctx.moveTo(0, 0.8);
    ctx.lineTo(kin.boomLen, 0.7);
    ctx.stroke();

    // 臂头滑轮耳板与防脱绳挡杆
    ctx.fillStyle = '#38414b';
    ctx.strokeStyle = '#11151a';
    ctx.lineWidth = 0.8;
    traceRoundRect(ctx, kin.boomLen - 4.2, -2.8, 6.2, 5.6, 1.4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(kin.boomLen, 0, 1.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

// 2D. 垂直绷直起吊钢丝绳与空载吊钩组（钩尖精确落于 SW #6 筒口中心 (453.5, 70.5)，完全空载无导弹）
function drawLoadingCraneHook(ctx, pose, kin) {
    const tip = kin.tipVis;
    const hs = pose.hookS;
    const hd = pose.hookD;

    ctx.save();
    // 1) 垂直绷直双股钢丝绳（从臂头滑轮组 tipVis=(453.5, 64.9) 垂直垂至钩组，无摆动）
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(tip.s - 1.1, tip.d + 0.5);
    ctx.lineTo(hs - 1.1, hd - 2.6);
    ctx.moveTo(tip.s + 1.1, tip.d + 0.5);
    ctx.lineTo(hs + 1.1, hd - 2.6);
    ctx.stroke();

    // 2) 重型防撞护壳滑轮钩块（位于吊点正上方，黄黑警戒涂装做旧）
    ctx.fillStyle = '#9e7c2f';
    ctx.strokeStyle = '#11151a';
    ctx.lineWidth = 0.75;
    traceRoundRect(ctx, hs - 2.4, hd - 3.6, 4.8, 3.0, 0.8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1b1f24';
    ctx.fillRect(hs - 0.8, hd - 3.3, 1.6, 2.4);

    // 3) 锻钢空载吊钩本体（中心/钩弯正对 SW #6 空舱位中心 (453.5, 70.5)，无导弹、无储运筒）
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(hs, hd, 1.55, -Math.PI * 0.45, Math.PI * 1.15, false);
    ctx.stroke();
    // 安全防脱舌片微节
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(hs + 0.3, hd - 0.8);
    ctx.lineTo(hs + 1.3, hd + 0.1);
    ctx.stroke();

    ctx.restore();
}

function drawLoadingCraneComplete(ctx, pose) {
    const kin = getLoadingCraneKinematics(pose);
    drawLoadingCraneShadow(ctx, pose, kin);
    drawLoadingCranePedestal(ctx, pose, kin);
    drawLoadingCraneUpper(ctx, kin);
    drawLoadingCraneBoom(ctx, kin);
    drawLoadingCraneHook(ctx, pose, kin);
}

// =========================================================================
// 三、2x 超采样静态烘焙道具导出（画于潜艇及岸电电缆之后，无任何动态、无 shadowBlur）
// =========================================================================
export function getEastDockCranesProp(config) {
    const originX = (config && config.originX !== undefined) ? config.originX : 2140.1;
    const originY = (config && config.originY !== undefined) ? config.originY : 496.3;
    const angle = (config && config.angle !== undefined)
        ? config.angle
        : Math.atan2(1206.3 - 496.3, 3045.1 - 2140.1);

    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const toWorld = (s, d) => ({
        x: originX + s * cosA - d * sinA,
        y: originY + s * sinA + d * cosA,
    });

    // 包围龙门架 (s=208..325, d=120..170) 与装填吊臂 (s=325..475, d=58..170)
    const corners = [[206, 56], [478, 56], [478, 174], [206, 174]].map(([s, d]) => toWorld(s, d));
    const minX = Math.floor(Math.min(...corners.map((p) => p.x))) - 8;
    const maxX = Math.ceil(Math.max(...corners.map((p) => p.x))) + 8;
    const minY = Math.floor(Math.min(...corners.map((p) => p.y))) - 8;
    const maxY = Math.ceil(Math.max(...corners.map((p) => p.y))) + 8;
    const boxW = maxX - minX;
    const boxH = maxY - minY;

    const bakeLayer = () => {
        const SS = 2;
        const hi = document.createElement('canvas');
        hi.width = boxW * SS;
        hi.height = boxH * SS;
        const hctx = hi.getContext('2d');
        hctx.save();
        hctx.scale(SS, SS);
        hctx.translate(originX - minX, originY - minY);
        hctx.rotate(angle);

        drawGantryCraneComplete(hctx, EAST_GANTRY_PARK_POSE);
        drawLoadingCraneComplete(hctx, EAST_LOADING_CRANE_POSE);

        hctx.restore();

        const lo = document.createElement('canvas');
        lo.width = boxW;
        lo.height = boxH;
        const lctx = lo.getContext('2d');
        lctx.imageSmoothingEnabled = true;
        lctx.imageSmoothingQuality = 'high';
        lctx.drawImage(hi, 0, 0, boxW, boxH);
        return lo;
    };

    return {
        type: 'east_dock_cranes_static',
        cx: minX + boxW * 0.5,
        cy: minY + boxH * 0.5,
        x: minX,
        y: minY,
        w: boxW,
        h: boxH,
        noCollision: true,
        hideLabel: true,
        draw: (ctx) => {
            const camX = Math.max(0, window.cameraX || 0);
            const camY = Math.max(0, window.cameraY || 0);
            const vw = window.innerWidth || 1920;
            const vh = window.innerHeight || 1080;
            if (maxX + 60 < camX || minX - 60 > camX + vw ||
                maxY + 60 < camY || minY - 60 > camY + vh) {
                return;
            }

            const cacheKey = '__l8EastDockCranesV1_' + Math.round(originX) + '_' + Math.round(originY);
            if (!window[cacheKey]) {
                window[cacheKey] = bakeLayer();
            }
            ctx.save();
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(window[cacheKey], minX, minY, boxW, boxH);
            ctx.imageSmoothingEnabled = true;
            ctx.restore();
        },
    };
}
