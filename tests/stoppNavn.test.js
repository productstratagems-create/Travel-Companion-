// Stoppets navn står på kartet fra SAMME trinn som de andre lappene som hører til stoppet (v1.218.486, bestilt med skjermbilde; «må gjelde alle kart»).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { nivåTak, symbolTak, NAVN_FRA_NIVÅ, NAVN_FRA_ZOOM, stoppNavnSynlig, SYMBOL_FLATE } from '../src/ui/kartNivå.js';
import { stoppEtikettHtml } from '../src/ui/mapIcons.js';

const tilbud = [{ modus: 'bus', gangMin: 1 }];
const sym = (o = {}) => ({ navn: 'Ljansbakken', tilbud, avg: [{ linje: '81', min: 7, rekker: 'rekker', gåOm: 6, anbefalt: true }], anbefalt: true, ...o });

describe('regelen: én definisjon', () => {
  it('navnet kommer fra samme nivå som gåtid, og aldri senere enn den første stoppbundne lappen (zoom 6–19)', () => {
    expect(NAVN_FRA_NIVÅ).toBe(1);
    for (let z = 6; z <= 19; z++) { expect(stoppNavnSynlig(symbolTak(z)), 'zoom ' + z).toBe(symbolTak(z) >= 1); }
    expect(NAVN_FRA_ZOOM).toBe(12); expect(symbolTak(NAVN_FRA_ZOOM)).toBeGreaterThanOrEqual(NAVN_FRA_NIVÅ); expect(symbolTak(NAVN_FRA_ZOOM - 1)).toBeLessThan(NAVN_FRA_NIVÅ);
    expect(nivåTak(NAVN_FRA_ZOOM - 1)).toBeLessThan(nivåTak(NAVN_FRA_ZOOM));
  });
  it('utelatt nivå (Reise uten nivåsystem) = full = navn', () => { expect(stoppNavnSynlig(undefined)).toBe(true); });
  it('flatebudsjettet teller navnelinja: nivå 1–3 er større enn uten', () => { expect(SYMBOL_FLATE[1]).toBeGreaterThan(3400); expect(SYMBOL_FLATE[0]).toBe(700); });
});

describe('symbolet viser navnet', () => {
  it('nivå 1, 2 og full har navnet (escapet); nivå 0 og stille prikk har det ikke', () => {
    for (const n of [1, 2, 3, undefined]) expect(stoppEtikettHtml(sym(), n), 'nivå ' + n).toContain('<span class="rs-mark-navn">Ljansbakken</span>');
    expect(stoppEtikettHtml(sym({ navn: 'A&B <x>' }), 1)).toContain('A&amp;B &lt;x&gt;');
    expect(stoppEtikettHtml(sym(), 0)).not.toContain('rs-mark-navn');
    expect(stoppEtikettHtml({ navn: 'Stille', avg: [], nøytral: true }, 3)).not.toContain('rs-mark-navn');
    expect(stoppEtikettHtml(sym({ navn: '' }), 3)).not.toContain('rs-mark-navn');
  });
  it('navnet står FØR gåtid (hvor kommer før når)', () => { const h = stoppEtikettHtml(sym(), 3); expect(h.indexOf('rs-mark-navn')).toBeLessThan(h.indexOf('rs-mark-gang')); });
});

describe('alle kart leser regelen, ingen har en egen terskel', () => {
  it('symbolet (Reise + Reisekort/Auto-kort via stoppEtikettHtml) importerer stoppNavnSynlig', () => { expect(readFileSync('src/ui/mapIcons.js', 'utf8')).toMatch(/import \{[^}]*stoppNavnSynlig[^}]*\} from '\.\/kartNivå\.js'/); });
  it('Auto-tavla: navn og gåpille er ÉN lapp og følger hverandre (samme terskel, aldri navn senere enn gangtid)', () => { const a = readFileSync('src/views/auto.js', 'utf8'); expect(a).toMatch(/_pilleVis = GANG_PILLE_PÅ && !!\(midt && _gm && _aMap\.getZoom\(\) >= STOPP_LAPP_ZOOM/); expect(a).toMatch(/permanent: sentrert && z >= STOPP_LAPP_ZOOM/); });
  it('docs/kartregler.md har revisjonstabellen med en rad per kart', () => {
    const d = readFileSync('docs/kartregler.md', 'utf8'); const t = d.split('## Stoppnavn og lapper')[1] || '';
    for (const k of ['Reise', 'Reisekort', 'Auto-tavle', 'Rute', 'Valgt avgang', 'Underveis', 'Reiseplan', 'Fritid', 'Bytte', 'Utflukt']) expect(t, k).toContain('| ' + k + ' |');
  });
});
