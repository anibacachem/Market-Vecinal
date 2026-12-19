import { MAX_PHOTOS } from "@nuva/domain";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";

export type LocalPhoto = { uri: string; width: number; height: number };
const MAX_SIDE = 1280;

/** Abre la galería (múltiple). Devuelve [] si el usuario cancela o no da permiso. */
export async function pickPhotos(remaining: number): Promise<ImagePicker.ImagePickerAsset[]> {
  const limit = Math.max(0, Math.min(remaining, MAX_PHOTOS));
  if (limit === 0) return [];
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsMultipleSelection: true,
    selectionLimit: limit,
    quality: 1,
    exif: false,
  });
  return result.canceled ? [] : result.assets.slice(0, limit);
}

/**
 * Reduce a 1280 px de lado mayor y re-codifica a JPEG 80 %. Al generar un archivo nuevo se descartan
 * los metadatos EXIF (ubicación, dispositivo). Verificar en dispositivo real antes de producción.
 */
export async function preparePhoto(asset: { uri: string; width: number; height: number }): Promise<LocalPhoto> {
  const ctx = ImageManipulator.manipulate(asset.uri);
  const longest = Math.max(asset.width, asset.height);
  if (longest > MAX_SIDE) {
    ctx.resize(asset.width >= asset.height ? { width: MAX_SIDE } : { height: MAX_SIDE });
  }
  const ref = await ctx.renderAsync();
  const out = await ref.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
  return { uri: out.uri, width: out.width, height: out.height };
}
