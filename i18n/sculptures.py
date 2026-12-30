"""Prüft die öffentlichen Tagesdaten vor dem Einbetten in die HTML-Seiten."""
import json
from collections import Counter
from pathlib import Path

# Untergrenzen der öffentlichen Beitragsstufen. Stufe 0 bedeutet keine Aktivität.
LEVELS = (1, 4, 8, 16, 32, 64, 128)
RARE_DAYS = 3
MAX_TRACKS = 64  # Erster reservierter Filterindex in sculptures.js (Spuren ab 0).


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


def validate_days(rows, merges, public):
    """Prüft gemeinsame Zählregeln und trennt Rohzahlen von öffentlichen Stufen."""
    if type(rows) is not list or len(rows) != len(merges):
        raise ValueError("Ungültige Anzahl Kalendertage")
    tracks = Counter()
    for row, prs in zip(rows, merges):
        if type(row) is not list or len(row) != 4:
            raise ValueError("Ungültige Tagesstruktur")
        info, bins, actors, links = row
        votes, runs, marked, children, quick = integers(info, 5)
        count = work = reviewed = versions = 0
        for size, depth, n in groups(bins):
            if size > 4 or depth > votes or not n:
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
        for track, volume, asks, flags in groups(actors, 4):
            if not track or track in active or flags > 3:
                raise ValueError("Ungültige oder doppelte Spur")
            # Eine erhaltene Anfrage ist noch kein eigener Beitrag.
            if not volume and (public or not asks or flags):
                raise ValueError("Nur im Eingang dürfen reine Anfragen stehen")
            if public and (volume > len(LEVELS) or asks > 1):
                raise ValueError("Nur Beitragsstufe und Anfrageindikator veröffentlichen")
            active[track] = volume
            if volume:
                tracks[track] += 1
        if prs and not any(active.values()):
            raise ValueError("Übernahmetag ohne Spur")
        for a, b, weight in groups(links):
            if (not a < b or a not in active or b not in active or
                    not 1 <= weight <= min(active[a], active[b])):
                raise ValueError("Ungültige Verbindung")
            if public and not prs:
                raise ValueError("Ohne Abschnitt werden keine Bögen veröffentlicht")
    return tracks


def validate(data, merges):
    """Nur diese reduzierte Fassung darf im öffentlichen Repository liegen."""
    if type(data) is not dict or set(data) != {"sources", "grouped", "posts", "requests", "days"}:
        raise ValueError("Erwartet werden geschützte Tagesdaten und vier Gesamtsummen")
    sources, grouped, posts, requests = integers(
        [data[k] for k in ("sources", "grouped", "posts", "requests")], 4)
    count = sources - grouped + int(grouped > 0)
    if grouped > sources or grouped == 1 or not 1 <= count <= MAX_TRACKS:
        raise ValueError("Ungültige Zahl von Einzel- oder Sammelspuren")
    rows = data["days"]
    tracks = validate_days(rows, merges, public=True)
    if set(tracks) != set(range(1, count + 1)):
        raise ValueError("Spuren stimmen nicht mit der Legende überein")
    for number, days in tracks.items():
        if days <= RARE_DAYS and not (grouped and number == count):
            raise ValueError("Seltene Signaturen dürfen nicht einzeln erscheinen")
    actors = [item for day in rows for item in day[2]]
    if (sum(LEVELS[tier - 1] for _, tier, _, _ in actors) > posts or
            sum(asked for _, _, asked, _ in actors) > requests):
        raise ValueError("Gesamtsumme liegt unter den Mindestwerten der Stufen")
    if grouped and any(b == count and weight != 1 for day in rows for _, b, weight in day[3]):
        raise ValueError("Bei der Sammelspur nur das Vorliegen eines Bogens zeigen")


def classes(rows):
    return [
        (sum(n for row in rows for s, d, n in row[1] if s == size and d > 1),
         sum(n for row in rows for s, d, n in row[1] if s == size))
        for size in range(1, 5)
    ]


def records(merges):
    data = json.loads(Path(__file__).with_name("sculptures.json").read_text(encoding="utf-8"))
    validate(data, merges)
    rows = data["days"]
    bins = [entry for row in rows for entry in row[1]]
    return {
        "sculpture_data": json.dumps(rows, separators=(",", ":")),
        "levels": " ".join(map(str, LEVELS)),
        "grouped": data["grouped"],
        "individuals": data["sources"] - data["grouped"],
        "total_signatures": data["sources"],
        "total_posts": data["posts"],
        "total_requests": data["requests"],
        "total_votes": sum(row[0][0] for row in rows),
        "total_runs": sum(row[0][1] for row in rows),
        "total_marked": sum(row[0][2] for row in rows),
        "total_versions": sum(depth * n for _, depth, n in bins),
        "total_reviewed": sum(n for _, depth, n in bins if depth),
        "total_unmarked": sum(n for _, depth, n in bins if not depth),
        "total_work": sum(n for size, _, n in bins if size),
        "total_chambers": sum(bool(row[1]) for row in rows),
        "total_arches": sum(len(row[3]) for row in rows),
        "classes": classes(rows),
        "periods": (classes(rows[:len(rows) // 2]), classes(rows[len(rows) // 2:])),
    }
