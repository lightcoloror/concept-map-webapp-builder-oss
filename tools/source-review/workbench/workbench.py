"""Review a source-backed architecture decision and export a checked OpenSpec change."""

import argparse
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
from tempfile import TemporaryDirectory
from urllib.parse import quote, urlparse


HERE = Path(__file__).resolve().parent
TOKEN = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
SHA = re.compile(r"(?:[0-9a-f]{40}|[0-9a-f]{64})")


class WorkbenchError(Exception):
    """A rejected input or a failed verification."""


def require(condition, message):
    if not condition:
        raise WorkbenchError(message)


def canonical(value):
    return json.dumps(value, sort_keys=True, ensure_ascii=False, separators=(",", ":")).encode("utf-8")


def digest(data):
    return hashlib.sha256(data).hexdigest()


def json_text(value):
    return json.dumps(value, indent=2, ensure_ascii=False) + "\n"


def snapshot(path):
    return digest(path.read_bytes())


def write_new(path, text):
    with path.open("x", encoding="utf-8", newline="\n") as stream:
        stream.write(text)


def text(value, name):
    require(isinstance(value, str) and bool(value.strip()), f"{name} 需要填写文字。")
    return value.strip()


def key(value, name):
    require(bool(TOKEN.fullmatch(text(value, name))), f"{name} 仅支持小写字母、数字和连字符。")
    return value


def index(rows, label):
    require(isinstance(rows, list), f"{label} 需要列表。")
    result = {}
    for row in rows:
        require(isinstance(row, dict), f"{label} 每项须为对象。")
        ident = key(row.get("id"), f"{label}.id")
        require(ident not in result, f"{label} 的 ID 重复：{ident}")
        result[ident] = row
    return result


def safe_path(value):
    name = text(value, "文件路径")
    parts = name.split("/")
    require(name == value and not any(char in name for char in "\\\r\n\t`<>") and
            all(part and part not in (".", "..") and ":" not in part for part in parts),
            f"需要仓库相对文件路径：{name}")
    return name


def validate(case):
    require(isinstance(case, dict), "决策文件必须是 JSON 对象。")
    key(case["id"], "决策 ID")
    text(case["question"], "决策问题")
    text(case["context"], "背景")
    repo = urlparse(case["source"]["url"])
    require(repo.scheme == "https" and repo.netloc and repo.path.strip("/") and
            not (repo.username or repo.password or repo.query or repo.fragment), "仓库链接须为 HTTPS 仓库主页。")
    require(bool(SHA.fullmatch(case["source"]["commit"])), "需要固定的 Git 提交 SHA。")
    if "grower_node" in case:
        text(case["grower_node"], "Arch-Grower 节点")
    require(isinstance(case["scope"], list), "允许文件范围需要列表。")
    scope = {safe_path(name) for name in case["scope"]}
    require(scope and len(scope) == len(case["scope"]), "允许文件范围为空或重复。")
    require(isinstance(case["out_of_scope"], list) and bool(case["out_of_scope"]), "需要至少一条范围边界。")
    for line in case["out_of_scope"]:
        text(line, "范围边界")
    evidence = index(case["evidence"], "源码依据")
    require(evidence, "请添加至少一条固定提交的源码依据。")
    for row in evidence.values():
        text(row["claim"], "源码事实")
        safe_path(row["path"])
        start, end = row["start"], row["end"]
        require(type(start) is int and type(end) is int and 1 <= start <= end, "源码行号范围无效。")
    requirements = index(case["requirements"], "验收条件")
    require(requirements, "请添加至少一条可验证的验收条件。")
    for row in requirements.values():
        for field in ("title", "when", "then", "test"):
            text(row[field], field)
        require(row["evidence"] and set(row["evidence"]) <= evidence.keys(), f"{row['id']} 缺少既有源码依据。")
    criteria = index(case["criteria"], "比较维度")
    require(criteria, "需要至少一个共同的比较维度。")
    for criterion in criteria.values():
        text(criterion["label"], "比较维度名称")
    options = index(case["options"], "方案")
    require(len(options) >= 2, "至少需要两个备选方案。")
    for option in options.values():
        for field in ("title", "summary", "rollback"):
            text(option[field], field)
        require(set(option["tradeoffs"]) == criteria.keys(), f"{option['id']} 未按共同维度说明代价。")
        for item in option["tradeoffs"].values():
            text(item, "方案取舍")
        coverage = set()
        for task in index(option["tasks"], "实施任务").values():
            text(task["title"], "任务标题")
            files = {safe_path(name) for name in task["files"]}
            require(files and files <= scope, f"{option['id']}/{task['id']} 使用了范围外的文件。")
            refs = set(task["requirements"])
            require(refs and refs <= requirements.keys(), f"{task['id']} 缺少有效的验收条件。")
            coverage.update(refs)
        require(coverage == requirements.keys(), f"{option['id']} 未覆盖全部验收条件。")
    for row in index(case.get("issues", []), "待办").values():
        text(row["question"], "待办问题")
        text(row["owner"], "负责人")
        require(type(row["blocking"]) is bool and row["status"] in ("open", "resolved"), "待办状态无效。")
        if row["status"] == "resolved":
            text(row.get("resolution"), "关闭待办的依据")


def run(argv, cwd=None, extra_env=None):
    try:
        proc = subprocess.run(argv, cwd=cwd, env={**os.environ, **(extra_env or {})}, capture_output=True,
                              encoding="utf-8", errors="replace", timeout=14)
    except (OSError, subprocess.TimeoutExpired) as exc:
        raise WorkbenchError(f"外部工具无法完成：{argv[0]} ({type(exc).__name__})") from exc
    require(proc.returncode == 0, (proc.stderr or proc.stdout).strip()[:2000] or
            f"{argv[0]} 退出码 {proc.returncode}")
    return proc.stdout


def grower_snapshot(args, node):
    require(args.grower_cli and args.grower_project, f"节点 {node} 需要 --grower-cli 和 --grower-project。")
    arch = args.grower_project.resolve() / ".arch"
    records = arch / "records.json"
    graph = arch / "graph.json"
    config = arch / "config.json"
    require(records.is_file() and graph.is_file() and config.is_file() and not (arch / ".git").exists(),
            "需要已迁移的 Arch-Grower .arch 状态和结构化 records.json。")
    files = {path: snapshot(path) for path in (records, graph, config)}
    task = json.loads(run([sys.executable, "-B", str(args.grower_cli.resolve()), "export-task", "--node", node],
                          cwd=arch.parent, extra_env={"PYTHONUTF8": "1", "GIT_TERMINAL_PROMPT": "0"}))
    require(task.get("target_node", {}).get("id") == node, "Arch-Grower 未返回所需节点。")
    require("open_items" in task, "Arch-Grower 未返回结构化待办。")
    all_open_items = json.loads(records.read_text(encoding="utf-8"))["open_items"]
    require(isinstance(all_open_items, list), "Arch-Grower 待办应为列表。")
    rows = {item["id"]: item for item in all_open_items}
    local_scope = {node, *[item["from"] for item in task["input_contracts"]],
                   *[item["to"] for item in task["output_contracts"]]}
    visible = set()
    for item in task["open_items"]:
        hit = re.match(r"^- \[(OI-\d+)\]", item)
        require(hit and hit[1] in rows, f"无法从 Arch-Grower 记录确认待办：{item}")
        visible.add(hit[1])
    issues = []
    for ident, item in rows.items():
        scope = set(item.get("scope") or ["global"])
        if ident not in visible and "global" not in scope and not (scope & local_scope):
            continue
        require(type(item["blocking"]) is bool and item["status"] in ("open", "resolved"),
                f"无法确认 Arch-Grower 待办状态：{ident}")
        issues.append({name: item[name] for name in ("id", "question", "owner", "blocking", "status")})
        if item.get("resolution"):
            issues[-1]["resolution"] = item["resolution"]
    verify_unchanged(files)
    return {"task": task, "issues": issues,
            "state_sha256": {path.name: sha for path, sha in files.items()}}, files


def verify_unchanged(inputs):
    for path, expected in inputs.items():
        require(snapshot(path) == expected, f"评审输入已变更，请重开评审：{path.name}")


def load(args):
    source = args.case.resolve()
    raw = source.read_bytes()
    case = json.loads(raw.decode("utf-8-sig"))
    validate(case)
    inputs = {source: digest(raw)}
    imported = None
    if case.get("grower_node"):
        imported, files = grower_snapshot(args, case["grower_node"])
        inputs.update(files)
    issues = [*case.get("issues", []), *(imported["issues"] if imported else [])]
    blockers = [row for row in issues if row["blocking"] and row["status"] == "open"]
    return case, imported, blockers, digest(canonical({"case": case, "arch_grower": imported})), inputs


def source_link(case, row):
    url = case["source"]["url"].rstrip("/").removesuffix(".git")
    path = quote(row["path"], safe="/")
    return f"{url}/blob/{case['source']['commit']}/{path}#L{row['start']}-L{row['end']}"


def review_html(case, imported, blockers, fingerprint):
    data = json.loads(json.dumps(case))
    for row in data["evidence"]:
        row["url"] = source_link(case, row)
    data["arch_grower"] = imported
    data["blockers"] = blockers
    data["fingerprint"] = fingerprint
    # Keep untrusted project text inert inside a script element.
    payload = json.dumps(data, ensure_ascii=False).replace("<", "\\u003c").replace(">", "\\u003e")
    return (HERE / "review.html").read_text(encoding="utf-8").replace("__CASE_DATA__", payload, 1)


def approval(case, fingerprint, option, reviewer, reason):
    require(option in {item["id"] for item in case["options"]}, f"未知方案：{option}")
    return {"schema": "architecture-choice.v1", "case_id": case["id"], "fingerprint": fingerprint,
            "option": option, "reviewer": text(reviewer, "评审人"), "reason": text(reason, "选择理由"),
            "recorded_at": datetime.now(timezone.utc).isoformat(timespec="seconds")}


def read_approval(path, case, fingerprint):
    record = json.loads(path.read_text(encoding="utf-8-sig"))
    require(record.get("schema") == "architecture-choice.v1" and record.get("case_id") == case["id"],
            "选择记录属于其他决策。")
    require(record.get("fingerprint") == fingerprint, "评审之后有输入变化，请重新确认方案。")
    approval(case, fingerprint, record["option"], record["reviewer"], record["reason"])
    text(record["recorded_at"], "确认时间")
    return record


def check_repo(repo, case):
    pinned = case["source"]["commit"]
    actual = run(["git", "-C", str(repo), "rev-parse", "HEAD"]).strip()
    require(actual == pinned, f"仓库 HEAD 已变更。需要 {pinned}，当前 {actual}。")
    paths = dict.fromkeys([*case["scope"], *(row["path"] for row in case["evidence"])])
    for path in paths:
        body = run(["git", "-C", str(repo), "cat-file", "blob", f"{pinned}:{path}"])
        count = len(body.splitlines())
        for row in case["evidence"]:
            if row["path"] == path:
                require(row["end"] <= count, f"源码行范围超出固定提交中的文件：{path}。")


def line(value):
    return " ".join(value.split())


def write_change(root, case, record, imported):
    option = next(row for row in case["options"] if row["id"] == record["option"])
    change = root / "openspec" / "changes" / case["id"]
    spec = change / "specs" / case["id"] / "spec.md"
    spec.parent.mkdir(parents=True)
    sources = {row["id"]: row for row in case["evidence"]}
    spec_lines = ["## Purpose", "", line(case["context"]), "", "## ADDED Requirements"]
    for row in case["requirements"]:
        spec_lines.extend(["", f"### Requirement: {row['id']} {line(row['title'])}",
                           f"The implementation SHALL meet this acceptance condition: {line(row['then'])}",
                           "", f"#### Scenario: {row['id']}", f"- **WHEN** {line(row['when'])}",
                           f"- **THEN** {line(row['then'])}", ""])
        spec_lines.extend(f"- [{ident}]({source_link(case, sources[ident])})" for ident in row["evidence"])
    spec.write_text("\n".join(spec_lines) + "\n", encoding="utf-8")
    tasks = ["## 1. Approved implementation", ""]
    for number, task in enumerate(option["tasks"], start=1):
        scope = ", ".join(f"`{path}`" for path in task["files"])
        refs = ", ".join(task["requirements"])
        tasks.extend([f"- [ ] 1.{number} {line(task['title'])} ({refs})", f"  - Files: {scope}"])
    tasks += ["", "## 2. Verification", ""]
    for number, row in enumerate(case["requirements"], start=1):
        tasks.extend([f"- [ ] 2.{number} {row['id']} {line(row['test'])}",
                      f"  - WHEN {line(row['when'])}", f"  - THEN {line(row['then'])}"])
    (change / "tasks.md").write_text("\n".join(tasks) + "\n", encoding="utf-8")
    title = line(option["title"])
    proposal = (f"## Why\n\n{line(case['question'])}\n\n## What Changes\n\n- {title}\n\n"
                f"## Capabilities\n\n### New Capabilities\n\n- `{case['id']}`: {line(case['context'])}\n\n"
                f"## Impact\n\n- Source commit: `{case['source']['commit']}`\n- See the per-task file list.\n")
    (change / "proposal.md").write_text(proposal, encoding="utf-8")
    alternatives = "\n".join(f"- **{line(row['title'])}** · {line(row['summary'])}" for row in case["options"])
    boundaries = "\n".join(f"- {line(item)}" for item in case["out_of_scope"])
    design = (f"## Decision\n\n{title}\n\n{line(record['reason'])}\n\n## Alternatives\n\n{alternatives}\n"
              f"\n## Rollback\n\n{line(option['rollback'])}\n\n## Out of scope\n\n{boundaries}\n")
    (change / "design.md").write_text(design, encoding="utf-8")
    (root / "decision.json").write_text(json_text(record), encoding="utf-8")
    (root / "case.json").write_text(json_text(case), encoding="utf-8")
    if imported:
        (root / "arch-grower.json").write_text(json_text(imported), encoding="utf-8")


def export(args, case, imported, fingerprint, inputs):
    record = read_approval(args.approval, case, fingerprint)
    check_repo(args.repo, case)
    dest = args.out.resolve()
    require(dest.parent.is_dir(), "输出目录的父目录须已存在。")
    require(not dest.exists(), "输出目录已存在。请使用新路径。")
    cli = args.openspec_js.resolve()
    require(cli.is_file(), f"OpenSpec CLI 文件不存在：{cli}")
    env = {"OPENSPEC_TELEMETRY": "0", "OPENSPEC_NO_UPDATE_CHECK": "1", "DO_NOT_TRACK": "1", "CI": "1"}
    with TemporaryDirectory(dir=dest.parent, prefix=".decision-export-") as temp:
        staged = Path(temp) / "bundle"
        staged.mkdir()
        write_change(staged, case, record, imported)
        version = run(["node", str(cli), "--version"], extra_env=env).strip()
        check = json.loads(run(["node", str(cli), "validate", case["id"], "--type", "change", "--strict", "--json"],
                               cwd=staged, extra_env=env))
        items = check.get("items", [])
        require(len(items) == 1 and items[0].get("id") == case["id"] and items[0].get("valid") is True,
                "OpenSpec 没有验证指定变更。")
        verify_unchanged(inputs)
        check_repo(args.repo, case)
        artifacts = {
            path.relative_to(staged).as_posix(): snapshot(path)
            for path in sorted(staged.rglob("*")) if path.is_file()
        }
        receipt = {"schema": "architecture-handoff.v1", "status": "validated_handoff", "decision_sha256": fingerprint,
                   "source_commit": case["source"]["commit"], "option": record["option"],
                   "verification": {"open_spec_version": version, "structural_validation": check,
                                    "source_anchors": "checked", "repository_tests": "not_run"},
                   "files_sha256": artifacts}
        (staged / "receipt.json").write_text(json_text(receipt), encoding="utf-8")
        require(not dest.exists(), "输出目录已存在。请使用新路径。")
        staged.rename(dest)
    return receipt


def parser():
    main = argparse.ArgumentParser(description=__doc__)
    sub = main.add_subparsers(dest="command", required=True)
    for command in ("status", "review", "choose", "export"):
        item = sub.add_parser(command)
        item.add_argument("case", type=Path)
        item.add_argument("--grower-cli", type=Path)
        item.add_argument("--grower-project", type=Path)
        if command in ("review", "choose", "export"):
            item.add_argument("--out", required=True, type=Path)
        if command == "choose":
            for field in ("option", "reviewer", "reason"):
                item.add_argument(f"--{field}", required=True)
        if command == "export":
            item.add_argument("--approval", required=True, type=Path)
            item.add_argument("--repo", required=True, type=Path)
            item.add_argument("--openspec-js", required=True, type=Path)
    return main


def main():
    args = parser().parse_args()
    try:
        case, imported, blockers, fingerprint, inputs = load(args)
        if args.command == "status":
            print(json_text({"case": case["id"], "fingerprint": fingerprint, "blockers": blockers,
                             "status": "blocked" if blockers else "ready_for_review"}))
        elif args.command == "review":
            write_new(args.out, review_html(case, imported, blockers, fingerprint))
            print(args.out.resolve())
        else:
            require(not blockers, "还有阻塞项：" + "、".join(row["id"] for row in blockers))
            if args.command == "choose":
                write_new(args.out, json_text(approval(case, fingerprint, args.option, args.reviewer, args.reason)))
                print(args.out.resolve())
            else:
                print(json_text(export(args, case, imported, fingerprint, inputs)))
        return 0
    except (WorkbenchError, KeyError, TypeError, ValueError, OSError, AttributeError) as exc:
        print(f"决策工作台：{exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
