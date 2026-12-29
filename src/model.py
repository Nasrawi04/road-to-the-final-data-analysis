"""Club ratings (Elo) and expected goals for any pair of clubs. Run: .venv/bin/python src/model.py tests it on seasons it has not seen."""
from pathlib import Path
import numpy as np, pandas as pd
from sklearn.linear_model import PoissonRegressor

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data/processed"
BIG = {"ENG", "ESP", "GER", "ITA", "FRA"}
# Chosen on the seasons up to 2020/21 only (src/tune.py), then left alone
SETTINGS = dict(k_league=10, k_europe=30, home=50, small=150, share=0.2, keep=1.0)
NEUTRAL_LATE = pd.Timestamp("2020-08-12")   # the last rounds of 2019/20 were single matches in Lisbon

def neutral(d): return (d.stage == "Final") | ((d.season == "2019-20") & (d.match_date >= NEUTRAL_LATE) & (d.competition != "League"))

def ratings(d, k_league, k_europe, home, small, share, keep):
    """Goes through every match in date order. Returns each side's rating before the match, and the final ratings.
    small: how much lower clubs outside the big five leagues start. share: part of a European gain that moves the club's whole league."""
    elo, league, season_of, before = {}, {}, {}, []
    start = lambda c: 1500 - (0 if c in BIG else small)
    played = d.home_goals.notna().to_numpy(); neu = neutral(d).to_numpy()
    for i, (s, comp, h, hc, a, ac, hg, ag) in enumerate(zip(d.season, d.competition, d.home, d.home_country, d.away, d.away_country, d.home_goals, d.away_goals)):
        for club, c in ((h, hc), (a, ac)):
            key = (club, c)
            if key not in elo: elo[key] = 0.0; season_of[key] = s
            elif season_of[key] != s: elo[key] *= keep; season_of[key] = s     # between seasons, clubs move a little back to their league's average
            league.setdefault(c, start(c))
        H, A = (h, hc), (a, ac)
        rh, ra = elo[H] + league[hc], elo[A] + league[ac]; before.append((rh, ra))
        if not played[i]: continue
        want = 1 / (1 + 10 ** ((ra - rh - (0 if neu[i] else home)) / 400)); got = 1.0 if hg > ag else .5 if hg == ag else 0.0
        move = (k_league if comp == "League" else k_europe) * np.log1p(abs(hg - ag) + 1) * (got - want)
        both = share * move if hc != ac else 0.0
        elo[H] += move - both; elo[A] -= move - both; league[hc] += both; league[ac] -= both
    return np.array(before), {k: v + league[k[1]] for k, v in elo.items()}

def goals_table(d, r):
    """Two rows per match: one for each side's goals."""
    here = np.where(neutral(d), 0, 1)
    X = np.r_[np.c_[(r[:, 0] - r[:, 1]) / 400, here], np.c_[(r[:, 1] - r[:, 0]) / 400, -here]]
    return X, np.r_[d.home_goals.to_numpy(float), d.away_goals.to_numpy(float)]

def fit_goals(d, r):
    ok = ((d.competition != "League") & d.home_goals.notna()).to_numpy()
    X, y = goals_table(d[ok], r[ok]); m = PoissonRegressor(alpha=0, max_iter=500).fit(X, y)
    return m.intercept_, m.coef_[0], m.coef_[1]

def expected(goals, rh, ra, at_home=1):
    a, b, c = goals; gap = (np.asarray(rh) - np.asarray(ra)) / 400
    return np.exp(a + b * gap + c * at_home), np.exp(a - b * gap - c * at_home)

def chances(lh, la, n=12):
    """Win, draw, loss from the two Poisson averages."""
    lh, la = np.atleast_1d(lh), np.atleast_1d(la); k = np.arange(n); f = np.cumprod(np.r_[1, k[1:]])
    ph, pa = np.exp(-lh)[:, None] * lh[:, None] ** k / f, np.exp(-la)[:, None] * la[:, None] ** k / f
    g = ph[:, :, None] * pa[:, None, :]; low = np.tril(np.ones((n, n)), -1)
    win, draw = (g * low).sum((1, 2)), np.trace(g, axis1=1, axis2=2)
    return np.c_[win, draw, 1 - win - draw]

def result(d): return np.where(d.home_goals > d.away_goals, 0, np.where(d.home_goals == d.away_goals, 1, 2))
def log_loss(p, y): return float(-np.log(np.clip(p[np.arange(len(y)), y], 1e-9, 1)).mean())

def walk_forward(d, r, seasons):
    """Each season is predicted with goals learned from earlier seasons only."""
    out = []
    for s in seasons:
        past, now = (d.season < s).to_numpy(), ((d.season == s) & (d.competition == "Champions League") & d.home_goals.notna()).to_numpy()
        g = fit_goals(d[past], r[past]); at = np.where(neutral(d[now]), 0, 1)
        out.append(d[now].assign(**dict(zip(["p_home", "p_draw", "p_away"], chances(*expected(g, r[now, 0], r[now, 1], at)).T))))
    return pd.concat(out)

def load(): return pd.read_csv(OUT / "matches.csv", parse_dates=["match_date"])
P = ["p_home", "p_draw", "p_away"]
if __name__ == "__main__":
    d = load(); r, now = ratings(d, **SETTINGS); seasons = ["2021-22", "2022-23", "2023-24", "2024-25", "2025-26", "2026-27"]
    t = walk_forward(d, r, seasons); y = result(t)
    past = d[(d.season < "2021-22") & (d.competition == "Champions League")]; base = np.bincount(result(past), minlength=3) / len(past)
    europe = d[d.competition == "Champions League"].reset_index(drop=True); re_, _ = ratings(europe, **SETTINGS); t2 = walk_forward(europe, re_, seasons)
    rows = [("Same chances for every match", log_loss(np.tile(base, (len(y), 1)), y), (y == 0).mean()), ("Ratings from Champions League results only", log_loss(t2[P].to_numpy(), result(t2)), (t2[P].to_numpy().argmax(1) == result(t2)).mean()),
            ("Full ratings", log_loss(t[P].to_numpy(), y), (t[P].to_numpy().argmax(1) == y).mean())]
    s = pd.DataFrame(rows, columns=["model", "log_loss", "right"]); s["matches"] = len(y); print(s.round(4).to_string()); s.to_csv(OUT / "model_scores.csv", index=False)
    print("expected draws", t.p_draw.mean().round(3), "real", (y == 1).mean().round(3)); print(sorted(((round(v), *k) for k, v in now.items()), reverse=True)[:25])
