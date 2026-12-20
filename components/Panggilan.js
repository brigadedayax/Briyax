import { useEffect, useState } from 'react';
import { View, Text, Pressable, ActivityIndicator, PermissionsAndroid, Platform, Linking, StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const C = { ink: '#1d1510', red: '#c4271c', gold: '#f4b934' };
const FONT = Platform.select({ android: 'monospace', default: 'Courier' });
const UA = 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36';

export default function Panggilan({ url, nama, onTutup }) {
  const ins = useSafeAreaInsets();
  const [izin, setIzin] = useState(Platform.OS === 'android' ? null : true);
  const [memuat, setMemuat] = useState(true); const [gagal, setGagal] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    PermissionsAndroid.requestMultiple([PermissionsAndroid.PERMISSIONS.CAMERA, PermissionsAndroid.PERMISSIONS.RECORD_AUDIO])
      .then((r) => setIzin(r[PermissionsAndroid.PERMISSIONS.CAMERA] === 'granted' && r[PermissionsAndroid.PERMISSIONS.RECORD_AUDIO] === 'granted'))
      .catch(() => setIzin(false));
  }, []);
  const alamat = `${url}#config.disableDeepLinking=true&config.prejoinConfig.enabled=false&userInfo.displayName=${encodeURIComponent(JSON.stringify(nama || 'Anggota BRIYAX'))}`;
  return (
    <View style={{ flex: 1, backgroundColor: '#000', paddingTop: ins.top }}>
      <View style={s.bar}>
        <Pressable onPress={onTutup} style={s.keluar} accessibilityRole="button"><Text style={s.keluarT}>Keluar dari panggilan</Text></Pressable>
        <Pressable onPress={() => Linking.openURL(url).catch(() => {})} hitSlop={8}><Text style={s.link}>Buka di browser</Text></Pressable>
      </View>
      {izin === null && <ActivityIndicator color={C.gold} style={{ marginTop: 40 }} />}
      {izin === false && (
        <View style={s.pesan}>
          <Text style={s.pesanT}>Kamera dan mikrofon belum diizinkan. Buka Pengaturan HP, pilih Aplikasi, BRIYAX, Izin, lalu izinkan Kamera dan Mikrofon.</Text>
          <Pressable onPress={() => Linking.openSettings()} style={s.keluar}><Text style={s.keluarT}>Buka Pengaturan</Text></Pressable>
        </View>
      )}
      {izin === true && !gagal && (
        <View style={{ flex: 1 }}>
          <WebView source={{ uri: alamat }} style={{ flex: 1, backgroundColor: '#000' }} userAgent={UA}
            javaScriptEnabled domStorageEnabled mediaPlaybackRequiresUserAction={false} allowsInlineMediaPlayback
            setSupportMultipleWindows={false} originWhitelist={['https://*']} onLoadEnd={() => setMemuat(false)}
            onError={() => setGagal(true)} onHttpError={() => setGagal(true)}
            onShouldStartLoadWithRequest={(r) => r.url.startsWith('https://')} />
          {memuat && <View style={s.muat}><ActivityIndicator color={C.gold} size="large" /><Text style={s.pesanT}>Menyambungkan ke ruang video...</Text></View>}
        </View>
      )}
      {gagal && (
        <View style={s.pesan}>
          <Text style={s.pesanT}>Ruang video tidak bisa dibuka di dalam aplikasi. Periksa koneksi internet, atau buka lewat browser.</Text>
          <Pressable onPress={() => Linking.openURL(url).catch(() => {})} style={s.keluar}><Text style={s.keluarT}>Buka di browser</Text></Pressable>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 10, backgroundColor: '#1d1510' },
  keluar: { backgroundColor: C.gold, borderWidth: 2, borderColor: '#fff', borderRadius: 8, paddingVertical: 8, paddingHorizontal: 14 },
  keluarT: { fontFamily: FONT, fontWeight: '700', color: C.ink },
  link: { fontFamily: FONT, color: '#fff', textDecorationLine: 'underline' },
  pesan: { padding: 24, gap: 16, alignItems: 'center' },
  pesanT: { fontFamily: FONT, color: '#fff', textAlign: 'center', fontSize: 15 },
  muat: { ...StyleSheet.absoluteFillObject, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center', gap: 14 },
});
