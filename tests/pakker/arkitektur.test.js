/** Isolasjon og avgrensning (B1): src/pakker/* er rene moduler som ingenting i appen importerer, og som selv ikke rører nettverk, UI eller lagring. */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { resolve, dirname } from 'node:path';

const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(x => (x.isDirectory() ? walk(d + '/' + x.name) : [d + '/' + x.name]));
const importer = (sti, kilde = fs.readFileSync(sti, 'utf8')) => [...kilde.matchAll(/(?:^|\n)\s*(?:import|export)\s[^;]*?from\s+['"]([^'"]+)['"]|(?:^|\n)\s*import\s+['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g)].map(m => m[1] || m[2] || m[3]);
const PAKKER = walk('src/pakker').filter(f => f.endsWith('.js'));
/** De eneste modulene utenfor src/pakker som pakkene får lese (rene eller eksisterende forretningslogikk; ingen API-klienter). */
const TILLATT = new Set(['../reiseberegning.js', '../walkSpeed.js', '../haversine.js', '../opplevelser.js', '../opplevelserScore.js', '../kjokken.js']);   // kjokken.js: ren etikettliste for kjøkken (spisested-ark)

describe('src/pakker/* er isolert', () => {
  it('modulene finnes (B1: konstanter, tid, scenario, grenser, apning, lunsj, retur, planlegg, valider, sammensetning, pakke, monster, opphold; B2: analyse, resultatmodell; utvalg)', () => {
    expect(PAKKER.map(f => f.split('/').pop()).sort()).toEqual(['analyse.js', 'apning.js', 'grenser.js', 'hurtigbuffer.js', 'konstanter.js', 'lunsj.js', 'lunsjVurdering.js', 'monster.js', 'opphold.js', 'pakke.js', 'planlegg.js', 'resultatmodell.js', 'scenario.js', 'sammensetning.js', 'tid.js', 'utvalg.js', 'valider.js', 'retur.js', 'visningsmodell.js', 'turmodell.js', 'tilRute.js', 'lenker.js', 'rute.js', 'stedScore.js', 'stedScoreFrø.js'].sort());   // visningsmodell.js: flyttet hit fra prototype/ ved UI-integrasjonen (rene tekster, importerer ingenting)
  });
  it('importerer bare hverandre og de tillatte eksisterende rene modulene — ingen API-klienter, views, ui eller lagring', () => {
    for (const f of PAKKER) for (const i of importer(f)) expect(i.startsWith('./') || TILLATT.has(i), f + ' importerer ' + i).toBe(true);
  });
  it('ingen nettverkskall, DOM eller lagring i kildeteksten (kilder injiseres)', () => {
    for (const f of PAKKER) { const t = fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, ''); expect(t, f).not.toMatch(/\bfetch\s*\(|enturFetch|XMLHttpRequest|localStorage|sessionStorage|document\.|window\.|navigator\./); }
  });
  it('ingen fil utenfor src/pakker (og ingen annen i src) importerer pakkemodulene', () => {
    // UI-integrasjonen (produkteiers ordre): NØYAKTIG disse tre filene (søkestyring, Oppdag og tidsrammen for «Utflukt») får importere pakkemodulene. Alt annet i src/ er fortsatt avskåret.
    const TILLATT_BRUKERE = new Set(['src/views/pakker.js', 'src/views/utflukt/oppdag.js', 'src/views/utflukt/ramme.js']);
    for (const f of walk('src').filter(x => /\.(js|mjs)$/.test(x) && !x.startsWith('src/pakker/') && !TILLATT_BRUKERE.has(x))) for (const i of importer(f)) expect(resolve(dirname(f), i), f).not.toMatch(/src\/pakker\//);
    for (const f of TILLATT_BRUKERE) expect(fs.existsSync(f), f).toBe(true);
    // index.html har bare beholderen #v-pakker (ingen script/lenke til pakkemodulene)
    expect(fs.readFileSync('index.html', 'utf8').replace(/id="v-pakker"/g, '')).not.toMatch(/pakker/);
  });
  it('de eksisterende modulene pakkene leser, og som ikke skal endres, eksporterer fortsatt det de gjorde', async () => {
    const t = await import('../../src/api/places.js'), r = await import('../../src/reiseberegning.js'), o = await import('../../src/opplevelser.js');
    expect(typeof t.parseOpeningHours).toBe('function'); expect(typeof t.fetchNearbyPlaces).toBe('function'); expect(typeof r.canCatch).toBe('function'); expect(typeof o.velgVisning).toBe('function');
  });
});

describe('dokumentasjonen binder B1-reglene', () => {
  const d = fs.readFileSync('docs/pakker.md', 'utf8');
  it('realismegrenser med begrunnelse, bruddkoder, lunsjområder, retursøk og åpningstidstolker', () => {
    for (const r of [/maksUtreiseMin/, /maksVentMin/, /maksTotalMin/, /BRUDD_UTREISE_FOR_LANG/, /BRUDD_VENTETID_FOR_LANG/, /BRUDD_TOTALVARIGHET_FOR_LANG/, /ikke_vurdert/, /holdeplass/, /deduplis/i, /søkevindu/, /arriveBy/, /uttømmende/, /src\/pakker\/apning\.js/, /parseOpeningHours/, /GANGRUTE_MANGLER_LUNSJ/, /B1/])
      expect(d).toMatch(r);
  });
});
