/**
 * SKJERMEN VÅKEN UNDER GÅENAVIGASJON (v1.218.827). Navigasjonsapper slukker ikke skjermen midt i en sving. `navigator.wakeLock` finnes ikke overalt (eldre iOS): da gjør den ingenting, stille. Returnerer en funksjon som slipper låsen. Ren nok til å prøves med en falsk `nav`.
 */
export function holdVåken(nav = typeof navigator !== 'undefined' ? navigator : null) {
  let lås = null, sluppet = false;
  if (!nav || !nav.wakeLock || typeof nav.wakeLock.request !== 'function') return () => {};
  Promise.resolve().then(() => nav.wakeLock.request('screen')).then(l => {
    if (sluppet) { try { l.release(); } catch { /* */ } return; }
    lås = l;
  }).catch(() => { /* avslått (lav batteri, bakgrunn): ingenting å gjøre */ });
  return () => { sluppet = true; if (lås) { try { lås.release(); } catch { /* */ } lås = null; } };
}
