import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

// Mengecilkan foto sebelum diunggah supaya muat di batas ukuran penyimpanan dan hemat kuota.
export async function kecilkan(uri, lebar, kualitas = 0.7) {
  const ctx = ImageManipulator.manipulate(uri);
  ctx.resize({ width: lebar });
  const gambar = await ctx.renderAsync();
  const hasil = await gambar.saveAsync({ format: SaveFormat.JPEG, compress: kualitas, base64: true });
  return { uri: hasil.uri, base64: hasil.base64 };
}
