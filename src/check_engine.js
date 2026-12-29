// Checks the website's engine against the Python forecast. Run: node src/check_engine.js
const E = require("../site/engine.js"), d = JSON.parse(require("fs").readFileSync(__dirname + "/../site/data/site.json"));
let t = Date.now(); const r = E.simulate(d, 20000, 1); console.log("20,000 runs in", Date.now() - t, "ms");
let worst = 0; const gaps = [];
d.clubs.forEach((c, i) => { const mine = [r.places[i].slice(0, 8).reduce((a, b) => a + b), r.places[i].slice(0, 24).reduce((a, b) => a + b), ...r.reach[i]]; mine.forEach((x, k) => { gaps.push(Math.abs(x - c.chance[k])); worst = Math.max(worst, gaps.at(-1)); }); if (i < 5) console.log(c.short, mine.map(x => x.toFixed(3)).join(" "), "| python", c.chance.map(x => x.toFixed(3)).join(" ")); });
console.log("biggest gap", worst.toFixed(4), "average", (gaps.reduce((a, b) => a + b) / gaps.length).toFixed(4));
if (worst > .02) throw Error("The website and Python disagree");
// A fixed bracket: exact chances against plain simulation
const rnd = E.random(3), order = d.clubs.map((_, i) => i).sort((a, b) => d.clubs[a].place - d.clubs[b].place), sides = E.draw(order, rnd); t = Date.now(); const b = E.bracket(d, sides, {}); console.log("bracket in", Date.now() - t, "ms; sums", b.map(x => x.reduce((p, q) => p + q).toFixed(3)).slice(-3).join(" "));
const p = E.bracket(d, sides, { 22: order[0] }); console.log("forced winner", p[22][order[0]]);
console.log("level tie", E.tieFor(d.goals, 1700, 1700, null).a.toFixed(3), "a goal ahead", E.tieFor(d.goals, 1700, 1700, 1).a.toFixed(3), "3 ahead", E.tieFor(d.goals, 1700, 1700, 3).a.toFixed(3));
