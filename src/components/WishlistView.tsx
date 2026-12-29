import { useEffect, type KeyboardEvent, type MouseEvent } from 'react';
import { CATS } from '../constants';
import type { Place } from '../types';
import type { DayMeta } from '../utils/date';
import { gmapSearch, hasCoords, isSafeHttpUrl } from '../utils/geo';
import type { ActivePlace } from './MapView';

interface Props {
  /** day === 0 (위시리스트) 장소만 (order 순) */
  places: Place[];
  daysMeta: DayMeta[];
  active: ActivePlace | null;
  onCardClick: (place: Place) => void;
  onAddWish: () => void;
  onEditPlace: (place: Place) => void;
  onDeletePlace: (place: Place) => void;
  onMovePlace: (place: Place, dir: -1 | 1) => void;
  onMoveToDay: (place: Place, day: number) => void;
}

/** 여행 상세 ‘위시’ 탭 — day: 0 에 모아 둔 장소를 DAY 1..N 일정으로 한 번에 옮긴다 */
export default function WishlistView({
  places,
  daysMeta,
  active,
  onCardClick,
  onAddWish,
  onEditPlace,
  onDeletePlace,
  onMovePlace,
  onMoveToDay,
}: Props) {
  // 지도 ♥ 핀을 클릭하면 해당 위시 카드로 스크롤
  useEffect(() => {
    if (!active || active.source !== 'marker') return;
    const el = document.getElementById(`wish-card-${active.id}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [active]);

  return (
    <div className="wish-tab">
      <div className="wish-tab-head">
        <div className="wish-tab-copy">
          <h2 className="wish-tab-title">
            <span aria-hidden="true">♥</span> 여행 위시리스트
          </h2>
          <p className="wish-tab-sub">
            가고 싶은 곳을 날짜 없이 모아 두고, <b>DAY 1~{daysMeta.length}</b> 버튼으로 일정에
            바로 옮겨요.
          </p>
        </div>
        <button type="button" className="btn btn-primary btn-sm wish-add-place" onClick={onAddWish}>
          + 위시 장소 추가
        </button>
      </div>

      {places.length === 0 ? (
        <div className="wish-empty">
          <div className="wish-empty-emoji" aria-hidden="true">
            ♡
          </div>
          <h3>아직 위시 장소가 없어요</h3>
          <p>
            <b>+ 위시 장소 추가</b>로 가고 싶은 곳을 모아 보세요. 여행 가이드에서{' '}
            <b>＋ 내 여행에 담기</b>를 누르고 <b>♥ 위시리스트 (날짜 미정)</b>을 고르면 여기에 바로
            담겨요.
          </p>
          <button type="button" className="btn btn-soft btn-sm" onClick={onAddWish}>
            + 첫 위시 장소 추가
          </button>
        </div>
      ) : (
        <ul className="wish-trip-list">
          {places.map((p, i) => {
            const cat = CATS[p.category];
            const isActive = active?.id === p.id;
            const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
              if (e.target !== e.currentTarget) return;
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onCardClick(p);
              }
            };
            const stopAnd = (fn: () => void) => (e: MouseEvent) => {
              e.stopPropagation();
              fn();
            };
            return (
              <li key={p.id}>
                <article
                  id={`wish-card-${p.id}`}
                  className={`wish-card${isActive ? ' active' : ''}`}
                  role="button"
                  tabIndex={0}
                  aria-label={`${p.title} 위시 장소`}
                  aria-pressed={isActive}
                  onClick={() => onCardClick(p)}
                  onKeyDown={onKeyDown}
                >
                  <div className="wish-card-head">
                    <span className="wish-heart-badge" aria-hidden="true">
                      ♥
                    </span>
                    <h3>{p.title}</h3>
                    <span
                      className="chip"
                      style={{ color: cat.color, background: cat.soft, borderColor: cat.border }}
                    >
                      {cat.emoji} {cat.name}
                    </span>
                  </div>
                  {p.addr && <p className="addr">📍 {p.addr}</p>}
                  {p.memo && <p className="memo">{p.memo}</p>}

                  <div className="wish-card-foot">
                    <div className="links">
                      {hasCoords(p) ? (
                        <a
                          className="btn-link primary"
                          href={gmapSearch(p)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                        >
                          구글 지도 ↗
                        </a>
                      ) : (
                        <span className="nocoord-note">📍 좌표 미정 · 수정에서 입력</span>
                      )}
                      {p.linkUrl && isSafeHttpUrl(p.linkUrl) && (
                        <a
                          className="btn-link"
                          href={p.linkUrl.trim()}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {p.linkLabel.trim() || '링크'} ↗
                        </a>
                      )}
                    </div>
                    <div className="card-actions">
                      <button
                        type="button"
                        className="mini-btn"
                        title="위로 이동"
                        aria-label="위로 이동"
                        disabled={i === 0}
                        onClick={stopAnd(() => onMovePlace(p, -1))}
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        className="mini-btn"
                        title="아래로 이동"
                        aria-label="아래로 이동"
                        disabled={i === places.length - 1}
                        onClick={stopAnd(() => onMovePlace(p, 1))}
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        className="mini-btn"
                        title="수정"
                        aria-label="장소 수정"
                        onClick={stopAnd(() => onEditPlace(p))}
                      >
                        ✏️
                      </button>
                      <button
                        type="button"
                        className="mini-btn danger"
                        title="삭제"
                        aria-label="장소 삭제"
                        onClick={stopAnd(() => onDeletePlace(p))}
                      >
                        🗑
                      </button>
                    </div>
                  </div>

                  <div className="wish-day-row" role="group" aria-label="일차로 옮기기">
                    <span className="wish-day-label">일정으로 옮기기</span>
                    <div className="wish-day-btns">
                      {daysMeta.map((d) => (
                        <button
                          key={d.day}
                          type="button"
                          className="wish-day-btn"
                          title={`DAY ${d.day} (${d.short})로 옮기기`}
                          aria-label={`DAY ${d.day} (${d.short})로 옮기기`}
                          onClick={stopAnd(() => onMoveToDay(p, d.day))}
                        >
                          <b>DAY {d.day}</b>
                          <small>{d.short}</small>
                        </button>
                      ))}
                    </div>
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
