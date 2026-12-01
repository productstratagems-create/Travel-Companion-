/**
 * C1 INTEGRASJONSTRACER (B4 → C1). Kobler FAKTISKE hendelser fra søkPakker, via oppdaterSøkemodell, til den godkjente tekst-/presentasjonsmodellen (visSøk),
 * og kontrollerer modellens kontrakt ved HVERT steg. Ingen UI, ingen endring i src/ eller prototype/, ingen nye kilder; deterministiske kilder (offline).
 * Dette er testinfrastruktur (tests/c1/tracer/), ikke produktkode: prototype/ importerer fortsatt ikke src/.
 * Hva tracer IKKE viser: ekte Entur/Valhalla/Overpass, ytelse på enhet, DOM-visning av levende hendelser, brukerforståelse.
 */
import { søkPakker } from '../../../src/pakker/pakke.js';
import { oppdaterSøkemodell, validerSøkemodell } from '../../../src/pakker/resultatmodell.js';
import { visSøk, alleTekster } from '../../../prototype/pakker/visningsmodell.js';

export const KJØRT = '2026-12-05T07:00:00.000Z';
const RÅ_KODER = /UFULLSTENDIG|UTTØMT|GRENSE_|BUDSJETT_|SØK_PÅGÅR|KILDE_FEILET|MÅL_NÅDD|[A-ZÆØÅ]{3,}_[A-ZÆØÅ_]{2,}|\bnull\b|undefined|NaN|\[object/;

/** Konsumerer søkPakker og returnerer ett steg pr. FAKTISK hendelse: { type, modell, visning, brudd[] }. */
export async function sporSøk(sc, kilder, { kjørt = KJØRT, tilHendelse } = {}) {
  const steg = []; let m = null, forrige = null;
  for await (const h of søkPakker(sc, kilder)) {
    m = oppdaterSøkemodell(m, h, { scenario: sc, kjørt }); const v = visSøk(m);
    const brudd = kontrollerSteg(m, v, h, forrige); steg.push({ nr: steg.length, type: h.type, modell: m, visning: v, brudd }); forrige = { m, v, h };
    if (tilHendelse) tilHendelse(steg.at(-1));
  }
  return steg;
}

/** Kontrakten som skal gjelde etter HVER hendelse. Returnerer en liste med brudd (tom = OK). */
export function kontrollerSteg(m, v, h, forrige) {
  const b = [], o = v.oversikt, g = v.grupper, pågår = m.pågår === true;
  const v1 = validerSøkemodell(m); if (!v1.ok) b.push('søkemodellen validerer ikke: ' + (v1.feil || []).slice(0, 2).join('; '));
  // én definisjon av tallene
  const gl = { bekreftet: g.bekreftet.length, usikre: g.usikre.length, ikkeVurdertFerdig: g.ikkeVurdertFerdig.length, avviste: g.avviste.length };
  if (Object.keys(gl).some(k => o[k] !== gl[k])) b.push('oversikt ≠ gruppene');
  if (o.totalt !== m.pakker.length || o.totalt !== gl.bekreftet + gl.usikre + gl.ikkeVurdertFerdig + gl.avviste) b.push('totalt ≠ antall pakker');
  for (const k of Object.keys(gl)) if (!new RegExp(`\\(${gl[k]}\\)$`).test(v.gruppeOverskrifter[k])) b.push('gruppeoverskrift ' + k + ' ≠ gruppetall');
  const lov = new Set(Object.values(o).map(String));
  for (const n of ((v.tilstand.overskrift + ' ' + v.tilstand.tekst).match(/\d+/g) || [])) if (!lov.has(n)) b.push('tall i tilstandsteksten som ikke er et oversiktstall: ' + n);
  // «ennå», status og stoppårsak
  if (!pågår && /ennå/i.test(v.tilstand.overskrift + ' ' + v.tilstand.tekst)) b.push('«ennå» i et søk som ikke pågår');
  const forventetStatus = pågår ? 'Søket pågår' : v.omfang.stoppårsak ? /^Søket stoppet av /: /^Søket er ferdig$/;
  if (typeof forventetStatus === 'string' ? v.tilstand.status !== forventetStatus : !forventetStatus.test(v.tilstand.status)) b.push('søkestatus stemmer ikke med pågår/stoppet/ferdig: ' + v.tilstand.status);
  if (!pågår && m.stoppetAv && !v.omfang.stoppårsak && ['GRENSE_KALL', 'GRENSE_TID', 'GRENSE_KANDIDATER'].includes(m.stoppetAv)) b.push('stoppet av grense, men stoppårsaken står ikke i omfanget');
  // språk
  const t = alleTekster(v).join(' ¦ ');
  if (/%|prosent|dekningsgrad/i.test(t)) b.push('prosent/dekningsgrad i teksten');
  if (/alle (mulige )?muligheter|ingen muligheter|fullstendig søk/i.test(t)) b.push('«alle/ingen muligheter» i teksten');
  if (/uttømt/i.test(t) && v.omfang.uttømt !== true && m.dekning.status !== 'UTTØMT') b.push('«uttømt» uten uttømt dekning');
  if (RÅ_KODER.test(t)) b.push('intern kode i teksten');
  if (pågår && m.pakker.length === 0 && /ingen gjennomførbare pakker/i.test(v.tilstand.overskrift)) b.push('«ingen funnet» mens søket pågår');
  // kategorikontrakt (årsaksklassen avgjør)
  m.pakker.forEach((p, i) => { const vp = v.pakker[i], k = kl => new Set(p.status.årsaker.filter(a => a.klasse === kl && a.kode !== 'KJEDE_UFULLSTENDIG').map(a => a.kode)).size > 0;
    if ((vp.kildefeil.length > 0) !== k('feil') || (vp.mangler.length > 0) !== k('tomt') || (vp.usikkert.length > 0) !== k('ukjent')) b.push(`kategori ≠ årsaksklasse (pakke ${i + 1})`);
    if (vp.ikkeVurdertForklaring && (vp.usikkert.length || vp.mangler.length || vp.kildefeil.length || vp.ikkeBeregnetTekst)) b.push('reserveforklaring ved siden av annen forklaring'); });
  // monotoni og stabilitet fra forrige hendelse
  if (forrige) {
    if (forrige.m.pågår === false) b.push('hendelse etter at søket var ferdig');
    if (m.pakker.length < forrige.m.pakker.length) b.push('antall pakker gikk ned');
    forrige.v.pakker.forEach((p, i) => { if (JSON.stringify(p) !== JSON.stringify(v.pakker[i])) b.push(`pakke ${i + 1} endret presentasjon mellom hendelser`); });
    if (forrige.m.førsteGjennomførbar && JSON.stringify(forrige.m.førsteGjennomførbar) !== JSON.stringify(m.førsteGjennomførbar)) b.push('første gjennomførbare endret seg');
    if (m.tidMs != null && forrige.m.tidMs != null && m.tidMs < forrige.m.tidMs) b.push('tiden gikk bakover');
  }
  if (h.type !== 'ferdig' && m.tidMs !== h.tidMs) b.push('modellens tid ≠ hendelsens tid');
  if (h.type === 'ferdig' && pågår) b.push('ferdig-hendelse, men pågår = true');
  if (h.type !== 'ferdig' && !pågår) b.push('pågår = false før ferdig-hendelsen');
  return b;
}

/** Hva et spor dekker av livsløpet (for dekningskontrollen). */
export function livsløp(steg) {
  const s = new Set(), siste = steg.at(-1);
  for (const x of steg) { const v = x.visning, m = x.modell;
    if (m.pågår && m.pakker.length === 0) s.add('pågår, ingen pakker');
    if (m.pågår && m.pakker.length > 0) s.add('delresultat');
    if (m.pågår && v.oversikt.bekreftet > 0) s.add('delresultat med bekreftet');
    if (v.pakker.some(p => p.usikkert.length)) s.add('usikkert');
    if (v.pakker.some(p => p.mangler.length)) s.add('mangler');
    if (v.pakker.some(p => p.kildefeil.length)) s.add('kildefeil');
    if (v.pakker.some(p => p.ikkeBeregnetTekst)) s.add('ikke beregnet');
    if (!m.pågår && m.stoppetAv) s.add('stoppet:' + m.stoppetAv);
    if (m.ressursbrudd) s.add('ressursbrudd');
  }
  s.add('ferdig:' + siste.modell.tilstand); if (siste.visning.omfang.uttømt) s.add('ferdig uttømt'); return s;
}
