import { useEffect, useMemo, useRef } from 'react';
import L from '../utils/leafletGlobal';
import 'leaflet.markercluster';
import { CATS, TILE_ATTRIBUTION, TILE_URL, type DayKey } from '../constants';
import type { Place } from '../types';
import type { DayMeta } from '../utils/date';
import { escHtml, fmtDist, gmapSearch, hasCoords, haversine, isSafeHttpUrl } from '../utils/geo';

export interface ActivePlace {
  id: string;
  source: 'card' | 'marker';
}

/** 지도에 표시할 모드 — 'wish' 는 day: 0 위시 장소 전용(♥ 핀, 번호·동선 없음) */
export type MapDay = DayKey | 'wish';

interface Props {
  places: Place[]; // 여행의 전체 장소 (day, order 순 정렬)
  daysMeta: DayMeta[];
  day: MapDay; // 'all' | 'extra' | 'wish' | 1..N
  active: ActivePlace | null;
  onMarkerSelect: (id: string) => void;
  onPopupClosed: (id: string) => void;
  fitSignal: number;
}

interface BuiltItem {
  place: Place;
  /** 0 = 위시리스트 ♥ 핀 (번호 없음) */
  num: number;
}

function itemsFor(places: Place[], day: MapDay, numDays: number): BuiltItem[] {
  if (day === 'wish') {
    // day === 0 위시 장소만 — 번호·클러스터·동선 없이 ♥ 핀으로
    return places.filter((p) => p.day === 0).map((p) => ({ place: p, num: 0 }));
  }
  if (day === 'all') {
    // day 0(위시)은 ‘전체’ 일정과 번호 핀에서 제외
    return places.filter((p) => p.day >= 1).map((p, i) => ({ place: p, num: i + 1 }));
  }
  if (day === 'extra') {
    return places.filter((p) => p.day > numDays).map((p, i) => ({ place: p, num: i + 1 }));
  }
  return places
    .filter((p) => p.day === day)
    .map((p, i) => ({ place: p, num: i + 1 }));
}

function popupHtml(item: BuiltItem, daysMeta: DayMeta[]): string {
  const p = item.place;
  const cat = CATS[p.category];
  const isWish = p.day === 0;
  const meta = isWish ? undefined : daysMeta[p.day - 1];
  const dayLabel = isWish ? '♥ 위시리스트' : meta ? `DAY ${p.day} · ${meta.short}` : `DAY ${p.day} · 기간 외`;
  const links: string[] = [
    `<a href="${escHtml(gmapSearch(p))}" target="_blank" rel="noopener noreferrer">구글 지도 열기 ↗</a>`,
  ];
  if (p.linkUrl && isSafeHttpUrl(p.linkUrl)) {
    links.push(
      `<a href="${escHtml(p.linkUrl.trim())}" target="_blank" rel="noopener noreferrer">${escHtml(
        p.linkLabel.trim() || '링크',
      )} ↗</a>`,
    );
  }
  return `<div class="pop">
    <div class="pop-top">
      <span class="pop-num${isWish ? ' wish' : ''}" style="background:${isWish ? '#ec4899' : cat.color}">${isWish ? '♥' : item.num}</span>
      <span class="pop-day">${escHtml(dayLabel)}</span>
      <span class="pop-time">${escHtml(p.time)}</span>
    </div>
    <div class="pop-title">${escHtml(p.title)}</div>
    ${p.addr ? `<div class="pop-addr">📍 ${escHtml(p.addr)}</div>` : ''}
    ${p.memo ? `<div class="pop-memo">${escHtml(p.memo)}</div>` : ''}
    <div class="pop-links">${links.join('')}</div>
  </div>`;
}

export default function MapView({
  places,
  daysMeta,
  day,
  active,
  onMarkerSelect,
  onPopupClosed,
  fitSignal,
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const lineLayerRef = useRef<L.LayerGroup | null>(null);
  const markerLayerRef = useRef<L.LayerGroup | null>(null);
  const labelLayerRef = useRef<L.LayerGroup | null>(null);
  const clusterRef = useRef<L.MarkerClusterGroup | null>(null);
  const markersRef = useRef<Record<string, L.Marker>>({});
  const activeRef = useRef<ActivePlace | null>(active);
  activeRef.current = active;
  const callbacksRef = useRef({ onMarkerSelect, onPopupClosed });
  callbacksRef.current = { onMarkerSelect, onPopupClosed };
  const fitRef = useRef<() => void>(() => {});
  const prevDayRef = useRef<MapDay | null>(null);
  const prevCountRef = useRef(-1);

  const numDays = daysMeta.length;
  // 좌표 미정(가이드에서 좌표 없이 담은 장소, lat/lng = 0)은 지도 핀·동선에서 건너뛴다.
  const items = useMemo(
    () => itemsFor(places, day, numDays).filter((it) => hasCoords(it.place)),
    [places, day, numDays],
  );

  // ── 지도 초기화(마운트 1회) ────────────────────────────────
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const map = L.map(el, { zoomControl: true, scrollWheelZoom: true }).setView(
      [34.82, 132.3],
      7,
    );
    L.tileLayer(TILE_URL, { maxZoom: 19, attribution: TILE_ATTRIBUTION }).addTo(map);
    mapRef.current = map;
    lineLayerRef.current = L.layerGroup().addTo(map);
    markerLayerRef.current = L.layerGroup().addTo(map);
    labelLayerRef.current = L.layerGroup().addTo(map);

    const ro = new ResizeObserver(() => {
      map.invalidateSize();
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      lineLayerRef.current = null;
      markerLayerRef.current = null;
      labelLayerRef.current = null;
      clusterRef.current = null;
      markersRef.current = {};
    };
  }, []);

  // ── 핀 · 동선 · 팝업 다시 그리기 ──────────────────────────
  useEffect(() => {
    const map = mapRef.current;
    const lineLayer = lineLayerRef.current;
    const markerLayer = markerLayerRef.current;
    const labelLayer = labelLayerRef.current;
    if (!map || !lineLayer || !markerLayer || !labelLayer) return;

    lineLayer.clearLayers();
    markerLayer.clearLayers();
    labelLayer.clearLayers();
    if (clusterRef.current) {
      map.removeLayer(clusterRef.current);
      clusterRef.current = null;
    }
    markersRef.current = {};

    // '전체' 탭은 마커 클러스터 사용
    const useCluster = day === 'all' && typeof L.markerClusterGroup === 'function';
    if (useCluster) {
      clusterRef.current = L.markerClusterGroup({
        showCoverageOnHover: false,
        maxClusterRadius: 46,
        disableClusteringAtZoom: 12,
        spiderfyOnMaxZoom: false,
        zoomToBoundsOnClick: true,
        animate: true,
        animateAddingMarkers: false,
        iconCreateFunction: (cluster) =>
          L.divIcon({
            html: `<div class="cl-bubble">${cluster.getChildCount()}<small>곳</small></div>`,
            className: 'cl-wrap',
            iconSize: L.point(46, 46),
            iconAnchor: L.point(23, 23),
          }),
      });
    }

    // 일차별 점선 동선 + (일차 선택 시) 구간 거리 라벨 — 위시('wish')는 동선 없음
    if (day !== 'wish') {
      const groups = new Map<number, BuiltItem[]>();
      for (const it of items) {
        const arr = groups.get(it.place.day) ?? [];
        arr.push(it);
        groups.set(it.place.day, arr);
      }
      groups.forEach((list) => {
        const pts = list.map((it) => [it.place.lat, it.place.lng] as L.LatLngTuple);
        if (pts.length > 1) {
          L.polyline(pts, {
            color: '#ffffff',
            weight: 7,
            opacity: 0.9,
            lineCap: 'round',
            interactive: false,
          }).addTo(lineLayer);
          L.polyline(pts, {
            color: '#475569',
            weight: 3,
            opacity: 0.9,
            dashArray: '9 9',
            lineCap: 'butt',
            interactive: false,
          }).addTo(lineLayer);

          if (day !== 'all') {
            for (let i = 1; i < list.length; i++) {
              const a = list[i - 1].place;
              const b = list[i].place;
              const mid: L.LatLngTuple = [(a.lat + b.lat) / 2, (a.lng + b.lng) / 2];
              L.marker(mid, {
                interactive: false,
                keyboard: false,
                icon: L.divIcon({
                  className: 'leg-label-wrap',
                  html: `<span class="leg-label">${escHtml(fmtDist(haversine(a, b)))}</span>`,
                  iconSize: [64, 22],
                  iconAnchor: [32, 11],
                }),
              }).addTo(labelLayer);
            }
          }
        }
      });
    }

    // 번호 핀 (카테고리 색) — 위시 모드는 ♥ 핑크 핀(번호 없음)
    const isWish = day === 'wish';
    for (const it of items) {
      const p = it.place;
      const cat = CATS[p.category];
      const icon = L.divIcon({
        className: 'pin-wrap',
        html: isWish
          ? `<div class="pin wish-pin">♥</div>`
          : `<div class="pin" style="background:${cat.color}">${it.num}</div>`,
        iconSize: [32, 32],
        iconAnchor: [16, 16],
        popupAnchor: [0, -18],
      });
      const marker = L.marker([p.lat, p.lng], {
        icon,
        zIndexOffset: 100 + (isWish ? 200 : it.num),
        keyboard: true,
        title: p.time ? `${p.time} ${p.title}` : `♥ ${p.title}`,
      });
      marker.bindPopup(popupHtml(it, daysMeta), {
        maxWidth: 280,
        minWidth: 200,
        autoPanPaddingTopLeft: L.point(24, 70),
        autoPanPaddingBottomRight: L.point(24, 96),
        className: 'trip-popup',
      });
      marker.on('click', () => {
        callbacksRef.current.onMarkerSelect(p.id);
      });
      marker.on('popupclose', () => {
        callbacksRef.current.onPopupClosed(p.id);
      });
      if (clusterRef.current) {
        clusterRef.current.addLayer(marker);
      } else {
        marker.addTo(markerLayer);
      }
      markersRef.current[p.id] = marker;
    }
    if (clusterRef.current) clusterRef.current.addTo(map);

    // 현재 선택 핀 강조
    const cur = activeRef.current;
    if (cur) {
      const el = markersRef.current[cur.id]?.getElement();
      el?.classList.add('pin-active');
    }

    const fit = () => {
      if (items.length === 0) return;
      if (items.length === 1) {
        map.setView([items[0].place.lat, items[0].place.lng], 15, { animate: true });
        return;
      }
      const bounds = L.latLngBounds(items.map((it) => [it.place.lat, it.place.lng] as L.LatLngTuple));
      const mobile = window.innerWidth < 900;
      map.fitBounds(bounds, {
        paddingTopLeft: mobile ? L.point(40, 54) : L.point(52, 56),
        paddingBottomRight: mobile ? L.point(28, 92) : L.point(48, 98),
        maxZoom: 15,
        animate: true,
      });
    };
    fitRef.current = fit;

    const dayChanged = prevDayRef.current !== day;
    const countChanged = prevCountRef.current !== items.length;
    prevDayRef.current = day;
    prevCountRef.current = items.length;
    if (dayChanged || countChanged) fit();
  }, [items, daysMeta, day, numDays]);

  // ── "현재 일정에 맞추기" 버튼 ─────────────────────────────
  useEffect(() => {
    if (fitSignal === 0) return;
    fitRef.current();
  }, [fitSignal]);

  // ── 선택된 장소 하이라이트 + 카드 클릭 시 지도 이동/팝업 ──
  useEffect(() => {
    const map = mapRef.current;
    Object.entries(markersRef.current).forEach(([id, m]) => {
      const el = m.getElement();
      if (el) el.classList.toggle('pin-active', !!active && id === active.id);
    });
    if (!map || !active) return;
    const marker = markersRef.current[active.id];
    if (!marker) return;
    if (active.source !== 'card') return;

    const open = () => {
      if (activeRef.current?.id !== active.id) return;
      const el = markersRef.current[active.id]?.getElement();
      if (el) {
        markersRef.current[active.id]?.openPopup();
      } else {
        // 클러스터가 펼쳐지는 애니메이션 중이면 잠시 후 재시도
        window.setTimeout(() => {
          if (activeRef.current?.id === active.id) {
            markersRef.current[active.id]?.openPopup();
          }
        }, 360);
      }
    };

    const needFly = map.getZoom() < 15 || !map.getBounds().pad(-0.15).contains(marker.getLatLng());
    if (needFly) {
      map.flyTo(marker.getLatLng(), Math.max(map.getZoom(), 15), { duration: 0.55 });
      map.once('moveend', open);
    } else {
      open();
    }
  }, [active]);

  return <div ref={containerRef} className="map-canvas" aria-label="여행 지도" />;
}
