// hook 이 함께 쓰는 것: 지금 손대고 있는 문서를 찾고, 그 문서의 notes/hooks.json 에 기록을 더한다.
// run.json 이 아니라 따로 두는 이유: researcher 가 run.json 을 통째로 다시 쓰면 hook 기록이 지워졌다(2026-10-25).
// notes/ 는 git 이 무시하므로, 실행이 끝난 뒤 쓰는 사용량 때문에 worktree 가 '변경 있음'으로 남지도 않는다.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, mkdirSync, readdirSync, renameSync, rmdirSync, statSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';

export const readInput = () => {
  try { return JSON.parse(readFileSync(0, 'utf8') || '{}'); } catch { return {}; }
};

export const repoRoot = (cwd) => {
  const r = spawnSync('git', ['rev-parse', '--show-toplevel'], { cwd: cwd || process.cwd(), encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : null;
};

// 손대고 있는 문서의 slug: 커밋되지 않은 변경이 있거나, 커밋했지만 아직 origin/main 에 없는 research/<slug>/.
export const docsInProgress = (root) => {
  const r = spawnSync('git', ['status', '--porcelain', '--untracked-files=all', '--', 'research', '.research'], { cwd: root, encoding: 'utf8' });
  // 커밋했지만 아직 main 에 없는 문서도 포함한다. ship.mjs 가 커밋한 뒤에도 끝날 때의 기록이 남도록.
  const ahead = spawnSync('git', ['diff', '--name-only', 'origin/main...HEAD', '--', 'research', '.research'], { cwd: root, encoding: 'utf8' });
  const slugs = new Set();
  for (const line of (ahead.stdout || '').split('\n')) {
    const m = /^\.?research\/([^/]+)\//.exec(line);
    if (m && existsSync(join(root, 'research', m[1], 'index.html'))) slugs.add(m[1]);
  }
  for (const line of (r.stdout || '').split('\n')) {
    const m = /^.. (?:.* -> )?\.?research\/([^/]+)\//.exec(line);
    if (m && existsSync(join(root, 'research', m[1], 'index.html'))) slugs.add(m[1]);
  }
  return [...slugs];
};

export const hooksPath = (root, slug) => join(root, '.research', slug, 'notes', 'hooks.json');

// Codex 는 같은 이벤트의 hook 들을 병렬로 돌린다. 기록이 서로를 덮어쓰지 않게 잠그고, 다 쓴 뒤 이름을 바꾼다.
// 잠그지 못하면 fn 을 부르지 않고 false 를 돌려준다.
const withLock = (p, fn) => {
  mkdirSync(dirname(p), { recursive: true });
  const lock = `${p}.lock`;
  const until = Date.now() + 10000;
  let held = false;
  while (!held) {
    try { mkdirSync(lock); held = true; } catch {
      // 30초 넘게 남은 lock 은 죽은 hook 의 것이다.
      try { if (Date.now() - statSync(lock).mtimeMs > 30000) rmdirSync(lock); } catch {}
      if (Date.now() > until) { process.stderr.write(`${p} 를 잠그지 못해 기록하지 않았다\n`); return false; }
      spawnSync('sleep', ['0.05']);
    }
  }
  try { return fn(); } finally { try { rmdirSync(lock); } catch {} }
};
const writeAtomic = (p, text) => { writeFileSync(`${p}.tmp${process.pid}`, text); renameSync(`${p}.tmp${process.pid}`, p); };

export const updateHooks = (root, slug, fn) => {
  const p = hooksPath(root, slug);
  return withLock(p, () => {
    let run = {};
    try { run = JSON.parse(readFileSync(p, 'utf8')); } catch {}
    fn(run);
    writeAtomic(p, JSON.stringify(run, null, 1) + '\n');
    return true;
  });
};

export const readHooks = (root, slug) => { try { return JSON.parse(readFileSync(hooksPath(root, slug), 'utf8')); } catch { return {}; } };

// 검토가 읽는 판본(문서와 원장). claims.jsonl 은 빠진다: 작성자가 lens 가 도는 동안 claims 를 뽑아 쓴다.
export const PROTECTED = (slug) => [join('research', slug, 'index.html'), join('research', slug, 'meta.json'),
  ...['sources.jsonl', 'evidence.jsonl', join('notes', 'figures.md')].map((f) => join('.research', slug, f))];
export const isProtected = (rel, slug) => PROTECTED(slug).includes(rel) || rel.startsWith(join('.research', slug, 'notes', 'web') + '/');
const protectedFiles = (root, slug) => {
  const files = [...PROTECTED(slug)];
  const web = join(root, '.research', slug, 'notes', 'web');
  if (existsSync(web)) for (const f of readdirSync(web).sort()) files.push(join('.research', slug, 'notes', 'web', f));
  return files;
};
// 파일 하나의 비교용 내용. meta.json 의 seq 는 ship.mjs 가 목록 순서로 고쳐 쓰므로 세지 않는다. 창 감지와 ship 판정이 함께 쓴다.
const protectedBytes = (root, f) => {
  const b = readFileSync(join(root, f));
  return f.endsWith('meta.json') ? b.toString('utf8').replace(/"seq":\s*\d+/, '"seq":0') : b;
};
export const protectedSha = (root, slug) => {
  const h = createHash('sha256');
  for (const f of protectedFiles(root, slug)) {
    h.update(f + '\0');
    try { h.update(protectedBytes(root, f)); } catch { h.update('-'); }
  }
  return h.digest('hex');
};

export const docSha = (root, slug) => createHash('sha256').update(readFileSync(join(root, 'research', slug, 'index.html'))).digest('hex');

// begin.mjs 가 쓰는 연구 run 의 표지. 없으면 이 작업 트리는 연구 run 이 아니다.
export const activeRun = (root) => { try { return JSON.parse(readFileSync(join(root, '.research', 'active.json'), 'utf8')); } catch { return null; } };

// 검토가 읽는 동안의 창: 지금 열려 있는 검토 호출의 집합이다(.research/ 바로 아래라 git 이 무시한다). 호출마다 역할과
// 그 호출을 가리키는 id(Codex 는 actor, Claude 는 Agent 호출의 tool_use_id 와 돌려받은 agentId), 그 호출이 마지막으로 본
// 보호 파일 해시를 둔다. 호출은 자기 완료에서만 닫힌다. 그래서 앞선 호출의 늦은 완료가 새 호출의 창을 닫지 않는다.
// 시간으로 만료시키지 않는다. 오래 읽는 검토도 완료까지 지켜본다. 멈춘 run 이 남긴 호출은 begin.mjs 가 다음에 열릴 때 치운다.
const fileHashes = (root, slug) => {
  const out = {};
  for (const f of protectedFiles(root, slug)) { try { out[f] = createHash('sha256').update(protectedBytes(root, f)).digest('hex'); } catch { out[f] = null; } }
  return out;
};
export const windowPath = (root) => join(root, '.research', 'lens-window.json');
export const readWindow = (root) => {
  try {
    const calls = JSON.parse(readFileSync(windowPath(root), 'utf8')).calls || [];
    return calls.length ? { calls } : null;
  } catch { return null; }
};
const saveWindow = (root, w) => w?.calls.length ? writeAtomic(windowPath(root), JSON.stringify(w) + '\n') : rmSync(windowPath(root), { force: true });
// 창을 고치는 일은 모두 잠근 채 읽고 고치고 이름을 바꿔 쓴다. Codex 는 두 lens 의 SubagentStart 를 병렬로 돌린다.
export const openCall = (root, slugs, call) => withLock(windowPath(root), () => {
  const w = readWindow(root) || { calls: [] };
  w.calls.push({ ...call, opened: new Date().toISOString(), files: Object.fromEntries(slugs.map((s) => [s, fileHashes(root, s)])) });
  saveWindow(root, w);
});
// Claude: Agent 호출이 끝나면 돌려받은 agentId 를 그 호출에 먼저 붙이고, 그다음 완료가 이미 왔는지(finished) 보고 닫는다.
// 순서를 거꾸로 하면 본 직후 도착한 완료(SubagentStop)가 이름 없는 호출을 찾지 못해 창이 남는다. foreground 는 완료가 먼저 온다.
export const settleCall = (root, toolUseId, actor, finished) => {
  withLock(windowPath(root), () => {
    const w = readWindow(root);
    const c = w?.calls.find((x) => x.toolUseId === toolUseId);
    if (c) { c.actor = actor; saveWindow(root, w); }
  });
  if (finished()) closeCall(root, actor);
};
// begin.mjs 가 연구자 맥락을 새로 열 때 부른다. 그 전 맥락이 띄운 검토는 그 맥락과 함께 끝났으므로 남은 호출을 모두 치운다.
export const clearWindow = (root) => withLock(windowPath(root), () => rmSync(windowPath(root), { force: true }));
export const closeCall = (root, actor) => withLock(windowPath(root), () => {
  const w = readWindow(root);
  if (!w || !actor) return;
  w.calls = w.calls.filter((x) => x.actor !== actor);
  saveWindow(root, w);
});
// 열린 호출마다, 그 호출이 마지막으로 본 해시와 지금을 견준다. 바뀐 호출과 파일을 돌려주고 그 호출의 기준을 지금으로 옮긴다.
// 기준을 호출마다 따로 두므로 같은 파일이 다시 바뀌어도, 다른 호출이 읽는 동안 바뀌어도 빠지지 않고, 같은 상태는 다시 알리지 않는다.
export const windowChanges = (root) => {
  if (!readWindow(root)) return [];
  return withLock(windowPath(root), () => {
    const w = readWindow(root);
    if (!w) return [];
    const now = {}, out = [];
    for (const c of w.calls) {
      const files = [];
      for (const [slug, before] of Object.entries(c.files)) {
        const cur = (now[slug] ||= fileHashes(root, slug));
        for (const f of new Set([...Object.keys(before), ...Object.keys(cur)])) if (before[f] !== cur[f]) files.push(f);
        c.files[slug] = cur;
      }
      if (files.length) out.push({ role: c.role, runId: c.runId, actor: c.actor ?? null, toolUseId: c.toolUseId ?? null, files: files.sort() });
    }
    if (out.length) saveWindow(root, w);
    return out;
  }) || [];
};
