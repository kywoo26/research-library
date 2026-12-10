---
name: research library
description: 한국어 리서치 문서 연재물의 도판 지면. 거의 흰 종이 위에 답이 먼저 서고, 그림과 표는 모서리에 맞춤 표시가 찍힌 도판으로 선다.
colors:
  paper: "#f5f4f6"
  ink: "#16181a"
  ink-2: "#3a3d42"
  muted: "#5d6067"
  hair: "#c9c7c4"
  tint: "#ebeaee"
  spot: "#16181a"
  spot-ink: "#f5f4f6"
  seal: "#dcddf3"
  card: "#fbfafc"
  series-2: "#6c70c4"
  dim: "#b8b6bd"
  paper-warm: "#faf6f5"
  paper-cool: "#eef3ef"
  key-fill: "#dcddf3"
  key-ink: "#16181a"
  good-fill: "#e5efe8"
  good-line: "#3b7651"
  good-ink: "#285a3b"
  warn-fill: "#f5eed8"
  warn-line: "#8a6800"
  warn-ink: "#6a5000"
  bad-fill: "#f6e3df"
  bad-line: "#a43a26"
  bad-ink: "#86291a"
  quiet-fill: "#edecef"
  quiet-line: "#b9b7bc"
  person-fill: "#f6e8f0"
  person-line: "#a13a70"
  person-ink: "#842c5b"
  react-fill: "#eeebf8"
  react-line: "#6b56b8"
  react-ink: "#523f97"
  paper-dark: "#16181a"
  ink-dark: "#ecebee"
  ink-2-dark: "#c9c8cd"
  muted-dark: "#a2a1a8"
  hair-dark: "#3b3d42"
  tint-dark: "#212327"
  spot-dark: "#ecebee"
  spot-ink-dark: "#16181a"
  seal-dark: "#3a3d70"
  card-dark: "#1c1e21"
  series-2-dark: "#a9acf0"
  dim-dark: "#55575c"
  paper-warm-dark: "#16181a"
  paper-cool-dark: "#16181a"
  key-fill-dark: "#2a2d55"
  key-ink-dark: "#dcddf3"
  good-fill-dark: "#16281d"
  good-line-dark: "#77c493"
  good-ink-dark: "#a6dcb8"
  warn-fill-dark: "#2b2511"
  warn-line-dark: "#d6a72a"
  warn-ink-dark: "#e9c55c"
  bad-fill-dark: "#3a1b17"
  bad-line-dark: "#ee8e7d"
  bad-ink-dark: "#f4b0a3"
  quiet-fill-dark: "#24262a"
  quiet-line-dark: "#55575c"
  person-fill-dark: "#341a2b"
  person-line-dark: "#da6aa6"
  person-ink-dark: "#f0a9d0"
  react-fill-dark: "#231d38"
  react-line-dark: "#a58af0"
  react-ink-dark: "#d2c4fb"
typography:
  display:
    fontFamily: "Libre Franklin, Research Library Sans, sans-serif"
    fontSize: "60px"
    fontWeight: 400
    lineHeight: 1.16
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Libre Franklin, Research Library Sans, sans-serif"
    fontSize: "34px"
    fontWeight: 400
    lineHeight: 1.25
    letterSpacing: "-0.015em"
  standfirst:
    fontFamily: "Libre Franklin, Research Library Sans, sans-serif"
    fontSize: "20px"
    fontWeight: 400
    lineHeight: 1.75
    letterSpacing: "0em"
  opening:
    fontFamily: "Libre Franklin, Research Library Sans, sans-serif"
    fontSize: "19px"
    fontWeight: 500
    lineHeight: 1.7
    letterSpacing: "0em"
  body:
    fontFamily: "Libre Franklin, Research Library Sans, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.8
    letterSpacing: "0em"
  title:
    fontFamily: "Libre Franklin, Research Library Sans, sans-serif"
    fontSize: "18px"
    fontWeight: 600
    lineHeight: 1.45
    letterSpacing: "0em"
  label:
    fontFamily: "Libre Franklin, Research Library Sans, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "0em"
  figure-label:
    fontFamily: "Libre Franklin, Research Library Sans, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.35
    letterSpacing: "0em"
  bar:
    fontFamily: "Source Code Pro, monospace"
    fontSize: "12.5px"
    fontWeight: 500
    lineHeight: 1.3
    letterSpacing: "0.14em"
  button:
    fontFamily: "Libre Franklin, Research Library Sans, sans-serif"
    fontSize: "15px"
    fontWeight: 500
    lineHeight: 1.6
    letterSpacing: "0em"
  code:
    fontFamily: "Source Code Pro, Research Library Sans, monospace"
    fontSize: "14.5px"
    fontWeight: 400
    lineHeight: 1.65
    letterSpacing: "0em"
rounded:
  none: "0px"
  circle: "9999px"
spacing:
  gutter: "24px"
  chapter: "80px"
  dot: "8px"
  bar: "72px"
  measure: "36em"
  figure: "42em"
  page: "808px"
  wide: "1120px"
components:
  bar:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.bar}"
    height: "{spacing.bar}"
  stamp:
    backgroundColor: "{colors.seal}"
    textColor: "{colors.ink}"
    rounded: "{rounded.circle}"
    size: "120px"
  standfirst:
    textColor: "{colors.ink}"
    typography: "{typography.standfirst}"
  contents-button:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    typography: "{typography.button}"
    rounded: "{rounded.none}"
    padding: "10px 18px"
  contents-button-hover:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
  graphic-title:
    textColor: "{colors.ink}"
    typography: "{typography.title}"
  graphic-source:
    textColor: "{colors.muted}"
    typography: "{typography.label}"
  link:
    textColor: "{colors.ink}"
  card:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "11px 13px"
  card-key:
    backgroundColor: "{colors.key-fill}"
    textColor: "{colors.key-ink}"
    rounded: "{rounded.none}"
  callout-pin:
    backgroundColor: "{colors.seal}"
    textColor: "{colors.ink}"
    rounded: "{rounded.circle}"
    size: "26px"
  code-block:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    typography: "{typography.code}"
    rounded: "{rounded.none}"
    padding: "16px 18px"
---

# Design System: research library

## Overview

**Creative North Star: "디자인 연감의 도판 지면"**

코팅하지 않은 거의 흰 종이에 찍은 디자인 연감의 도판 면이다. 독자는 주제를 모르는 채로 펼치고, 큰 제목 바로 아래의 답 문단부터 읽는다. 본문은 가운데 한 단으로 조용히 내려가고, 지면의 개성은 인쇄 도구에만 있다. 위에 붙은 고정폭 글자 띠, 모서리의 맞춤 십자, 1px 괘선, 빈 여백의 점 격자, 그리고 연재 이름을 두른 연한 남보라 도장 하나다. 도장은 아무것도 보증하지 않는다. 그림과 표는 모두 네 모서리에 + 표시가 찍힌 번호 붙은 도판으로 선다.

주제가 틀을 바꾸지 않는다. 논문이든 저장소든 웹 글이든 같은 지면에 선다. 문서는 색, 글꼴, 크기를 스스로 고르지 않는다. 글꼴은 `assets/fonts` 에서 싣는다.

받아들이지 않는 것: 장마다 붙는 번호 라벨과 묶음 이름, 장 제목으로 쓰는 긴 주장 문장, 같은 모양 카드의 나열, 숫자 타일, 늘 떠 있는 도구 막대, 미색 바탕에 세리프와 진한 빨강을 얹은 흔한 "AI 기사" 모양.

출처: 세계 카드 `design-annual-s-plate-section` 에서 온 값은 바탕 #F5F4F6 과 모서리 번짐(따뜻한 #FAF6F5, 푸른 #EEF3EF), 먹 #16181A, 도장 #DCDDF3, 괘선 #C9C7C4, 400 굵기의 grotesque 하나, 제목 자간 -0.02em, 본문 17px, 72px 고정폭 띠, 맞춤 십자, 8px 점 격자, 먹으로 채운 0 모서리 주 단추(0.1s 에 뒤집힘), 1px 테두리 보조 단추, 25s 로 도는 도장 고리다. 만들면서 채운 값은 어두운 화면 값 전부, 그림의 톤 색, `--spot` 을 먹과 같게 둔 것, 차트 둘째 계열 #6c70c4, 제목 상한 60px(카드는 92px), 그림 글자 하한 12px(카드는 11px), 한글 라벨에 자간을 주지 않은 것, 작은 제목과 장 첫 문장의 600·500 굵기, 폰의 52px 띠, 도장 글자 "RESEARCH LIBRARY" 다.

**Key Characteristics:**
- 한 단, 가운데. 글 단은 한 줄에 한글 약 40자.
- 답이 첫 화면에 있다.
- 그림·표마다 "도판 n" 한 줄 제목과 자료 줄, 네 모서리의 + 표시.
- 강조색은 도장의 남보라 하나. 나머지는 먹과 회색 괘선.
- 폰에서 쪽이 옆으로 밀리지 않는다.

## Colors

거의 흰 무채 종이에 순흑이 아닌 먹, 강조는 연한 남보라 도장 하나뿐인 지면이다. 종이는 왼쪽 위가 살짝 따뜻하고 오른쪽 아래가 살짝 푸르게 번진다.

### Primary
- **도장 (Seal)** (#dcddf3, 어두운 화면 #3a3d70): 도장 원판, 그림 번호 원판, 판에서 장이 주장하는 상자(key-fill 이 같은 값), 글 선택 바탕. 한 그림에 하나만.
- **먹 (Ink)** (#16181a / #ecebee): 본문, 제목, 링크 밑줄, 차례 단추의 채움. `--spot` 도 먹과 같아서 차트의 첫 계열과 key 상자의 테두리는 먹으로 그린다.

### Neutral
- **종이 (Paper)** (#f5f4f6 / #16181a): 바탕. `paper-warm` (#faf6f5) 과 `paper-cool` (#eef3ef) 이 두 모서리에서 번진다. 어두운 화면에서는 번짐이 없다.
- **둘째 먹 (Ink 2)** (#3a3d42 / #c9c8cd): 그림 부제, 캡션, 원문 접힘.
- **흐린 먹 (Muted)** (#5d6067 / #a2a1a8): 자료 줄, 정보 줄, 축 글자, 점 격자.
- **괘선 (Hairline)** (#c9c7c4 / #3b3d42): 1px 줄 전부.
- **연한 바탕 (Tint)** (#ebeaee / #212327): 인라인 코드.
- **판 (Card)** (#fbfafc / #1c1e21): 판의 상자, 코드 블록, 패널의 바탕.

### 그림의 톤
판과 손으로 그린 구조도의 상자 톤이다. 뜻은 모든 문서에서 같고, 색은 모두 토큰에서 온다.
- **key**: 그 그림이 주장하는 상자 하나(도장 색 바탕, 먹 테두리).
- **good / bad**: 좋아진다·맞는 곳 / 실패·틀린 곳. 늘 글자와 함께 쓴다.
- **warn**: 조건, 주의.
- **quiet**: 배경, 재지 않은 것.
- **person**: 사람이 하는 일.
- **react**: 원문 밖의 반응(점선 상자).
- **series-2, dim**: 차트의 둘째 계열(#6c70c4)과 나머지 계열.

### Named Rules
**The One Seal Rule.** 색이 있는 강조는 도장의 남보라 하나다. 도장, 번호 원판, key 상자 말고는 칠하지 않는다.

**The Color Speaks With Words Rule.** 빨강과 초록은 "막힘", "통과" 같은 글자와 함께만 쓴다. 색만으로 뜻을 전하지 않는다.

## Typography

**제목·본문 글꼴:** Libre Franklin(라틴) + Research Library Sans(한글, Pretendard GOV 의 축소판). grotesque 하나를 400 굵기로 제목과 본문에 함께 쓴다. 크기로 위계를 세우고 굵기는 작은 제목에만 쓴다.
**고정폭 글꼴:** Source Code Pro. 머리띠 글자와 코드, 차트 눈금. 한글은 Research Library Sans 로 넘어간다.

### Hierarchy
- **Display** (400, 34–60px, 1.16, -0.02em): 문서 제목 하나.
- **Standfirst** (400, 20px · 폰 18.5px, 1.75): 제목 바로 아래 답 문단.
- **Headline** (400, 34px · 폰 28px, 1.25, -0.015em): 장 이름. 짧은 이름이다.
- **Opening** (500, 19px · 폰 18px, 1.7): 장 첫 문장. 장의 주장은 여기서 한다.
- **Title** (600, 18px, 1.45): 그림·표의 한 줄 제목. 앞에 "도판 n" 이 흐린 13px 으로 붙는다.
- **Body** (400, 17px, 1.8, 36em): 본문.
- **Label** (400, 13px, 1.6): 자료 줄. 정보 줄은 14px.
- **Figure label** (12px, 1.35): 그림 안의 한글. 이보다 작게 쓰지 않는다.
- **Bar** (Source Code Pro 500, 12.5px, 0.14em, 대문자): 머리띠의 연재 이름. 자간은 라틴 대문자에만 준다.

### Named Rules
**The Korean Layer Rule.** 한글은 KRDS 값으로 짠다. 본문 17px, 줄 간격 1.8, 자간 0, `word-break: keep-all`, `line-break: strict`. 한글에는 기울임이 없으므로 강조는 600 굵게 하고 `font-synthesis: none` 으로 가짜 기울임과 굵기를 막는다. 한글 라벨에는 자간을 주지 않는다.

**The 12px Floor Rule.** 그림 안의 한글은 12px 아래로 내려가지 않는다. 고정폭 자리에 한글이 들어가면 12px 산세리프로 바꾼다.

## Layout

쪽은 가운데 한 단(최대 808px, 양옆 24px · 폰 18px)이다. 본문 문단은 36em, 그림과 표는 42em, 넓은 도판은 화면 폭 안에서 1120px 까지 쓴다. 넓은 도판은 760px 이하에서 글 단 폭으로 돌아오고, 판은 읽는 순서대로 한 줄로 쌓인다.

첫 화면 순서는 고정이다: 고정폭 띠(72px · 폰 52px) → 양 끝에 동그라미 십자가 달린 괘선, 오른쪽 십자 위에 도장 → 제목 → 답 문단 → 정보 줄(날짜, 종류, 근거 수, 출처 목록 링크) → 먹으로 채운 "이 글의 차례" 단추. 1180px 이상 화면에서는 정보 줄 왼쪽 바깥 여백에 8px 점 격자가 선다.

장은 80px(폰 56px) 위 여백과 왼쪽 끝 십자가 달린 1px 괘선으로 시작한다.

폰(640px 이하)에서 본문 표는 줄마다 한 덩어리로 쌓는다. 나란히 견줄 숫자표(`table.scroll`)는 표 안에서만 옆으로 넘긴다. 쪽 전체가 옆으로 밀리는 일은 없다.

## Elevation & Depth

그림자는 없다. 깊이는 1px 괘선, 표 머리와 차례 목록 위의 먹 줄, 판의 흰 바탕과 종이의 차이로만 만든다.

## Shapes

모든 모서리는 직각(0)이다. 상자, 단추, 칩, 막대, 코드 블록 모두 그렇다. 원은 두 곳뿐이다. 지름 120px(폰 84px) 도장과 지름 26px 번호 원판. 맞춤 십자는 두 가지다. 동그라미 있는 22px 십자는 지면과 장의 괘선 끝에, 동그라미 없는 15px + 는 도판의 네 모서리에 찍는다. 색은 먹과 같다.

## Components

- **고정폭 띠 (Bar)**: 위에 붙는 72px 줄. 연재 이름(대문자, 0.14em), 날짜, (고른 문서만) 지금 읽는 장 이름. 아래는 1px 괘선.
- **도장 (Stamp)**: 도장 색 원판에 먹 화살표, 바깥 고리 글자 "RESEARCH LIBRARY". 고리는 25s 에 한 바퀴 천천히 돈다. 동작을 줄인 설정과 인쇄에서는 멈추거나 숨는다.
- **답 문단 (Standfirst)**: 제목 바로 아래, 본문보다 큰 400 글.
- **정보 줄 (Byline)**: 위아래 괘선 사이의 14px 한 줄.
- **차례 단추 (Contents)**: 먹으로 채운 직사각형(10px 18px). 올리거나 펼치면 0.1s 에 바탕이 비고 먹 테두리만 남는다. 펼치면 장 이름과 장 첫 문장.
- **도판 양식 (Graphic)**: 네 모서리 + → "도판 n" 과 600 한 줄 제목 → 흐린 부제(있으면) → 그림이나 표 → 캡션 → 괘선 위 "자료" 줄. 판, 셸 차트, Chart.js, 손 SVG, 원문 그림, 표가 모두 이 양식에 든다. Chart.js 도 색을 토큰에서 읽는다.
- **판 (Board)**: 0 모서리 상자와 꺾은선 화살표. 상자 톤은 위 "그림의 톤" 을 따른다.
- **그림 번호 풀이 (Callouts)**: 도장 색 원판에 먹 번호와 1px 먹 테두리. 그림 아래 목록에서 같은 번호로 푼다. 본문이 그림 속 한 곳을 가리킬 때만 쓴다.
- **본문 표 (Table)**: 머리 아래 먹 1px, 줄마다 괘선 1px. 맞는 곳·틀린 곳은 good/bad 글자색과 600.
- **코드 블록 (Code)**: 판 바탕, 1px 괘선 틀. 폰에서는 글 단 양옆 여백까지 쓴다.
- **원문 접힘 (Original)**, **부록 (Appendix)**: 괘선 사이의 접힌 칸. 꺾쇠는 차례 단추와 같은 1.5px.

## Do's and Don'ts

### Do:
- **Do** 제목 바로 아래에 답 문단을 둔다.
- **Do** 그림과 표마다 한 줄 제목과 "자료" 줄을 붙인다.
- **Do** 4칸 이상인 판과 넓은 표는 넓은 도판(1120px)에 둔다.
- **Do** 색은 이 파일의 토큰만 쓴다. 셸의 `:root` 가 같은 값을 갖고 `node scripts/check-harness.mjs` 가 견준다.
- **Do** 그림 안 한글은 12px 이상, 산세리프로.
- **Do** 장 이름은 짧게 쓰고 주장은 장 첫 문장에 둔다.

### Don't:
- **Don't** 장 제목 위에 번호 라벨이나 묶음 이름을 달지 않는다. 번호는 도판에만 있다.
- **Don't** 장 제목을 주장 문장으로 길게 쓰지 않는다.
- **Don't** 같은 모양 카드를 나열하거나 숫자 타일을 쓰지 않는다. 표나 문단으로 쓴다.
- **Don't** 문서마다 새 색, 새 글꼴, 새 크기를 만들지 않는다.
- **Don't** 도장 색을 두 번째 강조로 넓히지 않는다. 배경 띠, 단추, 제목에 칠하지 않는다.
- **Don't** 그림자, 둥근 모서리, 순흑(#000)을 쓰지 않는다.
- **Don't** 모든 그림에 번호 원판을 달지 않는다. 막대 몇 개짜리 차트에 단 번호는 장식이다.
- **Don't** 폰에서 쪽을 옆으로 밀거나 그림을 자르지 않는다.
