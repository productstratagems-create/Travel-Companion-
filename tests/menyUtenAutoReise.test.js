// ⋮-menyen har ikke lenger «auto-reise» (v1.218.417, bestilt): skjermen nås fra menylinja.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
const html = readFileSync('index.html', 'utf8');
const meny = html.slice(html.indexOf('<div id="board-more-menu"'), html.indexOf('<div id="v-board"'));
describe('⋮-menyen', () => {
  it('REPRODUKSJON: har ikke «auto-reise» (feilet mot gammel index.html)', () => {
    expect(meny).not.toMatch(/auto-reise/);
    expect(meny).not.toMatch(/id="smart-btn"/);
  });
  it('de andre valgene står som før', () => {
    ['route-btn', 'fav-btn', 'plan-btn', 'leisure-btn', 'spectate-btn', 'prefs-btn'].forEach(id => expect(meny).toMatch(new RegExp('id="' + id + '"')));
  });
  it('nav.js tåler at knappen mangler', () => {
    expect(readFileSync('src/ui/nav.js', 'utf8')).toMatch(/getElementById\('smart-btn'\)\?\.addEventListener/);
  });
});
