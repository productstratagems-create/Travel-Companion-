/**
 * MØTEPLANLEGGEREN (v1.218.760, forsøk — av som standard): presentasjonen av møtemotoren. Rene tekstfunksjoner (`moteResultatHtml`, `delingsTekst`) og ett ark (`åpneMøte`) som bare finnes når
 * innstillingen er på. Ingenting deles, ingen posisjon lagres: arrangøren skriver inn startstedene og kopierer teksten til hver deltaker.
 */
import { esc, varighetTekst } from '../ui/fmt.js';
import { STATUS } from './modell.js';
import { planlegg } from './motor.js';
import { kandidaterForDeltakere } from './kandidater.js';
import { fetchNearbyStops } from '../api/stops.js';
import { geocodePlace, fetchTripFra } from '../api/entur.js';
import { storage } from '../storage.js';
import { loadWalkSpeed, SPEED_MPN } from '../geo.js';

export const MOTE_KEY = 't.moteForsøk';
export const moteForsøk = () => { try { return storage.get(MOTE_KEY) === '1'; } catch { return false; } };
export function settMoteForsøk(på, doc = typeof document !== 'undefined' ? document : null) {
  try { på ? storage.set(MOTE_KEY, '1') : storage.remove(MOTE_KEY); } catch { /* privat modus */ }
  if (!doc || !doc.querySelectorAll) return;
  doc.querySelectorAll('#pref-mote .pref-btn').forEach(b => b.classList.toggle('active', b.dataset.val === (på ? 'på' : 'av')));
  const knapp = doc.getElementById && doc.getElementById('mote-åpne'); if (knapp) knapp.hidden = !på;
}
export function initMote(doc = typeof document !== 'undefined' ? document : null) {
  if (!doc) return;
  settMoteForsøk(moteForsøk(), doc);
  doc.querySelectorAll('#pref-mote .pref-btn').forEach(b => { if (!b._bundet) { b._bundet = true; b.addEventListener('click', () => settMoteForsøk(b.dataset.val === 'på', doc)); } });
  const k = doc.getElementById('mote-åpne');
  if (k && !k._bundet) { k._bundet = true; k.addEventListener('click', () => åpneMøte(doc)); }
}

const kl = ms => (Number.isFinite(ms) ? new Date(ms).toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit' }) : '—');
const mintekst = varighetTekst;   // én definisjon for tidsrom (tidsromHeleAppen)

/** Én deltakers linje, i radens språk. */
/** Hva slags sted forslaget er, i klartekst (ingen dom om at det er best). */
export function stedType(a) { return a.gruppe === 'egen' ? 'nær ' + (a.hvem || 'en av dere') : a.gruppe === 'knutepunkt' ? 'knutepunkt mellom dere' : a.gruppe === 'sentrum' ? 'sentrum' : ''; }
export function deltakerLinje(d) {
  const k = d.k;
  if (k.status !== STATUS.OK) return d.navn + ': ' + (k.status === STATUS.UMULIG ? 'rekker ikke fram innen fristen' : 'vet ikke (' + (k.grunn || 'ingen data') + ')');
  if (k.tilFots) return d.navn + ': gå ' + kl(k.gåKl) + ' til fots (' + (k.anslag ? 'ca. ' : '') + mintekst(k.gangMin) + ') → framme ' + kl(k.ank) + (d.ventMin != null ? ' · venter ' + mintekst(d.ventMin) : '');
  return d.navn + ': gå ' + kl(k.gåKl) + (k.linjer.length ? ' → ' + k.linjer.join(' → ') + (k.avgKl ? ' ' + kl(k.avgKl) : '') : '') + ' → framme ' + kl(k.ank)
    + ' · gange ' + mintekst(k.gangMin) + ' · ' + (k.bytter ? k.bytter + ' bytte' + (k.bytter > 1 ? 'r' : '') : 'ingen bytte')
    + (d.ventMin != null ? ' · venter ' + mintekst(d.ventMin) : '') + (k.margin != null ? ' · byttemargin ' + mintekst(k.margin) : '') + (k.fristSøk ? ' · senere avganger ikke sjekket' : '');
}
/** Teksten arrangøren kopierer og sender. */
export function delingsTekst(alt) {
  return 'Møte ' + alt.navn + ' kl. ' + kl(alt.v.møteMs) + '\n' + alt.v.deltakere.map(deltakerLinje).join('\n');
}
/** Resultatet: opptil tre alternativer med komponentene og grunnen; det vi ikke vet, står som «vet ikke». */
export function moteResultatHtml(res) {
  if (!res) return '';
  const ut = res.alternativer.map((a, i) => '<div class="mote-alt"><div class="mote-alt-h"><b>' + esc(a.navn) + '</b>' + (stedType(a) ? ' <span class="mote-type">' + esc(stedType(a)) + '</span>' : '') + ' · felles ankomst ' + kl(a.v.møteMs) + '</div>'
    + '<div class="mote-grunn">' + esc(a.grunner.join(' · ')) + '</div>'
    + a.v.deltakere.map(d => '<div class="mote-d">' + esc(deltakerLinje(d)) + '</div>').join('')
    + '<div class="mote-sum">lengste reise ' + mintekst(a.v.lengsteReiseMin) + ' · samlet venting ' + mintekst(a.v.samletVentMin) + ' · samlet tid underveis ' + mintekst(a.v.samletTidMin) + ' · samlet gange ' + mintekst(a.v.samletGangMin)
    + ' · ' + a.v.bytterTotalt + ' bytter' + (a.v.tynnesteMargin != null ? ' · tynneste byttemargin ' + mintekst(a.v.tynnesteMargin) : '') + '</div>'
    + '<button type="button" class="mote-kopi pref-btn" data-mote-kopi="' + i + '">Kopier tekst</button></div>');
  const rest = res.vurderte.filter(v => v.v.status !== STATUS.OK).map(v => '<div class="mote-vetikke">' + esc(v.navn) + ': ' + (v.v.status === STATUS.UMULIG ? 'rekker ikke fram innen fristen for ' + esc(v.v.umulige.join(', ')) : 'vet ikke (ingen svar for ' + esc(v.v.ukjente.join(', ')) + ')') + '</div>');
  const tom = !ut.length ? '<div class="mote-vetikke">Fant ikke noe møtested som alle rekker. ' + (res.vurderte.length ? '' : 'Ingen sentre innen rekkevidde — legg til et møtested selv.') + '</div>' : '';
  return ut.join('') + tom + rest.join('') + '<div class="mote-fot">' + res.kall + ' reisesøk' + (res.utvidet ? ' (utvidet fordi ingen holdt i første runde)' : '') + (res.begrenset ? ' · begrenset til 3 personer og 5 møtesteder' : '') + '.</div>';
}

async function stedFraTekst(tekst) { const r = await geocodePlace(tekst); return r && r[0] ? { lat: r[0].lat, lon: r[0].lon, label: r[0].label } : null; }
const minPos = () => new Promise(ok => { try { navigator.geolocation.getCurrentPosition(p => ok({ lat: p.coords.latitude, lon: p.coords.longitude }), () => ok(null), { timeout: 8000 }); } catch { ok(null); } });

export function åpneMøte(doc = document) {
  if (doc.getElementById('mote-ark')) return;
  const ark = doc.createElement('div'); ark.id = 'mote-ark'; ark.className = 'mote-ark';
  const rad = i => '<div class="mote-rad"><input class="mote-navn" placeholder="Navn" value="' + (i === 0 ? 'Meg' : '') + '"><input class="mote-sted" placeholder="' + (i === 0 ? 'Startsted (tom = min posisjon)' : 'Startsted (adresse eller sted)') + '"></div>';
  ark.innerHTML = '<div class="mote-boks"><div class="mote-topp"><b>Møteplanlegger (forsøk)</b><button type="button" id="mote-lukk" class="pref-btn">Lukk</button></div>'
    + '<div class="mote-hint">Skriv inn hvor hver person starter. Ingenting deles; du kopierer teksten selv.</div>' + [0, 1, 2].map(rad).join('')
    + '<label class="mote-lab">Frist <select id="mote-frist"><option value="">så snart som mulig</option></select></label>'
    + '<input id="mote-mål" class="mote-sted" placeholder="Eget møtested (valgfritt)"><button type="button" id="mote-finn" class="mote-finn pref-btn">Finn møtested</button>'
    + '<div id="mote-ut" class="mote-ut"></div></div>';
  doc.body.appendChild(ark);
  const sel = ark.querySelector('#mote-frist'), nå = Date.now();
  for (let t = Math.ceil((nå + 30 * 60000) / (15 * 60000)) * 15 * 60000, n = 0; n < 12; n++, t += 30 * 60000) { const o = doc.createElement('option'); o.value = String(t); o.textContent = 'senest ' + kl(t); sel.appendChild(o); }
  ark.querySelector('#mote-lukk').onclick = () => ark.remove();
  let siste = null;
  ark.querySelector('#mote-finn').onclick = async () => {
    const ut = ark.querySelector('#mote-ut'); ut.textContent = 'Leter …';
    const rader = [...ark.querySelectorAll('.mote-rad')].map(r => ({ navn: r.querySelector('.mote-navn').value.trim(), sted: r.querySelector('.mote-sted').value.trim() }));
    const deltakere = [];
    for (const [i, r] of rader.entries()) {
      if (!r.sted && i !== 0) continue;
      const fra = r.sted ? await stedFraTekst(r.sted).catch(() => null) : await minPos();
      if (!fra) { ut.textContent = 'Fant ikke startstedet for ' + (r.navn || 'person ' + (i + 1)) + '. Prøv en adresse eller et stedsnavn.'; return; }
      deltakere.push({ navn: r.navn || 'Person ' + (i + 1), fra });
    }
    if (deltakere.length < 2) { ut.textContent = 'Legg inn minst to startsteder.'; return; }
    ut.textContent = 'Leter etter møtesteder …';
    const gen = await kandidaterForDeltakere(deltakere, { stoppNær: (la, lo) => fetchNearbyStops(la, lo) }), kandidater = gen.kandidater;
    const eget = ark.querySelector('#mote-mål').value.trim(); if (eget) { const p = await stedFraTekst(eget).catch(() => null); if (p) kandidater.unshift({ id: 'eget', navn: p.label || eget, pos: { lat: p.lat, lon: p.lon } }); }
    const frist = Number(sel.value) || null;
    siste = await planlegg({ deltakere, kandidater, klarMs: Date.now(), fristMs: frist, gangMpm: SPEED_MPN[loadWalkSpeed()] || SPEED_MPN.middels, fremdrift: (i, n) => { ut.textContent = 'Leter … ' + i + ' av ' + n; }, reiser: (fra, til, ms, n) => fetchTripFra(fra, til, ms, n) });
    ut.innerHTML = moteResultatHtml(siste);
    ut.querySelectorAll('[data-mote-kopi]').forEach(b => { b.onclick = () => { try { navigator.clipboard.writeText(delingsTekst(siste.alternativer[Number(b.dataset.moteKopi)])); b.textContent = 'Kopiert'; } catch { b.textContent = 'Kunne ikke kopiere'; } }; });
  };
}
