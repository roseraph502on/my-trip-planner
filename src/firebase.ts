import { initializeApp, type FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, GoogleAuthProvider, type Auth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore, type Firestore } from 'firebase/firestore';
import { firebaseConfig, firebaseEnabled } from './firebaseConfig';

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
const useEmulator = import.meta.env.VITE_FIREBASE_USE_EMULATOR === 'true';

if (firebaseEnabled || useEmulator) {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
  if (useEmulator) {
    // 로컬 Firebase 에뮬레이터 (README의 '에뮬레이터로 로컬 테스트' 참고)
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
  }
}

const isFirebaseAvailable = firebaseEnabled || useEmulator;

export { app, auth, db };
export const firebaseReady = isFirebaseAvailable;

export function makeGoogleProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
}

/** Firebase Auth 오류 코드 → 사용자용 한국어 안내 */
export function authErrorMessage(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err ? String((err as { code?: unknown }).code) : '';
  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return '로그인 창이 닫혔어요. 다시 시도해 주세요.';
    case 'auth/popup-blocked':
      return '브라우저가 로그인 팝업을 막았어요. 팝업을 허용하거나 리다이렉트로 다시 시도해 주세요.';
    case 'auth/unauthorized-domain':
      return '이 주소가 Firebase Authentication의 승인된 도메인에 없어요. Firebase 콘솔 > Authentication > Settings > 승인된 도메인에 현재 주소를 추가해 주세요.';
    case 'auth/operation-not-allowed':
    case 'auth/configuration-not-found':
      return 'Firebase 콘솔에서 Google 로그인 제공업체가 아직 켜지지 않았어요. Authentication > Sign-in method > Google 을 사용 설정해 주세요.';
    case 'auth/network-request-failed':
      return '네트워크 연결을 확인해 주세요.';
    case 'auth/too-many-requests':
      return '잠시 후 다시 시도해 주세요.';
    default:
      return '로그인에 실패했어요. 잠시 후 다시 시도해 주세요.';
  }
}

/** Firestore 오류 코드 → 사용자용 한국어 안내 */
export function firestoreErrorMessage(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err ? String((err as { code?: unknown }).code) : '';
  switch (code) {
    case 'permission-denied':
      return '권한이 없어요. Firestore 보안 규칙(firestore.rules)이 배포되었는지, 이 여행의 멤버인지 확인해 주세요.';
    case 'failed-precondition':
      return 'Firestore 색인 또는 데이터베이스 설정이 필요해요. Firebase 콘솔에서 Firestore Database가 만들어졌는지 확인해 주세요.';
    case 'unavailable':
      return '네트워크가 불안정해 Firestore에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.';
    case 'not-found':
      return '데이터베이스(Firestore)가 아직 만들어지지 않았어요. Firebase 콘솔 > Firestore Database > 데이터베이스 만들기를 먼저 해 주세요.';
    default:
      return '데이터를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.';
  }
}
