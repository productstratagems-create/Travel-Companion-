import { tellVist } from '../api/knappebruk.js';
import { åpneTakk } from './takkModal.js';
import config from '../config.js';
import { state } from '../state.js';
import { fokusVisning } from '../fokus.js';
import { addFav } from './favs.js';
import { storage } from '../storage.js';
import { fraTider, settFraTid, KLOKKESLETT_VALG } from '../fraTider.js';
import { søkHjemStopp } from '../hjemover.js';
import { kontekstStopp, leggTilStopp, fjernStopp, foretrukket, settForetrukket, fjernForetrukket, slettKontekst, KONTEKSTER } from '../reisekontekst.js';
import { lesSagt } from '../profil.js';
import { lastHånd, HÅND_HENDELSE } from '../haand.js';
import { fastSvar } from '../fasteStopp.js';
import { esc } from './fmt.js';
import { dinRuteValg } from '../dinRute.js';
import { renderBoardProfileSwitcher, setActiveRoute, syncRouteFields } from '../views/settings.js';
import { loadAutoMode, saveAutoMode, startSkjermLagret, hvorErDu } from '../geo.js';
import { loadReturn, returnDir, returnWindow, shouldSwitch, skipToday, loadSkip } from '../api/returnTrip.js';
import { routeShareUrl, canShare } from './shareRoute.js';
import { confirmTap } from './confirm.js';
import { stopSelRefresh } from '../views/selected.js';
import { plasserMeny, MENY_GAP } from './menyPlass.js';
import { bindAutoTopp } from './autoTopp.js';
import { aktiverReisekort } from './reisekort.js';
import { toggleSpectatePanel, closeSpectatePanel } from '../views/spectate.js';

/** Every ⋮ on the page, on whichever screen is showing. */
function _moreBtns() { return document.querySelectorAll('[data-more]'); }

export function closeBoardMenu() {
  const menu = document.getElementById('board-more-menu');
  if (menu) menu.style.display = 'none';
  _moreBtns().forEach(b => b.setAttribute('aria-expanded', 'false'));
}

/** Knappen som sist åpnet menyen — fokus går tilbake dit ved Escape. */
let _åpnetAv = null;
let _lyttere = false;

/* LUKK UTENFOR OG MED ESCAPE.
 *
 * Rapportert: menyen dekket ⋮-knappen, og den knappen var eneste vei ut.
 * Registrert første gang menyen åpnes, så de virker uansett hvem som kaller.
 * Trykket utenfor svelges ikke: det du trykket på virker som vanlig. */
function _meldPåLyttere() {
  if (_lyttere || typeof document === 'undefined') return;
  _lyttere = true;
  document.addEventListener('click', e => {
    const menu = document.getElementById('board-more-menu');
    if (!menu || menu.style.display !== 'flex') return;
    const t = e.target;
    if (!t || !t.closest) return;
    if (t.closest('#board-more-menu') || t.closest('[data-more]') || t.closest('#header-profile-chip')) return;
    closeBoardMenu();
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    const menu = document.getElementById('board-more-menu');
    if (!menu || menu.style.display !== 'flex') return;
    closeBoardMenu();
    if (_åpnetAv && _åpnetAv.focus) _åpnetAv.focus();
  });
}

/**
 * @param {Element} [knapp] knappen som åpnet menyen. Menyen ankres under den.
 */
/** Menyen under/over knappen, forankret til KNAPPENS side (v1.218.394): knapp i venstre halvdel → venstre kant i linje, ellers høyre. Rapportert: ⚙ ved venstre kant åpnet menyen ut over skjermen. Ren. */
export function forankreMeny(r, vinduBredde) {
  const venstre = (r.left + r.right) / 2 < vinduBredde / 2;
  return venstre ? { venstre: Math.max(8, Math.round(r.left)), høyre: null } : { venstre: null, høyre: Math.max(8, Math.round(vinduBredde - r.right)) };
}
export function toggleBoardMenu(knapp) {
  const menu = document.getElementById('board-more-menu');
  if (!menu) return;
  const open = menu.style.display === 'none' || !menu.style.display;
  /* UNDER KNAPPEN SOM ÅPNET DEN. Menyen sto på en fast `top:4.2rem`; som
   * installert app ligger headeren lavere (statuslinja, notchen), og menyen
   * la seg oppå ⋮-knappen. Én regel framfor et tall per skjerm og visning.
   * Uten knapp gjelder CSS-ens plass som før. */
  const el = knapp && knapp.getBoundingClientRect ? knapp : null;
  if (open && el) {
    const r = el.getBoundingClientRect();
    menu.style.top = Math.round(r.bottom + MENY_GAP) + 'px'; menu.style.bottom = 'auto'; menu.style.maxHeight = '';
    const f = forankreMeny(r, window.innerWidth);
    menu.style.left = f.venstre != null ? f.venstre + 'px' : 'auto'; menu.style.right = f.høyre != null ? f.høyre + 'px' : 'auto';
    menu.style.maxWidth = 'calc(100vw - 16px)';
  }
  if (open) { _åpnetAv = el; _meldPåLyttere(); }
  menu.style.display = open ? 'flex' : 'none';
  // Når menyen ikke får plass under knappen (kartet øverst gir ⋮ en lav plassering): over knappen, ellers rulles den (v1.218.340).
  if (open && el) {
    const r = el.getBoundingClientRect(), p = plasserMeny(r, menu.scrollHeight, window.innerHeight);
    if (p.maxHøyde != null) menu.style.maxHeight = p.maxHøyde + 'px';
    if (p.side === 'over') { menu.style.top = 'auto'; menu.style.bottom = Math.round(window.innerHeight - r.top + MENY_GAP) + 'px'; }
  }
  _moreBtns().forEach(b => b.setAttribute('aria-expanded', open ? 'true' : 'false'));
  // Chipen styrer samme meny, så den bærer samme tilstand.
  const chip = document.getElementById('header-profile-chip');
  if (chip) chip.setAttribute('aria-expanded', open ? 'true' : 'false');
  if (open) {
    renderBoardProfileSwitcher();
    // Decided on each opening rather than once: the route changes, and an
    // item that quietly does nothing is worse than no item.
    // ONE decision about this item, in one place. «Del denne tavla» is the
    // only entry that is about the screen you are standing on — v1.105.0
    // exists because a banner was global, and a menu item that means nothing
    // on underveis is the same fault, smaller. A second rule in CSS would
    // have lost to this inline style anyway.
    const board = document.getElementById('v-board');
    const onBoard = !board || board.style.display !== 'none';
    const share = document.getElementById('share-btn');
    if (share) share.style.display = (onBoard && canShare(config.dirs[state.dIdx])) ? 'flex' : 'none';
    const msg = document.getElementById('share-msg');
    if (msg) { msg.style.display = 'none'; msg.textContent = ''; }
  }
}

/**
 * Hand the board to someone else.
 *
 * Three ways down, in the order that respects the platform: the phone's own
 * share sheet when it has one — that is where the reader picks between SMS,
 * Signal and the rest — then the clipboard with the same «✓ kopiert» wording
 * copyJourneyId already uses, then the address itself so it can still be
 * copied by hand. The last one is not a nicety: a clipboard write can be
 * refused, and a share button that fails silently is worse than a plain URL.
 */
function shareBoard() {
  const dir = config.dirs[state.dIdx];
  const url = routeShareUrl(dir);
  const msg = document.getElementById('share-msg');
  const show = (text) => {
    if (!msg) return;
    msg.textContent = text;
    msg.style.display = 'block';
  };
  if (!url) { show('Sett en destinasjon først.'); return; }

  const title = dir.from + ' → ' + dir.to;
  if (navigator.share) {
    navigator.share({ title, text: title, url })
      // A cancelled share sheet rejects, and that is not a failure — the
      // reader changed their mind, and telling them so would be noise.
      .catch(() => {});
    return;
  }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url)
      .then(() => show('✓ lenke kopiert'))
      .catch(() => show(url));
    return;
  }
  show(url);
}

/**
 * Browser history.
 *
 * Every screen change pushes an entry, so a back-swipe moves between screens
 * instead of leaving the app — which is what it used to do, from every screen,
 * and is far more noticeable now the app installs standalone.
 *
 * The URL never changes: entries carry the view id in history.state only. The
 * `?from=&to=` deep link and the GitHub Pages subpath both keep working
 * untouched, and there is no route table to keep in sync.
 */
const HISTORY_FALLBACK = 'v-board';

// Suppressed during startup (before the landing view is stamped) and while a
// popstate is being applied — restoring a view must not push a new entry.
let _pushEnabled = false;

// How many entries we have pushed on top of our own landing entry. Lets
// goBack() tell "there is a screen behind this one" from "behind this is
// whatever the user was doing before they opened the app".
let _depth = 0;

/**
 * Some screens only exist while the state behind them does. Landing on
 * "underveis" with no journey, because the entry outlived a cleared journey,
 * would show an empty shell.
 */
function _reachable(id) {
  if (id === 'v-selected') return !!state.sel;
  if (id === 'v-track')    return !!state.jny;
  return true;
}

// What each screen needs in order to be live rather than merely visible.
// These mirror the in-page back buttons below.
const _enter = {
  'v-board':    () => window._startBoard && window._startBoard(),
  'v-selected': () => window._renderSelected && window._renderSelected(),
  'v-track':    () => window._renderTrack && window._renderTrack(),
  'v-settings': () => window._showSettings && window._showSettings(),
  'v-prefs':    () => window._showPrefs && window._showPrefs(),
  'v-prefs-test': () => window._showPrefs && window._showPrefs(),   // testing og måling (v1.218.416): samme id-er, samme tegning
  'v-saved':    () => window._renderSaved && window._renderSaved(),
  'v-leisure':  () => window._renderExplore && window._renderExplore(),
  'v-pakker':   () => window._startPakker && window._startPakker(),
  'v-reise':    () => window._startReise && window._startReise(),
  'v-hjem':     () => window._startHjem && window._startHjem(),
  // Reset first, like both other doors into this screen already do. Without
  // it a restore repainted the stop you were at when you left, with times
  // that had aged — and this screen's whole claim is "from where you are".
  'v-auto':     () => {
    window._resetAuto && window._resetAuto();
    window._renderAuto && window._renderAuto();
  },
};

/**
 * The four screens the fixed menu moves between.
 *
 * Reported: "savner å kunne navigere tilbake til auto-reise boardet". There
 * was no way back — the ⋯ entry that looked like a door was a switch, and
 * with the mode already on, tapping it turned auto-reise OFF.
 *
 * Underneath that, the app conflated two different things: GOING to a screen,
 * and CHOOSING it as the one the app opens on. While navigation wrote itself
 * down as a preference, you could not move around without changing how the
 * app would greet you next time. This menu only navigates. The mode flags
 * keep their meaning — which screen the app OPENS on — and are set where they
 * belong: ⚡ on the auto-reise screen turns that mode off.
 */
export const NAV_ITEMS = [
  { view: 'v-board',   icon: '🚉', label: 'rute' },   // «Tavla endres til Rute» (v1.218.127): ruten du har valgt, A → B
  { view: 'v-auto',    icon: '⚡', label: 'auto-reise' },
  // Bare mens en reise er underveis (v1.218.118, `navSynlig`).
  { view: 'v-track',   icon: '🚆', label: 'underveis' },
  // Helt til høyre, bare når valgt i innstillinger (v1.218.123).
  { view: 'v-autotavle', icon: '🧪', label: 'auto-tavle' },
  // Utflukt (dagsturer) tok plassen til «ett bytte unna» i menylinjen; valget står i innstillinger (`utfluktIMeny`). Ett bytte unna bor under innstillinger.
  { view: 'v-pakker', icon: '🥾', label: 'utflukt' },
  // REISE (eksperiment, valgfri): én samlet, situasjonsbevisst reisevisning. Skjult som standard; skrus på i innstillinger (`reiseIMeny`).
  { view: 'v-reise', icon: '🧳', label: 'reise' },
  // HJEM (v1.218.474): oversiktsflate (chips, mest brukt, dine reiser, nylige), valgfri.
  { view: 'v-hjem', icon: '🏠', label: 'hjem' },
  // VELG RUTE (v1.218.476): fra/til-skjemaet (`#v-settings`) som valg i menylinja.
  { view: 'v-settings', icon: '📍', label: 'velg rute' },
  // ALLE SKJERMER ER MULIGE VALG (v1.218.370): lagret, utforsk og ett bytte unna står også i menylinjen når du velger dem.
  { view: 'v-saved', icon: '★', label: 'lagret' },
  { view: 'v-leisure', icon: '🌟', label: 'utforsk' },
  { view: 'v-bytte', icon: '🧭', label: 'ett bytte unna' },
  // REISEKORT (v1.218.396): Auto-tavlas innhold i et bunnkort som trekkes trinnløst over et fullskjerms kart. En modus av Auto-tavle, som «ett bytte unna».
  { view: 'v-reisekort', icon: '🗺️', label: 'reisekort' },
  // AUTO-KORT (v1.218.402): Auto-reises innhold i bunnkortet over fullskjerms kart, som Reisekort er for Auto-tavle. En modus av Auto-reise.
  { view: 'v-autokort', icon: '🚏', label: 'auto-kort' },
  // AUTO-RUTE (v1.218.404): Rutes innhold i bunnkortet over fullskjerms kart. En modus av Rute.
  { view: 'v-autorute', icon: '🛤️', label: 'auto-rute' },
];

const AUTOTAVLE_MENY_KEY = 't.autoTavleIMeny';
const UTFLUKT_MENY_KEY = 't.utfluktIMeny';
export const UTFLUKT_STANDARD = true;
const REISE_MENY_KEY = 't.reiseIMeny';
export const REISE_STANDARD = false;
const AUTOREISE_MENY_KEY = 't.autoReiseIMeny';
/* STANDARD (v1.218.182): Auto-reise AV, Auto-tavle PÅ. Fravær = standard;
   et valg lagres uttrykkelig ('på'/'av'), så det overlever en ny standard. */
export const AUTOREISE_STANDARD = false;
export const AUTOTAVLE_STANDARD = true;
const lesValg = (key, std) => { const v = storage.get(key); return v === 'på' ? true : v === 'av' ? false : std; };

/**
 * MENYLINJEN: ÉN LISTE (v1.218.370). Bestilt: «alle skjermer som mulige valg inn på menylinjen — men maks fem + Underveis. Underveis kommer automatisk opp når en reise er valgt.»
 * Før: fire på/av-valg (Auto-reise, Auto-tavle, Utflukt, Reise) og Rute som alltid sto. Nå velges hvilke som helst av skjermene under, høyst `MENY_MAKS`; Underveis er utenfor tallet
 * og styres av om en reise er i gang (`_reachable`). Uten et lagret valg leses de gamle på/av-valgene som utgangspunkt (Rute + de som sto på), så ingen mister menyen sin.
 */
export const MENY_MAKS = 5;   // v1.218.476: fem valgfrie (bestilt; var tre siden v1.218.383). Smalere avstand og etiketter ved mange punkt (`app-nav--tett`/`--trang`)
const ARV_MAKS = 3;   // den gamle på/av-standarden (v1.218.383) endres ikke: den som aldri har valgt selv får fortsatt høyst tre
export const MENY_SKJERMER = Object.freeze(['v-board', 'v-auto', 'v-autotavle', 'v-pakker', 'v-reise', 'v-saved', 'v-leisure', 'v-bytte', 'v-reisekort', 'v-autokort', 'v-autorute', 'v-hjem', 'v-settings']);
const MENY_KEY = 't.menyValg';
/**
 * STANDARD MENY (v1.218.405, bestilt med skjermbilde: «Dette skal være default menyen»): Auto-rute og Reisekort, i den rekkefølgen. Auto-rute kommer først når onboardingen er besvart (som Rute),
 * så en ny bruker ser bare Reisekort til da. Før (v1.218.373): Auto-tavle, Rute, Utflukt.
 */
export const MENY_STANDARD = Object.freeze(['v-hjem', 'v-settings', 'v-autorute', 'v-reisekort']);   // v1.218.479 (bestilt med skjermbilde): Hjem · Velg rute · Auto-rute · Reisekort
/** Den gamle standarden og rekkefølgen, bare for dem som har lagret de gamle på/av-valgene (ingen mister menyen sin). */
const MENY_ARV = Object.freeze(['v-autotavle', 'v-board', 'v-pakker', 'v-auto', 'v-reise']);
function _arvetMeny() {
  // Uten noen lagrede på/av-valg (ny profil, eller aldri rørt): den nye standarden.
  let harGamle = false; try { harGamle = [AUTOREISE_MENY_KEY, AUTOTAVLE_MENY_KEY, UTFLUKT_MENY_KEY, REISE_MENY_KEY].some(k => storage.get(k) != null && storage.get(k) !== ''); } catch { /* */ }
  if (!harGamle) return [...MENY_STANDARD].slice(0, MENY_MAKS);
  const på = { 'v-board': true, 'v-auto': lesValg(AUTOREISE_MENY_KEY, AUTOREISE_STANDARD), 'v-autotavle': lesValg(AUTOTAVLE_MENY_KEY, AUTOTAVLE_STANDARD), 'v-pakker': lesValg(UTFLUKT_MENY_KEY, UTFLUKT_STANDARD), 'v-reise': lesValg(REISE_MENY_KEY, REISE_STANDARD) };
  return MENY_ARV.filter(v => på[v]).slice(0, ARV_MAKS);
}
/**
 * ONBOARDINGEN ER BESVART (v1.218.373, strammet inn v1.218.382): Rute i menyen, hurtigvalgene og Auto-tavle selv vises først når brukeren har svart på «Hvor reiser du fra?» (hjem og jobb) eller trykket «Hopp over for nå»/«Ferdig».
 * Gjelder ALLE profiler som ikke har svart, også de som alt har reist (v1.218.382: en eksisterende profil kom aldri til onboarding-siden, og så Rute og hurtigvalg uten å ha svart). Ett trykk («Hopp over for nå») åpner alt.
 * Fail-åpen: kan ikke lagringen leses, eller kortet aldri kunne tegnes (ingen stopp hentet; `opphevOnboarding`), står alt som vanlig.
 */
let _onbOpphevet = false;
/** Kortet kom aldri (ingen stopp/dekning): ikke hold Rute og hurtigvalg skjult for alltid. Bare i økta. */
export function opphevOnboarding() { if (_onbOpphevet) return; _onbOpphevet = true; try { _renderNav(); } catch { /* */ } }
export function onboardingBesvart() {
  try {
    if (_onbOpphevet) return true;
    if (storage.get('t.fasteStoppAvvist') === '1') return true;
    const sagt = lesSagt();
    return !!(fastSvar(sagt, 'hjem') && fastSvar(sagt, 'jobb'));
  } catch { return true; }
}
/** Skjermene i menylinjen, i brukerens rekkefølge (høyst MENY_MAKS). Uten lagret valg: standardene i fast rekkefølge. Ren gitt lagringen. */
export function menyValg() {
  try {
    const raw = storage.get(MENY_KEY);
    if (raw) { const a = JSON.parse(raw); if (Array.isArray(a)) { const l = [...new Set(a)].filter(v => MENY_SKJERMER.includes(v)).slice(0, MENY_MAKS); if (l.length) return l; } }
  } catch { /* faller til utgangspunktet */ }
  return _arvetMeny();
}
const _lagreMeny = l => { try { storage.set(MENY_KEY, JSON.stringify(l)); return true; } catch { return false; } };
/** Slå en skjerm på/av i menylinjen. false (og ingen endring) når fem allerede er valgt, eller når det ville fjernet den siste. */
export function settMenySkjerm(view, på) {
  if (!MENY_SKJERMER.includes(view)) return false;
  const nå = menyValg(), har = nå.includes(view);
  if (på === har) return true;
  const ny = på ? [...nå, view] : nå.filter(v => v !== view);   // en ny skjerm kommer sist; de andre beholder plassen sin
  if (ny.length > MENY_MAKS || ny.length < 1) return false;
  return _lagreMeny(ny);
}
/** Flytt en skjerm i menylinjen ett steg (`retning` -1 = mot venstre/opp, +1 = mot høyre/ned). false ved kanten eller for en skjerm som ikke står i menyen. */
export function flyttMenySkjerm(view, retning) {
  const l = menyValg(), i = l.indexOf(view), j = i + (retning < 0 ? -1 : 1);
  if (i < 0 || j < 0 || j >= l.length) return false;
  [l[i], l[j]] = [l[j], l[i]];
  return _lagreMeny(l);
}
/** Rekkefølgen knappene står i: valgte skjermer i brukerens rekkefølge, så Underveis (når den finnes), så de uvalgte (skjulte). Ren. */
export function menyRekkefølge() { const v = menyValg(); return [...v, 'v-track', ...NAV_ITEMS.map(i => i.view).filter(x => x !== 'v-track' && !v.includes(x))]; }
const iMeny = v => menyValg().includes(v);
export function autoReiseIMeny() { return iMeny('v-auto'); }
export function settAutoReiseIMeny(på) { settMenySkjerm('v-auto', !!på); }
/**
 * BARE AUTO-TAVLE I MENYEN (v1.218.125): da ER auto-skjermen Auto-tavle —
 * oppstart i auto-modus og lenker til v-auto skal ikke føre til en skjerm
 * menyen ikke har. Ren gitt valgene.
 */
export function bareAutoTavle() { return !autoReiseIMeny() && autoTavleIMeny(); }
/**
 * HVILKEN MODUS AUTO-SKJERMEN ÅPNER I når ingen er valgt (v1.218.405): appen skal åpne på en skjerm som står i menylinjen. Reisekort i menyen → Reisekort (v1.218.406, startskjermen);
 * ellers Auto-reise → vanlig; ellers Auto-tavle → tavle (som før, `bareAutoTavle`); ellers Auto-kort; ellers vanlig. Ren gitt menyen.
 */
export function autoStartModus() {
  const valgt = startSkjermLagret();   // brukerens valg av startskjerm (v1.218.419) foran menyen
  if (valgt === 'reisekort' || valgt === 'autokort') return valgt;
  if (iMeny('v-reisekort')) return 'reisekort';   // Reisekort er startskjermen når den står i menyen (v1.218.406)
  if (autoReiseIMeny()) return 'auto';
  if (autoTavleIMeny()) return 'tavle';
  if (iMeny('v-autokort')) return 'autokort';
  return 'auto';
}
export function autoTavleIMeny() { return iMeny('v-autotavle'); }
export function reisekortIMeny() { return iMeny('v-reisekort'); }
export function utfluktIMeny() { return iMeny('v-pakker'); }
/** REISE SOM ÅPNINGSSKJERM (v1.218.457): valgt i Innstillinger. Da peker Reisekort/Auto-kort til Reise (omdirigering, ikke sletting). Standard uendret. */
export function reiseSomHoved() { return startSkjermLagret() === 'reise'; }
export function hjemSomHoved() { return startSkjermLagret() === 'hjem'; }
export function reiseIMeny() { return iMeny('v-reise'); }
export function settReiseIMeny(på) { settMenySkjerm('v-reise', !!på); }
export function settUtfluktIMeny(på) { settMenySkjerm('v-pakker', !!på); }
export function settAutoTavleIMeny(på) { settMenySkjerm('v-autotavle', !!på); }

/**
 * Står menypunktet? Samme regel som om skjermen finnes (`_reachable`), så
 * de to ikke kan si hvert sitt. Bestilt: «Dersom det ikke er en reise som
 * er underveis, vises heller ikke menypunktet.» (v1.218.118)
 */
export function navSynlig(id) {
  if (id === 'v-board' || id === 'v-autorute') return iMeny(id) && onboardingBesvart();   // Rute (og Auto-rute) først når onboardingsspørsmålene er besvart   // Rute først når onboardingsspørsmålene er besvart
  if ((id === 'v-reisekort' || id === 'v-autokort') && reiseSomHoved()) return false;   // Reise har overtatt inngangen
  if (id === 'v-hjem' && hjemSomHoved()) return true;   // Hjem som åpningsskjerm står alltid i menyen
  if (id === 'v-reise' && reiseSomHoved()) return true;   // åpningsskjermen står alltid i menyen
  if (MENY_SKJERMER.includes(id)) return iMeny(id);
  return _reachable(id);   // Underveis (og valgt avgang): bare mens tilstanden finnes
}

/**
 * ETTER EN AVSLUTTET REISE (v1.218.422, bestilt): brukeren sendes til menyens punkt 1, første SYNLIGE skjerm i menylinja, ikke alltid til Rute. Før: `show('v-board')`, som ga Auto-rute
 * også når den ikke sto i menyen. Tre veier avslutter en reise med navigasjon: «← avslutt», den automatiske avslutningen etter ankomst, og (uten navigasjon) × i stripa.
 */
export function etterReiseSkjerm() { return menyValg().find(v => navSynlig(v)) || 'v-board'; }
export function etterReise() { navTo(etterReiseSkjerm()); }

/**
 * UNDER INNSTILLINGER (v1.218.75). Bestilt: «Tavla og Auto-reise bør være
 * sentrert, og legg Lagret og Utforsk inn under innstillinger.» De to står
 * ikke lenger i bunnmenyen; de er ikke slettet, bare flyttet hit — og går
 * gjennom samme `navTo` som bunnmenyen.
 */
export const NAV_UNDER_INNSTILLINGER = [
  { view: 'v-saved',   icon: '★',  label: 'lagret' },
  { view: 'v-leisure', icon: '🌟', label: 'utforsk' },
  // Utflukt (opplevelsespakker, C1): dagsturer med to opplevelser og lunsj. Inngang godkjent av produkteier (B0, 30.11.): under innstillinger + lenke fra Utforsk.
  { view: 'v-pakker', icon: '🥾', label: 'utflukt' },
  // Testsiden (v1.218.107): auto-reise-skjermen i modusen «Auto-tavle».
  { view: 'v-autotavle', icon: '🧪', label: 'Auto-tavle' },
  // «Ett bytte unna» (eksperiment) er en modus av Auto-tavla; menypunktet flyttet hit da Utflukt tok plassen i menylinjen. Samme navTo og modus som før.
  { view: 'v-bytte', icon: '🧭', label: 'ett bytte unna' },
  { view: 'v-reisekort', icon: '🗺️', label: 'reisekort' },
  { view: 'v-autokort', icon: '🚏', label: 'auto-kort' },
  { view: 'v-autorute', icon: '🛤️', label: 'auto-rute' },
  // Reise (eksperiment): alltid nåbar her, også når menypunktet er av.
  { view: 'v-reise', icon: '🧳', label: 'reise' },
  { view: 'v-hjem', icon: '🏠', label: 'hjem' },
];

/** Knappene i innstillinger, fra lista over. */
export function tegnSkjermerIInnstillinger(el) {
  if (!el || el._tegnet) return;
  el._tegnet = true;
  el.innerHTML = NAV_UNDER_INNSTILLINGER.map(i => '<button class="pref-btn" type="button" data-view="' + i.view + '">'
    + i.icon + ' ' + i.label + '</button>').join('');
  el.querySelectorAll('button').forEach(b => b.addEventListener('click', () => navTo(b.dataset.view)));
  // MENYLINJEN (v1.218.370): velg hvilke skjermer som står i menyen — alle er mulige, høyst MENY_MAKS. Underveis kommer av seg selv når en reise er i gang.
  const gr = document.createElement('fieldset');
  gr.className = 'pref-meny';
  const ID = { 'v-board': 'pref-board-meny', 'v-auto': 'pref-autoreise-meny', 'v-autotavle': 'pref-autotavle-meny', 'v-pakker': 'pref-utflukt-meny', 'v-reise': 'pref-reise-meny', 'v-hjem': 'pref-hjem-meny', 'v-settings': 'pref-velgrute-meny', 'v-saved': 'pref-saved-meny', 'v-leisure': 'pref-leisure-meny', 'v-bytte': 'pref-bytte-meny', 'v-reisekort': 'pref-reisekort-meny', 'v-autokort': 'pref-autokort-meny', 'v-autorute': 'pref-autorute-meny' };
  const NAVN = { 'v-board': 'Rute', 'v-auto': 'Auto-reise', 'v-autotavle': 'Auto-tavle', 'v-pakker': 'Utflukt', 'v-reise': 'Reise – ny samlet reisevisning', 'v-hjem': 'Hjem', 'v-settings': 'Velg rute', 'v-saved': 'Lagret', 'v-leisure': 'Utforsk', 'v-bytte': 'Ett bytte unna', 'v-reisekort': 'Reisekort', 'v-autokort': 'Auto-kort', 'v-autorute': 'Auto-rute' };
  const ikon = v => (NAV_ITEMS.find(i => i.view === v) || {}).icon || '';
  const tegn = () => {
    const valgt = menyValg(), full = valgt.length >= MENY_MAKS;
    gr.innerHTML = '<legend>menylinjen</legend>'
      + MENY_SKJERMER.map(v => { const på = valgt.includes(v), sperret = (!på && full) || (på && valgt.length <= 1);
        return '<label class="pref-check"><input type="checkbox" id="' + ID[v] + '" data-view="' + v + '"' + (på ? ' checked' : '') + (sperret ? ' disabled' : '') + '> ' + ikon(v) + ' ' + NAVN[v] + '</label>'; }).join('')
      + '<div class="pref-meny-rekke" id="pref-meny-rekke" role="group" aria-label="Rekkefølge i menylinjen"><span class="pref-meny-merk">Rekkefølge, fra venstre:</span>'
      + valgt.map((v, i) => '<div class="pref-rekke-rad"><span>' + (i + 1) + '. ' + ikon(v) + ' ' + NAVN[v].split(' – ')[0] + '</span>'
        + '<button type="button" class="pref-rekke-knapp" data-flytt="' + v + '" data-dir="-1"' + (i === 0 ? ' disabled' : '') + ' aria-label="Flytt ' + NAVN[v].split(' – ')[0] + ' mot venstre">◀</button>'
        + '<button type="button" class="pref-rekke-knapp" data-flytt="' + v + '" data-dir="1"' + (i === valgt.length - 1 ? ' disabled' : '') + ' aria-label="Flytt ' + NAVN[v].split(' – ')[0] + ' mot høyre">▶</button></div>').join('')
      + '</div>'
      + '<div class="pref-meny-merk" id="pref-meny-teller">Valgt ' + valgt.length + ' av ' + MENY_MAKS + (full ? ' – fjern en for å velge en annen' : '') + '. Underveis kommer i tillegg når en reise er i gang.</div>';
  };
  tegn();
  el.appendChild(gr);
  gr.addEventListener('click', e => {
    const b = e.target && e.target.closest ? e.target.closest('button[data-flytt]') : null; if (!b) return;
    if (flyttMenySkjerm(b.dataset.flytt, Number(b.dataset.dir))) { tegn(); _renderNav(); }
  });
  gr.addEventListener('change', e => {
    const b = e.target && e.target.closest ? e.target.closest('input[data-view]') : null; if (!b) return;
    if (!settMenySkjerm(b.dataset.view, b.checked)) b.checked = !b.checked;
    tegn(); _renderNav();
  }, true);   // fangstfasen: virker også for en `change` som ikke bobler
  // HJEMOVER (v1.218.146): stoppene som betyr «hjemover» i Auto-tavle,
  // valgt med Entur-geokoderens forslag.
  // MINE REISEMÅL (v1.218.609): hjemover og jobbover under én overskrift, likeverdige.
  const maal = document.createElement('div'); maal.className = 'pref-maal-tittel'; maal.textContent = 'Mine reisemål'; el.appendChild(maal);
  tegnHjemover(el);
  tegnKontekst(el, 'jobb');   // JOBBOVER (v1.218.608): samme felt som hjemover
  // AVGANGER ETTER (v1.218.132): de to hurtigvalgene, justerbare.
  // Tatt bort med bryteren (v1.218.145).
  if (!KLOKKESLETT_VALG) return;
  const ft = document.createElement('fieldset');
  ft.className = 'pref-meny pref-fra';
  const t = fraTider();
  ft.innerHTML = '<legend>avganger etter</legend>'
    + [0, 1].map(i => '<label class="pref-check">hurtigvalg ' + (i + 1) + ' <input type="time" id="pref-fra-' + i + '" value="' + t[i] + '"></label>').join('')
    + '<div class="pref-meny-merk">Knappene over lista i Auto-reise og Auto-tavle.</div>';
  el.appendChild(ft);
  [0, 1].forEach(i => ft.querySelector('#pref-fra-' + i).addEventListener('change', e => settFraTid(i, e.target.value)));
}

/** Innstillingen «hjemover»: valgte stopp som brikker med ×, og et søkefelt. */
export function tegnHjemover(el) { tegnKontekst(el, 'hjem'); }

/** Stoppsøk med Entur-forslag: `felt` (input) og `liste` (forslagene); valget går til `ved(stopp)`. Ett sted, brukt av referansen og av preferansen. */
function _stoppSøk(felt, liste, ved) {
  let ab = null, t = null, sist = [];
  felt.addEventListener('input', () => {
    clearTimeout(t);
    const q = felt.value.trim();
    if (q.length < 2) { liste.innerHTML = ''; return; }
    t = setTimeout(() => {
      if (ab) ab.abort(); ab = new AbortController();
      liste.innerHTML = '<div class="pref-meny-merk">søker …</div>';
      søkHjemStopp(q, ab.signal).then(r => {
        sist = r;
        liste.innerHTML = r.length ? r.map((s, i) => '<button type="button" class="pref-hjem-valg" role="option" data-i="' + i + '">'
          + esc(s.name) + (s.sted ? ' <span class="pref-meny-merk">' + esc(s.sted) + '</span>' : '') + '</button>').join('')
          : '<div class="pref-meny-merk">fant ingen stoppesteder</div>';
      }).catch(e => { if (!e || e.name !== 'AbortError') liste.innerHTML = '<div class="pref-meny-merk">søket feilet — prøv igjen</div>'; });
    }, 250);
  });
  liste.addEventListener('click', e => {
    const b = e.target.closest('[data-i]'); if (!b) return;
    ved(sist[Number(b.dataset.i)]); felt.value = ''; liste.innerHTML = '';
  });
}

/**
 * «MINE REISEMÅL» (v1.218.609, produktstrategien kap. 8.5): innstillingen for en reisekontekst (hjemover/jobbover, src/reisekontekst.js).
 * Tre ting holdes adskilt og kan endres hver for seg: stedene (referansen), foretrukket avstigning (en preferanse) og hele konteksten (slett).
 */
export function tegnKontekst(el, id) {
  const tekst = KONTEKSTER[id].tekst;
  const fs = document.createElement('fieldset');
  fs.className = 'pref-meny pref-hjem' + (id === 'hjem' ? '' : ' pref-' + id);
  fs.innerHTML = '<legend>' + tekst + '</legend>'
    + '<div class="pref-maal-del">steder</div>'
    + '<div class="pref-hjem-valgt"></div>'
    + '<input type="search" class="pref-hjem-sok" placeholder="søk etter stoppested …" autocomplete="off" aria-label="Søk etter stoppested for ' + tekst + '">'
    + '<div class="pref-hjem-forslag" role="listbox"></div>'
    + '<div class="pref-meny-merk">Avganger som kjører videre til et av disse stoppene, står under «' + tekst + '» i Auto-tavle.</div>'
    + '<div class="pref-maal-del">foretrukket avstigning</div>'
    + '<div class="pref-forh-valgt"></div>'
    + '<input type="search" class="pref-forh-sok" placeholder="søk etter stoppested …" autocomplete="off" aria-label="Søk etter foretrukket avstigning for ' + tekst + '">'
    + '<div class="pref-forh-forslag pref-hjem-forslag" role="listbox"></div>'
    + '<div class="pref-meny-merk">Lagres uavhengig av stedene over. Styrer ennå ikke hva appen anbefaler.</div>'
    + '<button type="button" class="pref-maal-slett">Slett hele «' + tekst + '»</button>';
  el.appendChild(fs);
  const valgt = fs.querySelector('.pref-hjem-valgt'), sok = fs.querySelector('.pref-hjem-sok'), forslag = fs.querySelector('.pref-hjem-forslag');
  const forhV = fs.querySelector('.pref-forh-valgt');
  const tegnValgt = () => {
    const l = kontekstStopp(id);
    valgt.innerHTML = l.length ? l.map(s => '<span class="pref-hjem-brikke">' + esc(s.name)
      + ' <button type="button" data-fjern="' + esc(s.id) + '" aria-label="Fjern ' + esc(s.name) + '">×</button></span>').join('')
      : '<span class="pref-meny-merk">ingen stopp valgt ennå</span>';
    const f = foretrukket(id);
    forhV.innerHTML = f ? '<span class="pref-hjem-brikke">' + esc(f.name) + ' <button type="button" data-fjern-forh="1" aria-label="Fjern foretrukket avstigning ' + esc(f.name) + '">×</button></span>'
      : '<span class="pref-meny-merk">ingen valgt — appen vurderer selv</span>';
  };
  tegnValgt();
  valgt.addEventListener('click', e => { const b = e.target.closest('[data-fjern]'); if (b) { fjernStopp(id, b.dataset.fjern); tegnValgt(); } });
  forhV.addEventListener('click', e => { if (e.target.closest('[data-fjern-forh]')) { fjernForetrukket(id); tegnValgt(); } });
  _stoppSøk(sok, forslag, s => { leggTilStopp(id, s); tegnValgt(); });
  _stoppSøk(fs.querySelector('.pref-forh-sok'), fs.querySelector('.pref-forh-forslag'), s => { settForetrukket(id, s); tegnValgt(); });
  const slett = fs.querySelector('.pref-maal-slett');
  slett.addEventListener('click', () => {
    if (slett.dataset.sikker !== '1') { slett.dataset.sikker = '1'; slett.textContent = 'Trykk igjen for å slette «' + tekst + '»'; setTimeout(() => { slett.dataset.sikker = ''; slett.textContent = 'Slett hele «' + tekst + '»'; }, 4000); return; }
    slettKontekst(id); slett.dataset.sikker = ''; slett.textContent = 'Slett hele «' + tekst + '»'; tegnValgt();
  });
}

/** Which entry is lit for a given `state.view`, or null when none of them. */
export function navActive(view) {
  // Auto-kort er en modus av auto-reise (v1.218.402): da lyser den, ikke auto-reise.
  if (view === 'auto' && typeof window !== 'undefined' && window._erAutoKort && window._erAutoKort() && iMeny('v-autokort')) return 'v-autokort';
  // Auto-rute er en modus av Rute (v1.218.404): da lyser den, ikke Rute.
  if (view === 'board' && typeof window !== 'undefined' && window._erRuteKort && window._erRuteKort() && iMeny('v-autorute')) return 'v-autorute';
  // Auto-tavle er en modus av auto-reise: da lyser den, ikke auto-reise (v1.218.123).
  if (view === 'auto' && typeof window !== 'undefined' && window._erAutoTavle && window._erAutoTavle()) {
    if (window._erReisekort && window._erReisekort() && iMeny('v-reisekort')) return 'v-reisekort';
    if (window._erEttBytte && window._erEttBytte() && iMeny('v-bytte')) return 'v-bytte';
    if (autoTavleIMeny()) return 'v-autotavle';
  }
  const id = 'v-' + String(view || '');
  return NAV_ITEMS.some(i => i.view === id) ? id : null;
}

/**
 * Screens you FOLLOW rather than navigate from.
 *
 * DENNE REGELEN GJALDT OGSÅ UNDERVEIS, OG DET VAR FEIL. Begrunnelsen sto her:
 *
 *   «"Underveis" and the walking route both carry their own avslutt/tilbake,
 *    and a menu across the bottom of them is an invitation to leave a journey
 *    by accident — over the map, at the moment you are least able to spare
 *    it.»
 *
 * Rapportert: «reisen må avsluttes via Avslutt for å kunne navigere». Og det
 * var ikke en bivirkning — det var den eneste veien ut.
 *
 * Frykten forvekslet to ting: å NAVIGERE BORT og å MISTE REISEN. Koden selv
 * sier at de ikke er det samme:
 *
 *   - `stopTracking()` kalles fra ÉTT sted, inne i `clearJny()`
 *     (`journey.js:267`). Å bytte skjerm rører ingenting; reisen poller
 *     videre, og chipen viser den.
 *   - `#onboard-chip` står på hver eneste andre skjerm mens `state.jny`
 *     finnes, og ett trykk tar deg tilbake hit.
 *   - Å avslutte krever to trykk, både i headeren og på chipens ×.
 *
 * Prisen for et bomtrykk er altså ett trykk tilbake, ikke en tapt reise. Og
 * prisen for å skjule menyen var at en reise låste deg til én skjerm — som
 * er dyrere enn feilen den beskyttet mot.
 *
 * `walk` beholder flagget. Den skjermen er pensjonert (ingen `#v-walk` i
 * index.html, bare en omdirigering i `_restore`), og en skjerm som kommer
 * tilbake skal komme tilbake med sin egen begrunnelse framfor å arve denne.
 */
export function navHidden(view) {
  // FØRSTE ÅPNING (v1.218.374): forklaringskortet før posisjonsspørsmålet («Appen viser når du må gå … Bruk posisjonen min») har ingen meny: det er ett valg, ikke en skjerm å navigere fra.
  if (view === 'auto' && state.posVenter) return true;
  return view === 'walk';
}

/** Move to one of the four. Navigation only — no mode flag is written. */
/** Trykk i menylinja: som navTo, men Rute/Auto-rute respekteres selv mens du sitter på en reise (v1.218.427). */
export function navTrykk(id) { _menyTrykk = true; try { navTo(id); } finally { _menyTrykk = false; } }
export function navTo(id) {
  if ((id === 'v-reisekort' || id === 'v-autokort') && reiseSomHoved()) id = 'v-reise';   // omdirigering (v1.218.457)
  // AUTO-TAVLE ER EN MODUS AV AUTO-REISE (v1.218.107), ikke en egen skjerm.
  if (id === 'v-autotavle' || id === 'v-auto' || id === 'v-bytte' || id === 'v-reisekort' || id === 'v-autokort') {
    const bytte = id === 'v-bytte', rk = id === 'v-reisekort', ak = id === 'v-autokort', kort = rk || ak;
    const på = id === 'v-autotavle' || bytte || rk || (!ak && bareAutoTavle());   // Auto-kort er alltid Auto-reise (ikke tavle)
    id = 'v-auto';
    if (window._settAutoTavle) {
      const var_ = window._erAutoTavle && window._erAutoTavle();
      const varBytte = !!(window._erEttBytte && window._erEttBytte());
      const varKort = !!((window._erReisekort && window._erReisekort()) || (window._erAutoKort && window._erAutoKort()));
      window._settAutoTavle(på);
      if (window._settEttBytte) window._settEttBytte(bytte);   // modusen følger menypunktet
      if (window._settReisekort) window._settReisekort(kort);  // Reisekort/Auto-kort (v1.218.396/402): kortformen følger menypunktet
      if ('v-' + state.view === id && (var_ !== på || varBytte !== bytte || varKort !== kort)) { window._renderAuto && window._renderAuto(); _renderNav(); return; }
    }
  }
  // RUTE OG AUTO-RUTE (v1.218.404): samme skjerm (#v-board), to former. Menypunktet bestemmer kortformen.
  let valgtPlain = false, eksplisitt = false;   // trykk på «Rute» (ikke «Auto-rute») i menylinjen: ditt eget valg, show() overstyrer det ikke (v1.218.409)
  if (id === 'v-board' || id === 'v-autorute') {
    const kort = id === 'v-autorute';
    valgtPlain = id === 'v-board'; eksplisitt = _menyTrykk;
    id = 'v-board';
    if (window._settRuteKort) {
      const var_ = !!(window._erRuteKort && window._erRuteKort());
      window._settRuteKort(kort);
      if ('v-' + state.view === id && var_ !== kort) { _renderNav(); return; }   // samme skjerm: kortformen byttes av settRuteKort (kartet måles på nytt der)
    }
  }
  if (!id || 'v-' + state.view === id) return;
  closeBoardMenu();
  _ruteValgt = valgtPlain; _eksplisittRute = eksplisitt; try { show(id); } finally { _ruteValgt = false; _eksplisittRute = false; }
  if (_enter[id]) _enter[id]();
}

/** Oppdater den skjermen som vises: samme handling som skjermens egen ↻ der den finnes, ellers gjeninngang (`_enter`). Ingen sidelast (en sidelast ville kjørt landingstrappen på nytt). */
function _oppdaterAktiv(b) {
  const v = 'v-' + state.view;
  if (b) { b.classList.add('is-busy'); setTimeout(() => b.classList.remove('is-busy'), 700); }
  const auto = document.getElementById('auto-refresh');
  if (v === 'v-auto' && auto) { auto.click(); return; }
  if (v === 'v-board' && window._refreshBoard) { window._refreshBoard(); return; }
  if (v === 'v-reise' && window._startReise) { window._startReise(); return; }
  if (_enter[v]) _enter[v]();
}

function _buildNav() {
  const el = document.getElementById('app-nav');
  if (!el || el.dataset.built) return;
  el.dataset.built = '1';
  el.innerHTML = NAV_ITEMS.map(i =>
    '<button class="app-nav-btn" type="button" data-view="' + i.view + '">'
    + '<span class="app-nav-ic" aria-hidden="true">' + i.icon + '</span>'
    + '<span class="app-nav-lb">' + i.label + '</span></button>').join('')
    // TO FASTE KNAPPER (v1.218.383): Innstillinger (⚙ åpner «mer»-menyen, der innstillinger står) og oppdater (↻) bor i menylinjen på alle skjermer som har den, ikke i skjermenes topp.
    // Plassering følger håndinnstillingen: høyrehendt = oppdater helt til høyre og Innstillinger helt til venstre; venstrehendt omvendt (`_renderNav`).
    + '<button class="app-nav-btn app-nav-fast" type="button" data-fast="innst" data-more aria-haspopup="true" aria-expanded="false" aria-label="Innstillinger og mer" title="Innstillinger"><span class="app-nav-ic" aria-hidden="true">⚙</span></button>'
    + '<button class="app-nav-btn app-nav-fast" type="button" data-fast="oppdater" aria-label="Oppdater" title="Oppdater"><span class="app-nav-ic" aria-hidden="true">↻</span></button>';
  el.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('.app-nav-btn');
    if (!b) return;
    if (b.dataset.fast === 'oppdater') { _oppdaterAktiv(b); return; }
    if (b.dataset.fast === 'innst') return;   // åpnes av den delegerte [data-more]-lytteren
    navTrykk(b.dataset.view);
  });
  try { window.addEventListener(HÅND_HENDELSE, () => _renderNav()); } catch { /* */ }
}

/** Tegn menyen på nytt, f.eks. når en reise starter eller slutter (v1.218.118). */
export function oppdaterNav() { _renderNav(); }
if (typeof window !== 'undefined') window._oppdaterNav = oppdaterNav;   // settings.js kan ikke importere nav (syklus)
function _renderNav() {
  { const mx = document.getElementById('pref-meny-maks'); if (mx) mx.textContent = String(MENY_MAKS); }   // ett tall, én kilde
  tegnSkjermerIInnstillinger(document.getElementById('pref-skjermer'));
  const el = document.getElementById('app-nav');
  if (!el) return;
  _buildNav();
  el.hidden = navHidden(state.view);
  const active = navActive(state.view);
  // Brukerens rekkefølge (flytter bare eksisterende knapper).
  const knapper = new Map([...el.querySelectorAll('.app-nav-btn')].map(b => [b.dataset.view, b]));
  menyRekkefølge().forEach(v => { const b = knapper.get(v); if (b) el.appendChild(b); });
  // De to faste knappene: høyrehendt = Innstillinger helt til venstre, oppdater helt til høyre; venstrehendt omvendt.
  const innstB = el.querySelector('[data-fast="innst"]'), oppdB = el.querySelector('[data-fast="oppdater"]'), venstre = lastHånd() === 'venstre';
  if (innstB && oppdB) { el.insertBefore(venstre ? oppdB : innstB, el.firstChild); el.appendChild(venstre ? innstB : oppdB); }
  el.querySelectorAll('.app-nav-btn:not(.app-nav-fast)').forEach(b => {
    b.hidden = !navSynlig(b.dataset.view);
    const on = b.dataset.view === active;
    b.classList.toggle('is-active', on);
    // aria-current, not aria-selected: these are links between pages, not
    // options in a set.
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  // Seks synlige punkt (alt slått på, reise i gang) får ikke plass med full avstand på 375 px: smalere avstand bare da. Fem eller færre er uendret.
  { const synlige = [...el.querySelectorAll('.app-nav-btn')].filter(b => !b.hidden).length; el.classList.toggle('app-nav--tett', synlige > 5); el.classList.toggle('app-nav--trang', synlige > 6); }   // 7–8 punkt (fem valgfrie + Underveis + faste knapper): enda tettere (v1.218.476)
  // The board is a fixed screen and the journey chip is already pinned to the
  // bottom; both need to know the bar is there so nothing hides under it.
  document.body.classList.toggle('app-nav-visible', !el.hidden);
}

function _restore(id) {
  // Leaving cleanup, same as the back buttons do.
  const from = 'v-' + state.view;
  if (from === 'v-selected') stopSelRefresh();

  let target = _reachable(id) ? id : HISTORY_FALLBACK;
  // An entry for the retired gangtid screen can still be in someone's
  // history — the app was open when it was there. Send it where its content
  // went rather than to the fallback.
  if (id === 'v-walk') target = state.sel ? 'v-selected' : HISTORY_FALLBACK;
  if (target === 'v-board') { stopSelRefresh(); state.sel = null; }

  _pushEnabled = false;
  show(target);
  _pushEnabled = true;
  // Keep the entry honest about where we actually ended up, so pressing back
  // again doesn't bounce off the same unreachable screen.
  if (target !== id) { try { history.replaceState({ v: target }, ''); } catch {} }
  (_enter[target] || (() => {}))();
}

/**
 * The in-page back buttons. Popping the entry the user actually arrived from
 * is more accurate than any hardcoded destination, and it stops a session of
 * tapping in and out of departures from growing the stack without bound.
 *
 * `fallbackId` covers the case where there is nothing of ours to pop — a deep
 * link, or the very first screen — because going back past our own first entry
 * would leave the app, which is the behaviour this whole module exists to fix.
 */
export function goBack(fallbackId) {
  if (_depth > 0) { history.back(); return; }
  _restore(fallbackId);
}

/** Called once, after startup has settled on its landing screen. */
export function initHistory() {
  try { history.replaceState({ v: 'v-' + state.view }, ''); } catch {}
  _pushEnabled = true;
  // Boot does not always go through show(): the board is visible in the
  // markup, so the 'stored' and 'deeplink' rungs simply start it. This runs
  // once the landing view is settled, whichever rung chose it.
  _renderNav();
  window.addEventListener('popstate', e => {
    if (_depth > 0) _depth--;
    _restore((e.state && e.state.v) || HISTORY_FALLBACK);
    if (e.state && e.state.v === 'v-pakker' && window._pakkerTrinn) window._pakkerTrinn(e.state.t || 'oppdag');
  });
}

/** Et dypere trinn INNE i en skjerm (f.eks. Utflukt: oppdag → detaljer → gjennomførbarhet) får egen historikkoppføring, så «tilbake» går ett trinn. true når oppføringen ble lagt til. */
export function pushTrinn(id, trinn) {
  if (!_pushEnabled) return false;
  try { history.pushState({ v: id, t: trinn }, ''); _depth++; return true; } catch { return false; }
}

/** navTo kaller show() for et uttrykkelig trykk på «Rute»: da skal show() ikke gjøre det om til Auto-rute (v1.218.409). */
let _ruteValgt = false;
/** Ditt eget trykk på Rute/Auto-rute i menylinjen: respekteres, også mens du sitter på en reise (v1.218.427). */
let _eksplisittRute = false;
let _menyTrykk = false;   // navTo kalles fra et trykk i menylinja (ikke programmatisk)
/** Reisen i kortformen (v1.218.412): sann så lenge du kom fra Reisekort/Auto-kort og ikke har forlatt avgang → underveis. */
let _kortFlyt = false;
/** Sitter brukeren på en valgt reise? Fra `hvorErDu().reise`. En feil her skal ALDRI stoppe en navigasjon (tester som mocker deler av geo.js tåles: da er svaret «nei»); at produksjonsstien virker, dekkes av tests/reiseFakta.test.js. */
function sitterPåValgtReise() { try { return !!hvorErDu().reise.fakta.omBordPåValgtReise; } catch { return false; } }
export function show(id) {
  // SITTER DU PÅ EN VALGT REISE, ER RUTE IKKE STEDET (v1.218.427, bestilt: «sende henne til Underveis»): programmatiske veier inn i Rute går til Underveis. Fakta fra hvorErDu().reise.
  if (id === 'v-board' && !_ruteValgt && !_eksplisittRute && sitterPåValgtReise()) id = 'v-track';
  // Bare Auto-tavle i menyen: auto-skjermen åpner som Auto-tavle (v1.218.125).
  // Bare tavle/kort-formene i menyen: auto-skjermen åpner i den (v1.218.405), men bare i ren standard-tilstand (ikke tavle, ikke kort), så et eksplisitt valg (navTo) aldri overstyres.
  if (id === 'v-auto' && window._settAutoTavle && !(window._erAutoTavle && window._erAutoTavle()) && !(window._erAutoKort && window._erAutoKort())) {
    const m = autoStartModus();
    if (m === 'tavle') window._settAutoTavle(true);
    else if (m === 'reisekort') { window._settAutoTavle(true); if (window._settReisekort) window._settReisekort(true); }
    else if (m === 'autokort' && window._settReisekort) window._settReisekort(true);
  }
  // Ett skjermbesøk for knappebruken: neste bilde, når skjermen er tegnet.
  // Bunnmenyen også: den ligger utenfor skjermene, og proben viste den med
  // trykk men aldri vist.
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => { tellVist(document.getElementById(id)); tellVist(document.getElementById('app-nav')); });
  closeSpectatePanel();
  closeBoardMenu();
  if (id !== 'v-selected') window._destroySelMap && window._destroySelMap();
  ['v-board', 'v-selected', 'v-track', 'v-settings', 'v-prefs', 'v-prefs-test', 'v-saved', 'v-leisure', 'v-pakker', 'v-reise', 'v-hjem', 'v-auto'].forEach(v => {
    // Clear the inline style rather than stamping `block`. The board is a flex
    // column under `html.view-board`, and an inline `display:block` beats that
    // stylesheet rule on specificity — which collapsed the column, left the
    // departure list sized to its own content inside a viewport that cannot
    // scroll, and made the list unscrollable after any navigation back to the
    // board. Every view is a plain div, so the empty string is `block` for
    // the ones that want it.
    // Guarded: a name in this list with no markup behind it used to throw
    // here and take the whole navigation down with it — every screen, not
    // just the missing one. A view that is not in the document is simply not
    // a view to hide.
    const el = document.getElementById(v);
    if (el) el.style.display = (v === id ? '' : 'none');
  });
  const _forrigeSkjerm = state.view;
  state.view = id.replace('v-', '');
  fokusVisning(id);   // Fokusvisning (v1.218.639): «vis alt» gjelder bare skjermen den ble trykket på
  // REISEKORT FOR HELE REISEN (v1.218.412, bestilt): valgt avgang og underveis bor i kortet når du kom fra Reisekort/Auto-kort, så kartet og kortet aldri forlates under en reise.
  // Flyten er sann til du forlater avgang/underveis; andre veier inn (Rute, favoritter …) får skjermene som før.
  {
    const _fraKort = _forrigeSkjerm === 'auto' && !!((window._erReisekort && window._erReisekort()) || (window._erAutoKort && window._erAutoKort()));
    const _iFlyt = id === 'v-selected' || id === 'v-track';
    _kortFlyt = _iFlyt && (_fraKort || (_kortFlyt && (_forrigeSkjerm === 'selected' || _forrigeSkjerm === 'track' || _forrigeSkjerm === 'walk')));
    try { aktiverReisekort(_kortFlyt && id === 'v-selected', document, 'valgt'); aktiverReisekort(_kortFlyt && id === 'v-track', document, 'under'); aktiverReisekort(id === 'v-reise', document, 'reise'); } catch { /* */ }
    document.documentElement.classList.toggle('view-kortflyt', _kortFlyt);
  }
  // ALLE VEIER INN I RUTE ENDER I AUTO-RUTE (v1.218.409, bestilt): innstillinger «bruk», favoritter, utforsk, avsluttet reise, «andre avganger», oppstart osv. kaller alle show('v-board').
  // Står Auto-rute i menylinjen, slås kortformen på her, ett sted. Unntak: ditt eget trykk på «Rute» (`_ruteValgt`). Uten Auto-rute i menyen er alt som før.
  if (id === 'v-board' && !_ruteValgt && iMeny('v-autorute') && window._settRuteKort) window._settRuteKort(true);   // alltid kall: flagget kan være gammelt (et annet kort tok over), og settRuteKort er idempotent (v1.218.412)
  // The board is a fixed screen: everything above the departure list stays
  // put and only the list scrolls. Scoped to a body class so every other
  // screen keeps scrolling as an ordinary page.
  document.documentElement.classList.toggle('view-board', id === 'v-board');
  // Stripa «underveis» er for de andre fanene; auto-reise sier det selv (v1.218.69).
  document.documentElement.classList.toggle('view-auto', id === 'v-auto');
  _renderNav();
  window._oppdaterUtfluktChip && window._oppdaterUtfluktChip();
  window.scrollTo(0, 0);
  // Move focus to the new screen so screen-reader users land at its top
  document.getElementById(id).focus({ preventScroll: true });
  // Hide sticky chip when already on the tracking screen; it would be redundant there
  const chip = document.getElementById('onboard-chip');
  if (chip) chip.classList.toggle('chip-on-track', id === 'v-track');

  // Re-showing the screen you are already on — a tab switch inside "lagret",
  // re-applying the same route — is not a navigation and must not stack an
  // entry, or back would have to be pressed once per no-op.
  if (_pushEnabled && !(history.state && history.state.v === id)) {
    try { history.pushState({ v: id }, ''); _depth++; } catch {}
  }
}

/**
 * BYTT RUTE — én dør (v1.218.174). Rapportert: etter «bruk dette stoppet» sa
 * overskriften Munkerudkleiva mens avgangene og kartet var Leirskallens.
 * Skjemaet og hjemreise-byttet gjorde fire ting i rekkefølge; Rute-kortet
 * gjorde to. Nå gjør alle det samme, herfra.
 */
export function byttRute(dir, opts) {
  setActiveRoute(dir, opts);
  updateHeader();
  state.deps = [];
  if (window._startBoard) window._startBoard();
}
if (typeof window !== 'undefined') window._byttRute = byttRute;

export function updateHeader() {
  const dir = config.dirs[state.dIdx];
  document.getElementById('station-name').textContent = dir.from.toUpperCase();
  document.getElementById('dir-dest').textContent = dir.to;
  const viaLabel = document.getElementById('via-label');
  if (viaLabel) {
    viaLabel.textContent = 'via ' + (dir.via || '');
    viaLabel.style.display = dir.via ? 'block' : 'none';
  }
  // The button's aria-label replaces its contents, so spell the route out —
  // otherwise a screen reader gets "Endre rute" with no idea which route.
  const routeBtn = document.getElementById('station-name-btn');
  if (routeBtn) {
    routeBtn.setAttribute('aria-label',
      'Endre rute: ' + dir.from + (dir.via ? ' via ' + dir.via : '') + ' til ' + dir.to);
  }
  document.title = dir.from + (dir.via ? ' via ' + dir.via : '') + ' → ' + dir.to;
}

function toggleDir() {
  const dir = config.dirs[state.dIdx];
  if (dir.key === 'custom-out') {
    // Reversing a real route is a choice like any other: you are travelling
    // B→A now, so the form, the storage, the autocomplete and the prediction
    // engine all follow.
    setActiveRoute({
      key: 'custom-out',
      from: dir.to, to: dir.from,
      stopId: null, toStopId: null,
      filter: null,
      geo: dir.to, toGeo: dir.from,
      line: null,
      via: dir.via || null,
      viaStopId: dir.viaStopId || null,
      viaGeo: dir.viaGeo || null,
      viaOgså: !!dir.viaOgså,
    }, { chosen: true });
  } else {
    // The neutral pair is a placeholder, only reachable before a route has
    // been set. It must not go through setActiveRoute: that would promote a
    // default nobody picked into the saved route, and count «Jernbanetorget
    // → Nationaltheatret» among the places this person uses.
    state.dIdx = state.dIdx === 0 ? 1 : 0;
    storage.set(config.storage.dir, String(state.dIdx));
    syncRouteFields(config.dirs[state.dIdx]);
  }
  updateHeader();
  state.deps = [];
  show('v-board');
  window._startBoard && window._startBoard();
}

// The route that was showing before the trip home took over, so «✕» has
// somewhere to put you back.
let _preReturnDir = null;

/**
 * Show the way home when the time comes.
 *
 * Called from the board's own poll rather than from a new timer — the same
 * arrangement `window._updatePlanCtx` already uses. Switching goes through
 * setActiveRoute WITHOUT `chosen`: the app is applying its own guess, and
 * counting it would let that guess reinforce itself, exactly as
 * `_applySmartRoute` notes.
 *
 * @returns {boolean} true when it changed the route.
 */
export function maybeSwitchToReturn() {
  const r = loadReturn();
  if (!r || !shouldSwitch(r, Date.now(), loadSkip())) {
    if (!r || !returnWindow(r, Date.now()).active) renderReturnToast(null);
    return false;
  }
  const dir = returnDir(r);
  const cur = config.dirs[state.dIdx];
  if (cur && cur.from === dir.from && cur.to === dir.to) {
    renderReturnToast(r);
    return false;
  }
  _preReturnDir = cur && cur.from && cur.to ? { ...cur } : null;
  byttRute(dir);
  renderReturnToast(r);
  return true;
}

/**
 * «⚡ gikk til Jernbanetorget · velg selv ✕»
 *
 * The app moved the reader without being asked, so it says both WHAT it did
 * and how to undo it — the same contract the trip-home toast keeps. Tapping
 * the text goes back to the direction list, which is the "snarvei tilbake"
 * that was asked for; ✕ dismisses and lets you stay.
 *
 * Wired once. The board redraws every second, and a listener added per tick
 * would fire as many times as the screen had been drawn.
 */
window._autoJumped = (destName) => {
  const el = document.getElementById('auto-toast');
  if (!el) return;
  const dest = el.querySelector('.auto-toast-dest');
  if (dest) dest.textContent = destName || '';
  el.style.display = '';
  if (!el._jumpBound) {
    el._jumpBound = true;
    const back = el.querySelector('.auto-toast-back');
    if (back) back.addEventListener('click', () => { el.style.display = 'none'; navTo('v-auto'); });
    const close = el.querySelector('.auto-toast-close');
    if (close) close.addEventListener('click', () => { el.style.display = 'none'; });
  }
};

/**
 * The «hjem 16:20 ✕» line above the board.
 *
 * Reuses #smart-toast, which has been sitting in the markup fully styled —
 * aria-live, a cancel button, a light-theme variant — with no JS referring to
 * it since it was added.
 */
export function renderReturnToast(r) {
  const el = document.getElementById('smart-toast');
  if (!el) return;
  if (!r) { el.style.display = 'none'; return; }
  const dest = el.querySelector('.smart-toast-dest');
  if (dest) dest.textContent = r.to + ' ' + r.atHHMM;
  const label = el.querySelector('span');
  if (label && !label.dataset.ret) {
    label.dataset.ret = '1';
    label.childNodes[0].nodeValue = '🏠 hjem → ';
  }
  if (!el._retBound) {
    el._retBound = true;
    const cancel = el.querySelector('.smart-toast-cancel');
    if (cancel) {
      cancel.addEventListener('click', () => {
        // Declined for today. The flag is a date, so it expires by itself.
        skipToday(Date.now());
        el.style.display = 'none';
        if (_preReturnDir) {
          const tilbake = _preReturnDir;
          _preReturnDir = null;
          byttRute(tilbake);
        }
      });
    }
  }
  el.style.display = 'flex';
}

export function attachEventListeners() {
  document.getElementById('dir-btn').addEventListener('click', toggleDir);

  // «Din rute» (v1.218.261): et valgt mål gjør plassholderen til en ekte
  // rute, gjennom samme dør som innstillingenes «velg rute».
  window._updateHeader = updateHeader;
  // Reis fra Auto-tavle fyller Rute (v1.218.268).
  window._settRute = r => { setActiveRoute(r, { chosen: true }); updateHeader(); };
  window._velgDinRute = mål => {
    const r = dinRuteValg(config.dirs[state.dIdx], mål);
    if (!r) return;
    setActiveRoute(r, { chosen: true });
    updateHeader();
    window._startBoard && window._startBoard();
  };

  document.getElementById('station-name-btn').addEventListener('click', () => {
    window._showSettings && window._showSettings();
    show('v-settings');
  });

  // ONE delegated listener, not one per screen. Eight copies of the same
  // binding is the failure shape AGENTS.md names, and «Utforsk» rebuilds its
  // header in JS — a listener bound at startup would be lost on every
  // re-render there.
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-more]');
    if (b) { e.preventDefault(); toggleBoardMenu(b); }
  });

  const shareBtn = document.getElementById('share-btn');
  if (shareBtn) shareBtn.addEventListener('click', shareBoard);

  const refreshBtn = document.getElementById('board-refresh-btn');
  if (refreshBtn) {
    // NOT a page reload. Since v1.61.0 a reload re-runs the landing ladder,
    // so with auto-reise as the landing screen the board's own refresh button
    // navigated away from the board — reported, and exactly backwards.
    refreshBtn.addEventListener('click', () => {
      refreshBtn.classList.add('is-busy');
      setTimeout(() => refreshBtn.classList.remove('is-busy'), 700);
      window._refreshBoard && window._refreshBoard();
    });
  }

  // A mode, not a one-shot. The item carries its own state so the menu can be
  // read rather than remembered.
  // No on/off label any more: this is a door, not a switch. Which screen the
  // app OPENS on lives in innstillinger under «appen åpner på».
  const _syncSmart = () => {
    const b = document.getElementById('smart-btn');
    if (b) b.innerHTML = '<span class="bmi-ic">⚡</span>auto-reise';
  };
  _syncSmart();
  // «auto-reise» er tatt ut av ⋮-menyen (v1.218.417): skjermen nås fra menylinja. Knappen kan mangle, derfor ?. her.
  document.getElementById('smart-btn')?.addEventListener('click', () => {
    closeBoardMenu();
    // Already on: this is a way IN, not a way out. It used to compute
    // `!loadAutoMode()` and so switched the mode off — the reported bug, and
    // the reason there was no route back to the screen at all. Turning it off
    // lives on ⚡ in the auto-reise header, where it says so.
    if (loadAutoMode()) { navTo('v-auto'); return; }
    // Switching it on from here is still a choice — you asked for this screen
    // and get it next time too. Switching it OFF is not this button's job;
    // that is a preference, and the else branch that used to do it here has
    // been unreachable since v1.62.0.
    saveAutoMode(true);
    _syncSmart();
    // show() does NOT call _enter — that map is for history restore — so the
    // screen has to be told to draw itself. Without this the first time you
    // ever switched the mode on you got an empty screen, which is now the
    // main way in rather than a corner of the menu.
    if (on) {
      window._resetAuto && window._resetAuto();
      show('v-auto');
      window._renderAuto && window._renderAuto();
    }
    else { show('v-board'); window._startBoard && window._startBoard(); }
  });

  // Re-fetch, not reload. resetAuto + renderAuto is the same pair the history
  // restore uses: it drops the cached stop and directions so renderAuto asks
  // for the nearest stop and its departures again. The board's own ↻ is a
  // location.reload(), which here would throw away the position and wait for
  // GPS all over again.
  bindAutoTopp();   // fast topp, kartet krymper med rullingen (v1.218.348)
  const refresh = document.getElementById('auto-refresh');
  if (refresh) refresh.addEventListener('click', () => {
    window._resetAuto && window._resetAuto();
    window._renderAuto && window._renderAuto();
  });
  document.getElementById('auto-manual').addEventListener('click', () => {
    window._showSettings && window._showSettings();
    show('v-settings');
  });

  document.getElementById('prefs-btn').addEventListener('click', () => {
    window._showPrefs && window._showPrefs();
    show('v-prefs');
  });

  document.getElementById('fav-btn').addEventListener('click', () => {
    show('v-saved');
    window._renderSaved && window._renderSaved('favs');
  });

  document.getElementById('set-fav-open').addEventListener('click', () => {
    show('v-saved');
    window._renderSaved && window._renderSaved('favs');
  });

  document.getElementById('plan-btn').addEventListener('click', () => {
    show('v-saved');
    window._renderSaved && window._renderSaved('plan');
  });

  ['s-plan-btn', 't-plan-btn', 'set-plan-btn'].forEach(id => {
    document.getElementById(id).addEventListener('click', () => {
      show('v-saved');
      window._renderSaved && window._renderSaved('plan');
    });
  });

  document.querySelectorAll('.saved-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      window._renderSaved && window._renderSaved(btn.dataset.tab);
    });
  });

  document.getElementById('leisure-btn').addEventListener('click', () => {
    // No saveWeekendMode: going to a screen is not choosing it as the one the
    // app opens on. Reported — this entry silently rewrote that preference.
    show('v-leisure');
    window._renderExplore && window._renderExplore();
  });

  document.getElementById('spectate-btn').addEventListener('click', () => {
    show('v-saved');
    window._renderSaved && window._renderSaved('find');
  });
  document.getElementById('t-spec-btn').addEventListener('click', () => toggleSpectatePanel('follow-jny-panel-track'));

  document.getElementById('saved-back').addEventListener('click', () => goBack('v-board'));

  document.getElementById('s-back').addEventListener('click', () => goBack('v-board'));


  document.getElementById('alight-btn').addEventListener('click', (e) => {
    if (!confirmTap(e.currentTarget, 'sikker? trykk igjen', () => {
      window._clearJny && window._clearJny();
      etterReise();
    })) return;
  });

  document.getElementById('route-btn').addEventListener('click', () => {
    window._showSettings && window._showSettings();
    show('v-settings');
  });

  document.getElementById('set-back').addEventListener('click', () => goBack('v-board'));

  document.getElementById('set-prefs-link').addEventListener('click', () => {
    window._showPrefs && window._showPrefs();
    show('v-prefs');
  });

  document.getElementById('prefs-back').addEventListener('click', () => goBack('v-board'));
  // TAKK TIL TJENESTENE (v1.218.711): ♥ i headeren åpner en modal med tjenestene appen bygger på.
  { const t = document.getElementById('prefs-takk'); if (t) t.addEventListener('click', () => åpneTakk(document, t)); }
  { const t = document.getElementById('om-takk'); if (t) t.addEventListener('click', () => åpneTakk(document, t)); }
  // v1.218.712: også i hovedmenyen; menyen lukkes først, så modalen ikke åpnes bak den.
  { const t = document.getElementById('takk-meny-btn'); if (t) t.addEventListener('click', () => { closeBoardMenu(); åpneTakk(document, document.getElementById('board-more-btn') || t); }); }
  // TESTING OG MÅLING (v1.218.416): undermenyen under Innstillinger.
  document.getElementById('prefs-test-btn').addEventListener('click', () => { window._showPrefs && window._showPrefs(); show('v-prefs-test'); });
  document.getElementById('prefs-test-back').addEventListener('click', () => goBack('v-prefs'));

  document.getElementById('set-apply').addEventListener('click', () => {
    if (window._applyRoute && window._applyRoute()) {
      updateHeader();
      state.deps = [];
      show('v-board');
      window._startBoard && window._startBoard();
    }
  });

  document.getElementById('set-save-fav').addEventListener('click', () => {
    const dir = config.dirs[state.dIdx];
    const added = addFav(dir);
    const msg = document.getElementById('set-fav-msg');
    msg.textContent = added ? '★ lagret' : 'allerede lagret';
    msg.style.display = 'block';
    setTimeout(() => { msg.style.display = 'none'; }, 2000);
  });

  document.getElementById('stop-set').addEventListener('click', () => {
    const v = document.getElementById('stop-input').value.trim();
    if (v) {
      config.dirs[state.dIdx].stopId = v;
      window._logMsg && window._logMsg('stop overstyrt: ' + v);
      window._fetchBoard && window._fetchBoard();
    }
  });

  document.getElementById('walk-set').addEventListener('click', () => {
    const v = parseInt(document.getElementById('walk-input').value, 10);
    state.walkOvr = (isNaN(v) || v <= 0) ? null : v;
    window._logMsg && window._logMsg('gangtid: ' + (state.walkOvr !== null ? state.walkOvr + ' min' : 'reset til beregnet'));
    window._updateWalkDbg && window._updateWalkDbg();
  });
}
