/**
 * AVSPILLER (C1 stoppunkt 2). Hopper fra hendelse til hendelse — ingen mellomtilstander, ingen tikkende/interpolert tid. Tidsavstanden mellom hendelsene er opptakets (registrert) eller
 * den simulerte (konstruert), delt på valgt hastighet og begrenset oppad (MAKS_PAUSE_MS) så en gjennomgang ikke tar to minutter. Pausene er avspillingstempo, ikke data.
 * Planlegger og klokke injiseres (ingen setTimeout/Date direkte), så tester styrer tiden.
 */
export const HASTIGHETER = Object.freeze([{ id: 'steg', etikett: 'Steg for steg', faktor: 0 }, { id: '1', etikett: '1×', faktor: 1 }, { id: '10', etikett: '10×', faktor: 10 }, { id: '50', etikett: '50×', faktor: 50 }]);
export const MAKS_PAUSE_MS = 4000, MIN_PAUSE_MS = 250;

export const hendelsestid = h => (h.tidMs != null ? h.tidMs : h.modell && h.modell.tidMs != null ? h.modell.tidMs : 0);

export function lagAvspiller(scenario, { vis, planlegg, avbryt, hastighet = '10' }) {
  const n = scenario.visning === 'sluttresultat' ? 0 : scenario.hendelser.length;
  let i = -1, faktor = HASTIGHETER.find(h => h.id === hastighet).faktor, spiller = false, timer = null;
  const meld = () => vis({ i, antall: n, spiller, ferdig: n === 0 || i >= n - 1, hastighet: HASTIGHETER.find(h => h.faktor === faktor).id });
  const pauseFør = idx => { const nå = hendelsestid(scenario.hendelser[idx]), før = idx === 0 ? 0 : hendelsestid(scenario.hendelser[idx - 1]); return Math.min(MAKS_PAUSE_MS, Math.max(MIN_PAUSE_MS, (nå - før) / faktor)); };
  const stopp = () => { if (timer != null) { avbryt(timer); timer = null; } };
  const planlegg_ = () => { stopp(); if (!spiller || faktor === 0 || i >= n - 1) { if (i >= n - 1) spiller = false; return; } timer = planlegg(() => { timer = null; i++; meld(); planlegg_(); }, pauseFør(i + 1)); };
  return {
    antall: () => n, indeks: () => i,
    start() { if (n === 0) { i = 0; meld(); return; } if (i >= n - 1) i = -1; spiller = faktor !== 0; meld(); planlegg_(); },
    pause() { spiller = false; stopp(); meld(); },
    neste() { stopp(); spiller = false; if (n === 0) { i = 0; meld(); return; } if (i < n - 1) i++; meld(); },
    tilStart() { stopp(); spiller = false; i = -1; meld(); },
    settHastighet(id) { faktor = HASTIGHETER.find(h => h.id === id).faktor; if (faktor === 0) { spiller = false; stopp(); } else if (spiller) planlegg_(); meld(); },
    nåværende: () => i,
  };
}
