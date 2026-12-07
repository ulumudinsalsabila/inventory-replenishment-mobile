import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { useAuth } from '../auth/auth-provider';
import { ApiError } from '../lib/api';
import { requestStatusLabel, requestSummary, type AttendanceRequest } from '../lib/hr';
import { useOnRefocus } from '../lib/use-refocus';

/** `mine`: the employee's own requests with "Ajukan" and cancel. `approvals`: an admin's pending inbox with approve/reject. */
export function RequestList({ mode }: { mode: 'mine' | 'approvals' }) {
  const { authorizedRequest } = useAuth();
  const [rows, setRows] = useState<AttendanceRequest[] | null>(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  useOnRefocus(() => setReloadKey((value) => value + 1));

  useEffect(() => {
    let active = true;
    void authorizedRequest<AttendanceRequest[]>(mode === 'mine' ? 'hr/requests?mine=true&limit=50' : 'hr/requests?status=PENDING')
      .then((result) => { if (active) { setRows(result); setError(''); } })
      .catch((cause: unknown) => { if (active) setError(cause instanceof ApiError ? cause.message : 'Pengajuan belum dapat dimuat.'); })
      .finally(() => { if (active) setRefreshing(false); });
    return () => { active = false; };
  }, [authorizedRequest, mode, reloadKey]);

  const act = async (id: string, action: 'cancel' | 'approve' | 'reject') => {
    setBusy(id);
    setError('');
    try {
      await authorizedRequest(`hr/requests/${id}/${action}`, { method: 'POST', body: JSON.stringify(action === 'cancel' ? {} : { note: notes[id]?.trim() || undefined }) });
      setReloadKey((value) => value + 1);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Pengajuan gagal diproses.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.page} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); setReloadKey((value) => value + 1); }} tintColor="#07956f" />}>
      {mode === 'mine' ? <Pressable accessibilityRole="button" onPress={() => router.push('/(app)/hr-request-form')} style={styles.primary}><Plus size={18} color="#fff" /><Text style={styles.primaryText}>Ajukan izin / sakit / cuti</Text></Pressable> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {!rows && !error ? <ActivityIndicator color="#07956f" style={styles.loader} /> : null}
      {rows?.length === 0 ? <Text style={styles.empty}>{mode === 'mine' ? 'Belum ada pengajuan.' : 'Tidak ada pengajuan yang menunggu.'}</Text> : null}
      {(rows ?? []).map((request) => {
        const status = requestStatusLabel[request.status];
        return (
          <View key={request.id} style={styles.card}>
            <View style={styles.header}>
              <Text style={styles.name}>{mode === 'approvals' ? `${request.user.name} · ${request.typeLabel}` : request.typeLabel}</Text>
              <Text style={[styles.badge, { color: status.color, backgroundColor: status.background }]}>{status.label}</Text>
            </View>
            <Text style={styles.summary}>{requestSummary(request)}</Text>
            <Text style={styles.reason}>&quot;{request.reason}&quot;</Text>
            {request.attachmentUrl ? <Image source={{ uri: request.attachmentUrl }} style={styles.attachment} accessibilityLabel="Lampiran" /> : null}
            {request.decisionNote ? <Text style={styles.meta}>Catatan admin: {request.decisionNote}</Text> : null}
            {mode === 'mine' && request.status === 'PENDING' ? (
              <Pressable accessibilityRole="button" disabled={busy === request.id} onPress={() => void act(request.id, 'cancel')} style={styles.secondary}><Text style={styles.secondaryText}>Batalkan pengajuan</Text></Pressable>
            ) : null}
            {mode === 'approvals' ? (
              <View style={styles.decide}>
                <TextInput value={notes[request.id] ?? ''} onChangeText={(value) => setNotes((current) => ({ ...current, [request.id]: value }))} placeholder="Catatan (opsional)" placeholderTextColor="#9aa8b5" maxLength={300} style={styles.note} />
                <View style={styles.actions}>
                  <Pressable accessibilityRole="button" disabled={busy === request.id} onPress={() => void act(request.id, 'reject')} style={[styles.secondary, styles.flex]}><Text style={[styles.secondaryText, styles.danger]}>Tolak</Text></Pressable>
                  <Pressable accessibilityRole="button" disabled={busy === request.id} onPress={() => void act(request.id, 'approve')} style={[styles.approve, styles.flex]}>{busy === request.id ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>Setujui</Text>}</Pressable>
                </View>
              </View>
            ) : null}
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f5f8f7' }, page: { padding: 14, gap: 10, paddingBottom: 28 }, loader: { marginTop: 30 },
  error: { padding: 11, borderRadius: 12, backgroundColor: '#fff5f4', color: '#a83a32', fontSize: 12 }, empty: { marginTop: 30, color: '#7a899b', textAlign: 'center' },
  card: { gap: 5, padding: 13, borderWidth: 1, borderColor: '#e6ece9', borderRadius: 14, backgroundColor: '#fff' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 }, name: { flex: 1, color: '#172338', fontSize: 14, fontWeight: '900' },
  badge: { overflow: 'hidden', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, fontSize: 10, fontWeight: '900' },
  summary: { color: '#26374e', fontSize: 12, fontWeight: '700' }, reason: { color: '#52657d', fontSize: 12 }, meta: { color: '#6b7d90', fontSize: 11 },
  attachment: { width: 110, height: 110, marginTop: 4, borderRadius: 12, backgroundColor: '#e9eef1' },
  decide: { gap: 8, marginTop: 6 }, note: { minHeight: 42, paddingHorizontal: 12, borderWidth: 1, borderColor: '#dfe7e3', borderRadius: 11, color: '#172338' },
  actions: { flexDirection: 'row', gap: 8 }, flex: { flex: 1 },
  primary: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 13, backgroundColor: '#07956f' }, primaryText: { color: '#fff', fontSize: 14, fontWeight: '900' },
  approve: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 11, backgroundColor: '#07956f' },
  secondary: { minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 4, paddingHorizontal: 12, borderWidth: 1, borderColor: '#dfe7e3', borderRadius: 11, backgroundColor: '#fff' },
  secondaryText: { color: '#52657d', fontSize: 13, fontWeight: '800' }, danger: { color: '#c2352b' },
});
