#!/usr/bin/env node
// researcher 의 셸 명령과 편집 뒤(PostToolUse). 검토가 읽는 동안 보호 파일(문서, 원장, 고정 사본)이 바뀌었으면 그 순간 알린다.
// 막지는 않는다: 언제 고칠지는 작성자가 정한다. 알림을 받은 작성자는 두 보고가 온 뒤 바뀐 장을 recheck 에 넘긴다.
// 그러지 않으면 ship.mjs 가 그 PR 을 draft 로 연다.
// 창이 없으면(대부분의 호출) 파일 하나만 보고 바로 끝난다. git 도 부르지 않는다.
//   claude: .claude/settings.json 의 PostToolUse(Bash 와 편집 도구)   codex: profile 의 PostToolUse(Bash|apply_patch)
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { readEvent, pass } from './io.mjs';
import { windowChanges, updateHooks } from './docs.mjs';

const ev = readEvent();
let root = ev.cwd || process.cwd();
while (!existsSync(join(root, '.research', 'lens-window.json')) && dirname(root) !== root) root = dirname(root);
if (!existsSync(join(root, '.research', 'lens-window.json'))) pass(ev);

// 변경은 그때 열려 있던 검토 호출마다 남긴다. ship 은 그 호출의 역할이 다시 돌았거나, 그 호출이 끝난 뒤 recheck 가 지금 판본을
// 읽었을 때만 해소로 본다. 고쳤다가 되돌리면 양 끝 sha 가 같아 보이므로 이 기록이 있어야 보인다.
const seen = windowChanges(root);
if (!seen.length) pass(ev);
const at = new Date().toISOString();
const changed = [...new Set(seen.flatMap((c) => c.files))];
for (const slug of new Set(changed.map((f) => (/^\.?research\/([^/]+)\//.exec(f) || [])[1]).filter(Boolean))) {
  updateHooks(root, slug, (run) => { for (const c of seen) {
    const files = c.files.filter((f) => f.includes(`/${slug}/`));
    if (files.length) (run.protectedChanges ||= []).push({ at, runId: c.runId, role: c.role, actor: c.actor, toolUseId: c.toolUseId, files });
  } });
}
const note = `${[...new Set(seen.map((c) => c.role))].join(', ')} 가 읽는 동안 ${changed.join(', ')} 가 바뀌었다. 검토는 이 판을 보지 못한다. 보고가 온 뒤 이 변경이 닿은 장을 recheck 에 넘겨야(또는 그 검토를 새로 다시 띄워야) 정상 PR 로 나간다.`;
process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: note } }) + '\n');
process.exit(0);
