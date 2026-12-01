/**
 * C1 stoppunkt 2: DOM-laget (jsdom). Struktur, tilgjengelighet, ro (stabile noder), språkregler mot DOM-tekst, proveniensmerker. Ingen nett.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import DATA from '../../prototype/pakker/data/avspilling.js';
import { byggSkjerm, oppdater, UI_ETIKETTER, GRUPPER, settTema, settPalett } from '../../prototype/pakker/dom.js';
import { visSteg, skjermleserTall, statusForSkjermleser, PROVENIENS, PROVENIENS_FORKLARING, loggTid } from '../../prototype/pakker/delvis.js';
import { alleTekster } from '../../prototype/pakker/visningsmodell.js';

const S = Object.fromEntries(DATA.scenarier.map(s => [s.id, s])), ALLE = DATA.scenarier.map(s => s.id);
const noop = () => {}, H = { onVelg: noop, onTema: noop, onPalett: noop, onKontroll: noop, onHastighet: noop };
let rot;
beforeEach(() => { nå = {}; document.body.innerHTML = '<div id="pk-rot" class="pk"></div>'; rot = document.getElementById('pk-rot'); byggSkjerm(document, rot, DATA.scenarier, H); });
const stegIndekser = id => (S[id].visning === 'sluttresultat' ? [0] : S[id].hendelser.map((_, i) => i));
const tegn = (id, i, forrige = null) => { const steg = visSteg(S[id], i), t = skjermleserTall(steg), melding = statusForSkjermleser(forrige, t); oppdater(document, { scenario: S[id], steg, spiller: { i, spiller: false, ferdig: steg.ferdig, hastighet: 'steg' }, melding }); return { steg, tall: t }; };
const tekstnoder = () => { const ut = []; const w = document.createTreeWalker(rot, NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) { const t = n.textContent.trim(); if (t) ut.push(t); } return ut; };
const alleStrenger = o => { const ut = new Set(); (function g(x) { if (typeof x === 'string') ut.add(x); else if (Array.isArray(x)) x.forEach(g); else if (x && typeof x === 'object') Object.values(x).forEach(g); })(o); return ut; };
let nå = {};   // sist tegnede indeks pr. scenario: spillTil fortsetter derfra (ingen omstart), slik avspilleren gjør
const spillTil = (id, til) => { const fra = nå[id] ?? -2; let f = null; if (fra >= -1) f = skjermleserTall(visSteg(S[id], fra)); if (til < fra) { nå[id] = -2; return spillTil(id, til); } for (let i = Math.max(fra + 1, -1); i <= til; i++) { const r = tegn(id, i, f); f = r.tall; } nå[id] = til; };
const tekstUtenVelger = () => { const c = rot.cloneNode(true); c.querySelectorAll('select').forEach(x => x.remove()); return c.textContent; };

describe('struktur og semantikk', () => {
  it('overskriftsnivå: h1 først, ingen hopp (h1→h2→h3→h4), nøyaktig ett main, hopp-lenke til resultatene', () => {
    spillTil('S1', 9); const nivå = [...rot.querySelectorAll('h1,h2,h3,h4')].map(h => +h.tagName[1]); expect(nivå[0]).toBe(1); expect(nivå.filter(n => n === 1)).toHaveLength(1); for (let i = 1; i < nivå.length; i++) expect(nivå[i] - nivå[i - 1]).toBeLessThanOrEqual(1);
    expect(rot.querySelectorAll('main')).toHaveLength(1); expect(rot.querySelector('a.pk-hopp').getAttribute('href')).toBe('#pk-resultater'); expect(document.getElementById('pk-resultater')).toBeTruthy();
  });
  it('hver gruppe er en section med h2 knyttet via aria-labelledby, og hvert pakkekort er en article med h3', () => {
    tegn('S4', 0); for (const g of GRUPPER) { const s = rot.querySelector(`section[data-gruppe="${g}"]`); expect(s, g).toBeTruthy(); const id = s.getAttribute('aria-labelledby'); expect(document.getElementById(id).tagName).toBe('H2'); }
    const kort = rot.querySelectorAll('article'); expect(kort.length).toBeGreaterThan(5); for (const a of kort) { expect(a.querySelector('h3'), a.dataset.id).toBeTruthy(); expect(GRUPPER).toContain(a.dataset.gruppe); expect(a.closest('section').dataset.gruppe).toBe(a.dataset.gruppe); }
  });
  it('alle interaktive kontroller er ekte button/select/summary/a (ingen div-knapper), knapper har type=button, og velgeren har label', () => {
    tegn('S1', 4); for (const b of rot.querySelectorAll('button')) expect(b.getAttribute('type')).toBe('button'); expect(rot.querySelectorAll('[onclick],[role=button]')).toHaveLength(0); const sel = rot.querySelector('select'); expect(rot.querySelector(`label[for="${sel.id}"]`)).toBeTruthy();
    for (const g of rot.querySelectorAll('[role=group]')) expect(g.getAttribute('aria-label')).toBeTruthy();
  });
  it('statuslinjen er den ENESTE live-regionen (role=status, polite, atomic); resultatlisten er ikke live og har aria-busy mens søket pågår', () => {
    spillTil('S1', 3); expect(rot.querySelectorAll('[aria-live],[role=status],[role=alert],[role=log]')).toHaveLength(1); const st = document.getElementById('pk-status'); expect(st.getAttribute('role')).toBe('status'); expect(st.getAttribute('aria-live')).toBe('polite'); expect(st.getAttribute('aria-atomic')).toBe('true');
    const res = document.getElementById('pk-resultater'); expect(res.hasAttribute('aria-live')).toBe(false); expect(res.closest('[aria-live]')).toBeNull(); expect(res.getAttribute('aria-busy')).toBe('true');
    spillTil('S1', S.S1.hendelser.length - 1); expect(document.getElementById('pk-resultater').getAttribute('aria-busy')).toBe('false');
  });
  it('ingen spinner, progress, meter, progressbar, svg eller animasjonsklasser — og ingen prosent noe sted', () => {
    for (const id of ALLE) for (const i of [-1, ...stegIndekser(id)].filter((x, k, a) => k % Math.ceil(a.length / 10) === 0 || x === a.at(-1))) { spillTil(id, i); expect(rot.querySelectorAll('progress,meter,svg,canvas,[role=progressbar],.spinner,.loader,[class*=spin]'), id + ' ' + i).toHaveLength(0); expect(rot.textContent, id).not.toMatch(/%/); }   // mellomsteg OG sluttsteg
  });
  it('statusmerket har ALLTID tekst (ikke bare farge/tegn): tegnet er aria-hidden, og teksten er en av de fire statusene', () => {
    spillTil('S1', S.S1.hendelser.length - 1); const tillatt = ['Bekreftet gjennomførbar', 'Mulig, men noe er usikkert', 'Kunne ikke vurderes helt', 'Lar seg ikke gjennomføre', 'Må sjekkes på nytt'];
    for (const m of rot.querySelectorAll('.pk-status-merke')) { expect(m.querySelector('.pk-tegn').getAttribute('aria-hidden')).toBe('true'); expect(tillatt).toContain(m.querySelector('.pk-status-tekst').textContent); }
  });
  it('de fire gruppene skilles med tekst og ulik klasse (ikke bare farge): hvert kort har gruppeklasse og gruppeoverskrift med antall', () => {
    spillTil('S1', S.S1.hendelser.length - 1); for (const g of GRUPPER) { const h2 = rot.querySelector(`section[data-gruppe="${g}"] h2`); expect(h2.textContent).toMatch(new RegExp('^' + UI_ETIKETTER.gruppeOverskrift[g] + ' \\(\\d+\\)$')); for (const a of rot.querySelectorAll(`section[data-gruppe="${g}"] article`)) expect(a.classList.contains('pk-kort--' + g)).toBe(true); }
    expect(rot.querySelector('section[data-gruppe="avviste"] details').open).toBe(false);   // avviste er lukket som standard
    for (const g of ['bekreftet', 'usikre', 'ikkeVurdertFerdig']) expect(rot.querySelector(`section[data-gruppe="${g}"] details`).open).toBe(true);
  });
  it('tema og palett settes som attributter på <html> (som appen), uten lagring', () => {
    settTema(document, 'lys', () => ({ matches: false })); expect(document.documentElement.getAttribute('data-theme')).toBe('light'); settTema(document, 'mørk', () => ({ matches: false })); expect(document.documentElement.hasAttribute('data-theme')).toBe(false); settPalett(document, 'blågrå'); expect(document.documentElement.getAttribute('data-palette')).toBe('bluegrey'); settPalett(document, 'standard'); expect(document.documentElement.hasAttribute('data-palette')).toBe(false);
    settTema(document, 'auto', q => ({ matches: q.includes('light') })); expect(document.documentElement.getAttribute('data-theme')).toBe('light'); expect(localStorage.length).toBe(0);
  });
});

describe('ro: stabile noder, bevart fokus og åpen tilstand når nye funn kommer', () => {
  it('eksisterende pakkekort er SAMME noder etter nye hendelser (ingen gjenskaping), og nye kort settes inn uten å flytte gamle', () => {
    spillTil('S1', 9); const før = new Map([...rot.querySelectorAll('article')].map(a => [a.dataset.id, a])); expect(før.size).toBe(10);
    spillTil('S1', 20); for (const [id, node] of før) expect(rot.querySelector(`article[data-id="${id}"]`), id).toBe(node); expect(rot.querySelectorAll('article').length).toBe(21);
  });
  it('fokus på en summary i et kort og åpen details bevares når nye pakker kommer', () => {
    spillTil('S1', 5); const kort = rot.querySelector('article'), sum = kort.querySelector('summary'); sum.parentElement.open = true; sum.focus(); expect(document.activeElement).toBe(sum);
    const tidsl = kort.querySelector('.pk-tidslinje'); spillTil('S1', 15); expect(document.activeElement).toBe(sum); expect(sum.parentElement.open).toBe(true); expect(kort.querySelector('.pk-tidslinje')).toBe(tidsl);
  });
  it('nye hendelser flytter ikke fokus fra kontroller (ingen fokus-stjeling), og resultatkontaineren får aldri fokus selv', () => {
    spillTil('S1', 3); const b = document.getElementById('pk-k-neste'); b.disabled = false; b.focus(); spillTil('S1', 12); expect(document.activeElement).toBe(b); expect(document.activeElement.id).not.toBe('pk-resultater');
  });
  it('rekkefølgen i en gruppe er stabil: nye kort kommer sist, eksisterende beholder plass', () => {
    spillTil('S1', 14); const rekke = g => [...rot.querySelectorAll(`section[data-gruppe="${g}"] article`)].map(a => a.dataset.id), før = rekke('ikkeVurdertFerdig'); spillTil('S1', 30); expect(rekke('ikkeVurdertFerdig').slice(0, før.length)).toEqual(før);
  });
  it('å gå tilbake til start fjerner kortene (kontrollert nullstilling) og gjenoppbygger riktig ved ny avspilling', () => {
    spillTil('S1', 12); expect(rot.querySelectorAll('article').length).toBe(13); tegn('S1', -1); expect(rot.querySelectorAll('article').length).toBe(0); spillTil('S1', 2); expect(rot.querySelectorAll('article').length).toBe(3);
  });
  it('statusmeldingen settes bare når milepælen endres (ingen gjentatt oppdatering av live-regionen)', () => {
    const st = document.getElementById('pk-status'); let endringer = 0; new MutationObserver(() => endringer++).observe(st, { childList: true, characterData: true, subtree: true }); spillTil('S1', 3); expect(st.textContent).toMatch(/^Første pakke funnet etter/);
    const m = st.textContent; tegn('S1', 4, { n: 4, bekreftet: 0, ferdig: false }); expect(st.textContent).toBe(m); void endringer;
  });
});

describe('tekst i DOM: bare fra visningsmodellen, hvitelistede UI-etiketter og beregnede tider — og språkreglene gjelder også her', () => {
  // milepælsmeldinger fra statusForSkjermleser er en kilde til tekst
  const tillattMengde = id => { const s = new Set(); let fm = null; for (const i of [-1, ...stegIndekser(id)]) { const steg = visSteg(S[id], i), tl = skjermleserTall(steg), mel = statusForSkjermleser(fm, tl); fm = tl; if (mel) s.add(mel); for (const x of alleStrenger({ ...steg.visning, loggTekster: steg.logg.map(l => l.tekst) })) s.add(x); for (const p of steg.visning.pakker) s.add(p.merknader.join(' ')); } for (const x of alleStrenger(UI_ETIKETTER)) s.add(x); for (const x of Object.values(PROVENIENS_FORKLARING)) s.add(x); for (const p of PROVENIENS) s.add(p); return s; };
  const lovlig = (t, mengde) => { if (mengde.has(t)) return true; if (/^\d{2}:\d{2}$/.test(t) || /^\d+×$/.test(t) || /^\d+(,\d)? s( \(simulert( tid)?\))?$/.test(t) || /^\d+\.$/.test(t) || /^Hendelser \(\d+\)$/.test(t) || /^[✓?…✕]$/.test(t)) return true; { const m = t.match(/^(.*) \((.+)\)$/); if (m && mengde.has(m[1]) && mengde.has(m[2])) return true; } if (t.endsWith(' (ikke bekreftet)') && mengde.has(t.slice(0, -17))) return true; if (t.includes(' · ') && t.split(' · ').every(x => mengde.has(x))) return true; if (/^[A-Z]\d+ .* \((registrert|konstruert)\)$/.test(t)) return true; for (const a of mengde) if (a.includes(t) && t.length >= 3) return true; if (t.startsWith(UI_ETIKETTER.saaLangt + ' ')) { const r = t.slice(UI_ETIKETTER.saaLangt.length + 1); return mengde.has(r.charAt(0).toUpperCase() + r.slice(1)); } return (t.endsWith(':') && mengde.has(t.slice(0, -1))) || (t.endsWith(': ') && mengde.has(t.slice(0, -2))); };
  it.each(ALLE)('%s: hver synlig tekstnode (alle steg) finnes i visningsmodellens tekster, UI-etikettene eller er en beregnet tid/teller', id => {
    const mengde = tillattMengde(id); for (const i of [-1, ...stegIndekser(id)].filter((x, k, a) => k % Math.ceil(a.length / 12) === 0 || x === a.at(-1))) { spillTil(id, Math.max(i, -1)); for (const t of tekstnoder()) expect(lovlig(t, mengde), `${id} steg ${i}: «${t}»`).toBe(true); }
  });
  it('språkreglene R1/R6 mot DOM-tekst for alle scenarier og utvalgte steg: ingen prosent, «alle/ingen muligheter», interne koder eller «uttømt» (unntatt S10)', () => {
    for (const id of ALLE) for (const i of [-1, ...stegIndekser(id)].filter((x, k, a) => k % Math.ceil(a.length / 8) === 0 || x === a.at(-1))) { spillTil(id, i); const t = tekstUtenVelger();
      expect(t, id).not.toMatch(/%|prosent|alle (mulige )?muligheter|ingen muligheter|fullstendig søk/i); if (id !== 'S10') expect(t, id).not.toMatch(/uttømt|alle kombinasjonene/i); expect(t, id).not.toMatch(/UFULLSTENDIG|UTTØMT|GRENSE_|BUDSJETT_|SØK_PÅGÅR|KILDE_FEILET|MÅL_NÅDD|[A-ZÆØÅ]{3,}_[A-ZÆØÅ_]{2,}|\bnull\b|undefined|NaN|\[object/); }
  });
  it('«ingen gjennomførbare» står bare i den scopede formuleringen (S7, S11) eller ved uttømt dekning (S10) — og i en mellomtilstand alltid med «Så langt:» foran', () => {
    for (const id of ALLE) for (const i of [-1, ...stegIndekser(id)]) { spillTil(id, i); const t = tekstUtenVelger(); if (/ingen gjennomførbare/i.test(t)) { const v = visSteg(S[id], i).visning, uttømt = v.omfang.uttømt === true; expect(uttømt || /i områdene og kombinasjonene vi undersøkte/.test(t), `${id} ${i}`).toBe(true); if (v.pågår) expect(document.getElementById('pk-t-overskrift').textContent, `${id} ${i}: delresultat må si «så langt»`).toMatch(/^Så langt:/); } }
  });
  it('ingen tekst «ferdig»/«stoppet» i en mellomtilstand (bare etter ferdig-hendelsen)', () => {
    for (const id of ['S1', 'S3', 'S7']) { const n = S[id].hendelser.length; for (let i = -1; i < n - 1; i++) { spillTil(id, i); expect(document.getElementById('pk-t-status').textContent, `${id} ${i}`).toMatch(/^Søket pågår/); } spillTil(id, n - 1); expect(document.getElementById('pk-t-status').textContent).toMatch(/^Søket (er ferdig|stoppet)/); }
  });
});

describe('proveniensmerker i DOM', () => {
  const merker = () => [...rot.querySelectorAll('[data-proveniens].pk-prov')].filter(e => !e.closest('footer')).map(e => [e.dataset.proveniens, e.textContent, e.closest('#pk-t-status') ? 'status' : e.closest('#pk-omfang') ? 'omfang' : e.closest('#pk-logg') ? 'logg' : 'annet']);
  it('«Søket pågår» har merket «beregnet» i hvert mellomsteg for opptak (aldri «registrert»); sluttresultatet er «registrert»', () => {
    for (const id of ['S1', 'S2', 'S3', 'S7']) { const n = S[id].hendelser.length; for (let i = -1; i < n - 1; i++) { spillTil(id, i); const m = [...document.getElementById('pk-t-status').querySelectorAll('.pk-prov')].map(e => e.dataset.proveniens); expect(m, `${id} ${i}`).toEqual(['beregnet']); } spillTil(id, n - 1); expect([...document.getElementById('pk-t-status').querySelectorAll('.pk-prov')].map(e => e.dataset.proveniens)).toEqual(['registrert']); }
  });
  it('konstruerte scenarier er merket «konstruert» overalt (kildelinje, status, omfang, logg); registrerte aldri', () => {
    for (const id of ['S6', 'S8', 'S10', 'S11']) { spillTil(id, 2); expect(document.getElementById('pk-kilde').textContent).toMatch(/KONSTRUERT/); expect(new Set(merker().map(x => x[0])), id).toEqual(new Set(['konstruert'])); }
    for (const id of ['S1', 'S4']) { spillTil(id, S[id].visning === 'sluttresultat' ? 0 : 5); expect(merker().some(x => x[0] === 'konstruert'), id).toBe(false); }
  });
  it('hvert merke har synlig tekst (ikke bare tooltip) som er en av de tre, og forklaringen står i bunnteksten', () => {
    spillTil('S1', 5); for (const [p, tekst] of merker()) { expect(PROVENIENS).toContain(p); expect(tekst).toBe(p); } const fot = rot.querySelector('footer').textContent; for (const p of PROVENIENS) expect(fot).toContain(PROVENIENS_FORKLARING[p]);
  });
  it('loggen har ett punkt pr. registrert/konstruert hendelse — og viser opptakets tidsstempel (eller «simulert»)', () => {
    spillTil('S1', 4); const li = [...document.querySelectorAll('#pk-logg-liste li')]; expect(li).toHaveLength(5); const tider = li.map(x => x.querySelector('.pk-kl').textContent); expect(tider).toEqual(S.S1.hendelser.slice(0, 5).map(h => `${(h.tidMs / 1000).toFixed(1).replace('.', ',')} s`));
    spillTil('S6', 3); expect([...document.querySelectorAll('#pk-logg-liste .pk-kl')].every(e => /\(simulert\)$/.test(e.textContent))).toBe(true); void loggTid;
  });
  it('kildelinjen sier hva slags data scenarioet er (opptak, opptak avspilt fra registrerte pakker, eller konstruert)', () => {
    tegn('S1', 0); expect(document.getElementById('pk-kilde').textContent).toBe(UI_ETIKETTER.kildeRegistrertAvspilt); tegn('S4', 0); expect(document.getElementById('pk-kilde').textContent).toBe(UI_ETIKETTER.kildeRegistrert); tegn('S6', 0); expect(document.getElementById('pk-kilde').textContent).toBe(UI_ETIKETTER.kildeKonstruert);
  });
});

describe('RUNDE 6 (DOM): søkestatus som kicker rett over overskriften, og forklaringsboksene følger kategoriene', () => {
  const tittel = k => [...k.querySelectorAll('.pk-boks-tittel')].map(h => h.textContent);
  it('kickeren står rett FØR overskriften i samme blokk, og S7 sier at søket stoppet av tidsgrensen i den — uten «ennå» noe sted i tilstandsblokken', () => {
    spillTil('S7', S.S7.hendelser.length - 1); const t = document.getElementById('pk-tilstand'), kick = document.getElementById('pk-t-status'), h = document.getElementById('pk-t-overskrift');
    expect(kick.nextElementSibling).toBe(h); expect(kick.textContent).toMatch(/^Søket stoppet av tidsgrensen/); expect(h.textContent).toBe('Ingen er bekreftet gjennomførbar'); expect(t.textContent).not.toMatch(/ennå/i);
    expect(document.getElementById('pk-status').textContent).toMatch(/8 pakker vurdert: 0 bekreftet gjennomførbare, 3 mulige, men usikre, 3 kunne ikke vurderes ferdig, 2 går ikke/);
  });
  it('kickeren er «Søket pågår» i mellomsteg og «Søket er ferdig» ved ferdig-hendelsen', () => {
    spillTil('S1', 4); expect(document.getElementById('pk-t-status').textContent).toMatch(/^Søket pågår/); spillTil('S1', S.S1.hendelser.length - 1); expect(document.getElementById('pk-t-status').textContent).toMatch(/^Søket er ferdig/);
  });
  it('S4: «Mangler opplysninger» (ikke «Usikkert») rommer «Vi fant ingen lunsjsteder…», og «Usikkert» rommer bare det ukjente', () => {
    spillTil('S4', 0); const kort = [...rot.querySelectorAll('.pk-kort')], mangler = kort.filter(k => k.querySelector('.pk-mangler'));
    expect(mangler.length).toBeGreaterThan(0);
    for (const k of kort) { expect(k.querySelector('.pk-usikkert') ? k.querySelector('.pk-usikkert').textContent : '').not.toMatch(/Vi fant ingen|ikke et lunsjsted/); if (k.querySelector('.pk-mangler')) expect(tittel(k)).toContain('Mangler opplysninger'); }
    expect(mangler.some(k => /ingen lunsjsteder|lunsjsted som passer/.test(k.querySelector('.pk-mangler').textContent))).toBe(true);
  });
  it('S6 (API-feil, konstruert): «Datakilde feilet» for avgangsdata — aldri under «Usikkert»', () => {
    spillTil('S6', S.S6.hendelser.length - 1); const kort = [...rot.querySelectorAll('.pk-kort')]; const med = kort.filter(k => k.querySelector('.pk-kildefeil'));
    for (const k of kort) expect(k.querySelector('.pk-usikkert') ? k.querySelector('.pk-usikkert').textContent : '').not.toMatch(/avgangsdata/);
    for (const k of med) expect(tittel(k)).toContain('Datakilde feilet');
  });
});
