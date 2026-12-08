(() => {
  'use strict';

  const residents = [...RESIDENTS]
    .filter(r => !['01', '20'].includes(r.id))
    .sort((a, b) => Number(a.id) - Number(b.id));

  const $ = id => document.getElementById(id);
  const select = $('residentSelect');
  const roomEl = $('room');
  const catalog = $('catalog');
  const customCatalog = $('customCatalog');

  const ROOM_KEY = 'olh_personal_rooms_v2';
  const CUSTOM_KEY = 'olh_custom_furniture_v1';
  const palette = ['#1f2933','#ffffff','#f4d8b5','#8b5a3c','#bd8256','#d9ad78','#4f6d5a','#8ca58b','#9eb9ca','#547b9b','#d8a6a6','#bd8dba','#e7c65a','#59534c','#a7a7a7','#2d2634'];
  const furniture = [
    ['bed','침대'],['desk','책상'],['chair','의자'],['shelf','책장'],
    ['sofa','소파'],['plant','화분'],['lamp','스탠드'],['rug','러그'],
    ['piano','피아노'],['guitar','기타'],['pet','반려동물'],['poster','포스터'],
    ['tv','TV'],['table','테이블'],['beanbag','빈백'],['toy','인형'],
    ['partition','나무 칸막이'],['lowPartition','낮은 파티션'],['door','문'],
  ];
  const wallColors = ['#e9d5b9','#d9e2dc','#d8d0e8','#ead0ce','#c9d9e5','#e8dfb8'];
  const floorColors = ['#c99b70','#b88b66','#d8c4a3','#9eaa91','#b7a4c4','#d5d0c5'];

  const params = new URLSearchParams(location.search);
  const requestedOwnerId = normalizeResidentId(params.get('owner') || '');
  const isVisitParam = params.get('visit') === '1';

  let myResident = null;
  let targetResident = null;
  let canEdit = false;
  let roomData = { items: [], wall: wallColors[0], floor: floorColors[0], lightOn: false };
  let customItems = [];
  let selected = 'bed';
  let selectedTile = null;
  let erase = false;
  let wallIndex = 0;
  let floorIndex = 0;
  let dirty = false;

  // 도트 가구 제작기 상태
  let drawColor = palette[3];
  let drawTool = 'pencil';
  let painting = false;
  let draft = Array(256).fill(null);

  const unsubs = [];

  function rotateCanvas(src, rotation) {
    const rot = ((rotation || 0) % 4 + 4) % 4;
    if (!rot) return src;
    const out = document.createElement('canvas');
    out.width = 16;
    out.height = 16;
    const og = out.getContext('2d');
    og.imageSmoothingEnabled = false;
    og.translate(8, 8);
    og.rotate(rot * Math.PI / 2);
    og.drawImage(src, -8, -8);
    return out;
  }

  function spriteFor(type, rotation = 0) {
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 16;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    const rect = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    const wood = '#8b5a3c', light = '#d9ad78', dark = '#493326', cream = '#f4d8b5', green = '#4f6d5a', blue = '#547b9b', pink = '#d8a6a6';
    switch (type) {
      case 'bed': rect(1,1,14,14,dark);rect(2,2,12,12,wood);rect(3,3,10,4,cream);rect(3,8,10,5,blue);rect(3,8,4,3,'#9eb9ca');rect(8,8,5,3,'#9eb9ca');rect(2,14,2,1,dark);rect(12,14,2,1,dark);break;
      case 'desk': rect(2,3,12,8,wood);rect(3,4,10,6,light);rect(3,11,2,4,dark);rect(11,11,2,4,dark);rect(5,5,6,3,blue);rect(7,8,2,1,dark);break;
      case 'chair': rect(4,2,8,6,wood);rect(3,8,10,4,light);rect(4,12,2,3,dark);rect(10,12,2,3,dark);break;
      case 'shelf': rect(2,1,12,14,dark);rect(3,2,10,12,wood);rect(3,5,10,1,light);rect(3,9,10,1,light);rect(4,3,2,2,blue);rect(7,3,3,2,pink);rect(4,6,3,2,green);rect(8,6,4,2,cream);rect(4,10,2,3,blue);rect(7,10,3,3,pink);break;
      case 'sofa': rect(1,4,14,9,dark);rect(2,5,12,7,pink);rect(2,5,3,7,'#bd8dba');rect(11,5,3,7,'#bd8dba');rect(6,6,4,5,'#f4d8b5');rect(3,13,2,1,dark);rect(11,13,2,1,dark);break;
      case 'plant': rect(5,10,6,4,wood);rect(4,9,8,2,light);rect(7,4,2,6,green);rect(4,5,4,4,green);rect(8,3,4,5,'#8ca58b');rect(6,2,3,3,green);break;
      case 'lamp': rect(7,8,2,6,dark);rect(5,13,6,1,dark);rect(4,3,8,5,'#e7c65a');rect(6,1,4,2,'#fff2b3');rect(5,8,6,1,light);break;
      case 'rug': rect(1,3,14,10,'#9b7653');rect(2,4,12,8,'#d9ad78');rect(4,6,8,4,'#e9d5b9');rect(6,7,4,2,'#bd8dba');break;
      case 'piano': rect(1,4,14,9,dark);rect(2,5,12,7,'#1f2933');rect(3,6,10,4,'#ffffff');for(let x=4;x<13;x+=2)rect(x,6,1,3,dark);rect(3,11,10,1,light);break;
      case 'guitar': rect(6,2,4,7,wood);rect(4,6,8,7,light);rect(5,7,6,5,wood);rect(7,8,2,2,dark);rect(7,1,2,4,dark);rect(7,1,1,12,'#f4d8b5');break;
      case 'pet': rect(4,8,8,5,cream);rect(3,6,3,4,cream);rect(10,6,3,4,cream);rect(5,5,2,2,dark);rect(10,5,2,2,dark);rect(6,9,1,1,dark);rect(9,9,1,1,dark);break;
      case 'poster': rect(2,1,12,14,dark);rect(3,2,10,12,cream);rect(5,4,6,6,blue);rect(6,5,4,4,'#e7c65a');rect(4,11,8,1,wood);break;
      case 'tv': rect(1,3,14,10,dark);rect(3,5,10,6,blue);rect(7,13,2,2,dark);rect(5,14,6,1,wood);break;
      case 'table': rect(2,4,12,6,wood);rect(3,5,10,4,light);rect(4,10,2,4,dark);rect(10,10,2,4,dark);break;
      case 'beanbag': rect(3,5,10,8,pink);rect(4,3,8,3,'#bd8dba');rect(5,12,6,2,'#bd8dba');break;
      case 'toy': rect(4,5,8,8,pink);rect(3,3,3,4,pink);rect(10,3,3,4,pink);rect(5,7,1,1,dark);rect(10,7,1,1,dark);rect(7,9,2,1,dark);break;
      // 공간을 나누는 가구: 기본 방향은 가로, 회전 버튼으로 세로 배치 가능
      case 'partition': rect(1,6,14,4,dark);rect(2,7,12,2,wood);rect(3,5,1,8,light);rect(7,5,1,8,light);rect(11,5,1,8,light);break;
      case 'lowPartition': rect(1,8,14,5,dark);rect(2,9,12,3,wood);rect(4,8,2,1,light);rect(10,8,2,1,light);break;
      case 'door': rect(2,2,12,12,dark);rect(3,3,10,11,wood);rect(5,5,6,9,light);rect(6,6,4,7,wood);rect(9,9,1,1,cream);break;
      default: rect(3,3,10,10,wood);rect(4,4,8,8,light);
    }
    return rotateCanvas(c, rotation);
  }

  function customSprite(item, rotation = 0) {
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 16;
    const g = c.getContext('2d');
    const im = g.createImageData(16, 16);
    const pix = item.pixels || {};
    for (let i = 0; i < 256; i++) {
      const col = pix[i];
      if (!col || typeof col !== 'string' || !/^#[0-9a-f]{6}$/i.test(col)) continue;
      const n = parseInt(col.slice(1), 16);
      const o = i * 4;
      im.data.set([(n >> 16) & 255, (n >> 8) & 255, n & 255, 255], o);
    }
    g.putImageData(im, 0, 0);
    return rotateCanvas(c, rotation);
  }

  function getSprite(type, rotation = 0) {
    if (String(type).startsWith('custom:')) {
      const id = String(type).slice(7);
      const item = customItems.find(x => x.id === id);
      return item ? customSprite(item, rotation) : spriteFor('toy', rotation);
    }
    return spriteFor(type, rotation);
  }

  function drawCanvas(ctx, src) {
    ctx.clearRect(0, 0, src.width, src.height);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(src, 0, 0);
  }

  function addCatalogButton(parent, type, name, customItem = null) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'item';
    b.dataset.item = type;
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 16;
    c.className = 'catalog-sprite';
    drawCanvas(c.getContext('2d'), customItem ? customSprite(customItem, 0) : spriteFor(type, 0));
    const span = document.createElement('span');
    span.textContent = name;
    b.append(c, span);
    b.addEventListener('click', () => {
      if (!canEdit) return;
      selected = type;
      selectedTile = null;
      erase = false;
      syncTools();
    });
    parent.append(b);
  }

  function buildCatalog() {
    catalog.innerHTML = '';
    furniture.forEach(([id, name]) => addCatalogButton(catalog, id, name));
    customCatalog.innerHTML = '';
    if (!customItems.length) {
      const p = document.createElement('p');
      p.className = 'muted';
      p.style.gridColumn = '1 / -1';
      p.textContent = '아직 만든 도트 가구가 없어요.';
      customCatalog.append(p);
    } else {
      customItems.forEach(item => addCatalogButton(customCatalog, 'custom:' + item.id, item.name, item));
    }
    syncTools();
  }

  function buildGrid() {
    roomEl.innerHTML = '';
    for (let y = 0; y < 12; y++) {
      for (let x = 0; x < 16; x++) {
        const cell = document.createElement('div');
        cell.className = 'tile' + (y === 0 ? ' wall' : '');
        cell.dataset.x = x;
        cell.dataset.y = y;
        cell.addEventListener('click', () => tapCell(cell));
        roomEl.append(cell);
      }
    }
  }

  const cellIndex = (x, y) => y * 16 + x;

  function tapCell(cell) {
    if (!canEdit) return;
    const x = +cell.dataset.x;
    const y = +cell.dataset.y;
    const idx = cellIndex(x, y);
    const items = roomData.items || (roomData.items = []);

    if (erase) {
      roomData.items = items.filter(o => o.pos !== idx);
      selectedTile = null;
      renderRoom();
      markDirty();
      return;
    }

    const existing = items.find(o => o.pos === idx);
    if (existing) {
      selectedTile = existing;
      selected = existing.type;
      syncTools();
      renderRoom();
      return;
    }

    if (selectedTile) {
      selectedTile.pos = idx;
      selectedTile = null;
    } else {
      items.push({ type: selected, pos: idx, rotation: 0 });
    }
    renderRoom();
    markDirty();
  }

  function renderOwnerAvatar() {
    if (!targetResident) return;
    const av = $('ownerAvatarCanvas');
    const g = av.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, 16, 20);
    g.drawImage(makeSprite(targetResident, 'down', 0), 0, 0);
  }

  function renderRoom() {
    if (!targetResident) return;
    const b = getResidentBuilding(targetResident.id);
    $('residentName').textContent = `${targetResident.id}번 ${targetResident.name}`;
    $('roomId').textContent = `${b ? b.name : ''} · ROOM ${targetResident.id}`;
    $('roomTitle').textContent = `${targetResident.id}번 방 · ${targetResident.name}`;
    $('ownerSub').textContent = canEdit ? '내 개인 생활 공간 (편집 가능)' : '친구 방 방문 중 (구경 전용)';
    renderOwnerAvatar();

    roomEl.style.setProperty('--wall', roomData.wall || wallColors[0]);
    roomEl.style.setProperty('--floor', roomData.floor || floorColors[0]);
    roomEl.classList.toggle('readonly', !canEdit);
    roomEl.classList.toggle('light-off', !roomData.lightOn);

    $('lightBtn').textContent = roomData.lightOn ? '💡 방 불빛: 켜짐' : '🌙 방 불빛: 꺼짐';

    const items = Array.isArray(roomData.items) ? roomData.items : [];
    [...roomEl.children].forEach((cell, idx) => {
      cell.className = 'tile' + (Math.floor(idx / 16) === 0 ? ' wall' : '');
      cell.innerHTML = '';
      const item = items.find(o => o.pos === idx);
      if (item) {
        const c = document.createElement('canvas');
        c.width = 16;
        c.height = 16;
        c.className = 'furn-sprite';
        drawCanvas(c.getContext('2d'), getSprite(item.type, item.rotation || 0));
        cell.append(c);
        cell.classList.add('occupied');
        if (canEdit && item === selectedTile) cell.classList.add('selected');
      }
    });

    $('objectCount').textContent = `배치된 가구 ${items.length}개`;
  }

  function syncTools() {
    document.querySelectorAll('.item').forEach(b => b.classList.toggle('active', !erase && b.dataset.item === selected));
    $('eraseBtn').classList.toggle('active', erase);
  }

  function markDirty() {
    dirty = true;
    $('saveState').textContent = '● 저장되지 않은 변경사항';
  }

  async function saveToFirebase() {
    if (!canEdit || !myResident) return;
    $('saveBtn').disabled = true;
    $('saveState').textContent = '● Firebase 저장 중...';
    try {
      await OLHFirebase.saveRoom(myResident.id, roomData);
      dirty = false;
      $('saveState').textContent = '● Firebase 저장 완료';
    } catch (err) {
      $('saveState').textContent = '● 저장 실패';
      alert('방을 저장하지 못했어요: ' + err.message);
    } finally {
      $('saveBtn').disabled = false;
    }
  }

  // ---- 도트 가구 제작기 (16×16) ----
  const pc = $('pixelCanvas');
  const pg = pc.getContext('2d');
  pg.imageSmoothingEnabled = false;

  function drawDraft() {
    pg.clearRect(0, 0, 16, 16);
    draft.forEach((col, i) => {
      if (col) {
        pg.fillStyle = col;
        pg.fillRect(i % 16, Math.floor(i / 16), 1, 1);
      }
    });
    pg.strokeStyle = 'rgba(30,35,30,.22)';
    pg.lineWidth = 0.035;
    for (let i = 0; i <= 16; i++) {
      pg.beginPath(); pg.moveTo(i, 0); pg.lineTo(i, 16); pg.stroke();
      pg.beginPath(); pg.moveTo(0, i); pg.lineTo(16, i); pg.stroke();
    }
  }

  function pixelAt(e) {
    if (!canEdit) return;
    const r = pc.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width) * 16);
    const y = Math.floor(((e.clientY - r.top) / r.height) * 16);
    if (x < 0 || x > 15 || y < 0 || y > 15) return;
    draft[y * 16 + x] = drawTool === 'eraser' ? null : drawColor;
    drawDraft();
  }

  pc.addEventListener('pointerdown', e => { painting = true; pc.setPointerCapture(e.pointerId); pixelAt(e); });
  pc.addEventListener('pointermove', e => { if (painting) pixelAt(e); });
  pc.addEventListener('pointerup', () => { painting = false; });
  pc.addEventListener('pointercancel', () => { painting = false; });

  function buildPalette() {
    const root = $('pixelPalette');
    root.innerHTML = '';
    palette.forEach(col => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'swatch' + (col === drawColor ? ' selected' : '');
      b.style.background = col;
      b.title = col;
      b.addEventListener('click', () => {
        drawColor = col;
        $('pixelColor').value = col;
        buildPalette();
      });
      root.append(b);
    });
  }

  $('pencilBtn').addEventListener('click', () => { drawTool = 'pencil'; $('pencilBtn').classList.add('active'); $('eraserPixelBtn').classList.remove('active'); });
  $('eraserPixelBtn').addEventListener('click', () => { drawTool = 'eraser'; $('eraserPixelBtn').classList.add('active'); $('pencilBtn').classList.remove('active'); });
  $('clearPixelBtn').addEventListener('click', () => { draft = Array(256).fill(null); drawDraft(); });
  $('pixelColor').addEventListener('input', e => { drawColor = e.target.value; buildPalette(); });

  $('makeFurnitureBtn').addEventListener('click', async () => {
    if (!canEdit || !myResident) return;
    const name = $('customName').value.trim().slice(0, 16) || `가구 ${customItems.length + 1}`;
    if (!draft.some(Boolean)) {
      alert('먼저 캔버스에 도트를 그려 주세요.');
      return;
    }
    const pixelsObj = {};
    draft.forEach((c, idx) => { if (c) pixelsObj[idx] = c; });
    const item = {
      id: 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      name,
      pixels: pixelsObj,
    };
    try {
      await OLHFirebase.saveCustomFurniture(myResident.id, item);
      selected = 'custom:' + item.id;
      $('saveState').textContent = '● 커스텀 가구가 Firebase에 저장되었어요';
    } catch (err) {
      alert('커스텀 가구 저장 실패: ' + err.message);
    }
  });

  // ---- 방 편집 툴바 이벤트 ----
  $('eraseBtn').addEventListener('click', () => { if (!canEdit) return; erase = !erase; selectedTile = null; syncTools(); });
  $('clearBtn').addEventListener('click', () => {
    if (!canEdit) return;
    if (confirm(`${targetResident.name}의 방에 놓인 가구를 모두 치울까요?`)) {
      roomData.items = [];
      selectedTile = null;
      renderRoom();
      markDirty();
    }
  });
  $('saveBtn').addEventListener('click', saveToFirebase);
  $('lightBtn').addEventListener('click', async () => {
    if (!canEdit || !myResident) return;
    roomData.lightOn = !roomData.lightOn;
    renderRoom();
    try {
      await OLHFirebase.setRoomLight(myResident.id, roomData.lightOn);
      $('saveState').textContent = roomData.lightOn ? '● 방 불빛 켜짐 (저장됨)' : '● 방 불빛 꺼짐 (저장됨)';
    } catch (err) {
      alert('불빛 저장 실패: ' + err.message);
    }
  });
  $('wallBtn').addEventListener('click', () => {
    if (!canEdit) return;
    wallIndex = (wallIndex + 1) % wallColors.length;
    roomData.wall = wallColors[wallIndex];
    renderRoom();
    markDirty();
  });
  $('floorBtn').addEventListener('click', () => {
    if (!canEdit) return;
    floorIndex = (floorIndex + 1) % floorColors.length;
    roomData.floor = floorColors[floorIndex];
    renderRoom();
    markDirty();
  });
  $('rotateBtn').addEventListener('click', () => {
    if (!canEdit || !selectedTile) return;
    selectedTile.rotation = ((selectedTile.rotation || 0) + 1) % 4;
    renderRoom();
    markDirty();
  });
  $('deleteBtn').addEventListener('click', () => {
    if (!canEdit || !selectedTile) return;
    roomData.items = (roomData.items || []).filter(x => x !== selectedTile);
    selectedTile = null;
    renderRoom();
    markDirty();
  });

  // 기존 localStorage 방/가구 데이터 가져오기 (업그레이드 사용자 배려)
  $('importLocalBtn').addEventListener('click', async () => {
    if (!canEdit || !myResident) return;
    try {
      const oldRooms = JSON.parse(localStorage.getItem(ROOM_KEY) || localStorage.getItem('olh_personal_rooms_v1') || '{}');
      const oldCustom = JSON.parse(localStorage.getItem(CUSTOM_KEY) || '[]');
      const mine = oldRooms[myResident.id];
      if (!mine && (!Array.isArray(oldCustom) || !oldCustom.length)) {
        alert('이 브라우저에 저장된 이전 방 데이터가 없어요.');
        return;
      }
      if (!confirm('이전 브라우저에 저장해 둔 내 방 배치와 커스텀 가구를 불러올까요?')) return;
      if (Array.isArray(oldCustom)) {
        for (const it of oldCustom) {
          if (!it || !it.id || !it.pixels) continue;
          const pixelsObj = {};
          it.pixels.forEach((c, idx) => { if (c) pixelsObj[idx] = c; });
          await OLHFirebase.saveCustomFurniture(myResident.id, { id: it.id, name: it.name || '가구', pixels: pixelsObj });
        }
      }
      if (mine) {
        roomData.wall = mine.wall || wallColors[0];
        roomData.floor = mine.floor || floorColors[0];
        roomData.items = Array.isArray(mine.items) ? mine.items : [];
        renderRoom();
        await saveToFirebase();
      }
      alert('기존 방 데이터를 Firebase로 불러왔어요!');
    } catch (e) {
      alert('로컬 데이터를 읽는 중 오류가 발생했어요: ' + e.message);
    }
  });

  $('logoutBtn').addEventListener('click', () => {
    if (confirm('로그아웃할까요?')) OLHFirebase.logout('index.html');
  });

  $('leaveVisitBtn').addEventListener('click', async () => {
    if (!canEdit && myResident && targetResident) {
      await OLHFirebase.cancelVisitRequest(targetResident.id, myResident.id).catch(() => {});
    }
    location.href = 'game.html';
  });

  // ---- 방 안 대화 (주인 + 수락된 방문자) ----
  function renderRoomChat(msgs, err) {
    const log = $('roomChatLog');
    log.innerHTML = '';
    if (err) {
      log.innerHTML = '<div class="rc-msg sys">방 안 대화 권한을 확인하는 중 오류가 발생했어요.</div>';
      return;
    }
    if (!msgs.length) {
      log.innerHTML = '<div class="rc-msg sys">방 안에서 나누는 대화 공간이에요.</div>';
      return;
    }
    msgs.forEach(m => {
      const box = document.createElement('div');
      box.className = 'rc-msg' + (myResident && m.senderId === myResident.id ? ' me' : '');
      const head = document.createElement('small');
      head.textContent = `${m.senderId}번 ${m.senderName} · ${formatTimeKo(m.createdAt)}`;
      const body = document.createElement('div');
      body.textContent = m.text;
      box.append(head, body);
      log.append(box);
    });
    log.scrollTop = log.scrollHeight;
  }

  $('roomChatForm').addEventListener('submit', async e => {
    e.preventDefault();
    if (!myResident || !targetResident) return;
    const inp = $('roomChatInput');
    const text = inp.value.trim();
    if (!text) return;
    inp.value = '';
    try {
      await OLHFirebase.sendRoomChat(targetResident.id, myResident, text);
    } catch (err) {
      alert(err.message || '방 안 메시지를 보내지 못했어요.');
    }
  });

  // ---- 내 방에서 들어오는 방문 요청 알림 처리 ----
  function renderIncomingRoomToasts(reqs) {
    const area = $('roomToastArea');
    area.innerHTML = '';
    const acceptedGuests = reqs.filter(v => v.status === 'accepted');
    $('roomVisitorsInfo').textContent = acceptedGuests.length
      ? `방문자 ${acceptedGuests.map(g => g.guestName).join(', ')}`
      : '';

    reqs.filter(v => v.status === 'pending').forEach(v => {
      const card = document.createElement('div');
      card.className = 'room-toast';
      const txt = document.createElement('div');
      txt.textContent = `🔔 ${v.guestId}번 ${v.guestName}님이 내 방 방문을 요청했어요!`;
      const btns = document.createElement('div');
      btns.className = 'room-toast-btns';

      const acc = document.createElement('button');
      acc.style.background = '#cde8b5';
      acc.textContent = '수락';
      acc.onclick = () => OLHFirebase.respondVisitRequest(myResident.id, v.guestId, 'accepted');

      const rej = document.createElement('button');
      rej.style.background = '#f2c9c4';
      rej.textContent = '거절';
      rej.onclick = () => OLHFirebase.respondVisitRequest(myResident.id, v.guestId, 'rejected');

      btns.append(acc, rej);
      card.append(txt, btns);
      area.append(card);
    });
  }

  // ---- 초기화 ----
  residents.forEach(r => {
    const o = document.createElement('option');
    o.value = r.id;
    o.textContent = `${r.id}번 · ${r.name}`;
    select.append(o);
  });
  buildGrid();
  buildPalette();
  drawDraft();

  function setupRoomSession(resident) {
    myResident = resident;
    const isVisitingOther = isVisitParam && requestedOwnerId && requestedOwnerId !== resident.id;
    targetResident = isVisitingOther ? getResidentById(requestedOwnerId) : resident;
    canEdit = targetResident.id === resident.id;

    select.value = targetResident.id;
    select.disabled = true; // 다른 주민의 방을 임의로 편집할 수 없도록 보호 (보안 규칙도 동일)

    // 실시간 위치 & 도트 반영
    OLHFirebase.startPresence(resident.id, `room:${targetResident.id}`);
    unsubs.push(OLHFirebase.watchAllPixelEdits(edits => {
      setRemotePixelEdits(edits || {});
      renderOwnerAvatar();
    }));

    if (canEdit) {
      $('visitBanner').hidden = true;
      $('editOnlyControls').hidden = false;
      $('visitNoticeBox').hidden = true;
      $('editActions').hidden = false;
      $('modeLabel').textContent = 'OWNER EDIT MODE (FIREBASE SYNC)';
      $('roomSub').textContent = '16 × 12 타일 · 탑뷰 · 픽셀 가구 편집';
      $('saveState').textContent = '● 내 방 동기화됨';

      unsubs.push(OLHFirebase.watchIncomingVisitRequests(resident.id, renderIncomingRoomToasts));
      subscribeTargetRoom(resident.id);
    } else {
      // 친구 방 방문 모드: 반드시 수락(accepted) 상태인지 실시간 검증!
      $('editOnlyControls').hidden = true;
      $('visitNoticeBox').hidden = false;
      $('editActions').hidden = true;
      $('sidebarHeading').textContent = '친구 방 방문 중';
      $('sidebarDesc').textContent = '방 주인의 허락을 받아 구경 모드(읽기 전용)로 입장했어요.';
      $('studioSubtitle').textContent = 'FRIEND ROOM VISIT';
      $('modeLabel').textContent = 'VISITOR READ-ONLY MODE';
      $('roomSub').textContent = '방문자는 방을 구경하고 대화할 수 있지만 가구를 수정할 수 없어요.';
      $('visitBanner').hidden = false;
      $('visitBannerText').textContent = `🚪 ${targetResident.id}번 ${targetResident.name}님의 방을 방문 중이에요 (구경 전용)`;
      $('saveState').textContent = '● 구경 전용 모드';

      let subscribed = false;
      unsubs.push(OLHFirebase.watchVisitPermission(targetResident.id, resident.id, req => {
        if (!req || req.status !== 'accepted') {
          alert(`${targetResident.name}님의 방 방문 권한이 없거나 방문이 종료되었어요. 메인 월드로 이동합니다.`);
          location.replace('game.html');
          return;
        }
        if (!subscribed) {
          subscribed = true;
          subscribeTargetRoom(targetResident.id);
        }
      }));
    }
  }

  function subscribeTargetRoom(ownerId) {
    unsubs.push(OLHFirebase.watchCustomFurniture(ownerId, items => {
      customItems = items || [];
      buildCatalog();
      renderRoom();
    }));

    unsubs.push(OLHFirebase.watchRoom(ownerId, remote => {
      if (canEdit && dirty) return; // 편집 중인 로컬 변경을 덮어쓰지 않음
      roomData = remote ? {
        wall: remote.wall || wallColors[0],
        floor: remote.floor || floorColors[0],
        lightOn: remote.lightOn === true,
        items: Array.isArray(remote.items) ? remote.items : [],
      } : {
        wall: wallColors[0],
        floor: floorColors[0],
        lightOn: false,
        items: [],
      };
      wallIndex = Math.max(0, wallColors.indexOf(roomData.wall));
      floorIndex = Math.max(0, floorColors.indexOf(roomData.floor));
      renderRoom();
    }));

    unsubs.push(OLHFirebase.watchRoomChat(ownerId, 60, renderRoomChat));
  }

  try {
    OLHFirebase.watchAuthState(state => {
      if (!state.authenticated || !state.resident) {
        location.replace('index.html');
        return;
      }
      if (!myResident) {
        setupRoomSession(state.resident);
      }
    });
  } catch (err) {
    $('saveState').textContent = '● Firebase 오류';
    alert(err.message);
  }
})();
