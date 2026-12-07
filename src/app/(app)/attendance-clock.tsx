import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { File } from 'expo-file-system';
import * as Location from 'expo-location';
import { router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, Check, CircleAlert, MapPin, RefreshCw } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../auth/auth-provider';
import { ApiError } from '../../lib/api';
import { clockText, distanceMeters, minutesText, type AttendanceToday, type AttendanceView, type HrBranchPoint } from '../../lib/hr';
import { shrinkPhotos } from '../../lib/photo';

type Fix = { latitude: number; longitude: number; accuracy: number | null; mocked: boolean };
type Step = 'location' | 'selfie' | 'confirm' | 'done';

async function readLocation(): Promise<{ fix: Fix | null; error: string }> {
  try {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (!permission.granted) return { fix: null, error: 'Izin lokasi ditolak. Absen butuh lokasi untuk memastikan Anda di cabang.' };
    if (!(await Location.hasServicesEnabledAsync())) return { fix: null, error: 'GPS/lokasi HP sedang mati. Nyalakan lokasi lalu coba lagi.' };
    const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
    return { fix: { latitude: position.coords.latitude, longitude: position.coords.longitude, accuracy: position.coords.accuracy ?? null, mocked: position.mocked ?? false }, error: '' };
  } catch {
    return { fix: null, error: 'Lokasi belum bisa diambil. Pastikan GPS menyala lalu coba lagi.' };
  }
}

/** Clock in or out: location check → front-camera selfie → send. The server re-checks location and time. */
export default function AttendanceClockScreen() {
  const insets = useSafeAreaInsets();
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const clockOut = mode === 'out';
  const { authorizedRequest } = useAuth();
  const [today, setToday] = useState<AttendanceToday | null>(null);
  const [step, setStep] = useState<Step>('location');
  const [fix, setFix] = useState<Fix | null>(null);
  const [locating, setLocating] = useState(true);
  const [locationError, setLocationError] = useState('');
  /** Bumped by "Cek ulang lokasi" to read the location again. */
  const [attempt, setAttempt] = useState(0);
  const [photo, setPhoto] = useState<{ uri: string; width: number; height: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<AttendanceView | null>(null);
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const camera = useRef<CameraView>(null);

  useEffect(() => {
    void authorizedRequest<AttendanceToday>('hr/attendance/me/today').then(setToday).catch((cause: unknown) => setError(cause instanceof ApiError ? cause.message : 'Data absen belum dapat dimuat.'));
  }, [authorizedRequest]);

  // Where the user must be: the branch of the open attendance (clock-out) or of the shift being clocked into.
  const branch: HrBranchPoint | null = !today ? null : clockOut
    ? today.shifts.find((shift) => shift.id === today.openAttendance?.assignmentId)?.branch ?? today.clockInBranch
    : today.shifts.find((shift) => shift.id === today.nextShiftId)?.branch ?? today.clockInBranch;
  const selfieRequired = today?.settings.selfieRequired ?? true;
  const distance = fix && branch?.latitude != null && branch.longitude != null ? distanceMeters(fix, { latitude: branch.latitude, longitude: branch.longitude }) : null;
  const inside = distance !== null && branch ? distance <= branch.radiusMeters : false;

  // Permission is asked here, on the clock screen only, never at app start.
  useEffect(() => {
    let active = true;
    void readLocation().then((reading) => {
      if (!active) return;
      setFix(reading.fix);
      setLocationError(reading.error);
      setLocating(false);
    });
    return () => { active = false; };
  }, [attempt]);
  const relocate = () => { setLocating(true); setFix(null); setLocationError(''); setAttempt((value) => value + 1); };

  const takePhoto = async () => {
    const picture = await camera.current?.takePictureAsync({ quality: 0.7, shutterSound: false });
    if (!picture) return;
    const [shrunk] = await shrinkPhotos([{ uri: picture.uri, width: picture.width, height: picture.height, assetId: null, type: 'image', fileName: 'selfie.jpg', mimeType: 'image/jpeg' }]);
    setPhoto({ uri: shrunk.uri, width: shrunk.width, height: shrunk.height });
    setStep('confirm');
  };

  const submit = async () => {
    if (!fix) return;
    setSaving(true);
    setError('');
    try {
      const form = new FormData();
      form.append('latitude', String(fix.latitude));
      form.append('longitude', String(fix.longitude));
      if (fix.accuracy !== null) form.append('accuracy', String(Math.round(fix.accuracy)));
      form.append('mocked', String(fix.mocked));
      form.append('deviceTime', new Date().toISOString());
      if (photo) {
        if (Platform.OS === 'web') {
          const blob = await (await fetch(photo.uri)).blob();
          form.append('selfie', blob, 'selfie.jpg');
        } else form.append('selfie', new File(photo.uri), 'selfie.jpg');
      }
      const saved = await authorizedRequest<AttendanceView>(clockOut ? 'hr/attendance/clock-out' : 'hr/attendance/clock-in', { method: 'POST', body: form });
      setResult(saved);
      setStep('done');
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Absen gagal dikirim. Periksa koneksi lalu coba lagi.');
    } finally {
      setSaving(false);
    }
  };

  const title = clockOut ? 'Clock out' : 'Clock in';
  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12 }]}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Kembali" hitSlop={8} onPress={() => router.back()} style={styles.back}><ArrowLeft size={20} color="#172338" /></Pressable>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.stepText}>{step === 'location' ? '1/3 Lokasi' : step === 'selfie' ? '2/3 Selfie' : step === 'confirm' ? '3/3 Kirim' : 'Selesai'}</Text>
      </View>
      {error && step !== 'confirm' ? <Text style={styles.errorBox}>{error}</Text> : null}

      {step === 'location' ? (
        <View style={styles.body}>
          <View style={styles.mapBox}>
            <MapPin size={42} color={fix ? (inside ? '#07956f' : '#c2352b') : '#90a0b0'} />
            {!today || locating ? <ActivityIndicator color="#07956f" style={styles.gap} /> : null}
            {branch ? <Text style={styles.branchName}>{branch.name}</Text> : today ? <Text style={styles.warningText}>Tidak ada shift yang bisa di-{clockOut ? 'clock out' : 'clock in'} sekarang.</Text> : null}
            {branch && branch.latitude === null ? <Text style={styles.warningText}>Lokasi cabang belum diatur admin. Hubungi admin.</Text> : null}
            {fix && distance !== null ? <Text style={[styles.distance, { color: inside ? '#07845f' : '#c2352b' }]}>{inside ? `Di dalam area cabang (${distance} m)` : `Di luar area cabang (${distance} m, maks ${branch?.radiusMeters} m)`}</Text> : null}
            {fix?.mocked ? <Text style={styles.warningText}>Lokasi palsu (fake GPS) terdeteksi. Matikan aplikasi fake GPS.</Text> : null}
            {fix?.accuracy ? <Text style={styles.hint}>Akurasi GPS ±{Math.round(fix.accuracy)} m</Text> : null}
            {locationError ? <Text style={styles.warningText}>{locationError}</Text> : null}
          </View>
          <View style={styles.actions}>
            {locationError.startsWith('Izin') ? <Pressable accessibilityRole="button" onPress={() => void Linking.openSettings()} style={[styles.secondary]}><Text style={styles.secondaryText}>Buka pengaturan</Text></Pressable> : null}
            <Pressable accessibilityRole="button" disabled={locating} onPress={relocate} style={styles.secondary}><RefreshCw size={16} color="#07956f" /><Text style={styles.secondaryText}>Cek ulang lokasi</Text></Pressable>
            <Pressable accessibilityRole="button" disabled={!fix || !branch} onPress={() => setStep(selfieRequired ? 'selfie' : 'confirm')} style={[styles.primary, (!fix || !branch) && styles.disabled]}><Text style={styles.primaryText}>Lanjut</Text></Pressable>
          </View>
          {fix && !inside && branch ? <Text style={styles.hint}>Anda tetap bisa lanjut, tapi server akan menolak kalau memang di luar area.</Text> : null}
        </View>
      ) : null}

      {step === 'selfie' ? (
        <View style={styles.body}>
          {!cameraPermission ? <ActivityIndicator color="#07956f" /> : !cameraPermission.granted ? (
            <View style={styles.mapBox}>
              <Text style={styles.hint}>Izinkan kamera untuk mengambil selfie absen.</Text>
              <Pressable accessibilityRole="button" onPress={() => void (cameraPermission.canAskAgain ? requestCameraPermission() : Linking.openSettings())} style={[styles.primary, styles.gap]}><Text style={styles.primaryText}>{cameraPermission.canAskAgain ? 'Izinkan kamera' : 'Buka pengaturan'}</Text></Pressable>
            </View>
          ) : (
            <>
              <View style={styles.cameraWrap}><CameraView ref={camera} style={styles.camera} facing="front" mirror /></View>
              <Text style={styles.hint}>Pastikan wajah terlihat jelas.</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Ambil foto" onPress={() => void takePhoto()} style={styles.shutter}><View style={styles.shutterInner} /></Pressable>
            </>
          )}
        </View>
      ) : null}

      {step === 'confirm' ? (
        <View style={styles.body}>
          {photo ? <Image source={{ uri: photo.uri }} style={styles.preview} /> : null}
          <Text style={styles.branchName}>{branch?.name}</Text>
          {distance !== null ? <Text style={styles.hint}>{distance} m dari titik cabang</Text> : null}
          {error ? <Text style={styles.errorBox}>{error}</Text> : null}
          <View style={styles.actions}>
            {photo ? <Pressable accessibilityRole="button" disabled={saving} onPress={() => { setPhoto(null); setStep('selfie'); }} style={styles.secondary}><Text style={styles.secondaryText}>Ulang foto</Text></Pressable> : null}
            <Pressable accessibilityRole="button" disabled={saving} onPress={() => void submit()} style={[styles.primary, saving && styles.disabled]}>{saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>Kirim {title.toLowerCase()}</Text>}</Pressable>
          </View>
        </View>
      ) : null}

      {step === 'done' && result ? (
        <View style={[styles.body, styles.center]}>
          <View style={styles.doneIcon}><Check size={40} color="#fff" /></View>
          <Text style={styles.doneTitle}>{clockOut ? `Pulang ${clockText(result.clockOutAt ?? new Date().toISOString())}` : `Masuk ${clockText(result.clockInAt)}`}</Text>
          {!clockOut ? <Text style={styles.doneDetail}>{result.lateMinutes ? `Telat ${minutesText(result.lateMinutes)}` : 'Tepat waktu'}</Text> : (
            <Text style={styles.doneDetail}>Kerja {minutesText(result.workedMinutes)}{result.overtimeMinutes ? ` · lembur ${minutesText(result.overtimeMinutes)}${result.overtimeApproved ? '' : ' (menunggu persetujuan)'}` : ''}{result.earlyLeaveMinutes ? ` · pulang cepat ${minutesText(result.earlyLeaveMinutes)}` : ''}</Text>
          )}
          {!result.assignmentId ? <View style={styles.notice}><CircleAlert size={15} color="#2f6fd0" /><Text style={styles.noticeText}>Absen tanpa jadwal, menunggu persetujuan admin.</Text></View> : null}
          <Pressable accessibilityRole="button" onPress={() => router.back()} style={[styles.primary, styles.gap]}><Text style={styles.primaryText}>Tutup</Text></Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 16, backgroundColor: '#f5f8f7' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: '#fff' },
  title: { flex: 1, color: '#172338', fontSize: 20, fontWeight: '900' },
  stepText: { color: '#60778b', fontSize: 11, fontWeight: '800' },
  body: { flex: 1, gap: 12 },
  center: { alignItems: 'center', justifyContent: 'center' },
  mapBox: { minHeight: 240, alignItems: 'center', justifyContent: 'center', gap: 6, padding: 18, borderWidth: 1, borderColor: '#e4e9ec', borderRadius: 18, backgroundColor: '#fff' },
  branchName: { color: '#172338', fontSize: 16, fontWeight: '900', textAlign: 'center' },
  distance: { fontSize: 13, fontWeight: '800', textAlign: 'center' },
  warningText: { color: '#c2352b', fontSize: 12, textAlign: 'center' },
  hint: { color: '#6b7d90', fontSize: 11, textAlign: 'center' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'flex-end' },
  primary: { minHeight: 48, minWidth: 130, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18, borderRadius: 13, backgroundColor: '#07956f' },
  primaryText: { color: '#fff', fontSize: 14, fontWeight: '900' },
  secondary: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 14, borderWidth: 1, borderColor: '#cdebdc', borderRadius: 13, backgroundColor: '#fff' },
  secondaryText: { color: '#07956f', fontSize: 13, fontWeight: '800' },
  disabled: { opacity: 0.5 },
  cameraWrap: { flex: 1, overflow: 'hidden', borderRadius: 20, backgroundColor: '#102019' },
  camera: { flex: 1 },
  shutter: { alignSelf: 'center', width: 74, height: 74, alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: '#07956f', borderRadius: 37, backgroundColor: '#fff' },
  shutterInner: { width: 54, height: 54, borderRadius: 27, backgroundColor: '#07956f' },
  preview: { width: '100%', aspectRatio: 3 / 4, maxHeight: 420, borderRadius: 18, backgroundColor: '#e9eef1' },
  errorBox: { padding: 11, borderWidth: 1, borderColor: '#f2c7c4', borderRadius: 12, backgroundColor: '#fff5f4', color: '#a83a32', fontSize: 12 },
  doneIcon: { width: 84, height: 84, alignItems: 'center', justifyContent: 'center', borderRadius: 42, backgroundColor: '#07956f' },
  doneTitle: { marginTop: 14, color: '#172338', fontSize: 22, fontWeight: '900' },
  doneDetail: { marginTop: 4, color: '#52657d', fontSize: 13, textAlign: 'center' },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, padding: 10, borderRadius: 12, backgroundColor: '#e9f2ff' },
  noticeText: { color: '#2f6fd0', fontSize: 12 },
  gap: { marginTop: 12 },
});
