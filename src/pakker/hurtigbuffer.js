/**
 * HURTIGBUFFER FOR ÉTT SØK (ren). Samme spørsmål gjentas mange ganger i et pakkesøk: reisen start → stopp 1 (E1) er den samme for alle par med samme stopp 1, de samme
 * gangetappene og lunsjområdene går igjen, og samme stopp slås opp av flere par. Bufferen lever bare mens søket pågår (ingen foreldelse mellom søk) og lagrer
 * bare svar som er et faktum — status 'ok' og 'tom' — aldri 'feil'/'mangler' (som kan være forbigående). Treff/bom telles per kilde så effekten kan måles.
 * Nøkler: kollektiv = fra/til (id eller 5 desimaler) + klartid + antall; gå = fra→til (5 desimaler); steder = område (4 desimaler) + radius; opplevelser = stopp-id.
 * Opplevelser kunne også bufres per område (nærliggende stopp), men det ville endre svaret (listene avhenger av stopp), så det er IKKE gjort; se docs/pakker.md.
 */
const k5 = x => (Number.isFinite(x) ? x.toFixed(5) : 'x');
const pid = p => (p && p.id ? String(p.id) : p ? k5(p.lat) + ',' + k5(p.lon) : '∅');

export const NØKLER = Object.freeze({
  kollektiv: (fra, til, ms, n) => `${pid(fra)}>${pid(til)}@${ms}#${n}`,
  gå: (fra, til) => `${k5(fra.lat)},${k5(fra.lon)}>${k5(til.lat)},${k5(til.lon)}`,
  steder: (område, radius) => `${område.lat.toFixed(4)},${område.lon.toFixed(4)}r${radius}`,
  opplevelser: stopp => String(stopp.id),
});
const FAKTUM = new Set(['ok', 'tom']);

export function medHurtigbuffer(kilder) {
  const lager = Object.fromEntries(Object.keys(NØKLER).map(k => [k, new Map()])), treff = Object.fromEntries(Object.keys(NØKLER).map(k => [k, { treff: 0, bom: 0 }]));
  const ut = { ...kilder };
  for (const [navn, nøkkel] of Object.entries(NØKLER)) {
    if (typeof kilder[navn] !== 'function') continue;
    ut[navn] = async (...a) => {
      const n = nøkkel(...a), m = lager[navn];
      if (m.has(n)) { treff[navn].treff++; return structuredClone(await m.get(n)); }
      treff[navn].bom++;
      const løfte = Promise.resolve(kilder[navn](...a)); m.set(n, løfte);
      try { const svar = await løfte; if (!svar || !FAKTUM.has(svar.status)) m.delete(n); return structuredClone(svar); } catch (e) { m.delete(n); throw e; }
    };
  }
  return { kilder: ut, treff: () => JSON.parse(JSON.stringify(treff)) };
}
