// ship.mjs 의 판정. 기록(hooks.json)과 지금 문서로 내보낼지, draft 로 열지를 정한다. 부수 효과가 없어 시험할 수 있다.
//   refuse      모델이 저절로 바뀐 것이 관찰됐다. 내보내지 않는다
//   reasons     draft 로 여는 이유. 비면 정상 PR
//   notes       다시 읽기 세 번을 다 쓴 뒤 고쳐 검토가 다시 읽지 못한 것. draft 이유가 아니고 PR 본문에 적는다
//   modelCheck  PR 본문에 적는 모델 확인 상태. draft 를 정하지는 않는다
// 검증 기록이 없으면 정상 PR 로 내보내지 않는다(fail-closed). hook 이 돌지 않았거나 일부만 돈 run 도 여기서 걸린다.
import { LENSES } from './roles.mjs';
import { docFormat, articleChapters, stripCode, decodeEntities } from './doc-format.mjs';

// 이번 run 의 시작·완료 기록을 짝짓는다. 검토 증거는 새로 띄운 검토의 시작과, 같은 actor(Codex 는 SubagentStart 가, Claude 는
// Agent 호출 결과의 agentId 가 준다)의 첫 완료뿐이다. actor 가 열린 시작과 맞지 않는 완료는 버린다. 끝난 검토를 SendMessage 로
// 다시 부른 완료와 handback 의 중복 완료가 여기서 빠진다. actor 가 없는 완료(옛 기록)만 actor 없는 가장 최근 시작과 짝짓는다.
function pairs(rs) {
  const used = new Set(), out = [];
  rs.forEach((d, i) => {
    if (d.event !== 'done') return;
    const before = rs.slice(0, i).map((r, j) => [r, j]).filter(([r, j]) => r.event === 'start' && r.agent === d.agent && !used.has(j));
    const hit = d.actor ? before.find(([r]) => r.actor === d.actor) : before.filter(([r]) => !r.actor).at(-1);
    if (!hit) return;
    used.add(hit[1]);
    out.push({ agent: d.agent, start: hit[0], startAt: hit[1], done: d, doneAt: i });
  });
  return out;
}

// 표현 취향은 남겨도 되지만, 사실은 맞아도 이해를 막는 결함은 출고를 막는다.
export function publicationBlockers(items = []) {
  return items.filter((x) => !x || typeof x !== 'object' || x.meaning !== false
    || (x.impact != null && x.impact !== 'wording'));
}

// 2026-11-08 부터의 문서(purpose report): 소유자 요청의 항목마다 그것을 덮는 장이 문서에 있어야 한다.
// 요청 절반이 빠진 문서가 모든 검사를 통과했다(PR #52·#54·#55). 장은 data-label 로 가리킨다.
export function requestCoverage(run = {}, html = '') {
  const reasons = [];
  if (!String(run.request || '').trim()) reasons.push('run.json 에 소유자 요청 원문(request)이 없다');
  const asks = Array.isArray(run.asks) ? run.asks : [];
  if (!asks.length) { reasons.push('run.json 에 요청 항목(asks)이 없다'); return reasons; }
  // 형식을 먼저 가른다. article 문서(한 단 해설 틀)는 장 라벨이 없고, main 의 직계 장이 가진 h2 의 화면 글자가 곧 라벨이다.
  // board 와 그 전 문서는 장(section.slide)의 data-label 이다. 주석 안의 장은 문서에 없는 장이다
  const labels = docFormat(html) === 'article'
    ? new Set(articleChapters(html).map((c) => c.title).filter(Boolean))
    : new Set([...stripCode(html).matchAll(/<section\b[^>]*class="slide\b[^"]*"[^>]*data-label="([^"]*)"/g)].map((m) => decodeEntities(m[1]).trim()));
  for (const a of asks) {
    const chs = (Array.isArray(a?.chapters) ? a.chapters : []).map((c) => String(c).trim()).filter(Boolean);
    if (!chs.length) reasons.push(`요청 항목 ${a?.id || '?'} 을 덮는 장이 적혀 있지 않다`);
    else if (!chs.some((c) => labels.has(c))) reasons.push(`요청 항목 ${a?.id || '?'} 을 덮는다고 적은 장(${chs.join(', ')})이 문서에 없다`);
  }
  return reasons;
}

// 새 문서를 쓴 run(작성 run)은 계획 검토를 요구한다. 작성 run 은 마지막 ship 의 run 과 따로 run.json 의 planRun 에 둔다.
// 작성 run 이 다시 내보낼 때도, 작성 run 이 계획 검토 없이 나갔으면 뒤의 run 에서도 요구한다. 계획 검토를 거쳐 나간 문서를
// 고치는 run 은 계획을 다시 짜지 않는다. planRun 이 없는 옛 기록은 마지막 ship 의 기록에서 이어받는다.
export function planRun(run = {}) {
  if (run.planRun) return run.planRun;
  if (!run.ship) return null;
  const missing = run.ship.planReviewed === false || (run.ship.draftReasons || []).some((r) => /plan-review/.test(r));
  return { runId: run.ship.runId ?? null, reviewed: !missing };
}
//   report: purpose report 문서인가, onMain: origin/main 에 이미 있는가, plan: planRun(run)
export const needsPlanReview = ({ report, onMain, plan, runId }) =>
  !!report && !onMain && (!plan || plan.runId === runId || plan.reviewed === false);

// docSha 는 지금 문서, pSha 는 지금 보호 집합(문서와 원장, docs.mjs 의 protectedSha). changes 는 lens 가 읽는 동안
// window.mjs 가 본 보호 파일 변경이다. pSha 를 주지 않으면(옛 호출) 문서만 본다.
export function verdict({ reviews = [], modelSwitches = [], docSha, pSha = null, changes = [], harness = null, runId = null, modelLog = {}, needs = [], blocking = [], needPlan = false, coverage = [] }) {
  const reasons = [], stale = [];
  const auto = modelSwitches.filter((m) => m.source === 'auto');
  const refuse = auto.length ? `모델이 저절로 바뀐 채 쓰였다(${auto.map((m) => `${m.from} → ${m.to}`).join(', ')}). 바뀐 모델이 쓴 문서는 내보내지 않는다` : null;

  if (!harness || !runId) reasons.push('begin.mjs 의 기록(.research/active.json)이 없다');
  // 지난 run 의 기록은 세지 않는다.
  const rs = reviews.filter((r) => r.runId && r.runId === runId && (r.event === 'start' || r.event === 'done'));
  const ps = pairs(rs);
  const of = (agent) => ps.filter((p) => p.agent === agent);
  // 지금 판본을 읽었는가: 문서 sha 와, 주어졌으면 보호 집합 sha 가 모두 지금과 같다.
  const current = (x) => x.sha === docSha && (pSha == null || x.psha === pSha);
  // 기록에서 i 번째 뒤에 시작해 지금 판본에서 끝난 recheck 가 있는가. 앞선 recheck 는 뒤에 읽은 판본을 덮지 못한다.
  const rereadAfter = (i) => of('recheck').some((k) => k.startAt > i && current(k.done));
  if (pSha != null && ps.some((p) => p.agent !== 'plan-review' && (!p.start.psha || !p.done.psha))) {
    reasons.push('검토 기록에 원장 판본(psha)이 없어 무엇을 읽었는지 확인할 수 없다');
  }

  for (const lens of LENSES) {
    const mine = of(lens);
    if (!mine.length) { reasons.push(`${lens} 의 시작과 완료가 짝지어진 기록이 없다`); continue; }
    if (!current(mine.at(-1).done) && !rereadAfter(mine.at(-1).doneAt)) stale.push(`${lens} 가 읽은 판본(문서나 원장)이 지금과 다른데, 지금 판본을 recheck 가 끝까지 읽은 기록이 없다`);
  }
  const last = ps.filter((p) => p.agent !== 'plan-review').sort((a, b) => a.doneAt - b.doneAt).at(-1);
  if (last && !current(last.done)) stale.push('마지막 검토가 끝난 뒤 문서나 원장이 바뀌었다');
  // 검토가 읽는 동안 바뀐 것은 양 끝 sha 가 같아도(고쳤다가 되돌림) 그 검토가 보지 못한 판본이 있었다는 뜻이다. 기록은 그때 열려
  // 있던 호출마다 남는다. 바뀐 뒤 같은 역할이 다시 돌아 지금 판본을 읽었거나, 그 호출이 끝난 뒤 시작한 recheck 가 지금 판본을
  // 읽었어야 해소된다. 역할을 적지 않은 옛 기록은 두 lens 모두 읽고 있었다고 본다.
  const t = (x) => Date.parse(x.at);
  const resolved = (c, role) => {
    if (of(role).some((p) => t(p.start) > t(c) && current(p.done))) return true;
    const reading = of(role).find((p) => (c.actor && p.start.actor === c.actor) || (c.toolUseId && p.start.toolUseId === c.toolUseId))
      || of(role).filter((p) => t(p.start) <= t(c)).at(-1);
    return of('recheck').some((k) => k !== reading && t(k.start) > Math.max(t(c), reading ? t(reading.done) : 0) && current(k.done));
  };
  const unseen = changes.filter((c) => c.runId === runId && (c.role ? [c.role] : c.roles?.length ? c.roles : LENSES).some((r) => !resolved(c, r)));
  if (unseen.length) stale.push(`검토가 읽는 동안 ${[...new Set(unseen.flatMap((c) => c.files || []))].join(', ')} 가 바뀐 기록이 있는데, 그 뒤 지금 판본을 끝까지 읽은 검토가 없다`);

  // lens·recheck 가 도는 동안 보호 파일이 바뀌었다: 셸로 쓴 것을 사후에 잡는다(끝까지 남은 변경만 보인다).
  // 역할마다 마지막 짝만 본다. 앞선 라운드가 그랬어도 그 뒤에 다시 돈 검토가 지금 문서를 깨끗이 읽었으면 그것이 기준이다.
  // lens 가 도는 동안 작성자가 바꾼 것은, 그 lens 가 끝난 뒤 시작한 recheck 가 지금 문서를 끝까지 읽었으면 검토된 것으로 본다.
  for (const agent of [...LENSES, 'recheck']) {
    const p = of(agent).at(-1);
    if (!p || !p.start.psha || !p.done.psha || p.start.psha === p.done.psha) continue;
    const coveredLater = agent !== 'recheck' && of('recheck').some((r) => r.startAt > p.doneAt && current(r.done));
    if (!coveredLater) stale.push(`${agent} 가 도는 동안 문서나 원장이 바뀌었다`);
  }

  // 다시 읽기는 세 번까지다. 세 번을 다 쓴 run 은 세 번째가 짚은 것까지 저자가 고치고 나간다(research-verify). 그 수정은
  // 검토가 다시 읽지 못했으므로 draft 이유가 아니라 PR 본문에 밝힌다. 세 번 전이면 다시 읽기를 더 돌릴 수 있었으므로 draft 다.
  const capped = of('recheck').length >= 3;
  const notes = capped ? stale : [];
  if (!capped) reasons.push(...stale);

  // 새 문서는 쓰기 전에 계획 검토를 거친다. 고치는 run 은 계획을 다시 짜지 않으므로 묻지 않는다.
  if (needPlan && !of('plan-review').length) reasons.push('plan-review 의 시작과 완료가 짝지어진 기록이 없다');
  reasons.push(...coverage);
  if (needs.length) reasons.push('사람이 정할 것이 남았다');
  if (blocking.length) reasons.push('사실이나 독자 이해를 막는 미해결 항목이 남았다');

  // 모델 확인은 보조 관찰이다. 모든 행위자에게서 실제 모델을 봤을 때만 "확인함"이라고 적는다.
  const actors = Object.values(modelLog);
  const seen = actors.filter((x) => !x.unavailable && x.matched > 0 && !x.mismatch);
  const lensSeen = LENSES.every((l) => actors.some((x) => x.role === l && !x.unavailable && x.matched > 0));
  const how = harness === 'codex' ? 'Codex 로그의 서버 모델 보고' : 'agent 기록에 남은 응답 모델';
  const modelCheck = auto.length ? '전환 관찰됨'
    : actors.length && seen.length === actors.length && lensSeen ? `관찰된 전환 없음, 행위자 ${seen.length}개 모두 확인(${how})`
      : `확인 못 함: 실제 모델을 본 행위자 ${seen.length}/${actors.length}${lensSeen ? '' : ', lens 일부 없음'}(${how}). 보조 관찰이라 빈 것이 전환이 없었다는 뜻은 아니다`;
  return { refuse, reasons: [...new Set(reasons)], notes: [...new Set(notes)], modelCheck, planReviewed: of('plan-review').length > 0 };
}
