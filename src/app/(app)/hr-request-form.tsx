import { useState } from 'react';
import { ActivityIndicator, Image, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { Camera, ImagePlus, X } from 'lucide-react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useAuth } from '../../auth/auth-provider';
import { DateTimeField } from '../../components/date-time-field';
import { ApiError } from '../../lib/api';
import { fromDateKey, toDateKey } from '../../lib/date-range';
import { shrinkPhotos } from '../../lib/photo';
import type { RequestType } from '../../lib/hr';

const leaveTypes: { type: RequestType; label: string }[] = [
  { type: 'LEAVE_IZIN', label: 'Izin' },
  { type: 'LEAVE_SAKIT', label: 'Sakit' },
  { type: 'LEAVE_CUTI', label: 'Cuti' },
];
const titles: Partial<Record<RequestType, string>> = { CORRECTION: 'Ajukan koreksi absen', OVERTIME: 'Ajukan persetujuan lembur', UNSCHEDULED: 'Ajukan absen tanpa jadwal' };

/** Joins a business date with a picked time; a clock-out before the clock-in means the next day (night shifts). */
function atTime(date: string, time: Date | null, after?: Date | null) {
  if (!time) return null;
  const value = fromDateKey(date);
  value.setHours(time.getHours(), time.getMinutes(), 0, 0);
  if (after && value <= after) value.setDate(value.getDate() + 1);
  return value;
}

/**
 * Leave (izin/sakit/cuti) by default. Opened from Riwayat absen with `type` + `attendanceId`/`assignmentId` + `date`
 * to correct times, or to ask approval for overtime / a clock-in without a shift.
 */
export default function RequestFormScreen() {
  const params = useLocalSearchParams<{ type?: RequestType; attendanceId?: string; assignmentId?: string; date?: string; label?: string }>();
  const { authorizedRequest } = useAuth();
  const fixedType = params.type && !params.type.startsWith('LEAVE_') ? params.type : null;
  const [type, setType] = useState<RequestType>(fixedType ?? params.type ?? 'LEAVE_IZIN');
  const [from, setFrom] = useState<Date | null>(params.date ? fromDateKey(params.date) : new Date());
  const [to, setTo] = useState<Date | null>(params.date ? fromDateKey(params.date) : new Date());
  const [clockIn, setClockIn] = useState<Date | null>(null);
  const [clockOut, setClockOut] = useState<Date | null>(null);
  const [reason, setReason] = useState('');
  const [photo, setPhoto] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const isLeave = type.startsWith('LEAVE_');

  const pickPhoto = async (camera: boolean) => {
    if (camera) {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) { setError('Izin kamera diperlukan untuk mengambil foto.'); return; }
    }
    const result = camera
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.75 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.75 });
    if (result.canceled || !result.assets.length) return;
    const [asset] = await shrinkPhotos(result.assets);
    setPhoto(asset);
  };

  const submit = async () => {
    if (!reason.trim()) { setError('Tulis alasannya.'); return; }
    const date = params.date ?? toDateKey(new Date());
    const requestedIn = atTime(date, clockIn);
    const requestedOut = atTime(date, clockOut, requestedIn);
    if (type === 'CORRECTION' && !requestedIn && !requestedOut) { setError('Isi jam masuk atau jam pulang yang benar.'); return; }
    if (type === 'CORRECTION' && !params.attendanceId && !requestedIn) { setError('Isi jam masuk.'); return; }
    setSaving(true);
    setError('');
    try {
      const form = new FormData();
      form.append('type', type);
      form.append('reason', reason.trim());
      if (isLeave && from && to) { form.append('dateFrom', toDateKey(from)); form.append('dateTo', toDateKey(to)); }
      if (params.attendanceId) form.append('attendanceId', params.attendanceId);
      if (params.assignmentId && !params.attendanceId) form.append('assignmentId', params.assignmentId);
      if (requestedIn) form.append('requestedClockInAt', requestedIn.toISOString());
      if (requestedOut) form.append('requestedClockOutAt', requestedOut.toISOString());
      if (photo) {
        if (Platform.OS === 'web') {
          if (!photo.file) throw new Error('File foto dari browser tidak tersedia.');
          form.append('attachment', photo.file, 'lampiran.jpg');
        } else form.append('attachment', new File(photo.uri), 'lampiran.jpg');
      }
      await authorizedRequest('hr/requests', { method: 'POST', body: form });
      router.replace('/(app)/hr-requests');
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : cause instanceof Error ? cause.message : 'Pengajuan gagal dikirim.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAwareScrollView style={styles.screen} contentContainerStyle={styles.page} bottomOffset={24}>
      <Text style={styles.title}>{fixedType ? titles[fixedType] : 'Ajukan izin / sakit / cuti'}</Text>
      {params.label ? <Text style={styles.subtitle}>{params.label}</Text> : null}

      {!fixedType ? (
        <View style={styles.segment}>{leaveTypes.map((item) => <Pressable key={item.type} accessibilityRole="button" accessibilityState={{ selected: type === item.type }} onPress={() => setType(item.type)} style={[styles.segmentButton, type === item.type && styles.segmentActive]}><Text style={[styles.segmentText, type === item.type && styles.segmentTextActive]}>{item.label}</Text></Pressable>)}</View>
      ) : null}

      {isLeave ? (
        <View style={styles.row}>
          <DateTimeField label="Dari" mode="date" value={from} onChange={(value) => { setFrom(value); if (to && value > to) setTo(value); }} />
          <DateTimeField label="Sampai" mode="date" value={to} minimumDate={from ?? undefined} onChange={setTo} />
        </View>
      ) : null}
      {type === 'CORRECTION' ? (
        <View style={styles.row}>
          <DateTimeField label="Jam masuk yang benar" mode="time" value={clockIn} placeholder={params.attendanceId ? 'Tetap' : 'Pilih'} onChange={setClockIn} />
          <DateTimeField label="Jam pulang yang benar" mode="time" value={clockOut} placeholder="Tetap" onChange={setClockOut} />
        </View>
      ) : null}

      <Text style={styles.label}>Alasan</Text>
      <TextInput value={reason} onChangeText={setReason} multiline maxLength={500} placeholder={isLeave ? 'Mis. demam, ada acara keluarga' : 'Mis. lupa clock out, HP mati'} placeholderTextColor="#9aa8b5" style={styles.input} />

      <Text style={styles.label}>Lampiran foto {type === 'LEAVE_SAKIT' ? '(surat dokter)' : '(opsional)'}</Text>
      {photo ? (
        <View style={styles.photoWrap}><Image source={{ uri: photo.uri }} style={styles.photo} /><Pressable accessibilityRole="button" accessibilityLabel="Hapus foto" onPress={() => setPhoto(null)} style={styles.removePhoto}><X size={16} color="#fff" /></Pressable></View>
      ) : (
        <View style={styles.row}>
          <Pressable accessibilityRole="button" onPress={() => void pickPhoto(true)} style={styles.secondary}><Camera size={17} color="#07956f" /><Text style={styles.secondaryText}>Kamera</Text></Pressable>
          <Pressable accessibilityRole="button" onPress={() => void pickPhoto(false)} style={styles.secondary}><ImagePlus size={17} color="#07956f" /><Text style={styles.secondaryText}>Galeri</Text></Pressable>
        </View>
      )}

      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Pressable accessibilityRole="button" disabled={saving} onPress={() => void submit()} style={[styles.primary, saving && styles.disabled]}>{saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>Kirim pengajuan</Text>}</Pressable>
    </KeyboardAwareScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f5f8f7' }, page: { padding: 16, gap: 12, paddingBottom: 32 },
  title: { color: '#172338', fontSize: 20, fontWeight: '900' }, subtitle: { color: '#5f7188', fontSize: 12 },
  segment: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: 12, backgroundColor: '#e9eef1' },
  segmentButton: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 9 }, segmentActive: { backgroundColor: '#07885f' },
  segmentText: { color: '#63758b', fontSize: 13, fontWeight: '800' }, segmentTextActive: { color: '#fff' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  label: { color: '#53635a', fontSize: 12, fontWeight: '800' },
  input: { minHeight: 90, padding: 12, borderWidth: 1, borderColor: '#dfe7e3', borderRadius: 12, backgroundColor: '#fff', color: '#172338', fontSize: 14, textAlignVertical: 'top' },
  secondary: { flex: 1, minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1, borderColor: '#cdebdc', borderRadius: 12, backgroundColor: '#fff' },
  secondaryText: { color: '#07956f', fontSize: 13, fontWeight: '800' },
  photoWrap: { alignSelf: 'flex-start' }, photo: { width: 140, height: 140, borderRadius: 14, backgroundColor: '#e9eef1' },
  removePhoto: { position: 'absolute', top: 6, right: 6, width: 28, height: 28, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: '#172338aa' },
  error: { padding: 11, borderRadius: 12, backgroundColor: '#fff5f4', color: '#a83a32', fontSize: 12 },
  primary: { minHeight: 50, alignItems: 'center', justifyContent: 'center', borderRadius: 13, backgroundColor: '#07956f' }, primaryText: { color: '#fff', fontSize: 15, fontWeight: '900' },
  disabled: { opacity: 0.5 },
});
