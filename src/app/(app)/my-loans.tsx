import { useEffect, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../../auth/auth-provider';
import { ApiError } from '../../lib/api';
import { rupiah } from '../../lib/payslip-pdf';
import { useOnRefocus } from '../../lib/use-refocus';

type MyLoan = { id: string; principal: number; installmentAmount: number; outstanding: number; paid: number; status: 'ACTIVE' | 'PAID_OFF' | 'CANCELLED'; note: string | null; createdAt: string; installments: { id: string; amount: number; createdAt: string }[] };
const statusLabel: Record<MyLoan['status'], string> = { ACTIVE: 'Berjalan', PAID_OFF: 'Lunas', CANCELLED: 'Dibatalkan' };
const dateFormatter = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' });

/** The employee's own kasbon: what's left and every installment taken from their salary. */
export default function MyLoansScreen() {
  const { authorizedRequest } = useAuth();
  const [rows, setRows] = useState<MyLoan[] | null>(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  useOnRefocus(() => setReloadKey((value) => value + 1));

  useEffect(() => {
    let active = true;
    void authorizedRequest<MyLoan[]>('hr/loans/me')
      .then((result) => { if (active) { setRows(result); setError(''); } })
      .catch((cause: unknown) => { if (active) setError(cause instanceof ApiError ? cause.message : 'Kasbon belum dapat dimuat.'); })
      .finally(() => { if (active) setRefreshing(false); });
    return () => { active = false; };
  }, [authorizedRequest, reloadKey]);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.page} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); setReloadKey((value) => value + 1); }} tintColor="#07956f" />}>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {!rows && !error ? <ActivityIndicator color="#07956f" style={styles.loader} /> : null}
      {rows?.length === 0 ? <Text style={styles.empty}>Tidak ada kasbon.</Text> : null}
      {(rows ?? []).map((loan) => (
        <View key={loan.id} style={styles.card}>
          <View style={styles.header}><Text style={styles.title}>Kasbon {rupiah(loan.principal)}</Text><Text style={[styles.badge, loan.status === 'PAID_OFF' ? styles.done : styles.active]}>{statusLabel[loan.status]}</Text></View>
          <Text style={styles.meta}>{dateFormatter.format(new Date(loan.createdAt))}{loan.note ? ` · ${loan.note}` : ''}</Text>
          <View style={styles.bar}><View style={[styles.fill, { width: `${loan.principal ? Math.min(100, (loan.paid / loan.principal) * 100) : 0}%` }]} /></View>
          <View style={styles.row}><Text style={styles.label}>Sisa</Text><Text style={styles.value}>{rupiah(loan.outstanding)}</Text></View>
          <View style={styles.row}><Text style={styles.label}>Cicilan per periode gaji</Text><Text style={styles.value}>{rupiah(loan.installmentAmount)}</Text></View>
          {loan.installments.map((item) => <View key={item.id} style={styles.row}><Text style={styles.label}>Dipotong {dateFormatter.format(new Date(item.createdAt))}</Text><Text style={styles.value}>{rupiah(item.amount)}</Text></View>)}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f5f8f7' }, page: { padding: 14, gap: 10, paddingBottom: 28 }, loader: { marginTop: 30 },
  error: { padding: 11, borderRadius: 12, backgroundColor: '#fff5f4', color: '#a83a32', fontSize: 12 }, empty: { marginTop: 30, color: '#7a899b', textAlign: 'center' },
  card: { gap: 6, padding: 14, borderWidth: 1, borderColor: '#e6ece9', borderRadius: 14, backgroundColor: '#fff' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 }, title: { flex: 1, color: '#172338', fontSize: 15, fontWeight: '900' },
  badge: { overflow: 'hidden', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, fontSize: 10, fontWeight: '900' }, active: { color: '#2f6fd0', backgroundColor: '#e9f2ff' }, done: { color: '#07845f', backgroundColor: '#e4f8ef' },
  meta: { color: '#6b7d90', fontSize: 11 }, bar: { height: 8, overflow: 'hidden', borderRadius: 4, backgroundColor: '#eef2f0' }, fill: { height: 8, backgroundColor: '#07956f' },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 }, label: { color: '#52657d', fontSize: 12 }, value: { color: '#172338', fontSize: 12, fontWeight: '800' },
});
