"""Writes the website's data file. Run after tables.py: .venv/bin/python src/export_site.py"""
import json, pandas as pd
from model import *
TODAY = pd.Timestamp("2026-12-30")
SHORT = {"Paris Saint-Germain": "Paris SG", "Manchester City": "Man City", "Manchester United": "Man United", "Borussia Dortmund": "Dortmund", "Bayern Munich": "Bayern", "Atlético Madrid": "Atlético", "Inter Milan": "Inter",
    "PSV Eindhoven": "PSV", "VfB Stuttgart": "Stuttgart", "RB Leipzig": "Leipzig", "Shakhtar Donetsk": "Shakhtar", "Slavia Prague": "Slavia", "Slovan Bratislava": "Slovan"}
ROUNDS = ["Top 8", "Top 24", "Round of 16", "Quarter-finals", "Semi-finals", "Final", "Winner"]
d = load(); assert (d.match_date[d.home_goals.notna()] < TODAY).all()
r, now = ratings(d, **SETTINGS); goals = fit_goals(d, r)
f = pd.read_csv(OUT / "forecast.csv"); at = {c: i for i, c in enumerate(f.club)}
info = pd.read_csv(OUT / "power_bi/dim_club.csv").set_index("club")
clubs = [dict(name=t.club, short=SHORT.get(t.club, t.club), country=info.country[t.club], rating=round(t.rating, 2), points=t.points, place=t.place, chance=[round(getattr(f.iloc[t.Index], x), 5) for x in ROUNDS]) for t in f.itertuples()]
m = d[(d.season == "2026-27") & (d.competition == "Champions League") & (d.stage == "League phase")]
matches = [[at[t.home], at[t.away], None if pd.isna(t.home_goals) else int(t.home_goals), None if pd.isna(t.away_goals) else int(t.away_goals), f"{t.match_date:%Y-%m-%d}"] for t in m.itertuples()]

# The predictor offers every club that has been in the tournament since 2011/12 and has played in the last year
year = d[(d.match_date >= TODAY - pd.DateOffset(years=1)) & d.home_goals.notna()]; both = pd.concat([year.home, year.away]); games = both.value_counts()
country = {k[0]: k[1] for k in now}
extra = [dict(name=c, country=info.country[c], rating=round(now[c, country[c]], 2), games=int(games[c])) for c in info.index if c in games.index]
ties = pd.read_csv(OUT / "power_bi/fact_ties.csv"); s = pd.read_csv(OUT / "power_bi/dim_season.csv").set_index("season_id").season; st = pd.read_csv(OUT / "power_bi/dim_stage.csv").set_index("stage_id").stage
led = ties[ties.winner_first_leg_gap != 0]
threads = [[s[t.season_id], st[t.stage_id], t.winner, t.loser, int(t.winner_first_leg_gap), t.total_score, t.decided_by] for t in led.itertuples()]
past = pd.read_csv(OUT / "past_forecasts.csv"); old = []
for (season, when), g in past.groupby(["season", "when"]):
    g = g.sort_values("Winner", ascending=False).reset_index(drop=True); champ = g.champion[0]
    old.append(dict(season=season, when=when, champion=champ, top=[[c, round(w, 4)] for c, w in g[["club", "Winner"]].head(5).values], chance=round(g.Winner[g.club == champ].iloc[0], 4), rank=int(g.index[g.club == champ][0]) + 1))
old.sort(key=lambda o: (o["season"], o["when"] != "Before the first match"))
t = ties[ties.chance_before.notna()].copy(); t["said"] = t.chance_before.clip(lower=1 - t.chance_before); t["hit"] = t.chance_before > .5
bins = t.groupby(pd.cut(t.said, [.5, .6, .7, .8, .9, 1]), observed=True).agg(n=("hit", "size"), said=("said", "mean"), went=("hit", "mean"))
out = dict(made=f"{TODAY:%Y-%m-%d}", goals=[float(x) for x in goals], clubs=clubs, matches=matches, all=extra, threads=threads, past=old, scores=pd.read_csv(OUT / "model_scores.csv").round(4).values.tolist(),
    ties=dict(all=len(ties), level=int((ties.winner_first_leg_gap == 0).sum()), right=int(t.hit.sum()), tested=len(t), bins=[[int(b.n), round(b.said, 3), round(b.went, 3)] for b in bins.itertuples()]), results=int(d.home_goals.notna().sum()))
(ROOT / "site/data/site.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")))
print(len(clubs), "clubs;", len(matches), "matches;", len(extra), "for the predictor; fewest matches:", sorted((e["games"], e["name"]) for e in extra)[:14]); print(old, bins, sep="\n"); print(goals)
