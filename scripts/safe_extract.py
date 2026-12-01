#!/usr/bin/env python3
"""Extract a downloaded checkpoint archive without path traversal or special files."""
from __future__ import annotations

import argparse
import os
import tarfile
from pathlib import Path


def safe_member_path(destination: Path, member_name: str) -> Path:
    if not member_name or member_name.startswith("/"):
        raise ValueError(f"unsafe archive member: {member_name!r}")
    target = (destination / member_name).resolve()
    root = destination.resolve()
    if target != root and root not in target.parents:
        raise ValueError(f"archive traversal rejected: {member_name!r}")
    return target


def extract(archive: Path, destination: Path) -> None:
    destination.mkdir(parents=True, exist_ok=True)
    with tarfile.open(archive, mode="r:*") as tar:
        members = tar.getmembers()
        for member in members:
            target = safe_member_path(destination, member.name)
            if member.issym() or member.islnk() or not (member.isdir() or member.isfile()):
                raise ValueError(f"refusing link or special archive member: {member.name!r}")
            if member.isdir():
                target.mkdir(parents=True, exist_ok=True)
                continue
            target.parent.mkdir(parents=True, exist_ok=True)
            source = tar.extractfile(member)
            if source is None:
                raise ValueError(f"archive member has no readable payload: {member.name!r}")
            with target.open("wb") as output:
                while chunk := source.read(1024 * 1024):
                    output.write(chunk)
            os.chmod(target, member.mode & 0o777)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("archive", type=Path)
    parser.add_argument("destination", type=Path)
    args = parser.parse_args()
    extract(args.archive, args.destination)
    print(f"extracted safely to {args.destination}")
