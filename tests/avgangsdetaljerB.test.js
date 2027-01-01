// v1.218.816 — Avgangsdetaljer B–D: reiseplanen på én linje, «ryker byttet» bare når det haster, én «Lagre ▾».
// Skjermbildet: 2 etapper (73 → L2), bytte «stramt», «Ryker byttet»-rad og fire lagre-knapper under REIS.
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
vi.mock('../src/ui/log.js', () => ({ logMsg: vi.fn(), setDot: vi.fn() }));
import { reiselop, reiseSammendrag } from '../src/ui/reiselop.js';

const T0 = Date.UTC(2026, 10, 3, 21, 49, 0);
const iso = m => new Date(T0 + m * 60000).toISOString();
const klk = s => { const d = new Date(s); return String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0'); };
const kall = (navn, m) => ({ quay: { stopPlace: { id: 'NSR:' + navn, name: navn } }, aimedDepartureTime: iso(m), expectedDepartureTime: iso(m), aimedArrivalTime: iso(m), expectedArrivalTime: iso(m) });
const buss = { mode: 'bus', fromPlace: { name: 'Kantarellen' }, toPlace: { name: 'Hauketo stasjon' },
  serviceJourney: { id: 'SJ73', line: { publicCode: '73', presentation: { colour: 'e60000' } }, estimatedCalls: [kall('Kantarellen', 0), kall('Hauketo stasjon', 5)] },
  fromEstimatedCall: { expectedDepartureTime: iso(0), aimedDepartureTime: iso(0), quay: { publicCode: 'A' }, destinationDisplay: { frontText: 'Holmlia stasjon' } },
  toEstimatedCall: { expectedArrivalTime: iso(5), aimedArrivalTime: iso(5), quay: { publicCode: 'D' } } };
const gå = { mode: 'foot', fromPlace: { name: 'Hauketo stasjon' }, toPlace: { name: 'Hauketo stasjon' }, expectedStartTime: iso(5), expectedEndTime: iso(6) };
const tog = (dep) => ({ mode: 'rail', fromPlace: { name: 'Hauketo stasjon' }, toPlace: { name: 'Oslo S' },
  serviceJourney: { id: 'SJL2', line: { publicCode: 'L2', presentation: { colour: '9bd24b' } }, estimatedCalls: [kall('Hauketo stasjon', dep), kall('Oslo S', dep + 12)] },
  fromEstimatedCall: { expectedDepartureTime: iso(dep), aimedDepartureTime: iso(dep), quay: { publicCode: '2' }, destinationDisplay: { frontText: 'Stabekk' } },
  toEstimatedCall: { expectedArrivalTime: iso(dep + 12), aimedArrivalTime: iso(dep + 12), quay: { publicCode: '8' } } });
const reise = dep => [buss, gå, tog(dep)];
// margin = (dep − 5) − max(3, gå 1 min) : 13 → 10 min god tid; 9 → 1 min stramt (r-now); 7 → −1 → rekker ikke
const GOD = 15, STRAMT = 9, IKKE = 7;
const lag = (dep, o = {}) => reiselop(reise(dep), { fra: 'Kantarellen', til: 'Destination', clk: klk, ekstraMin: 0, neste: () => ({ dep: T0 + 30 * 60000, ankCa: T0 + 45 * 60000 }), ...o });
const foldet = h => /<details class="rl-reserve-fold" data-rl-res="\d+"( open)?><summary>hvis byttet ryker<\/summary><div class="rl-reserve/.test(h);

describe('«ryker byttet» bare når det haster', () => {
  it('REPRODUKSJON: god tid → teksten ligger i en fold (den sto åpen under hver etappe)', () => {
    const h = lag(GOD);
    expect(foldet(h)).toBe(true);
    expect(h).toContain('Ryker byttet');   // ingenting kastet
  });
  it('stramt → åpen, ikke i fold', () => {
    const h = lag(STRAMT);
    expect(foldet(h)).toBe(false);
    expect(h).toContain('rl-reserve');
    expect(h).toContain('Ryker byttet');
  });
  it('rekker du ikke → åpen', () => { expect(foldet(lag(IKKE))).toBe(false); });
  it('ingen ny avgang innen 2 t → alltid åpen, også ved god tid', () => {
    const h = lag(GOD, { neste: () => ({ ingen: true }) });
    expect(foldet(h)).toBe(false);
    expect(h).toContain('rl-ryker-ingen');
  });
  it('uten ekstraMin-kilde: porten bruker SAMME margin som bytteraden (ekstra buffer gjør god tid til stramt)', () => {
    expect(foldet(lag(GOD, { ekstraMin: 0 }))).toBe(true);
    expect(foldet(lag(GOD, { ekstraMin: 9 }))).toBe(false);
  });
});

describe('reiseSammendrag', () => {
  it('god tid: linjer og reisetid, ingen dom', () => {
    const r = reiseSammendrag(reise(GOD), { ekstraMin: 0 });
    expect(r.dom).toBeNull();
    expect(r.tekst).toBe('73 → L2 · 27 min');
  });
  it('stramt: sier det, med stedet', () => {
    const r = reiseSammendrag(reise(STRAMT), { ekstraMin: 0 });
    expect(r.dom).toBe('stramt');
    expect(r.tekst).toContain('bytte på Hauketo stasjon: stramt');
  });
  it('rekker du ikke', () => {
    const r = reiseSammendrag(reise(IKKE), { ekstraMin: 0 });
    expect(r.dom).toBe('rekker du ikke');
    expect(r.tekst).toContain('rekker du ikke');
  });
  it('dårligste bytte vinner, ikke første', () => {
    const t2 = { ...tog(STRAMT), mode: 'tram', serviceJourney: { ...tog(STRAMT).serviceJourney, line: { publicCode: '18' } } };   // første bytte: stramt
    const g2 = { mode: 'foot', fromPlace: { name: 'Oslo S' }, toPlace: { name: 'Oslo S' }, expectedStartTime: iso(STRAMT + 12), expectedEndTime: iso(STRAMT + 13) };
    const sist = { ...tog(STRAMT + 12 + 2), fromPlace: { name: 'Oslo S' }, toPlace: { name: 'Torshov' } };   // andre bytte: 2 min, gulv 3 → rekker ikke
    const r = reiseSammendrag([buss, gå, t2, g2, sist], { ekstraMin: 0 });
    expect(r.dom).toBe('rekker du ikke');
    expect(r.tekst).toContain('bytte på Oslo S: rekker du ikke');
  });
  it('én etappe: bare linjen', () => {
    expect(reiseSammendrag([buss], {}).dom).toBeNull();
    expect(reiseSammendrag([buss], {}).tekst).toMatch(/^73 · 5 min$/);
  });
  it('uten kjøretøy: tom', () => { expect(reiseSammendrag([gå], {})).toEqual({ tekst: '', dom: null }); });
});

describe('kildebinding: avgangsdetaljer', () => {
  const s = readFileSync('src/views/selected.js', 'utf8');
  const r = readFileSync('src/ui/reiselop.js', 'utf8');
  it('reiseplanen er alltid en fold, og sammendraget står i summary', () => {
    expect(s).toContain("'<details class=\"itin-fold\"' + (_foldÅpen ? ' open' : '')");
    expect(s).toContain('reiseSammendrag(c._allLegs || c._legs');
    expect(s).toContain("planSammendrag.dom === 'rekker du ikke' ? ' rl-miss'");
  });
  it('bytteraden og ryker-porten leser samme _byttData', () => {
    expect((r.match(/_byttData\(/g) || []).length).toBeGreaterThanOrEqual(4);   // definisjon + bytterad + port + sammendrag
  });
  it('alle fire lagre-knappene bor i Lagre ▾, og status står i tittelen', () => {
    for (const n of ['starBtn', 'etappeBtn', 'planBtn', 'malBtn']) {
      expect(s).toContain('lagreDel.appendChild(' + n + ')');
      expect(s).not.toContain('ctaDiv.appendChild(' + n + ')');
    }
    expect(s).toContain("lagreDel.className = 'cta-lagre'");
    expect(s).toMatch(/lagreTittel\.textContent = _lagret\.length \? _lagret\.join\(' · '\) : 'Lagre'/);
    expect(s).toContain('if (lagreDel.querySelector(\'button\')) ctaDiv.appendChild(lagreDel)');
  });
  it('REIS-raden (cta-row) ligger utenfor Lagre-folden', () => {
    expect(s).toContain('ctaDiv.appendChild(stepRow)');
  });
});
