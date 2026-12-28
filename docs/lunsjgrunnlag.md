# Lunsjgrunnlag i Utflukt (v1.218.743)

## 1. Dagens datagrunnlag
Dataflyt: Geoapify (`datasource.raw`) + Overpass (`out tags`) → `parseOverpassElements`/`_fetchGeoapify` → `_extractDetails` → `mergePlaces` (dedup på osmId, eller samme normaliserte navn innen 60 m; tomme felt fylles fra den andre kilden) → `slåSammenLunsj` (`src/pakker/lunsj.js`) → `kontrollrekkefølge` (kjent åpningstid først, så luftlinje — bare rekkefølge) → `planlegg.js` (gangrute og åpningstid ved ankomst) → `profilFra` → `turmodell.matSted` → `matark.js`. Cache og kall er uendret: **ingen nye API-kall**; alle nye felt kommer fra responsene appen alt henter.

| felt | OSM-tagg | før | nå |
|---|---|---|---|
| lunsj | `lunch`, `lunch:menu`, `lunch:buffet` | kastet | `lunch` → «Serverer lunsj» |
| kjøkkentid | `opening_hours:kitchen` | kastet | «Kjøkkenet er åpent til …» / «stengt når du kommer» |
| kapasitet / sitteplasser | `capacity`, `indoor_seating` | kastet | brukes i vurderingen (ikke vist alene) |
| reservasjon | `reservation` | kastet | «Bord kan reserveres» |
| meny | `website:menu`, `contact:menu` | kastet | «Meny på nett» |
| kontrolldato | `check_date` | kastet | senker sikkerheten når > 3 år |
| merke | `brand` | kastet | lagret på kandidaten (ikke vist) |
| uteservering, kjøkken, nettside, åpningstid | — | brukt | uendret |

**Ikke utnyttet fordi kildene ikke har det:** vurderinger, antall vurderinger, prisnivå, «full/travelt». Ingen av dagens kilder leverer rating. Dekning av de nye taggene i Norge er antakelig lav (anslag, ikke målt: sannsynligvis under 10 % av spisesteder); det kan bare måles mot ekte Overpass.

## 2. To vurderinger (`src/pakker/lunsjVurdering.js`)
`lunsjegnet` (høy/middels/lav/ukjent) og `popularitet` (sterk/noe/begrenset/ukjent) med `belegg`, pluss `sikkerhet`. De blandes aldri, ingen score. Manglende data = ukjent, aldri lav. Popularitet bygger bare på etterprøvbart (kapasitet, reservasjon, meny/nettside, flere kilder; vurderinger hvis en kilde senere leverer dem — snittet står for seg).

## 3. Rangering
**Uendret.** Før/etter under viser et foreslått tie-break (lunsjegnethet høy › middels › ukjent › lav innenfor dagens rekkefølge). Det er ikke aktivert: effekten må vurderes mot ekte kandidater først. Skript: `node scripts/lunsj-sammenlign.mjs` (konstruerte fiksturer; sandkassen når ikke Overpass/Geoapify).

### Ranheim (by)
| # | i dag | foreslått tie-break | lunsjegnet | popularitet | ark-tekst |
|---|---|---|---|---|---|
| 1 | Kafé Nord | Bakeriet ⇄ | lav (kjøkkenet er stengt ved ankomst, sitteplasser) | noe | Kjøkkenet er stengt når du kommer · Bord kan reserveres |
| 2 | Bakeriet | Pizza Ranheim ⇄ | høy (serverer lunsj, kjøkkenet er åpent, sitteplasser) | ukjent | Serverer lunsj · Kjøkkenet er åpent til 15:00 · Har uteservering |
| 3 | Pizza Ranheim | Gatekjøkken ⇄ | ukjent (–) | ukjent | Begrenset informasjon tilgjengelig |
| 4 | Gatekjøkken | Kafé Nord ⇄ | ukjent (–) | ukjent | Begrenset informasjon tilgjengelig |

### Tretten (bygd)
| # | i dag | foreslått tie-break | lunsjegnet | popularitet | ark-tekst |
|---|---|---|---|---|---|
| 1 | Kiosk | Bygdekro ⇄ | ukjent (–) | ukjent | Begrenset informasjon tilgjengelig |
| 2 | Bygdekro | Kiosk ⇄ | middels (serverer lunsj) | ukjent | Serverer lunsj |

### Oslo (kant)
| # | i dag | foreslått tie-break | lunsjegnet | popularitet | ark-tekst |
|---|---|---|---|---|---|
| 1 | Hjørnet | Lunsjbaren ⇄ | ukjent (sitteplasser) | noe | Meny på nett |
| 2 | Steakhouse | Hjørnet ⇄ | lav (kjøkkenet er stengt ved ankomst, sitteplasser) | begrenset | Kjøkkenet er stengt når du kommer · Bord kan reserveres |
| 3 | Lunsjbaren | Steakhouse ⇄ | høy (serverer lunsj, kjøkkenet er åpent, sitteplasser) | ukjent | Serverer lunsj · Kjøkkenet er åpent til 15:00 |

Lesing: i Ranheim står «Kafé Nord» først i dag (nærmest, kjent åpningstid) men kjøkkenet er stengt kl. 12; tie-breaket ville flyttet «Bakeriet» (lunsj, kjøkken åpent) foran. I bygda ville «Bygdekro» (lunsj) gått foran kiosken. I Oslo ville «Steakhouse» (kjøkken stengt) havnet sist. Uten kjøkkendata endres ingenting.

## 4. Andre datakilder
| kilde | dekning Norge | kvalitet | kostnad | kompleksitet | vilkår | utdatering | vurdering |
|---|---|---|---|---|---|---|---|
| OSM-tagger (mer) | variabel, lav for lunch/kitchen/capacity | god der den finnes | 0 (alt hentet) | lav | ODbL, kreditert | `check_date` sjelden | **tatt i bruk nå** |
| Geoapify (`datasource.raw`, `catering`) | samme OSM-grunnlag | som OSM | 0 (alt hentet) | lav | Geoapify-vilkår + OSM | som OSM | allerede dekket via raw |
| Spisestedets nettside | høy | god, men ustrukturert | 0 | høy (scraping) | varierer | ukjent | **bare lenke**, ingen scraping |
| Egne brukere (frivillig, lokal) | bare der brukere er | unik, men tynn | 0 | middels | personvern: ingen posisjonshistorikk | fersk | mulig senere, krever pull |
| Mattilsynet smilefjes | høy for serveringssteder | hygiene, ikke popularitet | 0 | lav (finnes alt i appen) | NLOD | datert | ikke lunsjegnethet; ikke blandet inn |
| Google Places | høy | høy | betalt | middels | se under | — | **ikke nå** |

## 5. Google Places (New)
Teknisk: Text Search/Nearby for å finne stedet, Place Details for feltene. `rating`, `userRatingCount`, `servesLunch`, `reservable`, `outdoorSeating`, åpningstider ligger i Enterprise-/Atmosphere-nivå; fakturering følger **høyeste SKU i forespørselen**. Matching mot OSM-sted må gå på navn + koordinat (<60 m) og avvise ved tvil. Kall må aldri skje ved rendring/omberegning, bare ved ark-åpning for topp 3–5, med `place_id` som eneste varige lagring (Google tillater å cache place_id; annen Places-data har egne grenser).
Økonomi (eksempel, **sjekk gjeldende prisliste**: søk ga Details Pro ≈ 17 USD, Enterprise ≈ 20 USD, Enterprise+Atmosphere ≈ 25 USD per 1 000 etter månedlig gratisgrense per SKU, grovt 5 000 Pro / 1 000 Enterprise): antakelse 2 utflukter per aktiv bruker per måned, 3 steder beriket per utflukt ⇒ 6 Details-kall per bruker. 100 brukere ≈ 600 kall (innenfor gratisgrense for Pro, ikke for Enterprise ved 1 000+); 1 000 brukere ≈ 6 000 kall ≈ 100–150 USD; 10 000 brukere ≈ 60 000 kall ≈ 1 200–1 500 USD/mnd. Alle 8–10 kandidater i stedet for 3–5 ⇒ cirka det dobbelte. Fakturering krever betalingskonto; harde kvotegrenser kan settes per API i Cloud Console (ikke i repoet). Nøkkel/fakturering legges aldri i repoet.
Juridisk: Maps Platform Service Specific Terms gjelder; søket bekreftet at place_id kan caches, men **ikke** Places-spesifikke regler for visning/attribusjon (må leses i gjeldende vilkår). Kjent forhold som må avklares: appen bruker ikke Google-kart, og Places-data skal vises sammen med Google-kart/-attribusjon; bruk side om side med OSM/Geoapify-data. Kilder: developers.google.com/maps/billing-and-pricing/sku-details/places, cloud.google.com/maps-platform/terms/maps-service-terms.
**Anbefaling: ikke integrer Google Places i neste iterasjon.** Forenlighet med kartløsningen er ikke avklart, og dagens beslutningsverdi er størst der vi allerede har data. Revurder hvis (a) målt dekning av OSM-taggene viser at «Begrenset informasjon» dominerer, og (b) vilkårene lar Places-data vises uten Google-kart.

## 6. Ikke verifisert
Ekte dekning av taggene; live Overpass/Geoapify; Googles Places-spesifikke vilkår og nøyaktig feltmapping til SKU (kun delvis bekreftet via søk); kostnadstallene er overslag. Ingen rangering er endret, så det er ingenting å sammenligne mot ekte brukerdata ennå.
