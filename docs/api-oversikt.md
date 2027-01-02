# API-oversikt (v1.218.710)
Hva appen bruker, og hva den gir. Status per tjeneste ses i Innstillinger → Tjenester (`src/api/tjenestelogg.js`).

| Tjeneste | Gir |
|---|---|
| Entur reiseplanlegger (journey-planner v3) | avganger, turens stopp og tider, reiseforslag, sanntid, avvik |
| Entur geokoder | stedssøk, «hvor er jeg» (reverse) |
| Entur stoppesteder (stop-places) | stoppesteder, plattformer |
| Entur sanntid (realtime v2/v1, WebSocket) | kjøretøyposisjoner, forsinkelse, fullsatthet (strømmen logges ikke) |
| Entur mobilitet | delt mobilitet |
| Geoapify (nøkkel) | steder ved stoppet (hovedkilde), Utflukt |
| Overpass (to servere) | reserve for steder, bilstasjoner |
| Valhalla | gangruter, gangtid, trapper |
| Open-Meteo | vær |
| Oslo Bysykkel (GBFS) | bysykkelstasjoner |
| Geonorge (ws/wms/wfs) | stedsnavn, kommune, turløyper, turruter; høyder langs gangruta (`src/api/hoyde.js`) |
| Wikidata, Wikipedia/Commons | severdigheter, omtale, bilder; bilde av stoppet i Gangruta (`src/api/stoppbilder.js`) |
| Mattilsynet | smilefjes |
| Miljødirektoratet | friluftsområder |
| Kartverket (fliser) | topografisk kart; Norges grunnkart i Gangruta (WMS `wms.geonorge.no`) (fliser logges ikke) |
| Stadia Maps, OpenRailwayMap | kartfliser (logges ikke) |

Modalen «Takk til tjenestene» (♥ i toppen av Innstillinger, `src/ui/takkTjenester.js`) viser de samme tjenestene med en linje om hva du får. Testen binder listene sammen.

Gangkartet (🧭 i Gangruta) henter Stadias vektorstil, skrifttyper og vektorfliser (`/styles`, `/fonts`, `/data`); uten svar brukes flisene under. Kartfliser: brukeren velger Kartverkets gråtonekart (standard fra v1.218.841) eller Stadia i Innstillinger; `src/ui/kartReserve.js` sjekker det valgte og viser det andre når det ikke svarer. Status: Innstillinger → testing og måling → Tjenester → «Kartfliser (Stadia)».

Valhalla som map matching-lag er utredet i `docs/valhalla-map-matching.md` (probe, ikke målt ennå; anbefalt nei for demoserveren som sentralt lag).
