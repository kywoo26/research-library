#!/usr/bin/env node
// researcher 가 끝날 때의 hook. 손대고 있는 문서가 있으면 게이트를 돌려 notes/hooks.json 에 남기고, 막히면 끝나지 못하게 한다.
// 게이트 결과가 에이전트의 "통과했다"가 아니라 스크립트가 본 사실이 되게 하려는 것이다.
// 같은 실패로 한 번 더 멈추려 하면 놓아 주고 실패를 그대로 알린다. 고칠 수 없는 실패에 세션이 맴돌지 않게.
//   claude: .claude/settings.json 의 SubagentStop(matcher = researcher)   codex: 연구 profile 의 Stop(root = researcher)
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { repoRoot, docsInProgress, updateHooks, activeRun, docSha, readHooks } from './docs.mjs';
import { readEvent, block, pass } from './io.mjs';
import { checkModel } from './model.mjs';

const ev = readEvent();
// Claude 는 matcher 가 researcher 만 고르지만, 다른 행위자의 Stop 이 오면 게이트를 돌리지 않는다.
if (ev.harness === 'claude' && ev.agentType !== 'researcher') pass(ev);
const root = repoRoot(ev.cwd);
if (!root) pass(ev);
const slugs = docsInProgress(root);
if (!slugs.length) pass(ev);

// 출력의 끝 8줄. 잘랐으면 잘랐다는 것과 전체를 보는 명령을 앞에 적는다.
const tail = (s, cmd, n = 8) => {
  const lines = (s || '').trim().split('\n');
  return (lines.length > n ? `(출력 ${lines.length}줄 가운데 마지막 ${n}줄. 전체는 ${cmd} 로 본다)\n` : '') + lines.slice(-n).join('\n');
};
// 이 저장소 자체를 출처로 삼은 문서는 check-claims 가 체크아웃을 찾도록 지금 작업 트리를 넘긴다(ship.mjs 와 같다).
const selfRepo = (slug) => {
  const name = spawnSync('git', ['remote', 'get-url', 'origin'], { cwd: root, encoding: 'utf8' }).stdout.trim().replace(/\.git$/, '').split(/[/:]/).slice(-2).join('/');
  let sources = '';
  try { sources = readFileSync(join(root, '.research', slug, 'sources.jsonl'), 'utf8'); } catch {}
  return sources.includes(`"repo": "${name}"`) || sources.includes(`"repo":"${name}"`) ? ['--repo', `${name}=${root}`] : [];
};

const failures = [];
for (const slug of slugs) {
  const doc = `research/${slug}`;
  const claims = join(root, '.research', slug, 'claims.jsonl');
  const hasClaims = existsSync(claims) && readFileSync(claims, 'utf8').split('\n').some((l) => l.trim().startsWith('{'));
  const gates = [['check-doc', ['scripts/check-doc.mjs', doc]], ['check-prose', ['scripts/check-prose.mjs', doc]],
    ...(hasClaims ? [['check-claims', ['.agents/skills/research-verify/scripts/check-claims.mjs', doc, ...selfRepo(slug)]]] : [])];
  const results = {};
  for (const [name, args] of gates) {
    const r = spawnSync('node', args, { cwd: root, encoding: 'utf8' });
    results[name] = { pass: r.status === 0, ...(r.status === 0 ? {} : { tail: tail(r.stdout + r.stderr, `node ${args.join(' ')}`) }) };
    if (r.status !== 0) failures.push(`${slug} ${name}:\n${results[name].tail}`);
  }
  updateHooks(root, slug, (run) => {
    run.gates = { at: new Date().toISOString(), session: ev.session || null, harness: ev.harness, results };
  });
}
// 모델이 저절로 바뀌어 pretool 이 모든 도구를 막는 중이면 게이트를 고칠 수 없고, ship.mjs 도 내보내지 않는다. 결과만 남기고
// 놓아 준다. 지금 다시 보지 못해도(transcript 를 못 읽음, Codex 로그 행이 사라짐) 앞서 남은 기록으로 판단한다. ship 과 같은 기준이다.
const switched = await checkModel(ev, root, slugs)
  || slugs.flatMap((s) => readHooks(root, s).modelSwitches || []).find((m) => m.source === 'auto');
if (switched) pass(ev, `모델이 ${switched.from} 에서 ${switched.to} 로 바뀌어 멈췄다. 게이트 결과는 notes/hooks.json 에 남겼다.${failures.length ? `\n\n${failures.join('\n\n')}` : ''}`);
// 게이트가 통과해도 ship.mjs 를 부르지 않고 끝나면 PR 이 없다. 연구 run 이 열려 있으면 한 번 막는다.
const active = activeRun(root);
// ship 한 뒤 이어 받은 수정: 문서가 마지막 ship 때와 다르면 PR 에 아직 안 올라간 것이다.
if (active?.state === 'shipped') for (const slug of slugs) {
  let shipped = null;
  try { shipped = JSON.parse(readFileSync(join(root, '.research', slug, 'run.json'), 'utf8')).ship?.docSha || null; } catch {}
  if (shipped && docSha(root, slug) !== shipped) failures.push(`${slug} 가 마지막 ship 뒤에 바뀌었다: 바뀐 장을 recheck 에 넘긴 뒤 node scripts/ship.mjs research/${slug} 를 다시 부른다.`);
}
if (active?.state === 'running') failures.push('ship 하지 않았다: run.json 에 commitSubject 와 commitBody 를 쓰고 node scripts/ship.mjs research/<slug> 를 부른다.');
if (!failures.length) pass(ev);

const text = failures.join('\n\n');
const last = join(root, '.research', slugs[0], 'notes', '.gates-last');
const same = existsSync(last) && readFileSync(last, 'utf8') === text;
mkdirSync(join(root, '.research', slugs[0], 'notes'), { recursive: true });
writeFileSync(last, text);
if (ev.stopActive && same) pass(ev, `게이트가 막힌 채로 멈췄다. 같은 실패가 되풀이돼 놓아 주었다.\n${text}`);
block(ev, `아직 끝나지 않았다. 아래를 고치고 ship 까지 이어 간다. 소유자가 정할 것은 needs_owner 에 적고 ship 한다(draft 로 열린다). 권한처럼 소유자만 풀 수 있는 일에 막혔으면 그 내용을 보고에 올리고 멈춘다.\n\n${text}`);
