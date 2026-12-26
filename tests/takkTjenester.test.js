import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { TAKK, takkHtml } from '../src/ui/takkTjenester.js';
import { åpneTakk } from '../src/ui/takkModal.js';
import { TJENESTE_NAVN } from '../src/api/tjenestelogg.js';
describe('Takk til tjenestene (v1.218.711)', () => {
  it('data: navn, gir og https-url på alle; ingen duplikater', () => {
    for (const t of TAKK) { expect(t.navn && t.gir && t.gruppe).toBeTruthy(); expect(t.url).toMatch(/^https:\/\//); }
    expect(new Set(TAKK.map(t => t.navn)).size).toBe(TAKK.length);
  });
  it('én definisjon: hver tjeneste appen kaller står i listen, og ingen oppføring peker på en tjeneste som ikke finnes', () => {
    const dekket = TAKK.flatMap(t => t.logg);
    expect([...TJENESTE_NAVN].filter(n => !dekket.includes(n))).toEqual([]);
    expect(dekket.filter(n => !TJENESTE_NAVN.includes(n))).toEqual([]);
  });
  it('takkHtml: lenker med noopener, alt escapes', () => {
    const h = takkHtml(); expect(h).toContain('rel="noopener noreferrer"'); expect(h).toContain('target="_blank"'); expect(h).toContain('Entur');
    const e = takkHtml([{ gruppe: '<g>', navn: '<b>x</b>', gir: '"y"', url: 'https://a.b/?a="1"', logg: [] }]);
    expect(e).not.toContain('<b>x</b>'); expect(e).not.toContain('<g>');
  });
  it('modal: åpner, Esc lukker og gir fokus tilbake, utenfor og Lukk lukker, én om gangen', () => {
    const knapp = document.createElement('button'); document.body.append(knapp);
    let m = åpneTakk(document, knapp); expect(document.querySelector('[role="dialog"]')).not.toBeNull();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); expect(document.getElementById('takk-bakgrunn')).toBeNull(); expect(document.activeElement).toBe(knapp);
    åpneTakk(document, knapp); åpneTakk(document, knapp); expect(document.querySelectorAll('#takk-bakgrunn')).toHaveLength(1);
    document.getElementById('takk-bakgrunn').dispatchEvent(new MouseEvent('click', { bubbles: true })); expect(document.getElementById('takk-bakgrunn')).toBeNull();
    åpneTakk(document, knapp); document.querySelector('[data-takk-lukk]').click(); expect(document.getElementById('takk-bakgrunn')).toBeNull();
  });
  it('kilde: ♥-knappen står i headeren til Innstillinger og er bundet i nav.js', () => {
    const h = readFileSync('index.html', 'utf8'), a = h.indexOf('id="v-prefs"'), b = h.indexOf('Menylinja og start', a), knapp = h.indexOf('id="prefs-takk"');
    expect(knapp).toBeGreaterThan(a); expect(knapp).toBeLessThan(b);
    expect(readFileSync('src/ui/nav.js', 'utf8')).toContain("getElementById('prefs-takk')");
  });
});
describe('Takk til tjenestene: meny, om appen og onboardingsidene (v1.218.712)', () => {
  it('begge statiske sider har hver tjeneste (navn og url) — én definisjon', () => {
    for (const f of ['public/install.html', 'public/privacy.html']) {
      const h = readFileSync(f, 'utf8'); expect(h).toContain('id="tjenestene"');
      for (const t of TAKK) { expect(h, f + ' ' + t.navn).toContain('<b>' + t.navn + '</b>'); expect(h, f + ' ' + t.url).toContain('href="' + t.url + '"'); }
    }
  });
  it('♥ i hovedmenyen rett over innstillinger, og lenke i «om appen»; begge bundet og menyen lukkes', () => {
    const h = readFileSync('index.html', 'utf8'), n = readFileSync('src/ui/nav.js', 'utf8');
    expect(h.indexOf('id="takk-meny-btn"')).toBeGreaterThan(h.indexOf('id="fokus-btn"')); expect(h.indexOf('id="takk-meny-btn"')).toBeLessThan(h.indexOf('id="prefs-btn"'));
    expect(h.indexOf('id="om-takk"')).toBeGreaterThan(h.indexOf('>om appen<'));
    expect(n).toMatch(/takk-meny-btn[\s\S]{0,200}closeBoardMenu\(\);\s*åpneTakk/); expect(n).toContain("getElementById('om-takk')");
  });
});
