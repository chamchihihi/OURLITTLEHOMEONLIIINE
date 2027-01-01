// ===== 캐릭터 16x16 (머리 위 동물 자리까지 16x20) : 글자 격자 + 검은 외곽선 + 평평한 색 =====
// # 외곽선(눈)  h 머리  q 까까머리  s 피부  L 연두  n 남색  z 지퍼  p 바지  g 안경테  v 안경알  b 신발
const PAL0 = { '#': '#000000', s: '#FFE4CD', L: '#B5E61D', n: '#2F3544', z: '#1B2030', p: '#2B3350', b: '#3B2A20', g: '#4A4A55', v: '#E4F2FF' };
const FRONT = ["................","................","....hhhhhhh.....","...hhhhhhhhh....","...hhhhhhhhh....","...hhhhhhhhh....","...#hhhhshh#....","..#ss#sss#ss#...","..#sssssssss#...","..#sssssssss#...","...#########....","","","","....#bb#bb#.....","....###.###....."];
const BACK_HEAD = ["...#hhhhhhh#....","..#hhhhhhhhh#...","..#hhhhhhhhh#...","..#hhhhhhhhh#..."];
const SIDE_HEAD = ["...#hhhhhhhs#...","..#hhhhss#ss#...","..#hhhhsssss#...","..#hhhhsssss#..."];
const LEGS = [["....#bb#bb#.....","....###.###....."],["....#bb#.bb#....","....###..###...."],["...#bb#.bb#.....","...###..###....."]];
const BODY = { // [11, 12, 13번째 줄]  (앞 / 뒤 / 옆)
  winter: { down: ["....#nLzLn#.....","...#nLLzLLn#....","...#sLpppLs#...."], up: ["....#nLLLn#.....","...#nLLLLLn#....","...#sLpppLs#...."], side: ["....#LLLnn#.....","....#LLLnn#.....","....#ppLps#....."] },
  summer: { down: ["....#LLLLL#.....","...#sLLLLLs#....","...#sLpppLs#...."], up: ["....#LLLLL#.....","...#sLLLLLs#....","...#sLpppLs#...."], side: ["....#LLLLL#.....","....#LLLLs#.....","....#ppLps#....."] },
  gray:   { down: ["....#ccccc#.....","...#scccccs#....","...##ppppp##...."], up: ["....#ccccc#.....","...#scccccs#....","...##ppppp##...."], side: ["....#ccccc#.....","....#ccccs#.....","....#ppppp#....."] },
};
const SHOW_HEAD_ANIMALS = false; // 리뉴얼: 머리 위 동물 장식 숨김 (데이터는 보존)
const ANIMAL = { // 머리 위에 올라가는 동물 6x4
  redpanda: { c: { R: '#C8602A', W: '#FFF4E6', K: '#2A1A14' }, r: ["WR..RW", "RRRRRR", "RKRRKR", ".RWWR."] },
  raccoon:  { c: { G: '#8C8C98', W: '#F2F2F2', K: '#2A2A2A' }, r: ["G....G", "GGGGGG", "KKGGKK", ".GWWG."] },
  monkey:   { c: { B: '#7A4B2A', T: '#E8C19A', K: '#2A1A14' }, r: ["BB..BB", "BBBBBB", "BTKKTB", ".TTTT."] },
  koreanDragon: { c: { T: '#2F8F83', G: '#E7C65A', K: '#214D4A' }, r: ["...TGG....GTT...", "..TGGTTTTTTGGT..", ".TGKTTTTTTTTKGT.", "TTTTTTTTTTTTTTTT"] },
  corgi: { c: { B: '#B97845', T: '#F4D8B5', K: '#2A1A14' }, r: ["BT....TB", "BBBBBBBB", "BKBBBBKB", ".BTTTTB."] },
  chihuahua: { c: { B: '#D9AD78', T: '#F4D8B5', K: '#2A1A14' }, r: ["BT....TB", "BBBBBBBB", "BKBBBKBB", ".BTTTTB."] },
  crocodile: { c: { G: '#4F6D5A', T: '#8CA58B', K: '#20352A' }, r: ["GG....GG", "GGGGGGGG", "GKGGGGKG", ".GTTTTG."] },
  panda: { c: { W: '#F2F2F2', K: '#2A2A2A' }, r: ["WK....KW", "WWWWWWWW", "KKWWWWKK", ".WKKKKW."] },
  snake: { c: { G: '#4F9D69', T: '#D9AD78', K: '#20352A' }, r: ["GG....GG", ".GGGGGG.", "..GKKG..", ".TTTTT."] },
  cat: { c: { G: '#9EB9CA', T: '#F4D8B5', K: '#2A2A2A' }, r: ["GT....TG", "GGGGGGGG", "GKKGGKKG", ".GTTTTG."] },
  squirrel: { c: { B: '#A8663E', T: '#E8C19A', K: '#2A1A14' }, r: ["BB....BB", "BBBBBBBB", "BKBBBKBB", ".BTTTTB."] },
  guineaPig: { c: { W: '#F2F2F2', B: '#D8A6A6', K: '#2A2A2A' }, r: ["WB....BW", "BBBBBBBB", "WKKBBKKW", ".BWWWWB."] },
  orca: { c: { K: '#1F2933', W: '#F2F2F2', B: '#547B9B' }, r: ["KB....BK", "KKKKKKKK", "KWKKKKWK", ".KWWWWK."] },
  parrot: { c: { G: '#4F9D69', R: '#D65C4D', Y: '#E7C65A', K: '#2A2A2A' }, r: ["GR....RG", "GGGGGGGG", "GKGGGGKG", ".RYYYYR."] },
  dog: { c: { B: '#C1844F', T: '#F4D8B5', K: '#2A1A14' }, r: ["BT....TB", "BBBBBBBB", "BKBBBKBB", ".BTTTTB."] },
  pigeon: { c: { G: '#A7A7A7', W: '#F2F2F2', K: '#2A2A2A' }, r: ["GW....WG", "GGGGGGGG", "GKGGGGKG", ".GWWWWG."] },
  otter: { c: { B: '#8B6A55', T: '#D9AD78', K: '#2A1A14' }, r: ["BT....TB", "BBBBBBBB", "BKBBBKBB", ".BTTTTB."] },
  owl: { c: { B: '#8B6A55', W: '#FFF4E6', K: '#2A1A14' }, r: ["BW....WB", "BBBBBBBB", "KWBWWBWK", ".BWWWWB."] },
  gecko: { c: { G: '#76A85B', T: '#D9AD78', K: '#2A2A2A' }, r: ["GG....GG", "GGGGGGGG", "GKGGGGKG", ".GTTTTG."] },
  crow: { c: { K: '#20242B', B: '#547B9B', W: '#F2F2F2' }, r: ["KB....BK", "KKKKKKKK", "KWBKKBWK", ".KBBBBK."] },
  rabbit: { c: { W: '#F2F2F2', P: '#D8A6A6', K: '#2A2A2A' }, r: ["W....W", "WWWWWW", "WKPPKW", ".WPPW."] },
  westernDragon: { c: { G: '#4F6D5A', R: '#D65C4D', K: '#20352A' }, r: ["GR..RG", "GGGGGG", "GKRKGG", ".GRRG."] },
};
const STY = { // top 윗머리 / fr 앞머리 / side 옆머리 줄 수 / tail 포니테일
  short: {}, bob: { side: 3 }, mid: { side: 5 }, long: { side: 7 }, pony: { tail: 4 }, longpony: { tail: 7 },
  bowl: { fr: 'bowl', side: 2 }, buzz: { fr: 'buzz' }, perm: { top: 'perm' }, messy: { top: 'messy' },
  shortbangs: { fr: 'short' }, tinybangs: { fr: 'tiny' }, part: { fr: 'part' }, slick: { fr: 'slick' }, me: { top: 'me' },
};
function mix(a, b, f) { const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16);
  const m = (s) => Math.round(((x >> s) & 255) * (1 - f) + ((y >> s) & 255) * f);
  return '#' + [16, 8, 0].map(s => m(s).toString(16).padStart(2, '0')).join(''); }

function rowsFor(spec, dir, seasonOverride) {
  const st = STY[spec.style] || {};
  const view = dir === 'up' ? 'up' : dir === 'down' ? 'down' : 'side';
  const season = seasonOverride || GAME.season;
  const key = spec.outfit === 'gray' ? 'gray' : season;
  const R = FRONT.slice();
  if (view === 'up') for (let i = 0; i < 4; i++) R[6 + i] = BACK_HEAD[i];
  if (view === 'side') for (let i = 0; i < 4; i++) R[6 + i] = SIDE_HEAD[i];
  [11, 12, 13].forEach((y, i) => R[y] = BODY[key][view][i]);
  const A = R.map(r => r.split(''));
  const set = (y, x, c) => { if (y >= 0 && y < 16 && x >= 0 && x < 16) A[y][x] = c; };
  const row = (y, s) => { A[y] = s.split(''); };
  // 윗머리
  if (st.top === 'perm') for (const y of [3, 4, 5]) row(y, "..hhhhhhhhhhh...");
  if (st.top === 'messy') row(1, "....h.h.h.h.....");
  if (st.top === 'me') { row(2, ".....hhhhh......"); row(3, "....hhhhhhh....."); }
  // 앞머리 (앞모습만)
  if (view === 'down') {
    if (st.fr === 'bowl') row(6, "...#hhhhhhh#....");
    if (st.fr === 'short') row(6, "...#hsssssh#....");
    if (st.fr === 'tiny') { row(5, "...hhhsssshh...."); row(6, "...#hsssssh#...."); }
    if (st.fr === 'part') { row(5, "...hhhshhhhh...."); row(6, "...#hhshhhh#...."); }
    if (st.fr === 'slick') row(6, "...#hhsssss#....");
  }
  // 옆머리 / 긴 머리
  const n = st.side || 0;
  if (n) for (let y = 7; y <= 6 + n; y++) {
    if (view === 'down') { if (y <= 9) { set(y, 3, 'h'); set(y, 11, 'h'); } else { set(y, 2, 'h'); set(y, 12, 'h'); } }
    if (view === 'side') { if (y >= 10) { set(y, 2, 'h'); set(y, 3, 'h'); } else if (y >= 8) set(y, 3, 'h'); }
  }
  // 포니테일
  if (st.tail) {
    const t = st.tail;
    if (view === 'down') [[4,12],[5,12],[5,13],[6,13],[7,13]].forEach(([y, x]) => set(y, x, 'h'));
    if (view === 'up') for (let y = 10; y <= 9 + t; y++) { set(y, 7, 'h'); set(y, 8, 'h'); }
    if (view === 'side') { set(5, 1, 'h'); set(6, 1, 'h'); for (let y = 7; y <= 6 + t; y++) { set(y, 0, 'h'); set(y, 1, 'h'); } }
  }
  // 안경 (눈 양옆은 흰 알, 아래는 테)
  if (spec.glasses && view === 'down') {
    [[7,4,'v'],[7,6,'v'],[7,7,'g'],[7,8,'v'],[7,10,'v'],[8,4,'g'],[8,5,'g'],[8,6,'g'],[8,8,'g'],[8,9,'g'],[8,10,'g']].forEach(([y, x, c]) => set(y, x, c)); }
  if (spec.glasses && view === 'side') {
    [[7,7,'g'],[7,8,'v'],[7,10,'v'],[8,8,'g'],[8,9,'g'],[8,10,'g']].forEach(([y, x, c]) => set(y, x, c)); }
  return A.map(r => r.join(''));
}

const _cache = {};
let _remotePixelEdits = null;

function setRemotePixelEdits(editsObj) {
  _remotePixelEdits = editsObj || {};
  clearSpriteCache();
}

function clearSpriteCache(residentId) {
  Object.keys(_cache).forEach(k => {
    if (!residentId || k.startsWith(residentId + ',')) {
      delete _cache[k];
    }
  });
}

function getEffectivePixelEdits() {
  if (_remotePixelEdits !== null) return _remotePixelEdits;
  try {
    return JSON.parse(localStorage.getItem('olh_pixel_edits_v1') || '{}');
  } catch {
    return {};
  }
}

function makeBaseSprite(spec, dir, frame, seasonOverride) {
  const season = seasonOverride || GAME.season;
  const gray = spec.outfit === 'gray';
  const pal = Object.assign({}, PAL0, { h: spec.hair, q: mix(spec.hair, spec.skin, .5), s: spec.skin });
  if (gray) { pal.c = '#3A3A3A'; pal.p = '#8A8A8A'; }
  const c = document.createElement('canvas'); c.width = 16; c.height = 20;
  const g = c.getContext('2d');
  const put = (rows, oy, colors, ox = 0) => rows.forEach((r, y) => [...r].forEach((ch, x) => {
    if (ch === '.' || !colors[ch] || ox + x < 0 || ox + x >= 16) return; g.fillStyle = colors[ch]; g.fillRect(ox + x, oy + y, 1, 1); }));
  const rows = rowsFor(spec, dir, season);
  rows[14] = LEGS[frame][0]; rows[15] = LEGS[frame][1];
  if (spec.style === 'buzz') for (let y = 2; y <= 6; y++) rows[y] = rows[y].replace(/h/g, 'q');
  const body = dir === 'left' ? rows.map(r => [...r].reverse().join('')) : rows;
  put(body, 4, pal);
  const animalIds = !SHOW_HEAD_ANIMALS ? [] : Array.isArray(spec.headAnimals)
    ? spec.headAnimals
    : (spec.headAnimal ? [spec.headAnimal] : []);
  const slots = animalIds.length === 3 ? [0, 5, 10] : animalIds.length === 2 ? [0, 10] : [0];
  animalIds.forEach((animalId, index) => {
    const an = ANIMAL[animalId];
    if (an) put(an.r, 2, Object.assign({}, an.c), slots[index] || 0);
  });
  return c;
}

function makeSprite(spec, dir, frame, seasonOverride) {
  const season = seasonOverride || GAME.season;
  const key = [spec.id, dir, frame, season].join();
  if (_cache[key]) return _cache[key];
  const c = makeBaseSprite(spec, dir, frame, season);
  const g = c.getContext('2d');
  // Firebase 또는 로컬 도트 수정 패치 적용 (오른쪽 옆모습 기준 -> 왼쪽 자동 좌우 반전)
  try {
    const edits = getEffectivePixelEdits();
    const patchDir = (dir === 'left' || dir === 'right') ? 'right' : dir;
    const patch = edits[String(spec.id)] && edits[String(spec.id)][patchDir];
    if (patch) {
      const image = g.getImageData(0, 0, 16, 20);
      for (const [index, color] of Object.entries(patch)) {
        const i = Number(index);
        if (!Number.isInteger(i) || i < 0 || i >= 320) continue;
        const sourceX = i % 16, y = Math.floor(i / 16);
        const x = dir === 'left' ? 15 - sourceX : sourceX;
        const offset = (y * 16 + x) * 4;
        if (color === null || color === '__ERASE__') image.data.set([0, 0, 0, 0], offset);
        else if (typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color)) {
          const n = parseInt(color.slice(1), 16);
          image.data.set([(n >> 16) & 255, (n >> 8) & 255, n & 255, 255], offset);
        }
      }
      g.putImageData(image, 0, 0);
    }
  } catch (e) { console.warn('캐릭터 도트 수정 데이터를 불러오지 못했습니다.', e); }
  return (_cache[key] = c);
}

function drawChar(ctx, spec, x, y, dir, moving, t, seasonOverride) {
  const frame = moving ? (Math.floor(t * 7) % 2) + 1 : 0;
  ctx.drawImage(makeSprite(spec, dir, frame, seasonOverride), Math.round(x - 8), Math.round(y - 20 + (moving && frame === 1 ? -1 : 0)));
}
