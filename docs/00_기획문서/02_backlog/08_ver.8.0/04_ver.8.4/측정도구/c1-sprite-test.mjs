// 8.4 C1 시험 — 모든 종·폼 조합의 스프라이트 경로를 확인한다. 저장소 루트에서 실행.
//   node <이 파일> --baseline <out.json>   구현 전: 지금 경로를 저장
//   node <이 파일> <baseline.json>         구현 후: 끈 상태 = 기준, 켠 상태 = 30주년 폴더의 같은 이름
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "vite";

const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
const data = await server.ssrLoadModule("/src/lib/data.ts");
const { resolvePokemonSpriteUrl } = await server.ssrLoadModule("/src/lib/sprites.ts");
const pokemonList = JSON.parse(readFileSync("src/data/pokemon.json", "utf8"));

/** 그 종이 화면에서 받을 수 있는 폼 옵션 전부 */
function cases(p) {
  const out = [{}, { gender: "female" }, { stanceForm: "shield" }, { stanceForm: "blade" }, { heroForm: true }];
  for (const t of ["불꽃", "물", "얼음"]) out.push({ forecastType: t });
  for (const f of p.cosmeticForms ?? []) out.push({ cosmeticForm: f.id });
  for (const f of p.formVariants ?? []) out.push({ formVariant: f.id });
  for (const f of p.sizeForms ?? []) out.push({ sizeForm: f.id });
  for (const m of p.megaEvolutions ?? []) out.push({ activeMegaForm: m.form });
  return out;
}

const all = pokemonList.flatMap((raw) => {
  const p = data.getPokemon(raw.id);
  return cases(p).map((opts) => ({ p, opts, key: `${p.id} ${JSON.stringify(opts)}` }));
});

if (process.argv[2] === "--baseline") {
  writeFileSync(process.argv[3], JSON.stringify(Object.fromEntries(all.map((c) => [c.key, resolvePokemonSpriteUrl(c.p, c.opts)]))));
  console.log(`기준 저장: ${all.length}건`);
  await server.close();
  process.exit(0);
}

const baseline = JSON.parse(readFileSync(process.argv[2], "utf8"));
const stem = (url) => url.split("/").pop().replace(/\.[a-z]+$/, "").replace(/\s+/g, "");
/** 30주년에는 종마다 한 장뿐인 종(2026-11-20 사용자 결정) */
const ONE_IMAGE = ["마휘핑", "그우린차", "펌킨인", "포트데스", "플라제스"];

const fails = [];
const used = new Set();
for (const c of all) {
  const off = resolvePokemonSpriteUrl(c.p, c.opts);
  const on = resolvePokemonSpriteUrl(c.p, { ...c.opts, anniversary: true });
  if (off !== baseline[c.key]) fails.push(`끈 상태 변화: ${c.key} ${baseline[c.key]} → ${off}`);
  if (!off) continue;
  if (!on?.startsWith("/sprites/30주년/")) { fails.push(`30주년 아님: ${c.key} → ${on}`); continue; }
  used.add(on);
  if (!existsSync("public" + on)) fails.push(`파일 없음: ${on}`);
  if (on !== on.normalize("NFC")) fails.push(`NFC 아님: ${on}`);
  const expected = ONE_IMAGE.includes(c.p.id) ? c.p.id : c.p.id === "모르페코" ? "모르페코(배부른모양)" : stem(off);
  if (stem(on) !== expected) fails.push(`이름 다름: ${c.key} 기본 ${stem(off)} / 30주년 ${stem(on)}`);
}

await server.close();
console.log(`${all.length}건 확인, 30주년 파일 ${used.size}개 사용, 실패 ${fails.length}건`);
for (const f of fails.slice(0, 15)) console.log("  " + f);
process.exit(fails.length ? 1 : 0);
