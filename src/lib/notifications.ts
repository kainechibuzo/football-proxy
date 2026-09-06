import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

/**
 * Local (on-device) reminders — "your meter expires in 10 minutes".
 * No push server is involved: everything is scheduled locally with expo-notifications, so it
 * works offline and needs no backend. Not supported in Expo Go on Android (needs a dev build).
 */

let handlerInstalled = false;

/** Show reminders as banners even while the app is in the foreground. Call once at startup. */
export function installNotificationHandler() {
  if (handlerInstalled || Platform.OS === 'web') return;
  handlerInstalled = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export async function ensureNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const req = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowSound: true, allowBadge: false },
  });
  return req.granted;
}

const CHANNEL_ID = 'parking-reminders';

async function ensureAndroidChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Parking reminders',
    importance: Notifications.AndroidImportance.HIGH,
    sound: 'default',
    vibrationPattern: [0, 250, 250, 250],
  });
}

export type Reminder = {
  notificationId: string;
  /** ISO time the notification fires. */
  fireAt: string;
  /** ISO time the meter/parking actually expires. */
  expiresAt: string;
};

/**
 * Schedule a reminder `leadMinutes` before `expiresAt`. If that moment is already in the past,
 * fires as soon as possible (a few seconds from now) so the user still gets nudged.
 */
export async function scheduleMeterReminder(opts: {
  spotId: string;
  spotName: string;
  expiresAt: Date;
  leadMinutes: number;
}): Promise<Reminder> {
  if (Platform.OS === 'web') throw new Error('Reminders are not available on web');
  await ensureAndroidChannel();

  const fireAtMs = Math.max(opts.expiresAt.getTime() - opts.leadMinutes * 60_000, Date.now() + 5_000);
  const fireAt = new Date(fireAtMs);
  const minutesLeft = Math.max(1, Math.round((opts.expiresAt.getTime() - fireAtMs) / 60_000));

  const notificationId = await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Parking expires soon',
      body: `${opts.spotName} — about ${minutesLeft} min left on your meter.`,
      sound: 'default',
      data: { spotId: opts.spotId, url: `findr://spot/${opts.spotId}` },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: fireAt,
      channelId: Platform.OS === 'android' ? CHANNEL_ID : undefined,
    },
  });

  return { notificationId, fireAt: fireAt.toISOString(), expiresAt: opts.expiresAt.toISOString() };
}

export async function cancelReminder(notificationId: string): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  } catch {
    /* already fired / unknown id */
  }
}

/** Tap on a reminder → navigate to the spot. Returns an unsubscribe function. */
export function onReminderTapped(cb: (spotId: string) => void): () => void {
  if (Platform.OS === 'web') return () => {};
  const sub = Notifications.addNotificationResponseReceivedListener((response) => {
    const spotId = response.notification.request.content.data?.spotId;
    if (typeof spotId === 'string') cb(spotId);
  });
  return () => sub.remove();
}
