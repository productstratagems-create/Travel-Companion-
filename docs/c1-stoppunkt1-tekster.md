# C1 stoppunkt 1 — tekstene brukeren får se (generert fra tekstmodellen)

Generert fra de elleve scenariene (ti fra planen + S11, som dekker den sentrale formuleringen «ingen funnet i det vi undersøkte»). **Innspilt** = ekte CI-opptak (rutetid); **KONSTRUERT** = deterministiske kilder. Ingen DOM; dette er teksten et senere grensesnitt skal formidle. **Ikke brukerevidens:** et språkgrunnlag til vurdering. Regenerering: se `tests/c1/` (scenarier.js + visningsmodell.js).

## S1 — Ranheim onsdag (innspilt): gjennomførbare funnet, første etter 64 s

**16 gjennomførbare pakker funnet**  
Dette er forslag fra de kombinasjonene vi undersøkte, ikke alle mulige.

*Hva søket har undersøkt:* Vi har undersøkt reisemuligheter fra 21 stoppesteder innenfor ca. 10 km. 48 kombinasjoner er vurdert i detalj, og 6 er avvist uten full vurdering. Flere kombinasjoner gjenstår (over 51 000). For 16 kombinasjoner manglet vi data (for eksempel lunsjsteder eller avganger). Det betyr ikke at det ikke finnes noe.

*Det som ikke er undersøkt, og hvorfor:*
- Vi undersøker bare de nærmeste retningene. (over 17 000 kombinasjoner)
- Vi undersøker bare de nærmeste stoppestedene i hver retning. (over 33 000 kombinasjoner)
- Vi vurderer bare et begrenset antall kombinasjoner i hver retning. (over 170 kombinasjoner)

### Eksempelpakke: Strandsone Hitratangen + Pilegrimsleden-Romboleden, lunsj på Café Benoni — *Bekreftet gjennomførbar*

- Først: Strandsone Hitratangen (utfartsområde, ca. 60 min)
- Så: Pilegrimsleden-Romboleden (nasjonal turrute, ca. 60 min)
- Lunsj: Café Benoni

*Tidslinje:*
- 10:05 Reis: buss 1 fra Ranheim til Strindfjordvegen, ankomst 10:11.
- 10:11 Gå 12 min (940 m) fra Strindfjordvegen til Strandsone Hitratangen.
- 10:23 Opplevelse: Strandsone Hitratangen (ca. 60 min, et anslag).
- 11:23 Gå 12 min (940 m) fra Strandsone Hitratangen til Strindfjordvegen.
- 11:41 Videre: buss 20 fra Strindfjordvegen til Leangenbukta, ankomst 11:50 (ventetid 5 min).
- 11:50 Gå 3 min (168 m) fra Leangenbukta til Café Benoni.
- 11:53 Lunsj på Café Benoni (ca. 60 min), åpent til 20:00.
- 12:53 Gå 11 min (852 m) fra Café Benoni til Pilegrimsleden-Romboleden.
- 13:04 Opplevelse: Pilegrimsleden-Romboleden (ca. 60 min, et anslag).
- 14:04 Gå 9 min (738 m) fra Pilegrimsleden-Romboleden til Leangenbukta.
- 14:23 Hjemreise: tog R70 fra Leangenbukta til Ranheim, ankomst 14:37 (ventetid 10 min).

*Nøkkeltall:* Samlet tid ca. 278 min · 0 bytter · ventetid 15 min · gange 47 min · hjemme 14:37

*Bekreftet:*
- Avganger og ankomst er hentet fra rutedata.
- Café Benoni er åpent hele lunsjen.

*Tidene er rutetid, ikke sanntid. Tid på stedene er anslag, ikke målt.*

## S2 — Mortensrud tirsdag (innspilt): gjennomførbar tidlig

**7 gjennomførbare pakker funnet**  
Dette er forslag fra de kombinasjonene vi undersøkte, ikke alle mulige.

*Hva søket har undersøkt:* Vi har undersøkt reisemuligheter fra 22 stoppesteder innenfor ca. 11 km. 48 kombinasjoner er vurdert i detalj, og 9 er avvist uten full vurdering. Flere kombinasjoner gjenstår (over 210 000). For 12 kombinasjoner manglet vi data (for eksempel lunsjsteder eller avganger). Det betyr ikke at det ikke finnes noe.

*Det som ikke er undersøkt, og hvorfor:*
- Vi undersøker bare de nærmeste retningene. (over 33 000 kombinasjoner)
- Vi undersøker bare de nærmeste stoppestedene i hver retning. (over 180 000 kombinasjoner)
- Vi vurderer bare et begrenset antall kombinasjoner i hver retning. (over 160 kombinasjoner)

### Eksempelpakke: Flyktningeruta + Skårer gård, lunsj på Smakshuset — *Bekreftet gjennomførbar*

- Først: Flyktningeruta (nasjonal turrute, ca. 60 min)
- Så: Skårer gård (utfartsområde, ca. 60 min)
- Lunsj: Smakshuset

*Tidslinje:*
- 10:03 Reis: T-bane 3, bytte til buss 79 fra Mortensrud til Welding Olsens vei, ankomst 10:13 – 1 bytte.
- 10:13 Gå 11 min (840 m) fra Welding Olsens vei til Flyktningeruta.
- 10:24 Opplevelse: Flyktningeruta (ca. 60 min, et anslag).
- 11:24 Gå 11 min (840 m) fra Flyktningeruta til Welding Olsens vei.
- 11:45 Videre: buss 79, bytte til buss 110 fra Welding Olsens vei til Glenneveien, ankomst 12:21 (ventetid 10 min) – 1 bytte.
- 12:21 Gå 10 min (812 m) fra Glenneveien til Smakshuset.
- 12:31 Lunsj på Smakshuset (ca. 60 min), åpent til 22:00.
- 13:31 Gå 7 min (511 m) fra Smakshuset til Skårer gård.
- 13:38 Opplevelse: Skårer gård (ca. 60 min, et anslag).
- 14:38 Gå 12 min (924 m) fra Skårer gård til Glenneveien.
- 14:54 Hjemreise: buss 110, bytte til T-bane 3 fra Glenneveien til Mortensrud, ankomst 15:41 (ventetid 4 min) – 1 bytte.

*Nøkkeltall:* Samlet tid ca. 340 min · 3 bytter · ventetid 14 min · gange 51 min · hjemme 15:41

*Bekreftet:*
- Avganger og ankomst er hentet fra rutedata.
- Smakshuset er åpent hele lunsjen.

*Tidene er rutetid, ikke sanntid. Tid på stedene er anslag, ikke målt.*

## S3 — Mortensrud lørdag (innspilt): første gjennomførbare først etter 89 s

**2 gjennomførbare pakker funnet**  
Dette er forslag fra de kombinasjonene vi undersøkte, ikke alle mulige.

*Hva søket har undersøkt:* Vi har undersøkt reisemuligheter fra 21 stoppesteder innenfor ca. 6 km. 48 kombinasjoner er vurdert i detalj, og 6 er avvist uten full vurdering. Flere kombinasjoner gjenstår (over 190 000). For 13 kombinasjoner manglet vi data (for eksempel lunsjsteder eller avganger). Det betyr ikke at det ikke finnes noe.

*Det som ikke er undersøkt, og hvorfor:*
- Vi undersøker bare de nærmeste retningene. (over 51 000 kombinasjoner)
- Vi undersøker bare de nærmeste stoppestedene i hver retning. (over 140 000 kombinasjoner)
- Vi vurderer bare et begrenset antall kombinasjoner i hver retning. (over 170 kombinasjoner)

### Eksempelpakke: Grønliåsen + Kolbotnvannet, lunsj på Kolbotn Sushi & Wok Express — *Bekreftet gjennomførbar*

- Først: Grønliåsen (utfartsområde, ca. 60 min)
- Så: Kolbotnvannet (utfartsområde, ca. 60 min)
- Lunsj: Kolbotn Sushi & Wok Express

*Tidslinje:*
- 10:14 Reis: buss 73, bytte til buss 81 fra Mortensrud til Høyås, ankomst 10:39 – 1 bytte.
- 10:39 Gå 3 min (240 m) fra Høyås til Grønliåsen.
- 10:42 Opplevelse: Grønliåsen (ca. 60 min, et anslag).
- 11:42 Gå 3 min (240 m) fra Grønliåsen til Høyås.
- 11:48 Videre: buss 81, bytte til tog L2 fra Høyås til Kolbotn stasjon, ankomst 12:17 (ventetid 3 min) – 1 bytte.
- 12:17 Gå 1 min (6 m) fra Kolbotn stasjon til Kolbotn Sushi & Wok Express.
- 12:18 Lunsj på Kolbotn Sushi & Wok Express (ca. 60 min), åpent til 21:00.
- 13:18 Gå 7 min (530 m) fra Kolbotn Sushi & Wok Express til Kolbotnvannet.
- 13:25 Opplevelse: Kolbotnvannet (ca. 60 min, et anslag).
- 14:25 Gå 7 min (536 m) fra Kolbotnvannet til Kolbotn stasjon.
- 14:40 Hjemreise: tog L2, bytte til buss 73 fra Kolbotn stasjon til Mortensrud, ankomst 15:13 (ventetid 8 min) – 1 bytte.

*Nøkkeltall:* Samlet tid ca. 301 min · 3 bytter · ventetid 11 min · gange 21 min · hjemme 15:13

*Bekreftet:*
- Avganger og ankomst er hentet fra rutedata.
- Kolbotn Sushi & Wok Express er åpent hele lunsjen.

*Tidene er rutetid, ikke sanntid. Tid på stedene er anslag, ikke målt.*

## S4 — Tretten onsdag (innspilt): bare usikre pakker

**1 pakke funnet, men ingen er bekreftet gjennomførbar ennå**  
Noe i hver pakke er usikkert, for eksempel åpningstid. Se hva som er usikkert før du velger.

*Hva søket har undersøkt:* Vi har undersøkt reisemuligheter fra 26 stoppesteder i nærområdet. 26 kombinasjoner er vurdert i detalj, og 85 er avvist uten full vurdering. Flere kombinasjoner gjenstår (over 26 000). For 20 kombinasjoner manglet vi data (for eksempel lunsjsteder eller avganger). Det betyr ikke at det ikke finnes noe.

*Det som ikke er undersøkt, og hvorfor:*
- Vi undersøker bare de nærmeste retningene. (over 25 000 kombinasjoner)
- Vi undersøker bare de nærmeste stoppestedene i hver retning. (over 1 800 kombinasjoner)
- Vi vurderer bare et begrenset antall kombinasjoner i hver retning. (59 kombinasjoner)

### Eksempelpakke: Tretten stryka verneområde + Pilegrimsleden-Gudbrandsdalsleden — *Kunne ikke vurderes helt*

- Først: Tretten stryka verneområde (utfartsområde, ca. 60 min)
- Så: Pilegrimsleden-Gudbrandsdalsleden (turrute, ca. 60 min)

*Tidslinje:*
- 10:19 Reis: buss 142 fra Tretten til Bådstø, ankomst 10:22.
- 10:22 Gå 5 min (343 m) fra Bådstø til Tretten stryka verneområde.
- 10:27 Opplevelse: Tretten stryka verneområde (ca. 60 min, et anslag).
- 11:27 Vi fant ingen lunsjsteder i nærheten. (ikke bekreftet)

*Nøkkeltall:* Dagen er ikke ferdig planlagt, så vi viser ingen samlet tid.

*Bekreftet:*
- Avganger og ankomst er hentet fra rutedata.

*Usikkert:*
- Vi fant ingen lunsjsteder i nærheten. Du må ordne lunsj selv, eller velge en annen pakke.
- Noen deler av dagen er ikke beregnet. Pakken er ikke fullstendig vurdert.

*Tidene er rutetid, ikke sanntid. Tid på stedene er anslag, ikke målt.*

## S5 — Tretten tirsdag (innspilt): manglende datagrunnlag

**Vi mangler data for å vurdere pakkene**  
Det mangler for eksempel lunsjsteder eller avganger. Det betyr ikke at det ikke finnes noe, bare at vi ikke kan si det.

*Hva søket har undersøkt:* Vi har undersøkt reisemuligheter fra 26 stoppesteder i nærområdet. 26 kombinasjoner er vurdert i detalj, og 85 er avvist uten full vurdering. Flere kombinasjoner gjenstår (over 30 000). For 20 kombinasjoner manglet vi data (for eksempel lunsjsteder eller avganger). Det betyr ikke at det ikke finnes noe.

*Det som ikke er undersøkt, og hvorfor:*
- Vi undersøker bare de nærmeste retningene. (over 28 000 kombinasjoner)
- Vi undersøker bare de nærmeste stoppestedene i hver retning. (over 1 800 kombinasjoner)
- Vi vurderer bare et begrenset antall kombinasjoner i hver retning. (59 kombinasjoner)

### Eksempelpakke: Tretten stryka verneområde + Pilegrimsleden-Gudbrandsdalsleden — *Kunne ikke vurderes helt*

- Først: Tretten stryka verneområde (utfartsområde, ca. 60 min)
- Så: Pilegrimsleden-Gudbrandsdalsleden (turrute, ca. 60 min)

*Tidslinje:*
- 10:19 Reis: buss 142 fra Tretten til Bådstø, ankomst 10:22.
- 10:22 Gå 5 min (343 m) fra Bådstø til Tretten stryka verneområde.
- 10:27 Opplevelse: Tretten stryka verneområde (ca. 60 min, et anslag).
- 11:27 Vi fant ingen lunsjsteder i nærheten. (ikke bekreftet)

*Nøkkeltall:* Dagen er ikke ferdig planlagt, så vi viser ingen samlet tid.

*Bekreftet:*
- Avganger og ankomst er hentet fra rutedata.

*Usikkert:*
- Vi fant ingen lunsjsteder i nærheten. Du må ordne lunsj selv, eller velge en annen pakke.
- Noen deler av dagen er ikke beregnet. Pakken er ikke fullstendig vurdert.

*Tidene er rutetid, ikke sanntid. Tid på stedene er anslag, ikke målt.*

## S6 — API-feil (KONSTRUERT): Entur feiler

**Noe gikk galt med en datakilde**  
Søket er ikke pålitelig akkurat nå. Det betyr ikke at det ikke finnes noe. Prøv igjen.

*Hva søket har undersøkt:* Vi har undersøkt reisemuligheter fra 4 stoppesteder innenfor ca. 5 km. 12 kombinasjoner er vurdert i detalj. Hver kombinasjon i søket er forsøkt vurdert, men ikke alle lot seg vurdere. For 12 kombinasjoner feilet en datakilde. Prøv igjen senere.

### Eksempelpakke: Turrute ved S0 + Turrute ved S1 — *Kunne ikke vurderes helt*

- Først: Turrute ved S0 (regional turrute, ca. 60 min)
- Så: Turrute ved S1 (regional turrute, ca. 60 min)

*Tidslinje:*
- 10:00 Vi fikk ikke avgangsdata her. (ikke bekreftet)

*Nøkkeltall:* Dagen er ikke ferdig planlagt, så vi viser ingen samlet tid.

*Usikkert:*
- Vi fikk ikke avgangsdata for en del av reisen. Reisen er ikke bekreftet. Prøv igjen senere.
- Noen deler av dagen er ikke beregnet. Pakken er ikke fullstendig vurdert.

*Tidene er rutetid, ikke sanntid. Tid på stedene er anslag, ikke målt.*

## S7 — Stoppet av tidsgrensen (innspilt, 45 s): Ranheim onsdag uten gjennomførbare

**3 pakker funnet, men ingen er bekreftet gjennomførbar ennå**  
Noe i hver pakke er usikkert, for eksempel åpningstid. Se hva som er usikkert før du velger.

*Hva søket har undersøkt:* Vi har undersøkt reisemuligheter fra 8 stoppesteder innenfor ca. 8 km. 8 kombinasjoner er vurdert i detalj. Flere kombinasjoner gjenstår (over 51 000). For 3 kombinasjoner manglet vi data (for eksempel lunsjsteder eller avganger). Det betyr ikke at det ikke finnes noe.

*Hvorfor søket stoppet:* Søket ble stoppet av tidsgrensen.

*Det som ikke er undersøkt, og hvorfor:*
- Søket ble stoppet av tidsgrensen. (over 210 kombinasjoner)
- Vi undersøker bare de nærmeste retningene. (over 17 000 kombinasjoner)
- Vi undersøker bare de nærmeste stoppestedene i hver retning. (over 33 000 kombinasjoner)

### Eksempelpakke: Strandsone Hitratangen + Strandsone Rotvollfjæra, lunsj på Pizzabakeren Ranheim — *Kunne ikke vurderes helt*

- Først: Strandsone Hitratangen (utfartsområde, ca. 60 min)
- Så: Strandsone Rotvollfjæra (utfartsområde, ca. 60 min)
- Lunsj: Pizzabakeren Ranheim

*Tidslinje:*
- 10:05 Reis: buss 1 fra Ranheim til Strindfjordvegen, ankomst 10:11.
- 10:11 Gå 12 min (940 m) fra Strindfjordvegen til Strandsone Hitratangen.
- 10:23 Opplevelse: Strandsone Hitratangen (ca. 60 min, et anslag).
- 11:23 Gå 11 min (882 m) fra Strandsone Hitratangen til Pizzabakeren Ranheim.
- 11:34 Lunsj på Pizzabakeren Ranheim (ca. 60 min), åpningstid ukjent.
- 12:34 Gå 4 min (262 m) fra Pizzabakeren Ranheim til Strindfjordvegen.
- 12:40 Vi fant ingen avgang her. (ikke bekreftet)

*Nøkkeltall:* Dagen er ikke ferdig planlagt, så vi viser ingen samlet tid.

*Bekreftet:*
- Avganger og ankomst er hentet fra rutedata.

*Usikkert:*
- Vi fant ingen avgang for en del av reisen. Reisen er ikke bekreftet.
- Vi vet ikke åpningstiden til Pizzabakeren Ranheim. Sjekk at stedet er åpent før du drar.
- Noen deler av dagen er ikke beregnet. Pakken er ikke fullstendig vurdert.

*Tidene er rutetid, ikke sanntid. Tid på stedene er anslag, ikke målt.*

## S8 — Ressursbrudd (KONSTRUERT): tungt forsøk over kallgrensen

**3 gjennomførbare pakker funnet**  
Dette er forslag fra de kombinasjonene vi undersøkte, ikke alle mulige.

*Hva søket har undersøkt:* Vi har undersøkt reisemuligheter fra 6 stoppesteder innenfor ca. 6 km. 3 kombinasjoner er vurdert i detalj. Flere kombinasjoner gjenstår (over 160).

*Hvorfor søket stoppet:* Søket ble stoppet av grensen for hvor mange oppslag vi gjør mot datakildene.

*Det som ikke er undersøkt, og hvorfor:*
- Søket ble stoppet av grensen for hvor mange oppslag vi gjør mot datakildene. (over 160 kombinasjoner)

*Merknader:* Søket brukte 11 oppslag mer enn grensen. Ingen flere kombinasjoner ble startet etter det.

### Eksempelpakke: Turrute ved S0 + Turrute ved S1, lunsj på Kafé Åpen — *Bekreftet gjennomførbar*

- Først: Turrute ved S0 (regional turrute, ca. 60 min)
- Så: Turrute ved S1 (regional turrute, ca. 60 min)
- Lunsj: Kafé Åpen

*Tidslinje:*
- 10:15 Reis: buss 73 fra Teststart til S0, ankomst 10:35.
- 10:35 Gå 4 min (311 m) fra S0 til Turrute ved S0.
- 10:39 Opplevelse: Turrute ved S0 (ca. 60 min, et anslag).
- 11:39 Gå 2 min (98 m) fra Turrute ved S0 til Kafé Åpen.
- 11:41 Lunsj på Kafé Åpen (ca. 60 min), åpent til 22:00.
- 12:41 Gå 5 min (365 m) fra Kafé Åpen til S0.
- 13:00 Videre: buss 73 fra S0 til S1, ankomst 13:20 (ventetid 14 min).
- 13:20 Gå 4 min (311 m) fra S1 til Turrute ved S1.
- 13:24 Opplevelse: Turrute ved S1 (ca. 60 min, et anslag).
- 14:24 Gå 4 min (311 m) fra Turrute ved S1 til S1.
- 14:30 Hjemreise: buss 73 fra S1 til Teststart, ankomst 14:55 (ventetid 2 min).

*Nøkkeltall:* Samlet tid ca. 285 min · 0 bytter · ventetid 16 min · gange 19 min · hjemme 14:55

*Bekreftet:*
- Avganger og ankomst er hentet fra rutedata.
- Kafé Åpen er åpent hele lunsjen.

*Tidene er rutetid, ikke sanntid. Tid på stedene er anslag, ikke målt.*

## S9 — Helligdagsregel i lunsjens åpningstid (innspilt): Ranheim onsdag

**16 gjennomførbare pakker funnet**  
Dette er forslag fra de kombinasjonene vi undersøkte, ikke alle mulige.

*Hva søket har undersøkt:* Vi har undersøkt reisemuligheter fra 32 stoppesteder i nærområdet. 48 kombinasjoner er vurdert i detalj, og 79 er avvist uten full vurdering. Flere kombinasjoner gjenstår (over 51 000). For 16 kombinasjoner manglet vi data (for eksempel lunsjsteder eller avganger). Det betyr ikke at det ikke finnes noe.

*Det som ikke er undersøkt, og hvorfor:*
- Vi undersøker bare de nærmeste retningene. (over 17 000 kombinasjoner)
- Vi undersøker bare de nærmeste stoppestedene i hver retning. (over 33 000 kombinasjoner)
- Vi vurderer bare et begrenset antall kombinasjoner i hver retning. (97 kombinasjoner)

### Eksempelpakke: Strandsone Hitratangen + Pilegrimsleden-Romboleden, lunsj på Café Benoni — *Bekreftet gjennomførbar*

- Først: Strandsone Hitratangen (utfartsområde, ca. 60 min)
- Så: Pilegrimsleden-Romboleden (nasjonal turrute, ca. 60 min)
- Lunsj: Café Benoni

*Tidslinje:*
- 10:05 Reis: buss 1 fra Ranheim til Strindfjordvegen, ankomst 10:11.
- 10:11 Gå 12 min (940 m) fra Strindfjordvegen til Strandsone Hitratangen.
- 10:23 Opplevelse: Strandsone Hitratangen (ca. 60 min, et anslag).
- 11:23 Gå 12 min (940 m) fra Strandsone Hitratangen til Strindfjordvegen.
- 11:41 Videre: buss 20 fra Strindfjordvegen til Leangenbukta, ankomst 11:50 (ventetid 5 min).
- 11:50 Gå 3 min (168 m) fra Leangenbukta til Café Benoni.
- 11:53 Lunsj på Café Benoni (ca. 60 min), åpent til 20:00.
- 12:53 Gå 11 min (852 m) fra Café Benoni til Pilegrimsleden-Romboleden.
- 13:04 Opplevelse: Pilegrimsleden-Romboleden (ca. 60 min, et anslag).
- 14:04 Gå 9 min (738 m) fra Pilegrimsleden-Romboleden til Leangenbukta.
- 14:23 Hjemreise: tog R70 fra Leangenbukta til Ranheim, ankomst 14:37 (ventetid 10 min).

*Nøkkeltall:* Samlet tid ca. 278 min · 0 bytter · ventetid 15 min · gange 47 min · hjemme 14:37

*Bekreftet:*
- Avganger og ankomst er hentet fra rutedata.
- Café Benoni er åpent hele lunsjen.

*Tidene er rutetid, ikke sanntid. Tid på stedene er anslag, ikke målt.*

## S10 — Uttømt (KONSTRUERT, lite rom): alle kombinasjoner brutt

**Vi fant ingen gjennomførbare pakker**  
Vi har undersøkt alle kombinasjonene i søket, og ingen av dem lar seg gjennomføre innenfor rammene dine.

*Hva søket har undersøkt:* Vi har undersøkt reisemuligheter fra 3 stoppesteder innenfor ca. 4 km. 3 kombinasjoner er vurdert i detalj, og 3 er avvist uten full vurdering. Alle kombinasjonene i søket er undersøkt.

### Eksempelpakke: Turrute ved S0 + Turrute ved S1 — *Lar seg ikke gjennomføre*

- Først: Turrute ved S0 (regional turrute, ca. 60 min)
- Så: Turrute ved S1 (regional turrute, ca. 60 min)

*Tidslinje:*
- 10:15 Reis: buss 73 fra Teststart til S0, ankomst 12:12.

*Nøkkeltall:* Dagen er ikke ferdig planlagt, så vi viser ingen samlet tid.

*Bekreftet:*
- Avganger og ankomst er hentet fra rutedata.

*Usikkert:*
- Noen deler av dagen er ikke beregnet. Pakken er ikke fullstendig vurdert.

*Hvorfor den ikke går:*
- Utreisen tar for lang tid (122 min, grensen er 90 min).

*Tidene er rutetid, ikke sanntid. Tid på stedene er anslag, ikke målt.*

## S11 — Ingen funnet i det som ble undersøkt, men søket er ufullstendig (KONSTRUERT): budsjettet kuttet søket

**Vi fant ingen gjennomførbare pakker i områdene og kombinasjonene vi undersøkte**  
Vi har ikke undersøkt alt.

*Hva søket har undersøkt:* Vi har undersøkt reisemuligheter fra 2 stoppesteder innenfor ca. 4 km. 2 kombinasjoner er vurdert i detalj. Flere kombinasjoner gjenstår (28).

*Det som ikke er undersøkt, og hvorfor:*
- Vi vurderer bare et begrenset antall kombinasjoner i hver retning. (28 kombinasjoner)

### Eksempelpakke: Turrute ved S0 + Turrute ved S1 — *Lar seg ikke gjennomføre*

- Først: Turrute ved S0 (regional turrute, ca. 60 min)
- Så: Turrute ved S1 (regional turrute, ca. 60 min)

*Tidslinje:*
- 10:15 Reis: buss 73 fra Teststart til S0, ankomst 12:12.

*Nøkkeltall:* Dagen er ikke ferdig planlagt, så vi viser ingen samlet tid.

*Bekreftet:*
- Avganger og ankomst er hentet fra rutedata.

*Usikkert:*
- Noen deler av dagen er ikke beregnet. Pakken er ikke fullstendig vurdert.

*Hvorfor den ikke går:*
- Utreisen tar for lang tid (122 min, grensen er 90 min).

*Tidene er rutetid, ikke sanntid. Tid på stedene er anslag, ikke målt.*
