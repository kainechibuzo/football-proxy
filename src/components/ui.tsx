import React from 'react';
import {
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type PressableProps,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { Ionicons, Feather } from '@expo/vector-icons';
import { colors, fonts, radii, shadows } from '@/theme';

/* ------------------------------------------------------------------ */
/* Typography                                                          */
/* ------------------------------------------------------------------ */

type TxtProps = {
  children: React.ReactNode;
  style?: StyleProp<TextStyle>;
  weight?: keyof typeof fonts;
  size?: number;
  color?: string;
  center?: boolean;
  numberOfLines?: number;
  lineHeight?: number;
};

export function Txt({
  children,
  style,
  weight = 'regular',
  size = 14,
  color = colors.text,
  center,
  numberOfLines,
  lineHeight,
}: TxtProps) {
  return (
    <Text
      numberOfLines={numberOfLines}
      style={[
        {
          fontFamily: fonts[weight],
          fontSize: size,
          color,
          lineHeight: lineHeight ?? Math.round(size * 1.35),
          textAlign: center ? 'center' : 'left',
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

/* ------------------------------------------------------------------ */
/* Buttons                                                             */
/* ------------------------------------------------------------------ */

type ButtonProps = PressableProps & {
  title: string;
  variant?: 'primary' | 'outline' | 'ghost' | 'danger-outline';
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  size?: 'md' | 'lg';
};

export function Button({ title, variant = 'primary', icon, style, textStyle, size = 'lg', ...rest }: ButtonProps) {
  const isPrimary = variant === 'primary';
  const isDanger = variant === 'danger-outline';
  const isGhost = variant === 'ghost';
  return (
    <Pressable
      accessibilityRole="button"
      {...rest}
      style={({ pressed }) => [
        styles.btn,
        size === 'md' && styles.btnMd,
        isPrimary && styles.btnPrimary,
        variant === 'outline' && styles.btnOutline,
        isDanger && styles.btnDangerOutline,
        isGhost && styles.btnGhost,
        pressed && { opacity: 0.85 },
        style,
      ]}
    >
      {icon ? <View style={styles.btnIcon}>{icon}</View> : null}
      <Text
        style={[
          styles.btnText,
          isPrimary && { color: colors.textOnPrimary },
          variant === 'outline' && { color: colors.text },
          isDanger && { color: colors.danger },
          isGhost && { color: colors.primary },
          textStyle,
        ]}
      >
        {title}
      </Text>
    </Pressable>
  );
}

/* ------------------------------------------------------------------ */
/* Icon button (circle)                                                */
/* ------------------------------------------------------------------ */

export function IconButton({
  children,
  onPress,
  style,
  size = 40,
  bg = 'transparent',
  accessibilityLabel,
  disabled = false,
}: {
  children: React.ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  size?: number;
  bg?: string;
  accessibilityLabel?: string;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        { width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' },
        (pressed || disabled) && { opacity: 0.7 },
        style,
      ]}
    >
      {children}
    </Pressable>
  );
}

/* ------------------------------------------------------------------ */
/* Header                                                              */
/* ------------------------------------------------------------------ */

export function Header({
  title,
  onBack,
  right,
  tint = colors.text,
  style,
}: {
  title?: string;
  onBack?: () => void;
  right?: React.ReactNode;
  tint?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.header, style]}>
      <View style={styles.headerSide}>
        {onBack ? (
          <IconButton onPress={onBack} style={{ marginLeft: -8 }}>
            <Ionicons name="chevron-back" size={24} color={tint} />
          </IconButton>
        ) : null}
      </View>
      {title ? (
        <Txt weight="semibold" size={15} color={tint} center style={{ flex: 1 }}>
          {title}
        </Txt>
      ) : (
        <View style={{ flex: 1 }} />
      )}
      <View style={[styles.headerSide, { alignItems: 'flex-end' }]}>{right}</View>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Card                                                                */
/* ------------------------------------------------------------------ */

export function Card({ children, style, padded = true }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; padded?: boolean }) {
  return <View style={[styles.card, padded && { padding: 14 }, style]}>{children}</View>;
}

/* ------------------------------------------------------------------ */
/* Inputs                                                              */
/* ------------------------------------------------------------------ */

export function Label({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  return (
    <Txt weight="semibold" size={12} color={colors.text} style={[{ marginBottom: 8 }, style]}>
      {children}
    </Txt>
  );
}

export function Input({ style, multiline, ...rest }: TextInputProps) {
  return (
    <TextInput
      placeholderTextColor={colors.textMuted}
      multiline={multiline}
      {...rest}
      style={[styles.input, multiline && styles.inputMultiline, style]}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Toggle                                                              */
/* ------------------------------------------------------------------ */

export function Toggle({ value, onValueChange }: { value: boolean; onValueChange: (v: boolean) => void }) {
  return (
    <Switch
      value={value}
      onValueChange={onValueChange}
      trackColor={{ false: '#D1D5DB', true: colors.primary }}
      thumbColor="#fff"
      // @ts-expect-error web-only prop supported by react-native-web
      activeThumbColor="#fff"
      ios_backgroundColor="#D1D5DB"
      style={{ transform: [{ scaleX: 0.9 }, { scaleY: 0.9 }] }}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Row (settings / profile list rows)                                  */
/* ------------------------------------------------------------------ */

export function Row({
  icon,
  label,
  value,
  onPress,
  right,
  last,
  danger,
  labelColor,
}: {
  icon?: React.ReactNode;
  label: string;
  value?: string;
  onPress?: () => void;
  right?: React.ReactNode;
  last?: boolean;
  danger?: boolean;
  labelColor?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={onPress ? (value ? `${label}, ${value}` : label) : undefined}
      style={({ pressed }) => [styles.row, !last && styles.rowBorder, pressed && onPress && { backgroundColor: '#F8FAFC' }]}
    >
      {icon ? <View style={styles.rowIcon}>{icon}</View> : null}
      <Txt size={13} weight="medium" color={labelColor ?? (danger ? colors.danger : colors.text)} style={{ flex: 1 }}>
        {label}
      </Txt>
      {value ? (
        <Txt size={12} color={colors.textMuted} style={{ marginRight: 6 }}>
          {value}
        </Txt>
      ) : null}
      {right !== undefined ? right : onPress && !danger ? <Feather name="chevron-right" size={16} color={colors.textMuted} /> : null}
    </Pressable>
  );
}

/* ------------------------------------------------------------------ */
/* Segmented pills (All / Favorites / Recent)                          */
/* ------------------------------------------------------------------ */

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: T[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View style={styles.segmented}>
      {options.map((opt) => {
        const active = opt === value;
        return (
          <Pressable
            key={opt}
            onPress={() => onChange(opt)}
            style={[styles.segment, active && styles.segmentActive]}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
          >
            <Txt size={12} weight={active ? 'semibold' : 'medium'} color={active ? '#fff' : colors.textSecondary}>
              {opt}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Divider                                                             */
/* ------------------------------------------------------------------ */

export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[{ height: 1, backgroundColor: colors.divider }, style]} />;
}

/* ------------------------------------------------------------------ */
/* Styles                                                              */
/* ------------------------------------------------------------------ */

const styles = StyleSheet.create({
  btn: {
    height: 48,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    paddingHorizontal: 18,
  },
  btnMd: { height: 44 },
  btnPrimary: { backgroundColor: colors.primary },
  btnOutline: { backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border },
  btnDangerOutline: { backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border },
  btnGhost: { backgroundColor: 'transparent' },
  btnIcon: { marginRight: 10, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontFamily: fonts.semibold, fontSize: 14 },

  header: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  headerSide: { width: 56, justifyContent: 'center' },

  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
  },

  input: {
    height: 44,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    paddingHorizontal: 12,
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.text,
    backgroundColor: '#fff',
  },
  inputMultiline: {
    height: 64,
    paddingTop: 10,
    textAlignVertical: 'top',
  },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 46,
    paddingHorizontal: 12,
  },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: colors.divider },
  rowIcon: { width: 26, alignItems: 'flex-start' },

  segmented: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  segment: {
    paddingHorizontal: 16,
    height: 30,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 60,
  },
  segmentActive: { backgroundColor: colors.primary },
});

export { shadows };
