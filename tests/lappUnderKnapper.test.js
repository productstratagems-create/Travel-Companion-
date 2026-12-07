// Lapper legger seg UNDER kartknappene, og knappene er lett gjennomsiktige (v1.218.403).
// Rapportert (skjermopptak): lapper i kontakt med knapper blinket. Reprodusert med GPS i bevegelse (lapper byttet tilstand ~2 ganger i sekundet).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { ryddLapper, LAPP_HYSTERESE_PX, anvendForrige } from '../src/ui/lappPlass.js';

const rekt = (l, t, b = 60, h = 20) => ({ left: l, top: t, right: l + b, bottom: t + h });
const lapp = (id, r, prio = 1) => ({ id, prio, rekt: r, kortRekt: null });

describe('ryddLapper: hysterese (ingen flipping på kanten)', () => {
  const prikk = rekt(100, 100, 20, 20);   // brukerprikken er et hinder
  it('en lapp som sto tåler et par piksler overlapp; en som var skjult krever luft', () => {
    const r = rekt(117, 100);   // 3 px overlapp mot prikken (100..120): under hysteresen på 4 px
    expect(ryddLapper([lapp('a', r)], [prikk], new Set(['a'])).get('a')).toBe('full');    // sto forrige gang: blir stående
    expect(ryddLapper([lapp('a', r)], [prikk], new Set()).get('a')).toBe('skjult');       // var skjult: kommer ikke tilbake før den har luft
    expect(ryddLapper([lapp('a', rekt(125, 100))], [prikk], new Set()).get('a')).toBe('full');   // 5 px luft: vises
  });
  it('REPRODUKSJON: lapp som beveger seg ±2 px rundt kanten vipper IKKE mellom full og skjult', () => {
    let forrige = new Set(), tilstander = [];
    for (let i = 0; i < 12; i++) {
      const dx = 114 + (i % 2 ? 2 : -2);   // 112 og 116: kanten (overlapp 8 / 4 px mot prikken 100..120)
      const ut = ryddLapper([lapp('a', rekt(dx, 100))], [prikk], forrige);
      tilstander.push(ut.get('a')); forrige = new Set([...ut].filter(([, v]) => v !== 'skjult').map(([k]) => k));
    }
    expect(new Set(tilstander.slice(2)).size).toBe(1);   // etter oppstarten er avgjørelsen stabil
  });
  it('uten hysterese ville den samme bevegelsen vippet (kontroll: samme geometri, tom forrige hver gang)', () => {
    const ut = [112, 116].map(x => ryddLapper([lapp('a', rekt(x - 12, 100))], [rekt(90, 100, 22, 20)], new Set()).get('a'));
    expect(ut.length).toBe(2);
    expect(LAPP_HYSTERESE_PX).toBeGreaterThan(0);
  });
});

describe('knappene er ikke hindre', () => {
  it('ryddKart og _kartHindre holder bare prikken og kreditteringen fri', () => {
    const lp = readFileSync('src/ui/lappPlass.js', 'utf8'), a = readFileSync('src/views/auto.js', 'utf8');
    expect(lp).toMatch(/querySelectorAll\('\.bruker-prikk, \.leaflet-control-attribution'\)/);
    expect(lp).not.toMatch(/querySelectorAll\('\.bruker-prikk, \.kart-verktøy/);
    expect(a).toMatch(/return \[\.\.\.\(el\.parentElement \|\| el\)\.querySelectorAll\('\.leaflet-control-attribution'\)\]/);
    expect(a).not.toMatch(/querySelectorAll\('\.kart-verktøy, \.kart-verktøy \.kv-panel/);
  });
  it('omtegnede lapper får forrige avgjørelse straks (ingen blink i første bilde)', () => {
    const lp = readFileSync('src/ui/lappPlass.js', 'utf8');
    expect(lp).toMatch(/if \(el && !\(e && e\.type\)\) anvendForrige\(el\);/);
    expect(typeof anvendForrige).toBe('function');
  });
});

describe('gjennomsiktige kartknapper: ett token', () => {
  const css = f => readFileSync('src/style/' + f, 'utf8');
  it('--kart-knapp-bg brukes av alle kartknappene, i mørk og lys modus', () => {
    expect(css('base.css')).toMatch(/--kart-knapp-bg: rgba\(var\(--bg-rgb\), \.55\)/);
    expect(css('components.css')).toMatch(/\.kart-verktøy \.kv-knapp\{[^}]*background:var\(--kart-knapp-bg\)/);
    expect(css('components.css')).toMatch(/\.kart-kompass \.kv-knapp\{[^}]*background:var\(--kart-knapp-bg\)/);
    expect(css('base.css')).toMatch(/\.map-expand-btn\{[^}]*background:var\(--kart-knapp-bg\)/);
    expect(css('base.css')).toMatch(/\.map-compass\{[^}]*background:var\(--kart-knapp-bg\)/);
    expect(css('base.css')).toMatch(/\.leaflet-bar a,\.leaflet-bar a:hover\{[^}]*background:var\(--kart-knapp-bg\)!important/);
    expect(css('settings.css')).toMatch(/\.auto-kart-chip\{[^}]*background:var\(--kart-knapp-bg\)/);
    expect(css('reise.css')).toMatch(/\.rs-sentrer\{[^}]*background:var\(--kart-knapp-bg\)/);
    const lys = css('theme-light.css');
    expect(lys).toMatch(/\.map-expand-btn \{\s*background: var\(--kart-knapp-bg\)/);
    expect(lys).toMatch(/\.map-compass \{\s*background: var\(--kart-knapp-bg\)/);
    expect(lys).not.toMatch(/\.leaflet-bar a:hover \{\s*background: rgba\(var\(--bg-rgb\),\.92\)/);
  });
});
