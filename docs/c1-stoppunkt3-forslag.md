# C1 stoppunkt 3 — forslag til brukerundersøkelse og testprotokoll

**Status: FORSLAG. Stoppunkt 3 er ikke godkjent og ikke startet.** Dette dokumentet er et beslutningsgrunnlag. Ingen rekruttering, ingen testing og ingen endring i prototypen eller appen skjer før produkteier har besluttet det.

Grunnlag: `docs/c1-stoppunkt2.md` (prototypen, proveniens, tekniske kontroller), `docs/c1-stoppunkt1.md` (tekstreglene), hypotesene H1–H6 fra C1-planen, og vurderingen «brukerforståelse: ikke undersøkt».

## 1. Hva undersøkelsen skal avgjøre

C1 skulle vise at pakkemodellen kan **kommuniseres ærlig**. Stoppunkt 1–2 har vist at teksten er konsistent og at prototypen er teknisk forsvarlig. De viser ikke at *mennesker forstår den*. Stoppunkt 3 skal gi evidens for ett spørsmål:

> Forstår en vanlig reisende hva en pakke inneholder, hva som er bekreftet og usikkert, hva søket har og ikke har undersøkt, og kan hun velge på et faktagrunnlag — uten å lese «ingen funnet» som «finnes ikke» eller «usikker» som «umulig»?

| H | Hypotese | Akseptkriterium (signal, ikke statistikk) |
|---|---|---|
| H1 | Forstå innholdet | ≥ 4 av 5 gjengir innhold og rekkefølge riktig fra skjermen alene |
| H2 | Se gjennomføringen | ≥ 4/5 finner «når må jeg være på stoppet» og «når er jeg hjemme» uten hjelp |
| H3 | Bekreftet vs. usikkert | ≥ 4/5 peker ut hva som er usikkert og hva det betyr for valget; ingen tolker «usikker» som «umulig» |
| H4 | Hva søket undersøkte | ≥ 4/5 svarer at søket *ikke* er uttømt; ingen leser en prosent; ingen tolker «ingen funnet» som «finnes ikke» |
| H5 | Informert valg | valget begrunnes med faktainnhold, ikke utseende; ingen etterlyser informasjon modellen har men skjermen skjuler |
| H6 | Venting | bruker forstår at søket pågår og hva som er funnet; tid til første forståelige innhold (≤ 15 s) og til første gjennomførbare **rapporteres**, ikke bestått/ikke bestått |

Tillegg etter stoppunkt 2 (nye, konkrete spørsmål som runde 6 reiste):
- **H3b — fem forklaringsformer:** skiller brukeren «Usikkert», «Mangler opplysninger», «Datakilde feilet», «Ikke beregnet» og «Hvorfor den ikke går», eller flyter de sammen? (Kategoriene er en modellbeslutning; om de er *forståelige som fem* er ikke undersøkt.)
- **H4b — status over overskriften:** oppfatter brukeren «Søket stoppet av tidsgrensen» som at søket ikke er ferdig?
- **H7 — informasjonsmengde:** S1 sluttilstand er ca. 25 000 px høy. Finner brukeren det viktigste uten å gi opp?

## 2. Hva undersøkelsen *ikke* er
- Ikke en kvantitativ undersøkelse. Med 5–8 deltakere gir ≥ 4/5 et **signal** om åpenbare forståelsesfeil, ikke en estimert andel i befolkningen. Rapporten skal ikke oppgi prosenter.
- Ikke en test av ruteberegningen, av live-data eller av appen. Prototypen spiller av innspilte og konstruerte data (merket som sådan).
- Ikke en test av navigasjon, inngang eller «Utflukt»-plassering (ikke besluttet; holdes utenfor).
- Ikke en WCAG-revisjon eller test med ekte skjermleser, med mindre produkteier velger tilleggsmodulen i §4.
- Ekspertlesing (mine funn i stoppunkt 2 §5) regnes ikke som brukerevidens.

## 3. Deltakere
- **Antall:** 5 i hovedrunden (som H-kriteriene er skrevet for); 3 ekstra anbefales hvis første runde gir motstridende signaler. Pilot med 1–2 personer først (se §8), som ikke teller.
- **Hvem:** voksne som reiser kollektivt eller planlegger turer/utflukter minst månedlig. Variasjon er viktigere enn antall: minst 1 som sjelden bruker reiseplanleggere, minst 1 uten kjennskap til appen, helst 1 over 60, ulik teknisk trygghet.
- **Utelukkes:** de som har bidratt til utvikling av appen eller har sett prototypen.
- **Rekruttering:** *produkteier avgjør* (nettverk, åpen oppfordring, panel). Jeg kan ikke rekruttere eller gjennomføre intervjuer selv.
- **Vederlag og samtykke:** avgjøres av produkteier. Minimum: skriftlig/muntlig samtykke, rett til å avbryte, ingen personopplysninger i notater (deltakerkode P1–P8).

## 4. Oppsett
- **Format:** moderert, enkeltvis, 35–45 min, tenke-høyt, på telefon i vanlig stående bredde (375–414 px), lys modus som standard (mørk modus bare som kort tillegg for 1–2 deltakere).
- **Materiell:** prototypen (`prototype/pakker/`), servert fra en lokal/privat statisk server. **Beslutning trengs:** hvor prototypen hostes for testpersonene (egen enhet med lokal server er enklest; publisering utenfor repoet er en separat beslutning og ikke antatt her).
- **Avspilling:** tempo «steg for steg» for oppgave 3–5 slik at moderator kontrollerer rytmen; automatisk tempo (10×) for H6-oppgaven. Tempo-merkingen («pausene er avspillingstempo») er med i prototypen og skal ikke forklares bort av moderator.
- **Opptak:** skjermopptak og lyd bare med samtykke; ellers notater. Observatør er valgfri.
- **Tilleggsmodul (valgfri, ikke anbefalt som del av første runde):** 2 deltakere som bruker skjermleser (VoiceOver/TalkBack), for å teste live-regionmeldingene som i dag bare er sjekket i Chromium. Krever egen rekruttering.

## 5. Oppgaver og spørsmål (moderatormanus)
Moderator leser oppgavene ordrett. **Ingen ledende spørsmål** («er det tydelig at …?» er forbudt). Moderator forklarer ikke prototypen, retter ikke misforståelser og bekrefter ikke riktige svar underveis. Spør i stedet: «Hva tenker du nå?», «Hva betyr det for deg?», «Hvordan ser du det?»

**Innledning (2 min).** «Vi tester en skisse, ikke deg. Det finnes ingen feil svar. Si gjerne høyt hva du tenker. Dette er innspilt og konstruert eksempeldata, ikke et ekte søk akkurat nå.»

| # | Scenario | Oppgave (ordrett til deltaker) | Dekker | Hva moderator observerer |
|---|---|---|---|---|
| 1 | S1 steg for steg (første pakke → første gjennomførbare) | «Appen leter etter dagsturer fra Ranheim. Se på det som kommer. Fortell hva du ser og hva du venter deg.» | H6, H4b | Forstår hun at søket pågår? Forventer hun at det er ferdig? Hva sier hun om «så langt»? |
| 2 | S1 ferdig, første gjennomførbare pakke | «Velg en pakke du ville vurdert. Fortell hva du ville gjort på denne turen, i rekkefølge.» | H1, H5 | Riktig innhold og rekkefølge? Begrunnelse for valget (fakta/utseende)? |
| 3 | Samme pakke, «Se hele dagen» | «Når må du være på stoppet, og når er du hjemme igjen?» | H2 | Finner svaret uten hjelp? Tid brukt. |
| 4 | S4 (bare usikre) | «Her er det ingen pakke som er bekreftet. Hva tenker du om det, og hva ville du gjort?» | H3, H3b | Skiller usikkert / mangler opplysninger / ikke beregnet? «Usikker» = «umulig»? |
| 5 | S7 (stoppet av tidsgrensen) | «Søket er avsluttet. Hva vet du nå om mulighetene fra Ranheim?» | H4, H4b | Svarer hun at ikke alt er undersøkt? Leser hun «ingen bekreftet» som «finnes ikke»? |
| 6 | S10/S11 (uttømt / ufullstendig, konstruert) | «Appen fant ingen gjennomførbare pakker. Hva betyr det?» | H4 | «Ingen funnet» → «finnes ikke»? Skiller uttømt fra ufullstendig? |
| 7 | S1 ferdig, blant fire grupper | «Hvis du bare hadde 30 sekunder til å finne det viktigste her, hva ville du sett på?» | H7, H5 | Hvor ser hun først? Hvor gir hun opp? Etterlyser hun noe? |
| 8 | Samlet | «Er det noe du savnet, eller noe du ikke forsto?» | H5, alle | Åpne funn; sitater. |

Etterspørsmål (stilles kun hvis hun ikke har sagt det selv): «Hva mener du med …?» (hennes ord). Ingen forklaringer fra moderator før *alle* oppgavene er ferdige.

**Etterintervju (5 min):** tre åpne spørsmål (hva var mest forvirrende, hva ga mest ro, hva ville du ha gjort videre). Deretter debrief: moderator forklarer hva som var konstruert (S6, S8, S10, S11) og hva som var innspilt.

## 6. Observasjon og koding
Per deltaker og oppgave noteres, i denne rekkefølgen, **før** tolkning:
1. Ordrett sitat (nøkkelsetning).
2. Utfall: **riktig / delvis / feil / ikke vurdert**, definert på forhånd (tabell i §5 «Hva moderator observerer»).
3. Hjelp gitt? (ja/nei). Hjelp gitt = utfallet teller ikke som «uten hjelp».
4. Tid til svar (bare H2 og H6).
5. Moderators mistanke om ledende spørsmål (flagges, teller ikke som bevis).

To personer koder utfallene hver for seg dersom mulig; avvik løses ved å gå tilbake til sitatet. Ingen tolker sitater etter at kriteriene er sett — kodingen gjøres mot de forhåndsdefinerte utfallene.

## 7. Analyse og rapport
- Tabell: hypotese × deltaker (riktig/delvis/feil), med sitater. Tellinger mot ≥ 4/5-kriteriene, **uten prosenter og uten statistisk påstand**.
- Funn sorteres i: (a) forståelsesfeil som endrer valget (alvorlig), (b) friksjon (tid, forvirring uten feil valg), (c) ønsker.
- For hver funnet feil: hvilket lag er årsaken — **tekstmodell** (ordvalg/kategori), **presentasjon** (plassering, mengde) eller **datagrunnlag**. Dette styrer hva som eventuelt åpnes i et senere trinn.
- **Beslutningsregler (forslag):**
  - H3 eller H4 brutt av *én* deltaker i den alvorlige retningen («usikker» = «umulig», «ingen funnet» = «finnes ikke») → tekstmodellen revideres før noen integrasjon, uavhengig av 4/5.
  - ≥ 4/5 på H1, H2, H5 → pakkepresentasjonen kan gå videre som utgangspunkt.
  - H6 og H7 gir *funn*, ikke port: tid til første gjennomførbare rapporteres (15–89 s i opptakene) uten krav.
- Rapporten skiller tydelig mellom **brukerevidens** (denne undersøkelsen), **ekspertlesing** (stoppunkt 2 §5) og **tekniske kontroller**.

## 8. Pilot, risiko og begrensninger
- **Pilot (1–2 personer, teller ikke):** tester at oppgaveformuleringene ikke er ledende, at tidsrammen holder og at prototypen kjører stabilt på testenheten. Eventuelle formuleringsendringer føres inn før hovedrunden; prototypen endres *ikke* mellom deltakere.
- **Prototypeeffekt:** innspilte/konstruerte data kan gi lavere realisme; testpersoner kan overtolke «prototype». Forklares ikke bort, men noteres.
- **Liten N:** ≥ 4/5 er et signal. Motstridende svar → 3 ekstra deltakere, ikke omtolkning.
- **Moderator-/bekreftelsesskjevhet:** manus ordrett, ingen bekreftelser, sitater før tolkning, valgfri andre koder.
- **Ikke testet:** ekte skjermleser (med mindre tilleggsmodulen velges), andre enheter/nettlesere enn den valgte testenheten, live-data, lang bruk, mørk modus ut over 1–2 deltakere.
- **Personvern:** ingen personopplysninger i notater eller rapport; opptak slettes etter koding (frist avgjøres av produkteier).

## 9. Leveranser (hvis godkjent)
1. Endelig moderatormanus og samtykketekst (norsk).
2. Observasjons-/kodeskjema (regneark eller markdown) med forhåndsdefinerte utfall.
3. Pilotnotat med eventuelle formuleringsendringer.
4. Rapport `docs/c1-stoppunkt3.md`: tabell mot H1–H7, sitater, funn sortert etter lag, beslutningsforslag. Ingen prosenter; ingen påstand om brukervalidering utover det som faktisk er observert.
5. Stopp etter rapporten. Ingen endring i prototype, tekstmodell eller app uten ny godkjenning.

## 10. Beslutninger jeg trenger fra produkteier
1. **Godkjenne å gå videre** til forberedelse av stoppunkt 3 (manus, skjema) — eller å vente.
2. **Rekruttering og vederlag:** hvem, hvor mange (5 + pilot), hvordan. Jeg kan ikke gjennomføre intervjuene.
3. **Hosting av prototypen for testpersonene** (lokal enhet anbefales).
4. **Skjermleser-tillegg:** ja/nei (2 ekstra deltakere).
5. **Moderator og observatør:** hvem leder sesjonene (helst ikke den som bygde prototypen).
6. **Beslutningsreglene i §7:** godkjenne, justere eller erstatte.
7. **Opptak og oppbevaring:** samtykke, lagring, slettefrist.

## 11. Forslag til neste skritt (uten å starte stoppunkt 3)
Hvis du godkjenner forberedelsen: jeg skriver ferdig moderatormanus, samtykketekst og kodeskjema (kun dokumenter, ingen endring i prototypen), og leverer dem til gjennomlesing før noen testperson rekrutteres.
