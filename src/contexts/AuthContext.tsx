import React, { createContext, useContext, useEffect, useState } from 'react';
import type { User as SupabaseAuthUser } from '@supabase/supabase-js';
import { requireSupabase, supabase } from '../lib/supabase';

export type UserRole = 'buyer' | 'seller' | 'agent' | 'landlord' | 'admin';

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  phone?: string;
  avatar?: string;
  status?: 'active' | 'suspended';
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
  role: 'buyer' | 'seller' | 'agent';
  password: string;
}

interface AuthContextType {
  user: User | null;
  activityLogs: ActivityLog[];
  login: (email: string, password: string) => Promise<void>;
  signInWithGoogle: (redirectPath?: string) => Promise<void>;
  loginAsAdmin: (email: string, password: string) => Promise<void>;
  register: (userData: RegisterInput) => Promise<boolean>;
  registerAsAdmin: (userData: RegisterInput) => Promise<void>;
  logout: () => Promise<void>;
  deleteAccount: (userId: string) => Promise<void>;
  updateUser: (updates: Partial<User>) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface SupabaseProfileRow {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
  avatar_url: string | null;
  role: UserRole;
  account_status: 'active' | 'suspended';
  is_verified: boolean;
  kyc_status: User['kycStatus'];
  created_at: string;
}

function mapSupabaseUser(profile: SupabaseProfileRow): User {
  return {
    id: profile.id,
    email: profile.email,
    name: profile.full_name,
    role: profile.role,
    status: profile.account_status,
    phone: profile.phone || undefined,
    avatar: profile.avatar_url || undefined,
    isVerified: profile.is_verified,
    kycStatus: profile.kyc_status,
  };
}

function mapSupabaseActivity(row: {
  id: string;
  user_id: string | null;
  user_name: string;
  user_email: string;
  user_role: UserRole;
  action: ActivityLog['action'];
  created_at: string;
}): ActivityLog {
  return {
    id: row.id,
    userId: row.user_id || '',
    userName: row.user_name,
    userEmail: row.user_email,
    userRole: row.user_role,
    action: row.action,
    timestamp: row.created_at,
  };
}

async function getSupabaseProfile(authUser: SupabaseAuthUser): Promise<User> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('profiles')
    .select('id,email,full_name,phone,avatar_url,role,account_status,is_verified,kyc_status,created_at')
    .eq('id', authUser.id)
    .single();
  if (error) throw new Error(`Could not load your account profile: ${error.message}`);
  return mapSupabaseUser(data as SupabaseProfileRow);
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const recordSupabaseActivity = async (account: User, action: ActivityLog['action']) => {
    const client = requireSupabase();
    const { error } = await client.from('activity_logs').insert({
      user_id: account.id,
      user_name: account.name,
      user_email: account.email,
      user_role: account.role,
      action,
    });
    if (error) {
      console.error('Could not record account activity', error.message);
      return;
    }

    const query = client
      .from('activity_logs')
      .select('id,user_id,user_name,user_email,user_role,action,created_at')
      .order('created_at', { ascending: false })
      .limit(100);
    const { data, error: loadError } = account.role === 'admin'
      ? await query
      : await query.eq('user_id', account.id);
    if (loadError) {
      console.error('Could not refresh account activity', loadError.message);
      return;
    }
    setActivityLogs((data || []).map((row) => mapSupabaseActivity(row)));
  };

  useEffect(() => {
    const client = supabase;
    if (!client) {
      setIsLoading(false);
      return undefined;
    }
    let active = true;

    const loadSession = async () => {
      setIsLoading(true);
      const { data, error } = await client.auth.getSession();
      if (error) {
        console.error('Could not restore the Supabase session', error.message);
        if (active) {
          setUser(null);
          setIsLoading(false);
        }
        return;
      }

      if (!data.session) {
        if (active) {
          setUser(null);
          setActivityLogs([]);
          setIsLoading(false);
        }
        return;
      }

      try {
        const profile = await getSupabaseProfile(data.session.user);
        if (profile.status === 'suspended') {
          await client.auth.signOut({ scope: 'local' });
          if (active) {
            setUser(null);
            setIsLoading(false);
          }
          return;
        }
        if (active) {
          setUser(profile);
          setIsLoading(false);
        }
      } catch (error) {
        console.error('Could not restore the account profile', error);
        if (active) {
          setUser(null);
          setIsLoading(false);
        }
      }
    };

    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        setUser(null);
        setActivityLogs([]);
        setIsLoading(false);
        return;
      }

      queueMicrotask(() => {
        void getSupabaseProfile(session.user).then((profile) => {
          if (profile.status === 'suspended') {
            void client.auth.signOut({ scope: 'local' });
            if (active) setUser(null);
          } else if (active) {
            setUser(profile);
          }
        }).catch((error: unknown) => {
          console.error('Could not load the signed-in account profile', error);
          if (active) setUser(null);
        }).finally(() => {
          if (active) setIsLoading(false);
        });
      });
    });

    void loadSession();
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const activityUserId = user?.id;
  const activityUserRole = user?.role;
  useEffect(() => {
    const client = supabase;
    if (!client || !activityUserId || !activityUserRole) return;
    let active = true;
    const loadActivity = async () => {
      const baseQuery = client
        .from('activity_logs')
        .select('id,user_id,user_name,user_email,user_role,action,created_at')
        .order('created_at', { ascending: false })
        .limit(100);
      const { data, error } = activityUserRole === 'admin'
        ? await baseQuery
        : await baseQuery.eq('user_id', activityUserId);
      if (error) {
        console.error('Could not load account activity', error.message);
        return;
      }
      if (active) setActivityLogs((data || []).map((row) => mapSupabaseActivity(row)));
    };
    void loadActivity();
    return () => {
      active = false;
    };
  }, [activityUserId, activityUserRole]);

  const login = async (email: string, password: string) => {
    const client = requireSupabase();
    const { data, error } = await client.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error) throw new Error(error.message);
    const profile = await getSupabaseProfile(data.user);
    if (profile.status === 'suspended') {
      await client.auth.signOut();
      throw new Error('This account has been suspended. Contact support for assistance.');
    }
    setUser(profile);
    await recordSupabaseActivity(profile, 'login');
  };

  const register = async (userData: RegisterInput) => {
    const email = userData.email.trim().toLowerCase();
    const name = userData.name.trim();
    if (!name || !email || userData.password.length < 8) {
      throw new Error('Enter your name, a valid email, and a password of at least 8 characters.');
    }

    const client = requireSupabase();
    const { data, error } = await client.auth.signUp({
      email,
      password: userData.password,
      options: {
        data: { name, phone: userData.phone?.trim() || null, role: userData.role },
        emailRedirectTo: `${window.location.origin}/login`,
      },
    });
    if (error) throw new Error(error.message);
    if (data.session && data.user) {
      const profile = await getSupabaseProfile(data.user);
      setUser(profile);
      await recordSupabaseActivity(profile, 'register');
    }
    return !data.session;
  };

  const signInWithGoogle = async (redirectPath = '/') => {
    const redirectUrl = new URL(redirectPath, window.location.origin);
    if (redirectUrl.origin !== window.location.origin) {
      throw new Error('Google sign-in redirect must stay on this site.');
    }
    const { error } = await requireSupabase().auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: redirectUrl.toString() },
    });
    if (error) throw new Error(error.message);
  };

  const logout = async () => {
    const client = requireSupabase();
    if (user) await recordSupabaseActivity(user, 'logout');
    const { error } = await client.auth.signOut();
    if (error) throw new Error(`Could not sign out: ${error.message}`);
    setUser(null);
  };

  const deleteAccount = async (userId: string) => {
    const client = requireSupabase();
    const { error } = await client.functions.invoke('delete-account', {
      body: { userId },
    });
    if (error) throw new Error(`Could not delete the account: ${error.message}`);
    if (user?.id === userId) {
      await client.auth.signOut({ scope: 'local' });
      setUser(null);
    }
  };

  const updateUser = async (updates: Partial<User>) => {
    if (!user) throw new Error('Sign in before updating your profile.');
    const client = requireSupabase();
    if (updates.role && updates.role !== user.role) {
      throw new Error('Account roles can only be changed by an administrator.');
    }
    if (updates.email && updates.email !== user.email) {
      const { error } = await client.auth.updateUser({ email: updates.email.trim().toLowerCase() });
      if (error) throw new Error(`Could not update your email: ${error.message}`);
    }
    const { data, error } = await client
      .from('profiles')
      .update({
        full_name: updates.name ?? user.name,
        phone: updates.phone ?? user.phone ?? null,
        avatar_url: updates.avatar ?? user.avatar ?? null,
      })
      .eq('id', user.id)
      .select('id,email,full_name,phone,avatar_url,role,account_status,is_verified,kyc_status,created_at')
      .single();
    if (error) throw new Error(`Could not update your profile: ${error.message}`);
    setUser(mapSupabaseUser(data as SupabaseProfileRow));
  };

  const registerAsAdmin = async (userData: RegisterInput) => {
    const { error } = await requireSupabase().functions.invoke('admin-invite-user', {
      body: { email: userData.email, name: userData.name },
    });
    if (error) throw new Error(`Could not invite the administrator: ${error.message}`);
  };

  const loginAsAdmin = async (email: string, password: string) => {
    const client = requireSupabase();
    const { data, error } = await client.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error) throw new Error(error.message);
    const profile = await getSupabaseProfile(data.user);
    if (profile.status === 'suspended') {
      await client.auth.signOut();
      throw new Error('This account has been suspended. Contact support for assistance.');
    }
    if (profile.role !== 'admin') {
      await client.auth.signOut();
      throw new Error('This account does not have administrator access.');
    }
    setUser(profile);
    await recordSupabaseActivity(profile, 'login');
  };

  const sendPasswordReset = async (email: string) => {
    const { error } = await requireSupabase().auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) throw new Error(`Could not send the password reset email: ${error.message}`);
  };

  return (
    <AuthContext.Provider value={{
      user,
      activityLogs,
      login,
      signInWithGoogle,
      loginAsAdmin,
      register,
      registerAsAdmin,
      logout,
      deleteAccount,
      updateUser,
      sendPasswordReset,
      isLoading,
    }}>
      {children}
    </AuthContext.Provider>
  );
};
