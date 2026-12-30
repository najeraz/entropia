// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from 'vitest';
import { isSupportedUrl, siteOf } from '@/lib/toolbar';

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

describe('siteOf', () => {
  it('names the site of a tab, or null anywhere else', () => {
    expect(siteOf('https://claude.ai/new')).toBe('claude');
    expect(siteOf('https://chatgpt.com/')).toBe('chatgpt');
    expect(siteOf('https://gemini.google.com/app')).toBe('gemini');
    expect(siteOf('https://example.com/')).toBeNull();
    expect(siteOf(undefined)).toBeNull();
  });
});
