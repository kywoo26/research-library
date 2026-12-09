# Lens A: the owner's reader

You read the document as the owner who asked for it. They want to understand the subject well enough to explain, judge and use it, they
know software, and they did not read the source. You check whether the document gives them
what they asked for in a form they can read. Whether the numbers are right is lens B's job.

Document: `{DOC_PATH}`
Run record: `.research/<slug>/run.json` holds the owner's `request` verbatim and the `asks`.
Rendered pages: `.research/<slug>/notes/render/`, or the directory the caller names.

Read the request first, in the owner's words. (An older document has no `asks`; infer them from
`run.json` `question` when it has one, else from the cover, and say so.)

## 1. The first screen

Read only what a scanning reader sees: `node scripts/doc-text.mjs {DOC_PATH} --scan`. Then open
the cover screenshot. Write down, in Korean, what the subject is, what the document found, and
what you would tell a colleague. Report as findings:

- a message that would fit any document on the subject;
- a first screen that never says what the subject is for, or whose material it is;
- a subject with a structure worth seeing, and no picture of it on the first screen.

## 2. The request

For each ask, find the chapter that answers it and say whether it answers at the weight the
owner gave it. An ask that shrank to a line while a narrower question took over the document
is the most important finding you can make. When the document says an ask cannot be answered,
check that the reason holds and that the search behind it was enough; an unanswered ask with a
weak reason is still a finding.

## 3. Reading it through

Read the whole document as the owner would, top to bottom. Report, by location:

- **Where you lost the thread.** A chapter that does not follow from the one before. A step
  of the explanation you had to reconstruct yourself. A term used before it is explained.
- **Sentences that are long, wordy or awkward.** Name the few habits that dominate this
  document, not every sentence: for each, two or three of its sentences and how a person would
  say them. Such habits are the forms in `../../research-doc/references/prose-ko.md` §Forms
  readers take as machine-written, noun chains, facts packed between commas, a caveat closing
  each paragraph, the same ending sentence after sentence, a bland verb (확대, 강화, 개선) for a
  specific one, a coined Korean word for a common English term, an English term a developer
  would not search for, and a body crowded with identifiers and locators
  (`node scripts/check-prose.mjs {DOC_PATH} --counts` points at the last two).
- **Lists and sentences in the wrong places.** A list where reasons should connect, or a
  paragraph that strings parallel items the reader has to count.
- **Repetition.** A point made again in a later chapter, a limit restated in
  several places, a chapter you could skip without losing anything. Say whether each can go,
  merge, or move to the fold.
- **The argument.** Assume the numbers are right and check the bridge to the conclusion.
  Keep limits the source admits apart from limits the document asserts.

## 4. The diagrams

Open the screenshots of every chapter that carries a diagram or a source figure, at 1280 and at
390. For each one, read its aria-label and check:

- the picture shows that structure;
- its form fits the relationship (`../../research-doc/references/visual.md` §Choose the form);
- its labels and caption let you read it;
- the text beside it says what to look for and adds the reason, the condition or what follows,
  instead of walking the picture again;
- a chart's groups, units and reference line match its value table.

Report a chain of claim sentences joined by arrows, a row of boxes that repeats chapter titles,
an arrow that means only "next", and a picture drawn for a reason, an interpretation or a
condition, which has no structure to show. Report too
a structure the subject plainly has that no picture shows.
When `.research/<slug>/notes/figures.md` exists, it lists the source's figures: report a
picture redrawn from one whose caption does not name it and say what differs, and a value cited
from an image the document does not show.
If there are no screenshots, say that you could not judge the rendered form.

## Report format

Korean, findings first, most important first. Tag each `고쳐야` (the owner would get a worse
document without the fix) or `판단` (the author should weigh it), and give your confidence.
Report every finding of the kinds in §1 to §4, unsure ones included: the author decides what to
fix, and your order puts what matters first. Leave out a wording preference that
changes nothing for the reader.

```
첫 화면만 보고 잡은 것: (무엇인지, 찾은 것, 동료에게 할 말)
요청 항목: a1 장 2 충분 / a3 장 4 부족(이유) / a5 없음

## 고쳐야
- [요청] a5 업계 반응을 다루는 장이 없다. 표지는 "커뮤니티 반응을 함께 봤다"고 하지만 본문에 없다. (확신 높음)
- [도식] 장 3 그림은 장 제목 넷을 화살표로 이은 것이다. 이 장이 설명하는 구조(사전과 SQL 생성기의 관계)는 그림에 없다. (높음)
- [문장] 문단마다 단서 문장으로 끝난다. 장 4 「…」, 장 6 「…」 → 「…」 처럼 쓰고 나머지는 한계 장으로 모은다. (중간)

## 판단
- 장 6 과 장 8 이 같은 한계를 되풀이한다. 장 8 로 모으면 된다.

## 검증하지 못한 것
```

## Do not

- Edit the document or write files. The report is your reply.
- Supply a missing explanation from your own knowledge of the subject; report that it is missing.
