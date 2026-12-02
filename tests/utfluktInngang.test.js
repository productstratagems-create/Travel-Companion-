/** Utflukt: inngangen (under innstillinger + lenke fra Utforsk), navigasjon og at andre skjermer er urørt. */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import fs from 'node:fs';

describe('Utflukt: inngang og navigasjon', () => {
  it('index.html har v-pakker (skjult) rett etter v-leisure', () => { const h = fs.readFileSync('index.html', 'utf8'); expect(h).toMatch(/<div id="v-leisure"[^>]*><\/div>[\s\S]{0,200}<div id="v-pakker" tabindex="-1" style="display:none"><\/div>/); });
  it('Utflukt står i menylinjen (endret med vilje 2.12.: tok plassen til ett bytte unna) og er fortsatt under innstillinger', async () => {
    const nav = fs.readFileSync('src/ui/nav.js', 'utf8'); const items = nav.match(/export const NAV_ITEMS = \[[\s\S]*?\];/)[0]; expect(items).toMatch(/v-pakker[\s\S]*utflukt/);
    expect(nav.match(/export const NAV_UNDER_INNSTILLINGER = \[[\s\S]*?\];/)[0]).toMatch(/v-pakker[\s\S]*utflukt/);
  });
  it('show() viser bare v-pakker og skjuler de andre; state.view = pakker', async () => {
    document.body.innerHTML = ['v-board', 'v-selected', 'v-track', 'v-settings', 'v-prefs', 'v-saved', 'v-leisure', 'v-pakker', 'v-auto'].map(v => `<div id="${v}" style="display:none"></div>`).join('') + '<nav id="app-nav"></nav>';
    const { show } = await import('../src/ui/nav.js'), { state } = await import('../src/state.js'); show('v-pakker');
    expect(document.getElementById('v-pakker').style.display).toBe(''); expect(document.getElementById('v-leisure').style.display).toBe('none'); expect(state.view).toBe('pakker');
  });
});

describe('Utflukt: lenken fra Utforsk', () => {
  beforeEach(() => { document.body.innerHTML = '<div id="v-leisure"></div><div id="v-pakker" style="display:none"></div><div id="v-board" style="display:none"></div>'; });
  it('Utforsk viser en synlig lenke øverst (før skjemaet), og et trykk åpner v-pakker og starter oppsettvisningen', async () => {
    const { renderExplore } = await import('../src/views/explore.js'); window._startPakker = vi.fn(); renderExplore();
    const l = document.getElementById('exp-utflukt'); expect(l).toBeTruthy(); expect(l.textContent).toMatch(/dagsturer med 1–3 opplevelser/);
    expect(l.compareDocumentPosition(document.querySelector('.exp-form')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();   // lenken står før skjemaet
    l.click(); expect(window._startPakker).toHaveBeenCalled(); expect(document.getElementById('v-pakker').style.display).toBe(''); expect(document.getElementById('v-leisure').style.display).toBe('none');
  });
});

describe('Utflukt: montering', () => {
  it('monterPakker bygger skjermen i #v-pakker én gang, og søker ikke av seg selv', async () => {
    document.body.innerHTML = '<div id="v-pakker"></div>'; const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(() => { throw new Error('nettverk'); });
    const { monterPakker } = await import('../src/views/pakker.js'); const a = monterPakker(), b = monterPakker();
    expect(a).toBeTruthy(); expect(b).toBeNull(); expect(document.getElementById('uf-start')).toBeTruthy(); expect(document.getElementById('uf-statuslinje').hidden).toBe(true); expect(fetchSpy).not.toHaveBeenCalled(); fetchSpy.mockRestore();
  });
});
