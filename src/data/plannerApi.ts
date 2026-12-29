import type {
  BudgetItem,
  BudgetItemInput,
  ChecklistItem,
  ChecklistItemInput,
  MemberInfo,
  Place,
  PlaceInput,
  SessionUser,
  Trip,
  TripBundle,
  TripInput,
} from '../types';

export interface JoinResult {
  ok: boolean;
  tripId?: string;
  error?: string;
}

/** 데모(localStorage)와 Firebase(Firestore) 구현이 공유하는 UI 계약 */
export interface PlannerApi {
  mode: 'demo' | 'firebase';
  user: SessionUser;
  /** 내가 속한 여행 목록 (실시간) */
  trips: Trip[];
  tripsLoading: boolean;
  tripsError: string;

  selectedTripId: string | null;
  openTrip: (tripId: string | null) => void;

  bundle: TripBundle | null;
  bundleLoading: boolean;
  bundleError: string;

  createTrip: (input: TripInput) => Promise<string | null>;
  updateTrip: (tripId: string, input: TripInput) => Promise<boolean>;
  deleteTrip: (tripId: string) => Promise<void>;
  addSampleTrip: () => Promise<string | null>;

  joinTripByCode: (code: string) => Promise<JoinResult>;
  rotateInviteCode: () => Promise<string | null>;

  addPlace: (input: PlaceInput) => Promise<boolean>;
  /** 여행 가이드에서 특정 여행(선택된 여행과 무관)에 장소를 바로 담을 때 */
  addPlaceToTrip: (tripId: string, input: PlaceInput) => Promise<boolean>;
  updatePlace: (id: string, input: PlaceInput, opts?: { silent?: boolean }) => Promise<boolean>;
  deletePlace: (id: string) => Promise<void>;
  movePlace: (id: string, dir: -1 | 1) => Promise<void>;

  addBudgetItem: (input: BudgetItemInput) => Promise<boolean>;
  updateBudgetItem: (id: string, input: BudgetItemInput) => Promise<boolean>;
  deleteBudgetItem: (id: string) => Promise<void>;
  updateBudgetNotes: (notes: string[]) => Promise<void>;

  addChecklistItem: (input: ChecklistItemInput) => Promise<boolean>;
  /** 여행 가이드 체크리스트 → 특정 여행의 체크리스트에 바로 추가 */
  addChecklistToTrip: (tripId: string, input: ChecklistItemInput) => Promise<boolean>;
  updateChecklistItem: (id: string, input: ChecklistItemInput) => Promise<boolean>;
  toggleChecklistItem: (id: string, done: boolean) => Promise<void>;
  deleteChecklistItem: (id: string) => Promise<void>;
}

export function sortPlaces(places: Place[]): Place[] {
  return [...places].sort(
    (a, b) => a.day - b.day || a.order - b.order || a.createdAt - b.createdAt,
  );
}

export function sortBudgetItems(items: BudgetItem[]): BudgetItem[] {
  return [...items].sort((a, b) => a.order - b.order);
}

export function sortChecklist(items: ChecklistItem[]): ChecklistItem[] {
  return [...items].sort((a, b) => a.order - b.order);
}

export function memberFromUser(user: SessionUser, now: number, viaCode?: string): MemberInfo {
  const info: MemberInfo = {
    name: user.name || '여행자',
    email: user.email || '',
    photoURL: user.photoURL || '',
    joinedAt: now,
  };
  if (viaCode) info.viaCode = viaCode;
  return info;
}

export function bundleFromParts(
  trip: Trip,
  places: Place[],
  budgetItems: BudgetItem[],
  checklist: ChecklistItem[],
): TripBundle {
  return {
    trip,
    places: sortPlaces(places),
    budgetItems: sortBudgetItems(budgetItems),
    checklist: sortChecklist(checklist),
  };
}
