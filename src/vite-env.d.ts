/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_FIREBASE_API_KEY?: string;
  readonly VITE_FIREBASE_AUTH_DOMAIN?: string;
  readonly VITE_FIREBASE_PROJECT_ID?: string;
  readonly VITE_FIREBASE_STORAGE_BUCKET?: string;
  readonly VITE_FIREBASE_MESSAGING_SENDER_ID?: string;
  readonly VITE_FIREBASE_APP_ID?: string;
  /** (선택) 가이드 이미지 경로 접두사. 미지정 시 '/guide-img'. 예: https://my-trip-planner-63b12.web.app/guide-img */
  readonly VITE_GUIDE_IMG_BASE?: string;
  /** 'true' 이면 로컬 Firebase Emulator(Auth 9099 / Firestore 8080)에 연결 (개발·테스트용) */
  readonly VITE_FIREBASE_USE_EMULATOR?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
