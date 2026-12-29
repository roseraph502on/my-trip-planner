interface Props {
  active: 'planner' | 'guide';
  onPlanner: () => void;
  onGuide: () => void;
}

/** 상단 헤더용 화면 전환 — 내 여행 ↔ 🌍 여행 가이드 */
export default function ScreenTabs({ active, onPlanner, onGuide }: Props) {
  return (
    <nav className="screen-tabs" role="tablist" aria-label="화면 전환">
      <button
        type="button"
        role="tab"
        aria-selected={active === 'planner'}
        className={`st-btn${active === 'planner' ? ' on' : ''}`}
        onClick={onPlanner}
      >
        🧳 내 여행
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={active === 'guide'}
        className={`st-btn${active === 'guide' ? ' on' : ''}`}
        onClick={onGuide}
      >
        🌍 여행 가이드
      </button>
    </nav>
  );
}
