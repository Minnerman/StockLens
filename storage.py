"""Location shared by the desktop app and optional offline import tools."""
import os
from pathlib import Path

HOME = Path(os.environ.get("STOCKLENS_HOME") or Path.home() / ".stocklens").expanduser().resolve()
DATA = HOME / "data"
