// Runs one Codex researcher thread to a verified PR. The launcher owns the worktree and profile.
import { spawn, spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { createInterface } from 'node:readline';

const readJson = (path) => {
  try { return JSON.parse(readFileSync(path, 'utf8')); } catch { return null; }
};
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const errorText = (error) => typeof error === 'string' ? error :
  [error?.message, error?.codex_error_info, error?.codexErrorInfo, error?.code].filter(Boolean).join(' ');

export function jobStatus(worktree) {
  const job = readJson(join(worktree, '.research', 'codex-job.json'));
  if (!job) return { state: 'missing', worktree };
  if (job.state === 'running' || job.state === 'retrying') {
    let alive = false;
    try { process.kill(job.supervisorPid, 0); alive = true; } catch (error) { alive = error.code === 'EPERM'; }
    const last = Date.parse(job.updatedAt || '');
    if (!alive) return { ...job, state: 'stale', reason: '감독 프로세스가 없다' };
    if (!Number.isFinite(last) || Date.now() - last > 90000)
      return { ...job, state: 'stalled', reason: 'heartbeat 가 끊겼다. 감독 프로세스를 확인한다' };
  }
  return job;
}

export function shippedResult(worktree, prLookup = (branch) => {
  const r = spawnSync('gh', ['pr', 'view', branch, '--json', 'url,headRefName,state,isDraft'], { cwd: worktree, encoding: 'utf8' });
  return r.status === 0 ? JSON.parse(r.stdout) : null;
}) {
  const active = readJson(join(worktree, '.research', 'active.json'));
  if (active?.state !== 'shipped' || !active.slug)
    return { ok: false, reason: `연구 run 이 ship 되지 않았다${active?.reason ? `: ${active.reason}` : ''}` };
  const dir = join(worktree, '.research', active.slug);
  const run = readJson(join(dir, 'run.json'));
  const hooks = readJson(join(dir, 'notes', 'hooks.json'));
  const required = ['check-doc', 'check-prose', 'check-claims'];
  // 여기부터는 ship 한 뒤의 확인이다. 실패해도 shipped 로 표시해, runner 가 같은 PR 을 다시 ship 하러 이어 가지 않게 한다.
  // 작업 트리의 문서가 출고본과 다르면 diverged 를 함께 돌려준다. 그 차이를 내보낼지는 소유자가 정한다.
  if (!run?.ship?.branch || required.some((name) => run.ship.gates?.[name] !== true))
    return { ok: false, shipped: true, reason: 'ship 게이트가 통과하지 않았다' };
  const doc = join(worktree, 'research', active.slug, 'index.html');
  if (!run.ship.docSha || !existsSync(doc) || createHash('sha256').update(readFileSync(doc)).digest('hex') !== run.ship.docSha)
    return { ok: false, shipped: true, diverged: true, reason: 'ship 뒤 작업 트리의 문서가 출고본과 달라졌다' };
  const shippedAt = Date.parse(active.shippedAt || '');
  const gatedAt = Date.parse(hooks?.gates?.at || '');
  if (!Number.isFinite(shippedAt) || !Number.isFinite(gatedAt) || gatedAt < shippedAt ||
      required.some((name) => hooks.gates.results?.[name]?.pass !== true))
    return { ok: false, shipped: true, reason: 'ship 뒤 종료 hook 게이트가 통과하지 않았다' };
  let pr;
  try { pr = prLookup(run.ship.branch); } catch {}
  if (!pr?.url || pr.headRefName !== run.ship.branch || pr.state !== 'OPEN' || !!pr.isDraft !== !!run.ship.draft)
    return { ok: false, shipped: true, lookup: true, reason: '열린 PR 을 확인하지 못했다' };
  return { ok: true, pr: pr.url, slug: active.slug, draft: !!pr.isDraft, branch: run.ship.branch };
}

// 이번 run 의 지금 thread 가 시작한 뒤 모델이 저절로 바뀌었는지 본다. 바뀌었으면 pretool 이 모든 도구를 막으므로
// 이어 가지 않는다. 앞선 run 이나 버린 thread 에서 남은 전환은 보지 않는다.
const autoSwitched = (worktree, since) => {
  const active = readJson(join(worktree, '.research', 'active.json'));
  const from = Math.max(Date.parse(active?.startedAt || '') || 0, Date.parse(since || '') || 0);
  let slugs = [];
  try { slugs = readdirSync(join(worktree, '.research')); } catch {}
  return slugs.some((slug) => (readJson(join(worktree, '.research', slug, 'notes', 'hooks.json'))?.modelSwitches || [])
    .some((m) => m.source === 'auto' && (Date.parse(m.at || '') || Infinity) >= from)); // 시각이 없는 기록은 이번 run 것으로 본다
};
const TRANSIENT = /server_overloaded|at capacity|temporarily overloaded|rate.?limit|too many requests|request_timeout|server_error/i;

// 한 turn 이 끝난 뒤 무엇을 할지 한곳에서 정한다. 어떻게 끝났든 로컬 ship 기록(result)부터 본다.
//   done: 검증된 PR. unconfirmed: ship 은 했는데 확인만 못 했다(다시 ship 시키지 않는다).
//   resume: 같은 thread 에 이어 가게 한다(일시 오류, 또는 PR 없이 정상 종료). fail: 그 밖의 모든 것.
// 정상 종료에 오류 이벤트가 함께 왔으면(안전장치 중단 등) 오류 문구가 일시 오류처럼 보여도 이어 가지 않는다.
export function decide({ turn, result, switched, threadId, retries, resumes, maxRetries, maxResumes }) {
  if (result?.ok) return { action: 'done' };
  if (result?.shipped) return { action: 'unconfirmed', reason: result.reason };
  const completed = turn.terminal === 'turn.completed' && turn.code === 0 && !turn.error;
  const reason = completed ? result?.reason : turn.errorText;
  if (turn.terminal === 'turn.completed' && turn.error) return { action: 'fail', reason };
  if (switched) return { action: 'fail', reason: `${reason}; 이번 run 에서 모델이 저절로 바뀌어 이어 가지 않는다` };
  if (!threadId) return { action: 'fail', reason };
  if (completed) return resumes < maxResumes ? { action: 'resume', kind: 'unshipped', reason } : { action: 'fail', reason };
  return TRANSIENT.test(reason || '') && retries < maxRetries ? { action: 'resume', kind: 'transient', reason } : { action: 'fail', reason };
}

export async function runResearch({ worktree, request, codexArgs, command = 'codex', maxRetries = 2, maxResumes = 1,
  retryDelayMs = 15000, prLookup, freshThread = false, report = (line) => console.log(line) }) {
  const dir = join(worktree, '.research');
  mkdirSync(dir, { recursive: true });
  const jobPath = join(dir, 'codex-job.json');
  const eventPath = join(dir, 'codex-events.jsonl');
  const observed = jobStatus(worktree);
  if (['running', 'retrying', 'stalled'].includes(observed.state) && observed.supervisorPid !== process.pid)
    throw new Error(`이 worktree 의 연구가 이미 실행 중이다: ${jobPath}`);
  const previous = readJson(jobPath);
  const active = readJson(join(dir, 'active.json'));
  if (previous?.state === 'shipped' || active?.state === 'shipped')
    throw new Error(`이 worktree 의 연구는 이미 ship 했다. 새 요청은 새 worktree 에서 시작한다: ${worktree}`);
  if (previous?.state !== 'shipped' && previous?.request && previous.request !== request)
    throw new Error(`이 worktree 에는 다른 연구 요청이 남아 있다: ${jobPath}`);
  if (freshThread && previous?.state !== 'failed')
    throw new Error(`새 연구자 맥락은 실패한 연구에서만 연다: ${jobPath}`);
  if (freshThread && (previous.freshThreadStarts || 0) >= 1)
    throw new Error(`새 연구자 맥락은 이미 한 번 열었다. 오류를 소유자에게 보고한다: ${jobPath}`);
  const freshPrompt = freshThread
    ? `${request}\n\nA previous researcher stopped in this worktree: ${worktree}. The error was: ${previous.lastError || 'unknown'}. Its final report was: ${previous.lastAgentMessage || 'none'}. Start a fresh researcher context. Inspect the current draft and ledgers, continue unfinished work, and follow the research skills through verification and shipping.`
    : request;
  const job = { request, worktree, state: 'starting', startedAt: previous?.startedAt || new Date().toISOString(),
    threadId: freshThread ? null : previous?.threadId || null,
    threadStartedAt: freshThread ? null : previous?.threadStartedAt || previous?.startedAt || null,
    attempts: previous?.attempts || 0, freshThreadStarts: (previous?.freshThreadStarts || 0) + Number(freshThread),
    supervisorPid: process.pid, updatedAt: new Date().toISOString() };
  const save = () => {
    job.updatedAt = new Date().toISOString();
    const tmp = `${jobPath}.${process.pid}.tmp`;
    writeFileSync(tmp, JSON.stringify(job, null, 1) + '\n');
    renameSync(tmp, jobPath);
  };
  save();
  let retries = 0, resumes = 0, unshipped = null;
  for (;;) {
    const prompt = !job.threadId ? freshPrompt : unshipped
      ? `The turn ended without a verified pull request: ${unshipped}. Inspect the current worktree and run records, continue the unfinished work from the original request, and finish with node scripts/ship.mjs. If something only the owner can resolve blocks it, report that and stop.`
      : 'The previous turn stopped. Inspect the current worktree and run records. Continue only unfinished work from the original request. Do not repeat completed external actions. Finish the research chain and report its PR or the blocking error.';
    unshipped = null;
    const argv = ['exec', '--json', ...codexArgs,
      ...(job.threadId ? ['resume', job.threadId, prompt] : [prompt])];
    job.attempts++;
    job.state = 'running';
    job.lastError = null;
    save();
    report(`Codex 연구 turn ${job.attempts} 시작: ${worktree}`);
    const turn = await new Promise((resolve) => {
      const expectedThreadId = job.threadId;
      let terminal = null;
      let error = null;
      let stderr = '';
      let settled = false;
      const child = spawn(command, argv, { cwd: worktree, stdio: ['ignore', 'pipe', 'pipe'] });
      job.pid = child.pid || null;
      save();
      const heartbeat = setInterval(save, 30000);
      child.stdout && createInterface({ input: child.stdout }).on('line', (line) => {
        appendFileSync(eventPath, line + '\n');
        let event;
        try { event = JSON.parse(line); } catch { return; }
        if (event.type === 'thread.started' && event.thread_id) {
          if (expectedThreadId && event.thread_id !== expectedThreadId) {
            error = `재개한 thread 가 바뀌었다: ${expectedThreadId} → ${event.thread_id}`;
            child.kill();
          } else {
            if (!expectedThreadId) job.threadStartedAt = new Date().toISOString();
            job.threadId = event.thread_id; save();
          }
        }
        if (event.type === 'turn.completed' || event.type === 'turn.failed') {
          terminal = event.type;
          if (event.error) error = event.error;
        }
        if (event.type === 'error') error = event.error || event.message || event;
        if (event.type === 'item.completed' && event.item?.type === 'agent_message') {
          job.lastAgentMessage = String(event.item.text || '').slice(0, 2000);
          save();
          report(`연구자: ${job.lastAgentMessage.slice(0, 400)}`);
        }
      });
      child.stderr && child.stderr.on('data', (chunk) => { stderr = (stderr + chunk.toString()).slice(-4000); });
      child.on('error', (e) => { error = e; });
      child.on('close', (code, signal) => {
        if (settled) return;
        settled = true;
        clearInterval(heartbeat);
        delete job.pid;
        save();
        resolve({ terminal, error, stderr, code, signal });
      });
    });
    turn.errorText = errorText(turn.error) || turn.stderr.trim() ||
      `${turn.terminal || '종료 이벤트 없음'}; exit=${turn.code}; signal=${turn.signal || '없음'}`;
    // 재개하기 전에 로컬 ship 기록부터 본다. ship 은 했는데 PR 조회만 실패했으면 조회를 다시 한다. 같은 일을 다시 시키지 않는다.
    let result = shippedResult(worktree, prLookup);
    for (let k = 0; !result.ok && result.lookup && k < maxRetries; k++) {
      await sleep(retryDelayMs * (k + 1));
      result = shippedResult(worktree, prLookup);
    }
    const next = decide({ turn, result, switched: autoSwitched(worktree, job.threadStartedAt), threadId: job.threadId,
      retries, resumes, maxRetries, maxResumes });
    if (next.action === 'done') {
      Object.assign(job, { state: 'shipped', completedAt: new Date().toISOString(), result });
      save();
      report(`RESEARCH_RESULT ${JSON.stringify(result)}`);
      return result;
    }
    job.lastError = next.reason;
    if (next.action === 'unconfirmed') {
      Object.assign(job, { state: 'unconfirmed', completedAt: new Date().toISOString() });
      save();
      throw new Error(`ship 은 했지만 확인하지 못했다: ${next.reason}. 다시 ship 시키지 않았다. PR 과 run 기록을 직접 확인한다.\n연구 worktree: ${worktree}\n상태 기록: ${jobPath}`);
    }
    if (next.action === 'fail') break;
    job.state = 'retrying';
    save();
    if (next.kind === 'unshipped') {
      resumes++;
      unshipped = next.reason;
      report(`검증된 PR 없이 끝나 같은 thread 를 이어 간다: ${next.reason}`);
    } else {
      retries++;
      report(`일시 오류로 ${retryDelayMs * retries / 1000}초 뒤 같은 thread 를 재개한다: ${next.reason}`);
      await sleep(retryDelayMs * retries);
    }
  }
  job.state = 'failed';
  job.completedAt = new Date().toISOString();
  save();
  throw new Error(`${job.lastError}\n연구 worktree: ${worktree}\n상태 기록: ${jobPath}`);
}
