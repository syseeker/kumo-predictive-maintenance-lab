"""Optionally cache the unmodified NVIDIA documentation figures for offline use."""

import hashlib
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def main():
    figures = json.loads((ROOT / "web/src/lib/figures.json").read_text())
    directory = ROOT / "data/figures"
    directory.mkdir(exist_ok=True, parents=True)
    for lesson, figure in figures.items():
        url = figure["url"]
        if not url.startswith("https://docs.nvidia.com/sdgm/_fern-files/"):
            raise ValueError("Expected an NVIDIA documentation figure")
        data = subprocess.check_output(
            [
                "curl",
                "--disable",
                "--fail",
                "--silent",
                "--show-error",
                "--max-time",
                "30",
                url,
            ]
        )
        if hashlib.sha256(data).hexdigest() != figure["sha256"]:
            raise ValueError(
                f"Review NVIDIA’s updated figure for {lesson} before replacing it."
            )
        (directory / (lesson + Path(url).suffix)).write_bytes(data)
        print(lesson, "verified")


if __name__ == "__main__":
    main()
