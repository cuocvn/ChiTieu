import type { User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, type Firestore } from 'firebase/firestore';
import { db } from './firebase';

const pendingProfileSyncs = new Map<string, Promise<boolean>>();

/**
 * Lưu hồ sơ người dùng vào `users/{uid}` nếu chưa tồn tại.
 * Trả về `true` nếu vừa tạo mới, `false` nếu document đã có sẵn.
 */
export async function ensureUserDocument(user: User, firestore: Firestore | null = db): Promise<boolean> {
  if (!firestore) {
    throw new Error('Firestore chưa sẵn sàng.');
  }

  const existingTask = pendingProfileSyncs.get(user.uid);
  if (existingTask) {
    return existingTask;
  }

  const task = (async () => {
    const userRef = doc(firestore, 'users', user.uid);
    const snapshot = await getDoc(userRef);
    if (snapshot.exists()) {
      return false;
    }

    await setDoc(userRef, {
      displayName: user.displayName ?? null,
      email: user.email ?? null,
      ...(user.phoneNumber ? { phoneNumber: user.phoneNumber } : {}),
      createdAt: serverTimestamp(),
    });
    return true;
  })().finally(() => {
    pendingProfileSyncs.delete(user.uid);
  });

  pendingProfileSyncs.set(user.uid, task);
  return task;
}
