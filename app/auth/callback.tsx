import React, { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Txt } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { colors } from '@/theme';

/**
 * Web-only OAuth return URL (Google → Supabase → here). supabase-js reads the PKCE code from the
 * URL (detectSessionInUrl) and emits SIGNED_IN; the root guards then move the user along. This
 * screen just shows a spinner and falls back to Welcome if nothing arrives.
 */
export default function AuthCallbackScreen() {
  const router = useRouter();
  useEffect(() => {
    let done = false;
    const { data } = supabase.auth.onAuthStateChange((_e, session) => {
      if (session) done = true;
    });
    const t = setTimeout(() => {
      if (!done) router.replace('/');
    }, 8000);
    return () => {
      clearTimeout(t);
      data.subscription.unsubscribe();
    };
  }, [router]);

  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}>
      <ActivityIndicator color={colors.primary} />
      <Txt size={13} color={colors.textSecondary} style={{ marginTop: 12 }}>
        Finishing sign-in…
      </Txt>
    </View>
  );
}
