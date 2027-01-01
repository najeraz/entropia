// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from 'vitest';
import { isDarkColor } from '@/lib/site-theme';

describe('isDarkColor', () => {
  it('tells dark backgrounds from light ones', () => {
    expect(isDarkColor('rgb(31, 31, 31)')).toBe(true);
    expect(isDarkColor('rgb(33, 33, 33)')).toBe(true);
    expect(isDarkColor('rgb(255, 255, 255)')).toBe(false);
    expect(isDarkColor('rgb(250, 249, 245)')).toBe(false);
    expect(isDarkColor('rgb(160, 160, 160)')).toBe(false);
    expect(isDarkColor('rgb(90, 90, 90)')).toBe(true);
  });
  it('reads rgba and the space-separated form', () => {
    expect(isDarkColor('rgba(0, 0, 0, 1)')).toBe(true);
    expect(isDarkColor('rgb(0 0 0 / 90%)')).toBe(true);
  });
  it('says nothing for see-through or unknown colours', () => {
    expect(isDarkColor('rgba(0, 0, 0, 0)')).toBeNull();
    expect(isDarkColor('transparent')).toBeNull();
    expect(isDarkColor('')).toBeNull();
  });
});
