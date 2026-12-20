import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { supabase } from './supabase';

// Saat aplikasi sedang terbuka, pesan sudah muncul langsung di layar, jadi tidak perlu banner.
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false, shouldSetBadge: false }),
});

let tokenSaya = null;

export async function daftarkanNotifikasi() {
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', { name: 'BRIYAX', importance: Notifications.AndroidImportance.HIGH, sound: 'default' });
    }
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') ({ status } = await Notifications.requestPermissionsAsync());
    if (status !== 'granted') return null;
    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    tokenSaya = data;
    await supabase.rpc('simpan_token_push', { tok: data });
    return data;
  } catch (e) {
    // Belum dikonfigurasi (Firebase) atau izin ditolak: aplikasi tetap berjalan tanpa notifikasi.
    return null;
  }
}

export async function lepasNotifikasi() {
  try { if (tokenSaya) await supabase.rpc('hapus_token_push', { tok: tokenSaya }); } catch (e) { /* abaikan */ }
}
