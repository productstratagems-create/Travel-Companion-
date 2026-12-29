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
import { løsSted, statusTekst, samme, posisjonsFeil, utenforDekning } from './stedvalg.js';
import { bindPlaceInput, BLUR_MS } from '../ui/suggest.js';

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

const søkSted = t => geocodePlace(t);
/** Min posisjon, med årsak ved feil (avslått ≠ utilgjengelig ≠ for lang tid). @returns { pos } | { feil:string } */
const minPos = () => new Promise(ok => { try { navigator.geolocation.getCurrentPosition(p => ok({ pos: { lat: p.coords.latitude, lon: p.coords.longitude } }), e => ok({ feil: posisjonsFeil(e && e.code) }), { timeout: 8000 }); } catch { ok({ feil: posisjonsFeil(0) }); } });

export function åpneMøte(doc = document) {
  if (doc.getElementById('mote-ark')) return;
  const ark = doc.createElement('div'); ark.id = 'mote-ark'; ark.className = 'mote-ark';
  const rad = i => '<div class="mote-rad"><div class="mote-rad-i"><input class="mote-navn" maxlength="40" placeholder="Navn" value="' + (i === 0 ? 'Meg' : '') + '"><input class="mote-sted" maxlength="120" autocomplete="off" placeholder="' + (i === 0 ? 'Startsted (tom = min posisjon)' : 'Startsted (adresse eller sted)') + '"></div><div class="sugg-list" hidden></div><div class="mote-status" aria-live="polite"></div></div>';
  ark.innerHTML = '<div class="mote-boks"><div class="mote-topp"><b>Møteplanlegger (forsøk)</b><button type="button" id="mote-lukk" class="pref-btn">Lukk</button></div>'
    + '<div class="mote-hint">Skriv inn hvor hver person starter. Ingenting deles; du kopierer teksten selv.</div>' + [0, 1, 2].map(rad).join('')
    + '<label class="mote-lab">Frist <select id="mote-frist"><option value="">så snart som mulig</option></select></label>'
    + '<div class="mote-felt"><input id="mote-mål" class="mote-sted" maxlength="120" autocomplete="off" placeholder="Eget møtested (valgfritt)"><div class="sugg-list" hidden></div><div class="mote-status" aria-live="polite"></div></div>'
    + '<button type="button" id="mote-finn" class="mote-finn pref-btn">Finn møtested</button>'
    + '<div id="mote-ut" class="mote-ut"></div></div>';
  doc.body.appendChild(ark);
  const sel = ark.querySelector('#mote-frist'), nå = Date.now();
  for (let t = Math.ceil((nå + 30 * 60000) / (15 * 60000)) * 15 * 60000, n = 0; n < 12; n++, t += 30 * 60000) { const o = doc.createElement('option'); o.value = String(t); o.textContent = 'senest ' + kl(t); sel.appendChild(o); }
  ark.querySelector('#mote-lukk').onclick = () => ark.remove();
  const finn = ark.querySelector('#mote-finn'), ut = ark.querySelector('#mote-ut');
  const radEl = [...ark.querySelectorAll('.mote-rad')], mål = ark.querySelector('#mote-mål');
  const stedInput = r => r.querySelector('.mote-sted'), statusEl = inp => (inp.closest('.mote-rad') || inp.closest('.mote-felt')).querySelector('.mote-status');
  const navnFor = inp => { const r = inp.closest('.mote-rad'); const n = r && r.querySelector('.mote-navn').value.trim(); return n || (r ? 'person ' + (radEl.indexOf(r) + 1) : 'møtestedet'); };

  /** Tegner statuslinjen fra feltets løsning: det appen forstod, eller hvorfor ikke, og de andre treffene som ett-trykks valg. */
  function tegn(inp) {
    const el = statusEl(inp), res = inp._res, st = statusTekst(res, inp.value);
    el.textContent = ''; inp.removeAttribute('aria-invalid');
    if (!st) return;
    const t = doc.createElement('span'); t.className = 'mote-st-' + st.tone; t.textContent = st.tekst;
    if (res && res.status === 'ok' && inp._valgt) t.textContent = '✓ ' + (inp._valgt.label || inp.value.trim());
    el.appendChild(t);
    if (st.tone === 'feil') inp.setAttribute('aria-invalid', 'true');
    const andre = res && res.status === 'ok' ? [res.valgt, ...(res.alternativer || [])].filter(x => x !== inp._valgt) : [];
    if (andre.length) {
      const d = doc.createElement('div'); d.className = 'mote-alt-valg'; d.appendChild(doc.createTextNode('Ikke riktig? '));
      andre.forEach(a => { const b = doc.createElement('button'); b.type = 'button'; b.className = 'mote-valg'; b.textContent = a.label || 'annet treff'; b.onclick = () => { inp._valgt = a; tegn(inp); sjekkLike(); }; d.appendChild(b); });
      el.appendChild(d);
    }
  }
  /** To startsteder på samme sted: sagt (ikke blokkert) — et møte mellom dem gir ingen mening, men brukeren eier valget. */
  function sjekkLike() {
    const med = radEl.map(r => stedInput(r)).filter(i => i._valgt);
    med.forEach(i => { const el = statusEl(i); const gammel = el.querySelector('.mote-lik'); if (gammel) gammel.remove(); });
    for (let a = 0; a < med.length; a++) for (let b = a + 1; b < med.length; b++) if (samme(med[a]._valgt, med[b]._valgt)) {
      const n = doc.createElement('div'); n.className = 'mote-lik'; n.textContent = 'Samme sted som ' + navnFor(med[a]) + ' — da er det ikke noe å møtes om.'; statusEl(med[b]).appendChild(n);
    }
  }
  const oppdaterFinn = () => { finn.disabled = [...radEl.map(stedInput), mål].some(i => i._res && i._res.status !== 'ok'); };
  async function løs(inp) {
    const tekst = inp.value;
    if (!tekst.trim()) { inp._res = null; inp._valgt = null; tegn(inp); oppdaterFinn(); return null; }
    const res = await løsSted(tekst, { søk: søkSted });
    if (inp.value !== tekst) return null;   // brukeren har skrevet videre: dette svaret gjelder ikke lenger
    inp._res = res; inp._valgt = res.status === 'ok' ? res.valgt : null; tegn(inp); sjekkLike(); oppdaterFinn();
    return res;
  }
  [...radEl.map(stedInput), mål].forEach(inp => {
    inp.addEventListener('input', () => { inp._res = null; inp._valgt = null; statusEl(inp).textContent = ''; inp.removeAttribute('aria-invalid'); oppdaterFinn(); sjekkLike(); });
    // AUTOCOMPLETE (v1.218.772): samme løkke som resten av appen (debounce, foreldede svar, blur-forsinkelse). Valg = løst sted, uten nytt søk.
    const sugg = (inp.closest('.mote-rad') || inp.closest('.mote-felt')).querySelector('.sugg-list');
    bindPlaceInput(inp, sugg, q => geocodePlace(q), r => {
      inp.value = r.label || inp.value;
      const ut = utenforDekning(r);
      inp._res = ut ? { status: 'utenfor', valgt: r } : { status: 'ok', valgt: r, alternativer: [] }; inp._valgt = ut ? null : r;
      tegn(inp); sjekkLike(); oppdaterFinn();
    });
    // Blur løser fritekst først etter at et trykk på et forslag har fått lande (ellers overstyrer første treff valget).
    inp.addEventListener('blur', () => { setTimeout(() => { if (inp.value.trim() && !inp._res) løs(inp); }, BLUR_MS + 50); });
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); if (inp.value.trim()) løs(inp); } });
  });
  const feilPå = (inp, tekst) => { const el = statusEl(inp); el.textContent = ''; const t = doc.createElement('span'); t.className = 'mote-st-feil'; t.textContent = tekst; el.appendChild(t); inp.setAttribute('aria-invalid', 'true'); try { inp.focus(); } catch { /* ingen fokus i testmiljø */ } };

  let siste = null;
  finn.onclick = async () => {
    if (finn.disabled) return;
    finn.disabled = true; ut.textContent = 'Sjekker stedene …';
    try {
      const deltakere = [];
      for (const [i, r] of radEl.entries()) {
        const inp = stedInput(r), navn = r.querySelector('.mote-navn').value.trim();
        if (!inp.value.trim()) {
          if (i === 0) { const m = await minPos(); if (!m.pos) { feilPå(inp, 'Min posisjon: ' + m.feil + '. Skriv et sted i stedet.'); ut.textContent = ''; return; } deltakere.push({ navn: navn || 'Meg', fra: m.pos }); continue; }
          if (navn) { feilPå(inp, 'Mangler startsted for ' + navn + '.'); ut.textContent = ''; return; }
          continue;
        }
        const res = inp._res || await løs(inp);
        if (!res || res.status !== 'ok' || !inp._valgt) { ut.textContent = ''; if (inp._res) { tegn(inp); try { inp.focus(); } catch { /* */ } } return; }
        deltakere.push({ navn: navn || 'Person ' + (i + 1), fra: { lat: inp._valgt.lat, lon: inp._valgt.lon } });
      }
      if (deltakere.length < 2) { ut.textContent = 'Legg inn minst to startsteder.'; return; }
      let egetSted = null;
      if (mål.value.trim()) { const res = mål._res || await løs(mål); if (!res || res.status !== 'ok' || !mål._valgt) { ut.textContent = ''; if (mål._res) { tegn(mål); try { mål.focus(); } catch { /* */ } } return; } egetSted = mål._valgt; }
      ut.textContent = 'Leter etter møtesteder …';
      const gen = await kandidaterForDeltakere(deltakere, { stoppNær: (la, lo) => fetchNearbyStops(la, lo) }), kandidater = gen.kandidater;
      if (egetSted) kandidater.unshift({ id: 'eget', navn: egetSted.label || mål.value.trim(), pos: { lat: egetSted.lat, lon: egetSted.lon } });
      const frist = Number(sel.value) || null;
      siste = await planlegg({ deltakere, kandidater, klarMs: Date.now(), fristMs: frist, gangMpm: SPEED_MPN[loadWalkSpeed()] || SPEED_MPN.middels, fremdrift: (i, n) => { ut.textContent = 'Leter … ' + i + ' av ' + n; }, reiser: (fra, til, ms, n) => fetchTripFra(fra, til, ms, n) });
      ut.innerHTML = moteResultatHtml(siste);
      ut.querySelectorAll('[data-mote-kopi]').forEach(b => { b.onclick = () => { try { navigator.clipboard.writeText(delingsTekst(siste.alternativer[Number(b.dataset.moteKopi)])); b.textContent = 'Kopiert'; } catch { b.textContent = 'Kunne ikke kopiere'; } }; });
    } finally { oppdaterFinn(); }
  };
}
