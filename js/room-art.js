// ===== 개인 방 그림 (빌라 로비·복도와 같은 도트 느낌) =====
// 한 칸 = 16px. 가구 좌표는 가운데 아래가 (0,0)이고 위쪽이 음수입니다.
// rise: 차지하는 칸보다 위로 솟는 높이, turn: 돌린 모양을 따로 그림, flat: 바닥에 깔려서 밟고 지나감
const ROOM_ART = (() => {
  const D = '#2A211C', W1 = '#8A5A3B', W2 = '#A56C46', W3 = '#C48A60', W4 = '#E3B98C', CR = '#FFF3CF', WH = '#FFFFFF';
  const RED = '#E5484D', BLU = '#4A86D9', YEL = '#F2C230', GRN = '#5E9F4D', LGR = '#8CCB6A', PNK = '#F08BB4', GRY = '#8C929E', LGY = '#C4C9D1', NAV = '#1E2430', MINT = '#6FF5C8';

  const shadow = (p, w) => p.R(-w / 2, -2, w, 2, 'rgba(50,35,20,.28)');
  const boards = (p, x, y, w, h) => { p.B(x, y, w, h, W1, W3); for (let i = x + 3; i < x + w - 6; i += 12) { const k = Math.min(10, x + w - 3 - i); p.R(i, y + 3, k, h - 5, W2); p.R(i, y + 3, k, 1, W3); } };
  const books = (p, x, y, w, seed) => { const c = [RED, BLU, YEL, GRN, PNK, CR]; for (let i = 0, k = seed; i < w - 1; k++) { const b = 2 + k % 2, h = 5 + k * 3 % 3; p.R(x + i, y - h, b, h, c[k % 6]); i += b; if (k % 4 === 3) i += 1; } };
  const eyes = (p, x, y, gap) => { p.R(x, y, 1, 2, D); p.R(x + gap, y, 1, 2, D); };
  const pot = p => { shadow(p, 14); p.B(-5, -9, 10, 9, '#D08A3C', '#EBB06A'); };
  const ring = (p, rows, x, y, map) => rows.forEach((r, j) => [...r].forEach((ch, i) => { if (map[ch]) p.R(x + i, y + j, 1, 1, map[ch]); }));

  const A = {
    bed: { rise: 6, draw(p) { shadow(p, 32); p.B(-16, -38, 32, 16, W2, W4); p.R(-12, -34, 24, 3, W1); p.B(-15, -29, 30, 27, '#F7F0E2'); p.B(-12, -28, 11, 8, WH); p.B(1, -28, 11, 8, WH); p.R(-14, -19, 28, 15, p.c.awning); p.R(-14, -19, 28, 3, CR); for (let i = 0; i < 3; i++) p.R(-10 + i * 9, -11, 3, 3, p.lt); p.R(-14, -4, 28, 1, p.c.dark); p.B(-16, -6, 32, 6, W2, W4); } },
    desk: { rise: 8, turn: 1, draw(p) { const { W, H } = p; shadow(p, W); p.B(-W / 2, -H - 6, W, H - 1, W3, W4); boards(p, -W / 2, -8, W, 8); p.R(-1, -5, 2, 1, YEL);
      if (W > H) { p.B(-7, -24, 14, 9, '#3A3F4D'); p.R(-5, -22, 10, 5, '#A9D8EA'); p.R(-5, -14, 10, 2, LGY); p.R(10, -18, 3, 4, RED); } else { p.B(-5, -32, 10, 7, WH); p.R(-3, -30, 6, 1, GRY); p.R(-3, -28, 4, 1, GRY); p.R(2, -19, 3, 4, RED); } } },
    chair: { rise: 6, turn: 1, draw(p) { shadow(p, 12); const r = p.rot; if (r === 2) { p.B(-6, -13, 12, 8, RED, '#FF8A8D'); p.R(-5, -5, 2, 5, D); p.R(3, -5, 2, 5, D); p.B(-6, -18, 12, 10, W2, W4); return; }
      if (r % 2) { const s = r === 1 ? -6 : 3; p.R(-5, -5, 2, 5, D); p.R(3, -5, 2, 5, D); p.B(-6, -11, 12, 7, RED, '#FF8A8D'); p.B(s, -20, 4, 14, W2, W4); return; }
      p.B(-6, -20, 12, 12, W2, W4); p.R(-3, -16, 6, 1, W1); p.R(-3, -14, 6, 1, W1); p.R(-5, -5, 2, 5, D); p.R(3, -5, 2, 5, D); p.B(-6, -11, 12, 7, RED, '#FF8A8D'); } },
    shelf: { rise: (w, h) => w > h ? 20 : 6, turn: 1, draw(p) { const { W } = p, T = W > 16 ? -36 : -38; shadow(p, W); p.B(-W / 2, T, W, -T, W2, W4); for (let y = T + 4, k = 0; y < -6; y += 11, k++) { p.R(-W / 2 + 2, y, W - 4, 9, '#4A3226'); books(p, -W / 2 + 3, y + 9, W - 7, k * 3); p.R(-W / 2 + 1, y + 9, W - 2, 2, W3); } } },
    sofa: { rise: 7, turn: 1, draw(p) { const { c, W, H, rot } = p; if (W > H) { if (rot === 2) { shadow(p, 46); p.B(-24, -18, 48, 6, c.lite); p.B(-24, -14, 48, 14, c.dark, c.wall); p.R(-8, -12, 1, 10, c.wall); p.R(8, -12, 1, 10, c.wall); return; } p.prop('sofa'); return; }
      const s = rot === 1 ? 1 : -1, X = (x, y, w, h, k, k2) => p.B(s > 0 ? x : -x - w, y, w, h, k, k2); shadow(p, 16); X(-8, -52, 16, 51, c.dark); X(-8, -52, 6, 49, c.wall, c.lite); X(-3, -46, 11, 20, c.lite); X(-3, -27, 11, 19, c.lite); X(-8, -54, 16, 9, c.wall, c.lite); X(-8, -10, 16, 10, c.wall, c.lite); } },
    plant: { rise: 11, draw(p) { p.prop('plant'); } },
    lamp: { rise: 14, draw(p) { shadow(p, 12); p.R(-1, -20, 2, 18, D); p.B(-5, -4, 10, 4, W2, W4); p.B(-7, -29, 14, 11, '#FFE08A', '#FFF6CF'); p.R(-5, -20, 10, 1, '#F2B84A'); } },
    rug: { flat: 1, turn: 1, draw(p) { const { W, H, c } = p; p.R(-W / 2, -H, W, H, c.dark); p.R(-W / 2 + 1, -H + 1, W - 2, H - 2, c.awning); p.R(-W / 2 + 3, -H + 3, W - 6, H - 6, c.trim); p.R(-W / 2 + 4, -H + 4, W - 8, H - 8, c.awning); for (let y = -H + 9; y < -5; y += 8) for (let x = -W / 2 + 9; x < W / 2 - 5; x += 10) { p.R(x - 1, y, 4, 2, p.lt); p.R(x, y - 1, 2, 4, p.lt); } } },
    piano: { rise: 17, turn: 1, draw(p) { const { W, H, rot } = p; if (W > H) { shadow(p, 46); if (rot === 2) { p.B(-23, -32, 46, 31, '#4A3226', '#7A5640'); p.R(-19, -26, 17, 20, '#3A271E'); p.R(2, -26, 17, 20, '#3A271E'); return; }
        p.B(-23, -33, 46, 33, '#4A3226', '#7A5640'); p.B(-7, -30, 14, 10, WH); p.R(-5, -28, 10, 1, GRY); p.R(-5, -25, 8, 1, GRY); p.B(-22, -17, 44, 9, WH); for (let x = -18; x < 20; x += 3) p.R(x, -16, 1, 7, LGY); for (let x = -19, i = 0; x < 19; x += 3, i++) if (i % 7 !== 2 && i % 7 !== 6) p.R(x, -16, 2, 4, '#17171D'); p.R(-22, -8, 44, 2, '#7A5640'); p.R(-17, -5, 34, 5, '#2E1F17'); return; }
      const s = rot === 1 ? 1 : -1, X = (x, y, w, h, k, k2) => p.B(s > 0 ? x : -x - w, y, w, h, k, k2); shadow(p, 16); X(-8, -60, 10, 60, '#4A3226', '#7A5640'); X(0, -48, 8, 42, WH); for (let y = -45; y < -9; y += 4) p.R(s > 0 ? 1 : -5, y, 4, 2, '#17171D'); } },
    guitar: { draw(p) { p.prop('guitar'); } },
    pet: { rise: 4, draw(p) { shadow(p, 12); p.R(4, -10, 3, 2, D); p.R(5, -13, 2, 4, '#E8A35C'); p.B(-5, -9, 10, 9, '#E8A35C'); p.R(-3, -7, 6, 6, CR); p.B(-7, -17, 3, 5, '#E8A35C'); p.B(3, -17, 3, 5, '#E8A35C'); p.B(-7, -15, 13, 9, '#E8A35C', '#F4C48C'); eyes(p, -4, -12, 6); p.R(-1, -10, 1, 1, D); } },
    poster: { draw(p) { p.B(-7, -31, 14, 29, W2, W4); p.R(-5, -28, 10, 24, '#7FB7DB'); p.R(-5, -16, 10, 12, GRN); p.R(-5, -11, 10, 7, LGR); p.R(1, -26, 3, 3, YEL); p.R(-4, -19, 5, 4, '#6E86A8'); p.R(-3, -21, 3, 2, WH); } },
    tv: { rise: 12, draw(p) { shadow(p, 32); boards(p, -16, -9, 32, 9); p.B(-14, -28, 28, 19, '#24242C'); p.R(-12, -26, 24, 14, '#2F6FA8'); p.R(-12, -17, 24, 5, '#5E9F4D'); p.R(-8, -24, 7, 2, WH); p.R(5, -24, 3, 3, YEL); p.R(-12, -26, 24, 1, '#7FD4FF'); p.R(10, -11, 2, 1, RED); } },
    table: { rise: 4, draw(p) { shadow(p, 30); p.R(-13, -8, 3, 8, D); p.R(10, -8, 3, 8, D); p.B(-16, -34, 32, 27, W3, W4); p.R(-13, -26, 26, 1, W2); p.R(-13, -18, 26, 1, W2); p.R(-15, -10, 30, 2, W1); p.R(-4, -29, 9, 7, D); p.R(-3, -28, 7, 5, WH); p.R(-1, -27, 3, 2, RED); p.B(-11, -19, 5, 6, BLU); p.B(6, -19, 5, 6, YEL); } },
    beanbag: { draw(p) { shadow(p, 28); p.B(-9, -26, 18, 10, p.c.awning); p.B(-14, -19, 28, 19, p.c.awning); p.R(-8, -24, 16, 8, p.c.awning); p.R(-13, -5, 26, 4, p.c.dark); p.R(-7, -18, 14, 7, p.lt); p.R(-10, -22, 3, 4, p.lt); } },
    toy: { rise: 2, draw(p) { shadow(p, 12); p.B(-5, -9, 10, 9, '#C48A60'); p.R(-2, -6, 4, 5, W4); p.B(-7, -17, 4, 4, '#C48A60'); p.B(3, -17, 4, 4, '#C48A60'); p.B(-6, -16, 12, 9, '#C48A60', W4); eyes(p, -3, -12, 5); p.R(-1, -10, 2, 1, D); p.R(-3, -7, 6, 2, RED); } },
    partition: { rise: 12, turn: 1, draw(p) { const { W, H } = p, n = W > H ? 3 : 1; shadow(p, W); for (let i = 0; i < n; i++) { const w = W / n, x = -W / 2 + i * w; if (n === 1) { p.B(-4, -H - 10, 8, H + 10, W2, W4); p.R(-1, -H - 6, 2, H + 2, W1); } else { p.B(x, -27, w, 27, W2, W4); p.R(x + 3, -23, w - 6, 13, CR); p.R(x + w / 2 - 1, -23, 1, 13, W3); p.R(x + 3, -17, w - 6, 1, W3); p.R(x + 3, -7, w - 6, 4, W1); } } } },
    lowPartition: { turn: 1, draw(p) { const { W, H } = p; shadow(p, W); if (W > H) { boards(p, -W / 2, -15, W, 15); p.B(-W / 2, -16, W, 5, W3, W4); } else { p.B(-5, -H, 10, H, W2, W4); p.R(-2, -H + 3, 4, H - 6, W3); } } },
    door: { walk: 1, draw(p) { p.B(-8, -32, 16, 32, p.c.trim); p.B(-6, -30, 12, 30, W2, W3); p.R(-3, -26, 6, 7, W1); p.R(-3, -15, 6, 10, W1); p.R(-3, -26, 6, 1, W3); p.R(-3, -15, 6, 1, W3); p.R(3, -17, 1, 3, YEL); } },
    statue: { draw(p) { shadow(p, 14); const who = typeof getResidentById === 'function' && getResidentById('07');
      if (who && typeof makeSprite === 'function') { const s = document.createElement('canvas'); s.width = 16; s.height = 20; const q = s.getContext('2d', { willReadFrequently: true }); q.drawImage(makeSprite(who, 'down', 0, 'winter'), 0, 0); const im = q.getImageData(0, 0, 16, 20), d = im.data; for (let i = 0; i < d.length; i += 4) { const l = 70 + (d[i] + d[i + 1] + d[i + 2]) / 3 * .6; d[i] = l; d[i + 1] = l + 4; d[i + 2] = l + 10; } q.putImageData(im, 0, 0); p.g.drawImage(s, p.cx - 8, p.by - 29); }
      p.B(-7, -10, 14, 10, '#A7AEBA', '#D5DAE1'); p.R(-4, -6, 8, 2, YEL); } },
    seaside: { flat: 1, draw(p) { p.R(-32, -32, 64, 32, '#E9D5A4'); p.R(-32, -32, 64, 14, '#3FA0C8'); p.R(-32, -32, 64, 4, '#2F8DBF'); for (let x = -32; x < 32; x += 8) { p.R(x, -19 + (x / 8 & 1), 8, 2, WH); p.R(x + 2, -26, 4, 1, '#8FD3EA'); } p.R(15, -22, 2, 17, W1); p.R(8, -25, 7, 3, GRN); p.R(17, -25, 7, 3, GRN); p.R(12, -28, 8, 4, LGR); p.R(-18, -18, 1, 14, D); for (let i = 0; i < 4; i++) p.R(-26 + i * 4, -20, 4, 4, i % 2 ? WH : RED); p.R(-24, -22, 12, 2, RED); p.R(-10, -7, 12, 4, BLU); p.R(-10, -7, 12, 1, WH); p.R(-28, -5, 3, 2, PNK); p.R(26, -6, 3, 2, '#F2853D'); } },
    skygrassWallpaper: { flat: 1, draw(p) { p.R(-32, -16, 64, 16, '#9BD3EC'); p.R(-32, -16, 64, 3, '#7FC0E0'); [[-26, -12], [-4, -14], [16, -11]].forEach(([x, y]) => { p.R(x, y + 2, 12, 3, WH); p.R(x + 3, y, 6, 3, WH); }); p.R(-32, -4, 64, 4, GRN); for (let x = -31; x < 32; x += 4) p.R(x, -6, 2, 3, x % 8 ? LGR : GRN); [-20, 2, 24].forEach((x, i) => p.R(x, -6, 2, 2, [RED, YEL, PNK][i])); } },
    flowerpot: { rise: 6, draw(p) { pot(p); p.R(-4, -14, 1, 6, GRN); p.R(0, -16, 1, 8, GRN); p.R(4, -14, 1, 6, GRN); [[-6, -18, RED], [-2, -21, YEL], [2, -18, PNK]].forEach(([x, y, c]) => { p.B(x, y, 5, 5, c); p.R(x + 2, y + 2, 1, 1, WH); }); p.R(-3, -11, 2, 2, LGR); p.R(1, -12, 2, 2, LGR); } },
    seed: { draw(p) { pot(p); p.R(-3, -8, 6, 2, '#5A3A26'); p.R(0, -13, 1, 5, GRN); p.R(-4, -15, 4, 3, LGR); p.R(1, -14, 4, 3, GRN); } },
    catPlush: { rise: 2, draw(p) { shadow(p, 12); p.B(-5, -8, 10, 8, PNK); p.B(-7, -17, 4, 5, PNK); p.B(3, -17, 4, 5, PNK); p.B(-7, -14, 14, 9, PNK, '#FFC2DA'); eyes(p, -4, -11, 7); p.R(-1, -9, 2, 1, D); p.R(-6, -9, 1, 1, RED); p.R(5, -9, 1, 1, RED); } },
    snowglobe: { rise: 1, draw(p) { shadow(p, 12); p.B(-5, -16, 10, 3, '#CDEBF5'); p.B(-7, -14, 14, 10, '#CDEBF5'); p.R(-5, -15, 10, 10, '#CDEBF5'); p.R(-6, -7, 12, 2, WH); p.R(-1, -12, 3, 5, GRN); p.R(0, -13, 1, 1, YEL); p.R(-5, -12, 1, 1, WH); p.R(4, -10, 1, 1, WH); p.B(-6, -5, 12, 5, W2, W4); } },
    rudolph: { rise: 5, draw(p) { shadow(p, 12); p.R(-5, -21, 1, 6, W1); p.R(-7, -19, 2, 1, W1); p.R(4, -21, 1, 6, W1); p.R(5, -19, 2, 1, W1); p.B(-5, -8, 10, 8, W2); p.B(-6, -16, 12, 10, W3, W4); eyes(p, -4, -13, 7); p.R(-1, -11, 3, 3, RED); p.R(0, -11, 1, 1, WH); p.R(-4, -6, 8, 2, GRN); } },
    tree: { rise: 6, draw(p) { shadow(p, 24); p.B(-5, -9, 10, 9, RED, '#FF8A8D'); p.R(-2, -13, 4, 5, W1); [[14, -24, 12], [11, -34, 12], [8, -43, 11]].forEach(([w, y, h], i) => { p.B(-w, y, w * 2, h, '#3F7338', i ? GRN : '#3F7338'); p.B(-w + 3, y - 3, w * 2 - 6, 5, GRN); p.R(-w + 4, y, w * 2 - 8, 3, GRN); }); [[-9, -17, RED], [6, -16, YEL], [-2, -20, BLU], [-6, -28, YEL], [5, -27, RED], [-3, -36, PNK], [3, -38, YEL]].forEach(([x, y, c]) => p.R(x, y, 3, 3, c)); p.R(-1, -53, 2, 8, YEL); p.R(-4, -50, 8, 2, YEL); } },
    sheetMusic: { draw(p) { p.B(-7, -15, 14, 15, WH); p.R(0, -14, 1, 13, LGY); for (let i = 0; i < 3; i++) p.R(-5, -12 + i * 4, 10, 1, LGY); p.R(-4, -11, 1, 4, D); p.R(-5, -8, 2, 2, D); p.R(3, -9, 1, 4, D); p.R(2, -6, 2, 2, D); } },
    lamborghini: { draw(p) { shadow(p, 46); p.B(-12, -23, 22, 11, '#F2C230'); p.R(-10, -21, 8, 7, '#35415C'); p.R(0, -21, 7, 7, '#35415C'); p.R(-10, -21, 8, 1, '#8FB4D9'); p.B(-23, -16, 46, 12, YEL, '#FFE580'); p.R(-22, -7, 44, 2, '#C48F1C'); p.R(-22, -13, 3, 3, WH); p.R(20, -13, 2, 3, RED); p.R(-3, -14, 1, 8, '#C48F1C'); p.B(15, -24, 8, 4, '#24242C'); p.R(18, -21, 2, 5, D); [-17, 9].forEach(x => { p.B(x, -10, 10, 10, '#24242C'); p.R(x + 3, -7, 4, 4, LGY); }); } },
    elephant: { draw(p) { const c = '#9FB0C4'; shadow(p, 28); p.B(-6, -22, 20, 17, c, '#C2CEDC'); p.B(-4, -8, 6, 8, c); p.B(7, -8, 6, 8, c); p.B(-14, -25, 15, 15, c, '#C2CEDC'); p.B(-3, -24, 8, 11, '#8496AD'); p.R(-1, -21, 4, 6, PNK); p.B(-15, -13, 5, 12, c); p.R(-14, -14, 4, 3, c); eyes(p, -11, -20, 5); p.R(13, -19, 2, 6, D); } },
    dolhareubang: { draw(p) { const c = '#7B7F88', l = '#A3A8B2'; shadow(p, 14); p.B(-7, -19, 14, 19, c, l); p.B(-6, -29, 12, 13, c, l); p.B(-7, -32, 14, 5, '#666A73', l); p.R(-4, -25, 3, 3, D); p.R(1, -25, 3, 3, D); p.R(-1, -23, 2, 4, l); p.R(-2, -18, 4, 1, D); p.R(-5, -13, 7, 3, l); p.R(-2, -8, 7, 3, l); p.R(-4, -15, 1, 1, l); p.R(4, -3, 1, 1, l); } },
    soccerBall: { draw(p) { shadow(p, 10); ring(p, ['...KKKK...', '.KKWKKWKK.', '.KWWKKWWK.', 'KWWWWWWWWK', 'KKWWKKWWKK', 'KKWKKKKWKK', 'KWWKKKKWWK', '.KWWWWWWK.', '.KKKWWKKK.', '...KKKK...'], -5, -12, { K: NAV, W: WH }); } },
    soccerShoes: { draw(p) { shadow(p, 28); [-15, 1].forEach((x, i) => { const y = i ? -12 : -10; p.B(x + 7, y - 2, 7, 9, RED, '#FF8A8D'); p.B(x, y + 2, 14, 6, RED); p.R(x + 7, y + 1, 6, 6, RED); p.R(x + 3, y + 3, 4, 1, WH); p.R(x + 7, y + 2, 2, 1, WH); for (let k = 0; k < 4; k++) p.R(x + 1 + k * 4, y + 8, 2, 2, D); }); } },
    soccerUniform: { draw(p) { p.R(-1, -32, 2, 3, GRY); p.B(-8, -28, 16, 7, RED); p.B(-5, -28, 10, 17, RED); p.R(-7, -27, 14, 5, RED); p.R(-3, -29, 6, 3, WH); p.R(-1, -23, 1, 6, WH); p.R(1, -23, 2, 1, WH); p.R(2, -22, 1, 5, WH); p.B(-5, -12, 10, 8, WH); p.R(0, -7, 1, 4, D); } },
    baseball: { draw(p) { shadow(p, 10); ring(p, ['...KKKK...', '.KKWWWWKK.', '.KRWWWWRK.', 'KWRWWWWRWK', 'KWWRWWRWWK', 'KWWRWWRWWK', 'KWRWWWWRWK', '.KRWWWWRK.', '.KKWWWWKK.', '...KKKK...'], -5, -12, { K: D, W: WH, R: RED }); } },
    glove: { draw(p) { shadow(p, 14); [-7, -4, -1].forEach((x, i) => p.B(x, -15 + i % 2, 4, 8, '#C07A3E')); p.B(3, -10, 5, 7, '#C07A3E'); p.B(-7, -10, 12, 10, '#C07A3E', '#DDA063'); p.R(-5, -9, 10, 7, '#C07A3E'); p.B(-3, -9, 6, 6, WH); p.R(-1, -7, 1, 2, RED); } },
    baseballBat: { draw(p) { p.B(-3, -32, 6, 16, W3, W4); p.B(-2, -18, 4, 15, W3); p.R(-1, -18, 2, 3, W3); p.R(-1, -10, 2, 7, D); p.B(-3, -4, 6, 4, W2); p.R(-1, -30, 1, 12, W4); } },
    battingGloves: { draw(p) { shadow(p, 28); [-14, 2].forEach(x => { for (let i = 0; i < 4; i++) p.B(x + i * 3, -15 + (i % 3 ? 0 : 2), 4, 7, BLU); p.B(x, -10, 12, 10, BLU, '#86B2EE'); p.R(x + 2, -4, 8, 2, WH); p.R(x + 4, -8, 4, 2, YEL); }); } },
    baseballHelmet: { draw(p) { shadow(p, 14); p.B(-5, -15, 10, 4, BLU); p.B(-7, -13, 12, 10, BLU); p.R(-5, -14, 9, 6, BLU); p.R(-4, -13, 4, 2, '#86B2EE'); p.B(0, -7, 8, 3, '#2F5FA8'); p.B(-7, -7, 5, 6, BLU); p.R(-1, -11, 3, 3, WH); } },
    blackHole: { draw(p) { const q = (r, c) => { for (let y = -r; y <= r; y++) { const w = Math.floor(Math.sqrt(r * r - y * y)); p.R(-w, -16 + y, w * 2, 1, c); } }; q(15, '#3A2A66'); q(13, '#6B3FA0'); q(11, '#F2853D'); q(9, '#FFD86B'); q(7, '#07060D'); p.R(-16, -17, 32, 3, '#FFD86B'); p.R(-14, -16, 28, 1, WH); [[-12, -27], [11, -26], [-10, -5], [12, -6]].forEach(([x, y]) => p.R(x, y, 1, 1, WH)); } },
    gamingComputer: { rise: 6, draw(p) { shadow(p, 32); boards(p, -16, -9, 32, 9); p.B(-16, -17, 32, 10, '#3A3F4D', '#5A6070'); p.B(-14, -37, 20, 15, '#24242C'); p.R(-12, -35, 16, 10, '#1E2450'); p.R(-12, -28, 16, 3, '#6B3FA0'); p.R(-9, -33, 4, 4, MINT); p.R(-1, -32, 3, 3, RED); p.R(-5, -23, 3, 4, D); p.B(8, -35, 8, 20, '#24242C'); [RED, YEL, MINT, PNK].forEach((c, i) => p.R(10, -32 + i * 4, 4, 2, c)); p.B(-13, -17, 16, 5, '#24242C'); [RED, YEL, MINT, BLU, PNK, WH].forEach((c, i) => p.R(-11 + i * 2, -15, 1, 1, c)); p.R(5, -15, 2, 3, WH); } },
    gamingPc: { draw(p) { shadow(p, 14); p.B(-7, -31, 14, 31, '#24242C', '#4A4F5E'); p.R(-5, -27, 10, 20, '#14141C'); [[-23, MINT], [-15, PNK]].forEach(([y, c]) => { p.R(-3, y - 3, 6, 6, c); p.R(-2, y - 2, 4, 4, '#14141C'); p.R(-1, y - 1, 2, 2, c); }); p.R(-5, -9, 10, 1, RED); p.R(-4, -5, 3, 1, LGY); p.R(3, -5, 1, 1, MINT); } },
    soundproofBooth: { rise: 6, draw(p) { shadow(p, 46); p.B(-24, -54, 48, 54, '#5A6478', '#8C98AE'); p.B(-20, -48, 27, 30, '#2B3040'); for (let y = -46; y < -21; y += 6) for (let x = -18; x < 4; x += 6) { p.R(x, y, 5, 5, '#6B5A8A'); p.R(x, y, 5, 1, '#8D7AB0'); } p.R(-7, -34, 1, 13, LGY); p.B(-9, -39, 5, 6, GRY); p.B(9, -46, 12, 46, '#7F8EA3', '#A9B6C8'); p.R(12, -41, 6, 12, '#A9D8EA'); p.R(11, -22, 1, 4, YEL); p.B(-18, -14, 23, 10, '#3A3F4D'); p.R(-15, -11, 10, 4, '#14141C'); p.R(-2, -11, 2, 2, RED); p.R(2, -11, 2, 2, MINT); } },
    outlet: { draw(p) { p.B(-5, -14, 10, 12, '#F7F3E8', WH); [-11, -6].forEach(y => { p.R(-2, y, 1, 2, D); p.R(1, y, 1, 2, D); }); } },
    phoneCharger: { draw(p) { shadow(p, 12); p.B(1, -15, 6, 7, WH); p.R(3, -8, 1, 4, GRY); p.R(-2, -4, 6, 1, GRY); p.B(-7, -14, 7, 12, '#24242C'); p.R(-5, -12, 3, 7, '#7FD4FF'); p.R(-5, -8, 3, 2, '#6FF58C'); } },
    nintendo: { draw(p) { shadow(p, 28); p.B(-15, -14, 30, 13, '#24242C'); p.B(-15, -14, 7, 13, RED, '#FF8A8D'); p.B(8, -14, 7, 13, BLU, '#86B2EE'); p.R(-7, -12, 14, 9, '#7FD4FF'); p.R(-7, -6, 14, 3, GRN); p.R(-3, -9, 2, 3, RED); p.R(3, -10, 2, 2, YEL); p.R(-13, -11, 2, 2, D); p.R(11, -6, 2, 2, D); } },
    spaceTheme: { flat: 1, draw(p) { p.R(-32, -48, 64, 48, '#0F1530'); p.R(-31, -47, 62, 46, '#1B2450'); for (let i = 0; i < 34; i++) p.R(-30 + i * 23 % 60, -46 + i * 17 % 44, 1, 1, i % 4 ? '#8FA3D9' : WH); p.R(-24, -40, 12, 14, '#E0703A'); p.R(-26, -38, 16, 10, '#E0703A'); p.R(-23, -38, 5, 3, '#F2A65A'); p.R(-30, -33, 24, 2, '#F2D9A0'); p.R(8, -19, 10, 12, BLU); p.R(6, -17, 14, 8, BLU); p.R(9, -16, 5, 4, GRN); p.R(14, -12, 4, 3, GRN); p.B(6, -40, 12, 7, '#E6E9ED'); p.R(18, -38, 3, 3, RED); p.R(13, -38, 3, 2, '#7FD4FF'); p.R(1, -38, 5, 3, YEL); p.R(-12, -14, 7, 7, '#E6E0C8'); p.R(-10, -12, 2, 2, GRY); } },
    chiikawaBook: { draw(p) { shadow(p, 28); p.B(-15, -15, 30, 14, WH); p.R(0, -14, 1, 12, LGY); [[-8, WH], [7, '#CFE6F7']].forEach(([x, c]) => { p.B(x - 5, -13, 3, 3, c); p.B(x + 2, -13, 3, 3, c); p.B(x - 5, -11, 10, 8, c); eyes(p, x - 3, -8, 5); p.R(x - 4, -6, 1, 1, PNK); p.R(x + 3, -6, 1, 1, PNK); p.R(x - 1, -6, 2, 1, D); }); } },
    cashBundle: { draw(p) { shadow(p, 30); [[-15, -12], [1, -12], [-7, -22]].forEach(([x, y]) => { p.B(x, y, 15, 11, '#E8C56A', '#F7E3A6'); p.R(x + 1, y + 6, 13, 1, '#B8923C'); p.R(x + 1, y + 8, 13, 1, '#B8923C'); p.R(x + 6, y + 1, 3, 9, WH); p.R(x + 3, y + 3, 2, 2, '#B8923C'); }); } },
    galaxyModel: { draw(p) { shadow(p, 34); p.B(-16, -7, 32, 7, W2, W4); p.R(-1, -14, 2, 8, GRY); p.B(-23, -46, 46, 33, '#141A33'); for (let i = 0; i < 24; i++) p.R(-21 + i * 19 % 42, -44 + i * 13 % 29, 1, 1, i % 3 ? '#8FA3D9' : WH); ring(p, ['.....1111111111.......', '...11111111111111.....', '..111.......1111111...', '.111...222222..11111..', '.11..2222222222..1111.', '111.2223333332222.111.', '111.222333333322..111.', '.1111..2222222222.11..', '..11111..222222..111..', '...1111111.....1111...', '.....11111111111111...', '.......1111111111.....'], -11, -36, { 1: '#7A62C9', 2: '#F08BB4', 3: '#FFF3B0' }); } },
    lizardTerrarium: { rise: 2, draw(p) { shadow(p, 32); p.B(-16, -33, 32, 28, '#CFEAE0', WH); p.R(-14, -11, 28, 5, '#D9B878'); p.R(-13, -25, 3, 14, GRN); p.R(-10, -21, 3, 10, LGR); p.R(-6, -14, 18, 3, W1); p.R(-3, -18, 10, 4, '#F2A65A'); p.R(6, -20, 5, 4, '#F2A65A'); p.R(9, -19, 1, 1, D); p.R(-7, -16, 4, 2, '#F2A65A'); p.R(-1, -18, 2, 1, '#C9742E'); p.R(3, -18, 2, 1, '#C9742E'); p.B(-16, -35, 32, 5, '#3A3F4D', '#5A6070'); p.B(-16, -6, 32, 6, W2, W4); } },
    herpCertificate: { draw(p) { p.B(-8, -31, 16, 28, W2, YEL); p.R(-6, -28, 12, 23, '#FFFDF2'); p.R(-4, -26, 8, 2, GRN); p.R(-3, -22, 6, 4, LGR); p.R(-4, -23, 2, 2, LGR); p.R(2, -23, 2, 2, LGR); p.R(-4, -16, 8, 1, GRY); p.R(-4, -14, 8, 1, GRY); p.R(-4, -12, 5, 1, GRY); p.R(1, -10, 4, 4, RED); p.R(2, -9, 2, 2, YEL); } },
  };

  const areaOf = id => { const b = id && getResidentBuilding(id); return (b && /^[ABC]$/.test(b.id) ? b.id : 'A') + '1'; };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const riseOf = (a, w, h) => !a || !a.rise ? 0 : typeof a.rise === 'function' ? a.rise(w, h) : a.rise;

  function paint(a, w, h, rot, area) {
    const rise = riseOf(a, w, h), cv = canvas(w, h + rise), g = cv.getContext('2d'), cx = w / 2, by = h + rise, c = villaTheme(area);
    g.imageSmoothingEnabled = false;
    const R = (x, y, ww, hh, col) => { g.fillStyle = col; g.fillRect(Math.round(cx + x), Math.round(by + y), Math.round(ww), Math.round(hh)); };
    const B = (x, y, ww, hh, col, hi) => { R(x, y, ww, hh, D); R(x + 1, y + 1, ww - 2, hh - 2, col); if (hi) R(x + 1, y + 1, ww - 2, 1, hi); };
    a.draw({ g, R, B, W: w, H: h, rot, cx, by, c, lt: mix(c.awning, '#FFFFFF', .3), prop: type => drawVillaInteriorProp(g, { type, x: cx, y: by - 1 }, area, 0) });
    return { canvas: cv, rise };
  }

  // size: 돌리기 전 칸 수 [가로, 세로] → { canvas, rise }
  function sprite(type, size, rotation, ownerId) {
    const a = A[type] || A.toy, rot = ((rotation || 0) % 4 + 4) % 4, area = areaOf(ownerId), w = size[0] * 16, h = size[1] * 16;
    if (a.turn) return rot % 2 ? paint(a, h, w, rot, area) : paint(a, w, h, rot, area);
    const base = paint(a, w, h, 0, area);
    if (!rot) return base;
    if (rot === 2 || w === h) { // 세워 둔 물건은 뒤집지 않고 좌우만 바꿈
      if (rot === 1) return base;
      const out = canvas(w, h + base.rise), g = out.getContext('2d'); g.translate(w, 0); g.scale(-1, 1); g.drawImage(base.canvas, 0, 0); return { canvas: out, rise: base.rise };
    }
    const out = canvas(h, w), g = out.getContext('2d'); g.imageSmoothingEnabled = false; g.translate(h / 2, w / 2); g.rotate(rot * Math.PI / 2); g.drawImage(base.canvas, -w / 2, -h / 2, w, h); return { canvas: out, rise: 0 };
  }

  // 뒷벽 256x48. 문은 아래 벽 한 줄(바닥 그림의 첫 줄)까지 이어짐
  const DOOR_X = 208;
  function wallParts(g, top, data, ownerId) {
    const c = villaTheme(areaOf(ownerId)), wall = data.wall || '#e9d5b9', low = mix(wall, c.wall, .35), R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y - top, w, h); };
    R(0, 0, 256, 64, wall); R(0, 0, 256, 4, c.trim); R(0, 4, 256, 1, c.dark);
    for (let x = 10; x < 256; x += 20) R(x, 5, 1, 39, mix(wall, '#FFFFFF', .4));
    R(0, 44, 256, 20, low); R(0, 44, 256, 2, c.trim); R(0, 46, 256, 1, c.dark);
    for (let x = 4; x < 256; x += 24) { R(x, 50, 18, 8, mix(low, '#000000', .1)); R(x, 50, 18, 1, mix(low, '#FFFFFF', .35)); }
    R(0, 60, 256, 4, c.trim); R(0, 63, 256, 1, '#3E2B1F');
    // 창문 두 개
    const night = data.night;
    [34, 118].forEach((x, i) => {
      R(x - 3, 9, 46, 31, '#3E2B1F'); R(x - 2, 10, 44, 29, '#FFF8EC'); R(x, 12, 40, 24, night ? '#27345E' : '#9BD3EC');
      if (night) { [[5, 16], [13, 21], [27, 15], [34, 24], [20, 27]].forEach(([a2, b]) => R(x + a2, b, 1, 1, '#FFFFFF')); if (i) R(x + 27, 15, 5, 5, '#FFF3B0'); } else { R(x + 6, 17, 11, 3, WH); R(x + 9, 15, 5, 3, WH); R(x + 25, 21, 9, 2, WH); }
      R(x, 31, 40, 5, night ? '#274A3A' : GRN); R(x + 4, 28, 8, 4, night ? '#274A3A' : LGR); R(x + 28, 27, 9, 5, night ? '#274A3A' : LGR);
      R(x + 19, 12, 2, 24, '#FFF8EC'); R(x, 23, 40, 1, '#FFF8EC'); R(x - 5, 38, 50, 3, W3); R(x - 5, 38, 50, 1, W4);
      [[x - 5, 8], [x + 37, 8]].forEach(([a2, w]) => { R(a2, 9, w, 28, c.dark); R(a2 + 1, 9, w - 2, 27, c.awning); R(a2 + 3, 9, 1, 27, mix(c.awning, '#FFFFFF', .3)); }); R(x - 7, 7, 54, 2, W1);
    });
    // 벽시계와 벽등
    R(91, 14, 14, 14, '#3E2B1F'); R(92, 15, 12, 12, WH); R(97, 17, 1, 5, D); R(98, 21, 4, 1, D);
    [16, 180].forEach(x => { if (data.lightOn) { R(x - 5, 14, 18, 20, 'rgba(255,226,130,.22)'); R(x - 2, 17, 12, 14, 'rgba(255,226,130,.3)'); } R(x, 19, 8, 9, '#3E2B1F'); R(x + 1, 20, 6, 7, data.lightOn ? '#FFE580' : '#B9B2A2'); R(x + 3, 28, 2, 4, '#3E2B1F'); });
    // 나가는 문
    const X = DOOR_X; R(X - 2, 16, 34, 48, '#3E2B1F'); R(X - 1, 17, 32, 47, c.trim); R(X + 1, 19, 28, 45, W1); R(X + 2, 20, 26, 44, W2); R(X + 6, 23, 18, 11, '#3E2B1F'); R(X + 7, 24, 16, 9, '#FFE9A8'); R(X + 14, 24, 1, 9, '#3E2B1F'); R(X + 5, 39, 20, 9, W1); R(X + 5, 51, 20, 9, W1); R(X + 6, 40, 18, 1, W3); R(X + 6, 52, 18, 1, W3); R(X + 24, 46, 2, 3, YEL);
    R(X + 6, 5, 18, 10, '#3E2B1F'); R(X + 7, 6, 16, 8, CR); villaText(g, String(ownerId), X + 11, 7 - top, '#3E2B1F');
  }
  function drawWall(g, data, ownerId) { wallParts(g, 0, data, ownerId); }
  function drawFloor(g, data, ownerId) {
    const f = data.floor || '#c99b70', line = mix(f, '#5A3A26', .22), hi = mix(f, '#FFFFFF', .12), R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    for (let y = 16, n = 0; y < 192; y += 8, n++) { R(0, y, 256, 8, f); R(0, y + 1, 256, 1, hi); R(0, y, 256, 1, line); for (let x = n % 2 ? 0 : 24; x < 256; x += 48) R(x, y, 1, 8, line); }
    g.save(); g.beginPath(); g.rect(0, 0, 256, 16); g.clip(); wallParts(g, 48, data, ownerId); g.restore();
    R(0, 16, 256, 3, 'rgba(60,40,25,.22)'); R(0, 16, 2, 176, 'rgba(60,40,25,.15)'); R(254, 16, 2, 176, 'rgba(60,40,25,.15)');
    const c = villaTheme(areaOf(ownerId)); R(DOOR_X + 1, 19, 28, 9, mix(c.awning, '#000000', .35)); R(DOOR_X + 2, 20, 26, 7, c.awning); for (let k = 0; k < 6; k++) R(DOOR_X + 5 + k * 4, 23, 2, 1, WH);
    if (data.lightOn) [44, 128].forEach(x => { g.fillStyle = 'rgba(255,240,190,.10)'; g.fillRect(x - 8, 19, 40, 60); });
  }

  return { sprite, drawWall, drawFloor, DOOR_X, isFlat: t => !!(A[t] && A[t].flat), canWalk: t => !!(A[t] && (A[t].flat || A[t].walk)), has: t => !!A[t] };
})();
