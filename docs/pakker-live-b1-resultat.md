# Pakker — live (2026-11-30T23:07:05.480Z)

**Antakelser** (scenarioantakelser — ikke målt eller bekreftet): opphold {"turrute/utsikt":60,"museum/kultur":90,"park":45,"annet (standard)":60}, måltid 60 min, buffer 2 min, maks gange 15 min.
**Realismegrenser** (standard, valgt etter B0): {"maksUtreiseMin":90,"maksVentMin":60,"maksTotalMin":480}.

**Retursøk:** tripGQL støtter ikke arriveBy. Returen søkes framover fra klar tid + gangbuffer, i flere søkevinduer, og den FAKTISKE ankomsttiden kontrolleres mot seneste hjemkomst. Søkene ser bare reisene Entur returnerer (numTripPatterns per søk): det kan finnes en senere avgang som også rekker, en raskere vei eller et annet bytte vi ikke så. «Retur for sent» gjelder derfor de reisene søkene fant, ikke alle mulige.

## mortensrud — 2026-12-05 10:00–20:00
### turrute · lunsj · utfartsområde — **USIKKER** (vest, V1)
- opplevelser: Kystruta (turrute, opphold 60 min scenarioantakelse); Grønliåsen (utfartsområde, opphold 60 min scenarioantakelse)
- lunsj: –
- tall: {"totalMin":null,"reiseMin":0,"gangMin":0,"bytter":0,"ventMin":0}
- lunsjsøk: A: 12 funnet / 12 nye / 0 dupl. (ok) · P1: 12 funnet / 0 nye / 12 dupl. (ok) · P2: 4 funnet / 4 nye / 0 dupl. (ok); kontrollert 0
  - E1 kollektiv 10:00→– [tom]
- tomt: TOMT_RESULTAT_ENTUR
- ukjent: KJEDE_UFULLSTENDIG
- grenser: utreise ikke_vurdert, vent ikke_vurdert, total ikke_vurdert
### utfartsområde · lunsj · turrute — **USIKKER** (vest, V1)
- opplevelser: Grønliåsen (utfartsområde, opphold 60 min scenarioantakelse); Kystruta (turrute, opphold 60 min scenarioantakelse)
- lunsj: –
- tall: {"totalMin":84,"reiseMin":11,"gangMin":13,"bytter":0,"ventMin":0}
- lunsjsøk: A: 0 funnet / 0 nye / 0 dupl. (tom) · P1: 4 funnet / 4 nye / 0 dupl. (ok) · P2: 12 funnet / 12 nye / 0 dupl. (ok); kontrollert 6
  - E1 kollektiv 10:12→10:24 [ok] 73
  - G1 gå 10:24→10:37 [ok]
  - O1 opphold 10:37→11:37 [ok] opphold 60 min (scenarioantakelse)
  - M måltid 11:37→– [tom]
- tomt: TOMT_INGEN_LUNSJ_SOM_PASSER
- ukjent: KJEDE_UFULLSTENDIG
- grenser: vent ikke_vurdert, total ikke_vurdert
### turrute · lunsj · utfartsområde — **USIKKER** (sørøst, V1)
- opplevelser: Sykkelruter i Enebakk Kommune (turrute, opphold 60 min scenarioantakelse); Østmarka (utfartsområde, opphold 60 min scenarioantakelse)
- lunsj: –
- tall: {"totalMin":114,"reiseMin":53,"gangMin":1,"bytter":1,"ventMin":0}
- lunsjsøk: A: 1 funnet / 1 nye / 0 dupl. (ok) · P1: 1 funnet / 0 nye / 1 dupl. (ok) · P2: 0 funnet / 0 nye / 0 dupl. (tom); kontrollert 1
  - E1 kollektiv 10:27→11:21 [ok] 73→550
  - G1 gå 11:21→11:22 [ok]
  - O1 opphold 11:22→12:22 [ok] opphold 60 min (scenarioantakelse)
  - M måltid 12:22→– [tom]
- tomt: TOMT_INGEN_LUNSJ_SOM_PASSER
- ukjent: KJEDE_UFULLSTENDIG
- grenser: vent ikke_vurdert, total ikke_vurdert

## nesttun — 2026-12-05 10:00–20:00
### utfartsområde · lunsj · utfartsområde — **GJENNOMFØRBAR** (nordvest, V3)
- opplevelser: Midtmarka store Sotra (utfartsområde, opphold 60 min scenarioantakelse); Danevika (utfartsområde, opphold 60 min scenarioantakelse)
- lunsj: Sushi NamNam — åpent til 21:00
- tall: {"totalMin":376,"reiseMin":162,"gangMin":34,"bytter":2,"ventMin":19}
- lunsjsøk: A: 2 funnet / 2 nye / 0 dupl. (ok) · P1: 2 funnet / 0 nye / 2 dupl. (ok) · P2: 5 funnet / 5 nye / 0 dupl. (ok); kontrollert 1; valgt Sushi NamNam (V3, holdeplass2)
  - E1 kollektiv 10:05→11:18 [ok] 1→460
  - G1 gå 11:18→11:20 [ok]
  - O1 opphold 11:20→12:20 [ok] opphold 60 min (scenarioantakelse)
  - G2 gå 12:20→12:22 [ok]
  - E2 kollektiv 12:22→12:55 [ok] 460 vent 8
  - G3 gå 12:55→13:02 [ok]
  - M måltid 13:02→14:02 [ok] opphold 60 min (scenarioantakelse)
  - G4 gå 14:02→14:12 [ok]
  - O2 opphold 14:12→15:12 [ok] opphold 60 min (scenarioantakelse)
  - G5 gå 15:12→15:25 [ok]
  - E3 kollektiv 15:25→16:21 [ok] 460→610 vent 11
- retur: 4 søk (ok/5, ok/5, ok/5, ok/5), 19 unike alternativer, valgt 15:36→16:21, første returnerte er IKKE valgt
### utfartsområde · lunsj · utfartsområde — **USIKKER** (nordvest, V1)
- opplevelser: Midtmarka store Sotra (utfartsområde, opphold 60 min scenarioantakelse); Nordåsvatnet (inklusiv øyer og holmer) (utfartsområde, opphold 60 min scenarioantakelse)
- lunsj: Prego — åpningstid ukjent
- tall: {"totalMin":376,"reiseMin":178,"gangMin":18,"bytter":2,"ventMin":29}
- lunsjsøk: A: 2 funnet / 2 nye / 0 dupl. (ok) · P1: 2 funnet / 0 nye / 2 dupl. (ok) · P2: 0 funnet / 0 nye / 0 dupl. (tom); kontrollert 2; valgt Prego (V1, opplevelse+holdeplass1)
  - E1 kollektiv 10:05→11:18 [ok] 1→460
  - G1 gå 11:18→11:20 [ok]
  - O1 opphold 11:20→12:20 [ok] opphold 60 min (scenarioantakelse)
  - G2 gå 12:20→12:26 [ok]
  - M måltid 12:26→13:26 [ok] opphold 60 min (scenarioantakelse)
  - G3 gå 13:26→13:32 [ok]
  - E2 kollektiv 13:32→15:01 [ok] 460→600 vent 16
  - G4 gå 15:01→15:03 [ok]
  - O2 opphold 15:03→16:03 [ok] opphold 60 min (scenarioantakelse)
  - G5 gå 16:03→16:05 [ok]
  - E3 kollektiv 16:05→16:21 [ok] 610 vent 13
- retur: 4 søk (ok/5, ok/5, ok/5, ok/5), 20 unike alternativer, valgt 16:18→16:21, første returnerte ER valgt
- ukjent: ÅPNINGSTID_UKJENT_MÅLTID
### utfartsområde · lunsj · nasjonal turrute — **IKKE GJENNOMFØRBAR** (nord, V1)
- opplevelser: Isdal-Knarvik (utfartsområde, opphold 60 min scenarioantakelse); Løvstien (nasjonal turrute, opphold 60 min scenarioantakelse)
- lunsj: Big Bite Knarvik — åpent til 18:00
- tall: {"totalMin":402,"reiseMin":160,"gangMin":62,"bytter":2,"ventMin":13}
- lunsjsøk: A: 1 funnet / 1 nye / 0 dupl. (ok) · P1: 2 funnet / 1 nye / 1 dupl. (ok) · P2: 12 funnet / 12 nye / 0 dupl. (ok); kontrollert 2; valgt Big Bite Knarvik (V1, opplevelse+holdeplass1)
  - E1 kollektiv 10:28→11:43 [ok] 1→300
  - G1 gå 11:43→11:55 [ok]
  - O1 opphold 11:55→12:55 [ok] opphold 60 min (scenarioantakelse)
  - G2 gå 12:55→13:06 [ok]
  - M måltid 13:06→14:06 [ok] opphold 60 min (scenarioantakelse)
  - G3 gå 14:06→14:11 [ok]
  - E2 kollektiv 14:11→15:08 [ok] 300→12 vent 4
  - G4 gå 15:08→15:25 [ok]
  - O2 opphold 15:25→16:25 [ok] opphold 60 min (scenarioantakelse)
  - G5 gå 16:25→16:42 [ok]
  - E3 kollektiv 16:42→17:10 [ok] 1 vent 9
- retur: 4 søk (ok/5, ok/5, ok/5, ok/5), 20 unike alternativer, valgt 16:51→17:10, første returnerte er IKKE valgt
- brudd: BRUDD_MAKS_GANGTID, BRUDD_MAKS_GANGTID

## ranheim — 2026-12-05 10:00–20:00
### utfartsområde · lunsj · nasjonal turrute — **GJENNOMFØRBAR** (nordvest, V3)
- opplevelser: Strandsone Korsvika (utfartsområde, opphold 60 min scenarioantakelse); Pilegrimsleden-Romboleden (nasjonal turrute, opphold 60 min scenarioantakelse)
- lunsj: Sponhuset — åpent til 18:00
- tall: {"totalMin":288,"reiseMin":83,"gangMin":25,"bytter":2,"ventMin":22}
- lunsjsøk: A: 0 funnet / 0 nye / 0 dupl. (tom) · P1: 2 funnet / 2 nye / 0 dupl. (ok) · P2: 2 funnet / 2 nye / 0 dupl. (ok); kontrollert 2; valgt Sponhuset (V3, holdeplass2)
  - E1 kollektiv 10:02→10:37 [ok] 1→2
  - G1 gå 10:37→10:41 [ok]
  - O1 opphold 10:41→11:41 [ok] opphold 60 min (scenarioantakelse)
  - G2 gå 11:41→11:45 [ok]
  - E2 kollektiv 11:45→12:07 [ok] 20 vent 19
  - G3 gå 12:07→12:15 [ok]
  - M måltid 12:15→13:15 [ok] opphold 60 min (scenarioantakelse)
  - G4 gå 13:15→13:23 [ok]
  - O2 opphold 13:23→14:23 [ok] opphold 60 min (scenarioantakelse)
  - G5 gå 14:23→14:24 [ok]
  - E3 kollektiv 14:24→14:50 [ok] 20→1 vent 3
- retur: 4 søk (ok/5, ok/5, ok/5, ok/5), 20 unike alternativer, valgt 14:27→14:50, første returnerte ER valgt
### utfartsområde · lunsj · utfartsområde — **USIKKER** (nordvest, V1)
- opplevelser: Strandsone Korsvika (utfartsområde, opphold 60 min scenarioantakelse); Strandsone Hitratangen (utfartsområde, opphold 60 min scenarioantakelse)
- lunsj: Lade pizza & grill — åpningstid kunne ikke tolkes: Mo-Th 14:00-22:00; Fr,Sa 14:00-23:00; PH,Su 13:00-22:00
- tall: {"totalMin":298,"reiseMin":71,"gangMin":47,"bytter":1,"ventMin":12}
- lunsjsøk: A: 0 funnet / 0 nye / 0 dupl. (tom) · P1: 2 funnet / 2 nye / 0 dupl. (ok) · P2: 2 funnet / 2 nye / 0 dupl. (ok); kontrollert 4; valgt Lade pizza & grill (V1, holdeplass1)
  - E1 kollektiv 10:02→10:37 [ok] 1→2
  - G1 gå 10:37→10:41 [ok]
  - O1 opphold 10:41→11:41 [ok] opphold 60 min (scenarioantakelse)
  - G2 gå 11:41→11:51 [ok]
  - M måltid 11:51→12:51 [ok] opphold 60 min (scenarioantakelse)
  - G3 gå 12:51→13:00 [ok]
  - E2 kollektiv 13:00→13:20 [ok] 20 vent 4
  - G4 gå 13:20→13:32 [ok]
  - O2 opphold 13:32→14:32 [ok] opphold 60 min (scenarioantakelse)
  - G5 gå 14:32→14:44 [ok]
  - E3 kollektiv 14:44→15:00 [ok] 1 vent 8
- retur: 4 søk (ok/5, ok/5, ok/5, ok/5), 20 unike alternativer, valgt 14:52→15:00, første returnerte ER valgt
- ukjent: ÅPNINGSTID_IKKE_TOLKBAR_MÅLTID
### nasjonal turrute · lunsj · utfartsområde — **IKKE GJENNOMFØRBAR** (sør, V1)
- opplevelser: Rondanestien (nasjonal turrute, opphold 60 min scenarioantakelse); Otta brygge GS (utfartsområde, opphold 60 min scenarioantakelse)
- lunsj: –
- tall: {"totalMin":500,"reiseMin":500,"gangMin":0,"bytter":1,"ventMin":0}
- lunsjsøk: A: 12 funnet / 12 nye / 0 dupl. (ok) · P1: 12 funnet / 3 nye / 9 dupl. (ok) · P2: 8 funnet / 8 nye / 0 dupl. (ok); kontrollert 0
  - E1 kollektiv 10:22→18:42 [ok] 1→VY710
- brudd: BRUDD_UTREISE_FOR_LANG, BRUDD_TOTALVARIGHET_FOR_LANG
- ukjent: KJEDE_UFULLSTENDIG
- grenser: utreise overskredet 499.8/90, vent ikke_vurdert, total overskredet 499.8/480

## tretten — 2026-12-05 10:00–20:00
### utfartsområde · lunsj · regional turrute — **USIKKER** (øst, V1)
- opplevelser: Morka (utfartsområde, opphold 60 min scenarioantakelse); Utsikten (regional turrute, opphold 60 min scenarioantakelse)
- lunsj: –
- tall: {"totalMin":109,"reiseMin":48,"gangMin":1,"bytter":1,"ventMin":0}
- lunsjsøk: A: 0 funnet / 0 nye / 0 dupl. (tom) · P1: 0 funnet / 0 nye / 0 dupl. (tom) · P2: 0 funnet / 0 nye / 0 dupl. (tom); kontrollert 0
  - E1 kollektiv 10:53→11:42 [ok] 5035→5032
  - G1 gå 11:42→11:43 [ok]
  - O1 opphold 11:43→12:43 [ok] opphold 60 min (scenarioantakelse)
  - M måltid 12:43→– [tom]
- tomt: TOMT_INGEN_LUNSJSTEDER
- ukjent: KJEDE_UFULLSTENDIG
- grenser: vent ikke_vurdert, total ikke_vurdert
### utfartsområde · lunsj · regional turrute — **USIKKER** (øst, V1)
- opplevelser: Morka (utfartsområde, opphold 60 min scenarioantakelse); Utsikten (regional turrute, opphold 60 min scenarioantakelse)
- lunsj: –
- tall: {"totalMin":108,"reiseMin":47,"gangMin":1,"bytter":1,"ventMin":0}
- lunsjsøk: A: 0 funnet / 0 nye / 0 dupl. (tom) · P1: 0 funnet / 0 nye / 0 dupl. (tom) · P2: 0 funnet / 0 nye / 0 dupl. (tom); kontrollert 0
  - E1 kollektiv 10:53→11:41 [ok] 5035→5032
  - G1 gå 11:41→11:42 [ok]
  - O1 opphold 11:42→12:42 [ok] opphold 60 min (scenarioantakelse)
  - M måltid 12:42→– [tom]
- tomt: TOMT_INGEN_LUNSJSTEDER
- ukjent: KJEDE_UFULLSTENDIG
- grenser: vent ikke_vurdert, total ikke_vurdert
### sted ved stoppet · lunsj · utfartsområde — **IKKE GJENNOMFØRBAR** (sør, V1)
- opplevelser: Gjøvik gård Turrute Byrunden Gjøvik (sted ved stoppet, opphold 60 min scenarioantakelse); Strandsonen Mesnaelva - Korgen (utfartsområde, opphold 60 min scenarioantakelse)
- lunsj: –
- tall: {"totalMin":116,"reiseMin":116,"gangMin":0,"bytter":2,"ventMin":0}
- lunsjsøk: A: 12 funnet / 12 nye / 0 dupl. (ok) · P1: 12 funnet / 6 nye / 6 dupl. (ok) · P2: 0 funnet / 0 nye / 0 dupl. (tom); kontrollert 0
  - E1 kollektiv 10:56→12:53 [ok] 141→RE10→100
- brudd: BRUDD_UTREISE_FOR_LANG
- ukjent: KJEDE_UFULLSTENDIG
- grenser: utreise overskredet 116.1/90, vent ikke_vurdert, total ikke_vurdert
- forsøk uten pakke (sørvest): `TOMT_FÅ_OPPLEVELSER_VED_ULIKE_STOPP` — under to stopp med opplevelser i denne retningen

