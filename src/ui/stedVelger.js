/**
 * «ER DETTE RIKTIG STED?» (v1.218.197, onboarding steg 1). Bestilt: «har
 * appen satt bruker på riktig sted? Dersom bruker er uenig må bruker kunne
 * sette rett sted.» Linja øverst på Auto-tavle, og panelet bak «ikke riktig?».
 * Stedet du velger settes som `walkFromLL` — samme mekanisme som «gå fra» i
 * innstillinger, og prikken tegnes allerede som «satt av deg».
 */
import { esc } from './fmt.js';
import { tavleRadHtml } from './tavleRad.js';

/** Linja. Ren. */
export function herLinjeHtml({ kind, navn, acc, flyttet, ca, spør, flyttetM }) {
  const n = esc(navn || 'ukjent sted');
  if (kind === 'manuell' && spør) {
    // SPØRSMÅLET (v1.218.430): GPS har flyttet seg vedvarende siden du valgte stedet (src/valgtSted.js). Valget er ditt; «nei, behold» setter terskelen på nytt.
    const avst = Number.isFinite(flyttetM) ? ' (ca. ' + (flyttetM >= 1000 ? (flyttetM / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(flyttetM / 50) * 50 + ' m') + ')' : '';
    return '<div class="her-linje her-spørsmål"><span class="her-tekst">Du har flyttet deg siden du valgte <b>' + n + '</b>' + avst + '. Gå tilbake til posisjonen din?</span>'
      + '<span class="her-valg"><button type="button" class="her-knapp" data-her="gps">ja, bruk posisjonen min</button>'
      + '<button type="button" class="her-knapp her-stille" data-her="behold">nei, behold stedet</button></span></div>';
  }
  if (kind === 'manuell') {
    return '<div class="her-linje her-manuell"><span class="her-tekst">📍 Du har valgt: <b>' + n + '</b></span>'
      + '<button type="button" class="her-knapp" data-her="gps">↺ bruk GPS igjen</button>'
      + '<button type="button" class="her-knapp her-stille" data-her="velg">endre</button></div>';
  }
  if (kind === 'ukjent') {
    return '<div class="her-linje her-ukjent"><span class="her-tekst">Hvor er du?</span>'
      + '<button type="button" class="her-knapp" data-her="velg">🔍 velg sted</button></div>';
  }
  if (kind === 'spørsmål') {
    return '<div class="her-linje her-spørsmål"><span class="her-tekst">◌ Er du her? <b>' + n + '</b>'
      // Ingen «(±1126 m)» (v1.218.212): et tall som tikker er uro, og
      // usikkerheten vises på kartet (ringen) — godkjent mønster i AGENTS.md.
      + '</span>'
      + '<span class="her-valg"><button type="button" class="her-knapp" data-her="ja">ja</button>'
      + '<button type="button" class="her-knapp" data-her="velg">nei, velg sted</button></span></div>';
  }
  // BEKREFTET (v1.218.202): ingen spørsmål — hele linja er en stille knapp
  // («endre sted» for skjermleseren), så du kan rette den senere.
  // PÅSTAND = BEKREFTET (v1.218.218): ingen «Stemmer det? ja / ikke riktig?»
  // — det var maset. Hele linja er en stille knapp til stedvelgeren. Er
  // posisjonen usikker eller gammel: «ca.», dempet, uten tall.
  if (kind === 'bekreftet' || kind === 'påstand') {
    return '<button type="button" class="her-linje her-bekreftet' + (ca ? ' her-ca' : '') + '" data-her="velg" aria-label="Du er her: ' + (ca ? 'ca. ' : '') + n + '. Endre sted">'
      + '<span class="her-tekst">● Du er her: ' + (ca ? '<span class="her-ca-ord">ca.</span> ' : '') + '<b>' + n + '</b></span></button>';
  }
  // Påstand: adressen på egen linje, valgene under — adresser kan være lange,
  // og en knapp som hopper mellom linjene er uro (rapportert i portrett).
  return '<div class="her-linje"><span class="her-tekst">● Du er her: <b>' + n + '</b></span>'
    + '<span class="her-valg"><span class="her-spm">Stemmer det?</span>'
    + '<button type="button" class="her-knapp" data-her="ja">ja</button>'
    + '<button type="button" class="her-knapp her-stille" data-her="velg">ikke riktig? ›</button></span></div>';
}

/** Panelet. Ren. `nære`: [{ id, name, distM }]. */
export function stedPanelHtml(nære, manuell) {
  return '<div class="her-panel">'
    + '<div class="set-label">hvor er du?</div>'
    + '<input id="her-sok" class="her-sok" type="search" autocomplete="off" placeholder="adresse, sted eller stopp">'
    + '<div id="her-sugg" class="sugg-list" hidden></div>'
    + ((nære || []).length ? '<div class="set-label">i nærheten</div>' + nære.slice(0, 5).map((s, i) =>
      '<button type="button" class="nearby-btn her-nær" data-her-i="' + i + '"><span class="nearby-name">' + esc(s.name)
      + '</span><span class="nearby-dist">' + (Number.isFinite(s.distM) ? s.distM + ' m' : '') + '</span></button>').join('') : '')
    + '<button type="button" class="her-knapp" data-her="kart">📍 trykk i kartet der du er</button>'
    + (manuell ? '<button type="button" class="her-knapp" data-her="gps">↺ bruk GPS igjen</button>' : '')
    + '<button type="button" class="her-knapp her-stille" data-her="lukk">avbryt</button>'
    + '</div>';
}

/** Har du flyttet deg langt fra der du valgte stedet? Da spør vi om GPS igjen. */
export { FLYTT_MIN_M as MANUELL_FLYTT_M } from '../valgtSted.js';   // én terskel (v1.218.430)

/**
 * Første åpning (v1.218.376, bygger på v1.218.251/.334): hva appen er og hvorfor den vil vite hvor du er — før nettleseren spør. Ren.
 * Bestilt: mer imøtekommende og pen for en ny bruker, uten å diktere for mye. Overskrift i to toner (poenget i aksentfarge), én støttelinje, en MERKET EKSEMPELRAD
 * (den ekte tavleraden, ikke et skjermbilde: den følger appen), én tydelig hovedknapp med personvern-linja rett under, og «velg sted i stedet» som egen knapp.
 * Ordlyd og eksempel er byttbare deler; strukturen er hero → eksempel → valg.
 */
export function posForklaringHtml(nå = Date.now()) {
  const eks = tavleRadHtml({ d: { lines: [{ code: '3', mode: 'metro' }], frontText: 'Kolsås' }, ms: nå + 9 * 60000, call: { quay: { publicCode: '2' } }, rekker: true, gåOm: 4, best: true,
    ank: { navn: 'Jernbanetorget', ms: nå + 34 * 60000 }, herNavn: null }, nå, 0).replace(/^<button type="button"/, '<div').replace(/<\/button>$/, '</div>');
  return '<div class="her-linje her-forklar her-hero">'
    + '<h2 class="her-overskrift">Ikke bare når banen går — <span>når du må gå.</span></h2>'
    + '<p class="her-støtte">Se hvilket stopp du skal til og hvordan du kommer deg dit, når du må gå hjemmefra for å rekke den, og hva som venter framme.</p>'
    + '<div class="her-eksempel" role="img" aria-label="Eksempel på en avgang: gå om 4 minutter, T-bane 3 mot Kolsås, spor 2"><span class="her-eksempel-merke">Eksempel</span>' + eks + '</div>'
    + '<div class="her-valg her-valg-stor">'
    + '<button type="button" class="cta-btn her-hoved" data-her="pos">📍 Bruk posisjonen min</button>'
    + '<small class="her-merk">🔒 Posisjonen blir på telefonen.</small>'
    + '<button type="button" class="her-sekundær" data-her="velg">Velg sted i stedet</button>'
    // Valget er ikke bundet (v1.218.377/.378): sier hvor det endres. Stedslinja øverst skjules når posisjonen er sikker (v1.218.221), så løftet peker på det som alltid finnes: Innstillinger → Sted (og prikken i kartet).
    + '<small class="her-merk her-endre">Du kan endre dette senere under Innstillinger → Sted, eller ved å trykke på prikken din i kartet.</small></div>'
    + '</div>';
}
/** Velkomstlinjen (v1.218.334): vises én gang for den som alt har gitt tillatelse (ingen forklaringskort), og kan lukkes. Ren. */
export function velkommenHtml() {
  return '<div class="her-linje her-velkommen"><span class="her-tekst"><strong>Slik leser du tavla:</strong> øverst står stoppet du er ved. Under står avgangene, med hvor lenge du har før du må gå. Trykk på en avgang for å se hele turen.</span>'
    + '<button type="button" class="her-knapp her-stille" data-her="velkommen-ok">ok</button></div>';
}
