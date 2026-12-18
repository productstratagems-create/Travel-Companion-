// Avgangssted endret (rekk-lenger-ned): ⚠ foran stedet, tidene for det nye stedet, forklaringen foldet under trekanten (v1.218.491).
import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { tavleRadHtml, endretSted, fraMerke } from '../src/ui/tavleRad.js';
import { endretFraRekk, endretMerkeHtml } from '../src/ui/endretSted.js';

const nå = Date.parse('2026-12-12T17:41:00+01:00'), MIN = 60000;
const rekk = { stopp: { navn: 'P. A. Holms vei' }, ms: nå + 17 * MIN, gangMin: 15, målt: false, fra: 'Mortensrud' };
const rad = (o = {}) => ({ ms: nå + 8 * MIN, gåOm: 1, rekker: true, innstilt: false, d: { lines: [{ code: '74', colour: 'E60000', mode: 'bus' }], frontText: 'Jernbanetorget' }, ank: { ms: nå + 43 * MIN, navn: 'Jernbanetorget' }, herNavn: 'Mortensrud', gang: 10, call: { _fra: { name: 'Mortensrud' }, quay: { publicCode: 'E' }, serviceJourney: { id: 'SJ1' } }, ...o });
const kl = ms => new Date(ms).toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit' }).replace('.', ':');

describe('endretSted (ren)', () => {
  it('uten «rekk lenger ned»: null — alt annet er som før', () => { expect(endretSted(rad(), nå)).toBe(null); expect(endretSted(rad({ rekk: { stopp: {} } }), nå)).toBe(null); });
  it('med: nytt sted, avgang der, gå om regnet for det nye stedet', () => {
    const e = endretSted(rad({ rekk }), nå); expect(e).toMatchObject({ navn: 'P. A. Holms vei', fra: 'Mortensrud', gangMin: 15, målt: false, går: nå + 17 * MIN, gåOm: 2 });
  });
});

describe('raden', () => {
  const html = tavleRadHtml(rad({ rekk }), nå, 0, () => []);
  it('⚠ står FØR fra-merket (ikke-fylt blå sirkel) for det nye stedet, med «ca.» når gangtiden er anslått', () => {
    expect(html).toContain('data-endret'); expect(html.indexOf('data-endret')).toBeLessThan(html.indexOf('fra-ikon'));
    expect(html).toMatch(/fra <b>P\. A\. Holms vei<\/b><\/span> <span class="fra-gang">· ca\. 15 min å gå/); expect(html).not.toMatch(/fra <b>Mortensrud<\/b>/);
  });
  it('tidene er for det nye stedet: går der, framme uendret, kortere reisetid, gå om regnet på nytt, spor ukjent og skjult', () => {
    { const d = document.createElement('div'); d.innerHTML = html; expect(d.querySelector('.at-klokke-gaar').textContent).toBe('går ' + kl(nå + 17 * MIN)); }   // v1.218.538: «går» og klokkeslettet i hvert sitt element; teksten er den samme expect(html).toContain(kl(nå + 43 * MIN)); expect(html).toContain('26 min'); expect(html).not.toContain('35 min'); expect(html).not.toMatch(/<small>spor<\/small>E/);
  });
  it('forklaringen er foldet (hidden) og står i raden; knappen har tilgjengelig navn og aria-expanded=false', () => {
    expect(html).toMatch(/<span class="at-endret-tekst" hidden>[^<]*rekker den ikke fra Mortensrud — rekk den på P\. A\. Holms vei/); expect(html).toMatch(/aria-expanded="false"/); expect(html).toMatch(/aria-label="Avgangsstedet er endret/);
    expect(html.replace(/<span class="at-endret-tekst"[\s\S]*?<\/span>/, '')).not.toMatch(/rekker den ikke fra/);   // ellers står den ikke bare i folden
  });
  it('rad uten endret sted er uendret: ingen ⚠, vanlig fra-merke', () => { const h = tavleRadHtml(rad(), nå, 0, () => []); expect(h).not.toContain('data-endret'); expect(h).toContain('fra <b>Mortensrud</b>'); });
  it('fraMerke: «ca.» bare når bedt om', () => { expect(fraMerke('X', 5)).toContain('· 5 min å gå'); expect(fraMerke('X', 5, true)).toContain('· ca. 5 min å gå'); });
});

describe('trykk på ⚠ åpner forklaringen (uten å åpne raden) og huskes ved omtegning', () => {
  beforeEach(() => { document.body.innerHTML = ''; });
  it('trykk: forklaringen vises, aria-expanded=true, raden får ikke klikket; ny tegning beholder åpen', () => {
    const rot = document.createElement('div'); rot.innerHTML = tavleRadHtml(rad({ rekk }), nå, 0, () => []); document.body.append(rot);
    let radKlikk = 0; rot.querySelector('.at-rad').addEventListener('click', () => { radKlikk++; });
    const k = rot.querySelector('[data-endret]'); k.click();
    expect(radKlikk).toBe(0); expect(rot.querySelector('.at-endret-tekst').hidden).toBe(false); expect(k.getAttribute('aria-expanded')).toBe('true');
    rot.innerHTML = tavleRadHtml(rad({ rekk }), nå, 0, () => []);   // omtegning hvert sekund
    expect(rot.querySelector('.at-endret-tekst').hasAttribute('hidden')).toBe(false); expect(rot.querySelector('[data-endret]').getAttribute('aria-expanded')).toBe('true');
    rot.querySelector('[data-endret]').click(); expect(rot.querySelector('.at-endret-tekst').hidden).toBe(true);
  });
});

describe('ALLE skjermer viser det på samme vis (én definisjon i ui/endretSted.js)', () => {
  const les = f => readFileSync(f, 'utf8');
  it('Reisekort/Auto-tavle/Reise (tavleRad), Rute (board), avgangsdetaljer (selected) og Auto-reise (auto) bygger ⚠ via endretMerkeHtml', () => {
    for (const f of ['src/ui/tavleRad.js', 'src/views/board.js', 'src/views/selected.js', 'src/views/auto.js']) { expect(les(f), f).toMatch(/endretMerkeHtml\(/); expect(les(f), f).toMatch(/endret(FraRekk|Merke)/); }
  });
  it('ingen skjerm tegner lenger «rekker den ikke fra …» som løs tekst utenom den foldede forklaringen', () => {
    for (const f of ['src/views/board.js', 'src/views/selected.js']) expect(les(f), f).not.toMatch(/esc\(rekkLinje\(/);
  });
  it('Rute: tidene på raden er for det nye stedet (avgang = rekk.ms, spor ukjent, ikke «gått»)', () => {
    const b = les('src/views/board.js'); expect(b).toMatch(/const depTs = rekk \? rekk\.ms :/); expect(b).toMatch(/const quay = rekk \? '' :/); expect(b).toMatch(/const departed = !rekk &&/);
  });
  it('avgangsdetaljer: avgang og spor for det nye stedet, både i render og i sekundtikket', () => {
    const x = les('src/views/selected.js'); expect(x).toMatch(/const depTs = rekk \? rekk\.ms : depTs0;/); expect(x).toMatch(/const depTs    = rekk \? rekk\.ms :/); expect(x).toMatch(/const quay = rekk \? '\?'/);
  });
  it('markupen: ⚠ før sirkelen, forklaringen foldet etter', () => {
    const e = endretFraRekk(rekk, nå, 'Mortensrud'); const h = endretMerkeHtml(e, rekk, 'k', kl);
    expect(h.indexOf('⚠')).toBeLessThan(h.indexOf('fra-ikon')); expect(h).toMatch(/<span class="at-endret-tekst" hidden>/);
  });
});
