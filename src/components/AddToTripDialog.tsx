import { useEffect, useMemo, useState } from 'react';
import { geocodeGuidePlace, type GeocodeResult } from '../data/guideGeocode';
import type { PlannerApi } from '../data/plannerApi';
import {
  matchGuideCities,
  shortCityName,
  type GuideAddTarget,
  type GuideCity,
} from '../data/travelGuide';
import { addDays, buildDaysMeta, dateRangeText, nightsText, toISODate } from '../utils/date';
import Modal from './Modal';
import { useToast } from './Toast';

interface Props {
  api: PlannerApi;
  /** 가이드 도시에서 담을 때 (도시 매칭·새 여행 이름에 사용) */
  city?: GuideCity | null;
  /** 가이드가 아닌 항목(내 위시리스트 직접 추가 등)의 출처 표시 */
  sourceLabel?: { flag: string; name: string };
  target: GuideAddTarget;
  /** 담을 일차 기본 선택 — 0 = ♥ 위시리스트(날짜 미정) */
  defaultDay?: number;
  onClose: () => void;
  /** 내 여행에서 보기 — tripId 를 주면 그 여행 상세(`/trips/{tripId}`)로 이동 */
  onOpenPlanner: (tripId?: string) => void;
}

type GeoState =
  | { status: 'searching' }
  | { status: 'found'; lat: number; lng: number; label: string }
  | { status: 'notfound' };

interface DoneState {
  tripId: string;
  tripTitle: string;
  day: number;
  kind: 'place' | 'checklist';
  hasCoords: boolean;
}

function dayLabel(day: number): string {
  return day === 0 ? '위시리스트' : `DAY ${day}`;
}

export default function AddToTripDialog({
  api,
  city,
  sourceLabel,
  target,
  defaultDay = 1,
  onClose,
  onOpenPlanner,
}: Props) {
  const push = useToast();
  const trips = api.trips;
  const cityName = city ? shortCityName(city) : sourceLabel?.name || '내 위시리스트';
  const cityFlag = city ? city.flag : sourceLabel?.flag || '📌';
  const initialDay = defaultDay === 0 ? 0 : 1;

  const [selectedTripId, setSelectedTripId] = useState<string | null>(null);
  const [day, setDay] = useState(initialDay);
  const [optionIdx, setOptionIdx] = useState(0);
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<DoneState | null>(null);

  const needsGeocode =
    target.kind === 'place' &&
    !!target.geocodeQuery &&
    target.options.length > 0 &&
    target.options.every((o) => !o.lat && !o.lng);
  const [geo, setGeo] = useState<GeoState>({ status: 'searching' });

  // ── 명소 좌표 조회 (OpenStreetMap Nominatim) ─────────────
  useEffect(() => {
    if (!needsGeocode || !target.geocodeQuery) return;
    let cancelled = false;
    setGeo({ status: 'searching' });
    void geocodeGuidePlace(target.geocodeQuery).then((r: GeocodeResult | null) => {
      if (cancelled) return;
      if (r) {
        setGeo({
          status: 'found',
          lat: r.lat,
          lng: r.lng,
          label: r.name || r.displayName.split(',')[0] || target.geocodeQuery || '',
        });
      } else {
        setGeo({ status: 'notfound' });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [needsGeocode, target.geocodeQuery]);

  // ── 여행 기본 선택: 도시가 맞는 여행 → 현재 선택된 여행 → 첫 여행 ──
  useEffect(() => {
    if (selectedTripId) return;
    if (trips.length === 0) return;
    const matched = city
      ? trips.find((t) => matchGuideCities(`${t.dest} ${t.title}`).some((c) => c.id === city.id))
      : undefined;
    const current = api.selectedTripId ? trips.find((t) => t.id === api.selectedTripId) : undefined;
    const pick = matched ?? current ?? trips[0];
    setSelectedTripId(pick.id);
  }, [trips, selectedTripId, city, api.selectedTripId]);

  const selectedTrip = useMemo(
    () => trips.find((t) => t.id === selectedTripId) ?? null,
    [trips, selectedTripId],
  );
  const daysMeta = useMemo(
    () => (selectedTrip ? buildDaysMeta(selectedTrip.startDate, selectedTrip.endDate) : []),
    [selectedTrip],
  );
  const numDays = Math.max(1, daysMeta.length);
  const safeDay = day === 0 ? 0 : Math.min(Math.max(day, 1), numDays);

  const option = target.options[optionIdx] ?? target.options[0];
  const resolvedCoords = (() => {
    if (target.kind !== 'place' || !option) return { lat: 0, lng: 0, has: false };
    if (needsGeocode) {
      if (geo.status === 'found') return { lat: geo.lat, lng: geo.lng, has: true };
      return { lat: 0, lng: 0, has: false };
    }
    const has =
      Number.isFinite(option.lat) &&
      Number.isFinite(option.lng) &&
      !(option.lat === 0 && option.lng === 0);
    return { lat: option.lat, lng: option.lng, has };
  })();

  const handleCreateTrip = async () => {
    if (creating) return;
    setCreating(true);
    const today = toISODate(new Date());
    const id = await api.createTrip({
      title: `${cityName} 여행`,
      origin: '',
      dest: cityName,
      startDate: today,
      endDate: addDays(today, 2),
      budget: 0,
    });
    setCreating(false);
    if (id) {
      setSelectedTripId(id);
      setDay(initialDay);
    }
  };

  const handleAdd = async () => {
    if (!selectedTrip || busy) return;
    setBusy(true);
    if (target.kind === 'checklist') {
      const ok = await api.addChecklistToTrip(selectedTrip.id, {
        label: target.title,
        desc: `${cityName} 가이드 체크리스트`,
      });
      setBusy(false);
      if (ok) {
        push(`‘${target.title}’을(를) ‘${selectedTrip.title}’ 체크리스트에 추가했어요.`, 'ok');
        setDone({
          tripId: selectedTrip.id,
          tripTitle: selectedTrip.title,
          day: 0,
          kind: 'checklist',
          hasCoords: false,
        });
      }
      return;
    }
    if (!option) {
      setBusy(false);
      return;
    }
    const ok = await api.addPlaceToTrip(selectedTrip.id, {
      day: safeDay,
      time: '',
      title: target.title,
      category: target.category ?? 'sight',
      lat: resolvedCoords.has ? resolvedCoords.lat : 0,
      lng: resolvedCoords.has ? resolvedCoords.lng : 0,
      addr: option.addr,
      memo: option.memo,
      linkLabel: '',
      linkUrl: '',
    });
    setBusy(false);
    if (ok) {
      const where = dayLabel(safeDay);
      push(
        resolvedCoords.has
          ? `‘${target.title}’을(를) ‘${selectedTrip.title}’ ${where}에 담았어요!`
          : `‘${target.title}’을(를) ‘${selectedTrip.title}’ ${where}에 담았어요. 좌표는 내 여행에서 수정으로 넣을 수 있어요.`,
        'ok',
      );
      setDone({
        tripId: selectedTrip.id,
        tripTitle: selectedTrip.title,
        day: safeDay,
        kind: 'place',
        hasCoords: resolvedCoords.has,
      });
    }
  };

  // ── 완료 화면 ────────────────────────────────────────────
  if (done) {
    return (
      <Modal
        title="내 여행에 담았어요!"
        subtitle={
          city
            ? `${cityFlag} ${city.name} · ${target.title}`
            : `${cityFlag} ${cityName} · ${target.title}`
        }
        onClose={onClose}
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              계속 {city ? '가이드' : '위시리스트'} 보기
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                onOpenPlanner(done.tripId);
              }}
            >
              내 여행에서 보기 →
            </button>
          </>
        }
      >
        <div className="add-done">
          <div className="add-done-emoji" aria-hidden="true">
            ✓
          </div>
          <h3>
            {done.kind === 'checklist'
              ? `‘${done.tripTitle}’ 체크리스트에 추가했어요`
              : `‘${done.tripTitle}’ ${dayLabel(done.day)}에 추가했어요`}
          </h3>
          <p>
            {done.kind === 'checklist'
              ? '내 여행의 체크리스트 탭에서 함께 체크할 수 있어요.'
              : done.day === 0
                ? `내 여행의 위시 탭에 담겨 있어요. 각 장소의 DAY 1~${numDays} 버튼으로 일정에 바로 옮길 수 있어요.${
                    done.hasCoords
                      ? ''
                      : ' 좌표를 찾지 못해 지도 핀 없이 담았어요. 내 여행에서 ✏️ 수정을 눌러 장소 검색으로 좌표를 넣을 수 있어요.'
                  }`
                : done.hasCoords
                  ? '지도 번호 핀과 점선 동선에 바로 반영돼요. 시간·메모는 내 여행에서 언제든 고칠 수 있어요.'
                  : '좌표를 찾지 못해 지도 핀 없이 담았어요. 내 여행에서 ✏️ 수정을 눌러 장소 검색으로 좌표를 넣을 수 있어요.'}
          </p>
        </div>
      </Modal>
    );
  }

  const isChecklist = target.kind === 'checklist';
  const confirmLabel = isChecklist
    ? '체크리스트에 추가'
    : selectedTrip
      ? safeDay === 0
        ? '위시리스트에 담기'
        : `DAY ${safeDay}에 담기`
      : '여행을 먼저 선택';

  return (
    <Modal
      title="내 여행에 담기"
      subtitle={`${cityFlag} ${cityName} · ${target.subtitle} · ${target.title}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
            취소
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void handleAdd()}
            disabled={busy || !selectedTrip || (!isChecklist && !option)}
          >
            {busy ? '담는 중…' : `＋ ${confirmLabel}`}
          </button>
        </>
      }
    >
      <div className="add-trip">
        {!isChecklist && target.options.length > 1 && (
          <section className="at-section">
            <h4 className="at-label">📍 어느 맛집으로 담을까요?</h4>
            <div className="at-options">
              {target.options.map((o, i) => (
                <label key={`${o.label}-${i}`} className={`at-radio${optionIdx === i ? ' on' : ''}`}>
                  <input
                    type="radio"
                    name="guide-place-option"
                    checked={optionIdx === i}
                    onChange={() => setOptionIdx(i)}
                  />
                  <span>
                    <b>{o.label}</b>
                    <small>{o.sub}</small>
                  </span>
                </label>
              ))}
            </div>
          </section>
        )}

        {!isChecklist && (
          <section className="at-section">
            <h4 className="at-label">📍 좌표</h4>
            {needsGeocode ? (
              geo.status === 'searching' ? (
                <p className="at-coord searching">
                  <span className="spinner" aria-hidden="true" /> 명소 위치를 찾는 중… (OpenStreetMap)
                </p>
              ) : geo.status === 'found' ? (
                <p className="at-coord ok">
                  ✓ 좌표를 찾았어요 · {option?.label} ({geo.lat.toFixed(5)}, {geo.lng.toFixed(5)})
                </p>
              ) : (
                <p className="at-coord warn">
                  ⚠️ 좌표를 찾지 못했어요. 빈 좌표로 담고, 내 여행에서 ✏️ 수정으로 넣을 수 있어요.
                </p>
              )
            ) : option ? (
              <p className="at-coord ok">
                {resolvedCoords.has
                  ? `✓ 실측 좌표 · ${option.label} (${option.lat.toFixed(5)}, ${option.lng.toFixed(5)})`
                  : `⚠️ 좌표 없음 · ${option.label} — 지도 핀 없이 담겨요.`}
              </p>
            ) : null}
          </section>
        )}

        <section className="at-section">
          <h4 className="at-label">✈️ 담을 여행</h4>
          {trips.length === 0 ? (
            <p className="at-empty">아직 여행이 없어요. 아래 버튼으로 새 여행을 바로 만들어 보세요.</p>
          ) : (
            <div className="at-trips">
              {trips.map((t) => (
                <label key={t.id} className={`at-radio${selectedTripId === t.id ? ' on' : ''}`}>
                  <input
                    type="radio"
                    name="guide-trip"
                    checked={selectedTripId === t.id}
                    onChange={() => {
                      setSelectedTripId(t.id);
                      setDay(initialDay);
                    }}
                  />
                  <span>
                    <b>{t.title}</b>
                    <small>
                      {dateRangeText(t.startDate, t.endDate)} · {nightsText(t.startDate, t.endDate)}
                      {t.dest ? ` · ${t.dest}` : ''}
                    </small>
                  </span>
                </label>
              ))}
            </div>
          )}
          <button
            type="button"
            className="btn btn-soft at-new-trip"
            onClick={() => void handleCreateTrip()}
            disabled={creating}
          >
            {creating
              ? '새 여행을 만드는 중…'
              : `＋ ${city ? '이 도시로 새 여행 만들기' : '새 여행 만들기'} (${cityName} · 2박 3일)`}
          </button>
        </section>

        {!isChecklist && (
          <section className="at-section">
            <h4 className="at-label">📅 담을 일차</h4>
            {selectedTrip ? (
              <div className="at-days" role="group" aria-label="담을 일차 선택">
                <button
                  type="button"
                  className={`at-day at-day-wish${safeDay === 0 ? ' on' : ''}`}
                  aria-pressed={safeDay === 0}
                  onClick={() => setDay(0)}
                >
                  <b>♥ 위시리스트</b>
                  <small>날짜 미정</small>
                </button>
                {daysMeta.map((d) => (
                  <button
                    key={d.day}
                    type="button"
                    className={`at-day${safeDay === d.day ? ' on' : ''}`}
                    aria-pressed={safeDay === d.day}
                    onClick={() => setDay(d.day)}
                  >
                    <b>DAY {d.day}</b>
                    <small>{d.short}</small>
                  </button>
                ))}
              </div>
            ) : (
              <p className="at-empty">여행을 먼저 선택해 주세요.</p>
            )}
          </section>
        )}

        <p className="at-foot-note">
          담은 뒤에는 ‘내 여행’의 일정·지도 번호 핀·점선 동선에 바로 반영돼요.
          {!isChecklist && safeDay === 0
            ? ' 위시리스트에 담으면 날짜를 정하기 전에 모아 두고, 내 여행 위시 탭에서 DAY 1~N으로 바로 옮길 수 있어요.'
            : ''}
          {!isChecklist && !needsGeocode && !resolvedCoords.has
            ? ' 이 항목은 좌표가 없어 지도 핀 없이 저장돼요.'
            : ''}
        </p>
      </div>
    </Modal>
  );
}
