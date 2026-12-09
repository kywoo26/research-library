#!/usr/bin/env node
// lens·recheck 의 시작과 끝을 notes/hooks.json 의 reviews 에 남긴다. 그때의 문서 sha 와 보호 집합 sha, run 과 actor 를 함께 적는다.
// ship.mjs 는 이것으로 lens 마다 시작과 완료가 짝지어졌는지, 두 lens 가 같은 판본을 읽었는지, 읽은 뒤 문서가 바뀌었는지 본다.
// 게이트는 돌리지 않는다. 게이트는 researcher 가 끝날 때 gates.mjs 가 돌린다.
//   claude: .claude/settings.json 의 SubagentStop(matcher = REVIEWERS) 이 done. start 는 pretool.mjs 가 남긴다.
//           researcher 의 PostToolUse(Agent) 는 돌아온 lens 의 모델만 본다.
//   codex:  profile 의 SubagentStart 가 start, SubagentStop 이 done.
import { repoRoot, docsInProgress, updateHooks, docSha, protectedSha, activeRun, readHooks, openCall, settleCall, closeCall } from './docs.mjs';
import { readEvent, pass } from './io.mjs';
import { checkModel } from './model.mjs';
import { REVIEWERS, WATCHED } from '../lib/roles.mjs';

const ev = readEvent();
const root = repoRoot(ev.cwd);
const slugs = root ? docsInProgress(root) : [];

// Claude 의 이 hook 은 .claude/settings.json 에 있어 소유자 세션의 Agent 호출에도 걸린다. researcher 가 띄운 것만 본다.
// 검토 역할을 띄운 호출이면, 돌아온 agentId 를 그 호출(tool_use_id)의 시작 기록에 actor 로 붙인다. SubagentStop 의 agent_id 와
// 같은 값이라(2026-12-09 probe) ship 이 완료를 그 호출의 시작과만 짝짓는다.
if (ev.harness === 'claude' && ev.event === 'PostToolUse') {
  if (ev.agentType === 'researcher') {
    const id = ev.raw.tool_response?.agentId, tu = ev.raw.tool_use_id;
    if (id && tu && REVIEWERS.includes(ev.spawned)) {
      for (const slug of slugs) updateHooks(root, slug, (run) => {
        const s = (run.reviews || []).find((r) => r.event === 'start' && r.toolUseId === tu);
        if (s && !s.actor) s.actor = id;
      });
      if (WATCHED.includes(ev.spawned)) settleCall(root, tu, id, () => slugs.some((slug) => (readHooks(root, slug).reviews || []).some((r) => r.event === 'done' && r.actor === id)));
    }
    await checkModel(ev, root, slugs);
  }
  pass(ev);
}

const role = ev.agentType || ev.role;
if (!REVIEWERS.includes(role)) pass(ev);

const event = ev.event === 'SubagentStart' ? 'start' : 'done';
const runId = activeRun(root)?.runId || null;
for (const slug of slugs) {
  const entry = { at: new Date().toISOString(), agent: role, event, runId, sha: docSha(root, slug), psha: protectedSha(root, slug), actor: ev.actor, harness: ev.harness };
  // Claude 는 결과를 넘기는(handback) 단계에서 같은 subagent 의 Stop 을 한 번 더 부른다. 그 actor 의 마지막 기록이 같은 판본의
  // 완료면 하나로 친다. 남은 여분의 완료(SendMessage 로 다시 부른 것 등)는 ship 이 짝짓지 않는다.
  updateHooks(root, slug, (run) => {
    const rs = (run.reviews ||= []);
    const last = entry.actor ? rs.filter((r) => r.actor === entry.actor && r.runId === runId).at(-1) : null;
    if (event === 'done' && last?.event === 'done' && last.sha === entry.sha && last.psha === entry.psha) return;
    rs.push(entry);
  });
}
// 창은 호출 단위로 연다. Claude 의 시작은 pretool 이 연다. 닫는 것은 그 호출(actor)의 완료뿐이다.
if (root && WATCHED.includes(role)) event === 'start' ? (ev.harness === 'codex' && openCall(root, slugs, { role, runId, actor: ev.actor })) : closeCall(root, ev.actor);
if (event === 'done') await checkModel(ev, root, slugs);
pass(ev);
