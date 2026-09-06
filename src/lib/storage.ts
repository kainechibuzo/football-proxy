import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Thin, typed persistence layer over AsyncStorage.
 *
 * Every value is stored as JSON under a versioned key so future schema changes can migrate
 * (or discard) old data explicitly instead of crashing on unexpected shapes.
 */
export const STORAGE_VERSION = 1;
const PREFIX = `findr.v${STORAGE_VERSION}.`;

export const KEYS = {
  spots: `${PREFIX}spots`,
  settings: `${PREFIX}settings`,
  stats: `${PREFIX}stats`,
  currentSpotId: `${PREFIX}currentSpotId`,
  /** Last known server profile (name, onboarding, trial) so routing works offline. */
  profileCache: `${PREFIX}profileCache`,
} as const;

export type StorageKey = (typeof KEYS)[keyof typeof KEYS];

export async function readJSON<T>(key: StorageKey, fallback: T, validate?: (v: unknown) => v is T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (raw == null) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (validate && !validate(parsed)) return fallback;
    return parsed as T;
  } catch {
    return fallback;
  }
}

export async function writeJSON(key: StorageKey, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    if (__DEV__) console.warn(`[storage] failed to write ${key}`, err);
  }
}

export async function remove(key: StorageKey): Promise<void> {
  try {
    await AsyncStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

/** Wipe everything Findr stored (used by Sign out). */
export async function clearAll(): Promise<void> {
  try {
    const all = await AsyncStorage.getAllKeys();
    const ours = all.filter((k) => k.startsWith('findr.'));
    if (ours.length) await AsyncStorage.multiRemove(ours);
  } catch {
    /* ignore */
  }
}

/**
 * Debounced writer: coalesces rapid state changes (e.g. typing in Edit Spot) into a single write.
 */
export function createDebouncedWriter(key: StorageKey, delayMs = 250) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let pending: unknown;
  const flush = () => {
    if (timer) clearTimeout(timer);
    timer = null;
    return writeJSON(key, pending);
  };
  return {
    write(value: unknown) {
      pending = value;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => void flush(), delayMs);
    },
    flush,
  };
}
