/**
 * «FILTER PÅ» I FOKUS (v1.218.699): Fokus folder bort filterlinja, men filtrene virker. Står noe skjult av dem, sier én dempet linje det, med ett trykk til å nullstille — aldri skjult uten at du ser det.
 * Ren. `tekst` er filterOppsummering (transportmiddel/linje) og `rekkevidde` er ordet for «hvor langt» (eller tomt).
 */
export function fokusFilterTekst({ tekst = '', rekkevidde = '' } = {}) {
  return [tekst, rekkevidde ? 'bare ' + rekkevidde : ''].filter(Boolean).join(' · ');
}

export function fokusFilterHtml({ tekst = '', rekkevidde = '' } = {}, esc = s => s) {
  const t = fokusFilterTekst({ tekst, rekkevidde });
  if (!t) return '';
  return '<div class="fokus-filter" data-fokus-filter>' + esc(t[0].toUpperCase() + t.slice(1)) + ' <button type="button" class="auto-fra-knapp" data-fokus-filter-av="1">vis alt</button></div>';
}
