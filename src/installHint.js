/**
 * «LEGG TIL PÅ HJEMSKJERMEN» (v1.218.335, onboarding del B). Rene beslutninger og tekst — ingen state, DOM eller nett.
 *
 * Diskret og sent: hintet vises først etter at brukeren har SETT en ekte tavle en stund, aldri i første øyeblikk, aldri når appen
 * alt kjører installert, aldri som modal, og ikke igjen før `AVVIST_DAGER` etter «ikke nå». Det lover bare det vi vet:
 *  - iOS: bare i Safari (Del → Legg til på Hjem-skjerm). Andre nettlesere/innebygde nettlesere (SMS-/sosiale apper) får INGENTING — vi vet ikke hva de kan.
 *  - Android: bare når nettleseren selv har tilbudt installasjon (`beforeinstallprompt` er fanget); da en «Installer»-knapp.
 * IKKE VERIFISERT PÅ EKTE TELEFONER: user-agent-deteksjon er heuristikk; iOS/Android endrer menyer og regler mellom versjoner.
 */
export const INSTALL_KEY = 't.installHint';
export const AVVIST_DAGER = 30;
/** Så lenge tavla må ha stått (ms) før hintet kan vises: aldri i første øyeblikk. */
export const MIN_TAVLE_MS = 20_000;
const DAG = 86_400_000;

/** Kjører appen allerede installert (hjemskjerm)? `win`/`nav` injiseres. */
export function erInstallert(win, nav) {
  try { if (nav && nav.standalone === true) return true; } catch { /* */ }
  try { return !!(win && win.matchMedia && win.matchMedia('(display-mode: standalone)').matches); } catch { return false; }
}

/** 'ios-safari' | 'android-event' | null. null = ikke si noe (vi vet ikke hva nettleseren kan). */
export function installPlattform({ ua, berøring = 0, harEvent = false } = {}) {
  const s = String(ua || '');
  const ios = /iPhone|iPad|iPod/i.test(s) || (/Macintosh/i.test(s) && Number(berøring) > 1);
  if (ios) {
    // Safari har «Safari/» og ingen CriOS/FxiOS/EdgiOS; innebygde nettlesere (Instagram, Facebook …) mangler «Safari/» eller bærer sitt eget navn.
    const safari = /Safari\//.test(s) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA\/|FBAN|FBAV|Instagram|Line\/|MicroMessenger/i.test(s);
    return safari ? 'ios-safari' : null;
  }
  if (/Android/i.test(s) && harEvent) return 'android-event';
  return null;
}

/** Skal hintet stå nå? Alle vilkår må holde. Ren. */
export function skalViseInstallHint({ installert, plattform, tavleSidenMs, avvistMs, nå }) {
  if (installert || !plattform) return false;
  if (!(Number.isFinite(tavleSidenMs) && tavleSidenMs >= MIN_TAVLE_MS)) return false;
  if (Number.isFinite(avvistMs) && nå - avvistMs < AVVIST_DAGER * DAG) return false;
  return true;
}

/** Hintet som HTML (én dempet linje). `data-install` bærer handlingene. */
export function installHintHtml(plattform) {
  if (plattform === 'ios-safari') {
    return '<div class="install-hint"><span class="install-tekst">Vil du ha den på hjemskjermen? Trykk <strong>Del</strong>-knappen i Safari, så <strong>Legg til på Hjem-skjerm</strong>.</span>'
      + '<button type="button" class="her-knapp her-stille" data-install="avvis">ikke nå</button></div>';
  }
  if (plattform === 'android-event') {
    return '<div class="install-hint"><span class="install-tekst">Vil du ha den på hjemskjermen?</span>'
      + '<button type="button" class="her-knapp" data-install="installer">Installer</button>'
      + '<button type="button" class="her-knapp her-stille" data-install="avvis">ikke nå</button></div>';
  }
  return '';
}

/** Fang nettleserens installasjonstilbud (Chrome/Android). Returnerer holderen `{ e }`. */
export const installEvent = { e: null };
export function fangInstallEvent(win) {
  try { win.addEventListener('beforeinstallprompt', ev => { ev.preventDefault(); installEvent.e = ev; }); win.addEventListener('appinstalled', () => { installEvent.e = null; }); } catch { /* */ }
}
