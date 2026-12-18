// =========================================================================
// Level 8 东侧房间 · 龙门架本体（静态 2x 烘焙）& 装填吊臂本体（与干船坞 60s 周期严格联动）
// 架构：与俄亥俄级 SSGN 干船坞及固定设施共用局部坐标系 (2140.1, 496.3, +0.66524 rad)，
//       龙门架 + 装填吊臂固定底座 2x 超采样一次下采样至 1:1 逻辑缓存；
//       装填吊臂可动上车/主臂/起升吊具/悬吊战斧/警示灯/入舱导向块每帧视口剔除绘制，
//       全链路 shadowBlur = 0，纯视觉无碰撞，与 getDrydockWaterState(time) 共享同一时钟零漂移。
// 严格边界：
//   1) 龙门架静态停放在 s=216..308 (中心 s=262)，双腿轮组压在 d=134 & d=146 双轨上，原封不动。
//   2) 装填吊臂固定座于 (342, 148)，初始停放于战斧小车北侧 (tipVis=453.5, 138.0)，
//      臂端全程悬吊同一枚 BGM-109 战斧（复用 drawTomahawkMissileFull，scale=0.60），永不凭空出现/消失、永不脱钩。
//   3) 抽水末段提前预警并回转变幅，在 SW #6 舱门完全打开 (t=50.85s) 瞬间精准到位 -> 回正至与岸电电缆平行 (-90°)
//      -> 匀速入舱并在中部吊挂点临近舱口前停止 -> 反向抽出于舱门开始关闭 (t=57.12s) 瞬间完全退净
//      -> 恢复微左倾 (-99°) 于舱门闭严 (t=58.32s) 瞬间完成 -> 立即回撤，在注水开始 (t=60.00s) 前已明显离开舱口。
// =========================================================================

import { EAST_SUB_CRANE_ALIGN, getDrydockWaterState, getSubGlowSprite } from './level7_test_submarine.js';
import { drawTomahawkMissileFull, TOMAHAWK_TROLLEY_POSE } from './level7_test_trolleys.js';

const MODULE_START_MS = Date.now();
const OBLIQUE_K = 0.28; // 与潜艇及干船坞严格一致的 ~16° 轻微斜俯视抬升系数
const RAIL_D_NORTH = 134;
const RAIL_D_SOUTH = 146;
const MISSILE_TUBE_R = 6.2; // 与 level7_test_submarine.js 中 SW #6 发射筒半径严格一致

// 实测龙门架停放与联动轨道行程参数（沿 d=134 & d=146 双轨行驶，全长 92px，顶梁 96px）
// 起始位置：右侧装甲门 D-02 (s=558) 上方两个配电箱 SP-02 (s=432..480) 与 SP-03 (s=604..652) 正中的上方轨道 -> centerS=542.0
//   （顶梁 s=494..590，距 SP-02 净空 14px、距 SP-03 净空 14px、距东止挡 s=689 净空 99px）
// 目标位置：原静态停放位 centerS=262.0（丝毫不差，轮组 s=224..300，端梁缓冲 s=216..308，顶梁 s=214..310）
export const EAST_GANTRY_PARK_POSE = {
    startCenterS: 542.0, // 初始位置：SP-02 / SP-03 正中上方轨道（D-02 上方）
    destCenterS: 262.0,  // 目标位置：与原静态停放位 100% 一致
    centerS: 262.0,      // 兼容旧引用（目标停放位中心）
    wheelBaseHalf: 38,   // 76px 轴距
    frameHalfLen: 46,    // 92px 车身总长
    girderHalfLen: 48,   // 96px 顶梁总长
    girderZ: 26,         // 主梁离轨面高程
    trolleyRatio: 0.5,   // 小车居中停放
    hookDrop: 12,        // 空钩下垂距
};

export const EAST_LOADING_CRANE_POSE = {
    baseS: EAST_SUB_CRANE_ALIGN.baseS, // 342
    baseD: EAST_SUB_CRANE_ALIGN.baseD, // 148
    hookS: EAST_SUB_CRANE_ALIGN.s,     // 453.5（SW #6 发射筒及战斧车共线作业轴）
    hookD: EAST_SUB_CRANE_ALIGN.d,     // 70.5
    baseZ: 11,                         // 回转支承与转台高程
    tipZ: 22,                          // 臂头滑轮高程
    hookDeckZ: 2,                      // 吊钩基准高程
    parkTipS: EAST_SUB_CRANE_ALIGN.s,  // 453.5（初始停放：正对战斧小车北侧作业线）
    parkTipD: 138.0,                   // 初始停放臂头视觉 d（弹体中部 d=146.1，尾喷口 d=178.1，距战斧车北缘 d=188.2 留净空 10.1px）
    siloTipS: EAST_SUB_CRANE_ALIGN.s,  // 453.5（SW #6 空舱位正上方）
    siloTipD: 29.7,                    // 舱位悬停臂头视觉 d（入舱前弹体中部 d=37.8，弹头 d=5.4 不越墙，尾喷口 d=70.2 对正舱口）
};

// 装填吊臂末端悬吊的待装填 BGM-109 战斧统一规格（全程不更换、不缩放、不脱钩）
// 1) 吊挂点始终位于弹体中部重心 (x_local = 0)，由中部承力抱箍+双侧吊耳+短人字吊索平衡承重。
// 2) 悬运/停放角：在岸电电缆基准角 (-90° 局部 / -51.88° 画面) 基础上略向屏幕左侧偏倾 9° -> 局部 -99° (画面 -60.88°)。
// 3) 入舱对齐角：与潜艇/岸电电缆严格平行 -> 局部 -90° (画面 -51.88°)。
// 4) 尺寸严格复用 TOMAHAWK_TROLLEY_POSE.scale (0.60 -> 全长 64.80px × 弹径 5.40px)。
export const EAST_CRANE_SUSPENDED_TOMAHAWK_POSE = {
    siloRow: EAST_SUB_CRANE_ALIGN.row,           // 'SW' 西南侧导弹排
    siloColIndex: EAST_SUB_CRANE_ALIGN.colIndex, // 5 (自西北端起第 6 号空筒)
    s: EAST_SUB_CRANE_ALIGN.s,                   // 453.5
    d: EAST_LOADING_CRANE_POSE.parkTipD + 8.1,   // 146.1（初始停放位弹体中部重心 d）
    hoverZ: 14.0,                                // 悬运高程（入舱时随下放平滑降低）
    tiltLeftDeg: 9.0,                            // 相对岸电电缆向屏幕左侧微倾 9°
    angleTilted: (-90 - 9.0) * Math.PI / 180,    // 局部 -99°（画面 -60.88°）
    angleAligned: -90 * Math.PI / 180,           // 局部 -90°（画面 -51.88°，与岸电电缆平行）
    angle: (-90 - 9.0) * Math.PI / 180,          // 默认停放角
    scale: TOMAHAWK_TROLLEY_POSE.scale,          // 0.60（全长 64.80px × 弹径 5.40px）
    ropeDropTravel: 8.1,                         // 悬运/停放时臂头滑轮至弹体中部重心垂距（与已定型吊具几何 1:1 一致）
    ropeDropDeepest: 33.7,                       // 最深入舱垂距（下放 25.6px：弹尾入筒 23.7px，中部抱箍中心 d=63.4 距筒心 8.7px / 距北外沿 2.5px，全程不进舱）
    hookToCgOffset: 3.7,                         // 主卸扣至弹体中部重心恒定垂距（人字吊索始终受力绷直）
    blockToHookOffset: 3.0,                      // 滑轮钩块顶至主卸扣恒定垂距
    variantIndex: 0,                             // 复用 TOMAHAWK_FULL_SPEC 第 0 号标准浅灰涂装
    seed: 709,
};

// 装填吊臂 48s 闭环时序表（严格锁死于 level7_test_submarine.js 干船坞 48s 周期，零漂移）：
//   注水 0.00..11.00s | 高水位 11.00..19.00s | 抽水 19.00..32.00s | 低水位干燥 32.00..48.00s
//   SW #6 舱门开：35.10..36.35s | SW #6 舱门关：44.12..45.32s | 下一次注水：48.00s (0.00s)
//   所有细节速度（警示灯频闪、阻尼摆动周期/衰减、重型回转角速度）严格保持原节奏，不做全局倍速。
export const EAST_LOADING_CRANE_CYCLE = {
    total: 48.0,
    warnStart: 28.50,      // 动作前 1.50s 警示灯双闪预警（位于抽水末段，螺旋桨已于 28.30s 停转）
    slewOutStart: 30.00,   // 抽水末段启动回转变幅，延续至干燥段舱盖开启期间，历时 6.35s（极角 42.39°，均速 6.68°/s，92% 匀速 6.95°/s）
    slewOutEnd: 36.35,     // 精准对准 SW #6 舱门完全打开瞬间 (36.35s)
    alignStart: 36.35,     // 到位后回正角度 -99° -> -90° 并彻底消摆，历时 0.80s
    alignEnd: 37.15,
    insertStart: 36.85,    // 角度接近 -90° (<-1.4°) 时平滑开始放绳入舱，37.15s 尾喷口正中穿过筒口不擦边，历时 3.50s
    insertEnd: 40.35,      // 最深入舱点（下放 25.60px，均速 7.31px/s，92% 匀速 7.62px/s；中部抱箍停在北外沿外 2.5px）
    dwellEnd: 40.70,       // 0.35s 液压换向短停顿
    extractStart: 40.70,   // 反向匀速抽出，历时 3.42s（上提 25.60px，均速 7.49px/s，92% 匀速 7.80px/s）
    extractEnd: 44.12,     // 精准于 SW #6 舱门开始关闭瞬间 (44.12s) 完全退出舱口 (insertDepth = 0)
    resetTiltStart: 44.12, // 舱门闭合期间同步恢复微左倾 -90° -> -99°，历时 1.20s
    resetTiltEnd: 45.32,   // 精准于 SW #6 舱门完全闭严瞬间 (45.32s) 恢复微左倾
    slewBackStart: 45.32,  // 舱门闭严瞬间立刻回撤，跨 48.00s 折返至 3.67s（历时 6.35s，与去程严格等时长等角速 6.68°/s 均速、6.95°/s 匀速）
    slewBackEnd: 3.67,     // 回到战斧车北侧初始停放位，警示灯熄灭（t=48.00s 注水开始时已回撤 42.2% / 17.9°，远离舱口）
    parkSettleEnd: 4.67,   // 停稳后 1.00s 余摆完全衰减并过渡回微幅环境呼吸摆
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

function drawGantryShadow(ctx, pose, dyn) {
    const cs = (dyn && dyn.centerS !== undefined) ? dyn.centerS : pose.centerS;
    const bridgeLeanS = (dyn && dyn.bridgeLeanS) || 0;
    const gShift = shadowShift(pose.girderZ);
    const leftS = cs - pose.wheelBaseHalf;
    const rightS = cs + pose.wheelBaseHalf;

    ctx.save();
    ctx.fillStyle = 'rgba(10, 7, 4, 0.36)';

    // 两侧立柱落地斜影（随实时 centerS 与极轻门架惯性倾角同步平移）
    [leftS, rightS].forEach((ls) => {
        ctx.beginPath();
        ctx.moveTo(ls - 3.5, RAIL_D_NORTH - 1);
        ctx.lineTo(ls + 3.5, RAIL_D_NORTH - 1);
        ctx.lineTo(ls + 3.5 + bridgeLeanS + gShift.ds, RAIL_D_SOUTH + 2 + gShift.dd);
        ctx.lineTo(ls - 3.5 + bridgeLeanS + gShift.ds, RAIL_D_SOUTH + 2 + gShift.dd);
        ctx.closePath();
        ctx.fill();
    });

    // 主梁及驾驶室在地面投下的整体投影（d 严格止于 ~166，绝不跨入蓝带 d=172）
    ctx.fillStyle = 'rgba(10, 7, 4, 0.30)';
    traceRoundRect(
        ctx,
        cs + bridgeLeanS - pose.girderHalfLen + gShift.ds,
        RAIL_D_NORTH - 2 + gShift.dd * 0.78,
        pose.girderHalfLen * 2,
        14,
        2
    );
    ctx.fill();
    ctx.restore();
}

// 1A. 行走机构底盘（沿 d=134 & d=146 双轨平动：8 只钢轮真实随行程滚转，电缆卷筒同步放/收缆，停稳即静）
function drawGantryTravelChassis(ctx, pose, dyn) {
    const cs = (dyn && dyn.centerS !== undefined) ? dyn.centerS : pose.centerS;
    const travelDisp = (dyn && dyn.travelDisp !== undefined) ? dyn.travelDisp : 0;
    const wb = pose.wheelBaseHalf; // 38
    const fl = pose.frameHalfLen;  // 46
    const leftS = cs - wb;
    const rightS = cs + wb;

    // 钢轮圆周滚转相位（与实际位移 travelDisp 严格 1:1 锁定，前进/倒退方向准确，停稳瞬间静止无打滑）
    const wheelPitch = 2.2;
    const wheelPhase = ((travelDisp * 0.85) % wheelPitch + wheelPitch) % wheelPitch;
    const reelPitch = 1.2;
    const reelPhase = ((travelDisp * 0.18) % reelPitch + reelPitch) % reelPitch;

    ctx.save();
    // 两侧平行于轨道的纵梁台车架（压在 d=134 与 d=146 两条钢轨正上方）
    [RAIL_D_NORTH, RAIL_D_SOUTH].forEach((rd) => {
        // 两端轮组暗铁轮体（每角双轮，直接咬合钢轨面）
        [leftS, rightS].forEach((ws) => {
            [-4.2, 4.2].forEach((off) => {
                const wx = ws + off;
                ctx.fillStyle = '#1d2228';
                ctx.strokeStyle = '#0c0f13';
                ctx.lineWidth = 0.7;
                ctx.fillRect(wx - 2.3, rd - 1.9, 4.6, 3.8);
                ctx.strokeRect(wx - 2.3, rd - 1.9, 4.6, 3.8);
                // 轮缘高光 + 真实滚转辐条/踏面刻度（仅在移动时按真实速度和方向滚动）
                ctx.fillStyle = '#64748b';
                ctx.fillRect(wx - 1.4, rd - 0.5, 2.8, 1.0);
                ctx.fillStyle = '#cbd5e1';
                for (let tx = -1.9 + wheelPhase; tx <= 1.9; tx += wheelPitch) {
                    ctx.fillRect(wx + tx - 0.3, rd - 1.55, 0.6, 3.1);
                }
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

        // 端头外伸缓冲支臂与防撞缓冲器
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

    // 西端南侧外挂电动电缆卷筒（连接轨道供电，卷筒缠缆纹随整车位移实时收放滚动）
    const reelS = leftS - 4.2;
    const reelD = RAIL_D_SOUTH + 3.2;
    ctx.fillStyle = '#2b3238';
    ctx.strokeStyle = '#101418';
    ctx.lineWidth = 0.8;
    traceRoundRect(ctx, reelS - 3.2, reelD - 2.4, 6.4, 4.8, 1.1);
    ctx.fill();
    ctx.stroke();
    // 卷筒上缠绕的黑缆纹（与位移锁步微滚）
    ctx.strokeStyle = '#111519';
    ctx.lineWidth = 0.7;
    for (let sx = reelS - 2.2 + reelPhase; sx <= reelS + 2.2; sx += reelPitch) {
        ctx.beginPath();
        ctx.moveTo(sx, reelD - 1.8);
        ctx.lineTo(sx, reelD + 1.8);
        ctx.stroke();
    }
    ctx.restore();
}

// 1B. 门架立柱、斜撑、主梁、爬梯、检修平台、驾驶室与四角行车警示灯（高程 z=0..26px）
function drawGantryBridgeStructure(ctx, pose, dyn) {
    const cs = (dyn && dyn.centerS !== undefined) ? dyn.centerS : pose.centerS;
    const bridgeLeanS = (dyn && dyn.bridgeLeanS) || 0;
    const warnPulse = (dyn && dyn.warnPulse) || 0;
    const topCs = cs + bridgeLeanS;
    const leftS = cs - pose.wheelBaseHalf;
    const rightS = cs + pose.wheelBaseHalf;
    const gShiftD = -OBLIQUE_K * pose.girderZ; // -7.28px
    const topNorthD = RAIL_D_NORTH + gShiftD;  // ~126.7
    const topSouthD = RAIL_D_SOUTH + gShiftD;  // ~138.7
    const midBridgeD = (topNorthD + topSouthD) * 0.5;

    ctx.save();

    // (1) 门架四根斜腿与A字侧向斜撑（先画远侧东北两腿，再画近侧西南两腿；立柱顶随起停惯性微倾 <=0.45px）
    const drawLegPair = (railD, topD, isSouth) => {
        // 门架主体斜腿改用干船坞铁锈红配色（深灰/黄黑安全件保持不变）
        const legColor = isSouth ? '#783320' : '#5c2617';
        const legHi = isSouth ? '#9a4830' : '#763321';
        const braceColor = isSouth ? '#3a424b' : '#2a3138';

        [leftS, rightS].forEach((ls, li) => {
            const inwardSign = li === 0 ? 1 : -1;
            const topFootS = ls + inwardSign * 3.5 + bridgeLeanS;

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
        const topFootS = ls + inwardSign * 3.5 + bridgeLeanS;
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
    ctx.lineTo(ladS + 3.2 + bridgeLeanS, topSouthD + 1.0);
    ctx.moveTo(ladS + 2.6, RAIL_D_SOUTH - 0.5);
    ctx.lineTo(ladS + 5.8 + bridgeLeanS, topSouthD + 1.0);
    ctx.stroke();
    ctx.strokeStyle = '#9aa5b1';
    ctx.lineWidth = 0.65;
    for (let r = 0.18; r <= 0.88; r += 0.17) {
        const rx = ladS + r * (3.2 + bridgeLeanS);
        const ry = (RAIL_D_SOUTH - 0.5) + r * (topSouthD + 1.5 - RAIL_D_SOUTH);
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx + 2.6, ry);
        ctx.stroke();
    }

    // (2) 双箱型主梁（Bridge Girders，跨长 96px）
    const gStart = topCs - pose.girderHalfLen;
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
    const topRightS = rightS + bridgeLeanS;
    ctx.strokeStyle = '#5a6572';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(topCs, festoonD);
    ctx.lineTo(topRightS - 4, festoonD);
    ctx.stroke();
    ctx.strokeStyle = '#101418';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    for (let fx = topCs + 9; fx < topRightS - 8; fx += 6.0) {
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
    const cabS = topRightS - 11;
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

    // (4) 龙门架四角行车警示灯（移动前预告双闪、行驶期间琥珀闪烁、停稳熄灭；零 shadowBlur，复用预烘焙光晕精灵）
    const glowAmber = warnPulse > 0.03 ? getSubGlowSprite(
        'crane_amber_beacon_v1',
        'rgba(255, 212, 92, 0.85)',
        'rgba(245, 142, 24, 0.34)',
        'rgba(217, 106, 12, 0)'
    ) : null;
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

        if (warnPulse > 0.03 && glowAmber) {
            ctx.fillStyle = `rgba(255, ${Math.round(176 + warnPulse * 62)}, ${Math.round(40 + warnPulse * 68)}, ${(0.58 + warnPulse * 0.42).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(lp.s, lp.d, 0.98, 0, Math.PI * 2);
            ctx.fill();

            const rad = 4.6 + warnPulse * 3.6;
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 0.16 + warnPulse * 0.34;
            ctx.drawImage(glowAmber, lp.s - rad, lp.d - rad, rad * 2, rad * 2);
            ctx.restore();
        }
    });

    ctx.restore();
}

// 1C. 起重小车、钢丝绳与空载吊钩组（随桥体同步平动；起停时吊钩带克制阻尼惯性微摆，巡航稳态）
function drawGantryTrolleyAndHook(ctx, pose, dyn) {
    const cs = (dyn && dyn.centerS !== undefined) ? dyn.centerS : pose.centerS;
    const bridgeLeanS = (dyn && dyn.bridgeLeanS) || 0;
    const trolleyLagS = (dyn && dyn.trolleyLagS) || 0;
    const hookSwayS = (dyn && dyn.hookSwayS) || 0;
    const travelHalf = pose.wheelBaseHalf - 10; // 小车运行半程 28px
    const trolleyS = cs + bridgeLeanS + trolleyLagS + (pose.trolleyRatio - 0.5) * 2 * travelHalf;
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

    // 5) 双股钢丝绳 + 空载吊钩滑轮组（起停时受惯性带动呈现克制阻尼摆动，巡航与停稳保持铅垂）
    const hxTop = drumX + drumW * 0.5;
    const ropeTopD = midD + 3.6;
    const ropeDropBase = pose.hookDrop * OBLIQUE_K + 1.4;
    const hxBot = hxTop + hookSwayS;
    // 随摆角极轻微抬升保持绳长守恒
    const swayLift = Math.min(0.85, (hookSwayS * hookSwayS) / (2 * Math.max(4.0, ropeDropBase + 4.0)));
    const hookBlockD = ropeTopD + ropeDropBase - swayLift;
    const hookTiltRad = Math.atan2(-hookSwayS, ropeDropBase + 4.5);

    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(hxTop - 1.3, ropeTopD);
    ctx.lineTo(hxBot - 1.3, hookBlockD);
    ctx.moveTo(hxTop + 1.3, ropeTopD);
    ctx.lineTo(hxBot + 1.3, hookBlockD);
    ctx.stroke();

    // 滑轮钩组壳体（黑黄警戒条纹 + 锻钢空吊钩，随微摆自然偏转）
    ctx.save();
    ctx.translate(hxBot, hookBlockD);
    if (Math.abs(hookTiltRad) > 0.002) ctx.rotate(hookTiltRad);
    ctx.fillStyle = '#9e7c2f';
    ctx.strokeStyle = '#14110b';
    ctx.lineWidth = 0.7;
    ctx.fillRect(-2.4, 0, 4.8, 3.6);
    ctx.strokeRect(-2.4, 0, 4.8, 3.6);
    ctx.fillStyle = '#1b1f24';
    ctx.fillRect(-0.8, 0.4, 1.6, 2.8);

    // 锻钢空钩钩弯（无导弹、无吊索）
    ctx.strokeStyle = '#586470';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.arc(0, 5.1, 1.6, -Math.PI * 0.35, Math.PI * 1.15, false);
    ctx.stroke();
    ctx.restore();

    ctx.restore();
}

function drawGantryCraneBodyDynamic(ctx, pose, dyn) {
    drawGantryTravelChassis(ctx, pose, dyn);
    drawGantryBridgeStructure(ctx, pose, dyn);
    drawGantryTrolleyAndHook(ctx, pose, dyn);
}

// =========================================================================
// 二、装填吊臂本体（固定底座静态 2x 烘焙 + 上车/主臂/吊具/战斧/警示灯/入舱导向块 60s 周期联动）
// =========================================================================

function clamp01(v) {
    return v <= 0 ? 0 : (v >= 1 ? 1 : v);
}

function smoothstep01(t) {
    const u = clamp01(t);
    return u * u * (3 - 2 * u);
}

// C2 重型液压梯形加减速曲线（起步缓冲 -> 匀速重型巡航 -> 末段沉稳收刹，无机械抽搐）
function easeHeavyHydraulic(t, accelFrac = 0.25, decelFrac = 0.28) {
    const u = clamp01(t);
    if (u <= 0) return 0;
    if (u >= 1) return 1;
    const a = accelFrac;
    const b = decelFrac;
    const vCruise = 1 / (1 - 0.5 * a - 0.5 * b);
    if (u < a) {
        const s = u / a;
        return vCruise * a * (0.5 * s * s * s * (2 - s));
    }
    if (u <= 1 - b) {
        return vCruise * (0.5 * a + (u - a));
    }
    const r = (1 - u) / b;
    return 1 - vCruise * b * (0.5 * r * r * r * (2 - r));
}

// 解析版 C2 重型液压梯形加减速曲线（同时返回位移 pos ∈ [0,1]、速度 vel >= 0、归一化加速度 accelNorm ∈ [-1,1]）
function easeHeavyHydraulicKinematics(t, accelFrac = 0.25, decelFrac = 0.28) {
    const u = clamp01(t);
    if (u <= 0) return { pos: 0, vel: 0, accelNorm: 0 };
    if (u >= 1) return { pos: 1, vel: 0, accelNorm: 0 };
    const a = accelFrac;
    const b = decelFrac;
    const vCruise = 1 / (1 - 0.5 * a - 0.5 * b);
    const maxAccA = 1.5 * vCruise / a;
    const maxAccB = 1.5 * vCruise / b;
    if (u < a) {
        const s = u / a;
        const pos = vCruise * a * (0.5 * s * s * s * (2 - s));
        const vel = vCruise * s * s * (3 - 2 * s);
        const acc = (vCruise / a) * 6 * s * (1 - s);
        return { pos, vel, accelNorm: acc / maxAccA };
    }
    if (u <= 1 - b) {
        return {
            pos: vCruise * (0.5 * a + (u - a)),
            vel: vCruise,
            accelNorm: 0,
        };
    }
    const r = (1 - u) / b;
    const pos = 1 - vCruise * b * (0.5 * r * r * r * (2 - r));
    const vel = vCruise * r * r * (3 - 2 * r);
    const acc = -(vCruise / b) * 6 * r * (1 - r);
    return { pos, vel, accelNorm: acc / maxAccB };
}

// 与潜艇警示灯同频的双闪脉冲（用于动作前预告）
function getDoubleFlashPulse(localT, dur) {
    if (localT < 0 || localT > dur) return 0;
    const env = Math.sin(Math.PI * Math.min(1, localT / Math.max(0.01, dur)));
    const phase = (localT % 0.72) / 0.72;
    const p1 = phase < 0.22 ? Math.sin((phase / 0.22) * Math.PI) : 0;
    const p2 = (phase >= 0.30 && phase < 0.52) ? Math.sin(((phase - 0.30) / 0.22) * Math.PI) : 0;
    return Math.max(p1, p2) * (0.35 + 0.65 * Math.pow(env, 0.35));
}

// 三叉戟小车同步行进运动学状态（严格锁死于装填吊臂四时点 T0/T1/T2/T3，无独立计时器，多轮零漂移）
//   T0 = 30.00s (slewOutStart) -> T1 = 36.35s (slewOutEnd)   去程 6.35s，与吊臂同起同停（92% 纯匀速）
//   T1 = 36.35s -> T2 = 45.32s (slewBackStart)               目标位静停 8.97s（导弹装填/抽出期间）
//   T2 = 45.32s -> T3 =  3.67s (slewBackEnd, 跨 48s 折返)     回程 6.35s，与吊臂同起同停（92% 纯匀速，去回等速）
//   T3 =  3.67s -> T0 = 30.00s                                起始位静停 26.33s
export function getEastDockSyncTraverseState(time, opsState) {
    const C = EAST_LOADING_CRANE_CYCLE;
    const cycleT = (opsState && opsState.cycleT !== undefined)
        ? opsState.cycleT
        : (((time % C.total) + C.total) % C.total);

    const T0 = C.slewOutStart;   // 30.00s
    const T1 = C.slewOutEnd;     // 36.35s
    const T2 = C.slewBackStart;  // 45.32s
    const T3 = C.slewBackEnd;    //  3.67s
    const outDur = T1 - T0;      // 6.35s
    const retDur = (C.total - T2) + T3; // 6.35s
    const outWarnStart = C.warnStart;   // 28.50s (1.50s 预告)
    const retWarnStart = C.resetTiltStart; // 44.12s (1.20s 预告)
    const RAMP_FRAC = 0.04;      // 每端仅 4% (0.254s) 柔顺启停过渡，92% 行程全程匀速，不顶高中段速度

    const inReturnWrap = (cycleT >= T2 || cycleT < T3);
    let stage = 'parked_start';
    let progress = 0;         // 0 = 初始位, 1 = 目标位
    let signedVel = 0;        // 正 = 驶向目标位, 负 = 驶回初始位
    let signedAccelNorm = 0;  // 沿 progress 方向的归一化加速度 [-1, +1]
    let settleRing = 0;       // 停稳后 1.05s 阻尼余振（用于车身悬挂轻复原）
    let warnPulse = 0;        // 警示灯亮度 [0, 1]（移动前预告双闪 + 移动期脉冲 + 停稳熄灭）
    let isMoving = false;

    if (cycleT >= T0 && cycleT < T1) {
        stage = 'outbound';
        isMoving = true;
        const u = clamp01((cycleT - T0) / outDur);
        const k = easeHeavyHydraulicKinematics(u, RAMP_FRAC, RAMP_FRAC);
        progress = k.pos;
        signedVel = k.vel / outDur;
        signedAccelNorm = k.accelNorm;
        const w = 0.5 + 0.5 * Math.sin(time * 7.2);
        warnPulse = 0.36 + 0.64 * w * w;
    } else if (cycleT >= T1 && cycleT < T2) {
        stage = 'parked_dest';
        progress = 1;
        // 停稳后 1.05s 内克制阻尼收束余振（反向制动后轻回摆）
        const dtStop = cycleT - T1;
        if (dtStop >= 0 && dtStop < 1.05) {
            const env = Math.exp(-3.1 * dtStop) * (1 - smoothstep01(dtStop / 1.05));
            settleRing = Math.sin(dtStop * 6.2) * env;
        }
        if (cycleT >= retWarnStart) {
            stage = 'pre_warn_return';
            warnPulse = getDoubleFlashPulse(cycleT - retWarnStart, T2 - retWarnStart);
        }
    } else if (inReturnWrap) {
        stage = 'return';
        isMoving = true;
        const elapsed = (cycleT >= T2) ? (cycleT - T2) : (cycleT + (C.total - T2));
        const u = clamp01(elapsed / retDur);
        const k = easeHeavyHydraulicKinematics(u, RAMP_FRAC, RAMP_FRAC);
        progress = 1 - k.pos;
        signedVel = -k.vel / retDur;
        signedAccelNorm = -k.accelNorm;
        const w = 0.5 + 0.5 * Math.sin(time * 7.2);
        warnPulse = 0.36 + 0.64 * w * w;
    } else {
        stage = 'parked_start';
        progress = 0;
        const dtStop = cycleT - T3;
        if (dtStop >= 0 && dtStop < 1.05) {
            const env = Math.exp(-3.1 * dtStop) * (1 - smoothstep01(dtStop / 1.05));
            settleRing = -Math.sin(dtStop * 6.2) * env;
        }
        if (cycleT >= outWarnStart && cycleT < T0) {
            stage = 'pre_warn_out';
            warnPulse = getDoubleFlashPulse(cycleT - outWarnStart, T0 - outWarnStart);
        }
    }

    return {
        cycleT,
        stage,
        isMoving,
        progress,
        signedVel,
        signedAccelNorm,
        settleRing,
        warnPulse,
        T0,
        T1,
        T2,
        T3,
    };
}

// 龙门吊实时动态状态（独立于吊运中间节点，按吊运总时长平分去回两半：
//   出发 = 吊臂开始转动 T0 (30.00s)；归位 = 吊臂回到初始位 T3 (2.50s, 跨 48s 折返)；总时长 20.50s。
//   去程 10.25s (30.00..40.25s, s=542.0 -> 262.0) 匀速倒车；
//   t=40.25s 抵达终点瞬间直接折返（不停留、警示灯不熄灭）；
//   回程 10.25s (40.25..48.00..2.50s, s=262.0 -> 542.0) 同速返回；
//   两端与折返点仅施极短 0.41s (4%) 柔顺过渡防止猛窜，92% 行程全程纯匀速 28.46px/s，多轮零漂移）
export function getGantryCraneCycleState(time, opsState) {
    const C = EAST_LOADING_CRANE_CYCLE;
    const P = EAST_GANTRY_PARK_POSE;
    const cycleT = (opsState && opsState.cycleT !== undefined)
        ? opsState.cycleT
        : (((time % C.total) + C.total) % C.total);

    const startT = C.slewOutStart;                       // 30.00s（与装填吊臂同起）
    const endT = C.slewBackEnd;                          //  2.50s（跨 48s 与吊臂同归）
    const totalRunDur = (C.total - startT) + endT;       // 20.50s（吊运整轮总时长）
    const halfDur = totalRunDur * 0.5;                   // 10.25s（去程 = 回程 = 10.25s）
    const turnT = (startT + halfDur) % C.total;          // 40.25s（直接折返，不停留）
    const warnStart = C.warnStart;                       // 28.50s（出发前 1.50s 双闪预告）
    const RAMP_FRAC = 0.04;                              // 每端仅 4% (0.41s) 柔顺启停/折返过渡，不顶高中段巡航速度

    const inRunWrap = (cycleT >= startT || cycleT < endT);
    const deltaS = P.destCenterS - P.startCenterS;       // -280.0 px (去程沿 -s 倒车)
    const dirSign = deltaS >= 0 ? 1 : -1;

    let stage = 'parked_start';
    let isMoving = false;
    let progress = 0;         // 0 = 初始位 (542.0), 1 = 终点位 (262.0)
    let signedVel = 0;        // 正 = 驶向终点, 负 = 驶回初始位
    let signedAccelNorm = 0;  // 沿 progress 方向归一化加速度 [-1, +1]
    let settleRing = 0;       // 启/折/停后的克制阻尼余摆
    let warnPulse = 0;        // 警示灯亮度 [0, 1]（出发前预告 + 全程连续闪烁含折返点 + 归位停稳熄灭）

    if (inRunWrap) {
        isMoving = true;
        const elapsed = (cycleT >= startT) ? (cycleT - startT) : (cycleT + (C.total - startT));
        // 全程移动中（含 t=40.25s 折返瞬间）保持连续琥珀闪烁，绝不熄灭再亮
        const w = 0.5 + 0.5 * Math.sin(time * 7.2);
        warnPulse = 0.36 + 0.64 * w * w;

        if (elapsed < halfDur) {
            stage = 'outbound';
            const u = clamp01(elapsed / halfDur);
            const k = easeHeavyHydraulicKinematics(u, RAMP_FRAC, RAMP_FRAC);
            progress = k.pos;
            signedVel = k.vel / halfDur;
            signedAccelNorm = k.accelNorm;
            // 起步加速结束 (0.41s) 后极轻阻尼收束，随后 9s+ 匀速段完全稳态
            const dtAfterStart = elapsed - halfDur * RAMP_FRAC;
            if (dtAfterStart > 0 && dtAfterStart < 0.95) {
                const env = Math.exp(-3.4 * dtAfterStart) * (1 - smoothstep01(dtAfterStart / 0.95));
                settleRing = -Math.sin(dtAfterStart * 6.0) * env * 0.55;
            }
        } else {
            stage = 'return';
            const retElapsed = elapsed - halfDur;
            const u = clamp01(retElapsed / halfDur);
            const k = easeHeavyHydraulicKinematics(u, RAMP_FRAC, RAMP_FRAC);
            progress = 1 - k.pos;
            signedVel = -k.vel / halfDur;
            signedAccelNorm = -k.accelNorm;
            // 折返反向加速结束 (0.41s) 后极轻阻尼收束，随后 9s+ 匀速段完全稳态
            const dtAfterTurn = retElapsed - halfDur * RAMP_FRAC;
            if (dtAfterTurn > 0 && dtAfterTurn < 1.05) {
                const env = Math.exp(-3.2 * dtAfterTurn) * (1 - smoothstep01(dtAfterTurn / 1.05));
                settleRing = Math.sin(dtAfterTurn * 6.0) * env * 0.72;
            }
        }
    } else {
        stage = 'parked_start';
        progress = 0;
        // 归位停稳 (t=2.50s) 后 1.05s 内阻尼收束余摆，警示灯立即熄灭
        const dtStop = cycleT - endT;
        if (dtStop >= 0 && dtStop < 1.05) {
            const env = Math.exp(-3.1 * dtStop) * (1 - smoothstep01(dtStop / 1.05));
            settleRing = -Math.sin(dtStop * 6.2) * env;
        }
        if (cycleT >= warnStart && cycleT < startT) {
            stage = 'pre_warn_out';
            warnPulse = getDoubleFlashPulse(cycleT - warnStart, startT - warnStart);
        }
    }

    const centerS = P.startCenterS + deltaS * progress;
    const travelDisp = centerS - P.startCenterS;

    // 沿世界 +s 方向的归一化加速度（去程加速向左 < 0，折返减速+反向加速向右 > 0，归位刹车向左 < 0）
    const accelS = dirSign * signedAccelNorm;
    const settleS = dirSign * settleRing;

    // 1) 门架重型钢构起停/折返惯性微倾（克制 <=0.36px，沉稳无弹簧感）
    const bridgeLeanS = Math.max(-0.38, Math.min(0.38, -accelS * 0.30 - settleS * 0.12));
    // 2) 桥上起重小车极轻弹性滞后（<=0.65px）
    const trolleyLagS = Math.max(-0.68, Math.min(0.68, -accelS * 0.48 - settleS * 0.22));
    // 3) 悬吊空钩阻尼微摆（起停与折返惯性滞后 <=2.6px，匀速巡航段稳态归零）
    const hookSwayS = Math.max(-2.7, Math.min(2.7, -accelS * 2.25 - settleS * 1.25));

    return {
        cycleT,
        stage,
        isMoving,
        progress,
        signedVel,
        signedAccelNorm,
        settleRing,
        warnPulse,
        startT,
        turnT,
        endT,
        totalRunDur,
        halfDur,
        centerS,
        travelDisp,
        accelS,
        bridgeLeanS,
        trolleyLagS,
        hookSwayS,
    };
}

function getLoadingCraneBasePivot(pose) {
    return {
        s: pose.baseS,
        d: pose.baseD - OBLIQUE_K * pose.baseZ,
    };
}

// 预计算停放态与 SW #6 悬停态的极坐标（绕回转支承 pivotVis 平滑回转+变幅，不走直线切角）
function getLoadingCraneEndpoints(pose) {
    const pv = getLoadingCraneBasePivot(pose);
    const dxP = pose.parkTipS - pv.s;
    const dyP = pose.parkTipD - pv.d;
    const dxS = pose.siloTipS - pv.s;
    const dyS = pose.siloTipD - pv.d;
    return {
        pivotVis: pv,
        parkAng: Math.atan2(dyP, dxP),
        parkLen: Math.hypot(dxP, dyP),
        siloAng: Math.atan2(dyS, dxS),
        siloLen: Math.hypot(dxS, dyS),
    };
}

const CRANE_ENDPOINTS = getLoadingCraneEndpoints(EAST_LOADING_CRANE_POSE);

// 根据与潜艇共享的全局时钟 time 及 getDrydockWaterState(time)，确定性求算装填吊臂全套运动状态
export function getLoadingCraneCycleState(time, opsState) {
    const C = EAST_LOADING_CRANE_CYCLE;
    const P = EAST_CRANE_SUSPENDED_TOMAHAWK_POSE;
    const E = CRANE_ENDPOINTS;

    const cycleT = (opsState && opsState.cycleT !== undefined)
        ? opsState.cycleT
        : (((time % C.total) + C.total) % C.total);
    const hullSinkD = (opsState && opsState.hullSinkD !== undefined) ? opsState.hullSinkD : 0;
    const sw6Open = (opsState && opsState.missileOpenSW) ? (opsState.missileOpenSW[P.siloColIndex] || 0) : 0;

    const siloS = EAST_SUB_CRANE_ALIGN.s;
    const siloD = EAST_SUB_CRANE_ALIGN.d + hullSinkD; // 低水位期 70.5 + 1.60 = 72.10

    // 1) 回转与变幅进度 slewFrac: 0 = 战斧车北侧停放位, 1 = SW #6 发射筒正上方
    let slewFrac = 0;
    let stage = 'parked';
    let hydActive = 0;
    let hoistVel = 0; // 正=下放放绳，负=上提收绳

    const inReturnWrap = (cycleT >= C.slewBackStart || cycleT < C.slewBackEnd);
    const returnDur = (C.total - C.slewBackStart) + C.slewBackEnd; // 6.35s（与去程严格等时长等角速）
    const CONST_RAMP = 0.04; // 每端仅 4% 柔顺启停过渡，92% 行程全程纯匀速，不顶高中段速度

    if (cycleT >= C.warnStart && cycleT < C.slewOutStart) {
        stage = 'pre_warn';
        slewFrac = 0;
    } else if (cycleT >= C.slewOutStart && cycleT < C.slewOutEnd) {
        stage = 'slew_out';
        const u = (cycleT - C.slewOutStart) / (C.slewOutEnd - C.slewOutStart);
        slewFrac = easeHeavyHydraulic(u, CONST_RAMP, CONST_RAMP);
        hydActive = Math.sin(Math.PI * clamp01(u));
    } else if (cycleT >= C.slewOutEnd && cycleT < C.slewBackStart) {
        slewFrac = 1;
        if (cycleT < C.insertStart) stage = 'align';
        else if (cycleT < C.insertEnd) stage = 'insert';
        else if (cycleT < C.dwellEnd) stage = 'dwell';
        else if (cycleT < C.extractEnd) stage = 'extract';
        else stage = 'reset_tilt';
    } else if (inReturnWrap) {
        stage = 'slew_back';
        const elapsed = (cycleT >= C.slewBackStart)
            ? (cycleT - C.slewBackStart)
            : (cycleT + (C.total - C.slewBackStart));
        const u = clamp01(elapsed / returnDur);
        slewFrac = 1 - easeHeavyHydraulic(u, CONST_RAMP, CONST_RAMP);
        hydActive = Math.sin(Math.PI * u);
    } else {
        stage = 'parked';
        slewFrac = 0;
    }

    const slewAng = E.parkAng + (E.siloAng - E.parkAng) * slewFrac;
    const boomLen = E.parkLen + (E.siloLen - E.parkLen) * slewFrac;
    const tipVis = {
        s: E.pivotVis.s + Math.cos(slewAng) * boomLen,
        d: E.pivotVis.d + Math.sin(slewAng) * boomLen,
    };

    // 2) 起升放绳/收绳行程 payoutFrac: 0 = 悬运位 (ropeDrop=8.1), 1 = 最深入舱位 (ropeDrop=33.7)
    //    保持原装填 (3.50s) / 抽出 (3.42s) 时长与 25.60px 距离不变，两端仅 4% (0.14s) 柔顺启停，92% 行程全程纯匀速
    let payoutFrac = 0;
    if (cycleT >= C.insertStart && cycleT < C.insertEnd) {
        const u = (cycleT - C.insertStart) / (C.insertEnd - C.insertStart);
        payoutFrac = easeHeavyHydraulic(u, CONST_RAMP, CONST_RAMP);
        hoistVel = 1.0 * Math.sin(Math.PI * clamp01(u));
        hydActive = Math.max(hydActive, 0.45 * hoistVel);
    } else if (cycleT >= C.insertEnd && cycleT < C.dwellEnd) {
        payoutFrac = 1;
        hoistVel = 0;
    } else if (cycleT >= C.extractStart && cycleT < C.extractEnd) {
        const u = (cycleT - C.extractStart) / (C.extractEnd - C.extractStart);
        payoutFrac = 1 - easeHeavyHydraulic(u, CONST_RAMP, CONST_RAMP);
        hoistVel = -1.0 * Math.sin(Math.PI * clamp01(u));
        hydActive = Math.max(hydActive, 0.45 * Math.abs(hoistVel));
    }

    const ropeDrop = P.ropeDropTravel + (P.ropeDropDeepest - P.ropeDropTravel) * payoutFrac;
    const payoutPx = ropeDrop - P.ropeDropTravel;

    // 3) 弹体基准姿态角：停放/悬运为微左倾 -99°；到位后平滑回正至与岸电电缆平行 -90°；抽出后随舱门关闭恢复 -99°
    let alignFrac = 0;
    if (cycleT >= C.alignStart && cycleT < C.alignEnd) {
        alignFrac = smoothstep01((cycleT - C.alignStart) / (C.alignEnd - C.alignStart));
    } else if (cycleT >= C.alignEnd && cycleT < C.resetTiltStart) {
        alignFrac = 1;
    } else if (cycleT >= C.resetTiltStart && cycleT < C.resetTiltEnd) {
        alignFrac = 1 - smoothstep01((cycleT - C.resetTiltStart) / (C.resetTiltEnd - C.resetTiltStart));
    }
    const baseMissileAngle = P.angleTilted + (P.angleAligned - P.angleTilted) * alignFrac;

    // 4) 克制的阻尼微摆（起停惯性滞后 <= 1.9°；摆动角频率 1.50 rad/s 与阻尼衰减率 0.55/s 直接以真实秒 dt 驱动，与总周期解耦；
    //    入舱与抽出期绝对归零 0.00° 保证对中无晃动；停放期仅 ±0.22° 环境微呼吸）
    const DEG = Math.PI / 180;
    const SWAY_OMEGA = 1.50; // rad/s（真实物理摆频，周期 ~4.19s，不随总周期倍速）
    const SWAY_DECAY = 0.55; // 1/s（真实阻尼衰减速率，不随总周期倍速）
    let swayDeg = 0;
    if (stage === 'slew_out') {
        const dt = Math.max(0, cycleT - C.slewOutStart);
        const dur = C.slewOutEnd - C.slewOutStart;
        const u = clamp01(dt / dur);
        const accelKick = u < 0.36 ? Math.sin((u / 0.36) * Math.PI) * 1.85 : 0;
        const decelKick = u > 0.64 ? -Math.sin(((u - 0.64) / 0.36) * Math.PI) * 1.55 : 0;
        const ring = Math.exp(-SWAY_DECAY * dt) * Math.sin(dt * SWAY_OMEGA) * 0.45;
        // 末段保留约 -0.75° 惯性余摆，无缝移交至 align 段阻尼消尽
        const endResidual = smoothstep01((u - 0.72) / 0.28) * (-0.75);
        swayDeg = accelKick + decelKick + ring + endResidual * (1 - Math.abs(decelKick) / 2.2);
    } else if (cycleT >= C.alignStart && cycleT < C.alignEnd) {
        const dt = Math.max(0, cycleT - C.alignStart);
        const u = clamp01(dt / (C.alignEnd - C.alignStart));
        const damp = (1 - smoothstep01(u));
        swayDeg = -0.75 * damp * damp * Math.cos(dt * 5.89); // 0.80s 末恰好完成 1.5*PI 收束
    } else if (cycleT >= C.alignEnd && cycleT < C.slewBackStart) {
        // 入舱、换向、抽出、回倾期间由索具与导向块严格稳态定位，绝对零晃动
        swayDeg = 0;
    } else if (stage === 'slew_back') {
        const elapsed = (cycleT >= C.slewBackStart)
            ? (cycleT - C.slewBackStart)
            : (cycleT + (C.total - C.slewBackStart));
        const u = clamp01(elapsed / returnDur);
        const accelKick = u < 0.36 ? -Math.sin((u / 0.36) * Math.PI) * 1.90 : 0;
        const decelKick = u > 0.64 ? Math.sin(((u - 0.64) / 0.36) * Math.PI) * 1.45 : 0;
        const ring = Math.exp(-SWAY_DECAY * elapsed) * Math.sin(elapsed * SWAY_OMEGA) * 0.40;
        const endResidual = smoothstep01((u - 0.74) / 0.26) * 0.55;
        swayDeg = accelKick + decelKick + ring + endResidual * (1 - Math.abs(decelKick) / 2.2);
    } else {
        // 停放与预警期：回撤刚停稳后 1.0s 内阻尼收束，随后仅保留几乎察觉不到的环境微呼吸；动作前 0.5s 刹车锁定平滑归零
        const ambient = 0.20 * Math.sin(time * 0.92) + 0.06 * Math.sin(time * 2.07 + 1.1);
        if (cycleT >= C.slewBackEnd && cycleT < C.parkSettleEnd) {
            const dt = Math.max(0, cycleT - C.slewBackEnd);
            const u = clamp01(dt / (C.parkSettleEnd - C.slewBackEnd));
            const settle = (1 - smoothstep01(u));
            swayDeg = 0.55 * settle * settle * Math.cos(dt * 5.03) + ambient * smoothstep01(u);
        } else if (cycleT >= C.slewOutStart - 0.5 && cycleT < C.slewOutStart) {
            const fadeOut = 1 - smoothstep01((cycleT - (C.slewOutStart - 0.5)) / 0.5);
            swayDeg = ambient * fadeOut;
        } else {
            swayDeg = ambient;
        }
    }

    const missileAngle = baseMissileAngle + swayDeg * DEG;

    // 5) 弹体、吊钩、滑轮块与入舱深度几何
    // 阻尼微摆带动重心沿横向极轻微摆移 (L_eff ≈ 6.5px -> 最大横向偏摆 < 0.22px，视觉紧致)
    const swayOffsetS = Math.sin(swayDeg * DEG) * 6.5;
    const missileS = tipVis.s + swayOffsetS;
    const missileD = tipVis.d + ropeDrop;
    const hookEyeD = missileD - P.hookToCgOffset;
    const blockTopD = hookEyeD - P.blockToHookOffset;

    const halfMissileLen = 54.0 * P.scale; // 32.40px
    const tailD = missileD - Math.sin(missileAngle) * halfMissileLen; // angle=-90° -> sin=-1 -> missileD + 32.40
    const insertDepth = (slewFrac > 0.995 && payoutFrac > 0)
        ? Math.max(0, tailD - siloD)
        : 0;
    const clipInSilo = (slewFrac > 0.995 && sw6Open > 0.85 && payoutFrac > 0.0005);

    // 相对甲板有效悬空高程（供西北光源实时投影使用，随入舱平滑压低）
    const effectiveHoverZ = Math.max(2.6, P.hoverZ - payoutPx * 0.42);

    // 6) 功能性动态效果状态量
    // (a) 警示旋转琥珀灯：动作前 1.5s 双闪预告；全程动作期旋转频闪；停稳后熄灭
    let beaconPulse = 0;
    let beaconRotAng = (time * 5.2) % (Math.PI * 2);
    if (stage === 'pre_warn') {
        beaconPulse = getDoubleFlashPulse(cycleT - C.warnStart, C.slewOutStart - C.warnStart);
    } else if (stage !== 'parked') {
        const rotWave = 0.5 + 0.5 * Math.sin(time * 7.8);
        beaconPulse = 0.42 + 0.58 * rotWave * rotWave;
    }

    // (b) 控制台仪表活跃度 & 绞车卷筒转动相位 & 液压微振
    const consoleActive = (stage === 'parked') ? 0 : (stage === 'pre_warn' ? 0.55 : 1.0);
    const winchPhase = payoutPx * 0.65; // 与真实放绳/收绳位移线性锁定，停住时立即静止
    const hydVib = hydActive > 0.05 ? Math.sin(time * 52.0) * 0.16 * hydActive : 0;

    // (c) SW #6 敞开舱口导向滚轮夹紧进度（仅在 SW #6 舱门打开 > 0.85 时显现，入舱对正时向内贴合 1.3px，抽出后于关门前松开）
    let guideClamp = 0;
    if (sw6Open > 0.85 && slewFrac > 0.98) {
        if (cycleT >= C.alignStart && cycleT < C.alignEnd) {
            guideClamp = smoothstep01((cycleT - C.alignStart) / (C.alignEnd - C.alignStart));
        } else if (cycleT >= C.alignEnd && cycleT < C.extractEnd) {
            guideClamp = 1;
        } else if (cycleT >= C.extractEnd && cycleT < C.resetTiltEnd) {
            guideClamp = 1 - smoothstep01((cycleT - C.extractEnd) / 0.55);
        }
    }

    return {
        cycleT,
        stage,
        pivotVis: E.pivotVis,
        tipVis,
        slewAng,
        boomLen,
        slewFrac,
        luffRatio: slewFrac,
        payoutFrac,
        payoutPx,
        ropeDrop,
        hoistVel,
        hydActive,
        hydVib,
        winchPhase,
        beaconPulse,
        beaconRotAng,
        consoleActive,
        sw6Open,
        guideClamp,
        siloS,
        siloD,
        clipInSilo,
        insertDepth,
        payload: {
            s: missileS,
            d: missileD,
            hookS: tipVis.s,
            hookEyeD,
            blockTopD,
            hoverZ: effectiveHoverZ,
            angle: missileAngle,
            scale: P.scale,
            variantIndex: P.variantIndex,
            seed: P.seed,
            insertDepth,
            clipInSilo,
            siloS,
            siloD,
            tailD,
            swayDeg,
        },
    };
}

// 静态部分：固定基座地影（与底座一起 2x 烘焙进静态缓存）
function drawLoadingCranePedestalShadow(ctx, pose) {
    ctx.save();
    ctx.fillStyle = 'rgba(10, 7, 4, 0.38)';
    ctx.beginPath();
    ctx.ellipse(pose.baseS + 3.5, pose.baseD + 5.5, 13.5, 10.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

// 动态部分：随主臂实时回转变幅更新的主臂投影（零 shadowBlur）
function drawLoadingCraneBoomShadow(ctx, pose, state) {
    const bSh = shadowShift(pose.baseZ);
    const tSh = shadowShift(pose.tipZ);
    const tipGroundBaseD = state.tipVis.d + OBLIQUE_K * (pose.tipZ - pose.hookDeckZ);
    const pGround = { s: pose.baseS + bSh.ds * 0.8, d: pose.baseD + bSh.dd * 0.8 };
    const tGround = { s: state.tipVis.s + tSh.ds, d: tipGroundBaseD + tSh.dd };

    ctx.save();
    ctx.strokeStyle = 'rgba(10, 12, 10, 0.28)';
    ctx.lineWidth = 6.0;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pGround.s, pGround.d);
    ctx.lineTo(tGround.s, tGround.d);
    ctx.stroke();
    ctx.restore();
}

// 2S. 悬吊战斧及吊索实时投影（沿西北光源 shadowShift(z)，随入舱高度降低与入筒截断，地下部分不投甲板影，零 shadowBlur）
function drawSuspendedTomahawkShadow(ctx, pose, state) {
    const payload = state.payload;
    if (!payload) return;

    const mSh = shadowShift(payload.hoverZ);
    const tSh = shadowShift(pose.tipZ);
    const tipGroundBaseD = state.tipVis.d + OBLIQUE_K * (pose.tipZ - pose.hookDeckZ);
    const tipGroundS = state.tipVis.s + tSh.ds;
    const tipGroundD = tipGroundBaseD + tSh.dd;
    const shCx = payload.s + mSh.ds;
    const shCy = payload.d + mSh.dd;

    // 已经进入发射筒内的弹尾部分不再向甲板投射阴影，露出部分实时缩短
    const cutLocal = Math.min(92.0, payload.insertDepth / payload.scale);
    const tailXOuter = -54.8 + cutLocal;
    const tailXInner = -53.6 + cutLocal;

    ctx.save();
    // 吊索光路投影（自臂头落地影连向弹体中部重心投影）
    ctx.strokeStyle = 'rgba(6, 9, 12, 0.20)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(tipGroundS, tipGroundD);
    ctx.lineTo(shCx, shCy);
    ctx.stroke();

    // 悬吊战斧本体投影（随实时角度与入舱剩余露出长度变化）
    ctx.translate(shCx, shCy);
    if (payload.angle) ctx.rotate(payload.angle);
    ctx.scale(payload.scale, payload.scale);

    // 柔和半影外圈（悬空越高半影略淡，低近甲板时阴影更收紧）
    const heightNorm = clamp01(payload.hoverZ / 14.0);
    ctx.fillStyle = `rgba(5, 8, 12, ${(0.16 + (1 - heightNorm) * 0.08).toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(tailXOuter, -5.0);
    ctx.lineTo(43.5, -5.3);
    ctx.bezierCurveTo(49.5, -5.3, 55.2, -3.2, 55.4, 0);
    ctx.bezierCurveTo(55.2, 3.2, 49.5, 5.3, 43.5, 5.3);
    ctx.lineTo(tailXOuter, 5.0);
    ctx.closePath();
    ctx.fill();

    // 核心实影
    ctx.fillStyle = `rgba(5, 8, 12, ${(0.32 + (1 - heightNorm) * 0.10).toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(tailXInner, -4.3);
    ctx.lineTo(43.2, -4.5);
    ctx.bezierCurveTo(48.8, -4.5, 53.9, -2.7, 54.0, 0);
    ctx.bezierCurveTo(53.9, 2.7, 48.8, 4.5, 43.2, 4.5);
    ctx.lineTo(tailXInner, 4.3);
    ctx.closePath();
    ctx.fill();

    // 弹体中部重心承力抱箍微影 (x = 0，始终在舱口外故始终投影)
    if (tailXInner < -4.0) {
        ctx.fillStyle = 'rgba(5, 8, 12, 0.26)';
        ctx.fillRect(-4.0, -6.0, 8.0, 12.0);
    }

    ctx.restore();
}

// 2A. 固定基座与回转支承环（2x 静态烘焙，严格落于原基座占位 30×30 内，不动不跨岸电与通道）
function drawLoadingCranePedestal(ctx, pose) {
    const bs = pose.baseS;
    const bd = pose.baseD;
    const pv = getLoadingCraneBasePivot(pose);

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

    // 2) 径向三角形加强肋板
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

// 2B. 回转上车转台、配重、动态起升绞车卷筒、操作台指示屏、以及新增回转预警琥珀警示灯
function drawLoadingCraneUpper(ctx, state) {
    const pv = state.pivotVis;

    ctx.save();
    ctx.translate(pv.s, pv.d);
    ctx.rotate(state.slewAng);

    // 1) 后部铸铁配重块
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

    // 配重尾部做旧安全黄警戒边
    ctx.fillStyle = '#a88132';
    ctx.fillRect(-15.5, -5.6, 2.2, 11.2);
    ctx.fillStyle = '#1b2026';
    ctx.fillRect(-15.5, -2.2, 2.2, 4.4);

    // 2) 中央回转机舱转台（铁锈红工业机壳）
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

    // 主起升绞车卷筒（随起升放绳/收绳实时滚动钢缆槽纹）
    ctx.fillStyle = '#2d353e';
    ctx.strokeStyle = '#101418';
    ctx.lineWidth = 0.7;
    ctx.fillRect(-4.2, -3.5, 4.8, 7.0);
    ctx.strokeRect(-4.2, -3.5, 4.8, 7.0);

    // 卷筒绕绳纹理（随 winchPhase 同步沿轴微滚，停住时立即静止）
    const grooveOffset = ((state.winchPhase % 1.4) + 1.4) % 1.4;
    ctx.strokeStyle = 'rgba(186, 198, 210, 0.34)';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    for (let gy = -3.0 + grooveOffset * 0.65; gy <= 3.1; gy += 1.25) {
        ctx.moveTo(-3.9, gy);
        ctx.lineTo(0.3, gy);
    }
    ctx.stroke();

    // 3) 侧置操作台（座椅、双操控杆、联动状态指示屏）
    ctx.fillStyle = '#29323a';
    ctx.strokeStyle = '#0e1318';
    ctx.lineWidth = 0.85;
    traceRoundRect(ctx, -2.8, 5.6, 8.8, 6.4, 1.2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1b2229';
    ctx.fillRect(-1.5, 6.8, 3.4, 3.8);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(2.6, 6.4, 2.4, 4.6);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(1.8, 7.2, 1.2, 0.9);
    ctx.fillRect(1.8, 9.4, 1.2, 0.9);

    // 控制台状态屏：停机待命暗青色；作业联动切琥珀-青双段作业遥测读数
    if (state.consoleActive > 0.1) {
        ctx.fillStyle = 'rgba(245, 158, 11, 0.72)';
        ctx.fillRect(3.2, 7.1, 1.2, 1.4);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.78)';
        ctx.fillRect(3.2, 8.8, 1.2, 1.5);
    } else {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.30)';
        ctx.fillRect(3.2, 7.1, 1.2, 3.2);
    }

    // 4) 新增实件：转台左后顶甲板工业旋转琥珀警示灯（动作前 1.5s 双闪预告、全程动作频闪、停放熄灭）
    const bx = -2.2;
    const by = -4.5;
    // 防护钢座与灯罩
    ctx.fillStyle = '#1e262e';
    ctx.strokeStyle = '#0c1015';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.arc(bx, by, 1.85, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const bp = state.beaconPulse;
    ctx.fillStyle = bp > 0.04
        ? `rgba(255, ${Math.round(176 + bp * 58)}, ${Math.round(36 + bp * 72)}, ${(0.62 + bp * 0.38).toFixed(3)})`
        : '#5a3a14';
    ctx.beginPath();
    ctx.arc(bx, by, 1.22, 0, Math.PI * 2);
    ctx.fill();

    // 旋转反光碗光斑（极克制机械旋转感，零 shadowBlur，用预烘焙贴图轻柔和晕）
    if (bp > 0.04) {
        const rx = bx + Math.cos(state.beaconRotAng) * 0.55;
        const ry = by + Math.sin(state.beaconRotAng) * 0.55;
        ctx.fillStyle = `rgba(255, 244, 210, ${(0.55 * bp).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(rx, ry, 0.52, 0, Math.PI * 2);
        ctx.fill();

        const glowSpr = getSubGlowSprite(
            'crane_amber_beacon_v1',
            'rgba(255, 212, 92, 0.85)',
            'rgba(245, 142, 24, 0.34)',
            'rgba(217, 106, 12, 0)'
        );
        const rad = 6.5 + bp * 5.0;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.22 + bp * 0.44;
        ctx.drawImage(glowSpr, bx - rad, by - rad, rad * 2, rad * 2);
        ctx.restore();
    }

    // 5) A 型变幅支耳架与大臂铰接销耳板
    ctx.fillStyle = '#47525e';
    ctx.strokeStyle = '#11161c';
    ctx.lineWidth = 0.8;
    ctx.fillRect(-0.5, -4.4, 7.5, 1.8);
    ctx.strokeRect(-0.5, -4.4, 7.5, 1.8);
    ctx.fillRect(-0.5, 2.6, 7.5, 1.8);
    ctx.strokeRect(-0.5, 2.6, 7.5, 1.8);

    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(4.2, 0, 1.35, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

// 2C. 变幅主臂与伸缩液压缸（随 boomLen 真实伸缩活塞杆，液压驱动时带微幅工作伺服微振）
function drawLoadingCraneBoom(ctx, state) {
    const pv = state.pivotVis;
    const heelDist = 4.2;
    const boomSpan = state.boomLen - heelDist;
    const vib = state.hydVib;

    ctx.save();
    ctx.translate(pv.s, pv.d);
    ctx.rotate(state.slewAng);

    // (1) 主臂下侧变幅液压缸（外缸筒长度恒定，镀铬活塞杆随变幅 luffRatio 真实伸出/缩回）
    const cylStart = 2.0;
    const barrelLen = 28.0; // 外缸筒物理长度恒定
    const cylMid = cylStart + barrelLen;
    const cylEnd = Math.max(cylMid + 6.0, boomSpan * 0.42);

    ctx.save();
    if (vib) ctx.translate(0, vib);

    // 液压缸外缸筒
    ctx.fillStyle = '#2c353e';
    ctx.strokeStyle = '#0e1318';
    ctx.lineWidth = 0.8;
    ctx.fillRect(cylStart, 2.2, barrelLen, 3.0);
    ctx.strokeRect(cylStart, 2.2, barrelLen, 3.0);
    // 端盖法兰
    ctx.fillStyle = '#52606e';
    ctx.fillRect(cylMid - 1.8, 1.8, 2.2, 3.8);
    // 镀铬明亮液压活塞杆（真实随伸臂伸长）
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 0.55;
    ctx.fillRect(cylMid + 0.4, 2.9, cylEnd - cylMid, 1.6);
    ctx.strokeRect(cylMid + 0.4, 2.9, cylEnd - cylMid, 1.6);

    // 液压软管弧线（随伸幅微微张紧）
    const hoseSag = 7.8 - state.luffRatio * 1.1;
    ctx.strokeStyle = '#181c20';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(cylStart + 4, 5.2);
    ctx.quadraticCurveTo(cylStart + 14, hoseSag, cylMid - 5, 5.2);
    ctx.stroke();
    ctx.restore();

    // (2) 渐缩重型箱式桁架主臂（铁锈红箱体 + 内部桁架灰孔）
    const boomGrad = ctx.createLinearGradient(0, -3.5, 0, 3.5);
    boomGrad.addColorStop(0.0, '#8f3e27');
    boomGrad.addColorStop(0.55, '#6d2d1b');
    boomGrad.addColorStop(1.0, '#471c10');

    ctx.fillStyle = boomGrad;
    ctx.strokeStyle = '#15120b';
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.moveTo(heelDist, -3.3);
    ctx.lineTo(state.boomLen - 2.0, -2.0);
    ctx.lineTo(state.boomLen - 2.0, 2.0);
    ctx.lineTo(heelDist, 3.3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 臂身腹部工业灰减重孔/桁架肋板纹理（按实时臂长自适应节数）
    ctx.fillStyle = '#2b333b';
    ctx.strokeStyle = 'rgba(20, 16, 10, 0.45)';
    ctx.lineWidth = 0.6;
    const bays = Math.max(7, Math.round(boomSpan / 16.5));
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
    ctx.lineTo(state.boomLen - 3, -1.6);
    ctx.stroke();

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(0, -1.4);
    ctx.lineTo(state.boomLen, -0.7);
    ctx.moveTo(0, 0.8);
    ctx.lineTo(state.boomLen, 0.7);
    ctx.stroke();

    // 臂头滑轮耳板与防脱绳挡杆
    ctx.fillStyle = '#38414b';
    ctx.strokeStyle = '#11151a';
    ctx.lineWidth = 0.8;
    traceRoundRect(ctx, state.boomLen - 4.2, -2.8, 6.2, 5.6, 1.4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(state.boomLen, 0, 1.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

// 新增实件：SW #6 敞开舱口可伸缩对中导向滚轮块（仅舱门完全打开时露于内缘，入舱时向内贴合导正弹体，抽出关门前收回）
function drawSiloAlignmentGuideRollers(ctx, state, drawFrontOnly) {
    if (state.sw6Open <= 0.85) return;
    const visAlpha = clamp01((state.sw6Open - 0.85) / 0.15);
    const cx = state.siloS;
    const cy = state.siloD;
    const baseR = MISSILE_TUBE_R - 0.5;
    const radialDist = baseR - state.guideClamp * 1.25; // 夹紧时向弹体方向收拢 1.25px 导正

    // 三个 120° 均布机械缓冲导向块：上方两块在弹体后侧 (drawFrontOnly=false)，下方前缘一块在弹体前侧 (drawFrontOnly=true)
    const angles = drawFrontOnly
        ? [Math.PI * 0.5]
        : [-Math.PI * 0.83, -Math.PI * 0.17];

    ctx.save();
    ctx.globalAlpha = visAlpha;
    angles.forEach((ang) => {
        const px = cx + Math.cos(ang) * radialDist;
        const py = cy + Math.sin(ang) * radialDist;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(ang);
        // 伸缩推杆
        ctx.fillStyle = '#64748b';
        ctx.fillRect(0.2, -0.55, 1.9, 1.1);
        // 聚氨酯缓冲导轮块（工业黄黑防擦伤垫面）
        ctx.fillStyle = '#b48a34';
        ctx.strokeStyle = '#12171d';
        ctx.lineWidth = 0.55;
        traceRoundRect(ctx, -1.1, -1.65, 1.65, 3.3, 0.45);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    });
    ctx.restore();
}

// 2D-1. 悬吊待装填 BGM-109 战斧本体 + 弹体中部重心承力吊带抱箍（入舱时按 SW #6 圆形前唇口精准遮挡裁剪）
function drawSuspendedTomahawkBodyAndCollar(ctx, payload) {
    if (!payload) return;
    const ms = payload.s;
    const md = payload.d;
    const halfR = 4.5 * payload.scale; // 2.70px（严格 12:1 弹径 5.40px）
    const innerR = MISSILE_TUBE_R * 0.92; // 5.70px 发射筒内壁孔径

    ctx.save();
    // 入舱/抽出期间，用 SW #6 圆形筒口下缘弧线做物理遮挡裁剪：
    //   d <= siloD 以上全露；下缘弧内渐暗潜入深筒；筒壁前唇以外严格不可见，永不穿透画在潜艇船壳外。
    if (payload.clipInSilo) {
        const sx = payload.siloS;
        const sy = payload.siloD;
        ctx.beginPath();
        ctx.moveTo(sx - 80, -40);
        ctx.lineTo(sx + 80, -40);
        ctx.lineTo(sx + 80, sy);
        ctx.lineTo(sx + innerR, sy);
        ctx.arc(sx, sy, innerR, 0, Math.PI, false);
        ctx.lineTo(sx - 80, sy);
        ctx.closePath();
        ctx.clip();
    }

    // (1) 严格复用战斧小车同一套 BGM-109 完整绘制定义（全长 64.80×5.40px、scale=0.60，零改型）
    drawTomahawkMissileFull(ctx, {
        cx: ms,
        cy: md,
        angle: payload.angle,
        scale: payload.scale,
        variantIndex: payload.variantIndex,
        seed: payload.seed,
    });

    // 入筒段微弱井口暗部过渡（真实呈现导弹潜入深黑发射筒的景深，非装饰发光）
    if (payload.clipInSilo && payload.insertDepth > 0) {
        const sx = payload.siloS;
        const sy = payload.siloD;
        const boreFade = ctx.createLinearGradient(0, sy - 1.0, 0, sy + innerR);
        boreFade.addColorStop(0.0, 'rgba(3, 6, 10, 0.0)');
        boreFade.addColorStop(0.55, 'rgba(3, 6, 10, 0.42)');
        boreFade.addColorStop(1.0, 'rgba(2, 4, 8, 0.88)');
        ctx.fillStyle = boreFade;
        ctx.fillRect(sx - 4.2, sy - 1.0, 8.4, innerR + 1.5);
    }

    // (2) 弹体中部重心 (x_local = 0) 重型承力吊带抱箍（全程位于舱口外，永不进舱、永不脱钩）
    ctx.save();
    ctx.translate(ms, md);
    ctx.rotate(payload.angle);

    ctx.fillStyle = 'rgba(8, 11, 15, 0.44)';
    ctx.fillRect(-2.6, -halfR - 0.35, 5.4, halfR * 2 + 0.9);

    ctx.fillStyle = '#20282c';
    ctx.strokeStyle = '#0e1318';
    ctx.lineWidth = 0.5;
    traceRoundRect(ctx, -2.5, -halfR - 0.45, 5.0, halfR * 2 + 0.9, 0.55);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(202, 156, 52, 0.86)';
    ctx.fillRect(-1.85, -halfR + 0.15, 0.95, halfR * 2 - 0.3);
    ctx.fillRect(0.90, -halfR + 0.15, 0.95, halfR * 2 - 0.3);

    ctx.fillStyle = '#475461';
    ctx.strokeStyle = '#10151b';
    ctx.lineWidth = 0.45;
    ctx.fillRect(-0.85, -halfR - 0.25, 1.7, halfR * 2 + 0.5);
    ctx.strokeRect(-0.85, -halfR - 0.25, 1.7, halfR * 2 + 0.5);
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(0, 0, 0.72, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    ctx.restore();

    // 取消裁剪后，补画 SW #6 筒口南侧前景钢唇弧线压在导弹下缘之上，确保入舱边界严丝合缝
    if (payload.clipInSilo && payload.insertDepth > 0) {
        const sx = payload.siloS;
        const sy = payload.siloD;
        ctx.save();
        ctx.strokeStyle = '#1b242d';
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.arc(sx, sy, innerR + 0.45, 0.14 * Math.PI, 0.86 * Math.PI, false);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(130, 148, 166, 0.35)';
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        ctx.arc(sx, sy, innerR + 0.95, 0.18 * Math.PI, 0.82 * Math.PI, false);
        ctx.stroke();
        ctx.restore();
    }
}

// 2D-2. 动态伸缩双股起升钢丝绳、随动滑轮钩组与弹体中部平衡人字吊索（全程连接臂头至弹体中部重心，永不脱钩）
function drawLoadingCraneHook(ctx, state) {
    const tip = state.tipVis;
    const payload = state.payload;
    const hs = payload.hookS;
    const hookCenterD = payload.hookEyeD;
    const blockTopD = payload.blockTopD;
    const blockH = 2.1;

    ctx.save();
    // 1) 动态伸缩双股起升钢丝绳（放绳入舱时拉长至 27px，收绳抽出时缩回 1.4px，带极轻微受力暗边提升读图清晰度）
    ctx.strokeStyle = 'rgba(12, 17, 23, 0.72)';
    ctx.lineWidth = 1.55;
    ctx.beginPath();
    ctx.moveTo(tip.s - 1.1, tip.d + 0.3);
    ctx.lineTo(hs - 1.1, blockTopD + 0.3);
    ctx.moveTo(tip.s + 1.1, tip.d + 0.3);
    ctx.lineTo(hs + 1.1, blockTopD + 0.3);
    ctx.stroke();

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(tip.s - 1.1, tip.d + 0.3);
    ctx.lineTo(hs - 1.1, blockTopD + 0.3);
    ctx.moveTo(tip.s + 1.1, tip.d + 0.3);
    ctx.lineTo(hs + 1.1, blockTopD + 0.3);
    ctx.stroke();

    // 2) 自吊钩主卸扣向下绷直连至弹体中部抱箍左右吊耳的对称平衡人字吊索与钢制吊环
    const ms = payload.s;
    const md = payload.d;
    const halfR = 4.5 * payload.scale; // 2.70px
    const earSpan = halfR + 0.65;      // 3.35px
    const nx = -Math.sin(payload.angle);
    const ny = Math.cos(payload.angle);
    const ear1S = ms + earSpan * nx;
    const ear1D = md + earSpan * ny;
    const ear2S = ms - earSpan * nx;
    const ear2D = md - earSpan * ny;

    ctx.strokeStyle = '#10151b';
    ctx.lineWidth = 1.45;
    ctx.beginPath();
    ctx.moveTo(hs, hookCenterD);
    ctx.lineTo(ear1S, ear1D);
    ctx.moveTo(hs, hookCenterD);
    ctx.lineTo(ear2S, ear2D);
    ctx.stroke();

    ctx.strokeStyle = '#dce4ee';
    ctx.lineWidth = 0.78;
    ctx.beginPath();
    ctx.moveTo(hs, hookCenterD);
    ctx.lineTo(ear1S, ear1D);
    ctx.moveTo(hs, hookCenterD);
    ctx.lineTo(ear2S, ear2D);
    ctx.stroke();

    [[ear1S, ear1D], [ear2S, ear2D]].forEach(([es, ed]) => {
        ctx.fillStyle = '#cbd5e1';
        ctx.strokeStyle = '#12171d';
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        ctx.arc(es, ed, 0.88, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    });

    // 3) 重型防撞护壳滑轮钩块（随起升钢丝绳上下随动）
    ctx.fillStyle = '#9e7c2f';
    ctx.strokeStyle = '#11151a';
    ctx.lineWidth = 0.72;
    traceRoundRect(ctx, hs - 2.3, blockTopD, 4.6, blockH, 0.7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1b1f24';
    ctx.fillRect(hs - 0.75, blockTopD + 0.25, 1.5, blockH - 0.5);

    // 4) 锻钢吊钩本体与挂索主卸扣环
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.arc(hs, hookCenterD, 1.35, -Math.PI * 0.45, Math.PI * 1.15, false);
    ctx.stroke();
    ctx.fillStyle = '#dce4ee';
    ctx.strokeStyle = '#14191f';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.arc(hs, hookCenterD, 0.85, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
}

function drawLoadingCraneDynamic(ctx, pose, state) {
    drawLoadingCraneBoomShadow(ctx, pose, state);
    drawSuspendedTomahawkShadow(ctx, pose, state);
    // SW #6 敞开舱口后侧两枚导向滚轮（位于导弹背面）
    drawSiloAlignmentGuideRollers(ctx, state, false);
    drawLoadingCraneUpper(ctx, state);
    // 物理高程顺序：悬吊导弹与中部抱箍位于主臂高程下方；入舱时按 SW #6 前唇口弧线精准遮挡
    drawSuspendedTomahawkBodyAndCollar(ctx, state.payload);
    // SW #6 敞开舱口南侧前景导向滚轮（压在导弹入筒交界前缘）
    drawSiloAlignmentGuideRollers(ctx, state, true);
    drawLoadingCraneBoom(ctx, state);
    drawLoadingCraneHook(ctx, state);
}

// =========================================================================
// 三、静态 2x 超采样烘焙（装填吊臂固定底座）+ 动态联动层（龙门架轨道行驶 & 装填吊臂）导出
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

    // 静态烘焙紧包围盒：仅含装填吊臂固定地脚基座 (s=324..366, d=130..168)；龙门架已迁入视口剔除动态层
    const staticCorners = [[322, 128], [368, 128], [368, 170], [322, 170]].map(([s, d]) => toWorld(s, d));
    const sMinX = Math.floor(Math.min(...staticCorners.map((p) => p.x))) - 6;
    const sMaxX = Math.ceil(Math.max(...staticCorners.map((p) => p.x))) + 6;
    const sMinY = Math.floor(Math.min(...staticCorners.map((p) => p.y))) - 6;
    const sMaxY = Math.ceil(Math.max(...staticCorners.map((p) => p.y))) + 6;
    const sBoxW = sMaxX - sMinX;
    const sBoxH = sMaxY - sMinY;

    // 整体视口剔除包围盒：涵盖龙门架全程行程 (s=210..596) + 装填吊臂全回转扇区及战斧初始停放/入舱路径 (s=206..608, d=0..194)
    const dynCorners = [[206, 0], [608, 0], [608, 194], [206, 194]].map(([s, d]) => toWorld(s, d));
    const minX = Math.floor(Math.min(...dynCorners.map((p) => p.x))) - 10;
    const maxX = Math.ceil(Math.max(...dynCorners.map((p) => p.x))) + 10;
    const minY = Math.floor(Math.min(...dynCorners.map((p) => p.y))) - 10;
    const maxY = Math.ceil(Math.max(...dynCorners.map((p) => p.y))) + 10;
    const boxW = maxX - minX;
    const boxH = maxY - minY;

    const bakeStaticLayer = () => {
        const SS = 2;
        const hi = document.createElement('canvas');
        hi.width = sBoxW * SS;
        hi.height = sBoxH * SS;
        const hctx = hi.getContext('2d');
        hctx.save();
        hctx.scale(SS, SS);
        hctx.translate(originX - sMinX, originY - sMinY);
        hctx.rotate(angle);

        drawLoadingCranePedestalShadow(hctx, EAST_LOADING_CRANE_POSE);
        drawLoadingCranePedestal(hctx, EAST_LOADING_CRANE_POSE);

        hctx.restore();

        const lo = document.createElement('canvas');
        lo.width = sBoxW;
        lo.height = sBoxH;
        const lctx = lo.getContext('2d');
        lctx.imageSmoothingEnabled = true;
        lctx.imageSmoothingQuality = 'high';
        lctx.drawImage(hi, 0, 0, sBoxW, sBoxH);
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

            // 动态联动时钟（与干船坞 getDrydockWaterState 严格共用同一秒级时间基准，零漂移、零 shadowBlur）
            const time = (typeof performance !== 'undefined' && performance.now)
                ? (performance.now() * 0.001)
                : ((Date.now() - MODULE_START_MS) * 0.001);
            const opsState = getDrydockWaterState(time);
            const craneState = getLoadingCraneCycleState(time, opsState);
            const gantryState = getGantryCraneCycleState(time, opsState);

            // 1) 龙门架动态层（位于地面标线/钢轨/岸电设施之上、装填吊臂之下：与吊臂重叠时自然从吊臂底下钻过，无切换闪烁）
            ctx.save();
            ctx.translate(originX, originY);
            ctx.rotate(angle);
            drawGantryShadow(ctx, EAST_GANTRY_PARK_POSE, gantryState);
            drawGantryCraneBodyDynamic(ctx, EAST_GANTRY_PARK_POSE, gantryState);
            ctx.restore();

            // 2) 装填吊臂固定地脚基座（静态 2x 烘焙层，位于龙门架之上）
            const cacheKey = '__l8EastDockCranesStaticV6_' + Math.round(originX) + '_' + Math.round(originY);
            if (!window[cacheKey]) {
                window[cacheKey] = bakeStaticLayer();
            }
            ctx.save();
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(window[cacheKey], sMinX, sMinY, sBoxW, sBoxH);
            ctx.imageSmoothingEnabled = true;
            ctx.restore();

            // 3) 装填吊臂动态上车、主臂与悬吊导弹（位于最上层，完整遮挡从下方穿过的龙门架）
            ctx.save();
            ctx.translate(originX, originY);
            ctx.rotate(angle);
            drawLoadingCraneDynamic(ctx, EAST_LOADING_CRANE_POSE, craneState);
            ctx.restore();
        },
    };
}
