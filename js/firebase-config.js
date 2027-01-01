// ===== Firebase 연결 설정 (OUR LITTLE HOME ONLINE) =====
// 주의: 입주 코드(비밀번호)는 절대 클라이언트 코드에 저장하지 않습니다.
// 각 주민 계정은 관리자가 Firebase Authentication에 사전 생성합니다.
// 이메일 형식: resident{주민번호}@ourlittlehome.online (예: resident03@ourlittlehome.online)

const OLH_FIREBASE_CONFIG = {
  apiKey: "AIzaSyBw5m-OY-5hQf6SkQuT4kYkIYstrn_0MC8",
  authDomain: "ourlittlehomeonline.firebaseapp.com",
  projectId: "ourlittlehomeonline",
  storageBucket: "ourlittlehomeonline.firebasestorage.app",
  messagingSenderId: "474807718866",
  appId: "1:474807718866:web:1c56937466a1487be9ae0b",
  databaseURL: "https://ourlittlehomeonline-default-rtdb.asia-southeast1.firebasedatabase.app/"
};

const OLH_EMAIL_DOMAIN = "ourlittlehome.online";
const OLH_EMAIL_PREFIX = "resident";

function residentIdToEmail(residentId) {
  const norm = normalizeResidentId(residentId);
  if (!norm) return null;
  return `${OLH_EMAIL_PREFIX}${norm}@${OLH_EMAIL_DOMAIN}`;
}

function emailToResidentId(email) {
  if (typeof email !== "string") return null;
  const m = email.trim().toLowerCase().match(/^resident(0[2-9]|1[0-9]|2[1-57])@ourlittlehome\.online$/);
  return m ? m[1] : null;
}

function isAdminResidentId(residentId) {
  return String(residentId) === ADMIN_RESIDENT_ID;
}
