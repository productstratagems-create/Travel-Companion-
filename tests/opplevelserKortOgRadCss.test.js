/** v1.218.690: underkortet ligger over alt i arket (var gjennomsiktig høyt oppe), og «x min senere · y min kortere å gå» bryter linja i stedet for å renne inn i klokkeslettet. */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
const css = readFileSync('src/style/settings.css', 'utf8');
const regel = sel => { const m = css.match(new RegExp('(?:^|\\n)' + sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\{([^}]*)\\}')); return m ? m[1] : ''; };
describe('CSS-regler målt i nettleser (390 px) og festet her', () => {
  it('.rk-under: høyere z-index enn alt innhold i arket, eget stablingsrom', () => { const r = regel('.rk-under'); expect(Number(r.match(/z-index:(\d+)/)[1])).toBeGreaterThanOrEqual(1000); expect(r).toContain('isolation:isolate'); expect(r).toContain('background:var(--card,var(--bg))'); });
  it('.at-mer: ingen nowrap, kan krympe og bryte', () => { const rs = [...css.matchAll(/\n\.at-mer\{([^}]*)\}/g)].map(m => m[1]).join(';'); expect(rs).not.toContain('nowrap'); expect(rs).toContain('min-width:0'); expect(rs).toContain('overflow-wrap:anywhere'); });
});
