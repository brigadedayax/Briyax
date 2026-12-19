import { View, Text, Image, Pressable, ActivityIndicator, ImageBackground, Platform, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export const C = { ink: '#1d1510', red: '#c4271c', gold: '#f4b934', card: 'rgba(243,215,164,0.95)', field: '#fbf1da' };
export const FONT = Platform.select({ android: 'monospace', default: 'Courier' });
export const BG = require('../assets/bg.jpg');

export function Layar({ children }) {
  const ins = useSafeAreaInsets();
  return <ImageBackground source={BG} style={{ flex: 1 }}><View style={{ flex: 1, paddingTop: ins.top + 14, paddingBottom: ins.bottom }}>{children}</View></ImageBackground>;
}
export const Tombol = ({ label, onPress, style, textStyle, busy }) => (
  <Pressable onPress={onPress} disabled={busy} accessibilityRole="button" style={[u.tombol, style]}>
    {busy ? <ActivityIndicator color="#fff" /> : <Text style={[u.tombolT, textStyle]}>{label}</Text>}
  </Pressable>
);
export const Kembali = ({ label = '‹ Kembali', onPress }) => (
  <Pressable onPress={onPress} style={u.back} accessibilityRole="button"><Text style={u.backT}>{label}</Text></Pressable>
);
export const rupiah = (n) => 'Rp ' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
export function waktu(t) {
  const m = Math.floor((Date.now() - new Date(t).getTime()) / 60000);
  if (m < 1) return 'baru saja';
  if (m < 60) return `${m} menit lalu`;
  if (m < 1440) return `${Math.floor(m / 60)} jam lalu`;
  if (m < 43200) return `${Math.floor(m / 1440)} hari lalu`;
  return new Date(t).toLocaleDateString('id-ID');
}
export const u = StyleSheet.create({
  judul: { fontFamily: Platform.select({ android: 'serif', default: 'Georgia' }), fontWeight: '800', fontSize: 28, color: C.ink, backgroundColor: C.card, paddingHorizontal: 12, paddingVertical: 4, borderWidth: 2, borderColor: C.ink, borderRadius: 8 },
  kartu: { backgroundColor: C.card, borderWidth: 3, borderColor: C.ink, borderRadius: 12, padding: 12 },
  kotak: { backgroundColor: C.card, padding: 12, borderRadius: 10, borderWidth: 2, borderColor: C.ink, overflow: 'hidden' },
  input: { fontFamily: FONT, fontSize: 16, color: C.ink, backgroundColor: C.field, borderWidth: 2, borderColor: C.ink, borderRadius: 8, padding: 10 },
  label: { fontFamily: FONT, fontSize: 14, color: C.ink, fontWeight: '700' },
  nama: { fontFamily: FONT, fontWeight: '700', color: C.ink, fontSize: 16 },
  isi: { fontFamily: FONT, color: C.ink, fontSize: 15, lineHeight: 21 },
  kecil: { fontFamily: FONT, color: C.ink, opacity: 0.7, fontSize: 12 },
  err: { fontFamily: FONT, color: '#8e0f08', fontWeight: '700' },
  kosong: { fontFamily: FONT, color: C.ink, textAlign: 'center' },
  back: { alignSelf: 'flex-start', paddingVertical: 8, paddingHorizontal: 14, backgroundColor: C.gold, borderWidth: 2, borderColor: C.ink, borderRadius: 8 },
  backT: { fontFamily: FONT, fontWeight: '700', color: C.ink },
  tombol: { backgroundColor: C.red, borderWidth: 3, borderColor: C.ink, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  tombolT: { fontFamily: FONT, fontWeight: '700', color: '#fff', fontSize: 15 },
  tab: { flex: 1, borderWidth: 2, borderColor: C.ink, borderRadius: 8, paddingVertical: 8, alignItems: 'center', backgroundColor: C.field },
  tabOn: { backgroundColor: C.red },
  tabT: { fontFamily: FONT, fontWeight: '700', color: C.ink },
  lencana: { alignSelf: 'flex-start', borderWidth: 2, borderColor: C.ink, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2 },
});
