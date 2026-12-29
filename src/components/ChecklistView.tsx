import type { ChecklistItem } from '../types';

interface Props {
  items: ChecklistItem[];
  mode: 'demo' | 'firebase';
  onToggle: (id: string, done: boolean) => void;
  onAdd: () => void;
  onEdit: (item: ChecklistItem) => void;
  onDelete: (item: ChecklistItem) => void;
  onResetAll: () => void;
}

export default function ChecklistView({
  items,
  mode,
  onToggle,
  onAdd,
  onEdit,
  onDelete,
  onResetAll,
}: Props) {
  const done = items.filter((c) => c.done).length;
  const total = items.length;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;

  return (
    <section className="clview" aria-label="체크리스트">
      <div className="clhead">
        <div>
          <h2>준비물 체크리스트</h2>
          <p>
            {mode === 'demo'
              ? '체크 상태는 이 기기에 자동 저장돼요.'
              : '체크 상태는 모든 멤버에게 실시간으로 공유돼요.'}
          </p>
        </div>
        <div className="clcount">
          {done}/{total}
        </div>
      </div>
      <div className="clbar" aria-hidden="true">
        <span style={{ width: `${pct}%` }} />
      </div>

      {total === 0 ? (
        <p className="empty-inline">아직 준비물이 없어요. 아래 버튼으로 항목을 추가해 보세요.</p>
      ) : (
        <ul className="cllist">
          {items.map((c) => (
            <li key={c.id} className={`clitem${c.done ? ' done' : ''}`}>
              <label>
                <input
                  type="checkbox"
                  checked={c.done}
                  onChange={(e) => onToggle(c.id, e.target.checked)}
                />
                <span className="cbox" aria-hidden="true" />
                <span className="ctext">
                  <strong>{c.label}</strong>
                  {c.desc && <small>{c.desc}</small>}
                </span>
              </label>
              <div className="item-actions cl-actions">
                <button
                  type="button"
                  className="mini-btn"
                  title="수정"
                  aria-label="체크리스트 항목 수정"
                  onClick={() => onEdit(c)}
                >
                  ✏️
                </button>
                <button
                  type="button"
                  className="mini-btn danger"
                  title="삭제"
                  aria-label="체크리스트 항목 삭제"
                  onClick={() => onDelete(c)}
                >
                  🗑
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="cl-foot">
        <button type="button" className="btn btn-soft btn-sm" onClick={onAdd}>
          + 항목 추가
        </button>
        {done > 0 && (
          <button type="button" className="clreset" onClick={onResetAll}>
            전체 해제
          </button>
        )}
      </div>
    </section>
  );
}
