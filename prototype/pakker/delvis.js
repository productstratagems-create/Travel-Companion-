/**
 * DELVIS VISNING OG PROVENIENS (C1 stoppunkt 2). Ren; importerer bare ./visningsmodell.js (stoppunkt 1, uendret).
 *
 * Hver verdi på skjermen har ett proveniensmerke:
 *   registrert  — felt som står i B4-opptaket (nr, tidMs, kall, ord, retning, pakkens innhold, `første`, sluttresultatet)
 *   beregnet    — ren funksjon av registrerte felt («N pakker så langt», gruppetellinger, «Søket pågår» = avspillingen har ikke nådd opptakets sluttresultat)
 *   konstruert  — faktisk utdata fra søkPakker over deterministiske fixture-kilder (aldri presentert som opptak)
 *
 * FORBUDT (testet): dekningsøyeblikk, tilstand eller «gjenstår»-tall for opptakene mellom hendelsene (de ble ikke registrert); hendelser som ikke står i opptaket; interpolert tid; prosent.
 */
import { visSøk, visPakke, rund, klokke, oversiktFra, oversiktTekst } from './visningsmodell.js';

export const PROVENIENS = Object.freeze(['registrert', 'beregnet', 'konstruert']);
export const PROVENIENS_FORKLARING = Object.freeze({
  registrert: 'Stod i det registrerte B4-opptaket.',
  beregnet: 'Beregnet av prototypen fra registrerte felt — ikke selv registrert.',
  konstruert: 'Utdata fra en deterministisk testkjøring (ikke et opptak av et ekte søk).',
});
const sek = ms => (ms / 1000).toFixed(1).replace('.', ',');
const flertall = (n, en, flere) => (n === 1 ? en : flere);
const GRUPPEPAKKE = { bekreftet: 'bekreftet gjennomførbar', usikre: 'mulig, men usikker', ikkeVurdertFerdig: 'ikke vurdert ferdig', avviste: 'går ikke' };

/** Søkemodell-skall for visSøk fra et lagret sluttresultat/event-modell. */
export const tilModell = (scenario, skall) => ({ ...skall, pakker: skall.pakkeIder.map(id => scenario.pakker[id]) });
export const stempel = (visning, proveniens) => ({ ...visning, proveniens });

/** Startsteget (før første hendelse): ingenting er registrert ennå. */
export function visStart(scenario) {
  const p = scenario.kilde === 'konstruert' ? 'konstruert' : 'beregnet';
  return { delvis: true, startet: false, pågår: true, pakker: [], grupper: { bekreftet: [], usikre: [], ikkeVurdertFerdig: [], avviste: [] }, gruppeOverskrifter: gruppeOverskrifter({ bekreftet: [], usikre: [], ikkeVurdertFerdig: [], avviste: [] }),
    oversikt: oversiktFra({ bekreftet: 0, usikre: 0, ikkeVurdertFerdig: 0, avviste: 0 }), tilstand: { status: 'Søket pågår', overskrift: 'Søket er i gang', tekst: 'Ingenting er funnet ennå.' }, omfang: { linjer: ['Ingen kombinasjoner er vurdert ennå.'], årsaker: [], merknader: [], stoppårsak: null, uttømt: false },
    status: { tekst: 'Søket pågår', proveniens: 'beregnet', begrunnelse: 'Avspillingen har ikke nådd noen registrert hendelse.' }, proveniens: { tilstand: p, omfang: p, grupper: p }, tall: tallFor([], null) };
}

export function gruppeOverskrifter(g) {
  const O = { bekreftet: 'Bekreftet gjennomførbare', usikre: 'Mulige, men usikre', ikkeVurdertFerdig: 'Kunne ikke vurderes ferdig', avviste: 'Går ikke' };
  return Object.fromEntries(Object.keys(O).map(k => [k, `${O[k]} (${g[k].length})`]));
}
export function tallFor(pakkerVisning, hendelse) {
  const g = { bekreftet: 0, usikre: 0, ikkeVurdertFerdig: 0, avviste: 0 }; for (const p of pakkerVisning) g[p.gruppe]++;
  return { n: pakkerVisning.length, ...g, ferdig: false, stoppetAv: null, tidMs: hendelse ? hendelse.tidMs : null, kall: hendelse ? hendelse.kall : null };
}

/**
 * Mellomtilstand for et OPPTAK: bare det som kan sies uten å dikte. `hendelse` = opptakets fremdriftspost (registrert); `pakkerHittil` = opptakets første N pakker (registrert).
 */
export function visDelvis(hendelse, pakkerHittil, { førsteNr = null } = {}) {
  const pakker = pakkerHittil.map(visPakke), grupper = { bekreftet: [], usikre: [], ikkeVurdertFerdig: [], avviste: [] }; for (const p of pakker) grupper[p.gruppe].push(p);
  const n = pakker.length, g = Object.fromEntries(Object.keys(grupper).map(k => [k, grupper[k].length]));
  const tekst = [];
  if (g.bekreftet) tekst.push(`${g.bekreftet} ${flertall(g.bekreftet, 'er', 'er')} bekreftet gjennomførbar${g.bekreftet === 1 ? '' : 'e'}.`);
  if (g.usikre) tekst.push(`${g.usikre} ${flertall(g.usikre, 'er', 'er')} mulige, men usikre.`);
  if (g.ikkeVurdertFerdig) tekst.push(`${g.ikkeVurdertFerdig} kunne ikke vurderes ferdig. Hva som mangler står under hvert forslag.`);
  if (g.avviste) tekst.push(`${g.avviste} går ikke.`);
  return { delvis: true, startet: true, pågår: true, pakker, grupper, oversikt: oversiktFra(g), gruppeOverskrifter: gruppeOverskrifter(grupper),
    tilstand: { status: 'Søket pågår', overskrift: `${n} ${flertall(n, 'pakke', 'pakker')} funnet så langt`, tekst: ['Søket pågår. Dette er ikke et ferdig resultat.', ...tekst].join(' ') },
    omfang: { linjer: [`${n} ${flertall(n, 'kombinasjon', 'kombinasjoner')} er vurdert så langt.`, `Etter ${sek(hendelse.tidMs)} s og ${hendelse.kall} oppslag mot datakildene.`,
      'Fullt søkeomfang (stoppesteder og kombinasjoner som gjenstår) ble ikke registrert underveis i opptaket. Det vises først når søket er ferdig.'], årsaker: [], merknader: [], stoppårsak: null, uttømt: false },
    status: { tekst: 'Søket pågår', proveniens: 'beregnet', begrunnelse: 'Avspillingen har ikke nådd opptakets sluttresultat.' },
    proveniens: { tilstand: 'beregnet', omfang: 'beregnet', grupper: 'beregnet', tidOgKall: 'registrert' },
    tall: { ...tallFor(pakker, hendelse), førsteGjennomførbareNr: førsteNr } };
}

/** Hendelseslogg (ett punkt pr. registrert/konstruert hendelse til og med steg `i`). Tid = opptakets (registrert) eller simulert (konstruert). Ingen oppdiktede hendelser. */
export function loggFor(scenario, i) {
  const ut = [], kons = scenario.kilde === 'konstruert';
  if (i < 0) return ut;
  if (scenario.visning === 'sluttresultat') return [{ tid: null, tekst: 'Sluttresultat fra opptaket (ingen hendelsesforløp registrert).', proveniens: 'registrert' }];
  for (let k = 0; k <= i; k++) {
    const h = scenario.hendelser[k];
    if (kons) {
      const m = h.modell;
      ut.push({ tid: m.tidMs, tidMerke: 'simulert', proveniens: 'konstruert', tekst: h.type === 'retninger' ? 'Retningssøket er ferdig; alle kombinasjoner er identifisert.' : h.type === 'ferdig' ? (m.stoppetAv ? 'Søket stoppet av en grense.' : 'Søket er ferdig.') : `Pakke ${h.nr} ferdig vurdert${h.nr && m.førsteGjennomførbar && m.førsteGjennomførbar.nr === h.nr ? ' — første gjennomførbare' : ''}.` });
    } else if (h.type === 'pakke') {
      ut.push({ tid: h.tidMs, tidMerke: 'registrert', proveniens: 'registrert', tekst: `Pakke ${h.nr} (${h.retning}) ferdig vurdert${h.førsteGjennomførbar ? ' — første gjennomførbare' : ''}.` });
    } else ut.push({ tid: h.tidMs, tidMerke: 'registrert', proveniens: 'registrert', tekst: h.stoppetAv ? 'Søket stoppet av en grense.' : 'Søket er ferdig.' });
  }
  return ut;
}
export const loggTid = l => (l.tid == null ? '' : `${sek(l.tid)} s${l.tidMerke === 'simulert' ? ' (simulert)' : ''}`);

/** Visning for steg i (−1 = før første hendelse). Én kilde til sannhet for DOM, tester og rapport. */
export function visSteg(scenario, i) {
  const kons = scenario.kilde === 'konstruert', s = visSteg_(scenario, i);
  return { ...s, simulert: kons };
}
function visSteg_(scenario, i) {
  const kons = scenario.kilde === 'konstruert';
  if (i < 0) return { visning: visStart(scenario), logg: [], ferdig: false, hendelse: null };
  if (scenario.visning === 'sluttresultat') { const v = visSøk(tilModell(scenario, scenario.slutt)); return { visning: stempel(v, { tilstand: 'registrert', omfang: 'registrert', grupper: 'registrert' }), logg: loggFor(scenario, 0), ferdig: true, hendelse: null }; }
  const h = scenario.hendelser[i], siste = i === scenario.hendelser.length - 1;
  if (kons) { const v = visSøk(tilModell(scenario, h.modell)); return { visning: stempel({ ...v, startet: true, delvis: false }, { tilstand: 'konstruert', omfang: 'konstruert', grupper: 'konstruert' }), logg: loggFor(scenario, i), ferdig: h.type === 'ferdig', hendelse: h }; }
  if (siste) { const v = visSøk(tilModell(scenario, scenario.slutt)); return { visning: stempel({ ...v, startet: true, delvis: false }, { tilstand: 'registrert', omfang: 'registrert', grupper: 'registrert' }), logg: loggFor(scenario, i), ferdig: true, hendelse: h }; }
  const hittil = scenario.hendelser.slice(0, i + 1).filter(x => x.type === 'pakke'), første = scenario.hendelser.find(x => x.type === 'pakke' && x.førsteGjennomførbar);
  return { visning: visDelvis(h, hittil.map(x => scenario.pakker[x.pakkeId]), { førsteNr: første ? første.nr : null }), logg: loggFor(scenario, i), ferdig: false, hendelse: h };
}

/** Milepæl for skjermleser: bare noen få, korte meldinger (aldri hele listen). `tall` kommer fra visning.tall/derivert. */
export function skjermleserTall(steg) {
  const v = steg.visning;
  if (v.tall) return { n: v.tall.n, bekreftet: v.tall.bekreftet, oversikt: v.oversikt, ferdig: false, stoppetAv: null, tidMs: v.tall.tidMs, simulert: !!steg.simulert };
  const g = v.grupper; return { n: v.pakker.length, bekreftet: g.bekreftet.length, oversikt: v.oversikt, ferdig: steg.ferdig, stoppetAv: steg.ferdig ? (v.omfang.stoppårsak ? 'grense' : null) : null, tidMs: steg.hendelse ? (steg.hendelse.tidMs ?? (steg.hendelse.modell && steg.hendelse.modell.tidMs)) : null, simulert: !!steg.simulert };
}
export function statusForSkjermleser(forrige, neste) {
  if (!neste) return null;
  const tid = neste.tidMs != null ? ` etter ${sek(neste.tidMs)} sekunder${neste.simulert ? ' (simulert tid)' : ''}` : '';
  // Samme oversikt som overskriften og gruppene (oversiktTekst): «8 pakker vurdert: …», aldri et delmengdetall uten navn.
  const oversikt = neste.oversikt ? oversiktTekst(neste.oversikt) : `${neste.n} pakker funnet, ${neste.bekreftet} bekreftet gjennomførbare.`;
  if (neste.ferdig && !(forrige && forrige.ferdig)) return neste.stoppetAv ? `Søket stoppet${tid}. ${oversikt} Ikke alt er undersøkt.` : `Søket er ferdig${tid}. ${oversikt} Ikke alt er nødvendigvis undersøkt.`;
  if (neste.n >= 1 && (!forrige || forrige.n === 0)) return neste.bekreftet ? `Første pakke funnet${tid}, og den er bekreftet gjennomførbar.` : `Første pakke funnet${tid}. Den er ikke bekreftet gjennomførbar.`;
  if (neste.bekreftet >= 1 && (!forrige || forrige.bekreftet === 0)) return `Første bekreftet gjennomførbare pakke funnet${tid}.`;
  return null;
}
export { rund, klokke };
