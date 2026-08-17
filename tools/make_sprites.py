#!/usr/bin/env python3
"""从一张参考图中裁剪桌宠精灵图并去除纯色背景。

用法：
  python3 tools/make_sprites.py --input 参考图.png

默认裁剪框对应项目随附的六宫格参考图（正视图 + 张嘴图）。
换自己的素材时，用 --idle-box / --scream-box 调整裁剪区域
（格式：x0,y0,x1,y1，单位为原图像素）。

依赖：Pillow、numpy（pip install pillow numpy）
"""

import argparse
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

TARGET_HEIGHT = 460


def border_flood_mask(dist: np.ndarray, tolerance: float) -> np.ndarray:
    """返回可从图像边界到达、且与背景色距离不超过 tolerance 的像素掩码。"""
    h, w = dist.shape
    visited = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()
    for x in range(w):
        for y in (0, h - 1):
            if dist[y, x] <= tolerance and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if dist[y, x] <= tolerance and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))
    while q:
        y, x = q.popleft()
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and dist[ny, nx] <= tolerance:
                visited[ny, nx] = True
                q.append((ny, nx))
    return visited


def process(src: Image.Image, box: tuple[int, int, int, int], out_path: Path, tolerance: float) -> None:
    img = src.crop(box)
    px = np.asarray(img).astype(np.int16)
    h, w, _ = px.shape

    ring = np.concatenate([px[0, :, :], px[-1, :, :], px[:, 0, :], px[:, -1, :]])
    bg = np.median(ring, axis=0)
    dist = np.abs(px - bg).sum(axis=2)

    bg_mask = border_flood_mask(dist, tolerance)
    ys, xs = np.where(~bg_mask)
    if len(ys) == 0:
        raise SystemExit(f"{out_path.name}: 裁剪框内没有检测到前景，请调整 --box 参数")
    pad = 4
    cy0, cx0 = max(0, int(ys.min()) - pad), max(0, int(xs.min()) - pad)
    cy1, cx1 = min(h, int(ys.max()) + 1 + pad), min(w, int(xs.max()) + 1 + pad)

    rgb = px[cy0:cy1, cx0:cx1].astype(np.uint8)
    alpha = (~bg_mask[cy0:cy1, cx0:cx1]).astype(np.uint8) * 255

    out = Image.fromarray(np.dstack([rgb, alpha]))
    out.putalpha(out.getchannel("A").filter(ImageFilter.GaussianBlur(1.2)))

    scale = TARGET_HEIGHT / out.height
    out = out.resize((max(1, round(out.width * scale)), TARGET_HEIGHT), Image.LANCZOS)
    out.save(out_path, quality=88, method=6)
    print(out_path.name, out.size)


def parse_box(text: str) -> tuple[int, int, int, int]:
    parts = [int(v) for v in text.split(",")]
    if len(parts) != 4:
        raise argparse.ArgumentTypeError("格式应为 x0,y0,x1,y1")
    return (parts[0], parts[1], parts[2], parts[3])


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--input", required=True, help="参考图路径")
    parser.add_argument("--outdir", default="assets", help="输出目录（默认 assets/）")
    parser.add_argument("--idle-box", type=parse_box, default=(90, 165, 410, 650), help="待机图裁剪框 x0,y0,x1,y1")
    parser.add_argument("--scream-box", type=parse_box, default=(880, 695, 1170, 1145), help="尖叫图裁剪框 x0,y0,x1,y1")
    parser.add_argument("--tolerance", type=float, default=90.0, help="背景去除容差（默认 90）")
    args = parser.parse_args()

    src = Image.open(args.input).convert("RGB")
    outdir = Path(args.outdir)
    outdir.mkdir(parents=True, exist_ok=True)
    process(src, args.idle_box, outdir / "idle.webp", args.tolerance)
    process(src, args.scream_box, outdir / "scream.webp", args.tolerance)


if __name__ == "__main__":
    main()
