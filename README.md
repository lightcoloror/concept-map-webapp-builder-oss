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

### 在同一张图上核对不同来源

在模板首页点 **跨来源发现**（`?example=library`）。[夜读入馆样例](assets/frontend-template/src/examples/library.json) 包含六段虚构材料。模板取出标记行，按共同词配对不同文档。关系说明由样例提供，匹配本身不证明因果。

1. 点“入口限制可能解释折返”，展开 A1、B1 的原文。公告规定了关门时间，留言没有写到达时间。
2. 选择“保留未确认”，把两张卡拖到“到馆路线”。也可以点卡片，从详情里选择分组。分组只整理卡片，不会移动证据位置或确认连线。
3. 点击“确认关系”，再按 Ctrl/Cmd + Z，刷新后仍保留未确认。Ctrl/Cmd + Shift + Z 可重做。最近 60 步分组和核对记录保存在当前浏览器里。布局单独保存，浏览器禁用存储时只在当前页面生效。

CodeBoarding 样例共用这些操作，原有源码链接保留。审查判断只覆盖本地显示，不会修改源码、原文或样例 JSON。各样例的记录互相隔离。按 F 聚焦、Esc 退出、/ 搜索。当前视图的 PNG 会显示分组和可见的连线文字。

## Layout Quality Checks

```bash
python scripts/check-layout-overlaps.py
python scripts/check-semantic-edge-layout.py
```

在 `assets/frontend-template` 运行 `npm run check:light` 可检查类型、布局、审查状态和浏览器交互。需要 Node.js、Python 3 和 Playwright Chromium（可用 `CHROME_PATH` 指向已有浏览器）。测试只开启临时回环服务，结果默认放在 `dist/review-test`，可用 `REVIEW_OUTPUT` 指定目录。`npm run check:all` 另含生产构建。
