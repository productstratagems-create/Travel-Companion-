/**
 * RETNINGSVALG — ÉN modell for hurtigvalgene «alle · mot sentrum · hjemover · andre retninger · målområder» (v1.218.516). Ren: ingen state, DOM eller nett.
 * Auto-tavle/Reisekort og Reise skrev før ned de samme reglene hver for seg (`harBegge`, `knappValg`, `linjerI`, gruppefunksjonen) og drev fra hverandre:
 * en rettelse i den ene (mot sentrum alltid synlig, ukjent retning) nådde aldri den andre. Nå leser begge denne.
 *
 * Reglene (docs/retningschips.md):
 *  - «alle», «mot sentrum» og «hjemover» står ALLTID; «andre retninger» og målområdene står når de har linjer herfra.
 *  - En chip uten linjer er `tom`: dempet, med forklaring — den forsvinner ikke stille (stillhet leses som at alt er i orden).
 *  - En retning vi ikke vet retningen på (turens stoppliste mangler) er `ukjent`: den filtreres ALDRI bort, den står under «mot sentrum» og «andre», og telles.
 *  - Raden vises når valget skiller noe: noe går mot sentrum og noe annet, eller noe er ukjent, eller du har sagt hva hjemover er.
 *
 * Presentasjonslaget: setter de to domenene (src/reiseoppgaver.js, src/mulighetsoppdagelse.js) sammen. Domenene importerer ikke hverandre.
 */
import { iSnarvei, iFlyplass, iJobbover, SNARVEIER, MOT_SENTRUM } from './reiseoppgaver.js';
import { andreRetninger, iOmråde, erOmrådeValg } from './mulighetsoppdagelse.js';

/** Retningsfilteret i Auto-tavle: knappene i rekkefølge, med tekst. */
export const AT_RETNINGER = ['alle', 'mot', 'hjem', 'jobb', 'fly', 'andre'];
export const AT_RETNING_TEKST = { alle: 'alle', mot: 'mot sentrum', hjem: 'hjemover', jobb: 'jobbover', fly: 'mot flyplassen', andre: 'andre retninger' };

/** Retningene filteret slipper gjennom. «Andre» er verken mot sentrum eller hjemover; «ukjent» filtreres aldri bort. */
export function filtrerRetning(dirs, valg, gruppe, hjem = () => false, område = () => null, fly = () => null, jobb = () => false) {
  // PRESENTASJONEN SETTER SAMMEN TO KILDER (v1.218.288, steg 1b): «dine snarveier» fra src/reiseoppgaver.js, «andre muligheter» fra src/mulighetsoppdagelse.js. Denne funksjonen eier ingen av domenene.
  const erMot = d => gruppe(d) === MOT_SENTRUM, erHjem = d => !!hjem(d);
  if (erOmrådeValg(valg)) return iOmråde(dirs, område, valg);
  // «Mot sentrum» slipper også gjennom retninger vi IKKE vet retningen på (stoppliste mangler): å skjule dem ga en forsvunnet knapp og T3 under «andre» (v1.218.515).
  if (valg === MOT_SENTRUM) return iSnarvei(dirs, valg, d => erMot(d) || gruppe(d) === 'ukjent', erHjem);
  // FLYPLASS (v1.218.557): mot flyplassen — og retninger vi ikke vet retningen på (ukjent filtreres aldri bort).
  if (valg === 'fly') return iFlyplass(dirs, fly);
  // JOBBOVER (v1.218.608): likeverdig med hjemover; chipen står bare når brukeren har sagt hva jobb er.
  if (valg === 'jobb') return iJobbover(dirs, jobb);
  if (SNARVEIER.includes(valg)) return iSnarvei(dirs, valg, erMot, erHjem);
  if (valg === 'andre') return andreRetninger(dirs, d => erMot(d) || erHjem(d));
  return dirs;
}

/**
 * RETNINGS-CHIPEN PÅ KORTET (v1.218.740): når «alle» er valgt, hvilken retningsknapp hører denne avgangen til? ÉN id, den mest personlige:
 * hjemover › jobbover › mot flyplassen › mot sentrum › målområde › andre retninger. `null` når vi ikke vet retningen (stillhet, ikke gjetting).
 * Bruker NØYAKTIG de samme dommene som `filtrerRetning` (`p` = ett element av `retningsvalg({per})`), så chippen og knappen aldri er uenige. Ren.
 */
export function retningMerke(d, p) {
  if (!d || !p) return null;
  if (p.hjem && p.hjem(d)) return 'hjem';
  if (p.jobb && p.jobb(d)) return 'jobb';
  if (p.fly && p.fly(d) === 'mot') return 'fly';
  const g = p.gruppe ? p.gruppe(d) : null;
  if (g === 'ukjent') return null;
  if (g === MOT_SENTRUM) return 'mot';
  const o = p.område ? p.område(d) : null;
  return o || 'andre';
}

const kode = d => d && d.lines && d.lines[0] && d.lines[0].code;
const unik = l => [...new Set(l.filter(Boolean))];

/** Forklaringen på en tom chip (tittel/tooltip og dempet tekst). Ren. */
export function tomForklaring(id, senterKjent = true) {
  if (id === 'mot' && !senterKjent) return 'sentrum er ikke kjent her — se retningene (områdene) under';
  if (id === 'fly') return 'ingen herfra går mot flyplassen nå';
  if (id === 'jobb') return 'ingen herfra når jobb-stoppene dine nå';
  return id === 'mot' ? 'ingen herfra går mot sentrum nå' : id === 'hjem' ? 'ingen herfra når hjem-stoppene dine nå' : 'ingen herfra nå';
}
/** Notatet om retninger vi ikke vet retningen på. Ren. */
export function ukjentRetningTekst(n) {
  return n > 0 ? n + ' uten kjent retning (turens stoppliste mangler) — vist under «mot sentrum» og «andre retninger»' : '';
}

/**
 * @param per         [{ synlige, gruppe(d)→'mot'|'ukjent'|null, hjem(d)→bool, område?(d)→id|null }] — ett element per stopp (Auto-tavle: ett; Reise: ett per stopp i knutepunktet)
 * @param hjemListe   hjem-stoppene brukeren har lagt inn
 * @param jobbListe   jobb-stoppene (src/reisekontekst.js); tom = ingen jobbover-chip (v1.218.608)
 * @param omrIder     ider på målområdene herfra (tomt = bare de fire faste)
 * @param rekkefølge  lært rekkefølge (src/retningsminne.js `lærtRekkefølge`): ider som står først etter «alle»
 * @param flyNavn    chipteksten «mot Gardermoen» når en flyplass er innen radius; null = ingen flyplass-chip (v1.218.557)
 * @param senterKjent false når verken SENTRA eller et reservesentrum gjelder her (v1.218.517)
 * @returns {{ vis:boolean, knappValg:string[], chips:{id,linjer:string[],tom:boolean,forklaring:string}[], linjerI:(k)=>string[], ukjent:number, ukjentTekst:string }}
 */
export function retningsvalg({ per = [], hjemListe = [], jobbListe = [], omrIder = [], senterKjent = true, rekkefølge = [], flyNavn = null } = {}) {
  const linjerI = k => unik(per.flatMap(p => filtrerRetning(p.synlige, k, p.gruppe, p.hjem, p.område || (() => null), p.fly || (() => null), p.jobb || (() => false)).map(kode)));
  const grupper = per.map(p => p.synlige.map(p.gruppe));
  const vis = grupper.some(g => (g.some(v => v === 'mot') && g.some(v => v !== 'mot')) || g.some(v => v === 'ukjent')) || (hjemListe || []).length > 0 || (jobbListe || []).length > 0
    || (!!flyNavn && per.some(p => { const g = p.synlige.map(d => (p.fly || (() => null))(d)); return (g.some(v => v === 'mot') && g.some(v => v !== 'mot')) || g.some(v => v === 'ukjent'); }));   // raden står også når flyvalget skiller noe (v1.218.557)
  const ukjent = per.reduce((n, p) => n + p.synlige.filter(d => p.gruppe(d) === 'ukjent').length, 0);
  // Uten kjent sentrum (utenfor SENTRA og uten reservesentrum) er målområdene den nyttige inndelingen: de står FØR «mot sentrum» (som står dempet og forklart).
  // FLYPLASS (v1.218.557): «mot flyplassen» står bare når en flyplass er innen radius (`flyNavn`), etter «hjemover», og er dempet uten linjer.
  const faste = omrIder.length ? (senterKjent ? ['alle', 'mot', 'hjem', ...omrIder] : ['alle', ...omrIder, 'mot', 'hjem']) : AT_RETNINGER.filter(k => k !== 'fly' && k !== 'jobb');   // fly og jobb legges til under, bare når de gjelder
  const knappValg = faste.filter(k => k === 'alle' || k === 'hjem' || k === 'mot' || linjerI(k).length > 0);
  // JOBBOVER: rett etter «hjemover», bare med jobbstopp; dempet uten linjer.
  if ((jobbListe || []).length) knappValg.splice(knappValg.indexOf('hjem') + 1, 0, 'jobb');
  if (flyNavn) knappValg.splice(knappValg.indexOf(knappValg.includes('jobb') ? 'jobb' : 'hjem') + 1, 0, 'fly');   // etter «hjemover», før områdene/«andre»; alltid synlig, dempet uten linjer
  // LÆRT REKKEFØLGE (v1.218.518): formålet brukeren pleier å velge nå står først etter «alle» (bare rekkefølge, aldri et forhåndsvalg).
  const pref = (rekkefølge || []).filter(k => knappValg.includes(k) && k !== 'alle');
  if (pref.length) { const rest = knappValg.filter(k => k !== 'alle' && !pref.includes(k)); knappValg.splice(0, knappValg.length, 'alle', ...pref, ...rest); }
  const chips = knappValg.map(id => { const l = id === 'alle' ? [] : linjerI(id), tom = id !== 'alle' && !l.length; return { id, linjer: l, tom, forklaring: tom ? tomForklaring(id, senterKjent) : '', ...(id === 'fly' ? { tekst: flyNavn } : {}) }; });
  return { vis, knappValg, chips, linjerI, ukjent, ukjentTekst: ukjentRetningTekst(ukjent) };
}
