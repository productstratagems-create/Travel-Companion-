// Reise: arkitekturreglene som holder visningen et presentasjonslag (ikke en ny motor) og kartet/GPS rolig.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const DIR = 'src/views/reise', filer = fs.readdirSync(DIR).filter(f => f.endsWith('.js')), les = f => fs.readFileSync(path.join(DIR, f), 'utf8');
const uten = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
const importer = s => [...uten(s).matchAll(/(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g)].map(m => m[1] || m[2]);

describe('src/views/reise/ er et avgrenset presentasjonslag', () => {
  it('modulene finnes', () => { expect(filer.sort()).toEqual(['alternativer.js', 'index.js', 'inngang.js', 'kart.js', 'reiseforlop.js', 'situasjon.js', 'tilbud.js', 'topp.js', 'visningsmodell.js']); });
  it('ren logikk (situasjon, visningsmodell): ingen state, DOM, window, nett eller lagring; bare hverandre + canCatch + posisjonsklassene', () => {
    for (const f of ['situasjon.js', 'tilbud.js', 'visningsmodell.js']) { const k = uten(les(f)); expect(k, f).not.toMatch(/\bdocument\b|\bwindow\b|\bnavigator\b|\bfetch\(|localStorage|\bstate\b/); for (const i of importer(les(f))) expect(['./situasjon.js', '../../reiseberegning.js', '../../position.js', '../../ui/stoppOrd.js', '../../anbefaling.js', '../../oppdatert.js', '../../rekkevidde.js', '../../ui/stoppVelger.js', '../../ui/fmt.js'], f + ' importerer ' + i).toContain(i); }
  });
  it('bare inngang.js rører state og de eksisterende motorene (geo, api, journey, auto)', () => {
    for (const f of filer.filter(x => x !== 'inngang.js')) for (const i of importer(les(f))) { expect(i, f + ' importerer ' + i).not.toMatch(/state\.js$|geo\.js$|\/api\/|journey\.js$|views\/auto|auto\.js$|board\.js|selected\.js|track\.js/); }
  });
  it('ingen GPS-watcher, ingen egen timer: ingen watchPosition/getCurrentPosition/setInterval i noen Reise-fil (tikken kommer fra scheduler)', () => { for (const f of filer) expect(uten(les(f)), f).not.toMatch(/watchPosition|getCurrentPosition|locateUser|setInterval\(/); });
  it('ingen window._-skriving utenom oppstartskrokene i index.js (_startReise, _renderReise, _reise, _invalidateReiseMap)', () => {
    for (const f of filer.filter(x => x !== 'index.js')) expect(uten(les(f)), f).not.toMatch(/window\._[A-Za-z]+\s*=/);
    const k = uten(les('index.js')); expect([...k.matchAll(/window\.(_[A-Za-z]+)\s*=/g)].map(m => m[1]).sort()).toEqual(['_invalidateReiseMap', '_reise', '_renderReise', '_startReise'].sort());
  });
  it('kartet følger kartreglene: ingen egne maxZoom eller px-marginer, innramming bare via ramme(), og ingen Leaflet-fitBounds/setView direkte', () => {
    const k = uten(les('kart.js')); expect(k).not.toMatch(/maxZoom|padding\s*:|fitBounds|setView\(|flyTo|panTo/); expect(k).toMatch(/ramme\(map/); expect(k).toMatch(/from '\.\.\/\.\.\/ui\/kartRamme\.js'/);
  });
  it('Reise skriver ikke til state utenom via doBoard/clearJny: ingen tilordning til state.* i noen Reise-fil', () => { for (const f of filer) expect(uten(les(f)), f).not.toMatch(/\bstate\.[A-Za-z]+\s*=[^=]/); });
  it('nav.js, scheduler.js og main.js kobler til Reise bare via krok/mount (ingen import av views/reise/ unntatt monterReise i main.js)', () => {
    expect(importer(fs.readFileSync('src/ui/nav.js', 'utf8')).some(i => /views\/reise|\/reise\//.test(i))).toBe(false); expect(importer(fs.readFileSync('src/scheduler.js', 'utf8')).some(i => /reise\//.test(i))).toBe(false);
    expect(importer(fs.readFileSync('src/main.js', 'utf8')).filter(i => /reise/.test(i))).toEqual(['./views/reise/index.js']);
  });
  it('delte valg: bare inngang.js rører lagring, og den skriver bare Auto-tavlas retning (t.autoTavleRetning via AT_RETNING_KEY) og sortering (saveAutoSort); vaner og filter leses bare', () => {
    for (const f of filer.filter(x => x !== 'inngang.js')) expect(uten(les(f)), f).not.toMatch(/\bstorage\b|localStorage/);
    const k = uten(les('inngang.js')); expect([...k.matchAll(/storage\.(set|remove)\(([^)]*)\)/g)].map(m => m[1] + ':' + m[2].split(',')[0].trim())).toEqual(['set:AT_RETNING_KEY']); expect(k).toMatch(/saveAutoSort\(!!desc\)/); expect(k).toMatch(/saveForetrukketModus\(/);   // foretrukket transportmiddel: delt i t.autoSort via geo.js (ikke en egen lagringsnøkkel i Reise)
    expect(k).not.toMatch(/saveFreq|trackPlace|recordSmartTrip|saveSmartHist|glemSted/);   // vanene lærer appen av doBoard/clearJny, ikke av Reise direkte
  });
  it('userContext.js er ikke tatt i bruk (bevegelse er umålt og gir ingen situasjonsdom): ingen Reise-fil importerer det', () => { for (const f of filer) expect(importer(les(f)).some(i => /userContext|bevegelse|ferdsel/.test(i)), f).toBe(false); });
});
