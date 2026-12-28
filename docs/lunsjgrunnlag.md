# Lunsjgrunnlag i Utflukt (v1.218.743 → rettet i v1.218.744)

Spørsmålet er ikke «hvilken restaurant i nærheten er best?», men «hvor bør jeg spise for at resten av utflukten blir best mulig?». Denne leveransen forbedrer det første trinnet: om stedet faktisk lar seg bruke som lunsjstopp. Avstand til neste opplevelse, tid og forsinkelsesrisiko er delvis i planleggeren (`gåInn`/`gåUt`, `maksGang`); å la dem veie mellom godkjente kandidater er neste steg og ikke bygd.

## 1. Datagrunnlag
Dataflyt: Geoapify (`datasource.raw`) + Overpass (`out tags`) → `_extractDetails` → `mergePlaces` → `slåSammenLunsj` (fyller nå også lunsjfeltene fra duplikater over søkeområder) → `kontrollrekkefølge` → `planlegg.js` (gangrute, åpningstid og **kjøkken mot hele måltidet**) → `profilFra` → `turmodell.matSted` → `matark.js`. Ingen nye API-kall.

| felt | OSM-tagg | før v743 | nå |
|---|---|---|---|
| lunsjtilbud | `lunch`, `lunch:menu`, `lunch:buffet` | kastet | generelt tilbud; tidsbestemte/ukjente verdier = ukjent |
| kjøkkentid | `opening_hours:kitchen` | kastet | mot hele stoppet; brukes i valget og teksten |
| kapasitet, innesitting, reservasjon, meny, `check_date`, `brand` | — | kastet | **datagrunnlag** (ikke popularitet) |

## 2. Tre vurderinger (`src/pakker/lunsjVurdering.js`)
- **Lunsjegnethet:** `Har lunsjtilbud` + kjøkken åpent hele stoppet (ankomst til ankomst + opphold) ⇒ høy; ett av dem ⇒ middels; dokumentert stengt/stenger for tidlig/åpner etter ankomst/`lunch=no` ⇒ lav; ellers ukjent. «Serverer lunsj» sies aldri: et generelt tag bekrefter ikke servering på tidspunktet.
- **Popularitet:** bare dokumenterte vurderinger. Kapasitet, nettside, reservasjon og antall kilder sier noe om størrelse og dokumentasjon, ikke etterspørsel (Geoapify og Overpass er heller ikke uavhengige: begge bygger på OSM). Med dagens kilder er popularitet nesten alltid ukjent.
- **Datagrunnlag:** hvor mange relevante felt vi kjenner; gammel `check_date` senker.
Manglende data er ukjent, aldri lav. Meny vises bare som `https`-lenke, aldri hentet.

## 3. Rangering (aktivert, liten, ingen nye kall)
Hovedrekkefølgen er uendret (kjent åpningstid først). Innenfor: dokumentert kjøkkentid/lunsjtilbud foran bare «åpen», så nærmest. Ukjent er nøytralt; popularitet teller ikke. I løkka forkastes et sted med dokumentert kjøkken som er stengt, stenger før måltidet er ferdig eller åpner etter ankomst (`KJØKKEN_*` i loggen); ukjent kjøkken forkastes aldri. Rangering og tekst leser samme `lunsjVurdering`.

## 4. Før/etter som beslutningskvalitet
Konstruerte fiksturer (ikke live; i fiksturene er kjøkkendata bevisst lagt der den vil gjøre utslag, så «4 av 5» sier noe om mekanikken, ikke om hvor ofte det skjer i virkeligheten):

| utflukt | valgt i dag | valgt nå | |
|---|---|---|---|
| by A | Kafé Nord | Bakeriet | ⇄
| by B | Hjørnet | Lunsjbaren | ⇄
| bygd | Kiosk | Bygdekro | ⇄
| kun åpen | Alfa | Alfa |
| kjøkken stenger tidlig | Rask | Rolig | ⇄

| mål | i dag | nå |
|---|---|---|
| valgt sted har kjøkken åpent hele stoppet | 0 % | 60 % |
| valgt sted har dokumentert lunsjtilbud | 0 % | 60 % |
| valgt sted har svakt datagrunnlag | 60 % | 60 % |
| utflukter der nytt signal endret valget | – | 4 av 5 |
| ekstra gangrutekall | – | 0 (samme antall kandidater kontrolleres; målt i tests/pakker/lunsjRangering.test.js) |

Ekstra gangrutekall: 0 (test `tests/pakker/lunsjRangering.test.js`). Datagrunnlaget blir ikke bedre av valget (60 % svakt begge veier): vi velger oftere et sted vi vet noe om, men dataene er fortsatt tynne.

## 5. Dekning: målt, ikke antatt
Planleggeren logger nå `lunsj.dekning`: antall kandidater, antall med data per felt (åpningstid, kjøkkentid, lunsj, uteservering, kapasitet, reservasjon, meny) og antall med minst ett nytt signal. Bare tall, ingen navn, koordinater eller historikk. `node scripts/lunsj-dekning.mjs resultat.json …` slår sammen. **Foreløpig ikke målt:** repoet har ingen lagrede ekte kandidattagger, og sandkassen når ikke Overpass/Geoapify. Tidligere antakelse («<10 %») er fjernet; først målt dekning avgjør om endringen tilfører verdi bredt eller bare for noen få godt kartlagte steder.

## 6. Andre kilder
| kilde | dekning Norge | kvalitet | kostnad | kompleksitet | vilkår | utdatering | vurdering |
|---|---|---|---|---|---|---|---|
| OSM-tagger | variabel (ikke målt) | god der den finnes | 0 | lav | ODbL | `check_date` sjelden | **i bruk** |
| Geoapify `datasource.raw` | samme OSM | som OSM | 0 | lav | Geoapify + OSM | som OSM | dekket |
| Spisestedets nettside | høy | ustrukturert | 0 | høy | varierer | ukjent | bare lenke, ingen scraping |
| Egne brukere (frivillig) | tynn | unik | 0 | middels | ingen posisjonshistorikk | fersk | mulig senere |
| Mattilsynet smilefjes | høy | hygiene, ikke lunsj/popularitet | 0 | lav (alt i appen) | NLOD | datert | ikke blandet inn |
| Google Places | høy | høy | betalt | middels | EØS-vilkår, se under | — | **ikke nå** |

## 7. Google Places (New), korrigert
- **EØS-vilkårene (gjelder fra 8. juli 2025 for prosjekter knyttet til EØS-fakturering, bekreftet på developers.google.com/maps/comms/eea/places):** Places API-innhold (utenom breddegrad, lengdegrad og place_id) kan ikke brukes sammen med noe kart, heller ikke Googles eget. **Places UI Kit** er unntaket og kan brukes med tredjepartskart. Et kartbytte alene løser derfor ikke begrensningen, og et restaurantark som er visuelt knyttet til kartet er ikke nødvendigvis nok. API-tilgang er ikke det samme som rett til å vise dataene i produktet. Bindende tekst er Maps Platform-avtalen; siden kan endres.
- **Prisnivå (SKU):** `rating`, `userRatingCount`, `openingHours`, `websiteUri` = Enterprise; `servesLunch`, `reservable`, `outdoorSeating` = Enterprise + Atmosphere. En forespørsel faktureres på høyeste SKU den inneholder, ikke som en sum av billige felt. Listepriser (oppgitt av søk, ikke bekreftet på prisside): ca. 20 USD (Enterprise) og 25 USD (Enterprise + Atmosphere) per 1 000 etter månedlig gratisgrense; 6 kall per bruker og måned (3 steder × 2 utflukter) gir ca. 6 000 kall ved 1 000 brukere og 60 000 ved 10 000 ⇒ grovt 125–150 USD og 1 300–1 500 USD per måned (overslag). Harde kvotegrenser settes i Cloud Console, aldri i repoet.
- **Anbefaling:** dokumentert mulighet, ingen designet integrasjon nå. Vurder først om målt dekning (punkt 5) viser at eksisterende kilder er utilstrekkelige; en eventuell integrasjon må da gå via Places UI Kit og vurderes mot arkitektur og opplevelse.

## 8. Ikke verifisert
Ekte dekning og live kilder; Googles prissider (SKU-tall fra søk, ikke lest på prissiden); fiksturene i punkt 4 er konstruerte.
