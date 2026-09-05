import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons, Feather } from '@expo/vector-icons';
import { Screen } from '@/components/Screen';
import { Button, Header, Input, Label, Txt } from '@/components/ui';
import { GoogleIcon } from '@/icons/Brand';
import { colors } from '@/theme';

/** 2. Sign-in Options — Google + regular email (Apple removed per request). */
export default function SignInScreen() {
  const router = useRouter();
  const [mode, setMode] = useState<'options' | 'email'>('options');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const goNext = () => router.push('/onboarding');

  return (
    <Screen>
      <Header onBack={() => (mode === 'email' ? setMode('options') : router.back())} style={{ marginHorizontal: -16 }} />

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={styles.titleBlock}>
          <Txt weight="bold" size={20} center>
            Welcome back!
          </Txt>
          <Txt size={13} color={colors.textSecondary} center style={{ marginTop: 6 }}>
            {mode === 'options' ? 'Sign in to continue' : 'Sign in with your email'}
          </Txt>
        </View>

        {mode === 'options' ? (
          <View style={styles.options}>
            <Button
              title="Continue with Email"
              icon={<Ionicons name="mail" size={17} color="#fff" />}
              onPress={() => setMode('email')}
            />
            <Button
              title="Continue with Google"
              variant="outline"
              icon={<GoogleIcon size={18} />}
              onPress={goNext}
              style={{ marginTop: 12 }}
            />
            <Txt size={12} color={colors.textMuted} center style={{ marginVertical: 18 }}>
              or
            </Txt>
            <Pressable onPress={() => setMode('email')} style={styles.createRow}>
              <Txt size={13} color={colors.textSecondary}>
                Don’t have an account?{' '}
              </Txt>
              <Txt size={13} weight="semibold" color={colors.primary}>
                Create one
              </Txt>
            </Pressable>
          </View>
        ) : (
          <View style={styles.form}>
            <Label>Email</Label>
            <Input
              placeholder="you@example.com"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              textContentType="emailAddress"
            />
            <Label style={{ marginTop: 16 }}>Password</Label>
            <View>
              <Input
                placeholder="Enter your password"
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoComplete="password"
                textContentType="password"
                style={{ paddingRight: 44 }}
              />
              <Pressable
                onPress={() => setShowPassword((v) => !v)}
                hitSlop={8}
                style={styles.eye}
                accessibilityRole="button"
                accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
              >
                <Feather name={showPassword ? 'eye-off' : 'eye'} size={16} color={colors.textMuted} />
              </Pressable>
            </View>
            <Pressable style={{ alignSelf: 'flex-end', marginTop: 10 }} hitSlop={6}>
              <Txt size={12} weight="semibold" color={colors.primary}>
                Forgot password?
              </Txt>
            </Pressable>
            <Button title="Sign In" onPress={goNext} style={{ marginTop: 20 }} />
            <Button title="Create an account" variant="outline" onPress={goNext} style={{ marginTop: 12 }} />
          </View>
        )}

        <View style={{ flex: 1 }} />

        <View style={styles.legal}>
          <Txt size={11} color={colors.textMuted} center lineHeight={16}>
            By continuing, you agree to our
          </Txt>
          <View style={{ flexDirection: 'row', justifyContent: 'center' }}>
            <Pressable hitSlop={4}>
              <Txt size={11} weight="semibold" color={colors.primary} lineHeight={16}>
                Terms of Service
              </Txt>
            </Pressable>
            <Txt size={11} color={colors.textMuted} lineHeight={16}>
              {' '}
              &amp;{' '}
            </Txt>
            <Pressable hitSlop={4}>
              <Txt size={11} weight="semibold" color={colors.primary} lineHeight={16}>
                Privacy Policy
              </Txt>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  titleBlock: { alignItems: 'center', marginTop: 22, marginBottom: 32 },
  options: {},
  createRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  form: {},
  eye: { position: 'absolute', right: 12, top: 0, bottom: 0, justifyContent: 'center' },
  legal: { paddingBottom: 12, paddingTop: 16 },
});
