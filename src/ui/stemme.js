/**
 * STEMMEVEILEDNING (v1.218.833, valgfri, av som standard). Store navigasjonsapper sier svingene høyt; en gående har ofte telefonen i lomma. `speechSynthesis` finnes i nettleseren (ingen ekstern tjeneste), men må startes av et trykk, og norsk stemme finnes ikke overalt. Ren unntatt `si`.
 */
import { alt } from '../gangNavigasjon.js';
const TALL = n => String(n);
/** Setningen som sies for en navigasjonstilstand (gangNavigasjon.js), eller null. */
export function stemmeTekst(t) {
  if (!t) return null;
  if (t.fase === 'framme') return 'Du er framme';
  if (t.fase === 'nær') return t.tekst || null;
  if (t.fase === 'avvik') return 'Finner ny vei';
  if (t.fase === 'gå' && t.snu) return 'Snu deg';
  if (t.fase !== 'sving' || !Number.isFinite(t.m)) return null;
  const hvor = (t.skarp ? 'skarpt ' : '') + (t.pilGrader != null && t.pilGrader < 0 ? 'til venstre' : 'til høyre');
  const inn = t.gate ? ' inn på ' + t.gate : '';
  const når = t.m < 15 ? 'Nå' : 'Om ' + TALL(t.m < 100 ? Math.round(t.m / 10) * 10 : Math.round(t.m / 50) * 50) + ' meter';
  return når + ', ta ' + hvor + inn;
}
/** Hva som skal sies nå (én gang per sving og trinn; framme/avvik/snu én gang per tilstand). Ren: { nøkkel, tekst } eller null. */
export function taleFor(t, sist) {
  if (!t) return null;
  let nøkkel = null;
  if (t.fase === 'sving' && t.id && (t.trinn === 'forvarsel' || t.trinn === 'snart' || t.trinn === 'nå')) nøkkel = t.id + ':' + t.trinn;
  else if (t.fase === 'framme') nøkkel = 'framme';
  else if (t.fase === 'nær') nøkkel = 'nær';
  else if (t.fase === 'avvik') nøkkel = 'avvik';
  else if (t.fase === 'gå' && t.snu) nøkkel = 'snu';
  if (!nøkkel || alt(sist, nøkkel)) return null;
  const tekst = stemmeTekst(t);
  return tekst ? { nøkkel, tekst } : null;
}
/** Første norske stemme (nb, no, nn), ellers null. */
export function norskStemme(stemmer) {
  return (stemmer || []).find(v => v && /^(nb|no|nn)([-_]|$)/i.test(v.lang || '')) || null;
}
/** Sier teksten med norsk stemme. Gir true/false: sagt eller ikke (ingen støtte, ingen norsk stemme). */
export function si(tekst, synth = typeof speechSynthesis !== 'undefined' ? speechSynthesis : null, Utter = typeof SpeechSynthesisUtterance !== 'undefined' ? SpeechSynthesisUtterance : null) {
  if (!synth || !Utter || !tekst) return false;
  const v = norskStemme(synth.getVoices());
  if (!v) return false;
  try { synth.cancel(); const u = new Utter(tekst); u.voice = v; u.lang = v.lang; synth.speak(u); return true; } catch { return false; }
}
