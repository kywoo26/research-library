#!/usr/bin/env node
// 문서를 headless Chrome 으로 열어 장마다 스크린샷을 찍는다.
//   node scripts/render.mjs research/<slug> [--out=<dir>] [--scan] [--width=1280] [--tile=1200]
// 정적 게이트를 통과한 것과 화면에서 바르게 보이는 것은 다른 일이라, 렌더링을 봤는지 말하려면
// 실제로 찍은 화면이 있어야 한다. 의존성은 없다. Node 의 내장 WebSocket 과 fetch 로 DevTools
// 프로토콜을 직접 부르고, Playwright 가 받아 둔 chrome-headless-shell 을 쓴다.

import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { resolve, join, basename } from 'node:path';
import { findShell } from './lib/browser.mjs';
import { docFormat } from './lib/doc-format.mjs';

const HELP = `사용법: node scripts/render.mjs research/<slug> [옵션]

장마다 스크린샷을 <out>/chNN-K.png 로, 장 목록과 높이를 <out>/manifest.json 으로 쓴다.
긴 장은 --tile 높이로 나눠 찍는다(읽는 모델이 큰 그림을 줄여 보지 않도록).

옵션:
  --out=<dir>     출력 위치. 기본은 .research/<slug>/notes/render (git 이 무시하고 worktree 와 함께 지워진다)
  --scan          훑기 화면을 찍는다. 옛 셸은 표지와 요약은 그대로, 나머지 장은 eyebrow·h2·.key 만.
                  board 문서는 표지는 그대로, 나머지 장은 장 번호 줄·h2·.lead 만.
                  article 문서는 첫 화면의 제목·답 문단·정보 줄, 장마다 h2·p.opening 만
  --width=<px>    창 너비. 기본 1280
  --tile=<px>     한 장의 최대 높이. 기본 1200

  --dark          board·article 문서: 다크 모드로도 찍는다

manifest.json 에는 장마다 제목, 높이, 가로로 넘치는 요소 수(scrollers)가 들어간다. 페이지 전체가
가로로 넘치면 overflowX 가 true 다. 연속 읽기 모드가 없는 옛 덱 셸은 장을 하나씩 띄워 찍는다.

board·article 문서(<html data-format="board" | "article">)는 1280 과 390 두 너비로 찍는다(--width 를 주면 그 너비만).
article 문서의 장은 첫 화면(header.lede)과 section.chapter 다.
그림 이름은 w1280-chNN-K.png, w390-chNN-K.png 이고 다크는 w1280-dark-… 다. 셸이 스스로 잰 배치
문제(window.__layout.warnings: 상자를 지나는 화살표, 겹친 글, 넘친 글, 없는 칸)와 가로 넘침, 페이지 스크립트가
던진 오류(잡히지 않은 예외와 처리되지 않은 rejection)를 너비마다 manifest.json 의 runs 에 적고, 하나라도 있으면
1 로 끝난다. 게이트처럼 쓴다. console.error 는 실패로 치지 않는다.
브라우저는 ~/.cache/ms-playwright 의 chrome-headless-shell 을 찾는다(npx playwright install chromium).`;

const args = process.argv.slice(2);
if (args.some((a) => a === '--help' || a === '-h') || !args.length) { console.log(HELP); process.exit(args.length ? 0 : 1); }
const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => { const [k, v] = a.slice(2).split('='); return [k, v ?? true]; }));
const target = args.find((a) => !a.startsWith('--'));
const file = target.endsWith('.html') ? target : join(target, 'index.html');
if (!existsSync(file)) { console.error(`그런 문서가 없다: ${file}`); process.exit(1); }
const slug = basename(target.endsWith('.html') ? resolve(target, '..') : target);
const outdir = opt.out || join('.research', slug, 'notes', 'render');
const WIDTH = Number(opt.width || 1280);
const TILE = Number(opt.tile || 1200);

const shell = findShell();
if (!shell) { console.error('chrome-headless-shell 을 찾지 못했다. npx playwright install chromium 으로 받는다'); process.exit(1); }

mkdirSync(outdir, { recursive: true });
const PORT = 9300 + (process.pid % 500);
const chrome = spawn(shell, ['--no-sandbox', '--hide-scrollbars', `--remote-debugging-port=${PORT}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
// 페이지가 열리지 않았을 때 이유를 보이려고 브라우저 stderr 의 끝만 쥐고 있는다.
let stderrTail = '';
chrome.stderr.on('data', (d) => { stderrTail = (stderrTail + d).slice(-4000); });
chrome.on('error', (e) => { stderrTail += `\n${e.message}`; });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const done = (code) => { chrome.kill(); process.exit(code); };
process.on('exit', () => chrome.kill()); // DevTools 호출이 throw 해도 브라우저를 남기지 않는다

let page;
for (let i = 0; i < 50 && !page && chrome.exitCode === null && chrome.signalCode === null; i++) {
  await sleep(200);
  try { page = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find((t) => t.type === 'page'); } catch {}
}
if (!page) {
  const last = stderrTail.trim().split('\n').slice(-10).join('\n');
  console.error(`브라우저가 페이지를 열지 않았다${chrome.exitCode !== null ? ` (exit ${chrome.exitCode})` : ''}${last ? `. 브라우저 stderr 의 마지막 줄들:\n${last}` : ''}`);
  done(1);
}

const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let seq = 0;
const pending = new Map();
const waiters = [];
let thrown = null;
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { const { ok, ko } = pending.get(m.id); pending.delete(m.id); m.error ? ko(new Error(m.error.message)) : ok(m.result); }
  else if (m.method) {
    for (const w of waiters) if (w.method === m.method) w.ok(m.params);
    // 페이지 스크립트가 던진 오류. 지금 찍는 run 의 경고가 된다.
    if (m.method === 'Runtime.exceptionThrown' && thrown) {
      const d = m.params.exceptionDetails || {};
      const msg = (d.exception?.description || d.text || '알 수 없는 오류').split('\n')[0];
      thrown.push(`페이지 스크립트 오류: ${msg}${Number.isInteger(d.lineNumber) ? ` (${d.lineNumber + 1}행)` : ''}`);
    }
  }
});
const send = (method, params = {}) => new Promise((ok, ko) => { const id = ++seq; pending.set(id, { ok, ko }); ws.send(JSON.stringify({ id, method, params })); });
const evalJSON = async (body) => JSON.parse((await send('Runtime.evaluate', { expression: `JSON.stringify((()=>{${body}})())`, returnByValue: true })).result.value);
const shot = async (clip, name) => {
  const { data } = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { ...clip, scale: 1 } });
  writeFileSync(join(outdir, name), Buffer.from(data, 'base64'));
  return name;
};
const tiles = async (x, y, w, h, prefix) => {
  const names = [];
  for (let k = 0, top = 0; top < h; k++, top += TILE) {
    const hh = Math.min(TILE, h - top);
    if (hh < 40) break;
    names.push(await shot({ x, y: y + top, width: w, height: hh }, `${prefix}-${k + 1}.png`));
  }
  return names;
};

// ---- board·article 문서: 두 너비로 찍고 셸의 배치 검사를 읽는다 ----
// article 문서(한 단 해설 틀)의 장은 첫 화면(header.lede)과 section.chapter 다.
const FORMAT = docFormat(readFileSync(file, 'utf8'));
const CHAPTERS = FORMAT === 'article' ? 'main > header.lede, main > section.chapter' : 'section.slide';
if (FORMAT) {
  await send('Page.enable');
  await send('Runtime.enable');
  const widths = opt.width ? [WIDTH] : [1280, 390];
  const themes = opt.dark ? ['light', 'dark'] : ['light'];
  const manifest = { file, shell: FORMAT, tile: TILE, scan: Boolean(opt.scan), runs: [] };
  let pictures = 0;
  for (const theme of themes) for (const w of widths) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: 900, deviceScaleFactor: 1, mobile: w < 600 });
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme }] });
    const loaded = new Promise((ok) => waiters.push({ method: 'Page.loadEventFired', ok }));
    const errors = thrown = [];
    await send('Page.navigate', { url: 'file://' + resolve(file) });
    await loaded;
    let state = null;
    for (let k = 0; k < 60; k++) {
      state = await evalJSON(`return window.__layout ? { done: window.__layout.done, warnings: window.__layout.warnings.slice() } : null`);
      if (state && state.done) break;
      await sleep(100);
    }
    const warnings = state ? state.warnings : ['셸 스크립트가 돌지 않았다 (window.__layout 없음)'];
    if (state && !state.done) warnings.push('셸 배치가 끝나지 않았다 (window.__layout.done 이 false)');
    if (opt.scan) {
      await evalJSON(`const st = document.createElement('style');
        st.textContent = ${FORMAT === 'article'}
          ? 'main > section.chapter > *:not(h2):not(.opening){display:none!important} header.lede details.contents{display:none!important}'
          : 'section.slide:not([data-role="cover"]) > *:not(h2):not(.lead):not(.chno){display:none!important}';
        document.head.appendChild(st); return 0;`);
    }
    const chapters = await evalJSON(`return [...document.querySelectorAll(${JSON.stringify(CHAPTERS)})].map((s, i) => {
      const r = s.getBoundingClientRect(), h2 = s.querySelector('h2');
      return { n: i + 1, title: (h2 ? h2.textContent : i === 0 ? (s.querySelector('h1') ? '첫 화면' : '표지') : '').trim().replace(/\\s+/g, ' '),
               x: ${FORMAT === 'article' ? 0 : 'r.left + scrollX'}, y: r.top + scrollY, w: ${FORMAT === 'article' ? 'document.documentElement.clientWidth' : 'r.width'}, h: r.height,
               scrollers: [...s.querySelectorAll('*')].filter((e) => e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX !== 'visible').length };
    })`);
    const overflowX = await evalJSON(`return document.documentElement.scrollWidth > document.documentElement.clientWidth`);
    if (overflowX) warnings.push('페이지가 가로로 넘친다');
    // 그림은 휴대폰에서 밀지 않고 읽혀야 한다(2026-11-09, 소유자는 휴대폰으로 읽는다). 표는 옆으로 밀어도 되지만 그림은 안 된다.
    if (w <= 600) {
      const figs = await evalJSON(`return [...document.querySelectorAll(${JSON.stringify(CHAPTERS)})].flatMap((sec, i) => [...sec.querySelectorAll('svg[role="img"]')].map((svg) => {
        let scroll = false;
        for (let e = svg.parentElement; e && e !== sec; e = e.parentElement) if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX !== 'visible') scroll = true;
        const vb = svg.viewBox && svg.viewBox.baseVal && svg.viewBox.baseVal.width, rw = svg.getBoundingClientRect().width;
        const sizes = [...svg.querySelectorAll('text')].map((t) => parseFloat(getComputedStyle(t).fontSize)).filter((x) => x > 0);
        const px = vb && rw && sizes.length ? Math.min(...sizes) * rw / vb : null;
        return { n: i + 1, scroll, px };
      }))`);
      for (const f of figs) {
        if (f.scroll) warnings.push(`${f.n}장 그림을 옆으로 밀어야 보인다. 좁은 폭에서도 한 화면에 들어오게 다시 그린다(칸을 줄이거나 세로로 쌓는다)`);
        else if (FORMAT !== 'article' && f.px !== null && f.px < 10) warnings.push(`${f.n}장 그림의 글씨가 ${w}px 폭에서 ${f.px.toFixed(1)}px 로 작다. 칸을 줄이거나 세로로 쌓아 viewBox 폭을 줄인다`);
      }
    }
    // article 문서: 그림의 글자는 어느 폭에서도 12px 아래로 내려가지 않는다. 그림은 figure.graphic 안의 .g-body 와, 셸이 표 옆에
    // 그리는 plot(범례, 그림, 표시 목록, 막대), 판, 손 SVG 다. 제목·캡션·자료 줄·접힌 값 표는 그림이 아니다.
    // SVG 글자는 viewBox 에서 줄어든 비율을 곱해 재고, HTML 글자는 그려진 크기로 잰다. Chart.js 캔버스 글자는 재지 못한다
    // (셸의 Chart.js 기본 글자는 12px 이다. 캔버스 글자는 독자 검토가 렌더 화면에서 본다)
    if (FORMAT === 'article') {
      const small = await evalJSON(`const ROOTS = '.g-body, .board, .plot-canvas, .plot-legend, .plot-marks, .bars, svg';
        return [...document.querySelectorAll(${JSON.stringify(CHAPTERS)})].flatMap((sec, i) => [...sec.querySelectorAll('figure.graphic')].map((fig) => {
        const roots = [...fig.querySelectorAll(ROOTS)].filter((r) => !r.parentElement.closest(ROOTS) || !fig.contains(r.parentElement.closest(ROOTS)));
        let min = Infinity, what = '';
        const see = (px, t) => { if (px < min) { min = px; what = t.trim().replace(/\\s+/g, ' ').slice(0, 24); } };
        for (const body of roots) {
        for (const svg of (body.matches('svg') ? [body] : body.querySelectorAll('svg'))) {
          const vb = svg.viewBox && svg.viewBox.baseVal, k = vb && vb.width ? svg.getBoundingClientRect().width / vb.width : 1;
          for (const t of svg.querySelectorAll('text')) if (t.textContent.trim() && t.getClientRects().length) see(parseFloat(getComputedStyle(t).fontSize) * k, t.textContent);
        }
        const w = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
        while (w.nextNode()) {
          const el = w.currentNode.parentElement;
          if (!w.currentNode.textContent.trim() || el.closest('svg') || !el.getClientRects().length) continue;
          see(parseFloat(getComputedStyle(el).fontSize), w.currentNode.textContent);
        }
        }
        return { n: i + 1, min: Number.isFinite(min) ? min : null, what };
      }))`);
      for (const f of small) if (f.min !== null && f.min < 12 - 0.05) warnings.push(`${f.n}장 그림의 글자 「${f.what}」 가 ${w}px 폭에서 ${f.min.toFixed(1)}px 다. 그림 글자는 12px 아래로 내리지 않는다. 칸을 줄이거나 세로로 쌓거나 라벨을 줄여 캡션으로 옮긴다`);
    }
    warnings.push(...errors);
    const prefix = `w${w}${theme === 'dark' ? '-dark' : ''}`;
    const run = { width: w, theme, warnings, overflowX, chapters: [] };
    for (const c of chapters) {
      const names = await tiles(c.x, c.y, c.w, c.h, `${prefix}-ch${String(c.n).padStart(2, '0')}`);
      pictures += names.length;
      run.chapters.push({ n: c.n, title: c.title, height: Math.round(c.h), scrollers: c.scrollers, tiles: names });
    }
    manifest.runs.push(run);
  }
  writeFileSync(join(outdir, 'manifest.json'), JSON.stringify(manifest, null, 1));
  const bad = manifest.runs.filter((r) => r.warnings.length);
  console.log(`${outdir}: ${FORMAT} 셸, ${manifest.runs.map((r) => `${r.width}${r.theme === 'dark' ? ' dark' : ''}`).join(' · ')}, 장 ${manifest.runs[0].chapters.length}개, 그림 ${pictures}장`);
  for (const r of bad) for (const x of r.warnings) console.log(`  [${r.width}${r.theme === 'dark' ? ' dark' : ''}] ${x}`);
  if (bad.length) console.log('배치 문제나 스크립트 오류가 있다. 판의 칸과 화살표, 상자 글의 길이, 오류가 난 스크립트를 고친 뒤 다시 찍는다.');
  ws.close();
  done(bad.length ? 1 : 0);
}

await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: 900, deviceScaleFactor: 1, mobile: false });
const loaded = new Promise((ok) => waiters.push({ method: 'Page.loadEventFired', ok }));
await send('Page.navigate', { url: 'file://' + resolve(file) });
await loaded;
await sleep(400);

const article = readFileSync(file, 'utf8').includes('body[data-mode="article"]');
const setup = await evalJSON(`
  const st = document.createElement('style'); st.id = 'render-style';
  st.textContent = '.hud{display:none!important}';
  document.head.appendChild(st);
  const S = [...document.querySelectorAll('section.slide')];
  if (${article}) {
    document.body.setAttribute('data-mode', 'article');
    S.forEach((s) => { s.setAttribute('data-active', 'true'); s.setAttribute('aria-hidden', 'false'); });
  }
  if (${Boolean(opt.scan)}) {
    st.textContent += '.render-scan .slide-inner > *:not(.eyebrow):not(h2):not(.key){display:none!important}';
    S.forEach((s, i) => { if (i >= 2) s.classList.add('render-scan'); });
  }
  return { count: S.length };
`);

// 한 장의 위치와 크기, 그리고 가로로 넘치는 요소 수. 옛 덱 셸이면 그 장만 보이게 한 뒤 잰다.
const measure = (i) => evalJSON(`
  const S = [...document.querySelectorAll('section.slide')];
  if (!${article}) {
    S.forEach((s, k) => s.style.cssText = k === ${i}
      ? 'display:block!important;opacity:1!important;visibility:visible!important;transform:none!important;position:relative!important;inset:auto!important'
      : 'display:none!important');
  }
  const s = S[${i}], r = s.getBoundingClientRect();
  const h2 = s.querySelector('h2');
  const scrollers = [...s.querySelectorAll('*')].filter((e) => e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX !== 'visible').length;
  return { title: (h2 ? h2.textContent : ${i} === 0 ? '표지' : '').trim().replace(/\\s+/g, ' '),
           x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height, scrollers,
           overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth };
`);

const manifest = { file, width: WIDTH, tile: TILE, shell: article ? 'article' : 'deck', scan: Boolean(opt.scan), chapters: [] };
if (opt.scan && article) {
  const first = await measure(0), last = await measure(setup.count - 1);
  manifest.tiles = await tiles(first.x, first.y, first.w, last.y + last.h - first.y, 'scan');
} else {
  for (let i = 0; i < setup.count; i++) {
    const m = await measure(i);
    const names = await tiles(m.x, m.y, m.w, m.h, `ch${String(i + 1).padStart(2, '0')}`);
    manifest.chapters.push({ n: i + 1, title: m.title, height: Math.round(m.h), scrollers: m.scrollers, tiles: names });
    manifest.overflowX = manifest.overflowX || m.overflowX;
  }
}
writeFileSync(join(outdir, 'manifest.json'), JSON.stringify(manifest, null, 1));
const n = manifest.tiles ? manifest.tiles.length : manifest.chapters.reduce((a, c) => a + c.tiles.length, 0);
const wide = manifest.chapters.filter((c) => c.scrollers).map((c) => c.n);
console.log(`${outdir}: ${manifest.shell} 셸, ${manifest.tiles ? '훑기 화면' : `장 ${manifest.chapters.length}개`}, 그림 ${n}장` +
  (manifest.overflowX ? ', 페이지가 가로로 넘친다' : '') + (wide.length ? `, 가로 스크롤 요소가 있는 장: ${wide.join(', ')}` : ''));
ws.close();
done(0);
