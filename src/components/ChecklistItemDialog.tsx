import { useState, type FormEvent } from 'react';
import type { ChecklistItem, ChecklistItemInput } from '../types';
import Modal from './Modal';

interface Props {
  mode: 'create' | 'edit';
  initial?: ChecklistItem;
  onSave: (input: ChecklistItemInput) => Promise<boolean>;
  onClose: () => void;
}

export default function ChecklistItemDialog({ mode, initial, onSave, onClose }: Props) {
  const [label, setLabel] = useState(initial?.label ?? '');
  const [desc, setDesc] = useState(initial?.desc ?? '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const l = label.trim();
    if (!l) {
      setError('준비물 이름을 입력해 주세요.');
      return;
    }
    setError('');
    setBusy(true);
    const ok = await onSave({ label: l, desc: desc.trim() });
    setBusy(false);
    if (ok) onClose();
  };

  return (
    <Modal
      title={mode === 'create' ? '체크리스트 항목 추가' : '체크리스트 항목 수정'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
            취소
          </button>
          <button type="submit" form="checklist-form" className="btn btn-primary" disabled={busy}>
            {busy ? '저장 중…' : '저장'}
          </button>
        </>
      }
    >
      <form id="checklist-form" className="form" onSubmit={submit} noValidate>
        <label className="field">
          <span>준비물 이름 *</span>
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="예: 여권"
            maxLength={80}
            autoFocus
          />
        </label>
        <label className="field">
          <span>
            설명 <small>선택</small>
          </span>
          <input
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="예: 수속·출국심사 필수 · 원본 지참"
            maxLength={140}
          />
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
