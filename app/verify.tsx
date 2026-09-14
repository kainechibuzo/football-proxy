import React, { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { Screen } from '@/components/Screen';
import { Button, Header, Txt } from '@/components/ui';
import { AuthError, describeAuthError, sendEmailOtp, sendPhoneOtp, verifyEmailOtp, verifyPhoneOtp } from '@/lib/auth';
import { colors, fonts, radii } from '@/theme';

const CODE_LENGTH = 6;
const RESEND_SECONDS = 30;

/** 2b. Verify code — shared by phone (SMS) and email sign-in. */
export default function VerifyScreen() {
  const router = useRouter();
  const { channel, target } = useLocalSearchParams<{ channel: 'phone' | 'email'; target: string }>();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(RESEND_SECONDS);
  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const verify = async (value: string) => {
    if (busy || !target || value.length !== CODE_LENGTH) return;
    setBusy(true);
    setError(null);
    try {
      if (channel === 'phone') await verifyPhoneOtp(target, value);
      else await verifyEmailOtp(target, value);
      // Session is now set → root guards route to onboarding (new) or home (returning).
    } catch (e) {
      setError(describeAuthError(e));
      setCode('');
      inputRef.current?.focus();
    } finally {
      setBusy(false);
    }
  };

  const onChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, CODE_LENGTH);
    setCode(digits);
    if (digits.length === CODE_LENGTH) void verify(digits);
  };

  const resend = async () => {
    if (cooldown > 0 || !target) return;
    setError(null);
    try {
      if (channel === 'phone') await sendPhoneOtp(target);
      else await sendEmailOtp(target);
      setCooldown(RESEND_SECONDS);
    } catch (e) {
      setError(e instanceof AuthError ? describeAuthError(e) : 'Could not resend the code.');
    }
  };

  const pretty = channel === 'phone' ? target : target;

  return (
    <Screen>
      <Header onBack={() => router.back()} style={{ marginHorizontal: -16 }} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={styles.titleBlock}>
          <Txt weight="bold" size={20} center>
            Enter the code
          </Txt>
          <Txt size={13} color={colors.textSecondary} center style={{ marginTop: 6 }} lineHeight={19}>
            We sent a {CODE_LENGTH}-digit code to{'\n'}
            <Txt size={13} weight="semibold">
              {pretty}
            </Txt>
          </Txt>
        </View>

        {/* One hidden input drives six display boxes so paste + autofill work everywhere. */}
        <Pressable onPress={() => inputRef.current?.focus()} style={styles.boxes} accessibilityRole="none">
          {Array.from({ length: CODE_LENGTH }).map((_, i) => {
            const char = code[i] ?? '';
            const active = i === code.length && !busy;
            return (
              <View key={i} style={[styles.box, active && styles.boxActive, !!char && styles.boxFilled]}>
                <Txt weight="bold" size={20}>
                  {char}
                </Txt>
              </View>
            );
          })}
        </Pressable>
        <TextInput
          ref={inputRef}
          value={code}
          onChangeText={onChange}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete={Platform.OS === 'android' ? 'sms-otp' : 'one-time-code'}
          maxLength={CODE_LENGTH}
          autoFocus
          editable={!busy}
          style={styles.hiddenInput}
          accessibilityLabel="Verification code"
        />

        <Button title={busy ? 'Verifying…' : 'Verify'} onPress={() => verify(code)} disabled={busy || code.length !== CODE_LENGTH} style={{ marginTop: 26 }} />

        <Pressable onPress={resend} disabled={cooldown > 0} style={{ alignSelf: 'center', marginTop: 16 }} hitSlop={8} accessibilityRole="button">
          <Txt size={13} weight="semibold" color={cooldown > 0 ? colors.textMuted : colors.primary}>
            {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
          </Txt>
        </Pressable>

        {error ? (
          <View style={styles.error} accessibilityLiveRegion="polite">
            <Feather name="alert-circle" size={14} color={colors.danger} style={{ marginRight: 8 }} />
            <Txt size={12} color={colors.danger} style={{ flex: 1 }} lineHeight={17}>
              {error}
            </Txt>
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  titleBlock: { alignItems: 'center', marginTop: 22, marginBottom: 28 },
  boxes: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  box: {
    flex: 1,
    height: 52,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxActive: { borderColor: colors.primary },
  boxFilled: { borderColor: colors.text },
  hiddenInput: {
    position: 'absolute',
    opacity: 0,
    height: 1,
    width: 1,
    fontFamily: fonts.regular,
  },
  error: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 18,
    backgroundColor: '#FDECEC',
    borderRadius: 10,
    padding: 10,
  },
});
