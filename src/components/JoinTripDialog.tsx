import { useState, type FormEvent } from 'react';
import Modal from './Modal';

interface Props {
  onClose: () => void;
  onJoin: (code: string) => Promise<{ ok: boolean; error?: string; tripId?: string }>;
}

/** 초대 코드 단독 입력 또는 ?invite=CODE 전체 링크 붙여넣기 모두 허용 */
function extractInviteCode(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    if (trimmed.includes('://') || trimmed.includes('invite=')) {
      const url = trimmed.includes('://') ? new URL(trimmed) : new URL(`https://x/?${trimmed.replace(/^\?/, '')}`);
      const fromParam = url.searchParams.get('invite');
      if (fromParam) return fromParam.trim().toUpperCase();
    }
  } catch {
    // 일반 코드 문자열로 처리
  }
  return trimmed.toUpperCase();
}

export default function JoinTripDialog({ onClose, onJoin }: Props) {
  const [raw, setRaw] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const code = extractInviteCode(raw);
    if (!code) {
      setError('초대 코드를 입력해 주세요.');
      return;
    }
    setError('');
    setBusy(true);
    const res = await onJoin(code);
    setBusy(false);
    if (!res.ok) {
      setError(res.error || '여행에 참여하지 못했어요. 초대 코드를 다시 확인해 주세요.');
      return;
    }
    onClose();
  };

  return (
    <Modal
      title="🔑 초대 코드로 참여"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
            취소
          </button>
          <button
            type="submit"
            form="join-trip-form"
            className="btn btn-primary"
            disabled={busy || !raw.trim()}
          >
            {busy ? '참여 중…' : '참여하기'}
          </button>
        </>
      }
    >
      <form id="join-trip-form" className="form" onSubmit={(e) => void submit(e)} noValidate>
        <label className="field">
          <span>초대 코드 또는 초대 링크</span>
          <input
            value={raw}
            onChange={(e) => {
              setRaw(e.target.value);
              if (error) setError('');
            }}
            placeholder="예: ABC1234"
            autoComplete="off"
            spellCheck={false}
            autoFocus
          />
        </label>
        <p className="invite-note">
          친구에게 받은 초대 코드나 <code>?invite=…</code> 링크 전체를 그대로 붙여넣어도 돼요.
        </p>
        {error && (
          <p className="error-text" role="alert" style={{ color: '#dc2626', fontSize: 13, margin: 0 }}>
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}
