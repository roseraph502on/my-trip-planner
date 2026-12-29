import { useState, type KeyboardEvent, type ReactNode } from 'react';
import type { PlannerApi } from '../data/plannerApi';
import { matchGuideCities, shortCityName } from '../data/travelGuide';
import type { Trip } from '../types';
import { dateRangeText, nightsText } from '../utils/date';
import { fmtWon } from '../utils/format';
import { pushRoute } from '../utils/router';
import Avatar from './Avatar';
import ConfirmDialog from './ConfirmDialog';
import JoinTripDialog from './JoinTripDialog';
import TripDialog from './TripDialog';

interface Props {
  api: PlannerApi;
  headerRight?: ReactNode;
  listBack?: { label: string; onClick: () => void };
  topNav?: ReactNode;
}

type DialogState =
  | { kind: 'none' }
  | { kind: 'create' }
  | { kind: 'join' }
  | { kind: 'edit'; trip: Trip }
  | { kind: 'delete'; trip: Trip };

export default function TripListView({ api, headerRight, listBack, topNav }: Props) {
  const [dialog, setDialog] = useState<DialogState>({ kind: 'none' });
  const [sampleBusy, setSampleBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const openTrip = (tripId: string) => {
    pushRoute({ name: 'trip', tripId });
  };

  const handleSample = async () => {
    if (sampleBusy) return;
    setSampleBusy(true);
    const id = await api.addSampleTrip();
    setSampleBusy(false);
    if (id) openTrip(id);
  };

  const handleDelete = async () => {
    if (dialog.kind !== 'delete') return;
    setDeleting(true);
    await api.deleteTrip(dialog.trip.id);
    setDeleting(false);
    setDialog({ kind: 'none' });
  };

  const onCardKey = (e: KeyboardEvent<HTMLElement>, id: string) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openTrip(id);
    }
  };

  return (
    <div className="page">
      <header className={`appbar${topNav ? ' topnav' : ''}`}>
        <div className="appbar-left">
          {listBack ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={listBack.onClick}>
              ← {listBack.label}
            </button>
          ) : (
            <span className="brand">
              <span className="brand-mark" aria-hidden="true">
                🧳
              </span>
              <span className="brand-label">나만의 트리플</span>
            </span>
          )}
          {topNav}
        </div>
        <div className="appbar-right">{headerRight}</div>
      </header>

      <main className="trips-main">
        <div className="trips-head">
          <p className="kicker">
            {api.mode === 'demo' ? 'DEMO MODE · 이 브라우저에만 저장' : '내 여행'}
          </p>
          <h1>어디로 떠날까요?</h1>
          <p className="sub">{api.user.name}님의 여행 목록이에요.</p>
        </div>

        <div className="trips-actions">
          <button
            type="button"
            className="btn btn-primary btn-lg"
            onClick={() => setDialog({ kind: 'create' })}
          >
            + 새 여행 만들기
          </button>
          <button
            type="button"
            className="btn btn-soft btn-lg"
            onClick={() => void handleSample()}
            disabled={sampleBusy}
          >
            {sampleBusy ? '불러오는 중…' : '📥 기본 일정 불러오기'}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-lg"
            onClick={() => setDialog({ kind: 'join' })}
          >
            🔑 초대 코드로 참여
          </button>
        </div>

        {api.tripsError && (
          <div className="error-box" role="alert">
            <strong>여행 목록을 불러오지 못했어요.</strong>
            <p>{api.tripsError}</p>
          </div>
        )}

        {api.tripsLoading && api.trips.length === 0 ? (
          <div className="loading-box">
            <span className="spinner" aria-hidden="true" /> 여행을 불러오는 중…
          </div>
        ) : api.trips.length === 0 ? (
          <div className="trips-empty">
            <div className="trips-empty-emoji" aria-hidden="true">
              🧳
            </div>
            <h2>아직 여행이 없어요</h2>
            <p>
              <b>새 여행 만들기</b>로 첫 여행을 시작하거나, 위의{' '}
              <b>기본 일정 불러오기</b>를 눌러 일정을 가져와 보세요.
            </p>
          </div>
        ) : (
          <ul className="trip-list">
            {api.trips.map((t) => {
              const isOwner = t.ownerUid === api.user.uid;
              return (
                <li key={t.id}>
                  <article
                    className="trip-card"
                    role="button"
                    tabIndex={0}
                    aria-label={`${t.title} 일정 열기`}
                    onClick={() => openTrip(t.id)}
                    onKeyDown={(e) => onCardKey(e, t.id)}
                  >
                    <div className="trip-card-top">
                      <div className="trip-card-title">
                        <h3>{t.title}</h3>
                        <div className="trip-route">
                          {t.origin ? `${t.origin} → ` : ''}
                          {t.dest || '목적지 미정'}
                        </div>
                      </div>
                      <div className="trip-card-actions">
                        <button
                          type="button"
                          className="mini-btn"
                          aria-label="여행 정보 수정"
                          title="여행 정보 수정"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDialog({ kind: 'edit', trip: t });
                          }}
                        >
                          ✏️
                        </button>
                        {isOwner && (
                          <button
                            type="button"
                            className="mini-btn danger"
                            aria-label="여행 삭제"
                            title="여행 삭제"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDialog({ kind: 'delete', trip: t });
                            }}
                          >
                            🗑
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="trip-meta">
                      <span>
                        📅 {dateRangeText(t.startDate, t.endDate)} · {nightsText(t.startDate, t.endDate)}
                      </span>
                      <span>💰 예산 {fmtWon(t.budget)}원</span>
                    </div>
                    {(() => {
                      const matches = matchGuideCities(`${t.dest} ${t.title}`).slice(0, 2);
                      if (matches.length === 0) return null;
                      return (
                        <div className="trip-guide-row">
                          {matches.map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              className="btn btn-sm btn-guide city-guide-btn"
                              onClick={(e) => {
                                e.stopPropagation();
                                pushRoute({ name: 'city', cityId: c.id, tab: 'spots' });
                              }}
                            >
                              🌍 {shortCityName(c)} 가이드 보기
                            </button>
                          ))}
                        </div>
                      );
                    })()}
                    <div className="trip-members">
                      <div className="avatar-stack">
                        {t.memberUids.slice(0, 5).map((uid) => {
                          const m = t.members[uid];
                          return m ? (
                            <Avatar
                              key={uid}
                              name={m.name}
                              photoURL={m.photoURL}
                              size={24}
                              title={m.name}
                            />
                          ) : null;
                        })}
                      </div>
                      <span>
                        {t.memberUids.length}명{isOwner ? ' · 내가 방장' : ''}
                      </span>
                      <span className="trip-open">일정 보기 →</span>
                    </div>
                  </article>
                </li>
              );
            })}
          </ul>
        )}
      </main>

      {dialog.kind === 'create' && (
        <TripDialog
          mode="create"
          onClose={() => setDialog({ kind: 'none' })}
          onSave={async (input) => {
            const id = await api.createTrip(input);
            if (id) openTrip(id);
            return id !== null;
          }}
        />
      )}
      {dialog.kind === 'join' && (
        <JoinTripDialog
          onClose={() => setDialog({ kind: 'none' })}
          onJoin={async (code) => {
            const res = await api.joinTripByCode(code);
            if (res.ok && res.tripId) {
              openTrip(res.tripId);
            }
            return res;
          }}
        />
      )}
      {dialog.kind === 'edit' && (
        <TripDialog
          mode="edit"
          initial={dialog.trip}
          onClose={() => setDialog({ kind: 'none' })}
          onSave={(input) => api.updateTrip(dialog.trip.id, input)}
        />
      )}
      {dialog.kind === 'delete' && (
        <ConfirmDialog
          title="여행을 삭제할까요?"
          message={`「${dialog.trip.title}」의 일정·예산·체크리스트가 모두 삭제돼요. 이 작업은 되돌릴 수 없어요.`}
          confirmLabel="여행 삭제"
          busy={deleting}
          onConfirm={() => void handleDelete()}
          onCancel={() => setDialog({ kind: 'none' })}
        />
      )}
    </div>
  );
}
