// v1.218.612: jobbover får samme avstigningsvurdering som hjemover (produktstrategien kap. 8.3/8.6) — med ÉN søkefunksjon, parametrisert på kontekst.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
const a = readFileSync('src/views/auto.js', 'utf8');
describe('én søkefunksjon for hjem og jobb', () => {
  it('den hjem-spesifikke kopien finnes ikke lenger; søket tar kontekst som parameter og leser konteksten sitt eget sted og preferanse', () => {
    expect(a).not.toMatch(/_hjemSøkOppdater/);
    expect(a).toMatch(/function _kontekstSøkOppdater\(id, nå\)/);
    expect(a).toContain('const liste = kontekstStopp(id), søk = _kontekstSøk[id];');
    expect(a).toContain("forhId = (foretrukket(id) || {}).id || null");
    expect(a).toContain('const forh = foretrukket(id);');
    expect(a).toContain('nå - f.at < HJEM_SØK_MS && f.forhId === forhId');   // endret preferanse gjelder umiddelbart (ikke bare etter cache-utløp)
    expect((a.match(/function _\w*[sS]øk\w*Oppdater/g) || []).length).toBe(1);
  });
  it('hjem og jobb har hver sin post-lager, og hjem-stedene leser fortsatt hjemmets', () => {
    expect(a).toContain('const _kontekstSøk = { hjem: new Map(), jobb: new Map() };'); expect(a).toContain('const _hjemSøk = _kontekstSøk.hjem;');
  });
  it('jobb søker bare når chipen er valgt OG en foretrukket avstigning finnes (ingen spørring uten noe å vurdere); hjem som før', () => {
    expect(a).toContain("if (_atRetning === 'jobb' && jobbListe.length && foretrukket('jobb')) _kontekstSøkOppdater('jobb', nå);");
    expect(a).toContain("if (hjemListe.length) _kontekstSøkOppdater('hjem', nå);");
    expect(a).toContain("if (hjemListeAR.length) _kontekstSøkOppdater('hjem', now);");
  });
  it('hjem-spesifikke avledninger (bytte, gå hjem, raskest) lages bare for hjem', () => {
    expect(a).toMatch(/if \(id !== 'hjem'\) return;\n\s+post\.etapper = hjemFørsteEtapper/);
  });
  it('linjen leser konteksten sin egen preferanse — jobb ikke hjemmets', () => {
    expect(a).toContain('function foretruketAvstigningHtml(hs, id, turId = null)'); expect(a).toContain('rangerAvstigning(hs.perMål, foretrukket(id))');
    expect(a).toContain("foretruketAvstigningHtml(jobbSøk, 'jobb', _anbTurId)"); expect(a).toContain("foretruketAvstigningHtml(hs, 'hjem', _anbTurId)");
    expect(a).not.toMatch(/foretrukket\('hjem'\), _klokke/);
  });
  it('jobbover viser ikke de hjem-spesifikke linjene («gå hjem», raskest fra annet stopp)', () => {
    expect(a).toMatch(/const hjemMerk = _atRetning === 'mot' \? sentrumAvstigningHtml\(kv, _anbTurId\) : _atRetning === 'jobb' \? jobbMerk :/);
    expect(a).toContain("const raskestHtml = _atRetning === 'hjem' ?");
  });
});
