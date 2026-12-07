# Figures

- p1 Fig.1 (banner.png) — 배너. 내용 없음. https://arxiv.org/html/2608.09290v2/banner.png
- p1 Fig.2 (ocr-overview.png) — 파이프라인 개요. 1. Pull Request → 2. Rule-Guided Dispatch (Ad-hoc Rule → Project-level Rule → User-global Rule, Built-in System Rule, Replace or Merge, File Filtering & Dispatch) → 3. Grounded File Review (SubAgent A/B/N, 각 SubAgent 안에 Planning → ReAct ToolCall/Inference; Tool List file_read, file_find, code_search, file_read_diff, code_comment, task_done; Comments (unlocated) → Line-match Algorithm / LLM-assisted Re-Location → Comments (located)) → 4. Independent Reflection (File Context → Separated LLM Reflection → Final Comments). https://arxiv.org/html/2608.09290v2/ocr-overview.png . 본문은 Planning 단계를 서술하지 않는데 그림에는 SubAgent 마다 Planning 칸이 있다.
- p1 Fig.3 (precision_recall.png) — 12개 설정의 정밀도-재현율 산점도. 점 값은 Table 3 과 같다. OpenCodeReview: Claude-4.6-Opus (33.9, 20.0), Qwen3.7-Max (25.2, 18.3), GPT-5.5 (32.1, 15.5), Claude-4.8-Opus (37.8, 11.7), Deepseek-V4-Pro (30.6, 12.7), GLM-5.1 (28.9, 15.7). Claude Code: Claude-4.6-Opus (7.23, 28.90), Qwen3.7-Max (8.23, 23.37), Claude-4.8-Opus (15.93, 12.70), Deepseek-V4-Pro (8.27, 16.13), GLM-5.1 (8.37, 20.80). Codex: GPT-5.5 (27.82, 4.92). https://arxiv.org/html/2608.09290v2/precision_recall.png
- p1 Table 1 (tab:rule-tiers) — 규칙 4단: 1 Ad-hoc (호출 시), 2 Project-level (저장소), 3 User-global (홈 디렉터리), 4 Built-in.
- p1 Table 2 (tab:tools) — 도구 6개와 출력 상한: file_read Max 500 lines per call; file_find Max 100 results; code_search Max 100 matches, 10s timeout; file_read_diff Returns the pre-computed diff; code_comment Parsed and collected asynchronously; task_done Terminates the loop.
- p1 Table 3 (tab:main-results) — 주 결과. 모델·시스템·SEM-F1·Prec·Match/Gen·Recall·Match/GT·Avg Token·Avg Time:
  - Claude-4.6-Opus: OCR 25.10 / 33.90 / 301/889 / 20.00 / 385K / 1m23s; Claude Code 11.57 / 7.23 / 435/5980 / 28.90 / 5,664K / 13m06s
  - Qwen3.7-Max: OCR 21.20 / 25.20 / 276/1096 / 18.30 / 625K / 4m41s; Claude Code 12.17 / 8.23 / 351/4260 / 23.37 / 5,153K / 8m06s
  - GPT-5.5: OCR 21.00 / 32.10 / 234/728 / 15.50 / 422K / 2m51s; Codex 8.36 / 27.82 / 74/266 / 4.92 / 525K / 2m58s
  - Claude-4.8-Opus: OCR 17.90 / 37.80 / 176/465 / 11.70 / 352K / 1m06s; Claude Code 14.13 / 15.93 / 191/1200 / 12.70 / 2,062K / 5m38s
  - Deepseek-V4-Pro: OCR 17.90 / 30.60 / 191/624 / 12.70 / 394K / 6m28s; Claude Code 10.93 / 8.27 / 243/2945 / 16.13 / 5,450K / 14m24s
  - GLM-5.1: OCR 20.40 / 28.90 / 237/820 / 15.70 / 743K / 4m11s; Claude Code 11.93 / 8.37 / 313/3742 / 20.80 / 4,038K / 14m10s
- r1 imgs/benchmark-en.png — README 의 벤치마크 표. 논문 Table 3 의 12행에 두 행이 더 있다: Qwen3.8-Max OCR v1.8.7 F1 23.00 P 33.90 (262/774) R 17.40, 334K (303K/32K), 5m14s; GLM-5.2 OCR v1.3.1 F1 21.30 P 32.30 (239/741) R 15.90, 682K (624K/58K), 7m58s. 토큰을 입력/출력으로 나눠 보여 준다 (예: OCR Claude-4.6-Opus 375K/10K, Claude Code Claude-4.6-Opus 5,603K/60K). https://github.com/alibaba/open-code-review/blob/22cfc246eec3436e19716c3f2af8a3d7a4bbbf38/imgs/benchmark-en.png
- r1 pages/src/content/docs/en/architecture.md — 메인테이너의 mermaid 흐름도: ocr review → bootstrap → diff provider → filter & rules → semantic grouping → subtask dispatch → output writer. (HEAD 기준, grouping 단계가 있다)
- p2 Table 1 (tab:comment_context) — AACR-Bench 정답 1,505개의 맥락 수준: Diff 754, File 518, Repo 233.
- p2 Table 2 (tab:model_performance) — AACR-Bench 논문의 기준선. No context: Claude-4.5-Sonnet F1 14.46, GLM-4.7 16.03, Qwen-480B-Coder 14.00. Agent (Claude Code): Claude-4.5-Sonnet F1 16.12 (P 39.90, R 10.10). 모델이 OCR 논문과 다르다.
