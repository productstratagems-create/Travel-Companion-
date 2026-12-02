/** Koder [lat, lon]-punkter som Google-polylinje med presisjon 6 (Valhalla). Kun for tester. */
export function encodePolyline6(pts, precision = 6) {
  const f = 10 ** precision; let pl = 0, po = 0, ut = '';
  const enk = v => { v = v < 0 ? ~(v << 1) : v << 1; let s = ''; while (v >= 0x20) { s += String.fromCharCode((0x20 | (v & 0x1f)) + 63); v >>= 5; } return s + String.fromCharCode(v + 63); };
  for (const [la, lo] of pts) { const a = Math.round(la * f), b = Math.round(lo * f); ut += enk(a - pl) + enk(b - po); pl = a; po = b; }
  return ut;
}
