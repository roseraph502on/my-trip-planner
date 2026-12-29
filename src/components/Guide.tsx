import { useState, type ReactNode } from 'react';
import type { PlannerApi } from '../data/plannerApi';
import { getGuideCity, type GuideAddTarget, type GuideTab } from '../data/travelGuide';
import AddToTripDialog from './AddToTripDialog';
import GuideCityView from './GuideCityView';
import GuideHome from './GuideHome';
import ScreenTabs from './ScreenTabs';

interface Props {
  api: PlannerApi;
  headerRight?: ReactNode;
  onOpenPlanner: () => void;
  cityId: string | null;
  onCityChange: (cityId: string | null) => void;
  tab: GuideTab;
  onTabChange: (tab: GuideTab) => void;
}

/** 🌍 세계 여행 가이드 — 홈(36개 도시) ↔ 도시 상세(명소·먹거리·기본정보·꿀팁·회화·체크리스트) */
export default function Guide({
  api,
  headerRight,
  onOpenPlanner,
  cityId,
  onCityChange,
  tab,
  onTabChange,
}: Props) {
  const city = getGuideCity(cityId);
  const [addTarget, setAddTarget] = useState<GuideAddTarget | null>(null);

  const openCity = (id: string) => {
    onCityChange(id);
    onTabChange('spots');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };
  const backHome = () => {
    onCityChange(null);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };
  const openPlanner = () => {
    onOpenPlanner();
    window.scrollTo({ top: 0, behavior: 'auto' });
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
          onTabChange={(t) => {
            onTabChange(t);
          }}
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
          onOpenPlanner={openPlanner}
        />
      )}
    </div>
  );
}
