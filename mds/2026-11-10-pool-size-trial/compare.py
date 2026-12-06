#!/usr/bin/env python3
"""compare.py -- summarize the pool-size trial and chart its queue time.

Reads queue-time.tsv from this script's directory, prints the md's result
table (GitHub-flavored markdown, one row per instance) and writes
queue-time.svg beside it. Output is deterministic, so a rerun on the same
data changes nothing.

Columns: Requests is the sum over the 5-minute buckets; p50 and p95 are
the median of the per-bucket values, rounded; Worst p95 is the highest
bucket p95.

Usage:
    python3 compare.py      no arguments; runs from any directory
"""
import csv
import os
import statistics
import sys

HERE = os.path.dirname(os.path.realpath(__file__))
TSV = os.path.join(HERE, "queue-time.tsv")
SVG = os.path.join(HERE, "queue-time.svg")
COLORS = {"api-1": "#257de0", "api-2": "#f47230"}  # blue/orange: colorblind-safe pair
INK, MUTED, GRID, AXIS = "#191919", "#666666", "#e7e7e7", "#c2c2c2"
W, H = 640, 320
LEFT, RIGHT, TOP, BOTTOM = 64, 500, 48, 264  # plot area edges


def load(path):
    """Return {instance: [row, ...]} in file order, numeric columns as ints."""
    by_instance = {}
    with open(path, newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f, delimiter="\t"):
            for k in ("pool_size", "requests", "queue_p50_ms", "queue_p95_ms"):
                row[k] = int(row[k])
            by_instance.setdefault(row["instance"], []).append(row)
    return by_instance


def table(by_instance):
    lines = ["| Instance | Pool size | Requests | Queue time p50 (ms) "
             "| Queue time p95 (ms) | Worst p95 (ms) |",
             "|---|--:|--:|--:|--:|--:|"]
    for name, rows in sorted(by_instance.items()):
        p50 = round(statistics.median(r["queue_p50_ms"] for r in rows))
        p95 = round(statistics.median(r["queue_p95_ms"] for r in rows))
        worst = max(r["queue_p95_ms"] for r in rows)
        requests = sum(r["requests"] for r in rows)
        lines.append(f"| {name} | {rows[0]['pool_size']} | {requests:,} "
                     f"| {p50} | {p95} | {worst} |")
    return "\n".join(lines) + "\n"


def chart(by_instance):
    minutes = [r["minute"] for r in next(iter(by_instance.values()))]
    peak = max(r["queue_p95_ms"] for rows in by_instance.values() for r in rows)
    ymax = -(-peak // 100) * 100  # round up to the next 100

    def x(i):
        return LEFT + i * (RIGHT - LEFT) / (len(minutes) - 1)

    def y(v):
        return BOTTOM - v * (BOTTOM - TOP) / ymax

    title = "Request queue time p95, 2026-11-09 evening peak"
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" '
           f'width="{W}" height="{H}" role="img" font-size="12" '
           'font-family="system-ui, -apple-system, \'Segoe UI\', sans-serif">',
           f"<title>{title}</title>",
           f'<rect width="{W}" height="{H}" fill="#ffffff"/>',
           f'<text x="16" y="26" font-size="15" font-weight="600" fill="{INK}">{title}</text>']
    for v in range(0, ymax + 1, 100):
        out.append(f'<line x1="{LEFT}" x2="{RIGHT}" y1="{y(v):.1f}" y2="{y(v):.1f}" '
                   f'stroke="{AXIS if v == 0 else GRID}" stroke-width="1"/>')
        out.append(f'<text x="{LEFT - 8}" y="{y(v) + 4:.1f}" text-anchor="end" '
                   f'fill="{MUTED}">{v}</text>')
    for i in range(0, len(minutes), 3):
        out.append(f'<text x="{x(i):.1f}" y="{BOTTOM + 18}" text-anchor="middle" '
                   f'fill="{MUTED}">{minutes[i]}</text>')
    out.append(f'<text x="{(LEFT + RIGHT) / 2:.1f}" y="{BOTTOM + 42}" text-anchor="middle" '
               f'fill="{MUTED}">Time (UTC), 5-minute buckets</text>')
    out.append(f'<text transform="rotate(-90)" x="{-(TOP + BOTTOM) / 2:.1f}" y="22" '
               f'text-anchor="middle" fill="{MUTED}">Queue time p95 (ms)</text>')
    for name, rows in sorted(by_instance.items()):
        color = COLORS[name]
        pts = " ".join(f"{x(i):.1f},{y(r['queue_p95_ms']):.1f}" for i, r in enumerate(rows))
        ex, ey = x(len(rows) - 1), y(rows[-1]["queue_p95_ms"])
        out.append(f'<polyline points="{pts}" fill="none" stroke="{color}" stroke-width="2" '
                   'stroke-linejoin="round" stroke-linecap="round"/>')
        out.append(f'<circle cx="{ex:.1f}" cy="{ey:.1f}" r="4" fill="{color}" '
                   'stroke="#ffffff" stroke-width="2"/>')
        out.append(f'<text x="{ex + 10:.1f}" y="{ey + 4:.1f}" fill="{INK}">'
                   f"{name}, pool {rows[0]['pool_size']}</text>")
    out.append("</svg>")
    return "\n".join(out) + "\n"


def main():
    by_instance = load(TSV)
    sys.stdout.write(table(by_instance))
    with open(SVG, "w", encoding="utf-8") as f:
        f.write(chart(by_instance))
    return 0


if __name__ == "__main__":
    sys.exit(main())
