# 바뀐 판의 첫 차이: python3 fix102-review-classify.py <기준 dump> <패치 dump> <시드,...>
import json, sys
A, B, seeds = sys.argv[1], sys.argv[2], sys.argv[3].split(",")
KEYS = ["move", "sheerForceAbilityName", "damage", "curedStatus", "curedStatusTarget", "shellBellHealAmount", "inflictedStatus", "stealthRockSetForSide", "spikesSetForSide", "spitePp", "itemRecoilDamage", "selfStatRises"]
def short(a):
    o = {k: a.get(k) for k in KEYS if a.get(k) not in (None, False, 0, [])}
    if isinstance(o.get("move"), dict): o["move"] = o["move"].get("name")
    return f'{a.get("actor")}:{json.dumps(o, ensure_ascii=False)}'
for s in seeds:
    x, y = json.load(open(f"{A}/{s}.json")), json.load(open(f"{B}/{s}.json"))
    for i, (p, q) in enumerate(zip(x, y)):
        if json.dumps(p, sort_keys=True) != json.dumps(q, sort_keys=True):
            pa, qa = p.get("actions", []), q.get("actions", [])
            for j, (u, v) in enumerate(zip(pa, qa)):
                if json.dumps(u, sort_keys=True) != json.dumps(v, sort_keys=True):
                    diffk = sorted(k for k in set(u) | set(v) if json.dumps(u.get(k), sort_keys=True) != json.dumps(v.get(k), sort_keys=True))
                    print(f"{s} T{p['turnNumber']} 행동{j} 다른 키={diffk}\n   기준 {short(u)}\n   패치 {short(v)}")
                    break
            else:
                print(f"{s} T{p['turnNumber']} 행동 밖 차이")
            break
