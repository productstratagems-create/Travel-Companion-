# Valhalla som map matching-lag (v1.218.790)

**Status: IKKE MÅLT.** Sandkassen når ikke Valhalla. Proben `scripts/maal-valhalla-matching.mjs` (workflow «Valhalla map matching-probe», manuell start) gir tallene; lim dem inn under «Funn» etter første kjøring.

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

## Funn (fylles etter kjøring)
| Mål | Verdi |
|---|---|
| `/trace_attributes` finnes / meili påslått | ikke målt |
| CORS fra GitHub Pages-opprinnelsen | ikke målt |
| Latens p50/p95 (10/30/60 punkter) | ikke målt |
| Treff innen 15 m (støy 5 m / 25 m) | ikke målt |
| Første 429 etter N raske kall | ikke målt |
| Tunnel, parallell vei, bane/trikk | ikke målt (bane matches mot vei: ventet feil) |
