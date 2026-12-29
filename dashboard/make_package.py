"""Correct answers and the zip for the Windows laptop. Run: .venv/bin/python dashboard/make_package.py"""
import zipfile
from pathlib import Path
import duckdb, pandas as pd
HERE = Path(__file__).resolve().parent; DATA = HERE.parent / "data/processed/power_bi"
con = duckdb.connect()
for f in DATA.glob("*.csv"): con.execute(f"CREATE TABLE {f.stem} AS SELECT * FROM read_csv('{f}')")
J = " FROM fact_club_matches f JOIN dim_club c USING (club_id) JOIN dim_season s USING (season_id) JOIN dim_stage g USING (stage_id) "
K = " FROM fact_ties t JOIN dim_season s USING (season_id) JOIN dim_stage g USING (stage_id) JOIN dim_club c ON c.club_id = t.winner_id "
F = " FROM fact_forecast x JOIN dim_club c USING (club_id) "
rows = []
def add(check, measure, filters, sql, d=4): rows.append((check, measure, filters, round(float(con.execute(sql).fetchall()[0][0]), d)))
add("Matches played", "Matches played", "none", "SELECT count(DISTINCT match_id)" + J)
add("Goals", "Goals", "none", "SELECT sum(gf)" + J)
add("Goals per match", "Goals per match", "none", "SELECT sum(gf)/count(DISTINCT match_id)" + J)
add("Goals per match 2025-26", "Goals per match", "season 2025-26", "SELECT sum(gf)/count(DISTINCT match_id)" + J + "WHERE season='2025-26'")
for r, n in (("Win", "Home win rate"), ("Draw", "Home draw rate"), ("Loss", "Away win rate")): add(f"{n}, all", n, "none", f"SELECT avg((result='{r}')::int)" + J + "WHERE venue='Home'")
for x in ("2020-21", "2015-16", "2025-26"): add(f"Home win rate {x}", "Home win rate", f"season {x}", "SELECT avg((result='Win')::int)" + J + f"WHERE venue='Home' AND season='{x}'")
add("Home goals per match", "Home goals per match", "none", "SELECT avg(gf)" + J + "WHERE venue='Home'"); add("Away goals per match", "Away goals per match", "none", "SELECT avg(ga)" + J + "WHERE venue='Home'")
for x in ("Real Madrid", "Bayern Munich", "Chelsea", "Bodø/Glimt"):
    add(f"{x}: club matches", "Club matches", f"club {x}", "SELECT count(*)" + J + f"WHERE club='{x}'"); add(f"{x}: win rate", "Win rate", f"club {x}", "SELECT avg((result='Win')::int)" + J + f"WHERE club='{x}'")
for x in ("Spain", "England", "Türkiye"): add(f"{x}: win rate", "Win rate", f"country {x}", "SELECT avg((result='Win')::int)" + J + f"WHERE country='{x}'")
add("Titles, Real Madrid", "Titles", "club Real Madrid", "SELECT titles FROM dim_club WHERE club='Real Madrid'"); add("Titles, Spain", "Titles", "country Spain", "SELECT sum(titles) FROM dim_club WHERE country='Spain'"); add("Titles, all", "Titles", "none", "SELECT sum(titles) FROM dim_club")
add("Ties", "Ties", "none", "SELECT count(*)" + K); add("Comebacks", "Comebacks", "none", "SELECT count(*)" + K + "WHERE comeback")
add("Comeback rate", "Comeback rate", "none", "SELECT sum(comeback::int)/sum((first_leg<>'Draw')::int)" + K)
for n in (1, 2, 3): add(f"Comeback rate, {n} goal(s) behind", "Comeback rate", f"first_match_lead {n}", "SELECT avg(comeback::int)" + K + f"WHERE first_match_lead={n}")
add("Second match at home went through", "Second match home rate", "none", "SELECT avg(second_leg_home_won::int)" + K)
add("Second match at home, first drawn", "Second match home rate", "first_leg Draw", "SELECT avg(second_leg_home_won::int)" + K + "WHERE first_leg='Draw'")
for x in ("Paris Saint-Germain", "Real Madrid", "Arsenal"): add(f"{x}: chance to win", "Chance", f"club {x}, round Winner", "SELECT sum(chance)" + F + f"WHERE club='{x}' AND round='Winner'")
add("Aston Villa: chance of the top 8", "Chance", "club Aston Villa, round Top 8", "SELECT sum(chance)" + F + "WHERE club='Aston Villa' AND round='Top 8'")
add("England: chance to win", "Chance", "country England, round Winner", "SELECT sum(chance)" + F + "WHERE country='England' AND round='Winner'"); add("All clubs: chance to win", "Chance", "round Winner", "SELECT sum(chance)" + F + "WHERE round='Winner'")
e = pd.DataFrame(rows, columns=["check", "measure", "filters", "expected"]); e.to_csv(HERE / "expected.csv", index=False, encoding="utf-8-sig"); print(e.to_string())
with zipfile.ZipFile(HERE / "road-to-the-final-power-bi.zip", "w", zipfile.ZIP_DEFLATED) as z:
    for f in sorted(DATA.glob("*.csv")): z.write(f, f"final/data/{f.name}")
    for n in ["START-HERE.md", "theme.json", "expected.csv", "chelsea-look.jpg"]: z.write(HERE / n, f"final/{n}")
print(zipfile.ZipFile(HERE / "road-to-the-final-power-bi.zip").testzip() or "zip ok", len(z.namelist()), "files")
