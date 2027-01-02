// All user-specific localStorage keys — used for migration and profile deletion.
const ALL_KEYS = [
  // Knappebruk (v1.212.0): tellere per knapp og dag, bak samtykket.
  't.knappebruk', 't.bilSvar',
  't.dest', 't.dep', 't.via', 't.walkSpeed', 't.walkBuf', 't.walkFrom',
  't.weekendMode', 't.theme', 't.kart', 't.dir', 't.jny', 't.favs', 't.plan',
  't.calSeq',
  't.lead', 't.modes', 't.recentDests', 't.lastBoard', 't.route', 't.return', 't.returnSkip', 't.alertHid',
  // Both decide which screen the app opens on — t.autoMode directly, and
  // t.smartHist because the landing ladder falls through to auto-reise
  // exactly when there is no history. A key that picks the first screen has
  // to travel with the profile and be deleted with it.
  't.autoMode', 't.smartHist',
  // Hvilken telling vanene er skrevet med (v1.202.0). Følger profilen, så en
  // ny profil nullstilles ikke på nytt for noe den aldri hadde.
  't.vaneTelling',
  // Legacy. v1.72.0–v1.85.0 kept an interchange register here; v1.88.0
  // replaced the whole idea with the reader's own most-used stops. Nothing
  // writes it any more — it stays listed so a value left behind is still
  // deleted with the profile that made it.
  't.hubs',
  // Which order the auto-reise list is drawn in. A display choice, but one
  // the reader made, so it travels with the profile like the rest.
  't.autoSort',
  't.autoKartSkjult',
  't.hånd',
  't.gangAlternativ',  // v1.218.302: lengste gange til et annet stopp for færre bytter (min, 0 = av)            // v1.218.73: høyre- eller venstrehendt (kartknappenes hjørne)   // v1.218.67: skjulte transportmidler i auto-reise-kartet
  // Om kartet i auto-reise er skjult (v1.218.4).
  't.autoKart', 't.reisekortH',
  // Hvilke folder brukeren har åpnet (v1.218.413): navn → åpen. Nivå 1.
  't.folder',
  // Skjermen appen åpner på (v1.218.419): autorute · autokort · reisekort. Nivå 1.
  't.startSkjerm',
  't.autoKartForm',
  // Linjene du har bekreftet eller rettet i auto-reise (v1.218.19). Nivå 1.
  't.linjeSvar',
  't.hjemSkjult',
  't.hjemHoldSett',
  // Turopptak om bord (v1.218.20). Nivå 3: samtykke, 7 døgn.
  't.turopptak',
  // Svarene dine på «neste reise» (v1.218.22). Nivå 1.
  't.nesteSvar',
  // Når neste spørsmål om vanene dine tidligst kommer (v1.218.100). Nivå 1.
  't.intervju',
  // Auto-tavle i menylinjen (v1.218.123). Nivå 1.
  't.autoTavleIMeny',
  // Retningsvalget i Auto-tavle (v1.218.185). Nivå 1.
  't.autoTavleRetning',
  't.rekkevidde',
  // Retningsvalgets minne (v1.218.518): når valget ble gjort, om det huskes, og hvilke formål du velger når (lokalt, slettes med «slett alt appen husker»). Nivå 1.
  't.retningValgTid',
  't.retningHusk',
  't.retningLogg',
  // Anbefalingsregnskapet (v1.218.602): hva appen anbefalte og hva som ble utfallet (avledet, aldri spurt); lokalt, slettes med «slett alt appen husker». Nivå 1.
  't.anbefalingsregnskap',
  // Avstigningsregnskapet (v1.218.637): hvor du sannsynligvis gikk av (stoppnavn, ingen koordinater), målt av appen; lokalt, slettes med «slett alt appen husker». Nivå 1.
  't.avstigningsregnskap',
  // Anbefalt avstigning per tur (v1.218.644): hvilket stopp «Gå av ved X» sa (turId, stoppnavn/id, tid; ingen koordinater), maks 40 / 48 timer; lokalt, slettes med «slett alt appen husker». Nivå 1.
  't.avstigningsanbefalt',
  // Fokusvisning (v1.218.639): av/på; lokalt, slettes med «slett alt appen husker». Nivå 1.
  't.fokus',
  't.fokusAlt',
  't.stederVelger',    // v1.218.577: 'av' = stedsvelgeren er skjult fra grensesnittet (og laget er av); gruppevalget beholdes
  't.stederCache',     // v1.218.708: stedssvar fra Overpass (24 t, maks 30), så en omlasting ikke henter alt på nytt og utløser 429
  't.stederGrupper',   // v1.218.576: gruppene i stederlaget (kaffe, mat, …); ingen valgt = laget er av
  // Ruter du har åpnet (v1.218.534): lokalt, slettes med «slett alt appen husker». Nivå 1.
  't.ruteValg',
  // Stopp du har sagt nei til som forslag på hjem (v1.218.519). Nivå 1.
  't.hjemForslagAvvist',
  't.turruteLag',
  't.opplevelseKategorier',
  // GPS-fikstakt, diagnostisk måling (v1.218.333): tellere per døgn, 7 døgn, bak samtykket. Nivå 3.
  't.fikstakt',
  // Geografisk drift, diagnostisk måling (v1.218.336): tellere/histogrammer per døgn, 7 døgn, bak samtykket. Nivå 3.
  't.driftmaling',
  // Velkomstlinjen i Auto-tavla er vist (v1.218.334). Nivå 1.
  't.velkommenSett',
  // Når «legg til på hjemskjermen» sist ble avvist (v1.218.335). Nivå 1.
  't.installHint',
  // Kartets fokus per kart, og Rutes linjefilter per rute (v1.218.187). Nivå 1.
  't.kartFokus',
  't.ruteLinjer',
  // Punktet du bekreftet «du er her» på (v1.218.203). Nivå 1.
  't.herBekreftet',
  // Onboarding steg 1 (v1.218.251): posisjonen forklart; kortet om faste stopp avvist.
  't.posForklart', 't.fasteStoppAvvist', 't.onbRetningSett', 't.bilJa', 't.bilTving', 't.moteForsøk',
  // Onboarding steg 2 (v1.218.257): dagen et spørsmål sist ble besvart.
  't.spurtDag',
  // Onboarding steg 3 (v1.218.258): stoppet du sa nei til som hjemover.
  't.hjemoverForslagAvvist',
  // Klokkeslettene for «avganger etter …» (v1.218.132). Nivå 1.
  't.autoFraTider',
  // Fast dato for «avganger etter …» fra rullehjulene (v1.218.140). Nivå 1.
  't.autoFraDato',
  // Dine hjemover-stopp for Auto-tavle (v1.218.146). Nivå 1.
  't.hjemoverStopp',
  // Dine jobbover-stopp (v1.218.608, src/reisekontekst.js) — likeverdig med hjemover. Nivå 1.
  't.jobboverStopp',
  // Foretrukket avstigning per reisekontekst (v1.218.609, src/reisekontekst.js): {hjem?, jobb?} = {id, name}. Nivå 1.
  't.reisemaalForetrukket',
  // Rute-kartets form (v1.218.129). Nivå 1.
  't.ruteKartForm',
  // Underveis-kartets form (v1.218.154). Nivå 1.
  't.underveisKartForm',
  // Avgangsdetalj-kartets form (v1.218.163). Nivå 1.
  't.detaljKartForm',
  // Auto-reise valgt bort fra menylinjen (v1.218.125). Nivå 1.
  't.autoReiseIMeny',
  // Linjene du har skjult i kartets lag-panel (v1.218.110). Nivå 1.
  't.autoKartSkjulteLinjer',
  // Antatt avstigning til du har svart (v1.218.103). Nivå 1, høyst 7 døgn.
  't.avstigningVent',
  // Brukerprofilen (v1.218.29): hjem, jobb og vanene du har bekreftet. Nivå 1.
  't.profil',
  // Testposisjon i stedet for GPS (v1.218.46).
  't.testPos',
  // Låsen på turen du sitter på, så den overlever en omlasting (v1.218.25).
  't.ombordLås',
  // Legacy. v1.79.0 stored whether the nearby-stops list was open; v1.83.1
  // made that a module variable so the list starts collapsed every time.
  // Nothing writes this any more — it stays listed so a value left over from
  // that build is still deleted with the profile that made it.
  't.autoStops',
  // Found missing all at once by a test that enumerates them, after t.destPeek
  // was noticed by hand. Every one is personal, and t.homeLL is the one that
  // matters: the privacy page promises the app does not track you, so a
  // remembered position has to die with the profile that made it.
  't.destPeek', 't.freqArr', 't.freqDep', 't.homeLL', 't.palette', 't.walkDist3', 't.gangStigning2', 't.walkDist2', 't.gangStigning',
  // Legacy: avstander målt langs omveier før v1.207.0. Ingen skriver den
  // lenger; listet så en verdi som ble liggende slettes med profilen.
  't.walkDist',
  // What the app remembers about the last seven days, and whether it was
  // allowed to. The log can hold coordinates, so it is the single most
  // personal key here — and it belongs in this list for exactly the reason
  // the list exists: a key missing from it survives a profile deletion.
  't.events', 't.memoryConsent',
  // «Fortsett utflukten» (v1.218.x): oppsettet og den ene åpne turen, høyst 30 min, skrevet bare når brukeren forlater Utflukt med en tur åpen, slik at en omlasting ikke kaster hen til Auto-reise.
  // Inneholder startstedet og en tur, så den følger profilen og slettes med den (og av «slett alt appen husker»).
  't.utfluktFortsett',
  // Turene brukeren har merket i Utflukt (bokmerket): hele tur-objektet, lokalt på enheten. Manglet her, så «slett alt» og profilsletting tok dem ikke med.
  'utflukt_lagret',
  // Utflukt i menylinjen (på/av) og valgt kartstil på Utflukt-kartet (standard/topo). Nivå 1.
  't.utfluktIMeny', 't.utfluktKartstil',
  // Hvor mange ganger hvert sted er lagret (score for «Anbefalt», høyst 300 steder). Nivå 1.
  't.utfluktScore',
  // Reise (eksperiment) i menylinjen: på/av, standard av. Nivå 1.
  't.reiseIMeny',
  't.optimaliser',
  // Hvilke skjermer som står i menylinjen (liste, høyst fem; Underveis kommer av seg selv). Erstatter de fire på/av-valgene over, som leses som utgangspunkt til noe er valgt. Nivå 1.
  't.menyValg',
];

const PROFILES_KEY = '__profiles';
const ACTIVE_KEY   = '__activeProfile';

/**
 * One-time migration: copy any pre-profile t.* keys into the 'default'
 * namespace.
 *
 * I TRY/CATCH, OG IKKE FOR SIKKERHETS SKYLD.
 *
 * `storage` under (linje 88) pakker hvert eneste oppslag i try/catch — den
 * som skrev den visste at `localStorage` kan KASTE, ikke bare returnere
 * null. Men dette kallet står på MODULNIVÅ og var ubeskyttet, så i Safaris
 * private modus, med informasjonskapsler avslått, eller i en iframe uten
 * tilgang, kastet det under import.
 *
 * Et kast under import er ikke en manglende innstilling. Det er en app som
 * ikke starter — en helt hvit skjerm, uten en linje i loggen, fordi loggen
 * heller ikke rakk å bli til.
 *
 * Funnet ved at en prøve av noe helt annet feilet med «Access is denied for
 * this document». Det er samme form som `logMsg` i v1.177.0: et kall i en
 * oppstartssti som tar med seg alt rundt seg når omgivelsen ikke er den vi
 * antok.
 *
 * Feiler den, har leseren en nettleser som ikke husker noe uansett, og appen
 * kjører videre uten hukommelse. Det er langt bedre enn ingen app.
 */
(function migrate() {
  try {
    _migrate();
  } catch (_) {
    /* Ingen lagring å flytte, og ingenting å si om det: `storage` under er
     * alt bygget for at hvert oppslag kan slå feil. */
  }
})();

function _migrate() {
  if (localStorage.getItem(ACTIVE_KEY)) return;
  localStorage.setItem(PROFILES_KEY, JSON.stringify(['default']));
  localStorage.setItem(ACTIVE_KEY, 'default');
  ALL_KEYS.forEach(k => {
    const v = localStorage.getItem(k);
    if (v !== null) {
      localStorage.setItem('default::' + k, v);
      localStorage.removeItem(k);
    }
  });
}

export function listProfiles() {
  try { return JSON.parse(localStorage.getItem(PROFILES_KEY)) || ['default']; }
  catch { return ['default']; }
}

export function getActiveProfile() {
  return localStorage.getItem(ACTIVE_KEY) || 'default';
}

export function createProfile(name) {
  const profiles = listProfiles();
  if (!profiles.includes(name)) {
    profiles.push(name);
    localStorage.setItem(PROFILES_KEY, JSON.stringify(profiles));
  }
}

export function switchProfile(name) {
  localStorage.setItem(ACTIVE_KEY, name);
  window.location.reload();
}

export function deleteProfile(name) {
  if (name === 'default') return;
  ALL_KEYS.forEach(k => localStorage.removeItem(name + '::' + k));
  const remaining = listProfiles().filter(p => p !== name);
  localStorage.setItem(PROFILES_KEY, JSON.stringify(remaining.length ? remaining : ['default']));
  if (getActiveProfile() === name) switchProfile('default');
}

function _key(k) {
  return getActiveProfile() + '::' + k;
}

export const storage = {
  get:    (k)    => { try { return localStorage.getItem(_key(k));         } catch { return null; } },
  set:    (k, v) => { try { localStorage.setItem(_key(k), v);             } catch {} },
  remove: (k)    => { try { localStorage.removeItem(_key(k));             } catch {} },
};
