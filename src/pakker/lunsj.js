/**
 * LUNSJKANDIDATER FRA FLERE SØKEOMRÅDER (B1). Ren modul: stedene hentes av kallerens `kilder.steder` (som bruker `fetchNearbyPlaces`);
 * her slås de sammen, dupliserte steder fjernes på tvers av områdene, og kildeidentitet og åpningstidsdata beholdes.
 *
 * Søkeområder: rundt opplevelse A («opplevelse»), rundt stopp 1 («holdeplass1») og rundt stopp 2 («holdeplass2»).
 * LUFTLINJE ER IKKE GANGTILGANG: avstanden her brukes bare til å bestemme REKKEFØLGEN kandidatene kontrolleres i (og dermed hvor mange
 * gangrute-kall som brukes). Om et sted er gangbart avgjøres av en faktisk gangrute i planleggingen, aldri av avstanden.
 */
import { metresBetween } from '../haversine.js';

/** Navn uten store/små bokstaver, diakritikk, tegn og selskapsendelser (samme idé som mergePlaces i places.js; ikke importert for å holde modulen ren). */
export const normNavn = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/\b(as|asa|ans|da|sa)\b/g, ' ').replace(/[^a-z0-9æøå ]/g, ' ').replace(/\s+/g, ' ').trim();
export const SAMME_STED_M = 60;

const lik = (a, b) => (a.osmId && b.osmId && a.osmId === b.osmId)
  || (normNavn(a.name) === normNavn(b.name) && metresBetween({ lat: a.lat, lon: a.lon }, { lat: b.lat, lon: b.lon }) < SAMME_STED_M);

/**
 * @param områder [{ id, type:'opplevelse'|'holdeplass1'|'holdeplass2', navn, lat, lon, status:'ok'|'tom'|'feil', steder:[place…], feil? }]
 * @returns { kandidater:[{ sted, områder:[{id,type,distM}], kilder:[{område, osmId|null}], rawHours }], telling:[{id,type,status,funnet,nye,duplikater}], feilOmråder:[id] }
 */
export function slåSammenLunsj(områder) {
  const kandidater = [], telling = [];
  for (const o of områder || []) {
    const rad = { id: o.id, type: o.type, status: o.status || 'ok', funnet: 0, nye: 0, duplikater: 0 };
    for (const s of (o.status === 'feil' ? [] : o.steder) || []) {
      if (!s || !s.name || !Number.isFinite(s.lat) || !Number.isFinite(s.lon)) continue;
      rad.funnet++;
      const distM = Math.round(metresBetween({ lat: o.lat, lon: o.lon }, { lat: s.lat, lon: s.lon }));
      const ek = kandidater.find(k => lik(k.sted, s));
      if (ek) {
        rad.duplikater++;
        if (!ek.områder.some(x => x.id === o.id)) ek.områder.push({ id: o.id, type: o.type, distM });
        ek.kilder.push({ område: o.id, osmId: s.osmId || null });
        // Åpningstid og identitet beholdes fra den som har dem (aldri overskrevet av en som mangler).
        if (!ek.rawHours && s.rawHours) { ek.rawHours = s.rawHours; ek.sted = { ...ek.sted, rawHours: s.rawHours }; }
        for (const f of ['kitchenHours', 'lunch', 'outdoor', 'capacity', 'reservation', 'menuUrl', 'cuisine']) if (ek.sted[f] == null && s[f] != null) ek.sted = { ...ek.sted, [f]: s[f] };
        if (!ek.sted.osmId && s.osmId) ek.sted = { ...ek.sted, osmId: s.osmId };
      } else {
        rad.nye++;
        kandidater.push({ sted: s, områder: [{ id: o.id, type: o.type, distM }], kilder: [{ område: o.id, osmId: s.osmId || null }], rawHours: s.rawHours || null });
      }
    }
    telling.push(rad);
  }
  return { kandidater, telling, feilOmråder: telling.filter(t => t.status === 'feil').map(t => t.id) };
}

/** Rekkefølgen kandidatene kontrolleres i: kjent åpningstid først, så nærmest et søkeområde (luftlinje — KUN rekkefølge). */
/** Dokumentert lunsjgrunnlag (kjøkkentid eller lunsjtilbud) i stedet for bare «restauranten er åpen». Ukjent er nøytralt (v1.218.744). */
const lunsjDokumentert = k => (k.sted.kitchenHours || k.sted.lunch === true ? 0 : 1);
export function kontrollrekkefølge(kandidater) {
  return (kandidater || []).slice().sort((a, b) => (a.rawHours ? 0 : 1) - (b.rawHours ? 0 : 1) || lunsjDokumentert(a) - lunsjDokumentert(b) || Math.min(...a.områder.map(x => x.distM)) - Math.min(...b.områder.map(x => x.distM)) || normNavn(a.sted.name).localeCompare(normNavn(b.sted.name)));
}
