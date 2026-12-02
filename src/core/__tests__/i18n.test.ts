import { describe, it, expect, beforeEach, vi } from 'vitest';
import { loadLocale, saveLocale, resolveLocalizedText } from '../i18n';

describe('i18n', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('resolves plain strings and localized dictionaries by locale', () => {
    expect(resolveLocalizedText('Static text', 'en')).toBe('Static text');
    expect(resolveLocalizedText({ vi: 'Xin chào', en: 'Hello' }, 'vi')).toBe('Xin chào');
    expect(resolveLocalizedText({ vi: 'Xin chào', en: 'Hello' }, 'en')).toBe('Hello');
  });

  it('defaults to vi, persists locale to localStorage, and falls back in memory when storage throws', () => {
    expect(loadLocale()).toBe('vi');
    expect(saveLocale('en')).toBe('en');
    expect(loadLocale()).toBe('en');

    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    expect(saveLocale('vi')).toBe('vi');
    expect(loadLocale()).toBe('vi');
  });
});
