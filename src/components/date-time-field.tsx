import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';

const dateFormatter = new Intl.DateTimeFormat('id-ID', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const timeFormatter = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false });

/** A labelled date or time value that opens the native picker (dialog on Android, spinner on iOS). */
export function DateTimeField({ label, mode, value, onChange, placeholder = 'Pilih', minimumDate, maximumDate }: {
  label: string; mode: 'date' | 'time'; value: Date | null; onChange: (value: Date) => void; placeholder?: string; minimumDate?: Date; maximumDate?: Date;
}) {
  const [open, setOpen] = useState(false);
  const text = value ? (mode === 'date' ? dateFormatter.format(value) : timeFormatter.format(value).replace('.', ':')) : placeholder;
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${text}`} onPress={() => setOpen((current) => !current)} style={styles.field}><Text style={[styles.value, !value && styles.placeholder]}>{text}</Text></Pressable>
      {open && Platform.OS === 'android' ? <DateTimePicker value={value ?? new Date()} mode={mode} is24Hour display="default" minimumDate={minimumDate} maximumDate={maximumDate} onChange={(event, date) => { setOpen(false); if (event.type === 'set' && date) onChange(date); }} /> : null}
      {open && Platform.OS !== 'android' ? <DateTimePicker value={value ?? new Date()} mode={mode} is24Hour display="spinner" minimumDate={minimumDate} maximumDate={maximumDate} onChange={(_, date) => { if (date) onChange(date); }} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, minWidth: 140, gap: 5 },
  label: { color: '#53635a', fontSize: 12, fontWeight: '800' },
  field: { minHeight: 46, justifyContent: 'center', paddingHorizontal: 12, borderWidth: 1, borderColor: '#dfe7e3', borderRadius: 12, backgroundColor: '#fff' },
  value: { color: '#172338', fontSize: 14, fontWeight: '700' },
  placeholder: { color: '#9aa8b5', fontWeight: '500' },
});
