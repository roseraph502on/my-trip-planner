import { useState, type FormEvent } from 'react';
import { BUDGET_COLORS } from '../constants';
import type { BudgetItem, BudgetItemInput } from '../types';
import { digitsToWonText, parseWonText } from '../utils/format';
import Modal from './Modal';

interface Props {
  mode: 'create' | 'edit';
  initial?: BudgetItem;
  defaultColor: string;
  onSave: (input: BudgetItemInput) => Promise<boolean>;
  onClose: () => void;
}

const EMOJI_PICKS = ['💰', '🚢', '🏨', '🍜', '🚕', '🎫', '🛍️', '📱', '🏛️', '🎡'];

export default function BudgetItemDialog({
  mode,
  initial,
  defaultColor,
  onSave,
  onClose,
}: Props) {
  const [icon, setIcon] = useState(initial?.icon ?? '💰');
  const [name, setName] = useState(initial?.name ?? '');
  const [desc, setDesc] = useState(initial?.desc ?? '');
  const [amountText, setAmountText] = useState(
    initial ? digitsToWonText(String(initial.amount)) : '',
  );
  const [color, setColor] = useState(initial?.color || defaultColor || BUDGET_COLORS[0]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (!n) {
      setError('항목 이름을 입력해 주세요.');
      return;
    }
    const amount = parseWonText(amountText);
    if (amount <= 0) {
      setError('금액을 1원 이상 입력해 주세요.');
      return;
    }
    setError('');
    setBusy(true);
    const ok = await onSave({
      name: n,
      desc: desc.trim(),
      amount,
      icon: icon.trim() || '💰',
      color,
    });
    setBusy(false);
    if (ok) onClose();
  };

  return (
    <Modal
      title={mode === 'create' ? '예산 항목 추가' : '예산 항목 수정'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
            취소
          </button>
          <button type="submit" form="budget-form" className="btn btn-primary" disabled={busy}>
            {busy ? '저장 중…' : '저장'}
          </button>
        </>
      }
    >
      <form id="budget-form" className="form" onSubmit={submit} noValidate>
        <div className="form-grid two">
          <label className="field">
            <span>아이콘</span>
            <input
              value={icon}
              onChange={(e) => setIcon(e.target.value.slice(0, 4))}
              maxLength={4}
              aria-label="아이콘 이모지"
            />
          </label>
          <label className="field">
            <span>금액 (KRW) *</span>
            <div className="input-won">
              <input
                inputMode="numeric"
                value={amountText}
                onChange={(e) => setAmountText(digitsToWonText(e.target.value))}
                placeholder="0"
                autoFocus
              />
              <span>원</span>
            </div>
          </label>
        </div>
        <div className="emoji-picks" aria-label="아이콘 빠른 선택">
          {EMOJI_PICKS.map((em) => (
            <button
              key={em}
              type="button"
              className={`emoji-pick${icon === em ? ' on' : ''}`}
              onClick={() => setIcon(em)}
            >
              {em}
            </button>
          ))}
        </div>
        <label className="field">
          <span>항목 이름 *</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="예: 항공권 왕복"
            maxLength={80}
          />
        </label>
        <label className="field">
          <span>
            설명 <small>선택</small>
          </span>
          <input
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="예: 4인실 3인 단독 · 1인 434,667원"
            maxLength={120}
          />
        </label>
        <div className="field">
          <span>색상</span>
          <div className="color-picks" role="radiogroup" aria-label="색상">
            {BUDGET_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={color === c}
                aria-label={`색상 ${c}`}
                className={`color-pick${color === c ? ' on' : ''}`}
                style={{ background: c }}
                onClick={() => setColor(c)}
              />
            ))}
          </div>
        </div>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}
