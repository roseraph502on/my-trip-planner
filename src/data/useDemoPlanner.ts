import { useCallback, useMemo, useRef, useState } from 'react';
import { BUDGET_COLORS } from '../constants';
import { buildSampleBundle } from '../sampleTrip';
import type {
  BudgetItem,
  BudgetItemInput,
  ChecklistItem,
  ChecklistItemInput,
  Place,
  PlaceInput,
  PushToast,
  SessionUser,
  Trip,
  TripBundle,
  TripInput,
} from '../types';
import { generateInviteCode, newId } from '../utils/geo';
import { bundleFromParts, memberFromUser, sortPlaces, type JoinResult, type PlannerApi } from './plannerApi';

const DEMO_KEY = 'my-trip-demo-v1';
const DEMO_SAMPLE_ID = 'demo-sample-trip';

export const DEMO_USER: SessionUser = {
  uid: 'demo-user',
  name: '데모 체험',
  email: '',
  photoURL: '',
};

interface Stored {
  version: 1;
  trips: TripBundle[];
}

function loadInitial(): { trips: TripBundle[]; firstSelected: string | null } {
  try {
    const raw = localStorage.getItem(DEMO_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Stored;
      if (parsed && Array.isArray(parsed.trips) && parsed.trips.length > 0) {
        const trips: TripBundle[] = parsed.trips
          .filter((b) => b && b.trip && Array.isArray(b.places))
          .map((b) =>
            bundleFromParts(
              b.trip,
              b.places,
              Array.isArray(b.budgetItems) ? b.budgetItems : [],
              Array.isArray(b.checklist) ? b.checklist : [],
            ),
          );
        if (trips.length > 0) return { trips, firstSelected: null };
      }
    }
  } catch {
    // 손상된 저장값은 새 샘플로 대체
  }
  const now = Date.now();
  const sample = buildSampleBundle({
    tripId: DEMO_SAMPLE_ID,
    ownerUid: DEMO_USER.uid,
    member: memberFromUser(DEMO_USER, now),
    inviteCode: generateInviteCode(),
    now,
  });
  // 선택된 여행은 이제 URL(/trips/{id})이 결정한다 — 첫 화면(/)은 여행 목록.
  return { trips: [sample], firstSelected: null };
}

/** 로그인 없이 체험하는 데모 모드 — localStorage 에 저장 */
export function useDemoPlanner(push: PushToast): PlannerApi {
  const initialRef = useRef<{ trips: TripBundle[]; firstSelected: string | null } | null>(null);
  if (!initialRef.current) initialRef.current = loadInitial();

  const [trips, setTrips] = useState<TripBundle[]>(initialRef.current.trips);
  const [selectedTripId, setSelectedTripId] = useState<string | null>(initialRef.current.firstSelected);
  const tripsRef = useRef(trips);

  const commit = useCallback((next: TripBundle[]) => {
    tripsRef.current = next;
    setTrips(next);
    try {
      localStorage.setItem(DEMO_KEY, JSON.stringify({ version: 1, trips: next } satisfies Stored));
    } catch {
      // 저장 공간 부족/시크릿 모드 무시
    }
  }, []);

  const mutate = useCallback(
    (tripId: string, fn: (b: TripBundle) => TripBundle) => {
      const next = tripsRef.current.map((b) => (b.trip.id === tripId ? fn(b) : b));
      commit(next);
    },
    [commit],
  );

  const bundle = useMemo(
    () => trips.find((b) => b.trip.id === selectedTripId) ?? null,
    [trips, selectedTripId],
  );
  const bundleRef = useRef<TripBundle | null>(bundle);
  bundleRef.current = bundle;

  const openTrip = useCallback((tripId: string | null) => {
    setSelectedTripId(tripId);
  }, []);

  const createTrip = useCallback(
    async (input: TripInput): Promise<string | null> => {
      const id = newId('trip');
      const now = Date.now();
      const uid = DEMO_USER.uid;
      const trip: Trip = {
        id,
        title: input.title,
        origin: input.origin,
        dest: input.dest,
        startDate: input.startDate,
        endDate: input.endDate,
        budget: input.budget,
        budgetNotes: [],
        dayTitles: {},
        ownerUid: uid,
        members: { [uid]: memberFromUser(DEMO_USER, now) },
        memberUids: [uid],
        inviteCode: generateInviteCode(),
        createdAt: now,
        updatedAt: now,
      };
      commit([...tripsRef.current, { trip, places: [], budgetItems: [], checklist: [] }]);
      setSelectedTripId(id);
      push('새 여행을 만들었어요.', 'ok');
      return id;
    },
    [commit, push],
  );

  const updateTrip = useCallback(
    async (tripId: string, input: TripInput): Promise<boolean> => {
      mutate(tripId, (b) => ({
        ...b,
        trip: { ...b.trip, ...input, updatedAt: Date.now() },
      }));
      push('여행 정보를 저장했어요.', 'ok');
      return true;
    },
    [mutate, push],
  );

  const deleteTrip = useCallback(
    async (tripId: string) => {
      commit(tripsRef.current.filter((b) => b.trip.id !== tripId));
      setSelectedTripId((cur) => (cur === tripId ? null : cur));
      push('여행을 삭제했어요.', 'ok');
    },
    [commit, push],
  );

  const addSampleTrip = useCallback(async (): Promise<string | null> => {
    const id = newId('trip');
    const now = Date.now();
    const sample = buildSampleBundle({
      tripId: id,
      ownerUid: DEMO_USER.uid,
      member: memberFromUser(DEMO_USER, now),
      inviteCode: generateInviteCode(),
      now,
    });
    // 장소 id 가 다른 여행과 겹치지 않도록 여행별 접두사 부여
    const suffix = id.slice(-6);
    sample.places = sample.places.map((p) => ({ ...p, id: `${p.id}-${suffix}` }));
    sample.budgetItems = sample.budgetItems.map((b) => ({ ...b, id: `${b.id}-${suffix}` }));
    sample.checklist = sample.checklist.map((c) => ({ ...c, id: `${c.id}-${suffix}` }));
    commit([...tripsRef.current, sample]);
    setSelectedTripId(id);
    push('기본 일정을 불러왔어요.', 'ok');
    return id;
  }, [commit, push]);

  const joinTripByCode = useCallback(async (_code: string): Promise<JoinResult> => {
    return {
      ok: false,
      error: '데모 체험에서는 친구 초대 참여를 사용할 수 없어요. Google 로그인 후 초대 링크를 열어 주세요.',
    };
  }, []);

  const rotateInviteCode = useCallback(async (): Promise<string | null> => {
    const b = bundleRef.current;
    if (!b) return null;
    const code = generateInviteCode();
    mutate(b.trip.id, (cur) => ({
      ...cur,
      trip: { ...cur.trip, inviteCode: code, updatedAt: Date.now() },
    }));
    push('새 초대 코드를 만들었어요. (데모에서는 체험용 코드예요)', 'ok');
    return code;
  }, [mutate, push]);

  // ── 장소 ────────────────────────────────────────────────
  const addPlace = useCallback(
    async (input: PlaceInput): Promise<boolean> => {
      const b = bundleRef.current;
      if (!b) return false;
      const now = Date.now();
      const maxOrder = Math.max(-1, ...b.places.filter((p) => p.day === input.day).map((p) => p.order));
      const place: Place = { ...input, id: newId('place'), order: maxOrder + 1, createdAt: now, updatedAt: now };
      mutate(b.trip.id, (cur) => ({ ...cur, places: sortPlaces([...cur.places, place]) }));
      push('장소를 추가했어요.', 'ok');
      return true;
    },
    [mutate, push],
  );

  /** 가이드에서 담기 — 선택된 여행과 상관없이 tripId 여행에 장소를 추가한다. */
  const addPlaceToTrip = useCallback(
    async (tripId: string, input: PlaceInput): Promise<boolean> => {
      const b = tripsRef.current.find((x) => x.trip.id === tripId);
      if (!b) return false;
      const now = Date.now();
      const maxOrder = Math.max(-1, ...b.places.filter((p) => p.day === input.day).map((p) => p.order));
      const place: Place = { ...input, id: newId('place'), order: maxOrder + 1, createdAt: now, updatedAt: now };
      mutate(tripId, (cur) => ({ ...cur, places: sortPlaces([...cur.places, place]) }));
      return true;
    },
    [mutate],
  );

  const updatePlace = useCallback(
    async (id: string, input: PlaceInput, opts?: { silent?: boolean }): Promise<boolean> => {
      const b = bundleRef.current;
      if (!b) return false;
      const now = Date.now();
      const target = b.places.find((p) => p.id === id);
      let order = target?.order ?? 0;
      if (target && target.day !== input.day) {
        const maxOrder = Math.max(
          -1,
          ...b.places.filter((p) => p.day === input.day && p.id !== id).map((p) => p.order),
        );
        order = maxOrder + 1;
      }
      mutate(b.trip.id, (cur) => ({
        ...cur,
        places: sortPlaces(
          cur.places.map((p) => (p.id === id ? { ...p, ...input, order, updatedAt: now } : p)),
        ),
      }));
      if (!opts?.silent) push('장소를 수정했어요.', 'ok');
      return true;
    },
    [mutate, push],
  );

  const deletePlace = useCallback(
    async (id: string) => {
      const b = bundleRef.current;
      if (!b) return;
      mutate(b.trip.id, (cur) => ({ ...cur, places: cur.places.filter((p) => p.id !== id) }));
      push('장소를 삭제했어요.', 'ok');
    },
    [mutate, push],
  );

  const movePlace = useCallback(async (id: string, dir: -1 | 1) => {
    const b = bundleRef.current;
    if (!b) return;
    const target = b.places.find((p) => p.id === id);
    if (!target) return;
    const dayPlaces = b.places.filter((p) => p.day === target.day);
    const idx = dayPlaces.findIndex((p) => p.id === id);
    const swapIdx = idx + dir;
    if (idx < 0 || swapIdx < 0 || swapIdx >= dayPlaces.length) return;
    const reordered = [...dayPlaces];
    [reordered[idx], reordered[swapIdx]] = [reordered[swapIdx], reordered[idx]];
    const orderMap = new Map(reordered.map((p, i) => [p.id, i]));
    const now = Date.now();
    mutate(b.trip.id, (cur) => ({
      ...cur,
      places: sortPlaces(
        cur.places.map((p) =>
          orderMap.has(p.id) ? { ...p, order: orderMap.get(p.id) as number, updatedAt: now } : p,
        ),
      ),
    }));
  }, [mutate]);

  // ── 예산 ────────────────────────────────────────────────
  const addBudgetItem = useCallback(
    async (input: BudgetItemInput): Promise<boolean> => {
      const b = bundleRef.current;
      if (!b) return false;
      const maxOrder = Math.max(-1, ...b.budgetItems.map((x) => x.order));
      const color = input.color || BUDGET_COLORS[b.budgetItems.length % BUDGET_COLORS.length];
      const item: BudgetItem = { ...input, color, id: newId('budget'), order: maxOrder + 1 };
      mutate(b.trip.id, (cur) => ({ ...cur, budgetItems: [...cur.budgetItems, item] }));
      push('예산 항목을 추가했어요.', 'ok');
      return true;
    },
    [mutate, push],
  );

  const updateBudgetItem = useCallback(
    async (id: string, input: BudgetItemInput): Promise<boolean> => {
      const b = bundleRef.current;
      if (!b) return false;
      mutate(b.trip.id, (cur) => ({
        ...cur,
        budgetItems: cur.budgetItems.map((x) => (x.id === id ? { ...x, ...input } : x)),
      }));
      push('예산 항목을 수정했어요.', 'ok');
      return true;
    },
    [mutate, push],
  );

  const deleteBudgetItem = useCallback(
    async (id: string) => {
      const b = bundleRef.current;
      if (!b) return;
      mutate(b.trip.id, (cur) => ({ ...cur, budgetItems: cur.budgetItems.filter((x) => x.id !== id) }));
      push('예산 항목을 삭제했어요.', 'ok');
    },
    [mutate, push],
  );

  const updateBudgetNotes = useCallback(
    async (notes: string[]) => {
      const b = bundleRef.current;
      if (!b) return;
      mutate(b.trip.id, (cur) => ({
        ...cur,
        trip: { ...cur.trip, budgetNotes: notes, updatedAt: Date.now() },
      }));
    },
    [mutate],
  );

  // ── 체크리스트 ──────────────────────────────────────────
  const addChecklistItem = useCallback(
    async (input: ChecklistItemInput): Promise<boolean> => {
      const b = bundleRef.current;
      if (!b) return false;
      const maxOrder = Math.max(-1, ...b.checklist.map((x) => x.order));
      const item: ChecklistItem = {
        ...input,
        id: newId('check'),
        done: false,
        order: maxOrder + 1,
        updatedAt: Date.now(),
      };
      mutate(b.trip.id, (cur) => ({ ...cur, checklist: [...cur.checklist, item] }));
      push('체크리스트 항목을 추가했어요.', 'ok');
      return true;
    },
    [mutate, push],
  );

  /** 가이드 체크리스트에서 담기 — 선택된 여행과 상관없이 tripId 여행에 추가한다. */
  const addChecklistToTrip = useCallback(
    async (tripId: string, input: ChecklistItemInput): Promise<boolean> => {
      const b = tripsRef.current.find((x) => x.trip.id === tripId);
      if (!b) return false;
      const maxOrder = Math.max(-1, ...b.checklist.map((x) => x.order));
      const item: ChecklistItem = {
        ...input,
        id: newId('check'),
        done: false,
        order: maxOrder + 1,
        updatedAt: Date.now(),
      };
      mutate(tripId, (cur) => ({ ...cur, checklist: [...cur.checklist, item] }));
      return true;
    },
    [mutate],
  );

  const updateChecklistItem = useCallback(
    async (id: string, input: ChecklistItemInput): Promise<boolean> => {
      const b = bundleRef.current;
      if (!b) return false;
      mutate(b.trip.id, (cur) => ({
        ...cur,
        checklist: cur.checklist.map((x) =>
          x.id === id ? { ...x, ...input, updatedAt: Date.now() } : x,
        ),
      }));
      return true;
    },
    [mutate],
  );

  const toggleChecklistItem = useCallback(
    async (id: string, done: boolean) => {
      const b = bundleRef.current;
      if (!b) return;
      mutate(b.trip.id, (cur) => ({
        ...cur,
        checklist: cur.checklist.map((x) =>
          x.id === id ? { ...x, done, updatedAt: Date.now() } : x,
        ),
      }));
    },
    [mutate],
  );

  const deleteChecklistItem = useCallback(
    async (id: string) => {
      const b = bundleRef.current;
      if (!b) return;
      mutate(b.trip.id, (cur) => ({ ...cur, checklist: cur.checklist.filter((x) => x.id !== id) }));
      push('체크리스트 항목을 삭제했어요.', 'ok');
    },
    [mutate, push],
  );

  return {
    mode: 'demo',
    user: DEMO_USER,
    trips: trips.map((b) => b.trip),
    tripsLoading: false,
    tripsError: '',
    selectedTripId,
    openTrip,
    bundle,
    bundleLoading: false,
    bundleError: '',
    createTrip,
    updateTrip,
    deleteTrip,
    addSampleTrip,
    joinTripByCode,
    rotateInviteCode,
    addPlace,
    addPlaceToTrip,
    updatePlace,
    deletePlace,
    movePlace,
    addBudgetItem,
    updateBudgetItem,
    deleteBudgetItem,
    updateBudgetNotes,
    addChecklistItem,
    addChecklistToTrip,
    updateChecklistItem,
    toggleChecklistItem,
    deleteChecklistItem,
  };
}

// 데모 저장값 초기화용(테스트/디버그)
export function clearDemoStorage(): void {
  try {
    localStorage.removeItem(DEMO_KEY);
  } catch {
    // ignore
  }
}
