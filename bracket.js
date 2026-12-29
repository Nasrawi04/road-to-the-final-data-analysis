// The knockout bracket. Ties are numbered as in engine.js; picks holds {tie: club}.
function bracketGame(data) {
  const $ = s => document.querySelector(s), tree = $("#tree"), clubs = data.clubs, still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ROUND = t => t < 8 ? 0 : t < 16 ? 1 : t < 20 ? 2 : t < 22 ? 3 : 4, NAMES = ["Play-offs", "Round of 16", "Quarter-finals", "Semi-finals", "Final"], FROM = { 16: [8, 9], 17: [10, 11], 18: [12, 13], 19: [14, 15], 20: [16, 17], 21: [18, 19], 22: [20, 21] };
  const average = clubs.map((_, i) => i).sort((a, b) => clubs[a].place - clubs[b].place), wait = ms => new Promise(r => setTimeout(r, still ? 0 : ms)), pct = p => p > .995 && p < 1 ? ">99%" : p < .005 && p > 0 ? "<1%" : Math.round(p * 100) + "%";
  let sides, picks = {}, made = {}, scores = {}, odds, start, draws = 0, busy = 0, round = 0, order = average;

  // Build the cards once, then only change what's inside them
  const lines = document.createElementNS("http://www.w3.org/2000/svg", "svg"); lines.setAttribute("aria-hidden", "true"); tree.append(lines);
  const cards = d3.range(23).map(t => {
    const el = document.createElement("div"); el.className = `tie r${ROUND(t)}`; el.dataset.t = t; el.setAttribute("role", "group");
    el.innerHTML = `<button type="button" class="side"><i></i><span></span><b></b></button><button type="button" class="side"><i></i><span></span><b></b></button>`;
    [...el.children].forEach((b, k) => b.onclick = () => { if (!busy) send(t, +b.dataset.club); }); tree.append(el); return el;
  });
  const crown = document.createElement("div"); crown.className = "crown"; crown.innerHTML = `<small></small><strong></strong><em></em>`; tree.append(crown);
  const heads = NAMES.flatMap((n, i) => i < 4 ? [[n, i], [n, 8 - i]] : [[n, 4]]).map(([n, c]) => { const e = document.createElement("div"); e.className = "col-head"; e.textContent = n; e.dataset.c = c; tree.append(e); return e; });
  const paths = d3.range(22).map(() => { const g = document.createElementNS(lines.namespaceURI, "path"); lines.append(g); return g; });
  $("#rounds").innerHTML = NAMES.map((n, i) => `<button type="button" aria-pressed="${!i}">${n}</button>`).join("");
  [...$("#rounds").children].forEach((b, i) => b.onclick = () => show(i));
  function show(i) { round = i; [...$("#rounds").children].forEach((b, k) => b.setAttribute("aria-pressed", k === i)); tree.dataset.round = i; const R = $("#rounds"), on = R.children[i]; R.scrollTo?.({ left: on.offsetLeft - R.offsetLeft - 40, behavior: still ? "auto" : "smooth" }); }

  const top = t => { let best = 0; odds[t].forEach((p, c) => { if (p > odds[t][best]) best = c; }); return best; };
  const feeder = (t, club) => t < 8 ? null : t < 16 ? (sides.flat()[t - 8].top === club ? null : t - 8) : FROM[t].find(f => odds0(f, club));
  const odds0 = (t, club) => { const T = sides.flat(); if (t < 8) return T[t].low === club || T[t].seed === club; if (t < 16) return T[t - 8].top === club || odds0(t - 8, club); return FROM[t].some(f => odds0(f, club)); };
  function sidesOf(t) { // [club, is it certain to be here, where it stands]
    const T = sides.flat(), from = f => picks[f] != null ? [picks[f], true] : [top(f), false];
    if (t < 8) return [[T[t].low, true, T[t].lowPlace], [T[t].seed, true, T[t].seedPlace]];
    if (t < 16) return [from(t - 8), [T[t - 8].top, true, T[t - 8].place]];
    return FROM[t].map(from);
  }
  function prune() { for (let t = 8; t < 23; t++) if (picks[t] != null) { const f = feeder(t, picks[t]); if (f != null && picks[f] !== picks[t]) drop(t); } }
  const drop = t => { delete picks[t]; delete made[t]; delete scores[t]; };

  function send(t, club) {
    const before = odds[22].slice(), name = clubs[club].name;
    if (picks[t] === club) { for (let k = t; k < 23; k++) if (picks[k] === club) drop(k); update(); return say(`${name}'s win is cleared.`, before, club); }
    for (let k = t; k != null; k = feeder(k, club)) { if (picks[k] !== club) { drop(k); picks[k] = club; made[k] = "you"; } }
    prune(); update(t); say(t === 22 ? `${name} win it.` : `${name} go through to the ${["round of 16", "quarter-finals", "semi-finals", "final"][ROUND(t)]}.`, before, club);
  }
  function say(text, before, club) {
    const now = odds[22], moves = now.map((p, c) => [c, p - before[c]]).filter(m => m[0] !== club && Math.abs(m[1]) > .004).sort((a, b) => b[1] - a[1]); let more = "";
    if (now[club] < 1 && Math.abs(now[club] - before[club]) > .004) more += ` Their chance to win it goes from ${pct(before[club])} to ${pct(now[club])}.`;
    if (now[club] < 1 && moves.length) { const m = Math.abs(moves[0][1]) > Math.abs(moves.at(-1)[1]) ? moves[0] : moves.at(-1); more += ` ${clubs[m[0]].name} ${m[1] > 0 ? "gain" : "lose"} the most: ${pct(before[m[0]])} to ${pct(now[m[0]])}.`; }
    $("#b-say").textContent = text + more;
  }

  function update(lit) {
    odds = Engine.bracket(data, sides, picks); if (!start) start = odds[22].slice();
    cards.forEach((el, t) => {
      const two = sidesOf(t); el.setAttribute("aria-label", NAMES[ROUND(t)]); el.classList.toggle("done", picks[t] != null);
      [...el.children].forEach((b, k) => {
        const [club, sure, place] = two[k], p = odds[t][club], won = picks[t] === club, lost = picks[t] != null && !won, s = scores[t];
        b.dataset.club = club; b.className = `side${sure ? "" : " maybe"}${won ? " won" : ""}${lost ? " lost" : ""}${won && (made[t] === "you" || picks[22] === club) ? " you" : ""}`;
        b.children[0].style.transform = `scaleX(${lost ? 0 : p})`; b.children[1].textContent = clubs[club].short; b.children[2].textContent = s ? (won ? s[0] : s[1]) : won ? "✓" : lost ? (sure ? "out" : "") : pct(p); b.setAttribute("aria-pressed", won);
        b.title = `${clubs[club].name}${place ? `, ${place}${["th", "st", "nd", "rd"][place % 100 > 10 && place % 100 < 14 ? 0 : place % 10] || "th"} in the table` : ""}`;
        b.setAttribute("aria-label", `${clubs[club].name}, ${won ? "through" : lost ? "out" : pct(p) + " to win this tie"}`);
      });
    });
    paths.forEach((p, t) => { p.setAttribute("class", picks[t] != null ? (made[t] === "you" || picks[t] === picks[22] ? "you" : "on") : ""); });
    const champ = picks[22]; crown.classList.toggle("won", champ != null); const fav = champ ?? top(22);
    crown.children[0].textContent = champ != null ? "Champions" : "Favourites from here"; crown.children[1].textContent = clubs[fav].short; crown.children[2].textContent = champ != null ? `${pct(start[champ])} when the draw was made` : `${pct(odds[22][fav])} to win it`;
    $("#clear").disabled = !Object.keys(picks).length; bars(); if (lit != null && !still) pulse(lit);
  }
  // A light runs along the road to the next round
  function pulse(t) {
    if (t === 22) return burst(); const path = paths[t], long = path.getTotalLength?.() || 0; if (!long || matchMedia("(max-width:1259px)").matches) return;
    const dot = document.createElementNS(lines.namespaceURI, "circle"); dot.setAttribute("r", 5); dot.setAttribute("class", "spark"); dot.setAttribute("cx", -99); lines.append(dot); const o = { u: 0 };
    gsap.to(o, { u: 1, duration: .6, ease: "power2.inOut", onUpdate: () => { const p = path.getPointAtLength(o.u * long); dot.setAttribute("cx", p.x); dot.setAttribute("cy", p.y); }, onComplete: () => dot.remove() });
  }
  function burst() {
    for (let i = 0; i < 34; i++) { const s = document.createElement("i"); s.className = "bit"; crown.append(s); const a = Math.random() * Math.PI * 2, r = 70 + Math.random() * 150; gsap.fromTo(s, { x: 0, y: 0, opacity: 1, scale: 1 }, { x: Math.cos(a) * r, y: Math.sin(a) * r * .8 + 30, opacity: 0, scale: .2, duration: 1 + Math.random() * .7, ease: "power3.out", onComplete: () => s.remove() }); }
    gsap.fromTo(crown.children[1], { scale: .7 }, { scale: 1, duration: .8, ease: "back.out(2.4)" });
  }

  const barRows = new Map();
  function bars() {
    const box = $("#b-win"), champ = picks[22], over = champ != null, all = (over ? start : odds[22]).map((p, c) => [c, p]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]), list = all.slice(0, 8);
    if (over && !list.some(x => x[0] === champ)) list[7] = all.find(x => x[0] === champ); $("#b-win-h").textContent = over ? "Chance to win when the draw was made" : "Chance to win it from here"; const max = Math.max(.3, list[0][1]);
    for (const [c, el] of barRows) if (!list.some(x => x[0] === c)) { el.remove(); barRows.delete(c); }
    list.forEach(([c, p], i) => {
      let el = barRows.get(c); if (!el) { el = document.createElement("div"); el.className = "wb"; el.innerHTML = `<span>${clubs[c].short}</span><div><i></i></div><b></b><small></small>`; el.style.transform = `translateY(${i * 34}px)`; box.append(el); barRows.set(c, el); }
      el.style.transform = `translateY(${i * 34}px)`; el.querySelector("i").style.transform = `scaleX(${p / max})`; el.querySelector("b").textContent = pct(p);
      el.classList.toggle("champ", c === champ); const d = Math.round(p * 100) - Math.round(start[c] * 100); el.querySelector("small").textContent = d ? `${d > 0 ? "+" : "−"}${Math.abs(d)}` : ""; el.querySelector("small").className = d < 0 ? "down" : "";
    });
    box.style.height = list.length * 34 + "px";
  }

  function layout() {
    if (matchMedia("(max-width:1259px)").matches) { cards.forEach(c => c.removeAttribute("style")); tree.removeAttribute("style"); return; }
    const W = tree.clientWidth, gap = 20, mid = 156, cw = (W - gap * 8 - mid) / 8, H = 640, top0 = 44, ch = 64, row = (H - top0) / 4, xs = c => c < 4 ? c * (cw + gap) : c === 4 ? 4 * (cw + gap) : 4 * (cw + gap) + mid + gap + (c - 5) * (cw + gap);
    tree.style.height = H + "px"; const pos = {};
    const y = t => t < 8 ? y(t + 8) - ch * .25 : t < 16 ? top0 + row * ((t - 8) % 4 + .5) : t < 22 ? (y(FROM[t][0]) + y(FROM[t][1])) / 2 : top0 + row * 2 + 58;
    cards.forEach((el, t) => { const r = ROUND(t), right = t < 8 ? t >= 4 : t < 16 ? t >= 12 : t < 20 ? t >= 18 : t === 21, c = t === 22 ? 4 : right ? 8 - r : r, w = c === 4 ? mid : cw; pos[t] = { x: xs(c), y: y(t), w, right }; Object.assign(el.style, { left: pos[t].x + "px", top: pos[t].y - ch / 2 + "px", width: w + "px" }); });
    crown.style.top = top0 + row * 2 - 128 + "px"; crown.style.left = xs(4) - 40 + "px"; crown.style.width = mid + 80 + "px";
    heads.forEach(h => { const c = +h.dataset.c; h.style.left = xs(c) + "px"; h.style.width = (c === 4 ? mid : cw) + "px"; });
    paths.forEach((p, t) => {
      const n = Engine.NEXT[t], a = pos[t], b = pos[n], k = t < 8 ? 0 : t < 20 ? t % 2 : t - 20, y2 = b.y + (k ? ch / 4 : -ch / 4), y1 = a.y, x1 = a.right ? a.x : a.x + a.w, x2 = a.right ? b.x + b.w : b.x, m = (x1 + x2) / 2, s = Math.sign(y2 - y1), r = Math.min(8, Math.abs(y2 - y1) / 2), d = a.right ? -1 : 1;
      p.setAttribute("d", Math.abs(y2 - y1) < 1 ? `M${x1},${y1}H${x2}` : `M${x1},${y1}H${m - r * d}Q${m},${y1} ${m},${y1 + r * s}V${y2 - r * s}Q${m},${y2} ${m + r * d},${y2}H${x2}`);
    });
  }

  function deal(newOrder, note, rnd) {
    order = newOrder; sides = Engine.draw(order, rnd); picks = {}; made = {}; scores = {}; start = null; $("#b-note").textContent = note; $("#b-say").textContent = ""; update();
    if (!still) gsap.fromTo(cards.map(c => c), { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: .45, stagger: { each: .018, from: "edges" }, clearProps: "transform,opacity" });
  }
  // Two matches, extra time, then penalties, with real goals so there's a score to show
  function play(rnd, a, b, final) {
    const g = data.goals, P = rnd.poisson, sum = (l, k) => [P(l), P(k)]; let x, y, l, m;
    if (final) { [l, m] = Engine.expected(g, a, b, 0);[x, y] = sum(l, m); } else { const [p, q] = Engine.expected(g, a, b, 1), one = sum(p, q);[m, l] = Engine.expected(g, b, a, 1); const two = sum(l, m); x = one[0] + two[0]; y = one[1] + two[1]; }
    if (x === y) { x += P(l / 3); y += P(m / 3); } const pens = x === y, win = pens ? rnd() < .5 : x > y; return { win, score: win ? [x + (pens ? " p" : ""), y] : [y + (pens ? " p" : ""), x] };
  }
  async function playOut() {
    const turn = ++busy, rnd = Engine.random(Math.random() * 1e9), R = clubs.map(c => c.rating + Engine.WOBBLE * rnd.normal()), small = matchMedia("(max-width:1259px)").matches; $("#play").textContent = "Stop"; $("#redraw").disabled = true;
    if (picks[22] != null) { for (const t in picks) if (made[t] !== "you" || +t === 22) drop(t); prune(); update(); await wait(400); }
    for (let r = 0; r < 5 && busy === turn; r++) {
      if (small) show(r); let any = false;
      for (let t = 0; t < 23 && busy === turn; t++) {
        if (ROUND(t) !== r || picks[t] != null) continue; any = true; const T = sides.flat(), a = t < 8 ? T[t].low : picks[Engine.FEED[t][0]], b = t < 8 ? T[t].seed : t < 16 ? T[t - 8].top : picks[Engine.FEED[t][1]], res = play(rnd, R[a], R[b], t === 22);
        picks[t] = res.win ? a : b; made[t] = "sim"; scores[t] = res.score; update(t); await wait([130, 170, 320, 520, 0][r]);
      }
      if (any) await wait([500, 650, 800, 1100, 0][r]);
    }
    if (busy === turn && picks[22] != null) { const c = picks[22]; $("#b-say").textContent = `${clubs[c].name} win this one. They had a ${pct(start[c])} chance when the draw was made. "p" means won on penalties.`; }
    busy = 0; $("#play").textContent = picks[22] != null ? "Play it again" : "Play it out"; $("#redraw").disabled = false;
  }
  $("#play").onclick = () => { if (busy) { busy = -1; return; } playOut(); };
  $("#clear").onclick = () => { if (busy) busy = -1; picks = {}; made = {}; scores = {}; $("#play").textContent = "Play it out"; $("#b-say").textContent = ""; update(); show(0); };
  $("#redraw").onclick = () => { draws++; const rnd = Engine.random(Math.random() * 1e9), s = Engine.season(data, rnd); $("#play").textContent = "Play it out"; show(0); deal(s.order, `New draw ${draws}: one simulated end to the league phase, then a random draw.`, rnd); };
  show(0); layout(); deal(average, "This one uses each club's average finish and a random draw. The real draw is on 29 January 2027.", Engine.random(5));
  return { layout };
}
