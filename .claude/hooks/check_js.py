#!/usr/bin/env python3
"""PostToolUse (Edit|Write|MultiEdit) : après modification de la carte ou du README, lance les contrôles."""
import json
import os
import subprocess
import sys

data = json.load(sys.stdin)
path = (data.get("tool_input") or {}).get("file_path", "").replace("\\", "/")
if not (path.endswith("dist/neumorphic-cards.js") or path.endswith("/README.md")):
    sys.exit(0)

root = os.environ.get("CLAUDE_PROJECT_DIR", os.getcwd())
r = subprocess.run([sys.executable, "scripts/check_cards.py"], cwd=root, capture_output=True, text=True)
out = (r.stdout + r.stderr).strip()
if r.returncode != 0:
    print(out, file=sys.stderr)
    sys.exit(2)
print(out)
