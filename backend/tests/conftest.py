import sys
from pathlib import Path

# make `game.*` importable the same way serve.py sees it
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "py"))
