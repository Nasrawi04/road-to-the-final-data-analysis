# Road to the Final

A data analysis project with Python, machine learning, simulation, Power BI and D3.

**What wins the Champions League, and who is likely to go through this season?**

1. **Paris Saint-Germain are favourites, but only at 23%.** Real Madrid have 17%, Arsenal 17% and Barcelona 15%. So more than three times in four, someone else wins. (Forecast made on 30 December 2026.)
2. **Home sides win 48% of matches and lose 32%.** 2020-21, played mostly without fans, had the lowest home win rate, 41%. That is one season, so it doesn't show the cause.
3. **About one in five first-match deficits gets turned around.** 38 of 176 two-match ties since 2011/12. From one goal down it was 24 of 81, and from three or more it was 4 of 43.
4. **The model missed the last two champions.** Paris Saint-Germain won both, and it never had them as favourites.

![A tower of light where each light is a club climbing through the rounds](docs/site.jpg)

## Power BI dashboard
![This season's forecast](docs/dashboard-this-season.jpg)

Five pages, and a club page you open by right-clicking a club. See [every page and formula](dashboard/README.md).

## The website
**[Open it](https://nasrawi04.github.io/road-to-the-final-data-analysis/)**

![The bracket after one simulated knockout stage](docs/site-bracket.jpg)

- **Bracket:** send any club through and every chance is worked out again, or play the whole thing out with scores.
- **Your club:** choose a club's last two results and see what it needs.
- **Predictor:** any two of 76 clubs, over one match or two, with an optional first-match score.

It runs the simulation live in the browser, with the same method as the Python code. `src/check_engine.js` checks that the two agree to within 2 percentage points.

## How good is it?
Tested on 861 matches from 2021/22 on, each season predicted with a goals model learned from earlier seasons only:

| Model | Log loss (lower is better) | Right result |
|---|---|---|
| Same chances for every match | 1.029 | 49% |
| Ratings from Champions League results only | 0.934 | 59% |
| Full ratings | 0.907 | 59% |

In knockout ties, its pick went through in 141 of 206.

## How it works
- **Ratings:** Elo ratings from results only. European matches also move a club's whole league, so leagues can be compared. The settings were chosen on seasons up to 2020/21, then left alone.
- **Goals:** a Poisson regression turns the rating gap and home advantage into average goals for each side.
- **Simulation:** the rest of the season is played 20,000 times: remaining matches, the table with the main official tie-breaks, the draw, then two-match ties with extra time and penalties. Each run nudges every rating a little, because ratings are estimates.

## Run it
Put the openfootball files and the Wikipedia page into `data/raw/`, named as in [DATA_SOURCES.md](DATA_SOURCES.md), then:

```bash
python -m venv .venv && .venv/bin/pip install -r requirements.txt
```
```bash
for f in read model simulate tables export_site; do .venv/bin/python src/$f.py; done
```
```bash
node src/check_engine.js
```
```bash
python -m http.server 8104 -d site
```

## Limits
- It only knows results. Injuries, transfers, tiredness and new managers aren't in it.
- This season's domestic results stop in September or October in the source, so some recent form is missing.
- Clubs from smaller leagues have fewer matches here, so their ratings are less certain.
- It expects slightly too many draws and too few goals.
- Forcing a result doesn't change a club's rating.

## The data
38,647 results from [openfootball](https://github.com/openfootball) (public domain) and [Wikipedia](https://en.wikipedia.org/wiki/2026%E2%80%9327_UEFA_Champions_League_league_phase) (CC BY-SA 4.0). Details: [DATA_SOURCES.md](DATA_SOURCES.md). Licences for each file: [LICENSES.md](LICENSES.md).

Independent student project, not connected to or endorsed by UEFA or any club. Not betting advice.
