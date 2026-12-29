/** Fokusvisning, kjernen (v1.218.639): av som standard, én definisjon av hva som foldes, aldri det som sier hva vi ikke vet. */
// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';

const store = {};
vi.mock('../src/storage.js', () => ({ storage: { get: k => (k in store ? store[k] : null), set: (k, v) => { store[k] = String(v); }, remove: k => { delete store[k]; } } }));
const F = await import('../src/fokus.js');
const { FOKUS_KEY, FOKUS_FOLD, FOKUS_ALDRI, fokusCss, fokusSelektorer, fokusPå, settFokus, fokusVisning, veksleAlt, initFokus } = F;

const HTML = readFileSync('index.html', 'utf8');
const lastSide = () => { document.documentElement.removeAttribute('data-fokus'); document.documentElement.removeAttribute('data-fokus-alt'); document.documentElement.removeAttribute('data-fokus-har'); document.head.innerHTML = ''; document.body.innerHTML = HTML.replace(/^[\s\S]*<body[^>]*>/i, '').replace(/<\/body>[\s\S]*$/i, '').replace(/<script[\s\S]*?<\/script>/gi, ''); };
const foldet = (el, v) => fokusSelektorer(v).some(s => el.matches(s));
beforeEach(() => { for (const k of Object.keys(store)) delete store[k]; lastSide(); });

describe('av som standard, husket lokalt', () => {
  it('uten valg er Fokusvisning av', () => { expect(fokusPå()).toBe(false); });
  it('på/av lagres under t.fokus og settes på roten', () => {
    settFokus(true);
    expect(store[FOKUS_KEY]).toBe('på'); expect(fokusPå()).toBe(true);
    expect(document.documentElement.getAttribute('data-fokus')).toBe('på');
    settFokus(false);
    expect(store[FOKUS_KEY]).toBe('av'); expect(fokusPå()).toBe(false);
    expect(document.documentElement.getAttribute('data-fokus')).toBe('av');
  });
  it('nøkkelen følger profilen: registrert i storage.js (slettes med «slett alt appen husker»)', () => {
    expect(FOKUS_KEY).toBe('t.fokus');
    expect(readFileSync('src/storage.js', 'utf8')).toContain("'t.fokus'");
  });
});

describe('FOKUS_FOLD → CSS (én definisjon, ingen kopi)', () => {
  it('hver selektor i hver visning blir en regel som bare gjelder når Fokus er på og visningen ikke er åpnet', () => {
    const css = fokusCss();
    let n = 0;
    for (const [v, liste] of Object.entries(FOKUS_FOLD)) for (const s of liste) {
      n++;
      const full = fokusSelektorer(v).find(x => x.endsWith(s.startsWith('&') ? s.slice(1) : s));
      expect(full, v + ' ' + s).toBeTruthy();
      expect(full.startsWith('html[data-fokus="på"]:not([data-fokus-alt="' + v + '"]) #' + v)).toBe(true);
      expect(css).toContain(full + '{display:none!important}');
    }
    expect(n).toBeGreaterThan(5);
  });
  it('CSS-en inneholder ingenting som ikke kommer fra FOKUS_FOLD', () => {
    const regler = fokusCss().split('}').map(s => s.trim()).filter(Boolean);
    const alle = Object.keys(FOKUS_FOLD).flatMap(v => fokusSelektorer(v));
    expect(regler.length).toBe(alle.length);
    regler.forEach(r => expect(alle).toContain(r.replace('{display:none!important', '')));
  });
});

describe('ALDRI: det som sier hva vi ikke vet kan ikke foldes', () => {
  it('ingen fold-selektor treffer, ligger i eller omslutter noe i FOKUS_ALDRI (ekte DOM fra index.html)', () => {
    settFokus(true);
    let sjekket = 0;
    for (const v of Object.keys(FOKUS_FOLD)) {
      const rot = document.getElementById(v);
      expect(rot, v).toBeTruthy();
      for (const sel of fokusSelektorer(v)) for (const a of document.querySelectorAll(sel)) for (const as of FOKUS_ALDRI) for (const b of document.querySelectorAll(as)) {
        sjekket++;
        expect(a === b || a.contains(b) || b.contains(a), v + ': «' + sel + '» ↔ «' + as + '»').toBe(false);
      }
    }
    expect(sjekket).toBeGreaterThanOrEqual(0);
    // minst ett ALDRI-element finnes faktisk i den statiske siden (ellers beviser løkka ingenting)
    expect(FOKUS_ALDRI.some(s => document.querySelector(s))).toBe(true);
    expect(FOKUS_ALDRI.filter(s => document.querySelector(s)).length).toBeGreaterThanOrEqual(5);
  });
  it('utsagnene om posisjon, varsler og turen står (matches ikke av noen fold-regel)', () => {
    settFokus(true);
    for (const id of ['auto-her', 'auto-alerts', 'auto-ombord', 'auto-where', 'rk-chip', 'rk-tur', 'auto-map']) {
      const el = document.getElementById(id);
      expect(el, id).toBeTruthy();
      expect(foldet(el, 'v-auto'), id).toBe(false);
    }
  });
  it('ALDRI-listen er hel: dynamiske byggesteiner (handlingsboksen og «vis alt»-linja) foldes aldri', () => {
    expect(FOKUS_ALDRI).toEqual(expect.arrayContaining(['.fokus-handling', '.fokus-stripe']));
  });
});

describe('listene foldes bare når handlingsboksen finnes — ellers er lista alt brukeren har', () => {
  const body = (medBoks) => { const v = document.getElementById('v-auto'); const b = document.getElementById('auto-body'); b.innerHTML = (medBoks ? '<section class="fokus-handling"></section>' : '') + '<div class="anb-andre">Andre alternativer</div><div class="at-liste"><button class="at-rad">73</button></div><section class="anb-kort"></section>'; return { v, b }; };
  it('med anbefaling: lista, «andre alternativer» og kortet (erstattet av boksen) foldes; boksen står', () => {
    settFokus(true); const { b } = body(true);
    expect(foldet(b.querySelector('.at-liste'), 'v-auto')).toBe(true);
    expect(foldet(b.querySelector('.anb-andre'), 'v-auto')).toBe(true);
    expect(foldet(b.querySelector('.anb-kort'), 'v-auto')).toBe(true);
    expect(foldet(b.querySelector('.fokus-handling'), 'v-auto')).toBe(false);
    expect(foldet(document.getElementById('auto-dest-body'), 'v-auto')).toBe(true);
  });
  it('«Gå av ved …»-linja under kortet foldes når kortet står (kortet eier avstigningen), og står uten kortet', () => {
    settFokus(true);
    const ny = (medBoks) => { const b = document.getElementById('auto-body'); b.innerHTML = (medBoks ? '<section class="fokus-handling"></section>' : '') + '<div class="at-filter at-avstigning">Går av ved X</div>'; return b.querySelector('.at-avstigning'); };
    expect(foldet(ny(true), 'v-auto')).toBe(true);
    expect(foldet(ny(false), 'v-auto')).toBe(false);
  });
  it('uten anbefaling (ingen boks): lista står — skjermen blir aldri tom', () => {
    settFokus(true); const { b } = body(false);
    expect(foldet(b.querySelector('.at-liste'), 'v-auto')).toBe(false);
    expect(foldet(b.querySelector('.anb-andre'), 'v-auto')).toBe(false);
    expect(foldet(document.getElementById('auto-dest-body'), 'v-auto')).toBe(false);
  });
  it('støyen i toppen og bunnen foldes uansett: sortering, profilspørsmål, favorittruter, «skriv hvor du skal», kartverktøy', () => {
    settFokus(true);
    for (const id of ['auto-where-head', 'auto-profil', 'auto-fav-routes', 'auto-neste', 'auto-fast']) expect(foldet(document.getElementById(id), 'v-auto'), id).toBe(true);
    expect(foldet(document.getElementById('auto-manual').parentElement, 'v-auto')).toBe(true);
  });
});

describe('«vis alt» er per skjerm og nullstilles', () => {
  it('veksleAlt åpner akkurat denne visningen; ny visning, av eller på igjen nullstiller', () => {
    settFokus(true); fokusVisning('v-auto');
    const el = document.getElementById('auto-profil');
    expect(foldet(el, 'v-auto')).toBe(true);
    veksleAlt();
    expect(document.documentElement.getAttribute('data-fokus-alt')).toBe('v-auto');
    expect(foldet(el, 'v-auto')).toBe(false);
    veksleAlt();
    expect(foldet(el, 'v-auto')).toBe(true);
    veksleAlt(); fokusVisning('v-board');
    expect(document.documentElement.hasAttribute('data-fokus-alt')).toBe(false);
    fokusVisning('v-auto'); veksleAlt(); settFokus(false); settFokus(true);
    expect(document.documentElement.hasAttribute('data-fokus-alt')).toBe(false);
  });
  it('Fokus av: ingenting foldes', () => {
    settFokus(false); fokusVisning('v-auto');
    expect(foldet(document.getElementById('auto-profil'), 'v-auto')).toBe(false);
  });
  it('«har fold»-merket står bare på visninger som har et sett', () => {
    fokusVisning('v-auto'); expect(document.documentElement.getAttribute('data-fokus-har')).toBe('1');
    fokusVisning('v-settings'); expect(document.documentElement.hasAttribute('data-fokus-har')).toBe(false);
  });
});

describe('menypunktet, innstillingen og «vis alt»-linja', () => {
  it('index.html har menypunkt og innstillingsrad', () => {
    expect(document.getElementById('fokus-btn')).toBeTruthy();
    expect(document.getElementById('pref-fokus')).toBeTruthy();
  });
  it('initFokus: setter stil, gjenoppretter valget, og knappene virker (menyen lukkes)', () => {
    store[FOKUS_KEY] = 'på';
    const lukk = vi.fn();
    initFokus(document, { lukkMeny: lukk });
    expect(document.getElementById('fokus-css')).toBeTruthy();
    expect(document.documentElement.getAttribute('data-fokus')).toBe('på');
    const btn = document.getElementById('fokus-btn');
    expect(btn.textContent).toMatch(/fokusvisning/i); expect(btn.textContent).toMatch(/på/);
    btn.click();
    expect(fokusPå()).toBe(false); expect(lukk).toHaveBeenCalled();
    expect(btn.textContent).toMatch(/av/);
    document.querySelector('#pref-fokus .pref-btn[data-val="på"]').click();
    expect(fokusPå()).toBe(true);
    expect(document.querySelector('#pref-fokus .pref-btn[data-val="på"]').classList.contains('active')).toBe(true);
  });
  it('«vis alt»-linja sier hva den gjør og bytter tekst', () => {
    initFokus(document, { lukkMeny() {} });
    settFokus(true); fokusVisning('v-auto');
    const s = document.getElementById('fokus-stripe');
    expect(s.textContent).toMatch(/Fokusvisning/); expect(s.textContent).toMatch(/vis alt/);
    s.click();
    expect(s.textContent).toMatch(/skjul igjen/);
    s.click();
    expect(s.textContent).toMatch(/vis alt/);
  });
});

describe('koblingen i Auto-tavle/Reisekort', () => {
  const src = readFileSync('src/views/auto.js', 'utf8');
  it('handlingsboksen settes inn bare når Fokus er på og det finnes en anbefaling, med kortets egne inndata', () => {
    expect(src).toMatch(/\(anb && fokusPå\(\) \? _fokusKortHtml\(\) : ''\)/);   // v1.218.770: innsettingen er hjelperen; den bruker kortets egne inndata (under)
    expect(src).toMatch(/const ett = \(a, gang, merke, første\) => fokusHandlingHtml\(\{ a, gang, margin: marginTekst\(_margFor\(a\.rad, gang\)\), nå, fase: første \? _fasePå : '', av: første \? _avFokus : null, avUkjent: første \? _avUkjent : '', retningMerke: merke \}\)/);
    expect(src).toMatch(/const _gangFokus = anbGang \? \{ \.\.\.anbGang, ved: Number\.isFinite\(anbGang\.dist\) && anbGang\.dist <= AT_STOP_M \} : null;/);
  });
  it('visningen melder seg til Fokus ved hvert skjermbytte, og main.js starter det', () => {
    expect(readFileSync('src/ui/nav.js', 'utf8')).toMatch(/fokusVisning\(id\);/);
    expect(readFileSync('src/main.js', 'utf8')).toMatch(/initFokus\(document, \{ lukkMeny: closeBoardMenu \}\);/);
  });
});

describe('Underveis (v1.218.640): neste stopp, avstigning og varsler står; vær, planknapper og senere etapper foldes', () => {
  const kort = (sist) => '<div class="tog-card"><div class="tc-head"><span class="tc-label">underveis</span></div><div class="tc-stops"><div class="stopp">neste stopp</div></div></div>'
    + (sist ? '<div class="tog-card"><div class="tc-head"><span class="tc-label">så</span></div><div class="tc-stops"><div class="stopp">senere</div></div></div>' : '');
  it('foldet: vær, «finn reise», reiseplan og stopplistene til LATER etapper', () => {
    settFokus(true);
    for (const id of ['t-weather', 't-spec-btn', 't-plan-btn']) expect(foldet(document.getElementById(id), 'v-track'), id).toBe(true);
    document.getElementById('t-cards').innerHTML = kort(true);
    const [k1, k2] = document.querySelectorAll('#t-cards .tog-card');
    expect(foldet(k2.querySelector('.tc-stops'), 'v-track')).toBe(true);
    expect(foldet(k1.querySelector('.tc-stops'), 'v-track')).toBe(false);   // den første etappen har neste stopp
  });
  it('står: nedtelling, klokkeslett, innstilt, byttevarsel, meldinger, kartet, stripa, «hva nå?»-panelet ved ankomst, avstigningskortet, etappenes overskrift', () => {
    settFokus(true);
    for (const id of ['t-num', 't-lbl', 't-clock', 't-label', 't-cancel', 't-conn-alert', 't-alerts', 't-live', 'j-strip', 't-map-wrap', 't-train-bar', 't-next']) expect(foldet(document.getElementById(id), 'v-track'), id).toBe(false);
    document.getElementById('t-cards').innerHTML = kort(true) + '<div class="alight-card alight-card-dest"><div class="alight-card-stop">Jernbanetorget</div></div>';
    expect(foldet(document.querySelector('.alight-card'), 'v-track')).toBe(false);
    document.querySelectorAll('#t-cards .tc-head').forEach(h => expect(foldet(h, 'v-track')).toBe(false));
  });
  it('visningen har et fold-sett, og «vis alt» åpner den', () => {
    settFokus(true); fokusVisning('v-track');
    expect(document.documentElement.getAttribute('data-fokus-har')).toBe('1');
    veksleAlt();
    expect(foldet(document.getElementById('t-weather'), 'v-track')).toBe(false);
  });
});

describe('Avgangsdetaljer (v1.218.640): når den går, hvor fra, når og hvor du ankommer står; vær og reiseplan foldes', () => {
  const fyll = () => { document.getElementById('s-content').innerHTML = '<div class="train-chip"><span class="tc-dest">Kolsås</span></div><div id="s-live-status"></div><div class="sv-hvor">fra Mortensrud</div><div class="sel-weather" id="sel-weather-content">sol</div><div class="leaveby-hero">gå om 3</div><div class="departed-banner">avgikk</div><details class="itin-fold"><summary>reiseplan</summary></details>'; };
  it('foldet: vær og reiseplan-folden', () => {
    settFokus(true); fyll();
    expect(foldet(document.querySelector('.sel-weather'), 'v-selected')).toBe(true);
    expect(foldet(document.querySelector('.itin-fold'), 'v-selected')).toBe(true);
  });
  it('står: tog/retning, live-status, hvor fra, nedtelling, «avgikk», meldinger, REIS-knappene og kartet', () => {
    settFokus(true); fyll();
    const cta = document.createElement('div'); cta.id = 's-ctas'; document.getElementById('v-selected').appendChild(cta);
    for (const s of ['.train-chip', '#s-live-status', '.sv-hvor', '.leaveby-hero', '.departed-banner']) expect(foldet(document.querySelector(s), 'v-selected'), s).toBe(false);
    for (const id of ['s-alerts', 's-ctas', 'sel-map-wrap']) expect(foldet(document.getElementById(id), 'v-selected'), id).toBe(false);
  });
});

describe('Rute (v1.218.641): selve ruta og lista står; filtrene foldes', () => {
  it('foldet: modus- og linjefilter og linjestripa; står: avgangslista, «vanlig»-meldingen, feil og merknad, kartet, retning/stopp', () => {
    settFokus(true);
    for (const id of ['mode-filter', 'line-filter', 'line-strip']) expect(foldet(document.getElementById(id), 'v-board'), id).toBe(true);
    for (const id of ['dep-list', 'board-usual', 'board-error', 'board-notice', 'board-map', 'station-name-btn', 'board-updated', 'walk-summary', 'valgt-sted-spm']) expect(foldet(document.getElementById(id), 'v-board'), id).toBe(false);
  });
  it('«vis alt» åpner filtrene på Rute', () => {
    settFokus(true); fokusVisning('v-board'); veksleAlt();
    expect(foldet(document.getElementById('line-filter'), 'v-board')).toBe(false);
  });
});

describe('Reise (v1.218.641): neste handling, posisjon og stopp foran står; sammenligning og «utforsk videre» foldes; lista bare når handlingen er klar', () => {
  const bygg = (medHandling) => {
    document.getElementById('v-reise').innerHTML = '<div id="rs-hode"><span class="rs-brikke rs-pos">posisjon</span></div><div id="rs-topp"><section id="rs-hypotese"></section><div id="rs-innganger"></div>'
      + '<section id="rs-neste"><div class="rs-kort-boks">neste' + (medHandling ? '<div class="rs-knapper"><button class="rs-knapp cta-btn rs-knapp--hoved">Start</button></div>' : '') + '<div class="rs-utforsk">Eller utforsk videre</div></div></section></div>'
      + '<div id="rs-innhold-grp"><section id="rs-sammenlign">sammenlign</section><section id="rs-foran">stopp foran</section></div><section id="rs-kart"></section><section id="rs-alt"><ul class="rs-rader"><li>73</li></ul></section><div id="rs-valgtsted"></div><section id="rs-forløp">forløp</section>';
  };
  it('foldet: sammenligning, «utforsk videre» og alternativlista (når handlingen er klar)', () => {
    settFokus(true); bygg(true);
    for (const s of ['#rs-sammenlign', '.rs-utforsk', '#rs-alt']) expect(foldet(document.querySelector(s), 'v-reise'), s).toBe(true);
  });
  it('står: posisjon, neste handling, hypotesen om om bord, inngangene, stopp foran, kartet, «gå tilbake til posisjonen», forløpet', () => {
    settFokus(true); bygg(true);
    for (const s of ['#rs-hode', '.rs-pos', '#rs-neste', '#rs-hypotese', '#rs-innganger', '#rs-foran', '#rs-kart', '#rs-valgtsted', '#rs-forløp']) expect(foldet(document.querySelector(s), 'v-reise'), s).toBe(false);
  });
  it('uten en klar handling står alternativlista — den er alt brukeren har', () => {
    settFokus(true); bygg(false);
    expect(foldet(document.querySelector('#rs-alt'), 'v-reise')).toBe(false);
  });
});

describe('Utflukt får ingen Fokusvisning (v1.218.641): planlegging, ikke gjennomføring', () => {
  it('v-pakker og v-leisure har ikke fold-sett — «Gjennomførbarhet» og «oppdag» er sammenligning; selve turen gjennomføres i Rute/Underveis, som har Fokus', () => {
    expect(Object.keys(FOKUS_FOLD)).not.toEqual(expect.arrayContaining(['v-pakker']));
    expect(FOKUS_FOLD['v-pakker']).toBeUndefined();
    expect(FOKUS_FOLD['v-leisure']).toBeUndefined();
    fokusVisning('v-pakker');
    expect(document.documentElement.hasAttribute('data-fokus-har')).toBe(false);   // ingen «vis alt»-linje på en skjerm uten fold
  });
});
