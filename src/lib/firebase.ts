import { getApp, getApps, initializeApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import {
  FacebookAuthProvider,
  GoogleAuthProvider,
  connectAuthEmulator,
  getAuth,
  type Auth,
} from 'firebase/auth';
import {
  connectFirestoreEmulator,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';

const REQUIRED_ENV_ENTRIES = [
  ['apiKey', 'VITE_FIREBASE_API_KEY'],
  ['authDomain', 'VITE_FIREBASE_AUTH_DOMAIN'],
  ['projectId', 'VITE_FIREBASE_PROJECT_ID'],
  ['storageBucket', 'VITE_FIREBASE_STORAGE_BUCKET'],
  ['messagingSenderId', 'VITE_FIREBASE_MESSAGING_SENDER_ID'],
  ['appId', 'VITE_FIREBASE_APP_ID'],
] as const;

function readEnvValue(key: keyof ImportMetaEnv): string {
  const value = import.meta.env[key];
  return typeof value === 'string' ? value.trim() : '';
}

function isPlaceholderValue(value: string): boolean {
  return !value || value.startsWith('your-');
}

export const firebaseConfig: FirebaseOptions = {
  apiKey: readEnvValue('VITE_FIREBASE_API_KEY'),
  authDomain: readEnvValue('VITE_FIREBASE_AUTH_DOMAIN'),
  projectId: readEnvValue('VITE_FIREBASE_PROJECT_ID'),
  storageBucket: readEnvValue('VITE_FIREBASE_STORAGE_BUCKET'),
  messagingSenderId: readEnvValue('VITE_FIREBASE_MESSAGING_SENDER_ID'),
  appId: readEnvValue('VITE_FIREBASE_APP_ID'),
  ...(readEnvValue('VITE_FIREBASE_MEASUREMENT_ID')
    ? { measurementId: readEnvValue('VITE_FIREBASE_MEASUREMENT_ID') }
    : {}),
};

export const missingFirebaseEnvVars: string[] = REQUIRED_ENV_ENTRIES.filter(
  ([configKey]) => isPlaceholderValue(String(firebaseConfig[configKey] ?? '')),
).map(([, envKey]) => envKey);

export const isFirebaseConfigured = missingFirebaseEnvVars.length === 0;

export type FirestorePersistenceState = 'indexeddb' | 'memory' | 'unconfigured';

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let firestorePersistence: FirestorePersistenceState = 'unconfigured';

function createFirestoreWithOfflineCache(firebaseApp: FirebaseApp): Firestore {
  const canUseIndexedDb = typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
  if (!canUseIndexedDb) {
    firestorePersistence = 'memory';
    return getFirestore(firebaseApp);
  }

  try {
    // Firebase v13 khuyến nghị persistentLocalCache thay cho enableIndexedDbPersistence (đã deprecated)
    // Hỗ trợ lưu cache IndexedDB offline và đồng bộ giữa nhiều tab trình duyệt.
    const instance = initializeFirestore(firebaseApp, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    });
    firestorePersistence = 'indexeddb';
    return instance;
  } catch (error) {
    console.warn('[Firestore] Không thể bật IndexedDB cache, fallback về bộ nhớ tạm:', error);
    firestorePersistence = 'memory';
    return getFirestore(firebaseApp);
  }
}

if (isFirebaseConfigured) {
  const alreadyInitialized = getApps().length > 0;
  app = alreadyInitialized ? getApp() : initializeApp(firebaseConfig);
  auth = getAuth(app);
  auth.languageCode = 'vi';
  db = alreadyInitialized ? getFirestore(app) : createFirestoreWithOfflineCache(app);
  if (alreadyInitialized) {
    firestorePersistence = 'indexeddb';
  }

  if (readEnvValue('VITE_USE_FIREBASE_EMULATOR') === 'true') {
    try {
      connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
      connectFirestoreEmulator(db, '127.0.0.1', 8080);
    } catch {
      // Bỏ qua nếu emulator đã được kết nối trước đó khi HMR reload
    }
  }
} else if (import.meta.env.MODE !== 'test') {
  console.warn(
    `[Firebase] Thiếu biến môi trường: ${missingFirebaseEnvVars.join(', ')}. Hãy tạo file .env.local từ .env.example.`,
  );
}

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const facebookProvider = new FacebookAuthProvider();
facebookProvider.addScope('email');
facebookProvider.addScope('public_profile');

export function assertFirebaseReady(): { app: FirebaseApp; auth: Auth; db: Firestore } {
  if (!app || !auth || !db) {
    throw new Error(
      `Firebase chưa được cấu hình. Thiếu biến môi trường: ${missingFirebaseEnvVars.join(', ')}`,
    );
  }
  return { app, auth, db };
}

export { app, auth, db, firestorePersistence };
