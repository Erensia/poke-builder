// 8.5 B2 — M-D 레귤레이션 기존 포켓몬 기술폭 추가 34건. 설계 `8.5-B2-기술폭설계.md` §3.
export default async function ({ data, check }) {
  const added = {
    자기암시: "후딘 아쿠스타 마임맨 입치트 파비코리 캐스퐁 앱솔 로즈레이드 포푸니라 로토무 히트로토무 워시로토무 프로스트로토무 스핀로토무 커트로토무 레파르다스 몽얌나 다부니 데스니칸 나루림 할비롱 저승갓숭",
    치근거리기: "샤미드 쥬피썬더 부스터 에브이 블래키 리피아 글레이시아",
    날개쉬기: "독침붕 삼삼드래",
    게으름피우기: "염무왕",
    순풍: "에몽가",
    원더룸: "블래키",
  };
  // 배우는 종 수 — 다른 종에 잘못 끼우거나 중복으로 넣은 것까지 잡는다(원더룸은 L3에서 픽시를 고치면 34)
  const counts = { 자기암시: 94, 치근거리기: 52, 날개쉬기: 28, 게으름피우기: 10, 순풍: 27, 원더룸: 34 };
  for (const [move, names] of Object.entries(added)) {
    const missing = names.split(" ").filter((id) => !data.getPokemon(id)?.learnset.includes(move));
    check(`8.5 B2 1: ${move} 추가 대상`, missing.length === 0, missing.join(" "));
    const n = data.POKEMON.reduce((sum, p) => sum + p.learnset.filter((m) => m === move).length, 0);
    check(`8.5 B2 3: ${move} 배우는 종 ${counts[move]}`, n === counts[move], String(n));
  }
  // 화강돌 자기암시: 게임 확인 대기였으나 L3 검수에서 SD·Serebii 확인 → 추가
  check("8.5 B2 2: 화강돌은 자기암시 있음(8.5 L3 B Q1 — SD·Serebii 모두 배운다)", data.getPokemon("화강돌").learnset.includes("자기암시"));
}
