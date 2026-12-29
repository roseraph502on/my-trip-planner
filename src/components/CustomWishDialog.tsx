import { useState, type FormEvent } from 'react';
import { CATEGORY_KEYS, CATS, NOMINATIM_ENDPOINT } from '../constants';
import type { Category } from '../types';
import type { CustomWishInput, WishlistItem } from '../data/wishlistStore';
import { isSafeHttpUrl, isValidLatLng } from '../utils/geo';
import Modal from './Modal';

interface NominatimResult {
  place_id: number;
  display_name: string;
  name?: string;
  lat: string;
  lon: string;
}

interface Props {
  mode: 'create' | 'edit';
  initial?: WishlistItem;
  onSave: (input: CustomWishInput) => void;
  onClose: () => void;
}

/** 글로벌 ‘나의 위시리스트’ — 직접 장소 추가/수정 모달 */
export default function CustomWishDialog({ mode, initial, onSave, onClose }: Props) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [cityName, setCityName] = useState(
    initial?.source === 'custom' && initial.cityName !== '지역 미정' ? initial.cityName : '',
  );
  const [category, setCategory] = useState<Category>(initial?.category ?? 'sight');
  const [memo, setMemo] = useState(initial?.memo ?? '');
  const [latText, setLatText] = useState(initial && initial.lat ? String(initial.lat) : '');
  const [lngText, setLngText] = useState(initial && initial.lng ? String(initial.lng) : '');
  const [addr, setAddr] = useState(initial?.addr ?? '');
  const [linkUrl, setLinkUrl] = useState(initial?.linkUrl ?? '');

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<NominatimResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchMsg, setSearchMsg] = useState('');
  const [error, setError] = useState('');

  const lat = Number(latText);
  const lng = Number(lngText);
  const hasAnyCoord = latText.trim() !== '' || lngText.trim() !== '';
  const hasBothCoord = latText.trim() !== '' && lngText.trim() !== '';
  const coordsOk = hasBothCoord && isValidLatLng(lat, lng);

  const runSearch = async () => {
    const q = query.trim();
    if (q.length < 2) {
      setSearchMsg('장소 이름을 2글자 이상 입력해 주세요.');
      setResults([]);
      return;
    }
    setSearching(true);
    setSearchMsg('');
    setResults([]);
    try {
      const url = `${NOMINATIM_ENDPOINT}?format=jsonv2&limit=5&accept-language=ko&q=${encodeURIComponent(q)}`;
      const res = await fetch(url, { headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error(`http ${res.status}`);
      const data = (await res.json()) as NominatimResult[];
      if (!Array.isArray(data) || data.length === 0) {
        setSearchMsg('검색 결과가 없어요. 다른 이름으로 검색하거나 좌표를 직접 입력해 주세요.');
        return;
      }
      setResults(data);
    } catch {
      setSearchMsg(
        '장소 검색에 연결하지 못했어요. 잠시 후 다시 시도하거나 위도·경도를 직접 입력해 주세요.',
      );
    } finally {
      setSearching(false);
    }
  };

  const pick = (r: NominatimResult) => {
    const la = Number(r.lat);
    const ln = Number(r.lon);
    setLatText(la.toFixed(6));
    setLngText(ln.toFixed(6));
    setAddr(r.display_name);
    if (!title.trim()) setTitle(r.name || r.display_name.split(',')[0].trim());
    setResults([]);
    setSearchMsg(`좌표를 채웠어요 · ${la.toFixed(5)}, ${ln.toFixed(5)}`);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const t = title.trim();
    if (!t) {
      setError('장소명을 입력해 주세요.');
      return;
    }
    if (hasAnyCoord && !coordsOk) {
      setError('위도(−90~90)와 경도(−180~180)를 둘 다 올바르게 입력하거나, 비워 두세요.');
      return;
    }
    const url = linkUrl.trim();
    if (url && !isSafeHttpUrl(url)) {
      setError('링크 주소는 http:// 또는 https:// 로 시작하는 주소여야 해요.');
      return;
    }
    setError('');
    onSave({
      title: t,
      cityName: cityName.trim(),
      category,
      memo: memo.trim(),
      addr: addr.trim(),
      lat: coordsOk ? lat : 0,
      lng: coordsOk ? lng : 0,
      linkUrl: url,
    });
    onClose();
  };

  return (
    <Modal
      title={mode === 'create' ? '직접 장소 추가' : '위시 장소 수정'}
      subtitle="장소명만 적어도 저장돼요. 지도 검색으로 좌표를 채우거나 링크만 넣어도 좋아요."
      onClose={onClose}
      wide
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            취소
          </button>
          <button type="submit" form="custom-wish-form" className="btn btn-primary">
            {mode === 'create' ? '위시리스트에 추가' : '저장'}
          </button>
        </>
      }
    >
      <form id="custom-wish-form" className="form" onSubmit={submit} noValidate>
        <label className="field">
          <span>장소명 *</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="예: 시부야 스카이"
            maxLength={120}
          />
        </label>

        <div className="form-grid two">
          <label className="field">
            <span>
              도시/지역 <small>선택</small>
            </span>
            <input
              value={cityName}
              onChange={(e) => setCityName(e.target.value)}
              placeholder="예: 오사카"
              maxLength={60}
            />
          </label>
          <label className="field">
            <span>카테고리</span>
            <select value={category} onChange={(e) => setCategory(e.target.value as Category)}>
              {CATEGORY_KEYS.map((k) => (
                <option key={k} value={k}>
                  {CATS[k].emoji} {CATS[k].name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="field">
          <span>
            메모 <small>선택</small>
          </span>
          <textarea
            rows={3}
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            placeholder="가고 싶은 이유, 예약 시간, 이동 팁 등"
          />
        </label>

        <div className="field">
          <span>
            지도 검색 <small>OpenStreetMap Nominatim · 검색 후 결과를 눌러 좌표 자동 입력</small>
          </span>
          <div className="search-row">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void runSearch();
                }
              }}
              placeholder="예: 센소지 도쿄"
              aria-label="장소 이름 검색"
            />
            <button
              type="button"
              className="btn btn-soft"
              onClick={() => void runSearch()}
              disabled={searching}
            >
              {searching ? '검색 중…' : '🔎 검색'}
            </button>
          </div>
          {searchMsg && <p className="search-msg">{searchMsg}</p>}
          {results.length > 0 && (
            <ul className="search-results">
              {results.map((r) => (
                <li key={r.place_id}>
                  <button type="button" onClick={() => pick(r)}>
                    <strong>{r.name || r.display_name.split(',')[0]}</strong>
                    <small>{r.display_name}</small>
                    <em>
                      {Number(r.lat).toFixed(4)}, {Number(r.lon).toFixed(4)}
                    </em>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="form-grid two">
          <label className="field">
            <span>
              위도 (lat) <small>선택</small>
            </span>
            <input
              inputMode="decimal"
              value={latText}
              onChange={(e) => setLatText(e.target.value)}
              placeholder="35.0129"
            />
          </label>
          <label className="field">
            <span>
              경도 (lng) <small>선택</small>
            </span>
            <input
              inputMode="decimal"
              value={lngText}
              onChange={(e) => setLngText(e.target.value)}
              placeholder="135.6777"
            />
          </label>
        </div>
        {hasAnyCoord && !coordsOk && (
          <p className="form-error">위도는 −90~90, 경도는 −180~180 범위의 숫자여야 해요.</p>
        )}

        <label className="field">
          <span>
            주소 <small>선택 · 지도 검색 시 자동 입력</small>
          </span>
          <input
            value={addr}
            onChange={(e) => setAddr(e.target.value)}
            placeholder="검색하면 자동으로 채워져요"
          />
        </label>

        <label className="field">
          <span>
            링크 주소 <small>선택 · 지도/예약 페이지 URL</small>
          </span>
          <input
            type="url"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="https://…"
          />
        </label>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}
