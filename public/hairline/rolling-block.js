/**
 * Rolling block: a board of thin floor plates, some missing, and a 1 × 1 × 2
 * block that tips over its edges, from standing to lying along x or y and
 * back. Finish standing on the ringed tile. Rest a part of the block over a
 * gap or off the board and it falls, and the level starts again.
 *
 * The pattern: the block is a box drawn from its eight corners, turned about
 * the edge it tips over, so it reads as a solid mid-tip. Its visible faces are
 * the ones whose normals face the camera; the silhouette is their hull. The
 * plates are painted back to front. Above the board's surface nothing can hide
 * the block, so it is drawn last; when it falls, the part below the surface is
 * cut off and slotted in among the plates, so the nearer ones cover it.
 *
 * The one authored moment: the win, when the block sinks a few units into the
 * target plate and the bright stroke moves from the block to the target's ring.
 */
const { Cam, fit, proj, rings, rrect, prism, solid, put, facing, mk, poly, hull, flatDot, place, bezier, EASE_LIFT, reducedMotion, register, pointer, disposer, clamp } = HL;

// Levels: rows are y, columns x. S starts standing, T is the target, # a plate, . a gap.
// par is the fewest moves, found by a breadth-first search over (x, y, pose).
const LEVELS = [
  { par: 4, rows: ["###..", "#S##.", "#####", "..##T", "...##"] },
  { par: 8, rows: ["###....", "#S###..", "######.", "..###T#", "...####"] },
  { par: 11, rows: [".###..", "####..", "#..#..", "#..#.T", "S..###", "...###"] },
  { par: 15, rows: ["S##....", "#####..", "..####.", "...##T#", "....###"] },
  { par: 18, rows: ["...##..", "...##..", "######.", "#...##.", "#...#T#", "###.###", ".##S..."] },
];

const U = 20; // one cell, in world units
const GAP = 1, THICK = 3, PR = 3, CB = 1.4; // a plate's inset, thickness, corner radius, crease inset
const IN = 3, BW = U - 2 * IN, BL = 2 * U - 2 * IN; // the block's inset in its cells, its width and length
const RIM = 2; // the target ring's inset in its cell
const CR = 1.6; // the block's crease inset on each face
const SINK = 5;
const TIP = 200, PIVOT = 230, FALL = 330, HOLD = 380, SETTLE = 320;
const ELEV = 0.5, SCALE_MAX = 2.1, BOX_W = 300, BOX_H = 210; // the largest board, standing block on top, fills about 300 × 210
const SQ = Math.SQRT1_2, CE = Math.sqrt(1 - ELEV * ELEV);
const V = [CE * SQ, CE * SQ, ELEV]; // towards the camera
const EASE_TIP = bezier(0.45, 0, 0.25, 1);
const EASE_IN = (p) => p * p;
const BEST = "hairline:rolling-block:best";

// Poses: 0 standing on (x, y); 1 lying on (x, y) and (x + 1, y); 2 lying on (x, y) and (x, y + 1).
const cellsOf = ([x, y, o]) => (o === 0 ? [[x, y]] : o === 1 ? [[x, y], [x + 1, y]] : [[x, y], [x, y + 1]]);
// Directions: 0 +x, 1 −x, 2 +y, 3 −y.
function step([x, y, o], d) {
  if (o === 0) return [[x + 1, y, 1], [x - 2, y, 1], [x, y + 1, 2], [x, y - 2, 2]][d];
  if (o === 1) return [[x + 2, y, 0], [x - 1, y, 0], [x, y + 1, 1], [x, y - 1, 1]][d];
  return [[x + 1, y, 2], [x - 1, y, 2], [x, y + 2, 0], [x, y - 1, 0]][d];
}
/** The block's box at rest in a pose: [x0, y0, z0, x1, y1, z1]. */
function boxOf([x, y, o]) {
  const lx = o === 1 ? 2 : 1, ly = o === 2 ? 2 : 1;
  return [x * U + IN, y * U + IN, 0, (x + lx) * U - IN, (y + ly) * U - IN, o === 0 ? BL : BW];
}
const corners = (b) => Array.from({ length: 8 }, (_, i) => [b[i & 1 ? 3 : 0], b[i & 2 ? 4 : 1], b[i & 4 ? 5 : 2]]);
// The six faces, as corner indices round each, with their outward normals.
const FACES = [
  [[0, 2, 6, 4], [-1, 0, 0]], [[1, 5, 7, 3], [1, 0, 0]],
  [[0, 4, 5, 1], [0, -1, 0]], [[2, 3, 7, 6], [0, 1, 0]],
  [[0, 1, 3, 2], [0, 0, -1]], [[4, 6, 7, 5], [0, 0, 1]],
];
/** p turned by r: about the edge along y (ax 0) or x (ax 1) through (piv, z 0), its top towards sgn. */
function turn(p, r, normal) {
  if (!r) return p;
  const c = Math.cos(r.th), s = Math.sin(r.th), i = r.ax;
  const d = p[i] - (normal ? 0 : r.piv), z = p[2];
  const q = p.slice();
  q[i] = (normal ? 0 : r.piv) + d * c + r.sgn * z * s;
  q[2] = -r.sgn * d * s + z * c;
  return q;
}
/** The part of a polygon on one side of the board's surface, z = 0. */
function clipZ(pts, above) {
  const out = [], n = pts.length, keep = (p) => (above ? p[2] >= -1e-6 : p[2] <= 1e-6);
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n], ka = keep(a), kb = keep(b);
    if (ka) out.push(a);
    if (ka !== kb) {
      const t = a[2] / (a[2] - b[2]);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 0]);
    }
  }
  return out;
}
/** A face's crease: each corner moved in along both its edges. */
function inset(f, k) {
  return f.map((p, i) => {
    const a = f[(i + 3) % 4], b = f[(i + 1) % 4];
    const la = Math.hypot(a[0] - p[0], a[1] - p[1], a[2] - p[2]), lb = Math.hypot(b[0] - p[0], b[1] - p[1], b[2] - p[2]);
    return [0, 1, 2].map((j) => p[j] + ((a[j] - p[j]) / la + (b[j] - p[j]) / lb) * k);
  });
}

function parse({ rows, par }) {
  const ok = new Set();
  let S = [0, 0], T = [0, 0];
  rows.forEach((r, y) => [...r].forEach((ch, x) => {
    if (ch !== ".") ok.add(x + "," + y);
    if (ch === "S") S = [x, y];
    if (ch === "T") T = [x, y];
  }));
  return { rows, par, ok, S, T, w: Math.max(...rows.map((r) => r.length)), h: rows.length };
}

function loadBest() {
  try {
    const v = JSON.parse(localStorage.getItem(BEST) || "{}");
    return v && typeof v === "object" ? v : {};
  } catch {
    return {};
  }
}

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  const best = loadBest();
  const root = mk("g", {}, svg);
  const tg = mk("g", {}, root); // the plates, back to front
  const low = mk("g", {}, tg); // the block's part below the surface, slotted among the plates while it falls
  const lowFace = mk("path", {}, low);
  const lowEdge = mk("path", { class: "nf hi" }, low);
  const bg = mk("g", {}, root); // the block above the surface: over everything
  const face = mk("path", {}, bg);
  const crease = mk("path", { class: "nf lo" }, bg);
  const edge = mk("path", { class: "nf hi" }, bg);

  let C, P, S, lv, li = -1, plates = [], ring = null, mark = null;
  let st, moves = 0, phase = "play", anim = null, queued = [];

  function build(i) {
    li = (i + LEVELS.length) % LEVELS.length;
    lv = parse(LEVELS[li]);
    for (const p of plates) p.g.remove();
    plates = [];
    const pts = [];
    for (const k of lv.ok) {
      const [x, y] = k.split(",").map(Number);
      for (const z of [-THICK, BL + 4]) pts.push([x * U, y * U, z], [(x + 1) * U, y * U, z], [x * U, (y + 1) * U, z], [(x + 1) * U, (y + 1) * U, z]);
    }
    // A small board is drawn larger, up to the scale at which the largest one fills its box.
    const unit = proj(Cam(45, ELEV, 1)), sx = pts.map((p) => unit(...p));
    const bw = Math.max(...sx.map((q) => q[0])) - Math.min(...sx.map((q) => q[0]));
    const bh = Math.max(...sx.map((q) => q[1])) - Math.min(...sx.map((q) => q[1]));
    C = Cam(45, ELEV, Math.min(SCALE_MAX, BOX_W / bw, BOX_H / bh));
    fit(C, pts, 200, 162);
    P = proj(C);
    S = (p) => P(p[0], p[1], p[2]);
    const front = facing(C);
    const cells = [...lv.ok].map((k) => k.split(",").map(Number)).sort((a, b) => a[0] + a[1] - (b[0] + b[1]) || a[0] - b[0]);
    for (const [x, y] of cells) {
      const isT = x === lv.T[0] && y === lv.T[1];
      const [rg, inner] = rings(x * U + GAP, y * U + GAP, (x + 1) * U - GAP, (y + 1) * U - GAP, PR, CB);
      const s = solid(tg);
      put(s, prism(P, front, rg, isT ? null : inner, -THICK, 0));
      if (isT) {
        const r = rrect(x * U + RIM, y * U + RIM, (x + 1) * U - RIM, (y + 1) * U - RIM, PR - RIM + 1);
        ring = mk("path", { d: poly(r.map((q) => P(q.u, q.v, 0))), class: "nf dash" }, s.g);
        mark = flatDot(s.g, C, 1.6, "dot m");
        place(mark, P((x + 0.5) * U, (y + 0.5) * U, 0));
      }
      plates.push({ g: s.g, key: x + y });
    }
    tg.appendChild(low);
  }

  function status(text) {
    if (read.textContent !== text) read.textContent = text;
  }
  const head = () => `Level ${li + 1} of ${LEVELS.length}`;
  const bestOf = () => (best[li + 1] ? ` · best ${best[li + 1]}` : "");
  const playing = () => status(`${head()} · ${moves} ${moves === 1 ? "move" : "moves"} · par ${lv.par}${bestOf()}`);

  /** Draws the block in a pose {box, rot, off, below}. */
  function draw(pose) {
    const pts = corners(pose.box).map((p) => {
      const q = turn(p, pose.rot);
      return pose.off ? [q[0] + pose.off[0], q[1] + pose.off[1], q[2] + pose.off[2]] : q;
    });
    const faces = [];
    for (const [ix, n] of FACES) {
      const m = turn(n, pose.rot, true);
      if (m[0] * V[0] + m[1] * V[1] + m[2] * V[2] > 1e-6) faces.push(ix.map((i) => pts[i]));
    }
    const dips = pts.some((p) => p[2] < -1e-6);
    const part = (above) => {
      const polys = faces.map((f) => (dips ? clipZ(f, above) : f)).filter((f) => f.length > 2).map((f) => f.map(S));
      return { d: polys.map(poly).join(""), sil: polys.length ? poly(hull(polys.flat())) : "" };
    };
    const up = part(true);
    face.setAttribute("d", up.d);
    edge.setAttribute("d", up.sil);
    crease.setAttribute("d", dips ? "" : faces.map((f) => poly(inset(f, CR).map(S))).join(""));
    const dn = dips && pose.below ? part(false) : { d: "", sil: "" };
    lowFace.setAttribute("d", dn.d);
    lowEdge.setAttribute("d", dn.sil);
  }

  /** Slots the block's lower part in front of the plates at or behind key. */
  function slot(key) {
    const next = plates.find((p) => p.key > key);
    tg.insertBefore(low, next ? next.g : null);
  }

  function lit(onBlock) {
    edge.setAttribute("class", onBlock ? "nf hi" : "nf sil");
    if (ring) ring.setAttribute("class", onBlock ? "nf dash" : "nf hi");
  }

  function start() {
    st = [...lv.S, 0];
    moves = 0;
    phase = "play";
    anim = null;
    queued = [];
    lit(true);
    tg.appendChild(low);
    draw({ box: boxOf(st) });
    playing();
  }

  function load(i) {
    build(i);
    start();
  }

  const supported = (s) => cellsOf(s).map(([x, y]) => lv.ok.has(x + "," + y));

  function animate(now, dur, ease, pose, done) {
    anim = { t0: now, dur, ease, pose, done };
  }

  function tip(d, now) {
    const from = st, to = step(st, d);
    const ax = d < 2 ? 0 : 1, sgn = d % 2 === 0 ? 1 : -1;
    const box = boxOf(from);
    const r = { ax, sgn, piv: sgn > 0 ? box[3 + ax] : box[ax], th: Math.PI / 2 };
    // Turned about its edge, the box lands a few units from where the next pose rests
    // (the block is inset in its cells), so the difference is made up as it turns.
    const end = corners(box).map((p) => turn(p, r));
    const tb = boxOf(to);
    const off = [0, 1, 2].map((j) => tb[j] - Math.min(...end.map((p) => p[j])));
    moves++;
    phase = "tip";
    animate(now, TIP, EASE_TIP, (e) => ({ box, rot: { ...r, th: r.th * e }, off: off.map((v) => v * e) }), (t) => land(to, t));
  }

  function land(to, now) {
    st = to;
    const sup = supported(to);
    if (sup.every(Boolean)) {
      if (to[2] === 0 && to[0] === lv.T[0] && to[1] === lv.T[1]) return win(now);
      phase = "play";
      playing();
      if (queued.length) tip(queued.shift(), now);
      return;
    }
    queued = [];
    phase = "fall";
    status(`${head()} · fell after ${moves} ${moves === 1 ? "move" : "moves"}`);
    const cells = cellsOf(to), box = boxOf(to);
    const drop = (rot, top, key) => {
      slot(key);
      const depth = top + THICK + 18;
      animate(now, FALL, EASE_IN, (e) => ({ box, rot, off: [0, 0, -depth * e], below: true }), (t) => {
        draw({ box, rot, off: [0, 0, -depth], below: true });
        animate(t, HOLD, null, null, start);
      });
    };
    if (sup.some(Boolean)) {
      // Half over the edge: it tips into the gap about the edge of its last plate, then drops.
      const a = cells[sup.indexOf(true)], g = cells[sup.indexOf(false)];
      const ax = a[0] !== g[0] ? 0 : 1, sgn = g[ax] > a[ax] ? 1 : -1;
      const r = { ax, sgn, piv: Math.max(a[ax], g[ax]) * U, th: Math.PI / 2 };
      slot(g[0] + g[1]);
      animate(now, PIVOT, EASE_IN, (e) => ({ box, rot: { ...r, th: r.th * e }, below: true }), (t) => {
        now = t;
        drop(r, U - IN, g[0] + g[1]);
      });
    } else {
      drop(null, box[5], Math.min(...cells.map(([x, y]) => x + y)));
    }
  }

  function win(now) {
    phase = "won";
    queued = [];
    const n = li + 1;
    if (!best[n] || moves < best[n]) {
      best[n] = moves;
      try {
        localStorage.setItem(BEST, JSON.stringify(best));
      } catch {}
    }
    status(`${head()} · solved in ${moves} · par ${lv.par}${moves <= lv.par ? "" : ` · best ${best[n]}`}`);
    lit(false);
    const box = boxOf(st);
    animate(now, SETTLE, EASE_LIFT, (e) => ({ box: [box[0], box[1], 0, box[3], box[4], BL - SINK * e] }), () => {});
  }

  const B = register(stage, (dt, now) => {
    if (!anim) return false;
    const a = anim;
    const p = a.pose && reducedMotion() ? 1 : clamp((now - a.t0) / a.dur, 0, 1);
    if (a.pose) draw(a.pose(a.ease ? a.ease(p) : p));
    if (p >= 1 && anim === a) {
      anim = null;
      a.done(now);
    }
    return !!anim;
  });
  bag.add(B.unregister);

  function act(d) {
    if (phase === "play") {
      tip(d, performance.now());
      B.wake();
    } else if (phase === "tip" && queued.length < 3) queued.push(d); // a few presses ahead are kept, in order
  }
  function next() {
    load(li + 1);
    B.wake();
  }
  function restart() {
    start();
    B.wake();
  }

  // Arrows tip along the board's axes, each turned a quarter clockwise of its own heading:
  // up goes up-right (−y), right goes down-right (+x), down goes down-left (+y), left up-left (−x).
  const KEYS = { ArrowUp: 3, ArrowRight: 0, ArrowDown: 2, ArrowLeft: 1 };
  bag.on(stage, "keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key in KEYS) {
      e.preventDefault();
      act(KEYS[e.key]);
    } else if (e.key === "r" || e.key === "R") {
      e.preventDefault();
      restart();
    } else if ((e.key === " " || e.key === "Enter") && phase === "won") {
      e.preventDefault();
      next();
    }
  });

  // A swipe tips towards the board axis nearest its heading on screen; a tap after a win moves on.
  let from = null, swiped = false;
  const PA = proj(Cam(45, ELEV, 1)); // every level shares the camera's turn, so the axes are fixed
  const axes = [0, 1, 2, 3].map((d) => {
    const v = [[1, 0], [-1, 0], [0, 1], [0, -1]][d];
    const a = PA(v[0] * U, v[1] * U, 0), o = PA(0, 0, 0);
    const l = Math.hypot(a[0] - o[0], a[1] - o[1]);
    return [(a[0] - o[0]) / l, (a[1] - o[1]) / l];
  });
  bag.add(pointer(stage, {
    down: (p) => {
      from = p;
      swiped = false;
    },
    move: (p) => {
      if (!from || swiped) return;
      const dx = p[0] - from[0], dy = p[1] - from[1], l = Math.hypot(dx, dy);
      if (l < 18) return;
      let bi = 0, bv = -2;
      axes.forEach((a, i) => {
        const v = (a[0] * dx + a[1] * dy) / l;
        if (v > bv) { bv = v; bi = i; }
      });
      swiped = true;
      act(bi);
    },
    leave: () => {},
  }));
  bag.on(stage, "pointerdown", (e) => {
    if (e.pointerType !== "mouse") stage.setPointerCapture?.(e.pointerId);
  });
  bag.on(stage, "pointerup", () => {
    if (from && !swiped && phase === "won") next();
    from = null;
  });
  bag.on(stage, "pointercancel", () => {
    from = null;
  });
  bag.add(() => svg.replaceChildren());

  load(clamp(Math.round(value) - 1, 0, LEVELS.length - 1));
  B.wake();

  return {
    set: (v) => {
      const i = clamp(Math.round(v) - 1, 0, LEVELS.length - 1);
      if (i !== li) {
        load(i);
        B.wake();
      }
    },
    reset: restart,
    destroy: bag.dispose,
  };
}

hairline({
  name: "rolling-block",
  means: "A small board of floor plates with gaps, a tall block standing on one plate and a ringed target plate it must reach by tipping end over end.",
  range: [1, 1, LEVELS.length],
  play: {
    keys: "← → ↑ ↓ tip (↑ is up-right) · R restarts",
    touch: "Swipe along the board to tip",
    action: "none",
  },
  mount,
});
