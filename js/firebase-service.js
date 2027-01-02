// ===== OUR LITTLE HOME ONLINE · Firebase 실시간 서비스 계층 =====
(() => {
  'use strict';

  let app = null;
  let auth = null;
  let db = null;
  let currentUser = null;
  let currentResident = null;
  let presenceRef = null;
  let connectedRef = null;
  let connectedHandler = null;
  let serverTimeOffset = 0;
  let lastPlayerPushAt = 0;
  let lastPlayerPayload = null;
  let pendingPlayerTimer = null;
  let pendingPlayerState = null;

  function ensureInit() {
    if (typeof firebase === 'undefined') {
      throw new Error('Firebase SDK를 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.');
    }
    if (!app) {
      app = firebase.apps.length ? firebase.app() : firebase.initializeApp(OLH_FIREBASE_CONFIG);
      auth = firebase.auth();
      db = firebase.database();
      // 서버 시간 오프셋 동기화 (낮/밤 시간대 전체 일치용)
      db.ref('.info/serverTimeOffset').on('value', snap => {
        serverTimeOffset = Number(snap.val() || 0);
      });
    }
    return { app, auth, db };
  }

  function serverNow() {
    return Date.now() + serverTimeOffset;
  }

  function mapAuthError(err) {
    const code = err && err.code ? err.code : '';
    switch (code) {
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found':
        return '주민 번호 또는 개인 입주 코드가 올바르지 않아요. 다시 확인해 주세요.';
      case 'auth/invalid-email':
        return '올바른 주민 번호(02~19, 21~25, 27)를 선택해 주세요.';
      case 'auth/user-disabled':
        return '현재 비활성화된 입주민 계정이에요. 관리자(10번 시율)에게 문의해 주세요.';
      case 'auth/too-many-requests':
        return '로그인 시도가 너무 많아요. 잠시 후 다시 시도해 주세요.';
      case 'auth/network-request-failed':
        return '네트워크 연결이 불안정해요. 인터넷 상태를 확인해 주세요.';
      case 'auth/operation-not-allowed':
        return 'Firebase 이메일/비밀번호 인증이 활성화되어 있지 않아요.';
      default:
        return err && err.message ? `로그인에 실패했어요. (${code || err.message})` : '로그인에 실패했어요.';
    }
  }

  async function loginWithResidentCode(residentId, inviteCode) {
    const { auth: a } = ensureInit();
    const normId = normalizeResidentId(residentId);
    if (!normId) {
      throw new Error('유효한 주민 번호(02~19, 21~25, 27)를 입력해 주세요. (01번, 20번은 존재하지 않아요)');
    }
    const cleanCode = String(inviteCode || '').trim();
    if (!cleanCode) {
      throw new Error('개인 입주 코드를 입력해 주세요.');
    }
    const email = residentIdToEmail(normId);
    try {
      const cred = await a.signInWithEmailAndPassword(email, cleanCode);
      const signedId = emailToResidentId(cred.user && cred.user.email);
      if (!signedId || signedId !== normId) {
        await a.signOut();
        throw new Error('계정 정보와 주민 번호가 일치하지 않아 로그인을 취소했어요.');
      }
      currentUser = cred.user;
      currentResident = getResidentById(signedId);
      return { user: currentUser, resident: currentResident };
    } catch (err) {
      if (err && err.code) {
        throw new Error(mapAuthError(err));
      }
      throw err;
    }
  }

  async function logout(redirectUrl = 'index.html') {
    const { auth: a, db: d } = ensureInit();
    try {
      stopPresence();
      if (currentResident) {
        await d.ref(`presence/${currentResident.id}`).set({
          online: false,
          uid: currentUser ? currentUser.uid : null,
          lastSeen: firebase.database.ServerValue.TIMESTAMP,
          location: 'offline',
        });
      }
    } catch (e) {
      console.warn('오프라인 상태 기록 중 경고:', e);
    }
    await a.signOut();
    currentUser = null;
    currentResident = null;
    if (redirectUrl) {
      location.href = redirectUrl;
    }
  }

  function watchAuthState(callback) {
    const { auth: a } = ensureInit();
    return a.onAuthStateChanged(async user => {
      if (!user) {
        currentUser = null;
        currentResident = null;
        callback({ authenticated: false, user: null, resident: null });
        return;
      }
      const residentId = emailToResidentId(user.email);
      const resident = residentId ? getResidentById(residentId) : null;
      if (!resident) {
        // 허용된 24명 계정이 아닌 경우 즉시 로그아웃
        console.warn('허용되지 않은 계정 이메일:', user.email);
        await a.signOut();
        currentUser = null;
        currentResident = null;
        callback({ authenticated: false, user: null, resident: null, invalidAccount: true });
        return;
      }
      currentUser = user;
      currentResident = resident;
      callback({
        authenticated: true,
        user,
        resident,
        isAdmin: isAdminResidentId(resident.id),
      });
    });
  }

  // ===== 실시간 온라인/오프라인 (onDisconnect + 자동 재연결) =====
  function startPresence(residentId, locationLabel = 'world', onConnectionChange) {
    const { db: d } = ensureInit();
    stopPresence();
    presenceRef = d.ref(`presence/${residentId}`);
    connectedRef = d.ref('.info/connected');

    connectedHandler = snap => {
      const isConnected = snap.val() === true;
      if (typeof onConnectionChange === 'function') {
        onConnectionChange(isConnected);
      }
      if (!isConnected || !currentUser) return;

      const offlinePayload = {
        online: false,
        uid: currentUser.uid,
        lastSeen: firebase.database.ServerValue.TIMESTAMP,
        location: 'offline',
      };
      const onlinePayload = {
        online: true,
        uid: currentUser.uid,
        lastSeen: firebase.database.ServerValue.TIMESTAMP,
        location: locationLabel,
      };

      presenceRef.onDisconnect().set(offlinePayload).then(() => {
        return presenceRef.set(onlinePayload);
      }).catch(err => {
        console.warn('접속 상태(presence) 동기화 오류:', err);
      });
    };

    connectedRef.on('value', connectedHandler);
  }

  function updatePresenceLocation(residentId, locationLabel) {
    if (!currentUser || !db) return Promise.resolve();
    return db.ref(`presence/${residentId}`).update({
      online: true,
      location: locationLabel,
      lastSeen: firebase.database.ServerValue.TIMESTAMP,
    }).catch(() => {});
  }

  function stopPresence() {
    if (connectedRef && connectedHandler) {
      connectedRef.off('value', connectedHandler);
    }
    connectedRef = null;
    connectedHandler = null;
    presenceRef = null;
  }

  function watchPresence(cb) {
    const { db: d } = ensureInit();
    const ref = d.ref('presence');
    const handler = snap => cb(snap.val() || {});
    ref.on('value', handler);
    return () => ref.off('value', handler);
  }

  // ===== 멀티플레이어 위치/방향/말풍선 동기화 (쓰로틀링 최적화) =====
  function watchPlayers(cb) {
    const { db: d } = ensureInit();
    const ref = d.ref('players');
    const handler = snap => cb(snap.val() || {});
    ref.on('value', handler);
    return () => ref.off('value', handler);
  }

  function pushMyPlayer(residentId, state, force = false) {
    const { db: d } = ensureInit();
    const payload = {
      x: Math.round(state.x * 10) / 10,
      y: Math.round(state.y * 10) / 10,
      dir: state.dir || 'down',
      moving: !!state.moving,
      season: state.season === 'summer' ? 'summer' : 'winter',
      say: state.say ? String(state.say).slice(0, 100) : '',
      sayAt: Number(state.sayAt || 0),
      location: state.location ? String(state.location).slice(0, 40) : '',
      ride: state.ride ? String(state.ride).slice(0, 40) : '', // 차에 초대한 친구들 또는 초대에 대한 대답
    };

    // 직전 전송과 완전히 동일하면 쓰기 생략
    if (!force && lastPlayerPayload &&
      lastPlayerPayload.x === payload.x &&
      lastPlayerPayload.y === payload.y &&
      lastPlayerPayload.dir === payload.dir &&
      lastPlayerPayload.moving === payload.moving &&
      lastPlayerPayload.season === payload.season &&
      lastPlayerPayload.say === payload.say &&
      lastPlayerPayload.sayAt === payload.sayAt &&
      lastPlayerPayload.ride === payload.ride &&
      lastPlayerPayload.location === payload.location) {
      return;
    }

    const now = performance.now();
    const minInterval = 90; // 초당 약 11회 이하로 제한해 Firebase 쓰기 최적화

    if (force || now - lastPlayerPushAt >= minInterval) {
      if (pendingPlayerTimer) {
        clearTimeout(pendingPlayerTimer);
        pendingPlayerTimer = null;
      }
      lastPlayerPushAt = now;
      lastPlayerPayload = payload;
      d.ref(`players/${residentId}`).set({
        ...payload,
        updatedAt: firebase.database.ServerValue.TIMESTAMP,
      }).catch(err => console.warn('플레이어 위치 전송 실패:', err));
    } else {
      pendingPlayerState = { residentId, state };
      if (!pendingPlayerTimer) {
        pendingPlayerTimer = setTimeout(() => {
          pendingPlayerTimer = null;
          if (pendingPlayerState) {
            const p = pendingPlayerState;
            pendingPlayerState = null;
            pushMyPlayer(p.residentId, p.state, true);
          }
        }, minInterval - (now - lastPlayerPushAt) + 5);
      }
    }
  }

  // ===== 전체 채팅 =====
  function watchGlobalChat(limit, cb) {
    const { db: d } = ensureInit();
    const q = d.ref('globalChat').orderByChild('createdAt').limitToLast(limit || 80);
    const handler = snap => {
      const list = [];
      snap.forEach(child => {
        const val = child.val();
        if (val && typeof val.text === 'string') {
          list.push({ id: child.key, ...val });
        }
      });
      cb(list);
    };
    q.on('value', handler);
    return () => q.off('value', handler);
  }

  function sendGlobalChat(resident, rawText) {
    const { db: d } = ensureInit();
    const text = String(rawText || '').trim();
    if (!text) return Promise.reject(new Error('빈 메시지는 보낼 수 없어요.'));
    if (text.length > 100) return Promise.reject(new Error('메시지는 100자 이내로 입력해 주세요.'));
    return d.ref('globalChat').push({
      senderId: resident.id,
      senderName: resident.name,
      text,
      createdAt: firebase.database.ServerValue.TIMESTAMP,
    });
  }

  function deleteGlobalChatMessage(msgId) {
    const { db: d } = ensureInit();
    return d.ref(`globalChat/${msgId}`).remove();
  }

  // ===== 1:1 개인 채팅 =====
  function watchDirectMessages(myId, peerId, limit, cb) {
    const { db: d } = ensureInit();
    const dmId = makeDmRoomId(myId, peerId);
    const q = d.ref(`directMessages/${dmId}/messages`).orderByChild('createdAt').limitToLast(limit || 80);
    const handler = snap => {
      const list = [];
      snap.forEach(child => {
        const val = child.val();
        if (val && typeof val.text === 'string') {
          list.push({ id: child.key, ...val });
        }
      });
      cb(list, dmId);
    };
    q.on('value', handler, err => {
      console.warn('개인 채팅 구독 오류:', err);
      cb([], dmId, err);
    });
    return () => q.off('value', handler);
  }

  async function sendDirectMessage(myResident, peerId, rawText) {
    const { db: d } = ensureInit();
    const text = String(rawText || '').trim();
    if (!text) throw new Error('빈 메시지는 보낼 수 없어요.');
    if (text.length > 120) throw new Error('개인 메시지는 120자 이내로 입력해 주세요.');
    if (myResident.id === peerId) throw new Error('자기 자신에게는 개인 채팅을 보낼 수 없어요.');

    const dmId = makeDmRoomId(myResident.id, peerId);
    const ts = firebase.database.ServerValue.TIMESTAMP;
    await d.ref(`directMessages/${dmId}/messages`).push({
      senderId: myResident.id,
      senderName: myResident.name,
      text,
      createdAt: ts,
    });
    // 상대방과 내 수신함 메타데이터 갱신 (새 메시지 알림용)
    const preview = text.slice(0, 32);
    await Promise.allSettled([
      d.ref(`dmInbox/${peerId}/${myResident.id}`).set({
        fromId: myResident.id,
        fromName: myResident.name,
        lastText: preview,
        updatedAt: ts,
        unread: true,
      }),
      d.ref(`dmInbox/${myResident.id}/${peerId}`).set({
        fromId: myResident.id,
        fromName: myResident.name,
        lastText: preview,
        updatedAt: ts,
        unread: false,
      }),
    ]);
  }

  function watchDmInbox(myId, cb) {
    const { db: d } = ensureInit();
    const ref = d.ref(`dmInbox/${myId}`);
    const handler = snap => cb(snap.val() || {});
    ref.on('value', handler);
    return () => ref.off('value', handler);
  }

  function markDmRead(myId, peerId) {
    const { db: d } = ensureInit();
    return d.ref(`dmInbox/${myId}/${peerId}/unread`).set(false).catch(() => {});
  }

  // ===== 방 데이터 · 불빛 · 커스텀 가구 =====
  function watchAllRooms(cb) {
    const { db: d } = ensureInit();
    const ref = d.ref('rooms');
    const handler = snap => cb(snap.val() || {});
    ref.on('value', handler);
    return () => ref.off('value', handler);
  }

  function watchRoom(residentId, cb) {
    const { db: d } = ensureInit();
    const ref = d.ref(`rooms/${residentId}`);
    const handler = snap => cb(snap.val() || null);
    ref.on('value', handler);
    return () => ref.off('value', handler);
  }

  function saveRoom(residentId, roomData) {
    const { db: d } = ensureInit();
    const cleanItems = Array.isArray(roomData.items)
      ? roomData.items.slice(0, 192).map(it => ({
          type: String(it.type || 'bed').slice(0, 48),
          pos: Number(it.pos || 0),
          rotation: Number(it.rotation || 0) % 4,
        }))
      : [];
    return d.ref(`rooms/${residentId}`).set({
      wall: String(roomData.wall || '#e9d5b9'),
      floor: String(roomData.floor || '#c99b70'),
      lightOn: roomData.lightOn !== false,
      items: cleanItems,
      updatedAt: firebase.database.ServerValue.TIMESTAMP,
    });
  }

  function setRoomLight(residentId, lightOn) {
    const { db: d } = ensureInit();
    return d.ref(`rooms/${residentId}`).update({
      lightOn: !!lightOn,
      updatedAt: firebase.database.ServerValue.TIMESTAMP,
    });
  }

  function watchCustomFurniture(residentId, cb) {
    const { db: d } = ensureInit();
    const ref = d.ref(`customFurniture/${residentId}`);
    const handler = snap => {
      const val = snap.val() || {};
      const list = Object.keys(val).map(k => ({ id: k, ...val[k] }));
      cb(list);
    };
    ref.on('value', handler);
    return () => ref.off('value', handler);
  }

  function saveCustomFurniture(residentId, item) {
    const { db: d } = ensureInit();
    return d.ref(`customFurniture/${residentId}/${item.id}`).set({
      id: item.id,
      name: String(item.name || '나만의 가구').slice(0, 16),
      pixels: item.pixels,
      ownerId: residentId,
      updatedAt: firebase.database.ServerValue.TIMESTAMP,
    });
  }

  function deleteCustomFurniture(residentId, itemId) {
    const { db: d } = ensureInit();
    return d.ref(`customFurniture/${residentId}/${itemId}`).remove();
  }

  // ===== 캐릭터 도트 수정 데이터 =====
  function watchAllPixelEdits(cb) {
    const { db: d } = ensureInit();
    const ref = d.ref('pixelEdits');
    const handler = snap => cb(snap.val() || {});
    ref.on('value', handler);
    return () => ref.off('value', handler);
  }

  function savePixelEdit(residentId, dir, patchObj) {
    const { db: d } = ensureInit();
    if (!patchObj || Object.keys(patchObj).length === 0) {
      return d.ref(`pixelEdits/${residentId}/${dir}`).remove();
    }
    return d.ref(`pixelEdits/${residentId}/${dir}`).set(patchObj);
  }

  // ===== 광장 꾸미기 (모두 볼 수 있고 관리자 10번만 저장) =====
  function watchPlaza(cb, onError) {
    const { db: d } = ensureInit();
    const ref = d.ref('plazaDecor');
    const handler = snap => cb(snap.val() || {});
    ref.on('value', handler, err => { if (onError) onError(err); });
    return () => ref.off('value', handler);
  }

  async function savePlaza(plaza) {
    await ensureInit().db.ref('plazaDecor').set({
      ...normalizePlaza(plaza),
      updatedAt: firebase.database.ServerValue.TIMESTAMP,
    });
  }

  // ===== 창문 꾸미기 (모든 입주민이 볼 수 있고 본인만 저장) =====
  function watchAllWindowDecor(cb, onError) {
    const { db: d } = ensureInit();
    const ref = d.ref('windowDecor');
    const handler = snap => cb(snap.val() || {});
    ref.on('value', handler, err => { if (onError) onError(err); });
    return () => ref.off('value', handler);
  }

  async function saveWindowDecor(residentId, decor) {
    await ensureInit().db.ref(`windowDecor/${residentId}`).set({
      ...normalizeWindowDecor(decor),
      updatedAt: firebase.database.ServerValue.TIMESTAMP,
    });
  }

  // ===== 내 자동차 (주민당 slot1~slot3, 최대 3대) =====
  function carRef(residentId, slot) {
    if (!/^slot[1-3]$/.test(slot)) throw new Error('자동차는 최대 3대까지 저장할 수 있어요.');
    return ensureInit().db.ref(`cars/${residentId}/${slot}`);
  }

  function watchCars(residentId, cb, onError) {
    const { db: d } = ensureInit();
    const ref = d.ref(`cars/${residentId}`);
    const handler = snap => cb(snap.val() || {});
    ref.on('value', handler, err => { if (onError) onError(err); });
    return () => ref.off('value', handler);
  }

  async function saveCar(residentId, slot, car) {
    await carRef(residentId, slot).set({
      ...normalizeCar(car),
      updatedAt: firebase.database.ServerValue.TIMESTAMP,
    });
  }

  async function deleteCar(residentId, slot) {
    await carRef(residentId, slot).remove();
  }

  // ===== 오목(duels/신청한 사람) · 체스(chess/신청한 사람) 대결 =====
  function watchDuels(cb, onError, path = 'duels') {
    const { db: d } = ensureInit();
    const ref = d.ref(path);
    const handler = snap => cb(snap.val() || {});
    ref.on('value', handler, err => { if (onError) onError(err); });
    return () => ref.off('value', handler);
  }

  function setDuel(hostId, duel, path = 'duels') {
    const { db: d } = ensureInit();
    return duel ? d.ref(`${path}/${hostId}`).set(duel) : d.ref(`${path}/${hostId}`).remove();
  }

  // ===== 친구 방 방문 요청 / 수락 / 거절 + 방 안 대화 =====
  function sendVisitRequest(hostId, guestResident) {
    const { db: d } = ensureInit();
    return d.ref(`visitRequests/${hostId}/${guestResident.id}`).set({
      hostId,
      guestId: guestResident.id,
      guestName: guestResident.name,
      status: 'pending',
      createdAt: firebase.database.ServerValue.TIMESTAMP,
      updatedAt: firebase.database.ServerValue.TIMESTAMP,
    });
  }

  function cancelVisitRequest(hostId, guestId) {
    const { db: d } = ensureInit();
    return d.ref(`visitRequests/${hostId}/${guestId}`).remove();
  }

  function respondVisitRequest(hostId, guestId, status) {
    const { db: d } = ensureInit();
    if (status === 'remove') {
      return d.ref(`visitRequests/${hostId}/${guestId}`).remove();
    }
    return d.ref(`visitRequests/${hostId}/${guestId}`).update({
      status, // 'accepted' | 'rejected'
      updatedAt: firebase.database.ServerValue.TIMESTAMP,
    });
  }

  function watchIncomingVisitRequests(hostId, cb) {
    const { db: d } = ensureInit();
    const ref = d.ref(`visitRequests/${hostId}`);
    const handler = snap => {
      const val = snap.val() || {};
      const list = Object.keys(val).map(k => ({ guestId: k, ...val[k] }));
      cb(list);
    };
    ref.on('value', handler);
    return () => ref.off('value', handler);
  }

  function watchVisitPermission(hostId, guestId, cb) {
    const { db: d } = ensureInit();
    const ref = d.ref(`visitRequests/${hostId}/${guestId}`);
    const handler = snap => cb(snap.val() || null);
    ref.on('value', handler);
    return () => ref.off('value', handler);
  }

  function watchRoomChat(hostId, limit, cb) {
    const { db: d } = ensureInit();
    const q = d.ref(`roomChats/${hostId}`).orderByChild('createdAt').limitToLast(limit || 50);
    const handler = snap => {
      const list = [];
      snap.forEach(child => {
        const val = child.val();
        if (val && typeof val.text === 'string') list.push({ id: child.key, ...val });
      });
      cb(list);
    };
    q.on('value', handler, err => cb([], err));
    return () => q.off('value', handler);
  }

  function sendRoomChat(hostId, resident, rawText) {
    const { db: d } = ensureInit();
    const text = String(rawText || '').trim();
    if (!text) return Promise.reject(new Error('빈 메시지는 보낼 수 없어요.'));
    if (text.length > 100) return Promise.reject(new Error('메시지는 100자 이내로 입력해 주세요.'));
    return d.ref(`roomChats/${hostId}`).push({
      senderId: resident.id,
      senderName: resident.name,
      text,
      createdAt: firebase.database.ServerValue.TIMESTAMP,
    });
  }

  // ===== 월드 상태 (공지사항 & 낮/밤 시간 동기화) =====
  function watchWorldState(cb) {
    const { db: d } = ensureInit();
    const ref = d.ref('worldState');
    const handler = snap => cb(snap.val() || {});
    ref.on('value', handler);
    return () => ref.off('value', handler);
  }

  function setWorldNotice(adminResident, text) {
    const { db: d } = ensureInit();
    const clean = String(text || '').trim().slice(0, 140);
    if (!clean) {
      return d.ref('worldState/notice').remove();
    }
    return d.ref('worldState/notice').set({
      text: clean,
      authorId: adminResident.id,
      authorName: adminResident.name,
      updatedAt: firebase.database.ServerValue.TIMESTAMP,
    });
  }

  function setWorldTimeMode(mode) {
    const { db: d } = ensureInit();
    const allowed = ['realtime', 'day', 'sunset', 'night', 'cycle'];
    const safeMode = allowed.includes(mode) ? mode : 'realtime';
    return d.ref('worldState/timeConfig').set({
      mode: safeMode,
      updatedAt: firebase.database.ServerValue.TIMESTAMP,
    });
  }

  // 전역 공개 API
  window.OLHFirebase = {
    ensureInit,
    serverNow,
    loginWithResidentCode,
    logout,
    watchAuthState,
    startPresence,
    updatePresenceLocation,
    stopPresence,
    watchPresence,
    watchPlayers,
    pushMyPlayer,
    watchGlobalChat,
    sendGlobalChat,
    deleteGlobalChatMessage,
    watchDirectMessages,
    sendDirectMessage,
    watchDmInbox,
    markDmRead,
    watchAllRooms,
    watchRoom,
    saveRoom,
    setRoomLight,
    watchCustomFurniture,
    saveCustomFurniture,
    deleteCustomFurniture,
    watchAllPixelEdits,
    savePixelEdit,
    watchPlaza,
    savePlaza,
    watchAllWindowDecor,
    saveWindowDecor,
    watchCars,
    saveCar,
    deleteCar,
    watchDuels,
    setDuel,
    sendVisitRequest,
    cancelVisitRequest,
    respondVisitRequest,
    watchIncomingVisitRequests,
    watchVisitPermission,
    watchRoomChat,
    sendRoomChat,
    watchWorldState,
    setWorldNotice,
    setWorldTimeMode,
    getCurrentResident: () => currentResident,
    getCurrentUser: () => currentUser,
  };
})();
