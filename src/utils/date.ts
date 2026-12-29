export interface DayMeta {
  day: number;
  dateISO: string;
  short: string;
  md: string;
  dow: string;
}

const DOW = '일월화수목금토';

export function parseISODate(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (
    Number.isNaN(d.getTime()) ||
    d.getFullYear() !== Number(m[1]) ||
    d.getMonth() !== Number(m[2]) - 1 ||
    d.getDate() !== Number(m[3])
  ) {
    return null;
  }
  return d;
}

export function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDays(iso: string, days: number): string {
  const d = parseISODate(iso) ?? new Date();
  return toISODate(new Date(d.getFullYear(), d.getMonth(), d.getDate() + days));
}

/** 시작~종료(포함) 일수. 날짜가 잘못되면 1을 돌려준다. */
export function dayCount(start: string, end: string): number {
  const a = parseISODate(start);
  const b = parseISODate(end);
  if (!a || !b || b.getTime() < a.getTime()) return 1;
  return Math.round((b.getTime() - a.getTime()) / 86400000) + 1;
}

export function buildDaysMeta(start: string, end: string): DayMeta[] {
  const n = dayCount(start, end);
  const base = parseISODate(start) ?? new Date();
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
    return {
      day: i + 1,
      dateISO: toISODate(d),
      short: `${d.getMonth() + 1}/${d.getDate()}`,
      md: `${d.getMonth() + 1}월 ${d.getDate()}일`,
      dow: DOW[d.getDay()],
    };
  });
}

export function nightsText(start: string, end: string): string {
  const n = dayCount(start, end);
  if (n <= 1) return '당일치기';
  return `${n - 1}박 ${n}일`;
}

/** 예: 2027.01.10 – 01.14 */
export function dateRangeText(start: string, end: string): string {
  const a = parseISODate(start);
  const b = parseISODate(end);
  if (!a || !b) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  const left = `${a.getFullYear()}.${pad(a.getMonth() + 1)}.${pad(a.getDate())}`;
  const right =
    a.getFullYear() === b.getFullYear()
      ? `${pad(b.getMonth() + 1)}.${pad(b.getDate())}`
      : `${b.getFullYear()}.${pad(b.getMonth() + 1)}.${pad(b.getDate())}`;
  return `${left} – ${right}`;
}
