"""Prüft die öffentliche Zahlenstruktur vor dem Einbetten in die HTML-Seiten."""
import json
from pathlib import Path


def integers(row, length, minimum=0):
    if (type(row) is not list or len(row) != length or
            any(type(n) is not int or n < minimum or n > 100_000 for n in row)):
        raise ValueError("Nur begrenzte, nichtnegative Ganzzahlen sind zulässig.")
    return row


def groups(rows, width=3):
    if type(rows) is not list:
        raise ValueError("Ungültige Gruppe")
    seen = set()
    for row in rows:
        a, b, *rest = integers(row, width)
        if (a, b) in seen:
            raise ValueError("Doppelte Gruppe")
        seen.add((a, b))
        yield a, b, *rest


def validate(rows, merges):
    """Erlaubt nur die vier Zahlenfelder pro Tag und prüft sie gegen die Rose."""
    if type(rows) is not list or len(rows) != len(merges):
        raise ValueError("Ungültige Anzahl Kalendertage")
    tracks = set()
    for row, prs in zip(rows, merges):
        if type(row) is not list or len(row) != 4:
            raise ValueError("Ungültige Tagesstruktur")
        info, bins, actors, links = row
        votes, runs, marked, children, quick = integers(info, 5)
        count = work = reviewed = versions = 0
        for size, depth, n in groups(bins):
            if size > 4 or depth > 9 or not n:
                raise ValueError("Ungültige Größen- oder Prüfklasse")
            count += n
            work += n if size else 0
            reviewed += n if depth else 0
            versions += n * depth
        if count != prs or quick > work or children > prs:
            raise ValueError("Übernahmen oder Aufträge weichen ab")
        if (votes < versions or bool(votes) != bool(versions) or marked > reviewed
                or marked > runs or bool(runs) != bool(marked)):
            raise ValueError("Widersprüchliche Prüfsummen")
        active = {}
        for track, posts, _, flags in groups(actors, 4):
            if not 1 <= track <= 29 or track in active or not posts or flags > 3:
                raise ValueError("Ungültige oder doppelte Spur")
            active[track] = posts
        # Der aktuelle Entwurf braucht genau einen Abschnitt je Übernahmetag.
        if bool(active) != bool(prs):
            raise ValueError("Aktivität ohne Abschnitt oder Abschnitt ohne Aktivität")
        tracks.update(active)
        for a, b, threads in groups(links):
            if (not a < b or a not in active or b not in active or
                    not 1 <= threads <= min(active[a], active[b])):
                raise ValueError("Ungültige Verbindung")
    if tracks != set(range(1, 30)):
        raise ValueError("Spuren stimmen nicht mit der Legende überein")


def records(merges):
    rows = json.loads(Path(__file__).with_name("sculptures.json").read_text(encoding="utf-8"))
    validate(rows, merges)
    return {
        "sculpture_data": json.dumps(rows, separators=(",", ":")),
        "total_votes": sum(row[0][0] for row in rows),
        "total_arches": sum(len(row[3]) for row in rows),
        "classes": [
            (sum(n for row in rows for s, d, n in row[1] if s == size and d > 1),
             sum(n for row in rows for s, d, n in row[1] if s == size))
            for size in range(1, 5)
        ],
    }
