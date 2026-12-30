# concept-map-webapp-builder-oss

One repository for **code analysis, architecture analysis, architecture decisions, and interactive graphs**. It includes a source collector, an architecture review workflow, a decision workbench, an Agent Skill, and a React Flow template.

在同一个图谱工作台里，你可以沿着连线查到具体代码行，也可以对照两份材料的原文。**分组和确认关系是两个独立操作**。证据不足时，先把相关卡片放在一起，留待下次核对。

## 工具总入口

| 想做什么 | 仓库入口 |
| --- | --- |
| **代码分析 · Code analysis** | [固定提交源码采集](tools/source-review/source-read/README.md)，定位 Python 文件、声明、导入和源码证据。 |
| **架构分析 · Architecture analysis** | [架构分析与历史复盘](docs/architecture-analysis.md)，梳理仓库谱系、模块边界、运行链路和改动影响。 |
| **架构决策 · Architecture decisions** | [架构决策工作台](tools/source-review/workbench/README.md)，对照证据和约束比较方案，生成 OpenSpec 交接包。 |
| **互动图谱 · Interactive graphs** | [图谱模板快速开始](#quick-start-frontend-template)、[建图 Skill](SKILL.md)与[交互标准](docs/concept-map-interaction-standards.md)。 |
| **跨来源发现 · Cross-source review** | [试用夜读入馆样例](#跨来源发现)，对照标记行、拖拽分组、保留未确认关系，撤销或重做判断。 |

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

推荐使用 Node.js 22 和 npm。首次使用时运行下面的命令。如果已经有本地副本，请在仓库根目录从 `cd assets/frontend-template` 开始。

```bash
git clone https://github.com/lightcoloror/concept-map-webapp-builder-oss.git
cd concept-map-webapp-builder-oss
cd assets/frontend-template
npm install
npm run dev
```

打开终端里 Vite 显示的本机地址，默认是 `http://127.0.0.1:8776/`。示例数据随模板提供，浏览图谱无需配置模型、接入知识库或安装测试浏览器。按 `Ctrl+C` 停止服务。

| 首页入口 | 地址后缀 | 可以核对什么 |
| --- | --- | --- |
| **跨来源发现** | `/?example=library` | 读者留言和馆务公告的原文、行号、共同词和缺少的证据。 |
| **查看代码架构样例** | `/?example=codeboarding` | 选择节点或连线，点 **查看节点源码** 或 **查看连线源码**，在 GitHub 打开 [CodeBoarding 固定提交](tools/source-review/examples/codeboarding/README.md) 的对应行。 |

## 跨来源发现

**读者在北门折返，是因为错过开放时间吗？** 打开“夜读入馆”，六段合成材料会生成三条待核对的连线。试着回答第一条。

1. **查原文。** 点击“入口限制可能解释折返”连线，或从详情列表选择它。展开 A1 和 B1 的“定位原文”。两段都提到北门，公告说 18 时起关闭，留言却没有到达时间。
2. **保留疑问。** 点 **保留未确认**。这条线仍是虚线，标签从“待核对”变成“保留未确认”。只有主动点 **确认关系** 才会变成实线。
3. **把证据放在一起。** 将 A1、B1 分别拖到底部的“到馆路线”。卡片会回到原位，组内会列出两张卡。也可点卡片，在 **移入分组** 中选择分组或“未分组”。分组不会改变判断。
4. **试一次撤销。** 重新选择这条线，点 **确认关系**，再点 **撤销**。刷新并重新打开连线，应仍显示“保留未确认”。需要恢复刚才的确认时点 **重做**。

![夜读入馆图谱。右侧标出了两份材料的第 2 行，底部两张卡片已分组，北门关系仍未确认。](docs/cross-source-review.png)

### 常用操作与保存范围

| 操作 | 使用方法 |
| --- | --- |
| 定位材料 | 按 `/` 搜索，选中卡片后按 `F` 聚焦相邻节点，按 `Esc` 退出聚焦。窄屏可点 **查看详情**。 |
| 比较视图 | 在“全部线索”和“入口对照”间切换。隐藏节点只影响当前视图，点 **恢复隐藏** 找回。分组计数和未确认数量随当前可见内容变化。 |
| 调整布局 | 把卡片拖到画布空白处。可选“全局位置”或“独立视图位置”。**重置布局** 只清除所选范围的位置，**适应画布** 重新居中缩放。 |
| 撤销与重做 | `Ctrl/Cmd + Z` 撤销，`Ctrl/Cmd + Shift + Z` 重做。最多保留最近 60 步分组和关系判断，布局与隐藏单独保存。 |
| 导出 | 点 **保存 PNG** 导出当前视图中的卡片、分组标记和可见连线文字。要展示所有关系名称，先开启 **全部连线文字**。 |

CodeBoarding 图也支持分组和核对。各样例在当前浏览器按网站地址分别保存，换端口或浏览器后记录不互通。存储受限时，页面会提示“仅本次有效”。操作不会改写原文、源码或示例文件。升级后代码图使用新版间距，旧坐标保留在原存储键下。

### 调整合成样例

编辑本地的 [library.json](assets/frontend-template/src/examples/library.json)，保留示例的字段结构。页面仍使用“夜读入馆”和“合成材料”标识。文件会随前端一起发布，请只放可以公开的合成材料。

- 给每张卡分配唯一的 `id`。把原文逐行放入 `lines`，`line` 从 1 开始计数。用 `title` 区分文档，同标题的卡片不会互相配对。
- 在 `rules` 里填写共同词 `term`、关系名称 `label`、解释 `explanation` 和证据缺口 `gap`。程序只比较标记行中出现的字词，解释来自规则。没有匹配时仍可查阅和分组。内置“入口对照”取 `gate` 规则的首对结果。
- 替换材料或修改规则含义时，同时更新最外层的 `id`（例如 `library-v2`），以免同名卡片和关系沿用上一次的判断。内置回归测试使用原始样例。

## Layout Quality Checks

在 `assets/frontend-template` 目录运行。需要 `python` 命令指向 Python 3。首次执行浏览器测试前，安装 Playwright 对应的 Chromium，或把环境变量 `CHROME_PATH` 设为本机 Chrome 可执行文件的完整路径并跳过安装。

```bash
npx playwright install chromium
npm run check:light
```

`check:light` 检查类型、布局、连线方向、复核状态和浏览器交互。测试使用临时本机服务，截图与 `results.json` 默认写到 `dist/review-test`，可用 `REVIEW_OUTPUT` 更换目录。只检查布局可运行 `npm run check:layout` 和 `npm run check:semantic-layout`。需要生产构建时运行 `npm run check:all`。

<!-- 2026-12-12 10:34:50 +08:00 | Codex (GPT-6) | Cross-source review walkthrough and verification instructions. -->

## 关于作者

我是[阿灿](https://tuyujia.com.cn/acan/)，一个学了 8 年中医、现在做保险经纪、业余时间用 AI 做软件的人。

如果你好奇我平时还折腾些什么，欢迎翻翻[我的开源工具箱](https://tuyujia.com.cn/acan/tools.html)。

## About the Author

I’m [Bingcan (Lucas) Huang](https://tuyujia.com.cn/acan/), an insurance broker with a background in Chinese medicine who builds software with AI in his spare time.

You can also browse [my other tools](https://tuyujia.com.cn/acan/tools.html) or read [how I got here](https://tuyujia.com.cn/acan/cv/index.html).
