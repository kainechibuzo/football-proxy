import 'react-native-url-polyfill/auto';
import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { createClient, type SupportedStorage } from '@supabase/supabase-js';
import { env, hasSupabaseConfig } from './env';

/**
 * Session storage for supabase-js.
 *
 * Native: expo-secure-store (Keychain / Keystore). SecureStore caps values at 2048 bytes and a
 * Supabase session (access + refresh JWT + user object) is larger than that, so the session is
 * split into numbered chunks. Web: localStorage via AsyncStorage's web shim.
 */
const CHUNK = 1800;

const secureChunkedStorage: SupportedStorage = {
  async getItem(key) {
    const countRaw = await SecureStore.getItemAsync(`${key}.count`);
    if (!countRaw) return null;
    const count = Number(countRaw);
    const parts: string[] = [];
    for (let i = 0; i < count; i++) {
      const part = await SecureStore.getItemAsync(`${key}.${i}`);
      if (part == null) return null; // corrupted — treat as signed out
      parts.push(part);
    }
    return parts.join('');
  },
  async setItem(key, value) {
    const count = Math.ceil(value.length / CHUNK);
    for (let i = 0; i < count; i++) {
      await SecureStore.setItemAsync(`${key}.${i}`, value.slice(i * CHUNK, (i + 1) * CHUNK));
    }
    // Remove stale tail chunks from a previously larger value.
    const prev = Number((await SecureStore.getItemAsync(`${key}.count`)) ?? 0);
    for (let i = count; i < prev; i++) await SecureStore.deleteItemAsync(`${key}.${i}`);
    await SecureStore.setItemAsync(`${key}.count`, String(count));
  },
  async removeItem(key) {
    const prev = Number((await SecureStore.getItemAsync(`${key}.count`)) ?? 0);
    for (let i = 0; i < prev; i++) await SecureStore.deleteItemAsync(`${key}.${i}`);
    await SecureStore.deleteItemAsync(`${key}.count`);
  },
};

const storage: SupportedStorage = Platform.OS === 'web' ? AsyncStorage : secureChunkedStorage;

/**
 * Single Supabase client. When the project is not configured (no env), we still create a client
 * against a placeholder URL so imports never crash; `hasSupabaseConfig` gates the UI.
 */
export const supabase = createClient(
  hasSupabaseConfig ? env.supabaseUrl : 'https://placeholder.supabase.co',
  hasSupabaseConfig ? env.supabaseAnonKey : 'placeholder-anon-key',
  {
    auth: {
      storage,
      autoRefreshToken: true,
      persistSession: true,
      // Native apps never receive the session in the URL; web (magic links) does.
      detectSessionInUrl: Platform.OS === 'web',
      flowType: 'pkce',
    },
  },
);

/**
 * Supabase recommends refreshing tokens only while the app is foregrounded so a backgrounded app
 * does not wake up to refresh. Called once from the AuthProvider.
 */
export function bindAuthRefreshToAppState() {
  if (Platform.OS === 'web') return () => {};
  const sub = AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
  supabase.auth.startAutoRefresh();
  return () => {
    sub.remove();
    supabase.auth.stopAutoRefresh();
  };
}
