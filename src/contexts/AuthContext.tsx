import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  type User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { auth, googleProvider, isFirebaseConfigured } from '../firebase/config.ts';
import { syncUserProfileToFirestore } from '../services/firestoreService.ts';
import type { UserProfile, UserRole } from '../types/handover.ts';

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  isDemoMode: boolean;
  isAuthenticated: boolean;
  firebaseReady: boolean;
  loginWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (name: string, email: string, password: string, role: UserRole) => Promise<void>;
  sendResetEmail: (email: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  logout: () => Promise<void>;
  enterDemoMode: (role?: UserRole) => void;
  updateRole: (role: UserRole) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const DEMO_STORAGE_KEY = 'handover_ai_demo_session_v1';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isDemoMode, setIsDemoMode] = useState<boolean>(() => {
    return localStorage.getItem(DEMO_STORAGE_KEY) === 'true';
  });

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        localStorage.removeItem(DEMO_STORAGE_KEY);
        setIsDemoMode(false);
        const storedRole = (localStorage.getItem(`handover_role_${user.uid}`) as UserRole) || 'Organization Admin';
        const isSuper = user.email === 'jnanesh4127@gmail.com' && user.emailVerified;
        const userProfile: UserProfile = {
          uid: user.uid,
          name: user.displayName || user.email?.split('@')[0] || 'Organization Member',
          email: user.email || '',
          profilePhoto: user.photoURL || undefined,
          role: isSuper ? 'Super Admin' : storedRole,
          department: 'Events',
          organizationIds: ['org-seshadripuram'],
          createdAt: new Date().toISOString(),
          emailVerified: user.emailVerified,
        };
        setProfile(userProfile);
        if (user.emailVerified) {
          try {
            await syncUserProfileToFirestore(userProfile);
          } catch {
            // Firestore sync errors are handled cleanly without blocking auth bootstrap
          }
        }
      } else if (localStorage.getItem(DEMO_STORAGE_KEY) === 'true') {
        const demoRole = (localStorage.getItem('handover_demo_role') as UserRole) || 'Successor';
        setIsDemoMode(true);
        setProfile({
          uid: 'demo-user',
          name: 'Nisha Patel',
          email: 'nisha.p@stc.edu.in',
          role: demoRole,
          department: 'Events',
          organizationIds: ['org-seshadripuram', 'org-nova-systems', 'org-asha-welfare', 'org-civic-dept'],
          createdAt: new Date().toISOString(),
          emailVerified: true,
        });
      } else {
        setProfile(null);
      }
      setAuthReady(true);
    });

    return unsubscribe;
  }, []);

  const loginWithGoogle = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const loginWithEmail = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email, password);
  };

  const registerWithEmail = async (name: string, email: string, password: string, role: UserRole) => {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName: name });
    localStorage.setItem(`handover_role_${cred.user.uid}`, role);
    await sendEmailVerification(cred.user);
  };

  const sendResetEmail = async (email: string) => {
    await sendPasswordResetEmail(auth, email);
  };

  const resendVerification = async () => {
    if (auth.currentUser) {
      await sendEmailVerification(auth.currentUser);
    }
  };

  const logout = async () => {
    localStorage.removeItem(DEMO_STORAGE_KEY);
    setIsDemoMode(false);
    setProfile(null);
    if (auth.currentUser) {
      await signOut(auth);
    }
  };

  const enterDemoMode = (role: UserRole = 'Successor') => {
    localStorage.setItem(DEMO_STORAGE_KEY, 'true');
    localStorage.setItem('handover_demo_role', role);
    setIsDemoMode(true);
    setProfile({
      uid: 'demo-user',
      name: 'Nisha Patel',
      email: 'nisha.p@stc.edu.in',
      role,
      department: 'Events',
      organizationIds: ['org-seshadripuram', 'org-nova-systems', 'org-asha-welfare', 'org-civic-dept'],
      createdAt: new Date().toISOString(),
      emailVerified: true,
    });
  };

  const updateRole = (role: UserRole) => {
    if (!profile) return;
    if (isDemoMode) {
      localStorage.setItem('handover_demo_role', role);
    } else if (firebaseUser) {
      localStorage.setItem(`handover_role_${firebaseUser.uid}`, role);
    }
    setProfile({ ...profile, role });
  };

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        authReady,
        isDemoMode,
        isAuthenticated: Boolean(profile),
        firebaseReady: isFirebaseConfigured,
        loginWithGoogle,
        loginWithEmail,
        registerWithEmail,
        sendResetEmail,
        resendVerification,
        logout,
        enterDemoMode,
        updateRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
