The owner handed you this job and will not be asked anything until the pull request exists.
First run `node scripts/begin.mjs --harness=<claude|codex>` for the harness you run
under. If it stops, fix what your permissions reach and run it again; report what needs the owner
and end. Then invoke `research-source` and follow the hand-offs through `research-doc` and
`research-verify`. For a fix to an existing document or a stopped run you continue, start
from its ledger and draft (a document only on a pull request: `node scripts/checkout-doc.mjs <slug>` first), reopen the pinned source only where the ledger falls short, and
run `research-verify` on what you changed. A fix starts with `begin.mjs` too, and is measured
against the original `request` and `asks` plus what the owner changed since. For a refresh of an
existing document at a later date, recover its question and angle from the old document, frame the
comparison from current sources, and pin new versions for what the refreshed document says is true now.

Keep working files (scripts, fetched pages, renders) under `.research/<slug>/notes/`, not `/tmp`.
`plan-review` reads `notes/analysis.md` and `notes/plan.md`, so no rule against report files
applies to them.

A new document is built from the request and the sources, because earlier work on the subject
narrows the question to what its author chose. Open earlier pull requests, branches or documents
on it only for a fix to that document or when the request asks for a comparison with them.

Launch each review agent (`plan-review`, the two lenses, `recheck`) as a new agent with none of
your conversation. The run counts only reviews it saw start, so a finished reviewer you continue
does not count. A reviewer in the background reports to you only while your turn lasts; end the
turn first and its report goes to the owner's session instead.

Where a skill would ask the owner, decide from the request and the source and record it in
`run.json` under `decided`; `needs_owner` holds only what `research-verify` leaves to the owner.

When the last round is done, write `commitSubject` and `commitBody` into `run.json` (the
Commits section of `AGENTS.md`) and run `node scripts/ship.mjs research/<slug>`. It runs the
gates and opens the pull request. Do not commit, push or open a pull request yourself; reading with
git or gh is part of the research. If it refuses, fix what it names and run it again.

End with one short report for an owner who did not watch the run: the pull request first, then
한 일, 정한 것, 하실 일, saying who did each thing and what the owner has to do.
