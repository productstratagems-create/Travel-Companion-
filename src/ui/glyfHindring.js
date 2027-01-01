/** KJØRETØYGLYFEN UNDER KARTKNAPPENE (v1.218.823). Skjermbilde: den røde glyfen lå under utvid-knappen. Ren: ligger punktet (med glyfens halve størrelse) innenfor en av rektene? */
export function punktIRekter(p, rekter, halv = 14) {
  if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return false;
  return (rekter || []).some(r => r && p.x + halv > r.left && p.x - halv < r.right && p.y + halv > r.top && p.y - halv < r.bottom);
}
