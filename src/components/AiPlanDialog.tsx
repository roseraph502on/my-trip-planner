import { useMemo, useRef, useState } from 'react';
import { CATS } from '../constants';
import { geocodeGuidePlace } from '../data/guideGeocode';
import type { PlannerApi } from '../data/plannerApi';
import type { Category, Place, Trip } from '../types';
import { dateRangeText, nightsText, type DayMeta } from '../utils/date';
import Modal from './Modal';
import { useToast } from './Toast';

export interface AiPlanPlace {
  time: string;
  title: string;
  category: Category;
  memo: string;
  searchQuery: string;
}

export interface AiPlanDay {
  day: number;
  theme: string;
  places: AiPlanPlace[];
}

export interface AiPlanResult {
  summary: string;
  days: AiPlanDay[];
}

interface Props {
  api: PlannerApi;
  trip: Trip;
  daysMeta: DayMeta[];
  /** day: 0 위시 장소 */
  wishPlaces: Place[];
  /** day 1..N 기존 일정 장소 */
  schedulePlaces: Place[];
  onClose: () => void;
  /** 장소가 하나 이상 저장됐을 때 — 플래너가 전체 보기·지도 줌 맞춤을 갱신한다. */
  onAdded: (info: { addedCount: number }) => void;
}

const API_URL = '/api/ai-plan';
const MAX_DAYS = 14;
const MAX_NOTE = 300;
const STYLE_OPTIONS = ['느긋하게', '알차게', '맛집 위주', '사진·감성', '쇼핑', '가성비'];
const API_KEY_URL = 'https://aistudio.google.com/apikey';

type Step = 'form' | 'loading' | 'preview' | 'adding';
type DialogError = { code: string; message: string };

const VALID_CATEGORIES: Category[] = ['move', 'stay', 'sight', 'food', 'shop'];

function asCategory(v: unknown): Category {
  return typeof v === 'string' && (VALID_CATEGORIES as string[]).includes(v)
    ? (v as Category)
    : 'sight';
}

/** 서버 응답을 한 번 더 다듬어 화면이 절대 깨지지 않게 한다. */
function sanitizePlan(raw: unknown, numDays: number): AiPlanResult | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Record<string, unknown>;
  if (!Array.isArray(data.days)) return null;
  const days: AiPlanDay[] = [];
  for (const rd of data.days) {
    if (!rd || typeof rd !== 'object') continue;
    const d = rd as Record<string, unknown>;
    const day = typeof d.day === 'number' ? Math.trunc(d.day) : NaN;
    if (!Number.isInteger(day) || day < 1 || day > numDays) continue;
    if (!Array.isArray(d.places)) continue;
    const places: AiPlanPlace[] = [];
    for (const rp of d.places) {
      if (!rp || typeof rp !== 'object') continue;
      const p = rp as Record<string, unknown>;
      const title = typeof p.title === 'string' ? p.title.trim() : '';
      if (!title) continue;
      places.push({
        time: typeof p.time === 'string' ? p.time.trim() : '',
        title,
        category: asCategory(p.category),
        memo: typeof p.memo === 'string' ? p.memo.trim() : '',
        searchQuery: typeof p.searchQuery === 'string' ? p.searchQuery.trim() : '',
      });
    }
    if (places.length === 0) continue;
    days.push({
      day,
      theme: typeof d.theme === 'string' ? d.theme.trim() : '',
      places,
    });
  }
  if (days.length === 0) return null;
  days.sort((a, b) => a.day - b.day);
  const summary = typeof data.summary === 'string' ? data.summary.trim() : '';
  return { summary, days };
}

function fallbackError(status: number): string {
  if (status === 429) return 'Gemini 무료 사용 한도를 잠시 넘었어요. 1~2분 뒤에 다시 시도해 주세요.';
  if (status >= 500) return 'AI 추천 서버에서 오류가 났어요. 잠시 후 다시 시도해 주세요.';
  return 'AI 추천을 받지 못했어요. 잠시 후 다시 시도해 주세요.';
}

export default function AiPlanDialog({
  api,
  trip,
  daysMeta,
  wishPlaces,
  schedulePlaces,
  onClose,
  onAdded,
}: Props) {
  const push = useToast();
  const numDays = daysMeta.length;
  const tooLong = numDays > MAX_DAYS;

  const [step, setStep] = useState<Step>('form');
  const [destInput, setDestInput] = useState('');
  const [styles, setStyles] = useState<string[]>([]);
  const [includeWish, setIncludeWish] = useState(wishPlaces.length > 0);
  const [note, setNote] = useState('');
  const [plan, setPlan] = useState<AiPlanResult | null>(null);
  const [checked, setChecked] = useState<Record<number, boolean>>({});
  const [error, setError] = useState<DialogError | null>(null);
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null);
  // 추가 도중 일부만 저장되고 실패한 경우, 다시 눌렀을 때 이미 저장된 장소를 건너뛰기 위한 기록
  const doneKeysRef = useRef<Set<string>>(new Set());

  const dest = (trip.dest || destInput).trim();
  const periodText = dateRangeText(trip.startDate, trip.endDate);
  const nights = nightsText(trip.startDate, trip.endDate);

  const selectedDays = useMemo(
    () => (plan ? plan.days.filter((d) => checked[d.day]).map((d) => d.day) : []),
    [plan, checked],
  );
  const selectedPlaceCount = useMemo(
    () =>
      plan
        ? plan.days
            .filter((d) => checked[d.day])
            .reduce((sum, d) => sum + d.places.length, 0)
        : 0,
    [plan, checked],
  );

  const busy = step === 'loading' || step === 'adding';

  const requestClose = () => {
    // 저장 중에 닫으면 추가가 중간에 끊기므로 막는다.
    if (step === 'adding') return;
    onClose();
  };

  const toggleStyle = (s: string) => {
    setStyles((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));
  };

  const runRecommend = async () => {
    if (step === 'loading' || step === 'adding') return;
    if (!dest) {
      setError({ code: 'BAD_REQUEST', message: '목적지를 입력해 주세요.' });
      setStep('form');
      return;
    }
    if (tooLong || numDays < 1) {
      setError({
        code: 'BAD_REQUEST',
        message: `AI 추천은 1~${MAX_DAYS}일 여행까지 지원해요. 여행 기간을 조정해 주세요.`,
      });
      setStep('form');
      return;
    }

    const payload = {
      dest,
      numDays,
      startDate: trip.startDate || undefined,
      origin: trip.origin || undefined,
      styles,
      extraNote: note.trim() || undefined,
      wishlistPlaces:
        includeWish && wishPlaces.length > 0
          ? wishPlaces.slice(0, 30).map((p) => ({
              title: p.title,
              category: p.category,
              memo: p.memo || undefined,
            }))
          : [],
      existingPlaces: schedulePlaces.slice(0, 40).map((p) => ({
        day: p.day,
        time: p.time || undefined,
        title: p.title,
      })),
    };

    setError(null);
    setStep('loading');
    try {
      const res = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => null)) as
        | (Record<string, unknown> & { code?: unknown; error?: unknown })
        | null;
      if (!res.ok) {
        const code = typeof data?.code === 'string' ? data.code : `HTTP_${res.status}`;
        const message =
          typeof data?.error === 'string' && data.error.trim()
            ? data.error.trim()
            : fallbackError(res.status);
        setError({ code, message });
        setStep('form');
        return;
      }
      const clean = sanitizePlan(data, numDays);
      if (!clean) {
        setError({
          code: 'AI_BAD_RESPONSE',
          message: '추천 결과를 읽지 못했어요. 다시 추천을 눌러 주세요.',
        });
        setStep('form');
        return;
      }
      setPlan(clean);
      setChecked(Object.fromEntries(clean.days.map((d) => [d.day, true])));
      doneKeysRef.current = new Set();
      setStep('preview');
    } catch {
      setError({
        code: 'NETWORK',
        message: 'AI 추천 서버에 연결하지 못했어요. 인터넷 연결을 확인하고 잠시 후 다시 시도해 주세요.',
      });
      setStep('form');
    }
  };

  const handleAdd = async () => {
    if (!plan || step === 'adding') return;
    const targets = plan.days
      .filter((d) => checked[d.day])
      .flatMap((d) => d.places.map((place, idx) => ({ day: d.day, idx, place })));
    const keyOf = (t: { day: number; idx: number; place: AiPlanPlace }) =>
      `${t.day}-${t.idx}-${t.place.title}`;
    const pending = targets.filter((t) => !doneKeysRef.current.has(keyOf(t)));
    if (pending.length === 0) {
      push('선택한 장소는 이미 일정에 추가됐어요.', 'info');
      onAdded({ addedCount: 0 });
      onClose();
      return;
    }

    setError(null);
    setStep('adding');
    setProgress({ current: 0, total: pending.length });

    let added = 0;
    for (const t of pending) {
      setProgress({ current: added + 1, total: pending.length });
      let geo: Awaited<ReturnType<typeof geocodeGuidePlace>> = null;
      const query = (t.place.searchQuery || `${t.place.title} ${dest}`).trim();
      try {
        geo = await geocodeGuidePlace(query);
      } catch {
        geo = null;
      }
      const addr = geo?.displayName
        ? geo.displayName
            .split(',')
            .slice(0, 3)
            .map((s) => s.trim())
            .filter(Boolean)
            .join(', ')
        : '';
      const ok = await api.addPlaceToTrip(trip.id, {
        day: t.day,
        time: t.place.time,
        title: t.place.title,
        category: t.place.category,
        lat: geo?.lat ?? 0,
        lng: geo?.lng ?? 0,
        addr,
        memo: t.place.memo,
        linkLabel: '',
        linkUrl: '',
      });
      if (!ok) {
        setProgress(null);
        setStep('preview');
        setError({
          code: 'ADD_FAILED',
          message:
            added > 0
              ? `${added}곳은 일정에 추가됐어요. 나머지는 저장하지 못했으니, 다시 눌러 이어서 추가해 주세요.`
              : '일정에 추가하지 못했어요. 잠시 후 다시 시도해 주세요.',
        });
        if (added > 0) onAdded({ addedCount: added });
        return;
      }
      doneKeysRef.current.add(keyOf(t));
      added++;
    }

    setProgress(null);
    push(`✨ AI 추천 ${selectedDays.length}일 · ${added}곳을 일정에 추가했어요.`, 'ok');
    onAdded({ addedCount: added });
    onClose();
  };

  // ── 푸터 ──────────────────────────────────────────────────────
  const footer = (() => {
    if (step === 'loading') {
      return (
        <>
          <button type="button" className="btn btn-ghost" onClick={requestClose}>
            취소
          </button>
          <button type="button" className="btn btn-primary" disabled>
            <span className="spinner spinner-xs" aria-hidden="true" /> 추천 중…
          </button>
        </>
      );
    }
    if (step === 'adding') {
      return (
        <button type="button" className="btn btn-primary" disabled>
          <span className="spinner spinner-xs" aria-hidden="true" /> 좌표 찾는 중{' '}
          {progress ? `${progress.current}/${progress.total}` : '…'}…
        </button>
      );
    }
    if (step === 'preview' && plan) {
      return (
        <>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => void runRecommend()}
            disabled={busy}
          >
            다시 추천
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void handleAdd()}
            disabled={selectedPlaceCount === 0}
          >
            ＋ 선택한 {selectedDays.length}일 일정에 추가
          </button>
        </>
      );
    }
    return (
      <>
        <button type="button" className="btn btn-ghost" onClick={requestClose}>
          취소
        </button>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => void runRecommend()}
          disabled={!dest || tooLong}
        >
          ✨ 추천 받기
        </button>
      </>
    );
  })();

  return (
    <Modal
      title="✨ AI 일정 추천"
      subtitle={`${trip.title}${periodText ? ` · ${periodText}` : ''} · ${nights}`}
      onClose={requestClose}
      wide={step === 'preview' || step === 'adding'}
      footer={footer}
    >
      {/* ── 1단계: 조건 입력 ─────────────────────────────── */}
      {(step === 'form' || step === 'loading') && (
        <div className="ai-plan-form">
          {step === 'loading' ? (
            <div className="ai-loading" role="status" aria-live="polite">
              <span className="spinner" aria-hidden="true" />
              <strong>Gemini가 동선을 짜고 있어요…</strong>
              <p>
                {dest} {numDays}일 코스를 살펴보고 있어요. 하루 3~5곳을 동선에 맞게 배치하는
                데 10~20초 정도 걸려요.
              </p>
            </div>
          ) : (
            <>
              <div className="ai-trip-box">
                <div className="ai-trip-row">
                  <span className="ai-trip-label">목적지</span>
                  {trip.dest ? (
                    <strong className="ai-trip-dest">📍 {trip.dest}</strong>
                  ) : (
                    <input
                      className="ai-dest-input"
                      value={destInput}
                      onChange={(e) => setDestInput(e.target.value)}
                      placeholder="예: 오사카, 제주"
                      aria-label="목적지"
                      maxLength={60}
                    />
                  )}
                </div>
                <div className="ai-trip-row">
                  <span className="ai-trip-label">기간</span>
                  <span className="ai-trip-period">
                    {periodText ? `${periodText} · ` : ''}
                    {nights}
                  </span>
                </div>
                {trip.dest && (
                  <p className="ai-trip-hint">목적지·기간은 여행 정보(✏️)에서 바꿀 수 있어요.</p>
                )}
              </div>

              <section className="ai-section">
                <h4 className="ai-label">여행 스타일 <small>여러 개 선택할 수 있어요</small></h4>
                <div className="ai-chips" role="group" aria-label="여행 스타일">
                  {STYLE_OPTIONS.map((s) => {
                    const on = styles.includes(s);
                    return (
                      <button
                        key={s}
                        type="button"
                        className={`ai-chip${on ? ' on' : ''}`}
                        aria-pressed={on}
                        onClick={() => toggleStyle(s)}
                      >
                        {s}
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="ai-section">
                <h4 className="ai-label">위시리스트</h4>
                <label className={`ai-check${wishPlaces.length === 0 ? ' disabled' : ''}`}>
                  <input
                    type="checkbox"
                    checked={includeWish && wishPlaces.length > 0}
                    disabled={wishPlaces.length === 0}
                    onChange={(e) => setIncludeWish(e.target.checked)}
                  />
                  <span>
                    <b>♥ 위시리스트(day: 0) 포함</b>{' '}
                    <small>· 현재 {wishPlaces.length}개</small>
                  </span>
                </label>
                {wishPlaces.length === 0 ? (
                  <p className="ai-help">위시 탭에 담아 둔 장소가 있으면 함께 동선에 넣어 드려요.</p>
                ) : (
                  includeWish && (
                    <p className="ai-wish-titles">
                      {wishPlaces.slice(0, 8).map((p) => p.title).join(', ')}
                      {wishPlaces.length > 8 ? ` 외 ${wishPlaces.length - 8}곳` : ''}
                    </p>
                  )
                )}
              </section>

              <section className="ai-section">
                <h4 className="ai-label">
                  추가 요청사항 <small>선택 · 최대 {MAX_NOTE}자</small>
                </h4>
                <textarea
                  className="ai-note"
                  value={note}
                  onChange={(e) => setNote(e.target.value.slice(0, MAX_NOTE))}
                  rows={2}
                  maxLength={MAX_NOTE}
                  placeholder="예) 부모님과 함께, 비 오는 날 실내 위주"
                  aria-label="추가 요청사항"
                />
                <span className="ai-counter" aria-hidden="true">
                  {note.length}/{MAX_NOTE}
                </span>
              </section>

              {error && error.code === 'AI_NOT_CONFIGURED' && (
                <div className="ai-config-box" role="alert">
                  <strong>아직 AI 추천 서버 키가 설정되지 않았어요</strong>
                  <p>
                    {error.message} Vercel 환경변수 <code>GEMINI_API_KEY</code>에 무료 키를
                    등록하면 바로 사용할 수 있어요!
                  </p>
                  <a href={API_KEY_URL} target="_blank" rel="noopener noreferrer">
                    🔑 Google AI Studio에서 무료 Gemini API 키 발급받기 ↗
                  </a>
                </div>
              )}
              {error && error.code !== 'AI_NOT_CONFIGURED' && (
                <div className="ai-error-box" role="alert">
                  <strong>추천을 받지 못했어요</strong>
                  <p>{error.message}</p>
                </div>
              )}
              {tooLong && (
                <div className="ai-error-box" role="alert">
                  <strong>기간이 너무 길어요</strong>
                  <p>
                    AI 추천은 1~{MAX_DAYS}일 여행까지 지원해요. 여행 기간을 조정해 주세요.
                  </p>
                </div>
              )}

              <p className="ai-foot-note">
                Gemini 무료 API로 만든 제안이에요. 실제 영업시간·예약 상황과 다를 수 있으니
                추가한 뒤 한 번 더 확인해 주세요. 장소는 기존 일정 뒤에 이어 붙어요.
              </p>
            </>
          )}
        </div>
      )}

      {/* ── 2단계: 미리보기 & 반영 ───────────────────────── */}
      {(step === 'preview' || step === 'adding') && plan && (
        <div className="ai-preview">
          <div className="ai-preview-head">
            <p className="ai-summary">
              <span aria-hidden="true">✨</span> {plan.summary || `${numDays}일 추천 코스`}
            </p>
            <button
              type="button"
              className="btn btn-ghost btn-sm ai-back-btn"
              onClick={() => {
                setStep('form');
                setError(null);
              }}
              disabled={busy}
            >
              ← 조건 바꾸기
            </button>
          </div>
          <p className="ai-preview-note">
            추가할 DAY를 고르세요. 고른 날의 장소들이 기존 일정 뒤에 이어 붙고, 지도 번호 핀도
            함께 늘어나요.
          </p>

          {step === 'adding' && progress && (
            <div className="ai-progress" role="status" aria-live="polite">
              <span className="spinner spinner-xs" aria-hidden="true" />
              <span>
                좌표 찾는 중 {progress.current}/{progress.total}… 일정에 추가하고 있어요
              </span>
            </div>
          )}

          {error && (
            <div className="ai-error-box" role="alert">
              <strong>추가하지 못했어요</strong>
              <p>{error.message}</p>
            </div>
          )}

          <div className="ai-days">
            {plan.days.map((d) => {
              const meta = daysMeta.find((m) => m.day === d.day);
              const on = !!checked[d.day];
              return (
                <section key={d.day} className={`ai-day${on ? ' on' : ''}`}>
                  <label className="ai-day-head">
                    <input
                      type="checkbox"
                      checked={on}
                      disabled={step === 'adding'}
                      onChange={(e) =>
                        setChecked((prev) => ({ ...prev, [d.day]: e.target.checked }))
                      }
                    />
                    <span className="ai-day-badge">DAY {d.day}</span>
                    {meta && (
                      <span className="ai-day-date">
                        {meta.md} ({meta.dow})
                      </span>
                    )}
                    <span className="ai-day-count">{d.places.length}곳</span>
                  </label>
                  {d.theme && <p className="ai-day-theme">🎯 {d.theme}</p>}
                  <ul className="ai-places">
                    {d.places.map((p, i) => {
                      const cat = CATS[p.category] ?? CATS.sight;
                      return (
                        <li key={`${d.day}-${i}-${p.title}`} className="ai-place">
                          <div className="ai-place-top">
                            <span className="ai-time">{p.time || '시간 미정'}</span>
                            <span
                              className="ai-cat"
                              style={{
                                color: cat.color,
                                background: cat.soft,
                                borderColor: cat.border,
                              }}
                            >
                              {cat.emoji} {cat.name}
                            </span>
                          </div>
                          <h4>{p.title}</h4>
                          {p.memo && <p className="ai-memo">{p.memo}</p>}
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </div>
        </div>
      )}
    </Modal>
  );
}
