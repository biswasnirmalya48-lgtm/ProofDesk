import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './components/LandingPage';
import { BrandMark } from './components/ThemeMarks';
import { Workspace } from './components/Workspace';
import { auth, ensureUserProfile, signInWithGoogle, testConnection } from './lib/firebase';
import { formatErrorForUser } from './utils/research';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');
  const [toast, setToast] = useState('');

  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        ensureUserProfile(nextUser).catch((err) => {
          console.error('Could not sync user profile:', err);
        });
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(''), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError('');
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(formatErrorForUser(err));
    } finally {
      setSigningIn(false);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FFFFFF] flex items-center justify-center gap-2.5">
        <BrandMark className="anim-float w-6 h-6" />
        <p className="anim-fade-up font-display text-xl font-semibold tracking-tight text-[#111111]">
          Proofdesk
        </p>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      {user ? (
        <Workspace user={user} onNotify={setToast} />
      ) : (
        <LandingPage onSignIn={handleSignIn} signingIn={signingIn} authError={authError} />
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="anim-toast no-print fixed bottom-5 right-5 z-50 rounded-full border-[1.5px] border-[#111111] bg-[#111111] text-[#F4F899] px-5 py-2.5 text-sm font-medium"
        >
          {toast}
        </div>
      )}
    </ErrorBoundary>
  );
}
