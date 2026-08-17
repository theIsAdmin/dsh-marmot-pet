#!/usr/bin/env python3
"""Build self-contained distributable plugin halves.

Reads src/host.js + src/client.js and assets/{idle,scream}.webp,
injects the sprites as base64 into the Host half, and writes:

  dist/marmot-pet.host.js    -> cordis_define 的 code.host
  dist/marmot-pet.client.js  -> cordis_define 的 code.client
"""

import base64
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def b64(name: str) -> str:
    data = (ROOT / "assets" / name).read_bytes()
    return base64.b64encode(data).decode("ascii")


def main() -> None:
    sprites_literal = "{\n  idle: '%s',\n  scream: '%s',\n}" % (b64("idle.webp"), b64("scream.webp"))

    host_src = (ROOT / "src" / "host.js").read_text(encoding="utf-8")
    if "__MARMOT_SPRITES_B64__" not in host_src:
        raise SystemExit("src/host.js 缺少 __MARMOT_SPRITES_B64__ 占位符")
    host_out = host_src.replace("__MARMOT_SPRITES_B64__", sprites_literal)

    client_out = (ROOT / "src" / "client.js").read_text(encoding="utf-8")

    dist = ROOT / "dist"
    dist.mkdir(exist_ok=True)
    (dist / "marmot-pet.host.js").write_text(host_out, encoding="utf-8")
    (dist / "marmot-pet.client.js").write_text(client_out, encoding="utf-8")
    for name in ("marmot-pet.host.js", "marmot-pet.client.js"):
        print(name, (dist / name).stat().st_size, "bytes")


if __name__ == "__main__":
    main()
