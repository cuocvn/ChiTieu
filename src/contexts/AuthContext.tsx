import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  RecaptchaVerifier,
  createUserWithEmailAndPassword,
  onIdTokenChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
  type ConfirmationResult,
  type User,
} from 'firebase/auth';
import {
  assertFirebaseReady,
  auth,
  facebookProvider,
  googleProvider,
  isFirebaseConfigured,
  missingFirebaseEnvVars,
} from '../lib/firebase';
import { isTokenExpiredError, normalizeVietnamPhoneNumber } from '../lib/authErrors';
import { ensureUserDocument } from '../lib/userProfile';

export interface AuthContextValue {
  user: User | null;
  loading: boolean;
  isConfigured: boolean;
  missingEnvVars: string[];
  profileSyncWarning: string | null;
  sessionMessage?: string | null;
  clearSessionMessage?: () => void;
  handleExpiredSession?: (error?: unknown) => Promise<boolean>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (email: string, password: string, displayName?: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signInWithFacebook: () => Promise<void>;
  sendPhoneOtp: (phoneNumber: string, containerId: string) => Promise<ConfirmationResult>;
  confirmPhoneOtp: (confirmationResult: ConfirmationResult, otpCode: string) => Promise<void>;
  resetPhoneRecaptcha: () => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(isFirebaseConfigured);
  const [profileSyncWarning, setProfileSyncWarning] = useState<string | null>(null);
  const [sessionMessage, setSessionMessage] = useState<string | null>(null);
  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);
  const recaptchaHostRef = useRef<HTMLElement | null>(null);

  const clearSessionMessage = useCallback(() => {
    setSessionMessage(null);
  }, []);

  const syncUserDocument = useCallback(async (firebaseUser: User) => {
    try {
      await ensureUserDocument(firebaseUser);
      setProfileSyncWarning(null);
    } catch (error) {
      console.warn('[Auth] Không thể đồng bộ users/{uid} lên Firestore:', error);
      setProfileSyncWarning(
        'Đã đăng nhập nhưng chưa lưu được hồ sơ lên Firestore (kiểm tra đã tạo Firestore Database và Security Rules chưa).',
      );
    }
  }, []);

  const resetPhoneRecaptcha = useCallback(() => {
    if (recaptchaRef.current) {
      try {
        recaptchaRef.current.clear();
      } catch {
        // Bỏ qua nếu DOM container đã bị unmount hoặc instance đã clear trước đó
      }
      recaptchaRef.current = null;
    }
    if (recaptchaHostRef.current) {
      recaptchaHostRef.current.innerHTML = '';
      recaptchaHostRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!auth) {
      setLoading(false);
      return;
    }

    const unsubscribe = onIdTokenChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setLoading(false);
      if (firebaseUser) {
        setSessionMessage(null);
        void syncUserDocument(firebaseUser);
      } else {
        setProfileSyncWarning(null);
      }
    });

    return () => {
      unsubscribe();
      resetPhoneRecaptcha();
    };
  }, [resetPhoneRecaptcha, syncUserDocument]);

  const handleExpiredSession = useCallback(
    async (error?: unknown): Promise<boolean> => {
      if (error !== undefined && !isTokenExpiredError(error)) {
        return false;
      }
      const current = auth?.currentUser;
      if (current) {
        try {
          await current.getIdToken(true);
          if (error === undefined) {
            return false;
          }
        } catch {
          // Token không thể làm mới (hết hạn / bị thu hồi / tài khoản bị khoá)
        }
      }
      resetPhoneRecaptcha();
      setSessionMessage('Phiên đăng nhập đã hết hạn hoặc bị thu hồi. Vui lòng đăng nhập lại.');
      if (auth) {
        await firebaseSignOut(auth);
      }
      setUser(null);
      return true;
    },
    [resetPhoneRecaptcha],
  );

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      const { auth: activeAuth } = assertFirebaseReady();
      const credential = await signInWithEmailAndPassword(activeAuth, email.trim(), password);
      await syncUserDocument(credential.user);
    },
    [syncUserDocument],
  );

  const signUpWithEmail = useCallback(
    async (email: string, password: string, displayName?: string) => {
      const { auth: activeAuth } = assertFirebaseReady();
      const credential = await createUserWithEmailAndPassword(activeAuth, email.trim(), password);
      const trimmedName = displayName?.trim();
      if (trimmedName) {
        await updateProfile(credential.user, { displayName: trimmedName });
      }
      await syncUserDocument(credential.user);
    },
    [syncUserDocument],
  );

  const resetPassword = useCallback(async (email: string) => {
    const { auth: activeAuth } = assertFirebaseReady();
    await sendPasswordResetEmail(activeAuth, email.trim());
  }, []);

  const signInWithGoogle = useCallback(async () => {
    const { auth: activeAuth } = assertFirebaseReady();
    const credential = await signInWithPopup(activeAuth, googleProvider);
    await syncUserDocument(credential.user);
  }, [syncUserDocument]);

  const signInWithFacebook = useCallback(async () => {
    const { auth: activeAuth } = assertFirebaseReady();
    const credential = await signInWithPopup(activeAuth, facebookProvider);
    await syncUserDocument(credential.user);
  }, [syncUserDocument]);

  const sendPhoneOtp = useCallback(
    async (phoneNumber: string, containerId: string): Promise<ConfirmationResult> => {
      const { auth: activeAuth } = assertFirebaseReady();
      const normalizedPhone = normalizeVietnamPhoneNumber(phoneNumber);
      const hostElement = document.getElementById(containerId);
      if (!hostElement) {
        throw new Error('Không tìm thấy vùng chứa reCAPTCHA trên trang.');
      }

      resetPhoneRecaptcha();
      hostElement.innerHTML = '';
      const widgetTarget = document.createElement('div');
      hostElement.appendChild(widgetTarget);
      recaptchaHostRef.current = hostElement;

      const verifier = new RecaptchaVerifier(activeAuth, widgetTarget, {
        size: 'invisible',
        'expired-callback': () => {
          resetPhoneRecaptcha();
        },
      });
      recaptchaRef.current = verifier;

      try {
        return await signInWithPhoneNumber(activeAuth, normalizedPhone, verifier);
      } catch (error) {
        resetPhoneRecaptcha();
        throw error;
      }
    },
    [resetPhoneRecaptcha],
  );

  const confirmPhoneOtp = useCallback(
    async (confirmationResult: ConfirmationResult, otpCode: string) => {
      const trimmedCode = otpCode.trim();
      if (!/^\d{6}$/.test(trimmedCode)) {
        throw new Error('Mã OTP phải gồm đúng 6 chữ số.');
      }
      const credential = await confirmationResult.confirm(trimmedCode);
      resetPhoneRecaptcha();
      await syncUserDocument(credential.user);
    },
    [resetPhoneRecaptcha, syncUserDocument],
  );

  const signOut = useCallback(async () => {
    const { auth: activeAuth } = assertFirebaseReady();
    resetPhoneRecaptcha();
    await firebaseSignOut(activeAuth);
  }, [resetPhoneRecaptcha]);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isConfigured: isFirebaseConfigured,
        missingEnvVars: missingFirebaseEnvVars,
        profileSyncWarning,
        sessionMessage,
        clearSessionMessage,
        handleExpiredSession,
        signInWithEmail,
        signUpWithEmail,
        resetPassword,
        signInWithGoogle,
        signInWithFacebook,
        sendPhoneOtp,
        confirmPhoneOtp,
        resetPhoneRecaptcha,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth phải được sử dụng bên trong <AuthProvider>.');
  }
  return context;
}
