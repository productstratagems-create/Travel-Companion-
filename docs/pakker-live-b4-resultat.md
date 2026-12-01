# Opplevelsespakker — B4 live-resultat (progressivt søk, rutetid)

CI-run 46609831500, 1.12.2026, TZ=Europe/Oslo, standardgrenser (kall 400, tid 120 s, kandidater 48, samtidighet 4). Rått opptak: `tests/fixtures/pakker/live-b4-2026-12-01.json.gz` (+ tre tidligere iterasjoner). Tolkning: `docs/pakker.md` §17.


Standardgrenser: {"maksUtreiseMin":90,"maksVentMin":60,"maksTotalMin":480}. Analysemodus: grenser av, lunsj-kontrollgrense 20. scenarioantakelser — ikke målt eller bekreftet.

## 1. Resultat per dato og startpunkt (standardmodus)

| dato | ukedag | startpunkt | tilstand | dekning (undersøkt/identifisert, grad) | pakker (GJ/US/IKKE/KNK) | kall |
|---|---|---|---|---|---|---|
| 2026-12-09 | onsdag | mortensrud | GJENNOMFØRBARE_FUNNET | UFULLSTENDIG 57/170308 (0) | 48 (7/36/5/0) | 310 |
| 2026-12-09 | onsdag | ranheim | GJENNOMFØRBARE_FUNNET | UFULLSTENDIG 54/51660 (0.001) | 48 (16/23/9/0) | 331 |
| 2026-12-12 | lørdag | mortensrud | GJENNOMFØRBARE_FUNNET | UFULLSTENDIG 54/196320 (0) | 48 (2/46/0/0) | 338 |
| 2026-12-12 | lørdag | ranheim | GJENNOMFØRBARE_FUNNET | UFULLSTENDIG 48/28530 (0.002) | 48 (18/20/10/0) | 323 |
| 2026-12-15 | tirsdag | mortensrud | GJENNOMFØRBARE_FUNNET | UFULLSTENDIG 57/217190 (0) | 48 (7/36/5/0) | 310 |
| 2026-12-15 | tirsdag | ranheim | GJENNOMFØRBARE_FUNNET | UFULLSTENDIG 52/52490 (0.001) | 48 (16/32/0/0) | 308 |

## 2. Repeterbarhet (samme start · retning · stopp 1 · stopp 2 på tvers av datoer, standardmodus)

| pakke | 2026-12-09 ons | 2026-12-12 lør | 2026-12-15 tir | gjennomførbar |
|---|---|---|---|---|
| ranheim|nordvest|NSR:StopPlace:4048|NSR:StopPlace:42157 | **GJ** | **GJ** | **GJ** | 3/3 |
| ranheim|nordvest|NSR:StopPlace:4048|NSR:StopPlace:60260 | **GJ** | **GJ** | **GJ** | 3/3 |
| ranheim|nordvest|NSR:StopPlace:42157|NSR:StopPlace:4048 | **GJ** | **GJ** | **GJ** | 3/3 |
| ranheim|nordvest|NSR:StopPlace:42157|NSR:StopPlace:42673 | **GJ** | **GJ** | **GJ** | 3/3 |
| ranheim|nordvest|NSR:StopPlace:42673|NSR:StopPlace:42157 | **GJ** | **GJ** | **GJ** | 3/3 |
| ranheim|nordvest|NSR:StopPlace:42673|NSR:StopPlace:60260 | **GJ** | **GJ** | **GJ** | 3/3 |
| ranheim|nordvest|NSR:StopPlace:43098|NSR:StopPlace:60260 | **GJ** | **GJ** | **GJ** | 3/3 |
| ranheim|nordvest|NSR:StopPlace:60260|NSR:StopPlace:4048 | **GJ** | **GJ** | **GJ** | 3/3 |
| ranheim|nordvest|NSR:StopPlace:60260|NSR:StopPlace:42673 | **GJ** | **GJ** | **GJ** | 3/3 |
| ranheim|nordvest|NSR:StopPlace:60260|NSR:StopPlace:43098 | **GJ** | **GJ** | **GJ** | 3/3 |
| ranheim|vest|NSR:StopPlace:41715|NSR:StopPlace:42315 | **GJ** | **GJ** | **GJ** | 3/3 |
| ranheim|vest|NSR:StopPlace:41715|NSR:StopPlace:44021 | **GJ** | **GJ** | **GJ** | 3/3 |
| ranheim|vest|NSR:StopPlace:41719|NSR:StopPlace:42315 | **GJ** | **GJ** | **GJ** | 3/3 |
| ranheim|vest|NSR:StopPlace:42315|NSR:StopPlace:41715 | **GJ** | **GJ** | **GJ** | 3/3 |
| ranheim|vest|NSR:StopPlace:42315|NSR:StopPlace:41719 | **GJ** | **GJ** | **GJ** | 3/3 |
| ranheim|vest|NSR:StopPlace:44021|NSR:StopPlace:41715 | **GJ** | **GJ** | **GJ** | 3/3 |
| mortensrud|nordøst|NSR:StopPlace:5372|NSR:StopPlace:5879 | **GJ** | – | **GJ** | 2/2 |
| mortensrud|nordøst|NSR:StopPlace:5407|NSR:StopPlace:5879 | **GJ** | – | **GJ** | 2/2 |
| mortensrud|nordøst|NSR:StopPlace:5469|NSR:StopPlace:5879 | **GJ** | – | **GJ** | 2/2 |
| mortensrud|nordøst|NSR:StopPlace:5879|NSR:StopPlace:5372 | **GJ** | – | **GJ** | 2/2 |
| mortensrud|nordøst|NSR:StopPlace:5879|NSR:StopPlace:5403 | **GJ** | – | **GJ** | 2/2 |
| mortensrud|nordøst|NSR:StopPlace:5879|NSR:StopPlace:5407 | **GJ** | – | **GJ** | 2/2 |
| mortensrud|nordøst|NSR:StopPlace:5879|NSR:StopPlace:5469 | **GJ** | – | **GJ** | 2/2 |
| mortensrud|sør|NSR:StopPlace:3528|NSR:StopPlace:572 | – | **GJ** | – | 1/1 |
| mortensrud|sør|NSR:StopPlace:572|NSR:StopPlace:3528 | – | **GJ** | – | 1/1 |
| ranheim|sørvest|NSR:StopPlace:43858|NSR:StopPlace:44032 | – | **GJ** | – | 1/1 |
| ranheim|sørvest|NSR:StopPlace:44032|NSR:StopPlace:43858 | – | **GJ** | – | 1/1 |
| mortensrud|nordøst|NSR:StopPlace:5407|NSR:StopPlace:5470 | IKKE **GJ** | – | IKKE **GJ** | 0/2 |
| mortensrud|nordøst|NSR:StopPlace:5469|NSR:StopPlace:5470 | IKKE **GJ** | – | IKKE **GJ** | 0/2 |
| mortensrud|nordøst|NSR:StopPlace:5470|NSR:StopPlace:5469 | IKKE **GJ** | – | IKKE **GJ** | 0/2 |
| mortensrud|nordøst|NSR:StopPlace:5470|NSR:StopPlace:5879 | IKKE **GJ** | – | IKKE **GJ** | 0/2 |
| mortensrud|nordøst|NSR:StopPlace:5879|NSR:StopPlace:5470 | IKKE **GJ** | – | IKKE **GJ** | 0/2 |
| mortensrud|nordvest|NSR:StopPlace:6603|NSR:StopPlace:6660 | US | US | US | 0/3 |
| mortensrud|nordvest|NSR:StopPlace:6606|NSR:StopPlace:6659 | US | US | US | 0/3 |
| mortensrud|nordvest|NSR:StopPlace:6606|NSR:StopPlace:6660 | US | US | US | 0/3 |
| mortensrud|nordvest|NSR:StopPlace:6610|NSR:StopPlace:6659 | US | US | US | 0/3 |
| mortensrud|nordvest|NSR:StopPlace:6610|NSR:StopPlace:6660 | US | US | US | 0/3 |
| mortensrud|nordvest|NSR:StopPlace:6659|NSR:StopPlace:6606 | US | US | US | 0/3 |
| mortensrud|nordvest|NSR:StopPlace:6659|NSR:StopPlace:6610 | US | US | US | 0/3 |
| mortensrud|nordvest|NSR:StopPlace:6659|NSR:StopPlace:6660 | US | US | US | 0/3 |
| mortensrud|nordvest|NSR:StopPlace:6660|NSR:StopPlace:6603 | US | US | US | 0/3 |
| mortensrud|nordvest|NSR:StopPlace:6660|NSR:StopPlace:6606 | US | US | US | 0/3 |
| mortensrud|nordvest|NSR:StopPlace:6660|NSR:StopPlace:6610 | US | US | US | 0/3 |
| mortensrud|nordvest|NSR:StopPlace:6660|NSR:StopPlace:6659 | US | US | US | 0/3 |
| mortensrud|sør|NSR:StopPlace:3518|NSR:StopPlace:3524 | – | US | – | 0/1 |
| mortensrud|sør|NSR:StopPlace:3518|NSR:StopPlace:3528 | – | US | – | 0/1 |
| mortensrud|sør|NSR:StopPlace:3521|NSR:StopPlace:3524 | – | US | – | 0/1 |
| mortensrud|sør|NSR:StopPlace:3521|NSR:StopPlace:3528 | – | US | – | 0/1 |
| mortensrud|sør|NSR:StopPlace:3524|NSR:StopPlace:3518 | – | US | – | 0/1 |
| mortensrud|sør|NSR:StopPlace:3524|NSR:StopPlace:3521 | – | US | – | 0/1 |
| mortensrud|sør|NSR:StopPlace:3524|NSR:StopPlace:3528 | – | US | – | 0/1 |
| mortensrud|sør|NSR:StopPlace:3528|NSR:StopPlace:3518 | – | US | – | 0/1 |
| mortensrud|sør|NSR:StopPlace:3528|NSR:StopPlace:3521 | – | US | – | 0/1 |
| mortensrud|sør|NSR:StopPlace:3528|NSR:StopPlace:3524 | – | US | – | 0/1 |
| mortensrud|sørøst|NSR:StopPlace:5759|NSR:StopPlace:5761 | US | US | US | 0/3 |
| mortensrud|sørøst|NSR:StopPlace:5759|NSR:StopPlace:5764 | US | US | US | 0/3 |
| mortensrud|sørøst|NSR:StopPlace:5759|NSR:StopPlace:5766 | US | US | US | 0/3 |
| mortensrud|sørøst|NSR:StopPlace:5759|NSR:StopPlace:5769 | US | US | US | 0/3 |
| mortensrud|sørøst|NSR:StopPlace:5759|NSR:StopPlace:5772 | US | US | US | 0/3 |
| mortensrud|sørøst|NSR:StopPlace:5761|NSR:StopPlace:5759 | US | US | US | 0/3 |
| mortensrud|sørøst|NSR:StopPlace:5761|NSR:StopPlace:5766 | US | US | US | 0/3 |
| mortensrud|sørøst|NSR:StopPlace:5764|NSR:StopPlace:5759 | US | US | US | 0/3 |
| mortensrud|sørøst|NSR:StopPlace:5764|NSR:StopPlace:5766 | US | US | US | 0/3 |
| mortensrud|sørøst|NSR:StopPlace:5766|NSR:StopPlace:5759 | US | US | US | 0/3 |
| mortensrud|sørøst|NSR:StopPlace:5769|NSR:StopPlace:5759 | US | US | US | 0/3 |
| mortensrud|sørøst|NSR:StopPlace:5772|NSR:StopPlace:5759 | US | US | US | 0/3 |
| mortensrud|vest|NSR:StopPlace:59635|NSR:StopPlace:6662 | US | US | US | 0/3 |
| mortensrud|vest|NSR:StopPlace:59635|NSR:StopPlace:6663 | US | US | US | 0/3 |
| mortensrud|vest|NSR:StopPlace:59635|NSR:StopPlace:6664 | US | US | US | 0/3 |
| mortensrud|vest|NSR:StopPlace:59635|NSR:StopPlace:6726 | US | US | US | 0/3 |
| mortensrud|vest|NSR:StopPlace:6662|NSR:StopPlace:59635 | US | US | US | 0/3 |
| mortensrud|vest|NSR:StopPlace:6662|NSR:StopPlace:6726 | US | US | US | 0/3 |
| mortensrud|vest|NSR:StopPlace:6663|NSR:StopPlace:59635 | US | US | US | 0/3 |
| mortensrud|vest|NSR:StopPlace:6663|NSR:StopPlace:6726 | US | US | US | 0/3 |
| mortensrud|vest|NSR:StopPlace:6664|NSR:StopPlace:59635 | US | US | US | 0/3 |
| mortensrud|vest|NSR:StopPlace:6726|NSR:StopPlace:59635 | US | US | US | 0/3 |
| mortensrud|vest|NSR:StopPlace:6726|NSR:StopPlace:6662 | US | US | US | 0/3 |
| mortensrud|vest|NSR:StopPlace:6726|NSR:StopPlace:6663 | US | US | US | 0/3 |
| ranheim|nordvest|NSR:StopPlace:42157|NSR:StopPlace:60260 | US | US | US | 0/3 |
| ranheim|nordvest|NSR:StopPlace:60260|NSR:StopPlace:42157 | US | US | US | 0/3 |
| ranheim|øst|NSR:StopPlace:41941|NSR:StopPlace:42380 | US | US | US | 0/3 |
| ranheim|øst|NSR:StopPlace:41941|NSR:StopPlace:42387 | US | US | US | 0/3 |
| ranheim|øst|NSR:StopPlace:41943|NSR:StopPlace:42380 | US | US | US | 0/3 |
| ranheim|øst|NSR:StopPlace:42166|NSR:StopPlace:42380 | US | US | US | 0/3 |
| ranheim|øst|NSR:StopPlace:42166|NSR:StopPlace:42387 | US | US | US | 0/3 |
| ranheim|øst|NSR:StopPlace:42380|NSR:StopPlace:41941 | US | US | US | 0/3 |
| ranheim|øst|NSR:StopPlace:42380|NSR:StopPlace:41943 | US | US | US | 0/3 |
| ranheim|øst|NSR:StopPlace:42380|NSR:StopPlace:42166 | US | US | US | 0/3 |
| ranheim|øst|NSR:StopPlace:42380|NSR:StopPlace:42387 | US | US | US | 0/3 |
| ranheim|øst|NSR:StopPlace:42387|NSR:StopPlace:41941 | US | US | US | 0/3 |
| ranheim|øst|NSR:StopPlace:42387|NSR:StopPlace:42166 | US | US | US | 0/3 |
| ranheim|øst|NSR:StopPlace:42387|NSR:StopPlace:42380 | US | US | US | 0/3 |
| ranheim|sørvest|NSR:StopPlace:41636|NSR:StopPlace:43028 | – | – | US | 0/1 |
| ranheim|sørvest|NSR:StopPlace:41636|NSR:StopPlace:43149 | – | – | US | 0/1 |
| ranheim|sørvest|NSR:StopPlace:41636|NSR:StopPlace:43301 | – | – | US | 0/1 |
| ranheim|sørvest|NSR:StopPlace:41800|NSR:StopPlace:43858 | IKKE **GJ** | IKKE **GJ** | – | 0/2 |
| ranheim|sørvest|NSR:StopPlace:41800|NSR:StopPlace:61282 | – | IKKE **GJ** | – | 0/1 |
| ranheim|sørvest|NSR:StopPlace:42751|NSR:StopPlace:43858 | US | – | – | 0/1 |
| ranheim|sørvest|NSR:StopPlace:42751|NSR:StopPlace:61276 | US | – | – | 0/1 |
| ranheim|sørvest|NSR:StopPlace:42751|NSR:StopPlace:61282 | US | – | – | 0/1 |
| ranheim|sørvest|NSR:StopPlace:43028|NSR:StopPlace:41636 | – | – | US | 0/1 |
| ranheim|sørvest|NSR:StopPlace:43028|NSR:StopPlace:43149 | – | – | US | 0/1 |
| ranheim|sørvest|NSR:StopPlace:43028|NSR:StopPlace:43301 | – | – | US | 0/1 |
| ranheim|sørvest|NSR:StopPlace:43149|NSR:StopPlace:41636 | – | – | US | 0/1 |
| ranheim|sørvest|NSR:StopPlace:43149|NSR:StopPlace:43028 | – | – | US | 0/1 |
| ranheim|sørvest|NSR:StopPlace:43149|NSR:StopPlace:43301 | – | – | US | 0/1 |
| ranheim|sørvest|NSR:StopPlace:43301|NSR:StopPlace:41636 | – | – | US | 0/1 |
| ranheim|sørvest|NSR:StopPlace:43301|NSR:StopPlace:43028 | – | – | US | 0/1 |
| ranheim|sørvest|NSR:StopPlace:43301|NSR:StopPlace:43149 | – | – | US | 0/1 |
| ranheim|sørvest|NSR:StopPlace:43858|NSR:StopPlace:41800 | IKKE **GJ** | IKKE **GJ** | – | 0/2 |
| ranheim|sørvest|NSR:StopPlace:43858|NSR:StopPlace:61276 | IKKE **GJ** | IKKE **GJ** | – | 0/2 |
| ranheim|sørvest|NSR:StopPlace:43858|NSR:StopPlace:61282 | IKKE **GJ** | IKKE **GJ** | – | 0/2 |
| ranheim|sørvest|NSR:StopPlace:61276|NSR:StopPlace:42751 | IKKE **GJ** | – | – | 0/1 |
| ranheim|sørvest|NSR:StopPlace:61276|NSR:StopPlace:43858 | IKKE **GJ** | IKKE **GJ** | – | 0/2 |
| ranheim|sørvest|NSR:StopPlace:61276|NSR:StopPlace:61282 | IKKE **GJ** | IKKE **GJ** | – | 0/2 |
| ranheim|sørvest|NSR:StopPlace:61282|NSR:StopPlace:41800 | – | IKKE **GJ** | – | 0/1 |
| ranheim|sørvest|NSR:StopPlace:61282|NSR:StopPlace:43858 | IKKE **GJ** | IKKE **GJ** | – | 0/2 |
| ranheim|sørvest|NSR:StopPlace:61282|NSR:StopPlace:61276 | IKKE **GJ** | IKKE **GJ** | – | 0/2 |
| ranheim|vest|NSR:StopPlace:41813|NSR:StopPlace:42315 | US | US | US | 0/3 |
| ranheim|vest|NSR:StopPlace:41813|NSR:StopPlace:44021 | US | US | US | 0/3 |
| ranheim|vest|NSR:StopPlace:42315|NSR:StopPlace:41813 | US | US | US | 0/3 |
| ranheim|vest|NSR:StopPlace:42315|NSR:StopPlace:44021 | US | US | US | 0/3 |
| ranheim|vest|NSR:StopPlace:44021|NSR:StopPlace:41813 | US | US | US | 0/3 |
| ranheim|vest|NSR:StopPlace:44021|NSR:StopPlace:42315 | US | US | US | 0/3 |

## 3. Realismegrenser: hvilke pakker inkluderes/ekskluderes ved alternative grenser (analysemodus, alle verdier finnes)

| grense | GJ | USIKKER | IKKE | inkludert mot standard | ekskludert mot standard |
|---|---|---|---|---|---|

Verdier for komplette kjeder (analysemodus): 

## 5. Lunsjkandidater og kandidater som ikke ble kontrollert (per kjøring)

| dato | modus | pakker | lunsjsøk gjort | søk sparte (avbrutt før lunsj) | kandidater (sum) | kontrollert | ikke kontrollert |
|---|---|---|---|---|---|---|---|
| 2026-12-09 | progressiv | 96 | 90 | 6 | 357 | 145 | 3 |
| 2026-12-12 | progressiv | 96 | 90 | 6 | 302 | 135 | 9 |
| 2026-12-15 | progressiv | 96 | 94 | 2 | 309 | 121 | 0 |

## 6. API-kall og responstid per kjøring (kall / feil / mangler / sum ms / maks ms / antatte cachetreff <15 ms)

| dato | modus | retninger | opplevelser | steder | gå | kollektiv | varighet s |
|---|---|---|---|---|---|---|---|
| 2026-12-09 | progressiv | 2/0/0/5323/3456/0 | 43/0/0/94663/10003/0 | 77/0/0/88182/10001/1 | 222/0/0/332337/4007/0 | 297/0/0/129822/2906/0 | 230 |
| 2026-12-12 | progressiv | 2/0/0/3490/1875/0 | 41/0/0/39323/1957/0 | 78/0/0/6188/643/66 | 219/0/0/445542/4005/0 | 321/0/0/118687/904/0 | 220 |
| 2026-12-15 | progressiv | 2/0/0/4119/2131/0 | 43/0/0/61231/5523/0 | 76/0/0/3530/506/69 | 194/0/0/328554/4007/0 | 303/0/0/118491/1171/0 | 196 |

Sum alle kjøringer: retninger 6 kall (snitt 2155 ms, 0 feil) · opplevelser 127 kall (snitt 1537 ms, 0 feil) · steder 231 kall (snitt 424 ms, 0 feil) · gå 635 kall (snitt 1742 ms, 0 feil) · kollektiv 921 kall (snitt 398 ms, 0 feil)

## 7. Pakker (standardmodus)
- 2026-12-09 mortensrud sørøst V1: **USIKKER** (PAKKE_USIKKER) 262 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 82 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 mortensrud nordøst V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 340 min, lunsj Smakshuset; ingen årsaker
- 2026-12-09 mortensrud nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 85 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 mortensrud nordøst V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 333 min, lunsj Burger King; ingen årsaker
- 2026-12-09 mortensrud sørøst V3: **USIKKER** (PAKKE_USIKKER) 277 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud vest V1: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 82 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 mortensrud sørøst V1: **USIKKER** (PAKKE_USIKKER) 262 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud nordøst V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 335 min, lunsj Egon Lørenskog; ingen årsaker
- 2026-12-09 mortensrud vest V3: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 84 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 mortensrud sørøst V3: **USIKKER** (PAKKE_USIKKER) 256 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud nordøst V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 331 min, lunsj Burger King; ingen årsaker
- 2026-12-09 mortensrud vest V1: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud vest V3: **USIKKER** (PAKKE_USIKKER) 266 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud nordøst V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 214 min, lunsj Sanremo Restaurant & Pizzeria, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-09 mortensrud sørøst V1: **USIKKER** (PAKKE_USIKKER) 262 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud nordøst V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 60 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-09 mortensrud sørøst V3: **USIKKER** (PAKKE_USIKKER) 256 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud nordvest V3: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Fjordvogna; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 85 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 mortensrud vest V1: **USIKKER** (PAKKE_USIKKER) 281 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 84 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 mortensrud vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 87 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 mortensrud vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 86 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 mortensrud vest V3: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud nordvest V1: **USIKKER** (PAKKE_USIKKER) 281 min, lunsj Fjordvogna; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud sørøst V1: **USIKKER** (PAKKE_USIKKER) 262 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud sørøst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 92 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 mortensrud nordøst V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 335 min, lunsj Sanremo Restaurant & Pizzeria; ingen årsaker
- 2026-12-09 mortensrud nordøst V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 215 min, lunsj Burger King, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-09 mortensrud nordøst V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 60 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-09 mortensrud sørøst V3: **USIKKER** (PAKKE_USIKKER) 256 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud nordøst V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 333 min, lunsj Burger King; ingen årsaker
- 2026-12-09 mortensrud vest V1: **USIKKER** (PAKKE_USIKKER) 286 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 87 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 mortensrud nordvest V3: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Fjordvogna; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 90 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 mortensrud sørøst V1: **USIKKER** (PAKKE_USIKKER) 262 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud sørøst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 83 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 mortensrud nordvest V3: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Fjordvogna; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud sørøst V3: **USIKKER** (PAKKE_USIKKER) 256 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud nordvest V1: **USIKKER** (PAKKE_USIKKER) 281 min, lunsj Fjordvogna; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud vest V3: **USIKKER** (PAKKE_USIKKER) 296 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud nordvest V1: **USIKKER** (PAKKE_USIKKER) 281 min, lunsj Fjordvogna; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud nordøst V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 320 min, lunsj Cardamom; ingen årsaker
- 2026-12-09 mortensrud nordøst V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 205 min, lunsj Burger King, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim vest V1: **USIKKER** (PAKKE_USIKKER) 270 min, lunsj Pizzabakeren Ranheim; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 80 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 88 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 158 min, lunsj Pizzabakeren Ranheim; TOMT_RESULTAT_ENTUR, ÅPNINGSTID_UKJENT_MÅLTID, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim sørvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 206 min, lunsj Bartepizza Sorgenfri, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim vest V1: **USIKKER** (PAKKE_USIKKER) 290 min, lunsj SiT Kafe Rotvoll; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 80 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim vest V1: **USIKKER** (PAKKE_USIKKER) 270 min, lunsj Pizzabakeren Ranheim; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 ranheim nordvest V1: **USIKKER** (PAKKE_USIKKER) 280 min, lunsj Pizzabakeren Ranheim; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 ranheim nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 278 min, lunsj Café Benoni; ingen årsaker
- 2026-12-09 ranheim sørvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 216 min, lunsj Flor Kafé, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, ÅPNINGSTID_IKKE_TOLKBAR_MÅLTID, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim sørvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 208 min, lunsj Bartepizza Sorgenfri, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim sørvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 58 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 88 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim vest V1: **USIKKER** (PAKKE_USIKKER) 260 min, lunsj SiT Kafe Rotvoll; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 80 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 302 min, lunsj Café Benoni; ingen årsaker
- 2026-12-09 ranheim sørvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 212 min, lunsj Flor Kafé, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, ÅPNINGSTID_IKKE_TOLKBAR_MÅLTID, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim sørvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 58 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 88 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim vest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 250 min, lunsj IKEA Leangen Restaurant; ingen årsaker
- 2026-12-09 ranheim nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 278 min, lunsj Café Benoni; ingen årsaker
- 2026-12-09 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 88 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim vest V1: **USIKKER** (PAKKE_USIKKER) 302 min, lunsj SiT Kafe Rotvoll; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 ranheim vest V1: **USIKKER** (PAKKE_USIKKER) 270 min, lunsj SiT Kafe Rotvoll; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 ranheim nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 278 min, lunsj Café Benoni; ingen årsaker
- 2026-12-09 ranheim sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 127 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 285 min, lunsj Café Benoni; ingen årsaker
- 2026-12-09 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 86 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 80 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim vest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 250 min, lunsj IKEA Leangen Restaurant; ingen årsaker
- 2026-12-09 ranheim nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 280 min, lunsj Café Benoni; ingen årsaker
- 2026-12-09 ranheim vest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 260 min, lunsj IKEA Leangen Restaurant; ingen årsaker
- 2026-12-09 ranheim nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 278 min, lunsj Cafe Mocca; ingen årsaker
- 2026-12-09 ranheim sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 127 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 88 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim vest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 280 min, lunsj IKEA Leangen Restaurant; ingen årsaker
- 2026-12-09 ranheim nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 278 min, lunsj Café Benoni; ingen årsaker
- 2026-12-09 ranheim sørvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 217 min, lunsj Bartepizza Sorgenfri, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim sørvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 58 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 86 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 127 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim sørvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 67 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim vest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 280 min, lunsj IKEA Leangen Restaurant; ingen årsaker
- 2026-12-09 ranheim nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 270 min, lunsj Café Benoni; ingen årsaker
- 2026-12-09 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 88 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 302 min, lunsj Cafe Mocca; ingen årsaker
- 2026-12-09 ranheim vest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 260 min, lunsj IKEA Leangen Restaurant; ingen årsaker
- 2026-12-12 mortensrud nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 82 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 mortensrud nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 85 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 mortensrud sørøst V1: **USIKKER** (PAKKE_USIKKER) 284 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud sørøst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) – min; TOMT_INGEN_AVGANG_ETTER_KLAR_TID, KJEDE_UFULLSTENDIG
- 2026-12-12 mortensrud sør V1: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Pizzabakeren Kolbotn; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud vest V1: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 82 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 mortensrud sørøst V1: **USIKKER** (PAKKE_USIKKER) 284 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud sør V1: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Pizzabakeren Kolbotn; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud vest V3: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 84 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 mortensrud sør V1: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Pizzabakeren Kolbotn; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud vest V1: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud sørøst V3: **USIKKER** (PAKKE_USIKKER) 256 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud vest V3: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud sør V1: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Pizzabakeren Kolbotn; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud sørøst V1: **USIKKER** (PAKKE_USIKKER) 284 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud sørøst V3: **USIKKER** (PAKKE_USIKKER) 256 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud vest V1: **USIKKER** (PAKKE_USIKKER) 286 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 87 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 mortensrud sør V1: **USIKKER** (PAKKE_USIKKER) 286 min, lunsj Pizzabakeren Kolbotn; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud sør V1: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Pizzabakeren Kolbotn; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud nordvest V3: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Fjordvogna; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 86 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 mortensrud nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 85 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 mortensrud nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 84 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 mortensrud vest V3: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud sør V1: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Pizzabakeren Kolbotn; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud sør V3: **USIKKER** (PAKKE_USIKKER) 286 min, lunsj Pizzabakeren Kolbotn; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud sørøst V1: **USIKKER** (PAKKE_USIKKER) 284 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud sørøst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) – min; TOMT_INGEN_AVGANG_ETTER_KLAR_TID, KJEDE_UFULLSTENDIG
- 2026-12-12 mortensrud sørøst V3: **USIKKER** (PAKKE_USIKKER) 256 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud nordvest V1: **USIKKER** (PAKKE_USIKKER) 286 min, lunsj Fjordvogna; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud vest V1: **USIKKER** (PAKKE_USIKKER) 286 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 87 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 mortensrud sørøst V1: **USIKKER** (PAKKE_USIKKER) 284 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud sør V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 301 min, lunsj Kolbotn Sushi & Wok Express; ingen årsaker
- 2026-12-12 mortensrud sør V1: **USIKKER** (PAKKE_USIKKER) 286 min, lunsj Pizzabakeren Kolbotn; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud nordvest V3: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Fjordvogna; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 90 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 mortensrud sørøst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 83 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 mortensrud sør V3: **USIKKER** (PAKKE_USIKKER) 286 min, lunsj Pizzabakeren Kolbotn; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud nordvest V3: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Fjordvogna; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud sørøst V3: **USIKKER** (PAKKE_USIKKER) 256 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud vest V3: **USIKKER** (PAKKE_USIKKER) 301 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud nordvest V1: **USIKKER** (PAKKE_USIKKER) 286 min, lunsj Fjordvogna; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud sør V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 301 min, lunsj Kolbotn Sushi & Wok Express; ingen årsaker
- 2026-12-12 mortensrud nordvest V1: **USIKKER** (PAKKE_USIKKER) 286 min, lunsj Fjordvogna; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 80 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 89 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim sørvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 204 min, lunsj Bartepizza Sorgenfri, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim vest V1: **USIKKER** (PAKKE_USIKKER) 268 min, lunsj Pizzabakeren Ranheim; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 ranheim vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 165 min, lunsj SiT Kafe Rotvoll; TOMT_RESULTAT_ENTUR, ÅPNINGSTID_UKJENT_MÅLTID, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 158 min, lunsj Pizzabakeren Ranheim; TOMT_RESULTAT_ENTUR, ÅPNINGSTID_UKJENT_MÅLTID, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 80 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim vest V1: **USIKKER** (PAKKE_USIKKER) 268 min, lunsj Pizzabakeren Ranheim; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 ranheim sørvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 214 min, lunsj Flor Kafé, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, ÅPNINGSTID_IKKE_TOLKBAR_MÅLTID, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim sørvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 206 min, lunsj Bartepizza Sorgenfri, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim nordvest V1: **USIKKER** (PAKKE_USIKKER) 253 min, lunsj Pizzabakeren Ranheim; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 ranheim sørvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 56 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 92 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim vest V1: **USIKKER** (PAKKE_USIKKER) 268 min, lunsj SiT Kafe Rotvoll; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 ranheim nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 288 min, lunsj Café Benoni; ingen årsaker
- 2026-12-12 ranheim nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 278 min, lunsj Café Benoni; ingen årsaker
- 2026-12-12 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 80 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 89 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim sørvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 215 min, lunsj Bartepizza Sorgenfri, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim vest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 248 min, lunsj IKEA Leangen Restaurant; ingen årsaker
- 2026-12-12 ranheim nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 288 min, lunsj Café Benoni; ingen årsaker
- 2026-12-12 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 92 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim vest V1: **USIKKER** (PAKKE_USIKKER) 278 min, lunsj SiT Kafe Rotvoll; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 ranheim vest V1: **USIKKER** (PAKKE_USIKKER) 268 min, lunsj SiT Kafe Rotvoll; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 ranheim sørvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 210 min, lunsj Flor Kafé, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, ÅPNINGSTID_IKKE_TOLKBAR_MÅLTID, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim sørvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 56 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 288 min, lunsj Café Benoni; ingen årsaker
- 2026-12-12 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 91 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim sørvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 65 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 268 min, lunsj Café Benoni; ingen årsaker
- 2026-12-12 ranheim vest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 248 min, lunsj IKEA Leangen Restaurant; ingen årsaker
- 2026-12-12 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 80 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 278 min, lunsj Café Benoni; ingen årsaker
- 2026-12-12 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 89 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim sørvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 338 min, lunsj Big Bite City Syd; ingen årsaker
- 2026-12-12 ranheim vest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 258 min, lunsj IKEA Leangen Restaurant; ingen årsaker
- 2026-12-12 ranheim vest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 278 min, lunsj IKEA Leangen Restaurant; ingen årsaker
- 2026-12-12 ranheim nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 288 min, lunsj Cafe Mocca; ingen årsaker
- 2026-12-12 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 91 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim vest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 268 min, lunsj IKEA Leangen Restaurant; ingen årsaker
- 2026-12-12 ranheim sørvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 225 min, lunsj Flor Kafé, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, ÅPNINGSTID_IKKE_TOLKBAR_MÅLTID, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim sørvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 65 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 288 min, lunsj Café Benoni; ingen årsaker
- 2026-12-12 ranheim nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 268 min, lunsj Café Benoni; ingen årsaker
- 2026-12-12 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 100 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim vest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 258 min, lunsj IKEA Leangen Restaurant; ingen årsaker
- 2026-12-12 ranheim sørvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 338 min, lunsj Big Bite City Syd; ingen årsaker
- 2026-12-12 ranheim nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 298 min, lunsj Cafe Mocca; ingen årsaker
- 2026-12-15 mortensrud nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 82 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 mortensrud nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 85 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 mortensrud sørøst V1: **USIKKER** (PAKKE_USIKKER) 262 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud nordøst V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 340 min, lunsj Smakshuset; ingen årsaker
- 2026-12-15 mortensrud sørøst V3: **USIKKER** (PAKKE_USIKKER) 277 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud nordøst V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 333 min, lunsj Burger King; ingen årsaker
- 2026-12-15 mortensrud vest V1: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 82 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 mortensrud sørøst V1: **USIKKER** (PAKKE_USIKKER) 262 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud nordøst V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 335 min, lunsj Egon Lørenskog; ingen årsaker
- 2026-12-15 mortensrud vest V3: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud sørøst V3: **USIKKER** (PAKKE_USIKKER) 256 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 84 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 mortensrud nordøst V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 331 min, lunsj Burger King; ingen årsaker
- 2026-12-15 mortensrud vest V1: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud vest V3: **USIKKER** (PAKKE_USIKKER) 266 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud sørøst V1: **USIKKER** (PAKKE_USIKKER) 262 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud sørøst V3: **USIKKER** (PAKKE_USIKKER) 256 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud vest V1: **USIKKER** (PAKKE_USIKKER) 281 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 87 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 mortensrud nordøst V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 214 min, lunsj Sanremo Restaurant & Pizzeria, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-15 mortensrud nordøst V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 60 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-15 mortensrud nordvest V3: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Fjordvogna; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 86 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 mortensrud nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 85 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 mortensrud nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 84 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 mortensrud vest V3: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud nordøst V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 335 min, lunsj Sanremo Restaurant & Pizzeria; ingen årsaker
- 2026-12-15 mortensrud nordøst V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 215 min, lunsj Burger King, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-15 mortensrud nordvest V1: **USIKKER** (PAKKE_USIKKER) 281 min, lunsj Fjordvogna; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud sørøst V1: **USIKKER** (PAKKE_USIKKER) 262 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud nordøst V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 60 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-15 mortensrud sørøst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 92 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 mortensrud sørøst V3: **USIKKER** (PAKKE_USIKKER) 256 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud nordøst V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 333 min, lunsj Burger King; ingen årsaker
- 2026-12-15 mortensrud vest V1: **USIKKER** (PAKKE_USIKKER) 286 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 87 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 mortensrud sørøst V1: **USIKKER** (PAKKE_USIKKER) 262 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud nordvest V3: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Fjordvogna; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 90 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 mortensrud sørøst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 83 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 mortensrud nordøst V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 320 min, lunsj Cardamom; ingen årsaker
- 2026-12-15 mortensrud nordvest V3: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Fjordvogna; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud nordøst V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 205 min, lunsj Burger King, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-15 mortensrud sørøst V3: **USIKKER** (PAKKE_USIKKER) 256 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud vest V3: **USIKKER** (PAKKE_USIKKER) 296 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud nordvest V1: **USIKKER** (PAKKE_USIKKER) 281 min, lunsj Fjordvogna; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud nordvest V1: **USIKKER** (PAKKE_USIKKER) 281 min, lunsj Fjordvogna; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 80 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 ranheim sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 102 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 88 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 ranheim sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 103 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 ranheim vest V1: **USIKKER** (PAKKE_USIKKER) 270 min, lunsj Pizzabakeren Ranheim; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 ranheim nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 158 min, lunsj Pizzabakeren Ranheim; TOMT_RESULTAT_ENTUR, ÅPNINGSTID_UKJENT_MÅLTID, KJEDE_UFULLSTENDIG
- 2026-12-15 ranheim sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 102 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 80 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-15 ranheim vest V1: **USIKKER** (PAKKE_USIKKER) 290 min, lunsj SiT Kafe Rotvoll; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 ranheim nordvest V1: **USIKKER** (PAKKE_USIKKER) 280 min, lunsj Pizzabakeren Ranheim; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 ranheim vest V1: **USIKKER** (PAKKE_USIKKER) 270 min, lunsj Pizzabakeren Ranheim; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 ranheim sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 103 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 88 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-15 ranheim vest V1: **USIKKER** (PAKKE_USIKKER) 260 min, lunsj SiT Kafe Rotvoll; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 ranheim nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 278 min, lunsj Café Benoni; ingen årsaker
- 2026-12-15 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 80 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-15 ranheim nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 302 min, lunsj Café Benoni; ingen årsaker
- 2026-12-15 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 88 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-15 ranheim sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 102 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-15 ranheim sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 103 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 ranheim vest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 250 min, lunsj IKEA Leangen Restaurant; ingen årsaker
- 2026-12-15 ranheim nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 278 min, lunsj Café Benoni; ingen årsaker
- 2026-12-15 ranheim sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 103 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 88 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-15 ranheim vest V1: **USIKKER** (PAKKE_USIKKER) 302 min, lunsj SiT Kafe Rotvoll; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 ranheim nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 278 min, lunsj Café Benoni; ingen årsaker
- 2026-12-15 ranheim vest V1: **USIKKER** (PAKKE_USIKKER) 270 min, lunsj SiT Kafe Rotvoll; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 86 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-15 ranheim nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 285 min, lunsj Café Benoni; ingen årsaker
- 2026-12-15 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 80 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-15 ranheim vest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 250 min, lunsj IKEA Leangen Restaurant; ingen årsaker
- 2026-12-15 ranheim nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 280 min, lunsj Café Benoni; ingen årsaker
- 2026-12-15 ranheim sørvest V1: **USIKKER** (PAKKE_USIKKER) 322 min, lunsj Cafe-sito Dragvoll; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 88 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-15 ranheim sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 103 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-15 ranheim vest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 260 min, lunsj IKEA Leangen Restaurant; ingen årsaker
- 2026-12-15 ranheim vest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 280 min, lunsj IKEA Leangen Restaurant; ingen årsaker
- 2026-12-15 ranheim sørvest V1: **USIKKER** (PAKKE_USIKKER) 302 min, lunsj Cafe-sito Dragvoll; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 ranheim nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 278 min, lunsj Cafe Mocca; ingen årsaker
- 2026-12-15 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 86 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-15 ranheim sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 103 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-15 ranheim nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 278 min, lunsj Café Benoni; ingen årsaker
- 2026-12-15 ranheim vest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 280 min, lunsj IKEA Leangen Restaurant; ingen årsaker
- 2026-12-15 ranheim nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 270 min, lunsj Café Benoni; ingen årsaker
- 2026-12-15 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 88 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-15 ranheim sørvest V1: **USIKKER** (PAKKE_USIKKER) 302 min, lunsj Cafe-sito Dragvoll; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 ranheim vest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 260 min, lunsj IKEA Leangen Restaurant; ingen årsaker
- 2026-12-15 ranheim nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 302 min, lunsj Cafe Mocca; ingen årsaker

## 10. Avkastning av parbudsjettet (ulike gjennomførbare opplevelsespar blant de k første pakkene per retning)

| k | 2 | 4 | 6 | 8 | 12 |
|---|---|---|---|---|---|
| ulike gjennomførbare | 2 | 5 | 11 | 11 | 16 |

Første gjennomførbare pakke kom senest som nr. 9 i en retning.

## 11. Progressivt søk (B4): tid og kall til første gjennomførbare, mot samme søk uten ressursgrenser

| dato | start | første gjennomførbare | total tid | kall | pakker | stoppet av | tilstand | uten ressursgrenser (første; total) |
|---|---|---|---|---|---|---|---|---|
| 2026-12-09 ons | mortensrud | pakke 3, 16.6 s, 52 kall | 104.4 s | 310 | 48 | fullført | GJENNOMFØRBARE_FUNNET | – |
| 2026-12-09 ons | ranheim | pakke 10, 63.7 s, 138 kall | 125.5 s | 331 | 48 | fullført | GJENNOMFØRBARE_FUNNET | – |
| 2026-12-12 lør | mortensrud | pakke 37, 88.6 s, 287 kall | 100.6 s | 338 | 48 | fullført | GJENNOMFØRBARE_FUNNET | – |
| 2026-12-12 lør | ranheim | pakke 15, 70.0 s, 151 kall | 119.4 s | 323 | 48 | fullført | GJENNOMFØRBARE_FUNNET | – |
| 2026-12-15 tir | mortensrud | pakke 4, 20.9 s, 64 kall | 94.4 s | 310 | 48 | fullført | GJENNOMFØRBARE_FUNNET | – |
| 2026-12-15 tir | ranheim | pakke 15, 56.1 s, 134 kall | 101.9 s | 308 | 48 | fullført | GJENNOMFØRBARE_FUNNET | – |

## 12. Hurtigbuffer: treff og bom per kilde (progressive søk)

| dato | start | opplevelser | steder | gå | kollektiv | nettverkskall spart |
|---|---|---|---|---|---|---|
| 2026-12-09 | mortensrud | 0/22 | 98/138 | 148/244 | 55/206 | 301 |
| 2026-12-09 | ranheim | 0/21 | 95/132 | 129/255 | 40/186 | 264 |
| 2026-12-12 | mortensrud | 0/21 | 97/138 | 161/262 | 55/229 | 313 |
| 2026-12-12 | ranheim | 0/20 | 95/132 | 125/243 | 44/191 | 264 |
| 2026-12-15 | mortensrud | 0/22 | 98/138 | 148/244 | 55/206 | 301 |
| 2026-12-15 | ranheim | 0/21 | 108/144 | 111/209 | 41/193 | 260 |

## 8. Dekning per start og dato (standardmodus)

| dato | start | identifiserte par | undersøkt | bevist avvist via stopp | uten kombinasjon | ikke undersøkt | årsaker (ikke undersøkt) | utfall (undersøkte) | grad |
|---|---|---|---|---|---|---|---|---|---|
| 2026-12-09 | mortensrud | 170308 | 48 | 0 | 9 | 170251 | BUDSJETT_RETNING 33828, BUDSJETT_STOPP 136256, BUDSJETT_PAR 167 | GJENNOMFØRBAR 7, PAKKE_USIKKER 24, IKKE_GJENNOMFØRBAR 5, MANGLENDE_DATAGRUNNLAG 12 | 0 |
| 2026-12-09 | ranheim | 51660 | 48 | 0 | 6 | 51606 | BUDSJETT_RETNING 17604, BUDSJETT_STOPP 33832, BUDSJETT_PAR 170 | GJENNOMFØRBAR 16, PAKKE_USIKKER 7, IKKE_GJENNOMFØRBAR 9, MANGLENDE_DATAGRUNNLAG 16 | 0.001 |
| 2026-12-12 | mortensrud | 196320 | 48 | 0 | 6 | 196266 | BUDSJETT_RETNING 51058, BUDSJETT_STOPP 145038, BUDSJETT_PAR 170 | GJENNOMFØRBAR 2, PAKKE_USIKKER 33, MANGLENDE_DATAGRUNNLAG 13 | 0 |
| 2026-12-12 | ranheim | 28530 | 48 | 0 | 0 | 28482 | BUDSJETT_RETNING 5486, BUDSJETT_STOPP 22820, BUDSJETT_PAR 176 | GJENNOMFØRBAR 18, PAKKE_USIKKER 6, IKKE_GJENNOMFØRBAR 10, MANGLENDE_DATAGRUNNLAG 14 | 0.002 |
| 2026-12-15 | mortensrud | 217190 | 48 | 0 | 9 | 217133 | BUDSJETT_RETNING 33828, BUDSJETT_STOPP 183138, BUDSJETT_PAR 167 | GJENNOMFØRBAR 7, PAKKE_USIKKER 24, IKKE_GJENNOMFØRBAR 5, MANGLENDE_DATAGRUNNLAG 12 | 0 |
| 2026-12-15 | ranheim | 52490 | 48 | 0 | 4 | 52438 | BUDSJETT_RETNING 17630, BUDSJETT_STOPP 34636, BUDSJETT_PAR 172 | GJENNOMFØRBAR 16, PAKKE_USIKKER 10, MANGLENDE_DATAGRUNNLAG 22 | 0.001 |

## 9. Kostnad per start og dato (kall per kilde)

| dato | start | retninger | opplevelser | steder | gå | kollektiv | sum kall | sum ms |
|---|---|---|---|---|---|---|---|---|
| 2026-12-09 | mortensrud | 1 | 22 | 40 | 96 | 151 | 310 | 271300 |
| 2026-12-09 | ranheim | 1 | 21 | 37 | 126 | 146 | 331 | 379030 |
| 2026-12-12 | mortensrud | 1 | 21 | 41 | 101 | 174 | 338 | 263074 |
| 2026-12-12 | ranheim | 1 | 20 | 37 | 118 | 147 | 323 | 350160 |
| 2026-12-15 | mortensrud | 1 | 22 | 40 | 96 | 151 | 310 | 236106 |
| 2026-12-15 | ranheim | 1 | 21 | 36 | 98 | 152 | 308 | 279823 |
