"""Gemeinsame Kennzahlen für Startseite, Praxisbericht und Punktgrafik."""
from datetime import datetime
from math import ceil

LIMITS = ("4", "8", "24", "48")
GROUPS = ("work", "project", "app", "large")
COUNTS = {"opened", "merged_under_24h", "app_prs", "app_with_tests", "app_fast_with_tests",
          "large_prs", "completed", "sample", "passed", "skipped"}


def validate_report(data):
    """Im öffentlichen Bericht nur den Zeitpunkt und die vorgesehenen Zahlen erlauben."""
    def counts(values, keys):
        return (type(values) is dict and set(values) == set(keys)
                and all(type(n) is int and n >= 0 for n in values.values()))

    if (type(data) is not dict or set(data) != COUNTS | {"as_of", "minutes", "under_hours",
                                                          "unchanged_test_ranks", "lines"}
            or type(data["as_of"]) is not str
            or not counts({k: data[k] for k in COUNTS}, COUNTS)
            or not counts(data["under_hours"], LIMITS)
            or not counts(data["lines"], ("code", "checks", "docs", "total"))
            or type(data["minutes"]) is not dict or set(data["minutes"]) != set(GROUPS)
            or not all(counts(times, ("median", "mean")) for times in data["minutes"].values())
            or type(data["unchanged_test_ranks"]) is not list
            or any(type(n) is not int for n in data["unchanged_test_ranks"])):
        raise ValueError("Ungültige Berichtsdaten")


def dots(count):
    """44 Zeichen pro Zeile, die letzte Zeile nur bis zum letzten Paket füllen."""
    rows, rest = divmod(count, 44)
    tail = f"H{rest * 12}V{(rows + 1) * 12}" if rest else ""
    return f"M0 0H528V{rows * 12}{tail}H0Z"


def report_fields(data, end, merged, linked, lang, separator, hours, minutes):
    validate_report(data)
    stamp = datetime.fromisoformat(data["as_of"])
    if stamp.tzinfo is None or stamp.date().isoformat() != end:
        raise ValueError("Projektbericht und Skulpturen brauchen denselben Datenstand.")
    sample, app = data["sample"], data["app_prs"]
    if not (0 < sample <= linked <= data["completed"] and
            0 <= data["merged_under_24h"] <= merged <= data["opened"] and
            0 <= data["app_fast_with_tests"] <= data["app_with_tests"] <= app <= merged and
            0 < app and 0 <= data["large_prs"] <= merged):
        raise ValueError("Widersprüchliche Paket- oder PR-Zahlen")

    def number(n):
        return f"{n:,}".replace(",", separator)

    def percent(n, total):
        pct = f"{100 * n / total:.1f}"
        space = {"fr": "\u00a0", "de": "\u2009"}.get(lang, "")
        return pct.replace(".", "." if lang == "en" else ",") + space + "%"

    fields = {k: number(data[k]) for k in ("opened", "merged_under_24h", "app_with_tests",
                                            "app_fast_with_tests", "completed", "sample", "skipped")}
    fields.update(
        as_of=stamp.isoformat(),
        snapshot_time=stamp.strftime({"fr": "%H h %M", "nl": "%H.%M"}.get(lang, "%H:%M")),
        non_app_work=number(linked - sample), app_prs_count=number(app),
        large_prs_count=number(data["large_prs"]), passed_count=number(data["passed"]),
        maintenance_rate=percent(data["app_with_tests"], app),
        dot_height=ceil(sample / 44) * 12, dot_all=dots(sample),
    )
    fields["test_percentage"] = fields["maintenance_rate"].rstrip("%\u00a0\u2009")
    for key in ("code", "checks", "docs", "total"):
        fields[f"line_{key}"] = number(data["lines"][key])

    for group in GROUPS:
        for measure in ("median", "mean"):
            value = data["minutes"][group][measure]
            key = f"{group}_{measure}"
            h, m = divmod(value, 60)
            if group == "work":
                fields[key] = f"{h} <span>{hours}</span> {m:02} <span>{minutes}</span>"
            elif measure == "median" and group in ("app", "project"):
                fields[key + "_min"] = str(value)
            else:
                fields[key] = f"{h} {hours} {m:02} {minutes}"

    # Positionen sind einsbasiert und nach der tatsächlichen Dauer geordnet.
    ranks = data["unchanged_test_ranks"]
    limits = data["under_hours"]
    counts = [limits[h] for h in LIMITS]
    if (counts != sorted(counts) or not 0 <= counts[0] <= counts[-1] <= sample or
            ranks != sorted(set(ranks)) or any(not 1 <= r <= counts[-1] for r in ranks)):
        raise ValueError("Ungültige Zeitgrenzen oder Rautenpositionen")
    diamonds = []
    for rank in ranks:
        first = next(h for h in LIMITS if rank <= limits[h])
        cls = "" if first == "4" else f' class="ab{first}"'
        row, col = divmod(rank - 1, 44)
        diamonds.append(f'          <use{cls} href="#raute" x="{col * 12 + 6}" y="{row * 12 + 6}"/>')
    fields["diamonds"] = "\n".join(diamonds)
    for h in LIMITS:
        count = limits[h]
        missing = sum(rank <= count for rank in ranks)
        fields[f"dot_{h}"] = dots(count)
        fields[f"under{h}"] = number(count)
        fields[f"tested_count{h}"] = number(count - missing)
        fields[f"missing{h}"] = number(missing)
        fields[f"later_count{h}"] = number(sample - count)
        fields[f"percent{h}"] = percent(count, sample)
        fields[f"tested_percent{h}"] = percent(count - missing, sample)
    fields["day_share"] = fields["tested_percent24"]
    return fields
