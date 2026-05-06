import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import Constants from 'expo-constants';

// ── Credentials from environment ─────────────────────────────
const supabaseUrl =
  Constants.expoConfig?.extra?.supabaseUrl ??
  process.env.EXPO_PUBLIC_SUPABASE_URL ??
  '';

const supabaseAnonKey =
  Constants.expoConfig?.extra?.supabaseAnonKey ??
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ??
  '';

// ── Storage adapter — SecureStore on native, localStorage on web ──
// This prevents the "localStorage is not defined" crash during SSR/bundling
const getStorageAdapter = () => {
  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    return {
      getItem: (key: string) => Promise.resolve(localStorage.getItem(key)),
      setItem: (key: string, value: string) => {
        localStorage.setItem(key, value);
        return Promise.resolve();
      },
      removeItem: (key: string) => {
        localStorage.removeItem(key);
        return Promise.resolve();
      },
    };
  }

  try {
    const SecureStore = require('expo-secure-store');
    return {
      getItem: async (key: string) => {
        try {
          return await SecureStore.getItemAsync(key);
        } catch {
          return null;
        }
      },
      setItem: async (key: string, value: string) => {
        try {
          if (value && value.length > 2048) {
            const AsyncStorage = require('@react-native-async-storage/async-storage').default;
            await AsyncStorage.setItem(`supabase_overflow_${key}`, value);
          } else {
            await SecureStore.setItemAsync(key, value);
          }
        } catch {
          const AsyncStorage = require('@react-native-async-storage/async-storage').default;
          await AsyncStorage.setItem(`supabase_overflow_${key}`, value);
        }
      },
      removeItem: async (key: string) => {
        try {
          await SecureStore.deleteItemAsync(key);
        } catch {}
        try {
          const AsyncStorage = require('@react-native-async-storage/async-storage').default;
          await AsyncStorage.removeItem(`supabase_overflow_${key}`);
        } catch {}
      },
    };
  } catch {
    const mem: Record<string, string> = {};
    return {
      getItem: (key: string) => Promise.resolve(mem[key] ?? null),
      setItem: (key: string, value: string) => { mem[key] = value; return Promise.resolve(); },
      removeItem: (key: string) => { delete mem[key]; return Promise.resolve(); },
    };
  }
};

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: getStorageAdapter(),
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// ── Database types ───────────────────────────────────────────
export type Database = {
  public: {
    Tables: {

      profiles: {
        Row: {
          id: string;
          email: string;
          full_name: string | null;
          avatar_url: string | null;
          storage_used: number;
          storage_limit: number;
          plan: 'free' | 'pro' | 'enterprise';
          is_admin: boolean;
          acquisition_source: 'organic' | 'paid';
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database['public']['Tables']['profiles']['Row'], 'created_at' | 'updated_at'>;
        Update: Partial<Database['public']['Tables']['profiles']['Insert']>;
      };

      files: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          size: number;
          mime_type: string;
          storage_path: string;
          category: 'photo' | 'video' | 'document' | 'audio' | 'other';
          channel_id: string | null;
          is_public: boolean;
          created_at: string;
        };
        Insert: Omit<Database['public']['Tables']['files']['Row'], 'id' | 'created_at'>;
        Update: Partial<Database['public']['Tables']['files']['Insert']>;
      };

      channels: {
        Row: {
          id: string;
          owner_id: string;
          name: string;
          description: string | null;
          is_public: boolean;
          status: 'pending' | 'active' | 'suspended';
          member_count: number;
          post_count: number;
          media_size: number;
          approval_expires_at: string | null;
          created_at: string;
        };
        Insert: Omit<Database['public']['Tables']['channels']['Row'], 'id' | 'member_count' | 'post_count' | 'media_size' | 'created_at'>;
        Update: Partial<Database['public']['Tables']['channels']['Insert']>;
      };

      channel_members: {
        Row: {
          channel_id: string;
          user_id: string;
          role: 'owner' | 'moderator' | 'member';
          joined_at: string;
        };
        Insert: Omit<Database['public']['Tables']['channel_members']['Row'], 'joined_at'>;
        Update: Partial<Database['public']['Tables']['channel_members']['Insert']>;
      };

      channel_posts: {
        Row: {
          id: string;
          channel_id: string;
          author_id: string;
          title: string | null;
          body: string | null;
          media_url: string | null;
          media_type: 'image' | 'video' | null;
          status: 'pending' | 'approved' | 'rejected';
          approved_by: string | null;
          approved_at: string | null;
          rejection_note: string | null;
          created_at: string;
        };
        Insert: Omit<Database['public']['Tables']['channel_posts']['Row'], 'id' | 'created_at'>;
        Update: Partial<Database['public']['Tables']['channel_posts']['Insert']>;
      };

      transfers: {
        Row: {
          id: string;
          user_id: string;
          file_name: string;
          file_size: number;
          progress: number;
          status: 'uploading' | 'downloading' | 'completed' | 'failed' | 'paused';
          type: 'upload' | 'download';
          created_at: string;
        };
        Insert: Omit<Database['public']['Tables']['transfers']['Row'], 'id' | 'created_at'>;
        Update: Partial<Database['public']['Tables']['transfers']['Insert']>;
      };

      notifications: {
        Row: {
          id: string;
          user_id: string;
          type: 'channel_approved' | 'channel_rejected' | 'post_approved' | 'post_rejected';
          title: string;
          body: string;
          channel_id: string | null;
          post_id: string | null;
          read: boolean;
          created_at: string;
        };
        Insert: Omit<Database['public']['Tables']['notifications']['Row'], 'id' | 'created_at'>;
        Update: Partial<Database['public']['Tables']['notifications']['Insert']>;
      };

      content_reports: {
        Row: {
          id: string;
          channel_id: string | null;
          file_id: string | null;
          reporter_id: string;
          reason: string;
          status: 'pending' | 'reviewed' | 'resolved' | 'dismissed';
          created_at: string;
        };
        Insert: Omit<Database['public']['Tables']['content_reports']['Row'], 'id' | 'created_at'>;
        Update: Partial<Database['public']['Tables']['content_reports']['Insert']>;
      };

    };
  };
};
