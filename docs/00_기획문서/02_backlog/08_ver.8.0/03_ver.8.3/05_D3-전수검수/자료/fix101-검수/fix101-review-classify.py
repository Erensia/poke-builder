# 바뀐 판의 첫 차이: python3 fix101-review-classify.py <기준 dump> <패치 dump> <시드 목록 파일>
# trace[i] = 턴 결과. failsEncore(새 데이터 필드)는 빼고 비교한다. 첫 차이 턴의 바뀐 경로와 그 앞 2턴의 행동을 보여 준다.
import json, sys, collections
A, B, seeds = sys.argv[1], sys.argv[2], open(sys.argv[3]).read().split(",")
strip = lambda o: json.loads(json.dumps(o), object_hook=lambda d: {k: v for k, v in d.items() if k != "failsEncore"})
def walk(a, b, p=""):
    if json.dumps(a) == json.dumps(b): return []
    if isinstance(a, dict) and isinstance(b, dict): return [r for k in sorted(set(a) | set(b)) for r in walk(a.get(k), b.get(k), p + "." + k)]
    if isinstance(a, list) and isinstance(b, list) and len(a) == len(b): return [r for k in range(len(a)) for r in walk(a[k], b[k], f"{p}[{k}]")]
    return [(p, json.dumps(a, ensure_ascii=False)[:70], json.dumps(b, ensure_ascii=False)[:70])]
def acts(t): return [f'{x.get("actor")}:{(x.get("move") or {}).get("name")}' + (f'→{x["sleepTalkCalledMoveName"]}' if x.get("sleepTalkCalledMoveName") else "") + (f'→{x["copycatCalledMoveName"]}' if x.get("copycatCalledMoveName") else "") + (f'[{x["blockedReason"]}]' if x.get("blockedReason") else "") for x in t.get("actions", [])]
tally = collections.Counter()
for s in seeds:
    x, y = strip(json.load(open(f"{A}/{s}.json"))), strip(json.load(open(f"{B}/{s}.json")))
    i = next((k for k in range(min(len(x), len(y))) if x[k] != y[k]), None)
    if i is None: print(s, "길이만 다름"); continue
    w = walk(x[i], y[i]); keys = sorted({p.split(".")[-1].split("[")[0] for p, _, _ in w})
    tally[" ".join(keys[:4])] += 1
    print(f"## {s} 턴 {i + 1} 앞: {' | '.join(' '.join(acts(x[k])) for k in range(max(0, i - 2), i))}")
    print(f"   기준 {' '.join(acts(x[i]))}  /  패치 {' '.join(acts(y[i]))}")
    for p, a, b in w[:3]: print(f"   {p}: {a} → {b}")
print("\n## 첫 차이 경로 집계"); [print(f"  {n:4} {k}") for k, n in tally.most_common()]
