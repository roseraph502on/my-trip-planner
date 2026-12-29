interface Props {
  name: string;
  photoURL?: string;
  size?: number;
  title?: string;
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
  return (
    <span
      className="avatar avatar-fallback"
      title={title}
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.44) }}
    >
      {initial}
    </span>
  );
}
