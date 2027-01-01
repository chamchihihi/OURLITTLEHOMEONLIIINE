// ===== 코인 지갑 · 입금 · 상점 =====
// 코인이 바뀔 때마다 이유(kind)와 순번(n)을 함께 저장하고, database.rules.json이 금액을 다시 검사합니다.
// 아래 숫자를 바꾸면 보안 규칙의 같은 숫자도 바꿔야 합니다.
const COIN_RULES = { pick: 10, pickMax: 10, gameMax: 30, gameDayMax: 100, sendMax: 10000 };

// 상점 아이템은 이름 앞 글자가 가격: a_ 100, b_ 200, c_ 300, d_ 500
const SHOP_PRICE = { a: 100, b: 200, c: 300, d: 500 };
const isShopKey = k => /^[abcd]_[a-z]{1,12}$/.test(k);
const shopPrice = k => SHOP_PRICE[k[0]];

// 코인 도트 (x, y: 가운데 아래)
function drawCoin(g, x, y, t = 0) {
  const R = (a, b, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x) + a, Math.round(y) + b, w, h); };
  const thin = Math.floor(t * 4) % 4 === 2;
  if (thin) { R(-2, -9, 4, 9, '#7A4E0C'); R(-1, -8, 2, 7, '#F2C230'); return; }
  R(-3, -9, 6, 9, '#7A4E0C'); R(-4, -8, 8, 7, '#7A4E0C'); R(-3, -8, 6, 7, '#F2C230'); R(-2, -7, 2, 4, '#FFF0A8'); R(0, -6, 1, 3, '#C98F1B');
}

// 그날의 코인 10개 자리 (모두 같은 자리, 줍는 건 각자)
function dailyCoinSpots(day) {
  const T = GAME.TILE, spots = [];
  let s = (day * 2654435761) >>> 0;
  const rnd = n => { s = (Math.imul(s ^ (s >>> 15), 2246822519) + 1013904223) >>> 0; return s % n; };
  for (let i = 0; i < 4000 && spots.length < COIN_RULES.pickMax; i++) {
    const x = (1 + rnd(46)) * T + 8, y = (1 + rnd(26)) * T + 10;
    const inBuilding = BUILDINGS.some(b => x > b.x * T - 10 && x < (b.x + b.w) * T + 10 && y > b.y * T - 10 && y < (b.y + b.h) * T + 10);
    const behindTree = VILLA_PROPS.some(p => p.type === 'tree' && Math.abs(p.x * T - x) < 18 && y > p.y * T - 34 && y < p.y * T + 4);
    if (inBuilding || behindTree || villaBoxBlocked(x - 10, y - 10, x + 10, y + 8)) continue;
    if (spots.every(p => Math.hypot(p.x - x, p.y - y) > 60)) spots.push({ x, y });
  }
  return spots;
}

const OLHShop = (() => {
  const db = () => OLHFirebase.ensureInit().db;
  const today = () => Math.floor((OLHFirebase.serverNow() + 9 * 3600000) / 86400000);
  let chain = Promise.resolve();

  // 지갑을 읽고 → 바꿀 내용을 만들고 → 관련 데이터와 한 번에 저장. 다른 탭과 겹쳐 거절되면 한 번 더 시도
  function commit(id, build) {
    const job = async () => {
      for (let tries = 0; ; tries++) {
        const w = (await db().ref(`coins/${id}`).once('value')).val() || {};
        const r = await build(w);
        if (!r) return null;
        const keep = {};
        ['pickDay', 'pickN', 'pickGot', 'gameDay', 'gameSum'].forEach(k => { if (w[k] !== undefined) keep[k] = w[k]; });
        const next = { ...keep, n: (w.n || 0) + 1, ...r.wallet, balance: (w.balance || 0) + r.add };
        try { await db().ref().update({ [`coins/${id}`]: next, ...r.paths }); return next; }
        catch (err) { if (tries || !isDenied(err)) throw err; }
      }
    };
    const p = chain.then(job);
    chain = p.catch(() => {});
    return p;
  }
  const isDenied = err => /permission/i.test(`${err && err.code} ${err && err.message}`);
  const errorText = err => isDenied(err) ? '저장 권한이 없어요. 새 Firebase 보안 규칙을 게시해야 해요.' : err.message;

  function watch(path, cb, onError) {
    const ref = db().ref(path), h = snap => cb(snap.val() || {});
    ref.on('value', h, err => { if (onError) onError(err); });
    return () => ref.off('value', h);
  }

  const gotToday = w => w && w.pickDay === today() && /^[01]{10}$/.test(w.pickGot) ? w.pickGot : '0000000000';
  const gameLeft = w => COIN_RULES.gameDayMax - (w && w.gameDay === today() ? w.gameSum || 0 : 0);

  const pick = (id, i) => commit(id, w => {
    const got = gotToday(w), day = today();
    if (got[i] === '1') return null;
    return { add: COIN_RULES.pick, wallet: { kind: 'pick', pickDay: day, pickN: (w.pickDay === day ? w.pickN || 0 : 0) + 1, pickGot: got.slice(0, i) + '1' + got.slice(i + 1) } };
  });

  // 받은 코인 수를 돌려줌 (하루 한도를 다 채웠으면 0)
  async function finishGame(id, score) {
    let amount = 0;
    await commit(id, w => {
      const day = today();
      amount = Math.max(0, Math.min(COIN_RULES.gameMax, Math.floor(score), gameLeft(w)));
      if (!amount) return null;
      return { add: amount, wallet: { kind: 'game', amount, gameDay: day, gameSum: (w.gameDay === day ? w.gameSum || 0 : 0) + amount } };
    });
    return amount;
  }

  const newKey = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  function checkAmount(amount) {
    if (!Number.isInteger(amount) || amount < 1 || amount > COIN_RULES.sendMax) throw new Error(`금액은 1~${COIN_RULES.sendMax} 사이의 숫자로 적어 주세요.`);
  }
  const gift = (from, kind, amount, memo) => {
    const g = { from, kind, amount, at: firebase.database.ServerValue.TIMESTAMP }, m = String(memo || '').trim().slice(0, 30);
    if (m) g.memo = m;
    return g;
  };

  async function send(id, to, amount, memo) {
    checkAmount(amount);
    if (!getResidentById(to) || to === id) throw new Error('받을 친구를 골라 주세요.');
    const key = newKey();
    return commit(id, w => {
      if ((w.balance || 0) < amount) throw new Error('가진 코인보다 많이 보낼 수 없어요.');
      return { add: -amount, wallet: { kind: 'send', key, to, amount }, paths: { [`coinGifts/${to}/${key}`]: gift(id, 'send', amount, memo) } };
    });
  }

  // 관리자 선물: 관리자 코인은 줄지 않음
  async function adminGive(ids, amount, memo) {
    checkAmount(amount);
    const paths = {};
    ids.forEach(to => { paths[`coinGifts/${to}/${newKey()}`] = gift('10', 'admin', amount, memo); });
    await db().ref().update(paths);
  }

  function buy(id, item) {
    if (!isShopKey(item)) return Promise.reject(new Error('없는 아이템이에요.'));
    return commit(id, w => {
      if ((w.balance || 0) < shopPrice(item)) throw new Error('코인이 부족해요.');
      return { add: -shopPrice(item), wallet: { kind: 'buy', key: item }, paths: { [`shopOwned/${id}/${item}`]: true } };
    });
  }

  // 받은 코인을 자동으로 지갑에 넣고 알려 줌
  function autoClaim(id, onClaim) {
    const busy = new Set();
    return watch(`coinGifts/${id}`, list => Object.keys(list).forEach(key => {
      if (busy.has(key)) return;
      busy.add(key);
      let got = null;
      commit(id, async () => {
        got = (await db().ref(`coinGifts/${id}/${key}`).once('value')).val();
        return got && { add: got.amount, wallet: { kind: 'claim', key }, paths: { [`coinGifts/${id}/${key}`]: null } };
      }).then(done => {
        if (!done) return;
        const from = getResidentById(got.from);
        const text = `${got.kind === 'admin' ? '관리자 선물' : `${got.from}번 ${from ? from.name : ''}님의 입금`}: ${got.amount}코인을 받았어요!${got.memo ? ` "${got.memo}"` : ''}`;
        if (onClaim) onClaim(text); else toast(text);
      }).catch(err => { busy.delete(key); console.warn('입금 받기 실패:', err); });
    }));
  }

  function toast(text) {
    const d = document.createElement('div');
    d.setAttribute('role', 'status'); d.textContent = text;
    d.style.cssText = 'position:fixed;left:50%;bottom:90px;transform:translateX(-50%);z-index:999;background:#2a211c;color:#ffe9a8;border:2px solid #f2c230;border-radius:4px;padding:10px 14px;font:12px Galmuri11,sans-serif;max-width:90vw;pointer-events:none';
    document.querySelectorAll('.olh-coin-toast').forEach(e => e.remove());
    d.className = 'olh-coin-toast'; document.body.append(d); setTimeout(() => d.remove(), 3500);
  }

  return {
    today, pick, finishGame, send, adminGive, buy, autoClaim, toast, errorText, gotToday, gameLeft,
    watchWallet: (id, cb, e) => watch(`coins/${id}`, cb, e),
    watchOwned: (id, cb, e) => watch(`shopOwned/${id}`, cb, e),
  };
})();
