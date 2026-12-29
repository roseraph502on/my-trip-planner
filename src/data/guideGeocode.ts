import { NOMINATIM_ENDPOINT } from '../constants';

export interface GeocodeResult {
  lat: number;
  lng: number;
  name: string;
  displayName: string;
}

const cache = new Map<string, GeocodeResult | null>();

/**
 * Nominatim 이용 정책: 네트워크 요청은 초당 1회 이하.
 * AI 일정처럼 여러 장소를 연달아 조회할 때도 간격을 지키도록 요청을 직렬로 줄 세운다.
 * (캐시에 있는 결과는 기다리지 않고 바로 돌려준다)
 */
const MIN_NETWORK_INTERVAL_MS = 1000;
let lastNetworkAt = 0;
let networkQueue: Promise<void> = Promise.resolve();

function reserveNetworkSlot(): Promise<void> {
  const turn = networkQueue.then(async () => {
    const wait = lastNetworkAt + MIN_NETWORK_INTERVAL_MS - Date.now();
    if (wait > 0) await new Promise<void>((resolve) => setTimeout(resolve, wait));
    lastNetworkAt = Date.now();
  });
  networkQueue = turn.catch(() => undefined);
  return turn;
}

/**
 * 가이드 명소(좌표가 없는 항목)를 OpenStreetMap Nominatim 으로 검색해 좌표를 찾는다.
 * 실패하면 null. 성공·0건 결과는 메모리에 캐시한다.
 */
export async function geocodeGuidePlace(query: string): Promise<GeocodeResult | null> {
  const q = query.trim();
  const key = q.toLowerCase();
  if (key.length < 2) return null;
  if (cache.has(key)) return cache.get(key) ?? null;
  try {
    await reserveNetworkSlot();
    const url = `${NOMINATIM_ENDPOINT}?format=jsonv2&limit=1&accept-language=ko&q=${encodeURIComponent(q)}`;
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`http ${res.status}`);
    const data = (await res.json()) as Array<{
      lat?: string;
      lon?: string;
      name?: string;
      display_name?: string;
    }>;
    if (!Array.isArray(data) || data.length === 0) {
      cache.set(key, null);
      return null;
    }
    const first = data[0];
    const lat = Number(first.lat);
    const lng = Number(first.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      cache.set(key, null);
      return null;
    }
    const result: GeocodeResult = {
      lat,
      lng,
      name: String(first.name ?? ''),
      displayName: String(first.display_name ?? ''),
    };
    cache.set(key, result);
    return result;
  } catch {
    // 네트워크 오류는 캐시하지 않고 다음 시도에서 다시 찾는다.
    return null;
  }
}
