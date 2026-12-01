# Opplevelsespakker — utvalgsmodell, live-resultat (rutetid, ikke sanntid)

CI-run 46593049336, 1.12.2026, TZ=Europe/Oslo, standardbudsjett (`scenario.utvalg`) og uendrede grenser. Rått opptak: `tests/fixtures/pakker/live-utvalg-2026-12-01.json.gz`. Tolkning i `docs/pakker.md` §16.


Standardgrenser: {"maksUtreiseMin":90,"maksVentMin":60,"maksTotalMin":480}. Analysemodus: grenser av, lunsj-kontrollgrense 20. scenarioantakelser — ikke målt eller bekreftet.

## 1. Resultat per dato og startpunkt (standardmodus)

| dato | ukedag | startpunkt | tilstand | dekning (undersøkt/identifisert, grad) | pakker (GJ/US/IKKE/KNK) | kall |
|---|---|---|---|---|---|---|
| 2026-12-05 | lørdag | mortensrud | GJENNOMFØRBARE_FUNNET | UFULLSTENDIG 65/196438 (0) | 48 (2/46/0/0) | 662 |
| 2026-12-05 | lørdag | nesttun | GJENNOMFØRBARE_FUNNET | UFULLSTENDIG 72/32174 (0.002) | 46 (22/16/8/0) | 479 |
| 2026-12-05 | lørdag | ranheim | GJENNOMFØRBARE_FUNNET | UFULLSTENDIG 110/33478 (0.003) | 48 (16/28/4/0) | 541 |
| 2026-12-05 | lørdag | tretten | GJENNOMFØRBARE_FUNNET | UFULLSTENDIG 138/17438 (0.008) | 14 (4/5/5/0) | 230 |
| 2026-12-09 | onsdag | mortensrud | GJENNOMFØRBARE_FUNNET | UFULLSTENDIG 85/160816 (0.001) | 48 (7/36/5/0) | 621 |
| 2026-12-09 | onsdag | nesttun | GJENNOMFØRBARE_FUNNET | UFULLSTENDIG 46/54574 (0.001) | 46 (22/16/8/0) | 479 |
| 2026-12-09 | onsdag | ranheim | GJENNOMFØRBARE_FUNNET | UFULLSTENDIG 127/51660 (0.002) | 48 (16/23/9/0) | 606 |
| 2026-12-09 | onsdag | tretten | KUN_USIKRE_PAKKER | UFULLSTENDIG 111/27066 (0.004) | 26 (0/21/5/0) | 157 |
| 2026-12-12 | lørdag | mortensrud | GJENNOMFØRBARE_FUNNET | UFULLSTENDIG 65/196320 (0) | 48 (2/46/0/0) | 662 |
| 2026-12-12 | lørdag | nesttun | GJENNOMFØRBARE_FUNNET | UFULLSTENDIG 72/32174 (0.002) | 46 (22/16/8/0) | 479 |
| 2026-12-12 | lørdag | ranheim | GJENNOMFØRBARE_FUNNET | UFULLSTENDIG 96/28530 (0.003) | 48 (18/20/10/0) | 599 |
| 2026-12-12 | lørdag | tretten | GJENNOMFØRBARE_FUNNET | UFULLSTENDIG 138/21164 (0.007) | 14 (5/6/3/0) | 230 |
| 2026-12-15 | tirsdag | mortensrud | GJENNOMFØRBARE_FUNNET | UFULLSTENDIG 85/229088 (0) | 48 (7/36/5/0) | 621 |
| 2026-12-15 | tirsdag | nesttun | GJENNOMFØRBARE_FUNNET | UFULLSTENDIG 46/57550 (0.001) | 46 (22/16/8/0) | 479 |
| 2026-12-15 | tirsdag | ranheim | GJENNOMFØRBARE_FUNNET | UFULLSTENDIG 114/52490 (0.002) | 48 (16/32/0/0) | 579 |
| 2026-12-15 | tirsdag | tretten | MANGLENDE_DATAGRUNNLAG | UFULLSTENDIG 111/30702 (0.004) | 26 (0/20/6/0) | 157 |

## 2. Repeterbarhet (samme start · retning · stopp 1 · stopp 2 på tvers av datoer, standardmodus)

| pakke | 2026-12-05 lør | 2026-12-09 ons | 2026-12-12 lør | 2026-12-15 tir | gjennomførbar |
|---|---|---|---|---|---|
| nesttun|nord|NSR:StopPlace:31388|NSR:StopPlace:31401 | **GJ** | **GJ** | **GJ** | **GJ** | 4/4 |
| nesttun|nord|NSR:StopPlace:31388|NSR:StopPlace:58543 | **GJ** | **GJ** | **GJ** | **GJ** | 4/4 |
| nesttun|nord|NSR:StopPlace:31401|NSR:StopPlace:31388 | **GJ** | **GJ** | **GJ** | **GJ** | 4/4 |
| nesttun|nord|NSR:StopPlace:31401|NSR:StopPlace:58543 | **GJ** | **GJ** | **GJ** | **GJ** | 4/4 |
| nesttun|nord|NSR:StopPlace:58543|NSR:StopPlace:31388 | **GJ** | **GJ** | **GJ** | **GJ** | 4/4 |
| nesttun|nord|NSR:StopPlace:58543|NSR:StopPlace:31401 | **GJ** | **GJ** | **GJ** | **GJ** | 4/4 |
| nesttun|nordvest|NSR:StopPlace:29312|NSR:StopPlace:31429 | **GJ** | **GJ** | **GJ** | **GJ** | 4/4 |
| nesttun|nordvest|NSR:StopPlace:29330|NSR:StopPlace:29854 | **GJ** | **GJ** | **GJ** | **GJ** | 4/4 |
| nesttun|nordvest|NSR:StopPlace:29854|NSR:StopPlace:29330 | **GJ** | **GJ** | **GJ** | **GJ** | 4/4 |
| nesttun|nordvest|NSR:StopPlace:29854|NSR:StopPlace:31429 | **GJ** | **GJ** | **GJ** | **GJ** | 4/4 |
| nesttun|nordvest|NSR:StopPlace:31429|NSR:StopPlace:29312 | **GJ** | **GJ** | **GJ** | **GJ** | 4/4 |
| nesttun|nordvest|NSR:StopPlace:31429|NSR:StopPlace:29854 | **GJ** | **GJ** | **GJ** | **GJ** | 4/4 |
| nesttun|sørøst|NSR:StopPlace:31565|NSR:StopPlace:31570 | **GJ** | **GJ** | **GJ** | **GJ** | 4/4 |
| nesttun|sørøst|NSR:StopPlace:31565|NSR:StopPlace:31572 | **GJ** | **GJ** | **GJ** | **GJ** | 4/4 |
| nesttun|sørøst|NSR:StopPlace:31565|NSR:StopPlace:31574 | **GJ** | **GJ** | **GJ** | **GJ** | 4/4 |
| nesttun|sørøst|NSR:StopPlace:31565|NSR:StopPlace:31579 | **GJ** | **GJ** | **GJ** | **GJ** | 4/4 |
| nesttun|sørøst|NSR:StopPlace:31570|NSR:StopPlace:31565 | **GJ** | **GJ** | **GJ** | **GJ** | 4/4 |
| nesttun|sørøst|NSR:StopPlace:31570|NSR:StopPlace:31572 | **GJ** | **GJ** | **GJ** | **GJ** | 4/4 |
| nesttun|sørøst|NSR:StopPlace:31570|NSR:StopPlace:31574 | **GJ** | **GJ** | **GJ** | **GJ** | 4/4 |
| nesttun|sørøst|NSR:StopPlace:31572|NSR:StopPlace:31565 | **GJ** | **GJ** | **GJ** | **GJ** | 4/4 |
| nesttun|sørøst|NSR:StopPlace:31572|NSR:StopPlace:31570 | **GJ** | **GJ** | **GJ** | **GJ** | 4/4 |
| nesttun|sørøst|NSR:StopPlace:31574|NSR:StopPlace:31565 | **GJ** | **GJ** | **GJ** | **GJ** | 4/4 |
| ranheim|nordvest|NSR:StopPlace:4048|NSR:StopPlace:42157 | **GJ** | **GJ** | **GJ** | **GJ** | 4/4 |
| ranheim|nordvest|NSR:StopPlace:4048|NSR:StopPlace:60260 | **GJ** | **GJ** | **GJ** | **GJ** | 4/4 |
| ranheim|nordvest|NSR:StopPlace:42157|NSR:StopPlace:4048 | **GJ** | **GJ** | **GJ** | **GJ** | 4/4 |
| ranheim|nordvest|NSR:StopPlace:42157|NSR:StopPlace:42673 | **GJ** | **GJ** | **GJ** | **GJ** | 4/4 |
| ranheim|nordvest|NSR:StopPlace:42673|NSR:StopPlace:42157 | **GJ** | **GJ** | **GJ** | **GJ** | 4/4 |
| ranheim|nordvest|NSR:StopPlace:42673|NSR:StopPlace:60260 | **GJ** | **GJ** | **GJ** | **GJ** | 4/4 |
| ranheim|nordvest|NSR:StopPlace:43098|NSR:StopPlace:60260 | **GJ** | **GJ** | **GJ** | **GJ** | 4/4 |
| ranheim|nordvest|NSR:StopPlace:60260|NSR:StopPlace:4048 | **GJ** | **GJ** | **GJ** | **GJ** | 4/4 |
| ranheim|nordvest|NSR:StopPlace:60260|NSR:StopPlace:42673 | **GJ** | **GJ** | **GJ** | **GJ** | 4/4 |
| ranheim|nordvest|NSR:StopPlace:60260|NSR:StopPlace:43098 | **GJ** | **GJ** | **GJ** | **GJ** | 4/4 |
| ranheim|vest|NSR:StopPlace:41715|NSR:StopPlace:42315 | **GJ** | **GJ** | **GJ** | **GJ** | 4/4 |
| ranheim|vest|NSR:StopPlace:41715|NSR:StopPlace:44021 | **GJ** | **GJ** | **GJ** | **GJ** | 4/4 |
| ranheim|vest|NSR:StopPlace:41719|NSR:StopPlace:42315 | **GJ** | **GJ** | **GJ** | **GJ** | 4/4 |
| ranheim|vest|NSR:StopPlace:42315|NSR:StopPlace:41715 | **GJ** | **GJ** | **GJ** | **GJ** | 4/4 |
| ranheim|vest|NSR:StopPlace:42315|NSR:StopPlace:41719 | **GJ** | **GJ** | **GJ** | **GJ** | 4/4 |
| ranheim|vest|NSR:StopPlace:44021|NSR:StopPlace:41715 | **GJ** | **GJ** | **GJ** | **GJ** | 4/4 |
| mortensrud|nordøst|NSR:StopPlace:5372|NSR:StopPlace:5879 | – | **GJ** | – | **GJ** | 2/2 |
| mortensrud|nordøst|NSR:StopPlace:5407|NSR:StopPlace:5879 | – | **GJ** | – | **GJ** | 2/2 |
| mortensrud|nordøst|NSR:StopPlace:5469|NSR:StopPlace:5879 | – | **GJ** | – | **GJ** | 2/2 |
| mortensrud|nordøst|NSR:StopPlace:5879|NSR:StopPlace:5372 | – | **GJ** | – | **GJ** | 2/2 |
| mortensrud|nordøst|NSR:StopPlace:5879|NSR:StopPlace:5403 | – | **GJ** | – | **GJ** | 2/2 |
| mortensrud|nordøst|NSR:StopPlace:5879|NSR:StopPlace:5407 | – | **GJ** | – | **GJ** | 2/2 |
| mortensrud|nordøst|NSR:StopPlace:5879|NSR:StopPlace:5469 | – | **GJ** | – | **GJ** | 2/2 |
| mortensrud|sør|NSR:StopPlace:3528|NSR:StopPlace:572 | **GJ** | – | **GJ** | – | 2/2 |
| mortensrud|sør|NSR:StopPlace:572|NSR:StopPlace:3528 | **GJ** | – | **GJ** | – | 2/2 |
| tretten|sørøst|NSR:StopPlace:14014|NSR:StopPlace:59971 | **GJ** | – | **GJ** | – | 2/2 |
| tretten|sørøst|NSR:StopPlace:14064|NSR:StopPlace:59971 | **GJ** | – | **GJ** | – | 2/2 |
| tretten|sørøst|NSR:StopPlace:14068|NSR:StopPlace:59971 | **GJ** | – | **GJ** | – | 2/2 |
| tretten|sørøst|NSR:StopPlace:14103|NSR:StopPlace:59971 | **GJ** | – | **GJ** | – | 2/2 |
| ranheim|sørvest|NSR:StopPlace:43858|NSR:StopPlace:44032 | – | – | **GJ** | – | 1/1 |
| ranheim|sørvest|NSR:StopPlace:44032|NSR:StopPlace:43858 | – | – | **GJ** | – | 1/1 |
| tretten|sørøst|NSR:StopPlace:14019|NSR:StopPlace:59971 | IKKE **GJ** | – | **GJ** | – | 1/2 |
| mortensrud|nordøst|NSR:StopPlace:5407|NSR:StopPlace:5470 | – | IKKE **GJ** | – | IKKE **GJ** | 0/2 |
| mortensrud|nordøst|NSR:StopPlace:5469|NSR:StopPlace:5470 | – | IKKE **GJ** | – | IKKE **GJ** | 0/2 |
| mortensrud|nordøst|NSR:StopPlace:5470|NSR:StopPlace:5469 | – | IKKE **GJ** | – | IKKE **GJ** | 0/2 |
| mortensrud|nordøst|NSR:StopPlace:5470|NSR:StopPlace:5879 | – | IKKE **GJ** | – | IKKE **GJ** | 0/2 |
| mortensrud|nordøst|NSR:StopPlace:5879|NSR:StopPlace:5470 | – | IKKE **GJ** | – | IKKE **GJ** | 0/2 |
| mortensrud|nordvest|NSR:StopPlace:6603|NSR:StopPlace:6660 | US | US | US | US | 0/4 |
| mortensrud|nordvest|NSR:StopPlace:6606|NSR:StopPlace:6659 | US | US | US | US | 0/4 |
| mortensrud|nordvest|NSR:StopPlace:6606|NSR:StopPlace:6660 | US | US | US | US | 0/4 |
| mortensrud|nordvest|NSR:StopPlace:6610|NSR:StopPlace:6659 | US | US | US | US | 0/4 |
| mortensrud|nordvest|NSR:StopPlace:6610|NSR:StopPlace:6660 | US | US | US | US | 0/4 |
| mortensrud|nordvest|NSR:StopPlace:6659|NSR:StopPlace:6606 | US | US | US | US | 0/4 |
| mortensrud|nordvest|NSR:StopPlace:6659|NSR:StopPlace:6610 | US | US | US | US | 0/4 |
| mortensrud|nordvest|NSR:StopPlace:6659|NSR:StopPlace:6660 | US | US | US | US | 0/4 |
| mortensrud|nordvest|NSR:StopPlace:6660|NSR:StopPlace:6603 | US | US | US | US | 0/4 |
| mortensrud|nordvest|NSR:StopPlace:6660|NSR:StopPlace:6606 | US | US | US | US | 0/4 |
| mortensrud|nordvest|NSR:StopPlace:6660|NSR:StopPlace:6610 | US | US | US | US | 0/4 |
| mortensrud|nordvest|NSR:StopPlace:6660|NSR:StopPlace:6659 | US | US | US | US | 0/4 |
| mortensrud|sør|NSR:StopPlace:3518|NSR:StopPlace:3524 | US | – | US | – | 0/2 |
| mortensrud|sør|NSR:StopPlace:3518|NSR:StopPlace:3528 | US | – | US | – | 0/2 |
| mortensrud|sør|NSR:StopPlace:3521|NSR:StopPlace:3524 | US | – | US | – | 0/2 |
| mortensrud|sør|NSR:StopPlace:3521|NSR:StopPlace:3528 | US | – | US | – | 0/2 |
| mortensrud|sør|NSR:StopPlace:3524|NSR:StopPlace:3518 | US | – | US | – | 0/2 |
| mortensrud|sør|NSR:StopPlace:3524|NSR:StopPlace:3521 | US | – | US | – | 0/2 |
| mortensrud|sør|NSR:StopPlace:3524|NSR:StopPlace:3528 | US | – | US | – | 0/2 |
| mortensrud|sør|NSR:StopPlace:3528|NSR:StopPlace:3518 | US | – | US | – | 0/2 |
| mortensrud|sør|NSR:StopPlace:3528|NSR:StopPlace:3521 | US | – | US | – | 0/2 |
| mortensrud|sør|NSR:StopPlace:3528|NSR:StopPlace:3524 | US | – | US | – | 0/2 |
| mortensrud|sørøst|NSR:StopPlace:5759|NSR:StopPlace:5761 | US | US | US | US | 0/4 |
| mortensrud|sørøst|NSR:StopPlace:5759|NSR:StopPlace:5764 | US | US | US | US | 0/4 |
| mortensrud|sørøst|NSR:StopPlace:5759|NSR:StopPlace:5766 | US | US | US | US | 0/4 |
| mortensrud|sørøst|NSR:StopPlace:5759|NSR:StopPlace:5769 | US | US | US | US | 0/4 |
| mortensrud|sørøst|NSR:StopPlace:5759|NSR:StopPlace:5772 | US | US | US | US | 0/4 |
| mortensrud|sørøst|NSR:StopPlace:5761|NSR:StopPlace:5759 | US | US | US | US | 0/4 |
| mortensrud|sørøst|NSR:StopPlace:5761|NSR:StopPlace:5766 | US | US | US | US | 0/4 |
| mortensrud|sørøst|NSR:StopPlace:5764|NSR:StopPlace:5759 | US | US | US | US | 0/4 |
| mortensrud|sørøst|NSR:StopPlace:5764|NSR:StopPlace:5766 | US | US | US | US | 0/4 |
| mortensrud|sørøst|NSR:StopPlace:5766|NSR:StopPlace:5759 | US | US | US | US | 0/4 |
| mortensrud|sørøst|NSR:StopPlace:5769|NSR:StopPlace:5759 | US | US | US | US | 0/4 |
| mortensrud|sørøst|NSR:StopPlace:5772|NSR:StopPlace:5759 | US | US | US | US | 0/4 |
| mortensrud|vest|NSR:StopPlace:59635|NSR:StopPlace:6662 | US | US | US | US | 0/4 |
| mortensrud|vest|NSR:StopPlace:59635|NSR:StopPlace:6663 | US | US | US | US | 0/4 |
| mortensrud|vest|NSR:StopPlace:59635|NSR:StopPlace:6664 | US | US | US | US | 0/4 |
| mortensrud|vest|NSR:StopPlace:59635|NSR:StopPlace:6726 | US | US | US | US | 0/4 |
| mortensrud|vest|NSR:StopPlace:6662|NSR:StopPlace:59635 | US | US | US | US | 0/4 |
| mortensrud|vest|NSR:StopPlace:6662|NSR:StopPlace:6726 | US | US | US | US | 0/4 |
| mortensrud|vest|NSR:StopPlace:6663|NSR:StopPlace:59635 | US | US | US | US | 0/4 |
| mortensrud|vest|NSR:StopPlace:6663|NSR:StopPlace:6726 | US | US | US | US | 0/4 |
| mortensrud|vest|NSR:StopPlace:6664|NSR:StopPlace:59635 | US | US | US | US | 0/4 |
| mortensrud|vest|NSR:StopPlace:6726|NSR:StopPlace:59635 | US | US | US | US | 0/4 |
| mortensrud|vest|NSR:StopPlace:6726|NSR:StopPlace:6662 | US | US | US | US | 0/4 |
| mortensrud|vest|NSR:StopPlace:6726|NSR:StopPlace:6663 | US | US | US | US | 0/4 |
| nesttun|nord|NSR:StopPlace:31282|NSR:StopPlace:31401 | IKKE **GJ** | IKKE **GJ** | IKKE **GJ** | IKKE **GJ** | 0/4 |
| nesttun|nord|NSR:StopPlace:31393|NSR:StopPlace:31401 | IKKE **GJ** | IKKE **GJ** | IKKE **GJ** | IKKE **GJ** | 0/4 |
| nesttun|nord|NSR:StopPlace:31393|NSR:StopPlace:58543 | IKKE **GJ** | IKKE **GJ** | IKKE **GJ** | IKKE **GJ** | 0/4 |
| nesttun|nord|NSR:StopPlace:31401|NSR:StopPlace:31282 | IKKE **GJ** | IKKE **GJ** | IKKE **GJ** | IKKE **GJ** | 0/4 |
| nesttun|nord|NSR:StopPlace:31401|NSR:StopPlace:31393 | IKKE **GJ** | IKKE **GJ** | IKKE **GJ** | IKKE **GJ** | 0/4 |
| nesttun|nord|NSR:StopPlace:58543|NSR:StopPlace:31393 | IKKE **GJ** | IKKE **GJ** | IKKE **GJ** | IKKE **GJ** | 0/4 |
| nesttun|nordvest|NSR:StopPlace:29319|NSR:StopPlace:29330 | IKKE **GJ** | IKKE **GJ** | IKKE **GJ** | IKKE **GJ** | 0/4 |
| nesttun|nordvest|NSR:StopPlace:29319|NSR:StopPlace:31429 | IKKE **GJ** | IKKE **GJ** | IKKE **GJ** | IKKE **GJ** | 0/4 |
| nesttun|nordvest|NSR:StopPlace:29330|NSR:StopPlace:29319 | US | US | US | US | 0/4 |
| nesttun|nordvest|NSR:StopPlace:29330|NSR:StopPlace:31429 | US | US | US | US | 0/4 |
| nesttun|nordvest|NSR:StopPlace:31429|NSR:StopPlace:29319 | US | US | US | US | 0/4 |
| nesttun|nordvest|NSR:StopPlace:31429|NSR:StopPlace:29330 | US | US | US | US | 0/4 |
| nesttun|sørvest|NSR:StopPlace:29983|NSR:StopPlace:29991 | – | US | – | US | 0/2 |
| nesttun|sørvest|NSR:StopPlace:29986|NSR:StopPlace:29989 | – | US | – | US | 0/2 |
| nesttun|sørvest|NSR:StopPlace:29986|NSR:StopPlace:29991 | – | US | – | US | 0/2 |
| nesttun|sørvest|NSR:StopPlace:29986|NSR:StopPlace:29994 | – | US | – | US | 0/2 |
| nesttun|sørvest|NSR:StopPlace:29989|NSR:StopPlace:29986 | – | US | – | US | 0/2 |
| nesttun|sørvest|NSR:StopPlace:29989|NSR:StopPlace:29991 | – | US | – | US | 0/2 |
| nesttun|sørvest|NSR:StopPlace:29991|NSR:StopPlace:29983 | – | US | – | US | 0/2 |
| nesttun|sørvest|NSR:StopPlace:29991|NSR:StopPlace:29986 | – | US | – | US | 0/2 |
| nesttun|sørvest|NSR:StopPlace:29991|NSR:StopPlace:29989 | – | US | – | US | 0/2 |
| nesttun|sørvest|NSR:StopPlace:29991|NSR:StopPlace:29994 | – | US | – | US | 0/2 |
| nesttun|sørvest|NSR:StopPlace:29994|NSR:StopPlace:29986 | – | US | – | US | 0/2 |
| nesttun|sørvest|NSR:StopPlace:29994|NSR:StopPlace:29991 | – | US | – | US | 0/2 |
| nesttun|vest|NSR:StopPlace:29350|NSR:StopPlace:29354 | US | – | US | – | 0/2 |
| nesttun|vest|NSR:StopPlace:29350|NSR:StopPlace:29839 | US | – | US | – | 0/2 |
| nesttun|vest|NSR:StopPlace:29350|NSR:StopPlace:29841 | US | – | US | – | 0/2 |
| nesttun|vest|NSR:StopPlace:29350|NSR:StopPlace:29845 | US | – | US | – | 0/2 |
| nesttun|vest|NSR:StopPlace:29354|NSR:StopPlace:29350 | US | – | US | – | 0/2 |
| nesttun|vest|NSR:StopPlace:29839|NSR:StopPlace:29350 | US | – | US | – | 0/2 |
| nesttun|vest|NSR:StopPlace:29839|NSR:StopPlace:29845 | US | – | US | – | 0/2 |
| nesttun|vest|NSR:StopPlace:29841|NSR:StopPlace:29350 | US | – | US | – | 0/2 |
| nesttun|vest|NSR:StopPlace:29841|NSR:StopPlace:29845 | US | – | US | – | 0/2 |
| nesttun|vest|NSR:StopPlace:29845|NSR:StopPlace:29350 | US | – | US | – | 0/2 |
| nesttun|vest|NSR:StopPlace:29845|NSR:StopPlace:29839 | US | – | US | – | 0/2 |
| nesttun|vest|NSR:StopPlace:29845|NSR:StopPlace:29841 | US | – | US | – | 0/2 |
| ranheim|nordvest|NSR:StopPlace:42157|NSR:StopPlace:60260 | US | US | US | US | 0/4 |
| ranheim|nordvest|NSR:StopPlace:60260|NSR:StopPlace:42157 | US | US | US | US | 0/4 |
| ranheim|øst|NSR:StopPlace:41941|NSR:StopPlace:42380 | US | US | US | US | 0/4 |
| ranheim|øst|NSR:StopPlace:41941|NSR:StopPlace:42387 | US | US | US | US | 0/4 |
| ranheim|øst|NSR:StopPlace:41943|NSR:StopPlace:42380 | US | US | US | US | 0/4 |
| ranheim|øst|NSR:StopPlace:42166|NSR:StopPlace:42380 | US | US | US | US | 0/4 |
| ranheim|øst|NSR:StopPlace:42166|NSR:StopPlace:42387 | US | US | US | US | 0/4 |
| ranheim|øst|NSR:StopPlace:42380|NSR:StopPlace:41941 | US | US | US | US | 0/4 |
| ranheim|øst|NSR:StopPlace:42380|NSR:StopPlace:41943 | US | US | US | US | 0/4 |
| ranheim|øst|NSR:StopPlace:42380|NSR:StopPlace:42166 | US | US | US | US | 0/4 |
| ranheim|øst|NSR:StopPlace:42380|NSR:StopPlace:42387 | US | US | US | US | 0/4 |
| ranheim|øst|NSR:StopPlace:42387|NSR:StopPlace:41941 | US | US | US | US | 0/4 |
| ranheim|øst|NSR:StopPlace:42387|NSR:StopPlace:42166 | US | US | US | US | 0/4 |
| ranheim|øst|NSR:StopPlace:42387|NSR:StopPlace:42380 | US | US | US | US | 0/4 |
| ranheim|sør|NSR:StopPlace:42230|NSR:StopPlace:11615 | IKKE **GJ** | – | – | – | 0/1 |
| ranheim|sør|NSR:StopPlace:42230|NSR:StopPlace:42861 | US | – | – | – | 0/1 |
| ranheim|sør|NSR:StopPlace:42230|NSR:StopPlace:42946 | US | – | – | – | 0/1 |
| ranheim|sør|NSR:StopPlace:42230|NSR:StopPlace:43706 | US | – | – | – | 0/1 |
| ranheim|sør|NSR:StopPlace:42440|NSR:StopPlace:42861 | US | – | – | – | 0/1 |
| ranheim|sør|NSR:StopPlace:42440|NSR:StopPlace:42946 | US | – | – | – | 0/1 |
| ranheim|sør|NSR:StopPlace:42440|NSR:StopPlace:43706 | US | – | – | – | 0/1 |
| ranheim|sør|NSR:StopPlace:42444|NSR:StopPlace:42861 | US | – | – | – | 0/1 |
| ranheim|sør|NSR:StopPlace:42444|NSR:StopPlace:42946 | US | – | – | – | 0/1 |
| ranheim|sør|NSR:StopPlace:42946|NSR:StopPlace:42230 | IKKE **GJ** | – | – | – | 0/1 |
| ranheim|sør|NSR:StopPlace:42946|NSR:StopPlace:42440 | IKKE **GJ** | – | – | – | 0/1 |
| ranheim|sør|NSR:StopPlace:43706|NSR:StopPlace:42230 | IKKE **GJ** | – | – | – | 0/1 |
| ranheim|sørvest|NSR:StopPlace:41636|NSR:StopPlace:43028 | – | – | – | US | 0/1 |
| ranheim|sørvest|NSR:StopPlace:41636|NSR:StopPlace:43149 | – | – | – | US | 0/1 |
| ranheim|sørvest|NSR:StopPlace:41636|NSR:StopPlace:43301 | – | – | – | US | 0/1 |
| ranheim|sørvest|NSR:StopPlace:41800|NSR:StopPlace:43858 | – | IKKE **GJ** | IKKE **GJ** | – | 0/2 |
| ranheim|sørvest|NSR:StopPlace:41800|NSR:StopPlace:61282 | – | – | IKKE **GJ** | – | 0/1 |
| ranheim|sørvest|NSR:StopPlace:42751|NSR:StopPlace:43858 | – | US | – | – | 0/1 |
| ranheim|sørvest|NSR:StopPlace:42751|NSR:StopPlace:61276 | – | US | – | – | 0/1 |
| ranheim|sørvest|NSR:StopPlace:42751|NSR:StopPlace:61282 | – | US | – | – | 0/1 |
| ranheim|sørvest|NSR:StopPlace:43028|NSR:StopPlace:41636 | – | – | – | US | 0/1 |
| ranheim|sørvest|NSR:StopPlace:43028|NSR:StopPlace:43149 | – | – | – | US | 0/1 |
| ranheim|sørvest|NSR:StopPlace:43028|NSR:StopPlace:43301 | – | – | – | US | 0/1 |
| ranheim|sørvest|NSR:StopPlace:43149|NSR:StopPlace:41636 | – | – | – | US | 0/1 |
| ranheim|sørvest|NSR:StopPlace:43149|NSR:StopPlace:43028 | – | – | – | US | 0/1 |
| ranheim|sørvest|NSR:StopPlace:43149|NSR:StopPlace:43301 | – | – | – | US | 0/1 |
| ranheim|sørvest|NSR:StopPlace:43301|NSR:StopPlace:41636 | – | – | – | US | 0/1 |
| ranheim|sørvest|NSR:StopPlace:43301|NSR:StopPlace:43028 | – | – | – | US | 0/1 |
| ranheim|sørvest|NSR:StopPlace:43301|NSR:StopPlace:43149 | – | – | – | US | 0/1 |
| ranheim|sørvest|NSR:StopPlace:43858|NSR:StopPlace:41800 | – | IKKE **GJ** | IKKE **GJ** | – | 0/2 |
| ranheim|sørvest|NSR:StopPlace:43858|NSR:StopPlace:61276 | – | IKKE **GJ** | IKKE **GJ** | – | 0/2 |
| ranheim|sørvest|NSR:StopPlace:43858|NSR:StopPlace:61282 | – | IKKE **GJ** | IKKE **GJ** | – | 0/2 |
| ranheim|sørvest|NSR:StopPlace:61276|NSR:StopPlace:42751 | – | IKKE **GJ** | – | – | 0/1 |
| ranheim|sørvest|NSR:StopPlace:61276|NSR:StopPlace:43858 | – | IKKE **GJ** | IKKE **GJ** | – | 0/2 |
| ranheim|sørvest|NSR:StopPlace:61276|NSR:StopPlace:61282 | – | IKKE **GJ** | IKKE **GJ** | – | 0/2 |
| ranheim|sørvest|NSR:StopPlace:61282|NSR:StopPlace:41800 | – | – | IKKE **GJ** | – | 0/1 |
| ranheim|sørvest|NSR:StopPlace:61282|NSR:StopPlace:43858 | – | IKKE **GJ** | IKKE **GJ** | – | 0/2 |
| ranheim|sørvest|NSR:StopPlace:61282|NSR:StopPlace:61276 | – | IKKE **GJ** | IKKE **GJ** | – | 0/2 |
| ranheim|vest|NSR:StopPlace:41813|NSR:StopPlace:42315 | US | US | US | US | 0/4 |
| ranheim|vest|NSR:StopPlace:41813|NSR:StopPlace:44021 | US | US | US | US | 0/4 |
| ranheim|vest|NSR:StopPlace:42315|NSR:StopPlace:41813 | US | US | US | US | 0/4 |
| ranheim|vest|NSR:StopPlace:42315|NSR:StopPlace:44021 | US | US | US | US | 0/4 |
| ranheim|vest|NSR:StopPlace:44021|NSR:StopPlace:41813 | US | US | US | US | 0/4 |
| ranheim|vest|NSR:StopPlace:44021|NSR:StopPlace:42315 | US | US | US | US | 0/4 |
| tretten|nord|NSR:StopPlace:12485|NSR:StopPlace:12682 | – | US | – | IKKE **GJ** | 0/2 |
| tretten|nord|NSR:StopPlace:12680|NSR:StopPlace:12485 | – | US | – | US | 0/2 |
| tretten|nord|NSR:StopPlace:12680|NSR:StopPlace:13579 | – | US | – | US | 0/2 |
| tretten|nord|NSR:StopPlace:12680|NSR:StopPlace:60316 | – | US | – | US | 0/2 |
| tretten|nord|NSR:StopPlace:12682|NSR:StopPlace:12485 | – | US | – | US | 0/2 |
| tretten|nord|NSR:StopPlace:12682|NSR:StopPlace:12680 | – | US | – | US | 0/2 |
| tretten|nord|NSR:StopPlace:12682|NSR:StopPlace:13569 | – | US | – | US | 0/2 |
| tretten|nord|NSR:StopPlace:12682|NSR:StopPlace:13579 | – | US | – | US | 0/2 |
| tretten|nord|NSR:StopPlace:12682|NSR:StopPlace:60316 | – | US | – | US | 0/2 |
| tretten|nord|NSR:StopPlace:13579|NSR:StopPlace:12680 | – | IKKE **GJ** | – | IKKE **GJ** | 0/2 |
| tretten|nord|NSR:StopPlace:13579|NSR:StopPlace:12682 | – | IKKE **GJ** | – | IKKE **GJ** | 0/2 |
| tretten|nord|NSR:StopPlace:60316|NSR:StopPlace:12680 | – | US | – | US | 0/2 |
| tretten|nordvest|NSR:StopPlace:12687|NSR:StopPlace:13255 | – | US | – | US | 0/2 |
| tretten|nordvest|NSR:StopPlace:12687|NSR:StopPlace:13260 | – | US | – | US | 0/2 |
| tretten|nordvest|NSR:StopPlace:12687|NSR:StopPlace:13262 | – | US | – | US | 0/2 |
| tretten|nordvest|NSR:StopPlace:12687|NSR:StopPlace:13265 | – | US | – | US | 0/2 |
| tretten|nordvest|NSR:StopPlace:12687|NSR:StopPlace:13421 | – | US | – | US | 0/2 |
| tretten|nordvest|NSR:StopPlace:13260|NSR:StopPlace:12687 | – | US | – | US | 0/2 |
| tretten|nordvest|NSR:StopPlace:13262|NSR:StopPlace:12687 | – | US | – | US | 0/2 |
| tretten|nordvest|NSR:StopPlace:13265|NSR:StopPlace:12687 | – | US | – | US | 0/2 |
| tretten|nordvest|NSR:StopPlace:13265|NSR:StopPlace:13262 | – | US | – | US | 0/2 |
| tretten|nordvest|NSR:StopPlace:13421|NSR:StopPlace:12687 | – | IKKE **GJ** | – | IKKE **GJ** | 0/2 |
| tretten|nordvest|NSR:StopPlace:13421|NSR:StopPlace:13260 | – | IKKE **GJ** | – | IKKE **GJ** | 0/2 |
| tretten|nordvest|NSR:StopPlace:13421|NSR:StopPlace:13262 | – | IKKE **GJ** | – | IKKE **GJ** | 0/2 |
| tretten|øst|NSR:StopPlace:12582|NSR:StopPlace:12585 | US | US | US | US | 0/4 |
| tretten|øst|NSR:StopPlace:12585|NSR:StopPlace:12582 | US | US | US | US | 0/4 |
| tretten|sørøst|NSR:StopPlace:14014|NSR:StopPlace:14064 | US | – | US | – | 0/2 |
| tretten|sørøst|NSR:StopPlace:59971|NSR:StopPlace:13972 | US | – | IKKE **GJ** | – | 0/2 |
| tretten|sørøst|NSR:StopPlace:59971|NSR:StopPlace:14014 | IKKE **GJ** | – | US | – | 0/2 |
| tretten|sørøst|NSR:StopPlace:59971|NSR:StopPlace:14019 | IKKE **GJ** | – | US | – | 0/2 |
| tretten|sørøst|NSR:StopPlace:59971|NSR:StopPlace:14064 | IKKE **GJ** | – | IKKE **GJ** | – | 0/2 |
| tretten|sørøst|NSR:StopPlace:59971|NSR:StopPlace:14068 | IKKE **GJ** | – | IKKE **GJ** | – | 0/2 |
| tretten|sørøst|NSR:StopPlace:59971|NSR:StopPlace:14103 | US | – | US | – | 0/2 |

## 3. Realismegrenser: hvilke pakker inkluderes/ekskluderes ved alternative grenser (analysemodus, alle verdier finnes)

| grense | GJ | USIKKER | IKKE | inkludert mot standard | ekskludert mot standard |
|---|---|---|---|---|---|

Verdier for komplette kjeder (analysemodus): 

## 5. Lunsjkandidater og kandidater som ikke ble kontrollert (per kjøring)

| dato | modus | pakker | lunsjsøk gjort | søk sparte (avbrutt før lunsj) | kandidater (sum) | kontrollert | ikke kontrollert |
|---|---|---|---|---|---|---|---|
| 2026-12-05 | standard | 156 | 146 | 10 | 337 | 182 | 0 |
| 2026-12-09 | standard | 168 | 152 | 16 | 421 | 182 | 3 |
| 2026-12-12 | standard | 156 | 145 | 11 | 402 | 194 | 9 |
| 2026-12-15 | standard | 168 | 156 | 12 | 373 | 158 | 0 |

## 6. API-kall og responstid per kjøring (kall / feil / mangler / sum ms / maks ms / antatte cachetreff <15 ms)

| dato | modus | retninger | opplevelser | steder | gå | kollektiv | varighet s |
|---|---|---|---|---|---|---|---|
| 2026-12-05 | standard | 4/0/0/6410/2253/0 | 122/0/0/75421/6550/0 | 438/0/0/60648/669/317 | 708/0/0/385946/1125/0 | 640/0/0/220925/1039/0 | 750 |
| 2026-12-09 | standard | 4/0/0/7459/2065/0 | 122/0/0/74037/1924/0 | 456/0/0/64448/1176/330 | 692/0/0/372885/1013/0 | 589/0/0/210485/855/0 | 730 |
| 2026-12-12 | standard | 4/0/0/5603/1566/0 | 122/0/0/72080/1914/0 | 435/0/0/61036/585/314 | 752/0/0/425116/1207/0 | 657/0/0/226853/841/0 | 791 |
| 2026-12-15 | standard | 4/0/0/7189/2135/0 | 122/0/0/73621/1799/0 | 468/0/0/63216/737/343 | 646/0/0/327404/1013/0 | 596/0/0/212256/748/0 | 684 |

Sum alle kjøringer: retninger 16 kall (snitt 1666 ms, 0 feil) · opplevelser 488 kall (snitt 605 ms, 0 feil) · steder 1797 kall (snitt 139 ms, 0 feil) · gå 2798 kall (snitt 540 ms, 0 feil) · kollektiv 2482 kall (snitt 351 ms, 0 feil)

## 7. Pakker (standardmodus)
- 2026-12-05 mortensrud vest V1: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-05 mortensrud vest V3: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-05 mortensrud vest V1: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-05 mortensrud vest V3: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-05 mortensrud vest V1: **USIKKER** (PAKKE_USIKKER) 286 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-05 mortensrud vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 87 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-05 mortensrud vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 86 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-05 mortensrud vest V3: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-05 mortensrud vest V1: **USIKKER** (PAKKE_USIKKER) 286 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-05 mortensrud vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 87 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-05 mortensrud vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 90 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-05 mortensrud vest V3: **USIKKER** (PAKKE_USIKKER) 301 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-05 mortensrud sørøst V1: **USIKKER** (PAKKE_USIKKER) 284 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-05 mortensrud sørøst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) – min; TOMT_INGEN_AVGANG_ETTER_KLAR_TID, KJEDE_UFULLSTENDIG
- 2026-12-05 mortensrud sørøst V1: **USIKKER** (PAKKE_USIKKER) 284 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-05 mortensrud sørøst V3: **USIKKER** (PAKKE_USIKKER) 256 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-05 mortensrud sørøst V1: **USIKKER** (PAKKE_USIKKER) 284 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-05 mortensrud sørøst V3: **USIKKER** (PAKKE_USIKKER) 256 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-05 mortensrud sørøst V1: **USIKKER** (PAKKE_USIKKER) 284 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-05 mortensrud sørøst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) – min; TOMT_INGEN_AVGANG_ETTER_KLAR_TID, KJEDE_UFULLSTENDIG
- 2026-12-05 mortensrud sørøst V3: **USIKKER** (PAKKE_USIKKER) 256 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-05 mortensrud sørøst V1: **USIKKER** (PAKKE_USIKKER) 284 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-05 mortensrud sørøst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 83 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-05 mortensrud sørøst V3: **USIKKER** (PAKKE_USIKKER) 256 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-05 mortensrud nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 82 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-05 mortensrud nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 85 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-05 mortensrud nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 82 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-05 mortensrud nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 84 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-05 mortensrud nordvest V3: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Fjordvogna; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-05 mortensrud nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 85 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-05 mortensrud nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 84 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-05 mortensrud nordvest V1: **USIKKER** (PAKKE_USIKKER) 286 min, lunsj Fjordvogna; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-05 mortensrud nordvest V3: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Fjordvogna; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-05 mortensrud nordvest V3: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Fjordvogna; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-05 mortensrud nordvest V1: **USIKKER** (PAKKE_USIKKER) 286 min, lunsj Fjordvogna; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-05 mortensrud nordvest V1: **USIKKER** (PAKKE_USIKKER) 286 min, lunsj Fjordvogna; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-05 mortensrud sør V1: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Pizzabakeren Kolbotn; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-05 mortensrud sør V1: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Pizzabakeren Kolbotn; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-05 mortensrud sør V1: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Pizzabakeren Kolbotn; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-05 mortensrud sør V1: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Pizzabakeren Kolbotn; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-05 mortensrud sør V1: **USIKKER** (PAKKE_USIKKER) 286 min, lunsj Pizzabakeren Kolbotn; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-05 mortensrud sør V1: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Pizzabakeren Kolbotn; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-05 mortensrud sør V1: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Pizzabakeren Kolbotn; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-05 mortensrud sør V3: **USIKKER** (PAKKE_USIKKER) 286 min, lunsj Pizzabakeren Kolbotn; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-05 mortensrud sør V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 301 min, lunsj Kolbotn Sushi & Wok Express; ingen årsaker
- 2026-12-05 mortensrud sør V1: **USIKKER** (PAKKE_USIKKER) 286 min, lunsj Pizzabakeren Kolbotn; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-05 mortensrud sør V3: **USIKKER** (PAKKE_USIKKER) 286 min, lunsj Pizzabakeren Kolbotn; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-05 mortensrud sør V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 301 min, lunsj Kolbotn Sushi & Wok Express; ingen årsaker
- 2026-12-05 nesttun nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 80 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-05 nesttun nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 101 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-05 nesttun nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 80 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-05 nesttun nordvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 58 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-05 nesttun nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 286 min, lunsj Dolly Dimples Fjøsanger; ingen årsaker
- 2026-12-05 nesttun nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 101 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-05 nesttun nordvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 58 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-05 nesttun nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 293 min, lunsj Dolly Dimples Fjøsanger; ingen årsaker
- 2026-12-05 nesttun nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 286 min, lunsj Dolly Dimples Fjøsanger; ingen årsaker
- 2026-12-05 nesttun nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 335 min, lunsj Dolly Dimples Fjøsanger; ingen årsaker
- 2026-12-05 nesttun nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 346 min, lunsj Dolly Dimples Fjøsanger; ingen årsaker
- 2026-12-05 nesttun nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 293 min, lunsj Dolly Dimples Fjøsanger; ingen årsaker
- 2026-12-05 nesttun nord V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 263 min, lunsj Asian Corner; ingen årsaker
- 2026-12-05 nesttun nord V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 256 min, lunsj Asian Corner; ingen årsaker
- 2026-12-05 nesttun nord V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 210 min, lunsj Asian Corner, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-05 nesttun nord V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 28 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-05 nesttun nord V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 252 min, lunsj Baker Brun; ingen årsaker
- 2026-12-05 nesttun nord V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 182 min, lunsj Asian Corner, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-05 nesttun nord V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 28 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-05 nesttun nord V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 256 min, lunsj Baker Brun; ingen årsaker
- 2026-12-05 nesttun nord V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 209 min, lunsj Asian Corner, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-05 nesttun nord V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 252 min, lunsj Baker Brun; ingen årsaker
- 2026-12-05 nesttun nord V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 245 min, lunsj Baker Brun; ingen årsaker
- 2026-12-05 nesttun nord V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 31 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-05 nesttun sørøst V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 234 min, lunsj Stallen; ingen årsaker
- 2026-12-05 nesttun sørøst V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 266 min, lunsj Stallen; ingen årsaker
- 2026-12-05 nesttun sørøst V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 266 min, lunsj Stallen; ingen årsaker
- 2026-12-05 nesttun sørøst V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 266 min, lunsj Stallen; ingen årsaker
- 2026-12-05 nesttun sørøst V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 266 min, lunsj Stallen; ingen årsaker
- 2026-12-05 nesttun sørøst V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 266 min, lunsj Stallen; ingen årsaker
- 2026-12-05 nesttun sørøst V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 266 min, lunsj Stallen; ingen årsaker
- 2026-12-05 nesttun sørøst V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 266 min, lunsj Stallen; ingen årsaker
- 2026-12-05 nesttun sørøst V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 266 min, lunsj Stallen; ingen årsaker
- 2026-12-05 nesttun sørøst V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 266 min, lunsj Stallen; ingen årsaker
- 2026-12-05 nesttun vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 103 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-05 nesttun vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 111 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-05 nesttun vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 103 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-05 nesttun vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 112 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-05 nesttun vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 103 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-05 nesttun vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 111 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-05 nesttun vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 112 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-05 nesttun vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 112 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-05 nesttun vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 103 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-05 nesttun vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 111 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-05 nesttun vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 112 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-05 nesttun vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 101 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-05 ranheim nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 158 min, lunsj Pizzabakeren Ranheim; TOMT_RESULTAT_ENTUR, ÅPNINGSTID_UKJENT_MÅLTID, KJEDE_UFULLSTENDIG
- 2026-12-05 ranheim nordvest V1: **USIKKER** (PAKKE_USIKKER) 253 min, lunsj Pizzabakeren Ranheim; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-05 ranheim nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 288 min, lunsj Café Benoni; ingen årsaker
- 2026-12-05 ranheim nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 278 min, lunsj Café Benoni; ingen årsaker
- 2026-12-05 ranheim nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 288 min, lunsj Café Benoni; ingen årsaker
- 2026-12-05 ranheim nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 288 min, lunsj Café Benoni; ingen årsaker
- 2026-12-05 ranheim nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 268 min, lunsj Café Benoni; ingen årsaker
- 2026-12-05 ranheim nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 278 min, lunsj Café Benoni; ingen årsaker
- 2026-12-05 ranheim nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 288 min, lunsj Cafe Mocca; ingen årsaker
- 2026-12-05 ranheim nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 288 min, lunsj Café Benoni; ingen årsaker
- 2026-12-05 ranheim nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 268 min, lunsj Café Benoni; ingen årsaker
- 2026-12-05 ranheim nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 298 min, lunsj Cafe Mocca; ingen årsaker
- 2026-12-05 ranheim sør V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 100 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-05 ranheim sør V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 100 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-05 ranheim sør V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 96 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-05 ranheim sør V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 89 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-05 ranheim sør V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 100 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-05 ranheim sør V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 96 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-05 ranheim sør V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 99 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-05 ranheim sør V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 89 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-05 ranheim sør V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 111 min, avbrutt AVBRUTT_UTREISE_FOR_LANG; BRUDD_UTREISE_FOR_LANG, KJEDE_UFULLSTENDIG
- 2026-12-05 ranheim sør V3: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 531 min, avbrutt AVBRUTT_VENTETID_FOR_LANG; BRUDD_VENTETID_FOR_LANG, BRUDD_TOTALVARIGHET_FOR_LANG, KJEDE_UFULLSTENDIG
- 2026-12-05 ranheim sør V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 96 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-05 ranheim sør V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 99 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-05 ranheim vest V1: **USIKKER** (PAKKE_USIKKER) 268 min, lunsj Pizzabakeren Ranheim; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-05 ranheim vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 165 min, lunsj SiT Kafe Rotvoll; TOMT_RESULTAT_ENTUR, ÅPNINGSTID_UKJENT_MÅLTID, KJEDE_UFULLSTENDIG
- 2026-12-05 ranheim vest V1: **USIKKER** (PAKKE_USIKKER) 268 min, lunsj Pizzabakeren Ranheim; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-05 ranheim vest V1: **USIKKER** (PAKKE_USIKKER) 268 min, lunsj SiT Kafe Rotvoll; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-05 ranheim vest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 248 min, lunsj IKEA Leangen Restaurant; ingen årsaker
- 2026-12-05 ranheim vest V1: **USIKKER** (PAKKE_USIKKER) 278 min, lunsj SiT Kafe Rotvoll; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-05 ranheim vest V1: **USIKKER** (PAKKE_USIKKER) 268 min, lunsj SiT Kafe Rotvoll; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-05 ranheim vest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 248 min, lunsj IKEA Leangen Restaurant; ingen årsaker
- 2026-12-05 ranheim vest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 258 min, lunsj IKEA Leangen Restaurant; ingen årsaker
- 2026-12-05 ranheim vest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 278 min, lunsj IKEA Leangen Restaurant; ingen årsaker
- 2026-12-05 ranheim vest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 268 min, lunsj IKEA Leangen Restaurant; ingen årsaker
- 2026-12-05 ranheim vest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 258 min, lunsj IKEA Leangen Restaurant; ingen årsaker
- 2026-12-05 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 80 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-05 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 89 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-05 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 80 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-05 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 92 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-05 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 80 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-05 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 89 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-05 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 92 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-05 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 91 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-05 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 80 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-05 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 89 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-05 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 91 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-05 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 100 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-05 tretten øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 108 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-05 tretten øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 109 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-05 tretten sørøst V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 419 min, lunsj Pizzabakeren; BRUDD_VENTETID_FOR_LANG, ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-05 tretten sørøst V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 419 min, lunsj Hafjell Pizza Drive & Restaurant; ingen årsaker
- 2026-12-05 tretten sørøst V1: **USIKKER** (PAKKE_USIKKER) 419 min, lunsj Pizzabakeren; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-05 tretten sørøst V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 419 min, lunsj Hafjell Pizza Drive & Restaurant; ingen årsaker
- 2026-12-05 tretten sørøst V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 419 min, lunsj Pizzabakeren; BRUDD_VENTETID_FOR_LANG, ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-05 tretten sørøst V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 419 min, lunsj Hafjell Pizza Drive & Restaurant; ingen årsaker
- 2026-12-05 tretten sørøst V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 419 min, lunsj Pizzabakeren; BRUDD_VENTETID_FOR_LANG, ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-05 tretten sørøst V3: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 419 min, lunsj Hafjell Pizza Drive & Restaurant; BRUDD_VENTETID_FOR_LANG
- 2026-12-05 tretten sørøst V3: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 215 min, avbrutt AVBRUTT_VENTETID_FOR_LANG; BRUDD_VENTETID_FOR_LANG, KJEDE_UFULLSTENDIG
- 2026-12-05 tretten sørøst V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 419 min, lunsj Hafjell Pizza Drive & Restaurant; ingen årsaker
- 2026-12-05 tretten sørøst V1: **USIKKER** (PAKKE_USIKKER) 419 min, lunsj Pizzabakeren; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-05 tretten sørøst V3: **USIKKER** (PAKKE_USIKKER) 419 min, lunsj Skårsetcafe; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud vest V1: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud vest V3: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud vest V1: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud vest V3: **USIKKER** (PAKKE_USIKKER) 266 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud vest V1: **USIKKER** (PAKKE_USIKKER) 281 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 87 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 mortensrud vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 86 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 mortensrud vest V3: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud vest V1: **USIKKER** (PAKKE_USIKKER) 286 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 87 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 mortensrud vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 90 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 mortensrud vest V3: **USIKKER** (PAKKE_USIKKER) 296 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud sørøst V1: **USIKKER** (PAKKE_USIKKER) 262 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud sørøst V3: **USIKKER** (PAKKE_USIKKER) 277 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud sørøst V1: **USIKKER** (PAKKE_USIKKER) 262 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud sørøst V3: **USIKKER** (PAKKE_USIKKER) 256 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud sørøst V1: **USIKKER** (PAKKE_USIKKER) 262 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud sørøst V3: **USIKKER** (PAKKE_USIKKER) 256 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud sørøst V1: **USIKKER** (PAKKE_USIKKER) 262 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud sørøst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 92 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 mortensrud sørøst V3: **USIKKER** (PAKKE_USIKKER) 256 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud sørøst V1: **USIKKER** (PAKKE_USIKKER) 262 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud sørøst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 83 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 mortensrud sørøst V3: **USIKKER** (PAKKE_USIKKER) 256 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud nordøst V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 340 min, lunsj Smakshuset; ingen årsaker
- 2026-12-09 mortensrud nordøst V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 333 min, lunsj Burger King; ingen årsaker
- 2026-12-09 mortensrud nordøst V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 335 min, lunsj Egon Lørenskog; ingen årsaker
- 2026-12-09 mortensrud nordøst V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 331 min, lunsj Burger King; ingen årsaker
- 2026-12-09 mortensrud nordøst V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 214 min, lunsj Sanremo Restaurant & Pizzeria, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-09 mortensrud nordøst V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 60 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-09 mortensrud nordøst V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 335 min, lunsj Sanremo Restaurant & Pizzeria; ingen årsaker
- 2026-12-09 mortensrud nordøst V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 215 min, lunsj Burger King, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-09 mortensrud nordøst V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 60 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-09 mortensrud nordøst V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 333 min, lunsj Burger King; ingen årsaker
- 2026-12-09 mortensrud nordøst V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 320 min, lunsj Cardamom; ingen årsaker
- 2026-12-09 mortensrud nordøst V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 205 min, lunsj Burger King, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-09 mortensrud nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 82 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 mortensrud nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 85 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 mortensrud nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 82 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 mortensrud nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 84 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 mortensrud nordvest V3: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Fjordvogna; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 85 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 mortensrud nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 84 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 mortensrud nordvest V1: **USIKKER** (PAKKE_USIKKER) 281 min, lunsj Fjordvogna; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud nordvest V3: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Fjordvogna; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud nordvest V3: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Fjordvogna; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud nordvest V1: **USIKKER** (PAKKE_USIKKER) 281 min, lunsj Fjordvogna; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 mortensrud nordvest V1: **USIKKER** (PAKKE_USIKKER) 281 min, lunsj Fjordvogna; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 nesttun nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 80 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 nesttun nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 92 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 nesttun nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 80 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 nesttun nordvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 45 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-09 nesttun nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 312 min, lunsj Dolly Dimples Fjøsanger; ingen årsaker
- 2026-12-09 nesttun nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 92 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 nesttun nordvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 45 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-09 nesttun nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 297 min, lunsj Dolly Dimples Fjøsanger; ingen årsaker
- 2026-12-09 nesttun nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 282 min, lunsj Dolly Dimples Fjøsanger; ingen årsaker
- 2026-12-09 nesttun nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 324 min, lunsj Dolly Dimples Fjøsanger; ingen årsaker
- 2026-12-09 nesttun nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 309 min, lunsj Dolly Dimples Fjøsanger; ingen årsaker
- 2026-12-09 nesttun nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 282 min, lunsj Dolly Dimples Fjøsanger; ingen årsaker
- 2026-12-09 nesttun nord V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 238 min, lunsj Asian Corner; ingen årsaker
- 2026-12-09 nesttun nord V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 241 min, lunsj Asian Corner; ingen årsaker
- 2026-12-09 nesttun nord V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 200 min, lunsj Asian Corner, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-09 nesttun nord V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 29 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-09 nesttun nord V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 253 min, lunsj Baker Brun; ingen årsaker
- 2026-12-09 nesttun nord V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 171 min, lunsj Asian Corner, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-09 nesttun nord V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 29 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-09 nesttun nord V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 241 min, lunsj Baker Brun; ingen årsaker
- 2026-12-09 nesttun nord V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 199 min, lunsj Asian Corner, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-09 nesttun nord V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 255 min, lunsj Baker Brun; ingen årsaker
- 2026-12-09 nesttun nord V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 245 min, lunsj Baker Brun; ingen årsaker
- 2026-12-09 nesttun nord V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 31 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-09 nesttun sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 91 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 nesttun sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 94 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 nesttun sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 91 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 nesttun sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 91 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 nesttun sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 91 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 nesttun sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 94 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 nesttun sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 91 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 nesttun sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 99 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 nesttun sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 91 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 nesttun sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 94 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 nesttun sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 99 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 nesttun sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 87 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 nesttun sørøst V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 244 min, lunsj Stallen; ingen årsaker
- 2026-12-09 nesttun sørøst V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 244 min, lunsj Stallen; ingen årsaker
- 2026-12-09 nesttun sørøst V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 261 min, lunsj Stallen; ingen årsaker
- 2026-12-09 nesttun sørøst V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 286 min, lunsj Stallen; ingen årsaker
- 2026-12-09 nesttun sørøst V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 261 min, lunsj Stallen; ingen årsaker
- 2026-12-09 nesttun sørøst V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 286 min, lunsj Stallen; ingen årsaker
- 2026-12-09 nesttun sørøst V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 286 min, lunsj Stallen; ingen årsaker
- 2026-12-09 nesttun sørøst V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 244 min, lunsj Stallen; ingen årsaker
- 2026-12-09 nesttun sørøst V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 261 min, lunsj Stallen; ingen årsaker
- 2026-12-09 nesttun sørøst V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 261 min, lunsj Stallen; ingen årsaker
- 2026-12-09 ranheim nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 158 min, lunsj Pizzabakeren Ranheim; TOMT_RESULTAT_ENTUR, ÅPNINGSTID_UKJENT_MÅLTID, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim nordvest V1: **USIKKER** (PAKKE_USIKKER) 280 min, lunsj Pizzabakeren Ranheim; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 ranheim nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 278 min, lunsj Café Benoni; ingen årsaker
- 2026-12-09 ranheim nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 302 min, lunsj Café Benoni; ingen årsaker
- 2026-12-09 ranheim nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 278 min, lunsj Café Benoni; ingen årsaker
- 2026-12-09 ranheim nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 278 min, lunsj Café Benoni; ingen årsaker
- 2026-12-09 ranheim nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 285 min, lunsj Café Benoni; ingen årsaker
- 2026-12-09 ranheim nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 280 min, lunsj Café Benoni; ingen årsaker
- 2026-12-09 ranheim nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 278 min, lunsj Cafe Mocca; ingen årsaker
- 2026-12-09 ranheim nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 278 min, lunsj Café Benoni; ingen årsaker
- 2026-12-09 ranheim nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 270 min, lunsj Café Benoni; ingen årsaker
- 2026-12-09 ranheim nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 302 min, lunsj Cafe Mocca; ingen årsaker
- 2026-12-09 ranheim vest V1: **USIKKER** (PAKKE_USIKKER) 270 min, lunsj Pizzabakeren Ranheim; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 ranheim vest V1: **USIKKER** (PAKKE_USIKKER) 290 min, lunsj SiT Kafe Rotvoll; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 ranheim vest V1: **USIKKER** (PAKKE_USIKKER) 270 min, lunsj Pizzabakeren Ranheim; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 ranheim vest V1: **USIKKER** (PAKKE_USIKKER) 260 min, lunsj SiT Kafe Rotvoll; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 ranheim vest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 250 min, lunsj IKEA Leangen Restaurant; ingen årsaker
- 2026-12-09 ranheim vest V1: **USIKKER** (PAKKE_USIKKER) 302 min, lunsj SiT Kafe Rotvoll; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 ranheim vest V1: **USIKKER** (PAKKE_USIKKER) 270 min, lunsj SiT Kafe Rotvoll; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-09 ranheim vest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 250 min, lunsj IKEA Leangen Restaurant; ingen årsaker
- 2026-12-09 ranheim vest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 260 min, lunsj IKEA Leangen Restaurant; ingen årsaker
- 2026-12-09 ranheim vest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 280 min, lunsj IKEA Leangen Restaurant; ingen årsaker
- 2026-12-09 ranheim vest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 280 min, lunsj IKEA Leangen Restaurant; ingen årsaker
- 2026-12-09 ranheim vest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 260 min, lunsj IKEA Leangen Restaurant; ingen årsaker
- 2026-12-09 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 80 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 88 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 80 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 88 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 80 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 88 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 88 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 86 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 80 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 88 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 86 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 88 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim sørvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 206 min, lunsj Bartepizza Sorgenfri, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim sørvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 216 min, lunsj Flor Kafé, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, ÅPNINGSTID_IKKE_TOLKBAR_MÅLTID, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim sørvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 208 min, lunsj Bartepizza Sorgenfri, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim sørvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 58 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim sørvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 212 min, lunsj Flor Kafé, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, ÅPNINGSTID_IKKE_TOLKBAR_MÅLTID, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim sørvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 58 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 127 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 127 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim sørvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 217 min, lunsj Bartepizza Sorgenfri, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim sørvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 58 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 127 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-09 ranheim sørvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 67 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-09 tretten nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 70 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 tretten nordvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 59 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-09 tretten nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 70 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 tretten nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 110 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 tretten nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 70 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 tretten nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 103 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 tretten nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 70 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 tretten nordvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 59 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-09 tretten nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 108 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 tretten nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 70 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 tretten nordvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 59 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-09 tretten nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 110 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 tretten nord V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 69 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 tretten nord V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 69 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 tretten nord V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 69 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 tretten nord V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 71 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 tretten nord V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 77 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 tretten nord V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 31 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-09 tretten nord V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 69 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-09 tretten nord V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 71 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 tretten nord V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 31 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-09 tretten nord V1: **USIKKER** (PAKKE_USIKKER) 310 min, lunsj A Bite Of Norway Kvitfjelltunet AS; ÅPNINGSTID_IKKE_TOLKBAR_MÅLTID
- 2026-12-09 tretten nord V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 69 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 tretten nord V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 71 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-09 tretten øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 128 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-09 tretten øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 127 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 mortensrud vest V1: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud vest V3: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud vest V1: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud vest V3: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud vest V1: **USIKKER** (PAKKE_USIKKER) 286 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 87 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 mortensrud vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 86 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 mortensrud vest V3: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud vest V1: **USIKKER** (PAKKE_USIKKER) 286 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 87 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 mortensrud vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 90 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 mortensrud vest V3: **USIKKER** (PAKKE_USIKKER) 301 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud sørøst V1: **USIKKER** (PAKKE_USIKKER) 284 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud sørøst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) – min; TOMT_INGEN_AVGANG_ETTER_KLAR_TID, KJEDE_UFULLSTENDIG
- 2026-12-12 mortensrud sørøst V1: **USIKKER** (PAKKE_USIKKER) 284 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud sørøst V3: **USIKKER** (PAKKE_USIKKER) 256 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud sørøst V1: **USIKKER** (PAKKE_USIKKER) 284 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud sørøst V3: **USIKKER** (PAKKE_USIKKER) 256 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud sørøst V1: **USIKKER** (PAKKE_USIKKER) 284 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud sørøst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) – min; TOMT_INGEN_AVGANG_ETTER_KLAR_TID, KJEDE_UFULLSTENDIG
- 2026-12-12 mortensrud sørøst V3: **USIKKER** (PAKKE_USIKKER) 256 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud sørøst V1: **USIKKER** (PAKKE_USIKKER) 284 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud sørøst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 83 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 mortensrud sørøst V3: **USIKKER** (PAKKE_USIKKER) 256 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 82 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 mortensrud nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 85 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 mortensrud nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 82 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 mortensrud nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 84 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 mortensrud nordvest V3: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Fjordvogna; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 85 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 mortensrud nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 84 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 mortensrud nordvest V1: **USIKKER** (PAKKE_USIKKER) 286 min, lunsj Fjordvogna; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud nordvest V3: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Fjordvogna; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud nordvest V3: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Fjordvogna; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud nordvest V1: **USIKKER** (PAKKE_USIKKER) 286 min, lunsj Fjordvogna; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud nordvest V1: **USIKKER** (PAKKE_USIKKER) 286 min, lunsj Fjordvogna; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud sør V1: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Pizzabakeren Kolbotn; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud sør V1: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Pizzabakeren Kolbotn; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud sør V1: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Pizzabakeren Kolbotn; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud sør V1: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Pizzabakeren Kolbotn; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud sør V1: **USIKKER** (PAKKE_USIKKER) 286 min, lunsj Pizzabakeren Kolbotn; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud sør V1: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Pizzabakeren Kolbotn; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud sør V1: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Pizzabakeren Kolbotn; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud sør V3: **USIKKER** (PAKKE_USIKKER) 286 min, lunsj Pizzabakeren Kolbotn; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud sør V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 301 min, lunsj Kolbotn Sushi & Wok Express; ingen årsaker
- 2026-12-12 mortensrud sør V1: **USIKKER** (PAKKE_USIKKER) 286 min, lunsj Pizzabakeren Kolbotn; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud sør V3: **USIKKER** (PAKKE_USIKKER) 286 min, lunsj Pizzabakeren Kolbotn; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 mortensrud sør V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 301 min, lunsj Kolbotn Sushi & Wok Express; ingen årsaker
- 2026-12-12 nesttun nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 80 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 nesttun nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 101 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 nesttun nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 80 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 nesttun nordvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 58 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-12 nesttun nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 286 min, lunsj Dolly Dimples Fjøsanger; ingen årsaker
- 2026-12-12 nesttun nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 101 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 nesttun nordvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 58 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-12 nesttun nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 293 min, lunsj Dolly Dimples Fjøsanger; ingen årsaker
- 2026-12-12 nesttun nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 286 min, lunsj Dolly Dimples Fjøsanger; ingen årsaker
- 2026-12-12 nesttun nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 335 min, lunsj Dolly Dimples Fjøsanger; ingen årsaker
- 2026-12-12 nesttun nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 346 min, lunsj Dolly Dimples Fjøsanger; ingen årsaker
- 2026-12-12 nesttun nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 293 min, lunsj Dolly Dimples Fjøsanger; ingen årsaker
- 2026-12-12 nesttun nord V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 263 min, lunsj Asian Corner; ingen årsaker
- 2026-12-12 nesttun nord V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 256 min, lunsj Asian Corner; ingen årsaker
- 2026-12-12 nesttun nord V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 210 min, lunsj Asian Corner, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-12 nesttun nord V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 28 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-12 nesttun nord V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 252 min, lunsj Baker Brun; ingen årsaker
- 2026-12-12 nesttun nord V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 182 min, lunsj Asian Corner, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-12 nesttun nord V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 28 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-12 nesttun nord V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 256 min, lunsj Baker Brun; ingen årsaker
- 2026-12-12 nesttun nord V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 209 min, lunsj Asian Corner, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-12 nesttun nord V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 252 min, lunsj Baker Brun; ingen årsaker
- 2026-12-12 nesttun nord V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 245 min, lunsj Baker Brun; ingen årsaker
- 2026-12-12 nesttun nord V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 31 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-12 nesttun sørøst V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 234 min, lunsj Stallen; ingen årsaker
- 2026-12-12 nesttun sørøst V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 266 min, lunsj Stallen; ingen årsaker
- 2026-12-12 nesttun sørøst V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 266 min, lunsj Stallen; ingen årsaker
- 2026-12-12 nesttun sørøst V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 266 min, lunsj Stallen; ingen årsaker
- 2026-12-12 nesttun sørøst V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 266 min, lunsj Stallen; ingen årsaker
- 2026-12-12 nesttun sørøst V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 266 min, lunsj Stallen; ingen årsaker
- 2026-12-12 nesttun sørøst V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 266 min, lunsj Stallen; ingen årsaker
- 2026-12-12 nesttun sørøst V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 266 min, lunsj Stallen; ingen årsaker
- 2026-12-12 nesttun sørøst V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 266 min, lunsj Stallen; ingen årsaker
- 2026-12-12 nesttun sørøst V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 266 min, lunsj Stallen; ingen årsaker
- 2026-12-12 nesttun vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 103 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 nesttun vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 111 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 nesttun vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 103 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 nesttun vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 112 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 nesttun vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 103 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 nesttun vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 111 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 nesttun vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 112 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 nesttun vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 112 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 nesttun vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 103 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 nesttun vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 111 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 nesttun vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 112 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 nesttun vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 101 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 158 min, lunsj Pizzabakeren Ranheim; TOMT_RESULTAT_ENTUR, ÅPNINGSTID_UKJENT_MÅLTID, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim nordvest V1: **USIKKER** (PAKKE_USIKKER) 253 min, lunsj Pizzabakeren Ranheim; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 ranheim nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 288 min, lunsj Café Benoni; ingen årsaker
- 2026-12-12 ranheim nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 278 min, lunsj Café Benoni; ingen årsaker
- 2026-12-12 ranheim nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 288 min, lunsj Café Benoni; ingen årsaker
- 2026-12-12 ranheim nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 288 min, lunsj Café Benoni; ingen årsaker
- 2026-12-12 ranheim nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 268 min, lunsj Café Benoni; ingen årsaker
- 2026-12-12 ranheim nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 278 min, lunsj Café Benoni; ingen årsaker
- 2026-12-12 ranheim nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 288 min, lunsj Cafe Mocca; ingen årsaker
- 2026-12-12 ranheim nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 288 min, lunsj Café Benoni; ingen årsaker
- 2026-12-12 ranheim nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 268 min, lunsj Café Benoni; ingen årsaker
- 2026-12-12 ranheim nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 298 min, lunsj Cafe Mocca; ingen årsaker
- 2026-12-12 ranheim vest V1: **USIKKER** (PAKKE_USIKKER) 268 min, lunsj Pizzabakeren Ranheim; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 ranheim vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 165 min, lunsj SiT Kafe Rotvoll; TOMT_RESULTAT_ENTUR, ÅPNINGSTID_UKJENT_MÅLTID, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim vest V1: **USIKKER** (PAKKE_USIKKER) 268 min, lunsj Pizzabakeren Ranheim; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 ranheim vest V1: **USIKKER** (PAKKE_USIKKER) 268 min, lunsj SiT Kafe Rotvoll; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 ranheim vest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 248 min, lunsj IKEA Leangen Restaurant; ingen årsaker
- 2026-12-12 ranheim vest V1: **USIKKER** (PAKKE_USIKKER) 278 min, lunsj SiT Kafe Rotvoll; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 ranheim vest V1: **USIKKER** (PAKKE_USIKKER) 268 min, lunsj SiT Kafe Rotvoll; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 ranheim vest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 248 min, lunsj IKEA Leangen Restaurant; ingen årsaker
- 2026-12-12 ranheim vest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 258 min, lunsj IKEA Leangen Restaurant; ingen årsaker
- 2026-12-12 ranheim vest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 278 min, lunsj IKEA Leangen Restaurant; ingen årsaker
- 2026-12-12 ranheim vest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 268 min, lunsj IKEA Leangen Restaurant; ingen årsaker
- 2026-12-12 ranheim vest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 258 min, lunsj IKEA Leangen Restaurant; ingen årsaker
- 2026-12-12 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 80 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 89 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 80 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 92 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 80 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 89 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 92 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 91 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 80 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 89 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 91 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 100 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim sørvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 204 min, lunsj Bartepizza Sorgenfri, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim sørvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 214 min, lunsj Flor Kafé, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, ÅPNINGSTID_IKKE_TOLKBAR_MÅLTID, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim sørvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 206 min, lunsj Bartepizza Sorgenfri, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim sørvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 56 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim sørvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 215 min, lunsj Bartepizza Sorgenfri, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim sørvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 210 min, lunsj Flor Kafé, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, ÅPNINGSTID_IKKE_TOLKBAR_MÅLTID, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim sørvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 56 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim sørvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 65 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim sørvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 338 min, lunsj Big Bite City Syd; ingen årsaker
- 2026-12-12 ranheim sørvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 225 min, lunsj Flor Kafé, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, ÅPNINGSTID_IKKE_TOLKBAR_MÅLTID, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim sørvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 65 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-12 ranheim sørvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 338 min, lunsj Big Bite City Syd; ingen årsaker
- 2026-12-12 tretten øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 108 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 tretten øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 109 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-12 tretten sørøst V1: **USIKKER** (PAKKE_USIKKER) 359 min, lunsj Pizzabakeren; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 tretten sørøst V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 419 min, lunsj Hafjell Pizza Drive & Restaurant; ingen årsaker
- 2026-12-12 tretten sørøst V1: **USIKKER** (PAKKE_USIKKER) 419 min, lunsj Pizzabakeren; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 tretten sørøst V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 419 min, lunsj Hafjell Pizza Drive & Restaurant; ingen årsaker
- 2026-12-12 tretten sørøst V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 419 min, lunsj Pizzabakeren; BRUDD_VENTETID_FOR_LANG, ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 tretten sørøst V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 419 min, lunsj Hafjell Pizza Drive & Restaurant; ingen årsaker
- 2026-12-12 tretten sørøst V1: **USIKKER** (PAKKE_USIKKER) 359 min, lunsj Pizzabakeren; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 tretten sørøst V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 359 min, lunsj Hafjell Pizza Drive & Restaurant; ingen årsaker
- 2026-12-12 tretten sørøst V3: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 215 min, avbrutt AVBRUTT_VENTETID_FOR_LANG; BRUDD_VENTETID_FOR_LANG, KJEDE_UFULLSTENDIG
- 2026-12-12 tretten sørøst V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 419 min, lunsj Hafjell Pizza Drive & Restaurant; ingen årsaker
- 2026-12-12 tretten sørøst V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 419 min, lunsj Pizzabakeren; BRUDD_VENTETID_FOR_LANG, ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-12 tretten sørøst V3: **USIKKER** (PAKKE_USIKKER) 419 min, lunsj Skårsetcafe; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud vest V1: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud vest V3: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud vest V1: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud vest V3: **USIKKER** (PAKKE_USIKKER) 266 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud vest V1: **USIKKER** (PAKKE_USIKKER) 281 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 87 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 mortensrud vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 86 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 mortensrud vest V3: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud vest V1: **USIKKER** (PAKKE_USIKKER) 286 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 87 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 mortensrud vest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 90 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 mortensrud vest V3: **USIKKER** (PAKKE_USIKKER) 296 min, lunsj Peppes Pizza; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud sørøst V1: **USIKKER** (PAKKE_USIKKER) 262 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud sørøst V3: **USIKKER** (PAKKE_USIKKER) 277 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud sørøst V1: **USIKKER** (PAKKE_USIKKER) 262 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud sørøst V3: **USIKKER** (PAKKE_USIKKER) 256 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud sørøst V1: **USIKKER** (PAKKE_USIKKER) 262 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud sørøst V3: **USIKKER** (PAKKE_USIKKER) 256 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud sørøst V1: **USIKKER** (PAKKE_USIKKER) 262 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud sørøst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 92 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 mortensrud sørøst V3: **USIKKER** (PAKKE_USIKKER) 256 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud sørøst V1: **USIKKER** (PAKKE_USIKKER) 262 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud sørøst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 83 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 mortensrud sørøst V3: **USIKKER** (PAKKE_USIKKER) 256 min, lunsj Grytelokket; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud nordøst V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 340 min, lunsj Smakshuset; ingen årsaker
- 2026-12-15 mortensrud nordøst V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 333 min, lunsj Burger King; ingen årsaker
- 2026-12-15 mortensrud nordøst V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 335 min, lunsj Egon Lørenskog; ingen årsaker
- 2026-12-15 mortensrud nordøst V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 331 min, lunsj Burger King; ingen årsaker
- 2026-12-15 mortensrud nordøst V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 214 min, lunsj Sanremo Restaurant & Pizzeria, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-15 mortensrud nordøst V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 60 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-15 mortensrud nordøst V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 335 min, lunsj Sanremo Restaurant & Pizzeria; ingen årsaker
- 2026-12-15 mortensrud nordøst V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 215 min, lunsj Burger King, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-15 mortensrud nordøst V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 60 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-15 mortensrud nordøst V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 333 min, lunsj Burger King; ingen årsaker
- 2026-12-15 mortensrud nordøst V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 320 min, lunsj Cardamom; ingen årsaker
- 2026-12-15 mortensrud nordøst V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 205 min, lunsj Burger King, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-15 mortensrud nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 82 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 mortensrud nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 85 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 mortensrud nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 82 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 mortensrud nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 84 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 mortensrud nordvest V3: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Fjordvogna; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 85 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 mortensrud nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 84 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 mortensrud nordvest V1: **USIKKER** (PAKKE_USIKKER) 281 min, lunsj Fjordvogna; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud nordvest V3: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Fjordvogna; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud nordvest V3: **USIKKER** (PAKKE_USIKKER) 271 min, lunsj Fjordvogna; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud nordvest V1: **USIKKER** (PAKKE_USIKKER) 281 min, lunsj Fjordvogna; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 mortensrud nordvest V1: **USIKKER** (PAKKE_USIKKER) 281 min, lunsj Fjordvogna; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 nesttun nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 80 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 nesttun nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 92 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 nesttun nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 80 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 nesttun nordvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 45 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-15 nesttun nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 312 min, lunsj Dolly Dimples Fjøsanger; ingen årsaker
- 2026-12-15 nesttun nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 92 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 nesttun nordvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 45 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-15 nesttun nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 297 min, lunsj Dolly Dimples Fjøsanger; ingen årsaker
- 2026-12-15 nesttun nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 282 min, lunsj Dolly Dimples Fjøsanger; ingen årsaker
- 2026-12-15 nesttun nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 324 min, lunsj Dolly Dimples Fjøsanger; ingen årsaker
- 2026-12-15 nesttun nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 309 min, lunsj Dolly Dimples Fjøsanger; ingen årsaker
- 2026-12-15 nesttun nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 282 min, lunsj Dolly Dimples Fjøsanger; ingen årsaker
- 2026-12-15 nesttun nord V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 238 min, lunsj Asian Corner; ingen årsaker
- 2026-12-15 nesttun nord V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 241 min, lunsj Asian Corner; ingen årsaker
- 2026-12-15 nesttun nord V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 200 min, lunsj Asian Corner, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-15 nesttun nord V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 29 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-15 nesttun nord V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 253 min, lunsj Baker Brun; ingen årsaker
- 2026-12-15 nesttun nord V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 171 min, lunsj Asian Corner, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-15 nesttun nord V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 29 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-15 nesttun nord V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 241 min, lunsj Baker Brun; ingen årsaker
- 2026-12-15 nesttun nord V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 199 min, lunsj Asian Corner, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-15 nesttun nord V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 255 min, lunsj Baker Brun; ingen årsaker
- 2026-12-15 nesttun nord V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 245 min, lunsj Baker Brun; ingen årsaker
- 2026-12-15 nesttun nord V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 31 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-15 nesttun sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 91 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 nesttun sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 94 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 nesttun sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 91 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 nesttun sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 91 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 nesttun sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 91 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 nesttun sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 94 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 nesttun sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 91 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 nesttun sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 99 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 nesttun sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 91 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 nesttun sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 94 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 nesttun sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 99 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 nesttun sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 87 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 nesttun sørøst V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 244 min, lunsj Stallen; ingen årsaker
- 2026-12-15 nesttun sørøst V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 244 min, lunsj Stallen; ingen årsaker
- 2026-12-15 nesttun sørøst V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 261 min, lunsj Stallen; ingen årsaker
- 2026-12-15 nesttun sørøst V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 286 min, lunsj Stallen; ingen årsaker
- 2026-12-15 nesttun sørøst V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 261 min, lunsj Stallen; ingen årsaker
- 2026-12-15 nesttun sørøst V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 286 min, lunsj Stallen; ingen årsaker
- 2026-12-15 nesttun sørøst V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 286 min, lunsj Stallen; ingen årsaker
- 2026-12-15 nesttun sørøst V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 244 min, lunsj Stallen; ingen årsaker
- 2026-12-15 nesttun sørøst V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 261 min, lunsj Stallen; ingen årsaker
- 2026-12-15 nesttun sørøst V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 261 min, lunsj Stallen; ingen årsaker
- 2026-12-15 ranheim nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 158 min, lunsj Pizzabakeren Ranheim; TOMT_RESULTAT_ENTUR, ÅPNINGSTID_UKJENT_MÅLTID, KJEDE_UFULLSTENDIG
- 2026-12-15 ranheim nordvest V1: **USIKKER** (PAKKE_USIKKER) 280 min, lunsj Pizzabakeren Ranheim; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 ranheim nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 278 min, lunsj Café Benoni; ingen årsaker
- 2026-12-15 ranheim nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 302 min, lunsj Café Benoni; ingen årsaker
- 2026-12-15 ranheim nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 278 min, lunsj Café Benoni; ingen årsaker
- 2026-12-15 ranheim nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 278 min, lunsj Café Benoni; ingen årsaker
- 2026-12-15 ranheim nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 285 min, lunsj Café Benoni; ingen årsaker
- 2026-12-15 ranheim nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 280 min, lunsj Café Benoni; ingen årsaker
- 2026-12-15 ranheim nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 278 min, lunsj Cafe Mocca; ingen årsaker
- 2026-12-15 ranheim nordvest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 278 min, lunsj Café Benoni; ingen årsaker
- 2026-12-15 ranheim nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 270 min, lunsj Café Benoni; ingen årsaker
- 2026-12-15 ranheim nordvest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 302 min, lunsj Cafe Mocca; ingen årsaker
- 2026-12-15 ranheim vest V1: **USIKKER** (PAKKE_USIKKER) 270 min, lunsj Pizzabakeren Ranheim; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 ranheim vest V1: **USIKKER** (PAKKE_USIKKER) 290 min, lunsj SiT Kafe Rotvoll; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 ranheim vest V1: **USIKKER** (PAKKE_USIKKER) 270 min, lunsj Pizzabakeren Ranheim; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 ranheim vest V1: **USIKKER** (PAKKE_USIKKER) 260 min, lunsj SiT Kafe Rotvoll; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 ranheim vest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 250 min, lunsj IKEA Leangen Restaurant; ingen årsaker
- 2026-12-15 ranheim vest V1: **USIKKER** (PAKKE_USIKKER) 302 min, lunsj SiT Kafe Rotvoll; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 ranheim vest V1: **USIKKER** (PAKKE_USIKKER) 270 min, lunsj SiT Kafe Rotvoll; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 ranheim vest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 250 min, lunsj IKEA Leangen Restaurant; ingen årsaker
- 2026-12-15 ranheim vest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 260 min, lunsj IKEA Leangen Restaurant; ingen årsaker
- 2026-12-15 ranheim vest V3: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 280 min, lunsj IKEA Leangen Restaurant; ingen årsaker
- 2026-12-15 ranheim vest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 280 min, lunsj IKEA Leangen Restaurant; ingen årsaker
- 2026-12-15 ranheim vest V1: **GJENNOMFØRBAR** (GJENNOMFØRBAR) 260 min, lunsj IKEA Leangen Restaurant; ingen årsaker
- 2026-12-15 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 80 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 88 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 80 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-15 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 88 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-15 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 80 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-15 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 88 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-15 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 88 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-15 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 86 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-15 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 80 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-15 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 88 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-15 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 86 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-15 ranheim øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 88 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-15 ranheim sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 102 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 ranheim sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 103 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 ranheim sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 102 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 ranheim sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 103 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 ranheim sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 102 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-15 ranheim sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 103 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 ranheim sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 103 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 ranheim sørvest V1: **USIKKER** (PAKKE_USIKKER) 322 min, lunsj Cafe-sito Dragvoll; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 ranheim sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 103 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-15 ranheim sørvest V1: **USIKKER** (PAKKE_USIKKER) 302 min, lunsj Cafe-sito Dragvoll; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 ranheim sørvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 103 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-15 ranheim sørvest V1: **USIKKER** (PAKKE_USIKKER) 302 min, lunsj Cafe-sito Dragvoll; ÅPNINGSTID_UKJENT_MÅLTID
- 2026-12-15 tretten nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 70 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 tretten nordvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 59 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-15 tretten nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 70 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 tretten nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 110 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 tretten nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 70 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 tretten nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 103 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 tretten nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 70 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 tretten nordvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 59 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-15 tretten nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 108 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 tretten nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 70 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 tretten nordvest V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 59 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-15 tretten nordvest V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 110 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 tretten nord V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 69 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 tretten nord V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 69 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 tretten nord V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 69 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 tretten nord V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 71 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 tretten nord V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 77 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 tretten nord V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 31 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-15 tretten nord V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 69 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-15 tretten nord V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 71 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 tretten nord V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 31 min, avbrutt AVBRUTT_MAKS_GANGTID; BRUDD_MAKS_GANGTID, KJEDE_UFULLSTENDIG
- 2026-12-15 tretten nord V1: **IKKE GJENNOMFØRBAR** (IKKE_GJENNOMFØRBAR) 378 min, lunsj A Bite Of Norway Kvitfjelltunet AS; BRUDD_VENTETID_FOR_LANG, ÅPNINGSTID_IKKE_TOLKBAR_MÅLTID
- 2026-12-15 tretten nord V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 69 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 tretten nord V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 71 min; TOMT_INGEN_LUNSJ_SOM_PASSER, KJEDE_UFULLSTENDIG
- 2026-12-15 tretten øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 128 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG
- 2026-12-15 tretten øst V1: **USIKKER** (MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL) 127 min; TOMT_INGEN_LUNSJSTEDER, KJEDE_UFULLSTENDIG

## 10. Avkastning av parbudsjettet (ulike gjennomførbare opplevelsespar blant de k første pakkene per retning)

| k | 2 | 4 | 6 | 8 | 12 |
|---|---|---|---|---|---|
| ulike gjennomførbare | 12 | 20 | 36 | 36 | 53 |

Første gjennomførbare pakke kom senest som nr. 9 i en retning.

## 8. Dekning per start og dato (standardmodus)

| dato | start | identifiserte par | undersøkt | bevist avvist via stopp | uten kombinasjon | ikke undersøkt | årsaker (ikke undersøkt) | utfall (undersøkte) | grad |
|---|---|---|---|---|---|---|---|---|---|
| 2026-12-05 | mortensrud | 196438 | 48 | 0 | 17 | 196373 | BUDSJETT_RETNING 51176, BUDSJETT_STOPP 145038, BUDSJETT_PAR 159 | GJENNOMFØRBAR 2, PAKKE_USIKKER 33, MANGLENDE_DATAGRUNNLAG 13 | 0 |
| 2026-12-05 | nesttun | 32174 | 46 | 0 | 26 | 32102 | BUDSJETT_RETNING 14310, BUDSJETT_STOPP 17640, BUDSJETT_PAR 106, MÅL_NÅDD 46 | GJENNOMFØRBAR 22, IKKE_GJENNOMFØRBAR 8, MANGLENDE_DATAGRUNNLAG 16 | 0.002 |
| 2026-12-05 | ranheim | 33478 | 48 | 6 | 56 | 33368 | BUDSJETT_RETNING 11006, BUDSJETT_STOPP 22248, BUDSJETT_PAR 114 | GJENNOMFØRBAR 16, PAKKE_USIKKER 6, IKKE_GJENNOMFØRBAR 4, MANGLENDE_DATAGRUNNLAG 22 | 0.003 |
| 2026-12-05 | tretten | 17438 | 14 | 0 | 124 | 17300 | BUDSJETT_RETNING 102, BUDSJETT_STOPP 17166, BUDSJETT_PAR 32 | GJENNOMFØRBAR 4, PAKKE_USIKKER 3, IKKE_GJENNOMFØRBAR 5, MANGLENDE_DATAGRUNNLAG 2 | 0.008 |
| 2026-12-09 | mortensrud | 160816 | 48 | 0 | 37 | 160731 | BUDSJETT_RETNING 33828, BUDSJETT_STOPP 126764, BUDSJETT_PAR 139 | GJENNOMFØRBAR 7, PAKKE_USIKKER 24, IKKE_GJENNOMFØRBAR 5, MANGLENDE_DATAGRUNNLAG 12 | 0.001 |
| 2026-12-09 | nesttun | 54574 | 46 | 0 | 0 | 54528 | BUDSJETT_RETNING 37556, BUDSJETT_STOPP 16794, BUDSJETT_PAR 132, MÅL_NÅDD 46 | GJENNOMFØRBAR 22, IKKE_GJENNOMFØRBAR 8, MANGLENDE_DATAGRUNNLAG 16 | 0.001 |
| 2026-12-09 | ranheim | 51660 | 48 | 0 | 79 | 51533 | BUDSJETT_RETNING 17604, BUDSJETT_STOPP 33832, BUDSJETT_PAR 97 | GJENNOMFØRBAR 16, PAKKE_USIKKER 7, IKKE_GJENNOMFØRBAR 9, MANGLENDE_DATAGRUNNLAG 16 | 0.002 |
| 2026-12-09 | tretten | 27066 | 26 | 0 | 85 | 26955 | BUDSJETT_RETNING 25076, BUDSJETT_STOPP 1820, BUDSJETT_PAR 59 | PAKKE_USIKKER 1, IKKE_GJENNOMFØRBAR 5, MANGLENDE_DATAGRUNNLAG 20 | 0.004 |
| 2026-12-12 | mortensrud | 196320 | 48 | 0 | 17 | 196255 | BUDSJETT_RETNING 51058, BUDSJETT_STOPP 145038, BUDSJETT_PAR 159 | GJENNOMFØRBAR 2, PAKKE_USIKKER 33, MANGLENDE_DATAGRUNNLAG 13 | 0 |
| 2026-12-12 | nesttun | 32174 | 46 | 0 | 26 | 32102 | BUDSJETT_RETNING 14310, BUDSJETT_STOPP 17640, BUDSJETT_PAR 106, MÅL_NÅDD 46 | GJENNOMFØRBAR 22, IKKE_GJENNOMFØRBAR 8, MANGLENDE_DATAGRUNNLAG 16 | 0.002 |
| 2026-12-12 | ranheim | 28530 | 48 | 0 | 48 | 28434 | BUDSJETT_RETNING 5486, BUDSJETT_STOPP 22820, BUDSJETT_PAR 128 | GJENNOMFØRBAR 18, PAKKE_USIKKER 6, IKKE_GJENNOMFØRBAR 10, MANGLENDE_DATAGRUNNLAG 14 | 0.003 |
| 2026-12-12 | tretten | 21164 | 14 | 0 | 124 | 21026 | BUDSJETT_RETNING 102, BUDSJETT_STOPP 20892, BUDSJETT_PAR 32 | GJENNOMFØRBAR 5, PAKKE_USIKKER 4, IKKE_GJENNOMFØRBAR 3, MANGLENDE_DATAGRUNNLAG 2 | 0.007 |
| 2026-12-15 | mortensrud | 229088 | 48 | 0 | 37 | 229003 | BUDSJETT_RETNING 33828, BUDSJETT_STOPP 195036, BUDSJETT_PAR 139 | GJENNOMFØRBAR 7, PAKKE_USIKKER 24, IKKE_GJENNOMFØRBAR 5, MANGLENDE_DATAGRUNNLAG 12 | 0 |
| 2026-12-15 | nesttun | 57550 | 46 | 0 | 0 | 57504 | BUDSJETT_RETNING 40166, BUDSJETT_STOPP 17160, BUDSJETT_PAR 132, MÅL_NÅDD 46 | GJENNOMFØRBAR 22, IKKE_GJENNOMFØRBAR 8, MANGLENDE_DATAGRUNNLAG 16 | 0.001 |
| 2026-12-15 | ranheim | 52490 | 48 | 0 | 66 | 52376 | BUDSJETT_RETNING 17630, BUDSJETT_STOPP 34636, BUDSJETT_PAR 110 | GJENNOMFØRBAR 16, PAKKE_USIKKER 10, MANGLENDE_DATAGRUNNLAG 22 | 0.002 |
| 2026-12-15 | tretten | 30702 | 26 | 0 | 85 | 30591 | BUDSJETT_RETNING 28712, BUDSJETT_STOPP 1820, BUDSJETT_PAR 59 | IKKE_GJENNOMFØRBAR 6, MANGLENDE_DATAGRUNNLAG 20 | 0.004 |

## 9. Kostnad per start og dato (kall per kilde)

| dato | start | retninger | opplevelser | steder | gå | kollektiv | sum kall | sum ms |
|---|---|---|---|---|---|---|---|---|
| 2026-12-05 | mortensrud | 1 | 32 | 138 | 262 | 229 | 662 | 276369 |
| 2026-12-05 | nesttun | 1 | 32 | 123 | 159 | 164 | 479 | 173664 |
| 2026-12-05 | ranheim | 1 | 32 | 135 | 199 | 174 | 541 | 203571 |
| 2026-12-05 | tretten | 1 | 26 | 42 | 88 | 73 | 230 | 95759 |
| 2026-12-09 | mortensrud | 1 | 32 | 138 | 244 | 206 | 621 | 253927 |
| 2026-12-09 | nesttun | 1 | 32 | 123 | 159 | 164 | 479 | 168192 |
| 2026-12-09 | ranheim | 1 | 32 | 132 | 255 | 186 | 606 | 261372 |
| 2026-12-09 | tretten | 1 | 26 | 63 | 34 | 33 | 157 | 45827 |
| 2026-12-12 | mortensrud | 1 | 32 | 138 | 262 | 229 | 662 | 275509 |
| 2026-12-12 | nesttun | 1 | 32 | 123 | 159 | 164 | 479 | 167317 |
| 2026-12-12 | ranheim | 1 | 32 | 132 | 243 | 191 | 599 | 251653 |
| 2026-12-12 | tretten | 1 | 26 | 42 | 88 | 73 | 230 | 96219 |
| 2026-12-15 | mortensrud | 1 | 32 | 138 | 244 | 206 | 621 | 252665 |
| 2026-12-15 | nesttun | 1 | 32 | 123 | 159 | 164 | 479 | 167673 |
| 2026-12-15 | ranheim | 1 | 32 | 144 | 209 | 193 | 579 | 217126 |
| 2026-12-15 | tretten | 1 | 26 | 63 | 34 | 33 | 157 | 46225 |
