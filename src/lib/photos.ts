import { Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Directory, File, Paths } from 'expo-file-system';

/**
 * Photo notes: pick or capture a photo and copy it into the app's document directory so the
 * URI stays valid after the picker's temp files are cleaned up. Photos are local-only (no upload)
 * — a spot photo is useful for minutes to hours, so syncing it is not worth the storage cost.
 */

export type PhotoSource = 'camera' | 'library';

export class PhotoError extends Error {
  code: 'permission-denied' | 'cancelled' | 'unavailable';
  constructor(code: PhotoError['code'], message: string) {
    super(message);
    this.name = 'PhotoError';
    this.code = code;
  }
}

function photosDir(): Directory {
  const dir = new Directory(Paths.document, 'spot-photos');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

async function persist(tempUri: string, spotId: string): Promise<string> {
  if (Platform.OS === 'web') return tempUri; // blob:/data: URIs are kept as-is in the browser
  const ext = tempUri.split('?')[0].split('.').pop()?.toLowerCase() || 'jpg';
  const dest = new File(photosDir(), `${spotId}-${Date.now()}.${ext}`);
  await new File(tempUri).copy(dest);
  return dest.uri;
}

/** Returns the persisted URI of the chosen photo. Throws PhotoError on denial/cancel. */
export async function pickSpotPhoto(source: PhotoSource, spotId: string): Promise<string> {
  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'],
    allowsEditing: false,
    quality: 0.7,
    exif: false,
  };

  let result: ImagePicker.ImagePickerResult;
  if (source === 'camera') {
    if (Platform.OS === 'web') throw new PhotoError('unavailable', 'Camera capture is not available on web');
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new PhotoError('permission-denied', 'Camera permission denied');
    result = await ImagePicker.launchCameraAsync(options);
  } else {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) throw new PhotoError('permission-denied', 'Photo library permission denied');
    result = await ImagePicker.launchImageLibraryAsync(options);
  }

  if (result.canceled || !result.assets?.[0]) throw new PhotoError('cancelled', 'No photo selected');
  return persist(result.assets[0].uri, spotId);
}

export async function deleteSpotPhoto(uri: string | null | undefined): Promise<void> {
  if (!uri || Platform.OS === 'web') return;
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    /* ignore */
  }
}

export function describePhotoError(err: unknown): string | null {
  if (err instanceof PhotoError) {
    if (err.code === 'cancelled') return null;
    if (err.code === 'permission-denied') return 'Findr needs access to your camera or photos to attach a photo note. You can enable it in Settings.';
    return err.message;
  }
  return 'Could not attach the photo. Please try again.';
}
