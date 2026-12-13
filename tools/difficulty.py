"""Rates Genius Square puzzles by how hard they are to solve systematically.

The measure is the number of piece placements a canonical exact-cover search
tries before finding the single solution: fill the lowest empty cell first,
trying every piece/orientation that covers it. Little backtracking means the
board falls into place; a lot means many plausible starts turn out wrong.
"""

import json
import sys
from pathlib import Path

SIZE = 6
CELLS = SIZE * SIZE

# Base shapes as (row, col) offsets, keyed by the letters used in puzzles.json.
BASE = {
    "a": [(0, 0)],                                    # single
    "b": [(0, 0), (0, 1)],                            # domino
    "c": [(0, 0), (0, 1), (0, 2)],                    # 3 in a line
    "d": [(0, 0), (1, 0), (1, 1)],                    # corner
    "e": [(0, 0), (0, 1), (1, 0), (1, 1)],            # square
    "f": [(0, 0), (0, 1), (0, 2), (1, 1)],            # T
    "g": [(0, 1), (0, 2), (1, 0), (1, 1)],            # S
    "h": [(0, 0), (1, 0), (2, 0), (2, 1)],            # L
    "i": [(0, 0), (0, 1), (0, 2), (0, 3)],            # 4 in a line
}
PIECES = list(BASE)


def orientations(cells):
    """All distinct rotations and reflections, normalised to the origin."""
    seen, out = set(), []
    for flip in (False, True):
        cur = [(r, -c if flip else c) for r, c in cells]
        for _ in range(4):
            cur = [(c, -r) for r, c in cur]  # rotate 90°
            lo_r, lo_c = min(r for r, _ in cur), min(c for _, c in cur)
            norm = tuple(sorted((r - lo_r, c - lo_c) for r, c in cur))
            if norm not in seen:
                seen.add(norm)
                out.append(norm)
    return out


def placements():
    """For each piece: every board position as a bitmask, grouped by cell."""
    by_piece = {}
    for name, base in BASE.items():
        masks = []
        for shape in orientations(base):
            h = max(r for r, _ in shape) + 1
            w = max(c for _, c in shape) + 1
            for top in range(SIZE - h + 1):
                for left in range(SIZE - w + 1):
                    mask = 0
                    for r, c in shape:
                        mask |= 1 << ((top + r) * SIZE + left + c)
                    masks.append(mask)
        by_piece[name] = masks
    # Index by the lowest cell each placement covers, for the search below.
    by_cell = [[] for _ in range(CELLS)]
    for pi, name in enumerate(PIECES):
        for mask in by_piece[name]:
            by_cell[(mask & -mask).bit_length() - 1].append((pi, mask))
    return by_piece, by_cell


BY_PIECE, BY_CELL = placements()
FULL = (1 << CELLS) - 1


def solve(blockers, count_all=False):
    """Returns (solutions found, placements tried). Stops at 2 solutions
    unless count_all, which is enough to prove uniqueness."""
    stats = [0, 0]  # solutions, nodes

    def rec(occupied, used):
        if occupied == FULL:
            stats[0] += 1
            return
        # Lowest empty cell: every solution must cover it.
        cell = (~occupied & FULL)
        cell = (cell & -cell).bit_length() - 1
        for pi, mask in BY_CELL[cell]:
            if used >> pi & 1 or mask & occupied:
                continue
            stats[1] += 1
            rec(occupied | mask, used | 1 << pi)
            if not count_all and stats[0] >= 2:
                return

    rec(blockers, 0)
    return stats[0], stats[1]


def blocker_mask(puzzle: str) -> int:
    return sum(1 << i for i, ch in enumerate(puzzle) if ch == "x")


def main():
    data = json.loads(Path(sys.argv[1]).read_text())
    n = int(sys.argv[2]) if len(sys.argv) > 2 else 40
    step = max(1, len(data) // n)
    sample = [(i + 1, data[i]) for i in range(0, len(data), step)][:n]

    # The generated orientations must cover every placement in the data.
    for _, cells in sample:
        for name in PIECES:
            mask = sum(1 << i for i, ch in enumerate(cells) if ch == name)
            assert mask in BY_PIECE[name], f"unknown placement for {name}"

    out = []
    for num, cells in sample:
        sols, nodes = solve(blocker_mask(cells))
        assert sols == 1, f"puzzle {num} has {sols} solutions, expected 1"
        out.append({"puzzle": num, "nodes": nodes})
    print(json.dumps(out))


if __name__ == "__main__":
    main()


# Rebuild the ratings after changing the measure:
#   python3 tools/difficulty.py src/data/puzzles.json 800 > tools/raw.json
# then re-band into src/data/stars.json (five equal groups, 1-5 stars).
