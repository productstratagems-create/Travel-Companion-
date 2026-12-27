/**
 * SJEKK REISEN FREM I TID — panelet (v1.218.496) under en reise i Lagret. DOM + nett; reglene bor i src/reiseSjekk.js (ren).
 * Hent-funksjonen er injiserbar (`hent`), så panelet kan prøves uten Entur.
 */
import { el } from './pakkerDom.js';
import { clk, varighetTekst, gåOmTekstLinje } from '../ui/fmt.js';
import { reiseKrav, grenser, vurderReiser, kjedeSøk, vurderKjede, reiseflytTekst, søkeTidspunkt, førsteMulige, gåOmMin } from '../reiseSjekk.js';
import { nesteGjentak, gjentakTekst as gjTekst } from '../api/gjentak.js';
import { planReiseFraTrip, settReiseType, reiseType, reiseGjentak, loadPlan, reiser } from '../api/plan.js';
import { gjentakTekst, FORHÅNDSVALG, UKE, UKEDAG_BOKSTAV, UKEDAG_KORT } from '../api/gjentak.js';
import { fetchTripFra, fetchTripMedLinjer } from '../api/entur.js';
import { kombiKall } from '../reiseTil.js';

const VALG = [['nå', 'nå'], ['neste', 'neste hverdag'], ['imorgen', 'i morgen'], ['lør', 'lørdag'], ['søn', 'søndag']];
const stedSpek = p => (p && p.id) || (p && Number.isFinite(p.lat) && Number.isFinite(p.lon) ? { lat: p.lat, lon: p.lon } : null);

/** Standard henting: samme linjer først (hvitliste), ellers alle reiser mellom stedene. 'feil' ved nettfeil eller manglende sted. */
export async function hentStandard(krav, atMs) {
  const fra = stedSpek(krav.fra), til = stedSpek(krav.til);
  if (!fra || !til) return 'feil';
  try {
    let tps = krav.linjeIder ? await fetchTripMedLinjer(fra, til, atMs, 6, krav.linjeIder) : [];
    if (!Array.isArray(tps) || !tps.length) tps = await fetchTripFra(fra, til, atMs, 6);
    return Array.isArray(tps) ? tps : 'feil';
  } catch { return 'feil'; }
}

/** Standard henting for ÉN etappe (v1.218.497): mellom etappens egne steder, bare på etappens egen linje. Kaster ved nettfeil. */
export async function hentEtappeStandard(krav, i, atMs) {
  const e = krav.linjer[i], fra = stedSpek(e.fraSted), til = stedSpek(e.tilSted);
  if (!fra || !til || !e.id) throw new Error('mangler sted eller linje');
  const tps = await fetchTripMedLinjer(fra, til, atMs, 6, [e.id]);
  if (!Array.isArray(tps)) throw new Error('feil svar');
  return tps.map(tp => ((tp && tp.legs) || []).find(l => l && l.mode && l.mode !== 'foot')).filter(Boolean);
}
const kjedeMulig = krav => krav.linjer.every(e => e.id && stedSpek(e.fraSted) && stedSpek(e.tilSted));

/**
 * @param doc, rot  elementet panelet fylles i
 * @param legs      reisens planetapper
 * @param o         { lukk() (viser Lukk-knapp; Esc lukker også), nå(), hentEtappe(i, atMs), hent(krav, atMs) (helreisesøk, bare reserve), åpne(tp), lagret(), del(tekst) } — alt valgfritt (standard: appens egne)
 */
export function monterSjekkPanel(doc, rot, legs, o = {}) {
  const nå = o.nå || (() => Date.now());
  const krav = reiseKrav(legs);
  rot.textContent = '';
  if (!krav) return;
  const g = grenser(krav);
  const gen = legs.length > 0 && legs.every(l => l.generisk);   // generisk reise: ingen plan — aktualiser som enkeltreise (v1.218.503)
  let valg = o.autoSøk && !gen ? 'nå' : 'neste', egen = null, retning = 'avgang';   // retning: tidspunktet er avgang eller ønsket ankomst
  const chips = el(doc, 'div', { class: 'sjekk-valg', role: 'group', 'aria-label': 'Når' });
  const felt = el(doc, 'input', { type: 'datetime-local', class: 'sjekk-egen', 'aria-label': 'Egen dato og tid' });
  const svar = el(doc, 'div', { class: 'sjekk-svar', 'aria-live': 'polite' });
  const tegnChips = () => { chips.textContent = ''; VALG.forEach(([id, tekst]) => { const b = el(doc, 'button', { type: 'button', class: 'sjekk-chip' + (valg === id ? ' valgt' : ''), 'aria-pressed': String(valg === id), 'data-valg': id, text: tekst }); b.addEventListener('click', () => { valg = id; egen = null; felt.value = ''; tegnChips(); }); chips.append(b); }); };
  felt.addEventListener('change', () => { const ms = Date.parse(felt.value); if (Number.isFinite(ms)) { egen = ms; valg = 'egen'; tegnChips(); } });
  tegnChips();
  const retn = el(doc, 'div', { class: 'sjekk-retning', role: 'group', 'aria-label': 'Tidspunktet gjelder' });
  const tegnRetn = () => { retn.textContent = ''; [['avgang', 'Avgang'], ['ankomst', 'Ankomst innen']].forEach(([id, t]) => { const b = el(doc, 'button', { type: 'button', class: 'sjekk-chip' + (retning === id ? ' valgt' : ''), 'aria-pressed': String(retning === id), 'data-retning': id, text: t }); b.addEventListener('click', () => { retning = id; tegnRetn(); }); retn.append(b); }); };
  tegnRetn();
  const søk = el(doc, 'button', { type: 'button', class: 'sjekk-søk', text: 'Søk' });
  søk.addEventListener('click', async () => {
    const ank = retning === 'ankomst';
    const tid = søkeTidspunkt(egen ? { ms: egen } : valg, nå(), ank ? krav.ankomstMs : krav.avreiseMs);   // tid = ønsket avgang, eller ønsket ankomst
    const gg = ank ? { ...g, senestAnkMs: tid } : g;
    // Ankomst innen: søk fra tidligst mulig start (ønsket ankomst − reisetid − slakk − litt) og velg startene nærmest ønsket tid.
    const fraMs = ank ? tid - (gg.maksReisetidMin + 20) * 60000 : tid;
    svar.textContent = ''; svar.append(el(doc, 'p', { class: 'sjekk-melding', text: 'Sjekker reisen ' + new Date(tid).toLocaleDateString('nb-NO', { weekday: 'long', day: 'numeric', month: 'long' }) + ' kl. ' + clk(tid) + ' …' }));
    // Kjedesøk (etappe for etappe) når hver etappe har linje og steder; ellers helreisesøk (reserve), alltid under vernet i vurderReiser.
    let v, grunnlag;
    const helreise = o.hent && !o.hentEtappe;
    if (!helreise && (o.hentEtappe || kjedeMulig(krav))) {
      const hentE = o.hentEtappe ? (i, t) => o.hentEtappe(i, t, krav) : (i, t) => hentEtappeStandard(krav, i, t);
      v = vurderKjede(await kjedeSøk(hentE, krav, gg, Math.max(fraMs, nå()), { sist: ank }), krav, gg);
      grunnlag = 'Sjekket hver etappe for seg: ' + krav.linjer.map(e => e.kode).join(', ') + ' · ' + new Date(tid).toLocaleDateString('nb-NO', { weekday: 'long', day: 'numeric', month: 'long' }) + (ank ? ' · ankomst senest kl. ' : ' fra kl. ') + clk(tid) + ' · etter rutetid.';
    } else {
      v = vurderReiser(await (o.hent || hentStandard)(krav, fraMs), krav, gg);
      grunnlag = 'Sjekket hele strekningen i ett søk (etappene kunne ikke sjekkes hver for seg).';
    }
    visSvar(v, tid, grunnlag, gg);
  });
  const reiseKort = (r, tid, tittel) => {
    const boks = el(doc, 'div', { class: 'sjekk-reise' }, el(doc, 'strong', { text: tittel }),
      el(doc, 'ol', { class: 'sjekk-etapper' }, r.etapper.map((e, i) => el(doc, 'li', { text: `${(e.modus === 'metro' ? 'T' : '') + e.kode}: ${e.fra} ${clk(e.avgMs)} → ${e.til} ${clk(e.ankMs)}${i < r.marginer.length ? ' · bytte ' + varighetTekst(r.marginer[i]) : ''}` }))),
      el(doc, 'p', { class: 'sjekk-fakta', text: `Ankomst ${clk(r.ankMs)} · reisetid ${varighetTekst(r.reisetidMin)} (originalen ${varighetTekst(krav.reisetidMin)})${r.sammeLinjer ? '' : ' · annen rute enn originalen'}` }));
    return boks;
  };
  const visSvar = (v, tid, grunnlag, gg = g) => {
    svar.textContent = '';
    const fot = () => { if (grunnlag) svar.append(el(doc, 'p', { class: 'sjekk-fakta sjekk-grunnlag', text: grunnlag })); };
    if (v.status === 'kunne-ikke') { svar.append(el(doc, 'p', { class: 'sjekk-melding sjekk-ukjent', role: 'status', text: 'Kunne ikke sjekke nå (ingen svar fra reisesøket). Prøv igjen.' })); return; }
    if (v.status === 'annen-rute') {
      const a = v.annen;
      svar.append(el(doc, 'p', { class: 'sjekk-melding sjekk-nei', role: 'status', text: `Fant bare en annen reise (${a.etapper.length} av ${krav.linjer.length} etapper) — ikke din reise med bytter. Den er ikke vurdert som «går».` }), reiseKort(a, tid, 'Det som ble funnet'));
      fot(); return;
    }
    if (v.status === 'brudd') {
      const b = v.brudd[0], e = krav.linjer[b.etappe];
      svar.append(el(doc, 'p', { class: 'sjekk-melding sjekk-nei', role: 'status', text: `Reisen går ikke hele veien: etappe ${b.etappe + 1} (${e.kode} ${e.fra} → ${e.til}) har ingen avgang som rekkes etter forrige etappe.` }),
        el(doc, 'ol', { class: 'sjekk-etapper' }, krav.linjer.map((x, i) => el(doc, 'li', { class: i < b.etappe ? 'sjekk-ok' : (i === b.etappe ? 'sjekk-brudd' : 'sjekk-ukjent'), text: `${i < b.etappe ? '✔' : (i === b.etappe ? '✘' : '–')} ${x.kode}: ${x.fra} → ${x.til}${i < b.etappe ? ' ' + clk(Date.parse(b.ok[i].expectedStartTime || b.ok[i].aimedStartTime)) : ''}` }))));
      fot(); return;
    }
    if (v.status === 'ingen-reise') { svar.append(el(doc, 'p', { class: 'sjekk-melding', role: 'status', text: 'Ingen reise funnet den dagen og tiden. Ruteplanen er kanskje ikke publisert så langt frem — prøv en nærmere dag.' })); fot(); return; }
    if (v.status === 'ikke-rimelig') {
      const n = v.nærmeste;
      svar.append(el(doc, 'p', { class: 'sjekk-melding sjekk-nei', role: 'status', text: 'Det finnes reiser, men ikke med rimelige overganger.' }), reiseKort(n, tid, 'Nærmeste forslag'), el(doc, 'ul', { class: 'sjekk-feil' }, n.feil.map(f => el(doc, 'li', { text: f }))));
      fot(); return;
    }
    const b = v.beste;
    const dok = () => reiseflytTekst({ krav, grenser: gg, valgt: b, sjekketMs: nå(), dagMs: b.avgMs });
    const kn = (tekst, fn, klasse = '') => { const x = el(doc, 'button', { type: 'button', class: 'sjekk-knapp ' + klasse, text: tekst }); x.addEventListener('click', () => fn(x)); return x; };
    svar.append(el(doc, 'p', { class: 'sjekk-melding sjekk-ja', role: 'status', text: 'Reisen går — ' + b.marginer.length + (b.marginer.length === 1 ? ' bytte' : ' bytter') + ', marginer ' + b.marginer.join(' og ') + ' min, etter rutetid.' }), reiseKort(b, tid, 'Reisen'));
    svar.append(el(doc, 'div', { class: 'sjekk-handlinger' },
      kn('Åpne', () => { const k = kombiKall({ tp: b.tp }); if (k) (o.åpne ? o.åpne(b.tp) : (typeof window !== 'undefined' && window.tap && window.tap(k))); }),
      kn('Lagre som planlagt reise', x => { const id = planReiseFraTrip(b.tp); x.textContent = id ? (gen ? 'Lagret som enkeltreise ✓' : 'Lagret i Lagret ✓') : 'Allerede i planen'; x.disabled = true; if (id) { if (!gen) tegnGjenta(id); if (o.lagret) o.lagret(id); } }, 'sjekk-primær'),
      ...(gen ? [] : [kn('Lagre som generisk reise', x => { const id = planReiseFraTrip(b.tp, undefined, { generisk: true }); x.textContent = id ? 'Lagret i Dine reiser ✓' : 'Ligger allerede i Dine reiser'; x.disabled = true; if (id && o.lagret) o.lagret(id); })]),
      kn('Del reiseflyt', async x => { const t = dok(); try { if (o.del) o.del(t); else if (typeof navigator !== 'undefined' && navigator.share) await navigator.share({ title: 'Reiseflyt', text: t }); else if (navigator.clipboard) await navigator.clipboard.writeText(t); x.textContent = 'Delt ✓'; } catch { x.textContent = 'Kunne ikke dele'; } }),
      kn('Kopier', async x => { try { await navigator.clipboard.writeText(dok()); x.textContent = 'Kopiert ✓'; } catch { x.textContent = 'Kunne ikke kopiere'; } })));
    if (v.alternativer && v.alternativer.length) svar.append(el(doc, 'p', { class: 'sjekk-fakta', text: 'Flere som går: ' + v.alternativer.map(a => clk(a.avgMs) + '→' + clk(a.ankMs)).join(' · ') }));
    fot();
  };
  // Gjenta: reisen som mal på valgte ukedager (samme forhåndsvalg og ukedagsknapper som etappe-gjentakelsen i Lagret).
  const gjentaBoks = el(doc, 'div', { class: 'sjekk-gjenta' });
  const tegnGjenta = reiseId => {
    gjentaBoks.textContent = '';
    if (!reiseId) return;
    const hent = () => { const g = reiser(loadPlan()).find(r => r.id === reiseId); return g || null; };
    const g0 = hent(); if (!g0) return;
    const type = reiseType(g0.legs), valgt = new Set(reiseGjentak(g0.legs) || []);
    const sett = (t, d) => { settReiseType(reiseId, t, d); if (o.endret) o.endret(); tegnGjenta(reiseId); };
    const lagre = () => sett(valgt.size ? 'gjentak' : 'enkelt', [...valgt]);
    const typeChip = (id, tekst) => { const b = el(doc, 'button', { type: 'button', class: 'sjekk-chip' + (type === id ? ' valgt' : ''), 'aria-pressed': String(type === id), 'data-type': id, text: tekst }); b.addEventListener('click', () => { if (id === 'generisk') sett('generisk'); else if (type !== 'gjentak') sett('gjentak', FORHÅNDSVALG.hverdager); }); return b; };
    gjentaBoks.append(
      el(doc, 'div', { class: 'sjekk-valg', role: 'group', 'aria-label': 'Reisetype' }, typeChip('generisk', 'Generisk'), typeChip('gjentak', 'Gjentas')),
      el(doc, 'p', { class: 'sjekk-fakta', text: type === 'generisk' ? 'Generisk: ligger klar uten tid. Aktualiser den som enkeltreise ovenfor når du skal reise, eller velg Gjentas for å sette den på ukedager.'
        : valgt.size ? '↻ Gjentas ' + gjentakTekst([...valgt]) + ' — samme klokkeslett. Velg Generisk for å ta den av timeplanen.' : 'Enkeltreise (én dag). Velg Gjentas for faste dager, eller Generisk for en reise uten plan.' }));
    if (type === 'generisk') return;
    gjentaBoks.append(
      el(doc, 'div', { class: 'sjekk-valg', role: 'group', 'aria-label': 'Forhåndsvalg' }, Object.keys(FORHÅNDSVALG).map(n => { const b = el(doc, 'button', { type: 'button', class: 'sjekk-chip' + (valgt.size && gjentakTekst([...valgt]) === n ? ' valgt' : ''), text: n, 'data-forh': n }); b.addEventListener('click', () => { valgt.clear(); FORHÅNDSVALG[n].forEach(d => valgt.add(d)); lagre(); }); return b; })),
      el(doc, 'div', { class: 'sjekk-valg', role: 'group', 'aria-label': 'Ukedager' }, UKE.map(d => { const b = el(doc, 'button', { type: 'button', class: 'sjekk-chip sjekk-dag' + (valgt.has(d) ? ' valgt' : ''), 'aria-pressed': String(valgt.has(d)), 'aria-label': UKEDAG_KORT[d], text: UKEDAG_BOKSTAV[d], 'data-dag': String(d) }); b.addEventListener('click', () => { if (valgt.has(d)) valgt.delete(d); else valgt.add(d); lagre(); }); return b; })),
      ...(valgt.size ? [(() => { const b = el(doc, 'button', { type: 'button', class: 'sjekk-knapp', text: 'Slå av gjentakelse', 'data-av': '1' }); b.addEventListener('click', () => { valgt.clear(); lagre(); }); return b; })()] : []));
  };
  tegnGjenta(legs[0] && legs[0].reise && loadPlan().some(l => l.reise === legs[0].reise) ? legs[0].reise : null);
  const lukkKn = el(doc, 'button', { type: 'button', class: 'sjekk-lukk', 'aria-label': 'Lukk', text: '✕' });
  const lukk = () => { if (o.lukk) o.lukk(); else { rot.textContent = ''; } };
  lukkKn.addEventListener('click', lukk);
  const panel = el(doc, 'div', { class: 'sjekk-panel', role: 'region', 'aria-label': 'Sjekk reisen', tabindex: '-1' });
  panel.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); lukk(); } });
  panel.append(
    el(doc, 'div', { class: 'sjekk-topp' }, el(doc, 'strong', { class: 'sjekk-tittel', text: `${krav.fra.name} → ${krav.til.name}` }), lukkKn),
    el(doc, 'p', { class: 'sjekk-ingress', text: gen ? `Generisk reise — ingen fast plan. Velg når du vil reise, så sjekkes ${krav.bytter} bytter og tider, og du kan lagre den som en enkeltreise. Bytte minst ${g.minBytteMin} min, høyst ${g.maksVentMin} min venting, reisetid høyst ${g.maksReisetidMin} min.` : `Går ${krav.fra.name} → ${krav.til.name} med ${krav.bytter} bytter også en annen dag? Bytte minst ${g.minBytteMin} min, høyst ${g.maksVentMin} min venting, reisetid høyst ${g.maksReisetidMin} min.` }),
    retn, chips, el(doc, 'label', { class: 'sjekk-egen-label' }, 'eller velg dato og tid selv: ', felt), søk, svar, gjentaBoks);
  rot.append(panel);
  if (o.autoSøk && !gen) søk.click();
}


/**
 * HURTIGSVAR (v1.218.510): ett trykk på en reise i «Dine reiser» → første mulige reise nå, som ett kompakt kort (ikke hele panelet).
 * `o`: { nå(), gangMin(krav) → min|null, posGrå() → bool, hentEtappe(i, atMs, krav), lukk(), åpnePanel(), åpne(tp), lagret(id) }
 * Samme kjedesøk og samme vurdering som sjekk-panelet (én definisjon); «Flere/endre tid…» åpner hele panelet.
 */
export async function monterHurtig(doc, rot, legs, o = {}) {
  const nå = (o.nå || (() => Date.now()))(), krav = reiseKrav(legs);
  rot.textContent = '';
  if (!krav) return;
  const g = grenser(krav), gen = legs.length > 0 && legs.every(l => l.generisk);
  const fm = førsteMulige({ nå, gangMin: o.gangMin ? o.gangMin(krav) : null, gråPos: o.posGrå ? o.posGrå() : false });
  const lukk = () => { if (o.lukk) o.lukk(); else rot.textContent = ''; };
  const kort = el(doc, 'div', { class: 'sjekk-panel sjekk-hurtig', role: 'region', 'aria-label': 'Første mulige reise', tabindex: '-1' });
  kort.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); lukk(); } });
  const lukkKn = el(doc, 'button', { type: 'button', class: 'sjekk-lukk', 'aria-label': 'Lukk', text: '✕' }); lukkKn.addEventListener('click', lukk);
  const svar = el(doc, 'div', { class: 'sjekk-svar', 'aria-live': 'polite' }, el(doc, 'p', { class: 'sjekk-melding', text: 'Finner første mulige reise …' }));
  kort.append(el(doc, 'div', { class: 'sjekk-topp' }, el(doc, 'strong', { class: 'sjekk-tittel', text: `${krav.fra.name} → ${krav.til.name}` }), lukkKn), svar);
  rot.append(kort);
  const flere = () => el(doc, 'button', { type: 'button', class: 'sjekk-knapp sjekk-flere', text: 'Flere / endre tid …' });
  const knapp = (tekst, fn, klasse = '') => { const b = el(doc, 'button', { type: 'button', class: 'sjekk-knapp ' + klasse, text: tekst }); b.addEventListener('click', () => fn(b)); return b; };
  const flereKn = () => { const b = flere(); b.addEventListener('click', () => { if (o.åpnePanel) o.åpnePanel(); }); return b; };
  const hentE = o.hentEtappe ? (i, t) => o.hentEtappe(i, t, krav) : (i, t) => hentEtappeStandard(krav, i, t);
  const v = kjedeSøk(hentE, krav, g, fm.startMs).then(r => vurderKjede(r, krav, g));
  const res = await v;
  svar.textContent = '';
  const merk = fm.usikker ? 'Posisjonen eller gangtiden er usikker — tidene regnes fra nå, ikke fra når du rekker frem.' : null;
  const planlagt = (() => { const l0 = legs[0]; const gj = l0 && l0.gjentak && nesteGjentak(l0, nå); return gj ? 'Planlagt: ' + gjTekst(l0.gjentak.dager) + ' · neste ' + new Date(gj.dep).toLocaleDateString('nb-NO', { weekday: 'short' }) + ' ' + clk(gj.dep) : null; })();
  const bunn = () => { if (merk) svar.append(el(doc, 'p', { class: 'sjekk-fakta', text: merk })); if (planlagt) svar.append(el(doc, 'p', { class: 'sjekk-fakta', text: planlagt })); };
  if (res.status === 'går' || res.status === 'ikke-rimelig') {
    const r = res.status === 'går' ? res.beste : res.nærmeste, rimelig = res.status === 'går';
    const gåOm = gåOmMin({ avgMs: r.avgMs, nå, gangMin: fm.gangMin });
    svar.append(el(doc, 'p', { class: 'sjekk-melding ' + (rimelig ? 'sjekk-ja' : 'sjekk-nei'), role: 'status', text: (rimelig ? 'Første mulige: ' : 'Nærmeste forslag (ikke helt rimelig): ') + clk(r.avgMs) + ' → framme ' + clk(r.ankMs) + (gåOm != null ? ' · ' + gåOmTekstLinje(gåOm) : '') }),
      el(doc, 'ol', { class: 'sjekk-etapper' }, r.etapper.map((e, i) => el(doc, 'li', { text: `${(e.modus === 'metro' ? 'T' : '') + e.kode}: ${e.fra} ${clk(e.avgMs)} → ${e.til} ${clk(e.ankMs)}${i < r.marginer.length ? ' · bytte ' + varighetTekst(r.marginer[i]) : ''}` }))));
    if (!rimelig) svar.append(el(doc, 'ul', { class: 'sjekk-feil' }, r.feil.map(f => el(doc, 'li', { text: f }))));
    const handl = el(doc, 'div', { class: 'sjekk-handlinger' }, knapp('Åpne', () => { const k = kombiKall({ tp: r.tp }); if (k) (o.åpne ? o.åpne(r.tp) : (typeof window !== 'undefined' && window.tap && window.tap(k))); }));
    if (gen && rimelig) handl.append(knapp('Lagre som planlagt reise', b => { const id = planReiseFraTrip(r.tp); b.textContent = id ? 'Lagret som enkeltreise ✓' : 'Allerede i planen'; b.disabled = true; if (id && o.lagret) o.lagret(id); }, 'sjekk-primær'));
    handl.append(flereKn()); svar.append(handl);
  } else {
    const tekst = res.status === 'kunne-ikke' ? 'Kunne ikke sjekke nå (ingen svar fra reisesøket).' : res.status === 'brudd' ? 'Reisen går ikke hele veien akkurat nå: en etappe har ingen avgang som rekkes.' : 'Ingen reise funnet nå (ruteplanen er kanskje ikke publisert, eller linjene går ikke i dette tidsrommet).';
    svar.append(el(doc, 'p', { class: 'sjekk-melding sjekk-ukjent', role: 'status', text: tekst }), el(doc, 'div', { class: 'sjekk-handlinger' }, flereKn()));
  }
  bunn();
  if (kort.focus) kort.focus({ preventScroll: true });
}
