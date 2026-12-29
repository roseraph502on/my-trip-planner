import type { Category } from '../types';
import raw from './travelGuideData.json';

/**
 * 세계 여행 가이드(v5) 데이터 — 36개 도시 · 명소 218곳 · 먹거리 109종(실측 좌표 맛집 176곳)
 * 데이터의 이미지 경로(/guide-img/xxx.jpg)는 guideImgSrc() 로 접두사를 바꿔 불러온다.
 * 기본 접두사는 '/guide-img' 이고, VITE_GUIDE_IMG_BASE 로 외부(예: Firebase Hosting) 이미지 주소를 지정할 수 있다.
 */

/** 이미지 경로 접두사 — VITE_GUIDE_IMG_BASE(선택) 또는 '/guide-img' */
export const GUIDE_IMG_BASE = (import.meta.env.VITE_GUIDE_IMG_BASE || '/guide-img').replace(/\/+$/, '');

/** 가이드 이미지 경로 → 실제로 불러올 URL (외부 URL·data URI 는 그대로 둔다) */
export function guideImgSrc(path: string): string {
  if (!path) return '';
  if (/^(https?:)?\/\//.test(path) || path.startsWith('data:')) return path;
  return `${GUIDE_IMG_BASE}/${guideImgName(path)}`;
}

export interface GuideStats {
  flight: string;
  currency: string;
  voltage: string;
  tz: string;
}

export interface GuideSpot {
  id: string;
  cat: string;
  name: string;
  local: string;
  desc: string;
  time: string;
  tip: string;
  img: string; // /guide-img/xxx.jpg → guideImgSrc() 로 렌더링
}

export interface GuideFoodPlace {
  name: string;
  area: string;
  menu: string;
  mapQuery: string;
  lat: number;
  lng: number;
}

export interface GuideFood {
  id: string;
  name: string;
  local: string;
  desc: string;
  price: string;
  tip: string;
  places: GuideFoodPlace[];
}

export interface GuideInfoRow {
  k: string;
  v: string;
}

export interface GuideTip {
  warn: boolean;
  title: string;
  body: string;
}

export interface GuidePhrase {
  ko: string;
  local: string;
  read: string;
}

export interface GuideCity {
  id: string;
  flag: string;
  country: string;
  name: string;
  en: string;
  tagline: string;
  heroBg: string;
  stats: GuideStats;
  info: GuideInfoRow[];
  spots: GuideSpot[];
  foods: GuideFood[];
  tips: GuideTip[];
  phrases: GuidePhrase[];
  checklist: string[];
  flightPrice: number;
  flightDisplay: string;
  dailyCost: number;
  dailyDisplay: string;
  bestNow: boolean;
  flightNote: string;
  costNote: string;
  photos: string[];
}

export type GuideRegionId = 'all' | 'chinese' | 'japan' | 'europe' | 'other';
export type GuideTab = 'spots' | 'foods' | 'info' | 'tips' | 'phrases' | 'checklist';
export type WeatherKind = 'sun' | 'cloud' | 'rain' | 'snow' | string;

/** [최저, 최고, 날씨종류, 설명, 여행적기] × 12개월 */
export type MonthWeatherRow = [number, number, WeatherKind, string, boolean];

interface GuideData {
  cities: GuideCity[];
  monthlyWeather: Record<string, MonthWeatherRow[]>;
  imgDims: Record<string, [number, number]>;
  countryRegion: Record<string, GuideRegionId>;
  regionLabel: Record<string, string>;
  regions: Array<{ id: GuideRegionId; label: string }>;
}

const data = raw as unknown as GuideData;

export const GUIDE_CITIES: GuideCity[] = data.cities;
export const GUIDE_REGIONS = data.regions;
export const GUIDE_COUNTRY_REGION = data.countryRegion;
export const GUIDE_REGION_LABEL = data.regionLabel;
export const GUIDE_MONTHLY_WEATHER = data.monthlyWeather;
export const GUIDE_IMG_DIMS = data.imgDims;

export const GUIDE_TABS: Array<{ id: GuideTab; label: string; emoji: string }> = [
  { id: 'spots', label: '명소', emoji: '📸' },
  { id: 'foods', label: '먹거리', emoji: '🍜' },
  { id: 'info', label: '기본정보', emoji: 'ℹ️' },
  { id: 'tips', label: '꿀팁', emoji: '💡' },
  { id: 'phrases', label: '회화', emoji: '🗣️' },
  { id: 'checklist', label: '체크리스트', emoji: '✅' },
];

export const GUIDE_SORTS: Array<{
  id: 'default' | 'flight' | 'cost' | 'weather';
  label: string;
  toggle: boolean;
  defaultDir: 'asc' | 'desc';
  ascLabel: string;
  descLabel: string;
}> = [
  { id: 'default', label: '기본순', toggle: false, defaultDir: 'asc', ascLabel: '', descLabel: '' },
  {
    id: 'flight',
    label: '비행기 가격',
    toggle: true,
    defaultDir: 'asc',
    ascLabel: '낮은 순',
    descLabel: '높은 순',
  },
  { id: 'cost', label: '물가', toggle: true, defaultDir: 'asc', ascLabel: '낮은 순', descLabel: '높은 순' },
  {
    id: 'weather',
    label: '날씨',
    toggle: true,
    defaultDir: 'desc',
    ascLabel: '쌀쌀한 순',
    descLabel: '따뜻한 순',
  },
];

export function currentMonth(): number {
  return new Date().getMonth() + 1;
}

export function cityRegion(c: GuideCity): GuideRegionId {
  return GUIDE_COUNTRY_REGION[c.country] ?? 'other';
}

/** 카드·배너에 보여 줄 짧은 도시 이름 ('도쿄 & 근교' → '도쿄') */
export function shortCityName(c: GuideCity): string {
  return c.name
    .split(' & ')[0]
    .replace(/\s*근교$/, '')
    .trim();
}

export interface CurrentWeather {
  month: number;
  low: number;
  high: number;
  kind: WeatherKind;
  label: string;
  best: boolean;
  text: string;
}

export function getCityCurrentWeather(c: GuideCity, month = currentMonth()): CurrentWeather {
  const arr = GUIDE_MONTHLY_WEATHER[c.id];
  const e = arr && arr[month - 1];
  if (!e) {
    return { month, low: 0, high: 0, kind: 'cloud', label: '', best: !!c.bestNow, text: `${month}월 날씨 정보 없음` };
  }
  const [low, high, kind, label, best] = e;
  const temp = low === high ? `${low}℃` : `${low}~${high}℃`;
  return { month, low, high, kind, label, best: !!best, text: `${month}월 ${temp} · ${label}` };
}

export function cityTempMid(c: GuideCity, month = currentMonth()): number {
  const arr = GUIDE_MONTHLY_WEATHER[c.id];
  const e = arr && arr[month - 1];
  return e ? (e[0] + e[1]) / 2 : 0;
}

export function weatherEmoji(kind: WeatherKind): string {
  switch (kind) {
    case 'sun':
      return '☀️';
    case 'cloud':
      return '☁️';
    case 'rain':
      return '🌧️';
    case 'snow':
      return '❄️';
    default:
      return '🌤️';
  }
}

export function guideImgDim(path: string): [number, number] {
  const name = path.split('/').pop() ?? '';
  return GUIDE_IMG_DIMS[name] ?? [480, 640];
}

export function guideImgName(path: string): string {
  return path.split('/').pop() ?? path;
}

export function citySearchText(c: GuideCity): string {
  const parts: Array<string | undefined> = [
    c.country,
    GUIDE_REGION_LABEL[cityRegion(c)] ?? '',
    c.name,
    c.en,
    c.tagline,
    c.flightDisplay,
    c.dailyDisplay,
  ];
  c.spots.forEach((s) => parts.push(s.name, s.local, s.cat, s.desc, s.tip, s.time));
  c.foods.forEach((f) => parts.push(f.name, f.local, f.desc, f.price, f.tip));
  c.foods.forEach((f) => (f.places || []).forEach((p) => parts.push(p.name, p.area, p.menu, p.mapQuery)));
  c.tips.forEach((t) => parts.push(t.title, t.body));
  c.phrases.forEach((p) => parts.push(p.ko, p.local, p.read));
  c.info.forEach((r) => parts.push(r.k, r.v));
  return parts.filter(Boolean).join(' ').toLowerCase();
}

/** 구글 지도 링크 — 실측 좌표가 있으면 좌표로, 없으면 검색어로 연다. */
export function googleMapUrl(p: { lat?: number; lng?: number; mapQuery?: string }): string {
  if (typeof p.lat === 'number' && typeof p.lng === 'number' && Number.isFinite(p.lat) && Number.isFinite(p.lng)) {
    return `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.mapQuery ?? '')}`;
}

/** 고덕지도(Amap) 링크 — 중국 본토 좌표(GCJ-02) 기준 마커 */
export function amapMarkerUrl(p: { lat: number; lng: number; name: string }): string {
  return `https://uri.amap.com/marker?position=${p.lng},${p.lat}&name=${encodeURIComponent(p.name)}&callnative=1`;
}

export function amapSearchUrl(p: { mapQuery: string }): string {
  return `https://uri.amap.com/search?keyword=${encodeURIComponent(p.mapQuery)}&callnative=1`;
}

/** 가이드 도시 매칭 — 여행 목적지/제목에 도시 이름이 들어 있으면 찾는다. */
export function matchGuideCities(text: string): GuideCity[] {
  const hay = (text || '').toLowerCase();
  if (!hay.trim()) return [];
  const seen = new Set<string>();
  const out: GuideCity[] = [];
  for (const c of GUIDE_CITIES) {
    const keys = [shortCityName(c).toLowerCase(), c.en.split('·')[0].trim().toLowerCase()];
    if (keys.some((k) => k.length >= 2 && hay.includes(k))) {
      const key = shortCityName(c);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(c);
    }
  }
  return out;
}

export function getGuideCity(cityId: string | null | undefined): GuideCity | null {
  if (!cityId) return null;
  return GUIDE_CITIES.find((c) => c.id === cityId) ?? null;
}

/** 내 여행에 담을 때 만드는 값들 — 가이드 명소/먹거리 → PlaceInput */
export interface GuidePlaceCandidate {
  /** 선택지 이름 (먹거리는 맛집 상호, 명소는 명소 이름) */
  label: string;
  /** 보조 설명 (지역·메뉴 등) */
  sub: string;
  lat: number; // 0 = 좌표 미정(추후 편집)
  lng: number;
  addr: string;
  memo: string;
}

/** '+ 내 여행에 담기' 모달에 넘기는 값 */
export interface GuideAddTarget {
  kind: 'place' | 'checklist';
  title: string;
  category?: Category;
  subtitle: string;
  options: GuidePlaceCandidate[];
  /** 명소처럼 좌표가 없을 때 Nominatim 검색어 */
  geocodeQuery?: string;
}

/** 명소 이름 → Nominatim 검색어 (영문/현지 표기 + 도시 영문명) */
export function spotGeocodeQuery(city: GuideCity, spot: GuideSpot): string {
  const localFirst = (spot.local || '')
    .split('·')[0]
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const base = localFirst || spot.name;
  const cityEn = city.en.split('·')[0].split('&')[0].trim();
  return `${base} ${cityEn}`.trim();
}

export function spotAddTarget(city: GuideCity, spot: GuideSpot): GuideAddTarget {
  return {
    kind: 'place',
    title: spot.name,
    category: 'sight',
    subtitle: '명소',
    options: [
      {
        label: spot.name,
        sub: spot.cat,
        lat: 0,
        lng: 0,
        addr: `${city.country} ${city.name}`,
        memo: spot.desc,
      },
    ],
    geocodeQuery: spotGeocodeQuery(city, spot),
  };
}

export function foodAddTarget(_city: GuideCity, food: GuideFood): GuideAddTarget {
  return {
    kind: 'place',
    title: food.name,
    category: 'food',
    subtitle: '먹거리',
    options: food.places.map((p) => ({
      label: p.name,
      sub: `${p.area} · ${p.menu}`,
      lat: p.lat,
      lng: p.lng,
      addr: `${p.name} · ${p.area}`,
      memo: `${p.menu} — ${food.desc}`,
    })),
  };
}

export function checklistAddTarget(_city: GuideCity, label: string): GuideAddTarget {
  return {
    kind: 'checklist',
    title: label,
    subtitle: '체크리스트',
    options: [],
  };
}
