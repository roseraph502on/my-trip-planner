export type Category = 'move' | 'stay' | 'sight' | 'food' | 'shop';

export interface SessionUser {
  uid: string;
  name: string;
  email: string;
  photoURL: string;
}

export interface MemberInfo {
  name: string;
  email: string;
  photoURL: string;
  joinedAt: number;
  viaCode?: string;
}

export interface Trip {
  id: string;
  title: string;
  origin: string;
  dest: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  budget: number; // 총 예산 (KRW)
  budgetNotes: string[];
  dayTitles: Record<string, string>;
  ownerUid: string;
  members: Record<string, MemberInfo>;
  memberUids: string[];
  inviteCode: string;
  createdAt: number;
  updatedAt: number;
}

export interface Place {
  id: string;
  day: number; // 0 = 위시리스트(날짜 미정), 1-based day index
  order: number;
  time: string;
  title: string;
  category: Category;
  lat: number;
  lng: number;
  addr: string;
  memo: string;
  linkLabel: string;
  linkUrl: string;
  createdAt: number;
  updatedAt: number;
}

export interface BudgetItem {
  id: string;
  name: string;
  desc: string;
  amount: number;
  icon: string;
  color: string;
  order: number;
}

export interface ChecklistItem {
  id: string;
  label: string;
  desc: string;
  done: boolean;
  order: number;
  updatedAt: number;
}

export interface TripBundle {
  trip: Trip;
  places: Place[];
  budgetItems: BudgetItem[];
  checklist: ChecklistItem[];
}

export interface TripInput {
  title: string;
  origin: string;
  dest: string;
  startDate: string;
  endDate: string;
  budget: number;
}

export interface PlaceInput {
  day: number;
  time: string;
  title: string;
  category: Category;
  lat: number;
  lng: number;
  addr: string;
  memo: string;
  linkLabel: string;
  linkUrl: string;
}

export interface BudgetItemInput {
  name: string;
  desc: string;
  amount: number;
  icon: string;
  color: string;
}

export interface ChecklistItemInput {
  label: string;
  desc: string;
}

export type ToastKind = 'ok' | 'error' | 'info';
export type PushToast = (message: string, kind?: ToastKind) => void;
