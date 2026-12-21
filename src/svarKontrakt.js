/**
 * FELLES SVAR-KONTRAKT FOR BESLUTNINGSMOTOREN (v1.218.634, docs/beslutningsmotor.md §5 steg 2).
 * Strategiartefakten (P1): ett svar har et valg, en begrunnelse, en margin og en sikkerhet — og «vet ikke» er en av sikkerhetene, ikke fravær av et svar.
 *
 *   svar({ spørsmål, valg, begrunnelse, margin, sikkerhet, grunn })
 *   anbefaltSvar(a, margin, gjennomf)   fra velgAnbefalt + marginTekst + gjennomførbarhet (src/anbefaling.js)
 *   avstigningSvar(v)                   fra rangerAvstigning (src/avstigningsvalg.js)
 *
 * Ren og additiv: ingen skjerm leser den ennå, ingen eksisterende funksjon er endret. Tar resultatene INN (ingen import), så den ikke kan drive fra dem.
 * Sikkerhet: 'kjent' (grunnlaget holder) · 'anslått' (regnet på et anslag) · 'ukjent' (vi vet ikke). Standard er 'ukjent', aldri 'kjent'.
 */
export const SIKKERHET = Object.freeze(['kjent', 'anslått', 'ukjent']);

export function svar({ spørsmål, valg = null, begrunnelse = null, margin = null, sikkerhet, grunn = null } = {}) {
  // Uten valg er det ingenting å være sikker på: svaret er «ukjent», uansett hva kalleren hevder.
  const s = valg != null && SIKKERHET.includes(sikkerhet) ? sikkerhet : 'ukjent';
  return { spørsmål, valg: valg ?? null, begrunnelse, margin, sikkerhet: s, grunn };
}

/** Sikkerheten bak en gjennomførbarhet ({verdi, grunn} fra gjennomførbarhet()): ukjent med «anslått-gangtid» er «anslått», øvrig ukjent er «ukjent», alt annet «kjent». Én definisjon for kontrakten og regnskapet. Ren. */
export function sikkerhetFra(g) {
  const x = g || { verdi: 'ukjent', grunn: 'ingen-gangtid' };
  return x.verdi === 'ukjent' ? (x.grunn === 'anslått-gangtid' ? 'anslått' : 'ukjent') : 'kjent';
}

/** Anbefalt avgang. `gjennomf` = { verdi, grunn } fra gjennomførbarhet(): ukjent med grunn «anslått-gangtid» er «anslått», øvrig ukjent er «ukjent». */
export function anbefaltSvar(a, margin, gjennomf) {
  if (!a || !a.rad) return svar({ spørsmål: 'anbefalt-avgang', valg: null, sikkerhet: 'ukjent', grunn: 'ingen-avgang-du-rekker' });
  const g = gjennomf || { verdi: 'ukjent', grunn: 'ingen-gangtid' };
  const sikkerhet = sikkerhetFra(g);
  return svar({ spørsmål: 'anbefalt-avgang', valg: a.rad, begrunnelse: a.grunn || null, margin: margin || null, sikkerhet, grunn: g.grunn || null });
}

/** Avstigning. Avvik fra preferansen får en begrunnelse med forskjellen; «ingen data» og «foretrukket uten reise» er «ukjent». */
export function avstigningSvar(v) {
  if (!v || !v.anbefalt || v.status === 'ingen-data') return svar({ spørsmål: 'avstigning', valg: null, sikkerhet: 'ukjent', grunn: 'ingen-data' });
  // Raskeste finnes, men den kan ikke sammenlignes med preferansen: valget står, sikkerheten er «ukjent».
  if (v.status === 'foretrukket-uten-reise') return svar({ spørsmål: 'avstigning', valg: v.anbefalt, sikkerhet: 'ukjent', grunn: 'foretrukket-uten-reise' });
  const begrunnelse = v.status === 'avvik' ? v.forskjellMin + ' min tidligere framme enn foretrukne ' + (v.foretrukket && v.foretrukket.name)
    : v.status === 'foretrukket' ? 'foretrukket' : 'raskeste';
  return svar({ spørsmål: 'avstigning', valg: v.anbefalt, begrunnelse, sikkerhet: 'kjent', grunn: v.status });
}
