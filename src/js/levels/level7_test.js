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
    // 测试临时出生点：右侧房间中部空地，方便规划与测试右侧房间；原出生点 { x: 1600, y: 900 }，测完改回
    playerStart: { x: 2310, y: 1180 },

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
                    ctx.save();
                    ctx.beginPath();
                    ctx.moveTo(1055, 483);     // 中室西北角（同上，顶边与装甲墙对齐）
                    ctx.lineTo(2145, 483);     // 中室东北角
                    ctx.lineTo(1896, 1960);    // 中室东南角
                    ctx.lineTo(1304, 1960);    // 中室西南角
                    ctx.closePath();
                    ctx.fillStyle = window.__l78GridPattern;
                    ctx.fill();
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
                    //     北侧额外铁道已由 1E 独立道具层 getEastStationSidingTrackProp 实装（替代原红色额外铁轨占位）；
                    //     以下保留黄色站台 / 绿色控制台 / 蓝色站台门三处俯视平面占位（纯视觉无碰撞，不做透视收分）。
                    ctx.save();
                    ctx.translate(2413.8, 1514.2);
                    ctx.rotate(-0.5824); // -33.37° 与现有列车走向严格一致

                    // 5B 边界辅助函数（与 SW 斜墙内缘、NE 潜艇干船坞西南边严格对齐）
                    const getStWallSWX = (y) => -592.35 - 0.94296 * y;
                    const getStDockNEX = (y) => 529.30 + 0.33481 * y;

                    // 圆形主控室 (2600.4, 1168.9, R=115.6) 在本局部坐标系下圆心 (+345.77, -185.73)，底缘切线 y = -70.13
                    const yPlatTop   = -69.0; // 紧贴圆形主控室底缘，不卡入主控室范围
                    const yPlatBotNE = -29.5; // NE 半段让开红色额外铁轨北沿 (y = -26.30)，留 3.2px 净空不压轨
                    const yPlatBotSW =  10.5; // SW 无额外铁轨半段贴近现有列车车厢北沿 (eave y = +13.23)
                    const xPlatStep  = -51.0; // 站台下沿折退位（让开列车中点 x = -44.0 处起始的红色额外铁轨）

                    // (1) 黄色占位：站台地面层（俯视平铺六边形阶梯轮廓，无透视收分）
                    const xTopSW = getStWallSWX(yPlatTop);
                    const xTopNE = getStDockNEX(yPlatTop) - 3.0;
                    const xBotNE = getStDockNEX(yPlatBotNE) - 3.0;
                    const xBotSW = getStWallSWX(yPlatBotSW);

                    ctx.beginPath();
                    ctx.moveTo(xTopSW, yPlatTop);
                    ctx.lineTo(xTopNE, yPlatTop);
                    ctx.lineTo(xBotNE, yPlatBotNE);
                    ctx.lineTo(xPlatStep, yPlatBotNE);
                    ctx.lineTo(xPlatStep, yPlatBotSW);
                    ctx.lineTo(xBotSW, yPlatBotSW);
                    ctx.closePath();
                    ctx.fillStyle = 'rgba(250, 204, 21, 0.16)';
                    ctx.fill();
                    ctx.strokeStyle = '#facc15';
                    ctx.lineWidth = 2.2;
                    ctx.lineJoin = 'miter';
                    ctx.stroke();

                    // (2) 原红色额外铁轨占位已由独立道具层 getEastStationSidingTrackProp 正式实装（纯视觉无碰撞）

                    // (3) 绿色占位：长条调度台型站台控制台（俯视平铺，沿站台方向，北半部探出黄色站台上沿 y = -69.0 之外）
                    const conX = -68.0;
                    const conY = -98.0; // 探出黄色站台上沿 (-69.0) 外侧 29px，内收站台内 19px
                    const conW = 160.0;
                    const conH = 48.0;
                    const conR = 6.0;
                    ctx.beginPath();
                    ctx.moveTo(conX + conR, conY);
                    ctx.lineTo(conX + conW - conR, conY);
                    ctx.quadraticCurveTo(conX + conW, conY, conX + conW, conY + conR);
                    ctx.lineTo(conX + conW, conY + conH - conR);
                    ctx.quadraticCurveTo(conX + conW, conY + conH, conX + conW - conR, conY + conH);
                    ctx.lineTo(conX + conR, conY + conH);
                    ctx.quadraticCurveTo(conX, conY + conH, conX, conY + conH - conR);
                    ctx.lineTo(conX, conY + conR);
                    ctx.quadraticCurveTo(conX, conY, conX + conR, conY);
                    ctx.closePath();
                    ctx.fillStyle = 'rgba(34, 197, 94, 0.22)';
                    ctx.fill();
                    ctx.strokeStyle = '#22c55e';
                    ctx.lineWidth = 2.2;
                    ctx.stroke();

                    // (4) 蓝色占位：两扇站台门（俯视平铺，设在 SW 无额外铁轨侧靠近车厢，门位正对 01 客舱前双开门与 02/03 登车门区）
                    const doorY = -4.5; // 紧贴黄色站台 SW 临轨沿 (y = +10.5 内退 3px)，门厚 12px
                    const doorH = 12.0;
                    const doorW = 96.0;
                    [
                        -442.0 - doorW * 0.5, // 门 1：正对 01 客舱前双开登车门 (x = -447.8)
                        -232.0 - doorW * 0.5, // 门 2：正对 02 餐车右登车门 (-254.5) / 03 VIP 左登车门 (-211.4)
                    ].forEach((dx) => {
                        ctx.fillStyle = 'rgba(59, 130, 246, 0.28)';
                        ctx.fillRect(dx, doorY, doorW, doorH);
                        ctx.strokeStyle = '#3b82f6';
                        ctx.lineWidth = 2.2;
                        ctx.strokeRect(dx, doorY, doorW, doorH);
                        // 中缝示意线（区分双开站台门）
                        ctx.beginPath();
                        ctx.moveTo(dx + doorW * 0.5, doorY);
                        ctx.lineTo(dx + doorW * 0.5, doorY + doorH);
                        ctx.lineWidth = 1.4;
                        ctx.stroke();
                    });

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

                    // (b) 夹层环带折中铺色（位于第 2 层深色地面与第 4–9 层玻璃之间，R=88.0..115.6，仅保留入口门东沿 x>=2514.0 主环带，西侧余角直接删除）：
                    //     在已确认的透亮浅银明度上微调加入克制暖黄/香槟色调，呈柔和偏黄银色（不过黄、不发绿）
                    const entryDoorEnd = entryDoorX + entryDoorW; // 2514.0
                    const dyOutDoorE = Math.sqrt(crROut * crROut - (entryDoorEnd - crCx) * (entryDoorEnd - crCx));
                    const outAngTopE = Math.atan2(-dyOutDoorE, entryDoorEnd - crCx);
                    const outAngBotE = Math.atan2(+dyOutDoorE, entryDoorEnd - crCx);

                    ctx.beginPath();
                    ctx.moveTo(entryDoorEnd, crCy - dyOutDoorE);
                    ctx.arc(crCx, crCy, crROut, outAngTopE, outAngBotE, false);
                    ctx.lineTo(entryDoorEnd, corYBot);
                    ctx.lineTo(inEastBotX, corYBot);
                    ctx.arc(crCx, crCy, crRIn, inCutAngBot, inCutAngTop, true);
                    ctx.lineTo(entryDoorEnd, corYTop);
                    ctx.closePath();
                    ctx.fillStyle = 'rgba(255, 238, 200, 0.62)';
                    ctx.fill();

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
            // 1E. 东侧房间 · 车站区冬日实装铁道（北侧尽头支线，含道岔/信号灯/车挡/积雪冰面融化，纯视觉无碰撞）
            //     置于装甲列车之前，确保列车上层车体与观测顶自然遮挡铁道南侧道岔边缘
            // =========================================================
            getEastStationSidingTrackProp({
                originX: 2413.8,
                originY: 1514.2,
                angle: -0.5824,
            }),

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
