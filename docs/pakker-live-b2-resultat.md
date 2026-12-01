# Opplevelsespakker — B2 live-resultat (rutetid, ikke sanntid)

CI-run 46536840903, 30.11.2026, `TZ=Europe/Oslo`, fire datoer (5., 9., 12., 19.12.), fire startpunkter, standard- og analysemodus. Rått opptak: `tests/fixtures/pakker/live-b2-2026-11-30.json.gz`. Rapporten under er generert av `scratchpad/tracerPakker.mjs --rapport` fra opptaket. Rapportert separat fra mock-tester; tolkning i `docs/pakker.md` §15.


Standardgrenser: {"maksUtreiseMin":90,"maksVentMin":60,"maksTotalMin":480}. Analysemodus: grenser av, lunsj-kontrollgrense 20. scenarioantakelser — ikke målt eller bekreftet.

## 1. Resultat per dato og startpunkt (standardmodus)

| dato | ukedag | startpunkt | utfall | pakker (GJ/US/IKKE/KNK) | klasser |
|---|---|---|---|---|---|
| 2026-12-05 | lørdag | mortensrud | MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL | 3 (0/3/0/0) | MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL |
| 2026-12-05 | lørdag | nesttun | GJENNOMFØRBAR | 3 (1/1/1/0) | GJENNOMFØRBAR, PAKKE_USIKKER, IKKE_GJENNOMFØRBAR |
| 2026-12-05 | lørdag | ranheim | GJENNOMFØRBAR | 3 (1/1/1/0) | GJENNOMFØRBAR, PAKKE_USIKKER, IKKE_GJENNOMFØRBAR |
| 2026-12-05 | lørdag | tretten | MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL | 3 (0/2/1/0) | MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL, IKKE_GJENNOMFØRBAR |
| 2026-12-09 | onsdag | mortensrud | MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL | 3 (0/1/2/0) | IKKE_GJENNOMFØRBAR, MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL |
| 2026-12-09 | onsdag | nesttun | GJENNOMFØRBAR | 3 (2/0/1/0) | GJENNOMFØRBAR, IKKE_GJENNOMFØRBAR |
| 2026-12-09 | onsdag | ranheim | IKKE_GJENNOMFØRBAR | 3 (0/0/3/0) | IKKE_GJENNOMFØRBAR |
| 2026-12-09 | onsdag | tretten | IKKE_GJENNOMFØRBAR | 3 (0/0/3/0) | IKKE_GJENNOMFØRBAR |
| 2026-12-12 | lørdag | mortensrud | MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL | 3 (0/3/0/0) | MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL |
| 2026-12-12 | lørdag | nesttun | GJENNOMFØRBAR | 3 (1/1/1/0) | GJENNOMFØRBAR, PAKKE_USIKKER, IKKE_GJENNOMFØRBAR |
| 2026-12-12 | lørdag | ranheim | GJENNOMFØRBAR | 3 (1/1/1/0) | GJENNOMFØRBAR, PAKKE_USIKKER, IKKE_GJENNOMFØRBAR |
| 2026-12-12 | lørdag | tretten | MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL | 3 (0/2/1/0) | MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL, IKKE_GJENNOMFØRBAR |
| 2026-12-19 | lørdag | mortensrud | MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL | 3 (0/1/2/0) | IKKE_GJENNOMFØRBAR, MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL |
| 2026-12-19 | lørdag | nesttun | GJENNOMFØRBAR | 3 (1/1/1/0) | GJENNOMFØRBAR, PAKKE_USIKKER, IKKE_GJENNOMFØRBAR |
| 2026-12-19 | lørdag | ranheim | GJENNOMFØRBAR | 3 (1/1/1/0) | GJENNOMFØRBAR, PAKKE_USIKKER, IKKE_GJENNOMFØRBAR |
| 2026-12-19 | lørdag | tretten | MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL | 3 (0/1/2/0) | IKKE_GJENNOMFØRBAR, MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL |

## 2. Repeterbarhet (samme start · retning · stopp 1 · stopp 2 på tvers av datoer, standardmodus)

| pakke | 2026-12-05 lør | 2026-12-09 ons | 2026-12-12 lør | 2026-12-19 lør | gjennomførbar |
|---|---|---|---|---|---|
| nesttun|nordvest|NSR:StopPlace:30278|NSR:StopPlace:31987 | **GJ** | **GJ** | **GJ** | **GJ** | 4/4 |
| ranheim|nordvest|NSR:StopPlace:43355|NSR:StopPlace:41724 | **GJ** | – | **GJ** | **GJ** | 3/3 |
| nesttun|nordvest|NSR:StopPlace:30278|NSR:StopPlace:31429 | US | **GJ** | US | US | 1/4 |
| mortensrud|sørøst|NSR:StopPlace:5212|NSR:StopPlace:5077 | US | US | US | US | 0/4 |
| mortensrud|vest|NSR:StopPlace:26335|NSR:StopPlace:59635 | – | IKKE **GJ** | – | – | 0/1 |
| mortensrud|vest|NSR:StopPlace:59635|NSR:StopPlace:26335 | – | IKKE **GJ** | – | – | 0/1 |
| mortensrud|vest|NSR:StopPlace:59635|NSR:StopPlace:61355 | US | – | US | IKKE **GJ** | 0/3 |
| mortensrud|vest|NSR:StopPlace:61355|NSR:StopPlace:59635 | US | – | US | IKKE **GJ** | 0/3 |
| nesttun|nord|NSR:StopPlace:32632|NSR:StopPlace:30917 | IKKE **GJ** | IKKE **GJ** | IKKE **GJ** | IKKE **GJ** | 0/4 |
| ranheim|nordvest|NSR:StopPlace:42732|NSR:StopPlace:42123 | – | IKKE **GJ** | – | – | 0/1 |
| ranheim|nordvest|NSR:StopPlace:42732|NSR:StopPlace:60260 | – | IKKE **GJ** | – | – | 0/1 |
| ranheim|nordvest|NSR:StopPlace:43355|NSR:StopPlace:60260 | US | – | US | US | 0/3 |
| ranheim|sør|NSR:StopPlace:6505|NSR:StopPlace:11615 | IKKE **GJ** | – | – | – | 0/1 |
| ranheim|vest|NSR:StopPlace:41874|NSR:StopPlace:43006 | – | – | IKKE **GJ** | IKKE **GJ** | 0/2 |
| ranheim|vest|NSR:StopPlace:41874|NSR:StopPlace:43926 | – | IKKE **GJ** | – | – | 0/1 |
| tretten|nord|NSR:StopPlace:13425|NSR:StopPlace:13569 | – | IKKE **GJ** | – | – | 0/1 |
| tretten|nordvest|NSR:StopPlace:11615|NSR:StopPlace:11367 | – | IKKE **GJ** | – | – | 0/1 |
| tretten|nordvest|NSR:StopPlace:11615|NSR:StopPlace:12687 | – | IKKE **GJ** | – | – | 0/1 |
| tretten|øst|NSR:StopPlace:12582|NSR:StopPlace:12585 | US | – | US | – | 0/2 |
| tretten|øst|NSR:StopPlace:12585|NSR:StopPlace:12582 | US | – | US | US | 0/3 |
| tretten|sør|NSR:StopPlace:14744|NSR:StopPlace:14126 | IKKE **GJ** | – | IKKE **GJ** | – | 0/2 |
| tretten|sørøst|NSR:StopPlace:13781|NSR:StopPlace:12574 | – | – | – | IKKE **GJ** | 0/1 |
| tretten|sørøst|NSR:StopPlace:13781|NSR:StopPlace:12594 | – | – | – | IKKE **GJ** | 0/1 |

## 3. Realismegrenser: hvilke pakker inkluderes/ekskluderes ved alternative grenser (analysemodus, alle verdier finnes)

| grense | GJ | USIKKER | IKKE | inkludert mot standard | ekskludert mot standard |
|---|---|---|---|---|---|
| standard | 8 | 17 | 23 | – | – |
| ingen grenser | 12 | 19 | 17 | ranheim|nordvest|NSR:StopPlace:42732|NSR:StopPlace:42123@2026-12-09, ranheim|vest|NSR:StopPlace:41874|NSR:StopPlace:43926@2026-12-09, tretten|nordvest|NSR:StopPlace:11615|NSR:StopPlace:12687@2026-12-09, tretten|nord|NSR:StopPlace:13425|NSR:StopPlace:13569@2026-12-09 | – |
| maksUtreiseMin=45 | 3 | 5 | 40 | – | nesttun|nordvest|NSR:StopPlace:30278|NSR:StopPlace:31429@2026-12-09, nesttun|nordvest|NSR:StopPlace:30278|NSR:StopPlace:31987@2026-12-05, nesttun|nordvest|NSR:StopPlace:30278|NSR:StopPlace:31987@2026-12-09, nesttun|nordvest|NSR:StopPlace:30278|NSR:StopPlace:31987@2026-12-12, nesttun|nordvest|NSR:StopPlace:30278|NSR:StopPlace:31987@2026-12-19 |
| maksUtreiseMin=60 | 3 | 14 | 31 | – | nesttun|nordvest|NSR:StopPlace:30278|NSR:StopPlace:31429@2026-12-09, nesttun|nordvest|NSR:StopPlace:30278|NSR:StopPlace:31987@2026-12-05, nesttun|nordvest|NSR:StopPlace:30278|NSR:StopPlace:31987@2026-12-09, nesttun|nordvest|NSR:StopPlace:30278|NSR:StopPlace:31987@2026-12-12, nesttun|nordvest|NSR:StopPlace:30278|NSR:StopPlace:31987@2026-12-19 |
| maksUtreiseMin=75 | 8 | 17 | 23 | – | – |
| maksUtreiseMin=90 | 8 | 17 | 23 | – | – |
| maksUtreiseMin=120 | 9 | 18 | 21 | ranheim|vest|NSR:StopPlace:41874|NSR:StopPlace:43926@2026-12-09 | – |
| maksUtreiseMin=150 | 9 | 18 | 21 | ranheim|vest|NSR:StopPlace:41874|NSR:StopPlace:43926@2026-12-09 | – |
| maksVentMin=30 | 8 | 17 | 23 | – | – |
| maksVentMin=45 | 8 | 17 | 23 | – | – |
| maksVentMin=60 | 8 | 17 | 23 | – | – |
| maksVentMin=90 | 8 | 17 | 23 | – | – |
| maksVentMin=120 | 9 | 17 | 22 | tretten|nord|NSR:StopPlace:13425|NSR:StopPlace:13569@2026-12-09 | – |
| maksTotalMin=300 | 3 | 14 | 31 | – | nesttun|nordvest|NSR:StopPlace:30278|NSR:StopPlace:31429@2026-12-09, nesttun|nordvest|NSR:StopPlace:30278|NSR:StopPlace:31987@2026-12-05, nesttun|nordvest|NSR:StopPlace:30278|NSR:StopPlace:31987@2026-12-09, nesttun|nordvest|NSR:StopPlace:30278|NSR:StopPlace:31987@2026-12-12, nesttun|nordvest|NSR:StopPlace:30278|NSR:StopPlace:31987@2026-12-19 |
| maksTotalMin=360 | 3 | 14 | 31 | – | nesttun|nordvest|NSR:StopPlace:30278|NSR:StopPlace:31429@2026-12-09, nesttun|nordvest|NSR:StopPlace:30278|NSR:StopPlace:31987@2026-12-05, nesttun|nordvest|NSR:StopPlace:30278|NSR:StopPlace:31987@2026-12-09, nesttun|nordvest|NSR:StopPlace:30278|NSR:StopPlace:31987@2026-12-12, nesttun|nordvest|NSR:StopPlace:30278|NSR:StopPlace:31987@2026-12-19 |
| maksTotalMin=420 | 8 | 17 | 23 | – | – |
| maksTotalMin=480 | 8 | 17 | 23 | – | – |
| maksTotalMin=540 | 8 | 17 | 23 | – | – |
| maksTotalMin=600 | 8 | 17 | 23 | – | – |

Verdier for komplette kjeder (analysemodus): mortensrud@2026-12-05: utreise 11, vent 143, total 2161 (IKKE GJENNOMFØRBAR); nesttun@2026-12-05: utreise 72, vent 11, total 376 (GJENNOMFØRBAR); nesttun@2026-12-05: utreise 72, vent 16, total 376 (USIKKER); ranheim@2026-12-05: utreise 35, vent 19, total 288 (GJENNOMFØRBAR); ranheim@2026-12-05: utreise 35, vent 8, total 298 (USIKKER); tretten@2026-12-05: utreise 116, vent 120, total 659 (IKKE GJENNOMFØRBAR); nesttun@2026-12-09: utreise 71, vent 9, total 372 (GJENNOMFØRBAR); nesttun@2026-12-09: utreise 71, vent 16, total 369 (GJENNOMFØRBAR); ranheim@2026-12-09: utreise 117, vent 34, total 490 (GJENNOMFØRBAR); ranheim@2026-12-09: utreise 117, vent 34, total 500 (USIKKER); ranheim@2026-12-09: utreise 91, vent 18, total 450 (GJENNOMFØRBAR); tretten@2026-12-09: utreise 96, vent 78, total 524 (GJENNOMFØRBAR); tretten@2026-12-09: utreise 32, vent 93, total 378 (GJENNOMFØRBAR); mortensrud@2026-12-12: utreise 11, vent 143, total 2161 (IKKE GJENNOMFØRBAR); nesttun@2026-12-12: utreise 72, vent 11, total 376 (GJENNOMFØRBAR); nesttun@2026-12-12: utreise 72, vent 16, total 376 (USIKKER); ranheim@2026-12-12: utreise 35, vent 19, total 288 (GJENNOMFØRBAR); ranheim@2026-12-12: utreise 35, vent 8, total 298 (USIKKER); tretten@2026-12-12: utreise 116, vent 120, total 659 (IKKE GJENNOMFØRBAR); nesttun@2026-12-19: utreise 72, vent 11, total 376 (GJENNOMFØRBAR); nesttun@2026-12-19: utreise 72, vent 16, total 376 (USIKKER); ranheim@2026-12-19: utreise 35, vent 19, total 288 (GJENNOMFØRBAR); ranheim@2026-12-19: utreise 35, vent 8, total 298 (USIKKER)

## 4. Lunsj: kontrollgrensen (analysemodus, grense 20)

Pakker med lunsjsøk: 39.

| kontrollgrense | åpen funnet | bare ukjent åpningstid | ingen | skjult åpen kandidat |
|---|---|---|---|---|
| 3 | 22 | 8 | 9 | mortensrud|vest|NSR:StopPlace:59635|NSR:StopPlace:61355@2026-12-19 |
| 6 | 23 | 8 | 8 | – |
| 10 | 23 | 11 | 5 | – |
| 20 | 23 | 11 | 5 | – |

## 5. Lunsjkandidater og kandidater som ikke ble kontrollert (per kjøring)

| dato | modus | pakker | lunsjsøk gjort | søk sparte (avbrutt før lunsj) | kandidater (sum) | kontrollert | ikke kontrollert |
|---|---|---|---|---|---|---|---|
| 2026-12-05 | standard | 12 | 9 | 3 | 48 | 18 | 10 |
| 2026-12-05 | analyse | 12 | 11 | 1 | 89 | 30 | 0 |
| 2026-12-09 | standard | 12 | 6 | 6 | 34 | 12 | 0 |
| 2026-12-09 | analyse | 12 | 12 | 0 | 75 | 22 | 0 |
| 2026-12-12 | standard | 12 | 10 | 2 | 57 | 20 | 10 |
| 2026-12-12 | analyse | 12 | 11 | 1 | 75 | 31 | 0 |
| 2026-12-19 | standard | 12 | 9 | 3 | 57 | 18 | 0 |
| 2026-12-19 | analyse | 12 | 10 | 2 | 73 | 34 | 0 |

## 6. API-kall og responstid per kjøring (kall / feil / mangler / sum ms / maks ms / antatte cachetreff <15 ms)

| dato | modus | retninger | opplevelser | steder | gå | kollektiv | varighet s |
|---|---|---|---|---|---|---|---|
| 2026-12-05 | standard | 4/0/0/6054/1945/0 | 26/0/0/17550/1660/0 | 27/0/0/18981/10002/8 | 47/0/0/16293/1005/0 | 36/0/0/14616/1499/0 | 74 |
| 2026-12-05 | analyse | 4/0/0/30/15/3 | 26/0/0/17479/1745/0 | 33/0/0/3804/941/27 | 79/0/0/42634/1006/0 | 51/0/0/24177/1577/0 | 88 |
| 2026-12-09 | standard | 4/0/0/6898/2316/0 | 24/0/0/17203/1386/0 | 18/0/0/2017/507/14 | 34/0/0/9626/1007/0 | 30/0/0/14162/2142/0 | 50 |
| 2026-12-09 | analyse | 4/0/0/33/14/4 | 24/0/0/18135/1820/0 | 36/0/0/4741/687/27 | 65/0/0/20232/1008/0 | 60/0/0/25470/1886/0 | 69 |
| 2026-12-12 | standard | 4/0/0/6107/2209/0 | 26/0/0/19857/1815/0 | 30/0/0/504/504/29 | 54/0/0/21301/1006/0 | 38/0/0/15245/1671/0 | 63 |
| 2026-12-12 | analyse | 4/0/0/26/10/4 | 26/0/0/18033/1806/0 | 33/0/0/0/0/33 | 81/0/0/44684/1010/0 | 48/0/0/20495/1646/0 | 83 |
| 2026-12-19 | standard | 4/0/0/5271/1451/0 | 23/0/0/16928/1680/0 | 27/0/0/1/1/27 | 54/0/0/22443/1003/0 | 38/0/0/12928/1138/0 | 58 |
| 2026-12-19 | analyse | 4/0/0/25/10/4 | 23/0/0/15329/1671/0 | 30/0/0/1/1/30 | 75/0/0/41847/1004/0 | 44/0/0/16158/1095/0 | 73 |

Sum alle kjøringer: retninger 32 kall (snitt 764 ms, 0 feil) · opplevelser 198 kall (snitt 710 ms, 0 feil) · steder 234 kall (snitt 128 ms, 0 feil) · gå 489 kall (snitt 448 ms, 0 feil) · kollektiv 345 kall (snitt 415 ms, 0 feil)

## 7. Pakker (standardmodus)
- 2026-12-05 mortensrud vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) – min; TOMT_RESULTAT_ENTUR, KJEDE_UFULLSTENDIG
- 2026-12-05 mortensrud vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 84 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-05 mortensrud sørøst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 114 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-05 nesttun nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 376 min, lunsj Sushi NamNam; ingen årsaker
- 2026-12-05 nesttun nordvest V1: **USIKKER** (PAKKE_USIKKER) 376 min, lunsj Prego; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-05 nesttun nord V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 296 min, lunsj Big Bite Knarvik, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-05 ranheim nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 288 min, lunsj Sponhuset; ingen årsaker
- 2026-12-05 ranheim nordvest V1: **USIKKER** (PAKKE_USIKKER) 298 min, lunsj Lade pizza & grill; ÅPNINGSTID_IKKE_TOLKBAR_MÅLTID
- 2026-12-05 ranheim sør V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 500 min, avbrutt AVBRUTT_UTREISE_FOR_LANG; BRUDD_UTREISE_FOR_LANG, BRUDD_TOTALVARIGHET_FOR_LANG, KJEDE_UFULLSTENDIG
- 2026-12-05 tretten øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 109 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-05 tretten øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 108 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-05 tretten sør V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 116 min, avbrutt AVBRUTT_UTREISE_FOR_LANG; BRUDD_UTREISE_FOR_LANG, KJEDE_UFULLSTENDIG
- 2026-12-09 mortensrud vest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 578 min, avbrutt AVBRUTT_UTREISE_FOR_LANG; BRUDD_FOR_SENT_FØR_RETUR, BRUDD_UTREISE_FOR_LANG, BRUDD_TOTALVARIGHET_FOR_LANG, KJEDE_UFULLSTENDIG
- 2026-12-09 mortensrud vest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 758 min, lunsj Peppes Pizza, avbrutt AVBRUTT_TOTALVARIGHET_FOR_LANG; BRUDD_FOR_SENT_FØR_RETUR, BRUDD_TOTALVARIGHET_FOR_LANG, ÅPNINGSTID_UKJENT_MÅLTID, KJEDE_UFULLSTENDIG
- 2026-12-09 mortensrud sørøst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 114 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-09 nesttun nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 372 min, lunsj Lazio Pizzeria & Restaurant; ingen årsaker
- 2026-12-09 nesttun nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 369 min, lunsj Umre pizza & kebab AS; ingen årsaker
- 2026-12-09 nesttun nord V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 288 min, lunsj Big Bite Knarvik, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim nordvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 117 min, avbrutt AVBRUTT_UTREISE_FOR_LANG; BRUDD_UTREISE_FOR_LANG, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim nordvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 117 min, avbrutt AVBRUTT_UTREISE_FOR_LANG; BRUDD_UTREISE_FOR_LANG, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim vest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 91 min, avbrutt AVBRUTT_UTREISE_FOR_LANG; BRUDD_UTREISE_FOR_LANG, KJEDE_UFULLSTENDIG
- 2026-12-09 tretten nordvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 96 min, avbrutt AVBRUTT_UTREISE_FOR_LANG; BRUDD_UTREISE_FOR_LANG, KJEDE_UFULLSTENDIG
- 2026-12-09 tretten nordvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 96 min, avbrutt AVBRUTT_UTREISE_FOR_LANG; BRUDD_UTREISE_FOR_LANG, KJEDE_UFULLSTENDIG
- 2026-12-09 tretten nord V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 378 min, lunsj Ringebu Kro; BRUDD_VENTETID_FOR_LANG
- 2026-12-12 mortensrud vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) – min; TOMT_RESULTAT_ENTUR, KJEDE_UFULLSTENDIG
- 2026-12-12 mortensrud vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 84 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-12 mortensrud sørøst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 114 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-12 nesttun nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 376 min, lunsj Sushi NamNam; ingen årsaker
- 2026-12-12 nesttun nordvest V1: **USIKKER** (PAKKE_USIKKER) 376 min, lunsj Prego; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 nesttun nord V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 296 min, lunsj Big Bite Knarvik, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 288 min, lunsj Sponhuset; ingen årsaker
- 2026-12-12 ranheim nordvest V1: **USIKKER** (PAKKE_USIKKER) 298 min, lunsj Lade pizza & grill; ÅPNINGSTID_IKKE_TOLKBAR_MÅLTID
- 2026-12-12 ranheim vest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 308 min, lunsj Big Bite Orkanger, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-12 tretten øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 109 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 tretten øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 108 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 tretten sør V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 116 min, avbrutt AVBRUTT_UTREISE_FOR_LANG; BRUDD_UTREISE_FOR_LANG, KJEDE_UFULLSTENDIG
- 2026-12-19 mortensrud vest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 532 min, avbrutt AVBRUTT_UTREISE_FOR_LANG; BRUDD_FOR_SENT_FØR_RETUR, BRUDD_UTREISE_FOR_LANG, BRUDD_TOTALVARIGHET_FOR_LANG, KJEDE_UFULLSTENDIG
- 2026-12-19 mortensrud vest V3: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 712 min, avbrutt AVBRUTT_VENTETID_FOR_LANG; BRUDD_FOR_SENT_FØR_RETUR, BRUDD_VENTETID_FOR_LANG, BRUDD_TOTALVARIGHET_FOR_LANG, KJEDE_UFULLSTENDIG
- 2026-12-19 mortensrud sørøst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 114 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-19 nesttun nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 376 min, lunsj Sushi NamNam; ingen årsaker
- 2026-12-19 nesttun nordvest V1: **USIKKER** (PAKKE_USIKKER) 376 min, lunsj Prego; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-19 nesttun nord V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 296 min, lunsj Big Bite Knarvik, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-19 ranheim nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 288 min, lunsj Sponhuset; ingen årsaker
- 2026-12-19 ranheim nordvest V1: **USIKKER** (PAKKE_USIKKER) 298 min, lunsj Lade pizza & grill; ÅPNINGSTID_IKKE_TOLKBAR_MÅLTID
- 2026-12-19 ranheim vest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 308 min, lunsj Big Bite Orkanger, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-19 tretten sørøst V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 57 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-19 tretten sørøst V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 57 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-19 tretten øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 109 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
