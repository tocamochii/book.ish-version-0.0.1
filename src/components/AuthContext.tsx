import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
  sendEmailVerification,
} from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';

export interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  isGuestMode: boolean;
  enterGuestMode: () => void;
  signInWithEmail: (email: string, password: string) => Promise<User>;
  signUpWithEmail: (email: string, password: string, penName?: string) => Promise<User>;
  signInWithGoogle: () => Promise<User>;
  signOutUser: () => Promise<void>;
  refreshUser: () => Promise<boolean>;
  resendVerificationEmail: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const GUEST_MODE_KEY = 'bookish_guest_mode';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isGuestMode, setIsGuestMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(GUEST_MODE_KEY);
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  });

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        setIsGuestMode(false);
        try {
          localStorage.setItem(GUEST_MODE_KEY, '0');
        } catch {
          // Ignore storage issues
        }
      }
    });
    return unsubscribe;
  }, []);

  const enterGuestMode = useCallback(() => {
    setIsGuestMode(true);
    try {
      localStorage.setItem(GUEST_MODE_KEY, '1');
    } catch {
      // Ignore storage issues
    }
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    setUser(cred.user);
    setIsGuestMode(false);
    try {
      localStorage.setItem(GUEST_MODE_KEY, '0');
    } catch {
      // Ignore storage issues
    }
    return cred.user;
  }, []);

  const signUpWithEmail = useCallback(
    async (email: string, password: string, penName?: string) => {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      const trimmedName = (penName || '').trim();
      if (trimmedName) {
        await updateProfile(cred.user, { displayName: trimmedName.slice(0, 80) });
      }
      if (!cred.user.emailVerified) {
        try {
          await sendEmailVerification(cred.user);
        } catch (err) {
          console.warn('Could not send verification email:', err);
        }
      }
      setUser(auth.currentUser || cred.user);
      setIsGuestMode(false);
      try {
        localStorage.setItem(GUEST_MODE_KEY, '0');
      } catch {
        // Ignore storage issues
      }
      return cred.user;
    },
    []
  );

  const signInWithGoogle = useCallback(async () => {
    const cred = await signInWithPopup(auth, googleProvider);
    setUser(cred.user);
    setIsGuestMode(false);
    try {
      localStorage.setItem(GUEST_MODE_KEY, '0');
    } catch {
      // Ignore storage issues
    }
    return cred.user;
  }, []);

  const signOutUser = useCallback(async () => {
    await firebaseSignOut(auth);
    setUser(null);
    setIsGuestMode(true);
    try {
      localStorage.setItem(GUEST_MODE_KEY, '1');
    } catch {
      // Ignore storage issues
    }
  }, []);

  const refreshUser = useCallback(async () => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    const refreshed = auth.currentUser;
    if (refreshed) {
      setUser(refreshed);
      return Boolean(refreshed.emailVerified);
    }
    return false;
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser || auth.currentUser.emailVerified) return;
    await sendEmailVerification(auth.currentUser);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        isGuestMode,
        enterGuestMode,
        signInWithEmail,
        signUpWithEmail,
        signInWithGoogle,
        signOutUser,
        refreshUser,
        resendVerificationEmail,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
