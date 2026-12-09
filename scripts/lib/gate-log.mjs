// check-doc·check-prose 가 연구 run 의 문서 하나를 검사할 때마다 걸린 규칙을 .research/<slug>/notes/gate-log.jsonl 에 쌓는다.
// 마지막 결과만 남기면 쓰는 도중 걸렸다가 고친 것이 사라진다. 몇 run 뒤 문체 규칙을 남길지 정하려는 기록이고,
// 막거나 고르는 데는 쓰지 않는다. 연구 run 이 아니면(.research/active.json 이 없거나 대상 문서가 없으면) 쓰지 않는다.
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const activeRunId = (root) => { try { return JSON.parse(readFileSync(join(root, '.research', 'active.json'), 'utf8')).runId || null; } catch { return null; } };

// problems: [{ rule, msg }], msg 에 걸린 자리와 예문이 들어 있다. allowed: --allow 로 넘긴 규칙 이름.
export function logGateHits(root, tool, slug, problems, allowed = new Set()) {
  if (!problems.length || !existsSync(join(root, '.research', 'active.json')) || !existsSync(join(root, '.research', slug))) return;
  try {
    const dir = join(root, '.research', slug, 'notes');
    mkdirSync(dir, { recursive: true });
    const at = new Date().toISOString(), runId = activeRunId(root);
    appendFileSync(join(dir, 'gate-log.jsonl'), problems.map((p) => JSON.stringify({ at, runId, tool, rule: p.rule, allowed: allowed.has(p.rule), msg: p.msg })).join('\n') + '\n');
  } catch {}
}

// 한 run 의 기록을 규칙·문장별로 묶는다. 막힌 횟수와 --allow 로 넘긴 횟수를 따로 센다(처음 막혔다가 나중에 넘긴 것이 보인다).
export function gateHits(root, slug, runId) {
  let lines = [];
  try { lines = readFileSync(join(root, '.research', slug, 'notes', 'gate-log.jsonl'), 'utf8').split('\n').filter(Boolean); } catch {}
  const by = new Map();
  for (const l of lines) {
    let x; try { x = JSON.parse(l); } catch { continue; }
    if (x.runId !== runId) continue;
    const k = `${x.tool}|${x.rule}|${x.msg}`;
    const e = by.get(k) || { tool: x.tool, rule: x.rule, msg: x.msg, first: x.at, blocked: 0, allowed: 0 };
    x.allowed ? e.allowed++ : e.blocked++;
    by.set(k, e);
  }
  return [...by.values()];
}
