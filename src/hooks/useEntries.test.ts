import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EntriesSnapshotMeta, FoodEntry } from '../services/entryService';

const { subscribeToEntriesMock, unsubMock } = vi.hoisted(() => ({
  subscribeToEntriesMock: vi.fn(),
  unsubMock: vi.fn(),
}));

vi.mock('../services/entryService', () => ({
  subscribeToEntries: subscribeToEntriesMock,
}));

import { useEntries } from './useEntries';

function makeEntry(id: string, name: string, amount: number): FoodEntry {
  const now = new Date(2026, 11, 2, 12, 0);
  return {
    id,
    name,
    amount,
    eatenAt: now,
    status: 'eaten',
    category: 'Ăn uống',
    calories: 450,
    createdAt: now,
    monthKey: '2026-12',
    fromCache: false,
    hasPendingWrites: false,
  };
}

describe('useEntries realtime sync hook', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('đăng ký subscribeToEntries, cập nhật khi thiết bị B thêm/xoá món và tự unsubscribe khi unmount', () => {
    const callbackRef: {
      current: ((entries: FoodEntry[], meta: EntriesSnapshotMeta) => void) | null;
    } = { current: null };

    subscribeToEntriesMock.mockImplementation((_uid, cb) => {
      callbackRef.current = cb;
      return unsubMock;
    });

    const { result, unmount } = renderHook(() => useEntries('user-1'));
    expect(result.current.loading).toBe(true);
    expect(subscribeToEntriesMock).toHaveBeenCalledWith(
      'user-1',
      expect.any(Function),
      expect.any(Function),
    );

    // Thiết bị B thêm món -> onSnapshot đẩy xuống ngay
    const itemA = makeEntry('e1', 'phở bò', 45000);
    const itemFromDeviceB = makeEntry('e2', 'bún đậu', 55000);
    act(() => {
      callbackRef.current?.([itemA, itemFromDeviceB], {
        fromCache: false,
        hasPendingWrites: false,
      });
    });

    expect(result.current.loading).toBe(false);
    expect(result.current.entries).toHaveLength(2);
    expect(result.current.entries[1].name).toBe('bún đậu');

    // Thiết bị B xoá món -> mất ngay trên thiết bị A
    act(() => {
      callbackRef.current?.([itemA], { fromCache: false, hasPendingWrites: false });
    });
    expect(result.current.entries).toHaveLength(1);
    expect(result.current.entries[0].id).toBe('e1');

    unmount();
    expect(unsubMock).toHaveBeenCalledTimes(1);
  });
});
