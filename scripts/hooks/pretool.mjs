#!/usr/bin/env node
// researcher 와 그가 띄우는 lens·recheck 의 PreToolUse hook. 소유자가 PR 까지 전권을 맡겼으므로 도구 호출을 허용한다
// (저장소의 deny 규칙과 위험한 삭제 차단은 그대로 남는다). 막는 것은 일곱이다:
//   lens·recheck 가 쓰기 도구를 부를 때. 셸로 쓰는 길은 남으므로 review.mjs 가 끝날 때의 sha 로 탐지한다.
//   누구든 notes/hooks.json 을 쓰려 할 때. 검증 기록은 hook 만 쓴다(읽기와 복사해 가기는 된다).
//   연구 역할이 셸로 발행할 때(git commit·push, gh 의 PR·repo·release·issue 쓰기, 쓰는 gh api). 발행은 ship.mjs 가 한다.
//   게이트(check-doc, check-prose)를 통과하지 못한 초고에 lens 를 띄울 때.
//   이번 run 에서 네 번째 recheck 를 띄울 때. 막는 지적이 없어질 때까지 고치되 세 번에서 멈춘다.
//   Codex 에서 lens·recheck 를 저자의 대화를 물려주며(fork_turns 가 "none" 이 아니게) 띄울 때.
//   모델이 저절로 바뀐 것이 보일 때.
// 검토를 어떻게 띄우고 기다리는지, lens 가 읽는 동안 무엇을 고치는지는 막지 않는다. 검토가 읽은 판본과 마지막 판본이
// 다르면 ship-verdict 가 recheck 를 요구하고, 이어 부른 검토는 시작 기록이 없어 세지 않는다.
// Claude 에서 lens·recheck 를 띄우는 순간에는 그때의 문서 sha 를 reviews 에 "start" 로 남긴다(Codex 는 SubagentStart 가
// 남긴다, review.mjs). 띄울 때 넘긴 프롬프트도 함께 남겨, 저자의 맥락이 lens 에 새지 않았는지 나중에 볼 수 있게 한다.
// Codex 의 hook 입력에서는 그 메시지가 암호화돼 있어 남기지 않는다.
import { repoRoot, docsInProgress, updateHooks, docSha, protectedSha, activeRun, readHooks, openCall } from './docs.mjs';
import { resolve, basename } from 'node:path';
import { realpathSync } from 'node:fs';
import { readEvent, allow, deny, pass } from './io.mjs';
import { checkModel } from './model.mjs';
import { ROLES, REVIEWERS, LENSES, WATCHED } from '../lib/roles.mjs';
import { spawnSync } from 'node:child_process';

// harness 마다 파일을 고치는 도구.
const WRITES = /^(Edit|Write|NotebookEdit|MultiEdit|apply_patch)$/;
// 편집 도구가 겨눈 경로(Claude 는 file_path, Codex apply_patch 는 패치의 파일 줄). 이벤트의 cwd 로 풀어 절대 경로로 낸다.
// `./research/…` 나 `research/../research/…` 처럼 적어도 같은 파일로 보이게 한다.
const realCwd = (ev) => { try { return realpathSync(ev.cwd || process.cwd()); } catch { return ev.cwd || process.cwd(); } };
const editTargets = (ev) => [ev.toolInput?.file_path, ev.toolInput?.notebook_path,
  ...[...String(ev.toolInput?.command || ev.toolInput?.input || '').matchAll(/^\*\*\* (?:Add|Update|Delete) File: (.+)$/gm)].map((m) => m[1].trim())]
  .filter(Boolean).map((p) => resolve(realCwd(ev), p));
// 검증 기록을 쓰는 호출인가. 편집 도구는 겨눈 경로만, 셸은 명령이 그 파일을 쓰는 꼴만 본다.
// 그 파일 이름을 담은 코드나 문서를 고치는 것은 막지 않는다(hook 이 모든 세션에 걸리므로 소유자의 하네스 작업도 지나간다).
const RECORD = /(^|\/)notes\/hooks\.json$/;
function writesRecord(ev) {
  if (WRITES.test(ev.tool || '')) return editTargets(ev).some((p) => RECORD.test(p));
  return shellWritesRecord(shellCommand(ev));
}

// 셸 호출의 명령. Claude 와 Codex 모두 tool_input.command 에 문자열로 온다(Codex 는 exec_command 도 Bash 로 넘긴다).
// 옛 Codex shell 도구처럼 배열(["bash", "-lc", "…"])로 오면 낱말마다 따옴표를 씌워 이어 붙인다.
const shellCommand = (ev) => {
  const c = ev.toolInput?.command ?? ev.toolInput?.cmd;
  return Array.isArray(c) ? c.map((x) => `'${String(x).replace(/'/g, `'\\''`)}'`).join(' ') : typeof c === 'string' ? c : '';
};
// 따옴표를 풀어 낱말로 나누고, 명령을 가르는 자리(; & | ( ) 줄바꿈 ` $( )는 null 로 둔다. 셸 해석기는 아니다. 흔한 꼴을 잡는 울타리다.
const lex = (s) => {
  const out = [];
  let w = null;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "'") { const j = s.indexOf("'", i + 1); const e = j < 0 ? s.length : j; w = (w ?? '') + s.slice(i + 1, e); i = e; }
    else if (c === '"') { let j = i + 1, t = ''; while (j < s.length && s[j] !== '"') { if (s[j] === '\\' && j + 1 < s.length) j++; t += s[j++]; } w = (w ?? '') + t; i = j; }
    else if (c === '\\' && i + 1 < s.length && s[i + 1] !== '\n') w = (w ?? '') + s[++i];
    else if (/[;&|()\n`]/.test(c) || (c === '$' && s[i + 1] === '(')) { if (w !== null) out.push(w); w = null; out.push(null); if (c === '$') i++; }
    else if (/\s/.test(c)) { if (w !== null) out.push(w); w = null; }
    else w = (w ?? '') + c;
  }
  if (w !== null) out.push(w);
  return out;
};
const GH_WRITES = { pr: ['create', 'edit', 'merge', 'ready', 'close', 'comment', 'review'], repo: ['create', 'delete', 'edit', 'fork'],
  release: ['create', 'edit', 'delete'], issue: ['create', 'edit', 'comment', 'close'] };
// 명령을 단순 명령(낱말 배열)마다 낸다. 앞에 붙는 환경 변수와 감싸는 명령을 벗기고, sh -c 와 eval 안도 펼친다.
function* simpleCommands(cmd, depth = 0) {
  const words = lex(cmd);
  for (let i = 0; i < words.length; i++) {
    if (words[i] === null || (i > 0 && words[i - 1] !== null)) continue;
    let w = words.slice(i, (words.indexOf(null, i) + 1 || words.length + 1) - 1);
    while (w.length && (/^\w+=/.test(w[0]) || ['sudo', 'env', 'command', 'exec', 'time', 'nohup', '{', '!'].includes(w[0]))) w = w.slice(1);
    const name = basename(w[0] || '');
    if (/^(ba|z|da)?sh$/.test(name) && depth < 3) {
      const k = w.findIndex((x) => /^-\w*c$/.test(x));
      if (k > 0 && w[k + 1]) yield* simpleCommands(w[k + 1], depth + 1);
    }
    if (name === 'eval' && depth < 3) yield* simpleCommands(w.slice(1).join(' '), depth + 1);
    yield w;
  }
}
// 명령이 발행하는 꼴이면 그 이름(예: 'git push'), 아니면 null.
function publishes(cmd) {
  for (const w of simpleCommands(cmd)) {
    const name = basename(w[0] || '');
    if (name === 'git') {
      let k = 1;
      while (k < w.length && w[k].startsWith('-')) k += ['-C', '-c', '--git-dir', '--work-tree', '--namespace'].includes(w[k]) ? 2 : 1;
      if (['push', 'commit'].includes(w[k])) return `git ${w[k]}`;
    }
    if (name === 'gh') {
      if (Object.hasOwn(GH_WRITES, w[1]) && GH_WRITES[w[1]].includes(w[2])) return `gh ${w[1]} ${w[2]}`;
      if (w[1] === 'api') {
        const m = w.map((x, k) => (/^(-X|--method)$/.test(x) ? w[k + 1] : (/^(?:-X|--method=)(.+)$/.exec(x) || [])[1])).find(Boolean);
        if (m) { if (!/^(GET|HEAD)$/i.test(m)) return `gh api -X ${m.toUpperCase()}`; continue; }
        // 메서드를 주지 않으면 gh api 는 필드가 있을 때 POST 로 보낸다. graphql 은 늘 POST 라 mutation 인지로 가른다.
        if (w.includes('graphql')) { if (w.some((x) => /\bmutation\b/.test(x))) return 'gh api graphql mutation'; continue; }
        if (w.some((x) => /^(-[fF]|--field|--raw-field|--input)(=|$)/.test(x) || /^-[fF]\S/.test(x))) return 'gh api (필드가 있어 POST)';
      }
    }
  }
  return null;
}
// 셸이 hooks.json 을 쓰는가. 그 파일이 쓰이는 자리에 올 때만 본다: 따옴표 밖 리다이렉트의 대상, rm·mv·tee·truncate 의 인자,
// cp·install·ln·rsync·mv 의 목적지(그 파일이거나, hooks.json 을 notes/ 디렉터리로 복사할 때), sed -i 의 인자, dd 의 of=.
// grep 의 패턴, 따옴표 안의 >, cp 의 원본처럼 읽히는 자리는 막지 않는다. 협조적인 모델의 실수를 잡는 울타리이고 보안 경계는 아니다.
const isRecord = (x) => /(^|\/)hooks\.json$/.test(String(x || '').replace(/\/\.?$/, ''));
// 명령 문자열과, 그 안에서 sh -c·eval 로 다시 해석되는 문자열들.
function* shellTexts(cmd, depth = 0) {
  yield cmd;
  if (depth >= 3) return;
  for (const w of simpleCommands(cmd, 3)) {
    const name = basename(w[0] || '');
    const k = w.findIndex((x) => /^-\w*c$/.test(x));
    if (/^(ba|z|da)?sh$/.test(name) && k > 0 && w[k + 1]) yield* shellTexts(w[k + 1], depth + 1);
    if (name === 'eval') yield* shellTexts(w.slice(1).join(' '), depth + 1);
  }
}
// 따옴표 밖에 있는 > 와 >> 의 대상. `=>` 와 `>&2` 는 리다이렉트로 치지 않는다.
function redirectTargets(s) {
  const out = [];
  let q = null;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === q) q = null; else if (c === '\\' && q === '"') i++; continue; }
    if (c === "'" || c === '"') { q = c; continue; }
    if (c === '\\') { i++; continue; }
    if (c !== '>' || s[i - 1] === '=') continue;
    let j = i + 1;
    if (s[j] === '>' || s[j] === '|') j++;
    if (s[j] === '&') continue;
    while (s[j] === ' ' || s[j] === '\t') j++;
    const m = /^[^\s;&|()<>]+/.exec(s.slice(j));
    if (m) out.push(lex(m[0]).filter(Boolean).join(''));
    i = j - 1;
  }
  return out;
}
function shellWritesRecord(cmd) {
  if (/writeFile[^)]*hooks\.json|open\([^)]*hooks\.json[^)]*['"][wa]/.test(cmd)) return true;
  for (const text of shellTexts(cmd)) if (redirectTargets(text).some(isRecord)) return true;
  for (const w of simpleCommands(cmd)) {
    const name = basename(w[0] || '');
    const args = w.slice(1).filter((x) => !x.startsWith('-'));
    if (['rm', 'mv', 'tee', 'truncate', 'shred', 'sponge', 'unlink'].includes(name) && args.some(isRecord)) return true;
    if (['cp', 'install', 'ln', 'rsync', 'mv'].includes(name)) {
      const t = w.findIndex((x) => x === '-t' || x === '--target-directory');
      const te = w.find((x) => x.startsWith('--target-directory='));
      const dest = te ? te.split('=')[1] : t >= 0 ? w[t + 1] : args.at(-1);
      const srcs = te || t >= 0 ? args.filter((x) => x !== dest) : args.slice(0, -1);
      if (isRecord(dest) || (srcs.some(isRecord) && /(^|\/)notes\/?\.?$/.test(dest || ''))) return true;
    }
    if (name === 'sed' && w.some((x) => /^(-[a-hj-zA-Z]*i|--in-place)/.test(x)) && args.some(isRecord)) return true;
    if (name === 'dd' && w.some((x) => x.startsWith('of=') && isRecord(x.slice(3)))) return true;
  }
  return false;
}


const ev = readEvent();
// 실제 행위자의 agent_type 을 등록 인자보다 먼저 본다. Codex 는 profile 의 hook 하나가 세션 전체에 걸리고,
// Claude 는 이 hook 을 .claude/settings.json 에 두어 이 저장소의 모든 세션에 걸린다(agent frontmatter 의 hook 은
// trust 없는 세션에서 돌지 않는다, docs/harness-parity.md 13행).
const role = ev.agentType || ev.role;

if (writesRecord(ev)) {
  deny(ev, 'notes/hooks.json 은 hook 이 남기는 검증 기록이다. 고치지 않는다. 기록이 틀렸다고 보이면 보고에 적는다.');
}
// 연구 체인의 역할이 아니면(소유자 세션, 다른 agent) 아무것도 정하지 않고 넘긴다. git 도 부르지 않는다.
if (!ROLES.includes(role)) pass(ev);
// 연구 역할은 손으로 발행하지 않는다. researcher 는 믿을 수 없는 페이지와 저장소를 읽고 gh 는 인증돼 있다.
// ship.mjs 는 git·gh 를 node 의 자식으로 부르므로 이 hook 에 보이지 않는다. 읽는 명령은 막지 않는다.
{
  const hit = WRITES.test(ev.tool || '') ? null : publishes(shellCommand(ev));
  if (hit) deny(ev, `연구 역할은 ${hit} 를 직접 부르지 않는다. 커밋·push·PR 은 node scripts/ship.mjs research/<slug> 가 한다. git show·log·fetch, gh pr view, gh api GET 같은 읽기는 막지 않는다.`);
}
if (REVIEWERS.includes(role) && WRITES.test(ev.tool || '')) {
  deny(ev, `${role} 는 읽기만 한다. 고칠 것은 보고에 적어 작성자에게 돌려준다.`);
}
const root = repoRoot(ev.cwd);
const slugs = root ? docsInProgress(root) : [];

if (ev.spawned === 'recheck' && root) {
  const runId = activeRun(root)?.runId;
  const n = Math.max(0, ...slugs.map((s) => (readHooks(root, s).reviews || []).filter((r) => r.agent === 'recheck' && r.event === 'start' && r.runId === runId).length));
  if (n >= 3) deny(ev, 'recheck 는 이번 run 에서 이미 세 번 돌았다. 남은 지적은 run.json 의 unfixed 에 적고 ship 한다. 사실이나 이해를 막는 것이 남으면 PR 은 draft 로 열린다.');
}

// lens 는 게이트를 통과한 초고를 읽는다. 통과하지 못한 초고에 lens 를 쓰면 그 보고는 고친 뒤에 다시 받아야 한다.
if (LENSES.includes(ev.spawned)) {
  for (const slug of slugs) for (const gate of ['check-doc', 'check-prose']) {
    const r = spawnSync('node', [`scripts/${gate}.mjs`, `research/${slug}`], { cwd: root, encoding: 'utf8' });
    if (r.status !== 0) {
      const lines = (r.stdout + r.stderr).trim().split('\n');
      const cut = lines.length > 6 ? ` 아래는 출력 ${lines.length}줄 가운데 마지막 6줄이다. 전체는 node scripts/${gate}.mjs research/${slug} 로 본다.` : '';
      deny(ev, `${slug} 가 ${gate} 를 통과하지 못했다. 고치고 다시 읽은 뒤 lens 를 띄운다.${cut}\n${lines.slice(-6).join('\n')}`);
    }
  }
}
if (ev.harness === 'codex' && REVIEWERS.includes(ev.spawned) && ev.toolInput?.fork_turns !== 'none') {
  deny(ev, `${ev.spawned} 는 저자의 대화 없이 읽어야 한다. fork_turns 를 "none" 으로 주고 다시 띄운다.`);
}
if (ev.harness === 'claude' && role === 'researcher' && REVIEWERS.includes(ev.spawned)) {
  const runId = activeRun(root)?.runId || null;
  for (const slug of slugs) {
    // actor 는 아직 모른다. Agent 호출이 돌려준 agentId 를 review.mjs 가 이 toolUseId 의 시작에 붙인다.
    const entry = { at: new Date().toISOString(), agent: ev.spawned, event: 'start', runId, sha: docSha(root, slug), psha: protectedSha(root, slug), prompt: ev.toolInput?.prompt ?? null, harness: ev.harness, toolUseId: ev.raw.tool_use_id ?? null };
    updateHooks(root, slug, (run) => { (run.reviews ||= []).push(entry); });
  }
  if (WATCHED.includes(ev.spawned)) openCall(root, slugs, { role: ev.spawned, runId, toolUseId: ev.raw.tool_use_id ?? null });
}
// 끝난 검토 역할을 SendMessage 로 다시 부르는 것은 막지도 기록하지도 않는다. 그 완료는 열린 시작과 맞지 않아 ship 이 증거로
// 세지 않는다. 검토 증거와 recheck 상한은 새로 띄운 호출에만 걸린다.

const switched = await checkModel(ev, root, slugs);
if (switched) {
  // 바뀐 모델이 이어 쓰지 못하게 그 뒤의 도구 호출을 모두 막는다.
  deny(ev, `모델이 ${switched.from} 에서 ${switched.to} 로 바뀌었다. 더 진행하지 말고, 멈춘 지점과 그때 쓰던 장을 보고하고 끝낸다.`);
}
allow(ev, '소유자가 researcher 에게 PR 까지 맡겼다');
