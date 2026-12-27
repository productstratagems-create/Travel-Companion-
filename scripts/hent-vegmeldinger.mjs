/* PROBE for Statens vegvesens DATEX II trafikkmeldinger (v1.218.738, fase 1 i docs/vegmeldinger.md).
 *   VEGVESEN_BRUKER=… VEGVESEN_PASSORD=… node scripts/hent-vegmeldinger.mjs [ut-mappe]
 * Skriver rå respons + sammendrag. Ingen brukerflate leser dette ennå. Kjøres i GitHub Actions
 * (.github/workflows/vegmeldinger-probe.yml) — sandkassen når ikke Vegvesen. Passordet logges aldri. */
import fs from 'node:fs';

const URL_ = process.env.VEGVESEN_URL || 'https://datex-server-get-v3-1.atlas.vegvesen.no/datexapi/GetSituation/pullsnapshotdata';
const ut = process.argv[2] || 'vegmeldinger-probe';
const { VEGVESEN_BRUKER: bruker, VEGVESEN_PASSORD: passord } = process.env;
if (!bruker || !passord) { console.error('Mangler secrets VEGVESEN_BRUKER / VEGVESEN_PASSORD (bestill tilgang først, se docs/vegmeldinger.md).'); process.exit(2); }

const t0 = Date.now();
const r = await fetch(URL_, { headers: { Authorization: 'Basic ' + Buffer.from(bruker + ':' + passord).toString('base64'), Accept: 'application/xml' } });
const tekst = await r.text();
fs.mkdirSync(ut, { recursive: true });
fs.writeFileSync(ut + '/rå.xml', tekst);
const tell = re => (tekst.match(re) || []).length;
const sammendrag = {
  url: URL_, status: r.status, innholdstype: r.headers.get('content-type'), bytes: Buffer.byteLength(tekst), ms: Date.now() - t0,
  rateLimit: Object.fromEntries([...r.headers].filter(([k]) => /rate|limit|retry|cache|age|date|last-modified/i.test(k))),
  situasjoner: tell(/<(\w+:)?situation[ >]/g), situasjonsOppføringer: tell(/<(\w+:)?situationRecord[ >]/g),
  recordTyper: [...new Set([...tekst.matchAll(/xsi:type="(?:\w+:)?(\w+)"/g)].map(m => m[1]))].slice(0, 60),
  harKoordinater: /latitude/i.test(tekst), harGyldighet: /validityTimeSpecification|overallStartTime/i.test(tekst),
  førsteBytes: tekst.slice(0, 300).replace(/\s+/g, ' '),
};
fs.writeFileSync(ut + '/sammendrag.json', JSON.stringify(sammendrag, null, 2));
console.log(JSON.stringify(sammendrag, null, 2));
if (!r.ok) { console.error('Ikke OK: ' + r.status + ' — sjekk autentisering/URL.'); process.exit(1); }
if (!sammendrag.situasjoner) { console.error('Ingen <situation> i svaret: formatet er ikke det forventede (DATEX II 3.1).'); process.exit(1); }
