import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { HealthProfileRecord } from '../services/health';

const { healthCbRef, prefsCbRef, personalCbRef } = vi.hoisted(() => ({
  healthCbRef: { current: null as ((p: HealthProfileRecord | null) => void) | null },
  prefsCbRef: { current: null as ((p: { monthlyBudget: number; reminderEnabled: boolean }) => void) | null },
  personalCbRef: { current: null as ((p: { displayName: string; birthDate: string | null }) => void) | null },
}));

vi.mock('../services/health', async () => {
  const actual = await vi.importActual<typeof import('../services/health')>('../services/health');
  return {
    ...actual,
    readCachedHealthProfile: () => null,
    subscribeHealthProfile: (_uid: string, onData: (p: HealthProfileRecord | null) => void) => {
      healthCbRef.current = onData;
      onData(null);
      return vi.fn();
    },
  };
});

vi.mock('../services/budget', async () => {
  const actual = await vi.importActual<typeof import('../services/budget')>('../services/budget');
  return {
    ...actual,
    readCachedPreferences: () => ({ monthlyBudget: 3_000_000, reminderEnabled: false }),
    subscribeUserPreferences: (
      _uid: string,
      onData: (p: { monthlyBudget: number; reminderEnabled: boolean }) => void,
    ) => {
      prefsCbRef.current = onData;
      onData({ monthlyBudget: 3_000_000, reminderEnabled: false });
      return vi.fn();
    },
  };
});

vi.mock('../lib/userProfile', async () => {
  const actual = await vi.importActual<typeof import('../lib/userProfile')>('../lib/userProfile');
  return {
    ...actual,
    readCachedPersonalInfo: () => ({ displayName: 'Quốc', birthDate: null }),
    subscribePersonalInfo: (
      _uid: string,
      onData: (p: { displayName: string; birthDate: string | null }) => void,
    ) => {
      personalCbRef.current = onData;
      onData({ displayName: 'Quốc', birthDate: null });
      return vi.fn();
    },
  };
});

import { useProfile } from './useProfile';

describe('useProfile realtime hook', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('tự động tính lại BMI và TDEE ngay khi dữ liệu sức khoẻ thay đổi realtime', () => {
    const { result } = renderHook(() => useProfile('user-1', 'Quốc'));

    expect(result.current.bmiMetrics).toBeNull();

    act(() => {
      healthCbRef.current?.({
        gender: 'male',
        heightCm: 175,
        weightKg: 70,
        birthYear: 1996,
        activityLevel: 'moderate',
        updatedAt: new Date(2026, 11, 2),
      });
    });

    expect(result.current.bmiMetrics).not.toBeNull();
    expect(result.current.bmiMetrics?.bmi).toBe(22.9);
    expect(result.current.bmiMetrics?.tdee).toBeGreaterThan(2000);
  });
});
