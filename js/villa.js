// ===== 빌라 단지 외관 (지도 48x28칸, 한 칸 16px) =====
// 기존 건물 위치(config.js의 BUILDINGS)를 그대로 써서 저장된 캐릭터 위치와 호환됩니다.
// 3층 건물: 1층 로비, 2층 4세대, 3층 4세대
const VILLA_THEME = {
  A: { wall: '#D9826B', dark: '#B5614D', lite: '#EBA48F', trim: '#FFF1DC', roof: '#8E4A40', awning: '#B23B3B' },
  B: { wall: '#7FA9C4', dark: '#5C86A3', lite: '#A5C8DD', trim: '#F7F6EC', roof: '#3F5F78', awning: '#2F5F8F' },
  C: { wall: '#E3C27A', dark: '#C09C52', lite: '#F2DBA2', trim: '#FFF8E6', roof: '#7A6238', awning: '#4F7F4A' },
  LOUNGE: { wall: '#EDE3D0', dark: '#C9B998', lite: '#FBF5E8', trim: '#8A5A3B', roof: '#5E8F57', awning: '#D08A3C' },
};
const VILLA_FONT = {
  0: ['111', '101', '101', '101', '111'], 1: ['010', '110', '010', '010', '111'], 2: ['111', '001', '111', '100', '111'],
  3: ['111', '001', '111', '001', '111'], 4: ['101', '101', '111', '001', '001'], 5: ['111', '100', '111', '001', '111'],
  6: ['111', '100', '111', '101', '111'], 7: ['111', '001', '010', '010', '010'], 8: ['111', '101', '111', '101', '111'], 9: ['111', '101', '111', '001', '111'],
  A: ['010', '101', '111', '101', '101'], B: ['110', '101', '110', '101', '110'], C: ['011', '100', '100', '100', '011'],
};
const VILLA_SIGN = { // 옥상 동 간판 글자 6x8
  A: ['..11..', '.1111.', '11..11', '11..11', '111111', '11..11', '11..11', '11..11'],
  B: ['11111.', '11..11', '11..11', '11111.', '11..11', '11..11', '11..11', '11111.'],
  C: ['.1111.', '11..11', '11....', '11....', '11....', '11....', '11..11', '.1111.'],
};
function villaText(g, text, x, y, color, s = 1) {
  g.fillStyle = color;
  [...text].forEach((ch, n) => (VILLA_FONT[ch] || []).forEach((r, j) => [...r].forEach((v, i) => {
    if (v === '1') g.fillRect(x + (n * 4 + i) * s, y + j * s, s, s);
  })));
}

// 세대 창문 위치 (건물 왼쪽 위 기준 px). 앞 4명은 3층, 뒤 4명은 2층
function villaUnitRect(index) {
  return { x: 19 + (index % 4) * 52, y: index < 4 ? 25 : 58, w: 30, h: 17, floor: index < 4 ? 3 : 2 };
}

// ---- 창문 꾸미기 ----
const VILLA_COLORS = ['#E5484D', '#F2853D', '#F2C230', '#7DBB4B', '#3FA7A0', '#4A86D9', '#7A5CC9', '#F08BB4', '#F7F6EC', '#8C929E', '#3A3F4D', '#8A5A3B'];
const VILLA_DECOR = {
  curtain: { basic: '양쪽', closed: '닫힘', half: '반커튼', blind: '블라인드', valance: '윗장식', none: '없음' },
  plant:   { flower: '꽃화분', garden: '꽃밭', cactus: '선인장', tree: '작은 나무', none: '없음', a_sunflower: '해바라기', c_cherry: '벚꽃 분재' },
  rail:    { iron: '철제', wood: '나무', white: '흰색', b_gold: '황금 난간', d_crystal: '크리스털 난간' },
  lights:  { none: '없음', warm: '노란 전구', rainbow: '무지개 전구', blue: '푸른 전구', a_pink: '분홍 전구', c_aurora: '오로라 전구' },
  charm:   { none: '없음', cat: '고양이', wreath: '리스', moon: '달', heart: '하트', chime: '풍경', snowman: '눈사람', a_star: '별', b_crown: '왕관', b_ghost: '꼬마 유령', c_dino: '아기 공룡' },
};
const VILLA_CHARMS = {
  a_star:  { y: 4, c: { Y: '#F2C230', W: '#FFF6C4' }, r: ['...Y...', '..YWY..', 'YYWWYYY', '.YWYYY.', '..YYY..', '.YY.YY.', '.Y...Y.'] },
  b_crown: { y: 6, c: { Y: '#F2C230', D: '#A87412', R: '#E5484D', B: '#4A86D9' }, r: ['Y..Y..Y', 'YY.Y.YY', 'YYYYYYY', 'YRYBYRY', 'YYYYYYY', 'DDDDDDD'] },
  b_ghost: { y: 5, c: { W: '#FFFFFF', S: '#C9D3E6', K: '#2A2A3A', P: '#F7A8C4' }, r: ['..WWW..', '.WWWWW.', 'WWKWKWW', 'WPWWWPW', 'WWWKWWW', 'WWWWWWW', 'SWWWWWS', 'S.SWS.S'] },
  c_dino:  { y: 4, c: { G: '#4FA65A', L: '#A7DB7F', K: '#1E3324', O: '#F2853D' }, r: ['...GGGG', '...GKGG', 'O..GGGG', 'OG.GGLL', 'GGGGLL.', 'OGGGLLG', '.GGGLL.', '..GGGG.', '..G..G.'] },
  cat:     { y: 7, c: { K: '#3A3F4D', Y: '#FFE14D', P: '#F08BB4' }, r: ['K...K..', 'KKKKK..', 'KYKYK.K', 'KKPKK.K', '.KKKKKK', '.KKKKK.', '.K.K.K.'] },
  wreath:  { y: 4, c: { G: '#3F7338', L: '#7DBB4B', R: '#E5484D' }, r: ['..GLG..', '.G...L.', 'L.....G', 'G.....L', '.L...G.', '..RRR..', '..R.R..'] },
  moon:    { y: 4, c: { Y: '#FFE14D', W: '#FFF9D6' }, r: ['..YY...', '.YY...W', 'YY.....', 'YY...W.', '.YY..Y.', '..YYY..'] },
  heart:   { y: 5, c: { R: '#E5484D', P: '#FFB6D0' }, r: ['.RR.RR.', 'RPPRRRR', 'RPRRRRR', '.RRRRR.', '..RRR..', '...R...'] },
  chime:   { y: 1, c: { K: '#3A3F4D', B: '#7FD4FF', W: '#FFFFFF' }, r: ['...K...', '..BBB..', '.BWBBB.', '.BBBBB.', '...K...', '...K...', '..WWW..', '..WWW..'] },
  snowman: { y: 5, c: { W: '#FFFFFF', K: '#2A2A2A', O: '#F2853D', R: '#E5484D' }, r: ['..KKK..', '.WKWKW.', '.WWOWW.', '.RRRRR.', 'WWWWWWW', 'WWWKWWW', 'WWWWWWW', '.WWWWW.'] },
};
const VILLA_LIGHTS = { warm: ['#FFE680'], rainbow: ['#E5484D', '#F2C230', '#7DBB4B', '#4A86D9', '#F08BB4'], blue: ['#7FD4FF', '#FFFFFF'], a_pink: ['#FF9CCB', '#FFE0EE'], c_aurora: ['#6FF5C8', '#9A8BFF', '#FF8FD8', '#7FD4FF'] };

// 저장된 값이 잘못돼도 항상 그릴 수 있게 정리. 저장한 적이 없으면 null을 넘겨 건물 기본 모습을 씀
function normalizeWindowDecor(raw) {
  const src = raw && typeof raw === 'object' ? raw : {}, out = {};
  Object.entries(VILLA_DECOR).forEach(([k, opts]) => { out[k] = Object.prototype.hasOwnProperty.call(opts, src[k]) ? src[k] : Object.keys(opts)[0]; });
  ['curtainColor', 'frame'].forEach(k => { out[k] = /^#[0-9a-f]{6}$/i.test(src[k]) ? src[k] : 'theme'; });
  return out;
}

function drawVillaWindow(g, X, Y, b, i, opt) {
  const c = VILLA_THEME[b.id], id = b.residents[i], u = villaUnitRect(i), lit = opt.lit, night = opt.night;
  const d = normalizeWindowDecor(opt.decor);
  if (!opt.decor && i % 3 === 1) d.plant = 'none'; // 꾸미기 전 기본 모습
  const R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(X + u.x + x, Y + u.y + y, w, h); };
  const W = u.w, H = u.h, frame = d.frame === 'theme' ? c.trim : d.frame;
  const cloth = d.curtainColor === 'theme' ? mix(c.awning, '#FFFFFF', .45) : d.curtainColor;
  const fold = mix(cloth, '#000000', .18);

  R(-2, -2, W + 4, H + 4, '#3E2B1F'); R(-1, -1, W + 2, H + 2, frame);
  R(0, 0, W, H, lit ? '#FFE580' : night ? '#35415C' : '#A9D8EA');
  R(2, 2, 8, 4, lit ? '#FFF9D6' : night ? '#4A587A' : '#E8F8FF');

  if (d.curtain === 'basic') { R(0, 0, 4, H, cloth); R(W - 4, 0, 4, H, cloth); }
  if (d.curtain === 'closed') { const col = lit ? mix(cloth, '#FFE580', .35) : cloth; R(0, 0, W, H, col); for (let x = 2; x < W; x += 4) R(x, 0, 1, H, mix(col, '#000000', .18)); }
  if (d.curtain === 'half') { R(0, 7, W, H - 7, cloth); R(0, 7, W, 1, fold); for (let x = 3; x < W; x += 5) R(x, 8, 1, H - 8, fold); }
  if (d.curtain === 'blind') for (let y = 0; y < H; y += 3) { R(0, y, W, 2, cloth); R(0, y + 1, W, 1, fold); }
  if (d.curtain === 'valance') for (let x = 0; x < W; x += 5) { R(x, 0, 5, 4, cloth); R(x + 1, 4, 3, 1, cloth); R(x, 0, 1, 4, fold); }
  R(14, 0, 2, H, frame);

  const charm = VILLA_CHARMS[d.charm];
  if (charm) charm.r.forEach((r, y) => [...r].forEach((ch, x) => { if (charm.c[ch]) R((i % 2 ? 18 : 5) + x, charm.y + y, 1, 1, charm.c[ch]); }));
  const bulbs = VILLA_LIGHTS[d.lights];
  if (bulbs) for (let n = 0; n < 9; n++) { const y = -2 + [0, 1, 2, 1][n % 4]; R(-2 + n * 4, y, 3, 1, '#3A3F4D'); R(-1 + n * 4, y + 1, 2, 2, bulbs[n % bulbs.length]); }

  // 발코니 난간
  const [top, bar, base] = { iron: ['#2A211C', '#4A3A30', c.trim], wood: ['#6E4A30', '#A56C46', '#8A5F40'], white: ['#FFFFFF', '#F4F1E8', '#D8D4C8'], b_gold: ['#FFE68A', '#E0AC22', '#A87412'], d_crystal: ['#FFFFFF', '#9FE3FF', '#6DB6F2'] }[d.rail];
  R(-4, 15, W + 8, 1, top);
  for (let x = -4; x < W + 4; x += 4) R(x, 16, d.rail === 'iron' ? 1 : 2, 6, bar);
  R(-4, 22, W + 8, 2, base);

  // 화분
  const px = i % 2 ? 2 : 22;
  if (d.plant === 'flower') { R(px, 18, 5, 4, '#9B5B3A'); R(px - 1, 14, 7, 4, '#4F8A45'); R(px + 1, 13, 2, 2, i % 2 ? '#FFE14D' : '#F08BB4'); }
  if (d.plant === 'garden') { R(-2, 18, W + 4, 4, '#9B5B3A'); R(-2, 15, W + 4, 3, '#4F8A45'); for (let n = 0; n < 8; n++) R(-1 + n * 4, 14 + n % 2, 2, 2, ['#F08BB4', '#FFE14D', '#FFFFFF', '#E5484D'][n % 4]); }
  if (d.plant === 'cactus') { R(px, 18, 5, 4, '#D08A3C'); R(px + 1, 11, 3, 7, '#4F8A45'); R(px - 1, 13, 1, 3, '#4F8A45'); R(px, 15, 1, 1, '#4F8A45'); R(px + 5, 12, 1, 3, '#4F8A45'); R(px + 4, 14, 1, 1, '#4F8A45'); R(px + 2, 10, 1, 1, '#F08BB4'); }
  if (d.plant === 'tree') { R(px, 18, 5, 4, '#4A86D9'); R(px + 2, 14, 1, 4, '#6E4A30'); R(px - 1, 8, 7, 6, '#3F7338'); R(px, 7, 5, 6, '#5E9F4D'); R(px + 1, 8, 2, 2, '#8CCB6A'); }

  if (d.plant === 'a_sunflower') { R(px, 18, 5, 4, '#9B5B3A'); R(px + 2, 12, 1, 6, '#3F7338'); R(px, 15, 2, 1, '#4F8A45'); R(px + 3, 14, 2, 1, '#4F8A45'); R(px, 7, 5, 5, '#F2C230'); R(px - 1, 8, 7, 3, '#F2C230'); R(px + 1, 8, 3, 3, '#6E4A30'); }
  if (d.plant === 'c_cherry') { R(px - 1, 19, 7, 3, '#3A4F78'); R(px + 2, 13, 1, 6, '#6E4A30'); R(px + 3, 12, 2, 1, '#6E4A30'); R(px - 1, 8, 5, 5, '#F08BB4'); R(px + 2, 6, 5, 5, '#FFC2DA'); R(px, 7, 2, 2, '#FFE6F0'); R(px + 5, 12, 1, 1, '#F08BB4'); R(px - 1, 15, 1, 1, '#FFC2DA'); }

  if (id) { R(W + 4, 0, 9, 7, '#2A211C'); villaText(g, id, X + u.x + W + 5, Y + u.y + 1, '#FFF3CF'); }
  if (id && opt.online) { R(W + 6, 9, 5, 5, '#18361F'); R(W + 7, 10, 3, 3, '#3CC45A'); }
}

// 밤에 창문 불빛과 전구가 은은하게 번지는 빛 (x, y: 창문 왼쪽 위)
function villaWindowGlow(g, x, y, lit, decor, strength) {
  const glow = (cx, cy, r, rgb, a) => {
    const d = g.createRadialGradient(cx, cy, 2, cx, cy, r);
    d.addColorStop(0, `rgba(${rgb},${a * strength})`); d.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = d; g.fillRect(cx - r, cy - r, r * 2, r * 2);
  };
  if (lit) glow(x + 15, y + 8, 26, '255,224,120', .38);
  const kind = decor && decor.lights;
  if (!Object.prototype.hasOwnProperty.call(VILLA_LIGHTS, kind || '')) return;
  for (let n = 0; n < 3; n++) glow(x + 3 + n * 12, y, 12, { warm: '255,224,120', blue: '110,200,255', a_pink: '255,140,200', c_aurora: ['90,245,200', '150,130,255', '255,130,215'][n], rainbow: ['255,110,110', '140,230,110', '120,160,255'][n] }[kind], lit ? .16 : .32);
}

function drawVillaBuilding(g, b, opt = {}) {
  const T = GAME.TILE, X = b.x * T, Y = b.y * T, W = b.w * T, H = b.h * T, c = VILLA_THEME[b.id];
  const night = !!opt.night, isLit = opt.isLit || (() => false), isOnline = opt.isOnline || (() => false);
  const R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(X + x, Y + y, w, h); };
  const glass = night ? '#35415C' : '#A9D8EA', shine = night ? '#4A587A' : '#E8F8FF';
  const glow = '#FFE580', glow2 = '#FFF9D6';

  // 땅 그림자 · 외곽선 · 벽
  g.fillStyle = 'rgba(30,45,25,.28)'; g.fillRect(X + 4, Y + H, W, 4); g.fillRect(X + W, Y + 20, 4, H - 16);
  R(0, 0, W, H, '#2A211C');
  R(1, 18, W - 2, H - 19, c.wall);
  for (let y = 22; y < 84; y += 6) for (let x = (y % 12 ? 4 : 10); x < W - 6; x += 12) R(x, y, 5, 1, c.lite);
  R(W - 7, 18, 6, H - 19, c.dark);

  // 옥상 (위에서 살짝 내려다본 모습)
  R(1, 1, W - 2, 14, c.roof); R(4, 3, W - 8, 9, mix(c.roof, '#FFFFFF', .18));
  R(1, 15, W - 2, 3, c.trim); R(1, 18, W - 2, 2, c.dark);

  if (b.isLounge) {
    // 라운지: 옥상 정원 + 큰 통창의 공용 시설
    for (let x = 10; x < W - 14; x += 18) { R(x, 4, 12, 6, '#4F8A45'); R(x + 2, 3, 4, 3, '#7DBB4B'); R(x + 7, 5, 2, 2, x % 4 ? '#F08BB4' : '#FFE14D'); }
    for (let i = 0; i < 5; i++) {
      const x = 12 + i * 41;
      R(x, 28, 35, 30, c.trim); R(x + 2, 30, 31, 26, night ? glow : glass); R(x + 4, 32, 9, 4, night ? glow2 : shine); R(x + 17, 30, 1, 26, c.trim);
    }
    R(1, 64, W - 2, 3, c.trim); R(1, 67, W - 2, 2, c.dark);
  } else {
    // 옥상 소품
    R(18, 2, 20, 9, '#4A5568'); R(20, 3, 7, 3, '#7FA9D4'); R(29, 3, 7, 3, '#7FA9D4'); R(20, 7, 7, 3, '#7FA9D4'); R(29, 7, 7, 3, '#7FA9D4');
    R(168, 2, 14, 10, '#9AA3AD'); R(170, 3, 10, 3, '#C4CCD4'); R(190, 4, 10, 7, '#4F8A45'); R(192, 3, 4, 4, '#7DBB4B');
    R(96, 1, 32, 15, c.trim); R(98, 3, 28, 11, c.awning); VILLA_SIGN[b.id].forEach((r, y) => [...r].forEach((ch, x) => { if (ch === '1') R(109 + x, 4 + y, 1, 1, '#FFFFFF'); }));
    // 2·3층 세대
    [50, 83].forEach(y => { R(1, y, W - 2, 2, c.trim); R(1, y + 2, W - 2, 1, c.dark); });
    const decorOf = opt.decorOf || (() => null);
    b.residents.forEach((id, i) => drawVillaWindow(g, X, Y, b, i, { night, lit: isLit(id), online: isOnline(id), decor: decorOf(id) }));
  }
  // 1층 로비
  const top = b.isLounge ? 69 : 86;
  R(1, top, W - 2, H - top - 1, mix(c.wall, '#FFFFFF', .25)); R(1, H - 7, W - 2, 6, c.dark);
  const winY = top + 7, winH = H - 11 - winY;
  [10, 50, 140, 180].forEach((x, i) => {
    R(x, winY, 33, winH, '#3E2B1F'); R(x + 1, winY + 1, 31, winH - 2, c.trim); R(x + 2, winY + 2, 29, winH - 4, night ? glow : glass);
    R(x + 4, winY + 4, 8, 4, night ? glow2 : shine); R(x + 16, winY + 2, 1, winH - 4, c.trim);
    R(x + 2, H - 12, 29, 4, '#4F8A45'); for (let k = 0; k < 4; k++) R(x + 4 + k * 7, H - 13, 3, 3, ['#F08BB4', '#FFE14D', '#FFFFFF'][(k + i) % 3]);
  });
  // 현관: 차양, 유리 자동문, 계단, 조명
  const dy = top + 9;
  R(90, dy, 44, H - dy, '#3E2B1F'); R(92, dy + 2, 40, H - dy - 2, c.trim);
  R(95, dy + 4, 16, H - dy - 6, night ? glow : '#BFE4F2'); R(113, dy + 4, 16, H - dy - 6, night ? glow : '#BFE4F2');
  R(97, dy + 6, 4, 9, night ? glow2 : '#FFFFFF'); R(115, dy + 6, 4, 9, night ? glow2 : '#FFFFFF');
  R(108, dy + 14, 2, 6, '#6C7280'); R(114, dy + 14, 2, 6, '#6C7280');
  for (let i = 0; i < 9; i++) { R(85 + i * 6, top + 1, 6, 7, i % 2 ? c.trim : c.awning); R(85 + i * 6, top + 8, 6, 2, i % 2 ? c.trim : c.awning); }
  R(85, top, 54, 1, '#2A211C'); R(85, top + 10, 54, 1, 'rgba(0,0,0,.3)');
  [87, 135].forEach(x => R(x, dy + 5, 2, 4, night ? glow2 : '#F2C230'));
}

// ---- 바깥 공간 ----
// solid: 지나갈 수 없는 물체 (월드 통합 때 충돌에 사용)
const VILLA_PROPS = [
  ...[[18.5, 2], [28.5, 2], [18.5, 8.6], [28.5, 8.6], [18.5, 19.5], [28.5, 19.5], [1.2, 5], [1.2, 9], [46.2, 5], [46.2, 9], [1.2, 21], [1.2, 25], [46.2, 21], [46.2, 25], [18.5, 26.2], [28.5, 26.2]]
    .map(([x, y], i) => ({ type: 'tree', x, y, kind: i % 4 === 1 ? 'pink' : 'green', solid: true })),
  { type: 'fountain', x: 24, y: 5.5, solid: true },
  ...[[20.8, 3.9], [27.2, 3.9], [20.8, 7.8], [27.2, 7.8]].map(([x, y]) => ({ type: 'bench', x, y, solid: true })),
  ...[[21, 10.8], [27, 10.8], [5, 11.2], [15, 11.2], [32, 11.2], [42, 11.2], [21, 18.6], [27, 18.6], [21, 26.6], [27, 26.6]].map(([x, y]) => ({ type: 'lamp', x, y, solid: true })),
  { type: 'pond', x: 24, y: 23, solid: true },
];

const VILLA_HEDGES = [[3, 11, 5], [12, 11, 5], [30, 11, 5], [39, 11, 5]]; // [x칸, y칸, 너비칸]

// 물체별 발밑 충돌 영역 [x, y, 너비, 높이] (물체 기준점에서 px)
const VILLA_FOOT = { tree: [-4, -4, 8, 5], fountain: [-28, -12, 56, 30], pond: [-46, -20, 92, 40], bench: [-10, -5, 20, 8], lamp: [-2, -2, 4, 3] };
const VILLA_SOLIDS = [
  ...VILLA_PROPS.filter(p => p.solid).map(p => { const f = VILLA_FOOT[p.type]; return [p.x * GAME.TILE + f[0], p.y * GAME.TILE + f[1], f[2], f[3]]; }),
  ...VILLA_HEDGES.map(([x, y, w]) => [x * GAME.TILE, (y + .2) * GAME.TILE, w * GAME.TILE, .6 * GAME.TILE]),
];
function villaBoxBlocked(x0, y0, x1, y1) {
  return VILLA_SOLIDS.some(([x, y, w, h]) => x0 < x + w && x1 > x && y0 < y + h && y1 > y);
}
// 앞뒤 겹침 순서를 정하는 발밑 y
function villaPropFootY(p) { const f = VILLA_FOOT[p.type]; return p.y * GAME.TILE + f[1] + f[3]; }

// 세대 창문 24개의 월드 좌표 (클릭·조명·창문 꾸미기 공용)
const VILLA_WINDOWS = BUILDINGS.flatMap(b => b.residents.map((residentId, i) => {
  const u = villaUnitRect(i);
  return { residentId, buildingId: b.id, buildingName: b.name, floor: u.floor, x: b.x * GAME.TILE + u.x, y: b.y * GAME.TILE + u.y, w: u.w, h: u.h };
}));

function drawVillaGround(g) {
  const T = GAME.TILE, R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x * T), Math.round(y * T), Math.round(w * T), Math.round(h * T)); };
  const P = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  R(0, 0, 48, 28, '#8FC874');
  for (let j = 0; j < 28; j++) for (let i = 0; i < 48; i++) {
    const x = i * T, y = j * T;
    if ((i * 7 + j * 3) % 5 === 0) { P(x + 4, y + 6, 1, 2, '#7BB862'); P(x + 5, y + 7, 2, 1, '#7BB862'); }
    if ((i * 5 + j * 11) % 17 === 0) { P(x + 8, y + 5, 2, 2, '#FFFFFF'); P(x + 8, y + 5, 1, 1, '#F2C230'); }
  }
  const pave = (x, y, w, h) => {
    R(x, y, w, h, '#ECD9B0');
    for (let j = y * 2; j < (y + h) * 2; j++) { R(x, j / 2, w, 1 / 16, '#DCC592'); for (let i = x + (j % 2 ? .5 : 0); i < x + w; i++) R(i, j / 2, 1 / 16, .5, '#DCC592'); }
  };
  // 산책로: 현관 앞길, 정원길, 아래 정원길
  pave(0, 10, 48, 1); pave(0, 12, 48, 1); pave(0, 26, 48, 1);
  [9, 36].forEach(x => pave(x, 10, 2, 3)); pave(22, 0, 4, 13); pave(22, 18, 4, 9);
  pave(20, 3, 8, 5); pave(19, 21, 10, 4);
  // 찻길 · 횡단보도
  R(0, 13, 48, 3, '#565B66'); R(0, 13, 48, 1 / 8, '#D8D4C8'); R(0, 16 - 1 / 8, 48, 1 / 8, '#D8D4C8');
  for (let x = .5; x < 48; x += 2) if (x < 21 || x > 26) R(x, 14.45, 1, .12, '#F2D36B');
  for (let y = 13.3; y < 15.7; y += .5) R(22, y, 4, .25, '#F4F1E8');
  pave(18, 16, 12, 2);
  // 주차장 (C동 · 라운지 뒤편)
  [3, 30].forEach(x0 => {
    R(x0, 16, 14, 2, '#6A707C');
    for (let i = 0; i <= 8; i++) R(x0 + i * 1.75 - (i === 8 ? 1 / 8 : 0), 16.2, 1 / 8, 1.7, '#F4F1E8');
  });
  // 울타리 덤불
  VILLA_HEDGES.forEach(([x, y, w]) => {
    R(x, y + .2, w, .6, '#3F7338'); R(x, y + .2, w, .25, '#5E9F4D');
    for (let i = 0; i < w * 2; i++) R(x + i / 2 + .15, y + .3, .12, .12, i % 2 ? '#F08BB4' : '#FFF3CF');
  });
}

function drawVillaProp(g, p, opt = {}) {
  const T = GAME.TILE, X = Math.round(p.x * T), Y = Math.round(p.y * T), t = opt.time || 0;
  const R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(X + x, Y + y, w, h); };
  const blob = (w, h, y, col) => { R(-w / 2 + 2, y, w - 4, h, col); R(-w / 2, y + 2, w, h - 4, col); };
  if (p.type === 'tree') {
    const [d, m, l] = p.kind === 'pink' ? ['#C9658F', '#F08BB4', '#FFC2DA'] : ['#3F7338', '#5E9F4D', '#8CCB6A'];
    g.fillStyle = 'rgba(30,45,25,.28)'; g.fillRect(X - 9, Y - 1, 18, 4);
    R(-2, -10, 5, 11, '#6E4A30'); R(-2, -10, 2, 11, '#8A5F40');
    blob(26, 22, -31, '#24351F'); blob(24, 20, -30, d); blob(20, 15, -30, m); R(-7, -28, 6, 4, l); R(1, -24, 4, 3, l); R(-8, -20, 3, 2, l);
  }
  if (p.type === 'fountain') {
    blob(56, 30, -12, '#5F6673'); blob(54, 27, -12, '#C4C9D1'); blob(46, 20, -9, '#3E8FC0'); blob(42, 15, -8, '#6FC0E4');
    R(-6, -14, 12, 14, '#9AA1AD'); R(-10, -16, 20, 5, '#DDE1E6'); R(-8, -16, 16, 2, '#6FC0E4'); R(-2, -24, 4, 9, '#C4C9D1');
    const s = Math.floor(t * 5) % 3;
    [[-1, -30 + s, 2, 7], [-6, -25 + s, 2, 5], [4, -25 + s, 2, 5], [-10, -19 + s, 2, 7], [8, -19 + s, 2, 7]].forEach(r => R(...r, '#E8F8FF'));
    [[-16, 0], [13, -3], [-12, -5], [10, 2]].forEach(([x, y], i) => R(x + (s + i) % 3, y, 4, 1, '#E8F8FF'));
  }
  if (p.type === 'pond') {
    blob(92, 40, -20, '#7B8471'); blob(86, 34, -17, '#4FA3CF'); blob(74, 24, -13, '#6FC0E4');
    [[-28, -6], [20, 5], [-8, 8]].forEach(([x, y], i) => { R(x, y, 9, 5, '#4F8A45'); R(x + 5, y, 2, 2, '#6FC0E4'); if (i !== 1) R(x + 2, y - 2, 4, 3, '#F08BB4'); });
    const d = Math.round(Math.sin(t) * 6); R(d, -8, 9, 5, '#FFFFFF'); R(d + 7, -12, 5, 5, '#FFFFFF'); R(d + 12, -10, 2, 2, '#F2853D'); R(d + 9, -11, 1, 1, '#000000');
  }
  if (p.type === 'bench') { R(-10, -8, 20, 4, '#8A5A3B'); R(-10, -8, 20, 1, '#B98258'); R(-10, -3, 20, 3, '#A56C46'); R(-9, 0, 2, 3, '#3A2A20'); R(7, 0, 2, 3, '#3A2A20'); }
  if (p.type === 'lamp') { R(-3, -1, 6, 2, '#3A2A20'); R(-1, -18, 2, 18, '#3A2A20'); R(-4, -25, 8, 8, '#3A2A20'); R(-3, -24, 6, 6, opt.night ? '#FFF0A0' : '#E8E2D0'); }
}

// 노을·밤 분위기: 전체 색을 입히고 가로등, 현관, 불 켜진 창문만 따뜻하게
function drawVillaLighting(g, isLit, tint, strength, decorOf = () => null) {
  const T = GAME.TILE;
  g.save(); g.fillStyle = tint; g.fillRect(0, 0, 48 * T, 28 * T); g.globalCompositeOperation = 'lighter';
  const glow = (x, y, r, a) => {
    const d = g.createRadialGradient(x, y, 2, x, y, r);
    d.addColorStop(0, `rgba(255,224,120,${a * strength})`); d.addColorStop(1, 'rgba(255,224,120,0)');
    g.fillStyle = d; g.fillRect(x - r, y - r, r * 2, r * 2);
  };
  VILLA_PROPS.filter(p => p.type === 'lamp').forEach(p => glow(p.x * T, p.y * T - 20, 34, .42));
  BUILDINGS.forEach(b => glow(b.x * T + 112, b.y * T + 112, 40, .32));
  VILLA_WINDOWS.forEach(w => villaWindowGlow(g, w.x, w.y, isLit(w.residentId), decorOf(w.residentId), strength));
  g.restore();
}