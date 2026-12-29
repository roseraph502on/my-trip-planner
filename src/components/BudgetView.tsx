import { useState, type FormEvent } from 'react';
import type { BudgetItem, Trip } from '../types';
import { fmtWon } from '../utils/format';

interface Props {
  trip: Trip;
  items: BudgetItem[];
  onAdd: () => void;
  onEdit: (item: BudgetItem) => void;
  onDelete: (item: BudgetItem) => void;
  onNotesChange: (notes: string[]) => void;
  onEditBudget: () => void;
}

export default function BudgetView({
  trip,
  items,
  onAdd,
  onEdit,
  onDelete,
  onNotesChange,
  onEditBudget,
}: Props) {
  const [noteText, setNoteText] = useState('');

  const sum = items.reduce((s, x) => s + (Number(x.amount) || 0), 0);
  const budget = Math.max(0, trip.budget || 0);
  const remain = budget - sum;
  const notes = trip.budgetNotes ?? [];
  const positiveItems = items.filter((x) => (Number(x.amount) || 0) > 0);
  const barTotal = positiveItems.reduce((s, x) => s + x.amount, 0) || 1;

  const addNote = (e: FormEvent) => {
    e.preventDefault();
    const t = noteText.trim();
    if (!t) return;
    onNotesChange([...notes, t]);
    setNoteText('');
  };

  return (
    <section className="bview" aria-label="예산">
      <div className="total-card">
        <div className="total-head">
          <div className="tl">총 예산</div>
          <button type="button" className="total-edit" onClick={onEditBudget}>
            ✏️ 예산 수정
          </button>
        </div>
        <div className="tv">
          {fmtWon(budget)}
          <small>원</small>
        </div>
        <div className={`tp${remain < 0 ? ' over' : ''}`}>
          항목 합계 {fmtWon(sum)}원 ·{' '}
          {remain >= 0 ? `남은 예산 ${fmtWon(remain)}원` : `예산 초과 ${fmtWon(-remain)}원`}
        </div>
        <div className="bar" aria-hidden="true">
          {positiveItems.length === 0 ? (
            <span style={{ width: '100%', background: 'rgba(255,255,255,.18)' }} />
          ) : (
            positiveItems.map((b) => (
              <span
                key={b.id}
                style={{ width: `${Math.max(1, (b.amount / barTotal) * 100)}%`, background: b.color }}
              />
            ))
          )}
        </div>
        {positiveItems.length > 0 && (
          <div className="barleg">
            {positiveItems.map((b) => (
              <span key={b.id}>
                {b.name} {Math.round((b.amount / barTotal) * 100)}%
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="section-title-row">
        <h2>지출 항목</h2>
        <button type="button" className="btn btn-soft btn-sm" onClick={onAdd}>
          + 항목 추가
        </button>
      </div>

      {items.length === 0 ? (
        <p className="empty-inline">아직 예산 항목이 없어요. 항목을 추가해 여행 경비를 정리해 보세요.</p>
      ) : (
        <ul className="blist">
          {items.map((b) => (
            <li key={b.id} className="bitem">
              <span
                className="bic"
                aria-hidden="true"
                style={{ background: `${b.color}22`, color: b.color }}
              >
                {b.icon}
              </span>
              <div className="bmain">
                <strong>{b.name}</strong>
                {b.desc && <small>{b.desc}</small>}
              </div>
              <div className="bamt">{fmtWon(b.amount)}원</div>
              <div className="item-actions">
                <button
                  type="button"
                  className="mini-btn"
                  title="수정"
                  aria-label="예산 항목 수정"
                  onClick={() => onEdit(b)}
                >
                  ✏️
                </button>
                <button
                  type="button"
                  className="mini-btn danger"
                  title="삭제"
                  aria-label="예산 항목 삭제"
                  onClick={() => onDelete(b)}
                >
                  🗑
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="notebox">
        <strong>별도 참고</strong>
        {notes.length > 0 && (
          <ul>
            {notes.map((n, i) => (
              <li key={`${i}-${n}`}>
                <span>{n}</span>
                <button
                  type="button"
                  className="note-del"
                  aria-label={`참고 항목 삭제: ${n}`}
                  onClick={() => onNotesChange(notes.filter((_, idx) => idx !== i))}
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
        )}
        <form className="note-add" onSubmit={addNote}>
          <input
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder="예: 현지 식비·교통·입장료 (추정)"
            aria-label="별도 참고 항목 추가"
            maxLength={100}
          />
          <button type="submit" className="btn btn-soft btn-sm" disabled={!noteText.trim()}>
            추가
          </button>
        </form>
      </div>
    </section>
  );
}
