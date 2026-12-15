// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { preflightProblems, releaseTagName } from './prod-release.mjs';

describe('releaseTagName', () => {
  it('usa la hora de Bolivia (UTC-4)', () => {
    expect(releaseTagName(new Date('2026-12-16T01:30:00Z'))).toBe('prod-20261215-2130');
  });

  it('marca los deploys parciales con su tipo', () => {
    expect(releaseTagName(new Date('2026-12-15T13:05:00Z'), 'hosting')).toBe(
      'prod-hosting-20261215-0905',
    );
  });
});

describe('preflightProblems', () => {
  const ok = { branch: 'main', dirty: false, head: 'abc', remoteHead: 'abc' };

  it('main limpio y subido: se puede desplegar', () => {
    expect(preflightProblems(ok)).toEqual([]);
  });

  it('rechaza otra rama, cambios sin commit y main desfasado', () => {
    expect(
      preflightProblems({ branch: 'dev', dirty: true, head: 'abc', remoteHead: 'def' }),
    ).toHaveLength(3);
  });

  it('rechaza si no existe origin/main', () => {
    expect(preflightProblems({ ...ok, remoteHead: '' })).toEqual(['No se encontró origin/main.']);
  });
});
