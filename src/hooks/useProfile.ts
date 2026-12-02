import { useEffect, useMemo, useState } from 'react';
import { computeHealthMetrics, type HealthMetrics } from '../lib/health';
import {
  readCachedPersonalInfo,
  subscribePersonalInfo,
  type UserPersonalInfo,
} from '../lib/userProfile';
import {
  DEFAULT_MONTHLY_BUDGET,
  readCachedPreferences,
  subscribeUserPreferences,
  type UserPreferences,
} from '../services/budget';
import {
  readCachedHealthProfile,
  subscribeHealthProfile,
  type HealthProfileRecord,
} from '../services/health';

export interface UseProfileResult {
  healthProfile: HealthProfileRecord | null;
  bmiMetrics: HealthMetrics | null;
  personalInfo: UserPersonalInfo;
  preferences: UserPreferences;
  loading: boolean;
  setHealthProfile: (next: HealthProfileRecord | null) => void;
  setPersonalInfo: (next: UserPersonalInfo) => void;
}

/**
 * Hook lắng nghe realtime thông tin cá nhân, hạn mức và hồ sơ sức khoẻ (BMI/Calo TDEE) qua `onSnapshot`.
 */
export function useProfile(
  uid: string | undefined,
  fallbackDisplayName: string | null = null,
  onError?: (err: Error) => void,
): UseProfileResult {
  const [preferences, setPreferences] = useState<UserPreferences>(() =>
    uid
      ? readCachedPreferences(uid)
      : { monthlyBudget: DEFAULT_MONTHLY_BUDGET, reminderEnabled: false },
  );
  const [healthProfile, setHealthProfile] = useState<HealthProfileRecord | null>(() =>
    uid ? readCachedHealthProfile(uid) : null,
  );
  const [personalInfo, setPersonalInfo] = useState<UserPersonalInfo>(() =>
    uid
      ? readCachedPersonalInfo(uid)
      : { displayName: fallbackDisplayName ?? '', birthDate: null },
  );
  const [loading, setLoading] = useState<boolean>(Boolean(uid));

  useEffect(() => {
    if (!uid) {
      setPreferences({ monthlyBudget: DEFAULT_MONTHLY_BUDGET, reminderEnabled: false });
      setHealthProfile(null);
      setPersonalInfo({ displayName: fallbackDisplayName ?? '', birthDate: null });
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsubPrefs = subscribeUserPreferences(uid, (nextPrefs) => {
      setPreferences(nextPrefs);
    });
    const unsubHealth = subscribeHealthProfile(
      uid,
      (nextHealth) => {
        setHealthProfile(nextHealth);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        onError?.(err);
      },
    );
    const unsubPersonal = subscribePersonalInfo(uid, (nextPersonal) => {
      setPersonalInfo({
        displayName: nextPersonal.displayName || fallbackDisplayName || '',
        birthDate: nextPersonal.birthDate,
      });
    });

    return () => {
      unsubPrefs();
      unsubHealth();
      unsubPersonal();
    };
  }, [fallbackDisplayName, onError, uid]);

  const bmiMetrics = useMemo(
    () => (healthProfile ? computeHealthMetrics(healthProfile) : null),
    [healthProfile],
  );

  return {
    healthProfile,
    bmiMetrics,
    personalInfo,
    preferences,
    loading,
    setHealthProfile,
    setPersonalInfo,
  };
}
