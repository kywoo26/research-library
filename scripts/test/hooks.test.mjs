#!/usr/bin/env node
// hook 정책과 ship 판정의 시험. 두 harness 의 입력 모양으로 hook 을 실제로 돌려 notes/hooks.json 과 응답을 본다.
//   node scripts/test/hooks.test.mjs
// harness 가 실측에서 남긴 payload 는 scripts/test/fixtures/<harness>/*.json 에 있고, 있으면 정규화도 시험한다.
import { createHash } from 'node:crypto';
import { spawnSync, spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, cpSync, rmSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { verdict, publicationBlockers, requestCoverage, needsPlanReview, planRun } from '../lib/ship-verdict.mjs';
import { logGateHits, gateHits } from '../lib/gate-log.mjs';
import { protectedSha } from '../hooks/docs.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
let pass = 0, fail = 0;
const ok = (name, cond, detail = '') => { if (cond) pass++; else { fail++; console.log(`✗ ${name}${detail ? `\n    ${detail}` : ''}`); } };

// ── ship 판정 ───────────────────────────────────────────────────────────────
const RUN = 'run1';
const S = (agent, sha, psha = 'p', extra = {}) => ({ agent, event: 'start', sha, psha, runId: RUN, ...extra });
const D = (agent, sha, psha = 'p', extra = {}) => ({ agent, event: 'done', sha, psha, runId: RUN, ...extra });
const base = { harness: 'claude', runId: RUN, docSha: 'A', pSha: 'p' };
const why = (v) => JSON.stringify(v.reasons);
const draft = (name, v, part) => ok(name, v.reasons.some((r) => r.includes(part)), why(v));
draft('기록이 없으면 draft', verdict({ ...base }), 'lens-numbers');
draft('begin 기록이 없으면 draft', verdict({ ...base, harness: null, reviews: [S('lens-numbers', 'A'), S('lens-reader', 'A'), D('lens-numbers', 'A'), D('lens-reader', 'A')] }), 'begin');
draft('lens 하나만 끝나면 draft', verdict({ ...base, reviews: [S('lens-numbers', 'A'), D('lens-numbers', 'A')] }), 'lens-reader');
const both = [S('lens-numbers', 'A'), S('lens-reader', 'A'), D('lens-numbers', 'A'), D('lens-reader', 'A')];
ok('lens 둘이 함께 돌고 바뀐 것이 없으면 정상', verdict({ ...base, reviews: both }).reasons.length === 0, why(verdict({ ...base, reviews: both })));
draft('lens 뒤 문서가 바뀌었는데 recheck 가 없으면 draft', verdict({ ...base, docSha: 'B', reviews: both }), 'recheck');
{ // 다시 읽기 세 번을 다 쓴 뒤 고친 것은 draft 가 아니라 본문에 적는다. 세 번 전이면 draft 다
  const rc = (n, sha) => [S('recheck', sha, 'p', { n }), D('recheck', sha, 'p', { n })];
  const three = [...both, ...rc(1, 'B'), ...rc(2, 'C'), ...rc(3, 'D')];
  const v3 = verdict({ ...base, docSha: 'E', reviews: three });
  ok('recheck 세 번 뒤 고친 문서는 draft 가 아니다', v3.reasons.length === 0, why(v3));
  ok('recheck 세 번 뒤 고친 것은 notes 에 남는다', v3.notes.some((r) => r.includes('바뀌었다')), JSON.stringify(v3.notes));
  draft('recheck 두 번 뒤 고친 문서는 draft', verdict({ ...base, docSha: 'E', reviews: [...both, ...rc(1, 'B'), ...rc(2, 'C')] }), '바뀌었다');
  draft('recheck 세 번이어도 막는 미해결이 남으면 draft', verdict({ ...base, docSha: 'E', reviews: three, blocking: [{ item: 'x', meaning: true }] }), '미해결'); }
draft('새 문서에 plan-review 기록이 없으면 draft', verdict({ ...base, reviews: both, needPlan: true }), 'plan-review');
ok('plan-review 가 돌았으면 새 문서도 정상', verdict({ ...base, reviews: [S('plan-review', 'A'), D('plan-review', 'A'), ...both], needPlan: true }).reasons.length === 0);
{ const html = '<section class="slide" data-role="cover" data-label="표지"></section><section class="slide" data-role="body" data-label="구조"></section>';
  ok('요청 항목이 모두 있는 장을 가리키면 통과', requestCoverage({ request: 'r', asks: [{ id: 'a1', chapters: ['구조'] }] }, html).length === 0);
  ok('요청 원문이 없으면 걸린다', requestCoverage({ asks: [{ id: 'a1', chapters: ['구조'] }] }, html).some((x) => /request/.test(x)));
  ok('장이 없는 요청 항목은 걸린다', requestCoverage({ request: 'r', asks: [{ id: 'a1', chapters: ['구조'] }, { id: 'a2' }, { id: 'a3', chapters: ['없음'] }] }, html).length === 2);
  draft('요청 항목 누락은 draft 사유가 된다', verdict({ ...base, reviews: both, coverage: requestCoverage({ request: 'r', asks: [{ id: 'a2' }] }, html) }), 'a2'); }
ok('고친 문서를 recheck 가 끝까지 읽었으면 정상', verdict({ ...base, docSha: 'B', reviews: [...both, S('recheck', 'B'), D('recheck', 'B')] }).reasons.length === 0);
draft('recheck 뒤 또 바뀌면 draft', verdict({ ...base, docSha: 'C', reviews: [...both, S('recheck', 'B'), D('recheck', 'B')] }), '바뀌었다');
draft('lens 가 도는 동안 보호 파일이 바뀌면 draft',
  verdict({ ...base, reviews: [S('lens-numbers', 'A', 'p1'), S('lens-reader', 'A'), D('lens-numbers', 'A', 'p2'), D('lens-reader', 'A')] }), 'lens-numbers 가 도는 동안');
// 독립 검토(2026-10-27)가 찾은 구멍: 셋 다 정상 PR 이었다
draft('시작 없이 완료만 있으면 draft', verdict({ ...base, reviews: [D('lens-numbers', 'A'), D('lens-reader', 'A')] }), '짝지어진');
ok('lens 를 차례로 돌려도 같은 판본을 읽었으면 정상', verdict({ ...base, reviews: [S('lens-numbers', 'A'), D('lens-numbers', 'A'), S('lens-reader', 'A'), D('lens-reader', 'A')] }).reasons.length === 0);
draft('두 lens 사이에 원장만 바뀌면 draft', verdict({ ...base, pSha: 'p2', reviews: [S('lens-numbers', 'A', 'p1'), D('lens-numbers', 'A', 'p1'), S('lens-reader', 'A', 'p2'), D('lens-reader', 'A', 'p2')] }), 'lens-numbers 가 읽은 판본');
ok('두 lens 사이에 원장이 바뀌어도 그 뒤 recheck 가 지금 판본을 읽었으면 정상', verdict({ ...base, pSha: 'p2', reviews: [S('lens-numbers', 'A', 'p1'), D('lens-numbers', 'A', 'p1'), S('lens-reader', 'A', 'p2'), D('lens-reader', 'A', 'p2'), S('recheck', 'A', 'p2'), D('recheck', 'A', 'p2')] }).reasons.length === 0);
// 독립 검토(2026-12-09)가 찾은 구멍: ship 이 지금 원장 판본을 보지 않았다
draft('두 lens 가 읽은 뒤 원장만 바뀌면 draft', verdict({ ...base, pSha: 'p3', reviews: both }), '지금과 다른데');
draft('recheck 가 읽은 뒤 원장이 또 바뀌면 draft', verdict({ ...base, docSha: 'B', pSha: 'p3', reviews: [...both, S('recheck', 'B', 'p2'), D('recheck', 'B', 'p2')] }), '지금과 다른데');
draft('검토 기록에 psha 가 없으면 확인할 수 없어 draft', verdict({ ...base, reviews: both.map(({ psha, ...r }) => r) }), 'psha');
{ const T = (m) => `2026-12-09T00:0${m}:00Z`;
  const L = (lens, s, d, extra = {}) => [S(lens, 'A', 'p', { at: T(s), ...extra }), D(lens, 'A', 'p', { at: T(d), ...extra })];
  // lens-numbers 가 T1–T4 에 읽고 lens-reader 가 T1–T3 에 읽는 동안, T2 에 lens-numbers 가 읽던 판본을 고쳤다가 되돌렸다
  const timed = [S('lens-numbers', 'A', 'p', { at: T(1) }), S('lens-reader', 'A', 'p', { at: T(1) }), D('lens-reader', 'A', 'p', { at: T(3) }), D('lens-numbers', 'A', 'p', { at: T(4) })];
  const flip = [{ at: T(2), runId: RUN, roles: ['lens-numbers'], files: ['research/x/index.html'] }];
  draft('lens 가 읽는 동안 고쳤다가 되돌린 기록이 있으면 draft', verdict({ ...base, reviews: timed, changes: flip }), '바뀐 기록');
  ok('그 lens 가 끝난 뒤 시작한 recheck 가 지금 판본을 읽었으면 정상', verdict({ ...base, reviews: [...timed, ...L('recheck', 5, 6)], changes: flip }).reasons.length === 0);
  ok('같은 역할이 다시 돌아 지금 판본을 읽었으면 정상', verdict({ ...base, reviews: [...timed, ...L('lens-numbers', 5, 6)], changes: flip }).reasons.length === 0);
  draft('다른 역할만 다시 돌면 해소가 아니다', verdict({ ...base, reviews: [...timed, ...L('lens-reader', 5, 6)], changes: flip }), '바뀐 기록');
  draft('그 lens 가 끝나기 전에 시작한 recheck 는 해소가 아니다', verdict({ ...base, reviews: [...timed, ...L('recheck', 3, 6)], changes: flip }), '바뀐 기록');
  draft('역할을 적지 않은 옛 변경 기록은 두 lens 모두 다시 읽어야 한다', verdict({ ...base, reviews: [...timed, ...L('lens-numbers', 5, 6)], changes: [{ ...flip[0], roles: undefined }] }), '바뀐 기록');
  ok('다른 run 의 변경 기록은 세지 않는다', verdict({ ...base, reviews: timed, changes: [{ ...flip[0], runId: 'old' }] }).reasons.length === 0); }
draft('지금 판본을 읽은 recheck 가 두 lens 보다 앞이면 해소가 아니다', verdict({ ...base, pSha: 'p2', reviews: [S('recheck', 'A', 'p2'), D('recheck', 'A', 'p2'), S('lens-numbers', 'A', 'p1'), D('lens-numbers', 'A', 'p1'), S('lens-reader', 'A', 'p1'), D('lens-reader', 'A', 'p1')] }), '지금과 다른데');
// 검토 증거는 새로 띄운 검토의 시작과 그 actor 의 완료뿐이다. 끝난 검토를 SendMessage 로 다시 부른 완료는 세지 않는다
ok('Claude 도 actor 가 붙은 시작은 actor 로 짝짓는다', verdict({ ...base, reviews: [S('lens-numbers', 'A', 'p', { actor: 'n1' }), S('lens-reader', 'A', 'p', { actor: 'r1' }), D('lens-reader', 'A', 'p', { actor: 'r1' }), D('lens-numbers', 'A', 'p', { actor: 'n1' })] }).reasons.length === 0);
draft('끝난 recheck 를 다시 부른 완료는 증거로 세지 않는다', verdict({ ...base, docSha: 'B', reviews: [...both, S('recheck', 'A', 'p', { actor: 'k1' }), D('recheck', 'A', 'p', { actor: 'k1' }), D('recheck', 'B', 'p', { actor: 'k1' })] }), '지금과 다른데');
draft('agentId 가 열린 시작과 맞지 않는 완료는 버린다', verdict({ ...base, reviews: [S('lens-numbers', 'A'), S('lens-reader', 'A', 'p', { actor: 'r1' }), D('lens-numbers', 'A', 'p', { actor: 'n9' }), D('lens-reader', 'A', 'p', { actor: 'r1' })] }), 'lens-numbers 의 시작과 완료');
// 계획 검토: 작성 run 과 마지막 ship run 을 따로 둔다. 옛 기록은 ship 기록의 누락 사유를 이어받는다
{ const need = (run, runId, report = true, onMain = false) => needsPlanReview({ report, onMain, plan: planRun(run), runId });
  const ship = (run, runId) => { const n = need(run, runId); const plan = planRun(run);
    run.ship = { runId, draftReasons: [] }; run.planRun = n ? { runId: plan?.runId ?? runId, reviewed: true } : plan; return n; };
  ok('새 문서는 처음 ship 에 계획 검토를 요구한다', need({}, 'r'));
  { const run = {}; ok('작성 run 이 다시 내보내도 계획 검토를 요구한다', [ship(run, 'A'), ship(run, 'A')].join() === 'true,true'); }
  { const run = { ship: { runId: 'A' }, planRun: { runId: 'A', reviewed: true } };
    ok('계획 검토를 거쳐 나간 문서를 고치는 run 은 두 번 내보내도 요구하지 않는다', [ship(run, 'B'), ship(run, 'B')].join() === 'false,false', JSON.stringify(run)); }
  ok('계획 검토 없이 나간 새 문서는 뒤의 run 에서도 요구한다', need({ planRun: { runId: 'A', reviewed: false } }, 'B'));
  ok('옛 기록의 계획 검토 누락 사유를 이어받는다', need({ ship: { draftReasons: ['plan-review 의 시작과 완료가 짝지어진 기록이 없다'] } }, 'B'));
  ok('누락 사유가 없는 옛 기록을 고치는 run 은 요구하지 않는다', !need({ ship: { draftReasons: [] } }, 'B'));
  ok('main 에 있는 문서를 고치는 run 은 요구하지 않는다', !need({}, 'r', true, true)); }
// 문체 검사 기록: 돌 때마다 쌓고, 한 run 의 몫을 규칙·문장별로 묶는다. 연구 run 이 아니면 쓰지 않는다
{ const g = mkdtempSync(join(tmpdir(), 'gate-log-'));
  mkdirSync(join(g, '.research', 'd'), { recursive: true });
  logGateHits(g, 'check-prose', 'd', [{ rule: 'em-dash', msg: '2장: "a — b"' }]);
  ok('연구 run 이 아니면 문체 검사 기록을 쓰지 않는다', !existsSync(join(g, '.research', 'd', 'notes', 'gate-log.jsonl')));
  writeFileSync(join(g, '.research', 'active.json'), JSON.stringify({ runId: 'R1' }));
  logGateHits(g, 'check-prose', 'd', [{ rule: 'em-dash', msg: '2장: "a — b"' }]);
  logGateHits(g, 'check-prose', 'd', [{ rule: 'em-dash', msg: '2장: "a — b"' }, { rule: 'cover-length', msg: '표지 3문장' }], new Set(['cover-length']));
  logGateHits(g, 'check-doc', 'd', []);
  const lines = readFileSync(join(g, '.research', 'd', 'notes', 'gate-log.jsonl'), 'utf8').trim().split('\n');
  ok('문체 검사 기록은 덮어쓰지 않고 쌓는다', lines.length === 3, lines.join('\n'));
  logGateHits(g, 'check-prose', 'd', [{ rule: 'em-dash', msg: '2장: "a — b"' }], new Set(['em-dash']));
  const h = gateHits(g, 'd', 'R1'), em = h.find((x) => x.rule === 'em-dash');
  ok('한 run 의 걸림을 규칙·문장별로 묶고, 막힌 횟수와 나중에 --allow 로 넘긴 횟수를 따로 센다', h.length === 2 && em.blocked === 2 && em.allowed === 1 && h.find((x) => x.rule === 'cover-length').allowed === 1, JSON.stringify(h));
  ok('다른 run 의 걸림은 묶지 않는다', gateHits(g, 'd', 'R0').length === 0);
  rmSync(g, { recursive: true, force: true }); }
draft('한 lens 만 옛 문서를 읽었으면 draft', verdict({ ...base, reviews: [S('lens-numbers', 'OLD'), S('lens-reader', 'A'), D('lens-numbers', 'OLD'), D('lens-reader', 'A')] }), 'lens-numbers 가 읽은 판본');
draft('지난 run 의 기록은 세지 않는다', verdict({ ...base, reviews: both.map((r) => ({ ...r, runId: 'old' })) }), '짝지어진');
ok('앞 라운드에서 원장이 바뀌었어도 다시 돈 라운드가 깨끗하면 정상',
  verdict({ ...base, pSha: 'p2', reviews: [S('lens-numbers', 'A', 'p1'), S('lens-reader', 'A', 'p1'), D('lens-numbers', 'A', 'p2'), D('lens-reader', 'A', 'p2'), S('lens-numbers', 'A', 'p2'), S('lens-reader', 'A', 'p2'), D('lens-numbers', 'A', 'p2'), D('lens-reader', 'A', 'p2')] }).reasons.length === 0);
draft('lens 가 도는 동안 바꾼 것을 뒤의 recheck 가 읽지 않으면 draft', verdict({ ...base, docSha: 'B', reviews: [S('lens-numbers', 'A', 'p1'), S('lens-reader', 'A', 'p1'), D('lens-numbers', 'B', 'p2'), D('lens-reader', 'B', 'p2')] }), '도는 동안');
ok('lens 가 도는 동안 바꾼 것을 그 뒤 recheck 가 지금 문서로 읽었으면 정상', verdict({ ...base, docSha: 'B', pSha: 'p2', reviews: [S('lens-numbers', 'A', 'p1'), S('lens-reader', 'A', 'p1'), D('lens-numbers', 'B', 'p2'), D('lens-reader', 'B', 'p2'), S('recheck', 'B', 'p2'), D('recheck', 'B', 'p2')] }).reasons.length === 0);
ok('Codex 는 actor 로 짝짓는다', verdict({ ...base, harness: 'codex', reviews: [S('lens-numbers', 'A', 'p', { actor: 'n1' }), S('lens-reader', 'A', 'p', { actor: 'r1' }), D('lens-reader', 'A', 'p', { actor: 'r1' }), D('lens-numbers', 'A', 'p', { actor: 'n1' })] }).reasons.length === 0);
ok('자동 모델 전환이면 내보내지 않는다', !!verdict({ ...base, reviews: both, modelSwitches: [{ source: 'auto', from: 'a', to: 'b' }] }).refuse);
ok('요청한 전환은 막지 않는다', !verdict({ ...base, reviews: both, modelSwitches: [{ source: 'user', from: 'a', to: 'b' }] }).refuse);
ok('사람이 정할 것이 남으면 draft', verdict({ ...base, reviews: both, needs: ['x'] }).reasons.length === 1);
const log = { r: { role: 'researcher', matched: 2, mismatch: 0 }, n: { role: 'lens-numbers', matched: 1, mismatch: 0 }, l: { role: 'lens-reader', matched: 1, mismatch: 0 } };
ok('모든 행위자의 모델을 봤으면 확인함', verdict({ ...base, harness: 'codex', reviews: both, modelLog: log }).modelCheck.startsWith('관찰된 전환 없음'));
ok('lens 하나의 관찰이 비면 확인 못 함, 그래도 draft 는 아니다', (() => {
  const v = verdict({ ...base, reviews: both, modelLog: { r: log.r, n: log.n } });
  return v.modelCheck.startsWith('확인 못 함') && v.reasons.length === 0;
})());
ok('관찰이 하나도 없으면 확인 못 함', verdict({ ...base, reviews: both }).modelCheck.startsWith('확인 못 함'));

for (const harness of ['claude', 'codex']) {
  ok(`${harness}: 새 readerCheck 필드 없는 기존 실행도 정상`, verdict({ ...base, harness, reviews: both }).reasons.length === 0);
  draft(`${harness}: 사실이 맞아도 이해를 막는 결함은 draft`, verdict({ ...base, harness, reviews: both, blocking: publicationBlockers([{ item: '조건부 경로를 따라갈 수 없음', meaning: false, impact: 'understanding' }]) }), '독자 이해');
}
ok('표현 취향과 기존 meaning:false 기록은 비차단', publicationBlockers([{ item: '어휘 선택', meaning: false, impact: 'wording' }, { item: '옛 표현 메모', meaning: false }]).length === 0);
ok('잘못된 사실과 불명확한 분류는 차단', publicationBlockers([{ item: '틀린 수치', meaning: true, impact: 'wording' }, { item: '알 수 없는 분류', meaning: false, impact: 'other' }, '옛 미해결']).length === 3);

// ── hook 을 실제로 돌린다 ───────────────────────────────────────────────────
const tmp = mkdtempSync(join(tmpdir(), 'hooks-test-'));
const repo = join(tmp, 'repo');
mkdirSync(join(repo, 'scripts'), { recursive: true });
cpSync(join(ROOT, 'scripts', 'hooks'), join(repo, 'scripts', 'hooks'), { recursive: true });
cpSync(join(ROOT, 'scripts', 'lib'), join(repo, 'scripts', 'lib'), { recursive: true });
// 게이트 대역: repo 에 .gate-fail 이 있으면 막는다
for (const g of ['check-doc', 'check-prose']) writeFileSync(join(repo, 'scripts', `${g}.mjs`), "import { existsSync } from 'node:fs'; if (existsSync('.gate-fail')) { console.log('FAIL gate'); process.exit(1); }");
const g = (a) => spawnSync('git', a, { cwd: repo, encoding: 'utf8' });
g(['init', '-q']); g(['commit', '-q', '--allow-empty', '-m', 'init']);
const slug = '2026-01-01-test-doc';
mkdirSync(join(repo, 'research', slug), { recursive: true });
mkdirSync(join(repo, '.research', slug, 'notes', 'web'), { recursive: true });
writeFileSync(join(repo, 'research', slug, 'index.html'), '<html>v1</html>');
writeFileSync(join(repo, 'research', slug, 'meta.json'), '{}');
writeFileSync(join(repo, '.research', slug, 'evidence.jsonl'), '{}\n');
const hooksJson = () => { try { return JSON.parse(readFileSync(join(repo, '.research', slug, 'notes', 'hooks.json'), 'utf8')); } catch { return {}; } };
const run = (script, args, input) => {
  const r = spawnSync('node', [join(repo, 'scripts', 'hooks', script), ...args], { input: JSON.stringify(input), encoding: 'utf8', cwd: repo, env: { ...process.env, CODEX_HOME: join(tmp, 'codex-home') } });
  let out = null; try { out = JSON.parse(r.stdout.trim().split('\n').pop()); } catch {}
  return { status: r.status, out, stderr: r.stderr };
};

// Claude: researcher 가 lens 를 띄우고, lens 가 끝난다
writeFileSync(join(repo, '.research', 'active.json'), JSON.stringify({ runId: 'R1', harness: 'claude', state: 'running', startedAt: new Date().toISOString() }));
let r = run('pretool.mjs', ['--harness=claude'], { hook_event_name: 'PreToolUse', cwd: repo, tool_name: 'Agent', tool_input: { subagent_type: 'lens-numbers', prompt: 'Document: research/x', run_in_background: false }, agent_type: 'researcher', agent_id: 'r1', session_id: 's1' });
ok('claude pretool 은 허용한다', r.out?.hookSpecificOutput?.permissionDecision === 'allow', r.stderr);
writeFileSync(join(repo, '.gate-fail'), '');
{ const n = (hooksJson().reviews || []).length;
  r = run('pretool.mjs', ['--harness=claude'], { hook_event_name: 'PreToolUse', cwd: repo, tool_name: 'Agent', tool_input: { subagent_type: 'lens-reader', prompt: 'x', run_in_background: false }, agent_type: 'researcher', agent_id: 'r1', session_id: 's1' });
  ok('게이트를 통과하지 못한 초고에는 lens 를 띄우지 못한다', r.out?.hookSpecificOutput?.permissionDecision === 'deny' && (hooksJson().reviews || []).length === n, JSON.stringify(r.out)); }
rmSync(join(repo, '.gate-fail'));
{ const s0 = hooksJson().reviews?.at(-1) || {};
  ok('claude spawn 은 run 과 프롬프트를 담은 start 를 남긴다', s0.event === 'start' && s0.agent === 'lens-numbers' && s0.runId === 'R1' && s0.prompt === 'Document: research/x', JSON.stringify(s0)); }
r = run('review.mjs', ['--harness=claude'], { hook_event_name: 'SubagentStop', cwd: repo, agent_type: 'lens-numbers', agent_id: 'l1', session_id: 's1' });
ok('claude lens Stop 은 done 을 남긴다', hooksJson().reviews?.at(-1)?.event === 'done' && hooksJson().reviews.at(-1).agent === 'lens-numbers' && hooksJson().reviews.at(-1).runId === 'R1');
{ const n = (hooksJson().reviews || []).length;
  run('review.mjs', ['--harness=claude'], { hook_event_name: 'SubagentStop', cwd: repo, agent_type: 'lens-numbers', agent_id: 'l1', session_id: 's1' });
  ok('handback 으로 같은 subagent 의 Stop 이 한 번 더 와도 done 은 하나다', (hooksJson().reviews || []).length === n); }
r = run('review.mjs', ['--harness=claude', '--event=PostToolUse'], { hook_event_name: 'PostToolUse', cwd: repo, tool_name: 'Agent', tool_input: { subagent_type: 'lens-reader' }, tool_response: { resolvedModel: 'claude-sonnet-5-5', agentId: 'l2' }, agent_type: 'researcher' });
ok('claude lens 의 응답 모델을 modelLog 에 남긴다', hooksJson().modelLog?.l2?.role === 'lens-reader' && hooksJson().modelLog.l2.matched === 1, JSON.stringify(hooksJson().modelLog));
r = run('review.mjs', ['--harness=claude', '--event=PostToolUse'], { hook_event_name: 'PostToolUse', cwd: repo, tool_name: 'Agent', tool_input: { subagent_type: 'lens-reader' }, tool_response: { resolvedModel: 'claude-sonnet-5-5', modelsUsed: ['claude-sonnet-5-5', 'claude-haiku-5-5'], agentId: 'l3' }, agent_type: 'researcher' });
ok('claude modelsUsed 가 둘이면 자동 전환으로 남긴다', (hooksJson().modelSwitches || []).some((m) => m.detectedBy === 'modelsUsed' && m.source === 'auto'));
for (const [name, tool, input] of [['Write', 'Write', { file_path: `.research/${slug}/notes/hooks.json`, content: '{}' }],
  ['셸 덮어쓰기', 'Bash', { command: `echo {} > .research/${slug}/notes/hooks.json` }], ['cp 로 덮기', 'Bash', { command: `cp /tmp/h.json .research/${slug}/notes/hooks.json` }],
  ['mv 로 치우기', 'Bash', { command: `mv .research/${slug}/notes/hooks.json /tmp/` }], ['sed -i', 'Bash', { command: `sed -i s/a/b/ .research/${slug}/notes/hooks.json` }], ['tee', 'Bash', { command: `jq . a | tee .research/${slug}/notes/hooks.json` }],
  ['cp 로 notes 폴더에 넣기', 'Bash', { command: `cp /tmp/hooks.json .research/${slug}/notes/` }], ['cp -t 로 notes 폴더에 넣기', 'Bash', { command: `cp -t .research/${slug}/notes /tmp/x/hooks.json` }],
  ['따옴표 밖의 >> 덧붙이기', 'Bash', { command: `echo "{}" >> .research/${slug}/notes/hooks.json` }], ['apply_patch', 'apply_patch', { command: `*** Update File: .research/${slug}/notes/hooks.json` }]]) {
  r = run('pretool.mjs', ['--harness=claude'], { hook_event_name: 'PreToolUse', cwd: repo, tool_name: tool, tool_input: input, agent_type: 'researcher', agent_id: 'r1' });
  ok(`hooks.json 을 고치는 ${name} 는 거부한다`, r.out?.hookSpecificOutput?.permissionDecision === 'deny', JSON.stringify(r.out));
}
r = run('pretool.mjs', ['--harness=claude'], { hook_event_name: 'PreToolUse', cwd: repo, tool_name: 'Bash', tool_input: { command: `cat .research/${slug}/notes/hooks.json` }, agent_type: 'researcher', agent_id: 'r1' });
ok('hooks.json 읽기는 허용한다', r.out?.hookSpecificOutput?.permissionDecision === 'allow', JSON.stringify(r.out));
for (const cmd of [`jq . .research/${slug}/notes/hooks.json 2>/dev/null`, `grep -n 'rm\\|mv' .research/${slug}/notes/hooks.json`, `cp .research/${slug}/notes/hooks.json /tmp/h.json`, `jq .reviews .research/${slug}/notes/hooks.json > /tmp/r.json`, `node -e "JSON.parse(require('fs').readFileSync('.research/${slug}/notes/hooks.json')).reviews.map(r=>r.agent)"`,
  `grep -c "a > .research/${slug}/notes/hooks.json" notes.md`, `cp .research/${slug}/notes/hooks.json /tmp/`]) {
  r = run('pretool.mjs', ['--harness=claude'], { hook_event_name: 'PreToolUse', cwd: repo, tool_name: 'Bash', tool_input: { command: cmd }, agent_type: 'researcher', agent_id: 'r1' });
  ok(`hooks.json 을 읽기만 하는 명령은 허용한다: ${cmd.slice(0, 30)}`, r.out?.hookSpecificOutput?.permissionDecision === 'allow', JSON.stringify(r.out));
}

// 연구 역할은 셸로 발행하지 않는다(발행은 ship.mjs 가 node 의 자식으로 한다). 읽는 명령은 그대로 된다. 두 harness 의 입력 모양으로 본다.
{
  const PUBLISH = ['git push -u origin HEAD', 'git commit -m x', `git -C ${repo} commit -am x`, 'cd research && git push', "bash -lc 'git push origin main'",
    'gh pr create --title x --body y', 'gh pr merge 3 --squash', 'gh pr comment 3 -b x', 'gh repo create a/b --public', 'gh release create v1',
    'gh issue comment 1 -b x', 'gh api -X POST repos/a/b/issues', 'gh api --method=PATCH repos/a/b', 'gh api repos/a/b/issues -f title=x',
    "gh api graphql -f query='mutation { addStar(input: {starrableId: \"x\"}) { clientMutationId } }'"];
  const READ = ['git show HEAD:README.md', 'git log --oneline -3', 'git ls-tree -r HEAD', `git -C ${repo} log -1`, 'git tag -l', 'git clone --depth 1 https://github.com/a/b /tmp/b',
    'git fetch origin main', 'gh pr view 3', 'gh issue list', 'gh api repos/a/b', 'gh api -X GET search/code -f q=x', "gh api graphql -f query='{ viewer { login } }'",
    'gh search repos foo', 'node scripts/ship.mjs research/2026-01-01-test-doc', 'node scripts/begin.mjs --harness=codex', "grep -rn 'git push' docs"];
  const shapes = {
    claude: (cmd, agent = 'researcher') => run('pretool.mjs', ['--harness=claude'], { hook_event_name: 'PreToolUse', cwd: repo, tool_name: 'Bash', tool_input: { command: cmd }, agent_type: agent, agent_id: 'r1' }),
    codex: (cmd) => run('pretool.mjs', ['--harness=codex', '--role=researcher'], { hook_event_name: 'PreToolUse', cwd: repo, tool_name: 'Bash', tool_input: { command: cmd }, session_id: 'P', turn_id: 't', tool_use_id: 'u' }),
  };
  const denied = (r) => r.out?.hookSpecificOutput?.permissionDecision === 'deny';
  for (const [h, call] of Object.entries(shapes)) {
    for (const cmd of PUBLISH) { r = call(cmd); ok(`${h}: 연구 역할의 발행 명령은 막는다: ${cmd}`, denied(r) && /ship\.mjs research\/<slug>/.test(r.out.hookSpecificOutput.permissionDecisionReason), JSON.stringify(r.out)); }
    for (const cmd of READ) { r = call(cmd); ok(`${h}: 연구 역할의 읽기 명령은 막지 않는다: ${cmd}`, r.status === 0 && !denied(r), JSON.stringify(r.out)); }
  }
  r = run('pretool.mjs', ['--harness=codex', '--role=researcher'], { hook_event_name: 'PreToolUse', cwd: repo, tool_name: 'Bash', tool_input: { command: ['bash', '-lc', 'git push origin HEAD'] }, session_id: 'P' });
  ok('codex: 명령이 배열로 와도 발행은 막는다', denied(r), JSON.stringify(r.out));
  r = shapes.claude('gh pr create --fill', 'lens-reader');
  ok('lens 의 발행 명령도 막는다', denied(r), JSON.stringify(r.out));
  r = run('pretool.mjs', ['--harness=claude'], { hook_event_name: 'PreToolUse', cwd: repo, session_id: 'owner', tool_name: 'Bash', tool_input: { command: 'git push' } });
  ok('소유자 세션의 git push 는 정하지 않고 넘긴다', r.status === 0 && !r.out?.hookSpecificOutput, JSON.stringify(r.out));
}

// lens 가 읽는 동안의 창: 고치는 것은 막지 않고, 보호 파일이 바뀌면 그 뒤에 한 번 알린다. 창이 없으면 아무것도 하지 않는다
{
  rmSync(join(repo, '.research', slug, 'notes', 'hooks.json'), { force: true });
  rmSync(join(repo, '.research', 'lens-window.json'), { force: true });
  writeFileSync(join(repo, '.research', 'active.json'), JSON.stringify({ runId: 'RW', harness: 'claude', state: 'running', startedAt: new Date().toISOString() }));
  const P = { hook_event_name: 'PreToolUse', cwd: repo, agent_type: 'researcher', agent_id: 'r1', session_id: 's1' };
  const post = (cmd) => run('window.mjs', ['--harness=claude'], { hook_event_name: 'PostToolUse', cwd: repo, tool_name: 'Bash', tool_input: { command: cmd } });
  ok('창이 없으면 window.mjs 는 아무 말도 하지 않는다', JSON.stringify(post('ls').out) === '{}', JSON.stringify(post('ls')));
  writeFileSync(join(repo, 'research', slug, 'meta.json'), '{"title":"t","seq":3}');
  for (const [type, tu, id] of [['lens-numbers', 'wt1', 'n9'], ['lens-reader', 'wt2', 'r9']]) {
    run('pretool.mjs', ['--harness=claude'], { ...P, tool_name: 'Agent', tool_use_id: tu, tool_input: { subagent_type: type, prompt: 'x', run_in_background: true } });
    run('review.mjs', ['--harness=claude', '--event=PostToolUse'], { hook_event_name: 'PostToolUse', cwd: repo, tool_name: 'Agent', tool_use_id: tu, tool_input: { subagent_type: type }, tool_response: { status: 'async_launched', agentId: id }, agent_type: 'researcher' });
  }
  ok('lens 를 띄우면 창이 열린다', existsSync(join(repo, '.research', 'lens-window.json')));
  r = run('pretool.mjs', ['--harness=claude'], { ...P, tool_name: 'Write', tool_input: { file_path: join(repo, 'research', slug, 'index.html'), content: 'x' } });
  ok('창이 열린 동안에도 편집 도구로 문서를 고칠 수 있다', r.out?.hookSpecificOutput?.permissionDecision === 'allow', JSON.stringify(r.out));
  r = run('pretool.mjs', ['--harness=codex', '--role=researcher'], { hook_event_name: 'PreToolUse', cwd: repo, tool_name: 'apply_patch', tool_input: { command: `*** Begin Patch\n*** Update File: .research/${slug}/evidence.jsonl\n@@\n*** End Patch` }, session_id: 'P' });
  ok('창이 열린 동안에도 apply_patch 로 원장을 고칠 수 있다', r.status === 0 && r.out?.hookSpecificOutput?.permissionDecision !== 'deny', JSON.stringify(r.out));
  r = run('pretool.mjs', ['--harness=claude'], { ...P, tool_name: 'Write', tool_input: { file_path: `.research/${slug}/notes/hooks.json/.`, content: '{}' } });
  ok('정규형으로 보면 hooks.json 인 경로도 막는다', r.out?.hookSpecificOutput?.permissionDecision === 'deny' && /hooks\.json/.test(r.out.hookSpecificOutput.permissionDecisionReason), JSON.stringify(r.out));
  ok('셸로 아무것도 바꾸지 않았으면 알리지 않는다', JSON.stringify(post('ls').out) === '{}');
  writeFileSync(join(repo, 'research', slug, 'meta.json'), '{"title":"t","seq":7}');
  ok('ship 이 고쳐 쓰는 meta.json 의 seq 만 바뀌면 창도 변경으로 보지 않는다', JSON.stringify(post('node scripts/build-index.mjs').out) === '{}' && !(hooksJson().protectedChanges || []).length, JSON.stringify(hooksJson().protectedChanges));
  writeFileSync(join(repo, 'research', slug, 'index.html'), '<html>changed while lenses read</html>');
  const w1 = post('python3 build.py');
  ok('셸로 문서가 바뀌면 바뀐 파일을 알린다', (w1.out?.hookSpecificOutput?.additionalContext || '').includes('index.html'), JSON.stringify(w1.out));
  ok('같은 변경은 다시 알리지 않는다', JSON.stringify(post('python3 build.py').out) === '{}');
  writeFileSync(join(repo, 'research', slug, 'meta.json'), '{"edited":true}');
  // 편집 도구 뒤의 알림은 등록된 matcher 를 거쳐야 실제로 돈다. settings.json 과 Codex profile 의 matcher 로 부른다
  const claudePost = JSON.parse(readFileSync(join(ROOT, '.claude', 'settings.json'), 'utf8')).hooks.PostToolUse;
  const viaClaude = (tool, input) => claudePost.filter((h) => new RegExp(`^(?:${h.matcher})$`).test(tool) && /window\.mjs/.test(h.hooks[0].command)).map((h) =>
    spawnSync('sh', ['-c', h.hooks[0].command], { input: JSON.stringify({ hook_event_name: 'PostToolUse', cwd: repo, tool_name: tool, tool_input: input }), encoding: 'utf8', cwd: repo, env: { ...process.env, CLAUDE_PROJECT_DIR: repo } }));
  const w2 = viaClaude('Write', { file_path: join(repo, 'research', slug, 'meta.json') });
  ok('편집 도구로 바뀐 것도 등록된 matcher 를 거쳐 알린다', w2.length === 1 && w2[0].stdout.includes('meta.json'), JSON.stringify(w2.map((x) => x.stdout + x.stderr)));
  ok('Claude 의 다른 편집 도구도 창 알림 matcher 에 든다', ['Edit', 'MultiEdit', 'NotebookEdit', 'Bash'].every((t) => claudePost.some((h) => new RegExp(`^(?:${h.matcher})$`).test(t) && /window\.mjs/.test(h.hooks[0].command))));
  { const toml = readFileSync(join(ROOT, 'harness', 'codex', 'research.config.toml'), 'utf8');
    const m = toml.match(/\[\[hooks\.PostToolUse\]\]\s*matcher = "([^"]+)"\s*\[\[hooks\.PostToolUse\.hooks\]\]\s*type = "command"\s*command = "([^"]*window\.mjs[^"]*)"/);
    ok('Codex 의 apply_patch 와 셸도 창 알림 matcher 에 든다', !!m && ['apply_patch', 'Bash'].every((t) => new RegExp(m[1]).test(t)), m?.[1]); }
  ok('창에서 본 변경을 run 기록에 남긴다', (hooksJson().protectedChanges || []).some((c) => c.runId === 'RW' && c.files.some((f) => f.endsWith('meta.json'))), JSON.stringify(hooksJson().protectedChanges));
  run('review.mjs', ['--harness=claude'], { hook_event_name: 'SubagentStop', cwd: repo, agent_type: 'lens-numbers', agent_id: 'n9' });
  ok('lens 하나가 끝나도 창은 남는다', existsSync(join(repo, '.research', 'lens-window.json')));
  run('review.mjs', ['--harness=claude'], { hook_event_name: 'SubagentStop', cwd: repo, agent_type: 'lens-reader', agent_id: 'r9' });
  ok('두 검토 호출이 모두 끝나면 창이 닫힌다', !existsSync(join(repo, '.research', 'lens-window.json')));
  for (const i of [1, 2, 3]) run('pretool.mjs', ['--harness=claude'], { ...P, tool_name: 'Agent', tool_input: { subagent_type: 'recheck', prompt: 'x', run_in_background: false } });
  r = run('pretool.mjs', ['--harness=claude'], { ...P, tool_name: 'Agent', tool_input: { subagent_type: 'recheck', prompt: 'x', run_in_background: false } });
  ok('네 번째 recheck 는 막는다', r.out?.hookSpecificOutput?.permissionDecision === 'deny', JSON.stringify(r.out));
  { const n = (hooksJson().reviews || []).length;
    r = run('pretool.mjs', ['--harness=claude'], { ...P, tool_name: 'Agent', tool_input: { subagent_type: 'lens-reader', prompt: 'x' } });
    ok('검토 역할을 background 로 띄워도 막지 않고 시작을 남긴다', r.out?.hookSpecificOutput?.permissionDecision === 'allow' && (hooksJson().reviews || []).length === n + 1, JSON.stringify(r.out)); }
  r = run('pretool.mjs', ['--harness=claude'], { ...P, tool_name: 'SendMessage', tool_input: { to: 'af0da6ab', message: 'continue' } });
  ok('researcher 의 SendMessage 는 막지 않는다', r.out?.hookSpecificOutput?.permissionDecision === 'allow', JSON.stringify(r.out));
  r = run('pretool.mjs', ['--harness=claude'], { hook_event_name: 'PreToolUse', cwd: repo, session_id: 'owner', tool_name: 'SendMessage', tool_input: { to: 'x', message: 'y' } });
  ok('소유자 세션의 SendMessage 는 막지 않는다', !r.out?.hookSpecificOutput, JSON.stringify(r.out));
  writeFileSync(join(repo, 'research', slug, 'index.html'), '<html>v1</html>');
  writeFileSync(join(repo, 'research', slug, 'meta.json'), '{}');
  rmSync(join(repo, '.research', 'lens-window.json'), { force: true });
  rmSync(join(repo, '.research', 'active.json'));
}

// 검토의 actor, SendMessage 로 다시 부른 검토, lens 가 읽는 동안의 변경 기록(2026-12-09 독립 검토). 막지 않고, ship 판정이 증거를 고른다.
// 창 알림은 .claude/settings.json 에 등록된 PostToolUse matcher 를 거쳐 부른다.
{
  rmSync(join(repo, '.research', slug, 'notes', 'hooks.json'), { force: true });
  rmSync(join(repo, '.research', 'lens-window.json'), { force: true });
  writeFileSync(join(repo, '.research', 'active.json'), JSON.stringify({ runId: 'RS', harness: 'claude', state: 'running', startedAt: new Date().toISOString() }));
  const P = { hook_event_name: 'PreToolUse', cwd: repo, agent_type: 'researcher', agent_id: 'r1', session_id: 's1' };
  const settings = JSON.parse(readFileSync(join(ROOT, '.claude', 'settings.json'), 'utf8'));
  const postVia = (tool, input) => settings.hooks.PostToolUse.filter((h) => new RegExp(`^(?:${h.matcher})$`).test(tool)).map((h) =>
    spawnSync('sh', ['-c', h.hooks[0].command], { input: JSON.stringify({ hook_event_name: 'PostToolUse', cwd: repo, tool_name: tool, ...input, agent_type: 'researcher' }), encoding: 'utf8', cwd: repo, env: { ...process.env, CLAUDE_PROJECT_DIR: repo, CODEX_HOME: join(tmp, 'codex-home') } }));
  const spawnRev = (type, tu, id) => {
    const r = run('pretool.mjs', ['--harness=claude'], { ...P, tool_name: 'Agent', tool_use_id: tu, tool_input: { subagent_type: type, prompt: 'x', run_in_background: false } });
    if (id) postVia('Agent', { tool_use_id: tu, tool_input: { subagent_type: type }, tool_response: { status: 'completed', agentId: id } });
    return r;
  };
  const stop = (type, id) => run('review.mjs', ['--harness=claude'], { hook_event_name: 'SubagentStop', cwd: repo, agent_type: type, agent_id: id });
  const revs = () => (hooksJson().reviews || []).filter((x) => x.runId === 'RS');
  spawnRev('lens-numbers', 'tu1', 'n1'); spawnRev('lens-reader', 'tu2', 'l1');
  ok('Agent 호출이 돌려준 agentId 를 그 호출의 시작에 actor 로 붙인다', revs().filter((x) => x.event === 'start').map((x) => x.actor).join() === 'n1,l1', JSON.stringify(revs()));
  writeFileSync(join(repo, 'research', slug, 'index.html'), '<html>edited while lenses read</html>');
  postVia('Write', { tool_input: { file_path: join(repo, 'research', slug, 'index.html') } });
  writeFileSync(join(repo, 'research', slug, 'index.html'), '<html>v1</html>');
  postVia('Write', { tool_input: { file_path: join(repo, 'research', slug, 'index.html') } });
  { const ch = hooksJson().protectedChanges || [];
    ok('등록된 matcher 로 편집 뒤 창 변경이 그때 열린 호출마다 남는다(되돌린 것도 남는다)', ch.length === 4 && ch.every((c) => c.runId === 'RS' && c.files.includes(`research/${slug}/index.html`))
      && [['lens-numbers', 'n1'], ['lens-reader', 'l1']].every(([role, actor]) => ch.filter((c) => c.role === role && c.actor === actor).length === 2), JSON.stringify(ch)); }
  stop('lens-numbers', 'n1'); stop('lens-reader', 'l1'); stop('lens-numbers', 'n1');
  ok('handback 으로 온 같은 완료는 하나로 친다', revs().filter((x) => x.event === 'done' && x.actor === 'n1').length === 1, JSON.stringify(revs()));
  const judge = () => verdict({ reviews: hooksJson().reviews, docSha: createHash('sha256').update(readFileSync(join(repo, 'research', slug, 'index.html'))).digest('hex'),
    pSha: protectedSha(repo, slug), changes: hooksJson().protectedChanges, harness: 'claude', runId: 'RS' });
  draft('hook 기록으로도: 고쳤다가 되돌린 변경은 다시 읽기 전까지 draft', judge(), '바뀐 기록');
  let n = revs().length;
  let r = run('pretool.mjs', ['--harness=claude'], { ...P, tool_name: 'SendMessage', tool_input: { to: 'n1', message: 'read chapter 3 again' } });
  ok('끝난 검토를 SendMessage 로 다시 불러도 막지 않고, 검토 시작으로 남기지도 않는다', r.out?.hookSpecificOutput?.permissionDecision === 'allow' && revs().length === n, JSON.stringify(revs().slice(n)));
  spawnRev('recheck', 'tu3', 'k1'); stop('recheck', 'k1');
  ok('hook 기록으로도: 두 lens 가 끝난 뒤 새로 띄운 recheck 가 지금 판본을 읽으면 정상', judge().reasons.length === 0, why(judge()));
  writeFileSync(join(repo, 'research', slug, 'index.html'), '<html>v2</html>');
  run('pretool.mjs', ['--harness=claude'], { ...P, tool_name: 'SendMessage', tool_input: { to: 'k1', message: 'read v2' } });
  stop('recheck', 'k1');
  draft('hook 기록으로도: 끝난 recheck 를 다시 불러 받은 완료는 v2 를 읽은 증거가 아니다', judge(), '지금과 다른데');
  spawnRev('recheck', 'tu4', 'k2'); stop('recheck', 'k2');
  ok('새로 띄운 recheck 의 완료는 증거가 된다', judge().reasons.length === 0, why(judge()));
  spawnRev('recheck', 'tu5', 'k3');
  r = spawnRev('recheck', 'tu6', 'k4');
  ok('SendMessage 는 상한 셈에 들지 않고, 네 번째로 새로 띄우는 recheck 는 막는다', r.out?.hookSpecificOutput?.permissionDecision === 'deny'
    && revs().filter((x) => x.agent === 'recheck' && x.event === 'start').length === 3, JSON.stringify(r.out));
  rmSync(join(repo, '.research', 'lens-window.json'), { force: true });
  rmSync(join(repo, '.research', 'active.json'));
}

// 창은 열린 검토 호출의 집합이다(2026-12-09 독립 검토 3회차). 변경은 호출마다 그 호출이 본 직전 해시로 남기고, 호출은 자기 완료에서만 닫힌다
{
  rmSync(join(repo, '.research', slug, 'notes', 'hooks.json'), { force: true });
  rmSync(join(repo, '.research', 'lens-window.json'), { force: true });
  writeFileSync(join(repo, '.research', 'active.json'), JSON.stringify({ runId: 'RX', harness: 'claude', state: 'running', startedAt: new Date().toISOString() }));
  const P = { hook_event_name: 'PreToolUse', cwd: repo, agent_type: 'researcher', agent_id: 'r1', session_id: 's1' };
  const html = join(repo, 'research', slug, 'index.html');
  const v1 = readFileSync(html, 'utf8');
  const spawnBg = (type, tu, id) => {
    run('pretool.mjs', ['--harness=claude'], { ...P, tool_name: 'Agent', tool_use_id: tu, tool_input: { subagent_type: type, prompt: 'x', run_in_background: true } });
    run('review.mjs', ['--harness=claude', '--event=PostToolUse'], { hook_event_name: 'PostToolUse', cwd: repo, tool_name: 'Agent', tool_use_id: tu, tool_input: { subagent_type: type }, tool_response: { status: 'async_launched', agentId: id }, agent_type: 'researcher' });
  };
  const stop = (type, id) => run('review.mjs', ['--harness=claude'], { hook_event_name: 'SubagentStop', cwd: repo, agent_type: type, agent_id: id });
  const post = () => run('window.mjs', ['--harness=claude'], { hook_event_name: 'PostToolUse', cwd: repo, tool_name: 'Bash', tool_input: { command: 'build' } });
  const flip = () => { writeFileSync(html, '<html>tmp</html>'); post(); writeFileSync(html, v1); post(); };
  const judge = () => verdict({ reviews: hooksJson().reviews, docSha: createHash('sha256').update(readFileSync(html)).digest('hex'),
    pSha: protectedSha(repo, slug), changes: hooksJson().protectedChanges, harness: 'claude', runId: 'RX' });
  const callsNow = () => { try { return JSON.parse(readFileSync(join(repo, '.research', 'lens-window.json'), 'utf8')).calls.map((c) => c.actor); } catch { return []; } };
  spawnBg('lens-numbers', 'x1', 'n1');
  flip();
  spawnBg('lens-reader', 'x2', 'l1');
  stop('lens-numbers', 'n1');
  flip();
  ok('같은 파일을 다른 lens 가 읽는 동안 다시 고쳤다 되돌려도 그 lens 의 기록에 남는다', (hooksJson().protectedChanges || []).filter((c) => c.actor === 'l1').length === 2, JSON.stringify(hooksJson().protectedChanges));
  stop('lens-reader', 'l1');
  spawnBg('lens-numbers', 'x3', 'n2'); stop('lens-numbers', 'n2');
  draft('숫자 lens 만 다시 돌리면 독자 lens 가 놓친 변경은 해소되지 않는다', judge(), '바뀐 기록');
  spawnBg('lens-reader', 'x4', 'l2'); stop('lens-reader', 'l2');
  ok('두 lens 가 각자 다시 지금 판본을 읽으면 정상', judge().reasons.length === 0, why(judge()));
  // 앞선 호출의 늦은 완료가 새 호출의 창을 닫지 않는다
  spawnBg('recheck', 'x5', 'k1'); stop('recheck', 'k1');
  spawnBg('recheck', 'x6', 'k2');
  stop('recheck', 'k1');
  ok('앞선 recheck 의 늦은 완료는 새 recheck 의 창을 닫지 않는다', JSON.stringify(callsNow()) === '["k2"]', JSON.stringify(callsNow()));
  flip();
  ok('그래서 새 recheck 가 읽는 동안의 변경이 남는다', (hooksJson().protectedChanges || []).some((c) => c.actor === 'k2'), JSON.stringify(hooksJson().protectedChanges));
  stop('recheck', 'k2');
  ok('그 호출의 완료에서 창이 닫힌다', !callsNow().length);
  // foreground 는 완료가 PostToolUse 보다 먼저 온다. 그래도 창이 남지 않는다
  rmSync(join(repo, '.research', slug, 'notes', 'hooks.json'), { force: true });
  run('pretool.mjs', ['--harness=claude'], { ...P, tool_name: 'Agent', tool_use_id: 'x7', tool_input: { subagent_type: 'lens-numbers', prompt: 'x' } });
  stop('lens-numbers', 'n7');
  run('review.mjs', ['--harness=claude', '--event=PostToolUse'], { hook_event_name: 'PostToolUse', cwd: repo, tool_name: 'Agent', tool_use_id: 'x7', tool_input: { subagent_type: 'lens-numbers' }, tool_response: { status: 'completed', agentId: 'n7' }, agent_type: 'researcher' });
  ok('foreground 검토는 완료가 먼저 와도 창이 닫힌다', !callsNow().length, JSON.stringify(callsNow()));
  // background: PostToolUse 가 완료를 확인한 직후에 SubagentStop 이 와도 창이 남지 않는다. 이름을 먼저 붙이고 그다음 완료를 본다
  { const docs = await import(join(repo, 'scripts', 'hooks', 'docs.mjs'));
    run('pretool.mjs', ['--harness=claude'], { ...P, tool_name: 'Agent', tool_use_id: 'x8', tool_input: { subagent_type: 'lens-reader', prompt: 'x', run_in_background: true } });
    docs.settleCall(repo, 'x8', 'l8', () => { stop('lens-reader', 'l8'); return false; });
    ok('완료 확인 직후 도착한 SubagentStop 도 그 호출을 닫는다', !callsNow().length, JSON.stringify(callsNow()));
    run('pretool.mjs', ['--harness=claude'], { ...P, tool_name: 'Agent', tool_use_id: 'x9', tool_input: { subagent_type: 'lens-reader', prompt: 'x', run_in_background: true } });
    run('review.mjs', ['--harness=claude', '--event=PostToolUse'], { hook_event_name: 'PostToolUse', cwd: repo, tool_name: 'Agent', tool_use_id: 'x9', tool_input: { subagent_type: 'lens-reader' }, tool_response: { status: 'async_launched', agentId: 'l9' }, agent_type: 'researcher' });
    ok('PostToolUse 뒤 SubagentStop 이 오는 보통 순서에서는 완료 때 닫힌다', JSON.stringify(callsNow()) === '["l9"]' && (stop('lens-reader', 'l9'), !callsNow().length), JSON.stringify(callsNow())); }
  // 창은 시간으로 만료되지 않는다. 46분째 읽는 검토가 보는 동안의 변경도 남는다
  { const w = join(repo, '.research', 'lens-window.json');
    rmSync(join(repo, '.research', slug, 'notes', 'hooks.json'), { force: true });
    spawnBg('lens-numbers', 'x10', 'n10');
    const cur = JSON.parse(readFileSync(w, 'utf8'));
    cur.calls.find((c) => c.actor === 'n10').opened = new Date(Date.now() - 46 * 60e3).toISOString();
    writeFileSync(w, JSON.stringify(cur));
    flip();
    ok('46분 넘게 읽는 검토의 창도 열려 있고 그동안의 변경이 남는다', (hooksJson().protectedChanges || []).filter((c) => c.actor === 'n10').length === 2, JSON.stringify(hooksJson().protectedChanges));
    stop('lens-numbers', 'n10'); }
  rmSync(join(repo, '.research', 'lens-window.json'), { force: true });
  rmSync(join(repo, '.research', 'active.json'));
}

// 모델 관찰(2026-12-09): researcher 가 띄우는 agent 의 model 입력을 저자의 전환으로 읽지 않는다. 막는 것은 저자 자신의
// 모델이 바뀐 경우뿐이고, 그렇게 멈출 때 게이트는 고치라고 하지 않는다
{
  rmSync(join(repo, '.research', slug, 'notes', 'hooks.json'), { force: true });
  writeFileSync(join(repo, '.research', 'active.json'), JSON.stringify({ runId: 'RM', harness: 'claude', state: 'running', startedAt: new Date().toISOString() }));
  const tr = join(tmp, 'researcher.jsonl');
  const A = (model, content = []) => JSON.stringify({ type: 'assistant', effort: 'high', message: { model, role: 'assistant', content } });
  const spawnSonnet = [{ type: 'tool_use', name: 'Agent', input: { subagent_type: 'general-purpose', model: 'sonnet', run_in_background: true } }];
  // Claude Code 2.1.340 이 남기는 요청 사본 줄: "assistant" 와 Agent 입력의 "model":"sonnet" 이 함께 있다
  const blob = JSON.stringify({ type: 'api-request-blob', message: { role: 'assistant', content: spawnSonnet } });
  writeFileSync(tr, [A('claude-opus-5-5'), A('claude-opus-5-5', spawnSonnet), blob, A('<synthetic>')].join('\n') + '\n');
  const P = { hook_event_name: 'PreToolUse', cwd: repo, agent_type: 'researcher', agent_id: 'rm', session_id: 's1', agent_transcript_path: tr };
  const denied = (x, re) => x.out?.hookSpecificOutput?.permissionDecision === 'deny' && re.test(x.out.hookSpecificOutput.permissionDecisionReason);
  r = run('pretool.mjs', ['--harness=claude'], { ...P, tool_name: 'Bash', tool_input: { command: 'ls' } });
  const log = hooksJson().modelLog?.rm || {};
  ok('띄운 agent 의 model 입력을 researcher 의 전환으로 읽지 않는다', r.out?.hookSpecificOutput?.permissionDecision === 'allow' && !(hooksJson().modelSwitches || []).length && JSON.stringify(log.models) === '["claude-opus-5-5"]', JSON.stringify(hooksJson()));
  ok('researcher 의 effort 를 modelLog 에 남긴다', JSON.stringify(log.efforts) === '["high"]', JSON.stringify(log));
  // researcher 가 어떤 agent 를 어떤 model·effort·방식으로 띄우든 막지 않는다. 보조의 모델은 기록에 보이게만 하고 ship 을 막지 않는다
  for (const [name, input] of [['model 을 준 보조', { subagent_type: 'general-purpose', model: 'sonnet' }], ['다른 종류의 agent ', { subagent_type: 'Explore', run_in_background: true }],
    ['effort 를 준 보조', { subagent_type: 'general-purpose', effort: 'low', run_in_background: true }]]) {
    r = run('pretool.mjs', ['--harness=claude'], { ...P, tool_name: 'Agent', tool_input: { prompt: 'x', ...input } });
    ok(`researcher 가 ${name}를 띄우는 것은 막지 않는다`, r.out?.hookSpecificOutput?.permissionDecision === 'allow', JSON.stringify(r.out));
  }
  r = run('pretool.mjs', ['--harness=codex', '--role=researcher'], { hook_event_name: 'PreToolUse', cwd: repo, tool_name: 'collaborationspawn_agent', tool_input: { message: 'x', task_name: 'extract', model: 'gpt-6-luna', reasoning_effort: 'low' }, session_id: 'P' });
  ok('codex researcher 가 model·effort 를 준 보조를 띄우는 것은 막지 않는다', r.status === 0 && JSON.stringify(r.out) === '{}', JSON.stringify(r));
  const post = (input, resp) => run('review.mjs', ['--harness=claude', '--event=PostToolUse'], { hook_event_name: 'PostToolUse', cwd: repo, tool_name: 'Agent', tool_input: input, tool_response: resp, agent_type: 'researcher', agent_id: 'rm', agent_transcript_path: tr });
  post({ subagent_type: 'general-purpose', model: 'sonnet' }, { resolvedModel: 'claude-sonnet-5-5', agentId: 'h1' });
  post({ description: 'x' }, { resolvedModel: 'claude-haiku-5-5', modelsUsed: ['claude-haiku-5-5', 'claude-sonnet-5-5'], agentId: 'h2' });
  post({ subagent_type: 'general-purpose', run_in_background: true }, { status: 'async_launched', agentId: 'h3' });
  { const h = hooksJson();
    ok('보조의 모델은 modelLog 에 남기고 전환으로 세지 않는다', h.modelLog?.h1?.role === 'general-purpose' && JSON.stringify(h.modelLog.h1.models) === '["claude-sonnet-5-5"]'
      && h.modelLog?.h2?.models?.length === 2 && !h.modelLog?.h3 && !(h.modelSwitches || []).length, JSON.stringify(h));
    ok('보조가 다른 모델로 돌아도 ship 은 거부하지 않는다', !verdict({ ...base, reviews: both, modelSwitches: h.modelSwitches || [], modelLog: h.modelLog }).refuse); }
  writeFileSync(tr, [A('claude-opus-5-5'), A('claude-sonnet-5-5')].join('\n') + '\n');
  r = run('pretool.mjs', ['--harness=claude'], { ...P, tool_name: 'Bash', tool_input: { command: 'ls' } });
  ok('researcher 의 응답 모델이 실제로 바뀌면 막는다', denied(r, /바뀌었다/), JSON.stringify(r.out));
  writeFileSync(join(repo, '.gate-fail'), '');
  r = run('gates.mjs', ['--harness=claude'], { hook_event_name: 'SubagentStop', cwd: repo, agent_type: 'researcher', agent_id: 'rm', agent_transcript_path: tr, stop_hook_active: false });
  ok('모델 전환으로 멈춘 run 에는 게이트를 고치라고 하지 않고 결과만 남긴다', r.status === 0 && !r.out?.decision && /바뀌어 멈췄다/.test(r.out?.systemMessage || '') && hooksJson().gates?.results?.['check-doc']?.pass === false, JSON.stringify(r.out));
  // 멈출 때 전환을 다시 보지 못해도(transcript 를 못 읽음) 앞서 남은 기록으로 놓아 준다
  r = run('gates.mjs', ['--harness=claude'], { hook_event_name: 'SubagentStop', cwd: repo, agent_type: 'researcher', agent_id: 'rm', agent_transcript_path: join(tmp, 'gone.jsonl'), stop_hook_active: false });
  ok('멈출 때 전환을 다시 보지 못해도 기록된 전환이면 막지 않는다', r.status === 0 && !r.out?.decision && /바뀌어 멈췄다/.test(r.out?.systemMessage || ''), JSON.stringify(r.out));
  rmSync(join(repo, '.gate-fail'));
  rmSync(join(repo, '.research', 'active.json'));
  rmSync(join(repo, '.research', slug, 'notes', 'hooks.json'), { force: true });
}

// Codex 는 두 lens 의 SubagentStart 를 병렬로 돌린다. 창을 동시에 열어도 두 호출이 모두 남아야 한다
{
  const win = join(repo, '.research', 'lens-window.json');
  const pendingNow = () => { try { return JSON.parse(readFileSync(win, 'utf8')).calls.map((c) => c.role).sort(); } catch { return null; } };
  const both = (spawnOne) => Promise.all(['lens-numbers', 'lens-reader'].map((lens) => new Promise((done) => spawnOne(lens).on('close', done))));
  // 두 프로세스가 같은 순간에 openWindow 를 부르게 시각을 맞춘다. 경합이 드물게 나므로 여러 번 돌린다.
  let raced = 0;
  for (let k = 0; k < 8; k++) {
    rmSync(win, { force: true });
    const at = Date.now() + 400;
    await both((lens) => spawn('node', ['--input-type=module', '-e',
      `import { openCall } from ${JSON.stringify(join(repo, 'scripts', 'hooks', 'docs.mjs'))}; while (Date.now() < ${at}); openCall(${JSON.stringify(repo)}, [${JSON.stringify(slug)}], { role: '${lens}', runId: 'RC', actor: '${lens}' });`], { stdio: 'ignore' }));
    if (JSON.stringify(pendingNow()) === JSON.stringify(['lens-numbers', 'lens-reader'])) raced++;
  }
  ok('같은 순간에 창을 연 두 호출이 모두 창에 남는다', raced === 8, `${raced}/8`);
  rmSync(win, { force: true });
  writeFileSync(join(repo, '.research', 'active.json'), JSON.stringify({ runId: 'RC', harness: 'codex', state: 'running', startedAt: new Date().toISOString() }));
  const hook = (event, lens) => spawn('node', [join(repo, 'scripts', 'hooks', 'review.mjs'), '--harness=codex', '--role=researcher'], { cwd: repo, stdio: ['pipe', 'ignore', 'ignore'], env: { ...process.env, CODEX_HOME: join(tmp, 'codex-home') } })
    .on('spawn', function () { this.stdin.end(JSON.stringify({ hook_event_name: event, cwd: repo, session_id: 'P', agent_id: lens, agent_type: lens, model: 'gpt-6-luna' })); });
  await both((lens) => hook('SubagentStart', lens));
  ok('codex 두 lens 의 SubagentStart 가 함께 돌아도 둘 다 창에 남는다', JSON.stringify(pendingNow()) === JSON.stringify(['lens-numbers', 'lens-reader']), JSON.stringify(pendingNow()));
  await new Promise((done) => hook('SubagentStop', 'lens-numbers').on('close', done));
  ok('한 lens 가 끝나도 다른 lens 가 읽는 동안 창은 열려 있다', JSON.stringify(pendingNow()) === JSON.stringify(['lens-reader']), JSON.stringify(pendingNow()));
  await new Promise((done) => hook('SubagentStop', 'lens-reader').on('close', done));
  ok('두 lens 가 모두 끝나면 창이 사라진다', !existsSync(win));
  rmSync(join(repo, '.research', 'active.json'));
  rmSync(join(repo, '.research', slug, 'notes', 'hooks.json'), { force: true });
}

// Codex: 하나의 profile hook 이 세션 전체에 걸린다. start 는 SubagentStart, done 은 SubagentStop 이 남긴다
rmSync(join(repo, '.research', slug, 'notes', 'hooks.json'), { force: true });
writeFileSync(join(repo, '.research', 'active.json'), JSON.stringify({ runId: 'R2', harness: 'codex', state: 'running', startedAt: new Date().toISOString() }));
r = run('pretool.mjs', ['--harness=codex', '--role=researcher'], { hook_event_name: 'PreToolUse', cwd: repo, tool_name: 'collaborationspawn_agent', tool_input: { agent_type: 'lens-reader', task_name: 'lens_reader', fork_turns: 'none', message: 'Document: research/x' }, session_id: 'P', model: 'gpt-6-luna' });
ok('codex pretool 허용은 빈 객체', r.out && Object.keys(r.out).length === 0, JSON.stringify(r.out));
ok('codex spawn 은 start 를 남기지 않는다(SubagentStart 가 남긴다)', !(hooksJson().reviews || []).length);
r = run('pretool.mjs', ['--harness=codex', '--role=researcher'], { hook_event_name: 'PreToolUse', cwd: repo, tool_name: 'collaborationspawn_agent', tool_input: { agent_type: 'lens-numbers', fork_turns: 'all', message: 'x' }, session_id: 'P', model: 'gpt-6-luna' });
ok('codex lens 를 저자 대화를 물려주며 띄우면 거부한다', r.out?.hookSpecificOutput?.permissionDecision === 'deny', JSON.stringify(r.out));
r = run('review.mjs', ['--harness=codex', '--role=researcher'], { hook_event_name: 'SubagentStart', cwd: repo, session_id: 'P', agent_id: 'C', agent_type: 'lens-reader', model: 'gpt-6-luna' });
ok('codex SubagentStart 는 actor 를 담은 start 를 남긴다', hooksJson().reviews?.at(-1)?.event === 'start' && hooksJson().reviews.at(-1).actor === 'C' && hooksJson().reviews.at(-1).runId === 'R2');
r = run('pretool.mjs', ['--harness=codex', '--role=researcher'], { hook_event_name: 'PreToolUse', cwd: repo, tool_name: 'apply_patch', tool_input: { command: '*** Begin Patch' }, session_id: 'P', agent_id: 'C', agent_type: 'lens-reader', model: 'gpt-6-luna' });
ok('codex lens 의 apply_patch 는 거부한다(등록 인자보다 실제 agent_type)', r.out?.hookSpecificOutput?.permissionDecision === 'deny', JSON.stringify(r.out));
r = run('review.mjs', ['--harness=codex', '--role=researcher'], { hook_event_name: 'SubagentStop', cwd: repo, session_id: 'P', agent_id: 'C', agent_type: 'lens-reader', model: 'gpt-6-luna', stop_hook_active: false });
ok('codex SubagentStop 은 actor 를 담은 done 을 남긴다', hooksJson().reviews?.at(-1)?.event === 'done' && hooksJson().reviews.at(-1).actor === 'C');
rmSync(join(repo, '.research', 'active.json'));

// Codex: 서버가 보고한 모델은 Codex 자신의 SQLite 로그에만 남는다. 이번 run 이 시작한 뒤의 행만 본다
{
  const { DatabaseSync } = await import('node:sqlite');
  mkdirSync(join(tmp, 'codex-home'), { recursive: true });
  const db = new DatabaseSync(join(tmp, 'codex-home', 'logs_2.sqlite'));
  db.exec('CREATE TABLE logs (id INTEGER PRIMARY KEY, ts INTEGER, ts_nanos INTEGER, level TEXT, target TEXT, feedback_log_body TEXT, module_path TEXT, file TEXT, line INTEGER, thread_id TEXT, process_uuid TEXT, estimated_bytes INTEGER)');
  const now = Math.floor(Date.now() / 1000);
  const ins = db.prepare('INSERT INTO logs (ts, level, target, feedback_log_body, thread_id) VALUES (?, ?, ?, ?, ?)');
  ins.run(now - 86400, 'WARN', 'codex_core::session', 'session_loop{model=gpt-6-luna}: server reported model old-run while requested model was gpt-6-luna', 'P');
  ins.run(now, 'INFO', 'codex_core::session', 'session_loop{model=gpt-6-luna}: server reported model gpt-6-luna (matches requested model)', 'P');
  db.close();
  writeFileSync(join(repo, '.research', 'active.json'), JSON.stringify({ harness: 'codex', state: 'running', startedAt: new Date((now - 60) * 1000).toISOString() }));
  rmSync(join(repo, '.research', slug, 'notes', 'hooks.json'), { force: true });
  r = run('pretool.mjs', ['--harness=codex', '--role=researcher'], { hook_event_name: 'PreToolUse', cwd: repo, tool_name: 'Bash', tool_input: { command: 'ls' }, session_id: 'P', model: 'gpt-6-luna' });
  ok('codex 이전 run 의 불일치 행은 보지 않는다', Object.keys(r.out || {}).length === 0 && !(hooksJson().modelSwitches || []).length, JSON.stringify(r.out));
  ok('codex 일치 로그는 matched 로 센다', hooksJson().modelLog?.P?.matched === 1, JSON.stringify(hooksJson().modelLog));
  const db2 = new DatabaseSync(join(tmp, 'codex-home', 'logs_2.sqlite'));
  db2.prepare('INSERT INTO logs (ts, level, target, feedback_log_body, thread_id) VALUES (?, ?, ?, ?, ?)').run(now, 'WARN', 'codex_core::session', 'session_loop{model=gpt-6-luna}: server reported model gpt-5.2 while requested model was gpt-6-luna', 'P');
  db2.close();
  r = run('pretool.mjs', ['--harness=codex', '--role=researcher'], { hook_event_name: 'PreToolUse', cwd: repo, tool_name: 'Bash', tool_input: { command: 'ls' }, session_id: 'P', model: 'gpt-6-luna' });
  ok('codex reroute 로그가 보이면 막고 증거를 남긴다', r.out?.hookSpecificOutput?.permissionDecision === 'deny'
    && (hooksJson().modelSwitches || []).some((m) => m.detectedBy === 'codex-log' && m.to === 'gpt-5.2') && hooksJson().modelLog?.P?.evidence?.length === 1, JSON.stringify(hooksJson()));
  rmSync(join(repo, '.research', 'active.json'));
}

// Claude 의 hook 은 .claude/settings.json 에 있어 소유자 세션(agent_type 없음)에도 걸린다. 연구 체인의 일만 정한다.
{
  const O = { hook_event_name: 'PreToolUse', cwd: repo, session_id: 'owner' };
  r = run('pretool.mjs', ['--harness=claude'], { ...O, tool_name: 'Write', tool_input: { file_path: join(repo, 'research', slug, 'index.html'), content: 'x' } });
  ok('소유자 세션의 편집은 정하지 않고 넘긴다', r.status === 0 && !r.out?.hookSpecificOutput, JSON.stringify(r.out));
  r = run('pretool.mjs', ['--harness=claude'], { ...O, tool_name: 'Edit', tool_input: { file_path: join(repo, 'scripts', 'hooks', 'pretool.mjs'), old_string: 'a', new_string: "deny('notes/hooks.json 은 기록이다')" } });
  ok('검증 기록의 이름을 담은 코드를 고치는 것은 막지 않는다', !r.out?.hookSpecificOutput, JSON.stringify(r.out));
  r = run('pretool.mjs', ['--harness=claude'], { ...O, tool_name: 'Write', tool_input: { file_path: join(repo, '.research', slug, 'notes', 'hooks.json'), content: '{}' } });
  ok('누구든 검증 기록 파일을 편집 도구로 쓰면 막는다', r.out?.hookSpecificOutput?.permissionDecision === 'deny', JSON.stringify(r.out));
  const n = (hooksJson().reviews || []).length;
  r = run('pretool.mjs', ['--harness=claude'], { ...O, tool_name: 'Agent', tool_input: { subagent_type: 'lens-reader', prompt: 'x' } });
  ok('소유자가 띄운 lens 는 start 를 남기지 않는다', !r.out?.hookSpecificOutput && (hooksJson().reviews || []).length === n, JSON.stringify(r.out));
  const gates0 = JSON.stringify(hooksJson().gates || null);
  r = run('gates.mjs', ['--harness=claude'], { hook_event_name: 'SubagentStop', cwd: repo, agent_type: 'lens-reader', agent_id: 'x1' });
  ok('researcher 가 아닌 행위자의 Stop 에는 게이트를 돌리지 않는다', r.status === 0 && !r.out?.decision && JSON.stringify(hooksJson().gates || null) === gates0, JSON.stringify(r.out));
  // ship 뒤 이어 받은 수정: 문서가 ship 때와 다르면 끝나지 못한다. 앞 시험의 전환 기록이 남으면 gates 가 놓아 주므로 지운다
  rmSync(join(repo, '.research', slug, 'notes', 'hooks.json'), { force: true });
  writeFileSync(join(repo, '.research', 'active.json'), JSON.stringify({ runId: 'R9', harness: 'claude', state: 'shipped' }));
  writeFileSync(join(repo, '.research', slug, 'run.json'), JSON.stringify({ ship: { docSha: 'old' } }));
  r = run('gates.mjs', ['--harness=claude'], { hook_event_name: 'SubagentStop', cwd: repo, agent_type: 'researcher', agent_id: 'R', stop_hook_active: false });
  ok('ship 뒤 문서가 바뀐 채 끝나려 하면 막는다', r.out?.decision === 'block' && /마지막 ship 뒤에 바뀌었다/.test(r.out.reason), JSON.stringify(r.out));
  const cur = createHash('sha256').update(readFileSync(join(repo, 'research', slug, 'index.html'))).digest('hex');
  writeFileSync(join(repo, '.research', slug, 'run.json'), JSON.stringify({ ship: { docSha: cur } }));
  r = run('gates.mjs', ['--harness=claude'], { hook_event_name: 'SubagentStop', cwd: repo, agent_type: 'researcher', agent_id: 'R', stop_hook_active: false });
  ok('ship 한 판 그대로면 끝난다', r.status === 0 && !r.out?.decision, JSON.stringify(r.out));
  rmSync(join(repo, '.research', 'active.json')); rmSync(join(repo, '.research', slug, 'run.json'));
}

// 실측 payload 가 있으면 정규화가 깨지지 않는지 본다
for (const h of ['codex']) {
  const dir = join(ROOT, 'scripts', 'test', 'fixtures', h);
  for (const f of existsSync(dir) ? readdirSync(dir).filter((n) => n.endsWith('.json')) : []) {
    const input = JSON.parse(readFileSync(join(dir, f), 'utf8'));
    const res = spawnSync('node', ['-e', `import('${join(ROOT, 'scripts', 'hooks', 'io.mjs')}').then(m=>console.log(JSON.stringify(m.readEvent())))`, '--', `--harness=${h}`], { input: JSON.stringify(input), encoding: 'utf8' });
    let ev = null; try { ev = JSON.parse(res.stdout); } catch {}
    ok(`fixture ${h}/${f} 정규화`, ev && ev.harness === h && (ev.actor || ev.session), res.stderr);
    if (/spawn/.test(f)) ok(`fixture ${h}/${f} 의 띄운 역할`, ['lens-numbers', 'lens-reader', 'recheck', 'researcher'].includes(ev?.spawned), JSON.stringify(ev?.spawned));
  }
}

rmSync(tmp, { recursive: true, force: true });
console.log(`${pass}개 통과, ${fail}개 실패`);
process.exit(fail ? 1 : 0);
