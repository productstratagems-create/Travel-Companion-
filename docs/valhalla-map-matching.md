# Valhalla som map matching-lag (v1.218.790)

**Status: MÅLT ÉN GANG (2026-12-30, kjøring 52841883934)**, lite utvalg: én rute i Oslo, 5 kall per variant, ca. 30 raske kall for rate limit. Sandkassen når ikke Valhalla; tallene kommer fra proben `scripts/maal-valhalla-matching.mjs` (workflow «Valhalla map matching-probe», manuell start), lest fra jobbloggen.

## Spørsmålet
Kan Valhalla (Meili) være et sentralt mellomlag mellom GPS-sporet (`state.posTrail` → `src/userContext.js`) og beslutningsmotoren?

## Det koden viser (lest, ikke prøvd)
- «Vår» Valhalla er den offentlige demoserveren `valhalla1.openstreetmap.de` (`src/api/route.js`, `src/api/gangtrapp.js`). Ingen egen infrastruktur: appen er en statisk PWA uten backend og uten nøkkel. Bare `/route` (gange) brukes i dag; `/trace_attributes` og `/trace_route` er aldri kalt.
- Demoserveren er allerede «den dårligste lenken i kjeden» (429/5xx/tidsavbrudd) og har ikke noe driftsløfte.
- Hver posisjon ville gå til en tredjepart (personvern), og beslutningsmotoren ville vente på et nettkall for noe den i dag regner lokalt.

## Anbefaling (foreløpig, til tallene er inne)
1. **Offentlig demo som sentralt lag: nei.** Ingen driftsløfte, rate limit, en ekstern avhengighet midt i beslutningsmotoren, og posisjon ut av telefonen.
2. **Egen Valhalla/Meili bak en liten proxy:** teknisk mulig, men krever server, drift og kostnad: utenfor dagens statiske arkitektur. Egen beslutning.
3. **Det som har pull:** «ombord langs linja». Der har appen allerede geometrien (turens stopp og linjer fra Entur) og kan matche lokalt uten server. «Snap til vei» for bil er navigasjon, som vi ikke skal konkurrere med.
4. Skulle proben vise at demoserveren duger for et smalt, ikke-sanntids formål (verifisere en avsluttet tur), skisseres det som egen plan. Plassering uansett: mellom `posTrail` og `userContext` (ren inn, ren ut, injisert `fetch`), aldri inne i beslutningsmotoren.

## Funn (kjøring 2026-12-30, GitHub Actions)
| Mål | Verdi |
|---|---|
| `/trace_attributes` finnes / meili påslått | ja: 30 av 30 kall OK |
| CORS fra GitHub Pages-opprinnelsen | `Access-Control-Allow-Origin: *`: nettleseren kan kalle direkte |
| Latens p50 | 10 punkter: 0,25–0,58 s; 30 og 60 punkter: ca. 1,0 s |
| Latens p95 | 0,9–1,03 s |
| Treff innen 15 m, støy 5 m | 100 % (alle tre sporlengder) |
| Treff innen 15 m, støy 25 m | 90 % (10 pkt), 97 % (30 pkt), 92 % (60 pkt), median |
| Første 429 | ingen på 30 raske kall |
| `/route` (kjent rute) | 200 på 0,67 s |
| Tunnel, parallell vei, bane/trikk | ikke målt (bane matches mot vei: ventet feil) |
| Rate limit ved vedvarende bruk | ikke målt (bare 30 kall på rad) |

## Hva tallene sier
- **Teknisk virker det:** endepunktet finnes, CORS slipper oss inn, og matchingen er presis med støy opp mot 25 m.
- **Latensen avgjør:** ca. ett sekund per spor på 30–60 punkter er for tregt for sanntid mellom GPS og beslutningsmotoren (prikken, «ved stoppet»). Det fjerner ikke anbefalingen ovenfor, det bekrefter den.
- **Gjenstår for et smalt, ikke-sanntids formål** (verifisere en avsluttet tur): tunnel, parallell vei, bane og vedvarende rate limit må måles før noe bygges. Utvalget er lite og bare Oslo.
