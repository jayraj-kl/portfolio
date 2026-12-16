/**
 * Crates: a small floor of thin plates with a few wall blocks, two or three
 * crates and as many rings on the floor. A short peg, the one bright stroke,
 * walks a tile at a time and pushes a crate when the tile beyond it is free;
 * crates are never pulled. A crate on a ring wears its crease in the
 * silhouette's stroke and a dot on its lid. When every crate is home they dip
 * one after another and spring back: the one authored moment. Five levels.
 *
 * Every level was checked with a breadth-first solver (fewest moves, and the
 * pushes along that line): 1: 6 moves, 2 pushes · 2: 13, 5 · 3: 28, 13 ·
 * 4: 44, 15 · 5: 46, 19.
 *
 * The pattern: the level is a grid of characters; the logic moves on it at
 * once and every solid follows on a short tween. Plates are painted once,
 * back to front; walls, crates and the peg are re-sorted by depth (x + y)
 * only while something moves.
 */
const {
  Cam, clamp, circ, facing, fit, flatDot, mk, open, place, prism, proj, put, reducedMotion,
  ringAt, rings, run, solid, spring, stepS, tdone, tset, tval, tween, unproj, disposer, pointer, register,
} = HL;

// # wall block · (space) no tile · . ring · $ crate · * crate on a ring · @ peg · - floor
// Blocks stand on the far edges and inside; the near edges lose tiles instead, so nothing tall
// stands between the reader and the floor.
const LEVELS = [
  ["#----", "-@-$.", "--#--", "-$---", "-.-- "],
  ["#----", "-.-$-", "--#--", "-$-@.", "--- -"],
  ["-#-#--", "#---.-", "--$-#.", "----$@", "---- -"],
  ["#..--", "-##--", "-----", "-$@$-", "--- -"],
  ["..--- ", "#-#-$ ", "--@-$-", "-#.---", "--#-$-", " -- --"],
];

const T = 20; // a tile, in world units
const PL = 2.4; // a plate's thickness
const WH = 13; // a wall block's height above its plate
const CH = 9.5; // a crate's height
const PR = 5, PH = 7; // the peg's radius and height
const DUR = 160; // a move, in ms
const K = 0.6; // a little steeper than 2:1, so a block hides less of the tile behind it
const S = 1.8; // the largest level, 6 × 6 with its walls, fits about 305 × 180
const KICK = 38, STAGGER = 110; // the win: each crate's dip, one after another
const KEY = "hairline:crates:best";
const DIRS = {
  ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowDown: [0, 1], ArrowLeft: [-1, 0],
  w: [0, -1], d: [1, 0], s: [0, 1], a: [-1, 0],
};

function parse(rows) {
  const H = rows.length, W = Math.max(...rows.map((r) => r.length));
  const wall = new Set(), hole = new Set(), goals = [], crates = [];
  let p = [0, 0];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const c = rows[j][i] || " ";
    if (c === "#") wall.add(i + "," + j);
    if (c === " ") hole.add(i + "," + j);
    if (".*+".includes(c)) goals.push([i, j]);
    if ("$*".includes(c)) crates.push([i, j]);
    if ("@+".includes(c)) p = [i, j];
  }
  return { W, H, wall, hole, goals, crates, p };
}

function loadBest() {
  try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch { return {}; }
}
function saveBest(b) {
  try { localStorage.setItem(KEY, JSON.stringify(b)); } catch { /* private mode */ }
}

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  const C = Cam(45, K, S);
  const front = facing(C);
  let P = proj(C);
  const root = mk("g", {}, svg);

  let lv = clamp(Math.round(value) - 1, 0, LEVELS.length - 1);
  let L, cx0, cy0; // the level, and the world position of tile (0, 0)'s centre
  let peg, crates = [], solids = [], order = [];
  let moves = 0, won = false, history = [], kicks = [];
  const best = loadBest();

  const wx = (i) => (i - cx0) * T, wy = (j) => (j - cy0) * T;
  const isWall = (i, j) => i < 0 || j < 0 || i >= L.W || j >= L.H || L.wall.has(i + "," + j) || L.hole.has(i + "," + j);
  const crateAt = (i, j) => crates.find((c) => c.i === i && c.j === j);
  const onGoal = (i, j) => L.goals.some((g) => g[0] === i && g[1] === j);

  function status() {
    const b = best[lv];
    read.textContent = `Level ${lv + 1} of ${LEVELS.length}${won ? " solved" : ""} · ${moves} move${moves === 1 ? "" : "s"}${b ? ` · best ${b}` : ""}`;
  }

  /** A footprint, inset by g from tile (x, y)'s edges; x and y may be fractional while a solid slides. */
  const foot = (x, y, g, r, b) => rings(wx(x) - T / 2 + g, wy(y) - T / 2 + g, wx(x) + T / 2 - g, wy(y) + T / 2 - g, r, b);

  function build() {
    L = parse(LEVELS[lv]);
    cx0 = (L.W - 1) / 2;
    cy0 = (L.H - 1) / 2;
    root.replaceChildren();
    const ext = [];
    for (const [x, y] of [[-0.5, -0.5], [L.W - 0.5, -0.5], [-0.5, L.H - 0.5], [L.W - 0.5, L.H - 0.5]])
      ext.push([wx(x), wy(y), 0], [wx(x), wy(y), PL + WH]);
    fit(C, ext, 200, 160);
    P = proj(C);

    // The floor: every plate, back to front, and the rings on it.
    const floor = mk("g", {}, root);
    const cells = [];
    for (let j = 0; j < L.H; j++) for (let i = 0; i < L.W; i++) if (!L.hole.has(i + "," + j)) cells.push([i, j]);
    cells.sort((a, b) => a[0] + a[1] - b[0] - b[1]);
    for (const [i, j] of cells) {
      const [ring, inner] = foot(i, j, 0.7, 3, 1.3);
      const pr = prism(P, front, ring, inner, 0, PL);
      mk("path", { d: pr.sil }, floor);
      mk("path", { d: pr.crease, class: "nf lo" }, floor);
    }
    for (const [i, j] of L.goals) {
      const at = P(wx(i), wy(j), PL);
      place(mk("ellipse", { rx: 5.4 * S, ry: 5.4 * S * C.k, class: "nf" }, floor), at);
      place(flatDot(floor, C, 1.2, "dot off"), at);
    }

    // The solids, re-sorted by depth as they move.
    const objs = mk("g", {}, root);
    solids = [];
    for (const key of L.wall) {
      const [i, j] = key.split(",").map(Number);
      const s = solid(objs);
      const [ring, inner] = foot(i, j, 2, 3.5, 1.8);
      put(s, prism(P, front, ring, inner, PL, PL + WH));
      solids.push({ g: s.g, depth: () => i + j });
    }
    crates = L.crates.map(([i, j]) => {
      const s = solid(objs);
      const seam = mk("path", { class: "nf lo" }, s.g);
      const lid = flatDot(null, C, 1.5, "dot m");
      const c = { i, j, x: tween(i, DUR), y: tween(j, DUR), sq: spring(0, { k: 170, c: 9, eps: 0.02 }), s, seam, lid, drawn: "", home: null };
      solids.push({ g: s.g, depth: () => c.dx + c.dy });
      return c;
    });
    const ps = solid(objs);
    ps.sil.setAttribute("class", "hi");
    peg = { i: L.p[0], j: L.p[1], x: tween(L.p[0], DUR), y: tween(L.p[1], DUR), s: ps, drawn: "" };
    solids.push({ g: ps.g, depth: () => peg.dx + peg.dy + 0.01 });
    order = [];
    moves = 0;
    won = false;
    history = [];
    kicks = [];
    draw(performance.now());
    status();
  }

  const pegRing = circ(PR, 48), pegInner = circ(PR - 1.5, 48);
  const shift = (ring, x, y) => ring.map((q) => ({ u: q.u + x, v: q.v + y, nu: q.nu, nv: q.nv }));

  function drawCrate(c, now) {
    c.dx = tval(c.x, now);
    c.dy = tval(c.y, now);
    const h = CH + c.sq.x, home = onGoal(c.i, c.j);
    const key = c.dx + "," + c.dy + "," + h + "," + home;
    if (key === c.drawn) return;
    c.drawn = key;
    const [ring, inner] = foot(c.dx, c.dy, 3, 2.6, 1.5);
    put(c.s, prism(P, front, ring, inner, PL, PL + h));
    c.seam.setAttribute("d", open(ringAt(P, run(ring, front), PL + h * 0.62)));
    place(c.lid, P(wx(c.dx), wy(c.dy), PL + h));
    if (home !== c.home) {
      c.home = home;
      const cls = home ? "nf sil" : "nf lo";
      c.s.cr.setAttribute("class", cls);
      c.seam.setAttribute("class", cls);
      if (home) c.s.g.appendChild(c.lid);
      else c.lid.remove();
    }
  }

  function drawPeg(now) {
    peg.dx = tval(peg.x, now);
    peg.dy = tval(peg.y, now);
    const key = peg.dx + "," + peg.dy;
    if (key === peg.drawn) return;
    peg.drawn = key;
    const x = wx(peg.dx), y = wy(peg.dy);
    put(peg.s, prism(P, front, shift(pegRing, x, y), shift(pegInner, x, y), PL, PL + PH));
  }

  function draw(now) {
    for (const c of crates) drawCrate(c, now);
    drawPeg(now);
    const next = solids.slice().sort((a, b) => a.depth() - b.depth());
    if (next.some((s, k) => s !== order[k])) {
      for (const s of next) s.g.parentNode.appendChild(s.g);
      order = next;
    }
  }

  const B = register(stage, (dt, now) => {
    if (!peg) return false;
    let moving = false;
    kicks = kicks.filter((k) => {
      if (now < k.at) return (moving = true);
      k.c.sq.v = -KICK;
      return false;
    });
    for (const c of crates) {
      if (stepS(c.sq, dt)) moving = true;
      if (!tdone(c.x, now) || !tdone(c.y, now)) moving = true;
    }
    if (!tdone(peg.x, now) || !tdone(peg.y, now)) moving = true;
    draw(now);
    return moving;
  });
  bag.add(B.unregister);

  function slide(o, now) {
    tset(o.x, o.i, now, 0);
    tset(o.y, o.j, now, 0);
  }

  function step([di, dj]) {
    if (won) return;
    const ni = peg.i + di, nj = peg.j + dj;
    if (isWall(ni, nj)) return;
    const c = crateAt(ni, nj);
    if (c && (isWall(ni + di, nj + dj) || crateAt(ni + di, nj + dj))) return;
    history.push({ p: [peg.i, peg.j], cs: crates.map((k) => [k.i, k.j]), moves });
    const now = performance.now();
    peg.i = ni;
    peg.j = nj;
    slide(peg, now);
    if (c) {
      c.i += di;
      c.j += dj;
      slide(c, now);
    }
    moves++;
    if (crates.every((k) => onGoal(k.i, k.j))) win(now);
    status();
    B.wake();
  }

  function win(now) {
    won = true;
    if (!best[lv] || moves < best[lv]) {
      best[lv] = moves;
      saveBest(best);
    }
    if (reducedMotion()) return;
    // Nearest first, after the last push has landed.
    crates.slice().sort((a, b) => b.i + b.j - (a.i + a.j))
      .forEach((c, k) => kicks.push({ c, at: now + DUR + k * STAGGER }));
  }

  function undo() {
    const h = history.pop();
    if (!h) return;
    const now = performance.now();
    won = false;
    kicks = [];
    [peg.i, peg.j] = h.p;
    slide(peg, now);
    crates.forEach((c, k) => {
      [c.i, c.j] = h.cs[k];
      slide(c, now);
    });
    moves = h.moves;
    status();
    B.wake();
  }

  function go(to) {
    lv = (to + LEVELS.length) % LEVELS.length;
    build();
    B.wake();
  }

  bag.on(stage, "keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (won && (k === " " || k === "Enter")) go(lv + 1);
    else if (DIRS[k]) step(DIRS[k]);
    else if (k === "z" || k === "u") undo();
    else if (k === "r") go(lv);
    else return;
    e.preventDefault();
  });

  // Touch and mouse: a swipe walks along the nearest board axis; a tap walks towards the tapped
  // tile, undoes when it lands on the peg, and goes on after a win.
  const vb = (e) => {
    const r = stage.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * 400, ((e.clientY - r.top) / r.height) * 320];
  };
  let start = null;
  bag.add(pointer(stage, { move: () => {}, leave: () => {} }));
  bag.on(stage, "pointerdown", (e) => {
    if (e.button > 0) return;
    start = { id: e.pointerId, at: vb(e) };
    stage.setPointerCapture?.(e.pointerId);
  });
  bag.on(stage, "pointercancel", () => { start = null; });
  bag.on(stage, "pointerup", (e) => {
    if (!start || start.id !== e.pointerId) return;
    const a = start.at, b = vb(e);
    start = null;
    if (won) { go(lv + 1); return; }
    const axis = (dx, dy) => (Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)]);
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 14) {
      const w0 = unproj(C, a[0], a[1], PL), w1 = unproj(C, b[0], b[1], PL);
      step(axis(w1[0] - w0[0], w1[1] - w0[1]));
      return;
    }
    // The peg stands up from its tile, so it is hit on screen, round its middle.
    const at = P(wx(peg.i), wy(peg.j), PL + PH / 2);
    if (Math.hypot(b[0] - at[0], b[1] - at[1]) < 16) { undo(); return; }
    const w = unproj(C, b[0], b[1], PL);
    step(axis(w[0] / T + cx0 - peg.i, w[1] / T + cy0 - peg.j));
  });

  build();
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => go(clamp(Math.round(v) - 1, 0, LEVELS.length - 1)),
    reset: () => go(lv),
    destroy: bag.dispose,
  };
}

hairline({
  name: "crates",
  means: "A small isometric floor of tiles with a few wall blocks, crates and rings, and a short peg that pushes the crates onto the rings.",
  range: [1, 1, 5],
  play: {
    keys: "Arrows walk (↑ up-right) · Z undo · R restart · Enter next",
    touch: "Swipe or tap beside the peg · tap the peg to undo",
    action: "none",
  },
  mount,
});
