const env = import.meta.env;

/**
 * Firebase 웹 앱 설정 (클라이언트 공개용 값).
 * 값은 `.env` 의 VITE_FIREBASE_* 환경변수에서만 읽는다. (코드에 직접 하드코딩하지 않음)
 * `.env.example` 을 복사해 값을 채우면 된다.
 */
export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY ?? '',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN ?? '',
  projectId: env.VITE_FIREBASE_PROJECT_ID ?? '',
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET ?? '',
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '',
  appId: env.VITE_FIREBASE_APP_ID ?? '',
};

export const REQUIRED_FIREBASE_KEYS = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID',
] as const;

export const MISSING_FIREBASE_KEYS: string[] = REQUIRED_FIREBASE_KEYS.filter(
  (k) => !env[k as keyof ImportMetaEnv],
);

/** .env 에 Firebase 웹 설정 6개 키가 모두 채워져 있는지 */
export const firebaseEnabled = MISSING_FIREBASE_KEYS.length === 0;
