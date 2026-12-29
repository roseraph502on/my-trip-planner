import {
  GUIDE_TABS,
  amapMarkerUrl,
  checklistAddTarget,
  currentMonth,
  foodAddTarget,
  getCityCurrentWeather,
  googleMapUrl,
  guideImgDim,
  guideImgSrc,
  shortCityName,
  spotAddTarget,
  weatherEmoji,
  type GuideAddTarget,
  type GuideCity,
  type GuideFood,
  type GuideSpot,
  type GuideTab,
} from '../data/travelGuide';
import {
  guideWishId,
  toggleGuideWish,
  useWishlist,
  wishlistItemFromFood,
  wishlistItemFromSpot,
} from '../data/wishlistStore';
import {
  buildShareUrl,
  copyTextToClipboard,
} from '../utils/router';
import { useToast } from './Toast';

interface Props {
  city: GuideCity;
  tab: GuideTab;
  onTabChange: (tab: GuideTab) => void;
  onBack: () => void;
  onAdd: (target: GuideAddTarget) => void;
}

export default function GuideCityView({ city, tab, onTabChange, onBack, onAdd }: Props) {
  const w = getCityCurrentWeather(city, currentMonth());
  const isCN = city.country === '中国';
  const push = useToast();
  const wishItems = useWishlist();
  const savedIds = new Set(wishItems.map((i) => i.id));

  const toggleWish = (kind: 'spot' | 'food', item: { id: string; name: string }) => {
    const saved = toggleGuideWish(
      kind === 'spot'
        ? wishlistItemFromSpot(city, item as GuideSpot)
        : wishlistItemFromFood(city, item as GuideFood),
    );
    push(
      saved
        ? `‘${item.name}’을(를) 나의 위시리스트에 찜했어요 ♥`
        : `‘${item.name}’을(를) 나의 위시리스트에서 뺐어요.`,
      saved ? 'ok' : 'info',
    );
  };

  // 현재 도시·탭의 고유 링크를 클립보드에 복사 (예: https://…/guide/osaka?tab=foods)
  const handleShare = async () => {
    const url = buildShareUrl({ name: 'city', cityId: city.id, tab });
    const ok = await copyTextToClipboard(url);
    if (ok) push('링크가 복사됐어요!', 'ok');
    else push('링크를 복사하지 못했어요. 주소창의 주소를 복사해 주세요.', 'error');
  };

  return (
    <main className="guide-city" aria-label={`${city.country} ${city.name} 가이드`}>
      <div className="gcity-bar">
        <button type="button" className="btn btn-ghost btn-sm" onClick={onBack}>
          ← 도시 목록
        </button>
        <span className="gcity-bar-crumb">
          {city.flag} {city.country} · {city.name}
        </span>
        <button
          type="button"
          className="btn btn-ghost btn-sm gcity-share-btn"
          onClick={() => void handleShare()}
          title="이 가이드 링크 복사"
          aria-label={`${shortCityName(city)} 가이드 링크 공유`}
        >
          <span aria-hidden="true">🔗</span> 공유
        </button>
      </div>

      <section className="city-banner" style={{ background: city.heroBg }}>
        <div className="cb-copy">
          <span className="cb-flag" aria-hidden="true">
            {city.flag}
          </span>
          <h1>
            {city.country} {city.name}
          </h1>
          <div className="cb-en">{city.en}</div>
          <p className="cb-tagline">{city.tagline}</p>
        </div>
        <div className="cb-stats">
          <div className="stat-box">
            <span className="stat-label">비행시간</span>
            <span className="stat-val">{city.stats.flight}</span>
          </div>
          <div className="stat-box">
            <span className="stat-label">화폐</span>
            <span className="stat-val">{city.stats.currency}</span>
          </div>
          <div className="stat-box">
            <span className="stat-label">전압</span>
            <span className="stat-val">{city.stats.voltage}</span>
          </div>
          <div className="stat-box">
            <span className="stat-label">시차</span>
            <span className="stat-val">{city.stats.tz}</span>
          </div>
        </div>
        <div className="cb-season">
          <span className="cb-season-item" title={`${w.month}월 평년 월평균 참고`}>
            {weatherEmoji(w.kind)} {w.text}
          </span>
          <span className="cb-sep">·</span>
          <span className="cb-season-item">✈️ 왕복 항공권 {city.flightDisplay}</span>
          <span className="cb-sep">·</span>
          <span className="cb-season-item">💰 1일 체류비 {city.dailyDisplay}</span>
        </div>
        <div className="cb-photos" aria-label={`${city.name} 사진 모음`}>
          {city.photos.map((p, i) => {
            const d = guideImgDim(p);
            return (
              <img
                key={p}
                className="cb-photo"
                src={guideImgSrc(p)}
                alt={`${shortCityName(city)} 풍경 사진 ${i + 1}`}
                loading="lazy"
                decoding="async"
                width={d[0]}
                height={d[1]}
              />
            );
          })}
        </div>
      </section>

      <nav className="gsubtabs" role="tablist" aria-label="가이드 항목">
        {GUIDE_TABS.map((t) => {
          const on = tab === t.id;
          const count =
            t.id === 'spots' ? city.spots.length : t.id === 'foods' ? city.foods.length : 0;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={on}
              className={`gsubtab${on ? ' on' : ''}`}
              onClick={() => onTabChange(t.id)}
            >
              {t.emoji} {t.label}
              {count > 0 && <span className="gsubtab-count">{count}</span>}
            </button>
          );
        })}
      </nav>

      <section className="gtab-body">
        {tab === 'spots' && (
          <div className="gplace-grid">
            {city.spots.map((s) => (
              <SpotCard
                key={s.id}
                city={city}
                spot={s}
                saved={savedIds.has(guideWishId(city.id, 'spot', s.id))}
                onToggleWish={(spot) => toggleWish('spot', spot)}
                onAdd={onAdd}
              />
            ))}
          </div>
        )}

        {tab === 'foods' && (
          <div className="gfood-grid">
            {city.foods.map((f) => (
              <FoodCard
                key={f.id}
                city={city}
                food={f}
                isCN={isCN}
                saved={savedIds.has(guideWishId(city.id, 'food', f.id))}
                onToggleWish={(food) => toggleWish('food', food)}
                onAdd={onAdd}
              />
            ))}
          </div>
        )}

        {tab === 'info' && (
          <>
            <div className="ginfo-card">
              <h2 className="ginfo-title">
                {city.country} · {city.name} 기본정보
              </h2>
              <div className="gkv-list">
                {city.info.map((row) => (
                  <div key={row.k} className="gkv-item">
                    <div className="gkv-k">{row.k}</div>
                    <div className="gkv-v">{row.v}</div>
                  </div>
                ))}
              </div>
            </div>
            <p className="guide-foot-note">
              비자·입국 규정과 환율은 출발 전 공식 안내로 한 번 더 확인하세요.
            </p>
          </>
        )}

        {tab === 'tips' && (
          <div className="gtip-list">
            {city.tips.map((t, i) => (
              <div key={`${t.title}-${i}`} className={`gtip-card${t.warn ? ' warn' : ''}`}>
                <div className="gtip-dot" aria-hidden="true">
                  {t.warn ? '!' : '✓'}
                </div>
                <div>
                  <p className="gtip-title">{t.title}</p>
                  <p className="gtip-body">{t.body}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'phrases' && (
          <div className="gphrase-grid">
            {city.phrases.map((p, i) => (
              <div key={`${p.ko}-${i}`} className="gphrase-card">
                <div className="gphrase-ko">{p.ko}</div>
                <div className="gphrase-local">{p.local}</div>
                <div className="gphrase-read">{p.read}</div>
              </div>
            ))}
          </div>
        )}

        {tab === 'checklist' && (
          <>
            <div className="ginfo-card">
              <h2 className="ginfo-title">
                {city.name} 출발 전 체크리스트 <span>{city.checklist.length}개</span>
              </h2>
              <ul className="gcheck-list">
                {city.checklist.map((item, i) => (
                  <li key={`${item}-${i}`} className="gcheck-item">
                    <span className="gcheck-text">
                      <span className="gcheck-box" aria-hidden="true">
                        ✓
                      </span>
                      {item}
                    </span>
                    <button
                      type="button"
                      className="btn btn-soft btn-sm"
                      onClick={() => onAdd(checklistAddTarget(city, item))}
                    >
                      ＋ 내 여행 체크리스트에 추가
                    </button>
                  </li>
                ))}
              </ul>
            </div>
            <p className="guide-foot-note">
              체크리스트 항목을 누르면 담으려는 여행을 고르고 ‘내 여행’ 체크리스트에 바로 넣을 수 있어요.
            </p>
          </>
        )}
      </section>

      <p className="guide-foot-note">
        항공권·체류비는 평균 참고치이며, 날씨는 오늘 날짜 기준 이번 달 평년 월평균 참고치예요. (항공권:
        왕복 이코노미 · 체류비: 식비·교통, 숙소 제외)
      </p>
    </main>
  );
}

function SpotCard({
  city,
  spot,
  saved,
  onToggleWish,
  onAdd,
}: {
  city: GuideCity;
  spot: GuideSpot;
  saved: boolean;
  onToggleWish: (spot: GuideSpot) => void;
  onAdd: (target: GuideAddTarget) => void;
}) {
  const d = guideImgDim(spot.img);
  return (
    <article className="gplace-card" data-spot-id={spot.id}>
      <div className="gp-media">
        <img
          src={guideImgSrc(spot.img)}
          alt={spot.name}
          loading="lazy"
          decoding="async"
          width={d[0]}
          height={d[1]}
        />
        <span className="gp-cat">{spot.cat}</span>
        <button
          type="button"
          className={`gwish-btn${saved ? ' on' : ''}`}
          aria-pressed={saved}
          aria-label={saved ? `${spot.name} 위시리스트에서 빼기` : `${spot.name} 위시리스트에 찜하기`}
          title={saved ? '위시리스트에서 빼기' : '위시리스트에 찜하기'}
          onClick={(e) => {
            e.stopPropagation();
            onToggleWish(spot);
          }}
        >
          <span aria-hidden="true">{saved ? '♥' : '♡'}</span>
        </button>
      </div>
      <div className="gp-body">
        <h3>{spot.name}</h3>
        {spot.local && <div className="gp-local">{spot.local}</div>}
        <p className="gp-desc">{spot.desc}</p>
        <div className="gp-meta">
          {spot.time && <span className="gpill">⏱ {spot.time}</span>}
          {spot.tip && <span className="gpill tip">💡 {spot.tip}</span>}
        </div>
        <div className="gp-actions">
          <button
            type="button"
            className="btn btn-primary btn-sm gadd-btn"
            onClick={() => onAdd(spotAddTarget(city, spot))}
          >
            ＋ 내 여행에 담기
          </button>
        </div>
      </div>
    </article>
  );
}

function FoodCard({
  city,
  food,
  isCN,
  saved,
  onToggleWish,
  onAdd,
}: {
  city: GuideCity;
  food: GuideFood;
  isCN: boolean;
  saved: boolean;
  onToggleWish: (food: GuideFood) => void;
  onAdd: (target: GuideAddTarget) => void;
}) {
  return (
    <article className="gfood-card" data-food-id={food.id}>
      <div className="gf-head">
        <button
          type="button"
          className={`gwish-btn gf-wish-btn${saved ? ' on' : ''}`}
          aria-pressed={saved}
          aria-label={saved ? `${food.name} 위시리스트에서 빼기` : `${food.name} 위시리스트에 찜하기`}
          title={saved ? '위시리스트에서 빼기' : '위시리스트에 찜하기'}
          onClick={(e) => {
            e.stopPropagation();
            onToggleWish(food);
          }}
        >
          <span aria-hidden="true">{saved ? '♥' : '♡'}</span>
        </button>
        <h3>{food.name}</h3>
        {food.local && <div className="gp-local">{food.local}</div>}
        <p className="gp-desc">{food.desc}</p>
        <div className="gp-meta">
          {food.price && <span className="gpill">💴 {food.price}</span>}
          {food.tip && <span className="gpill tip">💡 {food.tip}</span>}
        </div>
      </div>
      <div className="gf-places">
        <div className="gf-places-label">
          추천 맛집 {food.places.length}곳 · 실측 좌표
        </div>
        <ul className="gf-list">
          {food.places.map((p, i) => (
            <li key={`${p.name}-${i}`} className="gf-place">
              <div className="gfp-name">{p.name}</div>
              <div className="gfp-area">{p.area}</div>
              <div className="gfp-menu">{p.menu}</div>
              <div className="gfp-actions">
                {isCN ? (
                  <a
                    className="btn-link primary"
                    href={amapMarkerUrl({ lat: p.lat, lng: p.lng, name: p.name })}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={`고덕지도에서 ${p.name} 보기`}
                  >
                    📍 고덕지도로 보기 ↗
                  </a>
                ) : (
                  <a
                    className="btn-link primary"
                    href={googleMapUrl(p)}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={`구글 지도에서 ${p.name} 보기`}
                  >
                    📍 구글 지도로 보기 ↗
                  </a>
                )}
                {isCN && (
                  <a
                    className="btn-link"
                    href={googleMapUrl(p)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    구글 지도 ↗
                  </a>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>
      <div className="gf-foot">
        <button
          type="button"
          className="btn btn-primary btn-sm gadd-btn"
          onClick={() => onAdd(foodAddTarget(city, food))}
        >
          ＋ 내 여행에 담기
        </button>
      </div>
    </article>
  );
}
