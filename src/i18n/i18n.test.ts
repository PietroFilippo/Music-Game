import { describe, expect, it } from 'vitest';
import { DICTS } from './index';

describe('translations', () => {
  it('fills the same blanks in both languages', () => {
    const blanks = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort();
    expect(Object.keys(DICTS.en).sort()).toEqual(Object.keys(DICTS.pt).sort());
    for (const [key, text] of Object.entries(DICTS.pt)) {
      expect(blanks(DICTS.en[key]), key).toEqual(blanks(text));
      expect(text.trim() && DICTS.en[key].trim(), key).toBeTruthy();
    }
  });
});
