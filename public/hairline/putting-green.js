/**
 * Putting green: one hole at a time. A flat rounded slab with a low rim, a cup
 * cut in its surface, a bumper or two, and the ball, which holds the bright
 * stroke. Pull back from anywhere on the stage to aim: the dashed line runs from
 * the ball the other way, as long as the putt is strong, and shows one bounce.
 * The ball rolls with friction, bounces off the rim and the bumpers, and drops
 * if it crosses the cup slowly enough; too fast and it lips out. The drop is the
 * one authored moment: the ball sinks below the cup's near rim on a short tween,
 * and the cup takes the bright stroke.
 *
 * The pattern: fixed-step physics in the green's plane, aim from unproj on the
 * floor, and an honest paint order: the floor, the aim on it, the bumpers and
 * the ball sorted by depth, then the cup's near lip and the rim's near strip
 * painted again over anything that sinks or rolls behind them.
 */
const { Cam, fit, proj, unproj, facing, rrect, circ, rings, prism, ringAt, run, poly, open, clamp, lerp, mk, solid, put, flatDot, place, tween, tset, tval, tdone, disposer, pointer, register } = HL;

const K = 0.58, S = 1.75, R = 4, CR = 7, CD = 3; // camera elevation and scale, ball radius, cup radius, how deep the cup's back wall shows
const SLAB = 7, RIMH = 3, RW = 5, GR = 16, BV = 1.4; // the slab under the floor, the rim's height and width, corner radius, bevel
const BH = 6, BR = 6, BB = 1.2; // bumpers: height, corner radius, crease inset
const DECEL = 110, DRAG = 0.3, DMAX = 230; // rolling friction; a full-power putt rolls about DMAX on open green
const E_WALL = 0.62, E_BUMP = 0.55, SCUFF = 0.95; // restitution, and what a bounce keeps along the wall
const VCAP = 65, LIPG = 520, STOP = 2.5; // fastest speed that still drops, the lip's pull, rest speed
const DZ = 2 * R + 5.5, DEEP = 11, DROP_MS = 300; // how far the ball sinks; the lip's cover
const AIM0 = 8, AIMLEN = 44, PULLPX = 120, DEAD = 6, P0 = 0.35; // the aim line; drag length for full power
const KEY = "hairline:putting-green:best";

// Hand-made holes: outer footprint w × h, tee, cup and bumpers [x0, y0, x1, y1].
const HOLES = [
  { w: 160, h: 76, par: 2, tee: [24, 52], cup: [134, 30], bumpers: [[68, 48, 90, 58]] },
  { w: 124, h: 124, par: 3, tee: [24, 100], cup: [100, 24], bumpers: [[50, 50, 74, 74]] },
  { w: 150, h: 104, par: 3, tee: [22, 80], cup: [128, 24], bumpers: [[48, 22, 58, 70], [92, 34, 102, 82]] },
];
const PAR = HOLES.reduce((s, h) => s + h.par, 0);

/** A rounded box for collisions: centre, half sizes, corner radius. */
const boxOf = (x0, y0, x1, y1, r) => ({ cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, hx: (x1 - x0) / 2, hy: (y1 - y0) / 2, r: Math.min(r, (x1 - x0) / 2, (y1 - y0) / 2) });
/** Signed distance from a point to a rounded box, and the outward normal there. */
function sd(px, py, b) {
  const dx = px - b.cx, dy = py - b.cy;
  const qx = Math.abs(dx) - (b.hx - b.r), qy = Math.abs(dy) - (b.hy - b.r);
  const ox = Math.max(qx, 0), oy = Math.max(qy, 0), ol = Math.hypot(ox, oy);
  const d = ol + Math.min(Math.max(qx, qy), 0) - b.r;
  if (ol > 0) return [d, (ox / ol) * (Math.sign(dx) || 1), (oy / ol) * (Math.sign(dy) || 1)];
  return qx > qy ? [d, Math.sign(dx) || 1, 0] : [d, 0, Math.sign(dy) || 1];
}
const shift = (ring, x, y) => ring.map((q) => ({ u: q.u + x, v: q.v + y, nu: q.nu, nv: q.nv }));

function mount({ stage, svg, read }) {
  const bag = disposer();
  const C = Cam(45, K, S);
  const front = facing(C), back = (q) => !front(q);
  let P = proj(C);
  const eqRing = run(circ(1, 32), front);

  // Paint order: the green, then the field (aim, bumpers and ball), then the covers.
  const root = mk("g", {}, svg);
  const base = mk("g", {}, root);
  const field = mk("g", {}, root);
  const aimEl = mk("path", { class: "nf sil dash" }, field);
  const aimDot = flatDot(field, C, 1.3, "dot m");
  const ballG = mk("g", {}, field);
  const shadow = flatDot(ballG, C, R * 0.85, "nf lo");
  const ballEl = mk("ellipse", { rx: R * S, ry: R * S, class: "hi" }, ballG);
  const eqEl = mk("path", { class: "nf lo" }, ballG);
  const lipG = mk("g", {}, root);
  const lipFill = mk("path", { class: "fo" }, lipG);
  const lipArc = mk("path", { class: "nf" }, lipG);
  const rimG = mk("g", {}, root);
  const rimFill = mk("path", { class: "fo" }, rimG);
  const rimInner = mk("path", { class: "nf" }, rimG);
  const rimBevel = mk("path", { class: "nf lo" }, rimG);
  const show = (el, on) => (on ? el.removeAttribute("display") : el.setAttribute("display", "none"));

  let best = null;
  try { const v = parseInt(localStorage.getItem(KEY) || "", 10); if (v > 0) best = v; } catch {}

  let hole = 0, strokes = 0, total = 0, state = "aim", newBest = false;
  let bx = 0, by = 0, bz = 0, vx = 0, vy = 0, aim = 0, power = P0;
  let cupX = 0, cupY = 0, cupEl = null, wall = null, bumpers = [], order = "";
  let from = [0, 0];
  const drop = tween(0, DROP_MS);

  function status() {
    const h = HOLES[hole], n = hole + 1;
    if (state === "done") {
      read.textContent = `Round in ${total} · par ${PAR} · ${newBest ? "new best" : `best ${best}`}`;
    } else if (state === "holed") {
      read.textContent = `Hole ${n} of ${HOLES.length} · holed in ${strokes} · par ${h.par}`;
    } else {
      read.textContent = `Hole ${n} of ${HOLES.length} · ${strokes} stroke${strokes === 1 ? "" : "s"} · par ${h.par}`;
    }
  }

  function build(i) {
    const h = HOLES[i], W = h.w, H = h.h;
    const box = [];
    for (const z of [-SLAB, RIMH]) for (const [x, y] of [[0, 0], [W, 0], [0, H], [W, H]]) box.push([x, y, z]);
    fit(C, box, 200, 160);
    P = proj(C);
    base.replaceChildren();
    for (const b of bumpers) b.sol.g.remove();

    // The slab and its rim: silhouette and bevel, the floor line on the outer wall,
    // the rim's inner edge, and the floor's far edge seen through the opening.
    const outer = rrect(0, 0, W, H, GR, 8), bevel = rrect(BV, BV, W - BV, H - BV, GR - BV, 8);
    const inner = rrect(RW, RW, W - RW, H - RW, GR - RW, 8);
    put(solid(base), prism(P, front, outer, bevel, -SLAB, RIMH));
    mk("path", { d: open(ringAt(P, run(outer, front), 0)), class: "nf lo" }, base);
    mk("path", { d: poly(ringAt(P, inner, RIMH)) }, base);
    mk("path", { d: open(ringAt(P, run(inner, back), 0)), class: "nf lo" }, base);
    wall = boxOf(RW, RW, W - RW, H - RW, GR - RW);

    // The cup: its opening, and the bottom of its back wall where the opening shows it.
    [cupX, cupY] = h.cup;
    const cup = shift(circ(CR, 48), cupX, cupY);
    cupEl = mk("path", { d: poly(ringAt(P, cup, 0)) }, base);
    const seen = run(cup, back).map((q) => P(q.u, q.v, -CD)).filter((s) => {
      const w = unproj(C, s[0], s[1], 0);
      return Math.hypot(w[0] - cupX, w[1] - cupY) < CR - 0.2;
    });
    mk("path", { d: open(seen), class: "nf lo" }, base);
    const lip = ringAt(P, run(cup, front), 0);
    lipFill.setAttribute("d", poly(lip.concat(ringAt(P, run(cup, front), -DEEP).reverse())));
    lipArc.setAttribute("d", open(lip));

    // The rim's near strip, painted again over the ball when it rolls against it.
    const fi = ringAt(P, run(inner, front), RIMH), fb = ringAt(P, run(bevel, front), RIMH);
    rimFill.setAttribute("d", poly(fi.concat(fb.slice().reverse())));
    rimInner.setAttribute("d", open(fi));
    rimBevel.setAttribute("d", open(fb));

    // Bumpers, in depth order.
    bumpers = h.bumpers.map(([x0, y0, x1, y1]) => {
      const sol = solid(field);
      const [ring, crease] = rings(x0, y0, x1, y1, BR, BB);
      put(sol, prism(P, front, ring, crease, 0, BH));
      return { sol, box: boxOf(x0, y0, x1, y1, BR), depth: x0 + x1 + y0 + y1 };
    }).sort((a, b) => a.depth - b.depth);
    order = "";
  }

  function aimAtCup() { aim = Math.atan2(cupY - by, cupX - bx); }

  function loadHole(i) {
    hole = i;
    build(i);
    strokes = 0;
    [bx, by] = HOLES[i].tee;
    bz = vx = vy = 0;
    power = P0;
    aimAtCup();
    state = "aim";
    cupEl.setAttribute("class", "");
    show(ballG, true);
    show(lipG, false);
    drawBall();
    drawAim();
    status();
  }

  /** The ball, its equator's near half, and its contact ellipse while it sits on the floor. */
  function drawBall() {
    const c = P(bx, by, bz + R);
    place(ballEl, c);
    eqEl.setAttribute("d", open(eqRing.map((q) => P(bx + R * q.u, by + R * q.v, bz + R))));
    show(shadow, bz === 0);
    if (bz === 0) place(shadow, P(bx, by, 0));
    orderField();
  }

  /** Bumpers the ball is behind are painted after it. */
  function orderField() {
    const occ = bumpers.map(({ box: b }) => {
      const lo = Math.max(b.cx - b.hx - R - bx, b.cy - b.hy - R - by, 0);
      const hi = Math.min(b.cx + b.hx + R - bx, b.cy + b.hy + R - by);
      return lo <= hi && hi > 0;
    });
    const key = occ.map(Number).join("");
    if (key === order) return;
    order = key;
    bumpers.forEach((b, i) => { if (!occ[i]) field.appendChild(b.sol.g); });
    field.appendChild(ballG);
    bumpers.forEach((b, i) => { if (occ[i]) field.appendChild(b.sol.g); });
  }

  /** The ball centre's path for the putt's length, with its first bounces: a guide on the floor. */
  function drawAim() {
    const on = state === "aim";
    show(aimEl, on);
    show(aimDot, on);
    if (!on) return;
    let x = bx, y = by, dx = Math.cos(aim), dy = Math.sin(aim);
    const len = R + 1 + AIM0 + AIMLEN * power, STEP = 0.5;
    const pts = [];
    let bounces = 0;
    for (let t = 0; t <= len; t += STEP) {
      if (t >= R + 1 && !pts.length) pts.push(P(x, y, 0));
      let nx = x + dx * STEP, ny = y + dy * STEP, hit = null;
      const [dw, wx, wy] = sd(nx, ny, wall);
      if (dw > -R) hit = [wx, wy];
      for (const b of bumpers) {
        const [db, ux, uy] = sd(nx, ny, b.box);
        if (db < R) hit = [ux, uy];
      }
      if (hit && bounces < 3) {
        const vn = dx * hit[0] + dy * hit[1];
        if (pts.length) pts.push(P(x, y, 0));
        dx -= 2 * vn * hit[0];
        dy -= 2 * vn * hit[1];
        bounces++;
        nx = x + dx * STEP;
        ny = y + dy * STEP;
      }
      x = nx;
      y = ny;
    }
    pts.push(P(x, y, 0));
    aimEl.setAttribute("d", open(pts));
    place(aimDot, pts[pts.length - 1]);
  }

  function putt() {
    if (state !== "aim") return;
    strokes++;
    const v0 = Math.sqrt(2 * DECEL * power * DMAX);
    vx = Math.cos(aim) * v0;
    vy = Math.sin(aim) * v0;
    state = "roll";
    drawAim();
    status();
    B.wake();
  }

  function next() {
    if (state === "holed") loadHole(hole + 1);
    else if (state === "done") { total = 0; loadHole(0); }
  }

  function holeOut() {
    show(ballG, false);
    cupEl.setAttribute("class", "hi");
    total += strokes;
    if (hole === HOLES.length - 1) {
      state = "done";
      newBest = best == null || total < best;
      if (newBest) {
        best = total;
        try { localStorage.setItem(KEY, String(best)); } catch {}
      }
    } else state = "holed";
    status();
  }

  /** One fixed physics step of h seconds; returns false once the ball is caught by the cup. */
  function step(h, now) {
    const sp = Math.hypot(vx, vy);
    if (sp > 0) {
      const k = Math.max(0, sp - (DECEL + DRAG * sp) * h) / sp;
      vx *= k;
      vy *= k;
    }
    bx += vx * h;
    by += vy * h;
    const [dw, wx, wy] = sd(bx, by, wall);
    if (dw > -R) {
      bx -= (dw + R) * wx;
      by -= (dw + R) * wy;
      const vn = vx * wx + vy * wy;
      if (vn > 0) {
        vx = (vx - (1 + E_WALL) * vn * wx) * SCUFF;
        vy = (vy - (1 + E_WALL) * vn * wy) * SCUFF;
      }
    }
    for (const b of bumpers) {
      const [db, nx, ny] = sd(bx, by, b.box);
      if (db < R) {
        bx += (R - db) * nx;
        by += (R - db) * ny;
        const vn = vx * nx + vy * ny;
        if (vn < 0) {
          vx = (vx - (1 + E_BUMP) * vn * nx) * SCUFF;
          vy = (vy - (1 + E_BUMP) * vn * ny) * SCUFF;
        }
      }
    }
    // Over the cup: slow enough and it drops; too fast and the lip only pulls at it.
    const cx = cupX - bx, cy = cupY - by, dc = Math.hypot(cx, cy);
    if (dc < CR - 0.3 * R) {
      if (Math.hypot(vx, vy) < VCAP) {
        state = "drop";
        from = [bx, by];
        vx = vy = 0;
        drop.from = drop.to = 0;
        tset(drop, 1, now, 0);
        show(lipG, true);
        return false;
      }
      if (dc > 0.01) {
        vx += (cx / dc) * LIPG * h;
        vy += (cy / dc) * LIPG * h;
      }
    }
    return true;
  }

  const B = register(stage, (dt, now) => {
    if (state === "roll") {
      const n = Math.max(1, Math.ceil(dt * 240));
      for (let i = 0; i < n; i++) if (!step(dt / n, now)) break;
      if (state === "roll" && Math.hypot(vx, vy) < STOP) {
        vx = vy = 0;
        state = "aim";
        aimAtCup();
        drawBall();
        drawAim();
        return false;
      }
      drawBall();
      return true;
    }
    if (state === "drop") {
      const p = tval(drop, now), q = clamp(p * 1.8, 0, 1);
      bx = lerp(from[0], cupX, q);
      by = lerp(from[1], cupY, q);
      bz = -DZ * p;
      drawBall();
      if (tdone(drop, now)) { holeOut(); return false; }
      return true;
    }
    return false;
  });
  bag.add(B.unregister);

  // Pull back to aim: the drag's direction on the floor, its length on screen.
  let drag = null;
  bag.add(pointer(stage, {
    down: (p, e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      drag = { id: e.pointerId, s: p, w: unproj(C, p[0], p[1], 0), moved: false };
    },
    move: (p, e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dist = Math.hypot(p[0] - drag.s[0], p[1] - drag.s[1]);
      if (dist > DEAD) drag.moved = true;
      if (!drag.moved || state !== "aim") return;
      const w = unproj(C, p[0], p[1], 0), px = w[0] - drag.w[0], py = w[1] - drag.w[1];
      if (Math.hypot(px, py) > 0.01) aim = Math.atan2(-py, -px);
      power = clamp(dist / PULLPX, 0.04, 1);
      drawAim();
    },
    leave: () => {},
  }));
  bag.on(stage, "pointerdown", (e) => {
    if (drag && drag.id === e.pointerId) try { stage.setPointerCapture(e.pointerId); } catch {}
  });
  bag.on(stage, "pointerup", (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const d = drag;
    drag = null;
    if (d.moved && state === "aim") putt();
    else if (!d.moved) next();
  });
  bag.on(stage, "pointercancel", () => { drag = null; });

  bag.on(stage, "keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    if (k === "ArrowLeft" || k === "ArrowRight") {
      e.preventDefault();
      if (state !== "aim") return;
      aim += (k === "ArrowRight" ? 1 : -1) * (e.shiftKey ? 1 : 4) * Math.PI / 180;
      drawAim();
    } else if (k === "ArrowUp" || k === "ArrowDown") {
      e.preventDefault();
      if (state !== "aim") return;
      power = clamp(Math.round((power + (k === "ArrowUp" ? 0.05 : -0.05)) * 100) / 100, 0.05, 1);
      drawAim();
    } else if (k === " " || k === "Enter") {
      e.preventDefault();
      if (e.repeat) return;
      if (state === "aim") putt();
      else next();
    } else if (k === "r" || k === "R") {
      e.preventDefault();
      if (state === "done") { total = 0; loadHole(0); return; }
      if (state === "holed") total -= strokes;
      loadHole(hole);
    }
  });
  bag.add(() => svg.replaceChildren());

  loadHole(0);

  return {
    set: () => {},
    reset: () => { total = 0; loadHole(0); },
    destroy: bag.dispose,
  };
}

hairline({
  name: "putting-green",
  means: "A small putting green with a low rim, a cup cut in its surface, a bumper and a ball, with a dashed aim line from the ball toward the cup.",
  range: [0, 1, 1],
  play: {
    keys: "← → aim · ↑ ↓ power · Space to putt · R to restart",
    touch: "Pull back to putt · tap for next hole",
    action: "none",
  },
  mount,
});
