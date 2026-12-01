/**
 * Illustrerte scener (SVG) som bilde når turen ikke har foto: fjord, skog, by og en nøytral standard. Tydelig illustrasjon (flate lag), ikke foto, og utgir seg ikke for å være stedet.
 * Dekor (aria-hidden); unike gradient-id-er så flere scener i samme dokument ikke kolliderer.
 */
const NS = 'http://www.w3.org/2000/svg';
let teller = 0;
const e = (doc, tag, a = {}, ...barn) => { const x = doc.createElementNS(NS, tag); for (const [k, v] of Object.entries(a)) x.setAttribute(k, v); x.append(...barn); return x; };
const stopp = (doc, farger) => farger.map(([o, f]) => e(doc, 'stop', { offset: o, 'stop-color': f }));

const SCENER = {
  fjord: { himmel: ['#8ec5d6', '#e6f1ec'], sol: ['#fff2c4', 310, 70, 26], lag: [['#5e8f9c', 'M0 150 L70 110 L140 140 L220 95 L300 135 L400 100 L400 170 L0 170Z'], ['#2f6a86', 'M0 165 L400 165 L400 240 L0 240Z'], ['#3d7b5a', 'M0 240 L0 185 L60 160 L130 190 L200 210 L260 240Z'], ['#235a45', 'M400 240 L400 175 L340 195 L290 240Z']] },
  skog: { himmel: ['#b9d9c0', '#eef3df'], sol: ['#fff5cf', 80, 60, 22], lag: [['#7fae88', 'M0 140 Q60 100 130 135 T260 125 T400 130 L400 240 L0 240Z'], ['#4f8f66', 'M0 175 Q80 140 160 170 T320 165 T400 175 L400 240 L0 240Z'], ['#2e6a4a', 'M20 240 L40 165 L60 240Z M60 240 L84 150 L108 240Z M300 240 L324 160 L348 240Z M350 240 L372 175 L394 240Z'], ['#1f4f3a', 'M0 240 L0 205 Q100 190 200 215 T400 205 L400 240Z']] },
  by: { himmel: ['#f0b98a', '#7a6a9a'], sol: ['#ffe2b0', 330, 80, 20], lag: [['#5a4a7a', 'M0 160 L0 240 L400 240 L400 150 L370 150 L370 120 L340 120 L340 160 L300 160 L300 110 L270 110 L270 150 L230 150 L230 125 L200 125 L200 165 L160 165 L160 105 L130 105 L130 150 L90 150 L90 130 L50 130 L50 165Z'], ['#2f2850', 'M0 195 L0 240 L400 240 L400 190 L350 190 L350 170 L310 170 L310 200 L250 200 L250 180 L190 180 L190 205 L120 205 L120 175 L60 175 L60 195Z']] },
  standard: { himmel: ['#9db8cc', '#e2e9ef'], sol: ['#fff1c9', 300, 70, 22], lag: [['#6f8fa6', 'M0 160 Q100 110 200 150 T400 140 L400 240 L0 240Z'], ['#4a6b85', 'M0 200 Q120 165 240 195 T400 190 L400 240 L0 240Z']] },
};
export const SCENENAVN = Object.freeze(Object.keys(SCENER));

export function scene(doc, navn) {
  const d = SCENER[navn] || SCENER.standard, id = `ufh${++teller}`, s = e(doc, 'svg', { class: 'uf-scene', 'data-scene': SCENER[navn] ? navn : 'standard', viewBox: '0 0 400 240', preserveAspectRatio: 'xMidYMin slice', 'aria-hidden': 'true', focusable: 'false' });
  s.append(e(doc, 'defs', {}, e(doc, 'linearGradient', { id, x1: 0, y1: 0, x2: 0, y2: 1 }, ...stopp(doc, [['0', d.himmel[0]], ['1', d.himmel[1]]]))), e(doc, 'rect', { width: 400, height: 240, fill: `url(#${id})` }), e(doc, 'circle', { cx: d.sol[1], cy: d.sol[2] - 22, r: d.sol[3], fill: d.sol[0], opacity: 0.9 }));
  const g = e(doc, 'g', { transform: 'translate(0,-80)' }); for (const [farge, bane] of d.lag) g.append(e(doc, 'path', { d: bane, fill: farge })); s.append(g);
  return s;
}
