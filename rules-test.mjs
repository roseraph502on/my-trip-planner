/**
 * firestore.rules 검증 스크립트 (Firestore 에뮬레이터)
 *
 * 실행:
 *   npm run test:rules
 *   (내부적으로 `firebase emulators:exec --only firestore --project demo-trip-planner "node rules-test.mjs"` 실행)
 *
 * Java 11+ 가 필요하고, 처음 한 번 `firebase setup:emulators:firestore` 로 에뮬레이터를 받아 둡니다.
 */
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';

const PROJECT_ID = process.env.GCLOUD_PROJECT || 'demo-trip-planner';
const HOST = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const [host, port] = HOST.split(':');

const testEnv = await initializeTestEnvironment({
  projectId: PROJECT_ID,
  firestore: { host, port: Number(port) },
});

let passed = 0;
const failed = [];

async function ok(name, promise) {
  try {
    await promise;
    passed++;
    console.log('PASS', name);
  } catch (e) {
    failed.push([name, e.message]);
    console.log('FAIL', name, '|', e.message);
  }
}

async function denied(name, promise) {
  try {
    await promise;
    failed.push([name, 'expected permission-denied but succeeded']);
    console.log('FAIL', name, '| expected deny but succeeded');
  } catch (e) {
    passed++;
    console.log('PASS', name, '|', e.code || e.message);
  }
}

const member = (name, viaCode) => ({
  name,
  email: `${name.toLowerCase()}@example.com`,
  photoURL: '',
  joinedAt: 1,
  ...(viaCode ? { viaCode } : {}),
});

const tripDoc = (title, ownerUid, code) => ({
  title,
  origin: '김포',
  dest: '제주',
  startDate: '2027-05-01',
  endDate: '2027-05-03',
  budget: 600000,
  budgetNotes: ['참고'],
  dayTitles: { '1': '제주 도착' },
  ownerUid,
  members: { [ownerUid]: member(ownerUid) },
  memberUids: [ownerUid],
  inviteCode: code,
  createdAt: 1,
  updatedAt: 1,
});

await testEnv.clearFirestore();

const alice = testEnv.authenticatedContext('alice').firestore();
const bob = testEnv.authenticatedContext('bob').firestore();
const carol = testEnv.authenticatedContext('carol').firestore();
const dave = testEnv.authenticatedContext('dave').firestore();
const anon = testEnv.unauthenticatedContext().firestore();

const CODE1 = 'CODE1ABCD';
const CODE2 = 'CODE2WXYZ';
const T1 = 'trip-1';

// ── 1. 여행 만들기 ──────────────────────────────────────────
{
  const b = writeBatch(alice);
  b.set(doc(alice, 'trips', T1), tripDoc('제주 여행', 'alice', CODE1));
  b.set(doc(alice, 'inviteCodes', CODE1), { tripId: T1, ownerUid: 'alice', createdAt: 1 });
  await ok('alice: 여행 + 초대코드 생성', b.commit());
}

await denied(
  'alice: ownerUid 를 다른 사람으로 지정해 생성',
  setDoc(doc(alice, 'trips', 'trip-bad'), { ...tripDoc('bad', 'bob', 'BADCODE1') }),
);

await denied(
  '익명: 여행 생성',
  setDoc(doc(anon, 'trips', 'trip-anon'), tripDoc('anon', 'nobody', 'ANONCODE')),
);

// ── 2. 읽기 권한 ───────────────────────────────────────────
await denied('anon: 여행 단건 읽기', getDoc(doc(anon, 'trips', T1)));
await denied('bob(비멤버): 여행 단건 읽기', getDoc(doc(bob, 'trips', T1)));
await ok(
  'alice(멤버): 내 여행 목록 array-contains 조회',
  getDocs(query(collection(alice, 'trips'), where('memberUids', 'array-contains', 'alice'))),
);
await ok('bob(비멤버): array-contains 목록 조회는 허용되고 빈 결과', (async () => {
  const snap = await getDocs(
    query(collection(bob, 'trips'), where('memberUids', 'array-contains', 'bob')),
  );
  if (snap.size !== 0) throw new Error('expected 0 docs, got ' + snap.size);
})());
await denied('bob(비멤버): 전체 여행 목록 무필터 조회', getDocs(collection(bob, 'trips')));

// ── 3. 초대 코드 조회 ────────────────────────────────────
await ok('bob: 초대 코드 단건 get', getDoc(doc(bob, 'inviteCodes', CODE1)));
await denied('bob: 초대 코드 목록 list', getDocs(collection(bob, 'inviteCodes')));
await denied('anon: 초대 코드 단건 get', getDoc(doc(anon, 'inviteCodes', CODE1)));

// ── 4. 초대 링크 합류 ────────────────────────────────────
await denied(
  'carol: 잘못된 viaCode 로 합류 시도',
  updateDoc(doc(carol, 'trips', T1), {
    'members.carol': member('Carol', 'WRONG123'),
    memberUids: arrayUnion('carol'),
    updatedAt: 2,
  }),
);
await denied(
  'carol: viaCode 없이 합류 시도',
  updateDoc(doc(carol, 'trips', T1), {
    'members.carol': member('Carol'),
    memberUids: arrayUnion('carol'),
    updatedAt: 2,
  }),
);
await denied(
  'carol: 합류하면서 제목도 함께 바꾸기',
  updateDoc(doc(carol, 'trips', T1), {
    'members.carol': member('Carol', CODE1),
    memberUids: arrayUnion('carol'),
    title: 'hacked',
    updatedAt: 2,
  }),
);
await denied(
  'carol: 합류하면서 다른 멤버(dave)도 함께 추가',
  updateDoc(doc(carol, 'trips', T1), {
    'members.carol': member('Carol', CODE1),
    'members.dave': member('Dave', CODE1),
    memberUids: arrayUnion('carol', 'dave'),
    updatedAt: 2,
  }),
);
await denied(
  'carol: 자기 자신을 추가하며 다른 멤버(alice) 정보도 바꾸기',
  updateDoc(doc(carol, 'trips', T1), {
    'members.alice.joinedAt': 999,
    'members.carol': member('Carol', CODE1),
    memberUids: arrayUnion('carol'),
    updatedAt: 2,
  }),
);
await denied(
  'carol: 멤버 정보를 통째로 덮어쓰며 합류 (alice 정보 변경 포함)',
  updateDoc(doc(carol, 'trips', T1), {
    members: {
      alice: { ...member('alice'), joinedAt: 999 },
      carol: member('Carol', CODE1),
    },
    memberUids: ['alice', 'carol'],
    updatedAt: 2,
  }),
);

await denied('carol(비멤버): 합류 전 places 읽기', getDocs(collection(carol, 'trips', T1, 'places')));

await ok(
  'bob: 올바른 초대 코드로 합류 (자기 자신만 추가)',
  updateDoc(doc(bob, 'trips', T1), {
    'members.bob': member('Bob', CODE1),
    memberUids: arrayUnion('bob'),
    updatedAt: 2,
  }),
);
await ok('bob(합류 후): 여행 읽기', getDoc(doc(bob, 'trips', T1)));
await ok(
  'bob(합류 후): array-contains 목록에 여행 포함',
  (async () => {
    const snap = await getDocs(
      query(collection(bob, 'trips'), where('memberUids', 'array-contains', 'bob')),
    );
    if (snap.size !== 1) throw new Error('expected 1 doc, got ' + snap.size);
  })(),
);
await denied(
  'bob(멤버): 다른 사람(eve)을 멤버로 추가 시도',
  updateDoc(doc(bob, 'trips', T1), {
    'members.eve': member('Eve', CODE1),
    memberUids: arrayUnion('eve'),
    updatedAt: 3,
  }),
);

// ── 5. 하위 컬렉션 (places / budgetItems / checklist) ───────
await ok(
  'bob(멤버): 장소 추가',
  setDoc(doc(bob, 'trips', T1, 'places', 'p1'), {
    day: 1,
    order: 0,
    time: '10:00',
    title: '도게츠교',
    category: 'sight',
    lat: 35.0129,
    lng: 135.6777,
    addr: '',
    memo: '',
    linkLabel: '',
    linkUrl: '',
    createdAt: 1,
    updatedAt: 1,
  }),
);
await ok('bob(멤버): 장소 목록 읽기', getDocs(collection(bob, 'trips', T1, 'places')));
await ok('alice(방장): bob 이 추가한 장소 수정', updateDoc(doc(alice, 'trips', T1, 'places', 'p1'), { title: '도게츠교 수정' }));
await ok('bob(멤버): 예산 항목 추가', setDoc(doc(bob, 'trips', T1, 'budgetItems', 'b1'), { name: '배', desc: '', amount: 1000, icon: '🚢', color: '#60a5fa', order: 0 }));
await ok('bob(멤버): 체크리스트 추가', setDoc(doc(bob, 'trips', T1, 'checklist', 'c1'), { label: '여권', desc: '', done: false, order: 0, updatedAt: 1 }));
await denied('carol(비멤버): 장소 읽기', getDocs(collection(carol, 'trips', T1, 'places')));
await denied(
  'carol(비멤버): 장소 추가',
  setDoc(doc(carol, 'trips', T1, 'places', 'p2'), { day: 1, order: 1, title: 'x' }),
);
await denied('carol(비멤버): 체크리스트 읽기', getDocs(collection(carol, 'trips', T1, 'checklist')));

// ── 6. 멤버의 일반 편집 권한 경계 ───────────────────────────
await ok('bob(멤버): 제목·예산 수정', updateDoc(doc(bob, 'trips', T1), { title: '제주 여행 (수정)', budget: 650000, updatedAt: 4 }));
await denied('bob(멤버): ownerUid 변경', updateDoc(doc(bob, 'trips', T1), { ownerUid: 'bob' }));
await denied('bob(멤버): memberUids 임의 변경', updateDoc(doc(bob, 'trips', T1), { memberUids: ['bob'] }));
await denied('bob(멤버): members 맵 임의 변경', updateDoc(doc(bob, 'trips', T1), { members: { bob: member('Bob', CODE1) } }));
await denied('bob(멤버): createdAt 변경', updateDoc(doc(bob, 'trips', T1), { createdAt: 999 }));
await denied('bob(멤버 아님 방장): inviteCode 변경', updateDoc(doc(bob, 'trips', T1), { inviteCode: 'HACKED12' }));

// ── 7. 초대 코드 재발급 (방장 전용) ─────────────────────────
{
  const b = writeBatch(alice);
  b.set(doc(alice, 'inviteCodes', CODE2), { tripId: T1, ownerUid: 'alice', createdAt: 5 });
  b.update(doc(alice, 'trips', T1), { inviteCode: CODE2, updatedAt: 5 });
  await ok('alice(방장): 새 초대 코드 발급 + inviteCode 교체', b.commit());
}
await denied('bob(멤버): 초대 코드 문서 삭제 시도', deleteDoc(doc(bob, 'inviteCodes', CODE1)));
await ok('alice(방장): 예전 초대 코드 문서 삭제', deleteDoc(doc(alice, 'inviteCodes', CODE1)));

await denied(
  'carol: 재발급 후 예전 코드(CODE1)로 합류',
  updateDoc(doc(carol, 'trips', T1), {
    'members.carol': member('Carol', CODE1),
    memberUids: arrayUnion('carol'),
    updatedAt: 6,
  }),
);
await ok(
  'carol: 새 코드(CODE2)로 합류',
  updateDoc(doc(carol, 'trips', T1), {
    'members.carol': member('Carol', CODE2),
    memberUids: arrayUnion('carol'),
    updatedAt: 6,
  }),
);

// ── 8. 위조 초대 코드 문서로는 합류 불가 ────────────────────
await ok(
  'dave: 자기가 만든 inviteCodes 문서 생성은 규칙상 허용(무해)',
  setDoc(doc(dave, 'inviteCodes', 'FAKECODE'), { tripId: T1, ownerUid: 'dave', createdAt: 7 }),
);
await denied(
  'dave: 위조 코드(FAKECODE)로 합류 시도',
  updateDoc(doc(dave, 'trips', T1), {
    'members.dave': member('Dave', 'FAKECODE'),
    memberUids: arrayUnion('dave'),
    updatedAt: 7,
  }),
);
await ok(
  'dave: 실제 코드(CODE2)로 합류',
  updateDoc(doc(dave, 'trips', T1), {
    'members.dave': member('Dave', CODE2),
    memberUids: arrayUnion('dave'),
    updatedAt: 8,
  }),
);

// ── 9. 삭제 권한 ───────────────────────────────────────────
await denied('bob(멤버): 여행 삭제', deleteDoc(doc(bob, 'trips', T1)));
await denied('carol(멤버): 여행 문서 삭제', deleteDoc(doc(carol, 'trips', T1)));

await ok(
  'alice(방장): 하위 문서 + 여행 + 초대코드 배치 삭제',
  (async () => {
    const b = writeBatch(alice);
    b.delete(doc(alice, 'trips', T1, 'places', 'p1'));
    b.delete(doc(alice, 'trips', T1, 'budgetItems', 'b1'));
    b.delete(doc(alice, 'trips', T1, 'checklist', 'c1'));
    b.delete(doc(alice, 'inviteCodes', CODE2));
    b.delete(doc(alice, 'trips', T1));
    await b.commit();
  })(),
);
await denied('alice: 삭제된 여행 다시 읽기', getDoc(doc(alice, 'trips', T1)));

// ── 10. 기타 경로 차단 ──────────────────────────────────────
await denied('임의 컬렉션 쓰기 차단', setDoc(doc(alice, 'anything', 'x'), { a: 1 }));
await denied('임의 컬렉션 읽기 차단', getDoc(doc(alice, 'anything', 'x')));

await testEnv.cleanup();

console.log(`\n===== RULES SUMMARY: ${passed} passed, ${failed.length} failed =====`);
for (const [name, msg] of failed) console.log('FAILED:', name, '|', msg);
process.exit(failed.length ? 1 : 0);
