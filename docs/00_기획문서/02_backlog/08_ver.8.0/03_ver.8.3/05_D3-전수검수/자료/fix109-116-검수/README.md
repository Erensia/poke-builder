# fix-109~116 검수 자료 (SD vs 엔진 장면 대조)

- `cmp.mjs`: `node cmp.mjs <SD 변환 빌드 폴더> <저장소 루트> <장면 파일.mjs> [장면 id 부분일치]` — 최대 난수·급소 없음. 장면에 `miss:true`면 SD 명중 75를 실패시키고 엔진 정확도 보정을 끈다. 경로는 이 PC 기준이니 집에서는 SD 빌드(`~/showdown-ref` 변환, 메모리 `showdown-build-on-this-pc`)를 다시 만들어 넘긴다.
- `g1`(S5 잠꼬대·S6) `g2`(S17 메가스톤·S37 내던지기) `g3`(S1·S4·S10·S13·S7) `g4`(S14) `g5`(S19) `g6`(S29) `g7`(S35) `g8`(S34).
- `audit-st.cjs`: 잠꼬대 제외 플래그(`nosleeptalk`·`charge`)를 SD와 엔진 데이터 511종으로 전수 대조(프로젝트 루트에서 실행, SD 빌드 경로 수정).
