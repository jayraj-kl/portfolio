/**
 * Tilt tray: a shallow rounded tray with a low rim, a ball, a hole in the
 * floor and two or three low walls that make a small maze. The tray leans
 * towards the pointer (or the held arrow keys) on a spring, at most a few
 * degrees, and the ball rolls downhill in the tray's own plane: it gathers
 * speed from the tilt, loses it to rolling friction and to every bounce off
 * the rim and the walls. Pass slowly enough over the hole and the ball sinks;
 * the tray springs back level and the next layout's ball waits at its start.
 * The slider is the steepest tilt, in degrees.
 *
 * The pattern: every point is drawn in the tray's frame, then turned about the
 * tray's centre by the tilt before it is projected, so the rim and the floor
 * visibly lean. Paint order: the tray's body and its mouth, the floor's far
 * crease and the hole, the walls and the ball by depth, then the near half of
 * the rim drawn again over everything, so it hides what sits behind it.
 */
const {
  Cam, fit, proj, unproj, rrect, rings, circ, hull, poly, open, seg, clamp, mk, solid, put, prism,
  spring, stepS, tween, tset, tval, tdone, disposer, pointer, register,
} = HL;

const OX = 64, OY = 48, RW = 5, IX = OX - RW, IY = OY - RW; // the tray's outer and inner half-sizes
const RO = 13, RI = RO - RW, CB = 1.4; // corner radii, the rim's crease inset
const RIM = 7, BASE = 5; // the rim's top above the floor, the base's underside below it
const BR = 4.5, HR = 6.5, HD = 3; // ball radius, hole radius, how deep the hole's far wall shows
const WH = 4.6, WR = 2; // interior walls: height, corner radius
const ELEV = 0.5, ZF = Math.sqrt(1 - ELEV * ELEV), SQ = Math.SQRT1_2;
const V = [SQ * ZF, SQ * ZF, ELEV]; // towards the camera, at azimuth 45
const S = 1.92;
const G = 900, FR = 0.8, RR = 12, STICK = 12, E = 0.45, PULL = 240, VCAP = 120, SUB = 1 / 240;
const KEYF = 0.65; // the arrow keys tilt this share of the steepest tilt
const KEYS = { ArrowRight: [SQ, -SQ], ArrowLeft: [-SQ, SQ], ArrowDown: [SQ, SQ], ArrowUp: [-SQ, -SQ] };
const deg = (d) => (d * Math.PI) / 180;
const fmt = (s) => s.toFixed(1) + "s";

// Three hand-made layouts, in the tray's frame: +x runs down to the right, +y down to the left.
// Walls are [x0, y0, x1, y1]; one that meets the near rim runs on under it.
const LAYOUTS = [
  { ball: [-46, -30], hole: [44, 28], walls: [[-22, -IY, -17, 14], [15, -14, 20, IY + 2]] },
  { ball: [-46, -30], hole: [-44, 30], walls: [[-28, -IY, -23, -6], [-IX, 10, 18, 15]] },
  { ball: [-46, -30], hole: [-1, 0], walls: [[-17, -15, 14, -10], [-17, 10, 14, 15], [-24, -8, -19, 8]] },
];

/** The turn of the tray by tilt (tx, ty): the side towards (tx, ty) goes down by |t| radians. */
function rotor(tx, ty) {
  const th = Math.hypot(tx, ty);
  if (th < 1e-9) return (v) => v;
  const a0 = -ty / th, a1 = tx / th, c = Math.cos(th), s = Math.sin(th);
  return (v) => {
    const k = (a0 * v[0] + a1 * v[1]) * (1 - c);
    return [
      v[0] * c + a1 * v[2] * s + a0 * k,
      v[1] * c - a0 * v[2] * s + a1 * k,
      v[2] * c + (a0 * v[1] - a1 * v[0]) * s,
    ];
  };
}

/** The one cyclic run of indices 0..n-1 that pass keep. */
function runIdx(n, keep) {
  let s = -1;
  for (let i = 0; i < n; i++) if (keep(i) && !keep((i + n - 1) % n)) { s = i; break; }
  if (s < 0) return keep(0) ? Array.from({ length: n }, (_, i) => i) : [];
  const out = [];
  for (let k = 0; k < n && keep((s + k) % n); k++) out.push((s + k) % n);
  return out;
}

const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

/** subject clipped to the convex polygon clip (Sutherland-Hodgman). */
function clipTo(subject, clip) {
  let area = 0;
  for (let i = 0; i < clip.length; i++) {
    const p = clip[i], q = clip[(i + 1) % clip.length];
    area += p[0] * q[1] - q[0] * p[1];
  }
  const sg = area > 0 ? 1 : -1;
  let out = subject;
  for (let i = 0; i < clip.length && out.length; i++) {
    const a = clip[i], b = clip[(i + 1) % clip.length], inp = out;
    const inside = (p) => sg * cross(a, b, p) >= 0;
    out = [];
    for (let j = 0; j < inp.length; j++) {
      const p = inp[j], q = inp[(j + 1) % inp.length], pi = inside(p), qi = inside(q);
      if (pi) out.push(p);
      if (pi !== qi) {
        const dx = q[0] - p[0], dy = q[1] - p[1], ex = b[0] - a[0], ey = b[1] - a[1];
        const t = ((a[0] - p[0]) * ey - (a[1] - p[1]) * ex) / (dx * ey - dy * ex);
        out.push([p[0] + dx * t, p[1] + dy * t]);
      }
    }
  }
  return out;
}

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let maxT = deg(value);

  const outer = rrect(-OX, -OY, OX, OY, RO, 8);
  const inner = rrect(-IX, -IY, IX, IY, RI, 8);
  const crease = rrect(-OX + CB, -OY + CB, OX - CB, OY - CB, RO - CB, 8);
  const holeRing = circ(HR, 48), shadowRing = circ(BR * 1.05, 28);
  const N = outer.length;

  // Fit the steepest pose the slider allows, in every direction.
  const C = Cam(45, ELEV, S);
  const ext = [];
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4, R = rotor(Math.cos(a) * deg(14), Math.sin(a) * deg(14));
    for (const q of outer) for (const z of [-BASE, 2 * BR]) ext.push(R([q.u, q.v, z]));
  }
  fit(C, ext, 200, 160);
  const P = proj(C);

  const g = mk("g", {}, svg);
  const bodyEl = mk("path", { class: "sil" }, g);
  const mouthEl = mk("path", {}, g);
  const floorEl = mk("path", { class: "nf lo" }, g);
  const holeEl = mk("path", { class: "lo" }, g);
  const holeWallEl = mk("path", { class: "nf lo" }, g);
  const content = mk("g", {}, g);
  const ballG = mk("g", {}, content);
  const shadowEl = mk("path", { class: "lo" }, ballG);
  const ballEl = mk("path", { class: "hi" }, ballG);
  // The near half of the rim, drawn again over the contents.
  const plateEl = mk("path", { class: "fo" }, g);
  const nearSilEl = mk("path", { class: "sil nf" }, g);
  const nearCrEl = mk("path", { class: "nf lo" }, g);
  const nearMouthEl = mk("path", { class: "nf" }, g);

  const tx = spring(0, { k: 70, c: 12, eps: 0.0004 });
  const ty = spring(0, { k: 70, c: 12, eps: 0.0004 });

  let li = 0, L = LAYOUTS[0], walls = [];
  let bx = 0, by = 0, bz = BR, vx = 0, vy = 0;
  let phase = "play", waitUntil = 0, resting = false, restAcc = 0, restN = 0;
  let holeStart = null, total = 0, holdRead = false, best = null;
  let ptr = null;
  const held = new Set();
  let xt = tween(0), yt = tween(0), zt = tween(BR);
  let drawnTilt = "", drawnBall = "";

  try {
    const b = parseFloat(localStorage.getItem("hairline:tilt-tray:best"));
    if (b > 0) best = b;
  } catch {}

  const playStatus = () =>
    `Hole ${li + 1} of ${LAYOUTS.length}` + (total > 0 ? ` · ${fmt(total)}` : "") + (best ? ` · best ${fmt(best)}` : "");
  const say = (t) => { if (read.textContent !== t) read.textContent = t; };

  function load(i) {
    li = i;
    L = LAYOUTS[i];
    for (const w of walls) w.el.g.remove();
    walls = L.walls
      .map((r) => {
        const [ring, inn] = rings(r[0], r[1], r[2], r[3], WR, 0.9);
        return { r, ring, inn, el: null };
      })
      .sort((a, b) => a.r[0] + a.r[2] + a.r[1] + a.r[3] - (b.r[0] + b.r[2] + b.r[1] + b.r[3]));
    for (const w of walls) {
      w.el = solid(content);
      content.insertBefore(w.el.g, ballG);
    }
    placeBall();
    drawnTilt = "";
  }

  function placeBall() {
    [bx, by] = L.ball;
    bz = BR;
    vx = vy = 0;
    phase = "play";
    holeStart = null;
    wakeBall();
    retarget();
  }

  function wakeBall() {
    resting = false;
    restAcc = 0;
    restN = 0;
  }

  function retarget() {
    let gx = 0, gy = 0;
    if (phase === "play") {
      if (held.size) {
        for (const k of held) { gx += KEYS[k][0]; gy += KEYS[k][1]; }
        const l = Math.hypot(gx, gy);
        if (l > 1e-6) { gx = (gx / l) * KEYF; gy = (gy / l) * KEYF; } else gx = gy = 0;
      } else if (ptr) {
        const w = unproj(C, ptr[0], ptr[1], 0);
        const ux = w[0] / (OX * 0.8), uy = w[1] / (OY * 0.8), l = Math.hypot(ux, uy);
        const t = clamp((l - 0.1) / 0.9, 0, 1);
        if (l > 1e-6) { gx = (ux / l) * t; gy = (uy / l) * t; }
      }
    }
    const nx = gx * maxT, ny = gy * maxT;
    if (nx !== tx.t || ny !== ty.t) {
      tx.t = nx;
      ty.t = ny;
      wakeBall();
      B.wake();
    }
  }

  function bounce(nx, ny) {
    const vn = vx * nx + vy * ny;
    if (vn < 0) { vx -= (1 + E) * vn * nx; vy -= (1 + E) * vn * ny; }
  }

  function collide() {
    // The rim: the ball's centre stays inside the inner footprint, shrunk by its radius.
    const cx = clamp(bx, -IX + RI, IX - RI), cy = clamp(by, -IY + RI, IY - RI), lim = RI - BR;
    let dx = bx - cx, dy = by - cy, d = Math.hypot(dx, dy);
    if (d > lim) {
      bx = cx + (dx / d) * lim;
      by = cy + (dy / d) * lim;
      bounce(-dx / d, -dy / d);
    }
    for (const { r } of walls) {
      const qx = clamp(bx, r[0] + WR, r[2] - WR), qy = clamp(by, r[1] + WR, r[3] - WR), m = BR + WR;
      dx = bx - qx; dy = by - qy; d = Math.hypot(dx, dy);
      if (d < m) {
        if (d < 1e-6) { dx = 0; dy = by < (r[1] + r[3]) / 2 ? -1 : 1; d = 1; }
        bx = qx + (dx / d) * m;
        by = qy + (dy / d) * m;
        bounce(dx / d, dy / d);
      }
    }
  }

  function physics(dt, now) {
    const steps = Math.max(1, Math.ceil(dt / SUB)), h = dt / steps;
    const ax0 = G * tx.x, ay0 = G * ty.x, at = Math.hypot(ax0, ay0);
    const [hx, hy] = L.hole;
    let moved = 0;
    for (let s = 0; s < steps; s++) {
      let ax = ax0, ay = ay0;
      const dxh = hx - bx, dyh = hy - by, dh = Math.hypot(dxh, dyh);
      if (dh < HR && dh > 1e-6) { ax += (dxh / dh) * PULL; ay += (dyh / dh) * PULL; }
      if (Math.hypot(vx, vy) < 1.5 && at < STICK && dh >= HR) { vx = vy = 0; continue; }
      vx += ax * h;
      vy += ay * h;
      const damp = Math.max(0, 1 - FR * h);
      vx *= damp;
      vy *= damp;
      const sp = Math.hypot(vx, vy);
      if (sp > 0) { const f = Math.min(sp, RR * h) / sp; vx -= vx * f; vy -= vy * f; }
      const ox = bx, oy = by;
      bx += vx * h;
      by += vy * h;
      collide();
      moved += Math.hypot(bx - ox, by - oy);
      if (Math.hypot(hx - bx, hy - by) < HR * 0.8 && Math.hypot(vx, vy) < VCAP) { sink(now); return; }
    }
    if (holeStart === null && moved > 0.02) {
      holeStart = now;
      if (holdRead) { holdRead = false; say(playStatus()); }
    }
    restAcc += moved;
    if (++restN >= 12) {
      if (restAcc < 0.05) { resting = true; vx = vy = 0; }
      restAcc = 0;
      restN = 0;
    }
  }

  function sink(now) {
    phase = "sink";
    const t = holeStart === null ? 0 : (now - holeStart) / 1000;
    total += t;
    xt = tween(bx, 180); yt = tween(by, 180); zt = tween(BR, 340);
    tset(xt, L.hole[0], now, 0);
    tset(yt, L.hole[1], now, 0);
    tset(zt, -2.4 * BR, now, 60);
    holdRead = true;
    if (li < LAYOUTS.length - 1) {
      say(`Hole ${li + 1} sunk · ${fmt(t)}`);
    } else {
      const fresh = !best || total < best;
      if (fresh) {
        best = total;
        try { localStorage.setItem("hairline:tilt-tray:best", best.toFixed(2)); } catch {}
      }
      say(`Round ${fmt(total)} · ` + (fresh ? "new best" : `best ${fmt(best)}`));
    }
  }

  function next() {
    if (li < LAYOUTS.length - 1) load(li + 1);
    else { total = 0; load(0); }
    if (!holdRead) say(playStatus());
  }

  function draw() {
    const tk = tx.x + "," + ty.x;
    const bk = tk + "," + bx + "," + by + "," + bz + "," + phase + "," + li;
    if (bk === drawnBall) return;
    drawnBall = bk;
    const R = rotor(tx.x, ty.x);
    const W = (x, y, z) => { const r = R([x, y, z]); return P(r[0], r[1], r[2]); };
    const facing = (nu, nv) => { const n = R([nu, nv, 0]); return n[0] * V[0] + n[1] * V[1] + n[2] * V[2]; };
    const [hx, hy] = L.hole;

    if (tk !== drawnTilt) {
      drawnTilt = tk;
      const ringAt = (rg, z) => rg.map((q) => W(q.u, q.v, z));
      bodyEl.setAttribute("d", poly(hull(ringAt(outer, -BASE).concat(ringAt(outer, RIM)))));
      mouthEl.setAttribute("d", poly(ringAt(inner, RIM)));
      // The floor's crease along the far inner walls, and the walls' turning edges at its ends.
      const back = runIdx(N, (i) => facing(inner[i].nu, inner[i].nv) <= 1e-6).map((i) => inner[i]);
      if (back.length) {
        const a = back[0], b = back[back.length - 1];
        floorEl.setAttribute("d", open(back.map((q) => W(q.u, q.v, 0))) +
          seg(W(a.u, a.v, 0), W(a.u, a.v, RIM)) + seg(W(b.u, b.v, 0), W(b.u, b.v, RIM)));
      }
      // The hole: its rim in the floor, and the foot of its far wall where the mouth shows it.
      const mouth = holeRing.map((q) => W(hx + q.u, hy + q.v, 0));
      holeEl.setAttribute("d", poly(mouth));
      const sgn = cross(mouth[0], mouth[1], mouth[2]) < 0 ? -1 : 1;
      const inM = (p) => {
        for (let i = 0; i < mouth.length; i++) if (sgn * cross(mouth[i], mouth[(i + 1) % mouth.length], p) < 0) return false;
        return true;
      };
      const foot = holeRing.map((q) => W(hx + q.u, hy + q.v, -HD));
      holeWallEl.setAttribute("d", open(runIdx(foot.length, (i) => facing(holeRing[i].nu, holeRing[i].nv) <= 0 && inM(foot[i])).map((i) => foot[i])));
      // The walls.
      const Pt = (x, y, z) => W(x, y, z);
      const front = (q) => facing(q.nu, q.nv) >= -1e-6;
      for (const w of walls) put(w.el, prism(Pt, front, w.ring, w.inn, 0, WH));
      // The near half of the rim: its fill, its silhouette, its crease and the mouth's near edge.
      const f = runIdx(N, (i) => facing(outer[i].nu, outer[i].nv) >= -1e-6);
      const top = (i) => W(outer[i].u, outer[i].v, RIM);
      const bottom = f.map((i) => W(outer[i].u, outer[i].v, -BASE));
      const lip = f.map((i) => W(inner[i].u, inner[i].v, RIM));
      const i0 = f[0], i1 = f[f.length - 1];
      plateEl.setAttribute("d", poly(bottom.concat([top(i1)], lip.slice().reverse(), [top(i0)])));
      nearSilEl.setAttribute("d", open([top(i0)].concat(bottom, [top(i1)])));
      nearCrEl.setAttribute("d", open(f.map((i) => W(crease[i].u, crease[i].v, RIM))));
      nearMouthEl.setAttribute("d", open(lip));
    }

    // The ball, its contact shadow, and its place among the walls.
    const c = W(bx, by, bz), rr = BR * S;
    let disc = Array.from({ length: 44 }, (_, i) => {
      const a = (i / 44) * 2 * Math.PI;
      return [c[0] + rr * Math.cos(a), c[1] + rr * Math.sin(a)];
    });
    if (phase === "play") {
      shadowEl.setAttribute("d", poly(shadowRing.map((q) => W(bx + q.u, by + q.v, 0))));
    } else {
      // Sinking: only what is above the floor, or seen through the hole's mouth, shows.
      shadowEl.setAttribute("d", "");
      const well = hull(holeRing.map((q) => W(hx + q.u, hy + q.v, 0)).concat(holeRing.map((q) => W(hx + q.u, hy + q.v, 40))));
      disc = clipTo(disc, well);
    }
    ballEl.setAttribute("d", disc.length > 2 ? poly(disc) : "");
    let before = null;
    for (const w of walls) {
      const r = w.r;
      const sx = bx < r[0] ? bx - r[0] : bx > r[2] ? bx - r[2] : 0;
      const sy = by < r[1] ? by - r[1] : by > r[3] ? by - r[3] : 0;
      const behind = Math.abs(sx) >= Math.abs(sy) ? sx < 0 : sy < 0;
      if (behind) { before = w.el.g; break; }
    }
    if (ballG.nextSibling !== before) content.insertBefore(ballG, before);
  }

  const B = register(stage, (dt, now) => {
    const a = stepS(tx, dt), b = stepS(ty, dt);
    let moving = a || b;
    if (moving) wakeBall();
    if (phase === "play" && !resting) {
      physics(dt, now);
      moving = moving || !resting || phase !== "play";
    }
    if (phase === "sink") {
      bx = tval(xt, now);
      by = tval(yt, now);
      bz = tval(zt, now);
      if (tdone(zt, now)) {
        phase = "wait";
        waitUntil = now + 450;
        tx.t = ty.t = 0;
      }
      moving = true;
    } else if (phase === "wait") {
      moving = true;
      if (now >= waitUntil + (a || b ? 400 : 0)) next();
    }
    draw();
    return moving;
  });
  bag.add(B.unregister);

  load(0);
  say(playStatus());
  draw();

  bag.add(pointer(stage, {
    move: (p) => { ptr = p; retarget(); },
    leave: () => { ptr = null; retarget(); },
  }));
  bag.on(stage, "pointerdown", (e) => {
    if (e.pointerType !== "mouse") stage.setPointerCapture?.(e.pointerId);
  });
  const lift = (e) => { if (e.pointerType !== "mouse") { ptr = null; retarget(); } };
  bag.on(stage, "pointerup", lift);
  bag.on(stage, "pointercancel", lift);
  bag.on(stage, "keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (KEYS[e.key]) {
      e.preventDefault();
      if (!held.has(e.key)) { held.add(e.key); retarget(); }
    } else if (e.key === "r" || e.key === "R") {
      e.preventDefault();
      if (phase === "play") {
        placeBall();
        if (holdRead) holdRead = false;
        say(playStatus());
        B.wake();
      }
    }
  });
  bag.on(stage, "keyup", (e) => { if (held.delete(e.key)) retarget(); });
  bag.on(stage, "blur", () => { held.clear(); retarget(); });
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { maxT = deg(v); retarget(); },
    reset: () => {
      total = 0;
      holdRead = false;
      held.clear();
      load(0);
      say(playStatus());
      B.wake();
    },
    destroy: bag.dispose,
  };
}

hairline({
  name: "tilt-tray",
  means: "A shallow rounded tray, lying level, with a ball at one end, a hole in the floor and low walls between them: tilting the tray rolls the ball towards the hole.",
  range: [6, 10, 14],
  play: {
    keys: "Hold ← → ↑ ↓ to tilt · R restarts",
    touch: "Hold and drag to tilt",
    action: "none",
  },
  mount,
});
