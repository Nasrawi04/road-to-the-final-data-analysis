// The opening scene. Every light is a club in one simulated season, climbing round by round until it goes out.
function tower(data, reduced) {
  const canvas = document.querySelector("#tower"), ctx = canvas.getContext("2d"), N = 1000, EXTRA = 500, TAU = Math.PI * 2;
  const RADIUS = [1, .74, .53, .35, .17, 0], HEIGHT = [0, .12, .3, .54, .84, 1.26], SLOTS = [36, 16, 8, 4, 2, 1];
  const HOT = "255,154,92", rnd = Engine.random(11), ease = x => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x), lerp = (a, b, t) => a + (b - a) * t;
  const angleOf = (level, slot) => (slot + .5) / SLOTS[level] * TAU;

  // 1,000 lights share out the wins exactly as the forecast does
  const share = data.clubs.map(c => c.chance[6] * N), count = share.map(Math.floor);
  share.map((x, i) => [x - count[i], i]).sort((a, b) => b[0] - a[0]).slice(0, N - d3.sum(count)).forEach(([, i]) => count[i]++);
  const shown = 8, rows = data.clubs.slice(0, shown).map((c, i) => ({ name: c.short, n: count[i], p: c.chance[6] }));
  rows.push({ name: "The other 28", n: d3.sum(count.slice(shown)), p: d3.sum(data.clubs.slice(shown), c => c.chance[6]) });
  const lights = []; let left = rows.map(r => r.n), row = 0, k = 0;
  for (let i = 0; i < N + EXTRA; i++) {
    const club = rnd() * 36 | 0, ch = data.clubs[club].chance, u = rnd();
    const reach = u < ch[6] ? 5 : u < ch[5] ? 4 : u < ch[4] ? 3 : u < ch[3] ? 2 : u < ch[2] ? 1 : 0;
    const slot = [club, ((club + .5) / 36 * 16 + (rnd() - .5) * 1.6 + 16 | 0) % 16]; for (let l = 2; l < 6; l++) slot.push(slot[l - 1] >> 1);
    const a = slot.map((s, l) => angleOf(l, s) + (rnd() - .5) * [.12, .1, .12, .16, .2, 0][l]);
    for (let l = 1; l < 6; l++) { while (a[l] - a[l - 1] > Math.PI) a[l] -= TAU; while (a[l] - a[l - 1] < -Math.PI) a[l] += TAU; } a[5] = a[4];
    const o = { a, reach, speed: .5 + rnd() * .5, phase: rnd() * 9, delay: rnd(), size: .7 + rnd() * .7 };
    if (i < N) { while (k >= left[row]) { row++; k = 0; } o.row = row; o.k = k++; }
    lights.push(o);
  }

  let W, H, D, S, cx, cy, phone, box;
  function size() {
    D = Math.min(2, devicePixelRatio || 1); W = canvas.clientWidth; H = canvas.clientHeight; canvas.width = W * D; canvas.height = H * D; phone = W < 800;
    const text = document.querySelector("#lead").getBoundingClientRect().bottom - document.querySelector(".hero").getBoundingClientRect().top; // on phones the tower stands below the text
    S = phone ? Math.min(W * .46, Math.max(90, (H - text - 60) / 1.85)) : Math.min(W * .275, H * .44); cx = phone ? W / 2 : W * .71; cy = phone ? Math.max(H * .7, text + 44 + S * 1.16) : H * .66;
    box = phone ? { x: 20, y: 70, w: W - 40, h: H * .47 } : { x: W * .46, y: H * .15, w: W * .49, h: H * .7 };
    place();
  }
  // Where each light rests in the two charts
  let gap, rowH, tall, deep;
  function place() {
    tall = 4; rowH = box.h / rows.length; const label = phone ? 92 : 118, long = Math.ceil(rows[0].n / tall);
    gap = Math.min((box.w - label - 52) / long, rowH / (tall + 1.6)); deep = phone ? 20 : 28; const wide = Math.ceil(rows[0].n / deep), rest = N - rows[0].n, g2 = Math.min((box.w - 24) / (wide + Math.ceil(rest / deep) + 3), box.h * .85 / deep);
    let n = 0, top = box.y + (box.h - g2 * deep) / 2 + 16;
    lights.forEach(o => {
      if (o.row == null) return;
      o.bx = box.x + label + (o.k / tall | 0) * gap; o.by = box.y + o.row * rowH + rowH / 2 + (o.k % tall - (tall - 1) / 2) * gap;
      const j = o.row ? n++ : o.k; o.cx = box.x + (o.row ? (wide + 3) * g2 : 0) + (j / deep | 0) * g2; o.cy = top + (j % deep) * g2; o.g2 = g2;
    });
    place.label = label; place.top = top; place.other = box.x + (wide + 3) * g2;
  }

  let turn = 0, tilt = 0, pointerX = 0, pointerY = 0, mx = 0, my = 0, zoom = 1, ox = 0, oy = 0, st = 0, ct = 1;
  const P = { x: 0, y: 0, z: 0 };
  function project(angle, r, y) {
    const x = Math.cos(angle + turn) * r, z = Math.sin(angle + turn) * r, depth = y * st + z * ct, f = 3.6 / (3.6 - depth) * S * zoom;
    P.x = ox + x * f; P.y = oy + (z * st - y * ct) * f; P.z = depth; return P;
  }
  // A point on a light's road: straight in, round the ring, straight in again, like the lines of a bracket
  function at(a, t) {
    const l = Math.min(4, t | 0), u = t - l, e = ease(u);
    return project(lerp(a[l], a[l + 1], ease((u - .2) / .6)), lerp(RADIUS[l], RADIUS[l + 1], u), lerp(HEIGHT[l], HEIGHT[l + 1], e));
  }
  const bones = [];
  for (let l = 0; l < 5; l++) for (let s = 0; s < SLOTS[l]; s++) { const a = angleOf(l, s); let b = l ? angleOf(l + 1, s >> 1) : angleOf(1, (s + .5) / 36 * 16 | 0); if (l === 4) b = a; bones.push([l, a, b]); }

  // One simulated season, drawn as a bracket from above
  let run, since = 0;
  function newRun(seed) {
    const r = Engine.random(seed), s = Engine.season(data, r), sides = Engine.draw(s.order, r), T = Engine.tables(data.goals), beat = (a, b, one) => r() < Engine.look(one ? T.one : T.two, s.R[a] - s.R[b]) ? a : b;
    const levels = [[], [], [], [], [], []];
    for (const side of sides) for (const t of side) levels[1].push(beat(t.low, t.seed), t.top);
    const L = levels[1];
    for (let i = 0; i < 16; i += 2) levels[2].push(beat(L[i], L[i + 1]));
    for (let l = 3; l < 6; l++) for (let i = 0; i < levels[l - 1].length; i += 2) levels[l].push(beat(levels[l - 1][i], levels[l - 1][i + 1], l === 5));
    run = levels; since = performance.now(); return run;
  }

  const steps = [...document.querySelectorAll(".step")], hero = document.querySelector(".hero");
  const entry = el => { const r = el.getBoundingClientRect(); return ease((H - r.top - H * .12) / (H * .62)); };
  let wasOne = false;
  const words = (s, x, y, font, color, align = "left") => { ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align; ctx.fillText(s, x, y); };
  const F = (weight, px) => `${weight} ${px}px Archivo, sans-serif`;

  function frame(now) {
    const s1 = entry(steps[0]), s2 = entry(steps[1]), s3 = entry(steps[2]), time = reduced ? 40 : now / 1000;
    mx += (pointerX - mx) * .05; my += (pointerY - my) * .05;
    tilt = lerp(.52 + (reduced ? 0 : my * .06), Math.PI / 2, s1); turn = (reduced ? .4 : time * .05 + mx * .16) * (1 - s1) + Math.round(time * .05 / TAU) * TAU * s1; st = Math.sin(tilt); ct = Math.cos(tilt);
    if (s1 > .5 && !wasOne) since = now; wasOne = s1 > .5;
    zoom = lerp(1, phone ? .8 : .86, s1); ox = cx; oy = lerp(cy, phone ? H * .33 : H * .5, s1);
    ctx.setTransform(D, 0, 0, D, 0, 0); ctx.clearRect(0, 0, W, H); ctx.textBaseline = "middle"; ctx.lineCap = "round";
    const sky = 1 - s2, flow = (1 - s1 * .93) * (1 - s2);
    if (sky > .01) {
      // Glow at the summit
      const top = project(0, 0, HEIGHT[5]), tx = top.x, ty = top.y, glow = ctx.createRadialGradient(tx, ty, 0, tx, ty, S * .9);
      glow.addColorStop(0, `rgba(${HOT},${.8 * sky})`); glow.addColorStop(.05, `rgba(${HOT},${.42 * sky})`); glow.addColorStop(.18, `rgba(${HOT},${.13 * sky})`); glow.addColorStop(.45, `rgba(118,92,255,${.15 * sky})`); glow.addColorStop(1, "rgba(118,92,255,0)");
      ctx.fillStyle = glow; ctx.fillRect(tx - S, ty - S, S * 2, S * 2);
      if (s1 < 1 && !phone) { const up = ctx.createLinearGradient(0, ty, 0, ty - S * 1.1); up.addColorStop(0, `rgba(${HOT},${.55 * (1 - s1)})`); up.addColorStop(1, `rgba(${HOT},0)`); ctx.fillStyle = up; ctx.beginPath(); ctx.moveTo(tx - 1.5, ty); ctx.lineTo(tx - 9, ty - S * 1.1); ctx.lineTo(tx + 9, ty - S * 1.1); ctx.lineTo(tx + 1.5, ty); ctx.fill(); }
      // The roads
      for (let l = 0; l < 5; l++) {
        ctx.beginPath();
        for (const [lv, a, b] of bones) { if (lv !== l) continue; let bb = b; while (bb - a > Math.PI) bb -= TAU; while (bb - a < -Math.PI) bb += TAU; for (let j = 0; j <= 14; j++) { const u = j / 14, p = project(lerp(a, bb, ease((u - .2) / .6)), lerp(RADIUS[l], RADIUS[l + 1], u), lerp(HEIGHT[l], HEIGHT[l + 1], ease(u))); j ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); } }
        ctx.strokeStyle = `rgba(150,130,255,${(l ? .2 + l * .05 : .13 * (1 - s1)) * sky})`; ctx.lineWidth = 1; ctx.stroke();
      }
    }
    // Lights on their roads
    ctx.globalCompositeOperation = "lighter";
    const spread = s2 * 1.5, paths = {}; let dots;
    if (flow > .01) for (const o of lights) {
      const life = o.reach + (o.reach === 5 ? .35 : .9), t = (time * o.speed * .42 + o.phase) % (life + .25); if (t > life) continue;
      const max = o.reach === 5 ? 5 : o.reach + .45, head = Math.min(t, max), fall = Math.max(0, t - max), fade = Math.min(1, t * 5) * Math.max(0, 1 - fall / (life - max));
      if (fade < .02) continue;
      const a = o.a, win = o.reach === 5 && head > 4, bright = Math.min(3, head * .8 | 0), key = (win ? "w" : "v") + bright + (fade > .66 ? 2 : fade > .33 ? 1 : 0), path = paths[key] || (paths[key] = new Path2D());
      const len = .34; for (let j = 0; j <= 5; j++) { const p = at(a, Math.max(0, head - len * (1 - j / 5))); if (j) path.lineTo(p.x, p.y + fall * 26); else path.moveTo(p.x, p.y + fall * 26); }
      const p = at(a, head), hx = p.x, hy = p.y + fall * 26; o.x = hx; o.y = hy; (dots || (dots = {}))[key] = dots[key] || new Path2D(); const r = o.size * (phone ? 1 : 1.5); dots[key].moveTo(hx + r, hy); dots[key].arc(hx, hy, r, 0, TAU);
    }
    for (const key in paths) {
      const al = flow * [.28, .6, 1][+key[2]], b = +key[1], c = key[0] === "w" ? HOT : ["112,90,240", "138,118,255", "170,155,255", "214,206,255"][b];
      ctx.strokeStyle = `rgba(${c},${al * (.38 + b * .12)})`; ctx.lineWidth = 1.3 + b * .4; ctx.stroke(paths[key]); ctx.fillStyle = `rgba(${c},${al})`; ctx.fill(dots[key]);
    }
    ctx.globalCompositeOperation = "source-over";
    if (s1 > .02 && s2 < .98) single(now, s1 * (1 - s2));
    if (s2 > .01) charts(s2, s3);
  }

  function single(now, alpha) {
    const t = reduced ? 99 : (now - since) / 1000 - .5, X = (l, i) => project(angleOf(l, i), RADIUS[l], HEIGHT[l]);
    ctx.globalAlpha = alpha;
    // Each winner's road lights up round by round
    for (let l = 1; l < 5; l++) for (let i = 0; i < run[l].length; i++) {
      const next = run[l + 1][i >> 1]; if (next !== run[l][i]) continue;
      const u = Math.max(0, Math.min(1, (t - (l - 1) * .95 - (i >> 1) / run[l].length * .5) / .55)); if (!u) continue;
      const a = angleOf(l, i); let b = l === 4 ? a : angleOf(l + 1, i >> 1); const champ = run[5][0] === next;
      ctx.beginPath(); for (let j = 0; j <= 16; j++) { const v = j / 16 * u, p = project(lerp(a, b, ease((v - .2) / .6)), lerp(RADIUS[l], RADIUS[l + 1], v), HEIGHT[l]); j ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); }
      const c = champ && t > 3.9 ? HOT : "190,176,255"; ctx.strokeStyle = `rgba(${c},.18)`; ctx.lineWidth = 9; ctx.stroke(); ctx.strokeStyle = `rgb(${c})`; ctx.lineWidth = champ ? 3 : 2; ctx.stroke();
      ctx.beginPath(); ctx.arc(P.x, P.y, u < 1 ? 4 : 2.6, 0, TAU); ctx.fillStyle = "#fff"; ctx.fill();
    }
    const px = phone ? 11.5 : 15;
    for (let i = 0; i < 16; i++) {
      const club = run[1][i]; let far = 1; while (far < 5 && run[far + 1][i >> far] === club) far++;
      const out = far < 5 && t > (far - 1) * .95 + .7, champ = far === 5 && t > 4, p = X(1, i), a = angleOf(1, i) + turn, c = Math.cos(a), name = data.clubs[club].short;
      ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, TAU); ctx.fillStyle = champ ? `rgb(${HOT})` : out ? "#5b5291" : "#d9d1ff"; ctx.fill();
      words(name, p.x + c * 13, p.y + Math.sin(a) * 15, F(out ? 400 : 650, px), champ ? `rgb(${HOT})` : out ? "#857bb8" : "#f3f0ff", Math.abs(c) < .25 ? "center" : c > 0 ? "left" : "right");
    }
    if (t > 4) { const p = project(0, 0, HEIGHT[5]), g = Math.min(1, (t - 4) / .5), name = data.clubs[run[5][0]].short; ctx.globalAlpha = alpha * g; ctx.font = F(800, phone ? 17 : 26); const w = ctx.measureText(name).width / 2 + 16, h = phone ? 17 : 23; ctx.fillStyle = `rgb(${HOT})`; ctx.beginPath(); ctx.roundRect(p.x - w, p.y - h, w * 2, h * 2, 8); ctx.fill(); words(name, p.x, p.y + 1, ctx.font, "#1a0f2e", "center"); }
    ctx.globalAlpha = 1;
  }

  function charts(a, b) {
    const groups = [new Path2D(), new Path2D()];
    for (const o of lights) {
      if (o.row == null) continue;
      const u = ease(a * 1.6 - o.delay * .6), v = ease(b * 1.6 - o.delay * .6), x0 = o.x == null ? cx : o.x, y0 = o.y == null ? cy : o.y;
      const bend = Math.sin(u * Math.PI) * 46 * (o.delay - .5), x = lerp(lerp(x0, o.bx, u) + bend, o.cx, v), y = lerp(lerp(y0, o.by, u) - Math.abs(bend), o.cy, v), r = lerp(lerp(1, gap * .38, u), o.g2 * .38, v), g = groups[o.row ? 1 : 0];
      g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU);
    }
    ctx.fillStyle = `rgba(150,132,240,${Math.min(1, a * 1.5)})`; ctx.fill(groups[1]); ctx.fillStyle = `rgba(${HOT},${Math.min(1, a * 1.5)})`; ctx.fill(groups[0]);
    const one = ease((a - .75) * 4) * (1 - ease(b * 4)), px = phone ? 13 : 15;
    if (one > .01) { ctx.globalAlpha = one; rows.forEach((r, i) => { const y = box.y + i * rowH + rowH / 2; words(r.name, box.x + place.label - 14, y, F(i ? 450 : 700, px), "#eeebff", "right"); words(Math.round(r.p * 100) + "%", box.x + place.label + Math.ceil(r.n / tall) * gap + 10, y, F(700, px + 1), i ? "#cfc7f5" : `rgb(${HOT})`); }); ctx.globalAlpha = 1; }
    const two = ease((b - .75) * 4);
    if (two > .01) { ctx.globalAlpha = two; if ("fontStretch" in ctx) ctx.fontStretch = "extra-condensed"; const y = place.top - (phone ? 22 : 34), big = F(800, phone ? 24 : 40), pc = Math.round(rows[0].p * 100); words(`${pc}%`, box.x - 2, y, big, `rgb(${HOT})`); words(`${100 - pc}% someone else`, place.other - 2, y, big, "#cfc7f5"); if ("fontStretch" in ctx) ctx.fontStretch = "normal"; ctx.globalAlpha = 1; }
  }

  size(); newRun(2);
  let on = true, id;
  const loop = now => { frame(now); id = on ? requestAnimationFrame(loop) : 0; };
  new IntersectionObserver(e => { const was = on; on = e[0].isIntersecting; if (on && (!was || !id)) id = requestAnimationFrame(loop); }).observe(canvas);
  addEventListener("pointermove", e => { pointerX = e.clientX / innerWidth - .5; pointerY = e.clientY / innerHeight - .5; }, { passive: true });
  let w = innerWidth; addEventListener("resize", () => { if (innerWidth !== w || !phone) { w = innerWidth; size(); } });
  loop(performance.now());
  return { newRun, get run() { return run; }, frame };
}
