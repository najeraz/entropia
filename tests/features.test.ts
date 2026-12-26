// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from 'vitest';
import { FEATURE_IDS, defaultFeatures, normalizeFeatures, setFeature } from '../src/lib/features';

describe('features', () => {
  it('are all on by default', () => {
    expect(FEATURE_IDS.every((id) => defaultFeatures()[id])).toBe(true);
  });

  it('normalizes bad input to the defaults and keeps valid switches', () => {
    expect(normalizeFeatures(null)).toEqual(defaultFeatures());
    expect(normalizeFeatures({ search: false, export: 'no', other: false })).toEqual({
      ...defaultFeatures(),
      search: false,
    });
  });

  it('switches one feature without touching the others', () => {
    const next = setFeature(defaultFeatures(), 'migrate', false);
    expect(next.migrate).toBe(false);
    expect(next.search).toBe(true);
  });
});
