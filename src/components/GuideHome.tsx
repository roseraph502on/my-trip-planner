import { useMemo, type KeyboardEvent } from 'react';
import {
  GUIDE_CITIES,
  GUIDE_REGION_LABEL,
  GUIDE_REGIONS,
  GUIDE_SORTS,
  cityRegion,
  citySearchText,
  cityTempMid,
  currentMonth,
  getCityCurrentWeather,
  guideImgDim,
  guideImgSrc,
  shortCityName,
  weatherEmoji,
  type GuideCity,
  type GuideRegionId,
} from '../data/travelGuide';
import { defaultSortDir, replaceRoute, useRoute, type GuideRegionKey } from '../utils/router';

type SortId = (typeof GUIDE_SORTS)[number]['id'];
type SortDir = 'asc' | 'desc';

interface Props {
  onOpenCity: (cityId: string) => void;
}

const TOTAL_SPOTS = GUIDE_CITIES.reduce((n, c) => n + c.spots.length, 0);
const TOTAL_PLACES = GUIDE_CITIES.reduce(
  (n, c) => n + c.foods.reduce((m, f) => m + (f.places?.length ?? 0), 0),
  0,
);

export default function GuideHome({ onOpenCity }: Props) {
  // 필터·정렬·검색은 URL(`/guide?region=&sort=&dir=&q=`)을 단일 상태로 사용한다.
  const route = useRoute();
  const routeQ = route.name === 'guide' ? route : null;
  const region: GuideRegionId = routeQ?.region ?? 'all';
  const sort: SortId = routeQ?.sort ?? 'default';
  const dir: SortDir =
    routeQ?.dir ?? (sort === 'default' ? 'asc' : defaultSortDir(sort));
  const query = routeQ?.q ?? '';
  const month = currentMonth();

  const applyFilters = (
    next: Partial<{ region: GuideRegionId; sort: SortId; dir: SortDir; query: string }>,
  ) => {
    const nRegion = next.region ?? region;
    const nSort = next.sort ?? sort;
    let nDir: SortDir = next.dir ?? dir;
    if (next.sort !== undefined && next.sort !== sort) {
      const def = GUIDE_SORTS.find((s) => s.id === next.sort);
      nDir = next.sort === 'default' ? 'asc' : (def?.defaultDir ?? 'asc');
    }
    const nQuery = next.query ?? query;
    const regionKey: GuideRegionKey | null =
      nRegion === 'chinese' || nRegion === 'japan' || nRegion === 'europe' ? nRegion : null;
    replaceRoute({
      name: 'guide',
      region: regionKey,
      sort: nSort === 'default' ? null : nSort,
      dir: nSort === 'default' ? null : nDir,
      q: nQuery ? nQuery : null,
    });
  };

  const regionCounts = useMemo(() => {
    const counts: Record<string, number> = { all: GUIDE_CITIES.length };
    for (const c of GUIDE_CITIES) {
      const r = cityRegion(c);
      counts[r] = (counts[r] ?? 0) + 1;
    }
    return counts;
  }, []);

  const list = useMemo(() => {
    let out = GUIDE_CITIES.slice();
    if (region !== 'all') out = out.filter((c) => cityRegion(c) === region);
    const q = query.trim().toLowerCase();
    if (q) out = out.filter((c) => citySearchText(c).includes(q));
    const mul = dir === 'desc' ? -1 : 1;
    if (sort === 'flight') out.sort((a, b) => (a.flightPrice - b.flightPrice) * mul);
    if (sort === 'cost') out.sort((a, b) => (a.dailyCost - b.dailyCost) * mul);
    if (sort === 'weather') {
      out.sort((a, b) => {
        const diff = cityTempMid(a, month) - cityTempMid(b, month);
        if (diff !== 0) return diff * mul;
        return (
          Number(getCityCurrentWeather(b, month).best) - Number(getCityCurrentWeather(a, month).best)
        );
      });
    }
    return out;
  }, [region, sort, dir, query, month]);

  const bestCount = useMemo(
    () => GUIDE_CITIES.filter((c) => getCityCurrentWeather(c, month).best).length,
    [month],
  );

  const noteParts: string[] = [];
  if (query.trim()) noteParts.push(`‘${query.trim()}’ 검색 결과`);
  if (region !== 'all') noteParts.push(GUIDE_REGION_LABEL[region] ?? region);
  if (sort !== 'default') {
    const def = GUIDE_SORTS.find((s) => s.id === sort);
    if (def?.toggle) {
      noteParts.push(`${def.label} ${dir === 'asc' ? def.ascLabel + ' (↓)' : def.descLabel + ' (↑)'}`);
    }
  }
  const note = noteParts.length ? `${noteParts.join(' · ')} · ${list.length}곳` : '';

  const handleSort = (id: SortId) => {
    const def = GUIDE_SORTS.find((s) => s.id === id);
    if (!def) return;
    if (!def.toggle) {
      applyFilters({ sort: 'default' });
      return;
    }
    if (sort === id) {
      applyFilters({ dir: dir === 'asc' ? 'desc' : 'asc' });
    } else {
      applyFilters({ sort: id });
    }
  };

  const onCardKey = (e: KeyboardEvent<HTMLElement>, id: string) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onOpenCity(id);
    }
  };

  return (
    <main className="guide-main" aria-label="세계 여행 가이드">
      <section className="guide-hero">
        <div className="gh-copy">
          <p className="kicker">TRIPLE GUIDE · 36 CITIES</p>
          <h1>🌍 세계 여행 가이드</h1>
          <p className="gh-lead">
            도시별 명소·먹거리·기본정보·꿀팁·회화·체크리스트를 한눈에 보고, 마음에 드는 곳은{' '}
            <b>＋ 내 여행에 담기</b>로 일정과 지도에 바로 넣어요.
          </p>
        </div>
        <div className="gh-stats" aria-label="가이드 요약">
          <span className="gh-stat">
            <b>{GUIDE_CITIES.length}</b>개 도시
          </span>
          <span className="gh-stat">
            <b>{TOTAL_SPOTS}</b>곳 명소
          </span>
          <span className="gh-stat">
            <b>{TOTAL_PLACES}</b>곳 먹거리
          </span>
          <span className="gh-stat gh-stat-weather" title={`${month}월 평년 월평균 기준`}>
            {weatherEmoji('sun')} <b>{month}월</b> 평년 날씨 · 지금 여행 적기 <b>{bestCount}</b>곳
          </span>
        </div>
      </section>

      <section className="guide-controls" aria-label="필터와 검색">
        <div className="guide-region-tabs" role="tablist" aria-label="지역 선택">
          {GUIDE_REGIONS.map((r) => {
            const on = region === r.id;
            return (
              <button
                key={r.id}
                type="button"
                role="tab"
                aria-selected={on}
                className={`grt-btn${on ? ' on' : ''}`}
                onClick={() => applyFilters({ region: r.id })}
              >
                {r.label}
                <span className="grt-count">{regionCounts[r.id] ?? 0}</span>
              </button>
            );
          })}
        </div>
        <div className="guide-search">
          <span className="gs-ico" aria-hidden="true">
            🔍
          </span>
          <input
            type="search"
            value={query}
            onChange={(e) => applyFilters({ query: e.target.value })}
            placeholder="도시·명소·음식 이름으로 검색 (예: 오사카, 온천)"
            aria-label="여행지 검색"
          />
          {query && (
            <button
              type="button"
              className="gs-clear"
              aria-label="검색어 지우기"
              onClick={() => applyFilters({ query: '' })}
            >
              ✕
            </button>
          )}
        </div>
      </section>

      <div className="guide-sort-row">
        <div className="guide-sort-chips" role="group" aria-label="정렬">
          {GUIDE_SORTS.map((s) => {
            const on = sort === s.id;
            const arrow = s.toggle
              ? on
                ? dir === 'asc'
                  ? '↓'
                  : '↑'
                : '↕'
              : '';
            return (
              <button
                key={s.id}
                type="button"
                className={`gsc-btn${on ? ' on' : ''}`}
                aria-pressed={on}
                onClick={() => handleSort(s.id)}
              >
                {s.label}
                {s.toggle && <span className="sort-arrow">{arrow}</span>}
              </button>
            );
          })}
        </div>
        <p className="guide-note" role="status">
          {note}
        </p>
      </div>

      {list.length === 0 ? (
        <div className="guide-empty">
          {query.trim() ? (
            <>
              <h3>‘{query.trim()}’ 검색 결과가 없어요</h3>
              <p>도시 이름이나 명소·음식 이름으로 다시 찾아보세요.</p>
            </>
          ) : (
            <>
              <h3>조건에 맞는 도시가 없어요</h3>
              <p>다른 지역을 골라 보세요.</p>
            </>
          )}
          <button type="button" className="btn btn-soft" onClick={() => applyFilters({ query: '', region: 'all' })}>
            전체 도시 보기
          </button>
        </div>
      ) : (
        <section className="guide-grid" aria-label="여행지 목록">
          {list.map((c) => (
            <CityCard key={c.id} city={c} month={month} onOpen={onOpenCity} onKey={onCardKey} />
          ))}
        </section>
      )}

      <p className="guide-foot-note">
        항공권은 왕복 이코노미 참고가, 체류비는 식비·교통 기준(숙소 제외) 평균 참고치예요. 날씨는 오늘
        날짜 기준 이번 달 평년 월평균 참고치이며 실제 가격·날씨는 시기와 예약 조건에 따라 달라질 수
        있어요.
      </p>
    </main>
  );
}

function CityCard({
  city,
  month,
  onOpen,
  onKey,
}: {
  city: GuideCity;
  month: number;
  onOpen: (id: string) => void;
  onKey: (e: KeyboardEvent<HTMLElement>, id: string) => void;
}) {
  const w = getCityCurrentWeather(city, month);
  const coverPath = city.photos[0] ?? city.spots[0]?.img ?? '';
  const cover = guideImgSrc(coverPath);
  const dim = guideImgDim(coverPath);
  const regionLabel = GUIDE_REGION_LABEL[cityRegion(city)] ?? '';
  return (
    <article
      className="gcity-card"
      role="button"
      tabIndex={0}
      data-city-id={city.id}
      aria-label={`${city.country} ${city.name} 가이드 열기`}
      onClick={() => onOpen(city.id)}
      onKeyDown={(e) => onKey(e, city.id)}
    >
      <div className="gcity-media">
        <img
          src={cover}
          alt={`${shortCityName(city)} 대표 사진`}
          loading="lazy"
          decoding="async"
          width={dim[0]}
          height={dim[1]}
        />
        <span className="gcity-region">{regionLabel}</span>
        {w.best && <span className="gcity-best">지금 여행 적기</span>}
      </div>
      <div className="gcity-body">
        <div className="gcity-title">
          <span className="gcity-flag" aria-hidden="true">
            {city.flag}
          </span>
          <div className="gcity-names">
            <h2>{city.name}</h2>
            <div className="gcity-en">
              {city.country} · {city.en}
            </div>
          </div>
        </div>
        <p className="gcity-desc">{city.tagline}</p>
        <div className="gcity-chips">
          <span className="gchip" title={`${month}월 평년 월평균 참고`}>
            {weatherEmoji(w.kind)} {w.text}
          </span>
          <span className="gchip">✈️ 왕복 {city.flightDisplay}</span>
          <span className="gchip">💰 1일 {city.dailyDisplay}</span>
        </div>
        <div className="gcity-foot">
          <span>
            명소 {city.spots.length} · 먹거리 {city.foods.length}
          </span>
          <span className="gcity-open">가이드 보기 →</span>
        </div>
      </div>
    </article>
  );
}
