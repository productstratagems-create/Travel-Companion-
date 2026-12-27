// v1.218.738 — Fase 1 for Vegvesen-veimeldinger: bare en probe, ingen cron, ingen brukerflate, passordet logges aldri.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const wf = readFileSync('.github/workflows/vegmeldinger-probe.yml', 'utf8');
const skript = readFileSync('scripts/hent-vegmeldinger.mjs', 'utf8');

describe('vegmeldinger-probe (fase 1)', () => {
  it('kun manuell start: ingen cron, ingen push-trigger, bare lesetilgang til repoet', () => {
    expect(wf).toMatch(/on:\s*\n\s*workflow_dispatch:/);
    expect(wf).not.toMatch(/schedule:|cron:|\n\s*push:/);
    expect(wf).toMatch(/contents: read/);
    expect(wf).not.toMatch(/contents: write/);
  });
  it('passordet kommer fra secrets og skrives aldri til loggen', () => {
    expect(wf).toContain('secrets.VEGVESEN_PASSORD');
    expect(skript).not.toMatch(/console\.(log|error)\([^)]*passord/);
    expect(skript).not.toMatch(/writeFileSync\([^)]*passord/);
  });
  it('uten secrets stopper skriptet høyt (exit 2), ikke med tom fil', () => {
    const r = spawnSync('node', ['scripts/hent-vegmeldinger.mjs', 'ut-test-ikke-skriv'], { env: { PATH: process.env.PATH }, encoding: 'utf8' });
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('Mangler secrets');
  });
  it('kaster høyt når svaret ikke er DATEX (ingen <situation>) og ved HTTP-feil', () => {
    expect(skript).toMatch(/if \(!r\.ok\)[^\n]*process\.exit\(1\)/);
    expect(skript).toMatch(/if \(!sammendrag\.situasjoner\)[^\n]*process\.exit\(1\)/);
  });
});
