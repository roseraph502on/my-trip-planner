#!/usr/bin/env python3
"""세계 여행 가이드(v5, 36개 도시 · 먹거리 176곳 실측 좌표) 데이터를 추출해
   src/data/travelGuideData.json 으로 저장하고, 정적 사진 218장을
   public/guide-img/ 로 복사한다.

   원본: 저장소와 같은 상위 폴더의 travel-guide-vercel/index.html (가이드 최신 정적 빌드)
        travel-guide-vercel/img/*.jpg
   예) 구조가 <상위>/travel-guide-vercel 과 <상위>/my-trip-planner 라면 기본 경로 그대로 동작한다.
"""
from __future__ import annotations

import json
import pathlib
import re
import shutil
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent          # 저장소 루트
GUIDE_SRC = ROOT.parent / 'travel-guide-vercel'
SRC_HTML = GUIDE_SRC / 'index.html'
SRC_IMG = GUIDE_SRC / 'img'
OUT_JSON = ROOT / 'src' / 'data' / 'travelGuideData.json'
OUT_IMG = ROOT / 'public' / 'guide-img'

IMG_PREFIX = '/guide-img/'


def slice_const(src: str, name: str, next_marker: str) -> str:
    i = src.index(f'const {name}')
    i = src.index('=', i) + 1
    j = src.index(next_marker, i)  # 예: 'const IMG_DIMS' 또는 'function cityRegion'
    return src[i:j].strip().rstrip(';').strip()


def rewrite_img(path: str) -> str:
    """'img/xxx.jpg' 또는 'api/img/xxx.jpg' → '/guide-img/xxx.jpg'"""
    name = re.sub(r'^(?:api/)?img/', '', path)
    return IMG_PREFIX + name


def main() -> int:
    src = SRC_HTML.read_text(encoding='utf-8')

    cities = json.loads(slice_const(src, 'CITIES', 'const IMG_DIMS'))
    img_dims = json.loads(slice_const(src, 'IMG_DIMS', 'const MONTHLY_WEATHER'))
    weather = json.loads(slice_const(src, 'MONTHLY_WEATHER', 'const imgSrc'))
    country_region_raw = slice_const(src, 'COUNTRY_REGION', 'const REGION_LABEL')
    region_label_raw = slice_const(src, 'REGION_LABEL', 'function cityRegion') if 'const REGION_LABEL' in src else None

    # JS object literal('키': '값') → JSON
    def js_obj_to_json(literal: str) -> dict:
        literal = literal.strip().rstrip(';')
        literal = re.sub(r"'([^']*)'\s*:", r'"\1":', literal)
        literal = re.sub(r":\s*'([^']*)'", r': "\1"', literal)
        literal = re.sub(r',\s*([}\]])', r'\1', literal)
        return json.loads(literal)

    country_region = js_obj_to_json(country_region_raw)
    region_label = js_obj_to_json(region_label_raw)

    regions = [
        {'id': 'all', 'label': '전체'},
        {'id': 'chinese', 'label': '중화권'},
        {'id': 'japan', 'label': '일본'},
        {'id': 'europe', 'label': '유럽'},
    ]

    referenced: set[str] = set()
    for c in cities:
        c['photos'] = [rewrite_img(p) for p in c.get('photos', [])]
        for s in c.get('spots', []):
            s['img'] = rewrite_img(s['img'])
            referenced.add(s['img'][len(IMG_PREFIX):])
        for p in c.get('photos', []):
            referenced.add(p[len(IMG_PREFIX):])
        # foods: places 좌표는 그대로 유지
        for f in c.get('foods', []):
            for pl in f.get('places', []):
                if not (isinstance(pl.get('lat'), (int, float)) and isinstance(pl.get('lng'), (int, float))):
                    raise SystemExit(f"좌표 누락: {c['id']} / {f['id']} / {pl.get('name')}")

    out = {
        'source': 'travel-guide v5 (work/travel-guide-vercel/index.html)',
        'cities': cities,
        'monthlyWeather': weather,
        'imgDims': img_dims,
        'countryRegion': country_region,
        'regionLabel': region_label,
        'regions': regions,
    }
    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_JSON.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')

    # 이미지 복사 (전체 삭제 후 정확히 218장만)
    if OUT_IMG.exists():
        shutil.rmtree(OUT_IMG)
    OUT_IMG.mkdir(parents=True, exist_ok=True)
    src_files = sorted(p.name for p in SRC_IMG.iterdir() if p.is_file())
    for name in src_files:
        shutil.copy2(SRC_IMG / name, OUT_IMG / name)

    missing_src = sorted(referenced - set(src_files))
    print(f'cities={len(cities)} spots={sum(len(c["spots"]) for c in cities)} '
          f'foods={sum(len(c["foods"]) for c in cities)} '
          f'places={sum(len(f.get("places", [])) for c in cities for f in c["foods"])}')
    print(f'referenced images={len(referenced)} copied={len(src_files)} missing_from_src={missing_src}')
    print(f'json={OUT_JSON} ({OUT_JSON.stat().st_size:,} bytes)')
    print(f'public/guide-img total={sum(p.stat().st_size for p in OUT_IMG.iterdir()):,} bytes')
    if missing_src:
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
