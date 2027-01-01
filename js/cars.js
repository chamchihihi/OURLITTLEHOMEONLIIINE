// ===== 자동차 도트 (옆 32x20 / 앞·뒤 20x20) : 차체 모양 + 부품 + 직접 찍은 도트 =====
// 옆모습은 오른쪽 기준으로 그리고, 왼쪽은 자동으로 좌우 반전합니다. (캐릭터와 같은 방식)
const MAX_CARS_PER_RESIDENT = 3;
const CAR_VIEWS = { side: { w: 32, h: 20 }, front: { w: 20, h: 20 }, back: { w: 20, h: 20 } };

// rows: top번째 줄부터 [왼쪽 끝, 오른쪽 끝] / belt: 창문이 끝나는 줄 / pillars: 창문 기둥 x / wheels: 바퀴 왼쪽 x
// front: 앞·뒤 모습의 { top 지붕 줄, belt 보닛 줄, roof 지붕 너비, body 차체 너비 }
// seats: 운전자 말고 탈 수 있는 사람 수 / bed: 2번 자리부터 짐칸
const CAR_BODIES = {
  compact: { name: '해치백', seats: 3, top: 4, belt: 9, pillars: [14], wheels: [6, 20],
    rows: [[9, 19], [8, 21], [7, 22], [6, 23], [5, 24], [5, 27], [4, 28], [4, 28], [4, 28], [4, 28], [4, 28], [5, 27]],
    front: { top: 4, belt: 10, roof: 10, body: 14 } },
  sedan: { name: '세단', seats: 3, top: 6, belt: 10, pillars: [15], wheels: [4, 21],
    rows: [[10, 19], [9, 21], [8, 22], [7, 23], [2, 28], [1, 29], [1, 30], [1, 30], [1, 30], [2, 29]],
    front: { top: 6, belt: 11, roof: 10, body: 16 } },
  suv: { name: 'SUV', seats: 3, top: 3, belt: 8, pillars: [9, 16], wheels: [4, 21],
    rows: [[4, 20], [3, 21], [3, 22], [2, 23], [2, 24], [2, 29], [2, 30], [2, 30], [2, 30], [2, 30], [2, 30], [2, 30], [3, 29]],
    front: { top: 3, belt: 9, roof: 12, body: 16 } },
  sports: { name: '스포츠카', seats: 1, top: 8, belt: 11, pillars: [14], wheels: [4, 22],
    rows: [[11, 17], [9, 20], [7, 22], [2, 27], [1, 29], [1, 30], [1, 30], [2, 30]],
    front: { top: 8, belt: 12, roof: 10, body: 16 } },
  pickup: { name: '픽업트럭', seats: 3, bed: true, top: 4, belt: 9, pillars: [], wheels: [4, 21],
    rows: [[13, 21], [13, 22], [12, 23], [12, 24], [12, 24], [1, 29], [1, 30], [1, 30], [1, 30], [1, 30], [1, 30], [2, 29]],
    front: { top: 4, belt: 10, roof: 12, body: 16 } },
  van: { name: '미니밴', seats: 5, top: 2, belt: 8, pillars: [9, 17], wheels: [4, 21],
    rows: [[3, 23], [2, 25], [2, 26], [2, 27], [2, 27], [2, 28], [2, 29], [2, 30], [2, 30], [2, 30], [2, 30], [2, 30], [2, 30], [3, 29]],
    front: { top: 2, belt: 9, roof: 14, body: 16 } },
  // ev: 유리 지붕, 얇은 조명, 그릴 없는 앞모습
  roadster: { name: '테슬라 로드스터', seats: 1, ev: true, fly: true, top: 7, belt: 11, pillars: [15], wheels: [4, 22],
    rows: [[12, 17], [10, 20], [8, 22], [5, 24], [2, 27], [1, 29], [1, 30], [1, 30], [2, 30]],
    front: { top: 7, belt: 12, roof: 8, body: 18 } },
};

const CAR_PARTS = {
  wheel: {
    basic:   { name: '기본',     tire: '#24242C', rim: '#B9BEC8', hub: '#6C7280' },
    sport:   { name: '스포츠',   tire: '#17171D', rim: '#E5484D', hub: '#F4F4F4' },
    gold:    { name: '골드',     tire: '#24242C', rim: '#F2C230', hub: '#A87412' },
    flower:  { name: '플라워',       tire: '#4A3A4A', rim: '#FFB6D0', hub: '#FFE14D' },
    offroad: { name: '오프로드', tire: '#2B2620', rim: '#5B5347', hub: '#A89B82', knobs: true },
    b_neon:  { name: '네온',     tire: '#1B1830', rim: '#3CF0E0', hub: '#FF5FD2' },
    d_diamond: { name: '다이아', tire: '#35415C', rim: '#BFEFFF', hub: '#FFFFFF' },
  },
  window: {
    clear: { name: '투명',   glass: '#A9D8EA', shine: '#E8F8FF' },
    dark:  { name: '선팅',   glass: '#35415C', shine: '#5D6D91' },
    pink:  { name: '로즈',   glass: '#F4B6CF', shine: '#FFE6F0' },
    sunset:{ name: '앰버',   glass: '#F2A65A', shine: '#FFE0A3' },
    c_holo: { name: '홀로그램', glass: '#B9A2FF', shine: '#9FFFE8' },
  },
  light: {
    yellow: { name: '노랑', color: '#FFE680' },
    white:  { name: '하양', color: '#FFFFFF' },
    blue:   { name: '파랑', color: '#7FD4FF' },
    green:  { name: '연두', color: '#C4F55A' },
    a_pink: { name: '핑크', color: '#FF8FC8' },
  },
  spoiler: { none: { name: '없음' }, small: { name: '립 스포일러' }, big: { name: 'GT 윙' } },
  pattern: { none: { name: '없음' }, stripe: { name: '줄무늬' }, twotone: { name: '투톤' }, checker: { name: '체크' }, b_starry: { name: '별무늬' }, c_flame: { name: '불꽃' } },
  roof:    { none: { name: '없음' }, rack: { name: '루프랙' }, siren: { name: '경광등' }, a_duck: { name: '러버덕' }, b_taxi: { name: '택시 표시등' }, d_crown: { name: '왕관' } },
};

const CAR_COLORS = ['#E5484D', '#F2853D', '#F2C230', '#7DBB4B', '#3FA7A0', '#4A86D9', '#7A5CC9', '#F08BB4', '#F4F1E8', '#8C929E', '#3A3F4D', '#8A5A3B'];

// 기본 자동차 (제작실에서 출발점으로 사용)
const DEFAULT_CARS = [
  { name: '해치백', body: 'compact', color: '#E5484D', accent: '#F4F1E8', wheel: 'basic', window: 'clear', light: 'yellow', spoiler: 'none', pattern: 'none', roof: 'none' },
  { name: '세단',   body: 'sedan', color: '#4A86D9', accent: '#F4F1E8', wheel: 'basic', window: 'clear', light: 'white', spoiler: 'none', pattern: 'none', roof: 'none' },
  { name: 'SUV',   body: 'suv', color: '#7DBB4B', accent: '#3A3F4D', wheel: 'offroad', window: 'dark', light: 'yellow', spoiler: 'none', pattern: 'twotone', roof: 'rack' },
  { name: '스포츠카',   body: 'sports', color: '#F2C230', accent: '#3A3F4D', wheel: 'sport', window: 'dark', light: 'blue', spoiler: 'big', pattern: 'stripe', roof: 'none' },
  { name: '픽업트럭', body: 'pickup', color: '#8A5A3B', accent: '#F4F1E8', wheel: 'offroad', window: 'clear', light: 'yellow', spoiler: 'none', pattern: 'none', roof: 'none' },
  { name: '미니밴',   body: 'van', color: '#F08BB4', accent: '#F4F1E8', wheel: 'flower', window: 'clear', light: 'white', spoiler: 'none', pattern: 'twotone', roof: 'none' },
  { name: '테슬라 로드스터', body: 'roadster', color: '#E5484D', accent: '#3A3F4D', wheel: 'basic', window: 'dark', light: 'white', spoiler: 'none', pattern: 'none', roof: 'none' },
];

// 후미등: 붉은 차체에서는 묻히지 않게 진한 색 사용
const tailLightColor = color => {
  const n = parseInt(color.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  return r > 180 && g < 110 && b < 110 ? '#8E1B22' : '#D93636';
};

const isHexColor = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);

// 저장된 값이 비었거나 잘못돼도 항상 그릴 수 있는 자동차로 정리
function normalizeCar(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const base = DEFAULT_CARS[0];
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const car = {
    name: String(src.name || '').trim().slice(0, 12) || '내 자동차',
    body: has(CAR_BODIES, src.body) ? src.body : base.body,
    color: isHexColor(src.color) ? src.color : base.color,
    accent: isHexColor(src.accent) ? src.accent : base.accent,
    pixels: {},
  };
  Object.keys(CAR_PARTS).forEach(k => { car[k] = has(CAR_PARTS[k], src[k]) ? src[k] : base[k]; });
  Object.keys(CAR_VIEWS).forEach(v => {
    const patch = src.pixels && src.pixels[v];
    if (!patch) return;
    const max = CAR_VIEWS[v].w * CAR_VIEWS[v].h, clean = {};
    Object.entries(patch).forEach(([i, c]) => {
      if (/^\d+$/.test(i) && Number(i) < max && (isHexColor(c) || c === '__ERASE__')) clean[i] = c;
    });
    if (Object.keys(clean).length) car.pixels[v] = clean;
  });
  return car;
}

function carGrid(w, h) {
  const a = Array.from({ length: h }, () => Array(w).fill(null));
  const set = (x, y, c) => { if (x >= 0 && y >= 0 && x < w && y < h) a[y][x] = c; };
  const rect = (x, y, rw, rh, c) => { for (let j = 0; j < rh; j++) for (let i = 0; i < rw; i++) set(x + i, y + j, c); };
  // 칠해진 모양 바깥쪽에 검은 외곽선
  const outline = () => {
    const src = a.map(r => r.slice());
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (src[y][x]) continue;
      if ((src[y][x - 1]) || (src[y][x + 1]) || (src[y - 1] && src[y - 1][x]) || (src[y + 1] && src[y + 1][x])) a[y][x] = '#000000';
    }
  };
  return { a, set, rect, outline, get: (x, y) => (a[y] ? a[y][x] : null) };
}

function paintPattern(g, car, x0, x1, belt, bottom) {
  for (let y = belt; y <= bottom; y++) for (let x = x0; x <= x1; x++) {
    if (!g.get(x, y)) continue;
    if (car.pattern === 'twotone' && y >= belt + 3) g.set(x, y, y === bottom ? mix(car.accent, '#000000', .25) : car.accent);
    if (car.pattern === 'stripe' && y === belt + 2) g.set(x, y, car.accent);
    if (car.pattern === 'b_starry' && y < bottom && (x * 3 + y * 5) % 11 === 0) g.set(x, y, '#FFF3B0');
    if (car.pattern === 'c_flame' && y >= belt + 1 && y < bottom && y - belt >= [3, 2, 1, 2][x % 4]) g.set(x, y, y >= belt + 4 ? '#E5484D' : y === belt + 3 ? '#F2853D' : '#F2C230');
    if (car.pattern === 'checker' && (y === belt + 2 || y === belt + 3) && (x + y) % 2) g.set(x, y, car.accent);
  }
}

function paintWheel(g, x, kind, frame) {
  const y = 13;
  [[1, 4], [0, 6], [0, 6], [0, 6], [0, 6], [1, 4]].forEach(([dx, n], j) => g.rect(x + dx, y + j, n, 1, kind.tire));
  g.rect(x + 1, y + 1, 4, 4, kind.rim);
  g.rect(x + 2, y + 2, 2, 2, kind.hub);
  // 달릴 때 바퀴살이 돌아가 보이도록 두 프레임
  (frame % 2 ? [[1, 1], [4, 4]] : [[4, 1], [1, 4]]).forEach(([dx, dy]) => g.set(x + dx, y + dy, kind.tire));
  if (kind.knobs) [[0, 0], [5, 0], [0, 5], [5, 5]].forEach(([dx, dy]) => g.set(x + dx, y + dy, kind.tire));
}

// 상점 지붕 장식 (x: 가운데 왼쪽 칸, y: 지붕 바로 윗줄). 옆·앞·뒤 모습이 같이 씀
function paintRoofToy(g, kind, x, y) {
  if (kind === 'a_duck') { g.rect(x - 1, y, 4, 1, '#F2C230'); g.rect(x + 1, y - 1, 2, 1, '#FFE14D'); g.set(x + 3, y - 1, '#F2853D'); }
  if (kind === 'b_taxi') { g.rect(x - 2, y, 6, 1, '#F2C230'); g.rect(x - 1, y - 1, 4, 1, '#FFF0A0'); }
  if (kind === 'd_crown') { g.rect(x - 2, y, 6, 1, '#E0AC22'); [x - 2, x, x + 1, x + 3].forEach(i => g.set(i, y - 1, '#FFE14D')); g.set(x, y, '#E5484D'); }
}

function carSideGrid(car, frame) {
  const g = carGrid(32, 20), b = CAR_BODIES[car.body];
  const dark = mix(car.color, '#000000', .25), lite = mix(car.color, '#FFFFFF', .4);
  const win = CAR_PARTS.window[car.window], bottom = b.top + b.rows.length - 1;
  const row = y => b.rows[y - b.top];
  b.rows.forEach(([x0, x1], i) => g.rect(x0, b.top + i, x1 - x0 + 1, 1, car.color));
  paintPattern(g, car, 0, 31, b.belt, bottom);
  const [bl, br] = row(bottom);
  if (car.pattern !== 'twotone') g.rect(bl, bottom, br - bl + 1, 1, dark);
  g.rect(row(b.top)[0] + 1, b.top, row(b.top)[1] - row(b.top)[0] - 1, 1, lite);
  // 창문
  for (let y = b.top + 1; y < b.belt; y++) {
    const [x0, x1] = row(y);
    for (let x = x0 + 2; x <= x1 - 1; x++) if (!b.pillars.includes(x)) g.set(x, y, y === b.top + 1 ? win.shine : win.glass);
  }
  // 문 손잡이 · 문 틈
  const door = b.pillars.length ? b.pillars[b.pillars.length - 1] : 13;
  g.rect(door, b.belt + 1, 1, bottom - b.belt - 1, dark);
  g.rect(door + 2, b.belt + 1, 2, 1, dark);
  // 픽업 짐칸
  if (car.body === 'pickup') g.rect(2, b.belt, 9, 1, dark);
  // 조명
  const ly = b.belt + 2;
  g.rect(row(ly)[1] - 1, ly, 2, 2, CAR_PARTS.light[car.light].color);
  g.rect(row(ly)[0], ly, 1, 2, tailLightColor(car.color));
  if (b.ev) {
    g.rect(row(b.top)[0], b.top, row(b.top)[1] - row(b.top)[0] + 1, 1, '#1E2430'); g.rect(13, b.top, 2, 1, '#5D6D91');
    g.rect(row(ly)[1] - 1, ly, 2, 2, car.color); g.rect(row(ly)[0], ly, 1, 2, car.color);
    g.rect(26, b.belt + 1, 4, 1, CAR_PARTS.light[car.light].color); g.rect(1, b.belt + 1, 4, 1, tailLightColor(car.color));
    g.rect(4, b.belt, 20, 1, lite); g.rect(bl, bottom, br - bl + 1, 1, '#24242C');
  }
  // 스포일러 (뒤쪽 = 왼쪽)
  const sx = b.rows[0][0], tall = sx <= 5;
  const tail = tall ? b.top : b.belt;
  const tx = row(tail)[0];
  if (car.spoiler === 'small') { g.rect(Math.max(1, tx - 1), tail - 1, 4, 1, car.accent); }
  if (car.spoiler === 'big') {
    if (tall) { g.rect(1, tail - 1, 6, 1, car.accent); g.set(1, tail, car.accent); }
    else { g.rect(Math.max(1, tx - 1), tail - 4, 6, 1, car.accent); g.rect(tx + 2, tail - 3, 1, 3, dark); }
  }
  // 지붕 장식
  const [rx0, rx1] = b.rows[0], mid = Math.floor((rx0 + rx1) / 2);
  if (car.roof === 'rack') { g.rect(rx0 + 1, b.top - 1, rx1 - rx0 - 1, 1, '#A89B82'); }
  paintRoofToy(g, car.roof, mid, b.top - 1);
  if (car.roof === 'siren') { g.rect(mid - 1, b.top - 1, 2, 1, '#E5484D'); g.rect(mid + 1, b.top - 1, 2, 1, '#4A86D9'); }
  g.outline();
  b.wheels.forEach(x => { g.rect(x, 12, 6, 1, '#000000'); paintWheel(g, x, CAR_PARTS.wheel[car.wheel], frame); });
  return g.a;
}

function carFaceGrid(car, back) {
  const g = carGrid(20, 20), f = CAR_BODIES[car.body].front;
  const dark = mix(car.color, '#000000', .25), lite = mix(car.color, '#FFFFFF', .4);
  const win = CAR_PARTS.window[car.window], wheel = CAR_PARTS.wheel[car.wheel];
  const bottom = 16, bx = (20 - f.body) / 2, rx = (20 - f.roof) / 2;
  // 바퀴 먼저 (차체 아래로 살짝 보임)
  g.rect(bx, 15, 3, 4, wheel.tire); g.rect(bx + f.body - 3, 15, 3, 4, wheel.tire);
  for (let y = f.top; y < f.belt; y++) {
    const grow = Math.min(Math.floor((f.body - f.roof) / 2), Math.floor((y - f.top) / 2));
    g.rect(rx - grow, y, f.roof + grow * 2, 1, car.color);
    if (y > f.top) g.rect(rx - grow + 1, y, f.roof + grow * 2 - 2, 1, y === f.top + 1 ? win.shine : win.glass);
  }
  g.rect(rx + 1, f.top, f.roof - 2, 1, lite);
  g.rect(bx, f.belt, f.body, bottom - f.belt + 1, car.color);
  paintPattern(g, car, bx, bx + f.body - 1, f.belt, bottom);
  if (car.pattern === 'stripe') { g.rect(9, f.belt, 2, bottom - f.belt, car.accent); g.rect(9, f.top, 2, 1, car.accent); }
  if (car.pattern !== 'twotone') g.rect(bx, bottom, f.body, 1, dark);
  const ly = f.belt + 1, lamp = back ? tailLightColor(car.color) : CAR_PARTS.light[car.light].color;
  g.rect(bx + 1, ly, 3, 2, lamp); g.rect(bx + f.body - 4, ly, 3, 2, lamp);
  if (back) { g.rect(8, bottom - 2, 4, 2, '#F4F1E8'); g.rect(9, bottom - 1, 2, 1, '#6C7280'); }
  else { g.rect(7, bottom - 2, 6, 1, '#24242C'); }
  if (CAR_BODIES[car.body].ev) {
    g.rect(bx, ly, f.body, 2, car.color); paintPattern(g, car, bx, bx + f.body - 1, f.belt, f.belt + 2);
    g.rect(rx, f.top, f.roof, 1, '#1E2430'); g.rect(bx + 1, f.belt, f.body - 2, 1, lite);
    if (back) g.rect(bx + 1, ly, f.body - 2, 1, lamp);
    else {
      g.rect(bx + 1, ly, 4, 1, lamp); g.rect(bx + f.body - 5, ly, 4, 1, lamp); g.rect(9, ly, 2, 1, '#E6E9ED');
      g.rect(7, bottom - 2, 6, 1, car.pattern === 'twotone' ? car.accent : car.color); g.rect(bx + 2, bottom - 1, 3, 1, '#24242C'); g.rect(bx + f.body - 5, bottom - 1, 3, 1, '#24242C');
    }
    g.rect(bx, bottom, f.body, 1, '#24242C');
  }
  if (car.spoiler === 'small' && back) g.rect(bx + 1, f.belt - 1, f.body - 2, 1, car.accent);
  if (car.spoiler === 'big') {
    const y = f.belt - 3;
    if (back) { g.rect(bx, y, f.body, 1, car.accent); g.rect(bx + 2, y + 1, 1, 2, dark); g.rect(bx + f.body - 3, y + 1, 1, 2, dark); }
    else { g.rect(bx, y, 1, 1, car.accent); g.rect(bx + f.body - 1, y, 1, 1, car.accent); }
  }
  if (car.roof === 'rack') g.rect(rx + 1, f.top - 1, f.roof - 2, 1, '#A89B82');
  paintRoofToy(g, car.roof, 9, f.top - 1);
  if (car.roof === 'siren') { g.rect(8, f.top - 1, 2, 1, '#E5484D'); g.rect(10, f.top - 1, 2, 1, '#4A86D9'); }
  g.outline();
  return g.a;
}

// 창문으로 보이는 얼굴 자리 [x, y] (4x3칸). 0번 운전자, 1번부터 옆자리와 뒷자리
function carHeadSpots(rawCar, dir) {
  const car = normalizeCar(rawCar), b = CAR_BODIES[car.body], face = dir === 'down' || dir === 'up';
  if (car.pixels[face ? (dir === 'down' ? 'front' : 'back') : 'side']) return []; // 직접 그린 그림은 가리지 않음
  if (face) { const y = b.front.belt - 3; return dir === 'down' ? [[11, y], [5, y]] : [[5, y], [11, y]]; }
  const y = b.belt - 3, [x0, x1] = b.rows[y + 1 - b.top], list = [];
  for (let x = x1 - 5; x >= x0 + 2 && list.length <= b.seats; x -= 5) list.push([dir === 'left' ? 28 - x : x, y]);
  return b.bed ? list.slice(0, 2) : list;
}

// dir: right / left / down(앞모습) / up(뒷모습), frame: 0·1 바퀴 회전
function makeCarSprite(rawCar, dir = 'right', frame = 0) {
  const car = normalizeCar(rawCar);
  const view = dir === 'down' ? 'front' : dir === 'up' ? 'back' : 'side';
  const { w, h } = CAR_VIEWS[view];
  const grid = view === 'side' ? carSideGrid(car, frame) : carFaceGrid(car, view === 'back');
  Object.entries(car.pixels[view] || {}).forEach(([i, c]) => {
    grid[Math.floor(i / w)][i % w] = c === '__ERASE__' ? null : c;
  });
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d');
  grid.forEach((r, y) => r.forEach((c, x) => {
    if (c) { ctx.fillStyle = c; ctx.fillRect(dir === 'left' ? w - 1 - x : x, y, 1, 1); }
  }));
  return cv;
}
