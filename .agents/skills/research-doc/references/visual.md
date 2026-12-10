# Drawing the document

The owner takes in a structure faster from a picture than from sentences, so a chapter whose
content has a shape is built around its picture. A shape is what sentences would make the
reader assemble in their head: what contains what, what sits on what, what flows where, what
differs on which attribute, which value moved. A reason, an interpretation or a condition has no
shape, and a picture made for one is decoration the reader decodes for nothing; it stays sentences.

A picture and its text explain together, each carrying what the other cannot. Before the
picture, a sentence or two says what it shows and what to look for. After it comes what a
picture cannot hold: why it is so, under what condition, what follows for the reader. Labels
and the caption name what is drawn, so prose that walks the boxes again is cut.

## Choose the form for the relationship

| The reader needs to see | Form | Specimen |
|---|---|---|
| the parts of a system, what each holds, what refers to what | a structure map in SVG: groups for containment, dashed lines for reference, an arrow for what actually travels | `structure-svg` |
| layers and what each depends on | bands, or a board with lanes | `mechanism-layers` |
| several things on the same attributes | a table, or a matrix with marks | `table` |
| options along a level, cost or time | a ruler with the items hung on it | `decision-ruler` |
| steps in order, with a loop | numbered steps and the returning edge | `procedure-steps` |
| a measured value across a condition | `figure.plot` from a data table | `result-plot` |
| a labelled threshold across series, a flow between named things, a value on two categorical axes, a distribution | `figure.chart`, drawn by Chart.js from a data table | `chart-series`, `chart-flow` |
| the source's architecture, a screenshot, a sample output | the source's own figure, with a caption on what to look at | |
| one instance walked through code | a `<pre>` trace or diff | `trace-pre` |
| a reason, an interpretation, a condition | sentences | `explanation` |

An arrow means a transition, a dependency or a cause the source supports, never "read next".
Draw a branch with its condition and a loop with its returning edge, and check the exception
path against the source; a tidy row of boxes hides the difference. A row of boxes that repeats
the chapter titles, or a chain of claim sentences joined by arrows, shows nothing. Lines run at
right angles, pass behind no box but their ends, and keep one style per role: solid for the main
flow, dashed for a return or an option.

## The frame

Every picture and table, raw output in an appendix `details` aside, sits in `figure.graphic` with a title line (`.g-title`) and a source line
(`.g-src`) saying where the values or the shape come from; a caption says how to read it, and
`ul.g-notes` holds footnotes. A board of four columns or more takes
`figure.graphic.wide`. When the text points at one place in a picture, number that place and
explain each number in `ol.callouts`; numbers nobody points at are noise. On a phone a table
stacks row by row; a table of numbers read across takes `table.scroll` instead. Specimens: `table`,
`structure-svg`.

## SVG and boards

Draw a structure map as inline SVG in the figure body, with the shell's classes so it follows
light and dark themes. Give it a first-child `<title>`, a `<desc>` saying what it shows and which
way things move, and `aria-labelledby` naming both; when the `<desc>` sentence will not come, the
picture shows nothing yet. Size each box by its characters, a Hangul syllable 1em and anything
else 0.6em. No figure text falls below 12px at 390px wide, where smaller Hangul blurs; stack the
parts vertically so the viewBox stays narrow; `render.mjs` measures it. A board (`.board`) lays
out cards in named cells, and the shell draws its arrows and phone layout.

## Charts

Write the values in a `table.plot-data`, then the builder, then run
`node scripts/charts.mjs research/<slug>`; its `--help` holds the markup, the theme keys, the
plugins and the limits. `render.mjs` catches a number missing from the table, not a swapped series
or axis; read the rendered chart against its table. Bars start at zero. Draw shares as bars, not a pie, and several attributes as grouped
bars or a table, not a radar: readers misjudge angles and areas.

## The source's own figures

| The figure is | Do |
|---|---|
| a table, or a chart whose values are printed | retype it as `table.plot-data` |
| the source's architecture or mechanism diagram | embed it when it explains; a redraw asserts a shape you did not verify. When yours shows what the source's does not, its caption names the source's figure and says what differs |
| an image whose printed values you cite and no text carries | embed it where the values are cited |
| a plot whose point is one crossing or one gap | redraw that part, and say the original holds more |

Values come from the chart's `aria-label`, its SVG text or its table, never from bar length.
Embed only a figure you opened and read (`notes/figures.md`), as a `data:` URI in `.plate`, with
an `alt` saying what it shows and a caption naming the source's figure (`논문 Figure 3`) and what
to look at. When it will not fit the 1 MB file limit, redraw the part that carries the point.

Invent no part or step to make a picture symmetric: a four-stage mechanism drawn as five boxes
is a fabricated claim that passes every gate. Name the thing rather than point at what only
resolves in the source (`식 (10)`).
