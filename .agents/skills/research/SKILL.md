---
name: research
description: Hands a research job for this repository to the researcher agent — a new document from a URL, an arXiv ID or a GitHub repository, or a fix to a document under research/ — which works in its own worktree and opens the pull request without asking anything. Use whenever the owner asks to research, analyze or write up a source here, or to fix an existing research document ("리서치 맡겨", "이거 조사해서 문서로 만들어", "start research on a URL", "이 문서 고쳐"), especially from a session doing other work.
---

# Handing off research

Give the researcher the owner's request verbatim, plus whatever this conversation already
settled about it: the target, a question or an angle, or the slug of the document to fix.
Do not ask the owner anything first, and add no ask of your own for more than its source states.

When the job reruns or fixes an existing document, give the researcher the slug, the original
request (from that document's `run.json` or the conversation where the owner made it), and what
the owner has changed since. Do not paraphrase the subject from a pull request summary: it carries
the last author's narrowing. A new document on a subject researched before is a fresh run; mention
the earlier pull requests only when the owner asks to compare with them. `new-doc.mjs` refuses a taken slug.

When a `researcher` agent type is available, launch that type in its own worktree without
an instance name, and do not wait for it.
Otherwise use the supervised entrypoint as `AGENTS.md` says: through a managed agent
that can run it and report back, or in this turn, kept active until it returns. Do not hand
the owner a command to run. Report a start only after the researcher has started.

The reviewers inherit the researcher's model. Set a model or an effort only when the owner
names one for this run (`이번엔 Sonnet으로`, `effort 낮게`): `model` or `effort` on the agent
call, or `-m` and `-c model_reasoning_effort=` on the entrypoint. The effort is the author's;
the reviewers keep theirs.

Do not run the research skills in this session. The researcher's hooks apply only there.
A session told to follow `references/researcher.md` is the researcher and keeps following it.

When the researcher reports, pass on its pull request link, what it decided and what it left
for the owner, in a few lines. Asked how it is going before then, use the status command
in `AGENTS.md` if there is a job, and read `run.json` and `notes/hooks.json`
in its worktree. A run marked `running` records a passed preflight; use the current turn or
process status for liveness.

When the owner answers something left for them, send the answer to that same
researcher.

If the researcher stops on a safeguard error (not a model switch), continue the job rather than
restart it: launch one new researcher with the original request verbatim, the stopped worktree's
path and the error, so it keeps what is written and decided. Resuming the stopped conversation would
carry the flagged request along. If that one stops too, tell the owner where, with what a
false-positive report needs: the request id and classifier the error names, the source, and that
the task summarized a public document.
