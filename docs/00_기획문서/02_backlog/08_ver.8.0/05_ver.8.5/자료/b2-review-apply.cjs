// B2 적용(설계 §1 규칙): learnset 배열에 줄만 끼운다. ko 가나다순(localeCompare)이면 제자리, 아니면 끝.
// 사용: node apply-b2.cjs <pokemon.json>
const fs = require('fs');
const file = process.argv[2];
const T = {
  자기암시: '후딘 아쿠스타 마임맨 입치트 파비코리 캐스퐁 앱솔 로즈레이드 포푸니라 로토무 히트로토무 워시로토무 프로스트로토무 스핀로토무 커트로토무 레파르다스 몽얌나 다부니 데스니칸 나루림 할비롱 저승갓숭',
  치근거리기: '샤미드 쥬피썬더 부스터 에브이 블래키 리피아 글레이시아',
  날개쉬기: '독침붕 삼삼드래', 게으름피우기: '염무왕', 순풍: '에몽가', 원더룸: '블래키',
};
const raw = fs.readFileSync(file, 'utf8');
const eol = raw.includes('\r\n') ? '\r\n' : '\n'; // 작업 트리는 CRLF일 수 있다
let lines = raw.split(eol);
const data = JSON.parse(lines.join('\n'));
const cmp = (a, b) => a.localeCompare(b, 'ko');
let n = 0;
for (const [mv, list] of Object.entries(T)) for (const sp of list.split(' ')) {
  const p = data.find((x) => x.id === sp);
  const idLine = lines.findIndex((l) => l === `    "id": "${sp}",`);
  const ls = lines.findIndex((l, i) => i > idLine && l === '    "learnset": [');
  if (idLine < 0 || ls < 0) throw new Error('못 찾음 ' + sp);
  let end = ls + 1; while (lines[end] !== '    ]' && lines[end] !== '    ],') end++;
  const items = lines.slice(ls + 1, end).map((l) => JSON.parse(l.trim().replace(/,$/, '')));
  if (items.includes(mv)) throw new Error('이미 있음 ' + sp + mv);
  const sorted = items.every((x, i) => i === 0 || cmp(items[i - 1], x) <= 0);
  let pos = sorted ? items.findIndex((x) => cmp(mv, x) < 0) : -1;
  if (pos < 0) pos = items.length;
  const ind = lines[ls + 1].match(/^\s*/)[0];
  if (pos === items.length) { lines[end - 1] += ','; lines.splice(end, 0, `${ind}"${mv}"`); }
  else lines.splice(ls + 1 + pos, 0, `${ind}"${mv}",`);
  n++;
}
fs.writeFileSync(file, lines.join(eol));
console.log('inserted', n);
