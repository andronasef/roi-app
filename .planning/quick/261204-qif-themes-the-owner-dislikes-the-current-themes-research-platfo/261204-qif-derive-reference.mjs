// Reference implementation of the seed -> scheme derivation for plan 261204-qif (OKLCH, M3 tone table). Verified: 1090 seeds x 2 modes x 25 pairs, 0 failures. Port to app/constants/appearance.ts; the vitest sweep there is the authority. Run: node 261204-qif-derive-reference.mjs
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const parseHsl = (t) => { const [h = 0, s = 0, l = 0] = (t.match(/[\d.]+/g) ?? []).map(Number); return { h, s, l }; };
const formatHsl = ({ h, s, l }) => `${Math.round(h)} ${Math.round(s)}% ${Math.round(l)}%`;

function hslToRgb({ h, s, l }) { // 0..1 gamma-encoded
  s = clamp(s / 100, 0, 1); l = clamp(l / 100, 0, 1);
  const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0), f(8), f(4)];
}
const toLin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGam = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

function rgbToOklch([r, g, b]) {
  [r, g, b] = [r, g, b].map(toLin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { L, C: Math.hypot(A, B), h: (Math.atan2(B, A) * 180) / Math.PI };
}
function oklchToRgb(L, C, h) { // linear, may be out of gamut
  const A = C * Math.cos((h * Math.PI) / 180), B = C * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}
const inGamut = (v) => v.every((x) => x >= -1e-4 && x <= 1 + 1e-4);
function rgbToHsl([r, g, b]) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return { h: 0, s: 0, l: l * 100 };
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s: s * 100, l: l * 100 };
}

// hex rounding identical to widgets hslToHex, for contrast
function hex(t) { return hslToRgb(parseHsl(t)).map((c) => Math.round(clamp(c, 0, 1) * 255)); }
const lum = (t) => { const [r, g, b] = hex(t).map((c) => toLin(c / 255)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const cr = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
export const toHex = (t) => '#' + hex(t).map((c) => c.toString(16).padStart(2, '0')).join('').toUpperCase();

// M3 tone (CIE L*) -> OKLab L (exact for greys)
const toneL = (t) => Math.cbrt(t > 8 ? ((t + 16) / 116) ** 3 : t / 903.3);

function tone(h, c, t) {
  const L = toneL(t);
  let lo = 0, hi = c;
  if (!inGamut(oklchToRgb(L, hi, h))) { for (let i = 0; i < 20; i++) { const mid = (lo + hi) / 2; if (inGamut(oklchToRgb(L, mid, h))) lo = mid; else hi = mid; } hi = lo; }
  const rgb = oklchToRgb(L, hi, h).map((x) => toGam(clamp(x, 0, 1)));
  const hsl = rgbToHsl(rgb);
  if (Math.round(hsl.l) >= 100) return '0 0% 100%'; // hue is meaningless at the ends; keep literals stable
  if (Math.round(hsl.l) <= 0) return '0 0% 0%';
  return formatHsl(hsl);
}
function fit(h, c, t, step, ok) { let v = tone(h, c, t); while (!ok(v) && t + step >= 0 && t + step <= 100) { t += step; v = tone(h, c, t); } return v; }

const ERR = { h: 29, c: 0.19 };
export function deriveScheme(seed, dark) {
  const { L: sl, C: sc, h } = rgbToOklch(hslToRgb(parseHsl(seed)));
  const k = clamp(sc / 0.1, 0, 1);
  const [pc, sec, n, nv] = [0.12 * k, 0.05 * k, 0.012 * k, 0.02 * k];
  const T = dark
    ? { bg: 6, fg: 90, card: 10, pop: 17, muted: 12, mfg: 80, sec: 30, sfg: 90, border: 30, input: 60, pri: 80, pfg: 20, err: 80, efg: 20 }
    : { bg: 98, fg: 10, card: 100, pop: 100, muted: 94, mfg: 30, sec: 90, sfg: 10, border: 80, input: 50, pri: 40, pfg: 100, err: 40, efg: 100 };
  const step = dark ? 1 : -1;
  const v = {
    '--background': tone(h, n, T.bg), '--foreground': tone(h, n, T.fg),
    '--card': tone(h, n, T.card), '--popover': tone(h, n, T.pop),
    '--muted': tone(h, n, T.muted), '--muted-foreground': tone(h, nv, T.mfg),
    '--secondary': tone(h, sec, T.sec), '--secondary-foreground': tone(h, n, T.sfg),
    '--border': tone(h, nv, T.border), '--input': tone(h, nv, T.input),
  };
  const surfaces = [v['--background'], v['--card'], v['--popover'], v['--muted'], v['--secondary']];
  const aa = (min) => (x) => surfaces.every((s) => cr(x, s) >= min);
  const primary = fit(h, pc, T.pri, step, aa(4.5));
  const destructive = fit(ERR.h, ERR.c, T.err, step, aa(4.5));
  const onOf = (bgc, hh, c) => { const a = tone(hh, c, 100), b = tone(hh, c, 20); return cr(a, bgc) >= cr(b, bgc) ? a : b; };
  return {
    ...v, '--card-foreground': v['--foreground'], '--popover-foreground': v['--foreground'],
    '--primary': primary, '--primary-foreground': onOf(primary, h, pc), '--accent': primary, '--ring': primary,
    '--accent-foreground': onOf(primary, h, pc),
    '--destructive': destructive, '--destructive-foreground': onOf(destructive, ERR.h, ERR.c),
  };
}
export const PAIRS = [
  ['--foreground', '--background', 7], ['--foreground', '--card', 7], ['--foreground', '--popover', 7], ['--foreground', '--muted', 7],
  ['--secondary-foreground', '--secondary', 4.5],
  ['--muted-foreground', '--background', 4.5], ['--muted-foreground', '--card', 4.5], ['--muted-foreground', '--popover', 4.5], ['--muted-foreground', '--muted', 4.5],
  ['--primary', '--background', 4.5], ['--primary', '--card', 4.5], ['--primary', '--popover', 4.5], ['--primary', '--muted', 4.5], ['--primary', '--secondary', 4.5],
  ['--primary-foreground', '--primary', 4.5], ['--accent-foreground', '--accent', 4.5],
  ['--destructive', '--background', 4.5], ['--destructive', '--card', 4.5], ['--destructive', '--popover', 4.5], ['--destructive', '--muted', 4.5],
  ['--destructive-foreground', '--destructive', 4.5],
  ['--input', '--background', 3], ['--input', '--card', 3], ['--input', '--popover', 3], ['--input', '--muted', 3],
];
export const SEEDS = { default: '30 72% 61%', blue: '217 70% 45%', green: '152 55% 32%', rose: '340 65% 45%', purple: '265 50% 48%' };

if (process.argv[1].endsWith('derive-reference.mjs')) {
  // sweep
  const seeds = [];
  for (let h = 0; h < 360; h += 15) for (const s of [0, 10, 30, 60, 100]) for (const l of [0, 3, 15, 35, 50, 65, 85, 97, 100]) seeds.push(`${h} ${s}% ${l}%`);
  seeds.push('60 100% 50%', '0 0% 0%', '0 0% 3%', '0 0% 100%', '120 100% 50%', '240 100% 50%', '180 100% 50%', '300 100% 50%', '55 100% 45%', '200 60% 45%');
  let fails = [], worst = {};
  for (const sd of seeds) for (const dark of [false, true]) {
    const v = deriveScheme(sd, dark);
    for (const [a, b, min] of PAIRS) { const r = cr(v[a], v[b]); worst[a + '/' + b] = Math.min(worst[a + '/' + b] ?? 99, r); if (r < min) fails.push(`${sd} ${dark ? 'dark' : 'light'} ${a} on ${b} ${r.toFixed(2)} < ${min}`); }
  }
  console.log('seeds', seeds.length, 'fails', fails.length); fails.slice(0, 15).forEach((f) => console.log(f));
  console.log('worst ratios:'); for (const [k, r] of Object.entries(worst)) console.log('  ', k, r.toFixed(2));
}
