---
name: onboarding-sjekk
description: Rutinen som kjøres før commit på hver endring som rører brukerflate — vurder om brukeren finner, forstår og får verdi av funksjonen, og oppdater onboarding-loopen.
---

# Onboarding-sjekk (kjøres parallelt med utvikling, før commit)

Mål: appen skal hjelpe brukeren å oppdage, forstå og utnytte mulighetene — innebygd, ikke som opplæring. Se `docs/onboarding-evaluering.md`.

1. **Kartlegg.** Hvilken skjerm/funksjon og hvilken persona (ny med GPS · ny uten · eksisterende etter oppdatering · midt i en reise) berører endringen? Ingen brukerflate → skriv «Onboarding: ingen brukerflate» og stopp.
2. **Tre spørsmål.** *Finner* hun den uten å lete? *Forstår* hun hva den gjør og hvorfor det er nyttig *her*? Får hun *verdi* — vet hun hva hun kan gjøre videre, og hører den til situasjonen hun er i? Introduserer den noe bare fordi det finnes? (→ ikke gjør det.)
3. **Friksjon.** Noe som svikter → ny rad i friksjonslogg (id, alvor, hvor ofte, kostnad, tiltak). Rett det i samme endring hvis det er lite; ellers logg det.
4. **Tiltak bare innebygd:** mikrotekst, tomtilstand med neste steg, kontekstuell lenke der funksjonen er relevant, ett lokalt «sett»-flagg som forsvinner når den er brukt. Aldri opplæringsskjerm, aldri avbrytelse.
5. **Verifiser og logg.** Scenariotest (`tests/onboarding/`) eller skjermbilde. Oppdater inventarraden (dom finner/forstår/verdi), skriv en rad i iterasjonsloggen, og linja «Onboarding: …» i `docs/brukertilstand.md` og PR-teksten. Si ærlig at dommen er ekspertvurdering, ikke målt på brukere.
