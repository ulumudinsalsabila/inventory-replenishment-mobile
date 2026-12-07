import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Share2 } from 'lucide-react-native';
import { useAuth } from '../../auth/auth-provider';
import { ApiError } from '../../lib/api';
import { dayText, minutesText } from '../../lib/hr';
import { rupiah, sharePayslipPdf, type PayslipDetail } from '../../lib/payslip-pdf';

export default function PayslipDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { authorizedRequest } = useAuth();
  const [slip, setSlip] = useState<PayslipDetail | null>(null);
  const [error, setError] = useState('');
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    void authorizedRequest<PayslipDetail>(`hr/payslips/${id}`).then(setSlip).catch((cause: unknown) => setError(cause instanceof ApiError ? cause.message : 'Slip gaji belum dapat dimuat.'));
  }, [authorizedRequest, id]);

  const share = async () => {
    if (!slip) return;
    setSharing(true);
    try { await sharePayslipPdf(slip); } catch (cause) { setError(cause instanceof Error ? cause.message : 'PDF gagal dibuat.'); } finally { setSharing(false); }
  };

  if (!slip) return <View style={styles.center}>{error ? <Text style={styles.error}>{error}</Text> : <ActivityIndicator color="#07956f" />}</View>;
  const group = (type: 'EARNING' | 'DEDUCTION', total: number) => (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{type === 'EARNING' ? 'Pendapatan' : 'Potongan'}</Text>
      {slip.lines.filter((line) => line.type === type).map((line, index) => <View key={`${line.code}-${index}`} style={styles.row}><Text style={styles.label}>{line.label}</Text><Text style={styles.amount}>{rupiah(line.amount)}</Text></View>)}
      <View style={[styles.row, styles.totalRow]}><Text style={styles.total}>Total</Text><Text style={styles.total}>{rupiah(total)}</Text></View>
    </View>
  );
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.page}>
      <Text style={styles.title}>{slip.user.name}</Text>
      <Text style={styles.subtitle}>{slip.businessName} · {dayText(slip.period.periodStart)} – {dayText(slip.period.periodEnd)} · {slip.payTypeLabel} · {slip.statusLabel}</Text>
      <View style={styles.stats}>
        {[['Hadir', `${slip.summary.presentDays ?? 0} hari`], ['Tidak masuk', `${slip.summary.absentDays ?? 0} hari`], ['Izin/cuti', `${(slip.summary.paidLeaveDays ?? 0) + (slip.summary.unpaidLeaveDays ?? 0)} hari`], ['Lembur', minutesText(slip.summary.overtimeMinutes ?? 0)]].map(([label, value]) => <View key={label} style={styles.stat}><Text style={styles.statLabel}>{label}</Text><Text style={styles.statValue}>{value}</Text></View>)}
      </View>
      {group('EARNING', slip.grossEarnings)}
      {group('DEDUCTION', slip.totalDeductions)}
      <View style={styles.net}><Text style={styles.netLabel}>Gaji bersih</Text><Text style={styles.netValue}>{rupiah(slip.netPay)}</Text></View>
      {slip.carriedOver > 0 ? <Text style={styles.note}>{rupiah(slip.carriedOver)} potongan (kasbon/selisih kas) dibawa ke periode berikutnya.</Text> : null}
      {slip.bankAccount ? <Text style={styles.note}>Rekening: {slip.bankName} {slip.bankAccount}{slip.bankAccountName ? ` a.n. ${slip.bankAccountName}` : ''}</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Pressable accessibilityRole="button" disabled={sharing} onPress={() => void share()} style={styles.share}>{sharing ? <ActivityIndicator color="#fff" /> : <><Share2 size={18} color="#fff" /><Text style={styles.shareText}>Share PDF</Text></>}</Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f5f8f7' }, page: { padding: 16, gap: 11, paddingBottom: 32 }, center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  title: { color: '#172338', fontSize: 20, fontWeight: '900' }, subtitle: { color: '#5f7188', fontSize: 12, textTransform: 'capitalize' },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, stat: { flexGrow: 1, minWidth: '45%', padding: 10, borderRadius: 12, backgroundColor: '#fff' },
  statLabel: { color: '#6b7d90', fontSize: 10, fontWeight: '700' }, statValue: { marginTop: 2, color: '#172338', fontSize: 14, fontWeight: '900' },
  card: { padding: 13, borderWidth: 1, borderColor: '#e6ece9', borderRadius: 14, backgroundColor: '#fff' }, cardTitle: { marginBottom: 6, color: '#172338', fontSize: 13, fontWeight: '900' },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 10, paddingVertical: 5, borderBottomWidth: 1, borderBottomColor: '#eef2f0' },
  label: { flex: 1, color: '#334158', fontSize: 12 }, amount: { color: '#172338', fontSize: 12, fontWeight: '700' },
  totalRow: { borderBottomWidth: 0, paddingTop: 8 }, total: { color: '#172338', fontSize: 13, fontWeight: '900' },
  net: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 15, borderRadius: 14, backgroundColor: '#e4f8ef' },
  netLabel: { color: '#07624a', fontSize: 14, fontWeight: '900' }, netValue: { color: '#07624a', fontSize: 19, fontWeight: '900' },
  note: { color: '#6b7d90', fontSize: 11 }, error: { padding: 11, borderRadius: 12, backgroundColor: '#fff5f4', color: '#a83a32', fontSize: 12 },
  share: { minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 13, backgroundColor: '#07956f' }, shareText: { color: '#fff', fontSize: 15, fontWeight: '900' },
});
