/**
 * Langtrykk for å glemme et sted — og tilstanden som må overleve en render.
 *
 * Bedt om: «klikk og hold for å slette» på kortene under «dit du ofte skal».
 *
 * TRE BEGRENSNINGER FORMER HELE LØSNINGEN, og de ble funnet i koden før
 * noe ble skrevet:
 *
 *  1. SKJERMEN TEGNER PÅ NYTT HVERT SEKUND. `destBody.innerHTML` byttes i
 *     sin helhet (`auto.js:2271`), så en «avslørt ×» som bor i DOM-en er
 *     borte innen ett sekund — før fingeren rekker fram til den. Tilstanden
 *     må ligge UTENFOR markupen.
 *  2. `.auto-dest` ER EN `<button>`. En knapp inni en knapp er ugyldig HTML,
 *     og `track.js:1450` har alt skrevet ned nettopp det for chipsene — løst
 *     med en `<span>`-ramme rundt to knapper. Samme form her.
 *  3. LANGTRYKK FANTES IKKE I APPEN. Null treff på `pointerdown`,
 *     `touchstart` eller `contextmenu` før dette.
 *
 * OG ×-EN ER EN EKTE KNAPP HELE TIDEN, ikke noe som settes inn ved et
 * langtrykk. Et langtrykk har ingen vei inn for tastatur eller skjermleser;
 * en knapp som alltid er der, og som blir synlig når den får fokus, har det.
 * Gesten er en SNARVEI til den, ikke den eneste veien.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';

vi.mock('leaflet', () => ({ default: {} }));
vi.mock('../src/ui/mapIcons.js', () => ({
  makeStopIcon: vi.fn(), makeVehicleIcon: vi.fn(), makeRouteStopIcon: vi.fn(),
  mapHalo: vi.fn(() => '#fff'), sideVehicleSvg: vi.fn(() => '<svg/>'),
  SIDE_VEHICLE_MAX_PX: 38,
}));
vi.mock('../src/ui/mapCompass.js', () => ({ addCompass: vi.fn() }));
vi.mock('../src/views/spectate.js', () => ({ closeSpectatePanel: vi.fn() }));
vi.mock('../src/ui/log.js', () => ({ logMsg: vi.fn(), setDot: vi.fn() }));

import { kortHtml, SVEIP_LÅS_PX, FJERN_PX, sveipRetning, sveipForskyvning, sveipÅpent, _slettbar, _settSlettbar,
  _gjenopprettSlett, _bindKort, _settStoppForProve, _sveipAktiv, _settSveipAktiv } from '../src/views/auto.js';
import { loadFreq, saveFreq } from '../src/api/usage.js';

const T = (hh, mm) => new Date(2026, 9, 30, hh, mm, 0).getTime();
const rad = (kode, modus, farge) => ({
  lines: [{ code: kode, colour: farge }], frontText: 'Jernbanetorget',
  call: { serviceJourney: { line: { transportMode: modus, id: 'RUT:Line:' + kode } },
    quay: { publicCode: 'E' } },
});
const KORT = { name: 'Ekeberg camping', options: [
  { i: 0, d: rad('74', 'bus', 'e60000'), call: rad('74', 'bus', 'e60000').call,
    ms: T(8, 41), at: T(9, 6) }] };

const src = () => fs.readFileSync('src/views/auto.js', 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
const css = () => fs.readFileSync('src/style/settings.css', 'utf8');

describe('fiksturen selv', () => {
  it('har et kort å bygge', () => {
    expect(kortHtml(KORT, 0)).toMatch(/Ekeberg camping/);
  });
});

describe('kortet er en ramme med to knapper', () => {
  /* FØR-BILDET. Kortet var en bar `<button>` uten ramme og uten ×. */
  it('har en slettekapp ved siden av, ikke inni', () => {
    const h = kortHtml(KORT, 0);
    expect(h).toMatch(/class="auto-dest-rad"/);
    expect(h).toMatch(/class="auto-dest-del"/);
  });

  /* EN KNAPP INNI EN KNAPP ER UGYLDIG HTML, og `track.js:1450` har alt
   * skrevet ned hvorfor. Dette binder at ×-en ikke havnet der. */
  it('og ×-en ligger ikke inne i kortets egen knapp', () => {
    const h = kortHtml(KORT, 0);
    const kort = h.slice(h.indexOf('class="nearby-btn auto-dest"'));
    expect(kort.slice(0, kort.indexOf('</button>'))).not.toMatch(/auto-dest-del/);
  });

  /* OG DEN SIER HVA DEN GLEMMER. «slett» alene er den generiske etiketten
   * `favs.js` har — en skjermleser får da vite at noe slettes, ikke hva. */
  it('og sier hvilket sted den glemmer', () => {
    /* FORANKRET PÅ ×-ENS EGEN ETIKETT. Første utgave søkte i hele kortet, og
     * traff kortets egen «reis til Ekeberg camping» — så mutanten som
     * fjernet ×-ens aria-label OVERLEVDE. Fjerde gang i denne økta at et
     * søk traff feil element. */
    document.body.innerHTML = kortHtml(KORT, 0);
    const x = document.querySelector('.auto-dest-del');
    expect(x.getAttribute('aria-label')).toMatch(/Ekeberg camping/);
    expect(x.getAttribute('aria-label')).toMatch(/Fjern/);
  });

  // Navnet må følge med til handleren uten at den må lete i teksten.
  it('og bærer navnet som data, ikke som tekst å lese tilbake', () => {
    expect(kortHtml(KORT, 0)).toMatch(/data-glem="Ekeberg camping"/);
  });

  /* OG ID-EN. `usesOf` foretrekker stopp-id framfor navnet når den avgjør om
   * kortet skal vises (`usage.js:153`); slettingen må kunne bruke den samme,
   * ellers er en oppføring som ble FUNNET på id utilgjengelig for sletting
   * uansett hva den heter. Rapportert mot v1.186.0. */
  it('og stopp-id-en, som er den visningen foretrekker', () => {
    const medId = { ...KORT, id: 'NSR:StopPlace:58' };
    expect(kortHtml(medId, 0)).toMatch(/data-glem-id="NSR:StopPlace:58"/);
    // Og et sted uten id bærer ikke et tomt attributt.
    expect(kortHtml(KORT, 0)).not.toMatch(/data-glem-id/);
  });
});

describe('tilstanden overlever at skjermen tegnes på nytt', () => {
  /* PÅSTANDEN SOM BÆRER HELE LØSNINGEN.
   *
   * Skjermen tegner hvert sekund. Lå «hvilket kort er åpnet» i markupen,
   * ville ×-en forsvunnet før fingeren rakk fram — og feilen ville sett ut
   * som at langtrykket ikke virket. */
  it('bor i modulen, ikke i HTML-en', () => {
    _settSlettbar('Ekeberg camping');
    expect(_slettbar()).toBe('Ekeberg camping');
    // En ny render bygger den samme strengen; tilstanden er ikke i den.
    expect(kortHtml(KORT, 0)).not.toMatch(/vis-slett/);
    expect(_slettbar()).toBe('Ekeberg camping');
    _settSlettbar(null);
    expect(_slettbar()).toBeNull();
  });

  /* ETT KORT AV GANGEN. To åpne ×-er er to spørsmål stilt samtidig. */
  it('og bare ett kort er åpent av gangen', () => {
    _settSlettbar('Ekeberg camping');
    _settSlettbar('Jernbanetorget');
    expect(_slettbar()).toBe('Jernbanetorget');
    _settSlettbar(null);
  });

  /* Og renderen må FAKTISK legge klassen på etter hver tegning — ellers er
   * tilstanden riktig og skjermen viser den ikke. Femte gang i denne økta at
   * det er kallestedet som bærer. */
  /* OG GJENOPPRETTINGEN KJØRES, ikke bare finnes.
   *
   * TRE UTGAVER AV DENNE TOK FEIL FØR, og alle bandt kildetekst: et
   * tegnvindu etter `destBody.innerHTML`, så nærheten mellom `_slettbarNavn`
   * og `vis-slett`, så oppslaget på `data-rad`. Den andre OVERLEVDE at hele
   * gjenopprettingen ble slått av, fordi langtrykk-handleren nevner begge
   * ordene noen linjer under.
   *
   * En vakt kan ikke bindes av et søk i en fil. Den må kjøres. */
  it('og gjenopprettingen legger klassen tilbake etter en tegning', () => {
    document.body.innerHTML = '<div id="b">'
      + kortHtml({ name: 'A', options: KORT.options }, 0)
      + kortHtml({ name: 'B', options: KORT.options }, 1) + '</div>';
    const b = document.getElementById('b');
    _settSlettbar('B');
    _gjenopprettSlett(b);
    expect(b.querySelector('[data-rad="B"]').classList.contains('vis-slett')).toBe(true);
    expect(b.querySelector('[data-rad="A"]').classList.contains('vis-slett')).toBe(false);
    _settSlettbar(null);
  });

  // Og et kort som er borte fra lista glemmes: en tilstand som peker på
  // ingenting ville holdt den neste gesten ute.
  it('og glemmer et kort som ikke er der lenger', () => {
    document.body.innerHTML = '<div id="b">' + kortHtml(KORT, 0) + '</div>';
    _settSlettbar('Finnes ikke');
    _gjenopprettSlett(document.getElementById('b'));
    expect(_slettbar()).toBeNull();
  });
});

/* ── GESTEN, KJØRT ────────────────────────────────────────────────────
 *
 * Kildetekst-testene her var for svake: de krevde at ordene `pointermove` og
 * `HOLD_SLARK_PX` fantes i fila, og mutanten som FJERNET avbruddet overlevde
 * dem — ordene sto der fortsatt, i lytteren og i konstanten.
 */
describe('gesten: sveip venstre (v1.218.349)', () => {
  const sett = (navn) => {
    document.body.innerHTML = '<div id="b">'
      + kortHtml({ name: navn || 'Ekeberg camping', options: KORT.options }, 0) + '</div>';
    return document.getElementById('b');
  };
  const peker = (el, type, x, y) => el.dispatchEvent(new (window.PointerEvent
    || window.MouseEvent)(type, { bubbles: true, clientX: x || 0, clientY: y || 0 }));
  const sveip = (kort, fra, til, y = 100) => {
    peker(kort, 'pointerdown', fra, y);
    for (let x = fra; x >= til; x -= 10) peker(kort, 'pointermove', x, y);
    peker(kort, 'pointerup', til, y);
  };
  const åpen = (b, navn) => b.querySelector('[data-rad="' + (navn || 'Ekeberg camping') + '"]').classList.contains('vis-slett');

  beforeEach(() => { _settSlettbar(null); _settStoppForProve({ name: 'Mortensrud', id: 'NSR:StopPlace:1' }); });
  afterEach(() => _settStoppForProve(null));

  it('ren: retningen låses først etter terskelen, og vannrett vinner når |dx| > |dy|', () => {
    expect(sveipRetning(3, 2)).toBe('vent');
    expect(sveipRetning(-SVEIP_LÅS_PX - 1, 2)).toBe('vannrett');
    expect(sveipRetning(2, SVEIP_LÅS_PX + 1)).toBe('loddrett');
    expect(sveipRetning(-20, 20)).toBe('loddrett');          // likt: skroll vinner
    expect(sveipRetning(NaN, 5)).toBe('vent');
  });
  it('ren: forskyvningen følger fingeren, men aldri utenfor 0…−FJERN_PX; halvveis åpner', () => {
    expect(sveipForskyvning(0, -30)).toBe(-30);
    expect(sveipForskyvning(0, -500)).toBe(-FJERN_PX);
    expect(sveipForskyvning(0, 40)).toBe(0);
    expect(sveipForskyvning(-FJERN_PX, 30)).toBe(-FJERN_PX + 30);   // fra åpent, tilbake
    expect(sveipÅpent(-FJERN_PX / 2)).toBe(true);
    expect(sveipÅpent(-FJERN_PX / 2 + 1)).toBe(false);
  });

  it('et sveip venstre langt nok åpner «Fjern»', () => {
    const b = sett();
    _bindKort(b, []);
    sveip(b.querySelector('.auto-dest'), 300, 200);
    expect(åpen(b)).toBe(true);
    expect(_slettbar()).toBe('Ekeberg camping');
  });
  it('et kort sveip (under halvveis) snapper tilbake', () => {
    const b = sett();
    _bindKort(b, []);
    sveip(b.querySelector('.auto-dest'), 300, 300 - FJERN_PX / 2 + 8);
    expect(åpen(b)).toBe(false);
  });
  it('en loddrett dragning er skroll: åpner ikke', () => {
    const b = sett();
    _bindKort(b, []);
    const kort = b.querySelector('.auto-dest');
    peker(kort, 'pointerdown', 300, 100);
    for (let y = 100; y <= 220; y += 10) peker(kort, 'pointermove', 300 - 2, y);
    peker(kort, 'pointerup', 298, 220);
    expect(åpen(b)).toBe(false);
  });
  it('en skråstrek som starter loddrett og ender vannrett åpner heller ikke (retningen er låst)', () => {
    const b = sett();
    _bindKort(b, []);
    const kort = b.querySelector('.auto-dest');
    peker(kort, 'pointerdown', 300, 100);
    peker(kort, 'pointermove', 299, 120);     // låst: loddrett
    for (let x = 290; x >= 150; x -= 10) peker(kort, 'pointermove', x, 120);
    peker(kort, 'pointerup', 150, 120);
    expect(åpen(b)).toBe(false);
  });
  it('et vanlig trykk åpner ikke, og navigerer', () => {
    const b = sett();
    const reiser = [];
    window._useRouteDir = (d) => reiser.push(d);
    _bindKort(b, [{ name: 'Ekeberg camping', id: null, options: KORT.options }]);
    const kort = b.querySelector('.auto-dest');
    peker(kort, 'pointerdown', 10, 10); peker(kort, 'pointerup', 10, 10);
    kort.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    expect(åpen(b)).toBe(false);
    expect(reiser).toHaveLength(1);   // trykket navigerer (stoppet er satt i fikstur)
    delete window._useRouteDir;
  });
  it('sveipet navigerer ikke (slippet svelges)', () => {
    const b = sett();
    const reiser = [];
    window._useRouteDir = (d) => reiser.push(d);
    _bindKort(b, [{ name: 'Ekeberg camping', id: null, options: KORT.options }]);
    const kort = b.querySelector('.auto-dest');
    sveip(kort, 300, 200);
    kort.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    expect(reiser).toHaveLength(0);
    delete window._useRouteDir;
  });
  it('trykk på kortet mens «Fjern» står åpent lukker det, uten å navigere', () => {
    const b = sett();
    const reiser = [];
    window._useRouteDir = (d) => reiser.push(d);
    _bindKort(b, [{ name: 'Ekeberg camping', id: null, options: KORT.options }]);
    const kort = b.querySelector('.auto-dest');
    sveip(kort, 300, 200);
    kort.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));   // slippet
    kort.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));   // et ekte trykk
    expect(åpen(b)).toBe(false);
    expect(_slettbar()).toBeNull();
    expect(reiser).toHaveLength(0);
    delete window._useRouteDir;
  });
  it('sveip tilbake (høyre) fra åpent lukker', () => {
    const b = sett();
    _bindKort(b, []);
    const kort = b.querySelector('.auto-dest');
    sveip(kort, 300, 200);
    expect(åpen(b)).toBe(true);
    peker(kort, 'pointerdown', 200, 100);
    for (let x = 200; x <= 320; x += 10) peker(kort, 'pointermove', x, 100);
    peker(kort, 'pointerup', 320, 100);
    expect(åpen(b)).toBe(false);
  });

  /* ETT KORT AV GANGEN. En fikstur med ett element kan ikke se en regel om to. */
  it('og et nytt sveip lukker det forrige', () => {
    document.body.innerHTML = '<div id="b">'
      + kortHtml({ name: 'A', options: KORT.options }, 0)
      + kortHtml({ name: 'B', options: KORT.options }, 1) + '</div>';
    const b = document.getElementById('b');
    _bindKort(b, []);
    const kort = b.querySelectorAll('.auto-dest');
    sveip(kort[0], 300, 200);
    expect(åpen(b, 'A')).toBe(true);
    sveip(kort[1], 300, 200);
    expect(åpen(b, 'A')).toBe(false);
    expect(åpen(b, 'B')).toBe(true);
  });

  /* OG «FJERN» GLEMMER STEDET. Hele veien: historikken skrives, og raden
   * forsvinner uten at resten av skjermen tegnes om — «ro er regelen». */
  it('og «Fjern» glemmer stedet', () => {
    localStorage.clear();
    /* SKRIVEMÅTEN ER ULIK MED VILJE: historikken har «Ekeberg camping, Oslo», kortet heter «Ekeberg camping». */
    saveFreq('arr', [{ name: 'Ekeberg camping, Oslo', count: 3, lastUsed: Date.now() },
      { name: 'Jernbanetorget', count: 9, lastUsed: Date.now() }]);
    const b = sett();
    _bindKort(b, []);
    const knapp = b.querySelector('.auto-dest-del');
    expect(knapp.textContent).toBe('Fjern');
    knapp.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    expect(loadFreq('arr').map(p => p.name)).toEqual(['Jernbanetorget']);
    expect(b.querySelector('.auto-dest-rad')).toBeNull();
    expect(_slettbar()).toBeNull();
  });

  /* OG ID-EN NÅR HELE VEIEN FRAM: oppføringen heter noe helt annet enn kortet, så id-en er det eneste som finner den. */
  it('og id-en når hele veien fram til glemSted', () => {
    localStorage.clear();
    saveFreq('arr', [{ name: 'Et helt annet navn', count: 3, lastUsed: Date.now(), stopId: 'NSR:StopPlace:58' }]);
    document.body.innerHTML = '<div id="b">'
      + kortHtml({ name: 'Ryen T', id: 'NSR:StopPlace:58', options: KORT.options }, 0) + '</div>';
    const b = document.getElementById('b');
    _bindKort(b, []);
    b.querySelector('.auto-dest-del').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    expect(loadFreq('arr')).toHaveLength(0);
  });
});

/* v1.218.351 — SETT PÅ SKJERMOPPTAK: kortet «blafret» hvert sekund. 1 Hz-tegningen bygger kortene på nytt; det nye elementet
 * startet i hvile (translateX 0) og en alltid-på overgang animerte det opp til åpen igjen hver gang. Og et sveip under fingeren
 * ble revet ut av hendene når DOM-en ble byttet. */
describe('sveipet er rolig over 1 Hz-tegningen', () => {
  const sett = () => { document.body.innerHTML = '<div id="b">' + kortHtml(KORT, 0) + '</div>'; return document.getElementById('b'); };
  const peker = (el, type, x, y) => el.dispatchEvent(new (window.PointerEvent || window.MouseEvent)(type, { bubbles: true, clientX: x || 0, clientY: y || 0 }));
  beforeEach(() => { _settSlettbar(null); _settSveipAktiv(false); _settStoppForProve({ name: 'Mortensrud', id: 'NSR:StopPlace:1' }); });
  afterEach(() => { _settStoppForProve(null); _settSveipAktiv(false); });

  it('gjenopprettingen etter en tegning åpner raden UTEN overgang (ingen `animer`)', () => {
    const b = sett();
    _settSlettbar('Ekeberg camping');
    _gjenopprettSlett(b);
    const rad = b.querySelector('.auto-dest-rad');
    expect(rad.classList.contains('vis-slett')).toBe(true);
    expect(rad.classList.contains('animer')).toBe(false);
  });
  it('CSS: overgangen står bare under `.animer`, aldri på kortet i hvile', () => {
    const c = css();
    const hvile = c.slice(c.indexOf('#v-auto .auto-dest-rad .auto-dest{'), c.indexOf('}', c.indexOf('#v-auto .auto-dest-rad .auto-dest{')));
    expect(hvile).not.toMatch(/transition/);
    const del = c.slice(c.indexOf('#v-auto .auto-dest-del{'), c.indexOf('}', c.indexOf('#v-auto .auto-dest-del{')));
    expect(del).not.toMatch(/transition/);
    expect(c).toMatch(/\.auto-dest-rad\.animer \.auto-dest\{ transition:transform/);
  });
  it('sveipet er «aktivt» mens fingeren er nede etter låst retning, og ikke etterpå', () => {
    const b = sett();
    _bindKort(b, []);
    const kort = b.querySelector('.auto-dest');
    expect(_sveipAktiv()).toBe(false);
    peker(kort, 'pointerdown', 300, 100);
    expect(_sveipAktiv()).toBe(false);                       // ennå ikke låst som sveip
    for (let x = 300; x >= 250; x -= 10) peker(kort, 'pointermove', x, 100);
    expect(_sveipAktiv()).toBe(true);
    peker(kort, 'pointerup', 250, 100);
    expect(_sveipAktiv()).toBe(false);
  });
  it('en loddrett dragning gjør ikke sveipet aktivt (skroll skal ikke fryse tegningen)', () => {
    const b = sett();
    _bindKort(b, []);
    const kort = b.querySelector('.auto-dest');
    peker(kort, 'pointerdown', 300, 100);
    for (let y = 100; y <= 160; y += 10) peker(kort, 'pointermove', 298, y);
    expect(_sveipAktiv()).toBe(false);
  });
  it('sikkerhet: et glemt sveip utløper (ikke frosset for alltid)', () => {
    vi.useFakeTimers(); _settSveipAktiv(true);
    expect(_sveipAktiv()).toBe(true);
    vi.advanceTimersByTime(5100);
    expect(_sveipAktiv()).toBe(false);
    vi.useRealTimers();
  });
  it('brukerens lukking animerer (`animer`), og tegningen hopper over kortene mens sveipet pågår', () => {
    const b = sett();
    _bindKort(b, [{ name: 'Ekeberg camping', id: null, options: KORT.options }]);
    const kort = b.querySelector('.auto-dest'), rad = b.querySelector('.auto-dest-rad');
    rad.classList.add('vis-slett'); _settSlettbar('Ekeberg camping');          // åpen uten sveip: bare lukkingen kan sette `animer`
    kort.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    expect(rad.classList.contains('vis-slett')).toBe(false);
    expect(rad.classList.contains('animer')).toBe(true);
    const src = fs.readFileSync('src/views/auto.js', 'utf8');
    expect(src).toMatch(/if \(destBody && !_sveipAktiv\(\)\) \{\n    destBody\.innerHTML = _reiseInfo/);
    expect(src).toMatch(/if \(!_sveipAktiv\(\)\) \{ _gjenopprettSlett\(destBody\); _bindKort\(destBody, dests\); \}/);
  });
});

describe('og iOS åpner ikke sin egen meny midt i gesten', () => {
  /* `-webkit-touch-callout` fantes ingen steder i repoet. Uten den svarer
   * Safari på et langtrykk med systemets kontekstmeny, og gesten er død på
   * den ene plattformen appen er bygget for. */
  it('kortet slår av callout og tekstvalg', () => {
    const blokk = css().slice(css().indexOf('#v-auto .auto-dest{'));
    const regel = blokk.slice(0, blokk.indexOf('}'));
    expect(regel).toMatch(/-webkit-touch-callout:\s*none/);
    expect(regel).toMatch(/user-select:\s*none/);
  });

  /* Og ×-en er stor nok til en finger. 44 px er gulvet kortet selv har
   * (`settings.css:710`), og `track.css:233` er et målt bevis på hva som
   * skjer når trykkflater er mindre enn de ser ut. */
  it('og «Fjern»-flaten er fingerstor og ligger bak kortet, uten å krympe det', () => {
    const c = css();
    const i = c.indexOf('#v-auto .auto-dest-del{');
    expect(i).toBeGreaterThan(-1);
    const r = c.slice(i, c.indexOf('}', i));
    expect(r).toMatch(/position:absolute;[^}]*width:88px/);
    expect(r).toMatch(/opacity:0/);
    expect(c).toMatch(/\.vis-slett \.auto-dest,[\s\S]*?transform:translateX\(-88px\)/);
    expect(c).toMatch(/touch-action:pan-y/);
    expect(c).not.toMatch(/\.auto-dest-del\{\s*flex:0 0 0/);
  });

  /* TASTATUR NÅR DEN UTEN Å VITE OM NOE LANGTRYKK. Det er hele grunnen til
   * at ×-en er en ekte knapp hele tiden. */
  it('og blir synlig når den får fokus', () => {
    expect(css()).toMatch(/\.auto-dest-del:focus-visible/);
  });
});
