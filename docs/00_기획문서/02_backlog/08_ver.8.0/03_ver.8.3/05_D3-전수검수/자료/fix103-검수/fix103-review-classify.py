# 첫 차이 턴과 그 턴의 페인트·고스트다이브 행동을 보인다. python3 fix103-review-classify.py <기준 dump> <패치 dump> <시드,...>
import json, sys
d0, d1, seeds = sys.argv[1], sys.argv[2], sys.argv[3].split(",")
for s in seeds:
    a = json.load(open(f"{d0}/{s}.json")); b = json.load(open(f"{d1}/{s}.json"))
    i = next((k for k, (x, y) in enumerate(zip(a, b)) if x != y), None)
    if i is None: print(s, "차이 없음"); continue
    def acts(t): return [(x["actor"], x.get("actorPokemonId"), (x.get("move") or {}).get("name"), x.get("damage"), x.get("blockedByProtectMoveName")) for x in t.get("actions", [])]
    base_prot = [x for x in acts(a[i]) if x[2] in ("방어", "판별", "킹실드", "니들가드", "토치카", "패스트가드", "버티기")]
    brk = [x for x in acts(a[i]) if x[2] in ("페인트", "고스트다이브")]
    print(s, f"T{a[i]['turnNumber']}", "기준", brk, "→ 패치", [x for x in acts(b[i]) if x[2] in ("페인트", "고스트다이브")], "| 방어측", base_prot)
