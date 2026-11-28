# Concept Map Interaction Standards & Invariant Rules

Updated: 2026-11-19 | Codex
Status: Mandatory rule for concept map, architecture graph, and ReactFlow webapps across local workspaces.

## Purpose

Prevent common UI/UX regressions in graph-based exploration tools:
1. Missing essential Focus Mode (neighbor isolation).
2. Erroneous automatic viewport reset (overwriting user zoom/pan on node clicks).
3. Lost context in detail drawers (failing to reset scroll position or missing structured guidance).

## Mandatory Invariants

### 1. Viewport Lock Invariant (Anti-Reset)
- User zoom and pan coordinates are top-priority user intent.
- NEVER invoke `fitView` or programmatic camera movement on node clicks (`onNodeClick`), data updates, node selection changes (`selectedId`), or focus mode toggling/clicks (`focusMode`, `connectedIds`).
- Guard any `useEffect` invoking `fitView` strictly by view switching: only `[rfInstance, viewId]` is permitted across the entire codebase.
- In Focus Mode, users often zoom in to inspect details; the camera must NEVER auto-jump or recalculate zoom levels when users click adjacent nodes. Focus Mode's sole responsibility is opacity isolation, not camera hijacking.
- Do not use unbound timers (`setTimeout`) to reset viewport.
- Provide a dedicated, explicit reset button if the user wants to re-center the full graph or cluster.

### 2. Focus Mode Invariant
- Every concept/architecture graph must provide a Focus Mode:
  - Highlights the selected root node and its immediate 1-hop topological neighbors (inbound + outbound edges).
  - Deeply dims all non-connected nodes (opacity <= 0.12, `pointer-events-none`) and edges (opacity <= 0.08).
  - Must support keyboard shortcut `F` to toggle, and `Esc` to immediately exit.
  - Must expose persistent UI controls in the top toolbar and detail drawer.

### 3. Detail Drawer Invariant
- Whenever a node is selected, the inspector drawer must scroll to the very top smoothly (`scrollTo({ top: 0, behavior: 'smooth' })`).
- Every entity card must supply structured explanations covering:
  1. What It Is (core definition, layman metaphor).
  2. How It Works (collaborative runtime flow).
  3. Failure Impact (what happens if this component breaks or is sunset).

### 4. Continuous Verification Gate
- Any webapp project generating or serving a concept map must include:
  - Static AST/regex invariant checks in its CI build gate (`check:interaction` in `check:all`).
  - End-to-end regression tests (`test:e2e`) asserting zoom stability and focus opacity isolation before handoff.

### 5. 制作流程中的生活比喻

1. 建模后、排版前，列出图中读者需要理解的专业概念、简称和关系类型。把源码文件名、函数名和字段名按原名展示，为这类标识统一说明它们代表什么。
2. 先问这个项目解决什么问题，再选一个人人熟悉、能准确对应其机制的生活例子。相关概念适合共享例子时可以串起来。项目或概念不同，可以直接选更贴合的生活事物。同一概念用了不同例子时，说明各自对应哪一部分。
3. 每个概念写出专业原名、具体生活动作和比喻对照范围。举例只解释概念。接入状态、来源、版本和其它事实仍以图上的证据为准。
4. 节点详情直接展示比喻，专业词和关系支持在图谱内点击查阅。提供可搜索的全图术语入口。生成前核对术语覆盖，浏览器复查总览、子图、术语查阅和返回图谱。

2026-11-22 | Codex 按用户要求增补，并将比喻选择原则修订为以项目用途和概念贴合度为先。
