import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
  User,
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db, getSecondaryAuth, isFirebaseConfigured } from './config';
import { AdminRole } from '../types/exam';

export interface AdminUser {
  uid: string;
  email: string | null;
  displayName: string;
  role: AdminRole;
  isDemo: boolean;
}

export const PRIMARY_SUPER_ADMIN_EMAIL = 'teksacademyd@gmail.com';
const DEMO_AUTH_KEY = 'cloudassess_demo_admin_user';
const DEMO_ROLES_KEY = 'cloudassess_demo_super_admins';
const DEMO_CUSTOM_FACULTY_KEY = 'cloudassess_demo_custom_faculty_creds';

export interface DemoAccount {
  email: string;
  password: string;
  displayName: string;
  role: AdminRole;
  label: string;
}

export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    email: 'TeksacademyD@gmail.com',
    password: 'TeksacademY@2026',
    displayName: 'Teks Academy Super Admin',
    role: 'super_admin',
    label: 'Super Admin (Creates Exams, Adds Faculty & Makes Live)',
  },
  {
    email: 'sindhu.ramya@teksacademy.com',
    password: 'faculty123',
    displayName: 'Sindhu, Ramya',
    role: 'faculty',
    label: 'Faculty — Python (MCQs + Coding)',
  },
  {
    email: 'saketh@teksacademy.com',
    password: 'faculty123',
    displayName: 'Saketh Sir',
    role: 'faculty',
    label: 'Faculty — Java (MCQs + Coding)',
  },
  {
    email: 'paavansai@teksacademy.com',
    password: 'faculty123',
    displayName: 'Paavan Sai Sir',
    role: 'faculty',
    label: 'Faculty — AWS (MCQs)',
  },
  {
    email: 'akshithkumar@teksacademy.com',
    password: 'faculty123',
    displayName: 'Akshith Kumar',
    role: 'faculty',
    label: 'Faculty — Data Science (Colab Lab)',
  },
];

type AuthListener = (user: AdminUser | null) => void;
const demoListeners = new Set<AuthListener>();

function getEnvSuperAdmins(): string[] {
  const raw = (import.meta.env.VITE_SUPER_ADMIN_EMAIL ?? '').trim();
  const parsed = raw
    .split(',')
    .map((e: string) => e.trim().toLowerCase())
    .filter(Boolean);
  return Array.from(new Set([PRIMARY_SUPER_ADMIN_EMAIL, ...parsed]));
}

export async function fetchSuperAdminEmails(): Promise<{
  emails: string[];
  isConfiguredInStore: boolean;
}> {
  const envList = getEnvSuperAdmins();

  if (isFirebaseConfigured && db) {
    try {
      const snap = await getDoc(doc(db, 'instituteConfig', 'roles'));
      if (snap.exists()) {
        const list = (snap.data()?.superAdminEmails as string[] | undefined) ?? [];
        const merged = Array.from(
          new Set([...envList, ...list.map((e) => e.trim().toLowerCase())])
        );
        return { emails: merged, isConfiguredInStore: true };
      }
      return { emails: envList, isConfiguredInStore: false };
    } catch {
      return { emails: envList, isConfiguredInStore: false };
    }
  }

  try {
    const raw = localStorage.getItem(DEMO_ROLES_KEY);
    if (raw) {
      return {
        emails: Array.from(
          new Set([PRIMARY_SUPER_ADMIN_EMAIL, ...(JSON.parse(raw) as string[])])
        ),
        isConfiguredInStore: true,
      };
    }
  } catch {
    // ignore
  }
  return { emails: [PRIMARY_SUPER_ADMIN_EMAIL], isConfiguredInStore: true };
}

export async function saveSuperAdminEmails(emails: string[]): Promise<void> {
  const normalized = Array.from(
    new Set([
      PRIMARY_SUPER_ADMIN_EMAIL,
      ...emails.map((e) => e.trim().toLowerCase()).filter(Boolean),
    ])
  );

  if (isFirebaseConfigured && db) {
    await setDoc(
      doc(db, 'instituteConfig', 'roles'),
      { superAdminEmails: normalized, updatedAt: Date.now() },
      { merge: true }
    );
    return;
  }

  localStorage.setItem(DEMO_ROLES_KEY, JSON.stringify(normalized));
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error('timeout')), ms);
    promise.then(
      (val) => {
        window.clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        window.clearTimeout(timer);
        reject(err);
      }
    );
  });
}

async function resolveFirebaseRole(email: string | null): Promise<AdminRole> {
  if (!email) return 'faculty';
  const normalized = email.trim().toLowerCase();
  const envList = getEnvSuperAdmins();

  // Instant 0ms resolution for primary Super Admin & env-configured Super Admins
  if (envList.includes(normalized)) {
    return 'super_admin';
  }

  if (isFirebaseConfigured && db) {
    try {
      const snap = await withTimeout(
        getDoc(doc(db, 'instituteConfig', 'roles')),
        2500
      );
      if (snap.exists()) {
        const list = (snap.data()?.superAdminEmails as string[] | undefined) ?? [];
        if (list.some((e) => e.trim().toLowerCase() === normalized)) {
          return 'super_admin';
        }
      }
    } catch {
      // Fallback to faculty if Firestore is offline or not yet initialized
    }
  }

  return 'faculty';
}

function getStoredDemoUser(): AdminUser | null {
  try {
    const raw = sessionStorage.getItem(DEMO_AUTH_KEY);
    return raw ? (JSON.parse(raw) as AdminUser) : null;
  } catch {
    return null;
  }
}

function notifyDemoListeners(user: AdminUser | null) {
  demoListeners.forEach((listener) => listener(user));
}

export function getDemoCredentials() {
  return DEMO_ACCOUNTS[0];
}

function readDemoCustomFaculty(): DemoAccount[] {
  try {
    const raw = localStorage.getItem(DEMO_CUSTOM_FACULTY_KEY);
    return raw ? (JSON.parse(raw) as DemoAccount[]) : [];
  } catch {
    return [];
  }
}

/**
 * Creates a new Faculty login account without signing out the Super Admin.
 */
export async function createFacultyAuthAccount(
  email: string,
  password: string,
  displayName: string
): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  const cleanName = displayName.trim();

  if (isFirebaseConfigured) {
    const secondaryAuth = getSecondaryAuth();
    if (!secondaryAuth) {
      throw new Error('Firebase Auth is not initialized.');
    }
    try {
      const cred = await createUserWithEmailAndPassword(
        secondaryAuth,
        cleanEmail,
        password
      );
      if (cleanName) {
        await updateProfile(cred.user, { displayName: cleanName });
      }
    } finally {
      await signOut(secondaryAuth).catch(() => {});
    }
    return;
  }

  const existing = [...DEMO_ACCOUNTS, ...readDemoCustomFaculty()];
  if (existing.some((acc) => acc.email.toLowerCase() === cleanEmail)) {
    throw new Error(`An account with email "${cleanEmail}" already exists.`);
  }
  const updated = [
    ...readDemoCustomFaculty(),
    {
      email: cleanEmail,
      password,
      displayName: cleanName || cleanEmail,
      role: 'faculty' as AdminRole,
      label: cleanName || cleanEmail,
    },
  ];
  localStorage.setItem(DEMO_CUSTOM_FACULTY_KEY, JSON.stringify(updated));
}

export function subscribeAdminAuth(callback: AuthListener): () => void {
  if (isFirebaseConfigured && auth) {
    return onAuthStateChanged(auth, (fbUser: User | null) => {
      if (!fbUser) {
        callback(null);
        return;
      }
      const normalized = (fbUser.email ?? '').trim().toLowerCase();
      if (getEnvSuperAdmins().includes(normalized)) {
        callback({
          uid: fbUser.uid,
          email: fbUser.email,
          displayName: fbUser.displayName || fbUser.email || 'Super Admin',
          role: 'super_admin',
          isDemo: false,
        });
        return;
      }
      void resolveFirebaseRole(fbUser.email).then((role) => {
        callback({
          uid: fbUser.uid,
          email: fbUser.email,
          displayName: fbUser.displayName || fbUser.email || 'Faculty',
          role,
          isDemo: false,
        });
      });
    });
  }

  demoListeners.add(callback);
  callback(getStoredDemoUser());
  return () => {
    demoListeners.delete(callback);
  };
}

export async function loginAdmin(email: string, password: string): Promise<AdminUser> {
  if (isFirebaseConfigured && auth) {
    const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
    const role = await resolveFirebaseRole(credential.user.email);
    return {
      uid: credential.user.uid,
      email: credential.user.email,
      displayName: credential.user.displayName || credential.user.email || 'Faculty',
      role,
      isDemo: false,
    };
  }

  const normalizedEmail = email.trim().toLowerCase();
  const allAccounts = [...DEMO_ACCOUNTS, ...readDemoCustomFaculty()];
  const matched = allAccounts.find(
    (acc) => acc.email.toLowerCase() === normalizedEmail && acc.password === password
  );

  if (matched) {
    const demoUser: AdminUser = {
      uid: `demo_${matched.role}_${matched.email}`,
      email: matched.email,
      displayName: matched.displayName,
      role: matched.role,
      isDemo: true,
    };
    sessionStorage.setItem(DEMO_AUTH_KEY, JSON.stringify(demoUser));
    notifyDemoListeners(demoUser);
    return demoUser;
  }

  throw new Error('Invalid credentials. Use one of the Demo Faculty / Admin accounts below.');
}

export async function logoutAdmin(): Promise<void> {
  if (isFirebaseConfigured && auth) {
    await signOut(auth);
    return;
  }

  sessionStorage.removeItem(DEMO_AUTH_KEY);
  notifyDemoListeners(null);
}
