// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from 'vitest';
import { isSupportedUrl, lastSiteUrl, siteOf } from '@/lib/toolbar';

describe('isSupportedUrl', () => {
  it('accepts claude.ai, chatgpt.com and gemini.google.com', () => {
    expect(isSupportedUrl('https://claude.ai/chat/abc')).toBe(true);
    expect(isSupportedUrl('https://chatgpt.com/c/abc')).toBe(true);
    expect(isSupportedUrl('https://gemini.google.com/app/abc')).toBe(true);
  });
  it('rejects other sites and missing urls', () => {
    expect(isSupportedUrl('https://example.com/')).toBe(false);
    expect(isSupportedUrl('https://claude.ai.evil.com/')).toBe(false);
    expect(isSupportedUrl('http://claude.ai/')).toBe(false);
    expect(isSupportedUrl(undefined)).toBe(false);
  });
});

describe('last site', () => {
  it('maps a tab address to its site, ignoring other pages', () => {
    expect(siteOf('https://chatgpt.com/c/abc')).toBe('chatgpt');
    expect(siteOf('https://gemini.google.com/app')).toBe('gemini');
    expect(siteOf('https://example.com/')).toBeNull();
  });
  it('opens the last site, Claude when unknown or Gemini lost its permission', () => {
    expect(lastSiteUrl(null, false)).toBe('https://claude.ai/');
    expect(lastSiteUrl('chatgpt', false)).toBe('https://chatgpt.com/');
    expect(lastSiteUrl('gemini', true)).toBe('https://gemini.google.com/');
    expect(lastSiteUrl('gemini', false)).toBe('https://claude.ai/');
  });
});
