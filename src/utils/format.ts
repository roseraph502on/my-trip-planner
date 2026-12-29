export function fmtWon(n: number): string {
  const v = Number.isFinite(n) ? Math.round(n) : 0;
  return v.toLocaleString('ko-KR');
}

export function fmtWonUnit(n: number): string {
  return `${fmtWon(n)}원`;
}

/** "1,000,000" 같은 콤마 표시 문자열로 */
export function digitsToWonText(raw: string): string {
  const digits = raw.replace(/[^\d]/g, '').slice(0, 12);
  if (!digits) return '';
  return Number(digits).toLocaleString('ko-KR');
}

export function parseWonText(text: string): number {
  const digits = text.replace(/[^\d]/g, '');
  return digits ? Number(digits) : 0;
}
