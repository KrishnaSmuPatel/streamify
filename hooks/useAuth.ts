import { useState, useEffect, useCallback } from 'react';
import { Session, User } from '@supabase/supabase-js';
import { supabase, Database } from '../lib/supabase';

type Profile = Database['public']['Tables']['profiles']['Row'];

export function useAuth() {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchProfile = useCallback(async function fetchProfile(userId: string) {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();
    if (!error && data) setProfile(data);
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) fetchProfile(session.user.id);
      setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) fetchProfile(session.user.id);
      else setProfile(null);
    });

    return () => listener.subscription.unsubscribe();
  }, [fetchProfile]);

  async function signIn(email: string, password: string) {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  }

  async function signUp(email: string, password: string, fullName: string) {
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) throw error;
    if (!data.user) throw new Error('Signup failed — no user returned.');

    const { error: profileError } = await supabase
      .from('profiles')
      .insert({
        id: data.user.id,
        email: email.trim(),
        full_name: fullName.trim(),
        storage_used: 0,
        storage_limit: 16106127360,
        plan: 'free',
        is_admin: false,
        acquisition_source: 'organic',
      });

    if (profileError) {
      await supabase.auth.signOut();
      throw new Error('Account created but profile setup failed. Please try again.');
    }
  }

  async function signOut() {
    await supabase.auth.signOut();
  }

  const refreshProfile = useCallback(async function refreshProfile() {
    if (user) await fetchProfile(user.id);
  }, [user, fetchProfile]);

  const storagePercentage = profile
    ? Math.min((profile.storage_used / profile.storage_limit) * 100, 100)
    : 0;

  return {
    session,
    user,
    profile,
    loading,
    signIn,
    signUp,
    signOut,
    refreshProfile,
    storagePercentage,
    isAuthenticated: !!session,
  };
}
