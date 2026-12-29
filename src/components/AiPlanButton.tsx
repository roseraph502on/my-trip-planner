import { useEffect, useRef, useState } from 'react';

interface Props {
  onClick: () => void;
}

const TOOLTIP_TEXT = '여행 조건만 고르면 Gemini가 동선을 짜서 일정에 넣어 드려요';
const HOVER_DELAY_MS = 450;
const LONG_PRESS_MS = 500;

/**
 * ✨ AI 일정 추천 버튼 + 스마트 설명 말풍선
 * - PC: 커서를 0.45초 올려두면 말풍선 표시, 떼면 숨김
 * - 모바일: 0.5초 꾹 누르면 말풍선 표시(클릭으로 열리지 않음), 바깥 화면 터치 시 숨김
 */
export default function AiPlanButton({ onClick }: Props) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const hoverTimer = useRef<number | null>(null);
  const pressTimer = useRef<number | null>(null);
  const longPressed = useRef(false);

  const clearHover = () => {
    if (hoverTimer.current !== null) {
      window.clearTimeout(hoverTimer.current);
      hoverTimer.current = null;
    }
  };
  const clearPress = () => {
    if (pressTimer.current !== null) {
      window.clearTimeout(pressTimer.current);
      pressTimer.current = null;
    }
  };

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  useEffect(() => {
    return () => {
      clearHover();
      clearPress();
    };
  }, []);

  return (
    <div
      ref={wrapRef}
      className="ai-plan-bar"
      onPointerEnter={(e) => {
        if (e.pointerType !== 'mouse') return;
        clearHover();
        hoverTimer.current = window.setTimeout(() => setOpen(true), HOVER_DELAY_MS);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType !== 'mouse') return;
        clearHover();
        setOpen(false);
      }}
    >
      <button
        type="button"
        className="btn ai-plan-open"
        aria-describedby={open ? 'ai-plan-tooltip' : undefined}
        onPointerDown={(e) => {
          if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
          longPressed.current = false;
          clearPress();
          pressTimer.current = window.setTimeout(() => {
            longPressed.current = true;
            setOpen(true);
          }, LONG_PRESS_MS);
        }}
        onPointerUp={() => clearPress()}
        onPointerCancel={() => clearPress()}
        onPointerMove={() => clearPress()}
        onContextMenu={(e) => {
          if (longPressed.current) e.preventDefault();
        }}
        onClick={() => {
          clearHover();
          if (longPressed.current) {
            longPressed.current = false;
            return;
          }
          setOpen(false);
          onClick();
        }}
      >
        <span aria-hidden="true">✨</span> AI 일정 추천
      </button>

      {open && (
        <div id="ai-plan-tooltip" role="tooltip" className="ai-plan-tooltip">
          {TOOLTIP_TEXT}
        </div>
      )}
    </div>
  );
}
