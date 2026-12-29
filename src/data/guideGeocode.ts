import { NOMINATIM_ENDPOINT } from '../constants';

export interface GeocodeResult {
  lat: number;
  lng: number;
  name: string;
  displayName: string;
}

const cache = new Map<string, GeocodeResult | null>();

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
