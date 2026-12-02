/** C1: prototypen er isolert fra appen og rører verken nett, DOM, lagring eller nye kilder. */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { resolve, dirname } from 'node:path';

const walk = d => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap(x => (x.isDirectory() ? walk(d + '/' + x.name) : [d + '/' + x.name])) : []);
const importer = (sti, kilde = fs.readFileSync(sti, 'utf8')) => [...kilde.matchAll(/(?:^|\n)\s*(?:import|export)\s[^;]*?from\s+['"]([^'"]+)['"]|(?:^|\n)\s*import\s+['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g)].map(m => m[1] || m[2] || m[3]);
const PROTO = walk('prototype').filter(f => /\.(js|mjs|html|css)$/.test(f));

describe('prototype/ er isolert', () => {
  it('visningsmodellen (nå i src/pakker/) importerer INGENTING (ren funksjon av søkemodellen); prototypen bruker den via en ren gjenutførsel', () => { expect(PROTO.some(f => f.endsWith('visningsmodell.js'))).toBe(true); expect(importer('src/pakker/visningsmodell.js')).toEqual([]); expect(importer('prototype/pakker/visningsmodell.js')).toEqual(['../../src/pakker/visningsmodell.js']); });
  it('ingen kode i prototype/ importerer fra src/, UNNTATT den ene delte tekstmodellen (flyttet til src/pakker/visningsmodell.js ved UI-integrasjonen; gjenutført i prototype/pakker/visningsmodell.js)', () => { for (const f of PROTO.filter(x => x.endsWith('.js'))) for (const i of importer(f)) expect(i.startsWith('./') || (f.endsWith('prototype/pakker/visningsmodell.js') && i === '../../src/pakker/visningsmodell.js'), f + ' importerer ' + i).toBe(true); });
  it('ingen nettverkskall, DOM, lagring eller tilfeldighet/tid i prototypens JS (kilder og klokke injiseres)', () => {
    for (const f of PROTO.filter(x => x.endsWith('.js') && !x.endsWith('/data/avspilling.js'))) { const t = fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, ''); const oppstart = f.endsWith('/app.js');   // oppstartsfilen (app.js) er den ENESTE som får røre document/window/location/setTimeout; de andre tar `doc` og planlegger som parametre
      expect(t, f).not.toMatch(/\bfetch\s*\(|XMLHttpRequest|WebSocket|localStorage|sessionStorage|indexedDB|navigator\.|Math\.random|Date\.now\(|process\.env|\bimport\(/); if (!oppstart) expect(t, f).not.toMatch(/\bdocument\.|\bwindow\.|\blocation\b|\bsetTimeout\b|\bsetInterval\b|\brequestAnimationFrame\b/); }
  });
  it('ingen fil i src/ (og ingen annen) importerer prototype/, og index.html, package.json og vite-oppsettet nevner den ikke', () => {
    for (const f of walk('src').filter(x => /\.(js|mjs)$/.test(x))) for (const i of importer(f)) expect(resolve(dirname(f), i), f).not.toMatch(/[\\/]prototype[\\/]/);
    expect(fs.readFileSync('index.html', 'utf8')).not.toMatch(/prototype/); const pk = JSON.parse(fs.readFileSync('package.json', 'utf8')); expect(JSON.stringify(pk.scripts || {})).not.toMatch(/prototype/);
    for (const f of ['vite.config.js', 'vite.config.mjs', 'vite.config.ts']) if (fs.existsSync(f)) expect(fs.readFileSync(f, 'utf8')).not.toMatch(/prototype/);
  });
  it('src/ui/nav.js nevner utflukt/pakker bare som menypunktet (menylinjen, valgfritt i innstillinger; produkteiers ordre): ingen import av pakkemodulene', () => { const nav = fs.readFileSync('src/ui/nav.js', 'utf8'); expect(importer('src/ui/nav.js').some(i => /pakker/.test(i))).toBe(false); const rest = nav.split('\n').filter(l => /pakker|utflukt/i.test(l)); for (const l of rest) expect(l, l).toMatch(/v-pakker|_startPakker|utflukt/i); /* ENDRET MED VILJE (produkteiers ordre, 2.12.): Utflukt står nå i menylinjen (valg i innstillinger), men bare som menypunktet v-pakker, uten import av pakkemodulene */ expect(nav.match(/export const NAV_ITEMS = \[[\s\S]*?\];/)[0].split('\n').filter(l => !/^\s*\/\//.test(l) && /pakker|utflukt/i.test(l)).every(l => /v-pakker/.test(l))).toBe(true); });
});

describe('stoppunkt 2: DOM-prototypen er isolert (HTML, CSS, fonter, data, låste filer)', () => {
  const sjekk = f => fs.readFileSync(f, 'utf8'), uten = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '');
  const CSS = ['prototype/pakker/design.frozen.css', 'prototype/pakker/prototype.css'];
  it('index.html: bare relative lenker til prototypens egne filer og ett modulskript (./app.js); ingen absolutte URL-er, ingen src/', () => {
    const h = uten(sjekk('prototype/pakker/index.html')); expect(h).not.toMatch(/https?:\/\/|\/\/[a-z]+\.[a-z]+|\bsrc\/|\.\.\//i); const skript = [...h.matchAll(/<script[^>]*>/g)].map(m => m[0]); expect(skript).toEqual(['<script type="module" src="./app.js">']);
    expect([...h.matchAll(/<link[^>]*href="([^"]+)"/g)].map(m => m[1]).sort()).toEqual(['./design.frozen.css', './prototype.css']);
  });
  it('CSS: ingen @import, url() bare til ./fonts/ innen prototypen, og strengen src/ finnes ikke utenfor kommentarer (ingen lenke til appens stilfiler)', () => {
    for (const f of CSS) { const c = uten(sjekk(f)); expect(c, f).not.toMatch(/@import/); expect(c, f).not.toMatch(/\bsrc\/|\.\.\//); for (const m of c.matchAll(/url\(([^)]+)\)/g)) expect(m[1].replace(/['"]/g, ''), f).toMatch(/^\.\/fonts\/[a-z0-9-]+\.woff2$/); }
  });
  it('den frosne designkopien dokumenterer kilde, commit og dato i filhodet og i DESIGN-KILDE.md; ingen synkronisering finnes', () => {
    const c = sjekk(CSS[0]), d = sjekk('prototype/pakker/DESIGN-KILDE.md'); expect(c).toMatch(/FROSSET DESIGNKOPI/); expect(c).toMatch(/ingen synkronisering/i);
    for (const kilde of ['src/style/tokens.css', 'src/style/base.css', 'src/style/fonts.css']) { expect(c).toContain(kilde); expect(d).toContain(kilde); expect(c).toMatch(new RegExp(kilde.replace(/[./]/g, '\\$&') + ' — [0-9a-f]{7} \\d{4}-\\d{2}-\\d{2} — [0-9a-f]{16}')); }
    expect(d).toMatch(/[0-9a-f]{40}/); expect(d).toMatch(/Ingenting skjer her/); expect(walk('prototype').filter(f => /sync|synk/i.test(f))).toEqual([]);
  });
  it('fontene følger med SIL Open Font License 1.1 og opphavsrettsmerknader (JetBrains Mono og Bebas Neue), og alle fire woff2-filene finnes', () => {
    const jb = sjekk('prototype/pakker/fonts/OFL-JetBrainsMono.txt'), bb = sjekk('prototype/pakker/fonts/OFL-BebasNeue.txt');
    for (const l of [jb, bb]) { expect(l).toMatch(/SIL OPEN FONT LICENSE Version 1\.1/); expect(l).toMatch(/PERMISSION & CONDITIONS/); expect(l).toMatch(/^Copyright/m); expect(l).toMatch(/Reserved Font Name|OFL/); }
    expect(jb).toMatch(/JetBrains Mono Project Authors/); expect(bb).toMatch(/Dharma Type/);
    for (const f of ['jetbrains-mono-latin', 'jetbrains-mono-latin-ext', 'bebas-neue-latin', 'bebas-neue-latin-ext']) expect(fs.statSync(`prototype/pakker/fonts/${f}.woff2`).size).toBeGreaterThan(5000);
    expect(sjekk('prototype/pakker/DESIGN-KILDE.md')).toMatch(/SIL Open Font License 1\.1/);
  });
  it('data/avspilling.js er en ren ES-modul (ingen import, ingen fetch) under 3 MB', () => { const d = sjekk('prototype/pakker/data/avspilling.js'); expect(d).not.toMatch(/\bimport\b|\bfetch\b/); expect(fs.statSync('prototype/pakker/data/avspilling.js').size).toBeLessThan(3 * 1024 * 1024); });
  // Korrigeringsrunde stoppunkt 2 (godkjent av produkteier): visningsmodell.js og visningsmodell.test.js er ÅPNET med begrunnelse (kategorier etter årsaksklasse, felles oversikt, søkestatus; se docs/c1-stoppunkt1.md «Runde 6»).
  // UI-integrasjonen (produkteiers ordre): visningsmodell.js er FLYTTET til src/pakker/ uten innholdsendring (hashen under er filens egen, nå på nytt sted); prototypen gjenutfører den.
  // UI-integrasjonen la til `avbruttAvBruker` (status «Søket stoppet av deg» + årsakstekst «Du stoppet søket …») i visningsmodellen: appens Avbryt-knapp. Søkemodellen er uendret.
  // Pen Utflukt: visPakke fikk `dagsforløp` (ikke-tekstlige nøkler: avreise/opplevelse/lunsj/hjemme + klokke|null + type), avledet fra samme etapper som tidslinja og bundet av test. Ingen ny ordlyd.
  // U1: visningsmodellen fikk den rene eksporten `årsakForklaring` (samme tekster som «Usikkert»/«Mangler»/«Datakilde feilet», én definisjon for turmodellen). Ingen endret ordlyd.
  // Hashene er oppdatert til den korrigerte versjonen; tests/c1/scenarier.js er fortsatt byte-identisk med stoppunkt 1 (73300c0c…).
  it('de tre LÅSTE stoppunkt 1-filene er byte-identiske med utgangspunktet (sha256)', async () => {
    const { createHash } = await import('node:crypto'), h = f => createHash('sha256').update(fs.readFileSync(f)).digest('hex');
    expect(h('src/pakker/visningsmodell.js')).toBe('3fd15c3d5d4e3747b05da4565c2a92a2244ca670b2706b7d0ba10660c7fe7d09'); expect(h('tests/c1/scenarier.js')).toBe('73300c0c6fe3e2bf7b142123453352821b8979eba6ea017f86f5fcbeea52c910'); expect(h('tests/c1/visningsmodell.test.js')).toBe('6b26ceb8877eb4763e7bef408042066aee2697e6c68065324082d1371bcd3cc3');
  });
  it('byggeskriptet (tests/c1/byggAvspilling.js) er ikke importert av prototypen, og prototypen importerer aldri fra tests/ eller scratchpad/', () => {
    for (const f of PROTO.filter(x => x.endsWith('.js') && !x.includes('/data/'))) for (const i of importer(f)) expect(i, f).not.toMatch(/tests|scratchpad|byggAvspilling/);
  });
  it('ingen CSS/JS i prototypen er knyttet til appens klassenavn eller DOM-id-er (appens leisure.css-klasser, #v-leisure)', () => { for (const f of [...CSS, ...PROTO.filter(x => x.endsWith('.js') && !x.includes('/data/'))]) expect(uten(sjekk(f)), f).not.toMatch(/v-leisure|\blei-|#v-selected|onboard-chip/); });
});

