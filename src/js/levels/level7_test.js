// ---- L8 拆分：显式 import 搬走的顶层定义（无 import 时打包器会当死代码删掉定义，只留裸调用，导致运行时 is not defined）----
import { drawBufferCorridorSystem, getAirtightBlastDoor, getBufferDeconAirNozzles, getBufferDeconGrating, getBufferDeconLiquidNozzles, getBufferDressingLockers, getBufferDressingMonitor, getBufferDressingSink, getBufferDressingSuitRack, getCircularPodWorkstation, getPodium, getSectorWorkstation, getServerCluster, getTripleCubicleWorkstation } from './level7_test/level7_test_middle.js';
import { getWestAutopsyTableObstacle, getWestAutopsyTrayObstacle, getWestBucketObstacle, getWestCoiledHoseProp, getWestStepStoolObstacle, getWestToolCartObstacle } from './level7_test/level7_test_autopsy.js';
import { getWestHeptaIncubationUnitObstacle, getWestPentaIncubationUnitObstacle } from './level7_test/level7_test_pods.js';
import { getWestBench04Obstacle, getWestBench05Obstacle, getWestBench06Obstacle } from './level7_test/level7_test_benches_a.js';
import { getWestBench01Obstacle, getWestBench02Obstacle, getWestBench03Obstacle } from './level7_test/level7_test_benches_b.js';
import { drawWestFloorBloodAndDragTrails, getEyewashStationStandaloneObstacle, getFireExtinguisherPairStandaloneObstacle, getWestWeaponRangeObstacle } from './level7_test/level7_test_weapon.js';
import { getEastHelipadTiltrotorProp } from './level7_test/level7_test_helipad.js';
import { getEastSubmarineDrydockProp } from './level7_test/level7_test_submarine.js';
import { getEastDockBoardingGangwayProp, getEastDockGroundAndFixedFacilitiesProp, getEastDockUmbilicalConnectionsProp } from './level7_test/level7_test_dock_facilities.js';
import { getEastDockCranesProp } from './level7_test/level7_test_cranes.js';
import { getEastDockArmoredDoorsProps } from './level7_test/level7_test_armored_doors.js';
import { getEastDockTomahawkTrolleyObstacle, getEastDockTorpedoAndTridentTrolleysProp } from './level7_test/level7_test_trolleys.js';
import { getEastControlRoomGlassInterlayerProp, getEastControlRoomNorthConsoleProp, getEastControlRoomSouthConsoleProp } from './level7_test/level7_test_control_room.js';
import { getEastControlRoomEastConsoleProp } from './level7_test/level7_test_east_console.js';
import { getEastControlRoomFireExtinguisherProp, getEastControlRoomFlareGunProp, getEastControlRoomSafetyHammerProp } from './level7_test/level7_test_control_room_props.js';
import { drawEastControlRoomFloor } from './level7_test/level7_test_control_room_floor.js';
import { getEastCorridorGpuCartProp, getEastCorridorHydraulicCartProp } from './level7_test/level7_test_corridor_carts.js';
import { getEastCorridorFlightSuitRackProp, getEastCorridorHelmetRackProp, getEastCorridorNitrogenCartProp } from './level7_test/level7_test_corridor_east_props.js';
import { getEastCorridorGlassProp } from './level7_test/level7_test_corridor_glass.js';
import { drawEastCorridorFloor } from './level7_test/level7_test_corridor_floor.js';
import { getEastCorridorMidGlassDoorProp } from './level7_test/level7_test_corridor_mid_door.js';
import { getEastCorridorEntryArmoredDoorProp } from './level7_test/level7_test_corridor_entry_door.js';
import { getEastArmoredTrainProp } from './level7_test/level7_test_armored_train.js';
import { getEastStationSidingTrackProp } from './level7_test/level7_test_station_track.js';
import { drawEastStationPlatform } from './level7_test/level7_test_station_platform.js';
import { getEastStationPlatformDoorsProp } from './level7_test/level7_test_station_platform_doors.js';
import { getEastStationConsoleProp } from './level7_test/level7_test_station_console.js';
import { getEastStationPlatformLightingProp } from './level7_test/level7_test_station_lighting.js';
import { getEastStationOverheadSignProp } from './level7_test/level7_test_station_overhead_sign.js';

// =========================================================================
// LEVEL 8: 测试关卡 · 指挥中心全图 (COMMAND CENTER - FULL MAP TEST LEVEL)
// 2026-11-09 重组 V2：显示名改为 Level 8（避免与 L7 混淆）；内部 id 仍为 level7_test（见 DEV_NOTES Record 021）。
// 依据用户最新草图与指令构建的巨型眼睛地图 (The Eye Map)
// 2026-11-09 重组 V1：原 L7 全图（三房间）改作测试关卡，继承 L8 特性；正式 L7 只留中间房间（见 level7_lab.js）。
// =========================================================================

window.level7TestMapWidth = 3200;
window.level7TestMapHeight = 2400;

const LEVEL_7_TEST = {
    id: "level7_test",
    name: "第 8 关 · 测试关卡",
    nameEn: "Level 08 · Test Sandbox",
    themeColor: "#022c22",
    gridColor: "rgba(16, 185, 129, 0.22)",
    accentColor: "#10b981",
    // 【临时出生点】暂改回左侧房间中部空地（方便查看地狱形态武器 UI 效果，测试完需改回）
    // 上一次临时坐标（右侧房间）：{ x: 2310, y: 1180 }；原默认出生点（中间房间）：{ x: 1600, y: 900 }
    playerStart: { x: 805, y: 1200 },

    getMapLayout: (width, height) => {
        const cx = 1600;
        const cy = 1200; // 整张地图正中央 (3200 x 2400 之中心点)

        // =====================================================================
        // 1. 实体阻挡障碍物 (Obstacles)
        // =====================================================================
        const obstacles = [
            // A. 中间房间最上方 3 大显示屏的封闭外墙
            {
                type: 'solid',
                points: [
                    { x: 1055, y: 483 },
                    { x: 2145, y: 483 },
                    { x: 2145, y: 497 },
                    { x: 1055, y: 497 }
                ],
                label: 'TOP SCREEN UPPER HEAVY ARMORED WALL',
                hideLabel: true
            },
            {
                type: 'poly_wall',
                points: [
                    { x: 1048, y: 490 },
                    { x: 1062, y: 490 },
                    { x: 1117, y: 820 },
                    { x: 1103, y: 820 }
                ],
                label: 'TOP LEFT SCREEN HEAVY ARMORED WALL',
                hideLabel: true
            },
            {
                type: 'poly_wall',
                points: [
                    { x: 2138, y: 490 },
                    { x: 2152, y: 490 },
                    { x: 2097, y: 820 },
                    { x: 2083, y: 820 }
                ],
                label: 'TOP RIGHT SCREEN HEAVY ARMORED WALL',
                hideLabel: true
            },

            // B. 西侧重型装甲墙体 (4扇重型自动防爆门留出 120px 门洞)
            {
                type: 'poly_wall',
                points: [
                    { x: 1103, y: 820 },
                    { x: 1117, y: 820 },
                    { x: 1124, y: 860 },
                    { x: 1110, y: 860 }
                ],
                label: 'WEST HEAVY ARMORED WALL 1',
                hideLabel: true
            },
            {
                type: 'poly_wall',
                points: [
                    { x: 1132, y: 980 },
                    { x: 1146, y: 980 },
                    { x: 1285, y: 1775 },
                    { x: 1271, y: 1775 }
                ],
                label: 'WEST HEAVY ARMORED WALL 2',
                hideLabel: true
            },
            {
                type: 'poly_wall',
                points: [
                    { x: 1292, y: 1895 },
                    { x: 1306, y: 1895 },
                    { x: 1318, y: 1960 },
                    { x: 1304, y: 1960 }
                ],
                label: 'WEST HEAVY ARMORED WALL 3',
                hideLabel: true
            },

            // C. 东侧重型装甲墙体 (4扇重型自动防爆门留出 120px 门洞)
            {
                type: 'poly_wall',
                points: [
                    { x: 2083, y: 820 },
                    { x: 2097, y: 820 },
                    { x: 2090, y: 860 },
                    { x: 2076, y: 860 }
                ],
                label: 'EAST HEAVY ARMORED WALL 1',
                hideLabel: true
            },
            {
                type: 'poly_wall',
                points: [
                    { x: 2054, y: 980 },
                    { x: 2068, y: 980 },
                    { x: 1929, y: 1775 },
                    { x: 1915, y: 1775 }
                ],
                label: 'EAST HEAVY ARMORED WALL 2',
                hideLabel: true
            },
            {
                type: 'poly_wall',
                points: [
                    { x: 1894, y: 1895 },
                    { x: 1908, y: 1895 },
                    { x: 1896, y: 1960 },
                    { x: 1882, y: 1960 }
                ],
                label: 'EAST HEAVY ARMORED WALL 3',
                hideLabel: true
            },

            // D. 南侧底部重型装甲封底墙
            {
                type: 'solid',
                points: [
                    { x: 1304, y: 1953 },
                    { x: 1896, y: 1953 },
                    { x: 1896, y: 1967 },
                    { x: 1304, y: 1967 }
                ],
                label: 'SOUTH HEAVY ARMORED WALL',
                hideLabel: true
            },

            // E. 巨型眼睛外围轮廓斜外墙
            {
                type: 'poly_wall',
                points: [
                    { x: 145.1, y: 1193.7 },
                    { x: 1050.1, y: 483.7 },
                    { x: 1059.9, y: 496.3 },
                    { x: 154.9, y: 1206.3 }
                ],
                label: 'WEST EYE OUTER WALL TOP',
                hideLabel: true
            },
            {
                type: 'poly_wall',
                points: [
                    { x: 154.4, y: 1193.3 },
                    { x: 1308.4, y: 1953.3 },
                    { x: 1299.6, y: 1966.7 },
                    { x: 145.6, y: 1206.7 }
                ],
                label: 'WEST EYE OUTER WALL BOTTOM',
                hideLabel: true
            },
            {
                type: 'solid',
                points: [
                    { x: 138, y: 1190 },
                    { x: 155, y: 1190 },
                    { x: 155, y: 1210 },
                    { x: 138, y: 1210 }
                ],
                label: 'WEST EYE TIP CAP',
                hideLabel: true
            },
            {
                type: 'poly_wall',
                points: [
                    { x: 2149.9, y: 483.7 },
                    { x: 3054.9, y: 1193.7 },
                    { x: 3045.1, y: 1206.3 },
                    { x: 2140.1, y: 496.3 }
                ],
                label: 'EAST EYE OUTER WALL TOP',
                hideLabel: true
            },
            {
                type: 'poly_wall',
                points: [
                    { x: 1891.6, y: 1953.3 },
                    { x: 3045.6, y: 1193.3 },
                    { x: 3054.4, y: 1206.7 },
                    { x: 1900.4, y: 1966.7 }
                ],
                label: 'EAST EYE OUTER WALL BOTTOM',
                hideLabel: true
            },
            {
                type: 'solid',
                points: [
                    { x: 3045, y: 1190 },
                    { x: 3062, y: 1190 },
                    { x: 3062, y: 1210 },
                    { x: 3045, y: 1210 }
                ],
                label: 'EAST EYE TIP CAP',
                hideLabel: true
            },

            // F. 正中央大圆会议桌系统 (移植自 Level 8，2026-11-05，替换原中央圆台)
            {
                type: 'solid',
                circle: { cx: cx, cy: cy, radius: 155 },
                label: 'CENTRAL CONFERENCE TABLE',
                displayName: 'CONFERENCE TABLE',
                // 2026-11-09 重组 V2：手雷可越过圆桌（只对手雷，子弹仍挡；与 L7 一致）
                grenadePass: true,
                hideLabel: true,
                draw: (ctx) => {
                    // ===== 动静分离优化 (2026-11-05)：静态预渲染 + 动态叠加 =====
                    const cacheKey = '__confCache_' + cx + '_' + cy;
                    if (!window[cacheKey]) {
                        const sz = 500;
                        const off = document.createElement('canvas');
                        off.width = sz; off.height = sz;
                        const octx = off.getContext('2d');
                        octx.save();
                        octx.translate(sz / 2, sz / 2);
                        octx.translate(-cx, -cy);
                        drawConferenceTableSystem(octx, cx, cy, 155, 1);
                        octx.restore();
                        window[cacheKey] = { canvas: off, size: sz };
                    }
                    const cc = window[cacheKey];
                    ctx.imageSmoothingEnabled = false;
                    ctx.drawImage(cc.canvas, cx - cc.size / 2, cy - cc.size / 2);
                    ctx.imageSmoothingEnabled = true;
                    // 动态元素每帧叠加
                    drawConferenceTableSystemDynamic(ctx, cx, cy, 155);
                }
            },

            // H. 缓冲区通道倾斜重装甲北墙与南墙（平行左上外墙 2.4633 弧度，内端 (1121, 920) 锚定不动；内端沿门洞墙线斜切密封，不戳出、不留缝）
            {
                type: 'poly_wall',
                isBufferCorridorWall: true,
                points: [
                    { x: 1111.61, y: 868.81 },
                    { x: 1108.74, y: 853.14 },
                    { x: 778.28, y: 1119.44 },
                    { x: 787.06, y: 1130.34 }
                ],
                label: 'BUFFER CORRIDOR NORTH ARMORED WALL',
                hideLabel: true
            },
            {
                type: 'poly_wall',
                isBufferCorridorWall: true,
                points: [
                    { x: 1130.39, y: 971.19 },
                    { x: 1133.26, y: 986.86 },
                    { x: 853.26, y: 1212.49 },
                    { x: 844.48, y: 1201.59 }
                ],
                label: 'BUFFER CORRIDOR SOUTH ARMORED WALL',
                hideLabel: true
            },
            // H2. 缓冲区两扇气密门南北门洞墙垛刚体碰撞 (留出 63px 净门洞，draw 为空避免遮盖门兜与识别终端)
            ...[
                { name: 'DOOR 1', cx: 968.39, cy: 1042.98 },
                { name: 'DOOR 2', cx: 828.85, cy: 1155.42 }
            ].flatMap(d => {
                const ang = 2.4633 - Math.PI;
                const ca = Math.cos(ang), sa = Math.sin(ang);
                const makeJamb = (y1, y2, tag) => ({
                    type: 'poly_wall',
                    points: [
                        { x: -6, y: y1 },
                        { x: 6, y: y1 },
                        { x: 6, y: y2 },
                        { x: -6, y: y2 }
                    ].map(pt => ({
                        x: +(d.cx + pt.x * ca - pt.y * sa).toFixed(1),
                        y: +(d.cy + pt.x * sa + pt.y * ca).toFixed(1)
                    })),
                    label: `BUFFER ${d.name} ${tag} BULKHEAD JAMB`,
                    hideLabel: true,
                    draw: () => {}
                });
                return [
                    makeJamb(-46, -31.5, 'NORTH'),
                    makeJamb(31.5, 46, 'SOUTH')
                ];
            }),

            // G. 中间房间左圆柱终端 (已替换为指挥讲台，2026-11-05)
            // (已删除 LEFT TERMINAL PILLAR，替换为讲台)


            // I. 中间房间南侧长方形系统 (3 排 × 2 列 = 6 个长方形)
            // (圆形控制台已移至 props 数组)
            // (已删除 R1-L，替换为圆形控制台)
            // (已删除 R1-R，替换为圆形控制台)
            // (已删除 R2-L，替换为圆形控制台)
            // (已删除 R2-R，替换为圆形控制台)
            // (已删除 R3-L/R3-R，替换为三联方形隔间控制台，2026-11-05)

            // J. 西侧三角房 · 0.7x 法医解剖室设施：沿北墙平行 (-0.665 rad) 移至 (601.3, 1035.6) 一带，远离五联/七联舱与出口
            getWestAutopsyTableObstacle(601.3, 1035.6, -0.665),
            getWestAutopsyTrayObstacle(535.8, 1041.2, 'hearts', 'AUTOPSY TRAY NW (HEARTS)', -0.665),
            getWestAutopsyTrayObstacle(622.3, 973.3, 'tools', 'AUTOPSY TRAY NE (TOOLS)', -0.665),
            getWestAutopsyTrayObstacle(580.8, 1098.6, 'organs', 'AUTOPSY TRAY SW (ORGANS)', -0.665),
            getWestAutopsyTrayObstacle(667.4, 1030.7, 'intestines', 'AUTOPSY TRAY SE (INTESTINES)', -0.665),
            getWestToolCartObstacle(499.0, 1115.8, -0.665),
            getWestBucketObstacle(578.4, 1136.1, -0.665),
            getWestStepStoolObstacle(709.1, 1027.2, -0.665),

            // J2. 西侧三角房 · 第二解剖台组（沿底墙平行方向左移 26px 对齐第一组轴对称位置，角度 0.5824 rad 不变、离下方试验台距离不变，尸体为恶魔标本）
            getWestAutopsyTableObstacle(594.2, 1335.3, 0.5824, 'demon'),
            getWestAutopsyTrayObstacle(529.0, 1327.0, 'hearts', 'AUTOPSY TRAY 2 NW (HEARTS)', 0.5824),
            getWestAutopsyTrayObstacle(612.6, 1398.4, 'tools', 'AUTOPSY TRAY 2 NE (TOOLS)', 0.5824),
            getWestAutopsyTrayObstacle(576.3, 1271.5, 'organs', 'AUTOPSY TRAY 2 SW (ORGANS)', 0.5824),
            getWestAutopsyTrayObstacle(660.0, 1342.9, 'intestines', 'AUTOPSY TRAY 2 SE (INTESTINES)', 0.5824),
            getWestToolCartObstacle(495.3, 1250.9, 0.5824),
            getWestBucketObstacle(575.5, 1233.9, 0.5824),
            getWestStepStoolObstacle(701.6, 1348.2, 0.5824),

            // J3. 西侧三角房 · 第三解剖台组（保持 0.5824 rad 倾斜角沿底墙下移 (+60.1, +39.6) 清出通道，无尸体仅干涸血迹，内脏托盘删去内脏也改为干涸血迹）
            getWestAutopsyTableObstacle(943.8, 1563.9, 0.5824, 'empty_blood'),
            getWestAutopsyTrayObstacle(878.6, 1555.6, 'hearts', 'AUTOPSY TRAY 3 NW (HEARTS)', 0.5824, true),
            getWestAutopsyTrayObstacle(962.2, 1627.0, 'tools', 'AUTOPSY TRAY 3 NE (TOOLS)', 0.5824, false),
            getWestAutopsyTrayObstacle(926.0, 1500.1, 'organs', 'AUTOPSY TRAY 3 SW (ORGANS)', 0.5824, true),
            getWestAutopsyTrayObstacle(1009.7, 1571.6, 'intestines', 'AUTOPSY TRAY 3 SE (INTESTINES)', 0.5824, true),
            getWestToolCartObstacle(845.0, 1479.5, 0.5824),
            getWestBucketObstacle(925.1, 1462.5, 0.5824),
            getWestStepStoolObstacle(1051.2, 1576.8, 0.5824),

            // J4. 西侧三角房 · 第四解剖台（置于1号解剖台与五联舱之间空档，仅解剖台本体、无托盘/推车等配件，无尸体仅干涸血迹，平行北侧试验台 03 (-0.665 rad) 并紧邻其旁留净空）
            getWestAutopsyTableObstacle(821.3, 812.3, -0.665, 'empty_blood'),

            // K. 西侧三角房 · 0.7x 五联胶囊型培养舱 (228x114 旋转矩形 solid @ 1018.93,712.87) + 七联胶囊型培养舱 (318x114 旋转矩形 solid @ 1110.88,1239.52)
            getWestPentaIncubationUnitObstacle(),
            getWestHeptaIncubationUnitObstacle(),

            // L. 西侧三角房 · 北墙三台长试验台 01–03（各 283x50 旋转矩形 solid，角度 -0.665 rad，贴墙距内壁 3px）
            getWestBench01Obstacle(),
            getWestBench02Obstacle(),
            getWestBench03Obstacle(),

            // M. 西侧三角房 · 底墙西段长试验台 04（仪器分析台 330x50 旋转矩形 solid @ 378.59,1307.44，占沿墙 85–415）
            getWestBench04Obstacle(),

            // N. 西侧三角房 · 底墙中段长试验台 05（生物安全/标本储存台 330x50 旋转矩形 solid @ 658.37,1491.69，占沿墙 420–750）
            getWestBench05Obstacle(),

            // O. 西侧三角房 · 底墙东段长试验台 06（湿化学台 330x50 旋转矩形 solid @ 938.14,1675.95，占沿墙 755–1085）
            getWestBench06Obstacle(),

            // P. 西侧三角房 · 武器测试站（小型室内靶场 220x110 旋转矩形 solid @ 977.79,1291.21，角度 -1.7439，平行七联培养舱留 28px 间距并上移朝向上方通道）
            getWestWeaponRangeObstacle(),

            // Q. 西侧三角房 · 4 处双联装灭火器组（置于空档中央，托架随墙/通道斜置且瓶身竖直，正面朝向房间中央）
            // Q1. 图1 · 西尖端（1号/4号试验台西端角正中，水平横放不卡墙，面向东侧房间）
            getFireExtinguisherPairStandaloneObstacle(218, 1202, 0.0, 0.0),
            // Q2. 图3 · 上方五联培养舱北侧角正中（托架斜置 -0.42 rad 平行夹角，朝西南房间中央）
            getFireExtinguisherPairStandaloneObstacle(1022, 568, 1.994, -0.42),
            // Q3. 图3 · 下右七联培养舱北侧与缓冲南墙角正中（托架斜置 -0.50 rad，朝西偏南房间中央）
            getFireExtinguisherPairStandaloneObstacle(1106, 1049, 2.757, -0.50),
            // Q4. 图3 · 下左缓冲南墙与武器测试站/七联培养舱空档正中（托架斜置 -0.68 rad 平行缓冲南墙，朝西南房间中央）
            getFireExtinguisherPairStandaloneObstacle(994, 1141, 2.45, -0.68),

            // R. 西侧三角房 · 3 处独立洗眼器（置于空档正中，上下/左右朝向均指向西室中央）
            // R1. 图1 · 西尖端东侧开口正中（1号与4号试验台间，朝东房间中央）
            getEyewashStationStandaloneObstacle(336, 1193, 0.0),
            // R2. 图2 · 右下角空档正中（6号试验台东端与缓冲通道2西墙间，上下颠倒：主体朝下、立柱朝上）
            getEyewashStationStandaloneObstacle(1114, 1781, -2.141, true),
            // R3. 图3 · 五联培养舱南侧与缓冲北墙角正中（朝西南向下面向房间中央）
            getEyewashStationStandaloneObstacle(1048, 855, 2.256),

            // S. 东侧房间 · 战斧三联装弹药装载小车（样板车：等比缩放 0.60，右上正对装填吊臂，实体碰撞 69.6×24.0px）
            getEastDockTomahawkTrolleyObstacle({
                originX: 2140.1,
                originY: 496.3,
                angle: Math.atan2(1206.3 - 496.3, 3045.1 - 2140.1),
            })
        ];

        // =====================================================================
        // 2. Blueprint 视觉图层 (巨型眼睛地坪 + 3 大屏幕 + 圆弧/门洞刻度)
        // =====================================================================
        const props = [
            {
                x: 100,
                y: 400,
                w: 3000,
                h: 1650,
                noCollision: true,
                hideLabel: true,
                draw: (ctx) => {
                    // ===== 离屏预渲染优化 (2026-11-04)：蓝图静态内容只画一次 =====
                    const P = { x: 100, y: 400, w: 3000, h: 1650 };
                    if (!window.__l7TestBlueprintCache) {
                        const off = document.createElement('canvas');
                        off.width = P.w; off.height = P.h;
                        const octx = off.getContext('2d');
                        octx.save();
                        octx.translate(-P.x, -P.y);
                        ((ctx) => {
                    ctx.save();

                    // --- 1. 巨型眼睛三大房间地坪底色 ---
                    ctx.beginPath();
                    ctx.moveTo(150, 1200);      // 西端眼睛顶点
                    ctx.lineTo(1055, 483);     // 中室西北角（2026-12-05：顶边 470→483，与顶部装甲墙顶边对齐，消墙上方 13px 地坪残影）
                    ctx.lineTo(2145, 483);     // 中室东北角
                    ctx.lineTo(3050, 1200);    // 东端眼睛顶点
                    ctx.lineTo(1896, 1960);    // 中室东南角
                    ctx.lineTo(1304, 1960);    // 中室西南角
                    ctx.closePath();
                    ctx.fillStyle = '#05100c';
                    ctx.fill();

                    // V16：L8 中间房间简单方格（像 L1/L2：单色底 + 50px 方格线，方格边缘带渐变、不扁平）
                    // 地砖去翡翠色：中间亮的部分之前偏翡翠（rgba(52,211,153)），改回原来的深色，只做中间浅、边缘深的中性明暗渐变
                    if (typeof window.__l78GridPattern === 'undefined' || !window.__l78GridPattern) {
                        const tc = document.createElement('canvas');
                        tc.width = 50; tc.height = 50;
                        const tctx = tc.getContext('2d');
                        // V18：地砖直接用深色之间的径向渐变（中心 #0a1f18 略浅、边缘 #020a07 更深）；
                        // 不再用白色提亮——白色叠在深绿底上会显翡翠绿；中心是“浅色效果的深色”，仍是深色
                        const g = tctx.createRadialGradient(25, 25, 5, 25, 25, 35);
                        g.addColorStop(0, '#051410');
                        g.addColorStop(1, '#020a07');
                        tctx.fillStyle = g;
                        tctx.fillRect(0, 0, 50, 50);
                        // 方格边线：翡翠绿（用户确认没问题，不改；V17 改中性是过度解读，已改回）
                        tctx.strokeStyle = 'rgba(16, 185, 129, 0.28)';
                        tctx.lineWidth = 1;
                        tctx.strokeRect(0.5, 0.5, 49, 49);
                        window.__l78GridPattern = ctx.createPattern(tc, 'repeat');
                    }
                    // 中间房间地面：深灰花岗岩贴图试验（2026-12-30，320px 平铺，一格地砖约 64px，贴图自带接缝）
                    if (!window.__l8MiddleFloorTextureImg) {
                        const img = new Image();
                        img.onload = () => { window.__l8MiddleFloorTextureReady = true; delete window.__l7TestBlueprintCache; };
                        img.src = "data:image/jpeg;base64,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";
                        window.__l8MiddleFloorTextureImg = img;
                    }
                    ctx.save();
                    ctx.beginPath();
                    ctx.moveTo(1055, 483);
                    ctx.lineTo(2145, 483);
                    ctx.lineTo(1896, 1960);
                    ctx.lineTo(1304, 1960);
                    ctx.closePath();
                    ctx.clip();
                    if (window.__l8MiddleFloorTextureReady) {
                        const pat = ctx.createPattern(window.__l8MiddleFloorTextureImg, 'repeat');
                        if (pat && pat.setTransform) pat.setTransform(new DOMMatrix().translate(1600, 1200).scale(320/512, 320/512));
                        ctx.fillStyle = pat || '#2a2d30';
                    } else {
                        ctx.fillStyle = window.__l78GridPattern;
                    }
                    ctx.fillRect(1055, 483, 1090, 1477);
                    ctx.restore();

                    // V19（2026-11-21）：左房间银色地砖，与中室同款 50px 方格 + 径向渐变
                    // 银白系：中心 #edf0f3 略浅、边缘 #c6ccd2 银色；格线银灰细线，砖面本身不比银色更深
                    if (typeof window.__l78GridPatternSilver === 'undefined' || !window.__l78GridPatternSilver) {
                        const tc = document.createElement('canvas');
                        tc.width = 50; tc.height = 50;
                        const tctx = tc.getContext('2d');
                        const g = tctx.createRadialGradient(25, 25, 5, 25, 25, 35);
                        g.addColorStop(0, '#edf0f3');
                        g.addColorStop(1, '#c6ccd2');
                        tctx.fillStyle = g;
                        tctx.fillRect(0, 0, 50, 50);
                        tctx.strokeStyle = 'rgba(110, 118, 128, 0.45)';
                        tctx.lineWidth = 1;
                        tctx.strokeRect(0.5, 0.5, 49, 49);
                        window.__l78GridPatternSilver = ctx.createPattern(tc, 'repeat');
                    }
                    ctx.save();
                    ctx.beginPath();
                    ctx.moveTo(150, 1200);     // 西侧三角房 · 西尖
                    ctx.lineTo(1055, 490);     // 西侧三角房 · 北墙东端
                    ctx.lineTo(1308, 1953);    // 西侧三角房 · 东墙南端
                    ctx.closePath();
                    ctx.fillStyle = window.__l78GridPatternSilver;
                    ctx.fill();
                    ctx.clip();
                    drawWestFloorBloodAndDragTrails(ctx);
                    ctx.restore();


                    // 东侧房间地面：旧化菱形钢板贴图（2026-12-30 定版，192px 平铺，贴图自带接缝）
                    if (!window.__l8EastFloorTextureImg) {
                        const img = new Image();
                        img.onload = () => { window.__l8EastFloorTextureReady = true; delete window.__l7TestBlueprintCache; };
                        img.src = "data:image/jpeg;base64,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";
                        window.__l8EastFloorTextureImg = img;
                    }
                    if (window.__l8EastFloorTextureReady) {
                        ctx.save();
                        ctx.beginPath();
                        ctx.moveTo(2145, 483);
                        ctx.lineTo(3050, 1200);
                        ctx.lineTo(1896, 1960);
                        ctx.lineTo(1929, 1775);
                        ctx.lineTo(2068, 980);
                        ctx.lineTo(2097, 820);
                        ctx.closePath();
                        ctx.clip();
                        const pat = ctx.createPattern(window.__l8EastFloorTextureImg, 'repeat');
                        if (pat && pat.setTransform) pat.setTransform(new DOMMatrix().translate(2600.4, 1168.9).scale(192/512, 192/512));
                        ctx.fillStyle = pat || '#3d444d';
                        ctx.fillRect(1896, 483, 1154, 1477);
                        ctx.restore();
                    }

                    // --- 2. 中间大圆形内部悬挂发光灯环 ---
                    ctx.beginPath();
                    ctx.arc(cx, cy, 143, 0, Math.PI * 2);
                    ctx.strokeStyle = 'rgba(52, 211, 153, 0.95)';
                    ctx.lineWidth = 8;
                    ctx.stroke();

                    ctx.beginPath();
                    ctx.arc(cx, cy, 143, 0, Math.PI * 2);
                    ctx.strokeStyle = '#e6fffa';
                    ctx.lineWidth = 2;
                    ctx.stroke();

                    // --- 3. 最上方 3 大高科技控制显示屏 ---
                    ctx.save();

                    // 3A. LEFT SCREEN
                    ctx.save();
                    ctx.beginPath();
                    ctx.moveTo(1055, 490);
                    ctx.lineTo(1403, 490);
                    ctx.lineTo(1445, 740);
                    ctx.lineTo(1110, 820);
                    ctx.closePath();

                    const radLeft = ctx.createRadialGradient(1250, 650, 20, 1250, 650, 320);
                    radLeft.addColorStop(0, '#0b355c');
                    radLeft.addColorStop(0.45, '#061c3a');
                    radLeft.addColorStop(1, '#05100c');
                    ctx.fillStyle = radLeft;
                    ctx.fill();

                    ctx.strokeStyle = '#00CCFF';
                    ctx.lineWidth = 2.5;
                    ctx.stroke();

                    ctx.clip();

                    ctx.strokeStyle = 'rgba(0, 204, 255, 0.04)';
                    ctx.lineWidth = 1;
                    for (let gy = 480; gy < 830; gy += 3) {
                        ctx.beginPath(); ctx.moveTo(1000, gy); ctx.lineTo(1500, gy); ctx.stroke();
                    }

                    ctx.beginPath();
                    ctx.moveTo(1055, 490); ctx.lineTo(1250, 490); ctx.lineTo(1120, 750); ctx.closePath();
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)'; ctx.fill();

                    ctx.fillStyle = 'rgba(0, 204, 255, 0.18)';
                    ctx.fillRect(1070, 495, 325, 22);
                    ctx.strokeStyle = '#00CCFF';
                    ctx.lineWidth = 1.2;
                    ctx.strokeRect(1070, 495, 325, 22);

                    ctx.font = 'bold 11px monospace';
                    ctx.fillStyle = '#00E5FF';
                    ctx.textAlign = 'center';
                    ctx.fillText('INFERNAL DEEP MONITOR', 1232, 510);

                    ctx.fillStyle = 'rgba(0, 204, 255, 0.08)';
                    ctx.fillRect(1075, 523, 318, 112);
                    ctx.strokeStyle = 'rgba(0, 204, 255, 0.4)';
                    ctx.lineWidth = 1;
                    ctx.strokeRect(1075, 523, 318, 112);

                    ctx.font = 'bold 8.5px monospace';
                    ctx.fillStyle = '#38bdf8';
                    ctx.textAlign = 'left';
                    ctx.fillText('ABYSSAL DEEP SECTOR OUTLINE:', 1082, 535);

                    // Sector 1: Demon Wings
                    ctx.strokeStyle = '#FF3344'; ctx.lineWidth = 1.2;
                    ctx.strokeRect(1080, 542, 90, 88);
                    ctx.fillStyle = 'rgba(255, 51, 68, 0.10)'; ctx.fillRect(1080, 542, 90, 88);

                    ctx.save();
                    ctx.translate(1125, 580);
                    ctx.strokeStyle = '#ff3344';
                    ctx.fillStyle = 'rgba(255, 51, 68, 0.25)';
                    ctx.lineWidth = 1.5;
                    ctx.beginPath();
                    ctx.moveTo(0, 5);
                    ctx.bezierCurveTo(-12, -15, -30, -12, -33, 2);
                    ctx.bezierCurveTo(-24, 8, -18, 18, -10, 10);
                    ctx.bezierCurveTo(-6, 15, -3, 12, 0, 5);
                    ctx.closePath(); ctx.fill(); ctx.stroke();

                    ctx.beginPath();
                    ctx.moveTo(0, 5);
                    ctx.bezierCurveTo(12, -15, 30, -12, 33, 2);
                    ctx.bezierCurveTo(24, 8, 18, 18, 10, 10);
                    ctx.bezierCurveTo(6, 15, 3, 12, 0, 5);
                    ctx.closePath(); ctx.fill(); ctx.stroke();

                    ctx.beginPath(); ctx.moveTo(0, 5); ctx.lineTo(-33, 2); ctx.stroke();
                    ctx.beginPath(); ctx.moveTo(0, 5); ctx.lineTo(33, 2); ctx.stroke();
                    ctx.restore();

                    ctx.font = 'bold 7px monospace'; ctx.textAlign = 'center'; ctx.fillStyle = '#FF3344';
                    ctx.fillText('SEC 1: SATAN DOMAIN', 1125, 622);

                    // Sector 2: Irregular Lava Lake Polygon
                    ctx.strokeStyle = '#FFCC00'; ctx.lineWidth = 1.2;
                    ctx.strokeRect(1178, 542, 90, 88);
                    ctx.fillStyle = 'rgba(255, 204, 0, 0.10)'; ctx.fillRect(1178, 542, 90, 88);

                    ctx.save();
                    ctx.translate(1223, 578);
                    ctx.strokeStyle = '#ffaa00';
                    ctx.fillStyle = 'rgba(255, 170, 0, 0.3)';
                    ctx.lineWidth = 1.5;
                    ctx.beginPath();
                    ctx.moveTo(-28, -10);
                    ctx.lineTo(-10, -20);
                    ctx.lineTo(16, -16);
                    ctx.lineTo(28, -4);
                    ctx.lineTo(24, 16);
                    ctx.lineTo(2, 22);
                    ctx.lineTo(-22, 14);
                    ctx.lineTo(-28, 4);
                    ctx.closePath();
                    ctx.fill(); ctx.stroke();
                    ctx.strokeStyle = '#ffe600'; ctx.lineWidth = 1;
                    ctx.beginPath(); ctx.moveTo(-10, -20); ctx.lineTo(2, 22); ctx.stroke();
                    ctx.beginPath(); ctx.moveTo(-28, 4); ctx.lineTo(16, -16); ctx.stroke();
                    ctx.restore();

                    ctx.font = 'bold 7px monospace'; ctx.textAlign = 'center'; ctx.fillStyle = '#FFCC00';
                    ctx.fillText('SEC 2: MOLTEN BASIN', 1223, 622);

                    // Sector 3: Sacrificial Altar Hexagon
                    ctx.strokeStyle = '#00FF66'; ctx.lineWidth = 1.2;
                    ctx.strokeRect(1276, 542, 112, 88);
                    ctx.fillStyle = 'rgba(0, 255, 102, 0.10)'; ctx.fillRect(1276, 542, 112, 88);

                    ctx.save();
                    ctx.translate(1332, 578);
                    ctx.strokeStyle = '#00ff66';
                    ctx.fillStyle = 'rgba(0, 255, 102, 0.25)';
                    ctx.lineWidth = 1.5;
                    ctx.beginPath();
                    for (let a = 0; a < 6; a++) {
                        const ang = (Math.PI / 3) * a;
                        const hx = 20 * Math.cos(ang);
                        const hy = 20 * Math.sin(ang);
                        if (a === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
                    }
                    ctx.closePath(); ctx.fill(); ctx.stroke();
                    ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.stroke();
                    ctx.beginPath(); ctx.arc(0, 0, 3.5, 0, Math.PI * 2); ctx.fill();
                    ctx.restore();

                    ctx.font = 'bold 7px monospace'; ctx.textAlign = 'center'; ctx.fillStyle = '#00FF66';
                    ctx.fillText('SEC 3: SACRIFICE ALTAR', 1332, 622);

                    // Cerberus Diagram
                    ctx.fillStyle = 'rgba(0, 204, 255, 0.08)';
                    ctx.fillRect(1098, 642, 330, 138);
                    ctx.strokeStyle = 'rgba(0, 204, 255, 0.4)';
                    ctx.lineWidth = 1;
                    ctx.strokeRect(1098, 642, 330, 138);

                    ctx.font = 'bold 9px monospace';
                    ctx.fillStyle = '#ef4444'; ctx.textAlign = 'left';
                    ctx.fillText('SUBJECT: CERBERUS / HELLHOUND DIAGRAM', 1106, 655);

                    ctx.save();
                    ctx.translate(1150, 712);

                    ctx.strokeStyle = '#ef4444';
                    ctx.lineWidth = 1.8;
                    ctx.beginPath(); ctx.moveTo(-16, 8); ctx.lineTo(-22, 24); ctx.lineTo(-18, 25); ctx.stroke();
                    ctx.beginPath(); ctx.moveTo(-8, 8); ctx.lineTo(-12, 24); ctx.lineTo(-8, 25); ctx.stroke();
                    ctx.beginPath(); ctx.moveTo(10, 8); ctx.lineTo(8, 24); ctx.lineTo(12, 25); ctx.stroke();
                    ctx.beginPath(); ctx.moveTo(18, 8); ctx.lineTo(18, 24); ctx.lineTo(22, 25); ctx.stroke();

                    ctx.fillStyle = 'rgba(239, 68, 68, 0.25)';
                    ctx.beginPath(); ctx.ellipse(0, 2, 22, 11, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

                    ctx.beginPath();
                    ctx.moveTo(-22, 2);
                    ctx.quadraticCurveTo(-32, -8, -28, -18);
                    ctx.stroke();
                    ctx.fillStyle = '#ff2200';
                    ctx.beginPath(); ctx.arc(-28, -18, 3, 0, Math.PI * 2); ctx.fill();

                    const drawHead = (hx, hy, angle) => {
                        ctx.save();
                        ctx.translate(hx, hy);
                        ctx.rotate(angle);
                        ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2;
                        ctx.beginPath(); ctx.moveTo(0, 10); ctx.lineTo(0, 0); ctx.stroke();
                        ctx.fillStyle = 'rgba(239, 68, 68, 0.3)';
                        ctx.beginPath(); ctx.arc(0, -2, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
                        ctx.beginPath(); ctx.moveTo(3, -4); ctx.lineTo(10, -2); ctx.lineTo(3, 1); ctx.closePath(); ctx.fill(); ctx.stroke();
                        ctx.beginPath(); ctx.moveTo(-2, -6); ctx.lineTo(-4, -11); ctx.lineTo(1, -6); ctx.fill(); ctx.stroke();
                        ctx.fillStyle = '#ff0000';
                        ctx.beginPath(); ctx.arc(2, -3, 1.2, 0, Math.PI * 2); ctx.fill();
                        ctx.restore();
                    };

                    drawHead(-12, -8, -0.35);
                    drawHead(0, -12, 0);
                    drawHead(12, -8, 0.35);

                    ctx.restore();

                    ctx.font = 'bold 8.5px monospace'; ctx.textAlign = 'left';
                    ctx.fillStyle = '#f87171';
                    ctx.fillText('ENTITY ID: CERBERUS-X', 1208, 672);
                    ctx.fillText('THREAT LEVEL: OMEGA-MAX', 1208, 687);
                    ctx.fillStyle = '#FFCC00';
                    ctx.fillText('STATUS: UNKNOWN', 1208, 702);
                    ctx.fillText('ANATOMY DATA: UNKNOWN', 1208, 717);
                    ctx.fillText('WEAKNESS: UNKNOWN', 1208, 732);

                    ctx.fillStyle = 'rgba(239, 68, 68, 0.2)';
                    ctx.fillRect(1106, 746, 314, 20);
                    ctx.strokeStyle = '#ef4444';
                    ctx.strokeRect(1106, 746, 314, 20);
                    ctx.font = 'bold 8.5px monospace';
                    ctx.fillStyle = '#ff6666';
                    ctx.textAlign = 'center';
                    ctx.fillText('⚠️ DETAILED SPECIFICATIONS: UNKNOWN', 1263, 760);

                    ctx.restore(); // end Screen 1

                    // 3B. CENTER SCREEN: GLOBAL STRATEGIC COMMAND & WORLD THEATER MAP
                    ctx.save();
                    ctx.beginPath();
                    ctx.moveTo(1403, 490);
                    ctx.lineTo(1797, 490);
                    ctx.lineTo(1755, 740);
                    ctx.lineTo(1445, 740);
                    ctx.closePath();

                    const gradCenter = ctx.createRadialGradient(1600, 630, 20, 1600, 630, 300);
                    gradCenter.addColorStop(0, '#0c3a6b');
                    gradCenter.addColorStop(0.45, '#071f40');
                    gradCenter.addColorStop(1, '#05100c');
                    ctx.fillStyle = gradCenter;
                    ctx.fill();

                    ctx.strokeStyle = '#00E5FF';
                    ctx.lineWidth = 2.5;
                    ctx.stroke();

                    ctx.clip();

                    ctx.strokeStyle = 'rgba(0, 229, 255, 0.04)';
                    ctx.lineWidth = 1;
                    for (let gy = 480; gy < 750; gy += 3) {
                        ctx.beginPath(); ctx.moveTo(1400, gy); ctx.lineTo(1800, gy); ctx.stroke();
                    }

                    ctx.beginPath();
                    ctx.moveTo(1403, 490); ctx.lineTo(1620, 490); ctx.lineTo(1480, 740); ctx.closePath();
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)'; ctx.fill();

                    ctx.fillStyle = 'rgba(0, 229, 255, 0.18)';
                    ctx.fillRect(1410, 495, 380, 24);
                    ctx.strokeStyle = '#00E5FF';
                    ctx.lineWidth = 1.2;
                    ctx.strokeRect(1410, 495, 380, 24);

                    ctx.font = 'bold 11px monospace';
                    ctx.fillStyle = '#ffffff';
                    ctx.textAlign = 'center';
                    ctx.fillText('GLOBAL STRATEGIC COMMAND - WORLD THEATER MAP', 1600, 511);

                    ctx.strokeStyle = 'rgba(0, 229, 255, 0.22)';
                    ctx.lineWidth = 0.8;
                    for (let latY = 530; latY <= 720; latY += 22) {
                        ctx.beginPath(); ctx.moveTo(1400, latY); ctx.lineTo(1800, latY); ctx.stroke();
                        ctx.font = 'bold 7px monospace'; ctx.fillStyle = 'rgba(0, 229, 255, 0.75)';
                        ctx.textAlign = 'left';
                        ctx.fillText(`${90 - Math.round((latY - 530) * 0.9)}°N`, 1432, latY - 2);
                    }
                    for (let lonX = 1430; lonX <= 1770; lonX += 30) {
                        ctx.beginPath();
                        ctx.moveTo(lonX, 525);
                        ctx.bezierCurveTo(lonX + (1600 - lonX) * 0.12, 600, lonX + (1600 - lonX) * 0.12, 680, lonX, 735);
                        ctx.stroke();
                    }

                    ctx.strokeStyle = 'rgba(0, 229, 255, 0.85)';
                    ctx.fillStyle = 'rgba(0, 229, 255, 0.18)';
                    ctx.lineWidth = 1.2;

                    // North America
                    ctx.beginPath();
                    ctx.moveTo(1465, 580);
                    ctx.lineTo(1490, 573);
                    ctx.lineTo(1530, 577);
                    ctx.lineTo(1525, 610);
                    ctx.lineTo(1512, 617);
                    ctx.lineTo(1508, 613);
                    ctx.lineTo(1495, 635);
                    ctx.lineTo(1480, 615);
                    ctx.lineTo(1468, 595);
                    ctx.closePath(); ctx.fill(); ctx.stroke();

                    // South America
                    ctx.beginPath();
                    ctx.moveTo(1495, 635);
                    ctx.lineTo(1528, 643);
                    ctx.lineTo(1522, 700);
                    ctx.lineTo(1502, 685);
                    ctx.lineTo(1490, 653);
                    ctx.closePath(); ctx.fill(); ctx.stroke();

                    // Eurasia
                    ctx.beginPath();
                    ctx.moveTo(1560, 583);
                    ctx.lineTo(1578, 567);
                    ctx.lineTo(1595, 567);
                    ctx.lineTo(1645, 565);
                    ctx.lineTo(1740, 573);
                    ctx.lineTo(1745, 610);
                    ctx.lineTo(1700, 630);
                    ctx.lineTo(1670, 650);
                    ctx.lineTo(1655, 623);
                    ctx.lineTo(1615, 625);
                    ctx.lineTo(1610, 607);
                    ctx.lineTo(1560, 587);
                    ctx.closePath(); ctx.fill(); ctx.stroke();

                    // Africa
                    ctx.beginPath();
                    ctx.moveTo(1570, 610);
                    ctx.lineTo(1615, 613);
                    ctx.lineTo(1622, 645);
                    ctx.lineTo(1595, 687);
                    ctx.lineTo(1568, 650);
                    ctx.closePath(); ctx.fill(); ctx.stroke();

                    // Australia
                    ctx.beginPath();
                    ctx.moveTo(1705, 665);
                    ctx.lineTo(1748, 660);
                    ctx.lineTo(1742, 700);
                    ctx.lineTo(1702, 691);
                    ctx.closePath(); ctx.fill(); ctx.stroke();

                    // Japan Islands Dot
                    ctx.beginPath(); ctx.arc(1748, 595, 3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

                    const campaignLocations = [
                        { name: 'LOC-01 AIRPORT', lat: '37.6° N', lon: '122.3° W', x: 1485, y: 600, boxX: 1438, boxY: 617 },
                        { name: 'LOC-02 SUBWAY',  lat: '40.7° N', lon: '73.9° W',  x: 1520, y: 593, boxX: 1452, boxY: 563 },
                        { name: 'LOC-03 BANK',    lat: '51.5° N', lon: '0.1° W',   x: 1570, y: 575, boxX: 1545, boxY: 545 },
                        { name: 'LOC-04 YACHT',   lat: '25.7° N', lon: '80.1° W',  x: 1510, y: 630, boxX: 1448, boxY: 655 },
                        { name: 'LOC-05 HOTEL',   lat: '47.3° N', lon: '8.5° E',   x: 1592, y: 585, boxX: 1602, boxY: 600 },
                        { name: 'LOC-06 EXPRESS', lat: '55.7° N', lon: '37.6° E',  x: 1640, y: 571, boxX: 1660, boxY: 550 },
                    ];

                    campaignLocations.forEach(loc => {
                        ctx.fillStyle = '#00FF66';
                        ctx.beginPath(); ctx.arc(loc.x, loc.y, 3, 0, Math.PI * 2); ctx.fill();
                        ctx.strokeStyle = '#00FF66'; ctx.lineWidth = 1;
                        ctx.beginPath(); ctx.arc(loc.x, loc.y, 6, 0, Math.PI * 2); ctx.stroke();

                        ctx.strokeStyle = 'rgba(0, 229, 255, 0.6)';
                        ctx.lineWidth = 0.8;
                        ctx.beginPath(); ctx.moveTo(loc.x, loc.y); ctx.lineTo(loc.boxX + 35, loc.boxY + 9); ctx.stroke();

                        ctx.fillStyle = 'rgba(6, 28, 22, 0.88)';
                        ctx.strokeStyle = '#00E5FF';
                        ctx.lineWidth = 0.8;
                        const w = 92;
                        const h = 18;
                        ctx.fillRect(loc.boxX, loc.boxY, w, h);
                        ctx.strokeRect(loc.boxX, loc.boxY, w, h);

                        ctx.font = 'bold 6.5px monospace';
                        ctx.fillStyle = '#00E5FF'; ctx.textAlign = 'left';
                        ctx.fillText(loc.name, loc.boxX + 3, loc.boxY + 7);
                        ctx.fillStyle = '#ffffff';
                        ctx.fillText(`[${loc.lat}, ${loc.lon}]`, loc.boxX + 3, loc.boxY + 15);
                    });

                    ctx.restore(); // end Screen 2

                    // 3C. RIGHT SCREEN
                    ctx.save();
                    ctx.beginPath();
                    ctx.moveTo(1797, 490);
                    ctx.lineTo(2145, 490);
                    ctx.lineTo(2090, 820);
                    ctx.lineTo(1755, 740);
                    ctx.closePath();

                    const gradRight = ctx.createRadialGradient(1950, 650, 20, 1950, 650, 320);
                    gradRight.addColorStop(0, '#0b355c');
                    gradRight.addColorStop(0.45, '#061c3a');
                    gradRight.addColorStop(1, '#05100c');
                    ctx.fillStyle = gradRight;
                    ctx.fill();

                    ctx.strokeStyle = '#00CCFF';
                    ctx.lineWidth = 2.0;
                    ctx.stroke();

                    ctx.clip();

                    ctx.strokeStyle = 'rgba(0, 204, 255, 0.04)';
                    ctx.lineWidth = 1;
                    for (let gy = 480; gy < 830; gy += 3) {
                        ctx.beginPath(); ctx.moveTo(1750, gy); ctx.lineTo(2200, gy); ctx.stroke();
                    }

                    ctx.beginPath();
                    ctx.moveTo(1797, 490); ctx.lineTo(1980, 490); ctx.lineTo(1850, 750); ctx.closePath();
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)'; ctx.fill();

                    ctx.fillStyle = 'rgba(0, 204, 255, 0.15)';
                    ctx.fillRect(1790, 495, 312, 22);
                    ctx.strokeStyle = '#00CCFF';
                    ctx.lineWidth = 1.2;
                    ctx.strokeRect(1790, 495, 312, 22);

                    ctx.font = 'bold 11px monospace';
                    ctx.fillStyle = '#00E5FF';
                    ctx.textAlign = 'center';
                    ctx.fillText('PERSONNEL & TRAIN TELEMETRY', 1946, 510);

                    ctx.fillStyle = 'rgba(0, 204, 255, 0.08)';
                    ctx.fillRect(1790, 523, 320, 112);
                    ctx.strokeStyle = 'rgba(0, 204, 255, 0.4)';
                    ctx.lineWidth = 1;
                    ctx.strokeRect(1790, 523, 320, 112);

                    ctx.font = 'bold 8.5px monospace';
                    ctx.fillStyle = '#38bdf8'; ctx.textAlign = 'left';
                    ctx.fillText('PERSONNEL VITAL SIGNS MONITORING:', 1796, 535);

                    const personnelList = [
                        { name: 'SPECTRE (AGENT)', status: 'ACTIVE', bpm: 72, o2: '98%', hp: '100%' },
                        { name: 'NEXUS (OPERATOR)', status: 'ONLINE', bpm: 68, o2: '99%', hp: '100%' },
                        { name: 'OVERLORD (COMMANDER)', status: 'STANDBY', bpm: 75, o2: '97%', hp: '100%' },
                    ];

                    personnelList.forEach((p, i) => {
                        const py = 544 + i * 27;
                        ctx.fillStyle = '#0a1a30'; ctx.fillRect(1814, py, 20, 20);
                        ctx.strokeStyle = '#00E5FF'; ctx.strokeRect(1814, py, 20, 20);
                        ctx.fillStyle = '#00E5FF';
                        ctx.beginPath(); ctx.arc(1824, py + 7, 3.5, 0, Math.PI * 2); ctx.fill();
                        ctx.beginPath(); ctx.arc(1824, py + 18, 6, Math.PI, 0); ctx.fill();

                        ctx.font = 'bold 7.5px monospace';
                        ctx.fillStyle = '#ffffff'; ctx.fillText(p.name, 1838, py + 7);
                        ctx.fillStyle = '#00FF66'; ctx.fillText(`[${p.status}]`, 1838, py + 16);

                        ctx.fillStyle = '#38bdf8';
                        ctx.fillText(`HR: ${p.bpm} BPM | O2: ${p.o2} | VITAL: ${p.hp}`, 1930, py + 11);

                        ctx.strokeStyle = '#00FF66'; ctx.lineWidth = 1;
                        ctx.beginPath();
                        const ecgX = 2065;
                        ctx.moveTo(ecgX, py + 9);
                        ctx.lineTo(ecgX + 8, py + 9);
                        ctx.lineTo(ecgX + 11, py + 2);
                        ctx.lineTo(ecgX + 15, py + 16);
                        ctx.lineTo(ecgX + 18, py + 9);
                        ctx.lineTo(ecgX + 30, py + 9);
                        ctx.stroke();
                    });

                    ctx.fillStyle = 'rgba(0, 204, 255, 0.08)';
                    ctx.fillRect(1795, 642, 335, 138);
                    ctx.strokeStyle = 'rgba(0, 204, 255, 0.4)';
                    ctx.lineWidth = 1;
                    ctx.strokeRect(1795, 642, 335, 138);

                    ctx.font = 'bold 8.5px monospace';
                    ctx.fillStyle = '#38bdf8'; ctx.textAlign = 'left';
                    ctx.fillText('ARMORED EXPRESS & BRIDGE LAYOUT:', 1802, 655);

                    ctx.strokeStyle = '#00E5FF';
                    ctx.lineWidth = 1.2;
                    ctx.fillStyle = 'rgba(0, 229, 255, 0.15)';

                    const trainStartX = 1802;
                    const trainY = 663;
                    for (let c = 0; c < 6; c++) {
                        const cx = trainStartX + c * 22;
                        ctx.fillRect(cx, trainY, 19, 9);
                        ctx.strokeRect(cx, trainY, 19, 9);
                    }
                    ctx.beginPath();
                    ctx.moveTo(trainStartX + 132, trainY);
                    ctx.lineTo(trainStartX + 144, trainY + 4.5);
                    ctx.lineTo(trainStartX + 132, trainY + 9);
                    ctx.closePath(); ctx.fill(); ctx.stroke();

                    ctx.fillStyle = '#081220';
                    ctx.fillRect(1802, 678, 145, 45);
                    ctx.strokeStyle = '#00E5FF';
                    ctx.lineWidth = 1.2;
                    ctx.strokeRect(1802, 678, 145, 45);

                    ctx.fillStyle = '#00CCFF';
                    ctx.fillRect(1808, 682, 24, 7);
                    ctx.fillRect(1836, 682, 24, 7);
                    ctx.fillRect(1874, 682, 32, 7);

                    ctx.fillRect(1808, 712, 24, 7);
                    ctx.fillRect(1874, 712, 32, 7);

                    ctx.font = 'bold 6.5px monospace'; ctx.fillStyle = '#00FF66';
                    ctx.fillText('COMMAND BRIDGE (CAR 4)', 1806, 702);

                    ctx.font = 'bold 8px monospace';
                    ctx.fillStyle = '#ffffff';
                    ctx.fillText('ARMORED EXPRESS SPECS:', 1955, 682);

                    ctx.font = '7.5px monospace'; ctx.fillStyle = '#38bdf8';
                    ctx.fillText('SPEED: 240 KM/H', 1955, 695);
                    ctx.fillText('STATUS: CRUISING', 1955, 707);
                    ctx.fillText('CARRIAGES: 06 UNITS', 1955, 719);
                    ctx.fillText('DEFENSE: MAX LOCKDOWN', 1955, 731);

                    ctx.fillStyle = 'rgba(0, 255, 102, 0.15)';
                    ctx.fillRect(1802, 752, 318, 18);
                    ctx.strokeStyle = '#00FF66';
                    ctx.lineWidth = 1;
                    ctx.strokeRect(1802, 752, 318, 18);
                    ctx.font = 'bold 8.5px monospace'; ctx.fillStyle = '#00FF66';
                    ctx.textAlign = 'center';
                    ctx.fillText('SYSTEM STATUS: ALL SECURE', 1961, 765);

                    ctx.restore(); // end Screen 3

                    ctx.restore(); // end 3 screens block

                    // --- 5. 右侧房间其余空间规划占位（潜艇基地 / 车站&列车 / 主控室，纯视觉无碰撞，待后续逐一替换） ---
                    ctx.save();
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';

                    // 5A. 潜艇基地：干船坞/潜艇 (1C) 与设备区/轨道/岸电/通道/小车停放地面 (1B2) 已由正式美术替换；
                    //     蓝色装甲门预留带 (3c) 独立叠加于正式地面之上，装填吊臂占位 (1D) 叠加于最上层，待第三次替换。

                    // 5B. 车站&列车：6 节满编装甲列车与主轨已由 1F 独立道具层 getEastArmoredTrainProp 实装，
                    //     北侧额外铁道已由 1E 独立道具层 getEastStationSidingTrackProp 实装；
                    //     站台地面层已由 level7_test_station_platform.js 正式实装，站台门（三扇连体动态屏蔽门）与
                    //     站台控制台（两层行车调度台）已分别由独立动态道具层正式实装（均为纯视觉无碰撞）。
                    ctx.save();
                    ctx.translate(2413.8, 1514.2);
                    ctx.rotate(-0.5824); // -33.37° 与现有列车走向严格一致

                    // (1) 站台正式地面层（严格沿用原黄色六边形阶梯占位范围，平铺绘制）
                    drawEastStationPlatform(ctx);

                    // (2) 原红色额外铁轨占位已由独立道具层 getEastStationSidingTrackProp 正式实装（纯视觉无碰撞）

                    // (3) 原绿色站台控制台占位已由独立动态道具层 getEastStationConsoleProp 正式实装（纯视觉无碰撞）

                    // (4) 原蓝色站台门占位已由独立动态道具层 getEastStationPlatformDoorsProp 正式实装（纯视觉无碰撞）

                    ctx.restore();

                    // 5D. 主控室主体双圈（内圈主控室 + 玻璃夹层环带）、水平连接通道、西侧切口留空、两扇门占位与内部控制台/座椅占位
                    //     纯占位无碰撞无开合逻辑；外圈/玻璃夹层其余部分/通道净宽与周边区域严格保持不变
                    ctx.save();
                    const crCx = 2600.4;
                    const crCy = 1168.9;
                    const crROut = 115.6;
                    const crRIn = 88.0;

                    // (a) 水平连接通道：两条边线严格水平平行 (y = 1135.0 / 1221.0，净宽 86.0px，中线 y = 1178.0)
                    //     西端贴合停机坪外安全网东侧折边，东端经西侧切口留空直通主控室内圈
                    const corYTop = 1135.0;
                    const corYBot = 1221.0;
                    const corH = corYBot - corYTop; // 86.0px
                    const corYMid = (corYTop + corYBot) * 0.5; // 1178.0
                    const hpCx = 2164.3;
                    const hpCy = 1172.4;
                    const hpScale = 312.0 * (0.90 + 0.04808 / 0.25096); // 与 level7_test_helipad.js OUTER_SCALE 严格一致
                    const hpNW = { x: hpCx + (-0.17532) * hpScale, y: hpCy + (-0.45641) * hpScale };
                    const hpApex = { x: hpCx + (0.42917) * hpScale, y: hpCy + (0.01795) * hpScale };
                    const hpSW = { x: hpCx + (-0.34712) * hpScale, y: hpCy + (0.52885) * hpScale };
                    const xOnSeg = (a, b, y) => a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x);
                    const corWestTopX = xOnSeg(hpNW, hpApex, corYTop);
                    const corWestBotX = xOnSeg(hpSW, hpApex, corYBot);
                    const corEastTopX = crCx - Math.sqrt(crROut * crROut - (corYTop - crCy) * (corYTop - crCy));
                    const corEastBotX = crCx - Math.sqrt(crROut * crROut - (corYBot - crCy) * (corYBot - crCy));
                    const corAngTop = Math.atan2(corYTop - crCy, corEastTopX - crCx);
                    const corAngBot = Math.atan2(corYBot - crCy, corEastBotX - crCx);

                    // 西侧切口留空：内圈 (R=88.0) 与通道上下边线 (y=1135.0 / 1221.0) 的交点与角度，切口净宽 86.0px
                    const inEastTopX = crCx - Math.sqrt(crRIn * crRIn - (corYTop - crCy) * (corYTop - crCy));
                    const inEastBotX = crCx - Math.sqrt(crRIn * crRIn - (corYBot - crCy) * (corYBot - crCy));
                    const inCutAngTop = Math.atan2(corYTop - crCy, inEastTopX - crCx);
                    const inCutAngBot = Math.atan2(corYBot - crCy, inEastBotX - crCx);

                    // 门槽几何参数（中门已实装双开自动玻璃门，入口门仍为占位；净高严格匹配通道净宽 86.0px）
                    const entryDoorX = 2498.0; // 严格位于外圈西交点(2497.2)与内圈西交点(2519.2)之间的西侧切口喉道内
                    const entryDoorW = 16.0;

                    // 通道室内地砖地面（与停机坪同模数同相位 27.456×27.456px 方格，无系留点，连续穿过中门与整备道具下方）
                    drawEastCorridorFloor(ctx, {
                        corYTop,
                        corYBot,
                        entryDoorX,
                        hpCx,
                        hpCy,
                        hpScale,
                    });

                    // (b) 主控室环形玻璃夹层底色已并入 getEastControlRoomGlassInterlayerProp 真半透明黄银玻璃层（画在所有地面层之上），
                    //     此处不再铺设阻挡地面贴图的底层色块，确保下方菱形钢板与相邻船坞/主控室地面清晰透出。

                    // (c) 主控室内部金属防滑花纹钢板地板（严格限定在内圈 R=88.0 + 西侧入口门喉道，不侵入玻璃夹层与通道）
                    drawEastControlRoomFloor(ctx, {
                        crCx,
                        crCy,
                        rIn: crRIn,
                        corYTop,
                        corYBot,
                        entryDoorX,
                    });

                    // 通道中门与主控室入口门均已正式实装，原两处橙色门占位与占位文字已全部移除

                    // (d2) 水平通道 · 停机坪整备区四件设备（地面电源车、液压油源车、氮气充填车、飞行装具架）均已正式实装，
                    //      由独立道具层 1E2 绘制，原蓝色占位全部移除。

                    // (e)/(f) 三台控制台（北侧扇形台 1、南侧扇形台 2、东侧五联屏弧形台）及对应三张座椅均已实装，原绿/红占位全部移除。

                    // 主控室地板已正式铺设，原“主控室”占位文字同步移除
                    ctx.restore();

                    ctx.restore();

                    ctx.restore();
                
                        })(octx);
                        octx.restore();
                        window.__l7TestBlueprintCache = off;
                    }
                    ctx.imageSmoothingEnabled = false;
                    ctx.drawImage(window.__l7TestBlueprintCache, P.x, P.y);
                    ctx.imageSmoothingEnabled = true;
                },
            },

            // =========================================================
            // 1B. 东侧房间 · 三角高架停机坪与百眼防务倾转旋翼机（正式美术，Hero 级）
            //     唯一位置/朝向/缩放配置入口：改此对象即可整件等比移动/旋转/缩放
            // =========================================================
            getEastHelipadTiltrotorProp({ cx: 2164.3, cy: 1172.4, angle: 0, scale: 1.0 }),

            // =========================================================
            // 1B2. 东侧房间 · 船坞设备区地面、通道、小车停放标线、龙门架轨道与岸电管线站（第二次落地）
            // =========================================================
            getEastDockGroundAndFixedFacilitiesProp({
                originX: 2140.1,
                originY: 496.3,
                angle: Math.atan2(1206.3 - 496.3, 3045.1 - 2140.1),
            }),

            // 1B2b. 东侧房间 · 鱼雷小车（2×Mk 48 + 2×Mk 54）& 三叉戟重型小车（1×D5 + 2×Mk 54，纯视觉本轮无碰撞无联动）
            getEastDockTorpedoAndTridentTrolleysProp({
                originX: 2140.1,
                originY: 496.3,
                angle: Math.atan2(1206.3 - 496.3, 3045.1 - 2140.1),
            }),

            // =========================================================
            // 1B3. 东侧房间 · 两扇船用水密/防火重型装甲门 (D-01 西北扇 / D-02 东南扇，替换原橙色占位)
            // =========================================================
            ...getEastDockArmoredDoorsProps({
                originX: 2140.1,
                originY: 496.3,
                angle: Math.atan2(1206.3 - 496.3, 3045.1 - 2140.1),
            }),

            // =========================================================
            // 1C. 东侧房间 · 俄亥俄级 SSGN 巡航导弹核潜艇 + 干船坞坞底/支撑鞍座（正式美术，第一次落地）
            // =========================================================
            getEastSubmarineDrydockProp({
                originX: 2140.1,
                originY: 496.3,
                angle: Math.atan2(1206.3 - 496.3, 3045.1 - 2140.1),
            }),

            // 1C2. 岸电/管线跨坞接至潜艇西南舷侧（静态悬垂电缆与管线，绘于潜艇之上、吊臂占位之下）
            getEastDockUmbilicalConnectionsProp({
                originX: 2140.1,
                originY: 496.3,
                angle: Math.atan2(1206.3 - 496.3, 3045.1 - 2140.1),
            }),

            // 1C3. 前甲板登船梯（与跨坞电缆同倾角，跨接西南坞沿与前圆舱口 s=902 旁前甲板）
            getEastDockBoardingGangwayProp({
                originX: 2140.1,
                originY: 496.3,
                angle: Math.atan2(1206.3 - 496.3, 3045.1 - 2140.1),
            }),

            // =========================================================
            // 1D. 龙门架本体 & 装填吊臂本体（静态停放与静态对齐，可动结构分件预留支点；
            //     龙门架跨双轨停于 s=216..308，装填吊臂空吊钩精准垂直对齐西南排 #6 空舱位）
            // =========================================================
            getEastDockCranesProp({
                originX: 2140.1,
                originY: 496.3,
                angle: Math.atan2(1206.3 - 496.3, 3045.1 - 2140.1),
            }),

            // =========================================================
            // 1E. 东侧房间 · 主控室北侧扇形工作台 1、南侧扇形工作台 2、东侧五联屏弧形控制台（含各自座椅）与旧化玻璃夹层（无碰撞）
            // =========================================================
            getEastControlRoomNorthConsoleProp({
                crCx: 2600.4,
                crCy: 1168.9,
            }),
            getEastControlRoomSouthConsoleProp({
                crCx: 2600.4,
                crCy: 1168.9,
            }),
            getEastControlRoomEastConsoleProp({
                crCx: 2600.4,
                crCy: 1168.9,
            }),
            // 1E-props. 主控室北侧空档单具红灭火器 & 南侧空档壁挂橙色信号枪与红柄双头安全锤（纯视觉无碰撞）
            getEastControlRoomFireExtinguisherProp({
                crCx: 2600.4,
                crCy: 1168.9,
            }),
            getEastControlRoomFlareGunProp({
                crCx: 2600.4,
                crCy: 1168.9,
            }),
            getEastControlRoomSafetyHammerProp({
                crCx: 2600.4,
                crCy: 1168.9,
            }),
            getEastCorridorGlassProp(),
            getEastCorridorMidGlassDoorProp(),
            getEastControlRoomGlassInterlayerProp({
                crCx: 2600.4,
                crCy: 1168.9,
            }),
            getEastCorridorEntryArmoredDoorProp(),

            // =========================================================
            // 1E2. 东侧房间 · 水平通道整备区正式设备（西段 GPU + 液压车；东段 氮气充填车 + 独立头盔架 + 独立飞行服架，纯视觉无碰撞）
            // =========================================================
            getEastCorridorGpuCartProp({
                cx: 2326.0,
                cy: 1148.0,
            }),
            getEastCorridorHydraulicCartProp({
                cx: 2328.0,
                cy: 1209.25,
            }),
            getEastCorridorNitrogenCartProp({
                cx: 2440.5,
                cy: 1208.25,
            }),
            getEastCorridorHelmetRackProp({
                cx: 2411.5,
                cy: 1145.5,
            }),
            getEastCorridorFlightSuitRackProp({
                cx: 2461.0,
                cy: 1147.5,
            }),

            // =========================================================
            // 1E-light. 东侧房间 · 车站站台嵌地边缘照明灯带（地面层一部分，蓝银冷白 + 单段做旧闪烁，纯视觉无碰撞）
            // =========================================================
            getEastStationPlatformLightingProp(),

            // =========================================================
            // 1E. 东侧房间 · 车站区冬日实装铁道（北侧尽头支线，含道岔/信号灯/车挡/积雪冰面融化，纯视觉无碰撞）
            //     置于装甲列车之前，确保列车上层车体与观测顶自然遮挡铁道南侧道岔边缘
            // =========================================================
            getEastStationSidingTrackProp({
                originX: 2413.8,
                originY: 1514.2,
                angle: -0.5824,
            }),

            // =========================================================
            // 1E-doors. 东侧房间 · 车站站台门（三扇连体动态屏蔽门，正常纯银玻璃 + 双向外滑开合，纯视觉无碰撞）
            // =========================================================
            getEastStationPlatformDoorsProp(),

            // =========================================================
            // 1E-console. 东侧房间 · 车站站台行车调度控制台（上层三联大屏 + 下层五台笔电，动态屏显与指示灯，纯视觉无碰撞）
            // =========================================================
            getEastStationConsoleProp(),

            // =========================================================
            // 1F. 东侧房间 · 列车区 6 节满编蓝灰迷彩装甲列车（BP-1 重甲 + 现代改装，纯视觉无碰撞）
            //     顺序 SW→NE：01 防空车 / 02 人员车 / 03 通信车 / 04 控制舱 / 05 动力舱 / 06 货舱(车头)
            // =========================================================
            getEastArmoredTrainProp({
                originX: 2413.8,
                originY: 1514.2,
                angle: -0.5824,
            }),

            // =========================================================
            // 1G. 东侧房间 · 车站站台悬臂吊挂站牌（3D 同透视立杆/横杆/斜拉杆/吊挂灯箱站牌+静态信息屏，跨越列车车顶上方，纯视觉无碰撞）
            // =========================================================
            getEastStationOverheadSignProp(),

            // =========================================================
            // 2. 4 扇重型自动防爆装甲门 (完全实装自动感应平移门系统，窄型紧凑装甲外壳，翡翠暗绿配色)
            // =========================================================
            // 1. 西侧上门: 连接 (1110,860)-(1124,860) 与 (1132,980)-(1146,980)
            {
                type: 'heavy_auto_door',
                cx: 1128,
                cy: 920,
                topX: 1117,
                topY: 860,
                botX: 1139,
                botY: 980,
                x: 1121,
                y: 859,
                w: 14,
                h: 122,
                angle: -0.1813,
                label: 'WEST UPPER HEAVY AUTO DOOR',
                displayName: 'HEAVY AUTO DOOR',
                hideLabel: true,
                points: [
                    { x: 1110, y: 860 },
                    { x: 1124, y: 860 },
                    { x: 1146, y: 980 },
                    { x: 1132, y: 980 }
                ]
            },
            // 2. 西侧下门: 连接 (1271,1775)-(1285,1775) 与 (1292,1895)-(1306,1895)
            {
                type: 'heavy_auto_door',
                cx: 1288.5,
                cy: 1835,
                topX: 1278,
                topY: 1775,
                botX: 1299,
                botY: 1895,
                x: 1281.5,
                y: 1774,
                w: 14,
                h: 122,
                angle: -0.173,
                label: 'WEST LOWER HEAVY AUTO DOOR',
                displayName: 'HEAVY AUTO DOOR',
                hideLabel: true,
                points: [
                    { x: 1271, y: 1775 },
                    { x: 1285, y: 1775 },
                    { x: 1306, y: 1895 },
                    { x: 1292, y: 1895 }
                ]
            },
            // 3. 东侧上门: 连接 (2076,860)-(2090,860) 与 (2054,980)-(2068,980)
            {
                type: 'heavy_auto_door',
                cx: 2072,
                cy: 920,
                topX: 2083,
                topY: 860,
                botX: 2061,
                botY: 980,
                x: 2065,
                y: 859,
                w: 14,
                h: 122,
                angle: 0.1813,
                label: 'EAST UPPER HEAVY AUTO DOOR',
                displayName: 'HEAVY AUTO DOOR',
                hideLabel: true,
                points: [
                    { x: 2090, y: 860 },
                    { x: 2076, y: 860 },
                    { x: 2054, y: 980 },
                    { x: 2068, y: 980 }
                ]
            },
            // 4. 东侧下门: 连接 (1915,1775)-(1929,1775) 与 (1894,1895)-(1908,1895)
            {
                type: 'heavy_auto_door',
                cx: 1911.5,
                cy: 1835,
                topX: 1922,
                topY: 1775,
                botX: 1901,
                botY: 1895,
                x: 1904.5,
                y: 1774,
                w: 14,
                h: 122,
                angle: 0.173,
                label: 'EAST LOWER HEAVY AUTO DOOR',
                displayName: 'HEAVY AUTO DOOR',
                hideLabel: true,
                points: [
                    { x: 1929, y: 1775 },
                    { x: 1915, y: 1775 },
                    { x: 1894, y: 1895 },
                    { x: 1908, y: 1895 }
                ]
            },

            // =========================================================
            // 3. 移植自 Level 8 的全新扇形战术主控台 (置于原右圆柱 1850, 920 位置，斜 45 度朝向下方大圆台)
            //    指挥讲台 (置于原左圆柱 1350, 920 位置，镜像 45 度朝向下方大圆台，2026-11-05)
            // =========================================================
            getSectorWorkstation(1850, 920, -Math.PI * 0.75, 1.0, 'EAST SECTOR COMMAND CONSOLE'),
            getPodium(1350, 920, Math.PI * 0.75, 1.0, 'WEST COMMAND PODIUM'),
            // =========================================================
            // 4. 圆形全包围控制台 ×4 (替代 R1/R2 长方形，2026-11-04)
            // 左侧2个横排，右侧2个横排，中间过道 50px（2026-11-05 收窄，碰撞半径65）
            // 已加碰撞体积（noCollision: false）
            // =========================================================
            getCircularPodWorkstation(1370, 1548, 0, 1.0, 'L7 LEFT POD A'),
            getCircularPodWorkstation(1510, 1548, 0, 1.0, 'L7 LEFT POD B'),
            getCircularPodWorkstation(1690, 1548, 0, 1.0, 'L7 RIGHT POD A'),
            getCircularPodWorkstation(1830, 1548, 0, 1.0, 'L7 RIGHT POD B'),
            // =========================================================
            // 5. 三联方形隔间控制台 ×2 (替代 R3 长方形，2026-11-05)
            // 左右各1个横排，中间过道 60px；上移与圆形舱保持距离
            // 已加碰撞体积（noCollision: false）
            // =========================================================
            getTripleCubicleWorkstation(1430, 1675, 0, 1.0, 'L7 LEFT TRIPLE CUBICLE'),
            getTripleCubicleWorkstation(1770, 1675, 0, 1.0, 'L7 RIGHT TRIPLE CUBICLE'),
            // =========================================================
            // 6. 服务器集群 ×3 (贴各自对应墙体布置，scale 0.85)
            // =========================================================
            getServerCluster(1600, 1910.5, 0, 0.85, 'L7 SERVER CLUSTER'),
            // 两侧斜墙各一个，沿墙平行并贴墙布置
            getServerCluster(1232.57, 1203.4, 4.5393, 0.85, 'L7 LEFT SERVER'),
            getServerCluster(1967.43, 1203.4, 1.7439, 0.85, 'L7 RIGHT SERVER'),
            // 7. 斜向缓冲通道系统对象（长 560×0.7=392px，宽 122×0.75=91.5px，转角 2.4633 平行左上外墙）
            {
                id: 'buffer_corridor_1',
                type: 'buffer_corridor_system',
                cx: 968.39,
                cy: 1042.98,
                length: 392,
                width: 91.5,
                angle: 2.4633,
                floorClipLocal: [
                    { x: -220.81, y: 45.75 },
                    { x: 196, y: 45.75 },
                    { x: 196, y: -45.75 },
                    { x: -171.19, y: -45.75 }
                ],
                door1Id: 'airtight_door_1',
                door2Id: 'airtight_door_2',
                sprayTriggerDist: 52,
                sprayDuration: 180,
                direction: null,
                stage: 'idle',
                airProgress: 0,
                liquidProgress: 0,
                airStatus: 'waiting',
                liquidStatus: 'waiting',
                airSpraying: false,
                liquidSpraying: false,
                sprayState: 'idle', // 'idle' | 'air_spray' | 'liquid_spray' | 'done'
                sprayTimer: 0,
                lastApproachSide: null,
                playerWasInDressing: false,
                airNozzleProps: [],
                liquidNozzleProps: [],
                noCollision: true,
                hideLabel: true,
                draw: function(ctx) {
                    drawBufferCorridorSystem(ctx, this);
                }
            },
            // 8. 缓冲通道 · 更衣区内部道具 (沿新角度 2.4633 重推，南侧洗手池/防护服架顺内斜切面微前移避开防爆门，保持净空 48.7~50.1px)
            getBufferDressingLockers(1060.11, 924.76, 2.4633 - Math.PI),
            getBufferDressingMonitor(993.82, 976.38, 2.4633 - Math.PI),
            getBufferDressingSink(1100.04, 981.65, 2.4633 - Math.PI),
            getBufferDressingSuitRack(1041.21, 1028.17, 2.4633 - Math.PI)
        ];

        // 9. 缓冲通道 · 消毒区内部静态道具 (沿新角度 2.4633 重推、横向贴 ±45.75 内壁，中间净空 53.6px)
        // 喷头指示灯与喷流直接读取各自所属通道实例的状态字段
        const bufferCorridorObj = props.find(p => p.id === 'buffer_corridor_1' || p.type === 'buffer_corridor_system');
        const getCorridorRef = () => bufferCorridorObj;
        const deconAirN = getBufferDeconAirNozzles(905.53, 1047.53, 2.4633 - Math.PI, true, getCorridorRef);
        const deconAirS = getBufferDeconAirNozzles(950.58, 1103.44, 2.4633 - Math.PI, false, getCorridorRef);
        const deconLiqN = getBufferDeconLiquidNozzles(848.3, 1093.65, 2.4633 - Math.PI, true, getCorridorRef);
        const deconLiqS = getBufferDeconLiquidNozzles(893.35, 1149.56, 2.4633 - Math.PI, false, getCorridorRef);
        if (bufferCorridorObj) {
            bufferCorridorObj.airNozzleProps = [deconAirN, deconAirS];
            bufferCorridorObj.liquidNozzleProps = [deconLiqN, deconLiqS];
        }
        props.push(
            getBufferDeconGrating(870.82, 1121.6, 2.4633 - Math.PI, getCorridorRef),
            deconAirN,
            deconAirS,
            deconLiqN,
            deconLiqS,
            // 10. 缓冲通道两扇实验室风格气密门 (门1在交界 s=196；门2在出口内侧 s=375.2，完全落在 392px 通道外墙内)
            getAirtightBlastDoor('airtight_door_1', 968.39, 1042.98, 2.4633 - Math.PI, false),
            getAirtightBlastDoor('airtight_door_2', 828.85, 1155.42, 2.4633 - Math.PI, true)
        );

        // =====================================================================
        // 11. 第二条缓冲通道 (buffer_corridor_system_2)：
        //     从西墙下门 (1288.5, 1835) 沿西墙向北延伸，与通道1全长/宽/间距保持严格一致，
        //     南端贴底部外墙内缘斜切留安全余量，北端严格落在西侧大圆弧南端 (1215, 1415) 下方
        // =====================================================================
        const c1Ref = bufferCorridorObj;
        const c1Len = (c1Ref && c1Ref.length) ? c1Ref.length : 392;
        const c1Wid = (c1Ref && c1Ref.width) ? c1Ref.width : 91.5;
        const c1HalfW = c1Wid * 0.5;
        const c1Cos = Math.cos(c1Ref ? c1Ref.angle : 2.4633);
        const c1Sin = Math.sin(c1Ref ? c1Ref.angle : 2.4633);
        const projC1S = (px, py) => ((px - c1Ref.cx) * c1Cos + (py - c1Ref.cy) * c1Sin) + c1Len * 0.5;

        const c1Door1Obj = props.find(p => p.id === (c1Ref ? c1Ref.door1Id : 'airtight_door_1'));
        const c1Door2Obj = props.find(p => p.id === (c1Ref ? c1Ref.door2Id : 'airtight_door_2'));
        const c1Door1Off = c1Door1Obj ? projC1S(c1Door1Obj.cx, c1Door1Obj.cy) : c1Len * 0.5;
        const c1Door2Off = c1Door2Obj ? projC1S(c1Door2Obj.cx, c1Door2Obj.cy) : (c1Len - 16.8);
        const c1AirOff = (c1Ref && c1Ref.airNozzleProps && c1Ref.airNozzleProps.length === 2)
            ? projC1S((c1Ref.airNozzleProps[0].cx + c1Ref.airNozzleProps[1].cx) * 0.5, (c1Ref.airNozzleProps[0].cy + c1Ref.airNozzleProps[1].cy) * 0.5)
            : (c1Door1Off + 51.8);
        const c1LiqOff = (c1Ref && c1Ref.liquidNozzleProps && c1Ref.liquidNozzleProps.length === 2)
            ? projC1S((c1Ref.liquidNozzleProps[0].cx + c1Ref.liquidNozzleProps[1].cx) * 0.5, (c1Ref.liquidNozzleProps[0].cy + c1Ref.liquidNozzleProps[1].cy) * 0.5)
            : (c1Door1Off + 125.3);

        // 沿西墙贴墙斜度向量 (WALL 2 -> DOOR 2 -> WALL 3 西侧面 (1132,980)-(1304,1960)，约偏竖直 9.95°)
        const c2WallT = 14;
        const w2x0 = 1132, w2y0 = 980, w2x1 = 1304, w2y1 = 1960;
        const w2Len = Math.hypot(w2x1 - w2x0, w2y1 - w2y0);
        const c2UxN = (w2x0 - w2x1) / w2Len; // 向北单位向量
        const c2UyN = (w2y0 - w2y1) / w2Len;
        const c2Angle = Math.atan2(c2UyN, c2UxN);
        const c2NxE = -c2UyN; // 向东 (+w, 朝向 Room 01 墙) 单位法向
        const c2NyE = c2UxN;

        // 西墙下门 WEST LOWER HEAVY AUTO DOOR 西侧开口中心 (1281.5, 1835)
        const c2DwCx = 1281.5 - (c2WallT + c1HalfW) * c2NxE;
        const c2DwCy = 1835 - (c2WallT + c1HalfW) * c2NyE;

        // 西眼左下外墙内缘 (154.4, 1193.3)-(1308.4, 1953.3)：贴底部墙并留 5px 净间隙，绝不压线戳出
        const eyeBot0 = { x: 1308.4, y: 1953.3 };
        const eyeBot1 = { x: 154.4, y: 1193.3 };
        const eyeBotLen = Math.hypot(eyeBot1.x - eyeBot0.x, eyeBot1.y - eyeBot0.y);
        const eyeEuX = (eyeBot1.x - eyeBot0.x) / eyeBotLen;
        const eyeEuY = (eyeBot1.y - eyeBot0.y) / eyeBotLen;
        const eyeInNx = -eyeEuY, eyeInNy = eyeEuX; // 指向观测区内部法向
        const c2SlopeIn = c2UxN * eyeInNx + c2UyN * eyeInNy;
        const c2SRelAtBottomMargin = (w, margin) => {
            const px = c2DwCx + w * c2NxE;
            const py = c2DwCy + w * c2NyE;
            const d0 = (px - eyeBot0.x) * eyeInNx + (py - eyeBot0.y) * eyeInNy;
            return (margin - d0) / c2SlopeIn;
        };

        const c2OuterGap = 5.0; // 通道南端外墙外皮距底部边界内缘保留 5px 安全余量
        const c2FloorMargin = c2OuterGap + c2WallT;
        const c2SouthExt = -c2SRelAtBottomMargin(c1HalfW, c2FloorMargin); // 东侧内缘最南锚点距门洞中心约 76.15px
        const c2TotalLen = +(c2SouthExt + c1Len).toFixed(2);
        const c2HalfL = c2TotalLen * 0.5;
        const c2SRelFloorW = c2SRelAtBottomMargin(-c1HalfW, c2FloorMargin);
        const c2SRelWallSE = c2SRelAtBottomMargin(c1HalfW + c2WallT, c2OuterGap);
        const c2SRelWallSW = c2SRelAtBottomMargin(-c1HalfW - c2WallT, c2OuterGap);
        const c2SFloorW = +(c2SouthExt + c2SRelFloorW).toFixed(2);
        const c2SWallSE = +(c2SouthExt + c2SRelWallSE).toFixed(2);
        const c2SWallSW = +(c2SouthExt + c2SRelWallSW).toFixed(2);

        const c2WorldPt = (s, w) => ({
            x: +(c2DwCx + (s - c2SouthExt) * c2UxN + w * c2NxE).toFixed(2),
            y: +(c2DwCy + (s - c2SouthExt) * c2UyN + w * c2NyE).toFixed(2)
        });
        const c2Center = c2WorldPt(c2HalfL, 0);
        const c2LocalX = (s) => +(s - c2HalfL).toFixed(2);

        const c2SDoorway = c2SouthExt;
        const c2DoorwaySpanHalf = 60.9; // 对应 y: 1775 ~ 1895 (120px 净门洞)
        const c2SDoor3 = +(c2SDoorway + c1Door1Off).toFixed(2);
        const c2SAir = +(c2SDoorway + c1AirOff).toFixed(2);
        const c2SLiq = +(c2SDoorway + c1LiqOff).toFixed(2);
        const c2SDoor4 = +(c2SDoorway + c1Door2Off).toFixed(2);

        // 通道2银白重装甲外墙 (西侧连续墙、东侧门洞北段/南段留口、南端平行斜切封口墙，严格不碰共用墙)
        obstacles.push(
            {
                type: 'poly_wall',
                isBufferCorridorWall: true,
                points: [
                    c2WorldPt(c2SWallSW, -c1HalfW - c2WallT),
                    c2WorldPt(c2SFloorW, -c1HalfW),
                    c2WorldPt(c2TotalLen, -c1HalfW),
                    c2WorldPt(c2TotalLen, -c1HalfW - c2WallT)
                ],
                label: 'BUFFER CORRIDOR 2 WEST ARMORED WALL',
                hideLabel: true
            },
            {
                type: 'poly_wall',
                isBufferCorridorWall: true,
                points: [
                    c2WorldPt(c2SDoorway + c2DoorwaySpanHalf, c1HalfW),
                    c2WorldPt(c2SDoorway + c2DoorwaySpanHalf, c1HalfW + c2WallT),
                    c2WorldPt(c2TotalLen, c1HalfW + c2WallT),
                    c2WorldPt(c2TotalLen, c1HalfW)
                ],
                label: 'BUFFER CORRIDOR 2 EAST NORTH ARMORED WALL',
                hideLabel: true
            },
            {
                type: 'poly_wall',
                isBufferCorridorWall: true,
                points: [
                    c2WorldPt(0, c1HalfW),
                    c2WorldPt(c2SWallSE, c1HalfW + c2WallT),
                    c2WorldPt(c2SDoorway - c2DoorwaySpanHalf, c1HalfW + c2WallT),
                    c2WorldPt(c2SDoorway - c2DoorwaySpanHalf, c1HalfW)
                ],
                label: 'BUFFER CORRIDOR 2 EAST SOUTH ARMORED WALL',
                hideLabel: true
            },
            {
                type: 'poly_wall',
                isBufferCorridorWall: true,
                points: [
                    c2WorldPt(c2SWallSW, -c1HalfW - c2WallT),
                    c2WorldPt(c2SWallSE, c1HalfW + c2WallT),
                    c2WorldPt(0, c1HalfW),
                    c2WorldPt(c2SFloorW, -c1HalfW)
                ],
                label: 'BUFFER CORRIDOR 2 SOUTH BEVEL ARMORED WALL',
                hideLabel: true
            }
        );

        // 通道2两扇气密门南北门垛刚体碰撞 (留 63px 净门洞，draw 为空避免遮盖门兜与识别终端)
        [
            { name: 'DOOR 3', pt: c2WorldPt(c2SDoor3, 0) },
            { name: 'DOOR 4', pt: c2WorldPt(c2SDoor4, 0) }
        ].forEach(d => {
            const ca = Math.cos(c2Angle), sa = Math.sin(c2Angle);
            const makeJamb2 = (y1, y2, tag) => ({
                type: 'poly_wall',
                points: [
                    { x: -6, y: y1 },
                    { x: 6, y: y1 },
                    { x: 6, y: y2 },
                    { x: -6, y: y2 }
                ].map(pt => ({
                    x: +(d.pt.x + pt.x * ca - pt.y * sa).toFixed(1),
                    y: +(d.pt.y + pt.x * sa + pt.y * ca).toFixed(1)
                })),
                label: `BUFFER ${d.name} ${tag} BULKHEAD JAMB`,
                hideLabel: true,
                draw: () => {}
            });
            obstacles.push(makeJamb2(-46, -31.5, 'WEST'), makeJamb2(31.5, 46, 'EAST'));
        });

        // 第二条缓冲通道系统对象 (s 从南端 0 起算；状态完全挂于自身实例，与通道1互不串线)
        const c2FloorClipLocal = [
            { x: c2LocalX(0), y: c1HalfW },
            { x: c2LocalX(c2TotalLen), y: c1HalfW },
            { x: c2LocalX(c2TotalLen), y: -c1HalfW },
            { x: c2LocalX(c2SFloorW), y: -c1HalfW }
        ];
        const c2DoorwayThresholdLocal = {
            x: c2LocalX(c2SDoorway - c2DoorwaySpanHalf),
            y: c1HalfW,
            w: +(c2DoorwaySpanHalf * 2).toFixed(2),
            h: c2WallT
        };
        const c2FloorWorld = [
            c2WorldPt(0, c1HalfW),
            c2WorldPt(c2TotalLen, c1HalfW),
            c2WorldPt(c2TotalLen, -c1HalfW),
            c2WorldPt(c2SFloorW, -c1HalfW)
        ];
        const c2DeconWorld = [
            c2WorldPt(c2SDoor3, c1HalfW),
            c2WorldPt(c2TotalLen, c1HalfW),
            c2WorldPt(c2TotalLen, -c1HalfW),
            c2WorldPt(c2SDoor3, -c1HalfW)
        ];
        const c2DividerWorld = [
            c2WorldPt(c2SDoor3, -c1HalfW),
            c2WorldPt(c2SDoor3, c1HalfW)
        ];
        const c2ThresholdWorld = [
            c2WorldPt(c2SDoorway - c2DoorwaySpanHalf, c1HalfW),
            c2WorldPt(c2SDoorway + c2DoorwaySpanHalf, c1HalfW),
            c2WorldPt(c2SDoorway + c2DoorwaySpanHalf, c1HalfW + c2WallT),
            c2WorldPt(c2SDoorway - c2DoorwaySpanHalf, c1HalfW + c2WallT)
        ];

        const bufferCorridor2Obj = {
            id: 'buffer_corridor_system_2',
            type: 'buffer_corridor_system',
            cx: c2Center.x,
            cy: c2Center.y,
            length: c2TotalLen,
            width: c1Wid,
            angle: +c2Angle.toFixed(6),
            deconSplitS: c2SDoor3,
            floorClipLocal: c2FloorClipLocal,
            doorwayThresholdLocal: c2DoorwayThresholdLocal,
            floorWorldPoly: c2FloorWorld,
            deconWorldPoly: c2DeconWorld,
            dividerWorldPts: c2DividerWorld,
            thresholdWorldPoly: c2ThresholdWorld,
            door1Id: 'airtight_door_3',
            door2Id: 'airtight_door_4',
            sprayTriggerDist: c1Ref ? c1Ref.sprayTriggerDist : 52,
            sprayDuration: c1Ref ? c1Ref.sprayDuration : 180,
            direction: null,
            stage: 'idle',
            airProgress: 0,
            liquidProgress: 0,
            airStatus: 'waiting',
            liquidStatus: 'waiting',
            airSpraying: false,
            liquidSpraying: false,
            sprayState: 'idle',
            sprayTimer: 0,
            lastApproachSide: null,
            playerWasInDressing: false,
            airNozzleProps: [],
            liquidNozzleProps: [],
            noCollision: true,
            hideLabel: true,
            draw: function(ctx) {
                drawBufferCorridorSystem(ctx, this);
            }
        };

        const getCorridor2Ref = () => bufferCorridor2Obj;
        const c2AirNPos = c2WorldPt(c2SAir, -35.9); // 西侧气流喷嘴组 (朝东喷向通道中线)
        const c2AirSPos = c2WorldPt(c2SAir, 35.9);  // 东侧气流喷嘴组 (朝西喷向通道中线)
        const c2LiqNPos = c2WorldPt(c2SLiq, -35.9); // 西侧消毒液喷头组
        const c2LiqSPos = c2WorldPt(c2SLiq, 35.9);  // 东侧消毒液喷头组
        const c2GratePos = c2WorldPt(c2SLiq, 0);

        const c2DeconAirN = getBufferDeconAirNozzles(c2AirNPos.x, c2AirNPos.y, c2Angle, true, getCorridor2Ref);
        const c2DeconAirS = getBufferDeconAirNozzles(c2AirSPos.x, c2AirSPos.y, c2Angle, false, getCorridor2Ref);
        const c2DeconLiqN = getBufferDeconLiquidNozzles(c2LiqNPos.x, c2LiqNPos.y, c2Angle, true, getCorridor2Ref);
        const c2DeconLiqS = getBufferDeconLiquidNozzles(c2LiqSPos.x, c2LiqSPos.y, c2Angle, false, getCorridor2Ref);
        bufferCorridor2Obj.airNozzleProps = [c2DeconAirN, c2DeconAirS];
        bufferCorridor2Obj.liquidNozzleProps = [c2DeconLiqN, c2DeconLiqS];

        // 通道2更衣区道具 (贴两侧内壁布置并朝向通道中线，留足 48.7~50.1px 中央通路与门洞通行净空)
        const c2LockersS = +(c2SFloorW + 2.5 + 39.2).toFixed(2);
        const c2SuitRackS = +(c2LockersS + 39.2 + 1.5 + 43.4).toFixed(2);
        const c2DoorwayTopS = c2SDoorway + c2DoorwaySpanHalf;
        const c2SinkS = +(c2DoorwayTopS + 0.8 + 28.7).toFixed(2);
        const c2MonitorS = +(c2SDoor3 - 12.7 - 0.5 - 31.0).toFixed(2);

        const c2LockersPos = c2WorldPt(c2LockersS, -34.5);
        const c2SuitRackPos = c2WorldPt(c2SuitRackS, -34.16);
        const c2SinkPos = c2WorldPt(c2SinkS, 34.85);
        const c2MonitorPos = c2WorldPt(c2MonitorS, 35.9);
        const c2Door3Pos = c2WorldPt(c2SDoor3, 0);
        const c2Door4Pos = c2WorldPt(c2SDoor4, 0);

        props.push(
            bufferCorridor2Obj,
            getBufferDressingLockers(c2LockersPos.x, c2LockersPos.y, c2Angle),
            getBufferDressingSuitRack(c2SuitRackPos.x, c2SuitRackPos.y, c2Angle + Math.PI),
            getBufferDressingSink(c2SinkPos.x, c2SinkPos.y, c2Angle),
            getBufferDressingMonitor(c2MonitorPos.x, c2MonitorPos.y, c2Angle + Math.PI),
            getBufferDeconGrating(c2GratePos.x, c2GratePos.y, c2Angle, getCorridor2Ref),
            c2DeconAirN,
            c2DeconAirS,
            c2DeconLiqN,
            c2DeconLiqS,
            getAirtightBlastDoor('airtight_door_3', c2Door3Pos.x, c2Door3Pos.y, c2Angle, false),
            getAirtightBlastDoor('airtight_door_4', c2Door4Pos.x, c2Door4Pos.y, c2Angle, true),
            // 12. 西侧三角房无碰撞地面盘管 (直径 24，随解剖组移至 703.3, 987.4；第二、第三解剖组盘管同步对齐)
            getWestCoiledHoseProp(703.3, 987.4),
            getWestCoiledHoseProp(694.1, 1387.7),
            getWestCoiledHoseProp(1043.7, 1616.3)
        );

        // =====================================================================
        // 3. 区域与房间定义 (Zones)
        // =====================================================================
        const zones = [
            {
                id: 'apex_chamber_1',
                name: '中央指挥大厅 (Room 01)',
                x: 1055,
                y: 830,
                w: 1090,
                h: 1130
            },
            {
                id: 'apex_chamber_west',
                name: '西侧观测区 (West Sector)',
                x: 150,
                y: 490,
                w: 905,
                h: 1470
            },
            {
                id: 'apex_chamber_east',
                name: '东侧科研区 (East Sector)',
                x: 2145,
                y: 490,
                w: 905,
                h: 1470
            }
        ];

        // =====================================================================
        // 4. 寻路与视野导航路点
        // =====================================================================
        const waypoints = [
            { x: 1600, y: 1835 },
            { x: 1600, y: 1645 },
            { x: 1600, y: 1545 },
            { x: 1600, y: 1435 },
            { x: 1300, y: 1200 },
            { x: 1900, y: 1200 },
            { x: 1600, y: 980 },
            { x: 1600, y: 800 },
            { x: 1350, y: 840 },
            { x: 1850, y: 840 },
            { x: 1125, y: 920 },
            { x: 2075, y: 920 },
            { x: 1295, y: 1835 },
            { x: 1905, y: 1835 },
            { x: 950, y: 920 },
            { x: 950, y: 1835 },
            { x: 1145, y: 1420 },
            { x: 805, y: 1200 },
            { x: 665, y: 1200 },
            { x: 530, y: 1200 },
            { x: 300, y: 1200 },
            { x: 2250, y: 920 },
            { x: 2250, y: 1835 },
            { x: 2395, y: 1200 },
            { x: 2535, y: 1200 },
            { x: 2670, y: 1200 },
            { x: 2900, y: 1200 }
        ];

        return {
            obstacles,
            props,
            zones,
            waypoints,
            cameras: [
                // 1 号：房间中间最左侧洗眼器左边、最左夹角灭火器组右侧空档，朝向正东覆盖房间中央与1/2号解剖台；sweepTimer 0
                {
                    x: 300, y: 1194,
                    baseAngle: 0, currentAngle: 0,
                    sweepTimer: 0, sweepSpeed: 0.015, sweepRange: Math.PI / 4,
                    fovRange: 360, detecting: false, cooldownTimer: 0,
                    scale: 0.75, theme: 'l8white'
                },
                // 2 号：下方七角培养舱与下方2号通道之间重墙（贴墙），覆盖2号通道北出口、武器测试区与七角培养舱；sweepTimer π
                {
                    x: 1201, y: 1428,
                    baseAngle: 3.25, currentAngle: 3.25,
                    sweepTimer: Math.PI, sweepSpeed: 0.015, sweepRange: Math.PI / 4,
                    fovRange: 360, detecting: false, cooldownTimer: 0,
                    scale: 0.75, theme: 'l8white'
                },
                // 3 号：左侧房间上方右侧、洗眼器右侧重墙内侧（贴墙），覆盖右上五角培养舱、4号解剖台与右上过道；sweepTimer π/2
                {
                    x: 1096, y: 845,
                    baseAngle: -2.95, currentAngle: -2.95,
                    sweepTimer: Math.PI / 2, sweepSpeed: 0.01, sweepRange: 1.45,
                    fovRange: 320, detecting: false, cooldownTimer: 0,
                    scale: 0.75, theme: 'l8white'
                }
            ],
            lasers: [],
            securityGates: []
        };
    }
};

window.LEVEL_7_TEST = LEVEL_7_TEST;
