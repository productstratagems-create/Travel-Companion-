/**
 * «Utflukt» — opplevelsespakker (C1 → app). Kjører søkPakker (B4) mot appens egne kilder og viser hver hendelse gjennom den godkjente tekst-/presentasjonsmodellen
 * (visSøk). Skjermen vises under Innstillinger (NAV_UNDER_INNSTILLINGER) og med lenke fra Utforsk. Søket starter ALDRI av seg selv: det går mange oppslag mot
 * Entur, Valhalla og stedstjenestene, så brukeren trykker «Finn dagsturer», og kan avbryte.
 * Ingen endring i søkemodell, grenser eller datakilder. «Søket stoppet av deg» er et inndatafelt til visningslaget (avbruttAvBruker), ikke en søkemodell-tilstand.
 */
import { søkPakker } from '../pakker/pakke.js';
import { lagScenario } from '../pakker/scenario.js';
import { oppdaterSøkemodell } from '../pakker/resultatmodell.js';
import { nesteLørdag } from '../pakker/tid.js';
import { visSøk } from '../pakker/visningsmodell.js';
import { lagPakkeKilder } from '../pakkeKilder.js';
import { state } from '../state.js';
import { goBack } from '../ui/nav.js';
import { byggSkjerm, oppdater, melding, oppsettTekst, ETIKETTER } from './pakkerDom.js';

const NORSK_DATO = new Intl.DateTimeFormat('nb-NO', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Oslo' });

/**
 * @param doc/rot   dokument og beholder (jsdom i tester)
 * @param opt.hentStart  () => { navn, lat, lon } | null   (appen: nærmeste stasjon)
 * @param opt.lagKilder  (signal) => kilder    (appen: lagPakkeKilder; tester: deterministiske kilder)
 * @param opt.nå         () => ms
 * @param opt.tilbake    () => void
 * @param opt.etterSteg   (test) kalles etter hver tegnede hendelse med { visning, modell }
 * @param opt.scenarioVerdier  ekstra scenario-verdier (tester); standard = B4-standard (ingen endring av grenser)
 */
export function lagPakkeSkjerm(doc, rot, opt = {}) {
  const hentStart = opt.hentStart || (() => null), lagKilder = opt.lagKilder || (signal => lagPakkeKilder({ signal })), nå = opt.nå || (() => Date.now());
  let kjører = false, harStartet = false, modell = null, visning = null, forrigeVisning = null, ac = null, kjøring = 0, feil = false;
  const oppsett = () => { const s = hentStart(); return s ? oppsettTekst(s.navn || 'nærmeste stasjon', NORSK_DATO.format(new Date(nesteLørdag(nå()).tidligst))) : ETIKETTER.ingenStart; };

  const tegn = (mel = null) => oppdater(doc, { v: visning, melding: mel, kjorer: kjører, harStartet, oppsett: oppsett() });
  const visTid = m => (m && m.tidMs != null ? { tidSek: Math.round(m.tidMs / 100) / 10 } : {});
  const lag = (m, avbrutt) => { const v = visSøk(avbrutt ? { ...m, pågår: false, avbruttAvBruker: true } : m); return { ...v, ...visTid(m) }; };

  async function start() {
    if (kjører) return; const s = hentStart(); if (!s) { tegn(); return; }
    const mitt = ++kjøring; ac = new AbortController(); kjører = true; harStartet = true; feil = false; modell = null; visning = null; forrigeVisning = null;
    let iter = null;
    try {
      const sc = lagScenario({ start: { navn: s.navn || null, lat: s.lat, lon: s.lon }, ...nesteLørdag(nå()), ...(opt.scenarioVerdier || {}) }), kjørt = new Date(nå()).toISOString();
      const kilder = lagKilder(ac.signal); iter = søkPakker(sc, kilder)[Symbol.asyncIterator]();
      tegn();
      for (;;) {
        const { value: h, done } = await iter.next(); if (done || mitt !== kjøring) break;
        modell = oppdaterSøkemodell(modell, h, { scenario: sc, kjørt }); visning = lag(modell, false);
        const mel = melding(forrigeVisning, visning); forrigeVisning = visning; tegn(mel);
        if (opt.etterSteg) opt.etterSteg({ visning, modell });
        if (ac.signal.aborted) break;
      }
    } catch (e) { if (mitt === kjøring) { feil = true; visning = null; } }
    finally {
      if (iter && ac.signal.aborted) { try { await iter.return(); } catch { /* generatoren er allerede ferdig */ } }
      if (mitt === kjøring) {
        kjører = false;
        if (ac.signal.aborted && modell && modell.pågår) { visning = lag(modell, true); const mel = melding(forrigeVisning, visning); forrigeVisning = visning; tegn(mel); }
        else if (feil) { tegn(); const s = doc.getElementById('pk-status'); if (s) s.textContent = ETIKETTER.kunneIkkeStarte; const o = doc.getElementById('pk-oppsett-tekst'); if (o) o.textContent = ETIKETTER.kunneIkkeStarte; }
        else tegn();
      }
    }
  }
  function avbryt() { if (kjører && ac) ac.abort(); }

  byggSkjerm(doc, rot, { onStart: () => { start(); }, onAvbryt: avbryt, onTilbake: () => { avbryt(); if (opt.tilbake) opt.tilbake(); } });
  tegn();
  return { start, avbryt, oppdaterOppsett: () => tegn(), tilstand: () => ({ kjører, harStartet, visning, modell, feil }) };
}

/** Monterer skjermen i #v-pakker (én gang ved oppstart). Startpunktet er nærmeste stasjon (samme som Utforsk) — aldri en gjetning. */
export function monterPakker() {
  if (typeof document === 'undefined') return null;
  const rot = document.getElementById('v-pakker'); if (!rot || rot._pakker) return null;
  const hentStart = () => { const s = state.nearestStation; return s && Number.isFinite(s.lat) && Number.isFinite(s.lon) ? { navn: s.name || null, lat: s.lat, lon: s.lon } : null; };
  const skjerm = lagPakkeSkjerm(document, rot, { hentStart, tilbake: () => goBack('v-prefs') });
  rot._pakker = skjerm; window._startPakker = () => skjerm.oppdaterOppsett(); window._pakkerSkjerm = skjerm;
  return skjerm;
}
