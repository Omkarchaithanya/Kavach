#!/usr/bin/env python3
"""Package source, tests, documentation and measured artifacts; never include credentials."""
from __future__ import annotations
import argparse
import hashlib
import os
from pathlib import Path
import zipfile


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", type=Path, default=Path("../RETRACE-KAVACH-source.zip"))
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    out = args.out.resolve()
    out.parent.mkdir(parents=True, exist_ok=True)
    excluded = {".git", "node_modules", "dist", "__pycache__", ".cache"}
    secrets = [v.encode() for k, v in os.environ.items() if any(part in k for part in ("KEY", "TOKEN", "SECRET")) and len(v) >= 16]
    files = []
    for directory, dirs, names in os.walk(root):
        dirs[:] = [name for name in dirs if name not in excluded]
        for name in names:
            path = Path(directory) / name
            if path.is_symlink() or path == out or name.endswith((".zip", ".pyc")):
                continue
            if (name == ".env" or name.startswith(".env.")) and name != ".env.example":
                continue
            data = path.read_bytes()
            if any(secret in data for secret in secrets):
                raise SystemExit(f"Refusing archive: environment credential detected in {path.relative_to(root)}")
            files.append((path, data))
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as archive:
        for path, data in sorted(files):
            archive.writestr("retrace/" + str(path.relative_to(root)), data)
    with zipfile.ZipFile(out) as archive:
        if archive.testzip() is not None:
            raise SystemExit("Archive integrity failed")
    print(f"Archive: {out}; files: {len(files)}; bytes: {out.stat().st_size}; sha256: {hashlib.sha256(out.read_bytes()).hexdigest()}")


if __name__ == "__main__":
    main()
