#!/usr/bin/env python3
"""Build the single-file Embodied Intelligence Roadmap.

The source of truth is split across:
  src/template.html  HTML shell and placeholders
  src/styles.css     all CSS
  src/app.js         all client-side behaviour
  src/content/guide.json  curriculum content

The build is deterministic and uses only the Python standard library.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src"
DEFAULT_OUTPUT = ROOT / "dist" / "index.html"


class BuildError(RuntimeError):
    """Raised when a source file or placeholder is invalid."""


def _read(path: Path) -> str:
    return path.read_text(encoding="utf-8").replace("\r\n", "\n").replace("\r", "\n")


def render() -> str:
    """Return the complete standalone HTML document."""
    template = _read(SRC / "template.html")
    styles = _read(SRC / "styles.css").rstrip() + "\n"
    app = _read(SRC / "app.js").rstrip() + "\n"

    try:
        data = json.loads(_read(SRC / "content" / "guide.json"))
    except json.JSONDecodeError as exc:
        raise BuildError(f"invalid src/content/guide.json: {exc}") from exc

    # Escape closing tags so content can never terminate the JSON script block.
    data_text = json.dumps(data, ensure_ascii=False, indent=2) + "\n"
    data_text = data_text.replace("</", "<\\/")

    replacements = {
        "__STYLE__": styles,
        "__DATA__": data_text,
        "__APP__": app,
    }
    for token, value in replacements.items():
        if template.count(token) != 1:
            raise BuildError(f"template must contain exactly one {token} placeholder")
        template = template.replace(token, value)

    for token in replacements:
        if token in template:
            raise BuildError(f"unreplaced placeholder remains: {token}")
    return template


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--output",
        type=Path,
        default=DEFAULT_OUTPUT,
        help=f"output HTML path (default: {DEFAULT_OUTPUT})",
    )
    parser.add_argument(
        "--check",
        action="store_true",
        help="verify the output is up to date without writing it",
    )
    args = parser.parse_args(argv)

    try:
        html = render()
    except (OSError, BuildError) as exc:
        print(f"build failed: {exc}", file=sys.stderr)
        return 1

    output: Path = args.output
    if not output.is_absolute():
        output = (Path.cwd() / output).resolve()

    if args.check:
        if not output.exists():
            print(f"check failed: {output} has not been built", file=sys.stderr)
            return 1
        current = _read(output)
        if current != html:
            print(f"check failed: {output} is stale; run `python scripts/build.py`", file=sys.stderr)
            return 1
        print(f"ok: {output.name} is up to date ({len(html.encode('utf-8'))} bytes)")
        return 0

    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(html, encoding="utf-8", newline="\n")
    try:
        shown = output.relative_to(ROOT)
    except ValueError:
        shown = output
    print(f"built {shown} ({len(html.encode('utf-8'))} bytes)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
