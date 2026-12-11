---
name: research library
description: 한국어 리서치 문서 연재물의 읽는 화면. 흰 종이에 회색 글이 한 단으로 내려가고, 그림은 본문보다 조금 넓은 옅은 회색 판 위에 놓여 글보다 먼저 눈에 들어온다.
colors:
  paper: "#ffffff"
  ink: "#1c1c1c"
  ink-2: "#444444"
  muted: "#666666"
  hair: "#e6e6e6"
  tint: "#f4f5f5"
  band: "#f5f6f6"
  card: "#ffffff"
  plate: "#ffffff"
  spot: "#1d6e80"
  spot-ink: "#ffffff"
  series-2: "#d07a2c"
  dim: "#c4c7c9"
  key-fill: "#e1f0f3"
  key-ink: "#0f4d5b"
  good-fill: "#ecf5ef"
  good-line: "#4f9668"
  good-ink: "#245a38"
  warn-fill: "#fbf3e7"
  warn-line: "#c08a3e"
  warn-ink: "#6e4a12"
  bad-fill: "#fbeeeb"
  bad-line: "#c4685a"
  bad-ink: "#8a2f22"
  quiet-fill: "#f2f2f2"
  quiet-line: "#d4d4d4"
  person-fill: "#f7eff4"
  person-line: "#b9789c"
  person-ink: "#7a3360"
  react-fill: "#f2f1fa"
  react-line: "#8c84c8"
  react-ink: "#4a4196"
  paper-dark: "#121416"
  ink-dark: "#e7e7e7"
  ink-2-dark: "#c2c2c2"
  muted-dark: "#9a9a9a"
  hair-dark: "#2c2f33"
  tint-dark: "#1b1e21"
  band-dark: "#1a1d20"
  card-dark: "#121416"
  spot-dark: "#6cc3d4"
  spot-ink-dark: "#121416"
  series-2-dark: "#f0a463"
  dim-dark: "#4a4f55"
  key-fill-dark: "#163a43"
  key-ink-dark: "#b6e6ef"
  good-fill-dark: "#15261b"
  good-line-dark: "#6fb98a"
  good-ink-dark: "#a6d9b7"
  warn-fill-dark: "#2a2213"
  warn-line-dark: "#d7a35c"
  warn-ink-dark: "#ebc68f"
  bad-fill-dark: "#311b18"
  bad-line-dark: "#e08b7e"
  bad-ink-dark: "#f1b2a8"
  quiet-fill-dark: "#1c1f22"
  quiet-line-dark: "#3c4045"
  person-fill-dark: "#2b1b26"
  person-line-dark: "#cf8db1"
  person-ink-dark: "#eab3d2"
  react-fill-dark: "#1e1c33"
  react-line-dark: "#9d95e0"
  react-ink-dark: "#cfc9f7"
typography:
  display:
    fontFamily: "Research Library Sans, sans-serif"
    fontSize: "58px"
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: "-0.035em"
  headline:
    fontFamily: "Research Library Sans, sans-serif"
    fontSize: "32px"
    fontWeight: 400
    lineHeight: 1.3
    letterSpacing: "-0.025em"
  standfirst:
    fontFamily: "Research Library Sans, sans-serif"
    fontSize: "19.5px"
    fontWeight: 400
    lineHeight: 1.75
    letterSpacing: "0em"
  opening:
    fontFamily: "Research Library Sans, sans-serif"
    fontSize: "19px"
    fontWeight: 500
    lineHeight: 1.7
    letterSpacing: "0em"
  subhead:
    fontFamily: "Research Library Sans, sans-serif"
    fontSize: "19px"
    fontWeight: 600
    lineHeight: 1.45
    letterSpacing: "0em"
  body:
    fontFamily: "Research Library Sans, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.8
    letterSpacing: "0em"
  title:
    fontFamily: "Research Library Sans, sans-serif"
    fontSize: "17px"
    fontWeight: 600
    lineHeight: 1.45
    letterSpacing: "0em"
  caption:
    fontFamily: "Research Library Sans, sans-serif"
    fontSize: "14.5px"
    fontWeight: 400
    lineHeight: 1.7
    letterSpacing: "0em"
  meta:
    fontFamily: "Research Library Sans, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "0em"
  label:
    fontFamily: "Research Library Sans, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "0em"
  figure-label:
    fontFamily: "Research Library Sans, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.35
    letterSpacing: "0em"
  code:
    fontFamily: "Source Code Pro, Research Library Sans, monospace"
    fontSize: "14.5px"
    fontWeight: 400
    lineHeight: 1.65
    letterSpacing: "0em"
rounded:
  band: "10px"
  card: "8px"
  small: "4px"
  circle: "50%"
spacing:
  gutter: "24px"
  gutter-phone: "18px"
  column: "760px"
  measure: "36em"
  figure: "42em"
  band-bleed: "32px"
  wide: "1120px"
  chapter: "96px"
  chapter-phone: "72px"
  rail: "168px"
  rail-gap: "48px"
  masthead: "52px"
components:
  masthead:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.muted}"
    typography: "{typography.meta}"
    height: "{spacing.masthead}"
  standfirst:
    textColor: "{colors.ink}"
    typography: "{typography.standfirst}"
  front-matter:
    textColor: "{colors.muted}"
    typography: "{typography.meta}"
  contents-toggle:
    textColor: "{colors.spot}"
  route-rail:
    textColor: "{colors.muted}"
    typography: "{typography.meta}"
    width: "{spacing.rail}"
  route-dot:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.circle}"
    size: "12px"
  route-dot-past:
    backgroundColor: "{colors.dim}"
  route-dot-current:
    backgroundColor: "{colors.spot}"
  link:
    textColor: "{colors.spot}"
  figure-band:
    backgroundColor: "{colors.band}"
    rounded: "{rounded.band}"
    padding: "26px 0 22px"
  figure-title:
    textColor: "{colors.ink}"
    typography: "{typography.title}"
  figure-source:
    textColor: "{colors.muted}"
    typography: "{typography.label}"
  card:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "11px 13px"
  card-key:
    backgroundColor: "{colors.key-fill}"
    textColor: "{colors.key-ink}"
    rounded: "{rounded.card}"
  callout-disc:
    backgroundColor: "{colors.spot}"
    textColor: "{colors.spot-ink}"
    rounded: "{rounded.circle}"
    size: "24px"
  code-block:
    backgroundColor: "{colors.tint}"
    textColor: "{colors.ink-2}"
    typography: "{typography.code}"
    rounded: "{rounded.card}"
    padding: "16px 18px"
  inline-code:
    backgroundColor: "{colors.tint}"
    rounded: "{rounded.small}"
---

# Design System: research library

## Overview

**Creative North Star: "그림이 앞장서는 설명 논문"**

흰 종이에 쓴 긴 설명 글이다. 주제를 모르는 독자가 처음부터 끝까지 읽고, 읽은 내용을 남에게 설명할 수 있게 되는 것이 목표다. 화면의 틀은 뒤로 물러서고 글과 그림이 앞에 선다. 그림은 본문보다 양옆으로 조금 넓은 옅은 회색 판 위에 놓인다. 그래서 스크롤을 내리면 "이 대목을 설명하는 그림"이 글보다 먼저 눈에 들어오고, 그림만 보고도 무엇과 무엇이 어떤 관계인지 말할 수 있다.

색은 아낀다. 본문과 제목은 흰 바탕에 회색과 검정에 가까운 글자로만 쓴다. 색은 두 곳에만 나온다. 하나는 청록 한 가지로, 링크와 지금 읽는 장, 그림 번호처럼 "여기를 보라, 이리로 가라"를 알려 줄 때만 쓴다. 다른 하나는 그림 안의 상자와 차트 색인데, 색마다 뜻이 정해져 있다. 장과 장 사이에는 선을 긋지 않고 넓은 여백을 둔다. 꾸밈이 없으니 핵심과 곁말은 글자 크기, 굵기, 여백으로만 가른다.

주제가 틀을 바꾸지 않는다. 논문이든 저장소든 웹 글이든 같은 화면에 선다. 문서는 색, 글꼴, 크기를 스스로 고르지 않고 이 파일의 값을 쓴다. 비교 기준은 독자들이 잘 읽힌다고 꼽는 외부의 설명 글(Distill 의 글 같은 것)이고, 모양을 베끼지는 않는다.

### 소유자가 정한 조건

이 조건은 디자인을 다시 하더라도 바꾸지 않는다.

- 본문은 한 단이다.
- 첫 화면은 제목, 그 바로 아래 답 문단 순서다.
- 장 이름은 짧게 쓰고, 장 위에 번호나 묶음 라벨을 달지 않는다.
- 그림과 표마다 한 줄 제목 줄과 "자료" 줄이 붙는다.
- 한글 층은 Research Library Sans(Pretendard GOV 축소판, `assets/fonts`)다. 본문 17px, 줄 간격 1.8, 자간 0, `word-break: keep-all`.
- 그림 안 글자는 12px 아래로 내리지 않는다.
- 폰 폭 390px 에서 쪽이 옆으로 밀리거나 그림이 잘리지 않는다.
- 밝은 화면과 어두운 화면을 모두 갖추고, 기기 설정을 따른다.
- 판 엔진, 셸 차트(`figure.plot`), Chart.js 의 코드와 마크업은 바꾸지 않는다. 엔진의 CSS 는 토큰과 모양 값(모서리, 화살표 이름표 바탕, 색 상자의 근거 줄 색)만 맞춘다.
- 문서는 HTML 한 파일이다. 글꼴은 저장소 안 파일을 상대 경로로 싣고, 외부 글꼴 서버를 부르지 않는다.

### 받아들이지 않는 것

- **꾸밈.** 도장, 맞춤 십자, 여백의 점 격자, 모서리 표시, 장식 괘선, 굵은 구분선, 그림 앞에 붙이는 일련번호 라벨.
- **누런 바탕과 노랑 강조.** 크림빛이나 누런 바탕, 노랑을 강조색으로 쓰는 것.
- **신문 지면 인상.** 가는 괘선 망, 각진 모서리 일색, 빽빽한 여러 단, 크림 바탕에 테라코타, 제목 위 대문자 라벨.
- **흔한 AI 화면.** 그라데이션, 가운데 정렬 큰 제목 화면, 같은 크기 카드 격자.
- **슬라이드 덱 흔적.** 장 번호 라벨, 긴 주장 문장으로 된 장 제목, 카드 나열, 숫자 타일.
- **성격 없는 기본 화면.** Tailwind 나 GitHub README 의 기본 스타일시트 같은 인상. 개편 전보다 낫지 않으면 실패다.

**Key Characteristics:**
- 한 단, 흰 종이, 회색 본문. 글 단은 760px, 문단은 36em.
- 제목은 크고 가볍게(400), 그 아래 답 문단이 먹 색으로 선다.
- 그림은 본문보다 양옆 32px 넓은 옅은 회색 판 위에 한 줄 제목과 자료 줄을 달고 선다.
- 색은 길 안내의 청록 하나와 그림 안의 뜻 있는 톤뿐이다.
- 장 사이는 선 없이 96px 여백. 넓은 화면은 왼쪽 차례, 그보다 좁으면 머리띠의 차례 단추와 읽은 만큼 차는 선으로 위치를 알려 주고 다른 장으로 보낸다.

## Colors

무채색 종이에 청록 하나: 본문과 화면 틀은 흰 바탕과 회색 글자로만 짜고, 색은 길을 알려 주는 청록 한 가지와 그림 안에서 뜻을 가진 톤에만 쓴다.

### Primary
- **청록 (Spot)** (#1d6e80, 어두운 화면 #6cc3d4): 링크, "이 글의 차례" 펼침, 왼쪽 차례의 지금 장 점, 머리띠의 읽은 선과 차례 단추의 지금 장, 그림 번호 원판, 판의 key 상자 테두리, 차트의 첫 계열, 초점 테두리, 코드의 키워드. 이 밖에는 칠하지 않는다.
- **청록 위 글자 (Spot ink)** (#ffffff / #121416): 번호 원판 안의 숫자.

### Secondary
- **주황 (Series 2)** (#d07a2c / #f0a463): 차트의 둘째 계열에만 쓴다.

### Neutral
- **종이 (Paper)** (#ffffff / #121416): 바탕. 어두운 화면은 아주 약하게 푸른 검정이다.
- **먹 (Ink)** (#1c1c1c / #e7e7e7): 제목, 답 문단, 장 첫 문장, 굵게 쓴 낱말, 그림 제목, 표 머리.
- **본문 회색 (Ink 2)** (#444444 / #c2c2c2): 본문, 캡션, 그림 부제, 원문 접힘.
- **흐린 회색 (Muted)** (#666666 / #9a9a9a): 머리띠의 이름, 앞붙이 이름표, 자료 줄, 왼쪽 차례, 축 글자, 상자 안 근거 줄.
- **가는 선 (Hairline)** (#e6e6e6 / #2c2f33): 1px 선 전부(앞붙이 위, 차례 목록, 출처 목록, 접힌 칸)와 차례의 빈 점 테두리.
- **그림 판 (Band)** (#f5f6f6 / #1a1d20): 그림 뒤에 까는 옅은 판.
- **옅은 바탕 (Tint)** (#f4f5f5 / #1b1e21): 코드 블록과 문장 속 코드.
- **상자 바탕 (Card)** (#ffffff / #121416): 판의 기본 상자, 패널, 그림 안 코드 블록. 종이와 같은 색이라 판 위에서 떠 보인다.
- **원문 그림 틀 (Plate)** (#ffffff, 두 화면 모두): 원문 그림 뒤. 투명 바탕에 검은 선으로 그린 논문 그림이 어두운 화면에서도 보이게 늘 흰색이다.
- **지난 자리 (Dim)** (#c4c7c9 / #4a4f55): 왼쪽 차례에서 읽고 지난 장의 점과 채워진 줄, 차트에서 강조하지 않은 계열.

### 그림의 톤
판과 손으로 그린 SVG 상자의 톤이다. 바탕(fill), 테두리(line), 글자(ink)가 한 벌이고, 뜻은 모든 문서에서 같다.
- **key**: 그 그림이 말하려는 상자 하나. 옅은 청록 바탕에 청록 테두리.
- **good / bad**: 맞는 곳·좋아지는 곳 / 틀린 곳·실패. 표에서는 같은 색 600 글자로 쓴다.
- **warn**: 조건, 주의. 황토색은 이 뜻일 때만 나온다.
- **quiet**: 배경, 재지 않은 것.
- **person**: 사람이 하는 일.
- **react**: 원문 밖의 반응. 점선 상자다.

### Named Rules
**The One Teal Rule.** 색 있는 강조는 청록 하나이고, 길 안내와 "여기를 보라"에만 쓴다. 바탕 띠, 단추 채움, 제목 글자, 넓은 면을 칠하지 않는다. 한 판에서 청록 테두리 key 상자는 하나다.

**The Color Stays in Figures Rule.** 본문, 제목, 앞붙이, 머리띠는 무채색이다. 청록이 아닌 색은 그림 안에서만 나온다. 경고의 황토와 둘째 계열의 주황도 그림 밖으로 나오지 않는다.

**The Color Speaks With Words Rule.** 초록과 빨강은 "통과", "늘어난다" 같은 글자와 함께만 뜻을 전한다. 색만으로 뜻을 전하지 않는다.

## Typography

**제목·본문 글꼴:** Research Library Sans(Pretendard GOV 축소판, 가변 400–800) 하나로 한글과 라틴을 함께 짠다. 띄어쓰기와 문장부호도 이 글꼴이 맡아 한글 낱말 사이가 고르게 벌어진다. 제목과 본문이 같은 글꼴이다. 큰 제목은 가벼운 400 으로 두고, 굵기는 작은 제목에만 쓴다.

**고정폭 글꼴:** Source Code Pro. 코드와 셸 차트의 눈금 숫자에 쓴다. 한글은 Research Library Sans 로 넘어간다.

글꼴 파일은 `assets/fonts` 에서 상대 경로로 싣는다. 축소판에 없는 글자는 기기 글꼴로 넘어간다.

### Hierarchy
- **Display** (400, 화면 폭에 따라 34–58px, 1.2, -0.035em, 줄 길이 균형): 문서 제목 하나.
- **Standfirst** (400, 19.5px · 폰 18.5px, 1.75, 먹 색, 36em): 제목 바로 아래 답 문단.
- **Headline** (400, 32px · 폰 26px, 1.3, -0.025em): 장 이름. 한두 낱말이다.
- **Opening** (500, 19px · 폰 18px, 1.7, 36em): 장 첫 문장. 장의 주장은 여기서 한다. 셸이 이 문장을 차례에 옮겨 적는다.
- **Subhead** (600, 19px, 1.45): 장 안의 작은 제목.
- **Body** (400, 17px, 1.8, 36em): 본문.
- **Title** (600, 17px, 1.45): 그림과 표의 한 줄 제목. 부제는 15px 본문 회색이다.
- **Caption** (400, 14.5px, 1.7): 그림 캡션과 원문 접힘의 글.
- **Meta** (400, 14px): 머리띠(1.3, 이름만 500), 앞붙이(1.6), 왼쪽 차례(1.45). 앞붙이 이름표는 12.5px 이다.
- **Label** (400, 13px, 1.6, 흐린 회색): 자료 줄. 앞의 "자료" 만 600 이다.
- **Figure label** (12px, 1.35): 그림 안에서 가장 작은 글자(화살표 이름, 축 설명, 차트 눈금). 판 상자의 글은 13.5px, 상자 제목은 14.5px, 근거 줄은 12.5px 이다.
- **Code** (Source Code Pro 400, 14.5px · 폰 12.5px, 1.65): 코드 블록. 문장 속 코드는 본문의 0.88배.

### Named Rules
**The Korean Layer Rule.** 한글은 본문 17px, 줄 간격 1.8, 자간 0, `word-break: keep-all`, `line-break: strict` 로 짠다. 한글에는 기울임이 없으므로 강조는 600 굵기와 먹 색으로 하고, `font-synthesis: none` 으로 가짜 기울임과 굵기를 막는다. 음수 자간은 문서 제목과 장 이름에만 준다.

**The Light Heading Rule.** 문서 제목과 장 이름은 크고 가벼운 400 이다. 굵기는 그림 제목, 장 안 소제목(600)과 장 첫 문장(500)에만 쓴다. 큰 굵은 줄 두 개가 겹쳐 서지 않는다.

**The 12px Floor Rule.** 그림 안 글자는 12px 아래로 내리지 않는다. `render.mjs` 가 재고, 재지 못하는 Chart.js 캔버스 글자는 셸이 기본 12px 로 둔다.

## Layout

한 단이다. 글 단은 760px 이고 쪽은 양옆 여백(24px · 폰 18px)을 더해 최대 808px 이다. 문단과 목록은 36em, 그림과 출처 목록, 접힌 칸은 42em 까지 쓴다.

첫 화면 순서는 고정이다. 머리띠(52px, 이름 하나) → 제목(위 여백 72px · 폰 48px) → 답 문단 → 가는 선 아래 이름표 달린 앞붙이 칸(보통 작성 / 종류 / 자료 / 출처) → 청록 "이 글의 차례" 펼침. 앞붙이는 답 문단과 같은 702px 에서 끝난다. 칸은 개수와 순서에 상관없이 차례로 줄을 바꿔 서고 "자료" 칸이 남는 폭을 쓴다. 폰에서는 "자료" 칸이 한 줄을 다 쓴다.

장은 96px(폰 72px) 여백으로 가른다. 장 사이에 선은 없다.

그림 판은 그림 위아래로 44px·48px 여백을 두고, 그림 양옆으로 32px 나간다(860px 아래에서는 여백만큼. 스크롤 막대가 있는 창에서도 쪽을 밀지 않게 기준 폭에 여유를 둔다). 4칸 이상인 판과 넓은 표는 넓은 칸(`figure.graphic.wide`)에 둔다. 1200px 아래에서 넓은 칸은 글 단 가운데에 서고, 폭은 1120px 과 화면 폭에서 128px 뺀 값 중 작은 쪽이되 글 단보다 좁아지지 않는다. 1200px 이상에서는 글 단과 같은 왼쪽 끝에서 오른쪽으로 펴고, 폭은 1120px 과 남은 폭에서 64px 뺀 값 중 작은 쪽이다(1280px 에서 976px, 1440px 부터 1120px).

길 찾기는 폭에 따라 다르다. 1200px 이상에서는 168px 차례가 화면 왼쪽에 고정되고, 글 단은 48px 띄워 그 오른쪽에서 시작한다. 차례, 글 단, 넓은 그림 폭(1120px)을 한 묶음으로 화면 가운데에 둔다. 머리띠는 쪽 위에 머문다. 그보다 좁으면 머리띠가 위에 붙고, 오른쪽의 차례 단추가 지금 장 이름을 보이며 누르면 장 목록이 열린다. 그 아래 2px 청록 선이 읽은 만큼 찬다. 쪽 끝까지 내리면 마지막 장이 지금 장이 된다.

760px 이하에서는 넓은 칸이 글 단 폭으로 돌아오고, 판은 읽는 순서대로 한 줄로 쌓인다. 칸 이름은 상자 안 칩이 되고 화살표는 상자 안 글줄이 된다. 640px 이하에서는 그림 판이 화면 끝까지 닿고(양옆 18px, 각진 모서리), 본문 표는 줄마다 한 덩어리로 쌓이며 칸 앞에 머리 이름이 붙는다. 나란히 견줄 숫자표(`table.scroll`)는 숫자 칸만 줄을 바꾸지 않고, 그래도 넘치면 표 안에서만 옆으로 넘긴다. 코드 블록도 화면 끝까지 쓴다.

인쇄할 때는 그림, 판, 표를 쪽 중간에서 자르지 않고, 길 찾기를 숨기고, 접힌 칸을 펼친다.

## Elevation & Depth

그림자는 없다. 깊이는 세 겹의 톤으로만 만든다. 흰 종이 → 옅은 회색 그림 판 → 판 위에 다시 종이 색으로 뜨는 상자(1px 톤 테두리). 어두운 화면도 같은 순서다.

**Shadow Vocabulary:** 없음. `box-shadow` 를 쓰지 않는다.

**The Flat Paper Rule.** 떠 보이는 느낌은 판과 종이의 톤 차이로만 낸다. 그림자, 광택, 질감으로 깊이를 흉내 내지 않는다.

## Shapes

모서리는 부드럽게 둥글다. 그림 판은 10px(폰에서는 화면 끝까지 닿아 0), 판의 상자와 코드 블록, 원문 그림 틀, 패널, 손으로 그린 SVG 상자는 8px, 칩과 문장 속 코드, 화살표 이름표, 판정 표시는 4px 이다.

원은 두 가지 뜻에만 쓴다. 왼쪽 차례의 위치 점(12px)과 그림 번호 원판(목록과 상자 24px, 그림 위 26px)이다.

선은 글 영역에서 1px 하나뿐이다. 앞붙이 위, 차례 목록, 출처 목록, 접힌 칸, 표의 줄에 쓴다. 표 머리 아래 선만 먹 색이다. 판 엔진의 축 선과 줄 사이 점선은 엔진 것이다. 막대 차트의 막대와 눈금 칸은 각지다.

펼치는 칸의 단추는 1.5px 꺾쇠다. 펼치면 0.2s 에 돌아간다.

## Components

- **머리띠 (Masthead)**: 조용한 이름 한 줄. "research library" 14px 500 흐린 회색, 높이 52px. 1200px 이상에서는 쪽 위에 머물고 선이 없다. 그보다 좁으면 위에 붙고 아래에 1px 선과 읽은 만큼 차는 2px 청록 선이 있으며, 오른쪽에 차례 단추가 선다.
- **차례 단추 (Jump)**: 1200px 아래 머리띠 오른쪽. 흐린 "차례" 뒤에 지금 장 이름(먹 색, 넘치면 말줄임)과 꺾쇠. 누르면 머리띠 바로 아래에 종이 색 목록(1px 선, 8px 모서리, 줄마다 15px 장 이름)이 열리고 지금 장은 청록 600 이다. 장을 고르거나 바깥을 누르거나 Esc 로 닫힌다. 셸이 장에서 만든다.
- **답 문단 (Standfirst)**: 제목 바로 아래, 본문보다 크고 먹 색인 400 글. 독자의 질문에 답한다.
- **앞붙이 (Front matter)**: 가는 선 아래 이름표 달린 네 칸. 이름표는 12.5px 흐린 회색, 값은 14px 이고 작성일만 600 먹 색이다. "자료" 칸에는 누가 낸 어떤 자료인지 쓴다(개수만 쓰지 않는다). "출처" 칸은 출처 목록으로 가는 링크다.
- **차례 펼침 (Contents)**: 청록 600 15px "이 글의 차례" 와 장 수, 꺾쇠. 펼치면 1px 선 사이로 줄마다 장 이름(600 청록 링크)과 장 첫 문장이 보인다. 셸이 장에서 만든다.
- **왼쪽 차례 (Route rail)**: 1200px 이상에서만 보인다. 폭 168px, 장 이름은 줄을 바꿔 선다. 창이 낮아 목록이 잘리면 지금 장이 보이게 목록만 넘긴다. "차례" 13px 600 흐린 머리 아래로 장마다 12px 점과 이름, 점을 잇는 2px 세로줄. 아직 안 읽은 장은 빈 점, 지난 장은 dim 으로 채운 점이고 세로줄도 거기까지 찬다. 지금 장은 청록 점과 600 먹 색 이름이다. 셸이 장에서 만든다.
- **링크 (Link)**: 청록 글자에 35% 청록 1px 밑줄(3px 띄움). 올리면 밑줄이 짙어진다. 키보드 초점은 2px 청록 테두리를 3px 띄워 두른다.
- **그림 판 (Figure)**: 이 디자인의 대표 부품. 옅은 회색 판 위에 600 한 줄 제목 → (부제) → 그림 → 캡션 → 메모 → "자료" 줄 순서다. 판, 셸 차트, Chart.js 차트, 손으로 그린 SVG, 원문 그림, 표가 모두 이 양식에 든다. 원문 그림은 1px 선 두른 흰 틀(8px, 안쪽 10px)에 넣는다. 이 틀은 어두운 화면에서도 흰색이다.
- **판 상자 (Board card)**: 8px 모서리, 1px 톤 테두리, 안쪽 11px 13px. 상자 제목 14.5px 600, 글 13.5px, 근거 줄 12.5px. 색 있는 상자의 근거 줄은 회색 대신 그 상자 글자색을 85% 로 섞어 쓴다. 화살표는 흐린 회색 1.6px 꺾은선이다. 링크인 상자는 올리면 톤 테두리 색으로 2px 윤곽이 생긴다.
- **번호 풀이 (Callouts)**: 청록 원판에 청록 위 글자(spot-ink) 색 숫자. 그림 위 지점에는 26px, 상자 오른쪽 위에는 24px 원판을 달고, 그림 아래 목록(15px)에서 같은 번호로 푼다. 본문이 그림 속 한 곳을 가리킬 때만 쓴다.
- **본문 표 (Table)**: 15px, 머리 13.5px 600 먹 색, 머리 아래 1px 먹 선, 줄마다 옅은 1px 선. 숫자는 오른쪽 정렬, 자릿수 맞춘 숫자. 강조 줄은 600 먹 색, 맞는 값과 틀린 값은 good / bad 글자색 600.
- **차트 (Chart)**: 선 그림은 강조한 첫 계열 청록, 둘째 주황, 나머지 dim. 막대 그림은 계열이 하나면 청록(강조하지 않은 줄은 dim)이고, 여럿이면 마지막 계열이 청록, 그 앞이 dim, 나머지가 주황이다. 격자와 축은 가는 선 색, 글자는 12px 흐린 회색. 값 표는 "값 표 보기" 로 접혀 함께 간다. 셸 차트와 Chart.js 가 같은 토큰을 읽는다.
- **코드 블록 (Code)**: 옅은 바탕, 8px 모서리(폰에서 화면 끝까지 닿으면 0), 안쪽 16px 18px. 그림 판 안에서는 상자 바탕에 1px 가는 선을 둘러 판과 가른다. 주석은 흐린 회색, 키워드는 청록, 틀린 곳은 bad 선 색 600.
- **원문 접힘·부록·출처 목록 (Folds and sources)**: 1px 선 사이의 접힌 칸과 1.5px 꺾쇠. 출처 목록은 줄마다 1px 선, 링크는 600, 설명은 14px 흐린 회색이다.
- **외부 반응 (React)**: react 톤의 1.5px 점선 상자. "외부 반응 · " 머리와 "원문 대조:" 줄이 붙고, 바꾸는 주장 바로 아래에 선다.

## Do's and Don'ts

### Do:
- **Do** 제목 바로 아래에 답 문단(19.5px, 먹 색)을 둔다.
- **Do** 그림과 표마다 600 한 줄 제목과 "자료" 줄(13px, 흐린 회색)을 붙인다.
- **Do** 그림은 옅은 회색 판(10px 모서리, 양옆 32px)에 올린다. 4칸 이상인 판과 넓은 표는 넓은 칸에 둔다.
- **Do** 장 이름은 한두 낱말로 짧게, 400 굵기로 쓴다. 장의 주장은 장 첫 문장(19px, 500)에 둔다.
- **Do** 한 판에서 key 상자는 하나만 둔다.
- **Do** 번호 원판은 본문이 그림 속 한 곳을 가리킬 때만 달고, 그림 아래에서 같은 번호로 푼다.
- **Do** 색은 이 파일의 토큰만 쓴다. 셸 `:root` 가 같은 값을 갖고 `node scripts/check-harness.mjs` 가 견준다.
- **Do** 밝은 화면과 어두운 화면을 모두 렌더해 보고, 폰 390px 에서 옆 밀림이 없는지 확인한다.

### Don't:
- **Don't** 장 사이에 선을 긋거나 굵은 구분선을 넣지 않는다. 글 영역의 선은 1px 가는 선뿐이다.
- **Don't** 도장, 맞춤 십자, 여백의 점 격자, 모서리 표시, 장식 괘선, 그림 앞 일련번호 라벨을 넣지 않는다. 왼쪽 차례의 점은 읽는 위치를 알려 주는 길 안내다.
- **Don't** 장 위에 번호 라벨이나 묶음 이름을 달지 않고, 장 이름을 긴 주장 문장으로 쓰지 않는다.
- **Don't** 본문에서 같은 모양 상자를 늘어놓거나 숫자 타일을 만들지 않는다. 상자는 판 그림 안에서 관계를 그릴 때만 쓰고, 상자의 큰 숫자(`.big`)를 줄지어 세우지 않는다.
- **Don't** 바탕을 누렇거나 크림빛으로 물들이지 않고, 노랑을 강조색으로 쓰지 않는다. 황토색은 판의 warn 상자에서 "주의" 뜻으로만 쓴다.
- **Don't** 청록을 바탕 띠, 단추 채움, 제목 글자, 넓은 면에 칠하지 않는다.
- **Don't** 그라데이션 바탕과 글자, 가운데 정렬 큰 제목 화면, 같은 크기 카드 격자를 쓰지 않는다. 막대 차트 칸의 눈금선은 엔진의 자라서 그대로 둔다.
- **Don't** 가는 괘선 망, 각진 모서리 일색, 빽빽한 여러 단으로 신문 지면 인상을 내지 않는다.
- **Don't** 그림자, 순흑(#000), 기울임 글자를 쓰지 않는다.
- **Don't** 문서마다 새 색, 새 글꼴, 새 크기를 만들지 않고, 외부 글꼴 서버를 부르지 않는다.
- **Don't** 판 엔진, 셸 차트, Chart.js 의 코드와 마크업을 고치지 않는다. 바꿀 것은 토큰과 엔진 CSS 의 모양 값이다.
- **Don't** 그림 안 글자를 12px 아래로 내리지 않고, 폰에서 쪽을 옆으로 밀거나 그림을 자르지 않는다.
