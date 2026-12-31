import React, { useState, useEffect } from 'react';
import { X, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useAuth } from './AuthContext';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultTab?: 'signin' | 'signup';
  initialPenName?: string;
  initialAuthorNote?: string;
  onAuthSuccess?: (penNameOverride?: string) => void;
}

function mapFirebaseAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-disabled':
      return 'This account has been disabled.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Incorrect email or password. Please try again.';
    case 'auth/email-already-in-use':
      return 'An account already exists with this email. Try signing in instead.';
    case 'auth/weak-password':
      return 'Please choose a password with at least 6 characters.';
    case 'auth/operation-not-allowed':
      return 'Email/password sign-in is not yet enabled in Firebase Console (Authentication → Sign-in method). You can continue with Google or Guest mode right now.';
    case 'auth/popup-closed-by-user':
      return 'Sign-in window closed before completing.';
    case 'auth/network-request-failed':
      return 'Network error. Please check your connection and try again.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    default:
      return err instanceof Error ? err.message : 'Could not complete sign-in. Please try again.';
  }
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  defaultTab = 'signin',
  initialPenName = '',
  initialAuthorNote = '',
  onAuthSuccess,
}) => {
  const { signInWithEmail, signUpWithEmail, signInWithGoogle, enterGuestMode } = useAuth();
  const [tab, setTab] = useState<'signin' | 'signup'>(defaultTab);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [penName, setPenName] = useState(
    initialPenName && initialPenName !== 'Writer' ? initialPenName : ''
  );
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const hasLocalAuthorNote = Boolean(initialAuthorNote && initialAuthorNote.trim());

  useEffect(() => {
    if (isOpen) {
      setTab(defaultTab);
      setError(null);
      setNotice(null);
      setPenName(initialPenName && initialPenName !== 'Writer' ? initialPenName : '');
    }
  }, [isOpen, defaultTab, initialPenName]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (!email.trim() || !password) {
      setError('Please enter both your email and password.');
      return;
    }
    setSubmitting(true);
    try {
      if (tab === 'signin') {
        await signInWithEmail(email, password);
        onAuthSuccess?.();
        onClose();
      } else {
        const created = await signUpWithEmail(email, password, penName);
        if (!created.emailVerified) {
          setNotice(
            'Account created. Check your inbox to verify your email and turn on cloud sync—your local drafts and author note remain safely saved.'
          );
        }
        onAuthSuccess?.(penName.trim() || undefined);
        if (created.emailVerified) {
          onClose();
        }
      }
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setNotice(null);
    setGoogleLoading(true);
    try {
      const signedIn = await signInWithGoogle();
      onAuthSuccess?.(signedIn.displayName || undefined);
      onClose();
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleGuest = () => {
    enterGuestMode();
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="bookplate-rose fixed inset-0 z-50 bg-[var(--canvas-bg)]/94 backdrop-blur-[2px] flex items-center justify-center p-5 sm:p-8 overflow-y-auto"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-labelledby="bookplate-auth-title"
        >
          {/* Quiet stationery slip / bookplate card — hairline borders, zero drop shadows */}
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[404px] bg-[var(--canvas-bg)] border border-[var(--hairline)] rounded-lg p-2 my-auto"
          >
            {/* Inner bookplate hairline frame */}
            <div className="relative border border-[var(--hairline)] bg-[var(--surface-bg)] rounded-[5px] px-7 sm:px-8 py-8 space-y-6">
              <button
                type="button"
                onClick={onClose}
                aria-label="Close sign in"
                className="absolute top-3.5 right-3.5 p-1.5 rounded-md text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-muted)] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>

              {/* Editorial bookplate header */}
              <div className="text-center space-y-2.5 pt-1">
                <div className="flex items-center justify-center gap-2.5" aria-hidden="true">
                  <span className="h-px w-6 bg-[var(--hairline)]" />
                  <span className="w-1.5 h-1.5 rotate-45 border border-[var(--bp-accent)]/60" />
                  <span className="h-px w-6 bg-[var(--hairline)]" />
                </div>
                <div
                  id="bookplate-auth-title"
                  className="font-manuscript text-3xl font-semibold tracking-tight text-[var(--ink-primary)]"
                >
                  book<span className="text-[var(--bp-accent)]">.ish</span>
                </div>
                <p className="font-manuscript italic text-[13.5px] text-[var(--ink-secondary)] leading-relaxed max-w-[268px] mx-auto">
                  Keep your shelves, notes, and drafts in one place.
                </p>
              </div>

              {/* Quiet underlined Sign In / Create Account tabs */}
              <div className="flex border-b border-[var(--hairline)]" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'signin'}
                  onClick={() => {
                    setTab('signin');
                    setError(null);
                    setNotice(null);
                  }}
                  className={`flex-1 pb-2.5 text-xs font-medium transition-colors border-b-[1.5px] -mb-px ${
                    tab === 'signin'
                      ? 'border-[var(--bp-accent)] text-[var(--ink-primary)] font-semibold'
                      : 'border-transparent text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'signup'}
                  onClick={() => {
                    setTab('signup');
                    setError(null);
                    setNotice(null);
                  }}
                  className={`flex-1 pb-2.5 text-xs font-medium transition-colors border-b-[1.5px] -mb-px ${
                    tab === 'signup'
                      ? 'border-[var(--bp-accent)] text-[var(--ink-primary)] font-semibold'
                      : 'border-transparent text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  Create Account
                </button>
              </div>

              {error && (
                <div
                  role="alert"
                  className="p-3 rounded-md border border-rose-500/30 bg-[var(--bp-accent-soft)] text-[12px] text-[var(--ink-primary)] flex items-start gap-2 leading-snug"
                >
                  <AlertCircle className="w-4 h-4 text-[var(--bp-accent)] shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {notice && (
                <div
                  role="status"
                  className="p-3.5 rounded-md border border-[var(--bp-accent)]/35 bg-[var(--bp-accent-soft)] text-[12px] text-[var(--ink-primary)] space-y-2.5 leading-snug"
                >
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[var(--bp-accent)] shrink-0 mt-0.5" />
                    <span>{notice}</span>
                  </div>
                  <button
                    type="button"
                    onClick={onClose}
                    className="w-full h-9 rounded-md bg-[var(--bp-accent)] hover:bg-[var(--bp-accent-hover)] text-[var(--bp-accent-contrast)] text-xs font-medium transition-colors"
                  >
                    Return to my desk
                  </button>
                </div>
              )}

              {!notice && (
                <>
                  <form onSubmit={handleSubmit} className="space-y-3.5">
                    {tab === 'signup' && (
                      <div className="space-y-1">
                        <label
                          htmlFor="auth-pen-name"
                          className="text-[11px] font-medium text-[var(--ink-secondary)] block"
                        >
                          Pen name <span className="text-[var(--ink-muted)] font-normal">(optional)</span>
                        </label>
                        <input
                          id="auth-pen-name"
                          type="text"
                          value={penName}
                          onChange={(e) => setPenName(e.target.value)}
                          placeholder="How you'd like to appear"
                          maxLength={80}
                          autoComplete="nickname"
                          className="w-full h-10 px-3 rounded-md bg-[var(--canvas-bg)] border border-[var(--hairline)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--bp-accent)] transition-colors"
                        />
                        {hasLocalAuthorNote && (
                          <p className="text-[11px] text-[var(--ink-muted)] pt-0.5">
                            Your current local author note will carry over with your profile.
                          </p>
                        )}
                      </div>
                    )}

                    <div className="space-y-1">
                      <label
                        htmlFor="auth-email"
                        className="text-[11px] font-medium text-[var(--ink-secondary)] block"
                      >
                        Email
                      </label>
                      <input
                        id="auth-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="writer@example.com"
                        required
                        autoComplete="email"
                        className="w-full h-10 px-3 rounded-md bg-[var(--canvas-bg)] border border-[var(--hairline)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--bp-accent)] transition-colors"
                      />
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor="auth-password"
                        className="text-[11px] font-medium text-[var(--ink-secondary)] block"
                      >
                        Password
                      </label>
                      <input
                        id="auth-password"
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={tab === 'signup' ? 'At least 6 characters' : 'Your password'}
                        required
                        minLength={tab === 'signup' ? 6 : undefined}
                        autoComplete={tab === 'signin' ? 'current-password' : 'new-password'}
                        className="w-full h-10 px-3 rounded-md bg-[var(--canvas-bg)] border border-[var(--hairline)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--bp-accent)] transition-colors"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submitting || googleLoading}
                      className="w-full h-10 mt-1 rounded-md bg-[var(--bp-accent)] hover:bg-[var(--bp-accent-hover)] text-[var(--bp-accent-contrast)] text-xs font-semibold transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
                    >
                      {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>{tab === 'signin' ? 'Sign In' : 'Create Account'}</span>
                    </button>
                  </form>

                  <div className="flex items-center gap-3 text-[11px] text-[var(--ink-muted)]">
                    <span className="flex-1 h-px bg-[var(--hairline)]" />
                    <span>or</span>
                    <span className="flex-1 h-px bg-[var(--hairline)]" />
                  </div>

                  <button
                    type="button"
                    onClick={handleGoogle}
                    disabled={submitting || googleLoading}
                    className="w-full h-10 rounded-md border border-[var(--hairline)] bg-[var(--canvas-bg)] hover:border-[var(--bp-accent)]/60 text-xs font-medium text-[var(--ink-primary)] transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    {googleLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          fill="#4285F4"
                          d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                        />
                      </svg>
                    )}
                    <span>Continue with Google</span>
                  </button>
                </>
              )}

              {/* Quiet Guest / Local link */}
              <div className="pt-3 border-t border-[var(--hairline)] text-center space-y-1">
                <button
                  type="button"
                  onClick={handleGuest}
                  className="text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--bp-accent)] underline underline-offset-4 decoration-[var(--hairline)] hover:decoration-[var(--bp-accent)] transition-colors"
                >
                  Continue as Guest / Local
                </button>
                <p className="text-[11px] text-[var(--ink-muted)]">
                  Your local drafts stay safely on this device either way.
                </p>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
