// v1.218.844 — fotograf og lisens for turbildene: ett samlet kall, og navn som Commons skriver om.
import { it, expect, beforeEach, vi } from 'vitest';
import { hentBildekreditt, _tømBildekreditt } from '../src/api/bildekreditt.js';
const side = (title, uten) => { const em = { Artist: { value: 'N' }, LicenseShortName: { value: 'L' } }; delete em[uten]; return { title, imageinfo: [{ thumburl: 'u/' + title, extmetadata: em }] }; };
beforeEach(_tømBildekreditt);
it('mange på en gang: ett kall, og hvert bilde får sitt eget svar', async () => {
  const hent = vi.fn(async () => ({ query: { normalized: [{ from: 'File:a_b.jpg', to: 'File:A b.jpg' }], pages: { 2: side('File:C.jpg'), 1: side('File:A b.jpg'), 3: side('File:D.jpg', 'Artist') } } }));
  const r = await Promise.all(['a_b.jpg', 'C.jpg', 'D.jpg', 'finnes ikke.jpg'].map(f => hentBildekreditt(f, hent)));
  expect(r.map(x => x && x.url)).toEqual(['u/File:A b.jpg', 'u/File:C.jpg', null, null]);
  expect(hent).toHaveBeenCalledTimes(1); const url = hent.mock.calls[0][0]; expect(url).toContain('titles=File%3Aa_b.jpg|File%3AC.jpg|'); expect(url).toContain('iiurlwidth=960');
  await hentBildekreditt('C.jpg', hent); expect(hent, 'husket').toHaveBeenCalledTimes(1);
});
it('over 50: flere kall', async () => { const hent = vi.fn(async () => ({})); await Promise.all(Array.from({ length: 51 }, (_, i) => hentBildekreditt(i + '.jpg', hent))); expect(hent).toHaveBeenCalledTimes(2); });
it('svikter kallet: null nå, nytt forsøk neste gang', async () => {
  const hent = vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValue({ query: { pages: { 1: side('File:C.jpg') } } });
  expect(await hentBildekreditt('C.jpg', hent)).toBeNull(); expect((await hentBildekreditt('C.jpg', hent)).fotograf).toBe('N');
});
