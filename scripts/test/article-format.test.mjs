// article 문서(<html data-format="article">)의 게이트와 도구 시험.
//   node --test scripts/test/article-format.test.mjs
// fixtures/article/ 의 문서는 새 틀의 부품을 모두 쓴다. 그 문서가 통과하고, 틀을 하나씩 깨면 그 규칙이 막는지 본다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, cpSync, copyFileSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { requestCoverage } from '../lib/ship-verdict.mjs';
import { designTokenErrors } from '../lib/design-tokens.mjs';
import { probeShell } from '../lib/browser.mjs';
import { textOf } from '../lib/doc-format.mjs';
import { visiblePerSlide, visibleProse, checkDoc as proseOf } from '../check-prose.mjs';

const SLUG = '2026-12-10-effort-fixture';
const FIXTURE = resolve('scripts/test/fixtures/article', SLUG);
const html = readFileSync(join(FIXTURE, 'index.html'), 'utf8');

// 저장소의 문서와 섞이지 않게 빈 저장소에 스크립트와 assets 만 옮겨 실제 CLI 로 돌린다.
function sandbox() {
  const root = mkdtempSync(join(tmpdir(), 'article-gate-'));
  mkdirSync(join(root, 'scripts/lib'), { recursive: true });
  for (const f of ['check-doc.mjs', 'restamp-shell.mjs', 'render.mjs', 'lib/chart-needs.mjs', 'lib/gate-log.mjs', 'lib/doc-format.mjs', 'lib/browser.mjs']) copyFileSync(resolve('scripts', f), join(root, 'scripts', f));
  cpSync(resolve('assets'), join(root, 'assets'), { recursive: true });
  cpSync(FIXTURE, join(root, 'research', SLUG), { recursive: true });
  const write = (h) => writeFileSync(join(root, 'research', SLUG, 'index.html'), h);
  const run = (script, ...args) => spawnSync(process.execPath, [join(root, 'scripts', script), ...args], { encoding: 'utf8', cwd: root });
  return { root, write, run, read: () => readFileSync(join(root, 'research', SLUG, 'index.html'), 'utf8') };
}

const swap = (from, to) => {
  assert.ok(html.includes(from), `fixture 에 바꿀 곳이 없다: ${from.slice(0, 60)}`);
  return html.replace(from, to);
};

test('부품을 모두 쓴 article 문서는 check-doc 을 통과한다', () => {
  const s = sandbox();
  try {
    const r = s.run('check-doc.mjs', `research/${SLUG}`);
    assert.equal(r.status, 0, r.stdout + r.stderr);
  } finally { rmSync(s.root, { recursive: true, force: true }); }
});

test('틀을 깨면 그 규칙이 막는다', () => {
  const s = sandbox();
  const cases = [
    ['figure-frame', '그림에 자료 줄이 없다', swap('<p class="g-src"><b>자료</b> Hallie 와 Thariq 의 effort 글. 2026-10-25 effort 문서의 판</p>', '')],
    ['figure-frame', '표가 그림 틀 밖에 있다', swap('<p class="opening">red-teaming', '<table><tr><th>a</th></tr><tr><td>1</td></tr></table><p class="opening">red-teaming')],
    ['figure-frame', '그림에 제목 줄이 없다', swap('<p class="g-title">누가 무엇을 쓰고 읽는가</p>', '')],
    ['svg-label', '손 SVG 의 aria-labelledby 가 가리키는 <title> 이 없다', swap('<title id="fx-t">누가 무엇을 쓰고 읽는가</title>', '')],
    ['cover-source', '정보 줄에 골격의 TODO 가 남았다', swap('<span data-k="자료">Anthropic 의 effort 글 2편(Hallie, Thariq), vericoding 논문(arXiv 2509.22908v1)</span>', '<span data-k="자료">TODO 누가 낸 어떤 자료인가</span>')],
    ['article-lede', '답 문단이 없다', html.replace(/<p class="standfirst">[\s\S]*?<\/p>/, '')],
    ['article-chapters', '출처 장이 없다', html.replace(/<section class="chapter sources"[\s\S]*?<\/section>/, '')],
    ['article-format', '날짜는 article 인데 형식 표시가 없다', swap(' data-format="article"', '')],
  ];
  try {
    for (const [rule, name, broken] of cases) {
      s.write(broken);
      const r = s.run('check-doc.mjs', `research/${SLUG}`);
      assert.notEqual(r.status, 0, `${name}: 통과하면 안 된다`);
      assert.match(r.stdout, new RegExp(`\\[${rule}\\]`), `${name}: [${rule}] 가 막아야 한다\n${r.stdout}`);
    }
  } finally { rmSync(s.root, { recursive: true, force: true }); }
});

test('restamp-shell 은 article 문서의 셸 블록만 article-shell 로 되돌린다', () => {
  const s = sandbox();
  try {
    s.write(html.replace('<style>', '<style>/* 낡은 셸 */'));
    let r = s.run('restamp-shell.mjs', '--all', '--check');
    assert.equal(r.status, 1, r.stdout + r.stderr);
    r = s.run('restamp-shell.mjs', `research/${SLUG}`);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.equal(s.read(), html);
  } finally { rmSync(s.root, { recursive: true, force: true }); }
});

test('요청 항목은 짧은 장 이름(h2)으로 장을 가리킨다', () => {
  const run = { request: '형식 시험', asks: [{ id: 'a1', chapters: ['실패 종류'] }] };
  assert.deepEqual(requestCoverage(run, html), []);
  const missing = requestCoverage({ ...run, asks: [{ id: 'a1', chapters: ['없는 장'] }] }, html);
  assert.equal(missing.length, 1);
});

test('check-prose 는 첫 화면과 장마다 나눠 읽고 fixture 를 막지 않는다', () => {
  const all = (visibleProse(html).match(/[가-힣]/g) || []).length;
  const { median, max } = visiblePerSlide(html);
  assert.ok(median > 0 && max < all / 2, `장마다 나뉘지 않았다: median ${median}, max ${max}, 전체 ${all}`);
  assert.deepEqual(proseOf(SLUG, html).map((p) => p.rule), []);
});

// ── Codex 검토(2026-12-10)에서 나온 구멍. 고치기 전 코드에서는 모두 실패했다 ──

test('요청 항목의 장은 main 의 직계 장 h2 의 화면 글자로 맞춘다', () => {
  const run = (ch) => ({ request: '형식 시험', asks: [{ id: 'a1', chapters: [ch] }] });
  // 장 여는 태그와 h2 사이의 주석은 장을 지우지 않는다
  const commented = html.replace('<section class="chapter">\n  <h2>실패 종류</h2>', '<section class="chapter">\n  <!-- 메모 -->\n  <h2>실패 종류</h2>');
  assert.notEqual(commented, html);
  assert.deepEqual(requestCoverage(run('실패 종류'), commented), []);
  // 주석 처리한 장은 문서에 없는 장이다
  const gone = html.replace(/(<section class="chapter">\s*<h2>실패 종류<\/h2>[\s\S]*?<\/section>)/, '<!-- $1 -->');
  assert.notEqual(gone, html);
  assert.equal(requestCoverage(run('실패 종류'), gone).length, 1);
  // entity 는 화면 글자로 읽는다
  const amp = html.replace('<h2>실패 종류</h2>', '<h2>실패 &amp; 종류</h2>');
  assert.deepEqual(requestCoverage(run('실패 & 종류'), amp), []);
  // 이름 참조와 숫자 참조는 HTML 규칙대로 푼다
  for (const [h2, shown] of [['조건 &ge; 1', '조건 ≥ 1'], ['조건 &#8805; 1', '조건 ≥ 1'], ['조건 &#x2265; 1', '조건 ≥ 1'], ['조건&nbsp;1', '조건 1']]) {
    assert.deepEqual(requestCoverage(run(shown), html.replace('<h2>실패 종류</h2>', `<h2>${h2}</h2>`)), [], h2);
  }
  assert.equal(textOf('&#0;&#xD800;&#150;&Alpha;&alpha;&bogus;'), '\ufffd\ufffd–Αα&bogus;');
});

test('형식 표시는 실제 <html> 에서, 정보 줄은 첫 화면 안에서 읽는다', () => {
  const s = sandbox();
  const byline = /\s*<p class="byline">[\s\S]*?<\/p>/.exec(html)[0];
  const cases = [
    ['article-format', '주석 안에만 형식 표시가 있다', swap('<html lang="ko" data-format="article" data-now>', '<!-- <html data-format="article"> -->\n<html lang="ko" data-now>')],
    ['cover-source', '정보 줄이 첫 화면 밖에 있다', html.replace(byline, '').replace('</main>', `${byline}\n</main>`)],
  ];
  try {
    for (const [rule, name, broken] of cases) {
      s.write(broken);
      const r = s.run('check-doc.mjs', `research/${SLUG}`);
      assert.match(r.stdout, new RegExp(`\\[${rule}\\]`), `${name}: [${rule}] 가 막아야 한다\n${r.stdout}${r.stderr}`);
    }
  } finally { rmSync(s.root, { recursive: true, force: true }); }
});

test('SVG 제목 id 에 정규식 글자가 있어도 check-doc 은 죽지 않고 이름을 찾는다', () => {
  const s = sandbox();
  try {
    s.write(html.replace('aria-labelledby="fx-t fx-d"', 'aria-labelledby="fx(t fx-d"').replace('<title id="fx-t">', '<title id="fx(t">'));
    let r = s.run('check-doc.mjs', `research/${SLUG}`);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    s.write(html.replace('aria-labelledby="fx-t fx-d"', 'aria-labelledby="fx(t fx-d"'));
    r = s.run('check-doc.mjs', `research/${SLUG}`);
    assert.match(r.stdout, /\[svg-label\]/, r.stdout + r.stderr);
  } finally { rmSync(s.root, { recursive: true, force: true }); }
});

test('원자료 예외는 부록 장의 접힌 칸 안뿐이고, 오류는 그 표의 행을 가리킨다', () => {
  const s = sandbox();
  const T = '<table><tr><th>a</th></tr><tr><td>1</td></tr></table>';
  const fold = '<details><summary>검사기 출력 (7줄)</summary>';
  try {
    s.write(swap(fold, fold + T));
    assert.equal(s.run('check-doc.mjs', `research/${SLUG}`).status, 0);
    const bare = swap('<h2>부록</h2>', '<h2>부록</h2>\n  ' + T);
    s.write(bare);
    let r = s.run('check-doc.mjs', `research/${SLUG}`);
    const line = bare.slice(0, bare.indexOf(T)).split('\n').length;
    assert.match(r.stdout, new RegExp(`\\[figure-frame\\] ${line}행 근처 표`), r.stdout);
    s.write(swap('<details class="orig"><summary>원문</summary>', '<details class="orig"><summary>원문</summary>' + T));
    r = s.run('check-doc.mjs', `research/${SLUG}`);
    assert.match(r.stdout, /\[figure-frame\]/, r.stdout);
  } finally { rmSync(s.root, { recursive: true, force: true }); }
});

test('DESIGN.md 대조는 뒤에 다시 선언한 :root 와 빠진 색을 잡는다', () => {
  const design = readFileSync(resolve('DESIGN.md'), 'utf8'), shell = readFileSync(resolve('assets/article-shell.html'), 'utf8');
  assert.deepEqual(designTokenErrors(design, shell), []);
  const at = '/* 그림 엔진이 읽는 이름';
  assert.ok(shell.includes(at));
  const later = designTokenErrors(design, shell.replace(at, ':root { --ink:#ffffff; }\n' + at));
  assert.ok(later.some((e) => /colors\.ink /.test(e)), later.join('\n'));
  const missing = designTokenErrors(design.replace(/^  band: "#[0-9a-f]+"\n/m, ''), shell);
  assert.ok(missing.some((e) => /--band\(/.test(e)), missing.join('\n'));
});

// 렌더 시험은 headless 브라우저가 있어야 돈다. CI(gates.yml)에는 Node 만 있어 건너뛴다. 브라우저를 CI 에 넣을지는 소유자가 정한다
const noBrowser = probeShell();
test('render 는 셸이 표 옆에 그린 plot 의 글자도 12px 하한으로 잰다', { timeout: 120000, skip: noBrowser ? `브라우저가 없어 렌더 시험을 건너뛴다: ${noBrowser.split('\n')[0]}` : false }, () => {
  const s = sandbox();
  try {
    s.write(html.replace('</style>', '.bar-name, .bar-val { font-size:8px !important; }\n</style>'));
    const r = s.run('render.mjs', `research/${SLUG}`, '--width=1280', `--out=${join(s.root, 'out')}`);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /8\.0px 다\. 그림 글자는 12px/, r.stdout);
  } finally { rmSync(s.root, { recursive: true, force: true }); }
});

test('다른 문서로 가는 링크는 실제 <a> 의 fragment 를 풀어 대상의 id 와 견준다', () => {
  const s = sandbox();
  const OTHER = '2026-12-11-other-fixture';
  try {
    // 링크를 받는 article 문서: 한글 id 를 가진 장 하나
    cpSync(join(s.root, 'research', SLUG), join(s.root, 'research', OTHER), { recursive: true });
    const meta = JSON.parse(readFileSync(join(s.root, 'research', OTHER, 'meta.json'), 'utf8'));
    writeFileSync(join(s.root, 'research', OTHER, 'meta.json'), JSON.stringify({ ...meta, date: '2026-12-11' }));
    writeFileSync(join(s.root, 'research', OTHER, 'index.html'), html.replace('<section class="chapter sources" id="sources">', '<section class="chapter sources" id="출처">').replace('href="#sources"', 'href="#출처"').replace(/2026-12-10-effort-fixture/g, OTHER));
    const link = (frag) => swap('<p class="opening">red-teaming', `<p>참고: <a href="../${OTHER}/#${frag}">다른 문서</a></p><p class="opening">red-teaming`);
    s.write(link('%EC%B6%9C%EC%B2%98'));
    let r = s.run('check-doc.mjs', `research/${SLUG}`);
    assert.doesNotMatch(r.stdout, /\[anchor-range\]/, r.stdout);
    s.write(link('c1'));
    r = s.run('check-doc.mjs', `research/${SLUG}`);
    assert.doesNotMatch(r.stdout, /\[anchor-range\]/, r.stdout);
    s.write(link('gone'));
    r = s.run('check-doc.mjs', `research/${SLUG}`);
    assert.match(r.stdout, /\[anchor-range\] \.\.\/2026-12-11-other-fixture\/#gone/, r.stdout);
    // 주석 안의 링크는 링크가 아니다
    s.write(swap('<p class="opening">red-teaming', `<!-- <a href="../${OTHER}/#gone">x</a> --><p class="opening">red-teaming`));
    r = s.run('check-doc.mjs', `research/${SLUG}`);
    assert.doesNotMatch(r.stdout, /\[anchor-range\]/, r.stdout);
  } finally { rmSync(s.root, { recursive: true, force: true }); }
});

test('어두운 블록 뒤의 공통 :root 는 어두운 값까지 덮는다', () => {
  const design = readFileSync(resolve('DESIGN.md'), 'utf8'), shell = readFileSync(resolve('assets/article-shell.html'), 'utf8');
  const at = '/* 그림 엔진이 읽는 이름';
  const ink = /^  ink: "(#[0-9a-f]+)"/m.exec(design)[1];
  const errs = designTokenErrors(design, shell.replace(at, `:root { --ink:${ink}; }\n` + at));
  assert.ok(errs.some((e) => /colors\.ink-dark /.test(e)), errs.join('\n'));
});

test('부록 접힘 안의 원자료는 figure 로 싸여 있어도 양식을 받지 않는다', () => {
  const s = sandbox();
  const fold = '<details><summary>검사기 출력 (7줄)</summary>';
  try {
    s.write(swap(fold, fold + '<figure><table><tr><th>a</th></tr><tr><td>1</td></tr></table></figure>'));
    const r = s.run('check-doc.mjs', `research/${SLUG}`);
    assert.equal(r.status, 0, r.stdout + r.stderr);
  } finally { rmSync(s.root, { recursive: true, force: true }); }
});
