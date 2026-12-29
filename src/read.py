"""Reads every raw file into one table of matches: data/processed/matches.csv. Run: .venv/bin/python src/read.py"""
import datetime as dt, re
from pathlib import Path
import pandas as pd
from clubs import club, plain

ROOT = Path(__file__).resolve().parent.parent
RAW, OUT = ROOT / "data/raw", ROOT / "data/processed"
DOWNLOADED = pd.Timestamp("2026-12-30")   # when the Wikipedia page was saved
MONTH = {m: i + 1 for i, m in enumerate("Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split())}
DAY = re.compile(r"^\s*(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s+([A-Z][a-z]{2})[ /](\d+)(?:\s+(\d{4}))?\s*$")
MATCH = re.compile(r"^\s+(?:\d{1,2}[:.]\d\d\s+)?(\S.*?)\s+v\s+(\S.*?)\s+(\d+-\d+.*)$")
MIDDLE = re.compile(r"^\s+(?:\d{1,2}[:.]\d\d\s+)?(\S.*?)\s{2,}(\d+-\d+)\s*(\([^)]*\))?\s+(\S.*?)\s*$")   # some files put the score between the clubs
CUPS = {"cl": "Champions League", "el": "Europa League", "conf": "Conference League", "clq": "Champions League qualifying", "elq": "Europa League qualifying", "confq": "Conference League qualifying"}

def score(text):
    """'4-3 pen. 1-1 a.e.t. (1-1, 0-1)' gives goals after 90 minutes, after extra time, and penalties."""
    pens = re.match(r"(\d+)-(\d+) pen\.\s*(.*)", text)
    rest = pens[3] if pens else text
    first = re.match(r"(\d+)-(\d+)", rest)
    end = (int(first[1]), int(first[2])) if first else None
    inside = re.search(r"\((\d+)-(\d+)(?:,|\))", rest)
    extra = "a.e.t" in rest
    normal = (int(inside[1]), int(inside[2])) if extra and inside else end
    return normal, end if extra else None, (int(pens[1]), int(pens[2])) if pens else None

def stage(line, cup):
    s = line.lower()
    if "qualifying" in cup: return "Qualifying"
    if "quarter" in s: return "Quarter-finals"
    if "semi" in s: return "Semi-finals"
    if "round of 16" in s: return "Round of 16"
    if "playoff" in s or "play-off" in s or "round of 32" in s: return "Play-offs"
    if s.strip("▪ ").startswith("final"): return "Final"
    return "League phase" if "league" in s else "Group stage"

def openfootball():
    rows, skipped, short = [], [], []
    for path in sorted([*RAW.glob("europe/*.txt"), *RAW.glob("leagues/*.txt")]):
        a, b = path.stem.split("_"); league = path.parent.name == "leagues"
        season, cup, country = (b, "League", a) if league else (a, CUPS[b], None)
        year, day, part, last = int(season[:4]), None, "League", None
        text = path.read_text(); before = len(rows) + len(skipped)
        for line in text.splitlines():
            if line.startswith("▪") and not league: part = stage(line, cup)
            elif m := DAY.match(line):
                month = MONTH[m[1]]
                if m[3]: year_now = int(m[3])
                else: year_now = year + (month < 7) if last is None else last.year + (month < last.month - 6) - (month > last.month + 6)
                day = last = dt.date(year_now, month, int(m[2]))
            elif (m := MATCH.match(line)) or (n := MIDDLE.match(line)):
                pair, result = ((m[1], m[2]), m[3]) if m else ((n[1], re.sub(r"\s*\[.*", "", n[4])), n[2] + " " + (n[3] or "") + (" awarded" if "[" in n[4] else ""))
                two = []
                for name in pair:
                    q = re.match(r"(.*?)\s*\((\w{3})\)$", name)
                    two += club(*(q.groups() if q else (name, country)))
                if re.search(r"award|abandon|annul", result): skipped.append((path.stem, line.strip())); continue
                rows.append((season, day, cup, part, *two, *score(result)))
            elif re.search(r"\sv\s", line) and re.search(r"\d-\d|award|cancel|walk", line): skipped.append((path.stem, line.strip()))
        says = re.search(r"^# Matches\s+(\d+)", text, re.M); got = len(rows) + len(skipped) - before
        if says and got != int(says[1]) and season != "2026-27": short.append((path.stem, got, int(says[1])))
    print("files with fewer matches than they say:", short or "none")
    return rows, skipped

def wikipedia():
    """This season's league phase, with the matches still to play."""
    text = next((RAW / "wikipedia").glob("*league_phase.txt")).read_text()
    rows = []
    for box in re.split(r"\{\{#invoke:Football box\|main", text)[1:]:
        day = dt.date(*map(int, re.search(r"Start date\|(\d+)\|(\d+)\|(\d+)", box).groups()))
        two = []
        for side in (1, 2):
            t = re.search(rf"\|team{side}\s*=(.*)", box)[1]
            two += club(re.search(r"\[\[(?:[^]|]*\|)?([^]]*)\]\]", t)[1], re.search(r"fbaicon\|(\w+)", t)[1])
        s = re.search(r"\|score\s*=[^\n]*?(\d+)\s*[-–−‒—]\s*(\d+)", box)   # the page mixes several kinds of dash
        rows.append(("2026-27", day, CUPS["cl"], "League phase", *two, (int(s[1]), int(s[2])) if s else None, None, None))
    return rows

def main():
    rows, skipped = openfootball()
    rows += wikipedia()
    flat = [(*r[:8], *(r[8] or (None, None)), *(r[9] or (None, None)), *(r[10] or (None, None))) for r in rows]
    d = pd.DataFrame(flat, columns="season match_date competition stage home home_country away away_country home_goals away_goals home_extra away_extra home_pens away_pens".split())
    for c in d.columns[8:]: d[c] = d[c].astype("Int64")
    d["match_date"] = pd.to_datetime(d.match_date)
    d = d.sort_values(["match_date", "competition", "home"], kind="stable").reset_index(drop=True); d.insert(0, "match_id", d.index + 1)

    # Checks: stop if something is wrong
    cl = d[d.competition == "Champions League"]
    count = cl.groupby("season").size()
    want = {s: 189 if s in ("2024-25", "2025-26") else 119 if s == "2019-20" else 144 if s == "2026-27" else 125 for s in count.index}
    assert count.to_dict() == want, {s: (n, want[s]) for s, n in count.items() if n != want[s]}
    finals = cl[cl.stage == "Final"]; assert len(finals) == 15
    assert not d.duplicated(["match_date", "home", "away"]).any(), d[d.duplicated(["match_date", "home", "away"], keep=False)].head(10)
    assert (d.home != d.away).all() and d.match_date.notna().all()
    year = d.season.str[:4].astype(int); assert ((d.match_date.dt.year == year) | (d.match_date.dt.year == year + 1)).all()
    now = cl[cl.season == "2026-27"]; games = pd.concat([now.home, now.away]).value_counts(); assert len(games) == 36 and (games == 8).all()
    unread = now[now.home_goals.isna() & (now.match_date < DOWNLOADED)]; assert unread.empty, f"{len(unread)} matches should have a score"
    everyone = pd.concat([d[["home", "home_country"]].set_axis(["club", "country"], axis=1), d[["away", "away_country"]].set_axis(["club", "country"], axis=1)]).drop_duplicates()
    everyone["plain"] = everyone.club.map(plain)
    print(len(d), "matches;", len(everyone), "clubs;", len(skipped), "lines skipped"); print(*skipped[:12], sep="\n")
    print("possible doubles:", everyone[everyone.duplicated(["plain", "country"], keep=False)].sort_values("plain").values.tolist())
    OUT.mkdir(parents=True, exist_ok=True); d.to_csv(OUT / "matches.csv", index=False)
    return d, everyone

if __name__ == "__main__": main()
