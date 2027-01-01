// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from 'vitest';
import { isActive, sitesOfOrigins, withPaused } from '@/lib/site-settings';

const allowed = { claude: true, chatgpt: true, gemini: false, copilot: true, grok: false };

describe('withPaused', () => {
  it('adds a site once and takes it out again', () => {
    expect(withPaused([], 'claude', true)).toEqual(['claude']);
    expect(withPaused(['claude'], 'claude', true)).toEqual(['claude']);
    expect(withPaused(['claude', 'grok'], 'claude', false)).toEqual(['grok']);
  });
});

describe('isActive', () => {
  it('is on for a site that is not paused', () => {
    expect(isActive('claude', [], allowed)).toBe(true);
    expect(isActive('claude', ['claude'], allowed)).toBe(false);
  });
  it('also needs the permission on Gemini, Copilot and Grok', () => {
    expect(isActive('gemini', [], allowed)).toBe(false);
    expect(isActive('copilot', [], allowed)).toBe(true);
    expect(isActive('copilot', ['copilot'], allowed)).toBe(false);
  });
});

describe('sitesOfOrigins', () => {
  it('names the sites a permission event covers', () => {
    expect(sitesOfOrigins(['https://grok.com/*'])).toEqual(['grok']);
    expect(sitesOfOrigins(['https://copilot.com/*'])).toEqual(['copilot']);
    expect(sitesOfOrigins(['https://example.com/*'])).toEqual([]);
    expect(sitesOfOrigins(undefined)).toEqual([]);
  });
});
