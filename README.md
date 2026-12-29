# 🧳 나만의 트리플 — 멀티 트립 플래너 + 🌍 세계 여행 가이드

여행 일정 · 번호 핀 지도 · 예산 · 체크리스트를 **친구와 실시간으로 함께** 짜는 웹앱입니다.
**Vite + React 19 + TypeScript + Firebase v11(Google 로그인 · Cloud Firestore · Hosting) + Leaflet 1.9.4** 로 만들었고,
**36개 도시 · 명소 218곳 · 먹거리 109종(실측 좌표 맛집 176곳)** 의 세계 여행 가이드를 통합했습니다.

- **라이브 데모**: https://my-trip-planner-63b12.web.app
  - 로그인 없이 **`👀 로그인 없이 둘러보기`** 로 바로 체험하거나, **`🌍 여행 가이드 바로 보기`** 로 가이드만 볼 수 있습니다.
  - Firebase 웹 설정이 없는 환경에서도 데모 모드(브라우저 `localStorage`)로 동작합니다.

---

## ✨ 주요 기능

| 기능 | 설명 |
|---|---|
| **멀티 트립** | 여행을 여러 개 만들고 목록에서 골라 열기. 제목·출발지·목적지·일정·총 예산(KRW) 관리, 여행별 삭제(방장만) |
| **번호 핀 + 점선 동선 지도** | Leaflet 1.9.4 + OpenStreetMap 타일. 일차별 모든 장소를 카테고리 색 번호 핀으로 표시하고, `1→2→3…` 점선 polyline과 구간별 직선거리(m/km) 라벨을 그립니다. `구글 지도로 경로 열기` 버튼 포함 |
| **전체 탭 마커 클러스터** | `Leaflet.markercluster` 로 가까운 장소를 묶음 버블로 표시하고, 확대하면 번호 핀으로 펼침 |
| **핀 ↔ 카드 양방향 하이라이트** | 핀을 클릭하면 카드가 강조·스크롤되고, 카드를 클릭하면 지도가 이동하며 팝업(시간·메모·구글 지도 링크)을 엽니다 |
| **장소 검색 (Nominatim)** | OpenStreetMap Nominatim(무료)으로 장소 이름을 검색해 위도·경도를 자동 입력. 직접 좌표 입력도 가능 |
| **예산 · 체크리스트** | 지출 항목(추가/수정/삭제, 합계·남은 예산·초과 표시, 비율 바, 참고 메모)과 준비물 체크리스트를 여행마다 관리 |
| **Firestore 실시간 공동편집** | `onSnapshot` 구독으로 일정·예산·체크리스트·여행 정보·멤버 목록이 모든 멤버 화면에 즉시 반영 |
| **초대 링크** | 여행마다 고유 `inviteCode` → `?invite=CODE` 링크 원클릭 복사. 링크로 들어와 Google 로그인하면 자동 합류, 방장은 초대 코드 재발급(이전 링크 무효화) 가능 |
| **🌍 세계 여행 가이드 (36개 도시)** | 지역(전체·중화권·일본·유럽) · 검색 · 정렬(비행기 가격·물가·날씨 ↕) · 이번 달 평년 날씨. 도시 상세 6탭(명소·먹거리·기본정보·꿀팁·회화·체크리스트) |
| **`＋ 내 여행에 담기`** | 가이드의 명소·먹거리·체크리스트를 여행과 DAY를 골라 바로 추가. 먹거리는 실측 좌표를 그대로 저장하고, 명소는 Nominatim으로 좌표를 찾아 저장. 담은 즉시 일정 카드 + 번호 핀 + 점선 동선에 반영 |
| **양방향 연결** | 내 여행의 목적지·제목이 도시와 매칭되면 `🌍 {도시} 가이드 보기` 버튼이 여행 상세와 여행 카드에 표시 |
| **반응형 UI** | 모바일 390px: 상단 지도 + 하단 타임라인(탭 고정) / 데스크톱 1440px: 좌측 패널 + 우측 큰 지도 |
| **보안 규칙 (Firestore Rules)** | 멤버만 읽기·쓰기, 초대 코드를 정확히 아는 로그인 사용자만 자기 자신 1명 합류 허용, `inviteCodes` 목록 조회 전면 금지, 그 외 경로 전면 차단 |

### 초대 & 공동 편집 사용법

1. 여행 화면 → **`🔗 초대`** → **`복사`** (`https://<배포주소>/?invite=XXXXXXXX`)
2. 친구가 링크를 열고 **Google로 로그인** → 자동 합류, 여행 화면이 바로 열림
3. 둘 다 같은 여행에서 장소·예산·체크리스트를 편집하면 서로 실시간 반영
4. 링크를 아는 사람은 누구나 합류할 수 있으니 공개 범위에 주의하세요. 필요하면 방장이 **새 초대 코드로 재발급**하면 이전 링크가 무효화됩니다.

---

## 🛠 기술 스택

| 영역 | 사용 기술 |
|---|---|
| 프론트엔드 | React 19, TypeScript, Vite 8 |
| 백엔드 / 배포 | Firebase v11 — Authentication(Google), Cloud Firestore, Hosting |
| 지도 | Leaflet 1.9.4, leaflet.markercluster, OpenStreetMap 타일 |
| 장소 검색 | OpenStreetMap Nominatim (무료, 키 불필요) |
| 테스트 | Firebase Emulator Suite(@firebase/rules-unit-testing), Playwright E2E |

---

## ✅ 테스트 · 검증 결과

아래 수치는 실제로 실행해 통과한 기록입니다. (Playwright E2E 스크립트와 스크린샷은 로컬 검증용이라 저장소에는 포함하지 않았습니다.)

| 항목 | 결과 |
|---|---|
| 프로덕션 빌드 (`npm run build` = `tsc --noEmit && vite build`) | 성공 · 타입 오류 0 |
| Firestore Security Rules (에뮬레이터, `npm run test:rules`) | **50/50 통과** — 비멤버 읽기 차단 · 초대 코드 단건 get만 허용 · 잘못된/없는 viaCode 합류 차단 · 다른 멤버 정보 변조 차단 · 방장 전용 삭제·코드 재발급 · 위조 inviteCodes 문서로 합류 불가 등 |
| Playwright 데모 모드 E2E (데스크톱 1440×900 / 모바일 390×844) | **74/74 통과**, JS·콘솔 에러 0 — 랜딩 · 샘플 여행 · 지도 번호 핀·점선 동선·구간 라벨 · 핀↔카드 · 팝업 · 예산 · 체크리스트 · Nominatim 장소 검색/좌표 자동 입력 · 순서 변경 · 수정 · 삭제 · 초대 링크 · 여행 CRUD · localStorage 유지 |
| Playwright 라이브 모드 E2E (Auth + Firestore 에뮬레이터) | **36/36 통과**, 콘솔·페이지 에러 0 — Google 팝업 로그인 · 샘플 여행 생성 · 초대 링크 자동 합류 · 멤버 수 실시간 반영 · 다른 멤버의 장소/체크리스트/예산/제목 수정 실시간 반영 · 방장 전용 코드 재발급·삭제 · 비공개 여행 분리 · 새로고침 후 로그인·데이터 유지 |
| Playwright 여행 가이드 통합 E2E | **112/112 통과**, 콘솔·페이지 에러 0 — 36개 도시 · 지역 필터 · 검색 · 정렬 4종 · 도시 상세 6탭 · 이미지 로딩(`naturalWidth > 0`) · `＋ 내 여행에 담기`(명소 Nominatim 좌표 / 먹거리 실측 좌표) → 일정·지도 핀·동선 반영 · 체크리스트 추가 · `🌍 {도시} 가이드 보기` 양방향 이동 · 모바일 1열 카드·가로 넘침 0 |
| 가이드 이미지 1:1 매칭 (`npm run verify:guide`) | 218/218 참조 일치, 404/깨진 이미지 0건 *(사진을 로컬에 받아 둔 경우에만 실행)* |

---

## 🖥 로컬 실행

```bash
npm install
cp .env.example .env   # VITE_FIREBASE_* 6개 값을 채움 (없으면 데모 모드로만 동작)
npm run dev            # http://localhost:5173
npm run build          # 프로덕션 빌드 → dist/
npm run preview        # 빌드 결과 미리보기
npm run test:rules     # (선택) Firestore 에뮬레이터로 firestore.rules 50개 테스트 — Java 11+, firebase-tools 필요
npm run verify:guide   # (선택) 가이드 사진 218장 ↔ 데이터 1:1 매칭 검증 — public/guide-img 가 있을 때
```

로컬 **에뮬레이터(Auth 9099 · Firestore 8080)** 로 라이브 모드를 시험하려면:

```bash
firebase emulators:start --only auth,firestore --project demo-trip-planner
# 다른 터미널에서
VITE_FIREBASE_USE_EMULATOR=true npm run dev
```

---

## 🔑 환경 변수

`src/firebaseConfig.ts` 는 아래 6개 환경변수만 읽습니다. **Firebase 웹 설정값을 코드에 하드코딩하지 않았습니다.**

| 환경변수 | Firebase 콘솔의 `firebaseConfig` 항목 |
|---|---|
| `VITE_FIREBASE_API_KEY` | `apiKey` |
| `VITE_FIREBASE_AUTH_DOMAIN` | `authDomain` |
| `VITE_FIREBASE_PROJECT_ID` | `projectId` |
| `VITE_FIREBASE_STORAGE_BUCKET` | `storageBucket` |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | `messagingSenderId` |
| `VITE_FIREBASE_APP_ID` | `appId` |

| 환경변수 (선택) | 설명 |
|---|---|
| `VITE_GUIDE_IMG_BASE` | 여행 가이드 사진을 불러올 경로 접두사. 비워 두면 `/guide-img`(같은 사이트). 사진을 별도 호스팅(Firebase Hosting 등)에 올렸다면 `https://<프로젝트>.web.app/guide-img` 처럼 지정합니다. 예) `VITE_GUIDE_IMG_BASE=https://my-trip-planner-63b12.web.app/guide-img` |
| `VITE_FIREBASE_USE_EMULATOR` | `true` 면 로컬 Firebase 에뮬레이터에 연결 (개발·테스트용) |

- 값 가져오는 곳: Firebase 콘솔 → 프로젝트 설정(⚙️) → 내 앱(웹) → SDK 설정 및 구성 → `firebaseConfig` (`measurementId`는 선택이라 생략)
- Vite는 빌드할 때 `VITE_*` 값을 번들에 넣습니다. Firebase 웹 설정(`apiKey` 등)은 클라이언트 공개용 식별자이며, 실제 접근 제어는 `firestore.rules` 와 Firebase Auth가 담당합니다.
- `.env`, `.firebaserc` 는 `.gitignore` 에 들어 있어 저장소에 올라가지 않습니다. `.env.example`, `.firebaserc.example` 을 복사해 채우세요.

---

## ▲ Vercel 자동 배포 가이드

1. Vercel → **Add New… → Project** → 이 GitHub 저장소를 Import
2. Framework Preset **Vite** · Build Command `npm run build` · Output Directory `dist` (기본값 그대로)
3. **Environment Variables** 에 위 `VITE_FIREBASE_*` 6개를 넣고, 사진을 Firebase Hosting에 두는 경우 `VITE_GUIDE_IMG_BASE=https://my-trip-planner-63b12.web.app/guide-img` 를 추가
4. 배포 후 발급된 도메인(예: `my-trip-planner.vercel.app`)을 **Firebase 콘솔 → Authentication → Settings → 승인된 도메인** 에 추가 (Google 로그인 팝업이 `auth/unauthorized-domain` 으로 막히는 것을 방지)
5. Firebase 프로젝트의 Firestore 보안 규칙을 배포한다 (`firebase deploy --only firestore:rules`). Hosting까지 함께 쓰려면 `firebase deploy` (Hosting + rules + indexes)
6. 이후 `main` 브랜치에 푸시할 때마다 Vercel이 자동으로 다시 빌드·배포합니다. (화면 전환은 경로가 아닌 쿼리 파라미터(`?invite=CODE`) 기반이라 별도 rewrite 없이 동작합니다)

> `firestore.rules` 는 `firebase.json` 설정대로 Hosting(`dist`, SPA rewrite, 캐시 헤더) · Firestore rules/indexes · 에뮬레이터를 한 번에 배포/실행합니다.

---

## 🖼 사진 자산 안내

여행 가이드 사진 218장은 **저작권 보호를 위해 공개 저장소에서 제외**했습니다(`public/guide-img/` 는 `.gitignore` 대상). 사진은 별도 호스팅(현재 Firebase Hosting)에 두고 `VITE_GUIDE_IMG_BASE` 로 불러오는 구성을 지원하며, 사진 없이도 가이드의 텍스트·데이터는 정상 동작합니다.

---

## 🗂 Firestore 데이터 구조

```
trips/{tripId}
  title, origin, dest, startDate, endDate, budget, budgetNotes[], dayTitles{}
  ownerUid, members{uid:{name,email,photoURL,joinedAt,viaCode?}}, memberUids[], inviteCode
  createdAt, updatedAt

  places/{placeId}        day, order, time, title, category, lat, lng, addr, memo, linkLabel, linkUrl
  budgetItems/{itemId}    name, desc, amount, icon, color, order
  checklist/{itemId}      label, desc, done, order

inviteCodes/{code}        { tripId, ownerUid, createdAt }   ← 초대 링크 코드 → 여행 ID 매핑
```

- 내 여행 목록은 `where('memberUids', 'array-contains', uid)` 한 가지 쿼리만 사용합니다(복합 인덱스 불필요).
- 방장이 여행을 삭제하면 하위 컬렉션(places·budgetItems·checklist)과 `inviteCodes/{code}` 문서를 **배치로 함께 삭제**합니다.

### 보안 규칙 요약 (`firestore.rules`)

| 대상 | 규칙 |
|---|---|
| `trips/{tripId}` 읽기 | `memberUids`에 내 uid가 있는 멤버만 (`get` / `array-contains` 목록 쿼리) |
| 여행 생성 | 로그인한 사용자가 **자기 자신만** 멤버(`ownerUid == uid`, `memberUids == [uid]`)로 생성 |
| 멤버의 일반 편집 | 멤버만. `ownerUid`·`memberUids`·`members`·`createdAt` 불변, `inviteCode` 변경은 방장만 |
| **초대 링크 합류** | 로그인한 비멤버가 **자기 자신 1명만** `members`/`memberUids`에 추가할 때만 허용. 조건: `members[uid].viaCode == 여행의 현재 inviteCode`, `inviteCodes/{code}` 문서가 존재하며 그 `tripId`가 이 여행일 것, 그 외 필드 불변 |
| 여행 삭제 | 방장(`ownerUid`)만 |
| `places`·`budgetItems`·`checklist` | 부모 여행의 멤버만 읽기/쓰기 |
| `inviteCodes/{code}` | 로그인 사용자도 **단건 `get`만**(코드를 정확히 알 때) / `list` 전면 금지 / 생성·삭제는 방장만 |
| 그 외 모든 경로 | 전면 차단 |

> “링크를 아는 사람만 합류”를 규칙으로 증명합니다. `inviteCodes`는 목록 조회가 막혀 있어 코드를 추측·열람할 수 없고, `viaCode`가 여행의 현재 `inviteCode`와 다르면(재발급된 경우 등) 합류가 거부됩니다.

---

## 🧱 프로젝트 구조

```
.
├─ .env.example             # VITE_FIREBASE_* 자리표시자 + 선택 VITE_GUIDE_IMG_BASE
├─ .firebaserc.example
├─ firebase.json            # Hosting(dist, SPA rewrite, 캐시 헤더) + Firestore rules/indexes + emulators
├─ firestore.rules          # 보안 규칙
├─ firestore.indexes.json
├─ rules-test.mjs           # Firestore 에뮬레이터 규칙 테스트 (50개 체크)
├─ index.html
├─ package.json / tsconfig.json / vite.config.ts
├─ scripts/
│  ├─ extract-guide-data.py   # 가이드 데이터 JSON 추출 스크립트 (원본 데이터는 가이드 저장소에서)
│  └─ verify-guide-images.mjs # 이미지 1:1 매칭 검증 (npm run verify:guide)
└─ src/
   ├─ main.tsx / App.tsx / styles.css
   ├─ firebaseConfig.ts     # import.meta.env.VITE_FIREBASE_* 읽기
   ├─ firebase.ts           # Firebase 초기화 · Auth/Firestore 오류 한국어 안내
   ├─ types.ts / constants.ts
   ├─ sampleTrip.ts         # 샘플 여행: 제주 2박 3일 (3일·10곳·예산 600,000원·체크리스트 5개)
   ├─ utils/                # date.ts · geo.ts · format.ts · leafletGlobal.ts
   ├─ data/
   │  ├─ plannerApi.ts      # 데모/Firebase 공통 인터페이스 (+ addPlaceToTrip · addChecklistToTrip)
   │  ├─ useAuthSession.ts  # Google 로그인(팝업→리다이렉트 폴백)
   │  ├─ useFirebasePlanner.ts  # Firestore 실시간 구독 + CRUD + 초대/합류
   │  ├─ useDemoPlanner.ts  # 로그인 전 데모(localStorage)
   │  ├─ travelGuideData.json   # 🌍 여행 가이드 데이터 (36개 도시 · MONTHLY_WEATHER · IMG_DIMS)
   │  ├─ travelGuide.ts     # 가이드 타입·날씨·정렬·맵 링크·도시 매칭·담기 대상·이미지 경로 헬퍼
   │  ├─ guideGeocode.ts    # 명소 좌표 Nominatim 조회 (캐시)
   │  └─ normalize.ts
   └─ components/
      ├─ Landing.tsx / Planner.tsx / TripListView.tsx
      ├─ ItineraryView.tsx / PlaceCard.tsx / MapView.tsx
      ├─ BudgetView.tsx / ChecklistView.tsx
      ├─ TripDialog.tsx / PlaceDialog.tsx / InviteDialog.tsx
      ├─ BudgetItemDialog.tsx / ChecklistItemDialog.tsx
      ├─ Guide.tsx / GuideHome.tsx / GuideCityView.tsx   # 🌍 여행 가이드 홈·도시 상세
      ├─ AddToTripDialog.tsx / ScreenTabs.tsx            # ＋ 내 여행에 담기 모달 · 내 여행↔가이드 탭
      └─ Modal.tsx / ConfirmDialog.tsx / Toast.tsx / Avatar.tsx
```

---

## 🩺 문제 해결

| 증상 | 원인 · 해결 |
|---|---|
| `auth/unauthorized-domain` | Firebase 콘솔 → Authentication → Settings → **승인된 도메인**에 접속 주소 추가 |
| `auth/operation-not-allowed` / `configuration-not-found` | Authentication → Sign-in method → **Google 사용 설정**이 꺼져 있음 |
| `permission-denied` (여행 목록/여행 열기) | `firebase deploy --only firestore:rules` 로 규칙 배포 확인. 또는 그 여행의 멤버가 아님 |
| `not-found` / Firestore 오류 | Firestore Database가 아직 없음 → 콘솔에서 **데이터베이스 만들기** |
| 배포 후 새로고침 시 404 | `firebase.json`의 Hosting rewrite(`** → /index.html`) 확인 후 `firebase deploy --only hosting` (Vercel은 SPA rewrite 설정) |
| 초대 링크가 만료됐다고 나옴 | 방장이 코드를 재발급했거나 여행이 삭제됨 → 새 링크를 받기 |
| 로그인 팝업이 안 열림 | 팝업 차단 해제. 차단돼도 자동으로 리다이렉트 로그인으로 넘어감 |
| 장소 검색이 안 됨 | Nominatim(OpenStreetMap) 무료 API 일시 오류/요청 제한 → 잠시 후 재시도하거나 위도·경도 직접 입력 |
| 가이드 사진이 안 보임 | `VITE_GUIDE_IMG_BASE` 가 사진이 실제로 호스팅된 주소인지 확인 (비우면 같은 사이트의 `/guide-img`) |
| 모바일에서 로그인 후 멈춘 듯 | `signInWithRedirect` 후 페이지가 돌아오면서 자동 로그인 처리됨. 잠시 기다리거나 새로고침 |
