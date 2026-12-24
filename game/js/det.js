/* Два Берега: математика боя. Встроенные sin, cos, atan2 и hypot в разных браузерах отличаются в последних знаках,
   а в сетевой игре бой у всех должен совпасть до бита. Здесь только + - * / и корень: они везде одинаковы. */
(function (root) {
  'use strict';
  const DB = root.DB = root.DB || {}, N = root.Math, PI = 3.141592653589793, TAU = PI * 2, H = PI / 2, { floor, abs, sqrt } = N;
  const sin = x => { x -= floor(x / TAU + .5) * TAU; if (x > H) x = PI - x; else if (x < -H) x = -PI - x; const y = x * x; return x * (1 - y / 6 * (1 - y / 20 * (1 - y / 42 * (1 - y / 72 * (1 - y / 110 * (1 - y / 156 * (1 - y / 210))))))); };
  const at = z => { let b = 0; if (z > .41421356237309503) { b = PI / 4; z = (z - 1) / (z + 1); } const y = z * z; return b + z * (1 - y * (1 / 3 - y * (1 / 5 - y * (1 / 7 - y * (1 / 9 - y * (1 / 11 - y * (1 / 13 - y * (1 / 15 - y * (1 / 17 - y / 19))))))))); };
  const atan2 = (y, x) => { const p = abs(y), q = abs(x); if (!p && !q) return 0; let a = p > q ? H - at(q / p) : at(p / q); if (x < 0) a = PI - a; return y < 0 ? -a : a; };
  DB.math = { PI, floor, abs, sqrt, sin, cos: x => sin(x + H), atan2, hypot: (a, b) => sqrt(a * a + b * b), ceil: N.ceil, round: N.round, min: N.min, max: N.max, imul: N.imul };
  if (typeof module !== 'undefined') module.exports = DB;
})(typeof window !== 'undefined' ? window : globalThis);
