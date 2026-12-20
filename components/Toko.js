import { useEffect, useState, useCallback } from 'react';
import { View, Text, Image, FlatList, TextInput, Pressable, ActivityIndicator, Alert, BackHandler, ScrollView, KeyboardAvoidingView, Platform, Linking } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { decode } from 'base64-arraybuffer';
import { supabase } from '../lib/supabase';
import { kecilkan } from '../lib/gambar';
import { C, Layar, Tombol, Kembali, rupiah, waktu, u } from './ui';

const WA_ADMIN = '6281387951923';
const STATUS = { baru: 'BARU', diproses: 'DIPROSES', selesai: 'SELESAI', batal: 'BATAL' };

function Tambah({ uid, kindAwal, onBatal, onSelesai }) {
  const [kind, setKind] = useState(kindAwal); const [nama, setNama] = useState(''); const [desk, setDesk] = useState(''); const [harga, setHarga] = useState('');
  const [foto, setFoto] = useState(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const pilih = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (!r.canceled && r.assets?.[0]?.uri) setFoto(await kecilkan(r.assets[0].uri, 1080, 0.7));
  };
  const simpan = async () => {
    const h = parseInt(harga.replace(/\D/g, ''), 10);
    if (!nama.trim()) return setErr('Isi nama dulu.');
    if (!Number.isFinite(h) || h < 0) return setErr('Isi harga dengan angka.');
    setBusy(true); setErr('');
    try {
      let image_url = null;
      if (foto) {
        const path = `${uid}/produk-${Date.now()}.jpg`;
        const up = await supabase.storage.from('post-images').upload(path, decode(foto.base64), { contentType: 'image/jpeg' });
        if (up.error) throw up.error;
        image_url = supabase.storage.from('post-images').getPublicUrl(path).data.publicUrl;
      }
      const { error } = await supabase.from('products').insert({ kind, name: nama.trim(), description: desk.trim() || null, price_idr: h, image_url });
      if (error) throw error;
      onSelesai(kind);
    } catch (e) { setErr('Gagal menyimpan. Periksa koneksi lalu coba lagi.'); }
    setBusy(false);
  };
  return (
    <Layar>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 40 }}>
          <Kembali label="‹ Batal" onPress={onBatal} />
          <Text style={u.judul}>Tambah produk</Text>
          <View style={[u.kartu, { gap: 8 }]}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable onPress={() => setKind('barang')} style={[u.tab, kind === 'barang' && u.tabOn]}><Text style={[u.tabT, kind === 'barang' && { color: '#fff' }]}>Barang</Text></Pressable>
              <Pressable onPress={() => setKind('jasa')} style={[u.tab, kind === 'jasa' && u.tabOn]}><Text style={[u.tabT, kind === 'jasa' && { color: '#fff' }]}>Jasa</Text></Pressable>
            </View>
            <Text style={u.label}>Nama</Text><TextInput value={nama} onChangeText={setNama} maxLength={100} style={u.input} />
            <Text style={u.label}>Keterangan (boleh kosong)</Text><TextInput value={desk} onChangeText={setDesk} multiline maxLength={1000} style={[u.input, { minHeight: 80, textAlignVertical: 'top' }]} />
            <Text style={u.label}>Harga (Rp)</Text><TextInput value={harga} onChangeText={setHarga} keyboardType="number-pad" style={u.input} placeholder="100000" placeholderTextColor="#8a7658" />
            {foto && <Image source={{ uri: foto.uri }} style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: 8, borderWidth: 2, borderColor: C.ink }} />}
            <Tombol label={foto ? 'Ganti foto' : '+ Foto produk'} onPress={pilih} style={{ backgroundColor: C.gold }} textStyle={{ color: C.ink }} />
            {!!err && <Text style={u.err}>{err}</Text>}
            <Tombol label="Simpan" onPress={simpan} busy={busy} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Layar>
  );
}

function Pesanan({ onKembali }) {
  const [data, setData] = useState(null); const [err, setErr] = useState('');
  const muat = useCallback(async () => {
    const { data: o, error } = await supabase.from('orders').select('id, status, total_idr, note, created_at, items, user_id, profiles!orders_user_id_fkey(full_name)').order('created_at', { ascending: false }).limit(100);
    if (error) return setErr('Gagal memuat pesanan.');
    const ids = [...new Set(o.map((x) => x.user_id))];
    let tel = {};
    if (ids.length) { const { data: p } = await supabase.from('member_private').select('user_id, phone').in('user_id', ids); (p || []).forEach((x) => { tel[x.user_id] = x.phone; }); }
    setErr(''); setData(o.map((x) => ({ ...x, phone: tel[x.user_id] })));
  }, []);
  useEffect(() => {
    muat();
    const ch = supabase.channel('pesanan-admin').on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => muat()).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [muat]);
  const ubah = async (o, status) => {
    setData((d) => d.map((x) => x.id === o.id ? { ...x, status } : x));
    const { error } = await supabase.from('orders').update({ status }).eq('id', o.id);
    if (error) muat();
  };
  const hubungi = (o) => {
    const nomor = '62' + (o.phone || '').replace(/^0/, '');
    const nama = o.items?.[0]?.name || 'pesananmu';
    Linking.openURL(`https://wa.me/${nomor}?text=${encodeURIComponent(`Halo ${o.profiles?.full_name || ''}, soal pesanan "${nama}" di Official Store BRIYAX.`)}`).catch(() => Alert.alert('WhatsApp tidak bisa dibuka'));
  };
  return (
    <Layar>
      <View style={{ paddingHorizontal: 16, gap: 10, marginBottom: 8 }}>
        <Kembali label="‹ Toko" onPress={onKembali} />
        <Text style={u.judul}>Pesanan masuk</Text>
        {!!err && <Text style={[u.err, u.kotak]}>{err}</Text>}
      </View>
      {data === null && !err ? <ActivityIndicator color={C.red} style={{ marginTop: 30 }} /> : (
        <FlatList data={data || []} keyExtractor={(o) => o.id} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 30, gap: 12 }}
          ListEmptyComponent={<Text style={[u.kosong, u.kotak]}>Belum ada pesanan.</Text>}
          renderItem={({ item: o }) => (
            <View style={u.kartu}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <View style={[u.lencana, { backgroundColor: o.status === 'baru' ? C.red : o.status === 'selesai' ? '#5aa05a' : C.gold }]}><Text style={{ fontFamily: 'monospace', fontWeight: '700', fontSize: 12, color: o.status === 'baru' || o.status === 'selesai' ? '#fff' : C.ink }}>{STATUS[o.status]}</Text></View>
                <Text style={u.kecil}>{waktu(o.created_at)}</Text>
              </View>
              <Text style={[u.nama, { marginTop: 6 }]}>{o.items?.[0]?.name} {o.items?.[0]?.kind ? `(${o.items[0].kind})` : ''}</Text>
              <Text style={u.isi}>{rupiah(o.total_idr)}</Text>
              <Text style={[u.isi, { marginTop: 6 }]}>Pembeli: {o.profiles?.full_name || 'Anggota'}{o.phone ? ` · ${o.phone}` : ''}</Text>
              {!!o.note && <Text style={u.isi}>Catatan: {o.note}</Text>}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                {!!o.phone && <Tombol label="WhatsApp" onPress={() => hubungi(o)} style={{ backgroundColor: '#25a244' }} />}
                {o.status === 'baru' && <Tombol label="Proses" onPress={() => ubah(o, 'diproses')} style={{ backgroundColor: C.gold }} textStyle={{ color: C.ink }} />}
                {(o.status === 'baru' || o.status === 'diproses') && <Tombol label="Selesai" onPress={() => ubah(o, 'selesai')} />}
                {(o.status === 'baru' || o.status === 'diproses') && <Tombol label="Batal" onPress={() => ubah(o, 'batal')} style={{ backgroundColor: C.field }} textStyle={{ color: C.ink }} />}
              </View>
            </View>
          )} />
      )}
    </Layar>
  );
}

export default function Toko({ uid, isAdmin, onBack }) {
  const [view, setView] = useState('daftar'); const [tab, setTab] = useState('barang');
  const [data, setData] = useState(null); const [err, setErr] = useState(''); const [refresh, setRefresh] = useState(false); const [baru, setBaru] = useState(0); const [busy, setBusy] = useState(null);
  const muat = useCallback(async () => {
    const { data: d, error } = await supabase.from('products').select('id, name, description, price_idr, image_url, kind').eq('active', true).eq('kind', tab).order('created_at', { ascending: false }).limit(100);
    if (error) setErr('Gagal memuat. Tarik layar ke bawah untuk mencoba lagi.'); else { setErr(''); setData(d); }
    setRefresh(false);
  }, [tab]);
  useEffect(() => { setData(null); muat(); }, [muat]);
  useEffect(() => {
    if (!isAdmin || view !== 'daftar') return;
    const hitung = () => supabase.from('orders').select('id', { count: 'exact', head: true }).eq('status', 'baru').then(({ count }) => setBaru(count || 0));
    hitung();
    const ch = supabase.channel('hitung-pesanan').on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, hitung).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [isAdmin, view]);
  useEffect(() => {
    const h = BackHandler.addEventListener('hardwareBackPress', () => { if (view !== 'daftar') setView('daftar'); else onBack(); return true; });
    return () => h.remove();
  }, [view, onBack]);

  const beli = (p) => Alert.alert('Beli sekarang?', `${p.name}\n${rupiah(p.price_idr)}\n\nPesananmu akan diteruskan ke admin, dan admin akan menghubungimu lewat WhatsApp.`, [
    { text: 'Batal', style: 'cancel' },
    { text: 'Ya, beli', onPress: async () => {
      setBusy(p.id);
      const { error } = await supabase.rpc('beli_sekarang', { pid: p.id });
      setBusy(null);
      if (error) Alert.alert('Gagal', 'Pesanan belum terkirim. Periksa koneksi lalu coba lagi.');
      else Alert.alert('Pesanan terkirim', 'Admin sudah menerima pesananmu dan akan menghubungimu lewat WhatsApp. Kamu juga bisa langsung chat admin sekarang.', [
        { text: 'Nanti saja', style: 'cancel' },
        { text: 'Chat admin', onPress: () => Linking.openURL(`https://wa.me/${WA_ADMIN}?text=${encodeURIComponent(`Halo admin BRIYAX, saya baru memesan "${p.name}" (${rupiah(p.price_idr)}) di Official Store.`)}`).catch(() => Alert.alert('WhatsApp tidak bisa dibuka')) },
      ]);
    } },
  ]);
  const hapus = (p) => Alert.alert('Hapus produk ini?', p.name, [{ text: 'Batal', style: 'cancel' }, { text: 'Hapus', style: 'destructive', onPress: async () => {
    const { error } = await supabase.from('products').delete().eq('id', p.id);
    if (error) Alert.alert('Gagal menghapus'); else setData((d) => d.filter((x) => x.id !== p.id));
  } }]);

  if (view === 'tambah') return <Tambah uid={uid} kindAwal={tab} onBatal={() => setView('daftar')} onSelesai={(k) => { setTab(k); setView('daftar'); muat(); }} />;
  if (view === 'pesanan') return <Pesanan onKembali={() => setView('daftar')} />;
  return (
    <Layar>
      <View style={{ paddingHorizontal: 16, gap: 10, marginBottom: 8 }}>
        <Kembali label="‹ Menu" onPress={onBack} />
        <Text style={u.judul}>Official Store</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Pressable onPress={() => setTab('barang')} style={[u.tab, tab === 'barang' && u.tabOn]}><Text style={[u.tabT, tab === 'barang' && { color: '#fff' }]}>BARANG</Text></Pressable>
          <Pressable onPress={() => setTab('jasa')} style={[u.tab, tab === 'jasa' && u.tabOn]}><Text style={[u.tabT, tab === 'jasa' && { color: '#fff' }]}>JASA</Text></Pressable>
        </View>
        {isAdmin && (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Tombol label="+ Tambah" onPress={() => setView('tambah')} style={{ flex: 1 }} />
            <Tombol label={`Pesanan${baru ? ` (${baru} baru)` : ''}`} onPress={() => setView('pesanan')} style={{ flex: 1, backgroundColor: C.gold }} textStyle={{ color: C.ink }} />
          </View>
        )}
        {!!err && <Text style={[u.err, u.kotak]}>{err}</Text>}
      </View>
      {data === null && !err ? <ActivityIndicator color={C.red} style={{ marginTop: 30 }} /> : (
        <FlatList data={data || []} keyExtractor={(p) => p.id} refreshing={refresh} onRefresh={() => { setRefresh(true); muat(); }}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 30, gap: 12 }}
          ListEmptyComponent={<Text style={[u.kosong, u.kotak]}>{tab === 'barang' ? 'Belum ada barang di toko.' : 'Belum ada jasa di toko.'}</Text>}
          renderItem={({ item: p }) => (
            <View style={u.kartu}>
              {!!p.image_url && <Image source={{ uri: p.image_url }} style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: 8, borderWidth: 2, borderColor: C.ink, backgroundColor: C.field, marginBottom: 8 }} />}
              <Text style={[u.nama, { fontSize: 18 }]}>{p.name}</Text>
              {!!p.description && <Text style={[u.isi, { marginTop: 4 }]}>{p.description}</Text>}
              <Text style={[u.nama, { color: C.red, fontSize: 20, marginTop: 6 }]}>{rupiah(p.price_idr)}</Text>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                <Tombol label="Beli sekarang" onPress={() => beli(p)} busy={busy === p.id} style={{ flex: 1 }} />
                {isAdmin && <Tombol label="Hapus" onPress={() => hapus(p)} style={{ backgroundColor: C.field }} textStyle={{ color: '#8e0f08' }} />}
              </View>
            </View>
          )} />
      )}
    </Layar>
  );
}
