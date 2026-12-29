import { useCallback, useEffect, useRef, useState } from 'react';
import Avatar from './components/Avatar';
import Guide from './components/Guide';
import Landing from './components/Landing';
import MyWishlist from './components/MyWishlist';
import Planner from './components/Planner';
import ScreenTabs from './components/ScreenTabs';
import { ToastProvider, useToast } from './components/Toast';
import { useAuthSession } from './data/useAuthSession';
import { useDemoPlanner } from './data/useDemoPlanner';
import { useFirebasePlanner } from './data/useFirebasePlanner';
import type { GuideTab } from './data/travelGuide';
import { useWishlist } from './data/wishlistStore';
import { firebaseReady } from './firebase';
import type { PushToast, SessionUser } from './types';

type Screen = 'planner' | 'guide';

/** 상단 헤더 우측 — 내 계정 바로 왼쪽의 ‘♡ 위시리스트’ 버튼 (모든 워크스페이스 화면 공통) */
function HeaderWishButton({ onClick }: { onClick: () => void }) {
  const items = useWishlist();
  return (
    <button
      type="button"
      className="btn btn-ghost btn-sm wish-header-btn"
      onClick={onClick}
      title="나의 위시리스트 열기"
      aria-label={items.length > 0 ? `나의 위시리스트 열기 (${items.length}개)` : '나의 위시리스트 열기'}
    >
      <span className="wh-heart" aria-hidden="true">
        ♡
      </span>
      <span className="wh-label">위시리스트</span>
      {items.length > 0 && <span className="wish-count">{items.length}</span>}
    </button>
  );
}

/** 워크스페이스(데모/Firebase) 공통 — 내 여행 ↔ 🌍 여행 가이드 화면 전환 상태 */
function useWorkspaceNav(initialScreen: Screen) {
  const [screen, setScreen] = useState<Screen>(initialScreen);
  const [guideCity, setGuideCity] = useState<string | null>(null);
  const [guideTab, setGuideTab] = useState<GuideTab>('spots');

  const openGuide = useCallback((cityId?: string | null) => {
    if (cityId !== undefined) setGuideCity(cityId);
    setScreen('guide');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);
  const openPlanner = useCallback(() => {
    setScreen('planner');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);
  return { screen, guideCity, setGuideCity, guideTab, setGuideTab, openGuide, openPlanner };
}

const PENDING_KEY = 'my-trip-pending-invite';

function normalizeCode(raw: string | null | undefined): string | null {
  const code = (raw ?? '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  return code.length >= 6 ? code : null;
}

function readInviteFromUrl(): string | null {
  try {
    return new URLSearchParams(window.location.search).get('invite');
  } catch {
    return null;
  }
}

function clearInviteFromUrl(): void {
  try {
    const url = new URL(window.location.href);
    if (!url.searchParams.has('invite')) return;
    url.searchParams.delete('invite');
    window.history.replaceState({}, '', url.pathname + (url.search || '') + url.hash);
  } catch {
    // ignore
  }
}

export default function App() {
  return (
    <ToastProvider>
      <AppInner />
    </ToastProvider>
  );
}

function AppInner() {
  const push = useToast();
  const auth = useAuthSession(push);
  const [demo, setDemo] = useState(false);
  const [demoStart, setDemoStart] = useState<Screen>('planner');
  const [signingIn, setSigningIn] = useState(false);
  const [pendingInvite, setPendingInvite] = useState<string | null>(null);

  // 첫 로드: URL(?invite=) 또는 세션에 보관된 초대 코드 확인
  useEffect(() => {
    const fromUrl = normalizeCode(readInviteFromUrl());
    if (fromUrl) {
      setPendingInvite(fromUrl);
      try {
        sessionStorage.setItem(PENDING_KEY, fromUrl);
      } catch {
        // ignore
      }
      return;
    }
    try {
      const saved = normalizeCode(sessionStorage.getItem(PENDING_KEY));
      if (saved) setPendingInvite(saved);
    } catch {
      // ignore
    }
  }, []);

  const handleSignIn = useCallback(() => {
    setDemo(false);
    setSigningIn(true);
    void auth.signIn().finally(() => setSigningIn(false));
  }, [auth]);

  const handleInviteHandled = useCallback(() => {
    setPendingInvite(null);
    try {
      sessionStorage.removeItem(PENDING_KEY);
    } catch {
      // ignore
    }
    clearInviteFromUrl();
  }, []);

  if (auth.loading) {
    return (
      <div className="boot-screen">
        <span className="spinner" aria-hidden="true" />
        <p>불러오는 중…</p>
      </div>
    );
  }

  if (demo) {
    return (
      <DemoWorkspace
        push={push}
        initialScreen={demoStart}
        onExit={() => setDemo(false)}
        onSignIn={handleSignIn}
      />
    );
  }

  if (auth.user) {
    return (
      <LiveWorkspace
        user={auth.user}
        push={push}
        pendingInvite={pendingInvite}
        onInviteHandled={handleInviteHandled}
        onSignOut={() => void auth.signOut()}
      />
    );
  }

  return (
    <Landing
      firebaseReady={firebaseReady}
      inviteCode={pendingInvite}
      onSignIn={handleSignIn}
      onDemo={() => {
        setDemoStart('planner');
        setDemo(true);
      }}
      onGuide={() => {
        setDemoStart('guide');
        setDemo(true);
      }}
      signingIn={signingIn}
    />
  );
}

function DemoWorkspace({
  push,
  initialScreen,
  onExit,
  onSignIn,
}: {
  push: PushToast;
  initialScreen: Screen;
  onExit: () => void;
  onSignIn: () => void;
}) {
  const api = useDemoPlanner(push);
  const nav = useWorkspaceNav(initialScreen);
  const [wishOpen, setWishOpen] = useState(false);
  const headerRight = (
    <>
      <span className="mode-badge">데모 체험</span>
      <HeaderWishButton onClick={() => setWishOpen(true)} />
      <button type="button" className="btn btn-google btn-sm" onClick={onSignIn}>
        Google로 로그인
      </button>
    </>
  );

  const screen =
    nav.screen === 'guide' ? (
      <Guide
        api={api}
        headerRight={headerRight}
        onOpenPlanner={nav.openPlanner}
        cityId={nav.guideCity}
        onCityChange={nav.setGuideCity}
        tab={nav.guideTab}
        onTabChange={nav.setGuideTab}
      />
    ) : (
      <Planner
        api={api}
        listBack={{ label: '체험 종료', onClick: onExit }}
        headerRight={headerRight}
        topNav={<ScreenTabs active="planner" onPlanner={() => {}} onGuide={() => nav.openGuide(null)} />}
        onOpenGuide={nav.openGuide}
      />
    );

  return (
    <>
      {screen}
      {wishOpen && (
        <MyWishlist
          api={api}
          onClose={() => setWishOpen(false)}
          onOpenPlanner={() => {
            setWishOpen(false);
            nav.openPlanner();
          }}
        />
      )}
    </>
  );
}

function LiveWorkspace({
  user,
  push,
  pendingInvite,
  onInviteHandled,
  onSignOut,
}: {
  user: SessionUser;
  push: PushToast;
  pendingInvite: string | null;
  onInviteHandled: () => void;
  onSignOut: () => void;
}) {
  const api = useFirebasePlanner({ user, push });
  const nav = useWorkspaceNav('planner');
  const [wishOpen, setWishOpen] = useState(false);
  const joinStarted = useRef(false);
  const apiRef = useRef(api);
  apiRef.current = api;

  useEffect(() => {
    if (!pendingInvite) {
      joinStarted.current = false;
      return;
    }
    if (joinStarted.current) return;
    if (api.tripsLoading) return;
    joinStarted.current = true;
    void (async () => {
      const res = await apiRef.current.joinTripByCode(pendingInvite);
      onInviteHandled();
      if (res.ok) push('초대받은 여행에 합류했어요! 🎉', 'ok');
      else push(res.error ?? '초대 링크를 처리하지 못했어요.', 'error');
    })();
  }, [pendingInvite, api.tripsLoading, onInviteHandled, push]);

  const headerRight = (
    <>
      <HeaderWishButton onClick={() => setWishOpen(true)} />
      <span className="user-chip" title={user.email}>
        <Avatar name={user.name} photoURL={user.photoURL} size={24} />
        <span className="user-name">{user.name}</span>
      </span>
      <button type="button" className="btn btn-ghost btn-sm" onClick={onSignOut}>
        로그아웃
      </button>
    </>
  );

  const screen =
    nav.screen === 'guide' ? (
      <Guide
        api={api}
        headerRight={headerRight}
        onOpenPlanner={nav.openPlanner}
        cityId={nav.guideCity}
        onCityChange={nav.setGuideCity}
        tab={nav.guideTab}
        onTabChange={nav.setGuideTab}
      />
    ) : (
      <Planner
        api={api}
        headerRight={headerRight}
        topNav={<ScreenTabs active="planner" onPlanner={() => {}} onGuide={() => nav.openGuide(null)} />}
        onOpenGuide={nav.openGuide}
      />
    );

  return (
    <>
      {screen}
      {wishOpen && (
        <MyWishlist
          api={api}
          onClose={() => setWishOpen(false)}
          onOpenPlanner={() => {
            setWishOpen(false);
            nav.openPlanner();
          }}
        />
      )}
    </>
  );
}
