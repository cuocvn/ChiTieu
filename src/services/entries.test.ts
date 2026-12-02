import type { Firestore } from 'firebase/firestore';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  collectionMock,
  docMock,
  setDocMock,
  updateDocMock,
  deleteDocMock,
  deleteFieldMock,
  queryMock,
  whereMock,
  orderByMock,
  onSnapshotMock,
  serverTimestampMock,
  fromDateMock,
  batchDeleteMock,
  batchCommitMock,
  writeBatchMock,
} = vi.hoisted(() => {
  const batchDeleteMock = vi.fn();
  const batchCommitMock = vi.fn().mockResolvedValue(undefined);
  return {
    collectionMock: vi.fn((_db: unknown, ...segments: string[]) => ({
      path: segments.join('/'),
    })),
    docMock: vi.fn((parent: unknown, ...segments: string[]) => {
      if (segments.length === 0) {
        const colPath = (parent as { path: string }).path;
        return { id: 'generated-id', path: `${colPath}/generated-id` };
      }
      return { id: segments[segments.length - 1], path: segments.join('/') };
    }),
    setDocMock: vi.fn().mockResolvedValue(undefined),
    updateDocMock: vi.fn().mockResolvedValue(undefined),
    deleteDocMock: vi.fn().mockResolvedValue(undefined),
    deleteFieldMock: vi.fn(() => '__DELETE_FIELD__'),
    queryMock: vi.fn((col: unknown, ...constraints: unknown[]) => ({ col, constraints })),
    whereMock: vi.fn((field: string, op: string, value: unknown) => ({
      type: 'where',
      field,
      op,
      value,
    })),
    orderByMock: vi.fn((field: string, direction: string) => ({
      type: 'orderBy',
      field,
      direction,
    })),
    onSnapshotMock: vi.fn(),
    serverTimestampMock: vi.fn(() => '__SERVER_TIMESTAMP__'),
    fromDateMock: vi.fn((date: Date) => ({ __ts: date.getTime(), toDate: () => date })),
    batchDeleteMock,
    batchCommitMock,
    writeBatchMock: vi.fn(() => ({
      delete: batchDeleteMock,
      commit: batchCommitMock,
    })),
  };
});

vi.mock('firebase/firestore', () => ({
  Timestamp: { fromDate: fromDateMock },
  collection: collectionMock,
  doc: docMock,
  setDoc: setDocMock,
  updateDoc: updateDocMock,
  deleteDoc: deleteDocMock,
  deleteField: deleteFieldMock,
  query: queryMock,
  where: whereMock,
  orderBy: orderByMock,
  onSnapshot: onSnapshotMock,
  serverTimestamp: serverTimestampMock,
  writeBatch: writeBatchMock,
  getFirestore: vi.fn(),
  initializeFirestore: vi.fn(),
  persistentLocalCache: vi.fn(),
  persistentMultipleTabManager: vi.fn(),
  connectFirestoreEmulator: vi.fn(),
}));

import {
  addEntry,
  computeMonthKey,
  deleteEntriesByIds,
  deleteEntry,
  subscribeEntries,
  subscribeLast7DaysEntries,
  subscribeMonthEntries,
  subscribePlannedEntries,
  updateEntry,
} from './entries';

const fakeDb = {} as Firestore;

describe('entries service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('computeMonthKey định dạng YYYY-MM theo giờ local', () => {
    expect(computeMonthKey(new Date(2026, 0, 5, 8, 0))).toBe('2026-01');
    expect(computeMonthKey(new Date(2026, 11, 25, 12, 30))).toBe('2026-12');
  });

  it('addEntry tự tính monthKey từ eatenAt và giữ nguyên status truyền vào', async () => {
    const eatenAt = new Date(2026, 11, 25, 12, 30, 0, 0);
    const id = await addEntry(
      'uid-1',
      {
        name: '  phở bò  ',
        amount: 45000.4,
        eatenAt,
        status: 'planned',
        note: '  ít hành ',
      },
      fakeDb,
    );

    expect(id).toBe('generated-id');
    expect(collectionMock).toHaveBeenCalledWith(fakeDb, 'users', 'uid-1', 'entries');
    expect(setDocMock).toHaveBeenCalledWith(
      { id: 'generated-id', path: 'users/uid-1/entries/generated-id' },
      {
        name: 'phở bò',
        amount: 45000,
        eatenAt: expect.objectContaining({ __ts: eatenAt.getTime() }),
        status: 'planned',
        category: 'Ăn uống',
        calories: 450,
        monthKey: '2026-12',
        createdAt: '__SERVER_TIMESTAMP__',
        note: 'ít hành',
      },
    );
  });

  it('addEntry và updateEntry lưu đúng category và calories được truyền vào', async () => {
    const eatenAt = new Date(2026, 11, 2, 8, 0, 0, 0);
    await addEntry(
      'uid-1',
      {
        name: 'đổ xăng',
        amount: 100000,
        eatenAt,
        status: 'eaten',
        category: 'Đi lại',
      },
      fakeDb,
    );

    expect(setDocMock).toHaveBeenCalledWith(
      expect.any(Object),
      expect.objectContaining({
        name: 'đổ xăng',
        category: 'Đi lại',
        calories: 0,
      }),
    );

    await updateEntry('uid-1', 'entry-2', { category: 'Mua sắm', calories: 250 }, fakeDb);
    expect(updateDocMock).toHaveBeenCalledWith(
      { id: 'entry-2', path: 'users/uid-1/entries/entry-2' },
      { category: 'Mua sắm', calories: 250 },
    );
  });

  it('updateEntry tự cập nhật lại monthKey khi thay đổi eatenAt và xoá note nếu rỗng', async () => {
    const newDate = new Date(2027, 0, 2, 10, 0, 0, 0);
    await updateEntry(
      'uid-1',
      'entry-99',
      {
        name: 'cơm tấm',
        eatenAt: newDate,
        note: '   ',
      },
      fakeDb,
    );

    expect(docMock).toHaveBeenCalledWith(fakeDb, 'users', 'uid-1', 'entries', 'entry-99');
    expect(updateDocMock).toHaveBeenCalledWith(
      { id: 'entry-99', path: 'users/uid-1/entries/entry-99' },
      {
        name: 'cơm tấm',
        monthKey: '2027-01',
        eatenAt: expect.objectContaining({ __ts: newDate.getTime() }),
        note: '__DELETE_FIELD__',
      },
    );
  });

  it('deleteEntry xoá đúng document users/{uid}/entries/{entryId}', async () => {
    await deleteEntry('uid-1', 'entry-77', fakeDb);
    expect(docMock).toHaveBeenCalledWith(fakeDb, 'users', 'uid-1', 'entries', 'entry-77');
    expect(deleteDocMock).toHaveBeenCalledWith({
      id: 'entry-77',
      path: 'users/uid-1/entries/entry-77',
    });
  });

  it('deleteEntriesByIds dùng writeBatch xoá hàng loạt các entry trong ngày', async () => {
    await deleteEntriesByIds('uid-1', ['e1', 'e2'], fakeDb);
    expect(writeBatchMock).toHaveBeenCalledWith(fakeDb);
    expect(batchDeleteMock).toHaveBeenCalledTimes(2);
    expect(batchCommitMock).toHaveBeenCalledTimes(1);
  });

  it('subscribeLast7DaysEntries tạo query status=eaten, eatenAt >= now-7d, orderBy desc', () => {
    const now = new Date(2026, 11, 8, 12, 0, 0, 0);
    const expectedFrom = new Date(2026, 11, 1, 12, 0, 0, 0);
    const unsubscribeMock = vi.fn();
    onSnapshotMock.mockReturnValueOnce(unsubscribeMock);

    const unsub = subscribeLast7DaysEntries('uid-1', vi.fn(), undefined, now, fakeDb);

    expect(unsub).toBe(unsubscribeMock);
    expect(whereMock).toHaveBeenCalledWith('status', '==', 'eaten');
    expect(whereMock).toHaveBeenCalledWith(
      'eatenAt',
      '>=',
      expect.objectContaining({ __ts: expectedFrom.getTime() }),
    );
    expect(orderByMock).toHaveBeenCalledWith('eatenAt', 'desc');
  });

  it('subscribeMonthEntries tạo query status=eaten, monthKey == YYYY-MM', () => {
    onSnapshotMock.mockReturnValueOnce(vi.fn());

    subscribeMonthEntries('uid-1', new Date(2026, 11, 1), vi.fn(), undefined, fakeDb);

    expect(whereMock).toHaveBeenCalledWith('status', '==', 'eaten');
    expect(whereMock).toHaveBeenCalledWith('monthKey', '==', '2026-12');
    expect(orderByMock).toHaveBeenCalledWith('eatenAt', 'desc');
  });

  it('subscribePlannedEntries tạo query status=planned, orderBy eatenAt asc', () => {
    onSnapshotMock.mockReturnValueOnce(vi.fn());

    subscribePlannedEntries('uid-1', vi.fn(), undefined, fakeDb);

    expect(whereMock).toHaveBeenCalledWith('status', '==', 'planned');
    expect(orderByMock).toHaveBeenCalledWith('eatenAt', 'asc');
  });

  it('subscribeEntries map dữ liệu snapshot và truyền kèm metadata fromCache/hasPendingWrites', () => {
    const fakeUnsub = vi.fn();
    const eatenAt = new Date(2026, 11, 1, 12, 0, 0, 0);
    const createdAt = new Date(2026, 11, 1, 12, 0, 5, 0);

    onSnapshotMock.mockImplementationOnce((_query, options, observer) => {
      expect(options).toEqual({ includeMetadataChanges: true });
      observer.next({
        metadata: { fromCache: true, hasPendingWrites: true },
        docs: [
          {
            id: 'e1',
            metadata: { fromCache: true, hasPendingWrites: true },
            data: () => ({
              name: 'cơm gà',
              amount: 30000,
              eatenAt: { toDate: () => eatenAt },
              createdAt: { toDate: () => createdAt },
              status: 'eaten',
              monthKey: '2026-12',
            }),
          },
        ],
      });
      return fakeUnsub;
    });

    const onData = vi.fn();
    subscribeEntries('uid-1', { status: 'eaten' }, onData, undefined, fakeDb);

    expect(onData).toHaveBeenCalledWith(
      [
        {
          id: 'e1',
          name: 'cơm gà',
          amount: 30000,
          eatenAt,
          createdAt,
          status: 'eaten',
          category: 'Ăn uống',
          calories: 600,
          monthKey: '2026-12',
          fromCache: true,
          hasPendingWrites: true,
        },
      ],
      { fromCache: true, hasPendingWrites: true },
    );
  });
});
