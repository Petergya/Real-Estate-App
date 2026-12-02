import React, { createContext, useContext, useState } from 'react';

export type UserRole = 'buyer' | 'agent' | 'landlord' | 'admin';

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  phone?: string;
  avatar?: string;
  isVerified: boolean;
  kycStatus: 'pending' | 'approved' | 'rejected';
}

export interface ActivityLog {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  userRole: UserRole;
  action: 'login' | 'register' | 'logout';
  timestamp: string;
}

export interface RegisterInput {
  name: string;
  email: string;
  phone?: string;
  role: Exclude<UserRole, 'admin'>;
  password: string;
}

interface StoredAccount extends User {
  passwordHash: string;
  salt: string;
}

interface DemoStore {
  accounts: StoredAccount[];
  activeUserId: string | null;
  activityLogs: ActivityLog[];
}

interface AuthContextType {
  user: User | null;
  activityLogs: ActivityLog[];
  login: (email: string, password: string) => Promise<void>;
  loginAsAdmin: (email: string, password: string) => Promise<void>;
  register: (userData: RegisterInput) => Promise<void>;
  registerAsAdmin: (userData: RegisterInput) => Promise<void>;
  logout: () => void;
  deleteAccount: (userId: string) => Promise<void>;
  updateUser: (updates: Partial<User>) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  isLoading: boolean;
}

const STORAGE_KEY = 'habixa-demo-auth';
const PBKDF2_ITERATIONS = 120_000;
const DEMO_ADMIN_EMAIL = 'admin@habixaproperties.com';
const DEMO_ADMIN_PASSWORD = 'admin';
const AuthContext = createContext<AuthContextType | undefined>(undefined);

function emptyStore(): DemoStore {
  return { accounts: [], activeUserId: null, activityLogs: [] };
}

function readStore(): DemoStore {
  const saved = sessionStorage.getItem(STORAGE_KEY);
  if (!saved) return emptyStore();

  const parsed: unknown = JSON.parse(saved);
  if (
    typeof parsed !== 'object'
    || parsed === null
    || !('accounts' in parsed)
    || !Array.isArray(parsed.accounts)
    || !('activityLogs' in parsed)
    || !Array.isArray(parsed.activityLogs)
    || !('activeUserId' in parsed)
    || (parsed.activeUserId !== null && typeof parsed.activeUserId !== 'string')
  ) {
    throw new Error('Demo account data is invalid. Clear this tab’s session storage and try again.');
  }
  return parsed as DemoStore;
}

function publicAccount(account: StoredAccount | undefined): User | null {
  if (!account) return null;
  return {
    id: account.id,
    email: account.email,
    name: account.name,
    role: account.role,
    phone: account.phone,
    avatar: account.avatar,
    isVerified: account.isVerified,
    kycStatus: account.kycStatus,
  };
}

function encodeBytes(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes));
}

function decodeBytes(encoded: string): Uint8Array {
  return Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0));
}

async function hashPassword(password: string, salt: Uint8Array): Promise<string> {
  if (!globalThis.crypto?.subtle) {
    throw new Error('Secure browser cryptography is unavailable. Use a modern browser on localhost or HTTPS.');
  }
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    key,
    256,
  );
  return encodeBytes(new Uint8Array(bits));
}

function createActivityLog(account: User, action: ActivityLog['action']): ActivityLog {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    userId: account.id,
    userName: account.name,
    userEmail: account.email,
    userRole: account.role,
    action,
    timestamp: new Date().toISOString(),
  };
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [store, setStore] = useState<DemoStore>(readStore);
  const [user, setUser] = useState<User | null>(() =>
    publicAccount(store.accounts.find((account) => account.id === store.activeUserId)));

  const commit = (nextStore: DemoStore) => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(nextStore));
    setStore(nextStore);
    setUser(publicAccount(nextStore.accounts.find((account) => account.id === nextStore.activeUserId)));
  };

  const login = async (email: string, password: string) => {
    const snapshot = readStore();
    const account = snapshot.accounts.find((candidate) => candidate.email === email.trim().toLowerCase());
    if (!account || await hashPassword(password, decodeBytes(account.salt)) !== account.passwordHash) {
      throw new Error('Email or password is incorrect.');
    }

    snapshot.activeUserId = account.id;
    snapshot.activityLogs = [createActivityLog(account, 'login'), ...snapshot.activityLogs].slice(0, 100);
    commit(snapshot);
  };

  const register = async (userData: RegisterInput) => {
    const email = userData.email.trim().toLowerCase();
    const name = userData.name.trim();
    if (!name || !email || userData.password.length < 6) {
      throw new Error('Enter your name, a valid email, and a password of at least 6 characters.');
    }

    const snapshot = readStore();
    if (snapshot.accounts.some((account) => account.email === email)) {
      throw new Error('An account with this email already exists in this browser session.');
    }

    const salt = crypto.getRandomValues(new Uint8Array(16));
    const account: StoredAccount = {
      id: crypto.randomUUID(),
      name,
      email,
      phone: userData.phone?.trim() || undefined,
      role: userData.role,
      isVerified: false,
      kycStatus: 'pending',
      salt: encodeBytes(salt),
      passwordHash: await hashPassword(userData.password, salt),
    };
    const log = createActivityLog(account, 'register');
    snapshot.accounts.push(account);
    snapshot.activeUserId = account.id;
    snapshot.activityLogs = [log, ...snapshot.activityLogs].slice(0, 100);
    commit(snapshot);
  };

  const logout = () => {
    const snapshot = readStore();
    const account = snapshot.accounts.find((candidate) => candidate.id === snapshot.activeUserId);
    snapshot.activeUserId = null;
    if (account) snapshot.activityLogs = [createActivityLog(account, 'logout'), ...snapshot.activityLogs].slice(0, 100);
    commit(snapshot);
  };

  const deleteAccount = async (userId: string) => {
    const snapshot = readStore();
    const account = snapshot.accounts.find((candidate) => candidate.id === userId);
    snapshot.accounts = snapshot.accounts.filter((candidate) => candidate.id !== userId);
    if (snapshot.activeUserId === userId) snapshot.activeUserId = null;
    if (account) snapshot.activityLogs = [createActivityLog(account, 'logout'), ...snapshot.activityLogs].slice(0, 100);
    commit(snapshot);
  };

  const updateUser = async (updates: Partial<User>) => {
    if (!user) throw new Error('Sign in before updating your profile.');
    const snapshot = readStore();
    const accountIndex = snapshot.accounts.findIndex((account) => account.id === user.id);
    if (accountIndex < 0) throw new Error('Your demo account could not be found in this browser session.');
    snapshot.accounts[accountIndex] = { ...snapshot.accounts[accountIndex], ...updates, id: user.id };
    commit(snapshot);
  };

  const unavailableAdmin = async (): Promise<never> => {
    throw new Error('Admin accounts are unavailable in this demo.');
  };

  const loginAsAdmin = async (email: string, password: string) => {
    const isLocalDemoHost = typeof window !== 'undefined'
      && ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
    if (!isLocalDemoHost) throw new Error('Demo admin sign-in is only available on localhost.');
    if (email.trim().toLowerCase() !== DEMO_ADMIN_EMAIL || password !== DEMO_ADMIN_PASSWORD) {
      throw new Error('Use the displayed demo email and password to sign in.');
    }

    const snapshot = readStore();
    let account = snapshot.accounts.find((candidate) => candidate.email === DEMO_ADMIN_EMAIL);
    if (account && account.role !== 'admin') {
      throw new Error('The demo admin email is already registered as a non-admin account.');
    }
    if (!account) {
      const salt = crypto.getRandomValues(new Uint8Array(16));
      account = {
        id: crypto.randomUUID(),
        name: 'Demo Admin',
        email: DEMO_ADMIN_EMAIL,
        role: 'admin',
        isVerified: true,
        kycStatus: 'approved',
        salt: encodeBytes(salt),
        passwordHash: await hashPassword(DEMO_ADMIN_PASSWORD, salt),
      };
      snapshot.accounts.push(account);
    } else if (await hashPassword(password, decodeBytes(account.salt)) !== account.passwordHash) {
      throw new Error('Demo admin credentials are invalid.');
    }

    snapshot.activeUserId = account.id;
    snapshot.activityLogs = [createActivityLog(account, 'login'), ...snapshot.activityLogs].slice(0, 100);
    commit(snapshot);
  };

  const sendPasswordReset = async (): Promise<never> => {
    throw new Error('Password reset is unavailable for browser-session demo accounts.');
  };

  return (
    <AuthContext.Provider value={{
      user,
      activityLogs: store.activityLogs,
      login,
      loginAsAdmin,
      register,
      registerAsAdmin: unavailableAdmin,
      logout,
      deleteAccount,
      updateUser,
      sendPasswordReset,
      isLoading: false,
    }}>
      {children}
    </AuthContext.Provider>
  );
};
