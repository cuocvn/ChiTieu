import { beforeEach, describe, expect, it } from 'vitest';
import {
  hasAcceptedTerms,
  readTermsConsent,
  saveTermsConsent,
  TERMS_STORAGE_KEY,
  TERMS_VERSION,
} from './termsConsent';

describe('termsConsent', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('mặc định chưa đồng ý điều khoản và lưu lại sau khi xác nhận', () => {
    expect(hasAcceptedTerms()).toBe(false);
    expect(readTermsConsent()).toBeNull();

    const saved = saveTermsConsent(new Date('2026-12-02T08:00:00.000Z'));
    expect(saved.accepted).toBe(true);
    expect(saved.version).toBe(TERMS_VERSION);
    expect(hasAcceptedTerms()).toBe(true);
    expect(readTermsConsent()?.acceptedAt).toBe('2026-12-02T08:00:00.000Z');
  });

  it('trả về null an toàn nếu dữ liệu localStorage bị hỏng hoặc sai phiên bản', () => {
    window.localStorage.setItem(TERMS_STORAGE_KEY, '{broken-json');
    expect(hasAcceptedTerms()).toBe(false);

    window.localStorage.setItem(
      TERMS_STORAGE_KEY,
      JSON.stringify({ accepted: true, version: 'old-version', acceptedAt: '2025-01-01' }),
    );
    expect(hasAcceptedTerms()).toBe(false);
  });
});
