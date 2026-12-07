import { useEffect, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Moon } from 'lucide-react-native';
import { useAuth } from '../../auth/auth-provider';
import { ApiError } from '../../lib/api';
import { jakartaDate } from '../../lib/date-range';
import { addDays, attendanceStatusLabel, dayText, type MyShift } from '../../lib/hr';
import { useOnRefocus } from '../../lib/use-refocus';

/** The employee's own upcoming shifts; how far ahead is limited by Pengaturan SDM. */
export default function MyScheduleScreen() {
  const { authorizedRequest } = useAuth();
  const [shifts, setShifts] = useState<MyShift[] | null>(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  useOnRefocus(() => setReloadKey((value) => value + 1));

  useEffect(() => {
    let active = true;
    const from = jakartaDate();
    void authorizedRequest<MyShift[]>(`hr/shifts?from=${from}&to=${addDays(from, 55)}`)
      .then((result) => { if (active) { setShifts(result); setError(''); } })
      .catch((cause: unknown) => { if (active) setError(cause instanceof ApiError ? cause.message : 'Jadwal belum dapat dimuat.'); })
      .finally(() => { if (active) setRefreshing(false); });
    return () => { active = false; };
  }, [authorizedRequest, reloadKey]);

  const days = [...new Set((shifts ?? []).map((shift) => shift.date))];
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.page} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); setReloadKey((value) => value + 1); }} tintColor="#07956f" />}>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {!shifts && !error ? <ActivityIndicator color="#07956f" style={styles.loader} /> : null}
      {shifts?.length === 0 ? <Text style={styles.empty}>Belum ada jadwal shift.</Text> : null}
      {days.map((day) => (
        <View key={day} style={styles.day}>
          <Text style={[styles.dayTitle, day === jakartaDate() && styles.today]}>{day === jakartaDate() ? 'Hari ini · ' : ''}{dayText(day)}</Text>
          {shifts!.filter((shift) => shift.date === day).map((shift) => {
            const status = attendanceStatusLabel[shift.attendanceStatus];
            return (
              <View key={shift.id} style={[styles.card, { borderLeftColor: shift.color }]}>
                <View style={styles.cardMain}>
                  <Text style={styles.name}>{shift.name}</Text>
                  <View style={styles.timeRow}><Text style={styles.time}>{shift.startTime} – {shift.endTime}</Text>{shift.crossesMidnight ? <Moon size={13} color="#52657d" /> : null}</View>
                  <Text style={styles.meta}>{shift.branch.name}{shift.breakMinutes ? ` · istirahat ${shift.breakMinutes} mnt` : ''}</Text>
                  {shift.note ? <Text style={styles.meta}>{shift.note}</Text> : null}
                </View>
                {shift.attendanceStatus !== 'UPCOMING' ? <Text style={[styles.badge, { color: status.color, backgroundColor: status.background }]}>{status.label}</Text> : null}
              </View>
            );
          })}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f5f8f7' }, page: { padding: 14, paddingBottom: 28 }, loader: { marginTop: 30 },
  error: { padding: 11, borderRadius: 12, backgroundColor: '#fff5f4', color: '#a83a32', fontSize: 12 }, empty: { marginTop: 30, color: '#7a899b', textAlign: 'center' },
  day: { marginBottom: 14 }, dayTitle: { marginBottom: 7, color: '#53635a', fontSize: 12, fontWeight: '800', textTransform: 'capitalize' }, today: { color: '#07956f' },
  card: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 7, padding: 12, borderWidth: 1, borderLeftWidth: 5, borderColor: '#e6ece9', borderRadius: 14, backgroundColor: '#fff' },
  cardMain: { flex: 1, minWidth: 0 }, name: { color: '#172338', fontSize: 14, fontWeight: '900' }, timeRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  time: { color: '#26374e', fontSize: 13, fontWeight: '700' }, meta: { marginTop: 2, color: '#6b7d90', fontSize: 11 },
  badge: { overflow: 'hidden', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, fontSize: 10, fontWeight: '900' },
});
