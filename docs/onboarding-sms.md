# Onboarding for den som får lenken på SMS (v1.218.334)

## Hva en ny bruker møter nå
1. **Forhåndsvisningen i SMS/iMessage** (metatagger i `index.html`): tittel fra `src/navn.js`, `og:description` «Ikke bare når banen går, men når du må gå — og hva som venter deg framme», og en vanlig beskrivelse som ikke lenger er Oslo/Viken-låst («Sanntids avganger for T-bane, buss, trikk, tog og ferge … Data fra Entur»). *Hvordan SMS-appen faktisk tegner kortet kan ikke sjekkes herfra.*
2. **Lander i Auto-tavla** (uendret: `src/firstRun.js` `landingChoice`). Ingen skjema, ingen egen førstegangsskjerm.
3. **Forklaringskortet** (første åpning, når nettleseren ikke har spurt — nå også når den ikke kan si det, dvs. eldre iOS uten Permissions API): «Appen viser *når du må gå* — ikke bare når bussen eller banen går» + tre linjer (hvilket stopp og hvordan du kommer deg dit · når du må gå hjemmefra · hva som venter framme) + «Bruk posisjonen min» / «velg sted i stedet» + «Posisjonen blir på telefonen».
4. **Velkomstlinjen** (én gang, bare for en profil som aldri har brukt appen og ikke fikk forklaringskortet — f.eks. posisjon allerede tillatt): «Slik leser du tavla: …» med «ok». Huskes i `t.velkommenSett`.
5. **Avslått posisjon:** teksten viser steg for å slå på stedstjenester, valgt etter plattform (iOS/Android/annet), og «sett hvor du er →» består som likeverdig vei.
6. **Ingen holdeplass innen gangavstand:** «Entur dekker kollektivtrafikk i hele Norge, så prøv et annet sted».

## Forslag til SMS-tekst (til den som sender lenken)
> Hei! Her er en app som viser *når du må gå* for å rekke bussen/banen — ikke bare når den går. Åpne lenken, trykk «Bruk posisjonen min», så ser du avgangene der du står: <lenke>

## Ikke verifisert
- SMS-/iMessage-forhåndsvisningen; ekte iOS/Android-nettlesere (plattformdeteksjon er heuristikk på user-agent; menynavn for stedstjenester varierer mellom versjoner).
- Mange SMS-apper åpner lenker i en innebygd nettleser; der kan posisjonstillatelse oppføre seg annerledes.
- Ingen måling av om onboardingen får flere til å bli værende.

## Neste (PR B, ikke gjort)
«Legg til på hjemskjerm»-hint etter første ekte tavle, og retting av utdatert tekst i `public/install.html`.
