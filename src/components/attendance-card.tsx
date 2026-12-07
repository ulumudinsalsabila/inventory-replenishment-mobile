import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Camera, Clock, LogOut } from 'lucide-react-native';
import { useAuth } from '../auth/auth-provider';
import { ApiError } from '../lib/api';
import { attendanceStatusLabel, clockText, hrActive, minutesText, type AttendanceToday } from '../lib/hr';

/** Today's shift and the clock-in/out button. Renders nothing unless the HR add-on is active for the user. */
export function AttendanceCard({ reloadKey }: { reloadKey: number }) {
  const { user, accessToken, authorizedRequest } = useAuth();
  const enabled = hrActive(user) && (user?.permissions.includes('attendance.clock') ?? false);
  const [data, setData] = useState<AttendanceToday | null>(null);
  const [error, setError] = useState('');
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!enabled || !accessToken) return;
    let active = true;
    void authorizedRequest<AttendanceToday>('hr/attendance/me/today')
      .then((result) => { if (active) { setData(result); setError(''); } })
      .catch((cause: unknown) => { if (active) setError(cause instanceof ApiError ? cause.message : 'Jadwal absen belum dapat dimuat.'); });
    return () => { active = false; };
  }, [accessToken, authorizedRequest, enabled, reloadKey]);

  const open = data?.openAttendance;
  useEffect(() => {
    if (!open) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [open]);

  if (!enabled) return null;
  if (!data) {
    return <View style={styles.card}>{error ? <Text style={styles.error}>{error}</Text> : <ActivityIndicator color="#07956f" />}</View>;
  }

  const current = open ? data.shifts.find((shift) => shift.id === open.assignmentId) : data.shifts.find((shift) => shift.id === data.nextShiftId);
  const remaining = data.shifts.filter((shift) => shift.id !== current?.id && !shift.attendance && new Date(shift.endAt).getTime() > now).length;
  const elapsed = open ? Math.max(0, Math.floor((now - new Date(open.clockInAt).getTime()) / 1000)) : 0;
  const timer = `${String(Math.floor(elapsed / 3600)).padStart(2, '0')}:${String(Math.floor((elapsed % 3600) / 60)).padStart(2, '0')}:${String(elapsed % 60).padStart(2, '0')}`;
  const later = !open && !current ? data.shifts.find((shift) => !shift.attendance && new Date(shift.startAt).getTime() > now) : undefined;

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.icon}><Clock size={18} color="#07956f" /></View>
        <View style={styles.headerText}>
          <Text style={styles.label}>Absensi</Text>
          <Text numberOfLines={1} style={styles.title}>{current ? `${current.name} · ${current.branch.name}` : open ? 'Masuk tanpa jadwal' : later ? `Berikutnya: ${later.name}` : 'Tidak ada jadwal sekarang'}</Text>
          {current ? <Text style={styles.detail}>{current.startTime} – {current.endTime}</Text> : later ? <Text style={styles.detail}>{later.startTime} – {later.endTime} · {later.branch.name}</Text> : null}
        </View>
      </View>

      {open ? (
        <>
          <Text style={styles.status}>Masuk {clockText(open.clockInAt)} · {open.lateMinutes ? `Telat ${minutesText(open.lateMinutes)}` : 'Tepat waktu'}</Text>
          <Text style={styles.timer}>{timer}</Text>
          {open.status === 'NEEDS_CORRECTION' ? <Text style={styles.warning}>{attendanceStatusLabel.NEEDS_CORRECTION.label}: sudah lewat jam pulang. Clock out lalu minta admin koreksi bila perlu.</Text> : null}
        </>
      ) : null}
      {remaining > 0 ? <Text style={styles.detail}>{remaining} shift lagi hari ini</Text> : null}

      {open ? (
        <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/(app)/attendance-clock', params: { mode: 'out' } })} style={({ pressed }) => [styles.button, styles.outButton, pressed && styles.pressed]}>
          <LogOut size={18} color="#fff" /><Text style={styles.buttonText}>CLOCK OUT</Text>
        </Pressable>
      ) : data.canClockIn ? (
        <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/(app)/attendance-clock', params: { mode: 'in' } })} style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
          <Camera size={18} color="#fff" /><Text style={styles.buttonText}>CLOCK IN</Text>
        </Pressable>
      ) : null}
      {!current && !open && data.canClockIn ? <Text style={styles.hint}>Tanpa jadwal: absen akan perlu disetujui admin.</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 11, padding: 14, borderWidth: 1, borderColor: '#d2f0e2', borderRadius: 16, backgroundColor: '#fff', gap: 6 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: '#e4f8ef' },
  headerText: { flex: 1, minWidth: 0 },
  label: { color: '#60778b', fontSize: 10, fontWeight: '700' },
  title: { color: '#172338', fontSize: 14, fontWeight: '900' },
  detail: { color: '#5f7188', fontSize: 11 },
  status: { marginTop: 4, color: '#07814f', fontSize: 12, fontWeight: '800' },
  timer: { color: '#172338', fontSize: 26, fontWeight: '900', fontVariant: ['tabular-nums'] },
  warning: { color: '#c2352b', fontSize: 11 },
  button: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 6, borderRadius: 13, backgroundColor: '#07956f' },
  outButton: { backgroundColor: '#1f3b57' },
  buttonText: { color: '#fff', fontSize: 14, fontWeight: '900', letterSpacing: 0.5 },
  hint: { color: '#78899d', fontSize: 10, textAlign: 'center' },
  error: { color: '#a83a32', fontSize: 11 },
  pressed: { opacity: 0.75 },
});
