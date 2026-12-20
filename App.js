import { useEffect, useState, useCallback } from 'react';
import { useWindowDimensions, Alert, BackHandler, View, Text, TextInput, Image, ImageBackground, Pressable, ScrollView, ActivityIndicator, StyleSheet, StatusBar, Platform } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { decode } from 'base64-arraybuffer';
import { kecilkan } from './lib/gambar';
import Feed from './components/Feed';
import Chat from './components/Chat';
import Event from './components/Event';
import Toko from './components/Toko';
import Tembang from './components/Tembang';
import Nongkrong, { bukaRuang, aturPembuka } from './components/Nongkrong';
import Panggilan from './components/Panggilan';
import * as Notifications from 'expo-notifications';
import { daftarkanNotifikasi, lepasNotifikasi } from './lib/notif';
import { supabase, normalisasiNomor, nomorValid, emailDariNomor } from './lib/supabase';

const C = { ink: '#1d1510', red: '#c4271c', gold: '#f4b934', card: 'rgba(243,215,164,0.94)', field: '#fbf1da' };
const FONT = Platform.select({ android: 'monospace', default: 'Courier' });
const BG = require('./assets/bg.jpg');
const MENU_BG = require('./assets/menu.jpg');
const LOGO = require('./assets/logo.jpg');
const MENUS = [
  ['Beranda', require('./assets/ic_beranda.jpg'), 'Status, like, dan komentar. Dikerjakan di Tahap 2.'],
  ['Chat', require('./assets/ic_chat.jpg'), 'Chat pribadi dan grup. Dikerjakan di Tahap 3.'],
  ['Nongkrong Online', require('./assets/ic_nongkrong.jpg'), 'Video call pribadi dan grup. Dikerjakan di Tahap 6.'],
  ['Photo Kenangan', require('./assets/ic_foto.jpg'), 'Kirim foto, like, dan komentar. Dikerjakan di Tahap 2.'],
  ['Tembang Kenangan', require('./assets/ic_musik.jpg'), '100 lagu top 90an. Dikerjakan di Tahap 5.'],
  ['Event & Pengumuman', require('./assets/ic_event.jpg'), 'Info event dan pengumuman. Dikerjakan di Tahap 4.'],
  ['Official Store', require('./assets/ic_store.jpg'), 'Barang dan jasa resmi BRIYAX. Dikerjakan di Tahap 4.'],
];

function pesanError(e) {
  const m = (e?.message || '').toLowerCase();
  if (m.includes('already registered')) return 'Nomor ini sudah terdaftar. Silakan masuk.';
  if (m.includes('invalid login')) return 'Nomor atau password salah.';
  if (m.includes('not confirmed')) return 'Akun belum aktif. Hubungi admin BRIYAX.';
  if (m.includes('network') || m.includes('fetch')) return 'Tidak ada koneksi internet. Coba lagi.';
  if (m.includes('rate limit')) return 'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.';
  return 'Terjadi kesalahan: ' + (e?.message || 'tidak diketahui');
}

async function pilihFoto() {
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8 });
  if (r.canceled || !r.assets?.[0]?.uri) return null;
  return await kecilkan(r.assets[0].uri, 480, 0.7);
}

async function unggahFoto(uid, base64) {
  const path = `${uid}/avatar-${Date.now()}.jpg`;
  const up = await supabase.storage.from('avatars').upload(path, decode(base64), { contentType: 'image/jpeg' });
  if (up.error) throw up.error;
  const url = supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl;
  const upd = await supabase.from('profiles').update({ photo_url: url }).eq('id', uid);
  if (upd.error) throw upd.error;
  return url;
}

function Panel({ children, style }) { return <View style={[s.panel, style]}>{children}</View>; }
function Btn({ label, onPress, alt, busy }) {
  return (
    <Pressable onPress={onPress} disabled={busy} accessibilityRole="button" style={({ pressed }) => [s.btn, alt && { backgroundColor: C.gold }, pressed && { transform: [{ translateY: 4 }] }]}>
      {busy ? <ActivityIndicator color={alt ? C.ink : '#fff'} /> : <Text style={[s.btnT, alt && { color: C.ink }]}>{label}</Text>}
    </Pressable>
  );
}
function Field({ label, ...p }) {
  return (<View style={{ width: '100%' }}><Text style={s.label}>{label}</Text><TextInput style={s.input} placeholderTextColor="#8a7658" {...p} /></View>);
}
function Back({ onPress }) { return <Pressable onPress={onPress} style={s.back} accessibilityRole="button"><Text style={{ fontFamily: FONT, fontWeight: '700', color: C.ink }}>‹ Kembali</Text></Pressable>; }

function Layar({ bg, children, scroll = true }) {
  const ins = useSafeAreaInsets();
  return (
    <ImageBackground source={bg} style={{ flex: 1 }} resizeMode="cover">
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, padding: 20, paddingTop: ins.top + 20, paddingBottom: ins.bottom + 28 }}>
        {children}
      </ScrollView>
    </ImageBackground>
  );
}

function Login({ ke }) {
  const [wa, setWa] = useState(''); const [pw, setPw] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const masuk = async () => {
    const p = normalisasiNomor(wa);
    if (!nomorValid(p)) return setErr('Nomor WhatsApp harus diawali 08 dan berisi 10–14 angka.');
    if (!pw) return setErr('Isi password.');
    setBusy(true); setErr('');
    const { error } = await supabase.auth.signInWithPassword({ email: emailDariNomor(p), password: pw });
    setBusy(false);
    if (error) setErr(pesanError(error));
  };
  return (
    <Layar bg={BG}><Panel>
      <Image source={LOGO} style={s.logo} />
      <Text style={s.mast}>Masuk ke ruang persaudaraan</Text>
      <Field label="Nomor WhatsApp" value={wa} onChangeText={setWa} keyboardType="phone-pad" placeholder="08xxxxxxxxxx" />
      <Field label="Password" value={pw} onChangeText={setPw} secureTextEntry />
      {!!err && <Text style={s.err} accessibilityRole="alert">{err}</Text>}
      <Btn label="Masuk" onPress={masuk} busy={busy} />
      <Pressable onPress={() => ke('daftar')}><Text style={s.link}>Belum punya akun? Daftar di sini</Text></Pressable>
    </Panel></Layar>
  );
}

function Daftar({ ke }) {
  const [nama, setNama] = useState(''); const [wa, setWa] = useState(''); const [pw, setPw] = useState(''); const [pw2, setPw2] = useState('');
  const [foto, setFoto] = useState(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const daftar = async () => {
    const p = normalisasiNomor(wa);
    if (!nama.trim()) return setErr('Isi nama kamu.');
    if (!nomorValid(p)) return setErr('Nomor WhatsApp harus diawali 08 dan berisi 10–14 angka.');
    if (!foto) return setErr('Pilih foto profil dulu.');
    if (pw.length < 6) return setErr('Password minimal 6 karakter.');
    if (pw !== pw2) return setErr('Kedua password harus sama.');
    setBusy(true); setErr('');
    const email = emailDariNomor(p);
    const { data, error } = await supabase.auth.signUp({ email, password: pw, options: { data: { full_name: nama.trim(), phone: p } } });
    if (error) { setBusy(false); return setErr(pesanError(error)); }
    let uid = data.session?.user?.id;
    if (!uid) {
      const si = await supabase.auth.signInWithPassword({ email, password: pw });
      if (si.error) { setBusy(false); return setErr(pesanError(si.error)); }
      uid = si.data.user.id;
    }
    try { await unggahFoto(uid, foto.base64); }
    catch (e) { /* akun tetap jadi; foto bisa diganti dari Profil */ }
    setBusy(false);
  };
  return (
    <Layar bg={BG}><Panel>
      <Text style={s.h2}>Buat akun</Text>
      <Pressable onPress={async () => { const f = await pilihFoto(); if (f) setFoto(f); }} style={s.ph} accessibilityLabel="Pilih foto profil">
        {foto ? <Image source={{ uri: foto.uri }} style={{ width: '100%', height: '100%' }} /> : <Text style={s.phT}>Ketuk untuk pilih foto</Text>}
      </Pressable>
      <Field label="Nama" value={nama} onChangeText={setNama} autoCapitalize="words" />
      <Field label="Nomor WhatsApp" value={wa} onChangeText={setWa} keyboardType="phone-pad" placeholder="08xxxxxxxxxx" />
      <Field label="Password (minimal 6 karakter)" value={pw} onChangeText={setPw} secureTextEntry />
      <Field label="Ulangi password" value={pw2} onChangeText={setPw2} secureTextEntry />
      {!!err && <Text style={s.err} accessibilityRole="alert">{err}</Text>}
      <Btn label="Daftar" onPress={daftar} busy={busy} />
      <Pressable onPress={() => ke('masuk')}><Text style={s.link}>Sudah punya akun? Masuk</Text></Pressable>
    </Panel></Layar>
  );
}

function Menu({ profil, ke, pilih }) {
  const ins = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const ukuran = Math.floor((width - 32 - 20) / 3);
  return (
    <ImageBackground source={MENU_BG} style={{ flex: 1 }} resizeMode="cover">
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingTop: ins.top + 190, paddingBottom: ins.bottom + 24 }}>
        <Pressable onPress={() => ke('profil')} style={s.sapa} accessibilityLabel="Buka profil">
          <Text style={{ fontFamily: FONT, fontWeight: '700', color: C.ink, flex: 1 }} numberOfLines={1}>Halo, {profil?.full_name || '...'}</Text>
          <View style={s.av}>{profil?.photo_url ? <Image source={{ uri: profil.photo_url }} style={{ width: '100%', height: '100%' }} /> : null}</View>
        </Pressable>
        <View style={s.grid}>
          {MENUS.map((m, i) => (
            <Pressable key={m[0]} onPress={() => pilih(i)} accessibilityLabel={m[0]} style={[s.tile, { width: ukuran, height: ukuran }, i === 6 && { marginLeft: ukuran + 10 }]}>
              <Image source={m[1]} style={{ width: ukuran, height: ukuran }} resizeMode="contain" />
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </ImageBackground>
  );
}

function Sub({ idx, ke }) {
  const m = MENUS[idx];
  return (
    <Layar bg={BG}><Back onPress={() => ke('menu')} /><Panel>
      <Text style={s.h2}>{m[0]}</Text>
      <Image source={m[1]} style={{ width: 150, height: 150, borderRadius: 12 }} />
      <Text style={[s.label, { textAlign: 'center', marginTop: 14 }]}>{m[2]}</Text>
    </Panel></Layar>
  );
}

function Profil({ profil, wa, ke, muat }) {
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const [nama, setNama] = useState(profil?.full_name || ''); const [simpanBusy, setSimpanBusy] = useState(false); const [info, setInfo] = useState('');
  useEffect(() => { if (profil?.full_name) setNama(profil.full_name); }, [profil?.full_name]);
  const simpanNama = async () => {
    const n = nama.trim().replace(/\s+/g, ' ');
    if (n.length < 2) return setErr('Nama minimal 2 huruf.');
    if (n.length > 40) return setErr('Nama maksimal 40 huruf.');
    if (n === profil?.full_name) return setInfo('Nama belum berubah.');
    setSimpanBusy(true); setErr(''); setInfo('');
    try {
      const { data } = await supabase.auth.getUser();
      const { error } = await supabase.from('profiles').update({ full_name: n }).eq('id', data.user.id);
      if (error) throw error;
      await muat(); setInfo('Nama berhasil diganti.');
    } catch (e) { setErr('Nama gagal diganti. Coba lagi.'); }
    setSimpanBusy(false);
  };
  const ganti = async () => {
    const f = await pilihFoto(); if (!f) return;
    setBusy(true); setErr('');
    try { const { data } = await supabase.auth.getUser(); await unggahFoto(data.user.id, f.base64); await muat(); }
    catch (e) { setErr('Foto gagal diunggah. Coba lagi. (' + (e?.message || 'tidak diketahui') + ')'); }
    setBusy(false);
  };
  return (
    <Layar bg={BG}><Back onPress={() => ke('menu')} /><Panel>
      <Text style={s.h2}>Profil</Text>
      <Pressable onPress={ganti} style={[s.ph, { borderStyle: 'solid' }]} accessibilityLabel="Ganti foto profil">
        {busy ? <ActivityIndicator color={C.ink} /> : profil?.photo_url ? <Image source={{ uri: profil.photo_url }} style={{ width: '100%', height: '100%' }} /> : <Text style={s.phT}>Tambah foto</Text>}
      </Pressable>
      <Text style={[s.label, { alignSelf: 'center' }]}>Ketuk foto untuk menggantinya</Text>
      {!!err && <Text style={s.err}>{err}</Text>}
      <Field label="Nama pengguna" value={nama} onChangeText={(v) => { setNama(v); setInfo(''); }} maxLength={40} autoCapitalize="words" />
      {!!info && <Text style={[s.label, { color: '#2e6b2e', fontWeight: '700' }]}>{info}</Text>}
      <Btn alt label="Simpan nama" onPress={simpanNama} busy={simpanBusy} />
      <View style={s.info}><Text style={s.small}>Nomor WhatsApp</Text><Text style={s.bold}>{wa}</Text></View>
      <Btn alt label="Keluar" onPress={async () => { await lepasNotifikasi(); supabase.auth.signOut(); }} />
    </Panel></Layar>
  );
}

function Isi() {
  const [sesi, setSesi] = useState(undefined); const [layar, setLayar] = useState('masuk'); const [profil, setProfil] = useState(null); const [sub, setSub] = useState(0); const [ruang, setRuang] = useState(null);
  useEffect(() => { aturPembuka((url) => setRuang(url)); }, []);
  useEffect(() => { if (sesi?.user?.id) daftarkanNotifikasi(); }, [sesi?.user?.id]);
  const tanggapan = Notifications.useLastNotificationResponse();
  useEffect(() => {
    const tipe = tanggapan?.notification?.request?.content?.data?.tipe;
    if (!sesi || !tipe) return;
    setLayar(tipe === 'chat' ? 'chat' : tipe === 'panggilan' ? 'nongkrong' : tipe === 'pesanan' ? 'toko' : 'menu');
  }, [tanggapan]);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSesi(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, ss) => setSesi(ss));
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    const h = BackHandler.addEventListener('hardwareBackPress', () => { if (ruang) { setRuang(null); return true; } if (sesi && layar !== 'menu' && !['chat', 'event', 'toko', 'tembang', 'nongkrong'].includes(layar)) { setLayar('menu'); return true; } return false; });
    return () => h.remove();
  }, [sesi, layar, ruang]);
  useEffect(() => {
    if (!profil?.is_admin) return;
    const ch = supabase.channel('admin-pesanan-baru').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'orders' }, () => Alert.alert('Pesanan baru', 'Ada yang membeli di Official Store. Buka Official Store lalu tekan Pesanan.')).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [profil?.is_admin]);
  useEffect(() => {
    const me = sesi?.user?.id; if (!me) return;
    const ch = supabase.channel('ajakan-nongkrong').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'calls' }, async (p) => {
      const c = p.new; if (!c || c.created_by === me || new Date(c.expires_at) < new Date()) return;
      const { data } = await supabase.from('profiles').select('full_name').eq('id', c.created_by).maybeSingle();
      Alert.alert('Ajakan nongkrong', `${data?.full_name || 'Seorang anggota'} mengajak nongkrong online.`, [{ text: 'Nanti saja', style: 'cancel' }, { text: 'Gabung', onPress: () => bukaRuang(c.room_url) }]);
    }).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [sesi?.user?.id]);
  const muat = useCallback(async () => {
    const uid = sesi?.user?.id; if (!uid) return setProfil(null);
    const { data } = await supabase.from('profiles').select('full_name, photo_url, is_admin').eq('id', uid).maybeSingle();
    setProfil(data);
  }, [sesi]);
  useEffect(() => { muat(); setLayar(sesi ? 'menu' : 'masuk'); }, [sesi]);
  useEffect(() => { if (layar === 'menu') muat(); }, [layar]);

  if (sesi === undefined) return <ImageBackground source={BG} style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}><Panel><Image source={LOGO} style={s.logo} /><ActivityIndicator color={C.red} /></Panel></ImageBackground>;
  if (!sesi) return layar === 'daftar' ? <Daftar ke={setLayar} /> : <Login ke={setLayar} />;
  const wa = sesi.user.user_metadata?.phone || '';
  const uid = sesi.user.id;
  if (ruang) return <Panggilan url={ruang} nama={profil?.full_name} onTutup={() => setRuang(null)} />;
  const admin = !!profil?.is_admin;
  if (layar === 'nongkrong') return <Nongkrong uid={uid} onBack={() => setLayar('menu')} />;
  if (layar === 'tembang') return <Tembang isAdmin={admin} onBack={() => setLayar('menu')} />;
  if (layar === 'event') return <Event uid={uid} isAdmin={admin} onBack={() => setLayar('menu')} />;
  if (layar === 'toko') return <Toko uid={uid} isAdmin={admin} onBack={() => setLayar('menu')} />;
  if (layar === 'chat') return <Chat uid={uid} onBack={() => setLayar('menu')} />;
  if (layar === 'beranda') return <Feed kind="status" judul="Beranda" uid={uid} onBack={() => setLayar('menu')} />;
  if (layar === 'foto') return <Feed kind="foto" judul="Photo Kenangan" uid={uid} onBack={() => setLayar('menu')} />;
  if (layar === 'profil') return <Profil profil={profil} wa={wa} ke={setLayar} muat={muat} />;
  if (layar === 'sub') return <Sub idx={sub} ke={setLayar} />;
  return <Menu profil={profil} ke={setLayar} pilih={(i) => { if (i === 0) return setLayar('beranda'); if (i === 1) return setLayar('chat'); if (i === 2) return setLayar('nongkrong'); if (i === 4) return setLayar('tembang'); if (i === 5) return setLayar('event'); if (i === 6) return setLayar('toko'); if (i === 3) return setLayar('foto'); setSub(i); setLayar('sub'); }} />;
}

export default function App() {
  return (<SafeAreaProvider><StatusBar barStyle="dark-content" translucent backgroundColor="transparent" /><Isi /></SafeAreaProvider>);
}

const s = StyleSheet.create({
  panel: { backgroundColor: C.card, borderWidth: 3, borderColor: C.ink, borderRadius: 12, padding: 16, alignItems: 'center' },
  logo: { width: 170, height: 167, borderRadius: 85, borderWidth: 4, borderColor: C.ink, backgroundColor: '#fff', marginBottom: 6 },
  mast: { fontFamily: FONT, fontWeight: '700', color: C.ink, textAlign: 'center', borderTopWidth: 3, borderBottomWidth: 3, borderColor: C.ink, paddingVertical: 4, paddingHorizontal: 10, marginBottom: 8, width: '100%' },
  h2: { fontFamily: Platform.select({ android: 'serif', default: 'Georgia' }), fontWeight: '800', fontSize: 28, color: C.ink, marginBottom: 10, textAlign: 'center' },
  label: { fontFamily: FONT, fontSize: 14, color: C.ink, marginTop: 10, marginBottom: 4, alignSelf: 'flex-start' },
  input: { fontFamily: FONT, fontSize: 16, color: C.ink, backgroundColor: C.field, borderWidth: 2, borderColor: C.ink, borderRadius: 8, padding: 12, width: '100%' },
  btn: { width: '100%', marginTop: 18, paddingVertical: 14, backgroundColor: C.red, borderWidth: 3, borderColor: C.ink, borderRadius: 10, alignItems: 'center', borderBottomWidth: 7 },
  btnT: { fontFamily: FONT, fontSize: 18, fontWeight: '700', color: '#fff' },
  link: { fontFamily: FONT, fontSize: 15, color: C.ink, textDecorationLine: 'underline', marginTop: 16, padding: 6 },
  err: { fontFamily: FONT, color: '#8e0f08', fontWeight: '700', marginTop: 8, alignSelf: 'flex-start' },
  ph: { width: 110, height: 110, borderRadius: 55, borderWidth: 3, borderStyle: 'dashed', borderColor: C.ink, backgroundColor: C.field, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  phT: { fontFamily: FONT, fontSize: 13, textAlign: 'center', color: C.ink, padding: 8 },
  back: { alignSelf: 'flex-start', paddingVertical: 8, paddingHorizontal: 14, backgroundColor: C.gold, borderWidth: 2, borderColor: C.ink, borderRadius: 8, marginBottom: 10 },
  sapa: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderWidth: 2, borderColor: C.ink, borderRadius: 10, padding: 8, marginBottom: 12 },
  av: { width: 46, height: 46, borderRadius: 23, borderWidth: 3, borderColor: C.ink, backgroundColor: C.field, overflow: 'hidden', marginLeft: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { borderRadius: 10, overflow: 'hidden', borderBottomWidth: 4, borderColor: 'rgba(0,0,0,.45)' },
  info: { width: '100%', backgroundColor: '#f3d7a4', borderWidth: 3, borderColor: C.ink, borderRadius: 10, padding: 12, marginTop: 10 },
  small: { fontFamily: FONT, fontSize: 12, color: C.ink, opacity: 0.75 },
  bold: { fontFamily: FONT, fontWeight: '700', fontSize: 16, color: C.ink },
});
