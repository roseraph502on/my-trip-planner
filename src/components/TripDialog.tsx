import { useState, type FormEvent } from 'react';
import type { Trip, TripInput } from '../types';
import { addDays, dateRangeText, nightsText, toISODate } from '../utils/date';
import { digitsToWonText, parseWonText } from '../utils/format';
import Modal from './Modal';

interface Props {
  mode: 'create' | 'edit';
  initial?: Trip;
  onSave: (input: TripInput) => Promise<boolean>;
  onClose: () => void;
}

export default function TripDialog({ mode, initial, onSave, onClose }: Props) {
  const today = toISODate(new Date());
  const [title, setTitle] = useState(initial?.title ?? '');
  const [origin, setOrigin] = useState(initial?.origin ?? '');
  const [dest, setDest] = useState(initial?.dest ?? '');
  const [startDate, setStartDate] = useState(initial?.startDate || today);
  const [endDate, setEndDate] = useState(initial?.endDate || addDays(today, 2));
  const [budgetText, setBudgetText] = useState(
    initial ? digitsToWonText(String(initial.budget)) : '',
  );
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const preview =
    startDate && endDate && endDate >= startDate
      ? `${dateRangeText(startDate, endDate)} · ${nightsText(startDate, endDate)}`
      : '';

  const handleStartChange = (v: string) => {
    setStartDate(v);
    if (v && (!endDate || endDate < v)) setEndDate(addDays(v, 2));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const t = title.trim();
    if (!t) {
      setError('여행 제목을 입력해 주세요.');
      return;
    }
    if (!startDate || !endDate) {
      setError('시작일과 종료일을 입력해 주세요.');
      return;
    }
    if (endDate < startDate) {
      setError('종료일은 시작일보다 빠를 수 없어요.');
      return;
    }
    setError('');
    setBusy(true);
    const ok = await onSave({
      title: t,
      origin: origin.trim(),
      dest: dest.trim(),
      startDate,
      endDate,
      budget: parseWonText(budgetText),
    });
    setBusy(false);
    if (ok) onClose();
  };

  return (
    <Modal
      title={mode === 'create' ? '새 여행 만들기' : '여행 정보 수정'}
      subtitle={mode === 'create' ? '제목·기간·예산은 나중에 언제든 바꿀 수 있어요.' : undefined}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
            취소
          </button>
          <button type="submit" form="trip-form" className="btn btn-primary" disabled={busy}>
            {busy ? '저장 중…' : mode === 'create' ? '여행 만들기' : '저장'}
          </button>
        </>
      }
    >
      <form id="trip-form" className="form" onSubmit={submit} noValidate>
        <label className="field">
          <span>여행 제목 *</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="예: 도쿄 3박 4일"
            maxLength={80}
            autoFocus
          />
        </label>
        <div className="form-grid two">
          <label className="field">
            <span>출발지</span>
            <input
              value={origin}
              onChange={(e) => setOrigin(e.target.value)}
              placeholder="예: 인천공항"
              maxLength={80}
            />
          </label>
          <label className="field">
            <span>목적지</span>
            <input
              value={dest}
              onChange={(e) => setDest(e.target.value)}
              placeholder="예: 도쿄"
              maxLength={80}
            />
          </label>
        </div>
        <div className="form-grid two">
          <label className="field">
            <span>시작일 *</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => handleStartChange(e.target.value)}
            />
          </label>
          <label className="field">
            <span>종료일 *</span>
            <input
              type="date"
              value={endDate}
              min={startDate || undefined}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </label>
        </div>
        {preview && <p className="form-preview">📅 {preview}</p>}
        <label className="field">
          <span>총 예산 (KRW)</span>
          <div className="input-won">
            <input
              inputMode="numeric"
              value={budgetText}
              onChange={(e) => setBudgetText(digitsToWonText(e.target.value))}
              placeholder="0"
            />
            <span>원</span>
          </div>
        </label>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}
