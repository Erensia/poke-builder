# C1 미리보기 생성 — 30주년 로고를 앱 아바타 크기로, 원본/문구 잘라내기 비교. 사용: python -I -X utf8 c1-preview.py <30주년 폴더> <저장소> <출력 html>
import sys, pathlib
src, repo, out = map(pathlib.Path, sys.argv[1:4])
names = ["3세대/가디안", "메가진화/메가가디안", "1세대/리자몽", "6세대/개굴닌자", "9세대/그우린차"]
def cell(url, size, crop):
    # 잘라내기: 하단 문구(약 20%)를 뺀 위쪽 80%를 정사각 칸에 가운데로 확대
    img = f"width:{size*1.25}px;height:{size*1.25}px;margin-left:{-size*0.125}px" if crop else f"width:{size}px;height:{size}px"
    return f'<td><span style="display:inline-block;width:{size}px;height:{size}px;overflow:hidden;border-radius:10px;background:linear-gradient(135deg,#f95587,#d685ad)"><img src="{url}" style="display:block;{img}"></span></td>'
rows = ""
for theme, bg, fg in (("라이트", "#fff", "#111"), ("다크", "#171a21", "#eee")):
    rows += f'<h2>{theme}</h2><table style="background:{bg};color:{fg};border-spacing:14px"><tr><th></th><th colspan=4>지금</th><th colspan=4>30주년 원본</th><th colspan=4>30주년 문구 제거</th></tr>'
    for n in names:
        a = (repo / "public/sprites" / (n + ".webp")).resolve()
        b = (src / (n + ".png")).resolve()
        rows += f"<tr><td>{n}</td>"
        for p, crop in ((a, False), (b, False), (b, True)):
            url = p.as_uri() if p.exists() else ""
            rows += "".join(cell(url, s, crop) for s in (28, 36, 42, 56))
        rows += "</tr>"
    rows += "</table>"
out.write_text(f'<!doctype html><meta charset="utf-8"><title>C1 미리보기</title><body style="font:13px sans-serif">{rows}', encoding="utf-8")
