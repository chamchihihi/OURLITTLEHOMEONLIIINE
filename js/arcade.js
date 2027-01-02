// ===== 게임방 공통: 게임 이동 메뉴, 돌아가기, 접속 표시 =====
const OLHArcade = (() => {
  const GAMES = [['arcade.html', '코인 받기'], ['rhythm.html', '리듬 게임'], ['omok.html', '오목 대결'], ['chess.html', '체스 대결']];

  function setup(page) {
    const nav = document.createElement('nav');
    nav.className = 'games'; nav.setAttribute('aria-label', '게임 고르기');
    GAMES.forEach(([href, name]) => {
      const a = document.createElement('a');
      a.href = href; a.textContent = name;
      if (href === page) { a.className = 'on'; a.setAttribute('aria-current', 'page'); }
      nav.append(a);
    });
    document.querySelector('.bar').after(nav);
    // 라운지 오락기나 월드 알림에서 왔으면 게임으로, 아니면 상점으로
    const back = document.getElementById('back');
    let to = 'shop.html';
    try {
      if ((JSON.parse(sessionStorage.getItem('olh_return')) || {}).area === 'L1') { to = 'game.html'; back.textContent = '← 라운지로'; }
      else if (/game\.html/.test(document.referrer) || sessionStorage.getItem('olh_from_world')) { sessionStorage.setItem('olh_from_world', '1'); to = 'game.html'; back.textContent = '← 월드로'; }
    } catch {}
    back.onclick = () => { try { sessionStorage.removeItem('olh_from_world'); } catch {} location.href = to; };
  }

  // 게임하는 동안 접속 중으로 표시하고, 월드에는 서 있지 않게 함
  function login(onUser, onGuest) {
    let me = null;
    try {
      OLHFirebase.watchAuthState(state => {
        if (!state.authenticated || !state.resident) { me = null; onGuest(); return; }
        if (me) return;
        me = state.resident;
        OLHFirebase.startPresence(me.id, 'arcade');
        OLHFirebase.pushMyPlayer(me.id, { x: 0, y: 0, dir: 'down', moving: false, location: 'arcade' }, true);
        onUser(me);
      });
    } catch { onGuest(); }
  }
  return { setup, login };
})();