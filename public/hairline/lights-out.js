/**
 * Lights out: a low rounded plate carrying a four-by-four pad of square
 * buttons. A button is up (lit) or down (unlit); pressing one flips it and its
 * four neighbours, and the pad is solved when every button stands up. Each
 * button's height rides a spring, so a press dips it past where it is going
 * and lets it settle. Lit buttons draw their crease in the silhouette's stroke,
 * unlit ones in the dim stroke, and the bright stroke belongs to the cursor:
 * the button you are about to press.
 *
 * Puzzles are random states at a known distance from solved: a breadth-first
 * table over all 65536 pads gives the fewest presses for each, so par is exact.
 * The authored moment: a solved pad ripples, every button dipping and springing
 * back in a wave out from the last press, and then the next puzzle rises.
 */
const { Cam, clamp, fit, hull, mk, poly, proj, prism, ringAt, rings, rrect, facing, flatDot, place, spring, stepS, disposer, pointer, register } = HL;

const N = 4, CELLS = N * N;
const PITCH = 30, INSET = 3, BR = 5, BC = 1.6; // a cell, the button's inset in it, its corner and crease
const M = 8, PR = 12, PC = 2.2, PH = 6; // the plate's margin, corner, crease and height
const UP = PH + 11, DOWN = PH + 4.5, FLOOR = PH + 1.2; // button tops: lit, unlit, the lowest a dip may reach
const KICK = 95, RIPPLE_STEP = 75, RIPPLE_HOLD = 820; // the press impulse, the wave's stagger and its tail (ms)
const KEY = "hairline:lights-out:best";

// Each cell's press mask: itself and its four orthogonal neighbours. Bit c set = button c down (unlit).
const MASK = [];
for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
  let m = 0;
  for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const x = i + a, y = j + b;
    if (x >= 0 && y >= 0 && x < N && y < N) m |= 1 << (x * N + y);
  }
  MASK.push(m);
}
// The fewest presses that solve each pad, and the pads bucketed by that number.
const DIST = new Int8Array(1 << CELLS).fill(-1);
const BY = [[0]];
DIST[0] = 0;
for (let q = [0], d = 1; q.length; d++) {
  const nq = [];
  for (const s of q) for (const m of MASK) {
    const t = s ^ m;
    if (DIST[t] < 0) { DIST[t] = d; nq.push(t); }
  }
  if (nq.length) BY[d] = nq;
  q = nq;
}
const parFor = (k) => Math.min(BY.length - 1, 3 + Math.floor((k - 1) / 2));

function inside(p, poly) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) hit = !hit;
  }
  return hit;
}

function mount({ stage, svg, read }) {
  const bag = disposer();
  const C = Cam(45, 0.6, 1.72);
  const span = N * PITCH;
  const box = [];
  for (const x of [-M, span + M]) for (const y of [-M, span + M]) box.push([x, y, 0], [x, y, UP + 3]);
  fit(C, box, 200, 160);
  const P = proj(C), front = facing(C);

  let best = 0;
  try { best = Math.max(0, parseInt(localStorage.getItem(KEY) || "0", 10) || 0); } catch {}

  // The plate, and a dim socket ring round each button's footprint on its top.
  const g = mk("g", {}, svg);
  const [pRing, pIn] = rings(-M, -M, span + M, span + M, PR, PC);
  const plate = prism(P, front, pRing, pIn, 0, PH);
  mk("path", { d: plate.sil, class: "sil" }, g);
  mk("path", { d: plate.crease, class: "nf lo" }, g);
  const sockets = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x0 = i * PITCH + INSET - 1.4, y0 = j * PITCH + INSET - 1.4, x1 = (i + 1) * PITCH - INSET + 1.4, y1 = (j + 1) * PITCH - INSET + 1.4;
    sockets.push(poly(ringAt(P, rrect(x0, y0, x1, y1, BR + 1.4), PH)));
  }
  mk("path", { d: sockets.join(""), class: "nf lo" }, g);

  // The buttons, painted far to near: ascending i + j.
  const order = [];
  for (let c = 0; c < CELLS; c++) order.push(c);
  order.sort((a, b) => ((a >> 2) + (a & 3)) - ((b >> 2) + (b & 3)));
  const btn = [];
  for (let c = 0; c < CELLS; c++) {
    const i = c >> 2, j = c & 3;
    const x0 = i * PITCH + INSET, y0 = j * PITCH + INSET, x1 = (i + 1) * PITCH - INSET, y1 = (j + 1) * PITCH - INSET;
    const [ring, inner] = rings(x0, y0, x1, y1, BR, BC);
    btn[c] = { i, j, ring, inner, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, sp: spring(UP, { k: 300, c: 19, eps: 0.02 }), z: NaN, hull: [], kickAt: 0 };
  }
  for (const c of order) {
    const b = btn[c], bg = mk("g", {}, g);
    b.sil = mk("path", { class: "sil" }, bg);
    b.cr = mk("path", { class: "nf sil" }, bg);
    b.dot = flatDot(bg, C, 2.1, "dot m");
  }

  let k = 1, start = 0, state = 0, moves = 0, clean = 0, cur = 5;
  let busy = false, nextAt = 0;

  function draw(b) {
    const z = clamp(b.sp.x, FLOOR, UP + 4);
    if (Math.abs(z - b.z) < 0.01) return;
    b.z = z;
    const top = ringAt(P, b.ring, z);
    b.hull = hull(top.concat(ringAt(P, b.ring, PH)));
    b.sil.setAttribute("d", poly(b.hull));
    b.cr.setAttribute("d", prism(P, front, b.ring, b.inner, PH, z).crease);
    place(b.dot, P(b.cx, b.cy, z));
  }
  function paint() {
    for (let c = 0; c < CELLS; c++) {
      const b = btn[c], lit = !((state >> c) & 1);
      b.sil.setAttribute("class", c === cur && !busy ? "hi" : "sil");
      b.cr.setAttribute("class", lit ? "nf sil" : "nf lo");
      b.dot.setAttribute("class", lit ? "dot m" : "dot off");
    }
  }
  function say(solved) {
    const mv = `${moves} ${moves === 1 ? "move" : "moves"}`;
    const tail = best > 0 ? ` · best ${best}` : "";
    read.textContent = solved
      ? `Puzzle ${k} solved in ${moves} · par ${DIST[start]}${tail}`
      : `Puzzle ${k} · ${mv} · par ${DIST[start]}${tail}`;
  }
  function settle() {
    for (let c = 0; c < CELLS; c++) btn[c].sp.t = (state >> c) & 1 ? DOWN : UP;
  }

  function tick(dt, now) {
    let moving = false;
    for (let c = 0; c < CELLS; c++) {
      const b = btn[c];
      if (b.kickAt) {
        if (now >= b.kickAt) { b.kickAt = 0; b.sp.v -= KICK; } else moving = true;
      }
      if (stepS(b.sp, dt)) moving = true;
      draw(b);
    }
    if (nextAt) {
      if (now >= nextAt) { nextAt = 0; load(k + 1); }
      moving = true;
    }
    return moving;
  }
  const B = register(stage, tick);
  bag.add(B.unregister);

  function load(n, again) {
    k = n;
    if (!again) {
      const pool = BY[parFor(k)];
      let s = pool[Math.floor(Math.random() * pool.length)];
      if (s === start && pool.length > 1) s = pool[(pool.indexOf(s) + 1) % pool.length];
      start = s;
    }
    state = start; moves = 0; busy = false; nextAt = 0;
    for (const b of btn) b.kickAt = 0;
    settle(); paint(); say(false);
    B.wake();
  }

  function press(c) {
    if (busy) return;
    cur = c;
    state ^= MASK[c];
    moves++;
    settle();
    // The tactile part: the pressed button is pushed down past wherever it is going.
    btn[c].sp.v -= KICK;
    if (state === 0) {
      busy = true;
      if (moves <= DIST[start]) {
        clean++;
        if (clean > best) { best = clean; try { localStorage.setItem(KEY, String(best)); } catch {} }
      }
      // The ripple: every button dips and springs back, in a wave out from the last press.
      const now = performance.now(), li = c >> 2, lj = c & 3;
      let far = 0;
      for (const b of btn) {
        const d = Math.hypot(b.i - li, b.j - lj);
        far = Math.max(far, d);
        b.kickAt = now + 200 + d * RIPPLE_STEP;
      }
      nextAt = now + 200 + far * RIPPLE_STEP + RIPPLE_HOLD;
      say(true);
    } else say(false);
    paint();
    B.wake();
  }

  function aim(c) {
    if (c === cur) return;
    cur = c;
    paint();
  }
  function hit(p) {
    for (let n = order.length - 1; n >= 0; n--) if (inside(p, btn[order[n]].hull)) return order[n];
    return -1;
  }

  bag.add(pointer(stage, {
    move: (p) => { const c = hit(p); if (c >= 0) aim(c); },
    down: (p) => { const c = hit(p); if (c >= 0) aim(c); },
    leave: () => {},
  }));
  // Presses come on click, so a swipe that scrolls the page past the pad never flips a button.
  bag.on(stage, "click", (e) => {
    const r = stage.getBoundingClientRect();
    const c = hit([((e.clientX - r.left) / r.width) * 400, ((e.clientY - r.top) / r.height) * 320]);
    if (c >= 0) press(c);
  });
  // Arrows step through the grid as it lies on screen: up is away (up-left), right is up-right.
  const STEP = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowRight: [0, -1], ArrowLeft: [0, 1] };
  bag.on(stage, "keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const s = STEP[e.key];
    if (s) {
      e.preventDefault();
      aim(clamp((cur >> 2) + s[0], 0, N - 1) * N + clamp((cur & 3) + s[1], 0, N - 1));
    } else if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      if (!e.repeat) press(cur);
    } else if (e.key === "r" || e.key === "R") {
      e.preventDefault();
      if (!busy) load(k, true);
    }
  });
  bag.add(() => svg.replaceChildren());

  load(1);

  return {
    set: () => {},
    reset: () => { clean = 0; load(1); },
    destroy: bag.dispose,
  };
}

hairline({
  name: "lights-out",
  means: "A low plate carrying a four-by-four pad of square buttons, some standing up lit and some pressed down; pressing one flips it and its four neighbours, and the goal is every button up.",
  range: [0, 1, 1],
  play: {
    keys: "← → ↑ ↓ to aim · Space to press · R to restart",
    touch: "Tap a button to flip it and its neighbours",
    action: "manipulation",
  },
  mount,
});
