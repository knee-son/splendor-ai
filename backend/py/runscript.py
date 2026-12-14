import importlib
import sys
from pathlib import Path

# runs a script in ./utils by its file name, e.g. `generate_cards_json`;
# each script exposes run() or main()
UTILS = Path(__file__).resolve().parent / "utils"
names = sorted(p.stem for p in UTILS.glob("*.py") if p.stem != "__init__")

if len(sys.argv) < 2 or sys.argv[1] not in names:
    raise SystemExit(f"usage: runscript <{'|'.join(names)}>")

cmd = sys.argv[1]
module = importlib.import_module(f"utils.{cmd}")
fn = getattr(module, "run", None) or getattr(module, "main", None)
if fn is None:
    raise SystemExit(f"utils/{cmd}.py has no run() or main()")

print(f"Running {cmd} ...")
fn()
