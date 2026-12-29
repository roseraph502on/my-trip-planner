import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  addDoc,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, firestoreErrorMessage } from '../firebase';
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
import { generateInviteCode } from '../utils/geo';
import { bundleFromParts, memberFromUser, type JoinResult, type PlannerApi } from './plannerApi';
import {
  normalizeBudgetItem,
  normalizeChecklistItem,
  normalizePlace,
  normalizeTrip,
  withoutId,
} from './normalize';

interface Options {
  user: SessionUser;
  push: PushToast;
}

function errorCode(err: unknown): string {
  return typeof err === 'object' && err !== null && 'code' in err
    ? String((err as { code?: unknown }).code)
    : '';
}

/** Firebase Auth 사용자 ↔ Firestore 실시간 구독 기반 플래너 */
export function useFirebasePlanner({ user, push }: Options): PlannerApi {
  const uid = user.uid;

  // ── 내 여행 목록 (memberUids array-contains) ──────────────
  const [trips, setTrips] = useState<Trip[]>([]);
  const [tripsLoading, setTripsLoading] = useState(true);
  const [tripsError, setTripsError] = useState('');

  useEffect(() => {
    if (!db) return;
    setTripsLoading(true);
    const q = query(collection(db, 'trips'), where('memberUids', 'array-contains', uid));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) =>
          normalizeTrip(d.id, d.data() as Record<string, unknown>),
        );
        list.sort(
          (a, b) => (a.startDate || '').localeCompare(b.startDate || '') || b.updatedAt - a.updatedAt,
        );
        setTrips(list);
        setTripsError('');
        setTripsLoading(false);
      },
      (err) => {
        const msg = firestoreErrorMessage(err);
        setTripsError(msg);
        setTripsLoading(false);
        push(msg, 'error');
      },
    );
    return () => unsub();
  }, [uid, push]);

  const tripsRef = useRef(trips);
  useEffect(() => {
    tripsRef.current = trips;
  }, [trips]);

  // ── 선택한 여행의 실시간 번들 ─────────────────────────────
  const [selectedTripId, setSelectedTripId] = useState<string | null>(null);
  const [tripData, setTripData] = useState<Trip | null>(null);
  const [places, setPlaces] = useState<Place[]>([]);
  const [budgetItems, setBudgetItems] = useState<BudgetItem[]>([]);
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [bundleLoading, setBundleLoading] = useState(false);
  const [bundleError, setBundleError] = useState('');

  useEffect(() => {
    if (!db || !selectedTripId) {
      setTripData(null);
      setPlaces([]);
      setBudgetItems([]);
      setChecklist([]);
      setBundleLoading(false);
      setBundleError('');
      return;
    }
    setBundleLoading(true);
    setBundleError('');
    setTripData(null);
    setPlaces([]);
    setBudgetItems([]);
    setChecklist([]);

    let alive = true;
    const tripId = selectedTripId;

    const unsubTrip = onSnapshot(
      doc(db, 'trips', tripId),
      (snap) => {
        if (!alive) return;
        if (!snap.exists()) {
          setTripData(null);
          setBundleError('여행을 찾을 수 없어요. 삭제되었거나 접근 권한이 없어요.');
          setBundleLoading(false);
          return;
        }
        setTripData(normalizeTrip(snap.id, snap.data() as Record<string, unknown>));
        setBundleLoading(false);
      },
      (err) => {
        if (!alive) return;
        const msg = firestoreErrorMessage(err);
        setBundleError(msg);
        setBundleLoading(false);
        push(msg, 'error');
      },
    );

    const onSubError = (err: unknown) => {
      if (!alive) return;
      const msg = firestoreErrorMessage(err);
      setBundleError(msg);
      push(msg, 'error');
    };

    const unsubPlaces = onSnapshot(
      collection(db, 'trips', tripId, 'places'),
      (snap) => {
        if (!alive) return;
        setPlaces(snap.docs.map((d) => normalizePlace(d.id, d.data() as Record<string, unknown>)));
      },
      onSubError,
    );
    const unsubBudget = onSnapshot(
      collection(db, 'trips', tripId, 'budgetItems'),
      (snap) => {
        if (!alive) return;
        setBudgetItems(
          snap.docs.map((d) => normalizeBudgetItem(d.id, d.data() as Record<string, unknown>)),
        );
      },
      onSubError,
    );
    const unsubChecklist = onSnapshot(
      collection(db, 'trips', tripId, 'checklist'),
      (snap) => {
        if (!alive) return;
        setChecklist(
          snap.docs.map((d) => normalizeChecklistItem(d.id, d.data() as Record<string, unknown>)),
        );
      },
      onSubError,
    );

    return () => {
      alive = false;
      unsubTrip();
      unsubPlaces();
      unsubBudget();
      unsubChecklist();
    };
  }, [selectedTripId, push]);

  const bundle: TripBundle | null = useMemo(() => {
    if (!tripData) return null;
    return bundleFromParts(tripData, places, budgetItems, checklist);
  }, [tripData, places, budgetItems, checklist]);

  const bundleRef = useRef<TripBundle | null>(bundle);
  bundleRef.current = bundle;

  const openTrip = useCallback((tripId: string | null) => {
    setSelectedTripId(tripId);
  }, []);

  const handleErr = useCallback(
    (err: unknown) => {
      push(firestoreErrorMessage(err), 'error');
    },
    [push],
  );

  // ── 여행 CRUD ────────────────────────────────────────────
  const createTrip = useCallback(
    async (input: TripInput): Promise<string | null> => {
      if (!db) return null;
      try {
        const tripRef = doc(collection(db, 'trips'));
        const code = generateInviteCode();
        const now = Date.now();
        const batch = writeBatch(db);
        batch.set(tripRef, {
          title: input.title,
          origin: input.origin,
          dest: input.dest,
          startDate: input.startDate,
          endDate: input.endDate,
          budget: input.budget,
          budgetNotes: [] as string[],
          dayTitles: {} as Record<string, string>,
          ownerUid: uid,
          members: { [uid]: memberFromUser(user, now) },
          memberUids: [uid],
          inviteCode: code,
          createdAt: now,
          updatedAt: now,
        });
        batch.set(doc(db, 'inviteCodes', code), {
          tripId: tripRef.id,
          ownerUid: uid,
          createdAt: now,
        });
        await batch.commit();
        setSelectedTripId(tripRef.id);
        push('새 여행을 만들었어요.', 'ok');
        return tripRef.id;
      } catch (err) {
        handleErr(err);
        return null;
      }
    },
    [uid, user, push, handleErr],
  );

  const updateTrip = useCallback(
    async (tripId: string, input: TripInput): Promise<boolean> => {
      if (!db) return false;
      try {
        await updateDoc(doc(db, 'trips', tripId), {
          title: input.title,
          origin: input.origin,
          dest: input.dest,
          startDate: input.startDate,
          endDate: input.endDate,
          budget: input.budget,
          updatedAt: Date.now(),
        });
        push('여행 정보를 저장했어요.', 'ok');
        return true;
      } catch (err) {
        handleErr(err);
        return false;
      }
    },
    [push, handleErr],
  );

  const deleteTrip = useCallback(
    async (tripId: string) => {
      if (!db) return;
      try {
        const trip = tripsRef.current.find((t) => t.id === tripId);
        const [pSnap, bSnap, cSnap] = await Promise.all([
          getDocs(collection(db, 'trips', tripId, 'places')),
          getDocs(collection(db, 'trips', tripId, 'budgetItems')),
          getDocs(collection(db, 'trips', tripId, 'checklist')),
        ]);
        const batch = writeBatch(db);
        pSnap.docs.forEach((d) => batch.delete(d.ref));
        bSnap.docs.forEach((d) => batch.delete(d.ref));
        cSnap.docs.forEach((d) => batch.delete(d.ref));
        if (trip?.inviteCode) {
          const invRef = doc(db, 'inviteCodes', trip.inviteCode);
          const invSnap = await getDoc(invRef);
          if (invSnap.exists()) batch.delete(invRef);
        }
        batch.delete(doc(db, 'trips', tripId));
        await batch.commit();
        if (selectedTripId === tripId) setSelectedTripId(null);
        push('여행을 삭제했어요.', 'ok');
      } catch (err) {
        handleErr(err);
      }
    },
    [selectedTripId, push, handleErr],
  );

  const addSampleTrip = useCallback(async (): Promise<string | null> => {
    if (!db) return null;
    const fdb = db;
    try {
      const tripRef = doc(collection(fdb, 'trips'));
      const code = generateInviteCode();
      const now = Date.now();
      const sample = buildSampleBundle({
        tripId: tripRef.id,
        ownerUid: uid,
        member: memberFromUser(user, now),
        inviteCode: code,
        now,
      });

      // 1단계: 여행 문서 + 초대 코드 등록
      const batch1 = writeBatch(fdb);
      batch1.set(tripRef, withoutId(sample.trip));
      batch1.set(doc(fdb, 'inviteCodes', code), {
        tripId: tripRef.id,
        ownerUid: uid,
        createdAt: now,
      });
      await batch1.commit();

      // 2단계: 장소 17 · 예산 2 · 체크리스트 5
      const batch2 = writeBatch(fdb);
      sample.places.forEach((p) => {
        batch2.set(doc(fdb, 'trips', tripRef.id, 'places', p.id), withoutId(p));
      });
      sample.budgetItems.forEach((b) => {
        batch2.set(doc(fdb, 'trips', tripRef.id, 'budgetItems', b.id), withoutId(b));
      });
      sample.checklist.forEach((c) => {
        batch2.set(doc(fdb, 'trips', tripRef.id, 'checklist', c.id), withoutId(c));
      });
      await batch2.commit();

      setSelectedTripId(tripRef.id);
      push('기본 일정을 불러왔어요.', 'ok');
      return tripRef.id;
    } catch (err) {
      handleErr(err);
      return null;
    }
  }, [uid, user, push, handleErr]);

  // ── 초대 / 합류 ──────────────────────────────────────────
  const joinTripByCode = useCallback(
    async (codeRaw: string): Promise<JoinResult> => {
      if (!db) return { ok: false, error: 'Firebase에 연결할 수 없어요.' };
      const code = codeRaw.trim().toUpperCase();
      if (!code) return { ok: false, error: '초대 코드가 비어 있어요.' };
      try {
        const invSnap = await getDoc(doc(db, 'inviteCodes', code));
        if (!invSnap.exists()) {
          return { ok: false, error: '초대 링크가 만료되었거나 존재하지 않아요.' };
        }
        const tripId = String((invSnap.data() as { tripId?: unknown }).tripId || '');
        if (!tripId) return { ok: false, error: '초대 정보가 올바르지 않아요.' };

        if (tripsRef.current.some((t) => t.id === tripId)) {
          setSelectedTripId(tripId);
          return { ok: true, tripId };
        }

        const now = Date.now();
        const memberInfo = memberFromUser(user, now, code);
        try {
          // 자기 자신만 members/memberUids 에 추가 (규칙이 viaCode + inviteCodes 로 검증)
          await updateDoc(doc(db, 'trips', tripId), {
            [`members.${uid}`]: memberInfo,
            memberUids: arrayUnion(uid),
            updatedAt: now,
          });
        } catch (err) {
          // 이미 멤버가 되었거나(다른 탭) 초대 코드가 재발급되어 만료된 경우
          await new Promise((r) => setTimeout(r, 600));
          const check = await getDocs(
            query(collection(db, 'trips'), where('memberUids', 'array-contains', uid)),
          );
          if (check.docs.some((d) => d.id === tripId)) {
            setSelectedTripId(tripId);
            return { ok: true, tripId };
          }
          if (errorCode(err) === 'permission-denied') {
            return {
              ok: false,
              error: '초대 링크가 만료되었어요. 여행 멤버에게 새 초대 링크를 받아 주세요.',
            };
          }
          throw err;
        }
        setSelectedTripId(tripId);
        return { ok: true, tripId };
      } catch (err) {
        return { ok: false, error: firestoreErrorMessage(err) };
      }
    },
    [uid, user, push],
  );

  const rotateInviteCode = useCallback(async (): Promise<string | null> => {
    const b = bundleRef.current;
    if (!db || !b) return null;
    if (b.trip.ownerUid !== uid) {
      push('초대 코드는 방장만 새로 만들 수 있어요.', 'error');
      return null;
    }
    try {
      const oldCode = b.trip.inviteCode;
      const newCode = generateInviteCode();
      const now = Date.now();
      const batch = writeBatch(db);
      batch.set(doc(db, 'inviteCodes', newCode), {
        tripId: b.trip.id,
        ownerUid: uid,
        createdAt: now,
      });
      batch.update(doc(db, 'trips', b.trip.id), { inviteCode: newCode, updatedAt: now });
      await batch.commit();

      if (oldCode) {
        try {
          const oldRef = doc(db, 'inviteCodes', oldCode);
          const oldSnap = await getDoc(oldRef);
          if (oldSnap.exists()) await deleteDoc(oldRef);
        } catch {
          // 예전 코드 문서 정리가 실패해도 합류 규칙(viaCode == inviteCode)으로 사용 불가
        }
      }
      push('새 초대 코드를 만들었어요. 이전 링크는 더 이상 사용할 수 없어요.', 'ok');
      return newCode;
    } catch (err) {
      handleErr(err);
      return null;
    }
  }, [uid, push, handleErr]);

  // ── 장소 ────────────────────────────────────────────────
  const addPlace = useCallback(
    async (input: PlaceInput): Promise<boolean> => {
      const b = bundleRef.current;
      if (!db || !selectedTripId || !b) return false;
      try {
        const now = Date.now();
        const maxOrder = Math.max(
          -1,
          ...b.places.filter((p) => p.day === input.day).map((p) => p.order),
        );
        await addDoc(collection(db, 'trips', selectedTripId, 'places'), {
          ...input,
          order: maxOrder + 1,
          createdAt: now,
          updatedAt: now,
        });
        push('장소를 추가했어요.', 'ok');
        return true;
      } catch (err) {
        handleErr(err);
        return false;
      }
    },
    [selectedTripId, push, handleErr],
  );

  /** 가이드에서 담기 — 선택된 여행과 상관없이 tripId 여행의 places 에 추가한다. */
  const addPlaceToTrip = useCallback(
    async (tripId: string, input: PlaceInput): Promise<boolean> => {
      if (!db) return false;
      try {
        const existing = await getDocs(collection(db, 'trips', tripId, 'places'));
        const sameDay = existing.docs
          .map((d) => d.data() as { day?: unknown; order?: unknown })
          .filter((x) => x.day === input.day);
        const maxOrder = Math.max(
          -1,
          ...sameDay.map((x) => (typeof x.order === 'number' && Number.isFinite(x.order) ? x.order : 0)),
        );
        const now = Date.now();
        await addDoc(collection(db, 'trips', tripId, 'places'), {
          ...input,
          order: maxOrder + 1,
          createdAt: now,
          updatedAt: now,
        });
        return true;
      } catch (err) {
        handleErr(err);
        return false;
      }
    },
    [handleErr],
  );

  const updatePlace = useCallback(
    async (id: string, input: PlaceInput, opts?: { silent?: boolean }): Promise<boolean> => {
      const b = bundleRef.current;
      if (!db || !selectedTripId || !b) return false;
      try {
        const target = b.places.find((p) => p.id === id);
        let order = target?.order ?? 0;
        if (target && target.day !== input.day) {
          order =
            Math.max(
              -1,
              ...b.places.filter((p) => p.day === input.day && p.id !== id).map((p) => p.order),
            ) + 1;
        }
        await updateDoc(doc(db, 'trips', selectedTripId, 'places', id), {
          ...input,
          order,
          updatedAt: Date.now(),
        });
        if (!opts?.silent) push('장소를 수정했어요.', 'ok');
        return true;
      } catch (err) {
        handleErr(err);
        return false;
      }
    },
    [selectedTripId, push, handleErr],
  );

  const deletePlace = useCallback(
    async (id: string) => {
      if (!db || !selectedTripId) return;
      try {
        await deleteDoc(doc(db, 'trips', selectedTripId, 'places', id));
        push('장소를 삭제했어요.', 'ok');
      } catch (err) {
        handleErr(err);
      }
    },
    [selectedTripId, push, handleErr],
  );

  const movePlace = useCallback(
    async (id: string, dir: -1 | 1) => {
      const b = bundleRef.current;
      if (!db || !selectedTripId || !b) return;
      const target = b.places.find((p) => p.id === id);
      if (!target) return;
      const dayPlaces = b.places.filter((p) => p.day === target.day);
      const idx = dayPlaces.findIndex((p) => p.id === id);
      const swapIdx = idx + dir;
      if (idx < 0 || swapIdx < 0 || swapIdx >= dayPlaces.length) return;
      const reordered = [...dayPlaces];
      [reordered[idx], reordered[swapIdx]] = [reordered[swapIdx], reordered[idx]];
      try {
        const fdb = db;
        const now = Date.now();
        const batch = writeBatch(fdb);
        reordered.forEach((p, i) => {
          if (p.order !== i) {
            batch.update(doc(fdb, 'trips', selectedTripId, 'places', p.id), {
              order: i,
              updatedAt: now,
            });
          }
        });
        await batch.commit();
      } catch (err) {
        handleErr(err);
      }
    },
    [selectedTripId, handleErr],
  );

  // ── 예산 ────────────────────────────────────────────────
  const addBudgetItem = useCallback(
    async (input: BudgetItemInput): Promise<boolean> => {
      const b = bundleRef.current;
      if (!db || !selectedTripId || !b) return false;
      try {
        const maxOrder = Math.max(-1, ...b.budgetItems.map((x) => x.order));
        const color = input.color || BUDGET_COLORS[b.budgetItems.length % BUDGET_COLORS.length];
        await addDoc(collection(db, 'trips', selectedTripId, 'budgetItems'), {
          ...input,
          color,
          order: maxOrder + 1,
        });
        push('예산 항목을 추가했어요.', 'ok');
        return true;
      } catch (err) {
        handleErr(err);
        return false;
      }
    },
    [selectedTripId, push, handleErr],
  );

  const updateBudgetItem = useCallback(
    async (id: string, input: BudgetItemInput): Promise<boolean> => {
      if (!db || !selectedTripId) return false;
      try {
        await updateDoc(doc(db, 'trips', selectedTripId, 'budgetItems', id), { ...input });
        push('예산 항목을 수정했어요.', 'ok');
        return true;
      } catch (err) {
        handleErr(err);
        return false;
      }
    },
    [selectedTripId, push, handleErr],
  );

  const deleteBudgetItem = useCallback(
    async (id: string) => {
      if (!db || !selectedTripId) return;
      try {
        await deleteDoc(doc(db, 'trips', selectedTripId, 'budgetItems', id));
        push('예산 항목을 삭제했어요.', 'ok');
      } catch (err) {
        handleErr(err);
      }
    },
    [selectedTripId, push, handleErr],
  );

  const updateBudgetNotes = useCallback(
    async (notes: string[]) => {
      if (!db || !selectedTripId) return;
      try {
        await updateDoc(doc(db, 'trips', selectedTripId), {
          budgetNotes: notes,
          updatedAt: Date.now(),
        });
      } catch (err) {
        handleErr(err);
      }
    },
    [selectedTripId, handleErr],
  );

  // ── 체크리스트 ──────────────────────────────────────────
  const addChecklistItem = useCallback(
    async (input: ChecklistItemInput): Promise<boolean> => {
      const b = bundleRef.current;
      if (!db || !selectedTripId || !b) return false;
      try {
        const maxOrder = Math.max(-1, ...b.checklist.map((x) => x.order));
        await addDoc(collection(db, 'trips', selectedTripId, 'checklist'), {
          ...input,
          done: false,
          order: maxOrder + 1,
          updatedAt: Date.now(),
        });
        push('체크리스트 항목을 추가했어요.', 'ok');
        return true;
      } catch (err) {
        handleErr(err);
        return false;
      }
    },
    [selectedTripId, push, handleErr],
  );

  /** 가이드 체크리스트에서 담기 — 선택된 여행과 상관없이 tripId 여행의 checklist 에 추가한다. */
  const addChecklistToTrip = useCallback(
    async (tripId: string, input: ChecklistItemInput): Promise<boolean> => {
      if (!db) return false;
      try {
        const existing = await getDocs(collection(db, 'trips', tripId, 'checklist'));
        const maxOrder = Math.max(
          -1,
          ...existing.docs.map((d) => {
            const x = d.data() as { order?: unknown };
            return typeof x.order === 'number' && Number.isFinite(x.order) ? x.order : 0;
          }),
        );
        await addDoc(collection(db, 'trips', tripId, 'checklist'), {
          ...input,
          done: false,
          order: maxOrder + 1,
          updatedAt: Date.now(),
        });
        return true;
      } catch (err) {
        handleErr(err);
        return false;
      }
    },
    [handleErr],
  );

  const updateChecklistItem = useCallback(
    async (id: string, input: ChecklistItemInput): Promise<boolean> => {
      if (!db || !selectedTripId) return false;
      try {
        await updateDoc(doc(db, 'trips', selectedTripId, 'checklist', id), {
          ...input,
          updatedAt: Date.now(),
        });
        return true;
      } catch (err) {
        handleErr(err);
        return false;
      }
    },
    [selectedTripId, handleErr],
  );

  const toggleChecklistItem = useCallback(
    async (id: string, done: boolean) => {
      if (!db || !selectedTripId) return;
      try {
        await updateDoc(doc(db, 'trips', selectedTripId, 'checklist', id), {
          done,
          updatedAt: Date.now(),
        });
      } catch (err) {
        handleErr(err);
      }
    },
    [selectedTripId, handleErr],
  );

  const deleteChecklistItem = useCallback(
    async (id: string) => {
      if (!db || !selectedTripId) return;
      try {
        await deleteDoc(doc(db, 'trips', selectedTripId, 'checklist', id));
        push('체크리스트 항목을 삭제했어요.', 'ok');
      } catch (err) {
        handleErr(err);
      }
    },
    [selectedTripId, push, handleErr],
  );

  return {
    mode: 'firebase',
    user,
    trips,
    tripsLoading,
    tripsError,
    selectedTripId,
    openTrip,
    bundle,
    bundleLoading,
    bundleError,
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
