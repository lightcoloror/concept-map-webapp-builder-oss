# Python 源码采集

需要 Git 和 Python 3.9 或更新版本。指定仓库路径、完整提交 SHA 和仓库外的新输出文件。命令读取固定提交的 Git 对象，可在有未提交修改的源目录中使用。

```sh
python -B source-read/collect_python_structure.py /path/to/repo <full-commit-sha> /path/to/new-graph.json
```

结果是标记为 `source_read` 的 JSON，包含文件、顶层类和函数、可定位到仓内文件的静态导入，以及证据位置。默认最多分析 300 个文件。无法解析或超限时，报告会列出警告并标记为部分采集。动态导入和真实运行路径需要另行核对。

合成 Git 仓库测试可直接运行，无额外依赖。

```sh
python -B -m unittest discover -s source-read/tests -v
```
