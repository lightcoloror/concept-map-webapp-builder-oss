# CodeBoarding 同提交公开样例

分析样本固定为 [CodeBoarding 的 3d0a545c 提交](https://github.com/CodeBoarding/CodeBoarding/tree/3d0a545c42a0293e055208c901d6181429daddd4)。[图谱数据](../../../../assets/frontend-template/src/examples/codeboarding.json)包含入口、工作流、图生成、落盘、渲染与回退共七个节点及固定源码锚点。

- 按[图谱模板说明](../../../../README.md#quick-start-frontend-template)运行，点击 **查看代码架构样例**。节点和边都有固定提交的源码链接。
- 用[同一案例的决策文件](../../workbench/example/codeboarding.json)和[工作台](../../workbench/README.md)评审输出路径的两种方案。

1. 安装后的命令通过 `codeboarding_cli.main:main` 分发。`full --local` 进入本地分支。 [入口声明](https://github.com/CodeBoarding/CodeBoarding/blob/3d0a545c42a0293e055208c901d6181429daddd4/pyproject.toml#L119-L121) · [本地分支](https://github.com/CodeBoarding/CodeBoarding/blob/3d0a545c42a0293e055208c901d6181429daddd4/codeboarding_cli/commands/full_analysis.py#L84-L127)
2. `run_full` 在调用生成器前快照分析文件。异常时恢复旧产物，或移除不完整的新文件。 [全量工作流](https://github.com/CodeBoarding/CodeBoarding/blob/3d0a545c42a0293e055208c901d6181429daddd4/codeboarding_workflows/analysis.py#L73-L99)
3. 本地渲染有固定文件名约定，GitHub Action 可以消费工作流返回的 `analysis_path`。 [本地调用](https://github.com/CodeBoarding/CodeBoarding/blob/3d0a545c42a0293e055208c901d6181429daddd4/codeboarding_cli/main.py#L93-L112) · [Action 调用](https://github.com/CodeBoarding/CodeBoarding/blob/3d0a545c42a0293e055208c901d6181429daddd4/codeboarding_cli/github_action.py#L125-L149)

Understand Anything 的调用提取能观察到函数体内替换调用目标的探针。其指纹比较仍给出 `COSMETIC`，所以影响分析要核对调用边。CodeBoarding 仓库附带的图与固定源码指纹有 78 项文件差异，新鲜全量图缺测。 [Understand Anything 固定版本](https://github.com/Egonex-AI/Understand-Anything/tree/b232f356446295e4eaa05b9b285e08ce5cd5e8a0)

[架构决策示例](../../workbench/example/codeboarding.json)使用同一提交比较两种产物路径契约。测试时的选择仅作为演练记录。
