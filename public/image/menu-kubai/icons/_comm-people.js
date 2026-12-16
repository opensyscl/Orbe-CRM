// Shared geometry for the communication and people icons: the telephone handset and the
// head-and-shoulders figure.
import { KR, f, R, rp, circ } from '../packages/core/src/kit.js';

/**
 * A telephone handset as one moulded piece, drawn straight onto the canvas: centre (cx, cy),
 * s canvas units per unit of its 12 x 12 box, turned by deg. Upright, the handle is a quarter
 * ring about the box's top right corner, bent round the lower left; the earpiece runs along
 * the top edge and the mouthpiece down the right edge, each deeper than the handle, so the
 * cups face the upper right. Returns the silhouette's path data.
 */
const HS = (() => {
  const O = [6, -6], RO = 12, RI = 8.8, D = 3.6, EAR = -0.4, MOUTH = 0.4;
  const at = (deg, r) => [O[0] + r * Math.cos(deg * Math.PI / 180), O[1] + r * Math.sin(deg * Math.PI / 180)];
  const arc = (a0, a1, r, n) => Array.from({ length: n + 1 }, (_, i) => at(a0 + (a1 - a0) * i / n, r));
  const deg = ([x, y]) => Math.atan2(y - O[1], x - O[0]) * 180 / Math.PI;
  const onRing = (r, { x, y }) => (x !== undefined ? [x, O[1] + Math.sqrt(r * r - (x - O[0]) ** 2)] : [O[0] - Math.sqrt(r * r - (y - O[1]) ** 2), y]);
  const yE = -6 + D, xM = 6 - D;
  const ie = onRing(RI, { y: yE }), im = onRing(RI, { x: xM });
  const inner = arc(deg(ie), deg(im), RI, 6).slice(1, -1);
  const outer = arc(90, 180, RO, 12).slice(1, -1);
  return {
    pts: [[-6, -6], [EAR, -6], [EAR, yE], ie, ...inner, im, [xM, MOUTH], [6, MOUTH], [6, 6], ...outer],
    r: ['K', 'K', 'J', 'J', ...inner.map(() => 0), 'J', 'J', 'K', 'K', ...outer.map(() => 0)]
  };
})();

export function handset(cx, cy, s, deg = 0) {
  const a = deg * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
  const P = ([x, y]) => [cx + (x * ca - y * sa) * s, cy + (x * sa + y * ca) * s];
  // Corner radii in canvas units: K the outer corners, J the corners where a piece steps in.
  const R = { K: KR, J: 1.2 };
  return rp(HS.pts.map(P), HS.r.map((r) => R[r] ?? r));
}

/**
 * A head-and-shoulders figure: the head of radius r centred on (cx, top + r) and the
 * shoulders below it, 2 units of clear space between their outlines.
 */
export function person(cx, top, r, w, h) {
  const by = top + 2 * r + 4;
  return {
    head: circ(cx, top + r, r),
    body: rp(R(cx - w / 2, by, w, h), [Math.min(w * 0.44, h - KR - 0.2), Math.min(w * 0.44, h - KR - 0.2), KR, KR], true),
    by
  };
}

/** The round face shared by the face icons. */
export const FACE = circ(15.5, 12.5, 11.5);

/**
 * A fist with its thumb up and a cuff on its left, in one outline; `down` mirrors it top to
 * bottom. Returns { hand, cuff, seams }: the outline, the cuff's area (to paint it apart) and
 * the seams (the cuff's edge and two finger creases), which the icon clips to the outline.
 */
export function thumb(down) {
  const y = (v) => (down ? 25 - v : v);
  const pts = (list) => (down ? list.map(([a, b]) => [a, y(b)]).reverse() : list);
  const rad = (list) => (down ? [...list].reverse() : list);
  // The thumb is as wide as a finger and rounded at its tip; the fist leans in a little below.
  const handPts = [[5.4, 9.8], [10.6, 9.8], [14.8, 2.2], [19.2, 3.6], [18.6, 9.8], [25.6, 9.8], [23.8, 22.6], [5.4, 22.6]];
  const hand = rp(pts(handPts), rad([1.2, 1.2, 2.6, 2, 1, 2.6, 2.6, 1.2]));
  const cuff = rp(R(0, -5, 10.6, 35), 0);
  const seams = `M10.6 0V30M19.4 ${f(y(14.2))}H28M19.4 ${f(y(18.4))}H28`;
  return { hand, cuff, seams };
}
