"""Liest nur numerische Tagesgruppen über stdin. Keine Rohdaten im Website-Repo ablegen."""
import json
import sys
from bisect import bisect_right
from pathlib import Path
from random import SystemRandom

from sculptures import LEVELS, RARE_DAYS, validate, validate_days


def prepare(rows, merges):
    activity = validate_days(rows, merges, public=False)
    rare = {i for i, count in activity.items() if count <= RARE_DAYS}
    # Eine einzelne „Gruppe“ würde genau die seltenste Signatur herausstellen.
    if len(rare) == 1 and len(activity) > 1:
        rare.add(min(activity.keys() - rare, key=activity.get))
    ids = sorted(activity.keys() - rare)
    SystemRandom().shuffle(ids)
    numbers = {key: i for i, key in enumerate(ids, 1)}
    group = len(ids) + 1
    numbers.update(dict.fromkeys(rare, group))

    days = []
    posts = requests = 0
    for info, bins, actors, links in rows:
        together = {}
        for key, n, asks, flags in actors:
            posts += n
            requests += asks
            if not n:
                continue  # Ohne eigenen Beitrag nur in der Gesamtzahl der Anfragen.
            actor = together.setdefault(numbers[key], [0, 0, 0])
            actor[0] += n
            actor[1] |= int(asks > 0)
            actor[2] |= flags
        trails = [[key, bisect_right(LEVELS, n), asked, flags]
                  for key, (n, asked, flags) in sorted(together.items())]
        pairs = {}
        for a, b, weight in links:
            left, right = sorted((numbers[a], numbers[b]))
            if left == right or not bins:
                continue
            # Mehrere seltene Signaturen können am selben Vorgang beteiligt sein.
            # Bei der Sammelspur nur das Vorliegen der Verbindung festhalten.
            pairs[left, right] = 1 if right == group else bisect_right(LEVELS, weight)
        edges = [[a, b, weight] for (a, b), weight in sorted(pairs.items())]
        days.append([info, bins, trails, edges])
    data = {"sources": len(activity), "grouped": len(rare), "posts": posts,
            "requests": requests, "days": days}
    validate(data, merges)
    return data


def main():
    source = Path(__file__).resolve().parent
    merges = json.loads((source / "rose-data.json").read_text(encoding="utf-8"))["merges"]
    data = prepare(json.load(sys.stdin), merges)
    days = data.pop("days")
    compact = ",\n".join("    " + json.dumps(day, separators=(",", ":")) for day in days)
    text = json.dumps(data, indent=2).removesuffix("\n}") + ',\n  "days": [\n' + compact + '\n  ]\n}\n'
    (source / "sculptures.json").write_text(text, encoding="utf-8")


if __name__ == "__main__":
    main()
