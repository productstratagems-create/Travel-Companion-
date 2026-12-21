# Fokusvisning — forslag (Saab Night Panel-prinsippet)

Status: **forslag, ikke bygd.** Ingen skjerm, kode eller test er endret. Dette dokumentet er det felles grunnlaget for en senere, godkjent bygging.

## Hva det er, og hva det ikke er
Fokusvisning handler om **oppmerksomhet, ikke lysstyrke**. Det er ikke mørk modus (den finnes, standard dark/bluegrey, `src/theme.js`) og ikke et nattmodus; det skal virke også på dagtid.

Inspirasjonen er Saabs Night Panel (opprinnelig Black Panel): introdusert i Saab 900 i 1993, flyinspirert («dark cockpit»). Alt panellys slås av unntatt fartsmåleren; varsellamper virker fortsatt, og et instrument vekkes igjen når det blir relevant (lavt drivstoff, høy temperatur, høyt turtall). Poenget: Saab fjernet ikke informasjon — de fjernet behovet for å forholde seg til informasjon som ikke er relevant akkurat nå. (Årstall og «70 % mindre distraksjon» har ikke primærkilde.)

Det er et **presentasjonslag** over det beslutningsmotoren (`docs/beslutningsmotor.md`) allerede vet. Ingen ny fase, ingen nye rangeringsregler, ingen endring i `avgjørUtfall`, `sammendrag` eller `kontekstFase`.

## Brukeropplevelsen
Én bryter: **Fokusvisning**, av som standard, valget huskes lokalt. Når den er på viser skjermen det brukeren skal *gjøre*, ikke et kort å lese:

    DIN NESTE AVGANG                REKKER
    BUSS 3 · mot Kolsås
    GÅ OM  3 min      AVGANG 23:48
    GÅ TIL Spor 1 · Mortensrud
    Ankomst 00:13 · 1 min margin

Alt annet er **foldet sammen, ett trykk åpner** («ingenting kastes for å rydde»).

### Per skjerm (hver skjerm beholder sitt eget beslutningsinnhold)
| Skjerm | Står igjen | Foldet |
|---|---|---|
| Reisekort (først) | linje + retning, neste handling, gå om / tid til avgang, hvor man går, stopp + plattform når kjent, avgangstid, margin / «rekker». Ankomst sekundært | alternative avganger, andre reisemuligheter, begrunnelser, filtre/redigering, sekundær kontekst |
| Auto-tavla | nærmeste relevante avganger: linje, retning, tid, plattform | lange lister, mindre relevante retninger, sekundære stopp |
| Underveis | neste stopp, hvor man går av, evt. bytte, endringsvarsler | historikk, rutedetaljer, gjennomførte etapper |
| Rute | valgt rute, neste etappe, tidspunkt, kritiske bytter | alternativsammenligning (modusen er mindre nyttig under aktiv planlegging) |
| Utflukt | neste stopp, retning, avstand, fremdrift | inspirasjon, lange beskrivelser under gjennomføring |
| Innstillinger/redigering | uendret | — |

### Forhold til Running / Comfort / Planning
Fokus er et lag på tvers, ikke en konkurrent: Running + Fokus = én anbefaling, én handling, én avgang. Comfort + Fokus = komfortabel anbefaling med gange og margin synlig. Planning + Fokus er lite hensiktsmessig (sammenligning *er* oppgaven).

## Dynamisk: det som vekker visningen igjen
Fokus er ikke statisk minimalisme. Endringer som betyr noe bryter gjennom:

| Hendelse | Vises | Datagrunnlag i dag |
|---|---|---|
| Avgang innstilt | ny anbefaling + konsekvens | finnes (innstilte avganger står overstrøket) |
| Rekker ikke | neste gjennomførbare mulighet | finnes (`rekkeFor`) |
| Plattform endres | ny plattform, tydelig varsel | **ikke avklart** — må sjekkes mot Entur |
| Nærmer seg holdeplassen | inngang, stoppested, retning | finnes (posisjon, `kontekstFase`) |
| Bussen nærmer seg | relevant avgang (+ boarding) | **delvis** — kjøretøyposisjoner dekker ikke Ruter, T-bane, trikk |
| Bytte nødvendig | neste linje, retning, hvor | finnes (overgangsgrener) |
| GPS usikker | tydelig usikkerhet | finnes (grå prikk, `posGrå`) |
| Fremme | bekreftelse, evt. neste mulighet | finnes (ombordlåsen) |

Der data ikke finnes, kobles ikke utløseren; appen sier «ikke tilgjengelig» framfor å anta.

## Regler som ikke kan brytes
1. **Ikke skjul usikkerhet.** Ukjent plattform, gammel/grå posisjon, «leter», «avslått», uavklart «rekker?» står alltid. Fokus fjerner støy, ikke forbehold (AGENTS.md: «Si hva du ikke vet»; grå prikk = ingen rekker/rekker ikke). Saab er trygt fordi en feil tenner lyset; i appen leses stillhet som «alt i orden».
2. **Skjult er foldet**, aldri slettet.
3. **Av som standard.** Ny lagringsnøkkel må registreres i `src/storage.js` og slettes med «slett alt appen husker».

## Åpne valg (brukerens)
1. **Kartet.** AGENTS.md krever «romlig, ikke bare tekstlig». Anbefaling: liten kartstripe med deg + stoppet før påstigning, skjult ombord; detaljert kart foldet.
2. **Aktivering.** Knapp alene (anbefalt), eller at fasen (`på vei`/`ombord`) *foreslår* modusen uten å slå den på.
3. **Navn.** «Fokusvisning» (anbefalt) eller «Reisefølge – Fokus».

## Bygging (senere, hvert trinn med eget ja)
1. Knapp + Reisekort, én reise fra «på vei til stoppet» til «ombord». 2. Underveis. 3. Auto-tavla. 4. Rute/Utflukt.
Gjenbruk: `src/ui/reisekort.js` (`KORT_VISNINGER`, `rk-lav`/`rk-trangt` på visningsroten), `src/ui/anbefalingKort.js`, `src/ui/tavleRad.js`, `src/kontekstFase.js`, ett navngitt «viktigste»-sett per visning bundet av test.

## Ikke verifisert
Ingen skjerm er sett i modusen (den finnes ikke); inventaret er lest fra kode og HTML, ikke fra render; utløserne er ikke prøvd mot ekte data (sandkassen når ikke api.entur.io).
