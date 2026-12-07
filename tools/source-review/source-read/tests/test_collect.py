import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


COLLECTOR = Path(__file__).resolve().parents[1] / "collect_python_structure.py"
GIT_ENV = {
    **os.environ,
    "GIT_AUTHOR_NAME": "Source read fixture",
    "GIT_AUTHOR_EMAIL": "fixture@example.invalid",
    "GIT_COMMITTER_NAME": "Source read fixture",
    "GIT_COMMITTER_EMAIL": "fixture@example.invalid",
}


class CollectTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory(prefix="source-read-test-")
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.repo = self.root / "repo"
        self.repo.mkdir()
        self.git("init", "-q")

    def git(self, *args):
        return subprocess.run(
            ["git", "-C", str(self.repo), *args], env=GIT_ENV,
            capture_output=True, text=True, check=True, timeout=10,
        ).stdout.strip()

    def write(self, path, body):
        target = self.repo / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(body, encoding="utf-8")

    def commit(self):
        self.git("add", ".")
        self.git("commit", "-qm", "Synthetic source files")
        return self.git("rev-parse", "HEAD")

    def collect(self, commit, output=None):
        target = output if output is not None else self.root / "graph.json"
        result = subprocess.run(
            [sys.executable, "-B", str(COLLECTOR), str(self.repo), commit, str(target)],
            capture_output=True, text=True, timeout=15,
        )
        return result, target

    def test_pins_source_while_preserving_working_tree(self):
        self.write("pkg/entry.py", "from . import child\nimport alpha, beta\ndef saved(): pass\n")
        self.write("pkg/child.py", "class Child: pass\n")
        self.write("alpha.py", "def alpha(): pass\n")
        self.write("beta.py", "def beta(): pass\n")
        commit = self.commit()
        self.write("pkg/entry.py", "def unsaved(): pass\n")
        self.write("extra.py", "def untracked(): pass\n")
        before = self.git("status", "--porcelain")
        result, target = self.collect(commit)
        self.assertEqual(result.returncode, 0, result.stderr)
        artifact = json.loads(target.read_text(encoding="utf-8"))
        self.assertEqual(artifact["repo_commit"], commit)
        self.assertEqual(artifact["status"], "complete")
        ids = {entity["id"] for entity in artifact["entities"]}
        self.assertIn("symbol:pkg/entry.py#saved:3", ids)
        self.assertNotIn("symbol:pkg/entry.py#unsaved:1", ids)
        self.assertNotIn("file:extra.py", ids)
        targets = {rel["target"] for rel in artifact["relations"] if rel["kind"] == "imports"}
        self.assertEqual(targets, {"file:pkg/child.py", "file:alpha.py", "file:beta.py"})
        self.assertEqual(self.git("status", "--porcelain"), before)

    def test_parse_failure_stays_partial(self):
        self.write("broken.py", "def broken(\n")
        result, target = self.collect(self.commit())
        self.assertEqual(result.returncode, 0, result.stderr)
        artifact = json.loads(target.read_text(encoding="utf-8"))
        self.assertEqual(artifact["warnings"], ["Could not parse broken.py"])
        self.assertEqual(artifact["status"], "partial")

    def test_requires_full_pin_and_new_output_outside_repo(self):
        self.write("main.py", "def main(): pass\n")
        commit = self.commit()
        result, target = self.collect("HEAD")
        self.assertEqual(result.returncode, 2)
        self.assertFalse(target.exists())
        result, target = self.collect(commit, self.repo / "bad.json")
        self.assertEqual(result.returncode, 2)
        self.assertFalse(target.exists())
        target = self.root / "existing.json"
        target.write_text("keep this file", encoding="utf-8")
        result, _ = self.collect(commit, target)
        self.assertEqual(result.returncode, 2)
        self.assertEqual(target.read_text(encoding="utf-8"), "keep this file")


if __name__ == "__main__":
    unittest.main()
