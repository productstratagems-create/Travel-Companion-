/** Én strekning (fra → til) som nøkkel: små bokstaver, uten ytre mellomrom. Eneste definisjon; Hjem og «skjul fra Hjem» bruker den. Ren. */
export function strekningsnøkkel(fra, til) {
  const n = s => String(s || '').trim().toLowerCase();
  return n(fra) + '|' + n(til);
}
