// ============================================================================
// 《视界滞后》光照增强 mod —— 第一关（机场）
// 设计原则（2026-11-01 用户最新指示）：
//   - 不做全局压暗、不改变原有画面基调，只做加法点缀；
//   - 范围限定：摄像头 / 主角 / 敌人的视锥辉光增强（与原版同色）；
//   - 主角身上不加光斑；指示灯微光已删（效果不达标）。
// 由 engine.js 在世界绘制末尾调用 window.__drawLightingPass(ctx, {...})。
// 按 L 键开关。几何函数通过 window.__lightingGeom 暴露，便于单元测试。
// ============================================================================

// ---- 可见报错条（调试用：把 JS 报错直接显示在页面左下角） ----
(function () {
  if (window.__errCatcherOn) return;
  window.__errCatcherOn = true;
  var box = null;
  function show(msg) {
    try {
      if (!box) {
        box = document.createElement('div');
        box.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99999;max-width:62%;background:rgba(140,0,0,.93);color:#fff;font:12px/1.5 monospace;padding:8px 10px;border-radius:6px;white-space:pre-wrap;pointer-events:none;';
        document.body.appendChild(box);
      }
      box.textContent = (box.textContent + '\n' + msg).slice(-900);
    } catch (e) {}
  }
  window.addEventListener('error', function (e) { show('ERR: ' + (e.message || e.error)); });
  window.addEventListener('unhandledrejection', function (e) { show('REJ: ' + ((e.reason && e.reason.message) || e.reason)); });
  window.__showErr = show;
})();

(function () {
  'use strict';

  var enabled = true;
  var hintShown = false;

  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('keydown', function (e) {
      if (e.code === 'KeyL' && !e.repeat) {
        enabled = !enabled;
        if (typeof window.addLog === 'function') {
          try { window.addLog('光照增强 ' + (enabled ? '开' : '关') + '（L）'); } catch (err) {}
        }
      }
    });
  }

  // ---- 射线 (px,py)+t*(dx,dy) 与线段 (ax,ay)-(bx,by) 求交，返回 t 或 Infinity ----
  function raySegT(px, py, dx, dy, ax, ay, bx, by) {
    var ex = bx - ax, ey = by - ay;
    var den = dx * ey - dy * ex;
    if (Math.abs(den) < 1e-9) return Infinity;
    var qx = ax - px, qy = ay - py;
    var t = (qx * ey - qy * ex) / den;
    var u = (qx * dy - qy * dx) / den;
    if (t > 1e-4 && u >= 0 && u <= 1) return t;
    return Infinity;
  }

  // ---- 矩形障碍 -> 线段集（玻璃/矮墙不挡光） ----
  function buildSegments(obstacles, props) {
    var segs = [];
    function rect(x, y, w, h) {
      segs.push([x, y, x + w, y], [x + w, y, x + w, y + h],
                [x + w, y + h, x, y + h], [x, y + h, x, y]);
    }
    var i, o;
    for (i = 0; i < (obstacles || []).length; i++) {
      o = obstacles[i];
      if (!o || o.type === 'glass' || o.type === 'low_wall') continue;
      if (o.points && o.points.length >= 2) {
        // 多边形障碍（L0/L7/L8）：逐边转线段，首尾闭合
        for (var k = 0; k < o.points.length; k++) {
          var a = o.points[k], b = o.points[(k + 1) % o.points.length];
          segs.push([a.x, a.y, b.x, b.y]);
        }
      } else if (o.circle) {
        // 圆形障碍（L7/L8 中央会议桌）：按引擎惯例用 48 边形逼近
        var cc = o.circle, N = 48;
        for (var m = 0; m < N; m++) {
          var a1 = (m * Math.PI * 2) / N, a2 = ((m + 1) % N) * Math.PI * 2 / N;
          segs.push([cc.cx + Math.cos(a1) * cc.radius, cc.cy + Math.sin(a1) * cc.radius,
                     cc.cx + Math.cos(a2) * cc.radius, cc.cy + Math.sin(a2) * cc.radius]);
        }
      } else {
        rect(o.x, o.y, o.w, o.h);
      }
    }
    for (i = 0; i < (props || []).length; i++) {
      o = props[i];
      if (!o) continue;
      if (o.type === 'desk' || o.type === 'conveyor') rect(o.x, o.y, o.w, o.h);
      // 2026-11-09 重组 V4：闭合重型防爆门挡光（与引擎视线一致）；L7 家具挡光。
      // 之前只认 desk/conveyor，L7 的门和家具（圆形控制台/三联隔间/服务器/扇形台/讲台）都不挡光，
      // 摄像头辉光穿门穿家具、残留满射程，与引擎视锥（已挡）不一致。
      if (o.type === 'heavy_auto_door' || (o.label && (o.label.indexOf('HEAVY AUTO DOOR') >= 0 || o.label.indexOf('HEAVY DOOR') >= 0))) {
        if (o.openProgress === undefined || o.openProgress <= 0.4) {
          // 2026-11-10 重组 V6：门用真实多边形（斜的）而不用 w/h 矩形（正的），与引擎视线一致
          if (o.points && o.points.length >= 3) {
            for (var k = 0; k < o.points.length; k++) {
              var pa = o.points[k], pb = o.points[(k + 1) % o.points.length];
              segs.push([pa.x, pa.y, pb.x, pb.y]);
            }
          } else if (typeof o.x === 'number' && typeof o.w === 'number' && typeof o.h === 'number') {
            rect(o.x, o.y, o.w, o.h);
          }
        }
        continue;
      }
      if (o.noCollision) continue;
      if (o.type === 'circular_pod_workstation' || o.type === 'triple_cubicle_workstation' ||
          o.type === 'command_podium' || o.type === 'sector_workstation' || o.type === 'server_cluster') {
        // 2026-11-10 重组 V6：圆形控制台用 48 边形逼近（与引擎视线一致），不用 16 边形碰撞点
        if (o.type === 'circular_pod_workstation' && typeof o.cx === 'number' && typeof o.cy === 'number' && o.points && o.points.length >= 3) {
          if (!o._visionCircleCache) {
            var _pr = Math.hypot(o.points[0].x - o.cx, o.points[0].y - o.cy);
            var _pts48 = [];
            for (var _m = 0; _m < 48; _m++) {
              var _a = (_m * Math.PI * 2) / 48;
              _pts48.push({ x: o.cx + Math.cos(_a) * _pr, y: o.cy + Math.sin(_a) * _pr });
            }
            o._visionCircleCache = _pts48;
          }
          var _cpts = o._visionCircleCache;
          for (var k = 0; k < _cpts.length; k++) {
            var pa = _cpts[k], pb = _cpts[(k + 1) % _cpts.length];
            segs.push([pa.x, pa.y, pb.x, pb.y]);
          }
        } else if (o.points && o.points.length >= 2) {
          for (var k = 0; k < o.points.length; k++) {
            var pa = o.points[k], pb = o.points[(k + 1) % o.points.length];
            segs.push([pa.x, pa.y, pb.x, pb.y]);
          }
        } else if (typeof o.x === 'number' && typeof o.w === 'number' && typeof o.h === 'number') {
          rect(o.x, o.y, o.w, o.h);
        }
      }
    }
    return segs;
  }

  // ---- visibilityPolygon 复用 scratch（第三轮优化 2）：原来每视锥新建 angs/pts/out 数组、
  // 每线段端点新建数组，改成模块级复用，只在返回的多边形需跨调用保留时由调用方复制
  // （玩家视锥缓存里已快照）。注意：返回的 out 是复用缓冲，下一次 visibilityPolygon 调用
  // 会覆盖其内容；游戏内唯一消费点 coneGlow→fillPoly 是立即消费，不保留；
  // 单元测试如需跨调用保留结果，请先复制。
  var _vpAngs = [], _vpPts = [], _vpOut = [], _vpFiltered = [], _vpSeen = {}, _vpSeenGen = 0;

  // ---- 可见多边形（带阴影的光照范围）；aMin/aMax 缺省 = 360° ----
  function visibilityPolygon(lx, ly, segs, maxR, aMin, aMax) {
    var angs = _vpAngs; angs.length = 0;
    var seen = _vpSeen, i, s, key, a, k;
    var gen = ++_vpSeenGen;
    var hasCone = (typeof aMin === 'number' && typeof aMax === 'number');
    // 视锥包围盒预过滤（优化）：只保留与视锥扇区包围盒相交的线段参与求交。
    // 扇区外的线段不可能被任何一条视锥射线击中，过滤后结果与不过滤完全一致；
    // 玩家视锥约 300–600 条射线 × 约 400 条线段，过滤后线段只剩附近约 1/4，内层求交少约 3/4。
    var _segList = segs;
    if (hasCone && segs.length > 0) {
      var _minX = lx, _maxX = lx, _minY = ly, _maxY = ly;
      var _e1x = lx + Math.cos(aMin) * maxR, _e1y = ly + Math.sin(aMin) * maxR;
      var _e2x = lx + Math.cos(aMax) * maxR, _e2y = ly + Math.sin(aMax) * maxR;
      if (_e1x < _minX) _minX = _e1x; if (_e1x > _maxX) _maxX = _e1x;
      if (_e1y < _minY) _minY = _e1y; if (_e1y > _maxY) _maxY = _e1y;
      if (_e2x < _minX) _minX = _e2x; if (_e2x > _maxX) _maxX = _e2x;
      if (_e2y < _minY) _minY = _e2y; if (_e2y > _maxY) _maxY = _e2y;
      // 弧线跨过坐标轴时包围盒要扩展到弧顶（否则包围盒偏小、会错滤弧顶附近的线段）
      var _span = aMax - aMin;
      if (_span >= Math.PI * 2) {
        _minX = lx - maxR; _maxX = lx + maxR; _minY = ly - maxR; _maxY = ly + maxR;
      } else {
        var _a0n = aMin % (Math.PI * 2); if (_a0n < 0) _a0n += Math.PI * 2;
        var _axes = [0, Math.PI / 2, Math.PI, Math.PI * 3 / 2];
        for (var _ai = 0; _ai < 4; _ai++) {
          var _d = _axes[_ai] - _a0n; if (_d < 0) _d += Math.PI * 2;
          if (_d <= _span) {
            var _px = lx + Math.cos(_axes[_ai]) * maxR, _py = ly + Math.sin(_axes[_ai]) * maxR;
            if (_px < _minX) _minX = _px; if (_px > _maxX) _maxX = _px;
            if (_py < _minY) _minY = _py; if (_py > _maxY) _maxY = _py;
          }
        }
      }
      var _filtered = _vpFiltered; _filtered.length = 0;
      for (var _fi = 0; _fi < segs.length; _fi++) {
        var _sg = segs[_fi];
        var _sx0 = _sg[0] < _sg[2] ? _sg[0] : _sg[2], _sx1 = _sg[0] > _sg[2] ? _sg[0] : _sg[2];
        var _sy0 = _sg[1] < _sg[3] ? _sg[1] : _sg[3], _sy1 = _sg[1] > _sg[3] ? _sg[1] : _sg[3];
        if (_sx1 >= _minX && _sx0 <= _maxX && _sy1 >= _minY && _sy0 <= _maxY) _filtered.push(_sg);
      }
      _segList = _filtered;
    }
    for (i = 0; i < _segList.length; i++) {
      s = _segList[i];
      for (k = 0; k < 2; k++) {
        var px = k ? s[2] : s[0], py = k ? s[3] : s[1];
        key = px.toFixed(1) + ',' + py.toFixed(1);
        if (seen[key] === gen) continue;
        seen[key] = gen;
        a = Math.atan2(py - ly, px - lx);
        if (hasCone) {
          while (a < aMin) a += Math.PI * 2;
          while (a >= aMin + Math.PI * 2) a -= Math.PI * 2;
          if (a < aMin - 1e-3 || a > aMax + 1e-3) continue;
        }
        angs.push(a - 0.0006, a, a + 0.0006);
      }
    }
    if (hasCone) {
      angs.push(aMin, aMax);
      // 视锥内无障碍物顶点时只有两条射线，多边形退化成线、画不出辉光；
      // 补 7 个中间采样角，保证扇形始终有面积（射线仍会被障碍物截断，遮挡不变）
      var span = aMax - aMin;
      for (k = 1; k < 8; k++) angs.push(aMin + span * k / 8);
    } else {
      for (k = 0; k < 24; k++) angs.push(k * Math.PI * 2 / 24);
    }
    var pts = _vpPts;
    for (i = 0; i < angs.length; i++) {
      a = angs[i];
      var dx = Math.cos(a), dy = Math.sin(a), best = maxR, j, t;
      for (j = 0; j < _segList.length; j++) {
        s = _segList[j];
        t = raySegT(lx, ly, dx, dy, s[0], s[1], s[2], s[3]);
        if (t < best) best = t;
      }
      var pt = pts[i];
      if (!pt) { pt = [0, 0, 0]; pts[i] = pt; }
      pt[0] = a; pt[1] = lx + dx * best; pt[2] = ly + dy * best;
    }
    pts.length = angs.length;
    pts.sort(function (p1, p2) { return p1[0] - p2[0]; });
    var out = _vpOut;
    var op = out[0];
    if (!op) { op = [0, 0]; out[0] = op; }
    op[0] = lx; op[1] = ly;
    for (i = 0; i < pts.length; i++) {
      var oq = out[i + 1];
      if (!oq) { oq = [0, 0]; out[i + 1] = oq; }
      oq[0] = pts[i][1]; oq[1] = pts[i][2];
    }
    out.length = pts.length + 1;
    return out;
  }

  function fillPoly(ctx, poly) {
    if (!poly.length) return;
    ctx.beginPath();
    ctx.moveTo(poly[0][0], poly[0][1]);
    for (var i = 1; i < poly.length; i++) ctx.lineTo(poly[i][0], poly[i][1]);
    ctx.closePath();
    ctx.fill();
  }

  var lastT = 0;

  // ---- 游艇水下灯发射点（与引擎手画光束同源） ----
  // [bx, by, angleDeg, length] —— 与引擎 drawLightBeam 调用一致
  var YACHT_BEAMS = [
    [50,50,-135,340],[50,670,135,340],
    [44,180,175,320],[44,300,180,360],[44,420,180,360],[44,540,185,320],
    [160,44,-105,300],[280,44,-95,300],[160,676,105,300],[280,676,95,300],
    [1800,60,-115,300],[1950,140,-95,320],[2100,220,-75,340],[2250,300,-55,360],
    [1800,660,115,300],[1950,580,95,320],[2100,500,75,340],[2250,420,55,360],
    [2350,352,-15,380],[2350,360,0,440],[2350,368,15,380]
  ];
  var pulses = [];

  // ---- 游艇水下灯增强：灯源呼吸 + 海洋雪 + 折射光带 ----
  function drawYachtLights(ctx, G, now, dt) {
    var cx0 = G.cameraX || 0, cy0 = G.cameraY || 0;
    var W = G.width, H = G.height;
    ctx.globalCompositeOperation = 'lighter';
    var i, bx, by, g;

    // 1) 灯源呼吸辉光（只画视野内的）
    // 2026-11-01：用户反馈太亮，整体调暗约40%
    for (i = 0; i < YACHT_BEAMS.length; i++) {
      bx = YACHT_BEAMS[i][0]; by = YACHT_BEAMS[i][1];
      if (bx < cx0 - 150 || bx > cx0 + W + 150 || by < cy0 - 150 || by > cy0 + H + 150) continue;
      var br = 0.55 + 0.38 * Math.sin(now / 900 + i * 1.7);
      g = ctx.createRadialGradient(bx, by, 4, bx, by, 95);
      g.addColorStop(0, 'rgba(190,255,250,' + (0.47 * br).toFixed(3) + ')');
      g.addColorStop(0.4, 'rgba(60,220,230,' + (0.25 * br).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(20,150,170,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(bx, by, 95, 0, Math.PI * 2); ctx.fill();
    }

    // 2) 光脉冲：亮点沿光束从灯头向外涌动
    if (Math.random() < 0.10 && pulses.length < 24) {
      pulses.push({ b: (Math.random() * YACHT_BEAMS.length) | 0, t: 0, sp: 0.45 + Math.random() * 0.4 });
    }
    for (i = pulses.length - 1; i >= 0; i--) {
      var pu = pulses[i];
      pu.t += pu.sp * dt;
      if (pu.t >= 1) { pulses.splice(i, 1); continue; }
      var B = YACHT_BEAMS[pu.b];
      var rad = B[2] * Math.PI / 180;
      var px2 = B[0] + Math.cos(rad) * B[3] * pu.t;
      var py2 = B[1] + Math.sin(rad) * B[3] * pu.t;
      if (px2 < cx0 - 60 || px2 > cx0 + W + 60 || py2 < cy0 - 60 || py2 > cy0 + H + 60) continue;
      var pa = (1 - pu.t) * 0.36;
      var pg = ctx.createRadialGradient(px2, py2, 2, px2, py2, 48);
      pg.addColorStop(0, 'rgba(225,255,255,' + pa.toFixed(3) + ')');
      pg.addColorStop(0.5, 'rgba(90,230,240,' + (pa * 0.5).toFixed(3) + ')');
      pg.addColorStop(1, 'rgba(60,200,220,0)');
      ctx.fillStyle = pg;
      ctx.beginPath(); ctx.arc(px2, py2, 48, 0, Math.PI * 2); ctx.fill();
    }

    // 3) 折射光带：缓慢漂移的波光
    for (i = 0; i < 3; i++) {
      var yy = cy0 + H * (0.25 + 0.25 * i) + Math.sin(now / 1600 + i * 2.1) * 30;
      ctx.save();
      ctx.translate(cx0 + W / 2, yy);
      ctx.rotate(-0.08);
      var gg = ctx.createLinearGradient(0, -60, 0, 60);
      var ca = 0.08 + 0.035 * Math.sin(now / 1200 + i);
      gg.addColorStop(0, 'rgba(40,200,220,0)');
      gg.addColorStop(0.5, 'rgba(40,200,220,' + ca.toFixed(3) + ')');
      gg.addColorStop(1, 'rgba(40,200,220,0)');
      ctx.fillStyle = gg;
      ctx.fillRect(-W / 2 - 40, -50, W + 80, 100);
      ctx.restore();
    }
  }

  // ---- 视锥辉光增强（与原版同色，加法叠加提鲜艳度） ----
  // 原版已用 drawTacticalFOV 画出带阴影遮挡的视锥，这里只在上面加一层同色辉光。
  // ---- 玩家视锥缓存（第三轮优化 1）：玩家静止/瞄准时视锥多边形不变，复用上一帧结果。
  // 只缓存玩家自己的视锥（摄像头/敌人的视锥每帧都在动，命中率低，不缓存）。
  // 键 = 锥顶位置/角度量化（2px / 0.02 rad）+ 视锥半角/射程 + 线段校验和（门开关变化即失效）。
  // 命中时返回缓存的多边形快照（逐点复制，不会被后来的 visibilityPolygon 调用覆盖）；
  // 键完全相同时结果与重算逐字节一致；量化带来的偏差 ≤2px/0.02rad，肉眼不可见。
  var _pConeKey = null, _pConePoly = null;
  function _playerConePolygon(x, y, segs, R, aMin, aMax, segsKey) {
    var qx = Math.round(x / 2), qy = Math.round(y / 2);
    var qa = Math.round(((aMin + aMax) / 2) / 0.02);
    var key = qx + ',' + qy + ',' + qa + ',' + R + ',' + (aMax - aMin) + '|' + segsKey;
    if (key === _pConeKey && _pConePoly) return _pConePoly;
    var poly = visibilityPolygon(x, y, segs, R, aMin, aMax);
    var snap = new Array(poly.length);
    for (var i = 0; i < poly.length; i++) snap[i] = [poly[i][0], poly[i][1]];
    _pConeKey = key; _pConePoly = snap;
    return snap;
  }

  function coneGlow(ctx, x, y, angle, halfAngle, R, segs, rgb, peakA, cacheKey) {
    var poly = cacheKey ? _playerConePolygon(x, y, segs, R, angle - halfAngle, angle + halfAngle, cacheKey)
                        : visibilityPolygon(x, y, segs, R, angle - halfAngle, angle + halfAngle);
    var g = ctx.createRadialGradient(x, y, 8, x, y, R);
    g.addColorStop(0, 'rgba(' + rgb + ',' + peakA.toFixed(2) + ')');
    g.addColorStop(0.7, 'rgba(' + rgb + ',' + (peakA * 0.38).toFixed(2) + ')');
    g.addColorStop(1, 'rgba(' + rgb + ',0)');
    ctx.fillStyle = g;
    fillPoly(ctx, poly);
  }

  // 敌人视锥颜色（与原版 drawTacticalFOV 配色一致）
  function enemyConeColor(e) {
    if (e.alert) return e.isDemon ? '255,34,0' : '255,51,51';
    if (e.isDemon) return '249,115,22';
    if (e.isJammer) return '168,85,247';
    if (e.isObserver) return '0,204,255';
    return '255,185,0';
  }

  // ---- Level 0：岩浆高温 / 冰湖寒气 ----
  function pointInPoly(x, y, pts) {
    var inside = false, i, j;
    for (i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      var xi = pts[i].x, yi = pts[i].y, xj = pts[j].x, yj = pts[j].y;
      if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) inside = !inside;
    }
    return inside;
  }

  function drawLevel0Thermo(ctx, G, now) {
    var obss = G.obstacles || [];
    var t = now / 1000;
    var parts = (typeof window !== 'undefined' && window.particles) ? window.particles : null;
    ctx.globalCompositeOperation = 'lighter';
    var i, k, o, pt;
    for (i = 0; i < obss.length; i++) {
      o = obss[i];
      if (!o || !o.points || !o.points.length) continue;
      var isLava = o.type === 'lava';
      var isIce = o.type === 'ice_lake' || o.type === 'ice';
      if (!isLava && !isIce) continue;
      // 包围盒
      var minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
      for (k = 0; k < o.points.length; k++) {
        pt = o.points[k];
        if (pt.x < minX) minX = pt.x; if (pt.x > maxX) maxX = pt.x;
        if (pt.y < minY) minY = pt.y; if (pt.y > maxY) maxY = pt.y;
      }
      // 辉光：沿多边形呼吸填充
      ctx.beginPath();
      ctx.moveTo(o.points[0].x, o.points[0].y);
      for (k = 1; k < o.points.length; k++) ctx.lineTo(o.points[k].x, o.points[k].y);
      ctx.closePath();
      if (isLava) {
        var pulse = 0.5 + 0.5 * Math.sin(t * 2.4 + minX * 0.013);
        ctx.fillStyle = 'rgba(255,' + Math.floor(70 + 50 * pulse) + ',0,' + (0.10 + 0.09 * pulse).toFixed(3) + ')';
      } else {
        var chill = 0.5 + 0.5 * Math.sin(t * 0.9 + minY * 0.01);
        ctx.fillStyle = 'rgba(140,190,255,' + (0.07 + 0.05 * chill).toFixed(3) + ')';
      }
      ctx.fill();
      // 粒子：火星/蒸汽上升，寒气贴地漂移
      if (parts && parts.length < 420) {
        var px = minX + Math.random() * (maxX - minX);
        var py = minY + Math.random() * (maxY - minY);
        if (!pointInPoly(px, py, o.points)) continue;
        if (isLava) {
          if (Math.random() < 0.55) {
            parts.push({ x: px, y: py, vx: (Math.random() - 0.5) * 0.7, vy: -0.9 - Math.random() * 1.1,
              life: 45, maxLife: 45, size: 1.2 + Math.random() * 1.8,
              color: ['#ffd23f', '#ff9f1c', '#ff5500'][Math.floor(Math.random() * 3)] });
          } else if (Math.random() < 0.5) {
            parts.push({ x: px, y: py, vx: (Math.random() - 0.5) * 0.5, vy: -0.5 - Math.random() * 0.6,
              life: 80, maxLife: 80, size: 3 + Math.random() * 4, color: 'rgba(210,210,215,0.35)' });
          }
        } else if (Math.random() < 0.4) {
          parts.push({ x: px, y: py, vx: (Math.random() - 0.5) * 0.8, vy: -0.15 - Math.random() * 0.25,
            life: 110, maxLife: 110, size: 2.5 + Math.random() * 3.5, color: 'rgba(170,210,255,0.30)' });
        }
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  var frameCount = 0, accMs = 0;

  // ---- 线段缓存（优化）：障碍物/道具是静态的，每帧从约 60 个障碍物 + 约 50 个道具重建约 400 条线段纯属浪费；
  // 只在输入变化时重建。校验和覆盖 buildSegments 读取的全部输入（位置尺寸、类型、标签、门的开关进度），任意一项变化即失效。
  var _segsCacheKey = null, _segsCache = null;
  function _segsChecksum(obstacles, props) {
    var sum = 0, i, o, k;
    for (i = 0; i < (obstacles || []).length; i++) {
      o = obstacles[i]; if (!o) continue;
      if (o.points) { for (k = 0; k < o.points.length; k++) sum += o.points[k].x * 1.31 + o.points[k].y * 1.17 + k * 0.13; }
      else if (o.circle) sum += o.circle.cx * 1.31 + o.circle.cy * 1.17 + o.circle.radius * 1.07;
      else sum += (o.x || 0) * 1.31 + (o.y || 0) * 1.17 + (o.w || 0) * 1.07 + (o.h || 0) * 1.03 + (o.type === 'glass' ? 7 : o.type === 'low_wall' ? 11 : 0);
      if (typeof o.cx === 'number') sum += o.cx * 1.31 + o.cy * 1.17;
    }
    for (i = 0; i < (props || []).length; i++) {
      o = props[i]; if (!o) continue;
      if (o.points) { for (k = 0; k < o.points.length; k++) sum += o.points[k].x * 1.31 + o.points[k].y * 1.17 + k * 0.13; }
      else sum += (o.x || 0) * 1.31 + (o.y || 0) * 1.17 + (o.w || 0) * 1.07 + (o.h || 0) * 1.03;
      if (typeof o.cx === 'number') sum += o.cx * 1.31 + o.cy * 1.17;
      if (typeof o.openProgress === 'number') sum += o.openProgress * 3.7;
      sum += (o.type || '').length * 0.31 + (o.label || '').length * 0.53 + (o.noCollision ? 13 : 0);
    }
    return sum;
  }

  function drawLightingPass(ctx, G) {
    if (!enabled) return;
    if (!ctx || !G) return;
    var lid = G.levelId;
    // 2026-11-01：通用视锥辉光适用于所有关卡；游艇光束与 L0 冰火为关卡专属
    if (!lid) return;
    if (!hintShown) {
      hintShown = true;
      if (typeof window.addLog === 'function') {
        try { window.addLog('光照增强已开启（按 L 开关）'); } catch (err) {}
      }
    }
    var t0 = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    var now = t0;
    var dt = lastT ? Math.min(0.05, (now - lastT) / 1000) : 0.016;
    lastT = now;

    ctx.save();
    try {
      // 关卡专属：游艇光束 / L0 冰火（与其他效果叠加）
      if (lid === 'level4_yacht') {
        drawYachtLights(ctx, G, now, dt);
      } else if (lid === 'level0_test') {
        drawLevel0Thermo(ctx, G, now);
      }
      // 通用：所有关卡的视锥辉光增强（不压暗，只做加法点缀）
      // 线段缓存（优化）：静态障碍物/道具的线段集只在输入变化时重建，平时复用上一帧的
      var _sk = lid + '|' + _segsChecksum(G.obstacles, G.props);
      var segs;
      if (_sk === _segsCacheKey && _segsCache) {
        segs = _segsCache;
      } else {
        segs = buildSegments(G.obstacles, G.props);
        _segsCacheKey = _sk; _segsCache = segs;
      }
      ctx.globalCompositeOperation = 'lighter';
      var i, cam, a;

      // 1) 监控锥形光辉光增强（与原版 #00FF66 / #FF3333 同色）
      var cams = G.cameras || [];
      for (i = 0; i < cams.length; i++) {
        cam = cams[i];
        if (!cam) continue;
        // 2026-11-02：盲区内无光影——摄像头在盲区内不画辉光
        if (cam.__inBlindZone) continue;
        a = cam.currentAngle || 0;
        // 2026-11-07：L0 三种地狱装置之前被 type 过滤整批跳过、辉光全无；按各自原色给辉光，顶点移到眼睛处
        if (cam.type === 'soul_lantern' || cam.type === 'gargoyle_sentinel' || cam.type === 'infernal_eye') {
          var wHalf = (typeof cam.fovAngle === 'number' && cam.fovAngle > 0) ? cam.fovAngle / 2 : 0.42;
          var wRange = (typeof cam.fovRange === 'number' && cam.fovRange > 0) ? cam.fovRange : 450;
          var wOff = cam.type === 'soul_lantern' ? 18 : cam.type === 'gargoyle_sentinel' ? 7 : 3.5;
          var wRgb = cam.type === 'soul_lantern'
              ? (cam.detecting ? '168,85,247' : '56,189,248')
              : cam.type === 'gargoyle_sentinel'
              ? (cam.detecting ? '239,68,68' : '249,115,22')
              : (cam.detecting ? '255,17,34' : '239,68,68');
          // Level 0 地狱装置视野不受岩石障碍物遮挡，光影辉光传空线段集 []，不被岩石截断
          coneGlow(ctx, cam.x + Math.cos(a) * wOff, cam.y + Math.sin(a) * wOff, a, wHalf, wRange, [], wRgb, 0.42);
        } else if (!cam.type || cam.type === 'default') {
          // 2026-11-07：辉光顶点跟视锥走，移到镜头处（前方 16.5px）
          // 2026-11-09 重组 V4：辉光射程跟摄像头 fovRange 走（之前写死 330，与引擎视锥 360/320 不一致）；
          // L7 摄像头（theme 'l7'）辉光改翡翠色（之前亮绿，与引擎翡翠视锥不一致）；顶点按 scale 缩。
          // 2026-11-21：摄像头视野不再受墙/障碍物遮挡——辉光传空线段集 []，与引擎视锥（已不裁剪）同步；玩家与敌人的辉光仍用 segs。
          var _camR = (typeof cam.fovRange === 'number' && cam.fovRange > 0) ? cam.fovRange : 330;
          var _camOff = 16.5 * ((typeof cam.scale === 'number' && cam.scale > 0) ? cam.scale : 1);
          var _camRgb = cam.detecting ? '255,51,51' : (cam.theme === 'l7' ? '16,185,129' : (cam.theme === 'l8white' ? '255,185,0' : '0,255,102'));
          var _camPeakA = (!cam.detecting && cam.theme === 'l8white') ? 0.08 : 0.42;
          coneGlow(ctx, cam.x + Math.cos(a) * _camOff, cam.y + Math.sin(a) * _camOff, a, 0.45, _camR, [], _camRgb, _camPeakA);
        }
      }

      // 2) 主角视锥辉光增强（原版已画带阴影视锥，这里加同色辉光；主角身上不再加光斑）
      var pl = G.player;
      // 2026-11-02：盲区内无光影——玩家在盲区内不画辉光
      if (pl && typeof pl.x === 'number' && pl.hp > 0 && !pl.__inBlindZone) {
        // V8：玩家在敌方盲区（干扰者/特种兵）内时视野缩小，辉光跟有效视野一起缩（之前用 pl.fov/pl.viewDistance 全尺寸，与缩小的战术视锥割裂；所有含 jammer 的关卡都受影响）
        var eff = (G.playerEffFov && typeof G.playerEffFov.fov === 'number' && typeof G.playerEffFov.viewDistance === 'number') ? G.playerEffFov : null;
        var pfov = eff ? eff.fov : ((typeof pl.fov === 'number' && pl.fov > 0) ? pl.fov : Math.PI / 2.2);
        var pdist = eff ? eff.viewDistance : ((typeof pl.viewDistance === 'number' && pl.viewDistance > 0) ? pl.viewDistance : 500);
        var pa = pl.angle || 0;
        // 2026-11-07：L0（及 L8 地狱形态）玩家视锥是红的，辉光改红跟锥走（避免叠绿发黄）；其他关保持绿
        // 2026-11-07：辉光顶点跟视锥走，移到眼睛处（前方 10px）
        var pRgb = (lid === 'level0_test' || (lid === 'level7_test' && window.__l8HellFormVisualEnabled)) ? '255,51,68' : '0,255,102';
        coneGlow(ctx, pl.x + Math.cos(pa) * 10, pl.y + Math.sin(pa) * 10, pa, pfov / 2, pdist, segs, pRgb, 0.25, _sk);
      }

      // 3) 敌人视锥辉光增强（与原版各状态配色一致）
      var ens = G.enemies || [];
      var cx0 = G.cameraX || 0, cy0 = G.cameraY || 0, W = G.width || 1280, H = G.height || 800;
      for (i = 0; i < ens.length; i++) {
        var e = ens[i];
        if (!e || typeof e.x !== 'number' || typeof e.y !== 'number') continue;
        if (typeof e.hp === 'number' && e.hp <= 0) continue;
        // 玩家视线没扫到敌人时，不画它的视锥辉光（避免割裂感）
        if (e.__visibleToPlayer === false) continue;
        // 2026-11-02：盲区内敌人不画视锥辉光（视野大幅缩小，再画光影显得乱）
        if (e.__inBlindZone) continue;
        // 视口外裁剪
        if (e.x < cx0 - 400 || e.x > cx0 + W + 400 || e.y < cy0 - 400 || e.y > cy0 + H + 400) continue;
        // 2026-11-07：辉光顶点跟视锥走，移到眼睛处（恶魔 4px，其余 10px）；锥角/锥距跟实际视锥走（之前写死 60°/260，三头犬只盖一半）
        var ea = e.angle || 0;
        var eOff = e.isDemon ? 4 : 10;
        var eHalf = (typeof e.__fovAngle === 'number' && e.__fovAngle > 0) ? e.__fovAngle / 2 : (Math.PI / 3) / 2;
        var eRange = (typeof e.__fovRange === 'number' && e.__fovRange > 0) ? e.__fovRange : 260;
        coneGlow(ctx, e.x + Math.cos(ea) * eOff, e.y + Math.sin(ea) * eOff, ea, eHalf, eRange, segs, enemyConeColor(e), 0.25);
      }
    } finally {
      ctx.globalCompositeOperation = 'source-over';
      ctx.restore();
    }

    // 性能采样（每 120 帧控制台输出一次）
    var dt = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;
    accMs += dt; frameCount++;
    if (frameCount >= 120) {
      if (typeof console !== 'undefined' && console.log) {
        console.log('[lighting] avg ' + (accMs / frameCount).toFixed(2) + 'ms/frame');
      }
      frameCount = 0; accMs = 0;
    }
  }

  if (typeof window !== 'undefined') {
    window.__drawLightingPass = drawLightingPass;
    window.__lightingGeom = {
      raySegT: raySegT,
      visibilityPolygon: visibilityPolygon,
      buildSegments: buildSegments
    };
  }
})();
