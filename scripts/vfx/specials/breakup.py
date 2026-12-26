"""How a solid thing of a special goes to pieces: irregular shards that shrink, never a row of holes."""
import numpy as np

from pixel_kit import XX, YY


def shards(gone, size=22, seed=1):
    """What is left of the picture when `gone` (0 to 1) of it is lost: a mask."""
    if gone <= 0:
        return np.ones_like(XX, bool)
    rng = np.random.default_rng(seed)
    cols, rows = int(XX.max() // size) + 3, int(YY.max() // size) + 3
    px, py = rng.random((rows, cols)), rng.random((rows, cols))
    order = rng.random((rows, cols))
    gx, gy = (XX // size).astype(int), (YY // size).astype(int)
    near, next_, own = np.full(XX.shape, 1e9), np.full(XX.shape, 1e9), np.zeros(XX.shape)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            ix, iy = np.clip(gx + dx, 0, cols - 1), np.clip(gy + dy, 0, rows - 1)
            d = np.hypot(XX - (gx + dx + px[iy, ix]) * size, YY - (gy + dy + py[iy, ix]) * size)
            closer = d < near
            next_ = np.where(closer, near, np.minimum(next_, d))
            own = np.where(closer, order[iy, ix], own)
            near = np.where(closer, d, near)
    # Shards go one after the other, and the gaps between those that are left open.
    return (own > gone * 1.05 - 0.1) & (next_ - near > gone * size * 0.42)
