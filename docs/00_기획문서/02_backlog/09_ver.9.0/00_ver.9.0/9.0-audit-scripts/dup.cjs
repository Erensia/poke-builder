// 사용: node dup.cjs <repo> — 함수 본문 중복(정확/이름 무시), 한 줄 위임 함수, 소비자 1곳짜리 작은 모듈. 읽기 전용
const fs = require("fs"), cp = require("child_process"), path = require("path");
const root = process.argv[2];
const ts = require(path.join(root, "node_modules/typescript"));
const files = cp.execSync("git ls-files src scripts", { cwd: root, encoding: "utf8" }).split("\n")
  .filter((f) => /\.(ts|tsx|mjs)$/.test(f) && !f.startsWith("src/data/"));
const exact = new Map(), shape = new Map(), stmts = new Map(), wrappers = [], long = [];
const push = (m, k, v) => (m.get(k) ?? m.set(k, []).get(k)).push(v);
const tokens = (text, anon) => {
  const sc = ts.createScanner(ts.ScriptTarget.Latest, true, ts.LanguageVariant.Standard, text), out = [];
  for (let t = sc.scan(); t !== ts.SyntaxKind.EndOfFileToken; t = sc.scan())
    out.push(anon && (t === ts.SyntaxKind.Identifier || t === ts.SyntaxKind.StringLiteral) ? "_" : sc.getTokenText());
  return out;
};
for (const f of files) {
  const src = ts.createSourceFile(f, fs.readFileSync(path.join(root, f), "utf8"), ts.ScriptTarget.Latest, true);
  const line = (n) => src.getLineAndCharacterOfPosition(n.getStart()).line + 1;
  const visit = (n) => {
    if (ts.isFunctionLike(n) && n.body) {
      const name = n.name?.getText() ?? n.parent?.name?.getText() ?? "(anon)";
      const len = src.getLineAndCharacterOfPosition(n.end).line + 1 - line(n) + 1;
      const where = `${f}:${line(n)} ${name} ${len}L`;
      const body = n.body.getText();
      if (len >= 6) {
        const a = tokens(body);
        if (a.length >= 30) push(exact, a.join(" "), where);
        const b = tokens(body, true);
        if (b.length >= 60) push(shape, b.join(" "), where);
      }
      if (len >= 150) long.push([len, where]);
      if (ts.isBlock(n.body) && n.body.statements.length === 1 && n.parameters.length && ts.isFunctionDeclaration(n)) {
        const s = n.body.statements[0];
        if (ts.isReturnStatement(s) && s.expression && ts.isCallExpression(s.expression) &&
            s.expression.arguments.map((x) => x.getText()).join() === n.parameters.map((p) => p.name.getText()).join()) wrappers.push(where);
      }
    }
    // 연속 6문장 창 — 함수 안 복붙 구간
    if (ts.isBlock(n)) {
      const s = n.statements;
      for (let i = 0; i + 4 <= s.length; i++) {
        const t = tokens(s.slice(i, i + 4).map((x) => x.getText()).join("\n"));
        if (t.length >= 80) push(stmts, t.join(" "), `${f}:${line(s[i])} (${src.getLineAndCharacterOfPosition(s[i + 3].end).line + 2 - line(s[i])}L)`);
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(src);
}
const report = (title, m, skip = () => false) => {
  console.log(`\n== ${title}`);
  const seen = new Set();
  [...m.entries()].filter(([, v]) => v.length > 1).sort((a, b) => b[0].length * (b[1].length - 1) - a[0].length * (a[1].length - 1))
    .filter(([, v]) => { if (skip(v)) return false; const k = v.map((x) => x.replace(/:\d+.*/, "")).join("|"); const n = (seen.has(k) ? 1 : 0); seen.add(k); return !n || title.startsWith("정확"); })
    .slice(0, 25).forEach(([, v]) => console.log("  " + v.join("  ==  ")));
};
report("정확히 같은 함수 본문", exact);
const exactSets = new Set([...exact.values()].filter((v) => v.length > 1).map((v) => v.join()));
report("이름·문자열만 다른 함수 본문", shape, (v) => exactSets.has(v.join()));
report("같은 4문장 구간(파일 조합당 1건)", stmts);
console.log("\n== 인자를 그대로 넘기는 위임 함수"); wrappers.forEach((w) => console.log("  " + w));
console.log("\n== 150줄 이상 함수"); long.sort((a, b) => b[0] - a[0]).forEach(([, w]) => console.log("  " + w));
