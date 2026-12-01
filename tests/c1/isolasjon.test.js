/** C1: prototypen er isolert fra appen og rører verken nett, DOM, lagring eller nye kilder. */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { resolve, dirname } from 'node:path';

const walk = d => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap(x => (x.isDirectory() ? walk(d + '/' + x.name) : [d + '/' + x.name])) : []);
const importer = (sti, kilde = fs.readFileSync(sti, 'utf8')) => [...kilde.matchAll(/(?:^|\n)\s*(?:import|export)\s[^;]*?from\s+['"]([^'"]+)['"]|(?:^|\n)\s*import\s+['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g)].map(m => m[1] || m[2] || m[3]);
const PROTO = walk('prototype').filter(f => /\.(js|mjs|html|css)$/.test(f));

describe('prototype/ er isolert', () => {
  it('visningsmodellen finnes og importerer INGENTING (ren funksjon av søkemodellen)', () => { expect(PROTO.some(f => f.endsWith('visningsmodell.js'))).toBe(true); expect(importer('prototype/pakker/visningsmodell.js')).toEqual([]); });
  it('ingen kode i prototype/ importerer fra src/ (stoppunkt 1: søkemodellen er data, ikke en avhengighet)', () => { for (const f of PROTO.filter(x => x.endsWith('.js'))) for (const i of importer(f)) expect(i.startsWith('./') , f + ' importerer ' + i).toBe(true); });
  it('ingen nettverkskall, DOM, lagring eller tilfeldighet/tid i prototypens JS (kilder og klokke injiseres)', () => {
    for (const f of PROTO.filter(x => x.endsWith('.js'))) { const t = fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, ''); expect(t, f).not.toMatch(/\bfetch\s*\(|XMLHttpRequest|WebSocket|localStorage|sessionStorage|indexedDB|document\.|window\.|navigator\.|Math\.random|Date\.now\(|process\.env/); }
  });
  it('ingen fil i src/ (og ingen annen) importerer prototype/, og index.html, package.json og vite-oppsettet nevner den ikke', () => {
    for (const f of walk('src').filter(x => /\.(js|mjs)$/.test(x))) for (const i of importer(f)) expect(resolve(dirname(f), i), f).not.toMatch(/[\\/]prototype[\\/]/);
    expect(fs.readFileSync('index.html', 'utf8')).not.toMatch(/prototype/); const pk = JSON.parse(fs.readFileSync('package.json', 'utf8')); expect(JSON.stringify(pk.scripts || {})).not.toMatch(/prototype/);
    for (const f of ['vite.config.js', 'vite.config.mjs', 'vite.config.ts']) if (fs.existsSync(f)) expect(fs.readFileSync(f, 'utf8')).not.toMatch(/prototype/);
  });
  it('src/ er urørt av C1: ingen ny navigasjon, ingen NAV-referanse til pakker/utflukt', () => { const nav = fs.readFileSync('src/ui/nav.js', 'utf8'); expect(nav).not.toMatch(/pakker|utflukt/i); });
});
