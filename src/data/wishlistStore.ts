import { useSyncExternalStore } from 'react';
import type { Category } from '../types';
import {
  matchGuideCities,
  shortCityName,
  spotGeocodeQuery,
  type GuideCity,
  type GuideFood,
  type GuideSpot,
} from './travelGuide';

/**
 * 글로벌 ‘나의 위시리스트’ — 여행과 상관없이 브라우저(localStorage)에 저장한다.
 *  · 여행 가이드(GuideCityView) 명소·먹거리 카드의 ♡ 찜
 *  · ‘+ 직접 장소 추가’로 만든 항목
 * Firestore 규칙을 바꾸지 않고 로그인 전/후 모두 즉시 동작한다.
 */
export const WISHLIST_STORAGE_KEY = 'my-trip-planner:guide-wishlist:v1';

const VALID_CATEGORIES: Category[] = ['move', 'stay', 'sight', 'food', 'shop'];

export interface GuideWishRef {
  cityId: string;
  kind: 'spot' | 'food';
  refId: string;
}

export interface WishlistItem {
  id: string;
  source: 'guide' | 'custom';
  title: string;
  /** 도시별 묶음 키 (guide: cityId, custom: 'custom:<도시명>') */
  cityKey: string;
  cityName: string;
  regionLabel: string;
  flag: string;
  category: Category;
  memo: string;
  addr: string;
  lat: number; // 0 = 좌표 미정
  lng: number;
  linkUrl: string;
  /** 좌표가 없을 때 구글 지도 검색에 쓸 검색어 */
  mapQuery: string;
  /** 가이드에서 찜한 항목이면 원본 참조 */
  guide?: GuideWishRef;
  createdAt: number;
  updatedAt: number;
}

export interface CustomWishInput {
  title: string;
  cityName: string;
  category: Category;
  memo: string;
  addr: string;
  lat: number;
  lng: number;
  linkUrl: string;
}

function str(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v : fallback;
}

function num(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : 0;
}

function sanitizeItem(raw: unknown): WishlistItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const id = str(r.id).trim();
  const title = str(r.title).trim();
  const source = r.source === 'guide' ? 'guide' : r.source === 'custom' ? 'custom' : null;
  if (!id || !title || !source) return null;
  const category = VALID_CATEGORIES.includes(r.category as Category)
    ? (r.category as Category)
    : 'sight';
  let guide: GuideWishRef | undefined;
  const g = r.guide as Record<string, unknown> | undefined;
  if (g && typeof g === 'object' && (g.kind === 'spot' || g.kind === 'food')) {
    const cityId = str(g.cityId);
    const refId = str(g.refId);
    if (cityId && refId) guide = { cityId, kind: g.kind, refId };
  }
  const cityName = str(r.cityName).trim();
  return {
    id,
    source,
    title,
    cityKey: str(r.cityKey) || (source === 'guide' ? '' : 'custom:__none__'),
    cityName: cityName || '지역 미정',
    regionLabel: str(r.regionLabel) || cityName || '지역 미정',
    flag: str(r.flag) || (source === 'guide' ? '📍' : '📍'),
    category,
    memo: str(r.memo),
    addr: str(r.addr),
    lat: num(r.lat),
    lng: num(r.lng),
    linkUrl: str(r.linkUrl),
    mapQuery: str(r.mapQuery),
    ...(source === 'guide' && guide ? { guide } : {}),
    createdAt: num(r.createdAt),
    updatedAt: num(r.updatedAt),
  };
}

function readStorage(): WishlistItem[] {
  try {
    const raw = localStorage.getItem(WISHLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    const arr: unknown[] = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === 'object' && Array.isArray((parsed as { items?: unknown }).items)
        ? (parsed as { items: unknown[] }).items
        : [];
    return arr
      .map(sanitizeItem)
      .filter((x): x is WishlistItem => x !== null)
      .sort((a, b) => a.createdAt - b.createdAt);
  } catch {
    return [];
  }
}

let cache: WishlistItem[] | null = null;
const listeners = new Set<() => void>();

function snapshot(): WishlistItem[] {
  if (cache === null) cache = readStorage();
  return cache;
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

function emit(): void {
  for (const l of listeners) l();
}

function persist(items: WishlistItem[]): void {
  cache = items;
  try {
    localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify({ version: 1, items }));
  } catch {
    // 저장 공간 부족/시크릿 모드 무시
  }
  emit();
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === WISHLIST_STORAGE_KEY) {
      cache = null;
      emit();
    }
  });
}

/** 현재 위시리스트 항목 (구독형) */
export function useWishlist(): WishlistItem[] {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

export function guideWishId(cityId: string, kind: 'spot' | 'food', refId: string): string {
  return `guide:${cityId}:${kind}:${refId}`;
}

export function wishlistItemFromSpot(city: GuideCity, spot: GuideSpot): WishlistItem {
  const now = Date.now();
  return {
    id: guideWishId(city.id, 'spot', spot.id),
    source: 'guide',
    title: spot.name,
    cityKey: city.id,
    cityName: shortCityName(city),
    regionLabel: `${city.country} · ${city.name}`,
    flag: city.flag,
    category: 'sight',
    memo: spot.desc,
    addr: `${city.country} ${city.name}${spot.local ? ` · ${spot.local}` : ''}`,
    lat: 0,
    lng: 0,
    linkUrl: '',
    mapQuery: spotGeocodeQuery(city, spot),
    guide: { cityId: city.id, kind: 'spot', refId: spot.id },
    createdAt: now,
    updatedAt: now,
  };
}

export function wishlistItemFromFood(city: GuideCity, food: GuideFood): WishlistItem {
  const now = Date.now();
  return {
    id: guideWishId(city.id, 'food', food.id),
    source: 'guide',
    title: food.name,
    cityKey: city.id,
    cityName: shortCityName(city),
    regionLabel: `${city.country} · ${city.name}`,
    flag: city.flag,
    category: 'food',
    memo: food.desc,
    addr: `${city.country} ${city.name}${food.local ? ` · ${food.local}` : ''}`,
    lat: 0,
    lng: 0,
    linkUrl: '',
    mapQuery: `${food.local || food.name} ${shortCityName(city)}`,
    guide: { cityId: city.id, kind: 'food', refId: food.id },
    createdAt: now,
    updatedAt: now,
  };
}

/** 가이드 ♡ 토글 — 이제 저장됐으면 true, 해제됐으면 false */
export function toggleGuideWish(item: WishlistItem): boolean {
  const cur = snapshot();
  if (cur.some((x) => x.id === item.id)) {
    persist(cur.filter((x) => x.id !== item.id));
    return false;
  }
  persist([...cur, item]);
  return true;
}

/** 직접 추가 항목의 도시/지역 입력 → 도시별 묶음 메타 (가이드 도시와 이름이 같으면 같은 묶음으로) */
function customCityMeta(rawCityName: string): {
  cityKey: string;
  cityName: string;
  regionLabel: string;
  flag: string;
} {
  const cityName = rawCityName.trim();
  const matched = cityName ? matchGuideCities(cityName)[0] : undefined;
  if (matched) {
    return {
      cityKey: matched.id,
      cityName: shortCityName(matched),
      regionLabel: `${matched.country} · ${matched.name}`,
      flag: matched.flag,
    };
  }
  return {
    cityKey: cityName ? `custom:${cityName.toLowerCase()}` : 'custom:__none__',
    cityName: cityName || '지역 미정',
    regionLabel: cityName || '지역 미정',
    flag: '📍',
  };
}

export function addCustomWish(input: CustomWishInput): WishlistItem {
  const now = Date.now();
  const meta = customCityMeta(input.cityName);
  const item: WishlistItem = {
    id: `custom:${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    source: 'custom',
    title: input.title.trim(),
    cityKey: meta.cityKey,
    cityName: meta.cityName,
    regionLabel: meta.regionLabel,
    flag: meta.flag,
    category: input.category,
    memo: input.memo.trim(),
    addr: input.addr.trim(),
    lat: input.lat,
    lng: input.lng,
    linkUrl: input.linkUrl.trim(),
    mapQuery: '',
    createdAt: now,
    updatedAt: now,
  };
  persist([...snapshot(), item]);
  return item;
}

export function updateCustomWish(id: string, input: CustomWishInput): void {
  const now = Date.now();
  const meta = customCityMeta(input.cityName);
  persist(
    snapshot().map((x) =>
      x.id === id && x.source === 'custom'
        ? {
            ...x,
            title: input.title.trim(),
            cityKey: meta.cityKey,
            cityName: meta.cityName,
            regionLabel: meta.regionLabel,
            flag: meta.flag,
            category: input.category,
            memo: input.memo.trim(),
            addr: input.addr.trim(),
            lat: input.lat,
            lng: input.lng,
            linkUrl: input.linkUrl.trim(),
            updatedAt: now,
          }
        : x,
    ),
  );
}

export function removeWishlistItem(id: string): void {
  persist(snapshot().filter((x) => x.id !== id));
}
