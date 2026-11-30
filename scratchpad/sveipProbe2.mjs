/**
 * Kortet, slik det faktisk ser ut — på telefonbredde, i begge moduser.
 *
 * Tre linjer der det før var to. «Ingenting skal hoppe, blafre eller kreve
 * skrolling for å se det avgjørende» er en påstand om PIKSLER, ikke om HTML,
 * og flere feil i denne kodebasen var usynlige i alle tall og åpenbare i ett
 * skjermbilde.
 *
 * Det som måles: at den navngitte veien står på sin EGEN linje under, ikke
 * ved siden av — kommentaren i settings.css:731 beskriver hvorfor et
 * høyrestilt tillegg brøt leserekkefølgen på 414 px, og den advarselen
 * gjelder fortsatt.
 */
import fs from 'node:fs';
import pw from '/opt/node22/lib/node_modules/playwright/index.js';
import esbuild from 'esbuild';

/* AUTO.JS KJØRES I NETTLESEREN, IKKE I NODE.
 *
 * Tre ting stoppet en rett `import` i Node, og de kom én om gangen:
 * `config.js` leser `import.meta.env`, Leaflet rører `window` ved import, og
 * `migrate()` kaller `localStorage` på modulnivå.
 *
 * Jeg holdt på å stable opp shims for alle tre — altså bygge en nettleser i
 * Node for å slippe å bruke den nettleseren prøven alt starter. Bunten
 * lastes derfor i SIDEN, der alle tre finnes på ekte. Det er også det ene
 * stedet målingen er sann: høyder og leserekkefølge er piksler.
 *
 * esbuild er samme verktøy Vite selv bruker og ligger alt i node_modules —
 * ingen ny avhengighet, ingen dev-server.
 */
const bunt = (await esbuild.build({
  entryPoints: ['src/views/auto.js'], bundle: true, format: 'iife',
  globalName: 'AUTO', platform: 'browser', write: false, logLevel: 'silent', loader: { '.css': 'empty' },
  define: { 'import.meta.env.VITE_GEOAPIFY_KEY': '""',
    'import.meta.env.VITE_STADIA_KEY': '""', '__APP_VERSION__': '"probe"' },
})).outputFiles[0].text;

const T = (hh, mm) => new Date(2026, 9, 30, hh, mm, 0).getTime();
const rad = (kode, modus, farge, front) => ({
  lines: [{ code: kode, colour: farge }], frontText: front,
  call: { serviceJourney: { line: { transportMode: modus, id: 'RUT:Line:' + kode } },
    quay: { publicCode: modus === 'bus' ? 'D' : '2' } },
});
const vei = (d, går, framme) => ({ i: 0, d, call: d.call, ms: går, at: framme });

const BUSS = rad('71', 'bus', 'e60000', 'Jernbanetorget');
const TBANE = rad('3', 'metro', 'f5a000', 'Stortinget');
const BUSS74 = rad('74', 'bus', 'e60000', 'Jernbanetorget');

/* Den rapporterte skjermen: buss raskest, T-bane fire minutter senere. */
const KORT = [
  { navn: 'Jernbanetorget, med T-bane som andre vei',
    x: { name: 'Jernbanetorget', options: [
      vei(BUSS, T(7, 19), T(7, 40)), vei(TBANE, T(7, 24), T(7, 44)),
      vei(BUSS74, T(7, 19), T(7, 50))] } },
  { navn: 'Ekeberg camping, bare én vei',
    x: { name: 'Ekeberg camping', options: [vei(BUSS74, T(7, 19), T(7, 44))] } },
  { navn: 'Et langt navn, som må brytes eller kuttes',
    x: { name: 'Nationaltheatret stasjon', options: [
      vei(TBANE, T(7, 24), T(7, 41)), vei(BUSS, T(7, 19), T(7, 46))] } },
];

const css = ['tokens', 'base', 'components', 'settings', 'theme-light']
  .map(f => { try { return fs.readFileSync('src/style/' + f + '.css', 'utf8'); } catch (_) { return ''; } })
  .join('\n');

const b = await pw.chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] });

async function skjerm(tema) {
  const p = await b.newPage({ viewport: { width: 414, height: 420 }, deviceScaleFactor: 2 });
  p.on('pageerror', e => console.error('  [side] ' + e.message));
  /* EN EKTE OPPRINNELSE, IKKE about:blank.
   *
   * `setContent` gir siden en opprinnelse der `localStorage` NEKTES, og
   * bunten kastet derfor under import — «Access is denied for this
   * document». Det var ikke prøvens feil: `storage.js` kalte `localStorage`
   * på modulnivå uten try/catch, og den feilen er ekte i Safaris private
   * modus. Den er rettet. Men prøven skal uansett kjøre i de omgivelsene
   * appen kjører i, ikke i et hjørne av nettleseren ingen bruker. */
  const html = `<!doctype html><html data-theme="${tema}"><meta charset="utf-8">
    <style>${css}
      body{margin:0;padding:16px;font-family:-apple-system,system-ui,sans-serif}
      .set-label{display:block;margin:0 0 .4rem}
      #v-auto > * + *{margin-top:.5rem}
    </style>
    <div id="v-auto"><span class="set-label">dit du ofte skal</span>
    </div>`;
  await p.route('http://probe.local/', r => r.fulfill({ contentType: 'text/html', body: html }));
  await p.goto('http://probe.local/');
  await p.addScriptTag({ content: bunt });
  // Kortene bygges av DEN SENDTE funksjonen, i nettleseren. Fiksturene er
  // rene data og går inn som JSON.
  await p.evaluate(([kort]) => {
    document.getElementById('v-auto').insertAdjacentHTML('beforeend',
      kort.map((k, i) => window.AUTO.kortHtml(k.x, i)).join(''));
    window.AUTO._bindKort(document.getElementById('v-auto'), []);
  }, [KORT]);
  await p.waitForTimeout(200);
  // loddrett dragning åpner ikke et annet kort
  const b2 = await p.locator('.auto-dest').nth(1).boundingBox();
  await p.mouse.move(b2.x + 200, b2.y + 10); await p.mouse.down();
  for (let yy = b2.y + 10; yy <= b2.y + 90; yy += 10) await p.mouse.move(b2.x + 198, yy);
  await p.mouse.up(); await p.waitForTimeout(250);
  console.log(tema, 'loddrett åpner ikke kort 2:', !(await p.evaluate(() => document.querySelectorAll('.auto-dest-rad')[1].classList.contains('vis-slett'))));
  const kortEl = p.locator('.auto-dest').first();
  const box = await kortEl.boundingBox();
  const m = async (l) => console.log(tema, l, JSON.stringify(await p.evaluate(() => { const k = document.querySelector('.auto-dest'); const r = k.getBoundingClientRect(); const d = document.querySelector('.auto-dest-del'); const dr = d.getBoundingClientRect(); return { kortX: Math.round(r.left), kortB: Math.round(r.width), delX: Math.round(dr.left), delB: Math.round(dr.width), delOp: getComputedStyle(d).opacity, åpen: k.closest('.auto-dest-rad').classList.contains('vis-slett'), tekstTop: Math.round(k.querySelector('.auto-dest-name').getBoundingClientRect().top) }; })));
  await m('hvile      ');
  const y = box.y + box.height / 2;
  await p.mouse.move(box.x + box.width - 20, y); await p.mouse.down();
  for (let x = box.x + box.width - 20; x >= box.x + box.width - 80; x -= 10) await p.mouse.move(x, y);
  await m('midt i sveip');
  await p.mouse.up(); await p.waitForTimeout(300);
  await m('åpen       ');
  await p.screenshot({ path: 'scratchpad/sveip-' + tema + '.png' });
  // 1 Hz-TEGNINGEN: bygg kortene på nytt (som _renderBody gjør) og mål transform hvert 40. ms de neste 400 ms.
  const trace = await p.evaluate(async () => {
    const v = document.getElementById('v-auto'); const html = v.innerHTML.replace(/ vis-slett/g, '').replace(/ animer/g, '');
    v.innerHTML = html; void v.offsetHeight;              // nye elementer i hvile; renderen leser layout før klassen legges på
    window.AUTO._gjenopprettSlett(v); window.AUTO._bindKort(v, []);
    const ut = [];
    for (let t = 0; t < 400; t += 40) { const k = document.querySelector('.auto-dest'); ut.push(Math.round(new DOMMatrix(getComputedStyle(k).transform).m41)); await new Promise(r => setTimeout(r, 40)); }
    return ut;
  });
  console.log(tema, 'transform etter ny tegning (px):', trace.join(' '));
  await p.close();
}
await skjerm('dark'); await skjerm('light');
await b.close();
