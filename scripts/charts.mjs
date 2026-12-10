#!/usr/bin/env node
// 문서의 figure.chart 가 쓰는 Chart.js 와 플러그인을 assets/vendor 의 고정본 경로로 불러오는 태그를 문서에 쓴다.
//   node scripts/charts.mjs research/<slug> [--check]
// 저장소는 통째로 Pages 에 올라가므로 research/<slug>/index.html 은 ../../assets/vendor/<file> 을 읽는다.
// 경로와 파일의 해시가 manifest.json 과 다르면 check-doc.mjs 의 vendor-pin 이 막는다.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { neededLibraries, VENDOR_SRC } from './lib/chart-needs.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const VENDOR = join(ROOT, 'assets', 'vendor');

const HELP = `사용법: node scripts/charts.mjs research/<slug> [--check]

figure.chart 가 있는 board·article 문서에 Chart.js 와 필요한 플러그인을 불러오는 태그를 쓴다. <main> 안,
script[data-charts] 바로 앞에 <script data-vendor="<id>@<version>" src="../../assets/vendor/<file>"></script>
를 manifest.json 순서로 쓴다. 문서는 저장소 안에서(Pages 포함) 열려야 그림이 그려지고, 따로 떼어 열면
셸이 그림 자리에 한 줄을 남기고 값 표를 펼쳐 보인다.
필요 없어진 태그는 지운다. 여러 번 돌려도 결과가 같다. 표나 builder 를 고친 뒤에 다시 돌린다.

builder 글에 이 낱말이 있으면 넣는다 (플러그인은 낱말이 어디든, 형식은 따옴표 안의 이름):
  chart        늘 (bar, line, scatter, bubble 과 모든 플러그인의 바탕)
  datalabels   datalabels         막대나 점 위에 쓰는 값. 셸이 등록하고 꺼 두므로 그림마다 켠다
  annotation   annotation         기준선, 띠, 메모
  matrix       'matrix'           두 범주 축 위의 값
  sankey       'sankey'           이름 사이로 흐르는 양
  treemap      'treemap'          전체에서 각 부분의 몫, 묶음 포함
  zoom         zoom               독자가 확대해 봐야 하는 촘촘한 시계열에만
  boxplot      'boxplot' 'violin' 분포 비교
  date         'time' 'timeseries' 시간 축
누적 100%, 추세선, 평균과 떠 있는 막대처럼 Chart.js 가 스스로 하는 것은 플러그인 없이 그린다.

옵션:
  --check      쓰지 않고, 문서의 태그가 이 스크립트가 쓸 것과 다르면 1 로 끝난다

── 쓰는 법 ──
장 안에(article 문서):
  <figure class="graphic chart" id="c-cost" aria-label="그림이 무엇을 보여 주는지 한 문장">
    <p class="g-title">…</p>
    <table class="plot-data"><thead>…</thead><tbody>…</tbody></table>
    <figcaption>…</figcaption>
    <p class="g-src"><b>자료</b> …</p>
  </figure>
  옛 board 문서는 <figure class="chart"> 에 <p class="fig-title"> 을 쓰고 자료 줄이 없다.
  data-height="400" 으로 그림 높이(px)를 바꾼다. 기본 320.

<main> 의 마지막 요소로 하나:
  <script data-charts>
  window.charts = {
    'c-cost': function (t, rows, num) { return { type: 'scatter', data: {…}, options: {…} }; }
  };
  </script>

builder(t, rows, num) 는 Chart.js 설정을 돌려준다.
  rows   표 tbody 의 칸 글. [['Alpha', 'low', '$1.3', '38%'], …]
  num    셸의 수 읽기. num('$1.3') 1.3, num('38%') 38, num('1.2k') 1200, 못 읽으면 NaN
  t      셸 CSS 변수에서 읽은 색과 글꼴. ink muted rule card s1 s2 dim good warn bad sans
         s1 이 강조 계열, s2 가 둘째 계열, dim 이 나머지다. 색은 t 에서만 가져와야 다크 테마를 따라간다

셸이 미리 정하는 것: animation false, responsive true, maintainAspectRatio false, 글꼴 t.sans 12px,
글 색 t.muted, 축과 격자 색 t.rule, datalabels 는 등록하되 display false. 시스템 테마가 바뀌면 builder 를
다시 불러 새로 그린다. 표는 「값 표 보기」 안으로 접히고, canvas 는 role="img" 와 figure 의 aria-label 을 받는다.
datalabels 를 맨 위 막대나 점에 쓰면 layout.padding.top 을 주어 글이 잘리지 않게 한다.

── 검사와 그 한계 ──
  - render.mjs: 그림이 그리는 수는 모두 표의 어느 칸을 num() 으로 읽은 값이어야 한다. 계산한 값이나 기준선 값도 표에 먼저 쓴다.
    재는 것: datasets[].data 의 수와 배열 안의 수, 점 객체의 x y v flow r 와 상자 객체의 min q1 median q3 max,
    데이터셋에 key 가 있으면(treemap) 객체의 그 칸, parsing 의 xAxisKey yAxisKey key 에 적은 칸,
    annotation 의 xMin xMax xValue yMin yMax yValue value. 점 객체에서 잴 칸을 하나도 찾지 못한 계열도 실패다.
    시간 축의 값은 재지 않는다. num() 이 못 읽어 NaN 이 된 값을 그려도 실패다
  - 이 검사는 수가 표의 어느 칸에든 있는지만 본다. 계열이 서로 바뀌었거나 선이 다른 축에 놓인 것은 잡지 못하니
    찍힌 그림을 표와 견주어 읽는다
  - check-doc 과 render.mjs: pie, doughnut, polarArea, radar 는 쓰지 않는다. 비율은 막대로, 여러 속성의 비교는 묶은 막대나 표로 그린다
  - render.mjs: figure 와 builder 는 id 로 하나씩 짝이 맞아야 하고, builder 가 오류를 내면 실패다
figure.plot 이 그리는 선과 막대는 figure.plot 으로 그린다. 구조는 SVG 구조도로, 수 몇 개는 문장이나 표로 쓴다.`;

const args = process.argv.slice(2);
if (!args.length || args.includes('--help') || args.includes('-h')) { console.log(HELP); process.exit(args.length ? 0 : 1); }
const check = args.includes('--check');
const unknown = args.filter((a) => a.startsWith('--') && a !== '--check');
if (unknown.length) { console.error(`모르는 옵션: ${unknown.join(' ')}\n\n${HELP}`); process.exit(1); }
const targets = args.filter((a) => !a.startsWith('--'));
if (targets.length !== 1) { console.error('문서 하나를 준다: node scripts/charts.mjs research/<slug>'); process.exit(1); }

const manifest = JSON.parse(readFileSync(join(VENDOR, 'manifest.json'), 'utf8'));

const file = targets[0].endsWith('.html') ? targets[0] : join(targets[0], 'index.html');
if (!existsSync(file)) { console.error(`그런 문서가 없다: ${file}`); process.exit(1); }
const rel = relative(process.cwd(), file) || file;
const html = readFileSync(file, 'utf8');

const VENDOR_TAG = /<script\b[^>]*\bdata-vendor=["'][^"']*["'][^>]*>[\s\S]*?<\/script>\n?/gi;
const CHARTS_BLOCK = /<script\b[^>]*\bdata-charts\b[^>]*>([\s\S]*?)<\/script>/i;

// 지운 다음 다시 넣는다. 문자열 replace 는 $& 같은 자리표시를 해석하므로 함수로 넘기고 잘라 붙인다
const stripped = html.replace(VENDOR_TAG, () => '');
const hasChart = /<figure\b[^>]*\bclass=["'](?:[^"']*\s)?chart(?:\s[^"']*)?["']/i.test(stripped);
const builders = CHARTS_BLOCK.exec(stripped);
let out = stripped;
let need = [];
if (hasChart) {
  if (!builders) { console.error(`${rel}: figure.chart 가 있는데 script[data-charts] 가 없다. <main> 의 마지막 요소로 builder 블록을 쓴다`); process.exit(1); }
  const main = [stripped.indexOf('<main'), stripped.indexOf('</main>')];
  if (main[0] < 0 || main[1] < 0 || builders.index < main[0] || builders.index > main[1]) {
    console.error(`${rel}: script[data-charts] 가 <main> 안에 없다. 셸 스크립트보다 먼저 돌도록 <main> 의 마지막 요소로 둔다`); process.exit(1);
  }
  try { need = neededLibraries(manifest.libraries, builders[1]); } catch (e) { console.error(e.message); process.exit(1); }
  for (const l of need) if (!existsSync(join(VENDOR, l.file))) { console.error(`assets/vendor/${l.file} 이 없다`); process.exit(1); }
  const tags = need.map((l) => `<script data-vendor="${l.id}@${l.version}" src="${VENDOR_SRC}${l.file}"></script>\n`).join('');
  out = stripped.slice(0, builders.index) + tags + stripped.slice(builders.index);
}

const label = need.length ? need.map((l) => `${l.id}@${l.version}`).join(', ') : '없음';
if (out === html) { console.log(`같음 ${rel}: ${label}`); process.exit(0); }
if (check) { console.log(`다름 ${rel}: 넣어야 할 태그는 ${label}. node scripts/charts.mjs ${targets[0]} 로 다시 쓴다`); process.exit(1); }
writeFileSync(file, out);
console.log(`바꿈 ${rel}: ${label}`);
