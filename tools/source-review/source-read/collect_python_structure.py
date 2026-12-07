"""Collect file, declaration and resolvable import evidence from a pinned Git commit."""

from __future__ import annotations

import ast
import json
import os
import re
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path, PurePosixPath


LIMIT = 300
MAX_FILE_BYTES = 2 * 1024 * 1024
MAX_BATCH_BYTES = 32 * 1024 * 1024
IGNORED = {".git", ".venv", "venv", "build", "dist", "__pycache__"}
SHA = re.compile(r"(?:[0-9a-f]{40}|[0-9a-f]{64})")


def git(repo, *args, payload=None):
    return subprocess.run(
        ["git", "-C", str(repo), *args],
        input=payload, stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=True, timeout=25,
        env={**os.environ, "GIT_NO_LAZY_FETCH": "1", "GIT_TERMINAL_PROMPT": "0"},
    ).stdout


def python_files(repo, commit):
    files = {}
    for record in git(repo, "ls-tree", "-r", "-l", "-z", commit).split(b"\0"):
        if not record:
            continue
        meta, name = record.split(b"\t", 1)
        path = PurePosixPath(name.decode("utf-8"))
        mode, kind, oid, size = meta.decode("ascii").split()
        if kind == "blob" and mode in {"100644", "100755"} and path.suffix == ".py":
            if not IGNORED.intersection(path.parts):
                files[path.as_posix()] = (oid, int(size))
    return files


def read_sources(repo, files):
    if not files:
        return
    payload = b"".join(oid.encode("ascii") + b"\n" for oid, _ in files.values())
    data = git(repo, "cat-file", "--batch", payload=payload)
    offset = 0
    for path, (oid, expected_size) in files.items():
        header_end = data.index(b"\n", offset)
        actual, kind, size = data[offset:header_end].decode("ascii").split()
        if actual != oid or kind != "blob" or int(size) != expected_size:
            raise ValueError(f"Git blob identity mismatch for {path}")
        start = header_end + 1
        end = start + expected_size
        if data[end:end + 1] != b"\n":
            raise ValueError(f"Incomplete Git blob for {path}")
        yield path, data[start:end]
        offset = end + 1
    if offset != len(data):
        raise ValueError("Unexpected Git blob data")


def imported_modules(node, source):
    if isinstance(node, ast.Import):
        return [item.name for item in node.names]
    prefix = PurePosixPath(source).parts[:-1]
    if node.level and node.level - 1 > len(prefix):
        return []
    base = prefix[:len(prefix) - node.level + 1] if node.level else ()
    module = ".".join((*base, *(node.module or "").split("."))).strip(".")
    candidates = [".".join(filter(None, (module, item.name))) for item in node.names if item.name != "*"]
    return [*candidates, module] if module else candidates


def collect(repo, commit):
    if not SHA.fullmatch(commit) or git(repo, "cat-file", "-t", commit).strip() != b"commit":
        raise ValueError("Supply the full Git commit ID.")
    files = python_files(repo, commit)
    eligible = {path: blob for path, blob in sorted(files.items()) if blob[1] <= MAX_FILE_BYTES}
    selected = {}
    remaining = MAX_BATCH_BYTES
    for path, blob in list(eligible.items())[:LIMIT]:
        if blob[1] > remaining:
            continue
        selected[path] = blob
        remaining -= blob[1]
    warnings = []
    if len(eligible) < len(files):
        warnings.append("source size limit reached")
    if len(eligible) > LIMIT:
        warnings.append("source file limit reached")
    if len(selected) < min(LIMIT, len(eligible)):
        warnings.append("source batch size limit reached")
    evidence = {}
    entities = {}
    relations = {}

    def remember(path, title, detail, line=None):
        location = f"{path}:{line}" if line else path
        ident = f"source:{location}:{title}"
        evidence[ident] = {"id": ident, "status": "verified", "title": title,
                           "detail": detail, "location": location}
        return ident

    def file_entity(path):
        ident = f"file:{path}"
        if ident not in entities:
            ref = remember(path, path, "File exists in the pinned commit.")
            entities[ident] = {"id": ident, "kind": "file", "name": PurePosixPath(path).name,
                               "path": path, "language": "python", "summary": path,
                               "status": "verified", "evidence_refs": [ref]}
        return ident

    def relate(kind, source, target, detail, ref):
        ident = f"{kind}:{source}:{target}:{ref}"
        relations[ident] = {"id": ident, "kind": kind, "source": source, "target": target,
                            "status": "verified", "detail": detail, "evidence_refs": [ref]}

    for path, body in read_sources(repo, selected):
        source = file_entity(path)
        module = path.split("/", 1)[0] if "/" in path else "root"
        module_id = f"module:{module}"
        ref = entities[source]["evidence_refs"][0]
        entities.setdefault(module_id, {"id": module_id, "kind": "module", "path": module,
                                        "name": module, "language": "python", "status": "verified",
                                        "summary": f"Source group {module}", "evidence_refs": [ref]})
        relate("contains", module_id, source, f"{module} contains {path}", ref)
        try:
            tree = ast.parse(body, filename=path)
        except (SyntaxError, ValueError, UnicodeError):
            warnings.append(f"Could not parse {path}")
            continue
        for node in tree.body:
            if isinstance(node, (ast.ClassDef, ast.FunctionDef, ast.AsyncFunctionDef)):
                kind = "class" if isinstance(node, ast.ClassDef) else "function"
                ident = f"symbol:{path}#{node.name}:{node.lineno}"
                ref = remember(path, node.name, f"{kind} declaration", node.lineno)
                entities[ident] = {"id": ident, "kind": kind, "name": node.name, "path": path,
                                   "symbol": node.name, "language": "python", "status": "verified",
                                   "summary": f"{kind} declared at line {node.lineno}", "evidence_refs": [ref]}
                relate("contains", source, ident, node.name, ref)
        for node in ast.walk(tree):
            if not isinstance(node, (ast.Import, ast.ImportFrom)):
                continue
            for module_name in imported_modules(node, path):
                stem = module_name.replace(".", "/")
                target = next((p for p in (stem + ".py", stem + "/__init__.py") if p in files), None)
                if target:
                    ref = remember(path, module_name, f"Import maps to {target}", node.lineno)
                    relate("imports", source, file_entity(target), module_name, ref)

    return {
        "schema_version": 1,
        "collector": "source_read",
        "repo_path": repo.as_posix(),
        "repo_commit": commit,
        "collected_at": datetime.now(timezone.utc).isoformat(),
        "tool_version": sys.version.split()[0],
        "command": "Python AST scan of immutable Git blobs",
        "status": "partial" if warnings else "complete",
        "entities": [entities[key] for key in sorted(entities)],
        "relations": [relations[key] for key in sorted(relations)],
        "evidence": [evidence[key] for key in sorted(evidence)],
        "warnings": warnings,
    }


def main():
    if len(sys.argv) != 4:
        raise SystemExit("usage: collect_python_structure.py <repo> <commit> <new-output.json>")
    repo = Path(sys.argv[1]).resolve()
    output = Path(sys.argv[3]).resolve()
    try:
        if output.is_relative_to(repo):
            raise ValueError("Keep the output outside the source repository.")
        result = collect(repo, sys.argv[2])
        with output.open("x", encoding="utf-8", newline="\n") as stream:
            json.dump(result, stream, ensure_ascii=False, indent=2)
            stream.write("\n")
    except (OSError, ValueError, subprocess.SubprocessError) as error:
        print(str(error), file=sys.stderr)
        return 2
    print(json.dumps({"ok": True, "status": result["status"],
                      "entities": len(result["entities"]), "relations": len(result["relations"])}))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
