/**
 * REISEPLAN SOM SKALERER (v1.218.502): mange reiser, hver med mange etapper. Ren ordning, standard-åpning og søk — ingen DOM/state.
 * Prinsipp: det som gjelder nå står øverst og åpent; resten er én linje hver; fullførte er samlet og lukket.
 */
export const SØK_FRA_ANTALL = 6;   // søkefelt vises først når det er så mange reiser at man trenger det

/**
 * @param grupper [{ id, legs }] i tidsrekkefølge (reiser()); @param statusAv (legs, now) → 'done'|'active'|'future'
 * @returns {{ kommende: object[], ferdige: object[], maler: object[], neste: object|null }}  (maler: generiske reiser, uten tid) kommende: etter avreise (en pågående har alltid startet først, så den står øverst av seg selv); ferdige: nyeste først
 */
export function ordnReiser(grupper, now, statusAv) {
  const erMal = g => g.legs.length > 0 && g.legs.every(l => l.generisk);   // generisk: ingen plan, aldri «kommende» eller «fullført»
  const maler = (grupper || []).filter(erMal);
  const m = (grupper || []).filter(g => !erMal(g)).map(g => ({ ...g, status: statusAv(g.legs, now), avgMs: Date.parse(g.legs[0].depIso) || 0 }));
  const kommende = m.filter(g => g.status !== 'done').sort((a, b) => a.avgMs - b.avgMs);
  const ferdige = m.filter(g => g.status === 'done').sort((a, b) => b.avgMs - a.avgMs);
  return { kommende, ferdige, maler, neste: kommende[0] || null };
}

/** Åpen som standard: bare den som gjelder nå (pågående, ellers neste). Brukerens eget valg (fold.js) vinner over dette. */
export const standardÅpen = (g, neste) => !!neste && g.id === neste.id;

/** Søketeksten en reise kan finnes på: steder, linjer og gjentakelsesdager. */
export function søkeTekst(legs, navnAv) {
  return (legs || []).flatMap(l => [navnAv(l.from), navnAv(l.to), l.line || '', ...(l.gjentak ? ['gjentas'] : [])]).join(' ').toLowerCase();
}
export const treffer = (tekst, q) => { const t = String(q || '').trim().toLowerCase(); return !t || t.split(/\s+/).every(w => tekst.includes(w)); };
