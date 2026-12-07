/* ONBOARDING FOR SMS-LENKEN (v1.218.334, PR A): intro, posisjonsforklaring, avslått posisjon, dekning, velkomstlinje.
 * IKKE verifisert: ekte iOS/Android-nettlesere og hvordan SMS/iMessage viser forhåndsvisningen. */
import { describe, it, expect, vi } from 'vitest';
import fs from 'node:fs';
vi.mock('../src/storage.js', () => ({ storage: { get: () => null, set: () => {}, remove: () => {} } }));
import { posForklaringHtml, velkommenHtml } from '../src/ui/stedVelger.js';
import { plattform, stedstjenesteSteg, erNyBruker, BRUKT_NØKLER, VELKOMMEN_KEY } from '../src/onboarding.js';
import { noPosText } from '../src/views/auto.js';
import { trengerPosForklaring } from '../src/fasteStopp.js';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36';
const DESKTOP = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120';

describe('forklaringskortet sier hva appen er (ikke bare hvorfor posisjon)', () => {
  const h = posForklaringHtml();
  it('når du må gå · hvilket stopp og hvordan du kommer deg dit · hva som venter framme · de to valgene · «blir på telefonen»', () => {
    expect(h).toMatch(/når du må gå/); expect(h).toMatch(/hvilket stopp du skal til og hvordan du kommer deg dit/);
    expect(h).toMatch(/hva som venter framme/); expect(h).toContain('data-her="pos"'); expect(h).toContain('data-her="velg"'); expect(h).toMatch(/Posisjonen blir på telefonen/);
  });
  it('v1.218.376: to-toners overskrift, MERKET eksempelrad fra den ekte tavleraden (ikke klikkbar), hovedknapp + sekundærknapp, personvern under hovedknappen', () => {
    expect(h).toMatch(/<h2 class="her-overskrift">Ikke bare når banen går — <span>når du må gå\.<\/span><\/h2>/);
    expect(h).toContain('her-eksempel-merke">Eksempel'); expect(h).toMatch(/class="at-rad[^"]*"/); expect(h).not.toMatch(/<button[^>]*class="at-rad/); expect(h).toContain('gå om'); expect(h).toContain('til Jernbanetorget');
    expect(h.indexOf('data-her="pos"')).toBeLessThan(h.indexOf('her-merk')); expect(h.indexOf('her-merk')).toBeLessThan(h.indexOf('data-her="velg"')); expect(h).toContain('cta-btn her-hoved');
  });
  it('v1.218.377: sier at valget kan endres senere og hvor (stedet øverst), under begge valgene', () => {
    expect(h).toMatch(/Du kan endre dette senere under Innstillinger → Sted/); expect(h).toMatch(/prikken din i kartet/); expect(h).not.toMatch(/stedet øverst/); expect(h.indexOf('her-endre')).toBeGreaterThan(h.indexOf('data-her="velg"'));
  });
});

describe('uten Permissions API: forklar før popup', () => {
  it('ukjent tillatelse (undefined) og ikke forklart → forklar; forklart, granted og denied → ikke', () => {
    expect(trengerPosForklaring(undefined, false)).toBe(true);
    for (const [t, f] of [[undefined, true], ['granted', false], ['denied', false], ['prompt', true]]) expect(trengerPosForklaring(t, f)).toBe(false);
  });
  it('main.js: ingen annen vei til locateUser før forklaringen enn trengerPosForklaring-grenen (kilde)', () => {
    const m = fs.readFileSync('src/main.js', 'utf8');
    expect(m).toMatch(/if \(trengerPosForklaring\(t, forklart\) && loadAutoMode\(\)\) \{ state\.posVenter = true; renderAuto\(\); oppdaterNav\(\); \}\s*\n\s*else _startPos\(\);/);
  });
});

describe('avslått posisjon: plattformvalgt steg-for-steg, og «sett hvor du er» består', () => {
  it('plattformdeteksjon (heuristikk)', () => {
    expect(plattform(IPHONE)).toBe('ios'); expect(plattform(ANDROID)).toBe('android'); expect(plattform(DESKTOP)).toBe('annet');
    expect(plattform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit', 5)).toBe('ios');   // iPadOS som Mac med berøring
    expect(plattform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0)).toBe('annet');
  });
  it('iOS-tekst nevner Stedstjenester; Android-tekst nevner Tillatelser; alle sier «last siden på nytt»; cta uendret', () => {
    const i = noPosText('denied', IPHONE, 5), a = noPosText('denied', ANDROID, 5), d = noPosText('denied', DESKTOP, 0);
    expect(i.body).toMatch(/Stedstjenester/); expect(a.body).toMatch(/Tillatelser/); expect(d.body).toMatch(/nettleserens innstillinger/);
    for (const t of [i, a, d]) { expect(t.body).toMatch(/last siden på nytt/i); expect(t.body).toMatch(/sett stoppet selv/); expect(t.cta).toBe('sett hvor du er →'); }
    expect(stedstjenesteSteg('ios')).not.toBe(stedstjenesteSteg('android'));
  });
});

describe('dekning utenfor Oslo og forhåndsvisning', () => {
  it('«ingen holdeplass» sier at Entur dekker hele Norge og at man kan prøve et annet sted', () => {
    expect(noPosText('nostops').body).toMatch(/Entur dekker kollektivtrafikk i hele Norge/); expect(noPosText('nostops').body).toMatch(/annet sted/);
  });
  it('meta description er ikke lenger Oslo/Viken-låst, og nevner Entur som kilde', () => {
    const html = fs.readFileSync('index.html', 'utf8'), d = (html.match(/<meta name="description" content="([^"]*)"/) || [])[1];
    expect(d).not.toMatch(/Oslo og Viken/); expect(d).toMatch(/Data fra Entur/); expect(d).toMatch(/ferge/);
  });
});

describe('velkomstlinjen: én gang, bare for nye brukere', () => {
  it('innhold: hvordan tavla leses, og en lukkeknapp', () => {
    const h = velkommenHtml(); expect(h).toMatch(/Slik leser du tavla/); expect(h).toMatch(/hvor lenge du har før du må gå/); expect(h).toContain('data-her="velkommen-ok"');
  });
  it('erNyBruker: tom profil → ny; hver brukt-nøkkel → ikke ny; lagerfeil → ny (viser heller enn å skjule)', () => {
    expect(erNyBruker(() => null)).toBe(true);
    for (const k of BRUKT_NØKLER) expect(erNyBruker(x => (x === k ? 'noe' : null)), k).toBe(false);
    expect(erNyBruker(x => (x === 't.dep' ? '[]' : null))).toBe(true);        // tom liste er ikke bruk
    expect(erNyBruker(() => { throw new Error('x'); })).toBe(true);
  });
  it('auto.js: viser den bare når den ikke er sett og profilen er ny, husker det med en gang, og lukker på «ok» (kilde)', () => {
    const a = fs.readFileSync('src/views/auto.js', 'utf8');
    expect(a).toContain("storage.get(VELKOMMEN_KEY) === '1' || !erNyBruker(k => storage.get(k))");
    expect(a).toMatch(/if \(!sett\) \{ try \{ storage\.set\(VELKOMMEN_KEY, '1'\);/);
    expect(a).toContain("if (v === 'velkommen-ok') { state.velkomst = false;");
    expect(VELKOMMEN_KEY).toBe('t.velkommenSett');
    expect(fs.readFileSync('src/storage.js', 'utf8')).toContain("'t.velkommenSett'");
  });
});

describe('ventesiden har skjelett (v1.218.385)', () => {
  it('teksten står, og tre skjelettrader (skjult for skjermleser) under; pulsen skrus av ved redusert bevegelse', async () => {
    const { ONB_VENTER_HTML } = await import('../src/views/auto.js');
    expect(ONB_VENTER_HTML).toContain('Finner stoppene nær deg'); expect(ONB_VENTER_HTML.match(/onb-skj-rad"/g)).toHaveLength(3); expect(ONB_VENTER_HTML).toContain('aria-hidden="true"');
    const css = (await import('node:fs')).readFileSync('src/style/settings.css', 'utf8'); expect(css).toMatch(/prefers-reduced-motion:reduce\)\{\.onb-skj-rad i\{animation:none/);
  });
});
