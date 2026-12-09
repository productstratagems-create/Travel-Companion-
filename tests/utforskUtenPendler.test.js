// «← pendler»-lenka er tatt bort fra Utforsk (v1.218.418, bestilt). «← reise» står fortsatt når en reise pågår.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
const uten = f => readFileSync(f, 'utf8').replace(/\/\/.*$/gm, '');   // kommentarer teller ikke
const explore = uten('src/views/explore.js'), leisure = uten('src/views/leisure.js');
describe('Utforsk uten «← pendler»', () => {
  it('REPRODUKSJON: ingen «← pendler» i noen av de to Utforsk-hodene', () => {
    expect(explore).not.toMatch(/← pendler/);
    expect(leisure).not.toMatch(/← pendler/);
  });
  it('«← reise» står bare når en reise pågår', () => {
    expect(explore).toMatch(/state\.jny \? '<button class="lei-mode-btn" id="exp-back">← reise<\/button>' : ''/);
    expect(leisure).toMatch(/state\.jny \? '<button class="lei-mode-btn" id="lei-commute-btn">← reise<\/button>' : ''/);
  });
});
