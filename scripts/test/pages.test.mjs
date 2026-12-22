import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildPages } from '../build-pages.mjs';

const repo = 'fixture/research';
const slug = '2026-12-19-example';
const pr = { number: 88, branch: 'doc/' + slug, base: 'main', author: 'fixture', repo, state: 'open', sha: 'a'.repeat(40) };
const gates = { 'check-doc': true, 'check-prose': true, 'check-claims': true };
const html = `<!doctype html><html><head><title>예제</title><meta property="og:url" content="https://fixture.github.io/research/research/${slug}/"></head>
<body><a href="../../">목록</a><a href="../2026-12-12-another/#part">앞 글</a><a href="#part">이 글</a>
<script src="../../assets/test.js"></script></body></html>`;
function files(p = pr, text = html, passed = gates) {
  const ship = { branch: p.branch, gates: passed, docSha: createHash('sha256').update(text).digest('hex') };
  return (sha, path) => {
    assert.equal(sha, p.sha);
    if (path === `.research/${slug}/run.json`) return JSON.stringify({ ship });
    assert.equal(path, `research/${slug}/index.html`);
    return text;
  };
}

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'pages-test-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const path of ['assets', 'research', '.research', 'scripts']) mkdirSync(join(root, path));
  writeFileSync(join(root, 'index.html'), '목록');
  writeFileSync(join(root, 'assets/test.js'), '차트');
  let i = 0;
  const build = (prs, readFile = files()) => {
    const output = join(root, 'out' + ++i);
    buildPages({ root, output, repo, prs, readFile });
    return output;
  };
  const publish = () => {
    mkdirSync(join(root, 'research', slug));
    writeFileSync(join(root, 'research', slug, 'index.html'), html);
  };
  return { build, publish, root };
}
const page = (output, number = 88) => readFileSync(join(output, 'preview', String(number), 'index.html'), 'utf8');

test('미리보기는 독립된 경로에서 공용 파일과 정식 문서 링크를 유지한다', t => {
  const { build } = fixture(t);
  const output = build([pr]);
  assert.deepEqual(readdirSync(output).sort(), ['assets', 'index.html', 'preview', 'research']);
  assert.equal(readFileSync(join(output, 'index.html'), 'utf8'), '목록');
  assert.deepEqual(readdirSync(join(output, 'research')), []);
  const preview = page(output);
  assert.ok(preview.includes('noindex') && preview.includes(pr.sha));
  assert.ok(preview.includes('https://fixture.github.io/research/preview/88/'));
  assert.ok(preview.includes('href="../../research/2026-12-12-another/#part"'));
  assert.ok(preview.includes('src="../../assets/test.js"') && preview.includes('href="../../"') && preview.includes('href="#part"'));
});

test('수정 PR의 새 커밋은 같은 미리보기만 교체한다', t => {
  const { build, publish } = fixture(t);
  publish();
  const edit = { ...pr, branch: pr.branch + '-fix-202612190123', sha: 'b'.repeat(40) };
  const changed = html.replace('예제', '개정판');
  const output = build([pr, { ...edit, number: 90 }], (sha, path) =>
    (sha === pr.sha ? files() : files(edit, changed))(sha, path));
  assert.ok(page(output, 90).includes('개정판'));
  assert.ok(!page(output, 88).includes('개정판'));
  assert.equal(readFileSync(join(output, 'research', slug, 'index.html'), 'utf8'), html);
  const next = build([edit], files(edit, changed));
  assert.ok(page(next).includes('개정판'));
  assert.ok(!existsSync(join(next, 'preview/90')));
});

test('닫은 PR은 사라지고 머지 후에는 정식 문서가 있을 때만 이동한다', t => {
  const { build, publish } = fixture(t);
  const closed = { ...pr, state: 'closed', linked: true };
  const merged = { ...closed, merged: true };
  const never = () => assert.fail('닫힌 PR 파일 요청');
  assert.ok(!existsSync(join(build([merged], never), 'preview')));
  publish();
  assert.ok(!existsSync(join(build([closed], never), 'preview')));
  assert.ok(!existsSync(join(build([{ ...merged, linked: false }], never), 'preview')));
  const redirect = page(build([merged], never));
  assert.ok(redirect.includes('http-equiv="refresh"') && redirect.includes(`../../research/${slug}/`));
  assert.ok(!redirect.includes('개정판') && !redirect.includes('예제'));
});

test('다른 저장소, 작성자, 대상 브랜치, 문서 외 PR의 파일은 가져오지 않는다', t => {
  const { build } = fixture(t);
  const skip = [{ repo: 'fork/research' }, { author: 'other' }, { base: 'dev' },
    { number: '../88' }, { branch: 'doc/../unexpected' }, { branch: 'feat/other' }, { sha: 'main' }];
  const output = build(skip.map(overrides => ({ ...pr, ...overrides })), () => assert.fail('범위 밖 파일 요청'));
  assert.ok(!existsSync(join(output, 'preview')));
});

test('공용 파일에 다른 디렉터리를 가리키는 링크가 있으면 게시를 중단한다', t => {
  const { build, root } = fixture(t);
  symlinkSync('../.research', join(root, 'assets', 'link'));
  assert.throws(() => build([]), /심볼릭 링크/);
});

test('검증 실패나 누락, 해시 불일치가 있는 미리보기만 제외한다', t => {
  const { build } = fixture(t);
  const cases = [() => null, () => '{', () => 'null', files(pr, html, { ...gates, 'check-claims': false }),
    files({ ...pr, branch: 'doc/other' }), (sha, path) => path.endsWith('.html') ? html + '변경' : files()(sha, path)];
  for (const read of cases) {
    const other = { ...pr, number: 90, sha: 'c'.repeat(40) };
    const output = build([pr, other], (sha, path) => (sha === pr.sha ? read : files(other))(sha, path));
    assert.deepEqual(readdirSync(join(output, 'preview')), ['90']);
  }
});
