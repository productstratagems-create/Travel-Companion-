/* «LEGG TIL PÅ HJEMSKJERMEN» (v1.218.335, onboarding del B). IKKE verifisert på ekte iOS/Android: user-agent-deteksjon er heuristikk. */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { erInstallert, installPlattform, skalViseInstallHint, installHintHtml, fangInstallEvent, installEvent, MIN_TAVLE_MS, AVVIST_DAGER, INSTALL_KEY } from '../src/installHint.js';

const SAFARI_IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const CHROME_IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/120.0 Mobile/15E148 Safari/604.1';
const INSTAGRAM = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 300.0';
const WEBVIEW_IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36';
const DESKTOP = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120 Safari/537.36';
const NÅ = Date.UTC(2026, 10, 28, 12, 0, 0), DAG = 86_400_000;

describe('installert eller ikke', () => {
  it('navigator.standalone eller display-mode standalone → installert; ellers ikke; feil → ikke installert', () => {
    expect(erInstallert({}, { standalone: true })).toBe(true);
    expect(erInstallert({ matchMedia: q => ({ matches: q === '(display-mode: standalone)' }) }, {})).toBe(true);
    expect(erInstallert({ matchMedia: () => ({ matches: false }) }, { standalone: false })).toBe(false);
    expect(erInstallert({ matchMedia: () => { throw new Error('x'); } }, {})).toBe(false);
    expect(erInstallert(undefined, undefined)).toBe(false);
  });
});

describe('plattform: bare det vi vet; ellers ingenting', () => {
  it('iOS Safari → ios-safari; iPadOS-som-Mac med berøring → ios-safari', () => {
    expect(installPlattform({ ua: SAFARI_IOS })).toBe('ios-safari');
    expect(installPlattform({ ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15', berøring: 5 })).toBe('ios-safari');
  });
  it('iOS Chrome, Instagram/innebygd nettleser og webview uten «Safari/» → null (vi lover ingenting)', () => {
    for (const ua of [CHROME_IOS, INSTAGRAM, WEBVIEW_IOS]) expect(installPlattform({ ua }), ua).toBe(null);
  });
  it('Android: bare med fanget installasjonstilbud; ellers null. Desktop → null', () => {
    expect(installPlattform({ ua: ANDROID, harEvent: true })).toBe('android-event');
    expect(installPlattform({ ua: ANDROID, harEvent: false })).toBe(null);
    expect(installPlattform({ ua: DESKTOP, harEvent: true })).toBe(null);
    expect(installPlattform({})).toBe(null);
  });
});

describe('når hintet kan vises: sent, aldri installert, ikke igjen for 30 døgn', () => {
  const ok = { installert: false, plattform: 'ios-safari', tavleSidenMs: MIN_TAVLE_MS, avvistMs: null, nå: NÅ };
  it('alle vilkår oppfylt → vis', () => expect(skalViseInstallHint(ok)).toBe(true));
  it('aldri i første øyeblikk: grensen er MIN_TAVLE_MS', () => {
    expect(skalViseInstallHint({ ...ok, tavleSidenMs: MIN_TAVLE_MS - 1 })).toBe(false);
    expect(skalViseInstallHint({ ...ok, tavleSidenMs: 0 })).toBe(false);
    expect(skalViseInstallHint({ ...ok, tavleSidenMs: NaN })).toBe(false);
  });
  it('aldri når appen alt er installert, og aldri uten en plattform vi kjenner', () => {
    expect(skalViseInstallHint({ ...ok, installert: true })).toBe(false);
    expect(skalViseInstallHint({ ...ok, plattform: null })).toBe(false);
  });
  it('«ikke nå» gjelder i 30 døgn (grensen er eksakt)', () => {
    expect(AVVIST_DAGER).toBe(30);
    expect(skalViseInstallHint({ ...ok, avvistMs: NÅ - 29 * DAG })).toBe(false);
    expect(skalViseInstallHint({ ...ok, avvistMs: NÅ - 30 * DAG })).toBe(true);
    expect(skalViseInstallHint({ ...ok, avvistMs: NÅ })).toBe(false);
  });
});

describe('teksten', () => {
  it('iOS: Del og Legg til på Hjem-skjerm + «ikke nå»; Android: Installer + «ikke nå»; ingen plattform: tom (ingen modal)', () => {
    const i = installHintHtml('ios-safari'), a = installHintHtml('android-event');
    expect(i).toMatch(/Del/); expect(i).toMatch(/Legg til på Hjem-skjerm/); expect(i).toContain('data-install="avvis"'); expect(i).not.toContain('data-install="installer"');
    expect(a).toContain('data-install="installer"'); expect(a).toContain('data-install="avvis"');
    expect(installHintHtml(null)).toBe('');
  });
  it('beforeinstallprompt fanges (og standard-banner stoppes), appinstalled nullstiller', () => {
    const win = new EventTarget(); fangInstallEvent(win);
    let stoppet = false; const ev = Object.assign(new Event('beforeinstallprompt'), { preventDefault() { stoppet = true; } });
    win.dispatchEvent(ev); expect(stoppet).toBe(true); expect(installEvent.e).toBe(ev);
    win.dispatchEvent(new Event('appinstalled')); expect(installEvent.e).toBe(null);
  });
});

describe('i appen (kilde) og install.html', () => {
  it('auto.js tegner hintet bare når ingen spørsmål står, lagrer «ikke nå», og nøkkelen er i ALL_KEYS', () => {
    const a = fs.readFileSync('src/views/auto.js', 'utf8');
    expect(a).toContain('if (!valgt && _tegnInstallHint(el, nå)) return;');
    expect(a).toMatch(/b\.dataset\.install === 'avvis'\) lukk\(\)/);
    expect(a).toMatch(/storage\.set\(INSTALL_KEY, String\(Date\.now\(\)\)\)/);
    expect(INSTALL_KEY).toBe('t.installHint');
    expect(fs.readFileSync('src/storage.js', 'utf8')).toContain("'t.installHint'");
  });
  it('install.html beskriver ikke lenger det gamle brettet («Den første er et eksempel» / «trykk på den linja») og nevner forklaringen', () => {
    const h = fs.readFileSync('public/install.html', 'utf8');
    expect(h).not.toMatch(/Den første er et eksempel/); expect(h).not.toMatch(/Trykk på den linja for å velge hvor du skal/);
    expect(h).toMatch(/Auto-tavla/); expect(h).toMatch(/Bruk posisjonen min/);
  });
});
