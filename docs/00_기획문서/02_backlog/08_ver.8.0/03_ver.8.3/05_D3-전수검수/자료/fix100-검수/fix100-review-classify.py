# fix-100 검수 — 바뀐 판의 첫 차이를 분류한다. python3 fix100-review-classify.py <기준 dump> <패치 dump> <시드 목록 파일>
import json, sys
A, B, L = sys.argv[1:4]
def diffkeys(x, y):
    ks = sorted(set(x) | set(y))
    return [k for k in ks if json.dumps(x.get(k), sort_keys=True) != json.dumps(y.get(k), sort_keys=True)]
out = {}
for line in open(L):
    s = line.split()[0]
    a = json.load(open(f"{A}/{s}.json")); b = json.load(open(f"{B}/{s}.json"))
    for i, (ta, tb) in enumerate(zip(a, b)):
        if json.dumps(ta, sort_keys=True) == json.dumps(tb, sort_keys=True): continue
        cause = None
        for part in ("actions", "endOfTurn"):
            for j, (xa, xb) in enumerate(zip(ta.get(part) or [], tb.get(part) or [])):
                if json.dumps(xa, sort_keys=True) == json.dumps(xb, sort_keys=True): continue
                ks = diffkeys(xa, xb)
                mv = (xa.get("move") or {}).get("name")
                cause = f"T{ta['turnNumber']} {part}[{j}] {xa.get('actorPokemonId','')}→{xa.get('defenderPokemonId','')} {mv} keys={ks[:6]} " + " ".join(f"{k}:{xa.get(k)}/{xb.get(k)}" for k in ks[:4] if not isinstance(xa.get(k), (dict, list)))
                break
            if cause: break
        if not cause: cause = f"T{ta['turnNumber']} other keys={diffkeys(ta, tb)}"
        out[s] = cause; break
    else:
        out[s] = f"len {len(a)}/{len(b)}"
for s, c in out.items(): print(s, c)
