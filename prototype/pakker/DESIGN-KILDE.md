# Designkilde for prototypen (frosset kopi)

Prototypen bruker en **frosset kopi** av appens visuelle språk. Den lenker ikke til og leser ikke `src/`, og synkroniseres aldri automatisk.

| kopi | kilde | sist endret (commit, dato) | sha256-prefiks (kilde) |
|---|---|---|---|
| `design.frozen.css` (deler) | `src/style/tokens.css` | d628d25 2026-11-18 | `e2f2c2e170c110de` |
| `design.frozen.css` (deler) | `src/style/base.css` | f2b5dd8 2026-11-21 | `f6b20c56bac37d2a` |
| `design.frozen.css` (deler) | `src/style/fonts.css` | d628d25 2026-11-18 | `85c6e0f24ef5e321` |
| `design.frozen.css` (deler) | `src/fonts/LICENSE.md` | d628d25 2026-11-18 | `a8a27cda69d4e1e7` |
| `fonts/*.woff2` | `src/fonts/*.woff2` | d628d25 2026-11-18 | (filkopier, byte-identiske) |

Kopiert ved repo-HEAD `7853b3ee62bbb579ecdc93d9a773d42b76d1164b`.

## Hva er med
`@font-face` (JetBrains Mono, Bebas Neue), alle fargetokens (`tokens.css`, lys/mørk × standard/blågrå) og minimal base (reset, body, typeskala). **Ikke med:** `theme-light.css` og alle komponent-, kart- og brettregler; prototypens egne regler ligger i `prototype.css` og bruker bare tokenene.

## Fontlisens
Begge fontfamiliene er under **SIL Open Font License 1.1**. Full lisenstekst og opphavsrettsmerknader følger fontfilene i `fonts/`: `OFL-JetBrainsMono.txt` (© 2020 The JetBrains Mono Project Authors) og `OFL-BebasNeue.txt` (© 2010 by Dharma Type, slik oppstrøms OFL.txt oppgir det; appens egen `src/fonts/LICENSE.md` skriver «The Bebas Neue Project Authors» — avviket er notert, appens fil er ikke endret). Filene er `latin`/`latin-ext`-delmengder slik Google Fonts leverer dem, uendret.

## Hvis appens design endres
Ingenting skjer her. En eventuell oppdatering er en bevisst, ny kopiering med ny commit-referanse i denne filen.
