import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { router } from 'expo-router';
import { useAuth } from '../../auth/auth-provider';
import { ApiError } from '../../lib/api';
import { dayText } from '../../lib/hr';
import { rupiah } from '../../lib/payslip-pdf';
import { useOnRefocus } from '../../lib/use-refocus';

type MyPayslip = { id: string; period: { periodStart: string; periodEnd: string }; netPay: number; status: string; statusLabel: string; paidAt: string | null };

/** The employee's own payslips (finalized and paid). */
export default function PayslipsScreen() {
  const { authorizedRequest } = useAuth();
  const [rows, setRows] = useState<MyPayslip[] | null>(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  useOnRefocus(() => setReloadKey((value) => value + 1));

  useEffect(() => {
    let active = true;
    void authorizedRequest<MyPayslip[]>('hr/payslips/me')
      .then((result) => { if (active) { setRows(result); setError(''); } })
      .catch((cause: unknown) => { if (active) setError(cause instanceof ApiError ? cause.message : 'Slip gaji belum dapat dimuat.'); })
      .finally(() => { if (active) setRefreshing(false); });
    return () => { active = false; };
  }, [authorizedRequest, reloadKey]);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.page} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); setReloadKey((value) => value + 1); }} tintColor="#07956f" />}>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {!rows && !error ? <ActivityIndicator color="#07956f" style={styles.loader} /> : null}
      {rows?.length === 0 ? <Text style={styles.empty}>Belum ada slip gaji. Slip muncul setelah admin memfinalkan periode gaji.</Text> : null}
      {(rows ?? []).map((slip) => (
        <Pressable key={slip.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/(app)/payslip-detail', params: { id: slip.id } })} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
          <View style={styles.main}>
            <Text style={styles.period}>{dayText(slip.period.periodStart)} – {dayText(slip.period.periodEnd)}</Text>
            <Text style={[styles.badge, slip.status === 'PAID' ? styles.paid : styles.final]}>{slip.statusLabel}</Text>
          </View>
          <Text style={styles.net}>{rupiah(slip.netPay)}</Text>
          <ChevronRight size={17} color="#75869a" />
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f5f8f7' }, page: { padding: 14, gap: 9, paddingBottom: 28 }, loader: { marginTop: 30 },
  error: { padding: 11, borderRadius: 12, backgroundColor: '#fff5f4', color: '#a83a32', fontSize: 12 }, empty: { marginTop: 30, color: '#7a899b', textAlign: 'center' },
  card: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderWidth: 1, borderColor: '#e6ece9', borderRadius: 14, backgroundColor: '#fff' }, pressed: { opacity: 0.7 },
  main: { flex: 1, gap: 5 }, period: { color: '#172338', fontSize: 13, fontWeight: '900', textTransform: 'capitalize' },
  badge: { alignSelf: 'flex-start', overflow: 'hidden', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, fontSize: 10, fontWeight: '900' },
  paid: { color: '#07845f', backgroundColor: '#e4f8ef' }, final: { color: '#2f6fd0', backgroundColor: '#e9f2ff' },
  net: { color: '#172338', fontSize: 15, fontWeight: '900' },
});
