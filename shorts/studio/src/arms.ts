// Arms are two STRAIGHT pieces (upper arm, forearm) with one small rounded elbow. Never one long curve: that reads as a noodle.
type P2 = [number, number];
/** shoulder, elbow, hand -> the line of the arm; only a short stretch (r) round the elbow is rounded */
export const bent = (sh: P2, el: P2, ha: P2, r = 0.08): P2[] => {
  const on = (a: P2, b: P2, t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], d = (a: P2, b: P2) => Math.max(1e-6, Math.hypot(a[0] - b[0], a[1] - b[1]));
  const l1 = d(sh, el), l2 = d(el, ha), c = Math.min(r * (l1 + l2), 0.45 * l1, 0.45 * l2), A = on(el, sh, c / l1), B = on(el, ha, c / l2), o: P2[] = [sh];
  for (let i = 0; i <= 8; i++) { const t = i / 8; o.push(on(on(A, el, t), on(el, B, t), t)); }
  o.push(on(ha, el, 0.04), ha); return o;
};
/** the same from the control point of an old curved arm: the elbow sits where the curve passed */
export const bentC = (sh: P2, k: P2, ha: P2, r?: number): P2[] => bent(sh, [(sh[0] + 2 * k[0] + ha[0]) / 4, (sh[1] + 2 * k[1] + ha[1]) / 4], ha, r);
