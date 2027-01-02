// ===== 빌라 내부 (A·B·C동 1층 로비, 2·3층 복도 / 라운지 L1 카페·게임방, L2 영화방·연습실) =====
// 층 하나가 화면 하나(320x180). 구역 이름은 'A1', 'B3'처럼 동 + 층이고, 친구에게는 'villa:A1'로 전달됩니다.
const VILLA_IN = { W: 320, H: 180, WALL: 66 };
const VILLA_DOOR_X = [18, 70, 122, 174]; // 복도의 방문 4개
const isVillaArea = a => /^([ABC][123]|L[12])$/.test(a || '');
const villaAreaOf = loc => { const m = /^villa:([ABC][123]|L[12])$/.exec(loc || ''); return m ? m[1] : ''; };
const isLoungeArea = a => a[0] === 'L';
const villaTheme = a => VILLA_THEME[isLoungeArea(a) ? 'LOUNGE' : a[0]];
const villaAreaName = a => isLoungeArea(a) ? `라운지 ${a[1]}층` : `${a[0]}동 ${a[1]}층${a[1] === '1' ? ' 로비' : ''}`;
const villaAreaBuilding = a => BUILDINGS.find(b => b.id === (isLoungeArea(a) ? 'LOUNGE' : a[0]));
// 창문 위치와 같게: 앞 4명 3층, 뒤 4명 2층
const villaFloorUnits = a => a[1] === '1' || isLoungeArea(a) ? [] : villaAreaBuilding(a).residents.slice(a[1] === '3' ? 0 : 4).slice(0, 4);
const villaLift = a => isLoungeArea(a) ? { x: 130, w: 34 } : a[1] === '1' ? { x: 194, w: 34 } : { x: 216, w: 34 };
const villaStairs = a => isLoungeArea(a) ? { x: 180, w: 38 } : a[1] === '1' ? { x: 246, w: 58 } : { x: 262, w: 48 };

function villaInteriorProps(a) {
  if (a === 'L1') return [
    { type: 'cafe', x: 58, y: 94, solid: [24, 80, 68, 14] },
    { type: 'table', x: 34, y: 136, solid: [21, 129, 26, 7] }, { type: 'stool', x: 14, y: 138, solid: [9, 133, 10, 5] }, { type: 'stool', x: 54, y: 138, solid: [49, 133, 10, 5] },
    { type: 'table', x: 94, y: 156, solid: [81, 149, 26, 7] }, { type: 'stool', x: 74, y: 158, solid: [69, 153, 10, 5] }, { type: 'stool', x: 114, y: 158, solid: [109, 153, 10, 5] },
    { type: 'plant', x: 12, y: 172, solid: [6, 167, 12, 5] },
    ...[240, 270, 300].map((x, i) => ({ type: 'arcade', n: i, x, y: 82, solid: [x - 11, 70, 22, 12] })),
    { type: 'sofa', x: 272, y: 156, solid: [248, 146, 48, 10] },
  ];
  if (a === 'L2') return [
    ...[104, 128, 152].flatMap(y => [26, 50, 82, 106].map(x => ({ type: 'seat', x, y, solid: [x - 9, y - 7, 18, 7] }))),
    { type: 'piano', x: 250, y: 92, solid: [232, 78, 36, 14] },
    { type: 'drum', x: 298, y: 98, solid: [282, 86, 32, 12] },
    { type: 'guitar', x: 246, y: 142, solid: [241, 137, 10, 5] },
    { type: 'mic', x: 286, y: 146, solid: [283, 142, 6, 4] },
  ];
  if (a[1] === '1') return [
    { type: 'desk', x: 130, y: 94, solid: [96, 80, 68, 14] },
    { type: 'sofa', x: 42, y: 140, solid: [18, 130, 48, 10] },
    { type: 'table', x: 42, y: 160, solid: [29, 153, 26, 7] },
    { type: 'plant', x: 12, y: 84, solid: [6, 79, 12, 5] },
    { type: 'plant', x: 311, y: 84, solid: [306, 79, 10, 5] },
    { type: 'vending', x: 292, y: 140, solid: [278, 130, 28, 10] },
    { type: 'plant', x: 262, y: 140, solid: [256, 135, 12, 5] },
  ];
  return [
    { type: 'bench', x: 85, y: 166, solid: [67, 158, 36, 8] },
    { type: 'bench', x: 205, y: 166, solid: [187, 158, 36, 8] },
    { type: 'plant', x: 145, y: 168, solid: [139, 163, 12, 5] },
    { type: 'plant', x: 12, y: 168, solid: [6, 163, 12, 5] },
    { type: 'plant', x: 308, y: 168, solid: [302, 163, 12, 5] },
  ];
}

function villaInteriorBlocked(a, x0, y0, x1, y1) {
  if (x0 < 4 || x1 > VILLA_IN.W - 4 || y0 < VILLA_IN.WALL + 2 || y1 > VILLA_IN.H - 3) return true;
  return villaInteriorProps(a).some(({ solid: [x, y, w, h] }) => x0 < x + w && x1 > x && y0 < y + h && y1 > y);
}

// 쓸 수 있는 곳. rect: 누를 수 있는 그림 영역, stand: 가까이 섰다고 보는 발 위치 [x0, y0, x1, y1]
function villaHotspots(a) {
  const floor = Number(a[1]), L = villaLift(a), S = villaStairs(a), W = VILLA_IN.WALL;
  const list = [{ type: 'lift', rect: [L.x, 16, L.w, W - 16], stand: [L.x - 2, W, L.x + L.w + 2, W + 22], label: '엘리베이터 타기' }];
  const stair = (to, x, w) => list.push({ type: 'stairs', to, rect: [x, 14, w, W - 14], stand: [x, W, x + w, W + 22], label: `계단으로 ${to}층 가기` });
  if (floor === 1) stair(2, S.x, S.w);
  if (floor === 2 && isLoungeArea(a)) stair(1, S.x, S.w);
  else if (floor === 2) { stair(1, S.x, S.w / 2); stair(3, S.x + S.w / 2, S.w / 2); }
  if (floor === 3) stair(2, S.x, S.w);
  if (a === 'L1') {
    list.push({ type: 'cafe', rect: [20, 14, 78, 80], stand: [20, 92, 96, 112], label: '음료 주문하기' });
    [[240, 'arcade.html', '코인 받기 하기'], [270, 'rhythm.html', '리듬 게임 하기'], [300, 'omok.html', '오목·체스 대결하기']].forEach(([x, page, label]) => list.push({ type: 'arcade', page, rect: [x - 13, 36, 26, 46], stand: [x - 15, 80, x + 15, 104], label }));
    list.push({ type: 'exit', rect: [136, 166, 48, 14], stand: [132, 160, 188, 180], label: '밖으로 나가기' });
  }
  if (a === 'L2') {
    list.push({ type: 'film', rect: [10, 6, 112, 46], stand: [4, W, 122, 180], label: '영화 크게 보기' });
    list.push({ type: 'play', kind: 'piano', rect: [230, 60, 40, 32], stand: [228, 90, 272, 112], label: '피아노 치기' });
    list.push({ type: 'play', kind: 'drum', rect: [280, 64, 36, 34], stand: [276, 96, 318, 116], label: '드럼 치기' });
    list.push({ type: 'play', kind: 'guitar', rect: [236, 112, 20, 30], stand: [230, 130, 264, 160], label: '기타 치기' });
    list.push({ type: 'play', kind: 'mic', rect: [278, 116, 16, 30], stand: [270, 134, 304, 164], label: '노래하기' });
  }
  if (floor === 1 && !isLoungeArea(a)) {
    list.push({ type: 'mail', rect: [22, 20, 62, 38], stand: [18, W, 90, W + 20], label: '우편함 보기' });
    list.push({ type: 'desk', rect: [96, 60, 68, 34], stand: [92, 92, 168, 110], label: '입주민 안내 보기' });
    list.push({ type: 'exit', rect: [136, 166, 48, 14], stand: [132, 160, 188, 180], label: '밖으로 나가기' });
  }
  villaFloorUnits(a).forEach((id, i) => list.push({ type: 'door', id, rect: [VILLA_DOOR_X[i], 18, 30, W - 18], stand: [VILLA_DOOR_X[i] - 4, W, VILLA_DOOR_X[i] + 34, W + 22], label: `${id}호` }));
  return list;
}

// 영화방 스크린: 서버 시간으로 돌아가서 모두 같은 장면을 봄 (20초씩 3편)
const VILLA_FILMS = ['우주 여행', '밤의 드라이브', '바닷속 산책'];
const villaFilmIndex = s => Math.floor(s / 20) % VILLA_FILMS.length;
function drawVillaFilm(g, x0, y0, s) {
  const W = 108, H = 38, R = (x, y, w, h, c) => {
    const l = Math.max(0, Math.round(x)), r = Math.min(W, Math.round(x + w)), t = Math.max(0, Math.round(y)), b = Math.min(H, Math.round(y + h));
    if (r > l && b > t) { g.fillStyle = c; g.fillRect(x0 + l, y0 + t, r - l, b - t); }
  };
  const mod = (v, m) => ((v % m) + m) % m, k = villaFilmIndex(s), t = s % 20;
  if (k === 0) {
    R(0, 0, W, H, '#141A33'); for (let i = 0; i < 26; i++) R(mod(i * 37 - t * (4 + i % 3 * 5), W), i * 17 % H, 1, 1, i % 3 ? '#8FA3D9' : '#FFFFFF');
    const px = mod(120 - t * 7, 150) - 20; R(px + 2, 20, 16, 16, '#E0703A'); R(px, 23, 20, 10, '#E0703A'); R(px + 3, 22, 6, 3, '#F2A65A'); R(px - 5, 28, 30, 2, '#F2D9A0');
    const y = 14 + Math.sin(t * 2) * 4; R(44, y, 18, 8, '#E6E9ED'); R(62, y + 2, 4, 4, '#E5484D'); R(54, y + 2, 4, 3, '#7FD4FF'); R(42, y - 3, 5, 4, '#E5484D'); R(42, y + 7, 5, 4, '#E5484D'); R(34 - Math.floor(t * 8) % 2 * 3, y + 2, 10, 4, '#F2C230');
  } else if (k === 1) {
    R(0, 0, W, H, '#2B2550'); R(0, 20, W, 8, '#4A3A78'); R(84, 4, 8, 8, '#FFF3B0');
    for (let i = 0; i < 9; i++) { const h = 8 + i * 7 % 12, x = mod(i * 16 - t * 6, 144) - 18; R(x, 28 - h, 13, h, '#1C1838'); for (let j = 0; j < 3; j++) R(x + 2 + j * 4, 30 - h + (i + j) % 3 * 3, 2, 2, '#FFD86B'); }
    R(0, 28, W, 10, '#3A3F4D'); for (let i = 0; i < 6; i++) R(mod(i * 24 - t * 40, 144) - 12, 32, 10, 1, '#F2D36B');
    const b = Math.floor(t * 6) % 2; R(42, 22 - b, 24, 7, '#E5484D'); R(47, 17 - b, 13, 5, '#E5484D'); R(49, 18 - b, 4, 4, '#A9D8EA'); R(55, 18 - b, 4, 4, '#A9D8EA'); R(45, 28, 5, 4, '#17171D'); R(58, 28, 5, 4, '#17171D'); R(66, 24 - b, 14, 2, '#FFF0A0');
  } else {
    R(0, 0, W, H, '#1F6E9C'); R(0, 0, W, 10, '#2F8DBF'); R(0, 32, W, 6, '#E3C27A');
    for (let i = 0; i < 7; i++) { const s2 = Math.round(Math.sin(t * 2 + i)); R(6 + i * 16, 24, 2, 9, '#3F8A42'); R(6 + i * 16 + s2, 19, 2, 6, '#5E9F4D'); }
    [['#F2853D', 9, 8], ['#F2C230', 6, 16], ['#F08BB4', 11, 22]].forEach(([c, v, y], i) => { const x = mod(t * v + i * 45, 130) - 14, d = y + Math.sin(t * 3 + i) * 2; R(x, d, 9, 5, c); R(x - 3, d - 1, 3, 7, c); R(x + 6, d + 1, 1, 1, '#000000'); });
    for (let i = 0; i < 6; i++) R(14 + i * 17, mod(36 - t * 6 - i * 9, H), 2, 2, '#BFE4F2');
  }
}

function drawLoungeRoom(g, a, st, R) {
  const { W, H, WALL } = VILLA_IN, dark = '#3E2B1F';
  if (a === 'L1') {
    // 바닥: 왼쪽 카페 나무, 가운데 길, 오른쪽 게임방 카펫
    for (let y = WALL; y < H; y += 8) { R(0, y, 124, 8, '#C99B70'); R(0, y, 124, 1, '#B5875D'); for (let x = y / 8 % 2 ? 10 : 34; x < 124; x += 48) R(x, y, 1, 8, '#B5875D'); }
    for (let y = WALL; y < H; y += 16) for (let x = 124; x < 224; x += 16) R(x, y, Math.min(16, 224 - x), 16, ((x - 124) + (y - WALL)) / 16 % 2 ? '#EADFCB' : '#F6EEDF');
    R(224, WALL, W - 224, H - WALL, '#3A3560'); for (let i = 0; i < 30; i++) { const n = i / 5 | 0; R(230 + i % 5 * 18 + n % 2 * 8, WALL + 8 + n * 18, 3, 3, ['#6FF5C8', '#F08BB4', '#F2C230'][(i + n) % 3]); }
    R(124, WALL, 2, H - WALL, '#8A5A3B'); R(222, WALL, 2, H - WALL, '#1E1B38');
    // 카페 메뉴판과 선반
    R(18, 10, 52, 30, dark); R(19, 11, 50, 28, '#2F4A3A'); for (let i = 0; i < 4; i++) { R(24, 16 + i * 5, 20 - i % 2 * 5, 2, '#FFF3CF'); R(54, 16 + i * 5, 8, 2, '#F2C230'); }
    R(76, 28, 38, 3, dark); [['#E5484D', 78], ['#F7F6EC', 86], ['#4A86D9', 94], ['#7DBB4B', 102]].forEach(([c, x]) => { R(x, 20, 6, 8, dark); R(x + 1, 21, 4, 7, c); });
    // 게임방 벽과 네온 패드
    R(224, 6, W - 224, WALL - 6, '#2B2750'); R(224, WALL - 4, W - 224, 4, '#6FF5C8');
    R(256, 12, 30, 14, '#F08BB4'); R(258, 14, 26, 10, '#2B2750'); R(262, 18, 6, 2, '#6FF5C8'); R(264, 16, 2, 6, '#6FF5C8'); R(275, 19, 2, 2, '#F2C230'); R(279, 16, 2, 2, '#E5484D');
  } else {
    R(0, WALL, 124, H - WALL, '#4A2A3E'); for (let y = WALL + 8; y < H; y += 16) for (let x = 6; x < 120; x += 16) R(x + y / 8 % 2 * 8, y, 2, 2, '#6B3F58');
    for (let y = WALL; y < H; y += 16) for (let x = 124; x < 224; x += 16) R(x, y, Math.min(16, 224 - x), 16, ((x - 124) + (y - WALL)) / 16 % 2 ? '#EADFCB' : '#F6EEDF');
    for (let y = WALL; y < H; y += 8) { R(226, y, W - 226, 8, '#B98258'); R(226, y, W - 226, 1, '#A06C45'); }
    R(124, WALL, 2, H - WALL, dark); R(222, WALL, 4, H - WALL, '#8A5A3B');
    R(232, 104, 82, 60, '#7A3B4A'); R(235, 107, 76, 54, '#9C4F60');
    // 영화방 벽, 커튼, 스크린
    R(0, 6, 126, WALL - 6, '#3A2132'); R(4, 4, 122, 50, dark); R(8, 7, 112, 42, '#111111'); drawVillaFilm(g, 10, 9, st.now || 0);
    [[4, 6], [116, 6]].forEach(([x, w]) => { R(x, 4, w, 56, '#A3323F'); R(x + 2, 4, 1, 56, '#7E2430'); });
    // 연습실 방음벽, 음표, 스피커
    R(226, 6, W - 226, WALL - 10, '#6B7A8F'); for (let y = 8; y < 58; y += 10) for (let x = 228; x < 318; x += 10) { R(x, y, 8, 8, '#7F8EA3'); R(x, y, 8, 2, '#94A3B8'); }
    [[238, '#FFF3CF'], [262, '#F2C230']].forEach(([x, c]) => { R(x, 16, 2, 12, c); R(x + 8, 14, 2, 12, c); R(x, 14, 10, 3, c); R(x - 3, 26, 5, 4, c); R(x + 5, 24, 5, 4, c); });
    R(286, 14, 22, 30, dark); R(288, 16, 18, 26, '#24242C'); R(293, 19, 8, 8, '#8C929E'); R(295, 21, 4, 4, '#24242C'); R(291, 30, 12, 10, '#8C929E'); R(294, 32, 6, 6, '#24242C');
  }
}

function drawVillaInterior(g, a, st) {
  const c = villaTheme(a), lounge = isLoungeArea(a), floor = a[1], { W, H, WALL } = VILLA_IN;
  const R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const wall = mix(c.lite, '#FFFFFF', .55), low = mix(c.wall, '#FFFFFF', .2), dark = '#3E2B1F';

  // 바닥
  if (floor === '1') {
    for (let y = WALL; y < H; y += 16) for (let x = 0; x < W; x += 16) { R(x, y, 16, 16, (x + y - WALL) / 16 % 2 ? '#EADFCB' : '#F6EEDF'); R(x + 2, y + 2, 3, 1, '#FFFAF0'); }
    R(132, 98, 56, H - 98, c.dark); R(135, 101, 50, H - 101, c.awning); R(138, 104, 44, H - 104, mix(c.awning, '#FFFFFF', .15));
  } else {
    for (let y = WALL; y < H; y += 8) { R(0, y, W, 8, '#C99B70'); R(0, y, W, 1, '#B5875D'); for (let x = (y / 8 % 2 ? 0 : 24); x < W; x += 48) R(x, y, 1, 8, '#B5875D'); }
    R(0, 98, W, 46, c.dark); R(0, 100, W, 42, c.awning); R(0, 103, W, 1, c.trim); R(0, 138, W, 1, c.trim);
    for (let x = 8; x < W; x += 24) { R(x + 2, 119, 4, 4, mix(c.awning, '#FFFFFF', .3)); R(x + 3, 118, 2, 6, mix(c.awning, '#FFFFFF', .3)); }
  }
  R(0, WALL, W, 3, 'rgba(60,40,25,.22)');

  // 뒷벽
  R(0, 0, W, WALL, wall); R(0, 0, W, 5, c.trim); R(0, 5, W, 1, c.dark);
  for (let x = 10; x < W; x += 20) R(x, 6, 1, 38, mix(wall, '#FFFFFF', .5));
  R(0, 44, W, WALL - 44, low); R(0, 44, W, 2, c.trim); R(0, 46, W, 1, c.dark); R(0, WALL - 4, W, 4, c.trim); R(0, WALL - 1, W, 1, dark);

  if (lounge) drawLoungeRoom(g, a, st, R);

  // 엘리베이터
  const L = villaLift(a);
  R(L.x - 3, 15, L.w + 6, WALL - 15, dark); R(L.x - 2, 16, L.w + 4, WALL - 16, '#8C929E'); R(L.x, 26, L.w, WALL - 26, '#3A3F4D');
  R(L.x + 1, 27, L.w / 2 - 1.5, WALL - 27, '#C4C9D1'); R(L.x + L.w / 2 + 1, 27, L.w / 2 - 2, WALL - 27, '#C4C9D1');
  R(L.x + 4, 30, 2, WALL - 34, '#E6E9ED'); R(L.x + L.w / 2 + 4, 30, 2, WALL - 34, '#E6E9ED');
  R(L.x + 10, 17, 14, 8, '#1E2430'); villaText(g, floor, L.x + 15, 18, '#FFB02E');
  R(L.x + L.w + 5, 42, 6, 11, '#8C929E'); R(L.x + L.w + 7, 44, 2, 2, '#FFE580'); R(L.x + L.w + 7, 49, 2, 2, '#FFE580');

  // 계단: 2층은 왼쪽이 아래로, 오른쪽이 위로
  const S = villaStairs(a);
  const flight = (x, w, up) => {
    R(x - 1, 13, w + 2, WALL - 13, dark); R(x, 14, w, WALL - 14, up ? mix(c.wall, '#000000', .35) : '#2E2620');
    const n = 7, sh = (WALL - 18) / n;
    for (let i = 0; i < n; i++) {
      const y = WALL - (i + 1) * sh, t = i * (up ? .03 : .11);
      R(x + 1 + (up ? i : 0), y, w - 2 - (up ? i * 2 : 0), sh, mix(up ? '#C9A27A' : '#A98662', '#000000', t)); R(x + 1 + (up ? i : 0), y, w - 2 - (up ? i * 2 : 0), 2, mix('#EBD0AC', '#000000', t));
    }
    const ax = Math.round(x + w / 2), s = up ? 1 : -1, ay = up ? 7 : 11;
    R(ax - 8, 5, 16, 9, '#2F6B3F'); [[0, 1], [1, 3], [2, 5]].forEach(([d, k]) => R(ax - (k - 1) / 2, ay + d * s, k, 1, '#FFFFFF'));
  };
  if (floor === '2' && !lounge) { flight(S.x, S.w / 2 - 1, false); flight(S.x + S.w / 2 + 1, S.w / 2 - 1, true); }
  else flight(S.x, S.w, floor === '1');

  if (floor === '1') {
    // 현관 매트
    R(134, 166, 52, 14, dark); R(135, 167, 50, 13, '#6E5A46'); for (let x = 138; x < 184; x += 4) R(x, 169, 2, 9, '#84705A');
    R(159, 169, 2, 4, '#FFF3CF'); R(156, 173, 8, 2, '#FFF3CF'); R(158, 175, 4, 2, '#FFF3CF');
  }
  if (lounge) return;
  if (floor === '1') {
    // 우편함 8칸
    R(21, 19, 64, 40, dark); R(22, 20, 62, 38, '#9B6B45'); R(22, 20, 62, 2, '#C08E60');
    villaAreaBuilding(a).residents.forEach((id, i) => {
      const x = 25 + i % 4 * 15, y = 24 + Math.floor(i / 4) * 17, mine = id === st.meId;
      R(x, y, 12, 14, dark); R(x + 1, y + 1, 10, 12, mine ? '#F2C230' : '#D5DAE1'); R(x + 3, y + 10, 6, 1, dark); villaText(g, id, x + 3, y + 3, dark);
      if (mine && st.unread) { R(x + 2, y - 3, 9, 6, '#FFFFFF'); R(x + 2, y - 3, 9, 1, '#E5484D'); R(x + 6, y - 1, 1, 1, '#E5484D'); }
    });
    // 동 간판과 벽시계
    R(112, 12, 36, 24, dark); R(113, 13, 34, 22, c.awning); R(113, 13, 34, 2, mix(c.awning, '#FFFFFF', .3));
    VILLA_SIGN[a[0]].forEach((r, y) => [...r].forEach((ch, x) => { if (ch === '1') R(124 + x * 2, 17 + y * 2, 2, 2, '#FFFFFF'); }));
    R(166, 14, 16, 16, dark); R(167, 15, 14, 14, '#FFFFFF'); R(173, 17, 1, 6, dark); R(174, 22, 4, 1, dark);
  } else {
    villaFloorUnits(a).forEach((id, i) => {
      const x = VILLA_DOOR_X[i], lit = st.isLit(id), on = st.isOnline(id), col = VILLA_COLORS[(Number(id) * 5) % 8], mine = id === st.meId;
      R(x - 2, 20, 34, WALL - 20, dark); R(x - 1, 21, 32, WALL - 21, c.trim); R(x + 1, 23, 28, WALL - 23, '#8A5A3B');
      R(x + 2, 24, 26, WALL - 24, '#A56C46'); R(x + 5, 42, 20, 9, '#8A5A3B'); R(x + 5, 54, 20, 9, '#8A5A3B'); R(x + 6, 43, 18, 1, '#C48A60'); R(x + 6, 55, 18, 1, '#C48A60');
      R(x + 6, 26, 18, 12, dark); R(x + 7, 27, 16, 10, lit ? '#FFE580' : '#35415C'); R(x + 8, 28, 5, 3, lit ? '#FFF9D6' : '#4A587A'); R(x + 14, 27, 1, 10, dark);
      R(x + 24, 47, 2, 3, '#F2C230');
      R(x + 6, 8, 18, 10, dark); R(x + 7, 9, 16, 8, mine ? '#F2C230' : '#FFF3CF'); villaText(g, id, x + 11, 10, dark);
      R(x + 26, 11, 5, 5, dark); R(x + 27, 12, 3, 3, on ? '#3CC45A' : '#9A9A9A');
      R(x + 2, WALL + 3, 26, 9, mix(col, '#000000', .35)); R(x + 3, WALL + 4, 24, 7, col); for (let k = 0; k < 6; k++) R(x + 5 + k * 4, WALL + 7, 2, 1, '#FFFFFF');
    });
    R(0, H - 4, W, 4, dark);
  }
}

function drawVillaInteriorProp(g, p, a, t = 0) {
  const c = villaTheme(a), R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(p.x + x, p.y + y, w, h); };
  const dark = '#2A211C', shadow = (w) => R(-w / 2, -1, w, 3, 'rgba(50,35,20,.25)');
  if (p.type === 'cafe') {
    drawVillaInteriorProp(g, { ...p, type: 'desk' }, a, t);
    R(-32, -34, 16, 13, dark); R(-31, -33, 14, 11, '#C4C9D1'); R(-31, -33, 14, 3, '#E5484D'); R(-27, -27, 6, 5, '#3A3F4D'); R(-25, -25, 3, 3, '#FFFFFF');
    if (Math.floor(t * 2) % 2) { R(-25, -38, 1, 3, '#FFFFFF'); R(-22, -40, 1, 3, '#FFFFFF'); }
    R(13, -28, 5, 7, '#F7F6EC'); R(13, -28, 5, 2, '#8A5A3B');
  }
  if (p.type === 'stool') { shadow(12); R(-5, -9, 10, 5, dark); R(-4, -8, 8, 3, '#E5484D'); R(-4, -4, 2, 4, dark); R(2, -4, 2, 4, dark); }
  if (p.type === 'arcade') {
    const col = ['#E5484D', '#4A86D9', '#F2C230'][p.n], y = Math.floor(t * 6 + p.n * 3) % 9;
    shadow(24); R(-12, -44, 24, 44, dark); R(-11, -43, 22, 42, col); R(-11, -43, 22, 6, '#FFF3CF'); R(-7, -41, 14, 2, col);
    R(-9, -35, 18, 15, dark); R(-8, -34, 16, 13, '#1E2450'); R(-4 + p.n * 3, -33 + y, 3, 3, '#F2C230'); R(-5 + Math.round(Math.sin(t * 2 + p.n) * 4) + 2, -23, 6, 2, '#6FF5C8');
    R(-11, -18, 22, 6, '#3A3F4D'); R(-7, -20, 2, 4, '#E6E9ED'); R(-8, -21, 4, 2, '#E5484D'); R(1, -17, 2, 2, '#6FF5C8'); R(5, -17, 2, 2, '#F08BB4'); R(-4, -9, 8, 5, dark); R(-1, -8, 2, 3, '#F2C230');
  }
  if (p.type === 'seat') { shadow(18); R(-10, -17, 20, 17, dark); R(-9, -16, 18, 9, '#B23B48'); R(-9, -16, 18, 2, '#D9616D'); R(-7, -7, 14, 5, '#8E2B37'); R(-9, -9, 2, 7, '#5E1C26'); R(7, -9, 2, 7, '#5E1C26'); }
  if (p.type === 'piano') { shadow(38); R(-18, -32, 36, 32, dark); R(-17, -31, 34, 15, '#4A3226'); R(-17, -31, 34, 2, '#7A5640'); R(-6, -28, 12, 8, '#FFFFFF'); R(-4, -26, 8, 1, '#8C929E'); R(-4, -23, 6, 1, '#8C929E'); R(-16, -15, 32, 6, '#FFFFFF'); for (let x = -14; x < 16; x += 4) R(x, -15, 2, 3, '#17171D'); R(-17, -9, 34, 2, '#7A5640'); R(-15, -7, 3, 7, '#4A3226'); R(12, -7, 3, 7, '#4A3226'); }
  if (p.type === 'drum') { shadow(34); R(-14, -30, 12, 2, '#F2C230'); R(-9, -28, 1, 20, '#8C929E'); R(4, -28, 11, 2, '#F2C230'); R(9, -26, 1, 20, '#8C929E'); R(-9, -19, 18, 18, dark); R(-8, -18, 16, 16, '#E5484D'); R(-5, -15, 10, 10, '#FFFFFF'); R(-16, -14, 10, 9, dark); R(-15, -13, 8, 2, '#FFFFFF'); R(-15, -11, 8, 5, '#4A86D9'); R(6, -14, 10, 9, dark); R(7, -13, 8, 2, '#FFFFFF'); R(7, -11, 8, 5, '#4A86D9'); }
  if (p.type === 'guitar') { shadow(14); R(-1, -28, 3, 16, '#4A3226'); R(-2, -31, 5, 4, dark); R(-5, -15, 11, 14, dark); R(-4, -14, 9, 5, '#F2853D'); R(-3, -10, 7, 2, '#F2853D'); R(-4, -8, 9, 6, '#F2853D'); R(-1, -9, 3, 3, dark); R(0, -27, 1, 22, '#FFF3CF'); }
  if (p.type === 'mic') { shadow(10); R(-4, -1, 9, 2, dark); R(0, -22, 1, 21, '#8C929E'); R(-2, -28, 5, 6, dark); R(-1, -27, 3, 4, '#C4C9D1'); }
  if (p.type === 'plant') {
    shadow(14); R(-5, -9, 10, 9, dark); R(-4, -8, 8, 7, '#D08A3C'); R(-4, -8, 8, 2, '#EBB06A');
    R(-7, -22, 14, 14, '#24351F'); R(-5, -26, 10, 6, '#24351F'); R(-6, -21, 12, 12, '#3F7338'); R(-4, -25, 8, 8, '#5E9F4D'); R(-5, -18, 4, 4, '#7DBB4B'); R(1, -22, 3, 4, '#8CCB6A');
  }
  if (p.type === 'desk') {
    // 안내 로봇
    const blink = Math.floor(t * 2) % 7 === 0, bob = Math.floor(t * 1.5) % 2;
    R(-9, -38 + bob, 18, 14, dark); R(-8, -37 + bob, 16, 12, '#E6E9ED'); R(-6, -34 + bob, 12, 6, '#1E2430'); R(-4, -32 + bob, 2, blink ? 1 : 2, '#6FF5C8'); R(2, -32 + bob, 2, blink ? 1 : 2, '#6FF5C8');
    R(-1, -42 + bob, 2, 4, dark); R(-2, -44 + bob, 4, 3, c.awning); R(-7, -24, 14, 8, c.awning);
    shadow(72); R(-34, -22, 68, 22, dark); R(-33, -21, 66, 6, '#E3B98C'); R(-33, -21, 66, 2, '#F4D6B0'); R(-32, -15, 64, 14, '#8A5A3B'); for (let x = -29; x < 30; x += 15) { R(x, -12, 12, 9, '#A56C46'); R(x, -12, 12, 1, '#C48A60'); }
    R(20, -25, 7, 4, '#F2C230'); R(22, -27, 3, 2, '#F2C230'); R(-28, -27, 9, 7, '#FFFFFF'); R(-27, -25, 7, 1, '#8C929E'); R(-27, -23, 5, 1, '#8C929E');
  }
  if (p.type === 'sofa') {
    shadow(50); R(-24, -22, 48, 22, dark); R(-23, -21, 46, 10, c.dark); R(-23, -21, 46, 2, c.wall); R(-18, -12, 17, 8, c.lite); R(1, -12, 17, 8, c.lite); R(-23, -14, 5, 12, c.wall); R(18, -14, 5, 12, c.wall); R(-18, -4, 36, 3, c.dark);
  }
  if (p.type === 'table') { shadow(28); R(-13, -11, 26, 8, dark); R(-12, -10, 24, 6, '#C48A60'); R(-12, -10, 24, 1, '#E3B98C'); R(-10, -3, 2, 3, dark); R(8, -3, 2, 3, dark); R(-4, -13, 7, 4, '#FFFFFF'); R(5, -14, 3, 4, '#E5484D'); }
  if (p.type === 'vending') {
    shadow(30); R(-14, -42, 28, 42, dark); R(-13, -41, 26, 40, c.awning); R(-11, -38, 16, 26, '#DDF3FA');
    for (let j = 0; j < 3; j++) { for (let i = 0; i < 4; i++) R(-10 + i * 4, -36 + j * 8, 2, 5, ['#E5484D', '#4A86D9', '#F2C230', '#7DBB4B'][(i + j) % 4]); R(-11, -31 + j * 8, 16, 1, '#8C929E'); }
    R(7, -36, 4, 7, '#1E2430'); R(8, -35, 2, 1, '#6FF5C8'); R(7, -26, 4, 5, '#E6E9ED'); R(-10, -9, 18, 5, '#1E2430');
  }
  if (p.type === 'bench') { shadow(38); R(-18, -13, 36, 9, dark); R(-17, -12, 34, 6, '#C48A60'); R(-17, -12, 34, 2, '#E3B98C'); R(-15, -4, 3, 4, dark); R(12, -4, 3, 4, dark); }
}
