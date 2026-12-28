/**
 * PLANLEGGING FRAMOVER I TID (B1). Kilder injiseres: `kilder.kollektiv(fra,til,ms,n)` og `kilder.gå(fra,til)` er de eneste som kan røre nettverk
 * (live: tripGQL + enturFetch og fetchWalkRoute). Hver etappe får `status` (ok|tom|feil|ukjent); feiler eller mangler et ledd, stopper kjeden der, og
 * etappene som ikke kunne beregnes finnes ikke (de gjettes aldri).
 *
 * LUNSJ: kandidatene fra alle søkeområder kontrolleres i rekkefølge (luftlinje bestemmer BARE rekkefølgen), og hver kontrolleres mot FAKTISKE gangruter,
 * maks gangtid og åpningstid gjennom hele måltidet, ved forventet ankomst i kjeden. To kjedevarianter:
 *   V1: A → lunsj → stopp 1 → reise → stopp 2 → B   (lunsj funnet rundt A eller stopp 1)
 *   V3: A → stopp 1 → reise → stopp 2 → lunsj → B   (lunsj funnet rundt stopp 2: «reise til lunsjsted»)
 * REALISMEGRENSER: sjekkes underveis for å spare kall (avbryter ved bekreftet overskridelse); selve bruddet avgjøres av valideringen.
 */
import { canCatch } from '../reiseberegning.js';
import { SPEED_MPN } from '../walkSpeed.js';
import { MIN, kjedeFor } from './konstanter.js';
import { mønsterTider } from './monster.js';
import { velgRetur } from './retur.js';
import { åpningVedMåltid } from './apning.js';
import { kontrollrekkefølge } from './lunsj.js';
import { kjøkkenVedStopp, KJØKKEN_MISLIKT } from './lunsjVurdering.js';
import { oppholdFor, erInnendørs } from './opphold.js';
import { vurderGrenser } from './grenser.js';

const geo = p => ({ navn: p.navn || p.name, lat: p.lat, lon: p.lon, ...(p.id ? { stopId: p.id } : {}) });
/** Det kandidaten allerede bærer fra stedskildene (OSM): nettside, telefon, adresse — bare det som finnes. Brukes til å la brukeren slå opp åpningstiden. */
const yesTag = v => v === 'yes' || v === 'limited' || v === 'designated' || v === true;
/** Hva kandidaten vet om stedet utover åpningstiden: type, kjøkken og egenskaper. Bare det som finnes (aldri null/tomt). */
const profilFra = L => { const p = {}; if (typeof L.type === 'string' && L.type.trim()) p.type = L.type.trim(); if (typeof L.cuisine === 'string' && L.cuisine.trim()) p.kjøkken = L.cuisine.trim(); if (yesTag(L.wheelchair)) p.rullestol = true; if (L.toilets === true) p.toalett = true; if (L.outdoor === true) p.uteservering = true; if (L.takeaway === true) p.takeaway = true; if (typeof L.lunch === 'boolean') p.lunsj = L.lunch; if (typeof L.kitchenHours === 'string' && L.kitchenHours.trim()) p.kjøkkentid = L.kitchenHours.trim(); if (Number.isFinite(L.capacity)) p.kapasitet = L.capacity; if (typeof L.reservation === 'boolean') p.reservasjon = L.reservation; if (typeof L.menuUrl === 'string' && L.menuUrl.trim()) p.menyUrl = L.menuUrl.trim(); if (typeof L.sjekket === 'string') p.sjekket = L.sjekket; if (typeof L.indoorSeating === 'boolean') p.innesitting = L.indoorSeating; return Object.keys(p).length ? { profil: p } : {}; };
const kontaktFra = L => { const k = {}; for (const [a, b] of [['website', 'nettside'], ['phone', 'telefon'], ['address', 'adresse']]) if (typeof L[a] === 'string' && L[a].trim()) k[b] = L[a].trim(); return Object.keys(k).length ? { kontakt: k } : {}; };
const kodeÅpning = (å, ending) => (å.status === 'ukjent' ? (å.årsak === 'MANGLER' ? 'ÅPNINGSTID_UKJENT_' : 'ÅPNINGSTID_IKKE_TOLKBAR_') + ending : undefined);

export async function planlegg(scenario, valg, kilder) {
  const tempo = SPEED_MPN[scenario.gangtempo] || SPEED_MPN.middels, buf = scenario.gangbufferMin, maksGang = scenario.maksGangMin, måltidMin = scenario.måltidMin;
  const etapper = [], gåCache = new Map(), kolCache = new Map();
  let klar = scenario.tidligst, stopp = false, avbrutt = null, retur = null, variant = 'V1';
  // BEHOVSSTYRT LUNSJSØK (B2): `valg.lunsj` kan være en async funksjon; den kalles først når kjeden har nådd lunsjen uten å ha blitt avbrutt.
  let lunsj = { kandidater: [], telling: [], feilOmråder: [] };
  const logg = { søkt: false, stederKall: 0, kandidater: 0, kontrollert: 0, forsøk: [], valgt: null, ingen: null, kandidatTelling: [], feilOmråder: [] };
  const { p1, p2, p3, A, B, C } = valg, n = scenario.antallOpplevelser ?? 2, medLunsj = scenario.måltid !== 'ingen', pSist = n === 1 ? p1 : n === 2 ? p2 : p3;
  const push = e => { etapper.push(e); return e; };
  const nøk = p => `${(+p.lat).toFixed(5)},${(+p.lon).toFixed(5)}`;

  /** Faktisk gangrute (cachet). `min` regnes av lengden og scenarioets tempo; luftlinje brukes aldri her. */
  async function rute(fra, til) {
    const k = nøk(fra) + '>' + nøk(til);
    if (!gåCache.has(k)) gåCache.set(k, Promise.resolve(kilder.gå(fra, til)).catch(() => null));
    const r = await gåCache.get(k);
    if (!r || r.status !== 'ok' || !Number.isFinite(r.m)) return { ok: false, årsak: (r && r.årsak) || null };
    return { ok: true, m: r.m, min: Math.max(1, Math.ceil(r.m / tempo)), polylinje: r.polylinje || null, kilde: r.kilde || 'valhalla' };
  }
  const kol = (fra, til, ms, n) => {
    const k = `${fra.id || nøk(fra)}>${til.id || nøk(til)}|${ms}|${n}`;
    if (!kolCache.has(k)) kolCache.set(k, Promise.resolve(kilder.kollektiv(fra, til, ms, n)).catch(e => ({ status: 'feil', feil: String((e && e.message) || e) })));
    return kolCache.get(k);
  };
  const sjekkGrenser = () => {
    if (stopp) return;
    const b = vurderGrenser(etapper, scenario.grenser).brudd[0];
    if (b) { stopp = true; avbrutt = { kode: 'AVBRUTT_' + b.kode.replace('BRUDD_', ''), etappe: b.etappe, grense: b.grense }; return; }
    // En gangetappe over maks gangtid er alt et bekreftet brudd (valideringen sier det): ikke bruk flere kall på resten.
    const g = etapper[etapper.length - 1];
    if (g && g.type === 'gå' && g.status === 'ok' && g.detalj.gangMin > maksGang) { stopp = true; avbrutt = { kode: 'AVBRUTT_MAKS_GANGTID', etappe: g.id }; }
  };

  /** Stopp→stopp/hjemmefra-etappe (ikke retur). Bygger etappen uten å legge den til. */
  async function byggKol(id, fra, til, krav) {
    const res = await kol(fra, til, krav.søkMs, 3);
    const base = { id, type: 'kollektiv', fra: geo(fra), til: geo(til), kilde: 'entur' };
    if (!res || res.status === 'feil') return { ...base, start: krav.søkMs, slutt: null, status: 'feil', detalj: { kode: 'API_FEIL_ENTUR', feil: (res && res.feil) || 'ukjent feil' } };
    const alle = (res.mønstre || []).map(tp => ({ tp, t: mønsterTider(tp) })).filter(x => x.t && x.t.kollektiv);
    // tripGQL søker litt BAKOVER i tid (lookback): bare avganger som faktisk rekkes teller.
    const egnet = alle.filter(x => (krav.minStart == null || x.t.start >= krav.minStart) && (krav.minAvgang == null || canCatch(x.t.avgang, buf, krav.minAvgang)));
    if (!alle.length) return { ...base, start: krav.søkMs, slutt: null, status: 'tom', detalj: { kode: 'TOMT_RESULTAT_ENTUR', tekst: 'Entur svarte uten kollektivreise i søket — ikke bevis på at reisen er umulig', mønstreFunnet: 0 } };
    if (!egnet.length) return { ...base, start: krav.søkMs, slutt: null, status: 'tom', detalj: { kode: 'TOMT_INGEN_AVGANG_ETTER_KLAR_TID', tekst: `${alle.length} reise(r) i svaret, ingen som rekkes fra klar tid — ikke bevis på at ingen rekkes`, mønstreFunnet: alle.length, egnet: 0 } };
    const v = egnet.slice().sort((a, b) => a.t.avgang - b.t.avgang)[0];
    const fraStopp = krav.minAvgang != null;
    return { ...base, start: fraStopp ? krav.minAvgang : v.t.start, slutt: v.t.slutt, status: 'ok', sanntid: v.t.sanntid,
      detalj: { avgang: v.t.avgang, ankomst: v.t.slutt, klarMs: krav.minAvgang ?? null, bufferMin: fraStopp ? buf : null, ventMin: fraStopp ? Math.max(0, Math.round((v.t.avgang - krav.minAvgang) / MIN)) : 0,
        linjer: v.t.linjer, bytter: v.t.bytter, mønstreFunnet: alle.length, egnet: egnet.length, tp: v.tp } };
  }
  const leggKol = async (id, fra, til, krav) => { if (stopp) return null; const e = push(await byggKol(id, fra, til, krav)); if (e.status === 'ok') klar = e.slutt; else stopp = true; sjekkGrenser(); return e; };

  async function gå(id, fra, til) {
    if (stopp) return null;
    const r = await rute(fra, til), base = { id, type: 'gå', fra: geo(fra), til: geo(til), kilde: r.ok ? r.kilde : 'valhalla' };
    if (!r.ok) { stopp = true; return push({ ...base, start: klar, slutt: null, status: 'ukjent', detalj: { kode: 'GANGRUTE_MANGLER', ...(r.årsak ? { årsak: r.årsak } : {}), tekst: 'ingen gangrute fra Valhalla (feil og «ingen rute» kan ikke skilles) — ikke bevis på at stedet ikke kan nås til fots' } }); }
    const e = push({ ...base, start: klar, slutt: (klar += r.min * MIN), status: 'ok', detalj: { gangM: Math.round(r.m), gangMin: r.min, tempoMpMin: tempo, polylinje: r.polylinje, ...(r.kilde === 'valhalla-radius' ? { tilNærmesteSti: true } : {}) } });
    sjekkGrenser(); return e;
  }
  function opphold(id, o, sted) {
    if (stopp) return null;
    const ant = oppholdFor(o), inne = erInnendørs(o);
    const e = push({ id, type: 'opphold', fra: geo(sted), til: geo(sted), kilde: 'plan', start: klar, slutt: klar + ant.min * MIN, status: 'ok', detalj: { opphold: { min: ant.min, type: ant.type, kilde: ant.kilde }, navn: o.navn },
      åpningstid: inne ? { status: 'ukjent', årsak: 'MANGLER', kode: 'ÅPNINGSTID_UKJENT_OPPLEVELSE', label: 'åpningstid ukjent (ingen åpningstid i opplevelsesdataene)' } : { status: 'ikke-krevd', label: 'utendørs: åpningstid ikke relevant' } });
    klar = e.slutt; sjekkGrenser(); return e;
  }
  function måltid(L, åpning, ankomst) {
    const e = push({ id: 'M', type: 'måltid', fra: geo(L), til: geo(L), kilde: 'plan', start: ankomst, slutt: ankomst + måltidMin * MIN, status: 'ok',
      detalj: { opphold: { min: måltidMin, type: 'måltid', kilde: 'scenarioantakelse' }, navn: L.name, ...(L.osmId ? { osmId: L.osmId } : {}), ...kontaktFra(L), ...profilFra(L) }, åpningstid: { ...åpning, ...(kodeÅpning(åpning, 'MÅLTID') ? { kode: kodeÅpning(åpning, 'MÅLTID') } : {}) } });
    klar = e.slutt; sjekkGrenser(); return e;
  }

  // ── E1, G1, O1 ──
  await leggKol('E1', scenario.start, p1, { søkMs: klar, minStart: scenario.tidligst });
  await gå('G1', p1, A);
  opphold('O1', A, A);

  // ── Lunsj: kandidatene fra alle søkeområder, kontrollert mot faktiske ruter, gangtid, åpningstid og kjeden ──
  let valgtL = null;
  if (!stopp && medLunsj) {
    lunsj = (typeof valg.lunsj === 'function' ? await valg.lunsj() : valg.lunsj) || lunsj;
    logg.søkt = true; logg.stederKall = lunsj.stederKall ?? (lunsj.telling || []).length; logg.kandidatTelling = lunsj.telling || []; logg.feilOmråder = lunsj.feilOmråder || [];
    const kand = kontrollrekkefølge(lunsj.kandidater || []);
    // DEKNING MÅLT, IKKE ANTATT (v1.218.744): bare tall per felt, ingen navn, koordinater eller historikk.
    { const F = { åpningstid: 'rawHours', kjøkkentid: 'kitchenHours', lunsj: 'lunch', uteservering: 'outdoor', kapasitet: 'capacity', reservasjon: 'reservation', meny: 'menuUrl' }, d = { kandidater: kand.length, felt: {}, medNyttSignal: 0 };
      for (const [n, f] of Object.entries(F)) d.felt[n] = kand.filter(k => k.sted[f] != null && k.sted[f] !== '').length;
      d.medNyttSignal = kand.filter(k => ['kitchenHours', 'lunch', 'reservation', 'menuUrl', 'capacity'].some(f => k.sted[f] != null && k.sted[f] !== '')).length; logg.dekning = d; }
    logg.kandidater = kand.length;
    const arrP1ForV3 = async () => { const g = await rute(A, p1); if (!g.ok) return { feil: 'GANGRUTE_MANGLER_A_STOPP1' }; if (g.min > maksGang) return { feil: 'GANG_FOR_LANG_A_STOPP1', min: g.min };
      const arr = klar + g.min * MIN, e2 = await byggKol('E2', p1, p2, { søkMs: arr + buf * MIN, minAvgang: arr }); return e2.status === 'ok' ? { g, arr, e2 } : { feil: 'V3_E2_' + e2.status.toUpperCase(), e2 }; };
    let v3, fallback = null, funnet = null, manglerRute = 0;
    const forkast = (k, v, grunn, ekstra = {}) => { logg.forsøk.push({ nr: logg.kontrollert, navn: k.sted.name, områder: k.områder.map(o => o.type), variant: v, utfall: 'forkastet', grunn, ...ekstra }); };
    for (const k of kand) {
      if (funnet) break;
      if (logg.kontrollert >= scenario.lunsj.maksKontroll) { logg.forsøk.push({ nr: null, navn: k.sted.name, områder: k.områder.map(o => o.type), utfall: 'ikke_kontrollert', grunn: 'MAKS_KONTROLL_NÅDD', åpningstidKjent: !!k.rawHours }); continue; }
      logg.kontrollert++;
      const typer = new Set(k.områder.map(o => o.type)), L = k.sted, varianter = [];
      if (typer.has('opplevelse') || typer.has('holdeplass1')) varianter.push('V1');
      if (typer.has('holdeplass2') && n >= 2) varianter.push('V3');
      for (const v of varianter) {
        let ank, r1, r2, g3;
        if (v === 'V1') {
          r1 = await rute(A, L);
          if (!r1.ok) { manglerRute++; forkast(k, v, 'GANGRUTE_MANGLER', { etappe: 'A→lunsj' }); continue; }
          if (r1.min > maksGang) { forkast(k, v, 'GANG_FOR_LANG', { gåMin: r1.min, etappe: 'A→lunsj' }); continue; }
          ank = klar + r1.min * MIN;
        } else {
          if (v3 === undefined) v3 = await arrP1ForV3();
          if (v3.feil) { forkast(k, v, v3.feil, v3.min ? { gåMin: v3.min } : {}); continue; }
          r1 = await rute(p2, L);
          if (!r1.ok) { manglerRute++; forkast(k, v, 'GANGRUTE_MANGLER', { etappe: 'stopp2→lunsj' }); continue; }
          if (r1.min > maksGang) { forkast(k, v, 'GANG_FOR_LANG', { gåMin: r1.min, etappe: 'stopp2→lunsj' }); continue; }
          ank = v3.e2.slutt + r1.min * MIN;
        }
        const åpning = åpningVedMåltid(k.rawHours, ank, måltidMin);
        if (åpning.status === 'stengt' || åpning.status === 'stenger-for-tidlig') { forkast(k, v, åpning.status === 'stengt' ? 'STENGT_VED_ANKOMST' : 'STENGER_FØR_MÅLTID_FERDIG', { gåMin: r1.min, åpning: åpning.label }); continue; }
        const kjk = kjøkkenVedStopp(L, ank, måltidMin);   // kjøkkenet mot HELE måltidet (v1.218.744): dokumentert stengt/for tidlig/åpner etter ⇒ forkastet; ukjent er nøytralt
        if (KJØKKEN_MISLIKT.has(kjk.status)) { forkast(k, v, { stengt: 'KJØKKEN_STENGT_VED_ANKOMST', stenger_for_tidlig: 'KJØKKEN_STENGER_FØR_MÅLTID_FERDIG', åpner_etter_ankomst: 'KJØKKEN_ÅPNER_ETTER_ANKOMST' }[kjk.status], { gåMin: r1.min }); continue; }
        g3 = v === 'V1' ? await rute(L, p1) : await rute(L, B);
        if (!g3.ok) { manglerRute++; forkast(k, v, 'GANGRUTE_MANGLER', { etappe: v === 'V1' ? 'lunsj→stopp1' : 'lunsj→B' }); continue; }
        if (g3.min > maksGang) { forkast(k, v, 'GANG_FOR_LANG', { gåMin: g3.min, etappe: v === 'V1' ? 'lunsj→stopp1' : 'lunsj→B' }); continue; }
        const aks = { kandidat: k, variant: v, åpning, gåInnMin: r1.min, gåUtMin: g3.min };
        logg.forsøk.push({ nr: logg.kontrollert, navn: L.name, områder: [...typer], variant: v, utfall: åpning.status === 'åpen' ? 'akseptert_åpen' : 'akseptert_åpningstid_ukjent', gåMin: r1.min, åpning: åpning.label });
        if (åpning.status === 'åpen') { funnet = aks; break; }
        if (!fallback) fallback = aks;
      }
    }
    valgtL = funnet || fallback;
    if (valgtL) {
      variant = valgtL.variant;
      logg.valgt = { navn: valgtL.kandidat.sted.name, variant, områder: valgtL.kandidat.områder, kilder: valgtL.kandidat.kilder, åpning: valgtL.åpning.status, rawHours: valgtL.kandidat.rawHours || null, gåInnMin: valgtL.gåInnMin, gåUtMin: valgtL.gåUtMin };
    } else {
      stopp = true;
      const feil = (logg.feilOmråder || []).length > 0;
      const kode = feil ? 'API_FEIL_STEDSSØK' : !kand.length ? 'TOMT_INGEN_LUNSJSTEDER' : manglerRute && !logg.forsøk.some(f => f.grunn === 'STENGT_VED_ANKOMST' || f.grunn === 'GANG_FOR_LANG') ? 'GANGRUTE_MANGLER_LUNSJ' : 'TOMT_INGEN_LUNSJ_SOM_PASSER';
      logg.ingen = { kode, kandidater: kand.length, feilOmråder: logg.feilOmråder };
      push({ id: 'M', type: 'måltid', fra: geo(A), til: geo(A), kilde: 'places', start: klar, slutt: null, status: feil ? 'feil' : kode === 'GANGRUTE_MANGLER_LUNSJ' ? 'ukjent' : 'tom',
        detalj: { kode, tekst: `${kand.length} kandidat(er) fra ${logg.kandidatTelling.length} søkeområde(r); ${logg.forsøk.length} kontrollert/forkastet — ikke bevis på at ingen lunsj finnes` } });
    }
  }

  // ── Resten av kjeden ── (gangetappene nummereres fortløpende, som i kjedeFor)
  if ((valgtL || !medLunsj) && !stopp) {
    const L = valgtL ? valgtL.kandidat.sted : null; let gn = 2; const G = (fra, til) => gå('G' + gn++, fra, til), hopp = id => (id === 'E2' ? leggKol('E2', p1, p2, { søkMs: klar + buf * MIN, minAvgang: klar }) : leggKol('E4', p2, p3, { søkMs: klar + buf * MIN, minAvgang: klar }));
    if (n === 1) {
      if (L) { await G(A, L); if (!stopp) måltid(L, valgtL.åpning, klar); await G(L, p1); } else await G(A, p1);
    } else if (L && variant === 'V1') {
      await G(A, L); if (!stopp) måltid(L, valgtL.åpning, klar);
      await G(L, p1); await hopp('E2'); await G(p2, B); opphold('O2', B, B); await G(B, p2);
    } else if (L) {
      await G(A, p1); await hopp('E2');
      await G(p2, L); if (!stopp) måltid(L, valgtL.åpning, klar);
      await G(L, B); opphold('O2', B, B); await G(B, p2);
    } else { await G(A, p1); await hopp('E2'); await G(p2, B); opphold('O2', B, B); await G(B, p2); }
    if (n === 3) { await hopp('E4'); await G(p3, C); opphold('O3', C, C); await G(C, p3); }
  }
  // ── Retur: flere søkevinduer, faktisk ankomst mot seneste hjemkomst ──
  const kjede = kjedeFor({ antall: n, lunsj: medLunsj, variant }), sisteGå = kjede[kjede.length - 2];
  if (!stopp && etapper.some(e => e.id === sisteGå && e.status === 'ok')) {
    const r = await velgRetur({ fra: pSist, til: scenario.start, klarMs: klar, bufferMin: buf, senestMs: scenario.senest, kollektiv: kol, vinduerMin: scenario.retur.vinduerMin, antall: scenario.retur.antallPerSøk });
    retur = r.provenanse;
    const base = { id: 'E3', type: 'kollektiv', retur: true, fra: geo(pSist), til: geo(scenario.start), kilde: 'entur' };
    if (r.status === 'ok') {
      const t = r.valgt.t;
      push({ ...base, start: klar, slutt: t.slutt, status: 'ok', sanntid: t.sanntid, detalj: { avgang: t.avgang, ankomst: t.slutt, klarMs: klar, bufferMin: buf, ventMin: Math.max(0, Math.round((t.avgang - klar) / MIN)), linjer: t.linjer, bytter: t.bytter, innenforRamme: r.valgt.innenforRamme, returFraVindu: retur.valgt && retur.valgt.fraSøkVinduMin, tp: r.valgt.tp } });
      klar = t.slutt;
    } else push({ ...base, start: klar, slutt: null, status: r.status, detalj: { kode: r.kode, ...(r.feil ? { feil: r.feil } : { tekst: 'ikke bevis på at ingen retur finnes' }) } });
  }
  return { etapper, kjede, variant, lunsj: logg, retur, avbrutt };
}
