# HANDOFF — PMP Prep

## 2026-11-30 기출 2250 메뉴 (구매 문제집 ProLab PMP Exam v26.10)
- 자료: 성은님 구매본 `Drive/001. 개인/002. PMP/PMP+기출+…zip` (= `private/inbox/pmp-2610.zip`, md5 동일). 개인 학습용·제3자 공유 금지 → git 금지, 사내 DB만.
- 파싱: `python3 scripts/parse_prolab.py private/_out/PMP_Exam_KR_v26.10.txt private/_out/PMP_Exam_ENKR_v26.10.txt private/prolab/prolab-2610.json`
  - 한글판 기준, 정답·해설은 원본(answerBasis official). 줄바꿈에서 사라진 띄어쓰기는 줄 폭이 다른 한영판과 맞춰 복원.
  - 2250문항 전부 변환(복수정답 86, 표 문항 16 → 지문에 마크다운 표, `Stem` 컴포넌트가 표로 그림).
- 분류: 에이전트가 ECO 코드·approach·tags만 붙임(`private/prolab/cls-out-*.json`) → 합쳐 `private/questions/prolab-2610.json` → `seed.mjs`로 사내 DB(pmpprep) 업로드. id `pl-2610-0001`~`2250`.
  - 분포 People 906 / Process 807 / Business 537, predictive 1430 / agile 596 / hybrid 224. 애매 약 13%(B2↔B8 신규 법규, R3↔B3 백로그 변경은 배치마다 기준이 갈림).
- 화면: 메뉴 `기출2250`(`src/components/Prolab.tsx`). 번호순 50문항 세트 45개·이어풀기·틀린 문항·무작위·번호 범위. 보기 순서 고정(A~E, 해설이 기호를 가리킴).
  기본 문제은행(오늘의 학습·문제학습·실전)에는 섞지 않음. 오답관리·학습현황에는 포함.

- 영문 병기(11-30): 영문판(`PMP_Exam_EN_v26.10.txt`)에서 `stemEn`·`optionsEn` 추출해 2250문항에 붙임(파서 함수 재사용, 영문 표는 ■ 구분 → 줄바꿈).
  풀이 화면 언어 태그 English(기본·파랑) → 한글(초록) → 영문+한글(보라), 문항마다 전환·기기에 기억(`pmp-prep:lang`). 해설은 한국어만.
  - /api/questions 응답이 4.7M자(gzip 1.8MB)로 커져 localStorage 캐시(`Q_CACHE`)는 용량 초과로 저장되지 않을 수 있음 → 오프라인 캐시가 필요하면 IndexedDB로 옮길 것.

- 핵심 표시(11-30): 문항 필드 `keyPhrases`·`keyPhrasesEn`(지문·보기 안의 구절 그대로). 풀이 화면 `핵심 표시` 버튼(기본 끔, 세션 동안 유지), 지문·보기 모두 바로 형광펜.
  추출 명세 `docs/pipeline/keyphrase-spec.md`, 입출력 `private/prolab/keys/`. 버튼 이름은 `핵심`, 켜면 보기·해설에도 칠함(제출 후 정답 보기는 초록·오답 보기는 빨강). 현재 #1~50만 완료 — 나머지는 저녁 보강 때 같이.
- 수정(11-30): 영문판 정답 줄이 'Q1 Answer:' 인데 'Ans:'만 인식해 727문항의 마지막 영문 보기에 영문 해설이 붙어 있었음 → 파서 수정(`ANS_EN`), 재적재. 파서에 `--en` 옵션 추가.

- 해설 배치(11-30): 오답 보기별 이유(`optionNotes`)를 보기 아래가 아니라 해설 아래에 A/C/D 한 줄씩(`WhyWrong`). 정답 보기 메모는 표시하지 않음(위 해설이 설명).
- 문항별 히스토리(11-30): 제출 후 해설 안의 `내 기록` 그래프 — 회차별 소요시간 막대·○/✕·고른 보기·확신도·날짜(풀기 전에는 보이지 않음). 같은 세션 재출제는 1회로 침. 기록 보관 한도 3000 → 12000(`MAX_HISTORY`), 구매 문제집은 기기 문항 캐시에서 제외.
- 보강 진행: 명세 `docs/pipeline/enrich-spec.md`, 입출력 `private/prolab/enrich/in|out-NN.json`(50문항×45). 조율 에이전트를 끼우면 동시 실행 한도(20)에 걸림 → 묶음 에이전트를 직접 띄울 것.

- 용어집·힌트(11-30): `src/data/glossary.ts`(275개 용어, 계산식 58개 — 직접 작성, 공개 가능). `src/lib/glossary.ts`가 지문·보기에서 용어를 찾음. 풀기 전 `힌트 N` 버튼(문항마다 눌러야 열림), 제출 후 `용어 해설`.
- 해설 출처 표시: 기출 문항은 `문제집 해설`(원문)과 `오답 보기별 이유 · Claude 보강`을 구분해 표시. 보강은 웹 조사 없이 문항·문제집 해설을 읽고 PMI 기준으로 직접 쓴 것, 정답은 문제집을 따름.
- 보강 현황: #901~2250(묶음 19~45) 완료·DB 반영(`node scripts/merge_enrich.mjs` → `seed.mjs`). #1~900(묶음 01~18) 남음 — 4묶음씩 돌릴 것(한 번에 45묶음 돌렸다가 5시간 사용량 한도에 걸림).

## 진행 중 / 다음
- [완료 11-30] 정답 검증: 블라인드 재풀이(`private/prolab/verify/solved-*.json`) 2008 일치 / 242 불일치 → 판정(`judge-out-*.json`): 문제집 맞음 116 · 갈릴 수 있음 112 · 문제집 오류 가능 14.
  - 정답은 바꾸지 않음(채점은 문제집 정답). 242문항에 `reviewNote`, 오류 가능 14문항만 answerBasis 'review'. 화면은 제출 후에만 표시(`ReviewNote`).
  - 오류 가능 14: 0007 0105 0466 0552 0642 0644 0888 0909 0917 0926 1063 1798 1824(정답 표기가 자체 해설과 어긋남) 1944. 따로 볼 것: 1518(정답 키 확인) 0803 1081 1863.
- [저녁] 문항별 보강(optionNotes·intent·perspective·tip) + 8판 관점(diffNote·edition). 성은님이 푸는 순서대로 세트 단위.
- [이후] 2250 전체 출제 패턴 요약.
