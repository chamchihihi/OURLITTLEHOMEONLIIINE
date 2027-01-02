// ===== 체스 규칙: 칸 0~63 (0 = a8, 63 = h1), 대문자 = 흰 말 =====
const OLHChess = (() => {
  const START = 'rnbqkbnrpppppppp' + '.'.repeat(32) + 'PPPPPPPPRNBQKBNR';
  const KNIGHT = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
  const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]], LINE = [[1, 0], [-1, 0], [0, 1], [0, -1]], ALL = [...DIAG, ...LINE];
  const isWhite = p => p >= 'A' && p <= 'Z', own = (p, turn) => p !== '.' && isWhite(p) === (turn === 0);
  const at = (x, y) => x >= 0 && x < 8 && y >= 0 && y < 8 ? y * 8 + x : -1;
  const name = i => String.fromCharCode(97 + i % 8) + (8 - (i >> 3)), index = s => (8 - Number(s[1])) * 8 + s.charCodeAt(0) - 97;
  const start = () => ({ b: [...START], turn: 0, castle: 'KQkq', ep: -1, half: 0 });

  // i 칸을 by(0 흰색, 1 검은색) 쪽이 공격하는지
  function attacked(b, i, by) {
    const x = i % 8, y = i >> 3, is = (j, k) => j >= 0 && b[j] === (by ? k : k.toUpperCase());
    const py = by ? y - 1 : y + 1;
    if (is(at(x - 1, py), 'p') || is(at(x + 1, py), 'p')) return true;
    if (KNIGHT.some(([a, c]) => is(at(x + a, y + c), 'n')) || ALL.some(([a, c]) => is(at(x + a, y + c), 'k'))) return true;
    return [[DIAG, 'b'], [LINE, 'r']].some(([dirs, k]) => dirs.some(([a, c]) => {
      for (let n = 1; ; n++) { const j = at(x + a * n, y + c * n); if (j < 0) return false; if (b[j] !== '.') return is(j, k) || is(j, 'q'); }
    }));
  }
  const check = s => attacked(s.b, s.b.indexOf(s.turn ? 'k' : 'K'), 1 - s.turn);

  function apply(s, f, t) {
    const b = s.b.slice(), p = b[f], k = p.toLowerCase(), took = b[t] !== '.';
    b[t] = p; b[f] = '.';
    if (k === 'p' && t === s.ep) b[t + (s.turn ? -8 : 8)] = '.';                        // 앙파상
    if (k === 'p' && (t < 8 || t > 55)) b[t] = s.turn ? 'q' : 'Q';                       // 끝까지 가면 퀸
    if (k === 'k' && Math.abs(t - f) === 2) { const r = t > f ? [f + 3, f + 1] : [f - 4, f - 1]; b[r[1]] = b[r[0]]; b[r[0]] = '.'; } // 캐슬링
    let castle = s.castle;
    [[60, 'KQ'], [63, 'K'], [56, 'Q'], [4, 'kq'], [7, 'k'], [0, 'q']].forEach(([i, c]) => { if (f === i || t === i) castle = [...castle].filter(x => !c.includes(x)).join(''); });
    return { b, turn: 1 - s.turn, castle, ep: k === 'p' && Math.abs(t - f) === 16 ? (f + t) / 2 : -1, half: k === 'p' || took ? 0 : s.half + 1 };
  }

  // f 칸의 말이 갈 수 있는 칸들
  function moves(s, f) {
    const b = s.b, p = b[f], list = [];
    if (!own(p, s.turn)) return list;
    const x = f % 8, y = f >> 3, k = p.toLowerCase(), go = j => { if (j >= 0 && !own(b[j], s.turn)) list.push(j); };
    if (k === 'p') {
      const d = s.turn ? 1 : -1, one = at(x, y + d);
      if (one >= 0 && b[one] === '.') { list.push(one); if (y === (s.turn ? 1 : 6) && b[at(x, y + 2 * d)] === '.') list.push(at(x, y + 2 * d)); }
      [x - 1, x + 1].forEach(c => { const j = at(c, y + d); if (j >= 0 && (own(b[j], 1 - s.turn) || j === s.ep)) list.push(j); });
    } else if (k === 'n') KNIGHT.forEach(([a, c]) => go(at(x + a, y + c)));
    else if (k === 'k') {
      ALL.forEach(([a, c]) => go(at(x + a, y + c)));
      const free = (...cells) => cells.every(j => b[j] === '.'), safe = (...cells) => cells.every(j => !attacked(b, j, 1 - s.turn));
      if (s.castle.includes(s.turn ? 'k' : 'K') && free(f + 1, f + 2) && safe(f, f + 1, f + 2)) list.push(f + 2);
      if (s.castle.includes(s.turn ? 'q' : 'Q') && free(f - 1, f - 2, f - 3) && safe(f, f - 1, f - 2)) list.push(f - 2);
    } else (k === 'b' ? DIAG : k === 'r' ? LINE : ALL).forEach(([a, c]) => {
      for (let n = 1; ; n++) { const j = at(x + a * n, y + c * n); if (j < 0) break; go(j); if (b[j] !== '.') break; }
    });
    return list.filter(t => { const n = apply(s, f, t); return !attacked(n.b, n.b.indexOf(s.turn ? 'k' : 'K'), 1 - s.turn); });
  }
  const any = s => s.b.some((p, i) => own(p, s.turn) && moves(s, i).length);
  const key = s => s.b.join('') + s.turn + s.castle + (s.ep >= 0 && s.b.some((p, i) => p.toLowerCase() === 'p' && own(p, s.turn) && moves(s, i).includes(s.ep)) ? s.ep : '');

  // 'e2e4e7e5...' 기록을 처음부터 다시 둠. end: '' | 'mate' | 'stale' | 'draw'
  function play(text) {
    let s = start(); const seen = {}, count = () => { const k = key(s); return seen[k] = (seen[k] || 0) + 1; };
    let same = count(), last = null, bad = false;
    for (let i = 0; i + 3 < (text || '').length; i += 4) {
      const f = index(text.slice(i, i + 2)), t = index(text.slice(i + 2, i + 4));
      if (!moves(s, f).includes(t)) { bad = true; break; }
      s = apply(s, f, t); last = [f, t]; same = count();
    }
    const rest = s.b.filter(p => p !== '.' && p.toLowerCase() !== 'k').map(p => p.toLowerCase());
    const weak = !rest.length || (rest.length === 1 && 'bn'.includes(rest[0]));
    const end = bad ? '' : !any(s) ? (check(s) ? 'mate' : 'stale') : weak || same >= 3 || s.half >= 100 || text.length >= 1600 ? 'draw' : '';
    return { s, last, bad, end, check: check(s) };
  }
  return { start, moves, apply, play, name, index, own };
})();