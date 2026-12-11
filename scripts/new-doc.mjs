#!/usr/bin/env node
// 문서 골격과 조사 작업 공간을 함께 만든다.
//   node scripts/new-doc.mjs 2026-08-07-slug paper
//   node scripts/new-doc.mjs 2026-08-07-slug oss --title "제목" --summary "한 줄 설명"
//   node scripts/new-doc.mjs rename <old-slug> <new-slug>
//   node scripts/new-doc.mjs --help
//
// 두 트리를 항상 같은 이름으로 유지하는 것이 이 스크립트의 존재 이유다.
// slug 는 조사가 끝나야 정해진다. 기존 slug 들이 주제가 아니라 결론이라서 그렇다
// (llm-wiki-retrieval-as-reasoning). 그래서 잠정 이름으로 시작해 나중에 바꾸는데,
// 손으로 옮기면 research/ 와 .research/ 가 어긋나 근거를 찾을 수 없게 된다.
// rename 이 둘을 함께 옮기고 문서 안의 slug 도 같이 고친다.
//
// 셸을 assets/ 의 파일 하나로 떼어둔 이유: 문서마다 CSS 와 JS 를 복붙하면 사고가 난다. LLM-Wiki 문서에
// 덱 스크립트가 두 번 들어간 채 커밋 5개를 지나온 적이 있다. 새 문서는 assets/article-shell.html 을 쓴다.
// assets/deck-shell.html 은 board 문서(2026-10-26 ~ article 이전)를 다시 찍을 때만 쓴다(restamp-shell.mjs).

import { spawnSync } from 'node:child_process';
import { readFile, writeFile, mkdir, rename as fsRename, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

function findRoot(from) {
  let dir = from;
  for (;;) {
    if (existsSync(join(dir, '.git'))) return dir;
    const up = dirname(dir);
    if (up === dir) return process.cwd();
    dir = up;
  }
}
const ROOT = findRoot(dirname(fileURLToPath(import.meta.url)));

// ---- 장 구성 ----
//
// 출발용 골격이다. 장 이름과 수는 소유자 요청의 항목(run.json asks)과 notes/plan.md 가 정한다.
// corpus (paper|oss|web) 는 한계 장의 힌트만 정한다. 장은 20개 안쪽이다.

const CORPORA = ['paper', 'oss', 'web'];
// 2026-11-08 부터 새 문서는 종류가 없다. 소유자 요청에서 나온 항목(run.json 의 asks)이 장을 정한다.
// 옛 종류 셋은 그 전 문서를 고칠 때만 쓴다(check-doc 이 날짜로 가른다).
const PURPOSES = ['report'];
const LEGACY_PURPOSES = ['comparison', 'explainer', 'walkthrough'];

// corpus 별 힌트. web 은 안내서·소개 글·블로그처럼 커밋도 arXiv 판도 없는 페이지다.
const H = {
  paper: {
    problem: '기존 방식이 무엇에서 실패하는가',
    compare: '논문이 실제로 돌린 baseline 을 이름으로', case: '예시 하나가 원리를 끝까지 통과하는 경로',
    map: '구성 요소와 그 사이의 데이터 흐름', trace: '예시 하나가 처리되는 경로를 끝까지',
    setup: '읽은 절과 부록, 맞춘 조건과 맞추지 않은 조건', result: '표와 그림에서 직접. 원문 차트는 다시 그린다',
    critique: '논문이 인정한 것과 내가 주장하는 것을 구분',
  },
  oss: {
    problem: '이 프로젝트가 없앤 수작업',
    compare: '이게 없으면 무엇을 쓰게 되는가', case: '요청 하나가 코드를 끝까지 통과하는 경로',
    map: '패키지 경계, 무엇이 무엇과 통신하는가, 상태가 어디 있는가', trace: '한 요청의 모든 홉을 quote 와 file:line 으로',
    setup: '읽은 커밋과 범위, 열지 않은 디렉터리와 그 때문에 얕아진 장', result: '코드가 무엇을 하는가. 자체 벤치마크는 그렇게 표시',
    critique: '읽지 않은 코드, README 와 코드의 차이',
  },
  web: {
    problem: '이 자료가 답하는 질문과, 답이 없을 때 개발자가 겪는 것',
    compare: '원문이 견주는 대안을 이름으로', case: '원문의 예시 하나가 끝까지 가는 경로',
    map: '요청·응답·기록처럼 바뀌는 층과 그 사이의 관계', trace: '한 경로를 원문의 절 제목과 인용으로 끝까지',
    setup: '읽은 페이지와 절, 열지 않은 하위 문서와 그 때문에 얕아진 장', result: '원문의 표와 차트를 다시 그린 것. 값은 원문의 aria-label 이나 표에서',
    critique: '원문이 말하지 않는 것과 내가 추론한 것을 구분',
  },
};

function chaptersFor(corpus) {
  const h = H[corpus];
  return [
    ['body', '요청 항목 하나를 덮는 장. notes/plan.md 의 장 구성대로 늘리고, 끌고 가는 예제의 걸음 순서로 놓는다'],
    ['limits', h.critique],
  ];
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const dateKo = (d) => { const [y, m, dd] = d.split('-').map(Number); return `${y}년 ${m}월 ${dd}일`; };
const KIND = { paper: '논문 분석', oss: '오픈소스 분석', web: '웹 글 정리' };

// ---- article 골격 ----
// 첫 화면은 제목 → 답 문단 → 정보 줄 → 차례(셸이 장에서 채운다)다. 장은 짧은 이름(h2) → 주장 첫 문장(p.opening)
// → 설명 문단과 그림이다. 그림과 표는 figure.graphic 안에 한 줄 제목(.g-title)과 자료 줄(.g-src)을 갖는다.
// 원자료의 전문은 부록 장으로 보낸다. 견본: .agents/skills/research-doc/references/specimens/.
function buildBody(chapters, { title, corpus, date }) {
  const graphic = [
    '  <figure class="graphic">',
    '    <p class="g-title">TODO 그림이 보여 주는 것 한 줄</p>',
    '    <div class="g-body">',
    '      <svg viewBox="0 0 640 300" role="img" aria-label="TODO 이 그림이 보여 주는 구조를 한 문장으로"></svg>',
    '    </div>',
    '    <figcaption>TODO 무엇을 볼지. 원문 그림이면 .g-body 에 그대로 싣는다(.plate)</figcaption>',
    '    <p class="g-src"><b>자료</b> TODO 어디서 온 그림인가. 원문 그림의 이름, 또는 직접 그렸다는 사실</p>',
    '  </figure>',
  ];
  const lede = [
    '<header class="lede">',
    `  <h1>${esc(title)}</h1>`,
    '  <p class="standfirst">TODO 질문에 대한 답. 이 리서치가 찾은 것부터, 주제를 처음 보는 독자도 무엇인지 알 수 있게 (공백 뺀 280자 이하)</p>',
    `  <p class="byline"><span data-k="작성"><b>${dateKo(date)}</b></span><span data-k="종류">${KIND[corpus]}</span><span data-k="자료">TODO 누가 낸 어떤 자료인가와 고정한 판</span><span data-k="출처"><a href="#sources">출처 목록</a></span></p>`,
    '  <details class="contents"><summary>이 글의 차례 <span class="count"></span></summary></details>',
    '</header>',
  ].join('\n');
  const chs = chapters.map(([role, hint]) => [
    `<!-- ${hint} -->`,
    `<section class="chapter">`,
    `  <h2>TODO 짧은 이름</h2>`,
    '  <p class="opening">TODO 주장 한 문장</p>',
    `  <p>TODO ${role === 'limits' ? '한계를 한 번에. 독자가 할 수 있는 것과 함께' : '설명. 독자가 모르는 것은 처음 쓰는 문장에서 푼다'}</p>`,
    ...(role === 'body' ? graphic : []),
    '  <details class="orig"><summary>원문</summary><p>TODO 원문 인용(<span class="q">“…”</span>)과 위치</p></details>',
    '</section>',
  ].join('\n'));
  const appendix = [
    '<!-- 실행 출력, 로그, diff, 스펙 전문처럼 본문에는 뜻 한 문장만 둔 원자료. 없으면 장을 지운다 -->',
    '<section class="chapter appendix" id="appendix">',
    '  <h2>부록</h2>',
    '  <p class="opening">TODO 본문에서 뜻만 말한 원자료의 전문을 여기 둔다</p>',
    '  <details><summary>TODO 무엇인가 (몇 줄)</summary><pre>TODO</pre></details>',
    '</section>',
  ].join('\n');
  const sources = [
    '<section class="chapter sources" id="sources">',
    '  <h2>출처</h2>',
    '  <p>TODO 읽은 것과 열지 않은 것</p>',
    '  <ul class="src-list"><li><a href="TODO">TODO id · 제목</a><span class="t">TODO 누가, 언제, 고정한 판</span></li></ul>',
    '</section>',
  ].join('\n');
  return [lede, ...chs, appendix, sources].join('\n\n');
}

// ---- create ----

// seq 는 저장소 전체에서 하나씩 올라가는 정수다. 같은 날짜 안의 목록 순서를 정하고,
// 이걸 손으로 넣게 하면 반드시 빠지거나 겹친다. 중간이 비어도 상관없다. 크기 비교만
// 하므로 문서를 지워도 나머지를 다시 매기지 않는다.
async function nextSeq() {
  const dir = join(ROOT, 'research');
  let names;
  try {
    names = await readdir(dir);
  } catch {
    return 1;
  }
  let max = 0;
  for (const n of names) {
    if (n.startsWith('.')) continue;
    try {
      const meta = JSON.parse(await readFile(join(dir, n, 'meta.json'), 'utf8'));
      if (Number.isInteger(meta.seq) && meta.seq > max) max = meta.seq;
    } catch {
      // meta.json 이 없거나 깨진 디렉터리는 check-doc 이 잡는다. 여기서는 건너뛴다.
    }
  }
  return max + 1;
}

async function create(slug, corpus, purpose, opts) {
  if (!CORPORA.includes(corpus)) {
    console.error(`corpus 는 ${CORPORA.join(' / ')} 중 하나다: ${corpus}`);
    process.exit(2);
  }
  purpose = purpose || 'report';
  if (LEGACY_PURPOSES.includes(purpose)) {
    console.error(`새 문서는 종류를 고르지 않는다(${purpose}). 소유자 요청의 항목이 장을 정한다. 셋째 인자를 빼고 다시 부른다`);
    process.exit(2);
  }
  if (!PURPOSES.includes(purpose)) {
    console.error(`셋째 인자는 없거나 report 다: ${purpose}`);
    process.exit(2);
  }
  const m = /^(\d{4}-\d{2}-\d{2})-([a-z0-9-]+)$/.exec(slug);
  if (!m) {
    console.error(`디렉터리 이름은 YYYY-MM-DD-slug 형식이고 slug 는 영문 소문자와 하이픈만 쓴다: ${slug}`);
    process.exit(2);
  }
  const [, date] = m;

  const docDir = join(ROOT, 'research', slug);
  const workDir = join(ROOT, '.research', slug);
  if (existsSync(docDir)) {
    console.error(`이미 있다: research/${slug}`);
    process.exit(2);
  }
  // 닫히거나 열린 PR 의 브랜치가 이 slug 를 이미 썼으면 막는다. 다시 돌리는 리서치에 "이 slug 는 쓰였다"고 알려 주면
  // 연구자가 그 PR 을 찾아 읽었다(2026-11-09, 재실행이 닫힌 PR #53 의 본문을 읽었다). 겹침은 여기서 스크립트가 잡는다.
  const taken = spawnSync('git', ['ls-remote', '--heads', 'origin', `doc/${slug}`, `doc/${slug}-fix-*`], { cwd: ROOT, encoding: 'utf8' });
  if (taken.status === 0 && taken.stdout.trim()) {
    console.error(`slug ${slug} 는 이미 PR 브랜치가 쓰고 있다. 다른 slug 를 고른다(그 PR 은 열지 않는다)`);
    process.exit(2);
  }

  const title = opts.title || `TODO 제목 (${slug})`;
  const summary = opts.summary || 'TODO 목록에 표시될 한 줄 설명';
  const chapters = chaptersFor(corpus);

  const shell = await readFile(join(ROOT, 'assets', 'article-shell.html'), 'utf8');
  const html = shell
    .replace(/\{\{TITLE\}\}/g, esc(title))
    .replace(/\{\{SUMMARY\}\}/g, esc(summary))
    .replace(/\{\{SLUG\}\}/g, slug)
    .replace(/\{\{DATE_KO\}\}/g, dateKo(date))
    .replace('{{BODY}}', () => buildBody(chapters, { title, corpus, date }));

  await mkdir(docDir, { recursive: true });
  await writeFile(join(docDir, 'index.html'), html);
  const seq = await nextSeq();
  await writeFile(join(docDir, 'meta.json'), JSON.stringify({
    title,
    date,
    seq,
    summary,
    // 새 값을 쓰면 build-index.mjs 의 CATEGORY_LABEL 에도 넣어야 한다. 없으면 라벨 없이 나간다.
    // web corpus 는 목록 라벨상 note 다. build-index 의 CATEGORY_LABEL 에 있는 값만 라벨이 붙는다.
    category: corpus === 'web' ? 'note' : corpus,
    format: 'article',
    purpose,
  }, null, 2) + '\n');

  await mkdir(join(workDir, 'notes', corpus === 'web' ? 'web' : ''), { recursive: true });
  await writeFile(join(workDir, 'sources.jsonl'),
    '// 조사 대상을 이식 가능한 신원으로 고정한다. 로컬 경로는 적지 않는다.\n' +
    (corpus === 'paper'
      // text_sha256 은 필수다. pin-paper.mjs <id> <version> 이 낸다.
      ? '// {"id":"p1","kind":"paper","arxiv_id":"2605.25480","version":"v1","text_sha256":"<pin-paper.mjs 가 낸 64자>","sections_read":["1-7","A"]}\n'
      : corpus === 'web'
        // 읽은 텍스트를 notes/web/<id>.txt 로 남긴다. check-claims 가 그 사본과 quote 를 대조한다.
        ? '// {"id":"w1","kind":"web","url":"https://…","retrieved_at":"2026-01-01T00:00:00Z","archive_url":null,"text_sha256":"<notes/web/w1.txt 의 sha256>"}\n'
        : '// {"id":"r1","kind":"repo","repo":"owner/name","commit":"019ee16","shallow":true,"history_available":false}\n'));
  await writeFile(join(workDir, 'evidence.jsonl'),
    '// 소스를 연 채로 인용을 적는다. 요약이 아니라 원문과 그 위치다.\n' +
    '// 여기가 비어 있으면 산문을 시작하지 않는다.\n' +
    (corpus === 'paper'
      ? '// {"id":"e1","source":"p1","locator":"§6.1 (sections/experiment.tex:123)","quote":"40자 이상 원문 그대로","why":"이 인용이 무엇을 위한 것인지 한 줄"}\n'
      : corpus === 'web'
        ? '// {"id":"e1","source":"w1","locator":"§Behavior differences","quote":"40자 이상 원문 그대로","why":"이 인용이 무엇을 위한 것인지 한 줄"}\n'
        : '// {"id":"e1","source":"r1","locator":"src/registry.py:427","quote":"40자 이상 원문 그대로","why":"이 인용이 무엇을 위한 것인지 한 줄"}\n'));
  await writeFile(join(workDir, 'claims.jsonl'),
    '// 초고가 나온 뒤 실린 문장에서 추출한다. 조사 단계에서 미리 쓰지 않는다.\n');

  console.log(`research/${slug}/          index.html, meta.json (seq ${seq})`);
  console.log(`.research/${slug}/         sources.jsonl, evidence.jsonl, claims.jsonl, notes/`);
  console.log(`\n출발용 골격 (${corpus}), article 셸. 첫 화면, 장 ${chapters.length}개, 부록, 출처. 장 이름과 수는 notes/plan.md 가 정한다.`);
  console.log('견본: .agents/skills/research-doc/references/specimens/. 그림과 표는 figure.graphic 안에 제목 줄(.g-title)과 자료 줄(.g-src)을 둔다.');
}

// ---- rename ----

async function renameSlug(oldSlug, newSlug) {
  if (!/^\d{4}-\d{2}-\d{2}-[a-z0-9-]+$/.test(newSlug)) {
    console.error(`새 이름은 YYYY-MM-DD-slug 형식이어야 한다: ${newSlug}`);
    process.exit(2);
  }
  const oldDoc = join(ROOT, 'research', oldSlug);
  const newDoc = join(ROOT, 'research', newSlug);
  if (!existsSync(oldDoc)) {
    console.error(`없다: research/${oldSlug}`);
    process.exit(2);
  }
  if (existsSync(newDoc)) {
    console.error(`이미 있다: research/${newSlug}`);
    process.exit(2);
  }

  await fsRename(oldDoc, newDoc);
  console.log(`research/${oldSlug} → research/${newSlug}`);

  const oldWork = join(ROOT, '.research', oldSlug);
  if (existsSync(oldWork)) {
    await fsRename(oldWork, join(ROOT, '.research', newSlug));
    console.log(`.research/${oldSlug} → .research/${newSlug}`);
  } else {
    console.log(`.research/${oldSlug} 은 없다. 근거 트리 없이 진행한다.`);
  }

  // 문서 안에 slug 가 박혀 있는 자리를 고친다. og:url 과 문서 간 링크다.
  // 그대로 두면 og:url 이 없는 주소를 가리키고 계보 바 링크가 끊긴다.
  let touched = 0;
  for (const d of await readdir(join(ROOT, 'research'), { withFileTypes: true })) {
    if (!d.isDirectory()) continue;
    const f = join(ROOT, 'research', d.name, 'index.html');
    if (!existsSync(f)) continue;
    const before = await readFile(f, 'utf8');
    const after = before.split(oldSlug).join(newSlug);
    if (after !== before) {
      await writeFile(f, after);
      console.log(`  ${d.name}/index.html 의 slug 참조를 고쳤다`);
      touched++;
    }
  }
  if (!touched) console.log('  다른 문서에서 이 slug 를 참조하는 곳은 없었다.');

  // 날짜가 바뀌었으면 meta.json 과 어긋난다. check-doc 의 dir-date 가 잡는다.
  const oldDate = oldSlug.slice(0, 10), newDate = newSlug.slice(0, 10);
  if (oldDate !== newDate) {
    console.log(`\n날짜가 ${oldDate} 에서 ${newDate} 로 바뀌었다. meta.json 의 date 도 함께 고칠 것.`);
  }
  console.log('\nnode scripts/check-doc.mjs 와 node scripts/build-index.mjs 를 돌릴 것.');
}

// ---- 인자 ----

const argv = process.argv.slice(2);

if (!argv.length || argv.includes('--help') || argv.includes('-h')) {
  console.log('사용법:');
  console.log('  node scripts/new-doc.mjs <YYYY-MM-DD-slug> <paper|oss|web> [옵션]');
  console.log('  node scripts/new-doc.mjs rename <old-slug> <new-slug>\n');
  console.log('옵션:');
  console.log('  --title <제목>       meta.json 과 표지에 들어간다');
  console.log('  --summary <설명>     목록과 og:description 에 들어간다\n');
  console.log('문서 종류는 고르지 않는다. 소유자 요청에서 나온 항목(run.json 의 asks)과 notes/plan.md 의 장 구성이 장을 정한다.');
  console.log('meta.json 의 purpose 는 report 다. 옛 종류(comparison|explainer|walkthrough)는 2026-11-08 전 문서에만 남는다.\n');
  console.log('만드는 것:');
  console.log('  research/<slug>/     index.html (article 셸의 출발용 골격), meta.json');
  console.log('  .research/<slug>/    sources.jsonl, evidence.jsonl, claims.jsonl, notes/\n');
  console.log('골격은 article 셸이다(<html data-format="article">, assets/article-shell.html, 값은 DESIGN.md).');
  console.log('  첫 화면    h1, p.standfirst(답), p.byline(날짜·종류·자료·출처 링크), details.contents(셸이 장에서 채운다)');
  console.log('  장        section.chapter: h2(짧은 이름), p.opening(주장 한 문장), 설명 문단, figure.graphic(.g-title, 그림이나 표, .g-src)');
  console.log('  부록·출처  section.chapter.appendix(원자료 전문), section.chapter.sources(#sources)');
  console.log('  그림의 모양은 .agents/skills/research-doc/references/visual.md 와 specimens/ 를 따른다\n');
  console.log('두 트리는 항상 같은 이름을 쓴다. 이름을 바꿀 때는 rename 을 쓸 것.');
  console.log('직접 옮기면 두 트리가 어긋나 문서와 근거를 이어붙일 수 없다.');
  process.exit(0);
}

if (argv[0] === 'rename') {
  if (argv.length < 3) {
    console.error('사용법: node scripts/new-doc.mjs rename <old-slug> <new-slug>');
    process.exit(2);
  }
  await renameSlug(argv[1], argv[2]);
} else {
  const opts = {};
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--title' && argv[i + 1]) opts.title = argv[++i];
    else if (argv[i] === '--summary' && argv[i + 1]) opts.summary = argv[++i];
    else if (!argv[i].startsWith('-')) positional.push(argv[i]);
  }
  if (positional.length < 2) {
    console.error('사용법: node scripts/new-doc.mjs <YYYY-MM-DD-slug> <paper|oss|web>');
    process.exit(2);
  }
  await create(positional[0], positional[1], positional[2], opts);
}
