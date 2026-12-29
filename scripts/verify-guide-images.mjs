#!/usr/bin/env node
/**
 * 가이드 데이터의 모든 이미지 경로(/guide-img/...)가 실제 파일과 1:1 매칭되는지 검증한다.
 *  - 데이터가 참조하는 이미지 218장: public/guide-img 와 dist/guide-img 에 존재 + JPEG 매직 바이트 + 0바이트 아님
 *  - 디렉터리의 모든 파일이 데이터에서 참조됨(1:1)
 *  - 36개 도시 / 명소 218 / 먹거리 109종 / 실측 좌표 176곳 요약
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(readFileSync(join(root, 'src/data/travelGuideData.json'), 'utf8'));

const referenced = new Set();
let spots = 0;
let foods = 0;
let places = 0;
let placesWithCoords = 0;
for (const c of data.cities) {
  for (const s of c.spots) {
    spots += 1;
    referenced.add(s.img);
  }
  for (const p of c.photos) referenced.add(p);
  for (const f of c.foods) {
    foods += 1;
    for (const pl of f.places ?? []) {
      places += 1;
      if (Number.isFinite(pl.lat) && Number.isFinite(pl.lng)) placesWithCoords += 1;
    }
  }
}

let errors = 0;
const fail = (msg) => {
  console.error('FAIL ' + msg);
  errors += 1;
};

const isJpeg = (buf) => buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;

for (const dir of ['public/guide-img', 'dist/guide-img']) {
  const abs = join(root, dir);
  if (!existsSync(abs)) {
    fail(`${dir} 디렉터리가 없어요`);
    continue;
  }
  const files = new Set(readdirSync(abs));
  for (const ref of referenced) {
    const name = ref.replace(/^\/guide-img\//, '');
    if (!ref.startsWith('/guide-img/')) fail(`잘못된 경로 접두사: ${ref}`);
    if (!files.has(name)) {
      fail(`${dir} 에 없음: ${name}`);
      continue;
    }
    const st = statSync(join(abs, name));
    if (st.size < 1000) fail(`${dir}/${name} 용량이 너무 작음 (${st.size})`);
    const head = readFileSync(join(abs, name)).subarray(0, 3);
    if (!isJpeg(head)) fail(`${dir}/${name} 이 JPEG 가 아님`);
  }
  for (const name of files) {
    if (!referenced.has('/guide-img/' + name)) fail(`${dir} 에 참조되지 않는 파일: ${name}`);
  }
  console.log(`${dir}: files=${files.size} referenced=${referenced.size}`);
}

console.log(
  `cities=${data.cities.length} spots=${spots} foods=${foods} places=${places} placesWithCoords=${placesWithCoords}`,
);
if (errors > 0) {
  console.error(`\n✗ 이미지 검증 실패: ${errors}건`);
  process.exit(1);
}
console.log('✓ 이미지 1:1 매칭 검증 통과 — 404/깨진 이미지 0건');
