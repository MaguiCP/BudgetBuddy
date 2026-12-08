import { describe, test, expect } from 'vitest';

import translations from './translations';

describe('translations', () => {
  test('Portuguese and English have the same keys', () => {
    expect(Object.keys(translations.pt).sort()).toEqual(Object.keys(translations.en).sort());
  });

  test('no text is empty', () => {
    for (const [language, texts] of Object.entries(translations)) {
      for (const [key, text] of Object.entries(texts)) {
        expect(text.trim(), `${language}.${key}`).not.toBe('');
      }
    }
  });
});
