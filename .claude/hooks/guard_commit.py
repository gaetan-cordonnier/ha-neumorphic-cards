#!/usr/bin/env python3
"""PreToolUse (Bash) : avant git commit ou git push, exécute les contrôles de cohérence."""
import json
import os
import re
import subprocess
import sys

data = json.load(sys.stdin)
cmd = (data.get("tool_input") or {}).get("command", "")
if not re.search(r"\bgit\s+(commit|push)\b", cmd):
    sys.exit(0)

root = os.environ.get("CLAUDE_PROJECT_DIR", os.getcwd())
r = subprocess.run([sys.executable, "scripts/check_cards.py"], cwd=root, capture_output=True, text=True)
if r.returncode != 0:
    print("Contrôles des cartes en échec :\n" + r.stdout + r.stderr, file=sys.stderr)
    sys.exit(2)

branch = subprocess.run(["git", "rev-parse", "--abbrev-ref", "HEAD"], cwd=root, capture_output=True, text=True).stdout.strip()
is_push = re.search(r"\bgit\s+push\b", cmd)
to_main = branch in ("main", "master") or (is_push and re.search(r"\bmain\b|\bmaster\b", cmd))
if to_main:
    print(json.dumps({"hookSpecificOutput": {
        "hookEventName": "PreToolUse",
        "permissionDecision": "ask",
        "permissionDecisionReason": "Branche main : les développements se font sur develop, main ne reçoit que des fonctionnalités testées et validées. Confirmer.",
    }}))
