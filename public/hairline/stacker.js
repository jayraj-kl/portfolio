/**
 * Stacker: a tower of thin rounded slabs on a plinth, and one more slab sliding
 * back and forth past its top, along x on one level and along y on the next.
 * A tap, Space or Enter drops it: the part over the slab below is kept and the
 * overhang is cut off and falls, with dashed drop lines from its corners to
 * whatever it lands on, then dims and is gone. A drop within a hair of the
 * slab below snaps onto it whole and settles on a spring. A miss lets the whole
 * slab fall, and the tower is done.
 *
 * The pattern: a true world (slab i stands from i·T to (i+1)·T), a camera that
 * eases down a whole level at a time so the top stays in the upper third, and
 * only the top eight slabs drawn; when the plinth is further down than that,
 * dashed guides carry the tower's edges down to it. Paint order is rebuilt only
 * when something lands: floor, pieces behind the plinth, plinth, guides, slabs
 * bottom to top with each far-side piece after the slab it falls onto, the
 * near-side pieces, and last the sliding slab, the one bright stroke.
 */
const { Cam, clamp, extremes, facing, fit, mk, poly, prism, proj, put, rrect, ringAt, seg, solid, spring, stepS, tween, tset, tval, tdone, reducedMotion, disposer, pointer, register } = HL;

const W0 = 60, H0 = W0 / 2; // the first slab's side, and half of it
const T = 7; // a slab's thickness
const BASE = 36, BT = 9; // the plinth's half side and thickness
const FLOOR = 50; // the floor's half side
const A = 68; // how far the sliding slab's centre swings from the tower's axis
const TOL = 3; // a drop this close is perfect
const SHOWN = 8; // settled slabs drawn
const Y_FOLLOW = 118; // the sliding slab's top stays at about this screen height
const KEY = "hairline:stacker:best";

const speed = (h) => Math.min(150, 62 + 5 * h); // world units a second

function shapeOf(x0, y0, x1, y1) {
  const w = Math.min(x1 - x0, y1 - y0);
  const r = Math.min(3.5, w / 2);
  const b = Math.min(1.4, w / 2 - 0.35);
  return {
    ring: rrect(x0, y0, x1, y1, r),
    inner: b > 0.2 ? rrect(x0 + b, y0 + b, x1 - b, y1 - b, Math.max(0.3, r - b)) : null,
  };
}

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  const C = Cam(45, 0.5, 1.75);
  // Fit the opening pose: the sliding slab at either end of both swings on level 1, and the floor.
  const pts = [];
  for (const [cx, cy] of [[A, 0], [-A, 0], [0, A], [0, -A]])
    for (const [dx, dy] of [[-H0, -H0], [H0, -H0], [H0, H0], [-H0, H0]]) pts.push([cx + dx, cy + dy, T], [cx + dx, cy + dy, 2 * T]);
  for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pts.push([dx * FLOOR, dy * FLOOR, -BT]);
  fit(C, pts, 200, 160);
  const P0 = proj(C), front = facing(C);
  const ZF = Math.sqrt(1 - C.k * C.k) * C.S;
  // The height whose screen y is Y_FOLLOW before the camera moves.
  const zFollow = (P0(0, 0, 0)[1] - Y_FOLLOW) / ZF;

  let camZ = 0;
  const Pz = (x, y, z) => P0(x, y, z - camZ);

  let best = 0;
  try { best = parseInt(localStorage.getItem(KEY) || "0", 10) || 0; } catch {}

  const wg = mk("g", {}, svg);
  const floorRing = rrect(-FLOOR, -FLOOR, FLOOR, FLOOR, 6);
  const floor = mk("path", { class: "nf lo" }, wg);
  const baseShape = shapeOf(-BASE, -BASE, BASE, BASE);
  const base = solid(wg);
  const guides = mk("path", { class: "nf dash" }, wg);
  const mover = solid(wg);
  mover.sil.setAttribute("class", "hi");

  const camT = tween(0, 420);

  // The game's state.
  // `armed`: the slab slides only once the visitor starts a round; until then the tower stands still.
  let slabs, pieces, height, over, started, armed, axis, s, dir, cur;
  const settle = spring(0, { k: 380, c: 14, eps: 0.02 }); // the perfect drop's slide into line
  const hop = spring(0, { k: 300, c: 14, eps: 0.02 }); // and its little lift
  let settling = null;

  function status() {
    const b = best ? ` · best ${best}` : "";
    if (over) read.textContent = `Missed · height ${height}${b}`;
    // Before the first drop the hint below says how to play; the read-out keeps to the score.
    else if (!started) read.textContent = best ? `Best ${best}` : "";
    // (Armed or not, the hint says how to start and drop; the read-out keeps to the score.)
    else read.textContent = `Height ${height}${b}`;
  }

  function newSlab(x0, y0, x1, y1, i) {
    return { x0, y0, x1, y1, i, el: null, sh: shapeOf(x0, y0, x1, y1) };
  }

  function spawn() {
    const top = slabs[slabs.length - 1];
    axis = (top.i + 1) % 2 === 1 ? 0 : 1;
    s = -A;
    dir = 1;
    cur = { half: axis === 0 ? (top.x1 - top.x0) / 2 : (top.y1 - top.y0) / 2, top };
  }

  /** The sliding slab's footprint now. */
  function moverRect() {
    const t = cur.top;
    return axis === 0 ? [s - cur.half, t.y0, s + cur.half, t.y1] : [t.x0, s - cur.half, t.x1, s + cur.half];
  }

  function start() {
    if (slabs) for (const sl of slabs) if (sl.el) sl.el.g.remove();
    if (pieces) for (const p of pieces) p.el.g.remove();
    slabs = [newSlab(-H0, -H0, H0, H0, 0)];
    pieces = [];
    height = 0;
    over = false;
    started = false;
    armed = false;
    settling = null;
    settle.x = settle.t = 0; settle.v = 0;
    hop.x = hop.t = 0; hop.v = 0;
    spawn();
    tset(camT, 0, performance.now(), 0);
    window_();
    order();
    camDrawn = NaN;
    status();
  }

  /** Keeps DOM for the top SHOWN slabs only. */
  function window_() {
    const lo = slabs.length - SHOWN;
    for (const sl of slabs) {
      if (sl.i < lo && sl.el) { sl.el.g.remove(); sl.el = null; }
      if (sl.i >= lo && !sl.el) { sl.el = solid(); sl.drawn = NaN; }
    }
  }

  /** The paint order, back to front. */
  function order() {
    const lowest = Math.max(0, slabs.length - SHOWN);
    const far = (j) => pieces.filter((p) => !p.near && p.j === j).forEach((p) => wg.appendChild(p.el.g));
    wg.appendChild(floor);
    far(-2);
    wg.appendChild(base.g);
    far(-1);
    wg.appendChild(guides);
    pieces.filter((p) => !p.near && p.j >= 0 && p.j < lowest).forEach((p) => wg.appendChild(p.el.g));
    for (const sl of slabs) if (sl.el) { wg.appendChild(sl.el.g); far(sl.i); }
    pieces.filter((p) => p.near).forEach((p) => wg.appendChild(p.el.g));
    if (over) mover.g.remove();
    else wg.appendChild(mover.g);
  }

  /** A piece of slab, cut or missed, that falls from level i to whatever is under it. */
  function fall(x0, y0, x1, y1, i, near, lit, now) {
    const ov = (r) => Math.min(x1, r.x1) - Math.max(x0, r.x0) > 0.01 && Math.min(y1, r.y1) - Math.max(y0, r.y0) > 0.01;
    let j = -2, land = -BT;
    for (let k = i - 1; k >= 0; k--) if (ov(slabs[k])) { j = k; land = (k + 1) * T; break; }
    if (j === -2 && ov({ x0: -BASE, y0: -BASE, x1: BASE, y1: BASE })) { j = -1; land = 0; }
    const el = solid();
    if (lit) el.sil.setAttribute("class", "hi");
    const lines = mk("path", { class: "nf dash" });
    el.g.insertBefore(lines, el.sil);
    const d = i * T - land;
    const dur = reducedMotion() ? 0 : clamp(170 + 34 * Math.sqrt(d), 240, 620);
    pieces.push({ x0, y0, x1, y1, z0: i * T, land, j, near, el, lines, sh: shapeOf(x0, y0, x1, y1), t0: now, dur, landed: 0 });
  }

  function drop(now) {
    if (over) { start(); B.wake(); return; }
    // The first press of a round sets the slab sliding; the presses after it drop it.
    if (!armed) { armed = true; status(); B.wake(); return; }
    started = true;
    const top = cur.top, i = top.i + 1;
    const [m0x, m0y, m1x, m1y] = moverRect();
    const lo = axis === 0 ? top.x0 : top.y0, hi = axis === 0 ? top.x1 : top.y1;
    const a = axis === 0 ? m0x : m0y, b = axis === 0 ? m1x : m1y;
    const k0 = Math.max(a, lo), k1 = Math.min(b, hi);
    if (k1 - k0 <= 0.01) {
      // A miss: the whole slab falls, and the tower is done.
      fall(m0x, m0y, m1x, m1y, i, a > lo, true, now);
      over = true;
      order();
      status();
      return;
    }
    let sl;
    if (Math.abs(a - lo) <= TOL) {
      // Perfect: snap onto the slab below, whole, and settle.
      sl = newSlab(top.x0, top.y0, top.x1, top.y1, i);
      settling = { sl, axis };
      settle.x = a - lo; settle.v = 0; settle.t = 0;
      hop.x = 0; hop.v = 26; hop.t = 0;
    } else {
      sl = axis === 0 ? newSlab(k0, top.y0, k1, top.y1, i) : newSlab(top.x0, k0, top.x1, k1, i);
      // The overhang, on one side or the other.
      if (a < lo) {
        if (axis === 0) fall(a, top.y0, lo, top.y1, i, false, false, now);
        else fall(top.x0, a, top.x1, lo, i, false, false, now);
      } else {
        if (axis === 0) fall(hi, top.y0, b, top.y1, i, true, false, now);
        else fall(top.x0, hi, top.x1, b, i, true, false, now);
      }
    }
    slabs.push(sl);
    height++;
    if (height > best) {
      best = height;
      try { localStorage.setItem(KEY, String(best)); } catch {}
    }
    spawn();
    tset(camT, Math.max(0, (i + 2) * T - zFollow), now, 0);
    window_();
    order();
    status();
  }

  // Drawing.
  let camDrawn = NaN, moverDrawn = "";
  function shape(el, sh, z0, z1) {
    put(el, prism(Pz, front, sh.ring, sh.inner, z0, z1));
  }

  function draw(now) {
    const camMoved = camZ !== camDrawn;
    camDrawn = camZ;
    if (camMoved) {
      floor.setAttribute("d", poly(ringAt(Pz, floorRing, -BT)));
      shape(base, baseShape, -BT, 0);
    }
    for (const sl of slabs) {
      if (!sl.el) continue;
      const live = settling && settling.sl === sl;
      if (!camMoved && !live && sl.drawn === camZ) continue;
      sl.drawn = live ? NaN : camZ;
      if (live) {
        const d = settle.x, dz = Math.max(0, hop.x);
        const ax = settling.axis === 0 ? d : 0, ay = settling.axis === 1 ? d : 0;
        const sh = shapeOf(sl.x0 + ax, sl.y0 + ay, sl.x1 + ax, sl.y1 + ay);
        shape(sl.el, sh, sl.i * T + dz, (sl.i + 1) * T + dz);
      } else shape(sl.el, sl.sh, sl.i * T, (sl.i + 1) * T);
    }
    // Guides from the lowest drawn slab down to the plinth, when slabs between are not drawn.
    const lowest = slabs.find((sl) => sl.el);
    if (camMoved || guides.dataset.low !== String(lowest.i)) {
      guides.dataset.low = String(lowest.i);
      if (lowest.i > 0) {
        const z = lowest.i * T;
        guides.setAttribute("d", extremes(Pz, lowest.sh.ring).slice(0, 2).map((q) => seg(Pz(q.u, q.v, z), Pz(q.u, q.v, 0))).join(""));
      } else guides.setAttribute("d", "");
    }
    // The sliding slab.
    if (!over) {
      const [x0, y0, x1, y1] = moverRect();
      const key = `${x0}|${y0}|${x1}|${y1}|${camZ}`;
      if (key !== moverDrawn) {
        moverDrawn = key;
        const i = cur.top.i + 1;
        shape(mover, shapeOf(x0, y0, x1, y1), i * T, (i + 1) * T);
      }
    }
    // The falling pieces.
    for (const p of pieces) {
      const t = p.dur ? clamp((now - p.t0) / p.dur, 0, 1) : 1;
      const z = p.z0 - (p.z0 - p.land) * t * t;
      if (p.drawnZ === z && !camMoved) continue;
      p.drawnZ = z;
      shape(p.el, p.sh, z, z + T);
      if (t < 1) p.lines.setAttribute("d", extremes(Pz, p.sh.ring).map((q) => seg(Pz(q.u, q.v, z), Pz(q.u, q.v, p.land))).join(""));
      else p.lines.setAttribute("d", "");
    }
  }

  start();
  const B = register(stage, (dt, now) => {
    let moving = false;
    if (!over && armed) {
      s += dir * speed(height) * dt;
      if (s > A) { s = 2 * A - s; dir = -1; }
      if (s < -A) { s = -2 * A - s; dir = 1; }
      moving = true;
    }
    camZ = tval(camT, now);
    if (!tdone(camT, now)) moving = true;
    if (settling) {
      const a = stepS(settle, dt), b = stepS(hop, dt);
      if (a || b) moving = true;
      else { draw(now); settling.sl.drawn = NaN; settling = null; }
    }
    // Pieces: fall, then dim to lo, then go.
    let gone = false;
    for (const p of pieces) {
      if (!p.landed && now >= p.t0 + p.dur) {
        p.landed = now;
        p.el.sil.setAttribute("class", "lo");
      }
      if (p.landed && now - p.landed > 700) { p.el.g.remove(); p.dead = true; gone = true; }
      else moving = true;
    }
    if (gone) pieces = pieces.filter((p) => !p.dead);
    draw(now);
    return moving;
  });
  bag.add(B.unregister);

  bag.on(stage, "keydown", (e) => {
    if (e.key === " " || e.key === "Enter" || e.code === "Space") {
      e.preventDefault();
      if (e.repeat) return;
      drop(performance.now());
      B.wake();
    } else if (e.key === "r" || e.key === "R") {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      e.preventDefault();
      start();
      B.wake();
    }
  });
  bag.add(pointer(stage, {
    move: () => {},
    down: (p, e) => {
      if (e && e.button > 0) return;
      drop(performance.now());
      B.wake();
    },
    leave: () => {},
  }));
  bag.add(() => svg.replaceChildren());

  return {
    set: () => {},
    destroy: bag.dispose,
    reset: () => { start(); B.wake(); },
  };
}

hairline({
  name: "stacker",
  means: "A tower of thin rounded slabs on a plinth, with one more slab sliding back and forth past its top, waiting to be dropped.",
  range: [0, 1, 1],
  play: {
    keys: "Space to start, then to drop · R restarts",
    touch: "Tap to start, then tap to drop",
    action: "manipulation",
  },
  mount,
});
