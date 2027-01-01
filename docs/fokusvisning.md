# Fokusvisning — forslag (Saab Night Panel-prinsippet)

Status: **ferdig bygd, skive 1–5 (v1.218.639–643).** Detaljer: skive 1–4 (vekkelinja v1.218.642): kjerne + Reisekort/Auto-tavla (v1.218.639), Underveis og Avgangsdetaljer (v1.218.640), Rute og Reise (v1.218.641).** Utflukt får med vilje ingen Fokusvisning. Det som står igjen er koblinger som mangler datagrunnlag (se utløsertabellen under skive 4) — se «Bygging» nederst. Dokumentet er det felles grunnlaget.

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
| Utflukt | *(rettet i v1.218.641: ingen Fokusvisning — se skive 3)* | — |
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

## Valgene (avgjort ved «bygg hele opplevelsen»)
1. **Kartet:** står, men filtrert (v1.218.695): på Reisekort med en anbefaling viser det bare deg, stoppet anbefalingen går fra, gangruta dit og den anbefalte avgangens linje — den siste bare når anbefalingen går fra stoppet du står ved (linjene tegnes alltid fra ankeret; går kortet fra et annet stopp tegnes ingen, heller enn feil linje) (`src/ui/fokusKart.js`, v1.218.696). Rammen er deg + kortets stopp. Fra v1.218.697 er «kortets stopp» overskriftens og anbefalingens (`kortetsStopp`), og den anbefalte linja tegnes; se `docs/kart-kort-samsvar.md`. Andre stopp, andre linjer og hovedstoppet (når anbefalingen går fra et annet) tegnes ikke; «vis alt» gir hele kartet. Uten anbefaling, om bord og i bil-modus er kartet som før. Kartets ekstra brytere og verktøysøyle foldes som før. Filterlinja foldes, men er et filter aktivt står «Filter på · vis alt» (v1.218.699, `.fokus-filter`).
2. **Aktivering:** knapp alene (menypunkt og innstilling). Fasen foreslår ikke og slår ikke på.
3. **Navn:** «Fokusvisning».

## Bygging
Bygd i fem skiver, se under. Gjenbrukt: `src/ui/reisekort.js` (`KORT_VISNINGER`), `src/ui/anbefalingKort.js`, `src/ui/tavleRad.js`, `src/kontekstFase.js` (urørt), `src/storage.js`.

## Ikke verifisert (samlet, etter skive 5)
- Sett på skjermen: Reisekort (handlingsboks, lys og mørk), Underveis og vekkelinja, alt mot fikstur-HTML på 390 px. **Ikke sett på skjermen:** Avgangsdetaljer, Rute og Reise (live data), dra-høyden på kortet med Fokus på, og kartet bak kortet.
- Ingen ekte tur har gått gjennom modusen; utløserne er prøvd bare mot fiksturer med to tikk. Sandkassen når ikke api.entur.io, kart eller Valhalla.
- Tidsgrensen på vekkelinja (90 s) og plasseringen over «vis alt» er valg, ikke målt.
- Terskler og regler er de eksisterende; Fokusvisning har ikke innført noen.

## Skive 1 — bygd (v1.218.639)
- `src/fokus.js`: `FOKUS_FOLD` (hva som foldes, per visning) og `FOKUS_ALDRI` (det som sier hva appen ikke vet, og handlingen selv). CSS-en bygges fra `FOKUS_FOLD` (`fokusCss`) og settes inn som `<style id="fokus-css">`; ingen andre steder skriver ned det samme. Test mot ekte `index.html`: ingen fold-regel treffer, ligger i eller omslutter noe i `FOKUS_ALDRI`.
- Bryter: menypunktet «fokusvisning · av/på» i ⋮-menyen og en rad i Innstillinger («fokusvisning: Av / På»). Av som standard; lagres lokalt som `t.fokus` (følger profilen, slettes med «slett alt appen husker»).
- «Fokusvisning · vis alt»-linja nederst (over menylinja) står så lenge Fokus er på på en skjerm med fold; ett trykk viser alt på akkurat den skjermen, «skjul igjen» tilbake. Nullstilles ved skjermbytte og ved av/på.
- `src/ui/fokusHandling.js`: handlingsboksen «DIN NESTE AVGANG» på Auto-tavle/Reisekort (linje, retning, gå om, avgang, gå til, plattform, ankomst, margin). Samme inndata og samme grener som anbefalingskortet; test binder tallet i åtte tilfeller. «Rekker» står bare når appen kan stå inne for det: usikker margin gir «Usikkert om du rekker», rekker ikke gir «Rekker ikke», innstilt gir «Innstilt».
- Foldes i Reisekort/Auto-tavle: «andre reisealternativer» med sortering, spørsmål om deg, favorittruter, «neste reise», filterlinja med «N avganger du ikke rekker», «skriv hvor du skal», kartets ekstra brytere og verktøysøyle, og — bare når handlingsboksen står der — avgangslista, «andre alternativer», anbefalingskortet og «dit du skal»-kortene. Uten anbefaling er lista alt brukeren har, og den står.
- Står alltid: stoppet du er ved og gangtiden, posisjonsmeldinger («gammel», «leter», «avslått»), meldinger om turen, «sitter du på noe?», Underveis-stripa, kartet, ↻ og ⋮.
- Valgene fra åpne-valg-listen er tatt etter anbefalingen: knapp alene, kartet står, navnet er «Fokusvisning».

## Bygging, status (skive 5: oppryddet)
1. Kjerne + Reisekort/Auto-tavla — **bygd** (v1.218.639).
2. Underveis + Avgangsdetaljer — **bygd** (v1.218.640): se under.
3. Rute, Reise — **bygd** (v1.218.641); Utflukt — **bevisst ikke**: se under.
4. Vekkelinja — **bygd** (v1.218.642) for innstilt og plattform endret («rekker ikke» fjernet v1.218.677: rutinestøy, kortet skifter stille); resten dekket av felt som aldri foldes, eller ikke koblet (se under).

Sett på skjermen i skive 1: handlingsboksen og «vis alt»-linja i Chromium på 390 px, lys og mørk, mot fikstur-HTML (sandkassen når ikke Entur). Ikke verifisert: ekte turer og ekte data, kartet bak kortet, og dra-oppførselen til kortet med Fokus på.

## Skive 2 — bygd (v1.218.640): Underveis og Avgangsdetaljer
- **Underveis** (`#v-track`): foldes vær (`#t-weather`), 🔗 «finn reise» og 📋 reiseplan, og stopplistene til LATER etapper (`#t-cards .tog-card + .tog-card .tc-stops`). Står: nedtelling og klokkeslett, avstigningskortet, byttevarselet, innstilt, meldinger, «live»-alderen, framdriftsstripa, kartet, linjebrikkene, hver etappes overskrift, den første etappens stoppliste (den bærer neste stopp), og «hva nå?»-panelet ved ankomst (`#t-next`; appen skjuler det selv når det ikke er relevant).
- **Avgangsdetaljer** (`#v-selected`): foldes vær (`.sel-weather`) og reiseplan-folden (`.itin-fold`). Står: tog/retning, live-status, hvor fra, avgang og ankomst, nedtelling til du må gå, «avgikk», meldinger om avgangen, REIS-knappene og kartet.
- Avgjørelse under arbeidet: «neste-panelet» (`#t-next`) foldes IKKE, fordi dokumentet lover «bekreftelse og evt. neste mulighet» ved ankomst, og fordi appen selv bestemmer når det vises.
- Sett på skjermen: Underveis med Fokus på og av (fikstur-HTML, 390 px, mørk). Avgangsdetaljer er testet mot DOM-fikstur, ikke sett på skjermen. Ikke verifisert: ekte turer, alle faser (på plattformen, ankommet) på skjermen.

## Skive 3 — bygd (v1.218.641): Rute og Reise; Utflukt bevisst uten
- **Rute** (`#v-board`): bare filtrene foldes (`#mode-filter`, `#line-filter`, `#line-strip`). Avgangslista er selve ruta, ikke «alternativer», så den står; likeså «din vanlige avgang går ikke»-meldingen, feil, merknader, kartet og «gå tilbake til posisjonen».
- **Reise** (`#v-reise`): foldes sammenligning av transportmiddel (`#rs-sammenlign`), «Eller utforsk videre» (`.rs-utforsk`) og alternativlista (`#rs-alt`) — den siste bare når «neste»-kortet har en klar handling (`.rs-knapp--hoved`); uten handling er lista alt brukeren har. Står: posisjonsbrikken, neste handling, «ser ut til å være om bord»-hypotesen, inngangene, stopp foran, kartet, «gå tilbake til posisjonen» og forløpet.
- **Utflukt (rettelse av dette dokumentets første utkast):** tabellen over lovet «neste stopp, retning, avstand, fremdrift» på Utflukt. Skjermen finnes ikke i den formen: `v-pakker` er oppdag → detaljer → gjennomførbarhet (planlegging og sammenligning), og «Start utflukten» fører videre til Rute/Underveis, som har Fokusvisning. Å folde planlegging er det dokumentet selv kaller lite hensiktsmessig, så Utflukt får ingen fold-sett (testet: `FOKUS_FOLD['v-pakker']` er udefinert, og ingen «vis alt»-linje vises der).
- Sett på skjermen: ikke Rute og ikke Reise (begge tegnes av appen fra live data som sandkassen ikke når); verifisert mot DOM-fikstur med appens egne id-er og klasser. Ikke verifisert: at fikstur-strukturen stemmer med alle tilstander som Reise tegner (ankommet, om bord, ingen anbefaling).

## Skive 4 — bygd (v1.218.642): vekkelinja
`src/ui/fokusVekk.js` (ren) + `settVekk` i `src/fokus.js` + `#fokus-vekk` (role=status, rett over «vis alt»-linja, bare mens Fokus er på). I Reisekort er lista foldet, så en innstilt anbefaling ville bare forsvunnet; nå står én linje: «linje 3 kl. 23:48 er innstilt · ny anbefaling: linje 73 kl. 23:52» (eller «· ingen annen avgang du rekker akkurat nå»). Den sammenligner forrige anbefaling med radstatusen nå (`finnes/rekker/innstilt`, samme `_radStatus` som regnskapet bruker); ingenting oppdiktes. En hendelse står i 90 s (`VEKK_VARER_MS`, hypotese) og gjentas ikke. Innstilt er `aria-live="assertive"`, resten `polite`.

Status per utløser fra dokumentet:
| Utløser | Status |
|---|---|
| Avgang innstilt | **vekkelinja** (Reisekort); på Underveis/Avgangsdetaljer står `#t-cancel`/`#s-alerts` aldri foldet |
| Rekker ikke | **vekkelinja** («Du rekker ikke … lenger · ny anbefaling …»); handlingsboksen sier det også med «Rekker ikke» |
| Plattform endres | **vekkelinja**, bare når begge plattformene er kjent og ulike for SAMME avgang. *Om Entur faktisk oppdaterer plattformen i sanntid er ikke verifisert (sandkassen når ikke api.entur.io).* |
| Bytte nødvendig | dekket: `#t-conn-alert` og avstigningskortet foldes aldri (ALDRI) |
| GPS usikker | dekket: `#auto-her`-meldingene foldes aldri, og handlingsboksen sier «Usikkert om du rekker» |
| Fremme | dekket: Underveis' «ankommet»-kort og «hva nå?»-panel foldes aldri |
| Nærmer seg holdeplassen | ikke koblet (egen linje ville dublert handlingsboksens «gå om»/«ved stoppet») |
| Bussen nærmer seg | **delvis (v1.218.742):** en dempet linje på anbefalt-kortet («Bussen er 1,8 km unna · på vei hit») der Entur har fersk posisjon for akkurat denne bussen; ingenting i Ruter/T-bane/trikk-området. Siden v1.218.745 også som kort linje på vanlige rader innen 20 min (maks 4 linjer). Ikke koblet til Fokus-handlingskortet, og ikke prøvd mot ekte live data |

Ikke verifisert: ekte innstillinger og plattformbytter (kun fiksturer med to tikk); linja er sett på skjermen mot fikstur (lys og mørk), ikke i en ekte tur. Tidsgrensen og plasseringen (over «vis alt») er valg jeg tok, ikke målt.

## Kontekststyrt handlingskort (v1.218.645)
Brukerens prinsipper: (1) hvert element bringer noe nytt, ingen overlapp; (2) **graden av kontekstforståelse styrer hvor mye som pushes** — vet appen lite, står mest. Tre faste plasser (hvilket tog / hero / støtte); fasen kommer fra `kontekstFase` (via `_fasePå`, med ro): «orienterer» (også når ingen påstand), «på vei», «venter». Én tabell, `KORT_ELEMENTER` i `src/ui/fokusHandling.js`, sier hvilke opplysninger som står i hvilken fase; hvert element har sitt eget spørsmål.
| Fase | Står |
|---|---|
| orienterer | tog · avgangstid · hero · sted · gangtid · spor · «Av: stopp + tid» |
| på vei | tog · avgangstid · hero · sted · «N min igjen» · spor |
| venter | tog · avgangstid · hero · spor |
| ombord | ingen boks her (eget kort, skive 2) — lista under står som før |
Statusord står bare ved avvik (*Usikkert om du rekker*, *Rekker ikke*, *Innstilt*); i normaltilstand bærer heroen handling og margin («gå nå» = ingen slingringsmonn, «gå om N» = N er marginen; ravfarge ved stram margin, alltid sammen med ordene). Tilbyderlogoen (Ruters røde #) står ikke i dette kortet. «Gå av ved …»-linja under kortet foldes når kortet står; «Av:» bruker samme kilde (`avstigningMål`, `sentrumAvstigning`). Klokkeslettet står ikke to ganger (er heroen klokkeslett, utgår «avgang»). Faglig grunnlag: fire agenter (wayfinding, human factors, bransjeeksempler, typografi/UU + rød-lag); bare bransjeagenten søkte på nett, de tre andre svarte fra hukommelsen — ingen av dem er sitert som bevis.
**Ikke verifisert:** fasene er bare prøvd mot fiksturer (hvor ofte appen lander i «orienterer» på en ekte tur er ukjent); «N min igjen» forutsetter at gangtiden oppdateres underveis (`anbGang.mins`), ikke prøvd mot ekte GPS; avviksforklaringen «N min tidligere enn foretrukne X» i den foldede linja vises ikke i kortet (finnes under «vis alt»); skive 2 (ombord) er ikke bygd; ingenting er testet med fotgjengere i fart.

## Hele reisen i ett kort (v1.218.646)
Etappe 1 av «kortet følger deg hele veien»: **ombord-kortet** (`src/ui/fokusOmbord.js`) for deg som sitter på en bekreftet tur på Reisekort. Samme tre plasser: hvilket tog · hero «gå av om N min» · hvor og når (+ «N stopp igjen», og «neste: X» bare når det ikke ER avstigningen). Tallene er Underveis' egne (`underveisStatus`): kjenner appen målet ditt står «gå av om»; ellers ærlig «siste stopp om» — appen vet ikke hvor DU skal av. **Bytte og siste strekk** (etappe 2 og 3) står som én linje «Så: bytt til 81 mot Ullevål · 4 min gange» eller «Så: 5 min gange til målet», fra reisen som anbefalte akkurat dette stoppet (`derEtter`/`slåOppEtter`, `t.avstigningsanbefalt` utvidet med `så`); anbefalingen gjaldt et annet stopp, eller ingen reise er sett → ingen «Så» (aldri gjettet). Kortet erstatter handlingskortet når du er om bord.
**Bevisst enkelt i versjon 1:** ingen eget kort etter avstigning (kortet slutter når turlåsen slippes); «Så» finnes bare for reiser appen har vist en «Gå av ved»-linje for (hjem/jobb/sentrum); reiser du startet selv (Underveis) har egne kort der. Når målet er ukjent står stoppnavnet to ganger («mot Stortinget» og «siste stopp Stortinget»): to spørsmål, samme ord, sagt høyt.
**Ikke verifisert:** `line.publicCode` og `fromEstimatedCall.destinationDisplay` i reisesøkets etapper er bare bevist mot fiksturer; at turlåsens id er lik reisesøkets etappe-id mot ekte Entur; ingen ekte tur; fotgjengere/passasjerer i fart er ikke testet.

## Ingenting flyter oppå innhold, og kortet står stille under fingeren (v1.218.647)
Meldt med ekte skjermbilde (iPhone, «vis alt» på): vekkelinja og «vis alt»-pillen var `position:fixed` oppå arket og dekket anbefalingskortet og «Str…»-raden; bunnkortet hakket når det ble dratt. **Rettet:** vekkelinja står i flyten rett over tavla (`plasserFokus`, `src/fokus.js`); «vis alt» står i kortets topplinje på Reisekort (en del av kortet) og er flytende som før på visninger uten kort; `settVekk` skriver bare ved endring (før: ny DOM-node hvert sekund, og en levende region som kunne leses opp igjen); tavla tegnes ikke under drag, men én gang ved slipp (`reisekortDrar`, `rk-sluppet`, samme mønster som tidsvelgeren).
**Målt, og hva som IKKE ble funnet:** drag-simulering i Chromium (CPU 6×, 90 pekerbevegelser) viste ingen forskjell mellom Fokus av, på og på med handlingskort (median ca. 24 ms, p95 30–34 ms) — så `:has()` på visningsroten er **ikke** vist å være årsaken og er ikke endret. Sandkassens tavle er triviell (ingen posisjon), så kostnaden av den ekte tegningen hvert sekund ble heller ikke målt; vakten mot tegning under drag er logisk, ikke målt.
**Ikke verifisert:** at hakkingen er borte **på iPhone** (Safari) — bare brukeren kan bekrefte; årsaken til hakkingen er fortsatt hypotese (tegning hvert sekund under fingeren).


## Etter avstigning, og kortene skjules i «vis alt» (v1.218.648)
Tredje etappe av reisen: du har gått av. Kortet (`src/ui/fokusEtter.js`) viser **bytte** (linje, retning, når den går, spor, gange mellom) eller **siste strekk** (min gange til målet), fra det appen lagret da den anbefalte avstigningen (`derEtter`, nå med avgangstid, spor og målnavn). Det kommer bare når sporet (lest 100 s etter at turlåsen slapp) viser at du gikk av AKKURAT ved det anbefalte stoppet; ellers tier kortet (appen vet ikke hva som venter). Står i 20 min eller til en ny tur låses. I «vis alt» skjules handlings-, ombord- og etter-kortet: hele tavla står da, og kortene ville sagt det samme to ganger (meldt av brukeren).
Ikke verifisert: sporets avstigningsstopp mot ekte turer; Enturs spor/tid i `fromEstimatedCall` (ukjent → utelatt).

## Fra avstigning til framme (v1.218.649)
Kortet følger deg gjennom resten av reisen, fem faser med én definisjon (`etterFase`, `src/ui/fokusEtter.js`): **bytte** (går om N min, spor, N min å gå; «gå nå» i stram ramme når tiden til avgang ≤ gangen), **ved** (innen `AT_STOP_M` fra avgangsstedet: «du er ved stoppet · går …»), **gikk** (90 s etter avgangstiden: «bussen gikk 81» — ingen ny anbefaling, appen har ikke søkt på nytt), **strekk** (siste gange: «N min igjen» regnet fra posisjonen via `walkMinsTo`) og **framme** (innen 40 m fra målet: «Du er framme · mål», står 2 min, så slippes kortet). Når du setter deg på neste tur overtar ombord-kortet (`_lås`). Uten posisjon eller med grå prikk står bare opprinnelig gangtid fra reisesøket — aldri «ved» eller «framme». Koordinater: `derEtter` leser `fromPlace/toPlace.latitude/longitude` (i Entur-spørringen fra før). Kortet står maks 40 min.
Ikke verifisert: mot ekte turer; Enturs koordinater og spor på etappene; terskelen 40 m / 90 s er hypotese.

## Hva som huskes (v1.218.662)
- Fokus av/på: `t.fokus`.
- «Vis alt» / «skjul igjen»: `t.fokusAlt`, liste over visninger der brukeren sist valgte «vis alt». Gjenopprettes i `fokusVisning(id)`; Fokus av/på nullstiller listen.

## Retning og transport (v1.218.669)
`#auto-ikoner` (retning som ikon + valgt retning i ord, transport som ikon, og panelet de åpner) står i `FOKUS_ALDRI`: anbefalingen skal alltid si hva den gjelder. Chip-raden i `#auto-fast` er erstattet av disse.

**Kartet og «vis alt» (v1.218.700):** «vis alt» (☰) er en egen tilstand per visning (`altValgt`). Kartet og «Filter på»-linja leser `fokusFolder(visning)` = Fokus på og ikke «vis alt»; i «vis alt» viser kartet alt, som uten Fokus.

## Fokus-knappen i kortet (v1.218.737)
Fokus (helheten: fra, reisen og til) har en egen knapp med ordet «Fokus» først i knappegruppa øverst til høyre i bunnkortet (`#auto-fokus`, bundet i `src/fokus.js`): samme bryter som «fokusvisning» i Mer-menyen, `aria-pressed` og fylt når den er på. ☰/◐ ved siden av («vis alt» / «skjul igjen») er en annen ting og står som før.

## Toppen i Fokus (v1.218.754)
Med Fokus på og handlingsboksen vist foldes REISEN-raden (`#auto-ikoner`) og «7 ▾»/✦ (`.auto-chips`); stoppnavnet og faktalinja (gangtid, kompass) står. Valgt retning står som én dempet linje `.fokus-retning` (ikke foldbar; bare når retningen ikke er «alle»). De to knappene i overskriftsraden er uendret (v1.218.755): ◐ gjenoppretter vanlig visning (☰ i vis-alt-tilstand; huskes per visning), «Fokus» slår Fokus av/på. Uten anbefaling foldes ingenting. Bundet av `tests/fokusTopp.test.js`.

## Kartknapp: avgang ⇄ ankomst (v1.218.757)
Kartverktøysøylen er foldet i Fokus, men én knapp (`#auto-map-side`) står igjen når Fokus-kartet er aktivt (anbefaling vist): «avgang» (som før: deg, stoppet, gangruta, linja ut) ⇄ «ankomst» (de siste ≤ 4 stoppene inn mot avstigningen eller endestoppet, `ankomstRamme` i `src/ui/fokusKart.js`). Uten kjent linje/mål er knappen merket «ankomst ukjent» og gjør ingenting. Ny anbefaling gir «avgang» igjen. Trykk ramer inn på nytt også etter at du har rørt kartet; ellers er kartet ditt. Bundet av `tests/fokusKartSide.test.js`.

## Fokus med «alle» retninger: ett kort per retning (v1.218.770)

Med «alle» valgt og Fokus på står ett handlingskort per retning (`src/ui/fokusRetninger.js`, `anbefalingerPerRetning`): gruppert på samme retningsdom som chipen (`retningMerkeId`), i retningsknappenes rekkefølge, hver med sin første-du-rekker. Retningschipen (`retningChipHtml`) står nederst til høyre og velger retningen ved trykk. Ingen tak (v1.218.771, bestilt): hver retning har sitt kort; er det flere enn skjermen rommer, ruller du (fast rekkefølge, så de ikke hopper). Retninger uten avgang du rekker: dempet linje «Ingen du rekker: …». Ukjent retning filtreres ikke bort (kort uten chip, sist). Én valgt retning: ett kort uten chip, som før. Fase og «Av» står bare på det globale anbefalte kortet; kartet følger fortsatt det ene `anb` (ikke endret). Ikke verifisert: ekte retningsdom/avganger, telefonhøyde (tre kort fyller en 390 px-skjerm: `docs/mobil-390-fokus-retninger.png`, fiktive data), lyst tema.

### Kartet viser alle anbefalte reiser (v1.218.773)
Med «alle» og Fokus på tegner kartet like mange reiser som det står kort: hver linje fra påstigning til endestopp i linjas egen farge, påstigningsstoppet merket, gangrute til hvert anbefalt stopp (ikke ankeret), og innrammingen tar med alle stoppene. Ankomst-knappen rammer inn de siste stoppene av alle linjene. `src/ui/fokusKartReiser.js` (`ekstraReiserForKart`) velger de ANDRE reisene (uten dubletter, ro per retning); den første eies som før av vanlig bane (Av-linja, fase). Kortene og kartet leser den samme `_perRetning`. **Ikke verifisert visuelt:** hele auto-kartet kan ikke tegnes herfra (Entur, fliser, GPS nås ikke); logikken er testet i ren form og via kildebindinger, og mutanter M711–M717 fanges. Prøv på et knutepunkt med flere retninger.

### Kartknappen ⇥/⇤ i Fokus (v1.218.774)
Veksler mellom **avgang** (deg + anbefalt avgangssted + gangruta) og **ankomst** (de siste stoppene av de anbefalte linjene). Forrangen er ÉN definisjon, `kartRammeValg` (`src/ui/fokusKart.js`): i Fokus-kartet styrer siden alltid; et gammelt, husket valg på den skjulte kartfokus-knappen (spor/gang/…) rammet tidligere kartet FØR siden og gjorde at ⇥ «ikke virket». Ankomst uten kjent linje gir avgang, og trykket sier «Ankomst ukjent for denne linja» (kartlapp) i stedet for å tie. Siden står i rammenøkkelen. **Ikke verifisert i ekte app** (Entur/fliser/GPS nås ikke): årsaken er funnet ved lesing, ikke observert.

### «Ingen du rekker» sier hvorfor (v1.218.775)
Retninger uten kort får hver sin dempede linje (`ingenTekst`, `src/ui/fokusRetninger.js`): «Mot Oslo sentrum: neste går 00:05 — du rekker den ikke (3 min for sent)» (en avgang finnes, men du rekker den ikke; minutter bare når gåOm er kjent) eller «Mot Gardermoen: ingen avganger herfra nå» (ingenting går; egen forklaring for hjemover/jobbover). Modusen «ett bytte unna» er ikke en retning og står ikke i lista. Linjene skjules i «vis alt», som kortene. Skjermbilde: `docs/mobil-390-fokus-ingen.png` (fiktive data). Ikke verifisert: «for sent»-minuttene mot ekte gangtid/klokke; «nå» betyr appens avgangsvindu, ikke hele dagen.

### Retningschipen øverst til høyre (v1.218.776)
Chipen («hjemover», «mot Nyjordet») står øverst til høyre: på anbefalt-kortets tittellinje, over linjeraden på Fokus-kortene (`.fh-topp`) og i hjørnet av listerader (`.at-rad > .rad-retning`, absolutt plassert). Aldri to steder; fortsatt trykkbar. Skjermbilde: `docs/mobil-390-chip-topp.png` (fiktive data). Ikke verifisert: lange chiptekster ved siden av klokkeslett på ekte telefon.

### Kortene står i tidsrekkefølge (v1.218.778)
Med «alle» retninger står kortet som går først øverst, deretter stigende (`anbefalingerPerRetning` sorterer én gang; kortene og kartet leser samme liste). Like tider beholder knappenes rekkefølge. Dette **snur** valget fra v1.218.770 (fast knapperekkefølge): bestilt, fordi «hva går først?» er det kortene skal svare på. Ikke verifisert: at `rad.ms` alltid er tiden du kan handle på for rader som rekkes lenger ned på turen.

### «Går du av et annet sted?» gjelder siste etappe (v1.218.779)
For reiser med flere etapper (`_isTransfer`, flere kjøretøyetapper) lister valget stoppene på SISTE etappe, etter påstigningen der, og ankomsttiden leses fra samme etappe (`src/ui/avstigningsEtappe.js`, `avstigningsKilde`: én definisjon for lista, klikket, «opplevelser ved målet» og ankomsten). Én etappe: som før. Loggen får «avstigning siste etappe: N stopp» (én gang) så en tom liste ikke blir stille. Ikke verifisert: ekte Entur-reiser (plattform-/stoppested-id på `fromPlace`), og reiseløpet (`reiselop`) når målet er byttet til et stopp før reisens slutt — det er ikke avkortet.

### Dato sammen med klokkeslett for reiser etter i dag (v1.218.780)
`dayPrefix`/`clkDay` (`src/ui/fmt.js`, én definisjon) gir «i morgen » og, fra og med dagen etter i morgen, ukedag + dato («man 4. jan »). Brukt på tavlerader (stort klokkeslett til venstre får dagen som liten tekst over; ankomst regnes mot AVGANGSDAGEN), Fokus-kortet (hero og avgangstid), anbefalt-kortets begrunnelse og Underveis-stripa. I dag: bare klokkeslettet. Dagen regnes mot lokal kalenderdag, ikke 24 timer. Skjermbilde: `docs/mobil-390-dato-klokkeslett.png` (fiktive data). Ikke verifisert: trange rader med lang dagtekst på ekte telefon; avgangsdetaljer og Underveis-skjermen bruker `clkDay` fra før.

### Rekkefølgen følger tiden kortet viser; gult tall sier hvorfor (v1.218.781)
Rettelse av v1.218.778: kortene ble sortert på `rad.ms`, men et kort med endret avgangssted (`rekk`) viser tiden der. `avgangMs(x, nå)` (`src/ui/tavleRad.js`) er nå ÉN definisjon for kortets tall og for rekkefølgen. Det gule tallet (`fh-stram`, stram margin) får en linje under med appens egen tekst («Stramt: gå nå.», `.fh-margin`). Skjermbilde: `docs/mobil-390-fokus-rekkefolge-gul.png` (fiktive data). Ikke verifisert: at `rekk` alltid er det du handler på.

### «Hvorfor akkurat denne?» på hvert kort (v1.218.783)
Fokus-kortet sier med én dempet setning hvorfor avgangen står der (`grunnTekst`, `src/ui/grunnTekst.js` — samme definisjon som anbefalingskortets fold). Bare når det fantes alternativer i samme retning, i fasene orienterer og på vei (ikke ved stoppet), og bare med det motoren har regnet ut («Tidligst framme (10:52)…», «Første avgang du rekker…», «Mest tid før du må gå…», «Samme stopp som sist, så anbefalingen ikke hopper»). Aldri «beste». Steg 2 mot `docs/strategi.md` (del 2, begrunnet svar). Skjermbilde: `docs/mobil-390-fokus-hvorfor.png` (fiktive data, mørkt).

### «Se etter»: linje, retning og plattform på én linje ved stoppet (v1.218.784)
I fasen `venter` står plattformen i `.fh-linje` sammen med linjemerket og «mot X», og ikke i raden under; i `på vei` og `orienterer` er plasseringen som før. Ingen ny tekst, aldri to steder; ukjent plattform gir ingen plass og ingen gjetning. Første trinn av «digital–fysisk reiseforståelse» (`docs/strategi.md`, merknad 6). Ikke verifisert: at «mot X» er det skiltet viser.

**Avgangsdetaljer (v1.218.817):** «vis alt»-knappen står i toppraden (kortform, foran ⋮), ikke flytende oppå REIS-raden.
