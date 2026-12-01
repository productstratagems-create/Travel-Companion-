/**
 * ORKESTRERING (B1): fra et startpunkt til pakker. Ren: alt nett kommer inn gjennom `kilder`
 *   kilder = { retninger(start, scenario), opplevelser(stopp), steder(område, radiusM), kollektiv(fra,til,ms,n), gå(fra,til), nå() }
 * `forsøk` forklarer presist hvorfor en retning ikke ga pakke.
 */
import { opplevelseGrunnlag } from '../opplevelserScore.js';
import { kombinasjoner, lunsjOmråder } from './sammensetning.js';
import { slåSammenLunsj } from './lunsj.js';
import { planlegg } from './planlegg.js';
import { valider, nøkkeltall } from './valider.js';
import { oppholdFor, erInnendørs } from './opphold.js';

const geo = p => ({ navn: p.navn || p.name, lat: p.lat, lon: p.lon, ...(p.id ? { stopId: p.id } : {}) });

export async function byggPakker(scenario, kilder, { maksPakker = 3, maksRetninger = 3 } = {}) {
  const forsøk = [], pakker = [], start = scenario.start;
  const søkt = kilder.nå ? kilder.nå() : Date.now();
  const rr = await kilder.retninger(start, scenario);
  if (!rr || rr.status === 'feil') { forsøk.push({ utfall: 'ingen_pakke', kode: 'API_FEIL_ETT_BYTTE', tekst: (rr && rr.feil) || 'utforskeren feilet' }); return { start, pakker, forsøk, retninger: 0 }; }
  if (!rr.retninger.length) { forsøk.push({ utfall: 'ingen_pakke', kode: 'TOMT_INGEN_RETNINGER', tekst: 'ett bytte ga ingen steder herfra' }); return { start, pakker, forsøk, retninger: 0 }; }
  for (const r of rr.retninger.slice(0, maksRetninger)) {
    if (pakker.length >= maksPakker) break;
    const ved = new Map(); let feil = 0;
    for (const s of r.punkter) { const o = await kilder.opplevelser(s); ved.set(s.id, o); if (o && o.status === 'feil') feil++; }
    const komb = kombinasjoner(r.punkter, ved, 2);
    if (!komb.length) { forsøk.push({ retning: r.navn, utfall: 'ingen_pakke', kode: feil ? 'API_FEIL_OPPLEVELSESKILDER' : 'TOMT_FÅ_OPPLEVELSER_VED_ULIKE_STOPP', tekst: feil ? `${feil} av ${r.punkter.length} stopp: kildene feilet` : 'under to stopp med opplevelser i denne retningen' }); continue; }
    for (const k of komb) {
      if (pakker.length >= maksPakker) break;
      // Lunsjkandidater fra ALLE søkeområder (A, stopp 1, stopp 2), sammenslått uten duplikater. BEHOVSSTYRT (B2): søket kjøres først når planleggingen
      // når lunsjen (scenario.lunsj.søk = 'behovsstyrt', standard); 'alltid' gir B1-oppførselen (søk før planlegging) og brukes bare til sammenligning.
      const lunsjKilde = async () => {
        const områder = [];
        for (const o of lunsjOmråder(k, scenario)) {
          const st = await kilder.steder(o, scenario.lunsj.radiusM);
          områder.push({ ...o, status: st.status === 'feil' ? 'feil' : st.status === 'tom' ? 'tom' : 'ok', steder: st.steder || [], feil: st.feil });
        }
        return { ...slåSammenLunsj(områder), stederKall: områder.length };
      };
      const pl = await planlegg(scenario, { ...k, lunsj: scenario.lunsj.søk === 'alltid' ? await lunsjKilde() : lunsjKilde }, kilder);
      const kontroll = valider(pl.etapper, { nå: kilder.nå ? kilder.nå() : Date.now(), søkt, senest: scenario.senest, maksGangMin: scenario.maksGangMin, grenser: scenario.grenser, kjede: pl.kjede, retur: pl.retur, avbrutt: pl.avbrutt });
      const M = pl.etapper.find(e => e.id === 'M');
      pakker.push({ id: `${r.navn}-${k.p1.id}-${k.p2.id}`, retning: r.navn, variant: pl.variant,
        tittel: [opplevelseGrunnlag(k.A).etikett, 'lunsj', opplevelseGrunnlag(k.B).etikett].join(' · '),
        opplevelser: [k.A, k.B].map(o => ({ navn: o.navn, grunnlag: opplevelseGrunnlag(o), opphold: oppholdFor(o), innendørs: erInnendørs(o) })),
        måltid: M && M.status === 'ok' ? { navn: M.detalj.navn, åpning: M.åpningstid } : null, stopp: { p1: geo(k.p1), p2: geo(k.p2) },
        lunsj: pl.lunsj, retur: pl.retur, avbrutt: pl.avbrutt,
        etapper: pl.etapper.map(e => ({ ...e, detalj: { ...e.detalj, tp: undefined, polylinje: e.detalj && e.detalj.polylinje ? { punkter: e.detalj.polylinje.length } : undefined } })),
        nøkkeltall: nøkkeltall(pl.etapper), kontroll });
    }
  }
  if (!pakker.length && !forsøk.length) forsøk.push({ utfall: 'ingen_pakke', kode: 'INGEN_KOMBINASJON', tekst: 'ingen retning ga en komplett kombinasjon' });
  return { start, pakker, forsøk, retninger: rr.retninger.length };
}
