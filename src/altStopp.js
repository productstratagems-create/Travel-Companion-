/**
 * ALTERNATIVSTOPPET PÅ KARTET (v1.218.415). Rapportert (skjermbilde fra Mortensrud): kartet tegnet en lang gangrute til et fjernt stopp selv om samme linje
 * og retning ('74') gikk «nå» fra hovedstoppet. Regelen valgte den første raden du rekker fra et ANNET stopp, uten å se på hva du rekker ved hovedstoppet.
 *
 * Regelen nå, etter mønsteret «alternativer hører hjemme på raden, bare det som kan handles på» (AGENTS.md):
 * - en rad du ikke rekker her men lenger ned (`rekk`) er alltid et alternativ — den ER «rekk den på Stenbråten»;
 * - en rad fra et nabostopp er et alternativ bare når samme linje og retning IKKE går like tidlig eller tidligere fra hovedstoppet.
 * Ren: tar radene, ingenting annet.
 */
const _front = x => String((x && x.d && x.d.frontText) || '').toLowerCase();
const _fraAnnet = r => (r.rekk ? r.rekk.stopp : r.call && r.call._fra) || null;

/**
 * @param {Array} rekker  radene du rekker (del.rekker)
 * @param {{gjelder:(stoppId:string, linjeId:string|null)=>boolean, linjeId:(r:object)=>string|null}} o
 * @returns {object|null} raden stoppet kartet skal vise gangen til, ellers null
 */
export function velgAltRad(rekker, { gjelder, linjeId }) {
  const liste = rekker || [];
  const egne = liste.filter(x => !x.rekk && !(x.call && x.call._fra));   // rader fra hovedstoppet
  const likeVedHoved = r => egne.some(x => linjeId(x) === linjeId(r) && _front(x) === _front(r) && x.ms <= r.ms);
  return liste.find(r => {
    const f = _fraAnnet(r);
    if (!f || !gjelder(f.id || f.navn || f.name, linjeId(r))) return false;
    return r.rekk ? true : !likeVedHoved(r);
  }) || null;
}
