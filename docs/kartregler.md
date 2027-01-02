# Kartregler — zoom og panorering

Ett sett regler for alle kartene: Auto-reise, Auto-tavle, Rute, avgangsdetaljer,
Underveis, ankomst, plan og utforsk. Målet er det visjonen krever (AGENTS.md):
*hvor er jeg, hvor er stoppet, hvordan kommer jeg dit* — besvart av kartet,
med de rette elementene i fokus og i rett zoom, og med **ro**.

## 1. Hva kartet handler om — én ting om gangen

Hvert kart har til enhver tid **ett tema**. Temaet avgjør hva utsnittet skal
romme. Alt annet kan tegnes, men det får ikke trekke i utsnittet.

| skjerm (fase) | tema når du står/går | tema i fart / om bord |
|---|---|---|
| Auto-reise, Auto-tavle (før valg) | **deg + stoppet** (+ gangen dit) | neste stopp på linja |
| Rute (før valg) | **deg + fra-stoppet** (+ gangen); stoppet lenger ned / nabostoppet når en rad du åpner, går derfra | — (ingen gangdom i fart) |
| avgangsdetaljer (valgt avgang) | **gangen til påstigningen** | hele reisen |
| Underveis | deg + neste stopp | deg + neste stopp |
| ankomst | deg + målet | — |

Temaet bestemmer også rekkefølgen når plassen ikke strekker til: **deg og
stoppet først**, så gangen, så resten. Et punkt som ikke er tema, skal aldri
presse deg eller stoppet ut av rammen.

## 2. Zoomtrinnene — fire navngitte nivåer

Ingen kart velger sin egen `maxZoom`. Alle tar fra én trapp:

| navn | zoom | brukes til |
|---|---|---|
| `PLATTFORM` | 18 | sporet/plattformen og inngangen |
| `GANG` | 17 | deg → stoppet, en gåtur på noen hundre meter |
| `NÆRHET` | 16 | stoppet og naboene; ett punkt alene |
| `REISE` | 15 | hele reisen, flere stopp |
| `RUTER` | 14 | hele linjer med endestasjon (Auto-tavle) |

`maxZoom` er et **tak**, ikke et mål: rammen bestemmer zoomen, taket hindrer
at to punkter tett sammen gir et kart av én bygning. Ett punkt alene får
`NÆRHET`, aldri «maks».

## 3. Marginene — én regel

- Margin fra `fitPadding(kartets høyde)` på alle kart, ikke faste 24/28/32/36/40/44 px.
- Verktøysøylen tar plass på én side: den siden får søylens bredde i tillegg
  (slik `fokusRamme`-kartene alt gjør med `paddingTopLeft/BottomRight`).
- Faste merkelapper (stopp, «PÅ · Lofsrud», endestasjoner) får plass innenfor
  rammen; en lapp som klippes av kanten, regnes som en feil i rammen.

## 4. Når kartet rammes inn — og når det ikke gjør det

Kartet rammer inn **bare når temaet endrer seg**, aldri fordi tiden går:

1. kartet åpnes første gang;
2. stoppet / avgangen / reisen byttes;
3. du trykker på fokusknappen, en rad eller et stopp;
4. kartets form endres (liten/stor/full);
5. du går ut av rammen (prikken er nær kanten) — og ikke har flyttet kartet selv.

Nøkkelen som avgjør «har temaet endret seg» er **én navngitt funksjon per kart**
(som `rammeNøkkel` i Auto). Posisjonen er *ikke* en del av nøkkelen; da ville
kartet hoppe for hver GPS-fiks.

## 5. Brukeren eier kartet når hun har rørt det

- Draging, knipe-zoom, hjul og tastatur = **din justering** (`_aUserMoved`,
  `BRUKER_INPUT_MS`). Appens egne `fitBounds/setView` går gjennom én
  innpakning (`_rammer`) og teller aldri som din.
- Etter din justering rammer appen **ikke** inn av seg selv — heller ikke ved
  nytt stopp eller ute av rammen. Bare en handling du gjør (fokusknapp, rad,
  form) gir rammen tilbake.
- Fokusvalget ditt huskes per kart (v1.218.187) og brukes når kartet rammes inn.

## 6. Fokusknappen — samme syklus overalt

`oversikt → vei → plattform` (+ `hele ruter` i Auto-tavle), fra
`fokusRamme`. Hvert trinn har sitt zoomtrinn fra §2. Avgangsdetaljenes
«utsnitt» er appens valg ut fra fasen, ikke et trinn i syklusen.

## 7. Ro

- Ingen animasjon ved første innramming; animasjon bare når *du* ba om endringen.
- Aldri mer enn én innramming per tegning; tegnes kartet hvert sekund, rammes
  det fortsatt bare ved §4.
- Prikken flytter seg; kartet gjør det ikke.

## Status (v1.218.188)

Gjennomført i `src/ui/kartRamme.js` (`ZOOM`, `marg`, `ramme`):

- Rute, avgangsdetaljer, Underveis, ankomst, plan, utforsk og minnekartet
  rammer inn gjennom `ramme()`; ingen skjerm har egne `maxZoom`-tall eller
  faste px-marginer (test: `tests/kartRamme.test.js`).
- Fokusknappens nivåer (`kartFokus.js`) og Auto-kartets startzoom leser trappen.
- Ankomstkartet med ett punkt står på `REISE` med vilje («hvilket nabolag du
  kommer til»), via `ettPunkt`.
- Egen justering: Auto (`_rammer`, `BRUKER_INPUT_MS`) og Underveis (`_tProg`)
  skiller appens zoom fra din; Rute og avgangsdetaljer teller bare `dragstart`,
  som appens egne rammer aldri utløser.
- Ankomstkartets gangrute rammes nå med tak (`NÆRHET`); før hadde den intet.

Igjen: Auto-kartets egen nærhetszoom (`zoomFor`, `FIT_PAD`) — en egen,
målt regel for «deg i midten» som ikke er en ren innramming; den står.

## 8. Lappene står ved symbolet sitt (v1.218.224)

Bestilt: «Finn proven for hvordan lapper skal ankres til symbolikk i kart.»
Proven (kartografi; Google Maps, Apple Kart):

- **Et punktnavn står inntil symbolet sitt**, på en av plassene rundt det
  (`stoppLappSide`), med spissen mot punktet. Det flyttes aldri løs.
- **Er det ikke plass, utelates lappen**, lavest prioritet først
  (nabostopp og alternativ før stoppet ditt). Den flyttes ikke bort.
- **Ett faktum, ett anker:** stoppnavn, linjer og «gå om» står ved stoppet;
  gangtiden står som en egen pille midt på gangstreken («🚶 12 min»).
- **Linjemerket ved linjas ende** (v1.218.227) har lavest prioritet: bare
  linjenummeret, ankret til endepunktet av den tegnede streken. Det står
  bare der det ikke dekker stopplappen, gangpillen, andre lapper, prikken
  din eller knappene. Ellers står det ikke.

## 9. Fokus per steg og zoom etter fart (v1.218.228)

Proven (Google, Apple, Citymapper, Ruter), i `src/kartSteg.js`:
- **Steget bestemmer rammen** (`stegNøkkel`, `stegRamme`, `STEG_TAK`):
  gå 17, vent 18, om bord 15 (deg + neste stopp), nær avstigning 16 (deg +
  stoppet du skal av på, ≤ 2 stopp eller ≤ 90 s), bytte 18.
- **Rammes bare når steget skifter**, aldri hvert sekund (§4), og aldri etter
  at du har rørt kartet (§5).
- **Om bord følger kartet deg med zoom etter farten** (`zoomEtterFart`):
  < 2 m/s 17, < 6 m/s 16, < 15 m/s 15, ellers 14. Et nytt trinn gjelder først
  når det har vart 8 s (`fartMedRo`). Nær avstigning går foran farten.
- Underveis' fokusrunde: `steg → oversikt → vei → plattform`.

## 10. Lappenes plass — ett register, prioritet, kortform eller skjult (v1.218.233)

Bestilt: «Appen må ha et konsept for å decluttre kartenes symbologi og
lapper så den kritisk viktige infoen blir lesbar.» Proven (Mapbox/MapLibre
symbol collision, Google, Apple, OpenLayers declutter), i `src/ui/lappPlass.js`:

| prio | lapp |
|---|---|
| 1 | stoppet ditt (navn + «gå om»; kortform: bare navnet) |
| 2 | gangtidspillen |
| 3 | plattformen du skal til |
| 4 | nabostopp, alternativ, andre lapper |
| 5 | linjemerker ved endene |
| 6 | andre plattformer |

- Alle lappene måles som de faktisk ble tegnet, og plasseres i rekkefølgen
  over. Første som ikke kolliderer med noe som alt står (eller med prikken
  din og knappene), vinner.
- Taperen får kortform (`.lapp-lang` skjules) om den da får plass, ellers
  skjules den. Den flyttes aldri bort fra ankeret (§8).
- Ro: blant like viktige går den som sto forrige gang først.
- I alle kartene: Auto-tavle (v1.218.233), Rute (v1.218.235), avgangsdetaljene og Underveis (v1.218.236) og ankomstkartet (v1.218.237), festet med `festLappRydding`. PÅ/BYTT/AV og målet er stopplapper (prioritet 1).

## Flate over kartet og klikkbare markører (Reise, v1.218.356)
- **`ramme(..., { bunn })`**: når en flate (Reise: bunnflaten) dekker kartets nedre del, gis flatens høyde i px som `bunn`. Flere punkter får `paddingBottomRight` økt med `bunn`; ett punkt løftes opp med `panBy([0, bunn/2])`. Innrammingen skjer fortsatt bare ved temaskifte (§4) — å åpne/dra flaten rammer ikke inn kartet på nytt.
- **Markørklikk er ikke et temaskifte.** Stoppmarkører med avgangsetikett kaller `onVelg(radId)`; det er valget (situasjonsskiftet) som evt. gir nytt tema, ikke klikket. Etikettene (linje · minutter) inngår i `geometriSignatur`, så laget bygges på nytt bare når en etikett faktisk endres (nytt minutt), aldri per posisjonsfiks.

## Markørene i Reise (v1.218.367)
- **Én brikke pr. avgang** (høyst to pr. stopp, «+N» for flere). Trykk på en brikke velger nettopp den avgangen (`data-rad`); trykk ellers på stoppet velger den første. Klikk er ikke et temaskifte: kartet rammes ikke inn.
- **Rekker / gå om:** brikken sier «gå om N min» (eller «gå nå») når du rekker den, ellers vanlige minutter; «rekker ikke» dempes av stil (`rs-mark-ikke`), ikke av tekst. Tallene kommer fra den ene definisjonen `situasjon.rekker` + samme gåOm-formel som radene (`kartFakta`).
- **Anbefalt:** avgangen toppkortet anbefaler (radId fra modellen, ikke regnet på nytt) får fremhevet brikke og større prikk, og det stoppet får gangrute (`sikreGang`/`gangRuteTil`, hentet async og tegnet når den kommer).
- **Innramming:** uendret regel — bare ved nytt tema, med `bunn` = høyden på flaten. Anbefalt stopp er alltid blant stoppene i oversiktsrammen. Trinnbytte på flaten og klikk rammer ikke inn på nytt.
- **Underveis:** alle stopp foran vises (opptil `AVSTIGNING_MAKS`), målet er merket rødt, ikke lenger kuttet ved målet.

## Tilbudet rundt deg (v1.218.368, Reise-kartet i oversikten)
Spørsmålet kartet skal svare på: «hvilke transportmidler har jeg rundt meg, og hvor langt?» — ikke «hvor ligger alle stopp?».
- **Ett symbol pr. transportmiddel** = det NÆRMESTE stoppet som har det (`views/reise/tilbud.js` `tilbudPerModus`, ren). Modusglyf (Enturs ikon, `modusGlyf`) i modusfarge, gangtid («gå 4 min») og avgangsbrikkene (høyst to). Ligger flere modi på samme stopp, blir det ett knutepunktsymbol med flere glyfer.
- **Tak:** høyst ett pr. modus (høyst 6), uavhengig av hvor tett stedet er. Bygda gir to symboler (buss, tog), storbyen flere.
- **Resten foldes**, kastes ikke: øvrige stopp blir små, stille prikker uten brikker (høyst `NØYTRALE_MAKS` = 8, de nærmeste). Anbefalt stopp beholder sitt symbol.
- Nærmeste stopp teller, ikke tidligste avgang: en buss om 1 minutt fra et stopp 5 min unna slår ikke stoppet 2 min unna.
- Ingen nye Entur-kall: samme data som avgangslista. Ikke bygd: zoomstyrt bbox-lag for knutepunkter og bruk av `stopPlaceType`/`weighting` (krever probe mot ekte API), «Stopp»-bryter i lag-knappen.
- **Brikkene følger symbolet (v1.218.369).** På et stopp med tilbudssymbol viser brikkene avgangen for hvert transportmiddel stoppet er nærmeste for, pluss den anbefalte avgangen fra stoppet (høyst tre, tidligst først) — ikke de to tidligste avgangene uansett modus. Rapportert: to busser (73 og 71) tok plassen til T 3, som var anbefalt og som symbolet viste.

## ⚙-menyen innenfor skjermen og skjul-chipen bort fra kompasset (v1.218.394)
- `forankreMeny` (src/ui/nav.js): mer-menyen forankres til knappens side (venstre halvdel → venstre kant i linje, ellers høyre), alltid med 8 px margin og `max-width: calc(100vw - 16px)`. Før: alltid til høyre, så ⚙ ved venstre kant (høyrehendt, v1.218.383) åpnet menyen ut over skjermen.
- `kartChipSide` (src/haand.js): «▴ skjul» står på motsatt side av kompasset (`kompassHjørne`): høyrehendt → chip til høyre, venstrehendt → til venstre. Før: alltid til venstre, over kompasset for høyrehendt. `settKartChip` (src/ui/kartVerktoy.js) oppdaterer ved hånd-hendelsen.
- Sett som statisk snapshot (bygget CSS, 390 px, begge hender): menyen innenfor vinduet, chip og kompass overlapper ikke. Ikke sett på ekte telefon.

## Kartene blinker: hysterese i kartnøkkelen (v1.218.395)
Rapportert (skjermopptak): elementer på kartene blinker. Reprodusert i nettleser (Playwright mot bygget app, ekte Entur-data, GPS-jitter ±3 m, 16 posisjoner): 440–1270 DOM-mutasjoner per 8 s — hele kartet tegnet på nytt hvert sekund — i 14 av 16 posisjoner; 9 etter rettelsen. Årsak: nøkkelen avrundet posisjonen til tre desimaler (~100 m), og nær en avrundingskant flipper nøkkelen for hver GPS-fiks. Samme feil for gangminuttene. Rettelse: `src/ui/kartHysterese.js` (`snapPos`, `snapMin`): nøkkelen bytter først når du har flyttet deg POS_HYST_M (60 m); brukt i Auto-tavle og Rute. I samme leveranse: skjul-chipens modifikator (v1.218.394) ble slettet ved hver tegning (`className` ble satt på nytt) → chipen havnet igjen over kompasset; nå beholdt.

## Reisekort (v1.218.396)
Ny skjerm «Reisekort» i menylinjen og under Innstillinger (`v-reisekort`, 🗺️), på lik linje med de andre. Bestilt: Auto-tavlas innhold og Reises bruk av kart i bakgrunnen, med et bunnkort som trekkes TRINNLØST (ikke i steg som Reise). Valg av produkteier: Auto-tavlas eget kart fullskjerm bak, og kortet hviler hvor som helst (høyden huskes, `t.reisekortH`).
- En MODUS av Auto-tavle, som «ett bytte unna» (`settReisekort`/`erReisekort`, `navTo('v-reisekort')`): stoppvalg, rader, gangtid og henting har ett hjem i auto.js.
- `src/ui/reisekort.js` eier bare formen: kartet flyttes ut av toppen og legges fullskjerm bak (CSS `#v-auto.reisekort`), resten av #v-auto flyttes (ikke bygges på nytt) inn i `#rk-ark` med et håndtak som følger fingeren 1:1 (pointer-capture), piltaster, Home/End. Slås modusen av, legges hvert element tilbake.
- Kartet kan ikke skjules i Reisekort, og innrammingen rommer punktene OVER kortet (`reisekortBunn`).
- Sett i bygget app mot ekte Entur (Playwright, 390 px): kortet dras i 50 px-steg uten trinn, laveste 168 px, høyden huskes over reload, struktur gjenopprettet ved bytte til Auto-tavle, begge hender.

## Reisekort: topplinja som dra-felt (v1.218.397)
Rapportert (skjermbilde fra iPhone): et tomt hull mellom håndtaket og «beste stopp», og et lite dra-felt. Årsak: `#auto-topp` er `position:sticky; top:env(safe-area-inset-top)` (iPhone ca. 59 px), og id-regelen `#v-auto #auto-topp` slo min klasseregel; i en nettleser uten safe-area var det usynlig. Nå står topplinja (tittel, beste stopp, gangtid) fast rett under håndtaket (`#rk-topp`, ikke sticky), og håndtaket + topplinja er ett dra-felt: berøringen blir først et drag etter 6 px, så trykk på stoppvelgeren virker som før, og klikket etter et drag svelges. Kortets laveste høyde er håndtak + topplinje (målt, `ResizeObserver`), høyst 90 prosent. Åpnes «andre holdeplasser», rulles bare den lista (maks 40 prosent av området).

## Reisekort: samme kartsymbolikk som Reise (v1.218.398)
Bestilt: «Bruk samme symbolikk med mer i Reisekort kartet som i Reise.» I Reisekort tegnes stoppene som i Reise: modusglyf i modusfarge for nærmeste stopp per transportmiddel («tilbudet rundt deg»), «gåtid: N min», avgangsbrikker («73 · 2 min», anbefalt utheves) og stille prikker for resten (høyst `NØYTRALE_MAKS`). `src/views/reisekortKart.js` (`reisekortStopp`) gjør Auto-tavlas data (retninger med `calls`, nabostoppenes `call._fra`) om til Reises form og DELEGERER til Reises egne `tilRad`, `tilbudPerModus` og `rekker`: én definisjon. Raden hører til stoppet den går fra (T-bane 3 aldri på Stenbråten). Alternativstoppet får symbol av avgangene lappen kjenner. «Med mer»: Auto-tavlas egne lag (bein/streker til målene, plattformer, gangrute, filter, posisjonsprikken) tegnes uendret. Auto-tavle og Reise er uendret. Klikk på et stopp velger det som før. Sett i bygget app mot ekte Entur (Playwright): glyf + gåtid + brikker på Kantarellen og Bjørnerud, side om side med Reise. Ikke sett på telefon; trangt kart ved mange bein er ikke målt ved høyere zoom.

## Reisekort: kartets kontroller over kortet, fokusknappen (v1.218.400)
Bestilt: fokusknappen (◎) på Reisekort-kartet, med samme funksjoner som i Auto-tavle. Knappen fantes i Reisekort (Auto-tavlas verktøysøyle: lag og ◎), men lå nederst i kartet og dermed bak bunnkortet (reprodusert i bygget app: søyle y 663–749, kort fra y 394). Nå settes kortets høyde som `--rk-h` også på `#v-auto`, og CSS løfter kartets nedre kontroller (søyle, kreditterering, skala) like over kortet (`.leaflet-bottom{bottom:calc(var(--rk-h) + 8px)}`); de følger kortet 1:1 under drag og følger håndinnstillingen som før. Er kartstripa over kortet lavere enn `RK_SØYLE_PX` (200), skjules søylen (`rk-trangt`). Fokusfunksjonene er uendret (`nesteFokus`, `KART_FOKUS_TAVLE`, `lagreFokus`, `_brukFokus`): samme rekke som Auto-tavle (vei til stoppet → plattform → hele ruter → oversikt). Forskjellen er at `_rammFokus` rammer punktene OVER kortet (padding + `panBy`, samme regel som oversikten). Formknappen (⤢) forblir skjult i Reisekort. Sett i bygget app mot ekte Entur, høyre- og venstrehendt.

## Symbolnivå: ett system etter zoom og LEDIG flate (v1.218.401)
Spurt (skjermbilde fra Reisekort, zoomet langt ut: store etiketter som overlapper): «hvordan etablere et nivå som er proven, som skalerer bra med zoomnivåer og kartets evne til å være tilpasset ledig skjermområde?» Proven (Google, Apple, Citymapper, Mapbox symbol layers): detaljnivå per zoom + prioritert kollisjonsrydding + et budsjett av LEDIG flate. Beinlappene hadde det (`nivåTak`, `lappNivåer`, §10); Reise-etikettene på stopp (v1.218.398) hadde det ikke.
- `src/ui/kartNivå.js`: `nivåTak` flyttet hit (én tabell; auto.js re-eksporterer), `symbolTak = nivåTak − 1`, `ledigFlate` (kartet MINUS bunnkortet og kontrollene) og `symbolNivå` (nivå 0 glyf · 1 + gåtid · 2 + beste avgang · 3 full; flatebudsjett `SYMBOL_ANDEL` av ledig flate; minst viktige senkes først, anbefalt og nærmeste per transportmiddel sist, gulv 1 for det viktigste).
- Feilen i skjermbildet: `lappNivåer` fikk hele kartboksen, også delen bak bunnkortet; nå ledig høyde (`box.height − reisekortBunn()`). Kartnøkkelen følger kortets hvilehøyde (`|rk`), så nivåene regnes på nytt når kortet slippes.
- Etiketten tar nivå (`stoppEtikettHtml(e, nivå)`; utelatt = full, så Reise er uendret). `ryddKart` ser nå `.rs-mark--tilbud` (type `symbol`, prioritet 1,5): kortform = uten brikker, skjult = bare glyfen blir stående.
- Målt i bygget app mot ekte Entur (Playwright, 390 px, kort 420 px): kartzoom 11 → glyf; 12–13 → + gåtid; 14–15 → + beste brikke; 16+ → full for viktigste, de andre senkes av budsjettet. Før: alle etiketter full på alle zoom og 2 av dem bak kortet ved lav zoom.
- Ikke gjort: gruppering (cluster) av stopp som overlapper som glyfer ved ekstrem utzooming; dempet basiskart; Reise-kartet bruker ikke systemet ennå (egen leveranse).

## Auto-kort (v1.218.402)
Ny skjerm «Auto-kort» (`v-autokort`, 🚏) i menylinjen og under Innstillinger, på lik linje med de andre. Bestilt: Auto-reises innhold kombinert med bunnkort og kart, slik Reisekort ble laget av Auto-tavle. Samme kortform (`src/ui/reisekort.js`: fullskjerms kart bak, trinnløst bunnkort med topplinje som dra-felt, ◎/lag over kortet, Reise-symbolikk og symbolnivå), men Auto-REISES innhold (retningsradene «mot Mortensrud …» med tider) og Auto-reises fokusrekke. Én kortform i auto.js (`_reisekort`), to innhold: `erReisekort() = kort && tavle`, `erAutoKort() = kort && !tavle`; `navTo('v-autokort')` setter tavle AV og kortformen PÅ. Å slå av tavla slår ikke lenger av kortformen. Tittel «auto-kort», aktiv-merket lyser «auto-kort». Sett i bygget app mot ekte Entur (Playwright): bytte Auto-kort ↔ Reisekort ↔ Auto-tavle gjenoppretter strukturen hver gang, uten feil i konsollen.

## Lapper under knappene og gjennomsiktige kartknapper (v1.218.403)
Bestilt (skjermopptak fra Reisekort): lapper i kontakt med knapper blinker; lappene skal legge seg UNDER knappene, knappene skal være lett gjennomsiktige, på alle kart. Opphever v1.218.66 («flytt lappene bort fra zoomknappene») for knappene.
- Reprodusert i nettleser (Playwright, bygget app, falsk GPS i bevegelse): lappene byttet synlig/borte opptil 1,9 ganger i sekundet (27 vipp på 14 s; lappen «73» alene 12). Etter: 18 vipp, «73» 3; resten er ekte tekstendringer (gåtid-minutter).
- Knappene (`.kart-verktøy`, `.kart-kompass`, lag-panelet) er ikke lenger hindre i `ryddKart` eller `_kartHindre`; Leaflets kontroller ligger over lappelagene (z 1000 mot 650/600), så lappene havner under. Bare brukerprikken og kreditteringen holdes fri.
- Hysterese i `ryddLapper` (`LAPP_HYSTERESE_PX` = 4): en lapp som sto forrige gang tåler noen piksler overlapp, en som var skjult krever noen piksler luft, så en lapp på kanten ikke vipper for hver omtegning.
- Omtegnede lapper får forrige avgjørelse straks (`anvendForrige`), så en lapp som var skjult/kort ikke vises i første bilde i de ~80 ms før ryddingen regner på nytt.
- Ett token `--kart-knapp-bg` (`rgba(var(--bg-rgb), .55)` + `blur(3px)`) for alle kartknapper: verktøysøylen, kompasset, utvid, zoom, skjul-chipen og Reises «Sentrer», i mørk og lys modus. Målt alfa 0,55 i begge temaer.

## Auto-rute (v1.218.404)
Ny skjerm «Auto-rute» (`v-autorute`, 🛤️) i menylinjen og under Innstillinger. Rutes innhold kombinert med bunnkort og kart, slik Reisekort/Auto-kort ble laget. Samme kortform (`src/ui/reisekort.js`), nå for to visninger: `KORT_VISNINGER` = `auto` (#v-auto: kartet `#auto-map-wrap`, topplinja `#auto-topp`) og `rute` (#v-board: kartet `.map-wrap`, et direkte barn, og topplinja `.board-header-slim`, ruta «Mortensrud → Jernbanetorget» med ⇄). Auto-rute får en tittel «auto-rute» i topplinja (Rute har ingen skjermtittel). Ett kort om gangen: å slå på det ene slår av det andre; av-kall for en annen visning rører ingenting. Rute er en modus av Rute (`settRuteKort`/`erRuteKort`, `navTo('v-autorute')`, aktiv-merket lyser «auto-rute»). Rute-kartets alle innrammingstrekk rommer kortet (`ramme(..., { bunn })`, fokusrammen med padding + `panBy`), og kartnøkkelen følger kortets hvilehøyde. Nytt for kartet som direkte barn: alt legges tilbake i NØYAKTIG opprinnelig rekkefølge når kortet slås av. CSS: `#v-board.reisekort` (fullskjerms kart, ◎ og lag over kortet, `#dep-list` ruller i kortet, ikke selv).
Ikke gjort: Reise-symbolikken (stoppetiketter fra Auto-tavlas data) bruker ikke Rutes eget kart; Rute har sine egne markører, som er uendret.
Sett i bygget app mot ekte Entur med ruta Mortensrud → Jernbanetorget: bytte Rute ↔ Auto-rute ↔ Auto-kort ↔ Auto-rute ↔ Rute gjenoppretter strukturen hver gang, uten feil i konsollen.

## Stoppnavn og lapper (v1.218.486)
Bestilt (skjermbilde fra Reisekort): «Stoppets navn må komme til syne på samme zoomnivå som andre lapper relatert til stoppet blir synlig» — og «må gjelde alle kart». **Regelen** (`NAVN_FRA_NIVÅ`/`stoppNavnSynlig`/`NAVN_FRA_ZOOM` i `src/ui/kartNivå.js`, én definisjon): navnet står fra samme trinn som den første lappen som hører til stoppet, aldri senere; «hvor» før «når». Symbolet i Reise og Reisekort/Auto-kort (`stoppEtikettHtml`) hadde ingen navn på noe nivå (bare i `title`); nå står det fra symbolnivå 1 (zoom ≥ 12, sammen med gåtid), over gåtid, og rydder sist (`lapp-skjult` skjuler gåtid og brikker før navnet). Revisjon (lest i koden, 2026-12-12; ikke målt mot ekte fliser):

| kart | første stoppbundne lapp | navnet | dom |
|---|---|---|---|
| Reise | gåtid + brikker (symbolnivå 1, zoom ≥ 12) | rettet: fra nivå 1, over gåtid | ✔ rettet |
| Reisekort | samme symbol (`stoppEtikettHtml`) | rettet: som Reise | ✔ rettet |
| Auto-tavle | stopplapp = navn + gangtid i ÉN lapp, og gå-pille, begge fra `STOPP_LAPP_ZOOM` (14); beinlappene (linje · avgang) hører til beinet, ikke stoppet | samme lapp, samme terskel | ✔ ingen forskjell; 14 er bestilt (v1.218.66: lappen skal ikke dekke detaljer utzoomet) |
| Rute | stopplapp for «viktigst» (`lapp-stopp`, `permanent`) med navnet og linjene i samme lapp | i lappen | ✔ |
| Valgt avgang | påstigning/avstigning-lappene (`sel-stop-label`, permanent) bærer navnet | i lappen | ✔ |
| Underveis | stoppene langs korridoren: navn ved trykk (ikke permanent, bevisst, for å unngå støy) | trykk | ✔ ingen stoppbundet lapp å følge |
| Reiseplan | start/slutt-merker med navn (`map-label`) | i merket | ✔ |
| Fritid | stedsmerker (ikke stopp) | trykk | – gjelder ikke stopp |
| Bytte | steder med navn ved trykk (ikke permanent) | trykk | ✔ ingen stoppbundet lapp å følge |
| Utflukt | ingen stopplapper | – | – røres ikke |

Ikke gjort: gruppering av stopp som overlapper ved ekstrem utzooming. Flatetallene (`SYMBOL_FLATE`) er anslag.

## Gangruten følger kortets anbefalte stopp (v1.218.554)
Reisekort-kartet handler om én ting: stoppet anbefalt-kortet sender deg til. Alternativstoppet kartet tegner (rute, markør, lapp) er derfor stoppet den anbefalte avgangen går fra (`anbefaltStoppForKart`, «rekk den lenger ned» = det neste stoppet), ikke «øverste alternativ» (`velgAltRad`) — den er bare reserve når anbefalingen går fra ankerstoppet eller det ikke finnes noen. Har det anbefalte stoppet en kjent gangrute, er den den ene gangruten (+ «gå hit»); ankerets rute står til den kommer (`gangRuterForKart`). Ingen endring i innramming eller zoom.

## Ro: inngangene til kartnøkkelen flimrer ikke (v1.218.558, «Kartet er urolig»)
Kartet tegnes bare når nøkkelen endres (`_aKey`). Alt som kan flimre mellom to verdier fra sekund til sekund — gangtiden (verdi↔null ved GPS-støy), kortets anbefaling (null↔stopp, stopp↔stopp) — går først gjennom `roligVerdi` (`src/ui/kartHysterese.js`): en ny verdi gjelder når den har holdt (`KART_RO_BYTT_MS` = 3 s ved bytte), og en verdi som forsvinner først etter `KART_RO_NULL_MS` = 10 s. Første verdi gjelder med en gang. Posisjonen har egen hysterese (`snapPos`, 60 m) fra før. Ny inngang til nøkkelen = gjennom `roligVerdi`, ellers samme feil igjen. Måles med `scripts/maal-kartro.cjs` (ekte app, GPS-støy, ekte Entur): «endringer: 1» er rolig.

## Ro: «beste stopp» veksler ikke på retningsstøy (v1.218.562, «Kartet hopper frem og tilbake»)
Overskriften, kartets innramming og gangruten følger det valgte stoppet (`_stop`). `pickStop` (`src/besteStopp.js`) bytter ikke lenger umiddelbart når en utfordrer har «bedre band» (= du «går mot» den): retningen mot to stopp du står mellom veksler fra tikk til tikk med GPS-støy. En utfordrer med bedre band må ligge først i `PICK_BEDRE_MS` (8 s) i strekk; den nullstilles når det sittende stoppet er først igjen. Unntak: du står ved det nye stoppet (band 0, innen `CLOSE_M`), eller det sittende stoppet er ute av lista. Lenger-unna-utfordrere har fra før `PICK_HYSTERESE_MS` (20 s), nærmere utfordrere en margin på `PICK_MARGIN_M` (40 m).

## Flyplass-temaet på kartet (v1.218.566)
Når «mot flyplassen» er valgt tegner Reisekort-kartet flyplassen (✈ og kortnavn) og «av her»-markøren ved stoppet på anbefalt (ellers første) rad som ligger nærmest flyplassen. Innrammingen tar dem med BARE når flyplassen ligger innen `FLY_RAMME_KM` (12 km) fra deg — ellers ville lokalkartet zoomet ut til regionnivå (ett tema, lesbart kart); lenger unna står markørene utenfor utsnittet, og raden/detaljene sier avstanden. Markøren går gjennom `roligVerdi` og har eget ledd (`|f`) i kartnøkkelen.

## Steder ved stoppet (v1.218.576)
Spørsmålet laget svarer på: «hva ligger ved stoppet jeg står ved (eller skal til)?» — orientering (kjente butikkskilt) og bruk (stedet kan være målet). Ikke generell POI-utforsking.
- **Anker, ikke utsnitt:** steder hentes bare rundt stoppet tavla viser (radius 250 m, tak 40), ÉN henting per stopp og gruppesett, cachet i et døgn (`api/stederVedStopp.js`). Overpass (OpenStreetMap), samme spørring som `api/places.js`.
- **Tegnes fra zoom 16:** emoji i sirkel + navn (skiltet). Lappene har laveste prioritet (`LAPP_PRIO.sted` = 7) og taper alltid for stopp, symboler og gangpiller. Laget har egen del i kartnøkkelen (`|st…`) og styrer aldri innramming eller zoom.
- **Kontroll:** seks gruppechips i en egen fold i kortet (`stederFoldHtml`), global og lagret (`t.stederGrupper`); ingen valgt = laget er av (summary «Steder · av»). Tom/feil sies: «ingen funnet i OpenStreetMap» / «kunne ikke hente».

## Stopp og transportmiddel: én objektiv sannhet (v1.218.580)
Rapportert: Olasrudveien (bare bussstopp i Entur) ble tegnet med T-bane-glyf og «3 · nå». Reglene (`src/stoppModi.js`), uavhengig av sted:
1. En avgang hører til stoppet dens EGET kall sier: `quay.stopPlace.id`, eller foreldre-id (`parent{id}`) for flerstopps-stopp (Mortensrud 58228 = T-bane 5687 + buss 5690), ellers nærmeste viste stopp innen 250 m fra kallets egen posisjon. Hører den ikke til noe viste stopp, tegnes den ikke — aldri hengt på ankeret «for sikkerhets skyld».
2. Bare avganger uten egen stoppinfo faller tilbake til `_fra`, og som siste utvei ankeret (uverifisert).
3. Et stopps transportmidler = modiene til avgangene som faktisk går fra det (aldri naboer eller linjer som passerer). Brettspørringen ber nå om `quay{stopPlace{id parent{id}}}`.
Verifisering: `tests/stoppModi.test.js` (reproduksjon + egenskapstest over 200 tilfeldige fiksturer) og `scripts/sjekk-stoppmodi.mjs` (probe mot ekte Entur).

## 11. Om bord i Reisekort/Auto-kort: samme steg som Underveis (v1.218.628)

Skjermbilde fra turen «3 mot Mortensrud»: streken startet ved neste stopp (ikke ved deg), prikken sto 1,5 km utenfor den, hele resten av turen lå i rammen (prikken i hjørnet), og mellomstoppene manglet. Nå (`src/ombordKart.js`, `src/kartSteg.js`):
- **Rammen er steget** (`stegNøkkel` + `stegRamme`, samme som Underveis §9): «ombord» = deg + neste stopp på zoom 15; «nær-av» (≤ 2 stopp eller ≤ 90 s) = deg + avstigningen på zoom 16. Nøkkelen har steget med, så rammen settes på nytt når steget skifter, aldri for hver fiks (§4), og ikke etter at du har rørt kartet (§5).
- **Det ekte sporet** (`fetchJourneyShape`), delt ved nærmeste punkt til deg (`delSpor`): bak deg dempet, foran deg i linjefargen til avstigningen. Lenger enn `SPOR_AVVIK_M = 300` m fra sporet tvinges prikken ikke på linja; da går strekene fra neste stopp. Uten spor: stopp-for-stopp som før. Avstigningen før deg på sporet gir ingen deling (ingen snudd strek).
- **Mellomstopp som små punkter** (`drawStopLine`, dempes når de ville ligget tett); navn bare på «neste» og «av».
- **Glidning (v1.218.848):** mens kartet følger deg i fart, ligger du midt i den synlige delen, og kartet flyttes i hvert bilde (`src/ui/ferdGlid.js`, felles for bil, om bord, Underveis og Gangruta). Et nytt kart rammes inn først. På holdeplassen står det stille.
- **Fart-zoom (v1.218.630):** bare i steget «ombord» med fokus «følg meg» følger kartet deg med zoom etter farten (`ombordFølg` i `kartSteg.js` = `zoomEtterFart` + `fartMedRo`, 8 s ro, som Underveis §9). Ukjent fart uten forhistorie gir ingen zoom (tunnel). Prikken nær kanten (utenfor midtre 70 %, kortet regnet fra) sentreres. Ikke i «nær-av» (rammen er deg + avstigningen) og ikke etter at du har rørt kartet (§5).
- **Fokusknappen om bord (v1.218.630):** to nivåer, `KART_FOKUS_OMBORD = ['steg', 'oversikt']`: «følg meg» (standard) og «hele resten av turen» (deg + alle stopp til avstigningen, zoom ≤ 15, ingen følging). Ikonet viser nivået du står på, teksten hva et trykk gjør. Ny tur gir «følg meg» igjen; ut av om bord får knappen sin vanlige etikett tilbake. Vei og spor handler om å gå til et stopp og er ikke med.
- Bundet av `tests/ombordRamme.test.js`.

## 12. Overgangsgrener om bord (v1.218.629)

Når du sitter på en tur og neste stopp har overganger, viser kartet hvordan de forgreiner seg (`src/overgangsGrener.js`):
- **Samme utvalg som lista** (`overganger()`: maks 3, relevante først, ikke innstilte, ikke de du ikke rekker). Ingen egen overgangsregel i kartet.
- **Geometri:** turens spor (`fetchJourneyShape`, hurtigbufret) klippes ved nærmeste punkt til stoppet, og de neste `GREN_M = 600` m tegnes, tynnere enn turen din og under den, i linjens farge. Linja må passere innen `GREN_AVVIK_M = 150` m; ender den innen 30 m, er det ingen gren.
- **Samme vei = én gren:** grener som peker mindre enn `GREN_VINKEL = 25°` fra hverandre (også over 0°/360°) slås sammen til én strek med én lapp: «74 · 72 · øst · om 3 min» (første du rekker først; fargeklassen følger den).
- **Lappene** er lappPlass-type «annet» (prio 4): de taper for stoppet ditt og gangpilla og utelates heller enn å flyttes (§10). Uten spor for en rad tegnes ingen gren for den; lista er da eneste kilde.
- **Ikke gjort:** grener for planlagte bytter i Underveis, og knutepunkt før valg (Auto-tavle). Samme modell kan brukes.

## Linjegeometri kommer fra Entur — ellers tegnes ingen linje (v1.218.731)
En buss- eller banelinje tegnes bare fra Enturs geometri: etappens egen `pointsOnLink` (reisesøket) eller turens (`turForm` → `fetchJourneyShape`, delen mellom påstigning og avstigning via `formMellom`). Uten form tegnes ingen strek mellom stoppene — stoppene står som prikker. Ingen oppdiktet startpunkt foran formen. `formMellom` tar første passering av påstigningen og første passering av avstigningen etter den (ringlinjer/sløyfer). Stoppkjeden brukes bare til ramme og posisjonering av kjøretøy, aldri til å tegne. Gjelder `drawStopLine`/`drawLeg` (`src/ui/map.js`), Auto-reise, tavla, Underveis og avgangsdetaljene. Gangruter er ikke omfattet. Bundet av `tests/linjeFormFraEntur.test.js`.

## Kjøretøy på tavla: Enturs data eller ingen markør (v1.218.732)
`plasserKjøretøy` (`src/api/forventetPos.js`) er den ene definisjonen. **Sanntid:** der Entur måler kjøretøyet; ligger målingen innen `snapDist` av Enturs linjeform settes den på formen med formens retning, ellers står den der den ble målt. **Uten sanntid:** bare langs Enturs form, eller ved et stopp / parkert ved første stopp (stoppets koordinater). Mellom to stopp uten form: ingen markør. Stoppkjeden (`path`) er bare relevansfilter og ramme, aldri kilde til en posisjon. «Din posisjon» snappes bare til Enturs form (`_bFormPts`). `_interpolateOnPath(..., { kjede:false })` gir null i stedet for rett strek; standard er uendret for Underveis og `track.js` (ikke omfattet ennå). Bundet av `tests/kjøretøyPosisjon.test.js`.

## Påstigningen på kartet er avgangens eget kall (v1.218.733)
Stoppet gangruta, «PÅ ·»-perla og linjas start tegnes fra er kallet avgangen går fra, funnet av `stoppIndeks` (`src/api/paastigning.js`): `quay.id` → `stopPlace.id` → eksakt navn, første treff (ved sløyfe: den med samme planlagte tid). Aldri delstreng, aldri «siste treff». Finnes det ikke, merkes etappen `utenPåstigning` og ingen gangrute tegnes til et gjettet stopp. Bundet av `tests/påstigningHørerTilAvgangen.test.js`.

## Kartets gangrute er kortets anbefalte stopp — ellers ingen annen (v1.218.734)
`anbefaltStoppForKart` finner koordinatene til kortets stopp i nærstopplista, ellers fra kaien avgangen går fra (`quayLatLon(call.quay)`). Mangler de helt, svarer den `ukjentKoord`, og kartet tegner ingen alternativrute i stedet for «øverste alternativ». Bundet av `tests/anbefaltStoppPåKartet.test.js`.

## Busslinjer: lange streker med kant per strek (v1.218.735)
Bussen er stiplet (`BUSS_DASH = '14 12'`, `src/ui/korridor.js`); bane er hel strek. `drawRoute` legger en kontrastkant under med SAMME dash og lineCap, vekt+4 og dekning 0,55 — ikke et jevnt bånd som fyller mellomrommene. Hel linje har kanten som før. Bundet av `tests/busslinjeKant.test.js`.

## Bunnkortets topp: Fra · Reisen · Fokus (v1.218.737)
Rekkefølge i den faste toppen: **Fra** (`#auto-where` + `#auto-her`: stoppet, gangtid, retning, «7 ▾», ✦, hvor du står/har valgt), **Reisen** (`#auto-ikoner`: retning, transport, steder i én rad med «Vis alle» når et filter er på), «N ikke rekker» (`#auto-fast`). Fokus er en egen knapp (`#auto-fokus`). Ledetekstene «FRA»/«REISEN» er merkelapp og CSS-pseudo-element. Bundet av `tests/bunnkortSoner.test.js`.

## Linja på kartet også med «alle» (v1.218.750)
Den anbefalte avgangens linje tegnes til avstigningen når den er kjent (mot sentrum, jobb, hjem), ellers til linjas endestopp (`endestoppFor`: siste stopp etter påstigningen, avgangens egne kall), med lappen «endestopp · navn» mot «av her · navn». Kartrammen endres ikke (§4/§5); linja kan fortsette utenfor bildet. Uten Enturs form tegnes bare stoppene (§ linjegeometri). Bundet av `tests/anbefaltLinjeAlle.test.js`.

## Fokus-kartet rammer stedet anbefalingen går fra (v1.218.758)
Rapportert: kortet sa «74 fra Øgården · 15 min å gå», men kartet var sentrert rundt deg og Mortensrud (overskriftens stopp); Øgården lå utenfor bildet. `avgangRamme` (`src/ui/fokusKart.js`) rammer inn deg + anbefalt stopp (fra id, ikke fra nærstopplista) + gangpunktene dit; overskriftens stopp tas med bare når det er et annet stopp. Rammenøkkelen følger anbefalt stopp-id, så kartet rammes inn på nytt bare når anbefalt stopp skifter (§4/§5). Ankomstfokus er uendret. Bundet av `tests/fokusKartAvgang.test.js`.

## Bil-modus: rolig kart (v1.218.786)
Bekreftet bil («Ja, jeg kjører», eller «Alltid på») er et tema for kartet: `kartVisning({bil, bilKart})` (`src/ui/fokusKart.js`) gir `bil-rolig` (deg og kjøreretningen, ingenting annet; kartet følger deg til du har rørt det), `bil-nåler` (behov valgt, treff hentet: som før) eller `vanlig`. Bil-tilstanden avgjør, ikke om nålene har kommet — tidligere ble kartet et vanlig holdeplasskart helt til et behov var valgt. Gangsti til anbefalte stopp hentes ikke mens du kjører; når modusen slutter tegnes alt som før (ingenting slettet). Ingenting om kjøretid, kø eller rute.

## Prikken glir i kjøremodus (v1.218.789)
I `bil-rolig`-kartet glir prikken mellom GPS-fiksene (`src/ui/prikkGlid.js`): siste fiks føres videre langs fart og kurs (`glidMål`, tak `GLID_VINDU_MS` 4 s, ikke under `GLID_MIN_FART_MS` 2,5 m/s, null uten kurs) og prikken glir mot målet med eksponentiell glatting (`glidSteg`, `GLID_BLEND_MS` 0,5 s, hopp over `GLID_SNAP_M` 50 m), 30 bilder i sekundet i en løkke som kun kjører mens prikken ligger på kartet, ikke i skjult fane og ikke ved «reduser bevegelse». Den glidde posisjonen huskes mellom tegninger (`glidVist`), og kartet følger prikken (til du rører kartet). Uten fart/kurs/fersk fiks står prikken der den er (og blir grå som før). Ikke kartsnapping til vei. Tallene er hypoteser, ikke målt på ekte turer. `bil-nåler`-kartet glir ikke (første versjon).

## Fokus-kartet har fem trinn (v1.218.811, femte trinn v1.218.812)
Kartknappen i Fokus (`#auto-map-side`, før: ⇥/⇤ avgang ⇄ ankomst) sykler nå **deg og gangen (1) → plattformen (2) → hele reisen (3) → ankomsten (4) → ankomststoppet i detalj (5)**, ÉN definisjon i `src/ui/fokusKart.js` (`KART_TRINN`, `tilgjengeligeTrinn`, `nesteSide`, `hoppetOver`). Rammene: 1 = dagens avgangsutsnitt (GANG); 2 = `plattformRamme` (anbefalt stopp + plattformer med koordinat, zoom `PLATTFORM`); 3 = `reiseRamme` (alle stopp på kortlinja, `REISE`); 4 = `ankomstRamme` (siste stopp, `NÆRHET`); 5 = `ankomststoppRamme` (siste stopp på kortlinja: med kjente plattformer stoppet + plattformene på `PLATTFORM`, ellers stoppet alene på `GANG` — ett punkt alene får aldri «maks»; uten koordinat: «Ankomststoppet ukjent for denne linja»). Knappen viser tallet på trinnet du står på; teksten sier hva neste trykk viser. **Et trinn som ikke kan tegnes hoppes over og det sies** (lapp, og en prikk på knappen): «Plattformer ukjent for dette stoppet», «Hele reisen ukjent for denne linja», «Ankomst ukjent for denne linja» — aldri et tomt kart, og stoppet alene er ikke «plattformen». Trinnet står i rammenøkkelen (innramming bare ved trinnbytte, §4); ny anbefaling = tilbake til trinn 1; har du rørt kartet står det til neste trykk (§5). Plattformene hentes én gang per stopp når Fokus-kartet er aktivt (`api/quays.js`).

## Gangruta tegnes fra 40 m (v1.218.814)
Gangruta til stoppet hentes og tegnes når stoppet er minst `RUTE_MIN_M` = 40 m unna (`src/api/approach.js`). «Ved stoppet» (120 m, `AT_STOP_M`: fase, ingen gangbuffer, «du er ved») er en annen dom og uendret: to fakta, to navn.

## Fokusknappen i Avgangsdetaljer har egen syklus (v1.218.825)
Unntak fra §6: gangen (når den gjelder) → stoppet → hele reisen (`KART_FOKUS_AVGANG`). Grunnen: startutsnittet er gangen, og den generelle syklusen sendte første trykk ut til hele reisen og tilbake. Knappen sier hva neste trykk gir.

## Gåenavigasjon i Gangruta (v1.218.826/827)
Instruksjoner (pil, avstand, gatenavn) står bare i 🚶 Gangruta, en navigasjon brukeren har startet; `SVING_PÅ` for tavler og kort er fortsatt av. Følg meg holder deg i bildet med `panInside` (aldri sentrering), zoom etter fart med ro; drar du, eier du kartet til ➤ «Følg meg». Kartet er nord-opp (ingen kursdreining). Skjermen holdes våken mens navigasjonen står. Kilder: `gangNavigasjon.js`, `gangSteg.js`, Valhallas manøvrer via `approachManøvrer()`.

## Når et kart får dreie av seg selv (v1.218.838)

Bare i Gangruta, og bare når du har slått det på med 🧭. Alle andre kart er nord opp til du dreier dem selv. Rører du kartet, eier du det (§5) til «Følg meg». Under 8° står kartet stille (§7). Retning på skjermen regnes ett sted: `retningPåSkjerm` i `src/kartDreining.js`.

Mens det dreier, tegnes kartet av MapLibre (`src/ui/gangKart.js`, v1.218.839), så gatenavnene står rett vei. Det er samme kartstil og viser det samme som kartet under: det får posisjon, kurs, rute, lapp og prikk utenfra og regner ikke noe av det selv. 🛣 viser det på skrå. Lar det seg ikke laste, eller nekter kartleverandøren, dreier kartet under i stedet. Det gjelder når Stadia er valgt i Innstillinger. Med Kartverket (standard fra v1.218.841) er navnene en del av bildet, så da dreier kartet under, og MapLibre brukes bare til 🛣 (v1.218.842), med samme fliser og gråtone. MapLibre brukes ikke på andre kart: nedlastingen er stor, og de dreier ikke av seg selv.

## Gangruta har sitt eget grunnkart (v1.218.845)

Mens 🚶 er åpen, vises Norges grunnkart i stedet for gråtonekartet (`settGangkart`, `gangkartUrl`), flatt og på skrå. Temaet er å finne riktig gate, og da skal gatene og navnene være tydeligst. Det vanlige kartet ligger under til det nye er lastet, og når det svikter. Har brukeren valgt Stadia, er det Stadia også her.

## Gangruta viser deg og neste sving (v1.218.847)
Utsnittet er deg og neste sving i den frie delen av kartet, ikke hele gangen. Zoomen går fra `ZOOM.GANG` (17) til 18,5 (`GANG_ZOOM`); nærmere er det bare husnumre igjen. Det som dekker kartet måles (`_gangBunn`), aldri antas. Skifter zoomen, er det fordi svingen er halvparten så langt unna eller ikke lenger får plass. Brukeren eier kartet når det er rørt (§5), til «Følg meg».
