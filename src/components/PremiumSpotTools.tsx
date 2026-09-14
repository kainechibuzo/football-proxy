import React, { useState } from 'react';
import { ActionSheetIOS, Alert, Image, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Feather, Ionicons } from '@expo/vector-icons';
import { MAX_CHECKPOINTS, type Spot } from '@/data/mock';
import { describePhotoError } from '@/lib/photos';
import { useApp } from '@/store/AppStore';
import { useAuth } from '@/store/AuthStore';
import { colors, radii } from '@/theme';
import { Txt } from './ui';

function notify(title: string, message: string) {
  if (Platform.OS === 'web') {
    // eslint-disable-next-line no-alert
    window.alert(`${title}\n\n${message}`);
    return;
  }
  Alert.alert(title, message);
}

const METER_PRESETS = [30, 60, 90, 120, 180, 240] as const; // minutes

function formatClock(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

/**
 * Photo note + meter reminder for a spot. Both are premium: for free users the rows render with a
 * lock and open the paywall. The core loop (mark / view / navigate) never touches this component.
 */
export function PremiumSpotTools({ spot }: { spot: Spot }) {
  const router = useRouter();
  const { isPremium } = useAuth();
  const { attachPhoto, removePhoto, setReminder, clearReminder, removeCheckpoint, clearCheckpoints } = useApp();
  const checkpoints = spot.checkpoints ?? [];
  const [busy, setBusy] = useState<null | 'photo' | 'reminder'>(null);

  const gate = (fn: () => void) => () => {
    if (!isPremium) {
      router.push('/paywall');
      return;
    }
    fn();
  };

  /* ---------------- photo ---------------- */
  const choosePhoto = async (source: 'camera' | 'library') => {
    setBusy('photo');
    try {
      await attachPhoto(spot.id, source);
    } catch (e) {
      const msg = describePhotoError(e);
      if (msg) notify('Photo note', msg);
    } finally {
      setBusy(null);
    }
  };

  const onAddPhoto = gate(() => {
    if (Platform.OS === 'web') {
      void choosePhoto('library');
      return;
    }
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        { options: ['Cancel', 'Take Photo', 'Choose from Library'], cancelButtonIndex: 0 },
        (i) => {
          if (i === 1) void choosePhoto('camera');
          if (i === 2) void choosePhoto('library');
        },
      );
      return;
    }
    Alert.alert('Add photo note', undefined, [
      { text: 'Take Photo', onPress: () => void choosePhoto('camera') },
      { text: 'Choose from Library', onPress: () => void choosePhoto('library') },
      { text: 'Cancel', style: 'cancel' },
    ]);
  });

  const onRemovePhoto = () => {
    const doRemove = () => void removePhoto(spot.id);
    if (Platform.OS === 'web') {
      // eslint-disable-next-line no-alert
      if (window.confirm('Remove this photo note?')) doRemove();
      return;
    }
    Alert.alert('Remove photo?', 'The photo note will be deleted from this spot.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: doRemove },
    ]);
  };

  /* ---------------- reminder ---------------- */
  const schedule = async (minutes: number) => {
    setBusy('reminder');
    try {
      const ok = await setReminder(spot.id, new Date(Date.now() + minutes * 60_000));
      if (!ok) notify('Notifications are off', 'Allow notifications for Findr in your device Settings to get meter reminders.');
    } catch (e) {
      notify('Reminder', e instanceof Error ? e.message : 'Could not schedule the reminder.');
    } finally {
      setBusy(null);
    }
  };

  const onSetReminder = gate(() => {
    if (Platform.OS === 'web') {
      notify('Meter reminders', 'Reminders use device notifications and are available in the iOS and Android apps.');
      return;
    }
    const labels = METER_PRESETS.map((m) => (m < 60 ? `${m} min` : m % 60 === 0 ? `${m / 60} hr` : `${Math.floor(m / 60)} hr ${m % 60} min`));
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        { title: 'How long is your parking valid?', options: ['Cancel', ...labels], cancelButtonIndex: 0 },
        (i) => {
          if (i > 0) void schedule(METER_PRESETS[i - 1]);
        },
      );
      return;
    }
    Alert.alert('How long is your parking valid?', undefined, [
      ...labels.map((label, i) => ({ text: label, onPress: () => void schedule(METER_PRESETS[i]) })),
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  });

  const onClearReminder = () => void clearReminder(spot.id);

  const reminderText = spot.reminder
    ? `Expires ${formatClock(spot.reminder.expiresAt)} · reminder at ${formatClock(spot.reminder.fireAt)}`
    : 'Get notified before your meter runs out.';

  return (
    <View style={{ marginTop: 18 }}>
      <View style={styles.sectionHeader}>
        <Txt weight="semibold" size={12}>
          Pro tools
        </Txt>
        {!isPremium ? (
          <Pressable onPress={() => router.push('/paywall')} hitSlop={6} accessibilityRole="button" accessibilityLabel="Unlock Pro">
            <View style={styles.proPill}>
              <Ionicons name="sparkles" size={10} color={colors.accent} />
              <Txt size={10} weight="bold" color={colors.accent} style={{ marginLeft: 4 }}>
                UNLOCK
              </Txt>
            </View>
          </Pressable>
        ) : null}
      </View>

      {/* Photo note */}
      {spot.photoUri ? (
        <View style={styles.photoCard}>
          <Image source={{ uri: spot.photoUri }} style={styles.photo} accessibilityLabel="Photo note" />
          <View style={styles.photoActions}>
            <Pressable onPress={onAddPhoto} style={styles.photoBtn} accessibilityRole="button" accessibilityLabel="Replace photo">
              <Feather name="refresh-cw" size={13} color="#fff" />
            </Pressable>
            <Pressable onPress={onRemovePhoto} style={[styles.photoBtn, { marginLeft: 6 }]} accessibilityRole="button" accessibilityLabel="Remove photo">
              <Feather name="trash-2" size={13} color="#fff" />
            </Pressable>
          </View>
        </View>
      ) : (
        <ToolRow
          icon={<Feather name="camera" size={16} color={isPremium ? colors.primary : colors.textMuted} />}
          title={busy === 'photo' ? 'Adding photo…' : 'Add photo note'}
          body="Snap your level, row or pillar."
          locked={!isPremium}
          onPress={onAddPhoto}
          disabled={!!busy}
        />
      )}

      {/* Meter reminder */}
      <ToolRow
        icon={<Ionicons name={spot.reminder ? 'alarm' : 'alarm-outline'} size={17} color={isPremium ? colors.primary : colors.textMuted} />}
        title={busy === 'reminder' ? 'Scheduling…' : spot.reminder ? 'Meter reminder set' : 'Set meter reminder'}
        body={reminderText}
        locked={!isPremium}
        onPress={onSetReminder}
        disabled={!!busy}
        right={
          spot.reminder && isPremium ? (
            <Pressable onPress={onClearReminder} hitSlop={8} accessibilityRole="button" accessibilityLabel="Cancel reminder">
              <Feather name="x-circle" size={16} color={colors.textMuted} />
            </Pressable>
          ) : undefined
        }
        style={{ marginTop: 8 }}
      />

      {/* Checkpoints (dropped from the Map screen while walking away from the car) */}
      <ToolRow
        icon={<Ionicons name="flag-outline" size={16} color={isPremium ? colors.primary : colors.textMuted} />}
        title={checkpoints.length > 0 ? `${checkpoints.length} checkpoint${checkpoints.length === 1 ? '' : 's'} on this route` : 'Route checkpoints'}
        body={
          checkpoints.length > 0
            ? 'Directions retrace them back to your car.'
            : `Drop up to ${MAX_CHECKPOINTS} pins (garage exit, elevator…) from the Map tab.`
        }
        locked={!isPremium}
        onPress={gate(() => router.push('/(tabs)/map'))}
        right={
          checkpoints.length > 0 && isPremium ? (
            <Pressable onPress={() => clearCheckpoints(spot.id)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Clear checkpoints">
              <Feather name="x-circle" size={16} color={colors.textMuted} />
            </Pressable>
          ) : undefined
        }
        style={{ marginTop: 8 }}
      />
      {isPremium && checkpoints.length > 0 ? (
        <View style={styles.checkpointList}>
          {checkpoints.map((c, i) => (
            <View key={c.id} style={[styles.checkpointRow, i > 0 && styles.checkpointDivider]}>
              <View style={styles.checkpointDot}>
                <Txt size={9} weight="bold" color="#fff">
                  {i + 1}
                </Txt>
              </View>
              <Txt size={12} style={{ flex: 1 }} numberOfLines={1}>
                {c.name}
              </Txt>
              <Txt size={10} color={colors.textMuted} style={{ marginRight: 8 }}>
                {formatClock(c.createdAt)}
              </Txt>
              <Pressable onPress={() => removeCheckpoint(spot.id, c.id)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Remove ${c.name}`}>
                <Feather name="x" size={14} color={colors.textMuted} />
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function ToolRow({
  icon,
  title,
  body,
  locked,
  onPress,
  disabled,
  right,
  style,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  locked: boolean;
  onPress: () => void;
  disabled?: boolean;
  right?: React.ReactNode;
  style?: object;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: '#F8FAFC' }, style]}
    >
      <View style={styles.rowIcon}>{icon}</View>
      <View style={{ flex: 1 }}>
        <Txt weight="semibold" size={12} color={locked ? colors.textSecondary : colors.text}>
          {title}
        </Txt>
        <Txt size={11} color={colors.textMuted} style={{ marginTop: 2 }} numberOfLines={2}>
          {body}
        </Txt>
      </View>
      {right ?? <Feather name={locked ? 'lock' : 'chevron-right'} size={15} color={colors.textMuted} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  proPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.accentSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: '#fff',
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  rowIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  checkpointList: {
    marginTop: 6,
    marginLeft: 12,
    borderLeftWidth: 2,
    borderLeftColor: colors.border,
    paddingLeft: 10,
  },
  checkpointRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 7 },
  checkpointDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  checkpointDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  photoCard: {
    borderRadius: radii.md,
    overflow: 'hidden',
    backgroundColor: colors.border,
    height: 150,
  },
  photo: { width: '100%', height: '100%' },
  photoActions: { position: 'absolute', right: 8, bottom: 8, flexDirection: 'row' },
  photoBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(17,24,39,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
