"""Picks the rating settings on 2015/16 to 2020/21 only. The later seasons stay unseen for the real test."""
import itertools, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from model import *
d = load(); d = d[d.season < "2021-22"].reset_index(drop=True); SEASONS = ["2015-16", "2016-17", "2017-18", "2018-19", "2019-20", "2020-21"]
def one(s):
    r, _ = ratings(d, **s); t = walk_forward(d, r, SEASONS); return log_loss(t[P].to_numpy(), result(t)), s
if __name__ == "__main__":
    rng = np.random.default_rng(1); grid = dict(k_league=[10, 15, 20, 25, 30], k_europe=[15, 20, 30, 40, 50], home=[50, 65, 80], small=[0, 100, 150, 200, 250, 300], share=[0, .1, .2, .35, .5], keep=[.7, .8, .9, 1])
    trials = [{k: v[rng.integers(len(v))] for k, v in grid.items()} for _ in range(140)]
    with ProcessPoolExecutor(6) as pool: res = sorted(pool.map(one, trials, chunksize=4), key=lambda x: x[0])
    for l, s in res[:8]: print(round(l, 4), {k: float(v) for k, v in s.items()})
    print("worst", round(res[-1][0], 4), "median", round(res[len(res) // 2][0], 4))
