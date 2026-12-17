// 8.5 L3 검수 데이터 수정(줄만 끼우거나 지운다) — node l3-review-apply.mjs <저장소> <A|B|AB> [extract.cjs 결과 json(B에 필요)]
import fs from "node:fs";
const [ROOT, MODE, EX] = process.argv.slice(2);
const die = (m) => { throw Error(m); };
const edit = (f, fn) => { const p = `${ROOT}/src/data/${f}.json`, t = fs.readFileSync(p, "utf8"), eol = t.includes("\r\n") ? "\r\n" : "\n", L = t.split(eol); fn(L); const o = L.join(eol); JSON.parse(o); fs.writeFileSync(p, o); };
const block = (L, id) => { const s = L.indexOf(`    "id": "${id}",`); if (s < 0) die("없음 " + id); let e = s; while (!/^  \},?$/.test(L[e])) e++; return [s, e]; };
const cmp = (a, b) => a.localeCompare(b, "ko");
if (MODE.includes("A")) edit("moves", (L) => {
  for (const n of ["드래곤옐", "코칭", "당신먼저"]) L.splice(block(L, n)[0] + 1, 0, '    "failsInSingles": true,');
  for (const [n, c] of [["암해머", "펀치"], ["브레이크클로", "베기"], ["에어커터", "바람"], ["록블라스트", "구슬/폭탄"], ["전자포", "구슬/폭탄"], ["암석포", "구슬/폭탄"], ["부리캐논", "구슬/폭탄"]]) {
    const [s, e] = block(L, n), k = L.findIndex((l, i) => i > s && i < e && l.startsWith('    "classification": ['));
    if (k > 0) { const z = L.indexOf("    ],", k); L[z - 1] += ","; L.splice(z, 0, `      "${c}"`); }
    else L.splice(s + 1, 0, '    "classification": [', `      "${c}"`, "    ],");
  }
});
if (MODE.includes("B")) {
  const ex = JSON.parse(fs.readFileSync(EX, "utf8")); let a = 0, r = 0;
  edit("moves", (L) => { const s = block(L, "용의춤")[0] - 1; L.splice(s, 0, ...JSON.stringify({ id: "기어체인지", pressureExempt: true, name: "기어체인지", type: "강철", category: "status", power: null, accuracy: null, pp: 12, priority: 0, effect: "톱니바퀴를 돌려서 자신의 공격을 1랭크, 스피드를 2랭크 올린다.", tags: ["랭크"], statChanges: [{ target: "self", stat: "atk", delta: 1 }, { target: "self", stat: "spe", delta: 2 }], makesContact: false }, null, 2).split("\n").map((l, i, z) => "  " + l + (i === z.length - 1 ? "," : ""))); });
  edit("pokemon", (L) => { const ids = Object.fromEntries(JSON.parse(L.join("\n")).map((p) => [p.name, p.id])); for (const x of ex.learnsetDiff) {
    if (x.name === "태깅구르") continue; // 베껴그리기 표기 차이(8.5 N1N2 D2)일 뿐이다
    const range = () => { const [s, e] = block(L, ids[x.name]), k = L.findIndex((l, i) => i > s && i < e && l === '    "learnset": ['); if (k < 0) die("learnset " + x.name); let z = k + 1; while (!/^    \],?$/.test(L[z])) z++; return [k, z]; };
    const items = ([k, z]) => L.slice(k + 1, z).map((l) => JSON.parse(l.trim().replace(/,$/, "")));
    const before = items(range()), sorted = before.every((m, i) => !i || cmp(before[i - 1], m) <= 0);
    const now = before.filter((m) => !x.del.includes(m)); if (now.length !== before.length - x.del.length) die("삭제 " + x.name);
    for (const m of x.add) { const p = sorted ? now.findIndex((q) => cmp(m, q) < 0) : -1; now.splice(p < 0 ? now.length : p, 0, m); }
    const [k, z] = range(); L.splice(k + 1, z - k - 1, ...now.map((m, i) => `      "${m}"${i < now.length - 1 ? "," : ""}`));
    if (x.name === "스트린더") { // 지금 값은 로우한 모습의 학습표다 → 로우 폼 전용으로 옮긴다(에써르 암컷과 같은 방식)
      const s = block(L, ids[x.name])[0], v = L.findIndex((l, i) => i > s && l.trim() === '"id": "low",');
      L.splice(v + 1, 0, '        "learnset": [', ...before.map((m, i) => `          "${m}"${i < before.length - 1 ? "," : ""}`), "        ],"); }
    a += x.add.length; r += x.del.length;
  } }); console.log("추가", a, "삭제", r);
}
