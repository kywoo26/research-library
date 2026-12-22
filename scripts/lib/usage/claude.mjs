// Claude 의 research job = researcher subagent 와 그가 띄운 subagent 전체(lens·recheck·그 아래).
// researcher 의 worktree 이름(agent-<id>)으로 그 기록을 찾고, meta.json 의 parentAgentId 로 자손을 고른다.
// 고른 기록을 역할(agentType)마다 임시 CLAUDE_CONFIG_DIR 의 session 하나로 복사해 ccusage 에 넘긴다(ccusage 는 subagent 기록을 부모 session 으로 묶는다).
import { readdirSync, readFileSync, existsSync, mkdtempSync, mkdirSync, copyFileSync, rmSync } from 'node:fs';
import { join, basename } from 'node:path';
import { homedir, tmpdir } from 'node:os';
import { ccusage, claudeRole, fromRoles, TYPES } from '../usage.mjs';

// 같은 subagents 폴더에서 researcher 와 그 자손의 transcript 를 고른다.
export function jobFiles(dir, researcher) {
  const meta = (f) => { try { return JSON.parse(readFileSync(join(dir, f.replace(/\.jsonl$/, '.meta.json')), 'utf8')); } catch { return {}; } };
  const files = readdirSync(dir).filter((f) => f.endsWith('.jsonl'));
  const ids = new Set([researcher]);
  for (let grew = true; grew;) {
    grew = false;
    for (const f of files) {
      const id = f.replace(/^agent-|\.jsonl$/g, '');
      if (!ids.has(id) && ids.has(meta(f).parentAgentId)) { ids.add(id); grew = true; }
    }
  }
  return files.filter((f) => ids.has(f.replace(/^agent-|\.jsonl$/g, '')));
}

// 끊긴 symlink 나 읽을 수 없는 project 폴더가 하나라도 있으면 readdirSync 가 던져 사용량 전체가 비었다(2026-11-07, Claude run 의
// run.json usage 가 null). 읽지 못하는 폴더는 건너뛴다.
const list = (d) => { try { return readdirSync(d); } catch { return []; } };

function findDir(projects, id) {
  for (const p of list(projects)) {
    for (const s of list(join(projects, p))) {
      const dir = join(projects, p, s, 'subagents');
      if (existsSync(join(dir, `agent-${id}.jsonl`))) return dir;
    }
  }
  return null;
}

export function fromReport(report) {
  if (!Array.isArray(report?.sessions)) return null;
  const roles = new Map();
  for (const s of report.sessions) {
    if (typeof s?.sessionId !== 'string' || !s.sessionId || roles.has(s.sessionId)) return null;
    const row = claudeRole(s);
    if (s.totalTokens !== undefined && TYPES.reduce((n, key) => n + row[key], 0) !== s.totalTokens) return null;
    roles.set(s.sessionId, row);
  }
  return fromRoles(Object.fromEntries(roles), report.totals);
}

export default function usage(root) {
  const id = (/^agent-([0-9a-z]+)$/.exec(basename(root)) || [])[1];
  if (!id) return null;
  const config = process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude');
  const dir = findDir(join(config, 'projects'), id);
  if (!dir) return null;
  const tmp = mkdtempSync(join(tmpdir(), 'research-usage-'));
  try {
    for (const f of jobFiles(dir, id)) {
      let role = 'unknown';
      try { role = JSON.parse(readFileSync(join(dir, f.replace(/\.jsonl$/, '.meta.json')), 'utf8')).agentType || role; } catch {}
      const out = join(tmp, 'projects', 'job', role.replace(/[^\w-]/g, '_'), 'subagents');
      mkdirSync(out, { recursive: true });
      copyFileSync(join(dir, f), join(out, f));
    }
    return fromReport(ccusage(['claude', 'session', '--breakdown'], { CLAUDE_CONFIG_DIR: tmp }));
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
