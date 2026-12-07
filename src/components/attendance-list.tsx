import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../auth/auth-provider';
import { ApiError } from '../lib/api';
import { jakartaDate } from '../lib/date-range';
import { router } from 'expo-router';
import { addDays, attendanceStatusLabel, clockText, dayText, leaveLabel, minutesText, type AttendanceRow, type AttendanceStatus, type RequestType } from '../lib/hr';
import { useOnRefocus } from '../lib/use-refocus';

const SUMMARY: AttendanceStatus[] = ['PRESENT', 'LATE', 'ABSENT', 'LEAVE', 'NOT_CLOCKED_IN', 'WORKING', 'NEEDS_CORRECTION', 'UNSCHEDULED'];

/**
 * Attendance list. `scope="me"`: the employee's own last 30 days. `scope="today"`: an admin's view of everyone today,
 * with selfies, grouped by status.
 */
/** What the employee can ask about this day: fix times, record a missed shift, overtime, or a clock-in without a shift. */
function RequestActions({ row }: { row: AttendanceRow }) {
  const label = `${dayText(row.date)} · ${row.shift ? `${row.shift.name} ${row.shift.startTime}–${row.shift.endTime}` : 'tanpa jadwal'}`;
  const open = (type: RequestType) => router.push({ pathname: '/(app)/hr-request-form', params: { type, date: row.date, label, ...(row.attendance ? { attendanceId: row.attendance.id } : row.shift ? { assignmentId: row.shift.id } : {}) } });
  const actions: { type: RequestType; text: string }[] = [];
  if (row.attendance || (row.shift && (row.status === 'ABSENT' || row.status === 'NOT_CLOCKED_IN'))) actions.push({ type: 'CORRECTION', text: row.attendance ? 'Ajukan koreksi jam' : 'Saya masuk, ajukan dicatat' });
  if (row.attendance && row.attendance.overtimeMinutes > 0 && !row.attendance.overtimeApproved) actions.push({ type: 'OVERTIME', text: 'Ajukan lembur' });
  if (row.attendance && !row.shift && !row.attendance.unscheduledApproved) actions.push({ type: 'UNSCHEDULED', text: 'Ajukan persetujuan absen' });
  if (!actions.length) return null;
  return <View style={styles.actions}>{actions.map((action) => <Pressable key={action.type} accessibilityRole="button" onPress={() => open(action.type)} style={styles.action}><Text style={styles.actionText}>{action.text}</Text></Pressable>)}</View>;
}

export function AttendanceList({ scope }: { scope: 'me' | 'today' }) {
  const { user, authorizedRequest } = useAuth();
  const canRequest = user?.permissions.includes('attendance.request') ?? false;
  const [data, setData] = useState<{ rows: AttendanceRow[]; summary: Record<AttendanceStatus, number> } | null>(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [expanded, setExpanded] = useState<string | null>(null);
  useOnRefocus(() => setReloadKey((value) => value + 1));

  useEffect(() => {
    let active = true;
    const today = jakartaDate();
    const from = scope === 'today' ? today : addDays(today, -30);
    void authorizedRequest<{ rows: AttendanceRow[]; summary: Record<AttendanceStatus, number> }>(`hr/attendance?from=${from}&to=${today}`)
      .then((result) => { if (active) { setData(result); setError(''); } })
      .catch((cause: unknown) => { if (active) setError(cause instanceof ApiError ? cause.message : 'Data absen belum dapat dimuat.'); })
      .finally(() => { if (active) setRefreshing(false); });
    return () => { active = false; };
  }, [authorizedRequest, reloadKey, scope]);

  const rows = scope === 'me' ? [...(data?.rows ?? [])].reverse() : data?.rows ?? [];
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.page} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); setReloadKey((value) => value + 1); }} tintColor="#07956f" />}>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {!data && !error ? <ActivityIndicator color="#07956f" style={styles.loader} /> : null}
      {data ? (
        <View style={styles.summary}>
          {SUMMARY.filter((status) => data.summary[status]).map((status) => (
            <Text key={status} style={[styles.chip, { color: attendanceStatusLabel[status].color, backgroundColor: attendanceStatusLabel[status].background }]}>{attendanceStatusLabel[status].label} {data.summary[status]}</Text>
          ))}
        </View>
      ) : null}
      {data && rows.length === 0 ? <Text style={styles.empty}>{scope === 'today' ? 'Belum ada jadwal atau absen hari ini.' : 'Belum ada riwayat absen.'}</Text> : null}
      {rows.map((row) => {
        const status = attendanceStatusLabel[row.status];
        const open = expanded === row.key;
        return (
          <Pressable key={row.key} accessibilityRole="button" onPress={() => setExpanded(open ? null : row.key)} style={styles.card}>
            <View style={styles.row}>
              <View style={styles.cardMain}>
                <Text style={styles.name}>{scope === 'today' ? row.user.name : dayText(row.date)}</Text>
                <Text style={styles.meta}>{row.shift ? `${row.shift.name} ${row.shift.startTime}–${row.shift.endTime}` : 'Tanpa jadwal'} · {row.branch.name}</Text>
                {row.attendance ? <Text style={styles.time}>Masuk {clockText(row.attendance.clockInAt)}{row.attendance.clockOutAt ? ` · Pulang ${clockText(row.attendance.clockOutAt)}` : ''}</Text> : null}
              </View>
              <Text style={[styles.badge, { color: status.color, backgroundColor: status.background }]}>{row.leaveType ? leaveLabel[row.leaveType] : status.label}</Text>
            </View>
            {open && scope === 'me' && canRequest ? <RequestActions row={row} /> : null}
            {open && row.attendance ? (
              <View style={styles.detail}>
                <View style={styles.photos}>
                  {row.attendance.inSelfieUrl ? <Image source={{ uri: row.attendance.inSelfieUrl }} style={styles.photo} accessibilityLabel="Selfie masuk" /> : null}
                  {row.attendance.outSelfieUrl ? <Image source={{ uri: row.attendance.outSelfieUrl }} style={styles.photo} accessibilityLabel="Selfie pulang" /> : null}
                </View>
                <Text style={styles.meta}>Telat {minutesText(row.attendance.lateMinutes)} · Kerja {minutesText(row.attendance.workedMinutes)}{row.attendance.overtimeMinutes ? ` · Lembur ${minutesText(row.attendance.overtimeMinutes)}${row.attendance.overtimeApproved ? '' : ' (belum disetujui)'}` : ''}</Text>
                {row.attendance.inDistanceMeters !== null ? <Text style={styles.meta}>Jarak dari cabang: {row.attendance.inDistanceMeters} m{row.attendance.outDistanceMeters !== null ? ` / ${row.attendance.outDistanceMeters} m` : ''}</Text> : null}
                {row.attendance.note ? <Text style={styles.meta}>Catatan admin: {row.attendance.note}</Text> : null}
              </View>
            ) : null}
          </Pressable>
        );
      })}
      {scope === 'me' && data ? <Text style={styles.footer}>{canRequest ? 'Ada yang salah? Ketuk harinya lalu ajukan koreksi.' : 'Ada yang salah? Minta admin mengoreksi lewat web (Rekap absensi).'}</Text> : null}
    </ScrollView>
  );
}


const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f5f8f7' }, page: { padding: 14, paddingBottom: 28 }, loader: { marginTop: 30 },
  error: { padding: 11, borderRadius: 12, backgroundColor: '#fff5f4', color: '#a83a32', fontSize: 12 }, empty: { marginTop: 30, color: '#7a899b', textAlign: 'center' },
  summary: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 }, chip: { overflow: 'hidden', paddingHorizontal: 9, paddingVertical: 5, borderRadius: 10, fontSize: 11, fontWeight: '800' },
  card: { marginBottom: 8, padding: 12, borderWidth: 1, borderColor: '#e6ece9', borderRadius: 14, backgroundColor: '#fff' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 }, cardMain: { flex: 1, minWidth: 0 },
  name: { color: '#172338', fontSize: 13, fontWeight: '900', textTransform: 'capitalize' }, meta: { marginTop: 2, color: '#6b7d90', fontSize: 11 }, time: { marginTop: 3, color: '#26374e', fontSize: 12, fontWeight: '700' },
  badge: { overflow: 'hidden', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, fontSize: 10, fontWeight: '900' },
  detail: { marginTop: 10, gap: 4, borderTopWidth: 1, borderTopColor: '#eef2f0', paddingTop: 10 },
  photos: { flexDirection: 'row', gap: 8, marginBottom: 4 }, photo: { width: 96, height: 96, borderRadius: 12, backgroundColor: '#e9eef1' },
  footer: { marginTop: 8, color: '#7a899b', fontSize: 11, textAlign: 'center' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }, action: { minHeight: 38, justifyContent: 'center', paddingHorizontal: 12, borderWidth: 1, borderColor: '#cdebdc', borderRadius: 10, backgroundColor: '#f2fbf7' }, actionText: { color: '#07845f', fontSize: 12, fontWeight: '800' },
});
