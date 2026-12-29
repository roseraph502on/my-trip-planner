interface Props {
  name: string;
  photoURL?: string;
  size?: number;
  title?: string;
}

/** 프로필 사진이 없을 때 이름 이니셜에 입힐 컬러 팔레트 (이름 해시로 고정 선택) */
const FALLBACK_COLORS = [
  { bg: '#dbeafe', fg: '#1d4ed8' },
  { bg: '#fce7f3', fg: '#be185d' },
  { bg: '#dcfce7', fg: '#15803d' },
  { bg: '#fef3c7', fg: '#b45309' },
  { bg: '#ede9fe', fg: '#6d28d9' },
  { bg: '#cffafe', fg: '#0e7490' },
];

function fallbackColor(name: string): { bg: string; fg: string } {
  // FNV-1a 해시 — 이름이 다르면 서로 다른 색이 고를 확률을 높인다.
  let h = 2166136261;
  for (const ch of name || '?') {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return FALLBACK_COLORS[h % FALLBACK_COLORS.length];
}

export default function Avatar({ name, photoURL, size = 26, title }: Props) {
  const initial = (name || '?').trim().slice(0, 1).toUpperCase();
  if (photoURL) {
    return (
      <img
        className="avatar"
        src={photoURL}
        alt=""
        width={size}
        height={size}
        title={title}
        referrerPolicy="no-referrer"
        style={{ width: size, height: size }}
      />
    );
  }
  const color = fallbackColor(name);
  return (
    <span
      className="avatar avatar-fallback"
      title={title}
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.44),
        background: color.bg,
        color: color.fg,
      }}
    >
      {initial}
    </span>
  );
}
