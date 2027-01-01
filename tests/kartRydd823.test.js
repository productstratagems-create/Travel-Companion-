// v1.218.823 — PÅ taper ikke mot BYTT/AV, plattformen er kortformens offer, glyfen ligger ikke under knappene.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { ryddLapper, lappType, LAPP_PRIO } from '../src/ui/lappPlass.js';
import { punktIRekter } from '../src/ui/glyfHindring.js';

const r = (l, t) => ({ left: l, top: t, right: l + 100, bottom: t + 20 });
describe('lappPlass: PÅ først', () => {
  it('REPRODUKSJON: uten lapp-på er PÅ «stopp» som BYTT/AV; med den er prioriteten høyere', () => {
    expect(lappType(['lapp-stopp'])).toBe('stopp');
    expect(lappType(['lapp-stopp', 'lapp-på'])).toBe('påstigning');
    expect(LAPP_PRIO.påstigning).toBeLessThan(LAPP_PRIO.stopp);
  });
  it('kolliderer PÅ med BYTT, vinner PÅ, selv om BYTT sto forrige gang', () => {
    const ut = ryddLapper([{ id: 'bytt', prio: LAPP_PRIO.stopp, rekt: r(0, 0) }, { id: 'på', prio: LAPP_PRIO.påstigning, rekt: r(10, 5) }], [], new Set(['bytt']));
    expect(ut.get('på')).toBe('full'); expect(ut.get('bytt')).toBe('skjult');
  });
});
describe('glyf under knapper', () => {
  it('innenfor en rekt (med glyfens halve størrelse) → ja; utenfor → nei', () => {
    expect(punktIRekter({ x: 50, y: 10 }, [r(0, 0)])).toBe(true);
    expect(punktIRekter({ x: 110, y: 10 }, [r(0, 0)])).toBe(true);   // kanten rører glyfen
    expect(punktIRekter({ x: -10, y: 10 }, [r(0, 0)])).toBe(true);   // kanten rører fra venstre
    expect(punktIRekter({ x: -20, y: 10 }, [r(0, 0)])).toBe(false);
    expect(punktIRekter({ x: 200, y: 10 }, [r(0, 0)])).toBe(false);
    expect(punktIRekter(null, [r(0, 0)])).toBe(false);
    expect(punktIRekter({ x: 5, y: 5 }, [])).toBe(false);
  });
});
describe('kilde', () => {
  const s = readFileSync('src/views/selected.js', 'utf8'), css = readFileSync('src/style/selected.css', 'utf8');
  it('PÅ får lapp-på, plattformen ligger i lapp-lang, glyfen sjekkes mot knappene', () => {
    expect(s).toContain("(pk.kind === 'på' ? ' lapp-på' : '')");
    expect(s).toContain("'<span class=\"lapp-lang\">' + esc(t.slice(i)) + '</span>'");
    expect(s).toContain('if (_glyfUnderKnapp(pos))');
  });
  it('luft mellom tilbake og tittel', () => { expect(css).toContain('#v-selected .screen-header .nav-back{margin-right:.9rem}'); });
});
