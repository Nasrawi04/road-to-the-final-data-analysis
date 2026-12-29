"""Plays the rest of the Champions League many times, and tests the method on past seasons. Run: .venv/bin/python src/simulate.py"""
import numpy as np, pandas as pd
from model import *
N = 20000
WOBBLE = 60      # ratings are estimates, so each run nudges every club by about this much
ROUNDS = ["Play-offs", "Round of 16", "Quarter-finals", "Semi-finals", "Final"]
BRACKET = [((9, 10), (23, 24), (7, 8)), ((11, 12), (21, 22), (5, 6)), ((13, 14), (19, 20), (3, 4)), ((15, 16), (17, 18), (1, 2))]   # seeded play-off side, unseeded, waiting in the round of 16

def tie(rng, goals, ra, rb, away_goals=False, single=False):
    """True where A goes through. B plays the second match at home. Level after both: 30 minutes extra, then penalties at 50-50."""
    if single:
        x, y = expected(goals, ra, rb, 0); a, b = rng.poisson(x), rng.poisson(y); z, w = x, y
    else:
        x, y = expected(goals, ra, rb, 1); w, z = expected(goals, rb, ra, 1); a1, b1, b2, a2 = rng.poisson(x), rng.poisson(y), rng.poisson(w), rng.poisson(z); a, b = a1 + a2, b1 + b2
    level = a == b
    if away_goals and not single: a = a + np.where(level, .1 * a2, 0); b = b + np.where(level, .1 * b1, 0); level = np.isclose(a, b)
    ea, eb = rng.poisson(z / 3), rng.poisson(w / 3); pens = rng.random(len(a)) < .5
    extra = np.where(ea > eb, True, np.where(ea < eb, False, np.where(away_goals & (ea > 0), True, pens)))   # before 2021/22 an away goal also decided extra time
    return np.where(level, extra, a > b)

def table(home, away, hg, ag, clubs):
    """Order of all clubs in each run: points, then the official tie-breaks (goal difference, goals, away goals, wins, away wins, opponents' points)."""
    n, k = hg.shape[1], len(clubs); s = {x: np.zeros((k, n)) for x in ("pts", "gd", "gf", "ag", "w", "aw", "opp")}
    for i, (h, a) in enumerate(zip(home, away)):
        x, y = hg[i], ag[i]; hw, aw = x > y, y > x; d = x == y
        s["pts"][h] += 3 * hw + d; s["pts"][a] += 3 * aw + d; s["gd"][h] += x - y; s["gd"][a] += y - x; s["gf"][h] += x; s["gf"][a] += y
        s["ag"][a] += y; s["w"][h] += hw; s["w"][a] += aw; s["aw"][a] += aw
    for h, a in zip(home, away): s["opp"][h] += s["pts"][a]; s["opp"][a] += s["pts"][h]
    luck = np.random.default_rng(3).random((k, n))
    return np.lexsort((luck, *[s[x] for x in ("opp", "aw", "w", "ag", "gf", "gd", "pts")]), axis=0)[::-1], s["pts"]

def knockout(rng, goals, order, R):
    """order: club in each league position (rows) for each run (columns). Returns how far each club got."""
    n = order.shape[1]; col = np.arange(n); k = R.shape[0]; reach = {r: np.zeros(k) for r in [*ROUNDS, "Winner"]}
    add = lambda r, c: np.add.at(reach[r], c, 1); at = lambda p: order[p - 1, col]
    for p in range(9, 25): add("Play-offs", order[p - 1])
    def flip(pair): f = rng.random(n) < .5; return np.where(f, at(pair[0]), at(pair[1])), np.where(f, at(pair[1]), at(pair[0])), np.where(f, *pair), np.where(f, *pair[::-1])
    def play(a, b, single=False): return np.where(tie(rng, goals, R[a, col], R[b, col], single=single), a, b)
    slots = {}
    for seeded, low, top in BRACKET:
        s1, s2, *_ = flip(seeded); u1, u2, *_ = flip(low); t1, t2, q1, q2 = flip(top)
        for side, (u, s, t, q) in enumerate(((u1, s1, t1, q1), (u2, s2, t2, q2))):
            add("Round of 16", t); w = play(u, s); add("Round of 16", w); slots[side, top] = (play(w, t), q); add("Quarter-finals", slots[side, top][0])
    ends = []
    for side in (0, 1):
        semi = []
        for good, bad in (((1, 2), (7, 8)), ((3, 4), (5, 6))):
            (g, q), (b, _) = slots[side, good], slots[side, bad]; semi.append(play(b, g)); add("Semi-finals", semi[-1])   # the seeded place, or whoever took it, is at home second
        ends.append(play(semi[1], semi[0])); add("Final", ends[-1])
    add("Winner", play(*ends, single=True))
    return pd.DataFrame({r: v / n for r, v in reach.items()})

def forecast(d, season, until, rng, n=N, wobble=WOBBLE):
    """Chances for every club, using only matches played before `until`."""
    known = d[(d.match_date < until) | ((d.season == season) & (d.competition == "Champions League") & (d.stage == "League phase"))].reset_index(drop=True)
    late = (known.match_date >= until).to_numpy(); known.loc[late, ["home_goals", "away_goals"]] = np.nan
    r, now = ratings(known, **SETTINGS); goals = fit_goals(known, r)
    m = known[(known.season == season) & (known.competition == "Champions League") & (known.stage == "League phase")]
    who = pd.concat([m[["home", "home_country"]].set_axis(["club", "country"], axis=1), m[["away", "away_country"]].set_axis(["club", "country"], axis=1)]).drop_duplicates().sort_values("club").reset_index(drop=True)
    ix = {c: i for i, c in enumerate(who.club)}; h, a = m.home.map(ix).to_numpy(), m.away.map(ix).to_numpy(); rating = np.array([now[tuple(x)] for x in who.to_numpy()])
    R = rating[:, None] + rng.normal(0, wobble, (len(who), n))
    hg, ag = np.empty((len(m), n)), np.empty((len(m), n)); done = m.home_goals.notna().to_numpy()
    hg[done], ag[done] = m.home_goals.to_numpy(float)[done, None], m.away_goals.to_numpy(float)[done, None]
    x, y = expected(goals, R[h[~done]], R[a[~done]], 1); hg[~done], ag[~done] = rng.poisson(x), rng.poisson(y)
    order, pts = table(h, a, hg, ag, who); out = knockout(rng, goals, order, R)
    place = np.argsort(order, axis=0); out.insert(0, "Top 8", (place < 8).mean(1)); out.insert(1, "Top 24", (place < 24).mean(1)); out["points"] = pts.mean(1); out["place"] = place.mean(1) + 1
    return pd.concat([who, pd.Series(rating, name="rating"), out], axis=1), order[:, 0]

def ties(d):
    """Every knockout tie since 2011/12: who was at home first, and who went through."""
    k = d[(d.competition == "Champions League") & d.stage.isin(ROUNDS)].copy(); k["pair"] = [" / ".join(sorted(x)) for x in zip(k.home, k.away)]; out = []
    for (s, st, pair), g in k.groupby(["season", "stage", "pair"], sort=False):
        g = g.sort_values("match_date"); one, last = g.iloc[0], g.iloc[-1]; a, b = one.home, one.away
        full = lambda m: (m.home_goals if pd.isna(m.home_extra) else m.home_extra, m.away_goals if pd.isna(m.away_extra) else m.away_extra)
        if len(g) == 1: x, y = full(one); pens = (one.home_pens, one.away_pens); aw = (0, 0)
        else: (p, q), (u, v) = full(one), full(last); x, y = p + v, q + u; aw = (v, q); pens = (last.away_pens, last.home_pens)
        thru = a if x > y else b if y > x else (a if pens[0] > pens[1] else b) if not pd.isna(pens[0]) else (a if aw[0] > aw[1] else b)
        out.append((s, st, one.match_date, a, b, x, y, len(g), thru, not pd.isna(last.home_extra), not pd.isna(pens[0]), one.home_goals - one.away_goals, one.match_id))
    return pd.DataFrame(out, columns="season stage match_date first_home second_home first_total second_total matches winner extra_time penalties first_gap match_id".split())

def test_ties(d, T, wobble=WOBBLE, seed=5):
    """The chance given to the club that played first at home, before the tie began."""
    r, _ = ratings(d, **SETTINGS); at = dict(zip(d.match_id, range(len(d)))); rng = np.random.default_rng(seed); p = []
    G = {s: fit_goals(d[d.season < s], r[(d.season < s).to_numpy()]) for s in T.season.unique() if s > "2011-12"}
    for t in T.itertuples():
        if t.season not in G: p.append(np.nan); continue
        x, y = r[at[t.match_id]]; n = 8000
        p.append(tie(rng, G[t.season], x + rng.normal(0, wobble, n), y + rng.normal(0, wobble, n), away_goals=t.season < "2021-22", single=t.matches == 1).mean())
    return np.array(p)

if __name__ == "__main__":
    import datetime as dt
    d = load(); rng = np.random.default_rng(2027); T = ties(d); T["p_first"] = test_ties(d, T)
    ok = T[T.p_first.notna()].copy(); ok["went"] = ok.winner == ok.first_home; ok["p_winner"] = np.where(ok.went, ok.p_first, 1 - ok.p_first)
    print(len(ok), "ties: favourite went through", round((ok.p_winner > .5).mean(), 3), "| log loss", round(-np.log(ok.p_winner).mean(), 4), "against a coin", round(np.log(2), 4))
    fav = np.maximum(ok.p_first, 1 - ok.p_first); print(ok.assign(fav=fav, hit=ok.p_winner > .5).groupby(pd.cut(fav, [.5, .6, .7, .8, 1]), observed=True).agg(ties=("hit", "size"), said=("fav", "mean"), happened=("hit", "mean")).round(3))
    print("biggest surprises:"); print(ok.sort_values("p_winner").head(6)[["season", "stage", "first_home", "second_home", "winner", "p_winner"]].to_string())
    past = []
    for s, start, ko in (("2024-25", "2024-09-17", "2025-02-01"), ("2025-26", "2025-09-16", "2026-02-01")):
        champ = T[(T.season == s) & (T.stage == "Final")].winner.iloc[0]
        for when, day in (("Before the first match", start), ("After the league phase", ko)):
            f, _ = forecast(d, s, pd.Timestamp(day), rng, 8000); f = f.sort_values("Winner", ascending=False).reset_index(drop=True); past.append(f.assign(season=s, when=when, champion=champ))
            print(s, when, "| champion", champ, round(f.Winner[f.club == champ].iloc[0], 3), "place", f.index[f.club == champ][0] + 1, "|", [(c, round(w, 2)) for c, w in f[["club", "Winner"]].head(4).values])
    today = pd.Timestamp("2026-12-30"); f, _ = forecast(d, "2026-27", today, rng); f = f.sort_values("Winner", ascending=False).reset_index(drop=True)
    assert abs(f["Winner"].sum() - 1) < 1e-9 and abs(f["Top 8"].sum() - 8) < 1e-9 and abs(f["Quarter-finals"].sum() - 8) < 1e-9 and abs(f["Final"].sum() - 2) < 1e-9
    f.to_csv(OUT / "forecast.csv", index=False); pd.concat(past).to_csv(OUT / "past_forecasts.csv", index=False); ok.to_csv(OUT / "ties.csv", index=False)
    print(f.round(3).to_string())
