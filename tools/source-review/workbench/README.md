# 架构决策工作台

把一次架构取舍变成可复查的评审页面和可交接的 OpenSpec 变更包。需要 Python 3.9 或更新版本。导出另需 Git、Node 和本地安装的 OpenSpec CLI。

决策文件包含固定提交、允许修改的路径、逐条源码锚点、至少两个方案和可测试的验收条件。可从 [CodeBoarding 示例](example/codeboarding.json) 起步。示例启用了 Arch-Grower，配套状态取自公开样例。制作不依赖 Arch-Grower 的案例时，可省略 `grower_node`。

```sh
python -B workbench.py review /path/to/case.json --out review.html
python -B workbench.py status /path/to/case.json
```

打开评审页面可以查看证据、选方案并下载选择记录。若已有可信的 Arch-Grower CLI 和工作区，在各子命令附加 `--grower-cli /path/to/arch_cli.py --grower-project /path/to/project`。工具会读取节点和相邻契约的阻塞项。待处理阻塞项会阻止选择和导出。

```sh
python -B workbench.py export /path/to/case.json --approval /path/to/choice.json --repo /path/to/repo --openspec-js /path/to/openspec.js --out handoff
```

导出阶段重验决策输入、Git HEAD 和源码行范围。严格校验通过后写入新目录，保留 OpenSpec 回执与文件哈希。选择文件记录评审人提供的决定和版本指纹，业务回归仍由实施者执行。

### 联调测试

从本目录运行。需要 [CodeBoarding 固定提交](https://github.com/CodeBoarding/CodeBoarding/tree/3d0a545c42a0293e055208c901d6181429daddd4)、[Arch-Grower 固定提交](https://github.com/Tobi1chi/arch-grower/tree/3c8ab06bb28622d298c3a826d7ae318d70228c14)、OpenSpec 1.16.0 和 Playwright。默认查找本地 Node 依赖，必要时用 `WORKBENCH_PLAYWRIGHT_PACKAGE` 提供安装该依赖的 `package.json`，用 `WORKBENCH_CHROMIUM` 指定浏览器可执行文件。

```sh
python -B tests/smoke.py --repo /path/to/CodeBoarding --grower-cli /path/to/arch_cli.py --grower-project example/grower-project --openspec-js /path/to/openspec.js --proof /path/to/new-proof-dir
```
