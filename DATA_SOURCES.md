# Data sources

| Source | Used for | Terms | Checked |
|---|---|---|---|
| [openfootball](https://github.com/openfootball): champions-league, england, espana, italy, deutschland, europe | Results from 2011/12: Champions League, Europa League, Conference League and ten leagues | CC0, public domain | 2026-12-30 |
| [Wikipedia: 2026–27 league phase](https://en.wikipedia.org/wiki/2026%E2%80%9327_UEFA_Champions_League_league_phase) | This season's results and fixtures, and the draw rules | CC BY-SA 4.0: credit and share alike | 2026-12-30 |

**Not used:** football-data.org has no terms page and sells a separate "ML Pack". football-data.co.uk is not cleared (see `../CLAUDE.md`).

## Gaps
- Europa League results start in 2020/21 (2025/26 has qualifying only) and Conference League in 2021/22. Older seasons lean on the Champions League and domestic leagues.
- This season's league results stop in September or October, so the ratings miss about three months of domestic form. European results are complete to 9 December.
- Dutch, Portuguese, Turkish, Greek and Scottish leagues start in 2018/19, and the last three have gaps. Other countries have European matches only, so those clubs' ratings are less certain.
- Matches that were awarded or cancelled are left out.

## File names in `data/raw/`
The raw files aren't in this repository. `src/read.py` expects:
- `europe/2024-25_cl.txt`: Champions League. `_clq` is its qualifying rounds, `_el` and `_elq` the Europa League, `_conf` and `_confq` the Conference League
- `leagues/ENG_2024-25.txt`: one file per country and season
- `wikipedia/…league_phase.txt`: the page's wikitext
