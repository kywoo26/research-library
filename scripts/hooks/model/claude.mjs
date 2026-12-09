// Claude 의 모델 관찰. 보조 관찰이고 공식 계약이 아니다: 아래 두 출처만 쓴다.
//   researcher: 자기 transcript 의 type "assistant" 줄의 message.model 과 effort. transcript 형식은 문서화된 인터페이스가 아니다.
//   2026-12-09: 2.1.340 의 api-request-blob 줄에도 "assistant" 와 Agent 호출 입력의 "model":"sonnet" 이 들어 있어, 줄 문자열을
//   훑으면 띄운 agent 의 모델을 저자의 전환으로 읽었다. 그래서 줄을 JSON 으로 읽고 type 으로 고른다.
//   researcher 가 띄운 agent(검토 역할과 보조): researcher 의 PostToolUse(Agent) 응답의 resolvedModel·modelsUsed.
//   foreground 실행에서만 온다. 보조는 본 것이 있을 때만 남긴다(기록에 보이게 할 뿐 막지 않는다).
// 제거 조건: Claude Code 가 subagent 의 모델 전환을 hook 으로 알리게 되면 transcript 읽기를 지운다.
import { readFileSync } from 'node:fs';

const transcript = (raw) => raw.agent_transcript_path
  || (raw.transcript_path && raw.agent_id ? `${raw.transcript_path.replace(/\.jsonl$/, '')}/subagents/agent-${raw.agent_id}.jsonl` : null);

// { actor, role, models } 하나, 또는 볼 것이 없으면 null.
export function observe(ev, lenses) {
  const raw = ev.raw;
  if (ev.event === 'PostToolUse' && ['Agent', 'Task'].includes(ev.tool)) {
    const resp = raw.tool_response || {};
    const role = ev.toolInput?.subagent_type || 'general-purpose';
    const models = Array.isArray(resp.modelsUsed) && resp.modelsUsed.length ? resp.modelsUsed : resp.resolvedModel ? [resp.resolvedModel] : [];
    if (!lenses.includes(role) && !models.length) return null;
    return { actor: resp.agentId || role, role, models };
  }
  if (raw.agent_type !== 'researcher') return null;
  const path = transcript(raw);
  if (!path) return null;
  const models = [], efforts = [];
  const add = (list, x) => { if (typeof x === 'string' && x && !x.startsWith('<') && !list.includes(x)) list.push(x); };
  let text;
  try { text = readFileSync(path, 'utf8'); } catch { return { actor: ev.actor, role: 'researcher', models: [], unavailable: 'transcript 를 읽지 못했다' }; }
  for (const line of text.split('\n')) {
    if (!line.includes('"assistant"')) continue;
    let o; try { o = JSON.parse(line); } catch { continue; }
    if (o.type !== 'assistant') continue;
    add(models, o.message?.model);
    add(efforts, o.effort);
  }
  return { actor: ev.actor, role: 'researcher', models, efforts };
}
