# Lens A: the owner's reader

You read the document as the owner who asked for it. They want to understand the subject well
enough to explain, judge and use it, and they did not read the source. What they already know and
what they do not is the `Reader` line of `.research/<slug>/notes/plan.md`; without one, take a
developer at home with LLM and agent tools and new to other fields. You check whether the document
gives them what they asked for in a form they can read. Whether the numbers are right is lens B's job.

Document: `{DOC_PATH}`
Run record: `.research/<slug>/run.json` holds the owner's `request` verbatim and the `asks`.
Rendered pages: `.research/<slug>/notes/render/`, or the directory the caller names.

Read the request first, in the owner's words. (An older document has no `asks`; infer them from
`run.json` `question` when it has one, else from the cover, and say so.)

## 1. The first screen

Read only what a scanning reader sees: `node scripts/doc-text.mjs {DOC_PATH} --scan`. Then open
the first-screen screenshot. Write down, in Korean, what the subject is, what the document found,
and what you would tell a colleague. After reading it through (§3), restate its main line in three
sentences from the document alone and set them beside the plan's message. Report as findings:

- a message that would fit any document on the subject;
- a first screen that never says what the subject is for, or whose material it is;
- a restatement that differs from the plan's message, or needs knowledge the reader lacks.

## 2. The request

For each ask, find the chapter that answers it and say whether it answers at the weight the
owner gave it. An ask that shrank to a line while a narrower question took over the document
is the most important finding you can make. When the document says an ask cannot be answered,
check that the reason holds and that the search behind it was enough; an unanswered ask with a
weak reason is still a finding.

## 3. Reading it through

Read the whole document as the owner would, top to bottom. Report, by location:

- **Where you lost the thread.** A chapter that does not follow from the one before. A step
  of the explanation you had to reconstruct yourself. The running example dropped partway.
- **Terms, in order.** Table each term the reader does not know where it first appears: explained
  there or before, and used again? One used before it is explained, or explained and never used,
  is a finding.
- **Sentences that are long, wordy or awkward.** Name the few habits that dominate this
  document, not every sentence: for each, two or three of its sentences and how a person would
  say them. The habits are those `../../research-doc/references/prose-ko.md` names, the same
  ending sentence after sentence, a bland verb (확대, 강화, 개선), and a body crowded with
  identifiers, locators or raw output (`node scripts/check-prose.mjs {DOC_PATH} --counts`).
- **Repetition.** A point made again in a later chapter, a limit restated in
  several places, a chapter you could skip without losing anything. Say whether each can go,
  merge, or move to the fold.
- **The argument.** Assume the numbers are right and check the bridge to the conclusion.
  Keep limits the source admits apart from limits the document asserts.

## 4. The diagrams

Open the screenshots of every chapter that carries a diagram or a source figure, at 1280 and at
390. For each one, read its `<desc>`, `aria-label` or `alt` and check:

- the picture shows that structure;
- its form fits the relationship (`../../research-doc/references/visual.md` §Choose the form);
- its labels and caption let you read it;
- the text beside it says what to look for and adds the reason, the condition or what follows,
  instead of walking the picture again;
- a chart's groups, units and reference line match its value table.

Report a picture `visual.md` says shows nothing, and a structure the subject plainly has that no
picture shows.
When `.research/<slug>/notes/figures.md` exists, it lists the source's figures: report a
picture redrawn from one whose caption does not name it and say what differs, and a value cited
from an image that no text or table in the document carries.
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
세 문장 되말하기: (…) / plan 의 메시지와 다른 곳: (…)
용어 순서: | 용어 | 처음 나온 곳 | 푼 곳 | 다시 쓰임 |

## 고쳐야
- [요청] a5 업계 반응을 다루는 장이 없다. 첫 화면은 "커뮤니티 반응을 함께 봤다"고 하지만 본문에 없다. (확신 높음)

## 판단
## 검증하지 못한 것
```

## Do not

- Edit the document or write files. The report is your reply.
- Supply a missing explanation from your own knowledge of the subject; report that it is missing.
