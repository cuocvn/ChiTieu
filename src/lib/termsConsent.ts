export const TERMS_VERSION = '2026.12';
export const TERMS_STORAGE_KEY = 'angichitieu:terms_consent_v1';

export interface TermsConsentRecord {
  accepted: true;
  version: string;
  acceptedAt: string;
}

export function readTermsConsent(): TermsConsentRecord | null {
  if (typeof window === 'undefined' || !window.localStorage) {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(TERMS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<TermsConsentRecord> | null;
    if (
      parsed &&
      parsed.accepted === true &&
      parsed.version === TERMS_VERSION &&
      typeof parsed.acceptedAt === 'string' &&
      parsed.acceptedAt.length > 0
    ) {
      return {
        accepted: true,
        version: parsed.version,
        acceptedAt: parsed.acceptedAt,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function hasAcceptedTerms(): boolean {
  return readTermsConsent() !== null;
}

export function saveTermsConsent(now: Date = new Date()): TermsConsentRecord {
  const record: TermsConsentRecord = {
    accepted: true,
    version: TERMS_VERSION,
    acceptedAt: now.toISOString(),
  };

  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(TERMS_STORAGE_KEY, JSON.stringify(record));
    } catch {
      // Bỏ qua nếu trình duyệt chặn storage ở chế độ ẩn danh đặc biệt
    }
  }

  return record;
}
