"""Tables for Power BI: a star schema in data/processed/power_bi. Run after simulate.py: .venv/bin/python src/tables.py"""
import numpy as np, pandas as pd
from model import *
from simulate import ROUNDS, ties
COUNTRY = dict(ENG="England", ESP="Spain", GER="Germany", ITA="Italy", FRA="France", NED="Netherlands", POR="Portugal", TUR="Türkiye", GRE="Greece", SCO="Scotland", BEL="Belgium", AUT="Austria", SUI="Switzerland", UKR="Ukraine", RUS="Russia", CZE="Czechia",
    CRO="Croatia", SRB="Serbia", DEN="Denmark", NOR="Norway", SWE="Sweden", CYP="Cyprus", AZE="Azerbaijan", KAZ="Kazakhstan", BLR="Belarus", ROU="Romania", BUL="Bulgaria", HUN="Hungary", POL="Poland", SVK="Slovakia", SVN="Slovenia", ISR="Israel", MDA="Moldova")
STAGES = ["Group or league phase", *ROUNDS]
OUTPB = OUT / "power_bi"; OUTPB.mkdir(exist_ok=True)
d = load(); T = ties(d); c = d[(d.competition == "Champions League") & d.home_goals.notna()].copy()
c["stage"] = c.stage.replace({"Group stage": STAGES[0], "League phase": STAGES[0]}); T["stage_id"] = T.stage.map(STAGES.index) + 1
seasons = sorted(c.season.unique()); f = pd.read_csv(OUT / "forecast.csv")
clubs = pd.concat([c[["home", "home_country"]].set_axis(["club", "country"], axis=1), c[["away", "away_country"]].set_axis(["club", "country"], axis=1)]).drop_duplicates().sort_values(["club", "country"]).reset_index(drop=True)
assert not clubs.club.duplicated().any() and clubs.country.isin(COUNTRY).all(), clubs[~clubs.country.isin(COUNTRY)]
clubs.insert(0, "club_id", clubs.index + 1); cid = dict(zip(clubs.club, clubs.club_id)); clubs["country"] = clubs.country.map(COUNTRY); clubs["this_season"] = clubs.club.isin(f.club)
wins = T[T.stage == "Final"].winner.value_counts(); clubs["titles"] = clubs.club.map(wins).fillna(0).astype(int)

neu = neutral(c); rows = []
for own, opp, venue in (("home", "away", "Home"), ("away", "home", "Away")):
    x = pd.DataFrame(dict(match_id=c.match_id, match_date=c.match_date, season_id=c.season.map(seasons.index) + 1, stage_id=c.stage.map(STAGES.index) + 1, club_id=c[own].map(cid), opponent=c[opp], opponent_country=c[f"{opp}_country"].map(COUNTRY),
        venue=np.where(neu, "Neutral", venue), gf=c[f"{own}_goals"], ga=c[f"{opp}_goals"])); rows.append(x)
m = pd.concat(rows).astype({"gf": int, "ga": int}); m["result"] = np.where(m.gf > m.ga, "Win", np.where(m.gf == m.ga, "Draw", "Loss")); m = m.sort_values(["match_date", "match_id", "venue"]).reset_index(drop=True); m.insert(0, "row_id", m.index + 1)

two = T[T.matches == 2].copy(); p = pd.read_csv(OUT / "ties.csv").set_index(["season", "first_home", "second_home"]).p_first
two["chance_winner"] = [np.nan if (k := (t.season, t.first_home, t.second_home)) not in p.index else (p[k] if t.winner == t.first_home else 1 - p[k]) for t in two.itertuples()]
two["loser"] = np.where(two.winner == two.first_home, two.second_home, two.first_home); two["winner_first_leg"] = np.where(two.winner == two.first_home, two.first_gap, -two.first_gap).astype(int)
two["first_leg"] = np.where(two.first_gap == 0, "Draw", np.where(two.first_gap > 0, "Home side ahead", "Away side ahead")); two["comeback"] = two.winner_first_leg < 0; two["second_leg_home_won"] = two.winner == two.second_home
two["decided"] = np.where(two.penalties, "Penalties", np.where(two.extra_time, "Extra time", np.where(two.first_total == two.second_total, "Away goals", "Goals")))
two["score"] = [f"{int(max(t.first_total, t.second_total))}-{int(min(t.first_total, t.second_total))}" for t in two.itertuples()]; two = two.reset_index(drop=True)
k = pd.DataFrame(dict(tie_id=two.index + 1, season_id=two.season.map(seasons.index) + 1, stage_id=two.stage_id, winner_id=two.winner.map(cid), winner=two.winner, loser=two.loser, first_match_home=two.first_home, first_leg=two.first_leg, winner_first_leg_gap=two.winner_first_leg, first_match_lead=two.first_gap.abs().astype(int), comeback=two.comeback,
    second_leg_home_won=two.second_leg_home_won, decided_by=two.decided, total_score=two.score, chance_before=two.chance_winner.round(4)))

long = f.melt(["club", "country"], ["Top 8", "Top 24", *ROUNDS[1:], "Winner"], "round", "chance"); order = ["Top 24", "Top 8", *ROUNDS[1:], "Winner"]; long["round_no"] = long["round"].map(order.index) + 1; long.insert(0, "club_id", long.club.map(cid))
fc = pd.DataFrame(dict(club_id=f.club.map(cid), rating=f.rating.round(1), expected_points=f.points.round(2), average_place=f.place.round(2)))
old = pd.read_csv(OUT / "past_forecasts.csv"); old = pd.DataFrame(dict(season=old.season, forecast_made=old.when, club=old.club, chance_to_win=old.Winner.round(4), won=old.club == old.champion))
fin = T[T.stage == "Final"].set_index("season"); s = pd.DataFrame(dict(season_id=range(1, len(seasons) + 1), season=seasons)); s["champion"] = s.season.map(fin.winner); s["format"] = np.where(s.season < "2024-25", "32 clubs", "36 clubs"); s["finished"] = s.champion.notna()
s["fans"] = s.season.map({"2019-20": "Partly without fans", "2020-21": "Mostly without fans"}).fillna("Normal")
dates = pd.DataFrame(dict(date=pd.date_range("2011-01-01", "2027-12-31"))); dates["year"] = dates.date.dt.year; dates["month_no"] = dates.date.dt.month; dates["month"] = dates.date.dt.strftime("%b")
for name, t in dict(fact_club_matches=m, fact_ties=k, fact_forecast=long[["club_id", "round", "round_no", "chance"]].round(4), forecast_clubs=fc, past_forecasts=old, model_scores=pd.read_csv(OUT / "model_scores.csv").round(4),
    dim_club=clubs, dim_season=s, dim_stage=pd.DataFrame(dict(stage_id=range(1, 7), stage=STAGES)), dim_date=dates).items(): t.to_csv(OUTPB / f"{name}.csv", index=False); print(name, len(t))
if __name__ == "__main__":
    x = m.merge(clubs, on="club_id").merge(s, on="season_id"); g = x.groupby("season")
    h = x[x.venue == "Home"]; print(h.groupby("season").result.value_counts(normalize=True).unstack().round(3).assign(gf=h.groupby("season").gf.mean().round(2), ga=h.groupby("season").ga.mean().round(2)).to_string()); print(h.result.value_counts(normalize=True).round(3).to_dict(), h.gf.mean().round(2), h.ga.mean().round(2))
    print(h[h.stage_id == 1].result.value_counts(normalize=True).round(3).to_dict(), h[h.stage_id > 1].result.value_counts(normalize=True).round(3).to_dict())
    pc = x.groupby("country").agg(n=("gf", "size"), win=("result", lambda v: (v == "Win").mean()), clubs=("club", "nunique")).sort_values("n", ascending=False); pc["titles"] = clubs.groupby("country").titles.sum(); print(pc.head(12).round(3)); print(clubs[clubs.titles > 0])
    print(x.groupby("club").agg(n=("gf", "size"), win=("result", lambda v: (v == "Win").mean())).query("n>=40").sort_values("win", ascending=False).head(10).round(3))
    print(len(k), "ties; comebacks", k.comeback.sum(), "| draws", (k.first_leg == "Draw").sum(), "|", k.decided_by.value_counts().to_dict(), "second-leg home won", k.second_leg_home_won.mean().round(3)); print(k.groupby("first_leg").agg(n=("comeback", "size"), home2=("second_leg_home_won", "mean")).round(3))
    b = pd.concat([two.assign(gap=two.first_gap.abs(), lead_through=~two.comeback)]); b = b[b.gap > 0]; print(b.groupby("gap").lead_through.agg(["size", "mean"]).round(3)); print(k[k.winner_first_leg_gap <= -2][["season_id", "winner", "loser", "winner_first_leg_gap", "total_score", "decided_by"]].to_string())
