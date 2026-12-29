// The same maths as src/simulate.py, so the page can play the tournament again when something changes.
const Engine = (() => {
  const WOBBLE = 60; // ratings are estimates, so each run nudges every club by about this much
  const BRACKET = [[[9, 10], [23, 24], [7, 8]], [[11, 12], [21, 22], [5, 6]], [[13, 14], [19, 20], [3, 4]], [[15, 16], [17, 18], [1, 2]]];
  function random(seed) { // mulberry32: same seed, same numbers
    let a = seed >>> 0;
    const next = () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    next.normal = () => Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next());
    next.poisson = l => { const stop = Math.exp(-l); let k = 0, p = next(); while (p > stop) { k++; p *= next(); } return k; };
    return next;
  }
  const expected = (g, ra, rb, home) => { const x = g[1] * (ra - rb) / 400 + g[2] * home; return [Math.exp(g[0] + x), Math.exp(g[0] - x)]; };
  const poisson = (l, n = 16) => { const p = [Math.exp(-l)]; for (let k = 1; k < n; k++) p.push(p[k - 1] * l / k); return p; };
  // Chance that A scores more, the same, or fewer
  function versus(la, lb, lead = 0, n = 16) {
    const p = poisson(la, n), q = poisson(lb, n); let w = 0, d = 0, all = 0;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const x = p[i] * q[j]; all += x; if (i + lead > j) w += x; else if (i + lead === j) d += x; }
    return [w / all, d / all, 1 - (w + d) / all];
  }
  // Two matches, A at home first. lead: A's lead after the first match, or null before it.
  function tie(g, ra, rb, lead = null) {
    const [x, y] = expected(g, ra, rb, 1), [w, z] = expected(g, rb, ra, 1);
    const normal = lead == null ? versus(x + z, y + w) : versus(z, w, lead); // sums of Poisson goals are Poisson too
    const extra = versus(z / 3, w / 3);
    const parts = { win: normal[0], lose: normal[2], extraWin: normal[1] * extra[0], extraLose: normal[1] * extra[2], pens: normal[1] * extra[1] };
    return Object.assign(parts, { a: parts.win + parts.extraWin + parts.pens / 2 });
  }
  function single(g, ra, rb) { const [x, y] = expected(g, ra, rb, 0), n = versus(x, y), e = versus(x / 3, y / 3); return n[0] + n[1] * (e[0] + e[1] / 2); }
  // Chances depend only on the rating gap, so work them out once for every gap
  let memo; const HALF = 1600, STEP = 4;
  function tables(g) {
    if (memo && memo.g === g) return memo;
    const n = 2 * HALF / STEP + 1, two = new Float64Array(n), one = new Float64Array(n);
    for (let i = 0; i < n; i++) { const gap = i * STEP - HALF; two[i] = tie(g, gap, 0).a; one[i] = single(g, gap, 0); }
    return memo = { g, two, one };
  }
  const look = (t, gap) => { const x = Math.max(0, Math.min(t.length - 1.001, (gap + HALF) / STEP)), i = x | 0; return t[i] + (t[i + 1] - t[i]) * (x - i); };
  // Where everyone finishes: points, goal difference, goals, away goals, wins, away wins, opponents' points
  function table(matches, hg, ag, n, rnd) {
    const s = Array.from({ length: n }, () => [0, 0, 0, 0, 0, 0, 0, rnd()]);
    matches.forEach(([h, a], i) => {
      const x = hg[i], y = ag[i], H = s[h], A = s[a];
      if (x > y) { H[0] += 3; H[4]++; } else if (x < y) { A[0] += 3; A[4]++; A[5]++; } else { H[0]++; A[0]++; }
      H[1] += x - y; A[1] += y - x; H[2] += x; A[2] += y; A[3] += y;
    });
    matches.forEach(([h, a]) => { s[h][6] += s[a][0]; s[a][6] += s[h][0]; });
    const order = s.map((_, i) => i).sort((p, q) => { for (let k = 0; k < 8; k++) if (s[p][k] !== s[q][k]) return s[q][k] - s[p][k]; return 0; });
    return { order, s };
  }
  // Which clubs go where. Returns, for each side, four places: [unseeded, seeded, waiting club], ordered 1/2, 7/8, 5/6, 3/4 from top to bottom
  function draw(order, rnd) {
    const at = p => order[p - 1], out = [[], []];
    BRACKET.forEach(([seeded, low, top], row) => {
      const f = [seeded, low, top].map(p => rnd() < .5 ? p : [p[1], p[0]]);
      for (const side of [0, 1]) out[side][[1, 2, 3, 0][row]] = { low: at(f[1][side]), seed: at(f[0][side]), top: at(f[2][side]), place: f[2][side], seedPlace: f[0][side], lowPlace: f[1][side] };
    });
    return out;
  }
  // One full run of what is left. fixed: {match index: "h" | "d" | "a"}
  function season(data, rnd, fixed = {}) {
    const R = data.clubs.map(c => c.rating + WOBBLE * rnd.normal()), hg = [], ag = [];
    data.matches.forEach(([h, a, x, y], i) => {
      if (x == null) {
        const [l, k] = expected(data.goals, R[h], R[a], 1), want = fixed[i];
        for (let t = 0; t < 400; t++) { x = rnd.poisson(l); y = rnd.poisson(k); if (!want || want === (x > y ? "h" : x < y ? "a" : "d")) break; }
        if (want && want !== (x > y ? "h" : x < y ? "a" : "d")) [x, y] = { h: [1, 0], d: [1, 1], a: [0, 1] }[want];
      }
      hg.push(x); ag.push(y);
    });
    return { R, hg, ag, ...table(data.matches, hg, ag, R.length, rnd) };
  }
  // Many runs: how often each club gets each place and each round
  function simulate(data, runs, seed, fixed = {}) {
    const k = data.clubs.length, T = tables(data.goals), places = Array.from({ length: k }, () => new Float64Array(k)), reach = Array.from({ length: k }, () => new Float64Array(5)), points = new Float64Array(k);
    for (let run = 0; run < runs; run++) {
      const rnd = random(seed * 100003 + run), { R, order, s } = season(data, rnd, fixed); // each run has its own numbers, so changing one match only moves what it should
      order.forEach((c, i) => { places[c][i]++; points[c] += s[c][0]; });
      const play = (a, b, one) => rnd() < look(one ? T.one : T.two, R[a] - R[b]) ? a : b, sides = draw(order, rnd), ends = [];
      for (const side of sides) {
        const q = side.map(t => { const w = play(t.low, t.seed); reach[w][0]++; reach[t.top][0]++; const g = play(w, t.top); reach[g][1]++; return g; });
        const s1 = play(q[1], q[0]), s2 = play(q[2], q[3]); reach[s1][2]++; reach[s2][2]++;
        const f = play(s2, s1); reach[f][3]++; ends.push(f);
      }
      reach[play(ends[0], ends[1], true)][4]++;
    }
    return { places: places.map(p => Array.from(p, x => x / runs)), reach: reach.map(p => Array.from(p, x => x / runs)), points: Array.from(points, x => x / runs) };
  }
  // A fixed bracket has 23 ties: 0-7 play-offs, 8-15 round of 16, 16-19 quarter-finals, 20-21 semi-finals, 22 final
  const FEED = [...Array(8).fill(null), ...[...Array(8)].map((_, i) => [i, "top"]), [9, 8], [10, 11], [13, 12], [14, 15], [17, 16], [19, 18], [20, 21]]; // [first at home, second at home]
  const NEXT = [8, 9, 10, 11, 12, 13, 14, 15, 16, 16, 17, 17, 18, 18, 19, 19, 20, 20, 21, 21, 22, 22, null];
  // Exact chances for this bracket, averaged over many possible sets of ratings. picks: {tie: club}
  function bracket(data, sides, picks, seed = 7, samples = 1200) {
    const T = tables(data.goals), teams = [...sides[0], ...sides[1]], rnd = random(seed), k = data.clubs.length;
    const total = Array.from({ length: 23 }, () => new Float64Array(k));
    for (let s = 0; s < samples; s++) {
      const R = data.clubs.map(c => c.rating + WOBBLE * rnd.normal()), won = [];
      for (let t = 0; t < 23; t++) {
        const A = t < 8 ? [[teams[t].low, 1]] : won[FEED[t][0]], B = t < 8 ? [[teams[t].seed, 1]] : t < 16 ? [[teams[t - 8].top, 1]] : won[FEED[t][1]], lookup = t === 22 ? T.one : T.two;
        const a = A.map(() => 0), b = B.map(() => 0);
        for (let i = 0; i < A.length; i++) for (let j = 0; j < B.length; j++) { const w = A[i][1] * B[j][1]; if (!w) continue; const p = look(lookup, R[A[i][0]] - R[B[j][0]]); a[i] += w * p; b[j] += w * (1 - p); }
        let out = [...A.map((x, i) => [x[0], a[i]]), ...B.map((x, j) => [x[0], b[j]])];
        if (picks[t] != null) out = [[picks[t], 1]];
        for (const [c, p] of out) total[t][c] += p;
        won.push(out);
      }
    }
    return total.map(x => Array.from(x, v => v / samples));
  }
  // Uncertain ratings: average over the likely gap between two clubs
  function tieFor(g, ra, rb, lead) {
    const sum = {}; let all = 0;
    for (let z = -3; z <= 3.001; z += .25) { const w = Math.exp(-z * z / 2), t = tie(g, ra + z * WOBBLE * Math.SQRT2, rb, lead); all += w; for (const k in t) sum[k] = (sum[k] || 0) + w * t[k]; }
    for (const k in sum) sum[k] /= all; return sum;
  }
  return { random, expected, poisson, versus, tie, tieFor, single, season, draw, simulate, bracket, tables, look, FEED, NEXT, WOBBLE };
})();
if (typeof importScripts === "function") onmessage = e => { const m = e.data; if (m.data) self.data = m.data; if (m.runs) postMessage({ id: m.id, out: Engine.simulate(self.data, m.runs, m.seed, m.fixed) }); };
if (typeof module !== "undefined") module.exports = Engine;
