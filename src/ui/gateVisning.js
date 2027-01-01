/**
 * GATEVISNING: TEGNINGEN (v1.218.835). Bruker three.js, som lastes FØRST når visningen åpnes (`import('three')`): resten av appen betaler ikke for den. Geometrien kommer ferdig fra `gateScene.js`; her er bare scene, kamera og opprydding.
 * Tegner bare når `oppdater` kalles (ca. 1 gang i sekundet), ingen animasjonsløkke: batteri. Feiler three.js eller WebGL, gir `åpneGatevisning` null, og kartet blir stående.
 * Scenen: x høyre, y framover, z opp. Kameraet står bak og over deg og ser framover.
 */
import { båndTrekanter } from '../gateScene.js';

const cssFarge = (navn, reserve) => (typeof getComputedStyle !== 'undefined' && getComputedStyle(document.documentElement).getPropertyValue(navn).trim()) || reserve;

/** @returns {Promise<{oppdater:(data:object)=>void, lukk:()=>void}|null>} */
export async function åpneGatevisning(container) {
  let THREE;
  try { THREE = await import('three'); } catch { return null; }
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false }); } catch { return null; }
  const br = container.clientWidth || 390, ht = container.clientHeight || 400;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(br, ht);
  renderer.domElement.className = 'sel-gate-lerret';
  container.appendChild(renderer.domElement);

  const bakgrunn = new THREE.Color(cssFarge('--bg', '#0b0d12')), aksent = new THREE.Color(cssFarge('--accent', '#ffb347'));
  const scene = new THREE.Scene();
  scene.background = bakgrunn; scene.fog = new THREE.Fog(bakgrunn, 120, 330);
  const kamera = new THREE.PerspectiveCamera(55, br / ht, 1, 600);
  kamera.up.set(0, 0, 1); kamera.position.set(0, -24, 30); kamera.lookAt(0, 34, 0);   // høyt og bakfra: svinger foran deg skal kunne leses
  scene.add(new THREE.AmbientLight(0xffffff, 1.0));

  const bakke = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshBasicMaterial({ color: new THREE.Color(bakgrunn).offsetHSL(0, 0, bakgrunn.getHSL({}).l > 0.5 ? -0.07 : 0.07) }));
  scene.add(bakke);
  const du = new THREE.Mesh(new THREE.CircleGeometry(1.8, 24), new THREE.MeshBasicMaterial({ color: 0x3b82f6 }));
  du.position.z = 0.06; scene.add(du);
  const dyn = new THREE.Group(); scene.add(dyn);   // alt som bygges på nytt hver oppdatering

  const frigjør = g => g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  const rydd = () => { while (dyn.children.length) { const c = dyn.children[0]; dyn.remove(c); frigjør(c); } };

  function pil(side, skarp) {   // trekantpil på båndet, peker i svingretningen
    const g = new THREE.Group();
    const kropp = new THREE.Mesh(new THREE.ConeGeometry(2.6, 5.5, 3), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    kropp.rotation.x = -Math.PI / 2; kropp.position.z = 0.6; g.add(kropp);
    g.rotation.z = (side === 'høyre' ? -1 : 1) * (skarp ? 2.35 : 1.57);
    return g;
  }
  return {
    /** data: { bånd, svinger:[{x,y,side,skarp}], mål:{x,y,horisont}|null } */
    oppdater(data) {
      rydd();
      const t = båndTrekanter(data && data.bånd);
      if (t.indekser.length) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(t.posisjoner, 3)); g.setIndex(t.indekser);
        dyn.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: aksent, side: THREE.DoubleSide })));
      }
      ((data && data.svinger) || []).forEach(s => { const p = pil(s.side, s.skarp); p.position.set(s.x, s.y, 0.05); dyn.add(p); });
      if (data && data.mål) {
        const m = data.mål, lengde = Math.hypot(m.x, m.y) || 1, k = m.horisont ? Math.min(1, 200 / lengde) : 1;   // utenfor båndet: i kanten av synsfeltet
        const nål = new THREE.Group();
        nål.add(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 14, 8), new THREE.MeshBasicMaterial({ color: aksent })));
        const hode = new THREE.Mesh(new THREE.SphereGeometry(2.6, 16, 12), new THREE.MeshBasicMaterial({ color: aksent })); hode.position.z = 14; nål.add(hode);
        nål.children[0].rotation.x = Math.PI / 2; nål.children[0].position.z = 7;
        nål.position.set(m.x * k, m.y * k, 0); dyn.add(nål);
      }
      renderer.render(scene, kamera);
    },
    lukk() {
      rydd(); frigjør(scene);
      try { renderer.forceContextLoss(); } catch { /* */ }
      renderer.dispose();
      if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
    },
  };
}
