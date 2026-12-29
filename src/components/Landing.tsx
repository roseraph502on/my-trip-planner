interface Props {
  firebaseReady: boolean;
  inviteCode: string | null;
  onSignIn: () => void;
  onDemo: () => void;
  onGuide: () => void;
  signingIn?: boolean;
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#FFC107"
        d="M43.611 20.083H42V20H24v8h11.303C33.65 32.657 29.224 36 24 36c-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z"
      />
      <path
        fill="#FF3D00"
        d="m6.306 14.691 6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238C29.211 35.091 26.715 36 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.611 20.083H42V20H24v8h11.303a12.04 12.04 0 0 1-4.087 5.571l.003-.002 6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z"
      />
    </svg>
  );
}

export default function Landing({ firebaseReady, inviteCode, onSignIn, onDemo, onGuide, signingIn }: Props) {
  return (
    <div className="landing">
      <header className="landing-top">
        <span className="brand">
          <span className="brand-mark" aria-hidden="true">
            🧳
          </span>
          나만의 트리플
        </span>
        <span className="landing-chip">Firebase 멀티 트립 플래너</span>
      </header>

      <main className="landing-main">
        {inviteCode && (
          <div className="invite-banner" role="status">
            <span className="invite-banner-emoji" aria-hidden="true">
              🎉
            </span>
            <div>
              <strong>초대 링크로 접속했어요!</strong>
              <p>
                초대 코드 <code>{inviteCode}</code> · Google로 로그인하면 여행에 자동으로
                합류해요.
              </p>
            </div>
          </div>
        )}

        <section className="landing-hero">
          <p className="kicker">TRIP PLANNER · 실시간 공동 편집</p>
          <h1>
            내 여행 일정·지도·예산을
            <br />
            한곳에서, 친구와 함께.
          </h1>
          <p className="lead">
            여행지를 자유롭게 추가하고, 번호 핀과 점선 동선이 그려지는 지도로 하루 동선을
            확인하세요. 링크 하나로 친구를 초대하면 일정·예산·체크리스트를 실시간으로 같이 고칠 수
            있어요.
          </p>

          <div className="landing-cta">
            <button
              type="button"
              className="btn btn-google btn-lg"
              onClick={onSignIn}
              disabled={!firebaseReady || signingIn}
            >
              <GoogleIcon />
              {signingIn ? 'Google 로그인 여는 중…' : 'Google로 로그인'}
            </button>
            <button type="button" className="btn btn-ghost btn-lg" onClick={onDemo}>
              👀 로그인 없이 둘러보기
            </button>
            <button type="button" className="btn btn-soft btn-lg landing-guide-btn" onClick={onGuide}>
              🌍 여행 가이드 바로 보기
            </button>
          </div>

          {!firebaseReady && (
            <div className="setup-note" role="note">
              <strong>Firebase 설정이 아직 없어요.</strong> 프로젝트 폴더의{' '}
              <code>.env.example</code>을 <code>.env</code>로 복사해{' '}
              <code>VITE_FIREBASE_*</code> 6개 값을 채우면 Google 로그인·실시간 저장이 켜져요. 지금은
              데모 미리보기로 체험할 수 있어요.
            </div>
          )}

          <p className="landing-hint">
            로그인 없이도 먼저 둘러볼 수 있어요 · 체험 기록은 이 브라우저에만 저장돼요
          </p>
        </section>

        <section className="feature-grid" aria-label="주요 기능">
          <article className="feature-card">
            <span className="feature-ico" aria-hidden="true">
              🗺️
            </span>
            <h3>번호 핀 + 점선 동선 지도</h3>
            <p>
              일차별 모든 장소를 카테고리 색 번호 핀으로 한눈에. 구간 거리와 구글 지도 경로 열기까지.
            </p>
          </article>
          <article className="feature-card">
            <span className="feature-ico" aria-hidden="true">
              🙋
            </span>
            <h3>초대 링크로 실시간 공동 편집</h3>
            <p>
              링크를 받은 친구가 Google 로그인하면 자동 합류. 일정·예산·체크리스트가 모두에게 바로
              반영돼요.
            </p>
          </article>
          <article className="feature-card">
            <span className="feature-ico" aria-hidden="true">
              🔎
            </span>
            <h3>장소 검색으로 좌표 자동 입력</h3>
            <p>
              장소 이름을 검색하면 OpenStreetMap(Nominatim)으로 위도·경도를 채워 줘요. 직접 입력도
              가능해요.
            </p>
          </article>
          <article className="feature-card">
            <span className="feature-ico" aria-hidden="true">
              💰
            </span>
            <h3>여행별 예산·체크리스트</h3>
            <p>총 예산과 지출 항목, 준비물 체크리스트를 여행마다 따로 관리하고 함께 체크해요.</p>
          </article>
          <article className="feature-card">
            <span className="feature-ico" aria-hidden="true">
              🌍
            </span>
            <h3>🌍 세계 여행 가이드 연동</h3>
            <p>
              36개 도시의 명소·먹거리·꿀팁·회화·체크리스트를 보고 ‘＋ 내 여행에 담기’로 일정과 지도에
              바로 넣어요.
            </p>
          </article>
        </section>
      </main>

      <footer className="landing-foot">
        Google 로그인은 본인 확인에만 쓰여요. 여행 데이터는 내 Firebase 프로젝트의 Firestore에만
        저장돼요.
      </footer>
    </div>
  );
}
