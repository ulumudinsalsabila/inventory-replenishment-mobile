import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { ArrowLeftRight, Banknote, CalendarDays, ChevronRight, Clock, ClipboardList, FileText, MonitorSmartphone, PackageSearch, ReceiptText, UserRound, Users } from 'lucide-react-native';
import { useAuth } from '../../../auth/auth-provider';
import { useNotifications } from '../../../notifications/notifications-provider';
import { hrStatus } from '../../../lib/hr';
import { useOnRefocus } from '../../../lib/use-refocus';

type FeatureIconName = 'ReceiptText' | 'PackageSearch' | 'ClipboardList' | 'Banknote' | 'FileText' | 'UserRound' | 'MonitorSmartphone' | 'ArrowLeftRight' | 'Users' | 'CalendarDays' | 'Clock';
function FeatureIcon({ name }: { name: FeatureIconName }) {
  const icons = { ReceiptText, PackageSearch, ClipboardList, Banknote, FileText, UserRound, MonitorSmartphone, ArrowLeftRight, Users, CalendarDays, Clock };
  const Icon = icons[name];
  return <Icon size={23} color="#c70d17" />;
}

type Feature = { section: string; title: string; description: string; destination: Href; permission?: string; icon: FeatureIconName; /** Paid add-on the entry belongs to; hidden when it does not cover the user. */ feature?: 'HR' };
const adminFeatures: Feature[] = [
  { section: 'SDM', title: 'Persetujuan', description: 'Izin, sakit, cuti, koreksi absen, dan lembur', destination: '/(app)/hr-approvals', permission: 'attendance.approve', icon: 'ClipboardList', feature: 'HR' },
  { section: 'SDM', title: 'Absensi hari ini', description: 'Siapa hadir, telat, belum masuk, atau alpa', destination: '/(app)/attendance-today', permission: 'attendance.manage', icon: 'Clock', feature: 'HR' },
  { section: 'SDM', title: 'Riwayat absen saya', description: 'Absen Anda 30 hari terakhir', destination: '/(app)/attendance-history', permission: 'attendance.clock', icon: 'CalendarDays', feature: 'HR' },
  { section: 'Stok & Gudang', title: 'Stok', description: 'Ketersediaan produk per gudang', destination: '/(app)/inventory', permission: 'inventory.read', icon: 'PackageSearch' },
  { section: 'Stok & Gudang', title: 'Pergerakan stok', description: 'Riwayat barang masuk dan keluar', destination: '/(app)/movements', permission: 'inventory.read', icon: 'ClipboardList' },
  { section: 'Stok & Gudang', title: 'Stok opname', description: 'Hitung fisik stok lalu sesuaikan selisihnya', destination: '/(app)/opnames', permission: 'inventory.opname', icon: 'ClipboardList' },
  { section: 'Penjualan', title: 'Display toko', description: 'Kelola stok yang tampil di area penjualan', destination: '/(app)/(tabs)/display', permission: 'display.read', icon: 'MonitorSmartphone' },
  { section: 'Penjualan', title: 'Customer', description: 'Data customer dan riwayat belanja per cabang', destination: '/(app)/customers', permission: 'customer.read', icon: 'Users' },
  { section: 'Kas', title: 'Cash Closing', description: 'Tutup kas dan rekonsiliasi operasional', destination: '/(app)/(tabs)/cash', permission: 'cash_closing.read', icon: 'Banknote' },
  { section: 'Kas', title: 'Cash in/out', description: 'Catat kas masuk atau keluar', destination: '/(app)/(tabs)/cash-in-out', permission: 'cash_transaction.create', icon: 'Banknote' },
  { section: 'Laporan', title: 'Laporan Open Bill', description: 'Bill yang masih open, selesai, dan batal', destination: '/(app)/open-bills', permission: 'report.read', icon: 'ReceiptText' },
  { section: 'Akun', title: 'Akun / profil', description: 'Peran, akses, dan pengaturan akun', destination: '/(app)/(tabs)/account', icon: 'UserRound' },
];
const employeeFeatures: Feature[] = [
  { section: 'SDM', title: 'Jadwal saya', description: 'Shift Anda minggu ini dan berikutnya', destination: '/(app)/my-schedule', permission: 'shift.read', icon: 'CalendarDays', feature: 'HR' },
  { section: 'SDM', title: 'Riwayat absen', description: 'Jam masuk, pulang, telat, dan lembur', destination: '/(app)/attendance-history', permission: 'attendance.read', icon: 'Clock', feature: 'HR' },
  { section: 'SDM', title: 'Ajukan izin', description: 'Izin, sakit, cuti, dan status pengajuan', destination: '/(app)/hr-requests', permission: 'attendance.request', icon: 'FileText', feature: 'HR' },
  { section: 'SDM', title: 'Slip gaji', description: 'Rincian gaji per periode, bisa dibagikan sebagai PDF', destination: '/(app)/payslips', permission: 'payroll.read_own', icon: 'Banknote', feature: 'HR' },
  { section: 'SDM', title: 'Kasbon saya', description: 'Sisa kasbon dan cicilan dari gaji', destination: '/(app)/my-loans', permission: 'payroll.read_own', icon: 'ArrowLeftRight', feature: 'HR' },
  { section: 'Stok & Gudang', title: 'Stok', description: 'Ketersediaan produk di gudang', destination: '/(app)/inventory', permission: 'inventory.read', icon: 'PackageSearch' },
  { section: 'Stok & Gudang', title: 'Pergerakan stok', description: 'Riwayat barang masuk dan keluar', destination: '/(app)/movements', permission: 'inventory.read', icon: 'ClipboardList' },
  { section: 'Stok & Gudang', title: 'Stok opname', description: 'Hitung fisik stok lalu sesuaikan selisihnya', destination: '/(app)/opnames', permission: 'inventory.opname', icon: 'ClipboardList' },
  { section: 'Operasional', title: 'Pengajuan Stok', description: 'Ajukan dan pantau pengajuan stok ke gudang pusat', destination: '/(app)/(tabs)/requests', permission: 'inventory.read', icon: 'ClipboardList' },
  { section: 'Operasional', title: 'Customer', description: 'Cari, tambah, dan lihat riwayat belanja customer', destination: '/(app)/customers', permission: 'customer.read', icon: 'Users' },
  { section: 'Kas', title: 'Cash in/out', description: 'Catat kas masuk atau keluar', destination: '/(app)/(tabs)/cash-in-out', permission: 'cash_transaction.create', icon: 'ArrowLeftRight' },
  { section: 'Kas', title: 'Cash Closing', description: 'Tutup kas dan rekonsiliasi harian', destination: '/(app)/(tabs)/cash', permission: 'cash_closing.read', icon: 'Banknote' },
  { section: 'Akun', title: 'Akun / profil', description: 'Peran, akses, dan pengaturan akun', destination: '/(app)/(tabs)/account', icon: 'UserRound' },
];

export default function OperationsScreen() {
  const { user, authorizedRequest } = useAuth();
  const { pendingOrderCount, pendingRequestCount, openBillCount } = useNotifications();
  const isEmployee = user?.roles.some((role) => role.toUpperCase() === 'PEGAWAI') ?? false;
  const features = isEmployee ? employeeFeatures : adminFeatures;
  const hrCovered = hrStatus(user) !== undefined;
  const canApproveHr = hrCovered && (user?.permissions.includes('attendance.approve') ?? false);
  const [hrPendingCount, setHrPendingCount] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);
  useOnRefocus(() => setReloadKey((value) => value + 1));
  useEffect(() => {
    if (!canApproveHr) return;
    let active = true;
    void authorizedRequest<{ count: number }>('hr/requests/pending-count').then((result) => { if (active) setHrPendingCount(result.count); }).catch(() => undefined);
    return () => { active = false; };
  }, [authorizedRequest, canApproveHr, reloadKey]);
  const visibleFeatures = features.filter(({ feature }) => !feature || hrCovered).filter(({ permission, title }) =>
    !permission || user?.permissions.includes(permission) ||
    (title === 'Pengajuan Stok' && (user?.permissions.includes('stock_request.create') || user?.permissions.includes('stock_request.review'))),
  );
  const sections = [...new Set(visibleFeatures.map((feature) => feature.section))];
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={styles.subtitle}>Menu sesuai peran dan izin akun Anda.</Text>
      {sections.map((section) => {
        const sectionFeatures = visibleFeatures.filter((feature) => feature.section === section);
        if (!sectionFeatures.length) return null;
        return <View key={section} style={styles.section}>
          <Text style={styles.sectionTitle}>{section}</Text>
          <View style={styles.list}>{sectionFeatures.map((feature) => { const badge = feature.title === 'Persetujuan' ? hrPendingCount : feature.title === 'Pesanan' ? pendingOrderCount : feature.title === 'Pengajuan Stok' ? pendingRequestCount : feature.title === 'Laporan Open Bill' ? openBillCount : 0; return <Pressable accessibilityRole="button" onPress={() => router.push(feature.destination)} key={feature.title} style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}>
            <View style={styles.icon}><FeatureIcon name={feature.icon as FeatureIconName} /></View>
            <View style={styles.content}><Text style={styles.cardTitle}>{feature.title}</Text><Text style={styles.cardDescription}>{feature.description}</Text></View>
            {badge ? <View style={styles.countBadge}><Text style={styles.countBadgeText}>{badge > 99 ? '99+' : badge}</Text></View> : null}
            <ChevronRight size={19} color="#9aa59f" />
          </Pressable>; })}</View>
        </View>;
      })}
      {!visibleFeatures.length ? <View style={styles.empty}><Text style={styles.cardTitle}>Belum ada menu tersedia</Text><Text style={styles.cardDescription}>Minta admin memeriksa akses akun Anda.</Text></View> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 20, paddingTop: 24, paddingBottom: 28 },
  eyebrow: { color: '#087f5b', fontSize: 10, fontWeight: '800', letterSpacing: 1.2 },
  title: { marginTop: 7, color: '#172820', fontSize: 25, fontWeight: '800' },
  subtitle: { marginTop: 6, color: '#718078', fontSize: 12 },
  section: { marginTop: 26 },
  sectionTitle: { marginBottom: 10, color: '#53635a', fontSize: 12, fontWeight: '800' },
  list: { gap: 8 },
  card: { minHeight: 70, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 11, borderWidth: 1, borderColor: '#e8eeea', borderRadius: 14, backgroundColor: '#fff' },
  cardPressed: { borderColor: '#e5a5a8', backgroundColor: '#fff8f8' },
  icon: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 13, backgroundColor: '#fff0f0' },
  content: { flex: 1, minWidth: 0, marginHorizontal: 12 },
  countBadge: { minWidth: 22, height: 22, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, borderRadius: 11, backgroundColor: '#d92d2d' },
  countBadgeText: { color: '#fff', fontSize: 9, fontWeight: '900' },
  cardTitle: { color: '#28372f', fontSize: 14, fontWeight: '800' },
  cardDescription: { marginTop: 4, color: '#8a968f', fontSize: 11, lineHeight: 15 },
  empty: { marginTop: 22, padding: 18, borderWidth: 1, borderColor: '#e8eeea', borderRadius: 14, backgroundColor: '#fff' },
});
