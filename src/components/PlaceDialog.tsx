import { useState, type FormEvent } from 'react';
import { CATEGORY_KEYS, CATS, NOMINATIM_ENDPOINT } from '../constants';
import type { Category, Place, PlaceInput } from '../types';
import type { DayMeta } from '../utils/date';
import { isValidLatLng } from '../utils/geo';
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
  initial?: Place;
  daysMeta: DayMeta[];
  defaultDay: number;
  onSave: (input: PlaceInput) => Promise<boolean>;
  onClose: () => void;
}

export default function PlaceDialog({
  mode,
  initial,
  daysMeta,
  defaultDay,
  onSave,
  onClose,
}: Props) {
  const [day, setDay] = useState<number>(
    initial?.day ??
      (defaultDay === 0
        ? 0
        : Math.min(Math.max(defaultDay, 1), Math.max(1, daysMeta.length))),
  );
  const [time, setTime] = useState(initial?.time ?? '10:00');
  const [title, setTitle] = useState(initial?.title ?? '');
  const [category, setCategory] = useState<Category>(initial?.category ?? 'sight');
  const [latText, setLatText] = useState(initial ? String(initial.lat) : '');
  const [lngText, setLngText] = useState(initial ? String(initial.lng) : '');
  const [addr, setAddr] = useState(initial?.addr ?? '');
  const [memo, setMemo] = useState(initial?.memo ?? '');
  const [linkLabel, setLinkLabel] = useState(initial?.linkLabel ?? '');
  const [linkUrl, setLinkUrl] = useState(initial?.linkUrl ?? '');

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<NominatimResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchMsg, setSearchMsg] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const lat = Number(latText);
  const lng = Number(lngText);
  const hasCoords = latText.trim() !== '' && lngText.trim() !== '';
  const coordsOk = hasCoords && isValidLatLng(lat, lng);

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

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const t = title.trim();
    if (!t) {
      setError('장소명을 입력해 주세요.');
      return;
    }
    if (!coordsOk) {
      setError(
        '위도(−90~90)와 경도(−180~180)를 올바르게 입력하거나, 장소 검색 결과를 선택해 주세요.',
      );
      return;
    }
    const url = linkUrl.trim();
    if (url && !/^https?:\/\//i.test(url)) {
      setError('링크 주소는 http:// 또는 https:// 로 시작해야 해요.');
      return;
    }
    setError('');
    setBusy(true);
    const ok = await onSave({
      day,
      time: time.trim(),
      title: t,
      category,
      lat,
      lng,
      addr: addr.trim(),
      memo: memo.trim(),
      linkLabel: linkLabel.trim(),
      linkUrl: url,
    });
    setBusy(false);
    if (ok) onClose();
  };

  const extraDayOption =
    initial && initial.day > 1 && initial.day > daysMeta.length
      ? { value: initial.day, label: `DAY ${initial.day} (기간 외)` }
      : null;

  return (
    <Modal
      title={mode === 'create' ? '장소 추가' : '장소 수정'}
      subtitle="장소 이름을 검색하면 위도·경도를 자동으로 채워 줘요."
      onClose={onClose}
      wide
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
            취소
          </button>
          <button type="submit" form="place-form" className="btn btn-primary" disabled={busy}>
            {busy ? '저장 중…' : mode === 'create' ? '장소 추가' : '저장'}
          </button>
        </>
      }
    >
      <form id="place-form" className="form" onSubmit={submit} noValidate>
        <div className="form-grid two">
          <label className="field">
            <span>일차</span>
            <select value={day} onChange={(e) => setDay(Number(e.target.value))}>
              <option value={0}>♥ 위시리스트 (날짜 미정)</option>
              {daysMeta.map((d) => (
                <option key={d.day} value={d.day}>
                  DAY {d.day} · {d.md} ({d.dow})
                </option>
              ))}
              {extraDayOption && (
                <option value={extraDayOption.value}>{extraDayOption.label}</option>
              )}
            </select>
          </label>
          <label className="field">
            <span>시간</span>
            <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          </label>
        </div>

        <div className="field">
          <span>카테고리</span>
          <div className="cat-picker" role="radiogroup" aria-label="카테고리">
            {CATEGORY_KEYS.map((k) => {
              const c = CATS[k];
              const on = category === k;
              return (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  className={`cat-opt${on ? ' on' : ''}`}
                  style={
                    on
                      ? { background: c.soft, borderColor: c.color, color: c.color }
                      : undefined
                  }
                  onClick={() => setCategory(k)}
                >
                  {c.emoji} {c.name}
                </button>
              );
            })}
          </div>
        </div>

        <label className="field">
          <span>장소명 *</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="예: 시부야 스카이"
            maxLength={120}
          />
        </label>

        <div className="field">
          <span>
            장소 검색 <small>OpenStreetMap Nominatim · 검색 후 결과를 눌러 좌표 자동 입력</small>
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
            <span>위도 (lat) *</span>
            <input
              inputMode="decimal"
              value={latText}
              onChange={(e) => setLatText(e.target.value)}
              placeholder="35.0129"
            />
          </label>
          <label className="field">
            <span>경도 (lng) *</span>
            <input
              inputMode="decimal"
              value={lngText}
              onChange={(e) => setLngText(e.target.value)}
              placeholder="135.6777"
            />
          </label>
        </div>
        {hasCoords && !coordsOk && (
          <p className="form-error">위도는 −90~90, 경도는 −180~180 범위의 숫자여야 해요.</p>
        )}

        <label className="field">
          <span>
            주소 <small>선택</small>
          </span>
          <input
            value={addr}
            onChange={(e) => setAddr(e.target.value)}
            placeholder="검색하면 자동으로 채워져요"
          />
        </label>

        <label className="field">
          <span>
            메모 <small>선택</small>
          </span>
          <textarea
            rows={3}
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            placeholder="입장료, 예약 시간, 이동 팁 등"
          />
        </label>

        <div className="form-grid two">
          <label className="field">
            <span>
              링크 이름 <small>선택</small>
            </span>
            <input
              value={linkLabel}
              onChange={(e) => setLinkLabel(e.target.value)}
              placeholder="예: 호텔 예약 페이지"
            />
          </label>
          <label className="field">
            <span>
              링크 주소 <small>선택</small>
            </span>
            <input
              type="url"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="https://…"
            />
          </label>
        </div>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}
