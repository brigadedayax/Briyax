import { useEffect, useState, useCallback } from 'react';
import { View, Text, Image, FlatList, TextInput, Pressable, ActivityIndicator, Alert, BackHandler, Linking } from 'react-native';
import { supabase } from '../lib/supabase';
import { C, Layar, Tombol, Kembali, waktu, u } from './ui';

export async function bukaRuang(url) {
  try { await Linking.openURL(url); } catch (e) { Alert.alert('Tidak bisa membuka video call', 'Pastikan ada browser (misalnya Chrome) di HP kamu.'); }
}

function Avatar({ url, grup, size = 42 }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: C.ink, backgroundColor: C.field, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
      {url ? <Image source={{ uri: url }} style={{ width: '100%', height: '100%' }} /> : grup ? <Text style={{ fontSize: size * 0.45 }}>👥</Text> : null}
    </View>
  );
}

async function mulai(conversation_id) {
  const { data, error } = await supabase.functions.invoke('buat-ruang', { body: { conversation_id } });
  if (error || !data?.room_url) {
    let pesan = 'Panggilan belum bisa dibuat. Coba lagi sebentar lagi.';
    try { const j = await error?.context?.json?.(); if (j?.error === 'layanan video belum diaktifkan') pesan = 'Layanan video call belum diaktifkan oleh admin.'; } catch (e) { /* abaikan */ }
    return { gagal: pesan };
  }
  return { url: data.room_url };
}

function Pilih({ uid, onSelesai, onKembali }) {
  const [tab, setTab] = useState('chat'); const [chat, setChat] = useState(null); const [anggota, setAnggota] = useState(null);
  const [cari, setCari] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => {
    supabase.rpc('daftar_percakapan').then(({ data, error }) => { if (error) setErr('Gagal memuat chat.'); else setChat(data); });
    supabase.from('profiles').select('id, full_name, photo_url').neq('id', uid).eq('status', 'approved').order('full_name').limit(300)
      .then(({ data, error }) => { if (error) setErr('Gagal memuat anggota.'); else setAnggota(data); });
  }, [uid]);
  const q = cari.trim().toLowerCase();
  const jalan = async (cid) => {
    setBusy(true); setErr('');
    const r = await mulai(cid);
    setBusy(false);
    if (r.gagal) return setErr(r.gagal);
    await bukaRuang(r.url); onSelesai();
  };
  const dariAnggota = async (a) => {
    setBusy(true); setErr('');
    const { data, error } = await supabase.rpc('mulai_chat_pribadi', { lawan: a.id });
    setBusy(false);
    if (error) return setErr('Gagal menghubungi anggota itu.');
    jalan(data);
  };
  const daftar = tab === 'chat'
    ? (chat || []).filter((c) => !q || (c.kind === 'group' ? c.title : c.other_name || '').toLowerCase().includes(q))
    : (anggota || []).filter((a) => !q || a.full_name.toLowerCase().includes(q));
  const memuat = tab === 'chat' ? chat === null : anggota === null;
  return (
    <Layar>
      <View style={{ paddingHorizontal: 16, gap: 10, marginBottom: 8 }}>
        <Kembali label="‹ Batal" onPress={onKembali} />
        <Text style={[u.judul, { fontSize: 22 }]}>Ajak siapa?</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Pressable onPress={() => setTab('chat')} style={[u.tab, tab === 'chat' && u.tabOn]}><Text style={[u.tabT, tab === 'chat' && { color: '#fff' }]}>Dari chat & grup</Text></Pressable>
          <Pressable onPress={() => setTab('anggota')} style={[u.tab, tab === 'anggota' && u.tabOn]}><Text style={[u.tabT, tab === 'anggota' && { color: '#fff' }]}>Anggota</Text></Pressable>
        </View>
        <TextInput value={cari} onChangeText={setCari} placeholder="Cari nama..." placeholderTextColor="#8a7658" style={u.input} />
        {!!err && <Text style={[u.err, u.kotak]}>{err}</Text>}
        {busy && <ActivityIndicator color={C.red} />}
      </View>
      {memuat && !err ? <ActivityIndicator color={C.red} style={{ marginTop: 30 }} /> : (
        <FlatList data={daftar} keyExtractor={(x) => x.id} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 30, gap: 8 }}
          ListEmptyComponent={<Text style={[u.kosong, u.kotak]}>{tab === 'chat' ? 'Belum ada chat. Buat chat dulu di menu Chat, atau pilih tab Anggota.' : 'Tidak ada anggota ditemukan.'}</Text>}
          renderItem={({ item: x }) => {
            const grup = tab === 'chat' && x.kind === 'group';
            const nama = tab === 'chat' ? (grup ? x.title : x.other_name || 'Anggota') : x.full_name;
            const foto = tab === 'chat' ? (grup ? null : x.other_photo) : x.photo_url;
            return (
              <Pressable disabled={busy} onPress={() => tab === 'chat' ? jalan(x.id) : dariAnggota(x)} style={[u.kartu, { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }]} accessibilityLabel={`Ajak ${nama}`}>
                <Avatar url={foto} grup={grup} />
                <Text style={[u.nama, { flex: 1 }]} numberOfLines={1}>{nama}</Text>
                <Text style={{ fontSize: 20 }}>📹</Text>
              </Pressable>
            );
          }} />
      )}
    </Layar>
  );
}

export default function Nongkrong({ uid, onBack }) {
  const [daftar, setDaftar] = useState(null); const [err, setErr] = useState(''); const [pilih, setPilih] = useState(false); const [busy, setBusy] = useState(false); const [refresh, setRefresh] = useState(false);
  const muat = useCallback(async () => {
    const { data, error } = await supabase.from('calls')
      .select('id, room_url, expires_at, created_at, created_by, conversation_id, profiles!calls_created_by_fkey(full_name, photo_url), conversations!calls_conversation_id_fkey(kind, title)')
      .gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false }).limit(30);
    if (error) setErr('Gagal memuat. Tarik layar ke bawah untuk mencoba lagi.'); else { setErr(''); setDaftar(data); }
    setRefresh(false);
  }, []);
  useEffect(() => {
    muat();
    const ch = supabase.channel('nongkrong-daftar').on('postgres_changes', { event: '*', schema: 'public', table: 'calls' }, () => muat()).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [muat]);
  useEffect(() => {
    const h = BackHandler.addEventListener('hardwareBackPress', () => { if (pilih) setPilih(false); else onBack(); return true; });
    return () => h.remove();
  }, [pilih, onBack]);
  const terbuka = async () => {
    setBusy(true);
    const r = await mulai(null);
    setBusy(false);
    if (r.gagal) return Alert.alert('Gagal', r.gagal);
    bukaRuang(r.url);
  };
  const akhiri = (c) => Alert.alert('Akhiri panggilan ini?', 'Panggilan akan hilang dari daftar.', [{ text: 'Batal', style: 'cancel' }, { text: 'Akhiri', style: 'destructive', onPress: async () => {
    const { error } = await supabase.from('calls').delete().eq('id', c.id);
    if (!error) setDaftar((d) => d.filter((x) => x.id !== c.id));
  } }]);
  if (pilih) return <Pilih uid={uid} onKembali={() => setPilih(false)} onSelesai={() => { setPilih(false); muat(); }} />;
  return (
    <Layar>
      <View style={{ paddingHorizontal: 16, gap: 10, marginBottom: 8 }}>
        <Kembali label="‹ Menu" onPress={onBack} />
        <Text style={[u.judul, { fontSize: 24 }]}>Nongkrong Online</Text>
        <Tombol label="📹 Ajak teman / grup" onPress={() => setPilih(true)} />
        <Tombol label="Buka nongkrong untuk semua" onPress={terbuka} busy={busy} style={{ backgroundColor: C.gold }} textStyle={{ color: C.ink }} />
        <Text style={[u.kecil, { backgroundColor: C.card, padding: 8, borderRadius: 8, overflow: 'hidden' }]}>Video call terbuka di browser HP kamu. Izinkan kamera dan mikrofon saat diminta. Panggilan otomatis berakhir setelah 3 jam.</Text>
        {!!err && <Text style={[u.err, u.kotak]}>{err}</Text>}
      </View>
      {daftar === null && !err ? <ActivityIndicator color={C.red} style={{ marginTop: 30 }} /> : (
        <FlatList data={daftar || []} keyExtractor={(c) => c.id} refreshing={refresh} onRefresh={() => { setRefresh(true); muat(); }} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 30, gap: 10 }}
          ListHeaderComponent={<Text style={[u.nama, { backgroundColor: C.card, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 6, overflow: 'hidden', marginBottom: 6 }]}>Sedang nongkrong</Text>}
          ListEmptyComponent={<Text style={[u.kosong, u.kotak]}>Belum ada yang nongkrong. Ajak temanmu sekarang.</Text>}
          renderItem={({ item: c }) => {
            const saya = c.created_by === uid;
            const info = !c.conversation_id ? 'Terbuka untuk semua anggota' : c.conversations?.kind === 'group' ? `Grup ${c.conversations.title}` : saya ? 'Kamu mengajak seseorang' : 'Mengajak kamu';
            return (
              <View style={[u.kartu, { gap: 8 }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Avatar url={c.profiles?.photo_url} />
                  <View style={{ flex: 1 }}><Text style={u.nama}>{saya ? 'Kamu' : c.profiles?.full_name || 'Anggota'}</Text><Text style={u.kecil}>{info} · {waktu(c.created_at)}</Text></View>
                </View>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Tombol label="Gabung" onPress={() => bukaRuang(c.room_url)} style={{ flex: 1 }} />
                  {(saya) && <Tombol label="Akhiri" onPress={() => akhiri(c)} style={{ backgroundColor: C.field }} textStyle={{ color: '#8e0f08' }} />}
                </View>
              </View>
            );
          }} />
      )}
    </Layar>
  );
}
