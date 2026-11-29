/**
 * HVOR ⋮-MENYEN STÅR (v1.218.340). Rapportert (skjermbilde 30.11): «Innstillinger-menyen blir for lang» — med kartet øverst ligger ⋮-knappen midt
 * på skjermen, og menyen (9 valg ≈ 450–520 px) rakk ikke ned: «innstillinger» ble klippet av skjermkanten.
 *
 * Ren regel, én definisjon: UNDER knappen når menyen får plass der; ellers OVER knappen når den får plass der (aldri oppå ⋮, for den er veien ut);
 * ellers på den siden med mest plass, med `maxHøyde` så menyen kan rulles (overflow-y:auto). `marg` er luft mot skjermkanten.
 *
 * @param {{top:number, bottom:number}} knapp  getBoundingClientRect() for ⋮
 * @param {number} meny  menyens naturlige høyde (scrollHeight)
 * @param {number} vindu innerHeight
 * @returns {{side:'under'|'over', maxHøyde:number|null}}
 */
export const MENY_MARG = 8, MENY_GAP = 6;
export function plasserMeny(knapp, meny, vindu, marg = MENY_MARG, gap = MENY_GAP) {
  const ned = Math.max(0, vindu - (knapp.bottom + gap) - marg);
  const opp = Math.max(0, knapp.top - gap - marg);
  if (meny <= ned) return { side: 'under', maxHøyde: null };
  if (meny <= opp) return { side: 'over', maxHøyde: null };
  return ned >= opp ? { side: 'under', maxHøyde: Math.floor(ned) } : { side: 'over', maxHøyde: Math.floor(opp) };
}
