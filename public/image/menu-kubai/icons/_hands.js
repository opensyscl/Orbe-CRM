// Shared shapes for the hand icons. A hand is one outline, as most hand icons draw it (Tabler,
// Phosphor, Lucide): the fingers stand side by side on the palm, the palm is round below, and the
// thumb leans out from the first finger's root. The fingers are told apart by seams drawn inside
// the outline, not by separate pieces, so the hand does not come apart like a puppet's.
import { f, OL, rp } from '../packages/core/src/kit.js';

const pt = (q) => `${f(q[0])} ${f(q[1])}`;

// A circular fillet of radius R at corner Q between edges from A and to B.
function fillet(A, Q, B, R) {
  const u = [A[0] - Q[0], A[1] - Q[1]], v = [B[0] - Q[0], B[1] - Q[1]], lu = Math.hypot(...u), lv = Math.hypot(...v);
  const ua = [u[0] / lu, u[1] / lu], va = [v[0] / lv, v[1] / lv];
  const half = Math.acos(Math.max(-1, Math.min(1, ua[0] * va[0] + ua[1] * va[1]))) / 2, t = R / Math.tan(half);
  const p0 = [Q[0] + ua[0] * t, Q[1] + ua[1] * t], p1 = [Q[0] + va[0] * t, Q[1] + va[1] * t];
  const sweep = -ua[0] * va[1] + ua[1] * va[0] > 0 ? 1 : 0;
  return { p0, p1, arc: `A${f(R)} ${f(R)} 0 0 ${sweep} ${pt(p1)}` };
}

// The line tangent to two circles on a clockwise outline, both circles on its inner side.
function tangent(C1, r1, C2, r2) {
  const D = [C2[0] - C1[0], C2[1] - C1[1]], L = Math.hypot(...D), u = [D[0] / L, D[1] / L], th = Math.acos((r1 - r2) / L);
  for (const s of [1, -1]) {
    const c = Math.cos(s * th), sn = Math.sin(s * th), nv = [u[0] * c - u[1] * sn, u[0] * sn + u[1] * c];
    if (-nv[1] * D[0] + nv[0] * D[1] > 0) return [[C1[0] + r1 * nv[0], C1[1] + r1 * nv[1]], [C2[0] + r2 * nv[0], C2[1] + r2 * nv[1]]];
  }
  return [C1, C2];
}

/**
 * A raised hand seen from the back, as path data. `xs` are the finger edges left to right (one
 * more than the fingers), `tops` the top of each finger; the palm stands on `b`, its right
 * corner of radius `R`, its heel a circle of radius `Rh` centred at x `cx`; the thumb's tip is a
 * circle of radius `rt` at `tip`, and the thumb meets the first finger at height `j`.
 * Returns { d, seams } where seams run down between the fingers to `slit`.
 */
export function hand({ xs, tops, b, R, Rh, cx, tip, rt, j, slit }) {
  const C = [cx, b - Rh], J = [xs[0], j];
  const [h1, t1] = tangent(C, Rh, tip, rt), [t2] = tangent(tip, rt, J, 0);
  const up = fillet(t2, J, [J[0], J[1] - 10], 0.9);
  const ang = (q) => Math.atan2(q[1] - tip[1], q[0] - tip[0]), turn = (ang(t2) - ang(t1) + 4 * Math.PI) % (2 * Math.PI);
  const ys = tops.map((t, i) => t + (xs[i + 1] - xs[i]) / 2);
  let d = `M${pt(up.p1)}`;
  ys.forEach((y, i) => { const r = f((xs[i + 1] - xs[i]) / 2); d += `V${f(y)}A${r} ${r} 0 0 1 ${f(xs[i + 1])} ${f(y)}`; });
  const xr = xs[xs.length - 1];
  d += `V${f(b - R)}A${f(R)} ${f(R)} 0 0 1 ${f(xr - R)} ${f(b)}H${f(cx)}`;
  d += `A${f(Rh)} ${f(Rh)} 0 0 1 ${pt(h1)}L${pt(t1)}A${f(rt)} ${f(rt)} 0 ${turn > Math.PI ? 1 : 0} 1 ${pt(t2)}L${pt(up.p0)}${up.arc}Z`;
  const seams = ys.slice(1).map((y, i) => `M${f(xs[i + 1])} ${f(Math.max(y, ys[i]) + 0.4)}V${f(slit)}`).join('');
  return { d, seams };
}

/** A hand piece: fill with shadow and top glow, outline; named parts for a shape that moves. */
export const piece = (u, d, fill, n) => `<g filter="${u.sh}"><g filter="${u.hi}"><path d="${d}" fill="${fill}"${n ? ` data-n="${n}"` : ''}/></g></g><path d="${d}" ${OL}${n ? ` data-n="${n}O"` : ''}/>`;

/**
 * Seams inside a hand, clipped to the outline (clip id given): in the outline's colour and about
 * as heavy as the part of the outline that shows, so they read as creases, not cuts.
 */
export const seams = (d, clip, n) => `<path d="${d}" clip-path="url(#${clip})" fill="none" stroke-width="1.2" stroke-linecap="round" data-t="stroke:#5393FF"${n ? ` data-n="${n}"` : ''}/>`;

/**
 * A hand held out palm up, seen from the side, in one outline with its cuff on the left: the
 * thumb lies along the top and the fingertips curl up on the right, so what the hand holds sits
 * between them. Returns { d, cuff } (cuff: the cuff's area, to paint it apart).
 */
export function palmUp() {
  const pts = [[3.4, 11], [8.6, 11], [14.2, 9], [15.6, 12], [11.6, 14.2], [23.2, 14.2], [26.2, 11], [28, 12.6], [24.8, 20.2], [8.6, 20.2], [8.6, 22.2], [3.4, 22.2]];
  const r = [1.2, 0.8, 1.6, 1.4, 0.8, 1.2, 1.4, 1.8, 3.2, 0.4, 0.8, 1.2];
  return { d: rp(pts, r), cuff: rp([[0, -5], [8.6, -5], [8.6, 30], [0, 30]], 0), seam: 'M8.6 0V30' };
}
