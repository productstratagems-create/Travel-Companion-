# Pakker — live (2026-11-30T22:33:40.514Z)

**Antakelser** (scenarioantakelser — ikke målt eller bekreftet): opphold {"turrute/utsikt":60,"museum/kultur":90,"park":45,"annet (standard)":60}, måltid 60 min, buffer 2 min, maks gange 15 min.

**Retursøk:** tripGQL støtter ikke arriveBy. Søket ser bare de få reisene Entur returnerer (numTripPatterns) fra et tidspunkt: det kan finnes en senere avgang som også rekker, en raskere vei, eller et annet bytte vi ikke så. «Retur for sent» gjelder derfor de reisene søket fant, ikke alle mulige.

## mortensrud — 2026-12-05 10:00–20:00
### turrute · lunsj · utfartsområde — **USIKKER** (vest)
- opplevelser: Kystruta (turrute, opphold 60 min scenarioantakelse); Grønliåsen (utfartsområde, opphold 60 min scenarioantakelse)
- lunsj: –
- tall: {"totalMin":null,"reiseMin":0,"gangMin":0,"bytter":0,"ventMin":0}
  - E1 kollektiv 10:00→– [tom]
- tomt: TOMT_RESULTAT_ENTUR
- ukjent: KJEDE_UFULLSTENDIG
### utfartsområde · lunsj · turrute — **USIKKER** (vest)
- opplevelser: Grønliåsen (utfartsområde, opphold 60 min scenarioantakelse); Kystruta (turrute, opphold 60 min scenarioantakelse)
- lunsj: –
- tall: {"totalMin":84,"reiseMin":11,"gangMin":13,"bytter":0,"ventMin":0}
  - E1 kollektiv 10:12→10:24 [ok] 73
  - G1 gå 10:24→10:37 [ok]
  - O1 opphold 10:37→11:37 [ok] opphold 60 min (scenarioantakelse)
  - M måltid 11:37→– [tom]
- tomt: TOMT_INGEN_LUNSJSTEDER
- ukjent: KJEDE_UFULLSTENDIG
### turrute · lunsj · utfartsområde — **USIKKER** (sørøst)
- opplevelser: Sykkelruter i Enebakk Kommune (turrute, opphold 60 min scenarioantakelse); Østmarka (utfartsområde, opphold 60 min scenarioantakelse)
- lunsj: Larsbraaten — åpningstid kunne ikke tolkes: Jan-Apr Sa-Su 11:00-16:00
- tall: {"totalMin":391,"reiseMin":195,"gangMin":16,"bytter":2,"ventMin":81}
  - E1 kollektiv 10:27→11:21 [ok] 73→550
  - G1 gå 11:21→11:22 [ok]
  - O1 opphold 11:22→12:22 [ok] opphold 60 min (scenarioantakelse)
  - G2 gå 12:22→12:25 [ok]
  - M måltid 12:25→13:25 [ok] opphold 60 min (scenarioantakelse)
  - G3 gå 13:25→13:29 [ok]
  - E2 kollektiv 13:29→14:20 [ok] 550
  - G4 gå 14:20→14:24 [ok]
  - O2 opphold 14:24→15:24 [ok] opphold 60 min (scenarioantakelse)
  - G5 gå 15:24→15:28 [ok]
  - E3 kollektiv 15:28→16:58 [ok] 550→73
- ukjent: ÅPNINGSTID_IKKE_TOLKBAR_MÅLTID

## nesttun — 2026-12-05 10:00–20:00
### utfartsområde · lunsj · utfartsområde — **USIKKER** (nordvest)
- opplevelser: Midtmarka store Sotra (utfartsområde, opphold 60 min scenarioantakelse); Danevika (utfartsområde, opphold 60 min scenarioantakelse)
- lunsj: Prego — åpningstid ukjent
- tall: {"totalMin":387,"reiseMin":167,"gangMin":40,"bytter":2,"ventMin":20}
  - E1 kollektiv 10:05→11:18 [ok] 1→460
  - G1 gå 11:18→11:20 [ok]
  - O1 opphold 11:20→12:20 [ok] opphold 60 min (scenarioantakelse)
  - G2 gå 12:20→12:26 [ok]
  - M måltid 12:26→13:26 [ok] opphold 60 min (scenarioantakelse)
  - G3 gå 13:26→13:32 [ok]
  - E2 kollektiv 13:32→14:16 [ok] 460
  - G4 gå 14:16→14:29 [ok]
  - O2 opphold 14:29→15:29 [ok] opphold 60 min (scenarioantakelse)
  - G5 gå 15:29→15:42 [ok]
  - E3 kollektiv 15:42→16:32 [ok] 445→1
- ukjent: ÅPNINGSTID_UKJENT_MÅLTID
### utfartsområde · lunsj · utfartsområde — **USIKKER** (nordvest)
- opplevelser: Midtmarka store Sotra (utfartsområde, opphold 60 min scenarioantakelse); Nordåsvatnet (inklusiv øyer og holmer) (utfartsområde, opphold 60 min scenarioantakelse)
- lunsj: Prego — åpningstid ukjent
- tall: {"totalMin":376,"reiseMin":178,"gangMin":18,"bytter":2,"ventMin":29}
  - E1 kollektiv 10:05→11:18 [ok] 1→460
  - G1 gå 11:18→11:20 [ok]
  - O1 opphold 11:20→12:20 [ok] opphold 60 min (scenarioantakelse)
  - G2 gå 12:20→12:26 [ok]
  - M måltid 12:26→13:26 [ok] opphold 60 min (scenarioantakelse)
  - G3 gå 13:26→13:32 [ok]
  - E2 kollektiv 13:32→15:01 [ok] 460→600
  - G4 gå 15:01→15:03 [ok]
  - O2 opphold 15:03→16:03 [ok] opphold 60 min (scenarioantakelse)
  - G5 gå 16:03→16:05 [ok]
  - E3 kollektiv 16:05→16:21 [ok] 610
- ukjent: ÅPNINGSTID_UKJENT_MÅLTID
### utfartsområde · lunsj · nasjonal turrute — **IKKE GJENNOMFØRBAR** (nord)
- opplevelser: Isdal-Knarvik (utfartsområde, opphold 60 min scenarioantakelse); Løvstien (nasjonal turrute, opphold 60 min scenarioantakelse)
- lunsj: Big Bite Knarvik — til 18:00
- tall: {"totalMin":402,"reiseMin":160,"gangMin":62,"bytter":2,"ventMin":13}
  - E1 kollektiv 10:28→11:43 [ok] 1→300
  - G1 gå 11:43→11:55 [ok]
  - O1 opphold 11:55→12:55 [ok] opphold 60 min (scenarioantakelse)
  - G2 gå 12:55→13:06 [ok]
  - M måltid 13:06→14:06 [ok] opphold 60 min (scenarioantakelse)
  - G3 gå 14:06→14:11 [ok]
  - E2 kollektiv 14:11→15:08 [ok] 300→12
  - G4 gå 15:08→15:25 [ok]
  - O2 opphold 15:25→16:25 [ok] opphold 60 min (scenarioantakelse)
  - G5 gå 16:25→16:42 [ok]
  - E3 kollektiv 16:42→17:10 [ok] 1
- brudd: BRUDD_MAKS_GANGTID, BRUDD_MAKS_GANGTID

## ranheim — 2026-12-05 10:00–20:00
### utfartsområde · lunsj · nasjonal turrute — **USIKKER** (nordvest)
- opplevelser: Strandsone Korsvika (utfartsområde, opphold 60 min scenarioantakelse); Pilegrimsleden-Romboleden (nasjonal turrute, opphold 60 min scenarioantakelse)
- lunsj: –
- tall: {"totalMin":99,"reiseMin":35,"gangMin":4,"bytter":1,"ventMin":0}
  - E1 kollektiv 10:02→10:37 [ok] 1→2
  - G1 gå 10:37→10:41 [ok]
  - O1 opphold 10:41→11:41 [ok] opphold 60 min (scenarioantakelse)
  - M måltid 11:41→– [tom]
- tomt: TOMT_INGEN_LUNSJSTEDER
- ukjent: KJEDE_UFULLSTENDIG
### utfartsområde · lunsj · utfartsområde — **USIKKER** (nordvest)
- opplevelser: Strandsone Korsvika (utfartsområde, opphold 60 min scenarioantakelse); Strandsone Hitratangen (utfartsområde, opphold 60 min scenarioantakelse)
- lunsj: –
- tall: {"totalMin":99,"reiseMin":35,"gangMin":4,"bytter":1,"ventMin":0}
  - E1 kollektiv 10:02→10:37 [ok] 1→2
  - G1 gå 10:37→10:41 [ok]
  - O1 opphold 10:41→11:41 [ok] opphold 60 min (scenarioantakelse)
  - M måltid 11:41→– [tom]
- tomt: TOMT_INGEN_LUNSJSTEDER
- ukjent: KJEDE_UFULLSTENDIG
### nasjonal turrute · lunsj · utfartsområde — **IKKE GJENNOMFØRBAR** (sør)
- opplevelser: Rondanestien (nasjonal turrute, opphold 60 min scenarioantakelse); Otta brygge GS (utfartsområde, opphold 60 min scenarioantakelse)
- lunsj: Shawarma House — til 01:00
- tall: {"totalMin":1068,"reiseMin":862,"gangMin":26,"bytter":1,"ventMin":77}
  - E1 kollektiv 10:22→18:42 [ok] 1→VY710
  - G1 gå 18:42→18:50 [ok]
  - O1 opphold 18:50→19:50 [ok] opphold 60 min (scenarioantakelse)
  - G2 gå 19:50→19:51 [ok]
  - M måltid 19:51→20:51 [ok] opphold 60 min (scenarioantakelse)
  - G3 gå 20:51→20:58 [ok]
  - E2 kollektiv 20:58→03:00 [ok] VY146
  - G4 gå 03:00→03:05 [ok]
  - O2 opphold 03:05→04:05 [ok] opphold 60 min (scenarioantakelse)
  - G5 gå 04:05→04:10 [ok]
  - E3 kollektiv 04:12→– [tom]
- brudd: BRUDD_FOR_SENT_FØR_RETUR
- tomt: TOMT_RESULTAT_ENTUR

## tretten — 2026-12-05 10:00–20:00
### utfartsområde · lunsj · regional turrute — **USIKKER** (øst)
- opplevelser: Morka (utfartsområde, opphold 60 min scenarioantakelse); Utsikten (regional turrute, opphold 60 min scenarioantakelse)
- lunsj: –
- tall: {"totalMin":109,"reiseMin":48,"gangMin":1,"bytter":1,"ventMin":0}
  - E1 kollektiv 10:53→11:42 [ok] 5035→5032
  - G1 gå 11:42→11:43 [ok]
  - O1 opphold 11:43→12:43 [ok] opphold 60 min (scenarioantakelse)
  - M måltid 12:43→– [tom]
- tomt: TOMT_INGEN_LUNSJSTEDER
- ukjent: KJEDE_UFULLSTENDIG
### utfartsområde · lunsj · regional turrute — **USIKKER** (øst)
- opplevelser: Morka (utfartsområde, opphold 60 min scenarioantakelse); Utsikten (regional turrute, opphold 60 min scenarioantakelse)
- lunsj: –
- tall: {"totalMin":108,"reiseMin":47,"gangMin":1,"bytter":1,"ventMin":0}
  - E1 kollektiv 10:53→11:41 [ok] 5035→5032
  - G1 gå 11:41→11:42 [ok]
  - O1 opphold 11:42→12:42 [ok] opphold 60 min (scenarioantakelse)
  - M måltid 12:42→– [tom]
- tomt: TOMT_INGEN_LUNSJSTEDER
- ukjent: KJEDE_UFULLSTENDIG
### sted ved stoppet · lunsj · utfartsområde — **USIKKER** (sør)
- opplevelser: Gjøvik gård Turrute Byrunden Gjøvik (sted ved stoppet, opphold 60 min scenarioantakelse); Strandsonen Mesnaelva - Korgen (utfartsområde, opphold 60 min scenarioantakelse)
- lunsj: San Marino Gjøvik — til 24:00
- tall: {"totalMin":501,"reiseMin":281,"gangMin":40,"bytter":3,"ventMin":119}
  - E1 kollektiv 10:56→12:53 [ok] 141→RE10→100
  - G1 gå 12:53→13:00 [ok]
  - O1 opphold 13:00→14:00 [ok] opphold 60 min (scenarioantakelse)
  - G2 gå 14:00→14:04 [ok]
  - M måltid 14:04→15:04 [ok] opphold 60 min (scenarioantakelse)
  - G3 gå 15:04→15:07 [ok]
  - E2 kollektiv 15:07→17:52 [ok] VY450→B1
  - G4 gå 17:52→18:05 [ok]
  - O2 opphold 18:05→19:05 [ok] opphold 60 min (scenarioantakelse)
  - G5 gå 19:05→19:18 [ok]
  - E3 kollektiv 19:20→– [tom]
- tomt: TOMT_INGEN_AVGANG_ETTER_KLAR_TID
- forsøk uten pakke (sørvest): `TOMT_FÅ_OPPLEVELSER_VED_ULIKE_STOPP` — under to stopp med opplevelser i denne retningen

