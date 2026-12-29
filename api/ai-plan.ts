import type { Category } from '../src/types';

/**
 * ✨ AI 일정 추천 — Vercel Serverless Function (Node.js 런타임)
 *
 * - Gemini 무료 API(Google AI Studio)를 서버에서만 호출한다.
 * - API 키는 process.env.GEMINI_API_KEY 에서만 읽으며, 응답·로그·번들에 절대 노출하지 않는다.
 * - 프론트엔드는 POST /api/ai-plan 하나만 호출한다. (외부 SDK 없이 Node 기본 fetch 사용)
 *
 * 요청 JSON:
 *   {
 *     dest: string,                 // 필수 · 목적지
 *     numDays: number,              // 필수 · 1~14 정수
 *     startDate?: string,           // 선택 · YYYY-MM-DD
 *     origin?: string,              // 선택 · 출발지
 *     styles?: string[],            // 선택 · 여행 스타일 키워드
 *     extraNote?: string,           // 선택 · 최대 300자
 *     wishlistPlaces?: Array<{ title: string; category?: string; memo?: string }>, // 최대 30개
 *     existingPlaces?: Array<{ day?: number; time?: string; title: string } | string>, // 최대 40개
 *   }
 *
 * 응답 JSON (200):
 *   {
 *     summary: string,
 *     days: Array<{
 *       day: number,
 *       theme: string,
 *       places: Array<{ time: string; title: string; category: Category; memo: string; searchQuery: string }>
 *     }>
 *   }
 */

interface AiPlanRequest {
  method?: string;
  body?: unknown;
}

interface AiPlanResponse {
  status: (code: number) => AiPlanResponse;
  json: (body: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

declare const process: { env: Record<string, string | undefined> };

/** Vercel 함수 최대 실행 시간(초) — Gemini 응답을 기다릴 여유를 둔다. */
export const config = { maxDuration: 30 };

const GEMINI_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';
const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
/** 2026-12 기준 Google AI Studio 무료 티어 사용 가능 모델 자동 폴백 순서 */
const DEFAULT_MODEL_CANDIDATES = [
  'gemini-3.5-flash-lite',
  'gemini-3.6-flash',
  'gemini-3.8-flash',
  'gemini-2.5-flash-lite',
];

const MIN_DAYS = 1;
const MAX_DAYS = 14;
const MAX_EXTRA_NOTE = 300;
const MAX_WISHLIST = 30;
const MAX_EXISTING = 40;
const MAX_PLACES_PER_DAY = 8;

const VALID_CATEGORIES: readonly Category[] = ['move', 'stay', 'sight', 'food', 'shop'];

/** Gemini가 가끔 다른 이름을 써도 실제 앱 카테고리(types.ts)로 맞춰 준다. */
const CATEGORY_ALIASES: Record<string, Category> = {
  move: 'move',
  transit: 'move',
  transport: 'move',
  transportation: 'move',
  flight: 'move',
  train: 'move',
  bus: 'move',
  drive: 'move',
  stay: 'stay',
  hotel: 'stay',
  lodging: 'stay',
  accommodation: 'stay',
  hostel: 'stay',
  ryokan: 'stay',
  resort: 'stay',
  sight: 'sight',
  sightseeing: 'sight',
  attraction: 'sight',
  attractions: 'sight',
  landmark: 'sight',
  view: 'sight',
  viewpoint: 'sight',
  activity: 'sight',
  experience: 'sight',
  park: 'sight',
  nature: 'sight',
  food: 'food',
  cafe: 'food',
  café: 'food',
  coffee: 'food',
  restaurant: 'food',
  meal: 'food',
  meals: 'food',
  dining: 'food',
  bar: 'food',
  dessert: 'food',
  snack: 'food',
  shop: 'shop',
  shopping: 'shop',
  market: 'shop',
  store: 'shop',
  souvenir: 'shop',
};

export interface AiPlanWishlistInput {
  title: string;
  category?: Category;
  memo?: string;
}

export interface AiPlanExistingInput {
  day?: number;
  time?: string;
  title: string;
}

export interface AiPlanRequestBody {
  dest: string;
  numDays: number;
  startDate: string;
  origin: string;
  styles: string[];
  extraNote: string;
  wishlistPlaces: AiPlanWishlistInput[];
  existingPlaces: AiPlanExistingInput[];
}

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

type ErrorBody = { code: string; error: string };

// ── 문자열·값 정규화 ────────────────────────────────────────────────

function cleanText(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim().slice(0, max);
}

function normalizeCategory(value: unknown): Category {
  if (typeof value !== 'string') return 'sight';
  const key = value.trim().toLowerCase();
  if ((VALID_CATEGORIES as readonly string[]).includes(key)) return key as Category;
  return CATEGORY_ALIASES[key] ?? 'sight';
}

/** "9:30" · "09:30" · "09:30:00" → "09:30" (24시간제). 해석할 수 없으면 빈 문자열. */
function normalizeTime(value: unknown): string {
  if (typeof value !== 'string') return '';
  const m = /^\s*(\d{1,2})\s*[:：]\s*(\d{2})(?:\s*[:：]\s*\d{2})?\s*$/.exec(value);
  if (!m) return '';
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (!Number.isInteger(hh) || !Number.isInteger(mm) || hh < 0 || hh > 23 || mm < 0 || mm > 59) {
    return '';
  }
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function isValidISODate(value: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

const DOW_KO = ['일', '월', '화', '수', '목', '금', '토'];

function formatDateInfo(startDate: string, numDays: number): string {
  if (!isValidISODate(startDate)) return '';
  const start = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(start.getTime() + (numDays - 1) * 86400000);
  const fmt = (d: Date) =>
    `${d.getUTCFullYear()}년 ${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일(${DOW_KO[d.getUTCDay()]})`;
  return numDays > 1 ? `${fmt(start)} ~ ${fmt(end)}` : fmt(start);
}

// ── 요청 검증 ────────────────────────────────────────────────────

function parseBody(raw: unknown): unknown {
  if (typeof raw !== 'string') return raw;
  const text = raw.trim();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

function parsePlanRequest(
  raw: unknown,
): { ok: true; value: AiPlanRequestBody } | { ok: false; error: string } {
  if (raw === undefined || raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: '요청 본문은 JSON 객체여야 해요.' };
  }
  const body = raw as Record<string, unknown>;

  const dest = cleanText(body.dest, 120);
  if (!dest) return { ok: false, error: '목적지(dest)를 입력해 주세요.' };

  const numDays = body.numDays;
  if (
    typeof numDays !== 'number' ||
    !Number.isInteger(numDays) ||
    numDays < MIN_DAYS ||
    numDays > MAX_DAYS
  ) {
    return { ok: false, error: '여행 기간(numDays)은 1~14 사이의 정수여야 해요.' };
  }

  const startDateRaw = typeof body.startDate === 'string' ? body.startDate.trim() : '';
  const startDate = isValidISODate(startDateRaw) ? startDateRaw : '';
  const origin = cleanText(body.origin, 80);
  const extraNote = cleanText(body.extraNote, MAX_EXTRA_NOTE);

  const styles: string[] = [];
  if (Array.isArray(body.styles)) {
    for (const s of body.styles) {
      const t = cleanText(s, 40);
      if (t && !styles.includes(t) && styles.length < 8) styles.push(t);
    }
  }

  const wishlistPlaces: AiPlanWishlistInput[] = [];
  if (Array.isArray(body.wishlistPlaces)) {
    for (const item of body.wishlistPlaces) {
      if (wishlistPlaces.length >= MAX_WISHLIST) break;
      if (!item || typeof item !== 'object') continue;
      const w = item as Record<string, unknown>;
      const title = cleanText(w.title, 120);
      if (!title) continue;
      const entry: AiPlanWishlistInput = { title };
      if (w.category !== undefined) entry.category = normalizeCategory(w.category);
      const memo = cleanText(w.memo, 200);
      if (memo) entry.memo = memo;
      wishlistPlaces.push(entry);
    }
  }

  const existingPlaces: AiPlanExistingInput[] = [];
  if (Array.isArray(body.existingPlaces)) {
    for (const item of body.existingPlaces) {
      if (existingPlaces.length >= MAX_EXISTING) break;
      if (typeof item === 'string') {
        const title = cleanText(item, 120);
        if (title) existingPlaces.push({ title });
        continue;
      }
      if (!item || typeof item !== 'object') continue;
      const e = item as Record<string, unknown>;
      const title = cleanText(e.title, 120);
      if (!title) continue;
      const entry: AiPlanExistingInput = { title };
      if (typeof e.day === 'number' && Number.isInteger(e.day) && e.day >= 1 && e.day <= MAX_DAYS) {
        entry.day = e.day;
      }
      const time = normalizeTime(e.time);
      if (time) entry.time = time;
      existingPlaces.push(entry);
    }
  }

  return {
    ok: true,
    value: { dest, numDays, startDate, origin, styles, extraNote, wishlistPlaces, existingPlaces },
  };
}

// ── 프롬프트 ──────────────────────────────────────────────────────

function buildPrompt(req: AiPlanRequestBody): string {
  const dateInfo = formatDateInfo(req.startDate, req.numDays);
  const lines: string[] = [];

  lines.push(
    '당신은 한국인 여행자를 위한 베테랑 여행 플래너입니다. 아래 조건에 맞는 현실적인 여행 일정을 설계해 주세요.',
  );
  lines.push('');
  lines.push('[여행 조건]');
  lines.push(`- 목적지: ${req.dest}`);
  lines.push(`- 출발지: ${req.origin || '미정'}`);
  lines.push(`- 기간: ${req.numDays}일 (${req.numDays - 1}박)${dateInfo ? ` · ${dateInfo}` : ''}`);
  lines.push(
    `- 여행 스타일: ${req.styles.length ? req.styles.join(', ') : '특별히 지정 없음 (균형 잡힌 코스)'}`,
  );
  lines.push(`- 추가 요청사항: ${req.extraNote || '없음'}`);

  if (req.wishlistPlaces.length) {
    const wish = req.wishlistPlaces
      .map((w) => `${w.title}${w.category ? ` [${w.category}]` : ''}`)
      .join(', ');
    lines.push(`- 꼭 포함할 위시리스트 장소(${req.wishlistPlaces.length}곳): ${wish}`);
  } else {
    lines.push('- 위시리스트 장소: 없음');
  }

  const existingByDay = new Map<number, string[]>();
  const existingOther: string[] = [];
  for (const e of req.existingPlaces) {
    const label = `${e.time ? `${e.time} ` : ''}${e.title}`;
    if (e.day) {
      const arr = existingByDay.get(e.day) ?? [];
      arr.push(label);
      existingByDay.set(e.day, arr);
    } else {
      existingOther.push(e.title);
    }
  }
  if (req.existingPlaces.length) {
    lines.push(`- 이미 일정에 있는 장소(중복 추천 금지): ${req.existingPlaces.map((e) => e.title).join(', ')}`);
  } else {
    lines.push('- 이미 일정에 있는 장소: 없음');
  }

  lines.push('');
  lines.push('[설계 규칙]');
  lines.push(
    `1. DAY 1부터 DAY ${req.numDays}까지 빠짐없이 만들고, 각 DAY에는 theme(한 줄 테마)과 places를 담습니다.`,
  );
  lines.push(
    '2. 하루 3~5곳을 기본으로 하되, 이미 일정이 있는 날(아래 "이미 일정에 있는 날" 참고)은 기존 장소와 겹치지 않는 새로운 장소 2~4곳만 추천합니다.',
  );
  if (existingByDay.size) {
    for (let d = 1; d <= req.numDays; d++) {
      const list = existingByDay.get(d);
      if (list) lines.push(`   · DAY ${d} 기존 일정: ${list.join(' → ')}`);
    }
  }
  if (existingOther.length) lines.push(`   · 기존 장소(날짜 미정): ${existingOther.join(', ')}`);
  lines.push(
    '3. 같은 날의 장소들은 가까운 지역·동네끼리 묶어 이동 시간이 짧은 현실적인 동선으로 짜고, 시간 순(오전 → 점심 → 오후 → 저녁)으로 정렬합니다.',
  );
  lines.push(
    '4. 점심(11:30~13:30)과 저녁(17:30~19:30) 시간대에는 food(식당·카페·먹거리)를 배치하고, 이동이 긴 날은 중간에 카페나 휴식 시간을 둡니다.',
  );
  lines.push(
    '5. 첫날에는 도착·이동(move)을, 마지막 날에는 출발·귀가 시간을 고려합니다. 숙박 여행이면 stay(숙소)를 하루 일정의 끝(저녁)에 1곳 넣습니다.',
  );
  lines.push(
    '6. 위시리스트 장소는 빠짐없이 가장 어울리는 날의 places에 포함하고, title은 위시리스트와 같은 이름을 씁니다.',
  );
  lines.push(
    '7. 이미 일정에 있는 장소와 대중적으로 유명한 곳을 같은 날에 중복으로 넣지 않습니다. 실제로 존재하는 곳만 추천합니다.',
  );
  lines.push(
    '8. 추가 요청사항(동행자, 날씨, 예산, 연령 등)이 있으면 일정에 적극 반영합니다.',
  );
  lines.push('');
  lines.push('[places[] 필드 규칙]');
  lines.push('- time: "HH:MM" 24시간제 (예: "09:30", "18:00"). 같은 날 안에서 오름차순이 되게 합니다.');
  lines.push('- title: 한국인이 알아보기 쉬운 장소 이름 (현지 명소는 한국어 통용 명칭, 예: "오사카성", "협재해수욕장").');
  lines.push('- category: 반드시 아래 5개 중 하나만 사용 (다른 단어 금지)');
  lines.push('    · "move"  = 이동 (공항·역·렌터카·페리·터미널)');
  lines.push('    · "stay"  = 숙소 (호텔·료칸·게스트하우스·리조트)');
  lines.push('    · "sight" = 관광 명소·체험·산책 코스·전망대·공원');
  lines.push('    · "food"  = 식당·카페·시장 먹거리·디저트');
  lines.push('    · "shop"  = 쇼핑·시장·기념품점');
  lines.push(
    '- memo: 왜 좋은지·꿀팁·예상 비용·예약 팁 중 핵심을 한국어 한 줄로 (최대 60자, 줄바꿈 금지).',
  );
  lines.push(
    '- searchQuery: OpenStreetMap Nominatim에서 검색이 잘 되는 값. 공식 현지 명칭(영문 또는 현지어)에 도시·지역명을 붙입니다. 예) "N Seoul Tower, Seoul", "Fushimi Inari Taisha, Kyoto", "협재해수욕장, 제주". 상호명이 확실하지 않은 식당은 지어내지 말고 "○○시장 먹자골목, 제주"처럼 검색 가능한 지역·랜드마크 이름을 씁니다.',
  );
  lines.push('');
  lines.push('[출력 형식]');
  lines.push(
    '아래와 같은 JSON 객체 하나만 출력하세요. 설명 문장·마크다운·코드펜스 없이 JSON만 반환합니다.',
  );
  lines.push(
    '{"summary":"전반적인 코스 한 줄 요약(한국어, 60자 내외)","days":[{"day":1,"theme":"DAY 1 테마 한 줄","places":[{"time":"09:30","title":"장소 이름","category":"sight","memo":"한 줄 이유·팁","searchQuery":"현지명 또는 영문 + 도시명"}]}]}',
  );
  return lines.join('\n');
}

// ── Gemini 응답 파싱·정규화 ────────────────────────────────────────

function extractGeminiText(data: unknown): string {
  if (!data || typeof data !== 'object') return '';
  const candidates = (data as Record<string, unknown>).candidates;
  if (!Array.isArray(candidates) || candidates.length === 0) return '';
  const first = candidates[0];
  if (!first || typeof first !== 'object') return '';
  const content = (first as Record<string, unknown>).content;
  if (!content || typeof content !== 'object') return '';
  const parts = (content as Record<string, unknown>).parts;
  if (!Array.isArray(parts)) return '';
  const out: string[] = [];
  for (const part of parts) {
    if (part && typeof part === 'object') {
      const text = (part as Record<string, unknown>).text;
      if (typeof text === 'string') out.push(text);
    }
  }
  return out.join('');
}

function stripJsonWrapper(text: string): string {
  let s = text.trim();
  const fence = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(s);
  if (fence) s = fence[1].trim();
  const start = s.indexOf('{');
  const end = s.lastIndexOf('}');
  if (start >= 0 && end > start) s = s.slice(start, end + 1);
  return s;
}

function normalizePlace(raw: unknown): AiPlanPlace | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Record<string, unknown>;
  const title = cleanText(p.title, 120) || cleanText(p.name, 120);
  if (!title) return null;
  const category = normalizeCategory(p.category);
  const memo = cleanText(p.memo ?? p.reason ?? p.description ?? p.tip, 200);
  const searchQuery =
    cleanText(p.searchQuery ?? p.search_query ?? p.query, 160) || title;
  const time = normalizeTime(p.time);
  return { time, title, category, memo, searchQuery };
}

/** Gemini가 돌려준 JSON을 앱이 쓰는 형태로 검증·정규화한다. 실패하면 null. */
export function normalizePlan(raw: unknown, numDays: number): AiPlanResult | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const root = raw as Record<string, unknown>;
  const rawDays = Array.isArray(root.days) ? root.days : [];
  if (rawDays.length === 0) return null;

  const byDay = new Map<number, AiPlanDay>();
  rawDays.forEach((rd, idx) => {
    if (!rd || typeof rd !== 'object') return;
    const d = rd as Record<string, unknown>;
    let dayNum =
      typeof d.day === 'number'
        ? Math.trunc(d.day)
        : typeof d.day === 'string'
          ? Number.parseInt(d.day, 10)
          : NaN;
    if (!Number.isInteger(dayNum) || dayNum < 1 || dayNum > numDays) {
      // day가 빠졌거나 범위를 벗어나면 순서대로 채운다.
      dayNum = idx + 1;
    }
    if (dayNum < 1 || dayNum > numDays) return;

    const rawPlaces = Array.isArray(d.places) ? d.places : [];
    const existing = byDay.get(dayNum);
    const places = existing ? existing.places : [];
    for (const rp of rawPlaces) {
      if (places.length >= MAX_PLACES_PER_DAY) break;
      const place = normalizePlace(rp);
      if (!place) continue;
      // 같은 날 같은 이름의 장소가 두 번 나오면 한 번만 남긴다.
      if (places.some((x) => x.title === place.title)) continue;
      places.push(place);
    }
    const theme = cleanText(d.theme, 80) || existing?.theme || '';
    byDay.set(dayNum, { day: dayNum, theme, places });
  });

  const days = [...byDay.values()]
    .filter((d) => d.places.length > 0)
    .sort((a, b) => a.day - b.day);
  if (days.length === 0) return null;

  const summary = cleanText(root.summary, 300) || `${numDays}일 여행 추천 코스`;
  return { summary, days };
}

// ── Gemini 호출 ───────────────────────────────────────────────────

function redact(text: string, secret: string): string {
  if (!secret) return text;
  return text.split(secret).join('[REDACTED]');
}

function sendJson(res: AiPlanResponse, status: number, body: unknown): void {
  res.setHeader('Cache-Control', 'no-store');
  res.status(status).json(body);
}

function sendError(res: AiPlanResponse, status: number, code: string, error: string): void {
  sendJson(res, status, { code, error } satisfies ErrorBody);
}

/** Gemini 오류 응답(HTTP 상태 + 응답 본문)을 사용자에게 보여 줄 한국어 메시지로 바꾼다. */
function mapGeminiError(status: number, detail: string, model: string): ErrorBody & { status: number } {
  if (status === 429) {
    return {
      status: 429,
      code: 'AI_RATE_LIMITED',
      error: 'Gemini 무료 사용 한도를 잠시 넘었어요. 1~2분 뒤에 다시 시도해 주세요.',
    };
  }
  if (status === 400 || status === 401 || status === 403) {
    if (/api[ _-]?key|unauthenticated|permission|forbidden|credential/i.test(detail)) {
      return {
        status: 502,
        code: 'AI_KEY_ERROR',
        error: 'Gemini API 키가 올바르지 않거나 권한이 없어요. Vercel 환경변수의 GEMINI_API_KEY를 확인해 주세요.',
      };
    }
    if (/model/i.test(detail) && /not found|not supported|not exist|invalid/i.test(detail)) {
      return {
        status: 502,
        code: 'AI_MODEL_ERROR',
        error: `설정된 Gemini 모델(${model})을 사용할 수 없어요. GEMINI_MODEL 값을 확인해 주세요.`,
      };
    }
    return {
      status: 502,
      code: 'AI_UPSTREAM_ERROR',
      error: 'Gemini가 요청을 거부했어요. 잠시 후 다시 시도하거나 GEMINI_MODEL 설정을 확인해 주세요.',
    };
  }
  if (status === 404) {
    return {
      status: 502,
      code: 'AI_MODEL_ERROR',
      error: `설정된 Gemini 모델(${model})을 찾을 수 없어요. Vercel 환경변수의 GEMINI_MODEL을 확인해 주세요.`,
    };
  }
  return {
    status: 502,
    code: 'AI_UPSTREAM_ERROR',
    error: 'Gemini 서버에서 일시적인 오류가 났어요. 잠시 후 다시 시도해 주세요.',
  };
}

// ── 핸들러 ────────────────────────────────────────────────────────

export default async function handler(req: AiPlanRequest, res: AiPlanResponse): Promise<void> {
  if ((req.method ?? '').toUpperCase() !== 'POST') {
    res.setHeader('Allow', 'POST');
    sendError(res, 405, 'METHOD_NOT_ALLOWED', 'POST 요청만 사용할 수 있어요.');
    return;
  }

  const apiKey = (process.env.GEMINI_API_KEY ?? '').trim();
  if (!apiKey) {
    sendError(
      res,
      503,
      'AI_NOT_CONFIGURED',
      '서버에 GEMINI_API_KEY가 아직 설정되지 않았어요.',
    );
    return;
  }

  const rawBody = parseBody(req.body);
  if (rawBody === undefined) {
    sendError(res, 400, 'BAD_REQUEST', '요청 본문을 JSON으로 읽을 수 없어요.');
    return;
  }
  const parsed = parsePlanRequest(rawBody);
  if (!parsed.ok) {
    sendError(res, 400, 'BAD_REQUEST', parsed.error);
    return;
  }
  const planReq = parsed.value;

  const envModel = (process.env.GEMINI_MODEL ?? '').trim().replace(/[^a-zA-Z0-9._-]/g, '');
  const candidates = Array.from(
    new Set(envModel ? [envModel, ...DEFAULT_MODEL_CANDIDATES] : DEFAULT_MODEL_CANDIDATES),
  );

  const systemInstruction = {
    parts: [
      {
        text: '당신은 여행 일정을 JSON으로 설계하는 한국어 여행 플래너입니다. 반드시 요청한 JSON 스키마만 출력하고, 추측할 수 없는 상호명은 지어내지 않습니다.',
      },
    ],
  };
  const contents = [{ role: 'user', parts: [{ text: buildPrompt(planReq) }] }];

  let upstream: Response | null = null;
  let rawText = '';
  let usedModel = candidates[0] ?? DEFAULT_GEMINI_MODEL;

  for (let i = 0; i < candidates.length; i++) {
    const model = candidates[i];
    usedModel = model;
    const generationConfig: Record<string, unknown> = {
      responseMimeType: 'application/json',
      temperature: 0.7,
      maxOutputTokens: 8192,
    };
    if (/^gemini-2\.5-flash/i.test(model)) {
      generationConfig.thinkingConfig = { thinkingBudget: 0 };
    }

    try {
      upstream = await fetch(`${GEMINI_ENDPOINT}/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({ systemInstruction, contents, generationConfig }),
        signal: AbortSignal.timeout(25000),
      });
    } catch (err) {
      const name = err instanceof Error ? err.name : 'Error';
      console.error(`[ai-plan] Gemini fetch failed (${model}):`, redact(name, apiKey));
      if (i < candidates.length - 1) continue;
      sendError(
        res,
        502,
        'AI_UPSTREAM_ERROR',
        'Gemini 서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.',
      );
      return;
    }

    rawText = await upstream.text().catch(() => '');
    if (upstream.ok) break;

    const isModelMissing =
      upstream.status === 404 ||
      (upstream.status === 400 && /not found|not supported|deprecated|invalid model/i.test(rawText));
    if (isModelMissing && i < candidates.length - 1) {
      console.warn(`[ai-plan] Model unavailable (${model}, HTTP ${upstream.status}), trying next fallback`);
      continue;
    }
    break;
  }

  if (!upstream) {
    sendError(res, 502, 'AI_UPSTREAM_ERROR', 'Gemini 서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.');
    return;
  }

  if (!upstream.ok) {
    let detail = '';
    try {
      const errJson = JSON.parse(rawText) as { error?: { message?: string; status?: string } };
      detail = `${errJson.error?.status ?? ''} ${errJson.error?.message ?? ''}`;
    } catch {
      detail = rawText.slice(0, 500);
    }
    // 키가 섞일 수 있으니 로그·분류 모두 마스킹한 문자열만 사용한다.
    const safeDetail = redact(detail, apiKey);
    console.error(`[ai-plan] Gemini error HTTP ${upstream.status} (${usedModel}): ${safeDetail.slice(0, 300)}`);
    const mapped = mapGeminiError(upstream.status, safeDetail, usedModel);
    sendError(res, mapped.status, mapped.code, mapped.error);
    return;
  }

  let geminiData: unknown;
  try {
    geminiData = JSON.parse(rawText) as unknown;
  } catch {
    console.error('[ai-plan] Gemini returned non-JSON body');
    sendError(
      res,
      502,
      'AI_BAD_RESPONSE',
      'Gemini 응답을 읽지 못했어요. 잠시 후 다시 시도해 주세요.',
    );
    return;
  }

  const text = extractGeminiText(geminiData);
  if (!text.trim()) {
    const blockReason = (() => {
      const d = geminiData as { promptFeedback?: { blockReason?: unknown } } | null;
      return typeof d?.promptFeedback?.blockReason === 'string' ? d.promptFeedback.blockReason : '';
    })();
    console.error(`[ai-plan] Gemini returned no text${blockReason ? ` (blockReason=${blockReason})` : ''}`);
    sendError(
      res,
      502,
      'AI_BAD_RESPONSE',
      'Gemini가 일정을 만들지 못했어요. 조건을 조금 바꿔 다시 시도해 주세요.',
    );
    return;
  }

  let planJson: unknown;
  try {
    planJson = JSON.parse(stripJsonWrapper(text)) as unknown;
  } catch {
    console.error('[ai-plan] Failed to parse Gemini JSON text');
    sendError(
      res,
      502,
      'AI_BAD_RESPONSE',
      'Gemini 응답 형식이 올바르지 않아요. 다시 추천을 눌러 주세요.',
    );
    return;
  }

  const plan = normalizePlan(planJson, planReq.numDays);
  if (!plan) {
    console.error('[ai-plan] Gemini plan had no usable days');
    sendError(
      res,
      502,
      'AI_BAD_RESPONSE',
      'Gemini가 쓸 수 있는 일정을 만들지 못했어요. 다시 추천을 눌러 주세요.',
    );
    return;
  }

  sendJson(res, 200, plan);
}
