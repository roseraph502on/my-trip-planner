interface Props {
  active: 'planner' | 'guide';
  onPlanner: () => void;
  onGuide: () => void;
  /** 여행 상세(좁은 470px 패널)용 — 더 촘촘한 패딩 */
  compact?: boolean;
}

/**
 * 상단 헤더용 화면 전환 — 내 여행 ↔ 🌍 여행 가이드
 *  - 일반(넓은 화면): 양쪽 모두 [🧳 내 여행] [🌍 여행 가이드] 표시
 *  - compact(여행 상세 470px 패널): 1줄 유지를 위해 이모지만 [🧳] [🌍] 표시
 * 두 탭 모두 title / aria-label 로 ‘내 여행’ / ‘여행 가이드’ 접근성을 유지한다.
 */
export default function ScreenTabs({ active, onPlanner, onGuide, compact = false }: Props) {
  const plannerOn = active === 'planner';
  const guideOn = active === 'guide';
  return (
    <nav
      className={`screen-tabs${compact ? ' compact' : ''}`}
      role="tablist"
      aria-label="화면 전환"
    >
      <button
        type="button"
        role="tab"
        aria-selected={plannerOn}
        className={`st-btn${plannerOn ? ' on' : ''}`}
        onClick={onPlanner}
        title="내 여행"
        aria-label="내 여행"
      >
        <span aria-hidden="true">🧳</span>
        {!compact && ' 내 여행'}
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={guideOn}
        className={`st-btn${guideOn ? ' on' : ''}`}
        onClick={onGuide}
        title="여행 가이드"
        aria-label="여행 가이드"
      >
        <span aria-hidden="true">🌍</span>
        {!compact && ' 여행 가이드'}
      </button>
    </nav>
  );
}
