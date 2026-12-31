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

/** Utstyr av de gitte typene hvor som helst under en plattform, i ÉN gjennomgang (v1.218.808; før to): objekter med `type: '…'` (Enturs JSON) eller med nøkkelen `…` (NeTEx-lignende). Pakken `installedEquipment…` er ikke en type. Ren. */
function samleUtstyr(node, navn, ut = {}) {
  if (Array.isArray(node)) { for (const x of node) samleUtstyr(x, navn, ut); return ut; }
  if (node && typeof node === 'object') {
    if (navn.includes(node.type)) (ut[node.type] || (ut[node.type] = [])).push(node);
    for (const k in node) { const v = node[k]; if (navn.includes(k) && !/^installedEquipment/i.test(k)) for (const x of liste(v)) (ut[k] || (ut[k] = [])).push(x && typeof x === 'object' ? x : {}); if (v && typeof v === 'object') samleUtstyr(v, navn, ut); }
  }
  return ut;
}
const felt = (o, navn) => val(o && o[navn] != null ? o[navn] : o && o.value && o.value[navn]);
const sant = v => v === true || v === 'true';
const usant = v => v === false || v === 'false';

/** Retningstallet (`compassBearing`): MÅLT (v1.218.804) til å være KJØRERETNINGEN ut av plattformen, ikke retningen plattformen vender. Bare 0–359; ellers null. Ren. */
export function retningAv(quay) {
  const v = val(quay && quay.compassBearing);
  const n = v === '' || v == null || typeof v === 'boolean' ? NaN : Number(v);
  return Number.isFinite(n) && n >= 0 && n < 360 ? n : null;
}
/** Det registeret har oppgitt om én plattform: `{ leskur: null | { lukket: bool|null, sete: bool }, skilt: bool, retning: grader|null }`. Ren. */
export function plattformFaktaAv(quay) {
  const pe = quay && quay.placeEquipments;
  const u = pe ? samleUtstyr(pe, ['ShelterEquipment', 'GeneralSign']) : {};
  const skur = u.ShelterEquipment || [];
  const skilt = (u.GeneralSign || []).some(s => String(felt(s, 'privateCode')).trim() === '512');
  const leskur = skur.length
    ? { lukket: skur.some(s => sant(felt(s, 'enclosed'))) ? true : skur.some(s => usant(felt(s, 'enclosed'))) ? false : null, sete: skur.some(s => Number(felt(s, 'seats')) > 0) }
    : null;
  return { leskur, skilt, retning: retningAv(quay) };
}

/** quayId → fakta, bare for plattformer der registeret har oppgitt noe. Ren. */
export function plattformFaktaFraSvar(sp) {
  const ut = new Map();
  for (const q of plattformerAv(sp)) { const f = plattformFaktaAv(q); if (q.id && (f.leskur || f.skilt || f.retning != null)) ut.set(q.id, f); }
  return ut;
}

const KJØRETØY = { bus: 'bussen', coach: 'bussen', tram: 'trikken', metro: 'T-banen', rail: 'toget', water: 'båten', ferry: 'båten' };
/** «bussen», «trikken» …; «avgangen» når modusen er ukjent. Ren. */
export const kjøretøyOrd = modus => KJØRETØY[modus] || 'avgangen';
const ORD8 = ['nord', 'nordøst', 'øst', 'sørøst', 'sør', 'sørvest', 'vest', 'nordvest'];
/** Kompassord for kjøreretningen (åtte sektorer à 45°). Ren. */
export const retningOrd = g => (Number.isFinite(g) ? ORD8[Math.round(((g % 360) + 360) % 360 / 45) % 8] : null);
/**
 * Kjøreretningen sett fra veien du kommer gående (v1.218.807): `gang` = retningen DU går mot stoppet (grader fra deg til stoppet).
 * Kjører kjøretøyet samme vei som du går → «bort fra deg»; 90° til høyre → «mot høyre»; motsatt → «mot deg»; 270° → «mot venstre». Fire ord, ingen grader. Ren.
 */
export function relativRetning(retning, gang) {
  if (!Number.isFinite(retning) || !Number.isFinite(gang)) return null;
  const d = (((retning - gang) % 360) + 360) % 360;
  return ['bort fra deg', 'mot høyre', 'mot deg', 'mot venstre'][Math.floor(((d + 45) % 360) / 90)];
}
/** Leddene på kjøreretningsraden: `{ tekst, ord, grader, neste, relativ }` eller null uten retningstall. `gang` bare når posisjonen er god og du er > 30 m unna. Ren. */
export function kjøreretning(f, { modus = null, neste = null, gang = null } = {}) {
  if (!f || !Number.isFinite(f.retning)) return null;
  const ord = retningOrd(f.retning);
  return { tekst: kjøretøyOrd(modus) + ' kjører mot ' + ord, ord, grader: f.retning, neste: neste || null, relativ: relativRetning(f.retning, gang) };
}
/** «leskur, åpent, med sitteplass · holdeplasskilt», eller tom streng. Aldri en negativ påstand. Ren. */
export function faktaTekst(f) {
  if (!f) return '';
  const deler = [];
  if (f.leskur) deler.push('leskur' + (f.leskur.lukket === true ? ', lukket' : f.leskur.lukket === false ? ', åpent' : '') + (f.leskur.sete ? ', med sitteplass' : ''));
  if (f.skilt) deler.push('holdeplasskilt');
  return deler.join(' \u00b7 ');
}
