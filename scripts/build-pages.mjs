#!/usr/bin/env node
// main의 발행물과 PR 미리보기를 한 번에 배포한다. PR에서 읽은 파일은 실행하지 않는다.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, lstatSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { previewUrl } from './lib/ship-prs.mjs';

const robots = '<meta name="robots" content="noindex, nofollow">';

function shipRecord(raw) {
  try { return JSON.parse(raw)?.ship; }
  catch { return null; }
}

// main의 정식 문서와 같은 깊이에 두어 ../../assets/와 목록 링크를 그대로 쓴다.
// 다른 글로 가는 ../<slug>/만 정식 문서 경로로 돌린다.
function preview(html, url, pr) {
  return html.replace(/<head>/i, `<head>\n${robots}\n<meta name="preview-commit" content="${pr.sha}">`)
    .replace(/<title>/i, `<title>[미리보기 #${pr.number}] `)
    .replace(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${url}">`)
    .replace(/(href=["'])\.\.\/(?=\d{4}-\d{2}-\d{2}-)/g, '$1../../research/');
}

function redirect(slug) {
  const target = `../../research/${slug}/`;
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8">${robots}
<meta http-equiv="refresh" content="0; url=${target}"><title>정식 문서로 이동</title></head>
<body><a href="${target}">정식 문서 읽기</a></body></html>\n`;
}

export function buildPages({ root, output, repo, prs, readFile }) {
  // 새 디렉터리만 쓴다. 닫힌 PR의 파일이나 로컬 작업 파일을 다음 배포에 섞지 않는다.
  mkdirSync(output);
  for (const name of ['index.html', 'assets', 'research']) {
    cpSync(join(root, name), join(output, name), {
      recursive: true,
      filter(path) {
        if (lstatSync(path).isSymbolicLink()) throw Error(`Pages에 심볼릭 링크를 포함할 수 없다: ${path}`);
        return true;
      },
    });
  }
  const owner = repo.split('/')[0];
  for (const pr of prs) {
    const url = previewUrl(repo, pr.number);
    if (!url || pr.author !== owner || pr.repo !== repo || pr.base !== 'main') continue;
    const slug = pr.branch?.match(/^doc\/(\d{4}-\d{2}-\d{2}-[a-z0-9-]+?)(?:-fix-\d{12})?$/)?.[1];
    if (!slug) continue;
    const path = `research/${slug}/index.html`;
    let page;
    if (pr.merged) {
      if (!pr.linked || !existsSync(join(root, path))) continue;
      page = redirect(slug);
    } else {
      if (pr.state !== 'open' || !/^[a-f0-9]{40}$/.test(pr.sha)) continue;
      const run = readFile(pr.sha, `.research/${slug}/run.json`);
      const ship = shipRecord(run);
      if (ship?.branch !== pr.branch || !['check-doc', 'check-prose', 'check-claims'].every(k => ship.gates?.[k] === true)) {
        console.warn(`#${pr.number} 문서 검증 기록이 없어 건너뛴다.`);
        continue;
      }
      const html = readFile(pr.sha, path);
      if (!html || createHash('sha256').update(html).digest('hex') !== ship.docSha) {
        console.warn(`#${pr.number} 검증한 본문과 일치하지 않아 건너뛴다.`);
        continue;
      }
      page = preview(html, url, pr);
    }
    const dir = join(output, 'preview', String(pr.number));
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'index.html'), page);
    console.log(`#${pr.number} ${pr.merged ? '정식 주소로 이동' : pr.sha.slice(0, 7)} ${url}`);
  }
}

function api(...args) {
  return execFileSync('gh', ['api', ...args], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
}

function main() {
  if (process.argv.includes('--help')) {
    console.log('사용법: GITHUB_REPOSITORY=owner/repo node scripts/build-pages.mjs\nmain에서 build-index.mjs를 실행한 뒤 gh로 문서를 읽어 새 _scratch/pages/ 디렉터리를 만든다. docs/pages.md 참고.');
    return;
  }
  const root = fileURLToPath(new URL('../', import.meta.url));
  const repo = process.env.GITHUB_REPOSITORY;
  if (!repo || !previewUrl(repo, 1)) throw Error('GITHUB_REPOSITORY=owner/repo가 필요하다.');
  const output = join(root, '_scratch/pages');
  mkdirSync(join(root, '_scratch'), { recursive: true });
  const data = api(`repos/${repo}/pulls?state=all&base=main&per_page=100`, '--paginate', '--jq',
    `.[] | select(.head.ref | startswith("doc/")) | .number as $n |
    {number, state, branch: .head.ref, sha: .head.sha, base: .base.ref, repo: .head.repo.full_name,
     author: .user.login, merged: (.merged_at != null), linked: ((.body // "") | contains("/preview/\\($n)/"))} | @json`);
  const prs = data.trim().split('\n').filter(Boolean).map(line => JSON.parse(line));
  buildPages({ root, output, repo, prs, readFile(sha, path) {
    try {
      return api(`repos/${repo}/contents/${path}?ref=${sha}`, '-H', 'Accept: application/vnd.github.raw+json');
    } catch (error) {
      if (error.stderr?.includes('HTTP 404')) return null;
      throw error;
    }
  } });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
