#!/usr/bin/env node
// 차트 층의 시험. charts.mjs 가 쓰는 태그, check-doc 의 chart-form·vendor-pin·dup-script, 그리고 글을 읽는 도구가
// 차트 스크립트를 글로 세지 않는지 본다.
//   node --test scripts/test/charts.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, copyFileSync, cpSync, readFileSync, writeFileSync, rmSync, appendFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { visibleProse, bodyLatinOf } from '../check-prose.mjs';
import { neededLibraries } from '../lib/chart-needs.mjs';

const REPO = resolve(import.meta.dirname, '..', '..');
const SPEC = join(REPO, '.agents/skills/research-doc/references/specimens');
const manifest = JSON.parse(readFileSync(join(REPO, 'assets/vendor/manifest.json'), 'utf8'));
const ver = Object.fromEntries(manifest.libraries.map((l) => [l.id, l.version]));
const SLUG = '2026-12-10-chart-test';
const TITLE = 'chart 시험';

// 견본 둘을 그대로 붙인 article 문서. builder 는 window.charts 하나로 모은다
function chartDoc({ extraBuilder = '', extraSection = '', figs = true } = {}) {
  const parts = ['chart-series.html', 'chart-flow.html'].map((f) => {
    const s = readFileSync(join(SPEC, f), 'utf8');
    return { sec: s.slice(s.indexOf('<section'), s.indexOf('</section>') + 10), b: /window\.charts = \{\n([\s\S]*?)\n\};/.exec(s)[1] };
  });
  const body = `<header class="lede"><h1>${TITLE}</h1><p class="standfirst">견본 둘을 그린다.</p><p class="byline"><span>가상의 시험 문서다.</span></p></header>
${figs ? parts.map((p) => p.sec).join('\n') : ''}${extraSection}
<section class="chapter sources" id="sources"><h2>출처</h2><p>가상의 시험 문서다.</p></section>
<script data-charts>
window.charts = {
${(figs ? parts.map((p) => p.b) : []).concat(extraBuilder ? [extraBuilder] : []).join(',\n')}
};
</script>`;
  return readFileSync(join(REPO, 'assets/article-shell.html'), 'utf8').replaceAll('{{TITLE}}', TITLE).replaceAll('{{DATE_KO}}', '2026년 12월 10일')
    .replaceAll('{{SUMMARY}}', '시험').replaceAll('{{SLUG}}', SLUG).replace('{{BODY}}', () => body);
}

const charts = (file, ...a) => spawnSync(process.execPath, [join(REPO, 'scripts/charts.mjs'), file, ...a], { encoding: 'utf8' });
const tagsOf = (html) => [...html.matchAll(/<script data-vendor="([^"]+)" src="([^"]+)"><\/script>/g)].map((m) => m[1]);

test('charts.mjs 는 쓰는 플러그인만 manifest 순서로 넣고, 다시 돌려도 같으며, 필요 없어진 태그를 지운다', () => {
  const dir = mkdtempSync(join(tmpdir(), 'charts-')), file = join(dir, 'index.html');
  try {
    writeFileSync(file, chartDoc());
    assert.equal(charts(file).status, 0);
    const once = readFileSync(file, 'utf8');
    assert.deepEqual(tagsOf(once), ['chart', 'datalabels', 'annotation', 'sankey'].map((id) => `${id}@${ver[id]}`));
    for (const l of manifest.libraries.filter((x) => tagsOf(once).includes(`${x.id}@${x.version}`))) {
      assert.ok(once.includes(`src="../../assets/vendor/${l.file}"`), l.file);
    }
    // 태그는 <main> 안, builder 블록 바로 앞이다. 그래야 셸 스크립트보다 먼저 돌고 restamp 가 건드리지 않는다
    assert.match(once, /<\/script>\n<script data-charts>/);
    assert.ok(once.indexOf('data-vendor') > once.indexOf('<main>') && once.indexOf('</main>') > once.indexOf('data-charts'));
    assert.equal(charts(file).status, 0);
    assert.equal(readFileSync(file, 'utf8'), once, '두 번째 실행이 문서를 바꿨다');
    assert.equal(charts(file, '--check').status, 0);

    // 흐름 그림을 빼면 sankey 태그가 빠진다
    writeFileSync(file, once.replace(/<section class="chapter">\s*<h2>요청 흐름<\/h2>[\s\S]*?<\/section>/, '').replace(/  'c-flow'[\s\S]*?\n  \}\n/, '').replace(/,\n\n\};/, '\n};'));
    assert.equal(charts(file, '--check').status, 1);
    assert.equal(charts(file).status, 0);
    assert.deepEqual(tagsOf(readFileSync(file, 'utf8')), ['chart', 'datalabels', 'annotation'].map((id) => `${id}@${ver[id]}`));

    // 그림이 하나도 없으면 태그를 모두 지운다
    writeFileSync(file, readFileSync(file, 'utf8').replace(/<figure class="graphic chart"[\s\S]*?<\/figure>/g, ''));
    assert.equal(charts(file).status, 0);
    assert.deepEqual(tagsOf(readFileSync(file, 'utf8')), []);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('charts.mjs 의 판별표: builder 글의 키와 type 이 플러그인을 정한다', () => {
  const dir = mkdtempSync(join(tmpdir(), 'charts-needs-')), file = join(dir, 'index.html');
  const cases = {
    datalabels: `{ type: 'bar', options: { plugins: { datalabels: { display: true } } } }`,
    annotation: `{ type: 'bar', options: { plugins: { 'annotation': {} } } }`,
    matrix: `{ type: 'matrix' }`, sankey: `{ type: "sankey" }`, treemap: `{ type: 'treemap' }`,
    zoom: `{ type: 'line', options: { plugins: { zoom: {} } } }`,
    boxplot: `{ type: 'violin' }`, date: `{ type: 'line', options: { scales: { x: { type: 'timeseries' } } } }`,
  };
  // 줄여 쓴 키와 JSON 꼴도 놓치지 않는다. 놓치면 Chart.js 가 그 옵션을 말없이 무시한다
  const loose = {
    annotation: `(function () { var annotation = { annotations: {} }; return { type: 'bar', options: { plugins: { annotation } } }; })()`,
    sankey: `{"type":"sankey"}`,
  };
  try {
    for (const [id, cfg] of Object.entries(cases)) {
      const fig = `<section class="chapter"><h2>시험</h2><p class="opening">시험이다.</p><figure class="graphic chart" id="c-x" aria-label="시험"><p class="g-title">시험</p><table class="plot-data"><tbody><tr><td>1</td></tr><tr><td>2</td></tr></tbody></table><figcaption>시험</figcaption><p class="g-src"><b>자료</b> 시험</p></figure></section>`;
      writeFileSync(file, chartDoc({ figs: false, extraSection: fig, extraBuilder: `  'c-x': function () { return ${cfg}; }` }));
      assert.equal(charts(file).status, 0, id);
      assert.deepEqual(tagsOf(readFileSync(file, 'utf8')), ['chart', id].map((x) => `${x}@${ver[x]}`), id);
    }
    for (const [id, cfg] of Object.entries(loose)) {
      const fig = `<section class="chapter"><h2>시험</h2><p class="opening">시험이다.</p><figure class="graphic chart" id="c-x" aria-label="시험"><p class="g-title">시험</p><table class="plot-data"><tbody><tr><td>1</td></tr><tr><td>2</td></tr></tbody></table><figcaption>시험</figcaption><p class="g-src"><b>자료</b> 시험</p></figure></section>`;
      writeFileSync(file, chartDoc({ figs: false, extraSection: fig, extraBuilder: `  'c-x': function () { return ${cfg}; }` }));
      assert.equal(charts(file).status, 0, id);
      assert.deepEqual(tagsOf(readFileSync(file, 'utf8')), ['chart', id].map((x) => `${x}@${ver[x]}`), `줄여 쓴 ${id}`);
    }
    assert.equal(manifest.libraries.length, Object.keys(cases).length + 1, '판별표 시험이 manifest 의 모든 플러그인을 다루지 않는다');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('charts.mjs --check 는 바뀐 태그와 빠진 태그에 1 로 끝난다', () => {
  const dir = mkdtempSync(join(tmpdir(), 'charts-check-')), file = join(dir, 'index.html');
  try {
    writeFileSync(file, chartDoc());
    assert.equal(charts(file, '--check').status, 1, '태그가 없는데 통과했다');
    charts(file);
    const good = readFileSync(file, 'utf8');
    writeFileSync(file, good.replace('chart-4.6.3.min.js', 'chart-4.6.2.min.js'));
    assert.equal(charts(file, '--check').status, 1, '바뀐 src 를 통과시켰다');
    writeFileSync(file, good.replace(/<script data-vendor="annotation[^>]*><\/script>\n/, ''));
    assert.equal(charts(file, '--check').status, 1, '빠진 태그를 통과시켰다');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

// check-doc 은 저장소 뿌리에서 research/ 와 assets/vendor 를 읽는다. 격리한 뿌리에 복사해 돌린다
function gateRoot() {
  const root = mkdtempSync(join(tmpdir(), 'charts-gate-'));
  mkdirSync(join(root, 'scripts'));
  mkdirSync(join(root, 'research', SLUG), { recursive: true });
  copyFileSync(join(REPO, 'scripts/check-doc.mjs'), join(root, 'scripts/check-doc.mjs'));
  mkdirSync(join(root, 'scripts/lib'));
  copyFileSync(join(REPO, 'scripts/lib/chart-needs.mjs'), join(root, 'scripts/lib/chart-needs.mjs'));
  copyFileSync(join(REPO, 'scripts/lib/gate-log.mjs'), join(root, 'scripts/lib/gate-log.mjs'));
  copyFileSync(join(REPO, 'scripts/lib/doc-format.mjs'), join(root, 'scripts/lib/doc-format.mjs'));
  cpSync(join(REPO, 'assets/vendor'), join(root, 'assets/vendor'), { recursive: true });
  writeFileSync(join(root, 'research', SLUG, 'meta.json'), JSON.stringify({ title: TITLE, date: '2026-12-10', seq: 1, summary: '시험', purpose: 'report' }));
  const write = (html) => writeFileSync(join(root, 'research', SLUG, 'index.html'), html);
  const run = () => spawnSync(process.execPath, [join(root, 'scripts/check-doc.mjs'), `research/${SLUG}`], { encoding: 'utf8', cwd: root });
  return { root, write, run };
}
function stamped(opts) {
  const dir = mkdtempSync(join(tmpdir(), 'charts-doc-')), file = join(dir, 'index.html');
  writeFileSync(file, chartDoc(opts));
  charts(file);
  const html = readFileSync(file, 'utf8');
  rmSync(dir, { recursive: true, force: true });
  return html;
}

test('check-doc 은 바른 차트 문서를 통과시키고 chart-form 위반을 하나씩 막는다', () => {
  const g = gateRoot();
  try {
    // builder 글의 em dash 는 문안이 아니다
    const good = stamped().replace("label: '요청'", "label: '요청 — 흐름'");
    g.write(good);
    let r = g.run();
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const bad = {
      'id 없음': good.replace('<figure class="graphic chart" id="c-flow"', '<figure class="graphic chart"'),
      'aria-label 없음': good.replace(/(<figure class="graphic chart" id="c-cost") aria-label="[^"]*"/, '$1'),
      '행 하나': good.replace(/<tr><td>요청<\/td><td>원본 서버[\s\S]*?(<\/tbody>)/, '$1'),
      '표 없음': good.replace(/<table class="plot-data">\s*<thead><tr><th>출발[\s\S]*?<\/table>/, ''),
      'figcaption 없음': good.replace(/<figcaption>가상의 예다\. 띠의[\s\S]*?<\/figcaption>/, ''),
      'builder 없음': good.replace("'c-flow': function", "'c-other': function"),
      '금지 type': good.replace("type: 'sankey'", "type: 'doughnut'"),
      'chart 태그 없음': good.replace(/<script data-vendor="chart@[^>]*><\/script>\n/, ''),
      // 플러그인 태그가 빠지면 Chart.js 는 그 옵션을 말없이 무시한다
      '플러그인 태그 없음': good.replace(/<script data-vendor="annotation@[^>]*><\/script>\n/, ''),
      '쓰지 않는 태그': good.replace('<script data-charts>', `<script data-vendor="zoom@${ver.zoom}" src="../../assets/vendor/zoom-${ver.zoom}.min.js"></script>\n<script data-charts>`),
      'window.charts 없음': good.replace('window.charts = {', 'var charts = {'),
      '옛 셸': good.replace('function drawCharts()', 'function drawOld()'),
      'figure 없는 builder 블록': good.replace(/<figure class="graphic chart"[\s\S]*?<\/figure>/g, ''),
    };
    for (const [name, html] of Object.entries(bad)) {
      assert.notEqual(html, good, `${name}: 바꾼 것이 없다`);
      g.write(html);
      r = g.run();
      assert.notEqual(r.status, 0, `${name}: 통과했다`);
      assert.match(r.stdout, /\[chart-form\]/, `${name}: ${r.stdout}`);
    }
    // 흐름 표는 글 칸이 둘이라 plot-data 의 숫자 열 규칙에 걸리면 안 된다
    g.write(good);
    assert.doesNotMatch(g.run().stdout, /\[plot-data\]/);
  } finally { rmSync(g.root, { recursive: true, force: true }); }
});

test('check-doc 은 vendor-pin 과 dup-script 위반을 막고, 저장소 밖 script src 는 여전히 external 로 막는다', () => {
  const g = gateRoot();
  try {
    const good = stamped();
    const cases = {
      'vendor-pin': {
        '없는 버전': good.replace('data-vendor="chart@4.6.3"', 'data-vendor="chart@4.6.2"'),
        '본문이 있음': good.replace(/(<script data-vendor="sankey@[^>]*>)(<\/script>)/, '$1console.log(1)$2'),
        '다른 src': good.replace('src="../../assets/vendor/chart-4.6.3.min.js"', 'src="../assets/vendor/chart-4.6.3.min.js"'),
      },
      'dup-script': {
        '셸 스크립트 둘': good.replace('<script data-charts>', '<script>var x = 1;</script>\n<script data-charts>'),
        'builder 블록 둘': good.replace('<script data-charts>', '<script data-charts>window.y = 1;</script>\n<script data-charts>'),
      },
      external: { '밖의 src': good.replace('<script data-charts>', '<script src="https://cdn.example.com/chart.js"></script>\n<script data-charts>') },
    };
    for (const [rule, set] of Object.entries(cases)) for (const [name, html] of Object.entries(set)) {
      assert.notEqual(html, good, `${name}: 바꾼 것이 없다`);
      g.write(html);
      const r = g.run();
      assert.notEqual(r.status, 0, `${name}: 통과했다`);
      assert.match(r.stdout, new RegExp(`\\[${rule}\\]`), `${name}: ${r.stdout}`);
    }
    // 버전을 올린 뒤에도 옛 판(retired)을 가리키는 발행 문서는 통과하고, charts.mjs 는 옛 판을 새로 쓰지 않는다
    const mfPath = join(g.root, 'assets/vendor/manifest.json');
    const mf = JSON.parse(readFileSync(mfPath, 'utf8'));
    const cur = mf.libraries.find((l) => l.id === 'chart');
    copyFileSync(join(g.root, 'assets/vendor', cur.file), join(g.root, 'assets/vendor/chart-0.0.1.min.js'));
    mf.libraries.unshift({ ...cur, version: '0.0.1', file: 'chart-0.0.1.min.js', retired: true });
    writeFileSync(mfPath, JSON.stringify(mf, null, 2));
    g.write(good.replace(`data-vendor="chart@${cur.version}" src="../../assets/vendor/${cur.file}"`, 'data-vendor="chart@0.0.1" src="../../assets/vendor/chart-0.0.1.min.js"'));
    const old = g.run();
    assert.equal(old.status, 0, old.stdout + old.stderr);
    assert.deepEqual(neededLibraries(mf.libraries, '').map((l) => l.version), [cur.version]);
    // 고정본 파일이 바뀌면 문서가 그대로여도 막는다
    g.write(good);
    assert.equal(g.run().status, 0);
    appendFileSync(join(g.root, 'assets/vendor/annotation-3.1.0.min.js'), '\n');
    const r = g.run();
    assert.notEqual(r.status, 0);
    assert.match(r.stdout, /\[vendor-pin\].*annotation-3\.1\.0\.min\.js 의 sha256/);
  } finally { rmSync(g.root, { recursive: true, force: true }); }
});

test('글을 읽는 도구는 builder 와 라이브러리 태그를 글로 세지 않는다', () => {
  const html = stamped({ extraBuilder: "  'c-none': function () { /* 문서에 없는 글귀 흥미롭게도 */ return {}; }" });
  const withoutCharts = html.replace(/<script data-vendor[^>]*><\/script>\n/g, '').replace(/<script data-charts>[\s\S]*?<\/script>/, '');
  assert.doesNotMatch(visibleProse(html), /흥미롭게도|window\.charts|function/);
  const words = (h) => visibleProse(h).replace(/\s+/g, ' ').trim();
  assert.equal(words(html), words(withoutCharts));
  assert.deepEqual(bodyLatinOf(html), bodyLatinOf(withoutCharts));
  const dir = mkdtempSync(join(tmpdir(), 'charts-text-'));
  try {
    writeFileSync(join(dir, 'index.html'), html);
    const text = spawnSync(process.execPath, [join(REPO, 'scripts/doc-text.mjs'), dir], { encoding: 'utf8' }).stdout;
    assert.match(text, /요청 100건이 가는 길/);
    assert.doesNotMatch(text, /흥미롭게도|window\.charts|data-vendor/);
    // restamp 는 셸 스크립트만 갈아 끼우고 차트 태그와 builder 는 그대로 둔다
    writeFileSync(join(dir, 'index.html'), html.replace(/<script>\n\/\* article 셸 스크립트/, '<script>\n/* 옛 셸 */ /* article 셸 스크립트'));
    const rs = spawnSync(process.execPath, [join(REPO, 'scripts/restamp-shell.mjs'), dir], { encoding: 'utf8' });
    assert.equal(rs.status, 0, rs.stdout + rs.stderr);
    assert.equal(readFileSync(join(dir, 'index.html'), 'utf8'), html);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
