import { useEffect, useState, useCallback } from 'react';
import { View, Text, FlatList, TextInput, Pressable, ActivityIndicator, Alert, BackHandler, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import { supabase } from '../lib/supabase';
import { C, Layar, Tombol, Kembali, waktu, u } from './ui';

function bacaTanggal(t) {
  const m = t.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2})[:.](\d{2}))?$/);
  if (!m) return null;
  const [d, mo, y, h, mi] = [+m[1], +m[2], +m[3], +(m[4] || 0), +(m[5] || 0)];
  const dt = new Date(y, mo - 1, d, h, mi);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d || h > 23 || mi > 59) return null;
  return dt;
}
const tampilTanggal = (t) => new Date(t).toLocaleString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });

function Tulis({ onSelesai, onBatal }) {
  const [kind, setKind] = useState('event'); const [judul, setJudul] = useState(''); const [isi, setIsi] = useState('');
  const [tgl, setTgl] = useState(''); const [lokasi, setLokasi] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const kirim = async () => {
    if (!judul.trim()) return setErr('Isi judulnya dulu.');
    let event_date = null;
    if (kind === 'event' && tgl.trim()) {
      const d = bacaTanggal(tgl);
      if (!d) return setErr('Format tanggal belum benar. Contoh: 27/01/2027 19:00');
      event_date = d.toISOString();
    }
    setBusy(true); setErr('');
    const { error } = await supabase.from('events').insert({ kind, title: judul.trim(), body: isi.trim() || null, event_date, location: kind === 'event' ? lokasi.trim() || null : null });
    setBusy(false);
    if (error) return setErr('Gagal mengirim. Periksa koneksi lalu coba lagi.');
    onSelesai();
  };
  return (
    <Layar>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 40 }}>
          <Kembali label="‹ Batal" onPress={onBatal} />
          <Text style={u.judul}>Info baru</Text>
          <View style={[u.kartu, { gap: 8 }]}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable onPress={() => setKind('event')} style={[u.tab, kind === 'event' && u.tabOn]}><Text style={[u.tabT, kind === 'event' && { color: '#fff' }]}>Event</Text></Pressable>
              <Pressable onPress={() => setKind('pengumuman')} style={[u.tab, kind === 'pengumuman' && u.tabOn]}><Text style={[u.tabT, kind === 'pengumuman' && { color: '#fff' }]}>Pengumuman</Text></Pressable>
            </View>
            <Text style={u.label}>Judul</Text>
            <TextInput value={judul} onChangeText={setJudul} maxLength={120} style={u.input} placeholder={kind === 'event' ? 'Contoh: Reuni Akbar BRIYAX' : 'Contoh: Telah ditemukan dompet...'} placeholderTextColor="#8a7658" />
            {kind === 'event' && (<>
              <Text style={u.label}>Tanggal dan jam (boleh kosong)</Text>
              <TextInput value={tgl} onChangeText={setTgl} style={u.input} placeholder="27/01/2027 19:00" placeholderTextColor="#8a7658" keyboardType="numbers-and-punctuation" />
              <Text style={u.label}>Lokasi (boleh kosong)</Text>
              <TextInput value={lokasi} onChangeText={setLokasi} maxLength={200} style={u.input} placeholder="Tempat acara" placeholderTextColor="#8a7658" />
            </>)}
            <Text style={u.label}>Keterangan (boleh kosong)</Text>
            <TextInput value={isi} onChangeText={setIsi} maxLength={3000} multiline style={[u.input, { minHeight: 100, textAlignVertical: 'top' }]} placeholderTextColor="#8a7658" />
            {!!err && <Text style={u.err}>{err}</Text>}
            <Tombol label="Kirim" onPress={kirim} busy={busy} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Layar>
  );
}

export default function Event({ uid, isAdmin, onBack }) {
  const [daftar, setDaftar] = useState(null); const [err, setErr] = useState(''); const [tab, setTab] = useState('semua'); const [nulis, setNulis] = useState(false); const [refresh, setRefresh] = useState(false);
  const muat = useCallback(async () => {
    const { data, error } = await supabase.from('events').select('id, kind, title, body, event_date, location, created_at, author_id, profiles!events_author_id_fkey(full_name)').order('created_at', { ascending: false }).limit(60);
    if (error) setErr('Gagal memuat. Tarik layar ke bawah untuk mencoba lagi.'); else { setErr(''); setDaftar(data); }
    setRefresh(false);
  }, []);
  useEffect(() => { muat(); }, [muat]);
  useEffect(() => {
    const h = BackHandler.addEventListener('hardwareBackPress', () => { if (nulis) setNulis(false); else onBack(); return true; });
    return () => h.remove();
  }, [nulis, onBack]);
  const hapus = (e) => Alert.alert('Hapus info ini?', '', [{ text: 'Batal', style: 'cancel' }, { text: 'Hapus', style: 'destructive', onPress: async () => {
    const { error } = await supabase.from('events').delete().eq('id', e.id);
    if (!error) setDaftar((d) => d.filter((x) => x.id !== e.id));
  } }]);
  if (nulis) return <Tulis onBatal={() => setNulis(false)} onSelesai={() => { setNulis(false); muat(); }} />;
  const tampil = (daftar || []).filter((e) => tab === 'semua' || e.kind === tab);
  return (
    <Layar>
      <View style={{ paddingHorizontal: 16, gap: 10, marginBottom: 8 }}>
        <Kembali label="‹ Menu" onPress={onBack} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={[u.judul, { fontSize: 22 }]}>Event & Pengumuman</Text>
        </View>
        <Tombol label="+ Tambah info" onPress={() => setNulis(true)} />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {[['semua', 'Semua'], ['event', 'Event'], ['pengumuman', 'Pengumuman']].map(([k, l]) => (
            <Pressable key={k} onPress={() => setTab(k)} style={[u.tab, tab === k && u.tabOn]}><Text style={[u.tabT, tab === k && { color: '#fff' }]}>{l}</Text></Pressable>
          ))}
        </View>
        {!!err && <Text style={[u.err, u.kotak]}>{err}</Text>}
      </View>
      {daftar === null && !err ? <ActivityIndicator color={C.red} style={{ marginTop: 30 }} /> : (
        <FlatList data={tampil} keyExtractor={(e) => e.id} refreshing={refresh} onRefresh={() => { setRefresh(true); muat(); }}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 30, gap: 12 }}
          ListEmptyComponent={<Text style={[u.kosong, u.kotak]}>Belum ada info. Tekan "+ Tambah info" untuk membagikan event atau pengumuman.</Text>}
          renderItem={({ item: e }) => (
            <View style={u.kartu}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <View style={[u.lencana, { backgroundColor: e.kind === 'event' ? C.red : C.gold }]}><Text style={{ fontFamily: 'monospace', fontWeight: '700', fontSize: 12, color: e.kind === 'event' ? '#fff' : C.ink }}>{e.kind === 'event' ? 'EVENT' : 'PENGUMUMAN'}</Text></View>
                {(e.author_id === uid || isAdmin) && <Pressable onPress={() => hapus(e)} hitSlop={10}><Text style={[u.err, { textDecorationLine: 'underline' }]}>Hapus</Text></Pressable>}
              </View>
              <Text style={[u.nama, { fontSize: 20, marginTop: 8 }]}>{e.title}</Text>
              {!!e.event_date && <Text style={[u.isi, { marginTop: 4, fontWeight: '700' }]}>📅 {tampilTanggal(e.event_date)}</Text>}
              {!!e.location && <Text style={[u.isi, { fontWeight: '700' }]}>📍 {e.location}</Text>}
              {!!e.body && <Text style={[u.isi, { marginTop: 8 }]}>{e.body}</Text>}
              <Text style={[u.kecil, { marginTop: 8 }]}>Oleh {e.profiles?.full_name || 'Anggota'} · {waktu(e.created_at)}</Text>
            </View>
          )} />
      )}
    </Layar>
  );
}
