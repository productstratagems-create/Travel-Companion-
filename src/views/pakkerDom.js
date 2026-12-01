/**
 * Felles DOM-byggere for Utflukt: forklaringsboksene (Bekreftet/Usikkert/Mangler opplysninger/Datakilde feilet/Ikke beregnet/Ikke vurdert/Hvorfor den ikke går) — én definisjon som
 * Gjennomførbarhet bruker; tests/c1/utflukt.test.js binder dem til prototypens kort (samme tekst). Tar `doc` som parameter (jsdom i tester).
 */
export const ETIKETTER = Object.freeze({
  bekreftet: 'Bekreftet', usikkert: 'Usikkert', mangler: 'Mangler opplysninger', kildefeil: 'Datakilde feilet', ikkeBeregnet: 'Ikke beregnet', ikkeVurdert: 'Ikke vurdert', hvorfor: 'Hvorfor den ikke går',
});

export const el = (doc, tag, o = {}, ...barn) => { const e = doc.createElement(tag); for (const [k, v] of Object.entries(o)) { if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else e.setAttribute(k, v === true ? '' : v); } for (const b of barn.flat()) if (b != null) e.append(b); return e; };
export const liste = (doc, klasse, tekster, ordnet = false) => el(doc, ordnet ? 'ol' : 'ul', { class: klasse }, tekster.map(t => el(doc, 'li', { text: t })));

/** Forklaringsboksene (Bekreftet/Usikkert/Mangler/Datakilde feilet/Ikke beregnet/Ikke vurdert/Hvorfor) — én definisjon for kortet og for Gjennomførbarhet. */
export function forklaringsbokser(doc, p) {
  const T = ETIKETTER, ut = [];
  const boks = (klasse, tittel, items) => el(doc, 'div', { class: 'pk-boks ' + klasse }, el(doc, 'h4', { class: 'pk-boks-tittel', text: tittel }), items);
  if (p.bekreftet.length) ut.push(boks('pk-bekreftet', T.bekreftet, liste(doc, 'pk-ul', p.bekreftet)));
  if (p.usikkert.length) ut.push(boks('pk-usikkert', T.usikkert, el(doc, 'ul', { class: 'pk-ul' }, p.usikkert.map(u => el(doc, 'li', {}, el(doc, 'span', { text: u.tekst }), ' ', el(doc, 'span', { class: 'pk-rad', text: u.konsekvens }))))));
  const medKonsekvens = items => el(doc, 'ul', { class: 'pk-ul' }, items.map(u => el(doc, 'li', {}, el(doc, 'span', { text: u.tekst }), ' ', el(doc, 'span', { class: 'pk-rad', text: u.konsekvens }))));
  if (p.mangler.length) ut.push(boks('pk-mangler', T.mangler, medKonsekvens(p.mangler)));
  if (p.kildefeil.length) ut.push(boks('pk-kildefeil', T.kildefeil, medKonsekvens(p.kildefeil)));
  if (p.ikkeBeregnetTekst) ut.push(boks('pk-ikkeberegnet', T.ikkeBeregnet, el(doc, 'p', { class: 'pk-p', text: p.ikkeBeregnetTekst })));
  if (p.ikkeVurdertForklaring) ut.push(boks('pk-ikkevurdert', T.ikkeVurdert, el(doc, 'p', { class: 'pk-p', text: p.ikkeVurdertForklaring })));
  if (p.hvorfor.length) ut.push(boks('pk-hvorfor', T.hvorfor, liste(doc, 'pk-ul', p.hvorfor)));
  if (p.avvistNotat) ut.push(el(doc, 'p', { class: 'pk-avvistnotat', text: p.avvistNotat }));
  return ut;
}

