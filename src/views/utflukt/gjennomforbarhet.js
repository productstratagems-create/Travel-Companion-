/** GJENNOMFØRBARHET: ærlig svar på om hele turen henger sammen. Én rad pr. kontroll med status og konkret forklaring fra maskinlesbare årsaker. Ren DOM. */
import { el, forklaringsbokser } from '../pakkerDom.js';
import { UF } from './oppdag.js';
import { ikon } from './ikoner.js';
import { byggOppslag } from './oppslag.js';

export const GF = Object.freeze({ tittel: 'Gjennomførbarhet', henger: 'Dette henger sammen', hengerIkke: 'Dette er ikke bekreftet', detaljer: 'Detaljer', start: 'Start utflukten', kanIkke: 'Kan ikke startes før det som mangler er bekreftet.', tilbake: 'Tilbake', kartNote: 'Markørene viser stedene på turen i rekkefølge.', vær: 'Vær',
  vært: { laster: 'Henter vær …', ingen: 'Værdata er ikke tilgjengelig. Det påvirker ikke om turen henger sammen.' },
  banner: { gjennomførbar: ['hake', 'Alle nødvendige deler er kontrollert og sammenhengende.'], usikker: ['spørsmål', 'Det finnes en mulig utflukt, men ett eller flere forhold er ikke tilstrekkelig bekreftet.'], kandidat: ['tid', 'En interessant kombinasjon som ennå ikke er kontrollert som en gjennomførbar tur.'] },
  rad: { bekreftet: ['hake', 'Bekreftet'], beregnet: ['hake', 'Beregnet'], kontrollert: ['hake', 'Kontrollert'], 'ikke-bekreftet': ['spørsmål', 'Ikke bekreftet'] } });

export function byggGjennom(doc, rot, tur, v, h) {
  rot.textContent = '';
  const [tegn, tekst] = GF.banner[tur.status] || GF.banner.kandidat;
  const k = (id, klasse, t, f, attr = {}, ...barn) => { const b = el(doc, 'button', { type: 'button', id, class: klasse, text: t || null, ...attr }, ...barn); b.addEventListener('click', f); return b; };
  const hode = el(doc, 'header', { class: 'uf-topp' }, k('uf-tilbake', 'uf-rundknapp uf-rundknapp--topp', null, () => h.onTilbake(), { 'aria-label': GF.tilbake }, ikon(doc, 'tilbake')), el(doc, 'h2', { class: 'uf-tittel', text: GF.tittel }), el(doc, 'p', { class: 'uf-under', text: tur.navn }));
  const kartkort = el(doc, 'section', { class: 'uf-kart-kort', 'aria-label': 'Kart' }, el(doc, 'div', { id: 'uf-kart-gf', class: 'uf-kart uf-kart--gf', role: 'img', 'aria-label': 'Kart over turen' }), el(doc, 'p', { class: 'uf-liten', text: GF.kartNote }));
  const banner = el(doc, 'div', { class: `uf-banner uf-banner--${tur.status}`, id: 'uf-banner' }, el(doc, 'span', { class: 'uf-banner-tegn' }, ikon(doc, tegn)), el(doc, 'div', {}, el(doc, 'strong', { text: UF.status[tur.status].tekst }), el(doc, 'p', { class: 'uf-p', text: tekst })));
  const alleOk = tur.sjekkliste.every(r => r.status !== 'ikke-bekreftet');
  const rader = tur.sjekkliste.map(r => { const [t, s] = GF.rad[r.status]; return el(doc, 'li', { class: `uf-sjekk-rad uf-sjekk-rad--${r.status}`, 'data-nokkel': r.nøkkel, 'data-kode': r.kode || '' },
    el(doc, 'span', { class: 'uf-sjekk-tegn' }, ikon(doc, t)), el(doc, 'div', {}, el(doc, 'strong', { class: 'uf-sjekk-tittel', text: r.tittel }), ' ', el(doc, 'span', { class: 'uf-sjekk-status', text: s }), r.detalj ? el(doc, 'span', { class: 'uf-sjekk-detalj', text: ' · ' + r.detalj }) : null,
      r.forklaring ? el(doc, 'p', { class: 'uf-sjekk-forklaring' }, r.forklaring, r.konsekvens ? el(doc, 'span', { class: 'uf-sjekk-konsekvens', text: ' ' + r.konsekvens }) : null) : null,
      byggOppslag(doc, r.lenker, r.rå))); });
  const vær = el(doc, 'section', { class: 'uf-vaer-kort', id: 'uf-vær', 'aria-label': GF.vær }, el(doc, 'span', { class: 'uf-vaer-ikon' }, ikon(doc, 'sky')), el(doc, 'div', {}, el(doc, 'strong', { class: 'uf-sjekk-tittel', text: GF.vær }), ' ', el(doc, 'span', { class: 'uf-sjekk-status', id: 'uf-vær-tekst', text: GF.vært.laster })));
  const kort = el(doc, 'section', { class: 'uf-kort-flate', 'aria-labelledby': 'uf-henger-h' }, el(doc, 'h3', { class: 'uf-h3', id: 'uf-henger-h', text: alleOk ? GF.henger : GF.hengerIkke }), el(doc, 'ul', { class: 'uf-sjekk' }, rader));
  const bokser = forklaringsbokser(doc, v), detaljer = bokser.length ? el(doc, 'details', { class: 'uf-om', id: 'uf-gf-detaljer', open: !tur.kanStartes }, el(doc, 'summary', { text: GF.detaljer }), bokser) : null;
  const start = k('uf-startutflukt', 'uf-knapp uf-knapp--primaer uf-knapp--stor', GF.start, () => { if (tur.kanStartes) h.onStart(); }, tur.kanStartes ? {} : { disabled: true, 'aria-disabled': 'true', 'aria-describedby': 'uf-kan-ikke' });
  rot.append(el(doc, 'div', { class: 'uf uf--gjennom', id: 'uf-rot' }, hode, banner, kartkort, kort, vær, detaljer, el(doc, 'div', { class: 'uf-handlinger uf-handlinger--bunn' }, start, tur.kanStartes ? null : el(doc, 'p', { class: 'uf-liten', id: 'uf-kan-ikke', text: GF.kanIkke }))));
}

/** Værraden fylles av kontrolleren (asynkront). `vær` = null → ikke tilgjengelig (påvirker aldri status). */
export function oppdaterVær(doc, vær) {
  const t = doc.getElementById('uf-vær-tekst'); if (!t) return;
  t.textContent = vær ? værTekst(vær) : GF.vært.ingen;
}
/** Værlinjen («6° · nedbør 0,2 mm · lett jakke»): én definisjon for Gjennomførbarhet og værkortet over tidslinja. */
export function værTekst(vær) { return [`${Math.round(vær.temp)}°`, vær.precip != null ? `nedbør ${String(vær.precip).replace('.', ',')} mm` : null, vær.råd].filter(Boolean).join(' · '); }
