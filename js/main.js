// ===== OUR LITTLE HOME ONLINE · 메인 멀티플레이 월드 =====
(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const cv = $('game');
  const ctx = cv.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const overlay = $('overlay');
  const hoverTip = $('hoverTip');

  const T = GAME.TILE;
  const MW = 48;
  const MH = 28;

  // ---- 지도 생성 (0 잔디, 1 길, 2 벽, 3 바닥) — 기존 맵 구조 100% 보존 ----
  const map = Array.from({ length: MH }, () => Array(MW).fill(0));
  const fill = (x, y, w, h, v) => {
    for (let j = y; j < y + h; j++) {
      for (let i = x; i < x + w; i++) map[j][i] = v;
    }
  };
  fill(0, 13, MW, 3, 1);       // 가로 큰 길
  fill(22, 0, 4, MH, 1);       // 세로 큰 길
  fill(18, 10, 12, 8, 1);      // 중앙 광장

  BUILDINGS.forEach(b => {
    fill(b.x, b.y, b.w, b.h, 2);
    fill(b.x + 1, b.y + 1, b.w - 2, b.h - 2, 3);
    map[b.y + b.h - 1][b.doorX] = 3;
    map[b.y + b.h - 1][b.doorX + 1] = 3;
  });

  // 중앙 광장 가로등 좌표 (밤에 은은하게 빛남)
  const LAMPS = [
    { tx: 18, ty: 10 }, { tx: 29, ty: 10 },
    { tx: 18, ty: 17 }, { tx: 29, ty: 17 },
  ];

  const solid = (tx, ty) => tx < 0 || ty < 0 || tx >= MW || ty >= MH || map[ty][tx] === 2;
  const COL = ['#8fc874', '#ecd9b0', '#8a6a4f', '#d9a86c'];

  // ---- 런타임 상태 ----
  let me = null;
  let isAdmin = false;
  let isConnected = false;
  let presenceMap = {};
  let remotePlayers = {};       // residentId -> { spec, x, y, tx, ty, dir, moving, season, say, sayAt, nameEl, sayEl }
  let offlineNpcs = {};         // 선택적 오프라인 미리보기 NPC
  let showOfflineNpc = false;
  let roomsMap = {};            // residentId -> { lightOn, wall, floor, items }
  let worldState = {};          // { notice, timeConfig }
  let globalMessages = [];
  let dmInbox = {};
  let activeDmPeerId = '';
  let unsubDmMessages = null;
  let incomingVisits = [];      // 나에게 온 방문 요청 목록
  let outgoingVisits = {};      // hostId -> { status, ... }
  let activeProfileId = null;
  let hoveredWindow = null;
  let camX = 0, camY = 0;
  let S = 3;
  const unsubscribers = [];

  // ---- 공통 낮/밤 시간 계산 (서버 시간 기준 전체 동기화) ----
  function getWorldTimeInfo() {
    const mode = (worldState.timeConfig && worldState.timeConfig.mode) || 'realtime';
    let hour = 12;
    if (mode === 'day') {
      hour = 13;
    } else if (mode === 'sunset') {
      hour = 18.2;
    } else if (mode === 'night') {
      hour = 22.5;
    } else if (mode === 'cycle') {
      // 24분 = 1일 (모든 접속자 동일)
      const msInDay = 24 * 60 * 1000;
      hour = ((OLHFirebase.serverNow() % msInDay) / msInDay) * 24;
    } else {
      // 실시간 한국 표준시 (UTC+9)
      const kstMs = OLHFirebase.serverNow() + 9 * 3600 * 1000;
      const d = new Date(kstMs);
      hour = d.getUTCHours() + d.getUTCMinutes() / 60;
    }

    if (hour >= 6 && hour < 17) {
      return { phase: 'day', label: '☀️ 낮', tint: null, darkness: 0, hour };
    }
    if ((hour >= 17 && hour < 19.5) || (hour >= 5 && hour < 6)) {
      return { phase: 'sunset', label: '🌅 노을', tint: 'rgba(210, 108, 52, 0.22)', darkness: 0.35, hour };
    }
    return { phase: 'night', label: '🌙 밤', tint: 'rgba(18, 28, 62, 0.46)', darkness: 1, hour };
  }

  function isResidentOnline(id) {
    return !!(presenceMap[id] && presenceMap[id].online === true);
  }

  function isRoomLightOn(id) {
    return !!(roomsMap[id] && roomsMap[id].lightOn === true);
  }

  // ---- 맵 · 건물 · 23개 창문 · 낮/밤 조명 렌더링 ----
  function drawMap(cx, cy, timeInfo) {
    for (let j = 0; j < MH; j++) {
      for (let i = 0; i < MW; i++) {
        const v = map[j][i];
        const x = Math.round(i * T - cx);
        const y = Math.round(j * T - cy);
        if (x < -T || y < -T || x > GAME.W || y > GAME.H) continue;

        ctx.fillStyle = COL[v];
        ctx.fillRect(x, y, T, T);

        if (v === 0 && (i * 7 + j * 3) % 5 === 0) {
          ctx.fillStyle = '#7bb862';
          ctx.fillRect(x + 4, y + 6, 1, 2);
          ctx.fillRect(x + 5, y + 7, 2, 1);
        }
        if (v === 0 && (i * 5 + j * 11) % 17 === 0) {
          ctx.fillStyle = '#fff';
          ctx.fillRect(x + 8, y + 5, 2, 2);
          ctx.fillStyle = '#f2c230';
          ctx.fillRect(x + 8, y + 5, 1, 1);
        }
        if (v === 1 && (i * 3 + j * 5) % 7 === 0) {
          ctx.fillStyle = '#dcc592';
          ctx.fillRect(x + 5, y + 8, 2, 1);
        }
        if (v === 3) {
          ctx.fillStyle = '#c4915a';
          ctx.fillRect(x, y + 7, T, 1);
          if ((i + (j >> 1)) % 2) ctx.fillRect(x + 8, y, 1, 7);
        }
        if (v === 2) {
          ctx.fillStyle = '#a07a58';
          ctx.fillRect(x, y, T, 2);
          ctx.fillStyle = '#6e5039';
          ctx.fillRect(x, y + T - 3, T, 3);
        }
      }
    }

    // 건물 간판 (A동, B동, C동, 라운지)
    ctx.save();
    ctx.font = 'bold 7px "Galmuri11", "Galmuri9", "Malgun Gothic", sans-serif';
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'center';
    BUILDINGS.forEach(b => {
      const signX = Math.round((b.doorX + 1) * T - cx);
      const signY = Math.round((b.y + b.h - 1) * T - cy - 1);
      if (signX < -30 || signX > GAME.W + 30 || signY < -20 || signY > GAME.H + 20) return;
      const bw = b.isLounge ? 28 : 18;
      ctx.fillStyle = '#3b2a20';
      ctx.fillRect(signX - bw / 2 - 1, signY - 8, bw + 2, 9);
      ctx.fillStyle = b.isLounge ? '#d8e7c5' : '#fff3cf';
      ctx.fillRect(signX - bw / 2, signY - 7, bw, 7);
      ctx.fillStyle = '#3b2a20';
      ctx.fillText(b.name, signX, signY - 1);
    });
    ctx.restore();

    // 라운지 장식 창문
    const lounge = BUILDINGS.find(b => b.isLounge);
    if (lounge) {
      [32, 34, 39, 41].forEach(tx => {
        const wx = Math.round(tx * T - cx);
        const wy = Math.round((lounge.y + lounge.h - 1) * T - cy);
        if (wx < -T || wy < -T || wx > GAME.W || wy > GAME.H) return;
        ctx.fillStyle = '#4a3526';
        ctx.fillRect(wx + 2, wy + 2, 12, 10);
        ctx.fillStyle = timeInfo.darkness > 0 ? '#ffe08a' : '#a9d0dc';
        ctx.fillRect(wx + 3, wy + 3, 10, 8);
        ctx.fillStyle = '#6e5039';
        ctx.fillRect(wx + 7, wy + 3, 2, 8);
        ctx.fillRect(wx + 3, wy + 6, 10, 1);
      });
    }

    // 23명 주민 창문 (A동 8, B동 8, C동 7) — 불빛과 온라인 상태 별개 표시!
    RESIDENT_WINDOWS.forEach(w => {
      const wx = Math.round(w.tx * T - cx);
      const wy = Math.round(w.ty * T - cy);
      if (wx < -T || wy < -T || wx > GAME.W || wy > GAME.H) return;

      const lit = isRoomLightOn(w.residentId);
      const online = isResidentOnline(w.residentId);
      const isHovered = hoveredWindow && hoveredWindow.residentId === w.residentId;

      // 창틀
      ctx.fillStyle = isHovered ? '#ffe14d' : '#3e2b1f';
      ctx.fillRect(wx + 1, wy + 1, 14, 12);

      // 유리 (방 불빛 ON: 따뜻한 노랑 / OFF: 낮에는 하늘빛, 밤에는 어두운 남색)
      if (lit) {
        ctx.fillStyle = '#ffe580';
      } else {
        ctx.fillStyle = timeInfo.darkness > 0.5 ? '#35415c' : '#8cb3c9';
      }
      ctx.fillRect(wx + 2, wy + 2, 12, 10);

      // 불 켜졌을 때 안쪽 반짝임
      if (lit) {
        ctx.fillStyle = '#fff9d6';
        ctx.fillRect(wx + 3, wy + 3, 4, 3);
      }

      // 창살
      ctx.fillStyle = '#5c412e';
      ctx.fillRect(wx + 7, wy + 2, 2, 10);
      ctx.fillRect(wx + 2, wy + 6, 12, 1);

      // 온라인 상태 점 (불빛과 완전히 별개로 우상단에 초록 점 표시)
      if (online) {
        ctx.fillStyle = '#18361f';
        ctx.fillRect(wx + 11, wy + 1, 4, 4);
        ctx.fillStyle = '#3cc45a';
        ctx.fillRect(wx + 12, wy + 2, 2, 2);
      }
    });

    // 광장 가로등 기둥
    LAMPS.forEach(l => {
      const lx = Math.round(l.tx * T - cx);
      const ly = Math.round(l.ty * T - cy);
      if (lx < -T || ly < -T || lx > GAME.W || ly > GAME.H) return;
      ctx.fillStyle = '#3a2a20';
      ctx.fillRect(lx + 7, ly + 4, 2, 10);
      ctx.fillRect(lx + 5, ly + 13, 6, 2);
      ctx.fillStyle = timeInfo.darkness > 0.2 ? '#fff0a0' : '#d6d0c4';
      ctx.fillRect(lx + 6, ly + 2, 4, 3);
    });
  }

  function drawLighting(cx, cy, timeInfo) {
    if (!timeInfo.tint) return;
    ctx.save();
    ctx.fillStyle = timeInfo.tint;
    ctx.fillRect(0, 0, GAME.W, GAME.H);

    // 밤/노을 시 불 켜진 창문과 가로등의 따뜻한 광원 효과
    if (timeInfo.darkness > 0.2) {
      ctx.globalCompositeOperation = 'lighter';
      RESIDENT_WINDOWS.forEach(w => {
        if (!isRoomLightOn(w.residentId)) return;
        const gx = Math.round(w.tx * T + 8 - cx);
        const gy = Math.round(w.ty * T + 7 - cy);
        if (gx < -24 || gy < -24 || gx > GAME.W + 24 || gy > GAME.H + 24) return;
        const grad = ctx.createRadialGradient(gx, gy, 2, gx, gy, 20);
        grad.addColorStop(0, `rgba(255, 224, 120, ${0.42 * timeInfo.darkness})`);
        grad.addColorStop(1, 'rgba(255, 224, 120, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(gx - 20, gy - 20, 40, 40);
      });

      LAMPS.forEach(l => {
        const gx = Math.round(l.tx * T + 8 - cx);
        const gy = Math.round(l.ty * T + 4 - cy);
        if (gx < -28 || gy < -28 || gx > GAME.W + 28 || gy > GAME.H + 28) return;
        const grad = ctx.createRadialGradient(gx, gy, 2, gx, gy, 26);
        grad.addColorStop(0, `rgba(255, 232, 145, ${0.38 * timeInfo.darkness})`);
        grad.addColorStop(1, 'rgba(255, 232, 145, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(gx - 26, gy - 26, 52, 52);
      });
    }
    ctx.restore();
  }

  // ---- 입력 (키보드 + 모바일 패드) ----
  const keys = {};
  const KMAP = {
    ArrowUp: 'up', w: 'up', W: 'up',
    ArrowDown: 'down', s: 'down', S: 'down',
    ArrowLeft: 'left', a: 'left', A: 'left',
    ArrowRight: 'right', d: 'right', D: 'right',
  };
  addEventListener('keydown', e => {
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const k = KMAP[e.key];
    if (k) { keys[k] = true; e.preventDefault(); }
  });
  addEventListener('keyup', e => {
    const k = KMAP[e.key];
    if (k) keys[k] = false;
  });
  window.addEventListener('blur', () => {
    Object.keys(keys).forEach(k => { keys[k] = false; });
  });
  (() => {
    const pad = $('pad');
    if (!pad) return;
    const activePointers = new Map();
    const syncPadKeys = () => {
      keys.up = keys.down = keys.left = keys.right = false;
      activePointers.forEach(dir => { if (dir) keys[dir] = true; });
      pad.querySelectorAll('button').forEach(b => b.classList.toggle('pressed', !!keys[b.dataset.d]));
    };
    const dirAt = (x, y) => {
      const el = document.elementFromPoint(x, y);
      const btn = el && el.closest ? el.closest('#pad button') : null;
      return btn ? btn.dataset.d : null;
    };
    pad.addEventListener('pointerdown', e => {
      const d = dirAt(e.clientX, e.clientY);
      if (!d) return;
      e.preventDefault();
      if (pad.setPointerCapture) { try { pad.setPointerCapture(e.pointerId); } catch {} }
      activePointers.set(e.pointerId, d);
      syncPadKeys();
    });
    pad.addEventListener('pointermove', e => {
      if (!activePointers.has(e.pointerId)) return;
      e.preventDefault();
      activePointers.set(e.pointerId, dirAt(e.clientX, e.clientY));
      syncPadKeys();
    });
    const release = e => {
      if (!activePointers.has(e.pointerId)) return;
      activePointers.delete(e.pointerId);
      syncPadKeys();
    };
    pad.addEventListener('pointerup', release);
    pad.addEventListener('pointercancel', release);
    pad.addEventListener('contextmenu', e => e.preventDefault());
  })();

  // ---- 이동 + 충돌 (발 위치 기준) ----
  function tryMove(p, dx, dy) {
    const nx = p.x + dx;
    const ny = p.y + dy;
    const hit = (x, y) =>
      solid(Math.floor((x - 4) / T), Math.floor((y - 3) / T)) ||
      solid(Math.floor((x + 4) / T), Math.floor((y - 3) / T)) ||
      solid(Math.floor((x - 4) / T), Math.floor(y / T)) ||
      solid(Math.floor((x + 4) / T), Math.floor(y / T));
    if (!hit(nx, p.y)) p.x = nx;
    if (!hit(p.x, ny)) p.y = ny;
  }

  // ---- 이름표 & 말풍선 오버레이 ----
  function ensureLabelEls(entity, kind) {
    if (!entity.nameEl) {
      const nameEl = document.createElement('div');
      nameEl.className = 'lb name' + (kind === 'me' ? ' is-me' : kind === 'npc' ? ' is-npc' : '');
      nameEl.textContent = kind === 'npc'
        ? `${entity.spec.name} (오프라인)`
        : `${entity.spec.id} ${entity.spec.name}`;
      const sayEl = document.createElement('div');
      sayEl.className = 'lb say';
      sayEl.style.display = 'none';
      overlay.append(nameEl, sayEl);
      entity.nameEl = nameEl;
      entity.sayEl = sayEl;
    }
  }

  function removeLabelEls(entity) {
    if (entity.nameEl) { entity.nameEl.remove(); entity.nameEl = null; }
    if (entity.sayEl) { entity.sayEl.remove(); entity.sayEl = null; }
  }

  function placeLabels(entity, sx, sy, kind) {
    ensureLabelEls(entity, kind);
    const visible = sx >= -16 && sx <= GAME.W + 16 && sy >= -24 && sy <= GAME.H + 24;
    entity.nameEl.style.display = visible ? 'block' : 'none';
    if (!visible) {
      entity.sayEl.style.display = 'none';
      return;
    }
    entity.nameEl.style.left = sx * S + 'px';
    entity.nameEl.style.top = (sy + 1) * S + 'px';

    const nowMs = OLHFirebase.serverNow();
    const sayActive = kind !== 'npc' && entity.say && entity.sayAt && (nowMs - entity.sayAt < 4500);
    entity.sayEl.style.display = sayActive ? 'block' : 'none';
    if (sayActive) {
      entity.sayEl.textContent = entity.say;
      entity.sayEl.style.left = sx * S + 'px';
      entity.sayEl.style.top = (sy - 24) * S + 'px';
    }
  }

  // ---- 오프라인 미리보기 NPC 초기화 (실제 플레이어와 완전 구분) ----
  function ensureOfflineNpcs() {
    RESIDENTS.forEach((spec, idx) => {
      if (offlineNpcs[spec.id]) return;
      const b = getResidentBuilding(spec.id);
      const baseX = b ? (b.doorX + 0.5 + ((idx % 3) - 1) * 1.4) * T : (20 + (idx % 4) * 3) * T;
      const baseY = b ? (b.y + b.h + 1 + (idx % 2)) * T : (11 + Math.floor(idx / 4) * 2) * T;
      offlineNpcs[spec.id] = {
        spec,
        x: baseX,
        y: baseY,
        dir: 'down',
        moving: false,
        tx: baseX,
        ty: baseY,
        wait: 1 + Math.random() * 3,
      };
    });
  }

  // ---- 메인 게임 루프 ----
  let last = performance.now();
  let time = 0;
  let wasMoving = false;
  let lastTimeLabel = '';

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += dt;

    if (me) {
      const dx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      const dy = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
      me.moving = !!(dx || dy);
      if (me.moving) {
        const n = Math.hypot(dx, dy);
        tryMove(me, (dx / n) * GAME.SPEED * dt, (dy / n) * GAME.SPEED * dt);
        me.dir = dy > 0 ? 'down' : dy < 0 ? 'up' : dx > 0 ? 'right' : 'left';
        OLHFirebase.pushMyPlayer(me.spec.id, {
          x: me.x, y: me.y, dir: me.dir, moving: true,
          season: GAME.season, say: me.say, sayAt: me.sayAt,
        });
      } else if (wasMoving) {
        // 멈춘 순간 즉시 1회 동기화
        OLHFirebase.pushMyPlayer(me.spec.id, {
          x: me.x, y: me.y, dir: me.dir, moving: false,
          season: GAME.season, say: me.say, sayAt: me.sayAt,
        }, true);
      }
      wasMoving = me.moving;

      // 원격 온라인 플레이어 부드러운 보간 이동
      Object.values(remotePlayers).forEach(rp => {
        const dist = Math.hypot(rp.tx - rp.x, rp.ty - rp.y);
        if (dist > 64) {
          rp.x = rp.tx;
          rp.y = rp.ty;
        } else if (dist > 0.25) {
          const factor = Math.min(1, dt * 12);
          rp.x += (rp.tx - rp.x) * factor;
          rp.y += (rp.ty - rp.y) * factor;
        }
        rp.renderMoving = rp.moving || dist > 1.2;
      });

      // 선택적 오프라인 NPC 미리보기
      if (showOfflineNpc) {
        ensureOfflineNpcs();
        Object.values(offlineNpcs).forEach(npc => {
          if (npc.spec.id === me.spec.id || isResidentOnline(npc.spec.id)) {
            removeLabelEls(npc);
            return;
          }
          npc.wait -= dt;
          if (npc.wait <= 0 && !npc.moving) {
            npc.tx = Math.max(2 * T, Math.min((MW - 2) * T, npc.x + (Math.random() - 0.5) * 48));
            npc.ty = Math.max(2 * T, Math.min((MH - 2) * T, npc.y + (Math.random() - 0.5) * 36));
            npc.moving = true;
          }
          if (npc.moving) {
            const vx = npc.tx - npc.x;
            const vy = npc.ty - npc.y;
            const d = Math.hypot(vx, vy);
            if (d < 2) {
              npc.moving = false;
              npc.wait = 1.5 + Math.random() * 3.5;
            } else {
              tryMove(npc, (vx / d) * 14 * dt, (vy / d) * 14 * dt);
              npc.dir = Math.abs(vx) > Math.abs(vy) ? (vx > 0 ? 'right' : 'left') : (vy > 0 ? 'down' : 'up');
            }
          }
        });
      }

      renderWorld();
    }

    requestAnimationFrame(frame);
  }

  function renderWorld() {
    const timeInfo = getWorldTimeInfo();
    if (timeInfo.label !== lastTimeLabel) {
      lastTimeLabel = timeInfo.label;
      $('timeBadge').textContent = timeInfo.label;
    }

    camX = Math.max(0, Math.min(MW * T - GAME.W, me.x - GAME.W / 2));
    camY = Math.max(0, Math.min(MH * T - GAME.H, me.y - GAME.H / 2));

    drawMap(camX, camY, timeInfo);

    // 렌더링 대상 수집: 본인 + 실제 접속 중인 온라인 플레이어 + (켜져 있을 때만) 오프라인 NPC
    const drawList = [{ entity: me, kind: 'me' }];

    Object.values(remotePlayers).forEach(rp => {
      if (isResidentOnline(rp.spec.id)) {
        drawList.push({ entity: rp, kind: 'remote' });
      } else {
        removeLabelEls(rp);
      }
    });

    if (showOfflineNpc) {
      Object.values(offlineNpcs).forEach(npc => {
        if (npc.spec.id !== me.spec.id && !isResidentOnline(npc.spec.id)) {
          drawList.push({ entity: npc, kind: 'npc' });
        }
      });
    } else {
      Object.values(offlineNpcs).forEach(npc => removeLabelEls(npc));
    }

    drawList.sort((a, b) => a.entity.y - b.entity.y);

    drawList.forEach(({ entity, kind }) => {
      const sx = entity.x - camX;
      const sy = entity.y - camY;
      ctx.save();
      if (kind === 'npc') ctx.globalAlpha = 0.52;
      const movingFlag = kind === 'remote' ? entity.renderMoving : entity.moving;
      const seasonOverride = kind === 'remote' ? entity.season : GAME.season;
      drawChar(ctx, entity.spec, sx, sy, entity.dir, movingFlag, time, seasonOverride);
      ctx.restore();
      placeLabels(entity, sx, sy, kind);
    });

    drawLighting(camX, camY, timeInfo);
  }

  // ---- 캔버스 클릭 & 호버: 창문(23개) 및 캐릭터 선택 ----
  function canvasToWorld(e) {
    const rect = cv.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * GAME.W;
    const sy = ((e.clientY - rect.top) / rect.height) * GAME.H;
    return { sx, sy, wx: sx + camX, wy: sy + camY };
  }

  function hitTestWindow(wx, wy) {
    const tx = Math.floor(wx / T);
    const ty = Math.floor(wy / T);
    return RESIDENT_WINDOWS.find(w => w.tx === tx && w.ty === ty) || null;
  }

  function hitTestPlayer(wx, wy) {
    const candidates = Object.values(remotePlayers).filter(rp => isResidentOnline(rp.spec.id));
    if (showOfflineNpc) {
      Object.values(offlineNpcs).forEach(n => {
        if (n.spec.id !== me.spec.id && !isResidentOnline(n.spec.id)) candidates.push(n);
      });
    }
    for (const p of candidates) {
      if (Math.abs(wx - p.x) <= 9 && wy >= p.y - 22 && wy <= p.y + 4) {
        return p.spec.id;
      }
    }
    return null;
  }

  cv.addEventListener('pointermove', e => {
    if (!me) return;
    const { sx, sy, wx, wy } = canvasToWorld(e);
    const win = hitTestWindow(wx, wy);
    hoveredWindow = win;
    if (win) {
      const r = getResidentById(win.residentId);
      const onStr = isResidentOnline(win.residentId) ? '● 온라인' : '○ 오프라인';
      const lightStr = isRoomLightOn(win.residentId) ? '💡 불 켜짐' : '🌙 불 꺼짐';
      hoverTip.textContent = `${win.buildingName} ${r.id}호 ${r.name} · ${onStr} · ${lightStr}`;
      hoverTip.style.left = `${sx * S}px`;
      hoverTip.style.top = `${sy * S}px`;
      hoverTip.hidden = false;
      cv.style.cursor = 'pointer';
      return;
    }
    const pid = hitTestPlayer(wx, wy);
    if (pid) {
      const r = getResidentById(pid);
      hoverTip.textContent = `${r.id}번 ${r.name} (${isResidentOnline(pid) ? '온라인' : '오프라인'}) · 클릭해서 프로필 보기`;
      hoverTip.style.left = `${sx * S}px`;
      hoverTip.style.top = `${sy * S}px`;
      hoverTip.hidden = false;
      cv.style.cursor = 'pointer';
      return;
    }
    hoverTip.hidden = true;
    cv.style.cursor = 'default';
  });

  cv.addEventListener('pointerleave', () => {
    hoveredWindow = null;
    hoverTip.hidden = true;
  });

  cv.addEventListener('click', e => {
    if (!me) return;
    const { wx, wy } = canvasToWorld(e);
    const win = hitTestWindow(wx, wy);
    if (win) {
      openProfileModal(win.residentId);
      return;
    }
    const pid = hitTestPlayer(wx, wy);
    if (pid) {
      openProfileModal(pid);
    }
  });

  // ---- 친구 목록 (A/B/C동 구분, 실제 온라인 상태 + 방 불빛 + 미읽음 DM 표시) ----
  function renderFriendList() {
    if (!me) return;
    const fl = $('friendList');
    fl.innerHTML = '';
    let onlineCount = 0;

    BUILDINGS.filter(b => !b.isLounge).forEach(b => {
      const div = document.createElement('li');
      div.className = 'building-divider';
      const bOnline = b.residents.filter(id => isResidentOnline(id)).length;
      div.textContent = `${b.name} (${bOnline}/${b.residents.length}명 온라인)`;
      fl.append(div);

      b.residents.forEach(id => {
        const r = getResidentById(id);
        if (!r) return;
        const online = isResidentOnline(id);
        if (online) onlineCount++;
        const lit = isRoomLightOn(id);
        const unread = !!(dmInbox[id] && dmInbox[id].unread);

        const li = document.createElement('li');
        li.className = 'resident-row' + (id === me.spec.id ? ' is-me' : '');
        li.innerHTML = `<span class="dot ${online ? 'on' : ''}" title="${online ? '온라인' : '오프라인'}"></span>`;
        const nameSpan = document.createElement('span');
        nameSpan.className = 'r-name';
        nameSpan.textContent = `${r.id}번 ${r.name}${id === me.spec.id ? ' (나)' : ''}`;

        const icons = document.createElement('span');
        icons.className = 'r-icons';
        icons.title = lit ? '방 불 켜짐' : '방 불 꺼짐';
        icons.textContent = lit ? '💡' : '·';
        if (unread) {
          const badge = document.createElement('span');
          badge.className = 'unread-pill';
          badge.textContent = 'N';
          icons.append(badge);
        }

        li.append(nameSpan, icons);
        li.addEventListener('click', () => openProfileModal(id));
        fl.append(li);
      });
    });

    $('onlineCount').textContent = String(onlineCount);
    $('tabOnlineCount').textContent = `(${onlineCount})`;
    updateConnectionStatusText(onlineCount);
    renderWindowsModalIfOpen();
    renderAdminModalIfOpen();
    if (activeProfileId) renderProfileModalContent(activeProfileId);
  }

  function updateConnectionStatusText(onlineCountOverride) {
    const statusEl = $('status');
    const count = typeof onlineCountOverride === 'number'
      ? onlineCountOverride
      : RESIDENTS.filter(r => isResidentOnline(r.id)).length;
    if (isConnected) {
      statusEl.textContent = `● 온라인 (${count}명 접속 중)`;
      statusEl.classList.remove('offline');
    } else {
      statusEl.textContent = '● 연결 끊김 · 재연결 중...';
      statusEl.classList.add('offline');
    }
  }

  // ---- 프로필 & 방 방문 모달 ----
  function openProfileModal(residentId) {
    activeProfileId = residentId;
    renderProfileModalContent(residentId);
    $('profileModal').hidden = false;
  }

  function renderProfileModalContent(residentId) {
    const r = getResidentById(residentId);
    if (!r || !me) return;
    const b = getResidentBuilding(r.id);
    const online = isResidentOnline(r.id);
    const lit = isRoomLightOn(r.id);
    const pInfo = presenceMap[r.id];

    $('profileTitle').textContent = `${r.id}번 ${r.name}${r.isAdmin ? ' · 관리자' : ''}`;
    const sp = $('profileSprite');
    const sg = sp.getContext('2d');
    sg.imageSmoothingEnabled = false;
    sg.clearRect(0, 0, 16, 20);
    sg.drawImage(makeSprite(r, 'down', 0), 0, 0);

    const onBadge = $('profileOnlineBadge');
    onBadge.textContent = online ? '● 온라인' : '○ 오프라인';
    onBadge.className = 'pill' + (online ? ' online' : '');

    const lightBadge = $('profileLightBadge');
    lightBadge.textContent = lit ? '💡 방 불 켜짐' : '🌙 방 불 꺼짐';
    lightBadge.className = 'pill' + (lit ? ' light-on' : '');

    $('profileBuildingBadge').textContent = `${b ? b.name : ''} ${r.id}호`;
    // 사용자가 작성한 특징·동물 설명은 프로필에 노출하지 않음
    $('profileBio').textContent = '';
    $('profileAnimals').textContent = '';
    $('profileLastSeen').textContent = online
      ? `현재 위치: ${pInfo && pInfo.location && pInfo.location.startsWith('room:') ? pInfo.location.slice(5) + '번 방' : '메인 월드'}`
      : `최근 접속: ${pInfo && pInfo.lastSeen ? formatDateTimeKo(pInfo.lastSeen) : '접속 기록 없음'}`;

    const visitBox = $('profileVisitStatus');
    const actions = $('profileActions');
    actions.innerHTML = '';

    if (r.id === me.spec.id) {
      visitBox.hidden = true;
      const roomBtn = document.createElement('button');
      roomBtn.textContent = '🏠 내 방 꾸미기';
      roomBtn.onclick = () => { location.href = 'rooms.html'; };

      const lightBtn = document.createElement('button');
      lightBtn.className = 'btn-secondary';
      lightBtn.textContent = lit ? '🌙 내 방 불 끄기' : '💡 내 방 불 켜기';
      lightBtn.onclick = () => toggleMyRoomLight();

      const editBtn = document.createElement('button');
      editBtn.className = 'btn-secondary';
      editBtn.textContent = '🎨 내 도트 편집';
      editBtn.onclick = () => { location.href = 'editor.html'; };

      actions.append(lightBtn, editBtn, roomBtn);
      return;
    }

    // 다른 주민인 경우: 1:1 채팅 + 방 방문 요청/입장
    const req = outgoingVisits[r.id];
    if (req && req.status === 'pending') {
      visitBox.hidden = false;
      visitBox.textContent = '방문 요청을 보냈어요. 방 주인의 수락을 기다리는 중이에요...';
    } else if (req && req.status === 'accepted') {
      visitBox.hidden = false;
      visitBox.textContent = `${r.name}님이 방 방문을 수락했어요! 지금 방을 구경하고 대화할 수 있어요.`;
    } else if (req && req.status === 'rejected') {
      visitBox.hidden = false;
      visitBox.textContent = `${r.name}님이 이번 방문 요청을 거절했어요. 나중에 다시 요청할 수 있어요.`;
    } else {
      visitBox.hidden = true;
    }

    const dmBtn = document.createElement('button');
    dmBtn.className = 'btn-secondary';
    dmBtn.textContent = '💬 1:1 개인 채팅';
    dmBtn.onclick = () => {
      $('profileModal').hidden = true;
      openDmWith(r.id);
    };

    if (req && req.status === 'accepted') {
      const enterRoomBtn = document.createElement('button');
      enterRoomBtn.className = 'btn-success';
      enterRoomBtn.textContent = '🚪 친구 방 입장하기';
      enterRoomBtn.onclick = () => {
        location.href = `rooms.html?owner=${encodeURIComponent(r.id)}&visit=1`;
      };
      actions.append(dmBtn, enterRoomBtn);
    } else if (req && req.status === 'pending') {
      const cancelBtn = document.createElement('button');
      cancelBtn.className = 'btn-danger';
      cancelBtn.textContent = '방문 요청 취소';
      cancelBtn.onclick = async () => {
        await OLHFirebase.cancelVisitRequest(r.id, me.spec.id);
      };
      actions.append(dmBtn, cancelBtn);
    } else {
      const reqBtn = document.createElement('button');
      reqBtn.textContent = '🔔 방 방문 요청하기';
      reqBtn.onclick = async () => {
        try {
          reqBtn.disabled = true;
          await OLHFirebase.sendVisitRequest(r.id, me.spec);
        } catch (err) {
          alert('방문 요청을 보내지 못했어요: ' + err.message);
          reqBtn.disabled = false;
        }
      };
      actions.append(dmBtn, reqBtn);
    }
  }

  // ---- A·B·C동 23개 창문 한눈에 보기 모달 ----
  function renderWindowsModalIfOpen() {
    if ($('windowsModal').hidden) return;
    const grid = $('windowsGrid');
    grid.innerHTML = '';
    BUILDINGS.filter(b => !b.isLounge).forEach(b => {
      const card = document.createElement('div');
      card.className = 'building-card';
      const onCount = b.residents.filter(id => isResidentOnline(id)).length;
      card.innerHTML = `<h4><span>${b.name} (${b.residents.length}명)</span><small>온라인 ${onCount}명</small></h4>`;
      const wg = document.createElement('div');
      wg.className = 'win-grid';
      b.residents.forEach(id => {
        const r = getResidentById(id);
        const lit = isRoomLightOn(id);
        const online = isResidentOnline(id);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'win-btn' + (lit ? ' lit' : '');
        btn.innerHTML = `<div class="win-btn-top"><span>${r.id}호 ${r.name}</span><span>${lit ? '💡' : '🌙'}</span></div>` +
          `<div style="display:flex;align-items:center;gap:5px"><span class="dot ${online ? 'on' : ''}"></span><span>${online ? '온라인' : '오프라인'}</span></div>`;
        btn.addEventListener('click', () => {
          $('windowsModal').hidden = true;
          openProfileModal(id);
        });
        wg.append(btn);
      });
      card.append(wg);
      grid.append(card);
    });
  }

  // ---- 방 방문 알림 토스트 ----
  function renderVisitToasts() {
    const area = $('visitToastArea');
    area.innerHTML = '';

    // 1) 나에게 들어온 대기 중 방문 요청
    incomingVisits.filter(v => v.status === 'pending').forEach(v => {
      const card = document.createElement('div');
      card.className = 'visit-toast';
      const txt = document.createElement('div');
      txt.textContent = `🔔 ${v.guestId}번 ${v.guestName}님이 내 방 방문을 요청했어요!`;
      const acts = document.createElement('div');
      acts.className = 'visit-toast-actions';

      const acc = document.createElement('button');
      acc.className = 'btn-success';
      acc.textContent = '수락';
      acc.onclick = () => OLHFirebase.respondVisitRequest(me.spec.id, v.guestId, 'accepted');

      const rej = document.createElement('button');
      rej.className = 'btn-danger';
      rej.textContent = '거절';
      rej.onclick = () => OLHFirebase.respondVisitRequest(me.spec.id, v.guestId, 'rejected');

      acts.append(acc, rej);
      card.append(txt, acts);
      area.append(card);
    });

    // 2) 내가 요청해서 수락된 방문 알림
    Object.values(outgoingVisits).filter(v => v && v.status === 'accepted').forEach(v => {
      const host = getResidentById(v.hostId);
      if (!host) return;
      const card = document.createElement('div');
      card.className = 'visit-toast';
      const txt = document.createElement('div');
      txt.textContent = `🎉 ${host.id}번 ${host.name}님이 방 방문을 수락했어요!`;
      const acts = document.createElement('div');
      acts.className = 'visit-toast-actions';

      const go = document.createElement('button');
      go.className = 'btn-success';
      go.textContent = '방 입장하기 ↗';
      go.onclick = () => { location.href = `rooms.html?owner=${encodeURIComponent(host.id)}&visit=1`; };

      const close = document.createElement('button');
      close.className = 'btn-secondary';
      close.textContent = '방문 종료';
      close.onclick = () => OLHFirebase.cancelVisitRequest(host.id, me.spec.id);

      acts.append(close, go);
      card.append(txt, acts);
      area.append(card);
    });
  }

  // ---- 전체 채팅 렌더링 ----
  function renderGlobalChat() {
    const log = $('log');
    log.innerHTML = '';
    if (!globalMessages.length) {
      const empty = document.createElement('div');
      empty.className = 'm sys';
      empty.textContent = '아직 전체 채팅 메시지가 없어요. 친구들에게 인사를 건네 보세요!';
      log.append(empty);
      return;
    }

    globalMessages.forEach(m => {
      const isMine = me && m.senderId === me.spec.id;
      const box = document.createElement('div');
      box.className = 'm' + (isMine ? ' me' : '');

      const head = document.createElement('div');
      head.className = 'm-head';
      const who = document.createElement('small');
      who.textContent = `${m.senderId}번 ${m.senderName}`;
      const right = document.createElement('span');
      right.style.display = 'inline-flex';
      right.style.alignItems = 'center';
      right.style.gap = '4px';

      const tm = document.createElement('span');
      tm.className = 'm-time';
      tm.textContent = formatTimeKo(m.createdAt);
      right.append(tm);

      if (isAdmin) {
        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'm-del';
        del.title = '관리자 권한으로 메시지 삭제';
        del.textContent = '✕';
        del.onclick = () => {
          if (confirm('이 전체 채팅 메시지를 삭제할까요?')) {
            OLHFirebase.deleteGlobalChatMessage(m.id);
          }
        };
        right.append(del);
      }

      head.append(who, right);
      const body = document.createElement('div');
      body.textContent = m.text;
      box.append(head, body);
      log.append(box);
    });
    log.scrollTop = log.scrollHeight;
  }

  // ---- 1:1 개인 채팅 ----
  function populateDmSelect() {
    const sel = $('dmPeerSelect');
    const prev = sel.value;
    sel.innerHTML = '<option value="">대화할 친구를 선택하세요</option>';
    RESIDENTS.filter(r => !me || r.id !== me.spec.id).forEach(r => {
      const opt = document.createElement('option');
      const unread = dmInbox[r.id] && dmInbox[r.id].unread ? ' [새 메시지]' : '';
      const on = isResidentOnline(r.id) ? '● ' : '○ ';
      opt.value = r.id;
      opt.textContent = `${on}${r.id}번 ${r.name}${unread}`;
      sel.append(opt);
    });
    if (prev) sel.value = prev;
  }

  function updateUnreadIndicators() {
    const count = Object.values(dmInbox).filter(x => x && x.unread).length;
    const badge = $('dmUnreadCount');
    badge.textContent = String(count);
    badge.hidden = count === 0;
    $('tabUnreadBadge').hidden = count === 0;
    populateDmSelect();
  }

  function switchChatTab(mode) {
    const isGlobal = mode === 'global';
    $('tabGlobalChat').classList.toggle('on', isGlobal);
    $('tabDmChat').classList.toggle('on', !isGlobal);
    $('globalChatPane').hidden = !isGlobal;
    $('dmChatPane').hidden = isGlobal;
  }

  function openDmWith(peerId) {
    if (!me || !peerId || peerId === me.spec.id) return;
    // 모바일에서는 채팅 탭으로 자동 전환
    document.querySelectorAll('.tabs button').forEach(x => x.classList.toggle('on', x.dataset.tab === 'chat'));
    document.querySelector('.layout').dataset.show = 'chat';

    switchChatTab('dm');
    $('dmPeerSelect').value = peerId;
    selectDmPeer(peerId);
  }

  function selectDmPeer(peerId) {
    if (unsubDmMessages) {
      unsubDmMessages();
      unsubDmMessages = null;
    }
    activeDmPeerId = peerId || '';
    const dmLog = $('dmLog');
    const dmInput = $('dmMsg');
    const dmBtn = $('dmSendBtn');

    if (!activeDmPeerId) {
      dmLog.innerHTML = '<div class="m sys">친구 목록이나 위 선택 상자에서 대화할 친구를 골라 주세요.</div>';
      dmInput.disabled = true;
      dmBtn.disabled = true;
      return;
    }

    const peer = getResidentById(activeDmPeerId);
    dmInput.disabled = false;
    dmBtn.disabled = false;
    dmInput.placeholder = `${peer ? peer.name : activeDmPeerId}님에게 1:1 메시지 입력`;
    OLHFirebase.markDmRead(me.spec.id, activeDmPeerId);

    unsubDmMessages = OLHFirebase.watchDirectMessages(me.spec.id, activeDmPeerId, 80, (msgs, _dmId, err) => {
      dmLog.innerHTML = '';
      if (err) {
        dmLog.innerHTML = '<div class="m sys">개인 채팅을 불러오지 못했어요. Firebase 보안 규칙을 확인해 주세요.</div>';
        return;
      }
      if (!msgs.length) {
        dmLog.innerHTML = `<div class="m sys">${peer.id}번 ${peer.name}님과의 1:1 비공개 채팅방이에요.</div>`;
        return;
      }
      msgs.forEach(m => {
        const isMine = m.senderId === me.spec.id;
        const box = document.createElement('div');
        box.className = 'm' + (isMine ? ' me' : '');
        const head = document.createElement('div');
        head.className = 'm-head';
        const who = document.createElement('small');
        who.textContent = `${m.senderId}번 ${m.senderName}`;
        const tm = document.createElement('span');
        tm.className = 'm-time';
        tm.textContent = formatTimeKo(m.createdAt);
        head.append(who, tm);
        const body = document.createElement('div');
        body.textContent = m.text;
        box.append(head, body);
        dmLog.append(box);
      });
      dmLog.scrollTop = dmLog.scrollHeight;
      if (!$('dmChatPane').hidden) {
        OLHFirebase.markDmRead(me.spec.id, activeDmPeerId);
      }
    });
  }

  // ---- 내 방 불빛 토글 (온라인 상태와 별개) ----
  async function toggleMyRoomLight() {
    if (!me) return;
    const next = !isRoomLightOn(me.spec.id);
    try {
      await OLHFirebase.setRoomLight(me.spec.id, next);
      updateLightButton();
    } catch (err) {
      alert('방 불빛 상태를 저장하지 못했어요: ' + err.message);
    }
  }

  function updateLightButton() {
    if (!me) return;
    const lit = isRoomLightOn(me.spec.id);
    $('lightToggleBtn').textContent = lit ? '💡 불 켜짐' : '🌙 불 꺼짐';
  }

  // ---- 공지사항 표시 ----
  function renderNotice() {
    const notice = worldState.notice;
    const bar = $('noticeBar');
    if (notice && notice.text) {
      $('noticeText').textContent = notice.text;
      $('noticeMeta').textContent = `${notice.authorName || '시율'} · ${formatDateTimeKo(notice.updatedAt)}`;
      bar.hidden = false;
    } else {
      bar.hidden = true;
    }
  }

  // ---- 관리자(10번 시율) 패널 ----
  function renderAdminModalIfOpen() {
    if (!isAdmin || $('adminModal').hidden) return;
    const onlineIds = RESIDENTS.filter(r => isResidentOnline(r.id));
    $('adminSummary').textContent = `총 23명 중 온라인 ${onlineIds.length}명 · 오프라인 ${23 - onlineIds.length}명`;

    const tbody = $('adminResidentBody');
    tbody.innerHTML = '';
    RESIDENTS.forEach(r => {
      const b = getResidentBuilding(r.id);
      const p = presenceMap[r.id] || {};
      const online = p.online === true;
      const lit = isRoomLightOn(r.id);
      const tr = document.createElement('tr');
      const loc = !online ? '-' : (p.location && p.location.startsWith('room:') ? `${p.location.slice(5)}번 방` : '메인 월드');
      tr.innerHTML =
        `<td>${r.id}</td>` +
        `<td>${r.name}${r.isAdmin ? ' (관리자)' : ''}</td>` +
        `<td>${b ? b.name : '-'}</td>` +
        `<td style="color:${online ? '#228b3b' : '#888'};font-weight:bold">${online ? '● 온라인' : '○ 오프라인'}</td>` +
        `<td>${lit ? '💡 켜짐' : '🌙 꺼짐'}</td>` +
        `<td>${loc}</td>` +
        `<td>${formatDateTimeKo(p.lastSeen)}</td>`;
      tbody.append(tr);
    });

    if (worldState.notice && worldState.notice.text && document.activeElement !== $('noticeInput')) {
      $('noticeInput').value = worldState.notice.text;
    }
    if (worldState.timeConfig && worldState.timeConfig.mode) {
      $('timeModeSelect').value = worldState.timeConfig.mode;
    }

    const chatList = $('adminChatList');
    chatList.innerHTML = '';
    const recent = [...globalMessages].reverse().slice(0, 25);
    if (!recent.length) {
      chatList.textContent = '전체 채팅 메시지가 없습니다.';
    } else {
      recent.forEach(m => {
        const row = document.createElement('div');
        row.className = 'admin-chat-row';
        const txt = document.createElement('span');
        txt.textContent = `[${formatTimeKo(m.createdAt)}] ${m.senderId}번 ${m.senderName}: ${m.text}`;
        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'btn-danger btn-mini';
        del.textContent = '삭제';
        del.onclick = () => OLHFirebase.deleteGlobalChatMessage(m.id);
        row.append(txt, del);
        chatList.append(row);
      });
    }
  }

  // ---- UI 이벤트 연결 ----
  $('lightToggleBtn').addEventListener('click', toggleMyRoomLight);

  $('seasonBtn').addEventListener('click', () => {
    GAME.season = GAME.season === 'winter' ? 'summer' : 'winter';
    $('seasonBtn').textContent = GAME.season === 'winter' ? '👕 동복' : '👕 하복';
    clearSpriteCache();
    if (me) {
      OLHFirebase.pushMyPlayer(me.spec.id, {
        x: me.x, y: me.y, dir: me.dir, moving: me.moving,
        season: GAME.season, say: me.say, sayAt: me.sayAt,
      }, true);
    }
  });

  $('windowsBtn').addEventListener('click', () => {
    $('windowsModal').hidden = false;
    renderWindowsModalIfOpen();
  });

  $('adminBtn').addEventListener('click', () => {
    if (!isAdmin) return;
    $('adminModal').hidden = false;
    renderAdminModalIfOpen();
  });

  $('logoutBtn').addEventListener('click', () => {
    if (confirm('로그아웃하고 입주 화면으로 돌아갈까요?')) {
      OLHFirebase.logout('index.html');
    }
  });

  $('showOfflineNpc').addEventListener('change', e => {
    showOfflineNpc = !!e.target.checked;
  });

  $('tabGlobalChat').addEventListener('click', () => switchChatTab('global'));
  $('tabDmChat').addEventListener('click', () => switchChatTab('dm'));
  $('dmPeerSelect').addEventListener('change', e => selectDmPeer(e.target.value));

  $('chatForm').addEventListener('submit', async e => {
    e.preventDefault();
    if (!me) return;
    const inp = $('msg');
    const text = inp.value.trim();
    if (!text) return;
    inp.value = '';
    try {
      await OLHFirebase.sendGlobalChat(me.spec, text);
      me.say = text;
      me.sayAt = OLHFirebase.serverNow();
      OLHFirebase.pushMyPlayer(me.spec.id, {
        x: me.x, y: me.y, dir: me.dir, moving: me.moving,
        season: GAME.season, say: me.say, sayAt: me.sayAt,
      }, true);
    } catch (err) {
      alert(err.message || '채팅 전송에 실패했어요.');
    }
  });

  $('dmForm').addEventListener('submit', async e => {
    e.preventDefault();
    if (!me || !activeDmPeerId) return;
    const inp = $('dmMsg');
    const text = inp.value.trim();
    if (!text) return;
    inp.value = '';
    try {
      await OLHFirebase.sendDirectMessage(me.spec, activeDmPeerId, text);
    } catch (err) {
      alert(err.message || '개인 채팅 전송에 실패했어요.');
    }
  });

  $('noticeForm').addEventListener('submit', async e => {
    e.preventDefault();
    if (!isAdmin || !me) return;
    try {
      await OLHFirebase.setWorldNotice(me.spec, $('noticeInput').value);
      alert('공지사항을 전체 월드에 반영했어요.');
    } catch (err) {
      alert('공지 저장 실패: ' + err.message);
    }
  });

  $('clearNoticeBtn').addEventListener('click', async () => {
    if (!isAdmin || !me) return;
    try {
      await OLHFirebase.setWorldNotice(me.spec, '');
      $('noticeInput').value = '';
    } catch (err) {
      alert('공지 삭제 실패: ' + err.message);
    }
  });

  $('saveTimeModeBtn').addEventListener('click', async () => {
    if (!isAdmin) return;
    try {
      await OLHFirebase.setWorldTimeMode($('timeModeSelect').value);
      alert('월드 전체 시간 설정이 적용되었어요.');
    } catch (err) {
      alert('시간 설정 저장 실패: ' + err.message);
    }
  });

  // 모달 닫기
  document.querySelectorAll('[data-close]').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = $(btn.dataset.close);
      if (target) target.hidden = true;
      if (btn.dataset.close === 'profileModal') activeProfileId = null;
    });
  });
  document.querySelectorAll('.modal-backdrop').forEach(bg => {
    bg.addEventListener('click', e => {
      if (e.target === bg) {
        bg.hidden = true;
        if (bg.id === 'profileModal') activeProfileId = null;
      }
    });
  });

  // 모바일 탭 전환
  document.querySelectorAll('.tabs button').forEach(b => {
    b.onclick = () => {
      document.querySelectorAll('.tabs button').forEach(x => x.classList.toggle('on', x === b));
      document.querySelector('.layout').dataset.show = b.dataset.tab;
      setTimeout(fit, 0);
    };
  });

  // 화면 크기 정수 배율 유지 (기존 선명한 도트 스케일링 보존)
  function fit() {
    const st = document.querySelector('.stage');
    if (!st) return;
    const isMobile = window.innerWidth <= 860;
    const aw = Math.max(160, st.clientWidth - (isMobile ? 16 : 20));
    const ah = Math.max(120, st.clientHeight - (isMobile ? 148 : 36));
    const k = Math.min(aw / GAME.W, ah / GAME.H);
    if (isMobile) {
      S = Math.max(0.9, Math.floor(k * 20) / 20);
    } else {
      S = k >= 2 ? Math.floor(k) : Math.max(1, Math.floor(k * 10) / 10);
    }
    cv.style.width = GAME.W * S + 'px';
    cv.style.height = GAME.H * S + 'px';
  }
  addEventListener('resize', fit);
  fit();

  // ---- Firebase 인증 확인 및 실시간 구독 시작 ----
  function startOnlineWorld(resident, adminFlag) {
    isAdmin = !!adminFlag;
    $('adminBtn').hidden = !isAdmin;
    $('meBadge').textContent = `${resident.id}번 ${resident.name}${isAdmin ? ' · 관리자' : ''}`;

    const myBuilding = getResidentBuilding(resident.id);
    const spawnX = myBuilding ? (myBuilding.doorX + 1) * T : 24 * T;
    const spawnY = myBuilding ? (myBuilding.y + myBuilding.h + 1) * T : 14.5 * T;

    me = {
      spec: resident,
      x: spawnX,
      y: spawnY,
      dir: 'down',
      moving: false,
      say: '',
      sayAt: 0,
    };

    // 1. 실시간 접속 상태 (onDisconnect + 자동 재연결)
    OLHFirebase.startPresence(resident.id, 'world', connected => {
      isConnected = connected;
      updateConnectionStatusText();
      if (connected && me) {
        OLHFirebase.pushMyPlayer(me.spec.id, {
          x: me.x, y: me.y, dir: me.dir, moving: me.moving,
          season: GAME.season, say: me.say, sayAt: me.sayAt,
        }, true);
      }
    });

    // 2. 전체 접속 상태 구독
    unsubscribers.push(OLHFirebase.watchPresence(mapData => {
      presenceMap = mapData || {};
      renderFriendList();
      populateDmSelect();
    }));

    // 3. 멀티플레이어 위치/방향 구독
    unsubscribers.push(OLHFirebase.watchPlayers(playersData => {
      Object.entries(playersData || {}).forEach(([id, p]) => {
        if (id === resident.id || !p) return;
        const spec = getResidentById(id);
        if (!spec) return;
        if (!remotePlayers[id]) {
          remotePlayers[id] = {
            spec,
            x: Number(p.x) || 24 * T,
            y: Number(p.y) || 14.5 * T,
            tx: Number(p.x) || 24 * T,
            ty: Number(p.y) || 14.5 * T,
            dir: p.dir || 'down',
            moving: !!p.moving,
            season: p.season || 'winter',
            say: p.say || '',
            sayAt: Number(p.sayAt || 0),
          };
        } else {
          const rp = remotePlayers[id];
          rp.tx = Number(p.x) || rp.tx;
          rp.ty = Number(p.y) || rp.ty;
          rp.dir = p.dir || rp.dir;
          rp.moving = !!p.moving;
          rp.season = p.season || rp.season;
          rp.say = p.say || '';
          rp.sayAt = Number(p.sayAt || 0);
        }
      });
    }));

    // 4. 방 데이터(불빛 포함) 구독
    unsubscribers.push(OLHFirebase.watchAllRooms(roomsData => {
      roomsMap = roomsData || {};
      updateLightButton();
      renderFriendList();
    }));

    // 5. 도트 편집 데이터 실시간 반영
    unsubscribers.push(OLHFirebase.watchAllPixelEdits(edits => {
      setRemotePixelEdits(edits || {});
    }));

    // 6. 전체 채팅 구독 (최근 80개)
    unsubscribers.push(OLHFirebase.watchGlobalChat(80, msgs => {
      globalMessages = msgs;
      renderGlobalChat();
      renderAdminModalIfOpen();
    }));

    // 7. 개인 채팅 수신함 알림 구독
    unsubscribers.push(OLHFirebase.watchDmInbox(resident.id, inbox => {
      dmInbox = inbox || {};
      updateUnreadIndicators();
      renderFriendList();
    }));

    // 8. 나에게 온 방 방문 요청 구독
    unsubscribers.push(OLHFirebase.watchIncomingVisitRequests(resident.id, reqs => {
      incomingVisits = reqs || [];
      renderVisitToasts();
    }));

    // 9. 내가 다른 주민에게 보낸 방 방문 요청 구독 (각 방별 개별 경로 -> 보안 규칙 준수)
    RESIDENTS.filter(r => r.id !== resident.id).forEach(other => {
      unsubscribers.push(OLHFirebase.watchVisitPermission(other.id, resident.id, req => {
        if (req) outgoingVisits[other.id] = req;
        else delete outgoingVisits[other.id];
        renderVisitToasts();
        if (activeProfileId === other.id) renderProfileModalContent(other.id);
      }));
    });

    // 10. 월드 공지 & 공통 낮/밤 시간 설정 구독
    unsubscribers.push(OLHFirebase.watchWorldState(ws => {
      worldState = ws || {};
      renderNotice();
      renderAdminModalIfOpen();
    }));

    populateDmSelect();
    selectDmPeer('');
    renderFriendList();
    fit();
  }

  try {
    OLHFirebase.watchAuthState(state => {
      if (!state.authenticated || !state.resident) {
        location.replace('index.html');
        return;
      }
      if (!me) {
        startOnlineWorld(state.resident, state.isAdmin);
      }
    });
  } catch (err) {
    $('status').textContent = '● Firebase 초기화 오류';
    alert(err.message);
  }

  requestAnimationFrame(frame);
})();
