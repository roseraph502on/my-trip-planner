import type {
  BudgetItem,
  Category,
  ChecklistItem,
  MemberInfo,
  Place,
  Trip,
} from '../types';

type Raw = Record<string, unknown>;

function str(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v : fallback;
}

function num(v: unknown, fallback = 0): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function isCategory(v: unknown): v is Category {
  return v === 'move' || v === 'stay' || v === 'sight' || v === 'food' || v === 'shop';
}

export function withoutId<T extends { id: string }>(obj: T): Omit<T, 'id'> {
  const copy: Record<string, unknown> = { ...obj };
  delete copy.id;
  return copy as Omit<T, 'id'>;
}

export function normalizeTrip(id: string, raw: Raw): Trip {
  const membersRaw = raw.members && typeof raw.members === 'object' ? (raw.members as Raw) : {};
  const members: Record<string, MemberInfo> = {};
  for (const [uid, value] of Object.entries(membersRaw)) {
    const m = (value ?? {}) as Raw;
    members[uid] = {
      name: str(m.name, '여행자'),
      email: str(m.email),
      photoURL: str(m.photoURL),
      joinedAt: num(m.joinedAt),
      ...(typeof m.viaCode === 'string' ? { viaCode: m.viaCode } : {}),
    };
  }
  const dayTitlesRaw = raw.dayTitles && typeof raw.dayTitles === 'object' ? (raw.dayTitles as Raw) : {};
  const dayTitles: Record<string, string> = {};
  for (const [k, v] of Object.entries(dayTitlesRaw)) {
    if (typeof v === 'string' && v.trim()) dayTitles[k] = v;
  }
  const memberUids = Array.isArray(raw.memberUids)
    ? raw.memberUids.filter((x): x is string => typeof x === 'string')
    : Object.keys(members);

  return {
    id,
    title: str(raw.title, '내 여행'),
    origin: str(raw.origin),
    dest: str(raw.dest),
    startDate: str(raw.startDate),
    endDate: str(raw.endDate),
    budget: num(raw.budget),
    budgetNotes: Array.isArray(raw.budgetNotes)
      ? raw.budgetNotes.filter((x): x is string => typeof x === 'string')
      : [],
    dayTitles,
    ownerUid: str(raw.ownerUid),
    members,
    memberUids,
    inviteCode: str(raw.inviteCode),
    createdAt: num(raw.createdAt),
    updatedAt: num(raw.updatedAt),
  };
}

export function normalizePlace(id: string, raw: Raw): Place {
  const lat = typeof raw.lat === 'number' ? raw.lat : Number(raw.lat);
  const lng = typeof raw.lng === 'number' ? raw.lng : Number(raw.lng);
  return {
    id,
    // 0 = 위시리스트(날짜 미정), 1 이상 = DAY 일차 (기존 문서는 day >= 1)
    day: Math.max(0, Math.round(num(raw.day, 1))),
    order: num(raw.order),
    time: str(raw.time),
    title: str(raw.title, '장소'),
    category: isCategory(raw.category) ? raw.category : 'sight',
    lat: Number.isFinite(lat) ? lat : 0,
    lng: Number.isFinite(lng) ? lng : 0,
    addr: str(raw.addr),
    memo: str(raw.memo),
    linkLabel: str(raw.linkLabel),
    linkUrl: str(raw.linkUrl),
    createdAt: num(raw.createdAt),
    updatedAt: num(raw.updatedAt),
  };
}

export function normalizeBudgetItem(id: string, raw: Raw): BudgetItem {
  return {
    id,
    name: str(raw.name, '항목'),
    desc: str(raw.desc),
    amount: num(raw.amount),
    icon: str(raw.icon, '💰'),
    color: str(raw.color, '#60a5fa'),
    order: num(raw.order),
  };
}

export function normalizeChecklistItem(id: string, raw: Raw): ChecklistItem {
  return {
    id,
    label: str(raw.label, '항목'),
    desc: str(raw.desc),
    done: raw.done === true,
    order: num(raw.order),
    updatedAt: num(raw.updatedAt),
  };
}
