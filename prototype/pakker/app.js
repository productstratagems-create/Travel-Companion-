/** Oppstart (C1 stoppunkt 2). Kobler data → avspiller → visning → DOM. Ingen nett (data er en ES-modul), ingen lagring. URL-parametre gjør skjermbilder og tester deterministiske:
 *  ?scenario=S1 &hastighet=steg|1|10|50 &tema=lys|mørk|auto &palett=standard|blågrå &steg=N (hopp N hendelser frem) &kompakt=1 (bare første kort pr. gruppe) &apne=avviste */
import DATA from './data/avspilling.js';
import { byggSkjerm, oppdater, settTema, settPalett } from './dom.js';
import { lagAvspiller } from './avspiller.js';
import { visSteg, skjermleserTall, statusForSkjermleser } from './delvis.js';

const doc = document, q = new URLSearchParams(location.search), scenarier = DATA.scenarier;
let scenario = scenarier.find(s => s.id === q.get('scenario')) || scenarier[0], spiller = null, forrigeTall = null, hastighet = ['steg', '1', '10', '50'].includes(q.get('hastighet')) ? q.get('hastighet') : '10';
const rot = doc.getElementById('pk-rot'), mm = q => window.matchMedia(q);

function vis(tilstand) {
  const steg = visSteg(scenario, tilstand.i), tall = skjermleserTall(steg), melding = statusForSkjermleser(forrigeTall, tall); forrigeTall = tall;
  oppdater(doc, { scenario, steg, spiller: tilstand, melding });
  const sel = doc.getElementById('pk-scenario'); if (sel && sel.value !== scenario.id) sel.value = scenario.id;
}
function velg(id) {
  scenario = scenarier.find(s => s.id === id); forrigeTall = null;
  if (spiller) spiller.pause();
  spiller = lagAvspiller(scenario, { vis, planlegg: (f, ms) => setTimeout(f, ms), avbryt: clearTimeout, hastighet });
  spiller.tilStart();
  if (scenario.visning === 'sluttresultat') spiller.neste();
}
byggSkjerm(doc, rot, scenarier, {
  onVelg: velg, onTema: v => { settTema(doc, v, mm); for (const b of doc.querySelectorAll('.pk-tema [data-id]')) b.setAttribute('aria-pressed', String(b.dataset.id === v)); },
  onPalett: v => { settPalett(doc, v); for (const b of doc.querySelectorAll('.pk-palett [data-id]')) b.setAttribute('aria-pressed', String(b.dataset.id === v)); },
  onKontroll: id => { if (id === 'spill') { if (spiller.nåværende() >= 0 && doc.getElementById('pk-k-spill').textContent === 'Pause') spiller.pause(); else spiller.start(); } else if (id === 'neste') spiller.neste(); else spiller.tilStart(); },
  onHastighet: id => { hastighet = id; spiller.settHastighet(id); },
});
const tema = q.get('tema') || 'mørk', palett = q.get('palett') || 'standard';
settTema(doc, tema, mm); settPalett(doc, palett);
for (const b of doc.querySelectorAll('.pk-tema [data-id]')) b.setAttribute('aria-pressed', String(b.dataset.id === tema));
for (const b of doc.querySelectorAll('.pk-palett [data-id]')) b.setAttribute('aria-pressed', String(b.dataset.id === palett));
velg(scenario.id);
for (const b of doc.querySelectorAll('[data-hastighet]')) b.setAttribute('aria-pressed', String(b.dataset.hastighet === hastighet));
spiller.settHastighet(hastighet);
const frem = Number(q.get('steg') || 0); for (let k = 0; k < frem; k++) spiller.neste();
if (q.get('kompakt') === '1') rot.dataset.kompakt = 'ja';   // skjermbildehjelp: bare første kort pr. gruppe vises (CSS)
for (const g of (q.get('apne') || '').split(',').filter(Boolean)) { const d = doc.querySelector(`[data-gruppe="${g}"] details`); if (d) d.open = true; }
window.__pk = { velg, steg: () => spiller.neste(), scenarier: scenarier.map(s => s.id) };   // testkrok (skjermbilder/tilgjengelighetskontroll)
