interface Props {
  active: 'planner' | 'guide';
  onPlanner: () => void;
  onGuide: () => void;
  /** 여행 상세(좁은 470px 패널)용 — 더 촘촘한 패딩 */
  compact?: boolean;
}

/**
 * 상단 헤더용 화면 전환 — 내 여행 ↔ 🌍 여행 가이드
 * 현재 있는 페이지 탭은 이모지만 컴팩트하게, 이동할 수 있는 반대쪽 탭에 이름을 표시한다.
 *  - 내 여행 활성:   [🧳]  [🌍 여행 가이드]
 *  - 여행 가이드 활성: [🧳 내 여행]  [🌍]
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
        {!plannerOn && ' 내 여행'}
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
        {!guideOn && ' 여행 가이드'}
      </button>
    </nav>
  );
}
