// ===== 게임 기본 설정 =====
const GAME = { W: 320, H: 180, TILE: 16, SPEED: 44, season: 'winter' }; // season: 'winter'(동복) / 'summer'(하복)

// ===== 입주민 24명 (반 번호 = ID, 01번과 20번 제외, 09번 건영 포함, 10번 시율 관리자) =====
// style: short 짧은머리 / bob 단발 / mid 중단발 / long 장발 / pony 포니테일 / longpony 장발 포니테일
//        bowl 바가지 / buzz 까까머리 / perm 파마 / messy 헝클어진 / shortbangs 앞머리 짧음 / tinybangs 앞머리 아주 짧음
//        part 가르마 / slick 넘긴머리 / me 시율(카페 노바나 도트)
// headAnimal: 예전 머리 위 동물 데이터 (보존용, 표시 여부는 characters.js의 SHOW_HEAD_ANIMALS)
const BLACK = '#2E2522', BROWN = '#7A5234', DARKBROWN = '#3B2A20';
const ADMIN_RESIDENT_ID = '10';

const R_ = (id, name, hair, style, glasses, animals, bio, extra) =>
  Object.assign({ id: String(id).padStart(2, '0'), name, hair, style, glasses, animals, bio, skin: '#FFE4CD', outfit: 'gym' }, extra || {});

const RESIDENTS = [
  R_(2,  '은빈',   BLACK, 'pony',       true,  ['웰시코기'], '귀엽다 · 2학기 회장', { headAnimal: 'corgi' }),
  R_(3,  '가현',   BROWN, 'bob',        false, ['치와와'], '매일 :> 표정', { headAnimal: 'chihuahua' }),
  R_(4,  '나현',   BLACK, 'longpony',   true,  ['한국용'], '이빨이 보이게 웃는다 · 키가 크다', { headAnimal: 'koreanDragon' }),
  R_(5,  '보미',   BLACK, 'mid',        false, ['악어'], '키가 크다 · 예쁘다', { headAnimal: 'crocodile' }),
  R_(6,  '성훈',   BLACK, 'bowl',       false, ['판다'], '2학기 회장', { headAnimal: 'panda' }),
  R_(7,  '예빈',   BLACK, 'pony',       false, ['뱀'], '1학기 회장 · 공부를 잘한다', { headAnimal: 'snake' }),
  R_(8,  '윤',     BLACK, 'buzz',       true,  ['고양이'], '축구부 · 키가 작다', { headAnimal: 'cat' }),
  R_(9,  '건영',   BLACK, 'short',      true,  ['람쥐썬더'], '번개다람쥐', { headAnimal: 'squirrel' }),
  R_(10, '시율',   DARKBROWN, 'me',     false, ['기니피그'], '뮤지컬과 밴드를 좋아한다', { outfit: 'gray', isAdmin: true, headAnimal: 'guineaPig' }),
  R_(11, '우빈',   BLACK, 'perm',       true,  ['레서판다', '까마귀'], '키가 매우 크다 · 펀치머신 9987', { headAnimal: 'redpanda', headAnimals: ['redpanda', 'crow'] }),
  R_(12, '태민',   BLACK, 'shortbangs', true,  ['범고래'], '허리를 펴면 170', { headAnimal: 'orca' }),
  R_(13, '지훈',   BLACK, 'short',      true,  [], '키가 매우 크다'),
  R_(14, '은결',   BLACK, 'part',       true,  ['라쿤', '토끼', '해달'], '공부를 잘한다 · 1학기 회장', { headAnimal: 'raccoon', headAnimals: ['raccoon', 'rabbit', 'otter'] }),
  R_(15, '도현',   BLACK, 'messy',      true,  ['파파고 앵무새'], '', { headAnimal: 'parrot' }),
  R_(16, '유주',   BLACK, 'mid',        false, ['포메라니안'], '예쁘다 · 키가 크다', { headAnimal: 'dog' }),
  R_(17, '수윤',   BLACK, 'slick',      true,  ['비둘기'], '야구를 좋아한다', { headAnimal: 'pigeon' }),
  R_(18, '재용',   BLACK, 'bowl',       true,  ['수달'], '삼성 라이온즈 팬', { headAnimal: 'otter' }),
  R_(19, '주승',   BLACK, 'short',      false, ['원숭이', '서양 드래곤'], '파쿠르를 한다', { headAnimal: 'monkey', headAnimals: ['monkey', 'westernDragon'] }),
  R_(21, '재연',   BLACK, 'shortbangs', false, ['올빼미'], '종이접기를 잘한다', { headAnimal: 'owl' }),
  R_(22, '다니엘', BLACK, 'tinybangs',  false, [], '축구부'),
  R_(23, '지우',   BLACK, 'perm',       false, ['고양이'], '아는 게 많다', { headAnimal: 'cat' }),
  R_(24, '윤슬',   BROWN, 'long',       true,  ['개'], '사람이다', { headAnimal: 'dog' }),
  R_(25, '정우',   BLACK, 'short',      true,  ['크레스티드 게코'], '도마뱀 집사', { headAnimal: 'gecko' }),
  R_(27, '나현',   BLACK, 'bob',        true,  [], '', { noPet: true }),
];

const VALID_RESIDENT_IDS = RESIDENTS.map(r => r.id);

// ===== 3개 동(A동 8명, B동 8명, C동 8명 = 총 24명) + 공용 라운지 =====
const BUILDINGS = [
  {
    id: 'A',
    name: 'A동',
    x: 3, y: 2, w: 14, h: 8, doorX: 9,
    residents: ['02', '03', '04', '05', '06', '07', '08', '09'],
    windowTiles: [
      { tx: 5,  ty: 2, floor: 2 }, { tx: 8,  ty: 2, floor: 2 }, { tx: 11, ty: 2, floor: 2 }, { tx: 14, ty: 2, floor: 2 },
      { tx: 5,  ty: 9, floor: 1 }, { tx: 7,  ty: 9, floor: 1 }, { tx: 12, ty: 9, floor: 1 }, { tx: 14, ty: 9, floor: 1 },
    ],
  },
  {
    id: 'B',
    name: 'B동',
    x: 30, y: 2, w: 14, h: 8, doorX: 36,
    residents: ['10', '11', '12', '13', '14', '15', '16', '17'],
    windowTiles: [
      { tx: 32, ty: 2, floor: 2 }, { tx: 35, ty: 2, floor: 2 }, { tx: 38, ty: 2, floor: 2 }, { tx: 41, ty: 2, floor: 2 },
      { tx: 32, ty: 9, floor: 1 }, { tx: 34, ty: 9, floor: 1 }, { tx: 39, ty: 9, floor: 1 }, { tx: 41, ty: 9, floor: 1 },
    ],
  },
  {
    id: 'C',
    name: 'C동',
    x: 3, y: 18, w: 14, h: 8, doorX: 9,
    residents: ['18', '19', '21', '22', '23', '24', '25', '27'],
    windowTiles: [
      { tx: 5,  ty: 18, floor: 2 }, { tx: 8,  ty: 18, floor: 2 }, { tx: 11, ty: 18, floor: 2 }, { tx: 14, ty: 18, floor: 2 },
      { tx: 5,  ty: 25, floor: 1 }, { tx: 7,  ty: 25, floor: 1 }, { tx: 13, ty: 25, floor: 1 }, { tx: 15, ty: 25, floor: 1 },
    ],
  },
  {
    id: 'LOUNGE',
    name: '라운지',
    x: 30, y: 18, w: 14, h: 8, doorX: 36,
    residents: [],
    windowTiles: [],
    isLounge: true,
  },
];

// 24명 창문 좌표 전체 매핑
const RESIDENT_WINDOWS = BUILDINGS.flatMap(b =>
  b.residents.map((residentId, idx) => ({
    residentId,
    buildingId: b.id,
    buildingName: b.name,
    tx: b.windowTiles[idx].tx,
    ty: b.windowTiles[idx].ty,
    floor: b.windowTiles[idx].floor,
  }))
);

function normalizeResidentId(raw) {
  const digits = String(raw ?? '').trim().replace(/\D/g, '');
  if (!digits) return '';
  const padded = digits.padStart(2, '0');
  return VALID_RESIDENT_IDS.includes(padded) ? padded : '';
}

function isValidResidentId(id) {
  return VALID_RESIDENT_IDS.includes(String(id));
}

function getResidentById(id) {
  const norm = String(id).padStart(2, '0');
  return RESIDENTS.find(r => r.id === norm) || null;
}

function getResidentBuilding(id) {
  const norm = String(id).padStart(2, '0');
  return BUILDINGS.find(b => b.residents.includes(norm)) || null;
}

function makeDmRoomId(idA, idB) {
  const pair = [String(idA).padStart(2, '0'), String(idB).padStart(2, '0')].sort();
  return `${pair[0]}_${pair[1]}`;
}

function formatTimeKo(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '';
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, '0');
  const ampm = h < 12 ? '오전' : '오후';
  const h12 = h % 12 || 12;
  return `${ampm} ${h12}:${m}`;
}

function formatDateTimeKo(ts) {
  if (!ts) return '기록 없음';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '기록 없음';
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${mm}/${dd} ${formatTimeKo(ts)}`;
}
