/* KART FØRST I RUTE-TAVLA (v1.218.339): stempel → kart → tittel og knapper → strip → liste. Bestilt av brukeren (skjermbilde 29.11). */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
const html = fs.readFileSync('index.html', 'utf8'), css = fs.readFileSync('src/style/board.css', 'utf8');
const pos = k => { const i = html.indexOf(k); expect(i, k).toBeGreaterThan(-1); return i; };
describe('rekkefølgen i #v-board', () => {
  it('«Din rute»-skjemaet øverst, så stempel, kart, tittel + knapper, strip og liste', () => {
    const v = html.indexOf('id="v-board"'), [d, u, k, h, s, l] = ['id="demo-note"', 'id="board-updated"', 'class="map-wrap"', 'class="board-header-slim"', 'id="line-strip"', 'id="dep-list"'].map(pos);
    expect(v).toBeLessThan(d); expect(d).toBeLessThan(u); expect(u).toBeLessThan(k); expect(k).toBeLessThan(h); expect(h).toBeLessThan(s); expect(s).toBeLessThan(l);
  });
  it('tittelen finnes bare én gang, med alle knappene den bærer (retning, oppdater, mer, profil)', () => {
    expect(html.match(/class="board-header-slim"/g)).toHaveLength(1);
    for (const id of ['station-name-btn', 'dir-btn', 'board-refresh-btn', 'board-more-btn', 'header-profile-chip', 'status-dot', 'via-label', 'dir-dest']) expect(html.match(new RegExp('id="' + id + '"', 'g')), id).toHaveLength(1);
    expect(pos('id="dir-btn"')).toBeGreaterThan(pos('class="board-header-slim"')); expect(pos('id="board-more-btn"')).toBeLessThan(pos('id="line-strip"'));
  });
  it('meldinger (toast, feil, merknad) står fortsatt over kartet', () => {
    for (const id of ['id="board-error"', 'id="board-notice"', 'id="smart-toast"']) expect(pos(id), id).toBeLessThan(pos('class="map-wrap"'));
  });
  it('CSS: under kartet har tittelen ingen skillelinje og litt mindre avstand', () => {
    expect(css).toMatch(/\.map-wrap ~ \.board-header-slim\{border-bottom:none;padding-top:\.2rem;padding-bottom:\.4rem\}/);
  });
});
