#!/usr/bin/env python3
"""PostToolUse hook: after Claude edits a .ts file, run the TypeScript compiler and report errors
back to Claude (exit 2) so it fixes them right away."""
import json, os, subprocess, sys

try:
    data = json.load(sys.stdin)
except Exception:
    sys.exit(0)
path = (data.get("tool_input") or {}).get("file_path", "")
if not path.endswith(".ts"):
    sys.exit(0)
root = os.environ.get("CLAUDE_PROJECT_DIR") or os.getcwd()
if not os.path.exists(os.path.join(root, "node_modules", ".bin", "tsc")):
    sys.exit(0)  # dependencies not installed yet
r = subprocess.run([os.path.join(root, "node_modules", ".bin", "tsc"), "--noEmit", "-p", root], capture_output=True, text=True, timeout=120)
if r.returncode != 0:
    print("TypeScript errors after your edit:\n" + "\n".join(r.stdout.strip().splitlines()[:20]), file=sys.stderr)
    sys.exit(2)
sys.exit(0)
