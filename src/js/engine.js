import './engine-draw-consoles.js';
import { drawProps, drawAllPropLabels } from './engine-draw-props.js';
import { WEAPON_PHOTO_L16, WEAPON_PHOTO_L78, drawAgent, drawCamera, drawCerberus, drawDropItems, drawGasMaskHud, drawObstacle, drawReloadProgress, drawSecurityGates, drawTraps, drawWeaponIcons, getGasMaskIcon, getGasMaskIconRed, getWeaponPhotoL16, getWeaponPhotoL78 } from './engine-draw-world.js';
export { ctx, setCtx, width, height, levelManager, props, isObjectRevealed, L78_RELOAD_FRAMES_MAP, WEAPONS, __l78AmmoGet, __l78ReloadTimer, __l78ReloadWeaponId, __l78Reloading, arcToPolygon, blindActive, currentFrameCount, currentWeapon, dropItems, ensureObstacleBBox, gateAlarmCooldown, getCurrentLevelId, inBlindZone, isKillstreakSupportedLevel, level0InfiniteBlindTimer, level0MgAmmo, level0StreakCount, level0UavAmmo, mouse, player, securityGates, traps, unlockedWeapons };
if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function(x, y, w, h, radii) {
        if (typeof radii === 'number') radii = [radii];
        if (!Array.isArray(radii)) radii = [0];
        const r = Math.min(Math.abs(w) / 2, Math.abs(h) / 2, radii[0] || 0);
        this.beginPath();
        this.moveTo(x + r, y);
        this.arcTo(x + w, y, x + w, y + h, r);
        this.arcTo(x + w, y + h, x, y + h, r);
        this.arcTo(x, y + h, x, y, r);
        this.arcTo(x, y, x + w, y, r);
        this.closePath();
        return this;
    };
}

let canvas = document.getElementById('canvas');
let ctx = canvas ? canvas.getContext('2d') : null;
function setCtx(v) { ctx = v; } // 供拆分出的绘制模块临时切换 ctx（烘焙/缓存用）
let listenersAttached = false;

function ensureCanvas() {
    if (!canvas) {
        canvas = document.getElementById('canvas');
        if (canvas) {
            ctx = canvas.getContext('2d');
            width = window.innerWidth || 1280;
            height = window.innerHeight || 720;
            canvas.width = width;
            canvas.height = height;
            if (!listenersAttached) {
                setupCanvasListeners();
                listenersAttached = true;
            }
            initMapLayout();
        }
    } else if (!listenersAttached) {
        setupCanvasListeners();
        listenersAttached = true;
    }
    if (canvas) {
        const targetW = window.innerWidth || 1280;
        const targetH = window.innerHeight || 720;
        if (targetW > 0 && targetH > 0 && (canvas.width !== targetW || canvas.height !== targetH)) {
            width = targetW;
            height = targetH;
            canvas.width = targetW;
            canvas.height = targetH;
            clampEntitiesOnResize();
        }
    }
    return canvas && ctx;
}

var width = window.innerWidth;
var height = window.innerHeight;
window.width = width;
window.height = height;

// Ensure levelManager is bound correctly from window to avoid modular scope resolution issues in Vite bundle
const levelManager = new Proxy({}, {
    get: (target, prop) => {
        if (prop === 'then') return undefined; // Avoid promise resolution issues if passed around
        return window.levelManager ? window.levelManager[prop] : undefined;
    },
    set: (target, prop, value) => {
        if (window.levelManager) {
            window.levelManager[prop] = value;
            return true;
        }
        return false;
    }
});

function getCurrentLevelId() {
    if (typeof levelManager !== 'undefined' && levelManager && levelManager.getCurrentLevel) {
        const lvl = levelManager.getCurrentLevel();
        if (lvl && lvl.id) return lvl.id;
    }
    return 'level1_airport';
}

// 按当前关卡顺序（levelManager.getLevels）：0 地狱，1 机场，2 银行，3 游艇，4 酒店，5 车站，6 列车，7 指挥中心，8 测试；改顺序时此表须同序移动
const LEVEL_TARGET_WAVES = [3, 3, 4, 4, 4, 3, 5, 5, 1];

// L8 检查模式（2026-11-11，用户：L7 的无敌移除、恢复正常，L8 的不变；原 L7/L8 检查模式见 Record 016）。
// 验收完把这里改回 false 即可恢复正常（只影响 level7_test）。
const INSPECT_MODE = true;
function isInspectMode() {
    return INSPECT_MODE && (typeof getCurrentLevelId === 'function') && (getCurrentLevelId() === 'level7_test');
}
function getLevelTargetWave() {
    if (typeof levelManager !== 'undefined' && levelManager.getCurrentLevel) {
        const lvl = levelManager.getCurrentLevel();
        if (lvl && lvl.id === 'level0_test') return 3;
        if (lvl && lvl.id === 'level7_test') return 1;
    }
    const idx = (typeof levelManager !== 'undefined' && levelManager.currentIndex !== undefined) ? levelManager.currentIndex : 1;
    return LEVEL_TARGET_WAVES[idx] || 3;
}
window.getLevelTargetWave = getLevelTargetWave;
window.__levelObjectiveAchieved = false;
window.__endlessMode = false;
window.__storyBriefingEnabled = false;

// --- 武器系统 ---
// 基础武器属性表 (针对第 1 ~ 7 关正式关卡恢复 100% 原始数值)
const WEAPONS = {
    RIFLE:          { id: 1, name: "步枪",       nameEn: "Rifle", range: 650, cooldown: 9,  damage: 28, speed: 17, radius: 3.5, type: 'bullet' },
    PISTOL:         { id: 2, name: "手枪",       nameEn: "Pistol", range: 450, cooldown: 11, damage: 34, speed: 16, radius: 4.0, type: 'bullet' },
    SMG:            { id: 3, name: "冲锋枪",     nameEn: "SMG", range: 380, cooldown: 6,  damage: 16, speed: 18, radius: 2.8, type: 'bullet' },
    SNIPER:         { id: 4, name: "狙击枪",     nameEn: "Sniper", range: 1100,cooldown: 45, damage: 140,speed: 26, radius: 3.0, type: 'bullet' },
    GRENADE:        { id: 5, name: "手雷",     nameEn: "Grenade", range: 400, cooldown: 65, damage: 130,speed: 9,  radius: 6.0, type: 'grenade', blastRadius: 120 },
    MACHINE_GUN:    { id: 6, name: "机枪",       nameEn: "Machine Gun", range: 800, cooldown: 7,  damage: 42, speed: 19, radius: 4.0, type: 'bullet' },
    UAV:            { id: 7, name: "UAV打击",    nameEn: "UAV Strike", range: 2000,cooldown: 20, damage: 99999,speed:30, radius: 10.0, type: 'uav', blastRadius: 180 },
    TRIPLE_SHOTGUN: { id: 8, name: "重型三管猎枪", nameEn: "Triple Shotgun", range: 380, cooldown: 35, damage: 32, pellets: 12, spread: 0.28, speed: 20, radius: 3.8, type: 'shotgun' },
    RUNE_SCYTHE:    { id: 9, name: "符文光镰",   nameEn: "Rune Scythe", range: 560, cooldown: 36, damage: 88, speed: 15, radius: 16, type: 'rune_scythe' },
    LAVA_CIRCLE:    { id: 10, name: "地狱熔岩阵", nameEn: "Lava Circle", range: 680, cooldown: 65, damage: 170, radius: 95, type: 'lava_circle' },
    SOUL_SIPHON:    { id: 11, name: "灵魂汲取",   nameEn: "Soul Siphon", range: 420, cooldown: 7,  damage: 26, speed: 22, radius: 8, type: 'soul_siphon' }
};

// --- Level 7 专属敌人覆盖表 (2026-11-05) ---
// 用法：按敌人类型填要覆盖的属性，L7 里自动生效，其他关卡完全不受影响。
// 类型键：'guard' 普通守卫 / 'observer' 观察者 / 'jammer' 干扰者
// 示例：guard: { hp: 150, maxHp: 150, patrolSpeed: 1.5 }  // 只改 L7 守卫的血量和速度
// 注意：绝不直接改 spawnWave() 里的敌人初始值（会污染所有关卡）。
// 全新敌人类型（新 AI 行为）：不要在这里加，先在 DEV_NOTES.md 记录 012 里登记设计，
// 再在 engine.js 里加独立的 drawAgentL7 / 行为分支，不要动原有敌人逻辑。
const LEVEL7_ENEMY_OVERRIDES = {
    // 现在是空的，L7 敌人 = 原版数值。以后要改 L7 敌人只填这里。
    // guard: {},
    // observer: {},
    // jammer: {},
};

// L7 敌人覆盖应用函数：在 spawnWave() 里每个敌人创建后调用
function applyLevel7EnemyOverrides(enemy) {
    if (!enemy) return enemy;
    const levelId = (typeof getCurrentLevelId === 'function') ? getCurrentLevelId() : '';
    if (levelId !== 'level7_lab') return enemy;
    const type = enemy.isJammer ? 'jammer' : (enemy.isObserver ? 'observer' : 'guard');
    const override = LEVEL7_ENEMY_OVERRIDES[type];
    if (override) Object.assign(enemy, override);
    return enemy;
}

// --- Level 7 专属武器覆盖表 (2026-11-05) ---
// 用法：在这里填武器 id → 要覆盖的属性，L7 里自动生效，其他关卡完全不受影响。
// 示例：RIFLE: { damage: 35, cooldown: 8 }  // 只改 L7 的步枪伤害和射速
// 注意：绝不直接改上面的 WEAPONS 全局对象（会污染所有关卡）。
// --- Level 7 专属武器覆盖表 (2026-11-07 规范与改造) ---
// 注意：绝不直接改 WEAPONS 全局对象（避免污染其他关卡）。
const LEVEL7_WEAPON_OVERRIDES = {
    1: { name: "步枪", damage: 32, cooldown: 14, range: 540 },
    2: { name: "手枪", damage: 48, cooldown: 29, range: 380 },
    3: { name: "霰弹枪", damage: 32, pellets: 8, spread: 0.12, speed: 22, radius: 3.8, range: 380, cooldown: 35, type: 'shotgun' },
    4: { name: "狙击枪", damage: 46, cooldown: 38, range: 700, speed: 28 },
    5: { name: "榴弹", nameEn: "Grenade", damage: 130, cooldown: 40, range: 400, speed: 12, type: 'grenade', blastRadius: 130 },
};

// Level 7/8 武器弹匣容量与初始备用弹药规范
const L78_MAG_SIZE = { 1: 30, 2: 12, 3: 6, 4: 20, 5: 4 };
const L78_RESERVE_INIT = { 1: 90, 2: 48, 3: 24, 4: 40, 5: 12 };
const L78_RELOAD_FRAMES_MAP = { 1: 54, 2: 54, 3: 54, 4: 75, 5: 75 };
const L78_RELOAD_FRAMES = 54;
const __l78Ammo = {}; // { weaponId: { mag, reserve } }
let lastAltarHintTime = 0; // 2026-11-07：祭坛外击杀提示节流（8 秒内只提示一次）
function __l78AmmoGet(id) {
    if (!__l78Ammo[id]) {
        __l78Ammo[id] = { mag: (L78_MAG_SIZE[id] || 30), reserve: (L78_RESERVE_INIT[id] !== undefined ? L78_RESERVE_INIT[id] : 0) };
    }
    return __l78Ammo[id];
}

let __l78Reloading = false;   // 是否正在换弹
let __l78ReloadTimer = 0;     // 换弹计时（帧）
let __l78ReloadWeaponId = 0;  // 正在换弹的武器 id
function __l78StartReload(id) {
    const a = __l78AmmoGet(id);
    if (a.reserve <= 0) return false; // 总弹药为 0，不进换弹
    __l78Reloading = true;
    __l78ReloadTimer = 0;
    __l78ReloadWeaponId = id;
    if (typeof soundManager !== 'undefined' && soundManager.playReload) soundManager.playReload();
    return true;
}
function __l78CancelReload() {
    __l78Reloading = false;
    __l78ReloadTimer = 0;
    __l78ReloadWeaponId = 0;
}
function __l78ResetAmmo() {
    for (const k of Object.keys(__l78Ammo)) {
        delete __l78Ammo[k];
    }
    __l78CancelReload();
}
function __l78TickReload() {
    if (!__l78Reloading) return;
    __l78ReloadTimer++;
    const maxFrames = L78_RELOAD_FRAMES_MAP[__l78ReloadWeaponId] || 54;
    if (__l78ReloadTimer >= maxFrames) {
        const a = __l78AmmoGet(__l78ReloadWeaponId);
        const capacity = (L78_MAG_SIZE[__l78ReloadWeaponId] || 30);
        const need = capacity - a.mag;
        const refill = Math.min(need, a.reserve);
        a.reserve -= refill;
        a.mag += refill;
        __l78Reloading = false;
        __l78ReloadTimer = 0;
        __l78ReloadWeaponId = 0;
        if (typeof addLog === 'function') addLog("弹匣已更换");
    }
}
// 开火扣弹：返回 true=成功扣弹可开火，false=无弹无法开火
function __l78AmmoConsume(id) {
    if (__l78Reloading) return false; // 换弹中不能开火
    const a = __l78AmmoGet(id);
    if (a.mag > 0) { a.mag--; return true; }
    // 弹匣空：总弹药 > 0 则开始换弹（不再瞬间补满）
    if (a.reserve > 0) {
        __l78StartReload(id);
        return false;
    }
    return false;
}
// 实验：L7/L8 步枪快慢机（2026-11-06 v4）：false=半自动（步枪原值），true=全自动（冲锋枪数值）
window.__l7RifleAutoMode = false;

function getEffectiveWeapon(wp) {
    if (!wp) return wp;
    const levelId = (typeof getCurrentLevelId === 'function') ? getCurrentLevelId() : '';

    // Level 7/8：查专属覆盖表，有就返回修改后的副本，没有就返回原样
    if (levelId === 'level7_lab' || levelId === 'level7_test') {
        if (wp.id === 1 && window.__l7RifleAutoMode) {
            return { ...wp, name: "步枪", damage: 18, cooldown: 10, range: 420 };
        }
        const override = LEVEL7_WEAPON_OVERRIDES[wp.id];
        if (override) return { ...wp, ...override };
        return wp;
    }

    const isLevel0 = (levelId === 'level0_test');
    if (!isLevel0) return wp;

    switch(wp.id) {
        case 1:  return { ...wp, range: 920, cooldown: 7,  damage: 28, speed: 20 };
        case 2:  return { ...wp, range: 720, cooldown: 8,  damage: 34, speed: 20 };
        case 3:  return { ...wp, range: 620, cooldown: 4,  damage: 16, speed: 22 };
        case 4:  return { ...wp, range: 1600,cooldown: 36, damage: 140,speed: 32 };
        case 5:  return { ...wp, range: 600, cooldown: 50, damage: 130,speed: 12, blastRadius: 130 };
        case 6:  return { ...wp, range: 1200,cooldown: 5,  damage: 42, speed: 23 };
        case 7:  return { ...wp, range: 2500,cooldown: 18, damage: 99999,speed:32, blastRadius: 190 };
        case 8:  return { ...wp, range: 720, cooldown: 25, damage: 52, pellets: 3, speed: 24, radius: 5.6 };
        case 9:  return { ...wp, range: 640, cooldown: 30, damage: 44, speed: 18, radius: 16 };
        case 10: return { ...wp, range: 640, cooldown: 50, damage: 170, radius: 105 }; // 2026-11-01：射程 1000→640，与光镰持平
        case 11: return { ...wp, range: 680, cooldown: 5,  damage: 26, speed: 25, radius: 8 };
        default: return wp;
    }
}

let currentWeapon = WEAPONS.RIFLE;
let unlockedWeapons = [WEAPONS.RIFLE.id];

function isKillstreakSupportedLevel(levelId) {
    if (levelId === 'level0_test') return false;
    return true;
}

// 连杀奖励机制专有变量 (在 level0_test 与 level1_airport 关卡测试生效，绝不影响 level2/3/4)
let level0StreakCount = 0;
let level0MgAmmo = 0;
let level0MgFirstUseDone = false;
let level0UavAmmo = 0;
let level0UavFirstUseDone = false;
let level0InfiniteBlindTimer = 0;
let level0InfiniteBlindActiveLast = false;
let level0InfiniteBlindPaused = false;

function settleAllPendingDamage() {
    let totalSettled = 0;
    if (typeof enemies !== 'undefined' && Array.isArray(enemies)) {
        enemies.forEach(e => {
            if (e.pendingDamage > 0) {
                applyDamageToEnemy(e, e.pendingDamage);
                e.pendingDamage = 0;
                e.pendingDamageInAltar = false;
                e.hitTimer = 8;
                const isDemon = e.isDemon || (getCurrentLevelId() === 'level0_test');
                createExplosion(e.x, e.y, 20, isDemon ? '#ff2200' : '#00FF66');
                totalSettled++;
            }
        });
    }
    return totalSettled;
}

function pauseInfiniteBlindZone() {
    blindActive = false;
    blindZone = null;
    level0InfiniteBlindPaused = true;
    level0InfiniteBlindActiveLast = false;
    if (typeof soundManager !== 'undefined') {
        soundManager.stopBlindZone();
    }
    
    // 盲区暂停时，立刻结算盲区内积累的所有延迟伤害 (pendingDamage)
    let totalSettled = settleAllPendingDamage();

    if (typeof addLog === 'function') {
        const secLeft = (level0InfiniteBlindTimer / 60).toFixed(1);
        if (totalSettled > 0) {
            addLog(`⚡ [无限盲区暂停/结算] 剩余 ${secLeft}s，结算盲区延迟伤害 (${totalSettled} 个敌人)`);
        } else {
            addLog(`⏸ [无限盲区已暂停] 剩余 ${secLeft}s (按 Space 或 8 键可随时重新开启)`);
        }
    }
}

function resumeInfiniteBlindZone() {
    blindActive = true;
    blindEnergy = MAX_BLIND_ENERGY;
    blindZone = { x: player.x, y: player.y, radius: 4000 };
    level0InfiniteBlindPaused = false;
    if (level0StreakCount >= 7) {
        level0StreakCount = 0;
        if (typeof addLog === 'function') addLog("⚡ [连杀数重置] 无限盲区开启，连杀数归零");
    }
    if (typeof soundManager !== 'undefined') {
        soundManager.playBlindZone();
    }
    if (typeof addLog === 'function') {
        const secLeft = (level0InfiniteBlindTimer / 60).toFixed(1);
        addLog(`⚡ [无限盲区已手动开启] 剩余 ${secLeft}s`);
    }
}

function activateLevel0KillstreakReward(num) {
    const currentLevelId = getCurrentLevelId();
    if (!isKillstreakSupportedLevel(currentLevelId)) return;

    if (num === 1) {
        // 机枪 (3 连杀) -> 30 发子弹
        if (level0StreakCount >= 3 || level0MgAmmo > 0) {
            if (!unlockedWeapons.includes(WEAPONS.MACHINE_GUN.id)) {
                unlockedWeapons.push(WEAPONS.MACHINE_GUN.id);
            }
            if (currentWeapon.id === WEAPONS.MACHINE_GUN.id) {
                if (level0StreakCount >= 3 && level0MgFirstUseDone) {
                    level0MgAmmo += 30;
                    level0MgFirstUseDone = false;
                    if (typeof addLog === 'function') addLog(`⚡ [再次解锁连杀] 补充 30 发机枪弹药！(当前弹药: ${level0MgAmmo})`);
                    createExplosion(player.x, player.y, 18, '#FF9900');
                } else {
                    if (typeof addLog === 'function') addLog(`机枪装备中 (当前弹药: ${level0MgAmmo})`);
                }
            } else {
                if (level0MgAmmo <= 0 && level0StreakCount >= 3) {
                    level0MgAmmo = 30;
                    level0MgFirstUseDone = false;
                    if (typeof addLog === 'function') addLog("⚡ 已装备 [机枪] (30发子弹)。首次开火时将重置连杀数");
                } else if (level0MgAmmo > 0 && level0StreakCount >= 3 && level0MgFirstUseDone) {
                    level0MgAmmo += 30;
                    level0MgFirstUseDone = false;
                    if (typeof addLog === 'function') addLog(`⚡ 再次达到 3 连杀！装备机枪并补充 30 发子弹 (当前: ${level0MgAmmo})`);
                } else {
                    if (typeof addLog === 'function') addLog(`装备机枪 (剩余弹药: ${level0MgAmmo})`);
                }
                switchWeapon(WEAPONS.MACHINE_GUN);
                createExplosion(player.x, player.y, 18, '#FF9900');
            }
        } else {
            if (typeof addLog === 'function') addLog(`❌ [机枪] 未解锁！需 3 连杀 (当前: ${level0StreakCount}/3)`);
        }
    } else if (num === 2) {
        // UAV打击 (5 连杀) -> 5 次打击
        if (level0StreakCount >= 5 || level0UavAmmo > 0) {
            if (!unlockedWeapons.includes(WEAPONS.UAV.id)) {
                unlockedWeapons.push(WEAPONS.UAV.id);
            }
            if (currentWeapon.id === WEAPONS.UAV.id) {
                if (level0StreakCount >= 5 && level0UavFirstUseDone) {
                    level0UavAmmo += 5;
                    level0UavFirstUseDone = false;
                    if (typeof addLog === 'function') addLog(`⚡ [再次解锁连杀] 补充 5 次 UAV打击！(当前次数: ${level0UavAmmo})`);
                    createExplosion(player.x, player.y, 22, '#00E5FF');
                } else {
                    if (typeof addLog === 'function') addLog(`UAV打击准备中 (当前剩余: ${level0UavAmmo} 次)`);
                }
            } else {
                if (level0UavAmmo <= 0 && level0StreakCount >= 5) {
                    level0UavAmmo = 5;
                    level0UavFirstUseDone = false;
                    if (typeof addLog === 'function') addLog("⚡ 已装备 [UAV打击] (5次打击)。首次打击时将重置连杀数");
                } else if (level0UavAmmo > 0 && level0StreakCount >= 5 && level0UavFirstUseDone) {
                    level0UavAmmo += 5;
                    level0UavFirstUseDone = false;
                    if (typeof addLog === 'function') addLog(`⚡ 再次达到 5 连杀！装备 UAV打击并补充 5 次打击 (当前: ${level0UavAmmo})`);
                } else {
                    if (typeof addLog === 'function') addLog(`装备 UAV打击 (剩余次数: ${level0UavAmmo})`);
                }
                switchWeapon(WEAPONS.UAV);
                createExplosion(player.x, player.y, 22, '#00E5FF');
            }
        } else {
            if (typeof addLog === 'function') addLog(`❌ [UAV打击] 未解锁！需 5 连杀 (当前: ${level0StreakCount}/5)`);
        }
    } else if (num === 3) {
        // 无限盲区 (7 连杀) -> 选中仅就绪，开启需手动操作 (开启时才扣除连杀数)
        if (level0InfiniteBlindTimer > 0) {
            if (level0StreakCount >= 7) {
                level0InfiniteBlindTimer = 420; // 刷新 7 秒
                level0InfiniteBlindPaused = true;
                blindActive = false;
                if (typeof addLog === 'function') addLog("⚡ 再次达到 7 连杀！刷新 [无限盲区] 预备时间为 7 秒！(按 Space 键或 8 键开启)");
                createExplosion(player.x, player.y, 28, '#E024FF');
            } else {
                if (blindActive) {
                    pauseInfiniteBlindZone();
                } else {
                    resumeInfiniteBlindZone();
                }
            }
        } else if (level0StreakCount >= 7) {
            level0InfiniteBlindTimer = 420; // 7秒 (420帧)
            level0InfiniteBlindPaused = true;
            blindActive = false;
            if (typeof addLog === 'function') addLog("⚡ 已选中 [无限盲区] (7秒就绪)！(按 Space 键或 8 键手动开启)");
            createExplosion(player.x, player.y, 28, '#E024FF');
        } else {
            if (typeof addLog === 'function') addLog(`❌ [无限盲区] 未解锁！需 7 连杀 (当前: ${level0StreakCount}/7)`);
        }
    }
}

function triggerLevel0KillstreakReward(num) {
    activateLevel0KillstreakReward(num);
}
window.activateLevel0KillstreakReward = activateLevel0KillstreakReward;
window.triggerLevel0KillstreakReward = triggerLevel0KillstreakReward;

let shootCooldownTimer = 0;

let wave = 1;
let killCount = 0;
let isGameOver = false;
let isPaused = true;
let waveTransitionTimer = 0;
let gateAlarmCooldown = 0;

const player = { 
    x: 100, y: 350, angle: 0, speed: 3.8, walkCycle: 0, 
    flashTimer: 0, hp: 100, maxHp: 100,
    shield: 100, maxShield: 100, shieldActive: true, lastHitTimer: 0,
    // V8：敌方盲区内累积的待结算伤害（盲区结束一并扣；与玩家自己盲区内敌人 pendingDamage 同理）
    pendingBlindDamage: 0, pendingBlindShieldDamage: 0,
    fov: Math.PI / 2.2, viewDistance: 500,
    // L7 专属角色模型切换 (2026-11-05)：'default' 默认模型，'special' 特殊模型
    // 切换函数 setPlayerModelVariant() 在下面定义，drawAgent 里按此字段分支渲染
    modelVariant: 'default',
    // 防毒面具耐久（2026-12-08）：上限 100；戴着面具且护甲耗尽时，血量伤害按 2/3 扣；归零=感染/死
    gasMaskDurability: 100
};

// --- L7 专属角色模型切换 ---
// 用法：setPlayerModelVariant('special') 切特殊模型，setPlayerModelVariant('default') 切回默认
// 渲染分支在 drawAgent() 里按 player.modelVariant 判断，现在两个分支画一样的模型（占位），
// 等特殊模型设计好后只改 drawAgent 里的 'special' 分支，不动其他代码。
function setPlayerModelVariant(variant) {
    if (variant !== 'default' && variant !== 'special' && variant !== 'gasmask') return;
    // 防毒面具耐久（2026-12-08）：摘下面具时耐久重置回满
    if (player.modelVariant === 'gasmask' && variant !== 'gasmask') player.gasMaskDurability = 100;
    player.modelVariant = variant;
}
window.setPlayerModelVariant = setPlayerModelVariant;
function getPlayerModelVariant() { return player.modelVariant; }
window.getPlayerModelVariant = getPlayerModelVariant;

// 防毒面具耐久：统一扣血入口（2026-12-08）。面具戴着（modelVariant==='gasmask'）且护甲已耗尽时，
// 血量伤害按 2/3 扣耐久（耐久上限 100，累计 150 点血量伤害归零 → 感染/死）；护甲还在时不扣耐久。
// 调用方先扣护甲再调本函数，以调本函数时护甲是否已空为准。检查模式下只扣耐久、不触发感染死亡。
function applyPlayerHpDamage(amount) {
    if (!(amount > 0) || player.hp <= 0) return;
    player.hp = Math.max(0, player.hp - amount);
    if ((getCurrentLevelId() === 'level7_lab' || getCurrentLevelId() === 'level7_test')
        && player.modelVariant === 'gasmask' && player.shield <= 0) {
        if (typeof player.gasMaskDurability !== 'number') player.gasMaskDurability = 100;
        player.gasMaskDurability = Math.max(0, player.gasMaskDurability - amount * (2 / 3));
        if (player.gasMaskDurability <= 0 && !isInspectMode()) {
            if (typeof addLog === 'function') addLog('😷 防毒面具耐久耗尽，感染！');
            triggerGameOver(false);
        }
    }
}

let blindActive = false;
let blindEnergy = 100;
const MAX_BLIND_ENERGY = 100;
const BLIND_CONSUME_RATE = 0.20; 
const BLIND_RECOVER_RATE = 0.12; 
let blindZone = null;
let cachedIsPlayerInPool = false;

const mouse = { x: width / 2, y: height / 2 };
function getWorldMouse() {
    const levelId = (typeof levelManager !== 'undefined' && levelManager.getCurrentLevel) ? levelManager.getCurrentLevel().id : 'level1_airport';
    if (levelId === 'level4_yacht' || levelId === 'level0_test' || levelId === 'level6_train' || levelId === 'level7_lab' || levelId === 'level7_test') {
        return { x: mouse.x + (window.cameraX || 0), y: mouse.y + (window.cameraY || 0) };
    }
    const levelW = 1280, levelH = 720;
    const viewScale = Math.min(width / levelW, height / levelH) || 1;
    const offsetX = (width - levelW * viewScale) / 2;
    const offsetY = (height - levelH * viewScale) / 2;
    // 2026-11-02：钳制到地图范围内，防止点到黑边区时坐标跑到地图外（UAV 粒子错位）
    return {
        x: Math.max(0, Math.min(levelW, (mouse.x - offsetX) / viewScale)),
        y: Math.max(0, Math.min(levelH, (mouse.y - offsetY) / viewScale))
    };
}
const keys = {};

const playerBullets = [];
const grenades = [];
const enemyBullets = [];
const particles = [];
const dropItems = []; 
const traps = []; 
const runeScythes = [];
const lavaCircles = []; 
const bloodSacrificeSeals = [];
// 2026-11-02：地狱血祭完成祭坛法阵（复用血祭印风格，粒子升天红→青渐变）
const hellAltarSeals = [];
const podPuddles = [];
const POD_PARTICLE_CAP = 200;
const podParticles = [];
const podLiquidJets = [];
const podImpactFlashes = [];
const podRimShedders = [];
const pendingPodBreakoutImpacts = [];
let podCreatureNextId = 1000;

function pushPodParticle(pt) {
    if (podParticles.length >= POD_PARTICLE_CAP) {
        podParticles.shift();
    }
    podParticles.push(pt);
}

const AUTOPSY_PARTICLE_CAP = 80;
const autopsyParticles = [];

function pushAutopsyParticle(pt) {
    if (autopsyParticles.length >= AUTOPSY_PARTICLE_CAP) {
        autopsyParticles.shift();
    }
    autopsyParticles.push(pt);
}

function getLinePolygonEntryPoint(x1, y1, x2, y2, polygon) {
    if (!polygon || polygon.length < 3) return { x: x2, y: y2 };
    if (typeof isPointInPolygon === 'function' && isPointInPolygon(x1, y1, polygon)) {
        return { x: x1, y: y1 };
    }
    let bestT = Infinity;
    const dx = x2 - x1, dy = y2 - y1;
    for (let k = 0; k < polygon.length; k++) {
        const p1 = polygon[k];
        const p2 = polygon[(k + 1) % polygon.length];
        const x3 = p1.x, y3 = p1.y, x4 = p2.x, y4 = p2.y;
        const denom = (y4 - y3) * dx - (x4 - x3) * dy;
        if (denom === 0) continue;
        const ua = ((x4 - x3) * (y1 - y3) - (y4 - y3) * (x1 - x3)) / denom;
        const ub = (dx * (y1 - y3) - dy * (x1 - x3)) / denom;
        if (ua >= 0 && ua <= 1 && ub >= 0 && ub <= 1 && ua < bestT) {
            bestT = ua;
        }
    }
    if (bestT !== Infinity) {
        return { x: x1 + dx * bestT, y: y1 + dy * bestT };
    }
    return { x: (x1 + x2) * 0.5, y: (y1 + y2) * 0.5 };
}

function findWestPentaPodBulletHit(b, nextBX, nextBY, hitObs, segX1, segY1) {
    if (!hitObs || hitObs.label !== 'WEST PENTA INCUBATION UNIT') return null;
    const bays = (typeof window !== 'undefined' && Array.isArray(window.WEST_PENTA_POD_BAYS)) ? window.WEST_PENTA_POD_BAYS : null;
    const inGlass = (typeof window !== 'undefined' && typeof window.isPointInWestPentaBayGlass === 'function') ? window.isPointInWestPentaBayGlass : null;
    if (!bays || !inGlass) return null;

    const cx = (typeof hitObs.cx === 'number') ? hitObs.cx : 1018.93;
    const cy = (typeof hitObs.cy === 'number') ? hitObs.cy : 712.87;
    const unitAngle = (typeof hitObs.unitAngle === 'number') ? hitObs.unitAngle : 1.4048;
    const cosA = Math.cos(unitAngle);
    const sinA = Math.sin(unitAngle);

    const startX = (typeof segX1 === 'number') ? segX1 : b.x;
    const startY = (typeof segY1 === 'number') ? segY1 : b.y;
    const entry = getLinePolygonEntryPoint(startX, startY, nextBX, nextBY, hitObs.points);
    const dx0 = entry.x - cx;
    const dy0 = entry.y - cy;
    const lx0 = dx0 * cosA + dy0 * sinA;
    const ly0 = -dx0 * sinA + dy0 * cosA;

    const vMag = Math.hypot(b.vx, b.vy);
    if (vMag < 1e-4) return null;
    const uxWorld = b.vx / vMag;
    const uyWorld = b.vy / vMag;
    const ulx = uxWorld * cosA + uyWorld * sinA;
    const uly = -uxWorld * sinA + uyWorld * cosA;

    // 沿局部射线穿透培养舱包络盒，取最先命中的玻璃胶囊
    for (let s = 0; s <= 250; s += 2) {
        const lx = lx0 + ulx * s;
        const ly = ly0 + uly * s;
        if (s > 2 && (lx < -114.5 || lx > 114.5 || ly < -57.5 || ly > 57.5)) break;
        for (let k = 0; k < bays.length; k++) {
            const bay = bays[k];
            if (!bay) continue;
            if (inGlass(lx, ly, bay.bx)) {
                if ((bay.idx === 4 || bay.idx === 5) && bay.breakable && !bay.broken && !bay.breaching) {
                    const hitWorldX = cx + lx * cosA - ly * sinA;
                    const hitWorldY = cy + lx * sinA + ly * cosA;
                    return { bay, lx, ly, hitWorldX, hitWorldY, cx, cy, unitAngle };
                }
                return null;
            }
        }
    }
    return null;
}

function createPodFluidDrop(x, y, baseAng, spread, spdMin, spdMax, tier, lifeMin, lifeMax, drag = 0.946) {
    const fluidColors = ['#10b981', '#34d399', '#059669', '#6ee7b7'];
    const ang = baseAng + (Math.random() - 0.5) * spread;
    const spd = spdMin + Math.random() * (spdMax - spdMin);
    let size = 2.0;
    if (tier === 2) {
        size = 3.5 + Math.random() * 1.7;
    } else if (tier === 1) {
        size = 1.9 + Math.random() * 1.2;
    } else {
        size = 0.9 + Math.random() * 0.6;
    }
    const maxLife = lifeMin + Math.random() * (lifeMax - lifeMin);
    return {
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - (tier === 2 ? 0.25 : 0.14),
        gravity: tier === 2 ? 0.145 : (tier === 1 ? 0.125 : 0.085),
        drag,
        life: maxLife,
        maxLife,
        size,
        dropTier: tier,
        color: fluidColors[Math.floor(Math.random() * fluidColors.length)],
        isFluidDrop: true
    };
}

function spawnPodImpactFlash(x, y, outX, outY) {
    if (podImpactFlashes.length >= 2) {
        podImpactFlashes.shift();
    }
    const rays = [];
    const baseAng = Math.atan2(outY, outX);
    for (let k = 0; k < 6; k++) {
        rays.push({
            ang: baseAng + (k / 6) * Math.PI * 2 + (Math.random() - 0.5) * 0.25,
            len: 9 + Math.random() * 8
        });
    }
    podImpactFlashes.push({
        x,
        y,
        age: 0,
        duration: 0.09,
        rays
    });
}

function spawnPodLiquidJet(cx, cy, unitAngle, bayIdx, bx) {
    const cosA = Math.cos(unitAngle);
    const sinA = Math.sin(unitAngle);
    const outX = -sinA;
    const outY = cosA;
    const originX = cx + bx * cosA - 12 * sinA;
    const originY = cy + bx * sinA + 12 * cosA;
    for (let i = podLiquidJets.length - 1; i >= 0; i--) {
        if (podLiquidJets[i].bayIdx === bayIdx) podLiquidJets.splice(i, 1);
    }
    if (podLiquidJets.length >= 2) {
        podLiquidJets.shift();
    }
    podLiquidJets.push({
        bayIdx,
        x: originX,
        y: originY,
        outX,
        outY,
        baseAng: Math.atan2(outY + 0.36, outX),
        age: 0,
        jetDuration: 0.56,
        dripDuration: 0.30,
        emitAccum: 0
    });
}

function triggerPodBreakoutBurst(b) {
    const cosA = Math.cos(b.unitAngle);
    const sinA = Math.sin(b.unitAngle);
    const outX = -sinA;
    const outY = cosA;
    const shardColors = ['#e0f2fe', '#cffafe', '#f0fdfa', '#a5f3fc'];
    const baseOutAng = Math.atan2(outY, outX);
    const breachX = b.midX;
    const breachY = b.midY;

    // 突破瞬间同帧触发裂口白闪（回到原版强度）
    spawnPodImpactFlash(breachX + outX * 2, breachY + outY * 2, outX, outY);

    // 震屏与爆炸音效不提前在 update（静态破舱重烘前）抢跑：登记到待同步队列，
    // 等本帧 draw() 把破舱空洞、玻璃碎裂、喷液与冲出生物实际画完后再同步触发，避免掉帧时先响/先震后冲出
    pendingPodBreakoutImpacts.push({
        x: breachX,
        y: breachY,
        stage: 'waitBurstDraw',
        att: 0
    });

    // 回归原版半透明玻璃碎渣质感与短寿命坠落重量感；仅数量加五成 (21→32)、初速扩两成半 (×1.25 范围)
    for (let k = 0; k < 32; k++) {
        const ang = baseOutAng + (Math.random() - 0.5) * Math.PI * 1.25;
        const sizeClass = k % 5; // 0:多边形块 1,2:三角碎片 3,4:细刺
        const size = sizeClass === 0
            ? (3.6 + Math.random() * 1.7)
            : (sizeClass <= 2 ? (2.3 + Math.random() * 1.3) : (1.4 + Math.random() * 1.1));
        const spd = ((sizeClass === 0 ? 1.95 : 2.35) + Math.random() * 2.15) * 1.25;
        const maxLife = 30 + Math.random() * 10; // 0.50–0.67s @ 60fps
        pushPodParticle({
            x: breachX + (Math.random() - 0.5) * 7,
            y: breachY + (Math.random() - 0.5) * 7,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 0.38,
            gravity: 0.14,
            drag: 0.96,
            life: maxLife,
            maxLife,
            size,
            rot: Math.random() * Math.PI * 2,
            rotSpeed: (Math.random() - 0.5) * 0.40,
            shardType: sizeClass === 0 ? 2 : (sizeClass <= 2 ? 0 : 1),
            color: shardColors[k % shardColors.length],
            isGlassShard: true
        });
    }

    // 破后裂口残玻璃边缘短暂掉屑（0.90s 内自然停止）
    if (podRimShedders.length >= 2) {
        podRimShedders.shift();
    }
    podRimShedders.push({
        x: breachX,
        y: breachY,
        outX,
        outY,
        perpX: cosA,
        perpY: sinA,
        age: 0,
        duration: 0.90,
        emitAccum: 0
    });

    // 带压集中喷涌（与突破瞬间同帧触发，量感与喷涌强度保持不变）
    const baseFluidAng = Math.atan2(outY + 0.36, outX);
    for (let k = 0; k < 16; k++) {
        const tier = k < 5 ? 2 : (k < 12 ? 1 : 0);
        pushPodParticle(createPodFluidDrop(
            breachX + outX * 3 + (Math.random() - 0.5) * 6,
            breachY + outY * 3 + (Math.random() - 0.5) * 6,
            baseFluidAng,
            0.82,
            3.6,
            6.4,
            tier,
            40,
            56,
            0.942
        ));
    }
    spawnPodLiquidJet(b.cx, b.cy, b.unitAngle, b.bayIdx, b.bx);
    spawnPodPuddle(b.cx, b.cy, b.unitAngle, b.bayIdx, b.bx);
}

function findPodBreakoutLanding(cx, cy, unitAngle, bx, bodyRadius = 12) {
    const cosA = Math.cos(unitAngle);
    const sinA = Math.sin(unitAngle);
    const lyOffsets = [85, 92, 100, 108];
    const lxOffsets = [0, -14, 14, -24, 24];
    for (let i = 0; i < lyOffsets.length; i++) {
        for (let j = 0; j < lxOffsets.length; j++) {
            const lx = bx + lxOffsets[j];
            const ly = lyOffsets[i];
            const wx = cx + lx * cosA - ly * sinA;
            const wy = cy + lx * sinA + ly * cosA;
            if (typeof checkEnemyWallCollision !== 'function' || !checkEnemyWallCollision(wx, wy, bodyRadius)) {
                return { x: wx, y: wy, ly };
            }
        }
    }
    return {
        x: cx + bx * cosA - 85 * sinA,
        y: cy + bx * sinA + 85 * cosA,
        ly: 85
    };
}

// 临时观察开关：为 true 时，僵尸恶魔/僵尸地狱三头犬/暴怒恶魔/暴怒地狱三头犬冲出或挣脱后不攻击玩家，仅在地图内巡逻；
// 改回 false 即可完整恢复全部既有锁敌、追击、扑击、前冲、近战与远程攻击逻辑。
const LAB_CREATURE_PASSIVE_PATROL_MODE = true;
function isLabCreaturePassivePatrol(e) {
    return LAB_CREATURE_PASSIVE_PATROL_MODE && !!(e && (e.isZombie || e.isEnragedPod));
}

function spawnWestPentaPodBreakoutCreature(hit, dmgResult) {
    if (!hit || !hit.bay || !dmgResult || !dmgResult.justBroke) return null;
    if (hit.bay.creatureSpawned) return null;
    hit.bay.creatureSpawned = true;

    const cosA = Math.cos(hit.unitAngle);
    const sinA = Math.sin(hit.unitAngle);
    const outX = -sinA;
    const outY = cosA;
    const frontAngle = Math.atan2(outY, outX);
    const bx = hit.bay.bx;
    const podScale = 0.88;

    const startX = hit.cx + bx * cosA - 4 * sinA;
    const startY = hit.cy + bx * sinA + 4 * cosA;
    const midX = hit.cx + bx * cosA - 22 * sinA;
    const midY = hit.cy + bx * sinA + 22 * cosA;
    const landPt = findPodBreakoutLanding(hit.cx, hit.cy, hit.unitAngle, bx, Math.round(16 * podScale));

    const isCerb = hit.bay.creature === 'cerberus';
    // 培养舱暴怒变体：保留护盾、总量略降（恶魔 160+80 / 三头犬 340+160），移速 1.15 倍，挂液 7.5 秒渐干
    const hp = isCerb ? 340 : 160;
    const shield = isCerb ? 160 : 80;

    const creature = {
        id: podCreatureNextId++,
        x: startX,
        y: startY,
        angle: frontAngle,
        hp,
        maxHp: hp,
        podScale,
        speedMult: 1.15,
        isEnragedPod: true,
        podWetness: 1.0,
        podWetAge: 0,
        podWetDur: 7.5,
        podDripAccum: 0,
        podSnortAccum: 0,
        clawLungeTimer: 0,
        clawLungeAngle: frontAngle,
        isDemon: true,
        isCerberus: isCerb,
        isObserver: false,
        isJammer: false,
        isSuited: false,
        isSpecial: false,
        isWhite: false,
        hasGasMask: false,
        maskStyle: '',
        homeRoom: 'west',
        currentRoom: 'west',
        isCorridorPatroller: false,
        assignedCorridorId: null,
        corridorRun: null,
        corridorRoomPatrolLeft: 0,
        shield,
        maxShield: shield,
        jammerBlindActive: false,
        jammerZoneX: landPt.x,
        jammerZoneY: landPt.y,
        jammerBlindRadius: 130,
        jammerBlindDuration: 0,
        jammerBlindCooldown: 0,
        jammerEvadeAngle: 0,
        jammerEvadeTimer: 0,
        jammerEvadeBurst: 0,
        alert: !LAB_CREATURE_PASSIVE_PATROL_MODE,
        alertCooldown: LAB_CREATURE_PASSIVE_PATROL_MODE ? 0 : 400,
        pendingDamage: 0,
        pendingDamageInAltar: false,
        targetWaypoint: (typeof randomL8RoomWaypoint === 'function') ? randomL8RoomWaypoint('west') : 0,
        stuckFrames: 0,
        spawnGraceTimer: 0,
        confusedTimer: 0,
        confusedAngle: 0,
        patrolSpeed: isCerb ? 2.07 : 1.50,
        walkCycle: 0,
        hitTimer: 0,
        flashTimer: 0,
        scanAngle: Math.random() * 6,
        shootCooldown: isCerb ? 999999 : 0,
        grenadeCooldown: 0,
        meleeCooldown: 0,
        deathAlpha: 1.0,
        podBreakout: {
            bay: hit.bay,
            bayIdx: hit.bay.idx,
            bx,
            cx: hit.cx,
            cy: hit.cy,
            unitAngle: hit.unitAngle,
            hitWorldX: hit.hitWorldX,
            hitWorldY: hit.hitWorldY,
            startX,
            startY,
            midX,
            midY,
            landX: landPt.x,
            landY: landPt.y,
            frontAngle,
            age: 0,
            breakAt: 0.15,
            landAt: 0.42,
            totalDur: 0.56,
            scalePulse: isCerb ? 0.88 : 0.92,
            justSpawned: true,
            burstTriggered: false
        }
    };
    if (isCerb) {
        creature.isPouncing = false;
        creature.pounceTimer = 0;
        creature.pounceCooldown = 0;
        creature.tailCooldown = 0;
        creature.tailLashAnim = 0;
    }

    if (typeof enemies !== 'undefined' && Array.isArray(enemies)) {
        enemies.push(creature);
    }
    return creature;
}

function updateEnragedPodEffects(e, ff, dtSec) {
    if (!e || !e.isEnragedPod || e.hp <= 0) return;
    const eScale = e.podScale || 1;
    const wetDur = e.podWetDur || 7.5;
    if (e.podWetness > 0) {
        e.podWetAge = (e.podWetAge || 0) + dtSec;
        e.podWetness = Math.max(0, 1 - e.podWetAge / wetDur);
        const wet = e.podWetness;
        if (wet > 0.04) {
            const dripRate = (e.isCerberus ? 14.5 : 13.5) * wet * wet + 2.4 * wet;
            e.podDripAccum = (e.podDripAccum || 0) + dripRate * dtSec;
            const cosA = Math.cos(e.angle || 0);
            const sinA = Math.sin(e.angle || 0);
            while (e.podDripAccum >= 1) {
                e.podDripAccum -= 1;
                const along = (Math.random() - 0.5) * (e.isCerberus ? 34 : 20) * eScale;
                const side = (Math.random() - 0.5) * (e.isCerberus ? 24 : 38) * eScale;
                const dx = e.x + cosA * along - sinA * side;
                const dy = e.y + sinA * along + cosA * side;
                const flingAng = Math.atan2(sinA * along + cosA * side, cosA * along - sinA * side) + (Math.random() - 0.5) * 0.9;
                const tier = (Math.random() < 0.35 * wet) ? 1 : 0;
                pushPodParticle(createPodFluidDrop(
                    dx,
                    dy,
                    flingAng,
                    0.8,
                    0.35,
                    1.35 * (0.4 + 0.6 * wet),
                    tier,
                    16,
                    28,
                    0.935
                ));
            }
        }
    }

    // 暴怒地狱三头犬口鼻喷气 + 湿润期甩液（严格走 POD_PARTICLE_CAP 上限）
    if (e.isCerberus) {
        const wet = e.podWetness || 0;
        const snortRate = e.isPouncing ? 11.5 : (3.4 + 5.2 * wet);
        e.podSnortAccum = (e.podSnortAccum || 0) + snortRate * dtSec;
        const cosA = Math.cos(e.angle || 0);
        const sinA = Math.sin(e.angle || 0);
        while (e.podSnortAccum >= 1) {
            e.podSnortAccum -= 1;
            const headPick = Math.floor(Math.random() * 3);
            const localX = (headPick === 0 ? 35 : 28) * eScale;
            const localY = (headPick === 0 ? 0 : (headPick === 1 ? -14 : 14)) * eScale;
            const headAng = (e.angle || 0) + (headPick === 0 ? 0 : (headPick === 1 ? -0.42 : 0.42)) + (Math.random() - 0.5) * 0.28;
            const sx = e.x + cosA * localX - sinA * localY;
            const sy = e.y + sinA * localX + cosA * localY;
            const spd = 1.4 + Math.random() * 1.5;
            const maxLife = 13 + Math.random() * 9;
            pushPodParticle({
                x: sx,
                y: sy,
                vx: Math.cos(headAng) * spd,
                vy: Math.sin(headAng) * spd,
                gravity: -0.015,
                drag: 0.90,
                life: maxLife,
                maxLife,
                size: 2.0 + Math.random() * 1.6,
                color: wet > 0.25 ? '#a7f3d0' : '#fed7aa',
                isSnortMist: true
            });
            if (wet > 0.08 && Math.random() < 0.58) {
                pushPodParticle(createPodFluidDrop(
                    sx,
                    sy,
                    headAng,
                    0.55,
                    1.5,
                    3.2,
                    0,
                    15,
                    24,
                    0.94
                ));
            }
        }
    }
}

function updatePodBreakoutEnemy(e, ff, dtSec) {
    const b = e && e.podBreakout;
    if (!b) return;

    const invalidateDynamicCache = () => {
        if (typeof window !== 'undefined') {
            const dynObj = window['__dyn_drawWestPentaIncubationUnitDynamic_' + b.cx + '_' + b.cy];
            if (dynObj) dynObj.lastT = -1;
        }
    };

    if (b.justSpawned) {
        // 击破最后一发当帧先稳定展示渐进裂纹起始帧，避免同帧直接吃掉顶压时长
        b.justSpawned = false;
        if (b.bay) {
            b.bay.breaching = true;
            b.bay.breachT = 0.04;
        }
        invalidateDynamicCache();
        e.x = b.startX;
        e.y = b.startY;
        e.angle = b.frontAngle;
        b.scalePulse = 1.0;
        return;
    }

    // 顶压渐进裂纹阶段限制单帧步长（<= 1/45s），防止掉帧一次跳穿渐进裂纹直接触发爆裂
    const stepDt = (b.age < b.breakAt) ? Math.min(dtSec, 1 / 45) : dtSec;
    b.age += stepDt;

    if (b.age < b.breakAt) {
        // 0 ~ 0.15s 短急顶压段：裂纹逐级崩裂蔓延、玻璃微震、液体晃动，外部活体暂不显现
        const t = Math.max(0, Math.min(1, b.age / b.breakAt));
        if (b.bay) {
            b.bay.breaching = true;
            b.bay.breachT = t;
        }
        invalidateDynamicCache();
        e.x = b.startX;
        e.y = b.startY;
        e.angle = b.frontAngle;
        b.scalePulse = 1.0;
        return;
    }

    const startPulse = e.isCerberus ? 0.88 : 0.92;
    if (!b.burstTriggered) {
        // 突破瞬间（0.15s 同帧）：舱室切空洞 + 活体穿过裂口 + 碎片/喷涌/冲击闪光/液洼同步触发
        b.burstTriggered = true;
        if (b.bay) {
            b.bay.breaching = false;
            b.bay.breachT = 1;
            b.bay.broken = true;
            b.bay.brokenAt = Date.now() * 0.001;
        }
        invalidateDynamicCache();
        e.x = b.midX;
        e.y = b.midY;
        e.angle = b.frontAngle;
        b.scalePulse = startPulse;
        triggerPodBreakoutBurst(b);
        if (typeof addLog === 'function') {
            addLog(e.isCerberus ? "⚠️ 培养舱破损！暴怒地狱三头犬冲出束缚！" : "⚠️ 培养舱破损！暴怒恶魔冲出束缚！");
        }
    }

    updateEnragedPodEffects(e, ff, dtSec);

    if (b.age < b.landAt) {
        // 0.15 ~ 0.42s 冲出落地段（0.27s）：高初速冲出、落地前急减速（3.6 次方 ease-out），体型从舱内蜷缩平滑舒展至统一 0.88x
        const t = Math.max(0, Math.min(1, (b.age - b.breakAt) / (b.landAt - b.breakAt)));
        const ease = 1 - Math.pow(1 - t, 3.6);
        e.x = b.midX + (b.landX - b.midX) * ease;
        e.y = b.midY + (b.landY - b.midY) * ease;
        e.angle = b.frontAngle;
        e.walkCycle += (0.38 * (1 - 0.65 * t)) * ff;
        b.scalePulse = startPulse + (1.0 - startPulse) * ease;
    } else if (b.age < b.totalDur) {
        // 0.42 ~ 0.56s 落地短暂停顿（0.14s）：站稳/咆哮脉冲后转正常追击（或临时巡逻观察模式）
        const t = Math.max(0, Math.min(1, (b.age - b.landAt) / (b.totalDur - b.landAt)));
        e.x = b.landX;
        e.y = b.landY;
        if (!isLabCreaturePassivePatrol(e) && typeof player !== 'undefined' && player) {
            const toPlayerAngle = Math.atan2(player.y - e.y, player.x - e.x);
            e.angle = turnAngleTowards(e.angle, toPlayerAngle, 0.28 * ff);
        }
        b.scalePulse = 1.0 + 0.08 * Math.sin(t * Math.PI);
    } else {
        // 0.56s 结束：恢复正常碰撞并直接 alert 锁定追击玩家（临时巡逻模式下改走地图巡逻）
        e.x = b.landX;
        e.y = b.landY;
        e.podBreakout = null;
        if (isLabCreaturePassivePatrol(e)) {
            e.alert = false;
            e.alertCooldown = 0;
            e.waypointPauseTimer = 0;
            if (typeof selectNextWaypoint === 'function') selectNextWaypoint(e);
        } else {
            e.alert = true;
            e.alertCooldown = 400;
        }
        e.spawnGraceTimer = 0;
        if (!e.isCerberus) e.shootCooldown = 14;
    }
}

function spawnWestPentaPodImpactParticles(hit, dmgResult) {
    if (!hit || !dmgResult || !dmgResult.hit) return;
    if (dmgResult.justBroke) {
        // 顶压段不提前产生碎片、闪光与喷涌，统一延后至突破瞬间同帧触发
        return;
    }
    const cosA = Math.cos(hit.unitAngle);
    const sinA = Math.sin(hit.unitAngle);
    // 舱体正前方外法向（局部 +y 方向）
    const outX = -sinA;
    const outY = cosA;
    const shardColors = ['#e0f2fe', '#cffafe', '#f0fdfa', '#a5f3fc'];
    const baseOutAng = Math.atan2(outY, outX);

    // 未破受击：少量玻璃碎屑反馈；半血以下（<=80）额外渗出少量翡翠液滴
    const isWarnHp = dmgResult.hp <= (dmgResult.maxHp || 160) * 0.5;
    const chipCount = isWarnHp ? 6 : 4;
    for (let k = 0; k < chipCount; k++) {
        const ang = baseOutAng + (Math.random() - 0.5) * 1.6;
        const spd = 1.2 + Math.random() * 1.9;
        pushPodParticle({
            x: hit.hitWorldX,
            y: hit.hitWorldY,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 0.25,
            gravity: 0.11,
            drag: 0.96,
            life: 16 + Math.random() * 6,
            maxLife: 22,
            size: 1.8 + Math.random() * 1.7,
            rot: Math.random() * Math.PI * 2,
            rotSpeed: (Math.random() - 0.5) * 0.28,
            shardType: k % 2,
            color: shardColors[k % shardColors.length],
            isGlassShard: true
        });
    }
    if (isWarnHp) {
        const leakAng = Math.atan2(outY + 0.5, outX);
        for (let k = 0; k < 5; k++) {
            pushPodParticle(createPodFluidDrop(
                hit.hitWorldX + outX * 2,
                hit.hitWorldY + outY * 2,
                leakAng,
                1.15,
                0.9,
                2.4,
                k === 0 ? 1 : 0,
                24,
                32,
                0.955
            ));
        }
    }
}

function computePodBreakoutImpactAttenuation(breachX, breachY) {
    if (typeof player === 'undefined' || !player || typeof player.x !== 'number' || typeof player.y !== 'number') {
        return 1.0;
    }
    const distToPod = Math.hypot(player.x - breachX, player.y - breachY);
    const nearDist = 160;
    const farDist = 900;
    if (distToPod <= nearDist) return 1.0;
    if (distToPod >= farDist) return 0;
    const tDist = (distToPod - nearDist) / (farDist - nearDist);
    return Math.pow(1 - tDist, 1.35);
}

function flushPodBreakoutImpactsAfterDraw() {
    if (typeof isPaused !== 'undefined' && isPaused) return;
    if (pendingPodBreakoutImpacts.length === 0) return;
    for (let i = pendingPodBreakoutImpacts.length - 1; i >= 0; i--) {
        const item = pendingPodBreakoutImpacts[i];
        if (!item) continue;
        if (item.stage === 'waitBurstDraw') {
            // 破舱重烘与裂口首帧画完后再微延 ~26ms（60Hz 下落在第 2 帧 / ~33ms），刚好卡在闪光未退、碎片与液流冲出舱口的爆发峰值
            item.stage = 'delayAfterDraw';
            item.delayLeft = 0.026;
        }
    }
}

function updatePodEffects(ff, dtSec) {
    // 碎裂首帧画完后经 ~26ms 到达第 2 帧：同帧注入满额震屏并立即起爆音效，抵消 Web Audio 输出缓冲延迟使声画与震屏同时到达
    const clampedDt = Math.min(dtSec, 1 / 45);
    for (let i = pendingPodBreakoutImpacts.length - 1; i >= 0; i--) {
        const item = pendingPodBreakoutImpacts[i];
        if (!item) continue;
        if (item.stage === 'delayAfterDraw') {
            item.delayLeft = (typeof item.delayLeft === 'number' ? item.delayLeft : 0) - clampedDt;
            if (item.delayLeft <= 0) {
                const att = computePodBreakoutImpactAttenuation(item.x, item.y);
                if (att > 0.02) {
                    if (typeof window.__juiceAddTrauma === 'function') {
                        window.__juiceAddTrauma(0.3 * att);
                    }
                    if (typeof soundManager !== 'undefined' && typeof soundManager.playExplosion === 'function') {
                        soundManager.playExplosion(att, 0.55);
                    }
                }
                pendingPodBreakoutImpacts.splice(i, 1);
            }
        }
    }

    // 1. 持续高压液流喷涌（0.56s 紧窄连续高压喷流覆盖 0.4s 冲出阶段 + 0.30s 滴落衰减）
    for (let i = podLiquidJets.length - 1; i >= 0; i--) {
        const jet = podLiquidJets[i];
        jet.age += dtSec;
        const totalDur = jet.jetDuration + jet.dripDuration;
        if (jet.age < jet.jetDuration) {
            const rate = 95; // ~53 颗连续喷射液滴
            jet.emitAccum += rate * dtSec;
            while (jet.emitAccum >= 1) {
                jet.emitAccum -= 1;
                const r = Math.random();
                const tier = r < 0.28 ? 2 : (r < 0.70 ? 1 : 0);
                const pressure = 1.0 - (jet.age / jet.jetDuration) * 0.25;
                pushPodParticle(createPodFluidDrop(
                    jet.x + jet.outX * (2 + Math.random() * 4) + (Math.random() - 0.5) * 7,
                    jet.y + jet.outY * (2 + Math.random() * 4) + (Math.random() - 0.5) * 7,
                    jet.baseAng,
                    0.72,
                    3.8 * pressure,
                    6.8 * pressure,
                    tier,
                    36,
                    52,
                    0.944
                ));
            }
        } else if (jet.age < totalDur) {
            const dripT = (jet.age - jet.jetDuration) / jet.dripDuration;
            const rate = 23 * (1 - dripT * 0.45);
            jet.emitAccum += rate * dtSec;
            while (jet.emitAccum >= 1) {
                jet.emitAccum -= 1;
                pushPodParticle(createPodFluidDrop(
                    jet.x + jet.outX * 2 + (Math.random() - 0.5) * 7,
                    jet.y + jet.outY * 2 + (Math.random() - 0.5) * 7,
                    jet.baseAng + 0.14,
                    0.75,
                    1.0,
                    2.2,
                    Math.random() < 0.45 ? 1 : 0,
                    24,
                    36,
                    0.952
                ));
            }
        } else {
            podLiquidJets.splice(i, 1);
        }
    }

    // 2. 破舱瞬间白闪脉冲计时
    for (let i = podImpactFlashes.length - 1; i >= 0; i--) {
        podImpactFlashes[i].age += dtSec;
        if (podImpactFlashes[i].age >= podImpactFlashes[i].duration) {
            podImpactFlashes.splice(i, 1);
        }
    }

    // 2.5 破后裂口残玻璃边缘短暂掉屑（<1s 止）
    const rimColors = ['#e0f2fe', '#cffafe', '#a5f3fc'];
    for (let i = podRimShedders.length - 1; i >= 0; i--) {
        const rs = podRimShedders[i];
        rs.age += dtSec;
        if (rs.age >= rs.duration) {
            podRimShedders.splice(i, 1);
            continue;
        }
        const rate = 9.5 * (1 - 0.45 * (rs.age / rs.duration));
        rs.emitAccum += rate * dtSec;
        while (rs.emitAccum >= 1) {
            rs.emitAccum -= 1;
            const side = (Math.random() - 0.5) * 20;
            const maxLife = 16 + Math.random() * 8;
            pushPodParticle({
                x: rs.x + rs.perpX * side + rs.outX * (1 + Math.random() * 4),
                y: rs.y + rs.perpY * side + rs.outY * (1 + Math.random() * 4),
                vx: rs.outX * (0.3 + Math.random() * 0.65) + (Math.random() - 0.5) * 0.55,
                vy: 0.45 + Math.random() * 0.7,
                gravity: 0.14,
                drag: 0.96,
                life: maxLife,
                maxLife,
                size: 1.05 + Math.random() * 0.85,
                rot: Math.random() * Math.PI * 2,
                rotSpeed: (Math.random() - 0.5) * 0.40,
                shardType: Math.random() < 0.35 ? 0 : 1,
                color: rimColors[Math.floor(Math.random() * rimColors.length)],
                isGlassShard: true
            });
        }
    }

    // 3. 破舱专属玻璃碎片与液滴物理更新（重力下坠，无悬浮拖尾）
    for (let i = podParticles.length - 1; i >= 0; i--) {
        const p = podParticles[i];
        p.x += p.vx * ff;
        p.y += p.vy * ff;
        if (p.gravity) p.vy += p.gravity * ff;
        const drag = p.drag || (p.isGlassShard ? 0.96 : 0.946);
        p.vx *= Math.pow(drag, ff);
        if (p.isFluidDrop) p.vy *= Math.pow(drag, ff);
        if (p.rotSpeed) p.rot = (p.rot || 0) + p.rotSpeed * ff;
        p.life -= ff;
        if (p.life <= 0) {
            podParticles.splice(i, 1);
        }
    }
}

function drawPodEffects() {
    // 1. 高压喷涌段：紧窄高速水柱扇面 + 破口细雾层
    for (let i = 0; i < podLiquidJets.length; i++) {
        const jet = podLiquidJets[i];
        const totalDur = jet.jetDuration + jet.dripDuration;
        if (jet.age >= totalDur) continue;

        const baseAng = jet.baseAng;
        ctx.save();
        ctx.translate(jet.x, jet.y);
        ctx.rotate(baseAng);

        if (jet.age < jet.jetDuration) {
            const p = 1 - (jet.age / jet.jetDuration);
            const jetLen = 20 + 16 * Math.sin(Math.min(1, jet.age / 0.14) * Math.PI * 0.5) * (0.45 + 0.55 * p);
            ctx.globalAlpha = 0.54 * (0.35 + 0.65 * p);
            const grad = ctx.createLinearGradient(0, 0, jetLen, 0);
            grad.addColorStop(0, '#ecfdf5');
            grad.addColorStop(0.28, '#34d399');
            grad.addColorStop(0.75, 'rgba(16, 185, 129, 0.45)');
            grad.addColorStop(1, 'rgba(16, 185, 129, 0)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.moveTo(0, -3.5);
            ctx.lineTo(jetLen, -9.2 * (0.75 + 0.25 * p));
            ctx.lineTo(jetLen * 1.08, 0);
            ctx.lineTo(jetLen, 9.2 * (0.75 + 0.25 * p));
            ctx.lineTo(0, 3.5);
            ctx.closePath();
            ctx.fill();
        }

        // 破口细雾层（沿喷流方向吹出的柔和水汽薄雾，不占粒子额度）
        const mistLife = 1 - (jet.age / totalDur);
        for (let m = 0; m < 5; m++) {
            const phase = ((jet.age * 3.1 + m * 0.21) % 1);
            const dist = 5 + phase * 28;
            const spreadY = Math.sin(m * 2.3 + jet.age * 7) * (2.5 + phase * 6.5);
            const mr = 5.5 + phase * 8.5;
            const mAlpha = (1 - phase) * mistLife * 0.22;
            if (mAlpha <= 0.005) continue;
            ctx.globalAlpha = mAlpha;
            const mg = ctx.createRadialGradient(dist, spreadY, 0.5, dist, spreadY, mr);
            mg.addColorStop(0, 'rgba(209, 250, 229, 0.90)');
            mg.addColorStop(0.55, 'rgba(52, 211, 153, 0.45)');
            mg.addColorStop(1, 'rgba(16, 185, 129, 0)');
            ctx.fillStyle = mg;
            ctx.beginPath();
            ctx.arc(dist, spreadY, mr, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.restore();
    }

    // 2. 破舱专属玻璃碎块 & 分级液滴（回到原版混排层级与半透明玻璃渣画风）
    for (let i = 0; i < podParticles.length; i++) {
        const p = podParticles[i];
        const alpha = Math.max(0, Math.min(1, p.maxLife ? (p.life / p.maxLife) : 1));
        ctx.globalAlpha = alpha;
        if (p.isGlassShard) {
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rot || 0);
            const s = p.size || 2.8;
            if (p.shardType === 2) {
                // 不规则四/五边形半透明玻璃碎块
                ctx.fillStyle = p.color || '#e0f2fe';
                ctx.beginPath();
                ctx.moveTo(-s * 0.85, -s * 0.42);
                ctx.lineTo(s * 0.15, -s * 0.72);
                ctx.lineTo(s * 0.92, -s * 0.10);
                ctx.lineTo(s * 0.36, s * 0.68);
                ctx.lineTo(-s * 0.55, s * 0.52);
                ctx.closePath();
                ctx.fill();
                ctx.strokeStyle = 'rgba(255,255,255,0.72)';
                ctx.lineWidth = 0.55;
                ctx.stroke();
            } else if (p.shardType === 0) {
                ctx.fillStyle = p.color || '#e0f2fe';
                ctx.beginPath();
                ctx.moveTo(-s, -s * 0.48);
                ctx.lineTo(s * 1.05, 0.08 * s);
                ctx.lineTo(-s * 0.22, s * 0.72);
                ctx.closePath();
                ctx.fill();
                ctx.strokeStyle = 'rgba(255,255,255,0.78)';
                ctx.lineWidth = 0.48;
                ctx.stroke();
            } else {
                ctx.strokeStyle = p.color || '#cffafe';
                ctx.lineWidth = 1.1;
                ctx.beginPath();
                ctx.moveTo(-s * 1.15, -s * 0.22);
                ctx.lineTo(s * 0.12, s * 0.18);
                ctx.lineTo(s * 1.10, -s * 0.14);
                ctx.stroke();
            }
            ctx.restore();
        } else if (p.isFluidDrop) {
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(Math.atan2(p.vy, p.vx));
            const r = p.size || 2.2;
            ctx.fillStyle = p.color || '#10b981';
            ctx.beginPath();
            if (p.dropTier === 2) {
                ctx.ellipse(0, 0, r * 1.25, r * 0.92, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = 'rgba(167, 243, 208, 0.82)';
                ctx.beginPath();
                ctx.ellipse(-r * 0.25, -r * 0.26, r * 0.42, r * 0.26, -0.35, 0, Math.PI * 2);
                ctx.fill();
            } else if (p.dropTier === 1) {
                ctx.ellipse(0, 0, r * 1.35, r * 0.80, 0, 0, Math.PI * 2);
                ctx.fill();
            } else {
                ctx.arc(0, 0, r, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        } else if (p.isSnortMist) {
            ctx.save();
            const r = (p.size || 2.4) * (1 + (1 - alpha) * 1.4);
            ctx.globalAlpha = alpha * 0.42;
            ctx.fillStyle = p.color || '#a7f3d0';
            ctx.beginPath();
            ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
    }

    // 3. 破裂瞬间原版减弱白青闪光 + 短裂纹线（不带爆炸圆环）
    for (let i = 0; i < podImpactFlashes.length; i++) {
        const fl = podImpactFlashes[i];
        const t = Math.max(0, Math.min(1, fl.age / fl.duration));
        const a = 1 - t;
        ctx.save();
        ctx.translate(fl.x, fl.y);
        ctx.globalAlpha = a * 0.56;
        const rad = 8 + 10 * t;
        const g = ctx.createRadialGradient(0, 0, 1, 0, 0, rad);
        g.addColorStop(0, 'rgba(255, 255, 255, 0.78)');
        g.addColorStop(0.45, 'rgba(207, 250, 254, 0.45)');
        g.addColorStop(1, 'rgba(16, 185, 129, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(236, 253, 245, 0.70)';
        ctx.lineWidth = 0.95 * (1 - t * 0.5);
        for (let r = 0; r < fl.rays.length; r++) {
            const ray = fl.rays[r];
            const rLen = ray.len * (0.45 + 0.65 * t);
            ctx.beginPath();
            ctx.moveTo(Math.cos(ray.ang) * 2.5, Math.sin(ray.ang) * 2.5);
            ctx.lineTo(Math.cos(ray.ang) * rLen, Math.sin(ray.ang) * rLen);
            ctx.stroke();
        }
        ctx.restore();
    }
    ctx.globalAlpha = 1.0;
}

function findWestAutopsyTableBulletHit(b, nextBX, nextBY, hitObs, segX1, segY1) {
    if (!hitObs || hitObs.label !== 'WEST AUTOPSY TABLE' || !hitObs.autopsyTableId) return null;
    if (typeof window === 'undefined') return null;
    const getState = (typeof window.getWestAutopsyTableState === 'function') ? window.getWestAutopsyTableState : null;
    const inSlot = (typeof window.isPointInWestAutopsyCorpseSlot === 'function') ? window.isPointInWestAutopsyCorpseSlot : null;
    if (!getState || !inSlot) return null;

    const st = getState(hitObs.autopsyTableId);
    if (!st || st.freed || st.hp <= 0) return null;

    const cx = (typeof hitObs.cx === 'number') ? hitObs.cx : st.cx;
    const cy = (typeof hitObs.cy === 'number') ? hitObs.cy : st.cy;
    const tableAngle = (typeof hitObs.tableAngle === 'number') ? hitObs.tableAngle : (st.angle || 0);
    const cosA = Math.cos(tableAngle);
    const sinA = Math.sin(tableAngle);

    const startX = (typeof segX1 === 'number') ? segX1 : b.x;
    const startY = (typeof segY1 === 'number') ? segY1 : b.y;
    const entry = getLinePolygonEntryPoint(startX, startY, nextBX, nextBY, hitObs.points);
    const dx0 = entry.x - cx;
    const dy0 = entry.y - cy;
    const lx0 = dx0 * cosA + dy0 * sinA;
    const ly0 = -dx0 * sinA + dy0 * cosA;

    const vMag = Math.hypot(b.vx, b.vy);
    if (vMag < 1e-4) return null;
    const uxWorld = b.vx / vMag;
    const uyWorld = b.vy / vMag;
    const ulx = uxWorld * cosA + uyWorld * sinA;
    const uly = -uxWorld * sinA + uyWorld * cosA;

    // 沿弹道局部射线向前探入最多 24px：覆盖北/南/西不锈钢边缘 (7~8.5px) 进入解剖槽，东侧水槽 (39.5px) 不会误触尸体
    for (let s = 0; s <= 24; s += 2) {
        const lx = lx0 + ulx * s;
        const ly = ly0 + uly * s;
        if (s > 2 && (lx < -71 || lx > 71 || ly < -23 || ly > 23)) break;
        if (inSlot(lx, ly)) {
            const hitWorldX = cx + lx * cosA - ly * sinA;
            const hitWorldY = cy + lx * sinA + ly * cosA;
            return {
                tableId: hitObs.autopsyTableId,
                corpseType: hitObs.corpseType || st.corpseType,
                table: st,
                lx,
                ly,
                hitWorldX,
                hitWorldY,
                cx,
                cy,
                angle: tableAngle
            };
        }
    }
    return null;
}

function spawnWestAutopsyHitParticles(hit, dmgRes) {
    if (!hit || !dmgRes || !dmgRes.hit) return;
    const cosA = Math.cos(hit.angle);
    const sinA = Math.sin(hit.angle);
    const perpX = -sinA;
    const perpY = cosA;
    const bloodColors = ['#450a0a', '#7f1d1d', '#991b1b', '#5c0c0c'];
    const leatherColors = ['#451a03', '#572409', '#291002'];
    const buckleColors = ['#cbd5e1', '#94a3b8', '#e2e8f0'];

    // 普通受击：暗红血滴 + 少量皮革碎屑
    for (let k = 0; k < 6; k++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 0.9 + Math.random() * 2.0;
        pushAutopsyParticle({
            type: 'blood',
            x: hit.hitWorldX + (Math.random() - 0.5) * 4,
            y: hit.hitWorldY + (Math.random() - 0.5) * 4,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            drag: 0.92,
            life: 16 + Math.random() * 10,
            maxLife: 26,
            size: 1.4 + Math.random() * 1.4,
            color: bloodColors[k % bloodColors.length]
        });
    }
    for (let k = 0; k < 2; k++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 1.0 + Math.random() * 1.5;
        pushAutopsyParticle({
            type: 'leather',
            x: hit.hitWorldX,
            y: hit.hitWorldY,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            drag: 0.93,
            life: 18 + Math.random() * 8,
            maxLife: 26,
            len: 3.0 + Math.random() * 2.0,
            thick: 1.4,
            rot: Math.random() * Math.PI * 2,
            rotSpeed: (Math.random() - 0.5) * 0.34,
            color: leatherColors[k % leatherColors.length]
        });
    }

    const spawnStrapSnapBurst = (bx, mult) => {
        const sx = hit.cx + bx * cosA;
        const sy = hit.cy + bx * sinA;
        const outAng1 = Math.atan2(perpY, perpX);
        const outAng2 = Math.atan2(-perpY, -perpX);

        // 崩断皮带碎条向两侧弹射
        for (let k = 0; k < 8; k++) {
            const baseAng = (k % 2 === 0) ? outAng1 : outAng2;
            const ang = baseAng + (Math.random() - 0.5) * 1.05;
            const spd = (2.2 + Math.random() * 2.6) * mult;
            const sideOff = (k % 2 === 0 ? 1 : -1) * (2 + Math.random() * 5);
            pushAutopsyParticle({
                type: 'leather',
                x: sx + perpX * sideOff,
                y: sy + perpY * sideOff,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                drag: 0.92,
                life: 24 + Math.random() * 12,
                maxLife: 36,
                len: 4.4 + Math.random() * 3.4,
                thick: 1.7 + Math.random() * 0.8,
                rot: Math.random() * Math.PI * 2,
                rotSpeed: (Math.random() - 0.5) * 0.44,
                color: leatherColors[k % leatherColors.length]
            });
        }
        // 金属带扣/卡销弹飞粒子
        for (let k = 0; k < 4; k++) {
            const baseAng = (k % 2 === 0) ? outAng1 : outAng2;
            const ang = baseAng + (Math.random() - 0.5) * 1.4;
            const spd = (2.8 + Math.random() * 3.0) * mult;
            pushAutopsyParticle({
                type: 'buckle',
                x: sx + (Math.random() - 0.5) * 3,
                y: sy + (Math.random() - 0.5) * 3,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                drag: 0.935,
                life: 26 + Math.random() * 12,
                maxLife: 38,
                size: 2.0 + Math.random() * 1.2,
                rot: Math.random() * Math.PI * 2,
                rotSpeed: (Math.random() - 0.5) * 0.52,
                color: buckleColors[k % buckleColors.length]
            });
        }
        // 伴随血污飞溅
        for (let k = 0; k < 6; k++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = (1.5 + Math.random() * 2.4) * mult;
            pushAutopsyParticle({
                type: 'blood',
                x: sx + (Math.random() - 0.5) * 6,
                y: sy + (Math.random() - 0.5) * 6,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                drag: 0.91,
                life: 20 + Math.random() * 10,
                maxLife: 30,
                size: 1.6 + Math.random() * 1.6,
                color: bloodColors[k % bloodColors.length]
            });
        }
    };

    if (dmgRes.justBrokeStrap1) {
        spawnStrapSnapBurst(-22, 1.0);
    }
    if (dmgRes.justBrokeStrap2) {
        spawnStrapSnapBurst(-6, 1.15);
        // 挣脱瞬间额外沿躯干甩出少量干凝血块
        for (let k = 0; k < 6; k++) {
            const lx = -30 + k * 7;
            const wx = hit.cx + lx * cosA;
            const wy = hit.cy + lx * sinA;
            const ang = Math.random() * Math.PI * 2;
            const spd = 1.4 + Math.random() * 2.0;
            pushAutopsyParticle({
                type: 'blood',
                x: wx,
                y: wy,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                drag: 0.92,
                life: 20 + Math.random() * 10,
                maxLife: 30,
                size: 1.8 + Math.random() * 1.4,
                color: bloodColors[k % bloodColors.length]
            });
        }
    }
}

function findAutopsyBreakoutLanding(cx, cy, tableAngle, preferredSideSign, bodyRadius = 11) {
    const cosA = Math.cos(tableAngle);
    const sinA = Math.sin(tableAngle);
    const sideOrder = [preferredSideSign, -preferredSideSign];
    const lyOffsets = [54, 62, 70, 48];
    const lxOffsets = [-4, 0, -10, 8, -18, 18];

    for (let s = 0; s < sideOrder.length; s++) {
        const sideSign = sideOrder[s];
        for (let i = 0; i < lyOffsets.length; i++) {
            for (let j = 0; j < lxOffsets.length; j++) {
                const lx = lxOffsets[j];
                const ly = sideSign * lyOffsets[i];
                const wx = cx + lx * cosA - ly * sinA;
                const wy = cy + lx * sinA + ly * cosA;
                if (typeof checkEnemyWallCollision !== 'function' || !checkEnemyWallCollision(wx, wy, bodyRadius)) {
                    return { x: wx, y: wy, sideSign };
                }
            }
        }
    }
    const fallbackLy = preferredSideSign * 54;
    return {
        x: cx - 4 * cosA - fallbackLy * sinA,
        y: cy - 4 * sinA + fallbackLy * cosA,
        sideSign: preferredSideSign
    };
}

function spawnWestAutopsyBreakoutZombie(hit, dmgRes) {
    if (!hit || !hit.table || !dmgRes || !dmgRes.justFreed) return null;
    if (hit.table.creatureSpawned) return null;
    hit.table.creatureSpawned = true;

    const isCerb = (hit.corpseType === 'cerberus');
    const preferredSideSign = isCerb ? 1 : -1;
    const podScale = 0.88;
    const bodyRadius = Math.max(10, Math.round(16 * podScale));
    const landPt = findAutopsyBreakoutLanding(hit.cx, hit.cy, hit.angle, preferredSideSign, bodyRadius);
    const sideSign = landPt.sideSign;

    const cosA = Math.cos(hit.angle);
    const sinA = Math.sin(hit.angle);
    const outX = -sinA * sideSign;
    const outY = cosA * sideSign;
    const frontAngle = Math.atan2(outY, outX);
    const startAngle = hit.angle + Math.PI; // 平躺尸体头部朝局部 -x

    const startX = hit.cx + (-12) * cosA;
    const startY = hit.cy + (-12) * sinA;
    const edgeX = hit.cx + (-8) * cosA - (sideSign * 24) * sinA;
    const edgeY = hit.cy + (-8) * sinA + (sideSign * 24) * cosA;

    // 僵尸变体数值：无护盾，血量约活体 1.3 倍（三头犬 520 / 恶魔 230），移速 0.75 倍，近战伤害同活体
    const hp = isCerb ? 520 : 230;
    const creature = {
        id: podCreatureNextId++,
        x: startX,
        y: startY,
        angle: startAngle,
        hp,
        maxHp: hp,
        podScale,
        speedMult: 0.75,
        isZombie: true,
        isDemon: true,
        isCerberus: isCerb,
        isObserver: false,
        isJammer: false,
        isSuited: false,
        isSpecial: false,
        isWhite: false,
        hasGasMask: false,
        maskStyle: '',
        homeRoom: 'west',
        currentRoom: 'west',
        isCorridorPatroller: false,
        assignedCorridorId: null,
        corridorRun: null,
        corridorRoomPatrolLeft: 0,
        shield: 0,
        maxShield: 0,
        jammerBlindActive: false,
        jammerZoneX: landPt.x,
        jammerZoneY: landPt.y,
        jammerBlindRadius: 130,
        jammerBlindDuration: 0,
        jammerBlindCooldown: 0,
        jammerEvadeAngle: 0,
        jammerEvadeTimer: 0,
        jammerEvadeBurst: 0,
        alert: !LAB_CREATURE_PASSIVE_PATROL_MODE,
        alertCooldown: LAB_CREATURE_PASSIVE_PATROL_MODE ? 0 : 400,
        pendingDamage: 0,
        pendingDamageInAltar: false,
        targetWaypoint: (typeof randomL8RoomWaypoint === 'function') ? randomL8RoomWaypoint('west') : 0,
        stuckFrames: 0,
        spawnGraceTimer: 0,
        confusedTimer: 0,
        confusedAngle: 0,
        patrolSpeed: isCerb ? 1.35 : 0.98,
        walkCycle: 0,
        hitTimer: 0,
        flashTimer: 0,
        scanAngle: Math.random() * 6,
        shootCooldown: isCerb ? 999999 : 0,
        grenadeCooldown: 0,
        meleeCooldown: 0,
        deathAlpha: 1.0,
        autopsyBreakout: {
            tableId: hit.tableId,
            cx: hit.cx,
            cy: hit.cy,
            tableAngle: hit.angle,
            startX,
            startY,
            edgeX,
            edgeY,
            landX: landPt.x,
            landY: landPt.y,
            startAngle,
            frontAngle,
            outX,
            outY,
            age: 0,
            riseAt: 0.20,
            landAt: 0.55,
            totalDur: 0.70,
            scalePulse: 0.92
        }
    };
    if (isCerb) {
        creature.isPouncing = false;
        creature.pounceTimer = 0;
        creature.pounceCooldown = 0;
        creature.tailCooldown = 0;
        creature.tailLashAnim = 0;
    }

    if (typeof enemies !== 'undefined' && Array.isArray(enemies)) {
        enemies.push(creature);
    }
    return creature;
}

function updateAutopsyBreakoutEnemy(e, ff, dtSec) {
    const b = e && e.autopsyBreakout;
    if (!b) return;
    b.age += dtSec;

    const perpX = -b.outY;
    const perpY = b.outX;

    const riseStartScale = 0.92;
    const riseEndScale = 0.97;

    if (b.age < b.riseAt) {
        // 0 ~ 0.20s：尸体从平躺坐起并翻身挪向台边，体型从台上比例平滑舒展
        const t = Math.max(0, Math.min(1, b.age / b.riseAt));
        const smooth = t * t * (3 - 2 * t);
        const shudder = Math.sin(b.age * 46) * 0.08 * (1 - t * 0.4);
        e.x = b.startX + (b.edgeX - b.startX) * smooth;
        e.y = b.startY + (b.edgeY - b.startY) * smooth;
        const angDiff = Math.atan2(Math.sin(b.frontAngle - b.startAngle), Math.cos(b.frontAngle - b.startAngle));
        e.angle = b.startAngle + angDiff * smooth + shudder;
        e.walkCycle += 0.14 * ff;
        b.scalePulse = riseStartScale + (riseEndScale - riseStartScale) * smooth;
    } else if (b.age < b.landAt) {
        // 0.20 ~ 0.55s（0.35s）：僵硬爬下解剖台到达台侧安全落点并舒展至完整 1.0x
        const t = Math.max(0, Math.min(1, (b.age - b.riseAt) / (b.landAt - b.riseAt)));
        const ease = 1 - Math.pow(1 - t, 2.2);
        const wobble = Math.sin(t * Math.PI * 2.5) * 3.2 * (1 - t);
        e.x = b.edgeX + (b.landX - b.edgeX) * ease + perpX * wobble;
        e.y = b.edgeY + (b.landY - b.edgeY) * ease + perpY * wobble;
        e.angle = b.frontAngle + Math.sin(t * Math.PI * 3.0) * 0.16 * (1 - t * 0.4);
        e.walkCycle += (0.26 * (1 - 0.4 * t)) * ff;
        b.scalePulse = riseEndScale + (1.0 - riseEndScale) * ease;
    } else if (b.age < b.totalDur) {
        // 0.55 ~ 0.70s（0.15s）：落地僵尸式摇晃站稳并转向玩家（临时巡逻模式下保持落地朝向）
        const t = Math.max(0, Math.min(1, (b.age - b.landAt) / (b.totalDur - b.landAt)));
        const sway = Math.sin(t * Math.PI * 2.2) * 2.0 * (1 - t);
        e.x = b.landX + perpX * sway;
        e.y = b.landY + perpY * sway;
        if (!isLabCreaturePassivePatrol(e) && typeof player !== 'undefined' && player) {
            const toPlayerAngle = Math.atan2(player.y - e.y, player.x - e.x);
            e.angle = turnAngleTowards(e.angle, toPlayerAngle, 0.22 * ff);
        }
        b.scalePulse = 1.0 + 0.04 * Math.sin(t * Math.PI);
    } else {
        // 0.70s 结束：进入正常 AI 追击玩家（临时巡逻模式下改走地图巡逻）
        e.x = b.landX;
        e.y = b.landY;
        e.autopsyBreakout = null;
        if (isLabCreaturePassivePatrol(e)) {
            e.alert = false;
            e.alertCooldown = 0;
            e.waypointPauseTimer = 0;
            if (typeof selectNextWaypoint === 'function') selectNextWaypoint(e);
        } else {
            e.alert = true;
            e.alertCooldown = 400;
        }
        e.spawnGraceTimer = 0;
        if (!e.isCerberus) e.shootCooldown = 16;
    }
}

function updateAutopsyEffects(ff, dtSec) {
    for (let i = autopsyParticles.length - 1; i >= 0; i--) {
        const p = autopsyParticles[i];
        p.x += p.vx * ff;
        p.y += p.vy * ff;
        const drag = Math.pow(p.drag || 0.92, ff);
        p.vx *= drag;
        p.vy *= drag;
        if (p.rotSpeed) p.rot = (p.rot || 0) + p.rotSpeed * ff;
        p.life -= ff;
        if (p.life <= 0) {
            autopsyParticles.splice(i, 1);
        }
    }
}

function drawAutopsyEffects() {
    if (autopsyParticles.length === 0) return;
    for (let i = 0; i < autopsyParticles.length; i++) {
        const p = autopsyParticles[i];
        const alpha = Math.max(0, Math.min(1, p.maxLife ? (p.life / p.maxLife) : 1));
        ctx.globalAlpha = alpha;
        if (p.type === 'leather') {
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rot || 0);
            const len = p.len || 5;
            const th = p.thick || 1.8;
            ctx.fillStyle = p.color || '#451a03';
            ctx.fillRect(-len * 0.5, -th * 0.5, len, th);
            ctx.strokeStyle = '#1c0a00';
            ctx.lineWidth = 0.5;
            ctx.strokeRect(-len * 0.5, -th * 0.5, len, th);
            ctx.restore();
        } else if (p.type === 'buckle') {
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rot || 0);
            const s = p.size || 2.4;
            ctx.fillStyle = p.color || '#cbd5e1';
            ctx.strokeStyle = '#1e293b';
            ctx.lineWidth = 0.6;
            ctx.fillRect(-s * 0.7, -s * 0.5, s * 1.4, s);
            ctx.strokeRect(-s * 0.7, -s * 0.5, s * 1.4, s);
            ctx.restore();
        } else {
            ctx.fillStyle = p.color || '#7f1d1d';
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size || 1.8, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    ctx.globalAlpha = 1.0;
}

function buildIrregularPuddlePath(ctx, rx, ry, seed, lobes, waveAmp) {
    const pts = 28;
    ctx.beginPath();
    for (let k = 0; k < pts; k++) {
        const a = (k / pts) * Math.PI * 2;
        const wave = 1
            + waveAmp * Math.sin(a * lobes + seed)
            + (waveAmp * 0.65) * Math.cos(a * (lobes + 2) - seed * 1.4)
            + (waveAmp * 0.42) * Math.sin(a * (lobes + 4) + seed * 2.1);
        const px = Math.cos(a) * rx * wave;
        const py = Math.sin(a) * ry * wave;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
    }
    ctx.closePath();
}

function spawnPodPuddle(cx, cy, unitAngle, bayIdx, bx) {
    const cosA = Math.cos(unitAngle);
    const sinA = Math.sin(unitAngle);
    // 破舱正前方地面（局部 y = +80，容纳加大 3-4 倍的面积并贴合基座前沿）
    const localY = 80;
    const wx = cx + bx * cosA - localY * sinA;
    const wy = cy + bx * sinA + localY * cosA;
    for (let i = podPuddles.length - 1; i >= 0; i--) {
        if (podPuddles[i].bayIdx === bayIdx) {
            podPuddles.splice(i, 1);
        }
    }
    if (podPuddles.length >= 2) {
        podPuddles.shift();
    }
    const seed = bayIdx * 2.17 + (bayIdx === 5 ? 0.65 : 0.15);
    const rx = bayIdx === 5 ? 50 : 46;     // 长轴 92–100px（>= 单舱宽 42px 的 2.2 倍）
    const ry = bayIdx === 5 ? 26.5 : 24;   // 短轴 48–53px（面积约旧版 3.9 倍）
    const rivulets = [
        {
            ang: (bayIdx === 5 ? 0.48 : 0.85),
            len: rx * 0.72,
            curve: (bayIdx === 5 ? -10 : 9),
            w0: 4.8
        },
        {
            ang: (bayIdx === 5 ? 2.38 : 2.02),
            len: rx * 0.64,
            curve: (bayIdx === 5 ? 8 : -9),
            w0: 4.2
        }
    ];
    podPuddles.push({
        bayIdx,
        x: wx,
        y: wy,
        angle: unitAngle,
        rx,
        ry,
        seed,
        lobes: bayIdx === 5 ? 5 : 4,
        rivulets,
        age: 0,
        spreadTime: 0.95,
        dryTime: 24.0
    });
}

function drawPodPuddles() {
    if (!podPuddles || podPuddles.length === 0) return;
    for (let i = 0; i < podPuddles.length; i++) {
        const pd = podPuddles[i];
        let outerScale = 1.0;
        let coreScale = 1.0;
        let outerAlpha = 0.58;
        let coreAlpha = 0.74;
        let tendrilFactor = 1.0;

        if (pd.age < pd.spreadTime) {
            // 约 1 秒内随喷涌落地快速扩散到最大
            const t = Math.max(0, Math.min(1, pd.age / pd.spreadTime));
            const ease = 1 - Math.pow(1 - t, 2.4);
            outerScale = 0.34 + 0.66 * ease;
            coreScale = 0.42 + 0.58 * ease;
            outerAlpha = 0.38 + 0.22 * ease;
            coreAlpha = 0.48 + 0.26 * ease;
            tendrilFactor = Math.max(0, (t - 0.18) / 0.82);
        } else {
            // 约 25 秒干涸：细流与外缘先收缩退水，中心浓液最后干透
            const dryT = Math.max(0, Math.min(1, (pd.age - pd.spreadTime) / pd.dryTime));
            tendrilFactor = Math.max(0, 1 - dryT * 2.15);
            outerScale = Math.max(0.05, 1.0 - 0.86 * Math.pow(dryT, 0.85));
            coreScale = Math.max(0.05, 1.0 - 0.74 * Math.pow(dryT, 1.48));
            outerAlpha = 0.60 * Math.pow(1 - dryT, 1.65);
            coreAlpha = 0.74 * (dryT < 0.35 ? 1.0 : Math.pow(Math.max(0, 1 - (dryT - 0.35) / 0.65), 1.25));
        }

        if (coreAlpha <= 0.004 || coreScale <= 0.05) continue;

        ctx.save();
        ctx.translate(pd.x, pd.y);
        ctx.rotate(pd.angle);

        const rx = pd.rx;
        const ry = pd.ry;

        // 1. 向外流淌的 2 条细流分支（退水期优先从末端回缩消失）
        if (tendrilFactor > 0.03 && outerAlpha > 0.01 && Array.isArray(pd.rivulets)) {
            for (let r = 0; r < pd.rivulets.length; r++) {
                const rv = pd.rivulets[r];
                const startR = 0.68;
                const sx = Math.cos(rv.ang) * rx * startR * outerScale;
                const sy = Math.sin(rv.ang) * ry * startR * outerScale;
                const ex = Math.cos(rv.ang) * (rx * startR * outerScale + rv.len * tendrilFactor);
                const ey = Math.sin(rv.ang) * (ry * startR * outerScale + rv.len * 0.56 * tendrilFactor);
                const mx = (sx + ex) * 0.5 + Math.cos(rv.ang + Math.PI * 0.5) * rv.curve * tendrilFactor;
                const my = (sy + ey) * 0.5 + Math.sin(rv.ang + Math.PI * 0.5) * rv.curve * tendrilFactor;

                ctx.strokeStyle = `rgba(16, 185, 129, ${(outerAlpha * 0.85).toFixed(3)})`;
                ctx.lineWidth = Math.max(1.2, rv.w0 * tendrilFactor);
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(sx, sy);
                ctx.quadraticCurveTo(mx, my, ex, ey);
                ctx.stroke();

                ctx.fillStyle = `rgba(52, 211, 153, ${(outerAlpha * 0.72).toFixed(3)})`;
                ctx.beginPath();
                ctx.arc(ex, ey, Math.max(1.4, rv.w0 * 0.58 * tendrilFactor), 0, Math.PI * 2);
                ctx.fill();
            }
        }

        // 2. 外缘不规则多瓣波浪主液滩（先收缩变淡）
        if (outerAlpha > 0.008 && outerScale > 0.08) {
            ctx.save();
            ctx.scale(outerScale, outerScale);
            ctx.fillStyle = `rgba(16, 185, 129, ${(outerAlpha * 0.78).toFixed(3)})`;
            buildIrregularPuddlePath(ctx, rx, ry, pd.seed, pd.lobes, 0.16);
            ctx.fill();
            ctx.restore();
        }

        // 3. 中心浓液层（收缩最慢、最后干涸）
        ctx.save();
        ctx.scale(coreScale, coreScale);
        ctx.fillStyle = `rgba(5, 150, 105, ${(coreAlpha * 0.72).toFixed(3)})`;
        buildIrregularPuddlePath(ctx, rx * 0.66, ry * 0.62, pd.seed + 0.9, pd.lobes, 0.12);
        ctx.fill();

        // 中心浅绿高光液膜
        ctx.strokeStyle = `rgba(167, 243, 208, ${(coreAlpha * 0.44).toFixed(3)})`;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.ellipse(-rx * 0.12, -ry * 0.14, rx * 0.36, ry * 0.24, 0.08, Math.PI * 1.05, Math.PI * 1.78);
        ctx.stroke();
        ctx.restore();

        ctx.restore();
    }
}

// Level 3 specific structures and fog variables
let lasers = [];
let laserAlarmCooldown = 0;

let bankRevealGrid = [];
let bankGridRows = 0;
let bankGridCols = 0;
let totalBankCells = 0;
let scannableBankCellsCount = 0;
let revealedBankCellsCount = 0;
let allBankCellsRevealed = true;
let level3TargetSecured = false;

function initBankRevealGrid() {
    bankRevealGrid = [];
    const cellSize = 60;
    bankGridCols = Math.ceil(width / cellSize);
    bankGridRows = Math.ceil(height / cellSize);
    scannableBankCellsCount = 0;
    revealedBankCellsCount = 0;
    allBankCellsRevealed = true;
    
    for (let r = 0; r < bankGridRows; r++) {
        bankRevealGrid[r] = [];
        for (let c = 0; c < bankGridCols; c++) {
            const cx = c * cellSize + cellSize / 2;
            const cy = r * cellSize + cellSize / 2;
            // Check if cell center is inside a solid wall
            const inSolid = checkObstacleCollision(cx, cy, 10);
            if (inSolid) {
                bankRevealGrid[r][c] = true;
            } else {
                bankRevealGrid[r][c] = false;
                scannableBankCellsCount++;
            }
        }
    }
}

function circleIntersectsSegment(cx, cy, r, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) {
        return Math.hypot(cx - x1, cy - y1) <= r;
    }
    let t = ((cx - x1) * dx + (cy - y1) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    const projX = x1 + t * dx;
    const projY = y1 + t * dy;
    const distSq = (cx - projX) * (cx - projX) + (cy - projY) * (cy - projY);
    return distSq <= r * r;
}

function isCellRevealed(x, y) {
    return true;
}

function isObjectRevealed(x, y, w = 1, h = 1) {
    return true;
}

function drawLasers() {
    if (typeof levelManager === 'undefined' || !levelManager.getCurrentLevel || !levelManager.getCurrentLevel() || levelManager.getCurrentLevel().id !== 'level3_bank') return;
    lasers.forEach(laser => {
        if (!laser.active) return;
        
        // Only draw if laser is revealed
        if (!allBankCellsRevealed) {
            const midX = (laser.x1 + laser.x2) / 2;
            const midY = (laser.y1 + laser.y2) / 2;
            if (!isCellRevealed(midX, midY) && !isCellRevealed(laser.x1, laser.y1) && !isCellRevealed(laser.x2, laser.y2)) {
                return;
            }
        }

        ctx.save();
        ctx.strokeStyle = '#FF3344';
        ctx.lineWidth = 3.0;
        ctx.shadowColor = '#FF3344';
        ctx.shadowBlur = 12;
        
        ctx.beginPath();
        ctx.moveTo(laser.x1, laser.y1);
        ctx.lineTo(laser.x2, laser.y2);
        ctx.stroke();
        
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#64748B';
        ctx.beginPath();
        ctx.arc(laser.x1, laser.y1, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(laser.x2, laser.y2, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    });
}

var obstacles = [];
var securityGates = [];
var zones = [];
var props = [];
var waypoints = [];
var cameras = [];
var enemies = [];

let cachedVisionSegments = null;
let cachedVisionFrame = -1;
let currentFrameCount = 0;
// 2026-11-29 第三轮优化：视线段跨帧校验和缓存（障碍物/道具静态时不再每帧重建约 400 个线段对象）
let cachedVisionChecksum = null;
function _visionMix(h, n) { return (((h * 31) | 0) + (n | 0)) | 0; }
function _visionMixStr(h, s) {
    if (!s) return (h * 31) | 0;
    for (let i = 0; i < s.length; i++) h = (((h * 31) | 0) + s.charCodeAt(i)) | 0;
    return h;
}
function _visionMixGeom(h, o) {
    if (o.points && Array.isArray(o.points)) {
        h = _visionMix(h, o.points.length);
        for (let k = 0; k < o.points.length; k++) {
            const p = o.points[k];
            if (!p) continue;
            h = _visionMix(h, Math.round(p.x * 10));
            h = _visionMix(h, Math.round(p.y * 10));
        }
    } else if (o.circle) {
        h = _visionMix(h, Math.round(o.circle.cx * 10));
        h = _visionMix(h, Math.round(o.circle.cy * 10));
        h = _visionMix(h, Math.round(o.circle.radius * 10));
    } else if (o.arc) {
        h = _visionMix(h, Math.round(o.arc.cx * 10));
        h = _visionMix(h, Math.round(o.arc.cy * 10));
        h = _visionMix(h, Math.round(o.arc.radius * 10));
        h = _visionMix(h, Math.round((o.arc.thickness || 14) * 10));
        h = _visionMix(h, Math.round((o.arc.startAngle || 0) * 100));
        h = _visionMix(h, Math.round((o.arc.endAngle || 0) * 100));
    } else if (o.x !== undefined && o.w !== undefined && o.h !== undefined) {
        h = _visionMix(h, Math.round(o.x * 10));
        h = _visionMix(h, Math.round(o.y * 10));
        h = _visionMix(h, Math.round(o.w * 10));
        h = _visionMix(h, Math.round(o.h * 10));
    }
    return h;
}
// 校验和覆盖全部影响线段生成的输入：关卡、障碍物类型+几何、道具类型/label/noCollision/开合度+几何（含 cx/cy，圆形控制台缓存由其派生）
function computeVisionChecksum() {
    let h = 7;
    h = _visionMixStr(h, (typeof getCurrentLevelId === 'function') ? getCurrentLevelId() : '');
    if (typeof obstacles !== 'undefined' && Array.isArray(obstacles)) {
        h = _visionMix(h, obstacles.length);
        for (let i = 0; i < obstacles.length; i++) {
            const obs = obstacles[i];
            if (!obs) continue;
            h = _visionMixStr(h, obs.type);
            h = _visionMixGeom(h, obs);
        }
    }
    if (typeof props !== 'undefined' && Array.isArray(props)) {
        h = _visionMix(h, props.length);
        for (let i = 0; i < props.length; i++) {
            const p = props[i];
            if (!p) continue;
            h = _visionMixStr(h, p.type);
            if (p.label) h = _visionMixStr(h, p.label);
            h = _visionMix(h, p.noCollision ? 1 : 0);
            if (p.openProgress !== undefined) h = _visionMix(h, Math.round(p.openProgress * 20));
            if (typeof p.cx === 'number') h = _visionMix(h, Math.round(p.cx * 10));
            if (typeof p.cy === 'number') h = _visionMix(h, Math.round(p.cy * 10));
            h = _visionMixGeom(h, p);
        }
    }
    return h;
}

// 2026-11-29 第三轮优化：视锥计算复用对象（每帧约 500–2000 个临时对象 → 0；
// 调用链无重入：drawTacticalFOV/getVisionConePolygon/isLineBlockedByVision 互不嵌套调用）
const _fovRay = { x: 0, y: 0, dx: 0, dy: 0 };
const _fovHit = { x: 0, y: 0, param: 0 };
const _fovSegScratch = [];

function setMapData(obs, sec, prp, zns, way, cam, lsr) {
    obstacles = obs || [];
    securityGates = sec || [];
    props = prp || [];
    zones = zns || [];
    waypoints = way || [];
    cameras = cam || [];
    lasers = lsr || [];
    cachedVisionSegments = null;
    cachedVisionFrame = -1;
    cachedVisionChecksum = null;
    if (typeof navWaypointAdjacency !== 'undefined') navWaypointAdjacency = null;
    navGrid = null;
    window.obstacles = obstacles;
    window.securityGates = securityGates;
    window.props = props;
    window.zones = zones;
    window.waypoints = waypoints;
    window.cameras = cameras;
    window.lasers = lasers;
}
window.setMapData = setMapData;

window.obstacles = obstacles;
window.securityGates = securityGates;
window.zones = zones;
window.props = props;
window.waypoints = waypoints;
window.cameras = cameras;
window.enemies = enemies;
window.lasers = lasers;
window.player = player;
window.particles = particles;

function initMapLayout() {
    level3TargetSecured = false;
    levelManager.loadCurrentLevel();
    const currentLevelId = (typeof levelManager !== 'undefined' && levelManager.getCurrentLevel) ? levelManager.getCurrentLevel().id : '';
    if (window.__lastMapLayoutLevelId !== currentLevelId) {
        window.__lastMapLayoutLevelId = currentLevelId;
        podPuddles.length = 0;
        podParticles.length = 0;
        podLiquidJets.length = 0;
        podImpactFlashes.length = 0;
        podRimShedders.length = 0;
        pendingPodBreakoutImpacts.length = 0;
        if (typeof window.resetWestPentaPods === 'function') {
            window.resetWestPentaPods();
        }
        autopsyParticles.length = 0;
        if (typeof window.resetWestAutopsyTables === 'function') {
            window.resetWestAutopsyTables();
        }
    }
    if (currentLevelId === 'level0_test') {
        unlockedWeapons = [WEAPONS.TRIPLE_SHOTGUN.id, WEAPONS.RUNE_SCYTHE.id, WEAPONS.LAVA_CIRCLE.id, WEAPONS.SOUL_SIPHON.id];
        currentWeapon = WEAPONS.TRIPLE_SHOTGUN;
    } else if (currentLevelId === 'level7_lab' || currentLevelId === 'level7_test') {
        // L7/L8 设计：所有武器开局即解锁（本关不掉落武器，弹药靠击杀掉落补充）
        unlockedWeapons = [WEAPONS.RIFLE.id, WEAPONS.PISTOL.id, WEAPONS.SMG.id, WEAPONS.SNIPER.id, WEAPONS.GRENADE.id];
        if (currentLevelId !== 'level7_test' && currentWeapon && currentWeapon.isL8HellWeapon) {
            currentWeapon = WEAPONS.RIFLE;
        }
    } else {
        // 测试版V2：L1–L6 恢复默认只解锁步枪（撤销 V26 全解锁；其余武器靠关卡掉落解锁）
        unlockedWeapons = [WEAPONS.RIFLE.id];
        if (!currentWeapon || currentWeapon.isL8HellWeapon || (currentWeapon.id === WEAPONS.MACHINE_GUN.id || currentWeapon.id === WEAPONS.UAV.id || currentWeapon.id === WEAPONS.TRIPLE_SHOTGUN.id || currentWeapon.id === WEAPONS.RUNE_SCYTHE.id || currentWeapon.id === WEAPONS.LAVA_CIRCLE.id || currentWeapon.id === WEAPONS.SOUL_SIPHON.id)) {
            currentWeapon = WEAPONS.RIFLE;
        }
    }
    window.currentWeapon = currentWeapon;
    if (typeof window.onWeaponChange === 'function' && currentWeapon) {
        window.onWeaponChange(currentWeapon.id);
    }
    __l78ResetAmmo();
    level0StreakCount = 0;
    level0MgAmmo = 0;
    level0MgFirstUseDone = false;
    level0UavAmmo = 0;
    level0UavFirstUseDone = false;
    level0InfiniteBlindTimer = 0;
    level0InfiniteBlindPaused = false;
    level0InfiniteBlindActiveLast = false;
    if (currentLevelId === 'level3_bank') {
        const cashRack = props.find(p => p.type === 'cash_rack' || (p.label && p.label.includes('CASH')));
        let itemX = width - 180;
        let itemY = height / 2;
        if (cashRack) {
            const x_vault_left = cashRack.x - 60;
            itemX = x_vault_left + 110;
            itemY = cashRack.y - 70;
        }
        dropItems.push({
            x: itemX,
            y: itemY,
            type: 'classified_drive',
            timer: Infinity
        });
    }
    clampEntitiesOnResize();
    if (typeof snapCameraToPlayer === 'function') {
        snapCameraToPlayer();
    }
    if (typeof buildNavGrid === 'function') {
        buildNavGrid();
    }
}

function resizeCanvas() {
    if (!ensureCanvas()) return;
    width = window.innerWidth; height = window.innerHeight;
    canvas.width = width; canvas.height = height;
    initMapLayout();
    clampEntitiesOnResize();
}
window.addEventListener('resize', resizeCanvas);

function getRayIntersection(ray, segment, out) {
    const r_px = ray.x, r_py = ray.y, r_dx = ray.dx, r_dy = ray.dy;
    const s_px = segment.x1, s_py = segment.y1, s_dx = segment.x2 - segment.x1, s_dy = segment.y2 - segment.y1;

    const denom = s_dx * r_dy - s_dy * r_dx;
    if (denom > -1e-6 && denom < 1e-6) return null;

    const T2 = (r_dx * (s_py - r_py) + r_dy * (r_px - s_px)) / denom;
    if (T2 < 0 || T2 > 1) return null;

    let T1;
    if (Math.abs(r_dx) > 1e-6) {
        T1 = (s_px + s_dx * T2 - r_px) / r_dx;
    } else if (Math.abs(r_dy) > 1e-6) {
        T1 = (s_py + s_dy * T2 - r_py) / r_dy;
    } else {
        return null;
    }

    if (T1 < 0) return null;
    // 2026-11-29：可选 out 复用对象，调用方传 _fovHit 时不分配新对象；不传时行为与原来一致
    if (out) {
        out.x = r_px + r_dx * T1;
        out.y = r_py + r_dy * T1;
        out.param = T1;
        return out;
    }
    return { x: r_px + r_dx * T1, y: r_py + r_dy * T1, param: T1 };
}

function getVisionBlockingSegments() {
    if (cachedVisionSegments && cachedVisionFrame === currentFrameCount) {
        return cachedVisionSegments;
    }
    // 2026-11-29 第三轮优化：跨帧校验和——输入未变时直接复用上帧线段，不重建；
    // 校验只在帧号变化后算一次（本函数每帧被调多次，帧内仍走上面的快路径）
    const checksum = computeVisionChecksum();
    if (cachedVisionSegments && cachedVisionChecksum !== null && cachedVisionChecksum === checksum) {
        cachedVisionFrame = currentFrameCount;
        return cachedVisionSegments;
    }
    const segments = [];
    obstacles.forEach(obs => {
        if (obs.type === 'solid' || obs.type === 'low_wall' || obs.type === 'rock' || obs.type === 'poly_wall' || obs.type === 'stalagmite' || obs.type === 'obsidian' || obs.type === 'volcano' || obs.type === 'altar' || obs.type === 'monolith') {
            if (obs.points && Array.isArray(obs.points)) {
                const pts = obs.points;
                for (let i = 0; i < pts.length; i++) {
                    const p1 = pts[i];
                    const p2 = pts[(i + 1) % pts.length];
                    const minX = Math.min(p1.x, p2.x), maxX = Math.max(p1.x, p2.x);
                    const minY = Math.min(p1.y, p2.y), maxY = Math.max(p1.y, p2.y);
                    segments.push({ x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, minX, maxX, minY, maxY });
                }
            } else if (obs.circle) {
                // 2026-11-02：正圆阴影用 48 边形逼近（视觉无棱角）
                if (!obs._circleCache) {
                    const pts = [];
                    for (let i = 0; i < 48; i++) {
                        const a = (i * Math.PI * 2) / 48;
                        pts.push({ x: obs.circle.cx + Math.cos(a) * obs.circle.radius, y: obs.circle.cy + Math.sin(a) * obs.circle.radius });
                    }
                    obs._circleCache = pts;
                }
                const pts = obs._circleCache;
                for (let i = 0; i < pts.length; i++) {
                    const p1 = pts[i];
                    const p2 = pts[(i + 1) % pts.length];
                    const minX = Math.min(p1.x, p2.x), maxX = Math.max(p1.x, p2.x);
                    const minY = Math.min(p1.y, p2.y), maxY = Math.max(p1.y, p2.y);
                    segments.push({ x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, minX, maxX, minY, maxY });
                }
            } else if (obs.arc) {
                if (!obs._polyCache) obs._polyCache = arcToPolygon(obs.arc);
                const pts = obs._polyCache;
                for (let i = 0; i < pts.length; i++) {
                    const p1 = pts[i];
                    const p2 = pts[(i + 1) % pts.length];
                    const minX = Math.min(p1.x, p2.x), maxX = Math.max(p1.x, p2.x);
                    const minY = Math.min(p1.y, p2.y), maxY = Math.max(p1.y, p2.y);
                    segments.push({ x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, minX, maxX, minY, maxY });
                }
            } else if (obs.x !== undefined && obs.w !== undefined && obs.h !== undefined) {
                const x1 = obs.x, y1 = obs.y, x2 = obs.x + obs.w, y2 = obs.y + obs.h;
                const minX = Math.min(x1, x2), maxX = Math.max(x1, x2);
                const minY = Math.min(y1, y2), maxY = Math.max(y1, y2);
                segments.push(
                    { x1: x1, y1: y1, x2: x2, y2: y1, minX: minX, maxX: maxX, minY: y1, maxY: y1 },
                    { x1: x2, y1: y1, x2: x2, y2: y2, minX: x2, maxX: x2, minY: minY, maxY: maxY },
                    { x1: x2, y1: y2, x2: x1, y2: y2, minX: minX, maxX: maxX, minY: y2, maxY: y2 },
                    { x1: x1, y1: y2, x2: x1, y2: y1, minX: x1, maxX: x1, minY: minY, maxY: maxY }
                );
            }
        }
    });
    // 实验 v8：L7/L8 新道具遮挡视野（圆形控制台/三联控制台/服务器集群/扇形控制台等都是 props，之前不挡视野）
    if ((typeof getCurrentLevelId === 'function') && (getCurrentLevelId() === 'level7_lab' || getCurrentLevelId() === 'level7_test')) {
        if (typeof props !== 'undefined' && Array.isArray(props)) {
            props.forEach(p => {
                if (p.noCollision) return;
                if (p.type === 'heavy_auto_door') return; // 已由重型门分支处理
                if (p.type === 'auto_glass_door' || p.type === 'glass_sliding_door') return; // 玻璃自动门透视不遮挡视野
                // 2026-11-10 重组 V6：圆形控制台用 48 边形逼近（与中央圆桌的 obs.circle 一致，视觉无棱角）——
                // 之前直接用 16 边形碰撞点，视锥扫过圆形控制台后边缘明显是多边形，与渲染的标准圆对不上
                if (p.type === 'circular_pod_workstation' && typeof p.cx === 'number' && typeof p.cy === 'number' && p.points && Array.isArray(p.points) && p.points.length >= 3) {
                    if (!p._visionCircleCache) {
                        const pr = Math.hypot(p.points[0].x - p.cx, p.points[0].y - p.cy);
                        const pts48 = [];
                        for (let k = 0; k < 48; k++) {
                            const a = (k * Math.PI * 2) / 48;
                            pts48.push({ x: p.cx + Math.cos(a) * pr, y: p.cy + Math.sin(a) * pr });
                        }
                        p._visionCircleCache = pts48;
                    }
                    const cpts = p._visionCircleCache;
                    for (let i = 0; i < cpts.length; i++) {
                        const p1 = cpts[i];
                        const p2 = cpts[(i + 1) % cpts.length];
                        segments.push({ x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, minX: Math.min(p1.x, p2.x), maxX: Math.max(p1.x, p2.x), minY: Math.min(p1.y, p2.y), maxY: Math.max(p1.y, p2.y) });
                    }
                } else if (p.points && Array.isArray(p.points) && p.points.length >= 3) {
                    const pts = p.points;
                    for (let i = 0; i < pts.length; i++) {
                        const p1 = pts[i];
                        const p2 = pts[(i + 1) % pts.length];
                        segments.push({ x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, minX: Math.min(p1.x, p2.x), maxX: Math.max(p1.x, p2.x), minY: Math.min(p1.y, p2.y), maxY: Math.max(p1.y, p2.y) });
                    }
                } else if (p.x !== undefined && p.w !== undefined && p.h !== undefined) {
                    const x1 = p.x, y1 = p.y, x2 = p.x + p.w, y2 = p.y + p.h;
                    segments.push(
                        { x1: x1, y1: y1, x2: x2, y2: y1, minX: x1, maxX: x2, minY: y1, maxY: y1 },
                        { x1: x2, y1: y1, x2: x2, y2: y2, minX: x2, maxX: x2, minY: y1, maxY: y2 },
                        { x1: x2, y1: y2, x2: x1, y2: y2, minX: x1, maxX: x2, minY: y2, maxY: y2 },
                        { x1: x1, y1: y2, x2: x1, y2: y1, minX: x1, maxX: x1, minY: y1, maxY: y2 }
                    );
                }
            });
        }
    }
    // Closed heavy armored doors block vision like solid walls; open doors or glass doors do not block vision
    if (typeof props !== 'undefined' && Array.isArray(props)) {
        props.forEach(p => {
            const isHeavyDoor = (p.type === 'heavy_auto_door' || (p.label && (p.label.includes('HEAVY AUTO DOOR') || p.label.includes('FIREPROOF') || p.label.includes('HEAVY DOOR'))));
            if (isHeavyDoor && (p.openProgress === undefined || p.openProgress <= 0.4)) {
                // 2026-11-10 重组 V6：门用真实多边形（斜的）而不用 w/h 矩形（正的）——之前视锥扫过门后边缘是正过来的，与门本身的倾斜对不上
                if (p.points && Array.isArray(p.points) && p.points.length >= 3) {
                    const pts = p.points;
                    for (let i = 0; i < pts.length; i++) {
                        const p1 = pts[i];
                        const p2 = pts[(i + 1) % pts.length];
                        segments.push({ x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, minX: Math.min(p1.x, p2.x), maxX: Math.max(p1.x, p2.x), minY: Math.min(p1.y, p2.y), maxY: Math.max(p1.y, p2.y) });
                    }
                } else {
                    const x1 = p.x, y1 = p.y, x2 = p.x + p.w, y2 = p.y + p.h;
                    const minX = Math.min(x1, x2), maxX = Math.max(x1, x2);
                    const minY = Math.min(y1, y2), maxY = Math.max(y1, y2);
                    segments.push(
                        { x1: x1, y1: y1, x2: x2, y2: y1, minX: minX, maxX: maxX, minY: y1, maxY: y1 },
                        { x1: x2, y1: y1, x2: x2, y2: y2, minX: x2, maxX: x2, minY: minY, maxY: maxY },
                        { x1: x2, y1: y2, x2: x1, y2: y2, minX: minX, maxX: maxX, minY: y2, maxY: y2 },
                        { x1: x1, y1: y2, x2: x1, y2: y1, minX: x1, maxX: x1, minY: minY, maxY: maxY }
                    );
                }
            }
        });
    }
    cachedVisionSegments = segments;
    cachedVisionFrame = currentFrameCount;
    cachedVisionChecksum = checksum;
    return segments;
}

// 2026-11-07：视锥顶点前移到眼睛/镜头处（之前传身体/底座中心，扇形像从脑袋里长出来）。
// 只改视觉顶点，不改玩法判定（canSee、夜幕、黄色高亮仍用身体中心）。
function fovEyePoint(x, y, angle, forward) {
    return { x: x + Math.cos(angle) * forward, y: y + Math.sin(angle) * forward };
}

function drawTacticalFOV(x, y, angle, fovAngle, maxDist, fillColor, strokeColor) {
    if (typeof x !== 'number' || typeof y !== 'number' || isNaN(x) || isNaN(y)) return;
    const safeAngle = (typeof angle === 'number' && !isNaN(angle)) ? angle : 0;
    const safeFovAngle = (typeof fovAngle === 'number' && !isNaN(fovAngle) && fovAngle > 0) ? fovAngle : Math.PI / 3;
    const safeMaxDist = (typeof maxDist === 'number' && !isNaN(maxDist) && maxDist > 0) ? maxDist : 260;

    const camX = Math.max(0, window.cameraX || 0);
    if (x < camX - safeMaxDist - 120 || x > camX + width + safeMaxDist + 120) {
        return;
    }
    const allSegments = getVisionBlockingSegments();

    // Filter segments to only those within range of this field of view to vastly improve performance
    // 2026-11-29：复用 scratch 数组，替代每锥 filter 新数组
    const segments = _fovSegScratch;
    segments.length = 0;
    for (let s = 0; s < allSegments.length; s++) {
        const seg = allSegments[s];
        if (!seg) continue;
        if (seg.maxX < x - safeMaxDist - 10 || seg.minX > x + safeMaxDist + 10) continue;
        if (seg.maxY < y - safeMaxDist - 10 || seg.minY > y + safeMaxDist + 10) continue;
        segments.push(seg);
    }

    const rayCount = 64;
    const startAngle = safeAngle - safeFovAngle / 2;
    const step = safeFovAngle / rayCount;

    ctx.save();
    try {
        ctx.beginPath();
        ctx.moveTo(x, y);

        for (let i = 0; i <= rayCount; i++) {
            const a = startAngle + step * i;
            // 2026-11-29：复用模块级 ray 对象与命中 out 对象；命中坐标立即拷到局部标量
            _fovRay.x = x; _fovRay.y = y;
            _fovRay.dx = Math.cos(a) * safeMaxDist; _fovRay.dy = Math.sin(a) * safeMaxDist;

            let closestX = 0, closestY = 0;
            let minParam = 1;

            for (let j = 0; j < segments.length; j++) {
                const hit = getRayIntersection(_fovRay, segments[j], _fovHit);
                if (hit && hit.param < minParam) {
                    minParam = hit.param;
                    closestX = hit.x;
                    closestY = hit.y;
                }
            }

            const targetX = (minParam < 1) ? closestX : x + _fovRay.dx;
            const targetY = (minParam < 1) ? closestY : y + _fovRay.dy;
            ctx.lineTo(targetX, targetY);
        }

        ctx.closePath();
        ctx.fillStyle = fillColor;
        ctx.fill();
        if (strokeColor) {
            ctx.strokeStyle = strokeColor;
            ctx.lineWidth = 1.6;
            ctx.stroke();
        }
    } catch (e) {
        console.error("Error in drawTacticalFOV:", e);
    } finally {
        ctx.restore();
    }
}

function getVisionConePolygon(originX, originY, angle, fovAngle, maxDist, segments, rayCount) {
    if (!segments) segments = getVisionBlockingSegments();

    // Filter segments to only those within range of this field of view to vastly improve performance
    // 2026-11-29：复用 scratch 数组，替代每锥 filter 新数组
    const filteredSegments = _fovSegScratch;
    filteredSegments.length = 0;
    for (let s = 0; s < segments.length; s++) {
        const seg = segments[s];
        if (!seg) continue;
        if (seg.maxX < originX - maxDist - 10 || seg.minX > originX + maxDist + 10) continue;
        if (seg.maxY < originY - maxDist - 10 || seg.minY > originY + maxDist + 10) continue;
        filteredSegments.push(seg);
    }

    if (!rayCount) rayCount = 64;
    const startAngle = angle - fovAngle / 2;
    const step = fovAngle / rayCount;
    const poly = [{ x: originX, y: originY }];

    for (let i = 0; i <= rayCount; i++) {
        const a = startAngle + step * i;
        // 2026-11-29：复用模块级 ray 对象与命中 out 对象；命中坐标立即拷到局部标量
        _fovRay.x = originX; _fovRay.y = originY;
        _fovRay.dx = Math.cos(a) * maxDist; _fovRay.dy = Math.sin(a) * maxDist;

        let closestX = 0, closestY = 0;
        let minParam = 1;

        for (let j = 0; j < filteredSegments.length; j++) {
            const hit = getRayIntersection(_fovRay, filteredSegments[j], _fovHit);
            if (hit && hit.param < minParam) {
                minParam = hit.param;
                closestX = hit.x;
                closestY = hit.y;
            }
        }

        const targetX = (minParam < 1) ? closestX : originX + _fovRay.dx;
        const targetY = (minParam < 1) ? closestY : originY + _fovRay.dy;
        poly.push({ x: targetX, y: targetY });
    }
    return poly;
}

function drawYellowHighlightedOutlines(polyPoints) {
    if (!polyPoints || polyPoints.length < 3) return;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(polyPoints[0].x, polyPoints[0].y);
    for (let i = 1; i < polyPoints.length; i++) {
        ctx.lineTo(polyPoints[i].x, polyPoints[i].y);
    }
    ctx.closePath();
    ctx.clip(); // 限制描边仅绘制在视锥覆盖的视线多边形内部

    ctx.strokeStyle = '#FFE600'; // 战术高亮亮黄
    ctx.lineWidth = 2;
    ctx.shadowColor = '#FFE600';
    ctx.shadowBlur = 4;

    // 1. 掩体与墙体障碍物
    if (typeof obstacles !== 'undefined' && Array.isArray(obstacles)) {
        obstacles.forEach(obs => {
            if (obs && obs.w && obs.h) {
                ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
            }
        });
    }

    // 2. 道具与设施
    if (typeof props !== 'undefined' && Array.isArray(props)) {
        props.forEach(p => {
            if (p && p.w && p.h) {
                ctx.strokeRect(p.x, p.y, p.w, p.h);
            }
        });
    }

    // 3. 闸机与安检门
    if (typeof securityGates !== 'undefined' && Array.isArray(securityGates)) {
        securityGates.forEach(g => {
            if (g && g.w && g.h) {
                ctx.strokeRect(g.x, g.y, g.w, g.h);
            }
        });
    }

    ctx.restore();
}

function drawNightShadowMask(minScreenX, minScreenY, maxScreenX, maxScreenY) {
    const levelId = (typeof levelManager !== 'undefined' && levelManager.getCurrentLevel) ? levelManager.getCurrentLevel().id : 'level1_airport';
    if (levelId !== 'level3_bank' || player.hp <= 0 || level3TargetSecured) return;

    const segments = getVisionBlockingSegments();
    const rayCount = 100;

    // 1. 计算玩家当前半弧形视锥多边形
    const effFov = (typeof getPlayerEffectiveFOV === 'function') ? getPlayerEffectiveFOV() : { fov: player.fov, viewDistance: player.viewDistance };
    const playerPoly = getVisionConePolygon(player.x, player.y, player.angle, effFov.fov, effFov.viewDistance, segments, rayCount);

    ctx.save();
    ctx.beginPath();
    // 全屏外框路径 (用 viewport 坐标填满整个屏幕 canvas，无论分辨率与比例)
    const sMinX = (typeof minScreenX === 'number') ? minScreenX : -500;
    const sMaxX = (typeof maxScreenX === 'number') ? maxScreenX : 1800;
    const sMinY = (typeof minScreenY === 'number') ? minScreenY : -500;
    const sMaxY = (typeof maxScreenY === 'number') ? maxScreenY : 1200;
    ctx.rect(sMinX, sMinY, sMaxX - sMinX, sMaxY - sMinY);

    // 抠出玩家视锥区域
    ctx.moveTo(playerPoly[0].x, playerPoly[0].y);
    for (let i = 1; i < playerPoly.length; i++) {
        ctx.lineTo(playerPoly[i].x, playerPoly[i].y);
    }
    ctx.closePath();

    // 奇偶填充规则 (evenodd)：覆盖地图全屏，仅将玩家视锥区域掏空镂空
    ctx.fillStyle = 'rgba(2, 6, 14, 0.88)';
    ctx.fill('evenodd');
    ctx.restore();

    // 2. 绘制玩家视锥扫过区域的黄色高亮轮廓
    drawYellowHighlightedOutlines(playerPoly);
}

// ⚠️ 核心规则 (CORE RULE)：本关卡（Level 0 / level0_test）中的所有内容、配置和修改皆与已有的 Level 1, 2, 3 完美隔离！
function getLevelBounds() {
    const levelId = (typeof levelManager !== 'undefined' && levelManager.getCurrentLevel) ? levelManager.getCurrentLevel().id : 'level1_airport';
    if (levelId === 'level3_bank') {
        return {
            minX: 24 + 14,
            maxX: 1280 - 24 - 14,
            minY: 80 + 14,
            maxY: 720 - 110 - 14
        };
    } else if (levelId === 'level0_test') {
        const mapWidth = window.level0MapWidth || 3200;
        const mapHeight = window.level0MapHeight || 1000;
        return {
            minX: 20,
            maxX: mapWidth - 20,
            minY: 10,
            maxY: mapHeight - 10
        };
    } else if (levelId === 'level6_train') {
        const mapWidth = window.level6MapWidth || 7200;
        const mapHeight = window.level6MapHeight || 240;
        return {
            minX: 20,
            maxX: mapWidth - 20,
            minY: 10,
            maxY: mapHeight - 10
        };
    } else if (levelId === 'level7_lab') {
        const mapWidth = window.level7MapWidth || 3200;
        const mapHeight = window.level7MapHeight || 2400;
        return {
            minX: 20,
            maxX: mapWidth - 20,
            minY: 20,
            maxY: mapHeight - 20
        };
    } else if (levelId === 'level7_test') {
        const mapWidth = window.level7TestMapWidth || 3200;
        const mapHeight = window.level7TestMapHeight || 2400;
        return {
            minX: 20,
            maxX: mapWidth - 20,
            minY: 20,
            maxY: mapHeight - 20
        };
    } else if (levelId === 'level5_hotel') {
        return {
            minX: 40 + 12,
            maxX: 1280 - 40 - 12,
            minY: 40 + 12,
            maxY: 720 - 40 - 12
        };
    } else if (levelId === 'level4_yacht') {
        const mapWidth = window.level4MapWidth || 2400;
        return {
            minX: 40 + 12,
            maxX: mapWidth - 40 - 12,
            minY: 40 + 12,
            maxY: 720 - 40 - 12
        };
    } else { // level1_airport or level2_subway
        return {
            minX: 40 + 12,
            maxX: 1280 - 40 - 12,
            minY: 40 + 12,
            maxY: 720 - 40 - 12
        };
    }
}

// =========================================================================
// Advanced Geometry Engine Helpers (Polygons, Arcs & Irregular Shapes)
// =========================================================================
function distToSegmentSquared(px, py, vx, vy, wx, wy) {
    const l2 = (wx - vx) ** 2 + (wy - vy) ** 2;
    if (l2 === 0) return (px - vx) ** 2 + (py - vy) ** 2;
    let t = ((px - vx) * (wx - vx) + (py - vy) * (wy - vy)) / l2;
    t = Math.max(0, Math.min(1, t));
    return (px - (vx + t * (wx - vx))) ** 2 + (py - (vy + t * (wy - vy))) ** 2;
}

function isPointInPolygon(px, py, polygon) {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
        const xi = polygon[i].x, yi = polygon[i].y;
        const xj = polygon[j].x, yj = polygon[j].y;
        const intersect = ((yi > py) !== (yj > py)) && (px < (xj - xi) * (py - yi) / (yj - yi) + xi);
        if (intersect) inside = !inside;
    }
    return inside;
}

function pointCircleRectCollision(cx, cy, r, rect) {
    const rx = rect.x || 0;
    const ry = rect.y || 0;
    const rw = rect.w || 0;
    const rh = rect.h || 0;
    
    const closestX = Math.max(rx, Math.min(cx, rx + rw));
    const closestY = Math.max(ry, Math.min(cy, ry + rh));
    
    const dx = cx - closestX;
    const dy = cy - closestY;
    
    return (dx * dx + dy * dy) <= (r * r);
}

// 2026-11-02：正圆精确碰撞（点到圆心距离）
function pointCircleCircleCollision(px, py, pr, circle) {
    const dx = px - circle.cx;
    const dy = py - circle.cy;
    const rr = circle.radius + pr;
    return (dx * dx + dy * dy) <= (rr * rr);
}

// 2026-11-02：线段与正圆精确相交（二次方程求解）
function lineIntersectsCircle(x1, y1, x2, y2, circle) {
    const dx = x2 - x1, dy = y2 - y1;
    const fx = x1 - circle.cx, fy = y1 - circle.cy;
    const a = dx * dx + dy * dy;
    if (a === 0) {
        // 退化为点
        return (fx * fx + fy * fy) <= (circle.radius * circle.radius);
    }
    const b = 2 * (fx * dx + fy * dy);
    const c = fx * fx + fy * fy - circle.radius * circle.radius;
    let disc = b * b - 4 * a * c;
    if (disc < 0) return false;
    disc = Math.sqrt(disc);
    const t1 = (-b - disc) / (2 * a);
    const t2 = (-b + disc) / (2 * a);
    return (t1 >= 0 && t1 <= 1) || (t2 >= 0 && t2 <= 1);
}

function pointCirclePolygonCollision(cx, cy, r, polygon) {
    if (!polygon || polygon.length < 3) return false;
    if (isPointInPolygon(cx, cy, polygon)) return true;
    const r2 = r * r;
    for (let i = 0; i < polygon.length; i++) {
        const p1 = polygon[i];
        const p2 = polygon[(i + 1) % polygon.length];
        if (distToSegmentSquared(cx, cy, p1.x, p1.y, p2.x, p2.y) <= r2) return true;
    }
    return false;
}

function arcToPolygon(arc) {
    const { cx, cy, radius, startAngle, endAngle, thickness = 14 } = arc;
    // 2026-11-02：提高精度到 5°/步（原 15°），避免可见棱角
    const steps = Math.max(12, Math.ceil(Math.abs(endAngle - startAngle) / (Math.PI / 36)));
    const outerR = radius + thickness / 2;
    const innerR = Math.max(0, radius - thickness / 2);
    
    const outerPts = [];
    const innerPts = [];
    for (let i = 0; i <= steps; i++) {
        const a = startAngle + (endAngle - startAngle) * (i / steps);
        outerPts.push({ x: cx + Math.cos(a) * outerR, y: cy + Math.sin(a) * outerR });
        innerPts.unshift({ x: cx + Math.cos(a) * innerR, y: cy + Math.sin(a) * innerR });
    }
    return outerPts.concat(innerPts);
}

function lineIntersectsPolygon(x1, y1, x2, y2, polygon) {
    if (!polygon || polygon.length < 3) return false;
    if (isPointInPolygon(x1, y1, polygon) || isPointInPolygon(x2, y2, polygon)) {
        return true;
    }
    for (let i = 0; i < polygon.length; i++) {
        const p1 = polygon[i];
        const p2 = polygon[(i + 1) % polygon.length];
        if (lineIntersectsLine(x1, y1, x2, y2, p1.x, p1.y, p2.x, p2.y)) return true;
    }
    return false;
}

function ensureObstacleBBox(obs) {
    if (obs._bbox) return obs._bbox;
    if (obs.points && Array.isArray(obs.points) && obs.points.length > 0) {
        let minX = obs.points[0].x, maxX = obs.points[0].x;
        let minY = obs.points[0].y, maxY = obs.points[0].y;
        for (let i = 1; i < obs.points.length; i++) {
            const p = obs.points[i];
            if (p.x < minX) minX = p.x;
            if (p.x > maxX) maxX = p.x;
            if (p.y < minY) minY = p.y;
            if (p.y > maxY) maxY = p.y;
        }
        obs._bbox = { minX, maxX, minY, maxY, w: maxX - minX, h: maxY - minY };
    } else if (obs.arc) {
        const { cx, cy, radius, thickness = 14 } = obs.arc;
        const r = radius + thickness;
        obs._bbox = { minX: cx - r, maxX: cx + r, minY: cy - r, maxY: cy + r, w: r * 2, h: r * 2 };
    } else if (obs.circle) {
        // 2026-11-02：正圆类型
        const { cx, cy, radius } = obs.circle;
        obs._bbox = { minX: cx - radius, maxX: cx + radius, minY: cy - radius, maxY: cy + radius, w: radius * 2, h: radius * 2 };
    } else {
        const x = obs.x || 0;
        const y = obs.y || 0;
        const w = obs.w || 0;
        const h = obs.h || 0;
        obs._bbox = { minX: x, maxX: x + w, minY: y, maxY: y + h, w, h };
    }
    return obs._bbox;
}

function checkObstacleCollision(x, y, radius = 16) {
    const bounds = getLevelBounds();
    if (x - radius < bounds.minX || x + radius > bounds.maxX || y - radius < bounds.minY || y + radius > bounds.maxY) {
        return true;
    }
    const minX = x - radius;
    const maxX = x + radius;
    const minY = y - radius;
    const maxY = y + radius;

    for (let obs of obstacles) {
        if (obs.type === 'pool' || obs.type === 'lava' || obs.type === 'ice_lake' || obs.type === 'ice') continue;
        const bb = ensureObstacleBBox(obs);
        if (bb.maxX < minX || bb.minX > maxX || bb.maxY < minY || bb.minY > maxY) {
            continue;
        }
        if (obs.points && Array.isArray(obs.points)) {
            if (pointCirclePolygonCollision(x, y, radius, obs.points)) return true;
        } else if (obs.circle) {
            if (pointCircleCircleCollision(x, y, radius, obs.circle)) return true;
        } else if (obs.arc) {
            if (!obs._polyCache) obs._polyCache = arcToPolygon(obs.arc);
            if (pointCirclePolygonCollision(x, y, radius, obs._polyCache)) return true;
        } else if (obs.x !== undefined && obs.w !== undefined && obs.h !== undefined) {
            if (pointCircleRectCollision(x, y, radius, obs)) return true;
        }
    }
    for (let p of props) {
        if (p.noCollision) continue;
        if (p.points && Array.isArray(p.points)) {
            if (pointCirclePolygonCollision(x, y, radius, p.points)) return true;
        } else if (p.w && p.h) {
            if (x > p.x - radius && x < p.x + p.w + radius && y > p.y - radius && y < p.y + p.h + radius) {
                return true;
            }
        }
    }
    return false;
}

function checkEnemyWallCollision(x, y, radius = 14) {
    // 2026-11-09：L7 临时——敌人可直接越过全部道具与中央会议桌（缓解卡墙）
    const isL7 = (typeof getCurrentLevelId === 'function') && (getCurrentLevelId() === 'level7_lab');
    const bounds = getLevelBounds();
    if (x - radius < bounds.minX || x + radius > bounds.maxX || y - radius < bounds.minY || y + radius > bounds.maxY) {
        return true;
    }
    const minX = x - radius;
    const maxX = x + radius;
    const minY = y - radius;
    const maxY = y + radius;

    for (let obs of obstacles) {
        if (!obs) continue;
        if (obs.type === 'pool' || obs.type === 'lava' || obs.type === 'ice_lake' || obs.type === 'ice') continue;
        // 敌人只受墙体阻挡：实体墙、矮墙、玻璃墙、岩石、石笋、巨石、祭坛、火山等结构墙体，完全无视一般家具掩体
        const isMajorWall = obs.type === 'solid' || obs.type === 'wall' || obs.type === 'low_wall' || 
                            obs.type === 'half_wall' || obs.type === 'glass' || obs.type === 'glass_wall' || 
                            obs.type === 'volcano' || obs.type === 'rock' || obs.type === 'stalagmite' ||
                            obs.type === 'monolith' || obs.type === 'altar' || obs.type === 'poly_wall' ||
                            obs.type === 'obsidian';
        if (!isMajorWall) continue;
        // 2026-11-09：L7 临时——中央会议桌敌人可直接越过（从上面走过去），缓解卡墙；子弹仍被挡（solid 不变）
        if (isL7 && obs.label === 'CENTRAL CONFERENCE TABLE') continue;

        const bb = ensureObstacleBBox(obs);
        if (bb.maxX < minX || bb.minX > maxX || bb.maxY < minY || bb.minY > maxY) {
            continue;
        }
        if (obs.points && Array.isArray(obs.points)) {
            if (pointCirclePolygonCollision(x, y, radius, obs.points)) return true;
        } else if (obs.circle) {
            if (pointCircleCircleCollision(x, y, radius, obs.circle)) return true;
        } else if (obs.arc) {
            if (!obs._polyCache) obs._polyCache = arcToPolygon(obs.arc);
            if (pointCirclePolygonCollision(x, y, radius, obs._polyCache)) return true;
        } else if (obs.x !== undefined && obs.w !== undefined && obs.h !== undefined) {
            if (pointCircleRectCollision(x, y, radius, obs)) return true;
        }
    }

    if (typeof props !== 'undefined' && Array.isArray(props)) {
        for (let p of props) {
            if (!p || p.noCollision) continue;
            // 2026-11-09：L7 临时——敌人可直接越过全部道具，缓解卡墙
            // 2026-12-09 移植修正：L7 有了缓冲通道，重型防爆门/气密门必须挡敌人，否则敌人穿门进通道乱走；
            // 其余道具（桌椅陈设）仍可越过，保持原缓解卡墙效果。L8 一直是这个逻辑（门挡人、家具不挡）。
            const isHeavyGate = p.type === 'heavy_auto_door' || p.type === 'airtight_blast_door' || p.type === 'security_gate';
            if (isL7 && !isHeavyGate) continue;
            // 仅未开启的重型防护门/气密防爆门/安检门在物理上阻挡敌人，一般桌椅陈设无视
            if (!isHeavyGate) continue;
            if (p.openProgress !== undefined && p.openProgress > 0.4) continue;

            if (p.points && Array.isArray(p.points)) {
                if (pointCirclePolygonCollision(x, y, radius, p.points)) return true;
            } else if (p.w && p.h) {
                if (x > p.x - radius && x < p.x + p.w + radius && y > p.y - radius && y < p.y + p.h + radius) {
                    return true;
                }
            }
        }
    }
    return false;
}

function ensureEntityInBounds(e, radius = 16) {
    if (!e || (typeof e.hp === 'number' && e.hp <= 0)) return;
    const isPlayer = (typeof player !== 'undefined' && e === player);
    const checkColl = isPlayer ? checkObstacleCollision : checkEnemyWallCollision;

    const bounds = getLevelBounds();
    const effectiveRadius = Math.min(radius, 11.5);
    let clampedX = Math.max(bounds.minX + effectiveRadius, Math.min(bounds.maxX - effectiveRadius, e.x));
    let clampedY = Math.max(bounds.minY + effectiveRadius, Math.min(bounds.maxY - effectiveRadius, e.y));

    if (clampedX !== e.x || clampedY !== e.y || checkColl(clampedX, clampedY, effectiveRadius)) {
        let found = false;
        const volcanoCenterX = 1496, volcanoCenterY = 460;
        const vecAwayAng = Math.atan2(clampedY - volcanoCenterY, clampedX - volcanoCenterX);

        const searchAngles = [
            vecAwayAng,
            vecAwayAng + Math.PI / 8, vecAwayAng - Math.PI / 8,
            vecAwayAng + Math.PI / 4, vecAwayAng - Math.PI / 4,
            vecAwayAng + Math.PI / 2, vecAwayAng - Math.PI / 2,
            0, Math.PI / 8, Math.PI / 4, 3 * Math.PI / 8,
            Math.PI / 2, 5 * Math.PI / 8, 3 * Math.PI / 4, 7 * Math.PI / 8,
            Math.PI, -7 * Math.PI / 8, -3 * Math.PI / 4, -5 * Math.PI / 8,
            -Math.PI / 2, -3 * Math.PI / 8, -Math.PI / 4, -Math.PI / 8
        ];
        for (let dist = 4; dist <= 220 && !found; dist += 6) {
            for (let angle of searchAngles) {
                const tx = clampedX + Math.cos(angle) * dist;
                const ty = clampedY + Math.sin(angle) * dist;
                if (!checkColl(tx, ty, effectiveRadius)) {
                    clampedX = tx;
                    clampedY = ty;
                    found = true;
                    break;
                }
            }
        }
        e.x = clampedX;
        e.y = clampedY;
        if (found) e.stuckFrames = 0;
    }
}

function clampEntitiesOnResize() {
    if (typeof player !== 'undefined' && player) {
        ensureEntityInBounds(player, 20);
    }
    if (typeof enemies !== 'undefined' && Array.isArray(enemies)) {
        enemies.forEach(e => {
            if (!e.podBreakout && !e.autopsyBreakout) ensureEntityInBounds(e, Math.round(16 * (e.podScale || 1)));
            if (typeof waypoints !== 'undefined' && waypoints && waypoints.length > 0) {
                if (e.targetWaypoint >= waypoints.length) {
                    e.targetWaypoint = (typeof getCurrentLevelId === 'function' && getCurrentLevelId() === 'level7_lab') ? randomL7MiddleRoomWaypoint() : Math.floor(Math.random() * waypoints.length);
                }
            }
        });
    }
}

function turnAngleTowards(current, target, maxStep = 0.09) {
    let diff = target - current;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    if (Math.abs(diff) <= maxStep) return target;
    return current + Math.sign(diff) * maxStep;
}

var navWaypointAdjacency = null;

function buildNavGraph() {
    if (typeof waypoints === 'undefined' || !waypoints || waypoints.length === 0) {
        navWaypointAdjacency = [];
        return;
    }
    const n = waypoints.length;
    navWaypointAdjacency = Array.from({ length: n }, () => []);
    for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
            if (canSee(waypoints[i].x, waypoints[i].y, waypoints[j].x, waypoints[j].y)) {
                navWaypointAdjacency[i].push(j);
                navWaypointAdjacency[j].push(i);
            }
        }
    }
}

// 敌人直达物理可行走校验：敌人完全无视一般桌椅陈设障碍物，仅检测是否有实体墙/矮墙/玻璃墙/火山岩石阻挡
function isDirectPathWalkableForEnemy(fromX, fromY, toX, toY, radius = 12) {
    const dist = Math.hypot(toX - fromX, toY - fromY);
    if (dist < 1) return true;

    // 沿直线离散步进，仅做墙体检测 checkEnemyWallCollision
    const step = 24;
    const numSteps = Math.ceil(dist / step);
    for (let i = 1; i < numSteps; i++) {
        const t = i / numSteps;
        const px = fromX + (toX - fromX) * t;
        const py = fromY + (toY - fromY) * t;
        if (checkEnemyWallCollision(px, py, radius)) return false;
    }
    return !checkEnemyWallCollision(toX, toY, radius);
}

function isDirectPathWalkable(fromX, fromY, toX, toY, radius = 12) {
    return isDirectPathWalkableForEnemy(fromX, fromY, toX, toY, radius);
}

let navGrid = null;
let navGridCols = 0;
let navGridRows = 0;
let navGridCellSize = 40;

function buildNavGrid(mw, mh) {
    const levelId = (typeof levelManager !== 'undefined' && levelManager.getCurrentLevel) ? levelManager.getCurrentLevel().id : 'level1_airport';
    let mapW = mw || 1280;
    let mapH = mh || 720;
    if (levelId === 'level0_test') {
        mapW = window.level0MapWidth || 3200;
        mapH = window.level0MapHeight || 1000;
    } else if (levelId === 'level4_yacht') {
        mapW = window.level4MapWidth || 2400;
        mapH = 700;
    } else if (levelId === 'level6_train') {
        mapW = window.level6MapWidth || 7200;
        mapH = window.level6MapHeight || 240;
    } else if (levelId === 'level7_lab' || levelId === 'level7_test') {
        mapW = (levelId === 'level7_test' ? window.level7TestMapWidth : window.level7MapWidth) || 3200;
        mapH = (levelId === 'level7_test' ? window.level7TestMapHeight : window.level7MapHeight) || 2400;
    }
    navGridCellSize = 40;
    navGridCols = Math.ceil(mapW / navGridCellSize);
    navGridRows = Math.ceil(mapH / navGridCellSize);
    navGrid = Array.from({ length: navGridRows }, () => new Uint8Array(navGridCols));
    const effectiveRadius = 13.5;
    for (let r = 0; r < navGridRows; r++) {
        const cy = r * navGridCellSize + navGridCellSize / 2;
        for (let c = 0; c < navGridCols; c++) {
            const cx = c * navGridCellSize + navGridCellSize / 2;
            if (checkEnemyWallCollision(cx, cy, effectiveRadius)) {
                navGrid[r][c] = 1;
            }
        }
    }
}

// 基于静态墙体网格的轻量级寻路（仅绕墙体与门洞，无视一般桌椅）
function findNextGridWaypoint(e, toX, toY) {
    if (!navGrid || navGridRows === 0 || navGridCols === 0) {
        buildNavGrid(typeof width !== 'undefined' ? width : 1280, typeof height !== 'undefined' ? height : 720);
    }
    if (!navGrid || navGridRows === 0 || navGridCols === 0) return { x: toX, y: toY };

    const cSize = navGridCellSize;
    let startC = Math.max(0, Math.min(navGridCols - 1, Math.floor(e.x / cSize)));
    let startR = Math.max(0, Math.min(navGridRows - 1, Math.floor(e.y / cSize)));
    let goalC = Math.max(0, Math.min(navGridCols - 1, Math.floor(toX / cSize)));
    let goalR = Math.max(0, Math.min(navGridRows - 1, Math.floor(toY / cSize)));

    // 起点落在墙体内时找邻近空闲格
    if (navGrid[startR][startC] === 1) {
        let found = false;
        for (let rad = 1; rad <= 3 && !found; rad++) {
            for (let dr = -rad; dr <= rad && !found; dr++) {
                for (let dc = -rad; dc <= rad && !found; dc++) {
                    const nr = startR + dr, nc = startC + dc;
                    if (nr >= 0 && nr < navGridRows && nc >= 0 && nc < navGridCols && navGrid[nr][nc] === 0) {
                        startR = nr; startC = nc; found = true;
                    }
                }
            }
        }
    }

    // 终点落在墙体内时找邻近空闲格
    if (navGrid[goalR][goalC] === 1) {
        let found = false;
        for (let rad = 1; rad <= 3 && !found; rad++) {
            for (let dr = -rad; dr <= rad && !found; dr++) {
                for (let dc = -rad; dc <= rad && !found; dc++) {
                    const nr = goalR + dr, nc = goalC + dc;
                    if (nr >= 0 && nr < navGridRows && nc >= 0 && nc < navGridCols && navGrid[nr][nc] === 0) {
                        goalR = nr; goalC = nc; found = true;
                    }
                }
            }
        }
    }

    if (startC === goalC && startR === goalR) return { x: toX, y: toY };

    // 轻量级 BFS (Breadth-First Search)
    const queue = [[startC, startR]];
    const totalCells = navGridCols * navGridRows;
    const visited = new Uint8Array(totalCells);
    const parent = new Int32Array(totalCells).fill(-1);
    
    const startIndex = startR * navGridCols + startC;
    visited[startIndex] = 1;

    let found = false;
    let iterations = 0;
    const maxIterations = Math.max(800, totalCells);
    const dirs = [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]];
    let qHead = 0;

    while (qHead < queue.length && iterations++ < maxIterations) {
        const [cx, cy] = queue[qHead++];
        if (cx === goalC && cy === goalR) {
            found = true;
            break;
        }
        for (let i = 0; i < 8; i++) {
            const nx = cx + dirs[i][0];
            const ny = cy + dirs[i][1];
            if (nx >= 0 && nx < navGridCols && ny >= 0 && ny < navGridRows) {
                const nIdx = ny * navGridCols + nx;
                if (!visited[nIdx] && navGrid[ny][nx] === 0) {
                    visited[nIdx] = 1;
                    parent[nIdx] = cy * navGridCols + cx;
                    queue.push([nx, ny]);
                }
            }
        }
    }

    if (!found) return { x: toX, y: toY };

    // 回溯路径
    let curr = goalR * navGridCols + goalC;
    const path = [];
    let safety = 0;
    while (curr !== -1 && safety++ < 300) {
        const c = curr % navGridCols;
        const r = Math.floor(curr / navGridCols);
        path.push({ x: c * cSize + cSize / 2, y: r * cSize + cSize / 2 });
        if (curr === startIndex) break;
        curr = parent[curr];
    }
    path.reverse();

    if (path.length <= 1) return { x: toX, y: toY };

    // 视线拉直 (String-Pulling): 直接寻找路径上最远可直线行走的拐角航点，实现丝滑过门与绕墙
    let targetWp = path[1];
    for (let i = path.length - 1; i >= 1; i--) {
        if (isDirectPathWalkableForEnemy(e.x, e.y, path[i].x, path[i].y, 12)) {
            targetWp = path[i];
            break;
        }
    }

    return targetWp;
}

// 敌人导航目标决策系统 (大幅简化：无视桌椅障碍物，直奔目标，仅绕大墙)
function updateEnemyNavTarget(e, targetX, targetY) {
    // 1. 若敌人与目标之间没有大墙阻挡（即使有桌子、椅子、沙发、推车等一般障碍物），直接直冲目标！
    if (isDirectPathWalkableForEnemy(e.x, e.y, targetX, targetY, 12)) {
        e.navLockTarget = null;
        e.navLockTimer = 0;
        return { x: targetX, y: targetY };
    }

    // 2. 隔墙时：通过网格路径寻找通向过道/门洞的出口航点
    if (!e.navLockTarget || (e.navLockTimer || 0) <= 0 || (e.stuckFrames && e.stuckFrames > 12)) {
        const gridWp = findNextGridWaypoint(e, targetX, targetY);
        e.navLockTarget = gridWp;
        e.navLockTimer = 30; // 稳定锁定航点 30 帧，防止频繁跳跃
        return gridWp;
    } else {
        e.navLockTimer--;
        const d = Math.hypot(e.navLockTarget.x - e.x, e.navLockTarget.y - e.y);
        if (d < 22) {
            e.navLockTimer = 0;
        }
        return e.navLockTarget;
    }
}

// 核心局部避墙转向：敌人无视一般桌椅掩体，只检测大墙，平滑行进杜绝抽搐打摆
function getObstacleSteeredHeading(e, targetX, targetY, speed, radius = 16) {
    const distToTarget = Math.hypot(targetX - e.x, targetY - e.y);
    if (distToTarget < 0.5) return e.angle;
    const desiredAngle = Math.atan2(targetY - e.y, targetX - e.x);
    
    const effectiveRadius = Math.min(radius, 11.5);
    const stepX = e.x + Math.cos(desiredAngle) * speed;
    const stepY = e.y + Math.sin(desiredAngle) * speed;
    
    // 1. 直行一步不撞墙，直接沿期望方向前进，绝不转头抽搐！
    if (!checkEnemyWallCollision(stepX, stepY, effectiveRadius)) {
        return desiredAngle;
    }
    
    // 2. 贴墙时沿墙壁滑动偏航 (偏角从小到大平滑尝试，固定偏向杜绝左右摆头)
    const bias = e.navBias || 1;
    const testOffsets = [
        bias * 0.35, bias * 0.7, bias * 1.05, bias * 1.4,
        -bias * 0.35, -bias * 0.7, -bias * 1.05, -bias * 1.4
    ];
    
    for (let offset of testOffsets) {
        const testAngle = desiredAngle + offset;
        const tx = e.x + Math.cos(testAngle) * speed;
        const ty = e.y + Math.sin(testAngle) * speed;
        if (!checkEnemyWallCollision(tx, ty, effectiveRadius)) {
            return testAngle;
        }
    }
    
    return desiredAngle;
}

// 平滑物理移动与沿墙滑步 (Smooth Physical Sliding & Anti-Stuck Along Walls)
function tryMoveEnemy(e, moveX, moveY, radius = 16) {
    if (moveX === 0 && moveY === 0) return false;
    const bodyTightRadius = 11.5;
    const effectiveRadius = Math.min(radius, bodyTightRadius);
    const nextX = e.x + moveX;
    const nextY = e.y + moveY;
    
    // 1. 直行一步 (无视一般桌椅掩体，直接走过去；仅受大墙体阻挡)
    if (!checkEnemyWallCollision(nextX, nextY, effectiveRadius)) {
        e.x = nextX;
        e.y = nextY;
        e.stuckFrames = 0;
        return true;
    }
    
    // 2. 沿轴墙面连续滑动 (Axial sliding)
    const canMoveX = moveX !== 0 && !checkEnemyWallCollision(nextX, e.y, effectiveRadius);
    const canMoveY = moveY !== 0 && !checkEnemyWallCollision(e.x, nextY, effectiveRadius);
    
    if (canMoveX && canMoveY) {
        if (Math.abs(moveX) >= Math.abs(moveY)) {
            e.x = nextX;
        } else {
            e.y = nextY;
        }
        e.stuckFrames = 0;
        return true;
    } else if (canMoveX) {
        e.x = nextX;
        e.stuckFrames = 0;
        return true;
    } else if (canMoveY) {
        e.y = nextY;
        e.stuckFrames = 0;
        return true;
    }

    e.stuckFrames = (e.stuckFrames || 0) + 1;
    return false;
}

// 避障朝向适配：由实际速度矢量驱动，不再发生正反角打架与扇形高频抽搐
function adjustEnemyFacingToAvoidWalls(e) {
    // Replaced by smooth velocity-aligned facing
}

// L7 中间房间航点（2026-11-09）：中间房间 x 1055~2145（level7_lab zones 定义），敌人只在该范围内刷新/巡逻，不往两边空房间跑
function l7MiddleRoomWaypointIndices() {
    if (typeof waypoints === 'undefined' || !waypoints || waypoints.length === 0) return [];
    const out = [];
    for (let i = 0; i < waypoints.length; i++) {
        const w = waypoints[i];
        if (w && w.x >= 1055 && w.x <= 2145) out.push(i);
    }
    return out;
}
function randomL7MiddleRoomWaypoint() {
    const mid = l7MiddleRoomWaypointIndices();
    return mid.length > 0 ? mid[Math.floor(Math.random() * mid.length)] : 0;
}

// L8（level7_test）左房间多边形、双向缓冲通道几何与敌人跨房间寻路辅助函数
const L8_WEST_ROOM_POLY = [
    { x: 150, y: 1200 },
    { x: 1055, y: 490 },
    { x: 1110, y: 860 },
    { x: 1132, y: 980 },
    { x: 1271, y: 1775 },
    { x: 1292, y: 1895 },
    { x: 1304, y: 1960 }
];

function l8PointInPoly2D(px, py, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const xi = poly[i].x, yi = poly[i].y;
        const xj = poly[j].x, yj = poly[j].y;
        const intersect = ((yi > py) !== (yj > py)) &&
            (px < (xj - xi) * (py - yi) / ((yj - yi) || 1e-9) + xi);
        if (intersect) inside = !inside;
    }
    return inside;
}

function isPointInL8CorridorTube(corridor, px, py) {
    if (!corridor) return false;
    const len = corridor.length || 392;
    const wid = corridor.width || 91.5;
    const halfL = len * 0.5;
    const halfW = wid * 0.5;
    const cosA = Math.cos(corridor.angle || 0);
    const sinA = Math.sin(corridor.angle || 0);
    const rx = px - corridor.cx;
    const ry = py - corridor.cy;
    const s = (rx * cosA + ry * sinA) + halfL;
    const w = rx * (-sinA) + ry * cosA;
    return (Math.abs(w) <= halfW && s >= 0 && s <= len);
}

function getL8CorridorAtPoint(px, py) {
    if (typeof props === 'undefined' || !Array.isArray(props)) return null;
    for (let i = 0; i < props.length; i++) {
        const p = props[i];
        if (p && p.type === 'buffer_corridor_system' && isPointInL8CorridorTube(p, px, py)) {
            return p;
        }
    }
    return null;
}

function getPlayerL8Corridor() {
    if (typeof player === 'undefined' || !player) return null;
    return getL8CorridorAtPoint(player.x, player.y);
}

function getL8CorridorGeom(corridor) {
    if (!corridor || typeof props === 'undefined' || !Array.isArray(props)) return null;
    if (!corridor._door1) corridor._door1 = corridor.door1Id ? props.find(p => p.id === corridor.door1Id) : props.find(p => p.id === 'airtight_door_1');
    if (!corridor._door2) corridor._door2 = corridor.door2Id ? props.find(p => p.id === corridor.door2Id) : props.find(p => p.id === 'airtight_door_2');
    const door1 = corridor._door1;
    const door2 = corridor._door2;
    if (!door1 || !door2) return null;

    const len = corridor.length || 392;
    const wid = corridor.width || 91.5;
    const halfL = len * 0.5;
    const halfW = wid * 0.5;
    const cosA = Math.cos(corridor.angle || 0);
    const sinA = Math.sin(corridor.angle || 0);

    const project = (px, py) => {
        const rx = px - corridor.cx;
        const ry = py - corridor.cy;
        return {
            s: (rx * cosA + ry * sinA) + halfL,
            w: rx * (-sinA) + ry * cosA
        };
    };
    const unproj = (s, w) => {
        const xL = s - halfL;
        return {
            x: corridor.cx + xL * cosA - w * sinA,
            y: corridor.cy + xL * sinA + w * cosA
        };
    };
    const sDoor1 = project(door1.cx, door1.cy).s;
    const sDoor2 = project(door2.cx, door2.cy).s;
    const getGroupCenter = (list) => {
        if (!Array.isArray(list) || list.length === 0) return null;
        let sx = 0, sy = 0;
        for (let i = 0; i < list.length; i++) {
            sx += list[i].cx;
            sy += list[i].cy;
        }
        return { x: sx / list.length, y: sy / list.length };
    };
    const rawAirCenter = getGroupCenter(
        (Array.isArray(corridor.airNozzleProps) && corridor.airNozzleProps.length)
            ? corridor.airNozzleProps
            : props.filter(p => p.type === 'buffer_decon_air_n' || p.type === 'buffer_decon_air_s')
    );
    const rawLiqCenter = getGroupCenter(
        (Array.isArray(corridor.liquidNozzleProps) && corridor.liquidNozzleProps.length)
            ? corridor.liquidNozzleProps
            : props.filter(p => p.type === 'buffer_decon_liquid_n' || p.type === 'buffer_decon_liquid_s')
    );

    const hasSideDoorway = !!corridor.doorwayThresholdLocal;
    let thS = 0;
    let thH = 14;
    let rawMidWaitPt;
    let rawDressingEntryPt;
    if (hasSideDoorway) {
        const th = corridor.doorwayThresholdLocal;
        thS = th.x + th.w * 0.5 + halfL;
        thH = th.h || 14;
        rawMidWaitPt = unproj(thS, halfW + thH + 40);
        rawDressingEntryPt = unproj(thS, 0);
    } else {
        rawMidWaitPt = unproj(-40, 0);
        rawDressingEntryPt = unproj(45, 0);
    }
    const rawWestWaitPt = unproj(len + 50, 0);
    const rawMidSafePt = hasSideDoorway ? unproj(thS, halfW + thH + 48) : unproj(-55, 0);
    const rawWestSafePt = unproj(len + 65, 0);
    const sNozzleMid = (rawAirCenter && rawLiqCenter)
        ? (project(rawAirCenter.x, rawAirCenter.y).s + project(rawLiqCenter.x, rawLiqCenter.y).s) * 0.5
        : (sDoor1 + sDoor2) * 0.5;
    const rawNozzleMidPt = unproj(sNozzleMid, 0);

    // 关联对应重型自动门（通道 1 西上门 / 通道 2 西下门）
    if (!corridor._heavyDoor) {
        let bestHd = null;
        let bestHdDist = Infinity;
        for (let i = 0; i < props.length; i++) {
            const p = props[i];
            if (!p || p.type !== 'heavy_auto_door') continue;
            const d = Math.hypot((p.cx || 0) - rawMidWaitPt.x, (p.cy || 0) - rawMidWaitPt.y);
            if (d < bestHdDist) {
                bestHdDist = d;
                bestHd = p;
            }
        }
        if (bestHd && bestHdDist < 180) corridor._heavyDoor = bestHd;
    }
    const heavyDoor = corridor._heavyDoor || null;

    // 校验各航点必须落在空地上（排除处于门洞中的动态门体，不卡静墙）
    const ensureClearCorridorPt = (pt) => {
        if (!pt || typeof checkEnemyWallCollision !== 'function') return pt;
        if (!checkEnemyWallCollision(pt.x, pt.y, 12)) return pt;
        const doors = [door1, door2, heavyDoor].filter(Boolean);
        const saved = doors.map(d => d.noCollision);
        for (let i = 0; i < doors.length; i++) doors[i].noCollision = true;
        const blockedByStatic = checkEnemyWallCollision(pt.x, pt.y, 12);
        let out = pt;
        if (blockedByStatic) {
            let found = false;
            for (let r = 6; r <= 30 && !found; r += 6) {
                for (let k = 0; k < 8; k++) {
                    const ang = (k * Math.PI) / 4;
                    const tx = pt.x + Math.cos(ang) * r;
                    const ty = pt.y + Math.sin(ang) * r;
                    if (!checkEnemyWallCollision(tx, ty, 12)) {
                        out = { x: tx, y: ty };
                        found = true;
                        break;
                    }
                }
            }
        }
        for (let i = 0; i < doors.length; i++) doors[i].noCollision = saved[i];
        return out;
    };

    const airCenter = ensureClearCorridorPt(rawAirCenter);
    const liqCenter = ensureClearCorridorPt(rawLiqCenter);
    const nozzleMidPt = ensureClearCorridorPt(rawNozzleMidPt);
    const midWaitPt = ensureClearCorridorPt(rawMidWaitPt);
    const dressingEntryPt = ensureClearCorridorPt(rawDressingEntryPt);
    const westWaitPt = ensureClearCorridorPt(rawWestWaitPt);
    const midSafePt = ensureClearCorridorPt(rawMidSafePt);
    const westSafePt = ensureClearCorridorPt(rawWestSafePt);
    const door1Pt = { x: door1.cx, y: door1.cy };
    const door2Pt = { x: door2.cx, y: door2.cy };
    const centralMouthPt = (hasSideDoorway && heavyDoor)
        ? { x: heavyDoor.cx, y: heavyDoor.cy }
        : unproj(0, 0);
    const westMouthPt = unproj(len, 0);

    const inFloor = (px, py) => {
        const pr = project(px, py);
        if (Array.isArray(corridor.floorClipLocal) && corridor.floorClipLocal.length >= 3) {
            return l8PointInPoly2D(pr.s - halfL, pr.w, corridor.floorClipLocal);
        }
        return pr.s >= 0 && pr.s <= len && Math.abs(pr.w) <= halfW;
    };

    return {
        corridor, door1, door2, heavyDoor, len, wid, halfL, halfW, cosA, sinA,
        project, unproj, sDoor1, sDoor2, airCenter, liqCenter, nozzleMidPt,
        door1Pt, door2Pt, centralMouthPt, westMouthPt,
        hasSideDoorway, thS, thH, midWaitPt, dressingEntryPt, westWaitPt, midSafePt, westSafePt, inFloor
    };
}

function getL8RoomSide(x, y) {
    if (typeof props !== 'undefined' && Array.isArray(props)) {
        for (let i = 0; i < props.length; i++) {
            const p = props[i];
            if (!p || p.type !== 'buffer_corridor_system') continue;
            const g = getL8CorridorGeom(p);
            if (!g) continue;
            const pr = g.project(x, y);
            if (g.inFloor(x, y)) {
                if (pr.s < g.sDoor1) return 'central';
                if (pr.s > g.sDoor2) return 'west';
                return 'decon';
            }
            if (g.hasSideDoorway && Math.abs(pr.s - g.thS) <= 64 && pr.w >= 0 && pr.w <= g.halfW + g.thH + 8) {
                return 'central';
            }
            if (!g.hasSideDoorway && Math.abs(pr.w) <= g.halfW + 4 && pr.s >= -32 && pr.s < g.sDoor1) {
                return 'central';
            }
        }
    }
    return l8PointInPoly2D(x, y, L8_WEST_ROOM_POLY) ? 'west' : 'central';
}

function isPointNearAnyL8CorridorMouth(px, py, threshold = 100) {
    if (typeof props === 'undefined' || !Array.isArray(props)) return false;
    for (let i = 0; i < props.length; i++) {
        const p = props[i];
        if (!p || p.type !== 'buffer_corridor_system') continue;
        const g = getL8CorridorGeom(p);
        if (!g) continue;
        if (Math.hypot(px - g.centralMouthPt.x, py - g.centralMouthPt.y) < threshold) return true;
        if (Math.hypot(px - g.westMouthPt.x, py - g.westMouthPt.y) < threshold) return true;
    }
    return false;
}

function l8RoomWaypointIndices(roomSide) {
    if (typeof waypoints === 'undefined' || !waypoints || waypoints.length === 0) return [];
    const strict = [];
    const relaxed = [];
    for (let i = 0; i < waypoints.length; i++) {
        const w = waypoints[i];
        if (!w) continue;
        const inWest = l8PointInPoly2D(w.x, w.y, L8_WEST_ROOM_POLY);
        if (roomSide === 'west') {
            if (!inWest) continue;
            relaxed.push(i);
            if (!isPointNearAnyL8CorridorMouth(w.x, w.y, 100)) strict.push(i);
        } else {
            if (inWest || w.x < 1055 || w.x > 2145) continue;
            relaxed.push(i);
            if (!isPointNearAnyL8CorridorMouth(w.x, w.y, 100)) strict.push(i);
        }
    }
    return strict.length > 0 ? strict : relaxed;
}

function randomL8RoomWaypoint(roomSide) {
    const list = l8RoomWaypointIndices(roomSide);
    return list.length > 0 ? list[Math.floor(Math.random() * list.length)] : 0;
}

function buildL8CorridorWaypoints(corridor, dir) {
    const g = getL8CorridorGeom(corridor);
    if (!g) return [];
    const airPt = g.airCenter || g.nozzleMidPt;
    const liqPt = g.liqCenter || g.nozzleMidPt;
    const outboundPts = [
        { x: g.midWaitPt.x, y: g.midWaitPt.y, role: 'waitIn' },
        { x: g.dressingEntryPt.x, y: g.dressingEntryPt.y, role: 'dress' },
        { x: g.door1Pt.x, y: g.door1Pt.y, role: 'door1' },
        { x: airPt.x, y: airPt.y, role: 'air' },
        { x: liqPt.x, y: liqPt.y, role: 'liq' },
        { x: g.door2Pt.x, y: g.door2Pt.y, role: 'door2' },
        { x: g.westWaitPt.x, y: g.westWaitPt.y, role: 'waitOut' }
    ];
    if (dir === 'inbound') {
        const rev = outboundPts.slice().reverse().map(p => ({ x: p.x, y: p.y, role: p.role }));
        rev[0].role = 'waitIn';
        rev[rev.length - 1].role = 'waitOut';
        return rev;
    }
    return outboundPts;
}

function canStartL8CorridorRun(e, corridor, dir) {
    if (!e || !corridor) return false;
    if (corridor.stage && corridor.stage !== 'idle') return false;
    if (getPlayerL8Corridor()) return false;
    const g = getL8CorridorGeom(corridor);
    if (!g) return false;
    // 玩家离该通道口 < 150px 时不开始过；通道管内有玩家时也不开始过
    if (typeof player !== 'undefined' && player) {
        if (isPointInL8CorridorTube(corridor, player.x, player.y)) return false;
        const dCentral = Math.hypot(player.x - g.centralMouthPt.x, player.y - g.centralMouthPt.y);
        const dWest = Math.hypot(player.x - g.westMouthPt.x, player.y - g.westMouthPt.y);
        if (dCentral < 150 || dWest < 150) return false;
    }
    // 每条通道管内同一时间最多一只巡逻敌
    if (typeof enemies !== 'undefined' && Array.isArray(enemies)) {
        for (let i = 0; i < enemies.length; i++) {
            const other = enemies[i];
            if (!other || other === e || other.hp <= 0) continue;
            if (isPointInL8CorridorTube(corridor, other.x, other.y)) return false;
            if (other.corridorRun && other.corridorRun.corridorId === corridor.id && (other.corridorRun.enteredTube || other.corridorRun.stepIndex >= 1)) {
                return false;
            }
        }
    }
    return true;
}

// 智能巡逻航点选择 (带距离防抖与冰湖防误入逻辑)
function selectNextWaypoint(e) {
    if (typeof waypoints === 'undefined' || !waypoints || waypoints.length === 0) return;
    if (waypoints.length === 1) {
        e.targetWaypoint = 0;
        return;
    }

    // 2026-11-09：L7 固定只在中间房间巡逻——候选航点只取中间房间（x 1055~2145），不往两边空房间跑
    // 2026-12-09 移植：L7 有了西侧房，改按房间（homeRoom/currentRoom）取航点，与 L8 同一套；中间房间仍只取中间航点
    const curLvlId = (typeof getCurrentLevelId === 'function') ? getCurrentLevelId() : '';
    const isL7 = (curLvlId === 'level7_lab');
    const isL8 = (curLvlId === 'level7_test' || curLvlId === 'level7_lab');
    const l7MidSet = isL7 ? new Set(l7MiddleRoomWaypointIndices()) : null;
    const l8RoomSet = isL8 ? new Set(l8RoomWaypointIndices(e.currentRoom || e.homeRoom || (e.isWhite ? 'west' : 'central'))) : null;
    const allowedSet = l8RoomSet || l7MidSet;
    
    const currInIce = typeof isEntityInIceLake === 'function' ? isEntityInIceLake(e.x, e.y) : false;
    
    // 记录航点历史与上一次出站航点，彻底杜绝两航点间 A -> B -> A 循环乒乓徘徊
    if (!e.visitedWaypoints) e.visitedWaypoints = [];
    if (e.targetWaypoint !== undefined && !e.visitedWaypoints.includes(e.targetWaypoint)) {
        e.visitedWaypoints.push(e.targetWaypoint);
        if (e.visitedWaypoints.length > 3) e.visitedWaypoints.shift();
    }
    e.lastWaypoint = e.targetWaypoint;

    const visibleCandidates = [];
    const nonIceCandidates = [];
    const freshCandidates = [];
    
    for (let i = 0; i < waypoints.length; i++) {
        if (i === e.targetWaypoint) continue;
        if (allowedSet && !allowedSet.has(i)) continue;
        const d = Math.hypot(waypoints[i].x - e.x, waypoints[i].y - e.y);
        if (d > 28 && canSee(e.x, e.y, waypoints[i].x, waypoints[i].y)) {
            visibleCandidates.push(i);
            const inIce = typeof isEntityInIceLake === 'function' && isEntityInIceLake(waypoints[i].x, waypoints[i].y);
            if (!inIce) {
                nonIceCandidates.push(i);
            }
            if (!e.visitedWaypoints.includes(i)) {
                freshCandidates.push(i);
            }
        }
    }
    
    const freshNonIce = freshCandidates.filter(idx => typeof isEntityInIceLake !== 'function' || !isEntityInIceLake(waypoints[idx].x, waypoints[idx].y));
    
    // Level 0 分区域巡逻偏好：敌人优先在其驻防区域内进行常态巡逻
    if (e.homeSector) {
        const sectorCandidates = freshNonIce.filter(idx => waypoints[idx].sector === e.homeSector);
        if (sectorCandidates.length > 0) {
            e.targetWaypoint = sectorCandidates[Math.floor(Math.random() * sectorCandidates.length)];
            e.waypointPauseTimer = 22;
            e.stuckFrames = 0;
            e.navBiasTimer = 0;
            return;
        }
        const anySectorCandidates = visibleCandidates.filter(idx => waypoints[idx].sector === e.homeSector);
        if (anySectorCandidates.length > 0) {
            e.targetWaypoint = anySectorCandidates[Math.floor(Math.random() * anySectorCandidates.length)];
            e.waypointPauseTimer = 22;
            e.stuckFrames = 0;
            e.navBiasTimer = 0;
            return;
        }
    }
    
    if (currInIce && nonIceCandidates.length > 0) {
        const pool = freshNonIce.length > 0 ? freshNonIce : nonIceCandidates;
        e.targetWaypoint = pool[Math.floor(Math.random() * pool.length)];
    } else if (freshNonIce.length > 0) {
        e.targetWaypoint = freshNonIce[Math.floor(Math.random() * freshNonIce.length)];
    } else if (freshCandidates.length > 0) {
        e.targetWaypoint = freshCandidates[Math.floor(Math.random() * freshCandidates.length)];
    } else if (nonIceCandidates.length > 0) {
        const notLast = nonIceCandidates.filter(idx => idx !== e.lastWaypoint);
        const pool = notLast.length > 0 ? notLast : nonIceCandidates;
        e.targetWaypoint = pool[Math.floor(Math.random() * pool.length)];
    } else if (visibleCandidates.length > 0) {
        const notLast = visibleCandidates.filter(idx => idx !== e.lastWaypoint);
        const pool = notLast.length > 0 ? notLast : visibleCandidates;
        e.targetWaypoint = pool[Math.floor(Math.random() * pool.length)];
    } else {
        const fallbackPool = allowedSet ? Array.from(allowedSet) : null;
        let bestIdx = (fallbackPool && fallbackPool.length > 0) ? fallbackPool[0] : ((e.targetWaypoint + 1) % waypoints.length);
        let bestDist = Infinity;
        for (let i = 0; i < waypoints.length; i++) {
            if (allowedSet && !allowedSet.has(i)) continue;
            const poolLen = fallbackPool ? fallbackPool.length : waypoints.length;
            if (i === e.targetWaypoint || (i === e.lastWaypoint && poolLen > 2)) continue;
            const d = Math.hypot(waypoints[i].x - e.x, waypoints[i].y - e.y);
            if (d < bestDist && d > 20) {
                bestDist = d;
                bestIdx = i;
            }
        }
        e.targetWaypoint = bestIdx;
    }

    e.waypointPauseTimer = 22; // 到达航点后自然稍作停留 22 帧观察，禁止即刻掉头抽搐
    e.stuckFrames = 0;
    e.navBiasTimer = 0;
}

// 干扰者 (Jammer) 盲区触发函数
function triggerJammerBlind(jammer, reason = 'triggered') {
    if (!jammer || !jammer.isJammer || jammer.hp <= 0) return;
    if (jammer.jammerBlindActive || (jammer.jammerBlindCooldown && jammer.jammerBlindCooldown > 0)) return;
    
    jammer.jammerBlindActive = true;
    jammer.jammerZoneX = jammer.x;
    jammer.jammerZoneY = jammer.y;
    jammer.jammerBlindDuration = 540; // 持续 9 秒
    jammer.jammerBlindCooldown = 360; // 冷却 6 秒
    
    // 发动盲区时立刻设定烟雾内战术闪避航向，绝不傻站中心
    jammer.jammerEvadeAngle = Math.random() * Math.PI * 2;
    jammer.jammerEvadeBurst = 30; // 30 帧战术闪避爆发加速
    jammer.jammerEvadeTimer = 60;
    
    if (typeof createExplosion === 'function') {
        createExplosion(jammer.x, jammer.y, 16, '#C084FC');
    }
    if (reason === 'damage') {
        if (typeof addLog === 'function') addLog("⚠️ 干扰者遭受攻击，紧急发动盲区并战术变轨闪避！");
    } else if (reason === 'proximity') {
        if (typeof addLog === 'function') addLog("⚠️ 诱敌深入！干扰者近身瞬间引爆盲区！");
    }
}

// V7（2026-11-10）：L7 特种兵盲区诱捕——只在玩家近身时触发（无受击/开场触发），翡翠色；
// 与干扰者盲区共用同一套字段（jammerBlind*）与判定（inJammerBlindZone），颜色与文案单独走翡翠。
function triggerSpecialBlind(enemy, reason = 'proximity') {
    if (!enemy || !enemy.isSpecial || enemy.hp <= 0) return;
    if (enemy.jammerBlindActive || (enemy.jammerBlindCooldown && enemy.jammerBlindCooldown > 0)) return;

    enemy.jammerBlindActive = true;
    enemy.jammerZoneX = enemy.x;
    enemy.jammerZoneY = enemy.y;
    enemy.jammerBlindDuration = 540; // 持续 9 秒
    enemy.jammerBlindCooldown = 360; // 冷却 6 秒

    enemy.jammerEvadeAngle = Math.random() * Math.PI * 2;
    enemy.jammerEvadeBurst = 30;
    enemy.jammerEvadeTimer = 60;

    if (typeof createExplosion === 'function') {
        createExplosion(enemy.x, enemy.y, 16, '#10b981');
    }
    if (reason === 'proximity') {
        if (typeof addLog === 'function') addLog("⚠️ 诱捕！特种兵近身瞬间引爆盲区！");
    }
}

// V7（2026-11-10）：特种兵的干扰区——玩家在框内无法发动自己的盲区
const SPECIAL_NOBLIND_RADIUS = 200;
function isPlayerInSpecialNoBlindCircle() {
    if (typeof enemies === 'undefined' || !enemies || typeof player === 'undefined' || !player) return null;
    for (let i = 0; i < enemies.length; i++) {
        const en = enemies[i];
        if (en && en.hp > 0 && en.isSpecial) {
            const d = Math.hypot(player.x - en.x, player.y - en.y);
            if (d <= SPECIAL_NOBLIND_RADIUS) return en;
        }
    }
    return null;
}

// V7（2026-11-10）：敌方手雷 UI——屏幕内在手雷上方显示倒计时，屏幕外在屏幕边缘画箭头指方向 + 秒数
function drawEnemyGrenadeIndicator(g) {
    if (!g || typeof ctx === 'undefined' || !ctx) return;
    // V8：引信落地后才开始计时，飞行中不显示倒计时
    if (!g.landed) return;
    const camX = window.cameraX || 0;
    const camY = window.cameraY || 0;
    const vw = (typeof width !== 'undefined' && width) ? width : 1200;
    const vh = (typeof height !== 'undefined' && height) ? height : 720;
    const sx = g.x - camX;
    const sy = g.y - camY;
    const secLeft = Math.max(0, ((g.fuse === undefined ? 60 : g.fuse) / 60)).toFixed(1);
    ctx.save();
    ctx.textAlign = 'center';
    if (sx >= 0 && sx <= vw && sy >= 0 && sy <= vh) {
        // 屏幕内：手雷上方画倒计时
        ctx.font = 'bold 13px monospace';
        ctx.fillStyle = 'rgba(255,102,0,0.95)'; // V9：橙色，与手雷本体同色
        ctx.fillText('GRENADE ' + secLeft + 's', g.x, g.y - 14);
    } else {
        // 屏幕外：夹到屏幕边缘，画箭头指方向 + 秒数
        const margin = 30;
        const cx = vw / 2, cy = vh / 2;
        const ang = Math.atan2(sy - cy, sx - cx);
        // V16：修正箭头位置——之前用 vw/2 与 vh/2 分别缩放 x/y，点不在中心到手雷的射线上（宽屏时 x 被拉得更远），箭头看起来歪；
        // 改为射线与屏幕矩形求交，箭头落在中心到手雷的连线上，正好指向手雷
        const dx = sx - cx;
        const dy = sy - cy;
        let t = Infinity;
        if (dx > 0) t = Math.min(t, (vw - margin - cx) / dx);
        else if (dx < 0) t = Math.min(t, (margin - cx) / dx);
        if (dy > 0) t = Math.min(t, (vh - margin - cy) / dy);
        else if (dy < 0) t = Math.min(t, (margin - cy) / dy);
        if (!isFinite(t)) t = 0;
        const ex = cx + dx * t;
        const ey = cy + dy * t;
        const wx = camX + ex, wy = camY + ey;
        ctx.translate(wx, wy);
        ctx.rotate(ang);
        ctx.fillStyle = 'rgba(255,102,0,0.95)'; // V9：橙色，与手雷本体同色
        ctx.beginPath();
        ctx.moveTo(14, 0); ctx.lineTo(-8, -9); ctx.lineTo(-4, 0); ctx.lineTo(-8, 9); ctx.closePath(); ctx.fill();
        ctx.rotate(-ang);
        ctx.font = 'bold 12px monospace';
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        ctx.fillText(secLeft + 's', 0, -16);
    }
    ctx.restore();
}

function checkLineObstacleIntersection(x1, y1, x2, y2) {
    // 2026-11-09：L7 临时——全部道具都挡子弹（闭合时）；其他关卡仍只挡玻璃门
    const isL7 = (typeof getCurrentLevelId === 'function') && (getCurrentLevelId() === 'level7_lab');
    const minX = Math.min(x1, x2);
    const maxX = Math.max(x1, x2);
    const minY = Math.min(y1, y2);
    const maxY = Math.max(y1, y2);

    let nearestObs = null;
    let minIntersectDistSq = Infinity;

    const checkDist = (obs, cx, cy) => {
        const dSq = (cx - x1) * (cx - x1) + (cy - y1) * (cy - y1);
        if (dSq < minIntersectDistSq) {
            minIntersectDistSq = dSq;
            nearestObs = obs;
        }
    };

    for (let obs of obstacles) {
        if (obs.type === 'pool' || obs.type === 'lava' || obs.type === 'ice_lake' || obs.type === 'ice') continue;
        // 2026-11-02：子弹只被三种墙体（实体墙/矮墙/玻璃）阻挡，其他障碍物直接越过
        if (obs.type !== 'solid' && obs.type !== 'low_wall' && obs.type !== 'glass' && obs.type !== 'wall') continue;
        const bb = ensureObstacleBBox(obs);
        if (bb.maxX < minX || bb.minX > maxX || bb.maxY < minY || bb.minY > maxY) {
            continue;
        }
        let hit = false;
        if (obs.points && Array.isArray(obs.points)) {
            hit = lineIntersectsPolygon(x1, y1, x2, y2, obs.points);
        } else if (obs.circle) {
            hit = lineIntersectsCircle(x1, y1, x2, y2, obs.circle);
        } else if (obs.arc) {
            if (!obs._polyCache) obs._polyCache = arcToPolygon(obs.arc);
            hit = lineIntersectsPolygon(x1, y1, x2, y2, obs._polyCache);
        } else if (obs.x !== undefined && obs.w !== undefined && obs.h !== undefined) {
            hit = lineIntersectsRect(x1, y1, x2, y2, obs);
        }

        if (hit) {
            const cx = bb.minX + (bb.maxX - bb.minX) * 0.5;
            const cy = bb.minY + (bb.maxY - bb.minY) * 0.5;
            checkDist(obs, cx, cy);
        }
    }

    if (typeof props !== 'undefined' && Array.isArray(props)) {
        for (let p of props) {
            if (p.noCollision || (p.openProgress !== undefined && p.openProgress > 0.4)) continue;
            // 2026-11-02：子弹只被玻璃门阻挡，其他道具直接越过
            // 2026-11-09：L7 临时——全部道具都挡子弹（闭合时）
            const _isGlassProp = (p.type === 'glass' || p.type === 'auto_glass_door' || p.type === 'glass_sliding_door' || (p.label && (p.label.includes('AUTO GLASS DOOR') || p.label.includes('AUTO GATE') || p.label.includes('GLASS'))));
            // 2026-11-09 重组 V2：圆形控制台为玻璃墙特性（子弹穿过、伤害衰减、碎玻璃效果），全关卡按类型识别
            const _isGlassPod = (p.type === 'circular_pod_workstation');
            if (!isL7 && !_isGlassProp && !_isGlassPod) continue;
            if (p.points && Array.isArray(p.points)) {
                if (lineIntersectsPolygon(x1, y1, x2, y2, p.points)) {
                    const cx = p.x || (p.points[0] ? p.points[0].x : x1);
                    const cy = p.y || (p.points[0] ? p.points[0].y : y1);
                    // 2026-11-09 重组 V2：圆形控制台报为玻璃，子弹循环按玻璃处理（穿过、伤害 ×0.7、青色碎玻璃爆点）
                    checkDist(_isGlassPod ? { ...p, type: 'glass' } : p, cx, cy);
                }
            } else if (p.w && p.h) {
                if (p.x + p.w < minX || p.x > maxX || p.y + p.h < minY || p.y > maxY) continue;
                if (lineIntersectsRect(x1, y1, x2, y2, p)) {
                    const isGlassDoor = (p.type === 'auto_glass_door' || p.type === 'glass_sliding_door' || (p.label && (p.label.includes('AUTO GLASS DOOR') || p.label.includes('AUTO GATE'))));
                    checkDist({ ...p, type: isGlassDoor ? 'glass' : (p.type || 'prop') }, p.x + p.w * 0.5, p.y + p.h * 0.5);
                }
            }
        }
    }
    return nearestObs;
}

function getLineObstacleEntryParam(x1, y1, x2, y2, obs) {
    if (!obs) return Infinity;
    const dx = x2 - x1;
    const dy = y2 - y1;
    if (obs.points && Array.isArray(obs.points)) {
        const poly = obs.points;
        if (poly.length < 3) return Infinity;
        if (isPointInPolygon(x1, y1, poly)) return 0;
        let bestT = Infinity;
        for (let i = 0; i < poly.length; i++) {
            const p1 = poly[i];
            const p2 = poly[(i + 1) % poly.length];
            const x3 = p1.x, y3 = p1.y, x4 = p2.x, y4 = p2.y;
            const denom = (y4 - y3) * dx - (x4 - x3) * dy;
            if (denom === 0) continue;
            const ua = ((x4 - x3) * (y1 - y3) - (y4 - y3) * (x1 - x3)) / denom;
            const ub = (dx * (y1 - y3) - dy * (x1 - x3)) / denom;
            if (ua >= 0 && ua <= 1 && ub >= 0 && ub <= 1 && ua < bestT) {
                bestT = ua;
            }
        }
        return bestT;
    }
    if (obs.arc) {
        if (!obs._polyCache) obs._polyCache = arcToPolygon(obs.arc);
        const poly = obs._polyCache;
        if (!poly || poly.length < 3) return Infinity;
        if (isPointInPolygon(x1, y1, poly)) return 0;
        let bestT = Infinity;
        for (let i = 0; i < poly.length; i++) {
            const p1 = poly[i];
            const p2 = poly[(i + 1) % poly.length];
            const x3 = p1.x, y3 = p1.y, x4 = p2.x, y4 = p2.y;
            const denom = (y4 - y3) * dx - (x4 - x3) * dy;
            if (denom === 0) continue;
            const ua = ((x4 - x3) * (y1 - y3) - (y4 - y3) * (x1 - x3)) / denom;
            const ub = (dx * (y1 - y3) - dy * (x1 - x3)) / denom;
            if (ua >= 0 && ua <= 1 && ub >= 0 && ub <= 1 && ua < bestT) {
                bestT = ua;
            }
        }
        return bestT;
    }
    if (obs.circle) {
        const fx = x1 - obs.circle.cx, fy = y1 - obs.circle.cy;
        const rSq = obs.circle.radius * obs.circle.radius;
        if (fx * fx + fy * fy <= rSq) return 0;
        const a = dx * dx + dy * dy;
        if (a === 0) return Infinity;
        const b = 2 * (fx * dx + fy * dy);
        const c = fx * fx + fy * fy - rSq;
        let disc = b * b - 4 * a * c;
        if (disc < 0) return Infinity;
        disc = Math.sqrt(disc);
        const t1 = (-b - disc) / (2 * a);
        const t2 = (-b + disc) / (2 * a);
        if (t1 >= 0 && t1 <= 1) return t1;
        if (t2 >= 0 && t2 <= 1) return t2;
        return Infinity;
    }
    if (obs.x !== undefined && obs.w !== undefined && obs.h !== undefined) {
        const rx = obs.x, ry = obs.y, rw = obs.w, rh = obs.h;
        if (x1 >= rx && x1 <= rx + rw && y1 >= ry && y1 <= ry + rh) return 0;
        let tMin = 0, tMax = 1;
        if (Math.abs(dx) < 1e-9) {
            if (x1 < rx || x1 > rx + rw) return Infinity;
        } else {
            let t0 = (rx - x1) / dx;
            let t1 = (rx + rw - x1) / dx;
            if (dx < 0) { const tmp = t0; t0 = t1; t1 = tmp; }
            tMin = Math.max(tMin, t0);
            tMax = Math.min(tMax, t1);
            if (tMin > tMax) return Infinity;
        }
        if (Math.abs(dy) < 1e-9) {
            if (y1 < ry || y1 > ry + rh) return Infinity;
        } else {
            let t0 = (ry - y1) / dy;
            let t1 = (ry + rh - y1) / dy;
            if (dy < 0) { const tmp = t0; t0 = t1; t1 = tmp; }
            tMin = Math.max(tMin, t0);
            tMax = Math.min(tMax, t1);
            if (tMin > tMax) return Infinity;
        }
        return (tMin <= tMax && tMin <= 1) ? tMin : Infinity;
    }
    return Infinity;
}

function traceBulletObstacles(x1, y1, x2, y2) {
    const isL7 = (typeof getCurrentLevelId === 'function') && (getCurrentLevelId() === 'level7_lab');
    const minX = Math.min(x1, x2);
    const maxX = Math.max(x1, x2);
    const minY = Math.min(y1, y2);
    const maxY = Math.max(y1, y2);

    let solidHit = null;
    const glassHits = [];

    for (let obs of obstacles) {
        if (obs.type === 'pool' || obs.type === 'lava' || obs.type === 'ice_lake' || obs.type === 'ice') continue;
        if (obs.type !== 'solid' && obs.type !== 'low_wall' && obs.type !== 'glass' && obs.type !== 'wall') continue;
        const bb = ensureObstacleBBox(obs);
        if (bb.maxX < minX || bb.minX > maxX || bb.maxY < minY || bb.minY > maxY) continue;
        const t = getLineObstacleEntryParam(x1, y1, x2, y2, obs);
        if (t <= 1) {
            if (obs.type === 'glass') {
                glassHits.push({ obs, t });
            } else if (!solidHit || t < solidHit.t) {
                solidHit = { obs, t };
            }
        }
    }

    if (typeof props !== 'undefined' && Array.isArray(props)) {
        for (let p of props) {
            if (p.noCollision || (p.openProgress !== undefined && p.openProgress > 0.4)) continue;
            const _isGlassProp = (p.type === 'glass' || p.type === 'auto_glass_door' || p.type === 'glass_sliding_door' || (p.label && (p.label.includes('AUTO GLASS DOOR') || p.label.includes('AUTO GATE') || p.label.includes('GLASS'))));
            const _isGlassPod = (p.type === 'circular_pod_workstation');
            if (!isL7 && !_isGlassProp && !_isGlassPod) continue;
            if (p.points && Array.isArray(p.points)) {
                const t = getLineObstacleEntryParam(x1, y1, x2, y2, p);
                if (t <= 1) {
                    if (_isGlassPod || _isGlassProp) {
                        glassHits.push({ obs: _isGlassPod ? { ...p, type: 'glass' } : p, t });
                    } else if (!solidHit || t < solidHit.t) {
                        solidHit = { obs: p, t };
                    }
                }
            } else if (p.w && p.h) {
                if (p.x + p.w < minX || p.x > maxX || p.y + p.h < minY || p.y > maxY) continue;
                const t = getLineObstacleEntryParam(x1, y1, x2, y2, p);
                if (t <= 1) {
                    const isGlassDoor = (p.type === 'auto_glass_door' || p.type === 'glass_sliding_door' || (p.label && (p.label.includes('AUTO GLASS DOOR') || p.label.includes('AUTO GATE'))));
                    if (isGlassDoor || p.type === 'glass') {
                        glassHits.push({ obs: { ...p, type: 'glass' }, t });
                    } else if (!solidHit || t < solidHit.t) {
                        solidHit = { obs: { ...p, type: p.type || 'prop' }, t };
                    }
                }
            }
        }
    }

    if (glassHits.length > 1) {
        glassHits.sort((a, b) => a.t - b.t);
    }
    return { solidHit, glassHits };
}

function lineIntersectsRect(x1, y1, x2, y2, rect) {
    const rx = rect.x, ry = rect.y, rw = rect.w, rh = rect.h;
    // Check if either endpoint is inside the rect
    if (x1 >= rx && x1 <= rx + rw && y1 >= ry && y1 <= ry + rh) return true;
    if (x2 >= rx && x2 <= rx + rw && y2 >= ry && y2 <= ry + rh) return true;

    // Check intersection with all 4 rectangle edges
    if (lineIntersectsLine(x1, y1, x2, y2, rx, ry, rx + rw, ry)) return true;
    if (lineIntersectsLine(x1, y1, x2, y2, rx + rw, ry, rx + rw, ry + rh)) return true;
    if (lineIntersectsLine(x1, y1, x2, y2, rx + rw, ry + rh, rx, ry + rh)) return true;
    if (lineIntersectsLine(x1, y1, x2, y2, rx, ry, rx, ry + rh)) return true;

    return false;
}

function lineIntersectsLine(x1, y1, x2, y2, x3, y3, x4, y4) {
    const denom = (y4 - y3) * (x2 - x1) - (x4 - x3) * (y2 - y1);
    if (denom === 0) return false;
    const ua = ((x4 - x3) * (y1 - y3) - (y4 - y3) * (x1 - x3)) / denom;
    const ub = ((x2 - x1) * (y1 - y3) - (y2 - y1) * (x1 - x3)) / denom;
    return (ua >= 0 && ua <= 1 && ub >= 0 && ub <= 1);
}

function canSee(fromX, fromY, toX, toY) {
    const minX = Math.min(fromX, toX);
    const maxX = Math.max(fromX, toX);
    const minY = Math.min(fromY, toY);
    const maxY = Math.max(fromY, toY);
    
    for (let obs of obstacles) {
        if (obs.type === 'pool' || obs.type === 'lava' || obs.type === 'ice_lake' || obs.type === 'ice') continue;
        const bb = ensureObstacleBBox(obs);
        if (bb.maxX < minX || bb.minX > maxX || bb.maxY < minY || bb.minY > maxY) {
            continue;
        }
        if (obs.points && Array.isArray(obs.points)) {
            if (lineIntersectsPolygon(fromX, fromY, toX, toY, obs.points)) return false;
        } else if (obs.arc) {
            if (!obs._polyCache) obs._polyCache = arcToPolygon(obs.arc);
            if (lineIntersectsPolygon(fromX, fromY, toX, toY, obs._polyCache)) return false;
        } else {
            if (lineIntersectsRect(fromX, fromY, toX, toY, obs)) return false;
        }
    }

    if (typeof props !== 'undefined' && Array.isArray(props)) {
        for (let p of props) {
            const isHeavyDoor = (p.type === 'heavy_auto_door' || (p.label && (p.label.includes('HEAVY AUTO DOOR') || p.label.includes('FIREPROOF') || p.label.includes('HEAVY DOOR'))));
            if (isHeavyDoor && (p.openProgress === undefined || p.openProgress <= 0.4)) {
                if (p.points && Array.isArray(p.points) && p.points.length >= 3) {
                    if (lineIntersectsPolygon(fromX, fromY, toX, toY, p.points)) return false;
                } else {
                    if (p.x + p.w < minX || p.x > maxX || p.y + p.h < minY || p.y > maxY) continue;
                    if (lineIntersectsRect(fromX, fromY, toX, toY, p)) return false;
                }
            }
        }
    }
    return true;
}

// 2026-11-09 重组 V4：摄像头探测的视线遮挡——用与渲染同一套视线段（墙/桌/L7 家具/闭合重型门）判断，
// 避免“视锥被墙挡住了、光影却还扫到玩家就报警”。canSee 只认墙+重型门，不认 L7 家具，所以这里直接走视线段。
// 2026-11-10 重组 V6：抽成通用 isLineBlockedByVision，玩家看敌人、敌人看玩家、榴弹锁定、近身判定共用；摄像头仍走原名。
function isLineBlockedByVision(fromX, fromY, toX, toY) {
    if (typeof getVisionBlockingSegments !== 'function' || typeof getRayIntersection !== 'function') return false;
    const segments = getVisionBlockingSegments();
    if (!segments || segments.length === 0) return false;
    const minX = Math.min(fromX, toX), maxX = Math.max(fromX, toX);
    const minY = Math.min(fromY, toY), maxY = Math.max(fromY, toY);
    // 2026-11-29：复用模块级 ray/hit 对象，不再每调新建
    _fovRay.x = fromX; _fovRay.y = fromY;
    _fovRay.dx = toX - fromX; _fovRay.dy = toY - fromY;
    for (let j = 0; j < segments.length; j++) {
        const seg = segments[j];
        if (!seg) continue;
        if (seg.maxX < minX || seg.minX > maxX || seg.maxY < minY || seg.minY > maxY) continue;
        const hit = getRayIntersection(_fovRay, seg, _fovHit);
        if (hit && hit.param < 1 - 1e-6) return true;
    }
    return false;
}
function isCameraLineBlocked(fromX, fromY, toX, toY) {
    return isLineBlockedByVision(fromX, fromY, toX, toY);
}

// 2026-11-29 第三轮优化：玩家→敌人的视线段检测每敌每帧只算一次（渲染 inSight 与榴弹锁定共用，
// 同帧、同方向、同端点，结果相同）。update 侧 checkVisible 是敌人→玩家方向，
// isLineBlockedByVision 的端点 param<1-1e-6 判定在反向时不完全对称，故不跨方向共用。
// 2026-11-29 第三轮优化：Jammer 盲区渐变盘与特种兵翡翠环预渲染成 sprite（每帧贴图，
// 替代每帧 createRadialGradient 大面积填充与带 shadowBlur 的描边；
// 脉冲环/时长弧/倒计时文字是动态的，仍每帧画）
const __jammerDiscSprites = {};
function getJammerDiscSprite(isSpecial, rad) {
    const key = (isSpecial ? 'S' : 'J') + '_' + Math.round(rad);
    let spr = __jammerDiscSprites[key];
    if (spr) return spr;
    const pad = 4;
    const size = Math.ceil(rad * 2) + pad * 2;
    const off = document.createElement('canvas');
    off.width = size; off.height = size;
    const octx = off.getContext('2d');
    const cx = size / 2, cy = size / 2;
    const grad = octx.createRadialGradient(cx, cy, rad * 0.1, cx, cy, rad);
    if (isSpecial) {
        grad.addColorStop(0, 'rgba(2, 18, 12, 0.98)');
        grad.addColorStop(0.65, 'rgba(4, 36, 24, 0.95)');
        grad.addColorStop(0.88, 'rgba(6, 60, 40, 0.90)');
        grad.addColorStop(1, 'rgba(16, 120, 80, 0.75)');
    } else {
        grad.addColorStop(0, 'rgba(12, 4, 22, 0.98)');
        grad.addColorStop(0.65, 'rgba(26, 8, 44, 0.95)');
        grad.addColorStop(0.88, 'rgba(48, 14, 80, 0.90)');
        grad.addColorStop(1, 'rgba(74, 20, 120, 0.75)');
    }
    octx.fillStyle = grad;
    octx.beginPath();
    octx.arc(cx, cy, rad, 0, Math.PI * 2);
    octx.fill();
    spr = { canvas: off, half: size / 2 };
    __jammerDiscSprites[key] = spr;
    return spr;
}
let __specialRingSprite = null;
function getSpecialRingSprite() {
    if (__specialRingSprite) return __specialRingSprite;
    const R = SPECIAL_NOBLIND_RADIUS;
    const pad = 16; // 盖住 shadowBlur=8 的外溢
    const size = Math.ceil(R * 2) + pad * 2;
    const off = document.createElement('canvas');
    off.width = size; off.height = size;
    const octx = off.getContext('2d');
    const cx = size / 2, cy = size / 2;
    octx.fillStyle = 'rgba(16, 185, 129, 0.05)';
    octx.beginPath();
    octx.arc(cx, cy, R, 0, Math.PI * 2);
    octx.fill();
    octx.strokeStyle = '#10b981';
    octx.shadowColor = '#059669';
    octx.shadowBlur = 8;
    octx.lineWidth = 2;
    octx.setLineDash([8, 6]);
    octx.beginPath();
    octx.arc(cx, cy, R, 0, Math.PI * 2);
    octx.stroke();
    octx.setLineDash([]);
    __specialRingSprite = { canvas: off, half: size / 2 };
    return __specialRingSprite;
}

function getLosToPlayerCached(e) {
    if (e.__losFrame === currentFrameCount && typeof e.__losToPlayer === 'boolean') return e.__losToPlayer;
    const los = canSee(player.x, player.y, e.x, e.y) && !isLineBlockedByVision(player.x, player.y, e.x, e.y);
    e.__losToPlayer = los;
    e.__losFrame = currentFrameCount;
    return los;
}

function isInFOV(target) {
    if (!target) return false;
    const playerInJammer = (typeof inJammerBlindZone === 'function') ? inJammerBlindZone(player.x, player.y).inZone : false;
    const targetInJammer = (typeof inJammerBlindZone === 'function') ? inJammerBlindZone(target.x, target.y).inZone : false;

    // 玩家如果处于盲区外，无法看穿盲区内的目标，必须深入！
    if (!playerInJammer && targetInJammer) return false;
    if (!playerInJammer && typeof isLineBlockedByJammerZone === 'function' && isLineBlockedByJammerZone(player.x, player.y, target.x, target.y)) return false;

    const effFov = (typeof getPlayerEffectiveFOV === 'function') ? getPlayerEffectiveFOV() : { fov: player.fov, viewDistance: player.viewDistance };
    const dx = target.x - player.x;
    const dy = target.y - player.y;
    const dist = Math.hypot(dx, dy);

    // 1. 超出最大视角距离不可见
    if (dist > effFov.viewDistance) return false;

    // 2. 判断是否在玩家视野弧度扇形内
    const targetAngle = Math.atan2(dy, dx);
    let angleDiff = targetAngle - player.angle;

    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;

    if (Math.abs(angleDiff) > effFov.fov / 2) return false;

    // 3. 检查是否有障碍物遮挡 (利用你原本的 canSee 函数)
    return canSee(player.x, player.y, target.x, target.y);
}

function triggerGlobalAlarm(sourceX, sourceY, customTextZh, customTextEn) {
    if (typeof soundManager !== 'undefined') {
        soundManager.playAlarm();
    }
    const banner = document.getElementById('alarm-banner');
    const isEn = (window.__gameLang === 'en');
    const levelId = (typeof levelManager !== 'undefined' && levelManager.getCurrentLevel) ? levelManager.getCurrentLevel().id : '';

    // =========================================================================
    // LEVEL 0: 分区域警报感知机制 (Sector-Based Infernal Alert System)
    // 寒冰狱前哨 (x: 0~850) | 焦热熔岩走廊 (x: 850~1700) | 深渊祭坛要塞 (x: 1700~2300)
    // =========================================================================
    if (levelId === 'level0_test') {
        if (!window.level0ActiveSectorAlarms) {
            window.level0ActiveSectorAlarms = { 1: 0, 2: 0, 3: 0 };
        }

        const triggerX = (typeof sourceX === 'number' && !isNaN(sourceX)) ? sourceX : (typeof player !== 'undefined' && player ? player.x : 100);
        let sectorId = 1;
        let minAlertX = 0, maxAlertX = 880;

        if (triggerX <= 850) {
            sectorId = 1;
            minAlertX = 0; maxAlertX = 880;
        } else if (triggerX <= 1700) {
            sectorId = 2;
            minAlertX = 820; maxAlertX = 1750;
        } else {
            sectorId = 3;
            minAlertX = 1680; maxAlertX = 2400;
        }

        window.level0ActiveSectorAlarms[sectorId] = 320; // 锁定 320 帧 (约 5.3 秒) 区域警戒

        if (banner) {
            if (customTextZh && customTextEn) {
                banner.innerText = isEn ? customTextEn : customTextZh;
            } else {
                const activeZh = [];
                const activeEn = [];
                if (window.level0ActiveSectorAlarms[1] > 0) { activeZh.push("寒冰狱前哨"); activeEn.push("FROZEN COCYTUS"); }
                if (window.level0ActiveSectorAlarms[2] > 0) { activeZh.push("焦热熔岩走廊"); activeEn.push("MOLTEN CORRIDOR"); }
                if (window.level0ActiveSectorAlarms[3] > 0) { activeZh.push("深渊祭坛要塞"); activeEn.push("ABYSSAL SANCTUM"); }
                
                banner.innerText = isEn 
                    ? `🚨 SECTOR ALARM: [${activeEn.join(' & ')}] ON HIGH ALERT! 🚨` 
                    : `🚨 区域警报: [${activeZh.join(' & ')}] 进入戒备！🚨`;
            }
            banner.style.display = 'block';
        }

        // 仅惊醒该区域（及相邻过渡缓冲带内）的恶魔与三头犬，彻底杜绝全图 15+ 敌人一次性全涌上来掉帧！
        if (typeof enemies !== 'undefined' && Array.isArray(enemies)) {
            enemies.forEach(e => {
                if (e.hp > 0 && e.spawnGraceTimer <= 0) {
                    if (e.x >= minAlertX && e.x <= maxAlertX) {
                        e.alert = true;
                        e.alertCooldown = 320;
                    }
                }
            });
        }
        return;
    }

    if (banner) {
        if (levelId === 'level6_train') {
            banner.innerText = isEn ? "🚨 ARMORED TRAIN ALARM - FULL LOCKDOWN 🚨" : "🚨 装甲列车防务警报 - 全列全面封锁 🚨";
        } else if (levelId === 'level0_test') {
            banner.innerText = isEn ? "🚨 INFERNAL SECTOR ALARM 🚨" : "🚨 地狱区域警戒 🚨";
        } else if (levelId === 'level5_hotel') {
            banner.innerText = isEn ? "🚨 HOTEL SECURITY ALARM - LOBBY ON HIGH ALERT 🚨" : "🚨 酒店安保警报 - 酒店大堂已进入全面戒备 🚨";
        } else if (levelId === 'level3_bank') {
            banner.innerText = isEn ? "🚨 VAULT SECURITY ALARM - BANK IN FULL LOCKDOWN 🚨" : "🚨 金库安全警报 - 中央银行已进入全面封锁 🚨";
        } else if (levelId === 'level2_subway') {
            banner.innerText = isEn ? "🚨 STATION SECURITY ALARM - CENTRAL STATION IN FULL LOCKDOWN 🚨" : "🚨 中央车站安全警报 - 中央车站已进入全面封锁 🚨";
        } else if (levelId === 'level4_yacht') {
            banner.innerText = isEn ? "🚨 VESSEL SECURITY ALARM - YACHT IN FULL LOCKDOWN 🚨" : "🚨 游艇安全警报 - 游艇全舰进入全面封锁 🚨";
        } else if (levelId === 'level7_lab' || levelId === 'level7_test') {
            banner.innerText = isEn ? "🚨 COMMAND CENTER SECURITY ALARM - FACILITY IN FULL LOCKDOWN 🚨" : "🚨 指挥中心安全警报 - 指挥中心已进入全面封锁 🚨";
        } else {
            banner.innerText = isEn ? "🚨 AIRPORT SECURITY ALARM - TERMINAL ON HIGH ALERT 🚨" : "🚨 机场安全警报 - 航站楼全区域戒备 🚨";
        }
        banner.style.display = 'block';
    }
    enemies.forEach(e => {
        if (e.hp > 0 && e.spawnGraceTimer <= 0) {
            e.alert = true;
            e.alertCooldown = 300; 

            // 远离敌人时触发警报：远端车厢外的敌人立即向玩家所在区域包抄围拢，避免跨节长途跋涉
            if (levelId === 'level6_train') {
                const pdx = e.x - player.x;
                if (Math.abs(pdx) > 550) {
                    const flankDir = pdx > 0 ? 1 : -1;
                    const targetX = Math.max(60, Math.min(7140, player.x + flankDir * (340 + Math.random() * 160)));
                    const targetY = (targetX >= 2400 && targetX <= 3600) ? 180 : 120;
                    if (!checkEnemyWallCollision(targetX, targetY, 16)) {
                        e.x = targetX;
                        e.y = targetY;
                        e.angle = Math.atan2(player.y - e.y, player.x - e.x);
                        e.stuckFrames = 0;
                    }
                }
            }
        }
    });
}

function spawnWave() {
    enemies = [];
    const levelId = (typeof levelManager !== 'undefined' && levelManager.getCurrentLevel) ? levelManager.getCurrentLevel().id : '';

    // 2026-11-02：过波重置警报状态——防止"触发警报后过波，在摄像头附近即便没被扫到也被围攻"
    // 摄像头粘性（180帧）> 过波间隔（80帧），不重置会导致新波次敌人出生即被全图警报
    if (typeof cameras !== 'undefined') {
        cameras.forEach(cam => { cam.detecting = false; cam.cooldownTimer = 0; });
    }
    const alarmBanner = document.getElementById('alarm-banner');
    if (alarmBanner) alarmBanner.style.display = 'none';
    if (typeof window.level0ActiveSectorAlarms !== 'undefined') {
        window.level0ActiveSectorAlarms = { 1: 0, 2: 0, 3: 0 };
    }
    if (typeof gateAlarmCooldown !== 'undefined') gateAlarmCooldown = 0;

    if (levelId === 'level0_test') {
        enemies = [];
        let nextEnemyId = 1;
        const getSectorWaypoint = (sec) => {
            if (typeof waypoints === 'undefined' || !waypoints || waypoints.length === 0) return 0;
            const cands = [];
            for (let i = 0; i < waypoints.length; i++) {
                if (waypoints[i].sector === sec) cands.push(i);
            }
            if (cands.length > 0) return cands[Math.floor(Math.random() * cands.length)];
            return Math.floor(Math.random() * waypoints.length);
        };

        // 循序渐进且分区域均匀分布的波次设计 (Progressive & Zoned Hell Spawning)
        // 区域 1: 寒冰狱前哨 (x < 850) | 区域 2: 焦热熔岩走廊 (850~1700) | 区域 3: 深渊祭坛要塞 (x > 1700)
        if (wave <= 1) {
            // 第 1 波：6 只先锋恶魔，每区 2 只，分布合理平稳
            const wave1Demons = [
                // Zone 1: 寒冰狱前哨 (2 只)
                { x: 420, y: 320, angle: Math.PI, sector: 1 },
                { x: 620, y: 680, angle: 0, sector: 1 },
                // Zone 2: 焦热熔岩走廊 (2 只)
                { x: 1060, y: 300, angle: Math.PI, sector: 2 },
                { x: 1320, y: 680, angle: 0, sector: 2 },
                // Zone 3: 深渊祭坛要塞 (2 只)
                { x: 1820, y: 480, angle: Math.PI, sector: 3 },
                { x: 2120, y: 500, angle: Math.PI, sector: 3 }
            ];

            wave1Demons.forEach((pos) => {
                enemies.push({
                    id: nextEnemyId++,
                    x: pos.x,
                    y: pos.y,
                    angle: pos.angle,
                    homeSector: pos.sector,
                    hp: 180,
                    maxHp: 180,
                    isDemon: true,
                    isObserver: false,
                    isCerberus: false,
                    shield: 100,
                    maxShield: 100,
                    alert: false,
                    alertCooldown: 0,
                    pendingDamage: 0,
                    targetWaypoint: getSectorWaypoint(pos.sector),
                    stuckFrames: 0,
                    spawnGraceTimer: 60,
                    confusedTimer: 0,
                    confusedAngle: 0,
                    patrolSpeed: 1.3,
                    walkCycle: 0,
                    hitTimer: 0,
                    scanAngle: Math.random() * 6,
                    shootCooldown: 0,
                    deathAlpha: 1.0
                });
            });
            addLog("🔥 地狱关卡 [第 1 波] - 6 名恶魔已分区分片进驻要塞，保持戒备！");
            return;
        } else if (wave === 2) {
            // 第 2 波：7 只恶魔 + 3 只地狱三头犬 (分区域各 1 只三头犬巡逻)
            const wave2Demons = [
                // Zone 1: 寒冰狱前哨 (2 只恶魔)
                { x: 380, y: 320, angle: Math.PI, sector: 1 },
                { x: 600, y: 660, angle: 0, sector: 1 },
                // Zone 2: 焦热熔岩走廊 (3 只恶魔)
                { x: 1040, y: 280, angle: Math.PI, sector: 2 },
                { x: 1260, y: 700, angle: 0, sector: 2 },
                { x: 1480, y: 380, angle: Math.PI * 0.5, sector: 2 },
                // Zone 3: 深渊祭坛要塞 (2 只恶魔)
                { x: 1780, y: 360, angle: Math.PI * 0.5, sector: 3 },
                { x: 1820, y: 640, angle: -Math.PI * 0.5, sector: 3 }
            ];

            wave2Demons.forEach((pos) => {
                enemies.push({
                    id: nextEnemyId++,
                    x: pos.x,
                    y: pos.y,
                    angle: pos.angle,
                    homeSector: pos.sector,
                    hp: 180,
                    maxHp: 180,
                    isDemon: true,
                    isObserver: false,
                    isCerberus: false,
                    shield: 100,
                    maxShield: 100,
                    alert: false,
                    alertCooldown: 0,
                    pendingDamage: 0,
                    targetWaypoint: getSectorWaypoint(pos.sector),
                    stuckFrames: 0,
                    spawnGraceTimer: 60,
                    confusedTimer: 0,
                    confusedAngle: 0,
                    patrolSpeed: 1.3,
                    walkCycle: 0,
                    hitTimer: 0,
                    scanAngle: Math.random() * 6,
                    shootCooldown: 0,
                    deathAlpha: 1.0
                });
            });

            // 3 只地狱三头犬分别镇守 3 大区域
            const cerberusSpawns = [
                { x: 760, y: 490, angle: 0, sector: 1 },           // 冰狱东隘口巡视犬
                { x: 1360, y: 510, angle: 0, sector: 2 },          // 熔岩火山口巡视犬
                { x: 2020, y: 500, angle: Math.PI, sector: 3 }     // 深渊祭坛守卫犬
            ];

            cerberusSpawns.forEach((pos) => {
                enemies.push({
                    id: nextEnemyId++,
                    x: pos.x,
                    y: pos.y,
                    angle: pos.angle,
                    homeSector: pos.sector,
                    hp: 400,
                    maxHp: 400,
                    isDemon: true,
                    isCerberus: true,
                    isObserver: false,
                    shield: 220,
                    maxShield: 220,
                    alert: false,
                    alertCooldown: 0,
                    pendingDamage: 0,
                    targetWaypoint: getSectorWaypoint(pos.sector),
                    stuckFrames: 0,
                    spawnGraceTimer: 70,
                    confusedTimer: 0,
                    confusedAngle: 0,
                    patrolSpeed: 1.8,
                    walkCycle: 0,
                    hitTimer: 0,
                    scanAngle: Math.random() * 6,
                    shootCooldown: 999999,
                    deathAlpha: 1.0,
                    isPouncing: false,
                    pounceTimer: 0,
                    pounceCooldown: 0,
                    tailCooldown: 0,
                    tailLashAnim: 0,
                    meleeCooldown: 0
                });
            });

            addLog("🔥 地狱关卡 [第 2 波] - 3 只携敌方防弹衣的【地狱三头犬】(Cerberus) 分别镇守冰狱、熔岩与祭坛三区！");
            return;
        } else {
            // 第 3 波及后续：8 只恶魔 + 4 只地狱三头犬 (分区域有序部署)
            const wave3Demons = [
                // Zone 1 (2 只)
                { x: 400, y: 300, angle: Math.PI, sector: 1 },
                { x: 620, y: 680, angle: 0, sector: 1 },
                // Zone 2 (3 只)
                { x: 1020, y: 290, angle: Math.PI, sector: 2 },
                { x: 1280, y: 720, angle: 0, sector: 2 },
                { x: 1500, y: 380, angle: Math.PI * 0.5, sector: 2 },
                // Zone 3 (3 只)
                { x: 1780, y: 340, angle: Math.PI * 0.5, sector: 3 },
                { x: 1800, y: 660, angle: -Math.PI * 0.5, sector: 3 },
                { x: 2200, y: 500, angle: Math.PI, sector: 3 }
            ];

            wave3Demons.forEach((pos) => {
                enemies.push({
                    id: nextEnemyId++,
                    x: pos.x,
                    y: pos.y,
                    angle: pos.angle,
                    homeSector: pos.sector,
                    hp: 190,
                    maxHp: 190,
                    isDemon: true,
                    isObserver: false,
                    isCerberus: false,
                    shield: 110,
                    maxShield: 110,
                    alert: false,
                    alertCooldown: 0,
                    pendingDamage: 0,
                    targetWaypoint: getSectorWaypoint(pos.sector),
                    stuckFrames: 0,
                    spawnGraceTimer: 60,
                    confusedTimer: 0,
                    confusedAngle: 0,
                    patrolSpeed: 1.3,
                    walkCycle: 0,
                    hitTimer: 0,
                    scanAngle: Math.random() * 6,
                    shootCooldown: 0,
                    deathAlpha: 1.0
                });
            });

            // 4 只地狱三头犬 (Zone 1: 1 只, Zone 2: 1 只, Zone 3: 2 只守卫祭坛要塞)
            const wave3Cerberus = [
                { x: 740, y: 480, angle: 0, sector: 1 },
                { x: 1380, y: 520, angle: 0, sector: 2 },
                { x: 1940, y: 440, angle: Math.PI, sector: 3 },
                { x: 1980, y: 560, angle: Math.PI, sector: 3 }
            ];

            wave3Cerberus.forEach((pos) => {
                enemies.push({
                    id: nextEnemyId++,
                    x: pos.x,
                    y: pos.y,
                    angle: pos.angle,
                    homeSector: pos.sector,
                    hp: 400,
                    maxHp: 400,
                    isDemon: true,
                    isCerberus: true,
                    isObserver: false,
                    shield: 220,
                    maxShield: 220,
                    alert: false,
                    alertCooldown: 0,
                    pendingDamage: 0,
                    targetWaypoint: getSectorWaypoint(pos.sector),
                    stuckFrames: 0,
                    spawnGraceTimer: 70,
                    confusedTimer: 0,
                    confusedAngle: 0,
                    patrolSpeed: 1.8,
                    walkCycle: 0,
                    hitTimer: 0,
                    scanAngle: Math.random() * 6,
                    shootCooldown: 999999,
                    deathAlpha: 1.0,
                    isPouncing: false,
                    pounceTimer: 0,
                    pounceCooldown: 0,
                    tailCooldown: 0,
                    tailLashAnim: 0,
                    meleeCooldown: 0
                });
            });

            addLog(`🔥 地狱关卡 [第 ${wave} 波·深渊决战] - 4 只狂暴【地狱三头犬】与各区禁卫严阵以待！`);
            return;
        }
    }

    // V7（2026-11-10）：L7/L8 统一刷怪规律——普通（特工）按波次增加（2+wave），特殊（原默认敌人）前 5 波只刷 1–2 只（1–2 波 1 只，3–5 波 2 只），5 波后按普通:特殊 = 3:2；全刷中间房间
    let l78NormalCount = 0, l78SpecialCount = 0;
    if (levelId === 'level7_lab' || levelId === 'level7_test') {
        l78NormalCount = 2 + wave;
        l78SpecialCount = (wave <= 5) ? (wave >= 3 ? 2 : 1) : Math.round(l78NormalCount * 2 / 3);
    }
    const count = (levelId === 'level7_lab' || levelId === 'level7_test') ? (l78NormalCount + l78SpecialCount) : (2 + wave);
    const bounds = getLevelBounds();
    const minSpawnX = bounds.minX + 24;
    const maxSpawnX = bounds.maxX - 24;
    const minSpawnY = bounds.minY + 24;
    const maxSpawnY = bounds.maxY - 24;

    for (let i = 0; i < count; i++) {
        let spawnX, spawnY, valid = false, attempts = 0;
        while (!valid && attempts < 150) {
            attempts++;
            if (levelId === 'level6_train') {
                // 装甲列车关卡专属刷新机制：敌人尽可能在玩家所在位置的前一节或后一节车厢刷新，避免在超长列车中找不到敌人
                const playerCarIdx = Math.max(0, Math.min(5, Math.floor(player.x / 1200)));
                const candidateCars = [];
                if (playerCarIdx > 0) candidateCars.push(playerCarIdx - 1);
                if (playerCarIdx < 5) candidateCars.push(playerCarIdx + 1);
                candidateCars.push(playerCarIdx);

                let chosenCar;
                // 85%概率优先刷新在前后相邻车厢
                if (candidateCars.length > 1 && Math.random() < 0.85) {
                    const adjCars = candidateCars.filter(c => c !== playerCarIdx);
                    chosenCar = adjCars[Math.floor(Math.random() * adjCars.length)];
                } else {
                    chosenCar = candidateCars[Math.floor(Math.random() * candidateCars.length)];
                }

                const carMinX = chosenCar * 1200 + 80;
                const carMaxX = (chosenCar + 1) * 1200 - 80;
                spawnX = carMinX + Math.random() * (carMaxX - carMinX);
                spawnY = 55 + Math.random() * 130;
            } else if (levelId === 'level3_bank') {
                // 金库关卡：85%概率刷新在Zone A/B（0.20~0.68），15%概率刷新在Zone C走廊（0.68~0.74），严禁刷新在金库内部（>=0.75）
                const vaultLeftBoundary = bounds.minX + (bounds.maxX - bounds.minX) * 0.74;
                let randXFrac;
                if (Math.random() < 0.85) {
                    randXFrac = 0.20 + Math.random() * 0.48; // Zone A & B
                } else {
                    randXFrac = 0.68 + Math.random() * 0.06; // Zone C 走廊过道
                }
                spawnX = minSpawnX + (maxSpawnX - minSpawnX) * randXFrac;
                spawnY = minSpawnY + Math.random() * (maxSpawnY - minSpawnY);

                if (spawnX >= vaultLeftBoundary - 15) {
                    continue; // 拒绝金库内部及门前紧贴区域的刷新
                }
            } else if (levelId === 'level7_lab' || levelId === 'level7_test') {
                // 实验 v8：L7/L8 敌人固定刷中间房间（中心 1600,1200，半径 300 内随机）
                const a = Math.random() * Math.PI * 2;
                const r = 60 + Math.random() * 240;
                spawnX = 1600 + Math.cos(a) * r;
                spawnY = 1200 + Math.sin(a) * r;
            } else {
                spawnX = minSpawnX + (maxSpawnX - minSpawnX) * (0.35 + Math.random() * 0.55);
                spawnY = minSpawnY + Math.random() * (maxSpawnY - minSpawnY);
            }

            // 2026-11-09：L7 临时——敌人可越过会议桌，但出生点不落在桌上（桌心 1600,1200，半径 155）
            const onL7Table = (levelId === 'level7_lab') && (Math.hypot(spawnX - 1600, spawnY - 1200) < 175);
            if (!onL7Table && Math.hypot(spawnX - player.x, spawnY - player.y) > 280 && !checkEnemyWallCollision(spawnX, spawnY, 20)) {
                valid = true;
            }
        }

        if (!valid) {
            if (levelId === 'level6_train') {
                const pCar = Math.max(0, Math.min(5, Math.floor(player.x / 1200)));
                const fallbackCar = (pCar < 5) ? (pCar + 1) : (pCar - 1);
                spawnX = fallbackCar * 1200 + 600;
                spawnY = 120;
            } else if (levelId === 'level3_bank') {
                spawnX = minSpawnX + (maxSpawnX - minSpawnX) * 0.45;
                spawnY = minSpawnY + (maxSpawnY - minSpawnY) * 0.5;
            } else if (levelId === 'level7_lab' || levelId === 'level7_test') {
                // 实验 v8：兜底也放中间房间
                const a = Math.random() * Math.PI * 2;
                const r = 100 + Math.random() * 200;
                spawnX = 1600 + Math.cos(a) * r;
                spawnY = 1200 + Math.sin(a) * r;
            } else {
                spawnX = minSpawnX + (maxSpawnX - minSpawnX) * 0.7;
                spawnY = minSpawnY + (maxSpawnY - minSpawnY) * 0.5;
            }
        }

        // 敌人类型与波次刷新逻辑：
        // 1. level0_test 为专有恶魔关卡，不生成观察者与干扰者
        // 2. 正式关卡第 3 波起刷新观察者 (Observer - 敌方护盾)
        // 3. 正式关卡第 5 波及以后起，刷新新型干扰者 (Jammer - 拥有敌方护盾与盲区技能)
        // 4. level7_test 只用新敌人：特工 = 默认敌人（多数），原默认敌人 = 特种兵（少数，带盲区诱捕与虚线框）；
        //    旧干扰者/观察者均为遗留，测试关卡不再刷新（2026-11-09 用户定）
        // 5. level7_lab 同测试关卡：L7/L8 统一刷怪规律（V7，2026-11-10），旧干扰者/观察者不再在 L7 出现（2026-11-09 用户定）
        let isJammerEnemy = false;
        let isShieldObserver = false;
        let isDefaultEnemy = false;
        let isSuitedEnemy = false;
        let isSpecialEnemy = false;

        if (levelId === 'level7_lab' || levelId === 'level7_test') {
            // V7（2026-11-10）：角色互换——特工 = 默认敌人（多数），原默认敌人 = 特种兵（少数，前 specialCount 只）；旧干扰者/观察者不再在 L7/L8 出现
            if (i < l78SpecialCount) {
                isSpecialEnemy = true;
                isDefaultEnemy = true;
            } else {
                isSuitedEnemy = true;
                isDefaultEnemy = true;
            }
        } else if (levelId !== 'level0_test') {
            if (wave >= 5) {
                // 第 5 波及以后：首名敌人必为干扰者，其余敌人有 35% 几率刷新干扰者，30% 几率刷新观察者
                if (i === 0 || Math.random() < 0.35) {
                    isJammerEnemy = true;
                } else if (Math.random() < 0.45) {
                    isShieldObserver = true;
                }
            } else if (wave >= 3) {
                if (i === 0 || Math.random() < 0.4) {
                    isShieldObserver = true;
                }
            }
        }

        // 干扰者登场盲区：开场直接发动概率调低至 8%，成为极少见的特例战局惊喜
        const startWithBlind = isJammerEnemy && (Math.random() < 0.08);
        // V7：特种兵血量 70、特工 80（均低于普通关卡敌人 100）；特种兵保留 80 点一次性半弧盾，特工无盾
        const l78Hp = isSpecialEnemy ? 70 : (isSuitedEnemy ? 80 : 100);
        const newEnemy = {
            id: i, x: spawnX, y: spawnY, angle: Math.PI, hp: l78Hp, maxHp: l78Hp,
            isObserver: isShieldObserver,
            isJammer: isJammerEnemy,
            isSuited: isSuitedEnemy,
            isSpecial: isSpecialEnemy,
            isWhite: false,
            hasGasMask: false,
            maskStyle: '',
            homeRoom: (levelId === 'level7_test' || levelId === 'level7_lab') ? 'central' : undefined,
            currentRoom: (levelId === 'level7_test' || levelId === 'level7_lab') ? 'central' : undefined,
            isCorridorPatroller: false,
            assignedCorridorId: null,
            corridorRun: null,
            corridorRoomPatrolLeft: 0,
            shield: (isJammerEnemy || isShieldObserver || isSpecialEnemy) ? 80 : 0,
            maxShield: (isJammerEnemy || isShieldObserver || isSpecialEnemy) ? 80 : 0,
            jammerBlindActive: startWithBlind,
            jammerZoneX: spawnX,
            jammerZoneY: spawnY,
            jammerBlindRadius: 130,
            jammerBlindDuration: startWithBlind ? 540 : 0,
            jammerBlindCooldown: 0,
            jammerEvadeAngle: Math.random() * Math.PI * 2,
            jammerEvadeTimer: 0,
            jammerEvadeBurst: 0,
            alert: false, alertCooldown: 0,
            pendingDamage: 0,
            targetWaypoint: (levelId === 'level7_lab' || levelId === 'level7_test')
                ? randomL8RoomWaypoint('central')
                : (waypoints.length > 0 ? Math.floor(Math.random() * waypoints.length) : 0),
            stuckFrames: 0, 
            spawnGraceTimer: 100,
            confusedTimer: 0, confusedAngle: 0,
            // V7：L7/L8 敌人巡逻速度 +0.3（特殊与特工均更快）
            patrolSpeed: (1.0 + Math.random() * 0.3) + ((isSpecialEnemy || isSuitedEnemy) ? 0.3 : 0), walkCycle: 0, hitTimer: 0, scanAngle: Math.random() * 6, shootCooldown: 0, grenadeCooldown: 0,
            deathAlpha: 1.0
        };
        // L7 专属敌人覆盖（2026-11-05）：只在 L7 生效，其他关卡原样通过
        applyLevel7EnemyOverrides(newEnemy);
        ensureEntityInBounds(newEnemy, 16);
        enemies.push(newEnemy);
    }

    // L8（level7_test）/ L7（level7_lab）左房间白色变体：每波固定额外刷 2 只（1 白色特种兵 + 1 白色大衣特工），不占中间房间配额
    // 2026-12-09 移植：西侧房搬进 L7 后，L7 也刷白敌人（与 L8 同规则）
    let totalWaveCount = count;
    if (levelId === 'level7_test' || levelId === 'level7_lab') {
        const centralWaveEnemies = enemies.slice(-count);
        const westWhiteEnemies = [];
        const leftRoomSpawnCandidates = [
            { x: 700, y: 1210 },
            { x: 860, y: 930 },
            { x: 820, y: 1330 },
            { x: 420, y: 1180 },
            { x: 1060, y: 1650 }
        ];
        const whiteSpecs = [
            { isSpecial: true, isSuited: false, hp: 70, shield: 80, primary: { x: 700, y: 1210 } },
            { isSpecial: false, isSuited: true, hp: 80, shield: 0, primary: { x: 860, y: 930 } }
        ];
        whiteSpecs.forEach((spec, idx) => {
            const orderedPts = [spec.primary, ...leftRoomSpawnCandidates.filter(pt => pt.x !== spec.primary.x || pt.y !== spec.primary.y)];
            let chosen = null;
            for (const pt of orderedPts) {
                if (Math.hypot(pt.x - player.x, pt.y - player.y) > 280 && !checkEnemyWallCollision(pt.x, pt.y, 20)) {
                    chosen = pt;
                    break;
                }
            }
            if (!chosen) {
                let bestDist = -1;
                for (const pt of orderedPts) {
                    if (!checkEnemyWallCollision(pt.x, pt.y, 20)) {
                        const d = Math.hypot(pt.x - player.x, pt.y - player.y);
                        if (d > bestDist) {
                            bestDist = d;
                            chosen = pt;
                        }
                    }
                }
            }
            const sx = chosen ? chosen.x : spec.primary.x;
            const sy = chosen ? chosen.y : spec.primary.y;
            const whiteEnemy = {
                id: count + idx,
                x: sx,
                y: sy,
                angle: 0,
                hp: spec.hp,
                maxHp: spec.hp,
                isObserver: false,
                isJammer: false,
                isSuited: spec.isSuited,
                isSpecial: spec.isSpecial,
                isWhite: true,
                hasGasMask: true,
                maskStyle: 'white',
                homeRoom: 'west',
                currentRoom: 'west',
                isCorridorPatroller: false,
                assignedCorridorId: null,
                corridorRun: null,
                corridorRoomPatrolLeft: 0,
                shield: spec.shield,
                maxShield: spec.shield,
                jammerBlindActive: false,
                jammerZoneX: sx,
                jammerZoneY: sy,
                jammerBlindRadius: 130,
                jammerBlindDuration: 0,
                jammerBlindCooldown: 0,
                jammerEvadeAngle: Math.random() * Math.PI * 2,
                jammerEvadeTimer: 0,
                jammerEvadeBurst: 0,
                alert: false,
                alertCooldown: 0,
                pendingDamage: 0,
                targetWaypoint: randomL8RoomWaypoint('west'),
                stuckFrames: 0,
                spawnGraceTimer: 100,
                confusedTimer: 0,
                confusedAngle: 0,
                patrolSpeed: (1.0 + Math.random() * 0.3) + 0.3,
                walkCycle: 0,
                hitTimer: 0,
                scanAngle: Math.random() * 6,
                shootCooldown: 0,
                grenadeCooldown: 0,
                deathAlpha: 1.0
            };
            ensureEntityInBounds(whiteEnemy, 16);
            enemies.push(whiteEnemy);
            westWhiteEnemies.push(whiteEnemy);
        });
        totalWaveCount += whiteSpecs.length;

        // 每波任意指定 1-2 只固定通道巡逻敌（整波不变）；2 只时 1 白（左->中）+ 1 黑（中->左），各管一条通道
        const corIds = ['buffer_corridor_1', 'buffer_corridor_system_2'];
        const wantTwo = (centralWaveEnemies.length > 0 && westWhiteEnemies.length > 0) && (Math.random() < 0.5);
        if (wantTwo) {
            const wPat = westWhiteEnemies[Math.floor(Math.random() * westWhiteEnemies.length)];
            const cPat = centralWaveEnemies[Math.floor(Math.random() * centralWaveEnemies.length)];
            const flipCor = Math.random() < 0.5;
            wPat.isCorridorPatroller = true;
            wPat.assignedCorridorId = flipCor ? corIds[1] : corIds[0];
            wPat.corridorRoomPatrolLeft = 0;
            cPat.isCorridorPatroller = true;
            cPat.assignedCorridorId = flipCor ? corIds[0] : corIds[1];
            cPat.corridorRoomPatrolLeft = 0;
        } else {
            const allWavePool = [...centralWaveEnemies, ...westWhiteEnemies];
            if (allWavePool.length > 0) {
                const soloPat = allWavePool[Math.floor(Math.random() * allWavePool.length)];
                soloPat.isCorridorPatroller = true;
                soloPat.assignedCorridorId = corIds[Math.floor(Math.random() * corIds.length)];
                soloPat.corridorRoomPatrolLeft = 0;
            }
        }
    }

    let logWaveText = `第 ${wave} 波开始，检测到 ${totalWaveCount} 名敌军。`;
    if (wave >= 5 && levelId !== 'level0_test' && levelId !== 'level7_lab' && levelId !== 'level7_test') {
        logWaveText += " ⚠️ 侦测到干扰者 (Jammer)！";
    }
    addLog(logWaveText);
}

window.addEventListener('keydown', e => { 
    if (window.__viewState && window.__viewState !== 'playing') return;

    if (e.code === 'Escape' || e.code === 'KeyP' || e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        togglePause();
        return;
    }
    if (isPaused) return;

    if (e.code === 'Space' || e.key === ' ') { e.preventDefault(); toggleBlindZone(); }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        e.preventDefault();
        addLog("防弹衣默认持续生效中");
    }
    if (e.code === 'Digit1') {
        const curLvl = getCurrentLevelId();
        if (curLvl === 'level0_test') {
            if (unlockedWeapons.includes(WEAPONS.TRIPLE_SHOTGUN.id)) switchWeapon(WEAPONS.TRIPLE_SHOTGUN);
        } else {
            if (unlockedWeapons.includes(WEAPONS.RIFLE.id)) switchWeapon(WEAPONS.RIFLE);
        }
    }
    if (e.code === 'Digit2') {
        const curLvl = getCurrentLevelId();
        if (curLvl === 'level0_test') {
            if (unlockedWeapons.includes(WEAPONS.RUNE_SCYTHE.id)) switchWeapon(WEAPONS.RUNE_SCYTHE);
        } else if (unlockedWeapons.includes(WEAPONS.PISTOL.id)) {
            switchWeapon(WEAPONS.PISTOL);
        }
    }
    if (e.code === 'Digit3') {
        const curLvl = getCurrentLevelId();
        if (curLvl === 'level0_test') {
            if (unlockedWeapons.includes(WEAPONS.LAVA_CIRCLE.id)) switchWeapon(WEAPONS.LAVA_CIRCLE);
        } else if (unlockedWeapons.includes(WEAPONS.SMG.id)) {
            switchWeapon(WEAPONS.SMG);
        }
    }
    if (e.code === 'Digit4') {
        const curLvl = getCurrentLevelId();
        if (curLvl === 'level0_test') {
            if (unlockedWeapons.includes(WEAPONS.SOUL_SIPHON.id)) switchWeapon(WEAPONS.SOUL_SIPHON);
        } else if (unlockedWeapons.includes(WEAPONS.SNIPER.id)) {
            switchWeapon(WEAPONS.SNIPER);
        }
    }
    if (e.code === 'Digit5' && unlockedWeapons.includes(WEAPONS.GRENADE.id)) switchWeapon(WEAPONS.GRENADE);
    if (e.code === 'Digit6') {
        const currentLevelId = (typeof levelManager !== 'undefined' && levelManager.getCurrentLevel) ? levelManager.getCurrentLevel().id : '';
        if (isKillstreakSupportedLevel(currentLevelId)) {
            activateLevel0KillstreakReward(1);
        } else if (WEAPONS.MACHINE_GUN && unlockedWeapons.includes(WEAPONS.MACHINE_GUN.id)) {
            switchWeapon(WEAPONS.MACHINE_GUN);
        }
    }
    if (e.code === 'Digit7') {
        const currentLevelId = (typeof levelManager !== 'undefined' && levelManager.getCurrentLevel) ? levelManager.getCurrentLevel().id : '';
        if (isKillstreakSupportedLevel(currentLevelId)) {
            activateLevel0KillstreakReward(2);
        } else if (WEAPONS.UAV && unlockedWeapons.includes(WEAPONS.UAV.id)) {
            switchWeapon(WEAPONS.UAV);
        }
    }
    if (e.code === 'Digit8') {
        const currentLevelId = (typeof levelManager !== 'undefined' && levelManager.getCurrentLevel) ? levelManager.getCurrentLevel().id : '';
        if (isKillstreakSupportedLevel(currentLevelId)) {
            activateLevel0KillstreakReward(3);
        }
    }

    // L8 地狱形态武器专属选定键位（Q = 三管霰弹枪，F = 转管机枪；不占 1–5 常规武器与 6–8 连杀键位）
    if (e.code === 'KeyQ') {
        if (getCurrentLevelId() === 'level7_test') {
            switchWeapon(L8_HELL_WEAPONS.TRIPLE_SHOTGUN);
        }
    }
    if (e.code === 'KeyF') {
        if (getCurrentLevelId() === 'level7_test') {
            switchWeapon(L8_HELL_WEAPONS.MINIGUN);
        }
    }

    // 实验：L7/L8 步枪快慢机切换（V 键，仅当前武器是步枪时生效）
    if (e.code === 'KeyV') {
        const _lvl = getCurrentLevelId();
        if ((_lvl === 'level7_lab' || _lvl === 'level7_test') && currentWeapon && currentWeapon.id === WEAPONS.RIFLE.id) {
            window.__l7RifleAutoMode = !window.__l7RifleAutoMode;
            const isEn = (window.__gameLang === 'en');
            if (typeof addLog === 'function') {
                addLog(window.__l7RifleAutoMode
                    ? (isEn ? "Rifle: FULL AUTO" : "步枪：全自动")
                    : (isEn ? "Rifle: SEMI AUTO" : "步枪：半自动"));
            }
        }
    }
    if (e.code === 'KeyR' || e.key === 'r' || e.key === 'R') {
        if (isGameOver) {
            resetGame();
        } else if (!isPaused) {
            const _lvl = getCurrentLevelId();
            if ((_lvl === 'level7_lab' || _lvl === 'level7_test') && !(currentWeapon && currentWeapon.isL8HellWeapon)) {
                const currentWpId = (currentWeapon ? currentWeapon.id : 1);
                const a = __l78AmmoGet(currentWpId);
                const cap = (L78_MAG_SIZE[currentWpId] || 30);
                if (!__l78Reloading && a.mag < cap && a.reserve > 0) {
                    __l78StartReload(currentWpId);
                }
            }
        }
    }
    if (e.code === 'KeyE' || e.key === 'e' || e.key === 'E') {
        if (window.__storyBriefingEnabled && window.__levelObjectiveAchieved && !isGameOver && !isPaused) {
            if (typeof window.requestLevelExtract === 'function') {
                window.requestLevelExtract();
            }
        }
    }
    keys[e.code] = true; keys[e.key.toLowerCase()] = true;
});

function togglePause(forcedState) {
    if (window.__viewState && window.__viewState !== 'playing') {
        isPaused = true;
        if (typeof window.onGamePauseChange === 'function') {
            window.onGamePauseChange(isPaused);
        }
        return true;
    }
    if (forcedState !== undefined) {
        isPaused = forcedState;
    } else {
        isPaused = !isPaused;
    }
    if (isPaused) {
        addLog("游戏已暂停");
    } else {
        addLog("游戏已继续");
    }
    if (typeof window.onGamePauseChange === 'function') {
        window.onGamePauseChange(isPaused);
    }
    return isPaused;
}

let isMouseDown = false;
window.addEventListener('keyup', e => { keys[e.code] = false; keys[e.key.toLowerCase()] = false; });
window.addEventListener('mouseup', e => { if (e.button === 0) isMouseDown = false; });
window.addEventListener('blur', () => { isMouseDown = false; });

function setupCanvasListeners() {
    if (!canvas) return;
    canvas.addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; });
    canvas.addEventListener('mousedown', e => { 
        if (e.button === 0) {
            isMouseDown = true;
            const currentLevelId = getCurrentLevelId();
            const mx = e.clientX;
            const my = e.clientY;
            const startY = height - 62;
            const isLvl0 = (currentLevelId === 'level0_test');
            const normalWps = isLvl0
                ? [WEAPONS.TRIPLE_SHOTGUN, WEAPONS.RUNE_SCYTHE, WEAPONS.LAVA_CIRCLE, WEAPONS.SOUL_SIPHON]
                : [WEAPONS.RIFLE, WEAPONS.PISTOL, WEAPONS.SMG, WEAPONS.SNIPER, WEAPONS.GRENADE];

            // Bottom-Left Weapon Box Click Detection
            if (currentLevelId === 'level7_test') {
                const l8BoxW = 110, l8BoxH = 45, l8Gap = 8, l8StartX = 25;
                const l8StartY = height - l8BoxH - 12;
                if (my >= l8StartY && my <= l8StartY + l8BoxH) {
                    for (let i = 0; i < normalWps.length; i++) {
                        const bx = l8StartX + i * (l8BoxW + l8Gap);
                        if (mx >= bx && mx <= bx + l8BoxW) {
                            const wp = normalWps[i];
                            if (unlockedWeapons.includes(wp.id)) {
                                switchWeapon(wp);
                                return;
                            }
                        }
                    }
                    for (let i = 0; i < L8_HELL_WEAPON_UI_SLOTS.length; i++) {
                        const slot = L8_HELL_WEAPON_UI_SLOTS[i];
                        const bx = l8StartX + slot.slotIndex * (l8BoxW + l8Gap);
                        if (mx >= bx && mx <= bx + l8BoxW) {
                            switchWeapon(slot.weapon);
                            return;
                        }
                    }
                }
            } else if (my >= startY && my <= startY + 46) {
                const boxSize = 46;
                const gap = 10;
                const startX = 25;
                for (let i = 0; i < normalWps.length; i++) {
                    const bx = startX + i * (boxSize + gap);
                    if (mx >= bx && mx <= bx + boxSize) {
                        const wp = normalWps[i];
                        if (unlockedWeapons.includes(wp.id)) {
                            switchWeapon(wp);
                            return;
                        }
                    }
                }
            }

            if (isKillstreakSupportedLevel(currentLevelId)) {
                const mx = e.clientX;
                const my = e.clientY;
                const startY = height - 62;
                const ksStartX = width - 180;

                // Bottom-Right Killstreak HUD Icons Click Detection
                if (my >= startY && my <= startY + 46) {
                    if (mx >= ksStartX && mx <= ksStartX + 46) {
                        activateLevel0KillstreakReward(1);
                        return;
                    }
                    if (mx >= ksStartX + 56 && mx <= ksStartX + 102) {
                        activateLevel0KillstreakReward(2);
                        return;
                    }
                    if (mx >= ksStartX + 112 && mx <= ksStartX + 158) {
                        activateLevel0KillstreakReward(3);
                        return;
                    }
                }
            }
            // 2026-11-02：点击开火前先同步鼠标坐标，否则 getWorldMouse() 用的是过期位置
            // （UAV 点敌人却炸到右下角的原因）
            if (typeof mouse !== 'undefined' && typeof e !== 'undefined' && e.clientX !== undefined) {
                mouse.x = e.clientX; mouse.y = e.clientY;
            }
            shoot(); 
        }
    });

    canvas.addEventListener('dblclick', e => {
        if (blindActive && blindZone) {
            const levelId = (typeof levelManager !== 'undefined' && levelManager.getCurrentLevel) ? levelManager.getCurrentLevel().id : 'level1_airport';
            // 2026-11-02：修复缩放关卡瞬移坐标错误——之前直接用屏幕像素当世界坐标，
            // 导致"往左点却向右瞬移"。现在统一用 getWorldMouse() 做正确的缩放变换+钳制
            if (typeof mouse !== 'undefined') { mouse.x = e.clientX; mouse.y = e.clientY; }
            const wm = (typeof getWorldMouse === 'function') ? getWorldMouse() : { x: e.clientX, y: e.clientY };
            const tx = wm.x;
            const ty = wm.y;

            if (inBlindZone(tx, ty)) {
                // Prevent accidental teleport when clicking/shooting at enemies, cameras, gates, etc.
                let nearThreat = false;
                for (let enemy of enemies) {
                    if (enemy.hp > 0 && Math.hypot(tx - enemy.x, ty - enemy.y) < 45) {
                        nearThreat = true;
                        break;
                    }
                }
                if (nearThreat) {
                    addLog("无法在目标附近瞬移");
                    return;
                }

                const oldX = player.x;
                const oldY = player.y;

                let targetX = tx;
                let targetY = ty;

                // Check if destination is in an obstacle and needs adjustment
                if (checkObstacleCollision(targetX, targetY, 22)) {
                    let found = false;
                    let maxXBound = width - 25;
                    let maxYBound = height - 25;
                    if (levelId === 'level4_yacht') {
                        maxXBound = (window.level4MapWidth || 2400) - 25;
                        maxYBound = 700 - 25;
                    } else if (levelId === 'level0_test') {
                        maxXBound = (window.level0MapWidth || 3200) - 25;
                        maxYBound = (window.level0MapHeight || 1000) - 25;
                    } else if (levelId === 'level6_train') {
                        maxXBound = (window.level6MapWidth || 7200) - 25;
                        maxYBound = (window.level6MapHeight || 240) - 25;
                    } else if (levelId === 'level7_lab') {
                        maxXBound = (window.level7MapWidth || 3200) - 25;
                        maxYBound = (window.level7MapHeight || 2400) - 25;
                    } else if (levelId === 'level7_test') {
                        maxXBound = (window.level7TestMapWidth || 3200) - 25;
                        maxYBound = (window.level7TestMapHeight || 2400) - 25;
                    }
                    for (let d = 8; d <= 120 && !found; d += 8) {
                        for (let angleIdx = 0; angleIdx < 24; angleIdx++) {
                            const angle = (angleIdx / 24) * Math.PI * 2;
                            const cx = targetX + Math.cos(angle) * d;
                            const cy = targetY + Math.sin(angle) * d;

                            if (cx >= 25 && cx <= maxXBound && cy >= 25 && cy <= maxYBound) {
                                if (!checkObstacleCollision(cx, cy, 22)) {
                                    targetX = cx;
                                    targetY = cy;
                                    found = true;
                                    break;
                                }
                            }
                        }
                    }
                }

                // Move player to target position
                player.x = targetX;
                player.y = targetY;

                // Visual explosion feedback at start and end
                createExplosion(oldX, oldY, 15, '#FFCC00');
                createExplosion(targetX, targetY, 15, '#00FF66');
                addLog("盲区瞬移成功");
            }
        }
    });

    canvas.addEventListener('contextmenu', e => {
        e.preventDefault();
        if (blindActive && blindZone && currentWeapon.id === WEAPONS.GRENADE.id) {
            const levelId = (typeof levelManager !== 'undefined' && levelManager.getCurrentLevel) ? levelManager.getCurrentLevel().id : 'level1_airport';
            const isScrollLevel = (levelId === 'level4_yacht' || levelId === 'level0_test' || levelId === 'level6_train' || levelId === 'level7_lab' || levelId === 'level7_test');
            const tx = e.clientX + (isScrollLevel ? (window.cameraX || 0) : 0);
            const ty = e.clientY + (isScrollLevel ? (window.cameraY || 0) : 0);
            if (inBlindZone(tx, ty)) {
                if (!checkObstacleCollision(tx, ty, 12)) {
                    traps.push({ x: tx, y: ty, pulseTimer: 0 });
                    // V12：布雷时什么也没有（无粒子、无音效）——“布雷无特效、雷炸才有特效+音效”是用户要的效果；V11 加码粒子+新音效是误读，全部撤回
                    addLog("诱饵陷阱部署成功");
                } else {
                    addLog("无法在掩体上部署诱饵陷阱");
                }
            } else {
                addLog("只能在盲区内部署诱饵陷阱");
            }
        }
    });
}

function switchWeapon(wp) {
    // 实验：L7/L8 换弹中途切武器，取消当前换弹
    if (typeof __l78CancelReload === 'function') __l78CancelReload();
    currentWeapon = wp;
    window.currentWeapon = currentWeapon;
    if (!wp || wp.id !== WEAPONS.SOUL_SIPHON.id) {
        player.demonPactStacks = 0;
        player.demonPactTimer = 0;
    }
    addLog(`已装备: ${wp.name}`);
    // 2026-11-01：换武器不再播放提示音（playReload 移到第三关机密文件拾取处）
    if (typeof window.onWeaponChange === 'function' && wp) {
        window.onWeaponChange(wp.id);
    }
}

const WEAPON_NAME_MAP = {
    "步枪": "Rifle",
    "手枪": "Pistol",
    "散弹枪": "Shotgun",
    "霰弹枪": "Shotgun",
    "冲锋枪": "SMG",
    "狙击枪": "Sniper Rifle",
    "手雷": "Grenade",
    "榴弹": "Grenade",
    "机枪": "Machine Gun",
    "重型三管猎枪": "Triple Shotgun",
    "三管霰弹枪": "Triple Shotgun",
    "转管机枪": "Minigun",
    "符文光镰": "Rune Scythe",
    "地狱熔岩阵": "Lava Circle",
    "灵魂汲取": "Soul Siphon",
    "M240": "M240",
    "UAV": "UAV Strike",
    "UAV打击": "UAV Strike",
    "无限盲区": "Full Blind Zone"
};

const LEVEL_NAME_MAP = {
    "地狱隐藏关": "Hell Hidden Level",
    "第 6 关 · 装甲特快列车": "Level 06 · Armored Express Train",
    "装甲特快列车": "Armored Express Train",
    "远东极寒装甲列车": "Polar Armored Express Train",
    "远东装甲列车": "Far East Armored Train",
    "测试关卡（远东装甲列车）": "Test Sector · Armored Express Train",
    "第 4 关 · 酒店大堂": "Level 04 · Hotel Lobby",
    "酒店大堂": "Hotel Lobby",
    "第 3 关 · 豪华超级游艇": "Level 03 · Luxury Super Yacht",
    "豪华超级游艇": "Luxury Super Yacht",
    "豪华游艇": "Luxury Yacht",
    "超级游艇": "Luxury Yacht",
    "第 2 关 · 中央银行金库": "Level 02 · Bank Vault",
    "中央银行金库": "Bank Vault",
    "银行金库": "Bank Vault",
    "第 5 关 · 中央车站": "Level 05 · Central Station",
    "中央车站": "Central Station",
    "地下铁站台": "Subway Station",
    "第 1 关 · 机场航站楼": "Level 01 · Airport Terminal",
    "机场航站楼": "Airport Terminal",
    "测试靶场": "Test Arena",
    "测试战区": "Test Arena",
    "平滑视口与音效基准": "Test Arena",
    "第 7 关 · 指挥中心": "Level 07 · Command Center",
    "第 8 关 · 测试关卡": "Level 08 · Test Sandbox"
};

const LOG_TRANSLATION_MAP = {
    // 2026-11-02：补地狱关/Jammer 相关战斗日志英文翻译
    "🔥 恶魔血祭完成！祭坛喷发！": "🔥 Demon Blood Rite complete! The altar erupts!",
    "⚠️ 干扰者遭受攻击，紧急发动盲区并战术变轨闪避！": "⚠️ Jammer under attack! Deploying Blind Zone and evasive maneuver!",
    "⚠️ 诱敌深入！干扰者近身瞬间引爆盲区！": "⚠️ Lured in! Jammer detonates Blind Zone at close range!",
    "🔥 地狱关卡 [第 1 波] - 6 名恶魔已分区分片进驻要塞，保持戒备！": "🔥 Hell Level [Wave 1] - 6 Demons deployed across sectors. Stay alert!",
    "🔥 地狱关卡 [第 2 波] - 3 只携敌方防弹衣的【地狱三头犬】(Cerberus) 分别镇守冰狱、熔岩与祭坛三区！": "🔥 Hell Level [Wave 2] - 3 Cerberus with Enemy Armor guard the Ice, Lava and Altar zones!",
    "⚠️ 处于干扰者 (Jammer) 盲区压制内，盲区发生器被强力干扰无法启动！": "⚠️ Inside Jammer Blind Zone! Blind Zone Generator jammed and cannot activate!",
    "🛡️ 敌方防弹衣已碎裂！": "🛡️ Enemy Armor shattered!",
    "⚡ 干扰者已被击毙，盲区消散！": "⚡ Jammer eliminated! Blind Zone dissipated!",
    "💀 狂暴的地狱三头犬轰然解体！三首湮灭为黑曜石碎屑与熄灭火星！": "💀 The raging Cerberus collapses! Three heads dissolve into obsidian shards and dying embers!",
    "🔥 召唤地狱熔岩降临法阵！": "🔥 Summoning Hell Lava Descent Array!",
    "🔥 踏入深渊熔岩！护甲气化，生命值急剧遭熔断灼烧！": "🔥 Stepped into Abyss Lava! Armor vaporized, HP burning away!",
    "⚠️ 误入干扰者盲区，盲区发生器遭受严重脉冲干扰，盲区被强行瓦解！": "⚠️ Entered Jammer Blind Zone! Blind Zone Generator disrupted, blind zone forcibly collapsed!",
    "🔥 遭到了恶魔地狱火球的重爆灼烧！": "🔥 Hit by Demon's hellfire blast!",
    "👻 误入幽冥噬魂魂灯冷光！深渊怨灵尖啸拉响全域警报！": "👻 Caught in Soul-Siphon Lantern's cold light! Abyss wraiths shriek, raising global alarm!",
    "🗿 触发狱火石像鬼烈焰凝视！恶魔雕像吐出火柱全图戒备！": "🗿 Triggered Hellfire Gargoyle's gaze! Demon statues spew fire pillars, full alert!",
    "👁️ 暴露在深渊全视魔眼之下！远古邪神之瞳怒视，全图恶魔狂暴！": "👁️ Exposed to the Abyss All-Seeing Eye! Ancient evil god glares, all demons enraged!",
    "监控警报触发！所有区域戒备！": "Surveillance alarm triggered! All sectors on alert!",
    "⚠️ 踏入地狱三头犬后方！遭受龙尾毒蛇骨刺反手暴抽，陷入熔火锁链定身 1 秒！": "⚠️ Behind the Cerberus! Tail serpent spines lash out, rooted by molten chains for 1s!",
    "🐺 遭到地狱三头犬的三首利齿暴烈撕咬！": "🐺 Mauled by Cerberus's three savage maws!",
    "🔥 遭到了恶魔的烈焰利爪撕咬！": "🔥 Clawed by Demon's blazing talons!",
    "⚠️ 培养舱破损！暴怒恶魔冲出束缚！": "⚠️ Incubation pod breached! Enraged Demon breaks free!",
    "⚠️ 培养舱破损！暴怒地狱三头犬冲出束缚！": "⚠️ Incubation pod breached! Enraged Cerberus breaks free!",
    "⚠️ 踏入暴怒地狱三头犬后方！遭受龙尾毒蛇骨刺反手暴抽，陷入熔火锁链定身 1 秒！": "⚠️ Behind the Enraged Cerberus! Tail serpent spines lash out, rooted by molten chains for 1s!",
    "🐺 遭到暴怒地狱三头犬的三首利齿暴烈撕咬！": "🐺 Mauled by Enraged Cerberus's three savage maws!",
    "🔥 遭到了暴怒恶魔的烈焰利爪扑咬！": "🔥 Lunged and clawed by Enraged Demon's blazing talons!",
    "🔥 遭到了暴怒恶魔地狱火球的重爆灼烧！": "🔥 Hit by Enraged Demon's hellfire blast!",
    "💀 暴怒地狱三头犬轰然解体！三首湮灭为黑曜石碎屑与翡翠残液！": "💀 Enraged Cerberus collapses! Three heads dissolve into obsidian shards and emerald fluid!",
    "💀 暴怒恶魔已被击毙！焦红翼膜化作余烬与翡翠残液！": "💀 Enraged Demon eliminated! Crimson wings dissolve into embers and emerald fluid!",
    "镰刀回收拾取: 医疗包 (+35 生命值)": "Scythe salvage: Medkit (+35 HP)",
    "镰刀回收拾取: 补给 (+50 防弹衣 / +40 能量)": "Scythe salvage: Supply (+50 Armor / +40 Energy)",
    "💾 镰刀回收获取绝密数据芯片！": "💾 Scythe salvage: Classified data chip acquired!",
    "游戏已暂停": "Game paused",
    "游戏已继续": "Game resumed",
    "战术行动已就绪": "Tactical operation ready",
    "防弹衣默认持续生效中": "Armor active",
    "泳池内无法使用枪械": "Firearms disabled inside water",
    "盲区已开启": "Blind Zone activated",
    "能量不足，无法开启盲区！": "Insufficient energy for Blind Zone!",
    "全图警报！": "SECTOR ALARM TRIGGERED!",
    "安检门警报触发！所有区域戒备！": "Security gate alarm triggered! High alert!",
    "战术平面图 100% 同步，完整地图已载入": "Tactical schematic synced, full map loaded",
    "测试关卡 - 远东极寒装甲列车地图已载入，所有敌人已移除，可自由探索测试。": "Test Sector - Polar Armored Train loaded. Hostiles cleared for free exploration.",
    "机枪弹药用尽！": "Machine Gun ammo depleted!",
    "手雷无法扔出泳池外": "Grenades cannot exit pool area",
    "盲区瞬移成功": "Teleport successful",
    "无法在目标附近瞬移": "Cannot teleport near threat",
    "诱饵陷阱部署成功": "Decoy trap deployed",
    "无法在掩体上部署诱饵陷阱": "Cannot deploy decoy trap on cover",
    "只能在盲区内部署诱饵陷阱": "Decoy trap must be placed inside Blind Zone",
    "观察者已被诱饵陷阱消灭": "Observer eliminated by decoy trap",
    "拾取医疗包 (+35 生命值)": "Medkit acquired (+35 HP)",
    "拾取补给 (+50 防弹衣 / +40 能量)": "Supplies acquired (+50 Armor / +40 Energy)",
    "💾 已获取绝密数据芯片！区域主电源已重启，照明系统恢复。": "💾 Classified data secured! Main power restored, full lighting enabled.",
    "无限盲区效果已到期": "Full Blind Zone duration expired",
    "UAV打击次数已用尽": "UAV Strike charges depleted",
    "⚡ [连杀数重置] 无限盲区开启，连杀数归零": "⚡ [Streak Reset] Full Blind Zone active, streak reset to 0",
    "⚡ 已装备 [机枪] (30发子弹)。首次开火时将重置连杀数": "⚡ Equipped [Machine Gun] (30 rounds). Streak resets on first shot",
    "⚡ 已装备 [UAV打击] (5次打击)。首次打击时将重置连杀数": "⚡ Equipped [UAV Strike] (5 charges). Streak resets on first strike",
    "⚡ [机枪首次开火] 连杀数重置为0": "⚡ [MG First Shot] Streak reset to 0",
    "⚡ [UAV首次打击] 连杀数重置为0": "⚡ [UAV First Strike] Streak reset to 0",
    "⚡ 已选中 [无限盲区] (7秒就绪)！(按 Space 键或 8 键手动开启)": "⚡ Selected [Full Blind Zone] (7s ready)! Press Space or 8 to activate",
    "⚡ [3连杀达成] 机枪已就绪！按数字键 6 或点击右下角图标使用": "⚡ [3 Kills] Machine Gun ready! Press 6 or click icon",
    "⚡ [5连杀达成] UAV打击已就绪！按数字键 7 或点击右下角图标使用": "⚡ [5 Kills] UAV Strike ready! Press 7 or click icon",
    "⚡ [7连杀达成] 无限盲区已就绪！按数字键 8 或点击右下角图标使用": "⚡ [7 Kills] Full Blind Zone ready! Press 8 or click icon",
    "⚡ 再次达到 7 连杀！刷新 [无限盲区] 预备时间为 7 秒！(按 Space 键或 8 键开启)": "⚡ [7 Kills Again] Refreshed Full Blind Zone to 7s! (Press Space or 8)",
    // 2026-11-11 V23：补 L7/L8 核心日志英文翻译（此前缺失，英文模式下仍显示中文）
    "⚠️ 诱捕！特种兵近身瞬间引爆盲区！": "⚠️ Ambush! Special operative detonates Blind Zone at close range!",
    "⚠️ 处于特种兵干扰区内，盲区发生器被压制无法启动！": "⚠️ Inside special operative's Interference Zone! Blind Zone Generator suppressed and cannot activate!",
    "💣 敌人投掷手雷！约 2 秒后爆炸！": "💣 Enemy threw a grenade! Detonates in about 2 seconds!",
    "💥 敌方手雷爆炸！": "💥 Enemy grenade detonated!",
    "弹匣已更换": "Magazine reloaded",
    "弹药耗尽！": "Out of ammo!",
    "🛡️ 检查模式：血量回满（测试用，不死）": "🛡️ Inspect mode: HP restored (test only, immortal)",
    // 2026-11-11 V23：特种兵盲区误入（原 5072 行共用“暗幕干扰区”文案）与诱饵陷阱击杀分类型
    "⚠️ 误入特种兵盲区！盲区发生器遭受严重脉冲干扰，盲区被强行瓦解！": "⚠️ Entered special operative's Blind Zone! Blind Zone Generator disrupted, blind zone forcibly collapsed!",
    "特种兵已被诱饵陷阱消灭": "Special operative eliminated by decoy trap",
    "西装特工已被诱饵陷阱消灭": "Suited agent eliminated by decoy trap",
    "😷 已自动佩戴防毒面具": "😷 Gas mask auto-equipped",
    "已自动摘下防毒面具": "Gas mask auto-removed",
    "😷 特种兵已自动佩戴防毒面具": "😷 Special operative gas mask auto-equipped",
    "特种兵已自动摘下防毒面具": "Special operative gas mask auto-removed",
    "😷 西装特工已自动佩戴防毒面具": "😷 Suited agent gas mask auto-equipped",
    "西装特工已自动摘下防毒面具": "Suited agent gas mask auto-removed",
    "😷 白色特种兵已自动佩戴防毒面具": "😷 White special operative gas mask auto-equipped",
    "白色特种兵已自动摘下防毒面具": "White special operative gas mask auto-removed",
    "😷 白色大衣特工已自动佩戴防毒面具": "😷 White overcoat agent gas mask auto-equipped",
    "白色大衣特工已自动摘下防毒面具": "White overcoat agent gas mask auto-removed",
    "😷 防毒面具耐久耗尽，感染！": "😷 Gas mask depleted — infected!",
    "镰刀回收拾取: 弹药包 (+30 发)": "Scythe Reclaim picked up: Ammo Pack (+30 rounds)",
    "光照增强 开（L）": "Lighting Enhancement ON (L)",
    "光照增强 关（L）": "Lighting Enhancement OFF (L)",
    "光照增强已开启（按 L 开关）": "Lighting Enhancement enabled (press L to toggle)",
    "⚠️ 处于特种兵干扰区内，盲区发生器被强力干扰无法启动！": "⚠️ Inside special operative's Interference Zone! Blind Zone Generator jammed and cannot activate!",
    "⚠️ 敌方正在通过消毒通道，已将你移出通道外": "⚠️ Decon corridor occupied by hostile — relocated you outside"
};

function translateLogMessage(msg) {
    if (window.__gameLang !== 'en') return msg;
    if (LOG_TRANSLATION_MAP[msg]) return LOG_TRANSLATION_MAP[msg];
    
    // Level loading & debug messages
    if (msg.startsWith("[开发调试] 测试关卡已载入: ")) {
        const rawName = msg.replace("[开发调试] 测试关卡已载入: ", "").trim();
        const enName = LEVEL_NAME_MAP[rawName] || rawName;
        return `[Dev Debug] Test Sector loaded: ${enName}`;
    }
    if (msg.startsWith("已加载地图: ") || msg.startsWith("已加载地图：")) {
        const rawName = msg.replace(/^已加载地图[:：]\s*/, "").trim();
        const enName = LEVEL_NAME_MAP[rawName] || rawName;
        return `Level loaded: ${enName}`;
    }
    if (msg.includes("地图加载成功") || msg.includes("加载成功") || msg.includes("载入成功")) {
        let out = msg.replace("地图加载成功", "Map loaded successfully")
                     .replace("加载成功", "Loaded successfully")
                     .replace("载入成功", "Loaded successfully")
                     .replace("已加载地图", "Level loaded");
        for (const [zh, en] of Object.entries(LEVEL_NAME_MAP)) {
            out = out.split(zh).join(en);
        }
        return out;
    }

    // 2026-11-02：地狱关动态波次消息
    if (msg.includes("地狱关卡 [第") && msg.includes("波·深渊决战]")) {
        const m = msg.match(/地狱关卡 \[第 (\d+) 波·深渊决战\]/);
        const waveNum = m ? m[1] : "?";
        return `🔥 Hell Level [Wave ${waveNum} · Abyss Showdown] - 4 raging Cerberus and sector guards stand ready!`;
    }

    // Equipment & pickups
    if (msg.startsWith("已装备: ")) {
        const rawName = msg.replace("已装备: ", "").trim();
        const enName = WEAPON_NAME_MAP[rawName] || rawName;
        return `Equipped: ${enName}`;
    }
    if (msg.startsWith("拾取武器: ")) {
        let rawName = msg.replace("拾取武器: ", "").replace(/\[|\]/g, "").trim();
        const enName = WEAPON_NAME_MAP[rawName] || rawName;
        return `Weapon acquired: [${enName}]`;
    }
    if (msg.startsWith("解锁新武器: ")) {
        let rawName = msg.replace("解锁新武器: ", "").replace(/\[|\]|！/g, "").trim();
        const enName = WEAPON_NAME_MAP[rawName] || rawName;
        return `New weapon unlocked: [${enName}]!`;
    }

    if (msg.includes("恶魔血祭! 层数: ")) {
        return msg.replace("😈 恶魔血祭! 层数: ", "😈 Demon Blood Rite! Stacks: ").replace(" (移速+", " (Move Speed +").replace(", 攻击+", ", Attack +");
    }
    if (msg.startsWith("镰刀回收解锁武器: ")) {
        let rawName = msg.replace("镰刀回收解锁武器: ", "").replace(/\[|\]|！/g, "").trim();
        const enName = WEAPON_NAME_MAP[rawName] || rawName;
        return `Scythe Reclaim unlocked weapon: [${enName}]!`;
    }
    if (msg.startsWith("镰刀回收拾取武器: ")) {
        let rawName = msg.replace("镰刀回收拾取武器: ", "").replace(/\[|\]/g, "").trim();
        const enName = WEAPON_NAME_MAP[rawName] || rawName;
        return `Scythe Reclaim picked up weapon: [${enName}]`;
    }

    // Wave announcements
    if (msg.startsWith("第 ") && msg.includes(" 波开始，检测到 ") && msg.includes(" 名敌军。")) {
        return msg.replace("第 ", "Wave ").replace(" 波开始，检测到 ", " started, detected ").replace(" 名敌军。", " hostiles.").replace(" ⚠️ 侦测到干扰者 (Jammer)！", " ⚠️ Jammer detected!");
    }
    if (msg.startsWith("测试靶场第 ") && msg.includes(" 波: 生成 ") && msg.includes(" 个巡逻靶标。")) {
        return msg.replace("测试靶场第 ", "Test Arena Wave ").replace(" 波: 生成 ", ": Spawned ").replace(" 个巡逻靶标。", " patrol targets.");
    }

    // Killstreaks unlock/lock
    if (msg.includes("未解锁！需 3 连杀")) {
        return msg.replace("❌ [机枪] 未解锁！需 3 连杀 (当前: ", "❌ [Machine Gun] Locked! Requires 3 kills (Current: ").replace(")", ")");
    }
    if (msg.includes("未解锁！需 5 连杀")) {
        return msg.replace("❌ [UAV打击] 未解锁！需 5 连杀 (当前: ", "❌ [UAV Strike] Locked! Requires 5 kills (Current: ").replace(")", ")");
    }
    if (msg.includes("未解锁！需 7 连杀")) {
        return msg.replace("❌ [无限盲区] 未解锁！需 7 连杀 (当前: ", "❌ [Full Blind Zone] Locked! Requires 7 kills (Current: ").replace(")", ")");
    }

    // Killstreak repeats
    if (msg.includes("再次达到 3 连杀！")) {
        return msg.replace("⚡ 再次达到 3 连杀！装备机枪并补充 30 发子弹 (当前: ", "⚡ [3 Kills Again] Equipped Machine Gun (+30 rounds, Total: ").replace(")", ")");
    }
    if (msg.includes("再次达到 5 连杀！")) {
        return msg.replace("⚡ 再次达到 5 连杀！装备 UAV打击并补充 5 次打击 (当前: ", "⚡ [5 Kills Again] Equipped UAV Strike (+5 charges, Total: ").replace(")", ")");
    }
    if (msg.includes("补充 30 发机枪弹药！")) {
        return msg.replace("⚡ [再次解锁连杀] 补充 30 发机枪弹药！(当前弹药: ", "⚡ [Streak Reward] +30 Machine Gun ammo! (Current: ").replace(")", ")");
    }
    if (msg.includes("补充 5 次 UAV打击！")) {
        return msg.replace("⚡ [再次解锁连杀] 补充 5 次 UAV打击！(当前次数: ", "⚡ [Streak Reward] +5 UAV Strikes! (Current: ").replace(")", ")");
    }

    // Ammo / Status
    if (msg.includes("机枪装备中")) {
        return msg.replace("机枪装备中 (当前弹药: ", "Machine Gun equipped (Ammo: ").replace(")", ")");
    }
    if (msg.includes("装备机枪")) {
        return msg.replace("装备机枪 (剩余弹药: ", "Equipped Machine Gun (Ammo: ").replace(")", ")");
    }
    if (msg.includes("UAV打击准备中")) {
        return msg.replace("UAV打击准备中 (当前剩余: ", "UAV Strike ready (Remaining: ").replace(" 次)", "x)");
    }
    if (msg.includes("装备 UAV打击")) {
        return msg.replace("装备 UAV打击 (剩余次数: ", "Equipped UAV Strike (Remaining: ").replace(")", ")");
    }

    // UAV Hit
    if (msg.includes("UAV打击命中坐标")) {
        return msg.replace("⚡ UAV打击命中坐标 (", "⚡ UAV Strike hit at (")
                  .replace(")！(剩余 ", ") (Remaining: ")
                  .replace(" 次)", "x)");
    }

    // 2026-11-11 V23：带动态数字的 L7/L8 日志英文翻译（静态 map 无法匹配）
    if (msg.includes("敌方盲区结束，累积伤害一并结算")) {
        return msg.replace("⚠️ 敌方盲区结束，累积伤害一并结算：防弹衣 -", "⚠️ Enemy Blind Zone ended, accumulated damage settled: Armor -").replace("，血量 -", ", HP -").replace("！", "!");
    }
    if (msg.startsWith("💥 盲区关闭，") && msg.includes("个布下的诱饵陷阱全部引爆")) {
        return msg.replace("💥 盲区关闭，", "💥 Blind Zone closed, ").replace(" 个布下的诱饵陷阱全部引爆！", " decoy traps detonated!");
    }
    if (msg.startsWith("拾取弹药 (+") && msg.endsWith(")")) {
        return msg.replace("拾取弹药 (+", "Ammo acquired (+").replace(")", " rounds)");
    }

    // Blind zone toggles
    if (msg.startsWith("盲区已关闭")) {
        return msg.replace("盲区已关闭 (能量耗尽)", "Blind Zone collapsed (Energy Depleted)")
                  .replace("盲区已关闭 (手动关闭)", "Blind Zone deactivated (Manual)")
                  .replace("盲区已关闭 (已瓦解)", "Blind Zone collapsed");
    }
    if (msg.includes("无限盲区已手动开启")) {
        return msg.replace("⚡ [无限盲区已手动开启] 剩余 ", "⚡ [Full Blind Zone active] Remaining ");
    }
    if (msg.includes("无限盲区已暂停")) {
        return msg.replace("⏸ [无限盲区已暂停] 剩余 ", "⏸ [Full Blind Zone paused] Remaining ")
                  .replace(" (按 Space 或 8 键可随时重新开启)", " (Press Space or 8 to resume)");
    }
    if (msg.includes("无限盲区暂停/结算")) {
        return msg.replace("⚡ [无限盲区暂停/结算] 剩余 ", "⚡ [Full Blind Zone settled] Remaining ")
                  .replace("，结算盲区延迟伤害 (", ", settled delayed damage on ")
                  .replace(" 个敌人)", " enemies");
    }

    // Fallback: replace any lingering standard terms
    let out = msg;
    for (const [zh, en] of Object.entries(WEAPON_NAME_MAP)) {
        out = out.split(zh).join(en);
    }
    for (const [zh, en] of Object.entries(LEVEL_NAME_MAP)) {
        out = out.split(zh).join(en);
    }
    return out;
}

function addLog(text) {
    const log = document.getElementById('log-panel');
    if (!log) return;
    const line = document.createElement('div');
    line.setAttribute('data-raw-text', text);
    line.innerText = "> " + translateLogMessage(text);
    log.appendChild(line);
    if(log.children.length > 5) log.removeChild(log.children[0]);
}
window.addLog = addLog;

function refreshLogPanelLanguage() {
    const log = document.getElementById('log-panel');
    if (!log) return;
    Array.from(log.children).forEach(child => {
        const raw = child.getAttribute('data-raw-text') || child.innerText.replace(/^>\s*/, '');
        child.setAttribute('data-raw-text', raw);
        child.innerText = "> " + translateLogMessage(raw);
    });
}
window.refreshLogPanelLanguage = refreshLogPanelLanguage;

function createExplosion(x, y, count = 15, color = null) {
    const isLevel0 = (typeof getCurrentLevelId === 'function' && getCurrentLevelId() === 'level0_test');
    let chosenColor = color;
    if (isLevel0) {
        // 在 Level 0 中，爆炸和恶魔受击/死亡粒子绝不能出现绿色或蓝色
        if (!chosenColor || chosenColor === '#00FF66' || chosenColor === '#00CCFF' || chosenColor === '#00E5FF' || chosenColor === '#00FF00' || chosenColor === '#38bdf8' || chosenColor === '#60a5fa' || chosenColor === '#93c5fd' || chosenColor === '#22c55e' || chosenColor === '#10b981') {
            chosenColor = Math.random() < 0.6 ? '#ff2200' : (Math.random() < 0.5 ? '#f43f5e' : '#f97316');
        }
    } else {
        if (!chosenColor) {
            chosenColor = Math.random() > 0.3 ? '#FF3344' : '#f43f5e';
        }
    }
    for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 1.5 + Math.random() * 4.5;
        particles.push({
            x: x, y: y,
            vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
            life: 25 + Math.random() * 15, maxLife: 40,
            color: chosenColor
        });
    }
    if (particles.length > 120) {
        particles.splice(0, particles.length - 120);
    }
}

function findReachableDropLocation(origX, origY) {
    const bounds = getLevelBounds();
    const levelId = (typeof levelManager !== 'undefined' && levelManager.getCurrentLevel) ? levelManager.getCurrentLevel().id : '';
    const isTrainLevel = (levelId === 'level6_train');
    
    // Check if point is inside or dangerously close to any prop (seats, desks, tables, counters, toilets, etc.)
    function isBlockedByProp(px, py, margin = 14) {
        if (typeof props === 'undefined' || !props || !props.length) return false;
        for (let p of props) {
            const pw = p.w || 24;
            const ph = p.h || 24;
            if (px >= p.x - margin && px <= p.x + pw + margin &&
                py >= p.y - margin && py <= p.y + ph + margin) {
                return true;
            }
        }
        return false;
    }

    // Train level specialized handling: central aisle is between y=95 and y=145 (center y=120)
    if (isTrainLevel) {
        let testX = Math.max(bounds.minX + 25, Math.min(bounds.maxX - 25, origX));
        let testY = origY;

        // If inside or behind north seats/structures (y < 88), push down to open aisle (y: 104)
        if (origY < 88) {
            testY = 104;
        } else if (origY > 152) {
            // If inside or behind south seats/structures (y > 152), push up to open aisle (y: 136)
            testY = 136;
        }

        if (!checkObstacleCollision(testX, testY, 20) && !isBlockedByProp(testX, testY, 12)) {
            return { x: testX, y: testY };
        }
    }

    // Bank level teller desk handling
    if (levelId === 'level3_bank') {
        let tellerX = -1;
        if (typeof obstacles !== 'undefined') {
            const tg = obstacles.find(o => o.label === 'TELLER GLASS' || (o.type === 'glass' && o.label && o.label.includes('TELLER')));
            if (tg) tellerX = tg.x;
        }
        if (tellerX > 0 && origX >= tellerX - 8 && origX <= tellerX + 55) {
            origX = (origX < tellerX + 22) ? (tellerX - 22) : (tellerX + 65);
        }
    }

    // Check if the original position is already open and reachable
    if (!checkObstacleCollision(origX, origY, 22) && !isBlockedByProp(origX, origY, 14)) {
        return { x: origX, y: origY };
    }

    // Search outward radially for the closest open, walkable point
    const angles = [
        0, Math.PI / 2, Math.PI, -Math.PI / 2,
        Math.PI / 4, 3 * Math.PI / 4, -3 * Math.PI / 4, -Math.PI / 4,
        Math.PI / 8, 3 * Math.PI / 8, 5 * Math.PI / 8, 7 * Math.PI / 8,
        -Math.PI / 8, -3 * Math.PI / 8, -5 * Math.PI / 8, -7 * Math.PI / 8
    ];

    for (let dist = 16; dist <= 150; dist += 12) {
        for (let angle of angles) {
            let tx = origX + Math.cos(angle) * dist;
            let ty = origY + Math.sin(angle) * dist;

            // In train levels, avoid moving further toward exterior walls
            if (isTrainLevel) {
                if (origY < 90 && ty < origY) continue;
                if (origY > 150 && ty > origY) continue;
            }

            if (tx - 20 < bounds.minX || tx + 20 > bounds.maxX || ty - 20 < bounds.minY || ty + 20 > bounds.maxY) {
                continue;
            }

            if (!checkObstacleCollision(tx, ty, 20) && !isBlockedByProp(tx, ty, 12)) {
                return { x: tx, y: ty };
            }
        }
    }

    // Fallback: relax prop clearance
    for (let dist = 12; dist <= 160; dist += 16) {
        for (let angle of angles) {
            let tx = origX + Math.cos(angle) * dist;
            let ty = origY + Math.sin(angle) * dist;
            if (!checkObstacleCollision(tx, ty, 18)) {
                return { x: tx, y: ty };
            }
        }
    }

    return { x: origX, y: origY };
}

function spawnDropItem(x, y) {
    const reachable = findReachableDropLocation(x, y);
    x = reachable.x;
    y = reachable.y;

    const curLvl = getCurrentLevelId();
    // 2026-11-07 Level 7 掉落：恢复正常掉落血包和补给，大幅减少弹药掉落概率（但弹药概率仍略高于血包和补给）
    if (curLvl === 'level7_lab' || curLvl === 'level7_test') {
        const rand = Math.random();
        if (rand < 0.65) {
            if (rand < 0.27) {
                dropItems.push({ x, y, type: 'ammo', timer: 700 });
            } else if (rand < 0.46) {
                dropItems.push({ x, y, type: 'medkit', timer: 700 });
            } else {
                dropItems.push({ x, y, type: 'battery', timer: 700 });
            }
        }
        return;
    }

    const rand = Math.random();
    if (rand < 0.7) {
        if (curLvl === 'level0_test') {
            if (rand < 0.35) {
                dropItems.push({ x, y, type: 'medkit', timer: 700 });
            } else {
                dropItems.push({ x, y, type: 'battery', timer: 700 });
            }
        } else {
            if (rand < 0.25) {
                dropItems.push({ x, y, type: 'medkit', timer: 700 });
            } else if (rand < 0.50) {
                dropItems.push({ x, y, type: 'battery', timer: 700 });
            } else {
                const allWps = [WEAPONS.PISTOL, WEAPONS.SNIPER, WEAPONS.SMG, WEAPONS.GRENADE];
                const lockedWps = allWps.filter(w => !unlockedWeapons.includes(w.id));
                const wpToDrop = lockedWps.length > 0 ? lockedWps[Math.floor(Math.random() * lockedWps.length)] : allWps[Math.floor(Math.random() * allWps.length)];
                dropItems.push({ x, y, type: 'weapon', weaponData: wpToDrop, timer: 700 });
            }
        }
    }
}

function toggleBlindZone() {
    if (player.hp <= 0 || isGameOver || isPaused) return;

    // 处于干扰者 (Jammer) 盲区压制内时，玩家无法启动自己的盲区发生器！
    if (typeof inJammerBlindZone === 'function') {
        const jammerState = inJammerBlindZone(player.x, player.y);
        if (jammerState && jammerState.inZone) {
            // V7：特种兵的盲区压制，文案与粒子走翡翠
            const isSpecialZone = jammerState.jammer && jammerState.jammer.isSpecial;
            addLog(isSpecialZone ? "⚠️ 处于特种兵干扰区内，盲区发生器被强力干扰无法启动！" : "⚠️ 处于干扰者 (Jammer) 盲区压制内，盲区发生器被强力干扰无法启动！");
            if (typeof soundManager !== 'undefined' && soundManager.playAlarm) soundManager.playAlarm();
            if (typeof createExplosion === 'function') createExplosion(player.x, player.y, 8, isSpecialZone ? '#10b981' : '#C084FC');
            return;
        }
    }

    // V7：处于特种兵的干扰区内时，玩家同样无法启动自己的盲区发生器！
    if (typeof isPlayerInSpecialNoBlindCircle === 'function') {
        const noBlindEnemy = isPlayerInSpecialNoBlindCircle();
        if (noBlindEnemy) {
            addLog("⚠️ 处于特种兵干扰区内，盲区发生器被压制无法启动！");
            if (typeof soundManager !== 'undefined' && soundManager.playAlarm) soundManager.playAlarm();
            if (typeof createExplosion === 'function') createExplosion(player.x, player.y, 8, '#10b981');
            return;
        }
    }

    const currentLevelId = (typeof levelManager !== 'undefined' && levelManager.getCurrentLevel) ? levelManager.getCurrentLevel().id : '';
    if (isKillstreakSupportedLevel(currentLevelId) && level0InfiniteBlindTimer > 0) {
        if (blindActive) {
            pauseInfiniteBlindZone();
        } else {
            resumeInfiniteBlindZone();
        }
        return;
    }
    if (!blindActive) {
        if (blindEnergy >= 15) {
            blindActive = true;
            const curLvl = (typeof getCurrentLevelId === 'function') ? getCurrentLevelId() : '';
            blindZone = { x: player.x, y: player.y, radius: (curLvl === 'level0_test' ? 300 : 240) };
            addLog("盲区已开启");
            if (typeof soundManager !== 'undefined') {
                soundManager.playBlindZone();
            }
        } else {
            addLog("能量不足，无法开启盲区！");
        }
    } else {
        closeBlindZone("MANUAL DEACTIVATION");
    }
}

function closeBlindZone(reason = "COLLAPSED") {
    if (!blindActive && level0InfiniteBlindTimer <= 0) return;
    const currentLevelId = (typeof levelManager !== 'undefined' && levelManager.getCurrentLevel) ? levelManager.getCurrentLevel().id : '';
    if (isKillstreakSupportedLevel(currentLevelId) && level0InfiniteBlindTimer > 0 && reason === "MANUAL DEACTIVATION") {
        pauseInfiniteBlindZone();
        return;
    }
    blindActive = false;
    blindZone = null;
    level0InfiniteBlindTimer = 0;
    level0InfiniteBlindPaused = false;
    level0InfiniteBlindActiveLast = false;
    addLog(`盲区已关闭 (${reason === "ENERGY DEPLETED" ? "能量耗尽" : (reason === "MANUAL DEACTIVATION" ? "手动关闭" : "已瓦解")})`);
    if (typeof soundManager !== 'undefined') {
        soundManager.stopBlindZone();
    }
    
    enemies.forEach(e => {
        if (e.pendingDamage > 0) {
            applyDamageToEnemy(e, e.pendingDamage);
            e.pendingDamage = 0;
            e.pendingDamageInAltar = false;
            if (currentLevelId !== 'level0_test') {
                e.alert = true; e.alertCooldown = 300;
            }
            e.hitTimer = 8;
            createExplosion(e.x, e.y, 20);
        }
    });

    // V11：盲区关闭时布下的雷全部自动引爆（仍有伤害——120px 内敌人即死；之前雷一直留在场上）
    if (typeof traps !== 'undefined' && traps.length > 0) {
        let detonated = 0;
        traps.forEach(t => {
            createExplosion(t.x, t.y, 25, '#FF6600');
            if (typeof enemies !== 'undefined') {
                enemies.slice().forEach(e => {
                    if (e.hp > 0 && Math.hypot(e.x - t.x, e.y - t.y) <= 120) {
                        applyDamageToEnemy(e, e.maxHp + 100);
                    }
                });
            }
            detonated++;
        });
        traps.length = 0;
        if (detonated > 0) {
            if (typeof soundManager !== 'undefined') soundManager.playExplosion();
            if (typeof window.__juiceAddTrauma === 'function') window.__juiceAddTrauma(0.3);
            if (typeof addLog === 'function') addLog('💥 盲区关闭，' + detonated + ' 个布下的诱饵陷阱全部引爆！');
        }
    }
}

// 2026-11-02：地狱血祭完成 → 祭坛法阵（复用血祭印风格，粒子升天，红→青渐变）
function triggerHellAltarSeal() {
    hellAltarSeals.push({
        x: 1920, y: 500, // 祭坛中心
        radius: 12, maxRadius: 110,
        timer: 0, duration: 240, // 4 秒
        rotation: 0
    });
    // 初始爆发：红色粒子
    for (let i = 0; i < 50; i++) {
        const sx = 1920 + (Math.random() - 0.5) * 160;
        const sy = 500 - Math.random() * 40;
        particles.push({
            x: sx, y: sy,
            vx: (Math.random() - 0.5) * 2.5,
            vy: -3 - Math.random() * 5,
            life: 70 + Math.random() * 50,
            maxLife: 120,
            color: '#f43f5e',
            size: 2 + Math.random() * 1,
            isHellRiteParticle: true,
            spawnY: sy
        });
    }
}

function triggerSoulSacrificeEffect(x, y, healHp = 0, healShield = 0) {    bloodSacrificeSeals.push({
        x: x, y: y,
        radius: 12, maxRadius: 82,
        timer: 0, duration: 150,
        rotation: Math.random() * Math.PI * 2,
        // 2026-11-01 地狱改造：击杀回血挂在方阵生命周期内逐帧补给
        healHp: healHp, healShield: healShield,
        healedHp: 0, healedShield: 0
    });

    for (let k = 0; k < 24; k++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 2.0 + Math.random() * 3.5;
        particles.push({
            x: x + Math.cos(ang) * 12,
            y: y + Math.sin(ang) * 12,
            vx: Math.cos(ang) * spd + (player.x - x) * 0.02,
            vy: Math.sin(ang) * spd - 2,
            life: 35 + Math.floor(Math.random() * 20),
            maxLife: 55,
            color: Math.random() < 0.5 ? '#f43f5e' : (Math.random() < 0.5 ? '#fda4af' : '#fb7185'),
            isSoulStreamer: true
        });
    }

    createExplosion(x, y, 28, '#f43f5e');
}

function applyDamageToEnemy(enemy, amount, isSoulSiphon = false) {
    const isUsingSoulSiphon = (currentWeapon && currentWeapon.id === WEAPONS.SOUL_SIPHON.id);
    if (isUsingSoulSiphon && player.demonPactStacks > 0 && player.demonPactTimer > 0) {
        amount = Math.round(amount * (1 + player.demonPactStacks * 0.15));
    }
    const wasAlive = enemy.hp > 0;

    // 当敌军遭受伤害受击时，瞬间将其朝向锁定向玩家坐标，并给予掏枪硬直，彻底消除向原巡逻方向错位射击的 Bug
    if (wasAlive && typeof player !== 'undefined' && player) {
        enemy.alert = true;
        enemy.alertCooldown = 300;
        enemy.angle = Math.atan2(player.y - enemy.y, player.x - enemy.x);
        if ((enemy.shootCooldown || 0) < 14) {
            enemy.shootCooldown = 14;
        }
    }

    // 干扰者遭受攻击时立即发动盲区并在烟雾内战术闪避变轨
    if (enemy.isJammer && wasAlive) {
        if (typeof triggerJammerBlind === 'function') {
            triggerJammerBlind(enemy, 'damage');
        }
        if (enemy.jammerBlindActive) {
            enemy.jammerEvadeAngle = Math.random() * Math.PI * 2;
            enemy.jammerEvadeBurst = 25; // 25 帧闪避机动加速
            enemy.jammerEvadeTimer = 45;
            if (typeof createExplosion === 'function') {
                createExplosion(enemy.x, enemy.y, 8, '#C084FC');
            }
        }
    }
    if (enemy.shield > 0) {
        const isDemon = enemy.isDemon || (getCurrentLevelId() === 'level0_test');
        if (enemy.shield >= amount) {
            enemy.shield -= amount;
            createExplosion(enemy.x, enemy.y, 6, isDemon ? '#f97316' : (enemy.isJammer ? '#C084FC' : '#00CCFF'));
            return;
        } else {
            const overflow = amount - enemy.shield;
            enemy.shield = 0;
            enemy.hp -= overflow;
            createExplosion(enemy.x, enemy.y, enemy.isJammer ? 12 : 6, isDemon ? '#ff2200' : (enemy.isJammer ? '#C084FC' : '#FF3344'));
            if (enemy.isJammer) {
                for (let k = 0; k < 10; k++) {
                    particles.push({
                        x: enemy.x, y: enemy.y,
                        vx: (Math.random() - 0.5) * 4.5,
                        vy: (Math.random() - 0.5) * 4.5,
                        life: 18, maxLife: 18,
                        color: '#C084FC'
                    });
                }
                if (typeof addLog === 'function') addLog("🛡️ 敌方防弹衣已碎裂！");
            }
        }
    } else {
        enemy.hp -= amount;
        const isDemon = enemy.isDemon || (getCurrentLevelId() === 'level0_test');
        createExplosion(enemy.x, enemy.y, 8, isDemon ? '#ff2200' : '#FF3344');
    }

    if (wasAlive && enemy.hp <= 0) {
        killCount++;
        if (enemy.isJammer) {
            enemy.jammerBlindActive = false;
            if (typeof addLog === 'function') addLog("⚡ 干扰者已被击毙，盲区消散！");
        }
        const currentLevelId = getCurrentLevelId();
        if (isKillstreakSupportedLevel(currentLevelId)) {
            const isUsingReward = (currentWeapon.id === WEAPONS.MACHINE_GUN.id || currentWeapon.id === WEAPONS.UAV.id || (level0InfiniteBlindTimer > 0 && blindActive));
            if (!isUsingReward) {
                level0StreakCount++;
                if (level0StreakCount === 3) {
                    if (typeof addLog === 'function') addLog("⚡ [3连杀达成] 机枪已就绪！按数字键 6 或点击右下角图标使用");
                    createExplosion(player.x, player.y, 16, '#FF9900');
                } else if (level0StreakCount === 5) {
                    if (typeof addLog === 'function') addLog("⚡ [5连杀达成] UAV打击已就绪！按数字键 7 或点击右下角图标使用");
                    createExplosion(player.x, player.y, 20, '#00E5FF');
                } else if (level0StreakCount === 7) {
                    if (typeof addLog === 'function') addLog("⚡ [7连杀达成] 无限盲区已就绪！按数字键 8 或点击右下角图标使用");
                    createExplosion(player.x, player.y, 24, '#E024FF');
                }
            }
        }
        if (enemy.isCerberus) {
            if (typeof addLog === 'function') {
                addLog(enemy.isEnragedPod
                    ? "💀 暴怒地狱三头犬轰然解体！三首湮灭为黑曜石碎屑与翡翠残液！"
                    : "💀 狂暴的地狱三头犬轰然解体！三首湮灭为黑曜石碎屑与熄灭火星！");
            }
            createExplosion(enemy.x, enemy.y, 35, '#ff2200');
            createExplosion(enemy.x, enemy.y, 25, '#f97316');
            createExplosion(enemy.x, enemy.y, 18, '#10b981');
        } else if (enemy.isEnragedPod && enemy.isDemon) {
            if (typeof addLog === 'function') {
                addLog("💀 暴怒恶魔已被击毙！焦红翼膜化作余烬与翡翠残液！");
            }
            createExplosion(enemy.x, enemy.y, 16, '#10b981');
        }
        const isDemonDeath = enemy.isDemon || (currentLevelId === 'level0_test');
        const killedBySoulSiphon = isUsingSoulSiphon && (isSoulSiphon || enemy.killedBySoulSiphon);
        if (isDemonDeath && killedBySoulSiphon) {
            // 2026-11-01 地狱改造：按敌人强度计算回血/甲（恶魔180→27血/36甲，三头犬400→60血/80甲）
            const strength = enemy.maxHp || enemy.hp || 100;
            const healHp = Math.round(strength * 0.15);
            const healShield = Math.round(strength * 0.20);
            // 2026-11-01 地狱任务：祭坛区域灵魂汲取击杀计数
            // 2026-11-07：推迟伤害结算时也算——以造成伤害时的位置（pendingDamageInAltar 标记）为准，
            // 而非结算时位置（恶魔在盲区内游走，结算时常已走出祭坛）
            const hs = window.__hellState;
            if (hs && hs.active && currentLevelId === 'level0_test' && (isInAltarArea(enemy.x, enemy.y) || enemy.pendingDamageInAltar)) {
                hs.altarKills++;
                if (enemy.isCerberus) hs.altarCerberusKills++;
                if (typeof addLog !== 'undefined') {
                    const isEn = (window.__gameLang === 'en');
                    addLog(isEn
                        ? `Altar sacrifice: ${hs.altarKills}/5 (Cerberus: ${hs.altarCerberusKills}/1)`
                        : `祭坛献祭：${hs.altarKills}/5（地狱三头犬：${hs.altarCerberusKills}/1）`, '#fca5a5');
                }
                // 检查任务完成
                if (checkHellQuestComplete()) {
                    onHellQuestComplete();
                }
            } else if (hs && hs.active && currentLevelId === 'level0_test') {
                // 2026-11-07：祭坛外用灵魂汲取击杀不计数，提示玩家（8 秒内只提示一次，免刷屏）
                if (typeof addLog !== 'undefined' && Date.now() - lastAltarHintTime > 8000) {
                    lastAltarHintTime = Date.now();
                    const isEn = (window.__gameLang === 'en');
                    addLog(isEn
                        ? 'Soul Siphon kill not counted: sacrifices must be made within the altar area!'
                        : '灵魂汲取击杀未计数：需在祭坛区域内献祭才计数！', '#fca5a5');
                }
            }
            triggerSoulSacrificeEffect(enemy.x, enemy.y, healHp, healShield);
        } else if (isDemonDeath) {
            createExplosion(enemy.x, enemy.y, 22, Math.random() < 0.6 ? '#ff2200' : '#f43f5e');
        } else {
            createExplosion(enemy.x, enemy.y, 18);
        }
        spawnDropItem(enemy.x, enemy.y);
    }
    // 打击感：命中火花 + 击杀顿帧（2026-11-01；伤害数字已移除）
    if (typeof window.__juiceOnEnemyDamaged === 'function' && wasAlive) {
        window.__juiceOnEnemyDamaged(enemy, amount, wasAlive, enemy.hp <= 0);
    }
}

function inBlindZone(x, y) {
    if (!blindActive) return false;
    if (level0InfiniteBlindTimer > 0) {
        return true;
    }
    if (!blindZone) return false;
    const dx = x - blindZone.x, dy = y - blindZone.y;
    return (dx*dx + dy*dy) <= blindZone.radius * blindZone.radius;
}

function inJammerBlindZone(x, y) {
    if (typeof enemies === 'undefined' || !enemies) return { inZone: false, jammer: null };
    for (let i = 0; i < enemies.length; i++) {
        const en = enemies[i];
        // V7：特种兵的盲区与干扰者盲区共用同一判定（玩家在内视野收缩、移速变慢、无法发动盲区）
        if (en.hp > 0 && (en.isJammer || en.isSpecial) && en.jammerBlindActive) {
            const rad = en.jammerBlindRadius || 130;
            const zx = (typeof en.jammerZoneX === 'number') ? en.jammerZoneX : en.x;
            const zy = (typeof en.jammerZoneY === 'number') ? en.jammerZoneY : en.y;
            const dx = x - zx, dy = y - zy;
            if ((dx * dx + dy * dy) <= rad * rad) {
                return { inZone: true, jammer: en, radius: rad, zoneX: zx, zoneY: zy };
            }
        }
    }
    return { inZone: false, jammer: null };
}

function isLineBlockedByJammerZone(x1, y1, x2, y2) {
    if (typeof enemies === 'undefined' || !enemies) return false;
    for (let i = 0; i < enemies.length; i++) {
        const en = enemies[i];
        // V7：特种兵的盲区同样阻断视线
        if (en.hp > 0 && (en.isJammer || en.isSpecial) && en.jammerBlindActive) {
            const rad = en.jammerBlindRadius || 130;
            const zx = (typeof en.jammerZoneX === 'number') ? en.jammerZoneX : en.x;
            const zy = (typeof en.jammerZoneY === 'number') ? en.jammerZoneY : en.y;
            
            // 如果起点已在盲区内，说明玩家已深入盲区，视线不在此处做全局阻断（由深入逻辑和视锥扫射判定负责）
            const d1Sq = (x1 - zx) * (x1 - zx) + (y1 - zy) * (y1 - zy);
            if (d1Sq <= rad * rad) continue;
            
            // 玩家在盲区外：如果目标终点在盲区内，视线直接被阻断
            const d2Sq = (x2 - zx) * (x2 - zx) + (y2 - zy) * (y2 - zy);
            if (d2Sq <= rad * rad) return true;
            
            // 玩家和目标都在盲区外，但视线穿过了盲区圆（盲区遮蔽视线）
            const dx = x2 - x1, dy = y2 - y1;
            const lenSq = dx * dx + dy * dy;
            if (lenSq > 0) {
                const t = Math.max(0, Math.min(1, ((zx - x1) * dx + (zy - y1) * dy) / lenSq));
                const projX = x1 + t * dx;
                const projY = y1 + t * dy;
                const distSq = (zx - projX) * (zx - projX) + (zy - projY) * (zy - projY);
                if (distSq <= rad * rad) return true;
            }
        }
    }
    return false;
}

function getPlayerEffectiveFOV() {
    const jammerCheck = inJammerBlindZone(player.x, player.y);
    if (jammerCheck.inZone) {
        return {
            fov: Math.PI / 4.2,      // 盲区内视野角度狭窄 (约43度)
            viewDistance: 160         // 盲区内视野距离严重衰减 (160px)
        };
    }
    return {
        fov: player.fov,
        viewDistance: player.viewDistance
    };
}

function isEntityInPool(x, y) {
    const currentLevelId = (typeof levelManager !== 'undefined' && levelManager.getCurrentLevel) ? levelManager.getCurrentLevel().id : '';
    if (currentLevelId !== 'level4_yacht' && currentLevelId !== 'level0_test') return false;
    for (let obs of obstacles) {
        if (obs.type === 'pool' || obs.label === 'SWIMMING POOL') {
            if (x >= obs.x && x <= obs.x + obs.w && y >= obs.y && y <= obs.y + obs.h) {
                return true;
            }
        }
    }
    return false;
}

function isEntityInIceLake(x, y, radius = 16) {
    if (typeof obstacles === 'undefined' || !obstacles) return false;
    for (let obs of obstacles) {
        if (obs.type === 'ice_lake' || obs.type === 'ice') {
            if (obs.points && Array.isArray(obs.points)) {
                if (isPointInPolygon(x, y, obs.points)) return true;
                if (radius > 0 && typeof pointCirclePolygonCollision === 'function') {
                    if (pointCirclePolygonCollision(x, y, radius, obs.points)) return true;
                }
            } else if (obs.x !== undefined && obs.w !== undefined && obs.h !== undefined) {
                if (x >= obs.x - radius && x <= obs.x + obs.w + radius && y >= obs.y - radius && y <= obs.y + obs.h + radius) return true;
            }
        }
    }
    return false;
}

function isEntityInLava(x, y, radius = 16) {
    if (typeof obstacles === 'undefined' || !obstacles) return false;
    for (let obs of obstacles) {
        if (obs.type === 'lava') {
            if (obs.points && Array.isArray(obs.points)) {
                if (isPointInPolygon(x, y, obs.points)) return true;
                if (radius > 0 && typeof pointCirclePolygonCollision === 'function') {
                    if (pointCirclePolygonCollision(x, y, radius, obs.points)) return true;
                }
            } else if (obs.x !== undefined && obs.w !== undefined && obs.h !== undefined) {
                if (x >= obs.x - radius && x <= obs.x + obs.w + radius && y >= obs.y - radius && y <= obs.y + obs.h + radius) return true;
            }
        }
    }
    return false;
}

function shoot() {
    if (player.hp <= 0 || isGameOver || isPaused || shootCooldownTimer > 0) return;
    
    if (cachedIsPlayerInPool && currentWeapon.type !== 'grenade') {
        if (typeof addLog === 'function') {
            addLog("泳池内无法使用枪械");
        }
        return;
    }

    const currentLevelId = (typeof levelManager !== 'undefined' && levelManager.getCurrentLevel) ? levelManager.getCurrentLevel().id : '';

    if (isKillstreakSupportedLevel(currentLevelId) && currentWeapon.id === WEAPONS.MACHINE_GUN.id) {
        if (level0MgAmmo <= 0) {
            if (typeof addLog === 'function') addLog("机枪弹药用尽！");
            switchWeapon(WEAPONS.RIFLE);
            return;
        }
        if (!level0MgFirstUseDone) {
            level0StreakCount = 0;
            level0MgFirstUseDone = true;
            if (typeof addLog === 'function') addLog("⚡ [机枪首次开火] 连杀数重置为0");
        }
        level0MgAmmo--;
    }

    if (isKillstreakSupportedLevel(currentLevelId) && currentWeapon.type === 'uav') {
        if (level0UavAmmo <= 0) {
            if (typeof addLog === 'function') addLog("UAV打击次数已用尽");
            if (unlockedWeapons.includes(WEAPONS.MACHINE_GUN.id) && level0MgAmmo > 0) {
                switchWeapon(WEAPONS.MACHINE_GUN);
            } else {
                switchWeapon(WEAPONS.RIFLE);
            }
            return;
        }

        if (!level0UavFirstUseDone) {
            level0StreakCount = 0;
            level0UavFirstUseDone = true;
            if (typeof addLog === 'function') addLog("⚡ [UAV首次打击] 连杀数重置为0");
        }

        level0UavAmmo--;
        shootCooldownTimer = currentWeapon.cooldown;
        const worldMouse = getWorldMouse();
        const tx = worldMouse.x;
        const ty = worldMouse.y;

        if (typeof soundManager !== 'undefined') {
            soundManager.playShoot('grenade');
        }

        const isLvl0Uav = (getCurrentLevelId() === 'level0_test');
        createExplosion(tx, ty, 30, isLvl0Uav ? '#ff2200' : '#00FF66');
        createExplosion(tx, ty, 25, '#FF5500');
        createExplosion(tx, ty, 15, '#FFFFFF');
        // UAV打击是真爆炸，震屏+爆炸音同步（2026-11-02）
        if (typeof window.__juiceAddTrauma === 'function') { window.__juiceAddTrauma(0.3); }
        if (typeof soundManager !== 'undefined') { soundManager.playExplosion(); }

        for (let i = 0; i < 25; i++) {
            particles.push({
                x: tx + (Math.random() - 0.5) * 40,
                y: ty + (Math.random() - 0.5) * 40,
                vx: (Math.random() - 0.5) * 8,
                vy: (Math.random() - 0.5) * 8,
                life: 30 + Math.random() * 20,
                maxLife: 50,
                color: isLvl0Uav
                    ? (Math.random() < 0.5 ? '#ff2200' : (Math.random() < 0.5 ? '#f97316' : '#ffffff'))
                    : (Math.random() < 0.5 ? '#00FF66' : '#00E5FF')
            });
        }

        if (typeof addLog === 'function') {
            addLog(`⚡ UAV打击命中坐标 (${Math.round(tx)}, ${Math.round(ty)})！(剩余 ${level0UavAmmo} 次)`);
        }

        enemies.forEach(e => {
            if (e.hp <= 0) return;
            const dist = Math.hypot(e.x - tx, e.y - ty);
            if (dist <= (currentWeapon.blastRadius || 180)) {
                e.shield = 0;
                applyDamageToEnemy(e, 99999);
                e.hitTimer = 10;
                createExplosion(e.x, e.y, 25, '#FF3344');
            }
        });

        if (level0UavAmmo <= 0) {
            setTimeout(() => {
                if (currentWeapon.id === WEAPONS.UAV.id) {
                    // 2026-11-02 修复：延时自动切换也要检查机枪弹药，否则会切到0弹药的机枪上导致无法开火
                    if (unlockedWeapons.includes(WEAPONS.MACHINE_GUN.id) && level0MgAmmo > 0) {
                        switchWeapon(WEAPONS.MACHINE_GUN);
                    } else {
                        switchWeapon(WEAPONS.RIFLE);
                    }
                }
            }, 500);
        }
        return;
    }
    
    // 实验：L7/L8 有限弹药——普通武器每次开火扣 1 发（机枪/UAV/地狱形态武器不走常规弹匣扣弹）
    if ((currentLevelId === 'level7_lab' || currentLevelId === 'level7_test') && !(currentWeapon && currentWeapon.isL8HellWeapon)) {
        if (!__l78AmmoConsume(currentWeapon.id)) {
            // 换弹中不刷"弹药耗尽"（只在真正无弹时提示）
            if (!__l78Reloading && typeof addLog === 'function') addLog("弹药耗尽！");
            return;
        }
    }

    const activeWeapon = getEffectiveWeapon(currentWeapon);

    if (cachedIsPlayerInPool && activeWeapon.type !== 'grenade') {
        if (typeof addLog === 'function') {
            addLog("泳池内无法使用枪械");
        }
        return;
    }
    
    if (typeof soundManager !== 'undefined') {
        soundManager.playShoot(activeWeapon.type);
    }
    
    shootCooldownTimer = activeWeapon.cooldown;
    if (activeWeapon.type !== 'grenade') {
        player.flashTimer = 3;
    } else {
        player.flashTimer = 0;
    }
    const worldMouse = getWorldMouse();
    const angle = Math.atan2(worldMouse.y - player.y, worldMouse.x - player.x);
    // 打击感：枪口火光（转管机枪与固定击发枪管对齐；其余武器保持原位）
    if (typeof window.__juiceMuzzle === 'function' && activeWeapon.type !== 'grenade') {
        if (activeWeapon && activeWeapon.hellKey === 'minigun') {
            const mPos = __getL8MinigunFireMuzzleWorld(player.x, player.y, angle);
            window.__juiceMuzzle(mPos.x, mPos.y, angle);
        } else {
            window.__juiceMuzzle(player.x, player.y, angle);
        }
    }

    const isLevel0 = (typeof getCurrentLevelId === 'function' && getCurrentLevelId() === 'level0_test');

    if (activeWeapon.type === 'grenade') {
        grenades.push({
            x: player.x, y: player.y,
            targetX: worldMouse.x, targetY: worldMouse.y,
            startX: player.x, startY: player.y,
            vx: Math.cos(angle) * activeWeapon.speed,
            vy: Math.sin(angle) * activeWeapon.speed,
            traveled: 0,
            maxDist: Math.min(activeWeapon.range, Math.hypot(worldMouse.x - player.x, worldMouse.y - player.y)),
            damage: activeWeapon.damage,
            blastRadius: activeWeapon.blastRadius
        });
    } else if (activeWeapon.type === 'rune_scythe') {
        const scytheDist = Math.hypot(worldMouse.x - player.x, worldMouse.y - player.y);
        const maxD = Math.min(activeWeapon.range, Math.max(160, scytheDist));
        runeScythes.push({
            x: player.x + Math.cos(angle) * 20,
            y: player.y + Math.sin(angle) * 20,
            startX: player.x,
            startY: player.y,
            vx: Math.cos(angle) * activeWeapon.speed,
            vy: Math.sin(angle) * activeWeapon.speed,
            traveled: 0,
            maxDist: maxD,
            returning: false,
            damage: activeWeapon.damage,
            radius: activeWeapon.radius,
            spinAngle: angle,
            hitEnemies: new Set(),
            speed: activeWeapon.speed
        });
    } else if (activeWeapon.type === 'lava_circle') {
        const dist = Math.hypot(worldMouse.x - player.x, worldMouse.y - player.y);
        const maxR = activeWeapon.range;
        let tx = worldMouse.x;
        let ty = worldMouse.y;
        if (dist > maxR) {
            tx = player.x + Math.cos(angle) * maxR;
            ty = player.y + Math.sin(angle) * maxR;
        }
        lavaCircles.push({
            x: tx,
            y: ty,
            radius: activeWeapon.radius || 95,
            timer: 0,
            delay: 15,
            duration: 90,
            damage: activeWeapon.damage,
            tickTimer: 0
        });
        if (typeof addLog === 'function') {
            addLog("🔥 召唤地狱熔岩降临法阵！");
        }
    } else if (activeWeapon.type === 'soul_siphon') {
        const speed = activeWeapon.speed || 22;
        playerBullets.push({
            x: player.x + Math.cos(angle) * 20,
            y: player.y + Math.sin(angle) * 20,
            startX: player.x, startY: player.y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            traveled: 0,
            maxRange: activeWeapon.range,
            damage: activeWeapon.damage,
            radius: activeWeapon.radius,
            penetrations: 1,
            isSoulSiphon: true
        });
    } else if (activeWeapon.type === 'shotgun') {
        if (isLevel0) {
            // Level 0 专有：重型三管猎枪并列发射 3 发大口径高膛压重弹头 (Parallel 3-Slug Barrage)
            const perpX = -Math.sin(angle);
            const perpY = Math.cos(angle);
            const lateralOffsets = [-9, 0, 9];
            const angleOffsets = [-0.02, 0, 0.02];
            for (let i = 0; i < 3; i++) {
                const off = lateralOffsets[i];
                const slugAngle = angle + angleOffsets[i];
                playerBullets.push({
                    x: player.x + Math.cos(angle) * 24 + perpX * off,
                    y: player.y + Math.sin(angle) * 24 + perpY * off,
                    startX: player.x + perpX * off, startY: player.y + perpY * off,
                    vx: Math.cos(slugAngle) * activeWeapon.speed,
                    vy: Math.sin(slugAngle) * activeWeapon.speed,
                    traveled: 0,
                    maxRange: activeWeapon.range,
                    damage: activeWeapon.damage,
                    baseDamage: activeWeapon.damage,
                    radius: activeWeapon.radius || 5.6,
                    penetrations: 1,
                    isShotgunSlug: true
                });
            }
        } else {
            // 正式关卡 (Level 1~7)：恢复 100% 原始 12 弹丸散射模式
            const pellets = activeWeapon.pellets || 12;
            const spread = activeWeapon.spread || 0.28;
            for (let i = 0; i < pellets; i++) {
                const pelletAngle = angle + (Math.random() - 0.5) * spread;
                const speedVar = activeWeapon.speed * (0.88 + Math.random() * 0.24);
                playerBullets.push({
                    x: player.x + Math.cos(angle) * 24,
                    y: player.y + Math.sin(angle) * 24,
                    startX: player.x, startY: player.y,
                    vx: Math.cos(pelletAngle) * speedVar,
                    vy: Math.sin(pelletAngle) * speedVar,
                    traveled: 0,
                    maxRange: activeWeapon.range * (0.85 + Math.random() * 0.3),
                    damage: activeWeapon.damage,
                    radius: activeWeapon.radius || 3.8,
                    penetrations: 1
                });
            }
        }
    } else if (activeWeapon && activeWeapon.hellKey === 'minigun') {
        // 转管机枪：子弹固定从第 3 根（12 点位顶部居中偏内）击发枪管口射出，远距微收敛瞄准准星
        const mPos = __getL8MinigunFireMuzzleWorld(player.x, player.y, angle);
        const distToMouse = Math.hypot(worldMouse.x - player.x, worldMouse.y - player.y);
        const fireAngle = (distToMouse > 48)
            ? Math.atan2(worldMouse.y - mPos.y, worldMouse.x - mPos.x)
            : angle;
        playerBullets.push({
            x: mPos.x,
            y: mPos.y,
            startX: mPos.x, startY: mPos.y,
            vx: Math.cos(fireAngle) * activeWeapon.speed,
            vy: Math.sin(fireAngle) * activeWeapon.speed,
            traveled: 0,
            maxRange: activeWeapon.range,
            damage: activeWeapon.damage,
            radius: activeWeapon.radius,
            penetrations: 1
        });
    } else {
        playerBullets.push({
            x: player.x + Math.cos(angle) * 24,
            y: player.y + Math.sin(angle) * 24,
            startX: player.x, startY: player.y,
            vx: Math.cos(angle) * activeWeapon.speed,
            vy: Math.sin(angle) * activeWeapon.speed,
            traveled: 0,
            maxRange: activeWeapon.range,
            damage: activeWeapon.damage,
            radius: activeWeapon.radius,
            penetrations: 1
        });
    }

    if (inBlindZone(player.x, player.y)) {
        enemies.forEach(e => {
            if (!inBlindZone(e.x, e.y) && !e.alert && Math.hypot(e.x - player.x, e.y - player.y) < 450) {
                e.confusedTimer = 60;
            }
        });
    }
}

function triggerGameOver(success) {
    if (isGameOver) return; // 防止每帧重复进入触发 Game Over
    const currentLevelId = (typeof getCurrentLevelId === 'function') ? getCurrentLevelId() : '';
    const isHell = (currentLevelId === 'level0_test');
    const isEn = (window.__gameLang === 'en');

    // 2026-11-01 地狱隐藏关：普通关死亡 → 保存进度并先弹战绩窗，确认后再跳转地狱 (Level 0)
    if (!success && !isHell) {
        if (document.getElementById('pre-hell-popup')) return;
        isGameOver = true;
        isPaused = true;
        const fromLevelIndex = (window.levelManager && window.levelManager.currentIndex) || 1;
        const fromWave = (typeof wave !== 'undefined') ? wave : 1;
        const fromKillCount = (typeof killCount !== 'undefined') ? killCount : 0;

        window.__hellState = {
            fromLevelIndex,
            fromWave,
            fromKillCount,
            wavesSurvived: 0,
            altarKills: 0,
            altarCerberusKills: 0,
            active: false
        };
        if (typeof soundManager !== 'undefined' && soundManager.updateGameState) {
            soundManager.updateGameState(true, true);
        }
        showPreHellFallPopup({ fromLevelIndex, fromWave, fromKillCount });
        return;
    }

    // 2026-11-01 地狱隐藏关：地狱中死亡 → 战绩弹窗，确认后回主菜单
    if (!success && isHell) {
        if (document.getElementById('hell-death-popup')) return;
        isGameOver = true;
        isPaused = true;
        if (typeof soundManager !== 'undefined' && soundManager.updateGameState) {
            soundManager.updateGameState(true, true);
        }
        showHellDeathPopup();
        return;
    }

    isGameOver = true;
    isPaused = true;
    const screen = document.getElementById('game-over-screen');
    const title = document.getElementById('over-title');
    const desc = document.getElementById('over-desc');
    if (screen) screen.style.display = 'flex';
    if(success) {
        if (title) { 
            title.innerText = isEn ? "LEVEL CLEARED" : "关卡完成"; 
            title.style.color = "#00FF66"; 
        }
        if (desc) desc.innerText = isEn ? `Area fully secured. Total Kills: ${killCount}` : `区域已完全肃清。总击杀数: ${killCount}`;
    } else {
        if (title) { 
            title.innerText = isEn ? "MISSION FAILED" : "任务失败"; 
            title.style.color = "#FF3344"; 
        }
        if (desc) desc.innerText = isEn ? `Operative eliminated on Wave ${wave}. Total Kills: ${killCount}` : `特工在第 ${wave} 波行动中阵亡。总击杀数: ${killCount}`;
    }
}

// =====================================================================
// 地狱隐藏关系统 (2026-11-01)
// =====================================================================

// 祭坛区域判定：中心 (1920, 500)，半径 150
function isInAltarArea(x, y) {
    return Math.hypot(x - 1920, y - 500) < 150;
}

// 显示普通关阵亡战报弹窗：采用游戏原本 UI 默认非等宽字体，显示阵亡、波次、击杀数，??? 倒计时自动跳转 Level 0（不可主动点击）
function showPreHellFallPopup(stats) {
    const isEn = (window.__gameLang === 'en');
    // 如果已经存在弹窗，不重复创建
    if (document.getElementById('pre-hell-popup')) return;

    const fromWave = (stats && stats.fromWave) || (typeof wave !== 'undefined' ? wave : 1);
    const fromKills = (stats && typeof stats.fromKillCount === 'number') ? stats.fromKillCount : ((typeof killCount !== 'undefined') ? killCount : 0);

    const overlay = document.createElement('div');
    overlay.id = 'pre-hell-popup';
    overlay.className = 'pre-hell-modal-overlay';

    let countdown = 5;

    overlay.innerHTML = `
        <div class="pre-hell-modal-card">
            <h1 style="font-size: 24px; margin-bottom: 14px; color: #FF3344; letter-spacing: 3px; font-weight: bold; text-shadow: 0 0 10px rgba(255,51,68,0.7);">
                ${isEn ? 'MISSION FAILED' : '阵 亡'}
            </h1>
            <div style="font-size: 15px; color: #d1d5db; line-height: 2; margin-bottom: 22px; text-align: center;">
                ${isEn ? 'Wave' : '波次'}：<span style="color: #00FF66; font-weight: bold; text-shadow: 0 0 6px rgba(0,255,102,0.6);">${fromWave}</span><br>
                ${isEn ? 'Total Kills' : '击杀数'}：<span style="color: #00FF66; font-weight: bold; text-shadow: 0 0 6px rgba(0,255,102,0.6);">${fromKills}</span>
            </div>
            <div style="display: flex; gap: 16px; justify-content: center; align-items: center;">
                <div id="prehell-countdown-btn" style="
                    background: rgba(255, 51, 68, 0.12); border: 1px dashed rgba(255, 51, 68, 0.65); color: #fca5a5;
                    padding: 8px 20px; font-weight: bold; font-size: 13px; letter-spacing: 2px;
                    border-radius: 4px; box-shadow: 0 0 10px rgba(255, 51, 68, 0.2);
                    pointer-events: none; cursor: not-allowed; user-select: none;
                ">
                    ${isEn ? `???: ${countdown}s` : `???: ${countdown}秒`}
                </div>
                <button id="prehell-abort-btn" style="
                    background: rgba(0, 255, 102, 0.15); border: 1px solid #00FF66; color: #00FF66;
                    padding: 8px 22px; font-weight: bold; cursor: pointer;
                    font-size: 13px; letter-spacing: 2px; border-radius: 4px;
                    box-shadow: 0 0 12px rgba(0, 255, 102, 0.25); transition: all 0.2s;
                ">${isEn ? '[ MAIN MENU ]' : '[ 返回主菜单 ]'}</button>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);

    const countdownBtn = document.getElementById('prehell-countdown-btn');
    const abortBtn = document.getElementById('prehell-abort-btn');

    const timer = setInterval(() => {
        countdown--;
        if (countdown > 0) {
            if (countdownBtn) {
                countdownBtn.innerText = isEn ? `???: ${countdown}s` : `???: ${countdown}秒`;
            }
        } else {
            clearInterval(timer);
            overlay.remove();
            isGameOver = false;
            // 倒计时结束，自动跳转 Level 0
            if (typeof window.__launchGameLevel === 'function') {
                window.__launchGameLevel(0);
            }
            showHellChoicePopup();
        }
    }, 1000);

    overlay.__preHellTimer = timer;

    if (abortBtn) {
        abortBtn.onmouseenter = () => { abortBtn.style.background = '#00FF66'; abortBtn.style.color = '#000'; };
        abortBtn.onmouseleave = () => { abortBtn.style.background = 'rgba(0, 255, 102, 0.15)'; abortBtn.style.color = '#00FF66'; };
        abortBtn.onclick = () => {
            clearInterval(timer);
            overlay.remove();
            window.__hellState = null;
            if (typeof window.__returnToMenu === 'function') {
                window.__returnToMenu();
            }
        };
    }
}

// 显示地狱选择弹窗（保留原版文案、字体与颜色，套用通用 UI 黑底绿色外框并缩小紧凑排版）
function showHellChoicePopup() {
    const isEn = (window.__gameLang === 'en');
    const old = document.getElementById('hell-choice-popup');
    if (old) old.remove();

    const TACTICAL_FONT = `ui-monospace, "SF Mono", Monaco, Menlo, Consolas, "Cascadia Code", "Roboto Mono", "PingFang SC", "Microsoft YaHei", "Source Han Sans CN", monospace`;

    const overlay = document.createElement('div');
    overlay.id = 'hell-choice-popup';
    overlay.style.cssText = `
        position: fixed; top: 0; left: 0; width: 100%; height: 100%;
        background: rgba(0, 0, 0, 0.85); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
        z-index: 10000; display: flex; justify-content: center; align-items: center;
        font-family: ${TACTICAL_FONT};
    `;

    overlay.innerHTML = `
        <div style="
            background: #030d07; border: 1.5px solid #00FF66; border-radius: 8px;
            box-shadow: 0 0 25px rgba(0, 255, 102, 0.22);
            padding: 24px 30px; max-width: 580px; width: 92%;
            box-sizing: border-box; text-align: center; font-family: ${TACTICAL_FONT};
            text-shadow: 0 0 10px #FF3344;
        ">
            <h1 style="font-size: 24px; margin-bottom: 8px; color: #FF3344; letter-spacing: 4px; font-weight: bold;">
                ${isEn ? 'YOU HAVE DIED' : '你 已 阵 亡'}
            </h1>
            <p style="font-size: 13px; color: #fca5a5; margin-bottom: 12px; letter-spacing: 2px;">
                ${isEn ? '// SOUL DRAGGED INTO THE ABYSS' : '// 灵魂坠入地狱深渊'}
            </p>
            <p style="font-size: 13px; color: #e5e7eb; line-height: 1.8; margin-bottom: 22px; text-align: center; text-shadow: 0 0 6px #FF3344;">
                ${isEn
                    ? 'Survive <span style="color:#FF3344">3 WAVES</span>, then in the <span style="color:#FF3344">ALTAR AREA</span> use <span style="color:#FF3344">SOUL SIPHON</span> to slay <span style="color:#FF3344">5 ENEMIES</span> (incl. <span style="color:#FF3344">1 Cerberus</span>)<br>to return with wave progress intact.<br>Leave now, or die in Hell — back to main menu.'
                    : '在地狱坚持 <span style="color:#FF3344">3 波</span>，并在<span style="color:#FF3344">祭坛区域</span>使用<span style="color:#FF3344">灵魂汲取</span>击杀 <span style="color:#FF3344">5 名敌人</span><br>（至少包括 <span style="color:#FF3344">1 只地狱三头犬</span>），即可返回原关卡并保留波次。<br>若选择离开，或在地狱中死亡，将直接返回主菜单。'}
            </p>
            <div style="display: flex; gap: 20px; justify-content: center;">
                <button id="hell-stay-btn" style="
                    background: rgba(255, 51, 68, 0.15); border: 1px solid #FF3344; color: #FF3344;
                    padding: 8px 24px; font-weight: bold; cursor: pointer;
                    font-family: ${TACTICAL_FONT}; font-size: 13px; letter-spacing: 2px;
                    box-shadow: 0 0 12px rgba(255,51,68,0.3); transition: all 0.2s;
                ">${isEn ? '[ STAY IN HELL ]' : '[ 留在地狱 ]'}</button>
                <button id="hell-leave-btn" style="
                    background: rgba(0, 255, 102, 0.15); border: 1px solid #00FF66; color: #00FF66;
                    padding: 8px 24px; font-weight: bold; cursor: pointer;
                    font-family: ${TACTICAL_FONT}; font-size: 13px; letter-spacing: 2px;
                    box-shadow: 0 0 12px rgba(0,255,102,0.3); transition: all 0.2s;
                ">${isEn ? '[ LEAVE ]' : '[ 离 开 ]'}</button>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);

    const stayBtn = document.getElementById('hell-stay-btn');
    const leaveBtn = document.getElementById('hell-leave-btn');

    stayBtn.onmouseenter = () => { stayBtn.style.background = '#FF3344'; stayBtn.style.color = '#000'; };
    stayBtn.onmouseleave = () => { stayBtn.style.background = 'rgba(255, 51, 68, 0.15)'; stayBtn.style.color = '#FF3344'; };
    leaveBtn.onmouseenter = () => { leaveBtn.style.background = '#00FF66'; leaveBtn.style.color = '#000'; };
    leaveBtn.onmouseleave = () => { leaveBtn.style.background = 'rgba(0, 255, 102, 0.15)'; leaveBtn.style.color = '#00FF66'; };

    stayBtn.onclick = () => {
        overlay.remove();
        if (window.__hellState) window.__hellState.active = true;
    };
    leaveBtn.onclick = () => {
        overlay.remove();
        window.__hellState = null;
        if (typeof window.__returnToMenu === 'function') {
            window.__returnToMenu();
        }
    };
}

// 2026-11-02：地狱血祭完成弹窗（保留原版文案、字体与颜色，套用通用 UI 黑底绿色外框并缩小紧凑排版）
function showHellCompletePopup() {
    const isEn = (window.__gameLang === 'en');
    const old = document.getElementById('hell-complete-popup');
    if (old) old.remove();

    const TACTICAL_FONT = `ui-monospace, "SF Mono", Monaco, Menlo, Consolas, "Cascadia Code", "Roboto Mono", "PingFang SC", "Microsoft YaHei", "Source Han Sans CN", monospace`;

    const hs = window.__hellState || {};
    const waves = hs.wavesSurvived || 0;
    const kills = (typeof killCount !== 'undefined') ? killCount : 0;

    const overlay = document.createElement('div');
    overlay.id = 'hell-complete-popup';
    overlay.style.cssText = `
        position: fixed; top: 0; left: 0; width: 100%; height: 100%;
        background: rgba(0, 0, 0, 0.85); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
        z-index: 10000; display: flex; justify-content: center; align-items: center;
        font-family: ${TACTICAL_FONT};
    `;

    overlay.innerHTML = `
        <div style="
            background: #030d07; border: 1.5px solid #00FF66; border-radius: 8px;
            box-shadow: 0 0 25px rgba(0, 255, 102, 0.22);
            padding: 24px 30px; max-width: 580px; width: 92%;
            box-sizing: border-box; text-align: center; font-family: ${TACTICAL_FONT};
            text-shadow: 0 0 10px #22d3ee;
        ">
            <h1 style="font-size: 24px; margin-bottom: 8px; color: #22d3ee; letter-spacing: 4px; font-weight: bold;">
                ${isEn ? 'DEMON BLOOD RITE COMPLETE' : '恶 魔 血 祭 已 完 成'}
            </h1>
            <p style="font-size: 13px; color: #a5f3fc; margin-bottom: 12px; letter-spacing: 2px;">
                ${isEn ? '// THE ALTAR HAS DRUNK ITS FILL' : '// 祭坛已饮饱鲜血'}
            </p>
            <p style="font-size: 13px; color: #e5e7eb; line-height: 1.8; margin-bottom: 22px; text-align: center; text-shadow: 0 0 6px #22d3ee;">
                ${isEn
                    ? `Survived <span style="color:#22d3ee">${waves} WAVES</span> · Altar sacrifices complete.<br>Total Kills: <span style="color:#22d3ee">${kills}</span><br>Choose your path:`
                    : `在地狱坚持 <span style="color:#22d3ee">${waves} 波</span> · 祭坛献祭完成。<br>总击杀数：<span style="color:#22d3ee">${kills}</span><br>选择你的去路：`}
            </p>
            <div style="display: flex; gap: 16px; justify-content: center; flex-wrap: wrap;">
                <button id="hellc-stay-btn" style="
                    background: rgba(34, 211, 238, 0.15); border: 1px solid #22d3ee; color: #22d3ee;
                    padding: 8px 20px; font-weight: bold; cursor: pointer;
                    font-family: ${TACTICAL_FONT}; font-size: 13px; letter-spacing: 2px;
                    box-shadow: 0 0 12px rgba(34,211,238,0.3); transition: all 0.2s;
                ">${isEn ? '[ STAY IN HELL ]' : '[ 留在地狱 ]'}</button>
                <button id="hellc-return-btn" style="
                    background: rgba(34, 211, 238, 0.15); border: 1px solid #22d3ee; color: #22d3ee;
                    padding: 8px 20px; font-weight: bold; cursor: pointer;
                    font-family: ${TACTICAL_FONT}; font-size: 13px; letter-spacing: 2px;
                    box-shadow: 0 0 12px rgba(34,211,238,0.3); transition: all 0.2s;
                ">${isEn ? '[ RETURN TO ORIGIN ]' : '[ 返回原关卡 ]'}</button>
                <button id="hellc-menu-btn" style="
                    background: rgba(0, 255, 102, 0.15); border: 1px solid #00FF66; color: #00FF66;
                    padding: 8px 20px; font-weight: bold; cursor: pointer;
                    font-family: ${TACTICAL_FONT}; font-size: 13px; letter-spacing: 2px;
                    box-shadow: 0 0 12px rgba(0,255,102,0.3); transition: all 0.2s;
                ">${isEn ? '[ MAIN MENU ]' : '[ 主菜单 ]'}</button>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);

    const stayBtn = document.getElementById('hellc-stay-btn');
    const returnBtn = document.getElementById('hellc-return-btn');
    const menuBtn = document.getElementById('hellc-menu-btn');

    stayBtn.onmouseenter = () => { stayBtn.style.background = '#22d3ee'; stayBtn.style.color = '#000'; };
    stayBtn.onmouseleave = () => { stayBtn.style.background = 'rgba(34, 211, 238, 0.15)'; stayBtn.style.color = '#22d3ee'; };
    returnBtn.onmouseenter = () => { returnBtn.style.background = '#22d3ee'; returnBtn.style.color = '#000'; };
    returnBtn.onmouseleave = () => { returnBtn.style.background = 'rgba(34, 211, 238, 0.15)'; returnBtn.style.color = '#22d3ee'; };
    menuBtn.onmouseenter = () => { menuBtn.style.background = '#00FF66'; menuBtn.style.color = '#000'; };
    menuBtn.onmouseleave = () => { menuBtn.style.background = 'rgba(0, 255, 102, 0.15)'; menuBtn.style.color = '#00FF66'; };

    stayBtn.onclick = () => {
        overlay.remove();
        if (window.__hellState) window.__hellState.questDone = true;
    };
    returnBtn.onclick = () => {
        overlay.remove();
        returnFromHell();
    };
    menuBtn.onclick = () => {
        overlay.remove();
        window.__hellState = null;
        if (typeof window.__returnToMenu === 'function') {
            window.__returnToMenu();
        }
    };
}

// 2026-11-02：地狱中死亡 → 战绩弹窗（保留原版文案、字体与颜色，套用通用 UI 黑底绿色外框并缩小紧凑排版）
function showHellDeathPopup() {
    const isEn = (window.__gameLang === 'en');
    const old = document.getElementById('hell-death-popup');
    if (old) old.remove();

    const TACTICAL_FONT = `ui-monospace, "SF Mono", Monaco, Menlo, Consolas, "Cascadia Code", "Roboto Mono", "PingFang SC", "Microsoft YaHei", "Source Han Sans CN", monospace`;

    const hs = window.__hellState || {};
    const waves = hs.wavesSurvived || 0;
    const altarK = hs.altarKills || 0;
    const cerbK = hs.altarCerberusKills || 0;
    const kills = (typeof killCount !== 'undefined') ? killCount : 0;

    const overlay = document.createElement('div');
    overlay.id = 'hell-death-popup';
    overlay.style.cssText = `
        position: fixed; top: 0; left: 0; width: 100%; height: 100%;
        background: rgba(0, 0, 0, 0.85); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
        z-index: 10000; display: flex; justify-content: center; align-items: center;
        font-family: ${TACTICAL_FONT};
    `;

    overlay.innerHTML = `
        <div style="
            background: #030d07; border: 1.5px solid #00FF66; border-radius: 8px;
            box-shadow: 0 0 25px rgba(0, 255, 102, 0.22);
            padding: 24px 30px; max-width: 500px; width: 92%;
            box-sizing: border-box; text-align: center; font-family: ${TACTICAL_FONT};
            text-shadow: 0 0 10px #FF3344;
        ">
            <h1 style="font-size: 24px; margin-bottom: 8px; color: #FF3344; letter-spacing: 4px; font-weight: bold;">
                ${isEn ? 'YOU DIED IN HELL' : '葬 身 地 狱'}
            </h1>
            <p style="font-size: 13px; color: #fca5a5; margin-bottom: 12px; letter-spacing: 2px;">
                ${isEn ? '// THE ABYSS CLAIMS ANOTHER SOUL' : '// 深渊又吞噬了一个灵魂'}
            </p>
            <p style="font-size: 13px; color: #e5e7eb; line-height: 1.8; margin-bottom: 22px; text-align: center; text-shadow: 0 0 6px #FF3344;">
                ${isEn
                    ? `Waves survived: <span style="color:#FF3344">${waves}</span><br>Altar sacrifices: <span style="color:#FF3344">${altarK}/5</span> (Cerberus: <span style="color:#FF3344">${cerbK}/1</span>)<br>Total Kills: <span style="color:#FF3344">${kills}</span>`
                    : `坚持波次：<span style="color:#FF3344">${waves}</span><br>祭坛献祭：<span style="color:#FF3344">${altarK}/5</span>（地狱三头犬：<span style="color:#FF3344">${cerbK}/1</span>）<br>总击杀数：<span style="color:#FF3344">${kills}</span>`}
            </p>
            <div style="display: flex; gap: 20px; justify-content: center;">
                <button id="helld-menu-btn" style="
                    background: rgba(255, 51, 68, 0.15); border: 1px solid #FF3344; color: #FF3344;
                    padding: 8px 24px; font-weight: bold; cursor: pointer;
                    font-family: ${TACTICAL_FONT}; font-size: 13px; letter-spacing: 2px;
                    box-shadow: 0 0 12px rgba(255,51,68,0.3); transition: all 0.2s;
                ">${isEn ? '[ RETURN TO MENU ]' : '[ 返回主菜单 ]'}</button>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);

    const menuBtn = document.getElementById('helld-menu-btn');
    menuBtn.onmouseenter = () => { menuBtn.style.background = '#FF3344'; menuBtn.style.color = '#000'; };
    menuBtn.onmouseleave = () => { menuBtn.style.background = 'rgba(255, 51, 68, 0.15)'; menuBtn.style.color = '#FF3344'; };
    menuBtn.onclick = () => {
        overlay.remove();
        window.__hellState = null;
        isGameOver = true;
        if (typeof window.__returnToMenu === 'function') {
            window.__returnToMenu();
        }
    };
}

// 检查地狱任务是否完成
function checkHellQuestComplete() {
    const hs = window.__hellState;
    if (!hs || !hs.active || hs.questDone) return false;
    return hs.wavesSurvived >= 3 && hs.altarKills >= 5 && hs.altarCerberusKills >= 1;
}

// 2026-11-02：任务完成 → 祭坛法阵动画 + 完成弹窗（三选一），不再自动返回
function onHellQuestComplete() {
    const isEn = (window.__gameLang === 'en');
    if (typeof addLog !== 'undefined') {
        addLog(isEn ? '🔥 Demon Blood Rite complete! The altar erupts!' : '🔥 恶魔血祭完成！祭坛喷发！', '#22d3ee');
    }
    triggerHellAltarSeal();
    if (window.__hellState) window.__hellState.questDone = true;
    // 法阵动画播完（240 帧 ≈ 4 秒）再弹选择窗：updateHellAltarSeals 在法阵移除时弹
    if (window.__hellState) window.__hellState.hellPopupPending = true;
}

// 从地狱返回原关卡（保留波次）
function returnFromHell() {
    const hs = window.__hellState;
    if (!hs) return;

    const fromIndex = hs.fromLevelIndex;
    const fromWave = hs.fromWave;

    window.__hellState = null;

    // 启动原关卡
    if (typeof window.__launchGameLevel === 'function') {
        window.__launchGameLevel(fromIndex);
    }

    // 恢复波次（launchGameLevel 会 resetGame 把 wave 设为 1，需要覆盖）
    setTimeout(() => {
        if (typeof wave !== 'undefined' && fromWave > 1) {
            wave = fromWave;
            // 重新生成对应波次的敌人
            if (typeof spawnWave === 'function') {
                // 清空当前敌人
                if (typeof enemies !== 'undefined') enemies.length = 0;
                spawnWave();
            }
        }
        // 提示玩家
        if (typeof addLog !== 'undefined') {
            const isEn = (window.__gameLang === 'en');
            addLog(isEn ? 'Returned from Hell. Wave progress restored.' : '已从地狱返回，波次进度已保留。', '#00FF66');
        }
    }, 100);
}

function snapCameraToPlayer() {
    const levelId = (typeof levelManager !== 'undefined' && levelManager.getCurrentLevel) ? levelManager.getCurrentLevel().id : '';
    const currentW = (typeof width !== 'undefined' && width > 0) ? width : (window.innerWidth || 1280);
    const currentH = (typeof height !== 'undefined' && height > 0) ? height : (window.innerHeight || 720);
    const px = (typeof player !== 'undefined' && typeof player.x === 'number') ? player.x : 80;
    const py = (typeof player !== 'undefined' && typeof player.y === 'number') ? player.y : 500;

    let mapWidth = 1280;
    let mapHeight = 720;
    if (levelId === 'level0_test') { mapWidth = window.level0MapWidth || 3200; mapHeight = window.level0MapHeight || 1000; }
    else if (levelId === 'level6_train') { mapWidth = window.level6MapWidth || 7200; mapHeight = window.level6MapHeight || 240; }
    else if (levelId === 'level4_yacht') { mapWidth = window.level4MapWidth || 2400; mapHeight = 720; }
    else if (levelId === 'level7_lab') { mapWidth = window.level7MapWidth || 3200; mapHeight = window.level7MapHeight || 2400; }
    else if (levelId === 'level7_test') { mapWidth = window.level7TestMapWidth || 3200; mapHeight = window.level7TestMapHeight || 2400; }

    if (mapWidth > currentW) {
        const targetCamX = px - currentW / 2;
        window.cameraX = Math.max(0, Math.min(mapWidth - currentW, targetCamX));
    } else {
        window.cameraX = -(currentW - mapWidth) / 2;
    }

    if (mapHeight > currentH) {
        const targetCamY = py - currentH / 2;
        window.cameraY = Math.max(0, Math.min(mapHeight - currentH, targetCamY));
    } else {
        window.cameraY = -(currentH - mapHeight) / 2;
    }
}
window.snapCameraToPlayer = snapCameraToPlayer;

function resetGame() {
    window.__isResettingGame = true;
    try {
        wave = 1; killCount = 0; isGameOver = false; isPaused = false; gateAlarmCooldown = 0;
        waveTransitionTimer = 0;
        window.__levelObjectiveAchieved = false;
        window.__endlessMode = false;
        const curLvlReset = (typeof levelManager !== 'undefined' && levelManager.getCurrentLevel) ? levelManager.getCurrentLevel().id : '';
        if (curLvlReset === 'level0_test') {
            unlockedWeapons = [WEAPONS.TRIPLE_SHOTGUN.id, WEAPONS.RUNE_SCYTHE.id, WEAPONS.LAVA_CIRCLE.id, WEAPONS.SOUL_SIPHON.id];
            currentWeapon = WEAPONS.TRIPLE_SHOTGUN;
        } else if (curLvlReset === 'level7_lab' || curLvlReset === 'level7_test') {
            unlockedWeapons = [WEAPONS.RIFLE.id, WEAPONS.PISTOL.id, WEAPONS.SMG.id, WEAPONS.SNIPER.id, WEAPONS.GRENADE.id];
            currentWeapon = WEAPONS.RIFLE;
        } else {
            unlockedWeapons = [WEAPONS.RIFLE.id];
            currentWeapon = WEAPONS.RIFLE;
        }
        window.currentWeapon = currentWeapon;
        if (typeof window.onWeaponChange === 'function' && currentWeapon) {
            window.onWeaponChange(currentWeapon.id);
        }
        const banner = document.getElementById('alarm-banner');
        if (banner) banner.style.display = 'none';
        player.hp = 100; player.shield = 100; player.shieldActive = true; player.lastHitTimer = 0; player.gasMaskDurability = 100;
        player.modelVariant = 'default';
        player.pendingBlindDamage = 0; player.pendingBlindShieldDamage = 0; window.__wasInEnemyBlindZone = false; // V8：重开时清掉盲区累积伤害
        
        blindActive = false; blindEnergy = MAX_BLIND_ENERGY; blindZone = null;
        playerBullets.length = 0; grenades.length = 0; enemyBullets.length = 0; particles.length = 0; dropItems.length = 0; traps.length = 0;
        runeScythes.length = 0; lavaCircles.length = 0; bloodSacrificeSeals.length = 0; hellAltarSeals.length = 0; podPuddles.length = 0;
        podParticles.length = 0; podLiquidJets.length = 0; podImpactFlashes.length = 0; podRimShedders.length = 0; pendingPodBreakoutImpacts.length = 0;
        if (typeof window.resetWestPentaPods === 'function') {
            window.resetWestPentaPods();
        }
        autopsyParticles.length = 0;
        if (typeof window.resetWestAutopsyTables === 'function') {
            window.resetWestAutopsyTables();
        }
        const screen = document.getElementById('game-over-screen');
        if (screen) screen.style.display = 'none';

        initMapLayout();
        spawnWave();
        snapCameraToPlayer();
        if (typeof window.onGamePauseChange === 'function') {
            window.onGamePauseChange(isPaused);
        }
    } finally {
        window.__isResettingGame = false;
    }
}

// 2026-11-29 第三轮优化：DOM HUD 元素引用与上次写入值缓存（元素被重建时 isConnected
// 失效即重查，并清掉该元素的上次值，强制重写一次，避免新节点停留在默认值）
const __hudEls = {};
const __hudLast = {};
function __hudEl(id) {
    let el = __hudEls[id];
    if (!el || !el.isConnected) {
        el = document.getElementById(id);
        __hudEls[id] = el;
        delete __hudLast[id + '|w'];
        delete __hudLast[id + '|t'];
        delete __hudLast[id + '|c'];
    }
    return el;
}
function __hudSetWidth(id, pct) {
    const v = pct + '%';
    if (__hudLast[id + '|w'] === v) return;
    const el = __hudEl(id);
    if (el) { el.style.width = v; __hudLast[id + '|w'] = v; }
}
function __hudSetText(id, text, color) {
    const el = __hudEl(id);
    if (!el) return;
    if (__hudLast[id + '|t'] !== text) { el.innerText = text; __hudLast[id + '|t'] = text; }
    if (color !== undefined && __hudLast[id + '|c'] !== color) { el.style.color = color; __hudLast[id + '|c'] = color; }
}

function update() {
    if (isGameOver) return; // 游戏结束/死亡战报弹窗激活期间停止更新逻辑
    // 实验：L7/L8 换弹计时
    if (typeof __l78TickReload === 'function') __l78TickReload();
    if (window.__viewState && window.__viewState !== 'playing') {
        isPaused = true;
        if (typeof soundManager !== 'undefined') {
            soundManager.updateGameState(isGameOver, true);
        }
        return;
    }
    if (typeof soundManager !== 'undefined') {
        soundManager.updateGameState(isGameOver, isPaused);
    }
    const ff = (typeof window.__frameFactor === 'number' && !isNaN(window.__frameFactor)) ? window.__frameFactor : 1.0;
    if (shootCooldownTimer > 0) {
        shootCooldownTimer -= ff;
    } else if (isMouseDown) {
        shoot();
    }
    if (gateAlarmCooldown > 0) gateAlarmCooldown -= ff;
    if (typeof laserAlarmCooldown !== 'undefined' && laserAlarmCooldown > 0) laserAlarmCooldown -= ff;

    const currentLevelId = (typeof levelManager !== 'undefined' && levelManager.getCurrentLevel) ? levelManager.getCurrentLevel().id : '';

    // Update automatic sliding glass doors in any level containing them
    if (typeof props !== 'undefined' && Array.isArray(props)) {
        props.forEach(p => {
            if (p.type === 'auto_glass_door' || p.type === 'heavy_auto_door' || p.type === 'glass_sliding_door' || (p.label && (p.label.includes('AUTO GLASS DOOR') || p.label.includes('HEAVY AUTO DOOR') || p.label.includes('HEAVY DOOR') || p.label.includes('AUTO GATE')))) {
                // 2026-11-09 重组 V2：L7 的门常闭（alwaysClosed），不感应开合，始终按关闭处理
                if (p.alwaysClosed) { p.openProgress = 0; p.noCollision = false; return; }
                if (p.openProgress === undefined) p.openProgress = 0;
                
                let nearEntity = false;
                
                // Detect proximity to door (supports line segment and center coordinates for angled/slanted doors)
                let distPlayer = 9999;
                if (p.topX !== undefined && p.botX !== undefined && p.topY !== undefined && p.botY !== undefined) {
                    const segDx = p.botX - p.topX, segDy = p.botY - p.topY;
                    const segLenSq = segDx * segDx + segDy * segDy;
                    let t = Math.max(0, Math.min(1, ((player.x - p.topX) * segDx + (player.y - p.topY) * segDy) / (segLenSq || 1)));
                    distPlayer = Math.hypot(player.x - (p.topX + t * segDx), player.y - (p.topY + t * segDy));
                } else if (p.cx !== undefined && p.cy !== undefined) {
                    distPlayer = Math.hypot(player.x - p.cx, player.y - p.cy);
                } else {
                    const pdx = Math.max(p.x - player.x, 0, player.x - (p.x + p.w));
                    const pdy = Math.max(p.y - player.y, 0, player.y - (p.y + p.h));
                    distPlayer = Math.hypot(pdx, pdy);
                }

                const triggerDist = (p.topX !== undefined) ? 80 : (p.cx !== undefined ? 115 : 65);
                const hasCustomUpdater = (typeof p.updateDoorByTime === 'function');
                const playerOccupyDist = ((player && player.radius) ? player.radius : 16) + 14;
                let doorwayOccupied = hasCustomUpdater && (distPlayer < playerOccupyDist);
                if (distPlayer < triggerDist) {
                    nearEntity = true;
                }
                if ((!nearEntity || hasCustomUpdater) && typeof enemies !== 'undefined' && Array.isArray(enemies)) {
                    // Detect alive enemies proximity (and doorway occupancy for timed marine doors)
                    // 2026-11-29：敌人扫描降到每 3 帧一次，结果缓存到门上（开合平滑 ±0.08/0.05，至多晚 2 帧）
                    if (hasCustomUpdater || currentFrameCount % 3 === 0 || p._enemyNear === undefined) {
                        p._enemyNear = false;
                        p._enemyOccupied = false;
                        for (let e of enemies) {
                            if (e.hp > 0) {
                                let distE = 9999;
                                if (p.topX !== undefined && p.botX !== undefined && p.topY !== undefined && p.botY !== undefined) {
                                    const segDx = p.botX - p.topX, segDy = p.botY - p.topY;
                                    const segLenSq = segDx * segDx + segDy * segDy;
                                    let t = Math.max(0, Math.min(1, ((e.x - p.topX) * segDx + (e.y - p.topY) * segDy) / (segLenSq || 1)));
                                    distE = Math.hypot(e.x - (p.topX + t * segDx), e.y - (p.topY + t * segDy));
                                } else if (p.cx !== undefined && p.cy !== undefined) {
                                    distE = Math.hypot(e.x - p.cx, e.y - p.cy);
                                } else {
                                    const edx = Math.max(p.x - e.x, 0, e.x - (p.x + p.w));
                                    const edy = Math.max(p.y - e.y, 0, e.y - (p.y + p.h));
                                    distE = Math.hypot(edx, edy);
                                }
                                if (distE < triggerDist) {
                                    p._enemyNear = true;
                                }
                                if (hasCustomUpdater && distE < ((e.radius || 16) + 14)) {
                                    p._enemyOccupied = true;
                                }
                                if (!hasCustomUpdater && p._enemyNear) {
                                    break;
                                }
                                if (p._enemyNear && p._enemyOccupied) {
                                    break;
                                }
                            }
                        }
                    }
                    if (p._enemyNear) nearEntity = true;
                    if (p._enemyOccupied) doorwayOccupied = true;
                }

                if (hasCustomUpdater) {
                    const nowMs = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
                    p.updateDoorByTime(nearEntity, nowMs, doorwayOccupied);
                } else {
                    if (nearEntity) {
                        p.openProgress = Math.min(1.0, p.openProgress + 0.08); // Smooth opening
                    } else {
                        p.openProgress = Math.max(0.0, p.openProgress - 0.05); // Smooth closing
                    }

                    // Disables collision when open enough so entities pass through smoothly
                    p.noCollision = (p.openProgress > 0.4);
                }
            }
        });

        // Level 7/8 专属：更衣消毒缓冲区喷雾时序、防毒面具更衣区自动穿脱与机械转轮气密防爆门联动系统（按通道参数化状态机）
        // (严格仅在 level7_lab / level7_test 执行，隔离其他关卡；通道状态机与气密门仅认玩家)
        if (currentLevelId === 'level7_lab' || currentLevelId === 'level7_test') {
            const corridors = props.filter(p => p && p.type === 'buffer_corridor_system');
            const pointInPoly2D = l8PointInPoly2D;
            let inAnyCorridorFloor = false;
            corridors.forEach((corridor) => {
                // 2026-11-29：门引用找到后缓存到通道上（道具静态，每帧 5×2 次 find → 首次一次；找不到的不缓存，下帧重试）
                if (!corridor._door1) corridor._door1 = corridor.door1Id ? props.find(p => p.id === corridor.door1Id) : props.find(p => p.id === 'airtight_door_1');
                if (!corridor._door2) corridor._door2 = corridor.door2Id ? props.find(p => p.id === corridor.door2Id) : props.find(p => p.id === 'airtight_door_2');
                const door1 = corridor._door1;
                const door2 = corridor._door2;
                if (!door1 || !door2) return;

                const len = corridor.length || 392;
                const wid = corridor.width || 91.5;
                const halfL = len * 0.5;
                const halfW = wid * 0.5;
                const cosA = Math.cos(corridor.angle || 0);
                const sinA = Math.sin(corridor.angle || 0);

                // 按通道自身锚点与角度计算局部投影坐标 (s: 0~length, w: -halfW~+halfW)
                const projectOntoCorridor = (px, py) => {
                    const rx = px - corridor.cx;
                    const ry = py - corridor.cy;
                    return {
                        s: (rx * cosA + ry * sinA) + halfL,
                        w: rx * (-sinA) + ry * cosA
                    };
                };

                const isPointInCorridorFloor = (ps, pw) => {
                    const lx = ps - halfL;
                    const ly = pw;
                    return (Array.isArray(corridor.floorClipLocal) && corridor.floorClipLocal.length >= 3)
                        ? pointInPoly2D(lx, ly, corridor.floorClipLocal)
                        : (ps >= 0 && ps <= len && Math.abs(pw) <= halfW);
                };

                const sDoor1 = projectOntoCorridor(door1.cx, door1.cy).s;
                const sDoor2 = projectOntoCorridor(door2.cx, door2.cy).s;
                const playerProj = projectOntoCorridor(player.x, player.y);
                const playerInFloor = isPointInCorridorFloor(playerProj.s, playerProj.w);
                if (playerInFloor) inAnyCorridorFloor = true;
                const playerInTube = isPointInL8CorridorTube(corridor, player.x, player.y);

                const duration = corridor.sprayDuration || 180;
                const triggerDist = corridor.sprayTriggerDist || 52;
                if (corridor.sprayDuration === undefined) corridor.sprayDuration = duration;
                if (corridor.sprayTriggerDist === undefined) corridor.sprayTriggerDist = triggerDist;
                if (corridor.stage === undefined) corridor.stage = 'idle';
                if (corridor.direction === undefined) corridor.direction = null;
                if (corridor.airProgress === undefined) corridor.airProgress = 0;
                if (corridor.liquidProgress === undefined) corridor.liquidProgress = 0;
                if (corridor.airStatus === undefined) corridor.airStatus = 'waiting';
                if (corridor.liquidStatus === undefined) corridor.liquidStatus = 'waiting';
                if (corridor.lastApproachSide === undefined) corridor.lastApproachSide = null;
                if (corridor.playerWasInDressing === undefined) corridor.playerWasInDressing = false;
                if (door1.openProgress === undefined) door1.openProgress = 0;
                if (door2.openProgress === undefined) door2.openProgress = 0;

                const resetCorridorPass = (approachSide) => {
                    corridor.stage = 'idle';
                    corridor.direction = null;
                    corridor.airProgress = 0;
                    corridor.liquidProgress = 0;
                    corridor.airSpraying = false;
                    corridor.liquidSpraying = false;
                    corridor.airStatus = 'waiting';
                    corridor.liquidStatus = 'waiting';
                    corridor.sprayState = 'idle';
                    corridor.sprayTimer = 0;
                    if (approachSide !== undefined) corridor.lastApproachSide = approachSide;
                };

                const enterMargin = 25;
                const exitMargin = 26;
                const playerPinchedByDoor = (radius) => {
                    const hitD1 = !door1.noCollision && Array.isArray(door1.points) && pointCirclePolygonCollision(player.x, player.y, radius, door1.points);
                    const hitD2 = !door2.noCollision && Array.isArray(door2.points) && pointCirclePolygonCollision(player.x, player.y, radius, door2.points);
                    return hitD1 || hitD2;
                };
                const teleportPlayerOutsideCorridor = (preferSide) => {
                    const gTele = getL8CorridorGeom(corridor);
                    if (!gTele) return;
                    const basePt = (preferSide === 'west') ? (gTele.westSafePt || gTele.westWaitPt) : (gTele.midSafePt || gTele.midWaitPt);
                    let dest = basePt;
                    if (typeof checkObstacleCollision === 'function' && checkObstacleCollision(basePt.x, basePt.y, 17)) {
                        let found = false;
                        for (let r = 10; r <= 70 && !found; r += 10) {
                            for (let k = 0; k < 8; k++) {
                                const ang = (k * Math.PI) / 4;
                                const tx = basePt.x + Math.cos(ang) * r;
                                const ty = basePt.y + Math.sin(ang) * r;
                                if (!checkObstacleCollision(tx, ty, 17)) {
                                    dest = { x: tx, y: ty };
                                    found = true;
                                    break;
                                }
                            }
                        }
                    }
                    player.x = dest.x;
                    player.y = dest.y;
                    if (typeof player.vx === 'number') player.vx = 0;
                    if (typeof player.vy === 'number') player.vy = 0;
                    if (preferSide !== 'west' && player.modelVariant === 'gasmask' && !pointInPoly2D(player.x, player.y, L8_WEST_ROOM_POLY)) {
                        setPlayerModelVariant('default');
                    }
                    if (typeof addLog === 'function') addLog('⚠️ 敌方正在通过消毒通道，已将你移出通道外');
                };

                // 查找正在使用本通道的巡逻敌（2026-12-09 移植：L7 有了巡逻敌，也查；之前 L7 无此字段，始终走 player）
                let activeEnemyAgent = null;
                if ((currentLevelId === 'level7_test' || currentLevelId === 'level7_lab') && typeof enemies !== 'undefined' && Array.isArray(enemies)) {
                    for (let ei = 0; ei < enemies.length; ei++) {
                        const en = enemies[ei];
                        if (!en || en.hp <= 0 || !en.corridorRun) continue;
                        if (en.corridorRun.corridorId === corridor.id && (en.corridorRun.enteredTube || en.corridorRun.stepIndex >= 1)) {
                            activeEnemyAgent = en;
                            break;
                        }
                    }
                    // 若前一帧绑定了敌人通道通过但该敌已阵亡或中途终止，立即重置通道避免锁死
                    if (!activeEnemyAgent && corridor._activeEnemyId !== null && corridor._activeEnemyId !== undefined) {
                        const pInDecon = (Math.abs(playerProj.w) <= halfW + 8) && (playerProj.s >= sDoor1 + enterMargin) && (playerProj.s <= sDoor2 - enterMargin);
                        if (corridor.stage !== 'idle' && !pInDecon) {
                            resetCorridorPass();
                        }
                    }
                    if (activeEnemyAgent) {
                        corridor._activeEnemyId = activeEnemyAgent.id;
                        // 玩家在敌人进入/占用通道时尾随进入或被气密门卡住：不改通道本身逻辑，直接将玩家瞬移回通道外
                        if (playerInFloor || playerInTube || playerPinchedByDoor(15)) {
                            const dirOut = (activeEnemyAgent.corridorRun.dir === 'outbound');
                            const outSide = dirOut
                                ? (playerProj.s <= sDoor2 - 12 ? 'central' : 'west')
                                : (playerProj.s >= sDoor1 + 12 ? 'west' : 'central');
                            teleportPlayerOutsideCorridor(outSide);
                        }
                    } else {
                        corridor._activeEnemyId = null;
                        // 兜底：门关闭瞬间若玩家仍被门体夹住，立即移出通道外
                        if (playerPinchedByDoor(12)) {
                            const outSide = (playerProj.s < (sDoor1 + sDoor2) * 0.5) ? 'central' : 'west';
                            teleportPlayerOutsideCorridor(outSide);
                        }
                    }
                }

                const passAgent = activeEnemyAgent || player;
                if (corridor._lastPassAgent !== passAgent) {
                    corridor._lastPassAgent = passAgent;
                    const initP = projectOntoCorridor(passAgent.x, passAgent.y);
                    const initSplit = ((typeof corridor.deconSplitS === 'number') ? (corridor.deconSplitS - halfL) : 0) + halfL;
                    corridor.playerWasInDressing = isPointInCorridorFloor(initP.s, initP.w) && (initP.s < Math.min(sDoor1, initSplit) - 2);
                }

                const pProj = projectOntoCorridor(passAgent.x, passAgent.y);
                const s = pProj.s;
                const w = pProj.w;

                // 从通道绑定的喷头组对象动态计算两喷头组中心点
                const getGroupCenter = (list) => {
                    if (!Array.isArray(list) || list.length === 0) return null;
                    let sx = 0, sy = 0;
                    for (let i = 0; i < list.length; i++) {
                        sx += list[i].cx;
                        sy += list[i].cy;
                    }
                    return { x: sx / list.length, y: sy / list.length };
                };
                const airCenter = getGroupCenter(
                    (Array.isArray(corridor.airNozzleProps) && corridor.airNozzleProps.length)
                        ? corridor.airNozzleProps
                        : props.filter(p => p.type === 'buffer_decon_air_n' || p.type === 'buffer_decon_air_s')
                );
                const liqCenter = getGroupCenter(
                    (Array.isArray(corridor.liquidNozzleProps) && corridor.liquidNozzleProps.length)
                        ? corridor.liquidNozzleProps
                        : props.filter(p => p.type === 'buffer_decon_liquid_n' || p.type === 'buffer_decon_liquid_s')
                );

                // 玩家完全离开门体碰撞厚度的阈值 (门半厚 7 + 移动碰撞半径 18 = 25px，防止关门夹人卡死)
                const splitX = (typeof corridor.deconSplitS === 'number') ? (corridor.deconSplitS - halfL) : 0;
                const splitS = splitX + halfL;

                const inCorridorTube = (Math.abs(w) <= halfW + 8);
                const inDeconInterior = inCorridorTube && (s >= sDoor1 + enterMargin) && (s <= sDoor2 - enterMargin);
                const distFromCorridor = Math.hypot(passAgent.x - corridor.cx, passAgent.y - corridor.cy);

                // 0. 更衣区自动佩戴 / 摘下防毒面具
                const inCorridorFloor = isPointInCorridorFloor(s, w);
                const inDressingZone = inCorridorFloor && (s < Math.min(sDoor1, splitS) - 2);

                if (inDressingZone && !corridor.playerWasInDressing) {
                    const agentHasMask = (passAgent === player) ? (player.modelVariant === 'gasmask') : Boolean(passAgent.hasGasMask);
                    const fromWestSide =
                        (corridor.stage === 'done' && corridor.direction === 'inbound') ||
                        ((corridor.stage === 'phase1' || corridor.stage === 'phase2') && corridor.direction === 'inbound') ||
                        (corridor.stage === 'idle' && corridor.lastApproachSide === 'outer' && agentHasMask);
                    const fromCentralSide =
                        (corridor.stage === 'idle' && (corridor.lastApproachSide === 'inner' || corridor.lastApproachSide === null || !agentHasMask));

                    if (passAgent === player) {
                        if (fromWestSide) {
                            if (player.modelVariant !== 'default') {
                                setPlayerModelVariant('default');
                                if (typeof addLog === 'function') addLog('已自动摘下防毒面具');
                            }
                        } else if (fromCentralSide) {
                            if (player.modelVariant !== 'gasmask') {
                                setPlayerModelVariant('gasmask');
                                if (typeof addLog === 'function') addLog('😷 已自动佩戴防毒面具');
                            }
                        }
                    } else if (!passAgent.isWhite) {
                        if (fromWestSide) {
                            passAgent.hasGasMask = false;
                            passAgent.maskStyle = '';
                        } else if (fromCentralSide) {
                            passAgent.hasGasMask = true;
                            passAgent.maskStyle = '';
                        }
                    }
                }
                corridor.playerWasInDressing = inDressingZone;

                // 1. 待机阶段：记录内/外侧来向
                if (corridor.stage === 'idle') {
                    corridor.airSpraying = false;
                    corridor.liquidSpraying = false;
                    corridor.airStatus = 'waiting';
                    corridor.liquidStatus = 'waiting';
                    corridor.sprayState = 'idle';

                    if (Math.abs(w) <= halfW + 105 && distFromCorridor <= halfL + 180) {
                        if (s < sDoor1 - 4) {
                            corridor.lastApproachSide = 'inner';
                        } else if (s > sDoor2 + 4) {
                            corridor.lastApproachSide = 'outer';
                        }
                    }

                    // 进来的门保持解锁等待靠近；对面未通过消毒的门保持锁定
                    if (corridor.lastApproachSide === 'outer') {
                        door2.isLocked = false;
                        door1.isLocked = true;
                    } else {
                        door1.isLocked = false;
                        door2.isLocked = true;
                    }

                    // 玩家完整越过入口门进入消毒区：判定方向并锁定身后门（中途不反悔）
                    if (inDeconInterior) {
                        if (corridor.lastApproachSide === 'outer') {
                            corridor.direction = 'inbound'; // 从外门进（回来）：液 -> 气
                        } else if (corridor.lastApproachSide === 'inner') {
                            corridor.direction = 'outbound'; // 从内门进（出去）：气 -> 液
                        } else {
                            corridor.direction = (Math.abs(s - sDoor2) < Math.abs(s - sDoor1)) ? 'inbound' : 'outbound';
                        }
                        corridor.stage = 'phase1';
                        corridor.airProgress = 0;
                        corridor.liquidProgress = 0;
                        door1.isLocked = true;
                        door2.isLocked = true;
                    }
                }

                // 2. 消毒区工作阶段机（仅认玩家靠近喷头组中心触发累积，离开暂停保留进度，双向顺序严格执行）
                if (corridor.stage === 'phase1' || corridor.stage === 'phase2') {
                    // 双向期间两扇门都锁定（身后门锁定且出口门未喷完不开）
                    door1.isLocked = true;
                    door2.isLocked = true;

                    const distAir = airCenter ? Math.hypot(passAgent.x - airCenter.x, passAgent.y - airCenter.y) : 9999;
                    const distLiq = liqCenter ? Math.hypot(passAgent.x - liqCenter.x, passAgent.y - liqCenter.y) : 9999;

                    // 防瞬移离开通道后的死锁兜底：若玩家已完全离开通道区域，自动重置待机
                    if (s < sDoor1 - exitMargin || s > sDoor2 + exitMargin || distFromCorridor > halfL + 120) {
                        resetCorridorPass(s > sDoor2 ? 'outer' : 'inner');
                    } else {
                        const isOutbound = (corridor.direction !== 'inbound');
                        const activeType = (corridor.stage === 'phase1')
                            ? (isOutbound ? 'air' : 'liquid')
                            : (isOutbound ? 'liquid' : 'air');

                        if (activeType === 'air') {
                            const nearAir = (distAir <= triggerDist);
                            corridor.liquidSpraying = false;
                            corridor.liquidStatus = (corridor.stage === 'phase2') ? 'done' : 'waiting';
                            if (nearAir) {
                                corridor.airSpraying = true;
                                corridor.airStatus = 'spraying';
                                corridor.sprayState = 'air_spray';
                                corridor.airProgress = Math.min(duration, corridor.airProgress + ff);
                                corridor.sprayTimer = Math.max(0, duration - corridor.airProgress);
                            } else {
                                corridor.airSpraying = false;
                                corridor.airStatus = 'waiting';
                                corridor.sprayState = 'air_spray';
                            }
                            if (corridor.airProgress >= duration) {
                                corridor.airSpraying = false;
                                corridor.airStatus = 'done';
                                if (corridor.stage === 'phase1') {
                                    corridor.stage = 'phase2';
                                } else {
                                    corridor.stage = 'done';
                                    corridor.sprayState = 'done';
                                }
                            }
                        } else {
                            const nearLiq = (distLiq <= triggerDist);
                            corridor.airSpraying = false;
                            corridor.airStatus = (corridor.stage === 'phase2') ? 'done' : 'waiting';
                            if (nearLiq) {
                                corridor.liquidSpraying = true;
                                corridor.liquidStatus = 'spraying';
                                corridor.sprayState = 'liquid_spray';
                                corridor.liquidProgress = Math.min(duration, corridor.liquidProgress + ff);
                                corridor.sprayTimer = Math.max(0, duration - corridor.liquidProgress);
                            } else {
                                corridor.liquidSpraying = false;
                                corridor.liquidStatus = 'waiting';
                                corridor.sprayState = 'liquid_spray';
                            }
                            if (corridor.liquidProgress >= duration) {
                                corridor.liquidSpraying = false;
                                corridor.liquidStatus = 'done';
                                if (corridor.stage === 'phase1') {
                                    corridor.stage = 'phase2';
                                } else {
                                    corridor.stage = 'done';
                                    corridor.sprayState = 'done';
                                }
                            }
                        }
                    }
                }

                // 3. 两种都喷完：解锁前方出口门（靠近才自动开），身后门保持锁定；玩家完整走出一侧门后重置下一趟
                if (corridor.stage === 'done') {
                    corridor.airSpraying = false;
                    corridor.liquidSpraying = false;
                    corridor.airStatus = 'done';
                    corridor.liquidStatus = 'done';
                    corridor.sprayState = 'done';

                    if (corridor.direction === 'inbound') {
                        door2.isLocked = true;
                        door1.isLocked = false;
                        if (s <= sDoor1 - exitMargin || distFromCorridor > halfL + 120) {
                            resetCorridorPass('inner');
                            door1.isLocked = false;
                            door2.isLocked = true;
                        }
                    } else {
                        door1.isLocked = true;
                        door2.isLocked = false;
                        if (s >= sDoor2 + exitMargin || distFromCorridor > halfL + 120) {
                            resetCorridorPass('outer');
                            door2.isLocked = false;
                            door1.isLocked = true;
                        }
                    }
                }

                // 4. 气密防爆门开合更新（door1 95px、door2 120px，未锁定时跟随当前 passAgent 靠近开启，否则关闭）
                const updateAirtightDoor = (door, proxDist) => {
                    const distAgent = Math.hypot(passAgent.x - door.cx, passAgent.y - door.cy);
                    if (!door.isLocked && distAgent < proxDist) {
                        door.openProgress = Math.min(1.0, door.openProgress + 0.08 * ff);
                        door.wheelAngle = (door.wheelAngle || 0) + 0.25 * ff;
                    } else {
                        if (door.openProgress > 0) {
                            door.openProgress = Math.max(0, door.openProgress - 0.05 * ff);
                            door.wheelAngle = (door.wheelAngle || 0) + 0.25 * ff;
                        }
                    }
                    door.noCollision = door.openProgress > 0.4;
                };

                updateAirtightDoor(door1, 95);
                updateAirtightDoor(door2, 120);
            });

            // 兜底：只要离开左侧房间且不在任一缓冲通道内（如进更衣区后马上折返中室，或瞬移离开左侧房间），自动解除佩戴状态
            if (!inAnyCorridorFloor && player.modelVariant === 'gasmask') {
                if (!pointInPoly2D(player.x, player.y, L8_WEST_ROOM_POLY)) {
                    setPlayerModelVariant('default');
                    if (typeof addLog === 'function') addLog('已自动摘下防毒面具');
                }
            }
        }

    }
    cachedIsPlayerInPool = isEntityInPool(player.x, player.y);
    if (currentLevelId === 'level3_bank') {
        // Update lasers
        if (typeof lasers !== 'undefined') {
            lasers.forEach(laser => {
                if (laser.pulseType === 'flicker') {
                    laser.timer = (laser.timer + 1) % laser.interval;
                    laser.active = (laser.timer < laser.onTime);
                } else if (laser.pulseType === 'moving_y') {
                    laser.y += laser.speed * laser.dir;
                    if (laser.y < laser.minY) {
                        laser.y = laser.minY;
                        laser.dir = 1;
                    } else if (laser.y > laser.maxY) {
                        laser.y = laser.maxY;
                        laser.dir = -1;
                    }
                    laser.y1 = laser.y;
                    laser.y2 = laser.y;
                } else if (laser.pulseType === 'moving_x') {
                    laser.x += laser.speed * laser.dir;
                    if (laser.x < laser.minX) {
                        laser.x = laser.minX;
                        laser.dir = 1;
                    } else if (laser.x > laser.maxX) {
                        laser.x = laser.maxX;
                        laser.dir = -1;
                    }
                    laser.x1 = laser.x;
                    laser.x2 = laser.x;
                }
            });
        }

        // Check laser collision
        if (typeof lasers !== 'undefined') {
            lasers.forEach(laser => {
                if (laser.active) {
                    // Check player collision
                    if (circleIntersectsSegment(player.x, player.y, 16, laser.x1, laser.y1, laser.x2, laser.y2)) {
                        if (laserAlarmCooldown <= 0) {
                            triggerGlobalAlarm();
                            laserAlarmCooldown = 120;
                            addLog("全图警报！");
                        }
                        // Continuous damage to player
                        player.lastHitTimer = 180; // Delay health regen
                        if (player.shield > 0) {
                            const isPlayerInPool = cachedIsPlayerInPool;
                            const shieldLoss = isPlayerInPool ? 0.8 * 1.5 : 0.8;
                            player.shield = Math.max(0, player.shield - shieldLoss);
                            player.hp = Math.max(0, player.hp - 0.2);
                        } else {
                            player.hp = Math.max(0, player.hp - 0.6);
                        }
                        // small continuous burn spark
                        if (Math.random() < 0.25) {
                            createExplosion(player.x + (Math.random() - 0.5) * 10, player.y + (Math.random() - 0.5) * 10, 2, '#FF3344');
                        }
                        if (player.hp <= 0) {
                            triggerGameOver(false);
                            return;
                        }
                    }

                    // Check enemy collision
                    enemies.forEach(e => {
                        if (e.hp > 0 && circleIntersectsSegment(e.x, e.y, 18, laser.x1, laser.y1, laser.x2, laser.y2)) {
                            // Constant damage to enemies
                            applyDamageToEnemy(e, 0.8);
                            e.alert = true;
                            e.alertCooldown = 300;
                            e.hitTimer = 2;
                            if (Math.random() < 0.25) {
                                createExplosion(e.x + (Math.random() - 0.5) * 10, e.y + (Math.random() - 0.5) * 10, 2, '#FF5533');
                            }
                        }
                    });
                }
            });
        }

        // Update fog grid reveal
        if (!allBankCellsRevealed && typeof bankRevealGrid !== 'undefined' && bankRevealGrid.length > 0) {
            const cellSize = 60;
            let newlyRevealed = false;
            // 2026-11-29：只扫玩家 240px 半径内的格（范围外的格 hypot 必 >240，不可能揭示；行列边界各多留 1 格余量）
            const r0 = Math.max(0, Math.floor((player.y - 240) / cellSize));
            const r1 = Math.min(bankGridRows - 1, Math.floor((player.y + 240) / cellSize));
            const c0 = Math.max(0, Math.floor((player.x - 240) / cellSize));
            const c1 = Math.min(bankGridCols - 1, Math.floor((player.x + 240) / cellSize));
            for (let r = r0; r <= r1; r++) {
                for (let c = c0; c <= c1; c++) {
                    if (!bankRevealGrid[r][c]) {
                        const cx = c * cellSize + cellSize / 2;
                        const cy = r * cellSize + cellSize / 2;
                        if (Math.hypot(cx - player.x, cy - player.y) <= 240 && isInFOV({ x: cx, y: cy })) {
                            bankRevealGrid[r][c] = true;
                            revealedBankCellsCount++;
                            newlyRevealed = true;
                        }
                    }
                }
            }
            if (newlyRevealed && scannableBankCellsCount > 0) {
                const progress = Math.min(100, Math.floor((revealedBankCellsCount / scannableBankCellsCount) * 100));
                if (progress >= 92) {
                    allBankCellsRevealed = true;
                    addLog("战术平面图 100% 同步，完整地图已载入");
                }
            }
        }
    }

    if (player.demonPactTimer > 0) {
        player.demonPactTimer--;
        if (player.demonPactTimer <= 0) {
            player.demonPactStacks = 0;
        }
    }

    let moveSpeed = player.speed;
    if (currentWeapon && currentWeapon.id === WEAPONS.SOUL_SIPHON.id && player.demonPactStacks > 0 && player.demonPactTimer > 0) {
        moveSpeed *= (1 + player.demonPactStacks * 0.1);
    }
    const isPlayerInPool = cachedIsPlayerInPool;
    const isPlayerInIce = isEntityInIceLake(player.x, player.y);
    const isPlayerInLava = isEntityInLava(player.x, player.y);
    const playerInJammer = inJammerBlindZone(player.x, player.y).inZone;

    if (isPlayerInPool) {
        moveSpeed *= 0.5;
    } else if (isPlayerInIce) {
        moveSpeed *= 0.55; // 冰湖行动变缓
    } else if (isPlayerInLava) {
        moveSpeed *= 0.45; // 岩浆行动变迟缓
    }

    if (playerInJammer) {
        moveSpeed *= 0.45; // 误入干扰者盲区：行动变迟缓 (类似 observer 进入玩家发动的盲区)
        if (Math.random() < 0.1) {
            particles.push({
                x: player.x + (Math.random() - 0.5) * 16,
                y: player.y + (Math.random() - 0.5) * 16,
                vx: (Math.random() - 0.5) * 1.5,
                vy: (Math.random() - 0.5) * 1.5,
                life: 14, maxLife: 14,
                color: '#c084fc'
            });
        }
    }

    if (isPlayerInLava) {
        // 进入岩浆：直接清空护甲持续扣减生命值
        player.shield = 0;
        player.lastHitTimer = 180;
        player.hp = Math.max(0, player.hp - 0.85);
        
        if (Math.random() < 0.35) {
            createExplosion(player.x + (Math.random() - 0.5) * 14, player.y + (Math.random() - 0.5) * 14, 2, '#ff2200');
        }

        if (!window._lastLavaLogTime || Date.now() - window._lastLavaLogTime > 3000) {
            window._lastLavaLogTime = Date.now();
            if (typeof addLog === 'function') addLog("🔥 踏入深渊熔岩！护甲气化，生命值急剧遭熔断灼烧！");
        }

        if (player.hp <= 0) {
            triggerGameOver(false);
            return;
        }
    }
    let dx = 0, dy = 0;
    if (player.rootTimer > 0) {
        player.rootTimer--;
        player.walkCycle = 0;
        if (Math.random() < 0.35 && particles.length < 120) {
            particles.push({
                x: player.x + (Math.random() - 0.5) * 22,
                y: player.y + (Math.random() - 0.5) * 22,
                vx: (Math.random() - 0.5) * 1.5,
                vy: (Math.random() - 0.5) * 1.5,
                life: 14, maxLife: 14,
                color: Math.random() < 0.6 ? '#dc2626' : (Math.random() < 0.85 ? '#ea580c' : '#f97316')
            });
        }
    } else {
        if (keys['KeyW'] || keys['w'] || keys['ArrowUp']) dy -= 1;
        if (keys['KeyS'] || keys['s'] || keys['ArrowDown']) dy += 1;
        if (keys['KeyA'] || keys['a'] || keys['ArrowLeft']) dx -= 1;
        if (keys['KeyD'] || keys['d'] || keys['ArrowRight']) dx += 1;
    }
    
    if (dx !== 0 || dy !== 0) {
        if (dx !== 0 && dy !== 0) { dx *= 0.7071; dy *= 0.7071; }
        // Level 8 专属：玩家位于任一斜缓冲通道内时，将已归一化的移动输入向量按通道倾斜角旋转，保证单键沿斜通道直行不撞墙不降速
        // 2026-12-09 移植：L7 有了缓冲通道，也走这套（与 L8 同源）
        if ((currentLevelId === 'level7_test' || currentLevelId === 'level7_lab') && typeof props !== 'undefined' && Array.isArray(props)) {
            for (let i = 0; i < props.length; i++) {
                const corridor = props[i];
                if (!corridor || corridor.type !== 'buffer_corridor_system') continue;
                const len = corridor.length || 392;
                const wid = corridor.width || 91.5;
                const halfL = len * 0.5;
                const halfW = wid * 0.5;
                const corAngle = corridor.angle || 0;
                const cosA = Math.cos(corAngle);
                const sinA = Math.sin(corAngle);
                const rx = player.x - corridor.cx;
                const ry = player.y - corridor.cy;
                const s = (rx * cosA + ry * sinA) + halfL;
                const w = rx * (-sinA) + ry * cosA;
                if (s >= -20 && s <= len + 20 && Math.abs(w) <= halfW + 8) {
                    const halfPi = Math.PI * 0.5;
                    const delta = corAngle - Math.round(corAngle / halfPi) * halfPi;
                    if (delta !== 0) {
                        const cosD = Math.cos(delta);
                        const sinD = Math.sin(delta);
                        const rdx = dx * cosD - dy * sinD;
                        const rdy = dx * sinD + dy * cosD;
                        dx = rdx;
                        dy = rdy;
                    }
                    break;
                }
            }
        }
        player.walkCycle += 0.22;
        if (typeof soundManager !== 'undefined') soundManager.playFootstep();
    } else { player.walkCycle = 0; }
    
    let nextX = player.x + dx * moveSpeed * ff;
    let nextY = player.y + dy * moveSpeed * ff;

    let collidesWithLaser = false;
    if (currentLevelId === 'level3_bank' && typeof lasers !== 'undefined') {
        lasers.forEach(laser => {
            if (laser.active) {
                if (circleIntersectsSegment(nextX, nextY, 14, laser.x1, laser.y1, laser.x2, laser.y2)) {
                    collidesWithLaser = true;
                    if (laserAlarmCooldown <= 0) {
                        triggerGlobalAlarm();
                        laserAlarmCooldown = 120;
                        addLog("全图警报！");
                        createExplosion(player.x, player.y, 12, '#FF3344');
                    }
                }
            }
        });
    }

    if (!checkObstacleCollision(nextX, nextY, 18) && !collidesWithLaser) {
        // 2026-11-02 修复空气墙：之前用 width/height（屏幕像素）卡玩家坐标，
        // 在缩放关卡中导致窗口不够宽时玩家被卡在世界坐标 1180 而不是 1228。
        // 现在统一用 getLevelBounds()（世界坐标）作为上限。
        const _bnds = (typeof getLevelBounds === 'function') ? getLevelBounds() : null;
        let maxXVal = _bnds ? _bnds.maxX - 11.5 : width - 20;
        let maxYVal = _bnds ? _bnds.maxY - 11.5 : height - 20;
        let minXVal = _bnds ? _bnds.minX + 11.5 : 20;
        let minYVal = _bnds ? _bnds.minY + 11.5 : 15;
        if (currentLevelId === 'level4_yacht') {
            maxXVal = (window.level4MapWidth || 2400) - 20;
            maxYVal = 700 - 20;
        } else if (currentLevelId === 'level0_test') {
            maxXVal = (window.level0MapWidth || 3200) - 20;
            maxYVal = (window.level0MapHeight || 1000) - 20;
        } else if (currentLevelId === 'level6_train') {
            maxXVal = (window.level6MapWidth || 7200) - 20;
            maxYVal = (window.level6MapHeight || 240) - 20;
        } else if (currentLevelId === 'level7_lab' || currentLevelId === 'level7_test') {
            maxXVal = ((currentLevelId === 'level7_test' ? window.level7TestMapWidth : window.level7MapWidth) || 3200) - 20;
            maxYVal = ((currentLevelId === 'level7_test' ? window.level7TestMapHeight : window.level7MapHeight) || 2400) - 20;
        }
        player.x = Math.max(minXVal, Math.min(maxXVal, nextX));
        player.y = Math.max(minYVal, Math.min(maxYVal, nextY));
    }
    const worldMouse = getWorldMouse();
    player.angle = Math.atan2(worldMouse.y - player.y, worldMouse.x - player.x);
    if (player.flashTimer > 0) player.flashTimer--;

    if (gateAlarmCooldown <= 0) {
        securityGates.forEach(gate => {
            if (player.x > gate.x - 12 && player.x < gate.x + gate.w + 12 &&
                player.y > gate.y && player.y < gate.y + gate.h) {
                triggerGlobalAlarm();
                gateAlarmCooldown = 120;
                addLog("安检门警报触发！所有区域戒备！");
                createExplosion(player.x, player.y, 8, '#FF3344');
            }
        });
    }

    if (player.lastHitTimer > 0) {
        player.lastHitTimer--;
    } else if (player.shield < player.maxShield) {
        const isPlayerInPool = cachedIsPlayerInPool;
        const shieldRegen = isPlayerInPool ? 0.15 * 0.33 : 0.15;
        player.shield = Math.min(player.maxShield, player.shield + shieldRegen);
    }

    // V11：敌方盲区内累积伤害清算——玩家离开所有敌方盲区时一并扣血（盲区内被击中只累积不扣血；恢复 V8 机制）
    if (typeof inJammerBlindZone === 'function' && typeof player !== 'undefined' && player) {
        const inEnemyBlindNow = inJammerBlindZone(player.x, player.y).inZone;
        if (window.__wasInEnemyBlindZone && !inEnemyBlindNow) {
            const pd = player.pendingBlindDamage || 0;
            const ps = player.pendingBlindShieldDamage || 0;
            if (pd > 0 || ps > 0) {
                if (ps > 0) player.shield = Math.max(0, player.shield - ps);
                if (pd > 0) applyPlayerHpDamage(pd);
                player.pendingBlindDamage = 0;
                player.pendingBlindShieldDamage = 0;
                player.lastHitTimer = 180;
                if (typeof addLog === 'function') addLog('⚠️ 敌方盲区结束，累积伤害一并结算：防弹衣 -' + Math.ceil(ps) + '，血量 -' + Math.ceil(pd) + '！');
                // V11：检查模式下清算致死时自动回满不死（以便测试）；非检查模式正常 Game Over
                if (player.hp <= 0) {
                    if (isInspectMode()) {
                        player.hp = player.maxHp;
                        player.shield = player.maxShield;
                        if (typeof addLog === 'function') addLog('🛡️ 检查模式：血量回满（测试用，不死）');
                    } else {
                        triggerGameOver(false);
                    }
                }
            }
        }
        window.__wasInEnemyBlindZone = inEnemyBlindNow;
    }
    
    if (isKillstreakSupportedLevel(currentLevelId)) {
        if (level0InfiniteBlindTimer > 0) {
            if (!level0InfiniteBlindPaused) {
                level0InfiniteBlindTimer--;
                blindActive = true;
                blindEnergy = MAX_BLIND_ENERGY;
                blindZone = { x: player.x, y: player.y, radius: 4000 };
            } else {
                blindActive = false;
                blindZone = null;
            }
            level0InfiniteBlindActiveLast = true;
        } else if (level0InfiniteBlindActiveLast) {
            blindActive = false;
            blindZone = null;
            level0InfiniteBlindPaused = false;
            level0InfiniteBlindActiveLast = false;
            if (typeof addLog === 'function') {
                addLog("无限盲区效果已到期");
            }
        }
    }

    if (blindActive) {
        // 压制校验：若玩家在开启自身盲区期间误入敌方盲区，自身盲区被强行瓦解！
        // V23：L7/L8 没有干扰者，盲区主人是特种兵——文案与粒子走翡翠，不再误报“暗幕干扰区”+紫色
        const jzState = (typeof inJammerBlindZone === 'function') ? inJammerBlindZone(player.x, player.y) : { inZone: false, jammer: null };
        if (jzState.inZone) {
            closeBlindZone("JAMMER DISRUPTED");
            const isSpecialZone = jzState.jammer && jzState.jammer.isSpecial;
            addLog(isSpecialZone ? "⚠️ 误入特种兵盲区！盲区发生器遭受严重脉冲干扰，盲区被强行瓦解！" : "⚠️ 误入干扰者盲区，盲区发生器遭受严重脉冲干扰，盲区被强行瓦解！");
            if (typeof createExplosion === 'function') createExplosion(player.x, player.y, 14, isSpecialZone ? '#10b981' : '#C084FC');
        } else if (isKillstreakSupportedLevel(currentLevelId) && level0InfiniteBlindTimer > 0) {
            blindEnergy = MAX_BLIND_ENERGY;
        } else {
            blindEnergy = Math.max(0, blindEnergy - BLIND_CONSUME_RATE);
            if (blindEnergy <= 0) closeBlindZone("ENERGY DEPLETED");
        }
    } else {
        blindEnergy = Math.min(MAX_BLIND_ENERGY, blindEnergy + BLIND_RECOVER_RATE);
    }

    for (let i = dropItems.length - 1; i >= 0; i--) {
        let item = dropItems[i];
        item.timer--;
        if (item.timer <= 0) { dropItems.splice(i, 1); continue; }
        const distToPlayer = Math.hypot(player.x - item.x, player.y - item.y);
        // 实验 v5：弹药包拾取/磁吸半径翻倍（68/92，原 34/46），确保走过去就能捡到
        const _pickupR = (item.type === 'ammo') ? 68 : 34;
        const _magnetR = (item.type === 'ammo') ? 92 : 46;
        // Magnetic pull when player is close (within 46px)
        if (distToPlayer < _magnetR && distToPlayer > 0) {
            const pullSpeed = 2.2;
            item.x += ((player.x - item.x) / distToPlayer) * pullSpeed;
            item.y += ((player.y - item.y) / distToPlayer) * pullSpeed;
        }
        if (distToPlayer < _pickupR) {
            if (typeof soundManager !== 'undefined') soundManager.playPickup();
            if (item.type === 'medkit') {
                player.hp = Math.min(player.maxHp, player.hp + 35);
                addLog("拾取医疗包 (+35 生命值)");
                createExplosion(player.x, player.y, 10, '#00FF66');
            } else if (item.type === 'battery') {
                player.shield = Math.min(player.maxShield, player.shield + 50);
                blindEnergy = Math.min(MAX_BLIND_ENERGY, blindEnergy + 40);
                addLog("拾取补给 (+50 防弹衣 / +40 能量)");
                createExplosion(player.x, player.y, 10, '#00CCFF');
            } else if (item.type === 'ammo') {
                // L7/L8 弹药包：给当前武器增加 1 个弹匣容量的备用弹药
                const magBonus = (L78_MAG_SIZE[currentWeapon.id] || 30);
                const a = __l78AmmoGet(currentWeapon.id);
                a.reserve += magBonus;
                addLog(`拾取弹药 (+${magBonus})`);
                createExplosion(player.x, player.y, 12, '#FFCC00');
            } else if (item.type === 'weapon') {
                const wp = item.weaponData;
                if (!unlockedWeapons.includes(wp.id)) {
                    unlockedWeapons.push(wp.id);
                    addLog(`解锁新武器: [${wp.name}]！`);
                } else {
                    addLog(`拾取武器: [${wp.name}]`);
                }
                switchWeapon(wp);
                createExplosion(player.x, player.y, 12, '#FFFF00');
            } else if (item.type === 'classified_drive' || item.type === 'gold_vault_crown') {
                // 2026-11-01：机密文件逻辑只在第三关生效（防其他关误触）
                var _cid = (typeof getCurrentLevelId === 'function' ? getCurrentLevelId() : '');
                if (_cid === 'level3_bank') {
                    level3TargetSecured = true;
                    addLog("💾 已获取绝密数据芯片！区域主电源已重启，照明系统恢复。");
                    if (typeof soundManager !== 'undefined') { soundManager.playReload(); }
                }
                createExplosion(player.x, player.y, 35, '#00CCFF');
                for (let j = 0; j < 30; j++) {
                    particles.push({
                        x: player.x,
                        y: player.y,
                        vx: (Math.random() - 0.5) * 7,
                        vy: (Math.random() - 0.5) * 7,
                        life: 40 + Math.random() * 30,
                        maxLife: 70,
                        color: j % 2 === 0 ? '#00FF66' : '#00CCFF'
                    });
                }
            }
            dropItems.splice(i, 1);
        }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
        let p = particles[i];
        if (p.isGlassShard || p.isFluidDrop) {
            p.x += p.vx * ff;
            p.y += p.vy * ff;
            if (p.gravity) p.vy += p.gravity * ff;
            p.vx *= Math.pow(0.96, ff);
            if (p.rotSpeed) p.rot = (p.rot || 0) + p.rotSpeed * ff;
            p.life -= ff;
            if (p.life <= 0) particles.splice(i, 1);
            continue;
        }
        p.x += p.vx; p.y += p.vy;
        if (p.isSoulStreamer) {
            p.vx += (player.x - p.x) * 0.008;
            p.vy += (player.y - p.y) * 0.008;
            p.vx *= 0.94;
            p.vy *= 0.94;
        }
        // 2026-11-02：地狱血祭粒子升天，红→青平滑渐变
        if (p.isHellRiteParticle) {
            const risen = (p.spawnY - p.y) / 350;
            p.color = hellRiteColor(risen, HELL_RITE_MAIN[0], HELL_RITE_MAIN[1]);
            p.vx *= 0.995;
        }
        p.life--;
        if (p.life <= 0) particles.splice(i, 1);
    }

    // 2026-11-29 第三轮优化：粒子统一截断到 120（createExplosion 内已有 cap，但其余约 8 处
    // push 无上限；更新循环末统一截断削尖峰，只丢最老粒子，与 createExplosion 的 splice 语义一致）
    if (particles.length > 120) {
        particles.splice(0, particles.length - 120);
    }

    // 培养舱破损液洼扩散与干涸（走现有 update 循环，约 25 秒干透消失）
    const dtSec = ff / 60;
    for (let i = podPuddles.length - 1; i >= 0; i--) {
        const pd = podPuddles[i];
        pd.age += dtSec;
        if (pd.age >= pd.spreadTime + pd.dryTime) {
            podPuddles.splice(i, 1);
        }
    }
    updatePodEffects(ff, dtSec);
    updateAutopsyEffects(ff, dtSec);

    for (let i = grenades.length - 1; i >= 0; i--) {
        let g = grenades[i];
        // V8：敌方手雷——已落地时只走引信倒计时（不移动）；引信归零才引爆（落地后才开始计时）
        // V9：引信按 frameFactor 递减（真实时间；60fps 时 ff=1，30fps 时 ff=2）——之前按帧减，低帧率下 3 秒变 6 秒，倒计时不稳
        if (g.isEnemyGrenade && g.landed) {
            const ff = (typeof window !== 'undefined' && window.__frameFactor) ? window.__frameFactor : 1;
            g.fuse = (g.fuse === undefined ? 60 : g.fuse) - ff;
            if (g.fuse > 0) continue;
            g.traveled = g.maxDist; // 引信归零，引爆
        }
        // V9：敌方手雷飞行按 frameFactor（真实时间），否则低帧率下飞得慢
        const gff = (g.isEnemyGrenade && typeof window !== 'undefined' && window.__frameFactor) ? window.__frameFactor : 1;
        let nextGPointX = g.x + g.vx * gff;
        let nextGPointY = g.y + g.vy * gff;

        const bounds = getLevelBounds();
        let hitBoundary = (nextGPointX < bounds.minX || nextGPointX > bounds.maxX || nextGPointY < bounds.minY || nextGPointY > bounds.maxY);
        let hitObs = checkLineObstacleIntersection(g.x, g.y, nextGPointX, nextGPointY);

        let hitProp = null;
        if (!hitObs) {
            for (let p of props) {
                if (p.noCollision) continue;
                if (p.w && p.h && lineIntersectsRect(g.x, g.y, nextGPointX, nextGPointY, p)) {
                    hitProp = p;
                    break;
                }
            }
        }

        // Restrict grenade throwing so it cannot leave the pool if started inside
        const startsInPool = isEntityInPool(g.startX, g.startY);
        const endsInPool = isEntityInPool(nextGPointX, nextGPointY);
        if (startsInPool && !endsInPool) {
            hitBoundary = true;
            if (typeof addLog === 'function') {
                addLog("手雷无法扔出泳池外");
            }
        }

        // Grenades CANNOT pass solid walls, glass walls, props, or outer boundaries.
        // Grenades CAN ONLY pass low_wall (orange partition / low obstacles).
        // 2026-11-09 重组 V2：中央圆桌（grenadePass）手雷可越过——只对手雷，子弹仍被圆桌挡。
        if (hitBoundary || hitProp || (hitObs && !hitObs.grenadePass && (hitObs.type === 'solid' || hitObs.type === 'glass'))) {
            if (g.isEnemyGrenade && !g.landed) {
                g.landed = true; g.fuse = 60; // V8：敌方手雷撞墙即落地，开始倒计时（不立即爆炸）；V11：引信 1 秒（总计约 2 秒）
                continue;
            }
            g.traveled = g.maxDist; // Instantly detonate at current position on hitting solid obstacle
        } else {
            // V8：已落地的敌方手雷不再移动（引信归零时上面已设 traveled=maxDist，直接走爆炸）
            if (g.isEnemyGrenade && g.landed) {
                // 不移动，直接走下面的爆炸检查
            } else {
                g.x = nextGPointX; g.y = nextGPointY;
                g.traveled += Math.hypot(g.vx, g.vy) * gff;
                if (g.isEnemyGrenade && g.traveled >= g.maxDist) {
                    g.landed = true; g.fuse = 60; // V8：到射程即落地，开始倒计时（不立即爆炸）；V11：引信 1 秒（总计约 2 秒）
                    continue;
                }
            }
        }

        if (g.traveled >= g.maxDist) {
            const isExplosionInPool = isEntityInPool(g.x, g.y);
            createExplosion(g.x, g.y, isExplosionInPool ? 15 : 35, isExplosionInPool ? '#00E5FF' : '#FF5500');
            // 真爆炸才震屏（2026-11-01）
            if (typeof window.__juiceAddTrauma === 'function') { window.__juiceAddTrauma(0.3); }
            if (typeof soundManager !== 'undefined') {
                soundManager.playExplosion();
            }
            if (g.isEnemyGrenade) {
                // V7：敌方手雷只伤玩家（不伤敌人）；检查模式下玩家无敌，只显示爆炸不扣血
                const d = Math.hypot(player.x - g.x, player.y - g.y);
                if (player.hp > 0 && d <= g.blastRadius) {
                    const dmg = Math.floor(g.damage * (1 - d / g.blastRadius * 0.4));
                    if (!isInspectMode()) {
                        if (player.shield > 0) {
                            player.shield = Math.max(0, player.shield - dmg);
                            applyPlayerHpDamage(Math.floor(dmg * 0.3));
                        } else {
                            applyPlayerHpDamage(dmg);
                        }
                        player.lastHitTimer = 180;
                        if (player.hp <= 0) { triggerGameOver(false); }
                    }
                    createExplosion(player.x, player.y, 10, '#FF5500');
                    if (typeof addLog === 'function') addLog("💥 敌方手雷爆炸！");
                }
            } else {
            enemies.forEach(e => {
                if (e.hp <= 0) return;
                const d = Math.hypot(e.x - g.x, e.y - g.y);
                if (d <= g.blastRadius) {
                    let finalDmg = g.damage;
                    if (isExplosionInPool) {
                        finalDmg *= 0.15; // Heavily discounted
                    }
                    const dmg = Math.floor(finalDmg * (1 - d / g.blastRadius * 0.4));
                    const isObsSeesPlayer = (e.isObserver || e.isJammer) && inBlindZone(player.x, player.y) && (function() {
                        const pdx = player.x - e.x, pdy = player.y - e.y;
                        const dist = Math.hypot(pdx, pdy);
                        if (dist < 110) {
                            const angleToPlayer = Math.atan2(pdy, pdx);
                            let diff = angleToPlayer - e.angle;
                            diff = Math.atan2(Math.sin(diff), Math.cos(diff));
                            return Math.abs(diff) < (Math.PI / 12) && canSee(e.x, e.y, player.x, player.y) && !isLineBlockedByVision(e.x, e.y, player.x, player.y);
                        }
                        return false;
                    })();

                    if (inBlindZone(e.x, e.y) && !isObsSeesPlayer) {
                        e.pendingDamage += dmg;
                    } else {
                        applyDamageToEnemy(e, dmg);
                        // Resolve existing pendingDamage immediately!
                        if (e.pendingDamage > 0) {
                            applyDamageToEnemy(e, e.pendingDamage);
                            e.pendingDamage = 0;
                            e.pendingDamageInAltar = false;
                            createExplosion(e.x, e.y, 20);
                        }
                        e.alert = true; e.alertCooldown = 300; e.hitTimer = 6;
                    }
                }
            });
            } // V7：敌方手雷分支结束（玩家手雷伤敌人的 else）
            grenades.splice(i, 1);
        }
    }

    for (let i = playerBullets.length - 1; i >= 0; i--) {
        let b = playerBullets[i];
        let nextBX = b.x + b.vx;
        let nextBY = b.y + b.vy;

        // 贴脸补盲：首帧线段从开火原点 startX/startY 扫向 nextBX/nextBY，覆盖枪口偏移与首帧高初速穿隧盲区
        const isFirstStep = !b._hasStepped;
        const segX1 = (isFirstStep && typeof b.startX === 'number') ? b.startX : b.x;
        const segY1 = (isFirstStep && typeof b.startY === 'number') ? b.startY : b.y;
        b._hasStepped = true;

        const segDx = nextBX - segX1;
        const segDy = nextBY - segY1;
        const segLenSq = segDx * segDx + segDy * segDy;
        const segLen = Math.sqrt(segLenSq);
        const dirX = segLen > 1e-6 ? segDx / segLen : 0;
        const dirY = segLen > 1e-6 ? segDy / segLen : 0;

        const obsTrace = traceBulletObstacles(segX1, segY1, nextBX, nextBY);
        const solidHit = obsTrace.solidHit;
        const glassHits = obsTrace.glassHits;

        let bestEnemy = null;
        let bestEnemyT = Infinity;

        for (let e of enemies) {
            if (e.hp <= 0) continue;
            if (e.podBreakout && e.podBreakout.age < e.podBreakout.breakAt) continue;
            const eScale = e.podScale || 1;
            const baseHitRadius = e.isCerberus ? (44 * eScale) : (e.isDemon ? (40 * eScale) : (22 * eScale));
            const hitThreshold = baseHitRadius + (b.radius ? Math.max(0, b.radius - 3.5) : 0);

            const relX = e.x - segX1;
            const relY = e.y - segY1;
            // 方向/投影约束（消除线段起点圆头误判）：投影不得落在起点后方（仅留 2px 极小容差）
            const proj = segLen > 1e-6 ? (relX * dirX + relY * dirY) : 0;
            if (proj < -2) continue;
            // 垂距预过滤（维持既有判定半径不变）
            const perpDist = segLen > 1e-6 ? Math.abs(relX * dirY - relY * dirX) : Math.hypot(relX, relY);
            if (perpDist >= hitThreshold) continue;
            // 首帧贴脸方向约束：敌人在起点附近时必须在枪口朝向前方（cosθ >= 0.5，即 ±60° 内），侧面与侧后方不命中
            if (isFirstStep) {
                const distStart = Math.hypot(relX, relY);
                if (distStart > 2 && proj < distStart * 0.5) continue;
            }

            const tRaw = segLenSq > 1e-8 ? (relX * segDx + relY * segDy) / segLenSq : 0;
            const tClosest = Math.max(0, Math.min(1, tRaw));
            const cx = segX1 + tClosest * segDx;
            const cy = segY1 + tClosest * segDy;
            const dSq = (e.x - cx) * (e.x - cx) + (e.y - cy) * (e.y - cy);
            if (dSq >= hitThreshold * hitThreshold) continue;

            const chordHalf = Math.sqrt(Math.max(0, hitThreshold * hitThreshold - dSq));
            const tEntry = segLen > 1e-6 ? Math.max(0, tClosest - chordHalf / segLen) : 0;

            if (solidHit) {
                const bypassAutopsyTable = !!(e.autopsyBreakout && solidHit.obs && solidHit.obs.autopsyTableId === e.autopsyBreakout.tableId);
                if (!bypassAutopsyTable) {
                    if (tEntry > solidHit.t) continue;
                    // 防止敌人站在墙后、圆形受击圈伸出薄墙外侧被隔墙命中
                    if (tClosest > solidHit.t && getLineObstacleEntryParam(segX1, segY1, e.x, e.y, solidHit.obs) <= 1) {
                        continue;
                    }
                }
            }

            if (tEntry < bestEnemyT) {
                bestEnemyT = tEntry;
                bestEnemy = e;
            }
        }

        const eventT = bestEnemy ? bestEnemyT : (solidHit ? solidHit.t : 1);
        for (let gIdx = 0; gIdx < glassHits.length; gIdx++) {
            const gh = glassHits[gIdx];
            if (gh.t > eventT) break;
            // 玻璃属性规范：无论何种子弹，穿透玻璃（包括餐车玻璃隔断与VIP玻璃自动门）均穿透并衰减伤害，不分穿透特性子弹
            b.damage = Math.max(4, b.damage * 0.7);
            createExplosion(segX1 + segDx * gh.t, segY1 + segDy * gh.t, 4, '#00CCFF');
        }

        if (bestEnemy) {
            const e = bestEnemy;
            const stepLen = Math.hypot(b.vx, b.vy);
            b.traveled += stepLen * Math.min(1, bestEnemyT);
            let effectiveDamage = b.damage;
            if (b.isShotgunSlug) {
                const distRatio = Math.min(1, b.traveled / (b.maxRange || 680));
                // 霰弹重弹头随射程衰减极少 (仅 15% 衰减)，保持近距离高杀伤且远程依然具备充沛压制力
                effectiveDamage = Math.max(38, Math.round((b.baseDamage || b.damage) * (1 - distRatio * 0.15)));
            }
            const isObsSeesPlayer = (e.isObserver || e.isJammer) && inBlindZone(player.x, player.y) && (function() {
                const pdx = player.x - e.x, pdy = player.y - e.y;
                const dist = Math.hypot(pdx, pdy);
                if (dist < 110) {
                    const angleToPlayer = Math.atan2(pdy, pdx);
                    let diff = angleToPlayer - e.angle;
                    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
                    return Math.abs(diff) < (Math.PI / 12) && canSee(e.x, e.y, player.x, player.y) && !isLineBlockedByVision(e.x, e.y, player.x, player.y);
                }
                return false;
            })();

            // 灵魂汲取特技（2026-11-01 地狱改造）：命中不再直接回血，只做视觉+标记；
            // 回血改为击杀后按敌人强度缓慢补给（见 applyDamageToEnemy 击杀分支）
            if (b.isSoulSiphon && currentWeapon && currentWeapon.id === WEAPONS.SOUL_SIPHON.id) {
                createExplosion(e.x, e.y, 8, '#f43f5e');
                particles.push({
                    x: e.x, y: e.y,
                    vx: (player.x - e.x) * 0.08,
                    vy: (player.y - e.y) * 0.08,
                    life: 16, maxLife: 16,
                    color: '#fb7185',
                    isSoulStreamer: true
                });
                e.killedBySoulSiphon = true;
            }

            if (inBlindZone(e.x, e.y) && !isObsSeesPlayer) {
                e.pendingDamage += effectiveDamage;
                // 2026-11-07 地狱任务修复：推迟伤害若由灵魂汲取在祭坛区内造成，记下标记；
                // 结算时敌人可能已走出祭坛（恶魔在盲区内仍会游走），按造成伤害时的位置判定才合理
                if (b.isSoulSiphon && currentWeapon && currentWeapon.id === WEAPONS.SOUL_SIPHON.id && isInAltarArea(e.x, e.y)) {
                    e.pendingDamageInAltar = true;
                }
            } else {
                applyDamageToEnemy(e, effectiveDamage, !!b.isSoulSiphon);
                e.hitTimer = 6;
                if (b.isSoulSiphon && currentWeapon && currentWeapon.id === WEAPONS.SOUL_SIPHON.id) {
                    if (e.hp <= 0) {
                        player.demonPactStacks = Math.min((player.demonPactStacks || 0) + 1, 5);
                        player.demonPactTimer = 600;
                        if (typeof addLog === 'function') {
                            addLog(`😈 恶魔血祭! 层数: ${player.demonPactStacks}/5 (移速+${player.demonPactStacks * 10}%, 攻击+${player.demonPactStacks * 15}%)`);
                        }
                    }
                }
                // Resolve existing pendingDamage immediately since we are doing real-time damage now!
                if (e.pendingDamage > 0) {
                    applyDamageToEnemy(e, e.pendingDamage);
                    e.pendingDamage = 0;
                    e.pendingDamageInAltar = false;
                    createExplosion(e.x, e.y, 20);
                }
                if (inBlindZone(player.x, player.y) && !e.isObserver && !e.isJammer) {
                    e.confusedTimer = 80;
                } else {
                    e.alert = true; e.alertCooldown = 300;
                }
            }
            playerBullets.splice(i, 1); continue;
        }

        if (solidHit) {
            const wallX = segX1 + segDx * solidHit.t;
            const wallY = segY1 + segDy * solidHit.t;
            const podHit = findWestPentaPodBulletHit(b, nextBX, nextBY, solidHit.obs, segX1, segY1);
            if (podHit && typeof window.damageWestPentaPod === 'function') {
                const dmgRes = window.damageWestPentaPod(podHit.bay.idx, b.damage, podHit.lx, podHit.ly, podHit.cx, podHit.cy);
                if (dmgRes && dmgRes.hit) {
                    spawnWestPentaPodImpactParticles(podHit, dmgRes);
                    if (dmgRes.justBroke) {
                        spawnWestPentaPodBreakoutCreature(podHit, dmgRes);
                    }
                    playerBullets.splice(i, 1); continue;
                }
            }
            const autopsyHit = findWestAutopsyTableBulletHit(b, nextBX, nextBY, solidHit.obs, segX1, segY1);
            if (autopsyHit && typeof window.damageWestAutopsyTable === 'function') {
                const dmgRes = window.damageWestAutopsyTable(autopsyHit.tableId, b.damage, autopsyHit.lx, autopsyHit.ly);
                if (dmgRes && dmgRes.hit) {
                    spawnWestAutopsyHitParticles(autopsyHit, dmgRes);
                    if (dmgRes.justFreed) {
                        spawnWestAutopsyBreakoutZombie(autopsyHit, dmgRes);
                    }
                    playerBullets.splice(i, 1); continue;
                }
            }
            // 2026-11-09：子弹被掩体挡住时留一个小命中火花（此前非玻璃墙体没有任何击中效果，子弹直接消失）
            createExplosion(wallX, wallY, 4, '#FFCC66');
            playerBullets.splice(i, 1); continue;
        }

        b.x = nextBX; b.y = nextBY;
        b.traveled += Math.hypot(b.vx, b.vy);

        const bounds = getLevelBounds();
        if (b.traveled >= b.maxRange || b.x < bounds.minX - 100 || b.x > bounds.maxX + 100 || b.y < bounds.minY - 100 || b.y > bounds.maxY + 100) {
            playerBullets.splice(i, 1); continue;
        }
    }

    updateLevel0MagicWeapons();

    for (let i = enemyBullets.length - 1; i >= 0; i--) {
        let eb = enemyBullets[i];
        let nextEBX = eb.x + eb.vx;
        let nextEBY = eb.y + eb.vy;

        let hitObs = checkLineObstacleIntersection(eb.x, eb.y, nextEBX, nextEBY);
        if (hitObs) {
            if (hitObs.type === 'glass') {
                // 敌军子弹穿透玻璃同样衰减伤害并继续飞行
                if (eb.damageMultiplier === undefined) eb.damageMultiplier = 1.0;
                eb.damageMultiplier *= 0.7;
                createExplosion(nextEBX, nextEBY, 3, '#00CCFF');
                eb.x = nextEBX; eb.y = nextEBY;
            } else {
                // 2026-11-09：敌弹被掩体挡住时同样留一个小命中火花
                createExplosion(nextEBX, nextEBY, 4, '#FFCC66');
                enemyBullets.splice(i, 1); continue;
            }
        } else {
            eb.x = nextEBX; eb.y = nextEBY;
        }

        const bounds = getLevelBounds();
        if (eb.x < bounds.minX - 100 || eb.x > bounds.maxX + 100 || eb.y < bounds.minY - 100 || eb.y > bounds.maxY + 100) {
            enemyBullets.splice(i, 1); continue;
        }
        if (Math.hypot(eb.x - player.x, eb.y - player.y) < 22) {
            // V10：检查模式下敌弹仍会命中处于敌方盲区内的玩家（以便测试盲区伤害累积）；盲区外仍无敌（敌弹直接消失）
            const inEnemyBlind = (typeof inJammerBlindZone === 'function') ? inJammerBlindZone(player.x, player.y).inZone : false;
            if (isInspectMode() && !inEnemyBlind) { enemyBullets.splice(i, 1); continue; }
            if (typeof soundManager !== 'undefined') soundManager.playHit();
            player.lastHitTimer = 180; // set 3 second delay on regeneration
            const dmgMult = (eb.damageMultiplier !== undefined) ? eb.damageMultiplier : 1.0;
            const isLvl0 = (typeof getCurrentLevelId === 'function' && getCurrentLevelId() === 'level0_test');
            // V11：玩家在敌方盲区内被击中时，伤害累积、不立即扣血（PENDING 计数显示），出盲区一并清算（恢复 V8 机制；V10 改即时扣是误读——用户要的是可测试的累积+清算）
            if (eb.isHellfire) {
                createExplosion(eb.x, eb.y, 16, '#ff2200');
                // 2026-11-01：L0 伤害再下调（35→22，15→9），贴近普通关
                const shieldDmg = isLvl0 ? 22 : 20;
                const hpDmg = isLvl0 ? 9 : 8;
                if (inEnemyBlind) {
                    if (player.shield > 0) {
                        player.pendingBlindShieldDamage = (player.pendingBlindShieldDamage || 0) + shieldDmg * dmgMult;
                        player.pendingBlindDamage = (player.pendingBlindDamage || 0) + hpDmg * dmgMult;
                    } else {
                        player.pendingBlindDamage = (player.pendingBlindDamage || 0) + (shieldDmg + 5) * dmgMult;
                    }
                } else if (player.shield > 0) {
                    player.shield = Math.max(0, player.shield - shieldDmg * dmgMult);
                    applyPlayerHpDamage(hpDmg * dmgMult);
                } else {
                    applyPlayerHpDamage((shieldDmg + 5) * dmgMult);
                }
                addLog(eb.isEnragedPod ? "🔥 遭到了暴怒恶魔地狱火球的重爆灼烧！" : "🔥 遭到了恶魔地狱火球的重爆灼烧！");
            } else if (player.shield > 0) {
                const isPlayerInPool = cachedIsPlayerInPool;
                const shieldLoss = (isPlayerInPool ? 15 * 1.5 : 15) * dmgMult;
                if (inEnemyBlind) {
                    player.pendingBlindShieldDamage = (player.pendingBlindShieldDamage || 0) + shieldLoss;
                    player.pendingBlindDamage = (player.pendingBlindDamage || 0) + 3 * dmgMult;
                } else {
                    player.shield = Math.max(0, player.shield - shieldLoss);
                    applyPlayerHpDamage(3 * dmgMult);
                }
                createExplosion(eb.x, eb.y, 6, '#00CCFF');
            } else {
                if (inEnemyBlind) {
                    player.pendingBlindDamage = (player.pendingBlindDamage || 0) + 12 * dmgMult;
                } else {
                    applyPlayerHpDamage(12 * dmgMult);
                }
                createExplosion(eb.x, eb.y, 6, '#FF3344');
            }
            enemyBullets.splice(i, 1);
            // V10：检查模式下血减完自动回满不死（以便测试盲区伤害）；非检查模式正常 Game Over
            if (player.hp <= 0) {
                if (isInspectMode()) {
                    player.hp = player.maxHp;
                    player.shield = player.maxShield;
                    player.lastHitTimer = 180;
                    if (typeof addLog === 'function') addLog('🛡️ 检查模式：血量回满（测试用，不死）');
                } else {
                    triggerGameOver(false); return;
                }
            }
        }
    }
    
    let anyCameraDetecting = false;
    const _camLevelId = (typeof getCurrentLevelId === 'function') ? getCurrentLevelId() : '';
    const _playerInL8Corridor = ((_camLevelId === 'level7_test' || _camLevelId === 'level7_lab') && typeof player !== 'undefined' && player) ? !!(
        (typeof getPlayerL8Corridor === 'function' && getPlayerL8Corridor()) ||
        (typeof props !== 'undefined' && Array.isArray(props) && typeof l8PointInPoly2D === 'function' && props.some(p =>
            p && p.type === 'buffer_corridor_system' && (
                (p.floorWorldPoly && l8PointInPoly2D(player.x, player.y, p.floorWorldPoly)) ||
                (p.thresholdWorldPoly && l8PointInPoly2D(player.x, player.y, p.thresholdWorldPoly))
            )
        ))
    ) : false;
    const activeCams = Array.isArray(cameras) ? cameras.slice() : [];
    activeCams.forEach(cam => {
        if (!cam || typeof cam !== 'object') return;
        if (typeof cam.x !== 'number' || isNaN(cam.x) || typeof cam.y !== 'number' || isNaN(cam.y)) return;
        if (cam.baseAngle === undefined || isNaN(cam.baseAngle)) cam.baseAngle = 0;
        if (cam.sweepSpeed === undefined || isNaN(cam.sweepSpeed)) cam.sweepSpeed = 0.015;
        if (cam.sweepRange === undefined || isNaN(cam.sweepRange)) cam.sweepRange = Math.PI / 4;
        if (cam.sweepTimer === undefined || isNaN(cam.sweepTimer)) cam.sweepTimer = 0;
        if (cam.currentAngle === undefined || isNaN(cam.currentAngle)) cam.currentAngle = cam.baseAngle;

        if (cam.type === 'infernal_eye' || (cam.sweepRange && cam.sweepRange >= Math.PI * 1.9)) {
            // 360度单向匀速旋转：以恒定角速度平滑推进，彻底消除正弦波极值造成的忽慢忽快
            cam.currentAngle += (cam.sweepSpeed || 0.009);
            if (cam.currentAngle >= Math.PI * 2) cam.currentAngle -= Math.PI * 2;
            if (cam.currentAngle < 0) cam.currentAngle += Math.PI * 2;
        } else {
            cam.sweepTimer += cam.sweepSpeed;
            cam.currentAngle = cam.baseAngle + Math.sin(cam.sweepTimer) * cam.sweepRange;
        }
        
        let inSight = false;
        if (!_playerInL8Corridor && !inBlindZone(player.x, player.y) && player.hp > 0) {
            const pdx = player.x - cam.x;
            const pdy = player.y - cam.y;
            const dist = Math.hypot(pdx, pdy);
            
            const maxRange = cam.fovRange || 320;
            const halfFov = cam.fovAngle ? (cam.fovAngle / 2) : 0.45;
            if (dist < maxRange) {
                const angleToPlayer = Math.atan2(pdy, pdx);
                let diff = angleToPlayer - cam.currentAngle;
                diff = Math.atan2(Math.sin(diff), Math.cos(diff));

                // 2026-11-09 重组 V4：加视线遮挡——墙/桌/L7 家具/闭合门挡住时不报警（之前只看距离+角度，墙后也被扫到就报警）
                // 2026-11-21：摄像头视野改成不受墙/障碍物遮挡——只看距离+角度，删掉 isCameraLineBlocked 视线检查（与视锥画面同步）。
                if (Math.abs(diff) < halfFov) {
                    inSight = true;
                }
            }
        }

        if (inSight) {
            const wasDetecting = cam.detecting;
            cam.detecting = true;
            cam.cooldownTimer = 180;
            const isLvl0 = (typeof currentLevelId !== 'undefined' && currentLevelId === 'level0_test') || (typeof levelManager !== 'undefined' && levelManager.getCurrentLevel && levelManager.getCurrentLevel().id === 'level0_test');
            if (isLvl0) {
                let sectorZh = "寒冰狱前哨", sectorEn = "FROZEN COCYTUS";
                if (cam.x > 1700) { sectorZh = "深渊祭坛要塞"; sectorEn = "ABYSSAL SANCTUM"; }
                else if (cam.x > 850) { sectorZh = "焦热熔岩走廊"; sectorEn = "MOLTEN CORRIDOR"; }
                const customZh = `🚨 [区域警报: ${sectorZh} - ${cam.label || '警戒装置'}] 发现入侵！🚨`;
                const customEn = `🚨 [SECTOR ALARM: ${sectorEn} - ${cam.type || 'WATCHER'}] INTRUDER SPOTTED! 🚨`;
                triggerGlobalAlarm(cam.x, cam.y, customZh, customEn);
            } else {
                triggerGlobalAlarm(cam.x, cam.y);
            }
            if (!wasDetecting) {
                if (cam.type === 'soul_lantern') {
                    if (typeof addLog === 'function') addLog("👻 误入幽冥噬魂魂灯冷光！深渊怨灵尖啸拉响全域警报！");
                    createExplosion(cam.x, cam.y, 14, '#38bdf8');
                } else if (cam.type === 'gargoyle_sentinel') {
                    if (typeof addLog === 'function') addLog("🗿 触发狱火石像鬼烈焰凝视！恶魔雕像吐出火柱全图戒备！");
                    createExplosion(cam.x, cam.y, 18, '#f97316');
                } else if (cam.type === 'infernal_eye') {
                    if (typeof addLog === 'function') addLog("👁️ 暴露在深渊全视魔眼之下！远古邪神之瞳怒视，全图恶魔狂暴！");
                    createExplosion(cam.x, cam.y, 22, '#f43f5e');
                } else {
                    if (typeof addLog === 'function') addLog("监控警报触发！所有区域戒备！");
                }
            }
        } else {
            if (cam.cooldownTimer > 0) {
                cam.cooldownTimer--;
            } else {
                cam.detecting = false;
            }
        }

        if (cam.detecting) anyCameraDetecting = true;
    });

    const isLvl0Game = (typeof currentLevelId !== 'undefined' && currentLevelId === 'level0_test') || (typeof levelManager !== 'undefined' && levelManager.getCurrentLevel && levelManager.getCurrentLevel().id === 'level0_test');
    if (isLvl0Game) {
        let anySectorActive = false;
        if (window.level0ActiveSectorAlarms) {
            for (let s in window.level0ActiveSectorAlarms) {
                if (window.level0ActiveSectorAlarms[s] > 0) {
                    window.level0ActiveSectorAlarms[s]--;
                    anySectorActive = true;
                }
            }
        }
        if (!anyCameraDetecting && !anySectorActive && gateAlarmCooldown <= 0) {
            const banner = document.getElementById('alarm-banner');
            if (banner) banner.style.display = 'none';
            if (typeof soundManager !== 'undefined') soundManager.stopAlarm();
        }
    } else {
        if (!anyCameraDetecting && gateAlarmCooldown <= 0) {
            const banner = document.getElementById('alarm-banner');
            if (banner) banner.style.display = 'none';
            if (typeof soundManager !== 'undefined') {
                soundManager.stopAlarm();
            }
        }
    }
    
    // 敌人相互推挤防重叠卡死机制 (Enemy Mutual Separation & Unstick Pass)
    const aliveEnemies = enemies.filter(e => e.hp > 0);
    for (let i = 0; i < aliveEnemies.length; i++) {
        const e1 = aliveEnemies[i];
        if (e1.podBreakout || e1.autopsyBreakout) continue;
        const s1 = e1.podScale || 1;
        for (let j = i + 1; j < aliveEnemies.length; j++) {
            const e2 = aliveEnemies[j];
            if (e2.podBreakout || e2.autopsyBreakout) continue;
            const s2 = e2.podScale || 1;
            const edx = e2.x - e1.x;
            const edy = e2.y - e1.y;
            const edist = Math.hypot(edx, edy);
            const minDist = 28 * ((s1 + s2) * 0.5); // 敌人体型物理间距
            if (edist < minDist && edist > 0.001) {
                // 柔性流体斥力防重叠：限制单帧最大位移 (<= 0.35px)，彻底根除因硬碰撞回弹导致的剧烈抽搐抖动
                const push = Math.min(0.35, (minDist - edist) * 0.08);
                const nx = edx / edist;
                const ny = edy / edist;
                
                const e1x = e1.x - nx * push;
                const e1y = e1.y - ny * push;
                if (!checkEnemyWallCollision(e1x, e1y, 14 * s1)) {
                    e1.x = e1x;
                    e1.y = e1y;
                }

                const e2x = e2.x + nx * push;
                const e2y = e2.y + ny * push;
                if (!checkEnemyWallCollision(e2x, e2y, 14 * s2)) {
                    e2.x = e2x;
                    e2.y = e2y;
                }
            }
        }
    }

    let aliveCount = 0;
    // 2026-11-29：列车关 aliveCount 每帧只算一次（原在敌人循环内每敌 filter，O(n²)）
    let __aliveCountCache = null;
    // 2026-11-29：循环内重复小调用提到循环外（每敌每帧 → 每帧一次；关卡与警报横幅在循环内不变。
    // getPlayerEffectiveFOV 不提：循环内会关 jammerBlindActive，提了会让后算的敌人用旧视野）
    const __updLevelId = (typeof getCurrentLevelId === 'function') ? getCurrentLevelId() : '';
    const __updAlarmBannerEl = document.getElementById('alarm-banner');
    const l8PlayerCorridor = (__updLevelId === 'level7_test' || __updLevelId === 'level7_lab') ? getPlayerL8Corridor() : null;
    const l8PlayerInCorridor = !!l8PlayerCorridor;
    const l8PlayerSide = ((__updLevelId === 'level7_test' || __updLevelId === 'level7_lab') && !l8PlayerInCorridor) ? getL8RoomSide(player.x, player.y) : null;
    const activeEnemiesUpdate = Array.isArray(enemies) ? enemies : [];
    activeEnemiesUpdate.forEach(e => {
        if (!e || typeof e !== 'object' || typeof e.hp !== 'number') return;
        if (e.hp <= 0) {
            if (e.podBreakout && !e.podBreakout.burstTriggered) {
                e.podBreakout.burstTriggered = true;
                if (e.podBreakout.bay) {
                    e.podBreakout.bay.breaching = false;
                    e.podBreakout.bay.breachT = 1;
                    e.podBreakout.bay.broken = true;
                }
                triggerPodBreakoutBurst(e.podBreakout);
            }
            if (e.autopsyBreakout) e.autopsyBreakout = null;
            if (typeof e.deathAlpha === 'number' && e.deathAlpha > 0) e.deathAlpha -= 0.08;
            return;
        }
        aliveCount++;
        const eScale = e.podScale || 1;
        const eRadius = Math.max(10, 16 * eScale);
        if (!e.podBreakout && !e.autopsyBreakout) ensureEntityInBounds(e, eRadius);
        if (e.hitTimer > 0) e.hitTimer -= ff;
        if (e.flashTimer > 0) e.flashTimer -= ff;
        if (e.shootCooldown > 0) e.shootCooldown -= ff;
        if (e.spawnGraceTimer > 0) e.spawnGraceTimer -= ff;

        // 2026-11-07 地狱关弹窗阶段敌人保持绝对静止，不靠近玩家也不攻击
        const isLvl0Game = __updLevelId === 'level0_test';
        if (isLvl0Game && ((window.__hellState && !window.__hellState.active) || document.getElementById('hell-choice-popup'))) {
            e.alert = false;
            e.alertCooldown = 0;
            return;
        }

        // 盲区推迟伤害结算校验：若盲区不处于激活状态，或敌人已离开盲区，立即重挫并结算推迟伤害！
        if (e.pendingDamage > 0) {
            if (!blindActive || !inBlindZone(e.x, e.y)) {
                applyDamageToEnemy(e, e.pendingDamage);
                e.pendingDamage = 0;
                e.pendingDamageInAltar = false;
                e.hitTimer = 8;
                createExplosion(e.x, e.y, 20, e.isDemon ? '#ff2200' : '#f43f5e');
                e.alert = true;
                e.alertCooldown = 300;
            }
        }

        if (e.podBreakout) {
            updatePodBreakoutEnemy(e, ff, ff / 60);
            return;
        }
        if (e.autopsyBreakout) {
            updateAutopsyBreakoutEnemy(e, ff, ff / 60);
            return;
        }
        if (e.isEnragedPod) {
            updateEnragedPodEffects(e, ff, ff / 60);
        }

        const enemyInPool = isEntityInPool(e.x, e.y);
        const enemyInIce = isEntityInIceLake(e.x, e.y, 16);
        const enemyInLava = isEntityInLava(e.x, e.y, 16);
        const playerInIce = isEntityInIceLake(player.x, player.y, 16);

        const pdx = player.x - e.x, pdy = player.y - e.y;
        const distToPlayer = Math.hypot(pdx, pdy) || 1;
        const dist = distToPlayer;

        // 干扰者 (Jammer) 与 L7 特种兵盲区技能维护循环：
        // 规则：登场不默认开启，受到攻击时发动，或被玩家近身 (距离 < 200) 时发动；冷却结束后不自动开启
        // V7：特种兵只在近身时诱捕触发（无受击/开场触发），颜色走翡翠
        if ((e.isJammer || e.isSpecial) && e.hp > 0) {
            const blindEndColor = e.isSpecial ? '#10b981' : '#C084FC';
            if (e.jammerBlindActive) {
                e.jammerBlindDuration = (e.jammerBlindDuration || 540) - 1;
                // V9：玩家脱离盲区即关闭（不必等 9 秒耗完；干扰者与特种兵通用）；玩家在盲区内时敌人保持警觉（进追击分支，不在圈内乱转）
                const bzx = (typeof e.jammerZoneX === 'number') ? e.jammerZoneX : e.x;
                const bzy = (typeof e.jammerZoneY === 'number') ? e.jammerZoneY : e.y;
                const playerInBlindNow = Math.hypot(player.x - bzx, player.y - bzy) <= (e.jammerBlindRadius || 130);
                if (playerInBlindNow) {
                    e.alert = true;
                    e.alertCooldown = Math.max(e.alertCooldown || 0, 120);
                }
                if (e.jammerBlindDuration <= 0 || !playerInBlindNow) {
                    e.jammerBlindActive = false;
                    e.jammerBlindCooldown = 360; // 冷却 6 秒
                    if (typeof createExplosion === 'function') {
                        createExplosion(e.jammerZoneX || e.x, e.jammerZoneY || e.y, 14, blindEndColor);
                    }
                }
            } else {
                if (e.jammerBlindCooldown > 0) {
                    e.jammerBlindCooldown--;
                }
                // 近身诱敌标准：玩家进入极近搏击/近身刺杀距离 (dist <= 85px) 时瞬间引爆盲区！
                const distToPlayerNow = Math.hypot(player.x - e.x, player.y - e.y);
                if (e.jammerBlindCooldown <= 0 && distToPlayerNow <= 85) {
                    if (e.isSpecial && typeof triggerSpecialBlind === 'function') {
                        triggerSpecialBlind(e, 'proximity');
                    } else if (e.isJammer && typeof triggerJammerBlind === 'function') {
                        triggerJammerBlind(e, 'proximity');
                    }
                }
            }
        }

        const inZone = inBlindZone(e.x, e.y);
        const jammerCheck = inJammerBlindZone(e.x, e.y);
        const inJammerZone = jammerCheck.inZone;

        // 地狱三头犬专有技能冷却与身尾反击判定
        if (e.isCerberus && e.hp > 0) {
            if (e.pounceCooldown > 0) e.pounceCooldown -= ff;
            if (e.tailCooldown > 0) e.tailCooldown -= ff;
            if (e.tailLashAnim > 0) e.tailLashAnim -= ff;
            if (e.meleeCooldown > 0) e.meleeCooldown -= ff;

            // 身后接近反击机制：如果玩家从身后接近 (rear ~140度扇形，距离 < 88px * eScale)，先受其龙尾抽击并定身
            const angleToPlayer = Math.atan2(pdy, pdx);
            let rearDiff = Math.abs(Math.atan2(Math.sin(angleToPlayer - e.angle), Math.cos(angleToPlayer - e.angle)));
            if (!isLabCreaturePassivePatrol(e) && rearDiff > 1.85 && distToPlayer < 88 * eScale && (e.tailCooldown || 0) <= 0 && e.spawnGraceTimer <= 0) {
                e.tailCooldown = 130;
                e.tailLashAnim = 25; // 触发尾部抽打甩击动画
                const tailDmg = 16;  // 伤害稍低，保证容错
                if (player.shield > 0) {
                    player.shield = Math.max(0, player.shield - 12);
                    applyPlayerHpDamage(4);
                } else {
                    applyPlayerHpDamage(tailDmg);
                }
                player.lastHitTimer = 180;
                player.rootTimer = 55; // 定身约 0.9 秒！

                if (typeof soundManager !== 'undefined') soundManager.playExplosion();
                if (typeof window.__juiceAddTrauma === 'function') window.__juiceAddTrauma(0.3);
                createExplosion(player.x, player.y, 22, '#dc2626'); // 龙尾地狱血棘爆裂
                createExplosion(player.x, player.y, 16, '#ea580c'); // 熔岩余烬锁链束缚
                if (typeof addLog === 'function') {
                    addLog(e.isEnragedPod
                        ? "⚠️ 踏入暴怒地狱三头犬后方！遭受龙尾毒蛇骨刺反手暴抽，陷入熔火锁链定身 1 秒！"
                        : "⚠️ 踏入地狱三头犬后方！遭受龙尾毒蛇骨刺反手暴抽，陷入熔火锁链定身 1 秒！");
                }

                // 受到尾部攻击后，三头犬立刻转身快速近身扑咬！
                e.angle = angleToPlayer;
                e.alert = true;
                e.alertCooldown = 350;
                e.isPouncing = true;
                e.pounceTimer = e.isEnragedPod ? 26 : 24;
                e.pounceCooldown = e.isEnragedPod ? 60 : 90;

                if (player.hp <= 0) {
                    if (isInspectMode()) {
                        player.hp = player.maxHp;
                        player.shield = player.maxShield;
                        player.lastHitTimer = 180;
                        if (typeof addLog === 'function') addLog('🛡️ 检查模式：血量回满（测试用，不死）');
                    } else {
                        triggerGameOver(false); return;
                    }
                }
            }
        }

        // 地狱熔岩阵定身：被熔岩阵命中的敌人短暂无法移动（2026-11-01 地狱隐藏关改造）
        if (e.rootTimer > 0) {
            e.rootTimer--;
            return;
        }

        // 普通敌人 (非 Observer，非 Jammer，非 Cerberus，非 Demon，非 Special)：
        // 误入玩家盲区 OR 误入干扰者盲区 -> 被定住并缓慢迷茫游走
        // 注意：干扰者自身 (e.isJammer)、三头犬 (e.isCerberus)、恶魔 (e.isDemon) 不受迷茫定身限制！
        // 2026-11-02：恶魔不再被定住，只减视野+减速（用户要求）
        // V8：特种兵也不被定住——它在自己的盲区内自由移动（正常移动，非瞬移；不必一直处于盲区中心），与干扰者同理（之前误把它当普通敌人定住了）
        if ((inZone || inJammerZone) && !e.isObserver && !e.isJammer && !e.isCerberus && !e.isDemon && !e.isSpecial) {
            if (Math.random() < 0.1) e.confusedAngle = e.angle + (Math.random() - 0.5) * 2.2;
            e.angle += (e.confusedAngle - e.angle) * 0.12;
            // 盲区定住/减速并缓慢迷茫游走
            // 2026-11-07：普通敌人盲区内改为极为缓慢（0.35 -> 0.12，约正常巡逻速度 1/10）
            let slowSpeed = 0.12;
            if (enemyInIce) slowSpeed *= 0.5;
            tryMoveEnemy(e, Math.cos(e.angle) * slowSpeed, Math.sin(e.angle) * slowSpeed, 16);
            return;
        }

        if (e.confusedTimer > 0 && !e.isObserver && !e.isJammer && !e.isCerberus) {
            e.confusedTimer--;
            if (Math.random() < 0.12) {
                e.confusedAngle = e.angle + (Math.random() - 0.5) * 2.5;
            }
            if (e.confusedAngle !== undefined) {
                e.angle += (e.confusedAngle - e.angle) * 0.15;
            }
            return;
        }
        
        let _visibleCached = null;
        const checkVisible = () => {
            if (_visibleCached === null) {
                // 2026-11-10 重组 V6：加视线遮挡——canSee 不认 L7 家具，敌人会隔着家具发现/射击玩家；与渲染用同一套视线段
                _visibleCached = canSee(e.x, e.y, player.x, player.y) && !isLineBlockedByVision(e.x, e.y, player.x, player.y);
            }
            return _visibleCached;
        };
        
        const playerInBlind = inBlindZone(player.x, player.y);
        // V7（2026-11-10）：取消检查模式的敌人无视，敌人正常索敌/追击/开火，方便测试新机制；玩家无敌（敌弹直接消失）仍保留，见敌弹命中处。
        let playerIsHidden = (playerInBlind && !e.isObserver && !e.isJammer && !e.isCerberus);

        // 视角度数与观察距离必须与渲染的黄色/红光/紫光战术 FOV 完全一致
        let fovAngle = Math.PI / 3; // 60 度视角扇形
        let fovRange = 260;
        if (e.isCerberus && (inZone || inJammerZone)) {
            // 2026-11-02：三头犬在盲区内视野大幅缩小（之前只有减速）
            fovAngle = Math.PI / 6;
            fovRange = 110;
        } else if (e.isCerberus) {
            fovAngle = Math.PI * 0.72; // 三头犬三首拥有 130 度宽广猎杀全景视锥
            fovRange = 290;
        } else if (e.isObserver && (playerInBlind || inJammerZone || inZone)) {
            fovAngle = Math.PI / 6; // 30 度受限视角
            fovRange = 110;
        } else if (e.isJammer && (playerInBlind || inZone)) {
            fovAngle = Math.PI / 6; // 30 度受限视角
            fovRange = 110;
        } else if (e.isDemon && (inZone || inJammerZone)) {
            // 2026-11-02：恶魔在盲区内视野大幅缩小，但仍能发现/攻击进入视野的玩家
            fovAngle = Math.PI / 6;
            fovRange = 110;
        }

        let inEnemyFOV = false;
        if (distToPlayer <= fovRange) {
            const angleToPlayer = Math.atan2(pdy, pdx);
            let diff = angleToPlayer - e.angle;
            diff = Math.atan2(Math.sin(diff), Math.cos(diff));
            // 处于视锥扇形区域内、或极近距离(<32px)、或三头犬地狱嗅觉感知范围(<140px)
            if (Math.abs(diff) <= fovAngle / 2 || distToPlayer < 32 || (e.isCerberus && distToPlayer < 140)) {
                inEnemyFOV = true;
            }
        }

        if (((e.isObserver || e.isJammer) && (playerInBlind || inZone)) || (e.isObserver && inJammerZone)) {
            playerIsHidden = !inEnemyFOV;
        }
        if (e.isDemon && (inZone || inJammerZone)) {
            // 2026-11-02：恶魔在盲区内，玩家进入其缩小视野仍会被发现
            playerIsHidden = !inEnemyFOV;
        }
        if (e.isCerberus) {
            // 三头犬无视盲区对视线的干扰，地狱嗅觉与三首警觉直感始终看破隐蔽
            playerIsHidden = false;
        }

        const isTrainLvl = (typeof currentLevelId !== 'undefined' && currentLevelId === 'level6_train');
        const isGlobalAlarmActive = __updAlarmBannerEl && __updAlarmBannerEl.style.display !== 'none';

        let l8InCorridorObj = null;
        let l8InActiveTubeRun = false;
        let l8EnemyRoom = null;
        if (__updLevelId === 'level7_test' || __updLevelId === 'level7_lab') {
            l8InCorridorObj = getL8CorridorAtPoint(e.x, e.y);
            if (e.corridorRun && e.corridorRun.stepIndex >= 1 && l8InCorridorObj && l8InCorridorObj.id === e.corridorRun.corridorId) {
                e.corridorRun.enteredTube = true;
            }
            l8InActiveTubeRun = !!(e.corridorRun && e.corridorRun.enteredTube);
            l8EnemyRoom = e.currentRoom || e.homeRoom || (e.isWhite ? 'west' : 'central');
        }

        // 敌人未戒备时，只有当玩家【进入视锥扇形】且【未隐藏】且【无障碍物阻挡】时，才会触发警报！
        const canDetectPlayer = inEnemyFOV;
        if (!isLabCreaturePassivePatrol(e) && e.spawnGraceTimer <= 0 && canDetectPlayer && !playerIsHidden && checkVisible()) {
            if (!e.alert && typeof soundManager !== 'undefined') soundManager.playAlert();
            e.alert = true;
            e.alertCooldown = 400; 
        }
        
        const isLvl0Enemy = (typeof currentLevelId !== 'undefined' && currentLevelId === 'level0_test') || (typeof levelManager !== 'undefined' && levelManager.getCurrentLevel && levelManager.getCurrentLevel().id === 'level0_test');
        if (isGlobalAlarmActive) {
            if (isLvl0Enemy) {
                const eSec = e.x <= 850 ? 1 : (e.x <= 1700 ? 2 : 3);
                if (window.level0ActiveSectorAlarms && window.level0ActiveSectorAlarms[eSec] > 0) {
                    e.alert = true;
                    e.alertCooldown = 300;
                } else if (e.alert) {
                    if (!checkVisible() || playerIsHidden) {
                        e.alertCooldown--;
                        if (e.alertCooldown <= 0) e.alert = false;
                    }
                }
            } else {
                e.alert = true;
                e.alertCooldown = 300;
            }
        } else if (e.alert) {
            if (e.isEnragedPod) {
                // 培养舱暴怒变体：落地持续锁定玩家、永不脱战
                e.alert = true;
                e.alertCooldown = 400;
            } else if (!checkVisible() || playerIsHidden) {
                e.alertCooldown--;
                if (e.alertCooldown <= 0) {
                    e.alert = false;
                }
            } else {
                e.alertCooldown = 300;
            }
        }

        // L8 通道与跨室隔离：玩家在任一通道管内时，敌人绝不追击；已在通道内的巡逻敌走完全程不掉头；其他敌人留在本房间巡逻
        // 2026-12-09 移植：L7 也走这套
        if (__updLevelId === 'level7_test' || __updLevelId === 'level7_lab') {
            if (l8InActiveTubeRun) {
                e.alert = false;
                e.alertCooldown = 0;
                e.isHoldingDistance = false;
            } else if (l8PlayerInCorridor) {
                e.alert = false;
                e.alertCooldown = 0;
                e.isHoldingDistance = false;
                if (e.corridorRun && !e.corridorRun.enteredTube) {
                    e.corridorRun = null;
                    e.corridorRoomPatrolLeft = Math.max(1, e.corridorRoomPatrolLeft || 0);
                }
                const wp = (typeof waypoints !== 'undefined' && waypoints && e.targetWaypoint !== undefined) ? waypoints[e.targetWaypoint] : null;
                const roomSet = new Set(l8RoomWaypointIndices(l8EnemyRoom));
                if (!wp || !roomSet.has(e.targetWaypoint) || isPointNearAnyL8CorridorMouth(wp.x, wp.y, 100)) {
                    selectNextWaypoint(e);
                    e.waypointPauseTimer = 0;
                }
            } else if (l8PlayerSide && l8EnemyRoom !== l8PlayerSide) {
                e.alert = false;
                e.alertCooldown = 0;
                e.isHoldingDistance = false;
            } else if (e.isEnragedPod) {
                // 玩家同在左房间时立刻保持锁定
                e.alert = true;
                e.alertCooldown = 400;
            }
        }

        // 临时巡逻观察模式：强制清除四种实验生物（僵尸/暴怒 × 恶魔/三头犬）的警戒与攻击状态，直接落入地图巡逻分支
        if (isLabCreaturePassivePatrol(e)) {
            e.alert = false;
            e.alertCooldown = 0;
            e.isHoldingDistance = false;
            e.isPouncing = false;
            e.pounceTimer = 0;
            e.clawLungeTimer = 0;
        }

        let attractedToTrap = null;
        // V9：诱饵陷阱吸引观察者 + 特种兵（之前只吸引观察者；L7/L8 没有观察者，雷形同虚设）
        if (!l8InActiveTubeRun && (e.isObserver || e.isSpecial) && traps.length > 0 && !(e.alert && !playerIsHidden && e.spawnGraceTimer <= 0)) {
            let closestDist = Infinity;
            traps.forEach(t => {
                const d = Math.hypot(t.x - e.x, t.y - e.y);
                if (d < closestDist) {
                    closestDist = d;
                    attractedToTrap = t;
                }
            });
        }

        if (attractedToTrap) {
            const tdx = attractedToTrap.x - e.x, tdy = attractedToTrap.y - e.y;
            const d = Math.hypot(tdx, tdy);
            if (d < 16) {
                // Trigger trap explosion and instant kill!
                // V10：布雷击杀爆裂统一为橙色（与爆炸/布雷同色 #FF6600；之前是红 #FF3300）
                createExplosion(attractedToTrap.x, attractedToTrap.y, 25, '#FF6600');
                if (typeof soundManager !== 'undefined') {
                    soundManager.playExplosion();
                }
                // 诱饵陷阱爆炸也加震屏，与音效同步（2026-11-02）
                if (typeof window.__juiceAddTrauma === 'function') { window.__juiceAddTrauma(0.3); }
                applyDamageToEnemy(e, e.maxHp + 100);
                
                const tIndex = traps.indexOf(attractedToTrap);
                if (tIndex > -1) traps.splice(tIndex, 1);
                // V23：L7/L8 没有观察者——诱饵陷阱只吸引特种兵，击杀日志绝不出现“观察者”；其他关卡（观察者真实存在）保持观察者文案
                const isL78TrapKill = (__updLevelId === 'level7_lab' || __updLevelId === 'level7_test');
                addLog(e.isSpecial ? "特种兵已被诱饵陷阱消灭" : (isL78TrapKill ? "西装特工已被诱饵陷阱消灭" : "观察者已被诱饵陷阱消灭"));
            } else {
                const moveAngle = Math.atan2(tdy, tdx);
                
                let speed = e.patrolSpeed * 1.3;
                if (playerInBlind) speed = 0.55;
                if (enemyInPool) speed *= 0.5;
                
                const oldX = e.x, oldY = e.y;
                let moved = tryMoveEnemy(e, Math.cos(moveAngle) * speed, Math.sin(moveAngle) * speed, 16);
                const movedDist = Math.hypot(e.x - oldX, e.y - oldY);
                if (movedDist > 0.15) {
                    const actualMoveAngle = Math.atan2(e.y - oldY, e.x - oldX);
                    e.angle = turnAngleTowards(e.angle, actualMoveAngle, 0.15);
                    e.walkCycle += 0.12;
                }
                adjustEnemyFacingToAvoidWalls(e);
            }
        } else if (e.alert && !playerIsHidden && e.spawnGraceTimer <= 0) {
            let steerTargetX = player.x;
            let steerTargetY = player.y;

            // V7：L7/L8 敌人追击更快——特殊 1.9、特工 1.8（原 1.5）
            let moveSpeed = e.isDemon ? 2.6 : (e.isSpecial ? 1.9 : (e.isSuited ? 1.8 : 1.5));
            if (e.isCerberus) {
                moveSpeed = 2.95; // 三头犬猎杀追击移速
            }
            if (e.speedMult && e.speedMult !== 1) moveSpeed *= e.speedMult;
            if (((e.isObserver || e.isJammer) && playerInBlind) || (e.isObserver && inJammerZone)) moveSpeed = 0.5;
            if (e.isCerberus && (playerInBlind || inZone || inJammerZone)) {
                // 2026-11-01：减速 50%→70%，盲区内真正慢下来 (2.95→0.89)
                moveSpeed *= 0.30;
            }
            if (e.isDemon && (inZone || inJammerZone)) {
                // 2026-11-02：恶魔在盲区内减速（不再被定住，改用减速+缩视野）
                moveSpeed *= 0.30;
            }
            if (enemyInPool) moveSpeed *= 0.5;

            // 地狱三头犬爆发扑咬与冲刺冲锋 (Cerberus Sudden Pounce Rush)
            if (e.isCerberus) {
                const pounceMaxDist = e.isEnragedPod ? 275 : 230;
                const pounceMinDist = e.isEnragedPod ? 48 : 60;
                // 离玩家近到一定地步会突然加速近身；暴怒三头犬扑击更积极、冷却更短
                if (distToPlayer < pounceMaxDist && distToPlayer > pounceMinDist && (e.pounceCooldown || 0) <= 0 && checkVisible()) {
                    e.isPouncing = true;
                    e.pounceTimer = e.isEnragedPod ? 28 : 26;
                    e.pounceCooldown = e.isEnragedPod ? 80 : 130;
                    if (typeof soundManager !== 'undefined') soundManager.playAlert();
                    createExplosion(e.x, e.y, 14, e.isEnragedPod ? '#ff2a1f' : '#f97316');
                }

                if (e.isPouncing && e.pounceTimer > 0) {
                    e.pounceTimer--;
                    moveSpeed = 5.8; // 瞬间爆发极速猛扑 (极速冲锋)
                    if (e.speedMult && e.speedMult !== 1) moveSpeed *= e.speedMult;
                    if (e.isCerberus && (playerInBlind || inZone || inJammerZone)) {
                        // 2026-11-01：猛扑在盲区内也受70%减速 (5.8→1.74)
                        moveSpeed *= 0.30;
                    }
                    if (Math.random() < 0.6 && particles.length < 130) {
                        particles.push({
                            x: e.x + (Math.random() - 0.5) * 16,
                            y: e.y + (Math.random() - 0.5) * 16,
                            vx: -Math.cos(e.angle) * 2 + (Math.random() - 0.5),
                            vy: -Math.sin(e.angle) * 2 + (Math.random() - 0.5),
                            life: 14, maxLife: 14,
                            color: Math.random() < 0.5 ? '#ff3300' : (e.isEnragedPod ? '#34d399' : '#f97316')
                        });
                    }
                    if (e.pounceTimer <= 0) {
                        e.isPouncing = false;
                    }
                }
            }

            // 暴怒恶魔贴身利爪前冲 (Enraged Demon Claw Lunge)
            let demonLunging = false;
            if (e.isEnragedPod && e.isDemon && !e.isCerberus) {
                if (!(e.clawLungeTimer > 0) && (e.meleeCooldown || 0) <= 0 && distToPlayer < 64 * eScale && distToPlayer > 28 * eScale && checkVisible()) {
                    e.clawLungeTimer = 10;
                    e.clawLungeAngle = Math.atan2(pdy, pdx);
                    e.angle = e.clawLungeAngle;
                }
                if (e.clawLungeTimer > 0) {
                    e.clawLungeTimer = Math.max(0, e.clawLungeTimer - ff);
                    demonLunging = true;
                    moveSpeed = 4.9 * (e.speedMult || 1.15);
                    if (inZone || inJammerZone) moveSpeed *= 0.30;
                    if (enemyInPool) moveSpeed *= 0.5;
                    if (Math.random() < 0.55 && particles.length < 130) {
                        particles.push({
                            x: e.x + (Math.random() - 0.5) * 12,
                            y: e.y + (Math.random() - 0.5) * 12,
                            vx: -Math.cos(e.angle) * 1.8 + (Math.random() - 0.5) * 0.8,
                            vy: -Math.sin(e.angle) * 1.8 + (Math.random() - 0.5) * 0.8,
                            life: 10, maxLife: 10,
                            color: Math.random() < 0.65 ? '#ff2a1f' : '#34d399'
                        });
                    }
                }
            }

            // 干扰者 (Jammer) 在发动盲区期间的核心战术逻辑：
            // 1. 严格停留在自身盲区范围内 (离中心不超过 jammerBlindRadius - 20)，绝不冒失跑出盲区！
            // 2. 避免傻站中心被盲狙猜中，沿烟雾内圈 (约 60~85px 半径) 灵活周旋与机动规避
            // 3. 挨打或近身引爆后获得爆发闪避移速与离子烟幕拖尾
            // V7：特种兵在自己的盲区激活时同样留在圈内机动游弋
            if ((e.isJammer || e.isSpecial) && e.jammerBlindActive) {
                const zx = (typeof e.jammerZoneX === 'number') ? e.jammerZoneX : e.x;
                const zy = (typeof e.jammerZoneY === 'number') ? e.jammerZoneY : e.y;
                const safeZoneRad = Math.max(40, (e.jammerBlindRadius || 130) - 22);

                e.jammerEvadeTimer = (e.jammerEvadeTimer || 0) - 1;
                if (e.jammerEvadeTimer <= 0) {
                    e.jammerEvadeAngle = (e.jammerEvadeAngle || 0) + (Math.random() < 0.5 ? 1 : -1) * (0.9 + Math.random() * 0.9);
                    e.jammerEvadeTimer = 35 + Math.floor(Math.random() * 25);
                }

                const evadeRad = Math.min(safeZoneRad * 0.75, 78);
                let evadeTargetX = zx + Math.cos(e.jammerEvadeAngle || 0) * evadeRad;
                let evadeTargetY = zy + Math.sin(e.jammerEvadeAngle || 0) * evadeRad;

                // V9：盲区内战术——与被定住的玩家拉开距离远程攻击，并躲出玩家缩小后的视野（不再绕玩家 60px 转圈；干扰者与特种兵通用）
                const distPlayerToZone = Math.hypot(player.x - zx, player.y - zy);
                if (distPlayerToZone < safeZoneRad) {
                    const effFov = (typeof getPlayerEffectiveFOV === 'function') ? getPlayerEffectiveFOV() : { fov: player.fov, viewDistance: player.viewDistance };
                    const halfFov = effFov.fov / 2;
                    const angleToEnemy = Math.atan2(e.y - player.y, e.x - player.x);
                    let angDiff = angleToEnemy - player.angle;
                    while (angDiff > Math.PI) angDiff -= Math.PI * 2;
                    while (angDiff < -Math.PI) angDiff += Math.PI * 2;
                    const inPlayerCone = Math.abs(angDiff) < halfFov + 0.45; // 在玩家视野内（+0.45 余量）
                    // 目标角度：在玩家视野内就绕到其身后（angle+PI），否则保持当前角度只调距离
                    const targetAngle = inPlayerCone ? (player.angle + Math.PI) : angleToEnemy;
                    const desiredDist = 110; // 拉开到 110px 左右远程射击
                    evadeTargetX = player.x + Math.cos(targetAngle) * desiredDist;
                    evadeTargetY = player.y + Math.sin(targetAngle) * desiredDist;
                }

                // 强制约束目标点在盲区安全圈内
                const dTargetCenter = Math.hypot(evadeTargetX - zx, evadeTargetY - zy);
                if (dTargetCenter > safeZoneRad) {
                    const ang = Math.atan2(evadeTargetY - zy, evadeTargetX - zx);
                    evadeTargetX = zx + Math.cos(ang) * safeZoneRad;
                    evadeTargetY = zy + Math.sin(ang) * safeZoneRad;
                }

                steerTargetX = evadeTargetX;
                steerTargetY = evadeTargetY;

                // 闪避爆发速度
                if (e.jammerEvadeBurst && e.jammerEvadeBurst > 0) {
                    e.jammerEvadeBurst--;
                    moveSpeed = 2.4;
                    if (Math.random() < 0.35) {
                        particles.push({
                            x: e.x + (Math.random() - 0.5) * 10,
                            y: e.y + (Math.random() - 0.5) * 10,
                            vx: (Math.random() - 0.5) * 1.5,
                            vy: (Math.random() - 0.5) * 1.5,
                            life: 14, maxLife: 14,
                            color: e.isSpecial ? '#10b981' : '#C084FC'
                        });
                    }
                } else {
                    moveSpeed = 1.45;
                }
            } else {
                // 核心寻路：引入 Path Lock 路径锁定与导航承诺系统，杜绝走一半回头、来回徘徊 Bug！
                const navTarget = updateEnemyNavTarget(e, player.x, player.y);
                steerTargetX = navTarget.x;
                steerTargetY = navTarget.y;
            }

            if ((__updLevelId === 'level7_test' || __updLevelId === 'level7_lab') && e.corridorRun && !e.corridorRun.enteredTube) {
                e.corridorRun = null;
                e.corridorRoomPatrolLeft = Math.max(1, e.corridorRoomPatrolLeft || 0);
            }

            // Train-specific corridor navigation & speedup to bridge carriages
            if (isTrainLvl) {
                const isFar = Math.abs(pdx) > 150;
                if (isFar && !checkVisible()) {
                    const targetAisleY = (e.x >= 2400 && e.x <= 3600) ? 180 : 120;
                    steerTargetY = targetAisleY;
                }
                if (Math.abs(pdx) > 400) {
                    moveSpeed = Math.min(3.2, 1.8 + Math.abs(pdx) / 750);
                }

                // 防脱节/掉队机制 (Anti-straggler): 当玩家甩开敌人较远且在屏幕外时，敌人迅速在玩家相邻车厢中央走道合流包抄
                if (__aliveCountCache === null) __aliveCountCache = enemies.filter(en => en.hp > 0).length;
                const aliveCount = __aliveCountCache;
                if ((isGlobalAlarmActive || aliveCount <= 4) && Math.abs(pdx) > 950 && Math.abs(e.x - player.x) > (window.innerWidth || 1000)) {
                    e.stragglerTimer = (e.stragglerTimer || 0) + 1;
                    if (e.stragglerTimer > 70 || (e.stuckFrames && e.stuckFrames > 20)) {
                        const targetAdvX = Math.max(80, Math.min(7120, player.x - Math.sign(pdx) * 520));
                        const targetAdvY = (targetAdvX >= 2400 && targetAdvX <= 3600) ? 180 : 120;
                        if (!checkEnemyWallCollision(targetAdvX, targetAdvY, 16)) {
                            e.x = targetAdvX;
                            e.y = targetAdvY;
                            e.stuckFrames = 0;
                            e.stragglerTimer = 0;
                        }
                    }
                }
            }
            
            // 引入停止距离迟滞区间 (Hysteresis): 距离 < 38 * eScale 时进入保持姿态，距离 > 52 * eScale 时才重新起步追逐
            if (!e.isHoldingDistance && distToPlayer < 38 * eScale) {
                e.isHoldingDistance = true;
            } else if (e.isHoldingDistance && distToPlayer > 52 * eScale) {
                e.isHoldingDistance = false;
            }

            if (!e.isHoldingDistance || (demonLunging && distToPlayer > 24 * eScale) || (e.isJammer && e.jammerBlindActive)) {
                const moveAngle = demonLunging
                    ? (typeof e.clawLungeAngle === 'number' ? e.clawLungeAngle : Math.atan2(pdy, pdx))
                    : getObstacleSteeredHeading(e, steerTargetX, steerTargetY, moveSpeed, eRadius);
                const mx = Math.cos(moveAngle) * moveSpeed * ff;
                const my = Math.sin(moveAngle) * moveSpeed * ff;
                const oldX = e.x, oldY = e.y;
                let moved = tryMoveEnemy(e, mx, my, eRadius);
                const movedDist = Math.hypot(e.x - oldX, e.y - oldY);
                if (movedDist > 0.15) {
                    const actualMoveAngle = Math.atan2(e.y - oldY, e.x - oldX);
                    e.angle = turnAngleTowards(e.angle, actualMoveAngle, 0.16);
                    e.walkCycle += e.isEnragedPod ? 0.19 : (e.isZombie ? 0.11 : 0.15);
                    e.stuckFrames = 0;
                } else {
                    e.stuckFrames = (e.stuckFrames || 0) + 1;
                    if (typeof player !== 'undefined' && player) {
                        const toPlayerAngle = Math.atan2(player.y - e.y, player.x - e.x);
                        e.angle = turnAngleTowards(e.angle, toPlayerAngle, 0.14);
                    }
                    if (e.stuckFrames % 30 === 1) {
                        e.navLockTimer = 0;
                        e.navBias = -(e.navBias || 1);
                        e.navBiasTimer = 35;
                    }
                }
            } else {
                e.angle = turnAngleTowards(e.angle, Math.atan2(pdy, pdx), 0.16);
            }

            // 地狱三头犬近距三首撕咬 (Cerberus Triple-Head Ravage)
            if (e.isCerberus && distToPlayer < 65 * eScale && checkVisible() && (e.meleeCooldown || 0) <= 0) {
                e.meleeCooldown = e.isEnragedPod ? 28 : 38;
                if (typeof soundManager !== 'undefined') soundManager.playExplosion();
                if (typeof window.__juiceAddTrauma === 'function') window.__juiceAddTrauma(0.3);
                createExplosion(player.x, player.y, 28, '#ff2200');
                createExplosion(player.x, player.y, 18, '#f97316');
                // 伤害极高但留足容错 (总计 34 点伤害，避免单次秒杀)
                if (player.shield > 0) {
                    player.shield = Math.max(0, player.shield - 22);
                    applyPlayerHpDamage(12);
                } else {
                    applyPlayerHpDamage(34);
                }
                player.lastHitTimer = 180;
                addLog(e.isEnragedPod ? "🐺 遭到暴怒地狱三头犬的三首利齿暴烈撕咬！" : "🐺 遭到地狱三头犬的三首利齿暴烈撕咬！");
                if (player.hp <= 0) {
                    if (isInspectMode()) {
                        player.hp = player.maxHp;
                        player.shield = player.maxShield;
                        player.lastHitTimer = 180;
                        if (typeof addLog === 'function') addLog('🛡️ 检查模式：血量回满（测试用，不死）');
                    } else {
                        triggerGameOver(false); return;
                    }
                }
            } else if (e.isDemon && !e.isCerberus && distToPlayer < (e.isEnragedPod ? 44 : 40) * eScale && checkVisible() && (e.meleeCooldown || 0) <= 0) {
                // 普通恶魔近战利爪（2026-11-02：65→40，必须贴身才触发）；暴怒恶魔间隔略短并带一小段前冲
                e.meleeCooldown = e.isEnragedPod ? 26 : 35;
                if (e.isEnragedPod && !(e.clawLungeTimer > 0)) {
                    e.clawLungeTimer = 5;
                    e.clawLungeAngle = Math.atan2(pdy, pdx);
                }
                if (typeof soundManager !== 'undefined') soundManager.playExplosion();
                if (typeof window.__juiceAddTrauma === 'function') window.__juiceAddTrauma(0.3);
                createExplosion(player.x, player.y, 25, '#ff2200');
                if (player.shield > 0) {
                    player.shield = Math.max(0, player.shield - 25);
                    applyPlayerHpDamage(10);
                } else {
                    applyPlayerHpDamage(25);
                }
                player.lastHitTimer = 180;
                addLog(e.isEnragedPod ? "🔥 遭到了暴怒恶魔的烈焰利爪扑咬！" : "🔥 遭到了恶魔的烈焰利爪撕咬！");
                if (player.hp <= 0) {
                    if (isInspectMode()) {
                        player.hp = player.maxHp;
                        player.shield = player.maxShield;
                        player.lastHitTimer = 180;
                        if (typeof addLog === 'function') addLog('🛡️ 检查模式：血量回满（测试用，不死）');
                    } else {
                        triggerGameOver(false); return;
                    }
                }
            }
            if (e.meleeCooldown > 0) e.meleeCooldown--;

            // 远程射击：地狱三头犬无远程手段 (Pure Melee Only)
            if (checkVisible() && e.shootCooldown <= 0 && !enemyInPool && !e.isCerberus) {
                // 确保开火瞬间 100% 精准对准玩家位置，杜绝向旧巡逻方向空射
                if (typeof player !== 'undefined' && player) {
                    e.angle = Math.atan2(player.y - e.y, player.x - e.x);
                }
                const isLvl0 = (__updLevelId === 'level0_test');
                if (e.isDemon) {
                    // Level 0: 2026-11-01 下调——射速更慢 (42帧)，散布放宽，弹速降低；仍略强于普通关
                    e.shootCooldown = isLvl0 ? 42 : (e.isEnragedPod ? 24 : 28);
                    e.flashTimer = 4;
                    if (typeof soundManager !== 'undefined') soundManager.playEnemyShoot();
                    const spreads = isLvl0 ? [-0.12, 0, 0.12] : [-0.22, 0, 0.22];
                    const bulletSpeed = isLvl0 ? 11.0 : 10.0;
                    spreads.forEach(spreadAng => {
                        const fireAng = e.angle + spreadAng;
                        enemyBullets.push({
                            x: e.x + Math.cos(fireAng) * (20 * eScale),
                            y: e.y + Math.sin(fireAng) * (20 * eScale),
                            vx: Math.cos(fireAng) * bulletSpeed,
                            vy: Math.sin(fireAng) * bulletSpeed,
                            penetrations: 1,
                            isHellfire: true,
                            isEnragedPod: !!e.isEnragedPod
                        });
                    });
                } else {
                    // V7：特种兵射速更快（第 1 波 43 帧、后期封顶 28 帧；原 58/38 帧）；特工射速不变
                    e.shootCooldown = e.isSpecial ? Math.max(28, 45 - wave * 2) : Math.max(38, 60 - wave * 2);
                    e.flashTimer = 3;
                    if (typeof soundManager !== 'undefined') soundManager.playEnemyShoot();
                    enemyBullets.push({
                        x: e.x + Math.cos(e.angle) * 20, y: e.y + Math.sin(e.angle) * 20,
                        vx: Math.cos(e.angle) * 8.5, vy: Math.sin(e.angle) * 8.5,
                        penetrations: 1,
                        isHellfire: false
                    });
                }
            }
            // V11：手雷（L7/L8 通用）——总延时约 2 秒（飞行约 1 秒 + 落地引信 1 秒，之前总计约 3 秒），伤害 100、爆炸半径 120；射程 600、≤320 才扔；投掷概率 50%
            if (((__updLevelId === 'level7_test' || __updLevelId === 'level7_lab')) && (e.isSpecial || e.isSuited) && e.hp > 0) {
                e.grenadeCooldown = (e.grenadeCooldown || 0) - 1;
                if (e.grenadeCooldown <= 0 && distToPlayer <= 320 && distToPlayer > 60 && checkVisible() && e.spawnGraceTimer <= 0) {
                    // V11：降低投掷概率（50% 才扔；没扔也等 8 秒再试，避免每帧重掷）
                    e.grenadeCooldown = 480; // 8 秒冷却（无论扔没扔）
                    if (Math.random() < 0.5) {
                        const gAngle = Math.atan2(player.y - e.y, player.x - e.x);
                        const gDist = Math.min(distToPlayer, 600);
                        const gSpeed = 5; // V8：抛物线慢速投掷（原 9，导弹似的太快太直）
                        grenades.push({
                            x: e.x, y: e.y,
                            targetX: player.x, targetY: player.y,
                            startX: e.x, startY: e.y,
                            vx: Math.cos(gAngle) * gSpeed,
                            vy: Math.sin(gAngle) * gSpeed,
                            traveled: 0,
                            maxDist: gDist,
                            damage: 100,
                            blastRadius: 120,
                            radius: 6.0,
                            isEnemyGrenade: true,
                            landed: false, // V8：落地后才开始引信倒计时；V11：引信 1 秒（飞行约 1 秒，总计约 2 秒）
                            fuse: 60,
                            fuseMax: 60
                        });
                        if (typeof addLog === 'function') addLog("💣 敌人投掷手雷！约 2 秒后爆炸！");
                    }
                }
            }
        } else if (!l8InActiveTubeRun && (e.isJammer || e.isSpecial) && e.jammerBlindActive) {
            // 干扰者未被警觉但盲区激活时，同样严格留在自身盲区圈内机动游弋（V7：特种兵亦然）
            const zx = (typeof e.jammerZoneX === 'number') ? e.jammerZoneX : e.x;
            const zy = (typeof e.jammerZoneY === 'number') ? e.jammerZoneY : e.y;
            const safeZoneRad = Math.max(35, (e.jammerBlindRadius || 130) - 22);

            e.jammerEvadeTimer = (e.jammerEvadeTimer || 0) - 1;
            if (e.jammerEvadeTimer <= 0) {
                e.jammerEvadeAngle = (e.jammerEvadeAngle || 0) + (Math.random() < 0.5 ? 1 : -1) * (0.8 + Math.random() * 0.8);
                e.jammerEvadeTimer = 40 + Math.floor(Math.random() * 30);
            }

            const targetPX = zx + Math.cos(e.jammerEvadeAngle || 0) * (safeZoneRad * 0.7);
            const targetPY = zy + Math.sin(e.jammerEvadeAngle || 0) * (safeZoneRad * 0.7);
            const speed = 0.85;

            const moveAngle = getObstacleSteeredHeading(e, targetPX, targetPY, speed, 16);
            const mx = Math.cos(moveAngle) * speed;
            const my = Math.sin(moveAngle) * speed;
            const oldX = e.x, oldY = e.y;

            let moved = tryMoveEnemy(e, mx, my, 16);
            const movedDist = Math.hypot(e.x - oldX, e.y - oldY);
            if (movedDist > 0.15) {
                const actualMoveAngle = Math.atan2(e.y - oldY, e.x - oldX);
                e.angle = turnAngleTowards(e.angle, actualMoveAngle, 0.12);
                e.walkCycle += 0.08;
            }
        } else if (e.isEnragedPod && e.alert && playerIsHidden && e.spawnGraceTimer <= 0) {
            // 暴怒变体在盲区内未进入缩小视锥时：不退回巡逻，保持警戒在盲区内低速搜寻扫视
            const searchSpeed = 2.6 * (e.speedMult || 1.15) * 0.30;
            const searchAngle = getObstacleSteeredHeading(e, player.x, player.y, searchSpeed, eRadius);
            const oldX = e.x, oldY = e.y;
            tryMoveEnemy(e, Math.cos(searchAngle) * searchSpeed * ff, Math.sin(searchAngle) * searchSpeed * ff, eRadius);
            const movedDist = Math.hypot(e.x - oldX, e.y - oldY);
            const sweepAng = searchAngle + Math.sin(Date.now() * 0.004 + (e.id || 0)) * 0.65;
            e.angle = turnAngleTowards(e.angle, sweepAng, 0.10);
            if (movedDist > 0.1) e.walkCycle += 0.10;
        } else if (typeof waypoints !== 'undefined' && waypoints && waypoints.length > 0) {
            if (e.targetWaypoint === undefined || e.targetWaypoint >= waypoints.length) {
                e.targetWaypoint = 0;
            }
            let handledL8Corridor = false;

            // L8 固定巡逻敌通道巡逻（纯航点直线，不读 stage、不等喷淋、不戴摘面具、不碰气密门状态机）
            // 2026-12-09 移植：L7 也走这套
            if (__updLevelId === 'level7_test' || __updLevelId === 'level7_lab') {
                // 兜底：若非通道巡逻敌在玩家进通道瞬间恰好擦进管口边缘，立即退回本房间
                if (!e.corridorRun && l8InCorridorObj) {
                    const gExit = getL8CorridorGeom(l8InCorridorObj);
                    if (gExit) {
                        const backRoom = e.currentRoom || e.homeRoom || (e.isWhite ? 'west' : 'central');
                        const exitPt = (backRoom === 'west') ? gExit.westWaitPt : gExit.midWaitPt;
                        const speed = e.patrolSpeed || 1.2;
                        const moveAngle = Math.atan2(exitPt.y - e.y, exitPt.x - e.x);
                        const oldX = e.x, oldY = e.y;
                        tryMoveEnemy(e, Math.cos(moveAngle) * speed, Math.sin(moveAngle) * speed, 16);
                        if (Math.hypot(e.x - oldX, e.y - oldY) > 0.15) {
                            e.angle = turnAngleTowards(e.angle, Math.atan2(e.y - oldY, e.x - oldX), 0.12);
                            e.walkCycle += 0.1;
                        }
                        handledL8Corridor = true;
                    }
                }

                // 若已是通道巡逻敌、在本房间已巡逻够航点且满足空档规则，发起过通道巡逻
                if (!handledL8Corridor && e.isCorridorPatroller && !e.corridorRun && (e.corridorRoomPatrolLeft || 0) <= 0 && e.assignedCorridorId && typeof props !== 'undefined' && Array.isArray(props)) {
                    const corObj = props.find(p => p && p.id === e.assignedCorridorId);
                    const dir = (l8EnemyRoom === 'west') ? 'inbound' : 'outbound';
                    if (corObj && canStartL8CorridorRun(e, corObj, dir)) {
                        const pts = buildL8CorridorWaypoints(corObj, dir);
                        if (pts.length >= 2) {
                            e.corridorRun = {
                                corridorId: corObj.id,
                                dir,
                                pts,
                                stepIndex: 0,
                                enteredTube: false
                            };
                            e.waypointPauseTimer = 0;
                            e.stuckFrames = 0;
                        }
                    }
                }

                // 执行过通道航点链（正常开门、进更衣区、停喷头下完成两段冲淋、等出口门开后离开）
                if (!handledL8Corridor && e.corridorRun) {
                    const run = e.corridorRun;
                    const corObj = (typeof props !== 'undefined' && Array.isArray(props)) ? props.find(p => p && p.id === run.corridorId) : null;
                    const gRun = corObj ? getL8CorridorGeom(corObj) : null;
                    if (!corObj || !gRun || !run.pts || run.pts.length === 0) {
                        e.corridorRun = null;
                    } else {
                        if (!run.enteredTube && run.stepIndex >= 1 && (isPointInL8CorridorTube(corObj, e.x, e.y) || gRun.inFloor(e.x, e.y))) {
                            run.enteredTube = true;
                        }
                        // 未进管前若玩家进通道 / 靠近通道口 < 150px / 管内已有其他敌人 / 通道正忙，立刻取消过通道，回房巡逻不堵口
                        if (!run.enteredTube && run.stepIndex === 0 && !canStartL8CorridorRun(e, corObj, run.dir)) {
                            e.corridorRun = null;
                            e.corridorRoomPatrolLeft = Math.max(1, e.corridorRoomPatrolLeft || 0);
                            e.waypointPauseTimer = 0;
                            selectNextWaypoint(e);
                        } else {
                            let waitingAtSprayOrReset = false;
                            while (e.corridorRun && run.stepIndex < run.pts.length) {
                                const curPt = run.pts[run.stepIndex];
                                const dPt = Math.hypot(curPt.x - e.x, curPt.y - e.y);
                                const arrRadius = (run.stepIndex === 0) ? 20 : 16;
                                if (dPt > arrRadius) break;
                                if (run.stepIndex === 0 && !canStartL8CorridorRun(e, corObj, run.dir)) {
                                    e.corridorRun = null;
                                    e.corridorRoomPatrolLeft = Math.max(1, e.corridorRoomPatrolLeft || 0);
                                    e.waypointPauseTimer = 0;
                                    selectNextWaypoint(e);
                                    break;
                                }
                                if (curPt.role === 'air') {
                                    const airDone = (corObj.airStatus === 'done' || corObj.stage === 'done' || (run.dir === 'outbound' && corObj.stage === 'phase2'));
                                    if (!airDone) {
                                        waitingAtSprayOrReset = true;
                                        break;
                                    }
                                } else if (curPt.role === 'liq') {
                                    const liqDone = (corObj.liquidStatus === 'done' || corObj.stage === 'done' || (run.dir === 'inbound' && corObj.stage === 'phase2'));
                                    if (!liqDone) {
                                        waitingAtSprayOrReset = true;
                                        break;
                                    }
                                } else if (curPt.role === 'waitOut') {
                                    if (corObj.stage && corObj.stage !== 'idle') {
                                        waitingAtSprayOrReset = true;
                                        break;
                                    }
                                }
                                run.stepIndex++;
                            }

                            if (e.corridorRun && run.stepIndex >= run.pts.length) {
                                e.currentRoom = (run.dir === 'outbound') ? 'west' : 'central';
                                e.corridorRun = null;
                                e.corridorRoomPatrolLeft = 2 + Math.floor(Math.random() * 2);
                                e.stuckFrames = 0;
                                e.waypointPauseTimer = 15;
                                selectNextWaypoint(e);
                            } else if (e.corridorRun) {
                                handledL8Corridor = true;
                                const targetPt = run.pts[run.stepIndex];
                                if (waitingAtSprayOrReset) {
                                    e.stuckFrames = 0;
                                    const nextPt = run.pts[Math.min(run.stepIndex + 1, run.pts.length - 1)] || targetPt;
                                    const lookAng = Math.atan2(nextPt.y - e.y, nextPt.x - e.x);
                                    e.angle = turnAngleTowards(e.angle, lookAng, 0.12);
                                } else {
                                    const eS = gRun.project(e.x, e.y).s;
                                    const crossingHeavyOutbound = (run.dir === 'outbound' && run.stepIndex === 1 && gRun.hasSideDoorway);
                                    const crossingHeavyInbound = (run.dir === 'inbound' && run.stepIndex === run.pts.length - 1 && gRun.hasSideDoorway);
                                    const waitForHeavyDoor = !!(gRun.heavyDoor && !gRun.heavyDoor.noCollision && (crossingHeavyOutbound || crossingHeavyInbound) && Math.hypot(gRun.heavyDoor.cx - e.x, gRun.heavyDoor.cy - e.y) < 75);
                                    const waitForDoor1 = !!(gRun.door1 && !gRun.door1.noCollision && Math.hypot(gRun.door1.cx - e.x, gRun.door1.cy - e.y) < 62 && (
                                        (run.dir === 'outbound' && eS < gRun.sDoor1 + 4 && (targetPt.role === 'door1' || targetPt.role === 'air')) ||
                                        (run.dir === 'inbound' && eS > gRun.sDoor1 - 4 && (targetPt.role === 'door1' || targetPt.role === 'dress' || targetPt.role === 'waitOut'))
                                    ));
                                    const waitForDoor2 = !!(gRun.door2 && !gRun.door2.noCollision && Math.hypot(gRun.door2.cx - e.x, gRun.door2.cy - e.y) < 62 && (
                                        (run.dir === 'inbound' && eS > gRun.sDoor2 - 4 && (targetPt.role === 'door2' || targetPt.role === 'liq')) ||
                                        (run.dir === 'outbound' && eS < gRun.sDoor2 + 4 && (targetPt.role === 'door2' || targetPt.role === 'waitOut'))
                                    ));

                                    if (waitForHeavyDoor || waitForDoor1 || waitForDoor2) {
                                        e.stuckFrames = 0;
                                        const lookAng = Math.atan2(targetPt.y - e.y, targetPt.x - e.x);
                                        e.angle = turnAngleTowards(e.angle, lookAng, 0.14);
                                    } else {
                                        let speed = e.patrolSpeed || 1.2;
                                        if (inBlindZone(e.x, e.y) || (!e.isJammer && inJammerZone)) speed = 0.35;
                                        if (enemyInPool) speed *= 0.5;

                                        let steerPt = targetPt;
                                        if (run.stepIndex === 0 && !isDirectPathWalkableForEnemy(e.x, e.y, targetPt.x, targetPt.y, 12)) {
                                            const nextWp = findNextGridWaypoint(e, targetPt.x, targetPt.y);
                                            if (nextWp) steerPt = nextWp;
                                        }
                                        const moveAngle = (run.stepIndex >= 1)
                                            ? Math.atan2(steerPt.y - e.y, steerPt.x - e.x)
                                            : getObstacleSteeredHeading(e, steerPt.x, steerPt.y, speed, 16);
                                        const mx = Math.cos(moveAngle) * speed;
                                        const my = Math.sin(moveAngle) * speed;
                                        const oldX = e.x, oldY = e.y;
                                        tryMoveEnemy(e, mx, my, 16);
                                        const movedDist = Math.hypot(e.x - oldX, e.y - oldY);
                                        if (movedDist > 0.15) {
                                            const actualMoveAngle = Math.atan2(e.y - oldY, e.x - oldX);
                                            e.angle = turnAngleTowards(e.angle, actualMoveAngle, 0.14);
                                            e.walkCycle += 0.1;
                                            e.stuckFrames = 0;
                                        } else {
                                            e.stuckFrames = (e.stuckFrames || 0) + 1;
                                            e.angle = turnAngleTowards(e.angle, Math.atan2(steerPt.y - e.y, steerPt.x - e.x), 0.12);
                                            if (run.stepIndex === 0 && !run.enteredTube && e.stuckFrames > 45) {
                                                e.corridorRun = null;
                                                e.corridorRoomPatrolLeft = 1;
                                                selectNextWaypoint(e);
                                                e.stuckFrames = 0;
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }

            if (!handledL8Corridor) {
                const target = waypoints[e.targetWaypoint];
                const tdx = target.x - e.x, tdy = target.y - e.y;
                const distToTarget = Math.hypot(tdx, tdy);

                if (e.waypointPauseTimer && e.waypointPauseTimer > 0) {
                    e.waypointPauseTimer--;
                    e.scanAngle = (e.scanAngle || 0) + 0.03;
                    e.angle += Math.sin(e.scanAngle) * 0.015;
                } else if (distToTarget < 24) {
                    if ((__updLevelId === 'level7_test' || __updLevelId === 'level7_lab') && e.isCorridorPatroller && e.corridorRoomPatrolLeft > 0) {
                        e.corridorRoomPatrolLeft--;
                    }
                    selectNextWaypoint(e);
                } else {
                    let speed = e.patrolSpeed || 1.2;
                    if (((e.isObserver || e.isJammer) && playerInBlind) || (e.isObserver && inJammerZone) || inBlindZone(e.x, e.y) || (!e.isJammer && inJammerZone)) {
                        speed = 0.35;
                    }
                    if (enemyInPool) speed *= 0.5;

                    let steerTarget = target;
                    if (!isDirectPathWalkableForEnemy(e.x, e.y, target.x, target.y, 12)) {
                        const nextWp = findNextGridWaypoint(e, target.x, target.y);
                        if (nextWp) steerTarget = nextWp;
                    }

                    const moveAngle = getObstacleSteeredHeading(e, steerTarget.x, steerTarget.y, speed, eRadius);
                    const mx = Math.cos(moveAngle) * speed;
                    const my = Math.sin(moveAngle) * speed;
                    const oldX = e.x, oldY = e.y;

                    let moved = tryMoveEnemy(e, mx, my, eRadius);
                    const movedDist = Math.hypot(e.x - oldX, e.y - oldY);

                    if (movedDist > 0.15) {
                        const actualMoveAngle = Math.atan2(e.y - oldY, e.x - oldX);
                        e.scanAngle = (e.scanAngle || 0) + 0.02;
                        const targetFacing = actualMoveAngle + Math.sin(e.scanAngle) * 0.14;
                        e.angle = turnAngleTowards(e.angle, targetFacing, 0.12);
                        e.walkCycle += e.isEnragedPod ? 0.15 : (e.isZombie ? 0.09 : 0.1);
                        e.stuckFrames = 0;
                    } else {
                        e.stuckFrames = (e.stuckFrames || 0) + 1;
                        // 稳定朝向航点目标，杜绝抽搐打摆
                        const toTargetAngle = Math.atan2(steerTarget.y - e.y, steerTarget.x - e.x);
                        e.angle = turnAngleTowards(e.angle, toTargetAngle, 0.08);
                        if (e.stuckFrames > 20) {
                            selectNextWaypoint(e);
                            e.stuckFrames = 0;
                        }
                    }
                }
            }
        }
    });

    // Helicopter tail rotor contact damage logic
    if (typeof props !== 'undefined' && (typeof currentLevelId !== 'undefined' ? currentLevelId === 'level4_yacht' : false)) {
        const heli = props.find(p => p.type === 'helicopter');
        if (heli) {
            const cx = heli.x + heli.w / 2;
            const cy = heli.y + heli.h / 2;
            const bodyWidth = heli.h * 0.22;
            const dx_local = -heli.w * 0.68;
            const dy_local = -bodyWidth * 0.3;
            const angle = heli.angle || 0;
            const tailRotorWorld = {
                x: cx + dx_local * Math.cos(angle) - dy_local * Math.sin(angle),
                y: cy + dx_local * Math.sin(angle) + dy_local * Math.cos(angle)
            };

            // Player contact
            if (player.hp > 0) {
                const distPlayer = Math.hypot(player.x - tailRotorWorld.x, player.y - tailRotorWorld.y);
                if (distPlayer < 28) {
                    player.lastHitTimer = 180;
                    if (player.shield > 0) {
                        player.shield = Math.max(0, player.shield - 1.2);
                        applyPlayerHpDamage(0.3);
                    } else {
                        applyPlayerHpDamage(1.0);
                    }
                    if (Math.random() < 0.25) {
                        createExplosion(player.x, player.y, 4, '#ef4444');
                        if (typeof soundManager !== 'undefined') {
                            soundManager.playHit();
                        }
                    }
                    if (player.hp <= 0) {
                        triggerGameOver(false);
                        return;
                    }
                }
            }

            // Enemies contact
            enemies.forEach(e => {
                if (e.hp > 0) {
                    const distEnemy = Math.hypot(e.x - tailRotorWorld.x, e.y - tailRotorWorld.y);
                    if (distEnemy < 28) {
                        applyDamageToEnemy(e, 1.2);
                        e.alert = true;
                        e.alertCooldown = 300;
                        e.hitTimer = 2;
                    }
                }
            });
        }
    }

    if (aliveCount === 0) {
        waveTransitionTimer++;
        const targetWave = getLevelTargetWave();
        if (window.__storyBriefingEnabled && wave >= targetWave && !window.__levelObjectiveAchieved && waveTransitionTimer === 45) {
            window.__levelObjectiveAchieved = true;
            if (typeof window.onLevelObjectiveCompleted === 'function') {
                window.onLevelObjectiveCompleted({
                    levelIndex: (typeof levelManager !== 'undefined' && levelManager.currentIndex !== undefined) ? levelManager.currentIndex : 0,
                    wave: wave,
                    targetWave: targetWave,
                    kills: killCount
                });
            }
            togglePause(true);
        } else if (waveTransitionTimer > 80) {
            wave++; waveTransitionTimer = 0;
            // 2026-11-01 地狱任务：记录存活波次
            const hs = window.__hellState;
            if (hs && hs.active && getCurrentLevelId() === 'level0_test') {
                hs.wavesSurvived++;
                // 检查任务完成
                if (checkHellQuestComplete()) {
                    onHellQuestComplete();
                }
            }
            spawnWave();
        }
    }

    // 2026-11-29 第三轮优化：DOM HUD 脏检查——元素引用缓存一次，仅值变化时写；关卡色一次算出共用
    const __hudLvl = (typeof getCurrentLevelId === 'function') ? getCurrentLevelId() : '';
    const __hudLvlColor = (__hudLvl === 'level0_test') ? "#FF3344" : ((__hudLvl === 'level7_lab' || __hudLvl === 'level7_test') ? "#10b981" : "#00FF66");
    __hudSetWidth('player-hp-bar', (player.hp / player.maxHp * 100));
    __hudSetWidth('player-shield-bar', (player.shield / player.maxShield * 100));
    __hudSetWidth('blind-energy-bar', (blindEnergy / MAX_BLIND_ENERGY * 100));

    const isEn = (window.__gameLang === 'en');
    if (blindActive) {
        __hudSetText('blind-label', isEn ? "BLIND ZONE ACTIVE [SPACE]" : "盲区开启中 [SPACE]", "#FF3344");
    } else {
        __hudSetText('blind-label', isEn ? "BLIND ZONE [SPACE]" : "盲区能量 [SPACE]", __hudLvlColor);
    }

    const targetWave = getLevelTargetWave();
    if (!window.__storyBriefingEnabled) {
        __hudSetText('wave-title', isEn ? `WAVE: ${wave}` : `波次: ${wave}`, __hudLvlColor);
    } else if (window.__endlessMode) {
        __hudSetText('wave-title', isEn ? `WAVE: ${wave} [ENDLESS]` : `波次: ${wave} [无尽坚守]`, "#FFCC00");
    } else {
        __hudSetText('wave-title', isEn ? `WAVE: ${wave} / ${targetWave}` : `波次: ${wave} / 目标: ${targetWave}波`, __hudLvlColor);
    }

    __hudSetText('enemies-left', aliveCount > 0 ? (isEn ? `HOSTILES: ${aliveCount}` : `剩余敌人: ${aliveCount}`) : (isEn ? "NEXT WAVE INCOMING..." : "下一波即将到来..."));

    const scoreCount = document.getElementById('score-count');
    if (scoreCount) scoreCount.innerText = isEn ? `KILLS: ${killCount}` : `击杀数: ${killCount}`;
}

function drawZones() {
    const levelId = (typeof levelManager !== 'undefined' && levelManager.getCurrentLevel) ? levelManager.getCurrentLevel().id : 'level1_airport';
    if (levelId === 'level0_test') return;
    zones.forEach(z => {
        if (typeof isObjectRevealed === 'function' && !isObjectRevealed(z.x, z.y, z.w, z.h)) {
            return;
        }
        ctx.save();
        if (levelId === 'level1_airport') {
            ctx.strokeStyle = 'rgba(0, 255, 102, 0.4)';
            ctx.fillStyle = 'rgba(0, 255, 102, 0.05)';
        } else if ((levelId === 'level0_test' || levelId === 'level6_train')) {
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
            ctx.fillStyle = 'rgba(14, 165, 233, 0.04)';
        } else if (levelId === 'level5_hotel' || levelId === 'level4_test') {
            ctx.strokeStyle = 'rgba(236, 72, 153, 0.45)';
            ctx.fillStyle = 'rgba(236, 72, 153, 0.015)';
        } else if (levelId === 'level4_yacht') {
            ctx.strokeStyle = 'rgba(6, 182, 212, 0.5)';
            ctx.fillStyle = 'rgba(6, 182, 212, 0.08)';
        } else if (levelId === 'level2_subway') {
            ctx.strokeStyle = 'rgba(245, 158, 11, 0.4)';
            ctx.fillStyle = 'rgba(245, 158, 11, 0.06)';
        } else {
            ctx.strokeStyle = 'rgba(59, 130, 246, 0.5)';
            ctx.fillStyle = 'rgba(30, 58, 138, 0.22)';
        }
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 4]); // 战术虚线外框
        ctx.strokeRect(z.x, z.y, z.w, z.h);
        ctx.fillRect(z.x, z.y, z.w, z.h);
        
        ctx.font = 'bold 9px monospace';
        // 2026-11-29 第三轮优化：区域名宽度缓存（字体固定，文本作键；语言切换文本变即自动重测）
        const txtW = (z._nameW && z._nameW.t === z.name) ? z._nameW.w : (z._nameW = { t: z.name, w: ctx.measureText(z.name).width }).w;
        const align = z.align || 'center';
        let labelX = z.labelX !== undefined ? z.labelX : (z.x + z.w / 2);
        let labelY = z.labelY !== undefined ? z.labelY : (z.y + 14);

        let badgeX = labelX;
        if (align === 'center') {
            badgeX = labelX - txtW / 2;
        } else if (align === 'right') {
            badgeX = labelX - txtW;
        }

        // Background pill badge for zone name so it stays clean and readable
        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.fillRect(badgeX - 5, labelY - 8, txtW + 10, 12);
        ctx.strokeStyle = levelId === 'level1_airport' ? 'rgba(0,255,102,0.4)' : ((levelId === 'level0_test' || levelId === 'level6_train') ? 'rgba(56,189,248,0.6)' : ((levelId === 'level5_hotel' || levelId === 'level4_test') ? 'rgba(236,72,153,0.6)' : (levelId === 'level4_yacht' ? 'rgba(6,182,212,0.5)' : (levelId === 'level2_subway' ? 'rgba(245,158,11,0.4)' : 'rgba(59,130,246,0.4)'))));
        ctx.lineWidth = 0.8;
        ctx.setLineDash([]);
        ctx.strokeRect(badgeX - 5, labelY - 8, txtW + 10, 12);

        ctx.fillStyle = levelId === 'level1_airport' ? '#00FF66' : ((levelId === 'level0_test' || levelId === 'level6_train') ? '#38BDF8' : ((levelId === 'level5_hotel' || levelId === 'level4_test') ? '#F43F5E' : (levelId === 'level4_yacht' ? '#06B6D4' : (levelId === 'level2_subway' ? '#FBBF24' : '#93C5FD'))));
        ctx.textAlign = align;
        ctx.fillText(z.name, labelX, labelY);
        ctx.restore();
    });
}



// =========================================================================
// L8 专属：地狱形态外观（默认常开测试版）+ 地狱形态武器 UI（三管霰弹枪 + 转管机枪）
// - 正常玩家模型（drawAgent）一笔不动；通过 window.__l8HellFormVisualEnabled 独立切换
// - 配色完全独立（红框黑底，选中态参照 L0 武器 UI），不共享也不修改 L0–L8 其他任何 UI 的颜色
// =========================================================================
window.__l8HellFormVisualEnabled = true;

const L8_HELL_WEAPONS = {
    TRIPLE_SHOTGUN: {
        id: 101,
        name: "三管霰弹枪",
        nameEn: "Triple Shotgun",
        range: 380,
        cooldown: 35,
        damage: 32,
        pellets: 12,
        spread: 0.28,
        speed: 20,
        radius: 3.8,
        type: 'shotgun',
        isL8HellWeapon: true,
        hellKey: 'triple_shotgun'
    },
    MINIGUN: {
        id: 102,
        name: "转管机枪",
        nameEn: "Minigun",
        range: 700,
        cooldown: 5,
        damage: 24,
        speed: 21,
        radius: 3.4,
        type: 'bullet',
        isL8HellWeapon: true,
        hellKey: 'minigun'
    }
};

const L8_HELL_WEAPON_UI_THEME = {
    // 未选中：黑底红标
    bgFill: 'rgba(22, 6, 8, 0.88)',
    borderColor: '#FF3344',
    accentColor: '#FF3344',
    borderWidth: 1,
    // 选中态：反色 → 红底黑标（独立配色，不影响其他任何 UI）
    selectedBgFill: '#FF3344',
    selectedBorderColor: '#0a0203',
    selectedBorderWidth: 1.5,
    selectedIconColor: '#0a0203',
    selectedTextColor: '#0a0203'
};

// 转管机枪固定击发枪管规划：6 根并排枪管绕轴旋转，子弹/枪口焰统一从第 3 根（索引 2，顶部居中偏内 12 点位，对齐机匣击针与提把中轴）射出
const L8_MINIGUN_MOUNT = { x: 2, y: 6.2 };
const L8_MINIGUN_BARREL_YS = [-4.3, -2.58, -0.86, 0.86, 2.58, 4.3];
const L8_MINIGUN_FIRE_BARREL_INDEX = 2;
const L8_MINIGUN_MUZZLE_LOCAL_X = 32.6; // 枪管束口端（机枪局部坐标系）

function __getL8MinigunFireMuzzleWorld(px, py, angle) {
    const lx = L8_MINIGUN_MOUNT.x + L8_MINIGUN_MUZZLE_LOCAL_X;
    const ly = L8_MINIGUN_MOUNT.y + L8_MINIGUN_BARREL_YS[L8_MINIGUN_FIRE_BARREL_INDEX];
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    return {
        x: px + cosA * lx - sinA * ly,
        y: py + sinA * lx + cosA * ly
    };
}

const L8_HELL_WEAPON_UI_SLOTS = [
    { key: 'triple_shotgun', slotIndex: 5, keyLabel: '[Q]', nameZh: '三管霰弹枪', nameEn: 'TRIPLE SHOTGUN', weapon: L8_HELL_WEAPONS.TRIPLE_SHOTGUN },
    { key: 'minigun',        slotIndex: 6, keyLabel: '[F]', nameZh: '转管机枪',   nameEn: 'MINIGUN',        weapon: L8_HELL_WEAPONS.MINIGUN }
];

const __l8HellWeaponIconCache = {};

function __buildL8HellShotgunIconCanvas(iw, ih, color) {
    const scale = 3;
    const c = document.createElement('canvas');
    c.width = iw * scale;
    c.height = ih * scale;
    const g = c.getContext('2d');
    if (!g) return c;

    g.scale(scale, scale);
    g.fillStyle = color;
    g.strokeStyle = color;
    g.lineCap = 'round';
    g.lineJoin = 'round';

    // 1. 粗枪管 + 前准星 + 中部照门
    g.beginPath();
    g.moveTo(2.4, 5.4);
    g.lineTo(55.5, 5.4);
    g.lineTo(55.5, 8.5);
    g.lineTo(2.4, 8.5);
    g.quadraticCurveTo(1.5, 8.4, 1.5, 7.0);
    g.quadraticCurveTo(1.5, 5.5, 2.4, 5.4);
    g.closePath();
    g.fill();

    // 枪口前准星
    g.fillRect(3.4, 4.65, 1.9, 0.85);
    // 枪管中段准星小凸起
    g.fillRect(39.1, 4.45, 0.9, 1.0);

    // 2. 渐厚木质护木 + 机匣主体 + 弯握把 + 斜下老式枪托（按正侧剪影一体成形）
    g.beginPath();
    g.moveTo(28.8, 8.3);
    g.quadraticCurveTo(30.2, 9.6, 32.0, 9.8);
    g.lineTo(48.5, 10.65);
    g.lineTo(51.5, 11.0);
    g.lineTo(62.4, 11.0);
    // 扳机护圈后方进入手枪式弯握把
    g.quadraticCurveTo(64.8, 12.6, 66.2, 15.8);
    g.quadraticCurveTo(67.2, 18.4, 68.5, 18.5);
    g.quadraticCurveTo(70.5, 18.3, 71.1, 16.5);
    // 枪托下缘斜直向下到托底踵尖
    g.lineTo(86.1, 22.35);
    g.quadraticCurveTo(86.9, 22.55, 87.0, 21.7);
    // 枪托后底板（微前倾，上下圆角）
    g.lineTo(87.65, 12.2);
    g.quadraticCurveTo(87.65, 11.2, 86.7, 11.05);
    // 枪托上缘缓斜回到握把颈部与机匣上斜面
    g.lineTo(69.6, 8.65);
    g.quadraticCurveTo(68.2, 8.8, 66.8, 9.15);
    g.lineTo(60.5, 6.85);
    g.quadraticCurveTo(57.8, 5.5, 55.2, 5.4);
    g.lineTo(28.8, 8.3);
    g.closePath();
    g.fill();

    // 3. 三个外露弯钩击锤（间距拉清，保证在 90x24 下三枚击锤颗颗数得清）
    const hammers = [
        { bx: 53.6, by: 5.55, mx: 54.45, my: 2.8, tx: 53.55, ty: 1.25 },
        { bx: 56.5, by: 5.95, mx: 57.35, my: 3.35, tx: 56.45, ty: 1.85 },
        { bx: 59.35, by: 6.5, mx: 60.2, my: 4.0, tx: 59.3, ty: 2.55 }
    ];
    // 先在击锤基座之间切清缝隙，避免下采样时粘连
    g.lineWidth = 1.0;
    for (let i = 0; i < hammers.length; i++) {
        const h = hammers[i];
        g.beginPath();
        g.moveTo(h.bx, h.by);
        g.quadraticCurveTo(h.mx, h.my, h.tx, h.ty);
        g.stroke();
        // 击锤顶钩小弯头
        g.beginPath();
        g.moveTo(h.tx, h.ty);
        g.lineTo(h.tx - 0.55, h.ty + 0.55);
        g.stroke();
    }

    // 4. 扳机护圈（先镂空内部再描框 + 画三道独立扳机）
    g.save();
    g.globalCompositeOperation = 'destination-out';
    g.beginPath();
    g.ellipse(56.8, 13.0, 5.4, 2.25, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();

    // 扳机护圈外框
    g.lineWidth = 1.0;
    g.beginPath();
    g.moveTo(49.8, 10.75);
    g.quadraticCurveTo(51.0, 10.85, 51.35, 12.6);
    g.quadraticCurveTo(51.8, 15.5, 56.8, 15.5);
    g.quadraticCurveTo(62.2, 15.5, 62.75, 12.8);
    g.quadraticCurveTo(63.1, 11.4, 64.1, 11.2);
    g.stroke();

    // 三道独立弯曲扳机（间距 3.0px，暗缝约 2.1px，数得清）
    const triggerXs = [53.8, 56.8, 59.8];
    g.lineWidth = 0.82;
    for (let i = 0; i < triggerXs.length; i++) {
        const tx = triggerXs[i];
        g.beginPath();
        g.moveTo(tx, 10.85);
        g.quadraticCurveTo(tx + 0.55, 12.9, tx - 0.15, 14.65);
        g.stroke();
    }

    // 5. 底杆开膛杆（护圈底后方垂下，末端水滴形拇指圆头）
    g.lineWidth = 1.05;
    g.beginPath();
    g.moveTo(58.4, 15.4);
    g.quadraticCurveTo(60.4, 16.0, 60.7, 17.9);
    g.stroke();
    g.beginPath();
    g.ellipse(60.6, 18.65, 1.32, 1.42, 0.18, 0, Math.PI * 2);
    g.fill();

    // 6. 前后背带环（外圆 + 内部镂空）
    const swivels = [
        { x: 20.6, y: 9.25, ro: 1.15, ri: 0.52 },
        { x: 75.7, y: 19.35, ro: 1.08, ri: 0.48 }
    ];
    for (let i = 0; i < swivels.length; i++) {
        const s = swivels[i];
        g.beginPath();
        g.arc(s.x, s.y, s.ro, 0, Math.PI * 2);
        g.fill();
    }
    g.save();
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < swivels.length; i++) {
        const s = swivels[i];
        g.beginPath();
        g.arc(s.x, s.y, s.ri, 0, Math.PI * 2);
        g.fill();
    }
    g.restore();

    return c;
}

function __buildL8HellMinigunIconCanvas(iw, ih, color) {
    const scale = 3;
    const c = document.createElement('canvas');
    c.width = iw * scale;
    c.height = ih * scale;
    const g = c.getContext('2d');
    if (!g) return c;

    g.scale(scale, scale);
    g.fillStyle = color;
    g.strokeStyle = color;
    g.lineCap = 'round';
    g.lineJoin = 'round';

    // 1. 枪管束：三排清晰横线（上下行距留足暗缝，绝不糊成一片）
    const barrelRows = [
        { y: 8.2,  h: 1.5 },
        { y: 11.1, h: 1.3 },
        { y: 13.8, h: 1.5 }
    ];
    for (let i = 0; i < barrelRows.length; i++) {
        const r = barrelRows[i];
        g.beginPath();
        g.roundRect(7.8, r.y, 35.6, r.h, 0.55);
        g.fill();
    }

    // 2. 四道竖向固定环（前部三道紧凑 + 中段一道加宽，略探出枪管束上下缘以分清轮廓）
    const clampRings = [
        { x: 10.2, w: 1.8 },
        { x: 14.3, w: 1.8 },
        { x: 18.6, w: 1.8 },
        { x: 28.5, w: 2.9 }
    ];
    for (let i = 0; i < clampRings.length; i++) {
        const cr = clampRings[i];
        g.beginPath();
        g.roundRect(cr.x, 7.35, cr.w, 8.8, 0.65);
        g.fill();
    }

    // 3. 主机匣 / 电机壳体（前阶梯法兰 + 厚实方筒主体 + 后阶梯尾盖）
    g.beginPath();
    g.roundRect(42.8, 7.25, 2.5, 9.0, 0.5);
    g.fill();

    g.beginPath();
    g.roundRect(44.8, 6.15, 23.4, 10.75, 0.8);
    g.fill();

    // 机匣前下沿阶梯下唇
    g.fillRect(45.1, 16.5, 3.8, 1.0);
    // 机匣后端阶梯块
    g.fillRect(67.8, 7.5, 1.4, 8.4);
    g.beginPath();
    g.roundRect(68.2, 10.9, 2.6, 4.7, 0.4);
    g.fill();

    // 4. 顶部提把（前竖柱 + 顶横梁 + 后竖柱，中间镂空清晰）
    g.beginPath();
    g.moveTo(46.2, 6.35);
    g.lineTo(46.2, 1.55);
    g.lineTo(56.8, 1.55);
    g.quadraticCurveTo(58.4, 1.55, 58.4, 3.05);
    g.lineTo(58.4, 6.35);
    g.closePath();
    g.fill();

    // 镂空提把内窗 + 机匣上沿特征窄横槽
    g.save();
    g.globalCompositeOperation = 'destination-out';
    g.beginPath();
    g.roundRect(48.4, 3.3, 7.8, 2.85, 0.35);
    g.fill();
    g.fillRect(51.6, 7.8, 4.2, 0.85);
    g.restore();

    // 5. 机匣下方方盒子（圆柱形电瓶侧面投影，按剪影轮廓照原样绘制）
    g.beginPath();
    g.moveTo(48.8, 16.65);
    g.lineTo(67.7, 16.65);
    g.lineTo(67.7, 21.85);
    g.lineTo(66.5, 22.8);
    g.lineTo(49.4, 22.8);
    g.lineTo(48.8, 22.15);
    g.closePath();
    g.fill();

    // 6. 后连接支架 + 下方两道弧形电源线 + 上翘前倾后握把
    // 后连接横架
    g.fillRect(70.2, 11.1, 10.6, 1.9);
    // 后架下方控制块与尾座
    g.fillRect(76.3, 12.8, 2.7, 3.0);
    g.fillRect(78.2, 10.9, 3.1, 2.7);

    // 两条下方弧形电缆线
    g.lineWidth = 0.82;
    g.beginPath();
    g.moveTo(68.8, 14.8);
    g.quadraticCurveTo(72.6, 17.7, 75.8, 14.3);
    g.stroke();

    g.beginPath();
    g.moveTo(67.5, 18.2);
    g.bezierCurveTo(71.8, 18.9, 74.9, 17.9, 76.7, 15.1);
    g.stroke();

    // 上翘前倾后握把（含前侧拇指扳机凸起与斜切顶帽）
    g.beginPath();
    g.moveTo(78.5, 11.4);
    g.quadraticCurveTo(78.5, 8.2, 76.7, 5.7);
    // 前侧拇指小扳机凸起
    g.lineTo(75.55, 5.55);
    g.lineTo(76.1, 4.45);
    g.lineTo(74.4, 2.45);
    g.quadraticCurveTo(74.1, 1.9, 74.8, 1.55);
    g.lineTo(76.5, 0.95);
    g.quadraticCurveTo(77.3, 0.75, 77.9, 1.4);
    g.lineTo(78.9, 2.9);
    g.quadraticCurveTo(80.8, 6.7, 81.8, 11.35);
    g.closePath();
    g.fill();

    return c;
}

function __getL8HellWeaponIcon(key, iw, ih, color) {
    const cacheKey = key + '_' + iw + 'x' + ih + '_' + color;
    if (!__l8HellWeaponIconCache[cacheKey]) {
        __l8HellWeaponIconCache[cacheKey] = (key === 'triple_shotgun')
            ? __buildL8HellShotgunIconCanvas(iw, ih, color)
            : __buildL8HellMinigunIconCanvas(iw, ih, color);
    }
    return __l8HellWeaponIconCache[cacheKey];
}

function drawL8HellWeaponIcons() {
    if (getCurrentLevelId() !== 'level7_test') return;

    const boxW = 110, boxH = 45;
    const gap = 8;
    const startX = 25;
    const startY = height - boxH - 12;
    const iw = 90, ih = 24;
    const theme = L8_HELL_WEAPON_UI_THEME;
    const isZh = (window.__gameLang === 'zh');

    for (let i = 0; i < L8_HELL_WEAPON_UI_SLOTS.length; i++) {
        const slot = L8_HELL_WEAPON_UI_SLOTS[i];
        const x = startX + slot.slotIndex * (boxW + gap);
        const y = startY;
        const isSelected = !!(currentWeapon && currentWeapon.id === slot.weapon.id);

        const bgFill = isSelected ? theme.selectedBgFill : theme.bgFill;
        const borderColor = isSelected ? theme.selectedBorderColor : theme.borderColor;
        const borderWidth = isSelected ? theme.selectedBorderWidth : theme.borderWidth;
        const textColor = isSelected ? theme.selectedTextColor : theme.accentColor;
        const iconColor = isSelected ? theme.selectedIconColor : theme.accentColor;

        ctx.save();
        // 红框黑底 / L0 风格亮红选中态（独立配色，不影响其他任何 UI）
        ctx.fillStyle = bgFill;
        ctx.fillRect(x, y, boxW, boxH);
        ctx.strokeStyle = borderColor;
        ctx.lineWidth = borderWidth;
        ctx.strokeRect(x, y, boxW, boxH);

        // 武器名（左上，与 L8 现有武器 UI 同字号位置）
        ctx.fillStyle = textColor;
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(isZh ? slot.nameZh : slot.nameEn, x + 5, y + 3);

        // 键位编号（右上，[Q] / [F]）
        ctx.font = '9px monospace';
        ctx.textAlign = 'right';
        ctx.fillText(slot.keyLabel, x + boxW - 5, y + 3);

        // 居中武器剪影图（90x24，3x 超采样离屏缓存保证细节锐利）
        const ix = x + (boxW - iw) / 2;
        const iy = y + 12;
        const iconCanvas = __getL8HellWeaponIcon(slot.key, iw, ih, iconColor);
        const prevSmooth = ctx.imageSmoothingEnabled;
        ctx.imageSmoothingEnabled = true;
        if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(iconCanvas, 0, 0, iconCanvas.width, iconCanvas.height, ix, iy, iw, ih);
        ctx.imageSmoothingEnabled = prevSmooth;

        // 弹药标注（右下，与游戏无限弹药规范一致）
        ctx.fillStyle = textColor;
        ctx.font = '9px monospace';
        ctx.textBaseline = 'alphabetic';
        ctx.textAlign = 'right';
        ctx.fillText('∞', x + boxW - 5, y + boxH - 4);

        ctx.restore();
    }
}

// =========================================================================
// L8 地狱形态本体外观渲染（独立函数，正常玩家 drawAgent 一笔不动）
// 体型、步态周期、朝向与正常模型完全一致；支持三种持枪状态切换
// =========================================================================
const __l8HellFlameState = {
    particles: [],
    lastTime: 0,
    spawnAcc: 0,
    lastPx: null,
    lastPy: null
};

function __updateL8HellFlames(px, py, angle) {
    const now = (typeof performance !== 'undefined') ? performance.now() : Date.now();
    if (!__l8HellFlameState.lastTime) __l8HellFlameState.lastTime = now;
    let dt = (now - __l8HellFlameState.lastTime) / 1000;
    __l8HellFlameState.lastTime = now;
    if (dt < 0) dt = 0;
    if (dt > 0.06) dt = 0.06;
    if (typeof isPaused !== 'undefined' && isPaused) dt = 0;

    // 切关或瞬移时清空旧火苗，避免拉长残影
    if (__l8HellFlameState.lastPx !== null) {
        const jumpDist = Math.hypot(px - __l8HellFlameState.lastPx, py - __l8HellFlameState.lastPy);
        if (jumpDist > 120) __l8HellFlameState.particles.length = 0;
    }
    __l8HellFlameState.lastPx = px;
    __l8HellFlameState.lastPy = py;

    const list = __l8HellFlameState.particles;
    if (dt > 0) {
        // 持续沿身体轮廓外缘生成火苗（刻意避开前方持枪扇区，绝不遮挡枪械与轮廓）
        __l8HellFlameState.spawnAcc += dt * 42;
        while (__l8HellFlameState.spawnAcc >= 1) {
            __l8HellFlameState.spawnAcc -= 1;
            if (list.length >= 28) break;
            // 在身体轮廓外圈选角，避开枪口正前 ±0.52 rad 扇区
            let a = Math.random() * Math.PI * 2;
            let diff = Math.atan2(Math.sin(a - angle), Math.cos(a - angle));
            if (Math.abs(diff) < 0.52) {
                a = angle + (diff >= 0 ? 0.52 : -0.52) + (Math.random() * 0.9) * (diff >= 0 ? 1 : -1);
            }
            const isEmber = (Math.random() < 0.22);
            const r = isEmber ? (6 + Math.random() * 6) : (9.5 + Math.random() * 4.5);
            list.push({
                x: px + Math.cos(a) * r,
                y: py + Math.sin(a) * r,
                vx: (Math.random() - 0.5) * 10,
                vy: isEmber ? -(34 + Math.random() * 24) : -(22 + Math.random() * 22),
                age: 0,
                life: isEmber ? (0.34 + Math.random() * 0.24) : (0.36 + Math.random() * 0.28),
                size: isEmber ? (1.4 + Math.random() * 1.0) : (3.0 + Math.random() * 2.4),
                phase: Math.random() * Math.PI * 2,
                front: isEmber
            });
        }

        for (let i = list.length - 1; i >= 0; i--) {
            const p = list[i];
            p.age += dt;
            if (p.age >= p.life) {
                list.splice(i, 1);
                continue;
            }
            p.x += (p.vx + Math.sin(p.age * 13 + p.phase) * 9) * dt;
            p.y += p.vy * dt;
            p.vy *= (1 - 0.45 * dt);
        }
    }
}

function __drawL8HellFlameLayer(frontLayer) {
    const list = __l8HellFlameState.particles;
    if (!list.length) return;
    ctx.save();
    for (let i = 0; i < list.length; i++) {
        const p = list[i];
        if (Boolean(p.front) !== frontLayer) continue;
        const t = p.age / p.life; // 0 -> 1
        const fadeIn = Math.min(1, t / 0.16);
        const fadeOut = 1 - Math.pow(t, 1.35);
        const alpha = fadeIn * fadeOut * (frontLayer ? 0.78 : 0.88);
        if (alpha <= 0.02) continue;

        const rad = p.size * (1 - 0.58 * t);
        const tipH = rad * (frontLayer ? 1.5 : 2.15);

        if (frontLayer) {
            // 极少量的上飘小火星，落在轮廓顶部上方，不盖住身体和枪
            ctx.fillStyle = t < 0.45
                ? `rgba(254, 240, 138, ${alpha.toFixed(2)})`
                : `rgba(249, 115, 22, ${alpha.toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
            ctx.fill();
        } else {
            // 沿身体轮廓向上窜的橙黄到红渐变火苗舌
            const grad = ctx.createLinearGradient(p.x, p.y + rad * 0.6, p.x, p.y - tipH);
            if (t < 0.35) {
                grad.addColorStop(0, `rgba(253, 224, 71, ${alpha.toFixed(2)})`);
                grad.addColorStop(0.45, `rgba(249, 115, 22, ${(alpha * 0.95).toFixed(2)})`);
                grad.addColorStop(1, `rgba(220, 38, 38, ${(alpha * 0.65).toFixed(2)})`);
            } else {
                grad.addColorStop(0, `rgba(251, 146, 60, ${alpha.toFixed(2)})`);
                grad.addColorStop(0.55, `rgba(220, 38, 38, ${(alpha * 0.9).toFixed(2)})`);
                grad.addColorStop(1, `rgba(127, 29, 29, ${(alpha * 0.35).toFixed(2)})`);
            }
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y - tipH);
            ctx.quadraticCurveTo(p.x + rad * 1.15, p.y - rad * 0.1, p.x, p.y + rad * 0.78);
            ctx.quadraticCurveTo(p.x - rad * 1.15, p.y - rad * 0.1, p.x, p.y - tipH);
            ctx.closePath();
            ctx.fill();
        }
    }
    ctx.restore();
}

// 持枪状态 1：普通武器（位置、角度、尺寸与 L8 正常模型完全一致，配色随地狱形态改为红黑）
function __drawL8HellNormalGun() {
    const gunBlack = '#121114';
    const gunDarkRed = '#3b0d12';
    const gunCrimson = '#991b1b';
    const accentRed = '#FF3344';

    ctx.save();
    ctx.translate(4, 3);
    // 伸缩枪托（红黑）
    ctx.fillStyle = gunBlack;
    ctx.fillRect(-4, -1.5, 4, 3);
    ctx.fillStyle = gunCrimson;
    ctx.fillRect(-3, -2, 2.5, 1);
    // 枪身与机匣（黑底配暗红导轨条）
    ctx.fillStyle = gunBlack;
    ctx.fillRect(0, -2, 17, 4);
    ctx.fillStyle = gunCrimson;
    ctx.fillRect(1, -0.55, 14.5, 1.1);
    ctx.strokeStyle = '#050304';
    ctx.lineWidth = 0.7;
    ctx.strokeRect(0, -2, 17, 4);
    // 弯曲战术弹匣（暗红黑）
    ctx.fillStyle = gunDarkRed;
    ctx.beginPath();
    ctx.moveTo(7, 1);
    ctx.quadraticCurveTo(8, 5, 10, 8);
    ctx.lineTo(8, 8.5);
    ctx.quadraticCurveTo(6, 5, 5, 1);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#050304';
    ctx.lineWidth = 0.65;
    ctx.stroke();
    // 顶部红点瞄具（黑壳 + 亮红点）
    ctx.fillStyle = gunBlack;
    ctx.fillRect(2, -3.2, 7, 1.5);
    ctx.fillStyle = accentRed;
    ctx.fillRect(4.5, -3.6, 2, 1);
    // 侧挂激光器（暗红黑）
    ctx.fillStyle = gunDarkRed;
    ctx.fillRect(6, 1.8, 4.5, 1.5);
    // 快拆消音器（黑身配暗红箍）
    ctx.fillStyle = gunBlack;
    ctx.fillRect(17, -2.5, 6, 5);
    ctx.fillStyle = gunCrimson;
    ctx.fillRect(17.6, -2.2, 1.2, 4.4);
    // 枪口红点指示
    ctx.fillStyle = accentRed;
    ctx.fillRect(22.5, -0.8, 1.5, 1.6);
    ctx.restore();
}

// 持枪状态 2：三管霰弹枪（参考 L0 造型与比例，黑红配色，俯视品字形三根粗枪管严格齐平）
function __drawL8HellTripleShotgun() {
    ctx.save();
    ctx.translate(4, 3);

    // 1. 黑红老式枪托与弯握把
    ctx.fillStyle = '#240b0e';
    ctx.beginPath();
    ctx.moveTo(-4, -2.2);
    ctx.lineTo(-11.2, -3.3);
    ctx.lineTo(-12.2, 4.8);
    ctx.lineTo(-7.2, 5.4);
    ctx.lineTo(-4, 3.0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#070304';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // 枪托暗红饰条
    ctx.fillStyle = '#7f1d1d';
    ctx.fillRect(-10.2, -1.5, 5.5, 2.2);

    // 2. 重型黑铁机匣 + 暗红铆接边框 + 3 个外露击锤
    ctx.fillStyle = '#15161a';
    ctx.fillRect(-4.2, -4.3, 9.4, 8.6);
    ctx.strokeStyle = '#050507';
    ctx.lineWidth = 1.3;
    ctx.strokeRect(-4.2, -4.3, 9.4, 8.6);
    // 机匣侧红线装饰
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(-3.2, -3.5, 7.4, 1.0);
    ctx.fillRect(-3.2, 2.5, 7.4, 1.0);

    // 三个外露击锤（黑底红尖）
    const hammerYs = [-3.3, -0.9, 1.5];
    for (let i = 0; i < hammerYs.length; i++) {
        ctx.fillStyle = '#272930';
        ctx.fillRect(-5.8, hammerYs[i], 2.1, 1.8);
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(-5.8, hammerYs[i] + 0.35, 0.9, 1.1);
    }

    // 3. 黑红前护木 + 暗红铁箍
    ctx.fillStyle = '#290d10';
    ctx.fillRect(2.6, -4.1, 8.6, 8.2);
    ctx.strokeStyle = '#070304';
    ctx.lineWidth = 1.0;
    ctx.strokeRect(2.6, -4.1, 8.6, 8.2);
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(4.6, -4.4, 1.4, 8.8);
    ctx.fillRect(8.6, -4.4, 1.4, 8.8);

    // 4. 品字形三根粗枪管（下二上一，三根枪口严格齐平在 x = 25.4，中间枪管不突出）
    const barrelLen = 20.4;
    const muzzleX = 5 + barrelLen; // 25.4，三管完全齐平
    const lowerBarrels = [
        { y: -4.15, h: 2.55 },
        { y: 1.6,   h: 2.55 }
    ];
    for (let i = 0; i < lowerBarrels.length; i++) {
        const b = lowerBarrels[i];
        ctx.fillStyle = '#17181d';
        ctx.fillRect(5, b.y, barrelLen, b.h);
        // 侧管暗红金属反光棱线
        ctx.fillStyle = '#991b1b';
        ctx.fillRect(5.2, b.y + 0.55, barrelLen - 1.2, 0.75);
        ctx.strokeStyle = '#050507';
        ctx.lineWidth = 0.85;
        ctx.strokeRect(5, b.y, barrelLen, b.h);
        // 下侧两管枪口
        ctx.fillStyle = '#050506';
        ctx.beginPath();
        ctx.arc(muzzleX, b.y + b.h / 2, 1.12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ff3322';
        ctx.beginPath();
        ctx.arc(muzzleX, b.y + b.h / 2, 0.52, 0, Math.PI * 2);
        ctx.fill();
    }

    // 中央上管（品字顶管：居于两下管正中上方并压住两侧内缝，长度与两下管完全齐平于 muzzleX）
    ctx.fillStyle = '#050507';
    ctx.fillRect(5, -2.0, barrelLen, 4.0);
    ctx.fillStyle = '#1f191c';
    ctx.fillRect(5, -1.45, barrelLen, 2.9);
    // 顶管鲜明红金属高光脊与准星
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(5.2, -0.55, barrelLen - 1.2, 1.0);
    ctx.fillStyle = '#fca5a5';
    ctx.fillRect(muzzleX - 2.0, -0.35, 1.4, 0.7);
    ctx.strokeStyle = '#050507';
    ctx.lineWidth = 0.9;
    ctx.strokeRect(5, -1.45, barrelLen, 2.9);
    // 顶管枪口（与两下管齐平，三口品字上中下对齐）
    ctx.fillStyle = '#050506';
    ctx.beginPath();
    ctx.arc(muzzleX, 0, 1.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff4422';
    ctx.beginPath();
    ctx.arc(muzzleX, 0, 0.55, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

// 持枪状态 3：转管机枪（六根并排枪管束 + 固定环 + 身体侧后方大机匣与电瓶；固定第 3 根 12 点位枪管击发）
function __drawL8HellMinigun() {
    ctx.save();
    ctx.translate(L8_MINIGUN_MOUNT.x, L8_MINIGUN_MOUNT.y); // 贴右侧腰际平端，机匣与电瓶落在身体侧后方

    // 1. 侧后方圆柱形电瓶组 + 粗电缆（明显在身体侧后方，轮廓利落不琐碎）
    ctx.fillStyle = '#14151a';
    ctx.strokeStyle = '#050507';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-12.8, 1.4, 9.6, 6.8, 2.2);
    ctx.fill();
    ctx.stroke();
    // 电瓶两端红黑端盖
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(-12.4, 2.2, 1.5, 5.2);
    ctx.fillRect(-4.7, 2.2, 1.5, 5.2);
    // 电瓶连机匣粗电源线
    ctx.strokeStyle = '#1e2026';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(-6.0, 1.8);
    ctx.quadraticCurveTo(-5.5, -1.6, -2.5, -1.2);
    ctx.stroke();

    // 2. 粗壮主机匣（体积明显大于普通武器，黑红硬朗工业块面）
    ctx.fillStyle = '#181a20';
    ctx.strokeStyle = '#050507';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-5.8, -4.8, 14.4, 9.8, 1.8);
    ctx.fill();
    ctx.stroke();
    // 机匣暗红装甲侧条
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(-4.4, -3.6, 11.4, 1.3);
    ctx.fillRect(-4.4, 2.5, 11.4, 1.3);
    // 机匣顶部提把横梁（供左手前握，中轴对准第 3 根击发枪管）
    ctx.fillStyle = '#2b2e36';
    ctx.strokeStyle = '#050507';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.roundRect(-1.5, -1.8, 7.6, 2.6, 0.9);
    ctx.fill();
    ctx.stroke();
    // 机匣后握把支架
    ctx.fillStyle = '#1b1d24';
    ctx.fillRect(-9.2, -1.4, 3.6, 3.0);

    // 3. 六根并排枪管束（黑底托槽 + 六条清晰金属管线 + 四道固定环）
    ctx.fillStyle = '#050507';
    ctx.fillRect(8.4, -5.2, 24.4, 10.4);

    // 开火时枪管束呈现轻微旋转明暗流动，同时第 3 根（12 点位击发位）口端带灼热击发口标示
    const isFiringNow = (typeof player !== 'undefined' && player && player.flashTimer > 0) || (typeof isMouseDown !== 'undefined' && isMouseDown);
    const spinStep = isFiringNow ? (Math.floor(((typeof performance !== 'undefined') ? performance.now() : Date.now()) / 38) % 6) : 0;
    const sixYs = L8_MINIGUN_BARREL_YS;
    for (let i = 0; i < sixYs.length; i++) {
        const by = sixYs[i] - 0.52;
        const rotIdx = (i + spinStep) % 6;
        const isFireBarrel = (i === L8_MINIGUN_FIRE_BARREL_INDEX);
        if (isFireBarrel && isFiringNow) {
            ctx.fillStyle = '#a3564c'; // 12 点位击发枪管略带热金属反光
        } else {
            ctx.fillStyle = (rotIdx === 0 || rotIdx === 5) ? '#4b535e' : ((rotIdx === 2 || rotIdx === 3) ? '#737d8a' : '#5c6572');
        }
        ctx.fillRect(8.6, by, 24.0, 1.05);
    }

    // 4 道竖向固定环（前部三道 + 中段加宽一道，探出枪管束上下缘）
    const clampXs = [
        { x: 16.4, w: 2.5 },
        { x: 23.2, w: 1.7 },
        { x: 26.2, w: 1.7 },
        { x: 29.2, w: 1.9 }
    ];
    for (let i = 0; i < clampXs.length; i++) {
        const c = clampXs[i];
        ctx.fillStyle = '#121318';
        ctx.strokeStyle = '#050507';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.roundRect(c.x, -5.85, c.w, 11.7, 0.6);
        ctx.fill();
        ctx.stroke();
        // 固定环中段微弱暗红金属环线
        ctx.fillStyle = '#991b1b';
        ctx.fillRect(c.x + 0.35, -5.2, Math.max(0.6, c.w - 0.7), 10.4);
    }

    // 第 3 根（固定击发位）枪口端灼红击发口标示
    const fireBarrelY = sixYs[L8_MINIGUN_FIRE_BARREL_INDEX];
    ctx.fillStyle = isFiringNow ? '#ff5522' : '#7f1d1d';
    ctx.fillRect(L8_MINIGUN_MUZZLE_LOCAL_X - 0.7, fireBarrelY - 0.55, 0.9, 1.1);

    ctx.restore();
}

function drawL8HellFormPlayer(x, y, angle, walkCycle, hp, maxHp, alpha = 1.0) {
    __updateL8HellFlames(x, y, angle);

    const hellKey = (currentWeapon && currentWeapon.isL8HellWeapon) ? currentWeapon.hellKey : 'normal';
    const nowSec = ((typeof performance !== 'undefined') ? performance.now() : Date.now()) * 0.001;
    const auraPulse = 1 + Math.sin(nowSec * 2.6) * 0.06;

    ctx.save();
    ctx.globalAlpha = alpha;

    // 1. 脚下淡淡的暗红贴地光晕（范围略大于身体投影，克制不浮夸）
    const auraR = 23 * auraPulse;
    const auraGrad = ctx.createRadialGradient(x, y, 4, x, y, auraR);
    auraGrad.addColorStop(0, 'rgba(155, 18, 22, 0.34)');
    auraGrad.addColorStop(0.58, 'rgba(115, 12, 16, 0.16)');
    auraGrad.addColorStop(1, 'rgba(70, 6, 10, 0)');
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.arc(x, y, auraR, 0, Math.PI * 2);
    ctx.fill();

    // 2. 身体轮廓外缘向上窜的动态火焰层（位于身体与枪后方，绝不遮挡身体轮廓和手上的枪）
    __drawL8HellFlameLayer(false);

    // 3. 旋转到玩家朝向坐标系，严格保持与正常模型一致的体型、步态与朝向
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    // 3.1 四肢·双脚（与正常模型同款 walkCycle 步幅，红身黑边）
    const legOffset = Math.sin(walkCycle) * 5.5;
    const legGrad = ctx.createLinearGradient(-10, 0, -1, 0);
    legGrad.addColorStop(0, '#4a060a');
    legGrad.addColorStop(0.6, '#b91c1c');
    legGrad.addColorStop(1, '#ef233c');

    ctx.fillStyle = legGrad;
    ctx.strokeStyle = '#050202';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-9, -11.5 + legOffset, 8, 6, 2.5);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.roundRect(-9, 5.5 - legOffset, 8, 6, 2.5);
    ctx.fill();
    ctx.stroke();

    // 3.2 躯干（暗红到亮红渐变填充 + 粗黑描边，与正常模型同尺寸）
    const torsoGrad = ctx.createRadialGradient(2, 0, 1.5, -2, 0, 14);
    torsoGrad.addColorStop(0, '#ff3b30');
    torsoGrad.addColorStop(0.55, '#c8141e');
    torsoGrad.addColorStop(1, '#450509');

    ctx.fillStyle = torsoGrad;
    ctx.strokeStyle = '#050202';
    ctx.lineWidth = 2.7;
    ctx.beginPath();
    ctx.roundRect(-10, -10, 18, 20, 5.2);
    ctx.fill();
    ctx.stroke();

    // 细微肩部肌肉轮廓线（近看分清躯干与双肩，不加任何战术背心/装备杂件）
    ctx.strokeStyle = 'rgba(20, 2, 4, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-4.5, -8.5);
    ctx.quadraticCurveTo(2.5, -6.5, 4.5, -3.5);
    ctx.moveTo(-4.5, 8.5);
    ctx.quadraticCurveTo(2.5, 6.5, 4.5, 3.5);
    ctx.stroke();

    // 3.3 玩家护盾环保留（若持有护盾，不破坏既有反馈）
    if (player.shield > 0) {
        ctx.strokeStyle = '#FF3344';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, 20, 0, Math.PI * 2);
        ctx.stroke();
    }

    // 3.4 四肢·双臂（从双肩连向不同持枪状态的握持位置，红身黑边）
    let leftHand, rightHand;
    if (hellKey === 'triple_shotgun') {
        leftHand = { x: 10.5, y: -1.2 };
        rightHand = { x: 4.0, y: 3.4 };
    } else if (hellKey === 'minigun') {
        leftHand = { x: 8.8, y: 2.2 };
        rightHand = { x: -3.2, y: 8.0 };
    } else {
        leftHand = { x: 14, y: -2 };
        rightHand = { x: 5, y: 5 };
    }

    // 上臂连段（在枪下层绘制，避免盖住枪身；暗红到亮红渐变 + 粗黑描边）
    const armPairs = [
        { sx: 1.5, sy: -8.4, ex: leftHand.x, ey: leftHand.y },
        { sx: 1.5, sy: 8.4,  ex: rightHand.x, ey: rightHand.y }
    ];
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#050202';
    ctx.lineWidth = 6.2;
    ctx.beginPath();
    for (let i = 0; i < armPairs.length; i++) {
        ctx.moveTo(armPairs[i].sx, armPairs[i].sy);
        ctx.lineTo(armPairs[i].ex, armPairs[i].ey);
    }
    ctx.stroke();

    for (let i = 0; i < armPairs.length; i++) {
        const a = armPairs[i];
        const armGrad = ctx.createLinearGradient(a.sx, a.sy, a.ex, a.ey);
        armGrad.addColorStop(0, '#6e0a10');
        armGrad.addColorStop(0.55, '#c8141e');
        armGrad.addColorStop(1, '#ef233c');
        ctx.strokeStyle = armGrad;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(a.sx, a.sy);
        ctx.lineTo(a.ex, a.ey);
        ctx.stroke();
    }

    // 3.5 三种持枪状态（切换时只换手上的枪，身体外观不变）
    if (hellKey === 'triple_shotgun') {
        __drawL8HellTripleShotgun();
    } else if (hellKey === 'minigun') {
        __drawL8HellMinigun();
    } else {
        __drawL8HellNormalGun();
    }

    // 3.6 双手握持手掌（暗红到亮红渐变 + 粗黑描边，渐变以各自手心为中心）
    const hands = [leftHand, rightHand];
    ctx.strokeStyle = '#050202';
    ctx.lineWidth = 1.9;
    for (let i = 0; i < hands.length; i++) {
        const h = hands[i];
        const hGrad = ctx.createRadialGradient(h.x + 0.5, h.y - 0.3, 0.4, h.x, h.y, 3.1);
        hGrad.addColorStop(0, '#ff453a');
        hGrad.addColorStop(0.6, '#c8141e');
        hGrad.addColorStop(1, '#5c070d');
        ctx.fillStyle = hGrad;
        ctx.beginPath();
        ctx.arc(h.x, h.y, 2.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    }

    // 开火枪口焰（跟随当前持枪口位置；转管机枪精确对准第 3 根 12 点位击发枪管口）
    if (player.flashTimer > 0) {
        const fx = (hellKey === 'minigun')
            ? (L8_MINIGUN_MOUNT.x + L8_MINIGUN_MUZZLE_LOCAL_X + 1.4)
            : (hellKey === 'triple_shotgun' ? 29.4 : 28);
        const fy = (hellKey === 'minigun')
            ? (L8_MINIGUN_MOUNT.y + L8_MINIGUN_BARREL_YS[L8_MINIGUN_FIRE_BARREL_INDEX])
            : 3;
        const fr = (hellKey === 'minigun') ? 8.2 : (hellKey === 'triple_shotgun' ? 9 : 7.5);
        ctx.fillStyle = (hellKey === 'normal') ? '#FF9900' : '#FF3300';
        ctx.beginPath();
        ctx.arc(fx, fy, fr, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(fx, fy, fr * 0.48, 0, Math.PI * 2);
        ctx.fill();
    }

    // 3.7 头部（红身黑边，与正常头盔同位置同尺寸；无五官细节，只留一对朝前的亮黄/亮白发光眼点）
    const headGrad = ctx.createRadialGradient(1.5, 0, 1.0, -0.5, 0, 9.2);
    headGrad.addColorStop(0, '#ff4b3e');
    headGrad.addColorStop(0.55, '#c8121e');
    headGrad.addColorStop(1, '#470509');

    ctx.fillStyle = headGrad;
    ctx.strokeStyle = '#050202';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(-0.5, 0, 8.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 一对发光眼睛（亮黄外晕 + 亮白眼芯，随玩家朝向清晰指示正面方向）
    const eyeYs = [-2.95, 2.95];
    for (let i = 0; i < eyeYs.length; i++) {
        const ey = eyeYs[i];
        ctx.fillStyle = 'rgba(254, 215, 64, 0.42)';
        ctx.beginPath();
        ctx.arc(5.1, ey, 2.4, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.ellipse(5.3, ey, 1.55, 1.1, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(5.6, ey, 0.65, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.restore(); // 结束玩家局部坐标系

    // 4. 极少量向上飘散的微小火星（落在人物上方外缘，不遮挡身体与枪）
    __drawL8HellFlameLayer(true);

    ctx.restore();
}

function draw() {
    if (!ensureCanvas()) return;
    if (window.__viewState && window.__viewState !== 'playing') {
        ctx.fillStyle = '#020403';
        ctx.fillRect(0, 0, width, height);
        return;
    }
    const levelId = getCurrentLevelId();
    
    // Calculate smooth camera scroll position for Level 4 Yacht, Level 0 Test, and Level 6 Train
    if (levelId === 'level4_yacht') {
        const mapWidth = window.level4MapWidth || 2400;
        const targetCamX = player.x - width / 2;
        window.cameraX = Math.max(0, Math.min(Math.max(0, mapWidth - width), targetCamX));
        window.cameraY = height > 700 ? -(height - 700) / 2 : 0;
    } else if (levelId === 'level0_test') {
        const mapWidth = window.level0MapWidth || 2300;
        const mapHeight = window.level0MapHeight || 1000;
        const targetCamX = player.x - width / 2;
        window.cameraX = Math.max(0, Math.min(Math.max(0, mapWidth - width), targetCamX));
        if (mapHeight > height) {
            const targetCamY = player.y - height / 2;
            window.cameraY = Math.max(0, Math.min(mapHeight - height, targetCamY));
        } else {
            window.cameraY = 0; // Prevent negative Y inversion on 1080p / high-res displays
        }
    } else if (levelId === 'level6_train') {
        const mapWidth = window.level6MapWidth || 7200;
        const mapHeight = window.level6MapHeight || 240;
        const targetCamX = player.x - width / 2;
        window.cameraX = Math.max(0, Math.min(Math.max(0, mapWidth - width), targetCamX));
        window.cameraY = -(height - mapHeight) / 2;
    } else if (levelId === 'level7_lab' || levelId === 'level7_test') {
        const mapWidth = window.level7TestMapWidth || window.level7MapWidth || 3200;
        const mapHeight = window.level7TestMapHeight || window.level7MapHeight || 2400;
        const targetCamX = player.x - width / 2;
        window.cameraX = Math.max(0, Math.min(Math.max(0, mapWidth - width), targetCamX));
        if (mapHeight > height) {
            const targetCamY = player.y - height / 2;
            window.cameraY = Math.max(0, Math.min(mapHeight - height, targetCamY));
        } else {
            window.cameraY = -(height - mapHeight) / 2;
        }
    } else {
        window.cameraX = 0;
        window.cameraY = 0;
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, width, height);
    
    ctx.save();
    try {
        if (levelId === 'level4_yacht' || (levelId === 'level0_test' || levelId === 'level6_train') || levelId === 'level7_lab' || levelId === 'level7_test') {
            ctx.translate(-(window.cameraX || 0), -(window.cameraY || 0));
        // 打击感：震屏（juice.js 创伤值系统，2026-11-01）
        try {
            if (typeof window.__juiceGetShake === 'function') {
                const sh = window.__juiceGetShake();
                if (sh && isFinite(sh[0]) && isFinite(sh[1])) ctx.translate(sh[0], sh[1]);
            }
        } catch (e7) {}
        } else {
            const levelW = 1280, levelH = 720;
            const viewScale = Math.min(width / levelW, height / levelH) || 1;
            const offsetX = (width - levelW * viewScale) / 2;
            const offsetY = (height - levelH * viewScale) / 2;
            ctx.translate(offsetX, offsetY);
            ctx.scale(viewScale, viewScale);
            // 打击感：震屏（2026-11-02 补上——之前只在 camera 分支调用，level1/2/3/5 从未生效）
            // 注意：在 scale 之后调用，shake 位移会被 viewScale 缩放，手感与 camera 关卡一致
            try {
                if (typeof window.__juiceGetShake === 'function') {
                    const sh = window.__juiceGetShake();
                    if (sh && isFinite(sh[0]) && isFinite(sh[1])) ctx.translate(sh[0], sh[1]);
                }
            } catch (e8) {}
        }

        // Viewport bounds calculation in scaled map coordinates for full-bleed background rendering
        const levelW = 1280, levelH = 720;
        const currentScale = Math.min(width / levelW, height / levelH) || 1;
        const currentOffsetX = (width - levelW * currentScale) / 2;
        const currentOffsetY = (height - levelH * currentScale) / 2;
        const minScreenX = -currentOffsetX / currentScale;
        const maxScreenX = (width - currentOffsetX) / currentScale;
        const minScreenY = -currentOffsetY / currentScale;
        const maxScreenY = (height - currentOffsetY) / currentScale;
    
    if (levelId === 'level1_airport') {
        // 1. 机场关卡：现代大理石感灰色瓷砖地板 (全屏无黑边无缝平铺)
        ctx.fillStyle = '#4B5358'; 
        ctx.fillRect(minScreenX, minScreenY, maxScreenX - minScreenX, maxScreenY - minScreenY);
        
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.48)'; 
        ctx.lineWidth = 1.3;
        const gridStartX = Math.floor(minScreenX / 50) * 50;
        const gridEndX = Math.ceil(maxScreenX / 50) * 50;
        const gridStartY = Math.floor(minScreenY / 50) * 50;
        const gridEndY = Math.ceil(maxScreenY / 50) * 50;
        for(let x = gridStartX; x <= gridEndX; x += 50) { ctx.beginPath(); ctx.moveTo(x, minScreenY); ctx.lineTo(x, maxScreenY); ctx.stroke(); }
        for(let y = gridStartY; y <= gridEndY; y += 50) { ctx.beginPath(); ctx.moveTo(minScreenX, y); ctx.lineTo(maxScreenX, y); ctx.stroke(); }
    } else if (levelId === 'level0_test') {
        // 0. 测试关卡：地狱深渊深邃黑红底色（无网格、无外框，仅保留实际地形与环境元素）
        const mapW = window.level0MapWidth || 3200;
        const mapH = window.level0MapHeight || 1000;
        ctx.fillStyle = '#060202';
        ctx.fillRect(-2000, -2000, mapW + 4000, mapH + 4000);
    } else if (levelId === 'level6_train') {
        // 6. 远东装甲列车与西伯利亚极寒雪原（7200px × 240px，长宽比 30:1）
        const mapW = window.level6MapWidth || 7200;
        const mapH = window.level6MapHeight || 240;
        const viewH = height || 720;
        const camX = window.cameraX || 0;
        const camY = window.cameraY || -(viewH - mapH) / 2;
        const viewW = width || 1200;

        // =========================================================================
        // 1. 远东极寒积雪雪原背景（Far East Snowy Tundra - 柔和冷调渐变与自然雪原）
        // =========================================================================
        // 北侧远景雪原 (y < 0) 覆盖整个视口上方空域
        // 2026-11-01：渐变加深，不再是纯白——远景更蓝，层次更分明
        const northSkyTop = camY - 400;
        const northSnowGrad = ctx.createLinearGradient(0, northSkyTop, 0, 0);
        northSnowGrad.addColorStop(0, '#3d5a76');     // 远景深蓝冻原
        northSnowGrad.addColorStop(0.35, '#6b8cae');  // 中景冷杉雪雾层
        northSnowGrad.addColorStop(0.7, '#a8c0d8');   // 浅蓝积雪层
        northSnowGrad.addColorStop(1, '#d0e0ee');     // 近轨积雪层
        ctx.fillStyle = northSnowGrad;
        ctx.fillRect(camX - 600, northSkyTop, viewW + 1200, -northSkyTop + 10);

        // 南侧近景雪原 (y > mapH) 覆盖整个视口下方空域
        const southSkyBottom = camY + viewH + 400;
        const southSnowGrad = ctx.createLinearGradient(0, mapH, 0, southSkyBottom);
        southSnowGrad.addColorStop(0, '#d0e0ee');     // 近轨积雪层
        southSnowGrad.addColorStop(0.3, '#a8c0d8');   // 浅蓝积雪层
        southSnowGrad.addColorStop(0.65, '#6b8cae');  // 冻原雪地
        southSnowGrad.addColorStop(1, '#3d5a76');     // 远景深蓝
        ctx.fillStyle = southSnowGrad;
        ctx.fillRect(camX - 600, mapH - 10, viewW + 1200, southSkyBottom - mapH + 20);

        // 远东雪原细节装饰：远景针叶林剪影、风吹雪纹理、冻原积雪起伏 (仅外部雪地背景流动)
        const trainSpeed = 520; // 模拟列车巡航时速 (px/s)
        const now = performance.now() / 1000;

        ctx.save();
        // (A) 远景针叶冷杉林剪影 (北侧远景雪原 - 0.22倍远景视差缓慢后退)
        // 2026-11-01：错落分布 + 树整体在车体上方 (y<-12)，不被遮挡
        ctx.fillStyle = 'rgba(70, 95, 120, 0.42)';
        const treeStep = 42;
        const treeOffset = (now * (trainSpeed * 0.22)) % treeStep;
        for (let treeX = camX - 120 - treeOffset; treeX < camX + viewW + 120; treeX += treeStep) {
            const worldIdx = Math.round((treeX + now * (trainSpeed * 0.22)) / treeStep);
            const treeH = 30 + Math.abs((worldIdx * 17) % 26);
            // 哈希式错落：避免斜线规律
            const hashN = Math.abs(Math.sin(worldIdx * 12.9898) * 43758.5453) % 1;
            const treeY = camY + 24 + hashN * Math.max(30, Math.abs(camY) - 110);
            // 钳制：树底不超过 y=-12
            const clampedY = Math.min(treeY, -12 - treeH);
            ctx.beginPath();
            ctx.moveTo(treeX, clampedY);
            ctx.lineTo(treeX - 10, clampedY + treeH);
            ctx.lineTo(treeX + 10, clampedY + treeH);
            ctx.closePath();
            ctx.fill();
        }

        // (A2) 远景针叶冷杉林剪影 (南侧远景雪原 - 与北侧对称，0.22倍视差)
        // 2026-11-01：与北侧用完全相同的分布逻辑（用户确认北侧错落好看），仅垂直镜像；
        // 树整体在车体下方 (y>252)，不被遮挡
        ctx.fillStyle = 'rgba(70, 95, 120, 0.42)';
        for (let treeX = camX - 120 - treeOffset; treeX < camX + viewW + 120; treeX += treeStep) {
            const worldIdx = Math.round((treeX + now * (trainSpeed * 0.22)) / treeStep);
            const treeH = 34 + Math.abs((worldIdx * 17) % 28);
            // 与北侧同式：基座在 280~500 之间错落
            const treeBaseY = 280 + Math.abs((worldIdx * 7) % 220);
            // 钳制：树尖不低于 y=252（不戳进车体）
            const clampedBase = Math.max(treeBaseY, 252 + treeH);
            ctx.beginPath();
            ctx.moveTo(treeX, clampedBase - treeH);
            ctx.lineTo(treeX - 10, clampedBase);
            ctx.lineTo(treeX + 10, clampedBase);
            ctx.closePath();
            ctx.fill();
        }

        // (B) 柔和风吹雪痕与积雪起伏线条 (严格限制在外部雪原 y < -28 与 y > mapH + 28)
        ctx.strokeStyle = 'rgba(240, 246, 252, 0.45)';
        ctx.lineWidth = 1.8;
        const waveOffset = now * (trainSpeed * 0.40);
        for (let dy = camY + 30; dy < -28; dy += 32) {
            ctx.beginPath();
            for (let dx = camX - 150; dx < camX + viewW + 150; dx += 80) {
                const waveY = dy + Math.sin((dx + dy + waveOffset) * 0.012) * 7;
                if (dx === camX - 150) ctx.moveTo(dx, waveY);
                else ctx.lineTo(dx, waveY);
            }
            ctx.stroke();
        }
        for (let dy = mapH + 34; dy < camY + viewH - 30; dy += 32) {
            ctx.beginPath();
            for (let dx = camX - 150; dx < camX + viewW + 150; dx += 80) {
                const waveY = dy + Math.sin((dx - dy + waveOffset) * 0.012) * 7;
                if (dx === camX - 150) ctx.moveTo(dx, waveY);
                else ctx.lineTo(dx, waveY);
            }
            ctx.stroke();
        }

        // (C) 雪原地面高速掠过的积雪斑块 (在外部雪地上向后飞掠)
        ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
        const snowPatchStep = 64;
        const snowPatchOffset = (now * trainSpeed) % snowPatchStep;
        for (let spx = camX - 80 - snowPatchOffset; spx < camX + viewW + 80; spx += snowPatchStep) {
            const spIdx = Math.round((spx + now * trainSpeed) / snowPatchStep);
            // 北侧外部雪原地面雪斑
            const pyNorth = -32 - Math.abs((spIdx * 19) % 36);
            ctx.fillRect(spx, pyNorth, 16 + (spIdx % 10), 3);
            // 南侧外部雪原地面雪斑
            const pySouth = mapH + 32 + Math.abs((spIdx * 23) % 36);
            ctx.fillRect(spx + 12, pySouth, 18 + (spIdx % 8), 3);
        }

        // (D) 极速飞驰暴风雪流与飞雪粒子
        // 2026-11-01：雪花加密 160→300
        if (!window.level0SnowParticles) {
            window.level0SnowParticles = [];
            for (let i = 0; i < 300; i++) {
                window.level0SnowParticles.push({
                    relX: Math.random() * (width + 300) - 100,
                    y: camY - 100 + Math.random() * (height + 200),
                    speedX: 5.5 + Math.random() * 8.5,
                    speedY: 1.2 + Math.random() * 3.2,
                    size: 1.0 + Math.random() * 2.2,
                    alpha: 0.28 + Math.random() * 0.52,
                    trail: 6 + Math.random() * 12
                });
            }
        }

        ctx.lineCap = 'round';
        const snowPool = window.level0SnowParticles;
        const totalW = viewW + 300;
        const minY = camY - 120;
        const maxY = camY + viewH + 120;

        for (let i = 0; i < snowPool.length; i++) {
            const p = snowPool[i];
            p.relX -= p.speedX;
            p.y += p.speedY;

            if (p.relX < -150) {
                p.relX = viewW + Math.random() * 150;
                p.y = minY + Math.random() * Math.max(50, maxY - minY);
            }
            if (p.y > maxY || p.y < minY) {
                p.y = minY + Math.random() * Math.max(50, maxY - minY);
                p.relX = Math.random() * totalW - 100;
            }

            const worldX = camX + p.relX;
            const worldY = p.y;

            if (worldY < 12 || worldY > mapH - 12 || worldX > mapW) {
                ctx.strokeStyle = `rgba(240, 248, 255, ${p.alpha})`;
                ctx.lineWidth = p.size;
                ctx.beginPath();
                ctx.moveTo(worldX, worldY);
                ctx.lineTo(worldX + p.trail, worldY - p.trail * 0.35);
                ctx.stroke();
            }
        }
        ctx.restore();

        // =========================================================================
        // 2. 列车外层重装甲外壳、加固装甲肋梁与合金底板 (Train Outer Armored Hull)
        // [严格保持静态 - 属于列车外层装甲本体，绝对静止不移动]
        // =========================================================================
        // 北侧列车装甲外沿底板 (y: -26 ~ 0) - 静态固定
        ctx.fillStyle = '#243b53';
        ctx.fillRect(-800, -26, mapW + 1600, 26);
        ctx.fillStyle = 'rgba(217, 226, 236, 0.25)'; // 静态装甲铆钉点缀
        const minBoltX = Math.max(-700, Math.floor((camX - 80) / 24) * 24);
        const maxBoltX = Math.min(mapW + 700, Math.ceil((camX + viewW + 80) / 24) * 24);
        for (let sx = minBoltX; sx <= maxBoltX; sx += 24) {
            ctx.fillRect(sx + Math.abs((sx * 3) % 12), -22 + Math.abs((sx * 7) % 18), 4, 3);
        }

        // 南侧列车装甲外沿底板 (y: mapH ~ mapH + 26) - 静态固定
        ctx.fillStyle = '#243b53';
        ctx.fillRect(-800, mapH, mapW + 1600, 26);
        ctx.fillStyle = 'rgba(217, 226, 236, 0.25)';
        for (let sx = minBoltX; sx <= maxBoltX; sx += 24) {
            ctx.fillRect(sx + Math.abs((sx * 5) % 12), mapH + 4 + Math.abs((sx * 3) % 18), 4, 3);
        }

        // 列车外层装甲加固肋梁 (Armor Rib Brackets - 静态固定)
        ctx.fillStyle = '#102a43';
        ctx.strokeStyle = '#0b1d30';
        ctx.lineWidth = 1;
        const minTieX = Math.max(-800, Math.floor((camX - 60) / 28) * 28);
        const maxTieX = Math.min(mapW + 800, Math.ceil((camX + viewW + 60) / 28) * 28);
        for (let tieX = minTieX; tieX <= maxTieX; tieX += 28) {
            // 北侧装甲肋梁
            ctx.fillRect(tieX, -24, 12, 24);
            ctx.strokeRect(tieX, -24, 12, 24);
            // 南侧装甲肋梁
            ctx.fillRect(tieX, mapH, 12, 24);
            ctx.strokeRect(tieX, mapH, 12, 24);
        }

        // 列车外层重装甲合金防撞板 (Heavy Armor Alloy Plates - 静态固定)
        ctx.fillStyle = '#627d98';
        ctx.fillRect(-800, -10, mapW + 1600, 4);
        ctx.fillStyle = '#9fb3c8'; // 钢板反光高光线
        ctx.fillRect(-800, -9, mapW + 1600, 1.5);

        ctx.fillStyle = '#627d98';
        ctx.fillRect(-800, mapH + 6, mapW + 1600, 4);
        ctx.fillStyle = '#9fb3c8';
        ctx.fillRect(-800, mapH + 7, mapW + 1600, 1.5);

        // =========================================================================
        // 3. 装甲列车车身甲板与 6 大专属车厢地面 (Armored Train 6 Carriage Distinct Floors)
        // =========================================================================
        // --- CAR 1: 客舱 (0 ~ 1200) ---
        if (camX < 1250) {
            ctx.fillStyle = '#1e293b'; // 深灰蓝工装防滑橡胶
            ctx.fillRect(0, 0, 1200, mapH);
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
            ctx.lineWidth = 1.0;
            for (let x = 0; x < 1200; x += 40) {
                ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, mapH); ctx.stroke();
            }
            for (let y = 0; y < mapH; y += 40) {
                ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1200, y); ctx.stroke();
            }
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(0, mapH / 2 - 32, 1200, 64);
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
            ctx.lineWidth = 1.2;
            ctx.strokeRect(0, mapH / 2 - 32, 1200, 64);
        }

        // --- CAR 2: 餐车 (1200 ~ 2400) ---
        if (camX + viewW > 1150 && camX < 2450) {
            ctx.fillStyle = '#2b1810'; // 优雅复古核桃木
            ctx.fillRect(1200, 0, 1200, mapH);
            ctx.strokeStyle = '#3d2217';
            ctx.lineWidth = 1.2;
            for (let ty = 12; ty < mapH - 10; ty += 18) {
                ctx.beginPath(); ctx.moveTo(1200, ty); ctx.lineTo(2400, ty); ctx.stroke();
            }
        }

        // --- CAR 3: VIP 豪华套房 (2400 ~ 3600) ---
        if (camX + viewW > 2350 && camX < 3650) {
            ctx.fillStyle = '#2b0b14'; // 奢华深红丝绒底色
            ctx.fillRect(2400, 0, 1200, mapH);
            ctx.fillStyle = '#450d1d';
            ctx.fillRect(2400, mapH / 2 - 28, 1200, 56);
            ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
            ctx.lineWidth = 1.0;
            ctx.beginPath();
            ctx.moveTo(2400, mapH / 2 - 28); ctx.lineTo(3600, mapH / 2 - 28);
            ctx.moveTo(2400, mapH / 2 + 28); ctx.lineTo(3600, mapH / 2 + 28);
            ctx.stroke();
        }

        // --- CAR 4: 控制室 (3600 ~ 4800) ---
        if (camX + viewW > 3550 && camX < 4850) {
            ctx.fillStyle = '#0a101d'; // 科技深碳黑防静电
            ctx.fillRect(3600, 0, 1200, mapH);
            ctx.strokeStyle = 'rgba(6, 182, 212, 0.28)';
            ctx.lineWidth = 1.4;
            for (let cx = 3600; cx < 4800; cx += 80) {
                ctx.beginPath(); ctx.moveTo(cx, 0); ctx.lineTo(cx, mapH); ctx.stroke();
            }
            for (let cy = 0; cy < mapH; cy += 60) {
                ctx.beginPath(); ctx.moveTo(3600, cy); ctx.lineTo(4800, cy); ctx.stroke();
            }
        }

        // --- CAR 5: 引擎室 (4800 ~ 6000) ---
        if (camX + viewW > 4750 && camX < 6050) {
            ctx.fillStyle = '#121214'; // 重型深黑工业钢板
            ctx.fillRect(4800, 0, 1200, mapH);
            const heatGrad = ctx.createLinearGradient(4800, 0, 6000, 0);
            heatGrad.addColorStop(0, 'rgba(249, 115, 22, 0.08)');
            heatGrad.addColorStop(0.3, 'rgba(239, 68, 68, 0.18)');
            heatGrad.addColorStop(0.7, 'rgba(249, 115, 22, 0.18)');
            heatGrad.addColorStop(1, 'rgba(239, 68, 68, 0.08)');
            ctx.fillStyle = heatGrad;
            ctx.fillRect(4800, 10, 1200, mapH - 20);

            ctx.strokeStyle = 'rgba(249, 115, 22, 0.25)';
            ctx.lineWidth = 1.0;
            for (let gx = 4800; gx < 6000; gx += 30) {
                ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, mapH); ctx.stroke();
            }
            for (let gy = 0; gy < mapH; gy += 30) {
                ctx.beginPath(); ctx.moveTo(4800, gy); ctx.lineTo(6000, gy); ctx.stroke();
            }
        }

        // --- CAR 6: 货仓与步战车运输车厢 (6000 ~ 7200) ---
        if (camX + viewW > 5950) {
            ctx.fillStyle = '#17202a';
            ctx.fillRect(6000, 0, 1200, mapH);
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(6325, 58, 350, 26);
            ctx.fillRect(6325, mapH - 84, 350, 26);
            ctx.strokeStyle = 'rgba(71, 85, 105, 0.6)';
            ctx.lineWidth = 1.2;
            ctx.strokeRect(6325, 58, 350, 26);
            ctx.strokeRect(6325, mapH - 84, 350, 26);

            ctx.strokeStyle = 'rgba(100, 116, 139, 0.25)';
            ctx.lineWidth = 1.0;
            ctx.beginPath();
            ctx.moveTo(6000, 36); ctx.lineTo(7180, 36);
            ctx.moveTo(6000, mapH - 36); ctx.lineTo(7180, mapH - 36);
            ctx.stroke();

            ctx.strokeStyle = 'rgba(234, 179, 8, 0.45)';
            ctx.lineWidth = 1.6;
            ctx.setLineDash([8, 6]);
            ctx.strokeRect(6045, 48, 240, mapH - 96);
            ctx.strokeRect(6315, 48, 370, mapH - 96);
            ctx.strokeRect(6710, 48, 120, mapH - 96);
            ctx.strokeRect(6860, 48, 120, mapH - 96);
            ctx.strokeRect(7010, 48, 130, mapH - 96);
            ctx.setLineDash([]);

            ctx.font = 'bold 8px monospace';
            ctx.fillStyle = 'rgba(234, 179, 8, 0.45)';
            ctx.textAlign = 'center';
            ctx.fillText('BAY 01: CARGO', 6165, mapH / 2 - 4);
            ctx.fillText('BAY 02: COMBAT IFV', 6500, mapH / 2 - 4);
            ctx.fillText('BAY 03: SUPPLIES', 6770, mapH / 2 - 4);
            ctx.fillText('BAY 04: RAILS', 6920, mapH / 2 - 4);
            ctx.fillText('BAY 05: TOOLS', 7075, mapH / 2 - 4);
            ctx.textAlign = 'left';

            ctx.strokeStyle = 'rgba(71, 85, 105, 0.4)';
            ctx.lineWidth = 1.6;
            ctx.strokeRect(7150, 48, 30, mapH - 96);
        }

        // =========================================================================
        // 4. 车厢间风挡贯通处与工业黄黑警戒条纹 (Vestibule Gangways at car junctions)
        // =========================================================================
        const carJunctions = [1200, 2400, 3600, 4800, 6000];
        carJunctions.forEach(jx => {
            if (jx < camX - 60 || jx > camX + viewW + 60) return;
            ctx.fillStyle = '#0b1329';
            ctx.fillRect(jx - 18, 0, 36, mapH);
            
            ctx.save();
            ctx.beginPath();
            ctx.rect(jx - 12, 10, 24, mapH - 20);
            ctx.clip();
            ctx.fillStyle = '#eab308';
            ctx.fillRect(jx - 12, 10, 24, mapH - 20);
            ctx.fillStyle = '#0f172a';
            for (let sy = -20; sy < mapH + 30; sy += 16) {
                ctx.beginPath();
                ctx.moveTo(jx - 14, sy);
                ctx.lineTo(jx + 14, sy + 16);
                ctx.lineTo(jx + 14, sy + 24);
                ctx.lineTo(jx - 14, sy + 8);
                ctx.closePath();
                ctx.fill();
            }
            ctx.restore();

            ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
            ctx.lineWidth = 2.0;
            ctx.strokeRect(jx - 16, 8, 32, mapH - 16);
        });

        // =========================================================================
        // 5. 车头重型除雪排障装甲犁与强光探照灯 (Locomotive Cowcatcher & Headlights)
        // =========================================================================
        ctx.save();
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(mapW, 10);
        ctx.lineTo(mapW + 65, mapH / 2);
        ctx.lineTo(mapW, mapH - 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        const lightGrad = ctx.createLinearGradient(mapW + 65, mapH / 2, mapW + 350, mapH / 2);
        lightGrad.addColorStop(0, 'rgba(254, 240, 138, 0.65)');
        lightGrad.addColorStop(0.3, 'rgba(250, 204, 21, 0.25)');
        lightGrad.addColorStop(1, 'rgba(250, 204, 21, 0)');
        ctx.fillStyle = lightGrad;
        ctx.beginPath();
        ctx.moveTo(mapW + 65, mapH / 2 - 15);
        ctx.lineTo(mapW + 350, mapH / 2 - 85);
        ctx.lineTo(mapW + 350, mapH / 2 + 85);
        ctx.lineTo(mapW + 65, mapH / 2 + 15);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

    } else if (levelId === 'level5_hotel') {
        // 5. 闪灵红 (The Shining) 酒店大堂经典红色配色与橙黄几何格纹 (全屏无缝平铺)
        ctx.fillStyle = '#5C060B'; 
        ctx.fillRect(minScreenX, minScreenY, maxScreenX - minScreenX, maxScreenY - minScreenY);
        
        ctx.strokeStyle = 'rgba(234, 88, 12, 0.32)'; // 暖橙色格缝
        ctx.lineWidth = 1.4;
        const gridStartX = Math.floor(minScreenX / 60) * 60;
        const gridEndX = Math.ceil(maxScreenX / 60) * 60;
        const gridStartY = Math.floor(minScreenY / 60) * 60;
        const gridEndY = Math.ceil(maxScreenY / 60) * 60;
        for(let x = gridStartX; x <= gridEndX; x += 60) { ctx.beginPath(); ctx.moveTo(x, minScreenY); ctx.lineTo(x, maxScreenY); ctx.stroke(); }
        for(let y = gridStartY; y <= gridEndY; y += 60) { ctx.beginPath(); ctx.moveTo(minScreenX, y); ctx.lineTo(maxScreenX, y); ctx.stroke(); }
        
        // 对角线编织
        ctx.strokeStyle = 'rgba(234, 88, 12, 0.12)';
        ctx.lineWidth = 1.0;
        for (let x = minScreenX - (maxScreenY - minScreenY); x < maxScreenX; x += 120) {
            ctx.beginPath();
            ctx.moveTo(x, minScreenY);
            ctx.lineTo(x + (maxScreenY - minScreenY), maxScreenY);
            ctx.stroke();
        }
    } else if (levelId === 'level3_bank') {
        // 3. 银行与金库关卡：夜间行动模式，深海极夜蓝底色与暗蓝战术瓷砖格纹 (全屏无缝平铺)
        ctx.fillStyle = '#0B132B'; 
        ctx.fillRect(minScreenX, minScreenY, maxScreenX - minScreenX, maxScreenY - minScreenY);
        
        ctx.strokeStyle = 'rgba(59, 130, 246, 0.12)'; // 柔和暗蓝网格缝
        ctx.lineWidth = 1.0;
        const gridStartX = Math.floor(minScreenX / 50) * 50;
        const gridEndX = Math.ceil(maxScreenX / 50) * 50;
        const gridStartY = Math.floor(minScreenY / 50) * 50;
        const gridEndY = Math.ceil(maxScreenY / 50) * 50;
        for(let x = gridStartX; x <= gridEndX; x += 50) { ctx.beginPath(); ctx.moveTo(x, minScreenY); ctx.lineTo(x, maxScreenY); ctx.stroke(); }
        for(let y = gridStartY; y <= gridEndY; y += 50) { ctx.beginPath(); ctx.moveTo(minScreenX, y); ctx.lineTo(maxScreenX, y); ctx.stroke(); }
    } else if (levelId === 'level4_yacht') {
        // 4. 豪华超级游艇：深海蔚蓝海水背景 + 船头船尾蓝绿色低灯渐变发光 + 尊贵金褐色柚木甲板
        const mapWidth = window.level4MapWidth || 2400;
        const camX = window.cameraX || 0;
        const camY = window.cameraY || 0;
        
        ctx.fillStyle = '#051429'; 
        ctx.fillRect(camX - 500, camY - 200, width + 1000, height + 400);
        
        // Draw subtle wave patterns in the ocean
        ctx.strokeStyle = 'rgba(6, 182, 212, 0.04)';
        ctx.lineWidth = 1.5;
        for (let row = camY - 100; row < camY + height + 100; row += 40) {
            ctx.beginPath();
            for (let col = camX - 100; col < camX + width + 100; col += 80) {
                ctx.arc(col + (Math.abs(row) % 80), row, 20, 0, Math.PI);
            }
            ctx.stroke();
        }

        // ==========================================
        // 船头与船尾的蓝绿色（Teal/Cyan）低灯（Underwater LED Lights）渐变发光效果
        // ==========================================
        ctx.save();
        
        // Helper to draw an extremely bright, multi-layered underwater light beam (fanned out with high neon bloom)
        function drawLightBeam(bx, by, angleDeg, length) {
            const rad = angleDeg * Math.PI / 180;
            const cos = Math.cos(rad);
            const sin = Math.sin(rad);

            // 1. Draw outer ambient cone (wide, vibrant cyan-teal glow)
            ctx.save();
            ctx.beginPath();
            
            const startW_outer = 15;
            const endW_outer = 210; // wider cone for immense atmospheric scatter
            
            const sx1 = bx + (startW_outer / 2) * -sin;
            const sy1 = by + (startW_outer / 2) * cos;
            const sx2 = bx - (startW_outer / 2) * -sin;
            const sy2 = by - (startW_outer / 2) * cos;
            
            const ex = bx + length * cos;
            const ey = by + length * sin;
            const ex1 = ex + (endW_outer / 2) * -sin;
            const ey1 = ey + (endW_outer / 2) * cos;
            const ex2 = ex - (endW_outer / 2) * -sin;
            const ey2 = ey - (endW_outer / 2) * cos;
            
            ctx.moveTo(sx1, sy1);
            ctx.lineTo(ex1, ey1);
            ctx.lineTo(ex2, ey2);
            ctx.lineTo(sx2, sy2);
            ctx.closePath();
            
            const outerGrad = ctx.createLinearGradient(bx, by, ex, ey);
            outerGrad.addColorStop(0, 'rgba(34, 211, 238, 0.7)');  // Extremely intense cyan
            outerGrad.addColorStop(0.2, 'rgba(13, 148, 136, 0.45)'); // Beautiful rich teal
            outerGrad.addColorStop(0.5, 'rgba(6, 182, 212, 0.18)');  // Indigo/cyan scattering
            outerGrad.addColorStop(1, 'rgba(5, 20, 41, 0)');
            
            ctx.fillStyle = outerGrad;
            ctx.fill();
            ctx.restore();

            // 2. Draw inner intense core beam (narrower and brighter)
            ctx.save();
            ctx.beginPath();
            
            const startW_inner = 8;
            const endW_inner = 90;
            
            const isx1 = bx + (startW_inner / 2) * -sin;
            const isy1 = by + (startW_inner / 2) * cos;
            const isx2 = bx - (startW_inner / 2) * -sin;
            const isy2 = by - (startW_inner / 2) * cos;
            
            const iex1 = ex + (endW_inner / 2) * -sin;
            const iey1 = ey + (endW_inner / 2) * cos;
            const iex2 = ex - (endW_inner / 2) * -sin;
            const iey2 = ey - (endW_inner / 2) * cos;
            
            ctx.moveTo(isx1, isy1);
            ctx.lineTo(iex1, iey1);
            ctx.lineTo(iex2, iey2);
            ctx.lineTo(isx2, isy2);
            ctx.closePath();
            
            const innerGrad = ctx.createLinearGradient(bx, by, ex, ey);
            innerGrad.addColorStop(0, '#FFFFFF'); // Hot white core
            innerGrad.addColorStop(0.12, '#E0F7FA'); // Aqua neon white
            innerGrad.addColorStop(0.35, 'rgba(34, 211, 238, 0.88)'); // Vivid glowing cyan
            innerGrad.addColorStop(0.7, 'rgba(13, 148, 136, 0.35)'); // Mid-teal
            innerGrad.addColorStop(1, 'rgba(5, 20, 41, 0)');
            
            ctx.fillStyle = innerGrad;
            ctx.fill();
            ctx.restore();

            // 3. Ultra-bright high-intensity laser line down the center for ray look
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(bx, by);
            ctx.lineTo(ex, ey);
            ctx.lineWidth = 3.5;
            const lineGrad = ctx.createLinearGradient(bx, by, ex, ey);
            lineGrad.addColorStop(0, '#FFFFFF');
            lineGrad.addColorStop(0.35, 'rgba(34, 211, 238, 0.95)');
            lineGrad.addColorStop(1, 'rgba(5, 20, 41, 0)');
            ctx.strokeStyle = lineGrad;
            ctx.stroke();
            ctx.restore();

            // 4. Draw source lens flare (spotlight fixture)
            ctx.save();
            const sourceGlow = ctx.createRadialGradient(bx, by, 1, bx, by, 25);
            sourceGlow.addColorStop(0, '#FFFFFF');
            sourceGlow.addColorStop(0.25, '#E0F7FA');
            sourceGlow.addColorStop(0.55, 'rgba(34, 211, 238, 0.9)');
            sourceGlow.addColorStop(0.85, 'rgba(13, 148, 136, 0.45)');
            sourceGlow.addColorStop(1, 'rgba(13, 148, 136, 0)');
            ctx.fillStyle = sourceGlow;
            ctx.beginPath();
            ctx.arc(bx, by, 25, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        // A. 船尾低灯围合光幕 (Stern Surrounding Lights Wrap)
        // 绘制一个三面抱合船尾的大型高亮霓虹光幕 (Wraps top, left, and bottom sides of the stern!)
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(380, 44);
        ctx.lineTo(44, 44);
        ctx.lineTo(44, 676);
        ctx.lineTo(380, 676);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // Set neon shadow for maximum bloom/glow effect (超强发光感)
        ctx.shadowColor = '#22d3ee';
        ctx.shadowBlur = 25;

        // Layer 1: Ambient super-wide soft cyan glow (extremely atmospheric)
        ctx.lineWidth = 140;
        ctx.strokeStyle = 'rgba(13, 148, 136, 0.22)';
        ctx.stroke();

        // Layer 2: Medium glowing cyan
        ctx.lineWidth = 75;
        ctx.strokeStyle = 'rgba(6, 182, 212, 0.38)';
        ctx.stroke();

        // Layer 3: High intensity neon cyan
        ctx.lineWidth = 30;
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.65)';
        ctx.stroke();

        // Layer 4: Bright inner neon core (looks white-hot)
        ctx.lineWidth = 8;
        ctx.strokeStyle = 'rgba(224, 247, 250, 0.95)';
        ctx.stroke();
        ctx.restore();

        // 船尾的多角度散射光束
        // 两个后角向外45度角散射
        drawLightBeam(50, 50, -135, 340);
        drawLightBeam(50, 670, 135, 340);

        // 左舷直射后方光束
        drawLightBeam(44, 180, 175, 320);
        drawLightBeam(44, 300, 180, 360);
        drawLightBeam(44, 420, 180, 360);
        drawLightBeam(44, 540, 185, 320);

        // 船尾上缘向上散射
        drawLightBeam(160, 44, -105, 300);
        drawLightBeam(280, 44, -95, 300);

        // 船尾下缘向下散射
        drawLightBeam(160, 676, 105, 300);
        drawLightBeam(280, 676, 95, 300);

        // B. 船头低灯与锯齿融为一体的散射光束 (Bow Lights & Sawtooth Integrated Rays)
        // 沿着锯齿的内外边缘节点散射多根强力光柱，完美符合手绘示意图
        // 上半部锯齿节点 (Upper Taper Sawteeth)
        drawLightBeam(1800, 60, -115, 300);   // Step 1 Corner
        drawLightBeam(1950, 140, -95, 320);   // Step 2 Corner
        drawLightBeam(2100, 220, -75, 340);   // Step 3 Corner
        drawLightBeam(2250, 300, -55, 360);   // Step 4 Corner

        // 下半部锯齿节点 (Lower Taper Sawteeth)
        drawLightBeam(1800, 660, 115, 300);   // Step 1 Corner
        drawLightBeam(1950, 580, 95, 320);    // Step 2 Corner
        drawLightBeam(2100, 500, 75, 340);    // Step 3 Corner
        drawLightBeam(2250, 420, 55, 360);    // Step 4 Corner

        // 船头正前方最前端 (x=2350, y=360) 的3根强力扇形探照灯，穿透深海
        drawLightBeam(2350, 352, -15, 380);   // Upward fanned
        drawLightBeam(2350, 360, 0, 440);     // Straight forward core
        drawLightBeam(2350, 368, 15, 380);    // Downward fanned
        
        ctx.restore();
        // ==========================================

        // Draw Yacht Steel Hull outline base shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
        ctx.beginPath();
        ctx.moveTo(56, 56);
        ctx.lineTo(1804, 56);
        ctx.lineTo(2354, 360);
        ctx.lineTo(1804, 674);
        ctx.lineTo(56, 674);
        ctx.closePath();
        ctx.fill();

        // Draw Yacht Steel Hull base structure
        ctx.fillStyle = '#334155'; // Steel blue gray
        ctx.beginPath();
        ctx.moveTo(50, 50);
        ctx.lineTo(1800, 50);
        ctx.lineTo(2350, 360);
        ctx.lineTo(1800, 670);
        ctx.lineTo(50, 670);
        ctx.closePath();
        ctx.fill();

        // Draw Yacht Luxury Teak Deck
        ctx.fillStyle = '#be8c54'; // Rich golden brown wood
        ctx.beginPath();
        ctx.moveTo(52, 52);
        ctx.lineTo(1798, 52);
        ctx.lineTo(2346, 360);
        ctx.lineTo(1798, 668);
        ctx.lineTo(52, 668);
        ctx.closePath();
        ctx.fill();

        // Draw Teak Plank seams
        ctx.strokeStyle = 'rgba(67, 43, 21, 0.28)';
        ctx.lineWidth = 1;
        for (let rawTy = 60; rawTy < 660; rawTy += 14) {
            let ty = rawTy;
            ctx.beginPath();
            if (rawTy <= 360) {
                let tFrac = (rawTy - 52) / 308;
                let xLimit = 1798 + tFrac * 548;
                ctx.moveTo(52, ty);
                ctx.lineTo(xLimit, ty);
            } else {
                let tFrac = (rawTy - 360) / 308;
                let xLimit = 2346 - tFrac * 548;
                ctx.moveTo(52, ty);
                ctx.lineTo(xLimit, ty);
            }
            ctx.stroke();
        }

        // Draw Yacht swimming pool beautifully (Horizontal as requested)
        ctx.fillStyle = 'rgba(6, 182, 212, 0.22)'; // Translucent aquatic cyan
        ctx.fillRect(110, 280, 300, 160);
        ctx.strokeStyle = 'rgba(6, 182, 212, 0.65)';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(110, 280, 300, 160);
        
        // Swimming pool steps (horizontal style steps)
        ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
        ctx.fillRect(114, 284, 30, 152);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
        ctx.lineWidth = 1;
        for (let stepY = 300; stepY < 440; stepY += 24) {
            ctx.beginPath(); ctx.moveTo(114, stepY); ctx.lineTo(144, stepY); ctx.stroke();
        }

        // Helicopter Landing pad circle visual overlay
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(1950, 360, 80, 0, Math.PI * 2);
        ctx.stroke();
        
        ctx.font = 'bold 32px monospace';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText("H", 1950, 360);
        ctx.textBaseline = 'alphabetic'; // Reset
    } else if (levelId === 'level2_subway') {
        // 2. 地铁关卡：浅沙褐色车站防滑地板 (全屏无缝平铺)
        ctx.fillStyle = '#A88E7D';
        ctx.fillRect(minScreenX, minScreenY, maxScreenX - minScreenX, maxScreenY - minScreenY);
        
        ctx.strokeStyle = 'rgba(78, 59, 47, 0.28)';
        ctx.lineWidth = 1.2;
        const gridStartX = Math.floor(minScreenX / 50) * 50;
        const gridEndX = Math.ceil(maxScreenX / 50) * 50;
        const gridStartY = Math.floor(minScreenY / 50) * 50;
        const gridEndY = Math.ceil(maxScreenY / 50) * 50;
        for(let x = gridStartX; x <= gridEndX; x += 50) { ctx.beginPath(); ctx.moveTo(x, minScreenY); ctx.lineTo(x, maxScreenY); ctx.stroke(); }
        for(let y = gridStartY; y <= gridEndY; y += 50) { ctx.beginPath(); ctx.moveTo(minScreenX, y); ctx.lineTo(maxScreenX, y); ctx.stroke(); }
    } else if (levelId === 'level7_lab') {
        // 7. 顶石科研中心：深邃黑暗虚空背景，消除土黄色网格与外围黑边杂边
        const mapW = window.level7MapWidth || 3200;
        const mapH = window.level7MapHeight || 2400;
        ctx.fillStyle = '#020403';
        ctx.fillRect(-2000, -2000, mapW + 4000, mapH + 4000);
    } else if (levelId === 'level7_test') {
        // 8. 隔离测试关卡 · Level 7 中间房间重装甲墙与自动门 100% 复制测试场
        const mapW = window.level7TestMapWidth || 3200;
        const mapH = window.level7TestMapHeight || 2400;

        // A. 视口背景 (深邃暗调测试场，消除土黄色底色)
        ctx.fillStyle = '#020403';
        ctx.fillRect(-2000, -2000, mapW + 4000, mapH + 4000);

        // B. 内部控制室地面：100% 复制 Level 6 防静电科技地板 (x: 1048 ~ 2152, y: 470 ~ 1960)
        ctx.fillStyle = '#0a101d';
        ctx.beginPath();
        ctx.moveTo(1055, 470);
        ctx.lineTo(2145, 470);
        ctx.lineTo(2097, 820);
        ctx.lineTo(1908, 1960);
        ctx.lineTo(1292, 1960);
        ctx.lineTo(1103, 820);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(6, 182, 212, 0.28)';
        ctx.lineWidth = 1.4;
        for (let cx = 1040; cx <= 2160; cx += 80) {
            ctx.beginPath(); ctx.moveTo(cx, 470); ctx.lineTo(cx, 1960); ctx.stroke();
        }
        for (let cy = 480; cy <= 1960; cy += 60) {
            ctx.beginPath(); ctx.moveTo(1040, cy); ctx.lineTo(2160, cy); ctx.stroke();
        }

        // C. Level 8 外接缓冲区通道专属地面 (银白科技地坪，对标门板浅灰 #94a3b8 / #cbd5e1 / #e2e8f0 + #38bdf8 蓝分界线)
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(1111.61, 868.81);
        ctx.lineTo(787.06, 1130.34);
        ctx.lineTo(844.48, 1201.59);
        ctx.lineTo(1130.39, 971.19);
        ctx.closePath();
        ctx.fillStyle = '#cbd5e1';
        ctx.fill();

        // 消毒区分区银灰不锈钢地坪
        ctx.beginPath();
        ctx.moveTo(939.68, 1007.36);
        ctx.lineTo(787.06, 1130.34);
        ctx.lineTo(844.48, 1201.59);
        ctx.lineTo(997.09, 1078.61);
        ctx.closePath();
        ctx.fillStyle = '#94a3b8';
        ctx.fill();

        // 门槛分界线 (屏幕蓝 #38bdf8)
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(939.68, 1007.36);
        ctx.lineTo(997.09, 1078.61);
        ctx.stroke();

        // 通道2银白底层地坪与门洞过渡地坪（直接读取 buffer_corridor_system_2 推导多边形，不动通道1）
        const c2Bg = (typeof props !== 'undefined' && Array.isArray(props))
            ? props.find(p => p && p.id === 'buffer_corridor_system_2')
            : null;
        if (c2Bg) {
            const fillPolyPts = (pts, color) => {
                if (!Array.isArray(pts) || pts.length < 3) return;
                ctx.beginPath();
                ctx.moveTo(pts[0].x, pts[0].y);
                for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
                ctx.closePath();
                ctx.fillStyle = color;
                ctx.fill();
            };
            fillPolyPts(c2Bg.thresholdWorldPoly, '#cbd5e1');
            fillPolyPts(c2Bg.floorWorldPoly, '#cbd5e1');
            fillPolyPts(c2Bg.deconWorldPoly, '#94a3b8');
            if (Array.isArray(c2Bg.dividerWorldPts) && c2Bg.dividerWorldPts.length === 2) {
                ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
                ctx.lineWidth = 1.6;
                ctx.beginPath();
                ctx.moveTo(c2Bg.dividerWorldPts[0].x, c2Bg.dividerWorldPts[0].y);
                ctx.lineTo(c2Bg.dividerWorldPts[1].x, c2Bg.dividerWorldPts[1].y);
                ctx.stroke();
            }
        }

        ctx.restore();
    } else {
        // 通用默认背景：浅沙褐色防滑地板 (全屏无缝平铺)
        ctx.fillStyle = '#A88E7D';
        ctx.fillRect(minScreenX, minScreenY, maxScreenX - minScreenX, maxScreenY - minScreenY);
        
        ctx.strokeStyle = 'rgba(78, 59, 47, 0.28)';
        ctx.lineWidth = 1.2;
        const gridStartX = Math.floor(minScreenX / 50) * 50;
        const gridEndX = Math.ceil(maxScreenX / 50) * 50;
        const gridStartY = Math.floor(minScreenY / 50) * 50;
        const gridEndY = Math.ceil(maxScreenY / 50) * 50;
        for(let x = gridStartX; x <= gridEndX; x += 50) { ctx.beginPath(); ctx.moveTo(x, minScreenY); ctx.lineTo(x, maxScreenY); ctx.stroke(); }
        for(let y = gridStartY; y <= gridEndY; y += 50) { ctx.beginPath(); ctx.moveTo(minScreenX, y); ctx.lineTo(maxScreenX, y); ctx.stroke(); }
    }
    
    // 1. 先绘制游泳池/水体表面障碍物（作为底层水面）
    obstacles.filter(o => o.type === 'pool' || o.label === 'SWIMMING POOL').forEach(drawObstacle);
    // 2. 绘制道具（包含漂浮在水面上的摩托艇）
    drawProps();
    drawPodPuddles();
    drawBloodSacrificeSeals();
    // 3. 绘制普通墙体与遮挡建筑物
    obstacles.filter(o => o.type !== 'pool' && o.label !== 'SWIMMING POOL').forEach(drawObstacle);
    drawSecurityGates();
    // 2026-11-07：血祭法阵必须浮在祭坛之上——之前画在墙体之前，黑曜石祭台（drawAbyssalAltar）会盖住法阵中心
    drawHellAltarSeals();
    // 4. 顶层绘制车厢区域与道具文字标签，确保不被墙体遮挡
    drawZones();
    drawAllPropLabels();

    if (levelId === 'level3_bank') {
        drawNightShadowMask(minScreenX, minScreenY, maxScreenX, maxScreenY);
    }

    if (blindActive && blindZone) {
        ctx.save();
        if (level0InfiniteBlindTimer > 0) {
            // 在 Level 3 银行关卡遮罩未关闭 (!level3TargetSecured) 时，不叠加无限盲区的黑化填充，仅保留绿色战术外框
            const isLevel3MaskActive = (levelId === 'level3_bank' && !level3TargetSecured && player.hp > 0);
            const mapW = (levelId === 'level4_yacht') ? (window.level4MapWidth || 2400) : ((levelId === 'level0_test') ? (window.level0MapWidth || 3200) : ((levelId === 'level6_train') ? (window.level6MapWidth || 7200) : width));
            const mapH = (levelId === 'level4_yacht') ? 700 : ((levelId === 'level0_test') ? (window.level0MapHeight || 1000) : ((levelId === 'level6_train') ? (window.level6MapHeight || 240) : height));
            if (!isLevel3MaskActive) {
                ctx.fillStyle = 'rgba(4, 14, 9, 0.88)';
                ctx.fillRect(0, 0, mapW, mapH);
            }
            ctx.strokeStyle = (levelId === 'level0_test') ? '#f43f5e' : ((levelId === 'level7_lab' || levelId === 'level7_test') ? '#10b981' : '#00FF66');
            ctx.lineWidth = 2.5;
            ctx.strokeRect(2, 2, mapW - 4, mapH - 4);
        } else {
            ctx.fillStyle = 'rgba(4, 14, 9, 0.92)';
            ctx.beginPath(); ctx.arc(blindZone.x, blindZone.y, blindZone.radius, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = (levelId === 'level0_test') ? '#f43f5e' : ((levelId === 'level7_lab' || levelId === 'level7_test') ? '#10b981' : '#00FF66');
            ctx.setLineDash([8, 6]); ctx.lineWidth = 2; ctx.stroke();
        }
        ctx.restore();
    }

    // 渲染干扰者 (Jammer) 发动的局部暗影盲区 (固定在发动点，不随干扰者移动)
    const jammerEnemies = Array.isArray(enemies) ? enemies : []; // 2026-11-29：draw 内不增删敌人，去掉每帧 slice 拷贝
    jammerEnemies.forEach(e => {
        if (!e || typeof e !== 'object' || typeof e.hp !== 'number') return;
        // V7：干扰者紫色盲区与特种兵盲区共用此渲染，颜色按敌人类型区分
        if (e.hp > 0 && (e.isJammer || e.isSpecial) && e.jammerBlindActive) {
            const rad = e.jammerBlindRadius || 130;
            const zx = (typeof e.jammerZoneX === 'number') ? e.jammerZoneX : e.x;
            const zy = (typeof e.jammerZoneY === 'number') ? e.jammerZoneY : e.y;
            const isSpecialBlind = !!e.isSpecial;
            ctx.save();

            // 局部暗影遮罩（2026-11-29：渐变盘预渲染 sprite，每帧贴图；脉冲环/时长弧/文字仍动态画）
            const __jamSpr = getJammerDiscSprite(isSpecialBlind, rad);
            ctx.drawImage(__jamSpr.canvas, zx - __jamSpr.half, zy - __jamSpr.half);

            // 边缘动态脉冲光环 (Pulsing Neon Perimeter)
            const pulse = Math.sin(Date.now() * 0.005) * 2;
            ctx.strokeStyle = isSpecialBlind ? '#10b981' : '#c084fc';
            ctx.shadowColor = isSpecialBlind ? '#059669' : '#a855f7';
            ctx.shadowBlur = 12;
            ctx.lineWidth = 2.2;
            ctx.setLineDash([7, 5]);
            ctx.beginPath();
            ctx.arc(zx, zy, rad + pulse, 0, Math.PI * 2);
            ctx.stroke();

            // 战术内圈雷达微弱干扰圈
            ctx.strokeStyle = isSpecialBlind ? 'rgba(167, 243, 208, 0.35)' : 'rgba(216, 180, 254, 0.35)';
            ctx.lineWidth = 1;
            ctx.setLineDash([3, 6]);
            ctx.beginPath();
            ctx.arc(zx, zy, rad * 0.55, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);

            // 持续时间倒计时圆弧指示 (Duration Arc Indicator)
            const durFraction = Math.max(0, Math.min(1, (e.jammerBlindDuration || 0) / 540));
            ctx.strokeStyle = isSpecialBlind ? 'rgba(52, 211, 153, 0.85)' : 'rgba(236, 72, 153, 0.85)';
            ctx.lineWidth = 2.8;
            ctx.beginPath();
            ctx.arc(zx, zy, rad + 3, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * durFraction);
            ctx.stroke();

            // 盲区微型文字标签与倒计时
            ctx.font = 'bold 8.5px monospace';
            ctx.fillStyle = isSpecialBlind ? 'rgba(167, 243, 208, 0.95)' : 'rgba(192, 132, 252, 0.95)';
            ctx.textAlign = 'center';
            const secLeft = ((e.jammerBlindDuration || 0) / 60).toFixed(1);
            ctx.fillText(isSpecialBlind ? `BLIND ZONE [${secLeft}s]` : `BLIND ZONE [${secLeft}s]`, zx, zy - rad - 7);

            ctx.restore();
        }
    });

    // V7：特种兵的干扰区（跟随敌人，玩家在框内无法发动盲区）
    const specialEnemies = Array.isArray(enemies) ? enemies : []; // 2026-11-29：draw 内不增删敌人，去掉每帧 slice 拷贝
    specialEnemies.forEach(e => {
        if (!e || typeof e !== 'object' || typeof e.hp !== 'number') return;
        if (e.hp > 0 && e.isSpecial) {
            // 2026-11-29：整环预渲染 sprite（底色 + shadowBlur 虚线框一次烘焙），每帧贴图
            const __spSpr = getSpecialRingSprite();
            ctx.drawImage(__spSpr.canvas, e.x - __spSpr.half, e.y - __spSpr.half);
        }
    });

    // V9：诱饵陷阱（布雷）画在盲区暗色遮罩之后——之前画在道具层，玩家的盲区暗圈（rgba 0.92）盖住了它，布下的雷看不见
    drawTraps();

    // V13：敌方盲区内累积的待结算伤害（盲区结束一并扣血），画在玩家头顶——移到所有盲区遮罩之后（之前画在 Jammer 盲区暗圈之前，被 0.75–0.98 不透明度的暗圈盖住看不见）；字体缩小 13px → 10px
    if (typeof player !== 'undefined' && player && (player.pendingBlindDamage || 0) > 0) {
        ctx.save();
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(255,51,68,0.95)';
        ctx.fillText('PENDING -' + Math.ceil(player.pendingBlindDamage), player.x, player.y - 30);
        ctx.restore();
    }

    if (player.hp > 0) {
        // 主角视野范围：先绘制盲区，再在盲区之上绘制主角视锥，确保盲区内主角自己的视角清晰可见
        const isRedPlayerFov = (levelId === 'level0_test') || (levelId === 'level7_test' && window.__l8HellFormVisualEnabled);
        const playerFovFill = isRedPlayerFov ? 'rgba(255, 51, 68, 0.28)' : 'rgba(0, 255, 102, 0.28)';
        const playerFovStroke = isRedPlayerFov ? 'rgba(255, 51, 68, 0.85)' : 'rgba(0, 255, 102, 0.85)';
        const effFov = getPlayerEffectiveFOV();
        const playerEye = fovEyePoint(player.x, player.y, player.angle, 10);
        drawTacticalFOV(playerEye.x, playerEye.y, player.angle, effFov.fov, effFov.viewDistance, playerFovFill, playerFovStroke);
    }

    // 2026-11-29：draw 内玩家侧计算提到循环外（draw 期间玩家位置/盲区状态冻结，每敌重算纯属浪费；
    // 与 update 循环不同：draw 不改 jammerBlindActive，这里提是安全的）
    const __drawEffFov = getPlayerEffectiveFOV();
    const __drawPlayerInJammer = inJammerBlindZone(player.x, player.y).inZone;
    const __drawPlayerInBlind = inBlindZone(player.x, player.y);
    const activeEnemies = Array.isArray(enemies) ? enemies : []; // 2026-11-29：draw 内不增删敌人，去掉每帧 slice 拷贝
    activeEnemies.forEach(e => {
        if (!e || typeof e !== 'object' || typeof e.hp !== 'number') return;
        if (e.hp <= 0 && (typeof e.deathAlpha !== 'number' || e.deathAlpha <= 0)) return;
        if (typeof e.x !== 'number' || typeof e.y !== 'number' || isNaN(e.x) || isNaN(e.y)) return;

        // 1. 玩家视角与射线遮挡计算 (基于当前有效视野范围)
        const effFov = __drawEffFov;
        const dx = e.x - player.x;
        const dy = e.y - player.y;
        const dist = Math.hypot(dx, dy);
        let angleDiff = Math.atan2(dy, dx) - player.angle;
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;

        // 2. 判断敌人是否在玩家视角扇形内且无障碍物遮挡
        // 2026-11-10 重组 V6：加视线遮挡——canSee 不认 L7 家具，视锥被家具挡住时敌人仍会被画出来；与渲染用同一套视线段
        const inSight = dist <= effFov.viewDistance && Math.abs(angleDiff) <= effFov.fov / 2 && getLosToPlayerCached(e);

        // 3. 判断敌人是否处于警戒或开火状态（发现玩家/向玩家射击）
        const isAttackingOrAlert = e.alert || e.state === 'attack' || e.state === 'shoot' || e.shootTimer > 0;
        const isInBlindTarget = inBlindZone(e.x, e.y);

        // 干扰者 (Jammer) 盲区交互逻辑：
        const enemyInJammer = inJammerBlindZone(e.x, e.y).inZone;
        const playerInJammer = __drawPlayerInJammer;
        const lineCrossesJammer = (!playerInJammer) && (typeof isLineBlockedByJammerZone === 'function') && isLineBlockedByJammerZone(player.x, player.y, e.x, e.y);

        // 核心可见性判定规则：
        // 1. 玩家处于盲区外：无法看穿盲区内的任何敌人，视线穿过盲区也被阻隔，必须深入盲区！
        // 2. 玩家深入盲区内 (playerInJammer)：进入盲区后丢失盲区内的敌人，只有视野重新扫到 (inSight) 时才会显示敌人！在盲区内被攻击或敌人警戒也不会自动显示！
        // 3. 正常情况：双方均不在盲区内时，在视野内、或敌人警戒/开火、或处于玩家发动的盲区高亮状态时显示
        let isVisibleToPlayer = false;
        if (enemyInJammer && !playerInJammer) {
            isVisibleToPlayer = false; // 无法在外看穿盲区，需深入！
        } else if (lineCrossesJammer) {
            isVisibleToPlayer = false; // 视线被盲区阻隔
        } else if (playerInJammer || enemyInJammer) {
            isVisibleToPlayer = inSight; // 深入盲区后或敌人处于盲区时，必须视锥重新扫到才可见
        } else {
            isVisibleToPlayer = inSight || isAttackingOrAlert || isInBlindTarget;
        }
        if (e.podBreakout) {
            isVisibleToPlayer = (e.podBreakout.age >= e.podBreakout.breakAt);
        } else if (e.autopsyBreakout) {
            isVisibleToPlayer = true;
        }
        // 2026-11-01：给光照 pass 用，玩家看不见敌人时不画敌人视锥辉光
        e.__visibleToPlayer = isVisibleToPlayer;
        // 2026-11-02：给光照 pass 用，盲区内敌人不画视锥辉光（视野大幅缩小，再画光影显得乱）
        e.__inBlindZone = isInBlindTarget;

        if (isVisibleToPlayer) {
            if (e.hp > 0) {
                const playerInBlind = __drawPlayerInBlind;
                let fovAngle = Math.PI / 3;
                let fovRange = 260;
                if (e.isCerberus) {
                    fovAngle = Math.PI * 0.72; // 三首 130 度全景捕猎视野
                    fovRange = 290;
                } else if ((e.isObserver || e.isJammer) && playerInBlind) {
                    fovAngle = Math.PI / 6; // restricted to 30 degrees
                    fovRange = 110;
                } else if (e.isObserver && enemyInJammer) {
                    fovAngle = Math.PI / 6;
                    fovRange = 110;
                } else if (isInBlindTarget || (!e.isJammer && enemyInJammer)) {
                    fovAngle = Math.PI / 6; // 被盲区定住后视野角度缩小
                    fovRange = 90;          // 视野距离缩小
                }
                let fovFill = e.isCerberus
                    ? (e.alert ? 'rgba(239, 68, 68, 0.35)' : 'rgba(249, 115, 22, 0.20)')
                    : (e.isDemon 
                        ? (e.alert ? 'rgba(255, 34, 0, 0.38)' : 'rgba(249, 115, 22, 0.20)') 
                        : (e.isJammer
                            ? (e.alert ? 'rgba(236, 72, 153, 0.28)' : 'rgba(168, 85, 247, 0.22)')
                            : (e.alert ? 'rgba(255, 51, 51, 0.26)' : (e.isObserver ? 'rgba(0, 204, 255, 0.22)' : 'rgba(255, 185, 0, 0.16)'))));

                let fovStroke = e.isCerberus
                    ? (e.alert ? '#ef4444' : '#f97316')
                    : (e.isDemon 
                        ? (e.alert ? '#ff2200' : 'rgba(249, 115, 22, 0.75)') 
                        : (e.isJammer
                            ? (e.alert ? 'rgba(236, 72, 153, 0.85)' : 'rgba(168, 85, 247, 0.80)')
                            : (e.alert ? 'rgba(255, 51, 51, 0.8)' : (e.isObserver ? 'rgba(0, 204, 255, 0.75)' : 'rgba(255, 185, 0, 0.65)'))));

                // 2026-11-07：普通敌人在盲区内视锥直接消失（不是缩小）；Observer/Jammer/恶魔/三头犬画缩小版
                const isNormalInBlind = isInBlindTarget && !e.isObserver && !e.isJammer && !e.isDemon && !e.isCerberus;
                if (!isNormalInBlind && !(e.podBreakout && e.podBreakout.age < e.podBreakout.landAt) && !(e.autopsyBreakout && e.autopsyBreakout.age < e.autopsyBreakout.landAt)) {
                    // 2026-11-07：视锥顶点移到眼睛处（恶魔眼在前方约 4px，其余约 10px）；真实锥角/锥距存给光照 pass 用
                    e.__fovAngle = fovAngle;
                    e.__fovRange = fovRange;
                    const eyeOff = (e.isDemon ? 4 : 10) * (e.podScale || 1);
                    const eEye = fovEyePoint(e.x, e.y, e.angle, eyeOff);
                    drawTacticalFOV(eEye.x, eEye.y, e.angle, fovAngle, fovRange, fovFill, fovStroke);
                }
            }
            const bScale = (e.podBreakout && typeof e.podBreakout.scalePulse === 'number')
                ? e.podBreakout.scalePulse
                : ((e.autopsyBreakout && typeof e.autopsyBreakout.scalePulse === 'number') ? e.autopsyBreakout.scalePulse : 1);
            if (e.isCerberus) {
                drawCerberus(e);
            } else {
                drawAgent(e.x, e.y, e.angle, false, e.walkCycle, e.hitTimer > 0, e.hp, e.maxHp, e.pendingDamage, e.deathAlpha, e.isObserver, e.shield, e.maxShield, e.alert, e.flashTimer || 0, e.isDemon || false, e.isJammer || false, e.isSuited || false, e.isSpecial || false, e.isWhite || false, e.hasGasMask || false, e.maskStyle || '', e.podScale || 1, bScale, !!e.isZombie, !!e.isEnragedPod, typeof e.podWetness === 'number' ? e.podWetness : 0);
            }
        }
    });

    const activeCameras = Array.isArray(cameras) ? cameras.slice() : [];
    activeCameras.forEach(cam => {
        if (!cam || typeof cam !== 'object') return;
        // 2026-11-21：视口剔除——摄像头本体与视锥射程都进不了视口才跳过（视锥最长约 450，余量按射程+180 算；只跳过绘制，检测在 update 里照常跑）
        const _camR = ((typeof cam.fovRange === 'number' && cam.fovRange > 0) ? cam.fovRange : 320) + 180;
        const _cx = window.cameraX || 0, _cy = window.cameraY || 0;
        if (cam.x < _cx - _camR || cam.x > _cx + width + _camR || cam.y < _cy - _camR || cam.y > _cy + height + _camR) return;
        if (levelId === 'level3_bank') {
            if (typeof isObjectRevealed === 'function' && !isObjectRevealed(cam.x, cam.y, 1, 1)) {
                return;
            }
        }
        drawCamera(cam);
    });
    if (levelId === 'level3_bank' && typeof drawLasers === 'function') {
        drawLasers();
    }
    drawDropItems();
    
    // UAV 敌人战术锁定框 (仅当非暂停、且手持 UAV 且剩余弹药 > 0 时生效，标注敌人类型如 OBSERVER / DEMON)
    if (!isPaused && isKillstreakSupportedLevel(levelId) && currentWeapon && currentWeapon.id === WEAPONS.UAV.id && level0UavAmmo > 0) {
        let tgtIdx = 1;
        const uavEnemies = Array.isArray(enemies) ? enemies : []; // 2026-11-29：draw 内不增删敌人，去掉每帧 slice 拷贝
        uavEnemies.forEach(e => {
            if (!e || typeof e !== 'object' || typeof e.hp !== 'number' || e.hp <= 0) return;
            const enemyInJammer = (typeof inJammerBlindZone === 'function') ? inJammerBlindZone(e.x, e.y).inZone : false;
            const playerInJammer = __drawPlayerInJammer;
            if (enemyInJammer && !playerInJammer) return;
            ctx.save();
            ctx.translate(e.x, e.y);

            const isCerb = e.isCerberus;
            const isObs = e.isObserver;
            const isDem = e.isDemon;
            const isJam = e.isJammer;
            let typeTag = isCerb ? (e.isEnragedPod ? 'ENRAGED CERBERUS' : 'CERBERUS') : (isDem ? (e.isEnragedPod ? 'ENRAGED DEMON' : 'DEMON') : (isJam ? 'JAMMER' : (isObs ? 'OBSERVER' : 'PATROL')));
            const boxColor = isCerb ? '#FF3300' : (isDem ? '#FF2200' : (isJam ? '#C084FC' : (isObs ? '#00E5FF' : '#00FF66')));

            ctx.strokeStyle = boxColor;
            ctx.fillStyle = boxColor;
            ctx.shadowColor = boxColor;
            ctx.shadowBlur = 10;
            ctx.lineWidth = 1.8;

            const boxSize = 42;
            const half = boxSize / 2;
            const cornerLen = 10;

            ctx.beginPath();
            ctx.moveTo(-half, -half + cornerLen); ctx.lineTo(-half, -half); ctx.lineTo(-half + cornerLen, -half);
            ctx.moveTo(half - cornerLen, -half); ctx.lineTo(half, -half); ctx.lineTo(half, -half + cornerLen);
            ctx.moveTo(half - cornerLen, half); ctx.lineTo(half, half); ctx.lineTo(half, half - cornerLen);
            ctx.moveTo(-half + cornerLen, half); ctx.lineTo(-half, half); ctx.lineTo(-half, half - cornerLen);
            ctx.stroke();

            ctx.font = 'bold 9px monospace';
            ctx.textAlign = 'center';
            ctx.fillText(`TGT-0${tgtIdx} [${typeTag}]`, 0, -half - 6);
            tgtIdx++;

            ctx.restore();
        });
    }

    // Level 7 榴弹发射器战术锁定特效 (仅当手持榴弹 id=5 且瞄准在视线范围内的敌人时显示)
    if (!isPaused && (levelId === 'level7_lab' || levelId === 'level7_test') && currentWeapon && currentWeapon.id === 5) {
        const worldMouse = getWorldMouse();
        const aimAngle = Math.atan2(worldMouse.y - player.y, worldMouse.x - player.x);
        const l7Enemies = Array.isArray(enemies) ? enemies : []; // 2026-11-29：draw 内不增删敌人，去掉每帧 slice 拷贝
        
        l7Enemies.forEach(e => {
            if (!e || typeof e !== 'object' || typeof e.hp !== 'number' || e.hp <= 0) return;
            
            // 关键限制 1：榴弹不具备提前标记未发现敌人的能力！必须满足 player 能看见 enemy
            // 2026-11-10 重组 V6：加视线遮挡——canSee 不认 L7 家具，隔着家具也能锁定；与渲染用同一套视线段
            const isVisible = getLosToPlayerCached(e);
            if (!isVisible) return;
            
            // 关键限制 2：瞄准判定（玩家准星方向与敌人的夹角小于 0.35 rad，或距离鼠标/玩家很近）
            const distToPlayer = Math.hypot(e.x - player.x, e.y - player.y);
            const distToMouse = Math.hypot(e.x - worldMouse.x, e.y - worldMouse.y);
            const enemyAngle = Math.atan2(e.y - player.y, e.x - player.x);
            const angleDiff = Math.abs(Math.atan2(Math.sin(enemyAngle - aimAngle), Math.cos(enemyAngle - aimAngle)));
            
            const effectiveRange = (getEffectiveWeapon(currentWeapon) || {}).range || 450;
            const isAimedAt = (angleDiff < 0.35 && distToPlayer <= effectiveRange + 80) || (distToMouse < 60);
            
            if (isAimedAt) {
                ctx.save();
                ctx.translate(e.x, e.y);
                
                const lockColor = '#00FF66';
                const pulses = Math.sin(Date.now() * 0.008) * 3;
                const boxSize = 44 + pulses;
                const half = boxSize / 2;
                const cornerLen = 10;
                
                ctx.strokeStyle = lockColor;
                ctx.fillStyle = lockColor;
                ctx.shadowColor = lockColor;
                ctx.shadowBlur = 10;
                ctx.lineWidth = 1.8;
                
                ctx.beginPath();
                ctx.moveTo(-half, -half + cornerLen); ctx.lineTo(-half, -half); ctx.lineTo(-half + cornerLen, -half);
                ctx.moveTo(half - cornerLen, -half); ctx.lineTo(half, -half); ctx.lineTo(half, -half + cornerLen);
                ctx.moveTo(half - cornerLen, half); ctx.lineTo(half, half); ctx.lineTo(half, half - cornerLen);
                ctx.moveTo(-half + cornerLen, half); ctx.lineTo(-half, half); ctx.lineTo(-half, half - cornerLen);
                ctx.stroke();
                
                ctx.beginPath();
                ctx.arc(0, 0, 3, 0, Math.PI * 2);
                ctx.fill();
                
                ctx.font = 'bold 9px monospace';
                ctx.textAlign = 'center';
                ctx.fillText(`LOCK: ${Math.round(distToPlayer)}m`, 0, -half - 6);
                
                ctx.restore();
            }
        });
    }

    if (player.hp > 0) {
        ctx.save();
        const worldMouse = getWorldMouse();

        if (!isPaused && isKillstreakSupportedLevel(levelId) && currentWeapon && currentWeapon.id === WEAPONS.UAV.id) {
            // Level 0 UAV 专用战术卫星瞄准准星
            // 2026-11-02 修复：translate 必须用 save/restore 包裹，否则会污染后续
            // drawAgent(player.x, player.y) 的坐标，导致 UAV 选中时玩家精灵被画到
            // (player.x+mouse.x, player.y+mouse.y) —— 用户看到的"玩家消失"和"光影错位"
            ctx.save();
            ctx.translate(worldMouse.x, worldMouse.y);
            const now = Date.now() * 0.003;
            ctx.strokeStyle = '#00FF66';
            ctx.lineWidth = 1.8;
            ctx.shadowColor = '#00FF66';
            ctx.shadowBlur = 10;
            
            ctx.beginPath();
            ctx.arc(0, 0, 26, now, now + Math.PI * 1.5);
            ctx.stroke();
            
            ctx.strokeStyle = '#00E5FF';
            ctx.beginPath();
            ctx.arc(0, 0, 34, -now, -now + Math.PI * 1.2);
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(0, -10); ctx.lineTo(10, 0); ctx.lineTo(0, 10); ctx.lineTo(-10, 0); ctx.closePath();
            ctx.stroke();

            ctx.fillStyle = '#00FF66';
            ctx.beginPath(); ctx.arc(0, 0, 2.5, 0, Math.PI * 2); ctx.fill();

            ctx.font = 'bold 10px monospace';
            ctx.textAlign = 'center';
            ctx.fillText(`[UAV STRIKE LOCK]`, 0, -42);
            ctx.fillStyle = '#00E5FF';
            ctx.fillText(`STRIKES: ${level0UavAmmo}`, 0, 48);
            ctx.restore(); // 2026-11-02：恢复 translate，隔离准星坐标系
        } else {
            const laserLineColor = (levelId === 'level0_test') ? 'rgba(255, 51, 68, 0.25)' : 'rgba(0, 255, 102, 0.25)';
            const reticleColor = (levelId === 'level0_test') ? '#FF3344' : '#00FF66';
            ctx.strokeStyle = laserLineColor; ctx.lineWidth = 1; ctx.setLineDash([4, 4]);
            ctx.beginPath(); ctx.moveTo(player.x, player.y); ctx.lineTo(worldMouse.x, worldMouse.y); ctx.stroke();
            ctx.strokeStyle = reticleColor; ctx.setLineDash([]);
            ctx.beginPath(); ctx.arc(worldMouse.x, worldMouse.y, 6, 0, Math.PI*2); ctx.stroke();
        }
        if (levelId === 'level7_test' && window.__l8HellFormVisualEnabled) {
            drawL8HellFormPlayer(player.x, player.y, player.angle, player.walkCycle, player.hp, player.maxHp, 1.0);
        } else {
            drawAgent(player.x, player.y, player.angle, true, player.walkCycle, false, player.hp, player.maxHp, 0, 1.0);
        }
        if (player.rootTimer > 0) {
            ctx.save();
            ctx.translate(player.x, player.y);
            const pulse = 1 + Math.sin(Date.now() * 0.015) * 0.15;
            // Infernal fiery thorny ring matching black-red lava palette
            ctx.strokeStyle = '#dc2626';
            ctx.lineWidth = 2.6;
            ctx.shadowColor = '#991b1b';
            ctx.shadowBlur = 14;
            ctx.beginPath();
            ctx.arc(0, 0, 24 * pulse, 0, Math.PI * 2);
            ctx.stroke();

            // Molten magma spikes & charred chains
            ctx.strokeStyle = '#ea580c';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            for (let i = 0; i < 6; i++) {
                const ang = (i * Math.PI / 3) + (Date.now() * 0.003);
                const r1 = 14, r2 = 26 * pulse;
                ctx.moveTo(Math.cos(ang) * r1, Math.sin(ang) * r1);
                ctx.lineTo(Math.cos(ang) * r2, Math.sin(ang) * r2);
            }
            ctx.stroke();

            // Glowing volcanic sparks at chain junctions
            ctx.fillStyle = '#f97316';
            for (let i = 0; i < 6; i++) {
                const ang = (i * Math.PI / 3) + (Date.now() * 0.003);
                const r2 = 26 * pulse;
                ctx.beginPath();
                ctx.arc(Math.cos(ang) * r2, Math.sin(ang) * r2, 1.8, 0, Math.PI * 2);
                ctx.fill();
            }

            // Overhead Warning Label
            ctx.font = 'bold 11px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#f87171';
            ctx.shadowColor = '#000000';
            ctx.shadowBlur = 6;
            ctx.fillText('⚠️ 熔火锁链束缚 (ROOTED)', 0, -32);
            ctx.restore();
        }
    }

    particles.forEach(p => {
        ctx.globalAlpha = Math.max(0, Math.min(1, p.maxLife ? p.life / p.maxLife : 1));
        if (p.isBloodSeal) {
            ctx.save();
            ctx.strokeStyle = p.color || '#f43f5e';
            ctx.lineWidth = 1.8;
            const curR = p.radius + (p.maxRadius - p.radius) * (1 - p.life / p.maxLife);
            ctx.beginPath();
            ctx.arc(p.x, p.y, curR, 0, Math.PI * 2);
            ctx.stroke();
            ctx.lineWidth = 1;
            ctx.beginPath();
            for (let k = 0; k < 5; k++) {
                const a = (k * Math.PI * 2) / 5 - Math.PI / 2;
                const px = p.x + Math.cos(a) * curR;
                const py = p.y + Math.sin(a) * curR;
                if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.stroke();
            ctx.restore();
        } else if (p.isSoulStreamer || p.isHellRiteParticle) {
            ctx.save();
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size || 3, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        } else if (p.isGlassShard) {
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rot || 0);
            const s = p.size || 3;
            if (p.shardType === 0) {
                ctx.fillStyle = p.color || '#e0f2fe';
                ctx.beginPath();
                ctx.moveTo(-s, -s * 0.45);
                ctx.lineTo(s, 0.1 * s);
                ctx.lineTo(-s * 0.2, s * 0.65);
                ctx.closePath();
                ctx.fill();
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 0.55;
                ctx.stroke();
            } else {
                ctx.strokeStyle = p.color || '#cffafe';
                ctx.lineWidth = 1.25;
                ctx.beginPath();
                ctx.moveTo(-s * 1.1, -s * 0.25);
                ctx.lineTo(s * 0.1, s * 0.2);
                ctx.lineTo(s * 1.05, -s * 0.15);
                ctx.stroke();
            }
            ctx.restore();
        } else if (p.isFluidDrop) {
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(Math.atan2(p.vy, p.vx));
            const r = p.size || 2.2;
            ctx.fillStyle = p.color || '#10b981';
            ctx.beginPath();
            ctx.ellipse(0, 0, r * 1.4, r * 0.82, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        } else {
            ctx.fillStyle = p.color;
            ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
        }
    });
    ctx.globalAlpha = 1.0;
    drawPodEffects();
    flushPodBreakoutImpactsAfterDraw();
    drawAutopsyEffects();

    grenades.forEach(g => {
        ctx.save();
        if (g.isEnemyGrenade) {
            // V8：抛物线投掷——飞行中按抛物线抬高（视觉高度），落地后回到地面
            let gz = 0;
            if (!g.landed && g.maxDist > 0) {
                const t = Math.max(0, Math.min(1, (g.traveled || 0) / g.maxDist));
                gz = 4 * 28 * t * (1 - t); // 抛物线，最高 28px
            }
            // 地面阴影（随高度缩小）
            ctx.fillStyle = 'rgba(0,0,0,0.35)';
            ctx.beginPath(); ctx.ellipse(g.x, g.y, Math.max(2, g.radius * (1 - gz / 60)), Math.max(1, g.radius * 0.45 * (1 - gz / 60)), 0, 0, Math.PI * 2); ctx.fill();
            // V7：敌方手雷——实心圆 + 脉冲警示环 + 倒计时/方向指示
            // V9：改橙色，与玩家布下的雷同色（#FF6600；之前是红 #FF3344）
            ctx.fillStyle = '#FF6600';
            ctx.beginPath(); ctx.arc(g.x, g.y - gz, g.radius, 0, Math.PI * 2); ctx.fill();
            const pulse = 1 + Math.sin(Date.now() * 0.01) * 0.25;
            ctx.strokeStyle = 'rgba(255,102,0,0.8)';
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(g.x, g.y - gz, g.radius + 6 * pulse, 0, Math.PI * 2); ctx.stroke();
            // V16：手雷落地后画爆炸范围虚线圆（blastRadius 120），让范围看得见（L7/L8 通用）
            if (g.landed) {
                ctx.strokeStyle = 'rgba(255,102,0,0.55)';
                ctx.lineWidth = 1.5;
                ctx.setLineDash([8, 6]);
                ctx.beginPath(); ctx.arc(g.x, g.y, g.blastRadius || 120, 0, Math.PI * 2); ctx.stroke();
                ctx.setLineDash([]);
            }
            if (typeof drawEnemyGrenadeIndicator === 'function') drawEnemyGrenadeIndicator(g);
        } else {
            ctx.fillStyle = '#FF9900';
            ctx.beginPath(); ctx.arc(g.x, g.y, g.radius, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
    });

    drawLevel0MagicWeapons();

    // Batched Standard Player Bullets
    ctx.fillStyle = '#FF9900';
    ctx.beginPath();
    playerBullets.forEach(b => { 
        if (!b.isSoulSiphon && !b.isShotgunSlug) {
            ctx.moveTo(b.x + (b.radius || 3.5), b.y);
            ctx.arc(b.x, b.y, b.radius || 3.5, 0, Math.PI * 2); 
        }
    });
    ctx.fill();

    // Render Large-Caliber Shotgun Slugs (Heavy Parallel Slugs)
    playerBullets.forEach(b => {
        if (b.isShotgunSlug) {
            ctx.save();
            ctx.fillStyle = '#ea580c';
            ctx.shadowColor = '#f97316';
            ctx.shadowBlur = 8;
            ctx.beginPath();
            ctx.arc(b.x, b.y, b.radius || 5.6, 0, Math.PI * 2);
            ctx.fill();
            // Hot Incandescent Core
            ctx.fillStyle = '#ffedd5';
            ctx.beginPath();
            ctx.arc(b.x, b.y, (b.radius || 5.6) * 0.45, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
    });

    // Render Soul Siphon Bullets separately with rich demonic effects
    playerBullets.forEach(b => {
        if (b.isSoulSiphon) {
            ctx.save();
            ctx.translate(b.x, b.y);
            
            // Outer Pulsing Demonic Aura
            const pulseR = (b.radius || 8) + Math.sin(Date.now() * 0.02) * 2;
            const grad = ctx.createRadialGradient(0, 0, 1, 0, 0, pulseR + 4);
            grad.addColorStop(0, '#fff1f2');
            grad.addColorStop(0.4, '#f43f5e');
            grad.addColorStop(0.8, 'rgba(225, 29, 72, 0.45)');
            grad.addColorStop(1, 'rgba(159, 18, 57, 0)');
            
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(0, 0, pulseR + 4, 0, Math.PI * 2);
            ctx.fill();

            // Center Crimson Orb
            ctx.fillStyle = '#e11d48';
            ctx.beginPath();
            ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
            ctx.fill();

            // Hot White Core
            ctx.fillStyle = '#fff1f2';
            ctx.beginPath();
            ctx.arc(0, 0, 2, 0, Math.PI * 2);
            ctx.fill();

            // Rotating micro tendrils
            ctx.strokeStyle = '#fda4af';
            ctx.lineWidth = 1;
            const now = Date.now() * 0.01;
            for (let k = 0; k < 3; k++) {
                const a = now + k * (Math.PI * 2 / 3);
                ctx.beginPath();
                ctx.moveTo(Math.cos(a) * 4, Math.sin(a) * 4);
                ctx.lineTo(Math.cos(a) * 9, Math.sin(a) * 9);
                ctx.stroke();
            }

            ctx.restore();
        }
    });
    
    // Batched Enemy Bullets
    ctx.fillStyle = '#FF9900';
    ctx.beginPath();
    enemyBullets.forEach(eb => { 
        if (!eb.isHellfire) {
            ctx.moveTo(eb.x + 3.5, eb.y);
            ctx.arc(eb.x, eb.y, 3.5, 0, Math.PI * 2); 
        }
    });
    ctx.fill();

    // Hellfire Bullets from Demons
    enemyBullets.forEach(eb => {
        if (eb.isHellfire) {
            ctx.save();
            ctx.fillStyle = '#ff2200';
            ctx.shadowColor = '#ff5500';
            ctx.shadowBlur = 10;
            ctx.beginPath();
            ctx.arc(eb.x, eb.y, 4.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#fef08a';
            ctx.beginPath();
            ctx.arc(eb.x, eb.y, 2, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
    });

    // 光照增强 pass（lighting.js，加法叠加，不改变原版绘制）
    // 2026-11-02：盲区内无光影——给玩家和摄像头也打上 __inBlindZone 标记
    try {
        if (typeof player !== 'undefined' && player && typeof inBlindZone === 'function') {
            player.__inBlindZone = inBlindZone(player.x, player.y);
        }
        if (typeof cameras !== 'undefined' && Array.isArray(cameras) && typeof inBlindZone === 'function') {
            for (const cam of cameras) { if (cam) cam.__inBlindZone = inBlindZone(cam.x, cam.y); }
        }
    } catch (e3) {}
    if ((levelId === 'level7_test' || levelId === 'level7_lab') && typeof window.__drawL8LabFlicker === 'function') {
        try { window.__drawL8LabFlicker(ctx, minScreenX, minScreenY, maxScreenX, maxScreenY); } catch (e) { console.error('lab flicker:', e); }
    }
    if (window.__drawLightingPass) { try { window.__drawLightingPass(ctx, { obstacles: obstacles, cameras: cameras, props: props, player: (typeof player !== 'undefined' ? player : (typeof window !== 'undefined' ? window.player : null)), enemies: (typeof enemies !== 'undefined' ? enemies : []), width: width, height: height, cameraX: window.cameraX || 0, cameraY: window.cameraY || 0, levelId: (typeof getCurrentLevelId === 'function' ? getCurrentLevelId() : ''), playerEffFov: (typeof getPlayerEffectiveFOV === 'function' ? getPlayerEffectiveFOV() : null) }); } catch (e2) { console.error("lighting pass:", e2); } }
    } catch (e) {
        console.error("Error during draw world:", e);
    } finally {
        ctx.restore(); // 恢复相机平移状态，准备在屏幕固定空间绘制 HUD
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    try {
        drawWeaponIcons();
        drawL8HellWeaponIcons();
        drawGasMaskHud();
        drawReloadProgress();
    } catch (e) {
        console.error("Error in drawWeaponIcons:", e);
    }
}

window.__gameLoopId = (window.__gameLoopId || 0) + 1;
const myLoopId = window.__gameLoopId;

let lastLoopTimestamp = typeof performance !== 'undefined' ? performance.now() : Date.now();

function gameLoop() {
    if (window.__gameLoopId !== myLoopId) {
        return; // Prevent duplicate concurrent loops
    }
    requestAnimationFrame(gameLoop);

    if (window.__isResettingGame) {
        return; // Skip this tick during level reset / reinitialization
    }

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    let dt = (now - lastLoopTimestamp) / 1000;
    lastLoopTimestamp = now;
    if (dt > 0.05) dt = 0.05; // Cap delta time at 50ms to prevent math jumps after tab idle/switching
    if (dt < 0.001) dt = 0.001;
    const frameFactor = Math.min(3.0, Math.max(0.4, dt / (1 / 60)));

    window.__frameFactor = frameFactor;

    if (typeof soundManager !== 'undefined') {
        soundManager.updateGameState(typeof isGameOver !== 'undefined' ? isGameOver : false, typeof isPaused !== 'undefined' ? isPaused : true);
    }

    if (ensureCanvas()) {
        try {
            const isPlaying = (window.__viewState === 'playing') && !isPaused;
            if (isPlaying) {
                currentFrameCount++;
                // 打击感：创伤衰减 + 击杀顿帧（2026-11-01）
                if (typeof window.__juiceTick === 'function') window.__juiceTick(dt);
                const skipUpd = (typeof window.__juiceShouldSkipUpdate === 'function') && window.__juiceShouldSkipUpdate();
                if (!skipUpd) update(dt);
                draw();
            } else if (window.__viewState === 'playing' && isPaused) {
                // When in-game but paused, draw once so pause overlay is visible, skip update tick
                draw();
            } else {
                // When on main menu or prologue/lore overlay, clear canvas and skip heavy world rendering
                if (ctx && canvas) {
                    ctx.setTransform(1, 0, 0, 1, 0, 0);
                    ctx.clearRect(0, 0, canvas.width, canvas.height);
                }
            }
        } catch (e) {
            console.error("Engine loop error caught:", e);
            if (ctx) {
                try { ctx.setTransform(1, 0, 0, 1, 0, 0); } catch (_) {}
            }
        }
    }
}

function updateLevel0MagicWeapons() {
    // 1. Update Rune Scythes
    for (let i = runeScythes.length - 1; i >= 0; i--) {
        let sc = runeScythes[i];
        sc.spinAngle += 0.35;

        // Emit trailing rune embers during flight
        if (Math.random() < 0.7) {
            particles.push({
                x: sc.x + (Math.random() - 0.5) * 12,
                y: sc.y + (Math.random() - 0.5) * 12,
                vx: (Math.random() - 0.5) * 2,
                vy: (Math.random() - 0.5) * 2,
                life: 18, maxLife: 18,
                color: Math.random() < 0.6 ? '#cbd5e1' : '#f43f5e'
            });
        }

        if (!sc.returning) {
            sc.x += sc.vx;
            sc.y += sc.vy;
            sc.traveled += Math.hypot(sc.vx, sc.vy);
            if (sc.traveled >= sc.maxDist) {
                sc.returning = true;
                sc.hitEnemies.clear();
            }
        } else {
            const dx = player.x - sc.x;
            const dy = player.y - sc.y;
            const dist = Math.hypot(dx, dy);
            if (dist < 22) {
                runeScythes.splice(i, 1);
                continue;
            }
            const angle = Math.atan2(dy, dx);
            sc.x += Math.cos(angle) * (sc.speed || 15) * 1.25;
            sc.y += Math.sin(angle) * (sc.speed || 15) * 1.25;
        }

        for (let e of enemies) {
            if (e.hp <= 0 || sc.hitEnemies.has(e)) continue;
            if (Math.hypot(sc.x - e.x, sc.y - e.y) < (sc.radius + 18)) {
                sc.hitEnemies.add(e);
                applyDamageToEnemy(e, sc.damage);
                e.hitTimer = 8;
                e.alert = true;
                createExplosion(sc.x, sc.y, 10, '#f43f5e');
                if (sc.returning) {
                    e.x += (player.x - e.x) * 0.08;
                    e.y += (player.y - e.y) * 0.08;
                }
            }
        }

        // Check collection of dropped items (medkits, batteries, weapons, etc.)
        for (let j = dropItems.length - 1; j >= 0; j--) {
            let item = dropItems[j];
            if (Math.hypot(sc.x - item.x, sc.y - item.y) < (sc.radius + 22)) {
                if (typeof soundManager !== 'undefined') soundManager.playPickup();
                if (item.type === 'medkit') {
                    player.hp = Math.min(player.maxHp, player.hp + 35);
                    addLog("镰刀回收拾取: 医疗包 (+35 生命值)");
                    createExplosion(item.x, item.y, 14, '#00FF66');
                } else if (item.type === 'battery') {
                    player.shield = Math.min(player.maxShield, player.shield + 50);
                    blindEnergy = Math.min(MAX_BLIND_ENERGY, blindEnergy + 40);
                    addLog("镰刀回收拾取: 补给 (+50 防弹衣 / +40 能量)");
                    createExplosion(item.x, item.y, 14, '#00CCFF');
                } else if (item.type === 'ammo') {
                    const a = __l78AmmoGet(currentWeapon.id);
                    a.reserve += 30;
                    addLog(`镰刀回收拾取: 弹药包 (+30 发)`);
                    createExplosion(item.x, item.y, 14, '#FFCC00');
                } else if (item.type === 'weapon') {
                    const wp = item.weaponData;
                    if (!unlockedWeapons.includes(wp.id)) {
                        unlockedWeapons.push(wp.id);
                        addLog(`镰刀回收解锁武器: [${wp.name}]！`);
                    } else {
                        addLog(`镰刀回收拾取武器: [${wp.name}]`);
                    }
                    switchWeapon(wp);
                    createExplosion(item.x, item.y, 16, '#FFFF00');
                } else if (item.type === 'classified_drive' || item.type === 'gold_vault_crown') {
                    level3TargetSecured = true;
                    addLog("💾 镰刀回收获取绝密数据芯片！");
                    createExplosion(item.x, item.y, 25, '#00CCFF');
                }
                dropItems.splice(j, 1);
            }
        }
    }

    // 2. Update Lava Circles
    for (let i = lavaCircles.length - 1; i >= 0; i--) {
        let lc = lavaCircles[i];
        lc.timer++;
        if (lc.timer >= lc.delay) {
            lc.tickTimer = (lc.tickTimer || 0) + 1;
            // 2026-11-01 地狱改造：激活瞬间（第一帧）结算一次全额伤害 + 定身
            if (lc.timer === lc.delay) {
                enemies.forEach(e => {
                    if (e.hp <= 0) return;
                    if (Math.hypot(e.x - lc.x, e.y - lc.y) <= lc.radius) {
                        applyDamageToEnemy(e, lc.damage);
                        e.hitTimer = 6;
                        e.alert = true;
                        e.burnTimer = 90;
                        e.rootTimer = 60; // 定身约1秒
                        createExplosion(e.x, e.y, 20, '#f97316');
                        createExplosion(e.x, e.y, 12, '#fef08a');
                    }
                });
            }
            if (lc.tickTimer % 8 === 0) {
                enemies.forEach(e => {
                    if (e.hp <= 0) return;
                    if (Math.hypot(e.x - lc.x, e.y - lc.y) <= lc.radius) {
                        applyDamageToEnemy(e, Math.round(lc.damage * 0.10));
                        e.hitTimer = 6;
                        e.alert = true;
                        e.burnTimer = 60;
                        createExplosion(e.x, e.y, 12, '#f97316');
                    }
                });
            }
            if (Math.random() < 0.85) {
                const ang = Math.random() * Math.PI * 2;
                const r = Math.random() * lc.radius;
                particles.push({
                    x: lc.x + Math.cos(ang) * r,
                    y: lc.y + Math.sin(ang) * r,
                    vx: (Math.random() - 0.5) * 5,
                    vy: -2.5 - Math.random() * 5,
                    life: 25,
                    maxLife: 25,
                    color: Math.random() < 0.35 ? '#ffffff' : (Math.random() < 0.5 ? '#fef08a' : (Math.random() < 0.5 ? '#f97316' : '#dc2626'))
                });
            }
        } else {
            if (Math.random() < 0.5) {
                const ang = Math.random() * Math.PI * 2;
                const r = Math.random() * (lc.radius * 0.8);
                particles.push({
                    x: lc.x + Math.cos(ang) * r,
                    y: lc.y + Math.sin(ang) * r,
                    vx: (Math.random() - 0.5) * 2,
                    vy: -1 - Math.random() * 2,
                    life: 16,
                    maxLife: 16,
                    color: '#fef08a'
                });
            }
        }
        if (lc.timer >= lc.delay + lc.duration) {
            lavaCircles.splice(i, 1);
        }
    }

    // 3. Update Blood Sacrifice Ground Seals
    for (let i = bloodSacrificeSeals.length - 1; i >= 0; i--) {
        let seal = bloodSacrificeSeals[i];
        seal.timer++;

        // 2026-11-01 地狱改造：方阵持续期间逐帧补血/甲（敌人越强补得越多）
        if (seal.healHp > 0 && seal.healedHp < seal.healHp) {
            const perFrame = seal.healHp / seal.duration;
            const add = Math.min(perFrame, seal.healHp - seal.healedHp);
            const before = player.hp;
            player.hp = Math.min(player.maxHp, player.hp + add);
            seal.healedHp += (player.hp - before);
        }
        if (seal.healShield > 0 && seal.healedShield < seal.healShield) {
            const perFrame = seal.healShield / seal.duration;
            const add = Math.min(perFrame, seal.healShield - seal.healedShield);
            const before = player.shield;
            player.shield = Math.min(player.maxShield, player.shield + add);
            seal.healedShield += (player.shield - before);
        }

        if (seal.radius < seal.maxRadius) {
            seal.radius += (seal.maxRadius - seal.radius) * 0.18;
        }
        seal.rotation += 0.012;

        if (seal.timer % 3 === 0 && seal.timer < seal.duration - 20) {
            const ang = Math.random() * Math.PI * 2;
            const r = Math.random() * (seal.radius * 0.85);
            particles.push({
                x: seal.x + Math.cos(ang) * r,
                y: seal.y + Math.sin(ang) * r,
                vx: (Math.random() - 0.5) * 1.5,
                vy: -1.2 - Math.random() * 2.2,
                life: 25 + Math.floor(Math.random() * 15),
                maxLife: 40,
                color: Math.random() < 0.6 ? '#f43f5e' : '#fbcfe8',
                isSoulStreamer: true
            });
        }

        if (seal.timer >= seal.duration) {
            bloodSacrificeSeals.splice(i, 1);
        }
    }

    // 2026-11-02: 地狱血祭完成法阵
    updateHellAltarSeals();
}

function drawBloodSacrificeSeals() {
    bloodSacrificeSeals.forEach(seal => {
        ctx.save();
        ctx.translate(seal.x, seal.y);

        let alpha = 1.0;
        if (seal.timer > seal.duration - 30) {
            alpha = (seal.duration - seal.timer) / 30;
        }
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

        const r = seal.radius;

        // 1. Ground Crimson Pulse Glow
        const pulseR = r + Math.sin(seal.timer * 0.15) * 5;
        const bgGrad = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, pulseR);
        bgGrad.addColorStop(0, 'rgba(244, 63, 94, 0.55)');
        bgGrad.addColorStop(0.35, 'rgba(225, 29, 72, 0.38)');
        bgGrad.addColorStop(0.7, 'rgba(159, 18, 57, 0.22)');
        bgGrad.addColorStop(1, 'rgba(136, 19, 55, 0)');

        ctx.fillStyle = bgGrad;
        ctx.beginPath();
        ctx.arc(0, 0, pulseR, 0, Math.PI * 2);
        ctx.fill();

        // 2. Dual Concentric Runic Borders
        ctx.strokeStyle = '#f43f5e';
        ctx.lineWidth = 2.8;
        ctx.shadowColor = '#f43f5e';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#fda4af';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
        ctx.stroke();

        // 3. Circumference Runic Nodes & Ticks (12 Outer Nodes)
        for (let k = 0; k < 12; k++) {
            const a = (k * Math.PI * 2) / 12 + seal.rotation * 0.5;
            const px1 = Math.cos(a) * (r * 0.82);
            const py1 = Math.sin(a) * (r * 0.82);
            const px2 = Math.cos(a) * r;
            const py2 = Math.sin(a) * r;

            ctx.strokeStyle = '#f43f5e';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(px1, py1);
            ctx.lineTo(px2, py2);
            ctx.stroke();

            if (k % 2 === 0) {
                ctx.fillStyle = '#fff1f2';
                ctx.beginPath();
                ctx.arc(px2, py2, 2.8, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        // 4. Inscribed Rotating Sacrificial Pentagram & Hexagon
        ctx.save();
        ctx.rotate(seal.rotation);

        // Hexagram (2026-11-02: pentagram → hexagram, matches hexagon)
        ctx.strokeStyle = '#e11d48';
        ctx.lineWidth = 2.2;
        const starR = r * 0.82;
        // 上三角
        ctx.beginPath();
        for (let k = 0; k < 3; k++) {
            const a1 = (k * Math.PI * 2) / 3 - Math.PI / 2;
            const px = Math.cos(a1) * starR;
            const py = Math.sin(a1) * starR;
            if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
        // 下三角
        ctx.beginPath();
        for (let k = 0; k < 3; k++) {
            const a1 = (k * Math.PI * 2) / 3 + Math.PI / 2;
            const px = Math.cos(a1) * starR;
            const py = Math.sin(a1) * starR;
            if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();

        // Inner Hexagon
        ctx.strokeStyle = '#fda4af';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        const innerR = r * 0.48;
        for (let k = 0; k < 6; k++) {
            const a2 = (k * Math.PI * 2) / 6;
            const px = Math.cos(a2) * innerR;
            const py = Math.sin(a2) * innerR;
            if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();

        ctx.restore();

        // 5. Central Sacrificial Eye Node
        ctx.fillStyle = '#fff1f2';
        ctx.shadowColor = '#fff1f2';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.18, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#be123c';
        ctx.shadowBlur = 0;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.09, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    });
}


// 2026-11-02：地狱血祭完成祭坛法阵 更新+绘制（复用血祭印风格，法阵+粒子红→青渐变）
// 红 → 青 smoothstep 插值
function lerpHellRiteRGB(t, c1, c2) {
    t = Math.max(0, Math.min(1, t));
    const s = t * t * (3 - 2 * t);
    return [
        Math.round(c1[0] + (c2[0] - c1[0]) * s),
        Math.round(c1[1] + (c2[1] - c1[1]) * s),
        Math.round(c1[2] + (c2[2] - c1[2]) * s)
    ];
}
function hellRiteColor(t, c1, c2) {
    const [r, g, b] = lerpHellRiteRGB(t, c1, c2);
    return `rgb(${r},${g},${b})`;
}
function hellRiteColorA(t, c1, c2, a) {
    const [r, g, b] = lerpHellRiteRGB(t, c1, c2);
    return `rgba(${r},${g},${b},${a})`;
}
// 法阵主色：红 #f43f5e(244,63,94) → 青 #22d3ee(34,211,238)
// 法阵辅色：粉 #fca5a5(252,165,165) → 浅青 #a5f3fc(165,243,252)
// 法阵深色：暗红 #dc2626(220,38,38) → 深青 #0e7490(14,116,144)
const HELL_RITE_MAIN = [[244,63,94],[34,211,238]];
const HELL_RITE_SUB = [[252,165,165],[165,243,252]];
const HELL_RITE_DARK = [[220,38,38],[14,116,144]];
function updateHellAltarSeals() {
    for (let i = hellAltarSeals.length - 1; i >= 0; i--) {
        let seal = hellAltarSeals[i];
        seal.timer++;

        if (seal.radius < seal.maxRadius) {
            seal.radius += (seal.maxRadius - seal.radius) * 0.12;
        }
        seal.rotation += 0.015;

        // 持续喷发升天粒子（红色出生，随高度渐变为青色）
        if (seal.timer % 2 === 0 && seal.timer < seal.duration - 30) {
            const ang = Math.random() * Math.PI * 2;
            const r = Math.random() * (seal.radius * 0.7);
            const sx = seal.x + Math.cos(ang) * r;
            const sy = seal.y + Math.sin(ang) * r * 0.5;
            particles.push({
                x: sx, y: sy,
                vx: (Math.random() - 0.5) * 1.2,
                vy: -2.5 - Math.random() * 3.5,
                life: 80 + Math.floor(Math.random() * 40),
                maxLife: 120,
                color: '#f43f5e',
                size: 2 + Math.random() * 1,
                isHellRiteParticle: true,
                spawnY: sy
            });
        }

        if (seal.timer >= seal.duration) {
            hellAltarSeals.splice(i, 1);
            // 法阵播完才弹完成窗口（动画 240 帧 ≈ 4 秒；之前是 1.5 秒就弹，遮住后半段动画）
            if (hellAltarSeals.length === 0 && window.__hellState && window.__hellState.hellPopupPending && !isGameOver) {
                window.__hellState.hellPopupPending = false;
                showHellCompletePopup();
            }
        }
    }
}

function drawHellAltarSeals() {
    hellAltarSeals.forEach(seal => {
        ctx.save();
        ctx.translate(seal.x, seal.y);

        let alpha = 1.0;
        if (seal.timer < 15) alpha = seal.timer / 15;
        if (seal.timer > seal.duration - 40) alpha = (seal.duration - seal.timer) / 40;
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

        const r = seal.radius;
        // 法阵整体随时间红→青渐变
        const ct = seal.timer / seal.duration;
        const mainC = hellRiteColor(ct, HELL_RITE_MAIN[0], HELL_RITE_MAIN[1]);
        const subC = hellRiteColor(ct, HELL_RITE_SUB[0], HELL_RITE_SUB[1]);
        const darkC = hellRiteColor(ct, HELL_RITE_DARK[0], HELL_RITE_DARK[1]);

        // 1. 脉动地光（红→青）
        const pulseR = r + Math.sin(seal.timer * 0.12) * 6;
        const bgGrad = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, pulseR);
        bgGrad.addColorStop(0, hellRiteColorA(ct, HELL_RITE_MAIN[0], HELL_RITE_MAIN[1], 0.6));
        bgGrad.addColorStop(0.4, hellRiteColorA(ct, HELL_RITE_DARK[0], HELL_RITE_DARK[1], 0.4));
        bgGrad.addColorStop(0.75, hellRiteColorA(ct, [153,27,27], [8,80,100], 0.2));
        bgGrad.addColorStop(1, hellRiteColorA(ct, [127,29,29], [6,60,80], 0));
        ctx.fillStyle = bgGrad;
        ctx.beginPath();
        ctx.arc(0, 0, pulseR, 0, Math.PI * 2);
        ctx.fill();

        // 2. 双同心符文边
        ctx.strokeStyle = mainC;
        ctx.lineWidth = 3;
        ctx.shadowColor = mainC;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = subC;
        ctx.lineWidth = 1.5;
        ctx.shadowBlur = 0;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
        ctx.stroke();

        // 3. 12 圆周符文节点
        for (let k = 0; k < 12; k++) {
            const a = (k * Math.PI * 2) / 12 + seal.rotation * 0.5;
            const px1 = Math.cos(a) * (r * 0.82);
            const py1 = Math.sin(a) * (r * 0.82);
            const px2 = Math.cos(a) * r;
            const py2 = Math.sin(a) * r;
            ctx.strokeStyle = mainC;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(px1, py1);
            ctx.lineTo(px2, py2);
            ctx.stroke();
            if (k % 2 === 0) {
                ctx.fillStyle = subC;
                ctx.beginPath();
                ctx.arc(px2, py2, 3, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        // 4. 旋转六芒星 + 内六边形
        ctx.save();
        ctx.rotate(seal.rotation);
        ctx.strokeStyle = darkC;
        ctx.lineWidth = 2.5;
        ctx.shadowColor = darkC;
        ctx.shadowBlur = 10;
        const starR = r * 0.82;
        // 上三角
        ctx.beginPath();
        for (let k = 0; k < 3; k++) {
            const a1 = (k * Math.PI * 2) / 3 - Math.PI / 2;
            const px = Math.cos(a1) * starR;
            const py = Math.sin(a1) * starR;
            if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
        // 下三角
        ctx.beginPath();
        for (let k = 0; k < 3; k++) {
            const a1 = (k * Math.PI * 2) / 3 + Math.PI / 2;
            const px = Math.cos(a1) * starR;
            const py = Math.sin(a1) * starR;
            if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = subC;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        const innerR = r * 0.48;
        for (let k = 0; k < 6; k++) {
            const a2 = (k * Math.PI * 2) / 6;
            const px = Math.cos(a2) * innerR;
            const py = Math.sin(a2) * innerR;
            if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
        ctx.restore();

        // 5. 中央祭眼
        ctx.fillStyle = hellRiteColor(ct, [254,242,242], [236,254,255]);
        ctx.shadowColor = hellRiteColor(ct, [254,242,242], [236,254,255]);
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.18, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = hellRiteColor(ct, [185,28,28], [14,116,144]);
        ctx.shadowBlur = 0;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.09, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    });
}

function drawLevel0MagicWeapons() {
    lavaCircles.forEach(lc => {
        ctx.save();
        ctx.translate(lc.x, lc.y);

        if (lc.timer < lc.delay) {
            // === PREPARATION / CAST PHASE ===
            const progress = lc.timer / lc.delay;
            const curR = lc.radius * (0.4 + 0.6 * progress);

            // Ground Energy Glow
            const bgGrad = ctx.createRadialGradient(0, 0, 5, 0, 0, curR + 10);
            bgGrad.addColorStop(0, 'rgba(254, 240, 138, 0.45)');
            bgGrad.addColorStop(0.5, 'rgba(249, 115, 22, 0.35)');
            bgGrad.addColorStop(0.85, 'rgba(225, 29, 72, 0.20)');
            bgGrad.addColorStop(1, 'rgba(185, 28, 28, 0)');
            ctx.fillStyle = bgGrad;
            ctx.beginPath();
            ctx.arc(0, 0, curR + 10, 0, Math.PI * 2);
            ctx.fill();

            // Outer Concentric Runic Rings
            ctx.strokeStyle = '#f97316';
            ctx.lineWidth = 2.2;
            ctx.shadowColor = '#f97316';
            ctx.shadowBlur = 10;
            ctx.beginPath();
            ctx.arc(0, 0, curR, 0, Math.PI * 2);
            ctx.stroke();

            ctx.strokeStyle = '#fef08a';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.arc(0, 0, curR * 0.85, 0, Math.PI * 2);
            ctx.stroke();

            // Circumference Runic Nodes & Ticks
            const spin = lc.timer * 0.08;
            for (let k = 0; k < 12; k++) {
                const a = (k * Math.PI * 2) / 12 + spin;
                const px1 = Math.cos(a) * (curR * 0.85);
                const py1 = Math.sin(a) * (curR * 0.85);
                const px2 = Math.cos(a) * curR;
                const py2 = Math.sin(a) * curR;

                ctx.strokeStyle = '#fef08a';
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.moveTo(px1, py1);
                ctx.lineTo(px2, py2);
                ctx.stroke();

                if (k % 3 === 0) {
                    ctx.fillStyle = '#fff1f2';
                    ctx.beginPath();
                    ctx.arc(px2, py2, 3, 0, Math.PI * 2);
                    ctx.fill();
                }
            }

            // Inscribed Dual Rotating Runic Stars
            ctx.save();
            ctx.rotate(spin);
            ctx.strokeStyle = '#f97316';
            ctx.lineWidth = 1.8;
            for (let k = 0; k < 2; k++) {
                const offset = k * (Math.PI / 3);
                ctx.beginPath();
                for (let i = 0; i <= 3; i++) {
                    const a = offset + (i * Math.PI * 2) / 3;
                    const px = Math.cos(a) * (curR * 0.85);
                    const py = Math.sin(a) * (curR * 0.85);
                    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
                }
                ctx.stroke();
            }
            ctx.restore();

            ctx.save();
            ctx.rotate(-spin * 1.4);
            ctx.strokeStyle = '#f43f5e';
            ctx.lineWidth = 1.4;
            for (let k = 0; k < 2; k++) {
                const offset = k * (Math.PI / 3) + Math.PI / 6;
                ctx.beginPath();
                for (let i = 0; i <= 3; i++) {
                    const a = offset + (i * Math.PI * 2) / 3;
                    const px = Math.cos(a) * (curR * 0.55);
                    const py = Math.sin(a) * (curR * 0.55);
                    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
                }
                ctx.stroke();
            }
            ctx.restore();

            // Molten Fracture Lines
            ctx.strokeStyle = '#fef08a';
            ctx.lineWidth = 2;
            for (let k = 0; k < 8; k++) {
                const a = (k * Math.PI * 2) / 8 + Math.sin(k + lc.timer) * 0.1;
                const rMid = curR * 0.45;
                const rEnd = curR * 0.85;
                const midX = Math.cos(a + 0.1) * rMid;
                const midY = Math.sin(a + 0.1) * rMid;
                const endX = Math.cos(a - 0.05) * rEnd;
                const endY = Math.sin(a - 0.05) * rEnd;

                ctx.beginPath();
                ctx.moveTo(0, 0);
                ctx.lineTo(midX, midY);
                ctx.lineTo(endX, endY);
                ctx.stroke();
            }

            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(0, 0, 5, 0, Math.PI * 2);
            ctx.fill();

        } else {
            // === ERUPTION / ACTIVE PHASE ===
            const activeTimer = lc.timer - lc.delay;
            const pulse = lc.radius + Math.sin(activeTimer * 0.25) * 6;

            // Volcanic Magma Lake Floor Fill
            const grad = ctx.createRadialGradient(0, 0, 8, 0, 0, pulse + 12);
            grad.addColorStop(0, '#ffffff');
            grad.addColorStop(0.18, '#fef08a');
            grad.addColorStop(0.42, '#f97316');
            grad.addColorStop(0.72, '#dc2626');
            grad.addColorStop(0.92, 'rgba(159, 18, 57, 0.45)');
            grad.addColorStop(1, 'rgba(120, 10, 30, 0)');

            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(0, 0, pulse + 12, 0, Math.PI * 2);
            ctx.fill();

            // Volcanic Magma Fracture Veins
            ctx.strokeStyle = '#fef08a';
            ctx.lineWidth = 2.5;
            ctx.shadowColor = '#f97316';
            ctx.shadowBlur = 12;
            for (let k = 0; k < 10; k++) {
                const a = (k * Math.PI * 2) / 10;
                const rMid = lc.radius * 0.5;
                const rEnd = lc.radius * 0.95;
                const midX = Math.cos(a + Math.sin(k * 3) * 0.2) * rMid;
                const midY = Math.sin(a + Math.sin(k * 3) * 0.2) * rMid;
                const endX = Math.cos(a - Math.cos(k * 2) * 0.15) * rEnd;
                const endY = Math.sin(a - Math.cos(k * 2) * 0.15) * rEnd;

                ctx.beginPath();
                ctx.moveTo(0, 0);
                ctx.lineTo(midX, midY);
                ctx.lineTo(endX, endY);
                ctx.stroke();
            }

            // Rotating Magma Runic Ring Array
            const runicSpin = activeTimer * 0.04;

            ctx.strokeStyle = '#fef08a';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(0, 0, lc.radius * 0.9, 0, Math.PI * 2);
            ctx.stroke();

            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.arc(0, 0, lc.radius * 0.55, 0, Math.PI * 2);
            ctx.stroke();

            // Rotating Double Hexagram in Golden Fire
            ctx.save();
            ctx.rotate(runicSpin);
            ctx.strokeStyle = '#fef08a';
            ctx.lineWidth = 2.2;
            for (let k = 0; k < 2; k++) {
                const offset = k * (Math.PI / 3);
                ctx.beginPath();
                for (let i = 0; i <= 3; i++) {
                    const a = offset + (i * Math.PI * 2) / 3;
                    const px = Math.cos(a) * (lc.radius * 0.9);
                    const py = Math.sin(a) * (lc.radius * 0.9);
                    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
                }
                ctx.stroke();
            }
            ctx.restore();

            for (let k = 0; k < 12; k++) {
                const a = (k * Math.PI * 2) / 12 + runicSpin;
                const px = Math.cos(a) * (lc.radius * 0.9);
                const py = Math.sin(a) * (lc.radius * 0.9);

                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.arc(px, py, 3.5, 0, Math.PI * 2);
                ctx.fill();
            }

            // Blinding Magma Central Orb
            ctx.fillStyle = '#ffffff';
            ctx.shadowColor = '#ffffff';
            ctx.shadowBlur = 20;
            ctx.beginPath();
            ctx.arc(0, 0, lc.radius * 0.22, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#fef08a';
            ctx.beginPath();
            ctx.arc(0, 0, lc.radius * 0.12, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.restore();
    });

    runeScythes.forEach(sc => {
        ctx.save();
        ctx.translate(sc.x, sc.y);
        ctx.rotate(sc.spinAngle);

        // 银灰金属主刀刃
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, sc.radius || 16, -Math.PI * 0.65, Math.PI * 0.65, false);
        ctx.stroke();

        // 锋利高光银白外刃
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, (sc.radius || 16) + 1.2, -Math.PI * 0.55, Math.PI * 0.55, false);
        ctx.stroke();

        // 内部深红符文精细光环
        ctx.strokeStyle = '#f43f5e';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, (sc.radius || 16) - 3.5, -Math.PI * 0.5, Math.PI * 0.5, false);
        ctx.stroke();

        // 暗铁枢纽中心与交叉十字锋刀
        ctx.fillStyle = '#334155';
        ctx.fillRect(-2, -8, 4, 16);
        ctx.fillRect(-8, -2, 16, 4);

        ctx.fillStyle = '#fff1f2';
        ctx.beginPath();
        ctx.arc(0, 0, 3, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    });
}

if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
        lastLoopTimestamp = typeof performance !== 'undefined' ? performance.now() : Date.now();
        if (typeof soundManager !== 'undefined') {
            soundManager.updateGameState(typeof isGameOver !== 'undefined' ? isGameOver : false, typeof isPaused !== 'undefined' ? isPaused : true);
        }
    });
}

// 挂载全局方法到 window
window.resetGame = resetGame;
// 2026-11-01 地狱隐藏关：暴露调试接口
window.__hellDebug = { showPreHellFallPopup, showHellChoicePopup, showHellCompletePopup, showHellDeathPopup, isInAltarArea, checkHellQuestComplete, returnFromHell, triggerHellAltarSeal };
window.initMapLayout = initMapLayout;
window.switchWeapon = switchWeapon;
window.togglePause = togglePause;
window.resizeCanvas = resizeCanvas;
window.WEAPONS = WEAPONS;
window.currentWeapon = currentWeapon;

// 初始化运行
ensureCanvas();
resizeCanvas();
// 2026-12-09：预加载 HUD 图片（武器照片 + 防毒面具图标）——它们都是很大的 base64 PNG，new Image() 解码是异步的；
// 之前是进关卡后 HUD 第一次画才懒加载，解码没完成时 drawImage 画不出东西，图标要过一会才出现。
// 这里在游戏启动时就触发解码，等玩家进关卡、HUD 第一次画时图片已就绪。解码在后台进行，不阻塞主循环。
(function preloadHudImages() {
    try {
        if (typeof WEAPON_PHOTO_L78 !== 'undefined') {
            Object.keys(WEAPON_PHOTO_L78).forEach(function(id) { getWeaponPhotoL78(id); });
        }
        if (typeof WEAPON_PHOTO_L16 !== 'undefined') {
            Object.keys(WEAPON_PHOTO_L16).forEach(function(id) { getWeaponPhotoL16(id); });
        }
        if (typeof getGasMaskIcon === 'function') getGasMaskIcon();
        if (typeof getGasMaskIconRed === 'function') getGasMaskIconRed();
    } catch (e) { /* 预加载失败不阻塞启动，HUD 仍会懒加载 */ }
})();
if (!window.__gameEngineSpawned) {
    window.__gameEngineSpawned = true;
    spawnWave();
}
gameLoop();
