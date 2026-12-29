/**
 * ALLE ANBEFALTE REISER PÅ KARTET (v1.218.773): med «alle» retninger i Fokus står ett kort per retning; kartet tegner like mange reiser, ikke bare den første.
 * Ren: ingen DOM/kart. `råFor` gir {call,k,as} for et kort, `ro` legger ro (per retning) på den, `nøkkel` identifiserer en reise (stopp@minutt).
 * Den første (primære) reisen eies av den vanlige banen i auto.js (Av-linja, fase, ankomstknappen); her kommer bare de ANDRE, uten dubletter.
 * @returns {{id:string, k:{stoppId,ms}, call:object|null, as:object|null}[]}
 */
export function ekstraReiserForKart({ kort = [], primærNøkkel = '-', råFor, ro, nøkkel, rydd = () => {} }) {
  const sett = new Set([primærNøkkel]), ut = [], ider = [];
  for (const k of kort) {
    const id = k.id || '?'; ider.push(id);
    const v = ro(id, råFor(k.a));
    if (!v || !v.k || !v.k.stoppId) continue;
    const n = nøkkel(v.k);
    if (sett.has(n)) continue;   // samme avgang som en annen (f.eks. primær): tegnes én gang
    sett.add(n); ut.push({ id, k: v.k, call: v.call || null, as: v.as || null });
  }
  rydd(ider);
  return ut;
}
