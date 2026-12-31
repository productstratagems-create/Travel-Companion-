/**
 * LESKUR OG HOLDEPLASSKILT PÅ PLATTFORMEN (v1.218.801). Det stoppestedsregisteret (NSR) har oppgitt om en plattform: leskur (lukket/åpent, med sitteplass)
 * og skilt med kode 512 (N300 «holdeplass buss»). BARE POSITIVT: står det ikke i registeret, sies ingenting — aldri «ingen leskur» (ukjent er ikke nei;
 * leskur er oppgitt på 8 % av plattformene i landet, 42 % i Rogaland, 2 % i Nordland: docs/stoppested-standarder.md). Ren: ingen DOM, intet nett.
 */
const val = x => (x && typeof x === 'object' && 'value' in x ? x.value : x);
const liste = x => (x == null ? [] : Array.isArray(x) ? x : [x]);

/** Plattformene i registerets svar, uansett om de ligger som liste eller som NeTEx `quayRefOrQuay` (hver kan være pakket i `Quay`). Ren. */
export function plattformerAv(sp) {
  const q = sp && sp.quays;
  const rå = Array.isArray(q) ? q : (q && q.quayRefOrQuay) ? liste(q.quayRefOrQuay) : [];
  return rå.map(w => (w && w.Quay) || w).filter(x => x && typeof x === 'object');
}

/** Utstyr hvor som helst under en plattform: objekter med `type: '…'` (Enturs JSON) eller med nøkkelen `…` (NeTEx-lignende). Pakken `installedEquipment…` er ikke en type. Ren. */
function utstyrAv(node, navn, ut = []) {
  if (Array.isArray(node)) { node.forEach(x => utstyrAv(x, navn, ut)); return ut; }
  if (node && typeof node === 'object') {
    if (node.type === navn) ut.push(node);
    for (const [k, v] of Object.entries(node)) { if (k === navn && !/^installedEquipment/i.test(k)) liste(v).forEach(x => ut.push(x && typeof x === 'object' ? x : {})); utstyrAv(v, navn, ut); }
  }
  return ut;
}
const felt = (o, navn) => val(o && o[navn] != null ? o[navn] : o && o.value && o.value[navn]);
const sant = v => v === true || v === 'true';
const usant = v => v === false || v === 'false';

/** Det registeret har oppgitt om én plattform: `{ leskur: null | { lukket: bool|null, sete: bool }, skilt: bool }`. Ren. */
export function plattformFaktaAv(quay) {
  const pe = quay && quay.placeEquipments;
  const skur = pe ? utstyrAv(pe, 'ShelterEquipment') : [];
  const skilt = pe ? utstyrAv(pe, 'GeneralSign').some(s => String(felt(s, 'privateCode')).trim() === '512') : false;
  const leskur = skur.length
    ? { lukket: skur.some(s => sant(felt(s, 'enclosed'))) ? true : skur.some(s => usant(felt(s, 'enclosed'))) ? false : null, sete: skur.some(s => Number(felt(s, 'seats')) > 0) }
    : null;
  return { leskur, skilt };
}

/** quayId → fakta, bare for plattformer der registeret har oppgitt noe. Ren. */
export function plattformFaktaFraSvar(sp) {
  const ut = new Map();
  for (const q of plattformerAv(sp)) { const f = plattformFaktaAv(q); if (q.id && (f.leskur || f.skilt)) ut.set(q.id, f); }
  return ut;
}

/** «leskur, åpent, med sitteplass · holdeplasskilt», eller tom streng. Aldri en negativ påstand. Ren. */
export function faktaTekst(f) {
  if (!f) return '';
  const deler = [];
  if (f.leskur) deler.push('leskur' + (f.leskur.lukket === true ? ', lukket' : f.leskur.lukket === false ? ', åpent' : '') + (f.leskur.sete ? ', med sitteplass' : ''));
  if (f.skilt) deler.push('holdeplasskilt');
  return deler.join(' \u00b7 ');
}
