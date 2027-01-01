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
    ['statue','예빈(7번) 동상'],['seaside','바닷가'],['skygrassWallpaper','하늘풀 벽지'],
    ['flowerpot','화분'],['seed','씨앗'],['catPlush','고양이 인형'],['snowglobe','스노글로브'],
    ['rudolph','루돌프'],['tree','트리'],['sheetMusic','피아노 악보'],['lamborghini','람보르기니'],
    ['elephant','코끼리'],['dolhareubang','돌하르방'],
    ['soccerBall','축구공'],['soccerShoes','축구화'],['soccerUniform','축구 유니폼'],
    ['baseball','야구공'],['glove','글러브'],['baseballBat','야구 배트'],['battingGloves','배팅 장갑'],['baseballHelmet','야구 헬멧'],
    ['blackHole','블랙홀'],['gamingComputer','개쩌는 컴퓨터'],['gamingPc','컴퓨터 본체'],['soundproofBooth','방음부스'],
    ['outlet','콘센트'],['phoneCharger','핸드폰 충전기'],['nintendo','닌텐도'],
    ['spaceTheme','우주 테마 방'],['chiikawaBook','치아카와 책'],['cashBundle','5만원 현금뭉치'],
    ['galaxyModel','우리 은하 모형'],['lizardTerrarium','도마뱀 테라리움'],['herpCertificate','양서류·파충류 자격증'],
  ];
  const furnitureMeta = {
    bed: [2, 2], desk: [2, 1], chair: [1, 1], shelf: [1, 2], sofa: [3, 1], plant: [1, 1],
    lamp: [1, 1], rug: [3, 2], piano: [3, 1], guitar: [1, 2], pet: [1, 1], poster: [1, 2],
    tv: [2, 1], table: [2, 2], beanbag: [2, 2], toy: [1, 1], partition: [3, 1],
    lowPartition: [3, 1], door: [1, 2], statue: [1, 2], seaside: [4, 2], skygrassWallpaper: [4, 1],
    flowerpot: [1, 1], seed: [1, 1], catPlush: [1, 1], snowglobe: [1, 1], rudolph: [1, 1],
    tree: [2, 3], sheetMusic: [1, 1], lamborghini: [3, 2], elephant: [2, 2], dolhareubang: [1, 2],
    soccerBall: [1, 1], soccerShoes: [2, 1], soccerUniform: [1, 2], baseball: [1, 1], glove: [1, 1],
    baseballBat: [1, 2], battingGloves: [2, 1], baseballHelmet: [1, 1],
    blackHole: [2, 2], gamingComputer: [2, 2], gamingPc: [1, 2], soundproofBooth: [3, 3],
    outlet: [1, 1], phoneCharger: [1, 1], nintendo: [2, 1],
    spaceTheme: [4, 3], chiikawaBook: [2, 1], cashBundle: [2, 2], galaxyModel: [3, 3],
    lizardTerrarium: [2, 2], herpCertificate: [1, 2],
  };
  function furnitureSize(type, rotation = 0) {
    if (String(type).startsWith('custom:')) return [1, 1];
    const base = furnitureMeta[type] || [1, 1];
    return rotation % 2 ? [base[1], base[0]] : base;
  }
  function itemCells(item) {
    const pos = Number(item.pos) || 0;
    const ax = pos % 16, ay = Math.floor(pos / 16);
    const [w, h] = furnitureSize(item.type, Number(item.rotation || 0));
    const cells = [];
    for (let y = ay; y < ay + h; y++) for (let x = ax; x < ax + w; x++) {
      if (x >= 0 && x < 16 && y >= 0 && y < 12) cells.push(cellIndex(x, y));
    }
    return cells;
  }
  function itemAtCell(items, idx) {
    return items.find(item => itemCells(item).includes(idx));
  }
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
  let roomPlayers = {};
  let roomGuestIds = new Set();
  let roomPosition = { x: 7.5, y: 10.5 };
  let roomDirection = 'down';
  let roomMoveTimer = null;
  let roomMoveDirection = null;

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
      case 'statue': {
        const statueResident = typeof getResidentById === 'function' ? getResidentById('07') : null;
        if (statueResident && typeof makeSprite === 'function') {
          const statue = makeSprite(statueResident, 'down', 0, 'winter');
          g.drawImage(statue, 2, 0, 12, 16);
          rect(3,14,10,2,dark);
        } else {
          rect(6,1,4,3,cream);rect(5,4,6,5,light);rect(4,9,8,3,wood);rect(3,12,10,2,dark);rect(7,5,2,2,dark);
        }
        break;
      }
      case 'seaside': rect(1,2,14,12,'#8fc9d8');rect(2,3,12,5,'#a9e3e5');rect(2,9,12,4,'#e9d5a4');rect(3,7,4,2,'#fff8dc');rect(9,6,4,2,'#fff8dc');rect(7,3,2,6,green);rect(5,2,5,2,'#75a96d');break;
      case 'skygrassWallpaper': rect(1,2,14,12,'#9bcfe2');rect(2,3,12,8,'#c5e8ed');rect(3,10,10,3,'#86b978');rect(4,8,2,3,green);rect(10,7,2,4,green);rect(6,4,4,2,'#ffffff');break;
      case 'flowerpot': rect(5,10,6,4,wood);rect(4,9,8,2,light);rect(7,4,2,6,green);rect(4,5,4,4,green);rect(9,3,3,5,'#8ca58b');break;
      case 'seed': rect(4,9,8,4,wood);rect(5,8,6,2,light);rect(7,4,2,5,green);rect(8,3,3,3,'#8ca58b');rect(6,2,2,3,green);break;
      case 'catPlush': rect(4,6,8,8,'#d8a6a6');rect(3,3,4,5,'#d8a6a6');rect(9,3,4,5,'#d8a6a6');rect(5,8,1,1,dark);rect(10,8,1,1,dark);rect(7,10,2,1,dark);break;
      case 'snowglobe': rect(3,11,10,3,dark);rect(4,4,8,8,'#bde3eb');rect(5,5,6,6,'#eaf7f3');rect(6,8,4,3,green);rect(7,6,2,3,wood);break;
      case 'rudolph': rect(5,6,7,7,wood);rect(4,4,3,4,wood);rect(10,4,3,4,wood);rect(6,3,1,3,dark);rect(10,2,1,4,dark);rect(7,8,1,1,cream);rect(10,8,1,1,cream);rect(7,10,2,2,'#d65c4d');break;
      case 'tree': rect(7,11,3,4,wood);rect(4,8,8,4,green);rect(3,5,10,4,'#3f7653');rect(5,2,6,5,'#6fa667');rect(6,4,1,1,'#e7c65a');rect(10,6,1,1,pink);rect(7,8,1,1,'#e7c65a');break;
      case 'sheetMusic': rect(2,3,12,11,cream);rect(3,4,10,9,'#fff8ec');rect(5,6,1,6,dark);rect(8,5,1,7,dark);rect(11,7,1,5,dark);rect(5,6,7,1,dark);break;
      case 'lamborghini': rect(2,8,12,5,dark);rect(4,5,7,4,'#e7c65a');rect(6,4,4,2,'#ffe9a3');rect(3,10,3,3,'#1f2933');rect(11,10,3,3,'#1f2933');rect(4,9,8,2,'#e7c65a');break;
      case 'elephant': rect(4,5,8,8,'#9eb9ca');rect(3,7,3,4,'#9eb9ca');rect(11,8,3,2,'#9eb9ca');rect(5,4,2,2,'#9eb9ca');rect(9,4,2,2,'#9eb9ca');rect(6,8,1,1,dark);rect(10,8,1,1,dark);rect(2,10,3,2,'#9eb9ca');break;
      case 'dolhareubang': rect(6,2,4,3,wood);rect(5,5,6,6,light);rect(4,11,8,3,dark);rect(7,6,2,2,dark);rect(4,4,2,3,wood);rect(10,4,2,3,wood);break;
      case 'soccerBall': rect(5,3,6,2,'#ffffff');rect(3,5,10,7,'#ffffff');rect(5,12,6,2,'#ffffff');rect(7,6,2,2,dark);rect(4,8,2,2,dark);rect(10,8,2,2,dark);rect(7,11,2,2,dark);break;
      case 'soccerShoes': rect(2,6,5,6,'#d65c4d');rect(9,5,5,6,'#d65c4d');rect(2,11,6,2,dark);rect(8,10,6,2,dark);rect(4,5,2,2,'#fff3cf');rect(11,4,2,2,'#fff3cf');break;
      case 'soccerUniform': rect(4,3,8,3,'#d65c4d');rect(3,6,10,7,'#d65c4d');rect(5,7,2,6,dark);rect(9,6,2,7,dark);rect(7,4,2,9,'#fff3cf');rect(4,13,3,1,dark);rect(9,13,3,1,dark);break;
      case 'baseball': rect(4,4,8,8,'#fff8ec');rect(5,3,2,2,'#d65c4d');rect(7,5,2,2,'#d65c4d');rect(9,7,2,2,'#d65c4d');rect(6,9,2,2,'#d65c4d');rect(8,11,2,1,'#d65c4d');break;
      case 'glove': rect(3,5,10,8,'#c1844f');rect(5,3,3,4,'#c1844f');rect(8,2,3,5,'#c1844f');rect(11,4,2,5,'#c1844f');rect(6,7,4,4,'#d9ad78');rect(7,8,2,2,'#fff8ec');break;
      case 'baseballBat': rect(7,1,3,12,wood);rect(6,12,5,2,dark);rect(6,2,5,2,light);break;
      case 'battingGloves': rect(2,7,5,6,'#547b9b');rect(9,6,5,6,'#547b9b');rect(3,5,3,3,'#9eb9ca');rect(10,4,3,3,'#9eb9ca');rect(4,9,1,2,cream);rect(11,8,1,2,cream);break;
      case 'baseballHelmet': rect(4,4,8,8,'#547b9b');rect(5,2,6,4,'#547b9b');rect(3,7,3,3,'#547b9b');rect(9,6,5,2,dark);rect(6,4,2,2,'#9eb9ca');break;
      case 'blackHole': rect(2,2,12,12,'#1f2933');rect(4,4,8,8,'#2d2634');rect(6,6,4,4,'#000000');rect(5,5,1,1,'#bd8dba');rect(10,5,1,1,'#547b9b');rect(5,10,1,1,'#e7c65a');rect(10,10,1,1,'#d65c4d');break;
      case 'gamingComputer': rect(2,2,12,10,dark);rect(3,3,10,8,'#1f2933');rect(4,4,8,6,'#8dd8d1');rect(5,5,2,1,'#d65c4d');rect(7,5,2,1,'#e7c65a');rect(9,5,2,1,'#bd8dba');rect(4,11,8,2,light);rect(6,13,4,1,dark);break;
      case 'gamingPc': rect(4,2,8,12,dark);rect(5,3,6,9,'#1f2933');rect(6,4,1,6,'#d65c4d');rect(7,4,1,6,'#e7c65a');rect(8,4,1,6,'#8dd8d1');rect(9,4,1,6,'#bd8dba');rect(6,11,4,1,light);break;
      case 'soundproofBooth': rect(1,1,14,14,dark);rect(3,3,10,10,'#6d5a73');rect(4,4,8,8,'#927b91');rect(5,5,6,6,'#c09db8');rect(7,6,2,5,dark);rect(6,11,4,1,light);break;
      case 'outlet': rect(4,3,8,10,cream);rect(5,4,6,8,'#fff8ec');rect(6,6,1,3,dark);rect(9,6,1,3,dark);rect(7,10,2,1,wood);break;
      case 'phoneCharger': rect(6,5,4,5,cream);rect(7,3,2,3,dark);rect(5,9,6,2,light);rect(8,10,1,4,dark);rect(9,13,3,1,dark);break;
      case 'nintendo': rect(2,5,12,7,dark);rect(3,4,5,8,'#d65c4d');rect(8,4,5,8,'#547b9b');rect(5,6,6,4,'#8dd8d1');rect(6,7,1,1,dark);rect(9,7,1,1,dark);rect(4,13,2,1,dark);rect(10,13,2,1,dark);break;
      case 'spaceTheme': rect(1,1,14,14,'#182442');rect(2,2,12,12,'#283b69');rect(3,4,1,1,'#ffffff');rect(6,2,1,1,'#e7c65a');rect(11,4,1,1,'#ffffff');rect(4,9,1,1,'#bd8dba');rect(9,11,1,1,'#8dd8d1');rect(12,8,1,1,'#ffffff');rect(5,6,6,5,'#394f89');rect(7,5,2,7,'#e7c65a');rect(5,8,6,2,'#d65c4d');break;
      case 'chiikawaBook': rect(2,3,12,10,cream);rect(3,4,5,8,'#fff8ec');rect(8,4,5,8,'#f4d8b5');rect(4,6,3,3,'#fff3cf');rect(9,6,3,3,'#d8a6a6');rect(5,7,1,1,dark);rect(10,7,1,1,dark);rect(6,10,5,1,wood);break;
      case 'cashBundle': rect(2,5,12,8,'#4f6d5a');rect(3,4,10,2,'#e7c65a');rect(4,7,8,2,'#8fc874');rect(3,10,10,2,'#e7c65a');rect(5,6,2,1,'#fff3cf');rect(9,9,2,1,'#fff3cf');rect(6,12,5,1,'#d9ad78');break;
      case 'galaxyModel': rect(2,6,12,4,dark);rect(4,4,8,8,'#2d2634');rect(5,5,6,6,'#547b9b');rect(6,7,5,2,'#d8a6a6');rect(8,5,2,6,'#e7c65a');rect(3,13,10,2,wood);rect(7,2,2,3,'#fff3cf');break;
      case 'lizardTerrarium': rect(2,3,12,11,dark);rect(3,4,10,9,'#b8d8c0');rect(4,10,8,2,wood);rect(5,8,5,2,green);rect(7,6,3,2,'#8ca58b');rect(9,5,3,2,'#4f6d5a');rect(6,7,1,1,'#d65c4d');rect(4,13,8,1,wood);break;
      case 'herpCertificate': rect(2,1,12,14,dark);rect(3,2,10,12,cream);rect(5,4,6,2,'#8fc874');rect(4,7,8,1,wood);rect(4,9,8,1,wood);rect(5,11,5,1,'#547b9b');rect(10,3,2,2,'#e7c65a');break;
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
    const actors = $('roomActors');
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
    if (actors) roomEl.append(actors);
  }
  }

  const cellIndex = (x, y) => y * 16 + x;

  function canPlaceItem(item, pos, items) {
    const candidate = { ...item, pos };
    const cells = itemCells(candidate);
    if (cells.length !== furnitureSize(item.type, item.rotation || 0)[0] * furnitureSize(item.type, item.rotation || 0)[1]) return false;
    return !items.some(other => other !== item && itemCells(other).some(idx => cells.includes(idx)));
  }

  function tapCell(cell) {
    if (!canEdit) return;
    const x = +cell.dataset.x;
    const y = +cell.dataset.y;
    const idx = cellIndex(x, y);
    const items = roomData.items || (roomData.items = []);
    const existing = itemAtCell(items, idx);

    if (erase) {
      roomData.items = items.filter(o => o !== existing);
      selectedTile = null;
      renderRoom();
      markDirty();
      return;
    }

    if (existing) {
      selectedTile = existing;
      selected = existing.type;
      syncTools();
      renderRoom();
      return;
    }

    if (selectedTile) {
      if (canPlaceItem(selectedTile, idx, items)) {
        selectedTile.pos = idx;
        selectedTile = null;
      }
    } else {
      const next = { type: selected, pos: idx, rotation: 0 };
      if (canPlaceItem(next, idx, items)) items.push(next);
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

  function roomMemberIds() {
    const ids = new Set([targetResident && targetResident.id, myResident && myResident.id]);
    roomGuestIds.forEach(id => ids.add(id));
    return ids;
  }

  function renderRoomActors() {
    const root = $('roomActors');
    if (!root || !targetResident) return;
    root.innerHTML = '';
    const location = `room:${targetResident.id}`;
    const members = roomMemberIds();
    const visible = {};
    Object.entries(roomPlayers || {}).forEach(([id, p]) => {
      if (!members.has(id) || !p || p.location !== location) return;
      visible[id] = p;
    });
    if (myResident && canEdit && !visible[myResident.id]) {
      visible[myResident.id] = { x: roomPosition.x, y: roomPosition.y, dir: roomDirection, moving: false, location };
    }
    Object.entries(visible).forEach(([id, p]) => {
      const resident = getResidentById(id);
      if (!resident) return;
      const actor = document.createElement('div');
      actor.className = 'room-actor' + (id === myResident.id ? ' me' : '');
      const x = Math.max(0.5, Math.min(15.5, Number(p.x) || 7.5));
      const y = Math.max(1.2, Math.min(11.5, Number(p.y) || 10.5));
      actor.style.left = `${(x / 16) * 100}%`;
      actor.style.top = `${(y / 12) * 100}%`;
      const canvas = document.createElement('canvas');
      canvas.width = 16;
      canvas.height = 20;
      const cg = canvas.getContext('2d');
      cg.imageSmoothingEnabled = false;
      cg.drawImage(makeSprite(resident, p.dir || 'down', p.moving ? 1 : 0, p.season), 0, 0);
      const pet = document.createElement('img');
      pet.className = 'room-actor-pet' + (p.dir === 'left' ? ' left' : p.dir === 'right' ? ' right' : '');
      if (!resident.noPet) pet.src = `assets/pets/${id}.png?v=2`;
      pet.alt = `${resident.name}의 펫`;
      const name = document.createElement('span');
      name.className = 'room-actor-name';
      name.textContent = `${id} ${resident.name}`;
      if (resident.noPet) actor.append(canvas, name);
      else actor.append(pet, canvas, name);
      root.append(actor);
    });
  }

  function roomBlocked(x, y) {
    if (x < 0.55 || x > 15.45 || y < 1.2 || y > 11.45) return true;
    const tx = Math.floor(x), ty = Math.floor(y);
    return (roomData.items || []).some(item => {
      if (item.type === 'door') return false;
      return itemCells(item).includes(cellIndex(tx, ty));
    });
  }

  function pushRoomPosition(moving = false, force = false) {
    if (!myResident || !targetResident) return;
    OLHFirebase.pushMyPlayer(myResident.id, {
      x: roomPosition.x,
      y: roomPosition.y,
      dir: roomDirection,
      moving,
      season: 'winter',
      location: `room:${targetResident.id}`,
    }, force);
    roomPlayers[myResident.id] = {
      ...(roomPlayers[myResident.id] || {}),
      x: roomPosition.x, y: roomPosition.y, dir: roomDirection, moving,
      location: `room:${targetResident.id}`,
    };
    renderRoomActors();
  }

  function moveRoom(direction) {
    if (!myResident || !targetResident || (isVisitParam && !canEdit && !roomGuestIds.has(myResident.id))) return;
    roomDirection = direction;
    const step = 0.34;
    const dx = direction === 'left' ? -step : direction === 'right' ? step : 0;
    const dy = direction === 'up' ? -step : direction === 'down' ? step : 0;
    const nx = roomPosition.x + dx;
    const ny = roomPosition.y + dy;
    if (!roomBlocked(nx, ny) && !roomBlocked(nx, roomPosition.y) && !roomBlocked(roomPosition.x, ny)) {
      roomPosition = { x: nx, y: ny };
    }
    pushRoomPosition(true);
  }

  function stopRoomMove() {
    if (roomMoveTimer) clearInterval(roomMoveTimer);
    roomMoveTimer = null;
    roomMoveDirection = null;
    pushRoomPosition(false, true);
  }

  function startRoomMove(direction) {
    roomMoveDirection = direction;
    moveRoom(direction);
    if (roomMoveTimer) clearInterval(roomMoveTimer);
    roomMoveTimer = setInterval(() => moveRoom(direction), 75);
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
    [...roomEl.querySelectorAll('.tile')].forEach((cell, idx) => {
      cell.className = 'tile' + (Math.floor(idx / 16) === 0 ? ' wall' : '');
      cell.innerHTML = '';
      const item = itemAtCell(items, idx);
      if (item) {
        const [w, h] = furnitureSize(item.type, item.rotation || 0);
        const isAnchor = Number(item.pos) === idx;
        cell.classList.add('occupied');
        if (canEdit && item === selectedTile) cell.classList.add('selected');
        if (!isAnchor) return;
        cell.classList.add('anchor'); // 옆 칸 바닥이 큰 가구를 덮지 않게
        const c = document.createElement('canvas');
        c.width = 16;
        c.height = 16;
        c.className = 'furn-sprite';
        c.style.position = 'absolute';
        c.style.left = '0';
        c.style.top = '0';
        c.style.width = `${w * 100}%`;
        c.style.height = `${h * 100}%`;
        c.style.zIndex = '2';
        drawCanvas(c.getContext('2d'), getSprite(item.type, item.rotation || 0));
        cell.append(c);
      }
    });

    $('objectCount').textContent = `배치된 가구 ${items.length}개`;
    renderRoomActors();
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
    const nextRotation = ((selectedTile.rotation || 0) + 1) % 4;
    const oldRotation = selectedTile.rotation || 0;
    selectedTile.rotation = nextRotation;
    if (!canPlaceItem(selectedTile, selectedTile.pos, roomData.items || [])) {
      selectedTile.rotation = oldRotation;
      $('saveState').textContent = '● 이 자리에서는 그 방향으로 회전할 수 없어요';
      return;
    }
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

  const moveKeys = { ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down', ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right' };
  window.addEventListener('keydown', e => {
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    const dir = moveKeys[e.key];
    if (!dir) return;
    e.preventDefault();
    if (roomMoveDirection !== dir) startRoomMove(dir);
  });
  window.addEventListener('keyup', e => {
    if (moveKeys[e.key]) stopRoomMove();
  });
  document.querySelectorAll('#roomDpad [data-move]').forEach(button => {
    const begin = e => { e.preventDefault(); button.setPointerCapture?.(e.pointerId); startRoomMove(button.dataset.move); };
    const end = e => { e.preventDefault(); stopRoomMove(); };
    button.addEventListener('pointerdown', begin);
    button.addEventListener('pointerup', end);
    button.addEventListener('pointercancel', end);
    button.addEventListener('pointerleave', end);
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
    roomGuestIds = new Set(acceptedGuests.map(v => v.guestId));
    $('roomVisitorsInfo').textContent = acceptedGuests.length
      ? `방문자 ${acceptedGuests.map(g => g.guestName).join(', ')}`
      : '';
    renderRoomActors();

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
    roomPosition = { x: canEdit ? 7.5 : 8.5, y: 10.5 };
    roomDirection = 'up';
    unsubs.push(OLHFirebase.watchPlayers(players => {
      roomPlayers = players || {};
      const mine = roomPlayers[resident.id];
      if (mine && mine.location === `room:${targetResident.id}`) {
        roomPosition = { x: Number(mine.x) || roomPosition.x, y: Number(mine.y) || roomPosition.y };
        roomDirection = mine.dir || roomDirection;
      }
      renderRoomActors();
    }));
    pushRoomPosition(false, true);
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
          roomGuestIds = new Set([resident.id]);
          subscribeTargetRoom(targetResident.id);
          pushRoomPosition(false, true);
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
