// ===== 광장 꾸미기 (관리자 10번만 저장, 모두에게 표시) =====
// 물건 위치는 월드 px 좌표이며 8px 격자에 맞춰 놓습니다.
const PLAZA_MAX = 40;
const PLAZA_GRID = 8;
const PLAZA_ZONES = {
  fountain: { name: '분수 광장', x: 288, y: 0, w: 192, h: 208 },
  pond:     { name: '연못 정원', x: 288, y: 256, w: 192, h: 192 },
};
const PLAZA_SEASONS = { none: '없음', spring: '벚꽃잎', summer: '반딧불', autumn: '낙엽', winter: '눈' };

// 꽃밭은 밟고 지나갈 수 있고(flat), 나머지는 발밑(foot)만큼 막힘
const plazaFlowers = (a, b) => (R) => {
  R(-12, -12, 24, 12, '#6E4A30'); R(-11, -11, 22, 10, '#4F8A45');
  for (let j = 0; j < 3; j++) for (let i = 0; i < 5; i++) {
    const x = -10 + i * 4 + (j % 2 ? 2 : 0), y = -11 + j * 3;
    R(x, y, 2, 2, (i + j) % 3 ? a : b); R(x, y + 2, 1, 1, '#2F6B33');
  }
};
const PLAZA_ITEMS = {
  flowerRed:    { name: '빨간 꽃밭', group: '꽃과 나무', flat: true, foot: [-12, -12, 24, 12], box: [-12, -12, 24, 12], draw: plazaFlowers('#E5484D', '#FFB6D0') },
  flowerYellow: { name: '노란 꽃밭', group: '꽃과 나무', flat: true, foot: [-12, -12, 24, 12], box: [-12, -12, 24, 12], draw: plazaFlowers('#F2C230', '#FFFFFF') },
  flowerBlue:   { name: '파란 꽃밭', group: '꽃과 나무', flat: true, foot: [-12, -12, 24, 12], box: [-12, -12, 24, 12], draw: plazaFlowers('#6FA8F0', '#C9B6FF') },
  bush: { name: '둥근 나무', group: '꽃과 나무', foot: [-6, -5, 12, 6], box: [-9, -25, 18, 26], draw: (R, blob) => {
    R(-6, -7, 12, 8, '#2A211C'); R(-5, -6, 10, 6, '#C9744A'); R(-5, -6, 10, 2, '#E39A6C');
    blob(18, 18, -25, '#24351F'); blob(16, 16, -24, '#3F7338'); blob(12, 11, -24, '#5E9F4D'); R(-4, -22, 4, 3, '#8CCB6A'); } },
  cherry: { name: '벚나무', group: '꽃과 나무', foot: [-4, -4, 8, 5], box: [-13, -31, 26, 32], prop: { type: 'tree', kind: 'pink' } },
  maple: { name: '단풍나무', group: '꽃과 나무', foot: [-4, -4, 8, 5], box: [-13, -31, 26, 32], draw: (R, blob) => {
    R(-2, -10, 5, 11, '#6E4A30'); R(-2, -10, 2, 11, '#8A5F40');
    blob(26, 22, -31, '#4A2418'); blob(24, 20, -30, '#B5472F'); blob(20, 15, -30, '#E0703A'); R(-7, -28, 6, 4, '#F2A65A'); R(1, -24, 4, 3, '#F2C230'); R(-8, -20, 3, 2, '#F2A65A'); } },

  bench: { name: '벤치', group: '쉼터', foot: [-10, -5, 20, 8], box: [-10, -8, 20, 11], prop: { type: 'bench' } },
  lamp: { name: '가로등', group: '쉼터', foot: [-2, -2, 4, 3], box: [-4, -25, 8, 26], light: [0, -20, 34], prop: { type: 'lamp' } },
  parasol: { name: '파라솔', group: '쉼터', foot: [-8, -6, 16, 8], box: [-15, -30, 30, 32], draw: (R) => {
    R(-9, -8, 18, 4, '#2A211C'); R(-8, -8, 16, 3, '#F4F1E8'); R(-1, -26, 2, 27, '#8A5F40'); R(-5, 0, 10, 2, '#4A3A30');
    [[6, -30], [10, -28], [13, -26], [15, -24]].forEach(([w, y]) => R(-w, y, w * 2, 2, '#2A211C'));
    for (let i = 0; i < 7; i++) { const x = -14 + i * 4, c = i % 2 ? '#FFFFFF' : '#E5484D', top = [-24, -26, -28, -29, -28, -26, -24][i]; R(x, top, 4, -21 - top, c); } } },
  picnic: { name: '돗자리', group: '쉼터', flat: true, foot: [-14, -16, 28, 16], box: [-14, -16, 28, 16], draw: (R) => {
    R(-14, -16, 28, 16, '#F7F6EC'); for (let y = 0; y < 4; y++) for (let x = 0; x < 7; x++) if ((x + y) % 2) R(-14 + x * 4, -16 + y * 4, 4, 4, '#E88A8A');
    R(2, -12, 9, 6, '#8A5A3B'); R(3, -13, 7, 2, '#B98258'); R(5, -15, 3, 2, '#8A5A3B'); R(-9, -8, 5, 4, '#FFFFFF'); R(-8, -7, 3, 2, '#F2C230'); } },

  cat: { name: '고양이 동상', group: '조형물', foot: [-10, -7, 20, 8], box: [-10, -33, 20, 34], draw: (R) => {
    R(-10, -8, 20, 9, '#5F6673'); R(-9, -7, 18, 7, '#AEB5C0'); R(-9, -7, 18, 2, '#D5DAE1'); R(-4, -4, 8, 2, '#F2C230');
    R(-7, -33, 4, 5, '#7A5A12'); R(3, -33, 4, 5, '#7A5A12'); R(-7, -30, 14, 10, '#7A5A12'); R(-6, -20, 12, 12, '#7A5A12');
    R(-6, -32, 2, 4, '#F2C230'); R(4, -32, 2, 4, '#F2C230'); R(-6, -29, 12, 8, '#F2C230'); R(-5, -20, 10, 12, '#E0AC22'); R(-5, -29, 4, 2, '#FFE68A');
    R(-4, -26, 2, 2, '#3B2A20'); R(2, -26, 2, 2, '#3B2A20'); R(-1, -24, 2, 1, '#3B2A20'); R(-2, -19, 4, 7, '#FFE68A'); R(6, -14, 3, 6, '#E0AC22'); } },
  star: { name: '별 조형물', group: '조형물', foot: [-8, -6, 16, 7], box: [-11, -35, 22, 36], light: [0, -23, 24], draw: (R) => {
    R(-8, -6, 16, 7, '#4A4F5E'); R(-7, -5, 14, 5, '#7E8696'); R(-1, -13, 2, 8, '#4A4F5E');
    [[1, -35, 2], [2, -33, 4], [3, -31, 6], [11, -29, 22], [9, -27, 18], [7, -25, 14], [6, -23, 12]].forEach(([x, y, w]) => R(-x, y, w, 2, '#F2C230'));
    R(-7, -21, 14, 2, '#F2C230'); R(-8, -19, 6, 2, '#F2C230'); R(2, -19, 6, 2, '#F2C230'); R(-9, -17, 4, 2, '#F2C230'); R(5, -17, 4, 2, '#F2C230');
    R(-2, -31, 2, 6, '#FFF3B0'); R(-6, -28, 5, 2, '#FFF3B0'); } },
  clock: { name: '시계탑', group: '조형물', foot: [-8, -7, 16, 8], box: [-10, -50, 20, 51], light: [0, -36, 22], draw: (R, blob, o) => {
    R(-9, -6, 18, 7, '#2A211C'); R(-8, -5, 16, 5, '#8A5A3B'); R(-7, -44, 14, 39, '#2A211C'); R(-6, -43, 12, 38, '#A8664A'); R(3, -43, 3, 38, '#8A4F38');
    R(-2, -50, 4, 2, '#2A211C'); R(-6, -48, 12, 2, '#3F5F78'); R(-10, -46, 20, 3, '#3F5F78');
    R(-6, -41, 12, 12, '#2A211C'); R(-5, -40, 10, 10, o.night ? '#FFF0A0' : '#FFFFFF'); R(0, -38, 1, 5, '#2A211C'); R(0, -35, 3, 1, '#2A211C');
    R(-3, -24, 6, 10, '#4A3A30'); R(-2, -23, 4, 8, o.night ? '#FFE580' : '#BFE4F2'); } },
  balloon: { name: '풍선', group: '조형물', foot: [-4, -4, 8, 5], box: [-11, -40, 22, 41], draw: (R, blob, o) => {
    const s = Math.round(Math.sin(o.t * 2)); R(-4, -4, 8, 5, '#2A211C'); R(-3, -3, 6, 3, '#F08BB4');
    [[-6, -32, '#E5484D', '#FF9A9A'], [6, -30, '#4A86D9', '#A9CCF5'], [0, -39, '#F2C230', '#FFF0A8']].forEach(([x, y, c, l]) => {
      for (let k = y + 11; k < -4; k += 2) R(Math.round(x * (-4 - k) / (-15 - y)) + (k < -14 ? s : 0), k, 1, 2, '#8C929E');
      R(x - 4 + s, y, 8, 10, c); R(x - 5 + s, y + 2, 10, 6, c); R(x - 3 + s, y + 2, 2, 3, l); R(x - 1 + s, y + 10, 2, 1, c); }); } },

  snowman: { name: '눈사람', group: '계절', foot: [-7, -6, 14, 7], box: [-10, -28, 20, 29], draw: (R, blob) => {
    blob(18, 15, -14, '#8FA3B5'); blob(16, 13, -13, '#FFFFFF'); blob(13, 12, -23, '#8FA3B5'); blob(11, 10, -22, '#FFFFFF');
    R(-5, -25, 10, 2, '#3A3F4D'); R(-3, -28, 6, 4, '#3A3F4D'); R(-3, -19, 1, 2, '#2A2A2A'); R(2, -19, 1, 2, '#2A2A2A'); R(0, -17, 3, 1, '#F2853D');
    R(-5, -14, 10, 2, '#E5484D'); R(3, -13, 2, 5, '#E5484D'); R(-1, -9, 1, 1, '#2A2A2A'); R(-1, -6, 1, 1, '#2A2A2A'); R(-10, -12, 3, 1, '#6E4A30'); R(7, -12, 3, 1, '#6E4A30'); } },
  xmas: { name: '크리스마스트리', group: '계절', foot: [-8, -6, 16, 7], box: [-15, -46, 30, 47], light: [0, -22, 32], draw: (R, blob, o) => {
    R(-3, -6, 6, 7, '#6E4A30');
    for (let y = 0; y < 34; y++) { const w = 3 + Math.floor(y % 12 * .8) + Math.floor(y / 12) * 3; R(-w - 1, -40 + y, w * 2 + 2, 1, '#1F3A22'); R(-w, -40 + y, w * 2, 1, y % 12 > 8 ? '#2F6B33' : '#3F8A42'); }
    R(-1, -46, 2, 7, '#FFE14D'); R(-3, -44, 6, 2, '#FFE14D');
    const k = Math.floor(o.t * 2) % 2; [[-2, -34], [3, -31], [-5, -26], [1, -23], [6, -20], [-8, -14], [-2, -12], [4, -10], [9, -9]].forEach(([x, y], i) => R(x, y, 2, 2, (i + k) % 2 ? ['#E5484D', '#F2C230', '#7FD4FF'][i % 3] : '#FFF9D6')); } },
  pumpkin: { name: '호박', group: '계절', foot: [-8, -6, 16, 7], box: [-9, -16, 18, 17], light: [0, -7, 16], draw: (R, blob, o) => {
    blob(18, 14, -13, '#6B3410'); blob(16, 12, -12, '#F2853D'); R(-3, -12, 1, 12, '#D0662A'); R(3, -12, 1, 12, '#D0662A'); R(-1, -16, 3, 4, '#4F8A45');
    const c = o.night ? '#FFF0A0' : '#3B2A20'; R(-5, -9, 3, 2, c); R(3, -9, 3, 2, c); R(-4, -5, 9, 2, c); R(-2, -5, 1, 1, '#F2853D'); R(2, -5, 1, 1, '#F2853D'); } },
};

const plazaDef = type => Object.prototype.hasOwnProperty.call(PLAZA_ITEMS, type) ? PLAZA_ITEMS[type] : null;
const plazaRect = (it, key = 'foot') => { const f = PLAZA_ITEMS[it.type][key]; return [it.x + f[0], it.y + f[1], f[2], f[3]]; };
const plazaOverlap = (a, b) => a[0] < b[0] + b[2] && a[0] + a[2] > b[0] && a[1] < b[1] + b[3] && a[1] + a[3] > b[1];

// 놓을 수 있으면 '', 아니면 이유
function plazaPlaceError(it, others) {
  const f = plazaRect(it);
  if (!Object.values(PLAZA_ZONES).some(z => f[0] >= z.x && f[1] >= z.y && f[0] + f[2] <= z.x + z.w && f[1] + f[3] <= z.y + z.h)) return '광장 밖에는 놓을 수 없어요.';
  if (villaBoxBlocked(f[0], f[1], f[0] + f[2], f[1] + f[3])) return '분수, 연못, 나무 같은 기본 시설과 겹쳐요.';
  if (others.some(o => plazaOverlap(f, plazaRect(o)))) return '다른 장식과 겹쳐요.';
  return '';
}

function normalizePlaza(raw) {
  const src = raw && typeof raw === 'object' ? raw : {}, items = [];
  Object.values(src.items || {}).forEach(v => {
    if (!v || !plazaDef(v.type) || !Number.isFinite(v.x) || !Number.isFinite(v.y) || items.length >= PLAZA_MAX) return;
    const it = { type: v.type, x: Math.round(v.x), y: Math.round(v.y) };
    if (!plazaPlaceError(it, items)) items.push(it);
  });
  return { season: Object.prototype.hasOwnProperty.call(PLAZA_SEASONS, src.season) ? src.season : 'none', items };
}

function plazaBoxBlocked(items, x0, y0, x1, y1) {
  return items.some(it => !PLAZA_ITEMS[it.type].flat && plazaOverlap([x0, y0, x1 - x0, y1 - y0], plazaRect(it)));
}
const plazaFootY = it => { const f = plazaRect(it); return f[1] + f[3]; };

function drawPlazaItem(g, it, opt = {}) {
  const def = PLAZA_ITEMS[it.type], T = GAME.TILE;
  if (def.prop) { drawVillaProp(g, { ...def.prop, x: it.x / T, y: it.y / T }, opt); return; }
  const R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(it.x + x, it.y + y, w, h); };
  const blob = (w, h, y, col) => { const l = -Math.floor(w / 2); R(l + 2, y, w - 4, h, col); R(l, y + 2, w, h - 4, col); };
  if (!def.flat) R(def.foot[0] - 1, -1, def.foot[2] + 2, 3, 'rgba(30,45,25,.28)');
  def.draw(R, blob, { t: opt.time || 0, night: !!opt.night });
}

function drawPlazaGlow(g, items, strength) {
  g.save(); g.globalCompositeOperation = 'lighter';
  items.forEach(it => {
    const l = PLAZA_ITEMS[it.type].light; if (!l) return;
    const x = it.x + l[0], y = it.y + l[1], r = l[2], d = g.createRadialGradient(x, y, 2, x, y, r);
    d.addColorStop(0, `rgba(255,224,120,${.4 * strength})`); d.addColorStop(1, 'rgba(255,224,120,0)');
    g.fillStyle = d; g.fillRect(x - r, y - r, r * 2, r * 2);
  });
  g.restore();
}

// 화면 전체에 흩날리는 계절 효과 (w, h: 화면 크기 / cx, cy: 카메라 위치)
function drawPlazaSeason(g, season, t, w, h, cx = 0, cy = 0, night = false) {
  if (season === 'none' || (season === 'summer' && !night)) return;
  const wrap = (v, m) => ((v % m) + m) % m, n = Math.round(w * h / (season === 'summer' ? 3200 : 1400));
  for (let i = 0; i < n; i++) {
    const a = (i * 73.13) % 1 * w + i * 37.7, b = i * 53.9, sp = 10 + i % 5 * 4;
    if (season === 'summer') {
      const on = Math.sin(t * 1.5 + i * 2.1); if (on < 0) continue;
      const x = wrap(a + Math.sin(t * .5 + i) * 14 - cx, w), y = wrap(b * 1.7 + Math.cos(t * .4 + i) * 10 - cy, h);
      g.fillStyle = `rgba(220,255,120,${(.9 * on).toFixed(2)})`; g.fillRect(Math.round(x), Math.round(y), 2, 2); continue;
    }
    const x = Math.round(wrap(a + Math.sin(t * .9 + i) * 8 + (season === 'winter' ? 0 : t * 5) - cx, w)), y = Math.round(wrap(b * 1.7 + t * sp - cy, h));
    g.fillStyle = { spring: ['#FFC2DA', '#F08BB4'], autumn: ['#E0703A', '#F2C230', '#B5472F'], winter: ['#FFFFFF', '#E3EEF8'] }[season][i % (season === 'autumn' ? 3 : 2)];
    g.fillRect(x, y, season === 'winter' && i % 3 ? 1 : 2, season === 'winter' && i % 3 ? 1 : (Math.floor(t * 3 + i) % 2 ? 2 : 1));
  }
}
