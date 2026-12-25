// 8.6 B1 편집 중 파티의 종 중복 표시
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
export default async function ({ server, check }) {
  const { PartyBoard } = await server.ssrLoadModule("/src/components/PartyBoard.tsx");
  const { emptyPartySlot } = await server.ssrLoadModule("/src/lib/slotMutations.ts");
  const prev = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const count = (html, s) => html.split(s).length - 1;
  try {
    for (const [n, ids, tags] of [["1 라이츄 묶음", ["라이츄", "알로라라이츄", "잠만보"], 2], ["2 개굴닌자 묶음", ["개굴닌자", "지우개굴닌자"], 2], ["3a 겹침 없음", ["라이츄", "피카츄"], 0], ["3b 빈 파티", [], 0], ["5 로토무 3폼", ["로토무", "워시로토무", "히트로토무"], 3], ["6 두 묶음", ["라이츄", "개굴닌자", "알로라라이츄", "지우개굴닌자", "잠만보"], 4], ["7 같은 id 두 마리", ["잠만보", "잠만보"], 2]]) {
      const raw = JSON.stringify(Array.from({ length: 6 }, (_, i) => (ids[i] ? emptyPartySlot(ids[i]) : null)));
      const store = new Map([["champions-party-sim.party.v1", raw]]);
      Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => void store.set(k, v), removeItem: (k) => void store.delete(k) } });
      const html = renderToStaticMarkup(createElement(PartyBoard));
      const got = [count(html, "종 중복"), count(html, "party-board-dup-note"), store.get("champions-party-sim.party.v1") === raw];
      const want = [tags, tags ? 1 : 0, true];
      check("8.6 B1 " + n, String(got) === String(want), `got ${got} want ${want}`);
    }
  } finally {
    if (prev) Object.defineProperty(globalThis, "localStorage", prev); else delete globalThis.localStorage;
  }
}
