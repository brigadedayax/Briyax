import { useEffect, useState, useCallback, useRef } from 'react';
import { View, Text, Image, FlatList, TextInput, Pressable, ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ImageBackground, BackHandler, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { decode } from 'base64-arraybuffer';
import { supabase } from '../lib/supabase';
import { kecilkan } from '../lib/gambar';

const C = { ink: '#1d1510', red: '#c4271c', gold: '#f4b934', card: 'rgba(243,215,164,0.95)', field: '#fbf1da' };
const FONT = Platform.select({ android: 'monospace', default: 'Courier' });
const BG = require('../assets/bg.jpg');

function waktu(t) {
  const d = new Date(t), now = new Date();
  const jam = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  if (d.toDateString() === now.toDateString()) return jam;
  const kemarin = new Date(now.getTime() - 86400000);
  if (d.toDateString() === kemarin.toDateString()) return 'Kemarin';
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
}

function Avatar({ url, grup, size = 46 }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: C.ink, backgroundColor: C.field, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
      {url ? <Image source={{ uri: url }} style={{ width: '100%', height: '100%' }} /> : grup ? <Text style={{ fontSize: size * 0.45 }}>👥</Text> : null}
    </View>
  );
}

function Layar({ children }) {
  const ins = useSafeAreaInsets();
  return <ImageBackground source={BG} style={{ flex: 1 }}><View style={{ flex: 1, paddingTop: ins.top + 14, paddingBottom: ins.bottom }}>{children}</View></ImageBackground>;
}
const Tombol = ({ label, onPress, style, textStyle, busy }) => (
  <Pressable onPress={onPress} disabled={busy} accessibilityRole="button" style={[s.tombol, style]}>
    {busy ? <ActivityIndicator color="#fff" /> : <Text style={[s.tombolT, textStyle]}>{label}</Text>}
  </Pressable>
);

/* ---------- Daftar percakapan ---------- */
function Daftar({ uid, onBuka, onBaru, onBack }) {
  const [data, setData] = useState(null); const [err, setErr] = useState(''); const [refresh, setRefresh] = useState(false);
  const muat = useCallback(async () => {
    const { data: d, error } = await supabase.rpc('daftar_percakapan');
    if (error) setErr('Gagal memuat chat. Tarik layar ke bawah untuk mencoba lagi.'); else { setErr(''); setData(d); }
    setRefresh(false);
  }, []);
  useEffect(() => {
    muat();
    const ch = supabase.channel('chat-list-' + uid).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, () => muat()).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [muat, uid]);
  return (
    <Layar>
      <View style={{ paddingHorizontal: 16, gap: 10, marginBottom: 8 }}>
        <Pressable onPress={onBack} style={s.back}><Text style={s.backT}>‹ Menu</Text></Pressable>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={s.judul}>Chat</Text>
          <Tombol label="+ Chat baru" onPress={onBaru} />
        </View>
        {!!err && <Text style={[s.err, s.kotak]}>{err}</Text>}
      </View>
      {data === null && !err ? <ActivityIndicator color={C.red} style={{ marginTop: 30 }} /> : (
        <FlatList data={data || []} keyExtractor={(c) => c.id} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 30, gap: 10 }}
          refreshing={refresh} onRefresh={() => { setRefresh(true); muat(); }}
          ListEmptyComponent={<Text style={[s.kosong, s.kotak]}>Belum ada percakapan. Tekan "+ Chat baru" untuk mulai.</Text>}
          renderItem={({ item: c }) => {
            const grup = c.kind === 'group';
            const nama = grup ? c.title : c.other_name || 'Anggota';
            return (
              <Pressable onPress={() => onBuka({ cid: c.id, judul: nama, grup, foto: c.other_photo })} style={[s.kartu, { flexDirection: 'row', alignItems: 'center', gap: 12 }]} accessibilityLabel={`Chat ${nama}`}>
                <Avatar url={grup ? null : c.other_photo} grup={grup} />
                <View style={{ flex: 1 }}>
                  <Text style={s.nama} numberOfLines={1}>{nama}</Text>
                  <Text style={s.cuplikan} numberOfLines={1}>{c.last_body ? (c.last_sender === uid ? 'Kamu: ' : '') + c.last_body : 'Belum ada pesan'}</Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 6 }}>
                  <Text style={s.waktu}>{waktu(c.last_at)}</Text>
                  {Number(c.unread) > 0 && <View style={s.lencana}><Text style={s.lencanaT}>{c.unread}</Text></View>}
                </View>
              </Pressable>
            );
          }} />
      )}
    </Layar>
  );
}

/* ---------- Pilih anggota / buat grup ---------- */
function Pilih({ uid, onBuka, onKembali }) {
  const [anggota, setAnggota] = useState(null); const [cari, setCari] = useState(''); const [err, setErr] = useState('');
  const [grup, setGrup] = useState(false); const [dipilih, setDipilih] = useState({}); const [judul, setJudul] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => {
    supabase.from('profiles').select('id, full_name, photo_url, city').neq('id', uid).eq('status', 'approved').order('full_name').limit(300)
      .then(({ data, error }) => { if (error) setErr('Gagal memuat daftar anggota.'); else setAnggota(data); });
  }, [uid]);
  const tampil = (anggota || []).filter((a) => a.full_name.toLowerCase().includes(cari.trim().toLowerCase()));
  const jumlah = Object.keys(dipilih).length;
  const mulaiPribadi = async (a) => {
    setBusy(true); setErr('');
    const { data, error } = await supabase.rpc('mulai_chat_pribadi', { lawan: a.id });
    setBusy(false);
    if (error) return setErr('Gagal membuka chat. Coba lagi.');
    onBuka({ cid: data, judul: a.full_name, grup: false, foto: a.photo_url });
  };
  const buatGrup = async () => {
    if (!judul.trim()) return setErr('Isi nama grup dulu.');
    if (jumlah < 1) return setErr('Pilih minimal 1 anggota.');
    if (jumlah > 49) return setErr('Maksimal 49 anggota lain per grup.');
    setBusy(true); setErr('');
    const { data, error } = await supabase.rpc('buat_grup', { judul: judul.trim(), anggota: Object.keys(dipilih) });
    setBusy(false);
    if (error) return setErr('Gagal membuat grup. Coba lagi.');
    onBuka({ cid: data, judul: judul.trim(), grup: true });
  };
  return (
    <Layar>
      <View style={{ paddingHorizontal: 16, gap: 10, marginBottom: 8 }}>
        <Pressable onPress={onKembali} style={s.back}><Text style={s.backT}>‹ Chat</Text></Pressable>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Pressable onPress={() => setGrup(false)} style={[s.tab, !grup && s.tabOn]}><Text style={[s.tabT, !grup && { color: '#fff' }]}>Chat pribadi</Text></Pressable>
          <Pressable onPress={() => setGrup(true)} style={[s.tab, grup && s.tabOn]}><Text style={[s.tabT, grup && { color: '#fff' }]}>Grup baru</Text></Pressable>
        </View>
        {grup && <TextInput value={judul} onChangeText={setJudul} placeholder="Nama grup" placeholderTextColor="#8a7658" maxLength={60} style={s.input} />}
        <TextInput value={cari} onChangeText={setCari} placeholder="Cari nama anggota..." placeholderTextColor="#8a7658" style={s.input} />
        {!!err && <Text style={[s.err, s.kotak]}>{err}</Text>}
      </View>
      {anggota === null && !err ? <ActivityIndicator color={C.red} style={{ marginTop: 30 }} /> : (
        <FlatList data={tampil} keyExtractor={(a) => a.id} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 20, gap: 8 }}
          ListEmptyComponent={<Text style={[s.kosong, s.kotak]}>{anggota?.length ? 'Tidak ada anggota dengan nama itu.' : 'Belum ada anggota lain yang mendaftar. Ajak temanmu memasang aplikasi ini.'}</Text>}
          renderItem={({ item: a }) => {
            const on = !!dipilih[a.id];
            return (
              <Pressable disabled={busy} onPress={() => grup ? setDipilih((d) => { const n = { ...d }; if (on) delete n[a.id]; else n[a.id] = true; return n; }) : mulaiPribadi(a)}
                style={[s.kartu, { flexDirection: 'row', alignItems: 'center', gap: 12 }, on && { backgroundColor: C.gold }]} accessibilityLabel={a.full_name}>
                <Avatar url={a.photo_url} size={40} />
                <View style={{ flex: 1 }}><Text style={s.nama} numberOfLines={1}>{a.full_name}</Text>{!!a.city && <Text style={s.waktu}>{a.city}</Text>}</View>
                {grup && <Text style={{ fontSize: 22 }}>{on ? '☑' : '☐'}</Text>}
              </Pressable>
            );
          }} />
      )}
      {grup && <View style={{ paddingHorizontal: 16, paddingTop: 8 }}><Tombol label={`Buat grup (${jumlah} anggota dipilih)`} onPress={buatGrup} busy={busy} /></View>}
    </Layar>
  );
}

/* ---------- Ruang chat ---------- */
function Ruang({ uid, ruang, onKembali, onInfo }) {
  const { cid, judul, grup, foto } = ruang;
  const [pesan, setPesan] = useState(null); const [teks, setTeks] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const ins = useSafeAreaInsets(); const tandai = useRef(null);
  const tandaiBaca = useCallback(() => {
    clearTimeout(tandai.current);
    tandai.current = setTimeout(() => { supabase.from('conversation_members').update({ last_read_at: new Date().toISOString() }).eq('conversation_id', cid).eq('user_id', uid).then(() => {}); }, 300);
  }, [cid, uid]);
  const muat = useCallback(async () => {
    const { data, error } = await supabase.from('messages').select('id, body, image_url, created_at, sender_id, profiles!messages_sender_id_fkey(full_name)').eq('conversation_id', cid).order('created_at', { ascending: false }).limit(100);
    if (error) setErr('Gagal memuat pesan.'); else { setErr(''); setPesan(data); tandaiBaca(); }
  }, [cid, tandaiBaca]);
  useEffect(() => {
    muat();
    const ch = supabase.channel('room-' + cid).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${cid}` }, () => muat()).subscribe();
    return () => { supabase.removeChannel(ch); clearTimeout(tandai.current); };
  }, [cid, muat]);
  const kirimFoto = async () => {
    if (busy) return;
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (r.canceled || !r.assets?.[0]?.uri) return;
    setBusy(true); setErr('');
    try {
      const f = await kecilkan(r.assets[0].uri, 1080, 0.7);
      const path = `${uid}/chat-${Date.now()}.jpg`;
      const up = await supabase.storage.from('post-images').upload(path, decode(f.base64), { contentType: 'image/jpeg' });
      if (up.error) throw up.error;
      const image_url = supabase.storage.from('post-images').getPublicUrl(path).data.publicUrl;
      const { error } = await supabase.from('messages').insert({ conversation_id: cid, image_url });
      if (error) throw error;
      muat();
    } catch (e) { setErr('Foto gagal terkirim. Coba lagi.'); }
    setBusy(false);
  };
  const kirim = async () => {
    const body = teks.trim(); if (!body || busy) return;
    setBusy(true); setErr('');
    const { error } = await supabase.from('messages').insert({ conversation_id: cid, body });
    setBusy(false);
    if (error) return setErr('Pesan gagal terkirim. Coba lagi.');
    setTeks(''); muat();
  };
  return (
    <ImageBackground source={BG} style={{ flex: 1 }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, paddingTop: ins.top + 10 }}>
        <View style={[s.kartu, { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 12, paddingVertical: 8 }]}>
          <Pressable onPress={onKembali} style={s.back} accessibilityLabel="Kembali"><Text style={s.backT}>‹</Text></Pressable>
          <Avatar url={grup ? null : foto} grup={grup} size={38} />
          <Pressable onPress={grup ? onInfo : undefined} style={{ flex: 1 }} accessibilityLabel={grup ? 'Info grup' : judul}>
            <Text style={[s.nama, { fontSize: 17 }]} numberOfLines={1}>{judul}</Text>
            {grup && <Text style={s.waktu}>Ketuk untuk info grup</Text>}
          </Pressable>
        </View>
        {pesan === null && !err ? <ActivityIndicator color={C.red} style={{ marginTop: 30 }} /> : (
          <FlatList data={pesan || []} inverted keyExtractor={(m) => m.id} contentContainerStyle={{ padding: 12, gap: 8 }} keyboardShouldPersistTaps="handled"
            ListEmptyComponent={<Text style={[s.kosong, s.kotak, { transform: [{ scaleY: -1 }] }]}>Belum ada pesan. Sapa dulu.</Text>}
            renderItem={({ item: m }) => {
              const saya = m.sender_id === uid;
              return (
                <View style={{ alignItems: saya ? 'flex-end' : 'flex-start' }}>
                  <View style={[s.gelembung, saya ? { backgroundColor: C.gold } : { backgroundColor: C.card }]}>
                    {grup && !saya && <Text style={[s.nama, { fontSize: 13, color: C.red }]}>{m.profiles?.full_name || 'Anggota'}</Text>}
                    {!!m.image_url && <Image source={{ uri: m.image_url }} style={{ width: 220, height: 220, borderRadius: 8, marginBottom: m.body ? 6 : 0, backgroundColor: C.field }} resizeMode="cover" />}
                    {!!m.body && <Text style={s.isi}>{m.body}</Text>}
                    <Text style={[s.waktu, { alignSelf: 'flex-end', marginTop: 2 }]}>{waktu(m.created_at)}</Text>
                  </View>
                </View>
              );
            }} />
        )}
        {!!err && <Text style={[s.err, s.kotak, { marginHorizontal: 12 }]}>{err}</Text>}
        <View style={[s.komposer, { paddingBottom: ins.bottom + 10 }]}>
          <Pressable onPress={kirimFoto} disabled={busy} accessibilityLabel="Kirim foto" style={[s.tombol, { backgroundColor: C.gold, paddingHorizontal: 12 }]}><Text style={{ fontSize: 20 }}>📷</Text></Pressable>
          <TextInput value={teks} onChangeText={setTeks} placeholder="Tulis pesan..." placeholderTextColor="#8a7658" style={[s.input, { flex: 1, maxHeight: 120 }]} maxLength={2000} multiline />
          <Tombol label="Kirim" onPress={kirim} busy={busy} />
        </View>
      </KeyboardAvoidingView>
    </ImageBackground>
  );
}

/* ---------- Info grup ---------- */
function Grup({ uid, ruang, onKembali, onKeluar }) {
  const { cid, judul } = ruang;
  const [anggota, setAnggota] = useState(null); const [pembuat, setPembuat] = useState(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const [tambah, setTambah] = useState(false); const [kandidat, setKandidat] = useState(null); const [dipilih, setDipilih] = useState({}); const [cari, setCari] = useState('');
  const muat = useCallback(async () => {
    const [a, c] = await Promise.all([
      supabase.from('conversation_members').select('user_id, profiles!conversation_members_user_id_fkey(full_name, photo_url)').eq('conversation_id', cid),
      supabase.from('conversations').select('created_by').eq('id', cid).maybeSingle(),
    ]);
    if (a.error) return setErr('Gagal memuat anggota.');
    setErr(''); setAnggota(a.data); setPembuat(c.data?.created_by || null);
  }, [cid]);
  useEffect(() => { muat(); }, [muat]);
  const bukaTambah = async () => {
    setTambah(true);
    const { data, error } = await supabase.from('profiles').select('id, full_name, photo_url').eq('status', 'approved').order('full_name').limit(300);
    if (error) setErr('Gagal memuat daftar anggota.'); else setKandidat(data);
  };
  const simpan = async () => {
    const ids = Object.keys(dipilih);
    if (!ids.length) return setErr('Pilih minimal 1 anggota.');
    setBusy(true); setErr('');
    const { error } = await supabase.rpc('tambah_anggota_grup', { cid, anggota: ids });
    setBusy(false);
    if (error) return setErr(error.message?.includes('maksimal') ? 'Grup sudah penuh (maksimal 50 anggota).' : 'Gagal menambah anggota.');
    setTambah(false); setDipilih({}); setCari(''); muat();
  };
  const keluar = () => Alert.alert('Keluar dari grup?', judul, [{ text: 'Batal', style: 'cancel' }, { text: 'Keluar', style: 'destructive', onPress: async () => {
    const { error } = await supabase.from('conversation_members').delete().eq('conversation_id', cid).eq('user_id', uid);
    if (error) setErr('Gagal keluar dari grup.'); else onKeluar();
  } }]);
  const sudah = new Set((anggota || []).map((a) => a.user_id));
  const q = cari.trim().toLowerCase();
  const calon = (kandidat || []).filter((k) => !sudah.has(k.id) && (!q || k.full_name.toLowerCase().includes(q)));
  const jumlah = Object.keys(dipilih).length;
  if (tambah) {
    return (
      <Layar>
        <View style={{ paddingHorizontal: 16, gap: 10, marginBottom: 8 }}>
          <Pressable onPress={() => { setTambah(false); setErr(''); }} style={s.back}><Text style={s.backT}>‹ Batal</Text></Pressable>
          <Text style={[s.judul, { fontSize: 22 }]}>Tambah anggota</Text>
          <TextInput value={cari} onChangeText={setCari} placeholder="Cari nama..." placeholderTextColor="#8a7658" style={s.input} />
          {!!err && <Text style={[s.err, s.kotak]}>{err}</Text>}
        </View>
        {kandidat === null && !err ? <ActivityIndicator color={C.red} style={{ marginTop: 30 }} /> : (
          <FlatList data={calon} keyExtractor={(a) => a.id} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 20, gap: 8 }}
            ListEmptyComponent={<Text style={[s.kosong, s.kotak]}>Tidak ada anggota lain yang bisa ditambahkan.</Text>}
            renderItem={({ item: a }) => {
              const on = !!dipilih[a.id];
              return (
                <Pressable onPress={() => setDipilih((d) => { const n = { ...d }; if (on) delete n[a.id]; else n[a.id] = true; return n; })} style={[s.kartu, { flexDirection: 'row', alignItems: 'center', gap: 12 }, on && { backgroundColor: C.gold }]}>
                  <Avatar url={a.photo_url} size={40} />
                  <Text style={[s.nama, { flex: 1 }]} numberOfLines={1}>{a.full_name}</Text>
                  <Text style={{ fontSize: 22 }}>{on ? '☑' : '☐'}</Text>
                </Pressable>
              );
            }} />
        )}
        <View style={{ paddingHorizontal: 16, paddingTop: 8 }}><Tombol label={`Tambahkan (${jumlah} dipilih)`} onPress={simpan} busy={busy} /></View>
      </Layar>
    );
  }
  return (
    <Layar>
      <View style={{ paddingHorizontal: 16, gap: 10, marginBottom: 8 }}>
        <Pressable onPress={onKembali} style={s.back}><Text style={s.backT}>‹ Kembali ke chat</Text></Pressable>
        <Text style={[s.judul, { fontSize: 22 }]} numberOfLines={2}>{judul}</Text>
        <Text style={s.waktu}>{anggota ? `${anggota.length} anggota` : ''}</Text>
        {pembuat === uid && <Tombol label="+ Tambah anggota" onPress={bukaTambah} />}
        {!!err && <Text style={[s.err, s.kotak]}>{err}</Text>}
      </View>
      {anggota === null && !err ? <ActivityIndicator color={C.red} style={{ marginTop: 30 }} /> : (
        <FlatList data={anggota || []} keyExtractor={(a) => a.user_id} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 20, gap: 8 }}
          renderItem={({ item: a }) => (
            <View style={[s.kartu, { flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
              <Avatar url={a.profiles?.photo_url} size={40} />
              <Text style={[s.nama, { flex: 1 }]} numberOfLines={1}>{a.profiles?.full_name || 'Anggota'}{a.user_id === uid ? ' (kamu)' : ''}</Text>
              {a.user_id === pembuat && <Text style={s.waktu}>Pembuat</Text>}
            </View>
          )} />
      )}
      <View style={{ paddingHorizontal: 16, paddingTop: 8 }}><Tombol label="Keluar dari grup" onPress={keluar} style={{ backgroundColor: C.field }} textStyle={{ color: '#8e0f08' }} /></View>
    </Layar>
  );
}

export default function Chat({ uid, onBack }) {
  const [view, setView] = useState({ nama: 'daftar' });
  useEffect(() => {
    const h = BackHandler.addEventListener('hardwareBackPress', () => {
      if (view.nama === 'daftar') onBack();
      else if (view.nama === 'grup') setView({ nama: 'ruang', ruang: view.ruang });
      else setView({ nama: 'daftar' });
      return true;
    });
    return () => h.remove();
  }, [view, onBack]);
  if (view.nama === 'pilih') return <Pilih uid={uid} onBuka={(r) => setView({ nama: 'ruang', ruang: r })} onKembali={() => setView({ nama: 'daftar' })} />;
  if (view.nama === 'grup') return <Grup uid={uid} ruang={view.ruang} onKembali={() => setView({ nama: 'ruang', ruang: view.ruang })} onKeluar={() => setView({ nama: 'daftar' })} />;
  if (view.nama === 'ruang') return <Ruang key={view.ruang.cid} uid={uid} ruang={view.ruang} onKembali={() => setView({ nama: 'daftar' })} onInfo={() => setView({ nama: 'grup', ruang: view.ruang })} />;
  return <Daftar uid={uid} onBuka={(r) => setView({ nama: 'ruang', ruang: r })} onBaru={() => setView({ nama: 'pilih' })} onBack={onBack} />;
}

const s = StyleSheet.create({
  judul: { fontFamily: Platform.select({ android: 'serif', default: 'Georgia' }), fontWeight: '800', fontSize: 30, color: C.ink, backgroundColor: C.card, paddingHorizontal: 12, paddingVertical: 4, borderWidth: 2, borderColor: C.ink, borderRadius: 8 },
  kartu: { backgroundColor: C.card, borderWidth: 3, borderColor: C.ink, borderRadius: 12, padding: 12 },
  kotak: { backgroundColor: C.card, padding: 12, borderRadius: 10, borderWidth: 2, borderColor: C.ink, overflow: 'hidden' },
  input: { fontFamily: FONT, fontSize: 16, color: C.ink, backgroundColor: C.field, borderWidth: 2, borderColor: C.ink, borderRadius: 8, padding: 10 },
  nama: { fontFamily: FONT, fontWeight: '700', color: C.ink, fontSize: 16 },
  cuplikan: { fontFamily: FONT, color: C.ink, opacity: 0.8, fontSize: 13 },
  waktu: { fontFamily: FONT, color: C.ink, opacity: 0.7, fontSize: 12 },
  isi: { fontFamily: FONT, color: C.ink, fontSize: 15, lineHeight: 21 },
  err: { fontFamily: FONT, color: '#8e0f08', fontWeight: '700' },
  kosong: { fontFamily: FONT, color: C.ink, textAlign: 'center' },
  back: { alignSelf: 'flex-start', paddingVertical: 8, paddingHorizontal: 14, backgroundColor: C.gold, borderWidth: 2, borderColor: C.ink, borderRadius: 8 },
  backT: { fontFamily: FONT, fontWeight: '700', color: C.ink },
  tombol: { backgroundColor: C.red, borderWidth: 3, borderColor: C.ink, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  tombolT: { fontFamily: FONT, fontWeight: '700', color: '#fff', fontSize: 15 },
  tab: { flex: 1, borderWidth: 2, borderColor: C.ink, borderRadius: 8, paddingVertical: 8, alignItems: 'center', backgroundColor: C.field },
  tabOn: { backgroundColor: C.red },
  tabT: { fontFamily: FONT, fontWeight: '700', color: C.ink },
  lencana: { minWidth: 24, height: 24, borderRadius: 12, backgroundColor: C.red, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, borderWidth: 2, borderColor: C.ink },
  lencanaT: { fontFamily: FONT, color: '#fff', fontWeight: '700', fontSize: 12 },
  gelembung: { maxWidth: '82%', borderWidth: 2, borderColor: C.ink, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 12 },
  komposer: { flexDirection: 'row', gap: 8, alignItems: 'flex-end', padding: 12, backgroundColor: C.card, borderTopWidth: 3, borderColor: C.ink },
});
