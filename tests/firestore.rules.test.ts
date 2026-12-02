import { readFileSync } from 'node:fs';
import path from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { afterAll, afterEach, beforeAll, describe, it } from 'vitest';

const PROJECT_ID = 'chitieu-rules-test';

let testEnv: RulesTestEnvironment;

function parseEmulatorHost(): { host: string; port: number } {
  const raw = process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8080';
  const [host, portStr] = raw.split(':');
  return { host: host || '127.0.0.1', port: Number(portStr) || 8080 };
}

function validEntryPayload(overrides: Record<string, unknown> = {}) {
  const now = new Date(2026, 11, 1, 12, 0, 0, 0);
  return {
    name: 'cơm gà',
    amount: 30000,
    eatenAt: Timestamp.fromDate(now),
    status: 'eaten',
    monthKey: '2026-12',
    createdAt: Timestamp.fromDate(now),
    ...overrides,
  };
}

describe('Firestore Security Rules (users/{uid}/entries)', () => {
  beforeAll(async () => {
    const rules = readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
    const { host, port } = parseEmulatorHost();
    testEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      firestore: {
        host,
        port,
        rules,
      },
    });
  });

  afterEach(async () => {
    await testEnv.clearFirestore();
  });

  afterAll(async () => {
    await testEnv.cleanup();
  });

  it('chặn người dùng chưa đăng nhập đọc/ghi entries và profile', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'users/alice/entries/e1'), validEntryPayload());
    });

    const unauthDb = testEnv.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(unauthDb, 'users/alice/entries/e1')));
    await assertFails(setDoc(doc(unauthDb, 'users/alice/entries/e2'), validEntryPayload()));
    await assertFails(getDoc(doc(unauthDb, 'users/alice')));
  });

  it('cho phép chủ sở hữu tạo, đọc, cập nhật và xoá entry hợp lệ của chính mình', async () => {
    const aliceDb = testEnv.authenticatedContext('alice').firestore();
    const entryRef = doc(aliceDb, 'users/alice/entries/e1');

    await assertSucceeds(
      setDoc(doc(aliceDb, 'users/alice'), {
        displayName: 'Alice',
        birthDate: '1998-05-14',
        monthlyBudget: 3000000,
        reminderEnabled: true,
        profile: {
          gender: 'female',
          heightCm: 160,
          weightKg: 54,
          birthYear: 1998,
          activityLevel: 'light',
          updatedAt: Timestamp.now(),
        },
      }),
    );
    await assertFails(
      setDoc(doc(aliceDb, 'users/alice'), {
        birthDate: '14/05/1998',
      }),
    );
    await assertFails(
      setDoc(doc(aliceDb, 'users/alice'), {
        createdAt: 'not-a-timestamp',
      }),
    );
    await assertFails(
      setDoc(doc(aliceDb, 'users/alice'), {
        monthlyBudget: -100,
      }),
    );
    await assertFails(
      setDoc(doc(aliceDb, 'users/alice'), {
        profile: {
          gender: 'female',
          heightCm: 100,
          weightKg: 54,
          birthYear: 1998,
          activityLevel: 'light',
        },
      }),
    );
    await assertFails(
      setDoc(doc(aliceDb, 'users/alice'), {
        profile: {
          gender: 'other',
          heightCm: 165,
          weightKg: 60,
          birthYear: 1998,
          activityLevel: 'light',
        },
      }),
    );

    await assertSucceeds(setDoc(entryRef, validEntryPayload()));
    await assertSucceeds(getDoc(entryRef));
    await assertSucceeds(
      updateDoc(entryRef, {
        name: 'phở bò',
        amount: 45000,
      }),
    );
    await assertSucceeds(deleteDoc(entryRef));
  });

  it('chặn user B đọc, tạo, sửa hoặc xoá entries của user A', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'users/alice'), {
        displayName: 'Alice',
        email: 'alice@example.com',
        createdAt: Timestamp.now(),
      });
      await setDoc(doc(ctx.firestore(), 'users/alice/entries/e1'), validEntryPayload());
    });

    const bobDb = testEnv.authenticatedContext('bob').firestore();

    await assertFails(getDoc(doc(bobDb, 'users/alice')));
    await assertFails(
      setDoc(
        doc(bobDb, 'users/alice'),
        {
          profile: {
            gender: 'male',
            heightCm: 170,
            weightKg: 65,
            birthYear: 1995,
            activityLevel: 'moderate',
          },
        },
        { merge: true },
      ),
    );
    await assertFails(getDoc(doc(bobDb, 'users/alice/entries/e1')));
    await assertFails(getDocs(collection(bobDb, 'users/alice/entries')));
    await assertFails(setDoc(doc(bobDb, 'users/alice/entries/e2'), validEntryPayload()));
    await assertFails(updateDoc(doc(bobDb, 'users/alice/entries/e1'), { amount: 1000 }));
    await assertFails(deleteDoc(doc(bobDb, 'users/alice/entries/e1')));
  });

  it('chặn dữ liệu không hợp lệ (amount <= 0, sai status, sai monthKey, đổi createdAt)', async () => {
    const aliceDb = testEnv.authenticatedContext('alice').firestore();

    await assertFails(
      setDoc(doc(aliceDb, 'users/alice/entries/bad1'), validEntryPayload({ amount: 0 })),
    );
    await assertFails(
      setDoc(doc(aliceDb, 'users/alice/entries/bad2'), validEntryPayload({ status: 'other' })),
    );
    await assertFails(
      setDoc(doc(aliceDb, 'users/alice/entries/bad3'), validEntryPayload({ monthKey: '2026/12' })),
    );
    await assertFails(
      setDoc(doc(aliceDb, 'users/alice/entries/bad4'), validEntryPayload({ name: '' })),
    );

    const validRef = doc(aliceDb, 'users/alice/entries/good1');
    await assertSucceeds(setDoc(validRef, validEntryPayload({ category: 'Đi lại', calories: 0 })));
    await assertSucceeds(updateDoc(validRef, { category: 'Mua sắm', calories: 450 }));
    await assertFails(
      setDoc(
        doc(aliceDb, 'users/alice/entries/bad5'),
        validEntryPayload({ category: 'SaiDanhMuc' }),
      ),
    );
    await assertFails(
      setDoc(
        doc(aliceDb, 'users/alice/entries/bad6'),
        validEntryPayload({ calories: -50 }),
      ),
    );
    await assertFails(
      updateDoc(validRef, {
        createdAt: Timestamp.fromDate(new Date(2020, 0, 1)),
      }),
    );
  });

  it('chặn truy cập vào collection ngoài users/{uid}', async () => {
    const aliceDb = testEnv.authenticatedContext('alice').firestore();
    await assertFails(setDoc(doc(aliceDb, 'entries/e1'), validEntryPayload()));
    await assertFails(getDoc(doc(aliceDb, 'admin/config')));
  });
});
