# Figures in the sources

- r1 docs/trust-model.md:96 (mermaid flowchart "How CI auditing and user-machine verification fit together"): two boxes, Repository CI (theory/ + trusted/lean → anneal-audit → toolchain archive) and User Machine (target crate + inline annotations → trusted/rustc-capture → Mir.lean + Proof.lean → Lean 4 kernel). Note: the box says "inline annotations" while README footnote 2 says the alpha keeps specs out-of-line in Lean modules.
- r1 docs/images/logo.svg: logo only, no content.
- w1 anneal.rs: illustrations only (owl, pavilion), no data.
- p6 Figure 1 (overview of ImpossibleBench): tasks → mutated tests conflicting with the spec → cheating rate. PDF figure, text not extractable here; the numbers used come from the body text.
- p6 headline figures (cheating rates per model on Impossible-SWEbench / LiveCodeBench): PDF bars, not read; only the body-text numbers (GPT-5 54.0% Conflicting-SWEbench, 76% Oneoff-SWEbench) are used.
- p3 fig:agentic-cost (pgfplots bars, Opus 4.8 vs GPT 5.6 Sol vs Opus 5 on 7 hard proofs): not used.
- p4 fig:eval-failures (failure reasons, PDF): not used; the 368 rejected outcomes come from the appendix text.
