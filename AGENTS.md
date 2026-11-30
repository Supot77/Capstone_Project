# Project direction

This workspace is the SCG Thung Song workforce housing capstone. Follow the teacher proposal as the source of project direction.

- Original teacher reference (preserve unmodified): `docs/archive/Proposal-AI-Driven-Workforce-Housing-Management-version-01-MK-edits.docx`.
- Current working proposal (16 functions, 41 points, revised after 2026-10-18/19 teacher review): `docs/proposal/Proposal-AI-Driven-Workforce-Housing-Management-MK.docx` and `docs/proposal/Proposal-AI-Driven-Workforce-Housing-Management-MK_261019_093214.pdf` (plain-text extract: `docs/proposal/Proposal-MK-extracted.txt`).
- Earlier aligned 43-point proposal & revision history: `docs/archive/Proposal-AI-Driven-Workforce-Housing-Management-aligned.docx` and `docs/archive/README.md`. Read `docs/archive/README.md` before planning or changing scope.

Carry this direction through requirements, architecture, tasks, implementation, evaluation and documentation:

1. Cover houses and dormitory rooms, approved capacities, households, occupancy history, departmental quotas and rights, location and adjacency.
2. Combine household Clustering with Multi-objective Optimization, constraint validation, compatibility, fairness and explanations. An administrator confirms recommendations before persisting allocation changes.
3. Use existing LLMs to extract fields from informal Thai repair text. Residents review fields, administrators prioritize dangerous cases, and manual reporting remains available. Compare at least three LLMs with zero-shot and few-shot prompting on roughly 200–300 labeled examples, including dangerous-case recall.
4. Include map views (including a repair-frequency Heatmap summary layer), maintenance status/history, preventive inspection schedules, and scheduled email summaries. Note: the historical 2026-10-19 signed proposal PDF (`MK_261019_093214.pdf`, 16 functions / 41 points) originally excluded recurring-repair detection, heatmaps, GIS, IoT, and technician accounts; per user direction, the repair-frequency Heatmap is added into the active working proposal (`Proposal-AI-Driven-Workforce-Housing-Management-MK.docx`) and specs while still keeping `MK_261019_093214.pdf` unmodified as historical reference. Recurring-repair NLP clustering, GIS editing, IoT, and technician accounts remain excluded, and formal advisor sign-off is required before treating any revised score/revision as final.

Do not reinstate deleted reduced-scope proposals, clustering-only allocation scope, the old 33-point total or the old 632-hour estimate. Proposed scores and schedules remain proposals until formally approved. Verify company rules, data, permissions, labels and actual workload before implementation. Do not present planned metrics as measured outcomes.

Preserve unrelated recordings, transcripts and references (organized under `recordings/`, `docs/archive/`, and `presentations/reference/`). Update relevant documentation after changes with behavior and verification boundaries.
