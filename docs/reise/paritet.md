# Reise som kanonisk skjerm: paritet mot Reisekort og Auto-kort (trinn 0)

Gjelder v1.218.456. Retning (produkteier): **én skjerm, én aktiv reisekontekst, én beslutningsmotor**, situasjonsbevisst før, under og etter reisen. Reise (`src/views/reise/`) blir den kanoniske skjermen; Reisekort og Auto-kort (kortformen av `src/views/auto.js`) fjernes **ikke** før Reise er validert. Se planen i `docs/reise/arkitektur.md` («Veien videre»).

Denne matrisen gjør «hva mangler?» eksakt. Statuser:
- **har** — Reise bruker samme hjelper eller har en funksjon som svarer på samme spørsmål (funksjonell likhet er ikke prøvd mot ekte data).
- **egen** — Reise har en egen variant som er en annen definisjon enn Auto; må samkjøres (trinn 3).
- **mangler** — finnes i Reisekort/Auto-kort, ikke i Reise.
- **auto-reise** — hører til Auto-reise sin om bord-visning; svares i Reise av ONBOARD/TRANSFER/ARRIVING og vurderes i trinn 5.
- **vurderes** — produkteier må avgjøre om den skal med.

Hver eksporterte `*Html`-funksjon i `auto.js` står i tabellen (låst av `tests/reise/paritet.test.js`): en ny funksjon uten rad gir rød test.

## Før reisen (muligheter og komme seg av gårde)

| Funksjon (hjelper i auto.js eller ui/) | Status | Merknad |
|---|---|---|
| Posisjonslinje «du er her» med kvalitet (`herLinjeHtml`) | har | Reise: `posisjonTekst` i situasjonshodet |
| Valgt sted og «bruk GPS igjen» (`stedPanelHtml`) | mangler | |
| Spørsmål «gå tilbake til posisjonen din?» (`valgtStedSpm`) | har | delt komponent som Rute og Underveis alt bruker |
| Velkomst og posisjonsforklaring (`posForklaringHtml`, `velkommenHtml`) | mangler | onboarding-kjeden |
| Stopphode med gangtid (`stopHeadHtml`) | har | `gangTekst` |
| Retningsord til stoppet, «mot nordøst» (`retningTekst`) | har | v1.218.468: i stopphodet |
| Anbefalt avgang med margin (`anbefalingKortHtml`, `marginTekst`, `velgAnbefalt`) | **egen** | Reisekort: tidligst framme, ellers første du rekker. Reise: beste avgang per transportmiddel (`tilbudPerModus`, foretrukket modus). To definisjoner av «anbefalt» **v1.218.460: Reise velger «anbefalt» med samme `velgAnbefalt` og brukerens kriterium; marginteksten mangler fortsatt.** |
| Andre alternativer under anbefalt (`anbefalingAndreHtml`) | egen | Reise har en alternativer-seksjon (`alternativer.js`) |
| Avgangsrad (`tavleRadHtml`) | har | |
| «Avganger du ikke rekker» i fold (`tavleDel`, `ikkeTekst`) | har | Reise foldes avgangene du ikke rekker under lista (v1.218.462), og merker «rekker ikke» i raden |
| Snarvei mot sentrum | har | `motSentrum` (egen oppgave) |
| Snarvei hjemover og valg av hjemstopp | har | `hjemover`; hold-for-å-velge-stopp ikke undersøkt |
| Målområder (sektorer etter peiling) | mangler | |
| «Hvor langt» lokalt/regionalt/nasjonalt (`rekkeviddeRadHtml`) | har | v1.218.465: knapper i filterfolden, tall før filteret, delt `radRekkevidde` (`src/stedsinfo.js`); andre trinn og «mine områder» mangler |
| «Husk valget» / «nullstill» og 12-timers levetid på retnings-/rekkeviddevalg (`valgMinneHtml`) | mangler | v1.218.518: levetiden og loggen gjelder også Reise (samme lagring, `src/retningsminne.js`), men «husk»/«nullstill»-knappene står bare i Reisekort/Auto-tavle |
| Kommune og landsdel som andre trinn, «mine områder» (`områdeRadHtml`) | mangler | |
| Kommune/fylke-merke på raden (`stedMerke`) | har | v1.218.465: merket kommer fra delt `radRekkevidde` |
| Transportmiddel- og linjefilteret i foldens filterdel (`filterPillerHtml`, `filterDelHtml`, `transportFoldHtml` — egen fold fra v1.218.573; `stederInnholdHtml`; v1.218.571, globalt, `src/kartfilter.js`) | vurderes | Reise leser samme lagring og filtrerer sine reiseforslag; egen filterdel i Reise er ikke bygd |
| Steder ved stoppet: gruppechips i egen fold (`stederFoldHtml`, v1.218.576) og markører rundt stoppet | mangler | bevisst bare i Reisekort/Auto-tavle i første snitt; Reise senere (S4) |
| Filtervalgene bak én foldlinje (`filterFoldHtml`) | vurderes | huskes åpen/lukket (`ui/fold.js`); Reise har egne seksjoner |
| «Ett bytte unna» | vurderes | eksperiment i Auto |
| Reiser med bytte (`kombiRadHtml`) | mangler | |
| Transportmodus og sortering | har | `filterModus`, `loadAutoSort` |
| Foretrukket modus | har | `loadForetrukketModus` |
| Servicevarsler på retning/linje (`dirAlertHtml`) | mangler | |
| Nattrafikk (`nattRadHtml`, `nattFerdigeHtml`) | mangler | |
| «Raskere» og «neste reise» (`raskereHtml`, `nesteReiseHtml`) | vurderes | |
| Profilspørsmål hjem/jobb (`profilSpørsmålHtml`) | vurderes | |
| «Gå hit»-kort (`gåHitKortHtml`) | vurderes | |
| Sted- og målsøk | har | søkefelt i alternativer |
| Favoritter og snarveier | har | `stopShortcuts`, `relevanteSnarveier` |
| Kart: stopp, gangrute, avgangsetiketter | har | `kart.js` |
| Kartlag og -filter (transportmiddel, linjer) | mangler | |
| Merkelapper: `badgeHtml`, `endeLappHtml`, `endeMerkeHtml`, `valgtLappHtml`, `fokusNavHtml` | vurderes | kartmerker/-navigasjon i Auto |
| Belegg og oppdatert-tid: `radBeleggHtml`, `oppdatertHtml`, `_timesHtml`, `kortHtml` | vurderes | smådetaljer på rad/kort |

## Under reisen (gjennomfør og håndter endringer)

| Funksjon | Status | Merknad |
|---|---|---|
| Om bord-kort (`ombordKortHtml`) | auto-reise | Reise: ONBOARD med hypotesekort og GPS-bekreftelse |
| Ved/neste stopp (`vedNesteHtml`) | auto-reise | Reise: «stopp foran fra GPS» |
| Overganger/bytte (`overgangerHtml`) | auto-reise | Reise: TRANSFER |
| Reisekort og neste-handling i reisen (`reiseKortHtml`, `reiseNesteHtml`) | auto-reise | |
| Rett linje, linjehode (`rettLinjeHtml`, `linjeHodeHtml`) | auto-reise | |
| Reiseforløp med fremdrift | har | `journeyStrip` gjenbrukes |
| Merket «du sitter på …» uten startet reise | har | Reise har eget hypotesekort («følg reisen» / «nei»); Rute og Reisekort har merket (v1.218.453) |

## Etter reisen (bekreft og finn neste)

| Funksjon | Status | Merknad |
|---|---|---|
| Avstigning og framme (`avstigningHtml`) | har | COMPLETED, «beregnet» mot «bekreftet avstigning» |
| Gå hjem (`gåHjemHtml`) | vurderes | COMPLETED har «Start en ny reise» og reisemuligheter herfra |

## Det matrisen avdekker (til trinn 3 og 4)
1. **To definisjoner av «anbefalt»** (se «egen» over): må bli én, ellers sier Reise og Reisekort ulike ting om samme sted og tid. — løst for valget av anbefalt avgang i v1.218.460 (felles `velgAnbefalt` + brukerens kriterium); margintekst er med (v1.218.461).
2. Størst gap er *oppdagelsen* før reisen: hurtigvalg utover mot sentrum/hjemover, «hvor langt» og områdetrinnene, rad-merkene, «rekker ikke»-folden og valgt sted-spørsmålet.
3. Ingenting fra denne tabellen er fjernet eller endret i appen; den er et beslutningsgrunnlag.
