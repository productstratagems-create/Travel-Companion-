// Onboarding i fokus (v1.218.380): kartet i minimum, hurtigvalg skjult til onboarding er besvart, nytt kort, og hjem/jobb kan settes og endres i Innstillinger.
import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';
import { storage } from '../src/storage.js';
import { profilHtml, velgFastStopp } from '../src/views/settings.js';
import { lesSagt, settSted, avvisSted } from '../src/profil.js';
import { onboardingBesvart } from '../src/ui/nav.js';

const les = f => fs.readFileSync(f, 'utf8');
const ren = () => { for (const k of ['t.fasteStoppAvvist', 't.profilSagt', 't.smartHist', 't.dep', 't.dest', 't.favs', 't.recentDests', 't.spurtDag', 't.posForklart', 't.linjeSvar']) storage.remove(k); try { storage.set('t.profil', ''); } catch { /* */ } };
const MORT = { name: 'Mortensrud', id: 'NSR:StopPlace:5687', stopId: 'NSR:StopPlace:5687', lat: 59.8493, lon: 10.8297 };
const JBT = { name: 'Jernbanetorget', id: 'NSR:StopPlace:3990', stopId: 'NSR:StopPlace:3990', lat: 59.9122, lon: 10.7511 };
beforeEach(ren);

describe('kan brukeren sette og endre hjem/jobb i Innstillinger? (onboarding lover det)', () => {
  it('«min profil» har «velg stopp»/«endre» pr. rolle, med søkefelt', () => {
    const h = profilHtml({ hjem: null, jobb: { navn: 'Helsfyr', kilde: 'bekreftet', nær: [] }, nei: { hjem: [], jobb: [] }, reiser: {} }, {});
    expect(h).toMatch(/mem-profil-velg" data-rolle="hjem">velg stopp/); expect(h).toMatch(/mem-profil-velg" data-rolle="jobb">endre/); expect(h).toContain('data-sok="hjem"'); expect(h).toContain('data-sok="jobb"');
  });
  it('sette, endre og fjerne-og-sette-på-nytt virker (ikke bare «ikke riktig»)', () => {
    expect(velgFastStopp('hjem', MORT)).toEqual({ ok: true }); expect(lesSagt().hjem.navn).toBe('Mortensrud');
    expect(velgFastStopp('hjem', JBT)).toEqual({ ok: true }); expect(lesSagt().hjem.navn).toBe('Jernbanetorget');   // endret
    avvisSted('hjem', lesSagt().hjem); expect(lesSagt().hjem).toBeNull();
    expect(velgFastStopp('hjem', MORT)).toEqual({ ok: true }); expect(lesSagt().hjem.navn).toBe('Mortensrud');   // og satt på nytt
  });
  it('samme regler som onboardingkortet: ikke samme stopp som den andre rollen', () => {
    velgFastStopp('hjem', MORT); const r = velgFastStopp('jobb', MORT);
    expect(r.ok).toBe(false); expect(r.grunn).toBeTruthy();
  });
  it('å svare i Innstillinger løser onboarding (hjem og jobb) og dermed Rute/hurtigvalg', () => {
    expect(onboardingBesvart()).toBe(false); velgFastStopp('hjem', MORT); expect(onboardingBesvart()).toBe(false); velgFastStopp('jobb', JBT); expect(onboardingBesvart()).toBe(true);
  });
});

describe('onboardingkortet «Hvor reiser du fra?»', () => {
  const a = les('src/views/auto.js');
  it('to-toners overskrift, motivasjon, hjem/jobb som kort, og «Hopp over for nå» med ærlig info om lagring og Innstillinger → Min profil', () => {
    expect(a).toContain('Hvor reiser du <span>fra?</span>'); expect(a).toContain('riktig avgang først, hver dag, uten å lete');
    expect(a).toContain('faste-kort'); expect(a).toContain('Hopp over for nå'); expect(a).toContain('Dette lagres bare på telefonen din'); expect(a).toContain('Innstillinger → Min profil');
    expect(a).toContain("data-fast-ferdig=\"1\"");   // samme handling som «ikke nå» (avvist) → Rute/hurtigvalg åpnes
  });
});

describe('onboarding-siden (v1.218.381): kortet er HELE siden for en ny bruker, så Auto-tavle', () => {
  const a = les('src/views/auto.js'), css = les('src/style/settings.css');
  it('hurtigvalgene (retningsknappene) krever fortsatt onboardingBesvart()', () => { expect(a).toMatch(/const retningKnapper = harBegge && _atRetning !== ETT_BYTTE_VALG[^?]*&& onboardingBesvart\(\)/); });
  it('klassen auto-onboarding settes bare når kortet er tegnet for en NY bruker (ikke posVenter, ikke eksisterende profil); fjernes når kortet ikke tilbys lenger', () => {
    expect(a).toMatch(/_settOnbSide\(!onboardingBesvart\(\) && !state\.posVenter\)/); expect(a).toMatch(/_fasteVist = false; _settOnbSide\(false\); return false;/);
    expect(a).toMatch(/v\.classList\.toggle\('auto-onboarding', på\)/);
  });
  it('ventetid: ny bruker med valgt sted ser en rolig side («Finner stoppene …») i høyst ONB_VENT_MS i stedet for kart/stopp som blinker; så vanlig tavle', () => {
    expect(a).toContain('Finner stoppene nær deg …'); expect(a).toMatch(/const ONB_VENT_MS = 5000;/); expect(a).toMatch(/nå - _onbVentFra < ONB_VENT_MS && !_fasteVist/);
  });
  it('CSS: alt unntatt tittel og kortet skjules (kart, nærmeste stopp, ↻/⋮, tavle); ingen kartstripe/«vis kart» på forklaringssiden', () => {
    expect(css).toMatch(/#v-auto\.auto-onboarding > \*:not\(#auto-topp\):not\(#auto-profil\)\{display:none!important\}/); expect(css).toMatch(/#v-auto\.auto-onboarding #auto-topp > \*:not\(\.auto-tittel\)\{display:none!important\}/);
    expect(a).not.toMatch(/kartMin|_kartUtvidet|vis kart — trykk eller dra ned/);
  });
  it('tittelen er appens navn («reisefølge») også på onboarding-siden', () => { expect(a).toMatch(/autoTittel\(autoTavle, posVenter = !!state\.posVenter \|\| _onbSide\)/); });
});

describe('ventesiden slipper alltid (v1.218.387)', () => {
  it('egen klokke planlegges når ventetiden starter og rendrer på nytt etter ONB_VENT_MS; 5 s', () => {
    const a = les('src/views/auto.js');
    expect(a).toMatch(/const ONB_VENT_MS = 5000;/);
    expect(a).toMatch(/if \(_onbVentFra == null\) _onbVentFra = nå;\n\s+_planleggOnbSlipp\(\);/);
    expect(a).toMatch(/setTimeout\(\(\) => \{ _onbVentTid = null; try \{ _renderProfilQ\(Date\.now\(\)\)[^]*ONB_VENT_MS \+ 80/);
  });
});

describe('onboarding og tavle kommer aldri sammen (v1.218.388)', () => {
  it('når ventetiden har sluppet tavla, tilbys ikke faste stopp oppå den i denne økta', () => {
    const a = les('src/views/auto.js');
    expect(a).toMatch(/valgt === 'faste' && \(!_onbSluppet \|\| _fasteVist\) && _tegnFasteStopp\(el\)/);
    expect(a).toMatch(/!_fasteVist\) \{ _onbSluppet = true; opphevOnboarding\(\); \}/);
  });
});

describe('onboarding hoppes ikke over (v1.218.390)', () => {
  it('et «ingen spørsmål» fra de siste 10 sekundene huskes ikke mens onboarding ikke er gjort', () => {
    const a = les('src/views/auto.js');
    expect(a).toMatch(/if \(nå - _spørsmålMemo\.t < SPØRSMÅL_MS && !\(_spørsmålMemo\.kilde == null && !onboardingBesvart\(\)\)\) return _spørsmålMemo\.kilde;/);
  });
});

describe('onboarding slipper tavla etter svaret (v1.218.391)', () => {
  it('kortet regnes ikke som vist når køen ikke tegner det, og kartet måles på nytt når siden åpnes', () => {
    const a = les('src/views/auto.js');
    expect(a).toMatch(/_tegnFasteStopp\(el\)\) return;[^\n]*\n\s+_fasteVist = false;/);
    expect(a).toMatch(/if \(!på\) \{ try \{ window\._invalidateAutoMap && window\._invalidateAutoMap\(\);/);
  });
});

describe('onboarding-siden og kortformen (v1.218.407)', () => {
  it('REPRODUKSJON: kortformen la «Hvor reiser du fra?» inne i et bunnkort som onboarding-CSS-en skjuler (CSS-regelen finnes fortsatt)', () => {
    const css = les('src/style/settings.css');
    expect(css).toMatch(/#v-auto\.auto-onboarding > \*:not\(#auto-topp\):not\(#auto-profil\)\{display:none!important\}/);   // direkte barn: et bunnkort (#rk-ark) faller utenfor og skjules
  });
  it('kortformen er AV mens onboarding-siden står, og på igjen når den er besvart', () => {
    const a = les('src/views/auto.js');
    expect(a).toMatch(/aktiverReisekort\(_reisekort && !på && !state\.posVenter, document, 'auto'\)/);          // _settOnbSide
    expect(a).toMatch(/aktiverReisekort\(_reisekort && !_onbSide && !state\.posVenter\); oppdaterAutoTittel\(\);/);   // settReisekort respekterer onboarding (v1.218.408: og posisjonsspørsmålet)
  });
});

describe('forklaringskortet (første onboarding-side) og kortformen (v1.218.408)', () => {
  it('kortformen er AV mens posisjonsspørsmålet venter (state.posVenter), og styres av én regel på alle tre steder', () => {
    const a = les('src/views/auto.js');
    expect(a).toMatch(/aktiverReisekort\(_reisekort && !på && !state\.posVenter, document, 'auto'\)/);          // _settOnbSide
    expect(a).toMatch(/aktiverReisekort\(_reisekort && !_onbSide && !state\.posVenter\); oppdaterAutoTittel\(\);/);   // settReisekort
    expect(a).toMatch(/aktiverReisekort\(_reisekort && !_onbSide && !state\.posVenter, document, 'auto'\)/);         // oppdaterAutoTittel (kalt når posVenter endres)
  });
});
