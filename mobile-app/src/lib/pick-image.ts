import * as ImagePicker from 'expo-image-picker';

import type { UploadFile } from './api';

/** Opens the photo library (system picker, no permission prompt on recent Android) and returns a square or 4:3 crop. */
export async function pickImage(aspect: [number, number] = [1, 1]): Promise<UploadFile | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect,
    quality: 0.7,
  });
  if (result.canceled || !result.assets?.[0]) return null;
  const asset = result.assets[0];
  const type = asset.mimeType || 'image/jpeg';
  const extension = type.split('/')[1]?.replace('jpeg', 'jpg') || 'jpg';
  return { uri: asset.uri, name: asset.fileName || `photo.${extension}`, type };
}
