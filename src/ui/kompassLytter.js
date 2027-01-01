/**
 * KOMPASSLYTTEREN (v1.218.834). Leser telefonens retning bak brukerens eget trykk (iOS krever tillatelse fra et trykk). Stopper når navigasjonen slutter (batteri). Hendelsene tolkes i `kompass.js`.
 */
import { retningFra, nøyaktighetFra, glatt } from '../kompass.js';

/** @returns {{tilstand: ()=>{tillatelse:string, retning:(number|null), nøyaktighet:(number|null)}, start: ()=>Promise<string>, stopp: ()=>void}} */
export function lagKompassLytter(win = typeof window !== 'undefined' ? window : null, DOE = typeof DeviceOrientationEvent !== 'undefined' ? DeviceOrientationEvent : null, { vedEndring = null, ramme = typeof requestAnimationFrame !== 'undefined' ? requestAnimationFrame : f => setTimeout(f, 16) } = {}) {
  let tillatelse = 'ikke bedt', retning = null, nøyaktighet = null, på = false, venter = false;
  // Høyst ett kall per skjermbilde: sensoren er raskere enn skjermen (v1.218.837).
  const meld = () => { if (!vedEndring || venter) return; venter = true; ramme(() => { venter = false; if (på) vedEndring(); }); };
  const vedHendelse = ev => { const r = retningFra(ev); if (r != null) { retning = glatt(retning, r); nøyaktighet = nøyaktighetFra(ev); meld(); } };
  const hendelser = ['deviceorientationabsolute', 'deviceorientation'];
  return {
    tilstand: () => ({ tillatelse, retning, nøyaktighet }),
    async start() {
      if (!win || !DOE) { tillatelse = 'ikke støttet'; return tillatelse; }
      if (typeof DOE.requestPermission === 'function') {
        try { tillatelse = (await DOE.requestPermission()) === 'granted' ? 'gitt' : 'avslått'; } catch { tillatelse = 'avslått'; }
      } else tillatelse = 'gitt';
      if (tillatelse === 'gitt' && !på) { hendelser.forEach(h => win.addEventListener(h, vedHendelse, true)); på = true; }
      return tillatelse;
    },
    stopp() { if (på && win) hendelser.forEach(h => win.removeEventListener(h, vedHendelse, true)); på = false; retning = null; nøyaktighet = null; },
  };
}
