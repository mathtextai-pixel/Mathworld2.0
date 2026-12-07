// Exact fractions, so 0.1 + 0.2 style rounding never reaches a student.

function gcd(a, b) {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}

export class Q {
  constructor(n, d = 1) {
    if (!Number.isInteger(n) || !Number.isInteger(d) || d === 0) {
      throw new Error(`Bad rational ${n}/${d}`);
    }
    if (d < 0) {
      n = -n;
      d = -d;
    }
    const g = gcd(n, d) || 1;
    this.n = n / g;
    this.d = d / g;
  }

  static of(v) {
    if (v instanceof Q) return v;
    if (typeof v === 'number' && Number.isInteger(v)) return new Q(v);
    const parsed = parseQ(String(v));
    if (!parsed) throw new Error(`Cannot read "${v}" as a number`);
    return parsed;
  }

  add(o) { o = Q.of(o); return new Q(this.n * o.d + o.n * this.d, this.d * o.d); }
  sub(o) { o = Q.of(o); return new Q(this.n * o.d - o.n * this.d, this.d * o.d); }
  mul(o) { o = Q.of(o); return new Q(this.n * o.n, this.d * o.d); }
  div(o) { o = Q.of(o); return new Q(this.n * o.d, this.d * o.n); }
  neg() { return new Q(-this.n, this.d); }
  abs() { return new Q(Math.abs(this.n), this.d); }
  inv() { return new Q(this.d, this.n); }
  eq(o) { o = Q.of(o); return this.n === o.n && this.d === o.d; }
  isZero() { return this.n === 0; }
  isOne() { return this.n === 1 && this.d === 1; }
  isInt() { return this.d === 1; }
  sign() { return Math.sign(this.n); }
  toNumber() { return this.n / this.d; }
}

/** Read what a student typed: -9, −9, 7.5, .5, 15/2, 1 1/2, $40, x = 5. Returns null if unreadable. */
export function parseQ(str) {
  let s = String(str)
    .replace(/[−–—]/g, '-')
    .replace(/[$,]/g, '')
    .trim()
    .replace(/^[a-z]\s*=\s*/i, '')
    .replace(/\s+/g, ' ');
  if (!s) return null;
  let m;
  if ((m = s.match(/^(-?)(\d+) (\d+)\/(\d+)$/))) {
    const [, sg, w, n, d] = m;
    if (+d === 0) return null;
    const q = new Q(+w * +d + +n, +d);
    return sg ? q.neg() : q;
  }
  if ((m = s.match(/^(-?\d+) ?\/ ?(-?\d+)$/))) {
    if (+m[2] === 0) return null;
    return new Q(+m[1], +m[2]);
  }
  if ((m = s.match(/^(-?)(\d*)\.?(\d*)$/)) && (m[2] || m[3])) {
    const frac = m[3].slice(0, 6);
    const q = new Q(parseInt((m[2] || '0') + frac, 10), 10 ** frac.length);
    return m[1] ? q.neg() : q;
  }
  return null;
}

export function isTerminating(q) {
  let d = q.d;
  while (d % 2 === 0) d /= 2;
  while (d % 5 === 0) d /= 5;
  return d === 1;
}

function decimalPlaces(q) {
  let k = 0;
  let p = 1;
  while (p % q.d !== 0) {
    p *= 10;
    k += 1;
    if (k > 3) return null;
  }
  return k;
}

/** A value is "friendly" when it is a whole number or a short decimal. */
export function isFriendly(q) {
  return isTerminating(q) && decimalPlaces(q) !== null && decimalPlaces(q) <= 2;
}

/** Plain text, with a real minus sign. Short decimals stay decimals; everything else is a fraction. */
export function qText(q) {
  const s = q.n < 0 ? '−' : '';
  const n = Math.abs(q.n);
  if (q.d === 1) return s + n;
  if (isTerminating(q)) {
    const k = decimalPlaces(q);
    if (k !== null) return s + (n / q.d).toFixed(k);
  }
  return `${s}${n}/${q.d}`;
}

export function frac(numHTML, denHTML) {
  return `<span class="frac"><span class="num">${numHTML}</span><span class="den">${denHTML}</span></span>`;
}

/** Same as qText, but true fractions are stacked. */
export function qHTML(q) {
  const t = qText(q);
  if (!t.includes('/')) return t;
  return (q.n < 0 ? '−' : '') + frac(Math.abs(q.n), q.d);
}
