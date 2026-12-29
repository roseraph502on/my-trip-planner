import type { KeyboardEvent, MouseEvent } from 'react';
import { CATS } from '../constants';
import type { Place } from '../types';
import { gmapSearch, hasCoords, isSafeHttpUrl } from '../utils/geo';

interface Props {
  place: Place;
  num: number;
  active: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onClick: (place: Place) => void;
  onEdit: (place: Place) => void;
  onDelete: (place: Place) => void;
  onMove: (place: Place, dir: -1 | 1) => void;
  /** ♥ 위시로 빼기 (day: 0 으로 이동) — 일정 카드에서만 제공 */
  onMoveToWish?: (place: Place) => void;
}

export default function PlaceCard({
  place,
  num,
  active,
  canMoveUp,
  canMoveDown,
  onClick,
  onEdit,
  onDelete,
  onMove,
  onMoveToWish,
}: Props) {
  const cat = CATS[place.category];

  const stopAnd = (fn: () => void) => (e: MouseEvent) => {
    e.stopPropagation();
    fn();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onClick(place);
    }
  };

  return (
    <article
      id={`place-card-${place.id}`}
      className={`card${active ? ' active' : ''}`}
      tabIndex={0}
      role="button"
      aria-label={`${place.time} ${place.title}`}
      aria-pressed={active}
      onClick={() => onClick(place)}
      onKeyDown={onKeyDown}
    >
      <div className="row1">
        <span className="num" style={{ background: cat.color }}>
          {num}
        </span>
        <span className="time">{place.time}</span>
        <span
          className="chip"
          style={{ color: cat.color, background: cat.soft, borderColor: cat.border }}
        >
          {cat.emoji} {cat.name}
        </span>
      </div>
      <h3>{place.title}</h3>
      {place.addr && <p className="addr">📍 {place.addr}</p>}
      {place.memo && <p className="memo">{place.memo}</p>}

      <div className="card-foot">
        <div className="links">
          {onMoveToWish && (
            <button
              type="button"
              className="btn-link wish-out-btn"
              title="위시리스트로 빼기"
              aria-label={`${place.title} 위시로 빼기`}
              onClick={stopAnd(() => onMoveToWish(place))}
            >
              ♥ 위시로 빼기
            </button>
          )}
          {hasCoords(place) ? (
            <a
              className="btn-link primary"
              href={gmapSearch(place)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
            >
              구글 지도 ↗
            </a>
          ) : (
            <span className="nocoord-note">📍 좌표 미정 · 수정에서 입력</span>
          )}
          {place.linkUrl && isSafeHttpUrl(place.linkUrl) && (
            <a
              className="btn-link"
              href={place.linkUrl.trim()}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
            >
              {place.linkLabel.trim() || '링크'} ↗
            </a>
          )}
        </div>
        <div className="card-actions">
          <button
            type="button"
            className="mini-btn"
            title="위로 이동"
            aria-label="위로 이동"
            disabled={!canMoveUp}
            onClick={stopAnd(() => onMove(place, -1))}
          >
            ↑
          </button>
          <button
            type="button"
            className="mini-btn"
            title="아래로 이동"
            aria-label="아래로 이동"
            disabled={!canMoveDown}
            onClick={stopAnd(() => onMove(place, 1))}
          >
            ↓
          </button>
          <button
            type="button"
            className="mini-btn"
            title="수정"
            aria-label="장소 수정"
            onClick={stopAnd(() => onEdit(place))}
          >
            ✏️
          </button>
          <button
            type="button"
            className="mini-btn danger"
            title="삭제"
            aria-label="장소 삭제"
            onClick={stopAnd(() => onDelete(place))}
          >
            🗑
          </button>
        </div>
      </div>
    </article>
  );
}
