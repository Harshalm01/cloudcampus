"""Helper to load engine modules from hyphenated subdirectories cleanly."""

from __future__ import annotations

import importlib.util
import sys
from pathlib import Path

_ENGINES_DIR = Path(__file__).resolve().parent


def load_engine_module(subdir: str, filename: str):
    module_name = f"engines_{subdir.replace('-', '_')}_{filename}"
    if module_name in sys.modules:
        return sys.modules[module_name]

    path = _ENGINES_DIR / subdir / f"{filename}.py"
    spec = importlib.util.spec_from_file_location(module_name, path)
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    sys.modules[module_name] = mod
    spec.loader.exec_module(mod)
    return mod

