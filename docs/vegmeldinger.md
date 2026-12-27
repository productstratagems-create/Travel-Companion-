# Veimeldinger fra Statens vegvesen (DATEX II)

Plan: Actions som mellomtjeneste (ingen server). Godkjent rekkefølge:

0. **Bruker:** bestill DATEX-tilgang (datex@vegvesen.no); legg secrets `VEGVESEN_BRUKER` og `VEGVESEN_PASSORD` i repoet.
1. **Probe (v1.218.738, bygget):** `scripts/hent-vegmeldinger.mjs` + `.github/workflows/vegmeldinger-probe.yml` (kun manuell start). Måler autentisering, format, størrelse, svartid og bruksgrenser. Ingen brukerflate.
2. **Pipeline (ikke bygget):** cron hvert 10. minutt skriver forenklet JSON til grenen `data/vegmeldinger`.
3. **Appen (ikke bygget):** merkelapp på avgangsraden og markør på kartet, bare for meldinger som gjelder turens vei/stoppet; alder alltid synlig; ingen globalt banner.

Ikke verifisert: Vegvesens ekte svar, om det er Basic Auth eller nøkkel, bruksgrenser. Fase 2 og 3 planlegges på nytt mot ekte probe-respons.
