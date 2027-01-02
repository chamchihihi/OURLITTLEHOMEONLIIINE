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

  // ---- 지도 충돌 (0 지나갈 수 있음, 2 건물) — 건물 위치는 기존 그대로, 그림은 js/villa.js ----
  const map = Array.from({ length: MH }, () => Array(MW).fill(0));
  const fill = (x, y, w, h, v) => {
    for (let j = y; j < y + h; j++) {
      for (let i = x; i < x + w; i++) map[j][i] = v;
    }
  };
  BUILDINGS.forEach(b => fill(b.x, b.y, b.w, b.h, 2));
  const solid = (tx, ty) => tx < 0 || ty < 0 || tx >= MW || ty >= MH || map[ty][tx] === 2;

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
  const petImages = {};

  function getPetImage(residentId) {
    const id = String(residentId).padStart(2, '0');
    if (!petImages[id]) {
      const img = new Image();
      img.src = `assets/pets/${id}.png?v=2`;
      img.onload = () => { if (me && !area) renderWorld(); };
      petImages[id] = img;
    }
    return petImages[id];
  }

  function drawPet(ctx2, residentId, x, y, dir, moving, alpha = 1) {
    const owner = getResidentById(residentId);
    if (owner && owner.noPet) return;
    const img = getPetImage(residentId);
    if (!img.complete || !img.naturalWidth) return;
    const maxW = 26;
    const maxH = 22;
    const scale = Math.min(1, maxW / img.naturalWidth, maxH / img.naturalHeight); // 도트가 뭉개지지 않게 원래 크기로
    const w = Math.max(8, Math.round(img.naturalWidth * scale));
    const h = Math.max(7, Math.round(img.naturalHeight * scale));
    const side = dir === 'left' ? 17 : -17;
    const bob = moving ? Math.round(Math.sin(time * 12) * 1) : 0;
    ctx2.save();
    ctx2.globalAlpha *= alpha;
    ctx2.imageSmoothingEnabled = false;
    ctx2.translate(Math.round(x + side), Math.round(y - h + bob));
    if (dir === 'right') ctx2.scale(-1, 1); // 펫 그림은 왼쪽을 보고 있음
    ctx2.drawImage(img, -Math.floor(w / 2), 0, w, h);
    ctx2.restore();
  }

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

  // ---- 단지 바닥 · 빌라 외관 · 24개 창문 · 낮/밤 조명 렌더링 ----
  const makeLayer = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const groundLayer = makeLayer(MW * T, MH * T);
  drawVillaGround(groundLayer.getContext('2d'));
  const buildingLayers = {};
  let windowDecor = {};         // residentId -> 창문 꾸미기
  let decorVersion = 0;
  const decorOf = id => windowDecor[id] || null;
  let plaza = normalizePlaza({}); // 관리자가 꾸민 광장 장식과 계절 효과

  // 건물은 불빛·접속 상태가 바뀔 때만 다시 그림
  function getBuildingLayer(b, night) {
    const key = [night, decorVersion, ...b.residents.map(id => `${+isRoomLightOn(id)}${+isResidentOnline(id)}`)].join();
    const old = buildingLayers[b.id];
    if (old && old.key === key) return old.canvas;
    const canvas = old ? old.canvas : makeLayer(b.w * T + 4, b.h * T + 4);
    const g = canvas.getContext('2d');
    g.clearRect(0, 0, canvas.width, canvas.height);
    drawVillaBuilding(g, { ...b, x: 0, y: 0 }, { night, isLit: isRoomLightOn, isOnline: isResidentOnline, decorOf });
    buildingLayers[b.id] = { key, canvas };
    return canvas;
  }

  const inView = (x, y, w, h, cx, cy) => x + w > cx && y + h > cy && x < cx + GAME.W && y < cy + GAME.H;

  function drawBuilding(b, cx, cy, night) {
    const x = b.x * T, y = b.y * T;
    if (!inView(x, y, b.w * T + 4, b.h * T + 4, cx, cy)) return;
    ctx.drawImage(getBuildingLayer(b, night), x - cx, y - cy);
    if (b.isLounge) {
      ctx.save();
      ctx.font = 'bold 7px "Galmuri11", "Galmuri9", "Malgun Gothic", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#3b2a20'; ctx.fillRect(x + 96 - cx, y + 3 - cy, 32, 11);
      ctx.fillStyle = '#fff3cf'; ctx.fillRect(x + 97 - cx, y + 4 - cy, 30, 9);
      ctx.fillStyle = '#3b2a20'; ctx.fillText(b.name, x + 112 - cx, y + 11 - cy);
      ctx.restore();
    }
    const w = hoveredWindow;
    if (w && w.buildingId === b.id) {
      ctx.strokeStyle = '#ffe14d'; ctx.lineWidth = 2;
      ctx.strokeRect(w.x - 1 - cx, w.y - 1 - cy, w.w + 2, w.h + 2);
    }
  }

  function drawProp(p, cx, cy, night) {
    if (!inView(p.x * T - 48, p.y * T - 34, 96, 58, cx, cy)) return;
    ctx.save();
    ctx.translate(-cx, -cy);
    drawVillaProp(ctx, p, { night, time });
    ctx.restore();
  }

  function drawPlazaDecor(it, cx, cy, night) {
    if (!inView(it.x - 16, it.y - 52, 32, 56, cx, cy)) return;
    ctx.save();
    ctx.translate(-cx, -cy);
    drawPlazaItem(ctx, it, { night, time });
    ctx.restore();
  }

  // ---- 월드에 떨어진 오늘의 코인 (각자 하루 10개) ----
  let wallet = null, coinDay = 0, coinSpots = [];
  const pickedNow = new Set();
  function activeCoins() {
    if (!wallet) return [];
    const day = OLHShop.today();
    if (day !== coinDay) { coinDay = day; coinSpots = dailyCoinSpots(day); pickedNow.clear(); }
    const got = OLHShop.gotToday(wallet);
    return coinSpots.map((c, i) => ({ ...c, i })).filter(c => got[c.i] !== '1' && !pickedNow.has(c.i));
  }
  function pickCoins(coins) {
    coins.filter(c => Math.hypot(c.x - me.x, c.y - me.y) < 13).forEach(c => {
      pickedNow.add(c.i);
      OLHShop.pick(me.spec.id, c.i)
        .then(w => { if (w) OLHShop.toast(`코인을 주웠어요! +${COIN_RULES.pick} (오늘 ${w.pickN}/${COIN_RULES.pickMax}개)`); })
        .catch(err => OLHShop.toast('코인을 줍지 못했어요: ' + OLHShop.errorText(err)));
    });
  }

  function drawLighting(cx, cy, timeInfo) {
    if (!timeInfo.tint) return;
    ctx.save();
    ctx.translate(-cx, -cy);
    drawVillaLighting(ctx, isRoomLightOn, timeInfo.tint, timeInfo.darkness, decorOf);
    drawPlazaGlow(ctx, plaza.items, timeInfo.darkness);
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

  // ---- 빌라 내부 (js/interior.js) · 현관, 엘리베이터, 계단, 방문 ----
  let area = '';                // '' 월드, 'A1' A동 1층 ...
  let fade = 0;
  let spot = null;              // 지금 쓸 수 있는 곳
  const baseLocation = () => area ? `villa:${area}` : '';
  // 위치 칸에 차 정보를 함께 담음: '|slot1' 운전 중, '|slot1,fly' 비행 중, '|slot1,x,y,dir' 세워 둠
  const myLocation = () => (riding ? `ride:${riding.host}:${riding.seat}` : baseLocation()) + (!myCar ? '' : myCar.drive ? `|${myCar.slot}${myCar.fly ? ',fly' : ''}` : `|${myCar.slot},${Math.round(myCar.x)},${Math.round(myCar.y)},${myCar.dir}`);
  const locationName = loc => loc === 'drive' ? '드라이브 중' : loc === 'fly' ? '비행 중' : loc === 'ride' ? '친구 차 타는 중' : loc === 'arcade' ? '게임 중' : loc && loc.startsWith('room:') ? `${loc.slice(5)}번 방` : villaAreaOf(loc) ? villaAreaName(villaAreaOf(loc)) : '메인 월드';
  const doorOf = b => ({ x: b.x * T + 112, y: (b.y + b.h) * T });
  const WORLD_SPOTS = BUILDINGS.map(b => {
    const d = doorOf(b);
    return { type: 'enter', b, rect: [d.x - 22, d.y - 34, 44, 34], stand: [d.x - 18, d.y, d.x + 18, d.y + 20], label: b.isLounge ? '라운지 들어가기' : `${b.name} 들어가기` };
  });
  const spotsHere = () => riding ? [{ type: 'getoff', rect: [0, 0, 0, 0], stand: [me.x, me.y, me.x, me.y], label: '차에서 내리기' }] : area ? villaHotspots(area) : carSpots().concat(WORLD_SPOTS);
  const sameArea = rp => rp.base === baseLocation();

  // ---- 자동차 (js/cars.js) · 부르기, 타기, 운전 ----
  const CAR_SPEED = 115;
  const CAR_LOTS = [{ name: 'C동', x: 48 }, { name: '라운지', x: 480 }]; // 주차장 8칸씩 (js/villa.js의 그림과 같은 자리)
  let myCar = null;             // { slot, x, y, dir, drive, fly }
  let carSpeed = 0;
  const carData = {};           // residentId -> 저장된 자동차들 (undefined: 아직 못 받음)
  const carSprites = {};
  const carWatches = {};

  function parseLocation(loc) {
    const [base, c] = String(loc || '').split('|');
    const f = /^(slot[1-3]),fly$/.exec(c || '');
    if (f) return { base, car: { slot: f[1], drive: true, fly: true } };
    const k = /^(slot[1-3])(?:,(\d{1,3}),(\d{1,3}),(up|down|left|right))?$/.exec(c || '');
    return { base, car: k ? { slot: k[1], drive: !k[2], x: Number(k[2]), y: Number(k[3]), dir: k[4] } : null };
  }
  function applyLocation(rp, loc) {
    const p = parseLocation(loc);
    // 다른 층으로 간 친구는 미끄러지지 않고 바로 그 자리에 나타남
    if (rp.base !== undefined && rp.base !== p.base) rp.jump = true;
    rp.base = p.base; rp.car = p.car;
    if (rp.car) watchCarsOf(rp.spec.id);
  }
  function watchCarsOf(id) {
    if (carWatches[id]) return;
    const got = data => {
      carData[id] = data || {};
      Object.keys(carSprites).forEach(k => { if (k.startsWith(id + '/')) delete carSprites[k]; });
      if (id === me.spec.id) {
        if (myCar && !carData[id][myCar.slot]) { if (myCar.drive) leaveCar(); setMyCar(null); }
        if (!$('carModal').hidden) openCarModal();
      }
    };
    carWatches[id] = OLHFirebase.watchCars(id, got, () => got({}));
    unsubscribers.push(carWatches[id]);
  }
  const carOf = (id, slot) => (carData[id] && carData[id][slot]) || null;
  const carName = (id, slot) => { const c = carOf(id, slot); return c ? normalizeCar(c).name : '자동차'; };
  function carSprite(id, slot, dir, frame) {
    const key = `${id}/${slot}/${dir}/${frame}`;
    return carSprites[key] || (carSprites[key] = makeCarSprite(carOf(id, slot), dir, frame));
  }
  // 운전 중이고 차 그림도 받아 둔 경우에만 사람 대신 차를 그림
  const ridingCar = e => { const c = e === me ? myCar : e.car; return c && c.drive && carOf(e.spec.id, c.slot) ? c : null; };
  function drawCarAt(id, slot, x, y, dir, moving, lift = 0) {
    const s = carSprite(id, slot, dir, moving ? Math.floor(time * 12) % 2 : 0), w = s.width;
    const thin = Math.round(Math.min(4, lift / 8));
    ctx.fillStyle = lift > 2 ? 'rgba(20,16,24,.2)' : 'rgba(20,16,24,.28)';
    ctx.fillRect(Math.round(x - w / 2) + 1 + thin, Math.round(y) - 2, w - 2 - thin * 2, 3);
    if (lift > 2) {
      // 바퀴 밑 추진 불꽃
      const wide = dir === 'left' || dir === 'right' ? 9 : 6, top = Math.round(y - lift) - 1;
      [-wide, wide].forEach((ox, i) => {
        const len = 4 + Math.floor(time * 14 + i) % 3;
        [['#7fd4ff', 4, len], ['#ffffff', 2, len - 2]].forEach(([col, fw, fh]) => { ctx.fillStyle = col; ctx.fillRect(Math.round(x + ox) - fw / 2, top, fw, fh); });
      });
    }
    ctx.drawImage(s, Math.round(x - w / 2), Math.round(y - lift) - 19);
  }
  // 세워 둔 차: 주인이 건물 안에 있어도 단지에 보임
  function parkedCars() {
    const list = Object.values(remotePlayers).filter(rp => rp.car && !rp.car.drive && isResidentOnline(rp.spec.id)).map(rp => ({ ...rp.car, id: rp.spec.id }));
    if (myCar && !myCar.drive) list.push({ ...myCar, id: me.spec.id });
    return list.filter(c => carOf(c.id, c.slot));
  }
  function drawHeadlights(list, cx, cy) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    list.forEach(e => {
      const c = ridingCar(e); if (!c) return;
      const x = e.x - cx, y = e.y - cy - 8 - liftOf(e), [dx, dy] = { right: [1, 0], left: [-1, 0], up: [0, -1], down: [0, 1] }[e.dir];
      const color = CAR_PARTS.light[normalizeCar(carOf(e.spec.id, c.slot)).light].color, n = dx ? 15 : 8;
      const gr = ctx.createLinearGradient(x + dx * n, y + dy * n, x + dx * 60, y + dy * 60);
      gr.addColorStop(0, color + '77'); gr.addColorStop(1, color + '00');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.moveTo(x + dx * n + dy * 5, y + dy * n + dx * 3); ctx.lineTo(x + dx * 60 + dy * 20, y + dy * 60 + dx * 16);
      ctx.lineTo(x + dx * 60 - dy * 20, y + dy * 60 - dx * 12); ctx.lineTo(x + dx * n - dy * 5, y + dy * n - dx * 3);
      ctx.fill();
    });
    ctx.restore();
  }

  // 찻길과 주차장에서만 달림
  const carAllowed = (x, y) => x >= 16 && x <= MW * T - 16 && y >= 217 && (y <= 253 || (y <= 284 && CAR_LOTS.some(l => x >= l.x + 11 && x <= l.x + 213)));
  function driveMove(dx, dy, dt) {
    carSpeed = Math.min(CAR_SPEED, carSpeed + 260 * dt);
    const n = Math.hypot(dx, dy), nx = me.x + dx / n * carSpeed * dt, ny = me.y + dy / n * carSpeed * dt;
    if (carAllowed(nx, me.y)) me.x = nx;
    if (carAllowed(me.x, ny)) me.y = ny;
  }
  // ---- 비행 (차체에 fly가 있는 차만) · 공중에서는 어디든 지나가고, 착륙은 찻길과 주차장에만 ----
  const FLY_SPEED = 150, FLY_HEIGHT = 34;
  let landing = null;           // 착륙할 자리로 가는 중
  const canFly = slot => { const c = carOf(me.spec.id, slot); return !!c && !!CAR_BODIES[normalizeCar(c).body].fly; };
  const isFlying = () => !!(myCar && myCar.drive && myCar.fly);
  const roadPoint = (x, y) => carAllowed(x, y) ? { x, y } : { x: Math.max(16, Math.min(MW * T - 16, x)), y: Math.max(217, Math.min(253, y)) };
  // 땅에서 떠 있는 높이. 이륙과 착륙은 부드럽게 이어짐
  const liftOf = e => { const a = e.alt || 0; return a ? FLY_HEIGHT * a * a * (3 - 2 * a) + (a === 1 ? Math.sin(time * 2.5 + Number(e.spec.id)) * 1.5 : 0) : 0; };
  function updateLift(e, c, dt) {
    const up = !!(c && c.drive && c.fly), a = e.alt || 0;
    e.alt = up ? Math.min(1, a + dt * 1.5) : Math.max(0, a - dt * 1.5);
    if (!c || !c.drive) e.alt = 0;
  }
  function flyMove(dx, dy, dt) {
    carSpeed = Math.min(FLY_SPEED, carSpeed + 220 * dt);
    const n = Math.hypot(dx, dy), step = landing ? Math.min(n, carSpeed * dt) : carSpeed * dt;
    me.x = Math.max(16, Math.min(MW * T - 16, me.x + dx / n * step));
    me.y = Math.max(60, Math.min(MH * T - 6, me.y + dy / n * step));
  }
  function takeOff() {
    if (!myCar || !myCar.drive || myCar.fly || !canFly(myCar.slot)) return;
    landing = null;
    setMyCar({ slot: myCar.slot, drive: true, fly: true });
    OLHFirebase.updatePresenceLocation(me.spec.id, 'fly');
  }
  function touchDown() {
    landing = null; carSpeed = 0;
    setMyCar({ slot: myCar.slot, drive: true });
    OLHFirebase.updatePresenceLocation(me.spec.id, 'drive');
  }
  // ---- 친구 태우기 · 운전자가 초대하고 친구가 수락하면 함께 달림 ----
  // 운전자의 ride 칸: 초대한 번호들 '16,19' / 친구의 위치 칸: 'ride:10:1' (10번 차의 1번 자리), 거절은 ride 칸에 'x10'
  let riding = null;            // 내가 탄 친구 차 { host, seat }
  let rideReply = '';
  let inviteSig = '', rideSig = '';
  const invites = new Map();    // 내가 초대한 친구 id -> { at, aboard }
  const rideField = () => myCar && myCar.drive ? [...invites.keys()].join(',') : rideReply;
  const callsMe = h => !!(h && h.ride) && h.ride.split(',').includes(me.spec.id);
  const isDriver = h => !!(h && h.base === '' && h.car && h.car.drive && isResidentOnline(h.spec.id));
  const seatOf = e => {
    if (e === me) return riding;
    const k = /^ride:(\d\d):(\d)$/.exec(e.base || '');
    return k ? { host: k[1], seat: Number(k[2]) } : null;
  };
  const ridersOf = id => [me, ...Object.values(remotePlayers)].filter(e => { const s = seatOf(e); return s && s.host === id && (e === me || isResidentOnline(e.spec.id)); }).sort((a, b) => seatOf(a).seat - seatOf(b).seat);
  const bodyOf = (id, slot) => CAR_BODIES[normalizeCar(carOf(id, slot)).body];
  const nameOf = id => `${id}번 ${getResidentById(id).name}`;
  function freeSeat(host) {
    const h = remotePlayers[host], used = ridersOf(host).filter(e => e !== me).map(e => seatOf(e).seat);
    return Array.from({ length: bodyOf(host, h.car.slot).seats }, (_, i) => i + 1).find(s => !used.includes(s)) || 0;
  }
  const nearFriends = () => Object.values(remotePlayers).filter(rp => isResidentOnline(rp.spec.id) && rp.base === '' && !(rp.car && rp.car.drive) && Math.hypot(rp.x - me.x, rp.y - me.y) <= 110);
  const inviters = () => riding ? [] : Object.values(remotePlayers).filter(h => isDriver(h) && callsMe(h) && rideReply !== 'x' + h.spec.id);

  function inviteRider(id) { invites.set(id, { at: Date.now(), aboard: false }); syncMe(); }
  function dropRider(id) { invites.delete(id); syncMe(); }
  function getIn(host) {
    const h = remotePlayers[host];
    if (area) { OLHShop.toast('건물 밖으로 나가면 탈 수 있어요.'); return; }
    if (isFlying()) { OLHShop.toast('먼저 내 차를 착륙시켜 주세요.'); return; }
    if (!isDriver(h) || !callsMe(h) || !carOf(host, h.car.slot)) { OLHShop.toast('초대가 끝났어요.'); return; }
    const seat = freeSeat(host);
    if (!seat) { OLHShop.toast('자리가 꽉 찼어요.'); return; }
    if (myCar && myCar.drive) leaveCar();
    riding = { host, seat }; rideReply = '';
    syncMe(); OLHFirebase.updatePresenceLocation(me.spec.id, 'ride');
  }
  function refuseRide(host) { rideReply = 'x' + host; syncMe(); }
  function getOff(forced) {
    const h = remotePlayers[riding.host];
    if (!forced && h && h.car && h.car.fly) { OLHShop.toast('착륙한 다음에 내릴 수 있어요.'); return; }
    const at = footBlocked(me.x, me.y) ? roadPoint(me.x, me.y) : { x: me.x, y: me.y };
    const [ox, oy] = [[0, 10], [-22, 0], [22, 0], [0, -14]].find(([a, b]) => !footBlocked(at.x + a, at.y + b)) || [0, 0];
    rideReply = 'x' + riding.host; riding = null; // 운전자가 목록에서 뺄 때까지 초대 알림이 다시 뜨지 않게
    me.x = at.x + ox; me.y = at.y + oy; me.dir = 'down';
    syncMe(); OLHFirebase.updatePresenceLocation(me.spec.id, 'world');
  }
  function rideTick() {
    // 운전자: 초대한 친구가 탔는지, 거절했는지 확인
    if (invites.size) {
      let changed = false;
      if (!(myCar && myCar.drive)) { invites.clear(); changed = true; }
      invites.forEach((v, id) => {
        const rp = remotePlayers[id], s = rp && isResidentOnline(id) && seatOf(rp), on = !!s && s.host === me.spec.id;
        const end = text => { invites.delete(id); changed = true; OLHShop.toast(text); };
        if (on) { if (!v.aboard) { v.aboard = true; OLHShop.toast(`${nameOf(id)}님이 탔어요!`); } }
        else if (v.aboard) end(`${nameOf(id)}님이 내렸어요.`);
        else if (rp && rp.ride === 'x' + me.spec.id && Date.now() - v.at > 1500) end(`${nameOf(id)}님이 다음에 탄대요.`);
        else if (Date.now() - v.at > 30000) end(`${nameOf(id)}님이 대답하지 않았어요.`);
      });
      if (changed) syncMe();
    }
    // 친구: 운전자 자리를 따라감. 운전이 끝나면 같이 내림
    if (riding) {
      const h = remotePlayers[riding.host];
      if (h) { me.x = h.x; me.y = h.y; me.dir = h.dir; }
      if (!isDriver(h) || !callsMe(h)) { getOff(true); OLHShop.toast('차에서 내렸어요.'); }
      else if (ridersOf(riding.host).some(e => e !== me && seatOf(e).seat === riding.seat && e.spec.id < me.spec.id)) {
        riding.seat = freeSeat(riding.host);
        if (riding.seat) syncMe(); else getOff(true);
      }
    } else if (rideReply && !callsMe(remotePlayers[rideReply.slice(1)])) { rideReply = ''; syncMe(); }
    const sig = inviters().map(h => h.spec.id).join() + '/' + [duels, chess].map(all => Object.keys(all).filter(h => isResidentOnline(h) && OLHFirebase.serverNow() - all[h].at < 180000).join()).join('/');
    if (sig !== inviteSig) { inviteSig = sig; renderVisitToasts(); }
    if (!$('loungeModal').hidden && $('loungeTitle').textContent === '친구 태우기' && rideSig !== rideListSig()) openRideModal();
  }
  const rideListSig = () => [nearFriends().map(f => f.spec.id), [...invites].map(([id, v]) => id + v.aboard), !!(myCar && myCar.drive)].join('/');
  function openRideModal() {
    if (!myCar || !myCar.drive || !carOf(me.spec.id, myCar.slot)) { $('loungeModal').hidden = true; return; }
    rideSig = rideListSig();
    const body = bodyOf(me.spec.id, myCar.slot), full = invites.size >= body.seats;
    const button = (text, fn, off) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.disabled = !!off; b.onclick = () => { fn(); openRideModal(); }; return b; };
    const p = document.createElement('p'); p.className = 'modal-sub';
    const ids = [...new Set([...invites.keys(), ...nearFriends().map(f => f.spec.id)])];
    p.textContent = `${body.name}에는 ${body.seats}명까지 태울 수 있어요.${body.bed ? ' 둘째부터는 짐칸에 타요.' : ''} ${ids.length ? '' : '지금은 근처에 친구가 없어요. 친구 가까이로 가 보세요.'}`;
    openLounge('친구 태우기', p, ...ids.map(id => {
      const row = document.createElement('div'), name = document.createElement('b'), v = invites.get(id);
      row.className = 'car-row'; name.textContent = nameOf(id) + (v ? v.aboard ? ' · 타는 중' : ' · 대답 기다리는 중' : '');
      row.append(name, v ? button(v.aboard ? '내려주기' : '취소', () => dropRider(id), v.aboard && myCar.fly) : button('초대하기', () => inviteRider(id), full));
      return row;
    }));
  }
  // 차 안의 얼굴과 픽업 짐칸에 탄 친구
  function drawRiders(part, e, slot, x, y, dir, lift) {
    const list = ridersOf(e.spec.id), body = bodyOf(e.spec.id, slot), left = Math.round(x - (dir === 'left' || dir === 'right' ? 16 : 10)), top = Math.round(y - lift) - 19;
    if (part === 'heads') {
      const spots = carHeadSpots(carOf(e.spec.id, slot), dir);
      [e, ...list.filter(r => !(body.bed && seatOf(r).seat > 1))].forEach((r, i) => {
        if (!spots[i]) return;
        const [hx, hy] = spots[i];
        ctx.fillStyle = r.spec.hair; ctx.fillRect(left + hx, top + hy, 4, 3);
        ctx.fillStyle = r.spec.skin; if (dir !== 'up') ctx.fillRect(left + hx + (dir === 'right' ? 1 : dir === 'left' ? 0 : 1), top + hy + 1, dir === 'down' ? 2 : 3, 2);
      });
      return;
    }
    if (!body.bed || (part === 'bedFront') !== (dir === 'up')) return;
    const back = { right: [-15, -5], left: [15, 5], down: [-6, 6], up: [-6, 6] }[dir];
    ctx.save();
    if (dir === 'up') { ctx.beginPath(); ctx.rect(left - 10, top - 20, 40, 31); ctx.clip(); } // 뒷문 아래는 가려짐
    list.filter(r => seatOf(r).seat > 1).forEach(r => drawChar(ctx, r.spec, x + back[seatOf(r).seat - 2], y - lift - (dir === 'down' ? 12 : 9), dir, false, time, r === me ? GAME.season : r.season));
    ctx.restore();
  }
  function syncMe() {
    OLHFirebase.pushMyPlayer(me.spec.id, {
      x: me.x, y: me.y, dir: me.dir, moving: false,
      season: GAME.season, say: me.say, sayAt: me.sayAt, location: myLocation(), ride: rideField(),
    }, true);
  }
  function setMyCar(next) { myCar = next; syncMe(); }

  function callCar(slot) {
    const from = area ? doorOf(villaAreaBuilding(area)) : me, taken = parkedCars().filter(c => c.id !== me.spec.id);
    const places = CAR_LOTS.flatMap(l => Array.from({ length: 8 }, (_, i) => ({ lot: l.name, x: l.x + 15 + i * 28, y: 282 })))
      .sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y));
    const at = places.find(p => !taken.some(c => Math.hypot(c.x - p.x, c.y - p.y) < 24)) || places[0];
    setMyCar({ slot, x: at.x, y: at.y, dir: 'down', drive: false });
    $('carModal').hidden = true;
    OLHShop.toast(`${at.lot} 주차장에 ${carName(me.spec.id, slot)} 도착! 노란 화살표를 찾아가세요.`);
  }
  function enterCar() {
    me.x = myCar.x; me.y = myCar.y; me.dir = myCar.dir; carSpeed = 0;
    if (!carAllowed(me.x, me.y)) { me.x = Math.max(16, Math.min(MW * T - 16, me.x)); me.y = 236; }
    setMyCar({ slot: myCar.slot, drive: true });
    OLHFirebase.updatePresenceLocation(me.spec.id, 'drive');
    if (canFly(myCar.slot)) OLHShop.toast('이 차는 날 수 있어요! F 키나 "날기" 버튼을 눌러 보세요.');
  }
  function leaveCar() {
    if (isFlying()) Object.assign(me, roadPoint(me.x, me.y));
    landing = null;
    const x = me.x, y = me.y;
    const [ox, oy] = [[0, 10], [22, 0], [-22, 0], [0, -14]].find(([a, b]) => !footBlocked(x + a, y + b)) || [0, 0];
    const parked = { slot: myCar.slot, x, y, dir: me.dir, drive: false };
    me.x = x + ox; me.y = y + oy; me.dir = 'down';
    setMyCar(parked);
    OLHFirebase.updatePresenceLocation(me.spec.id, 'world');
  }
  function carSpots() {
    if (!myCar) return [];
    const at = myCar.drive ? me : myCar, near = myCar.drive ? [0, 0, 0, 0] : [-28, -28, 28, 22];
    if (isFlying()) {
      return [{ type: 'land', rect: [me.x - 16, me.y - 19 - liftOf(me), 32, 20], stand: [me.x, me.y, me.x, me.y], label: landing ? '착륙하는 중' : '착륙하기' }];
    }
    return [{
      type: myCar.drive ? 'leave' : 'ride', rect: [at.x - 16, at.y - 19, 32, 20],
      stand: [at.x + near[0], at.y + near[1], at.x + near[2], at.y + near[3]],
      label: myCar.drive ? '차에서 내리기' : `${carName(me.spec.id, myCar.slot)} 타기`,
    }];
  }

  function openCarModal() {
    const id = me.spec.id, body = $('carBody'), cars = ['slot1', 'slot2', 'slot3'].filter(s => carOf(id, s));
    const p = document.createElement('p'); p.className = 'modal-sub';
    p.textContent = carData[id] === undefined ? '차고를 여는 중이에요.' : cars.length ? '부르면 가까운 주차장에 차가 나타나요. 찻길과 주차장에서 달릴 수 있어요. 테슬라 로드스터는 하늘도 날아요.' : '아직 만든 차가 없어요. 제작실에서 먼저 만들어 주세요.';
    const button = (text, fn, off) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.disabled = !!off; b.onclick = fn; return b; };
    const rows = cars.map(slot => {
      const row = document.createElement('div'), name = document.createElement('b'), out = myCar && myCar.slot === slot;
      row.className = 'car-row'; name.textContent = carName(id, slot);
      row.append(makeCarSprite(carOf(id, slot), 'right', 0), name, out
        ? button(myCar.drive ? '운전 중' : '돌려보내기', () => { setMyCar(null); openCarModal(); }, myCar.drive)
        : button('부르기', () => callCar(slot), myCar && myCar.drive));
      return row;
    });
    const link = document.createElement('a'); link.href = 'garage.html'; link.className = 'top-link'; link.textContent = '자동차 제작실 가기 ↗';
    body.replaceChildren(p, ...rows, link);
    $('carModal').hidden = false;
  }
  $('carBtn').addEventListener('click', () => { if (me) openCarModal(); });
  // 방이나 상점에 다녀와도 차는 세워 둔 자리에 남음
  addEventListener('pagehide', () => {
    if (!me) return;
    try {
      if (!myCar) sessionStorage.removeItem('olh_car');
      else sessionStorage.setItem('olh_car', JSON.stringify({ id: me.spec.id, slot: myCar.slot, ...(myCar.drive ? roadPoint(me.x, me.y) : { x: myCar.x, y: myCar.y }), dir: myCar.drive ? me.dir : myCar.dir }));
    } catch {}
  });

  function goArea(next, x, y, dir) {
    area = next; me.x = x; me.y = y; me.dir = dir; fade = 1;
    hoveredWindow = null; hoverTip.hidden = true;
    $('areaBadge').textContent = area ? villaAreaName(area) : '';
    $('areaBadge').hidden = !area;
    OLHFirebase.pushMyPlayer(me.spec.id, {
      x: me.x, y: me.y, dir: me.dir, moving: false,
      season: GAME.season, say: me.say, sayAt: me.sayAt, location: myLocation(), ride: rideField(),
    }, true);
    OLHFirebase.updatePresenceLocation(me.spec.id, area ? baseLocation() : 'world');
  }
  function goFloor(floor, by) {
    const next = area[0] + floor;
    let x;
    if (by === 'lift') { const L = villaLift(next); x = L.x + L.w / 2; }
    else {
      if (isLoungeArea(next)) { const S2 = villaStairs(next); goArea(next, S2.x + S2.w / 2, VILLA_IN.WALL + 12, 'down'); return; }
      // 2층에서는 올라온 쪽(왼쪽)과 내려온 쪽(오른쪽) 계단 앞에 섬
      const S = villaStairs(next), from = Number(area[1]);
      x = S.x + S.w * (floor === 2 ? (from === 1 ? .25 : .75) : .5);
    }
    goArea(next, x, VILLA_IN.WALL + 12, 'down');
  }

  function openFloorModal() {
    $('floorTitle').textContent = `${villaAreaBuilding(area).name} 엘리베이터`;
    $('floorButtons').replaceChildren(...(isLoungeArea(area) ? [2, 1] : [3, 2, 1]).map(f => {
      const b = document.createElement('button'), here = Number(area[1]) === f;
      b.type = 'button'; b.disabled = here;
      b.textContent = `${f}층 ${isLoungeArea(area) ? (f === 1 ? '카페·게임방' : '영화방·연습실') : f === 1 ? '로비' : villaFloorUnits(area[0] + f).map(id => id + '호').join(' ')}${here ? ' (지금 여기)' : ''}`;
      b.onclick = () => { $('floorModal').hidden = true; goFloor(f, 'lift'); };
      return b;
    }));
    $('floorModal').hidden = false;
  }

  function spotLabel(s) {
    if (s.type === 'mail') { const n = Object.values(dmInbox).filter(v => v && v.unread).length; return n ? `우편함 보기 (새 메시지 ${n})` : s.label; }
    if (s.type !== 'door') return s.label;
    if (s.id === me.spec.id) return '내 방 들어가기';
    const name = `${s.id}호 ${getResidentById(s.id).name}`, v = outgoingVisits[s.id];
    return v && v.status === 'accepted' ? `${name} 방 들어가기` : `${name} 방문 두드리기`;
  }
  function useSpot(s) {
    if (!s || !me) return;
    if (s.type === 'enter') {
      goArea((s.b.isLounge ? 'L' : s.b.id) + '1', VILLA_IN.W / 2, 164, 'up');
    }
    if (s.type === 'ride') {
      if (me.x >= s.stand[0] && me.x <= s.stand[2] && me.y >= s.stand[1] && me.y <= s.stand[3]) enterCar();
    }
    if (s.type === 'leave') leaveCar();
    if (s.type === 'getoff') getOff();
    if (s.type === 'land' && !landing) landing = roadPoint(me.x, me.y);
    if (s.type === 'exit') { const d = doorOf(villaAreaBuilding(area)); goArea('', d.x, d.y + 10, 'down'); }
    if (s.type === 'lift') openFloorModal();
    if (s.type === 'stairs') goFloor(s.to, 'stairs');
    if (s.type === 'desk') $('windowsBtn').click();
    if (s.type === 'cafe') openCafe();
    if (s.type === 'film') openFilm();
    if (s.type === 'play') openInstrument(s.kind);
    if (s.type === 'arcade') {
      try { sessionStorage.setItem('olh_return', JSON.stringify({ area, x: s.rect[0] + 13, y: 92 })); } catch {}
      location.href = s.page;
    }
    if (s.type === 'mail') { switchChatTab('dm'); document.querySelector('.tabs [data-tab="chat"]').click(); }
    if (s.type === 'door') {
      const mine = s.id === me.spec.id, v = outgoingVisits[s.id];
      if (!mine && !(v && v.status === 'accepted')) { openProfileModal(s.id); return; }
      // 방에서 나오면 이 문 앞으로 돌아오게 기억
      try { sessionStorage.setItem('olh_return', JSON.stringify({ area, x: s.rect[0] + 15 })); } catch {}
      location.href = mine ? 'rooms.html' : `rooms.html?owner=${encodeURIComponent(s.id)}&visit=1`;
    }
  }
  // ---- 라운지 시설: 카페, 영화방, 연습실 ----
  function sayBubble(text) {
    me.say = text; me.sayAt = OLHFirebase.serverNow();
    OLHFirebase.pushMyPlayer(me.spec.id, {
      x: me.x, y: me.y, dir: me.dir, moving: me.moving,
      season: GAME.season, say: me.say, sayAt: me.sayAt, location: myLocation(), ride: rideField(),
    }, true);
  }
  function openLounge(title, ...body) { $('loungeTitle').textContent = title; $('loungeBody').replaceChildren(...body); $('loungeModal').hidden = false; }
  function makeButtons(list, cls) {
    const box = document.createElement('div'); box.className = cls;
    box.append(...list.map(([text, fn]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.onclick = fn; return b; }));
    return box;
  }
  const note = text => { const p = document.createElement('p'); p.className = 'modal-sub'; p.textContent = text; return p; };

  function openCafe() {
    const menu = ['코코아', '딸기라떼', '초코라떼', '레모네이드', '복숭아 아이스티', '치즈케이크', '와플', '쿠키'];
    openLounge('라운지 카페', note('모두 무료예요! 주문하면 말풍선으로 보여요.'), makeButtons(menu.map(name => [name, () => { $('loungeModal').hidden = true; sayBubble(`${name} 냠냠`); }]), 'lounge-grid'));
  }

  function openFilm() {
    const c = document.createElement('canvas'), title = note('');
    c.width = 108; c.height = 38; c.className = 'film'; c.setAttribute('role', 'img');
    openLounge('영화방', c, title);
    const play = () => {
      if (!c.isConnected || $('loungeModal').hidden) return;
      const s = OLHFirebase.serverNow() / 1000, name = `지금 상영 중: ${VILLA_FILMS[villaFilmIndex(s)]}`;
      drawVillaFilm(c.getContext('2d'), 0, 0, s);
      if (title.textContent !== name) { title.textContent = name; c.setAttribute('aria-label', name); }
      requestAnimationFrame(play);
    };
    play();
  }

  // 소리는 연주하는 사람의 기기에서만 나고, 친구들에게는 말풍선으로 보임
  let audio = null, playKeys = [];
  function tone(freq, type = 'triangle', len = .7, vol = .16, to = freq, wait = 0) {
    const t = audio.currentTime + wait, o = audio.createOscillator(), v = audio.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
    v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.001, t + len);
    o.connect(v).connect(audio.destination); o.start(t); o.stop(t + len);
  }
  function noise(len, vol, cut) {
    const b = audio.createBuffer(1, audio.sampleRate * len, audio.sampleRate), d = b.getChannelData(0), s = audio.createBufferSource(), f = audio.createBiquadFilter(), v = audio.createGain();
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
    s.buffer = b; f.type = 'highpass'; f.frequency.value = cut; v.gain.value = vol; s.connect(f).connect(v).connect(audio.destination); s.start();
  }
  const SCALE = [['도', 261.63], ['레', 293.66], ['미', 329.63], ['파', 349.23], ['솔', 392], ['라', 440], ['시', 493.88], ['높은 도', 523.25]];
  const CHORDS = { C: [130.81, 164.81, 196, 261.63], G: [98, 146.83, 196, 246.94], Am: [110, 164.81, 220, 261.63], F: [87.31, 130.81, 174.61, 220], Em: [82.41, 123.47, 164.81, 196], Dm: [146.83, 220, 293.66, 349.23] };
  const INSTRUMENTS = {
    piano: { name: '피아노', keys: SCALE.map(([n, f]) => [n, () => { tone(f); tone(f * 2, 'sine', .4, .05); }]) },
    guitar: { name: '기타', keys: Object.entries(CHORDS).map(([n, fs]) => [n, () => fs.forEach((f, i) => tone(f, 'sawtooth', 1.1, .05, f, i * .03))]) },
    drum: { name: '드럼', keys: [['쿵', () => tone(150, 'sine', .3, .5, 45)], ['탁', () => { noise(.18, .35, 1200); tone(190, 'triangle', .1, .2, 120); }], ['칫', () => noise(.06, .25, 7000)], ['챙', () => noise(.9, .25, 5000)], ['둥', () => tone(220, 'sine', .35, .35, 90)]] },
    mic: { name: '노래', keys: SCALE.map(([n, f]) => [n, () => { tone(f, 'sine', .8, .18); tone(f * 1.005, 'sine', .8, .1); }]) },
  };
  function openInstrument(kind) {
    const ins = INSTRUMENTS[kind]; let told = 0;
    playKeys = ins.keys.map(([, fn]) => () => {
      try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); fn(); } catch (err) { console.warn('소리를 내지 못함:', err); }
      if (Date.now() - told > 4000) { told = Date.now(); sayBubble(`♪ ${ins.name} ${kind === 'mic' ? '부르는' : '연주'} 중`); }
    });
    openLounge(`연습실 · ${ins.name}`, note(`버튼을 누르거나 숫자 키 1~${ins.keys.length}로 연주해요. 소리는 내 기기에서만 나요.`),
      makeButtons(ins.keys.map(([n], i) => [`${i + 1} ${n}`, () => playKeys[i]()]), 'lounge-grid'));
  }
  addEventListener('keydown', e => {
    if ($('loungeModal').hidden || e.repeat || !/^[1-8]$/.test(e.key) || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target && e.target.tagName)) return;
    const title = $('loungeTitle').textContent;
    if (title.startsWith('연습실') && playKeys[e.key - 1]) { e.preventDefault(); playKeys[e.key - 1](); }
  });

  const modalOpen = () => !!document.querySelector('.modal-backdrop:not([hidden])');
  function updateSpot() {
    spot = spotsHere().find(({ stand: [x0, y0, x1, y1] }) => me.x >= x0 && me.x <= x1 && me.y >= y0 && me.y <= y1) || null;
    const btn = $('actBtn'), text = spot ? spotLabel(spot) : '';
    btn.hidden = !spot;
    btn.classList.toggle('top', me.y - camY > 115); // 캐릭터를 가리지 않게
    if (btn.dataset.text !== text) { btn.dataset.text = text; btn.textContent = text; }
    const fly = $('flyBtn');
    fly.hidden = !(myCar && myCar.drive && !myCar.fly && canFly(myCar.slot));
    fly.classList.toggle('top', btn.classList.contains('top'));
    $('rideBtn').hidden = !(myCar && myCar.drive && !myCar.fly && carOf(me.spec.id, myCar.slot));
    $('rideBtn').classList.toggle('top', btn.classList.contains('top'));
  }
  addEventListener('keydown', e => {
    const tag = e.target && e.target.tagName;
    if (!me || !spot || e.repeat || e.ctrlKey || e.metaKey || e.altKey || modalOpen() || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(tag)) return;
    if (e.code === 'KeyE' || e.code === 'Space') { e.preventDefault(); useSpot(spot); }
  });
  addEventListener('keydown', e => {
    if (!me || e.code !== 'KeyF' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || modalOpen() || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target && e.target.tagName)) return;
    if (isFlying()) useSpot(spot); else takeOff();
  });
  addEventListener('keydown', e => {
    if (!me || $('rideBtn').hidden || e.code !== 'KeyR' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || modalOpen() || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target && e.target.tagName)) return;
    openRideModal();
  });
  $('rideBtn').addEventListener('click', () => { openRideModal(); $('rideBtn').blur(); });
  $('flyBtn').addEventListener('click', () => { takeOff(); $('flyBtn').blur(); });
  $('actBtn').addEventListener('click', () => { useSpot(spot); $('actBtn').blur(); });

  function renderInterior() {
    camX = 0; camY = 0;
    const night = getWorldTimeInfo().darkness > 0.5;
    drawVillaInterior(ctx, area, { night, now: OLHFirebase.serverNow() / 1000, meId: me.spec.id, isLit: isRoomLightOn, isOnline: isResidentOnline, unread: Object.values(dmInbox).some(v => v && v.unread) });
    const list = villaInteriorProps(area).map(p => ({ y: p.solid[1] + p.solid[3], draw: () => drawVillaInteriorProp(ctx, p, area, time) }));
    list.push({ y: me.y, entity: me, kind: 'me' });
    Object.values(remotePlayers).forEach(rp => {
      if (isResidentOnline(rp.spec.id) && sameArea(rp)) list.push({ y: rp.y, entity: rp, kind: 'remote' });
      else removeLabelEls(rp);
    });
    Object.values(offlineNpcs).forEach(removeLabelEls);
    list.sort((a, b) => a.y - b.y).forEach(({ draw, entity, kind }) => {
      if (draw) { draw(); return; }
      const moving = kind === 'remote' ? entity.renderMoving : entity.moving;
      drawPet(ctx, entity.spec.id, entity.x, entity.y, entity.dir, moving, 1);
      drawChar(ctx, entity.spec, entity.x, entity.y, entity.dir, moving, time, kind === 'remote' ? entity.season : GAME.season);
      placeLabels(entity, entity.x, entity.y, kind);
    });
  }

  // ---- 이동 + 충돌 (발 위치 기준) ----
  const footBlocked = (x, y, ignoreDecor) =>
    (!ignoreDecor && plazaBoxBlocked(plaza.items, x - 4, y - 3, x + 4, y)) ||
    villaBoxBlocked(x - 4, y - 3, x + 4, y) ||
    solid(Math.floor((x - 4) / T), Math.floor((y - 3) / T)) ||
    solid(Math.floor((x + 4) / T), Math.floor((y - 3) / T)) ||
    solid(Math.floor((x - 4) / T), Math.floor(y / T)) ||
    solid(Math.floor((x + 4) / T), Math.floor(y / T));
  function tryMove(p, dx, dy) {
    const nx = p.x + dx;
    const ny = p.y + dy;
    if (area && p === me) {
      const wall = (x, y) => villaInteriorBlocked(area, x - 4, y - 3, x + 4, y);
      if (!wall(nx, p.y)) p.x = nx;
      if (!wall(p.x, ny)) p.y = ny;
      return;
    }
    // 서 있는 자리에 새 장식이 놓여도 갇히지 않고 빠져나올 수 있게 함
    const inDecor = plazaBoxBlocked(plaza.items, p.x - 4, p.y - 3, p.x + 4, p.y);
    const hit = (x, y) => footBlocked(x, y, inDecor);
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
    if (kind !== 'npc') {
      const ride = ridingCar(entity), label = `${entity.spec.id} ${entity.spec.name}${ride ? ` · ${carName(entity.spec.id, ride.slot)}` : ''}`;
      if (entity.nameEl.textContent !== label) entity.nameEl.textContent = label;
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
      if (landing && (!isFlying() || Math.hypot(landing.x - me.x, landing.y - me.y) < 0.5)) { if (isFlying()) touchDown(); landing = null; }
      const dx = landing ? landing.x - me.x : riding ? 0 : (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      const dy = landing ? landing.y - me.y : riding ? 0 : (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
      updateLift(me, myCar, dt);
      me.moving = !!(dx || dy);
      if (me.moving) {
        const n = Math.hypot(dx, dy), driving = myCar && myCar.drive;
        if (isFlying()) flyMove(dx, dy, dt);
        else if (driving) driveMove(dx, dy, dt);
        else tryMove(me, (dx / n) * GAME.SPEED * dt, (dy / n) * GAME.SPEED * dt);
        me.dir = driving && Math.abs(dx) > 0.5 ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : dy < 0 ? 'up' : dx > 0 ? 'right' : 'left';
        // 현관은 걸어서 바로 드나듦
        updateSpot();
        if (spot && spot.type === 'enter' && dy < 0 && me.y < spot.stand[1] + 5) useSpot(spot);
        else if (spot && spot.type === 'exit' && dy > 0 && me.y > VILLA_IN.H - 5) useSpot(spot);
        OLHFirebase.pushMyPlayer(me.spec.id, {
          x: me.x, y: me.y, dir: me.dir, moving: true,
          season: GAME.season, say: me.say, sayAt: me.sayAt, location: myLocation(), ride: rideField(),
        });
      } else if (wasMoving) {
        carSpeed = 0;
        // 멈춘 순간 즉시 1회 동기화
        OLHFirebase.pushMyPlayer(me.spec.id, {
          x: me.x, y: me.y, dir: me.dir, moving: false,
          season: GAME.season, say: me.say, sayAt: me.sayAt, location: myLocation(), ride: rideField(),
        }, true);
      }
      wasMoving = me.moving;

      // 원격 온라인 플레이어 부드러운 보간 이동
      Object.values(remotePlayers).forEach(rp => {
        const dist = Math.hypot(rp.tx - rp.x, rp.ty - rp.y);
        if (dist > 64 || rp.jump) {
          rp.jump = false;
          rp.x = rp.tx;
          rp.y = rp.ty;
        } else if (dist > 0.25) {
          const factor = Math.min(1, dt * 12);
          rp.x += (rp.tx - rp.x) * factor;
          rp.y += (rp.ty - rp.y) * factor;
        }
        rp.renderMoving = rp.moving || dist > 1.2;
        updateLift(rp, rp.car, dt);
      });

      // 선택적 오프라인 NPC 미리보기
      if (showOfflineNpc && !area) {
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

      rideTick();
      updateSpot();
      if (area) renderInterior(); else renderWorld();
      if (fade > 0) { ctx.fillStyle = `rgba(20,14,10,${fade})`; ctx.fillRect(0, 0, GAME.W, GAME.H); fade -= dt * 3; }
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

    const cx = Math.round(camX), cy = Math.round(camY), night = timeInfo.darkness > 0.5;
    ctx.drawImage(groundLayer, -cx, -cy);

    // 렌더링 대상 수집: 본인 + 실제 접속 중인 온라인 플레이어 + (켜져 있을 때만) 오프라인 NPC
    const drawList = riding ? [] : [{ entity: me, kind: 'me' }];

    Object.values(remotePlayers).forEach(rp => {
      if (isResidentOnline(rp.spec.id) && sameArea(rp)) {
        drawList.push({ entity: rp, kind: 'remote' });
      } else if (!(seatOf(rp) && isResidentOnline(rp.spec.id) && isDriver(seatOf(rp).host === me.spec.id ? { ...me, base: area ? 'in' : '', car: myCar } : remotePlayers[seatOf(rp).host]))) {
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

    drawList.forEach(d => { d.y = d.entity.y + (d.entity.alt > 0.1 ? 10000 : 0); }); // 나는 차는 맨 위에
    const walkers = drawList.slice();
    parkedCars().forEach(c => drawList.push({ y: c.y, draw: () => {
      drawCarAt(c.id, c.slot, c.x - cx, c.y - cy, c.dir, false);
      if (c.id !== me.spec.id) return;
      // 내 차 위치 표시
      const ax = Math.round(c.x - cx), ay = Math.round(c.y - cy) - 28 + Math.round(Math.sin(time * 4) * 2);
      [['#2a211c', 5, -1, 6], ['#f2c230', 4, 0, 4]].forEach(([col, w, o, h]) => { ctx.fillStyle = col; for (let i = 0; i < h; i++) ctx.fillRect(ax - Math.max(1, w - i), ay + o + i, Math.max(1, w - i) * 2, 1); });
    } }));
    BUILDINGS.forEach(b => drawList.push({ y: (b.y + b.h) * T, draw: () => drawBuilding(b, cx, cy, night) }));
    VILLA_PROPS.forEach(p => drawList.push({ y: villaPropFootY(p), draw: () => drawProp(p, cx, cy, night) }));
    plaza.items.forEach(it => drawList.push({ y: PLAZA_ITEMS[it.type].flat ? -1 : plazaFootY(it), draw: () => drawPlazaDecor(it, cx, cy, night) }));
    const coins = activeCoins();
    if (!isFlying() && !(riding && liftOf(remotePlayers[riding.host]))) pickCoins(coins);
    coins.forEach(c => drawList.push({ y: c.y, draw: () => drawCoin(ctx, c.x - cx, c.y - cy + Math.round(Math.sin(time * 3 + c.i)), time + c.i) }));
    drawList.sort((a, b) => a.y - b.y);

    drawList.forEach(({ entity, kind, draw }) => {
      if (draw) { draw(); return; }
      const sx = entity.x - camX;
      const sy = entity.y - camY;
      const ride = kind !== 'npc' && ridingCar(entity);
      if (ride) {
        const lift = liftOf(entity);
        drawRiders('bedBack', entity, ride.slot, sx, sy, entity.dir, lift);
        drawCarAt(entity.spec.id, ride.slot, sx, sy, entity.dir, !lift && (kind === 'remote' ? entity.renderMoving : entity.moving), lift);
        placeLabels(entity, sx, sy - lift + (lift > 2 ? 6 : 0), kind); // 불꽃이 이름표에 가리지 않게
        drawRiders('heads', entity, ride.slot, sx, sy, entity.dir, lift);
        drawRiders('bedFront', entity, ride.slot, sx, sy, entity.dir, lift);
        ridersOf(entity.spec.id).forEach((r, i) => placeLabels(r, sx, sy - lift + (lift > 2 ? 6 : 0) + Math.max(7, 14 / S) * (i + 1), r === me ? 'me' : 'remote'));
        return;
      }
      ctx.save();
      if (kind === 'npc') ctx.globalAlpha = 0.52;
      const movingFlag = kind === 'remote' ? entity.renderMoving : entity.moving;
      const seasonOverride = kind === 'remote' ? entity.season : GAME.season;
      drawPet(ctx, entity.spec.id, sx, sy, entity.dir, movingFlag, kind === 'npc' ? 0.52 : 1);
      drawChar(ctx, entity.spec, sx, sy, entity.dir, movingFlag, time, seasonOverride);
      ctx.restore();
      placeLabels(entity, sx, sy, kind);
    });

    drawLighting(cx, cy, timeInfo);
    if (night) drawHeadlights(walkers.map(w => w.entity), cx, cy);
    drawPlazaSeason(ctx, plaza.season, time, GAME.W, GAME.H, cx, cy, night);
  }

  // ---- 캔버스 클릭 & 호버: 창문(24개) 및 캐릭터 선택 ----
  function canvasToWorld(e) {
    const rect = cv.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * GAME.W;
    const sy = ((e.clientY - rect.top) / rect.height) * GAME.H;
    return { sx, sy, wx: sx + camX, wy: sy + camY };
  }

  const hitTestSpot = (wx, wy) => spotsHere().find(({ rect: [x, y, w, h] }) => wx >= x && wx < x + w && wy >= y && wy < y + h) || null;

  function hitTestWindow(wx, wy) {
    if (area) return null;
    return VILLA_WINDOWS.find(w => wx >= w.x - 2 && wx < w.x + w.w + 2 && wy >= w.y - 2 && wy < w.y + w.h + 7) || null;
  }

  function hitTestPlayer(wx, wy) {
    const candidates = Object.values(remotePlayers).filter(rp => isResidentOnline(rp.spec.id) && sameArea(rp));
    if (showOfflineNpc && !area) {
      Object.values(offlineNpcs).forEach(n => {
        if (n.spec.id !== me.spec.id && !isResidentOnline(n.spec.id)) candidates.push(n);
      });
    }
    for (const p of candidates) {
      if (Math.abs(wx - p.x) <= (p.car && ridingCar(p) ? 16 : 9) && wy >= p.y - 22 - liftOf(p) && wy <= p.y + 4 - liftOf(p)) {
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
      hoverTip.textContent = `${win.buildingName} ${win.floor}층 ${r.id}호 ${r.name} · ${onStr} · ${lightStr}`;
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
    const s = hitTestSpot(wx, wy);
    if (s) {
      hoverTip.textContent = spotLabel(s);
      hoverTip.style.left = `${Math.max(50, Math.min(GAME.W - 50, sx)) * S}px`;
      hoverTip.style.top = `${Math.max(22, sy) * S}px`;
      hoverTip.hidden = false;
      cv.style.cursor = 'pointer';
      return;
    }
    const parked = area ? null : parkedCars().find(c => Math.abs(wx - c.x) <= 16 && wy >= c.y - 19 && wy <= c.y);
    if (parked) {
      hoverTip.textContent = `${getResidentById(parked.id).name}의 ${carName(parked.id, parked.slot)}`;
      hoverTip.style.left = `${sx * S}px`;
      hoverTip.style.top = `${sy * S}px`;
      hoverTip.hidden = false;
      cv.style.cursor = 'default';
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
      return;
    }
    // 건물 안은 눌러서 바로, 월드의 현관은 가까이 있을 때만
    const s = hitTestSpot(wx, wy);
    if (s && (area || s === spot)) useSpot(s);
    else if (s && s.type === 'ride') OLHShop.toast('차 옆으로 걸어가면 탈 수 있어요.');
    else if (s) OLHShop.toast('현관 앞으로 걸어가면 들어갈 수 있어요.');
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
      ? `현재 위치: ${locationName(pInfo && pInfo.location)}`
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

      const windowBtn = document.createElement('button');
      windowBtn.className = 'btn-secondary';
      windowBtn.textContent = '🪟 내 창문 꾸미기';
      windowBtn.onclick = () => { location.href = 'window.html'; };

      actions.append(lightBtn, editBtn, windowBtn, roomBtn);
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

  // ---- A·B·C동 24개 창문 한눈에 보기 모달 ----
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

  // ---- 상단 펼침 메뉴 ----
  const menus = [...document.querySelectorAll('.menu')];
  const showMenu = open => menus.forEach(m => {
    const on = m === open;
    m.querySelector('.menu-list').hidden = !on; m.firstElementChild.setAttribute('aria-expanded', on);
  });
  menus.forEach(m => m.firstElementChild.addEventListener('click', () => showMenu(m.querySelector('.menu-list').hidden ? m : null)));
  document.addEventListener('click', e => { if (!e.target.closest('.menu') || e.target.closest('.menu-list')) showMenu(null); });
  document.addEventListener('keydown', e => {
    const m = e.key === 'Escape' && menus.find(x => !x.querySelector('.menu-list').hidden);
    if (m) { showMenu(null); m.firstElementChild.focus(); }
  });

  // ---- 접속 중 안내 · 오래 걸리면 이유와 다시 시도 버튼을 보여 줌 ----
  let entered = false, offTimer = 0;
  const loading = (text, hint, retry) => { if (entered) return; $('loadingText').textContent = text; $('loadingHint').textContent = hint; $('loadingRetry').hidden = !retry; };
  $('loadingRetry').onclick = () => location.reload();
  const slowTimers = [
    setTimeout(() => loading('조금만 더 기다려 주세요', '인터넷이 느려서 평소보다 오래 걸리고 있어요. 멈춘 게 아니에요!'), 7000),
    setTimeout(() => loading('아직 연결하지 못했어요', '와이파이나 데이터가 켜져 있는지 확인하고 다시 시도해 주세요.', true), 20000),
  ];
  function onConnection(ok) {
    clearTimeout(offTimer);
    if (ok) {
      $('reconnect').hidden = true;
      if (entered) return;
      entered = true; slowTimers.forEach(clearTimeout); $('loading').hidden = true;
      let seen = true;
      try { seen = localStorage.getItem('olh_guide_' + me.spec.id) === '1'; } catch {}
      if (!seen) openGuide();
    } else if (entered) offTimer = setTimeout(() => { $('reconnect').hidden = false; }, 2500);
  }

  // ---- 첫 접속 가이드 (메뉴에서 다시 볼 수 있음) ----
  function openGuide() {
    const touch = matchMedia('(pointer: coarse)').matches || innerWidth <= 860, list = document.createElement('div'), go = document.createElement('button');
    list.className = 'guide';
    (touch
      ? [[['▲ ◀ ▼ ▶'], '걷기', '화면 아래 방향 버튼을 누르고 있어요.'], [['노란 버튼'], '문, 엘리베이터, 차', '가까이 가면 화면에 노란 버튼이 나와요.'], [['톡 누르기'], '친구 만나기', '창문이나 친구를 누르면 프로필이 열려요.'], [['위쪽 버튼'], '꾸미기와 메뉴', '방, 창문, 자동차를 꾸밀 수 있어요.']]
      : [[['W', 'A', 'S', 'D'], '걷기', '방향키로도 걸을 수 있어요.'], [['E'], '문, 엘리베이터, 차', '가까이 가면 노란 버튼이 나와요. 눌러도 돼요.'], [['클릭'], '친구 만나기', '창문이나 친구를 누르면 프로필이 열려요.'], [['위쪽 버튼'], '꾸미기와 메뉴', '방, 창문, 자동차를 꾸밀 수 있어요.']]
    ).forEach(([ks, title, text]) => {
      const row = document.createElement('div'), b = document.createElement('b'), d = document.createElement('span'), s = document.createElement('small');
      b.append(...ks.map(k => { const e = document.createElement('kbd'); e.textContent = k; return e; }));
      d.textContent = title; s.textContent = text; d.append(s); row.append(b, d); list.append(row);
    });
    go.type = 'button'; go.className = 'guide-start'; go.textContent = '알겠어요!';
    go.onclick = () => { $('loungeModal').hidden = true; };
    openLounge('우리 집에 온 걸 환영해요!', list, note('떨어진 코인을 주우면 상점에서 꾸미기 아이템을 살 수 있어요. 이 안내는 메뉴의 "조작법 보기"에서 다시 볼 수 있어요.'), go);
    try { localStorage.setItem('olh_guide_' + me.spec.id, '1'); } catch {}
  }
  $('guideBtn').addEventListener('click', () => { if (me) openGuide(); });

  // ---- 방 방문 알림 토스트 ----
  let duels = {}, chess = {};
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

    // 차에 타라는 초대, 오목·체스 대결 신청
    const card = (text, ...buttons) => {
      const box = document.createElement('div'), txt = document.createElement('div'), acts = document.createElement('div');
      box.className = 'visit-toast'; txt.textContent = text; acts.className = 'visit-toast-actions';
      acts.append(...buttons.map(([label, cls, fn]) => { const b = document.createElement('button'); b.className = cls; b.textContent = label; b.onclick = fn; return b; }));
      box.append(txt, acts); area.append(box);
    };
    if (me) inviters().forEach(h => card(`🚗 ${nameOf(h.spec.id)}님이 차에 타래요!`, ['탈래요', 'btn-success', () => getIn(h.spec.id)], ['괜찮아요', 'btn-danger', () => refuseRide(h.spec.id)]));
    if (me) [[duels, 'omok', '⚫', '오목 대결', '오목을'], [chess, 'chess', '♞', '체스 대결', '체스를']].forEach(([all, page, icon, title, obj]) => Object.entries(all).forEach(([host, d]) => {
      if (!d || !getResidentById(host) || !getResidentById(d.guest)) return;
      const go = () => { location.href = `${page}.html?host=${host}`; };
      if (d.state === 'wait' && d.guest === me.spec.id && isResidentOnline(host) && OLHFirebase.serverNow() - d.at < 180000) {
        card(`${icon} ${nameOf(host)}님이 ${title}을 신청했어요!`, ['대결하기 ↗', 'btn-success', go], ['거절', 'btn-danger', () => OLHFirebase.setDuel(host, null, page === 'chess' ? 'chess' : 'duels')]);
      }
      if (d.state === 'play' && (host === me.spec.id || d.guest === me.spec.id)) card(`${icon} ${nameOf(host === me.spec.id ? d.guest : host)}님과 ${obj} 두는 중이에요.`, ['이어서 하기 ↗', 'btn-success', go]);
    }));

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
    $('adminSummary').textContent = `총 ${RESIDENTS.length}명 중 온라인 ${onlineIds.length}명 · 오프라인 ${RESIDENTS.length - onlineIds.length}명`;

    const tbody = $('adminResidentBody');
    tbody.innerHTML = '';
    RESIDENTS.forEach(r => {
      const b = getResidentBuilding(r.id);
      const p = presenceMap[r.id] || {};
      const online = p.online === true;
      const lit = isRoomLightOn(r.id);
      const tr = document.createElement('tr');
      const loc = !online ? '-' : locationName(p.location);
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
        season: GAME.season, say: me.say, sayAt: me.sayAt, location: myLocation(), ride: rideField(),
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

  $('plazaBtn').addEventListener('click', () => { location.href = 'plaza.html'; });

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
        season: GAME.season, say: me.say, sayAt: me.sayAt, location: myLocation(), ride: rideField(),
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
    const isMobile = matchMedia('(max-width:860px),(max-height:540px)').matches, pd = getComputedStyle(st);
    const aw = Math.max(160, st.clientWidth - parseFloat(pd.paddingLeft) - parseFloat(pd.paddingRight) - 8);
    const ah = Math.max(120, st.clientHeight - parseFloat(pd.paddingTop) - parseFloat(pd.paddingBottom) - (isMobile ? 8 : 24));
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
  // 손가락으로 누르는 기기면 화면 너비와 상관없이 방향키를 보여 줌
  const touchOn = () => { document.documentElement.classList.add('touch'); dispatchEvent(new Event('resize')); };
  if (matchMedia('(pointer: coarse)').matches) touchOn();
  else addEventListener('touchstart', touchOn, { once: true, passive: true });

  // ---- Firebase 인증 확인 및 실시간 구독 시작 ----
  function startOnlineWorld(resident, adminFlag) {
    isAdmin = !!adminFlag;
    loading('단지에 들어가고 있어요', '친구들을 불러오는 중이에요.');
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

    // 방에서 나왔으면 들어갔던 문 앞에서 시작
    let back = null;
    try { back = JSON.parse(sessionStorage.getItem('olh_return')); sessionStorage.removeItem('olh_return'); } catch {}
    const backY = back && Number(back.y) || VILLA_IN.WALL + 14;
    if (back && isVillaArea(back.area) && !villaInteriorBlocked(back.area, back.x - 4, backY - 3, back.x + 4, backY)) {
      area = back.area; me.x = back.x; me.y = backY;
      $('areaBadge').textContent = villaAreaName(area); $('areaBadge').hidden = false;
    }

    try {
      const c = JSON.parse(sessionStorage.getItem('olh_car'));
      if (c && c.id === resident.id && /^slot[1-3]$/.test(c.slot) && carAllowed(c.x, c.y)) myCar = { slot: c.slot, x: c.x, y: c.y, dir: /^(up|down|left|right)$/.test(c.dir) ? c.dir : 'down', drive: false };
    } catch {}
    watchCarsOf(resident.id);

    // 1. 실시간 접속 상태 (onDisconnect + 자동 재연결)
    OLHFirebase.startPresence(resident.id, area ? baseLocation() : 'world', connected => {
      isConnected = connected;
      onConnection(connected);
      updateConnectionStatusText();
      if (connected && me) {
        OLHFirebase.pushMyPlayer(me.spec.id, {
          x: me.x, y: me.y, dir: me.dir, moving: me.moving,
          season: GAME.season, say: me.say, sayAt: me.sayAt, location: myLocation(), ride: rideField(),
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
            ride: String(p.ride || ''),
          };
          applyLocation(remotePlayers[id], p.location);
        } else {
          const rp = remotePlayers[id];
          rp.tx = Number(p.x) || rp.tx;
          rp.ty = Number(p.y) || rp.ty;
          rp.dir = p.dir || rp.dir;
          rp.moving = !!p.moving;
          rp.season = p.season || rp.season;
          rp.say = p.say || '';
          rp.sayAt = Number(p.sayAt || 0);
          rp.ride = String(p.ride || '');
          applyLocation(rp, p.location);
        }
      });
    }));

    // 4. 방 데이터(불빛 포함) 구독
    unsubscribers.push(OLHFirebase.watchAllRooms(roomsData => {
      roomsMap = roomsData || {};
      updateLightButton();
      renderFriendList();
    }));

    // 창문 꾸미기 실시간 반영 (새 보안 규칙 게시 전에는 기본 창문으로 표시)
    unsubscribers.push(OLHFirebase.watchAllWindowDecor(data => {
      windowDecor = data || {};
      decorVersion++;
    }));

    // 광장 장식 실시간 반영
    unsubscribers.push(OLHFirebase.watchPlaza(data => { plaza = normalizePlaza(data); }));

    // 코인 지갑과 입금 알림 (새 보안 규칙 게시 전에는 코인이 보이지 않음)
    unsubscribers.push(OLHShop.watchWallet(resident.id, w => {
      wallet = w;
      $('coinLink').textContent = `🪙 ${w.balance || 0} 상점 ↗`;
    }));
    unsubscribers.push(OLHShop.autoClaim(resident.id));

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

    // 오목 대결 신청 구독 (새 보안 규칙 게시 전에는 알림이 오지 않음)
    unsubscribers.push(OLHFirebase.watchDuels(d => { duels = d; renderVisitToasts(); }, () => {}));
    unsubscribers.push(OLHFirebase.watchDuels(d => { chess = d; renderVisitToasts(); }, () => {}, 'chess'));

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
    loading('게임을 불러오지 못했어요', '인터넷 연결을 확인하고 다시 시도해 주세요.', true);
    alert(err.message);
  }

  requestAnimationFrame(frame);
})();
