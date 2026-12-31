// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from 'vitest';
import { releaseUrl } from '@/lib/release-link';

describe('releaseUrl', () => {
  it('opens the tag of the version in a store build', () => {
    expect(releaseUrl('1.1.0', false)).toBe('https://github.com/najeraz/entropia/releases/tag/entropia-v1.1.0');
  });
  it('opens the list of releases in a test copy', () => {
    expect(releaseUrl('1.1.1', true)).toBe('https://github.com/najeraz/entropia/releases');
  });
});
