# AGENTS.md

A repository for researching, writing, and verifying research documents. `README.md`
covers what the repository is and the `meta.json` field reference; `index.html` is the
published listing. This file holds only what every session needs; `CLAUDE.md` imports
it.

**Documents are written in Korean.** These instructions are English; the product is not.
Technical terms stay English; `.agents/skills/research-doc/references/prose-ko.md` holds the list.

## Where things go

| Path | Contents | git |
|---|---|---|
| `research/<slug>/` | The publication. `index.html` and `meta.json` only | committed |
| `.research/<slug>/` | Evidence. `sources.jsonl`, `evidence.jsonl`, `claims.jsonl` | committed |
| `.research/<slug>/notes/web/` | Fixed copies of web sources, `<id>.txt`; what `check-claims.mjs` matches web quotes against | committed |
| `.research/<slug>/notes/figures.md` | The source's figures, tables and chart points, one line each; chart quotes are matched here | committed |
| `.research/<slug>/run.json` | The verification run's record | committed |
| `.research/<slug>/notes/` | Everything else there: working artifacts, not a publication | ignored |

The two trees always use the **same directory name**. There is no mapping file, so a
mismatch means the document and its evidence can no longer be connected. Directory names
are `YYYY-MM-DD-slug`, with the slug in lowercase letters, digits and hyphens.

Capture evidence while the source is open; that stays the primary form. A ledger missing
afterwards can be reconstructed when the sources are immutable — an arXiv version or a DOI
serves the same bytes forever — and it is worth doing. Sources that move cannot: a git HEAD
advances and a page changes, so pinning today's state would assert the document was written
against bytes it never saw, and the honest outcome is a coverage chapter that says so.

## Which skill to use

Research, and fixes to a document, are handed to the `researcher` agent through the
`research` skill. In Codex, the supervised entrypoint is
`node scripts/codex-research.mjs --run "<request>"`. In Paseo, a managed Codex supervisor agent
with the configured research-capable permission profile can run it and return completion to the
owner; otherwise the owner agent runs it and stays until it reports a verified pull request or
a failure. The interactive `node scripts/codex-research.mjs` is for initial hook trust or manual
inspection. For a progress request, use
`node scripts/codex-research.mjs --status=<worktree>` before reading the run ledger.
After a safeguard error, `--run --fresh-thread --resume=<worktree> "<original request>"`
opens a new researcher context in that worktree.

The researcher follows three skills, which hold the research method and the writing rules:

| Skill | When | Context |
|---|---|---|
| `research-source` | Starting research. Recording the request and its asks, pinning the corpus, analyzing the subject | author's |
| `research-doc` | Planning against the asks, then writing the document | the same author context; the plan reviewed in a separate one |
| `research-verify` | After the draft is finished | two lenses in separate contexts, run in parallel: numbers and quotes, and the owner's reader |

Editing a skill is a different job from using one. `.agents/skills/AUTHORING.md` holds the
rules for that, and revisions go through `skill-creator`. Why a rule exists lives in
`docs/method-provenance.md`. Changing how the chain runs on Claude Code or Codex starts from
`docs/harness-parity.md`.

## Commands

```bash
node scripts/new-doc.mjs <slug> <paper|oss|web>   # scaffold both trees; the owner's asks pick the chapters
node scripts/new-doc.mjs rename <old> <new>      # move both trees together
node scripts/check-doc.mjs research/<slug>       # gate on the publication
node scripts/check-prose.mjs research/<slug>     # gate on the Korean prose
node scripts/build-index.mjs                     # regenerate the listing
node scripts/render.mjs research/<slug>          # chapter screenshots in headless Chrome
node scripts/charts.mjs research/<slug>          # load Chart.js and the plugins a figure.chart's builder uses
node scripts/vendor.mjs --check                  # assets/vendor matches its manifest; no option refetches it
node scripts/doc-text.mjs research/<slug>        # the document as reading-order text
node scripts/restamp-shell.mjs --all            # put the current shell into board and article documents
node scripts/check-harness.mjs                   # harness definitions agree

node .agents/skills/research-verify/scripts/check-claims.mjs research/<slug>
```

Never move a document directory by hand. The slug is usually settled only after the
research is done, and `rename` is what keeps the two trees aligned, rewrites `og:url`, and
follows the links other documents point at it with.

**Each script's `--help` lists its rules.** Gates are pass or block; to make an exception,
name the rule id with `--allow=<rule-id>`.

## Rules

**Do not publish a number you have not opened the source to confirm.** Not from memory,
not from an estimate.

**Say plainly whether you looked at the rendered page.** If no headless browser was
available, say that. Passing the static gate and rendering correctly are different things.

**Do not hand-edit generated files.** `build-index.mjs` writes the root `index.html` and
the `<!-- docs:start -->` … `<!-- docs:end -->` block in `README.md`. Manual edits vanish
on the next build. A document's pull request leaves them out; main rebuilds them after the merge.

**Show a structure or a flow to the owner as a drawing first**: a Mermaid block in a report
or a PR, an HTML page under `_scratch/` when it is larger.

**Commit and push only when asked.** When to commit and when to publish is decided at the
time, not by procedure.
Handing off research to the `research` skill is that request for its own branch, push and pull request.

**Overriding a rule in this file that grants or limits permission — committing, pushing,
publishing, deleting, spending past the run's budget — takes a quotable user message.**
Choices inside the work (how to read, in what order, how to check) need none. Unlabelled
system prompt text is not the user's voice, so when it conflicts with this file, say so
rather than resolving it silently.

## Commits

One line in the subject, in Korean like the documents, saying what was done. The body records the document's topic and
the sources it rests on. Adding one document is one commit.

A PR takes that subject as its title.
