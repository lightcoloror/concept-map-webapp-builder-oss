# concept-map-webapp-builder-oss

One repository for **code analysis, architecture analysis, architecture decisions, and interactive graphs**. It includes a source collector, an architecture review workflow, a decision workbench, an Agent Skill, and a React Flow template.

## 工具总入口

| 想做什么 | 仓库入口 |
| --- | --- |
| **代码分析 · Code analysis** | [固定提交源码采集](tools/source-review/source-read/README.md)，定位 Python 文件、声明、导入和源码证据。 |
| **架构分析 · Architecture analysis** | [架构分析与历史复盘](docs/architecture-analysis.md)，梳理仓库谱系、模块边界、运行链路和改动影响。 |
| **架构决策 · Architecture decisions** | [架构决策工作台](tools/source-review/workbench/README.md)，对照证据和约束比较方案，生成 OpenSpec 交接包。 |
| **互动图谱 · Interactive graphs** | [图谱模板快速开始](#quick-start-frontend-template)、[建图 Skill](SKILL.md)与[交互标准](docs/concept-map-interaction-standards.md)。 |

可从 [CodeBoarding 公开样例](tools/source-review/examples/codeboarding/README.md) 跑通一条线。先核对固定提交的源码，再分析命令入口、输出和回退，最后查看同一案例的决策工作台和互动图。新增可复用的工具、文档或样例时，从这张表更新入口。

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

Open the address printed by Vite and choose **查看代码架构样例**, or append `?example=codeboarding` to the home URL. Select a node or edge to see the explanation and open the pinned source lines.

## Layout Quality Checks

```bash
python scripts/check-layout-overlaps.py
python scripts/check-semantic-edge-layout.py
```
