"""Stable verification entry points for Portfolio Autopilot."""
import argparse
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("check", choices=("doctor", "test", "verify", "smoke"))
    args = parser.parse_args()
    commands = {
        "doctor": ["--version"],
        "test": ["--test"],
        "verify": ["scripts/evaluate.mjs", "scripts/build.mjs"],
        "smoke": ["scripts/build.mjs"],
    }
    node = shutil.which("node")
    if not node:
        return 1
    for command in commands[args.check]:
        result = subprocess.run([node, command], cwd=ROOT, check=False)
        if result.returncode:
            return result.returncode
    return 0


if __name__ == "__main__":
    sys.exit(main())
