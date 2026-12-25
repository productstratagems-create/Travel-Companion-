/**
 * STOPPENE BUNNKORTET NAVNGIR (v1.218.697) — én definisjon som kartet leser. Kortet nevner opptil to stopp: overskriftens («Beste stopp herfra», `hodeId`) og anbefalingens
 * («74 fra Øgården», `anbefaltId`); ankerstoppet (`ankerId`) er bare kortets utgangspunkt og regnes med bare når kortet selv peker på det. Ren: ingen DOM, ingen kart.
 */
export function kortetsStopp({ ankerId = null, hodeId = null, anbefaltId = null } = {}) {
  const hode = hodeId || ankerId || null;
  const anbefalt = anbefaltId || null;
  const ids = new Set([hode, anbefalt].filter(Boolean));
  return { hodeId: hode, anbefaltId: anbefalt, ids };
}

/** Skal ankerstoppets markør skjules? Bare når kartet er filtrert og kortet ikke navngir det. */
export const ankerSkjult = (aktiv, ks, ankerId) => !!(aktiv && ks && ankerId && !ks.ids.has(ankerId));

/** Stoppet overskriften navngir, når det hverken er ankeret eller anbefalt stopp: trenger egen markør. Ellers null. */
export function hodeEkstra(ks, ankerId) {
  return ks && ks.hodeId && ks.hodeId !== ankerId && ks.hodeId !== ks.anbefaltId ? ks.hodeId : null;
}
