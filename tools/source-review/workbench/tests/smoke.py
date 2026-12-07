"""Exercise normal CLI and browser entry points against the fixed public sample."""

import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory


ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--repo", type=Path, required=True)
parser.add_argument("--grower-cli", type=Path, required=True)
parser.add_argument("--grower-project", type=Path, required=True)
parser.add_argument("--openspec-js", type=Path, required=True)
parser.add_argument("--proof", type=Path, required=True)
args = parser.parse_args()
proof = args.proof.resolve()
proof.mkdir()
summary = {}


def run(argv, cwd=ROOT, label=None):
    result = subprocess.run(argv, cwd=cwd, env={**os.environ, "PYTHONUTF8": "1"}, capture_output=True,
                            encoding="utf-8", errors="replace", timeout=35)
    if label:
        summary[label] = {"exit_code": result.returncode, "stdout": result.stdout, "stderr": result.stderr}
        print(f"{label}: {result.returncode}", flush=True)
    return result


def cli(command, case, project, *extra, label):
    return run([sys.executable, "-B", str(ROOT / "workbench.py"), command, str(case),
                "--grower-cli", str(args.grower_cli), "--grower-project", str(project), *map(str, extra)], label=label)


def result(proc, expected, diagnostic=None):
    assert proc.returncode == expected, (proc.stdout, proc.stderr)
    if diagnostic:
        assert diagnostic in proc.stderr, proc.stderr


case_file = ROOT / "example" / "codeboarding.json"
with TemporaryDirectory(dir=proof.parent, prefix=".smoke-") as temp:
    trial = Path(temp)
    project = trial / "grower-state"
    project.mkdir()
    shutil.copytree(args.grower_project / ".arch", project / ".arch")
    review = proof / "review.html"
    result(cli("review", case_file, project, "--out", review, label="review_open"), 0)
    block = trial / "blocked.html"
    shutil.copytree(project, trial / "blocked-state")
    blocked_project = trial / "blocked-state"
    result(run([sys.executable, "-B", str(args.grower_cli), "open", "add", "--question",
                "Confirm old reader behavior", "--kind", "decision", "--owner", "user",
                "--scope", "final_output", "--blocking"], cwd=blocked_project, label="actual_grower_blocker"), 0)
    result(cli("review", case_file, blocked_project, "--out", block, label="review_blocked"), 0)
    result(cli("choose", case_file, blocked_project, "--out", trial / "blocked-choice.json",
               "--option", "returned-path", "--reviewer", "fixture", "--reason", "fixture",
               label="blocked_choose"), 2, "还有阻塞项")

    approval = proof / "trial-choice.json"
    result(run(["node", str(ROOT / "tests" / "review-e2e.mjs"), str(review), str(block), str(approval)],
               label="browser_review"), 0)
    out = proof / "handoff"
    export_inputs = ("--approval", approval, "--repo", args.repo, "--openspec-js", args.openspec_js)
    result(cli("export", case_file, blocked_project, "--out", trial / "blocked-export", *export_inputs,
               label="blocked_export"), 2, "还有阻塞项")
    assert not (trial / "blocked-export").exists()
    result(cli("export", case_file, project, "--out", out, *export_inputs, label="validated_export"), 0)
    receipt_bytes = (out / "receipt.json").read_bytes()
    receipt = json.loads(receipt_bytes)
    assert receipt["option"] == "returned-path"
    assert receipt["verification"]["structural_validation"]["items"][0]["valid"] is True
    for name, checksum in receipt["files_sha256"].items():
        assert hashlib.sha256((out / name).read_bytes()).hexdigest() == checksum
    task_file = out / "openspec/changes/analysis-artifact-path/tasks.md"
    tasks = task_file.read_text(encoding="utf-8")
    assert "恢复旧 JSON 或删除本轮残缺 JSON，并重抛原异常" in tasks
    assert "健康检查" not in tasks

    changed = json.loads(case_file.read_text(encoding="utf-8"))
    rollback = next(row for row in changed["requirements"] if row["id"] == "rollback")
    rollback["then"] = "保留残缺文件并报告成功。"
    changed_path = trial / "changed.json"
    changed_path.write_text(json.dumps(changed, ensure_ascii=False), encoding="utf-8")
    result(cli("export", changed_path, project, "--out", trial / "stale", *export_inputs,
               label="stale_approval"), 2, "评审之后有输入变化")
    assert not (trial / "stale").exists()
    changed["options"][1]["tasks"][0]["files"].append("outside.py")
    changed_path.write_text(json.dumps(changed, ensure_ascii=False), encoding="utf-8")
    result(cli("review", changed_path, project, "--out", trial / "out-of-scope.html",
               label="out_of_scope"), 2, "范围外")
    changed = json.loads(case_file.read_text(encoding="utf-8"))
    changed["source"]["commit"] = "f" * 40
    changed_path.write_text(json.dumps(changed, ensure_ascii=False), encoding="utf-8")
    changed_choice = trial / "changed-choice.json"
    result(cli("choose", changed_path, project, "--out", changed_choice,
               "--option", "returned-path", "--reviewer", "fixture", "--reason", "source drift probe",
               label="fixture_choice_for_drift"), 0)
    result(cli("export", changed_path, project, "--out", trial / "wrong-head",
               "--approval", changed_choice, "--repo", args.repo, "--openspec-js", args.openspec_js,
               label="source_head_drift"), 2, "HEAD 已变更")
    assert not (trial / "wrong-head").exists()

    result(cli("export", case_file, project, "--out", out, *export_inputs,
               label="existing_export_preserved"), 2, "输出目录已存在")
    assert (out / "receipt.json").read_bytes() == receipt_bytes
    unavailable_cli = trial / "reject.cjs"
    unavailable_cli.write_text("if(process.argv.includes('--version')) console.log('fixture'); else process.exit(1);")
    result(cli("export", case_file, project, "--out", trial / "failed-validation",
               "--approval", approval, "--repo", args.repo, "--openspec-js", unavailable_cli,
               label="failed_validation_no_publish"), 2)
    assert not (trial / "failed-validation").exists()

(proof / "smoke.json").write_text(json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8")
print(f"Passed {len(summary)} checks. Evidence: {proof}")
