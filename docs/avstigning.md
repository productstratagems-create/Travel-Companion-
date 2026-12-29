# Avstigningen sier hva den ikke vet (v1.218.752)
Jobbover og hjemover viser «Av: …» når avstigningen er kjent. Ellers står én dempet linje (`src/avstigningUkjent.js`, én definisjon): «Velg hvor du går av mot jobb / hjemover» (ingen foretrukket sted), «Leter etter hvor du går av …» (først etter 1,5 s, ro), «Fant ingen reise til jobb / hjem herfra», «Vet ikke hvor denne går av mot jobb / hjemover» (annen tur enn den anbefalte). Aldri for «mot sentrum» eller «alle». Linja er ren tekst; det er ikke bygget en trykkbar vei til å velge jobbstopp. Bundet av `tests/avstigningUkjent.test.js`.

## Lærdom (v1.218.753)
`foretrukket(id)` kaster for alt som ikke er en reisekontekst (`jobb`, `hjem`). v1.218.752 kalte den for alle retninger, og lista ble aldri tegnet utenom jobb/hjem. Nye kall i tegnefunksjonen må kjøres for «alle» også; kallet står bak `_avKontekst`, bundet av `tests/avstigningUkjent.test.js`.
