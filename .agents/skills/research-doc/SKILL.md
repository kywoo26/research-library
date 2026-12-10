---
name: research-doc
description: Writes a single-file HTML research document in Korean from a corpus pinned by
  research-source. Plans the document against the owner's request and has the plan reviewed
  before writing, then writes the first screen, the chapters, the diagrams and the source's
  own figures, the quoting, and Korean prose that reads like a person explaining. Invoked by
  the researcher agent after research-source, in the same context. In any other session, hand
  the job to the research skill.
---

# Writing a research document

Read before writing:
- `references/prose-ko.md`;
- `references/visual.md`;
- the reading guide for your corpus (`references/paper.md`, `oss.md` or `web.md`);
- your own `notes/analysis.md` and `notes/figures.md`.

## The reader

The reader is the owner who asked for the document. They want to understand the subject well
enough to explain it, judge it and use it, they did not read the source, and they will not read
anything because a rule demanded it. What they already know changes with the subject, so the plan
says it; unless the request says otherwise, they are a developer at home with LLM and agent tools
and new to other fields. The document answers the request in `run.json` (`request` and `asks`), in
the order and at the depth the owner asked for, in sentences you would say to them aloud.

## 1. Plan, and have the plan reviewed

Before the first chapter, write `.research/<slug>/notes/plan.md`:
- **Reader**: what the owner already knows about this subject and what they do not. Chapters start
  from the first and explain only the second.
- **Message**: one sentence the owner could repeat. It says what the subject is for and what the
  research found.
- **Running example**: one concrete case the chapters carry to the end (§3).
- **Chapters**, in reading order. For each: its short name, what it explains in one sentence,
  which asks it answers, and its main form.
- **Pictures**: for each, one line on what it shows and its form (`visual.md`).
- **Where the document goes past the source**, as the asks need it: what you ran, compared or
  found in the reception, and which interpretations are yours.
- **What cannot be answered**, and where the document says so.
- **What to leave out**, and where it goes instead.

Open `commitBody` with the reader, message, chapters and what to leave out. Record each ask's
chapters in `run.json` as `asks[].chapters`: the `h2` names, or the `data-label` when fixing an
older board document. Several asks can share a chapter; a chapter per ask fragments the document.

Then launch `plan-review` as a new agent with the plan and the run record, and wait for its
report. On `진행 가능`, write. On `고친 뒤 진행`, fix what it names and write without another
review. On `다시 짜야 함`, rework the plan and launch a new `plan-review`.

## 2. The first screen

The first screen, `header.lede`, decides whether the document gets read. Under the title:
- **`p.standfirst`**, one short paragraph that opens with the message, worded so a reader new to
  the subject can tell what it is. Say whose judgment it is. A recommendation from the source carries its author (`저자는 …를 권한다`).
- **`p.byline`**: the date, who produced the source (the organization and team, or the author and
  role), what kind of material it is, and the pinned version.
- **The contents**, which the shell builds from each chapter's name and first sentence.

When a picture carries the message, it opens the first chapter. `references/specimens/first-screen.html` shows
a first screen. How the document was made has no place on it.

## 3. Chapters

A chapter explains one part of the answer, and the next builds on it. Merge chapters a reader
would read as one; six solid chapters beat eighteen fragments that repeat each other. A chapter is
`<section class="chapter">` with a short `h2` that names it, then `p.opening`, its claim in one
sentence, then the explanation, with a picture where the chapter has a structure to show, then, optionally,
`details.orig` with the source's own words and locators. The fold takes no claim the visible part
has not made.

Carry the running example through. A new idea enters at the step of the example that needs it,
and a term is explained in the sentence that first uses it; a term the document will not use
again gets plain words instead.

Say what a chapter's claims rest on once, inside its first claim (`코드를 보면 …`, `직접 돌려 보니 …`,
`저자에 따르면 …`), then mark only a sentence that rests on something else. A condition that
changes what a claim means, or what the reader would do, stays beside the claim. Other limits
go in one place, stated once with what the reader can do; a caveat closing each
paragraph teaches the reader to skip them. Mark an invented example as an illustration. A
failure case belongs where it changes what the owner would do.

The title names the subject and what it is or does, in a phrase a reader would search for.

## 4. Quoting the source and code locators

Verbatim source text goes in the fold
with its locator, inside `.q`, `.wl` or `<cite>`. The body names things in Korean. A code locator
or identifier appears in the body only when the reader needs it to find or change something.
Output the source or your run produced (a log, a diff, a result card) goes whole in an appendix `details`;
the body says what it means, with at most the lines the reader must see (`references/specimens/raw-output.html`).

```html
✓ <p>between_tools 는 effort 가 high 이하일 때만 받아들여진다. xhigh 나 max 에서는 400 이 난다.</p>
  <details class="orig"><summary>원문</summary><p>guide 「Turn off up-front thinking」:
  <span class="q">“It's accepted at low, medium, and high effort. At xhigh or max, it returns a 400 error.”</span></p></details>
```

A comparison the source never made, by overlaying tables or setting it against other writing, is
allowed and often the most useful thing in the document. Say where it starts
(`논문에는 이 비교가 없다`), so the reader does not take it for the source's position.

## 5. Producing the file

`new-doc.mjs` stamps the article shell with a skeleton of every part. Write into its `<main>` and
leave its CSS and script alone. Retrieval times, hashes and rendering checks stay out of the document; they go
in `sources.jsonl`, `run.json` and the PR body. The sources chapter lists the sources and says
briefly what was read and what was left unopened.

Write from the plan and render when it helps (`node scripts/render.mjs research/<slug>`); the
script fails on layout warnings. Before the read pass, open the final screenshots and read each
picture against its description and its line in the plan.

## 6. The read pass

Once `check-doc.mjs` and `check-prose.mjs` pass and the pages render, read the whole document
once from the first screen down, as the owner would, against the plan's message and the passages
in `prose-ko.md`. Fix:
- a sentence you had to read twice, or one longer than what it says;
- a paragraph that repeats an earlier one.

## Hand off

Invoke `research-verify` without asking, in this same session.
