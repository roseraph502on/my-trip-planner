import { useState, type ReactNode } from 'react';
import type { PlannerApi } from '../data/plannerApi';
import { getGuideCity, type GuideAddTarget, type GuideTab } from '../data/travelGuide';
import {
  backOrReplace,
  isGuideHomePath,
  pushRoute,
  useRoute,
} from '../utils/router';
import AddToTripDialog from './AddToTripDialog';
import GuideCityView from './GuideCityView';
import GuideHome from './GuideHome';
import ScreenTabs from './ScreenTabs';

interface Props {
  api: PlannerApi;
  headerRight?: ReactNode;
}

/** 🌍 세계 여행 가이드 — 홈(36개 도시) ↔ 도시 상세(명소·먹거리·기본정보·꿀팁·회화·체크리스트) */
export default function Guide({ api, headerRight }: Props) {
  const route = useRoute();
  const city = route.name === 'city' ? getGuideCity(route.cityId) : null;
  const tab: GuideTab = route.name === 'city' ? route.tab : 'spots';
  const [addTarget, setAddTarget] = useState<GuideAddTarget | null>(null);

  const openCity = (id: string) => {
    pushRoute({ name: 'city', cityId: id, tab: 'spots' });
    window.scrollTo({ top: 0, behavior: 'auto' });
  };
  const backHome = () => {
    backOrReplace({ name: 'guide' }, isGuideHomePath);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };
  const openPlanner = () => {
    pushRoute({ name: 'home' });
    window.scrollTo({ top: 0, behavior: 'auto' });
  };
  const changeTab = (t: GuideTab) => {
    if (!city || t === tab) return;
    pushRoute({ name: 'city', cityId: city.id, tab: t });
  };

  return (
    <div className="guide-page">
      <header className="appbar topnav guide-appbar">
        <div className="appbar-left">
          <span className="brand">
            <span className="brand-mark" aria-hidden="true">
              🌍
            </span>
            <span className="brand-label">세계 여행 가이드</span>
          </span>
          <ScreenTabs active="guide" onPlanner={openPlanner} onGuide={city ? backHome : () => {}} />
        </div>
        <div className="appbar-right">{headerRight}</div>
      </header>

      {city ? (
        <GuideCityView
          city={city}
          tab={tab}
          onTabChange={changeTab}
          onBack={backHome}
          onAdd={(target) => setAddTarget(target)}
        />
      ) : (
        <GuideHome onOpenCity={openCity} />
      )}

      {addTarget && city && (
        <AddToTripDialog
          api={api}
          city={city}
          target={addTarget}
          onClose={() => setAddTarget(null)}
          onOpenPlanner={(tripId) => {
            if (tripId) pushRoute({ name: 'trip', tripId });
            else openPlanner();
          }}
        />
      )}
    </div>
  );
}
