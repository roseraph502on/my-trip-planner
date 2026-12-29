import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import Avatar from './components/Avatar';
import Guide from './components/Guide';
import Landing from './components/Landing';
import MyWishlist from './components/MyWishlist';
import Planner from './components/Planner';
import ScreenTabs from './components/ScreenTabs';
import { ToastProvider, useToast } from './components/Toast';
import type { PlannerApi } from './data/plannerApi';
import { getGuideCity, shortCityName } from './data/travelGuide';
import { useAuthSession } from './data/useAuthSession';
import { useDemoPlanner } from './data/useDemoPlanner';
import { useFirebasePlanner } from './data/useFirebasePlanner';
import { useWishlist } from './data/wishlistStore';
import { firebaseReady } from './firebase';
import type { PushToast, SessionUser } from './types';
import {
  backOrReplace,
  isWishlistPath,
  pushRoute,
  removeQueryParam,
  replaceRoute,
  useRouteSnapshot,
  type AppRoute,
} from './utils/router';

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
  removeQueryParam('invite');
}

/** 위시리스트 닫기 — 직전 화면이 앱 안에 있으면 뒤로가기, 아니면 홈으로 */
function closeWishlist(): void {
  backOrReplace({ name: 'home' }, (prev) => !isWishlistPath(prev));
}

/**
 * URL ↔ 플래너 api 동기화
 *  - `/trips/{tripId}` 이면 해당 여행을 열고, 그 외 경로면 닫는다.
 *  - `/trips/{tripId}` 인데 내 여행 목록에 없는 여행이면 안내 토스트 후 `/` 로 이동.
 */
function useWorkspaceRouting(
  api: PlannerApi,
  route: AppRoute,
  push: PushToast,
  opts: { ready: boolean; guard?: boolean; graceMs?: number },
) {
  const activeTripId = route.name === 'trip' ? route.tripId : null;

  useEffect(() => {
    if (api.selectedTripId !== activeTripId) api.openTrip(activeTripId);
  }, [activeTripId, api.selectedTripId, api.openTrip]);

  const { ready, guard = false, graceMs = 0 } = opts;
  useEffect(() => {
    if (route.name !== 'trip') return;
    if (!ready || guard) return;
    if (api.trips.some((t) => t.id === route.tripId)) return;
    const timer = window.setTimeout(() => {
      if (api.trips.some((t) => t.id === route.tripId)) return;
      push('여행을 찾을 수 없어요. 여행 목록으로 이동할게요.', 'error');
      replaceRoute({ name: 'home' });
    }, graceMs);
    return () => window.clearTimeout(timer);
  }, [route, ready, guard, graceMs, api.trips, push]);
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
  const snap = useRouteSnapshot();
  const route = snap.route;
  const [demo, setDemo] = useState(false);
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

  // 알 수 없는 경로는 홈(/)으로 정리
  useEffect(() => {
    if (!snap.known) replaceRoute({ name: 'home' });
  }, [snap.known, snap.href]);

  // 존재하지 않는 도시 ID → 가이드 홈으로
  useEffect(() => {
    if (route.name === 'city' && !getGuideCity(route.cityId)) {
      push('도시 가이드를 찾을 수 없어요. 가이드 목록으로 이동할게요.', 'error');
      replaceRoute({ name: 'guide' });
    }
  }, [route, push]);

  // 비로그인 상태에서 /guide · /guide/{city} · /wishlist · /trips/{id} 로 바로 들어오면
  // 데모 저장소 기반 워크스페이스로 즉시 연다 (랜딩으로 튕기지 않음).
  const needsWorkspace = route.name !== 'home';
  useEffect(() => {
    if (!auth.user && needsWorkspace && !demo) setDemo(true);
  }, [auth.user, needsWorkspace, demo]);
  const inDemo = !auth.user && (demo || needsWorkspace);

  // 화면별 <title>
  useEffect(() => {
    let title = '나만의 트리플 — 멀티 트립 플래너';
    if (route.name === 'guide') title = '세계 여행 가이드 — 나만의 트리플';
    else if (route.name === 'city') {
      const city = getGuideCity(route.cityId);
      title = `${city ? shortCityName(city) : route.cityId} 가이드 — 나만의 트리플`;
    } else if (route.name === 'wishlist') title = '나의 위시리스트 — 나만의 트리플';
    else if (route.name === 'trip') title = '여행 일정 — 나만의 트리플';
    else if (inDemo || auth.user) title = '내 여행 — 나만의 트리플';
    document.title = title;
  }, [route, inDemo, auth.user]);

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

  const handleSignOut = useCallback(() => {
    setDemo(false);
    replaceRoute({ name: 'home' });
    void auth.signOut();
  }, [auth]);

  if (auth.loading) {
    return (
      <div className="boot-screen">
        <span className="spinner" aria-hidden="true" />
        <p>불러오는 중…</p>
      </div>
    );
  }

  if (inDemo) {
    return (
      <DemoWorkspace
        route={route}
        push={push}
        onExit={() => setDemo(false)}
        onSignIn={handleSignIn}
      />
    );
  }

  if (auth.user) {
    return (
      <LiveWorkspace
        route={route}
        user={auth.user}
        push={push}
        pendingInvite={pendingInvite}
        onInviteHandled={handleInviteHandled}
        onSignOut={handleSignOut}
      />
    );
  }

  return (
    <Landing
      firebaseReady={firebaseReady}
      inviteCode={pendingInvite}
      onSignIn={handleSignIn}
      onDemo={() => setDemo(true)}
      onGuide={() => {
        setDemo(true);
        pushRoute({ name: 'guide' });
      }}
      signingIn={signingIn}
    />
  );
}

function WorkspaceScreen({
  api,
  route,
  headerRight,
  listBack,
}: {
  api: PlannerApi;
  route: AppRoute;
  headerRight: ReactNode;
  listBack?: { label: string; onClick: () => void };
}) {
  if (route.name === 'guide' || route.name === 'city') {
    return <Guide api={api} headerRight={headerRight} />;
  }
  const activeTripId = route.name === 'trip' ? route.tripId : null;
  return (
    <Planner
      api={api}
      activeTripId={activeTripId}
      listBack={listBack}
      headerRight={headerRight}
      topNav={
        <ScreenTabs
          active="planner"
          onPlanner={() => {}}
          onGuide={() => pushRoute({ name: 'guide' })}
        />
      }
    />
  );
}

function WorkspaceWishlist({ api }: { api: PlannerApi }) {
  return (
    <MyWishlist
      api={api}
      onClose={closeWishlist}
      onOpenPlanner={(tripId) => {
        pushRoute(tripId ? { name: 'trip', tripId } : { name: 'home' });
      }}
    />
  );
}

function DemoWorkspace({
  route,
  push,
  onExit,
  onSignIn,
}: {
  route: AppRoute;
  push: PushToast;
  onExit: () => void;
  onSignIn: () => void;
}) {
  const api = useDemoPlanner(push);
  useWorkspaceRouting(api, route, push, { ready: true });
  const wishlistOpen = route.name === 'wishlist';
  const headerRight = (
    <>
      <span className="mode-badge">데모 체험</span>
      <HeaderWishButton onClick={() => pushRoute({ name: 'wishlist' })} />
      <button type="button" className="btn btn-google btn-sm" onClick={onSignIn}>
        Google로 로그인
      </button>
    </>
  );

  return (
    <>
      {wishlistOpen ? (
        <WorkspaceScreen
          api={api}
          route={{ name: 'home' }}
          headerRight={headerRight}
          listBack={{ label: '체험 종료', onClick: onExit }}
        />
      ) : (
        <WorkspaceScreen
          api={api}
          route={route}
          headerRight={headerRight}
          listBack={{ label: '체험 종료', onClick: onExit }}
        />
      )}
      {wishlistOpen && <WorkspaceWishlist api={api} />}
    </>
  );
}

function LiveWorkspace({
  route,
  user,
  push,
  pendingInvite,
  onInviteHandled,
  onSignOut,
}: {
  route: AppRoute;
  user: SessionUser;
  push: PushToast;
  pendingInvite: string | null;
  onInviteHandled: () => void;
  onSignOut: () => void;
}) {
  const api = useFirebasePlanner({ user, push });
  const [joiningInvite, setJoiningInvite] = useState(false);
  const joinStarted = useRef(false);

  useEffect(() => {
    if (!pendingInvite) {
      joinStarted.current = false;
      return;
    }
    if (joinStarted.current) return;
    if (api.tripsLoading) return;
    joinStarted.current = true;
    setJoiningInvite(true);
    void (async () => {
      const res = await api.joinTripByCode(pendingInvite);
      setJoiningInvite(false);
      onInviteHandled();
      if (res.ok) {
        push('초대받은 여행에 합류했어요! 🎉', 'ok');
        if (res.tripId) replaceRoute({ name: 'trip', tripId: res.tripId });
      } else {
        push(res.error ?? '초대 링크를 처리하지 못했어요.', 'error');
      }
    })();
  }, [pendingInvite, api, onInviteHandled, push]);

  useWorkspaceRouting(api, route, push, {
    ready: !api.tripsLoading,
    guard: pendingInvite !== null || joiningInvite,
    graceMs: 900,
  });

  const wishlistOpen = route.name === 'wishlist';
  const headerRight = (
    <>
      <HeaderWishButton onClick={() => pushRoute({ name: 'wishlist' })} />
      <span className="user-chip" title={user.email}>
        <Avatar name={user.name} photoURL={user.photoURL} size={24} />
        <span className="user-name">{user.name}</span>
      </span>
      <button type="button" className="btn btn-ghost btn-sm" onClick={onSignOut}>
        로그아웃
      </button>
    </>
  );

  return (
    <>
      {wishlistOpen ? (
        <WorkspaceScreen api={api} route={{ name: 'home' }} headerRight={headerRight} />
      ) : (
        <WorkspaceScreen api={api} route={route} headerRight={headerRight} />
      )}
      {wishlistOpen && <WorkspaceWishlist api={api} />}
    </>
  );
}
