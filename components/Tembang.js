import { useEffect, useState, useCallback } from 'react';
import { View, Text, FlatList, TextInput, Pressable, ActivityIndicator, Alert, BackHandler, Linking, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { supabase } from '../lib/supabase';
import { C, FONT, Layar, Tombol, Kembali, u } from './ui';

function Tambah({ asal, onBatal, onSelesai }) {
  const [origin, setOrigin] = useState(asal); const [judul, setJudul] = useState(''); const [artis, setArtis] = useState('');
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const simpan = async () => {
    if (!judul.trim() || !artis.trim()) return setErr('Isi judul dan nama penyanyi.');
    setBusy(true); setErr('');
    const { data: akhir } = await supabase.from('songs').select('position').eq('origin', origin).order('position', { ascending: false }).limit(1);
    const pos = (akhir?.[0]?.position || 0) + 1;
    const { error } = await supabase.from('songs').insert({ origin, title: judul.trim(), artist: artis.trim(), position: pos });
    setBusy(false);
    if (error) return setErr('Gagal menyimpan. Coba lagi.');
    onSelesai(origin);
  };
  return (
    <Layar>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, gap: 10 }}>
          <Kembali label="‹ Batal" onPress={onBatal} />
          <Text style={u.judul}>Tambah lagu</Text>
          <View style={[u.kartu, { gap: 8 }]}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable onPress={() => setOrigin('indonesia')} style={[u.tab, origin === 'indonesia' && u.tabOn]}><Text style={[u.tabT, origin === 'indonesia' && { color: '#fff' }]}>Indonesia</Text></Pressable>
              <Pressable onPress={() => setOrigin('internasional')} style={[u.tab, origin === 'internasional' && u.tabOn]}><Text style={[u.tabT, origin === 'internasional' && { color: '#fff' }]}>Internasional</Text></Pressable>
            </View>
            <Text style={u.label}>Judul lagu</Text><TextInput value={judul} onChangeText={setJudul} maxLength={150} style={u.input} />
            <Text style={u.label}>Penyanyi / band</Text><TextInput value={artis} onChangeText={setArtis} maxLength={150} style={u.input} />
            {!!err && <Text style={u.err}>{err}</Text>}
            <Tombol label="Simpan" onPress={simpan} busy={busy} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Layar>
  );
}

export default function Tembang({ isAdmin, onBack }) {
  const [tab, setTab] = useState('indonesia'); const [data, setData] = useState(null); const [err, setErr] = useState('');
  const [cari, setCari] = useState(''); const [nambah, setNambah] = useState(false); const [refresh, setRefresh] = useState(false);
  const muat = useCallback(async () => {
    const { data: d, error } = await supabase.from('songs').select('id, title, artist, position').eq('origin', tab).order('position', { ascending: true }).limit(300);
    if (error) setErr('Gagal memuat. Tarik layar ke bawah untuk mencoba lagi.'); else { setErr(''); setData(d); }
    setRefresh(false);
  }, [tab]);
  useEffect(() => { setData(null); muat(); }, [muat]);
  useEffect(() => {
    const h = BackHandler.addEventListener('hardwareBackPress', () => { if (nambah) setNambah(false); else onBack(); return true; });
    return () => h.remove();
  }, [nambah, onBack]);
  const putar = (l) => Linking.openURL(`https://www.youtube.com/results?search_query=${encodeURIComponent(`${l.artist} ${l.title}`)}`).catch(() => Alert.alert('YouTube tidak bisa dibuka'));
  const hapus = (l) => Alert.alert('Hapus lagu ini?', `${l.title} - ${l.artist}`, [{ text: 'Batal', style: 'cancel' }, { text: 'Hapus', style: 'destructive', onPress: async () => {
    const { error } = await supabase.from('songs').delete().eq('id', l.id);
    if (!error) setData((d) => d.filter((x) => x.id !== l.id));
  } }]);
  if (nambah) return <Tambah asal={tab} onBatal={() => setNambah(false)} onSelesai={(o) => { setNambah(false); if (o !== tab) setTab(o); else muat(); }} />;
  const q = cari.trim().toLowerCase();
  const tampil = (data || []).filter((l) => !q || l.title.toLowerCase().includes(q) || l.artist.toLowerCase().includes(q));
  return (
    <Layar>
      <View style={{ paddingHorizontal: 16, gap: 10, marginBottom: 8 }}>
        <Kembali label="‹ Menu" onPress={onBack} />
        <Text style={[u.judul, { fontSize: 24 }]}>Tembang Kenangan</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Pressable onPress={() => setTab('indonesia')} style={[u.tab, tab === 'indonesia' && u.tabOn]}><Text style={[u.tabT, tab === 'indonesia' && { color: '#fff' }]}>Indonesia</Text></Pressable>
          <Pressable onPress={() => setTab('internasional')} style={[u.tab, tab === 'internasional' && u.tabOn]}><Text style={[u.tabT, tab === 'internasional' && { color: '#fff' }]}>Internasional</Text></Pressable>
        </View>
        <TextInput value={cari} onChangeText={setCari} placeholder="Cari judul atau penyanyi..." placeholderTextColor="#8a7658" style={u.input} />
        {isAdmin && <Tombol label="+ Tambah lagu" onPress={() => setNambah(true)} style={{ backgroundColor: C.gold }} textStyle={{ color: C.ink }} />}
        {!!err && <Text style={[u.err, u.kotak]}>{err}</Text>}
      </View>
      {data === null && !err ? <ActivityIndicator color={C.red} style={{ marginTop: 30 }} /> : (
        <FlatList data={tampil} keyExtractor={(l) => l.id} refreshing={refresh} onRefresh={() => { setRefresh(true); muat(); }} keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 30, gap: 8 }}
          ListEmptyComponent={<Text style={[u.kosong, u.kotak]}>{q ? 'Lagu tidak ditemukan.' : 'Belum ada lagu.'}</Text>}
          renderItem={({ item: l }) => (
            <View style={[u.kartu, { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 }]}>
              <Text style={[u.nama, { width: 30, color: C.red }]}>{l.position}</Text>
              <View style={{ flex: 1 }}><Text style={u.nama} numberOfLines={2}>{l.title}</Text><Text style={u.kecil} numberOfLines={1}>{l.artist}</Text></View>
              {isAdmin && <Pressable onPress={() => hapus(l)} hitSlop={8}><Text style={[u.err, { fontSize: 12 }]}>Hapus</Text></Pressable>}
              <Pressable onPress={() => putar(l)} accessibilityLabel={`Putar ${l.title}`} style={{ backgroundColor: C.red, borderWidth: 2, borderColor: C.ink, borderRadius: 8, paddingVertical: 8, paddingHorizontal: 12 }}>
                <Text style={{ fontFamily: FONT, color: '#fff', fontWeight: '700' }}>▶ PLAY</Text>
              </Pressable>
            </View>
          )} />
      )}
    </Layar>
  );
}
