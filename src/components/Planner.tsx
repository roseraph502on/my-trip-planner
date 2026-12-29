import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { BUDGET_COLORS, CATEGORY_KEYS, CATS, type DayKey, type ViewKey } from '../constants';
import type { PlannerApi } from '../data/plannerApi';
import { matchGuideCities, shortCityName } from '../data/travelGuide';
import type {
  BudgetItem,
  ChecklistItem,
  MemberInfo,
  Place,
  PlaceInput,
  TripBundle,
} from '../types';
import { buildDaysMeta, dateRangeText, nightsText } from '../utils/date';
import { gmapDir, gmapSearch } from '../utils/geo';
import {
  backOrReplace,
  isHomePath,
  pushRoute,
  replaceRoute,
  useRoute,
} from '../utils/router';
import AiPlanDialog from './AiPlanDialog';
import Avatar from './Avatar';
import BudgetItemDialog from './BudgetItemDialog';
import BudgetView from './BudgetView';
import ChecklistItemDialog from './ChecklistItemDialog';
import ChecklistView from './ChecklistView';
import ConfirmDialog from './ConfirmDialog';
import InviteDialog from './InviteDialog';
import ItineraryView from './ItineraryView';
import MapView, { type ActivePlace } from './MapView';
import PlaceDialog from './PlaceDialog';
import { useToast } from './Toast';
import TripDialog from './TripDialog';
import TripListView from './TripListView';
import WishlistView from './WishlistView';

interface PlannerProps {
  api: PlannerApi;
  /** 현재 URL `/trips/{tripId}` 의 여행 ID — null 이면 여행 목록 화면 */
  activeTripId: string | null;
  headerRight?: ReactNode;
  listBack?: { label: string; onClick: () => void };
  /** 여행 목록 헤더의 화면 전환 탭 (내 여행 ↔ 🌍 여행 가이드) */
  topNav?: ReactNode;
}

/** 여행 상세 → 여행 목록: 직전 화면이 홈이면 뒤로가기, 아니면 홈으로 교체 */
function backToTripList(): void {
  backOrReplace({ name: 'home' }, isHomePath);
}

/** 여행 목록(선택된 여행 없음) ↔ 여행 상세 화면 전환 */
export default function Planner({ api, activeTripId, headerRight, listBack, topNav }: PlannerProps) {
  if (!activeTripId) {
    return (
      <TripListView
        api={api}
        headerRight={headerRight}
        listBack={listBack}
        topNav={topNav}
      />
    );
  }
  return (
    <TripDetail
      key={activeTripId}
      tripId={activeTripId}
      api={api}
      headerRight={headerRight}
      topNav={topNav}
    />
  );
}

function TripDetail({
  tripId,
  api,
  headerRight,
  topNav,
}: {
  tripId: string;
  api: PlannerApi;
  headerRight?: ReactNode;
  topNav?: ReactNode;
}) {
  const topbar = (
    <header className="appbar planner-topbar">
      <div className="appbar-left">
        <button
          type="button"
          className="btn btn-ghost btn-sm trip-back-btn"
          onClick={backToTripList}
          title="여행 목록"
          aria-label="여행 목록"
        >
          <span aria-hidden="true">←</span>
        </button>
        {topNav && <span className="detail-topnav">{topNav}</span>}
      </div>
      <div className="appbar-right">{headerRight}</div>
    </header>
  );

  const bundle =
    api.selectedTripId === tripId && api.bundle && api.bundle.trip.id === tripId
      ? api.bundle
      : null;

  if (!bundle) {
    if (api.selectedTripId === tripId && api.bundleError) {
      return (
        <div className="page">
          {topbar}
          <main className="trips-main">
            <div className="error-box" role="alert">
              <strong>여행을 열 수 없어요.</strong>
              <p>{api.bundleError}</p>
              <button type="button" className="btn btn-primary" onClick={backToTripList}>
                ← 여행 목록으로
              </button>
            </div>
          </main>
        </div>
      );
    }
    return (
      <div className="page">
        {topbar}
        <main className="trips-main">
          <div className="loading-box">
            <span className="spinner" aria-hidden="true" /> 여행을 불러오는 중…
          </div>
        </main>
      </div>
    );
  }

  return (
    <TripWorkspace
      api={api}
      bundle={bundle}
      headerRight={headerRight}
      topNav={topNav}
    />
  );
}

type DialogState =
  | { kind: 'none' }
  | { kind: 'trip-edit' }
  | { kind: 'place'; mode: 'create'; day: number }
  | { kind: 'place'; mode: 'edit'; place: Place }
  | { kind: 'invite' }
  | { kind: 'budget'; mode: 'create' }
  | { kind: 'budget'; mode: 'edit'; item: BudgetItem }
  | { kind: 'checklist'; mode: 'create' }
  | { kind: 'checklist'; mode: 'edit'; item: ChecklistItem }
  | { kind: 'ai-plan' }
  | { kind: 'confirm-delete-place'; place: Place }
  | { kind: 'confirm-delete-budget'; item: BudgetItem }
  | { kind: 'confirm-delete-checklist'; item: ChecklistItem };

/** 여행 상세 탭 순서 — 위시(day: 0)가 맨 왼쪽 첫 탭, 기본 선택은 일정 */
const VIEW_TABS: Array<{ key: ViewKey; label: string }> = [
  { key: 'wish', label: '위시' },
  { key: 'itinerary', label: '일정' },
  { key: 'budget', label: '예산' },
  { key: 'checklist', label: '체크리스트' },
];

function toPlaceInput(p: Place, day: number): PlaceInput {
  return {
    day,
    time: p.time,
    title: p.title,
    category: p.category,
    lat: p.lat,
    lng: p.lng,
    addr: p.addr,
    memo: p.memo,
    linkLabel: p.linkLabel,
    linkUrl: p.linkUrl,
  };
}

function TripWorkspace({
  api,
  bundle,
  headerRight,
  topNav,
}: {
  api: PlannerApi;
  bundle: TripBundle;
  headerRight?: ReactNode;
  topNav?: ReactNode;
}) {
  const { trip, places, budgetItems, checklist } = bundle;
  const push = useToast();
  const route = useRoute();
  // 보기 탭은 URL 쿼리(`/trips/{id}?tab=wish|budget|checklist`)가 결정한다. 기본은 일정.
  const view: ViewKey = route.name === 'trip' && route.tab ? route.tab : 'itinerary';
  const guideMatches = useMemo(
    () => matchGuideCities(`${trip.dest} ${trip.title}`).slice(0, 2),
    [trip.dest, trip.title],
  );

  useEffect(() => {
    document.title = `${trip.title} — 나만의 트리플`;
  }, [trip.title]);

  // 여행 안의 보기 탭 전환은 히스토리를 늘리지 않고 URL만 교체한다.
  // (그래서 ‘← 여행 목록’ 뒤로가기가 여행 목록으로 곧장 이어지고, F5 새로고침에도 탭이 유지됨)
  const openTripTab = (key: ViewKey) => {
    replaceRoute({ name: 'trip', tripId: trip.id, tab: key === 'itinerary' ? null : key });
  };
  const resetTripTab = () => {
    if (route.name === 'trip' && route.tab) {
      replaceRoute({ name: 'trip', tripId: trip.id, tab: null });
    }
  };

  const [day, setDay] = useState<DayKey>('all');
  const [active, setActive] = useState<ActivePlace | null>(null);
  const [fitSignal, setFitSignal] = useState(0);
  const [dialog, setDialog] = useState<DialogState>({ kind: 'none' });
  const [confirmBusy, setConfirmBusy] = useState(false);
  const contentRef = useRef<HTMLElement | null>(null);
  const tabsWrapRef = useRef<HTMLDivElement | null>(null);
  const mapPaneRef = useRef<HTMLElement | null>(null);

  const daysMeta = useMemo(
    () => buildDaysMeta(trip.startDate, trip.endDate),
    [trip.startDate, trip.endDate],
  );
  const numDays = daysMeta.length;

  // day === 0 = 위시리스트(날짜 미정). DAY 1..N 일정·지도 핀·동선·거리 계산에서 완전히 분리한다.
  const wishPlaces = useMemo(() => places.filter((p) => p.day === 0), [places]);
  const schedulePlaces = useMemo(() => places.filter((p) => p.day >= 1), [places]);

  const extraPlaces = useMemo(
    () => schedulePlaces.filter((p) => p.day > numDays),
    [schedulePlaces, numDays],
  );
  const hasExtra = extraPlaces.length > 0;

  const activeDay: DayKey = useMemo(() => {
    if (day === 'all') return 'all';
    if (day === 'extra') return hasExtra ? 'extra' : 'all';
    return day >= 1 && day <= numDays ? day : 'all';
  }, [day, numDays, hasExtra]);

  const mapItems = useMemo(() => {
    if (activeDay === 'all') return schedulePlaces;
    if (activeDay === 'extra') return extraPlaces;
    return schedulePlaces.filter((p) => p.day === activeDay);
  }, [schedulePlaces, activeDay, extraPlaces]);

  const cta = useMemo(() => {
    if (view === 'wish') return null;
    if (mapItems.length === 0) return null;
    const href =
      mapItems.length === 1 ? gmapSearch(mapItems[0]) : gmapDir(mapItems);
    const label =
      activeDay === 'all'
        ? mapItems.length === 1
          ? '구글 지도로 열기'
          : '구글 지도로 전체 경로 열기'
        : activeDay === 'extra'
          ? '구글 지도로 기간 외 경로 열기'
          : mapItems.length === 1
            ? `구글 지도에서 DAY ${activeDay} 장소 열기`
            : `구글 지도로 DAY ${activeDay} 경로 열기`;
    return { href, label };
  }, [mapItems, activeDay, view]);

  const members = useMemo(() => {
    const list: Array<{ uid: string; info: MemberInfo }> = [];
    for (const uid of trip.memberUids) {
      const info = trip.members[uid];
      if (info) list.push({ uid, info });
    }
    return list;
  }, [trip.memberUids, trip.members]);

  // 선택된 장소가 삭제되면 하이라이트 해제
  useEffect(() => {
    if (active && !places.some((p) => p.id === active.id)) setActive(null);
  }, [places, active]);

  const scrollContentTop = useCallback(() => {
    contentRef.current?.scrollTo({ top: 0, behavior: 'auto' });
    if (window.innerWidth < 900) window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const selectDay = (key: DayKey) => {
    setDay(key);
    setActive(null);
    setFitSignal((s) => s + 1);
    scrollContentTop();
  };

  const selectView = (key: ViewKey) => {
    if (key !== view) openTripTab(key);
    if (key === 'wish' || view === 'wish') {
      setActive(null);
      setFitSignal((s) => s + 1);
    }
    scrollContentTop();
  };

  const handleCardClick = (p: Place) => {
    setActive({ id: p.id, source: 'card' });
    // 모바일: 지도가 화면 밖이면 탭 바로 아래로 지도를 끌어와 팝업을 보여 준다.
    if (window.innerWidth < 900) {
      const pane = mapPaneRef.current;
      if (pane) {
        const r = pane.getBoundingClientRect();
        if (r.top < 0 || r.bottom > window.innerHeight * 0.85) {
          const tabsH = tabsWrapRef.current?.offsetHeight ?? 0;
          const top = r.top + window.scrollY - tabsH;
          window.scrollTo({ top: Math.max(top, 0), behavior: 'smooth' });
        }
      }
    }
  };

  const handleMarkerSelect = (id: string) => {
    // 위시 탭의 ♥ 핀은 위시 탭에 머문 채 해당 위시 카드로 포커스한다.
    if (view !== 'wish' && view !== 'itinerary') resetTripTab();
    setActive({ id, source: 'marker' });
  };

  const handlePopupClosed = (id: string) => {
    setActive((prev) => (prev && prev.id === id ? null : prev));
  };

  const dayTabs: Array<{ key: DayKey; main: string; sub: string; aria: string }> = daysMeta.map(
    (d) => ({
      key: d.day as DayKey,
      main: `DAY ${d.day}`,
      sub: d.short,
      aria: `DAY ${d.day} (${d.short}) ${trip.dayTitles[String(d.day)] ?? ''}`.trim(),
    }),
  );
  if (hasExtra) {
    dayTabs.push({
      key: 'extra',
      main: '기간 외',
      sub: `${extraPlaces.length}곳`,
      aria: '여행 기간 외 장소',
    });
  }
  dayTabs.push({ key: 'all', main: '전체', sub: `${numDays}일`, aria: '전체 일정' });

  /** 위시(0) ↔ DAY 1..N 즉시 이동 */
  const movePlaceToDay = async (p: Place, targetDay: number) => {
    const ok = await api.updatePlace(p.id, toPlaceInput(p, targetDay), { silent: true });
    if (!ok) return;
    setActive(null);
    if (targetDay === 0) {
      push(`‘${p.title}’을(를) 위시로 뺐어요. ♥`, 'ok');
      return;
    }
    push(`‘${p.title}’을(를) DAY ${targetDay}로 옮겼어요.`, 'ok');
    setDay(targetDay);
    if (view !== 'itinerary') resetTripTab();
    setFitSignal((s) => s + 1);
    scrollContentTop();
  };

  const confirmDeletePlace = async (p: Place) => {
    setConfirmBusy(true);
    await api.deletePlace(p.id);
    setConfirmBusy(false);
    setActive((prev) => (prev && prev.id === p.id ? null : prev));
    setDialog({ kind: 'none' });
  };
  const confirmDeleteBudget = async (item: BudgetItem) => {
    setConfirmBusy(true);
    await api.deleteBudgetItem(item.id);
    setConfirmBusy(false);
    setDialog({ kind: 'none' });
  };
  const confirmDeleteChecklist = async (item: ChecklistItem) => {
    setConfirmBusy(true);
    await api.deleteChecklistItem(item.id);
    setConfirmBusy(false);
    setDialog({ kind: 'none' });
  };

  return (
    <div className="planner">
      <section className="panel" aria-label="일정 패널">
        <header className="appbar planner-topbar">
          <div className="appbar-left">
            <button
              type="button"
              className="btn btn-ghost btn-sm trip-back-btn"
              onClick={backToTripList}
              title="여행 목록"
              aria-label="여행 목록"
            >
              <span aria-hidden="true">←</span>
            </button>
            {topNav && <span className="detail-topnav">{topNav}</span>}
          </div>
          <div className="appbar-right">{headerRight}</div>
        </header>

        <header className="hero">
          <div className="hero-top">
            <div className="hero-titles">
              <p className="kicker">
                {dateRangeText(trip.startDate, trip.endDate)} · {nightsText(trip.startDate, trip.endDate)}
              </p>
              <h1>{trip.title}</h1>
            </div>
            <div className="hero-icon-actions">
              <button
                type="button"
                className="icon-btn hero-icon-btn"
                title="초대"
                aria-label="초대"
                onClick={() => setDialog({ kind: 'invite' })}
              >
                <span aria-hidden="true">🔗</span>
              </button>
              <button
                type="button"
                className="icon-btn hero-icon-btn"
                title="여행 정보 수정"
                aria-label="여행 정보 수정"
                onClick={() => setDialog({ kind: 'trip-edit' })}
              >
                <span aria-hidden="true">✏️</span>
              </button>
            </div>
          </div>

          <p className="sub">
            {trip.origin || '출발지 미정'}
            {trip.dest ? ` → ${trip.dest}` : ''}
          </p>

          <div className="hero-members" aria-label={`함께하는 사람 ${members.length}명`}>
            <div className="member-stack">
              {members.slice(0, 6).map((m) => (
                <Avatar
                  key={m.uid}
                  name={m.info.name}
                  photoURL={m.info.photoURL}
                  size={26}
                  title={`${m.info.name}${m.uid === trip.ownerUid ? ' (방장)' : ''}`}
                />
              ))}
              {members.length > 6 && <span className="avatar-more">+{members.length - 6}</span>}
            </div>
            <span className="hero-member-count">{members.length}명 함께</span>
          </div>

          {/* 매칭되는 도시 가이드가 있을 때만 렌더링 — 없으면 빈 줄/여백도 만들지 않는다 */}
          {guideMatches.length > 0 && (
            <div className="hero-guide-row">
              {guideMatches.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className="btn btn-sm btn-guide city-guide-btn"
                  onClick={() => pushRoute({ name: 'city', cityId: c.id, tab: 'spots' })}
                >
                  🌍 {shortCityName(c)} 가이드 보기
                </button>
              ))}
            </div>
          )}
        </header>

        <div className="tabs-wrap" ref={tabsWrapRef}>
          {view !== 'wish' && (
            <nav className="day-tabs" role="tablist" aria-label="일차 선택">
              {dayTabs.map((t) => {
                const on = activeDay === t.key;
                return (
                  <button
                    key={String(t.key)}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    aria-label={t.aria}
                    className={`day-tab${on ? ' on' : ''}`}
                    onClick={() => selectDay(t.key)}
                  >
                    <span className="dt-main">{t.main}</span>
                    <span className="dt-sub">{t.sub}</span>
                  </button>
                );
              })}
            </nav>
          )}
          <div className="view-tabs" role="tablist" aria-label="보기 전환">
            {VIEW_TABS.map((v) => (
              <button
                key={v.key}
                type="button"
                role="tab"
                aria-selected={view === v.key}
                className={view === v.key ? 'on' : ''}
                onClick={() => selectView(v.key)}
              >
                {v.label}
                {v.key === 'wish' && wishPlaces.length > 0 && (
                  <span className="vt-count">{wishPlaces.length}</span>
                )}
              </button>
            ))}
          </div>
        </div>

        <main className="content" ref={contentRef} id="content">
          {view === 'wish' && (
            <WishlistView
              places={wishPlaces}
              daysMeta={daysMeta}
              active={active}
              onCardClick={handleCardClick}
              onAddWish={() => setDialog({ kind: 'place', mode: 'create', day: 0 })}
              onEditPlace={(p) => setDialog({ kind: 'place', mode: 'edit', place: p })}
              onDeletePlace={(p) => setDialog({ kind: 'confirm-delete-place', place: p })}
              onMovePlace={(p, dir) => void api.movePlace(p.id, dir)}
              onMoveToDay={(p, d) => void movePlaceToDay(p, d)}
            />
          )}
          {view === 'itinerary' && (
            <>
              <div className="ai-plan-bar">
                <button
                  type="button"
                  className="btn btn-ai ai-plan-open"
                  onClick={() => setDialog({ kind: 'ai-plan' })}
                  title="AI 일정 추천"
                >
                  <span aria-hidden="true">✨</span> AI 일정 추천
                </button>
                <span className="ai-plan-hint">
                  여행 조건만 고르면 Gemini가 동선을 짜서 일정에 넣어 드려요
                </span>
              </div>
              <ItineraryView
                places={schedulePlaces}
                daysMeta={daysMeta}
                dayTitles={trip.dayTitles}
                activeDay={activeDay}
                active={active}
                onCardClick={handleCardClick}
                onAddPlace={(d) => setDialog({ kind: 'place', mode: 'create', day: d })}
                onEditPlace={(p) => setDialog({ kind: 'place', mode: 'edit', place: p })}
                onDeletePlace={(p) => setDialog({ kind: 'confirm-delete-place', place: p })}
                onMovePlace={(p, dir) => void api.movePlace(p.id, dir)}
                onMoveToWish={(p) => void movePlaceToDay(p, 0)}
              />
            </>
          )}
          {view === 'budget' && (
            <BudgetView
              trip={trip}
              items={budgetItems}
              onAdd={() => setDialog({ kind: 'budget', mode: 'create' })}
              onEdit={(item) => setDialog({ kind: 'budget', mode: 'edit', item })}
              onDelete={(item) => setDialog({ kind: 'confirm-delete-budget', item })}
              onNotesChange={(notes) => void api.updateBudgetNotes(notes)}
              onEditBudget={() => setDialog({ kind: 'trip-edit' })}
            />
          )}
          {view === 'checklist' && (
            <ChecklistView
              items={checklist}
              mode={api.mode}
              onToggle={(id, done) => void api.toggleChecklistItem(id, done)}
              onAdd={() => setDialog({ kind: 'checklist', mode: 'create' })}
              onEdit={(item) => setDialog({ kind: 'checklist', mode: 'edit', item })}
              onDelete={(item) => setDialog({ kind: 'confirm-delete-checklist', item })}
              onResetAll={() => {
                checklist
                  .filter((c) => c.done)
                  .forEach((c) => void api.toggleChecklistItem(c.id, false));
              }}
            />
          )}
        </main>
      </section>

      <section className="map-pane" aria-label="여행 지도" ref={mapPaneRef}>
        <MapView
          places={places}
          daysMeta={daysMeta}
          day={view === 'wish' ? 'wish' : activeDay}
          active={active}
          onMarkerSelect={handleMarkerSelect}
          onPopupClosed={handlePopupClosed}
          fitSignal={fitSignal}
        />
        <div className="legend" aria-hidden="true">
          {CATEGORY_KEYS.map((k) => (
            <span key={k} className="lg">
              <i style={{ background: CATS[k].color }} />
              {CATS[k].name}
            </span>
          ))}
        </div>
        <button
          type="button"
          className="fit-btn"
          title="줌 맞춤"
          aria-label="줌 맞춤"
          onClick={() => setFitSignal((s) => s + 1)}
        >
          <span aria-hidden="true">⤢</span> 줌 맞춤
        </button>
        {cta && (
          <div className="cta-bar">
            <a className="gmap-cta" href={cta.href} target="_blank" rel="noopener noreferrer">
              <span aria-hidden="true">🧭</span>
              <span>{cta.label}</span>
              <span className="arrow" aria-hidden="true">
                ↗
              </span>
            </a>
          </div>
        )}
      </section>

      {/* ── 다이얼로그 ─────────────────────────────────── */}
      {dialog.kind === 'ai-plan' && (
        <AiPlanDialog
          api={api}
          trip={trip}
          daysMeta={daysMeta}
          wishPlaces={wishPlaces}
          schedulePlaces={schedulePlaces}
          onClose={() => setDialog({ kind: 'none' })}
          onAdded={() => {
            setDay('all');
            setFitSignal((s) => s + 1);
            scrollContentTop();
          }}
        />
      )}
      {dialog.kind === 'trip-edit' && (
        <TripDialog
          mode="edit"
          initial={trip}
          onClose={() => setDialog({ kind: 'none' })}
          onSave={(input) => api.updateTrip(trip.id, input)}
        />
      )}
      {dialog.kind === 'invite' && (
        <InviteDialog
          trip={trip}
          myUid={api.user.uid}
          mode={api.mode}
          onRotate={api.rotateInviteCode}
          onClose={() => setDialog({ kind: 'none' })}
        />
      )}
      {dialog.kind === 'place' && dialog.mode === 'create' && (
        <PlaceDialog
          mode="create"
          daysMeta={daysMeta}
          defaultDay={dialog.day}
          onClose={() => setDialog({ kind: 'none' })}
          onSave={(input) => api.addPlace(input)}
        />
      )}
      {dialog.kind === 'place' && dialog.mode === 'edit' && (
        <PlaceDialog
          mode="edit"
          initial={dialog.place}
          daysMeta={daysMeta}
          defaultDay={dialog.place.day}
          onClose={() => setDialog({ kind: 'none' })}
          onSave={(input) => api.updatePlace(dialog.place.id, input)}
        />
      )}
      {dialog.kind === 'budget' && dialog.mode === 'create' && (
        <BudgetItemDialog
          mode="create"
          defaultColor={BUDGET_COLORS[budgetItems.length % BUDGET_COLORS.length]}
          onClose={() => setDialog({ kind: 'none' })}
          onSave={(input) => api.addBudgetItem(input)}
        />
      )}
      {dialog.kind === 'budget' && dialog.mode === 'edit' && (
        <BudgetItemDialog
          mode="edit"
          initial={dialog.item}
          defaultColor={dialog.item.color}
          onClose={() => setDialog({ kind: 'none' })}
          onSave={(input) => api.updateBudgetItem(dialog.item.id, input)}
        />
      )}
      {dialog.kind === 'checklist' && dialog.mode === 'create' && (
        <ChecklistItemDialog
          mode="create"
          onClose={() => setDialog({ kind: 'none' })}
          onSave={(input) => api.addChecklistItem(input)}
        />
      )}
      {dialog.kind === 'checklist' && dialog.mode === 'edit' && (
        <ChecklistItemDialog
          mode="edit"
          initial={dialog.item}
          onClose={() => setDialog({ kind: 'none' })}
          onSave={(input) => api.updateChecklistItem(dialog.item.id, input)}
        />
      )}
      {dialog.kind === 'confirm-delete-place' && (
        <ConfirmDialog
          title="장소를 삭제할까요?"
          message={
            dialog.place.day === 0
              ? `「${dialog.place.title}」을(를) 위시리스트에서 삭제해요. 되돌릴 수 없어요.`
              : `「${dialog.place.title}」을(를) 이 일정에서 삭제해요. 되돌릴 수 없어요.`
          }
          confirmLabel="장소 삭제"
          busy={confirmBusy}
          onConfirm={() => void confirmDeletePlace(dialog.place)}
          onCancel={() => setDialog({ kind: 'none' })}
        />
      )}
      {dialog.kind === 'confirm-delete-budget' && (
        <ConfirmDialog
          title="예산 항목을 삭제할까요?"
          message={`「${dialog.item.name}」(${dialog.item.amount.toLocaleString('ko-KR')}원) 항목을 삭제해요.`}
          confirmLabel="항목 삭제"
          busy={confirmBusy}
          onConfirm={() => void confirmDeleteBudget(dialog.item)}
          onCancel={() => setDialog({ kind: 'none' })}
        />
      )}
      {dialog.kind === 'confirm-delete-checklist' && (
        <ConfirmDialog
          title="체크리스트 항목을 삭제할까요?"
          message={`「${dialog.item.label}」 항목을 삭제해요.`}
          confirmLabel="항목 삭제"
          busy={confirmBusy}
          onConfirm={() => void confirmDeleteChecklist(dialog.item)}
          onCancel={() => setDialog({ kind: 'none' })}
        />
      )}
    </div>
  );
}
