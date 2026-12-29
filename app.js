const $ = s => document.querySelector(s), still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const pct = p => p > .995 && p < 1 ? ">99%" : p < .005 && p > 0 ? "<1%" : Math.round(p * 100) + "%", nice = d => d3.utcFormat("%-d %B")(new Date(d));
const th = n => n + (n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th"), VIOLET = "#a08eff";
gsap.registerPlugin(ScrollTrigger);
const tip = $("#tip"), hideTip = () => { tip.style.opacity = 0; };
function showTip(html, e) { tip.innerHTML = html; tip.style.opacity = 1; const b = tip.getBoundingClientRect(); tip.style.transform = `translate(${Math.max(8, Math.min(innerWidth - b.width - 8, e.clientX + 14))}px,${Math.max(8, e.clientY - b.height - 14)}px)`; }
addEventListener("scroll", hideTip, { passive: true });
const redraw = [], entered = (el, f) => { // watches the screen itself, because the bracket changes the page height
  const o = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting || x.boundingClientRect.top < 0)) { o.disconnect(); f(); } }, { rootMargin: "0px 0px -22% 0px" }); o.observe(typeof el === "string" ? $(el) : el);
};

d3.json("data/site.json").then(async data => {
  await Promise.race([document.fonts.load("700 20px Archivo"), new Promise(r => setTimeout(r, 1500))]);
  intro(data); const scene = tower(data, still); storyRun(data, scene);
  const game = bracketGame(data); redraw.push(game.layout);
  yourClub(data); predictor(data); comebacks(data); trust(data);
  $("#t-made").textContent = `The forecast was made on 30 December 2026, from ${data.results.toLocaleString("en-US")} results, with ${data.matches.filter(m => m[2] != null).length} of the ${data.matches.length} league phase matches played.`;
  let w = innerWidth, wait; addEventListener("resize", () => { if (innerWidth === w) return; clearTimeout(wait); wait = setTimeout(() => { w = innerWidth; hideTip(); redraw.forEach(f => f()); ScrollTrigger.refresh(); }, 150); });
  ScrollTrigger.create({ trigger: ".step", start: "top 60%", end: "max", toggleClass: { targets: ".top", className: "on" } });
}).catch(e => { console.error(e); $("#lead").textContent = "The data didn't load. Please refresh the page."; });

function intro(data) {
  const [a, b] = data.clubs, p = a.chance[6];
  $("#lead").innerHTML = `A data project on the Champions League. I rated clubs from ${data.results.toLocaleString("en-US")} real results, then played the rest of this season 20,000 times. Each light is a club, climbing until it's knocked out.`;
  $("#t-many").textContent = `Each dot is 20 of those seasons, placed by who won. ${a.name} won most often, ${pct(p)} of the time. ${b.name} came next with ${pct(b.chance[6])}.`;
  $("#b-odds").textContent = pct(1 - p); $("#h-odds").textContent = "Even the favourite usually loses"; $("#t-odds").textContent = `Being favourite only means ${a.name} are likelier than any other single club. More than three times in four, someone else wins.`;
}
function storyRun(data, scene) {
  const tell = () => {
    const r = scene.run, champ = data.clubs[r[5][0]].name, loser = data.clubs[r[4].find(c => c !== r[5][0])].name, fav = 0, far = [1, 2, 3, 4, 5].filter(l => r[l].includes(fav)).pop();
    $("#h-one").textContent = `In this season, ${champ} win it`;
    $("#t-one").textContent = `This is one made-up ending. ${champ} beat ${loser} in the final. ` + (r[5][0] === fav ? "They're the favourites, but plenty of other endings go differently." : far >= 4 ? "" : `The favourites, ${data.clubs[fav].name}, ${far ? `go out in the ${["", "round of 16", "quarter-finals", "semi-finals"][far]}` : "don't reach the last 16"}.`);
  };
  tell(); $("#another").onclick = () => { scene.newRun(Math.random() * 1e9 | 0); tell(); };
}

function segment(box, items, now, change) { // a row of buttons where one is on
  box.innerHTML = items.map(([v, t]) => `<button type="button" data-v="${v}" aria-pressed="${v === now}">${t}</button>`).join("");
  box.onclick = e => { const b = e.target.closest("button"); if (!b || b.getAttribute("aria-pressed") === "true") return; [...box.children].forEach(x => x.setAttribute("aria-pressed", x === b)); change(b.dataset.v); };
}

function yourClub(data) {
  const clubs = data.clubs, n = clubs.length, RUNS = 10000, pick = $("#pick"), worker = new Worker("engine.js"); let base, now, id = 0, club = clubs.findIndex(c => c.name === "Manchester United"), fixed = {}, svg, cells, names;
  worker.postMessage({ data }); const run = () => worker.postMessage({ id: ++id, runs: RUNS, seed: 1, fixed });
  const left = data.matches.map((m, i) => [m, i]).filter(x => x[0][2] == null), order = d3.range(n).sort((a, b) => clubs[a].place - clubs[b].place), points = clubs.map(() => 0);
  data.matches.forEach(([h, a, x, y]) => { if (x == null) return; points[h] += x > y ? 3 : x === y ? 1 : 0; points[a] += y > x ? 3 : x === y ? 1 : 0; });
  $("#t-club").textContent = `${left.length} league phase matches are still to play, on 19, 20 and 27 January. The top 8 go straight to the last 16. Places 9 to 24 play an extra round. The rest are out.`;
  d3.select(pick).selectAll("option").data(d3.range(n).sort((a, b) => d3.ascending(clubs[a].name, clubs[b].name))).join("option").attr("value", d => d).text(d => clubs[d].name); pick.value = club; dropdown(pick);
  pick.onchange = () => choose(+pick.value);
  function choose(c) { club = c; fixed = {}; pick.value = c; pick.sync(); fixtures(); mark(); if (base) { now = base; needs(); grid(); } }
  function fixtures() {
    $("#fixtures").innerHTML = ""; left.filter(([m]) => m[0] === club || m[1] === club).forEach(([m, i]) => {
      const home = m[0] === club, el = document.createElement("div"); el.className = "fix"; el.innerHTML = `<p><b>${home ? "At home to" : "Away at"} ${clubs[home ? m[1] : m[0]].name}</b><span>${nice(m[4])}</span></p><div class="seg" role="group" aria-label="Result against ${clubs[home ? m[1] : m[0]].name}"></div>`; $("#fixtures").append(el);
      segment(el.lastChild, [["", "Not played"], [home ? "h" : "a", "Win"], ["d", "Draw"], [home ? "a" : "h", "Lose"]], "", v => { if (v) fixed[i] = v; else delete fixed[i]; run(); });
    });
  }
  const sum = (a, i, j) => d3.sum(a.slice(i, j)), rows = [["Straight to the last 16", o => sum(o.places[club], 0, 8)], ["Play-off round", o => sum(o.places[club], 8, 24)], ["Out", o => sum(o.places[club], 24, 36)], ["Reach the quarter-finals", o => o.reach[club][1]], ["Win the tournament", o => o.reach[club][4]]];
  $("#needs").innerHTML = rows.map(r => `<div class="need"><span>${r[0]}</span><div><u></u><i></i></div><b></b></div>`).join("");
  function needs() {
    [...$("#needs").children].forEach((el, k) => { const p = rows[k][1](now), q = rows[k][1](base); el.querySelector("i").style.transform = `scaleX(${p})`; el.querySelector("u").style.left = q * 100 + "%"; el.querySelector("b").textContent = pct(p); });
    const c = clubs[club], some = Object.keys(fixed).length; $("#t-needs").textContent = some ? `The thin mark shows the chance before you chose results. Average finish now: ${now.points[club].toFixed(1)} points.` : `${c.name} have ${points[club]} points from 6 matches. Choose results to see what changes.`;
  }
  const box = $("#c-places");
  function build() {
    box.innerHTML = ""; const W = box.clientWidth, small = W < 520, L = small ? 86 : 104, rh = small ? 15 : 17, cw = (W - L) / n, H = rh * n + 46;
    svg = d3.select(box).append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("height", H).style("height", H + "px").attr("role", "img").attr("aria-label", "A grid of clubs against finishing places. The numbers for each club are in the panel beside it.");
    const zone = [[0, 8, small ? "Top 8" : "Last 16"], [8, 24, "Play-off round"], [24, 36, "Out"]];
    svg.selectAll(".zone").data(zone).join("text").attr("class", "zone").attr("x", d => L + (d[0] + d[1]) / 2 * cw).attr("y", 10).attr("text-anchor", "middle").text(d => d[2]);
    svg.append("g").selectAll("line").data([8, 24]).join("line").attr("x1", d => L + d * cw).attr("x2", d => L + d * cw).attr("y1", 18).attr("y2", H - 18).attr("stroke", "#6d61b8").attr("stroke-width", 1.5);
    const g = svg.append("g").attr("transform", "translate(0,22)"), r = g.selectAll("g").data(order).join("g").attr("transform", (d, i) => `translate(0,${i * rh})`).style("cursor", "pointer").on("click", (e, d) => choose(d));
    r.append("rect").attr("class", "hit").attr("width", W).attr("height", rh); names = r.append("text").attr("class", "who").attr("x", L - 10).attr("y", rh / 2).attr("dy", ".35em").attr("text-anchor", "end").text(d => clubs[d].short);
    cells = r.selectAll(".cell").data(d => d3.range(n).map(k => [d, k])).join("rect").attr("class", "cell").attr("x", d => L + d[1] * cw + .6).attr("y", 1).attr("width", cw - 1.2).attr("height", rh - 2).attr("rx", 2).attr("fill-opacity", 0);
    r.on("pointermove", (e, d) => { if (!now) return; const k = Math.floor((d3.pointer(e, svg.node())[0] - L) / cw); if (k < 0 || k >= n) return hideTip(); showTip(`<b>${clubs[d].name}</b>${th(k + 1)}: ${pct(now.places[d][k])}<br>Top 8: ${pct(sum(now.places[d], 0, 8))}. Out: ${pct(sum(now.places[d], 24, 36))}`, e); }).on("pointerleave", hideTip);
    svg.selectAll(".tick").data([1, 8, 16, 24, 36]).join("text").attr("class", "zone").attr("x", d => L + (d - .5) * cw).attr("y", H - 6).attr("text-anchor", "middle").text(d => th(d)); mark(); if (now) grid(0);
  }
  const mark = () => names && names.classed("on", d => d === club) && cells.classed("on", d => d[0] === club);
  const grid = (ms = 500) => { const to = still ? cells : cells.transition().duration(ms).delay(d => ms > 600 ? d[1] * 14 + order.indexOf(d[0]) * 8 : 0); to.attr("fill-opacity", d => { const p = now.places[d[0]][d[1]]; return p < .002 ? .035 : Math.min(1, .1 + Math.sqrt(p) * 1.25); }); };
  let seen = false, drawn = false; const first = () => { if (seen && base && !drawn) { drawn = true; grid(900); needs(); } };
  worker.onmessage = ({ data: m }) => { if (m.id !== id) return; now = m.out; if (!base) { base = now; first(); } else { if (!Object.keys(fixed).length) now = base; needs(); if (drawn) grid(); } };
  build(); fixtures(); run(); entered("#club .pair", () => { seen = true; first(); }); redraw.push(build);
}

function predictor(data) {
  const all = data.all.slice().sort((a, b) => d3.ascending(a.name, b.name)), g = data.goals, one = $("#p1"), two = $("#p2"); let kind = "home", score = ["", ""], shown = null;
  for (const [s, name] of [[one, "Arsenal"], [two, "Barcelona"]]) { d3.select(s).selectAll("option").data(all).join("option").attr("value", (d, i) => i).text(d => d.name); s.value = all.findIndex(d => d.name === name); dropdown(s); s.onchange = draw; }
  segment($("#kind"), [["home", "First at home"], ["neutral", "Neutral ground"], ["tie", "Two matches"]], kind, v => { kind = v; legs(); draw(); });
  function legs() {
    const box = $("#first-leg"); box.innerHTML = ""; score = ["", ""]; if (kind !== "tie") return;
    box.innerHTML = `<div class="field"><span id="l-first">First match</span><div class="seg" id="known" role="group" aria-labelledby="l-first"></div></div><div class="controls inner" id="nums" hidden><label><span id="n1"></span><input id="s1" type="number" min="0" max="9" value="1" inputmode="numeric"></label><label><span id="n2"></span><input id="s2" type="number" min="0" max="9" value="0" inputmode="numeric"></label></div>`;
    segment($("#known"), [["no", "Not played yet"], ["yes", "Already played"]], "no", v => { $("#nums").hidden = v === "no"; read(v); draw(); });
    const read = v => { score = v === "yes" || !$("#nums").hidden ? [$("#s1").value, $("#s2").value] : ["", ""]; };
    label(); stepper($("#s1")); stepper($("#s2")); for (const i of ["#s1", "#s2"]) $(i).oninput = () => { read(); draw(); };
  }
  const label = () => { if ($("#n1")) { $("#n1").textContent = `${all[one.value].name} goals`; $("#n2").textContent = `${all[two.value].name} goals`; } };
  const thin = c => c.games < 15;
  function draw() {
    const A = all[one.value], B = all[two.value], box = $("#p-odds"), same = A === B; label();
    if (same) { box.innerHTML = `<p class="body">Choose two different clubs.</p>`; $("#p-grid").innerHTML = ""; $("#p-cap").textContent = ""; return; }
    let parts, list = [], xy, cap;
    if (kind === "tie") {
      const known = score[0] !== "" && score[1] !== "", lead = known ? Math.max(0, Math.min(9, +score[0])) - Math.max(0, Math.min(9, +score[1])) : null, t = Engine.tieFor(g, A.rating, B.rating, lead); parts = [[A.name, t.a, "a"], [B.name, 1 - t.a, "b"]];
      list = [["Settled without extra time", t.win + t.lose], ["Settled in extra time", t.extraWin + t.extraLose], ["Penalties", t.pens]]; const s = Engine.expected(g, B.rating, A.rating, 1); xy = [s[1], s[0]]; cap = `Second match, at ${B.name}: chance of each score`;
    } else {
      xy = Engine.expected(g, A.rating, B.rating, kind === "home" ? 1 : 0); const v = Engine.versus(...xy); parts = [[A.name, v[0], "a"], ["Draw", v[1], "d"], [B.name, v[2], "b"]]; cap = kind === "home" ? `At ${A.name}: chance of each score` : "On neutral ground: chance of each score";
      list = [[`${A.name}, average goals`, xy[0].toFixed(1)], [`${B.name}, average goals`, xy[1].toFixed(1)]];
    }
    const p = Engine.poisson(xy[0], 10), q = Engine.poisson(xy[1], 10); let best = [0, 0]; for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) if (p[i] * q[j] > p[best[0]] * q[best[1]]) best = [i, j];
    const shape = kind === "tie" ? 2 : 3;
    if (shown !== shape) { box.innerHTML = `<div class="odds">${parts.map(x => `<div class="${x[2]}"><span></span><b></b></div>`).join("")}</div><div class="split-bar">${parts.map(x => `<i class="${x[2]}"></i>`).join("")}</div><dl></dl><p class="small"></p>`; shown = shape; }
    parts.forEach((x, i) => { const el = box.querySelector(".odds").children[i], b = el.lastChild, from = +b.dataset.v || 0, o = { v: from }; el.firstChild.textContent = x[0]; b.dataset.v = x[1]; gsap.killTweensOf(b); if (still) b.textContent = pct(x[1]); else gsap.to(o, { v: x[1], duration: .5, onUpdate: () => { if (+b.dataset.v === x[1]) b.textContent = pct(o.v); }, onComplete: () => { if (+b.dataset.v === x[1]) b.textContent = pct(x[1]); } }); box.querySelector(".split-bar").children[i].style.flexGrow = Math.max(.001, x[1]); });
    box.querySelector("dl").innerHTML = list.map(x => `<div><dt>${x[0]}</dt><dd>${typeof x[1] === "number" ? pct(x[1]) : x[1]}</dd></div>`).join("");
    const few = [A, B].filter(thin); box.querySelector(".small").textContent = (kind === "tie" ? `Chance to go through. ${A.name} play the first match at home. ` : "After 90 minutes. ") + (few.length ? `Less certain: I only have ${few.map(c => `${c.games} matches in the past year for ${c.name}`).join(" and ")}.` : "");
    $("#p-cap").textContent = cap; const n = 6, max = p[best[0]] * q[best[1]], grid = $("#p-grid");
    if (!grid.children.length) grid.innerHTML = `<span></span>${d3.range(n).map(j => `<span class="ax">${j}</span>`).join("")}` + d3.range(n).map(i => `<span class="ax">${i}</span>` + d3.range(n).map(j => `<div data-k="${i}-${j}"></div>`).join("")).join("");
    grid.querySelectorAll("div").forEach(el => { const [i, j] = el.dataset.k.split("-"), x = p[i] * q[j]; el.style.setProperty("--p", Math.pow(x / max, .8).toFixed(3)); el.className = i > j ? "a" : j > i ? "b" : "d"; el.textContent = x >= .01 ? Math.round(x * 100) + "%" : ""; el.classList.toggle("top-score", +i === best[0] && +j === best[1]); el.onpointermove = e => showTip(`<b>${A.name} ${i}–${j} ${B.name}</b>${(x * 100).toFixed(1)}%`, e); el.onpointerleave = hideTip; });
    grid.dataset.a = A.name; grid.dataset.b = B.name; grid.style.setProperty("--a", `"${A.name} goals"`); grid.style.setProperty("--b", `"${B.name} goals"`);
  }
  legs(); draw();
}

function comebacks(data) {
  const all = data.threads.map(([season, stage, winner, loser, gap, score, how]) => ({ season, stage, winner, loser, gap, score, how, end: score.split("-").reduce((a, b) => a - b) })), back = all.filter(d => d.gap < 0), G = d3.range(1, 7).map(k => { const of = all.filter(d => Math.abs(d.gap) === k); return [k, of.filter(d => d.gap < 0).length, of.length]; });
  $("#t-come").textContent = `Since 2011/12, ${all.length} two-match ties had a leader after the first match. The club behind turned ${back.length} of them around, about one in five. From one goal down it was ${G[0][1]} of ${G[0][2]}. From three or more down it was only ${d3.sum(G.slice(2), g => g[1])} of ${d3.sum(G.slice(2), g => g[2])}.`;
  $("#c-rates").innerHTML = G.map(([k, a, b]) => `<div><span>${k} goal${k > 1 ? "s" : ""} behind</span><p>${d3.range(b).map(i => `<i class="${i < a ? "on" : ""}"></i>`).join("")}</p><b>${a} of ${b}</b></div>`).join("");
  const box = $("#c-threads"); let seen = false;
  function draw() {
    box.innerHTML = ""; const W = box.clientWidth, H = box.clientHeight, m = { l: 34, r: 12, t: 26, b: 34 }, small = W < 520, x0 = m.l + 8, x1 = W - m.r - 8, y = d3.scaleLinear([-4.6, 12.6], [H - m.b, m.t]), rnd = Engine.random(9), svg = d3.select(box).append("svg").attr("role", "img").attr("aria-label", `${all.length} lines, one for each tie. ${back.length} start below zero and end level or ahead.`);
    const ax = svg.append("g").attr("class", "axis"); [-4, -2, 0, 2, 4, 6, 8, 10, 12].forEach(v => { ax.append("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y(v)).attr("y2", y(v)).attr("stroke-width", v ? 1 : 2).style("stroke", v ? null : "#8478c9"); ax.append("text").attr("x", m.l - 10).attr("y", y(v)).attr("dy", ".35em").attr("text-anchor", "end").text(v > 0 ? "+" + v : v < 0 ? "−" + -v : 0); });
    ax.append("text").attr("x", x0).attr("y", H - 8).text("After the first match"); ax.append("text").attr("x", x1).attr("y", H - 8).attr("text-anchor", "end").text("At the end"); ax.append("text").attr("x", m.l).attr("y", 10).text("Goals ahead overall");
    const line = d3.linkHorizontal(), path = svg.append("g").attr("fill", "none").selectAll("path").data([...all].sort((a, b) => (a.gap < 0) - (b.gap < 0))).join("path").attr("d", d => line({ source: [x0, y(d.gap + (rnd() - .5) * .62)], target: [x1, y(d.end + (rnd() - .5) * .62)] })).attr("stroke", d => d.gap < 0 ? "#ff9a5c" : VIOLET).attr("stroke-width", d => d.gap < 0 ? 2 : 1.2).attr("stroke-opacity", d => d.gap < 0 ? .92 : .3);
    const big = all.reduce((a, b) => b.gap < a.gap ? b : a); svg.append("text").attr("class", "lbl").attr("x", x0 + (small ? 8 : 30)).attr("y", y(-4) + (small ? 18 : 20)).text(`${big.winner} ${big.score.replace("-", "–")} ${small ? "PSG" : big.loser}, ${big.season.replace("-", "/")}`);
    const near = e => { const [px, py] = d3.pointer(e, svg.node()); let best, dist = 18; path.each(function (d) { const L = this._l ||= this.getTotalLength(); let a = 0, b = L; for (let i = 0; i < 9; i++) { const c = (a + b) / 2; this.getPointAtLength(c).x < px ? a = c : b = c; } const g = Math.abs(this.getPointAtLength(a).y - py) - (d.gap < 0 ? 3 : 0); if (g < dist) { dist = g; best = this; } }); return best; };
    svg.append("rect").attr("width", W).attr("height", H).attr("fill", "transparent").on("pointermove", e => { const n = near(e); path.attr("stroke-opacity", function (d) { return n === this ? 1 : d.gap < 0 ? (n ? .4 : .92) : n ? .14 : .3; }).attr("stroke-width", function (d) { return n === this ? 4 : d.gap < 0 ? 2 : 1.2; }); if (!n) return hideTip(); const d = d3.select(n).datum(); showTip(`<b>${d.winner} ${d.score.replace("-", "–")} ${d.loser}</b>${d.season.replace("-", "/")}, ${d.stage.toLowerCase()}<br>${d.gap < 0 ? `${-d.gap} behind` : `${d.gap} ahead`} after the first match<br>${d.how === "Goals" ? "Won on goals" : d.how === "Away goals" ? "Won on away goals" : `Decided in ${d.how.toLowerCase()}`.replace("in penalties", "on penalties")}`, e); }).on("pointerleave", () => { hideTip(); path.attr("stroke-opacity", d => d.gap < 0 ? .92 : .3).attr("stroke-width", d => d.gap < 0 ? 2 : 1.2); });
    if (!still && !seen) path.attr("pathLength", 1).attr("stroke-dasharray", 1).attr("stroke-dashoffset", 1);
    box.go = () => { seen = true; path.transition().duration(d => d.gap < 0 ? 1500 : 1000).delay((d, i) => d.gap < 0 ? 900 + (i - all.length + back.length) * 45 : i * 5).ease(d3.easeCubicInOut).attr("stroke-dashoffset", 0).on("end", function () { d3.select(this).attr("stroke-dasharray", null).attr("pathLength", null); }); };
  }
  draw(); redraw.push(draw); if (!still) entered(box, () => { box.go(); gsap.from("#c-rates i.on", { scale: 0, duration: .4, stagger: .02, delay: .4 }); });
}

function trust(data) {
  const champ = data.past[0].champion; $("#t-trust").textContent = `I ran the same method on the last two seasons, using only results from before each date. ${champ} won both, and it never had them as favourites.`;
  $("#c-past").innerHTML = data.past.map(o => { const f = o.top[0], x = p => p / .35 * 100; return `<div class="when"><p><b>${o.season.replace("-", "/")}</b> ${o.when.toLowerCase()}</p>${[[f[0], f[1], ""], [champ + ", " + th(o.rank), o.chance, "champ"]].map(r => `<div class="pr ${r[2]}"><span>${r[0]}</span><div><i style="width:${x(r[1])}%"></i></div><b>${pct(r[1])}</b></div>`).join("")}</div>`; }).join("");
  const box = $("#c-cal"), T = data.ties;
  function draw() {
    box.innerHTML = ""; const W = box.clientWidth, H = box.clientHeight, m = { l: 46, r: 16, t: 14, b: 50 }, x = d3.scaleLinear([.5, 1], [m.l, W - m.r]), y = d3.scaleLinear([.4, 1], [H - m.b, m.t]), svg = d3.select(box).append("svg").attr("role", "img").attr("aria-label", T.bins.map(b => `Said ${pct(b[1])}, right ${pct(b[2])} of ${b[0]} ties`).join(". ")), ax = svg.append("g").attr("class", "axis");
    [.4, .6, .8, 1].forEach(v => { ax.append("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y(v)).attr("y2", y(v)); ax.append("text").attr("x", m.l - 8).attr("y", y(v)).attr("dy", ".35em").attr("text-anchor", "end").text(pct(v)); }); [.5, .6, .7, .8, .9, 1].forEach(v => ax.append("text").attr("x", x(v)).attr("y", H - m.b + 20).attr("text-anchor", v === 1 ? "end" : "middle").text(pct(v)));
    ax.append("text").attr("x", (m.l + W - m.r) / 2).attr("y", H - 6).attr("text-anchor", "middle").text("Chance it gave its pick. Bigger circle: more ties");
    svg.append("line").attr("x1", x(.5)).attr("y1", y(.5)).attr("x2", x(1)).attr("y2", y(1)).attr("stroke", "#5a4fa3").attr("stroke-width", 1.5).attr("stroke-dasharray", "5 5"); svg.append("text").attr("class", "lbl thin").attr("x", x(.905)).attr("y", y(.875)).attr("text-anchor", "start").text("Perfect");
    const dots = svg.append("g").selectAll("circle").data(T.bins).join("circle").attr("cx", b => x(b[1])).attr("cy", b => y(b[2])).attr("r", b => Math.sqrt(b[0]) * 2.1).attr("fill", "#6647e0").attr("stroke", "#ece9fb").attr("stroke-width", 2).on("pointermove", (e, b) => showTip(`<b>${b[0]} ties</b>It said ${pct(b[1])}. Its pick went through ${pct(b[2])} of the time.`, e)).on("pointerleave", hideTip);
    box.go = () => dots.attr("r", 0).transition().duration(700).delay((d, i) => i * 90).ease(d3.easeBackOut).attr("r", b => Math.sqrt(b[0]) * 2.1);
  }
  draw(); redraw.push(draw); if (!still) entered(box, () => { box.go(); gsap.from("#c-past i", { scaleX: 0, transformOrigin: "left", duration: .8, stagger: .07, ease: "power3.out" }); });
  const [same, , full] = data.scores; $("#t-model").textContent = `Over many matches it holds up better. Its pick went through in ${T.right} of ${T.tested} ties. In ${full[3]} matches from seasons it hadn't learned from, it named the right result ${pct(full[2])} of the time. Always picking the home side was right ${pct(same[2])} of the time.`;
}
