import { useRef, useState } from 'react';
import type { Trip } from '../types';
import Avatar from './Avatar';
import Modal from './Modal';

interface Props {
  trip: Trip;
  myUid: string;
  mode: 'demo' | 'firebase';
  onRotate: () => Promise<string | null>;
  onClose: () => void;
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // 아래 fallback 시도
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

export default function InviteDialog({ trip, myUid, mode, onRotate, onClose }: Props) {
  const link = `${window.location.origin}${window.location.pathname}?invite=${trip.inviteCode}`;
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [copyMsg, setCopyMsg] = useState('');
  const [confirmRotate, setConfirmRotate] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [rotateMsg, setRotateMsg] = useState('');

  const members = trip.memberUids
    .map((uid) => ({ uid, info: trip.members[uid] }))
    .filter((m) => Boolean(m.info));
  const isOwner = trip.ownerUid === myUid;

  const handleCopy = async () => {
    const ok = await copyText(link);
    setCopyMsg(ok ? '링크를 복사했어요 ✓' : '복사에 실패했어요. 링크를 길게 눌러 직접 복사해 주세요.');
    if (ok) window.setTimeout(() => setCopyMsg(''), 2200);
  };

  const handleRotate = async () => {
    setRotating(true);
    const newCode = await onRotate();
    setRotating(false);
    if (newCode) {
      setConfirmRotate(false);
      setRotateMsg('새 코드로 재발급했어요. 위 링크가 새 코드로 바뀌었어요.');
    }
  };

  return (
    <Modal
      title="친구 초대하기"
      subtitle="링크를 받은 친구가 Google 로그인하면 이 여행에 자동으로 합류해요."
      onClose={onClose}
    >
      <div className="invite-box">
        <label className="field">
          <span>초대 링크</span>
          <div className="search-row">
            <input
              ref={inputRef}
              readOnly
              value={link}
              onFocus={(e) => e.target.select()}
              aria-label="초대 링크"
            />
            <button type="button" className="btn btn-primary" onClick={() => void handleCopy()}>
              복사
            </button>
          </div>
        </label>
        {copyMsg && <p className="search-msg">{copyMsg}</p>}
        <p className="invite-code-line">
          초대 코드 <code>{trip.inviteCode}</code>
        </p>
      </div>

      <p className="invite-desc">
        합류한 친구는 이 여행의 <b>일정·예산·체크리스트를 실시간으로 함께 편집</b>할 수 있어요. 링크를
        아는 사람은 누구나 합류할 수 있으니 공개 범위에 주의해 주세요.
      </p>
      {mode === 'demo' && (
        <p className="invite-note">
          지금은 데모 체험이라 초대 링크가 실제로는 동작하지 않아요. Google 로그인 후 사용하면 친구가
          링크로 들어와 자동 합류할 수 있어요.
        </p>
      )}

      <div className="invite-members">
        <h3>함께하는 멤버 {members.length}명</h3>
        <ul>
          {members.map(({ uid, info }) => (
            <li key={uid}>
              <Avatar name={info.name} photoURL={info.photoURL} size={30} />
              <div className="invite-member-main">
                <strong>
                  {info.name}
                  {uid === myUid ? ' (나)' : ''}
                  {uid === trip.ownerUid ? <span className="badge-owner">방장</span> : null}
                </strong>
                {info.email && <small>{info.email}</small>}
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="invite-rotate">
        {mode === 'firebase' && !isOwner ? (
          <p className="invite-note">초대 코드 재발급은 방장만 할 수 있어요.</p>
        ) : !confirmRotate ? (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              setRotateMsg('');
              setConfirmRotate(true);
            }}
          >
            🔄 새 초대 코드로 재발급
          </button>
        ) : (
          <div className="rotate-confirm">
            <p>기존 링크는 즉시 사용할 수 없게 돼요. 새 코드로 재발급할까요?</p>
            <div className="rotate-actions">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setConfirmRotate(false)}
                disabled={rotating}
              >
                취소
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => void handleRotate()}
                disabled={rotating}
              >
                {rotating ? '재발급 중…' : '재발급'}
              </button>
            </div>
          </div>
        )}
        {rotateMsg && <p className="search-msg">{rotateMsg}</p>}
      </div>
    </Modal>
  );
}
