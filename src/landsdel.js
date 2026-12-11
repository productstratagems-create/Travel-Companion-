/**
 * LANDSDEL (v1.218.446). «Nasjonalt» har femten fylker; en rad rommer fem. Landsdelen er en liten fast tabell fra fylkesnummer — ingen nettverkskall.
 * Inndelingen er statistikkens (SSB), og den er en avgjørelse, ikke et faktum: Telemark hører til Østlandet (ikke Sørlandet, som bare er Agder), og Rogaland til Vestlandet.
 * Nummerne er dagens (fra 2024). Gamle fylkesnavn som er delt (Viken, Troms og Finnmark, Vestfold og Telemark) gir null: vi gjetter ikke. Ren.
 */
export const LANDSDELER = Object.freeze(['Østlandet', 'Sørlandet', 'Vestlandet', 'Trøndelag', 'Nord-Norge']);

/** Fylkesnummer → { fylke, landsdel }. */
export const FYLKER = Object.freeze({
  '03': { fylke: 'Oslo', landsdel: 'Østlandet' }, '31': { fylke: 'Østfold', landsdel: 'Østlandet' }, '32': { fylke: 'Akershus', landsdel: 'Østlandet' },
  '33': { fylke: 'Buskerud', landsdel: 'Østlandet' }, '34': { fylke: 'Innlandet', landsdel: 'Østlandet' }, '39': { fylke: 'Vestfold', landsdel: 'Østlandet' },
  '40': { fylke: 'Telemark', landsdel: 'Østlandet' }, '42': { fylke: 'Agder', landsdel: 'Sørlandet' }, '11': { fylke: 'Rogaland', landsdel: 'Vestlandet' },
  '46': { fylke: 'Vestland', landsdel: 'Vestlandet' }, '15': { fylke: 'Møre og Romsdal', landsdel: 'Vestlandet' }, '50': { fylke: 'Trøndelag', landsdel: 'Trøndelag' },
  '18': { fylke: 'Nordland', landsdel: 'Nord-Norge' }, '55': { fylke: 'Troms', landsdel: 'Nord-Norge' }, '56': { fylke: 'Finnmark', landsdel: 'Nord-Norge' },
});
const norm = s => String(s || '').trim().toLowerCase();
const AV_NAVN = Object.freeze(Object.fromEntries(Object.values(FYLKER).map(f => [norm(f.fylke), f.landsdel])));

/** Landsdelen til et sted med fylkesnummer (foretrukket) eller fylkesnavn, ellers null. */
export function landsdelAv(sted) {
  if (!sted) return null;
  if (sted.fylkeNr && FYLKER[String(sted.fylkeNr).padStart(2, '0')]) return FYLKER[String(sted.fylkeNr).padStart(2, '0')].landsdel;
  return AV_NAVN[norm(sted.fylke)] || null;
}
