/**
 * FOKUSVISNING: VEKKELINJA (v1.218.642). Saabs panel tenner lyset igjen når noe betyr noe. Her: er avgangen du gikk mot blitt innstilt, kan du ikke lenger rekke den, eller har den
 * fått annen plattform — da står én rolig linje med hva som skjedde og hva som gjelder nå. I Fokus er lista foldet, så en innstilt anbefaling ville ellers bare forsvunnet.
 *
 * Bare det appen allerede vet, fra to tikk etter hverandre: forrige anbefaling (turens id, linje, tid, plattform) mot radstatusen nå (`finnes/rekker/innstilt`, samme som regnskapet bruker).
 * Ingenting oppdiktes: ukjent plattform er ikke en endring; en avgang som bare har gått er vanlig gang og gir ingen melding. En hendelse står i `VEKK_VARER_MS` og vises ikke igjen.
 * Underveis og Avgangsdetaljer trenger ikke dette: der står innstilt-, bytte- og meldingsfeltene aldri foldet (`FOKUS_ALDRI`). Ren; tilstanden sendes inn og ut.
 */
import { clk } from './fmt.js';
import { plattformTekst } from '../bytte.js';
import { kaiKode } from '../api/kaiKode.js';

export const VEKK_VARER_MS = 90_000;

const ref = a => {
  const x = a && a.rad; if (!x) return null;
  const l = (x.d && x.d.lines && x.d.lines[0]) || {};
  const id = x.call && x.call.serviceJourney && x.call.serviceJourney.id; if (!id) return null;
  const q = x.call.quay, kode = q && (q.publicCode || kaiKode(q.id));
  return { id, linje: l.code ? String(l.code) : '', kl: Number.isFinite(x.ms) ? clk(x.ms) : '', spor: kode ? plattformTekst(kode, l.mode) : null };
};
const navn = r => 'linje ' + r.linje + (r.kl ? ' kl. ' + r.kl : '');
const ny = n => n ? ' · ny anbefaling: ' + navn(n) : ' · ingen annen avgang du rekker akkurat nå';

/** @returns {{tilst:object, melding:{grunn:string,tone:string,tekst:string}|null}} */
export function vekkTikk(tilst, { anb = null, status = null, nå = Date.now() } = {}) {
  const t = tilst || { prev: null, vist: {}, aktiv: null };
  const nå_ = ref(anb), prev = t.prev;
  let aktiv = t.aktiv && nå < t.aktiv.til ? t.aktiv : null;
  const vist = { ...t.vist };
  if (prev && typeof status === 'function') {
    const st = status(prev.id) || {};
    let m = null;
    if (st.finnes && st.innstilt) m = { grunn: 'innstilt', tone: 'varsel', tekst: navn(prev) + ' er innstilt' + ny(nå_ && nå_.id !== prev.id ? nå_ : null) };
    else if (st.finnes && !st.rekker) m = { grunn: 'rekker-ikke', tone: 'varsel', tekst: 'Du rekker ikke ' + navn(prev) + ' lenger' + ny(nå_ && nå_.id !== prev.id ? nå_ : null) };
    else if (nå_ && nå_.id === prev.id && prev.spor && nå_.spor && prev.spor !== nå_.spor) m = { grunn: 'plattform', tone: 'varsel', tekst: 'Plattformen er endret: ' + prev.spor + ' → ' + nå_.spor + ' (' + navn(nå_) + ')' };
    const nøkkel = m && m.grunn + '|' + prev.id + '|' + (m.grunn === 'plattform' ? prev.spor + '>' + nå_.spor : '');
    if (m && !vist[nøkkel]) { vist[nøkkel] = nå; aktiv = { ...m, til: nå + VEKK_VARER_MS }; }
  }
  const pruned = Object.fromEntries(Object.entries(vist).filter(([, v]) => nå - v < 6 * 3600_000));   // grenser minnet
  return {
    tilst: { prev: nå_ || prev, vist: pruned, aktiv },
    melding: aktiv ? { grunn: aktiv.grunn, tone: aktiv.tone, tekst: aktiv.tekst } : null,
  };
}
