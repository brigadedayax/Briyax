import { useEffect, useState, useCallback } from 'react';
import { View, Text, Image, FlatList, TextInput, Pressable, Modal, ActivityIndicator, RefreshControl, Alert, KeyboardAvoidingView, Platform, ImageBackground, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { decode } from 'base64-arraybuffer';
import { supabase } from '../lib/supabase';
import { kecilkan } from '../lib/gambar';

const C = { ink: '#1d1510', red: '#c4271c', gold: '#f4b934', card: 'rgba(243,215,164,0.95)', field: '#fbf1da' };
const FONT = Platform.select({ android: 'monospace', default: 'Courier' });
const BG = require('../assets/bg.jpg');

function waktu(t) {
  const m = Math.floor((Date.now() - new Date(t).getTime()) / 60000);
  if (m < 1) return 'baru saja';
  if (m < 60) return `${m} menit lalu`;
  if (m < 1440) return `${Math.floor(m / 60)} jam lalu`;
  if (m < 43200) return `${Math.floor(m / 1440)} hari lalu`;
  return new Date(t).toLocaleDateString('id-ID');
}

async function pilihFoto() {
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
  if (r.canceled || !r.assets?.[0]?.uri) return null;
  return await kecilkan(r.assets[0].uri, 1080, 0.7);
}

function Avatar({ url, size = 40 }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: C.ink, backgroundColor: C.field, overflow: 'hidden' }}>
      {url ? <Image source={{ uri: url }} style={{ width: '100%', height: '100%' }} /> : null}
    </View>
  );
}

function Komentar({ post, uid, onClose, onUbah }) {
  const ins = useSafeAreaInsets();
  const [daftar, setDaftar] = useState([]); const [loading, setLoading] = useState(true);
  const [teks, setTeks] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const muat = useCallback(async () => {
    const { data, error } = await supabase.from('post_comments').select('id, body, created_at, author_id, profiles!post_comments_author_id_fkey(full_name, photo_url)').eq('post_id', post.id).order('created_at', { ascending: true });
    if (error) setErr('Gagal memuat komentar.'); else { setErr(''); setDaftar(data); }
    setLoading(false);
  }, [post.id]);
  useEffect(() => { muat(); }, [muat]);
  const kirim = async () => {
    const body = teks.trim(); if (!body) return;
    setBusy(true); setErr('');
    const { error } = await supabase.from('post_comments').insert({ post_id: post.id, body });
    setBusy(false);
    if (error) return setErr('Komentar gagal dikirim. Coba lagi.');
    setTeks(''); onUbah(1); muat();
  };
  const hapus = (k) => Alert.alert('Hapus komentar?', '', [{ text: 'Batal', style: 'cancel' }, { text: 'Hapus', style: 'destructive', onPress: async () => {
    const { error } = await supabase.from('post_comments').delete().eq('id', k.id);
    if (!error) { setDaftar((d) => d.filter((x) => x.id !== k.id)); onUbah(-1); }
  } }]);
  return (
    <Modal animationType="slide" onRequestClose={onClose}>
      <ImageBackground source={BG} style={{ flex: 1 }}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, paddingTop: ins.top + 12 }}>
          <View style={{ paddingHorizontal: 16 }}><Pressable onPress={onClose} style={s.back}><Text style={s.backT}>‹ Tutup</Text></Pressable></View>
          <Text style={[s.judul, { fontSize: 22 }]}>Komentar</Text>
          {loading ? <ActivityIndicator color={C.red} style={{ marginTop: 20 }} /> : (
            <FlatList data={daftar} keyExtractor={(k) => k.id} contentContainerStyle={{ padding: 16, gap: 10 }}
              ListEmptyComponent={<Text style={[s.kosong]}>Belum ada komentar. Jadilah yang pertama.</Text>}
              renderItem={({ item }) => (
                <View style={[s.kartu, { flexDirection: 'row', gap: 10 }]}>
                  <Avatar url={item.profiles?.photo_url} size={36} />
                  <View style={{ flex: 1 }}>
                    <Text style={s.nama}>{item.profiles?.full_name || 'Anggota'} <Text style={s.waktu}>· {waktu(item.created_at)}</Text></Text>
                    <Text style={s.isi}>{item.body}</Text>
                    {item.author_id === uid && <Pressable onPress={() => hapus(item)}><Text style={s.aksiKecil}>Hapus</Text></Pressable>}
                  </View>
                </View>
              )} />
          )}
          {!!err && <Text style={[s.err, { paddingHorizontal: 16 }]}>{err}</Text>}
          <View style={[s.komposer, { paddingBottom: ins.bottom + 10 }]}>
            <TextInput value={teks} onChangeText={setTeks} placeholder="Tulis komentar..." placeholderTextColor="#8a7658" style={[s.input, { flex: 1 }]} maxLength={1000} multiline />
            <Pressable onPress={kirim} disabled={busy} style={s.kirim} accessibilityLabel="Kirim komentar">{busy ? <ActivityIndicator color="#fff" /> : <Text style={s.kirimT}>Kirim</Text>}</Pressable>
          </View>
        </KeyboardAvoidingView>
      </ImageBackground>
    </Modal>
  );
}

export default function Feed({ kind, judul, uid, onBack }) {
  const ins = useSafeAreaInsets();
  const [posts, setPosts] = useState([]); const [loading, setLoading] = useState(true); const [refresh, setRefresh] = useState(false); const [err, setErr] = useState('');
  const [teks, setTeks] = useState(''); const [foto, setFoto] = useState(null); const [kirim, setKirim] = useState(false); const [pesan, setPesan] = useState(''); const [buka, setBuka] = useState(null);

  const muat = useCallback(async () => {
    const { data, error } = await supabase.from('posts')
      .select('id, body, image_url, created_at, author_id, profiles!posts_author_id_fkey(full_name, photo_url), post_likes(user_id), post_comments(count)')
      .eq('kind', kind).order('created_at', { ascending: false }).limit(40);
    if (error) setErr('Gagal memuat. Tarik layar ke bawah untuk mencoba lagi.'); else { setErr(''); setPosts(data); }
    setLoading(false); setRefresh(false);
  }, [kind]);
  useEffect(() => { muat(); }, [muat]);

  const posting = async () => {
    const body = teks.trim();
    if (kind === 'foto' && !foto) return setPesan('Pilih foto dulu.');
    if (kind === 'status' && !body && !foto) return setPesan('Tulis sesuatu dulu.');
    setKirim(true); setPesan('');
    try {
      let image_url = null;
      if (foto) {
        const path = `${uid}/${Date.now()}.jpg`;
        const up = await supabase.storage.from('post-images').upload(path, decode(foto.base64), { contentType: 'image/jpeg' });
        if (up.error) throw up.error;
        image_url = supabase.storage.from('post-images').getPublicUrl(path).data.publicUrl;
      }
      const { error } = await supabase.from('posts').insert({ body: body || null, image_url, kind });
      if (error) throw error;
      setTeks(''); setFoto(null); muat();
    } catch (e) { setPesan('Gagal mengirim. Periksa koneksi lalu coba lagi.'); }
    setKirim(false);
  };

  const suka = async (p) => {
    const sudah = p.post_likes.some((l) => l.user_id === uid);
    setPosts((ps) => ps.map((x) => x.id !== p.id ? x : { ...x, post_likes: sudah ? x.post_likes.filter((l) => l.user_id !== uid) : [...x.post_likes, { user_id: uid }] }));
    const r = sudah ? await supabase.from('post_likes').delete().eq('post_id', p.id).eq('user_id', uid) : await supabase.from('post_likes').insert({ post_id: p.id });
    if (r.error) muat();
  };
  const hapus = (p) => Alert.alert('Hapus postingan ini?', '', [{ text: 'Batal', style: 'cancel' }, { text: 'Hapus', style: 'destructive', onPress: async () => {
    const { error } = await supabase.from('posts').delete().eq('id', p.id);
    if (!error) setPosts((ps) => ps.filter((x) => x.id !== p.id));
  } }]);
  const ubahKomentar = (id, d) => setPosts((ps) => ps.map((x) => x.id !== id ? x : { ...x, post_comments: [{ count: (x.post_comments?.[0]?.count || 0) + d }] }));

  const kepala = (
    <View style={{ gap: 10 }}>
      <Pressable onPress={onBack} style={s.back} accessibilityRole="button"><Text style={s.backT}>‹ Menu</Text></Pressable>
      <Text style={s.judul}>{judul}</Text>
      <View style={s.kartu}>
        <TextInput value={teks} onChangeText={setTeks} multiline maxLength={2000} style={[s.input, { minHeight: 70, textAlignVertical: 'top' }]}
          placeholder={kind === 'foto' ? 'Tulis keterangan foto (boleh kosong)...' : 'Apa kabar hari ini?'} placeholderTextColor="#8a7658" />
        {foto && <Image source={{ uri: foto.uri }} style={{ width: '100%', aspectRatio: 1, borderRadius: 8, marginTop: 8, borderWidth: 2, borderColor: C.ink }} />}
        {!!pesan && <Text style={s.err}>{pesan}</Text>}
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
          <Pressable onPress={async () => { const f = await pilihFoto(); if (f) setFoto(f); }} style={[s.tombol, { flex: 1, backgroundColor: C.gold }]}><Text style={[s.tombolT, { color: C.ink }]}>{foto ? 'Ganti foto' : '+ Foto'}</Text></Pressable>
          {foto && <Pressable onPress={() => setFoto(null)} style={[s.tombol, { flex: 1, backgroundColor: C.field }]}><Text style={[s.tombolT, { color: C.ink }]}>Batal foto</Text></Pressable>}
        </View>
        <Pressable onPress={posting} disabled={kirim} style={[s.tombol, { marginTop: 10 }]} accessibilityRole="button">{kirim ? <ActivityIndicator color="#fff" /> : <Text style={s.tombolT}>Posting</Text>}</Pressable>
      </View>
      {!!err && <Text style={[s.err, { backgroundColor: C.card, padding: 8, borderRadius: 8 }]}>{err}</Text>}
    </View>
  );

  return (
    <ImageBackground source={BG} style={{ flex: 1 }}>
      <FlatList data={posts} keyExtractor={(p) => p.id} ListHeaderComponent={kepala}
        contentContainerStyle={{ padding: 16, paddingTop: ins.top + 14, paddingBottom: ins.bottom + 30, gap: 12 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refresh} onRefresh={() => { setRefresh(true); muat(); }} />}
        ListEmptyComponent={loading ? <ActivityIndicator color={C.red} style={{ marginTop: 24 }} /> : <Text style={[s.kosong, { backgroundColor: C.card, padding: 14, borderRadius: 10 }]}>Belum ada postingan. Jadilah yang pertama.</Text>}
        renderItem={({ item: p }) => {
          const sudah = p.post_likes.some((l) => l.user_id === uid);
          const nKom = p.post_comments?.[0]?.count || 0;
          return (
            <View style={s.kartu}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Avatar url={p.profiles?.photo_url} />
                <View style={{ flex: 1 }}><Text style={s.nama}>{p.profiles?.full_name || 'Anggota'}</Text><Text style={s.waktu}>{waktu(p.created_at)}</Text></View>
                {p.author_id === uid && <Pressable onPress={() => hapus(p)} hitSlop={10}><Text style={s.aksiKecil}>Hapus</Text></Pressable>}
              </View>
              {!!p.body && <Text style={[s.isi, { marginTop: 8 }]}>{p.body}</Text>}
              {!!p.image_url && <Image source={{ uri: p.image_url }} style={{ width: '100%', aspectRatio: 1, borderRadius: 8, marginTop: 8, borderWidth: 2, borderColor: C.ink, backgroundColor: C.field }} />}
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
                <Pressable onPress={() => suka(p)} style={[s.aksi, sudah && { backgroundColor: C.red }]} accessibilityLabel="Suka"><Text style={[s.aksiT, sudah && { color: '#fff' }]}>{sudah ? '♥' : '♡'} {p.post_likes.length}</Text></Pressable>
                <Pressable onPress={() => setBuka(p)} style={s.aksi} accessibilityLabel="Komentar"><Text style={s.aksiT}>💬 {nKom}</Text></Pressable>
              </View>
            </View>
          );
        }} />
      {buka && <Komentar post={buka} uid={uid} onClose={() => setBuka(null)} onUbah={(d) => ubahKomentar(buka.id, d)} />}
    </ImageBackground>
  );
}

const s = StyleSheet.create({
  judul: { fontFamily: Platform.select({ android: 'serif', default: 'Georgia' }), fontWeight: '800', fontSize: 30, color: C.ink, backgroundColor: C.card, alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 4, borderWidth: 2, borderColor: C.ink, borderRadius: 8, marginHorizontal: 0 },
  kartu: { backgroundColor: C.card, borderWidth: 3, borderColor: C.ink, borderRadius: 12, padding: 12 },
  input: { fontFamily: FONT, fontSize: 16, color: C.ink, backgroundColor: C.field, borderWidth: 2, borderColor: C.ink, borderRadius: 8, padding: 10 },
  nama: { fontFamily: FONT, fontWeight: '700', color: C.ink, fontSize: 15 },
  waktu: { fontFamily: FONT, color: C.ink, opacity: 0.7, fontSize: 12, fontWeight: '400' },
  isi: { fontFamily: FONT, color: C.ink, fontSize: 15, lineHeight: 21 },
  err: { fontFamily: FONT, color: '#8e0f08', fontWeight: '700', marginTop: 8 },
  kosong: { fontFamily: FONT, color: C.ink, textAlign: 'center' },
  back: { alignSelf: 'flex-start', paddingVertical: 8, paddingHorizontal: 14, backgroundColor: C.gold, borderWidth: 2, borderColor: C.ink, borderRadius: 8 },
  backT: { fontFamily: FONT, fontWeight: '700', color: C.ink },
  tombol: { backgroundColor: C.red, borderWidth: 3, borderColor: C.ink, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  tombolT: { fontFamily: FONT, fontWeight: '700', color: '#fff', fontSize: 15 },
  aksi: { borderWidth: 2, borderColor: C.ink, borderRadius: 8, paddingVertical: 6, paddingHorizontal: 12, backgroundColor: C.field },
  aksiT: { fontFamily: FONT, fontWeight: '700', color: C.ink },
  aksiKecil: { fontFamily: FONT, color: '#8e0f08', textDecorationLine: 'underline', marginTop: 4 },
  komposer: { flexDirection: 'row', gap: 8, alignItems: 'flex-end', padding: 12, backgroundColor: C.card, borderTopWidth: 3, borderColor: C.ink },
  kirim: { backgroundColor: C.red, borderWidth: 3, borderColor: C.ink, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 14 },
  kirimT: { fontFamily: FONT, fontWeight: '700', color: '#fff' },
});
