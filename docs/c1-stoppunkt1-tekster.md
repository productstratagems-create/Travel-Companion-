# C1 stoppunkt 1 — tekstene brukeren får se (generert fra tekstmodellen)

Generert fra de elleve scenariene (ti fra planen + S11, som dekker den sentrale formuleringen «ingen funnet i det vi undersøkte»). **Innspilt** = ekte CI-opptak (rutetid); **KONSTRUERT** = deterministiske kilder. Ingen DOM; dette er teksten et senere grensesnitt skal formidle. **Ikke brukerevidens:** et språkgrunnlag til vurdering. Pakkene er gruppert i *bekreftet*, *usikre*, *kunne ikke vurderes ferdig* og *går ikke*; bekreftelser gjelder én reiseetappe om gangen. **Siden stoppunkt 2-korrigeringen («Runde 6»)** står søkets status («Søket er ferdig» / «Søket stoppet av …» / «Søket pågår») rett over overskriften, overskriften teller aldri en delmengde uten å si hvilken, og forklaringene er delt etter årsaksklasse: *Datakilde feilet* · *Mangler opplysninger* · *Usikkert* · *Ikke beregnet* · *Hvorfor den ikke går*. Regenerering: `npx vite-node scratchpad/c1-tekster.mjs` (scenarier.js + visningsmodell.js).

## S1 — Ranheim onsdag (innspilt): gjennomførbare funnet, første etter 64 s

*Søket er ferdig*  
**16 gjennomførbare pakker funnet**  
Dette er forslag fra de kombinasjonene vi undersøkte, ikke alle mulige. 48 pakker vurdert: 16 bekreftet gjennomførbare, 7 mulige, men usikre, 16 kunne ikke vurderes ferdig, 9 går ikke. De som ikke ble vurdert ferdig: hva som mangler står under hvert forslag og i oversikten over søket. Det betyr ikke at de ikke går.

*Hva søket har undersøkt:* Vi har undersøkt reisemuligheter fra 21 stoppesteder innenfor ca. 10 km. 48 kombinasjoner er vurdert i detalj, og 6 er avvist uten full vurdering. Flere kombinasjoner gjenstår (over 51 000). For 16 kombinasjoner manglet vi data (for eksempel lunsjsteder eller avganger). Det betyr ikke at det ikke finnes noe.

*Det som ikke er undersøkt, og hvorfor:*
- Vi undersøker bare de nærmeste retningene. (over 17 000 kombinasjoner)
- Vi undersøker bare de nærmeste stoppestedene i hver retning. (over 33 000 kombinasjoner)
- Vi vurderer bare et begrenset antall kombinasjoner i hver retning. (170 kombinasjoner)

*Pakker:* Bekreftet gjennomførbare (16) · Mulige, men usikre (7) · Kunne ikke vurderes ferdig (16) · Går ikke (9)

### Bekreftet gjennomførbare (16) — eksempel: Strandsone Hitratangen + Pilegrimsleden-Romboleden, lunsj på Café Benoni — *Bekreftet gjennomførbar*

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
- Utreisen fra Ranheim til Strindfjordvegen er beregnet med rutedata.
- Reisen videre fra Strindfjordvegen til Leangenbukta er beregnet med rutedata.
- Hjemreisen fra Leangenbukta til Ranheim er beregnet med rutedata.
- Café Benoni er åpent hele lunsjen.

*Tidene er rutetid, ikke sanntid. Tid på stedene er anslag, ikke målt.*

### Mulige, men usikre (7) — eksempel: Ranheimsrunden + Strandsone Rotvollfjæra, lunsj på Pizzabakeren Ranheim — *Mulig, men noe er usikkert*

- Først: Ranheimsrunden (turrute, ca. 60 min)
- Så: Strandsone Rotvollfjæra (utfartsområde, ca. 60 min)
- Lunsj: Pizzabakeren Ranheim

*Tidslinje:*
- 10:05 Reis: buss 1 fra Ranheim til Skovgård, ankomst 10:11.
- 10:11 Gå 3 min (228 m) fra Skovgård til Ranheimsrunden.
- 10:14 Opplevelse: Ranheimsrunden (ca. 60 min, et anslag).
- 11:14 Gå 8 min (662 m) fra Ranheimsrunden til Pizzabakeren Ranheim.
- 11:22 Lunsj på Pizzabakeren Ranheim (ca. 60 min), åpningstid ukjent.
- 12:22 Gå 11 min (868 m) fra Pizzabakeren Ranheim til Skovgård.
- 12:41 Videre: buss 14, bytte til buss 20 fra Skovgård til Nedre Charlottenlund, ankomst 12:52 (ventetid 8 min) – 1 bytte.
- 12:52 Gå 10 min (774 m) fra Nedre Charlottenlund til Strandsone Rotvollfjæra.
- 13:02 Opplevelse: Strandsone Rotvollfjæra (ca. 60 min, et anslag).
- 14:02 Gå 10 min (774 m) fra Strandsone Rotvollfjæra til Nedre Charlottenlund.
- 14:22 Hjemreise: buss 1 fra Nedre Charlottenlund til Ranheim, ankomst 14:30 (ventetid 10 min).

*Nøkkeltall:* Samlet tid ca. 270 min · 1 bytte · ventetid 18 min · gange 42 min · hjemme 14:30

*Bekreftet:*
- Utreisen fra Ranheim til Skovgård er beregnet med rutedata.
- Reisen videre fra Skovgård til Nedre Charlottenlund er beregnet med rutedata.
- Hjemreisen fra Nedre Charlottenlund til Ranheim er beregnet med rutedata.

*Usikkert:*
- Vi vet ikke åpningstiden til Pizzabakeren Ranheim. Sjekk at stedet er åpent før du drar.

*Tidene er rutetid, ikke sanntid. Tid på stedene er anslag, ikke målt.*

### Kunne ikke vurderes ferdig (16) — eksempel: Strandsone Væresholmen + Strindamarka - Mellomsone — *Kunne ikke vurderes helt*

- Først: Strandsone Væresholmen (utfartsområde, ca. 60 min)
- Så: Strindamarka - Mellomsone (utfartsområde, ca. 60 min)

*Tidslinje:*
- 10:31 Reis: buss 44 fra Ranheim til Være, ankomst 10:38.
- 10:38 Gå 9 min (719 m) fra Være til Strandsone Væresholmen.
- 10:47 Opplevelse: Strandsone Væresholmen (ca. 60 min, et anslag).
- 11:47 Vi fant ingen lunsjsteder i nærheten. (ikke bekreftet)

*Nøkkeltall:* Dagen er ikke ferdig planlagt, så vi viser ingen samlet tid.

*Bekreftet:*
- Utreisen fra Ranheim til Være er beregnet med rutedata.

*Mangler opplysninger:*
- Vi fant ingen lunsjsteder i nærheten. Du må ordne lunsj selv, eller velge en annen pakke.

*Ikke beregnet:* lunsjen, gangen mellom stedene, reisen videre, den andre opplevelsen og hjemreisen.

*Tidene er rutetid, ikke sanntid. Tid på stedene er anslag, ikke målt.*

### Går ikke (9) — eksempel: Pilegrimsleden Østerdalsleden + Kystruta, lunsj på Bartepizza Sorgenfri — *Lar seg ikke gjennomføre*

- Først: Pilegrimsleden Østerdalsleden (turrute, ca. 60 min)
- Så: Kystruta (turrute, ca. 60 min)
- Lunsj: Bartepizza Sorgenfri

*Tidslinje:*
- 10:05 Reis: buss 1 fra Ranheim til Bratsbergvegen, ankomst 10:35.
- 10:35 Gå 11 min (858 m) fra Bratsbergvegen til Pilegrimsleden Østerdalsleden.
- 10:46 Opplevelse: Pilegrimsleden Østerdalsleden (ca. 60 min, et anslag).
- 11:46 Gå 14 min (1097 m) fra Pilegrimsleden Østerdalsleden til Bartepizza Sorgenfri.
- 12:00 Lunsj på Bartepizza Sorgenfri (ca. 60 min), åpent til 22:00.
- 13:00 Gå 3 min (239 m) fra Bartepizza Sorgenfri til Bratsbergvegen.
- 13:05 Videre: buss 1 fra Bratsbergvegen til Sluppen, ankomst 13:06 (ventetid 2 min).
- 13:06 Gå 20 min (1653 m) fra Sluppen til Kystruta.

*Nøkkeltall:* Dagen er ikke ferdig planlagt, så vi viser ingen samlet tid.

*Bekreftet:*
- Utreisen fra Ranheim til Bratsbergvegen er beregnet med rutedata.
- Reisen videre fra Bratsbergvegen til Sluppen er beregnet med rutedata.
- Bartepizza Sorgenfri er åpent hele lunsjen.

*Ikke beregnet:* den andre opplevelsen, gangen mellom stedene og hjemreisen.

*Hvorfor den ikke går:*
- Det blir for lang gange mellom stedene.

Pakken går ikke på grunn av dette. Resten av dagen er derfor ikke beregnet.

*Tidene er rutetid, ikke sanntid. Tid på stedene er anslag, ikke målt.*

## S2 — Mortensrud tirsdag (innspilt): gjennomførbar tidlig

*Søket er ferdig*  
**7 gjennomførbare pakker funnet**  
Dette er forslag fra de kombinasjonene vi undersøkte, ikke alle mulige. 48 pakker vurdert: 7 bekreftet gjennomførbare, 24 mulige, men usikre, 12 kunne ikke vurderes ferdig, 5 går ikke. De som ikke ble vurdert ferdig: hva som mangler står under hvert forslag og i oversikten over søket. Det betyr ikke at de ikke går.

*Hva søket har undersøkt:* Vi har undersøkt reisemuligheter fra 22 stoppesteder innenfor ca. 11 km. 48 kombinasjoner er vurdert i detalj, og 9 er avvist uten full vurdering. Flere kombinasjoner gjenstår (over 210 000). For 12 kombinasjoner manglet vi data (for eksempel lunsjsteder eller avganger). Det betyr ikke at det ikke finnes noe.

*Det som ikke er undersøkt, og hvorfor:*
- Vi undersøker bare de nærmeste retningene. (over 33 000 kombinasjoner)
- Vi undersøker bare de nærmeste stoppestedene i hver retning. (over 180 000 kombinasjoner)
- Vi vurderer bare et begrenset antall kombinasjoner i hver retning. (over 160 kombinasjoner)

*Pakker:* Bekreftet gjennomførbare (7) · Mulige, men usikre (24) · Kunne ikke vurderes ferdig (12) · Går ikke (5)

### Bekreftet gjennomførbare (7) — eksempel: Flyktningeruta + Skårer gård, lunsj på Smakshuset — *Bekreftet gjennomførbar*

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
- Utreisen fra Mortensrud til Welding Olsens vei er beregnet med rutedata.
- Reisen videre fra Welding Olsens vei til Glenneveien er beregnet med rutedata.
- Hjemreisen fra Glenneveien til Mortensrud er beregnet med rutedata.
- Smakshuset er åpent hele lunsjen.

*Tidene er rutetid, ikke sanntid. Tid på stedene er anslag, ikke målt.*

### Mulige, men usikre (24) — eksempel: Grønnkorridor Bjørndal gård + Gjersrudleiken og Trollvann, lunsj på Grytelokket — *Mulig, men noe er usikkert*

- Først: Grønnkorridor Bjørndal gård (utfartsområde, ca. 60 min)
- Så: Gjersrudleiken og Trollvann (utfartsområde, ca. 60 min)
- Lunsj: Grytelokket

*Tidslinje:*
- 10:08 Reis: buss 72 fra Mortensrud til Klemetsrud skole, ankomst 10:21.
- 10:21 Gå 9 min (744 m) fra Klemetsrud skole til Grønnkorridor Bjørndal gård.
- 10:30 Opplevelse: Grønnkorridor Bjørndal gård (ca. 60 min, et anslag).
- 11:30 Gå 9 min (741 m) fra Grønnkorridor Bjørndal gård til Grytelokket.
- 11:39 Lunsj på Grytelokket (ca. 60 min), åpningstid ukjent.
- 12:39 Gå 3 min (180 m) fra Grytelokket til Klemetsrud skole.
- 12:47 Videre: buss 550 fra Klemetsrud skole til Maurtuveien, ankomst 12:47 (ventetid 5 min).
- 12:47 Gå 9 min (693 m) fra Maurtuveien til Gjersrudleiken og Trollvann.
- 12:56 Opplevelse: Gjersrudleiken og Trollvann (ca. 60 min, et anslag).
- 13:56 Gå 9 min (693 m) fra Gjersrudleiken og Trollvann til Maurtuveien.
- 14:22 Hjemreise: buss 71 fra Maurtuveien til Mortensrud, ankomst 14:28 (ventetid 17 min).

*Nøkkeltall:* Samlet tid ca. 262 min · 0 bytter · ventetid 22 min · gange 39 min · hjemme 14:28

*Bekreftet:*
- Utreisen fra Mortensrud til Klemetsrud skole er beregnet med rutedata.
- Reisen videre fra Klemetsrud skole til Maurtuveien er beregnet med rutedata.
- Hjemreisen fra Maurtuveien til Mortensrud er beregnet med rutedata.

*Usikkert:*
- Vi vet ikke åpningstiden til Grytelokket. Sjekk at stedet er åpent før du drar.

*Tidene er rutetid, ikke sanntid. Tid på stedene er anslag, ikke målt.*

### Kunne ikke vurderes ferdig (12) — eksempel: Sæterstranden + Paddehavet — *Kunne ikke vurderes helt*

- Først: Sæterstranden (utfartsområde, ca. 60 min)
- Så: Paddehavet (utfartsområde, ca. 60 min)

*Tidslinje:*
- 10:14 Reis: buss 73, bytte til buss 81 fra Mortensrud til Vølund, ankomst 10:34 – 1 bytte.
- 10:34 Gå 1 min (65 m) fra Vølund til Sæterstranden.
- 10:35 Opplevelse: Sæterstranden (ca. 60 min, et anslag).
- 11:35 Vi fant ingen lunsjsteder i nærheten. (ikke bekreftet)

*Nøkkeltall:* Dagen er ikke ferdig planlagt, så vi viser ingen samlet tid.

*Bekreftet:*
- Utreisen fra Mortensrud til Vølund er beregnet med rutedata.

*Mangler opplysninger:*
- Vi fant ingen lunsjsteder i nærheten. Du må ordne lunsj selv, eller velge en annen pakke.

*Ikke beregnet:* lunsjen, gangen mellom stedene, reisen videre, den andre opplevelsen og hjemreisen.

*Tidene er rutetid, ikke sanntid. Tid på stedene er anslag, ikke målt.*

### Går ikke (5) — eksempel: Flyktningeruta + Ellingsrudelva-langs, lunsj på Sanremo Restaurant & Pizzeria — *Lar seg ikke gjennomføre*

- Først: Flyktningeruta (nasjonal turrute, ca. 60 min)
- Så: Ellingsrudelva-langs (turrute, ca. 60 min)
- Lunsj: Sanremo Restaurant & Pizzeria

*Tidslinje:*
- 10:03 Reis: T-bane 3, bytte til buss 79 fra Mortensrud til Welding Olsens vei, ankomst 10:13 – 1 bytte.
- 10:13 Gå 11 min (840 m) fra Welding Olsens vei til Flyktningeruta.
- 10:24 Opplevelse: Flyktningeruta (ca. 60 min, et anslag).
- 11:24 Gå 8 min (618 m) fra Flyktningeruta til Sanremo Restaurant & Pizzeria.
- 11:32 Lunsj på Sanremo Restaurant & Pizzeria (ca. 60 min), åpent til 21:00.
- 12:32 Gå 11 min (852 m) fra Sanremo Restaurant & Pizzeria til Welding Olsens vei.
- 12:45 Videre: buss 79, bytte til buss 110 fra Welding Olsens vei til Rasta senter, ankomst 13:20 (ventetid 2 min) – 1 bytte.
- 13:20 Gå 16 min (1253 m) fra Rasta senter til Ellingsrudelva-langs.

*Nøkkeltall:* Dagen er ikke ferdig planlagt, så vi viser ingen samlet tid.

*Bekreftet:*
- Utreisen fra Mortensrud til Welding Olsens vei er beregnet med rutedata.
- Reisen videre fra Welding Olsens vei til Rasta senter er beregnet med rutedata.
- Sanremo Restaurant & Pizzeria er åpent hele lunsjen.

*Ikke beregnet:* den andre opplevelsen, gangen mellom stedene og hjemreisen.

*Hvorfor den ikke går:*
- Det blir for lang gange mellom stedene.

Pakken går ikke på grunn av dette. Resten av dagen er derfor ikke beregnet.

*Tidene er rutetid, ikke sanntid. Tid på stedene er anslag, ikke målt.*

## S3 — Mortensrud lørdag (innspilt): første gjennomførbare først etter 89 s

*Søket er ferdig*  
**2 gjennomførbare pakker funnet**  
Dette er forslag fra de kombinasjonene vi undersøkte, ikke alle mulige. 48 pakker vurdert: 2 bekreftet gjennomførbare, 33 mulige, men usikre, 13 kunne ikke vurderes ferdig, 0 går ikke. De som ikke ble vurdert ferdig: hva som mangler står under hvert forslag og i oversikten over søket. Det betyr ikke at de ikke går.

*Hva søket har undersøkt:* Vi har undersøkt reisemuligheter fra 21 stoppesteder innenfor ca. 6 km. 48 kombinasjoner er vurdert i detalj, og 6 er avvist uten full vurdering. Flere kombinasjoner gjenstår (over 190 000). For 13 kombinasjoner manglet vi data (for eksempel lunsjsteder eller avganger). Det betyr ikke at det ikke finnes noe.

*Det som ikke er undersøkt, og hvorfor:*
- Vi undersøker bare de nærmeste retningene. (over 51 000 kombinasjoner)
- Vi undersøker bare de nærmeste stoppestedene i hver retning. (over 140 000 kombinasjoner)
- Vi vurderer bare et begrenset antall kombinasjoner i hver retning. (170 kombinasjoner)

*Pakker:* Bekreftet gjennomførbare (2) · Mulige, men usikre (33) · Kunne ikke vurderes ferdig (13) · Går ikke (0)

### Bekreftet gjennomførbare (2) — eksempel: Grønliåsen + Kolbotnvannet, lunsj på Kolbotn Sushi & Wok Express — *Bekreftet gjennomførbar*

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
- Utreisen fra Mortensrud til Høyås er beregnet med rutedata.
- Reisen videre fra Høyås til Kolbotn stasjon er beregnet med rutedata.
- Hjemreisen fra Kolbotn stasjon til Mortensrud er beregnet med rutedata.
- Kolbotn Sushi & Wok Express er åpent hele lunsjen.

*Tidene er rutetid, ikke sanntid. Tid på stedene er anslag, ikke målt.*

### Mulige, men usikre (33) — eksempel: Grønnkorridor Bjørndal gård + Gjersrudleiken og Trollvann, lunsj på Grytelokket — *Mulig, men noe er usikkert*

- Først: Grønnkorridor Bjørndal gård (utfartsområde, ca. 60 min)
- Så: Gjersrudleiken og Trollvann (utfartsområde, ca. 60 min)
- Lunsj: Grytelokket

*Tidslinje:*
- 10:16 Reis: buss 71 fra Mortensrud til Klemetsrud skole, ankomst 10:29.
- 10:29 Gå 9 min (744 m) fra Klemetsrud skole til Grønnkorridor Bjørndal gård.
- 10:38 Opplevelse: Grønnkorridor Bjørndal gård (ca. 60 min, et anslag).
- 11:38 Gå 9 min (741 m) fra Grønnkorridor Bjørndal gård til Grytelokket.
- 11:47 Lunsj på Grytelokket (ca. 60 min), åpningstid ukjent.
- 12:47 Gå 3 min (180 m) fra Grytelokket til Klemetsrud skole.
- 13:17 Videre: buss 515 fra Klemetsrud skole til Maurtuveien, ankomst 13:17 (ventetid 27 min).
- 13:17 Gå 9 min (693 m) fra Maurtuveien til Gjersrudleiken og Trollvann.
- 13:26 Opplevelse: Gjersrudleiken og Trollvann (ca. 60 min, et anslag).
- 14:26 Gå 9 min (693 m) fra Gjersrudleiken og Trollvann til Maurtuveien.
- 14:52 Hjemreise: buss 71 fra Maurtuveien til Mortensrud, ankomst 14:58 (ventetid 17 min).

*Nøkkeltall:* Samlet tid ca. 284 min · 0 bytter · ventetid 44 min · gange 39 min · hjemme 14:58

*Bekreftet:*
- Utreisen fra Mortensrud til Klemetsrud skole er beregnet med rutedata.
- Reisen videre fra Klemetsrud skole til Maurtuveien er beregnet med rutedata.
- Hjemreisen fra Maurtuveien til Mortensrud er beregnet med rutedata.

*Usikkert:*
- Vi vet ikke åpningstiden til Grytelokket. Sjekk at stedet er åpent før du drar.

*Tidene er rutetid, ikke sanntid. Tid på stedene er anslag, ikke målt.*

### Kunne ikke vurderes ferdig (13) — eksempel: Sæterstranden + Paddehavet — *Kunne ikke vurderes helt*

- Først: Sæterstranden (utfartsområde, ca. 60 min)
- Så: Paddehavet (utfartsområde, ca. 60 min)

*Tidslinje:*
- 10:14 Reis: buss 73, bytte til buss 81 fra Mortensrud til Vølund, ankomst 10:34 – 1 bytte.
- 10:34 Gå 1 min (65 m) fra Vølund til Sæterstranden.
- 10:35 Opplevelse: Sæterstranden (ca. 60 min, et anslag).
- 11:35 Vi fant ingen lunsjsteder i nærheten. (ikke bekreftet)

*Nøkkeltall:* Dagen er ikke ferdig planlagt, så vi viser ingen samlet tid.

*Bekreftet:*
- Utreisen fra Mortensrud til Vølund er beregnet med rutedata.

*Mangler opplysninger:*
- Vi fant ingen lunsjsteder i nærheten. Du må ordne lunsj selv, eller velge en annen pakke.

*Ikke beregnet:* lunsjen, gangen mellom stedene, reisen videre, den andre opplevelsen og hjemreisen.

*Tidene er rutetid, ikke sanntid. Tid på stedene er anslag, ikke målt.*

## S4 — Tretten onsdag (innspilt): bare usikre pakker

*Søket er ferdig*  
**Ingen er bekreftet gjennomførbar**  
26 pakker vurdert: 0 bekreftet gjennomførbare, 1 mulige, men usikre, 20 kunne ikke vurderes ferdig, 5 går ikke. Se hva som er usikkert eller mangler under hver pakke før du velger. De som ikke ble vurdert ferdig: hva som mangler står under hvert forslag og i oversikten over søket. Det betyr ikke at de ikke går.

*Hva søket har undersøkt:* Vi har undersøkt reisemuligheter fra 26 stoppesteder i nærområdet. 26 kombinasjoner er vurdert i detalj, og 85 er avvist uten full vurdering. Flere kombinasjoner gjenstår (over 26 000). For 20 kombinasjoner manglet vi data (for eksempel lunsjsteder eller avganger). Det betyr ikke at det ikke finnes noe.

*Det som ikke er undersøkt, og hvorfor:*
- Vi undersøker bare de nærmeste retningene. (over 25 000 kombinasjoner)
- Vi undersøker bare de nærmeste stoppestedene i hver retning. (over 1 800 kombinasjoner)
- Vi vurderer bare et begrenset antall kombinasjoner i hver retning. (59 kombinasjoner)

*Pakker:* Bekreftet gjennomførbare (0) · Mulige, men usikre (1) · Kunne ikke vurderes ferdig (20) · Går ikke (5)

### Mulige, men usikre (1) — eksempel: Killgardsrunden med avstikker til Vardberget + Lågen, lunsj på A Bite Of Norway Kvitfjelltunet AS — *Mulig, men noe er usikkert*

- Først: Killgardsrunden med avstikker til Vardberget (turrute, ca. 60 min)
- Så: Lågen (utfartsområde, ca. 60 min)
- Lunsj: A Bite Of Norway Kvitfjelltunet AS

*Tidslinje:*
- 10:19 Reis: buss 142 fra Tretten til Stasjonsvegen Fåvang, ankomst 10:37.
- 10:37 Gå 2 min (100 m) fra Stasjonsvegen Fåvang til Killgardsrunden med avstikker til Vardberget.
- 10:39 Opplevelse: Killgardsrunden med avstikker til Vardberget (ca. 60 min, et anslag).
- 11:39 Gå 6 min (432 m) fra Killgardsrunden med avstikker til Vardberget til A Bite Of Norway Kvitfjelltunet AS.
- 11:45 Lunsj på A Bite Of Norway Kvitfjelltunet AS (ca. 60 min), åpningstid ukjent.
- 12:45 Gå 4 min (333 m) fra A Bite Of Norway Kvitfjelltunet AS til Stasjonsvegen Fåvang.
- 13:16 Videre: buss 142 fra Stasjonsvegen Fåvang til Sandviksberget, ankomst 13:29 (ventetid 27 min).
- 13:29 Gå 1 min (83 m) fra Sandviksberget til Lågen.
- 13:30 Opplevelse: Lågen (ca. 60 min, et anslag).
- 14:30 Gå 1 min (83 m) fra Lågen til Sandviksberget.
- 15:16 Hjemreise: buss 543 fra Sandviksberget til Tretten, ankomst 15:26 (ventetid 45 min).

*Nøkkeltall:* Samlet tid ca. 310 min · 0 bytter · ventetid 72 min · gange 14 min · hjemme 15:26

*Bekreftet:*
- Utreisen fra Tretten til Stasjonsvegen Fåvang er beregnet med rutedata.
- Reisen videre fra Stasjonsvegen Fåvang til Sandviksberget er beregnet med rutedata.
- Hjemreisen fra Sandviksberget til Tretten er beregnet med rutedata.

*Usikkert:*
- Åpningstiden til A Bite Of Norway Kvitfjelltunet AS har en regel vi ikke kan tolke (den gjelder helligdager). Sjekk åpningstiden før du drar, særlig hvis dagen kan være en helligdag.

*Tidene er rutetid, ikke sanntid. Tid på stedene er anslag, ikke målt.*

### Kunne ikke vurderes ferdig (20) — eksempel: Tretten stryka verneområde + Pilegrimsleden-Gudbrandsdalsleden — *Kunne ikke vurderes helt*

- Først: Tretten stryka verneområde (utfartsområde, ca. 60 min)
- Så: Pilegrimsleden-Gudbrandsdalsleden (turrute, ca. 60 min)

*Tidslinje:*
- 10:19 Reis: buss 142 fra Tretten til Bådstø, ankomst 10:22.
- 10:22 Gå 5 min (343 m) fra Bådstø til Tretten stryka verneområde.
- 10:27 Opplevelse: Tretten stryka verneområde (ca. 60 min, et anslag).
- 11:27 Vi fant ingen lunsjsteder i nærheten. (ikke bekreftet)

*Nøkkeltall:* Dagen er ikke ferdig planlagt, så vi viser ingen samlet tid.

*Bekreftet:*
- Utreisen fra Tretten til Bådstø er beregnet med rutedata.

*Mangler opplysninger:*
- Vi fant ingen lunsjsteder i nærheten. Du må ordne lunsj selv, eller velge en annen pakke.

*Ikke beregnet:* lunsjen, gangen mellom stedene, reisen videre, den andre opplevelsen og hjemreisen.

*Tidene er rutetid, ikke sanntid. Tid på stedene er anslag, ikke målt.*

### Går ikke (5) — eksempel: Pilegrimsleden-Gudbrandsdalsleden + Tretten stryka verneområde — *Lar seg ikke gjennomføre*

- Først: Pilegrimsleden-Gudbrandsdalsleden (turrute, ca. 60 min)
- Så: Tretten stryka verneområde (utfartsområde, ca. 60 min)

*Tidslinje:*
- 10:19 Reis: buss 142 fra Tretten til Brattråket, ankomst 10:53.
- 10:53 Gå 23 min (1888 m) fra Brattråket til Pilegrimsleden-Gudbrandsdalsleden.

*Nøkkeltall:* Dagen er ikke ferdig planlagt, så vi viser ingen samlet tid.

*Bekreftet:*
- Utreisen fra Tretten til Brattråket er beregnet med rutedata.

*Ikke beregnet:* den første opplevelsen, gangen mellom stedene, lunsjen, reisen videre, den andre opplevelsen og hjemreisen.

*Hvorfor den ikke går:*
- Det blir for lang gange mellom stedene.

Pakken går ikke på grunn av dette. Resten av dagen er derfor ikke beregnet.

*Tidene er rutetid, ikke sanntid. Tid på stedene er anslag, ikke målt.*

## S5 — Tretten tirsdag (innspilt): manglende datagrunnlag

*Søket er ferdig*  
**Vi mangler data for å vurdere pakkene**  
Det mangler for eksempel lunsjsteder eller avganger. Det betyr ikke at det ikke finnes noe, bare at vi ikke kan si det.

*Hva søket har undersøkt:* Vi har undersøkt reisemuligheter fra 26 stoppesteder i nærområdet. 26 kombinasjoner er vurdert i detalj, og 85 er avvist uten full vurdering. Flere kombinasjoner gjenstår (over 30 000). For 20 kombinasjoner manglet vi data (for eksempel lunsjsteder eller avganger). Det betyr ikke at det ikke finnes noe.

*Det som ikke er undersøkt, og hvorfor:*
- Vi undersøker bare de nærmeste retningene. (over 28 000 kombinasjoner)
- Vi undersøker bare de nærmeste stoppestedene i hver retning. (over 1 800 kombinasjoner)
- Vi vurderer bare et begrenset antall kombinasjoner i hver retning. (59 kombinasjoner)

*Pakker:* Bekreftet gjennomførbare (0) · Mulige, men usikre (0) · Kunne ikke vurderes ferdig (20) · Går ikke (6)

### Kunne ikke vurderes ferdig (20) — eksempel: Tretten stryka verneområde + Pilegrimsleden-Gudbrandsdalsleden — *Kunne ikke vurderes helt*

- Først: Tretten stryka verneområde (utfartsområde, ca. 60 min)
- Så: Pilegrimsleden-Gudbrandsdalsleden (turrute, ca. 60 min)

*Tidslinje:*
- 10:19 Reis: buss 142 fra Tretten til Bådstø, ankomst 10:22.
- 10:22 Gå 5 min (343 m) fra Bådstø til Tretten stryka verneområde.
- 10:27 Opplevelse: Tretten stryka verneområde (ca. 60 min, et anslag).
- 11:27 Vi fant ingen lunsjsteder i nærheten. (ikke bekreftet)

*Nøkkeltall:* Dagen er ikke ferdig planlagt, så vi viser ingen samlet tid.

*Bekreftet:*
- Utreisen fra Tretten til Bådstø er beregnet med rutedata.

*Mangler opplysninger:*
- Vi fant ingen lunsjsteder i nærheten. Du må ordne lunsj selv, eller velge en annen pakke.

*Ikke beregnet:* lunsjen, gangen mellom stedene, reisen videre, den andre opplevelsen og hjemreisen.

*Tidene er rutetid, ikke sanntid. Tid på stedene er anslag, ikke målt.*

### Går ikke (6) — eksempel: Pilegrimsleden-Gudbrandsdalsleden + Tretten stryka verneområde — *Lar seg ikke gjennomføre*

- Først: Pilegrimsleden-Gudbrandsdalsleden (turrute, ca. 60 min)
- Så: Tretten stryka verneområde (utfartsområde, ca. 60 min)

*Tidslinje:*
- 10:19 Reis: buss 142 fra Tretten til Brattråket, ankomst 10:53.
- 10:53 Gå 23 min (1888 m) fra Brattråket til Pilegrimsleden-Gudbrandsdalsleden.

*Nøkkeltall:* Dagen er ikke ferdig planlagt, så vi viser ingen samlet tid.

*Bekreftet:*
- Utreisen fra Tretten til Brattråket er beregnet med rutedata.

*Ikke beregnet:* den første opplevelsen, gangen mellom stedene, lunsjen, reisen videre, den andre opplevelsen og hjemreisen.

*Hvorfor den ikke går:*
- Det blir for lang gange mellom stedene.

Pakken går ikke på grunn av dette. Resten av dagen er derfor ikke beregnet.

*Tidene er rutetid, ikke sanntid. Tid på stedene er anslag, ikke målt.*

## S6 — API-feil (KONSTRUERT): Entur feiler

*Søket er ferdig*  
**Noe gikk galt med en datakilde**  
Søket er ikke pålitelig akkurat nå. Det betyr ikke at det ikke finnes noe. Prøv igjen.

*Hva søket har undersøkt:* Vi har undersøkt reisemuligheter fra 4 stoppesteder innenfor ca. 5 km. 12 kombinasjoner er vurdert i detalj. Hver kombinasjon i søket er forsøkt vurdert, men ikke alle lot seg vurdere. For 12 kombinasjoner feilet en datakilde. Prøv igjen senere.

*Pakker:* Bekreftet gjennomførbare (0) · Mulige, men usikre (0) · Kunne ikke vurderes ferdig (12) · Går ikke (0)

### Kunne ikke vurderes ferdig (12) — eksempel: Turrute ved S0 + Turrute ved S1 — *Kunne ikke vurderes helt*

- Først: Turrute ved S0 (regional turrute, ca. 60 min)
- Så: Turrute ved S1 (regional turrute, ca. 60 min)

*Tidslinje:*
- 10:00 Vi fikk ikke avgangsdata her. (ikke bekreftet)

*Nøkkeltall:* Dagen er ikke ferdig planlagt, så vi viser ingen samlet tid.

*Datakilde feilet:*
- Vi fikk ikke avgangsdata for en del av reisen. Reisen er ikke bekreftet. Prøv igjen senere.

*Ikke beregnet:* utreisen, gangen mellom stedene, den første opplevelsen, lunsjen, reisen videre, den andre opplevelsen og hjemreisen.

*Tidene er rutetid, ikke sanntid. Tid på stedene er anslag, ikke målt.*

## S7 — Stoppet av tidsgrensen (innspilt, 45 s): Ranheim onsdag uten gjennomførbare

*Søket stoppet av tidsgrensen*  
**Ingen er bekreftet gjennomførbar**  
8 pakker vurdert: 0 bekreftet gjennomførbare, 3 mulige, men usikre, 3 kunne ikke vurderes ferdig, 2 går ikke. Se hva som er usikkert eller mangler under hver pakke før du velger. De som ikke ble vurdert ferdig: hva som mangler står under hvert forslag og i oversikten over søket. Det betyr ikke at de ikke går.

*Hva søket har undersøkt:* Vi har undersøkt reisemuligheter fra 8 stoppesteder innenfor ca. 8 km. 8 kombinasjoner er vurdert i detalj. Flere kombinasjoner gjenstår (over 51 000). For 3 kombinasjoner manglet vi data (for eksempel lunsjsteder eller avganger). Det betyr ikke at det ikke finnes noe.

*Hvorfor søket stoppet:* Søket ble stoppet av tidsgrensen.

*Det som ikke er undersøkt, og hvorfor:*
- Søket ble stoppet av tidsgrensen. (over 210 kombinasjoner)
- Vi undersøker bare de nærmeste retningene. (over 17 000 kombinasjoner)
- Vi undersøker bare de nærmeste stoppestedene i hver retning. (over 33 000 kombinasjoner)

*Pakker:* Bekreftet gjennomførbare (0) · Mulige, men usikre (3) · Kunne ikke vurderes ferdig (3) · Går ikke (2)

### Mulige, men usikre (3) — eksempel: Ranheimsrunden + Strandsone Rotvollfjæra, lunsj på Pizzabakeren Ranheim — *Mulig, men noe er usikkert*

- Først: Ranheimsrunden (turrute, ca. 60 min)
- Så: Strandsone Rotvollfjæra (utfartsområde, ca. 60 min)
- Lunsj: Pizzabakeren Ranheim

*Tidslinje:*
- 10:05 Reis: buss 1 fra Ranheim til Skovgård, ankomst 10:11.
- 10:11 Gå 3 min (228 m) fra Skovgård til Ranheimsrunden.
- 10:14 Opplevelse: Ranheimsrunden (ca. 60 min, et anslag).
- 11:14 Gå 8 min (662 m) fra Ranheimsrunden til Pizzabakeren Ranheim.
- 11:22 Lunsj på Pizzabakeren Ranheim (ca. 60 min), åpningstid ukjent.
- 12:22 Gå 11 min (868 m) fra Pizzabakeren Ranheim til Skovgård.
- 12:41 Videre: buss 14, bytte til buss 20 fra Skovgård til Nedre Charlottenlund, ankomst 12:52 (ventetid 8 min) – 1 bytte.
- 12:52 Gå 10 min (774 m) fra Nedre Charlottenlund til Strandsone Rotvollfjæra.
- 13:02 Opplevelse: Strandsone Rotvollfjæra (ca. 60 min, et anslag).
- 14:02 Gå 10 min (774 m) fra Strandsone Rotvollfjæra til Nedre Charlottenlund.
- 14:22 Hjemreise: buss 1 fra Nedre Charlottenlund til Ranheim, ankomst 14:30 (ventetid 10 min).

*Nøkkeltall:* Samlet tid ca. 270 min · 1 bytte · ventetid 18 min · gange 42 min · hjemme 14:30

*Bekreftet:*
- Utreisen fra Ranheim til Skovgård er beregnet med rutedata.
- Reisen videre fra Skovgård til Nedre Charlottenlund er beregnet med rutedata.
- Hjemreisen fra Nedre Charlottenlund til Ranheim er beregnet med rutedata.

*Usikkert:*
- Vi vet ikke åpningstiden til Pizzabakeren Ranheim. Sjekk at stedet er åpent før du drar.

*Tidene er rutetid, ikke sanntid. Tid på stedene er anslag, ikke målt.*

### Kunne ikke vurderes ferdig (3) — eksempel: Strandsone Hitratangen + Strandsone Rotvollfjæra, lunsj på Pizzabakeren Ranheim — *Kunne ikke vurderes helt*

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
- Utreisen fra Ranheim til Strindfjordvegen er beregnet med rutedata.

*Usikkert:*
- Vi vet ikke åpningstiden til Pizzabakeren Ranheim. Sjekk at stedet er åpent før du drar.

*Mangler opplysninger:*
- Vi fant ingen avgang for en del av reisen. Reisen er ikke bekreftet.

*Ikke beregnet:* reisen videre, gangen mellom stedene, den andre opplevelsen og hjemreisen.

*Tidene er rutetid, ikke sanntid. Tid på stedene er anslag, ikke målt.*

### Går ikke (2) — eksempel: Pilegrimsleden Østerdalsleden + Kystruta, lunsj på Bartepizza Sorgenfri — *Lar seg ikke gjennomføre*

- Først: Pilegrimsleden Østerdalsleden (turrute, ca. 60 min)
- Så: Kystruta (turrute, ca. 60 min)
- Lunsj: Bartepizza Sorgenfri

*Tidslinje:*
- 10:05 Reis: buss 1 fra Ranheim til Bratsbergvegen, ankomst 10:35.
- 10:35 Gå 11 min (858 m) fra Bratsbergvegen til Pilegrimsleden Østerdalsleden.
- 10:46 Opplevelse: Pilegrimsleden Østerdalsleden (ca. 60 min, et anslag).
- 11:46 Gå 14 min (1097 m) fra Pilegrimsleden Østerdalsleden til Bartepizza Sorgenfri.
- 12:00 Lunsj på Bartepizza Sorgenfri (ca. 60 min), åpent til 22:00.
- 13:00 Gå 3 min (239 m) fra Bartepizza Sorgenfri til Bratsbergvegen.
- 13:05 Videre: buss 1 fra Bratsbergvegen til Sluppen, ankomst 13:06 (ventetid 2 min).
- 13:06 Gå 20 min (1653 m) fra Sluppen til Kystruta.

*Nøkkeltall:* Dagen er ikke ferdig planlagt, så vi viser ingen samlet tid.

*Bekreftet:*
- Utreisen fra Ranheim til Bratsbergvegen er beregnet med rutedata.
- Reisen videre fra Bratsbergvegen til Sluppen er beregnet med rutedata.
- Bartepizza Sorgenfri er åpent hele lunsjen.

*Ikke beregnet:* den andre opplevelsen, gangen mellom stedene og hjemreisen.

*Hvorfor den ikke går:*
- Det blir for lang gange mellom stedene.

Pakken går ikke på grunn av dette. Resten av dagen er derfor ikke beregnet.

*Tidene er rutetid, ikke sanntid. Tid på stedene er anslag, ikke målt.*

## S8 — Ressursbrudd (KONSTRUERT): tungt forsøk over kallgrensen

*Søket stoppet av grensen for oppslag*  
**3 gjennomførbare pakker funnet**  
Dette er forslag fra de kombinasjonene vi undersøkte, ikke alle mulige. 3 pakker vurdert: 3 bekreftet gjennomførbare, 0 mulige, men usikre, 0 kunne ikke vurderes ferdig, 0 går ikke.

*Hva søket har undersøkt:* Vi har undersøkt reisemuligheter fra 6 stoppesteder innenfor ca. 6 km. 3 kombinasjoner er vurdert i detalj. Flere kombinasjoner gjenstår (over 160).

*Hvorfor søket stoppet:* Søket ble stoppet av grensen for hvor mange oppslag vi gjør mot datakildene.

*Det som ikke er undersøkt, og hvorfor:*
- Søket ble stoppet av grensen for hvor mange oppslag vi gjør mot datakildene. (over 160 kombinasjoner)

*Merknader:* Søket brukte 11 oppslag mer enn grensen. Ingen flere kombinasjoner ble startet etter det.

*Pakker:* Bekreftet gjennomførbare (3) · Mulige, men usikre (0) · Kunne ikke vurderes ferdig (0) · Går ikke (0)

### Bekreftet gjennomførbare (3) — eksempel: Turrute ved S0 + Turrute ved S1, lunsj på Kafé Åpen — *Bekreftet gjennomførbar*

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
- Utreisen fra Teststart til S0 er beregnet med rutedata.
- Reisen videre fra S0 til S1 er beregnet med rutedata.
- Hjemreisen fra S1 til Teststart er beregnet med rutedata.
- Kafé Åpen er åpent hele lunsjen.

*Tidene er rutetid, ikke sanntid. Tid på stedene er anslag, ikke målt.*

## S9 — Helligdagsregel i lunsjens åpningstid (innspilt): Ranheim onsdag

*Søket er ferdig*  
**16 gjennomførbare pakker funnet**  
Dette er forslag fra de kombinasjonene vi undersøkte, ikke alle mulige. 48 pakker vurdert: 16 bekreftet gjennomførbare, 7 mulige, men usikre, 16 kunne ikke vurderes ferdig, 9 går ikke. De som ikke ble vurdert ferdig: hva som mangler står under hvert forslag og i oversikten over søket. Det betyr ikke at de ikke går.

*Hva søket har undersøkt:* Vi har undersøkt reisemuligheter fra 32 stoppesteder i nærområdet. 48 kombinasjoner er vurdert i detalj, og 79 er avvist uten full vurdering. Flere kombinasjoner gjenstår (over 51 000). For 16 kombinasjoner manglet vi data (for eksempel lunsjsteder eller avganger). Det betyr ikke at det ikke finnes noe.

*Det som ikke er undersøkt, og hvorfor:*
- Vi undersøker bare de nærmeste retningene. (over 17 000 kombinasjoner)
- Vi undersøker bare de nærmeste stoppestedene i hver retning. (over 33 000 kombinasjoner)
- Vi vurderer bare et begrenset antall kombinasjoner i hver retning. (97 kombinasjoner)

*Pakker:* Bekreftet gjennomførbare (16) · Mulige, men usikre (7) · Kunne ikke vurderes ferdig (16) · Går ikke (9)

### Bekreftet gjennomførbare (16) — eksempel: Strandsone Hitratangen + Pilegrimsleden-Romboleden, lunsj på Café Benoni — *Bekreftet gjennomførbar*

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
- Utreisen fra Ranheim til Strindfjordvegen er beregnet med rutedata.
- Reisen videre fra Strindfjordvegen til Leangenbukta er beregnet med rutedata.
- Hjemreisen fra Leangenbukta til Ranheim er beregnet med rutedata.
- Café Benoni er åpent hele lunsjen.

*Tidene er rutetid, ikke sanntid. Tid på stedene er anslag, ikke målt.*

### Mulige, men usikre (7) — eksempel: Strandsone Rotvollfjæra + Strandsone Hitratangen, lunsj på Pizzabakeren Ranheim — *Mulig, men noe er usikkert*

- Først: Strandsone Rotvollfjæra (utfartsområde, ca. 60 min)
- Så: Strandsone Hitratangen (utfartsområde, ca. 60 min)
- Lunsj: Pizzabakeren Ranheim

*Tidslinje:*
- 10:05 Reis: buss 1 fra Ranheim til Grilstadkleiva, ankomst 10:08.
- 10:08 Gå 11 min (876 m) fra Grilstadkleiva til Strandsone Rotvollfjæra.
- 10:19 Opplevelse: Strandsone Rotvollfjæra (ca. 60 min, et anslag).
- 11:19 Gå 12 min (972 m) fra Strandsone Rotvollfjæra til Pizzabakeren Ranheim.
- 11:31 Lunsj på Pizzabakeren Ranheim (ca. 60 min), åpningstid ukjent.
- 12:31 Gå 2 min (164 m) fra Pizzabakeren Ranheim til Grilstadkleiva.
- 12:53 Videre: buss 20 fra Grilstadkleiva til Strindfjordvegen, ankomst 12:55 (ventetid 20 min).
- 12:55 Gå 12 min (940 m) fra Strindfjordvegen til Strandsone Hitratangen.
- 13:07 Opplevelse: Strandsone Hitratangen (ca. 60 min, et anslag).
- 14:07 Gå 12 min (940 m) fra Strandsone Hitratangen til Strindfjordvegen.
- 14:32 Hjemreise: buss 1 fra Strindfjordvegen til Ranheim, ankomst 14:40 (ventetid 13 min).

*Nøkkeltall:* Samlet tid ca. 280 min · 0 bytter · ventetid 33 min · gange 49 min · hjemme 14:40

*Bekreftet:*
- Utreisen fra Ranheim til Grilstadkleiva er beregnet med rutedata.
- Reisen videre fra Grilstadkleiva til Strindfjordvegen er beregnet med rutedata.
- Hjemreisen fra Strindfjordvegen til Ranheim er beregnet med rutedata.

*Usikkert:*
- Vi vet ikke åpningstiden til Pizzabakeren Ranheim. Sjekk at stedet er åpent før du drar.

*Tidene er rutetid, ikke sanntid. Tid på stedene er anslag, ikke målt.*

### Kunne ikke vurderes ferdig (16) — eksempel: Strandsone Hitratangen + Strandsone Rotvollfjæra, lunsj på Pizzabakeren Ranheim — *Kunne ikke vurderes helt*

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
- Utreisen fra Ranheim til Strindfjordvegen er beregnet med rutedata.

*Usikkert:*
- Vi vet ikke åpningstiden til Pizzabakeren Ranheim. Sjekk at stedet er åpent før du drar.

*Mangler opplysninger:*
- Vi fant ingen avgang for en del av reisen. Reisen er ikke bekreftet.

*Ikke beregnet:* reisen videre, gangen mellom stedene, den andre opplevelsen og hjemreisen.

*Tidene er rutetid, ikke sanntid. Tid på stedene er anslag, ikke målt.*

### Går ikke (9) — eksempel: Pilegrimsleden Østerdalsleden + Kystruta, lunsj på Bartepizza Sorgenfri — *Lar seg ikke gjennomføre*

- Først: Pilegrimsleden Østerdalsleden (turrute, ca. 60 min)
- Så: Kystruta (turrute, ca. 60 min)
- Lunsj: Bartepizza Sorgenfri

*Tidslinje:*
- 10:05 Reis: buss 1 fra Ranheim til Bratsbergvegen, ankomst 10:35.
- 10:35 Gå 11 min (858 m) fra Bratsbergvegen til Pilegrimsleden Østerdalsleden.
- 10:46 Opplevelse: Pilegrimsleden Østerdalsleden (ca. 60 min, et anslag).
- 11:46 Gå 14 min (1097 m) fra Pilegrimsleden Østerdalsleden til Bartepizza Sorgenfri.
- 12:00 Lunsj på Bartepizza Sorgenfri (ca. 60 min), åpent til 22:00.
- 13:00 Gå 3 min (239 m) fra Bartepizza Sorgenfri til Bratsbergvegen.
- 13:05 Videre: buss 1 fra Bratsbergvegen til Sluppen, ankomst 13:06 (ventetid 2 min).
- 13:06 Gå 20 min (1653 m) fra Sluppen til Kystruta.

*Nøkkeltall:* Dagen er ikke ferdig planlagt, så vi viser ingen samlet tid.

*Bekreftet:*
- Utreisen fra Ranheim til Bratsbergvegen er beregnet med rutedata.
- Reisen videre fra Bratsbergvegen til Sluppen er beregnet med rutedata.
- Bartepizza Sorgenfri er åpent hele lunsjen.

*Ikke beregnet:* den andre opplevelsen, gangen mellom stedene og hjemreisen.

*Hvorfor den ikke går:*
- Det blir for lang gange mellom stedene.

Pakken går ikke på grunn av dette. Resten av dagen er derfor ikke beregnet.

*Tidene er rutetid, ikke sanntid. Tid på stedene er anslag, ikke målt.*

## S10 — Uttømt (KONSTRUERT, lite rom): alle kombinasjoner brutt

*Søket er ferdig*  
**Vi fant ingen gjennomførbare pakker**  
Vi har undersøkt alle kombinasjonene i søket, og ingen av dem lar seg gjennomføre innenfor rammene dine.

*Hva søket har undersøkt:* Vi har undersøkt reisemuligheter fra 3 stoppesteder innenfor ca. 4 km. 3 kombinasjoner er vurdert i detalj, og 3 er avvist uten full vurdering. Alle kombinasjonene i søket er undersøkt.

*Pakker:* Bekreftet gjennomførbare (0) · Mulige, men usikre (0) · Kunne ikke vurderes ferdig (0) · Går ikke (3)

### Går ikke (3) — eksempel: Turrute ved S0 + Turrute ved S1 — *Lar seg ikke gjennomføre*

- Først: Turrute ved S0 (regional turrute, ca. 60 min)
- Så: Turrute ved S1 (regional turrute, ca. 60 min)

*Tidslinje:*
- 10:15 Reis: buss 73 fra Teststart til S0, ankomst 12:12.

*Nøkkeltall:* Dagen er ikke ferdig planlagt, så vi viser ingen samlet tid.

*Bekreftet:*
- Utreisen fra Teststart til S0 er beregnet med rutedata.

*Ikke beregnet:* gangen mellom stedene, den første opplevelsen, lunsjen, reisen videre, den andre opplevelsen og hjemreisen.

*Hvorfor den ikke går:*
- Utreisen tar for lang tid (122 min, grensen er 90 min).

Pakken går ikke på grunn av dette. Resten av dagen er derfor ikke beregnet.

*Tidene er rutetid, ikke sanntid. Tid på stedene er anslag, ikke målt.*

## S11 — Ingen funnet i det som ble undersøkt, men søket er ufullstendig (KONSTRUERT): budsjettet kuttet søket

*Søket er ferdig*  
**Vi fant ingen gjennomførbare pakker i områdene og kombinasjonene vi undersøkte**  
Vi har ikke undersøkt alt.

*Hva søket har undersøkt:* Vi har undersøkt reisemuligheter fra 2 stoppesteder innenfor ca. 4 km. 2 kombinasjoner er vurdert i detalj. Flere kombinasjoner gjenstår (28).

*Det som ikke er undersøkt, og hvorfor:*
- Vi vurderer bare et begrenset antall kombinasjoner i hver retning. (28 kombinasjoner)

*Pakker:* Bekreftet gjennomførbare (0) · Mulige, men usikre (0) · Kunne ikke vurderes ferdig (0) · Går ikke (2)

### Går ikke (2) — eksempel: Turrute ved S0 + Turrute ved S1 — *Lar seg ikke gjennomføre*

- Først: Turrute ved S0 (regional turrute, ca. 60 min)
- Så: Turrute ved S1 (regional turrute, ca. 60 min)

*Tidslinje:*
- 10:15 Reis: buss 73 fra Teststart til S0, ankomst 12:12.

*Nøkkeltall:* Dagen er ikke ferdig planlagt, så vi viser ingen samlet tid.

*Bekreftet:*
- Utreisen fra Teststart til S0 er beregnet med rutedata.

*Ikke beregnet:* gangen mellom stedene, den første opplevelsen, lunsjen, reisen videre, den andre opplevelsen og hjemreisen.

*Hvorfor den ikke går:*
- Utreisen tar for lang tid (122 min, grensen er 90 min).

Pakken går ikke på grunn av dette. Resten av dagen er derfor ikke beregnet.

*Tidene er rutetid, ikke sanntid. Tid på stedene er anslag, ikke målt.*
