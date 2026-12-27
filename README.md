# 영어 공부방 (English Study Site)

빌드가 필요 없는 정적 사이트(HTML/CSS/JS)입니다.
- **로컬**: `index.html`을 더블클릭해서 브라우저로 열면 바로 동작합니다.
- **배포**: 폴더를 그대로 GitHub Pages / Netlify / Cloudflare Pages에 올리면 됩니다. (`.nojekyll` 포함)

## 구조
```
index.html          페이지 틀 (해시 라우팅: #/, #/articles, #/articles/<id>, #/grammar, #/grammar/<id>, #/chunks, #/chunks/<id>, #/review, #/review/recall, #/review/cloze, #/review/shadow, #/review/misses, #/progress, #/train, #/dialogue, #/dialogue/<sessionId>)
css/style.css       스타일 (색상 코드: 원문 회색 / Ultra short 파랑 / 비즈니스 번역 굵은 초록+왼쪽 바 / 설명 연회색)
js/study.js         간격 반복 · 채점 · 기사↔표현 연결 · 음성 읽기 (DOM 없음)
js/app.js           렌더링 · 진도 저장(localStorage) · 내보내기/가져오기
js/dialogue.js      대화 연습: 말다리 서버 무한 대화(기본·키 불필요) · 분기형 역할극 · 대화 저장 · 고급 Gemini 직접 연결(키는 사용자 브라우저에만)
data/articles.js    오늘의 학습 기사 데이터  ← 매일 자동화가 여기만 수정
data/grammar.js     문법 구문 유닛 데이터
data/chunks.js      표현 덩어리(6유형) 데이터
data/dialogue.js    대화 연습 시나리오 4개(턴마다 캐주얼/원어민/포멀 3갈래 분기)
tests/run.js        node + jsdom 테스트 (speechSynthesis · fetch 목)
screenshots/        확인용 스크린샷
```

## 새 기사 추가하기 (data/articles.js만 수정)
`window.ARTICLES = [ ... ]` 배열 **맨 앞**에 객체 하나를 추가하세요. (사이트는 date 기준으로 최신순 정렬하므로 순서가 틀려도 괜찮습니다.)

```js
{
  "id": "d20261123",                       // 고유 ID: d + YYYYMMDD (진도 체크 키로 사용, 바꾸지 마세요)
  "date": "2026-11-23",                    // YYYY-MM-DD
  "dateLabel": "2026년 11월 23일 (월)",
  "title": "기사 제목",
  "outlet": "연합뉴스 (Yonhap News)",      // 괄호 앞부분이 짧은 매체명으로 쓰입니다
  "url": "https://...",
  "published": "2026년 11월 23일 07:10 (KST)",
  "field": "경제 · 고용",
  "basis": "선정 기준 설명 (선택)",          // 없으면 생략 가능
  "summary": "핵심 내용 2~3문장",
  "titleCard": { "no": 1, "ko": "제목 원문", "ultra": "Ultra short", "biz": "비즈니스 간결 번역", "note": "번역 설명" },
  "cards": [                               // 문장 2~9 (no: 2~9), alts = 대체 표현 칩
    { "no": 2, "ko": "...", "ultra": "...", "biz": "...", "note": "...", "alts": ["...", "..."] }
  ],
  "translation": ["문단1", "문단2"],        // 10. 전체 번역(본/요약)
  "translationLabel": "10. 전체 영어 번역본", // 선택. 생략 시 자동(첫 문단에 '요약'이 있으면 '(요약 번역)' 표시)
  "expressions": [["1", "한국어", "영어 표현", "예문"]]  // 11. 핵심 표현 20개
}
```
미국 기사를 고른 날에는 `ko` 자리에 영어 원문, `ultra`/`biz`에 한국어 해석 등을 넣고 `translationLabel`을 `"10. 전체 한국어 번역본"`으로 지정하면 됩니다.

## 진도
- 기사 / 문법 유닛 / 세부 패턴 / 표현 유형 / 개별 덩어리마다 ‘학습 완료’ 체크 → 브라우저 localStorage(`englishStudy.progress.v1`)에 완료 시각과 함께 저장. 저장소 키 이름은 바꾸지 않습니다.
- 표현 덩어리 카드의 ‘내 문장 만들기’는 같은 저장소의 `notes`에 보관됩니다. 내보내기·가져오기에 포함됩니다.
- ‘외웠어요’/‘익혔어요’를 체크하면 간격 반복(1·3·7·21·60일)에 등록됩니다. 기사 학습 완료 시 해당 기사의 핵심 표현도 함께 등록됩니다. 체크를 해제해도 복습 카드는 지우지 않습니다.
- 진도 페이지에서 JSON 내보내기(버전 3: items, notes, srs, settings, activity, misses)·가져오기(합치기/덮어쓰기, v1/v2 파일은 자동 이전)·초기화.
- 체크 키: `article:<id>`, `grammar:<unitId>`, `pattern:<patternId>`, `chunktype:<typeId>`, `chunk:<itemId>`. 기사 핵심 표현은 `expr:<articleId>:<n>`.

## 복습 · 기사 연결 · 발음
- 홈의 ‘오늘의 복습’ 위젯과 `#/review`에서 기한이 된 카드를 보고, 하루 목표(기본 새 표현 5개 + 복습 10개)를 조절할 수 있습니다. 연속 학습일과 최근 30일 달력은 홈·진도 페이지에 있습니다.
- 떠올리기(`#/review/recall`): 한국어 뜻을 보고 영어를 말하거나 적고, 쉬움/보통/어려움으로 다음 간격을 정합니다. 빈칸 채우기(`#/review/cloze`)는 예문에서 덩어리를 가리고 같은 방식으로 채점합니다.
- 듣고 따라 말하기(`#/review/shadow`): 브라우저 Web Speech API(`speechSynthesis`, en-US, 0.8×/1×)로 재생한 뒤 따라 말할 시간을 줍니다. 지원되는 브라우저에서는 마이크 녹음 후 바로 들어볼 수 있고, 지원하지 않으면 문장만 보여 줍니다. 표현·예문·기사 문장에도 듣기 버튼이 있습니다.
- 오답 노트(`#/review/misses`)는 어려움이거나 틀린 답을 모읍니다.
- 기사 영어 문장에 `data/chunks.js`의 표현이 나타나면 실행 시점에 찾아 하이라이트하고 카드로 연결합니다. 앞으로 매일 추가되는 기사에도 별도 하드코딩 없이 동작합니다. 카드에는 ‘기사에서 만난 문장’이 표시됩니다.

## 대화 연습 (#/dialogue)
- **말다리 서버 자동 연결(기본 · 키 입력 불필요)**: ⚙️ AI 설정의 연결 방식 기본값은 **🔗 말다리 서버 (추천 · 키 불필요)**. `POST https://maldari.onrender.com/api/english-chat` 로 최근 대화 기록을 보내 상대의 다음 대사 + 새 선택지 3개(캐주얼/원어민/포멀)를 받습니다. 서버가 Groq 무료 체인 → Gemini 무료 → Gemini 유료 순으로 답해 1~2초 안에 응답합니다.
  - 타임아웃 25초, 네트워크·타임아웃·5xx 실패 시 1회 자동 재시도. 대화 화면을 열 때 `GET /api/english-chat/health` 로 Render 슬립을 미리 깨워 둡니다(4분에 한 번).
  - 서버에 아예 닿지 않으면 시나리오 대화는 `data/dialogue.js` 의 **기본 분기 대사**로 이어 가고(안내 배너), 다음 선택지부터 다시 AI로 이어집니다.
  - `내 말로 답하기`(교정 + 반응 + 새 선택지), `자유 주제 시작`, 오늘 기사 주제·표현 덩어리 시작도 키 없이 바로 됩니다.
- **기본 분기 역할극**: 시나리오 4개(부동산 미팅 · 골프 라운딩 · 여행 & 바 · 데이트 · 연인 일상) · 각 4턴. 매 턴 같은 뜻을 **캐주얼 / 원어민 / 포멀** 톤으로 말하는 선택지 3개가 나오고, 고른 톤·내용에 맞춰 상대의 다음 대사가 달라집니다(`data/dialogue.js`의 `replies[턴][톤]`). AI 연결이 없을 때(고급 Gemini 모드 + 키 없음)의 안전망입니다(대표 주제 `classic`으로 시작).
- **세부 주제 순환(매번 다른 첫 상황)**: AI 연결이 있을 때 시나리오를 새로 시작하면 `data/dialogue.js`의 `subTopics`(시나리오당 7개 + 대표 주제 `classic` = 8개)에서 **직전에 쓴 주제를 피해** 다음 주제를 고릅니다(`S.topicRotation` — 뽑기 상자 방식이라 8개를 모두 거친 뒤에야 반복). 고른 주제의 `opening`·첫 선택지 3개로 시작하고, 이후 서버 프롬프트에는 `SUB-TOPIC`·`SITUATION`·`TOPIC FOCUS`가 실립니다. 대화방 헤더의 **`🔀 다른 주제로 시작`** 버튼을 누르면 지금 주제와 다른 주제로 새 대화가 열립니다(이전 대화는 대화방 목록에 남음). `대화 초기화`는 같은 주제를 처음부터 다시 시작합니다.
- **📄 내 자료로 대화하기**: 허브의 자료 카드에서 `.txt / .md / .pdf` 파일을 올리거나 텍스트를 붙여넣고 **대화 목적**(`미팅 · 질의응답` / `캐주얼 수다` / `발표 연습`)을 고르면, AI가 자료의 특정 숫자·문장을 짚어 질문•반응하는 무한 대화를 시작합니다. PDF는 그때만 `pdf.js`(cdnjs, 대체 unpkg)를 불러 브라우저에서 글자를 추출하고, 글자 없는 스캔 PDF는 붙여넣기 안내를 보여 줍니다. 텍스트는 제어문자·과한 공백을 정리해 **6,000자·8,500 UTF-8 바이트** 안으로 다듬고(초과 시 앞부분만, 문장 경계에서 마무리), 말다리 서버에는 `material`·`materialTitle` 필드로 보내 본문 16KB 제한 안에 들어가게 합니다(고급 Gemini 직접 연결 모드는 프롬프트에 본문을 직접 넣음). 대화방에는 자료 배지(`📄 제목 · N자 · 목적 · AI가 읽음`)와 미리보기가 표시됩니다.
- **고급 — 내 Gemini 키로 직접 연결**: ⚙️ AI 설정에서 연결 방식을 `🔑 내 Gemini 키로 직접 연결 (고급)`로 바꾸면 본인 Gemini API 키로 브라우저에서 직접 호출합니다(무료, Google AI Studio 발급).
- **저장 위치**: 대화·복습장·한글 해석 토글·연결 방식·주제 순환 상태는 `english_study_dialogue_v1`, Gemini 키는 `english_study_gemini_key_v1`(브라우저 localStorage에만 저장, 저장소에는 절대 넣지 않음). 기존 진도 키(`englishStudy.progress.v1`)와는 완전히 분리되어 있습니다.
- 시나리오 추가: `data/dialogue.js`의 `window.DIALOGUE_SCENARIOS`에 `opening`, `turns[4].options[3]`, `replies[4][tone]`(+ 선택 `classicLabel`, `subTopics[{key,label,situation,opening,options[3]}]`) 형식으로 추가하면 됩니다. `node tests/run.js`가 톤별 분기와 형식을 검사합니다.

## 테스트
`node tests/run.js` — Node와 jsdom이 필요합니다 (`npm install jsdom`). speechSynthesis는 테스트에서 목으로 대체합니다.

## 문법 유닛 추가
`data/grammar.js`의 `window.GRAMMAR` 배열에 같은 형식의 객체를 추가합니다. `explanation` 문단은 `<b>`, `<i>` 태그를 쓸 수 있습니다(그 외 필드는 텍스트로 표시).

## 표현 덩어리 추가
`data/chunks.js`의 `window.CHUNKS` 배열에 같은 형식의 유형 객체를 추가합니다. `items[].id`는 진도와 메모 키로 쓰이므로 바꾸지 마세요.

유형 안에는 `clusters`(의미 묶음)와 `compares`(헷갈리는 짝)가 있고, 각 항목은 `emoji`와 `similar` / `opposite` / `derived` 가지를 가집니다. 사이트에 있는 관련 표현은 `id`와 `typeId`로 연결됩니다.

```js
{
  "id": "collocations",
  "title": "연어",
  "en": "Collocations",
  "summary": "한 줄 소개",
  "explanation": ["설명 문단"],
  "items": [
    { "id": "col-make-a-decision", "chunk": "make a decision", "meaning": "결정하다",
      "exampleEn": "The board will make a decision next week.", "exampleKo": "이사회는 다음 주에 결정을 내릴 것이다." }
  ]
}
```
