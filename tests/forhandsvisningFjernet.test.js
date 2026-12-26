import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
describe('«hva er det der?»-forhåndsvisningen er fjernet (v1.218.715)', () => {
  it('ingen DOM, ingen funksjoner, ingen kallsteder, ingen ubrukt CSS', () => {
    const h = readFileSync('index.html', 'utf8'), s = readFileSync('src/views/settings.js', 'utf8'), c = readFileSync('src/style/settings.css', 'utf8');
    expect(h).not.toMatch(/dest-preview|dest-prev-toggle|dest-prev-open|dest-prev-cats|dest-prev-results|hva er det der/);
    expect(s).not.toMatch(/_showDestPreview|_hideDestPreview|_openDestPreview|_fetchDestVenues|EXPLORE_CATS|_destPeekOn|DEST_PEEK_KEY|fetchNearbyPlaces/);
    expect(c).not.toMatch(/\.dest-prev-(cat|cats|row|title|results|emoji|dist|name)\b/);
    expect(c).toMatch(/\.dest-prev-loading,\.dest-prev-empty/);   // brukes av tavla
  });
  it('det lagrede valget t.destPeek ryddes bort ved oppstart', async () => {
    const { storage } = await import('../src/storage.js'); const { ryddUtfaset } = await import('../src/views/settings.js');
    storage.set('t.destPeek', '1'); ryddUtfaset(); expect(storage.get('t.destPeek')).toBeNull();
  });
  it('initSettings rydder (kilde)', () => { expect(readFileSync('src/views/settings.js', 'utf8')).toMatch(/export function initSettings\(\) \{\s*ryddUtfaset\(\);/); });
});
