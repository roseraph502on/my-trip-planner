import { useEffect, useMemo, useState } from 'react';
import { CATS } from '../constants';
import type { PlannerApi } from '../data/plannerApi';
import {
  foodAddTarget,
  getGuideCity,
  spotAddTarget,
  type GuideAddTarget,
  type GuideCity,
} from '../data/travelGuide';
import {
  addCustomWish,
  removeWishlistItem,
  updateCustomWish,
  useWishlist,
  type CustomWishInput,
  type WishlistItem,
} from '../data/wishlistStore';
import { gmapSearch, hasCoords, isSafeHttpUrl } from '../utils/geo';
import AddToTripDialog from './AddToTripDialog';
import CustomWishDialog from './CustomWishDialog';
import { useToast } from './Toast';

interface Props {
  api: PlannerApi;
  onClose: () => void;
  onOpenPlanner: (tripId?: string) => void;
}

type Filter = 'all' | 'guide' | 'custom';

interface AddState {
  target: GuideAddTarget;
  city: GuideCity | null;
  sourceLabel?: { flag: string; name: string };
}

type DialogState = { kind: 'none' } | { kind: 'create' } | { kind: 'edit'; item: WishlistItem };

interface WishGroup {
  key: string;
  flag: string;
  cityName: string;
  regionLabel: string;
  items: WishlistItem[];
}

function mapLinkFor(item: WishlistItem): { href: string; label: string } | null {
  if (hasCoords(item)) return { href: gmapSearch(item), label: '📍 지도 보기 ↗' };
  if (item.linkUrl && isSafeHttpUrl(item.linkUrl)) {
    return { href: item.linkUrl.trim(), label: '🔗 링크 보기 ↗' };
  }
  if (item.mapQuery) {
    return {
      href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.mapQuery)}`,
      label: '📍 지도 보기 ↗',
    };
  }
  return null;
}

function buildAddState(item: WishlistItem): AddState {
  if (item.source === 'guide' && item.guide) {
    const city = getGuideCity(item.guide.cityId);
    if (city) {
      if (item.guide.kind === 'spot') {
        const spot = city.spots.find((s) => s.id === item.guide!.refId);
        if (spot) return { target: spotAddTarget(city, spot), city };
      } else {
        const food = city.foods.find((f) => f.id === item.guide!.refId);
        if (food) return { target: foodAddTarget(city, food), city };
      }
    }
  }
  return {
    target: {
      kind: 'place',
      title: item.title,
      category: item.category,
      subtitle: item.source === 'guide' ? '가이드 찜' : '직접 추가',
      options: [
        {
          label: item.title,
          sub: [item.cityName, item.addr].filter(Boolean).join(' · ').slice(0, 90),
          lat: item.lat,
          lng: item.lng,
          addr: item.addr || item.cityName,
          memo: item.memo,
        },
      ],
    },
    city: null,
    sourceLabel: { flag: item.flag || '📌', name: item.cityName || '내 위시리스트' },
  };
}

/** 글로벌 ‘나의 위시리스트’ — 가이드 ♥ 찜 + 직접 추가한 장소를 한 화면에서 관리 */
export default function MyWishlist({ api, onClose, onOpenPlanner }: Props) {
  const push = useToast();
  const items = useWishlist();
  const [filter, setFilter] = useState<Filter>('all');
  const [dialog, setDialog] = useState<DialogState>({ kind: 'none' });
  const [addState, setAddState] = useState<AddState | null>(null);

  // 페이지 스크롤 잠금 + Esc 로 닫기 (모달이 열려 있으면 모달만 닫는다)
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (dialog.kind !== 'none' || addState) return;
      onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [dialog, addState, onClose]);

  const counts = useMemo(
    () => ({
      all: items.length,
      guide: items.filter((i) => i.source === 'guide').length,
      custom: items.filter((i) => i.source === 'custom').length,
    }),
    [items],
  );

  const groups: WishGroup[] = useMemo(() => {
    const filtered = filter === 'all' ? items : items.filter((i) => i.source === filter);
    const map = new Map<string, WishGroup>();
    for (const it of filtered) {
      const key = it.cityKey || (it.source === 'guide' ? it.cityName : 'custom:__none__');
      const g =
        map.get(key) ??
        ({
          key,
          flag: it.flag || '📍',
          cityName: it.cityName || '지역 미정',
          regionLabel: it.regionLabel || it.cityName || '지역 미정',
          items: [],
        } satisfies WishGroup);
      g.items.push(it);
      map.set(key, g);
    }
    return Array.from(map.values());
  }, [items, filter]);

  const handleRemove = (item: WishlistItem) => {
    removeWishlistItem(item.id);
    push(
      item.source === 'guide'
        ? `‘${item.title}’을(를) 위시리스트에서 해제했어요.`
        : `‘${item.title}’을(를) 위시리스트에서 삭제했어요.`,
      item.source === 'guide' ? 'info' : 'ok',
    );
  };

  const handleSaveCustom = (input: CustomWishInput) => {
    if (dialog.kind === 'edit') {
      updateCustomWish(dialog.item.id, input);
      push('위시 장소를 수정했어요.', 'ok');
    } else {
      addCustomWish(input);
      push(`‘${input.title}’을(를) 나의 위시리스트에 추가했어요.`, 'ok');
    }
  };

  const filterTabs: Array<{ key: Filter; label: string }> = [
    { key: 'all', label: '전체' },
    { key: 'guide', label: '가이드 찜' },
    { key: 'custom', label: '직접 추가' },
  ];

  return (
    <div className="wish-page" role="dialog" aria-modal="true" aria-label="나의 위시리스트">
      <header className="appbar wish-appbar">
        <div className="appbar-left">
          <button type="button" className="btn btn-ghost btn-sm wish-back-btn" onClick={onClose}>
            ← 돌아가기
          </button>
          <span className="wish-page-title">
            <span className="wh-heart" aria-hidden="true">
              ♥
            </span>{' '}
            나의 위시리스트
            <span className="wish-total">{items.length}</span>
          </span>
        </div>
        <div className="appbar-right">
          <button
            type="button"
            className="btn btn-primary btn-sm wish-add-custom"
            onClick={() => setDialog({ kind: 'create' })}
          >
            + 직접 장소 추가
          </button>
        </div>
      </header>

      <main className="wish-main">
        <section className="wish-hero">
          <h1>나의 위시리스트</h1>
          <p className="wish-lead">
            여행 가이드에서 ♥ 찜한 곳과 직접 적어 둔 곳을 한곳에 모았어요.{' '}
            <b>+ 내 여행에 담기</b>로 내 여행의 <b>위시리스트(날짜 미정)</b>나 DAY 일정에 바로 넣어
            보세요.
          </p>
        </section>

        <div className="wish-filters" role="tablist" aria-label="위시리스트 필터">
          {filterTabs.map((f) => (
            <button
              key={f.key}
              type="button"
              role="tab"
              aria-selected={filter === f.key}
              className={`wish-filter${filter === f.key ? ' on' : ''}`}
              onClick={() => setFilter(f.key)}
            >
              {f.label}
              <span className="wish-filter-count">{counts[f.key]}</span>
            </button>
          ))}
        </div>

        {items.length === 0 ? (
          <div className="wish-empty">
            <div className="wish-empty-emoji" aria-hidden="true">
              ♡
            </div>
            <h3>아직 위시리스트가 비어 있어요</h3>
            <p>
              <b>세계 여행 가이드</b>에서 마음에 드는 명소·먹거리의 <b>♡</b>를 누르거나, 위의{' '}
              <b>+ 직접 장소 추가</b>로 가고 싶은 곳을 적어 보세요.
            </p>
          </div>
        ) : groups.length === 0 ? (
          <div className="wish-empty">
            <div className="wish-empty-emoji" aria-hidden="true">
              ♡
            </div>
            <h3>이 필터에는 항목이 없어요</h3>
            <p>다른 필터를 골라 보세요.</p>
            <button type="button" className="btn btn-soft btn-sm" onClick={() => setFilter('all')}>
              전체 보기
            </button>
          </div>
        ) : (
          groups.map((g) => (
            <section key={g.key} className="wish-group" aria-label={`${g.cityName} 위시`}>
              <div className="wish-group-head">
                <h2>
                  <span aria-hidden="true">{g.flag}</span> {g.cityName}
                  <small>{g.items.length}곳</small>
                </h2>
                {g.regionLabel && g.regionLabel !== g.cityName && (
                  <span className="wish-group-sub">{g.regionLabel}</span>
                )}
              </div>
              <ul className="wish-list">
                {g.items.map((item) => {
                  const cat = CATS[item.category];
                  const link = mapLinkFor(item);
                  return (
                    <li key={item.id}>
                      <article
                        className="wish-item"
                        data-wish-id={item.id}
                        data-source={item.source}
                      >
                        <div className="wish-item-head">
                          <span
                            className="chip"
                            style={{ color: cat.color, background: cat.soft, borderColor: cat.border }}
                          >
                            {cat.emoji} {cat.name}
                          </span>
                          <span className={`wish-src ${item.source}`}>
                            {item.source === 'guide' ? '가이드 찜' : '직접 추가'}
                          </span>
                        </div>
                        <h3>{item.title}</h3>
                        {item.addr && <p className="wish-addr">📍 {item.addr}</p>}
                        {item.memo && <p className="wish-memo">{item.memo}</p>}
                        <div className="wish-item-foot">
                          <div className="wish-links">
                            {link && (
                              <a
                                className="btn-link primary"
                                href={link.href}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                {link.label}
                              </a>
                            )}
                            {hasCoords(item) && item.linkUrl && isSafeHttpUrl(item.linkUrl) && (
                              <a
                                className="btn-link"
                                href={item.linkUrl.trim()}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                🔗 링크 ↗
                              </a>
                            )}
                          </div>
                          <div className="wish-actions">
                            <button
                              type="button"
                              className="btn btn-primary btn-sm wish-to-trip"
                              onClick={() => setAddState(buildAddState(item))}
                            >
                              + 내 여행에 담기
                            </button>
                            {item.source === 'custom' && (
                              <button
                                type="button"
                                className="btn btn-soft btn-sm wish-edit"
                                onClick={() => setDialog({ kind: 'edit', item })}
                              >
                                ✏️ 수정
                              </button>
                            )}
                            {item.source === 'guide' ? (
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm wish-remove"
                                onClick={() => handleRemove(item)}
                                title="위시리스트에서 해제"
                              >
                                ♥ 해제
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm wish-remove danger"
                                onClick={() => handleRemove(item)}
                                title="위시리스트에서 삭제"
                              >
                                🗑 삭제
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))
        )}

        <p className="guide-foot-note">
          ♥ 찜과 직접 추가한 장소는 이 브라우저에만 저장돼요(localStorage). 로그인 전에도 그대로
          유지되고, ‘+ 내 여행에 담기’로 담은 장소는 내 여행의 places(day: 0 = 위시리스트)에
          저장돼요.
        </p>
      </main>

      {addState && (
        <AddToTripDialog
          api={api}
          city={addState.city}
          sourceLabel={addState.sourceLabel}
          target={addState.target}
          defaultDay={0}
          onClose={() => setAddState(null)}
          onOpenPlanner={onOpenPlanner}
        />
      )}
      {dialog.kind === 'create' && (
        <CustomWishDialog
          mode="create"
          onSave={handleSaveCustom}
          onClose={() => setDialog({ kind: 'none' })}
        />
      )}
      {dialog.kind === 'edit' && (
        <CustomWishDialog
          mode="edit"
          initial={dialog.item}
          onSave={handleSaveCustom}
          onClose={() => setDialog({ kind: 'none' })}
        />
      )}
    </div>
  );
}
