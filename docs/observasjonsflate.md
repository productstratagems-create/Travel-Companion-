# Observasjonsflaten (`window.__obs`, v1.218.617)

Hva den er: en skrivebeskyttet kopi av det appen *allerede har regnet ut*, for simulering og test. Den regner ingenting og endrer ingenting.

- Aktivering: sett `window.__probe = true` før appen starter (f.eks. `addInitScript`). Uten det finnes ikke `window.__obs`.
- `window.__obs()` gir `{ nå, tavle, anbefaling, ombord }` som ren JSON.
  - `tavle`: `{ stopp, rader[] }`, rad = `{ linje, front, ms, gåOm, rekker, innstilt, best, ankMs, sjId }`. Inkluderer «rekker ikke»-gruppen og raden som står i anbefalingskortet.
  - `anbefaling`: siste forslag til regnskapet (`turId`, `avgangMs`, `info` med gjennomførbarhet, avgangsstatus, grunnlag).
  - `ombord`: `{ dom, modus, lås, tur }`.
- Nye kilder: `registrerObservator(navn, fn)` i `src/observasjon.js`. Bare små, ferdige utvalg — aldri hele interne objekter.
- Forskjell fra DOM: `best` og «rekker ikke»-radene finnes ikke som `.at-rad` i DOM (anbefalt rad står i kortet; «rekker ikke» ligger lukket).
