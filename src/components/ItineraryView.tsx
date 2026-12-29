import { Fragment, useEffect, useMemo } from 'react';
import type { DayKey } from '../constants';
import type { Place } from '../types';
import type { DayMeta } from '../utils/date';
import { fmtDist, hasCoords, haversine } from '../utils/geo';
import PlaceCard from './PlaceCard';
import type { ActivePlace } from './MapView';

interface Props {
  places: Place[]; // 전체 장소 (day, order 순) — day 0(위시)은 제외되고 들어온다
  daysMeta: DayMeta[];
  dayTitles: Record<string, string>;
  activeDay: DayKey;
  active: ActivePlace | null;
  onCardClick: (place: Place) => void;
  onAddPlace: (day: number) => void;
  onEditPlace: (place: Place) => void;
  onDeletePlace: (place: Place) => void;
  onMovePlace: (place: Place, dir: -1 | 1) => void;
  /** ♥ 위시로 빼기 (day: 0) */
  onMoveToWish: (place: Place) => void;
}

interface Section {
  key: string;
  day: number | null; // null = 기간 외
  meta: DayMeta | null;
  title: string;
  items: Place[];
}

export default function ItineraryView({
  places,
  daysMeta,
  dayTitles,
  activeDay,
  active,
  onCardClick,
  onAddPlace,
  onEditPlace,
  onDeletePlace,
  onMovePlace,
  onMoveToWish,
}: Props) {
  const numDays = daysMeta.length;
  // day === 0 은 위시리스트 전용 — 일정·번호·거리 계산에 절대 섞지 않는다.
  const schedulePlaces = useMemo(() => places.filter((p) => p.day >= 1), [places]);

  const byDay = useMemo(() => {
    const map = new Map<number, Place[]>();
    for (const p of schedulePlaces) {
      const arr = map.get(p.day) ?? [];
      arr.push(p);
      map.set(p.day, arr);
    }
    return map;
  }, [schedulePlaces]);

  const extraPlaces = useMemo(
    () => schedulePlaces.filter((p) => p.day > numDays),
    [schedulePlaces, numDays],
  );

  const globalNum = useMemo(() => {
    const map = new Map<string, number>();
    schedulePlaces.forEach((p, i) => map.set(p.id, i + 1));
    return map;
  }, [schedulePlaces]);

  const sections: Section[] = useMemo(() => {
    const list: Section[] = [];
    const pushDay = (meta: DayMeta) => {
      list.push({
        key: `d${meta.day}`,
        day: meta.day,
        meta,
        title: dayTitles[String(meta.day)] ?? '',
        items: byDay.get(meta.day) ?? [],
      });
    };
    if (activeDay === 'all') {
      daysMeta.forEach(pushDay);
    } else if (typeof activeDay === 'number') {
      const meta = daysMeta[activeDay - 1];
      if (meta) pushDay(meta);
    }
    if ((activeDay === 'all' || activeDay === 'extra') && extraPlaces.length > 0) {
      list.push({
        key: 'extra',
        day: null,
        meta: null,
        title: '여행 기간 외',
        items: extraPlaces,
      });
    }
    return list;
  }, [activeDay, byDay, daysMeta, dayTitles, extraPlaces]);

  // 핀을 클릭했을 때 해당 카드가 보이도록 스크롤
  useEffect(() => {
    if (!active || active.source !== 'marker') return;
    const el = document.getElementById(`place-card-${active.id}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [active]);

  if (sections.length === 0) {
    return (
      <section className="content-empty">
        <p>표시할 일정이 없어요.</p>
      </section>
    );
  }

  return (
    <div className="itinerary">
      {sections.map((sec) => {
        const totalDist = sec.items.reduce((sum, p, i) => {
          if (i === 0 || !hasCoords(sec.items[i - 1]) || !hasCoords(p)) return sum;
          return sum + haversine(sec.items[i - 1], p);
        }, 0);
        return (
          <section key={sec.key} className="day-section">
            <div className="day-head">
              <span className="dbadge">{sec.day ? `DAY ${sec.day}` : '기간 외'}</span>
              <div className="dinfo">
                <div className="ddate">
                  {sec.meta ? `${sec.meta.md} (${sec.meta.dow})` : '여행 날짜 범위 밖의 장소'}
                </div>
                {sec.title && <div className="dtitle">{sec.title}</div>}
              </div>
              <div className="dstats">
                {sec.items.length}곳
                {sec.items.length > 1 && totalDist > 0 && (
                  <>
                    <br />
                    직선 {fmtDist(totalDist)}
                  </>
                )}
              </div>
            </div>

            <div className="timeline">
              {sec.items.length === 0 && sec.day === null && (
                <p className="empty-day">기간 외 장소가 없어요.</p>
              )}
              {sec.items.map((p, i) => (
                <Fragment key={p.id}>
                  {i > 0 && hasCoords(sec.items[i - 1]) && hasCoords(p) && (
                    <div className="leg">
                      <span>{fmtDist(haversine(sec.items[i - 1], p))}</span>
                    </div>
                  )}
                  <PlaceCard
                    place={p}
                    num={
                      activeDay === 'all' ? (globalNum.get(p.id) ?? i + 1) : i + 1
                    }
                    active={active?.id === p.id}
                    canMoveUp={i > 0}
                    canMoveDown={i < sec.items.length - 1}
                    onClick={onCardClick}
                    onEdit={onEditPlace}
                    onDelete={onDeletePlace}
                    onMove={onMovePlace}
                    onMoveToWish={onMoveToWish}
                  />
                </Fragment>
              ))}
            </div>

            {sec.day !== null ? (
              <button type="button" className="add-place-btn" onClick={() => onAddPlace(sec.day as number)}>
                + {activeDay === 'all' ? `DAY ${sec.day}에 ` : '이 날에 '}장소 추가
              </button>
            ) : (
              <p className="extra-hint">
                여행 기간을 늘리거나, 장소를 수정해 날짜 안의 일차로 옮겨 주세요.
              </p>
            )}
          </section>
        );
      })}
    </div>
  );
}
