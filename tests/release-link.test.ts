// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from 'vitest';
import { releaseUrl, siteUrl } from '@/lib/release-link';

describe('releaseUrl', () => {
  it('opens the tag of the version in a store build', () => {
    expect(releaseUrl('1.1.0', false)).toBe('https://github.com/najeraz/entropia/releases/tag/entropia-v1.1.0');
  });
  it('opens the list of releases in a test copy', () => {
    expect(releaseUrl('1.1.1', true)).toBe('https://github.com/najeraz/entropia/releases');
  });
});

describe('siteUrl', () => {
  it('uses the website in the interface language', () => {
    expect(siteUrl('es-419')).toBe('https://entropia.javiernajera.com/es/');
    expect(siteUrl('pt_BR')).toBe('https://entropia.javiernajera.com/pt-br/');
    expect(siteUrl('de')).toBe('https://entropia.javiernajera.com/de/');
    expect(siteUrl('ja')).toBe('https://entropia.javiernajera.com/ja/');
  });
  it('falls back to English', () => {
    expect(siteUrl('en-US')).toBe('https://entropia.javiernajera.com/');
    expect(siteUrl('fr')).toBe('https://entropia.javiernajera.com/');
  });
});
