import { useCallback, useEffect, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut as fbSignOut,
  type User,
} from 'firebase/auth';
import { auth, authErrorMessage, firebaseReady, makeGoogleProvider } from '../firebase';
import type { PushToast, SessionUser } from '../types';

export interface AuthSession {
  user: SessionUser | null;
  loading: boolean;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
}

function toSessionUser(u: User): SessionUser {
  return {
    uid: u.uid,
    name: u.displayName || (u.email ? u.email.split('@')[0] : '여행자'),
    email: u.email ?? '',
    photoURL: u.photoURL ?? '',
  };
}

function isMobileBrowser(): boolean {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  return /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
}

function errCode(err: unknown): string {
  return typeof err === 'object' && err !== null && 'code' in err
    ? String((err as { code?: unknown }).code)
    : '';
}

/**
 * Firebase Auth 세션.
 *  · 데스크톱: signInWithPopup → 팝업이 막히면 signInWithRedirect 폴백
 *  · 모바일(Android/iOS): signInWithRedirect 사용 (팝업 차단·서드파티 쿠키 제약 회피)
 */
export function useAuthSession(push: PushToast): AuthSession {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState<boolean>(firebaseReady);

  useEffect(() => {
    if (!firebaseReady || !auth) {
      setLoading(false);
      return;
    }
    let alive = true;

    // 리다이렉트 로그인에서 돌아온 경우 결과/오류 확인
    getRedirectResult(auth).catch((err) => {
      if (alive) push(authErrorMessage(err), 'error');
    });

    const unsub = onAuthStateChanged(
      auth,
      (u) => {
        if (!alive) return;
        setUser(u ? toSessionUser(u) : null);
        setLoading(false);
      },
      (err) => {
        if (!alive) return;
        setLoading(false);
        push(authErrorMessage(err), 'error');
      },
    );
    return () => {
      alive = false;
      unsub();
    };
  }, [push]);

  const signIn = useCallback(async () => {
    if (!firebaseReady || !auth) {
      push('Firebase 설정(.env)이 없어 로그인할 수 없어요. README의 설정 안내를 확인해 주세요.', 'error');
      return;
    }
    const provider = makeGoogleProvider();
    if (isMobileBrowser()) {
      try {
        await signInWithRedirect(auth, provider);
      } catch (err) {
        push(authErrorMessage(err), 'error');
      }
      return;
    }
    try {
      await signInWithPopup(auth, provider);
    } catch (err) {
      const code = errCode(err);
      if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
        try {
          await signInWithRedirect(auth, provider);
        } catch (err2) {
          push(authErrorMessage(err2), 'error');
        }
        return;
      }
      push(authErrorMessage(err), 'error');
    }
  }, [push]);

  const signOut = useCallback(async () => {
    if (!auth) return;
    try {
      await fbSignOut(auth);
    } catch (err) {
      push(authErrorMessage(err), 'error');
    }
  }, [push]);

  return { user, loading, signIn, signOut };
}
