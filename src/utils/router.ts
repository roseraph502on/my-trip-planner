import { useSyncExternalStore } from 'react';

/**
 * History API 기반 초경량 URL 라우터 (외부 의존성 없음)
 *
 * URL 스키마
 *  - `/`                                  랜딩 / 내 여행 목록
 *  - `/guide`                             세계 여행 가이드 홈 (+ `?region=&sort=&dir=&q=`)
 *  - `/guide/{cityId}`                    도시 가이드 (기본 탭 = spots)
 *  - `/guide/{cityId}?tab={tabKey}`       도시 가이드 특정 탭 (spots·foods·info·tips·phrases·checklist)
 *  - `/wishlist`                          나의 위시리스트
 *  - `/trips/{tripId}`                    여행 상세 (기본 탭 = itinerary)
 *  - `/trips/{tripId}?tab={view}`         여행 상세 특정 탭 (wish·itinerary·budget·checklist, plan → itinerary)
 *  - 어느 경로든 `?invite=CODE` 는 그대로 보존되어 초대 합류 플로우가 처리한다.
 */

export const GUIDE_TAB_KEYS = ['spots', 'foods', 'info', 'tips', 'phrases', 'checklist'] as const;
export type GuideTabKey = (typeof GUIDE_TAB_KEYS)[number];

export const TRIP_TAB_KEYS = ['wish', 'itinerary', 'budget', 'checklist'] as const;
export type TripTabKey = (typeof TRIP_TAB_KEYS)[number];
/** URL에 기록하는 비기본 여행 탭 (itinerary 는 기본이라 생략) */
export type TripUrlTab = 'wish' | 'budget' | 'checklist';

export type GuideSortKey = 'flight' | 'cost' | 'weather';
export type SortDir = 'asc' | 'desc';
export type GuideRegionKey = 'chinese' | 'japan' | 'europe';

export type AppRoute =
  | { name: 'home' }
  | {
      name: 'guide';
      region?: GuideRegionKey | null;
      sort?: GuideSortKey | null;
      dir?: SortDir | null;
      q?: string | null;
    }
  | { name: 'city'; cityId: string; tab: GuideTabKey }
  | { name: 'wishlist' }
  | { name: 'trip'; tripId: string; tab?: TripUrlTab | null };

export interface RouteSnapshot {
  route: AppRoute;
  pathname: string;
  search: string;
  href: string;
  /** 앱이 아는 경로인지 (`/`, `/guide…`, `/wishlist`, `/trips/…`) */
  known: boolean;
}

const REGION_KEYS = new Set<string>(['chinese', 'japan', 'europe']);
const SORT_KEYS = new Set<string>(['flight', 'cost', 'weather']);

const GUIDE_TAB_ALIASES: Record<string, GuideTabKey> = {
  spot: 'spots',
  spots: 'spots',
  food: 'foods',
  foods: 'foods',
  info: 'info',
  basic: 'info',
  tips: 'tips',
  tip: 'tips',
  phrase: 'phrases',
  phrases: 'phrases',
  checklist: 'checklist',
  check: 'checklist',
};

const TRIP_TAB_ALIASES: Record<string, TripUrlTab | null> = {
  wish: 'wish',
  wishlist: 'wish',
  itinerary: null,
  plan: null,
  schedule: null,
  budget: 'budget',
  checklist: 'checklist',
  check: 'checklist',
};

export function defaultSortDir(sort: GuideSortKey): SortDir {
  return sort === 'weather' ? 'desc' : 'asc';
}

function safeDecode(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function hasOwn(obj: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

export function normalizeGuideTab(raw: string | null | undefined): GuideTabKey {
  const key = (raw ?? '').trim().toLowerCase();
  return hasOwn(GUIDE_TAB_ALIASES, key) ? GUIDE_TAB_ALIASES[key] : 'spots';
}

export function normalizeTripTab(raw: string | null | undefined): TripUrlTab | null {
  const key = (raw ?? '').trim().toLowerCase();
  if (!key || !hasOwn(TRIP_TAB_ALIASES, key)) return null;
  return TRIP_TAB_ALIASES[key];
}

/** pathname + search → 앱 라우트 */
export function parseRoute(
  pathname: string,
  search: string,
): { route: AppRoute; known: boolean } {
  const params = new URLSearchParams(search || '');
  const rawPath = pathname || '/';
  const path = rawPath.replace(/\/+$/, '') || '/';

  if (path === '/' || path === '/index.html') {
    return { route: { name: 'home' }, known: true };
  }

  if (path === '/guide') {
    const regionRaw = (params.get('region') ?? '').trim().toLowerCase();
    const sortRaw = (params.get('sort') ?? '').trim().toLowerCase();
    const dirRaw = (params.get('dir') ?? '').trim().toLowerCase();
    const qRaw = params.get('q');
    const sort = SORT_KEYS.has(sortRaw) ? (sortRaw as GuideSortKey) : null;
    const dir = sort && (dirRaw === 'asc' || dirRaw === 'desc') ? (dirRaw as SortDir) : null;
    return {
      route: {
        name: 'guide',
        region: REGION_KEYS.has(regionRaw) ? (regionRaw as GuideRegionKey) : null,
        sort,
        dir,
        q: qRaw ? qRaw.slice(0, 120) : null,
      },
      known: true,
    };
  }

  const cityMatch = /^\/guide\/([^/]+)$/.exec(path);
  if (cityMatch) {
    return {
      route: {
        name: 'city',
        cityId: safeDecode(cityMatch[1]),
        tab: normalizeGuideTab(params.get('tab')),
      },
      known: true,
    };
  }

  if (path === '/wishlist') {
    return { route: { name: 'wishlist' }, known: true };
  }

  const tripMatch = /^\/trips\/([^/]+)$/.exec(path);
  if (tripMatch) {
    return {
      route: {
        name: 'trip',
        tripId: safeDecode(tripMatch[1]),
        tab: normalizeTripTab(params.get('tab')),
      },
      known: true,
    };
  }

  return { route: { name: 'home' }, known: false };
}

/** 앱 라우트 → pathname + search */
export function buildRoutePath(route: AppRoute): string {
  switch (route.name) {
    case 'home':
      return '/';
    case 'wishlist':
      return '/wishlist';
    case 'guide': {
      const params = new URLSearchParams();
      if (route.region) params.set('region', route.region);
      if (route.sort) {
        params.set('sort', route.sort);
        if (route.dir && route.dir !== defaultSortDir(route.sort)) params.set('dir', route.dir);
      }
      if (route.q) params.set('q', route.q);
      const qs = params.toString();
      return qs ? `/guide?${qs}` : '/guide';
    }
    case 'city': {
      const base = `/guide/${encodeURIComponent(route.cityId)}`;
      const params = new URLSearchParams();
      if (route.tab && route.tab !== 'spots') params.set('tab', route.tab);
      const qs = params.toString();
      return qs ? `${base}?${qs}` : base;
    }
    case 'trip': {
      const base = `/trips/${encodeURIComponent(route.tripId)}`;
      const params = new URLSearchParams();
      if (route.tab) params.set('tab', route.tab);
      const qs = params.toString();
      return qs ? `${base}?${qs}` : base;
    }
  }
}

/** 공유용 절대 URL (예: https://.../guide/osaka?tab=foods) */
export function buildShareUrl(route: AppRoute): string {
  return `${window.location.origin}${buildRoutePath(route)}`;
}

// ── History 상태 ─────────────────────────────────────────────
// 각 히스토리 엔트리에 앱 내부 깊이(idx)와 이전 앱 경로(prev)를 기록해
// '← 도시 목록' 같은 뒤로가기가 앱 안에서 자연스럽게 동작하도록 한다.

interface AppHistoryState {
  __app: true;
  idx: number;
  prev: string | null;
}

function readHistoryMeta(): { idx: number; prev: string | null } {
  try {
    const s = window.history.state as Partial<AppHistoryState> | null;
    if (s && s.__app === true) {
      return {
        idx: typeof s.idx === 'number' && Number.isFinite(s.idx) ? s.idx : 0,
        prev: typeof s.prev === 'string' ? s.prev : null,
      };
    }
  } catch {
    // ignore
  }
  return { idx: 0, prev: null };
}

function writeHistoryMeta(state: AppHistoryState, url?: string): void {
  try {
    if (url === undefined) window.history.replaceState(state, '');
    else window.history.replaceState(state, '', url);
  } catch {
    // ignore
  }
}

function currentLocationKey(): string {
  return window.location.pathname + window.location.search;
}

function currentHref(): string {
  return window.location.pathname + window.location.search + window.location.hash;
}

function readSnapshot(): RouteSnapshot {
  const { route, known } = parseRoute(window.location.pathname, window.location.search);
  return {
    route,
    pathname: window.location.pathname,
    search: window.location.search,
    href: currentHref(),
    known,
  };
}

let snapshot: RouteSnapshot = readSnapshot();
let initialized = false;
const listeners = new Set<() => void>();

function ensureInit(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;
  // 첫 진입 엔트리에 앱 상태를 심어 둔다 (이후 뒤로가기 깊이 계산용)
  const meta = readHistoryMeta();
  writeHistoryMeta({ __app: true, idx: meta.idx, prev: meta.prev });
  window.addEventListener('popstate', () => {
    refresh();
  });
}

function refresh(): void {
  const next = readSnapshot();
  if (next.href === snapshot.href && next.known === snapshot.known) return;
  snapshot = next;
  for (const l of listeners) l();
}

function subscribe(listener: () => void): () => void {
  ensureInit();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): RouteSnapshot {
  ensureInit();
  return snapshot;
}

/** 현재 라우트 (URL 구독) */
export function useRoute(): AppRoute {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot).route;
}

/** 현재 라우트 스냅샷 (known 여부 포함) */
export function useRouteSnapshot(): RouteSnapshot {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/** 현재 URL을 읽어 라우트를 다시 계산한다 */
export function syncRouteFromLocation(): void {
  ensureInit();
  refresh();
}

/** 새 히스토리 엔트리로 이동 (같은 주소면 아무 것도 하지 않음) */
export function pushRoute(route: AppRoute): void {
  ensureInit();
  const path = buildRoutePath(route);
  if (path === currentLocationKey()) return;
  const meta = readHistoryMeta();
  const next: AppHistoryState = {
    __app: true,
    idx: meta.idx + 1,
    prev: currentLocationKey(),
  };
  try {
    window.history.pushState(next, '', path);
  } catch {
    window.location.assign(path);
    return;
  }
  refresh();
}

/** 현재 히스토리 엔트리를 교체 (뒤로가기 기록을 늘리지 않음) */
export function replaceRoute(route: AppRoute): void {
  ensureInit();
  const path = buildRoutePath(route);
  if (path === currentLocationKey()) return;
  const meta = readHistoryMeta();
  const next: AppHistoryState = { __app: true, idx: meta.idx, prev: meta.prev };
  try {
    window.history.replaceState(next, '', path);
  } catch {
    // ignore
  }
  refresh();
}

/**
 * 앱 안에서 뒤로 갈 수 있고 (직전 엔트리 존재) 필요 시 그 직전 경로가 조건에 맞으면 history.back(),
 * 아니면 fallback 라우트로 replace 이동한다.
 */
export function backOrReplace(fallback: AppRoute, matchesPrev?: (prevPath: string) => boolean): void {
  ensureInit();
  const { idx, prev } = readHistoryMeta();
  if (idx > 0 && (!matchesPrev || (prev !== null && matchesPrev(prev)))) {
    window.history.back();
    return;
  }
  replaceRoute(fallback);
}

/** 현재 엔트리의 이전 앱 경로 (없으면 null) */
export function previousAppPath(): string | null {
  ensureInit();
  const { idx, prev } = readHistoryMeta();
  return idx > 0 ? prev : null;
}

/** URL에서 특정 쿼리 파라미터만 제거 (히스토리 상태는 유지) */
export function removeQueryParam(name: string): void {
  ensureInit();
  try {
    const url = new URL(window.location.href);
    if (!url.searchParams.has(name)) return;
    url.searchParams.delete(name);
    const meta = readHistoryMeta();
    const next: AppHistoryState = { __app: true, idx: meta.idx, prev: meta.prev };
    try {
      window.history.replaceState(
        next,
        '',
        url.pathname + (url.search || '') + url.hash,
      );
    } catch {
      // ignore
    }
    refresh();
  } catch {
    // ignore
  }
}

// ── 경로 판별 헬퍼 ────────────────────────────────────────────

function basePath(p: string): string {
  const noQuery = p.split('?')[0].split('#')[0].replace(/\/+$/, '');
  return noQuery || '/';
}

export function isHomePath(p: string): boolean {
  const b = basePath(p);
  return b === '/' || b === '/index.html';
}

export function isGuideHomePath(p: string): boolean {
  return basePath(p) === '/guide';
}

export function isWishlistPath(p: string): boolean {
  return basePath(p) === '/wishlist';
}

// ── 클립보드 ─────────────────────────────────────────────────

/** 텍스트를 클립보드에 복사 (Clipboard API → textarea fallback) */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback으로 이동
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '0';
    ta.style.left = '-9999px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}
