import type {
  BudgetItem,
  Category,
  ChecklistItem,
  MemberInfo,
  Place,
  Trip,
  TripBundle,
} from './types';

export const SAMPLE_TRIP_TITLE = '제주 2박 3일';

interface SamplePlace {
  id: string;
  day: number;
  time: string;
  title: string;
  category: Category;
  lat: number;
  lng: number;
  addr?: string;
  memo: string;
}

/** 2027.05.01~05.03 제주 2박 3일 예시 — 3일·10곳 */
const SAMPLE_PLACES: SamplePlace[] = [
  // DAY 1 — 제주 도착 · 애월
  {
    id: 'sample-d1-1',
    day: 1,
    time: '10:00',
    title: '제주국제공항 도착',
    category: 'move',
    lat: 33.5104,
    lng: 126.4914,
    addr: '제주특별자치도 제주시 공항로 2',
    memo: '렌터카 수령 후 시내로 이동 (공항 → 용두암 약 15분)',
  },
  {
    id: 'sample-d1-2',
    day: 1,
    time: '11:30',
    title: '용두암',
    category: 'sight',
    lat: 33.5156,
    lng: 126.5118,
    addr: '제주특별자치도 제주시 용담3동',
    memo: '용이 승천하는 모양의 바위 · 해안 산책로와 포토존',
  },
  {
    id: 'sample-d1-3',
    day: 1,
    time: '13:00',
    title: '동문재래시장 점심',
    category: 'food',
    lat: 33.5136,
    lng: 126.5289,
    addr: '제주특별자치도 제주시 동문로 18길 20',
    memo: '고기국수·해산물·감귤 간식 · 시장 구경',
  },
  {
    id: 'sample-d1-4',
    day: 1,
    time: '17:00',
    title: '애월 한담해변',
    category: 'sight',
    lat: 33.4626,
    lng: 126.3105,
    addr: '제주특별자치도 제주시 애월읍 애월로 1길',
    memo: '해안 산책로를 따라 이어지는 카페거리 · 일몰 명소',
  },
  // DAY 2 — 서쪽 해안
  {
    id: 'sample-d2-1',
    day: 2,
    time: '09:30',
    title: '협재해수욕장',
    category: 'sight',
    lat: 33.3942,
    lng: 126.2396,
    addr: '제주특별자치도 제주시 한림읍 한림로 329-10',
    memo: '에메랄드빛 얕은 바다와 비양도 전망 · 산책로 산책',
  },
  {
    id: 'sample-d2-2',
    day: 2,
    time: '12:30',
    title: '오설록 티뮤지엄',
    category: 'sight',
    lat: 33.3059,
    lng: 126.2895,
    addr: '제주특별자치도 서귀포시 안덕면 신화역사로 15',
    memo: '녹차밭 산책 · 티 라운지 · 무료 입장 (주차 유료)',
  },
  {
    id: 'sample-d2-3',
    day: 2,
    time: '15:30',
    title: '산방산',
    category: 'sight',
    lat: 33.2373,
    lng: 126.3139,
    addr: '제주특별자치도 서귀포시 안덕면 산방로',
    memo: '종 모양 화산 · 정원 입장료 성인 2,000원 · 용머리해안 산책',
  },
  // DAY 3 — 동쪽 · 귀가
  {
    id: 'sample-d3-1',
    day: 3,
    time: '06:30',
    title: '성산일출봉 일출',
    category: 'sight',
    lat: 33.4581,
    lng: 126.9424,
    addr: '제주특별자치도 서귀포시 성산읍 일출로 284-12',
    memo: '오전 일찍 마감되므로 06:30까지 입구 도착 · 입장료 성인 5,000원',
  },
  {
    id: 'sample-d3-2',
    day: 3,
    time: '09:30',
    title: '섭지코지',
    category: 'sight',
    lat: 33.4241,
    lng: 126.9309,
    addr: '제주특별자치도 서귀포시 성산읍 섭지코지로',
    memo: '해안 절벽 산책로 · 드라마 촬영지의 등대와 언덕 코스',
  },
  {
    id: 'sample-d3-3',
    day: 3,
    time: '15:30',
    title: '제주국제공항 출발',
    category: 'move',
    lat: 33.5104,
    lng: 126.4914,
    addr: '제주특별자치도 제주시 공항로 2',
    memo: '렌터카 반납 후 수속 · 출발 1시간 30분 전 도착 권장',
  },
];

const SAMPLE_DAY_TITLES: Record<string, string> = {
  '1': '제주 도착 · 애월',
  '2': '서쪽 해안',
  '3': '동쪽 · 귀가',
};

const SAMPLE_BUDGET_ITEMS: Array<Omit<BudgetItem, 'id' | 'order'>> = [
  {
    name: '항공권 왕복',
    desc: '김포–제주 왕복 · 1인 기준',
    amount: 240000,
    icon: '✈️',
    color: '#60a5fa',
  },
  {
    name: '숙소 2박',
    desc: '게스트하우스·호텔 2박',
    amount: 200000,
    icon: '🏨',
    color: '#c4b5fd',
  },
];

const SAMPLE_BUDGET_NOTES = ['렌터카·주유비', '식비·입장료 (추정)'];

const SAMPLE_CHECKLIST: Array<Omit<ChecklistItem, 'id' | 'done' | 'order' | 'updatedAt'>> = [
  { label: '신분증', desc: '항공 탑승·숙소 체크인·렌터카 대여 시 필수' },
  { label: '렌터카 예약 확인', desc: '제주국제공항 렌터카 하우스에서 수령' },
  { label: '우비·바람막이', desc: '해안은 바람이 강하고 날씨가 자주 바뀌어요' },
  { label: '선크림·모자', desc: '야외 명소가 많아요' },
  { label: '보조배터리', desc: '지도·카메라 사용이 많아요' },
];

export const SAMPLE_CHECKLIST_IDS = ['id', 'rentcar', 'raincoat', 'sunscreen', 'battery'] as const;

export const SAMPLE_TOTAL_BUDGET = 600000;
export const SAMPLE_PLACE_COUNT = SAMPLE_PLACES.length;

export interface SampleBundleOptions {
  tripId: string;
  ownerUid: string;
  member: MemberInfo;
  inviteCode: string;
  now?: number;
}

/** 제주 2박 3일 샘플 여행 번들 (3일·10곳·예산 600,000원·체크리스트 5개) */
export function buildSampleBundle(opts: SampleBundleOptions): TripBundle {
  const now = opts.now ?? Date.now();
  const trip: Trip = {
    id: opts.tripId,
    title: SAMPLE_TRIP_TITLE,
    origin: '김포공항',
    dest: '제주',
    startDate: '2027-05-01',
    endDate: '2027-05-03',
    budget: SAMPLE_TOTAL_BUDGET,
    budgetNotes: [...SAMPLE_BUDGET_NOTES],
    dayTitles: { ...SAMPLE_DAY_TITLES },
    ownerUid: opts.ownerUid,
    members: { [opts.ownerUid]: opts.member },
    memberUids: [opts.ownerUid],
    inviteCode: opts.inviteCode,
    createdAt: now,
    updatedAt: now,
  };

  const orderByDay: Record<number, number> = {};
  const places: Place[] = SAMPLE_PLACES.map((p) => {
    const order = orderByDay[p.day] ?? 0;
    orderByDay[p.day] = order + 1;
    return {
      id: p.id,
      day: p.day,
      order,
      time: p.time,
      title: p.title,
      category: p.category,
      lat: p.lat,
      lng: p.lng,
      addr: p.addr ?? '',
      memo: p.memo,
      linkLabel: '',
      linkUrl: '',
      createdAt: now,
      updatedAt: now,
    };
  });

  const budgetItems: BudgetItem[] = SAMPLE_BUDGET_ITEMS.map((b, i) => ({
    id: `sample-b${i + 1}`,
    ...b,
    order: i,
  }));

  const checklist: ChecklistItem[] = SAMPLE_CHECKLIST.map((c, i) => ({
    id: SAMPLE_CHECKLIST_IDS[i],
    ...c,
    done: false,
    order: i,
    updatedAt: now,
  }));

  return { trip, places, budgetItems, checklist };
}
