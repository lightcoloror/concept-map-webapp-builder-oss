# concept-map-webapp-builder-oss

An open-source Agent Skill, React Flow frontend template, and UI interaction invariant specification for building **interactive concept maps, mind maps, workflow graphs, and evidence relationship maps**.

## What Is Included

- `SKILL.md` — Complete Agent Skill procedure covering concept modeling, everyday-analogy mapping, typed edges, progressive disclosure, persistent drag-auto-save layouts, collision protection, multi-view overrides, and PNG export.
- `docs/concept-map-interaction-standards.md` — Mandatory UI/UX invariants that prevent the most common graph-app regressions:
  - **Viewport Lock Invariant (Anti-Reset)**: never hijack zoom/pan (`fitView`) on node clicks or Focus Mode toggles.
  - **Focus Mode Invariant**: 1-hop neighbor isolation with keyboard shortcuts (`F` / `Esc`) and dimming non-connected nodes/edges.
  - **Detail Drawer Invariant**: auto-scroll to top on node selection + structured definition / mechanism / failure impact + everyday analogy.
- `references/concept-analysis-framework.md` — Modeling framework for learning maps, workflow maps, code maps, and evidence maps.
- `assets/frontend-template/` — Clean React + Tailwind + React Flow starter template with layout overlap & semantic edge verification scripts (`scripts/check-layout-overlaps.py`, `scripts/check-semantic-edge-layout.py`) and an optional localhost whitelist gateway example.
- `agents/openai.yaml` — Agent skill metadata manifest.

## Quick Start (Frontend Template)

```bash
cd assets/frontend-template
npm install
npm run dev
```

## Layout Quality Checks

```bash
python scripts/check-layout-overlaps.py
python scripts/check-semantic-edge-layout.py
```
