# C1 자르기 — 30주년 원본(400px)에서 하단 문구를 뺀 정사각형을 public/sprites/30주년/ 에 png 로 쓴다.
# 원본 폴더는 읽기만 한다. 사용(저장소 루트): python -P <이 파일> <30주년 원본 폴더>
# 이어서: python -P scripts/normalize_sprites.py --fix  →  npm run sprites
import sys
from pathlib import Path
from PIL import Image

src = Path(sys.argv[1])
dst = Path("public/sprites/30주년")
BOX = (40, 0, 360, 320)  # 좌우 10%·아래 20% 제거(400px 기준)
count = 0
for folder in sorted(src.iterdir()):
    if not folder.is_dir() or not (folder.name.endswith("세대") or folder.name == "메가진화"):
        continue
    (dst / folder.name).mkdir(parents=True, exist_ok=True)
    for png in sorted(folder.glob("*.png")):
        im = Image.open(png).convert("RGBA")
        assert im.size == (400, 400), (png, im.size)
        im.crop(BOX).save(dst / folder.name / png.name)
        count += 1
print(f"{count}장 → {dst}")
