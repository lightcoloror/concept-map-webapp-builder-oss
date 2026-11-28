from __future__ import annotations

import json
import re
from itertools import combinations
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
APP_TSX = ROOT / "src" / "App.tsx"
NODE_WIDTH = 280
NODE_HEIGHT = 190
NODE_GAP = 72


def load_nodes() -> dict[str, dict[str, float]]:
    text = APP_TSX.read_text(encoding="utf-8")
    object_pattern = re.compile(
        r"id:\s*'(?P<id>[^']+)'.*?position:\s*\{\s*x:\s*(?P<x>-?\d+(?:\.\d+)?),\s*y:\s*(?P<y>-?\d+(?:\.\d+)?)\s*\}",
        re.S,
    )
    helper_pattern = re.compile(
        r"node\(\s*'(?P<id>[^']+)'\s*,\s*(?P<x>-?\d+(?:\.\d+)?)\s*,\s*(?P<y>-?\d+(?:\.\d+)?)\s*,",
    )
    nodes: dict[str, dict[str, float]] = {}
    for pattern in (object_pattern, helper_pattern):
        for match in pattern.finditer(text):
            nodes[match.group("id")] = {"x": float(match.group("x")), "y": float(match.group("y"))}
    return nodes


def overlaps(a: dict[str, float], b: dict[str, float]) -> bool:
    horizontal = abs(a["x"] - b["x"]) < NODE_WIDTH + NODE_GAP
    vertical = abs(a["y"] - b["y"]) < NODE_HEIGHT + NODE_GAP
    return horizontal and vertical


def main() -> int:
    nodes = load_nodes()
    issues = []

    for left_id, right_id in combinations(nodes, 2):
        if overlaps(nodes[left_id], nodes[right_id]):
            issues.append({"source": left_id, "target": right_id, "type": "overlap"})

    report = {"ok": not issues, "node_count": len(nodes), "overlap_count": len(issues), "issues": issues}
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 0 if not issues else 1


if __name__ == "__main__":
    raise SystemExit(main())

