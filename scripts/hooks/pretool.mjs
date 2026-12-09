#!/usr/bin/env node
// researcher 와 그가 띄우는 lens·recheck 의 PreToolUse hook. 소유자가 PR 까지 전권을 맡겼으므로 도구 호출을 허용한다
// (저장소의 deny 규칙과 위험한 삭제 차단은 그대로 남는다). 막는 것은 열이다:
//   lens·recheck 가 쓰기 도구를 부를 때. 셸로 쓰는 길은 남으므로 review.mjs 가 끝날 때의 sha 로 탐지한다.
//   누구든 notes/hooks.json 을 고치려 할 때. 검증 기록은 hook 만 쓴다(읽기는 된다).
//   연구 역할이 셸로 발행할 때(git commit·push, gh 의 PR·repo·release·issue 쓰기, 쓰는 gh api). 발행은 ship.mjs 가 한다.
//   게이트(check-doc, check-prose)를 통과하지 못한 초고에 lens 를 띄울 때.
//   lens 가 읽는 동안 편집 도구로 문서나 원장을 고칠 때(셸로 쓴 것은 window.mjs 가 그 뒤에 알린다).
//   이번 run 에서 네 번째 recheck 를 띄울 때. 막는 지적이 없어질 때까지 고치되 세 번에서 멈춘다.
//   Claude 에서 researcher 가 agent 를 background 로 띄우거나, SendMessage 로 어떤 agent 든 이어 부를 때.
//   researcher 가 agent 를 띄우며 model 을 정하거나, 자기 모델이 있을 수 있는 agent 종류를 고르거나, 검토 역할에 effort 를
//   정할 때. run 의 모델은 저자 하나다.
//   Codex 에서 lens·recheck 를 저자의 대화를 물려주며(fork_turns 가 "none" 이 아니게) 띄울 때.
//   모델이 저절로 바뀐 것이 보일 때.
// Claude 에서 lens·recheck 를 띄우는 순간에는 그때의 문서 sha 를 reviews 에 "start" 로 남긴다(Codex 는 SubagentStart 가
// 남긴다, review.mjs). 띄울 때 넘긴 프롬프트도 함께 남겨, 저자의 맥락이 lens 에 새지 않았는지 나중에 볼 수 있게 한다.
// Codex 의 hook 입력에서는 그 메시지가 암호화돼 있어 남기지 않는다.
import { repoRoot, docsInProgress, updateHooks, docSha, protectedSha, activeRun, readHooks, readWindow, openWindow, isProtected } from './docs.mjs';
import { relative, resolve, basename } from 'node:path';
import { realpathSync } from 'node:fs';
import { readEvent, allow, deny, pass } from './io.mjs';
import { checkModel } from './model.mjs';
import { ROLES, REVIEWERS, LENSES } from '../lib/roles.mjs';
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
  return SHELL_WRITE.test(String(ev.toolInput?.command ?? ''));
}
// 셸이 hooks.json 을 쓰는 꼴만 본다. `2>/dev/null` 이나 `=>` 처럼 그 파일을 읽기만 하는 명령은 막지 않는다.
const SHELL_WRITE = /(>{1,2}\s*['"]?[^\s'"|;&]*hooks\.json|\b(tee|truncate|rm|mv|cp)\b[^|;&]*hooks\.json|\bsed\s+-i[^|;&]*hooks\.json|writeFile[^)]*hooks\.json|open\([^)]*hooks\.json[^)]*['"][wa])/;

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
// 명령이 발행하는 꼴이면 그 이름(예: 'git push'), 아니면 null.
function publishes(cmd, depth = 0) {
  const words = lex(cmd);
  for (let i = 0; i < words.length; i++) {
    if (words[i] === null || (i > 0 && words[i - 1] !== null)) continue;
    let w = words.slice(i, (words.indexOf(null, i) + 1 || words.length + 1) - 1);
    // 앞에 붙는 환경 변수와 감싸는 명령을 벗긴다.
    while (w.length && (/^\w+=/.test(w[0]) || ['sudo', 'env', 'command', 'exec', 'time', 'nohup', '{', '!'].includes(w[0]))) w = w.slice(1);
    const name = basename(w[0] || '');
    if (/^(ba|z|da)?sh$/.test(name) && depth < 3) {
      const k = w.findIndex((x) => /^-\w*c$/.test(x));
      if (k > 0 && w[k + 1]) { const inner = publishes(w[k + 1], depth + 1); if (inner) return inner; }
    }
    if (name === 'eval' && depth < 3) { const inner = publishes(w.slice(1).join(' '), depth + 1); if (inner) return inner; }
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

// lens 가 읽는 동안: 편집 도구가 겨눈 경로만 본다.
if (root && WRITES.test(ev.tool || '') && readWindow(root)) {
  const targets = editTargets(ev).map((p) => relative(root, p));
  const hit = targets.find((t) => slugs.some((s) => isProtected(t, s)));
  if (hit) deny(ev, `lens 가 읽는 중이다. ${hit} 는 두 보고가 온 뒤에 고친다. 그동안 claims.jsonl 과 notes/ 의 작업 파일은 써도 된다.`);
}
// researcher 가 띄우는 agent 는 검토 역할이든 보조든 그 run 의 모델로 돈다. 호출에 model 을 주면 띄우기 전에 돌려보낸다.
// 2026-12-09: 보조 둘을 sonnet 으로 띄운 run 이 모델 관찰에 전환으로 잡혀 통째로 멈췄다. 사후에 멈추는 것보다 호출 시점에
// 다시 띄우게 하는 편이 싸다. effort 는 보조에게는 열어 둔다(가벼운 발췌를 낮게 돌린다). 검토 역할의 effort 는 정의 파일이
// 정하고 check-harness role-effort 가 지키므로 호출에서 바꾸지 못하게 한다. 원문 대조는 medium 에서 함정을 놓쳤다(roles.mjs).
// 호출에 model 이 없어도 정의에 자기 모델이 있는 agent(Claude 의 claude-code-guide·web-fetch 는 Haiku, Explore 는 opus 별칭,
// 사용자 정의 agent)는 다른 모델로 돈다. 그래서 보조는 모델을 물려받는 기본 agent 만 쓴다. 띄울 수 있는 것은 저장소의 검토
// 역할과 아래 기본 agent 다. 정의 밖의 기본값(CLAUDE_CODE_SUBAGENT_MODEL, Codex 의 agents.default_subagent_model)은
// begin.mjs 와 codex-research.mjs 가 run 시작 때 막는다.
const SPAWNS = /^(Agent|Task)$|spawn_agent$/;
const HELPER = { claude: 'general-purpose', codex: 'default' };
// effort 를 담는 인자: Claude AgentInput 의 effort, Codex MultiAgentV2 spawn 의 reasoning_effort.
const EFFORT_ARG = { claude: 'effort', codex: 'reasoning_effort' };
if (role === 'researcher' && SPAWNS.test(ev.tool || '')) {
  const type = ev.harness === 'claude' ? ev.toolInput?.subagent_type : ev.toolInput?.agent_type;
  if (type && !REVIEWERS.includes(type) && type !== HELPER[ev.harness]) {
    deny(ev, `${type} 는 자기 모델로 돌 수 있다. 보조는 ${HELPER[ev.harness]} 로(또는 종류를 주지 않고) 띄운다. 그래야 이 run 의 모델(저자의 것)로 돈다.`);
  }
  if (ev.toolInput?.model != null) deny(ev, 'agent 를 띄울 때 model 을 주지 않는다. 띄운 agent 는 이 run 의 모델(저자의 것)로 돈다. model 을 빼고 다시 띄운다.');
  const effort = EFFORT_ARG[ev.harness];
  if (REVIEWERS.includes(type) && ev.toolInput?.[effort] != null) deny(ev, `${type} 의 effort 는 정의 파일이 정한다. ${effort} 를 빼고 다시 띄운다. 보조 agent 에는 ${effort} 를 줄 수 있다.`);
}
// Claude 의 researcher 는 agent 를 새 foreground Agent 호출로만 띄운다. background 로 띄우면 researcher 가 결과를 기다리며
// 턴을 끝내거나 먼저 멈추고, 결과는 researcher 가 아니라 소유자 세션으로 간다(2026-11-07 PR #54 의 recheck, 2026-12-09 의
// 보조 agent). 끝난 agent 를 SendMessage 로 다시 깨우면 시작 기록 없이 돌아 recheck 횟수에도 잡히지 않고, ship.mjs 가 그
// 완료를 짝으로 세지 못한다.
if (ev.harness === 'claude' && role === 'researcher' && SPAWNS.test(ev.tool || '') && ev.toolInput?.run_in_background !== false) {
  deny(ev, `${ev.spawned || 'agent'} 는 foreground 로 띄운다. run_in_background: false 를 주고 다시 부른다. 함께 돌릴 agent(두 lens, 보조 여럿)는 한 메시지에 여러 호출로 띄운다.`);
}
if (ev.harness === 'claude' && role === 'researcher' && ev.tool === 'SendMessage') {
  deny(ev, 'researcher 는 SendMessage 로 어떤 agent 도 이어 부르지 않는다. 일을 더 맡길 것이 있으면 Agent 로 새 agent 를 foreground 로 띄운다(다시 읽힐 것이면 새 recheck).');
}
if (ev.spawned === 'recheck' && root) {
  const runId = activeRun(root)?.runId;
  const n = Math.max(0, ...slugs.map((s) => (readHooks(root, s).reviews || []).filter((r) => r.agent === 'recheck' && r.event === 'start' && r.runId === runId).length));
  if (n >= 3) deny(ev, 'recheck 는 이번 run 에서 이미 세 번 돌았다. 남은 지적은 run.json 의 unfixed 에 적고 ship 한다.');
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
    const entry = { at: new Date().toISOString(), agent: ev.spawned, event: 'start', runId, sha: docSha(root, slug), psha: protectedSha(root, slug), prompt: ev.toolInput?.prompt ?? null, harness: ev.harness };
    updateHooks(root, slug, (run) => { (run.reviews ||= []).push(entry); });
  }
  if (LENSES.includes(ev.spawned)) openWindow(root, slugs, ev.spawned, runId);
}

const switched = await checkModel(ev, root, slugs);
if (switched) {
  // 바뀐 모델이 이어 쓰지 못하게 그 뒤의 도구 호출을 모두 막는다.
  deny(ev, `모델이 ${switched.from} 에서 ${switched.to} 로 바뀌었다. 더 진행하지 말고, 멈춘 지점과 그때 쓰던 장을 보고하고 끝낸다.`);
}
allow(ev, '소유자가 researcher 에게 PR 까지 맡겼다');
