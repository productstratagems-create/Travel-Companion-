/**
 * «ER DETTE HJEMME?» (v1.218.519): bunnarket som foreslår et hjem-stopp fra vanene når «hjemover» velges uten at hjem er satt. Svar ja → lagres som hjem; nei → huskes (spørres ikke igjen),
 * og du kommer til innstillingene for å velge selv. Tilbud, aldri antagelse. Arket er det samme som «hold inne for å fjerne» (hjem/holdMeny.js).
 */
import { foreslåHjem } from '../hjemforslag.js';
import { leggTilHjem } from '../hjemover.js';
import { loadSmartHist } from '../api/smart.js';
import { storage } from '../storage.js';
import { bunnark } from './hjem/holdMeny.js';

export const AVVIST_KEY = 't.hjemForslagAvvist';
export function lesAvvist() { try { const v = JSON.parse(storage.get(AVVIST_KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } }
function lagreAvvist(id) { try { storage.set(AVVIST_KEY, JSON.stringify([...new Set([...lesAvvist(), id])].slice(-20))); } catch { /* privat modus */ } }

/**
 * Viser forslaget om det finnes ett. @returns true når et ark ble vist (kalleren gjør da ikke noe selv), false ellers (kalleren sender brukeren til innstillingene som før).
 * @param o { doc, hist?, ja(stopp), nei() }  `ja` kalles etter at stoppet er lagret som hjem; `nei` når brukeren vil velge selv.
 */
export function visHjemForslag(o = {}) {
  const doc = o.doc || document, f = foreslåHjem({ hist: o.hist || loadSmartHist(), avvist: lesAvvist() });
  if (!f.length) return false;
  const bruk = s => { leggTilHjem({ id: s.id, name: s.name }); if (o.ja) o.ja(s); };
  const valg = f.map(s => ({ id: 'ja:' + s.id, tekst: f.length === 1 ? 'Ja, bruk ' + s.name + ' som hjem' : s.name })).concat([{ id: 'nei', tekst: 'Nei, jeg velger selv' }]);
  bunnark(doc, {
    tittel: f.length === 1 ? 'Er ' + f[0].name + ' hjemme?' : 'Hvilket stopp er hjemme?',
    tekst: f.map(s => (f.length > 1 ? s.name + ': ' : '') + s.grunn).join(' ') + ' Appen gjetter ikke — du bestemmer.',
    valg, tilbake: null,
    onValg: id => {
      if (id === 'nei') { f.forEach(s => lagreAvvist(s.id)); if (o.nei) o.nei(); return null; }
      const s = f.find(x => 'ja:' + x.id === id); if (s) bruk(s); return null;
    },
  });
  return true;
}
